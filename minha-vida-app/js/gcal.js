/* Minha Vida — integração com o Google Agenda.
   OAuth 2.0 para apps web sem servidor (token de acesso por redirecionamento, sem segredo no código).
   Escopo mínimo: o app só mexe no calendário "Minha Vida" que ele mesmo cria.
   Opcional: leitura (somente) dos outros eventos do calendário principal. */
'use strict';
const G = {
  API: 'https://www.googleapis.com/calendar/v3',
  AUTH: 'https://accounts.google.com/o/oauth2/v2/auth',
  REVOKE: 'https://oauth2.googleapis.com/revoke',
  SCOPE_APP: 'https://www.googleapis.com/auth/calendar.app.created',
  SCOPE_READ: 'https://www.googleapis.com/auth/calendar.events.readonly',
  busy: false, timer: null
};
// cores do Google Agenda (colorId) mais próximas da paleta terrosa
const G_COLOR = { 0: '2', 1: '9', 2: '6', 3: '5', 4: '3', 5: '10', 6: '8' };
const gc = () => { const s = S.settings; if (!s.gcal) s.gcal = { clientId: '', connected: false, calendarId: '', token: '', exp: 0, scope: '', importOthers: false, lastSync: null, lastError: '', pendingDeletes: [], conflicts: [] }; return s.gcal; };
const gTokenOk = () => { const g = gc(); return !!(g.token && g.exp > Date.now() + 60000); };
const redirectUri = () => location.origin + location.pathname;

/* ---------- login ---------- */
function gConnect() {
  const g = gc();
  if (!/^[\w-]+\.apps\.googleusercontent\.com$/.test(g.clientId || '')) { toast('Informe o ID do cliente OAuth (termina em .apps.googleusercontent.com)'); return; }
  if (!/^https:/.test(location.protocol) && location.hostname !== 'localhost') { toast('O Google só aceita o app publicado em https://'); return; }
  const state = uid();
  try { sessionStorage.setItem('mv_oauth_state', state); localStorage.setItem('mv_oauth_state', state); } catch (e) { }
  const scope = [G.SCOPE_APP, g.importOthers ? G.SCOPE_READ : ''].filter(Boolean).join(' ');
  const q = new URLSearchParams({ client_id: g.clientId, redirect_uri: redirectUri(), response_type: 'token', scope, include_granted_scopes: 'true', state, prompt: g.connected ? '' : 'consent' });
  if (!q.get('prompt')) q.delete('prompt');
  location.assign(`${G.AUTH}?${q}`);
}
/** Lê o retorno do Google (#access_token=…) antes do roteamento normal. */
async function gHandleRedirect() {
  const h = location.hash.slice(1);
  if (!/(^|&)(access_token|error)=/.test(h)) return false;
  const p = new URLSearchParams(h);
  let saved = null; try { saved = sessionStorage.getItem('mv_oauth_state') || localStorage.getItem('mv_oauth_state'); sessionStorage.removeItem('mv_oauth_state'); localStorage.removeItem('mv_oauth_state'); } catch (e) { }
  history.replaceState(null, '', location.pathname + '#config');
  const g = gc();
  if (p.get('error')) { g.lastError = p.get('error') === 'access_denied' ? 'Acesso negado no Google.' : 'Erro do Google: ' + p.get('error'); await saveSettings(); return true; }
  if (!saved || p.get('state') !== saved) { g.lastError = 'Resposta do Google não reconhecida (state inválido). Tente conectar de novo.'; await saveSettings(); return true; }
  const granted = p.get('scope') || '';
  if (!granted.includes(G.SCOPE_APP)) { g.lastError = 'A permissão para o calendário “Minha Vida” não foi concedida.'; await saveSettings(); return true; }
  g.token = p.get('access_token'); g.exp = Date.now() + (+p.get('expires_in') || 3600) * 1000; g.scope = granted; g.connected = true; g.lastError = '';
  if (g.importOthers && !granted.includes(G.SCOPE_READ)) g.importOthers = false;
  await saveSettings();
  setTimeout(() => gSync({ manual: true }), 50);
  return true;
}
async function gDisconnect() {
  const g = gc();
  if (!await confirmDlg('Desconectar do Google Agenda?', { ok: 'Desconectar', detail: 'O calendário “Minha Vida” continua no Google. Os eventos importados (somente leitura) saem daqui; os seus ficam.' })) return;
  if (g.token) { try { await fetch(`${G.REVOKE}?token=${encodeURIComponent(g.token)}`, { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' } }); } catch (e) { } }
  const ro = all('event').filter(e => e.ro).map(e => e.id); if (ro.length) await rawDel(ro);
  Object.assign(g, { connected: false, token: '', exp: 0, scope: '', lastError: '', conflicts: [] });
  await saveSettings(); toast('Desconectado do Google Agenda'); render();
}

/* ---------- chamadas à API ---------- */
class GErr extends Error { constructor(msg, status) { super(msg); this.status = status; } }
async function gapi(method, path, body, query) {
  const g = gc();
  if (!gTokenOk()) throw new GErr('auth', 401);
  const url = G.API + path + (query ? '?' + new URLSearchParams(query) : '');
  let res;
  try { res = await fetch(url, { method, headers: { Authorization: 'Bearer ' + g.token, ...(body ? { 'Content-Type': 'application/json' } : {}) }, body: body ? JSON.stringify(body) : undefined }); }
  catch (e) { throw new GErr('offline', 0); }
  if (res.status === 204) return null;
  let data = null; try { data = await res.json(); } catch (e) { }
  if (res.status === 401) { g.token = ''; g.exp = 0; throw new GErr('auth', 401); }
  if (!res.ok) throw new GErr((data && data.error && data.error.message) || `HTTP ${res.status}`, res.status);
  return data;
}
async function gListAll(calId, query) {
  const out = []; let pageToken;
  for (let i = 0; i < 20; i++) {
    const d = await gapi('GET', `/calendars/${encodeURIComponent(calId)}/events`, null, { maxResults: 2500, ...query, ...(pageToken ? { pageToken } : {}) });
    out.push(...(d.items || [])); pageToken = d.nextPageToken; if (!pageToken) break;
  }
  return out;
}

/* ---------- conversão entre formatos ---------- */
const compact = d => d.replace(/-/g, '');
function toGoogle(e) {
  const cat = S.settings.evCats.find(c => c.name === e.category);
  const tz = e.tz || TZ;
  const g = { summary: e.title || '(sem título)', description: e.description || '', location: e.location || '', extendedProperties: { private: { mvId: e.id } }, reminders: { useDefault: false, overrides: (e.reminders || []).slice(0, 5).map(m => ({ method: 'popup', minutes: m })) } };
  if (cat) g.colorId = G_COLOR[cat.color % 7];
  if (e.allDay || !isHm(e.start)) { g.start = { date: e.date }; g.end = { date: ymd(addDays(parseYmd(e.date), 1)) }; }
  else { const end = isHm(e.end) ? e.end : fromMin(Math.min(toMin(e.start) + 60, 1439)); g.start = { dateTime: `${e.date}T${e.start}:00`, timeZone: tz }; g.end = { dateTime: `${e.date}T${end}:00`, timeZone: tz }; }
  if (e.recurrence) {
    const F = { daily: 'DAILY', weekly: 'WEEKLY', monthly: 'MONTHLY', yearly: 'YEARLY' }[e.recurrence];
    const r = [`RRULE:FREQ=${F}${e.until ? ';UNTIL=' + compact(e.until) + (e.allDay ? '' : 'T235959Z') : ''}`];
    if ((e.exdates || []).length) r.push(e.allDay || !isHm(e.start) ? `EXDATE;VALUE=DATE:${e.exdates.map(compact).join(',')}` : `EXDATE;TZID=${tz}:${e.exdates.map(d => compact(d) + 'T' + e.start.replace(':', '') + '00').join(',')}`);
    g.recurrence = r;
  } else g.recurrence = [];
  return g;
}
function localParts(dt) { const d = new Date(dt); return { date: ymd(d), time: `${pad(d.getHours())}:${pad(d.getMinutes())}` }; }
function fromGoogle(g, base = {}) {
  const r = { ...base, type: 'event', title: g.summary || '(sem título)', description: g.description || '', location: g.location || '' };
  if (g.start && g.start.date) { r.allDay = true; r.date = g.start.date; r.start = ''; r.end = ''; }
  else if (g.start && g.start.dateTime) { const a = localParts(g.start.dateTime), b = localParts(g.end.dateTime); r.allDay = false; r.date = a.date; r.start = a.time; r.end = b.date === a.date ? b.time : '23:59'; }
  r.recurrence = ''; r.until = ''; r.exdates = [];
  for (const line of g.recurrence || []) {
    const m = line.match(/^RRULE:(.*)$/);
    if (m) { const f = (m[1].match(/FREQ=(\w+)/) || [])[1]; r.recurrence = { DAILY: 'daily', WEEKLY: 'weekly', MONTHLY: 'monthly', YEARLY: 'yearly' }[f] || ''; const u = (m[1].match(/UNTIL=(\d{8})/) || [])[1]; if (u) r.until = `${u.slice(0, 4)}-${u.slice(4, 6)}-${u.slice(6, 8)}`; }
    const x = line.match(/^EXDATE[^:]*:(.*)$/); if (x) r.exdates.push(...x[1].split(',').map(v => `${v.slice(0, 4)}-${v.slice(4, 6)}-${v.slice(6, 8)}`));
  }
  if (g.reminders && !g.reminders.useDefault) r.reminders = (g.reminders.overrides || []).map(o => o.minutes);
  else if (!base.reminders) r.reminders = [];
  if (g.colorId) { const k = Object.keys(G_COLOR).find(k => G_COLOR[k] === g.colorId); const c = k != null && S.settings.evCats.find(c => c.color % 7 === +k); if (c && !base.category) r.category = c.name; }
  if (!r.category) r.category = base.category || 'Pessoal';
  r.gLink = g.htmlLink || base.gLink || '';
  return r;
}

/* ---------- gravação sem mexer em updatedAt (metadados de sincronização) ---------- */
async function rawPut(recs) { recs = Array.isArray(recs) ? recs : [recs]; if (!S.memoryOnly) await DB.put('records', recs); recs.forEach(r => S.recs.set(r.id, r)); }
async function rawDel(ids) { if (!S.memoryOnly) await DB.del('records', ids); ids.forEach(id => S.recs.delete(id)); }
const gDirty = e => !e.ro && (!e.extId || (e.updatedAt || '') > (e.gSyncedAt || ''));
function gPendingCount() { const g = gc(); return all('event').filter(gDirty).length + (g.pendingDeletes || []).length; }
/** Chamado após qualquer gravação: agenda uma sincronização silenciosa. */
function gSchedule() {
  const g = gc(); if (!g.connected) return;
  clearTimeout(G.timer);
  G.timer = setTimeout(() => { if (gTokenOk() && navigator.onLine) gSync({}); else if (/agenda|config|hoje/.test(S.view)) render(); }, 1500);
}

/* ---------- sincronização ---------- */
async function gEnsureCalendar() {
  const g = gc();
  if (g.calendarId) { try { await gapi('GET', `/calendars/${encodeURIComponent(g.calendarId)}`); return; } catch (e) { if (e.status !== 404 && e.status !== 403) throw e; g.calendarId = ''; all('event').forEach(ev => { if (ev.extId && !ev.ro) { ev.extId = ''; ev.gSyncedAt = ''; } }); } }
  const c = await gapi('POST', '/calendars', { summary: 'Minha Vida', description: 'Eventos criados no app Minha Vida', timeZone: TZ });
  g.calendarId = c.id; await saveSettings();
}
async function gSync({ manual = false } = {}) {
  const g = gc();
  if (!g.connected || G.busy) return;
  if (!navigator.onLine) { g.lastError = 'Sem conexão — as alterações ficam na fila.'; if (manual) toast(g.lastError); render(); return; }
  if (!gTokenOk()) { if (manual) gConnect(); else { g.lastError = 'Sessão do Google expirada — toque em Sincronizar.'; render(); } return; }
  G.busy = true; render();
  const stats = { up: 0, down: 0, del: 0, imp: 0, conf: 0 };
  try {
    await gEnsureCalendar();
    const cal = encodeURIComponent(g.calendarId);
    // 1) exclusões pendentes
    for (const id of [...(g.pendingDeletes || [])]) {
      try { await gapi('DELETE', `/calendars/${cal}/events/${encodeURIComponent(id)}`); stats.del++; } catch (e) { if (![404, 410].includes(e.status)) throw e; }
      g.pendingDeletes = g.pendingDeletes.filter(x => x !== id); await saveSettings();
    }
    // 2) estado atual do calendário "Minha Vida" no Google
    const remote = new Map((await gListAll(g.calendarId, { showDeleted: true })).map(r => [r.id, r]));
    const nowIso = () => new Date().toISOString();
    for (const e of all('event').filter(x => !x.ro)) {
      if (!e.extId) {
        const r = await gapi('POST', `/calendars/${cal}/events`, toGoogle(e));
        await rawPut({ ...e, extId: r.id, gUpdated: r.updated, gSyncedAt: e.updatedAt, gLink: r.htmlLink }); stats.up++; continue;
      }
      const r = remote.get(e.extId); remote.delete(e.extId);
      const localDirty = (e.updatedAt || '') > (e.gSyncedAt || '');
      if (!r || r.status === 'cancelled') {
        if (localDirty) { const n = await gapi('POST', `/calendars/${cal}/events`, toGoogle(e)); await rawPut({ ...e, extId: n.id, gUpdated: n.updated, gSyncedAt: e.updatedAt, gLink: n.htmlLink }); stats.up++; }
        else { await removeRecs(e.id, { fromSync: true }); stats.down++; }
        continue;
      }
      const remoteDirty = (r.updated || '') > (e.gUpdated || '');
      if (localDirty && remoteDirty) { if (!(g.conflicts || []).some(c => c.id === e.id)) { g.conflicts = [...(g.conflicts || []), { id: e.id, remote: r }]; stats.conf++; } continue; }
      if (localDirty) { const u = await gapi('PUT', `/calendars/${cal}/events/${encodeURIComponent(e.extId)}`, toGoogle(e)); await rawPut({ ...e, gUpdated: u.updated, gSyncedAt: e.updatedAt, gLink: u.htmlLink }); stats.up++; }
      else if (remoteDirty) { const res = await commit(fromGoogle(r, e), { src: 'google' }); const x = res.recs[0]; await rawPut({ ...x, gUpdated: r.updated, gSyncedAt: x.updatedAt }); stats.down++; }
    }
    // 3) eventos criados direto no calendário "Minha Vida" pelo Google
    for (const r of remote.values()) {
      if (r.status === 'cancelled' || r.recurringEventId) continue;
      const res = await commit({ ...fromGoogle(r, {}), source: 'google', extId: r.id }, { src: 'google' });
      const x = res.recs[0]; await rawPut({ ...x, gUpdated: r.updated, gSyncedAt: x.updatedAt }); stats.down++;
    }
    // 4) outros eventos do Google (somente leitura), se autorizado
    if (g.importOthers && g.scope.includes(G.SCOPE_READ)) {
      const from = ymd(addDays(new Date(), -30)), to = ymd(addDays(new Date(), 365));
      const items = await gListAll('primary', { singleEvents: true, orderBy: 'startTime', timeMin: new Date(from + 'T00:00:00').toISOString(), timeMax: new Date(to + 'T23:59:59').toISOString() });
      const old = all('event').filter(e => e.ro).map(e => e.id);
      const fresh = items.filter(i => i.status !== 'cancelled' && !(i.extendedProperties && i.extendedProperties.private && i.extendedProperties.private.mvId)).map(i => ({ ...fromGoogle(i, { category: 'Google' }), id: 'g_' + i.id, ro: true, source: 'Google Agenda', status: 'ativo', createdAt: i.created || nowIso(), updatedAt: i.updated || nowIso(), links: [], tz: TZ }));
      if (!S.settings.evCats.some(c => c.name === 'Google')) { S.settings.evCats.push({ name: 'Google', color: 1 }); }
      const keep = new Set(fresh.map(f => f.id));
      await rawDel(old.filter(id => !keep.has(id))); await rawPut(fresh); stats.imp = fresh.length;
    }
    g.lastSync = nowIso(); g.lastError = '';
    await saveSettings();
    if (manual || stats.up || stats.down || stats.del || stats.conf) toast(`Google Agenda sincronizado${stats.up ? ` · ${stats.up} enviado(s)` : ''}${stats.down ? ` · ${stats.down} atualizado(s) daqui` : ''}${stats.del ? ` · ${stats.del} excluído(s)` : ''}${stats.conf ? ` · ${stats.conf} conflito(s) para decidir` : ''}`);
  } catch (e) {
    g.lastError = e.message === 'auth' ? 'Sessão do Google expirada — toque em Sincronizar.' : e.message === 'offline' ? 'Sem conexão — as alterações ficam na fila.' : 'Erro do Google: ' + e.message;
    await saveSettings().catch(() => { });
    if (manual && e.message === 'auth') { G.busy = false; gConnect(); return; }
    if (manual) toast(g.lastError);
  } finally { G.busy = false; render(); }
}
async function gResolve(id, keep) {
  const g = gc(); const c = (g.conflicts || []).find(x => x.id === id); if (!c) return;
  const e = byId(id);
  g.conflicts = g.conflicts.filter(x => x.id !== id);
  if (e) {
    if (keep === 'app') await rawPut({ ...e, gUpdated: c.remote.updated });           // fica sujo → será enviado
    else { const res = await commit(fromGoogle(c.remote, e), { src: 'google' }); const x = res.recs[0]; await rawPut({ ...x, gUpdated: c.remote.updated, gSyncedAt: x.updatedAt }); }
  }
  await saveSettings();
  if (keep === 'app') gSync({ manual: true }); else { toast('Mantida a versão do Google'); render(); }
}

/* ---------- interface na tela de configurações ---------- */
function gSettingsHtml() {
  const g = gc(); const pend = gPendingCount();
  if (!g.connected) return `<section class="card f" id="gcal"><h2>Google Agenda</h2>
    <p class="small" style="margin:0">Conecte para enviar seus eventos a um calendário <b>“Minha Vida”</b> no Google. Depois, adicionando sua conta Google ao app Calendário do iPhone, você ganha o <b>widget nativo</b> e <b>alarmes que tocam com o app fechado</b>.</p>
    ${g.lastError ? `<div class="err">${esc(g.lastError)}</div>` : ''}
    <details><summary class="small" style="font-weight:700;cursor:pointer;min-height:36px">Como obter o ID do cliente (uma vez, ~10 min)</summary><ol class="small" style="padding-left:20px;margin:8px 0">
      <li>Em <b>console.cloud.google.com</b>, crie um projeto (ex.: “Minha Vida”).</li>
      <li>Em <b>APIs e serviços → Biblioteca</b>, ative a <b>Google Calendar API</b>.</li>
      <li>Em <b>Google Auth Platform</b> (tela de consentimento OAuth): preencha nome e e-mail, público <b>Externo</b>, e deixe o app em <b>Teste</b>.</li>
      <li>Em <b>Público → Usuários de teste</b>, adicione o seu Gmail.</li>
      <li>Em <b>Clientes → Criar cliente</b>, tipo <b>Aplicativo da Web</b>. Em “Origens JavaScript autorizadas” coloque <code>${esc(location.origin)}</code> e em “URIs de redirecionamento autorizados” coloque <code>${esc(redirectUri())}</code>.</li>
      <li>Copie o <b>ID do cliente</b> e cole abaixo. Na primeira conexão o Google mostra “app não verificado”: toque em <b>Avançado → Acessar</b> (é o seu próprio app).</li></ol>
      <button type="button" class="btn sm" data-gcopy>${ic('copy', 's')} Copiar endereço de redirecionamento</button></details>
    <label>ID do cliente OAuth<input type="text" id="gcid" value="${esc(g.clientId)}" placeholder="0000-xxxx.apps.googleusercontent.com" autocomplete="off" autocapitalize="off" spellcheck="false"></label>
    <label class="cb small"><input type="checkbox" id="gimp" ${g.importOthers ? 'checked' : ''}> Também mostrar aqui meus outros eventos do Google (somente leitura)</label>
    <div><button type="button" class="btn p" data-gconnect>Conectar ao Google</button></div>
    <p class="tiny muted" style="margin:0">Permissão pedida: criar e gerenciar <b>apenas</b> o calendário “Minha Vida”${g.importOthers ? ' + ler seus eventos' : ''}. Nenhum segredo fica no código; o acesso dura 1 hora e é renovado com um toque.</p></section>`;
  const cf = g.conflicts || [];
  return `<section class="card f" id="gcal"><h2>Google Agenda <span class="pill green">conectado</span></h2>
    <p class="small" style="margin:0">Calendário <b>“Minha Vida”</b> · última sincronização: <b>${g.lastSync ? esc(new Date(g.lastSync).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })) : 'ainda não'}</b>${pend ? ` · <span class="pill amber">${pend} na fila</span>` : ''}</p>
    <p class="tiny muted" style="margin:0">${gTokenOk() ? `Sessão ativa até ${esc(new Date(g.exp).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }))}.` : 'Sessão expirada — “Sincronizar agora” renova com um toque.'}${g.importOthers ? ' Importando seus outros eventos (somente leitura).' : ''}</p>
    ${g.lastError ? `<div class="err">${esc(g.lastError)}</div>` : ''}
    ${cf.map(c => { const e = byId(c.id); return e ? `<div class="warn"><b>Conflito:</b> “${esc(e.title)}” mudou aqui e no Google.<div class="btns"><button type="button" class="btn sm" data-gres="${c.id}|app">Manter a do app</button><button type="button" class="btn sm" data-gres="${c.id}|google">Usar a do Google (${esc(fromGoogle(c.remote).date ? fDay(fromGoogle(c.remote).date) : '')} ${esc(fromGoogle(c.remote).start || '')})</button></div></div>` : ''; }).join('')}
    <div class="btns"><button type="button" class="btn p" data-gsync ${G.busy ? 'disabled' : ''}>${G.busy ? 'Sincronizando…' : 'Sincronizar agora'}</button><button type="button" class="btn" data-gdisc>Desconectar</button></div>
    <details><summary class="small" style="font-weight:700;cursor:pointer;min-height:36px">Widget e alarmes no iPhone</summary><ol class="small" style="padding-left:20px;margin:8px 0">
      <li><b>Ajustes → Apps → Calendário → Contas de Calendário → Adicionar Conta → Google</b>, e ative “Calendários”.</li>
      <li>No app Calendário, toque em <b>Calendários</b> e deixe <b>Minha Vida</b> marcado.</li>
      <li>Na Tela de Início, toque e segure → <b>Editar → Adicionar Widget → Calendário</b>. Também dá para pôr na Tela Bloqueada.</li>
      <li>Os lembretes que você escolhe em cada evento viram alertas do iPhone. Confira em <b>Ajustes → Notificações → Calendário</b>.</li></ol></details>
    <p class="tiny muted" style="margin:0">Eventos importados do Google aparecem aqui como somente leitura; edite-os no Google. Excluir aqui um evento sincronizado também o exclui do Google, com confirmação.</p></section>`;
}
function gBindSettings(m) {
  const g = gc();
  m.addEventListener('click', async e => {
    if (e.target.closest('[data-gconnect]')) { g.clientId = ($('#gcid', m).value || '').trim(); g.importOthers = $('#gimp', m).checked; await saveSettings(); gConnect(); }
    if (e.target.closest('[data-gsync]')) gSync({ manual: true });
    if (e.target.closest('[data-gdisc]')) gDisconnect();
    if (e.target.closest('[data-gcopy]')) { try { await navigator.clipboard.writeText(redirectUri()); toast('Endereço copiado'); } catch (err) { toast(redirectUri()); } }
    const r = e.target.closest('[data-gres]'); if (r) { const [id, k] = r.dataset.gres.split('|'); gResolve(id, k); }
  });
}
/** Faixa discreta na agenda quando há algo para sincronizar. */
function gBannerHtml() {
  const g = gc(); if (!g.connected) return '';
  const pend = gPendingCount(); const cf = (g.conflicts || []).length;
  if (G.busy) return '<div class="ok small">Sincronizando com o Google…</div>';
  if (!pend && !cf && !g.lastError) return '';
  return `<div class="warn row"><span class="sp small">${cf ? `${cf} conflito(s) com o Google` : pend ? `${pend} alteração(ões) aguardando o Google` : esc(g.lastError)}</span><button class="btn sm" data-${cf ? 'go="config"' : 'gsyncnow'}>${cf ? 'Resolver' : 'Sincronizar'}</button></div>`;
}
