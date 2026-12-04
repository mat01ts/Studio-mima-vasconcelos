/* =====================================================================
   Agenda: dia (grade por horário e profissional), semana, mês,
   agendamentos, bloqueios, aniversariantes, busca e lembretes.
   ===================================================================== */
(function () {
'use strict';
var db = M.db, esc = M.esc, IC = M.IC;
var PPM = 1.5; // pixels por minuto na grade

function st() {
  var s = M.state.ag || (M.state.ag = { date: M.today() });
  return s;
}
function proSel() { return M.ui('agPro') || 'all'; }
function visiblePros() {
  var all = M.pros(), sel = proSel();
  if (!db.isAdmin() && db.me() && db.me().proId) { var mine = all.filter(function (p) { return p.id === db.me().proId; }); if (sel !== 'all') return mine.length ? mine : all; }
  if (sel === 'all') return all;
  var p = all.filter(function (x) { return x.id === sel; }); return p.length ? p : all;
}
function showCancelled() { return !!M.ui('agCancel'); }
function apptsOn(date, ids) {
  var sc = showCancelled();
  return db.list('appt').filter(function (a) { return a.date === date && ids.indexOf(a.proId) >= 0 && (sc || a.status !== 'cancelado'); });
}
function clientAppts(list) { return list.filter(function (a) { return a.type !== 'bloqueio' && a.status !== 'cancelado'; }); }

/* ---------------- cabeçalho: semana + profissionais ---------------- */
function pre() {
  var s = st(), d = s.date, ws = M.weekStart(d), ids = visiblePros().map(function (p) { return p.id; }), td = M.today();
  var days = [];
  for (var i = 0; i < 7; i++) {
    var ds = M.addDays(ws, i), n = clientAppts(apptsOn(ds, ids)).length, hol = M.holiday(ds);
    var dots = ''; for (var k = 0; k < Math.min(n, 4); k++) dots += '<i' + (k === 3 ? ' class="g"' : '') + '></i>';
    days.push('<button class="' + (ds === d ? 'on ' : '') + (ds === td ? 'today ' : '') + (hol ? 'hol' : '') + '" data-a="ag-day" data-d="' + ds + '" aria-label="' + esc(M.dlong(ds)) + (n ? ', ' + n + ' agendamentos' : '') + '"><small>' + M.WK3[i] + '</small><b>' + M.pd(ds).getDate() + '</b><span class="dots">' + dots + '</span></button>');
  }
  var pros = M.pros(), sel = proSel();
  var chips = pros.length > 1 && (db.isAdmin() || !db.cloud) ? '<div class="ag-pros"><button class="chip' + (sel === 'all' ? ' on' : '') + '" data-a="ag-pro" data-id="all">Todas</button>' + pros.map(function (p) { return '<button class="chip' + (sel === p.id ? ' on' : '') + '" data-a="ag-pro" data-id="' + esc(p.id) + '"><i class="dot" style="background:' + esc(sel === p.id ? '#fff' : p.color) + '"></i>' + esc(M.first(p.name)) + '</button>'; }).join('') + '</div>' : '';
  var dd = M.pd(d);
  return '<div class="ag-head"><div class="ag-head-in"><div class="ag-month"><button class="ib" data-a="ag-week" data-n="-7" aria-label="Semana anterior">' + IC.back + '</button><b>' + M.cap(M.MONL[dd.getMonth()]) + ' <span>' + dd.getFullYear() + '</span></b>' + (d !== td ? '<button class="ag-today" data-a="ag-day" data-d="' + td + '">Hoje</button>' : '') + '<button class="ib" data-a="ag-week" data-n="7" aria-label="Próxima semana">' + IC.next + '</button></div><div class="wk">' + days.join('') + '</div>' + chips + '</div></div>';
}

/* ---------------- grade do dia ---------------- */
function layout(evts) {
  // distribui eventos sobrepostos em colunas lado a lado
  var sorted = evts.slice().sort(function (a, b) { return M.tmin(a.start) - M.tmin(b.start) || M.tmin(b.end) - M.tmin(a.end); });
  var clusters = [], cur = null, curEnd = -1;
  sorted.forEach(function (e) {
    var s = M.tmin(e.start), en = Math.max(M.tmin(e.end), s + 15);
    if (!cur || s >= curEnd) { cur = []; clusters.push(cur); curEnd = en; } else curEnd = Math.max(curEnd, en);
    cur.push(e);
  });
  var out = [];
  clusters.forEach(function (cl) {
    var lanes = [];
    cl.forEach(function (e) {
      var s = M.tmin(e.start), placed = false;
      for (var i = 0; i < lanes.length; i++) if (lanes[i] <= s) { lanes[i] = Math.max(M.tmin(e.end), s + 15); out.push({ e: e, lane: i, cl: cl }); placed = true; break; }
      if (!placed) { lanes.push(Math.max(M.tmin(e.end), s + 15)); out.push({ e: e, lane: lanes.length - 1, cl: cl }); }
    });
    cl.n = lanes.length;
  });
  return out.map(function (x) { return { e: x.e, lane: x.lane, n: x.cl.n }; });
}
function range(date, pros, appts) {
  var hs = pros.map(function (p) { return M.hoursFor(p.id, date); }).filter(Boolean);
  var s = hs.length ? Math.min.apply(null, hs.map(function (h) { return M.tmin(h[0]); })) : 8 * 60;
  var e = hs.length ? Math.max.apply(null, hs.map(function (h) { return M.tmin(h[1]); })) : 19 * 60;
  appts.forEach(function (a) { s = Math.min(s, M.tmin(a.start)); e = Math.max(e, M.tmin(a.end)); });
  return [Math.floor(s / 60) * 60, Math.min(24 * 60, Math.ceil(e / 60) * 60)];
}
function evHtml(x, r0) {
  var a = x.e, s = M.tmin(a.start), en = Math.max(M.tmin(a.end), s + 15), h = (en - s) * PPM;
  var w = 100 / x.n, left = x.lane * w;
  var cls = 'ev ' + (a.type === 'bloqueio' ? 'bloqueio' : a.status) + (h < 40 ? ' short' : '');
  var tags = '';
  if (a.source === 'online') tags += '<i>' + (a.seen ? 'ON' : 'NOVO') + '</i>';
  var cmd = a.comandaId && db.get('comanda', a.comandaId); if (cmd && cmd.status === 'fechada') tags += '<i>PAGO</i>';
  var title = a.type === 'bloqueio' ? (a.title || 'Bloqueio') : (a.clientName || 'Cliente');
  var sub = a.type === 'bloqueio' ? (a.allDay ? 'Dia inteiro' : a.start + ' – ' + a.end) : M.apptSvcs(a);
  return '<button class="' + cls + '" data-a="ap-open" data-id="' + esc(a.id) + '" style="top:' + ((s - r0) * PPM + 1) + 'px;height:' + (h - 2) + 'px;left:calc(' + left + '% + 3px);width:calc(' + w + '% - 6px)" aria-label="' + esc(a.start + ' ' + title + ' ' + sub) + '">' +
    (tags ? '<span class="tags">' + tags + '</span>' : '') + (h >= 40 ? '<span class="tm">' + a.start + ' – ' + a.end + '</span><b>' + esc(title) + '</b><span>' + esc(sub) + '</span>' : '<b>' + a.start + ' ' + esc(title) + '</b> <span>· ' + esc(sub) + '</span>') + '</button>';
}
function vDay() {
  var s = st(), date = s.date, pros = visiblePros();
  if (!pros.length) return M.empty('Bem-vinda', 'Cadastre as profissionais para começar a usar a agenda.', '<button class="btn pri" data-a="go" data-to="equipe">Cadastrar profissionais</button>');
  var ids = pros.map(function (p) { return p.id; }), all = apptsOn(date, ids);
  var r = range(date, pros, all), r0 = r[0], r1 = r[1], H = (r1 - r0) * PPM;
  var hol = M.holiday(date), closed = M.closedName(date);
  var ca = clientAppts(all), prev = M.sum(ca, M.apptValue);
  var online = db.list('appt').filter(function (a) { return a.source === 'online' && !a.seen && a.status !== 'cancelado' && a.date >= M.today(); });
  var info = '<div class="ag-info"><span><b>' + M.cap(M.dlong(date)) + '</b></span><span>' + (hol ? '<span class="hol-chip">' + esc(hol) + '</span> ' : '') + (closed ? '<span class="pill grey">' + esc(closed) + '</span> ' : '') + (ca.length ? ca.length + (ca.length === 1 ? ' atendimento' : ' atendimentos') + ' · <b>' + M.brl0(prev) + '</b>' : 'Sem atendimentos') + '</span></div>';
  var reqs = M.newRequests().length;
  var banner = reqs ? '<div style="padding:8px 8px 0;max-width:1180px;margin:0 auto"><button class="banner rose" data-a="go" data-to="pedidos"><span class="li-ic gold">' + IC.calchk + '</span><span class="grow"><b>' + reqs + (reqs === 1 ? ' pedido de agendamento' : ' pedidos de agendamento') + '</b><small>Clientes do catálogo esperando sua resposta</small></span>' + M.chev + '</button></div>' : '';
  banner += online.length ? '<div style="padding:8px 8px 0;max-width:1180px;margin:0 auto"><button class="banner rose" data-a="ag-online"><span class="li-ic gold">' + IC.link + '</span><span class="grow"><b>' + online.length + (online.length === 1 ? ' novo agendamento online' : ' novos agendamentos online') + '</b><small>Toque para confirmar ou recusar</small></span>' + M.chev + '</button></div>' : '';

  var times = '';
  for (var m = r0; m <= r1; m += 60) times += '<span style="top:' + ((m - r0) * PPM) + 'px">' + M.hhmm(m) + '</span>';
  var lines = '';
  for (var t = r0; t < r1; t += 30) lines += '<div class="g-line' + (t % 60 ? ' half' : '') + '" style="top:' + ((t - r0) * PPM) + 'px"></div>';
  var nowLine = '';
  if (date === M.today()) { var nm = M.nowMin(); if (nm >= r0 && nm <= r1) nowLine = '<div class="g-now" style="top:' + ((nm - r0) * PPM) + 'px"></div>'; }

  var cols = pros.map(function (p) {
    var hrs = M.isWorkday(p.id, date) ? M.hoursFor(p.id, date) : null, off = '';
    if (!hrs) off = '<div class="g-off" style="top:0;height:' + H + 'px"></div>';
    else {
      var a0 = M.tmin(hrs[0]), a1 = M.tmin(hrs[1]);
      if (a0 > r0) off += '<div class="g-off" style="top:0;height:' + ((a0 - r0) * PPM) + 'px"></div>';
      if (a1 < r1) off += '<div class="g-off" style="top:' + ((a1 - r0) * PPM) + 'px;height:' + ((r1 - a1) * PPM) + 'px"></div>';
      M.proBreaks(p).forEach(function (b) { off += '<div class="g-off" style="top:' + ((M.tmin(b.start) - r0) * PPM) + 'px;height:' + ((M.tmin(b.end) - M.tmin(b.start)) * PPM) + 'px"></div>'; });
    }
    var evs = layout(all.filter(function (a) { return a.proId === p.id; })).map(function (x) { return evHtml(x, r0); }).join('');
    return '<div class="g-col" data-a="ag-slot" data-pro="' + esc(p.id) + '" data-r0="' + r0 + '" style="height:' + H + 'px">' + lines + off + evs + nowLine + '</div>';
  }).join('');
  var names = pros.length > 1 ? '<div class="g-names">' + pros.map(function (p) { return '<div class="g-colname"><i style="background:' + esc(p.color) + '"></i>' + esc(M.first(p.name)) + '</div>'; }).join('') + '</div>' : '';
  return banner + info + names + '<div class="grid" id="grid" style="height:' + (H + 30) + 'px"><div class="g-times" style="height:' + H + 'px">' + times + '</div><div class="g-cols">' + cols + '</div></div>';
}

function topActions() {
  var td = M.today().slice(5), bd = db.list('client').filter(function (c) { return c.birth && c.birth.slice(5) === td; }).length;
  var rq = M.newRequests().length;
  return (rq ? '<button class="ib" data-a="go" data-to="pedidos" aria-label="Pedidos de agendamento">' + IC.calchk + '<span class="badge">' + rq + '</span></button>' : '') +
    '<button class="ib" data-a="ag-bday" aria-label="Aniversariantes">' + IC.cake + (bd ? '<span class="badge gold">' + bd + '</span>' : '') + '</button>' +
    '<button class="ib" data-a="ag-search" aria-label="Buscar">' + IC.search + '</button>' +
    '<button class="ib" data-a="ag-overview" aria-label="Calendário semanal e mensal">' + IC.cal + '</button>' +
    '<button class="ib" data-a="ag-more" aria-label="Mais opções">' + IC.dots + '</button>';
}

M.route('agenda', {
  title: 'Agenda', flush: true, fab: 'ap-new', tab: 'agenda',
  actions: topActions, pre: pre,
  render: function (ctx) {
    if (ctx.params[0] && /^\d{4}-\d{2}-\d{2}$/.test(ctx.params[0])) st().date = ctx.params[0];
    return vDay();
  },
  after: function (ctx, changed) {
    var g = M.$('#grid'); if (!g) return;
    if (changed || st().scroll) {
      st().scroll = false;
      var col = M.$('.g-col'), r0 = col ? +col.dataset.r0 : 480, date = st().date;
      var ids = visiblePros().map(function (p) { return p.id; }), first = clientAppts(apptsOn(date, ids)).sort(M.by('start'))[0];
      var target = date === M.today() ? M.nowMin() - 60 : first ? M.tmin(first.start) - 30 : r0;
      var top = g.getBoundingClientRect().top + window.scrollY - 230 + Math.max(0, (target - r0) * PPM);
      window.scrollTo(0, Math.max(0, top));
    }
    // deslizar para trocar de dia
    var sx = 0, sy = 0, t0 = 0;
    g.addEventListener('touchstart', function (e) { sx = e.touches[0].clientX; sy = e.touches[0].clientY; t0 = Date.now(); }, { passive: true });
    g.addEventListener('touchend', function (e) {
      var dx = e.changedTouches[0].clientX - sx, dy = e.changedTouches[0].clientY - sy;
      if (Math.abs(dx) > 70 && Math.abs(dx) > Math.abs(dy) * 1.8 && Date.now() - t0 < 600) setDay(M.addDays(st().date, dx < 0 ? 1 : -1));
    }, { passive: true });
  }
});
function setDay(d) { st().date = d; st().scroll = true; M.go('agenda/' + d, true); }
M.act['ag-day'] = function (el) { setDay(el.dataset.d); };
M.act['ag-week'] = function (el) { setDay(M.addDays(st().date, +el.dataset.n)); };
M.act['ag-pro'] = function (el) { M.ui('agPro', el.dataset.id); M.render(); };
M.act['ag-slot'] = function (el, e) {
  var r = el.getBoundingClientRect(), r0 = +el.dataset.r0, step = M.cfg().step || 30;
  var m = r0 + Math.floor(((e.clientY - r.top) / PPM) / step) * step;
  apptForm({ proId: el.dataset.pro, date: st().date, start: M.hhmm(m) });
};
M.act['ap-new'] = function () {
  var sel = proSel(), p = sel !== 'all' ? sel : (db.me() && db.me().proId) || (M.pros()[0] || {}).id;
  var d = st().date, now = M.nowMin(), step = M.cfg().step || 30;
  var start = d === M.today() ? M.hhmm(Math.ceil((now + 1) / step) * step) : ((M.hoursFor(p, d) || ['09:00'])[0]);
  apptForm({ proId: p, date: d, start: start });
};
M.act['ag-more'] = function (el) {
  M.menu(el, [
    { label: 'Novo agendamento', value: 'new', icon: 'plus' },
    { label: 'Bloquear horário', value: 'block', icon: 'ban' },
    { label: 'Lembretes de amanhã', value: 'rem', icon: 'chat' },
    { label: (showCancelled() ? 'Ocultar' : 'Mostrar') + ' cancelados', value: 'cancel', icon: 'eye' },
    { label: 'Ir para data…', value: 'goto', icon: 'cal' },
    { label: 'Imprimir dia', value: 'print', icon: 'print' }
  ]).then(function (v) {
    if (v === 'new') M.act['ap-new']();
    if (v === 'block') apptForm({ type: 'bloqueio', proId: proSel() !== 'all' ? proSel() : (M.pros()[0] || {}).id, date: st().date, start: '12:00', end: '13:00' });
    if (v === 'rem') reminders();
    if (v === 'cancel') { M.ui('agCancel', !showCancelled()); M.render(); }
    if (v === 'goto') { var s = M.sheet({ title: 'Ir para data', body: '<form data-f="ag-goto">' + M.f.date('Data', 'date', st().date) + '<button class="btn pri block">Abrir</button></form>' }); }
    if (v === 'print') window.print();
  });
};
M.forms['ag-goto'] = function (f, d, s) { if (d.date) { s.close(); setDay(d.date); } };

/* ---------------- visão semanal / mensal ---------------- */
function chipsFor(ds, ids, max) {
  var hol = M.holiday(ds), out = [];
  if (hol) out.push('<span class="mo-c hol">' + esc(hol) + '</span>');
  var list = apptsOn(ds, ids).filter(function (a) { return a.status !== 'cancelado'; }).sort(M.by('start'));
  var shown = max ? list.slice(0, max) : list;
  shown.forEach(function (a) {
    var label = a.type === 'bloqueio' ? (a.title || 'Bloqueio') : (a.clientName || 'Cliente') + (a.items && a.items[0] ? ' - ' + a.items[0].name : '');
    out.push('<span class="mo-c ' + (a.type === 'bloqueio' ? 'bloqueio' : a.status) + '" title="' + esc(a.start + ' ' + label) + '">' + esc(label) + '</span>');
  });
  if (max && list.length > max) out.push('<span class="mo-c more">+' + (list.length - max) + '</span>');
  return out.join('');
}
function overviewBody(o) {
  var ids = o.pro === 'all' ? M.pros().map(function (p) { return p.id; }) : [o.pro], td = M.today();
  var pname = o.pro === 'all' ? 'Todas' : M.first((M.pro(o.pro) || {}).name);
  var head = '<div class="row" style="flex-wrap:wrap;gap:10px;margin-bottom:10px"><div class="seg"><button class="' + (o.mode === 'semanal' ? 'on' : '') + '" data-a="ov-mode" data-v="semanal">Semanal</button><button class="' + (o.mode === 'mensal' ? 'on' : '') + '" data-a="ov-mode" data-v="mensal">Mensal</button></div><span class="grow"></span><button class="chip" data-a="ov-pro">' + esc(pname) + ' ' + IC.down.replace('class="ic"', 'class="ic" style="width:16px;height:16px"') + '</button></div>' +
    '<div class="row" style="gap:18px;margin:4px 2px 8px"><label class="ck"><input type="radio" name="ovv" data-c="ov-view" value="contador"' + (o.view === 'contador' ? ' checked' : '') + '>Visão Contador</label><label class="ck"><input type="radio" name="ovv" data-c="ov-view" value="nomes"' + (o.view === 'nomes' ? ' checked' : '') + '>Visão Nomes</label></div>';
  var nav, grid = '';
  var wkh = '<div class="mo-w">' + M.WK3.map(function (w, i) { return '<span>' + w + '</span>'; }).join('') + '</div>';
  function cell(ds, out) {
    var n = clientAppts(apptsOn(ds, ids)).length, body;
    if (o.view === 'contador') body = (M.holiday(ds) ? '<span class="mo-c hol">' + esc(M.holiday(ds)) + '</span>' : '') + (n ? '<span class="mo-n' + (n < 3 ? ' lo' : '') + '">' + n + '</span>' : '');
    else body = chipsFor(ds, ids, o.mode === 'mensal' ? 4 : 0);
    return '<button class="mo-d' + (out ? ' out' : '') + (ds === td ? ' td' : '') + '" data-a="ov-day" data-d="' + ds + '"><b>' + (M.pd(ds).getDate() === 1 && o.mode === 'mensal' ? M.pd(ds).getDate() + ' ' + M.MON[M.pd(ds).getMonth()] : M.pd(ds).getDate()) + '</b>' + body + '</button>';
  }
  if (o.mode === 'mensal') {
    nav = M.mlabel(o.month);
    var first = o.month + '-01', start = M.weekStart(first), end = M.monthEnd(o.month), cells = [];
    for (var ds = start; ds <= end || M.pd(ds).getDay() !== 0; ds = M.addDays(ds, 1)) cells.push(cell(ds, M.mkey(ds) !== o.month));
    grid = wkh + '<div class="mo-g">' + cells.join('') + '</div>';
  } else {
    var we = M.addDays(o.week, 6); nav = M.pd(o.week).getDate() + ' ' + M.MON[M.pd(o.week).getMonth()] + ' – ' + M.pd(we).getDate() + ' ' + M.MON[M.pd(we).getMonth()];
    var c2 = []; for (var i = 0; i < 7; i++) c2.push(cell(M.addDays(o.week, i), false));
    grid = wkh + '<div class="mo-g wv">' + c2.join('') + '</div>';
  }
  return head + '<div class="row" style="margin:6px 0 4px"><button class="ib" data-a="ov-nav" data-n="-1" aria-label="Anterior">' + IC.back + '</button><b class="grow center" style="font-size:16px;color:var(--rose-dd)">' + esc(nav) + '</b><button class="ib" data-a="ov-nav" data-n="1" aria-label="Próximo">' + IC.next + '</button></div>' +
    '<div class="card" style="overflow:hidden">' + grid + '</div>';
}
M.act['ag-overview'] = function () {
  var d = st().date, o = { mode: M.ui('ovMode') || 'mensal', view: M.ui('ovView') || 'nomes', pro: proSel(), month: M.mkey(d), week: M.weekStart(d) };
  var s = M.sheet({ title: 'Calendário', cls: 'full', body: overviewBody(o) });
  s.data.ov = o;
};
function ovRefresh(s) { s.set(overviewBody(s.data.ov)); }
M.act['ov-mode'] = function (el, e, s) { s.data.ov.mode = el.dataset.v; M.ui('ovMode', el.dataset.v); ovRefresh(s); };
M.changes['ov-view'] = function (el, e, s) { s.data.ov.view = el.value; M.ui('ovView', el.value); ovRefresh(s); };
M.act['ov-nav'] = function (el, e, s) { var o = s.data.ov, n = +el.dataset.n; if (o.mode === 'mensal') o.month = M.mshift(o.month, n); else o.week = M.addDays(o.week, 7 * n); ovRefresh(s); };
M.act['ov-pro'] = function (el, e, s) {
  M.menu(el, [{ label: 'Todas', value: 'all', on: s.data.ov.pro === 'all' }].concat(M.pros().map(function (p) { return { label: p.name, value: p.id, dot: p.color, on: s.data.ov.pro === p.id }; }))).then(function (v) { if (v) { s.data.ov.pro = v; ovRefresh(s); } });
};
M.act['ov-day'] = function (el, e, s) { var pro = s.data.ov.pro; s.close(); M.ui('agPro', pro); setDay(el.dataset.d); };

/* ---------------- formulário de agendamento / bloqueio ---------------- */
function svcOptions(proId) {
  var p = M.pro(proId), list = M.services();
  if (p && p.services && p.services.length) { var only = list.filter(function (s) { return p.services.indexOf(s.id) >= 0; }); if (only.length) list = only; }
  return list;
}
function apptBody(a) {
  var isB = a.type === 'bloqueio', pros = M.pros();
  var proPick = M.f.field('Profissional', M.f.pick('proId', pros.map(function (p) { return { v: p.id, l: M.first(p.name), dot: p.color }; }).concat(isB && !a.id ? [{ v: '_all', l: 'Todas' }] : []), a.proId));
  var when = '<div class="f3">' + M.f.date('Data', 'date', a.date, 'required') + M.f.time('Início', 'start', a.start, 'required data-c="ap-calc"') + M.f.time('Fim', 'end', a.end, 'data-c="ap-end"') + '</div>';
  var rep = a.id ? '' : '<div class="f2">' + M.f.select('Repetir', 'repeat', [{ v: '', l: 'Não repetir' }, { v: '7', l: 'Toda semana' }, { v: '14', l: 'A cada 2 semanas' }, { v: '21', l: 'A cada 3 semanas' }, { v: '28', l: 'A cada 4 semanas' }, { v: 'm', l: 'Todo mês' }], '') + M.f.number('Quantas vezes', 'times', 4, 'min="2" max="52"') + '</div>';
  if (isB) {
    return '<form data-f="ap-save" id="apf"><input type="hidden" name="type" value="bloqueio">' +
      M.f.text('Descrição', 'title', a.title || '', 'placeholder="Ex.: Almoço, Médico, Curso" required') + proPick +
      M.f.toggle('Dia inteiro', 'allDay', a.allDay) + when + rep + M.f.area('Observações', 'notes', a.notes || '', 'rows="2"') + '</form>';
  }
  var c = a.clientId && M.client(a.clientId);
  var svcs = svcOptions(a.proId), chosen = (a.items || []).map(M.itemVal);
  var custom = extraItems(a);
  return '<form data-f="ap-save" id="apf"><input type="hidden" name="type" value="cliente"><input type="hidden" name="clientId" value="' + esc(a.clientId || '') + '">' +
    '<div class="field"><label>Cliente</label><div id="ap-client">' + clientPickHtml(c, a) + '</div></div>' +
    proPick +
    '<div class="field"><label>Serviços</label><div id="ap-svcs">' + (svcs.length ? M.f.pick('svc', M.svcOpts(svcs), chosen, true) : '<p class="hint">Nenhum serviço cadastrado. <a href="#/servicos">Cadastrar serviços</a></p>') + '</div>' +
    (custom.length ? '<p class="hint">Também: ' + esc(custom.map(function (i) { return i.name; }).join(', ')) + '</p>' : '') + '</div>' +
    when + '<div class="field"><label>Valor por serviço</label><div id="ap-prices">' + priceRowsInitial(a) + '</div></div>' +
    M.f.select('Situação', 'status', [{ v: 'agendado', l: 'Agendado' }, { v: 'confirmado', l: 'Confirmado' }, { v: 'concluido', l: 'Concluído' }, { v: 'faltou', l: 'Faltou' }, { v: 'cancelado', l: 'Cancelado' }], a.status || 'agendado') +
    rep + M.f.area('Observações', 'notes', a.notes || '', 'rows="2" placeholder="Ex.: trazer foto de referência"') + '</form>';
}
function allVals() { return M.svcOpts(M.services(true)).map(function (o) { return o.v; }); }
function extraItems(a) { var vals = allVals(); return (a.items || []).filter(function (i) { return !i.serviceId || vals.indexOf(M.itemVal(i)) < 0; }); }
function priceKey(i) { return i.serviceId ? M.itemVal(i) : ('x:' + (i.name || '')); }
function priceRow(key, name, price) {
  return '<div class="kv pr-row"><span class="ell">' + esc(name) + '</span><div class="money sm"><input class="input ip-price" type="text" inputmode="decimal" placeholder="0,00" data-k="' + esc(key) + '" value="' + esc(M.mval(price)) + '"></div></div>';
}
function priceRowsInitial(a) {
  var items = a.items || [];
  var rows = items.map(function (i) { return priceRow(priceKey(i), i.name, i.price); }).join('');
  return rows + '<div class="kv total"><span>Total</span><b>' + M.brl(M.sum(items, function (i) { return i.price; })) + '</b></div>';
}
function clientPickHtml(c, a) {
  if (c) return '<div class="banner" style="margin:0">' + M.ava(c.name, '', 'sm') + '<span class="grow"><b>' + esc(c.name) + '</b><small>' + esc(M.fphone(c.phone) || 'sem telefone') + '</small></span><button type="button" class="btn sm soft" data-a="ap-cclear">Trocar</button></div>';
  if (a && a.clientName && !a.clientId) return '<div class="banner" style="margin:0">' + M.ava(a.clientName, '', 'sm') + '<span class="grow"><b>' + esc(a.clientName) + '</b><small>Sem cadastro</small></span><button type="button" class="btn sm soft" data-a="ap-cclear">Trocar</button></div>';
  return M.searchBox('ap-cq', '', 'Buscar por nome ou telefone', 'ap-cq') + '<div id="ap-cres" class="mt"></div>';
}
function cresHtml(q) {
  q = q || '';
  var list = db.list('client').filter(function (c) { return M.match(q, [c.name, c.phone]); }).sort(M.alpha).slice(0, q ? 6 : 4);
  var html = list.map(function (c) { return '<button type="button" class="li" data-a="ap-cpick" data-id="' + esc(c.id) + '">' + M.ava(c.name, '', 'sm') + '<span class="li-b"><b>' + esc(c.name) + '</b><small>' + esc(M.fphone(c.phone)) + '</small></span></button>'; }).join('');
  var isPhone = M.dig(q).length >= 8;
  var add = '<div class="card pad mt" id="ap-newc"' + (q ? '' : ' hidden') + '><div class="caps gold-c" style="margin-bottom:10px">Nova cliente</div>' +
    M.f.text('Nome', 'newName', isPhone ? '' : q, 'autocomplete="off"') + M.f.phone('WhatsApp', 'newPhone', isPhone ? q : '') + '</div>';
  return (html ? '<div class="list">' + html + '</div>' : '') + add;
}
M.inputs['ap-cq'] = function (el) {
  var box = M.$('#ap-cres'), v = el.value;
  var nn = M.$('[name=newName]', box), np = M.$('[name=newPhone]', box);
  box.innerHTML = cresHtml(v);
};
M.act['ap-cpick'] = function (el, e, s) {
  var c = M.client(el.dataset.id); var f = s.find('#apf');
  f.clientId.value = c.id; s.find('#ap-client').innerHTML = clientPickHtml(c);
};
M.act['ap-cclear'] = function (el, e, s) { var f = s.find('#apf'); f.clientId.value = ''; s.data.appt.clientName = ''; s.find('#ap-client').innerHTML = clientPickHtml(null); };
function renderPrices(s, ids, extra) {
  var box = s.find('#ap-prices'); if (!box) return;
  var prices = s.data.prices || (s.data.prices = {});
  var rows = ids.map(function (id) {
    var v = M.svcPick(id); if (!v) return ''; var k = M.itemVal(v), val = prices[k] != null ? prices[k] : v.price;
    return priceRow(k, v.name, val);
  }).concat(extra.map(function (i) {
    var k = priceKey(i), val = prices[k] != null ? prices[k] : i.price;
    return priceRow(k, i.name, val);
  })).join('');
  var total = M.sum(ids, function (id) { var v = M.svcPick(id); if (!v) return 0; var k = M.itemVal(v); return prices[k] != null ? prices[k] : v.price; }) +
    M.sum(extra, function (i) { var k = priceKey(i); return prices[k] != null ? prices[k] : i.price; });
  box.innerHTML = rows + '<div class="kv total"><span>Total</span><b>' + M.brl(total) + '</b></div>';
}
function recalc(s, fromSvc) {
  var f = s.find('#apf'); if (!f || f.type.value === 'bloqueio') return;
  var ids = M.$$('[name=svc]:checked', f).map(function (x) { return x.value; });
  var extra = extraItems(s.data.appt);
  var d = M.sum(ids, function (id) { var v = M.svcPick(id); return v ? v.dur : 0; }) || 0;
  d += M.sum(extra, function (i) { return i.dur; });
  if (d && f.start.value && !s.data.endDirty) f.end.value = M.hhmm(M.tmin(f.start.value) + d);
  renderPrices(s, ids, extra);
}
M.changes['ap-calc'] = function (el, e, s) { recalc(s, false); };
M.changes['ap-end'] = function (el, e, s) { s.data.endDirty = true; };
document.addEventListener('input', function (e) {
  var el = e.target; if (!el.classList || !el.classList.contains('ip-price')) return;
  var s = M.sheetOf(el); if (!s) return;
  var prices = s.data.prices || (s.data.prices = {});
  prices[el.dataset.k] = M.num(el.value);
  var box = s.find('#ap-prices'); if (!box) return;
  var total = M.sum(M.$$('.ip-price', box), function (x) { return M.num(x.value); });
  var totEl = box.querySelector('.total b'); if (totEl) totEl.textContent = M.brl(total);
});
document.addEventListener('change', function (e) {
  var el = e.target, s = M.sheetOf(el); if (!s || !s.data.appt) return;
  if (el.name === 'svc') recalc(s, true);
  if (el.name === 'proId' && s.data.appt.type !== 'bloqueio') {
    var f = s.find('#apf'), chosen = M.$$('[name=svc]:checked', f).map(function (x) { return x.value; });
    var svcs = svcOptions(el.value); s.find('#ap-svcs').innerHTML = svcs.length ? M.f.pick('svc', M.svcOpts(svcs), chosen, true) : '';
    recalc(s, true);
  }
  if (el.name === 'allDay') { var f2 = s.find('#apf'); f2.start.disabled = f2.end.disabled = el.checked; }
});
function apptForm(a) {
  a = Object.assign({ type: 'cliente', status: 'agendado', items: [] }, a);
  if (!a.end) a.end = M.hhmm(M.tmin(a.start || '09:00') + 60);
  var isB = a.type === 'bloqueio';
  var s = M.sheet({ title: a.id ? (isB ? 'Editar bloqueio' : 'Editar agendamento') : 'Novo', cls: 'full',
    body: (a.id ? '' : '<div class="seg full" style="margin-bottom:16px"><button class="' + (!isB ? 'on' : '') + '" data-a="ap-type" data-v="cliente">Agendamento</button><button class="' + (isB ? 'on' : '') + '" data-a="ap-type" data-v="bloqueio">Bloquear horário</button></div>') + apptBody(a),
    foot: '<button class="btn line" data-a="sh-close">Cancelar</button><button class="btn pri" data-a="ap-submit">Salvar</button>' });
  s.data.appt = a; s.data.endDirty = !!a.id;
  s.data.prices = {}; (a.items || []).forEach(function (i) { s.data.prices[priceKey(i)] = i.price; });
  if (a.allDay) { var f = s.find('#apf'); f.start.disabled = f.end.disabled = true; }
  if (!a.id && !isB) { var cr = s.find('#ap-cres'); if (cr) cr.innerHTML = cresHtml(''); }
  return s;
}
M.apptForm = apptForm;
M.act['ap-type'] = function (el, e, s) {
  var a = s.data.appt; a.type = el.dataset.v;
  if (a.type === 'bloqueio' && !a.title) a.title = '';
  var b = s.body(); b.innerHTML = '<div class="seg full" style="margin-bottom:16px"><button class="' + (a.type === 'cliente' ? 'on' : '') + '" data-a="ap-type" data-v="cliente">Agendamento</button><button class="' + (a.type === 'bloqueio' ? 'on' : '') + '" data-a="ap-type" data-v="bloqueio">Bloquear horário</button></div>' + apptBody(a);
  var cr = s.find('#ap-cres'); if (cr) cr.innerHTML = cresHtml('');
};
M.act['ap-submit'] = function (el, e, s) { var f = s.find('#apf'); if (f.requestSubmit) f.requestSubmit(); else M.forms['ap-save'](f, M.read(f), s); };
function overlaps(a) {
  return db.list('appt').filter(function (x) {
    return x.id !== a.id && x.proId === a.proId && x.date === a.date && x.status !== 'cancelado' && x.status !== 'faltou' &&
      M.tmin(x.start) < M.tmin(a.end) && M.tmin(a.start) < M.tmin(x.end);
  });
}
M.forms['ap-save'] = function (f, d, s) {
  var base = s.data.appt, isB = d.type === 'bloqueio';
  if (!d.date) return M.toast('Informe a data', true);
  var start = d.start, end = d.end;
  var pro0 = d.proId === '_all' ? M.pros()[0] : M.pro(d.proId);
  if (!pro0) return M.toast('Escolha a profissional', true);
  if (isB && d.allDay) { var h = M.hoursFor(pro0.id, d.date) || ['08:00', '20:00']; start = h[0]; end = h[1]; }
  if (!start) return M.toast('Informe o horário de início', true);
  if (!end || M.tmin(end) <= M.tmin(start)) end = M.hhmm(M.tmin(start) + 60);
  var a = Object.assign({}, base, { type: d.type, date: d.date, start: start, end: end, notes: d.notes || '' });
  delete a.repeat;
  if (isB) {
    if (!d.title) return M.toast('Escreva uma descrição para o bloqueio', true);
    a.title = d.title; a.allDay = !!d.allDay; a.status = 'agendado'; a.items = []; a.clientId = null; a.clientName = '';
  } else {
    var cid = d.clientId;
    if (!cid) {
      var nn = (d.newName || '').trim(), np = d.newPhone || '';
      if (!nn && base.clientName) { a.clientName = base.clientName; }
      else if (!nn) return M.toast('Escolha a cliente ou digite o nome dela', true);
      else {
        var dup = np && db.list('client').filter(function (c) { return M.dig(c.phone) === np; })[0];
        var c = dup || db.save('client', { name: nn, phone: np, origin: 'agenda' }); cid = c.id;
      }
    }
    if (cid) { var cl = M.client(cid); a.clientId = cid; a.clientName = cl.name; a.phone = cl.phone || ''; }
    var ids = d.svc || [];
    var keep = extraItems(base);
    var prices = s.data.prices || {};
    a.items = ids.map(function (id) { var v = M.svcPick(id); if (!v) return null; var k = M.itemVal(v); if (prices[k] != null) v.price = prices[k]; return v; }).filter(Boolean)
      .concat(keep.map(function (i) { var it = Object.assign({}, i), k = priceKey(it); if (prices[k] != null) it.price = prices[k]; return it; }));
    if (!a.items.length) return M.toast('Escolha pelo menos um serviço', true);
    a.status = d.status || 'agendado';
  }
  var proIds = d.proId === '_all' ? M.pros().map(function (p) { return p.id; }) : [d.proId];
  var dates = [d.date];
  if (!base.id && d.repeat) { var n = Math.min(52, Math.max(2, d.times || 2)); for (var i = 1; i < n; i++) dates.push(d.repeat === 'm' ? M.addMonths(d.date, i) : M.addDays(d.date, +d.repeat * i)); }
  var group = dates.length > 1 ? db.uid() : base.repeatGroup || null;
  var list = [];
  proIds.forEach(function (pid) { dates.forEach(function (ds, k) { var x = Object.assign({}, a, { proId: pid, date: ds, repeatGroup: group }); if (k > 0 || proIds.length > 1) delete x.id; list.push(x); }); });
  if (proIds.length > 1) list.forEach(function (x) { delete x.id; });
  var conflicts = isB ? [] : list.filter(function (x) { return overlaps(x).length; });
  var go = function () {
    var saved = list.map(function (x) { return db.save('appt', x); });
    s.close();
    if (base.requestId && M.requestScheduled) M.requestScheduled(base.requestId, saved[0]);
    M.toast(isB ? 'Horário bloqueado' : saved.length > 1 ? saved.length + ' agendamentos criados' : 'Agendamento salvo');
    if (M.cur.name === 'agenda') { st().date = saved[0].date; M.go('agenda/' + saved[0].date, true); }
    // oferece confirmação por WhatsApp para novo agendamento
    if (!isB && !base.id && saved[0].phone) {
      setTimeout(function () { M.confirm('Enviar a confirmação para ' + M.first(saved[0].clientName) + ' no WhatsApp?', { title: 'Avisar a cliente', ok: 'Enviar', no: 'Agora não' }).then(function (ok) { if (ok) sendTpl(saved[0], 'confirmacao'); }); }, 350);
    }
  };
  if (conflicts.length) {
    var c0 = overlaps(conflicts[0])[0];
    M.confirm('Já existe ' + M.apptTitle(c0) + ' das ' + c0.start + ' às ' + c0.end + ' nesse horário' + (conflicts.length > 1 ? ' (e mais ' + (conflicts.length - 1) + ' conflito(s))' : '') + '. Agendar mesmo assim?', { title: 'Horário ocupado', ok: 'Agendar assim mesmo' }).then(function (ok) { if (ok) go(); });
  } else go();
};
function sendTpl(a, key) {
  var t = db.list('template').filter(function (x) { return x.key === key; })[0];
  var phone = a.phone || (M.client(a.clientId) || {}).phone;
  if (!phone) return M.toast('Cliente sem WhatsApp cadastrado', true);
  if (t) { M.openWa(phone, M.fill(t.text, M.ctxAppt(a))); if (key === 'lembrete') db.save('appt', Object.assign({}, a, { reminded: true })); }
  else M.sendTemplate(phone, M.ctxAppt(a), key);
}

/* ---------------- detalhe do agendamento ---------------- */
function apptDetail(a) {
  var p = M.pro(a.proId);
  if (a.type === 'bloqueio') {
    return '<div class="ap-when">' + IC.ban + '<div><b>' + M.cap(M.dlong(a.date)) + '</b><div class="muted small">' + (a.allDay ? 'Dia inteiro' : a.start + ' às ' + a.end) + ' · ' + esc(p ? p.name : '') + '</div></div></div>' +
      (a.notes ? '<p>' + esc(a.notes) + '</p>' : '') +
      '<div class="btns mt"><button class="btn line" data-a="ap-edit" data-id="' + esc(a.id) + '">' + IC.edit + 'Editar</button><button class="btn danger" data-a="ap-del" data-id="' + esc(a.id) + '">' + IC.trash + 'Excluir</button></div>';
  }
  var c = a.clientId && M.client(a.clientId), phone = a.phone || (c && c.phone) || '';
  var cmd = a.comandaId && db.get('comanda', a.comandaId);
  var stx = Object.keys(M.ST).map(function (k) { return '<button class="chip' + (a.status === k ? ' on' : '') + '" data-a="ap-st" data-id="' + esc(a.id) + '" data-v="' + k + '">' + M.ST[k] + '</button>'; }).join('');
  var items = (a.items || []).map(function (i) { return '<div class="kv"><span>' + esc(i.name) + ' <small class="muted">· ' + M.dur(i.dur) + '</small></span><b>' + M.brl(i.price) + '</b></div>'; }).join('');
  var st2 = c ? M.clientStats(c.id) : null;
  return '<div class="ap-head">' + M.ava(a.clientName, p && p.color) + '<div class="grow"><b style="font-size:17px">' + esc(a.clientName || 'Cliente') + '</b><div class="muted small">' + esc(M.fphone(phone) || 'Sem telefone') + (st2 ? ' · ' + st2.visits + (st2.visits === 1 ? ' visita' : ' visitas') : '') + '</div></div>' + (a.source === 'online' ? '<span class="pill gold">Online</span>' : '') + '</div>' +
    (st2 && st2.debt > 0 ? '<div class="banner gold mt" style="margin-bottom:0"><span class="li-ic gold">' + IC.alert + '</span><span class="grow"><b>Saldo em aberto: ' + M.brl(st2.debt) + '</b><small>Veja em Cobranças</small></span></div>' : '') +
    '<div class="ap-when">' + IC.clock + '<div><b>' + M.cap(M.dlong(a.date)) + '</b><div class="muted small">' + a.start + ' às ' + a.end + ' · com ' + esc(p ? p.name : '—') + '</div></div></div>' +
    '<div class="chips">' + stx + '</div>' +
    '<div class="acts">' +
      '<button class="act wa" data-a="ap-wa" data-id="' + esc(a.id) + '">' + IC.wa + 'WhatsApp</button>' +
      '<button class="act' + (cmd ? ' on' : '') + '" data-a="ap-cmd" data-id="' + esc(a.id) + '">' + IC.comanda + (cmd ? (cmd.status === 'fechada' ? 'Paga' : 'Comanda') : 'Comanda') + '</button>' +
      '<button class="act" data-a="ap-edit" data-id="' + esc(a.id) + '">' + IC.edit + 'Editar</button>' +
      '<button class="act" data-a="ap-client" data-id="' + esc(a.id) + '">' + IC.user + 'Ficha</button>' +
    '</div>' +
    '<div class="card pad mt">' + items + '<div class="kv total"><span>Total</span><b>' + M.brl(M.apptValue(a)) + '</b></div></div>' +
    (a.notes ? '<div class="card pad mt"><div class="caps gold-c">Observações</div><p style="margin:6px 0 0">' + esc(a.notes) + '</p></div>' : '') +
    (c && c.anamnese && c.anamnese.alert ? '<div class="banner gold mt"><span class="li-ic gold">' + IC.alert + '</span><span class="grow"><b>Atenção na anamnese</b><small>' + esc(c.anamnese.alert) + '</small></span></div>' : '') +
    '<div class="btns mt2"><button class="btn line sm" data-a="ap-dup" data-id="' + esc(a.id) + '">' + IC.repeat + 'Agendar retorno</button><button class="btn danger sm" data-a="ap-del" data-id="' + esc(a.id) + '">' + IC.trash + 'Excluir</button></div>' +
    '<p class="hint center mt">' + (a.source === 'online' ? 'Agendado pela página online' : 'Criado na agenda') + (a.createdAt ? ' em ' + M.dtime(a.createdAt) : '') + (a.reminded ? ' · lembrete enviado' : '') + '</p>';
}
function openAppt(id) {
  var a = db.get('appt', id); if (!a) return;
  if (a.source === 'online' && !a.seen) a = db.save('appt', Object.assign({}, a, { seen: true }));
  var s = M.sheet({ title: a.type === 'bloqueio' ? (a.title || 'Bloqueio') : 'Agendamento', body: apptDetail(a) });
  s.data.apId = id;
  var off = db.on(function (k) { if (k === 'appt' || k === 'comanda' || k === '*') { var x = db.get('appt', id); if (!x) { s.close(); return; } if (!s.closed) s.set(apptDetail(x)); } });
  s.opts.onClose = off;
}
M.openAppt = openAppt;
M.act['ap-open'] = function (el) { openAppt(el.dataset.id); };
M.act['ap-st'] = function (el) {
  var a = db.get('appt', el.dataset.id), v = el.dataset.v; if (!a || a.status === v) return;
  db.save('appt', Object.assign({}, a, { status: v, seen: true }));
  M.toast('Situação: ' + M.ST[v]);
  if (v === 'confirmado' && a.status === 'agendado' && (a.phone || (M.client(a.clientId) || {}).phone)) {
    M.confirm('Mandar a confirmação para ' + M.first(a.clientName) + ' no WhatsApp?', { title: 'Avisar a cliente', ok: 'Enviar', no: 'Não' }).then(function (ok) { if (ok) sendTpl(a, 'confirmacao'); });
  }
  if (v === 'concluido' && !a.comandaId) {
    M.confirm('Abrir a comanda para receber o pagamento?', { title: 'Atendimento concluído', ok: 'Abrir comanda', no: 'Depois' }).then(function (ok) { if (ok) { M.closeSheets(); M.comandaFromAppt(db.get('appt', a.id)); } });
  }
};
M.act['ap-wa'] = function (el) {
  var a = db.get('appt', el.dataset.id), phone = a.phone || (M.client(a.clientId) || {}).phone;
  M.sendTemplate(phone, M.ctxAppt(a), a.status === 'agendado' ? 'confirmacao' : 'lembrete', function (t) { if (t && t.key === 'lembrete') db.save('appt', Object.assign({}, db.get('appt', a.id), { reminded: true })); });
};
M.act['ap-cmd'] = function (el) {
  var a = db.get('appt', el.dataset.id); M.closeSheets();
  if (a.comandaId && db.get('comanda', a.comandaId)) M.go('comanda/' + a.comandaId); else M.comandaFromAppt(a);
};
M.act['ap-edit'] = function (el, e, s) { var a = db.get('appt', el.dataset.id); s.close(); apptForm(JSON.parse(JSON.stringify(a))); };
M.act['ap-client'] = function (el) {
  var a = db.get('appt', el.dataset.id); M.closeSheets();
  if (a.clientId && M.client(a.clientId)) return M.go('cliente/' + a.clientId);
  var c = db.save('client', { name: a.clientName || 'Cliente', phone: a.phone || '', origin: a.source || 'agenda' });
  db.save('appt', Object.assign({}, a, { clientId: c.id })); M.go('cliente/' + c.id);
};
M.act['ap-dup'] = function (el, e, s) {
  var a = db.get('appt', el.dataset.id); s.close();
  var n = JSON.parse(JSON.stringify(a)); delete n.id; delete n.comandaId; delete n.createdAt; delete n.reminded; delete n.repeatGroup; n.source = 'agenda'; n.seen = true;
  n.status = 'agendado'; n.date = M.addDays(a.date, 30);
  apptForm(n);
};
M.act['ap-del'] = function (el, e, s) {
  var a = db.get('appt', el.dataset.id);
  var grp = a.repeatGroup ? db.list('appt').filter(function (x) { return x.repeatGroup === a.repeatGroup && x.date >= a.date && x.id !== a.id; }) : [];
  var ask = grp.length ? M.menu(el, [{ label: 'Excluir só este', value: 'one' }, { label: 'Este e os próximos (' + (grp.length + 1) + ')', value: 'all' }]) : M.confirm('Excluir ' + (a.type === 'bloqueio' ? 'este bloqueio' : 'o agendamento de ' + (a.clientName || 'cliente')) + '?', { ok: 'Excluir', danger: true }).then(function (ok) { return ok ? 'one' : null; });
  ask.then(function (v) {
    if (!v) return;
    if (v === 'all') grp.forEach(function (x) { db.remove('appt', x.id); });
    db.remove('appt', a.id); M.closeSheets(); M.toast('Excluído');
  });
};

/* ---------------- pedidos online ---------------- */
M.act['ag-online'] = function () {
  var list = db.list('appt').filter(function (a) { return a.source === 'online' && !a.seen && a.status !== 'cancelado' && a.date >= M.today(); }).sort(M.by(function (a) { return a.date + a.start; }));
  var body = list.map(function (a) {
    var p = M.pro(a.proId);
    return '<div class="card pad" style="margin-bottom:10px"><div class="row"><b class="grow">' + esc(a.clientName) + '</b><span class="pill">' + esc(M.dshort(a.date)) + ' · ' + a.start + '</span></div><div class="muted small" style="margin:4px 0 12px">' + esc(M.apptSvcs(a)) + ' · com ' + esc(p ? M.first(p.name) : '') + ' · ' + esc(M.fphone(a.phone)) + '</div>' +
      '<div class="btns"><button class="btn sm pri" data-a="on-ok" data-id="' + esc(a.id) + '">' + IC.chk + 'Confirmar</button><button class="btn sm line" data-a="ap-open" data-id="' + esc(a.id) + '">Ver</button><button class="btn sm danger" data-a="on-no" data-id="' + esc(a.id) + '">Recusar</button></div></div>';
  }).join('');
  M.sheet({ title: 'Agendamentos online', sub: 'Feitos pelas clientes no seu link', body: body || M.empty('Tudo certo', 'Nenhum pedido novo.') });
};
M.act['on-ok'] = function (el, e, s) {
  var a = db.save('appt', Object.assign({}, db.get('appt', el.dataset.id), { status: 'confirmado', seen: true }));
  el.closest('.card').remove(); sendTpl(a, 'confirmacao'); if (!s.find('.card')) s.close();
};
M.act['on-no'] = function (el, e, s) {
  var a = db.get('appt', el.dataset.id);
  M.confirm('Recusar o pedido de ' + a.clientName + '? O horário fica livre de novo.', { ok: 'Recusar', danger: true }).then(function (ok) {
    if (!ok) return; db.save('appt', Object.assign({}, a, { status: 'cancelado', seen: true }));
    if (a.phone) M.openWa(a.phone, 'Olá, ' + M.first(a.clientName) + '! Aqui é do ' + M.cfg().salon.name + '. Infelizmente não conseguiremos atender no dia ' + M.dshort(a.date) + ' às ' + a.start + '. Podemos ver outro horário para você? 💕');
    if (!s.closed) { el.closest('.card').remove(); if (!s.find('.card')) s.close(); }
  });
};

/* ---------------- lembretes de amanhã ---------------- */
function reminders() {
  var tm = M.addDays(M.today(), 1);
  var draw = function () {
    var list = db.list('appt').filter(function (a) { return a.date === tm && a.type !== 'bloqueio' && (a.status === 'agendado' || a.status === 'confirmado'); }).sort(M.by('start'));
    return list.length ? '<div class="list">' + list.map(function (a) {
      return '<div class="li"><span class="li-ic' + (a.reminded ? ' ok' : '') + '">' + (a.reminded ? IC.chk : IC.clock) + '</span><span class="li-b"><b>' + a.start + ' · ' + esc(a.clientName) + '</b><small>' + esc(M.apptSvcs(a)) + '</small></span><button class="btn sm ' + (a.reminded ? 'line' : 'wa') + '" data-a="rem-send" data-id="' + esc(a.id) + '">' + IC.wa + (a.reminded ? 'De novo' : 'Enviar') + '</button></div>';
    }).join('') + '</div><p class="hint center mt">Toque em Enviar: o WhatsApp abre com o lembrete pronto.</p>' : M.empty('Livre', 'Nenhum atendimento marcado para amanhã.');
  };
  var s = M.sheet({ title: 'Lembretes de amanhã', sub: M.cap(M.dlong(tm)), body: draw() });
  s.data.redraw = function () { s.set(draw()); };
}
M.reminders = reminders;
M.act['rem-send'] = function (el, e, s) { var a = db.get('appt', el.dataset.id); sendTpl(a, 'lembrete'); setTimeout(function () { if (s && s.data.redraw) s.data.redraw(); }, 300); };

/* ---------------- aniversariantes ---------------- */
function bdays(mode) {
  var td = M.today(), list = db.list('client').filter(function (c) { return c.birth; });
  var md = function (c) { return c.birth.slice(5); };
  var out;
  if (mode === 'hoje') out = list.filter(function (c) { return md(c) === td.slice(5); });
  else if (mode === 'semana') { var ds = []; for (var i = 0; i < 7; i++) ds.push(M.addDays(td, i).slice(5)); out = list.filter(function (c) { return ds.indexOf(md(c)) >= 0; }); }
  else out = list.filter(function (c) { return c.birth.slice(5, 7) === td.slice(5, 7); });
  return out.sort(M.by(md));
}
function bdayBody(mode) {
  var list = bdays(mode), y = +M.today().slice(0, 4);
  return '<div class="seg full" style="margin-bottom:14px">' + [['hoje', 'Hoje'], ['semana', '7 dias'], ['mes', 'Mês']].map(function (m) { return '<button class="' + (mode === m[0] ? 'on' : '') + '" data-a="bd-mode" data-v="' + m[0] + '">' + m[1] + '</button>'; }).join('') + '</div>' +
    (list.length ? '<div class="list">' + list.map(function (c) {
      var age = c.birth.slice(0, 4) > '1900' ? y - +c.birth.slice(0, 4) : null;
      return '<div class="li">' + M.ava(c.name, '', 'gold') + '<span class="li-b"><b>' + esc(c.name) + '</b><small>' + M.dshort(c.birth) + (age ? ' · faz ' + age + ' anos' : '') + '</small></span>' + (c.phone ? '<button class="btn sm wa" data-a="bd-send" data-id="' + esc(c.id) + '">' + IC.wa + 'Parabéns</button>' : '') + '</div>';
    }).join('') + '</div>' : M.empty('Parabéns', 'Nenhuma aniversariante ' + (mode === 'hoje' ? 'hoje' : mode === 'semana' ? 'nos próximos 7 dias' : 'neste mês') + '.'));
}
M.act['ag-bday'] = function () { var s = M.sheet({ title: 'Aniversariantes', body: bdayBody('hoje') }); };
M.act['bd-mode'] = function (el, e, s) { s.set(bdayBody(el.dataset.v)); };
M.act['bd-send'] = function (el) {
  var c = M.client(el.dataset.id), t = db.list('template').filter(function (x) { return x.key === 'aniversario'; })[0];
  M.openWa(c.phone, M.fill(t ? t.text : 'Feliz aniversário, {primeiro_nome}! 🎂', { cliente: c.name, primeiro_nome: M.first(c.name) }));
};

/* ---------------- busca ---------------- */
function searchRes(q) {
  if (!q || q.length < 2) return '<p class="hint center mt">Digite pelo menos 2 letras do nome ou números do telefone.</p>';
  var cs = db.list('client').filter(function (c) { return M.match(q, [c.name, c.phone]); }).sort(M.alpha).slice(0, 8);
  var as = db.list('appt').filter(function (a) { return a.type !== 'bloqueio' && M.match(q, [a.clientName, a.phone, M.apptSvcs(a)]); }).sort(M.by(function (a) { return a.date + a.start; }, true)).slice(0, 12);
  return (cs.length ? M.sec('Clientes') + '<div class="list">' + cs.map(function (c) { return '<button class="li" data-a="sr-client" data-id="' + esc(c.id) + '">' + M.ava(c.name, '', 'sm') + '<span class="li-b"><b>' + esc(c.name) + '</b><small>' + esc(M.fphone(c.phone)) + '</small></span>' + M.chev + '</button>'; }).join('') + '</div>' : '') +
    (as.length ? M.sec('Agendamentos') + '<div class="list">' + as.map(function (a) { return '<button class="li" data-a="sr-appt" data-id="' + esc(a.id) + '"><span class="li-ic">' + IC.cal + '</span><span class="li-b"><b>' + esc(a.clientName) + '</b><small>' + M.dshort(a.date) + ' ' + a.start + ' · ' + esc(M.apptSvcs(a)) + '</small></span><span class="pill ' + M.STPILL[a.status] + '">' + M.ST[a.status] + '</span></button>'; }).join('') + '</div>' : '') +
    (!cs.length && !as.length ? M.empty('Nada', 'Nenhum resultado para “' + esc(q) + '”.') : '');
}
M.act['ag-search'] = function () {
  var s = M.sheet({ title: 'Buscar', cls: 'full', body: M.searchBox('sr-q', '', 'Nome, telefone ou serviço', 'sr-q').replace('<input', '<input autofocus') + '<div id="sr-res">' + searchRes('') + '</div>' });
  setTimeout(function () { var i = s.find('#sr-q'); if (i) i.focus(); }, 320);
};
M.inputs['sr-q'] = function (el, e, s) { s.find('#sr-res').innerHTML = searchRes(el.value.trim()); };
M.act['sr-client'] = function (el) { M.closeSheets(); M.go('cliente/' + el.dataset.id); };
M.act['sr-appt'] = function (el) { var a = db.get('appt', el.dataset.id); M.closeSheets(); st().date = a.date; M.go('agenda/' + a.date); setTimeout(function () { openAppt(a.id); }, 120); };
})();
