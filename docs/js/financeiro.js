/* =====================================================================
   Comandas, Cobranças e Despesas
   ===================================================================== */
(function () {
'use strict';
var db = M.db, esc = M.esc, IC = M.IC;

/* ---------------- escolher cliente (folha reutilizável) ---------------- */
M.pickClient = function (cb, title) {
  var draw = function (q) {
    var list = db.list('client').filter(function (c) { return M.match(q, [c.name, c.phone]); }).sort(M.alpha).slice(0, 40);
    return '<div class="list">' + list.map(function (c) { return '<button class="li" data-a="pc-pick" data-id="' + esc(c.id) + '">' + M.ava(c.name, '', 'sm') + '<span class="li-b"><b>' + esc(c.name) + '</b><small>' + esc(M.fphone(c.phone)) + '</small></span></button>'; }).join('') +
      '<button class="li" data-a="pc-new"><span class="li-ic gold">' + IC.plus + '</span><span class="li-b"><b>Cadastrar nova cliente' + (q ? ': ' + esc(q) : '') + '</b></span></button></div>';
  };
  var s = M.sheet({ title: title || 'Escolher cliente', cls: 'full', body: M.searchBox('pc-q', '', 'Buscar por nome ou telefone', 'pc-q') + '<div id="pc-res" class="mt">' + draw('') + '</div>' });
  s.data.cb = cb; s.data.draw = draw;
};
M.inputs['pc-q'] = function (el, e, s) { s.find('#pc-res').innerHTML = s.data.draw(el.value); s.data.q = el.value; };
M.act['pc-pick'] = function (el, e, s) { s.close(); s.data.cb(M.client(el.dataset.id)); };
M.act['pc-new'] = function (el, e, s) {
  var q = s.data.q || '', isPhone = M.dig(q).length >= 8; s.close();
  M.clientForm({ name: isPhone ? '' : q, phone: isPhone ? M.dig(q) : '' }, s.data.cb);
};

/* ================= COMANDAS ================= */
function nextNumber() { return db.list('comanda').reduce(function (m, c) { return Math.max(m, c.number || 0); }, 0) + 1; }
M.commissionFor = function (proId, item) {
  var p = M.pro(proId); if (!p) return 0;
  if (item.type === 'produto') return Number(p.productCommission || 0);
  if (item.type === 'servico' && item.refId) { var s = M.svc(item.refId); if (s && s.commission !== '' && s.commission != null) return Number(s.commission); }
  return Number(p.commission || 0);
};
M.newComanda = function (o) {
  o = o || {};
  var c = o.clientId && M.client(o.clientId);
  var cmd = db.save('comanda', { number: nextNumber(), date: M.today(), status: 'aberta', clientId: c ? c.id : null, clientName: c ? c.name : (o.clientName || ''), proId: o.proId || (db.me() && db.me().proId) || (M.pros()[0] || {}).id, items: o.items || [], payments: [], discount: 0, discountType: 'valor', apptIds: o.apptIds || [] });
  M.go('comanda/' + cmd.id);
  return cmd;
};
M.comandaFromAppt = function (a) {
  var items = (a.items || []).map(function (i) { return { id: db.uid(), type: 'servico', refId: i.serviceId, name: i.name, qty: 1, price: i.price, proId: a.proId }; });
  if (a.priceOverride != null && items.length) {
    var sum = M.sum(items, function (i) { return i.price; }), left = a.priceOverride;
    items.forEach(function (i, k) { if (k === items.length - 1) i.price = Math.round(left * 100) / 100; else { i.price = sum ? Math.round(a.priceOverride * i.price / sum * 100) / 100 : 0; left -= i.price; } });
  }
  items.forEach(function (i) { i.commission = M.commissionFor(i.proId, i); });
  // usa sessão de pacote automaticamente quando a cliente tem saldo
  items.forEach(function (i) { var cp = pkgWithBalance(a.clientId, i.refId); if (cp) { i.pkgUse = cp.id; i.fullPrice = i.price; i.price = 0; } });
  var cmd = M.newComanda({ clientId: a.clientId, clientName: a.clientName, proId: a.proId, items: items, apptIds: [a.id] });
  db.save('appt', Object.assign({}, a, { comandaId: cmd.id }));
  return cmd;
};
function pkgWithBalance(clientId, serviceId) {
  if (!clientId || !serviceId) return null;
  var td = M.today();
  return db.list('clientpkg').filter(function (p) {
    return p.clientId === clientId && (!p.expires || p.expires >= td) && (p.items || []).some(function (i) { return i.serviceId === serviceId && (i.used || 0) < i.qty; });
  }).sort(M.by('createdAt'))[0] || null;
}
M.pkgWithBalance = pkgWithBalance;

M.cmdRow = function (c) {
  var tot = M.cmdTotal(c), st = c.status === 'aberta' ? '<span class="pill">Aberta</span>' : c.status === 'fechada' ? '<span class="pill ok">Fechada</span>' : '<span class="pill grey">Cancelada</span>';
  return '<a class="li" href="#/comanda/' + esc(c.id) + '"><span class="li-ic' + (c.status === 'fechada' ? ' gold' : '') + '">' + IC.comanda + '</span><span class="li-b"><b>#' + (c.number || '') + ' · ' + esc(c.clientName || 'Sem cliente') + '</b><small>' + M.dshort(c.closedDate || c.date) + ' · ' + (c.items || []).length + ' ' + ((c.items || []).length === 1 ? 'item' : 'itens') + '</small></span><span class="li-r"><b>' + M.brl(tot) + '</b>' + st + '</span></a>';
};
function cf() { return M.state.cmf || (M.state.cmf = { f: 'aberta', q: '' }); }
M.route('comandas', {
  title: 'Comandas', fab: 'cmd-new', tab: 'comandas',
  render: function () {
    var s = cf(), td = M.today(), all = db.list('comanda');
    var open = all.filter(function (c) { return c.status === 'aberta'; });
    var today = all.filter(function (c) { return c.status === 'fechada' && c.closedDate === td; });
    var list = all.filter(function (c) {
      if (s.f === 'aberta' && c.status !== 'aberta') return false;
      if (s.f === 'hoje' && !(c.status === 'fechada' && c.closedDate === td)) return false;
      if (s.f === 'mes' && !(c.status === 'fechada' && M.mkey(c.closedDate || '') === M.mkey(td))) return false;
      return M.match(s.q, [c.clientName, '#' + c.number, (c.items || []).map(function (i) { return i.name; }).join(' ')]);
    }).sort(M.by(function (c) { return (c.closedDate || c.date || '') + pad6(c.number); }, true));
    var kpis = '<div class="kpis">' + M.kpi('Abertas', open.length, M.brl(M.sum(open, M.cmdTotal))) + M.kpi('Fechadas hoje', today.length, M.brl(M.sum(today, M.cmdTotal))) + '</div>';
    var chips = [['aberta', 'Abertas'], ['hoje', 'Fechadas hoje'], ['mes', 'Fechadas no mês'], ['todas', 'Todas']].map(function (f) { return '<button class="chip' + (s.f === f[0] ? ' on' : '') + '" data-a="cm-f" data-v="' + f[0] + '">' + f[1] + '</button>'; }).join('');
    return kpis + '<div class="mt">' + M.searchBox('cm-q', s.q, 'Buscar por cliente, número ou item', 'cm-q') + '</div><div class="chips mt">' + chips + '</div><div class="mt" id="cm-list">' +
      (list.length ? '<div class="list">' + list.map(M.cmdRow).join('') + '</div>' : M.empty('Comandas', s.f === 'aberta' ? 'Nenhuma comanda aberta. Abra uma pelo botão + ou a partir de um agendamento.' : 'Nenhuma comanda aqui.')) + '</div>';
  }
});
function pad6(n) { return String(n || 0).padStart(6, '0'); }
M.act['cm-f'] = function (el) { cf().f = el.dataset.v; M.render(); };
M.inputs['cm-q'] = M.debounce(function (el) { cf().q = el.value; M.render(); }, 250);
M.act['cmd-new'] = function () { M.pickClient(function (c) { M.newComanda({ clientId: c.id }); }, 'Comanda para…'); };

/* ---------------- detalhe da comanda ---------------- */
function cmdView(c) {
  var open = c.status === 'aberta', pro = M.pro(c.proId);
  var st = M.cmdSubtotal(c), disc = M.cmdDiscount(c), tot = M.cmdTotal(c), paid = M.cmdPaid(c), left = Math.round((tot - paid) * 100) / 100;
  var items = (c.items || []).map(function (i) {
    var p = M.pro(i.proId);
    return '<div class="cmd-item"><span class="li-ic' + (i.type === 'produto' ? ' gold' : i.type === 'pacote' ? ' ok' : '') + '">' + (i.type === 'produto' ? IC.bag : i.type === 'pacote' ? IC.gift : IC.sparkle) + '</span>' +
      '<button class="grow" style="text-align:left" ' + (open ? 'data-a="ci-edit" data-id="' + esc(i.id) + '"' : '') + '><b style="display:block">' + esc(i.name) + (i.pkgUse ? ' <span class="pill ok">Pacote</span>' : '') + '</b><small class="muted">' + (p ? esc(M.first(p.name)) : 'Sem profissional') + (i.commission ? ' · comissão ' + M.pct(i.commission) : '') + (i.qty > 1 ? ' · ' + i.qty + ' × ' + M.brl(i.price) : '') + '</small></button>' +
      (open && i.type === 'produto' ? '<span class="qty"><button data-a="ci-qty" data-id="' + esc(i.id) + '" data-n="-1" aria-label="Menos">−</button><b>' + i.qty + '</b><button data-a="ci-qty" data-id="' + esc(i.id) + '" data-n="1" aria-label="Mais">+</button></span>' : '') +
      '<b class="nowrap" style="min-width:76px;text-align:right">' + M.brl((i.qty || 1) * i.price) + '</b></div>';
  }).join('');
  var pays = (c.payments || []).map(function (p, k) { return '<div class="kv"><span>' + IC.cash.replace('class="ic"', 'class="ic" style="width:16px;height:16px;vertical-align:-3px;color:var(--gold)"') + ' ' + esc(p.method) + '</span><b>' + M.brl(p.amount) + (open ? ' <button class="ib" style="width:30px;height:30px" data-a="cp-del" data-k="' + k + '" aria-label="Remover pagamento">' + IC.x + '</button>' : '') + '</b></div>'; }).join('');
  var apps = (c.apptIds || []).map(function (id) { return db.get('appt', id); }).filter(Boolean);
  var head = '<div class="card pad"><div class="row"><div class="grow"><div class="caps gold-c">Comanda #' + (c.number || '') + '</div><div style="font-size:19px;font-weight:600;margin-top:4px">' + esc(c.clientName || 'Sem cliente') + '</div><div class="muted small">' + M.cap(M.dlong(c.closedDate || c.date)) + (pro ? ' · ' + esc(pro.name) : '') + '</div></div>' +
    (c.status === 'aberta' ? '<span class="pill">Aberta</span>' : c.status === 'fechada' ? '<span class="pill ok">Fechada</span>' : '<span class="pill grey">Cancelada</span>') + '</div>' +
    (open ? '<div class="btns mt"><button class="btn sm line" data-a="cm-client">' + IC.user + (c.clientId ? 'Trocar cliente' : 'Escolher cliente') + '</button><button class="btn sm line" data-a="cm-pro">' + IC.team + 'Profissional</button></div>' : '') +
    (apps.length ? '<p class="hint">Atendimento de ' + apps.map(function (a) { return M.dshort(a.date) + ' ' + a.start; }).join(', ') + '</p>' : '') + '</div>';
  var itemsCard = M.sec('Itens', (c.items || []).length + '', open ? '<button class="lnk" data-a="ci-add">+ Adicionar</button>' : '') +
    '<div class="card pad" style="padding-top:4px;padding-bottom:4px">' + (items || '<div class="empty" style="padding:22px">Nenhum item. <button class="lnk" style="color:var(--rose-dd);font-weight:600" data-a="ci-add">Adicionar serviço ou produto</button></div>') + '</div>';
  var totals = '<div class="cmd-total mt"><div class="kv"><span>Subtotal</span><b>' + M.brl(st) + '</b></div>' +
    '<div class="kv"><span>Desconto' + (c.discountType === 'pct' && c.discount ? ' (' + M.pct(c.discount) + ')' : '') + '</span><b>' + (open ? '<button class="lnk" style="color:var(--rose-dd);font-weight:600" data-a="cm-disc">' + (disc ? '− ' + M.brl(disc) : 'Adicionar') + '</button>' : '− ' + M.brl(disc)) + '</b></div>' +
    '<div class="kv total"><span>Total</span><b>' + M.brl(tot) + '</b></div></div>';
  var payCard = M.sec('Pagamento', '', open && left > 0 ? '<button class="lnk" data-a="cp-add">+ Receber</button>' : '') +
    '<div class="card pad">' + (pays || '<p class="muted small" style="margin:4px 0">Nenhum pagamento lançado.</p>') +
    (left > 0.009 ? '<div class="kv total"><span>' + (open ? 'Falta receber' : 'Ficou em aberto') + '</span><b class="' + (open ? '' : 'warn-t') + '">' + M.brl(left) + '</b></div>' : left < -0.009 ? '<div class="kv total"><span>Troco</span><b class="ok-t">' + M.brl(-left) + '</b></div>' : '') + '</div>';
  var actions;
  if (open) actions = '<div class="btns mt2">' + (left > 0.009 ? '<button class="btn soft" data-a="cp-add">' + IC.cash + 'Receber ' + M.brl(left) + '</button>' : '') + '<button class="btn pri" data-a="cm-close">' + IC.chk + 'Fechar comanda</button></div><div class="btns mt"><button class="btn ghost sm" data-a="cm-cancel">Cancelar comanda</button></div>';
  else if (c.status === 'fechada') actions = '<div class="btns mt2"><button class="btn wa" data-a="cm-receipt">' + IC.wa + 'Enviar recibo</button><button class="btn line" data-a="cm-thanks">' + IC.heart + 'Agradecer</button></div><div class="btns mt"><button class="btn ghost sm" data-a="cm-reopen">Reabrir comanda</button><button class="btn ghost sm" data-a="cm-delete" style="color:var(--bad)">Excluir</button></div><p class="hint center">Fechada em ' + esc(M.dtime(c.closedAt)) + '</p>';
  else actions = '<div class="btns mt2"><button class="btn line" data-a="cm-delete">' + IC.trash + 'Excluir</button></div>';
  return head + itemsCard + totals + payCard + (c.notes ? '<div class="card pad mt"><div class="caps gold-c">Observações</div><p>' + esc(c.notes) + '</p></div>' : '') + actions;
}
M.route('comanda', {
  title: function (ctx) { var c = db.get('comanda', ctx.params[0]); return 'Comanda' + (c ? ' <small>#' + c.number + '</small>' : ''); },
  back: 'comandas', menu: 'comandas', tab: 'comandas',
  actions: function (ctx) { return '<button class="ib" data-a="cm-note" aria-label="Observações">' + IC.note + '</button>'; },
  render: function (ctx) { var c = db.get('comanda', ctx.params[0]); return c ? cmdView(c) : M.empty('Ops', 'Comanda não encontrada.', '<a class="btn line" href="#/comandas">Voltar</a>'); }
});
function curCmd() { return db.get('comanda', M.cur.params[0]); }
function saveCmd(patch) { var c = curCmd(); return db.save('comanda', Object.assign({}, c, patch)); }
M.act['cm-client'] = function () { M.pickClient(function (cl) { saveCmd({ clientId: cl.id, clientName: cl.name }); }); };
M.act['cm-pro'] = function (el) {
  var c = curCmd();
  M.menu(el, M.pros().map(function (p) { return { label: p.name, value: p.id, dot: p.color, on: c.proId === p.id }; })).then(function (v) {
    if (!v) return;
    var items = (c.items || []).map(function (i) { return i.proId === c.proId ? Object.assign({}, i, { proId: v, commission: M.commissionFor(v, i) }) : i; });
    saveCmd({ proId: v, items: items });
  });
};
M.act['cm-note'] = function () {
  var c = curCmd(); if (!c) return;
  M.sheet({ title: 'Observações', body: '<form data-f="cm-note">' + M.f.area('', 'notes', c.notes || '', 'rows="4"') + '<button class="btn pri block">Salvar</button></form>' });
};
M.forms['cm-note'] = function (f, d, s) { saveCmd({ notes: d.notes }); s.close(); };

/* adicionar item */
function addBody(tab, q) {
  var c = curCmd(), out = '';
  var tabs = '<div class="seg full" style="margin-bottom:12px">' + [['servico', 'Serviços'], ['produto', 'Produtos'], ['pacote', 'Pacotes']].map(function (t) { return '<button class="' + (tab === t[0] ? 'on' : '') + '" data-a="ci-tab" data-v="' + t[0] + '">' + t[1] + '</button>'; }).join('') + '</div>';
  if (tab === 'servico') {
    var list = M.services().filter(function (s) { return M.match(q, [s.name, s.cat]); });
    out = M.svcOpts(list).map(function (o) { var cp = c && pkgWithBalance(c.clientId, o.serviceId); return '<button class="li" data-a="ci-pick" data-t="servico" data-id="' + esc(o.v) + '"><span class="li-ic">' + IC.sparkle + '</span><span class="li-b"><b>' + esc(o.name) + '</b><small>' + esc((M.svc(o.serviceId) || {}).cat || '') + ' · ' + M.dur(o.dur) + (cp ? ' · tem pacote' : '') + '</small></span><span class="li-r"><b>' + M.brl(o.price) + '</b></span></button>'; }).join('');
  } else if (tab === 'produto') {
    var ps = db.list('product').filter(function (p) { return p.active !== false && M.match(q, [p.name, p.brand]); }).sort(M.alpha);
    out = ps.map(function (p) { return '<button class="li" data-a="ci-pick" data-t="produto" data-id="' + esc(p.id) + '"><span class="li-ic gold">' + IC.bag + '</span><span class="li-b"><b>' + esc(p.name) + '</b><small>' + esc(p.brand || '') + ' · estoque ' + (p.stock || 0) + '</small></span><span class="li-r"><b>' + M.brl(p.price) + '</b></span></button>'; }).join('');
  } else {
    var ks = db.list('package').filter(function (p) { return p.active !== false && M.match(q, [p.name]); }).sort(M.alpha);
    out = ks.map(function (p) { return '<button class="li" data-a="ci-pick" data-t="pacote" data-id="' + esc(p.id) + '"><span class="li-ic ok">' + IC.gift + '</span><span class="li-b"><b>' + esc(p.name) + '</b><small>' + esc((p.items || []).map(function (i) { var s = M.svc(i.serviceId); return i.qty + '× ' + (s ? s.name : '?'); }).join(', ')) + '</small></span><span class="li-r"><b>' + M.brl(p.price) + '</b></span></button>'; }).join('');
  }
  return tabs + M.searchBox('ci-q', q, 'Buscar', 'ci-q') + '<div class="list mt">' + (out || '<div class="empty" style="padding:20px">Nada cadastrado aqui ainda.</div>') + '<button class="li" data-a="ci-free"><span class="li-ic grey">' + IC.edit + '</span><span class="li-b"><b>Item avulso</b><small>Digite nome e valor</small></span></button></div>';
}
M.act['ci-add'] = function () { var s = M.sheet({ title: 'Adicionar à comanda', cls: 'full', body: addBody('servico', '') }); s.data.tab = 'servico'; s.data.q = ''; };
M.act['ci-tab'] = function (el, e, s) { s.data.tab = el.dataset.v; s.data.q = ''; s.set(addBody(s.data.tab, '')); };
M.inputs['ci-q'] = function (el, e, s) { s.data.q = el.value; var html = addBody(s.data.tab, el.value); var tmp = document.createElement('div'); tmp.innerHTML = html; s.find('.list').innerHTML = tmp.querySelector('.list').innerHTML; };
M.act['ci-pick'] = function (el, e, s) {
  var c = curCmd(), t = el.dataset.t, id = el.dataset.id, item;
  if (t === 'servico') { var v = M.svcPick(id); id = v.serviceId; item = { type: 'servico', refId: v.serviceId, variant: v.variant || '', name: v.name, qty: 1, price: v.price, proId: c.proId }; }
  else if (t === 'produto') {
    var p = db.get('product', id), ex = (c.items || []).filter(function (i) { return i.type === 'produto' && i.refId === id; })[0];
    if (ex) { saveCmd({ items: c.items.map(function (i) { return i === ex ? Object.assign({}, i, { qty: i.qty + 1 }) : i; }) }); s.close(); M.toast(p.name + ' (+1)'); return; }
    item = { type: 'produto', refId: id, name: p.name, qty: 1, price: p.price, proId: c.proId };
  } else { var k = db.get('package', id); item = { type: 'pacote', refId: id, name: 'Pacote ' + k.name, qty: 1, price: k.price, proId: c.proId }; }
  item.id = db.uid(); item.commission = M.commissionFor(item.proId, item);
  var add = function () { saveCmd({ items: (c.items || []).concat([item]) }); s.close(); M.toast(item.name + ' adicionado'); };
  if (t === 'servico') {
    var cp = pkgWithBalance(c.clientId, id);
    if (cp) return M.confirm(c.clientName + ' tem sessão disponível no pacote “' + cp.name + '”. Usar uma sessão (sem cobrar)?', { title: 'Usar pacote', ok: 'Usar sessão', no: 'Cobrar normal' }).then(function (ok) { if (ok) { item.pkgUse = cp.id; item.fullPrice = item.price; item.price = 0; } add(); });
  }
  if (t === 'pacote' && !c.clientId) return M.toast('Escolha a cliente antes de vender um pacote', true);
  add();
};
M.act['ci-free'] = function (el, e, s) {
  s.set('<form data-f="ci-free">' + M.f.text('Descrição', 'name', '', 'required autofocus') + M.f.money('Valor', 'price', 0) + M.f.select('Tipo', 'type', [{ v: 'servico', l: 'Serviço' }, { v: 'produto', l: 'Produto' }]) + '<button class="btn pri block">Adicionar</button></form>');
};
M.forms['ci-free'] = function (f, d, s) {
  if (!d.name) return M.toast('Escreva a descrição', true);
  var c = curCmd(), item = { id: db.uid(), type: d.type, refId: null, name: d.name, qty: 1, price: d.price, proId: c.proId };
  item.commission = M.commissionFor(item.proId, item);
  saveCmd({ items: (c.items || []).concat([item]) }); s.close();
};
M.act['ci-qty'] = function (el) {
  var c = curCmd(), n = +el.dataset.n;
  var items = c.items.map(function (i) { return i.id === el.dataset.id ? Object.assign({}, i, { qty: Math.max(0, (i.qty || 1) + n) }) : i; }).filter(function (i) { return i.qty > 0; });
  saveCmd({ items: items });
};
M.act['ci-edit'] = function (el) {
  var c = curCmd(), i = c.items.filter(function (x) { return x.id === el.dataset.id; })[0]; if (!i) return;
  var s = M.sheet({ title: i.name, body: '<form data-f="ci-save">' +
    '<div class="f2">' + M.f.money('Valor unitário', 'price', i.price) + M.f.number('Quantidade', 'qty', i.qty || 1, 'min="1" step="1"') + '</div>' +
    M.f.select('Profissional', 'proId', [{ v: '', l: 'Sem profissional' }].concat(M.pros().map(function (p) { return { v: p.id, l: p.name }; })), i.proId) +
    M.f.number('Comissão (%)', 'commission', i.commission || 0, 'min="0" max="100" step="0.5"', 'Calculada automaticamente pelo cadastro. Ajuste só para este item.') +
    (i.pkgUse ? M.f.toggle('Usar sessão do pacote', 'usePkg', true, 'Desmarque para cobrar o valor normal') : '') +
    '<div class="btns"><button type="button" class="btn danger" data-a="ci-del" data-id="' + esc(i.id) + '">' + IC.trash + 'Remover</button><button class="btn pri">Salvar</button></div></form>' });
  s.data.itemId = i.id;
};
M.forms['ci-save'] = function (f, d, s) {
  var c = curCmd();
  var items = c.items.map(function (i) {
    if (i.id !== s.data.itemId) return i;
    var n = Object.assign({}, i, { price: d.price, qty: Math.max(1, Math.round(d.qty || 1)), proId: d.proId || null, commission: d.commission });
    if (i.pkgUse && d.usePkg === false) { n.price = i.fullPrice != null ? i.fullPrice : d.price; delete n.pkgUse; delete n.fullPrice; }
    if (d.proId !== i.proId && d.commission === i.commission) n.commission = M.commissionFor(d.proId, n);
    return n;
  });
  saveCmd({ items: items }); s.close();
};
M.act['ci-del'] = function (el, e, s) { var c = curCmd(); saveCmd({ items: c.items.filter(function (i) { return i.id !== el.dataset.id; }) }); s.close(); };
M.act['cm-disc'] = function () {
  var c = curCmd();
  M.sheet({ title: 'Desconto', body: '<form data-f="cm-disc"><div class="field"><label>Tipo</label>' + M.f.pick('discountType', [{ v: 'valor', l: 'Em reais (R$)' }, { v: 'pct', l: 'Porcentagem (%)' }], c.discountType || 'valor') + '</div>' + M.f.text('Valor do desconto', 'discount', c.discount ? String(c.discount).replace('.', ',') : '', 'inputmode="decimal" data-t="num" placeholder="0"') + '<button class="btn pri block">Aplicar</button></form>' });
};
M.forms['cm-disc'] = function (f, d, s) { saveCmd({ discount: Math.max(0, d.discount || 0), discountType: d.discountType || 'valor' }); s.close(); };

/* pagamentos */
M.act['cp-add'] = function () {
  var c = curCmd(), left = Math.max(0, M.cmdTotal(c) - M.cmdPaid(c));
  var methods = M.paymentNames();
  M.sheet({ title: 'Receber pagamento', sub: 'Falta ' + M.brl(left), body: '<form data-f="cp-add"><div class="field"><label>Forma de pagamento</label>' + M.f.pick('method', methods, methods[0]) + '</div>' + M.f.money('Valor recebido', 'amount', left, 'autofocus') +
    '<p class="hint">Pode dividir: lance uma parte no Pix e outra no cartão, por exemplo.</p><button class="btn pri block mt">Lançar pagamento</button></form>' });
};
M.forms['cp-add'] = function (f, d, s) {
  if (!d.method) return M.toast('Escolha a forma de pagamento', true);
  if (!(d.amount > 0)) return M.toast('Informe o valor', true);
  var c = curCmd(); saveCmd({ payments: (c.payments || []).concat([{ method: d.method, amount: d.amount, at: new Date().toISOString() }]) }); s.close();
};
M.act['cp-del'] = function (el) { var c = curCmd(), k = +el.dataset.k; saveCmd({ payments: c.payments.filter(function (p, i) { return i !== k; }) }); };

/* fechar comanda */
M.act['cm-close'] = function () {
  var c = curCmd(); if (!c.items || !c.items.length) return M.toast('Adicione pelo menos um item', true);
  var tot = M.cmdTotal(c), paid = M.cmdPaid(c), left = Math.round((tot - paid) * 100) / 100;
  if (left > 0.009) {
    if (!c.clientId) return M.toast('Falta receber ' + M.brl(left) + '. Lance o pagamento ou escolha a cliente para deixar em aberto.', true);
    var s = M.sheet({ title: 'Falta receber ' + M.brl(left), body: '<p style="margin-top:0;color:var(--ink-2)">Deixar esse valor em aberto como cobrança para ' + esc(c.clientName) + '?</p><form data-f="cm-close-debt">' + M.f.date('Vencimento', 'due', M.addDays(M.today(), 7)) + '<div class="btns"><button type="button" class="btn line" data-a="sh-close">Voltar</button><button class="btn pri">Fechar e cobrar depois</button></div></form>' });
    return;
  }
  closeCmd(c, null);
};
M.forms['cm-close-debt'] = function (f, d, s) { s.close(); closeCmd(curCmd(), d.due || M.today()); };
function closeCmd(c, due) {
  var td = M.today(), fx = { moves: [], pkgs: [], uses: [], charge: null, appts: [] };
  // estoque
  (c.items || []).forEach(function (i) {
    if (i.type !== 'produto' || !i.refId) return;
    var p = db.get('product', i.refId); if (!p) return;
    var mv = db.save('stockmove', { productId: p.id, qty: -(i.qty || 1), reason: 'venda', date: td, comandaId: c.id, note: 'Comanda #' + c.number });
    db.save('product', Object.assign({}, p, { stock: (p.stock || 0) - (i.qty || 1) })); fx.moves.push(mv.id);
  });
  // pacotes vendidos
  (c.items || []).forEach(function (i) {
    if (i.type !== 'pacote') return; var k = db.get('package', i.refId); if (!k) return;
    for (var n = 0; n < (i.qty || 1); n++) {
      var cp = db.save('clientpkg', { clientId: c.clientId, clientName: c.clientName, packageId: k.id, name: k.name, price: i.price, items: (k.items || []).map(function (x) { var s = M.svc(x.serviceId); return { serviceId: x.serviceId, name: s ? s.name : '', qty: x.qty, used: 0 }; }), soldAt: td, expires: k.validity ? M.addDays(td, k.validity) : null, comandaId: c.id, history: [] });
      fx.pkgs.push(cp.id);
    }
  });
  // sessões de pacote usadas
  (c.items || []).forEach(function (i) {
    if (!i.pkgUse) return; var cp = db.get('clientpkg', i.pkgUse); if (!cp) return;
    var items = cp.items.map(function (x) { return x.serviceId === i.refId ? Object.assign({}, x, { used: (x.used || 0) + (i.qty || 1) }) : x; });
    db.save('clientpkg', Object.assign({}, cp, { items: items, history: (cp.history || []).concat([{ date: td, serviceId: i.refId, comandaId: c.id }]) }));
    fx.uses.push({ cp: cp.id, serviceId: i.refId, qty: i.qty || 1 });
  });
  // saldo em aberto
  var left = Math.round((M.cmdTotal(c) - M.cmdPaid(c)) * 100) / 100;
  if (left > 0.009 && due) {
    var ch = db.save('charge', { clientId: c.clientId, clientName: c.clientName, description: 'Comanda #' + c.number + ' (' + M.dshort(td) + ')', amount: left, due: due, status: 'pendente', comandaId: c.id });
    fx.charge = ch.id;
  }
  // agendamentos ligados
  (c.apptIds || []).forEach(function (id) { var a = db.get('appt', id); if (a) { fx.appts.push({ id: id, status: a.status }); db.save('appt', Object.assign({}, a, { status: 'concluido', comandaId: c.id })); } });
  db.save('comanda', Object.assign({}, c, { status: 'fechada', closedAt: new Date().toISOString(), closedDate: td, effects: fx }));
  M.toast('Comanda fechada · ' + M.brl(M.cmdTotal(c)));
}
function revert(c) {
  var fx = c.effects || {};
  (fx.moves || []).forEach(function (id) { var mv = db.get('stockmove', id); if (!mv) return; var p = db.get('product', mv.productId); if (p) db.save('product', Object.assign({}, p, { stock: (p.stock || 0) - mv.qty })); db.remove('stockmove', id); });
  (fx.pkgs || []).forEach(function (id) { db.remove('clientpkg', id); });
  (fx.uses || []).forEach(function (u) { var cp = db.get('clientpkg', u.cp); if (!cp) return; db.save('clientpkg', Object.assign({}, cp, { items: cp.items.map(function (x) { return x.serviceId === u.serviceId ? Object.assign({}, x, { used: Math.max(0, (x.used || 0) - u.qty) }) : x; }), history: (cp.history || []).filter(function (h) { return h.comandaId !== c.id; }) })); });
  if (fx.charge) { var ch = db.get('charge', fx.charge); if (ch && ch.status !== 'pago') db.remove('charge', ch.id); }
}
M.act['cm-reopen'] = function () {
  var c = curCmd(), ch = c.effects && c.effects.charge && db.get('charge', c.effects.charge);
  M.confirm('Reabrir a comanda #' + c.number + '? Estoque, pacotes' + (ch ? ' e a cobrança em aberto' : '') + ' voltam ao que eram antes de fechar.' + (ch && ch.status === 'pago' ? ' A cobrança já recebida será mantida.' : ''), { ok: 'Reabrir' }).then(function (ok) {
    if (!ok) return; revert(c); db.save('comanda', Object.assign({}, c, { status: 'aberta', closedAt: null, closedDate: null, effects: null })); M.toast('Comanda reaberta');
  });
};
M.act['cm-cancel'] = function () {
  var c = curCmd();
  M.confirm('Cancelar e apagar a comanda #' + c.number + '?', { ok: 'Apagar', danger: true }).then(function (ok) {
    if (!ok) return; (c.apptIds || []).forEach(function (id) { var a = db.get('appt', id); if (a && a.comandaId === c.id) { var n = Object.assign({}, a); delete n.comandaId; db.save('appt', n); } });
    db.remove('comanda', c.id); M.toast('Comanda apagada'); M.go('comandas');
  });
};
M.act['cm-delete'] = function () {
  var c = curCmd();
  M.confirm('Excluir a comanda #' + c.number + '? Os valores saem do caixa e o estoque é devolvido.', { ok: 'Excluir', danger: true }).then(function (ok) {
    if (!ok) return; if (c.status === 'fechada') revert(c);
    (c.apptIds || []).forEach(function (id) { var a = db.get('appt', id); if (a && a.comandaId === c.id) { var n = Object.assign({}, a); delete n.comandaId; db.save('appt', n); } });
    db.remove('comanda', c.id); M.toast('Comanda excluída'); M.go('comandas');
  });
};
function receiptText(c) {
  var cfg = M.cfg(), L = [];
  L.push('*' + cfg.salon.name + '*'); L.push('Comanda #' + c.number + ' · ' + M.dfull(c.closedDate || c.date)); if (c.clientName) L.push('Cliente: ' + c.clientName); L.push('');
  (c.items || []).forEach(function (i) { L.push((i.qty > 1 ? i.qty + '× ' : '') + i.name + (i.pkgUse ? ' (pacote)' : '') + ' — ' + M.brl((i.qty || 1) * i.price)); });
  L.push(''); var d = M.cmdDiscount(c); if (d) L.push('Desconto: − ' + M.brl(d)); L.push('*Total: ' + M.brl(M.cmdTotal(c)) + '*');
  (c.payments || []).forEach(function (p) { L.push(p.method + ': ' + M.brl(p.amount)); });
  var left = M.cmdTotal(c) - M.cmdPaid(c); if (left > 0.009) L.push('Em aberto: ' + M.brl(left));
  L.push(''); L.push('Obrigada pela preferência! 💕');
  return L.join('\n');
}
M.act['cm-receipt'] = function () { var c = curCmd(), cl = M.client(c.clientId); M.openWa(cl && cl.phone, receiptText(c)); };
M.act['cm-thanks'] = function () {
  var c = curCmd(), cl = M.client(c.clientId); if (!cl || !cl.phone) return M.toast('Cliente sem WhatsApp cadastrado', true);
  var t = db.list('template').filter(function (x) { return x.key === 'agradecimento'; })[0];
  M.openWa(cl.phone, M.fill(t ? t.text : 'Obrigada pela visita, {primeiro_nome}! 💕', { cliente: cl.name, primeiro_nome: M.first(cl.name), valor: M.brl(M.cmdTotal(c)) }));
};

/* ================= COBRANÇAS ================= */
function chStatus(ch) {
  if (ch.status === 'pago') return '<span class="pill ok">Recebida</span>';
  var td = M.today(); if (!ch.due) return '<span class="pill">Em aberto</span>';
  if (ch.due < td) return '<span class="pill bad">Vencida</span>'; if (ch.due === td) return '<span class="pill warn">Vence hoje</span>';
  return '<span class="pill">Vence ' + M.dshort(ch.due) + '</span>';
}
M.chargeRow = function (ch) {
  return '<button class="li" data-a="ch-open" data-id="' + esc(ch.id) + '"><span class="li-ic' + (ch.status === 'pago' ? ' ok' : ch.due && ch.due < M.today() ? ' bad' : ' gold') + '">' + IC.charge + '</span><span class="li-b"><b>' + esc(ch.clientName || 'Cliente') + '</b><small>' + esc(ch.description || '') + (ch.status === 'pago' ? ' · recebida ' + M.dshort((ch.paidAt || '').slice(0, 10)) : '') + '</small></span><span class="li-r"><b>' + M.brl(ch.amount) + '</b>' + chStatus(ch) + '</span></button>';
};
M.route('cobrancas', {
  title: 'Cobranças', fab: 'ch-new',
  render: function () {
    var tab = M.state.chTab || 'aberto', td = M.today(), all = db.list('charge');
    var open = all.filter(function (c) { return c.status !== 'pago'; }), late = open.filter(function (c) { return c.due && c.due < td; });
    var mk = M.mkey(td), paidM = all.filter(function (c) { return c.status === 'pago' && M.mkey(c.paidAt || '') === mk; });
    var list = (tab === 'aberto' ? open.sort(M.by('due')) : all.filter(function (c) { return c.status === 'pago'; }).sort(M.by('paidAt', true)));
    return '<div class="kpis">' + M.kpi('A receber', M.brl(M.sum(open, function (c) { return c.amount; })), open.length + ' cobrança(s)', 'hero') + M.kpi('Vencidas', M.brl(M.sum(late, function (c) { return c.amount; })), late.length + ' cliente(s)') + M.kpi('Recebido no mês', M.brl(M.sum(paidM, function (c) { return c.paidAmount != null ? c.paidAmount : c.amount; })), paidM.length + ' pagamento(s)') + '</div>' +
      '<div class="seg full mt2"><button class="' + (tab === 'aberto' ? 'on' : '') + '" data-a="ch-tab" data-v="aberto">Em aberto</button><button class="' + (tab === 'pago' ? 'on' : '') + '" data-a="ch-tab" data-v="pago">Recebidas</button></div>' +
      '<div class="mt">' + (list.length ? '<div class="list">' + list.map(M.chargeRow).join('') + '</div>' : M.empty(tab === 'aberto' ? 'Em dia' : 'Cobranças', tab === 'aberto' ? 'Nenhum valor a receber. Saldos de comandas não pagas aparecem aqui.' : 'Nenhuma cobrança recebida ainda.')) + '</div>';
  }
});
M.act['ch-tab'] = function (el) { M.state.chTab = el.dataset.v; M.render(); };
function chForm(ch) {
  var cl = ch.clientId && M.client(ch.clientId);
  var s = M.sheet({ title: ch.id ? 'Editar cobrança' : 'Nova cobrança', body: '<form data-f="ch-save"><div class="field"><label>Cliente</label><div id="ch-cl">' + (cl ? '<div class="banner" style="margin:0">' + M.ava(cl.name, '', 'sm') + '<span class="grow"><b>' + esc(cl.name) + '</b></span><button type="button" class="btn sm soft" data-a="ch-pickc">Trocar</button></div>' : '<button type="button" class="btn line block" data-a="ch-pickc">' + IC.user + 'Escolher cliente</button>') + '</div></div>' +
    M.f.text('Descrição', 'description', ch.description || '', 'placeholder="Ex.: Restante da progressiva"') + '<div class="f2">' + M.f.money('Valor', 'amount', ch.amount) + M.f.date('Vencimento', 'due', ch.due || M.today()) + '</div><button class="btn pri block">Salvar</button></form>' });
  s.data.ch = Object.assign({}, ch);
}
M.act['ch-new'] = function (el) { chForm({ clientId: el && el.dataset && el.dataset.client || null }); };
M.act['ch-pickc'] = function (el, e, s) { M.pickClient(function (c) { s.data.ch.clientId = c.id; s.find('#ch-cl').innerHTML = '<div class="banner" style="margin:0">' + M.ava(c.name, '', 'sm') + '<span class="grow"><b>' + esc(c.name) + '</b></span><button type="button" class="btn sm soft" data-a="ch-pickc">Trocar</button></div>'; }); };
M.forms['ch-save'] = function (f, d, s) {
  var ch = s.data.ch; if (!ch.clientId) return M.toast('Escolha a cliente', true); if (!(d.amount > 0)) return M.toast('Informe o valor', true);
  var c = M.client(ch.clientId);
  db.save('charge', Object.assign({}, ch, { clientName: c.name, description: d.description || 'Valor em aberto', amount: d.amount, due: d.due, status: ch.status || 'pendente' }));
  s.close(); M.toast('Cobrança salva');
};
function chDetail(ch) {
  var c = M.client(ch.clientId);
  return '<div class="cl-hero" style="padding:16px"><div class="caps gold-c">' + esc(ch.description || 'Cobrança') + '</div><div style="font-size:30px;font-weight:600;margin:6px 0">' + M.brl(ch.amount) + '</div>' + chStatus(ch) + '</div>' +
    '<div class="card pad mt"><div class="kv"><span>Cliente</span><b>' + esc(ch.clientName) + '</b></div><div class="kv"><span>Vencimento</span><b>' + M.dfull(ch.due) + '</b></div>' +
    (ch.status === 'pago' ? '<div class="kv"><span>Recebida em</span><b>' + M.dfull((ch.paidAt || '').slice(0, 10)) + '</b></div><div class="kv"><span>Forma</span><b>' + esc(ch.method || '') + '</b></div>' : '') +
    (ch.comandaId ? '<div class="kv"><span>Origem</span><b><a href="#/comanda/' + esc(ch.comandaId) + '" data-a="sh-close">Ver comanda</a></b></div>' : '') + '</div>' +
    (ch.status !== 'pago' ? '<div class="btns mt"><button class="btn pri" data-a="ch-pay" data-id="' + esc(ch.id) + '">' + IC.cash + 'Receber</button>' + (c && c.phone ? '<button class="btn wa" data-a="ch-wa" data-id="' + esc(ch.id) + '">' + IC.wa + 'Cobrar</button>' : '') + '</div>' : '<div class="btns mt"><button class="btn line" data-a="ch-unpay" data-id="' + esc(ch.id) + '">Desfazer recebimento</button></div>') +
    '<div class="btns mt"><button class="btn ghost sm" data-a="ch-edit" data-id="' + esc(ch.id) + '">' + IC.edit + 'Editar</button><button class="btn ghost sm" style="color:var(--bad)" data-a="ch-del" data-id="' + esc(ch.id) + '">' + IC.trash + 'Excluir</button></div>';
}
M.act['ch-open'] = function (el) { var ch = db.get('charge', el.dataset.id); var s = M.sheet({ title: 'Cobrança', body: chDetail(ch) }); s.data.chId = ch.id; };
M.act['ch-edit'] = function (el, e, s) { s.close(); chForm(db.get('charge', el.dataset.id)); };
M.act['ch-del'] = function (el, e, s) { M.confirm('Excluir esta cobrança?', { ok: 'Excluir', danger: true }).then(function (ok) { if (ok) { db.remove('charge', el.dataset.id); M.closeSheets(); M.toast('Cobrança excluída'); } }); };
M.act['ch-wa'] = function (el) {
  var ch = db.get('charge', el.dataset.id), c = M.client(ch.clientId), t = db.list('template').filter(function (x) { return x.key === 'cobranca'; })[0];
  M.openWa(c.phone, M.fill(t ? t.text : 'Olá {primeiro_nome}, valor em aberto: {valor}', { cliente: c.name, primeiro_nome: M.first(c.name), valor: M.brl(ch.amount), descricao: ch.description || '', data: M.dfull(ch.due) }));
};
M.act['ch-pay'] = function (el, e, s) {
  var ch = db.get('charge', el.dataset.id), m = M.paymentNames();
  s.set('<form data-f="ch-pay"><div class="field"><label>Forma de pagamento</label>' + M.f.pick('method', m, m[0]) + '</div><div class="f2">' + M.f.money('Valor recebido', 'amount', ch.amount) + M.f.date('Data', 'date', M.today()) + '</div><p class="hint">Se receber só uma parte, o restante continua em aberto.</p><button class="btn pri block mt">Confirmar recebimento</button></form>', null, 'Receber ' + M.brl(ch.amount));
};
M.forms['ch-pay'] = function (f, d, s) {
  var ch = db.get('charge', s.data.chId); if (!(d.amount > 0)) return M.toast('Informe o valor', true);
  var at = (d.date || M.today()) + 'T12:00:00';
  if (d.amount < ch.amount - 0.009) {
    db.save('charge', Object.assign({}, ch, { amount: Math.round((ch.amount - d.amount) * 100) / 100 }));
    db.save('charge', { clientId: ch.clientId, clientName: ch.clientName, description: ch.description + ' (parcial)', amount: d.amount, paidAmount: d.amount, due: ch.due, status: 'pago', paidAt: at, method: d.method, comandaId: ch.comandaId || null });
    M.toast('Recebido ' + M.brl(d.amount) + '. Restam ' + M.brl(ch.amount - d.amount));
  } else { db.save('charge', Object.assign({}, ch, { status: 'pago', paidAt: at, method: d.method, paidAmount: d.amount })); M.toast('Cobrança recebida'); }
  s.close();
};
M.act['ch-unpay'] = function (el, e, s) { var ch = db.get('charge', el.dataset.id); db.save('charge', Object.assign({}, ch, { status: 'pendente', paidAt: null, method: null, paidAmount: null })); s.close(); M.toast('Recebimento desfeito'); };

/* ================= DESPESAS ================= */
function expMonth() { return M.state.expM || (M.state.expM = M.mkey(M.today())); }
M.route('despesas', {
  title: 'Despesas', fab: 'ex-new', admin: true,
  render: function () {
    var mk = expMonth(), td = M.today();
    var list = db.list('expense').filter(function (x) { return M.mkey(x.date || '') === mk; }).sort(M.by('date'));
    var paid = list.filter(function (x) { return x.paid; }), open = list.filter(function (x) { return !x.paid; });
    var byCat = {}; list.forEach(function (x) { byCat[x.category || 'Outros'] = (byCat[x.category || 'Outros'] || 0) + x.amount; });
    var cats = Object.keys(byCat).sort(function (a, b) { return byCat[b] - byCat[a]; }), max = cats.length ? byCat[cats[0]] : 1;
    var nav = '<div class="row" style="margin-bottom:12px"><button class="ib" data-a="ex-m" data-n="-1" aria-label="Mês anterior">' + IC.back + '</button><b class="grow center" style="font-size:16px">' + M.mlabel(mk) + '</b><button class="ib" data-a="ex-m" data-n="1" aria-label="Próximo mês">' + IC.next + '</button></div>';
    var kpis = '<div class="kpis">' + M.kpi('Total do mês', M.brl(M.sum(list, function (x) { return x.amount; })), list.length + ' lançamento(s)', 'hero') + M.kpi('Pagas', M.brl(M.sum(paid, function (x) { return x.amount; }))) + M.kpi('A pagar', M.brl(M.sum(open, function (x) { return x.amount; })), open.filter(function (x) { return x.date < td; }).length ? '<span class="bad-t">' + open.filter(function (x) { return x.date < td; }).length + ' atrasada(s)</span>' : '') + '</div>';
    var catHtml = cats.length ? M.sec('Por categoria') + '<div class="card pad">' + cats.map(function (k) { return '<div class="hbar"><div class="row"><span class="grow">' + esc(k) + '</span><b>' + M.brl(byCat[k]) + '</b></div><div class="tr"><i style="width:' + (byCat[k] / max * 100) + '%"></i></div></div>'; }).join('') + '</div>' : '';
    var rows = list.map(function (x) {
      var late = !x.paid && x.date < td;
      return '<div class="li"><button class="li-ic ' + (x.paid ? 'ok' : late ? 'bad' : 'grey') + '" data-a="ex-toggle" data-id="' + esc(x.id) + '" aria-label="' + (x.paid ? 'Marcar como não paga' : 'Marcar como paga') + '">' + (x.paid ? IC.chk : IC.clock) + '</button><button class="li-b" style="text-align:left" data-a="ex-edit" data-id="' + esc(x.id) + '"><b>' + esc(x.description) + '</b><small>' + M.dshort(x.date) + ' · ' + esc(x.category || '') + (x.paid ? ' · paga' : late ? ' · atrasada' : ' · a pagar') + (x.recurGroup ? ' · mensal' : '') + '</small></button><span class="li-r"><b>' + M.brl(x.amount) + '</b></span></div>';
    }).join('');
    return nav + kpis + catHtml + M.sec('Lançamentos') + (rows ? '<div class="list">' + rows + '</div>' : M.empty('Despesas', 'Nenhuma despesa em ' + M.mlabel(mk) + '. Toque em + para lançar aluguel, contas, produtos…'));
  }
});
M.act['ex-m'] = function (el) { M.state.expM = M.mshift(expMonth(), +el.dataset.n); M.render(); };
function exForm(x) {
  var cats = M.cfg().expenseCats || M.DEFAULT_SETTINGS.expenseCats;
  var s = M.sheet({ title: x.id ? 'Editar despesa' : 'Nova despesa', cls: 'full', body: '<form data-f="ex-save" id="exf">' +
    M.f.text('Descrição', 'description', x.description || '', 'required placeholder="Ex.: Aluguel, Conta de luz"') +
    '<div class="f2">' + M.f.money('Valor', 'amount', x.amount) + M.f.date('Vencimento', 'date', x.date || M.today()) + '</div>' +
    '<div class="field"><label>Categoria</label>' + M.f.pick('category', cats, x.category || cats[0]) + '</div>' +
    M.f.toggle('Já está paga', 'paid', x.id ? x.paid : true) +
    M.f.select('Forma de pagamento', 'method', [''].concat(M.paymentNames()), x.method) +
    M.f.select('Profissional (vales e adiantamentos)', 'proId', [{ v: '', l: '—' }].concat(M.pros().map(function (p) { return { v: p.id, l: p.name }; })), x.proId) +
    (x.id ? '' : '<div class="f2">' + M.f.select('Repetir', 'repeat', [{ v: '', l: 'Não' }, { v: 'm', l: 'Todo mês' }], '') + M.f.number('Por quantos meses', 'times', 12, 'min="2" max="36"') + '</div>') +
    M.f.area('Observações', 'notes', x.notes || '', 'rows="2"') +
    (x.id ? '<button type="button" class="btn danger block" data-a="ex-del" data-id="' + esc(x.id) + '">' + IC.trash + 'Excluir despesa</button>' : '') + '</form>',
    foot: '<button class="btn line" data-a="sh-close">Cancelar</button><button class="btn pri" data-a="ex-submit">Salvar</button>' });
  s.data.ex = x;
}
M.act['ex-new'] = function () { exForm({ date: M.mkey(M.today()) === expMonth() ? M.today() : expMonth() + '-05' }); };
M.act['ex-edit'] = function (el) { exForm(db.get('expense', el.dataset.id)); };
M.act['ex-submit'] = function (el, e, s) { var f = s.find('#exf'); M.forms['ex-save'](f, M.read(f), s); };
M.forms['ex-save'] = function (f, d, s) {
  if (!d.description) return M.toast('Escreva a descrição', true); if (!(d.amount > 0)) return M.toast('Informe o valor', true);
  var base = Object.assign({}, s.data.ex, { description: d.description, amount: d.amount, date: d.date, category: d.category, paid: !!d.paid, paidAt: d.paid ? (s.data.ex.paidAt || M.today()) : null, method: d.method || '', proId: d.proId || null, notes: d.notes || '' });
  if (!s.data.ex.id && d.repeat === 'm') {
    var g = db.uid(), n = Math.min(36, Math.max(2, d.times || 12)), list = [];
    for (var i = 0; i < n; i++) list.push(Object.assign({}, base, { date: M.addMonths(d.date, i), paid: i === 0 ? base.paid : false, paidAt: i === 0 ? base.paidAt : null, recurGroup: g }));
    db.saveMany('expense', list); M.toast(n + ' despesas mensais lançadas');
  } else { db.save('expense', base); M.toast('Despesa salva'); }
  s.close();
};
M.act['ex-toggle'] = function (el) { var x = db.get('expense', el.dataset.id); db.save('expense', Object.assign({}, x, { paid: !x.paid, paidAt: !x.paid ? M.today() : null })); M.toast(!x.paid ? 'Marcada como paga' : 'Marcada como a pagar'); };
M.act['ex-del'] = function (el, e, s) {
  var x = db.get('expense', el.dataset.id);
  var others = x.recurGroup ? db.list('expense').filter(function (y) { return y.recurGroup === x.recurGroup && y.date > x.date && !y.paid; }) : [];
  var ask = others.length ? M.menu(el, [{ label: 'Excluir só esta', value: 'one' }, { label: 'Esta e as próximas (' + (others.length + 1) + ')', value: 'all' }]) : M.confirm('Excluir esta despesa?', { ok: 'Excluir', danger: true }).then(function (ok) { return ok ? 'one' : null; });
  ask.then(function (v) {
    if (!v) return; if (v === 'all') others.forEach(function (y) { db.remove('expense', y.id); });
    if (x.payoutId) db.remove('payout', x.payoutId);
    db.remove('expense', x.id); M.closeSheets(); M.toast('Excluída');
  });
};
})();
