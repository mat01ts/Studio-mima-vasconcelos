/* =====================================================================
   Pedidos de agendamento (pré-agendamentos feitos pelas clientes no
   catálogo). A Mima conversa pelo WhatsApp e marca na agenda.
   ===================================================================== */
(function () {
'use strict';
var db = M.db, esc = M.esc, IC = M.IC;
var ST = {
  novo: ['Novo', 'gold'],
  conversando: ['Em conversa', 'warn'],
  agendado: ['Agendado', 'ok'],
  recusado: ['Recusado', 'grey'],
  cancelado: ['Cancelado pela cliente', 'grey']
};
var PER = { manha: 'manhã', tarde: 'tarde', noite: 'noite', qualquer: 'qualquer horário' };
M.reqPref = function (r) {
  if (!r.date) return 'data a combinar';
  return M.dshort(r.date) + (r.time ? ' às ' + r.time : r.period ? ' · ' + (PER[r.period] || r.period) : '');
};
M.reqCode = function (r) { return String(r.token || r.id || '').replace(/[^a-z0-9]/gi, '').slice(-5).toUpperCase(); };
function reqClient(r) { var d = M.dig(r.phone); return r.clientId && M.client(r.clientId) || (d ? db.list('client').filter(function (c) { return M.dig(c.phone) === d; })[0] : null); }
function since(iso) {
  if (!iso) return ''; var m = Math.round((Date.now() - new Date(iso).getTime()) / 60000);
  if (m < 1) return 'agora'; if (m < 60) return 'há ' + m + ' min'; var h = Math.round(m / 60); if (h < 24) return 'há ' + h + 'h';
  return M.ago(iso.slice(0, 10));
}
function total(r) { return M.sum(r.items || [], function (i) { return i.price; }); }
function svcs(r) { return (r.items || []).map(function (i) { return i.name; }).join(' + '); }
function ctx(r) { return { cliente: r.name, primeiro_nome: M.first(r.name), servicos: svcs(r), preferencia: M.reqPref(r), pagamento: r.payment || '', valor: M.brl(total(r)) }; }

function row(r) {
  var st = ST[r.status] || ST.novo, p = r.proId && M.pro(r.proId);
  return '<button class="li" data-a="rq-open" data-id="' + esc(r.id) + '">' + M.ava(r.name, p && p.color) + '<span class="li-b"><b>' + esc(r.name) + '</b><small>' + esc(svcs(r)) + '</small><small>' + IC.cal.replace('class="ic"', 'class="ic" style="width:13px;height:13px;vertical-align:-2px"') + ' ' + esc(M.reqPref(r)) + (p ? ' · ' + esc(M.first(p.name)) : '') + ' · ' + esc(r.payment || '') + '</small></span>' +
    '<span class="li-r"><span class="pill ' + st[1] + '">' + st[0] + '</span><small>' + esc(since(r.createdAt)) + '</small></span></button>';
}
function tab() { return M.state.rqTab || 'abertos'; }
M.route('pedidos', {
  title: 'Pedidos de agendamento',
  actions: function () { return '<button class="ib" data-a="rq-link" aria-label="Link do catálogo">' + IC.link + '</button>'; },
  render: function () {
    var all = db.list('request').slice().sort(M.by('createdAt', true)), t = tab();
    var open = all.filter(function (r) { return r.status === 'novo' || r.status === 'conversando'; });
    var done = all.filter(function (r) { return r.status === 'agendado'; });
    var arch = all.filter(function (r) { return r.status === 'recusado' || r.status === 'cancelado'; });
    var list = t === 'agendados' ? done : t === 'arquivo' ? arch : open.sort(function (a, b) { return (a.status === 'novo' ? 0 : 1) - (b.status === 'novo' ? 0 : 1); });
    var mk = M.mkey(M.today()), monthAll = all.filter(function (r) { return M.mkey((r.createdAt || '').slice(0, 10) || M.today()) === mk; });
    var conv = monthAll.length ? Math.round(monthAll.filter(function (r) { return r.status === 'agendado'; }).length / monthAll.length * 100) : 0;
    var kpis = '<div class="kpis">' + M.kpi('Para responder', open.filter(function (r) { return r.status === 'novo'; }).length, open.length + ' em aberto', 'hero') + M.kpi('Pedidos no mês', monthAll.length, conv + '% viraram horário') + '</div>';
    var seg = '<div class="seg full mt2">' + [['abertos', 'Abertos' + (open.length ? ' (' + open.length + ')' : '')], ['agendados', 'Agendados'], ['arquivo', 'Arquivo']].map(function (x) { return '<button class="' + (t === x[0] ? 'on' : '') + '" data-a="rq-tab" data-v="' + x[0] + '">' + x[1] + '</button>'; }).join('') + '</div>';
    var empty = t === 'abertos' ? M.empty('Tudo em dia', 'Os pré-agendamentos que as clientes fizerem pelo catálogo aparecem aqui.', '<button class="btn pri" data-a="go" data-to="pagina">' + IC.link + 'Divulgar o catálogo</button>') : M.empty(t === 'agendados' ? 'Agendados' : 'Arquivo', 'Nada por aqui ainda.');
    return kpis + seg + '<div class="mt">' + (list.length ? '<div class="list">' + list.map(row).join('') + '</div>' : empty) + '</div>';
  }
});
M.act['rq-tab'] = function (el) { M.state.rqTab = el.dataset.v; M.render(); };
M.act['rq-link'] = function () { M.go('pagina'); };

/* ---------------- detalhe ---------------- */
function body(r) {
  var c = reqClient(r), st = c ? M.clientStats(c.id) : null, p = r.proId && M.pro(r.proId), s = ST[r.status] || ST.novo;
  var appt = r.apptId && db.get('appt', r.apptId);
  return '<div class="ap-head">' + M.ava(r.name, p && p.color) + '<div class="grow"><b style="font-size:17px">' + esc(r.name) + '</b><div class="muted small">' + esc(M.fphone(r.phone)) + ' · ' + (c ? (st.visits ? st.visits + (st.visits === 1 ? ' visita' : ' visitas') : 'cliente cadastrada') : 'cliente nova') + '</div></div><span class="pill ' + s[1] + '">' + s[0] + '</span></div>' +
    (appt ? '<button class="ap-when ok" data-a="rq-appt" data-id="' + esc(appt.id) + '" style="width:100%;text-align:left">' + IC.calchk + '<div class="grow"><b>' + esc(M.cap(M.dlong(appt.date))) + '</b><div class="small">' + esc(appt.start + ' às ' + appt.end) + ' · ' + esc((M.pro(appt.proId) || {}).name || '') + '</div></div>' + M.chev + '</button>'
      : '<div class="ap-when">' + IC.cal + '<div><b>Preferência: ' + esc(M.reqPref(r)) + '</b><div class="muted small">' + (p ? 'com ' + esc(p.name) : 'sem preferência de profissional') + '</div></div></div>') +
    '<div class="card pad">' + (r.items || []).map(function (i) { return '<div class="kv"><span>' + esc(i.name) + '</span><b>' + M.brl(i.price) + '</b></div>'; }).join('') +
    '<div class="kv total"><span>Estimado</span><b>' + M.brl(total(r)) + '</b></div><div class="kv"><span>Pagamento</span><b>' + esc(r.payment || '—') + '</b></div></div>' +
    (r.notes ? '<div class="card pad mt"><div class="caps muted" style="margin-bottom:6px">Sobre o cabelo</div>' + esc(r.notes) + '</div>' : '') +
    (c && c.anamnese && c.anamnese.alert ? '<div class="banner gold mt">' + IC.alert + '<span class="grow"><b>Atenção</b><small>' + esc(c.anamnese.alert) + '</small></span></div>' : '') +
    '<div class="btns mt"><button class="btn wa" data-a="rq-wa" data-id="' + esc(r.id) + '">' + IC.wa + 'Conversar no WhatsApp</button></div>' +
    (r.status === 'agendado' ? '' : '<div class="btns mt"><button class="btn pri" data-a="rq-book" data-id="' + esc(r.id) + '">' + IC.calchk + 'Agendar</button></div>') +
    '<div class="chips wrap mt">' + (r.status === 'novo' ? '<button class="chip" data-a="rq-st" data-v="conversando" data-id="' + esc(r.id) + '">Marcar “em conversa”</button>' : '') +
    (r.status === 'novo' || r.status === 'conversando' ? '<button class="chip" data-a="rq-no" data-id="' + esc(r.id) + '">Recusar</button>' : '') +
    (r.status === 'recusado' || r.status === 'cancelado' ? '<button class="chip" data-a="rq-st" data-v="novo" data-id="' + esc(r.id) + '">Reabrir</button>' : '') +
    (c ? '<button class="chip" data-a="rq-client" data-id="' + esc(c.id) + '">' + IC.user.replace('class="ic"', 'class="ic" style="width:15px;height:15px"') + 'Ficha da cliente</button>' : '') +
    '<button class="chip" data-a="rq-del" data-id="' + esc(r.id) + '">' + IC.trash.replace('class="ic"', 'class="ic" style="width:15px;height:15px"') + 'Excluir</button></div>' +
    '<p class="hint center mt">Pedido #' + esc(M.reqCode(r)) + ' · feito pelo catálogo em ' + esc(M.dtime(r.createdAt)) + (r.canceledByClient ? ' · cancelado pela cliente' : '') + '</p>';
}
function openReq(id) {
  var r = db.get('request', id); if (!r) return;
  var s = M.sheet({ title: 'Pedido de agendamento', body: body(r) });
  s.data.reqId = id;
  return s;
}
M.openRequest = openReq;
function refresh(s) { var r = db.get('request', s.data.reqId); if (r && !s.closed) s.set(body(r)); }
M.act['rq-open'] = function (el) { openReq(el.dataset.id); };
M.act['rq-appt'] = function (el, e, s) { s.close(); M.openAppt(el.dataset.id); };
M.act['rq-client'] = function (el, e, s) { s.close(); M.go('cliente/' + el.dataset.id); };
M.act['rq-st'] = function (el, e, s) { var r = db.get('request', el.dataset.id); db.save('request', Object.assign({}, r, { status: el.dataset.v, canceledByClient: false })); refresh(s); };
M.act['rq-wa'] = function (el, e, s) {
  var r = db.get('request', el.dataset.id), t = db.list('template').filter(function (x) { return x.key === 'pedido'; })[0];
  M.openWa(r.phone, M.fill(t ? t.text : 'Olá, {primeiro_nome}! Recebi seu pedido de {servicos}. Vamos combinar o horário? 💕', ctx(r)));
  if (r.status === 'novo') { db.save('request', Object.assign({}, r, { status: 'conversando' })); refresh(s); }
};
M.act['rq-no'] = function (el, e, s) {
  var r = db.get('request', el.dataset.id);
  M.confirm('Recusar o pedido de ' + M.first(r.name) + '? Ela vê o status na Minha área.', { ok: 'Recusar', danger: true }).then(function (ok) {
    if (!ok) return; db.save('request', Object.assign({}, r, { status: 'recusado' })); refresh(s);
    M.confirm('Avisar ' + M.first(r.name) + ' no WhatsApp e sugerir outra data?', { ok: 'Avisar', no: 'Agora não' }).then(function (y) { if (y) M.openWa(r.phone, 'Olá, ' + M.first(r.name) + '! Aqui é a Mima, do ' + M.cfg().salon.name + '. Infelizmente não consigo atender em ' + M.reqPref(r) + '. Podemos ver outro dia para você? 💕'); });
  });
};
M.act['rq-del'] = function (el, e, s) {
  M.confirm('Excluir este pedido? O agendamento (se houver) continua na agenda.', { ok: 'Excluir', danger: true }).then(function (ok) { if (ok) { db.remove('request', el.dataset.id); s.close(); M.toast('Pedido excluído'); } });
};
// cria a ficha (se ainda não existir) e abre o formulário de agendamento já preenchido
M.act['rq-book'] = function (el, e, s) {
  var r = db.get('request', el.dataset.id), c = reqClient(r);
  if (!c) c = db.save('client', { name: r.name, phone: r.phone, origin: 'Catálogo online', notes: r.notes || '' });
  if (r.clientId !== c.id) r = db.save('request', Object.assign({}, r, { clientId: c.id }));
  var pros = M.pros(), pid = r.proId && M.pro(r.proId) ? r.proId : (db.me() && db.me().proId) || (pros[0] || {}).id;
  var date = r.date && r.date >= M.today() ? r.date : M.today();
  var dur = M.sum(r.items || [], function (i) { return i.dur || 0; }) || 60;
  var start = r.time || firstFree(pid, date, dur, r.period);
  s.close();
  M.apptForm({ type: 'cliente', proId: pid, clientId: c.id, clientName: c.name, phone: c.phone, items: (r.items || []).map(function (i) { return Object.assign({}, i); }), date: date, start: start, end: M.hhmm(M.tmin(start) + dur), status: 'confirmado', notes: [r.notes, 'Pagamento: ' + (r.payment || '—')].filter(Boolean).join(' · '), source: 'catalogo', requestId: r.id });
};
// primeiro horário livre da profissional no período pedido (manhã, tarde, noite ou qualquer)
function firstFree(pid, date, dur, period) {
  var h = M.hoursFor(pid, date) || ['09:00', '19:00'], step = +M.cfg().step || 30;
  var lo = M.tmin(h[0]), hi = M.tmin(h[1]), rng = { manha: [0, 720], tarde: [720, 1080], noite: [1080, 1440] }[period] || [0, 1440];
  var p = M.pro(pid) || {}, busy = db.list('appt').filter(function (a) { return a.proId === pid && a.date === date && a.status !== 'cancelado' && a.status !== 'faltou'; });
  for (var t = Math.max(lo, rng[0]); t + dur <= hi && t < rng[1]; t += step) {
    if (M.proBreaks(p).some(function (b) { return t < M.tmin(b.end) && M.tmin(b.start) < t + dur; })) continue;
    if (!busy.some(function (a) { return t < M.tmin(a.end) && M.tmin(a.start) < t + dur; })) return M.hhmm(t);
  }
  return M.hhmm(Math.max(lo, rng[0]));
}
M.requestScheduled = function (reqId, appt) {
  var r = db.get('request', reqId); if (!r) return;
  db.save('request', Object.assign({}, r, { status: 'agendado', apptId: appt.id, clientId: appt.clientId || r.clientId }));
};
})();
