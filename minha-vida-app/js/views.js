/* Minha Vida — telas, navegação e inicialização. */
'use strict';
const VIEWS = {};
const NAV = [['hoje', 'Hoje', 'hoje'], ['agenda', 'Agenda', 'agenda'], ['add', 'Adicionar', 'plus'], ['assistente', 'Assistente', 'chat'], ['mais', 'Mais', 'more']];
const MORE = [['tarefas', 'Tarefas', 'tasks'], ['academico', 'Acadêmico', 'cap'], ['oportunidades', 'Oportunidades', 'star'], ['financas', 'Finanças', 'wallet'], ['habitos', 'Hábitos e metas', 'target'], ['notas', 'Notas', 'note'], ['entrada', 'Caixa de entrada', 'inbox'], ['busca', 'Busca', 'search'], ['revisao', 'Revisão semanal', 'review'], ['foco', 'Modo foco', 'focus'], ['config', 'Configurações e backup', 'gear']];
const PARENT = { tarefas: 'mais', academico: 'mais', oportunidades: 'mais', financas: 'mais', habitos: 'mais', notas: 'mais', entrada: 'mais', busca: 'mais', revisao: 'mais', foco: 'hoje', config: 'mais', historico: 'config' };
S.ag = { view: 'semana', cursor: today(), sel: today(), hidden: new Set(), tasks: true };
S.ui = { taskTab: 'hoje', taskProj: '', fin: today().slice(0, 7), finF: 'todos', oppF: 'ativas', oppArea: '', acadTab: 'painel', noteQ: '', noteTag: '', inboxArch: false, chat: [], focusIdx: 0, search: { q: '', type: '', from: '', to: '', st: '' } };

function go(v) { if (location.hash !== '#' + v) location.hash = v; else render(); }
function route() { while (sheets.length) sheets[sheets.length - 1].close(); const h = (location.hash || '').replace('#', ''); S.view = VIEWS[h] ? h : 'hoje'; render(); window.scrollTo(0, 0); }
function render() {
  const v = VIEWS[S.view] || VIEWS.hoje;
  let out;
  try { out = v(); } catch (e) { console.error(e); out = { title: 'Ops', html: `<div class="err">Erro ao montar esta tela: ${esc(e.message)}</div>` }; }
  const par = PARENT[S.view];
  $('#top').innerHTML = `${par ? `<a class="ib back" href="#${par}" aria-label="Voltar">${ic('left')}</a>` : ''}<h1>${esc(out.title)}</h1>${out.actions || ''}`;
  document.body.classList.toggle('dotted', S.view === 'agenda');
  // troca o <main> por um novo a cada desenho: os ouvintes de toque da tela anterior não se acumulam
  const old = $('#main'); const main = old.cloneNode(false); old.replaceWith(main); main.innerHTML = out.html; out.after && out.after(main);
  const active = PARENT[S.view] && S.view !== 'foco' ? PARENT[S.view] : S.view;
  $('#nav').innerHTML = NAV.map(([id, l, i]) => id === 'add' ? `<a href="#" class="add" data-cap aria-label="Adicionar"><span class="plus">${ic('plus')}</span></a>` : `<a href="#${id}" class="${active === id || (id === 'mais' && PARENT[active] === 'mais') ? 'on' : ''}" ${active === id ? 'aria-current="page"' : ''}>${ic(i)}<span>${l}</span></a>`).join('');
  $('#composerHost').innerHTML = '';
  out.composer && out.composer($('#composerHost'));
  document.title = `${out.title} · Minha Vida`;
}
const mdLite = t => esc(t).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/^#{1,4}\s*(.+)$/gm, '<b>$1</b>').replace(/^\s*[-*]\s+/gm, '• ');
const empty = (t, sub = '') => `<div class="empty"><b>${esc(t)}</b>${sub ? `<br>${sub}` : ''}</div>`;

/* ---------- itens reutilizáveis ---------- */
function occItem(o, conf) {
  const r = o.rec;
  if (o.kind === 'task') return `<li class="item ${r.status === 'concluída' ? 'done' : ''}"><button class="chk ${r.status === 'concluída' ? 'on' : ''}" data-tg="${r.id}" aria-label="Concluir">${ic('check')}</button><div class="main" data-open="${r.id}"><div class="t">${esc(r.title)}</div><div class="m"><span>Tarefa${o.start ? ' · ' + o.start : ''}</span>${r.project ? `<span>${esc(r.project)}</span>` : ''}</div></div></li>`;
  return `<li class="item"><span class="time">${o.start ? o.start : 'Dia'}</span><div class="main" data-open="${r.id}" data-occ="${o.date}"><div class="t"><span class="dot" style="background:${o.color}"></span> ${esc(r.title)}</div><div class="m">${o.start ? `<span>até ${o.end}</span>` : '<span>dia inteiro</span>'}${r.location ? `<span>${esc(r.location)}</span>` : ''}${r.recurrence ? `<span>${ic('repeat', 's')}</span>` : ''}${r.ro ? '<span>Google</span>' : ''}${conf && conf.has(o.key) ? '<span class="pill red">conflito</span>' : ''}</div></div></li>`;
}
function taskItem(t) {
  const td = today(); const late = t.due && t.due < td && t.status !== 'concluída';
  const sub = (t.subtasks || []).length ? `<span>${t.subtasks.filter(s => s.done).length}/${t.subtasks.length} subtarefas</span>` : '';
  return `<li class="item ${t.status === 'concluída' ? 'done' : ''}"><button class="chk ${t.status === 'concluída' ? 'on' : ''}" data-tg="${t.id}" aria-label="${t.status === 'concluída' ? 'Reabrir' : 'Concluir'} ${esc(t.title)}">${ic('check')}</button>
  <div class="main" data-open="${t.id}"><div class="t">${esc(t.title)}</div><div class="m">${t.due ? `<span class="${late ? 'pill red' : ''}">${esc(cap(relDay(t.due)))}${t.dueTime ? ' ' + t.dueTime : ''}</span>` : ''}${t.priority === 3 ? '<span class="pill amber">alta</span>' : ''}${t.project ? `<span>${esc(t.project)}</span>` : ''}${sub}${t.duration ? `<span>${t.duration} min</span>` : ''}${t.recurrence ? ic('repeat', 's') : ''}</div></div>
  ${t.status !== 'concluída' ? `<button class="ib" data-later="${t.id}" aria-label="Adiar para amanhã" title="Adiar para amanhã">${ic('later')}</button>` : ''}</li>`;
}
function bindCommon(root) {
  root.addEventListener('click', async e => {
    const tg = e.target.closest('[data-tg]'); if (tg) { e.stopPropagation(); const t = byId(tg.dataset.tg); if (t) await toggleTask(t); return; }
    const lt = e.target.closest('[data-later]'); if (lt) { const t = byId(lt.dataset.later); const base = t.due && t.due > today() ? t.due : today(); const res = await commit({ ...t, due: ymd(addDays(parseYmd(base), 1)) }); toast(`Adiada para ${fDay(ymd(addDays(parseYmd(base), 1)))}`, { undo: () => undoCommit(res) }); render(); return; }
    const op = e.target.closest('[data-open]'); if (op) { const r = byId(op.dataset.open); if (r) editRec(r, { occDate: op.dataset.occ }); return; }
    const nw = e.target.closest('[data-new]'); if (nw) { const pre = nw.dataset.pre ? JSON.parse(nw.dataset.pre) : {}; newRec(nw.dataset.new, pre); return; }
    const gl = e.target.closest('[data-go]'); if (gl) { go(gl.dataset.go); }
  });
}

/* ---------- HOJE ---------- */
const HOME_EXTRA = {}; // módulos da tela inicial vindos de outros arquivos (ex.: leituras.js)
VIEWS.hoje = () => {
  const st = S.settings, td = today(), now = new Date();
  const h = now.getHours(); const hi = h < 5 ? 'Boa noite' : h < 12 ? 'Bom dia' : h < 18 ? 'Boa tarde' : 'Boa noite';
  const occ = occurrences(td, td); const conf = conflictKeys(occ);
  const open = openTasks();
  const late = open.filter(t => t.due && t.due < td).sort((a, b) => a.due.localeCompare(b.due));
  const prio = [...open].sort((a, b) => taskScore(b) - taskScore(a)).slice(0, 3);
  const end14 = ymd(addDays(new Date(), 14));
  const dl = [
    ...open.filter(t => t.due && t.due > td && t.due <= end14).map(t => ({ d: t.due, t: t.title, k: 'Tarefa', id: t.id })),
    ...all('opp').filter(o => o.deadline && o.deadline >= td && o.deadline <= end14 && !/inscrita|aprovada|arquivada|aguardando/.test(o.status)).map(o => ({ d: o.deadline, t: o.title, k: 'Inscrição', id: o.id })),
    ...all('acad').filter(a => a.date && a.date >= td && a.date <= end14 && a.status !== 'concluído').map(a => ({ d: a.date, t: a.title, k: a.kind, id: a.id }))
  ].sort((a, b) => a.d.localeCompare(b.d)).slice(0, 8);
  const cards = {
    agenda: () => `<section class="card"><h2>Agenda de hoje <a class="more" href="#agenda">Ver agenda</a></h2>${occ.length ? `<ul class="list">${occ.map(o => occItem(o, conf)).join('')}</ul>` : empty('Nada marcado para hoje.', '<button class="btn sm" data-new="event">+ Evento</button>')}${conf.size ? '<div class="err">Há compromissos sobrepostos hoje.</div>' : ''}</section>`,
    prioridades: () => `<section class="card"><h2>Três prioridades <a class="more" href="#foco">Modo foco</a></h2>${prio.length ? `<ul class="list">${prio.map(taskItem).join('')}</ul>` : empty('Sem tarefas abertas.', 'Use o botão + para capturar algo.')}</section>`,
    atrasadas: () => late.length ? `<section class="card"><h2>Pendências vencidas <span class="pill red">${late.length}</span><a class="more" href="#tarefas" data-ttab="atrasadas">Todas</a></h2><ul class="list">${late.slice(0, 4).map(taskItem).join('')}</ul></section>` : '',
    prazos: () => `<section class="card"><h2>Próximos prazos <span class="muted small">14 dias</span></h2>${dl.length ? `<ul class="list">${dl.map(x => `<li class="item"><span class="time">${esc(fmt(x.d, { day: '2-digit', month: '2-digit' }))}</span><div class="main" data-open="${x.id}"><div class="t">${esc(x.t)}</div><div class="m"><span>${esc(x.k)}</span><span>${esc(relDay(x.d))}</span></div></div></li>`).join('')}</ul>` : empty('Nenhum prazo nas próximas duas semanas.')}</section>`,
    financas: () => { const [a, b] = monthRange(td.slice(0, 7)); const m = txs().filter(t => t.date >= a && t.date <= b); const up = txs().filter(t => t.status === 'previsto' && t.kind === 'despesa' && t.date >= td && t.date <= ymd(addDays(new Date(), 7))); return `<section class="card"><h2>Finanças do mês <a class="more" href="#financas">Abrir</a></h2><div class="row wrap" style="gap:18px"><div><div class="tiny muted">Despesas</div><div class="amt" style="font-size:20px">${money(sumTx(m, 'despesa', 'realizado'))}</div></div><div><div class="tiny muted">Receitas</div><div class="amt pos" style="font-size:20px">${money(sumTx(m, 'receita', 'realizado'))}</div></div></div>${up.length ? `<p class="small" style="margin:10px 0 0">A vencer em 7 dias: ${up.map(t => `<b>${esc(t.description)}</b> ${money(t.amountCents)} (${esc(relDay(t.date))})`).join(' · ')}</p>` : ''}</section>`; },
    habitos: () => { const hs = all('habit'); if (!hs.length) return ''; return `<section class="card"><h2>Hábitos de hoje <a class="more" href="#habitos">Ver</a></h2><div class="row wrap" style="gap:8px">${hs.map(hb => { const on = (hb.log || []).includes(td); return `<button class="chip ${on ? 'on' : ''}" data-hab="${hb.id}" aria-pressed="${on}">${on ? ic('check', 's') : ''}${esc(hb.title)}</button>`; }).join('')}</div></section>`; },
    entrada: () => { const p = all('inbox').filter(i => i.status === 'pendente'); return p.length ? `<section class="card"><h2>Caixa de entrada <span class="pill">${p.length}</span><a class="more" href="#entrada">Organizar</a></h2><p class="small muted" style="margin:0">${p.length} item(ns) aguardando classificação.</p></section>` : ''; }
  };
  for (const [k, f] of Object.entries(HOME_EXTRA)) cards[k] = f;
  const order = st.home.filter(x => x.on && cards[x.id]).map(x => cards[x.id]());
  const onboard = !st.onboarded ? `<section class="card" style="border-color:var(--g2)"><h2>Bem-vinda ao Minha Vida</h2><p class="small" style="margin:0 0 8px">Tudo fica guardado neste aparelho, sem conta e sem mensalidade. Como você quer ser chamada?</p><form class="row" id="onb"><input type="text" name="n" placeholder="Seu nome" aria-label="Seu nome"><button class="btn p">Salvar</button></form><div class="row wrap" style="margin-top:10px;gap:8px"><span class="small">Já usou o app antes?</span><label class="btn sm">${ic('inbox', 's')} Restaurar backup (.json)<input type="file" accept="application/json,.json" id="onbImp" hidden></label></div><p class="tiny muted" style="margin:10px 0 0">No iPhone, abra pelo Safari e use Compartilhar → Adicionar à Tela de Início. Faça backups em Configurações: o iOS pode apagar dados de sites pouco usados.</p></section>` : '';
  const oldest = [...S.recs.values()].reduce((m, r) => r.createdAt && r.createdAt < m ? r.createdAt : m, new Date().toISOString());
  const bk = st.onboarded && daysBetween(oldest.slice(0, 10), td) >= 7 && (!st.lastBackup || daysBetween(st.lastBackup.slice(0, 10), td) > 14) ? `<div class="warn">Último backup: ${st.lastBackup ? esc(relDay(st.lastBackup.slice(0, 10))) : 'nunca'}. <a href="#config">Fazer backup</a></div>` : '';
  return {
    title: 'Minha Vida',
    actions: `<button class="ib" data-themeflip aria-label="${document.documentElement.dataset.mode === 'dark' ? 'Usar modo claro' : 'Usar modo escuro'}">${ic(document.documentElement.dataset.mode === 'dark' ? 'hoje' : 'moon')}</button><button class="ib" data-go="busca" aria-label="Buscar">${ic('search')}</button>`,
    html: `${S.memoryOnly ? `<div class="err">O armazenamento local não está disponível (${esc(DB.err && DB.err.message || 'modo privado?')}). Os dados desta sessão serão perdidos ao fechar.</div>` : ''}${onboard}${bk}
      ${heroHtml(now, `<div class="d">${esc(cap(fLong(td)))}</div><h2>${esc(hi)}${st.name ? ', ' + esc(st.name) : ''}</h2><div class="sum">${esc(daySummary(occ, open, td))}</div>`)}
      <form id="quick" class="row quick" style="margin-bottom:16px"><input type="text" name="q" placeholder="Capturar: “reunião quinta 14h”, “gastei 35 no almoço”…" aria-label="Captura rápida" autocomplete="off"><button class="btn p" aria-label="Interpretar">${ic('send', 's')}</button></form>
      <div class="grid2">${order.join('')}</div>
      <div class="btns"><a class="btn" href="#revisao">${ic('review', 's')} Revisão semanal</a><a class="btn" href="#foco">${ic('focus', 's')} Modo foco</a></div>`,
    after(m) {
      bindCommon(m);
      $('#quick', m).onsubmit = e => { e.preventDefault(); const v = e.target.q.value.trim(); if (v) openCapture(v, { auto: true }); };
      const oi = $('#onbImp', m); if (oi) oi.onchange = e => { const fl = e.target.files[0]; if (fl) importBackup(fl); e.target.value = ''; };
      const ob = $('#onb', m); if (ob) ob.onsubmit = async e => { e.preventDefault(); S.settings.name = e.target.n.value.trim(); S.settings.onboarded = true; await saveSettings(); requestPersist(); render(); };
      m.addEventListener('click', async e => { const hb = e.target.closest('[data-hab]'); if (hb) await toggleHabit(byId(hb.dataset.hab), today()); const tt = e.target.closest('[data-ttab]'); if (tt) S.ui.taskTab = tt.dataset.ttab; });
    }
  };
};

/* ---------- paisagem: o sol (ou a lua) acompanha a hora ---------- */
function daySummary(occ, open, td) {
  const ev = occ.filter(o => o.kind === 'event').length; const tk = open.filter(t => t.due && t.due <= td).length;
  if (!ev && !tk) return 'Dia livre por aqui.';
  return [ev ? `${ev} compromisso${ev > 1 ? 's' : ''}` : '', tk ? `${tk} tarefa${tk > 1 ? 's' : ''} para hoje` : ''].filter(Boolean).join(' · ');
}
function heroHtml(now, inner) {
  const h = now.getHours() + now.getMinutes() / 60;
  const night = h < 5.5 || h >= 19;
  const phase = night ? 'night' : h < 8 ? 'dawn' : h >= 17 ? 'dusk' : 'day';
  const SKY = { dawn: ['#f2c7a5', '#f6e3cf'], day: ['#ead9bf', '#f3ebdf'], dusk: ['#df9a6d', '#f0cba5'], night: ['#2b1d26', '#4a2f2c'] }[phase];
  const L = night ? ['#5b3b33', '#6e3c2a', '#3f4428', '#2c201a'] : phase === 'dusk' ? ['#d79a62', '#b25934', '#5f6b35', '#4a3326'] : ['#dcae72', '#c0683f', '#6d7a40', '#4a3426'];
  const t = Math.min(1, Math.max(0, (h - 5.5) / 13.5));
  const sx = 230 + t * 140, sy = 128 - Math.sin(Math.PI * t) * 72;
  const stars = night ? Array.from({ length: 22 }, (_, i) => { const x = (i * 97 + 13) % 400, y = (i * 53 + 7) % 95; return `<circle cx="${x}" cy="${y}" r="${i % 4 ? .8 : 1.3}" fill="#f6ead9" opacity="${.35 + (i % 5) / 10}"/>`; }).join('') : '';
  const orb = night ? `<g transform="translate(352 70)"><circle r="17" fill="#f3e3c7"/><circle cx="7" cy="-5" r="15" fill="${SKY[0]}"/></g>`
    : `<circle cx="${sx}" cy="${sy}" r="34" fill="#f7d9a8" opacity=".35"/><circle cx="${sx}" cy="${sy}" r="20" fill="${phase === 'day' ? '#e9a24a' : '#e8873f'}"/>`;
  const tree = (x, y, s, c) => `<g transform="translate(${x} ${y}) scale(${s})"><path d="M0 0v-14" stroke="${c}" stroke-width="2.2"/><ellipse cx="0" cy="-20" rx="7" ry="9" fill="${c}"/></g>`;
  const furrows = Array.from({ length: 7 }, (_, i) => `<path d="M${150 + i * 22} 200 Q ${205 + i * 9} 172 ${250 + i * 6} 164" stroke="${night ? '#2f3220' : '#57632f'}" stroke-width="1.3" fill="none" opacity=".55"/>`).join('');
  return `<div class="hero ${night ? 'night' : 'day'}" role="img" aria-label="Paisagem ${night ? 'noturna' : 'ao ' + (phase === 'dusk' ? 'entardecer' : phase === 'dawn' ? 'amanhecer' : 'dia')}"><svg viewBox="0 0 400 200" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
    <defs><linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${SKY[0]}"/><stop offset="1" stop-color="${SKY[1]}"/></linearGradient></defs>
    <rect width="400" height="200" fill="url(#sky)"/>${stars}${orb}
    <path d="M0 122 C60 98 120 112 180 102 C250 90 320 114 400 96 L400 200 L0 200Z" fill="${L[0]}"/>
    <path d="M0 146 C70 124 140 142 210 128 C280 114 340 136 400 124 L400 200 L0 200Z" fill="${L[1]}"/>
    ${tree(62, 140, 1, L[2])}${tree(78, 137, .7, L[2])}${tree(330, 130, .9, L[3])}
    <path d="M0 168 C80 150 150 170 230 156 C300 144 350 164 400 154 L400 200 L0 200Z" fill="${L[2]}"/>${furrows}
    <path d="M0 190 C90 178 170 194 260 182 C320 174 360 188 400 182 L400 201 L0 201Z" style="fill:var(--bg)"/>
  </svg><div class="txt">${inner}</div></div>`;
}
async function toggleHabit(h, d) { const log = new Set(h.log || []); log.has(d) ? log.delete(d) : log.add(d); const res = await commit({ ...h, log: [...log].sort() }); render(); return res; }

/* ---------- AGENDA ---------- */
function weekStartOf(s) { const d = parseYmd(s); const ws = S.settings.weekStart; return addDays(d, -((d.getDay() - ws + 7) % 7)); }
const visible = o => o.kind === 'task' ? S.ag.tasks : !S.ag.hidden.has(o.rec.category || 'Outros');
VIEWS.agenda = () => {
  const A = S.ag;
  const cats = S.settings.evCats;
  const head = `<div class="agbar">
    <div class="seg" role="tablist">${[['dia', 'Dia'], ['semana', 'Semana'], ['mes', 'Mês'], ['lista', 'Lista']].map(([v, l]) => `<button role="tab" aria-selected="${A.view === v}" class="${A.view === v ? 'on' : ''}" data-agv="${v}">${l}</button>`).join('')}</div>
    <div class="chips" aria-label="Filtros">${cats.map(c => `<button class="chip ${A.hidden.has(c.name) ? '' : 'on'}" data-cat="${esc(c.name)}" aria-pressed="${!A.hidden.has(c.name)}"><span class="dot" style="background:${EV_COLORS[c.color % 7]}"></span>${esc(c.name)}</button>`).join('')}<button class="chip ${A.tasks ? 'on' : ''}" data-tasks aria-pressed="${A.tasks}">Tarefas</button></div></div>`;
  let body = '';
  if (A.view === 'semana') body = plWeekHtml();
  else if (A.view === 'dia') body = plDayHtml(A.cursor);
  else if (A.view === 'mes') body = plMonthHtml();
  else body = `<div class="agnav" style="margin-bottom:8px"><button class="ib" data-nav="-1" aria-label="Anterior">${ic('left')}</button><h2>Próximos 60 dias</h2><button class="ib" data-nav="1" aria-label="Próximo">${ic('right')}</button><button class="btn sm" data-today>Hoje</button></div>` + listHtml();
  return {
    title: 'Agenda',
    actions: `<button class="ib" data-new="event" data-pre='${esc(JSON.stringify({ date: A.view === 'dia' ? A.cursor : A.sel }))}' aria-label="Novo evento">${ic('plus')}</button>`,
    html: gBannerHtml() + head + body,
    after(m) {
      bindCommon(m);
      m.addEventListener('click', async e => {
        const t = e.target;
        const v = t.closest('[data-agv]'); if (v) { A.view = v.dataset.agv; if (A.view === 'dia') A.cursor = A.sel; render(); return; }
        const n = t.closest('[data-nav]'); if (n) { shiftAg(+n.dataset.nav); return; }
        if (t.closest('[data-today]')) { A.cursor = A.sel = today(); render(); return; }
        if (t.closest('[data-gridtoggle]')) { A.grid = !A.grid; render(); return; }
        const c = t.closest('[data-cat]'); if (c) { const k = c.dataset.cat; A.hidden.has(k) ? A.hidden.delete(k) : A.hidden.add(k); render(); return; }
        if (t.closest('[data-tasks]')) { A.tasks = !A.tasks; render(); return; }
        if (t.closest('[data-gsyncnow]')) { gSync({ manual: true }); return; }
        const od = t.closest('[data-openday]'); if (od) { A.view = 'dia'; A.cursor = A.sel = od.dataset.openday; render(); scrollTo(0, 0); return; }
        const hb = t.closest('[data-habday]'); if (hb) { const [id, d] = hb.dataset.habday.split('|'); await toggleHabit(byId(id), d); return; }
        const pr = t.closest('[data-prio]'); if (pr) { const tk = byId(pr.dataset.prio); if (tk) await toggleTask(tk); return; }
        const fr = t.closest('[data-free]'); if (fr) { const [d, s, en] = fr.dataset.free.split('|'); newRec('event', { date: d, start: s, end: en, title: 'Bloco de foco', category: 'Acadêmico' }); return; }
        const d = t.closest('[data-day]'); if (d) { A.sel = d.dataset.day; if (A.view === 'mes' && d.dataset.day.slice(0, 7) !== A.cursor.slice(0, 7)) A.cursor = d.dataset.day; render(); const dp = $('.dayp'); if (dp && A.view === 'mes') dp.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); return; }
        const lane = t.closest('.lane'); if (lane && !t.closest('.sb')) { const r = lane.getBoundingClientRect(); const min = Math.floor(((e.clientY - r.top) / 44) * 2) * 30 + (+lane.dataset.h0) * 60; newRec('event', { date: lane.dataset.date, start: fromMin(Math.max(0, Math.min(min, 1410))), end: fromMin(Math.min(min + 60, 1439)) }); return; }
        const col = t.closest('.col'); if (col && !t.closest('.blk')) { const r = col.getBoundingClientRect(); const min = Math.floor(((e.clientY - r.top) / 44) * 2) * 30 + (+col.dataset.h0) * 60; newRec('event', { date: col.dataset.date, start: fromMin(Math.max(0, Math.min(min, 1410))), end: fromMin(Math.min(min + 60, 1439)) }); }
      });
      // textos livres do planner (foco e notas da semana, nota do dia) salvam ao sair do campo
      m.addEventListener('change', async e => {
        const w = e.target.closest('[data-wtext]'); if (w) { const [k, key] = w.dataset.wtext.split('|'); S.settings[k] = S.settings[k] || {}; const v = w.value.trim(); if (v) S.settings[k][key] = v; else delete S.settings[k][key]; await saveSettings(); toast('Salvo no planner'); }
        const dn = e.target.closest('[data-daynote]'); if (dn) { const d = dn.dataset.daynote; const v = dn.value.trim(); const ex = all('note').find(n => n.dayNote === d); try { if (ex && !v) { await removeRecs(ex.id); } else if (ex) await commit({ ...ex, body: v }); else if (v) await commit({ type: 'note', title: `Nota do dia · ${fDay(d)}`, body: v, tags: ['diário'], dayNote: d }); toast('Nota do dia salva'); } catch (err) { toast('Não foi salvo: ' + err.message); } }
      });
      $$('.wk,.mo2,.tl .lane,.pl-head', m).forEach(el => swipe(el, dir => shiftAg(dir)));
      // se um compromisso cresceu para mostrar o título inteiro, o horário livre desce para não ficar por baixo
      const fr = $('.sb.free', m); if (fr) { const ft = fr.offsetTop; let mb = ft; $$('.sb:not(.free)', m).forEach(b => { if (b.offsetTop < ft && b.offsetTop + b.offsetHeight > mb) mb = b.offsetTop + b.offsetHeight; }); if (mb > ft) { fr.style.top = (mb + 6) + 'px'; fr.style.minHeight = Math.max(48, fr.offsetHeight - (mb + 6 - ft)) + 'px'; } }
      const wb = $('.wkbody', m); if (wb) { const first = $('.blk', wb); wb.scrollTop = first ? Math.max(0, first.offsetTop - 40) : Math.max(0, (8 - +wb.dataset.h0) * 44); }
    }
  };
};
const CHECK_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';
const tagStyle = col => `background:color-mix(in srgb,${col} 18%,var(--surf));color:${col}`;
function isoWeek(d) { const t = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate())); const day = t.getUTCDay() || 7; t.setUTCDate(t.getUTCDate() + 4 - day); const y0 = new Date(Date.UTC(t.getUTCFullYear(), 0, 1)); return Math.ceil(((t - y0) / 864e5 + 1) / 7); }
/** Itens de um dia no formato do planner: eventos, tarefas e contas previstas. */
function plItems(d, occ) {
  const its = occ.filter(o => o.date === d);
  const conf = conflictKeys(its);
  const out = its.map(o => ({ o, conf: conf.has(o.key) }));
  if (S.ag.tasks) txs().filter(t => t.date === d && t.status === 'previsto' && t.kind === 'despesa').forEach(t => out.push({ tx: t }));
  return out;
}
function plLine(x) {
  if (x.tx) return `<div class="li"><span class="tm">conta</span><button class="tt" data-open="${x.tx.id}">${esc(x.tx.description)}</button><span class="tag" style="${tagStyle('var(--c7)')}">${money(x.tx.amountCents)}</span></div>`;
  const o = x.o, r = o.rec;
  if (o.kind === 'task') { const dn = r.status === 'concluída'; return `<div class="li task ${dn ? 'done' : ''}"><button class="box ${dn ? 'on' : ''}" data-tg="${r.id}" aria-pressed="${dn}" aria-label="${dn ? 'Reabrir' : 'Concluir'} ${esc(r.title)}">${CHECK_SVG}</button><button class="tt" data-open="${r.id}">${o.start ? `<span class="tm" style="margin-right:6px">${o.start}</span>` : ''}${esc(r.title)}</button>${r.priority === 3 && !dn ? `<span class="tag" style="${tagStyle('var(--amber)')}">alta</span>` : ''}</div>`; }
  return `<div class="li"><span class="tm">${o.start || (r.category === 'Prazos' ? 'prazo' : 'dia')}</span><button class="tt" data-open="${r.id}" data-occ="${o.date}">${esc(r.title)}</button>${x.conf ? '<span class="tag" style="background:var(--redsoft);color:var(--red)">conflito</span>' : `<span class="tag" style="${tagStyle(o.color)}">${esc(r.category || '')}</span>`}</div>`;
}
function plWeekHtml() {
  const A = S.ag, td = today(); const s = weekStartOf(A.cursor);
  const days = Array.from({ length: 7 }, (_, i) => ymd(addDays(s, i)));
  const occ = occurrences(days[0], days[6]).filter(visible);
  const wkKey = days[0];
  const range = `${fmt(days[0], { day: 'numeric', month: 'short' })} – ${fmt(days[6], { day: 'numeric', month: 'short' })}`.replace(/\./g, '').replace(/ de /g, ' ');
  const wd = d => fmt(d, { weekday: 'short' }).replace('.', '');
  const strip = days.map(d => { const dots = occ.filter(o => o.date === d && o.kind === 'event').slice(0, 3); return `<button data-openday="${d}" class="${d === td ? 'today' : ''}" aria-label="${esc(fLong(d))}"><span class="w">${esc(wd(d).slice(0, 1).toUpperCase())}</span><span class="n">${parseYmd(d).getDate()}</span><span class="dots">${dots.map(o => `<i style="background:${o.color}"></i>`).join('')}</span></button>`; }).join('');
  const headHtml = `<div class="pl-head"><span class="washi"></span><div class="row"><div class="sp"><div class="hand k">semana ${isoWeek(parseYmd(days[3]))}</div><h2 class="disp">${esc(range)}</h2></div><button class="navb" data-nav="-1" aria-label="Semana anterior">${ic('left', 's')}</button><button class="navb" data-nav="1" aria-label="Próxima semana">${ic('right', 's')}</button></div><div class="strip">${strip}</div><div class="row" style="justify-content:space-between;margin-top:10px"><button class="linkbtn" data-today>Hoje</button><button class="linkbtn" data-gridtoggle>${A.grid ? 'Ver como planner' : 'Ver por horário'}</button></div></div>`;
  if (A.grid) return headHtml + gridHtml(days) + dayPanel(A.sel);
  const focus = (S.settings.weekFocus || {})[wkKey] || '';
  const notes = (S.settings.weekNotes || {})[wkKey] || '';
  const pages = days.map(d => {
    const its = plItems(d, occ); const isT = d === td;
    return `<article class="page ${isT ? 'today' : ''}">${isT ? '<span class="stamp">hoje</span>' : ''}<div class="dayrow"><button class="dnum" data-openday="${d}" aria-label="Abrir ${esc(fLong(d))}"><b>${parseYmd(d).getDate()}</b><span>${esc(wd(d))}</span></button><div class="lines ruled">${its.length ? its.map(plLine).join('') : `<div class="hand" style="font-size:22px;line-height:28px;color:var(--ink3)">${parseYmd(d).getDay() === 0 || parseYmd(d).getDay() === 6 ? 'descanso' : 'dia livre'}</div>`}<button class="addday" data-new="task" data-pre='${esc(JSON.stringify({ due: d }))}'>+ tarefa</button> <button class="addday" data-new="event" data-pre='${esc(JSON.stringify({ date: d }))}'>+ evento</button></div></div></article>`;
  }).join('');
  const wTasks = all('task').filter(t => t.due >= days[0] && t.due <= days[6]);
  const spent = txs().filter(t => t.kind === 'despesa' && t.status === 'realizado' && t.date >= days[0] && t.date <= days[6]).reduce((a, t) => a + t.amountCents, 0);
  return headHtml + `<section class="postit"><div class="lbl">Foco da semana</div><label class="sr" for="wf">Foco da semana</label><textarea id="wf" data-wtext="weekFocus|${wkKey}" rows="2" placeholder="Toque para escrever o foco da semana">${esc(focus)}</textarea></section>` + pages +
    `<section class="page"><h3 class="disp" style="margin:0 0 6px;font-size:20px">Notas da semana</h3><label class="sr" for="wn">Notas da semana</label><textarea id="wn" class="hand ruled" data-wtext="weekNotes|${wkKey}" rows="3" placeholder="Escreva aqui…">${esc(notes)}</textarea></section>
    <div class="summ"><div><div class="l">Tarefas</div><div class="v">${wTasks.filter(t => t.status === 'concluída').length}/${wTasks.length}</div></div><div><div class="l">Eventos</div><div class="v">${occ.filter(o => o.kind === 'event').length}</div></div><div><div class="l">Gastos</div><div class="v">${money(spent).replace(/,00$/, '')}</div></div></div>`;
}
function plMonthHtml() {
  const A = S.ag, td = today(); const c = parseYmd(A.cursor);
  const y = c.getFullYear(), mo = c.getMonth();
  const first = new Date(y, mo, 1); const start = weekStartOf(ymd(first));
  let cells = Array.from({ length: 42 }, (_, i) => ymd(addDays(start, i)));
  if (parseYmd(cells[35]).getMonth() !== mo) cells = cells.slice(0, 35);
  const occ = occurrences(cells[0], cells[cells.length - 1]).filter(visible);
  const wdn = Array.from({ length: 7 }, (_, i) => fmt(addDays(start, i), { weekday: 'narrow' }).toUpperCase());
  const grid = cells.map(d => {
    const its = occ.filter(o => o.date === d && !(o.kind === 'task' && o.rec.status === 'concluída')); const out = parseYmd(d).getMonth() !== mo;
    return `<button data-day="${d}" class="${d === td ? 'today' : ''} ${d === A.sel ? 'sel' : ''} ${out ? 'out' : ''}" aria-label="${esc(fLong(d))}: ${its.length} itens"><span class="n">${parseYmd(d).getDate()}</span>${its.slice(0, 2).map(o => `<span class="stk ${o.kind === 'task' ? 't' : ''}" style="${o.kind === 'task' ? '' : 'background:' + o.color}">${esc(o.rec.title)}</span>`).join('')}${its.length > 2 ? `<span class="more">+${its.length - 2}</span>` : ''}</button>`;
  }).join('');
  const sel = A.sel && A.sel.slice(0, 7) === A.cursor.slice(0, 7) ? A.sel : (td.slice(0, 7) === A.cursor.slice(0, 7) ? td : ymd(first));
  const its = plItems(sel, occurrences(sel, sel).filter(visible));
  const [m0, m1] = [ymd(first), ymd(new Date(y, mo + 1, 0))];
  const goals = all('goal').filter(g => !g.deadline || (g.deadline >= m0)).slice(0, 4);
  const habits = all('habit').slice(0, 3); const nDays = new Date(y, mo + 1, 0).getDate();
  return `<div class="pl-head"><span class="washi ol"></span><div class="row" style="align-items:flex-end"><div class="sp"><div class="hand k">${y}</div><h2 class="disp" style="font-size:clamp(34px,10vw,46px)">${esc(cap(fmt(first, { month: 'long' })))}</h2></div><button class="navb" data-nav="-1" aria-label="Mês anterior">${ic('left', 's')}</button><button class="navb" data-nav="1" aria-label="Próximo mês">${ic('right', 's')}</button></div>
    <div class="mo2h">${wdn.map(w => `<span>${esc(w)}</span>`).join('')}</div><div class="mo2">${grid}</div><div class="row" style="justify-content:space-between;margin-top:8px"><button class="linkbtn" data-today>Hoje</button><span class="tiny muted">toque num dia · deslize para trocar de mês</span></div></div>
    <section class="page dayp"><div class="row" style="align-items:baseline;gap:10px"><span class="disp" style="font-size:34px;line-height:1;color:var(--g)">${parseYmd(sel).getDate()}</span><span class="disp sp" style="font-size:18px;font-weight:500">${esc(fmt(sel, { weekday: 'long' }))}</span><button class="linkbtn" data-openday="${sel}">abrir dia</button></div>
      <div class="lines ruled" style="margin-top:8px">${its.length ? its.map(plLine).join('') : '<div class="hand" style="font-size:22px;line-height:28px;color:var(--ink3)">nada marcado — dia livre</div>'}<button class="addday" data-new="task" data-pre='${esc(JSON.stringify({ due: sel }))}'>+ tarefa</button> <button class="addday" data-new="event" data-pre='${esc(JSON.stringify({ date: sel }))}'>+ evento</button></div></section>
    <div class="mini2"><section class="postit" style="margin:0;border:0"><div class="lbl">Metas do mês</div>${goals.length ? `<ul class="hand" style="margin:6px 0 0;padding-left:16px;font-size:21px;line-height:1.15">${goals.map(g => `<li><button class="tt" data-open="${g.id}" style="background:none;border:0;padding:0;font:inherit;color:inherit;text-align:left">${esc(g.title)}</button></li>`).join('')}</ul>` : '<p class="hand" style="margin:6px 0 0;font-size:20px;line-height:1.15">Crie metas em <a href="#habitos">Hábitos e metas</a></p>'}</section>
    <section><div class="small" style="font-weight:700;color:var(--olive)">Hábitos</div>${habits.length ? habits.map(h => { const log = new Set(h.log || []); return `<div style="font-size:13.5px;font-weight:600;margin-top:6px">${esc(h.title)}</div><div class="habgrid">${Array.from({ length: nDays }, (_, i) => { const d = ymd(new Date(y, mo, i + 1)); return `<i class="${log.has(d) ? 'on' : ''}" title="${i + 1}"></i>`; }).join('')}</div>`; }).join('') : '<p class="small muted" style="margin:6px 0 0">Nenhum hábito ainda.</p>'}</section></div>
    <div class="legend2">${S.settings.evCats.map(c => `<span><i style="background:${EV_COLORS[c.color % 7]}"></i>${esc(c.name)}</span>`).join('')}</div>`;
}
function plDayHtml(d) {
  const td = today(); const st = S.settings; const H = new Date().getHours();
  const occ = occurrences(d, d).filter(visible); const conf = conflictKeys(occ);
  const timed = occ.filter(o => o.start); const allday = occ.filter(o => !o.start);
  const open = openTasks();
  const prio = (d === td ? [...open].sort((a, b) => taskScore(b) - taskScore(a)) : open.filter(t => t.due === d).sort((a, b) => taskScore(b) - taskScore(a))).slice(0, 3);
  const doneToday = d === td ? all('task').filter(t => t.status === 'concluída' && (t.doneAt || '').slice(0, 10) === td).slice(0, Math.max(0, 3 - prio.length)) : [];
  const nEv = occ.filter(o => o.kind === 'event').length, nTk = open.filter(t => t.due === d).length;
  const greet = d === td ? `${H < 5 ? 'boa noite' : H < 12 ? 'bom dia' : H < 18 ? 'boa tarde' : 'boa noite'}${st.name ? ', ' + st.name : ''}` : relDay(d);
  let h0 = Math.min(st.dayStart, 7), h1 = Math.max(Math.min(st.dayEnd, 21), 19);
  timed.forEach(o => { h0 = Math.min(h0, Math.floor(toMin(o.start) / 60)); h1 = Math.max(h1, Math.ceil(toMin(o.end || o.start) / 60) + (o.kind === 'task' ? 1 : 0)); });
  h1 = Math.min(24, h1); const HH = 44;
  // compromissos sobrepostos ficam lado a lado
  const evs = timed.map(o => { const s = toMin(o.start); return { o, s, e: o.kind === 'task' ? s + 30 : Math.max(toMin(o.end), s + 20) }; }).sort((a, b) => a.s - b.s || b.e - a.e);
  let cl = [], cEnd = -1; const placed = [];
  const flush = () => { const lanes = []; cl.forEach(x => { let l = lanes.findIndex(v => v <= x.s); if (l < 0) { l = lanes.length; lanes.push(x.e); } else lanes[l] = x.e; x.lane = l; }); cl.forEach(x => { x.nl = lanes.length; placed.push(x); }); cl = []; };
  evs.forEach(x => { if (x.s >= cEnd) { flush(); cEnd = x.e; } else cEnd = Math.max(cEnd, x.e); cl.push(x); }); flush();
  const blocks = placed.map((x, i) => {
    const o = x.o, s = x.s, e = x.e;
    const top = (s - h0 * 60) / 60 * HH + 2, ht = Math.max(24, (e - s) / 60 * HH - 4);
    const rot = x.nl > 1 ? 0 : (i % 2 ? .5 : -.5);
    const pos = `top:${top}px;min-height:${ht}px;left:calc(8px + (100% - 12px) * ${x.lane / x.nl});right:auto;width:calc((100% - 12px) / ${x.nl} - 4px);transform:rotate(${rot}deg)`;
    if (o.kind === 'task') return `<button class="sb task" data-open="${o.rec.id}" style="${pos}"><b>${esc(o.rec.title)}</b></button>`;
    return `<button class="sb ${conf.has(o.key) ? 'conf' : ''}" data-open="${o.rec.id}" data-occ="${d}" style="${pos};background:${o.color}"><b>${esc(o.rec.title)}</b>${ht > 34 ? `<small>${o.start}–${o.end}${o.rec.location ? ' · ' + esc(o.rec.location) : ''}${conf.has(o.key) ? ' · conflito' : ''}</small>` : ''}</button>`;
  }).join('');
  // horário livre sugerido (planejamento inteligente, nada é criado sem toque)
  let free = '';
  if (d >= td && open.some(t => !t.dueTime)) {
    const nowMin = d === td ? new Date().getHours() * 60 + new Date().getMinutes() : 0;
    const from = Math.max(8 * 60, Math.ceil(nowMin / 30) * 30), to = 20 * 60;
    const busy = timed.filter(o => o.kind === 'event').map(o => [toMin(o.start), toMin(o.end)]).sort((a, b) => a[0] - b[0]);
    let cur = from, best = null;
    for (const [a, b] of [...busy, [to, to]]) { if (a > cur && Math.min(a, to) - cur >= 60 && (!best || Math.min(a, to) - cur > best[1] - best[0])) best = [cur, Math.min(a, to)]; cur = Math.max(cur, b + 30); if (cur >= to) break; } // 30 min de folga depois de cada compromisso
    if (best) { const e = Math.min(best[1], best[0] + 120); const top = (best[0] - h0 * 60) / 60 * HH + 2; free = `<button class="sb free" data-free="${d}|${fromMin(best[0])}|${fromMin(e)}" style="top:${top}px;height:${(e - best[0]) / 60 * HH - 4}px"><b>Horário livre ${fromMin(best[0])}–${fromMin(e)}</b><small>toque para reservar um bloco de foco</small></button>`; }
  }
  const nowL = d === td ? (() => { const n = new Date(); const mm = n.getHours() * 60 + n.getMinutes(); return mm >= h0 * 60 && mm <= h1 * 60 ? `<div class="now2" style="top:${(mm - h0 * 60) / 60 * HH}px"><span>agora</span></div>` : ''; })() : '';
  const spentL = txs().filter(t => t.date === d && t.kind === 'despesa');
  const spent = spentL.filter(t => t.status === 'realizado').reduce((a, t) => a + t.amountCents, 0);
  const habits = all('habit');
  const note = all('note').find(n => n.dayNote === d);
  return `<div class="pl-head" style="padding:16px 14px">
    <div class="row" style="align-items:flex-end;gap:14px"><div class="calblock"><small>${esc(fmt(d, { month: 'short' }).replace('.', ''))}</small><b>${parseYmd(d).getDate()}</b></div>
      <div class="sp"><div class="hand k" style="font-size:22px">${esc(greet)}</div><h2 class="disp" style="font-size:30px">${esc(cap(fmt(d, { weekday: 'long' })))}</h2><div class="small" style="color:var(--ink2);font-weight:600;margin-top:2px">${nEv} compromisso${nEv === 1 ? '' : 's'} · ${nTk} tarefa${nTk === 1 ? '' : 's'}</div></div></div>
    <div class="row" style="margin-top:12px"><button class="navb" data-nav="-1" aria-label="Dia anterior">${ic('left', 's')}</button><button class="linkbtn sp" data-today>Hoje</button><button class="navb" data-nav="1" aria-label="Próximo dia">${ic('right', 's')}</button></div></div>
  <section class="postit r"><span class="washi sl"></span><div class="lbl">${d === td ? 'Três prioridades' : 'Tarefas do dia'}</div>${[...prio, ...doneToday].length ? [...prio, ...doneToday].map(t => { const dn = t.status === 'concluída'; return `<div class="prio ${dn ? 'done' : ''}"><button class="rc ${dn ? 'on' : ''}" data-prio="${t.id}" aria-pressed="${dn}" aria-label="${dn ? 'Reabrir' : 'Concluir'} ${esc(t.title)}">${CHECK_SVG}</button><button class="tx" data-open="${t.id}">${esc(t.title)}</button></div>`; }).join('') : `<p class="hand" style="margin:4px 0 0;font-size:22px">nada pendente por aqui</p>`}</section>
  ${allday.length ? `<div class="chips wrapchips" style="flex-wrap:wrap;margin-bottom:10px">${allday.map(o => `<button class="chip" data-open="${o.rec.id}" data-occ="${d}" style="${o.kind === 'task' ? '' : tagStyle(o.color) + ';border-color:transparent'}">${o.kind === 'task' ? (o.rec.status === 'concluída' ? '✓ ' : '') : ''}${esc(o.rec.title)}</button>`).join('')}</div>` : ''}
  <section class="page" style="padding:16px 12px 16px 8px"><div class="row" style="margin:0 0 10px 6px"><h3 class="disp sp" style="margin:0;font-size:20px">Agenda</h3><button class="linkbtn" data-new="event" data-pre='${esc(JSON.stringify({ date: d }))}'>+ evento</button></div>
    <div class="tl"><div>${Array.from({ length: h1 - h0 }, (_, i) => `<div class="h">${h0 + i}h</div>`).join('')}</div><div class="lane" data-date="${d}" data-h0="${h0}" style="height:${(h1 - h0) * HH}px">${free}${blocks}${nowL}</div></div></section>
  <div class="mini2"><section><div class="small" style="font-weight:700;color:var(--ink3)">Gastos ${d === td ? 'de hoje' : 'do dia'}</div><div class="disp" style="font-size:26px;white-space:nowrap">${money(spent)}</div><div class="small" style="color:var(--ink2)">${spentL.slice(0, 2).map(t => esc(t.description)).join(' · ') || 'nada lançado'}</div></section>
    <section><div class="small" style="font-weight:700;color:var(--olive)">Hábitos</div><div class="row wrap" style="gap:6px;margin-top:6px">${habits.length ? habits.map(h => { const on = (h.log || []).includes(d); return `<button class="hchip ${on ? 'on' : ''}" data-habday="${h.id}|${d}" aria-pressed="${on}" ${d > td ? 'disabled' : ''}>${esc(h.title)}</button>`; }).join('') : '<a class="small" href="#habitos">criar hábito</a>'}</div></section></div>
  <section class="page"><h3 class="disp" style="margin:0 0 6px;font-size:20px">Nota do dia</h3><label class="sr" for="dn">Nota do dia</label><textarea id="dn" class="hand ruled" data-daynote="${d}" rows="3" placeholder="Escreva aqui…">${esc(note ? note.body : '')}</textarea></section>`;
}
function shiftAg(dir) {
  const A = S.ag; const c = parseYmd(A.cursor);
  if (A.view === 'semana') { A.cursor = ymd(addDays(c, 7 * dir)); A.sel = ymd(addDays(parseYmd(A.sel), 7 * dir)); }
  else if (A.view === 'dia') { A.cursor = A.sel = ymd(addDays(c, dir)); }
  else if (A.view === 'mes') { const n = new Date(c.getFullYear(), c.getMonth() + dir, 1); A.cursor = ymd(n); A.sel = ymd(n); }
  else A.cursor = ymd(addDays(c, 30 * dir));
  render();
}
function swipe(el, cb) {
  let x0, y0, t0;
  el.addEventListener('touchstart', e => { const t = e.touches[0]; x0 = t.clientX; y0 = t.clientY; t0 = Date.now(); }, { passive: true });
  el.addEventListener('touchend', e => { if (x0 == null) return; const t = e.changedTouches[0]; const dx = t.clientX - x0, dy = t.clientY - y0; if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.5 && Date.now() - t0 < 700) cb(dx < 0 ? 1 : -1); x0 = null; }, { passive: true });
}
function gridHtml(days) {
  const A = S.ag, td = today();
  const occ = occurrences(days[0], days[days.length - 1]).filter(visible);
  const conf = conflictKeys(occ);
  let h0 = S.settings.dayStart, h1 = S.settings.dayEnd;
  occ.forEach(o => { if (o.start) { h0 = Math.min(h0, Math.floor(toMin(o.start) / 60)); h1 = Math.max(h1, Math.ceil(toMin(o.end || o.start) / 60)); } });
  h1 = Math.min(24, Math.max(h1, h0 + 1));
  const HH = 44; const n = days.length; const cols = `34px repeat(${n},minmax(0,1fr))`;
  const wd = d => fmt(d, { weekday: n === 1 ? 'long' : 'short' }).replace('.', '');
  const header = `<div class="wkh" style="grid-template-columns:${cols}"><div></div>${days.map(d => `<button data-day="${d}" class="${d === td ? 'today' : ''} ${d === A.sel && n > 1 ? 'sel' : ''}" aria-label="${esc(fLong(d))}">${esc(wd(d))}<b>${parseYmd(d).getDate()}</b></button>`).join('')}</div>`;
  const ad = `<div class="wkad" style="grid-template-columns:${cols}"><div>dia</div>${days.map(d => { const its = occ.filter(o => o.date === d && !o.start); return `<div>${its.slice(0, 3).map(o => o.kind === 'task' ? `<button class="tk" data-open="${o.rec.id}" title="${esc(o.rec.title)}">${o.rec.status === 'concluída' ? '✓ ' : ''}${esc(o.rec.title)}</button>` : `<button class="tk ad" style="background:${o.color}" data-open="${o.rec.id}" data-occ="${d}" title="${esc(o.rec.title)}">${esc(o.rec.title)}</button>`).join('')}${its.length > 3 ? `<button class="tk" data-day="${d}">+${its.length - 3}</button>` : ''}</div>`; }).join('')}</div>`;
  const hrs = `<div class="hrs" style="height:${(h1 - h0) * HH}px">${Array.from({ length: h1 - h0 }, (_, i) => i ? `<div style="top:${i * HH}px">${pad(h0 + i)}h</div>` : '').join('')}</div>`;
  const now = new Date(); const nowMin = now.getHours() * 60 + now.getMinutes();
  const colsH = days.map(d => {
    const evs = occ.filter(o => o.date === d && o.start).map(o => ({ o, s: toMin(o.start), e: o.kind === 'task' ? toMin(o.start) + 30 : Math.max(toMin(o.end), toMin(o.start) + 15) })).sort((a, b) => a.s - b.s || b.e - a.e);
    // distribui eventos sobrepostos em faixas
    let cluster = [], end = -1; const placed = [];
    const flush = () => { const lanes = []; cluster.forEach(x => { let l = lanes.findIndex(e2 => e2 <= x.s); if (l < 0) { l = lanes.length; lanes.push(x.e); } else lanes[l] = x.e; x.lane = l; }); cluster.forEach(x => { x.nl = lanes.length; placed.push(x); }); cluster = []; };
    evs.forEach(x => { if (x.s >= end) { flush(); end = x.e; } else end = Math.max(end, x.e); cluster.push(x); }); flush();
    const blocks = placed.map(x => { const top = (x.s - h0 * 60) / 60 * HH; const ht = Math.max(18, (x.e - x.s) / 60 * HH - 2); const w = 100 / x.nl; const r = x.o.rec;
      return x.o.kind === 'task' ? `<button class="blk tk" style="top:${top}px;height:${Math.max(18, ht)}px;left:calc(${x.lane * w}% + 1px);width:calc(${w}% - 2px)" data-open="${r.id}" title="${esc(r.title)}">${esc(r.title)}</button>`
        : `<button class="blk ${conf.has(x.o.key) ? 'conf' : ''}" style="top:${top}px;height:${ht}px;left:calc(${x.lane * w}% + 1px);width:calc(${w}% - 2px);background:${x.o.color}" data-open="${r.id}" data-occ="${d}" title="${esc(r.title)} ${x.o.start}–${x.o.end}">${esc(r.title)}${ht > 30 ? `<small>${x.o.start}</small>` : ''}</button>`; }).join('');
    const nowL = d === td && nowMin >= h0 * 60 && nowMin <= h1 * 60 ? `<div class="now" style="top:${(nowMin - h0 * 60) / 60 * HH}px"></div>` : '';
    return `<div class="col ${d === td ? 'today' : ''}" data-date="${d}" data-h0="${h0}" style="--hh:${HH}px;height:${(h1 - h0) * HH}px">${blocks}${nowL}</div>`;
  }).join('');
  return `<div class="wk">${header}${ad}<div class="wkbody" data-h0="${h0}" style="grid-template-columns:${cols}">${hrs}${colsH}</div></div><div class="legend"><span>Toque num horário vazio para criar · deslize para ${n > 1 ? 'trocar de semana' : 'trocar de dia'}</span>${conf.size ? '<span class="pill red">contorno vermelho = conflito</span>' : ''}</div>`;
}
function monthHtml() {
  const A = S.ag, td = today(); const c = parseYmd(A.cursor);
  const first = new Date(c.getFullYear(), c.getMonth(), 1); const start = weekStartOf(ymd(first));
  const cells = Array.from({ length: 42 }, (_, i) => ymd(addDays(start, i)));
  const last = cells[41 - (parseYmd(cells[35]).getMonth() !== c.getMonth() ? 7 : 0)];
  const used = parseYmd(cells[35]).getMonth() !== c.getMonth() ? cells.slice(0, 35) : cells;
  const occ = occurrences(used[0], used[used.length - 1]).filter(visible);
  const wdn = Array.from({ length: 7 }, (_, i) => fmt(addDays(start, i), { weekday: 'short' }).replace('.', '').slice(0, 3));
  return `<div class="mo"><div class="moh">${wdn.map(w => `<div>${esc(w)}</div>`).join('')}</div><div class="mog">${used.map(d => {
    const its = occ.filter(o => o.date === d); const out = parseYmd(d).getMonth() !== c.getMonth();
    return `<button data-day="${d}" class="${d === td ? 'today' : ''} ${d === A.sel ? 'sel' : ''} ${out ? 'out' : ''}" aria-label="${esc(fLong(d))}: ${its.length} itens"><span class="n">${parseYmd(d).getDate()}</span>${its.slice(0, 3).map(o => `<span class="ev ${o.kind === 'task' ? 't' : ''}" style="${o.kind === 'task' ? '' : 'background:' + o.color}">${o.start && o.kind === 'event' ? o.start.replace(':00', 'h') + ' ' : ''}${esc(o.rec.title)}</span>`).join('')}${its.length > 3 ? `<span class="plus">+${its.length - 3}</span>` : ''}<span class="dots">${its.slice(0, 4).map(o => `<span class="dot" style="width:6px;height:6px;background:${o.kind === 'task' ? 'var(--ink3)' : o.color}"></span>`).join('')}</span></button>`;
  }).join('')}</div></div><div class="legend"><span>Toque num dia para ver e editar · deslize para trocar de mês</span></div>`;
}
function dayPanel(d) {
  const occ = occurrences(d, d).filter(visible); const conf = conflictKeys(occ);
  return `<section class="card dayp"><h2>${esc(cap(fLong(d)))}</h2>${occ.length ? `<ul class="list">${occ.map(o => occItem(o, conf)).join('')}</ul>` : empty('Nada neste dia.')}${conf.size ? '<div class="err">Há compromissos sobrepostos neste dia.</div>' : ''}<div class="btns"><button class="btn sm" data-new="event" data-pre='${esc(JSON.stringify({ date: d }))}'>+ Evento</button><button class="btn sm" data-new="task" data-pre='${esc(JSON.stringify({ due: d }))}'>+ Tarefa</button></div></section>`;
}
function listHtml() {
  const from = S.ag.cursor; const to = ymd(addDays(parseYmd(from), 60));
  const occ = occurrences(from, to).filter(visible).filter(o => !(o.kind === 'task' && o.rec.status === 'concluída'));
  const conf = conflictKeys(occ); const byDay = {};
  occ.forEach(o => (byDay[o.date] = byDay[o.date] || []).push(o));
  const ks = Object.keys(byDay);
  return ks.length ? ks.map(d => `<h3 class="sec">${esc(cap(fLong(d)))}${d === today() ? ' <span class="pill green">hoje</span>' : ''}</h3><div class="card"><ul class="list">${byDay[d].map(o => occItem(o, conf)).join('')}</ul></div>`).join('') : empty('Nada nos próximos 60 dias.');
}

/* ---------- CAPTURA (botão +) ---------- */
const FORCE = { auto: null, event: 'event', task: 'task', expense: 'expense', income: 'income', note: 'note', opportunity: 'opportunity' };
function openCapture(text = '', { auto = false, force = 'auto' } = {}) {
  let mode = force, file = null;
  const body = `<label class="sr" for="capt">O que você quer registrar?</label><textarea id="capt" placeholder="Escreva ou dite pelo microfone do teclado.\nEx.: Marca reunião quinta às 14h e me avisa uma hora antes\nGastei 35 reais com almoço\nCole aqui o texto de um edital ou link" style="min-height:130px">${esc(text)}</textarea>
    <div class="chips" style="margin-top:10px" role="group" aria-label="Tipo">${[['auto', 'Detectar'], ['event', 'Evento'], ['task', 'Tarefa'], ['expense', 'Despesa'], ['income', 'Receita'], ['note', 'Nota'], ['opportunity', 'Oportunidade']].map(([k, l]) => `<button type="button" class="chip ${mode === k ? 'on' : ''}" data-mode="${k}">${l}</button>`).join('')}</div>
    <div id="caphint"></div>
    <div class="row wrap small muted" style="margin:6px 0 4px;gap:8px">${ic('mic', 's')} <span>Para falar, toque no microfone do teclado do iPhone.${aiReady() ? ' Prints de posts, cartazes e PDFs: anexe ou cole a imagem que a IA lê o texto.' : ''}</span></div>
    <label class="btn sm" style="margin-top:6px">${ic('clip', 's')} Anexar foto ou PDF<input type="file" accept="image/*,application/pdf" id="capf" hidden></label> <span class="small muted" id="capfn"></span>
    <div id="capres" style="margin-top:12px"></div>`;
  const sh = openSheet({ title: 'Adicionar', body, footer: `<button class="btn" data-inbox>Caixa de entrada</button><button class="btn p" data-go2>Interpretar</button>` });
  const ta = $('#capt', sh.el);
  sh.el.addEventListener('click', e => { const m = e.target.closest('[data-mode]'); if (m) { mode = m.dataset.mode; $$('[data-mode]', sh.el).forEach(b => b.classList.toggle('on', b === m)); } });
  const setFile = f => { file = f; $('#capfn', sh.el).textContent = file ? `${file.name || 'imagem colada'} (${Math.round(file.size / 1024)} KB)` : ''; };
  ta.addEventListener('paste', e => { const f = [...(e.clipboardData && e.clipboardData.files || [])].find(x => /^image\/|pdf/.test(x.type)); if (f) { e.preventDefault(); setFile(f); toast('Imagem colada — toque em Interpretar'); } });
  const hint = () => { $('#caphint', sh.el).innerHTML = BLOCKED_LINK.test(ta.value) ? `<div class="warn small">O Instagram e outras redes não deixam apps lerem posts pelo link. Tire um <b>print</b> do post e anexe aqui${aiReady() ? ' — a IA lê o texto da imagem' : ''}. O link fica guardado como fonte.</div>` : ''; };
  ta.addEventListener('input', hint); hint();
  $('#capf', sh.el).onchange = e => { file = e.target.files[0] || null; $('#capfn', sh.el).textContent = file ? `${file.name} (${Math.round(file.size / 1024)} KB)` : ''; if (file && file.size > 15e6) { toast('Arquivo grande demais (máx. 15 MB)'); file = null; $('#capfn', sh.el).textContent = ''; } };
  const toInbox = async () => {
    const v = ta.value.trim(); if (!v && !file) { ta.focus(); return; }
    try {
      let fileId = null;
      if (file) { fileId = uid(); if (!S.memoryOnly) await DB.put('files', { id: fileId, name: file.name, mime: file.type, size: file.size, blob: file }); else S.files.set(fileId, { id: fileId, name: file.name, mime: file.type, blob: file }); }
      const url = (v.match(/https?:\/\/[^\s]+/) || [])[0] || '';
      const res = await commit({ type: 'inbox', text: v, url, origin: file ? (/pdf/.test(file.type) ? 'PDF' : 'imagem') : url && v === url ? 'link' : 'texto', fileId, fileName: file ? file.name : '' });
      sh.close(); toast('Guardado na caixa de entrada', { undo: () => undoCommit(res) }); render();
    } catch (err) { toast('Não foi salvo: ' + err.message); }
  };
  sh.el.querySelector('[data-inbox]').onclick = toInbox;
  const interpret = async () => {
    const v = ta.value.trim();
    const box = $('#capres', sh.el);
    if (file && aiReady()) {
      const btn = sh.el.querySelector('[data-go2]'); const stop = aiTicker(btn, 'Lendo o anexo…');
      try {
        const fileId = uid(); if (!S.memoryOnly) await DB.put('files', { id: fileId, name: file.name || 'imagem.jpg', mime: file.type, size: file.size, blob: file }); else S.files.set(fileId, { id: fileId, name: file.name, mime: file.type, blob: file });
        const url = (v.match(/https?:\/\/[^\s]+/) || [])[0] || '';
        const ib = (await commit({ type: 'inbox', text: v, url, origin: /pdf/.test(file.type) ? 'PDF' : 'imagem', fileId, fileName: file.name || 'imagem colada' })).recs[0];
        const r = await aiInterpret(v, { force: FORCE[mode], withData: false, files: [await aiPrepareFile(file)] });
        stop();
        if (r.transcript) await commit({ ...byId(ib.id), text: [v, r.transcript].filter(Boolean).join('\n\n') });
        if (r.fallback || !r.actions.length) { box.innerHTML = `<div class="warn">${esc(r.error || r.reply || 'A IA não encontrou o que criar.')} O arquivo ficou guardado na caixa de entrada.</div>${r.transcript ? `<div class="card small pre">${esc(r.transcript)}</div>` : ''}`; render(); return; }
        box.innerHTML = r.reply ? `<p class="small" style="margin:0 0 8px">${mdLite(r.reply)}</p>` : '';
        if (r.transcript) box.insertAdjacentHTML('beforeend', `<details class="small" style="margin-bottom:8px"><summary style="font-weight:700;min-height:32px">Texto lido no anexo</summary><div class="pre muted">${esc(r.transcript)}</div></details>`);
        let left = r.actions.length;
        r.actions.forEach(a => { a.inboxId = ib.id; if (a.type === 'opp') { a.rec.evidence = r.transcript || a.rec.evidence; if (url && !a.rec.url) a.rec.url = url; } box.appendChild(actionPanel(a, { onDone: res => { if (--left <= 0) setTimeout(async () => { sh.close(); if (res) { await commit({ ...byId(ib.id), status: 'arquivado' }); render(); } }, 700); } })); });
        sh.el.querySelector('footer').style.display = 'none';
        setTimeout(() => box.scrollIntoView({ behavior: 'smooth', block: 'start' }), 40);
      } catch (err) { stop(); box.innerHTML = `<div class="err">${esc(err.message)} O arquivo ficou na caixa de entrada.</div>`; render(); }
      return;
    }
    if (!v) { if (file) return toInbox(); ta.focus(); return; }
    if (file) { await toInbox(); return; }
    if (aiReady()) {
      const btn = sh.el.querySelector('[data-go2]'); const stop = aiTicker(btn, 'Interpretando…');
      const r = await aiInterpret(v, { force: FORCE[mode], withData: false });
      stop();
      if (!r.fallback && r.actions.length) {
        box.innerHTML = r.reply ? `<p class="small" style="margin:0 0 8px">${esc(r.reply)}</p>` : '';
        let left = r.actions.length;
        r.actions.forEach(a => box.appendChild(actionPanel(a, { onDone: res => { if (--left <= 0) setTimeout(() => sh.close(), 700); } })));
        sh.el.querySelector('footer').style.display = 'none';
        ta.style.minHeight = '64px'; ta.style.height = '64px';
        setTimeout(() => box.scrollIntoView({ behavior: 'smooth', block: 'start' }), 40);
        return;
      }
      if (!r.fallback && r.reply) { box.innerHTML = `<div class="card pre">${esc(r.reply)}</div>`; return; }
      if (r.error) toast(r.error);
    }
    const p = P.parse(v, new Date(), S.settings.learn, { force: FORCE[mode] });
    if (p.intent === 'query') { box.innerHTML = `<div class="card">${answerQuery(p).html}</div>`; return; }
    const a = actionFromParse(p, 'captura');
    if (S.settings.autoSimple && a.confidence >= 0.85 && !a.missing.length && !a.uncertain.length && /task|tx|note/.test(a.type) && !(a.type === 'tx' && a.rec.amountCents == null)) {
      try { const res = await saveDraft(a.rec, a); if (!res.dup) { sh.close(); return; } } catch (e) { box.innerHTML = `<div class="err">${esc(e.message)}</div>`; return; }
    }
    box.innerHTML = '';
    box.appendChild(actionPanel(a, { onDone: res => { if (res) setTimeout(() => sh.close(), 600); } }));
    sh.el.querySelector('footer').style.display = 'none';
    ta.style.minHeight = '64px'; ta.style.height = '64px';
    setTimeout(() => box.scrollIntoView({ behavior: 'smooth', block: 'start' }), 40);
  };
  sh.el.querySelector('[data-go2]').onclick = interpret;
  ta.addEventListener('keydown', e => { if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) interpret(); });
  if (auto && text) interpret();
}

/* ---------- ASSISTENTE ---------- */
function answerQuery(q) {
  const td = today(); const r = q.range; const lab = q.label;
  const L = (items, fn) => `<ul class="list">${items.map(fn).join('')}</ul>`;
  const line = (d, t, m, id) => `<li class="item"><span class="time">${esc(d)}</span><div class="main" data-open="${id}"><div class="t">${esc(t)}</div>${m ? `<div class="m">${esc(m)}</div>` : ''}</div></li>`;
  switch (q.topic) {
    case 'agenda': {
      const [a, b] = r || [td, td]; const occ = occurrences(a, b).filter(o => !(o.kind === 'task' && o.rec.status === 'concluída'));
      if (!occ.length) return { text: `Nada na agenda ${lab || 'hoje'}.`, html: `<p style="margin:0">Nada na agenda ${esc(lab || 'hoje')}.</p>` };
      const conf = conflictKeys(occ);
      return { text: `${occ.length} item(ns) ${lab || 'hoje'}.`, html: `<p style="margin:0 0 6px">${occ.length} item(ns) ${esc(lab || 'hoje')}${conf.size ? ' — com conflito de horário' : ''}:</p><ul class="list">${occ.map(o => occItem(o, conf).replace('<span class="time">', `<span class="time" title="${o.date}">${a !== b ? esc(fmt(o.date, { day: '2-digit', month: '2-digit' })) + ' ' : ''}`)).join('')}</ul>` };
    }
    case 'gastos': case 'receitas': {
      const kind = q.topic === 'gastos' ? 'despesa' : 'receita';
      const [a, b] = r || monthRange(td.slice(0, 7));
      let list = txs().filter(t => t.kind === kind && t.date >= a && t.date <= b);
      let catTxt = '';
      if (q.category) { const cats = kind === 'despesa' ? S.settings.expCats : S.settings.incCats; const c = cats.find(x => norm(x).startsWith(norm(q.category).slice(0, 5)) || norm(q.category).includes(norm(x))); if (c) { list = list.filter(t => t.category === c); catTxt = ` com ${c}`; } else { const w = norm(q.category); list = list.filter(t => norm(t.description).includes(w)); catTxt = ` com “${q.category}”`; } }
      const real = list.filter(t => t.status === 'realizado'), prev = list.filter(t => t.status === 'previsto');
      const tot = real.reduce((s, t) => s + t.amountCents, 0), tp = prev.reduce((s, t) => s + t.amountCents, 0);
      const verb = kind === 'despesa' ? 'Você registrou' : 'Você registrou de receitas';
      const by = {}; real.forEach(t => by[t.category] = (by[t.category] || 0) + t.amountCents);
      const per = lab || 'este mês';
      return { html: `<p style="margin:0 0 6px">${verb} <b>${money(tot)}</b>${esc(catTxt)} ${esc(per)} (${real.length} lançamento${real.length === 1 ? '' : 's'})${tp ? `, além de ${money(tp)} previstos` : ''}.</p>${!q.category && Object.keys(by).length > 1 ? `<table class="t">${Object.entries(by).sort((x, y) => y[1] - x[1]).map(([k, v]) => `<tr><td>${esc(k)}</td><td class="r">${money(v)}</td></tr>`).join('')}</table>` : ''}${real.length && real.length <= 8 ? L(real, t => line(fmt(t.date, { day: '2-digit', month: '2-digit' }), t.description, money(t.amountCents) + ' · ' + t.category, t.id)) : ''}<p class="tiny muted" style="margin:8px 0 0">Valores registrados no app — não equivalem ao saldo bancário.</p>` };
    }
    case 'saldo': { const [a, b] = monthRange(td.slice(0, 7)); const m = txs().filter(t => t.date >= a && t.date <= b && t.status === 'realizado'); return { html: `<p style="margin:0">Saldo registrado: <b>${money(registeredBalance())}</b>. Neste mês: receitas ${money(sumTx(m, 'receita'))}, despesas ${money(sumTx(m, 'despesa'))}.</p><p class="tiny muted">Baseado só no que foi lançado aqui.</p>` }; }
    case 'oportunidades': {
      const [a, b] = r || [td, ymd(addDays(new Date(), 7))];
      const act = all('opp').filter(o => !/arquivada|não aprovada|aprovada/.test(o.status));
      const list = act.filter(o => o.deadline && o.deadline >= a && o.deadline <= b).sort((x, y) => x.deadline.localeCompare(y.deadline));
      if (!list.length) { const nx = act.filter(o => o.deadline && o.deadline >= td).sort((x, y) => x.deadline.localeCompare(y.deadline))[0]; return { html: `<p style="margin:0">Nenhuma oportunidade salva encerra ${esc(lab || 'nos próximos 7 dias')}.${nx ? ` A próxima é “${esc(nx.title)}”, em ${esc(fDay(nx.deadline))}.` : ''}</p>` }; }
      return { html: `<p style="margin:0 0 6px">${list.length} encerra${list.length > 1 ? 'm' : ''} ${esc(lab || 'nos próximos 7 dias')}:</p>${L(list, o => line(fmt(o.deadline, { day: '2-digit', month: '2-digit' }), o.title, [o.institution, o.status].filter(Boolean).join(' · '), o.id))}` };
    }
    case 'atrasadas': { const l = openTasks().filter(t => t.due && t.due < td).sort((a, b) => a.due.localeCompare(b.due)); return { html: l.length ? `<p style="margin:0 0 6px">${l.length} tarefa(s) atrasada(s):</p><ul class="list">${l.map(taskItem).join('')}</ul>` : '<p style="margin:0">Nenhuma tarefa atrasada.</p>' }; }
    case 'tarefas': { const [a, b] = r || [td, td]; const l = openTasks().filter(t => t.due && t.due >= a && t.due <= b || (!r && t.due && t.due < td)); return { html: l.length ? `<p style="margin:0 0 6px">Tarefas ${esc(lab || 'de hoje e atrasadas')}:</p><ul class="list">${l.map(taskItem).join('')}</ul>` : `<p style="margin:0">Nenhuma tarefa ${esc(lab || 'para hoje')}.</p>` }; }
    case 'prazos': { const [a, b] = r || [td, ymd(addDays(new Date(), 14))]; const l = [...openTasks().filter(t => t.due && t.due >= a && t.due <= b).map(t => [t.due, t.title, 'Tarefa', t.id]), ...all('opp').filter(o => o.deadline && o.deadline >= a && o.deadline <= b && !/arquivada/.test(o.status)).map(o => [o.deadline, o.title, 'Inscrição', o.id]), ...all('acad').filter(x => x.date && x.date >= a && x.date <= b && x.status !== 'concluído').map(x => [x.date, x.title, x.kind, x.id])].sort((x, y) => x[0].localeCompare(y[0])); return { html: l.length ? L(l, x => line(fmt(x[0], { day: '2-digit', month: '2-digit' }), x[1], x[2], x[3])) : '<p style="margin:0">Nenhum prazo no período.</p>' }; }
    case 'leituras': { const l = all('acad').filter(x => /Leitura/.test(x.kind) && x.status !== 'concluído'); return { html: l.length ? L(l, x => line(x.date ? fmt(x.date, { day: '2-digit', month: '2-digit' }) : '—', x.title, x.authors || '', x.id)) : '<p style="margin:0">Nenhuma leitura pendente.</p>' }; }
    case 'entrada': { const n = all('inbox').filter(i => i.status === 'pendente').length; return { html: `<p style="margin:0">${n} item(ns) na caixa de entrada. <a href="#entrada">Organizar</a></p>` }; }
    case 'habitos': { const hs = all('habit'); return { html: hs.length ? `<p style="margin:0">${hs.map(h => `${esc(h.title)}: ${(h.log || []).includes(td) ? 'feito hoje' : 'ainda não hoje'}`).join('<br>')}</p>` : '<p style="margin:0">Nenhum hábito cadastrado.</p>' }; }
  }
  return { html: '<p style="margin:0">Não entendi a pergunta. Experimente: “o que tenho amanhã?”, “quanto gastei este mês?”, “quais editais encerram esta semana?”.</p>' };
}
VIEWS.assistente = () => {
  const C = S.ui.chat;
  const sugg = ['O que tenho hoje?', 'Quanto gastei este mês?', 'Quais editais encerram esta semana?', 'Tarefas atrasadas', ...(aiReady() ? ['O que devo priorizar esta semana?'] : ['Próximos prazos'])];
  return {
    title: 'Assistente',
    actions: C.length ? `<button class="btn sm ghost" data-clear>Limpar</button>` : '',
    html: `<div class="chat" id="chat">${C.length ? '' : `<div class="card"><h2>Como posso ajudar?</h2><p class="small muted" style="margin:0 0 8px">Peça em português: marcar compromissos, lançar gastos, salvar notas ou consultar seus registros. ${aiReady() ? 'A IA está ligada: posso entender pedidos mais soltos, criar várias coisas de uma vez e responder perguntas abertas, como “o que devo priorizar esta semana?”.' : 'Agora estou usando as regras do próprio aparelho. Ligue a IA em Configurações para pedidos mais livres.'} Sempre mostro uma prévia antes de gravar.</p><div class="chips" style="flex-wrap:wrap">${sugg.map(s => `<button class="chip" data-sug="${esc(s)}">${esc(s)}</button>`).join('')}</div></div>`}</div>`,
    after(m) {
      const chat = $('#chat', m);
      const addMsg = (who, content) => { const d = document.createElement('div'); d.className = 'msg ' + who; if (typeof content === 'string') d.textContent = content; else d.appendChild(content); chat.appendChild(d); return d; };
      C.forEach(x => { const d = addMsg(x.who, x.text || ''); if (x.node) { d.textContent = ''; d.appendChild(x.node); } });
      bindCommon(m);
      const send = v => {
        v = v.trim(); if (!v) return;
        C.push({ who: 'u', text: v }); addMsg('u', v);
        const p = P.parse(v, new Date(), S.settings.learn);
        const box = document.createElement('div');
        const open = /\b(devo|deveria|prioriz|resum|planej|sugest|organiz|conselho|dica|ajud|como (posso|fa[cç]o|fazer|est[aá] minha)|o que (voc[eê] )?acha|por que|vale a pena)/i.test(v);
        if (aiReady() && !(p.intent === 'query' && !open)) {
          box.innerHTML = '<div class="muted">Pensando…</div>';
          C.push({ who: 'a', node: box }); addMsg('a', box);
          aiInterpret(v).then(r => {
            box.innerHTML = '';
            if (r.fallback) { box.innerHTML = `<div class="tiny muted" style="margin-bottom:6px">${esc(r.error || 'IA indisponível')} Usei as regras do app.</div>`; renderRules(box, r.rules); }
            else {
              if (r.reply) { const d = document.createElement('div'); d.className = 'pre'; d.innerHTML = mdLite(r.reply); box.appendChild(d); }
              if (r.sentData) box.insertAdjacentHTML('beforeend', '<div class="tiny muted" style="margin-top:4px">Respondido pela IA com um resumo dos seus registros.</div>');
              r.actions.forEach(a => box.appendChild(actionPanel(a, { inChat: true })));
              if (!r.reply && !r.actions.length) renderRules(box, r.rules);
            }
            setTimeout(() => box.scrollIntoView({ behavior: 'smooth', block: 'start' }), 50);
          });
          return;
        }
        if (p.intent === 'query') { box.innerHTML = answerQuery(p).html; }
        else if (p.intent === 'unknown') { box.innerHTML = `<div>Não tenho certeza do que fazer com isso. Escolha o tipo abaixo ou reformule.</div>`; box.appendChild(actionPanel(actionFromParse(p))); }
        else { const a = actionFromParse(p); box.innerHTML = `<div>Entendi como <b>${esc(TYPE_LABEL[a.type].toLowerCase())}</b>. Confira e salve:</div>`; box.appendChild(actionPanel(a, { inChat: true })); }
        C.push({ who: 'a', node: box }); addMsg('a', box);
        setTimeout(() => box.scrollIntoView({ behavior: 'smooth', block: 'start' }), 50);
      };
      const renderRules = (box, p) => {
        if (p.intent === 'query') box.insertAdjacentHTML('beforeend', answerQuery(p).html);
        else { const a = actionFromParse(p); box.insertAdjacentHTML('beforeend', `<div>Entendi como <b>${esc(TYPE_LABEL[a.type].toLowerCase())}</b>. Confira e salve:</div>`); box.appendChild(actionPanel(a, { inChat: true })); }
      };
      m.addEventListener('click', e => { const s = e.target.closest('[data-sug]'); if (s) send(s.dataset.sug); });
      S._chatSend = send;
      const cl = $('[data-clear]'); if (cl) cl.onclick = () => { S.ui.chat = []; render(); };
      if (C.length) setTimeout(() => chat.lastElementChild && chat.lastElementChild.scrollIntoView({ block: 'end' }), 30);
    },
    composer(host) {
      host.innerHTML = `<div class="composer"><form id="cmp"><label class="sr" for="cmpt">Mensagem</label><textarea id="cmpt" rows="1" placeholder="Pergunte ou peça algo…" enterkeyhint="send"></textarea><button class="btn p" aria-label="Enviar">${ic('send', 's')}</button></form></div>`;
      const f = $('#cmp', host), t = $('#cmpt', host);
      f.onsubmit = e => { e.preventDefault(); const v = t.value; t.value = ''; t.style.height = '46px'; S._chatSend && S._chatSend(v); };
      t.addEventListener('input', () => { t.style.height = '46px'; t.style.height = Math.min(140, t.scrollHeight) + 'px'; });
      t.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey && !matchMedia('(pointer:coarse)').matches) { e.preventDefault(); f.requestSubmit(); } });
    }
  };
};

/* ---------- MAIS ---------- */
VIEWS.mais = () => {
  const cnt = { tarefas: openTasks().length, entrada: all('inbox').filter(i => i.status === 'pendente').length, oportunidades: all('opp').filter(o => !/arquivada|não aprovada|aprovada/.test(o.status)).length, notas: all('note').length };
  return { title: 'Mais', html: `<div class="card menu">${MORE.map(([id, l, i]) => `<a href="#${id}">${ic(i)} ${esc(l)}${cnt[id] ? `<span class="muted">${cnt[id]}</span>` : ''}</a>`).join('')}</div><p class="tiny muted" style="text-align:center">Minha Vida · MVP local-first · seus dados ficam neste aparelho</p>` };
};

/* ---------- TAREFAS ---------- */
VIEWS.tarefas = () => {
  const td = today(); const U = S.ui;
  let list = all('task');
  if (U.taskProj) list = list.filter(t => t.project === U.taskProj);
  const open = list.filter(t => t.status !== 'concluída');
  const tabs = { hoje: open.filter(t => t.due && t.due <= td), proximas: open.filter(t => t.due && t.due > td), atrasadas: open.filter(t => t.due && t.due < td), semprazo: open.filter(t => !t.due), concluidas: list.filter(t => t.status === 'concluída') };
  const lab = { hoje: 'Hoje', proximas: 'Próximas', atrasadas: 'Atrasadas', semprazo: 'Sem prazo', concluidas: 'Concluídas' };
  let cur = tabs[U.taskTab] || tabs.hoje;
  cur = U.taskTab === 'concluidas' ? cur.sort((a, b) => (b.doneAt || '').localeCompare(a.doneAt || '')).slice(0, 60) : cur.sort((a, b) => (a.due || '9').localeCompare(b.due || '9') || (b.priority || 2) - (a.priority || 2));
  const pj = projects();
  return {
    title: 'Tarefas', actions: `<button class="ib" data-new="task" aria-label="Nova tarefa">${ic('plus')}</button>`,
    html: `<form id="qt" class="row" style="margin-bottom:10px"><input type="text" name="q" placeholder="Nova tarefa: “entregar relatório sexta urgente”" aria-label="Nova tarefa" autocomplete="off"><button class="btn p">Adicionar</button></form>
    <div class="chips">${Object.keys(lab).map(k => `<button class="chip ${U.taskTab === k ? 'on' : ''}" data-tab="${k}">${lab[k]} <span>${tabs[k].length}</span></button>`).join('')}</div>
    ${pj.length ? `<select id="pj" aria-label="Projeto" style="margin:4px 0 10px"><option value="">Todos os projetos</option>${pj.map(p => `<option ${U.taskProj === p ? 'selected' : ''}>${esc(p)}</option>`).join('')}</select>` : ''}
    <div class="card">${cur.length ? `<ul class="list">${cur.map(taskItem).join('')}</ul>` : empty(U.taskTab === 'atrasadas' ? 'Nada atrasado.' : 'Nenhuma tarefa aqui.')}</div>`,
    after(m) {
      bindCommon(m);
      m.addEventListener('click', e => { const t = e.target.closest('[data-tab]'); if (t) { U.taskTab = t.dataset.tab; render(); } });
      const s = $('#pj', m); if (s) s.onchange = () => { U.taskProj = s.value; render(); };
      $('#qt', m).onsubmit = async e => {
        e.preventDefault(); const v = e.target.q.value.trim(); if (!v) return;
        const p = P.parse(v, new Date(), null, { force: 'task' }); const a = actionFromParse(p, 'manual');
        if (U.taskProj) a.rec.project = U.taskProj;
        if (!a.rec.title) return;
        try { const res = await commit(a.rec, { opId: a.opId }); toast(resultText(res.recs), { undo: () => undoCommit(res) }); render(); } catch (err) { toast('Não foi salvo: ' + err.message); }
      };
    }
  };
};

/* ---------- FINANÇAS ---------- */
VIEWS.financas = () => {
  const U = S.ui; const ym = U.fin; const [a, b] = monthRange(ym); const td = today();
  const mt = txs().filter(t => t.date >= a && t.date <= b);
  const rR = sumTx(mt, 'receita', 'realizado'), rP = sumTx(mt, 'receita', 'previsto'), dR = sumTx(mt, 'despesa', 'realizado'), dP = sumTx(mt, 'despesa', 'previsto');
  const byCat = {}; mt.filter(t => t.kind === 'despesa').forEach(t => { const c = t.category || 'Outros'; byCat[c] = byCat[c] || { r: 0, p: 0 }; byCat[c][t.status === 'realizado' ? 'r' : 'p'] += t.amountCents; });
  const bud = S.settings.budgets;
  const catsShown = [...new Set([...Object.keys(byCat), ...Object.keys(bud).filter(k => bud[k] > 0)])].sort((x, y) => ((byCat[y] || {}).r || 0) - ((byCat[x] || {}).r || 0));
  const months = Array.from({ length: 6 }, (_, i) => { const d = parseYmd(a); return ymd(new Date(d.getFullYear(), d.getMonth() - 5 + i, 1)).slice(0, 7); });
  const evo = months.map(m => { const [x, y] = monthRange(m); const l = txs().filter(t => t.date >= x && t.date <= y && t.status === 'realizado'); return { m, r: sumTx(l, 'receita'), d: sumTx(l, 'despesa') }; });
  while (evo.length > 1 && !evo[0].r && !evo[0].d) evo.shift();
  const mx = Math.max(1, ...evo.map(e => Math.max(e.r, e.d)));
  const F = U.finF;
  let list = mt.filter(t => F === 'todos' || (F === 'previstos' ? t.status === 'previsto' : t.kind === F)).sort((x, y) => y.date.localeCompare(x.date) || (y.createdAt || '').localeCompare(x.createdAt || ''));
  const up = txs().filter(t => t.status === 'previsto' && t.date <= ymd(addDays(new Date(), 30))).sort((x, y) => x.date.localeCompare(y.date)).slice(0, 8);
  const accs = all('account');
  const accName = id => (accs.find(x => x.id === id) || {}).name || '';
  const txRow = t => `<li class="item"><div class="main" data-open="${t.id}"><div class="t">${esc(t.description)}</div><div class="m"><span>${esc(fmt(t.date, { day: '2-digit', month: '2-digit' }))}</span><span>${esc(t.kind === 'transferencia' ? `${accName(t.account) || '—'} → ${accName(t.toAccount) || '—'}` : t.category || '')}</span>${t.account && t.kind !== 'transferencia' ? `<span>${esc(accName(t.account))}</span>` : ''}${t.status === 'previsto' ? '<span class="pill amber">previsto</span>' : ''}</div></div><span class="amt ${t.kind === 'receita' ? 'pos' : t.kind === 'transferencia' ? 'tr' : 'neg'}">${t.kind === 'receita' ? '+' : t.kind === 'despesa' ? '−' : ''}${money(t.amountCents)}</span></li>`;
  return {
    title: 'Finanças', actions: `<button class="ib" data-new="tx" aria-label="Novo lançamento">${ic('plus')}</button>`,
    html: `<div class="agnav" style="margin-bottom:10px"><button class="ib" data-m="-1" aria-label="Mês anterior">${ic('left')}</button><h2>${esc(cap(fmt(a, { month: 'long', year: 'numeric' })))}</h2><button class="ib" data-m="1" aria-label="Próximo mês">${ic('right')}</button></div>
    <div class="kpis"><div class="kpi"><div class="l">Saldo registrado</div><div class="v">${money(registeredBalance())}</div><div class="s">soma do que foi lançado</div></div>
    <div class="kpi"><div class="l">Receitas</div><div class="v" style="color:var(--pos)">${money(rR)}</div><div class="s">${rP ? `+ ${money(rP)} previstas` : 'realizadas'}</div></div>
    <div class="kpi"><div class="l">Despesas</div><div class="v">${money(dR)}</div><div class="s">${dP ? `+ ${money(dP)} previstas` : 'realizadas'}</div></div>
    <div class="kpi"><div class="l">Resultado do mês</div><div class="v" style="color:${rR - dR < 0 ? 'var(--red)' : 'var(--pos)'}">${money(rR - dR)}</div><div class="s">realizado</div></div></div>
    <div class="grid2">
    <section class="card"><h2>Orçamento por categoria <button class="more" data-bud>Definir</button></h2>${catsShown.length ? catsShown.map(c => { const v = byCat[c] || { r: 0, p: 0 }; const bd = bud[c] || 0; const pct = bd ? Math.min(100, v.r / bd * 100) : 0; return `<div class="brow"><div class="row small"><b class="sp">${esc(c)}</b><span class="amt">${money(v.r)}${bd ? ` <span class="muted">/ ${money(bd)}</span>` : ''}</span></div>${bd ? `<div class="meter"><i class="${v.r > bd ? 'over' : ''}" style="width:${pct}%"></i></div>` : ''}${v.p ? `<div class="tiny muted">+ ${money(v.p)} previsto</div>` : ''}</div>`; }).join('') : empty('Sem despesas neste mês.')}</section>
    <section class="card"><h2>Evolução mensal</h2>${evo.map(e => `<div class="brow"><div class="row tiny"><b class="sp">${esc(fmt(e.m + '-01', { month: 'short', year: '2-digit' }).replace('.', ''))}</b><span class="amt pos">${money(e.r)}</span><span class="amt">${money(e.d)}</span></div><div class="meter"><i style="width:${e.r / mx * 100}%"></i></div><div class="meter"><i style="width:${e.d / mx * 100}%;background:var(--ink3)"></i></div></div>`).join('')}<div class="legend"><span><span class="dot" style="background:var(--olive)"></span>receitas</span><span><span class="dot" style="background:var(--ink3)"></span>despesas</span></div></section>
    ${up.length ? `<section class="card"><h2>Previstos (30 dias)</h2><ul class="list">${up.map(t => `<li class="item"><div class="main" data-open="${t.id}"><div class="t">${esc(t.description)}</div><div class="m"><span class="${t.date < td ? 'pill red' : ''}">${esc(cap(relDay(t.date)))}</span></div></div><span class="amt">${money(t.amountCents)}</span><button class="btn sm" data-paid="${t.id}">Realizado</button></li>`).join('')}</ul></section>` : ''}
    <section class="card"><h2>Contas e cartões</h2><div class="btns" style="margin:0 0 6px"><button class="btn sm" data-new="account">+ Conta</button><button class="btn sm" data-new="account" data-pre='{"kind":"Cartão de crédito","initialCents":0}'>+ Cartão de crédito</button></div>${accs.length ? `<ul class="list">${accs.map(x => { const card = x.kind === 'Cartão de crédito'; const fat = card ? Math.max(0, -accountBalance(x)) : 0; return `<li class="item wrap"><div class="main" data-open="${x.id}"><div class="t">${esc(x.name)}</div><div class="m"><span>${esc(x.kind)}</span>${card && x.dueDay ? `<span>vence dia ${x.dueDay}</span>` : ''}${card && x.limitCents ? `<span>limite livre ${money(Math.max(0, x.limitCents - fat))}</span>` : ''}</div></div><span class="amt">${card ? `fatura ${money(fat)}` : money(accountBalance(x))}</span>${card && fat > 0 ? `<button class="btn sm" data-payinv="${x.id}">Pagar fatura</button>` : ''}</li>`; }).join('')}</ul>` : empty('Nenhuma conta cadastrada.', 'Opcional: crie contas e cartões para acompanhar saldos e faturas.')}<p class="tiny muted" style="margin:8px 0 0">Compras no cartão contam como despesa. Pagar a fatura é uma <b>transferência</b> da conta para o cartão — assim nada é contado duas vezes.</p></section>
    </div>
    <h3 class="sec">Lançamentos do mês</h3>
    <div class="chips">${[['todos', 'Todos'], ['despesa', 'Despesas'], ['receita', 'Receitas'], ['transferencia', 'Transferências'], ['previstos', 'Previstos']].map(([k, l]) => `<button class="chip ${F === k ? 'on' : ''}" data-f="${k}">${l}</button>`).join('')}</div>
    <div class="card">${list.length ? `<ul class="list">${list.map(txRow).join('')}</ul>` : empty('Nenhum lançamento.', 'Diga ao assistente: “gastei 35 reais com almoço”.')}</div>
    <div class="btns"><button class="btn" data-csv>Exportar CSV (todos)</button></div>
    <p class="tiny muted">O saldo registrado considera apenas o que foi lançado aqui e pode diferir do saldo bancário real.</p>`,
    after(m) {
      bindCommon(m);
      m.addEventListener('click', async e => {
        const mm = e.target.closest('[data-m]'); if (mm) { const d = parseYmd(a); U.fin = ymd(new Date(d.getFullYear(), d.getMonth() + +mm.dataset.m, 1)).slice(0, 7); render(); return; }
        const f = e.target.closest('[data-f]'); if (f) { U.finF = f.dataset.f; render(); return; }
        const pi = e.target.closest('[data-payinv]'); if (pi) { const card = byId(pi.dataset.payinv); const from = accs.find(x => x.kind !== 'Cartão de crédito'); newRec('tx', { kind: 'transferencia', amountCents: Math.max(0, -accountBalance(card)), description: `Pagamento da fatura ${card.name}`, account: from ? from.id : '', toAccount: card.id, status: 'realizado' }); return; }
        const pd = e.target.closest('[data-paid]'); if (pd) { const t = byId(pd.dataset.paid); const res = await commit({ ...t, status: 'realizado' }); toast('Marcado como realizado', { undo: () => undoCommit(res) }); render(); return; }
        if (e.target.closest('[data-csv]')) downloadFile(`financas-${today()}.csv`, csv(txs().sort((x, y) => x.date.localeCompare(y.date)), [['data', 'date'], ['tipo', 'kind'], ['descricao', 'description'], ['categoria', 'category'], ['valor', t => ((t.kind === 'despesa' ? -1 : 1) * t.amountCents / 100).toFixed(2).replace('.', ',')], ['situacao', 'status'], ['conta', t => accName(t.account)], ['conta_destino', t => accName(t.toAccount)], ['parcela', t => t.installment ? `${t.installment.n}/${t.installment.of}` : '']]), 'text/csv');
        if (e.target.closest('[data-bud]')) budgetSheet();
      });
    }
  };
};
function budgetSheet() {
  const b = S.settings.budgets;
  const sh = openSheet({ title: 'Orçamento mensal', body: `<form class="f">${S.settings.expCats.map(c => `<label>${esc(c)}<input type="text" inputmode="decimal" name="${esc(c)}" placeholder="sem limite" value="${b[c] ? moneyIn(b[c]) : ''}"></label>`).join('')}</form>`, footer: '<button class="btn p" data-ok>Salvar</button>' });
  sh.el.querySelector('[data-ok]').onclick = async () => { const nb = {}; $$('input', sh.el).forEach(i => { const v = P.parseMoney(i.value); if (i.value.trim() && v > 0) nb[i.name] = v; }); S.settings.budgets = nb; await saveSettings(); sh.close(); toast('Orçamento salvo'); render(); };
}

/* ---------- OPORTUNIDADES ---------- */
VIEWS.oportunidades = () => {
  const U = S.ui; const td = today();
  let l = all('opp');
  const areas = [...new Set(l.map(o => o.area).filter(Boolean))].sort();
  if (U.oppF === 'ativas') l = l.filter(o => !/arquivada|não aprovada|aprovada/.test(o.status)); else if (U.oppF !== 'todas') l = l.filter(o => o.status === U.oppF);
  if (U.oppArea) l = l.filter(o => o.area === U.oppArea);
  l.sort((x, y) => (x.deadline || '9999').localeCompare(y.deadline || '9999') || (y.interest || 2) - (x.interest || 2));
  const row = o => { const dd = o.deadline ? daysBetween(td, o.deadline) : null; return `<li class="item"><div class="main" data-open="${o.id}"><div class="t">${esc(o.title)}</div><div class="m">${o.institution ? `<span>${esc(o.institution)}</span>` : ''}<span class="pill">${esc(o.kind || 'Outro')}</span>${o.deadline ? `<span class="pill ${dd < 0 ? '' : dd <= 3 ? 'red' : dd <= 10 ? 'amber' : 'green'}">${dd < 0 ? 'encerrada ' + esc(fDay(o.deadline)) : dd === 0 ? 'encerra hoje' : `${dd} dia${dd > 1 ? 's' : ''} · ${esc(fDay(o.deadline))}`}</span>` : '<span class="pill amber">sem prazo</span>'}${o.modality ? `<span>${esc(o.modality)}</span>` : ''}${o.interest === 3 ? '<span>interesse alto</span>' : ''}</div></div><select data-st="${o.id}" aria-label="Status" style="width:auto;min-height:38px;font-size:14px;max-width:44%">${OPP_STATUS.map(s => `<option ${o.status === s ? 'selected' : ''}>${s}</option>`).join('')}</select></li>`; };
  return {
    title: 'Oportunidades', actions: `<button class="ib" data-new="opp" aria-label="Nova oportunidade">${ic('plus')}</button>`,
    html: `<div class="btns" style="margin:0 0 10px"><button class="btn p" data-paste>${ic('clip', 's')} Colar publicação ou link</button></div>
    <div class="chips">${['ativas', 'todas', ...OPP_STATUS].map(s => `<button class="chip ${U.oppF === s ? 'on' : ''}" data-of="${esc(s)}">${esc(cap(s))}</button>`).join('')}</div>
    ${areas.length ? `<select id="oa" aria-label="Área" style="margin:4px 0 10px"><option value="">Todas as áreas</option>${areas.map(a => `<option ${U.oppArea === a ? 'selected' : ''}>${esc(a)}</option>`).join('')}</select>` : ''}
    <div class="card">${l.length ? `<ul class="list">${l.map(row).join('')}</ul>` : empty('Nenhuma oportunidade aqui.', 'Cole o texto de um edital, curso ou vaga — eu separo título, prazo, instituição e link, e você revisa.')}</div>
    <p class="tiny muted">Leitura direta de links (Instagram, páginas privadas) costuma ser bloqueada pelos sites. Copie o texto ou guarde o print na caixa de entrada. Inscrições nunca são feitas automaticamente.</p>
    <div class="btns"><button class="btn" data-csv>Exportar CSV</button></div>`,
    after(m) {
      bindCommon(m);
      m.addEventListener('click', e => {
        const f = e.target.closest('[data-of]'); if (f) { U.oppF = f.dataset.of; render(); }
        if (e.target.closest('[data-paste]')) openCapture('', { force: 'opportunity' });
        if (e.target.closest('[data-csv]')) downloadFile(`oportunidades-${today()}.csv`, csv(all('opp'), [['titulo', 'title'], ['tipo', 'kind'], ['instituicao', 'institution'], ['area', 'area'], ['modalidade', 'modality'], ['prazo', 'deadline'], ['prova', 'examDate'], ['resultado', 'resultDate'], ['custo', 'cost'], ['status', 'status'], ['link', 'url']]), 'text/csv');
      });
      m.addEventListener('change', async e => { const s = e.target.closest('[data-st]'); if (s) { const o = byId(s.dataset.st); const res = await commit({ ...o, status: s.value }); toast(`Status: ${s.value}`, { undo: () => undoCommit(res) }); render(); } });
      const oa = $('#oa', m); if (oa) oa.onchange = () => { U.oppArea = oa.value; render(); };
    }
  };
};

/* ---------- ACADÊMICO ---------- */
const ACAD_TABS = { painel: ['Painel', null], disciplinas: ['Disciplinas', /Disciplina|Avaliação/], leituras: ['Leituras', /Leitura/], pesquisa: ['Pesquisa', /Projeto|Experimento/], producao: ['Produção', /Manuscrito|Evento científico|Apresentação/], trajetoria: ['Trajetória', /Processo|Bolsa|Curso|Extensão/] };
VIEWS.academico = () => {
  const U = S.ui; const td = today(); const A = all('acad');
  const tab = U.acadTab; const re = ACAD_TABS[tab][1];
  const prog = x => { const c = x.checklist || []; return c.length ? Math.round(c.filter(s => s.done).length / c.length * 100) : null; };
  const row = x => { const p = prog(x); return `<li class="item"><div class="main" data-open="${x.id}"><div class="t">${esc(x.title)}</div><div class="m"><span class="pill">${esc(x.kind)}</span><span>${esc(x.status)}</span>${x.date ? `<span>${esc(fDay(x.date))}</span>` : ''}${x.project ? `<span>${esc(x.project)}</span>` : ''}${x.authors ? `<span>${esc(x.authors)}</span>` : ''}</div>${p != null ? `<div class="meter"><i style="width:${p}%"></i></div>` : ''}</div></li>`; };
  let body;
  if (tab === 'painel') {
    const end = ymd(addDays(new Date(), 30));
    const ent = [...A.filter(x => x.date && x.date >= td && x.date <= end && x.status !== 'concluído'), ...openTasks().filter(t => t.due && t.due >= td && t.due <= end && A.some(x => x.title === t.project || x.project === t.project))].sort((a, b) => (a.date || a.due).localeCompare(b.date || b.due));
    const exp = A.filter(x => /Experimento/.test(x.kind) && /planejado|em andamento/.test(x.status));
    const lei = A.filter(x => /Leitura/.test(x.kind) && x.status !== 'concluído');
    const prj = A.filter(x => /Projeto|Manuscrito/.test(x.kind) && x.status !== 'concluído');
    body = `<div class="grid2"><section class="card"><h2>Entregas em 30 dias</h2>${ent.length ? `<ul class="list">${ent.map(x => x.type === 'task' ? taskItem(x) : row(x)).join('')}</ul>` : empty('Nada nos próximos 30 dias.')}</section>
      <section class="card"><h2>Experimentos planejados</h2>${exp.length ? `<ul class="list">${exp.map(row).join('')}</ul>` : empty('Nenhum experimento planejado.')}</section>
      <section class="card"><h2>Leituras pendentes <span class="pill">${lei.length}</span></h2>${lei.length ? `<ul class="list">${lei.slice(0, 6).map(row).join('')}</ul>` : empty('Nenhuma leitura pendente.')}</section>
      <section class="card"><h2>Projetos e manuscritos</h2>${prj.length ? `<ul class="list">${prj.map(row).join('')}</ul>` : empty('Nenhum projeto em andamento.')}<p class="tiny muted" style="margin:8px 0 0">O progresso vem das etapas marcadas; use as notas qualitativas para registrar como as coisas estão indo.</p></section></div>
      <p class="tiny muted">Não use o app como único repositório de dados científicos críticos ou identificáveis.</p>`;
  } else {
    const l = A.filter(x => re.test(x.kind)).sort((a, b) => (a.status === 'concluído') - (b.status === 'concluído') || (a.date || '9').localeCompare(b.date || '9'));
    const defKind = { disciplinas: 'Disciplina', leituras: 'Leitura/artigo', pesquisa: 'Projeto de pesquisa', producao: 'Manuscrito/submissão', trajetoria: 'Processo seletivo' }[tab];
    body = `<div class="card">${l.length ? `<ul class="list">${l.map(row).join('')}</ul>` : empty('Nada aqui ainda.')}</div><div class="btns"><button class="btn p" data-new="acad" data-pre='${esc(JSON.stringify({ kind: defKind }))}'>+ Adicionar</button>${tab === 'leituras' ? '<button class="btn" data-refs>Exportar referências</button>' : ''}${tab === 'trajetoria' || tab === 'producao' ? '<button class="btn" data-cv>Exportar para currículo (CSV)</button>' : ''}</div>`;
  }
  return {
    title: 'Acadêmico', actions: `<button class="ib" data-new="acad" aria-label="Novo registro acadêmico">${ic('plus')}</button>`,
    html: `<div class="chips">${Object.entries(ACAD_TABS).map(([k, [l]]) => `<button class="chip ${tab === k ? 'on' : ''}" data-at="${k}">${l}</button>`).join('')}</div>${body}`,
    after(m) {
      bindCommon(m);
      m.addEventListener('click', e => {
        const t = e.target.closest('[data-at]'); if (t) { U.acadTab = t.dataset.at; render(); }
        if (e.target.closest('[data-refs]')) { const txt = A.filter(x => /Leitura/.test(x.kind)).map(x => x.ref || [x.authors, x.title, x.doi ? 'https://doi.org/' + x.doi.replace(/^https?:\/\/doi\.org\//, '') : ''].filter(Boolean).join('. ')).join('\n\n'); downloadFile(`referencias-${today()}.txt`, txt, 'text/plain'); }
        if (e.target.closest('[data-cv]')) downloadFile(`atividades-academicas-${today()}.csv`, csv(A.filter(x => /Processo|Bolsa|Curso|Extensão|Manuscrito|Evento|Apresentação/.test(x.kind)), [['tipo', 'kind'], ['titulo', 'title'], ['status', 'status'], ['data', 'date'], ['vinculo', 'project'], ['autores', 'authors'], ['doi', 'doi'], ['periodico', 'journal'], ['link', 'url'], ['notas', 'notes']]), 'text/csv');
      });
    }
  };
};

/* ---------- NOTAS ---------- */
VIEWS.notas = () => {
  const U = S.ui; let l = all('note');
  const tags = [...new Set(l.flatMap(n => n.tags || []))].sort();
  if (U.noteTag) l = l.filter(n => (n.tags || []).includes(U.noteTag));
  if (U.noteQ) { const q = norm(U.noteQ); l = l.filter(n => norm([n.title, n.body, (n.tags || []).join(' '), n.project].join(' ')).includes(q)); }
  l.sort((a, b) => (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0) || b.updatedAt.localeCompare(a.updatedAt));
  return {
    title: 'Notas', actions: `<button class="ib" data-new="note" aria-label="Nova nota">${ic('plus')}</button>`,
    html: `<input type="search" id="nq" placeholder="Buscar nas notas" value="${esc(U.noteQ)}" aria-label="Buscar nas notas" style="margin-bottom:8px">
    ${tags.length ? `<div class="chips"><button class="chip ${!U.noteTag ? 'on' : ''}" data-tag="">Todas</button>${tags.map(t => `<button class="chip ${U.noteTag === t ? 'on' : ''}" data-tag="${esc(t)}">#${esc(t)}</button>`).join('')}</div>` : ''}
    <div class="grid2">${l.length ? l.map(n => `<article class="card" data-open="${n.id}" style="cursor:pointer"><h2>${n.pinned ? '<span class="pill green">fixada</span>' : ''}${esc(n.title || (n.body || '').split('\n')[0].slice(0, 60) || 'Sem título')}</h2><div class="small muted pre" style="max-height:6.5em;overflow:hidden">${esc((n.body || '').slice(0, 300))}</div><div class="m tiny muted" style="margin-top:6px">${(n.tags || []).map(t => '#' + esc(t)).join(' ')} ${n.project ? '· ' + esc(n.project) : ''} · ${esc(relDay(n.updatedAt.slice(0, 10)))}</div></article>`).join('') : `<div class="card">${empty('Nenhuma nota.', 'Diga “anota: …” ao assistente ou toque em +.')}</div>`}</div>`,
    after(m) {
      bindCommon(m);
      const q = $('#nq', m); q.oninput = () => { U.noteQ = q.value; clearTimeout(S._nt); S._nt = setTimeout(() => { render(); const n = $('#nq'); n.focus(); n.setSelectionRange(n.value.length, n.value.length); }, 250); };
      m.addEventListener('click', e => { const t = e.target.closest('[data-tag]'); if (t) { U.noteTag = t.dataset.tag; render(); } });
    }
  };
};

/* ---------- HÁBITOS E METAS ---------- */
VIEWS.habitos = () => {
  const td = today(); const ws = weekStartOf(td); const week = Array.from({ length: 7 }, (_, i) => ymd(addDays(ws, i)));
  const last30 = ymd(addDays(new Date(), -29));
  const hs = all('habit'), gs = all('goal');
  return {
    title: 'Hábitos e metas',
    html: `<h3 class="sec">Hábitos <button class="btn sm" data-new="habit" style="margin-left:auto">+ Hábito</button></h3>
    ${hs.length ? hs.map(h => { const log = new Set(h.log || []); const wk = week.filter(d => log.has(d)).length; const m30 = (h.log || []).filter(d => d >= last30).length; return `<section class="card"><h2><span class="sp" data-open="${h.id}" style="cursor:pointer">${esc(h.title)}</span><span class="pill ${wk >= (h.target || 7) ? 'green' : ''}">${wk}/${h.target || 7} na semana</span></h2><div class="hab">${week.map(d => `<button data-hd="${h.id}|${d}" class="${log.has(d) ? 'on' : ''} ${d === td ? 'td' : ''}" aria-pressed="${log.has(d)}" aria-label="${esc(fLong(d))}" ${d > td ? 'disabled style="opacity:.4"' : ''}>${esc(fmt(d, { weekday: 'narrow' }))}<br>${parseYmd(d).getDate()}</button>`).join('')}</div><p class="tiny muted" style="margin:8px 0 0">${m30} vez(es) nos últimos 30 dias. Dias sem registro não zeram nada.</p></section>`; }).join('') : `<div class="card">${empty('Nenhum hábito.', 'Comece com um só, com meta flexível.')}</div>`}
    <h3 class="sec">Metas <button class="btn sm" data-new="goal" style="margin-left:auto">+ Meta</button></h3>
    ${gs.length ? gs.map(g => { const s = g.steps || []; const p = s.length ? Math.round(s.filter(x => x.done).length / s.length * 100) : 0; return `<section class="card"><h2><span class="sp" data-open="${g.id}" style="cursor:pointer">${esc(g.title)}</span>${g.deadline ? `<span class="pill">${esc(fDay(g.deadline))}</span>` : ''}</h2><div class="meter"><i style="width:${p}%"></i></div><p class="tiny muted" style="margin:4px 0 6px">${p}% · ${s.filter(x => x.done).length} de ${s.length} etapas</p>${s.map((x, i) => `<label class="cb" style="min-height:36px;font-weight:500"><input type="checkbox" data-gs="${g.id}|${i}" ${x.done ? 'checked' : ''}> ${esc(x.t)}</label>`).join('')}</section>`; }).join('') : `<div class="card">${empty('Nenhuma meta.', 'Divida um objetivo em etapas pequenas.')}</div>`}`,
    after(m) {
      bindCommon(m);
      m.addEventListener('click', async e => { const b = e.target.closest('[data-hd]'); if (b) { const [id, d] = b.dataset.hd.split('|'); await toggleHabit(byId(id), d); } });
      m.addEventListener('change', async e => { const c = e.target.closest('[data-gs]'); if (c) { const [id, i] = c.dataset.gs.split('|'); const g = byId(id); const steps = structuredClone(g.steps); steps[i].done = c.checked; await commit({ ...g, steps }); render(); } });
    }
  };
};

/* ---------- CAIXA DE ENTRADA ---------- */
VIEWS.entrada = () => {
  const U = S.ui;
  const l = all('inbox').filter(i => U.inboxArch ? i.status === 'arquivado' : i.status === 'pendente').sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const sug = i => { if (!i.text) return null; const p = P.parse(i.text, new Date(), S.settings.learn); if (p.intent === 'query' || p.intent === 'unknown') return null; const a = actionFromParse(p); const r = a.rec; const d = a.type === 'tx' ? `${r.kind} de ${r.amountCents != null ? money(r.amountCents) : 'valor ?'} · ${r.category || ''}` : a.type === 'event' ? `evento ${r.date ? fDay(r.date) : ''} ${r.start || ''}` : a.type === 'opp' ? `oportunidade${r.deadline ? ' · prazo ' + fDay(r.deadline) : ''}` : TYPE_LABEL[a.type].toLowerCase(); return { a, d }; };
  return {
    title: 'Caixa de entrada', actions: `<button class="ib" data-cap aria-label="Capturar">${ic('plus')}</button>`,
    html: `<div class="seg" style="margin-bottom:12px"><button class="${!U.inboxArch ? 'on' : ''}" data-ia="0">Pendentes</button><button class="${U.inboxArch ? 'on' : ''}" data-ia="1">Arquivados</button></div>
    ${l.length ? l.map(i => { const s = sug(i); return `<section class="card"><div class="row small muted" style="margin-bottom:6px"><span class="pill">${esc(i.origin || 'texto')}</span><span>${esc(new Date(i.createdAt).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' }))}</span>${(i.links || []).length ? `<span class="pill green">gerou ${i.links.length}</span>` : ''}</div>
      ${i.text ? `<div class="pre">${esc(i.text.length > 600 ? i.text.slice(0, 600) + '…' : i.text)}</div>` : ''}
      ${i.fileId ? `<div data-file="${i.fileId}" class="small muted">${ic('clip', 's')} ${esc(i.fileName || 'anexo')}</div>` : ''}
      ${safeUrl(i.url) ? `<a class="small" href="${esc(i.url)}" target="_blank" rel="noopener noreferrer">${esc(i.url.slice(0, 60))}</a>` : ''}
      ${s ? `<p class="small" style="margin:8px 0 0">Sugestão: <b>${esc(s.d)}</b></p>` : i.fileId && !i.text ? '<p class="tiny muted" style="margin:8px 0 0">Ligue a IA em Configurações para ler o texto de imagens e PDFs, ou digite as informações principais.</p>' : ''}
      <div class="btns">${aiReady() && (i.text || i.fileId) ? `<button class="btn sm p" data-conv="${i.id}">${i.fileId ? 'Ler com IA' : 'Interpretar com IA'}</button>` : s ? `<button class="btn sm p" data-conv="${i.id}" data-t="${s.a.type}">Usar sugestão</button>` : ''}<button class="btn sm" data-convpick="${i.id}">Transformar em…</button><button class="btn sm" data-arch="${i.id}">${i.status === 'arquivado' ? 'Desarquivar' : 'Arquivar'}</button><button class="btn sm d" data-del="${i.id}" aria-label="Excluir">${ic('trash', 's')}</button></div></section>`; }).join('') : `<div class="card">${empty(U.inboxArch ? 'Nada arquivado.' : 'Caixa vazia.', 'Capture primeiro, organize depois: textos, prints, PDFs e links caem aqui.')}</div>`}`,
    async after(m) {
      bindCommon(m);
      for (const el of $$('[data-file]', m)) { try { const f = S.files.get(el.dataset.file) || await DB.get('files', el.dataset.file); if (f && f.blob) { const u = URL.createObjectURL(f.blob); if (/^image\//.test(f.mime)) el.insertAdjacentHTML('beforeend', `<img class="thumb" src="${u}" alt="${esc(f.name)}">`); else el.insertAdjacentHTML('beforeend', ` · <a href="${u}" target="_blank" rel="noopener">abrir</a>`); } } catch (e) { } }
      m.addEventListener('click', async e => {
        const ia = e.target.closest('[data-ia]'); if (ia) { U.inboxArch = ia.dataset.ia === '1'; render(); return; }
        const ar = e.target.closest('[data-arch]'); if (ar) { const i = byId(ar.dataset.arch); const res = await commit({ ...i, status: i.status === 'arquivado' ? 'pendente' : 'arquivado' }); toast(i.status === 'arquivado' ? 'Desarquivado' : 'Arquivado', { undo: () => undoCommit(res) }); render(); return; }
        const dl = e.target.closest('[data-del]'); if (dl) { const i = byId(dl.dataset.del); const deleted = await removeRecs(i.id); toast('Excluído', { undo: () => undoCommit({ deleted }) }); render(); return; }
        const cv = e.target.closest('[data-conv]'); if (cv) { convertInbox(byId(cv.dataset.conv)); return; }
        const cp = e.target.closest('[data-convpick]'); if (cp) { convertInbox(byId(cp.dataset.convpick), true); }
      });
    }
  };
};
async function convertInbox(i, pick) {
  if (aiReady() && !pick && (i.text || i.fileId)) {
    toast(i.fileId ? 'Lendo o anexo com a IA…' : 'Interpretando com a IA…', { ms: 3000 });
    let files = [];
    if (i.fileId) { try { const f = S.files.get(i.fileId) || await DB.get('files', i.fileId); if (f && f.blob) files = [await aiPrepareFile(f.blob)]; } catch (e) { toast(e.message); } }
    const r = await aiInterpret(i.text || '', { withData: false, files });
    if (r.transcript && !(i.text || '').includes(r.transcript.slice(0, 40))) await commit({ ...byId(i.id), text: [i.text, r.transcript].filter(Boolean).join('\n\n') });
    if (r.fallback) toast(r.error || 'IA indisponível');
    if (!r.fallback && r.actions.length) {
      const sh = openSheet({ title: 'Transformar item', body: `<p class="tiny muted" style="margin-top:0">${esc(r.reply || 'Sugestões da IA — confira cada uma.')}</p>` });
      let left = r.actions.length;
      r.actions.forEach(a => { a.inboxId = i.id; a.text = byId(i.id).text; if (a.type === 'opp' && r.transcript) a.rec.evidence = r.transcript; if (a.type === 'opp' && i.url && !a.rec.url) a.rec.url = i.url; sh.el.querySelector('.body').appendChild(actionPanel(a, { onDone: res => { if (--left <= 0) setTimeout(() => { sh.close(); if (res && byId(i.id).status === 'pendente') toast('Pronto. Arquivar o item original?', { action: { label: 'Arquivar', fn: async () => { await commit({ ...byId(i.id), status: 'arquivado' }); render(); } } }); }, 500); } })); });
      return;
    }
  }
  const p = P.parse(i.text || i.fileName || '', new Date(), S.settings.learn, pick ? { force: 'task' } : {});
  const a = actionFromParse(p.intent === 'query' ? { intent: 'task', fields: { title: i.text }, text: i.text } : p, 'caixa de entrada');
  a.inboxId = i.id; a.text = i.text || '';
  if (pick) a.uncertain = ['escolha o tipo acima'];
  const sh = openSheet({ title: 'Transformar item', body: `<p class="tiny muted" style="margin-top:0">O item continua na caixa até você arquivar — dá para gerar vários registros a partir dele.</p>` });
  sh.el.querySelector('.body').appendChild(actionPanel(a, { onDone: res => { if (res) setTimeout(() => { sh.close(); if (i.status === 'pendente') toast('Pronto. Arquivar o item original?', { action: { label: 'Arquivar', fn: async () => { await commit({ ...byId(i.id), status: 'arquivado' }); render(); } } }); }, 500); } }));
}

/* ---------- BUSCA ---------- */
VIEWS.busca = () => {
  const Q = S.ui.search;
  const types = [['', 'Tudo'], ['event', 'Eventos'], ['task', 'Tarefas'], ['tx', 'Finanças'], ['opp', 'Oportunidades'], ['acad', 'Acadêmico'], ['note', 'Notas'], ['inbox', 'Caixa de entrada'], ['goal', 'Metas'], ['habit', 'Hábitos']];
  let res = [];
  if (Q.q || Q.type || Q.from || Q.to || Q.st) {
    const q = norm(Q.q);
    for (const r of S.recs.values()) {
      if (r.type === 'log' || r.type === 'settings' || r.type === 'account') continue;
      if (Q.type && r.type !== Q.type) continue;
      const d = r.date || r.due || r.deadline || (r.createdAt || '').slice(0, 10);
      if (Q.from && d < Q.from) continue; if (Q.to && d > Q.to) continue;
      if (Q.st === 'abertos' && /concluíd|arquivad|realizado|concluído/.test(r.status)) continue;
      if (Q.st === 'concluidos' && !/concluíd|arquivad|realizado|concluído/.test(r.status)) continue;
      if (q && !norm(Object.entries(r).filter(([k]) => !/^(id|createdAt|updatedAt|links|log|fileId)$/.test(k)).map(([, v]) => typeof v === 'object' ? JSON.stringify(v) : v).join(' ')).includes(q)) continue;
      res.push({ r, d });
    }
    res.sort((a, b) => b.d.localeCompare(a.d)); res = res.slice(0, 150);
  }
  return {
    title: 'Busca',
    html: `<form id="sf" class="f card"><input type="search" name="q" value="${esc(Q.q)}" placeholder="Texto, categoria, instituição…" aria-label="Buscar" autofocus>
      <div class="two"><label>Tipo<select name="type">${types.map(([v, l]) => `<option value="${v}" ${Q.type === v ? 'selected' : ''}>${l}</option>`).join('')}</select></label><label>Status<select name="st"><option value="">Qualquer</option><option value="abertos" ${Q.st === 'abertos' ? 'selected' : ''}>Em aberto</option><option value="concluidos" ${Q.st === 'concluidos' ? 'selected' : ''}>Concluídos/arquivados</option></select></label></div>
      <div class="two"><label>De<input type="date" name="from" value="${esc(Q.from)}"></label><label>Até<input type="date" name="to" value="${esc(Q.to)}"></label></div>
      <button class="btn p">Buscar</button></form>
      ${res.length ? `<p class="small muted">${res.length} resultado(s)</p><div class="card"><ul class="list">${res.map(({ r, d }) => `<li class="item"><div class="main" data-open="${r.id}"><div class="t">${esc(r.title || r.description || r.text || 'Sem título')}</div><div class="m"><span class="pill">${esc(TYPE_LABEL[r.type])}</span><span>${esc(fDay(d))}</span><span>${esc(r.status || '')}</span>${r.type === 'tx' ? `<span>${money(r.amountCents)}</span>` : ''}</div></div></li>`).join('')}</ul></div>` : Q.q || Q.type ? empty('Nada encontrado.') : ''}`,
    after(m) { bindCommon(m); $('#sf', m).onsubmit = e => { e.preventDefault(); const f = e.target; Object.assign(Q, { q: f.q.value, type: f.type.value, st: f.st.value, from: f.from.value, to: f.to.value }); render(); }; }
  };
};

/* ---------- REVISÃO SEMANAL ---------- */
VIEWS.revisao = () => {
  const td = today(); const a7 = ymd(addDays(new Date(), -6)); const n7 = ymd(addDays(new Date(), 7)); const n14 = ymd(addDays(new Date(), 14));
  const done = all('task').filter(t => t.status === 'concluída' && t.doneAt && t.doneAt.slice(0, 10) >= a7);
  const late = openTasks().filter(t => t.due && t.due < td);
  const sp = txs().filter(t => t.kind === 'despesa' && t.status === 'realizado' && t.date >= a7 && t.date <= td);
  const by = {}; sp.forEach(t => by[t.category] = (by[t.category] || 0) + t.amountCents);
  const opp = all('opp').filter(o => o.deadline && o.deadline >= td && o.deadline <= n14 && !/inscrita|aprovada|arquivada|aguardando/.test(o.status));
  const nx = occurrences(ymd(addDays(new Date(), 1)), n7).filter(o => o.kind === 'event');
  const ib = all('inbox').filter(i => i.status === 'pendente');
  return {
    title: 'Revisão semanal',
    html: `<p class="muted small" style="margin-top:0">${esc(fDay(a7))} a ${esc(fDay(td))} — e o que vem pela frente.</p>
    <div class="kpis"><div class="kpi"><div class="l">Tarefas concluídas</div><div class="v">${done.length}</div></div><div class="kpi"><div class="l">Atrasadas</div><div class="v" style="color:${late.length ? 'var(--red)' : 'inherit'}">${late.length}</div></div><div class="kpi"><div class="l">Gastos da semana</div><div class="v">${money(sp.reduce((s, t) => s + t.amountCents, 0))}</div></div><div class="kpi"><div class="l">Caixa de entrada</div><div class="v">${ib.length}</div></div></div>
    <div class="grid2">
    <section class="card"><h2>Pendências para decidir</h2>${late.length ? `<ul class="list">${late.map(taskItem).join('')}</ul><p class="tiny muted">Conclua, adie (relógio) ou edite o prazo.</p>` : empty('Nada atrasado.')}</section>
    <section class="card"><h2>Despesas por categoria</h2>${Object.keys(by).length ? `<table class="t">${Object.entries(by).sort((x, y) => y[1] - x[1]).map(([k, v]) => `<tr><td>${esc(k)}</td><td class="r">${money(v)}</td></tr>`).join('')}</table>` : empty('Sem despesas lançadas.')}</section>
    <section class="card"><h2>Oportunidades (14 dias)</h2>${opp.length ? `<ul class="list">${opp.map(o => `<li class="item"><span class="time">${esc(fmt(o.deadline, { day: '2-digit', month: '2-digit' }))}</span><div class="main" data-open="${o.id}"><div class="t">${esc(o.title)}</div><div class="m"><span>${esc(o.status)}</span></div></div></li>`).join('')}</ul>` : empty('Nenhum prazo próximo.')}</section>
    <section class="card"><h2>Próximos 7 dias</h2>${nx.length ? `<ul class="list">${nx.slice(0, 10).map(o => `<li class="item"><span class="time">${esc(fmt(o.date, { weekday: 'short' }).replace('.', ''))}</span><div class="main" data-open="${o.rec.id}"><div class="t">${esc(o.rec.title)}</div><div class="m"><span>${o.start || 'dia inteiro'}</span></div></div></li>`).join('')}</ul>` : empty('Semana livre.')}</section>
    </div>
    ${aiReady() ? `<section class="card"><h2>Análise da IA</h2><div id="aiw" class="small pre">${S._aiw ? mdLite(S._aiw) : '<span class="muted">A IA lê sua semana e sugere ajustes para a próxima.</span>'}</div><div class="btns"><button class="btn" data-aiw>${S._aiw ? 'Gerar de novo' : 'Analisar minha semana'}</button></div></section>` : ''}
    <section class="card"><h2>Reflexão</h2><form id="rf"><textarea name="t" placeholder="O que funcionou? O que ajustar na próxima semana?"></textarea><div class="btns"><button class="btn p">Salvar como nota</button></div></form></section>`,
    after(m) { bindCommon(m);
      const bw = $('[data-aiw]', m); if (bw) bw.onclick = async () => { bw.disabled = true; bw.textContent = 'Analisando…'; try { S._aiw = await aiWeeklyReview(); } catch (e) { toast(e.message); } render(); };
      $('#rf', m).onsubmit = async e => { e.preventDefault(); const t = e.target.t.value.trim(); if (!t) return; const res = await commit({ type: 'note', title: `Revisão semanal · ${fDay(td)}`, body: t, tags: ['revisão semanal'] }); toast('Reflexão salva em Notas', { undo: () => undoCommit(res) }); e.target.reset(); }; }
  };
};

/* ---------- MODO FOCO ---------- */
VIEWS.foco = () => {
  const q = openTasks().sort((a, b) => taskScore(b) - taskScore(a));
  if (!q.length) return { title: 'Modo foco', html: `<div class="focus"><div><h2>Nada pendente</h2><p class="muted">Aproveite o respiro.</p><a class="btn" href="#hoje">Voltar</a></div></div>` };
  const i = S.ui.focusIdx % q.length; const t = q[i];
  const tm = S.focusTimer;
  return {
    title: 'Modo foco',
    html: `<div class="focus"><div style="max-width:560px;width:100%"><div class="muted small">${i + 1} de ${q.length}${t.due ? ' · ' + esc(relDay(t.due)) : ''}${t.project ? ' · ' + esc(t.project) : ''}</div><h2>${esc(t.title)}</h2>${t.description ? `<p class="muted pre">${esc(t.description)}</p>` : ''}
      ${(t.subtasks || []).length ? `<div style="text-align:left;margin:0 auto 10px;max-width:420px">${t.subtasks.map((s, k) => `<label class="cb"><input type="checkbox" data-sub="${k}" ${s.done ? 'checked' : ''}> ${esc(s.t)}</label>`).join('')}</div>` : ''}
      <div class="timer" id="ft">${tm ? '' : (t.duration ? t.duration + ':00' : '25:00')}</div>
      <div class="btns" style="justify-content:center"><button class="btn" data-timer>${tm ? 'Parar' : 'Iniciar'} cronômetro</button></div>
      <div class="btns" style="justify-content:center"><button class="btn p" data-done>${ic('check', 's')} Concluir</button><button class="btn" data-skip>Pular</button><button class="btn" data-tomorrow>Amanhã</button></div></div></div>`,
    after(m) {
      const tick = () => { const el = $('#ft'); if (!el || !S.focusTimer) return; const left = Math.max(0, S.focusTimer.end - Date.now()); el.textContent = `${pad(Math.floor(left / 60000))}:${pad(Math.floor(left / 1000) % 60)}`; if (!left) { clearInterval(S.focusTimer.iv); S.focusTimer = null; notify('Tempo de foco encerrado', t.title); } };
      if (tm) tick();
      m.addEventListener('click', async e => {
        if (e.target.closest('[data-timer]')) { if (S.focusTimer) { clearInterval(S.focusTimer.iv); S.focusTimer = null; } else { S.focusTimer = { end: Date.now() + (t.duration || 25) * 60000, iv: setInterval(tick, 1000) }; } render(); }
        if (e.target.closest('[data-done]')) { await toggleTask(t); }
        if (e.target.closest('[data-skip]')) { S.ui.focusIdx++; render(); }
        if (e.target.closest('[data-tomorrow]')) { const res = await commit({ ...t, due: ymd(addDays(new Date(), 1)) }); toast('Adiada para amanhã', { undo: () => undoCommit(res) }); render(); }
      });
      m.addEventListener('change', async e => { const c = e.target.closest('[data-sub]'); if (c) { const st = structuredClone(t.subtasks); st[c.dataset.sub].done = c.checked; await commit({ ...t, subtasks: st }); } });
    }
  };
};

/* ---------- CONFIGURAÇÕES, BACKUP, HISTÓRICO ---------- */
const HOME_LABEL = { agenda: 'Agenda de hoje', prioridades: 'Três prioridades', atrasadas: 'Pendências vencidas', prazos: 'Próximos prazos', financas: 'Resumo financeiro', habitos: 'Hábitos', entrada: 'Caixa de entrada', leituras: 'Leitura da semana' };
VIEWS.config = () => {
  const st = S.settings;
  const counts = {}; for (const r of S.recs.values()) if (r.type !== 'log') counts[r.type] = (counts[r.type] || 0) + 1;
  const notif = 'Notification' in window ? Notification.permission : 'indisponível';
  return {
    title: 'Configurações',
    html: `<section class="card" id="theme"><h2>Aparência</h2><div class="seg" role="radiogroup" aria-label="Tema">${[['light', 'Claro'], ['dark', 'Escuro'], ['auto', 'Automático']].map(([v, l]) => `<button type="button" role="radio" aria-checked="${st.theme === v}" class="${st.theme === v ? 'on' : ''}" data-theme="${v}">${l}</button>`).join('')}</div><p class="tiny muted" style="margin:8px 0 0">Versão instalada: <b>${esc(APP_VERSION)}</b>. Muda na hora. “Automático” acompanha o modo claro/escuro do iPhone. Também dá para trocar pelo botão de lua/sol na tela Hoje.</p></section>${aiSettingsHtml()}${gSettingsHtml()}<form id="cf" class="f">
    <section class="card f"><h2>Perfil e aparência</h2><label>Nome<input type="text" name="name" value="${esc(st.name)}"></label>
      <div class="two"><label>Semana começa<select name="weekStart"><option value="0" ${st.weekStart == 0 ? 'selected' : ''}>Domingo</option><option value="1" ${st.weekStart == 1 ? 'selected' : ''}>Segunda</option></select></label><div></div></div>
      <div class="two"><label>Grade da agenda: início<select name="dayStart">${Array.from({ length: 13 }, (_, h) => `<option ${st.dayStart == h ? 'selected' : ''} value="${h}">${h}h</option>`).join('')}</select></label><label>fim<select name="dayEnd">${Array.from({ length: 12 }, (_, i) => i + 13).map(h => `<option ${st.dayEnd == h ? 'selected' : ''} value="${h}">${h}h</option>`).join('')}</select></label></div>
      <p class="tiny muted" style="margin:0">Fuso horário: ${esc(TZ)}</p></section>
    <section class="card"><h2>Tela inicial</h2>${st.home.map((h, i) => `<div class="drag"><label class="cb sp"><input type="checkbox" data-home="${h.id}" ${h.on ? 'checked' : ''}> ${esc(HOME_LABEL[h.id] || h.id)}</label><button type="button" class="ib" data-up="${i}" aria-label="Subir" ${i ? '' : 'disabled'}>${ic('left', 's').replace('viewBox', 'style="transform:rotate(90deg)" viewBox')}</button><button type="button" class="ib" data-down="${i}" aria-label="Descer" ${i < st.home.length - 1 ? '' : 'disabled'}>${ic('right', 's').replace('viewBox', 'style="transform:rotate(90deg)" viewBox')}</button></div>`).join('')}</section>
    <section class="card f"><h2>Assistente e lembretes</h2>
      <label class="cb"><input type="checkbox" name="autoSimple" ${st.autoSimple ? 'checked' : ''}> Salvar direto ações simples e sem dúvidas (tarefa, nota, gasto) — sempre com “Desfazer”</label>
      <label>Lembrete padrão quando você pedir “me avisa” sem dizer quando<select name="defaultReminder">${[[10, '10 min'], [30, '30 min'], [60, '1 h'], [1440, '1 dia']].map(([v, l]) => `<option value="${v}" ${st.defaultReminder == v ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
      <label class="cb"><input type="checkbox" name="inAppAlerts" ${st.inAppAlerts ? 'checked' : ''}> Avisos dentro do app (funcionam com o app aberto)</label>
      <label class="cb"><input type="checkbox" name="quietOn" ${st.quiet.on ? 'checked' : ''}> Horário silencioso</label>
      <div class="two"><label>De<input type="time" name="quietFrom" value="${esc(st.quiet.from)}"></label><label>Até<input type="time" name="quietTo" value="${esc(st.quiet.to)}"></label></div>
      <div><button type="button" class="btn sm" data-notif ${notif === 'indisponível' ? 'disabled' : ''}>Permitir notificações (${esc(notif)})</button></div>
      <p class="tiny muted" style="margin:0">No iPhone, notificações com o app fechado exigem app instalado na Tela de Início e um servidor de push — ainda não ativado. Para alarmes confiáveis, use “Abrir no Google Agenda” ou exporte .ics em cada evento.</p></section>
    <section class="card f"><h2>Categorias</h2>
      <label>Despesas <span class="hint">separe por vírgula</span><textarea name="expCats" style="min-height:70px">${esc(st.expCats.join(', '))}</textarea></label>
      <label>Receitas<textarea name="incCats" style="min-height:50px">${esc(st.incCats.join(', '))}</textarea></label>
      <div class="small" style="font-weight:600;color:var(--ink2)">Agenda</div>${st.evCats.map((c, i) => `<div class="row"><span class="dot" style="background:${EV_COLORS[c.color % 7]}"></span><input type="text" data-ecn="${i}" value="${esc(c.name)}" aria-label="Nome da categoria"><select data-ecc="${i}" aria-label="Cor" style="width:110px">${EV_COLORS.map((_, k) => `<option value="${k}" ${c.color == k ? 'selected' : ''}>Cor ${k + 1}</option>`).join('')}</select></div>`).join('')}
      <button type="button" class="btn sm" data-addcat>+ Categoria da agenda</button>
      <p class="tiny muted" style="margin:0">${Object.keys(st.learn).length} palavras aprendidas com suas correções. <button type="button" class="btn sm ghost" data-forget>Esquecer</button></p></section>
    <div class="btns" style="margin:0 0 16px"><button class="btn p">Salvar configurações</button></div></form>
    <section class="card"><h2>Backup e dados</h2>
      <p class="small" style="margin:0 0 6px">Último backup: <b>${st.lastBackup ? esc(new Date(st.lastBackup).toLocaleString('pt-BR')) : 'nunca'}</b> · ${Object.entries(counts).filter(([k]) => TYPE_LABEL[k]).map(([k, v]) => `${v} ${esc(TYPE_LABEL[k].toLowerCase())}`).join(', ') || 'nenhum registro'}</p>
      <label class="cb small"><input type="checkbox" id="bkfiles"> Incluir anexos (arquivo maior)</label>
      <div class="btns"><button class="btn p" data-exp>Exportar backup (.json)</button><button class="btn" data-copy>${ic('copy', 's')} Copiar backup</button><label class="btn">Importar backup<input type="file" accept="application/json,.json" id="imp" hidden></label></div>
      <div class="btns"><button class="btn sm" data-csvt>CSV tarefas</button><button class="btn sm" data-csve>CSV agenda</button><button class="btn sm" data-csvo>CSV oportunidades</button><button class="btn sm" data-ics>Agenda .ics</button></div>
      <p class="tiny muted">O iOS pode apagar dados de sites pouco usados, e limpar o histórico do Safari apaga tudo. Exporte com frequência e guarde em Arquivos/iCloud. Teste a restauração antes de confiar.</p>
      <p class="small" id="stor"></p><button class="btn sm" data-persist>Pedir armazenamento persistente</button></section>
    <section class="card menu"><a href="#historico">${ic('repeat')} Histórico de alterações</a></section>
    <section class="card"><h2>Zona de perigo</h2><button class="btn d" data-wipe>Apagar todos os dados deste aparelho</button></section>
    <p class="tiny muted" style="text-align:center">Minha Vida · versão ${esc(APP_VERSION)} · processamento local, sem envio de dados</p>`,
    async after(m) {
      gBindSettings(m); aiBindSettings(m);
      const f = $('#cf', m);
      f.onsubmit = async e => {
        e.preventDefault();
        Object.assign(st, { name: f.name.value.trim(), weekStart: +f.weekStart.value, dayStart: +f.dayStart.value, dayEnd: +f.dayEnd.value, autoSimple: f.autoSimple.checked, defaultReminder: +f.defaultReminder.value, inAppAlerts: f.inAppAlerts.checked, quiet: { on: f.quietOn.checked, from: f.quietFrom.value || '22:00', to: f.quietTo.value || '07:00' } });
        st.expCats = [...new Set(f.expCats.value.split(',').map(x => x.trim()).filter(Boolean))]; if (!st.expCats.includes('Outros')) st.expCats.push('Outros');
        st.incCats = [...new Set(f.incCats.value.split(',').map(x => x.trim()).filter(Boolean))]; if (!st.incCats.includes('Outros')) st.incCats.push('Outros');
        const ren = {}; st.evCats = st.evCats.map((c, i) => { const n = $(`[data-ecn="${i}"]`, m).value.trim() || c.name; if (n !== c.name) ren[c.name] = n; return { name: n, color: +$(`[data-ecc="${i}"]`, m).value }; });
        $$('[data-home]', m).forEach(c => { st.home.find(h => h.id === c.dataset.home).on = c.checked; });
        try { await saveSettings(); const evs = all('event').filter(e => ren[e.category]); if (evs.length) await commit(evs.map(e => ({ ...e, category: ren[e.category] }))); applyTheme(); toast('Configurações salvas'); render(); } catch (err) { toast('Não foi salvo: ' + err.message); }
      };
      m.addEventListener('click', async e => {
        const up = e.target.closest('[data-up]'), dn = e.target.closest('[data-down]');
        if (up || dn) { const i = +(up || dn).dataset[up ? 'up' : 'down']; const j = up ? i - 1 : i + 1; [st.home[i], st.home[j]] = [st.home[j], st.home[i]]; await saveSettings(); render(); return; }
        const th = e.target.closest('[data-theme]'); if (th) { await setTheme(th.dataset.theme); return; }
        if (e.target.closest('[data-addcat]')) { st.evCats.push({ name: 'Nova categoria', color: st.evCats.length % 7 }); await saveSettings(); render(); return; }
        if (e.target.closest('[data-forget]')) { st.learn = {}; await saveSettings(); toast('Aprendizado apagado'); render(); return; }
        if (e.target.closest('[data-notif]')) { try { const p = await Notification.requestPermission(); toast('Permissão: ' + p); render(); } catch (err) { toast('Não suportado aqui'); } return; }
        if (e.target.closest('[data-exp]')) { await exportBackup($('#bkfiles').checked); return; }
        if (e.target.closest('[data-copy]')) { try { await navigator.clipboard.writeText(JSON.stringify(await buildBackup(false))); toast('Backup copiado — cole numa nota ou arquivo'); } catch (err) { toast('Não foi possível copiar'); } return; }
        if (e.target.closest('[data-csvt]')) downloadFile(`tarefas-${today()}.csv`, csv(all('task'), [['titulo', 'title'], ['prazo', 'due'], ['horario', 'dueTime'], ['prioridade', 'priority'], ['projeto', 'project'], ['status', 'status'], ['etiquetas', t => (t.tags || []).join(', ')], ['descricao', 'description']]), 'text/csv');
        if (e.target.closest('[data-csve]')) downloadFile(`agenda-${today()}.csv`, csv(all('event'), [['titulo', 'title'], ['data', 'date'], ['inicio', 'start'], ['fim', 'end'], ['dia_inteiro', e2 => e2.allDay ? 'sim' : 'não'], ['categoria', 'category'], ['local', 'location'], ['repeticao', 'recurrence']]), 'text/csv');
        if (e.target.closest('[data-csvo]')) downloadFile(`oportunidades-${today()}.csv`, csv(all('opp'), [['titulo', 'title'], ['instituicao', 'institution'], ['prazo', 'deadline'], ['status', 'status'], ['link', 'url']]), 'text/csv');
        if (e.target.closest('[data-ics]')) downloadFile(`minha-vida-agenda.ics`, toICS(all('event')), 'text/calendar');
        if (e.target.closest('[data-persist]')) { requestPersist(true); return; }
        if (e.target.closest('[data-wipe]')) wipeAll();
      });
      $('#imp', m).onchange = e => { const fl = e.target.files[0]; if (fl) importBackup(fl); e.target.value = ''; };
      try { if (navigator.storage && navigator.storage.estimate) { const est = await navigator.storage.estimate(); const per = navigator.storage.persisted ? await navigator.storage.persisted() : false; $('#stor', m).textContent = `Uso: ${(est.usage / 1048576).toFixed(1)} MB${est.quota ? ` de ~${Math.round(est.quota / 1048576)} MB` : ''} · armazenamento ${per ? 'persistente' : 'não persistente (pode ser limpo pelo sistema)'}`; } } catch (e) { }
    }
  };
};
async function requestPersist(verbose) { try { if (navigator.storage && navigator.storage.persist) { const ok = await navigator.storage.persist(); if (verbose) { toast(ok ? 'Armazenamento persistente concedido' : 'O navegador não concedeu — mantenha backups'); render(); } } else if (verbose) toast('Recurso não suportado neste navegador'); } catch (e) { } }
const BACKUP_FORMAT = 'minhavida-backup';
async function buildBackup(withFiles) {
  const records = [...S.recs.values()].filter(r => r.type !== 'log' && !r.ro);
  const settings = structuredClone(S.settings); if (settings.gcal) Object.assign(settings.gcal, { token: '', exp: 0 }); if (settings.ai) settings.ai.key = '';
  const out = { format: BACKUP_FORMAT, version: 1, app: APP_VERSION, exportedAt: new Date().toISOString(), tz: TZ, settings, records };
  if (withFiles) { const fs = await DB.all('files').catch(() => []); out.files = await Promise.all(fs.map(f => new Promise(res => { const r = new FileReader(); r.onload = () => res({ id: f.id, name: f.name, mime: f.mime, size: f.size, data: r.result }); r.onerror = () => res(null); r.readAsDataURL(f.blob); }))).then(a => a.filter(Boolean)); }
  return out;
}
async function exportBackup(withFiles) {
  const b = await buildBackup(withFiles);
  downloadFile(`minha-vida-backup-${today()}.json`, JSON.stringify(b, null, 1), 'application/json');
  S.settings.lastBackup = new Date().toISOString(); await saveSettings().catch(() => { });
}
async function importBackup(file) {
  let data;
  try { data = JSON.parse(await file.text()); } catch (e) { toast('Arquivo inválido: não é JSON'); return; }
  if (!data || data.format !== BACKUP_FORMAT || !Array.isArray(data.records)) { toast('Este arquivo não é um backup do Minha Vida'); return; }
  if (data.version > 1) { toast('Backup de uma versão mais nova do app'); return; }
  const ok = [], bad = [];
  for (const r of data.records) { if (r && typeof r.id === 'string' && TYPE_LABEL[r.type]) ok.push(r); else bad.push(r); }
  let nw = 0, newer = 0, same = 0, older = 0;
  for (const r of ok) { const cur = S.recs.get(r.id); if (!cur) nw++; else if ((r.updatedAt || '') > (cur.updatedAt || '')) newer++; else if (r.updatedAt === cur.updatedAt) same++; else older++; }
  const fresh = ![...S.recs.values()].some(r => TYPE_LABEL[r.type]) || !S.settings.onboarded;
  const byType = {}; ok.forEach(r => byType[r.type] = (byType[r.type] || 0) + 1);
  const sh = openSheet({ title: 'Importar backup', body: `<p class="small" style="margin-top:0">Backup de ${esc(new Date(data.exportedAt).toLocaleString('pt-BR'))}.</p><table class="t">${Object.entries(byType).map(([k, v]) => `<tr><td>${esc(TYPE_LABEL[k])}</td><td class="r">${v}</td></tr>`).join('')}</table>
    <ul class="small"><li><b>${nw}</b> novos</li><li><b>${newer}</b> mais recentes que os daqui (serão atualizados)</li><li><b>${same + older}</b> iguais ou mais antigos (ignorados — sem duplicar)</li>${bad.length ? `<li>${bad.length} inválidos (ignorados)</li>` : ''}${data.files ? `<li>${data.files.length} anexos</li>` : ''}</ul>
    <label class="cb small"><input type="checkbox" id="impset" ${fresh ? 'checked' : ''}> ${fresh ? 'Trazer também as configurações (nome, tema, categorias, IA)' : 'Substituir também as configurações'}</label>`, footer: '<button class="btn" data-close>Cancelar</button><button class="btn p" data-ok>Importar</button>' });
  sh.el.querySelector('[data-ok]').onclick = async () => {
    try {
      const put = ok.filter(r => { const cur = S.recs.get(r.id); return !cur || (r.updatedAt || '') > (cur.updatedAt || ''); });
      if (!S.memoryOnly && put.length) await DB.put('records', put);
      put.forEach(r => S.recs.set(r.id, r));
      if (data.files && !S.memoryOnly) for (const f of data.files) { try { const blob = await (await fetch(f.data)).blob(); await DB.put('files', { id: f.id, name: f.name, mime: f.mime, size: f.size, blob }); } catch (e) { } }
      let needKey = false;
      if ($('#impset', sh.el).checked && data.settings) {
        const keep = { ai: S.settings.ai, gcal: S.settings.gcal, leituras: S.settings.leituras };
        S.settings = Object.assign(structuredClone(DEFAULTS), data.settings, { id: 'settings', type: 'settings', onboarded: true });
        // o backup não leva a chave da IA nem o acesso ao Google: mantém os deste aparelho, se houver
        if (S.settings.ai && keep.ai && keep.ai.key) S.settings.ai.key = keep.ai.key;
        if (S.settings.gcal && keep.gcal && keep.gcal.token) Object.assign(S.settings.gcal, { token: keep.gcal.token, exp: keep.gcal.exp });
        if (!data.settings.leituras && keep.leituras) S.settings.leituras = keep.leituras;
        needKey = !!(S.settings.ai && S.settings.ai.on && !S.settings.ai.key);
        await saveSettings(); applyTheme();
      } else if (!S.settings.onboarded && put.length) { S.settings.onboarded = true; if (!S.settings.name && data.settings && data.settings.name) S.settings.name = data.settings.name; await saveSettings(); }
      sh.close();
      toast(`Importação concluída: ${put.length} registro(s) gravados.${needKey ? ' Cole de novo a chave da IA em Configurações (o backup não guarda a chave).' : ''}`, needKey ? { ms: 12000, action: { label: 'Abrir', fn: () => go('config') } } : {});
      render();
    } catch (e) { toast('Falha na importação: ' + e.message); }
  };
}
async function wipeAll() {
  const sh = openSheet({ title: 'Apagar tudo', body: `<p style="margin-top:0">Isto remove todos os registros, anexos e configurações deste aparelho. Não dá para desfazer.</p><p class="small">Digite <b>APAGAR</b> para confirmar.</p><input type="text" id="wp" autocomplete="off" autocapitalize="characters">`, footer: '<button class="btn" data-close>Cancelar</button><button class="btn d" data-ok>Apagar tudo</button>' });
  sh.el.querySelector('[data-ok]').onclick = async () => { if ($('#wp', sh.el).value.trim().toUpperCase() !== 'APAGAR') { toast('Digite APAGAR'); return; } try { if (DB.ok) await DB.clear(); S.recs.clear(); S.settings = structuredClone(DEFAULTS); sh.close(); applyTheme(); toast('Dados apagados'); go('hoje'); } catch (e) { toast('Falhou: ' + e.message); } };
}
VIEWS.historico = () => {
  const logs = all('log').sort((a, b) => b.at.localeCompare(a.at)).slice(0, 120);
  return {
    title: 'Histórico',
    html: `<p class="small muted" style="margin-top:0">Últimas alterações neste aparelho. Dá para restaurar a versão anterior de um registro alterado ou excluído.</p><div class="card">${logs.length ? `<ul class="list">${logs.map(l => `<li class="item"><div class="main"><div class="t">${esc(cap(l.action))} ${esc((TYPE_LABEL[l.rtype] || l.rtype).toLowerCase())}: ${esc(l.title || '')}</div><div class="m"><span>${esc(new Date(l.at).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' }))}</span></div></div>${l.before ? `<button class="btn sm" data-rest="${l.id}">Restaurar anterior</button>` : ''}</li>`).join('')}</ul>` : empty('Sem alterações registradas.')}</div>`,
    after(m) { m.addEventListener('click', async e => { const b = e.target.closest('[data-rest]'); if (!b) return; const l = byId(b.dataset.rest); if (!await confirmDlg(`Restaurar “${l.title}” como estava antes desta alteração?`)) return; const res = await commit(structuredClone(l.before)); toast('Versão restaurada', { undo: () => undoCommit(res) }); render(); }); }
  };
};

/* ---------- avisos com o app aberto ---------- */
function inQuiet() { const q = S.settings.quiet; if (!q.on) return false; const n = new Date(); const m = n.getHours() * 60 + n.getMinutes(); const a = toMin(q.from), b = toMin(q.to); return a < b ? m >= a && m < b : m >= a || m < b; }
function notify(title, body) {
  if (inQuiet()) return;
  try { if ('Notification' in window && Notification.permission === 'granted' && S.swReg && S.swReg.showNotification) { S.swReg.showNotification(title, { body, icon: 'icons/icon-192.png', tag: title }); return; } } catch (e) { }
  toast(`${title} — ${body}`, { ms: 12000 });
}
function checkAlerts() {
  if (!S.settings || !S.settings.inAppAlerts) return;
  const now = Date.now(); const td = today(); const tm = ymd(addDays(new Date(), 2));
  const fired = new Set(S.settings.fired || []); let changed = false;
  for (const o of occurrences(td, tm)) {
    if (o.kind === 'event' && o.start) {
      const st = parseYmd(o.date); const [h, mi] = o.start.split(':').map(Number); st.setHours(h, mi);
      for (const r of (o.rec.reminders || [])) { const at = st.getTime() - r * 60000; const key = o.key + '#' + r; if (now >= at && now - at < 15 * 60000 && !fired.has(key)) { fired.add(key); changed = true; notify(o.rec.title, `${r >= 1440 ? fDay(o.date) + ' ' : 'Hoje '}às ${o.start}`); } }
    }
    if (o.kind === 'task' && o.start && o.rec.status !== 'concluída') { const st = parseYmd(o.date); const [h, mi] = o.start.split(':').map(Number); st.setHours(h, mi); const key = o.key + '#t'; if (now >= st && now - st < 15 * 60000 && !fired.has(key)) { fired.add(key); changed = true; notify('Tarefa: ' + o.rec.title, 'Agora'); } }
  }
  if (changed) { S.settings.fired = [...fired].slice(-300); saveSettings().catch(() => { }); }
}

/* ---------- tema, service worker, início ---------- */
async function setTheme(t) { S.settings.theme = t; applyTheme(); await saveSettings().catch(() => { }); toast(t === 'auto' ? 'Tema automático (segue o iPhone)' : t === 'dark' ? 'Modo escuro' : 'Modo claro'); render(); }
document.addEventListener('click', e => { if (e.target.closest('[data-themeflip]')) setTheme(document.documentElement.dataset.mode === 'dark' ? 'light' : 'dark'); });
function applyTheme() { const t = S.settings.theme; const dark = t === 'dark' || (t === 'auto' && matchMedia('(prefers-color-scheme: dark)').matches); document.documentElement.dataset.mode = dark ? 'dark' : 'light'; $('meta[name=theme-color]').setAttribute('content', dark ? '#1a1310' : '#f3ebdf'); }
async function registerSW() {
  if (!('serviceWorker' in navigator) || location.protocol === 'file:') return;
  try {
    const reg = await navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }); S.swReg = reg;
    reg.update().catch(() => { });
    document.addEventListener('visibilitychange', () => { if (!document.hidden) reg.update().catch(() => { }); });
    const offer = w => { const b = $('#upd'); b.innerHTML = `<div class="ok row"><span class="sp">Nova versão disponível.</span><button class="btn sm p">Atualizar</button></div>`; b.querySelector('button').onclick = () => { w.postMessage('skip'); }; };
    if (reg.waiting && navigator.serviceWorker.controller) offer(reg.waiting);
    reg.addEventListener('updatefound', () => { const w = reg.installing; w && w.addEventListener('statechange', () => { if (w.state === 'installed' && navigator.serviceWorker.controller) offer(w); }); });
    // versão nova assumiu: recarrega sozinho se o app acabou de abrir; senão, oferece o botão (para não perder algo sendo digitado)
    let rl = false; navigator.serviceWorker.addEventListener('controllerchange', () => { if (rl) return; if (performance.now() < 15000 && !sheets.length) { rl = true; location.reload(); } else { const b = $('#upd'); b.innerHTML = '<div class="ok row"><span class="sp">Nova versão instalada.</span><button class="btn sm p">Recarregar</button></div>'; b.querySelector('button').onclick = () => { rl = true; location.reload(); }; } });
  } catch (e) { /* ambiente sem service worker (ex.: prévia) — o app funciona online */ }
}
function onlineState() { const b = $('#net'); b.innerHTML = navigator.onLine ? '' : '<div class="warn">Sem conexão — tudo continua funcionando e fica salvo neste aparelho.</div>'; }
async function init() {
  await loadAll();
  applyTheme(); matchMedia('(prefers-color-scheme: dark)').addEventListener('change', applyTheme);
  document.addEventListener('click', e => { if (e.target.closest('[data-cap]')) { e.preventDefault(); openCapture(); } });
  // botões do topo (fora da área da tela): + novo registro e atalhos
  $('#top').addEventListener('click', e => {
    const nw = e.target.closest('[data-new]'); if (nw) { newRec(nw.dataset.new, nw.dataset.pre ? JSON.parse(nw.dataset.pre) : {}); return; }
    const gl = e.target.closest('[data-go]'); if (gl) go(gl.dataset.go);
  });
  addEventListener('hashchange', route);
  addEventListener('scroll', () => $('#top').classList.toggle('sc', scrollY > 4), { passive: true });
  addEventListener('online', onlineState); addEventListener('offline', onlineState); onlineState();
  const fromGoogle = await gHandleRedirect();
  if (fromGoogle && !location.hash) location.hash = 'config';
  route();
  registerSW();
  const autoSync = () => { const g = S.settings.gcal; if (g && g.connected && gTokenOk() && navigator.onLine && (!g.lastSync || Date.now() - new Date(g.lastSync) > 5 * 60000 || gPendingCount())) gSync({}); };
  if (!fromGoogle) setTimeout(autoSync, 1200);
  addEventListener('online', () => { if (S.settings.gcal && S.settings.gcal.connected) gSchedule(); });
  checkAlerts(); setInterval(checkAlerts, 30000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) { checkAlerts(); autoSync(); if (/hoje|agenda/.test(S.view)) render(); } });
}
init();
