/* Minha Vida — núcleo: utilidades, banco local (IndexedDB), registros, formulários e ações seguras. */
'use strict';
const APP_VERSION = '1.7.4';
const P = window.MVParser;
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 9);
const pad = n => String(n).padStart(2, '0');
const ymd = P.ymd;
const parseYmd = s => { const [y, m, d] = String(s).split('-').map(Number); return new Date(y, m - 1, d); };
const addDays = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
const today = () => ymd(new Date());
const isYmd = s => /^\d{4}-\d{2}-\d{2}$/.test(s || '') && !isNaN(parseYmd(s));
const isHm = s => /^([01]\d|2[0-3]):[0-5]\d$/.test(s || '');
const toMin = hm => { const [h, m] = hm.split(':').map(Number); return h * 60 + m; };
const fromMin = m => `${pad(Math.floor(m / 60) % 24)}:${pad(m % 60)}`;
const TZ = (() => { try { return Intl.DateTimeFormat().resolvedOptions().timeZone; } catch (e) { return 'America/Sao_Paulo'; } })();
const fmt = (s, o) => { try { return new Intl.DateTimeFormat('pt-BR', o).format(typeof s === 'string' ? parseYmd(s) : s); } catch (e) { return String(s); } };
const fDay = s => fmt(s, { weekday: 'short', day: 'numeric', month: 'short' }).replace(/\./g, '');
const fLong = s => fmt(s, { weekday: 'long', day: 'numeric', month: 'long' });
const money = c => ((c || 0) / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
const moneyIn = c => c == null ? '' : ((c / 100).toFixed(2)).replace('.', ',');
const daysBetween = (a, b) => Math.round((parseYmd(b) - parseYmd(a)) / 864e5);
const relDay = s => { const n = daysBetween(today(), s); if (n === 0) return 'hoje'; if (n === 1) return 'amanhã'; if (n === -1) return 'ontem'; if (n > 1 && n < 7) return fmt(s, { weekday: 'long' }); if (n < 0) return `há ${-n} dias`; return fDay(s); };
const cap = s => s ? s[0].toUpperCase() + s.slice(1) : s;
const norm = s => P.strip(String(s || '').toLowerCase()).replace(/\s+/g, ' ').trim();

/* ---------- ícones (SVG próprio, sem dependências) ---------- */
const ICONS = {
  hoje: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
  agenda: '<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M3 10h18M8 3v4M16 3v4"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  chat: '<path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z"/><path d="M9 11h.01M12 11h.01M15 11h.01"/>',
  more: '<rect x="4" y="4" width="6" height="6" rx="1.5"/><rect x="14" y="4" width="6" height="6" rx="1.5"/><rect x="4" y="14" width="6" height="6" rx="1.5"/><rect x="14" y="14" width="6" height="6" rx="1.5"/>',
  check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
  x: '<path d="M6 6l12 12M18 6L6 18"/>',
  left: '<path d="M15 5l-7 7 7 7"/>', right: '<path d="M9 5l7 7-7 7"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/>',
  tasks: '<path d="M9 6h11M9 12h11M9 18h11"/><path d="M4 6l1 1 2-2M4 12l1 1 2-2M4 18l1 1 2-2"/>',
  cap: '<path d="M2 9l10-5 10 5-10 5z"/><path d="M6 11v5c3 2 9 2 12 0v-5"/>',
  star: '<path d="M12 3l2.8 5.7 6.2.9-4.5 4.4 1 6.2L12 17.3 6.5 20.2l1-6.2L3 9.6l6.2-.9z"/>',
  wallet: '<rect x="3" y="6" width="18" height="14" rx="3"/><path d="M3 10h18M16 15h2"/>',
  repeat: '<path d="M17 2l3 3-3 3"/><path d="M4 11V9a4 4 0 0 1 4-4h12M7 22l-3-3 3-3"/><path d="M20 13v2a4 4 0 0 1-4 4H4"/>',
  target: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/>',
  note: '<path d="M6 3h9l4 4v14H6z"/><path d="M14 3v5h5M9 13h7M9 17h5"/>',
  inbox: '<path d="M3 13l3-8h12l3 8v6H3z"/><path d="M3 13h5l1 2h6l1-2h5"/>',
  gear: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>',
  focus: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="3"/>',
  review: '<path d="M4 4h16v12H5.2L4 17.2z"/><path d="M8 9l2.5 2.5L16 7"/>',
  clip: '<path d="M21 11.5l-8.6 8.6a5 5 0 0 1-7.1-7.1l8.6-8.6a3.5 3.5 0 1 1 5 5l-8.6 8.6a2 2 0 0 1-2.8-2.8l7.9-7.9"/>',
  send: '<path d="M4 12l16-8-6 16-2.5-6.5z"/>',
  mic: '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/>',
  link: '<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1"/><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/>',
  alert: '<path d="M12 3l10 18H2z"/><path d="M12 10v5M12 18h.01"/>',
  trash: '<path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/>',
  copy: '<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V5a1 1 0 0 0-1-1H5a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h3"/>',
  later: '<circle cx="12" cy="13" r="8"/><path d="M12 9v4l2.5 2.5M9 2h6"/>',
  edit: '<path d="M4 20h4L19 9l-4-4L4 16z"/>',
  moon: '<path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z"/>',
  flask: '<path d="M9 3h6M10 3v6L4.5 18.5A2 2 0 0 0 6.2 21.5h11.6a2 2 0 0 0 1.7-3L14 9V3"/><path d="M7 15h10"/>'
};
const ic = (n, cls = '') => `<svg class="i ${cls}" viewBox="0 0 24 24" aria-hidden="true">${ICONS[n] || ''}</svg>`;

/* ---------- banco local ---------- */
const DB = {
  db: null, ok: false, err: null,
  async open() {
    try {
      if (!('indexedDB' in window)) throw new Error('IndexedDB indisponível neste navegador');
      this.db = await new Promise((res, rej) => {
        const r = indexedDB.open('minhavida', 1);
        r.onupgradeneeded = () => { const d = r.result; if (!d.objectStoreNames.contains('records')) d.createObjectStore('records', { keyPath: 'id' }); if (!d.objectStoreNames.contains('files')) d.createObjectStore('files', { keyPath: 'id' }); };
        r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); r.onblocked = () => rej(new Error('Banco bloqueado por outra aba'));
      });
      this.ok = true;
    } catch (e) { this.ok = false; this.err = e; console.warn(e); }
  },
  _req(store, mode, fn) {
    if (!this.ok) return Promise.reject(new Error('Armazenamento local indisponível'));
    return new Promise((res, rej) => {
      let out; const t = this.db.transaction(store, mode); const st = t.objectStore(store);
      out = fn(st);
      t.oncomplete = () => res(out && 'result' in out ? out.result : undefined);
      t.onerror = () => rej(t.error); t.onabort = () => rej(t.error || new Error('Operação cancelada'));
    });
  },
  all(store) { return this.ok ? this._req(store, 'readonly', st => st.getAll()) : Promise.resolve([]); },
  get(store, id) { return this._req(store, 'readonly', st => st.get(id)); },
  put(store, v) { return this._req(store, 'readwrite', st => { (Array.isArray(v) ? v : [v]).forEach(x => st.put(x)); }); },
  del(store, ids) { return this._req(store, 'readwrite', st => { (Array.isArray(ids) ? ids : [ids]).forEach(x => st.delete(x)); }); },
  clear() { return Promise.all([this._req('records', 'readwrite', st => st.clear()), this._req('files', 'readwrite', st => st.clear())]); }
};

/* ---------- estado e configurações ---------- */
const EV_COLORS = ['var(--c1)', 'var(--c2)', 'var(--c3)', 'var(--c4)', 'var(--c5)', 'var(--c6)', 'var(--c7)'];
const DEFAULTS = {
  id: 'settings', type: 'settings', name: '', theme: 'auto', weekStart: 0, dayStart: 6, dayEnd: 23,
  autoSimple: false, defaultReminder: 30, inAppAlerts: true, quiet: { on: false, from: '22:00', to: '07:00' }, showFinanceHome: true,
  home: ['agenda', 'prioridades', 'leituras', 'atrasadas', 'prazos', 'financas', 'habitos', 'entrada'].map(id => ({ id, on: true })),
  evCats: [{ name: 'Acadêmico', color: 0 }, { name: 'Trabalho', color: 1 }, { name: 'Saúde', color: 2 }, { name: 'Pessoal', color: 4 }, { name: 'Prazos', color: 3 }, { name: 'Outros', color: 6 }],
  expCats: ['Alimentação', 'Transporte', 'Moradia', 'Saúde', 'Educação', 'Lazer', 'Assinaturas', 'Compras', 'Cuidados pessoais', 'Outros'],
  incCats: ['Bolsa', 'Salário', 'Vendas', 'Presente', 'Outros'],
  budgets: {}, learn: {}, ops: [], fired: [], lastBackup: null, onboarded: false
};
const S = { recs: new Map(), settings: null, files: new Map(), view: 'hoje', params: {}, swReg: null, memoryOnly: false };

function all(type) { const a = []; for (const r of S.recs.values()) if (r.type === type) a.push(r); return a; }
function byId(id) { return S.recs.get(id); }
function set() { return S.settings; }

async function loadAll() {
  await DB.open();
  if (!DB.ok) S.memoryOnly = true;
  const rows = await DB.all('records').catch(() => []);
  for (const r of rows) S.recs.set(r.id, r);
  const st = S.recs.get('settings');
  S.settings = Object.assign(structuredClone(DEFAULTS), st || {});
  // garante novos módulos da tela inicial
  DEFAULTS.home.forEach((h, i) => { if (!S.settings.home.find(x => x.id === h.id)) S.settings.home.splice(Math.min(i, S.settings.home.length), 0, { ...h }); });
  S.recs.delete('settings');
  // limpa histórico antigo (mantém os 400 mais recentes)
  const logs = all('log').sort((a, b) => b.at.localeCompare(a.at));
  if (logs.length > 400) { const drop = logs.slice(400).map(l => l.id); drop.forEach(id => S.recs.delete(id)); DB.del('records', drop).catch(() => { }); }
}
async function saveSettings() { if (DB.ok) await DB.put('records', S.settings); }

/* ---------- gravação com histórico, idempotência e desfazer ---------- */
const STATUS_DEF = { event: 'ativo', task: 'aberta', tx: 'realizado', opp: 'salva', note: 'ativa', goal: 'ativa', habit: 'ativo', acad: 'planejado', inbox: 'pendente', account: 'ativa' };
function stamp(rec, src) {
  const now = new Date().toISOString();
  if (!rec.id) rec.id = uid();
  if (!rec.createdAt) rec.createdAt = now;
  rec.updatedAt = now;
  rec.source = rec.source || src || 'manual';
  if (!rec.status) rec.status = STATUS_DEF[rec.type] || 'ativo';
  if (!rec.links) rec.links = [];
  if (rec.type === 'event' && !rec.tz) rec.tz = TZ;
  return rec;
}
/** Grava registros. Só devolve sucesso depois que o banco confirma. opId impede duplicar em repetições. */
async function commit(recs, { opId = null, label = '', src } = {}) {
  recs = Array.isArray(recs) ? recs : [recs];
  if (opId && S.settings.ops.includes(opId)) return { dup: true, recs: [] };
  const befores = recs.map(r => r.id && S.recs.has(r.id) ? structuredClone(S.recs.get(r.id)) : null);
  recs.forEach(r => stamp(r, src));
  const group = uid();
  const logs = recs.map((r, i) => ({ id: 'log_' + uid(), type: 'log', at: new Date().toISOString(), group, opId, action: befores[i] ? 'alterou' : 'criou', rid: r.id, rtype: r.type, title: r.title || r.description || r.name || '', before: befores[i] }));
  if (!S.memoryOnly) await DB.put('records', [...recs, ...logs]);
  recs.forEach(r => S.recs.set(r.id, r)); logs.forEach(l => S.recs.set(l.id, l));
  if (opId) { S.settings.ops.push(opId); S.settings.ops = S.settings.ops.slice(-300); await saveSettings().catch(() => { }); }
  if (src !== 'google' && recs.some(r => r.type === 'event') && typeof gSchedule === 'function') gSchedule();
  return { recs, befores, group };
}
async function removeRecs(ids, { fromSync = false } = {}) {
  ids = Array.isArray(ids) ? ids : [ids];
  const befores = ids.map(id => S.recs.get(id)).filter(Boolean).map(r => structuredClone(r));
  const gdel = fromSync ? [] : befores.filter(b => b.type === 'event' && b.extId && !b.ro).map(b => b.extId);
  if (gdel.length && S.settings.gcal) { S.settings.gcal.pendingDeletes = [...new Set([...(S.settings.gcal.pendingDeletes || []), ...gdel])]; await saveSettings().catch(() => { }); if (typeof gSchedule === 'function') gSchedule(); }
  const group = uid();
  const logs = befores.map(b => ({ id: 'log_' + uid(), type: 'log', at: new Date().toISOString(), group, action: 'excluiu', rid: b.id, rtype: b.type, title: b.title || b.description || b.name || '', before: b }));
  if (!S.memoryOnly) { await DB.del('records', ids); await DB.put('records', logs); }
  ids.forEach(id => S.recs.delete(id)); logs.forEach(l => S.recs.set(l.id, l));
  return befores;
}
/** Desfaz: recria o que foi excluído, restaura versões anteriores, remove o que foi criado. */
async function undoCommit(res) {
  const puts = [], dels = [];
  const gq = S.settings.gcal;
  if (res.deleted) res.deleted.forEach(d => {
    const r = { ...d };
    if (r.type === 'event' && r.extId && gq) { if ((gq.pendingDeletes || []).includes(r.extId)) gq.pendingDeletes = gq.pendingDeletes.filter(x => x !== r.extId); else { r.extId = ''; r.gSyncedAt = ''; } }
    puts.push(r);
  });
  if (res.recs) res.recs.forEach((r, i) => { const b = res.befores && res.befores[i]; if (b) puts.push({ ...b, updatedAt: new Date().toISOString() }); else { dels.push(r.id); if (r.type === 'event' && r.extId && gq) gq.pendingDeletes = [...new Set([...(gq.pendingDeletes || []), r.extId])]; } });
  if (gq) await saveSettings().catch(() => { });
  if (!S.memoryOnly) { if (puts.length) await DB.put('records', puts); if (dels.length) await DB.del('records', dels); }
  puts.forEach(r => S.recs.set(r.id, r)); dels.forEach(id => S.recs.delete(id));
  if (typeof gSchedule === 'function' && [...puts, ...(res.recs || [])].some(r => r.type === 'event')) gSchedule();
}

/* ---------- aprendizado de categorias a partir das correções ---------- */
const STOP = new Set(['de', 'da', 'do', 'com', 'para', 'pra', 'no', 'na', 'em', 'um', 'uma', 'os', 'as', 'reais', 'real', 'gastei', 'paguei', 'comprei', 'recebi', 'hoje', 'ontem']);
function learnCat(text, cat) {
  if (!cat || !text) return;
  const L = S.settings.learn;
  for (const w of P.words(text)) { if (STOP.has(w) || /^\d+$/.test(w)) continue; L[w] = L[w] || {}; L[w][cat] = (L[w][cat] || 0) + 1; }
  const keys = Object.keys(L); if (keys.length > 1500) keys.slice(0, keys.length - 1500).forEach(k => delete L[k]);
  saveSettings().catch(() => { });
}

/* ---------- interface: avisos, folhas, diálogos ---------- */
function toast(msg, { undo, ms = 6000, action } = {}) {
  const box = $('#toast'); const el = document.createElement('div'); el.className = 'toast'; el.setAttribute('role', 'status');
  el.innerHTML = `<span class="sp">${esc(msg)}</span>${undo ? '<button data-u>Desfazer</button>' : ''}${action ? `<button data-a>${esc(action.label)}</button>` : ''}`;
  [...box.children].forEach(c => c.remove());
  box.appendChild(el);
  const kill = () => el.remove(); const t = setTimeout(kill, ms);
  if (undo) el.querySelector('[data-u]').onclick = async () => { clearTimeout(t); kill(); try { await undo(); toast('Alteração desfeita'); render(); } catch (e) { toast('Não foi possível desfazer: ' + e.message); } };
  if (action) el.querySelector('[data-a]').onclick = () => { clearTimeout(t); kill(); action.fn(); };
}
const sheets = [];
function openSheet({ title, body, footer = '', onMount, onClose, cls = '' }) {
  const scrim = document.createElement('div'); scrim.className = 'scrim';
  scrim.innerHTML = `<div class="sheet ${cls}" role="dialog" aria-modal="true" aria-label="${esc(title)}"><header><h3>${esc(title)}</h3><button class="ib" data-close aria-label="Fechar">${ic('x')}</button></header><div class="body">${body}</div>${footer ? `<footer>${footer}</footer>` : ''}</div>`;
  document.body.appendChild(scrim); document.body.style.overflow = 'hidden';
  const api = {
    el: scrim.firstElementChild, scrim,
    close() { scrim.remove(); sheets.splice(sheets.indexOf(api), 1); if (!sheets.length) document.body.style.overflow = ''; onClose && onClose(); },
    set(b, f) { api.el.querySelector('.body').innerHTML = b; if (f === undefined) return; const ft = api.el.querySelector('footer'); if (f !== null) { if (ft) ft.innerHTML = f; else api.el.insertAdjacentHTML('beforeend', `<footer>${f}</footer>`); } else if (ft) ft.remove(); }
  };
  sheets.push(api);
  scrim.addEventListener('click', e => { if (e.target === scrim || e.target.closest('[data-close]')) api.close(); });
  onMount && onMount(api);
  setTimeout(() => { const f = api.el.querySelector('[autofocus]') || api.el.querySelector('.body input:not([type=checkbox]),.body textarea'); if (f && !matchMedia('(pointer:coarse)').matches) f.focus(); }, 60);
  return api;
}
document.addEventListener('keydown', e => { if (e.key === 'Escape' && sheets.length) sheets[sheets.length - 1].close(); });
function confirmDlg(msg, { ok = 'Confirmar', danger = false, detail = '' } = {}) {
  return new Promise(res => {
    let done = false;
    const sh = openSheet({ title: 'Confirmar', body: `<p style="margin:0 0 6px;font-size:16px">${esc(msg)}</p>${detail ? `<p class="muted small">${esc(detail)}</p>` : ''}`, footer: `<button class="btn" data-no>Cancelar</button><button class="btn ${danger ? 'd' : 'p'}" data-yes>${esc(ok)}</button>`, onClose: () => { if (!done) res(false); } });
    sh.el.querySelector('[data-no]').onclick = () => { done = true; sh.close(); res(false); };
    sh.el.querySelector('[data-yes]').onclick = () => { done = true; sh.close(); res(true); };
  });
}

/* ---------- esquemas dos registros ---------- */
const REC_OPTS = [['', 'Não repete'], ['daily', 'Todo dia'], ['weekly', 'Toda semana'], ['monthly', 'Todo mês'], ['yearly', 'Todo ano']];
const OPP_STATUS = ['salva', 'em análise', 'preparando documentos', 'inscrita', 'aguardando resultado', 'aprovada', 'não aprovada', 'arquivada'];
const OPP_KINDS = ['Edital', 'Bolsa', 'Curso', 'Congresso', 'Concurso', 'Vaga', 'Pós-graduação', 'Prêmio', 'Outro'];
const ACAD_KINDS = ['Disciplina', 'Avaliação/entrega', 'Leitura/artigo', 'Projeto de pesquisa', 'Experimento', 'Manuscrito/submissão', 'Evento científico', 'Processo seletivo', 'Bolsa', 'Curso/certificado', 'Extensão', 'Apresentação'];
const ACAD_STATUS = ['planejado', 'em andamento', 'pendente', 'concluído', 'pausado'];
const TYPE_LABEL = { event: 'Evento', task: 'Tarefa', tx: 'Lançamento', opp: 'Oportunidade', note: 'Nota', goal: 'Meta', habit: 'Hábito', acad: 'Registro acadêmico', inbox: 'Item da caixa de entrada', account: 'Conta' };
const evCatNames = () => S.settings.evCats.map(c => c.name);
const evColor = name => { const c = S.settings.evCats.find(x => x.name === name); return EV_COLORS[c ? c.color % EV_COLORS.length : 6]; };
const projects = () => [...new Set([...all('task'), ...all('note'), ...all('acad')].map(r => r.project).filter(Boolean))].sort();

function schema(type, rec = {}) {
  switch (type) {
    case 'event': return [
      { k: 'title', l: 'Título', t: 'text', req: 1 },
      { row: [{ k: 'date', l: 'Data', t: 'date', req: 1 }, { k: 'allDay', l: 'Dia inteiro', t: 'check' }] },
      { row: [{ k: 'start', l: 'Início', t: 'time', cls: 'timeonly' }, { k: 'end', l: 'Fim', t: 'time', cls: 'timeonly' }] },
      { row: [{ k: 'category', l: 'Categoria', t: 'select', o: evCatNames() }, { k: 'location', l: 'Local', t: 'text' }] },
      { row: [{ k: 'recurrence', l: 'Repetição', t: 'select', o: REC_OPTS }, { k: 'until', l: 'Repetir até', t: 'date', hint: 'opcional' }] },
      { k: 'reminders', l: 'Lembretes (antes do início)', t: 'multi', o: [[10, '10 min'], [30, '30 min'], [60, '1 h'], [120, '2 h'], [1440, '1 dia'], [2880, '2 dias']] },
      { k: 'description', l: 'Descrição', t: 'textarea' }];
    case 'task': return [
      { k: 'title', l: 'Título', t: 'text', req: 1 },
      { row: [{ k: 'due', l: 'Prazo', t: 'date' }, { k: 'dueTime', l: 'Horário', t: 'time', hint: 'opcional' }] },
      { row: [{ k: 'priority', l: 'Prioridade', t: 'select', o: [[1, 'Baixa'], [2, 'Média'], [3, 'Alta']] }, { k: 'duration', l: 'Duração estimada (min)', t: 'number' }] },
      { row: [{ k: 'project', l: 'Projeto', t: 'text', list: projects() }, { k: 'tags', l: 'Etiquetas', t: 'tags', hint: 'separe por vírgula' }] },
      { k: 'recurrence', l: 'Repetição', t: 'select', o: REC_OPTS, hint: 'ao concluir, a próxima é criada' },
      { k: 'subtasks', l: 'Subtarefas', t: 'list' },
      { k: 'description', l: 'Descrição', t: 'textarea' }];
    case 'tx': {
      const kind = rec.kind || 'despesa';
      const cats = kind === 'receita' ? S.settings.incCats : S.settings.expCats;
      const accs = all('account').map(a => [a.id, a.name]);
      return [
        { k: 'kind', l: 'Tipo', t: 'seg', o: [['despesa', 'Despesa'], ['receita', 'Receita'], ['transferencia', 'Transferência']] },
        { row: [{ k: 'amountCents', l: 'Valor (R$)', t: 'money', req: 1 }, { k: 'date', l: 'Data', t: 'date', req: 1 }] },
        { k: 'description', l: 'Descrição', t: 'text', req: 1 },
        kind === 'transferencia' ? { row: [{ k: 'account', l: 'De (conta)', t: 'select', o: [['', '—'], ...accs] }, { k: 'toAccount', l: 'Para (conta/cartão)', t: 'select', o: [['', '—'], ...accs] }] }
          : { row: [{ k: 'category', l: 'Categoria', t: 'select', o: cats }, { k: 'account', l: kind === 'receita' ? 'Conta' : 'Conta ou cartão', t: 'select', o: [['', '—'], ...accs] }] },
        { row: [{ k: 'status', l: 'Situação', t: 'select', o: [['realizado', 'Realizado'], ['previsto', 'Previsto']] }, rec.id ? { k: '_', t: 'blank' } : { k: 'installments', l: 'Parcelas', t: 'number', hint: 'compra parcelada' }] },
        { k: 'recurrence', l: 'Repetição', t: 'select', o: [['', 'Não repete'], ['monthly', 'Todo mês (cria os próximos como previstos)']] },
        { k: 'notes', l: 'Observações', t: 'textarea' }];
    }
    case 'account': return rec.kind === 'Cartão de crédito' ? [
      { k: 'name', l: 'Nome do cartão', t: 'text', req: 1 },
      { row: [{ k: 'kind', l: 'Tipo', t: 'select', o: ['Conta corrente', 'Poupança', 'Carteira', 'Cartão de crédito', 'Investimento'] }, { k: 'limitCents', l: 'Limite (R$)', t: 'money', hint: 'opcional' }] },
      { row: [{ k: 'closingDay', l: 'Dia de fechamento', t: 'number', hint: '1 a 31' }, { k: 'dueDay', l: 'Dia de vencimento', t: 'number', hint: '1 a 31' }] },
      { k: 'initialCents', l: 'Fatura já em aberto (R$)', t: 'money', hint: 'o que você já deve hoje, se houver' }]
      : [
      { k: 'name', l: 'Nome', t: 'text', req: 1 },
      { row: [{ k: 'kind', l: 'Tipo', t: 'select', o: ['Conta corrente', 'Poupança', 'Carteira', 'Cartão de crédito', 'Investimento'] }, { k: 'initialCents', l: 'Saldo inicial (R$)', t: 'money' }] }];
    case 'opp': return [
      { k: 'title', l: 'Título', t: 'text', req: 1 },
      { row: [{ k: 'kind', l: 'Tipo', t: 'select', o: OPP_KINDS }, { k: 'status', l: 'Status', t: 'select', o: OPP_STATUS }] },
      { row: [{ k: 'institution', l: 'Instituição', t: 'text' }, { k: 'area', l: 'Área', t: 'text' }] },
      { row: [{ k: 'modality', l: 'Modalidade', t: 'select', o: ['', 'Presencial', 'Online', 'Híbrido'] }, { k: 'location', l: 'Local', t: 'text' }] },
      { row: [{ k: 'deadline', l: 'Prazo de inscrição', t: 'date' }, { k: 'cost', l: 'Custo', t: 'text' }] },
      { row: [{ k: 'examDate', l: 'Prova', t: 'date' }, { k: 'interviewDate', l: 'Entrevista', t: 'date' }] },
      { row: [{ k: 'resultDate', l: 'Resultado', t: 'date' }, { k: 'startDate', l: 'Início', t: 'date' }] },
      { row: [{ k: 'url', l: 'Link', t: 'url' }, { k: 'contact', l: 'Contato', t: 'text' }] },
      { k: 'interest', l: 'Interesse', t: 'select', o: [[3, 'Alto'], [2, 'Médio'], [1, 'Baixo']] },
      { k: 'requirements', l: 'Requisitos', t: 'textarea' },
      { k: 'docs', l: 'Documentos a preparar', t: 'list' },
      { k: 'notes', l: 'Anotações', t: 'textarea' },
      { k: 'evidence', l: 'Publicação original (evidência)', t: 'textarea', hint: 'preservada como veio' }];
    case 'acad': {
      const k = rec.kind || 'Disciplina';
      const f = [{ k: 'kind', l: 'Tipo', t: 'select', o: ACAD_KINDS }, { k: 'title', l: 'Título', t: 'text', req: 1 },
      { row: [{ k: 'status', l: 'Status', t: 'select', o: ACAD_STATUS }, { k: 'date', l: /Disciplina|Projeto/.test(k) ? 'Término / próximo marco' : 'Data ou prazo', t: 'date' }] },
      { k: 'project', l: 'Projeto ou disciplina vinculada', t: 'text', list: projects() }];
      if (/Leitura|Manuscrito/.test(k)) f.push({ row: [{ k: 'authors', l: 'Autores', t: 'text' }, { k: 'doi', l: 'DOI', t: 'text' }] }, { k: 'ref', l: 'Referência completa', t: 'textarea' });
      if (/Manuscrito/.test(k)) f.push({ k: 'journal', l: 'Periódico / etapa', t: 'text' });
      if (/Experimento/.test(k)) f.push({ k: 'protocol', l: 'Protocolo / hipótese', t: 'textarea' }, { k: 'samples', l: 'Amostras (identificadores)', t: 'textarea', hint: 'não registre dados identificáveis de participantes' }, { k: 'people', l: 'Responsáveis', t: 'text' }, { k: 'results', l: 'Resultados', t: 'textarea' });
      if (/Projeto/.test(k)) f.push({ k: 'objectives', l: 'Hipótese e objetivos', t: 'textarea' });
      if (/Disciplina/.test(k)) f.push({ k: 'schedule', l: 'Horários / professor(a)', t: 'text' });
      f.push({ k: 'checklist', l: /Processo|Bolsa/.test(k) ? 'Requisitos / documentos' : 'Etapas / conteúdos', t: 'list' }, { k: 'url', l: 'Link', t: 'url' }, { k: 'notes', l: 'Notas qualitativas', t: 'textarea' });
      return f;
    }
    case 'note': return [{ k: 'title', l: 'Título', t: 'text' }, { k: 'body', l: 'Texto', t: 'textarea', big: 1 }, { row: [{ k: 'tags', l: 'Etiquetas', t: 'tags' }, { k: 'project', l: 'Projeto', t: 'text', list: projects() }] }, { k: 'pinned', l: 'Fixar no topo', t: 'check' }];
    case 'goal': return [{ k: 'title', l: 'Objetivo', t: 'text', req: 1 }, { k: 'deadline', l: 'Prazo', t: 'date' }, { k: 'steps', l: 'Etapas', t: 'list' }, { k: 'notes', l: 'Por que importa', t: 'textarea' }];
    case 'habit': return [{ k: 'title', l: 'Hábito', t: 'text', req: 1 }, { k: 'target', l: 'Vezes por semana (meta flexível)', t: 'select', o: [[7, 'Todo dia'], [6, '6×'], [5, '5×'], [4, '4×'], [3, '3×'], [2, '2×'], [1, '1×']] }, { k: 'notes', l: 'Notas', t: 'textarea' }];
    case 'inbox': return [{ k: 'text', l: 'Conteúdo', t: 'textarea', big: 1 }, { k: 'url', l: 'Link', t: 'url' }];
  }
  return [];
}

function fieldHtml(f, rec, miss) {
  if (f.row) return `<div class="${f.row.length === 3 ? 'three' : 'two'}">${f.row.map(x => fieldHtml(x, rec, miss)).join('')}</div>`;
  if (f.t === 'blank') return '<div></div>';
  const v = rec[f.k]; const id = 'f_' + f.k; const m = miss && miss.includes(f.k) ? ' miss' : '';
  const lab = `<span>${esc(f.l)}${f.req ? ' <span aria-hidden="true">*</span>' : ''}${f.hint ? ` <span class="hint">· ${esc(f.hint)}</span>` : ''}</span>`;
  const cls = `${f.cls || ''}${m}`;
  const opt = o => Array.isArray(o) ? o : [o, o || '—'];
  switch (f.t) {
    case 'text': case 'url': {
      const dl = f.list && f.list.length ? `<datalist id="dl_${f.k}">${f.list.map(x => `<option value="${esc(x)}">`).join('')}</datalist>` : '';
      return `<label class="${cls}" for="${id}">${lab}<input id="${id}" name="${f.k}" type="${f.t === 'url' ? 'url' : 'text'}" value="${esc(v)}" ${f.req ? 'required' : ''} ${dl ? `list="dl_${f.k}"` : ''} autocomplete="off" ${f.t === 'url' ? 'inputmode="url" placeholder="https://"' : ''}>${dl}</label>`;
    }
    case 'date': return `<label class="${cls}" for="${id}">${lab}<input id="${id}" name="${f.k}" type="date" value="${esc(v || '')}"></label>`;
    case 'time': return `<label class="${cls}" for="${id}">${lab}<input id="${id}" name="${f.k}" type="time" value="${esc(v || '')}"></label>`;
    case 'number': return `<label class="${cls}" for="${id}">${lab}<input id="${id}" name="${f.k}" type="number" inputmode="numeric" min="0" value="${esc(v ?? '')}"></label>`;
    case 'money': return `<label class="${cls}" for="${id}">${lab}<input id="${id}" name="${f.k}" type="text" inputmode="decimal" placeholder="0,00" value="${esc(moneyIn(v))}"></label>`;
    case 'textarea': return `<label class="${cls}" for="${id}">${lab}<textarea id="${id}" name="${f.k}" ${f.big ? 'style="min-height:180px"' : ''}>${esc(v || '')}</textarea></label>`;
    case 'check': return `<label class="cb ${cls}"><input type="checkbox" name="${f.k}" ${v ? 'checked' : ''}> ${esc(f.l)}</label>`;
    case 'tags': return `<label class="${cls}" for="${id}">${lab}<input id="${id}" name="${f.k}" type="text" value="${esc((v || []).join(', '))}" autocomplete="off"></label>`;
    case 'select': {
      const opts = f.o.map(opt);
      const has = opts.some(([a]) => String(a) === String(v ?? ''));
      const extra = v != null && v !== '' && !has ? `<option value="${esc(v)}" selected>${esc(v)}</option>` : '';
      return `<label class="${cls}" for="${id}">${lab}<select id="${id}" name="${f.k}">${extra}${opts.map(([a, b]) => `<option value="${esc(a)}" ${String(a) === String(v ?? '') ? 'selected' : ''}>${esc(b)}</option>`).join('')}</select></label>`;
    }
    case 'seg': return `<div class="${cls}"><div class="seg" role="radiogroup" aria-label="${esc(f.l)}">${f.o.map(([a, b]) => `<button type="button" role="radio" aria-checked="${v === a}" class="${v === a ? 'on' : ''}" data-seg="${f.k}" data-v="${esc(a)}">${esc(b)}</button>`).join('')}</div><input type="hidden" name="${f.k}" value="${esc(v || f.o[0][0])}"></div>`;
    case 'multi': return `<div class="${cls}"><div class="small" style="font-weight:600;color:var(--ink2);margin-bottom:6px">${lab}</div><div class="opts">${f.o.map(([a, b]) => `<label><input type="checkbox" name="${f.k}" value="${a}" ${(v || []).map(Number).includes(Number(a)) ? 'checked' : ''}> ${esc(b)}</label>`).join('')}</div></div>`;
    case 'list': return `<div class="subs ${cls}" data-list="${f.k}"><div class="small" style="font-weight:600;color:var(--ink2);margin-bottom:6px">${lab}</div>${(v || []).map(listRow).join('')}<button type="button" class="btn sm" data-addrow>${ic('plus', 's')} Adicionar</button></div>`;
  }
  return '';
}
const listRow = (x = { t: '', done: false }) => `<div class="srow"><input type="checkbox" aria-label="feito" ${x.done ? 'checked' : ''}><input type="text" value="${esc(x.t)}" aria-label="item"><button type="button" class="ib" data-delrow aria-label="Remover">${ic('x', 's')}</button></div>`;

function formHtml(type, rec, miss) { return `<form class="f" data-type="${type}" novalidate>${schema(type, rec).map(f => fieldHtml(f, rec, miss)).join('')}<button type="submit" hidden></button></form>`; }
function bindForm(form, onChangeKind) {
  const sync = () => { const ad = form.querySelector('[name=allDay]'); $$('.timeonly', form).forEach(el => el.style.display = ad && ad.checked ? 'none' : ''); };
  form.addEventListener('change', e => { if (e.target.name === 'allDay') sync(); if (e.target.name === 'kind' && onChangeKind) onChangeKind(); });
  form.addEventListener('click', e => {
    const sg = e.target.closest('[data-seg]');
    if (sg) { const k = sg.dataset.seg; form.querySelector(`[name=${k}]`).value = sg.dataset.v; $$(`[data-seg=${k}]`, form).forEach(b => { b.classList.toggle('on', b === sg); b.setAttribute('aria-checked', b === sg); }); if (k === 'kind' && onChangeKind) onChangeKind(); }
    if (e.target.closest('[data-addrow]')) { const b = e.target.closest('[data-addrow]'); b.insertAdjacentHTML('beforebegin', listRow()); b.previousElementSibling.querySelector('input[type=text]').focus(); }
    if (e.target.closest('[data-delrow]')) e.target.closest('.srow').remove();
  });
  sync();
}
function readForm(form, type, base = {}) {
  const r = { ...base, type };
  const flat = []; schema(type, base).forEach(f => f.row ? flat.push(...f.row) : flat.push(f));
  for (const f of flat) {
    if (!f.k || f.t === 'blank') continue;
    if (f.t === 'list') { r[f.k] = $$(`[data-list=${f.k}] .srow`, form).map(row => ({ t: row.querySelector('input[type=text]').value.trim(), done: row.querySelector('input[type=checkbox]').checked })).filter(x => x.t); continue; }
    if (f.t === 'multi') { r[f.k] = $$(`[name=${f.k}]:checked`, form).map(x => Number(x.value)); continue; }
    const el = form.querySelector(`[name=${f.k}]`); if (!el) continue;
    if (f.t === 'check') r[f.k] = el.checked;
    else if (f.t === 'money') r[f.k] = el.value.trim() ? P.parseMoney(el.value) : null;
    else if (f.t === 'number') r[f.k] = el.value === '' ? null : Number(el.value);
    else if (f.t === 'tags') r[f.k] = el.value.split(',').map(x => x.trim()).filter(Boolean);
    else if (f.t === 'select' && /^(priority|interest|target)$/.test(f.k)) r[f.k] = Number(el.value);
    else r[f.k] = el.value.trim();
  }
  return r;
}
function validate(r) {
  const errs = [];
  const flat = []; schema(r.type, r).forEach(f => f.row ? flat.push(...f.row) : flat.push(f));
  for (const f of flat) if (f.req && (r[f.k] == null || r[f.k] === '')) errs.push(`Preencha “${f.l}”.`);
  for (const k of ['date', 'due', 'until', 'deadline', 'examDate', 'interviewDate', 'resultDate', 'startDate']) if (r[k] && !isYmd(r[k])) errs.push('Data inválida.');
  if (r.type === 'event' && !r.allDay) {
    if (!isHm(r.start)) errs.push('Informe o horário de início ou marque “Dia inteiro”.');
    if (r.end && !isHm(r.end)) errs.push('Horário de fim inválido.');
    if (isHm(r.start) && isHm(r.end) && toMin(r.end) <= toMin(r.start)) errs.push('O fim precisa ser depois do início.');
  }
  if (r.type === 'event' && r.until && r.date && r.until < r.date) errs.push('“Repetir até” é anterior à data do evento.');
  if (r.type === 'tx') {
    if (r.amountCents != null && !(r.amountCents > 0)) errs.push('O valor precisa ser maior que zero.');
    if (r.kind === 'transferencia' && r.account && r.account === r.toAccount) errs.push('Escolha contas diferentes na transferência.');
    if (r.installments != null && (r.installments < 1 || r.installments > 48)) errs.push('Parcelas: entre 1 e 48.');
  }
  if (r.url && !/^https?:\/\/[^\s]+\.[^\s]+/.test(r.url)) errs.push('Link inválido (use http:// ou https://).');
  for (const k of ['closingDay', 'dueDay']) if (r[k] != null && r[k] !== '' && !(r[k] >= 1 && r[k] <= 31)) errs.push('Dia de fechamento/vencimento: de 1 a 31.');
  return errs;
}
const safeUrl = u => /^https?:\/\//i.test(u || '') ? u : null;

/* ---------- agenda: ocorrências, recorrências, conflitos ---------- */
function stepDate(d0, rec, n) {
  if (rec === 'daily') return addDays(d0, n);
  if (rec === 'weekly') return addDays(d0, 7 * n);
  if (rec === 'monthly') { const y = d0.getFullYear(), m = d0.getMonth() + n; const last = new Date(y, m + 1, 0).getDate(); return new Date(y, m, Math.min(d0.getDate(), last)); }
  if (rec === 'yearly') { const y = d0.getFullYear() + n; const last = new Date(y, d0.getMonth() + 1, 0).getDate(); return new Date(y, d0.getMonth(), Math.min(d0.getDate(), last)); }
  return null;
}
function occurrences(from, to, { tasks = true } = {}) {
  const F = parseYmd(from), T = parseYmd(to), out = [];
  for (const e of all('event')) {
    if (!isYmd(e.date) || e.status === 'cancelado') continue;
    const d0 = parseYmd(e.date); const until = e.until && isYmd(e.until) ? parseYmd(e.until) : null; const ex = e.exdates || [];
    const push = d => { const ds = ymd(d); if (ex.includes(ds)) return; const st = e.allDay ? null : e.start; out.push({ kind: 'event', rec: e, date: ds, start: st, end: e.allDay ? null : (isHm(e.end) ? e.end : fromMin(Math.min(toMin(st) + 60, 1439))), key: e.id + '@' + ds, color: evColor(e.category) }); };
    if (!e.recurrence) { if (d0 >= F && d0 <= T) push(d0); continue; }
    let n = 0; const diff = Math.floor((F - d0) / 864e5);
    if (diff > 0) n = e.recurrence === 'daily' ? diff : e.recurrence === 'weekly' ? Math.floor(diff / 7) : e.recurrence === 'monthly' ? Math.max(0, (F.getFullYear() - d0.getFullYear()) * 12 + F.getMonth() - d0.getMonth() - 1) : Math.max(0, F.getFullYear() - d0.getFullYear() - 1);
    for (let i = 0; i < 1500; i++, n++) { const d = stepDate(d0, e.recurrence, n); if (d > T || (until && d > until)) break; if (d >= F) push(d); }
  }
  if (tasks) for (const t of all('task')) if (isYmd(t.due) && t.due >= from && t.due <= to) out.push({ kind: 'task', rec: t, date: t.due, start: isHm(t.dueTime) ? t.dueTime : null, end: null, key: 't' + t.id, color: 'var(--ink3)' });
  out.sort((a, b) => a.date.localeCompare(b.date) || (a.start ? 1 : 0) - (b.start ? 1 : 0) || (a.start || '').localeCompare(b.start || ''));
  return out;
}
function conflictKeys(occs) {
  const keys = new Set(); const byDay = {};
  occs.filter(o => o.kind === 'event' && o.start).forEach(o => (byDay[o.date] = byDay[o.date] || []).push(o));
  for (const d in byDay) { const a = byDay[d]; for (let i = 0; i < a.length; i++) for (let j = i + 1; j < a.length; j++) if (toMin(a[i].start) < toMin(a[j].end) && toMin(a[j].start) < toMin(a[i].end)) { keys.add(a[i].key); keys.add(a[j].key); } }
  return keys;
}
function conflictsWith(draft) {
  if (!draft.date || draft.allDay || !isHm(draft.start)) return [];
  const end = isHm(draft.end) ? draft.end : fromMin(toMin(draft.start) + 60);
  return occurrences(draft.date, draft.date, { tasks: false }).filter(o => o.start && o.rec.id !== draft.id && toMin(o.start) < toMin(end) && toMin(draft.start) < toMin(o.end));
}

/* ---------- tarefas ---------- */
const openTasks = () => all('task').filter(t => t.status !== 'concluída');
function taskScore(t) { const td = today(); let s = (t.priority || 2) * 10; if (t.due) { const d = daysBetween(td, t.due); s += d < 0 ? 40 : d === 0 ? 30 : d <= 2 ? 15 : d <= 7 ? 5 : 0; } return s; }
async function toggleTask(t) {
  const before = structuredClone(t);
  const done = t.status !== 'concluída';
  const upd = { ...t, status: done ? 'concluída' : 'aberta', doneAt: done ? new Date().toISOString() : null };
  const recs = [upd];
  if (done && t.recurrence && isYmd(t.due)) {
    const nx = stepDate(parseYmd(t.due), t.recurrence, 1);
    const exists = all('task').some(x => x.seriesOf === (t.seriesOf || t.id) && x.due === ymd(nx));
    if (!exists) recs.push({ ...structuredClone(t), id: undefined, createdAt: undefined, status: 'aberta', doneAt: null, due: ymd(nx), seriesOf: t.seriesOf || t.id, subtasks: (t.subtasks || []).map(s => ({ ...s, done: false })), source: 'recorrência' });
  }
  const res = await commit(recs);
  res.befores[0] = before;
  toast(done ? (recs.length > 1 ? `Concluída · próxima em ${fDay(recs[1].due)}` : 'Tarefa concluída') : 'Tarefa reaberta', { undo: () => undoCommit(res) });
  render();
}

/* ---------- finanças ---------- */
const txs = () => all('tx');
function monthRange(ym) { const [y, m] = ym.split('-').map(Number); return [ymd(new Date(y, m - 1, 1)), ymd(new Date(y, m, 0))]; }
function sumTx(list, kind, status) { return list.filter(t => t.kind === kind && (!status || t.status === status)).reduce((a, t) => a + (t.amountCents || 0), 0); }
function accountBalance(acc) {
  let b = acc.kind === 'Cartão de crédito' ? -(acc.initialCents || 0) : (acc.initialCents || 0);
  for (const t of txs()) {
    if (t.status !== 'realizado') continue;
    if (t.kind === 'receita' && t.account === acc.id) b += t.amountCents;
    if (t.kind === 'despesa' && t.account === acc.id) b -= t.amountCents;
    if (t.kind === 'transferencia') { if (t.account === acc.id) b -= t.amountCents; if (t.toAccount === acc.id) b += t.amountCents; }
  }
  return b;
}
function registeredBalance() {
  const accs = all('account').filter(a => a.kind !== 'Cartão de crédito');
  let total = accs.reduce((a, x) => a + accountBalance(x), 0);
  // lançamentos realizados sem conta também entram no saldo registrado
  for (const t of txs()) if (t.status === 'realizado' && !t.account) { if (t.kind === 'receita') total += t.amountCents; if (t.kind === 'despesa') total -= t.amountCents; }
  return total;
}
/** Expande parcelas / recorrência mensal em vários lançamentos (os futuros como “previsto”). */
function expandTx(r) {
  const n = r.installments && r.installments > 1 ? Math.floor(r.installments) : 0;
  if (n) {
    const group = uid(); const base = Math.floor(r.amountCents / n); const rest = r.amountCents - base * n;
    return Array.from({ length: n }, (_, i) => ({ ...r, id: undefined, installments: undefined, amountCents: base + (i === 0 ? rest : 0), date: ymd(stepDate(parseYmd(r.date), 'monthly', i)), installment: { n: i + 1, of: n, group, totalCents: r.amountCents }, description: `${r.description} (${i + 1}/${n})`, status: i === 0 ? r.status : 'previsto' }));
  }
  if (r.recurrence === 'monthly' && !r.id) {
    const group = uid();
    return Array.from({ length: 12 }, (_, i) => ({ ...r, id: undefined, recurrence: undefined, date: ymd(stepDate(parseYmd(r.date), 'monthly', i)), series: group, status: i === 0 ? r.status : 'previsto' }));
  }
  const x = { ...r }; delete x.installments; return [x];
}

/* ---------- ações vindas do assistente / captura ---------- */
function actionFromParse(p, source = 'assistente') {
  const a = { opId: uid(), intent: p.intent, missing: p.missing || [], uncertain: p.uncertain || [], evidence: p.evidence || {}, confidence: p.confidence || 0, text: p.text, source };
  const f = p.fields || {};
  switch (p.intent) {
    case 'event': a.type = 'event'; a.rec = { type: 'event', title: f.title || '', date: f.date || '', allDay: !!f.allDay, start: f.start || '', end: f.end || '', category: f.category || 'Pessoal', recurrence: f.recurrence || '', reminders: f.reminders || [], location: '', description: '' }; break;
    case 'expense': case 'income': case 'transfer': a.type = 'tx'; a.rec = { type: 'tx', kind: f.kind, amountCents: f.amountCents, date: f.date, description: f.description, category: f.category || '', status: f.status, installments: f.installments || null, account: '' }; break;
    case 'note': a.type = 'note'; a.rec = { type: 'note', title: f.title, body: f.body, tags: [] }; break;
    case 'opportunity': a.type = 'opp'; a.rec = { type: 'opp', status: 'salva', interest: 2, ...f }; break;
    default: a.type = 'task'; a.rec = { type: 'task', title: f.title || p.text, due: f.due || '', dueTime: f.dueTime || '', priority: f.priority || 2, duration: f.duration || null, recurrence: f.recurrence || '', subtasks: [], tags: [], description: f.url ? f.url : '' };
      if (p.intent === 'unknown' || p.intent === 'link') a.uncertain = [...a.uncertain, 'não identifiquei o tipo com segurança — confira se é uma tarefa'];
  }
  if (a.type === 'event' && a.missing.includes('end')) a.uncertain.push('duração não informada — preencha o fim ou deixe em branco (1 h)');
  if (a.type === 'event' && a.missing.includes('reminders')) a.uncertain.push('pediu aviso sem dizer quando — escolha a antecedência');
  return a;
}
const FIELD_PT = { title: 'título', date: 'data', end: 'fim', amountCents: 'valor', reminders: 'lembrete', institution: 'instituição', deadline: 'prazo', start: 'início', description: 'descrição', category: 'categoria', time: 'horário', recurrence: 'repetição', reminder: 'lembrete', duration: 'duração', installments: 'parcelas', amount: 'valor' };
function evidenceHtml(a) {
  const ev = Object.entries(a.evidence || {}).filter(([k, v]) => v && typeof v === 'string');
  return ev.length ? `<div class="tiny muted" style="margin-bottom:8px">Trechos usados: ${ev.map(([k, v]) => `<b>${esc(FIELD_PT[k] || k)}</b> “${esc(v)}”`).join(' · ')}</div>` : '';
}
/** Mostra a prévia editável de uma ação e grava só após confirmação. */
function actionPanel(a, { onDone, inChat } = {}) {
  const host = document.createElement('div');
  const draw = () => {
    const conf = a.type === 'event' ? conflictsWith(a.rec) : [];
    const dup = a.type === 'opp' ? findDupOpp(a.rec) : null;
    const missLabels = a.missing.filter(k => !(k === 'end' && a.type === 'event') && k !== 'reminders').map(k => FIELD_PT[k] || k);
    host.innerHTML = `<div class="card preview">
      <div class="chips" role="group" aria-label="Tipo de registro">${[['event', 'Evento'], ['task', 'Tarefa'], ['tx', 'Finanças'], ['opp', 'Oportunidade'], ['note', 'Nota']].map(([t, l]) => `<button type="button" class="chip ${a.type === t ? 'on' : ''}" data-ty="${t}">${l}</button>`).join('')}</div>
      ${a.ai ? '<div class="tiny muted" style="margin-bottom:6px"><span class="pill">interpretado pela IA</span> confira antes de salvar</div>' : ''}${evidenceHtml(a)}
      ${missLabels.length ? `<div class="warn">${ic('alert', 's')} Falta: ${esc(missLabels.join(', '))}. Não preenchi por conta própria.</div>` : ''}
      ${a.uncertain.map(u => `<div class="warn">${esc(cap(u))}</div>`).join('')}
      ${conf.length ? `<div class="err">${ic('alert', 's')} Conflito com ${conf.map(o => `“${esc(o.rec.title)}” (${o.start}–${o.end})`).join(', ')}</div>` : ''}
      ${dup ? `<div class="err">Parece já estar salva: “${esc(dup.title)}”. <button class="btn sm" data-opendup="${dup.id}">Abrir</button></div>` : ''}
      ${formHtml(a.type, a.rec, a.missing)}
      <div class="errs"></div>
      <div class="btns"><button class="btn p" data-save>${ic('check', 's')} Salvar</button><button class="btn" data-inbox>Guardar na caixa de entrada</button><button class="btn ghost" data-cancel>Descartar</button></div>
    </div>`;
    const form = host.querySelector('form');
    bindForm(form, () => { a.rec = readForm(form, a.type, a.rec); draw(); });
    form.addEventListener('change', e => { if (a.type === 'event' && /^(date|start|end|allDay)$/.test(e.target.name)) { a.rec = readForm(form, a.type, a.rec); a.missing = a.missing.filter(k => k !== e.target.name); draw(); } });
    form.addEventListener('submit', e => { e.preventDefault(); host.querySelector('[data-save]').click(); });
  };
  host.addEventListener('click', async e => {
    const ty = e.target.closest('[data-ty]');
    if (ty) { const form = host.querySelector('form'); const cur = readForm(form, a.type, a.rec); a.rec = convertDraft(cur, ty.dataset.ty, a.text); a.type = ty.dataset.ty; a.missing = []; draw(); return; }
    if (e.target.closest('[data-opendup]')) { editRec(byId(e.target.closest('[data-opendup]').dataset.opendup)); return; }
    if (e.target.closest('[data-cancel]')) { host.innerHTML = `<div class="tiny muted">Descartado — nada foi salvo.</div>`; onDone && onDone(null); return; }
    if (e.target.closest('[data-inbox]')) { const r = await commit({ type: 'inbox', text: a.text || '', origin: 'texto' }, { opId: a.opId + 'i' }); host.innerHTML = `<div class="ok">Guardado na caixa de entrada.</div>`; toast('Guardado na caixa de entrada', { undo: () => undoCommit(r) }); onDone && onDone(r); render(); return; }
    if (e.target.closest('[data-save]')) {
      const form = host.querySelector('form');
      const rec = readForm(form, a.type, a.rec);
      const errs = validate(rec);
      if (errs.length) { host.querySelector('.errs').innerHTML = `<div class="err">${errs.map(esc).join('<br>')}</div>`; return; }
      const btn = e.target.closest('[data-save]'); btn.disabled = true;
      try {
        const res = await saveDraft(rec, a);
        if (res.dup) { host.innerHTML = `<div class="warn">Esta ação já tinha sido salva — não dupliquei.</div>`; return; }
        host.innerHTML = `<div class="ok">${ic('check', 's')} ${esc(resultText(res.recs))}</div>`;
        onDone && onDone(res);
      } catch (err) { btn.disabled = false; host.querySelector('.errs').innerHTML = `<div class="err">Não foi salvo: ${esc(err.message)}</div>`; }
    }
  });
  draw();
  return host;
}
function convertDraft(cur, to, text) {
  const title = cur.title || cur.description || (text || '').split('\n')[0].slice(0, 80);
  const date = cur.date || cur.due || cur.deadline || '';
  if (to === 'event') return { type: 'event', title, date, allDay: !cur.start && !cur.dueTime, start: cur.start || cur.dueTime || '', end: cur.end || '', category: 'Pessoal', recurrence: cur.recurrence || '', reminders: cur.reminders || [] };
  if (to === 'task') return { type: 'task', title, due: date, dueTime: cur.start || cur.dueTime || '', priority: cur.priority || 2, subtasks: [], tags: [], description: cur.description && cur.description !== title ? cur.description : '' };
  if (to === 'tx') return { type: 'tx', kind: cur.kind || 'despesa', description: title, date: date || today(), amountCents: cur.amountCents ?? null, status: 'realizado', category: 'Outros' };
  if (to === 'note') return { type: 'note', title, body: cur.body || text || '', tags: [] };
  if (to === 'opp') { const p = P.parseOpportunity(text || title); return { type: 'opp', status: 'salva', interest: 2, ...p.fields, title: p.fields.title || title }; }
  return cur;
}
async function saveDraft(rec, a) {
  let recs = rec.type === 'tx' ? expandTx(rec) : [rec];
  if (rec.type === 'event' && !rec.allDay && rec.start && !rec.end) rec.end = fromMin(Math.min(toMin(rec.start) + 60, 1439));
  recs.forEach(r => r.source = a.source || 'assistente');
  const res = await commit(recs, { opId: a.opId });
  if (res.dup) return res;
  if (rec.type === 'tx' && rec.kind !== 'transferencia') learnCat(rec.description, rec.category);
  if (a.inboxId) { const ib = byId(a.inboxId); if (ib) await commit({ ...ib, links: [...(ib.links || []), ...res.recs.map(r => r.id)] }); }
  toast(resultText(res.recs), { undo: () => undoCommit(res), action: rec.type === 'opp' ? { label: 'Criar prazos', fn: () => oppFollowUp(res.recs[0]) } : null });
  render();
  if (rec.type === 'opp' && (rec.deadline || rec.examDate)) setTimeout(() => oppFollowUp(res.recs[0]), 350);
  return res;
}
function resultText(recs) {
  const r = recs[0]; if (!r) return 'Salvo';
  if (r.type === 'event') return `Evento salvo: ${r.title} · ${fDay(r.date)}${r.allDay ? '' : ' ' + r.start}`;
  if (r.type === 'task') return `Tarefa salva: ${r.title}${r.due ? ' · ' + fDay(r.due) : ''}`;
  if (r.type === 'tx') return recs.length > 1 ? `${recs.length} lançamentos salvos (${r.installment ? 'parcelas' : 'recorrência'})` : `${cap(r.kind === 'transferencia' ? 'transferência' : r.kind)} salva: ${money(r.amountCents)} · ${r.description}`;
  if (r.type === 'opp') return `Oportunidade salva: ${r.title}`;
  if (r.type === 'note') return 'Nota salva';
  if (r.type === 'account') return r.kind === 'Cartão de crédito' ? `Cartão salvo: ${r.name}` : `Conta salva: ${r.name}`;
  return 'Salvo';
}
function findDupOpp(r) {
  const u = (r.url || '').replace(/[#?].*$/, '').replace(/\/$/, '').toLowerCase(); const t = norm(r.title);
  return all('opp').find(o => o.id !== r.id && ((u && (o.url || '').replace(/[#?].*$/, '').replace(/\/$/, '').toLowerCase() === u) || (t.length > 8 && norm(o.title) === t))) || null;
}
/** Sugere evento de prazo e tarefas — cria só o que for marcado. */
function oppFollowUp(o) {
  if (!o) return;
  const dates = [['deadline', 'Prazo de inscrição'], ['examDate', 'Prova'], ['interviewDate', 'Entrevista'], ['resultDate', 'Resultado']].filter(([k]) => isYmd(o[k]));
  const td = today();
  const sug = [];
  dates.forEach(([k, l]) => sug.push({ id: 'e_' + k, label: `Evento “${l}: ${o.title}” em ${fDay(o[k])}`, rec: { type: 'event', title: `${l}: ${o.title}`, date: o[k], allDay: true, category: 'Prazos', reminders: [1440], description: o.url || '', links: [o.id] } }));
  if (isYmd(o.deadline)) {
    const prep = ymd(addDays(parseYmd(o.deadline), -3)); const dueP = prep < td ? td : prep;
    sug.push({ id: 't_docs', label: `Tarefa “Preparar documentos” até ${fDay(dueP)}`, rec: { type: 'task', title: `Preparar documentos — ${o.title}`, due: dueP, priority: 3, project: 'Oportunidades', subtasks: (o.docs || []).map(d => ({ t: d.t, done: false })), links: [o.id] } });
    sug.push({ id: 't_insc', label: `Tarefa “Fazer inscrição” até ${fDay(o.deadline)}`, rec: { type: 'task', title: `Fazer inscrição — ${o.title}`, due: o.deadline, priority: 3, project: 'Oportunidades', description: o.url || '', links: [o.id] } });
  }
  if (!sug.length) { toast('Sem datas para criar prazos'); return; }
  const sh = openSheet({ title: 'Criar prazos e tarefas', body: `<p class="muted small" style="margin-top:0">Nada é criado sem a sua marcação. Inscrições e envio de documentos continuam com você.</p>${sug.map(s => `<label class="cb"><input type="checkbox" value="${s.id}" checked> ${esc(s.label)}</label>`).join('')}`, footer: `<button class="btn" data-close>Agora não</button><button class="btn p" data-go>Criar selecionados</button>` });
  const opId = uid();
  sh.el.querySelector('[data-go]').onclick = async () => {
    const pick = $$('input:checked', sh.el).map(i => sug.find(s => s.id === i.value).rec);
    if (!pick.length) { sh.close(); return; }
    try { const res = await commit(pick, { opId, src: 'oportunidade' }); await commit({ ...byId(o.id), links: [...(byId(o.id).links || []), ...res.recs.map(r => r.id)] }); sh.close(); toast(`${res.recs.length} item(ns) criados`, { undo: () => undoCommit(res) }); render(); }
    catch (e) { toast('Não foi possível criar: ' + e.message); }
  };
}

/* ---------- editor genérico ---------- */
function newRec(type, preset = {}) { const base = { type, ...preset }; if (type === 'task') Object.assign(base, { priority: 2, subtasks: [], tags: [], ...preset }); if (type === 'tx') Object.assign(base, { kind: 'despesa', status: 'realizado', date: today(), category: 'Outros', ...preset }); if (type === 'event') Object.assign(base, { date: today(), category: 'Pessoal', reminders: [], ...preset }); if (type === 'opp') Object.assign(base, { status: 'salva', interest: 2, kind: 'Edital', ...preset }); if (type === 'acad') Object.assign(base, { kind: 'Disciplina', status: 'planejado', ...preset }); if (type === 'habit') Object.assign(base, { target: 7, log: [], ...preset }); if (type === 'account') Object.assign(base, { kind: 'Conta corrente', initialCents: 0, ...preset }); return editRec(base); }
function editRec(rec, { occDate } = {}) {
  if (!rec) return;
  if (rec.ro) {
    const sh = openSheet({ title: 'Evento do Google', body: `<h3 style="margin:0 0 6px;font-family:var(--disp);font-size:22px">${esc(rec.title)}</h3><p style="margin:0">${esc(cap(fLong(rec.date)))}${rec.allDay ? ' · dia inteiro' : ` · ${esc(rec.start)}–${esc(rec.end)}`}</p>${rec.location ? `<p class="small muted">${esc(rec.location)}</p>` : ''}${rec.description ? `<p class="small pre">${esc(rec.description.slice(0, 800))}</p>` : ''}<p class="tiny muted">Importado do seu Google Agenda (somente leitura). Para mudar, edite no Google.</p>${safeUrl(rec.gLink) ? `<a class="btn" href="${esc(rec.gLink)}" target="_blank" rel="noopener noreferrer">Abrir no Google Agenda</a>` : ''}` });
    return sh;
  }
  const isNew = !rec.id || !S.recs.has(rec.id);
  let draft = structuredClone(rec);
  const extra = () => {
    let h = '';
    if (!isNew && rec.type === 'event') {
      const g = `https://calendar.google.com/calendar/render?action=TEMPLATE&text=${encodeURIComponent(rec.title)}&dates=${gDates(rec)}&details=${encodeURIComponent(rec.description || '')}&location=${encodeURIComponent(rec.location || '')}`;
      h += `<div class="btns"><a class="btn sm" href="${esc(g)}" target="_blank" rel="noopener">Abrir no Google Agenda</a><button class="btn sm" data-ics>Exportar .ics</button>${rec.recurrence && occDate ? `<button class="btn sm d" data-skip>Excluir só ${esc(fDay(occDate))}</button>` : ''}</div>`;
      if (rec.recurrence) h += '<p class="tiny muted">Alterações valem para toda a série.</p>';
    }
    if (!isNew && rec.type === 'opp') h += `<div class="btns"><button class="btn sm" data-follow>Criar prazos e tarefas</button>${safeUrl(rec.url) ? `<a class="btn sm" href="${esc(rec.url)}" target="_blank" rel="noopener noreferrer">Abrir publicação</a>` : ''}</div>`;
    if (!isNew && rec.links && rec.links.length) h += `<div class="tiny muted" style="margin-top:10px">Vinculado a: ${rec.links.map(id => byId(id)).filter(Boolean).map(r => `<button class="btn sm ghost" data-open="${r.id}">${esc(TYPE_LABEL[r.type])}: ${esc(r.title || r.description || '')}</button>`).join(' ')}</div>`;
    if (!isNew) h += `<p class="tiny muted" style="margin-top:12px">Criado ${esc(new Date(rec.createdAt).toLocaleString('pt-BR'))} · origem: ${esc(rec.source || 'manual')}${rec.updatedAt !== rec.createdAt ? ' · alterado ' + esc(new Date(rec.updatedAt).toLocaleString('pt-BR')) : ''}</p>`;
    return h;
  };
  const body = () => `${formHtml(rec.type, draft)}<div class="errs"></div>${extra()}`;
  const footer = `${isNew ? '' : `<button class="btn d" data-del>${ic('trash', 's')} Excluir</button>${/task|event|opp|note|acad/.test(rec.type) ? '<button class="btn" data-dup>Duplicar</button>' : ''}`}<button class="btn p" data-save>Salvar</button>`;
  const sh = openSheet({ title: (isNew ? 'Novo: ' : '') + (TYPE_LABEL[rec.type] || 'Registro'), body: body(), footer });
  const rebind = () => bindForm($('form', sh.el), () => { draft = readForm($('form', sh.el), rec.type, draft); sh.set(body()); rebind(); });
  rebind();
  sh.el.addEventListener('click', async e => {
    if (e.target.closest('[data-open]')) { editRec(byId(e.target.closest('[data-open]').dataset.open)); return; }
    if (e.target.closest('[data-ics]')) { downloadFile(`${slug(rec.title)}.ics`, toICS([rec]), 'text/calendar'); return; }
    if (e.target.closest('[data-follow]')) { oppFollowUp(rec); return; }
    if (e.target.closest('[data-skip]')) { const res = await commit({ ...rec, exdates: [...(rec.exdates || []), occDate] }); sh.close(); toast('Ocorrência removida', { undo: () => undoCommit(res) }); render(); return; }
    if (e.target.closest('[data-dup]')) { const c = structuredClone(rec); delete c.id; delete c.createdAt; c.title = (c.title || '') + ' (cópia)'; if (c.type === 'task') c.status = 'aberta'; const res = await commit(c); sh.close(); toast('Duplicado', { undo: () => undoCommit(res) }); render(); return; }
    if (e.target.closest('[data-del]')) {
      const many = rec.type === 'tx' && rec.installment ? all('tx').filter(t => t.installment && t.installment.group === rec.installment.group) : rec.type === 'tx' && rec.series ? all('tx').filter(t => t.series === rec.series && t.date >= rec.date) : null;
      let ids = [rec.id];
      if (rec.type === 'event' && rec.extId && !await confirmDlg(`Excluir “${rec.title}”${rec.recurrence ? ' (toda a série)' : ''}?`, { ok: 'Excluir', danger: true, detail: 'Ele também será excluído do Google Agenda na próxima sincronização.' })) return;
      if (many && many.length > 1) { const allP = await confirmDlg(`Excluir também os outros ${many.length - 1} lançamentos ${rec.installment ? 'desta compra parcelada' : 'futuros desta recorrência'}?`, { ok: 'Excluir todos', danger: true, detail: 'Cancelar exclui só este.' }); if (allP) ids = many.map(t => t.id); }
      else if (rec.type === 'account' && all('tx').some(t => t.account === rec.id || t.toAccount === rec.id)) { if (!await confirmDlg('Esta conta tem lançamentos. Excluir mesmo assim?', { ok: 'Excluir', danger: true, detail: 'Os lançamentos continuam, sem conta.' })) return; }
      try { const deleted = await removeRecs(ids); sh.close(); toast(ids.length > 1 ? `${ids.length} itens excluídos` : 'Excluído', { undo: () => undoCommit({ deleted }) }); render(); } catch (err) { toast('Não foi possível excluir: ' + err.message); }
      return;
    }
    if (e.target.closest('[data-save]')) {
      const form = $('form', sh.el); const r = readForm(form, rec.type, draft);
      if (rec.type === 'event' && !r.allDay && r.start && !r.end) r.end = fromMin(Math.min(toMin(r.start) + 60, 1439));
      const errs = validate(r);
      if (errs.length) { $('.errs', sh.el).innerHTML = `<div class="err">${errs.map(esc).join('<br>')}</div>`; return; }
      if (r.type === 'event') { const c = conflictsWith(r); if (c.length && !await confirmDlg(`Há conflito com “${c[0].rec.title}” (${c[0].start}–${c[0].end}). Salvar mesmo assim?`, { ok: 'Salvar' })) return; }
      if (r.type === 'opp' && isNew) { const d = findDupOpp(r); if (d && !await confirmDlg(`Já existe “${d.title}”. Salvar outra mesmo assim?`, { ok: 'Salvar' })) return; }
      try {
        const recs = r.type === 'tx' && isNew ? expandTx(r) : [r];
        const res = await commit(recs);
        if (r.type === 'tx' && r.kind !== 'transferencia' && (isNew || r.category !== rec.category)) learnCat(r.description, r.category);
        sh.close(); toast(isNew ? resultText(res.recs) : 'Alterações salvas', { undo: () => undoCommit(res) }); render();
        if (isNew && r.type === 'opp' && (r.deadline || r.examDate)) setTimeout(() => oppFollowUp(res.recs[0]), 350);
      } catch (err) { $('.errs', sh.el).innerHTML = `<div class="err">Não foi salvo: ${esc(err.message)}</div>`; }
    }
  });
  return sh;
}

/* ---------- arquivos: exportação ---------- */
const slug = s => norm(s).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || 'arquivo';
function downloadFile(name, content, mime) {
  const blob = content instanceof Blob ? content : new Blob([content], { type: mime + ';charset=utf-8' });
  const file = new File([blob], name, { type: mime });
  const tryShare = async () => { try { if (navigator.canShare && navigator.canShare({ files: [file] }) && /iPhone|iPad|iPod/.test(navigator.userAgent)) { await navigator.share({ files: [file], title: name }); return true; } } catch (e) { if (e.name === 'AbortError') return true; } return false; };
  tryShare().then(ok => {
    if (ok) return;
    try { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 2000); toast(`Arquivo gerado: ${name}`); }
    catch (e) { toast('Este ambiente bloqueou o download — use “Copiar”.'); }
  });
}
function csv(rows, cols) { const q = v => { v = v == null ? '' : String(v); return /[";\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; }; return '﻿' + [cols.map(c => q(c[0])).join(';'), ...rows.map(r => cols.map(c => q(typeof c[1] === 'function' ? c[1](r) : r[c[1]])).join(';'))].join('\n'); }
function gDates(e) {
  const d = e.date.replace(/-/g, '');
  if (e.allDay || !isHm(e.start)) { const n = ymd(addDays(parseYmd(e.date), 1)).replace(/-/g, ''); return `${d}/${n}`; }
  return `${d}T${e.start.replace(':', '')}00/${d}T${(isHm(e.end) ? e.end : fromMin(toMin(e.start) + 60)).replace(':', '')}00`;
}
function toICS(events) {
  const L = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Minha Vida//PT-BR', 'CALSCALE:GREGORIAN'];
  const e8 = s => String(s || '').replace(/\\/g, '\\\\').replace(/[,;]/g, m => '\\' + m).replace(/\n/g, '\\n');
  const stampNow = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+/, '');
  for (const e of events) {
    const [a, b] = gDates(e).split('/');
    L.push('BEGIN:VEVENT', `UID:${e.id}@minhavida`, `DTSTAMP:${stampNow}`, e.allDay || !isHm(e.start) ? `DTSTART;VALUE=DATE:${a}` : `DTSTART;TZID=${e.tz || TZ}:${a}`, e.allDay || !isHm(e.start) ? `DTEND;VALUE=DATE:${b}` : `DTEND;TZID=${e.tz || TZ}:${b}`, `SUMMARY:${e8(e.title)}`);
    if (e.location) L.push(`LOCATION:${e8(e.location)}`);
    if (e.description) L.push(`DESCRIPTION:${e8(e.description)}`);
    if (e.recurrence) L.push(`RRULE:FREQ=${{ daily: 'DAILY', weekly: 'WEEKLY', monthly: 'MONTHLY', yearly: 'YEARLY' }[e.recurrence]}${e.until ? ';UNTIL=' + e.until.replace(/-/g, '') + 'T235959' : ''}`);
    (e.reminders || []).forEach(m => L.push('BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${e8(e.title)}`, `TRIGGER:-PT${m}M`, 'END:VALARM'));
    L.push('END:VEVENT');
  }
  L.push('END:VCALENDAR'); return L.join('\r\n');
}
