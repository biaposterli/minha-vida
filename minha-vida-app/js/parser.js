/* Minha Vida — interpretador de comandos em português (regras, 100% local).
   Nunca inventa datas ou valores: o que não for encontrado vai para "missing". */
(function (g) {
  'use strict';
  const WD = ['domingo', 'segunda', 'terca', 'quarta', 'quinta', 'sexta', 'sabado'];
  const WD_PT = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'];
  const MONTHS = ['janeiro', 'fevereiro', 'marco', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
  const MON_RE = MONTHS.join('|') + '|jan|fev|mar|abr|mai|jun|jul|ago|set|out|nov|dez';
  const NUMW = { um: 1, uma: 1, dois: 2, duas: 2, tres: 3, quatro: 4, cinco: 5, seis: 6, sete: 7, oito: 8, nove: 9, dez: 10, onze: 11, doze: 12, quinze: 15, vinte: 20, trinta: 30, quarenta: 40, meia: 0.5 };
  const NUM = '(\\d+(?:[.,]\\d+)?|uma?|dois|duas|tres|quatro|cinco|seis|sete|oito|nove|dez|onze|doze|quinze|vinte|trinta|quarenta|meia)';

  const pad = n => String(n).padStart(2, '0');
  const ymd = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const day0 = d => new Date(d.getFullYear(), d.getMonth(), d.getDate());
  const addDays = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
  const strip = x => x.normalize('NFD').replace(/[̀-ͯ]/g, '');
  const toNum = w => { if (w == null) return null; w = String(w).replace(',', '.'); if (/^\d+(\.\d+)?$/.test(w)) return parseFloat(w); return NUMW[w] ?? null; };
  const monthIdx = w => { w = w.slice(0, 3); return MONTHS.findIndex(m => m.startsWith(w)); };

  function validDate(y, m, d) { const x = new Date(y, m, d); return x.getFullYear() === y && x.getMonth() === m && x.getDate() === d ? x : null; }

  /* ---- motor de extração: cada achado marca o trecho usado, para tirar do título ---- */
  function Ctx(text, now) {
    this.t = text.normalize('NFC');
    this.s = strip(this.t).toLowerCase();
    if (this.s.length !== this.t.length) this.s = this.t.toLowerCase(); // segurança: índices alinhados
    this.mask = new Array(this.t.length).fill(true);
    this.now = now; this.today = day0(now);
    this.ev = {}; // evidências
  }
  Ctx.prototype.take = function (re, field) {
    const r = new RegExp(re.source, re.flags.replace('g', ''));
    // procura só em trechos ainda livres
    let from = 0;
    while (from <= this.s.length) {
      const sub = this.s.slice(from);
      const m = r.exec(sub);
      if (!m) return null;
      const st = from + m.index, en = st + m[0].length;
      let free = true;
      for (let i = st; i < en; i++) if (!this.mask[i]) { free = false; break; }
      if (free && m[0].length) {
        for (let i = st; i < en; i++) this.mask[i] = false;
        m.start = st; m.orig = this.t.slice(st, en).trim();
        if (field) this.ev[field] = (this.ev[field] ? this.ev[field] + ' · ' : '') + m.orig;
        return m;
      }
      from = st + Math.max(1, m[0].length);
    }
    return null;
  };
  Ctx.prototype.has = function (re) { return re.test(this.s); };
  Ctx.prototype.rest = function () {
    let t = '', s = '';
    for (let i = 0; i < this.t.length; i++) { if (this.mask[i]) { t += this.t[i]; s += this.s[i]; } else if (t && !/\s$/.test(t)) { t += ' '; s += ' '; } }
    return cleanEdges(t, s);
  };

  const LEAD = /^(?:\s|[,.;:!?\-–—]|(?:me\s+)?(?:marca|marcar|marque|agenda|agendar|agende|cria|criar|crie|adiciona|adicionar|adicione|coloca|colocar|coloque|lembrar de|lembra de|lembre-me de|me lembra de|me lembre de|me lembrar de|lembrete(?: de| para)?|preciso(?: de)?|tenho que|tenho de|vou|anota(?:r|e)?(?: que)?|nota|ideia|tarefa|evento|compromisso|gastei|gasto de|paguei|comprei|pago|recebi|ganhei|entrou|caiu|salva(?:r)?|oportunidade|registra(?:r)?)\b)+/;
  const EDGE_W = '(?:e|de|da|do|das|dos|com|na|no|nas|nos|em|para|pra|pro|a|as|o|os|ao|um|uma|que|pelo|pela|ate|sobre)';
  function cleanEdges(t, s) {
    let changed = true;
    while (changed) {
      changed = false;
      let m = s.match(LEAD); if (m && m[0].length) { t = t.slice(m[0].length); s = s.slice(m[0].length); changed = true; }
      m = s.match(new RegExp('^' + EDGE_W + '\\b\\s*')); if (m && m[0].length && s.length > m[0].length) { t = t.slice(m[0].length); s = s.slice(m[0].length); changed = true; }
      m = s.match(new RegExp('(?:\\s|^)' + EDGE_W + '\\s*$|[\\s,.;:!?\\-–—]+$')); if (m && m[0].length && m.index > 0) { t = t.slice(0, m.index); s = s.slice(0, m.index); changed = true; }
    }
    t = t.replace(/\s{2,}/g, ' ').trim();
    return t ? t[0].toUpperCase() + t.slice(1) : '';
  }

  /* ---- datas ---- */
  function nextWeekday(today, wd, allowToday) { let d = (wd - today.getDay() + 7) % 7; if (d === 0 && !allowToday) d = 7; return addDays(today, d); }

  function findDate(c, opts = {}) {
    const P = '(?:(?:no|na|em|para|pra|ate|dia|de|do|a partir de|desde)\\s+)*';
    let m, today = c.today, uncertain = null;
    if ((m = c.take(new RegExp('\\b' + P + '(\\d{1,2})/(\\d{1,2})(?:/(\\d{2,4}))?\\b'), 'date'))) {
      let y = m[3] ? +m[3] : today.getFullYear(); if (y < 100) y += 2000;
      let d = validDate(y, +m[2] - 1, +m[1]);
      if (d && !m[3] && d < today && !opts.past) d = validDate(y + 1, +m[2] - 1, +m[1]);
      if (d) return { date: d };
    }
    if ((m = c.take(new RegExp('\\b' + P + '(\\d{1,2})\\s+de\\s+(' + MON_RE + ')\\.?(?:\\s+de\\s+(\\d{4}))?\\b'), 'date'))) {
      let y = m[3] ? +m[3] : today.getFullYear();
      let d = validDate(y, monthIdx(m[2]), +m[1]);
      if (d && !m[3] && d < today && !opts.past) d = validDate(y + 1, monthIdx(m[2]), +m[1]);
      if (d) return { date: d };
    }
    if ((m = c.take(/\b(?:para\s+)?depois de amanha\b/, 'date'))) return { date: addDays(today, 2) };
    if ((m = c.take(/\b(?:para\s+|de\s+)?amanha\b/, 'date'))) return { date: addDays(today, 1) };
    if ((m = c.take(/\b(?:para\s+|de\s+)?hoje\b/, 'date'))) return { date: today };
    if ((m = c.take(/\bontem\b/, 'date'))) return { date: addDays(today, -1) };
    if ((m = c.take(new RegExp('\\b(?:daqui a|daqui|em|dentro de)\\s+' + NUM + '\\s+(dias?|semanas?|mes|meses)\\b'), 'date'))) {
      const n = toNum(m[1]); if (n != null) {
        if (m[2].startsWith('dia')) return { date: addDays(today, n) };
        if (m[2].startsWith('semana')) return { date: addDays(today, 7 * n) };
        return { date: new Date(today.getFullYear(), today.getMonth() + n, today.getDate()) };
      }
    }
    if ((m = c.take(/\b(?:(na|no|nesta|neste|nessa|nesse|esta|este|essa|esse|proxima|proximo|ate|para|pra)\s+)?(segunda|terca|quarta|quinta|sexta|sabado|domingo)(?:-feira|\s+feira)?(\s+que vem)?\b/, 'date'))) {
      const wd = WD.indexOf(m[2]);
      const pre = m[1] || '';
      let d = nextWeekday(today, wd, /^(nesta|neste|nessa|nesse|esta|este|essa|esse)$/.test(pre));
      if ((pre.startsWith('proxim') || m[3]) && (d - today) / 864e5 < 7) uncertain = `“${m.orig}” entendido como ${WD_PT[wd]}, ${d.getDate()}/${d.getMonth() + 1}`;
      return { date: d, uncertain };
    }
    if ((m = c.take(/\b(?:no\s+)?dia\s+(\d{1,2})\b(?!\s*(?:\/|de\s))/, 'date'))) {
      let d = validDate(today.getFullYear(), today.getMonth(), +m[1]);
      if (d && d < today && !opts.past) d = validDate(today.getFullYear(), today.getMonth() + 1, +m[1]) || new Date(today.getFullYear(), today.getMonth() + 1, +m[1]);
      if (d) return { date: d };
    }
    if ((m = c.take(/\b(?:na\s+)?(?:semana que vem|proxima semana)\b/, 'date'))) {
      const d = nextWeekday(today, 1, false);
      return { date: d, uncertain: `“semana que vem” sem dia exato — usei segunda, ${d.getDate()}/${d.getMonth() + 1}` };
    }
    if ((m = c.take(/\b(?:no\s+|neste\s+|nesse\s+)?fim de semana\b/, 'date'))) {
      const d = nextWeekday(today, 6, true);
      return { date: d, uncertain: `“fim de semana” entendido como sábado, ${d.getDate()}/${d.getMonth() + 1}` };
    }
    return null;
  }

  /* ---- horários ---- */
  function fixPeriod(h, per) { if (!per) return h; if (/tarde|noite/.test(per) && h < 12) return h + 12; if (/madrugada|manha/.test(per) && h === 12) return 0; return h; }
  const okT = (h, mi) => h >= 0 && h <= 23 && mi >= 0 && mi <= 59;
  const hm = (h, mi) => `${pad(h)}:${pad(mi || 0)}`;

  function findTimes(c) {
    let m, r = {};
    const PER = '(?:\\s+(?:da|de)\\s+(manha|tarde|noite|madrugada))?';
    if ((m = c.take(new RegExp('\\b(?:das?|de|entre)\\s+(\\d{1,2})(?:[h:](\\d{2}))?\\s*(?:h|hs|horas)?\\s*(?:as|a|ate|e|-)\\s*(\\d{1,2})(?:[h:](\\d{2}))?\\s*(?:h|hs|horas)?' + PER + '\\b'), 'time'))) {
      if (/[h:]/.test(m[0].replace(/\b(?:das?|de|entre|ate)\b/g, ''))) {
        let h1 = fixPeriod(+m[1], m[5]), h2 = fixPeriod(+m[3], m[5]);
        if (h2 < h1 && h2 < 12) h2 += 12;
        if (okT(h1, +m[2] || 0) && okT(h2, +m[4] || 0)) { r.start = hm(h1, +m[2]); r.end = hm(h2, +m[4]); return r; }
      }
    }
    if ((m = c.take(/\b(?:(?:as|a|ao|para as|pelas|por volta das|la pelas)\s+)?meio[\s-]dia(?:\s+e\s+meia)?\b/, 'time'))) { r.start = /meia$/.test(m[0]) ? '12:30' : '12:00'; return r; }
    if ((m = c.take(/\b(?:(?:as|a|para a)\s+)?meia[\s-]noite\b/, 'time'))) { r.start = '00:00'; return r; }
    if ((m = c.take(new RegExp('\\b(?:(?:as|a|ao|para as|pelas|por volta das|la pelas)\\s+)?(\\d{1,2})(?:h|:)(\\d{2})?(?:min)?(?:\\s+e\\s+meia)?' + PER + '(?![\\d/])'), 'time'))) {
      const h = fixPeriod(+m[1], m[3]); let mi = +m[2] || 0; if (/e meia/.test(m[0])) mi = 30;
      if (okT(h, mi)) { r.start = hm(h, mi); return r; }
    }
    if ((m = c.take(new RegExp('\\b(?:as|pelas|por volta das|la pelas)\\s+(\\d{1,2})(?:\\s+horas)?(?:\\s+e\\s+(meia|\\d{1,2}))?' + PER + '\\b(?!\\s*(?:reais|real|dias|minutos|min|vezes|x\\b|/))'), 'time'))) {
      const h = fixPeriod(+m[1], m[3]); const mi = m[2] === 'meia' ? 30 : (+m[2] || 0);
      if (okT(h, mi)) { r.start = hm(h, mi); return r; }
    }
    if ((m = c.take(new RegExp('\\b(\\d{1,2})\\s+(?:horas\\s+)?(?:da|de)\\s+(manha|tarde|noite|madrugada)\\b'), 'time'))) {
      const h = fixPeriod(+m[1], m[2]); if (okT(h, 0)) { r.start = hm(h, 0); return r; }
    }
    return null;
  }

  function findDuration(c) {
    let m;
    if ((m = c.take(/\b(?:por|durante|duracao de)\s+(?:uma|1)\s+hora\s+e\s+meia\b/, 'duration'))) return 90;
    if ((m = c.take(new RegExp('\\b(?:por|durante|duracao de|dura)\\s+' + NUM + '\\s*(horas?|h|minutos?|min)\\b'), 'duration'))) {
      const n = toNum(m[1]); if (n != null) return /^h/.test(m[2]) ? Math.round(n * 60) : Math.round(n);
    }
    return null;
  }

  function findReminder(c) {
    let m;
    const V = '(?:me\\s+)?(?:avisa|avise|avisar|lembra|lembre|lembrar|notifica|notifique|alerta|alerte)(?:-me)?(?:\\s+me)?';
    if ((m = c.take(new RegExp('\\b(?:e\\s+)?' + V + '\\s+(?:com\\s+)?' + NUM + '\\s*(horas?|h|minutos?|min|dias?|semanas?)\\s+antes\\b'), 'reminder'))) {
      const n = toNum(m[1]); const u = m[2];
      if (n != null) return { minutes: Math.round(n * (/^h/.test(u) ? 60 : /^d/.test(u) ? 1440 : /^s/.test(u) ? 10080 : 1)) };
    }
    if ((m = c.take(new RegExp('\\b(?:com\\s+)?(?:lembrete|aviso)\\s+(?:de\\s+)?' + NUM + '\\s*(horas?|h|minutos?|min|dias?)\\s+antes\\b'), 'reminder'))) {
      const n = toNum(m[1]); const u = m[2];
      if (n != null) return { minutes: Math.round(n * (/^h/.test(u) ? 60 : /^d/.test(u) ? 1440 : 1)) };
    }
    if ((m = c.take(new RegExp('\\b(?:e\\s+)?' + V + '(?=\\s*$|\\s*[,.])'), 'reminder'))) return { minutes: null };
    return null;
  }

  function findRecurrence(c) {
    let m;
    if ((m = c.take(/\b(?:todo dia|todos os dias|diariamente)\b(?!\s+\d)/, 'recurrence'))) return { rec: 'daily' };
    if ((m = c.take(/\b(?:toda|todas as)\s+(segunda|terca|quarta|quinta|sexta|sabado|domingo)s?(?:-feira|\s+feira)?s?\b/, 'recurrence'))) return { rec: 'weekly', wd: WD.indexOf(m[1]) };
    if ((m = c.take(/\b(?:todo|todos os)\s+(sabado|domingo)s?\b/, 'recurrence'))) return { rec: 'weekly', wd: WD.indexOf(m[1]) };
    if ((m = c.take(/\b(?:toda semana|todas as semanas|semanalmente)\b/, 'recurrence'))) return { rec: 'weekly' };
    if ((m = c.take(/\btodo dia\s+(\d{1,2})\b/, 'recurrence'))) return { rec: 'monthly', dom: +m[1] };
    if ((m = c.take(/\b(?:todo mes|todos os meses|mensalmente|por mes)\b/, 'recurrence'))) return { rec: 'monthly' };
    if ((m = c.take(/\b(?:todo ano|todos os anos|anualmente)\b/, 'recurrence'))) return { rec: 'yearly' };
    return null;
  }

  function parseMoney(str) {
    str = String(str).trim();
    if (/,/.test(str)) str = str.replace(/\./g, '').replace(',', '.');
    else if (/^\d{1,3}(\.\d{3})+$/.test(str)) str = str.replace(/\./g, '');
    const v = parseFloat(str);
    return isFinite(v) ? Math.round(v * 100) : null;
  }
  function findAmount(c) {
    let m;
    const N = '(\\d{1,3}(?:\\.\\d{3})+(?:,\\d{1,2})?|\\d+(?:[.,]\\d{1,2})?)';
    if ((m = c.take(new RegExp('(?:\\b(?:de|por|no valor de)\\s+)?r\\$\\s*' + N), 'amount'))) return parseMoney(m[1]);
    if ((m = c.take(new RegExp('(?:\\b(?:de|por|no valor de)\\s+)?\\b' + N + '\\s*(?:reais|real|conto|contos|pila|pilas)\\b(?:\\s+e\\s+(\\d{1,2})\\s+centavos)?'), 'amount'))) {
      let v = parseMoney(m[1]); if (v != null && m[2]) v += +m[2]; return v;
    }
    return null;
  }
  function findInstallments(c) {
    const m = c.take(/\b(?:em|parcelad[oa] em|dividid[oa] em)\s+(\d{1,2})\s*(?:x|vezes|parcelas)\b/, 'installments');
    return m ? +m[1] : null;
  }

  /* ---- categorias ---- */
  const EXP_CATS = {
    'Alimentação': ['almoco', 'almocei', 'jantar', 'jantei', 'lanche', 'cafe', 'mercado', 'supermercado', 'ifood', 'restaurante', 'padaria', 'comida', 'pizza', 'acai', 'feira', 'marmita', 'sorvete', 'hamburguer', 'refeicao', 'rango'],
    'Transporte': ['uber', '99', 'onibus', 'gasolina', 'combustivel', 'metro', 'passagem', 'taxi', 'estacionamento', 'pedagio', 'brt', 'trem', 'carro', 'moto'],
    'Moradia': ['aluguel', 'condominio', 'luz', 'energia', 'agua', 'internet', 'gas', 'iptu', 'casa'],
    'Saúde': ['farmacia', 'remedio', 'medico', 'dentista', 'exame', 'plano de saude', 'academia', 'psicologo', 'terapia'],
    'Educação': ['livro', 'livros', 'curso', 'inscricao', 'xerox', 'copia', 'material', 'congresso', 'apostila', 'mensalidade', 'taxa', 'artigo'],
    'Lazer': ['cinema', 'show', 'bar', 'viagem', 'passeio', 'ingresso', 'festa', 'jogo', 'cerveja'],
    'Assinaturas': ['netflix', 'spotify', 'assinatura', 'icloud', 'prime', 'disney', 'youtube', 'chatgpt', 'claude'],
    'Compras': ['roupa', 'loja', 'presente', 'shopee', 'amazon', 'mercado livre', 'sapato', 'celular', 'eletronico'],
    'Cuidados pessoais': ['cabelo', 'salao', 'manicure', 'cosmetico', 'perfume', 'barbeiro']
  };
  const INC_CATS = { 'Bolsa': ['bolsa', 'pibiti', 'pibic', 'capes', 'cnpq'], 'Salário': ['salario', 'pagamento', 'freela', 'freelance', 'aula', 'aulas'], 'Vendas': ['venda', 'vendi', 'encomenda', 'loja'], 'Presente': ['presente', 'pix da', 'pix do'] };
  const EV_CATS = {
    'Acadêmico': ['aula', 'prova', 'seminario', 'orientacao', 'defesa', 'congresso', 'laboratorio', 'lab', 'banca', 'qualificacao', 'palestra', 'simposio', 'disciplina', 'apresentacao', 'reuniao de grupo', 'experimento', 'coleta'],
    'Trabalho': ['reuniao', 'call', 'cliente', 'trabalho', 'entrevista', 'expediente', 'turma'],
    'Saúde': ['consulta', 'medico', 'dentista', 'exame', 'terapia', 'academia', 'vacina'],
    'Pessoal': ['aniversario', 'almoco', 'jantar', 'festa', 'viagem', 'voo', 'cinema', 'encontro']
  };
  function words(str) { return strip(String(str || '').toLowerCase()).split(/[^a-z0-9]+/).filter(w => w.length > 1); }
  function guessCat(text, table, learned) {
    const ws = words(text);
    if (learned) {
      const score = {};
      for (const w of ws) { const e = learned[w]; if (e) for (const k in e) score[k] = (score[k] || 0) + e[k]; }
      const best = Object.entries(score).sort((a, b) => b[1] - a[1])[0];
      if (best && best[1] >= 1) return { cat: best[0], learned: true };
    }
    const s = ' ' + ws.join(' ') + ' ';
    for (const cat in table) for (const k of table[cat]) if (s.includes(' ' + k + ' ')) return { cat };
    return null;
  }

  /* ---- intenções ---- */
  const RE = {
    query: /^(?:\s*)(?:(?:minhas\s+)?(?:tarefas?|prazos|agenda|gastos|despesas|editais|oportunidades|compromissos)\s+(?:atrasad\w*|vencid\w*|pendentes?|de hoje|de amanha|da semana|do mes|desta semana|deste mes|proxim\w*|abert\w*)|quais?|quanto|quantos|quantas|o que|oque|que (?:tenho|tem)|qual|tenho (?:algo|alguma|algum)|tem (?:algo|alguma)|mostra|mostre|me mostra|liste|lista|listar|como (?:esta|estao|anda|andam)|existe|ha algum|resumo)\b/,
    transfer: /\b(?:transferi|transferencia|transferir|paguei a fatura|pagar a fatura|pagamento da fatura|fatura do cartao paga|guardei na|guardei no|apliquei|resgatei)\b/,
    expense: /\b(?:gastei|paguei|comprei|gasto|despesa|torrei|custou|saiu por|pago)\b/,
    expenseFuture: /\b(?:pagar|vou pagar|vence|vencimento|boleto|conta de)\b/,
    income: /\b(?:recebi|ganhei|entrou|caiu|receita|salario|me pagaram|vendi)\b/,
    note: /^\s*(?:anota(?:r|e)?|nota|ideia|registra(?:r)? (?:a|uma) ideia)\b\s*:?/,
    opp: /\b(?:edital|editais|bolsa|bolsas|vaga|vagas|curso|congresso|concurso|selecao|processo seletivo|inscricoes|chamada publica|chamada|simposio|workshop|minicurso|estagio|especializacao|mestrado|doutorado|pos-doc|pos-doutorado|residencia|premio|oportunidade|olimpiada|hackathon|escola de verao|summer school)\b/,
    event: /\b(?:marca|marcar|marque|agenda|agendar|agende|reuniao|consulta|encontro|evento|compromisso|aula|prova|seminario|apresentacao|defesa|orientacao|palestra|banca|dentista|medico|exame|aniversario|almoco com|jantar com|viagem|voo|entrevista|call|qualificacao|festa|show|cinema)\b/,
    task: /\b(?:lembrar de|lembra de|lembre-me de|me lembra de|me lembre de|preciso|tenho que|tenho de|fazer|tarefa|entregar|enviar|mandar|ligar|comprar|pagar|estudar|ler|revisar|escrever|terminar|finalizar|submeter|responder|imprimir|organizar|preparar|resolver|corrigir|agendar|marcar)\b/,
    prioHigh: /\b(?:urgente|importante|prioridade alta|alta prioridade|prioritario|asap)\b/,
    prioLow: /\b(?:prioridade baixa|baixa prioridade|sem pressa|quando der)\b/
  };

  function parseQuery(c) {
    const s = c.s; const today = c.today; let range = null, label = '';
    const wkEnd = addDays(today, (7 - today.getDay()) % 7);
    if (/\bhoje\b/.test(s)) { range = [today, today]; label = 'hoje'; }
    else if (/\bamanha\b/.test(s)) { range = [addDays(today, 1), addDays(today, 1)]; label = 'amanhã'; }
    else if (/\b(?:semana que vem|proxima semana)\b/.test(s)) { const st = addDays(wkEnd, 1); range = [st, addDays(st, 6)]; label = 'na próxima semana'; }
    else if (/\b(?:esta|essa|nesta|nessa|da|na)?\s*semana\b/.test(s)) { range = [today, wkEnd]; label = 'esta semana'; }
    else if (/\b(?:mes passado)\b/.test(s)) { range = [new Date(today.getFullYear(), today.getMonth() - 1, 1), new Date(today.getFullYear(), today.getMonth(), 0)]; label = 'no mês passado'; }
    else if (/\b(?:mes que vem|proximo mes)\b/.test(s)) { range = [new Date(today.getFullYear(), today.getMonth() + 1, 1), new Date(today.getFullYear(), today.getMonth() + 2, 0)]; label = 'no próximo mês'; }
    else if (/\b(?:este|esse|neste|nesse|do|no)?\s*mes\b/.test(s)) { range = [new Date(today.getFullYear(), today.getMonth(), 1), new Date(today.getFullYear(), today.getMonth() + 1, 0)]; label = 'este mês'; }
    else { const m = s.match(/\bproximos?\s+(\d+)\s+dias\b/); if (m) { range = [today, addDays(today, +m[1])]; label = `nos próximos ${m[1]} dias`; }
      else { const d = findDate(new Ctx(c.t, c.now)); if (d) { range = [d.date, d.date]; label = `em ${WD_PT[d.date.getDay()]}, ${d.date.getDate()}/${d.date.getMonth() + 1}`; } } }
    let topic = 'agenda';
    if (/\b(?:gastei|gasto|gastos|despesas?|gastando)\b/.test(s)) topic = 'gastos';
    else if (/\b(?:recebi|receitas?|ganhei|entrou|entradas)\b/.test(s)) topic = 'receitas';
    else if (/\b(?:saldo|sobrou|balanco|financas)\b/.test(s)) topic = 'saldo';
    else if (RE.opp.test(s) || /\b(?:encerram|encerra|fecham|terminam inscricoes)\b/.test(s)) topic = 'oportunidades';
    else if (/\b(?:atrasad[ao]s?|vencid[ao]s?|pendentes?|esqueci)\b/.test(s)) topic = 'atrasadas';
    else if (/\b(?:tarefas?|afazeres|fazer)\b/.test(s)) topic = 'tarefas';
    else if (/\b(?:prazos?|entregas?)\b/.test(s)) topic = 'prazos';
    else if (/\b(?:leituras?|artigos?|ler)\b/.test(s)) topic = 'leituras';
    else if (/\b(?:caixa de entrada|pendente de classificar)\b/.test(s)) topic = 'entrada';
    else if (/\b(?:habitos?)\b/.test(s)) topic = 'habitos';
    let category = null;
    const cm = c.t.match(/\b(?:com|em|de)\s+([a-zà-ú][a-zà-ú\s]{2,30}?)\s*(?:\?|$|\b(?:este|esse|neste|nesse|no|na|hoje|semana|mes)\b)/i);
    if ((topic === 'gastos' || topic === 'receitas') && cm) category = cm[1].trim();
    return { intent: 'query', topic, range: range && range.map(ymd), label, category, text: c.t };
  }

  function parse(text, now = new Date(), learned = null, opts = {}) {
    text = String(text || '').trim();
    if (!text) return { intent: 'empty' };
    const c = new Ctx(text, now);
    const s = c.s;
    const force = opts.force || null;
    const lines = text.split(/\n+/).filter(Boolean);
    const url = (text.match(/https?:\/\/[^\s<>"']+/) || [])[0] || null;

    let intent = force;
    if (!intent) {
      if (RE.query.test(s) || (/\?\s*$/.test(s) && !RE.event.test(s.split(/\s/)[0]))) intent = 'query';
      else if (RE.note.test(s)) intent = 'note';
      else if (RE.transfer.test(s) && /\d/.test(s)) intent = 'transfer';
      else if (RE.income.test(s) && /\d/.test(s)) intent = 'income';
      else if (RE.expense.test(s) && /\d/.test(s)) intent = 'expense';
      else if (RE.opp.test(s) && (lines.length > 1 || url || /inscri|edital|prazo|salva|oportunidade|vaga|bolsa/.test(s)) && !/^\s*(?:marca|marcar|agenda|agendar)\b/.test(s)) intent = 'opportunity';
      else if (RE.expenseFuture.test(s) && /\b(?:r\$|reais|real)\b|\d+,\d{2}/.test(s)) intent = 'expense';
      else if (RE.event.test(s)) intent = 'event';
      else if (RE.task.test(s)) intent = 'task';
      else if (/\d{1,2}(?:h|:\d{2})/.test(s) || /\b(?:as|pelas)\s+\d{1,2}\b/.test(s)) intent = 'event';
      else if (url) intent = 'link';
      else intent = 'unknown';
    }
    if (intent === 'query') return parseQuery(c);
    if (intent === 'opportunity') return parseOpportunity(text, now);

    const out = { intent, fields: {}, missing: [], uncertain: [], evidence: c.ev, text, confidence: 0.5 };
    const f = out.fields;

    if (intent === 'expense' || intent === 'income' || intent === 'transfer') {
      const inst = findInstallments(c);
      f.amountCents = findAmount(c);
      if (f.amountCents == null) {
        const m = c.take(/\b(\d+(?:[.,]\d{1,2})?)\b/, 'amount');
        if (m) { f.amountCents = parseMoney(m[1]); out.uncertain.push(`valor “${m.orig}” entendido como R$ ${(f.amountCents / 100).toFixed(2).replace('.', ',')}`); }
      }
      const d = findDate(c, { past: true });
      f.date = d ? ymd(d.date) : ymd(c.today);
      if (!d) c.ev.date = 'sem data — usei hoje';
      if (d && d.uncertain) out.uncertain.push(d.uncertain);
      if (inst && inst > 1) f.installments = inst;
      f.kind = intent === 'expense' ? 'despesa' : intent === 'income' ? 'receita' : 'transferencia';
      f.status = (intent === 'expense' && d && d.date > c.today) || /\b(?:vou pagar|pagar|vence)\b/.test(s) && !/\bpaguei\b/.test(s) ? 'previsto' : 'realizado';
      f.description = c.rest() || (intent === 'income' ? 'Receita' : 'Despesa');
      const g2 = guessCat(f.description + ' ' + text, intent === 'income' ? INC_CATS : EXP_CATS, learned);
      if (intent !== 'transfer') {
        if (g2) { f.category = g2.cat; if (g2.learned) c.ev.category = 'aprendido com suas correções'; }
        else { f.category = 'Outros'; out.uncertain.push('categoria não identificada — usei “Outros”'); }
      }
      if (f.amountCents == null) out.missing.push('amountCents');
      out.confidence = f.amountCents != null ? (g2 ? 0.9 : 0.75) : 0.4;
      return out;
    }

    // evento / tarefa / nota
    const rem = findReminder(c);
    const rec = findRecurrence(c);
    const dur = findDuration(c);
    const tm = findTimes(c);
    const d = findDate(c);
    if (RE.prioHigh.test(s)) { f.priority = 3; c.take(RE.prioHigh); }
    else if (RE.prioLow.test(s)) { f.priority = 1; c.take(RE.prioLow); }

    if (intent === 'task' && tm && !d && RE.event.test(s)) intent = out.intent = 'event';
    if (intent === 'unknown' && (d || tm)) intent = out.intent = tm ? 'event' : 'task';

    let date = d ? d.date : null;
    if (!date && rec && rec.wd != null) date = nextWeekday(c.today, rec.wd, true);
    if (!date && rec && rec.dom) { date = validDate(c.today.getFullYear(), c.today.getMonth(), rec.dom); if (date && date < c.today) date = new Date(c.today.getFullYear(), c.today.getMonth() + 1, rec.dom); }
    if (!date && rec && rec.rec === 'daily') date = c.today;
    if (d && d.uncertain) out.uncertain.push(d.uncertain);
    if (rec) f.recurrence = rec.rec;

    const title = c.rest();
    f.title = title;

    if (intent === 'event') {
      f.date = date ? ymd(date) : null;
      if (!f.date && tm) { // horário sem data: hoje se ainda não passou, senão amanhã — sinalizado
        const [h, mi] = tm.start.split(':').map(Number);
        const cand = new Date(c.today.getFullYear(), c.today.getMonth(), c.today.getDate(), h, mi);
        const dd = cand > now ? c.today : addDays(c.today, 1);
        f.date = ymd(dd); out.uncertain.push(`sem data — considerei ${cand > now ? 'hoje' : 'amanhã'} (${dd.getDate()}/${dd.getMonth() + 1})`);
      }
      f.allDay = !tm;
      if (tm) {
        f.start = tm.start;
        if (tm.end) f.end = tm.end;
        else if (dur) { const [h, mi] = tm.start.split(':').map(Number); const t2 = h * 60 + mi + dur; f.end = hm(Math.floor(t2 / 60) % 24, t2 % 60); }
        else out.missing.push('end');
      }
      if (rem) { if (rem.minutes != null) f.reminders = [rem.minutes]; else { f.reminders = null; out.missing.push('reminders'); } }
      if (!f.date) out.missing.push('date');
      if (!f.title) out.missing.push('title');
      const g3 = guessCat(text, EV_CATS, null); f.category = g3 ? g3.cat : 'Pessoal';
      out.confidence = (f.date ? 0.35 : 0) + (tm ? 0.3 : 0.1) + (f.title ? 0.25 : 0) + (out.missing.length ? 0 : 0.1);
      return out;
    }
    if (intent === 'task' || intent === 'unknown' || intent === 'link') {
      if (intent !== 'task') out.intent = intent;
      f.due = date ? ymd(date) : null;
      if (tm) f.dueTime = tm.start;
      if (dur) f.duration = dur;
      if (rem && rem.minutes != null) f.reminders = [rem.minutes];
      if (!f.title) out.missing.push('title');
      if (url) f.url = url;
      out.confidence = intent === 'task' ? (f.title ? 0.85 : 0.4) : 0.3;
      return out;
    }
    if (intent === 'note') {
      const body = text.replace(/^\s*(?:anota(?:r|e)?|nota|ideia|registra(?:r)? (?:a|uma) ideia)\s*:?\s*(?:que\s+)?/i, '');
      f.body = body; f.title = body.split('\n')[0].slice(0, 70);
      out.confidence = 0.9;
      return out;
    }
    return out;
  }

  /* ---- oportunidades (texto colado, print transcrito, link) ---- */
  function parseOpportunity(text, now = new Date()) {
    const t = text.normalize('NFC');
    const s = strip(t).toLowerCase();
    const f = {}; const missing = []; const ev = {};
    const today = day0(now);
    const url = (t.match(/https?:\/\/[^\s<>"')]+/) || [])[0];
    if (url) f.url = url.replace(/[.,;]+$/, '');
    const lines = t.split(/\n+/).map(x => x.trim()).filter(x => x && !/^https?:\/\//.test(x));
    let first = (lines[0] || '').replace(/^(?:salva(?:r)?|oportunidade)\s*:?\s*/i, '');
    f.title = first.length > 140 ? first.slice(0, 137) + '…' : first;
    const kinds = [['Edital', /\bedita(l|is)\b|\bchamada\b/], ['Bolsa', /\bbolsas?\b/], ['Congresso', /\bcongresso|simposio|encontro nacional|jornada\b/], ['Concurso', /\bconcurso\b/], ['Vaga', /\bvagas?\b|\bestagio\b|\bemprego\b/], ['Curso', /\bcurso|minicurso|workshop|escola de verao|summer school|especializacao\b/], ['Pós-graduação', /\bmestrado|doutorado|pos-graduacao|pos-doc|residencia\b/], ['Prêmio', /\bpremio\b/]];
    for (const [k, re] of kinds) if (re.test(s)) { f.kind = k; break; }
    if (!f.kind) f.kind = 'Outro';
    // datas com contexto
    const dates = [];
    const reD = new RegExp('(\\d{1,2})/(\\d{1,2})(?:/(\\d{2,4}))?|(\\d{1,2})\\s+de\\s+(' + MON_RE + ')\\.?(?:\\s+de\\s+(\\d{4}))?', 'g');
    let m;
    while ((m = reD.exec(s))) {
      let y, mo, d;
      if (m[1]) { d = +m[1]; mo = +m[2] - 1; y = m[3] ? +m[3] : null; }
      else { d = +m[4]; mo = monthIdx(m[5]); y = m[6] ? +m[6] : null; }
      if (y != null && y < 100) y += 2000;
      let dt = validDate(y || today.getFullYear(), mo, d);
      if (dt && y == null && dt < addDays(today, -60)) dt = validDate(today.getFullYear() + 1, mo, d);
      if (!dt) continue;
      const ctx = s.slice(Math.max(0, m.index - 60), m.index);
      dates.push({ d: dt, ctx, raw: t.slice(m.index, m.index + m[0].length) });
    }
    const pick = (re, field) => { for (let i = dates.length - 1; i >= 0; i--) { const x = dates[i]; const lastLine = x.ctx.split(/\n/).pop(); if (re.test(lastLine)) { f[field] = ymd(x.d); ev[field] = x.raw; x.used = true; return; } } };
    pick(/inscri|prazo|ate |submiss|envio|candidatura|encerra/, 'deadline');
    pick(/prova|exame|avaliacao/, 'examDate');
    pick(/entrevista/, 'interviewDate');
    pick(/resultado|divulga/, 'resultDate');
    pick(/inicio|comeca|aulas|realiza|acontece|periodo|evento|dias?\s/, 'startDate');
    if (!f.deadline) { const un = dates.filter(x => !x.used); if (un.length === 1 && !f.startDate) { f.deadline = ymd(un[0].d); ev.deadline = un[0].raw + ' (sem contexto claro)'; } }
    if (/\b(?:gratuito|gratuita|gratis|sem custo|sem taxa|isento)\b/.test(s)) f.cost = 'Gratuito';
    else { const mm = t.match(/R\$\s*\d[\d.,]*/); if (mm) f.cost = mm[0]; }
    if (/\b(?:hibrido|hibrida)\b/.test(s)) f.modality = 'Híbrido';
    else if (/\b(?:online|on-line|remoto|remota|ead|a distancia|virtual)\b/.test(s)) f.modality = 'Online';
    else if (/\bpresencial\b/.test(s)) f.modality = 'Presencial';
    const inst = t.match(/\b(?:Instituto|Universidade|Faculdade|Fundação|Centro|Hospital|Laboratório|Escola|Sociedade|Secretaria|Ministério|Programa)\s+[A-ZÀ-Ú][^\n,.;:()–—|]{2,70}|\b(?:Fiocruz|Butantan|Adolfo Lutz|Embrapa|CNPq|CAPES|FAPESP|FAPERN|Fapesp|USP|Unicamp|Unesp|Unifesp|UFRN|UFMG|UFRJ|UFPE|UFC|UFBA|UnB|UFPR|UFRGS|UFSC|IAL|SBP|Rebrapi|OMS|OPAS|Google|Microsoft)\b/);
    if (inst) f.institution = inst[0].trim();
    const loc = t.match(/\b(?:local|onde|cidade)\s*:\s*([^\n]{2,80})/i); if (loc) f.location = loc[1].trim();
    const req = lines.filter(l => /requisit|publico-alvo|público-alvo|quem pode|elegib|exig/i.test(l)); if (req.length) f.requirements = req.join('\n');
    const mail = t.match(/[\w.+-]+@[\w-]+\.[\w.]+/); if (mail) f.contact = mail[0];
    f.evidence = text;
    for (const k of ['title', 'institution', 'deadline']) if (!f[k]) missing.push(k);
    return { intent: 'opportunity', fields: f, missing, uncertain: ev.deadline && /sem contexto/.test(ev.deadline) ? ['prazo deduzido da única data do texto — confira'] : [], evidence: ev, text, confidence: f.deadline && f.title ? 0.8 : 0.5 };
  }

  const API = { parse, parseOpportunity, guessCat, words, EXP_CATS, INC_CATS, EV_CATS, ymd, parseMoney, strip };
  if (typeof module !== 'undefined') module.exports = API; else g.MVParser = API;
})(typeof window !== 'undefined' ? window : globalThis);
