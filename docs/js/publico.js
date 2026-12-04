/* =====================================================================
   Página pública de agendamento (#agendar) — usada pelas clientes.
   ===================================================================== */
(function () {
'use strict';
var db = M.db, esc = M.esc, IC = M.IC;
var P = null; // dados públicos normalizados
var S = { step: 1, svcs: [], pro: null, date: null, month: null, time: null, name: '', phone: '', note: '', busy: false, done: null, err: '' };
try { var saved = JSON.parse(M.ls('mima-cliente') || '{}'); S.name = saved.name || ''; S.phone = saved.phone || ''; } catch (e) {}

function fromLocal() {
  var c = M.cfg();
  return {
    salon: c.salon, online: c.online, hours: c.hours, closedDays: (c.closedDays || []).map(function (x) { return x.date; }),
    pros: M.pros().filter(function (p) { return p.online !== false; }).map(function (p) { return { id: p.id, name: p.name, role: p.role, color: p.color, hours: p.hours || null, breakStart: p.breakStart, breakEnd: p.breakEnd, services: p.services || [], off: p.off || [] }; }),
    services: M.services().filter(function (s) { return s.online !== false; }).map(function (s) { return { id: s.id, name: s.name, cat: s.cat, price: s.price, dur: s.dur, priceFrom: s.priceFrom, desc: s.desc }; }),
    busy: db.list('appt').filter(function (a) { return a.status !== 'cancelado' && a.status !== 'faltou' && a.date >= M.today(); }).map(function (a) { return { proId: a.proId, date: a.date, start: a.start, end: a.end }; })
  };
}
function hoursFor(pro, ds) {
  if (P.closedDays.indexOf(ds) >= 0 || (pro.off || []).indexOf(ds) >= 0) return null;
  var dow = M.pd(ds).getDay(), h = pro.hours && pro.hours[dow] !== undefined ? pro.hours[dow] : P.hours[dow];
  return h && h[0] && h[1] ? h : null;
}
function totalDur() { return M.sum(S.svcs, function (id) { var s = svc(id); return s ? s.dur : 0; }) || 30; }
function totalPrice() { return M.sum(S.svcs, function (id) { var s = svc(id); return s ? s.price : 0; }); }
function svc(id) { return P.services.filter(function (s) { return s.id === id; })[0]; }
function pro(id) { return P.pros.filter(function (p) { return p.id === id; })[0]; }
function canDo(p) { return !p.services || !p.services.length || S.svcs.every(function (id) { return p.services.indexOf(id) >= 0; }); }
function eligible() { return P.pros.filter(canDo); }
function freeSlots(p, ds) {
  var h = hoursFor(p, ds); if (!h) return [];
  var o = P.online, step = +o.step || 30, d = totalDur(), out = [];
  var now = new Date(), minT = new Date(now.getTime() + (o.minAdvance || 0) * 3600e3);
  var busy = P.busy.filter(function (b) { return b.proId === p.id && b.date === ds; });
  for (var t = M.tmin(h[0]); t + d <= M.tmin(h[1]); t += step) {
    var dt = M.pd(ds); dt.setHours(0, t, 0, 0); if (dt < minT) continue;
    var e = t + d;
    if (p.breakStart && p.breakEnd && t < M.tmin(p.breakEnd) && M.tmin(p.breakStart) < e) continue;
    if (busy.some(function (b) { return t < M.tmin(b.end) && M.tmin(b.start) < e; })) continue;
    out.push(M.hhmm(t));
  }
  return out;
}
function slotsFor(ds) {
  if (S.pro) return freeSlots(pro(S.pro), ds).map(function (t) { return { t: t, p: S.pro }; });
  var m = {}; eligible().forEach(function (p) { freeSlots(p, ds).forEach(function (t) { if (!m[t]) m[t] = p.id; }); });
  return Object.keys(m).sort().map(function (t) { return { t: t, p: m[t] }; });
}
function lastDay() { return M.addDays(M.today(), Math.min(180, +P.online.maxDays || 60)); }

/* ---------------- telas ---------------- */
function hero(small) {
  var s = P.salon || {};
  return '<header class="pub-hero">' + M.logo(small) + (small ? '' : '<p>' + esc(P.online.bio || '') + '</p><div class="pub-info">' + (s.address ? '<span class="pill gold">' + IC.pin.replace('class="ic"', 'class="ic" style="width:14px;height:14px"') + esc(s.address) + '</span>' : '') + (s.instagram ? '<span class="pill gold">' + IC.insta.replace('class="ic"', 'class="ic" style="width:14px;height:14px"') + esc(s.instagram) + '</span>' : '') + '</div>') + '</header>';
}
function steps(n) { return '<div class="steps" aria-label="Passo ' + n + ' de 4">' + [1, 2, 3, 4].map(function (i) { return '<i class="' + (i <= n ? 'on' : '') + '"></i>'; }).join('') + '</div>'; }
function back(to) { return '<button class="btn ghost sm" data-a="pb-step" data-v="' + to + '" style="margin:-4px 0 6px -8px">' + IC.back + 'Voltar</button>'; }
function vServices() {
  var groups = {}; P.services.forEach(function (s) { (groups[s.cat || 'Serviços'] = groups[s.cat || 'Serviços'] || []).push(s); });
  var showP = P.online.showPrices !== false;
  var body = Object.keys(groups).map(function (g) {
    return M.sec(g) + '<div class="list">' + groups[g].map(function (s) {
      var on = S.svcs.indexOf(s.id) >= 0;
      return '<button class="li" data-a="pb-svc" data-id="' + esc(s.id) + '" aria-pressed="' + on + '"><span class="li-ic' + (on ? ' gold' : '') + '">' + (on ? IC.chk : IC.sparkle) + '</span><span class="li-b"><b>' + esc(s.name) + '</b><small>' + M.dur(s.dur) + (s.desc ? ' · ' + esc(s.desc) : '') + '</small></span>' + (showP ? '<span class="li-r"><b>' + M.brl(s.price) + '</b>' + (s.priceFrom ? '<small>a partir de</small>' : '') + '</span>' : '') + '</button>';
    }).join('') + '</div>';
  }).join('');
  var n = S.svcs.length;
  return hero() + '<main class="pub-wrap">' + steps(1) + '<h1 class="center" style="font-size:19px;margin:0 0 4px">Escolha o serviço</h1><p class="center muted small" style="margin:0 0 8px">Pode escolher mais de um</p>' + (body || M.empty('Em breve', 'Nenhum serviço disponível para agendamento online no momento.')) + '</main>' +
    '<div class="pub-cta"><button class="btn pri" data-a="pb-step" data-v="2"' + (n ? '' : ' disabled') + '>' + (n ? 'Continuar · ' + n + ' serviço' + (n > 1 ? 's' : '') + ' · ' + M.dur(totalDur()) : 'Escolha um serviço') + '</button></div>';
}
function vPro() {
  var list = eligible();
  var body = '<div class="list">' + (list.length > 1 ? '<button class="li" data-a="pb-pro" data-id=""><span class="ava gold">' + IC.star.replace('class="ic"', 'class="ic" style="width:20px;height:20px"') + '</span><span class="li-b"><b>Sem preferência</b><small>Primeiro horário livre</small></span>' + M.chev + '</button>' : '') +
    list.map(function (p) { return '<button class="li" data-a="pb-pro" data-id="' + esc(p.id) + '">' + M.ava(p.name, p.color) + '<span class="li-b"><b>' + esc(p.name) + '</b><small>' + esc(p.role || '') + '</small></span>' + M.chev + '</button>'; }).join('') + '</div>';
  return hero(true) + '<main class="pub-wrap">' + back(1) + steps(2) + '<h1 class="center" style="font-size:19px;margin:0 0 14px">Com quem?</h1>' + (list.length ? body : M.empty('Ops', 'Nenhuma profissional faz todos esses serviços juntos. Volte e escolha menos serviços.')) + '</main>';
}
function vTime() {
  var td = M.today(), lim = lastDay();
  if (!S.month) S.month = M.mkey(td);
  if (!S.date) { for (var d = td; d <= lim; d = M.addDays(d, 1)) if (slotsFor(d).length) { S.date = d; S.month = M.mkey(d); break; } }
  var k = S.month, first = M.pd(k + '-01').getDay(), total = +M.monthEnd(k).slice(8), cells = '';
  for (var i = 0; i < first; i++) cells += '<span></span>';
  for (var dd = 1; dd <= total; dd++) {
    var ds = k + '-' + M.pad(dd), ok = ds >= td && ds <= lim && slotsFor(ds).length > 0;
    cells += '<button class="' + (ds === S.date ? 'on ' : '') + (ds === td ? 'td' : '') + '"' + (ok ? ' data-a="pb-date" data-d="' + ds + '"' : ' disabled') + ' aria-label="' + esc(M.dlong(ds)) + '">' + dd + '</button>';
  }
  var cal = '<div class="cal"><div class="cal-h"><b>' + M.mlabel(k) + '</b><span><button class="ib" data-a="pb-month" data-n="-1"' + (k <= M.mkey(td) ? ' disabled' : '') + ' aria-label="Mês anterior">' + IC.back + '</button><button class="ib" data-a="pb-month" data-n="1"' + (k >= M.mkey(lim) ? ' disabled' : '') + ' aria-label="Próximo mês">' + IC.next + '</button></span></div><div class="cal-w">' + M.WK3.map(function (w) { return '<span>' + w[0] + '</span>'; }).join('') + '</div><div class="cal-g">' + cells + '</div></div>';
  var slots = S.date ? slotsFor(S.date) : [];
  var groups = [['Manhã', []], ['Tarde', []], ['Noite', []]];
  slots.forEach(function (x) { var m = M.tmin(x.t); groups[m < 720 ? 0 : m < 1080 ? 1 : 2][1].push(x); });
  var sl = S.date ? (slots.length ? groups.filter(function (g) { return g[1].length; }).map(function (g) { return '<div class="caps muted" style="margin:14px 2px 8px">' + g[0] + '</div><div class="slots">' + g[1].map(function (x) { return '<button class="slot' + (S.time === x.t ? ' on' : '') + '" data-a="pb-time" data-t="' + x.t + '" data-p="' + esc(x.p) + '">' + x.t + '</button>'; }).join('') + '</div>'; }).join('') : '<p class="muted center">Sem horários livres neste dia.</p>') : '<p class="muted center">Nenhum horário disponível nos próximos dias. Fale com a gente no WhatsApp.</p>';
  var p = S.pro && pro(S.pro);
  return hero(true) + '<main class="pub-wrap">' + back(2) + steps(3) + '<h1 class="center" style="font-size:19px;margin:0 0 4px">Dia e horário</h1><p class="center muted small" style="margin:0 0 14px">' + esc(S.svcs.map(function (id) { return (svc(id) || {}).name; }).join(' + ')) + (p ? ' · com ' + esc(M.first(p.name)) : '') + '</p>' + cal +
    (S.date ? '<h2 style="font-size:15px;margin:18px 2px 0">' + M.cap(M.dlong(S.date)) + '</h2>' : '') + sl + '</main>' +
    '<div class="pub-cta"><button class="btn pri" data-a="pb-step" data-v="4"' + (S.time ? '' : ' disabled') + '>' + (S.time ? 'Continuar · ' + M.dshort(S.date) + ' às ' + S.time : 'Escolha um horário') + '</button></div>';
}
function summary() {
  var p = pro(S.pro || S.timePro), showP = P.online.showPrices !== false;
  return '<div class="card pad"><div class="ap-when" style="margin-top:0">' + IC.cal + '<div><b>' + M.cap(M.dlong(S.date)) + '</b><div class="muted small">às ' + S.time + (p ? ' · com ' + esc(p.name) : '') + '</div></div></div>' +
    S.svcs.map(function (id) { var s = svc(id); return '<div class="kv"><span>' + esc(s.name) + '</span><b>' + (showP ? (s.priceFrom ? 'a partir de ' : '') + M.brl(s.price) : M.dur(s.dur)) + '</b></div>'; }).join('') + (showP && S.svcs.length > 1 ? '<div class="kv total"><span>Total</span><b>' + M.brl(totalPrice()) + '</b></div>' : '') + '</div>';
}
function vForm() {
  return hero(true) + '<main class="pub-wrap">' + back(3) + steps(4) + '<h1 class="center" style="font-size:19px;margin:0 0 14px">Seus dados</h1>' + summary() +
    '<form data-f="pb-book" id="pbf" class="card pad mt">' + M.f.text('Seu nome', 'name', S.name, 'required autocomplete="name" autocapitalize="words" placeholder="Nome e sobrenome"') + M.f.phone('WhatsApp', 'phone', S.phone, 'required') + M.f.area('Observação (opcional)', 'note', S.note, 'rows="2" placeholder="Ex.: cabelo na altura do ombro"') +
    (S.err ? '<p class="err">' + esc(S.err) + '</p>' : '') + '</form><p class="hint center">Seus dados são usados só para este agendamento.</p></main>' +
    '<div class="pub-cta"><button class="btn gold" data-a="pb-submit"' + (S.busy ? ' disabled' : '') + '>' + (S.busy ? 'Agendando…' : 'Confirmar agendamento') + '</button></div>';
}
function vDone() {
  var p = pro(S.pro || S.timePro), salon = P.salon || {}, auto = P.online.autoConfirm;
  var msg = 'Olá! Acabei de agendar pelo site:\n\n*' + S.svcs.map(function (id) { return svc(id).name; }).join(' + ') + '*\n🗓 ' + M.dlong(S.date) + ' às ' + S.time + (p ? '\n👩 Com ' + p.name : '') + '\n\nNome: ' + S.name + '\nWhatsApp: ' + M.fphone(S.phone);
  var end = M.hhmm(M.tmin(S.time) + totalDur()), dt = S.date.replace(/-/g, '');
  var ics = 'data:text/calendar;charset=utf-8,' + encodeURIComponent(['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Mima Vasconcelos//PT', 'BEGIN:VEVENT', 'UID:' + Date.now() + '@mima', 'DTSTAMP:' + new Date().toISOString().replace(/[-:]/g, '').slice(0, 15) + 'Z', 'DTSTART:' + dt + 'T' + S.time.replace(':', '') + '00', 'DTEND:' + dt + 'T' + end.replace(':', '') + '00', 'SUMMARY:' + (salon.name || 'Salão') + ' - ' + S.svcs.map(function (id) { return svc(id).name; }).join(' + '), 'LOCATION:' + (salon.address || ''), 'END:VEVENT', 'END:VCALENDAR'].join('\r\n'));
  return hero(true) + '<main class="pub-wrap center"><div class="done-seal">' + IC.chk + '</div><span class="script gold-t" style="font-size:52px">Obrigada!</span><h1 style="font-size:19px;margin:6px 0 6px">' + (auto ? 'Horário confirmado, ' : 'Pedido enviado, ') + esc(M.first(S.name)) + '</h1>' +
    '<p class="muted" style="margin:0 0 16px">' + (auto ? 'Seu horário está reservado. Te esperamos!' : 'Seu horário já está reservado e aguarda a confirmação do salão pelo WhatsApp.') + '</p>' + '<div style="text-align:left">' + summary() + '</div>' +
    '<div class="btns mt"><a class="btn line" href="' + esc(ics) + '" download="agendamento.ics">' + IC.cal + 'Salvar na agenda</a></div><button class="btn ghost mt" data-a="pb-again">Fazer outro agendamento</button></main>' +
    (salon.whats ? '<div class="pub-cta"><a class="btn wa" href="' + esc(M.waUrl(salon.whats, msg)) + '" target="_blank" rel="noopener">' + IC.wa + 'Avisar o salão no WhatsApp</a></div>' : '');
}
function render() {
  var app = document.getElementById('app'), html;
  if (!P) html = '<div class="auth">' + M.logo() + '<p class="muted">Carregando horários…</p></div>';
  else if (P.error) html = '<div class="auth">' + M.logo() + '<div class="card"><h1>Ops!</h1><p class="lead">' + esc(P.error) + '</p><button class="btn pri block" data-a="pb-retry">Tentar de novo</button></div></div>';
  else if (!P.online.enabled) html = '<div class="auth">' + M.logo() + '<div class="card center"><h1>Agenda online pausada</h1><p class="lead">No momento os agendamentos são feitos pelo WhatsApp.</p>' + (P.salon.whats ? '<a class="btn wa block" href="' + esc(M.waUrl(P.salon.whats, 'Olá! Gostaria de agendar um horário.')) + '">' + IC.wa + 'Falar no WhatsApp</a>' : '') + '</div></div>';
  else html = S.done ? vDone() : S.step === 2 ? vPro() : S.step === 3 ? vTime() : S.step === 4 ? vForm() : vServices();
  app.innerHTML = (db.cloud || !P || P.error ? '' : '<div class="demo-flag">Demonstração · no modo local os pedidos ficam só neste aparelho</div>') + '<div class="pub">' + html + '</div>';
}
function load() {
  return db.publicLoad().then(function (remote) {
    if (remote) { P = remote; P.closedDays = P.closedDays || []; P.busy = P.busy || []; P.online = Object.assign({}, M.DEFAULT_SETTINGS.online, P.online || {}); P.hours = P.hours || M.DEFAULT_SETTINGS.hours; P.salon = P.salon || {}; }
    else P = fromLocal();
    document.title = 'Agende seu horário · ' + ((P.salon && P.salon.name) || 'Estúdio Mima Vasconcelos');
    render();
  }, function () { P = { error: 'Não consegui carregar a agenda. Verifique a internet.' }; render(); });
}
M.startPublic = function () { M.publicMode = true; render(); load(); };

M.act['pb-retry'] = function () { P = null; render(); load(); };
M.act['pb-svc'] = function (el) {
  var id = el.dataset.id, i = S.svcs.indexOf(id);
  if (i >= 0) S.svcs.splice(i, 1); else S.svcs.push(id);
  S.date = null; S.time = null; render();
};
M.act['pb-step'] = function (el) {
  var v = +el.dataset.v;
  if (v === 2 && eligible().length === 1) { if (S.step === 1) { S.pro = eligible()[0].id; v = 3; } else v = 1; }
  S.step = v; S.err = ''; render(); window.scrollTo(0, 0);
};
M.act['pb-pro'] = function (el) { S.pro = el.dataset.id || null; S.date = null; S.time = null; S.month = null; S.step = 3; render(); window.scrollTo(0, 0); };
M.act['pb-month'] = function (el) { S.month = M.mshift(S.month, +el.dataset.n); render(); };
M.act['pb-date'] = function (el) { S.date = el.dataset.d; S.time = null; render(); };
M.act['pb-time'] = function (el) { S.time = el.dataset.t; S.timePro = el.dataset.p; render(); };
M.act['pb-submit'] = function () { var f = M.$('#pbf'); M.forms['pb-book'](f, M.read(f)); };
M.act['pb-again'] = function () { S.done = null; S.step = 1; S.svcs = []; S.date = null; S.time = null; S.pro = null; S.month = null; render(); window.scrollTo(0, 0); };
M.forms['pb-book'] = function (f, d) {
  S.name = d.name || ''; S.phone = d.phone || ''; S.note = d.note || '';
  if (S.name.trim().length < 3) { S.err = 'Digite seu nome completo.'; return render(); }
  if (S.phone.length < 10) { S.err = 'Digite seu WhatsApp com DDD.'; return render(); }
  var proId = S.pro || S.timePro, end = M.hhmm(M.tmin(S.time) + totalDur());
  var still = freeSlots(pro(proId), S.date).indexOf(S.time) >= 0;
  if (!still) { S.err = 'Esse horário acabou de ser ocupado. Escolha outro.'; S.step = 3; S.time = null; return render(); }
  M.ls('mima-cliente', JSON.stringify({ name: S.name, phone: S.phone }));
  S.busy = true; S.err = ''; render();
  var items = S.svcs.map(function (id) { var s = svc(id); return { serviceId: id, name: s.name, price: s.price, dur: s.dur }; });
  if (db.cloud) {
    db.publicBook({ proId: proId, date: S.date, start: S.time, services: S.svcs, name: S.name.trim(), phone: S.phone, note: S.note }).then(function () { S.busy = false; S.done = true; render(); window.scrollTo(0, 0); }, function (e) {
      S.busy = false; S.err = e.code === 'taken' ? 'Esse horário acabou de ser ocupado. Escolha outro.' : e.code === 'limit' ? 'Você já tem pedidos em aberto. Fale com o salão no WhatsApp.' : 'Não consegui agendar agora. Tente de novo.';
      if (e.code === 'taken') { S.step = 3; S.time = null; load(); } else render();
    });
    return;
  }
  // modo local (demonstração)
  var cl = db.list('client').filter(function (c) { return M.dig(c.phone) === S.phone; })[0] || db.save('client', { name: S.name.trim(), phone: S.phone, origin: 'Agendamento online' });
  db.save('appt', { type: 'cliente', proId: proId, clientId: cl.id, clientName: cl.name, phone: S.phone, items: items, date: S.date, start: S.time, end: end, status: P.online.autoConfirm ? 'confirmado' : 'agendado', source: 'online', seen: false, notes: S.note });
  P.busy.push({ proId: proId, date: S.date, start: S.time, end: end });
  S.busy = false; S.done = true; render(); window.scrollTo(0, 0);
};
})();
