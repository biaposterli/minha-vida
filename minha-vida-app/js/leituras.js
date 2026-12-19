/* Minha Vida — Leituras.
   Lista semanal curada (leituras/lista.json, atualizada pelo repositório), leitor estilo Kindle com o texto
   completo vindo da Europe PMC (só artigos de acesso aberto), tradução pela IA e glossário de palavras.
   O texto dos artigos e as traduções ficam no cache do navegador (não entram no backup);
   progresso e glossário ficam nas configurações (entram no backup). */
'use strict';
const LT = { API: 'https://www.ebi.ac.uk/europepmc/webservices/rest', CACHE: 'mv-leituras-v1', list: null, listErr: '', loading: false, art: null, artErr: '', tr: {}, trOn: false, trQ: new Set(), trBusy: false, trFail: 0, obs: null, tap: false };

ICONS.book = '<path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v15H6.5A2.5 2.5 0 0 0 4 20.5z"/><path d="M4 20.5A2.5 2.5 0 0 0 6.5 23H20v-5"/><path d="M8 7h8M8 11h6"/>';
ICONS.globe = '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.5 2.7 3.8 5.7 3.8 9s-1.3 6.3-3.8 9c-2.5-2.7-3.8-5.7-3.8-9S9.5 5.7 12 3z"/>';
ICONS.font = '<path d="M4 19l5-14h1l5 14M6 14h7"/><path d="M16 19l2.5-7h.5l2.5 7M17 17h4"/>';
ICONS.hand = '<path d="M8 13V5.5a1.5 1.5 0 0 1 3 0V12"/><path d="M11 11.5V4a1.5 1.5 0 0 1 3 0v7.5M14 11V5.5a1.5 1.5 0 0 1 3 0V13"/><path d="M17 10.5a1.5 1.5 0 0 1 3 0V15a7 7 0 0 1-7 7h-1a7 7 0 0 1-5.6-2.8L3.2 15.8a1.6 1.6 0 0 1 2.4-2.1L8 16"/>';
ICONS.sound = '<path d="M4 9h4l5-4v14l-5-4H4z"/><path d="M16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12"/>';
MORE.splice(Math.max(0, MORE.findIndex(m => m[0] === 'academico') + 1), 0, ['leituras', 'Leituras', 'book']);
Object.assign(PARENT, { leituras: 'mais', ler: 'leituras' });
S.ui.lt = { tab: 'semana', q: '' };

const lst = () => {
  const s = S.settings; if (!s.leituras) s.leituras = {};
  const l = s.leituras;
  if (!l.prog) l.prog = {}; if (!l.gloss) l.gloss = []; if (!l.mine) l.mine = [];
  if (!l.font) l.font = 19; if (!l.family) l.family = 'serif';
  return l;
};
const ltSave = () => saveSettings().catch(() => { });
const ltId = s => { const m = String(s || '').match(/PMC\d+/i); return m ? m[0].toUpperCase() : ''; };

/* ---------- cache (Cache API: separado do backup) ---------- */
async function ltCacheGet(key) { try { const c = await caches.open(LT.CACHE); const r = await c.match('/lt/' + key); return r ? await r.text() : null; } catch (e) { return null; } }
async function ltCachePut(key, text) { try { const c = await caches.open(LT.CACHE); await c.put('/lt/' + key, new Response(text, { headers: { 'Content-Type': 'text/plain; charset=utf-8' } })); } catch (e) { } }

/* ---------- lista da semana ---------- */
async function ltLoadList(force) {
  if (LT.loading || (LT.list && !force)) return LT.list;
  LT.loading = true;
  try {
    const r = await fetch('leituras/lista.json', { cache: 'no-cache' });
    if (!r.ok) throw new Error('Lista ainda não publicada.');
    const d = await r.json();
    d.semanas = (d.semanas || []).filter(w => w && Array.isArray(w.artigos)).sort((a, b) => String(b.semana).localeCompare(String(a.semana)));
    LT.list = d; LT.listErr = '';
  } catch (e) { LT.listErr = navigator.onLine ? e.message : 'Sem conexão para buscar a lista.'; }
  finally { LT.loading = false; }
  return LT.list;
}
function ltAllArticles() {
  const out = new Map();
  for (const a of lst().mine) out.set(a.pmcid, { ...a, mine: true });
  for (const w of (LT.list && LT.list.semanas) || []) for (const a of w.artigos) if (a.pmcid) out.set(a.pmcid, { ...a, semana: w.semana });
  return out;
}
function ltFind(id) { return ltAllArticles().get(id) || (LT.art && LT.art.id === id ? { pmcid: id, titulo: LT.art.title } : null); }

function ltCard(a) {
  const p = lst().prog[a.pmcid] || {};
  const pct = p.done ? 100 : Math.round(p.pct || 0);
  const st = p.done ? '<span class="pill green">lido</span>' : pct > 2 ? `<span class="pill">${pct}%</span>` : '<span class="pill amber">novo</span>';
  return `<article class="card lt-card" data-read="${esc(a.pmcid)}" tabindex="0" role="button">
    <div class="row wrap" style="gap:6px;margin-bottom:6px">${a.tema ? `<span class="pill">${esc(a.tema)}</span>` : ''}${st}</div>
    <h2 class="lt-ct">${esc(a.titulo || a.pmcid)}</h2>
    <div class="tiny muted">${esc([a.autores, a.revista, a.ano].filter(Boolean).join(' · '))}</div>
    ${a.porque ? `<p class="small lt-why">${esc(a.porque)}</p>` : ''}
    <div class="lt-bar" aria-hidden="true"><i style="width:${pct}%"></i></div>
  </article>`;
}

VIEWS.leituras = () => {
  const U = S.ui.lt, L = lst();
  if (!LT.list && !LT.listErr) ltLoadList().then(() => { if (S.view === 'leituras') render(); });
  const weeks = (LT.list && LT.list.semanas) || [];
  const tabs = [['semana', 'Esta semana'], ['arquivo', 'Anteriores'], ['glossario', `Glossário${L.gloss.length ? ' · ' + L.gloss.length : ''}`]];
  let body = '';
  if (U.tab === 'semana') {
    const w = weeks[0];
    if (w) { L.seen = w.semana; }
    body = !LT.list && !LT.listErr ? `<div class="card">${empty('Carregando a lista…')}</div>`
      : !w ? `<div class="card">${empty('Nenhuma lista ainda.', esc(LT.listErr || 'A primeira lista aparece aqui assim que for publicada.'))}</div>`
      : `<p class="small muted lt-wk">${esc(w.titulo || 'Semana de ' + fDay(w.semana))}${w.nota ? ' — ' + esc(w.nota) : ''}</p><div class="grid2">${w.artigos.map(ltCard).join('')}</div>`;
  } else if (U.tab === 'arquivo') {
    const mine = L.mine.slice().reverse();
    body = `<div class="card"><h2>Abrir um artigo</h2><p class="small muted" style="margin:0 0 8px">Cole o link, o PMCID ou o DOI. Só abre artigos de acesso aberto.</p>
      <form class="row" id="ltAdd"><input type="text" id="ltAddQ" placeholder="ex.: PMC8186895 ou 10.1590/…" aria-label="Link, PMCID ou DOI" autocomplete="off"><button class="btn p" type="submit">Abrir</button></form></div>
      ${mine.length ? `<h3 class="sec">Adicionados por você</h3><div class="grid2">${mine.map(ltCard).join('')}</div>` : ''}
      ${weeks.slice(1).map(w => `<h3 class="sec">${esc(w.titulo || 'Semana de ' + fDay(w.semana))}</h3><div class="grid2">${w.artigos.map(ltCard).join('')}</div>`).join('') || (mine.length ? '' : `<div class="card">${empty('Ainda não há semanas anteriores.')}</div>`)}`;
  } else {
    let g = L.gloss.slice().sort((a, b) => a.term.localeCompare(b.term, 'en', { sensitivity: 'base' }));
    if (U.q) { const q = norm(U.q); g = g.filter(x => norm([x.term, x.tr, x.def].join(' ')).includes(q)); }
    const pend = L.gloss.filter(x => x.pending).length;
    body = `<div class="row" style="margin-bottom:8px"><input type="search" id="ltGq" placeholder="Buscar no glossário" value="${esc(U.q)}" aria-label="Buscar no glossário"></div>
      ${pend ? `<div class="warn row"><span class="sp">${pend} palavra(s) aguardando significado.</span><button class="btn sm" data-lt-pend>Pesquisar agora</button></div>` : ''}
      ${g.length ? `<div class="card"><ul class="list">${g.map(ltGlossItem).join('')}</ul></div>
      <div class="row wrap"><button class="btn sm" data-lt-csv>Exportar (CSV, serve no Anki)</button></div>`
      : `<div class="card">${empty(U.q ? 'Nada encontrado.' : 'Glossário vazio.', U.q ? '' : 'No leitor, selecione uma palavra (ou ligue o modo toque) e ela vem para cá já explicada.')}</div>`}`;
  }
  return {
    title: 'Leituras',
    html: `<div class="seg" role="tablist" style="margin-bottom:12px">${tabs.map(([id, l]) => `<button role="tab" class="${U.tab === id ? 'on' : ''}" data-lt-tab="${id}">${esc(l)}</button>`).join('')}</div>${body}
      <p class="tiny muted" style="text-align:center;margin-top:14px">Textos completos pelo PubMed Central e Europe PMC · só artigos de acesso aberto</p>`,
    after(m) {
      bindCommon(m);
      if (U.tab === 'semana') ltSave();
      m.addEventListener('click', e => {
        const t = e.target.closest('[data-lt-tab]'); if (t) { U.tab = t.dataset.ltTab; render(); return; }
        const r = e.target.closest('[data-read]'); if (r) { e.preventDefault(); ltOpen(r.dataset.read); return; }
        const sp = e.target.closest('[data-lt-say]'); if (sp) { ltSay(sp.dataset.ltSay); return; }
        const dl = e.target.closest('[data-lt-del]'); if (dl) { ltDelTerm(dl.dataset.ltDel); return; }
        if (e.target.closest('[data-lt-csv]')) { ltExportCsv(); return; }
        if (e.target.closest('[data-lt-pend]')) { ltResolvePending(); return; }
      });
      m.addEventListener('keydown', e => { const r = e.target.closest('[data-read]'); if (r && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); ltOpen(r.dataset.read); } });
      const gq = $('#ltGq', m); if (gq) gq.oninput = () => { U.q = gq.value; clearTimeout(LT._gt); LT._gt = setTimeout(() => { render(); const n = $('#ltGq'); n.focus(); n.setSelectionRange(n.value.length, n.value.length); }, 250); };
      const f = $('#ltAdd', m); if (f) f.onsubmit = e => { e.preventDefault(); ltAddArticle($('#ltAddQ', m).value, f.querySelector('button')); };
    }
  };
};

function ltOpen(id) { S.params.ler = id; const L = lst(); L.last = id; const w = LT.list && LT.list.semanas && LT.list.semanas[0]; if (w) L.seen = w.semana; ltSave(); go('ler'); }

async function ltAddArticle(q, btn) {
  q = String(q || '').trim(); if (!q) return;
  let query = '';
  const pmc = ltId(q); const doi = (q.match(/10\.\d{4,9}\/[^\s"<>]+/) || [])[0];
  const pmid = (q.match(/pubmed\.ncbi\.nlm\.nih\.gov\/(\d+)/) || q.match(/^(\d{6,9})$/) || [])[1];
  if (pmc) query = `PMCID:${pmc}`; else if (doi) query = `DOI:"${doi.replace(/[.,;)]+$/, '')}"`; else if (pmid) query = `EXT_ID:${pmid} AND SRC:MED`;
  else { toast('Não reconheci. Cole o link do artigo, o PMCID (PMC…) ou o DOI (10.…).'); return; }
  if (!navigator.onLine) { toast('Sem conexão.'); return; }
  btn.disabled = true; btn.textContent = 'Buscando…';
  try {
    const r = await fetch(`${LT.API}/search?query=${encodeURIComponent(query)}&format=json&resultType=lite&pageSize=1`);
    if (!r.ok) throw new Error('A Europe PMC não respondeu.');
    const d = await r.json(); const x = d.resultList && d.resultList.result && d.resultList.result[0];
    if (!x) { toast('Artigo não encontrado na Europe PMC.'); return; }
    if (x.isOpenAccess !== 'Y' || !x.pmcid) { toast('Esse artigo não é de acesso aberto, então não abre no leitor.', { ms: 8000 }); return; }
    const L = lst();
    if (!L.mine.find(a => a.pmcid === x.pmcid) && !ltAllArticles().has(x.pmcid)) L.mine.push({ pmcid: x.pmcid, titulo: x.title.replace(/\.$/, ''), autores: ltShortAuthors(x.authorString), revista: x.journalTitle || '', ano: x.pubYear || '', doi: x.doi || '', tema: 'Adicionado por você', added: new Date().toISOString() });
    await ltSave(); ltOpen(x.pmcid);
  } catch (e) { toast(e.message || 'Erro ao buscar o artigo.'); }
  finally { btn.disabled = false; btn.textContent = 'Abrir'; }
}
const ltShortAuthors = s => { const a = String(s || '').replace(/\.$/, '').split(/,\s*/).filter(Boolean); return a.length > 3 ? `${a[0]} et al.` : a.join(', '); };

/* ---------- artigo: JATS XML da Europe PMC → blocos ---------- */
function ltInline(node) {
  let h = '', t = '';
  const walk = n => {
    for (const c of n.childNodes) {
      if (c.nodeType === 3) { h += esc(c.nodeValue); t += c.nodeValue; continue; }
      if (c.nodeType !== 1) continue;
      const tag = c.localName;
      if (tag === 'xref') { const v = c.textContent.trim(); if (!v) continue; if (/^[\d\s,–-]+$/.test(v)) { h += `<sup class="lt-ref">${esc(v)}</sup>`; t += `[${v}]`; } else { h += `<span class="lt-cite">${esc(v)}</span>`; t += v; } continue; }
      if (/^(inline-formula|disp-formula|tex-math)$/.test(tag)) { const v = c.textContent.replace(/\s+/g, ' ').trim(); h += `<span class="lt-math">${esc(v)}</span>`; t += v; continue; }
      if (/^(fig|table-wrap|fn|inline-graphic|graphic|media|supplementary-material)$/.test(tag)) continue;
      const wrap = { italic: 'i', bold: 'b', sup: 'sup', sub: 'sub', sc: 'span', underline: 'u' }[tag];
      if (wrap) { h += `<${wrap}>`; walk(c); h += `</${wrap}>`; } else walk(c);
    }
  };
  walk(node);
  return { html: h.replace(/\s+/g, ' ').trim(), text: t.replace(/\s+/g, ' ').trim() };
}
function ltBlocks(root, out, lvl = 2) {
  if (!root) return out;
  for (const c of root.children) {
    const tag = c.localName;
    if (tag === 'sec' || tag === 'boxed-text' || tag === 'app' || tag === 'ack' && false) {
      const ti = [...c.children].find(x => x.localName === 'title');
      if (ti) { const r = ltInline(ti); if (r.text) out.push({ k: 'h', lvl: Math.min(lvl, 4), ...r }); }
      ltBlocks(c, out, lvl + 1);
    } else if (tag === 'p') {
      const r = ltInline(c); if (r.text) out.push({ k: 'p', ...r });
      for (const f of c.querySelectorAll('fig, table-wrap')) ltFig(f, out);
      for (const l of c.querySelectorAll(':scope > list')) ltBlocks(l, out, lvl);
      // figuras "flutuantes" (fim do XML): entram logo depois do parágrafo que as cita pela primeira vez
      const pc = LT._pc; if (pc) for (const x of c.querySelectorAll('xref[ref-type="fig"], xref[ref-type="table"]')) for (const rid of (x.getAttribute('rid') || '').split(/\s+/)) { const f = pc.floats.get(rid); if (f && !pc.used.has(rid)) { pc.used.add(rid); ltFig(f, out); } }
    } else if (tag === 'list') {
      for (const it of c.querySelectorAll(':scope > list-item')) { const r = ltInline(it); if (r.text) out.push({ k: 'li', ...r }); }
    } else if (tag === 'fig' || tag === 'table-wrap') ltFig(c, out);
    else if (tag === 'disp-quote') { const r = ltInline(c); if (r.text) out.push({ k: 'q', ...r }); }
    else if (tag === 'fig-group' || tag === 'sec-meta' && false) ltBlocks(c, out, lvl);
  }
  return out;
}
const ltHref = n => n ? (n.getAttribute('xlink:href') || n.getAttributeNS('http://www.w3.org/1999/xlink', 'href') || n.getAttribute('href') || '') : '';
function ltTable(t) {
  const rows = [...t.querySelectorAll('tr')].slice(0, 80);
  if (!rows.length) return '';
  return `<div class="lt-tbl"><table>${rows.map(tr => `<tr>${[...tr.children].filter(c => /^(td|th)$/.test(c.localName)).map(c => { const tag = c.localName === 'th' || (c.parentElement && c.parentElement.localName === 'thead') ? 'th' : 'td'; const sp = ['colspan', 'rowspan'].map(a => c.getAttribute(a) && /^\d+$/.test(c.getAttribute(a)) ? ` ${a}="${c.getAttribute(a)}"` : '').join(''); return `<${tag}${sp}>${ltInline(c).html}</${tag}>`; }).join('')}</tr>`).join('')}</table></div>`;
}
function ltFig(f, out) {
  const pc = LT._pc; const fid = f.getAttribute('id'); if (pc && fid) { if (pc.done.has(fid)) return; pc.done.add(fid); }
  const isT = f.localName === 'table-wrap';
  const lab = (f.querySelector(':scope > label') || {}).textContent || (isT ? 'Tabela' : 'Figura');
  const cap = f.querySelector(':scope > caption');
  const r = cap ? ltInline(cap) : { html: '', text: '' };
  let img = ltHref(f.querySelector('graphic')); if (img && !/\.(jpe?g|png|gif|tiff?)$/i.test(img)) img += '.jpg';
  const tbl = isT ? (() => { const t = f.querySelector('table'); return t ? ltTable(t) : ''; })() : '';
  out.push({ k: 'fig', label: lab.trim(), table: isT, img: img.replace(/\.tiff?$/i, '.jpg'), tbl, html: r.html, text: r.text });
}
function ltParse(xml, id) {
  const d = new DOMParser().parseFromString(xml, 'application/xml');
  if (d.querySelector('parsererror')) throw new Error('Não consegui ler o texto deste artigo.');
  const meta = d.querySelector('article-meta') || d;
  const q = (sel, r = meta) => { const n = r.querySelector(sel); return n ? n.textContent.replace(/\s+/g, ' ').trim() : ''; };
  const titleN = meta.querySelector('title-group article-title');
  const authors = [...meta.querySelectorAll('contrib[contrib-type="author"]')].map(c => { const s = q('surname', c), g = q('given-names', c); return s ? `${g} ${s}`.trim() : q('collab', c); }).filter(Boolean);
  const lic = meta.querySelector('license');
  const licUrl = lic ? (lic.getAttribute('xlink:href') || [...lic.attributes].find(a => /href$/.test(a.name))?.value || (lic.querySelector('ext-link') || { getAttribute: () => '' }).getAttribute('xlink:href') || '') : '';
  const doi = q('article-id[pub-id-type="doi"]');
  const abs = [...meta.querySelectorAll('abstract')].filter(a => !a.getAttribute('abstract-type') || /^(summary)$/.test(a.getAttribute('abstract-type')))[0] || meta.querySelector('abstract');
  const blocks = [];
  LT._pc = { floats: new Map([...d.querySelectorAll('floats-group > fig, floats-group > table-wrap')].map(f => [f.getAttribute('id'), f])), used: new Set(), done: new Set() };
  if (abs) { blocks.push({ k: 'h', lvl: 2, html: 'Abstract', text: 'Abstract', abs: true }); const n0 = blocks.length; ltBlocks(abs, blocks, 3); if (blocks.length === n0) { const r = ltInline(abs); if (r.text) blocks.push({ k: 'p', ...r }); } }
  const body = d.querySelector('body');
  if (body) ltBlocks(body, blocks, 2);
  for (const f of d.querySelectorAll('floats-group > fig, floats-group > table-wrap')) ltFig(f, blocks);
  LT._pc = null;
  const ver = q('article-id[pub-id-type="pmcid-ver"]') || `${id}.1`;
  const refs = [...d.querySelectorAll('ref-list ref')].map(r => { const l = q('label', r); const c = r.querySelector('mixed-citation, element-citation, citation'); return { label: l, text: c ? c.textContent.replace(/\s+/g, ' ').trim() : r.textContent.replace(/\s+/g, ' ').trim() }; });
  blocks.forEach((b, i) => { b.i = i; });
  const words = blocks.reduce((a, b) => a + (b.text.split(/\s+/).length || 0), 0);
  return {
    id, title: titleN ? ltInline(titleN).html : 'Sem título', titleText: titleN ? ltInline(titleN).text : '',
    authors, journal: q('journal-title', d), year: q('pub-date year'), doi,
    license: lic ? lic.textContent.replace(/\s+/g, ' ').trim() : '', licUrl, ver, blocks, refs, words, hasBody: !!body
  };
}
/* duas fontes do mesmo texto (JATS): a que responder primeiro vence; cada uma com tempo-limite */
const LT_SOURCES = [
  { name: 'PubMed Central', url: id => `https://eutils.ncbi.nlm.nih.gov/entrez/eutils/efetch.fcgi?db=pmc&id=${id.replace(/^PMC/i, '')}&tool=minhavida` },
  { name: 'Europe PMC', url: id => `${LT.API}/${encodeURIComponent(id)}/fullTextXML` }
];
async function ltFetchText(url, ms, signal) {
  const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), ms);
  const stop = () => ctl.abort(); if (signal) signal.addEventListener('abort', stop);
  try {
    const r = await fetch(url, { signal: ctl.signal });
    if (!r.ok) throw Object.assign(new Error('HTTP ' + r.status), { status: r.status });
    const x = await r.text();
    if (!/<article[\s>]/.test(x) || !/<body[\s>]/.test(x)) throw Object.assign(new Error('sem texto completo'), { status: 404 });
    return x;
  } finally { clearTimeout(t); if (signal) signal.removeEventListener('abort', stop); }
}
async function ltDownload(id) {
  const all = new AbortController(); let last = null;
  const one = async src => { for (let i = 0; i < 2; i++) { try { return await ltFetchText(src.url(id), 15000, all.signal); } catch (e) { last = e; if (e.status === 404 || all.signal.aborted) throw e; await new Promise(r => setTimeout(r, 800)); } } throw last; };
  try { const x = await Promise.any(LT_SOURCES.map(one)); all.abort(); return x; }
  catch (e) {
    const errs = (e.errors || [e]);
    if (errs.every(x => x && x.status === 404)) throw Object.assign(new Error('O texto completo deste artigo não está disponível em acesso aberto.'), { notOA: true });
    throw new Error('As bases de artigos (PubMed Central e Europe PMC) não responderam agora. Tente de novo em alguns minutos.');
  }
}
const LT_INFLIGHT = new Map();
function ltGetXml(id) {
  if (LT_INFLIGHT.has(id)) return LT_INFLIGHT.get(id);
  const p = (async () => {
    let xml = await ltCacheGet('art/' + id);
    if (xml) return xml;
    if (!navigator.onLine) throw new Error('Sem conexão. Abra este artigo uma vez com internet para ele ficar salvo para ler offline.');
    xml = await ltDownload(id);
    await ltCachePut('art/' + id, xml);
    return xml;
  })().finally(() => LT_INFLIGHT.delete(id));
  LT_INFLIGHT.set(id, p); return p;
}
async function ltLoadArticle(id) {
  const xml = await ltGetXml(id);
  const art = ltParse(xml, id);
  const tr = await ltCacheGet('tr/' + id);
  LT.tr = tr ? JSON.parse(tr) : {};
  return art;
}
/* baixa em segundo plano os artigos da semana, um por vez, para abrirem na hora */
async function ltPrefetch() {
  if (LT._pf || !navigator.onLine) return; LT._pf = true;
  try {
    const w = LT.list && LT.list.semanas && LT.list.semanas[0]; if (!w) return;
    const L = lst();
    const ids = w.artigos.map(a => a.pmcid).filter(id => id && !(L.prog[id] || {}).done);
    for (const id of ids) {
      if (!navigator.onLine) break;
      if (await ltCacheGet('art/' + id)) continue;
      try { await ltGetXml(id); } catch (e) { }
      await new Promise(r => setTimeout(r, 1500));
    }
  } finally { LT._pf = false; }
}

/* ---------- leitor ---------- */
function ltBlockHtml(b, pt) {
  const tr = pt && LT.tr[b.i];
  const inner = tr ? esc(tr).replace(/\[(\d[\d,\s–-]*)\]/g, '<sup class="lt-ref">$1</sup>') : b.html;
  const lang = tr ? 'pt-BR' : 'en';
  const cls = `lt-b${tr ? ' tr' : ''}${pt && !tr ? ' wait' : ''}`;
  if (b.k === 'h') return `<h${b.lvl} class="${cls}" data-i="${b.i}" lang="${lang}">${inner}</h${b.lvl}>`;
  if (b.k === 'li') return `<p class="${cls} lt-li" data-i="${b.i}" lang="${lang}">${inner}</p>`;
  if (b.k === 'q') return `<blockquote class="${cls}" data-i="${b.i}" lang="${lang}">${inner}</blockquote>`;
  if (b.k === 'fig') {
    const a = LT.art; const id = a ? a.id : '';
    const src = b.img && a ? `https://pmc-oa-opendata.s3.amazonaws.com/${encodeURIComponent(a.ver)}/${encodeURIComponent(b.img)}` : '';
    const alt = b.img && a ? `https://europepmc.org/articles/${encodeURIComponent(id)}/bin/${encodeURIComponent(b.img)}` : '';
    const media = src ? `<button type="button" class="lt-imgb" data-zoom aria-label="Ampliar ${esc(b.label)}"><img loading="lazy" decoding="async" src="${src}" data-alt="${alt}" alt="${esc(b.label)}"></button>` : b.tbl || '';
    return `<figure class="lt-fig">${media}<figcaption class="${cls}" data-i="${b.i}" lang="${lang}"><b>${esc(b.label)}.</b> ${inner}</figcaption>${media ? '' : `<div class="tiny muted">${b.table ? 'Tabela' : 'Imagem'} disponível no artigo original.</div>`}</figure>`;
  }
  return `<p class="${cls}" data-i="${b.i}" lang="${lang}">${inner}</p>`;
}

VIEWS.ler = () => {
  const L = lst();
  const id = S.params.ler || L.last;
  if (!id) return { title: 'Leitor', html: `<div class="card">${empty('Nenhum artigo aberto.', 'Escolha um em Leituras.')}</div>` };
  const meta = ltFind(id) || { pmcid: id };
  const a = LT.art && LT.art.id === id ? LT.art : null;
  if (!a && LT.artErr && LT._errId === id) {
    const url = `https://pmc.ncbi.nlm.nih.gov/articles/${encodeURIComponent(id)}/`;
    return { title: 'Leitor', html: `<div class="card"><h2>${esc(meta.titulo || id)}</h2><div class="err">${esc(LT.artErr)}</div><div class="row wrap"><button class="btn p" data-lt-retry>Tentar de novo</button><a class="btn" href="${url}" target="_blank" rel="noopener">Abrir no site do artigo</a></div></div>`, after(m) { $('[data-lt-retry]', m).onclick = () => { LT.artErr = ''; render(); }; } };
  }
  if (!a) {
    ltLoadArticle(id).then(art => { LT.art = art; LT.artErr = ''; }).catch(e => { LT.art = null; LT.artErr = e.message; LT._errId = id; }).finally(() => { if (S.view === 'ler') render(); });
    return { title: 'Leitor', html: `<div class="card lt-loading"><div class="lt-spin" aria-hidden="true"></div>${empty('Baixando o artigo…', esc(meta.titulo || id) + '<br><span class="tiny">Na primeira vez pode levar alguns segundos. Depois ele fica salvo no aparelho.</span>')}</div>` };
  }
  const pt = LT.trOn;
  const mins = Math.max(1, Math.round(a.words / 200));
  const nTr = a.blocks.filter(b => LT.tr[b.i]).length;
  const orig = `https://pmc.ncbi.nlm.nih.gov/articles/${encodeURIComponent(id)}/`;
  return {
    title: 'Leitor',
    actions: `<button class="ib ${pt ? 'on' : ''}" data-lt-tr aria-pressed="${pt}" aria-label="${pt ? 'Ver original em inglês' : 'Traduzir para o português'}" title="Traduzir">${ic('globe')}</button>
      <button class="ib ${LT.tap ? 'on' : ''}" data-lt-tap aria-pressed="${LT.tap}" aria-label="Modo toque: tocar numa palavra para pesquisar" title="Tocar para pesquisar">${ic('hand')}</button>
      <button class="ib" data-lt-aa aria-label="Aparência do texto" title="Aparência">${ic('font')}</button>`,
    html: `<div class="lt-prog" aria-hidden="true"><i id="ltProg"></i></div>
      <div id="ltStatus" class="lt-status" aria-live="polite"></div>
      <article class="lt-rd ${L.family === 'sans' ? 'sans' : ''}" id="ltText" style="--rfs:${L.font}px">
        <header class="lt-hd">
          <div class="tiny muted">${esc([a.journal, a.year].filter(Boolean).join(' · '))} · ${mins} min de leitura</div>
          <h1 lang="en">${a.title}</h1>
          <div class="small muted">${esc(a.authors.length > 6 ? a.authors.slice(0, 6).join(', ') + ' et al.' : a.authors.join(', '))}</div>
          <div class="row wrap" style="gap:6px;margin-top:10px">${a.license ? `<span class="pill green" title="${esc(a.license)}">acesso aberto</span>` : ''}${pt ? `<span class="pill" id="ltTrN">${nTr}/${a.blocks.length} traduzidos</span>` : ''}<a class="pill" href="${orig}" target="_blank" rel="noopener">original ${ic('link', 's')}</a></div>
          ${meta.porque ? `<p class="small lt-why">${esc(meta.porque)}</p>` : ''}
        </header>
        ${a.hasBody ? '' : '<div class="warn">Este artigo só tem o resumo disponível em texto.</div>'}
        ${a.blocks.map(b => ltBlockHtml(b, pt)).join('')}
        ${a.refs.length ? `<details class="lt-refs"><summary>Referências (${a.refs.length})</summary><ol>${a.refs.map(r => `<li>${esc(r.text)}</li>`).join('')}</ol></details>` : ''}
        ${a.license ? `<p class="tiny muted lt-lic">${esc(a.license)}</p>` : ''}
        <div class="row wrap lt-end">${(L.prog[id] || {}).done ? '<span class="pill green">Leitura concluída</span><button class="btn sm ghost" data-lt-undone>Marcar como não lida</button>' : '<button class="btn p" data-lt-done>Terminei a leitura</button>'}</div>
      </article>
      <div id="ltSel" class="lt-sel" hidden><span class="sp" id="ltSelT"></span><button class="btn sm p" id="ltSelB">Pesquisar e salvar</button></div>`,
    after(m) {
      document.body.classList.add('reading');
      const p = L.prog[id];
      if (p && p.y && !LT._restored) { LT._restored = id; requestAnimationFrame(() => window.scrollTo(0, p.y * (document.documentElement.scrollHeight - innerHeight))); }
      ltProgressInit(id);
      if (pt) ltTrObserve(m);
      $('#top').querySelector('[data-lt-tr]').onclick = () => { LT.trOn = !LT.trOn; if (LT.trOn && !aiReady()) { toast('Para traduzir, ligue a IA em Configurações → Inteligência artificial.', { ms: 8000 }); LT.trOn = false; return; } ltRerenderKeepPos(); };
      $('#top').querySelector('[data-lt-tap]').onclick = () => { LT.tap = !LT.tap; toast(LT.tap ? 'Modo toque ligado: toque numa palavra para pesquisar.' : 'Modo toque desligado.'); ltRerenderKeepPos(); };
      $('#top').querySelector('[data-lt-aa]').onclick = ltAppearance;
      m.addEventListener('click', e => {
        if (e.target.closest('[data-lt-done]')) { ltMark(id, true); return; }
        if (e.target.closest('[data-lt-undone]')) { ltMark(id, false); return; }
        if (LT.tap) { const w = ltWordAt(e.clientX, e.clientY); if (w) { e.preventDefault(); ltLookup(w.word, w.ctx); } }
      });
      m.addEventListener('error', e => { const im = e.target; if (!im || im.tagName !== 'IMG' || !im.closest('.lt-fig')) return; if (im.dataset.alt && !im.dataset.tried) { im.dataset.tried = '1'; im.src = im.dataset.alt; } else { const b = im.closest('.lt-imgb'); if (b) b.outerHTML = '<div class="tiny muted">Imagem indisponível agora — veja no artigo original.</div>'; } }, true);
      m.addEventListener('click', e => { const z = e.target.closest('[data-zoom]'); if (!z || LT.tap) return; const im = z.querySelector('img'); const cap = z.closest('figure').querySelector('figcaption'); openSheet({ title: (cap && cap.querySelector('b') ? cap.querySelector('b').textContent.replace(/\.$/, '') : 'Figura'), cls: 'lt-zoom', body: `<div class="lt-zimg"><img src="${esc(im.currentSrc || im.src)}" alt=""></div><p class="small">${cap ? cap.innerHTML : ''}</p>` }); });
      $('#ltSelB', m).onclick = () => { const s = LT._sel; if (s) { window.getSelection().removeAllRanges(); $('#ltSel').hidden = true; ltLookup(s.word, s.ctx); } };
    }
  };
};
function ltRerenderKeepPos() { const y = scrollY / Math.max(1, document.documentElement.scrollHeight - innerHeight); render(); requestAnimationFrame(() => window.scrollTo(0, y * (document.documentElement.scrollHeight - innerHeight))); }

/* progresso: salva a posição a cada pausa na rolagem */
function ltProgressInit(id) {
  const bar = $('#ltProg');
  const upd = () => {
    if (S.view !== 'ler') return;
    const h = document.documentElement.scrollHeight - innerHeight; const y = h > 0 ? Math.min(1, scrollY / h) : 1;
    if (bar) bar.style.width = (y * 100).toFixed(1) + '%';
    clearTimeout(LT._pt); LT._pt = setTimeout(() => { const L = lst(); const p = L.prog[id] || {}; L.prog[id] = { ...p, y, pct: Math.max(p.pct || 0, y * 100), at: new Date().toISOString() }; ltSave(); }, 700);
  };
  if (LT._scroll) removeEventListener('scroll', LT._scroll);
  LT._scroll = upd; addEventListener('scroll', upd, { passive: true }); upd();
}
async function ltMark(id, done) {
  const L = lst(); L.prog[id] = { ...(L.prog[id] || {}), done, pct: done ? 100 : (L.prog[id] || {}).pct || 0, doneAt: done ? new Date().toISOString() : null };
  await ltSave(); toast(done ? 'Leitura concluída. Boa!' : 'Marcada como não lida.'); ltRerenderKeepPos();
}
function ltAppearance() {
  const L = lst();
  const sh = openSheet({
    title: 'Aparência do texto',
    body: `<label class="small muted" for="ltFs">Tamanho da letra</label>
      <div class="row"><span class="small">A</span><input type="range" id="ltFs" min="15" max="26" step="1" value="${L.font}" style="flex:1"><span style="font-size:22px">A</span></div>
      <p class="small muted" style="margin:14px 0 6px">Fonte</p>
      <div class="seg"><button class="${L.family !== 'sans' ? 'on' : ''}" data-fam="serif" style="font-family:'Iowan Old Style',Palatino,Georgia,serif">Livro</button><button class="${L.family === 'sans' ? 'on' : ''}" data-fam="sans">Sem serifa</button></div>
      <p class="small muted" style="margin:14px 0 6px">Tema</p>
      <div class="seg"><button data-th="light" class="${S.settings.theme === 'light' ? 'on' : ''}">Claro</button><button data-th="dark" class="${S.settings.theme === 'dark' ? 'on' : ''}">Escuro</button><button data-th="auto" class="${S.settings.theme === 'auto' ? 'on' : ''}">Automático</button></div>`,
    onMount(api) {
      const fs = $('#ltFs', api.el); fs.oninput = () => { L.font = +fs.value; const t = $('#ltText'); if (t) t.style.setProperty('--rfs', L.font + 'px'); };
      fs.onchange = ltSave;
      api.el.addEventListener('click', e => {
        const f = e.target.closest('[data-fam]'); if (f) { L.family = f.dataset.fam; ltSave(); $('#ltText').classList.toggle('sans', L.family === 'sans'); api.el.querySelectorAll('[data-fam]').forEach(b => b.classList.toggle('on', b === f)); }
        const t = e.target.closest('[data-th]'); if (t) { S.settings.theme = t.dataset.th; applyTheme(); saveSettings().catch(() => { }); api.el.querySelectorAll('[data-th]').forEach(b => b.classList.toggle('on', b === t)); }
      });
    }
  });
  return sh;
}

/* ---------- tradução (IA), por trechos, conforme a leitura avança ---------- */
const LT_TR_SYS = `Você é tradutor científico (ciências biológicas e da saúde: parasitologia, imunologia, epidemiologia, educação).
Traduza cada trecho do inglês para o português do Brasil, com fidelidade e fluidez, como numa revista científica brasileira.
Regras: mantenha nomes científicos, genes, siglas consagradas (IL-25, ILC2, DALY), números, unidades e os marcadores de citação entre colchetes, como [12] ou [3–5], exatamente onde estão.
Não resuma, não acrescente nada, não explique.
Responda só com JSON: {"t": ["tradução 1", "tradução 2", ...]} com o mesmo número de itens, na mesma ordem.`;
function ltTrObserve(m) {
  if (LT.obs) LT.obs.disconnect();
  LT.obs = new IntersectionObserver(es => { for (const e of es) if (e.isIntersecting) { const i = +e.target.dataset.i; if (!LT.tr[i]) LT.trQ.add(i); LT.obs.unobserve(e.target); } ltTrPump(); }, { rootMargin: '600px 0px 1200px 0px' });
  m.querySelectorAll('.lt-b.wait').forEach(el => LT.obs.observe(el));
}
async function ltTrPump() {
  if (LT.trBusy || !LT.trOn || !LT.art || !LT.trQ.size) return;
  if (!aiReady()) { ltStatus('A IA está desligada ou sem internet: a tradução pausou.'); return; }
  const a = LT.art; const id = a.id;
  const ids = [...LT.trQ].sort((x, y) => x - y); const batch = []; let n = 0;
  for (const i of ids) { const b = a.blocks[i]; if (!b) { LT.trQ.delete(i); continue; } if (batch.length && (n + b.text.length > 4500 || batch.length >= 12)) break; batch.push(b); n += b.text.length; }
  if (!batch.length) return;
  LT.trBusy = true; ltStatus(`Traduzindo… (${a.blocks.filter(b => LT.tr[b.i]).length + batch.length}/${a.blocks.length})`);
  try {
    const r = await aiGenerate(LT_TR_SYS, JSON.stringify(batch.map(b => b.text)), { temperature: 0.1, onWait: ms => ltStatus(`Pausa curta: limite por minuto do Gemini. A tradução continua em ${Math.ceil(ms / 1000)} s…`) });
    const t = r && Array.isArray(r.t) ? r.t : null;
    if (!t || t.length !== batch.length) throw new AIErr('A tradução voltou incompleta.', 'format');
    batch.forEach((b, k) => { if (typeof t[k] === 'string' && t[k].trim()) LT.tr[b.i] = t[k].trim(); LT.trQ.delete(b.i); });
    LT.trFail = 0;
    ltCachePut('tr/' + id, JSON.stringify(LT.tr));
    if (S.view === 'ler' && LT.art && LT.art.id === id) {
      for (const b of batch) { const el = document.querySelector(`.lt-b[data-i="${b.i}"]`); if (el && LT.tr[b.i]) { const tmp = document.createElement('div'); tmp.innerHTML = ltBlockHtml(b, true); const nw = tmp.querySelector('.lt-b'); if (nw) el.replaceWith(nw); } }
    }
    const cn = $('#ltTrN'); if (cn) cn.textContent = `${a.blocks.filter(b => LT.tr[b.i]).length}/${a.blocks.length} traduzidos`;
    ltStatus('');
  } catch (e) {
    LT.trFail++;
    if (e.code === 'format' && batch.length > 1 && LT.trFail < 3) { /* tenta de novo em lotes menores */ batch.slice(Math.ceil(batch.length / 2)).forEach(b => LT.trQ.delete(b.i)); }
    else { batch.forEach(b => LT.trQ.delete(b.i)); }
    ltStatus(`${e.message || 'Erro na tradução.'} ${e.code === 'quota' ? 'Tente mais tarde.' : ''}`);
    if (e.code === 'quota' && LT.trFail < 4) { batch.forEach(b => LT.trQ.add(b.i)); ltStatus('Limite do Gemini atingido: a tradução continua sozinha em 1 minuto. (Se for o limite do dia, ele volta por volta das 5h.)'); LT.trBusy = false; clearTimeout(LT._trT); LT._trT = setTimeout(ltTrPump, 61000); return; }
    if (e.code === 'quota' || e.code === 'key' || LT.trFail >= 3) { LT.trBusy = false; return; }
  } finally { LT.trBusy = false; }
  setTimeout(ltTrPump, 400);
}
function ltStatus(msg) { const s = $('#ltStatus'); if (s) { s.textContent = msg; s.classList.toggle('on', !!msg); } }

/* ---------- glossário ---------- */
const LT_WORD = /[A-Za-zÀ-ÿ][A-Za-zÀ-ÿ'’-]*/g;
function ltSentence(text, word) {
  const parts = String(text || '').split(/(?<=[.!?])\s+(?=[A-Z(\[])/);
  const w = word.toLowerCase();
  return (parts.find(s => s.toLowerCase().includes(w)) || text || '').slice(0, 400);
}
function ltCtxFromNode(node) { const b = node && (node.nodeType === 1 ? node : node.parentElement); const blk = b && b.closest('.lt-b'); if (!blk || !LT.art) return ''; const bl = LT.art.blocks[+blk.dataset.i]; return bl ? bl.text : blk.textContent; }
function ltWordAt(x, y) {
  let range = null;
  if (document.caretRangeFromPoint) range = document.caretRangeFromPoint(x, y);
  else if (document.caretPositionFromPoint) { const p = document.caretPositionFromPoint(x, y); if (p) { range = document.createRange(); range.setStart(p.offsetNode, p.offset); } }
  if (!range || !range.startContainer || range.startContainer.nodeType !== 3) return null;
  const node = range.startContainer; const blk = node.parentElement.closest('#ltText .lt-b'); if (!blk || blk.classList.contains('tr')) return null;
  const s = node.nodeValue, off = range.startOffset; LT_WORD.lastIndex = 0; let m;
  while ((m = LT_WORD.exec(s))) { if (off >= m.index && off <= m.index + m[0].length) { const word = m[0].replace(/['’-]+$/, ''); if (word.length < 2) return null; return { word, ctx: ltSentence(ltCtxFromNode(node), word) }; } }
  return null;
}
document.addEventListener('selectionchange', () => {
  if (S.view !== 'ler') return;
  const bar = $('#ltSel'); if (!bar) return;
  const sel = window.getSelection(); const txt = sel && sel.rangeCount ? sel.toString().replace(/\s+/g, ' ').trim().replace(/^[^\wÀ-ÿ]+|[^\wÀ-ÿ]+$/g, '') : '';
  const inside = txt && sel.anchorNode && sel.anchorNode.parentElement && sel.anchorNode.parentElement.closest('#ltText');
  const ok = inside && txt.length >= 2 && txt.length <= 60 && txt.split(' ').length <= 6;
  if (!ok) { clearTimeout(LT._st); LT._st = setTimeout(() => { bar.hidden = true; }, 250); return; }
  clearTimeout(LT._st);
  LT._sel = { word: txt, ctx: ltSentence(ltCtxFromNode(sel.anchorNode), txt) };
  $('#ltSelT').innerHTML = `“${esc(txt)}”`; bar.hidden = false;
});
addEventListener('hashchange', () => {
  if (location.hash !== '#ler') { document.body.classList.remove('reading'); if (LT._scroll) { removeEventListener('scroll', LT._scroll); LT._scroll = null; } if (LT.obs) { LT.obs.disconnect(); LT.obs = null; } LT._restored = null; }
});

const LT_GL_SYS = `Você ajuda uma estudante brasileira de Ciências Biológicas (inglês nível intermediário) a ler artigos científicos em inglês.
Recebe um termo em inglês e a frase em que ele apareceu. Explique o sentido NESSE contexto científico.
Responda só com JSON: {"termo": "forma como aparece", "lema": "forma de dicionário", "classe": "substantivo|verbo|adjetivo|advérbio|expressão|sigla", "traducao": "tradução curta em português", "definicao": "explicação em português, 1 a 2 frases, no sentido do contexto", "nota": "opcional: falso cognato, uso comum na área, sigla por extenso ou pronúncia aproximada; ou vazio"}`;
async function ltLookup(word, ctx) {
  const L = lst(); word = word.trim();
  const key = norm(word);
  const prev = L.gloss.find(g => norm(g.term) === key || norm(g.lemma || '') === key);
  if (prev && !prev.pending) { ltShowTerm(prev, true); return; }
  const art = LT.art ? { id: LT.art.id, title: LT.art.titleText } : null;
  const entry = prev || { id: uid(), term: word, ctx, art: art && art.id, artTitle: art && art.title, at: new Date().toISOString(), pending: true };
  if (!prev) L.gloss.push(entry);
  await ltSave();
  if (!aiReady()) { toast(`“${word}” foi para o glossário. Ligue a IA em Configurações para eu buscar o significado.`, { ms: 8000 }); return; }
  const sh = openSheet({ title: word, body: `<p class="muted">Pesquisando…</p>` });
  try {
    await ltResolve(entry);
    if (sheets.includes(sh)) sh.close();
    ltShowTerm(entry, false);
  } catch (e) { sh.set(`<div class="err">${esc(e.message || 'Erro ao pesquisar.')}</div><p class="small muted">A palavra ficou salva no glossário e pode ser pesquisada depois.</p>`); }
}
async function ltResolve(entry) {
  const r = await aiGenerate(LT_GL_SYS, `Termo: ${entry.term}\nFrase: ${entry.ctx || '(sem contexto)'}`, { temperature: 0.2 });
  if (!r || !r.traducao) throw new AIErr('A IA não devolveu o significado.', 'format');
  Object.assign(entry, { lemma: String(r.lema || '').slice(0, 80), cls: String(r.classe || '').slice(0, 30), tr: String(r.traducao).slice(0, 200), def: String(r.definicao || '').slice(0, 600), note: String(r.nota || '').slice(0, 300), pending: false });
  await ltSave();
  return entry;
}
async function ltResolvePending() {
  if (!aiReady()) { toast('Ligue a IA em Configurações → Inteligência artificial.'); return; }
  const pend = lst().gloss.filter(g => g.pending); let ok = 0;
  toast(`Pesquisando ${pend.length} palavra(s)…`, { ms: 3000 });
  for (const g of pend) { try { await ltResolve(g); ok++; } catch (e) { if (e.code === 'quota' || e.code === 'key') break; } }
  toast(`${ok} de ${pend.length} pesquisada(s).`); render();
}
function ltShowTerm(g, existed) {
  openSheet({
    title: g.term,
    body: `${existed ? '<div class="ok small">Já estava no seu glossário.</div>' : '<div class="ok small">Salvo no glossário.</div>'}
      <p style="font-size:19px;margin:10px 0 2px"><b>${esc(g.tr || '')}</b> ${g.cls ? `<span class="pill">${esc(g.cls)}</span>` : ''}</p>
      ${g.lemma && norm(g.lemma) !== norm(g.term) ? `<p class="small muted" style="margin:0">forma de dicionário: <i>${esc(g.lemma)}</i></p>` : ''}
      <p>${esc(g.def || '')}</p>${g.note ? `<p class="small muted">${esc(g.note)}</p>` : ''}
      ${g.ctx ? `<blockquote class="lt-ctx" lang="en">${ltMarkWord(g.ctx, g.term)}</blockquote>` : ''}`,
    footer: `<button class="btn" data-say>${ic('sound', 's')} Ouvir</button><button class="btn d" data-del>Remover</button><button class="btn p" data-close>Continuar lendo</button>`,
    onMount(api) {
      api.el.querySelector('[data-say]').onclick = () => ltSay(g.term);
      api.el.querySelector('[data-del]').onclick = async () => { api.close(); await ltDelTerm(g.id); };
    }
  });
}
const ltMarkWord = (ctx, w) => { const e = esc(ctx); const ew = esc(w).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); return e.replace(new RegExp(`(${ew})`, 'i'), '<mark>$1</mark>'); };
function ltGlossItem(g) {
  return `<li class="item lt-gi"><div class="main" style="cursor:default">
    <div class="t">${esc(g.term)}${g.cls ? ` <span class="pill">${esc(g.cls)}</span>` : ''}${g.pending ? ' <span class="pill amber">sem significado</span>' : ''}</div>
    ${g.tr ? `<div><b>${esc(g.tr)}</b>${g.def ? ` — ${esc(g.def)}` : ''}</div>` : ''}
    ${g.note ? `<div class="small muted">${esc(g.note)}</div>` : ''}
    ${g.ctx ? `<div class="small lt-gctx" lang="en">${ltMarkWord(g.ctx, g.term)}</div>` : ''}
    ${g.artTitle ? `<div class="tiny muted">de: ${g.art ? `<a href="#" data-read="${esc(g.art)}">${esc(g.artTitle)}</a>` : esc(g.artTitle)}</div>` : ''}
  </div><div class="row" style="gap:0"><button class="ib" data-lt-say="${esc(g.term)}" aria-label="Ouvir pronúncia">${ic('sound', 's')}</button><button class="ib" data-lt-del="${esc(g.id)}" aria-label="Remover do glossário">${ic('trash', 's')}</button></div></li>`;
}
async function ltDelTerm(id) {
  const L = lst(); const i = L.gloss.findIndex(g => g.id === id); if (i < 0) return;
  const [g] = L.gloss.splice(i, 1); await ltSave(); render();
  toast(`“${g.term}” removida.`, { undo: async () => { L.gloss.push(g); await ltSave(); render(); } });
}
function ltSay(t) {
  try { const u = new SpeechSynthesisUtterance(t); u.lang = 'en-US'; u.rate = 0.9; const v = speechSynthesis.getVoices().find(v => /^en[-_]US/i.test(v.lang)); if (v) u.voice = v; speechSynthesis.cancel(); speechSynthesis.speak(u); }
  catch (e) { toast('Este aparelho não consegue ler em voz alta.'); }
}
function ltExportCsv() {
  const rows = lst().gloss.slice().sort((a, b) => a.term.localeCompare(b.term, 'en'));
  downloadFile(`glossario-${today()}.csv`, csv(rows, [['termo', 'term'], ['traducao', 'tr'], ['definicao', 'def'], ['classe', 'cls'], ['nota', 'note'], ['contexto', 'ctx'], ['artigo', 'artTitle']]), 'text/csv;charset=utf-8');
}

/* ---------- tela inicial: leitura da semana ---------- */
HOME_EXTRA.leituras = () => {
  if (!LT.list && !LT.listErr) { ltLoadList().then(() => { if (S.view === 'hoje' && !sheets.length) render(); }); return ''; }
  const w = LT.list && LT.list.semanas && LT.list.semanas[0]; if (!w) return '';
  const L = lst(); const prog = id => L.prog[id] || {};
  const arts = w.artigos.filter(a => a.pmcid); const lidos = arts.filter(a => prog(a.pmcid).done).length;
  const all = ltAllArticles();
  const cur = L.last && all.get(L.last) && !prog(L.last).done && (prog(L.last).pct || 0) > 2 ? all.get(L.last) : null;
  const next = cur || arts.find(a => !prog(a.pmcid).done);
  const novo = L.seen !== w.semana;
  const head = `<h2>Leitura da semana ${novo ? '<span class="pill amber">nova lista</span>' : `<span class="pill ${lidos === arts.length ? 'green' : ''}">${lidos}/${arts.length}</span>`}<a class="more" href="#leituras">Ver lista</a></h2>`;
  if (!next) return `<section class="card">${head}${empty('Você leu todos os artigos desta semana!', 'A próxima lista chega no domingo.')}</section>`;
  const pct = Math.round(prog(next.pmcid).pct || 0);
  return `<section class="card lt-home">${head}
    <div class="lt-hm" data-read="${esc(next.pmcid)}" role="button" tabindex="0">
      <div class="tiny muted">${cur ? 'Continuar de onde parou' : 'Próxima leitura'}${next.tema ? ' · ' + esc(next.tema) : ''}</div>
      <div class="lt-ht">${esc(next.titulo || next.pmcid)}</div>
      <div class="tiny muted">${esc([next.autores, next.revista, next.ano].filter(Boolean).join(' · '))}</div>
      ${next.porque && !cur ? `<p class="small lt-why" style="margin:6px 0 8px">${esc(next.porque)}</p>` : ''}
      <div class="row" style="gap:10px;margin-top:8px"><div class="lt-bar sp" aria-hidden="true"><i style="width:${pct}%"></i></div><span class="btn sm p">${cur ? 'Continuar' : 'Ler'}</span></div>
    </div></section>`;
};
document.addEventListener('click', e => { if (S.view !== 'hoje') return; const r = e.target.closest('#main .lt-hm[data-read]'); if (r) { e.preventDefault(); ltOpen(r.dataset.read); } });
document.addEventListener('keydown', e => { if (S.view !== 'hoje' || (e.key !== 'Enter' && e.key !== ' ')) return; const r = e.target.closest && e.target.closest('#main .lt-hm[data-read]'); if (r) { e.preventDefault(); ltOpen(r.dataset.read); } });

/* ---------- aviso de lista nova ao abrir o app ---------- */
setTimeout(async () => {
  if (!S.settings || !navigator.onLine) return;
  const d = await ltLoadList(); const w = d && d.semanas && d.semanas[0];
  setTimeout(ltPrefetch, 4000);
  const L = lst();
  if (w && L.seen !== w.semana && !/^(leituras|hoje)$/.test(S.view) && !sheets.length && !$('#toast').children.length) toast(`Nova lista de leituras: ${w.artigos.length} artigos.`, { ms: 9000, action: { label: 'Ver', fn: () => { S.ui.lt.tab = 'semana'; go('leituras'); } } });
}, 2500);
// se o app abriu direto numa tela daqui (antes deste arquivo carregar), redesenha
if (/^#(leituras|ler)$/.test(location.hash) && S.settings && S.view !== location.hash.slice(1)) route();
else if (S.settings && S.view === 'hoje') render();
