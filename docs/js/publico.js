/* =====================================================================
   Área da cliente (#agendar): catálogo, pré-agendamento e "Minha área".
   A cliente escolhe serviço, comprimento, preferência de dia/horário e
   forma de pagamento. A Mima conversa pelo WhatsApp e marca na agenda.
   ===================================================================== */
(function () {
'use strict';
var db = M.db, esc = M.esc, IC = M.IC;
var P = null; // dados públicos normalizados
var S = { view: 'catalogo', cat: '', cart: [], pro: null, date: null, month: null, time: null, period: '', noDate: false, payment: '', name: '', phone: '', note: '', busy: false, err: '', done: null, mine: null, loadingMine: false };
var PERIODS = [['manha', 'Manhã', 0, 720], ['tarde', 'Tarde', 720, 1080], ['noite', 'Noite', 1080, 1440]];
try { var saved = JSON.parse(M.ls('mima-cliente') || '{}'); S.name = saved.name || ''; S.phone = saved.phone || ''; } catch (e) {}
try { S.cart = JSON.parse(sessionStorage.getItem('mima-cart') || '[]'); } catch (e) {}
if (location.hash.indexOf('#agendar/minha-area') === 0) S.view = 'meus';

/* ---------------- dados ---------------- */
function svcPublic(s) {
  return { id: s.id, name: s.name, cat: s.cat, price: s.price, dur: s.dur, priceFrom: s.priceFrom, desc: s.desc, note: s.note, finish: s.finish, variants: M.svcVariants(s), photo: s.photo || '', gallery: s.gallery || [], sort: s.sort || 0 };
}
function fromLocal() {
  var c = M.cfg();
  return {
    salon: c.salon, online: c.online, hours: c.hours, closedDays: (c.closedDays || []).map(function (x) { return x.date; }),
    payments: (c.payments || []).map(function (p) { return p.name; }), cats: c.serviceCats || [],
    pros: M.pros().filter(function (p) { return p.online !== false; }).map(function (p) { return { id: p.id, name: p.name, role: p.role, color: p.color, hours: p.hours || null, breaks: M.proBreaks(p), services: p.services || [], off: p.off || [] }; }),
    services: M.services().filter(function (s) { return s.online !== false; }).map(svcPublic),
    busy: db.list('appt').filter(function (a) { return a.status !== 'cancelado' && a.status !== 'faltou' && a.date >= M.today(); }).map(function (a) { return { proId: a.proId, date: a.date, start: a.start, end: a.end }; })
  };
}
function svc(id) { return P.services.filter(function (s) { return s.id === id; })[0]; }
function pro(id) { return P.pros.filter(function (p) { return p.id === id; })[0]; }
function lineOf(c) {
  var s = svc(c.serviceId); if (!s) return null;
  var v = c.variant && (s.variants || []).filter(function (x) { return x.name === c.variant; })[0];
  return { serviceId: s.id, variant: v ? v.name : '', name: s.name + (v ? ' (' + v.name + ')' : ''), price: v ? +v.price || 0 : +s.price || 0, dur: (v && +v.dur) || s.dur || 30, from: !!s.priceFrom };
}
function lines() { return S.cart.map(lineOf).filter(Boolean); }
function minPrice(s) { var vs = s.variants || []; return vs.length ? Math.min.apply(null, vs.map(function (v) { return +v.price || 0; })) : +s.price || 0; }
function totalDur() { return M.sum(lines(), function (l) { return l.dur; }) || 30; }
function totalPrice() { return M.sum(lines(), function (l) { return l.price; }); }
function anyFrom() { return lines().some(function (l) { return l.from; }); }
function saveCart() { try { sessionStorage.setItem('mima-cart', JSON.stringify(S.cart)); } catch (e) {} }
function showP() { return P.online.showPrices !== false; }
function money(v, from) { return (from ? 'a partir de ' : '') + M.brl(v); }

/* disponibilidade (só para sugerir horários livres) */
function hoursFor(p, ds) {
  if (P.closedDays.indexOf(ds) >= 0 || (p.off || []).indexOf(ds) >= 0) return null;
  var dow = M.pd(ds).getDay(), h = p.hours && p.hours[dow] !== undefined ? p.hours[dow] : P.hours[dow];
  return h && h[0] && h[1] ? h : null;
}
function canDo(p) { var ids = S.cart.map(function (c) { return c.serviceId; }); return !p.services || !p.services.length || ids.every(function (id) { return p.services.indexOf(id) >= 0; }); }
function eligible() { return P.pros.filter(canDo); }
function freeSlots(p, ds) {
  var h = hoursFor(p, ds); if (!h) return [];
  var o = P.online, step = +o.step || 30, d = totalDur(), out = [];
  var minT = new Date(Date.now() + (o.minAdvance || 0) * 3600e3);
  var busy = P.busy.filter(function (b) { return b.proId === p.id && b.date === ds; });
  for (var t = M.tmin(h[0]); t + d <= M.tmin(h[1]); t += step) {
    var dt = M.pd(ds); dt.setHours(0, t, 0, 0); if (dt < minT) continue;
    var e = t + d;
    if ((p.breaks || []).some(function (b) { return t < M.tmin(b.end) && M.tmin(b.start) < e; })) continue;
    if (busy.some(function (b) { return t < M.tmin(b.end) && M.tmin(b.start) < e; })) continue;
    out.push(M.hhmm(t));
  }
  return out;
}
function slotsFor(ds) {
  var list = S.pro ? [pro(S.pro)].filter(Boolean) : eligible(), m = {};
  list.forEach(function (p) { freeSlots(p, ds).forEach(function (t) { if (!m[t]) m[t] = p.id; }); });
  return Object.keys(m).sort();
}
function lastDay() { return M.addDays(M.today(), Math.min(180, +P.online.maxDays || 60)); }

/* "Minha área": pedidos feitos neste aparelho */
function myList() { try { return JSON.parse(M.ls('mima-pedidos') || '[]'); } catch (e) { return []; } }
// guarda só o necessário para acompanhar o status, e esquece pedidos com mais de 120 dias
function setMyList(l) {
  var lim = Date.now() - 120 * 864e5;
  M.ls('mima-pedidos', JSON.stringify(l.filter(function (x) { return !x.createdAt || Date.parse(x.createdAt) > lim; }).slice(0, 30).map(function (x) {
    var o = Object.assign({}, x); delete o.notes; delete o.phone; return o;
  })));
}
function code(r) { return String(r.token || r.id || '').replace(/[^a-z0-9]/gi, '').slice(-5).toUpperCase(); }

/* ---------------- pedaços de tela ---------------- */
function hero(small) {
  var s = P.salon || {};
  if (small) return '<header class="pub-hero sm">' + M.logo(true) + '</header>';
  var maps = s.address ? 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(s.address + (s.city ? ', ' + s.city : '')) : '';
  return '<header class="pub-hero">' + M.logo() + '<p>' + esc(P.online.bio || '') + '</p><div class="pub-info">' +
    (s.address ? '<a class="pill gold" href="' + esc(maps) + '" target="_blank" rel="noopener">' + IC.pin.replace('class="ic"', 'class="ic" style="width:14px;height:14px"') + esc(s.address) + '</a>' : '') +
    (s.instagram ? '<a class="pill gold" href="https://instagram.com/' + esc(String(s.instagram).replace(/^@/, '')) + '" target="_blank" rel="noopener">' + IC.insta.replace('class="ic"', 'class="ic" style="width:14px;height:14px"') + esc(s.instagram) + '</a>' : '') + '</div></header>';
}
function nav() {
  var n = myList().length;
  return '<nav class="pub-nav"><div class="seg full"><button class="' + (S.view !== 'meus' ? 'on' : '') + '" data-a="pb-view" data-v="catalogo">' + IC.sparkle + 'Catálogo</button><button class="' + (S.view === 'meus' ? 'on' : '') + '" data-a="pb-view" data-v="meus">' + IC.user + 'Minha área' + (n ? ' <span class="cnt">' + n + '</span>' : '') + '</button></div></nav>';
}
function back(to, label) { return '<button class="btn ghost sm pub-back" data-a="pb-view" data-v="' + to + '">' + IC.back + (label || 'Voltar') + '</button>'; }
function steps(n) { return '<div class="steps" aria-label="Passo ' + n + ' de 3">' + [1, 2, 3].map(function (i) { return '<i class="' + (i <= n ? 'on' : '') + '"></i>'; }).join('') + '</div>'; }
function inCart(id) { return S.cart.filter(function (c) { return c.serviceId === id; })[0]; }

/* ---------------- 1. catálogo ---------------- */
function vCatalog() {
  var cats = [];
  (P.cats || []).concat(P.services.map(function (s) { return s.cat || 'Outros'; })).forEach(function (c) { if (cats.indexOf(c) < 0 && P.services.some(function (s) { return (s.cat || 'Outros') === c; })) cats.push(c); });
  var list = P.services.filter(function (s) { return !S.cat || (s.cat || 'Outros') === S.cat; }).slice().sort(function (a, b) { return cats.indexOf(a.cat || 'Outros') - cats.indexOf(b.cat || 'Outros') || (a.sort || 0) - (b.sort || 0) || a.name.localeCompare(b.name); });
  var chips = cats.length > 1 ? '<div class="chips pub-cats">' + [['', 'Todos']].concat(cats.map(function (c) { return [c, c]; })).map(function (c) { return '<button class="chip' + (S.cat === c[0] ? ' on' : '') + '" data-a="pb-cat" data-v="' + esc(c[0]) + '">' + esc(c[1]) + '</button>'; }).join('') + '</div>' : '';
  var cards = list.map(function (s) {
    var on = inCart(s.id), vs = s.variants || [];
    return '<button class="pc" data-a="pb-open" data-id="' + esc(s.id) + '">' +
      '<span class="pc-ph"' + (s.photo ? ' style="background-image:url(\'' + esc(s.photo) + '\')"' : '') + '>' + (s.photo ? '' : '<span class="script gold-t">Mima</span>') + (s.finish ? '<i class="pc-tag">com finalização</i>' : '') + (on ? '<i class="pc-on">' + IC.chk + '</i>' : '') + '</span>' +
      '<span class="pc-b"><b>' + esc(s.name) + '</b>' + (showP() ? '<small>' + (vs.length || s.priceFrom ? 'a partir de ' : '') + '<em>' + M.brl(minPrice(s)) + '</em></small>' : '<small>' + M.dur(s.dur) + '</small>') + '</span></button>';
  }).join('');
  var n = S.cart.length;
  return hero() + nav() + '<main class="pub-wrap">' +
    '<div class="center" style="margin:6px 0 14px"><span class="script gold-t" style="font-size:44px">Catálogo</span><p class="muted small" style="margin:2px 0 0">Toque no serviço para ver fotos e valores</p></div>' +
    chips + (cards ? '<div class="pc-grid">' + cards + '</div>' : M.empty('Em breve', 'O catálogo está sendo preparado. Fale com a gente pelo WhatsApp.')) +
    (P.online.note ? '<p class="hint center" style="margin-top:18px">' + esc(P.online.note) + '</p>' : '') + footer() + '</main>' +
    (n ? '<div class="pub-cta"><button class="btn pri" data-a="pb-go" data-v="quando">' + IC.calchk + 'Pré-agendar · ' + n + (n > 1 ? ' serviços' : ' serviço') + (showP() ? ' · ' + money(totalPrice(), anyFrom()) : '') + '</button></div>' : '');
}
function footer() {
  var s = P.salon || {};
  return '<footer class="pub-foot">' + M.logo(true) + (s.address ? '<p>' + esc(s.address) + (s.city ? '<br>' + esc(s.city) : '') + '</p>' : '') +
    (s.whats ? '<a class="btn wa sm" href="' + esc(M.waUrl(s.whats, 'Olá! Vim pelo catálogo e tenho uma dúvida 💕')) + '" target="_blank" rel="noopener">' + IC.wa + 'Falar no WhatsApp</a>' : '') + '</footer>';
}

/* detalhe do serviço */
function detailBody(s, sel) {
  var vs = s.variants || [];
  var gal = (s.gallery || []).filter(Boolean);
  var body = (s.photo ? '<div class="pd-ph" style="background-image:url(\'' + esc(s.photo) + '\')"></div>' : '') +
    '<div class="pd-head"><h2>' + esc(s.name) + '</h2><div class="muted small">' + IC.clock.replace('class="ic"', 'class="ic" style="width:15px;height:15px"') + ' ' + M.dur(s.dur) + (s.finish ? ' · com finalização' : '') + '</div></div>' +
    (s.desc ? '<p class="pd-desc">' + esc(s.desc) + '</p>' : '') +
    (gal.length ? '<div class="caps muted" style="margin:16px 0 10px">Resultados</div><div class="pd-gal">' + gal.map(function (g) { return '<span style="background-image:url(\'' + esc(g) + '\')"></span>'; }).join('') + '</div>' : '');
  if (vs.length) {
    body += '<div class="caps muted" style="margin:18px 0 10px">Comprimento do cabelo</div><div class="pd-vars">' + vs.map(function (v) {
      return '<button class="pd-var' + (sel === v.name ? ' on' : '') + '" data-a="pb-var" data-v="' + esc(v.name) + '"><i>' + IC.chk + '</i><span>' + esc(v.name) + '</span>' + (showP() ? '<b>' + M.brl(v.price) + '</b>' : '') + '</button>';
    }).join('') + '</div>';
  } else if (showP()) body += '<div class="pd-price">' + (s.priceFrom ? '<small>a partir de</small>' : '') + '<b>' + M.brl(s.price) + '</b></div>';
  if (s.note) body += '<p class="hint" style="margin-top:12px">' + esc(s.note) + '</p>';
  return body;
}
function detailFoot(s, sel) {
  var has = inCart(s.id), vs = s.variants || [];
  var v = sel && vs.filter(function (x) { return x.name === sel; })[0];
  var price = v ? +v.price : (vs.length ? null : +s.price);
  if (vs.length && !v) return '<button class="btn pri" disabled>Escolha o comprimento</button>';
  return (has ? '<button class="btn line" data-a="pb-rm" data-id="' + esc(s.id) + '">Tirar do pedido</button>' : '') +
    '<button class="btn pri" data-a="pb-add" data-id="' + esc(s.id) + '">' + (has ? 'Atualizar' : IC.plus + 'Adicionar') + (showP() && price != null ? ' · ' + M.brl(price) : '') + '</button>';
}
M.act['pb-open'] = function (el) {
  var s = svc(el.dataset.id), c = inCart(s.id), sel = c ? c.variant : '';
  var sh = M.sheet({ title: s.cat || 'Serviço', cls: 'full pub-sheet', body: detailBody(s, sel), foot: detailFoot(s, sel) });
  sh.data.svc = s; sh.data.sel = sel;
};
M.act['pb-var'] = function (el, e, sh) {
  sh.data.sel = el.dataset.v;
  M.$$('.pd-var', sh.body()).forEach(function (b) { b.classList.toggle('on', b.dataset.v === sh.data.sel); });
  sh.set(null, detailFoot(sh.data.svc, sh.data.sel));
};
M.act['pb-add'] = function (el, e, sh) {
  var s = sh.data.svc, c = inCart(s.id);
  if (c) c.variant = sh.data.sel || ''; else S.cart.push({ serviceId: s.id, variant: sh.data.sel || '' });
  saveCart(); sh.close(); render(); M.toast(s.name + ' no seu pedido');
};
M.act['pb-rm'] = function (el, e, sh) {
  var id = el.dataset.id; S.cart = S.cart.filter(function (c) { return c.serviceId !== id; }); saveCart();
  if (sh && sh.close) sh.close(); render();
};
M.act['pb-cat'] = function (el) { S.cat = el.dataset.v; render(); };

/* ---------------- 2. quando ---------------- */
function cartCard(edit) {
  var ls = lines();
  return '<div class="card pad">' + ls.map(function (l) {
    return '<div class="kv"><span>' + (edit ? '<button class="pb-x" data-a="pb-rm" data-id="' + esc(l.serviceId) + '" aria-label="Remover">' + IC.x + '</button>' : '') + esc(l.name) + '</span><b>' + (showP() ? money(l.price, l.from) : M.dur(l.dur)) + '</b></div>';
  }).join('') + (showP() && ls.length > 1 ? '<div class="kv total"><span>Total estimado</span><b>' + money(totalPrice(), anyFrom()) + '</b></div>' : '') +
    (edit ? '<button class="btn ghost sm" data-a="pb-view" data-v="catalogo" style="margin:8px 0 -4px -8px">' + IC.plus + 'Adicionar outro serviço</button>' : '') + '</div>';
}
function vWhen() {
  if (!S.cart.length) { S.view = 'catalogo'; return vCatalog(); }
  var td = M.today(), lim = lastDay(), list = eligible();
  if (S.pro && !pro(S.pro)) S.pro = null;
  var pros = list.length > 1 ? '<h2 class="pub-h">Profissional</h2><div class="chips wrap">' + [{ id: '', name: 'Sem preferência' }].concat(list).map(function (p) { return '<button class="chip' + ((S.pro || '') === p.id ? ' on' : '') + '" data-a="pb-pro" data-id="' + esc(p.id) + '">' + (p.color ? '<i class="dot" style="background:' + esc(p.color) + '"></i>' : '') + esc(p.id ? M.first(p.name) : p.name) + '</button>'; }).join('') + '</div>' : '';
  if (!S.month) S.month = M.mkey(td);
  var k = S.month, first = M.pd(k + '-01').getDay(), total = +M.monthEnd(k).slice(8), cells = '';
  for (var i = 0; i < first; i++) cells += '<span></span>';
  for (var dd = 1; dd <= total; dd++) {
    var ds = k + '-' + M.pad(dd), ok = !S.noDate && ds >= td && ds <= lim && slotsFor(ds).length > 0;
    cells += '<button class="' + (ds === S.date && !S.noDate ? 'on ' : '') + (ds === td ? 'td' : '') + '"' + (ok ? ' data-a="pb-date" data-d="' + ds + '"' : ' disabled') + ' aria-label="' + esc(M.dlong(ds)) + '">' + dd + '</button>';
  }
  var cal = '<div class="cal' + (S.noDate ? ' off' : '') + '"><div class="cal-h"><b>' + M.mlabel(k) + '</b><span><button class="ib" data-a="pb-month" data-n="-1"' + (k <= M.mkey(td) ? ' disabled' : '') + ' aria-label="Mês anterior">' + IC.back + '</button><button class="ib" data-a="pb-month" data-n="1"' + (k >= M.mkey(lim) ? ' disabled' : '') + ' aria-label="Próximo mês">' + IC.next + '</button></span></div><div class="cal-w">' + M.WK3.map(function (w) { return '<span>' + w[0] + '</span>'; }).join('') + '</div><div class="cal-g">' + cells + '</div></div>';
  var times = '';
  if (S.date && !S.noDate) {
    var slots = slotsFor(S.date);
    var pers = PERIODS.filter(function (p) { return slots.some(function (t) { var m = M.tmin(t); return m >= p[2] && m < p[3]; }); });
    times = '<h2 class="pub-h">' + M.cap(M.dlong(S.date)) + '</h2><p class="muted small" style="margin:-4px 2px 10px">Escolha um período ou um horário livre — a Mima confirma com você.</p>' +
      '<div class="chips wrap">' + pers.map(function (p) { return '<button class="chip' + (S.period === p[0] ? ' on' : '') + '" data-a="pb-period" data-v="' + p[0] + '">' + p[1] + '</button>'; }).join('') + '<button class="chip' + (S.period === 'qualquer' ? ' on' : '') + '" data-a="pb-period" data-v="qualquer">Qualquer horário</button></div>' +
      (slots.length ? '<div class="slots" style="margin-top:12px">' + slots.map(function (t) { return '<button class="slot' + (S.time === t ? ' on' : '') + '" data-a="pb-time" data-t="' + t + '">' + t + '</button>'; }).join('') + '</div>' : '');
  }
  var ready = S.noDate || (S.date && (S.time || S.period));
  return hero(true) + '<main class="pub-wrap">' + back('catalogo', 'Catálogo') + steps(1) + '<h1 class="pub-t">Quando fica bom pra você?</h1>' + cartCard(true) + pros +
    '<h2 class="pub-h">Dia de preferência</h2>' + cal +
    '<label class="ck" style="margin-top:12px"><input type="checkbox" data-c="pb-nodate"' + (S.noDate ? ' checked' : '') + '><span>Prefiro combinar a data pelo WhatsApp</span></label>' + times + '</main>' +
    '<div class="pub-cta"><button class="btn pri" data-a="pb-go" data-v="dados"' + (ready ? '' : ' disabled') + '>' + (ready ? 'Continuar · ' + prefText() : 'Escolha o dia e o horário') + '</button></div>';
}
function periodLabel(v) { var p = PERIODS.filter(function (x) { return x[0] === v; })[0]; return p ? p[1].toLowerCase() : v === 'qualquer' ? 'qualquer horário' : ''; }
function prefText(r) {
  r = r || S;
  if (r.noDate || !r.date) return 'data a combinar';
  return M.dshort(r.date) + (r.time ? ' às ' + r.time : r.period ? ' · ' + periodLabel(r.period) : '');
}
M.act['pb-pro'] = function (el) { S.pro = el.dataset.id || null; if (S.date && !slotsFor(S.date).length) S.date = null; S.time = null; render(); };
M.act['pb-month'] = function (el) { S.month = M.mshift(S.month, +el.dataset.n); render(); };
M.act['pb-date'] = function (el) { S.date = el.dataset.d; S.time = null; S.period = ''; render(); };
M.act['pb-time'] = function (el) { S.time = el.dataset.t; S.period = ''; render(); };
M.act['pb-period'] = function (el) { S.period = el.dataset.v; S.time = null; render(); };
M.changes['pb-nodate'] = function (el) { S.noDate = el.checked; if (S.noDate) { S.time = null; S.period = ''; } render(); };

/* ---------------- 3. pagamento e dados ---------------- */
function vData() {
  if (!S.cart.length) { S.view = 'catalogo'; return vCatalog(); }
  var p = S.pro && pro(S.pro), pays = P.payments && P.payments.length ? P.payments : ['Pix', 'Dinheiro', 'Cartão de débito', 'Cartão de crédito'];
  return hero(true) + '<main class="pub-wrap">' + back('quando') + steps(2) + '<h1 class="pub-t">Pagamento e seus dados</h1>' +
    cartCard(false) +
    '<div class="ap-when">' + IC.cal + '<div><b>' + esc(M.cap(prefText())) + '</b><div class="muted small">' + (p ? 'com ' + esc(p.name) : 'sem preferência de profissional') + '</div></div></div>' +
    '<h2 class="pub-h">Forma de pagamento</h2><div class="chips wrap">' + pays.map(function (n) { return '<button class="chip' + (S.payment === n ? ' on' : '') + '" data-a="pb-pay" data-v="' + esc(n) + '">' + esc(n) + '</button>'; }).join('') + '</div>' +
    '<form data-f="pb-send" id="pbf" class="card pad mt">' + M.f.text('Seu nome', 'name', S.name, 'required autocomplete="name" autocapitalize="words" placeholder="Nome e sobrenome"') + M.f.phone('WhatsApp', 'phone', S.phone, 'required') +
    M.f.area('Conte sobre seu cabelo (opcional)', 'note', S.note, 'rows="3" placeholder="Ex.: cabelo abaixo do ombro, fiz progressiva há 4 meses, tenho foto de referência"') +
    (S.err ? '<p class="err">' + esc(S.err) + '</p>' : '') + '</form><p class="hint center">É um pré-agendamento: a Mima confere a agenda e confirma o horário com você pelo WhatsApp.</p></main>' +
    '<div class="pub-cta"><button class="btn gold" data-a="pb-send"' + (S.busy ? ' disabled' : '') + '>' + (S.busy ? 'Enviando…' : 'Enviar pré-agendamento') + '</button></div>';
}
M.act['pb-pay'] = function (el) { var f = M.$('#pbf'); if (f) keepForm(f); S.payment = el.dataset.v; S.err = ''; render(); };
function keepForm(f) { var d = M.read(f); S.name = d.name || ''; S.phone = d.phone || ''; S.note = d.note || ''; }
M.act['pb-send'] = function () { var f = M.$('#pbf'); M.forms['pb-send'](f, M.read(f)); };
M.forms['pb-send'] = function (f, d) {
  keepForm(f);
  if (S.name.trim().length < 3) { S.err = 'Digite seu nome completo.'; return render(); }
  if (S.phone.length < 10) { S.err = 'Digite seu WhatsApp com DDD.'; return render(); }
  if (!S.payment) { S.err = 'Escolha a forma de pagamento.'; return render(); }
  M.ls('mima-cliente', JSON.stringify({ name: S.name.trim(), phone: S.phone }));
  var req = { name: S.name.trim(), phone: S.phone, items: lines().map(function (l) { return { serviceId: l.serviceId, variant: l.variant, name: l.name, price: l.price, dur: l.dur }; }),
    proId: S.pro || null, date: S.noDate ? '' : S.date || '', time: S.noDate ? '' : S.time || '', period: S.noDate ? '' : S.period || '', payment: S.payment, notes: S.note || '' };
  S.busy = true; S.err = ''; render();
  var ok = function (res) {
    var r = Object.assign({}, req, { id: res.id, token: res.token, status: 'novo', createdAt: new Date().toISOString() });
    setMyList([r].concat(myList()));
    S.done = r; S.busy = false; S.cart = []; saveCart(); S.view = 'done'; S.date = null; S.time = null; S.period = ''; S.noDate = false; S.note = '';
    render(); window.scrollTo(0, 0);
  };
  if (db.cloud) {
    db.publicRequest(req).then(ok, function (e) { S.busy = false; S.err = e.code === 'limit' ? 'Você já tem pedidos em aberto. Fale com a gente pelo WhatsApp.' : 'Não consegui enviar agora. Verifique a internet e tente de novo.'; render(); });
    return;
  }
  // modo local (demonstração): grava direto na base deste aparelho
  var token = db.uid() + db.uid();
  var saved = db.save('request', Object.assign({}, req, { token: token, status: 'novo', source: 'online' }));
  ok({ id: saved.id, token: token });
};

/* ---------------- pedido enviado ---------------- */
function waMsg(r) {
  var p = r.proId && pro(r.proId);
  return 'Olá, Mima! ✨ Fiz um pré-agendamento pelo catálogo:\n\n' + r.items.map(function (i) { return '💇‍♀️ *' + i.name + '*' + (showP() ? ' — ' + M.brl(i.price) : ''); }).join('\n') +
    '\n🗓 Preferência: ' + prefText(r) + (p ? '\n👩 Com ' + M.first(p.name) : '') + '\n💳 Pagamento: ' + r.payment + (r.notes ? '\n📝 ' + r.notes : '') + '\n\nNome: ' + r.name + '\nPedido #' + code(r);
}
function vDone() {
  var r = S.done, salon = P.salon || {};
  return hero(true) + '<main class="pub-wrap center">' + steps(3) + '<div class="done-seal">' + IC.chk + '</div><span class="script gold-t" style="font-size:52px">Obrigada!</span>' +
    '<h1 style="font-size:19px;margin:6px 0 6px">Pedido enviado, ' + esc(M.first(r.name)) + '</h1>' +
    '<p class="muted" style="margin:0 0 16px">Agora é só mandar o pedido no WhatsApp: a Mima confere a agenda, tira suas dúvidas e confirma o horário com você.</p>' +
    '<div style="text-align:left">' + reqCard(r, true) + '</div>' +
    '<button class="btn line block mt" data-a="pb-view" data-v="meus">' + IC.user + 'Acompanhar na Minha área</button><button class="btn ghost block mt" data-a="pb-view" data-v="catalogo">Voltar ao catálogo</button></main>' +
    (salon.whats ? '<div class="pub-cta"><a class="btn wa" href="' + esc(M.waUrl(salon.whats, waMsg(r))) + '" target="_blank" rel="noopener">' + IC.wa + 'Enviar pedido no WhatsApp</a></div>' : '');
}

/* ---------------- Minha área ---------------- */
var ST = {
  novo: ['Aguardando a Mima', 'gold', 'Recebemos seu pedido. A Mima vai te chamar no WhatsApp.'],
  conversando: ['Em conversa', 'gold', 'Vocês estão combinando o horário pelo WhatsApp.'],
  agendado: ['Agendado', 'ok', ''],
  recusado: ['Não foi possível', 'grey', 'Esse horário não deu certo. Chame a gente para ver outra data.'],
  cancelado: ['Cancelado', 'grey', '']
};
function reqCard(r, compact) {
  var st = ST[r.status] || ST.novo, p = r.proId && pro(r.proId);
  var when = r.status === 'agendado' && r.appt ? '<div class="ap-when ok">' + IC.calchk + '<div><b>' + esc(M.cap(M.dlong(r.appt.date))) + '</b><div class="small">às ' + esc(r.appt.start) + (r.appt.proName ? ' · com ' + esc(r.appt.proName) : '') + '</div></div></div>'
    : '<div class="kv"><span>Preferência</span><b>' + esc(prefText(r)) + (p ? ' · ' + esc(M.first(p.name)) : '') + '</b></div>';
  return '<div class="card pad req">' + (compact ? '' : '<div class="row" style="margin-bottom:6px"><span class="pill ' + st[1] + '">' + st[0] + '</span><span class="grow"></span><small class="muted">#' + code(r) + ' · ' + esc(M.dshort((r.createdAt || '').slice(0, 10) || M.today())) + '</small></div>') +
    r.items.map(function (i) { return '<div class="kv"><span>' + esc(i.name) + '</span><b>' + (showP() ? M.brl(i.price) : '') + '</b></div>'; }).join('') + when +
    '<div class="kv"><span>Pagamento</span><b>' + esc(r.payment || '—') + '</b></div>' + (r.notes ? '<p class="muted small" style="margin:8px 0 0">“' + esc(r.notes) + '”</p>' : '') +
    (compact ? '' : (st[2] ? '<p class="small" style="margin:10px 0 0;color:var(--ink-2)">' + st[2] + '</p>' : '') + '<div class="btns" style="margin-top:12px">' +
      (P.salon.whats ? '<a class="btn sm wa" href="' + esc(M.waUrl(P.salon.whats, r.status === 'agendado' ? 'Olá, Mima! Sobre meu horário (pedido #' + code(r) + ')…' : waMsg(r))) + '" target="_blank" rel="noopener">' + IC.wa + 'WhatsApp</a>' : '') +
      (r.status === 'agendado' && r.appt ? '<a class="btn sm line" href="' + esc(ics(r)) + '" download="agendamento.ics">' + IC.cal + 'Salvar na agenda</a>' : '') +
      (r.status === 'novo' || r.status === 'conversando' ? '<button class="btn sm ghost" data-a="pb-cancel" data-t="' + esc(r.token) + '">Cancelar pedido</button>' : '') + '</div>') + '</div>';
}
function ics(r) {
  var a = r.appt, dt = a.date.replace(/-/g, ''), s = P.salon || {};
  return 'data:text/calendar;charset=utf-8,' + encodeURIComponent(['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Mima Vasconcelos//PT', 'BEGIN:VEVENT', 'UID:' + (r.id || code(r)) + '@mima', 'DTSTAMP:' + new Date().toISOString().replace(/[-:]/g, '').slice(0, 15) + 'Z', 'DTSTART:' + dt + 'T' + a.start.replace(':', '') + '00', 'DTEND:' + dt + 'T' + (a.end || a.start).replace(':', '') + '00', 'SUMMARY:' + (s.name || 'Salão') + ' - ' + r.items.map(function (i) { return i.name; }).join(' + '), 'LOCATION:' + (s.address || ''), 'END:VEVENT', 'END:VCALENDAR'].join('\r\n'));
}
function localStatus(list) {
  return list.map(function (x) {
    var r = db.get('request', x.id); if (!r) return x;
    var o = Object.assign({}, x, { status: r.status, appt: null });
    if (r.apptId) { var a = db.get('appt', r.apptId); if (a && a.status !== 'cancelado') { var p = M.pro(a.proId); o.appt = { date: a.date, start: a.start, end: a.end, proName: p ? M.first(p.name) : '' }; } }
    return o;
  });
}
function refreshMine() {
  var list = myList();
  if (!list.length) { S.mine = []; return render(); }
  if (!db.cloud) { S.mine = localStatus(list); setMyList(S.mine); return render(); }
  S.loadingMine = true; render();
  db.publicMy(list.map(function (x) { return x.token; })).then(function (rows) {
    var by = {}; (rows || []).forEach(function (r) { by[r.token] = r; });
    S.mine = list.map(function (x) { var r = by[x.token]; return r ? Object.assign({}, x, { status: r.status, appt: r.appt || null }) : x; });
    setMyList(S.mine); S.loadingMine = false; render();
  }, function () { S.mine = list; S.loadingMine = false; render(); M.toast('Sem internet: mostrando o último status salvo', true); });
}
function vMine() {
  var list = S.mine || myList();
  var hi = '<div class="center" style="margin:6px 0 16px"><span class="script gold-t" style="font-size:42px">' + (S.name ? 'Olá, ' + esc(M.first(S.name)) : 'Minha área') + '</span></div>';
  var body = list.length ? list.map(function (r) { return reqCard(r); }).join('') : M.empty('Ainda nada', 'Seus pedidos de agendamento aparecem aqui, com o status e o horário confirmado.', '<button class="btn pri" data-a="pb-view" data-v="catalogo">' + IC.sparkle + 'Ver catálogo</button>');
  return hero(true) + nav() + '<main class="pub-wrap">' + hi + (S.loadingMine ? '<p class="muted center small">Atualizando…</p>' : '') + body +
    (S.name || S.phone ? '<div class="card pad mt"><div class="row"><span class="grow"><b>' + esc(S.name || '') + '</b><div class="muted small">' + esc(M.fphone(S.phone) || '') + '</div></span><button class="btn sm ghost" data-a="pb-forget">Sair</button></div><p class="hint" style="margin:8px 0 0">Seus dados e pedidos ficam salvos só neste aparelho.</p></div>' : '') +
    footer() + '</main>' + (list.length ? '<div class="pub-cta"><button class="btn pri" data-a="pb-view" data-v="catalogo">' + IC.plus + 'Novo pedido</button></div>' : '');
}
M.act['pb-cancel'] = function (el) {
  var token = el.dataset.t;
  M.confirm('Cancelar este pedido de agendamento?', { ok: 'Cancelar pedido', no: 'Voltar', danger: true }).then(function (ok) {
    if (!ok) return;
    var done = function () { setMyList(myList().map(function (x) { return x.token === token ? Object.assign({}, x, { status: 'cancelado' }) : x; })); S.mine = null; refreshMine(); M.toast('Pedido cancelado'); };
    if (db.cloud) return db.publicCancel(token).then(done, function () { M.toast('Não consegui cancelar agora', true); });
    var r = db.list('request').filter(function (x) { return x.token === token; })[0];
    if (r && (r.status === 'novo' || r.status === 'conversando')) db.save('request', Object.assign({}, r, { status: 'cancelado', canceledByClient: true }));
    done();
  });
};
M.act['pb-forget'] = function () {
  M.confirm('Apagar seus dados e a lista de pedidos deste aparelho? Os pedidos continuam com a Mima.', { ok: 'Apagar', danger: true }).then(function (ok) {
    if (!ok) return; M.ls('mima-cliente', ''); M.ls('mima-pedidos', '[]'); S.name = ''; S.phone = ''; S.mine = []; render();
  });
};

/* ---------------- navegação ---------------- */
M.act['pb-view'] = function (el) { go(el.dataset.v); };
M.act['pb-go'] = function (el) { go(el.dataset.v); };
function go(v) {
  if (v === 'dados' && !(S.noDate || (S.date && (S.time || S.period)))) v = 'quando';
  S.view = v; S.err = '';
  if (v === 'quando' && eligible().length === 1) S.pro = eligible()[0].id;
  if (v === 'meus') { S.mine = null; refreshMine(); }
  else render();
  window.scrollTo(0, 0);
}
function render() {
  var app = document.getElementById('app'), html;
  if (!P) html = '<div class="auth">' + M.logo() + '<p class="muted">Carregando o catálogo…</p></div>';
  else if (P.error) html = '<div class="auth">' + M.logo() + '<div class="card"><h1>Ops!</h1><p class="lead">' + esc(P.error) + '</p><button class="btn pri block" data-a="pb-retry">Tentar de novo</button></div></div>';
  else if (!P.online.enabled) html = '<div class="auth">' + M.logo() + '<div class="card center"><h1>Catálogo em atualização</h1><p class="lead">No momento os agendamentos são feitos pelo WhatsApp.</p>' + (P.salon.whats ? '<a class="btn wa block" href="' + esc(M.waUrl(P.salon.whats, 'Olá! Gostaria de agendar um horário.')) + '">' + IC.wa + 'Falar no WhatsApp</a>' : '') + '</div></div>';
  else html = S.view === 'quando' ? vWhen() : S.view === 'dados' ? vData() : S.view === 'done' && S.done ? vDone() : S.view === 'meus' ? vMine() : vCatalog();
  app.innerHTML = (db.cloud || !P || P.error ? '' : '<div class="demo-flag">Demonstração · no modo local os pedidos ficam só neste aparelho</div>') + '<div class="pub">' + html + '</div>';
}
function load() {
  return db.publicLoad().then(function (remote) {
    if (remote) {
      P = remote; P.closedDays = P.closedDays || []; P.busy = P.busy || []; P.online = Object.assign({}, M.DEFAULT_SETTINGS.online, P.online || {});
      P.hours = P.hours || M.DEFAULT_SETTINGS.hours; P.salon = Object.assign({}, M.DEFAULT_SETTINGS.salon, P.salon || {}); P.services = P.services || []; P.pros = P.pros || []; P.payments = P.payments || []; P.cats = P.cats || [];
    } else P = fromLocal();
    S.cart = S.cart.filter(function (c) { return svc(c.serviceId); });
    document.title = 'Catálogo e agendamento · ' + ((P.salon && P.salon.name) || 'Estúdio Mima Vasconcelos');
    if (S.view === 'meus') refreshMine(); else render();
  }, function () { P = { error: 'Não consegui carregar o catálogo. Verifique a internet.' }; render(); });
}
M.act['pb-retry'] = function () { P = null; render(); load(); };
M.startPublic = function () { M.publicMode = true; render(); load(); };
})();
