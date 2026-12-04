/* =====================================================================
   Serviços & Pacotes · Produtos & Estoque
   ===================================================================== */
(function () {
'use strict';
var db = M.db, esc = M.esc, IC = M.IC;
var DURS = [15, 20, 30, 40, 45, 50, 60, 75, 90, 105, 120, 150, 180, 210, 240, 300];

/* ================= SERVIÇOS ================= */
function svcTab() { return M.state.svTab || 'servicos'; }
M.route('servicos', {
  title: 'Serviços & Pacotes', fab: 'sv-fab', admin: true,
  render: function () {
    var t = svcTab();
    var seg = '<div class="seg full" style="margin-bottom:14px"><button class="' + (t === 'servicos' ? 'on' : '') + '" data-a="sv-tab" data-v="servicos">Serviços</button><button class="' + (t === 'pacotes' ? 'on' : '') + '" data-a="sv-tab" data-v="pacotes">Pacotes</button><button class="' + (t === 'vendidos' ? 'on' : '') + '" data-a="sv-tab" data-v="vendidos">Vendidos</button></div>';
    return seg + (t === 'pacotes' ? pkgList() : t === 'vendidos' ? soldList() : svcList());
  }
});
M.act['sv-tab'] = function (el) { M.state.svTab = el.dataset.v; M.render(); };
M.act['sv-fab'] = function () { if (svcTab() === 'servicos') svcForm({}); else if (svcTab() === 'pacotes') pkgForm({ items: [] }); else M.pickClient(function (c) { M.sellPackage(c.id); }, 'Vender pacote para…'); };
function svcList() {
  var all = M.services(true);
  if (!all.length) return M.empty('Serviços', 'Cadastre os serviços do salão com valor, duração e comissão.', '<button class="btn pri" data-a="sv-fab">' + IC.plus + 'Novo serviço</button>');
  var groups = {}; all.forEach(function (s) { (groups[s.cat || 'Outros'] = groups[s.cat || 'Outros'] || []).push(s); });
  var order = M.cfg().serviceCats || [];
  return '<button class="banner rose" data-a="go" data-to="pagina" style="margin-bottom:14px"><span class="li-ic gold">' + IC.link + '</span><span class="grow"><b>Ver o catálogo como a cliente vê</b><small>Fotos, preços por comprimento e pedido de agendamento</small></span>' + M.chev + '</button>' +
    Object.keys(groups).sort(function (x, y) { var i = order.indexOf(x), j = order.indexOf(y); return (i < 0 ? 99 : i) - (j < 0 ? 99 : j) || x.localeCompare(y); }).map(function (g) {
      return M.sec(g, groups[g].length + '') + '<div class="list">' + groups[g].map(function (s) {
        var vs = M.svcVariants(s);
        var thumb = s.photo ? '<span class="li-ph" style="background-image:url(\'' + esc(s.photo) + '\')"></span>' : '<span class="li-ic">' + IC.sparkle + '</span>';
        return '<button class="li" data-a="sv-edit" data-id="' + esc(s.id) + '"' + (s.active === false ? ' style="opacity:.5"' : '') + '>' + thumb + '<span class="li-b"><b>' + esc(s.name) + '</b><small>' + M.dur(s.dur) + (vs.length ? ' · ' + vs.length + ' comprimentos' : '') + (s.commission !== '' && s.commission != null ? ' · comissão ' + M.pct(s.commission) : '') + (s.online === false ? ' · fora do catálogo' : '') + (s.active === false ? ' · inativo' : '') + '</small></span><span class="li-r"><b>' + M.brl(M.svcMin(s)) + '</b>' + (s.priceFrom || vs.length ? '<small>a partir de</small>' : '') + '</span></button>';
      }).join('') + '</div>';
    }).join('');
}
var LENS = ['Curto', 'Médio', 'Longo', 'Super longo'];
function varRow(v) {
  return '<div class="var-row"><input class="input" data-vn placeholder="Ex.: Curto" value="' + esc(v.name || '') + '"><input class="input" data-vp inputmode="decimal" placeholder="0,00" value="' + (v.price != null && v.price !== '' ? M.mval(v.price) : '') + '"><button type="button" class="ib" data-a="sv-vdel" aria-label="Remover">' + IC.x + '</button></div>';
}
function photoBox(src) {
  return '<div class="ph-box">' + (src ? '<img src="' + esc(src) + '" alt="">' : '<span class="muted small">Sem foto</span>') + '</div>';
}
function photoBtns(has) {
  return '<label class="btn sm soft">' + IC.upload + (has ? 'Trocar foto' : 'Escolher foto') + '<input type="file" accept="image/*" data-c="sv-photo" hidden></label>' + (has ? '<button type="button" class="btn sm ghost" data-a="sv-phdel">Remover</button>' : '');
}
function galHtml(list) {
  return (list || []).map(function (g, i) { return '<span class="gal-th"><img src="' + esc(g) + '" alt=""><button type="button" data-a="sv-gdel" data-i="' + i + '" aria-label="Remover">' + IC.x + '</button></span>'; }).join('') +
    ((list || []).length < 4 ? '<label class="gal-add">' + IC.plus + '<input type="file" accept="image/*" data-c="sv-gadd" hidden></label>' : '');
}
function svcForm(s) {
  var cats = M.cfg().serviceCats || [];
  var durOpts = DURS.slice(); if (s.dur && durOpts.indexOf(s.dur) < 0) durOpts.push(s.dur); durOpts.sort(function (a, b) { return a - b; });
  var vs = M.svcVariants(s);
  var sh = M.sheet({ title: s.id ? 'Editar serviço' : 'Novo serviço', cls: 'full', body: '<form data-f="sv-save" id="svf">' +
    '<div class="field"><label>Foto do catálogo</label><div id="sv-ph">' + photoBox(s.photo) + '</div><div class="btns" id="sv-phb" style="margin-top:8px">' + photoBtns(!!s.photo) + '</div></div>' +
    M.f.text('Nome do serviço', 'name', s.name, 'required placeholder="Ex.: Progressiva ácida"') +
    '<div class="field"><label>Categoria</label>' + M.f.pick('cat', cats, s.cat || cats[0]) + '<input class="input" name="newCat" placeholder="ou crie uma categoria nova" style="margin-top:8px"></div>' +
    '<div class="f2">' + M.f.money(vs.length ? 'Valor (sem variação)' : 'Valor', 'price', s.price) + M.f.select('Duração', 'dur', durOpts.map(function (d) { return { v: d, l: M.dur(d) }; }), s.dur || 60) + '</div>' +
    '<div class="field"><label>Preço por comprimento do cabelo</label><div id="sv-vars">' + vs.map(varRow).join('') + '</div>' +
    '<div class="btns" style="margin-top:8px"><button type="button" class="btn sm soft" data-a="sv-vadd">' + IC.plus + 'Variação</button>' + (vs.length ? '' : '<button type="button" class="btn sm ghost" data-a="sv-vlens">Curto · Médio · Longo · Super longo</button>') + '</div>' +
    '<p class="hint">Com variações, a cliente escolhe o comprimento no catálogo e o valor certo vai para a agenda e a comanda.</p></div>' +
    M.f.check('Valor “a partir de” (pode mudar após avaliação)', 'priceFrom', s.priceFrom) +
    M.f.check('Com finalização', 'finish', s.finish) +
    M.f.area('Descrição (aparece no catálogo)', 'desc', s.desc, 'rows="3"') +
    M.f.text('Observação no catálogo', 'note', s.note, 'placeholder="Ex.: Valores a partir de, podendo ter alteração após avaliação."') +
    '<div class="field"><label>Fotos de resultado</label><div class="gal" id="sv-gal">' + galHtml(s.gallery) + '</div></div>' +
    M.f.number('Comissão da profissional (%)', 'commission', s.commission, 'min="0" max="100" step="0.5" placeholder="Usar a comissão padrão de cada profissional"', 'Deixe em branco para usar a comissão padrão de cada profissional.') +
    M.f.number('Custo de material (R$, opcional)', 'cost', s.cost, 'min="0" step="0.01"', 'Usado para calcular a margem no relatório de performance.') +
    M.f.toggle('Aparece no catálogo online', 'online', s.online !== false) +
    M.f.toggle('Serviço ativo', 'active', s.active !== false) +
    (s.id ? '<button type="button" class="btn danger block mt" data-a="sv-del" data-id="' + esc(s.id) + '">' + IC.trash + 'Excluir serviço</button>' : '') + '</form>',
    foot: '<button class="btn line" data-a="sh-close">Cancelar</button><button class="btn pri" data-a="sv-submit">Salvar</button>' });
  sh.data.svc = s; sh.data.photo = s.photo || ''; sh.data.gallery = (s.gallery || []).slice();
}
M.act['sv-vadd'] = function (el, e, s) { var box = s.find('#sv-vars'); box.insertAdjacentHTML('beforeend', varRow({})); var all = M.$$('[data-vn]', box); all[all.length - 1].focus(); };
M.act['sv-vlens'] = function (el, e, s) { var box = s.find('#sv-vars'), p = M.read(s.find('#svf')).price || ''; box.innerHTML = LENS.map(function (n) { return varRow({ name: n, price: p }); }).join(''); el.style.display = 'none'; };
M.act['sv-vdel'] = function (el) { var r = el.closest('.var-row'); r.parentNode.removeChild(r); };
// reduz a foto no próprio aparelho antes de salvar
M.resizeImage = function (file, max, q) {
  return new Promise(function (res, rej) {
    var r = new FileReader();
    r.onload = function () { var img = new Image(); img.onload = function () { var k = Math.min(1, max / Math.max(img.width, img.height)), c = document.createElement('canvas'); c.width = Math.round(img.width * k); c.height = Math.round(img.height * k); c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); res(c.toDataURL('image/jpeg', q || 0.8)); }; img.onerror = rej; img.src = r.result; };
    r.onerror = rej; r.readAsDataURL(file);
  });
};
M.changes['sv-photo'] = function (el, e, s) {
  var f = el.files && el.files[0]; if (!f) return;
  M.resizeImage(f, 900, 0.8).then(function (url) { s.data.photo = url; s.find('#sv-ph').innerHTML = photoBox(url); s.find('#sv-phb').innerHTML = photoBtns(true); }, function () { M.toast('Não consegui abrir essa imagem', true); });
};
M.act['sv-phdel'] = function (el, e, s) { s.data.photo = ''; s.find('#sv-ph').innerHTML = photoBox(''); s.find('#sv-phb').innerHTML = photoBtns(false); };
M.changes['sv-gadd'] = function (el, e, s) {
  var f = el.files && el.files[0]; if (!f) return;
  M.resizeImage(f, 600, 0.78).then(function (url) { s.data.gallery.push(url); s.find('#sv-gal').innerHTML = galHtml(s.data.gallery); });
};
M.act['sv-gdel'] = function (el, e, s) { s.data.gallery.splice(+el.dataset.i, 1); s.find('#sv-gal').innerHTML = galHtml(s.data.gallery); };
M.act['sv-edit'] = function (el) { svcForm(M.svc(el.dataset.id)); };
M.act['sv-submit'] = function (el, e, s) { var f = s.find('#svf'); M.forms['sv-save'](f, M.read(f), s); };
M.forms['sv-save'] = function (f, d, s) {
  if (!d.name) return M.toast('Informe o nome do serviço', true);
  var cat = d.newCat || d.cat || 'Outros';
  if (d.newCat) { var cats = (M.cfg().serviceCats || []).slice(); if (cats.indexOf(d.newCat) < 0) { cats.push(d.newCat); M.saveCfg({ serviceCats: cats }); } }
  var commission = f.commission.value.trim() === '' ? '' : d.commission;
  var variants = M.$$('.var-row', f).map(function (r) { return { name: M.$('[data-vn]', r).value.trim(), price: M.num(M.$('[data-vp]', r).value) }; }).filter(function (v) { return v.name; });
  var price = variants.length ? Math.min.apply(null, variants.map(function (v) { return v.price; })) : d.price;
  db.save('service', Object.assign({}, s.data.svc, { name: d.name, cat: cat, price: price, dur: +d.dur || 60, variants: variants, priceFrom: !!d.priceFrom, finish: !!d.finish, commission: commission, cost: d.cost || 0, desc: d.desc || '', note: d.note || '', photo: s.data.photo || '', gallery: s.data.gallery, online: !!d.online, active: !!d.active }));
  s.close(); M.toast('Serviço salvo');
};
M.act['sv-del'] = function (el, e, s) {
  var v = M.svc(el.dataset.id);
  M.confirm('Excluir “' + v.name + '”? Agendamentos e comandas antigos continuam com o nome registrado.', { ok: 'Excluir', danger: true }).then(function (ok) { if (ok) { db.remove('service', v.id); M.closeSheets(); M.toast('Serviço excluído'); } });
};

/* ---------------- pacotes ---------------- */
function pkgFull(p) { return M.sum(p.items || [], function (i) { var s = M.svc(i.serviceId); return s ? s.price * i.qty : 0; }); }
function pkgList() {
  var ks = db.list('package').slice().sort(M.alpha);
  if (!ks.length) return M.empty('Pacotes', 'Monte pacotes como “4 hidratações” ou “Progressiva + 2 manutenções” e acompanhe as sessões de cada cliente.', '<button class="btn pri" data-a="sv-fab">' + IC.plus + 'Novo pacote</button>');
  return '<div class="list">' + ks.map(function (p) {
    var full = pkgFull(p), off = full > p.price ? Math.round((1 - p.price / full) * 100) : 0;
    return '<button class="li" data-a="pk-edit" data-id="' + esc(p.id) + '"' + (p.active === false ? ' style="opacity:.5"' : '') + '><span class="li-ic ok">' + IC.gift + '</span><span class="li-b"><b>' + esc(p.name) + '</b><small>' + esc((p.items || []).map(function (i) { var s = M.svc(i.serviceId); return i.qty + '× ' + (s ? s.name : '?'); }).join(' + ')) + (p.validity ? ' · validade ' + p.validity + ' dias' : '') + '</small></span><span class="li-r"><b>' + M.brl(p.price) + '</b>' + (off ? '<small class="ok-t">' + off + '% off</small>' : '') + '</span></button>';
  }).join('') + '</div>';
}
function pkgForm(p) {
  var qty = {}; (p.items || []).forEach(function (i) { qty[i.serviceId] = i.qty; });
  var rows = M.services().map(function (s) { return '<div class="cmd-item"><span class="grow"><b style="display:block">' + esc(s.name) + '</b><small class="muted">' + M.brl(s.price) + '</small></span><input class="input" style="width:80px;text-align:center" type="number" min="0" step="1" inputmode="numeric" name="q_' + esc(s.id) + '" value="' + (qty[s.id] || '') + '" placeholder="0" data-i="pk-calc"></div>'; }).join('');
  var sh = M.sheet({ title: p.id ? 'Editar pacote' : 'Novo pacote', cls: 'full', body: '<form id="pkf">' + M.f.text('Nome do pacote', 'name', p.name, 'required placeholder="Ex.: Cronograma capilar 4 sessões"') +
    '<div class="field"><label>Serviços e quantidade de sessões</label><div class="card" style="padding:0 14px">' + (rows || '<p class="hint" style="padding:12px 0">Cadastre serviços primeiro.</p>') + '</div><p class="hint" id="pk-full"></p></div>' +
    '<div class="f2">' + M.f.money('Valor do pacote', 'price', p.price) + M.f.number('Validade (dias)', 'validity', p.validity || 90, 'min="0" step="1"') + '</div>' +
    M.f.toggle('Pacote ativo', 'active', p.active !== false) +
    (p.id ? '<button type="button" class="btn danger block mt" data-a="pk-del" data-id="' + esc(p.id) + '">' + IC.trash + 'Excluir pacote</button>' : '') + '</form>',
    foot: '<button class="btn line" data-a="sh-close">Cancelar</button><button class="btn pri" data-a="pk-save">Salvar</button>' });
  sh.data.pkg = p; M.inputs['pk-calc'](null, null, sh);
}
M.inputs['pk-calc'] = function (el, e, s) {
  var f = s.find('#pkf'); if (!f) return;
  var full = M.sum(M.services(), function (v) { var i = f['q_' + v.id]; return i ? (+i.value || 0) * v.price : 0; });
  s.find('#pk-full').textContent = full ? 'Valor avulso: ' + M.brl(full) + (M.num(f.price.value) && M.num(f.price.value) < full ? ' · desconto de ' + Math.round((1 - M.num(f.price.value) / full) * 100) + '%' : '') : '';
};
M.act['pk-edit'] = function (el) { pkgForm(db.get('package', el.dataset.id)); };
M.act['pk-save'] = function (el, e, s) {
  var f = s.find('#pkf'), d = M.read(f);
  var items = M.services().map(function (v) { var q = Math.round(+(f['q_' + v.id] && f['q_' + v.id].value) || 0); return q > 0 ? { serviceId: v.id, qty: q } : null; }).filter(Boolean);
  if (!d.name) return M.toast('Dê um nome ao pacote', true); if (!items.length) return M.toast('Coloque pelo menos um serviço', true);
  db.save('package', Object.assign({}, s.data.pkg, { name: d.name, items: items, price: d.price, validity: Math.round(d.validity || 0), active: !!d.active }));
  s.close(); M.toast('Pacote salvo');
};
M.act['pk-del'] = function (el) { M.confirm('Excluir este pacote? Os pacotes já vendidos continuam valendo.', { ok: 'Excluir', danger: true }).then(function (ok) { if (ok) { db.remove('package', el.dataset.id); M.closeSheets(); } }); };
M.sellPackage = function (clientId) {
  var ks = db.list('package').filter(function (p) { return p.active !== false; }).sort(M.alpha);
  if (!ks.length) { M.toast('Cadastre um pacote primeiro', true); M.state.svTab = 'pacotes'; return M.go('servicos'); }
  M.sheet({ title: 'Vender pacote', body: '<div class="list">' + ks.map(function (p) { return '<button class="li" data-a="pk-sell" data-id="' + esc(p.id) + '" data-c="' + esc(clientId) + '"><span class="li-ic ok">' + IC.gift + '</span><span class="li-b"><b>' + esc(p.name) + '</b><small>' + (p.items || []).length + ' serviço(s)</small></span><span class="li-r"><b>' + M.brl(p.price) + '</b></span></button>'; }).join('') + '</div>' });
};
M.act['pk-sell'] = function (el, e, s) {
  var p = db.get('package', el.dataset.id), c = M.client(el.dataset.c); s.close();
  var item = { id: db.uid(), type: 'pacote', refId: p.id, name: 'Pacote ' + p.name, qty: 1, price: p.price, proId: (db.me() && db.me().proId) || (M.pros()[0] || {}).id };
  item.commission = M.commissionFor(item.proId, item);
  M.newComanda({ clientId: c.id, items: [item] });
  M.toast('Feche a comanda para ativar o pacote');
};
M.clientPkgCard = function (cp) {
  var td = M.today(), exp = cp.expires && cp.expires < td, left = M.sum(cp.items || [], function (i) { return i.qty - (i.used || 0); });
  return '<div class="card pad" style="margin-bottom:10px"><div class="row"><b class="grow">' + esc(cp.name) + '</b>' + (exp ? '<span class="pill grey">Vencido</span>' : left ? '<span class="pill ok">' + left + ' sessão(ões)</span>' : '<span class="pill gold">Concluído</span>') + '</div>' +
    '<div class="muted small">' + (cp.clientName ? esc(cp.clientName) + ' · ' : '') + 'Vendido em ' + M.dfull(cp.soldAt) + (cp.expires ? ' · validade ' + M.dfull(cp.expires) : '') + ' · ' + M.brl(cp.price) + '</div>' +
    (cp.items || []).map(function (i) { var pct = i.qty ? (i.used || 0) / i.qty * 100 : 0; return '<div class="hbar gold"><div class="row small"><span class="grow">' + esc(i.name) + '</span><b>' + (i.used || 0) + ' de ' + i.qty + '</b></div><div class="tr"><i style="width:' + pct + '%"></i></div></div>'; }).join('') + '</div>';
};
function soldList() {
  var cps = db.list('clientpkg').slice().sort(M.by('soldAt', true));
  if (!cps.length) return M.empty('Vendidos', 'Os pacotes vendidos nas comandas aparecem aqui, com o saldo de sessões de cada cliente.');
  var td = M.today(), active = cps.filter(function (p) { return (!p.expires || p.expires >= td) && M.sum(p.items || [], function (i) { return i.qty - (i.used || 0); }) > 0; });
  return '<p class="hint" style="margin:0 2px 10px">' + active.length + ' pacote(s) com sessões disponíveis</p>' + cps.map(M.clientPkgCard).join('');
}

/* ================= PRODUTOS ================= */
function pf() { return M.state.prf || (M.state.prf = { q: '', f: 'todos' }); }
function lowStock(p) { return p.minStock != null && p.minStock !== '' && (p.stock || 0) <= p.minStock; }
M.route('produtos', {
  title: 'Produtos & Estoque', fab: 'pr-new',
  render: function () {
    var s = pf(), all = db.list('product');
    var list = all.filter(function (p) {
      if (s.f === 'baixo' && !lowStock(p)) return false;
      if (s.f !== 'todos' && s.f !== 'baixo' && p.cat !== s.f) return false;
      return M.match(s.q, [p.name, p.brand, p.cat]);
    }).sort(M.alpha);
    var low = all.filter(lowStock).length;
    var kpis = '<div class="kpis">' + M.kpi('Produtos', all.length) + M.kpi('Estoque baixo', low, low ? '<span class="bad-t">repor</span>' : 'tudo certo') + M.kpi('Valor em estoque', M.brl0(M.sum(all, function (p) { return Math.max(0, p.stock || 0) * (p.cost || 0); })), 'pelo custo') + M.kpi('Potencial de venda', M.brl0(M.sum(all.filter(function (p) { return p.cat !== 'Uso profissional'; }), function (p) { return Math.max(0, p.stock || 0) * (p.price || 0); }))) + '</div>';
    var chips = [['todos', 'Todos'], ['baixo', 'Estoque baixo']].concat((M.cfg().productCats || []).map(function (c) { return [c, c]; })).map(function (f) { return '<button class="chip' + (s.f === f[0] ? ' on' : '') + '" data-a="pr-f" data-v="' + esc(f[0]) + '">' + esc(f[1]) + '</button>'; }).join('');
    var rows = list.map(function (p) {
      var lw = lowStock(p);
      return '<button class="li" data-a="pr-open" data-id="' + esc(p.id) + '"' + (p.active === false ? ' style="opacity:.5"' : '') + '><span class="li-ic ' + (lw ? 'bad' : 'gold') + '">' + IC.bag + '</span><span class="li-b"><b>' + esc(p.name) + '</b><small>' + esc([p.brand, p.cat].filter(Boolean).join(' · ')) + '</small></span><span class="li-r"><b>' + (p.stock || 0) + ' ' + esc(p.unit || 'un') + '</b><small' + (lw ? ' class="bad-t"' : '') + '>' + (lw ? 'estoque baixo' : (p.cat === 'Uso profissional' && !p.price ? 'uso no salão' : M.brl(p.price))) + '</small></span></button>';
    }).join('');
    return kpis + '<div class="mt">' + M.searchBox('pr-q', s.q, 'Buscar produto ou marca', 'pr-q') + '</div><div class="chips mt">' + chips + '</div><div class="mt">' +
      (rows ? '<div class="list">' + rows + '</div>' : M.empty('Produtos', all.length ? 'Nenhum produto encontrado.' : 'Cadastre os produtos de revenda e de uso profissional para controlar o estoque.')) + '</div>';
  }
});
M.inputs['pr-q'] = M.debounce(function (el) { pf().q = el.value; M.render(); }, 250);
M.act['pr-f'] = function (el) { pf().f = el.dataset.v; M.render(); };
function prForm(p) {
  var s = M.sheet({ title: p.id ? 'Editar produto' : 'Novo produto', cls: 'full', body: '<form data-f="pr-save" id="prf">' +
    M.f.text('Nome', 'name', p.name, 'required placeholder="Ex.: Máscara de hidratação 500g"') + M.f.text('Marca', 'brand', p.brand) +
    '<div class="field"><label>Tipo</label>' + M.f.pick('cat', M.cfg().productCats || ['Revenda', 'Uso profissional'], p.cat || 'Revenda') + '</div>' +
    '<div class="f2">' + M.f.money('Custo', 'cost', p.cost) + M.f.money('Preço de venda', 'price', p.price) + '</div>' +
    '<div class="f3">' + (p.id ? '' : M.f.number('Estoque inicial', 'stock', p.stock || 0, 'step="1"')) + M.f.number('Estoque mínimo', 'minStock', p.minStock != null ? p.minStock : 2, 'min="0" step="1"') + M.f.select('Unidade', 'unit', ['un', 'ml', 'g', 'kg', 'L', 'cx'], p.unit || 'un') + '</div>' +
    M.f.toggle('Produto ativo', 'active', p.active !== false) +
    (p.id ? '<button type="button" class="btn danger block mt" data-a="pr-del" data-id="' + esc(p.id) + '">' + IC.trash + 'Excluir produto</button>' : '') + '</form>',
    foot: '<button class="btn line" data-a="sh-close">Cancelar</button><button class="btn pri" data-a="pr-submit">Salvar</button>' });
  s.data.pr = p;
}
M.act['pr-new'] = function () { prForm({}); };
M.act['pr-submit'] = function (el, e, s) { var f = s.find('#prf'); M.forms['pr-save'](f, M.read(f), s); };
M.forms['pr-save'] = function (f, d, s) {
  if (!d.name) return M.toast('Informe o nome', true);
  var p0 = s.data.pr, p = Object.assign({}, p0, { name: d.name, brand: d.brand, cat: d.cat, cost: d.cost, price: d.price, minStock: d.minStock, unit: d.unit, active: !!d.active });
  if (!p0.id) p.stock = Math.round(d.stock || 0);
  p = db.save('product', p);
  if (!p0.id && p.stock) db.save('stockmove', { productId: p.id, qty: p.stock, reason: 'inicial', date: M.today(), note: 'Estoque inicial' });
  s.close(); M.toast('Produto salvo');
};
function prDetail(p) {
  var mv = db.list('stockmove').filter(function (m) { return m.productId === p.id; }).sort(M.by(function (m) { return (m.date || '') + (m.createdAt || ''); }, true)).slice(0, 40);
  var R = { entrada: 'Entrada', venda: 'Venda', uso: 'Uso no salão', perda: 'Perda/vencido', ajuste: 'Ajuste', inicial: 'Estoque inicial' };
  var margin = p.price && p.cost ? Math.round((1 - p.cost / p.price) * 100) : null;
  return '<div class="kpis">' + M.kpi('Em estoque', (p.stock || 0) + ' ' + esc(p.unit || 'un'), lowStock(p) ? '<span class="bad-t">abaixo do mínimo (' + p.minStock + ')</span>' : 'mínimo ' + (p.minStock || 0)) + M.kpi('Preço', M.brl(p.price), 'custo ' + M.brl(p.cost) + (margin != null ? ' · margem ' + margin + '%' : '')) + '</div>' +
    '<div class="btns mt"><button class="btn soft" data-a="mv-new" data-t="entrada">' + IC.plus + 'Entrada</button><button class="btn soft" data-a="mv-new" data-t="uso">' + IC.minus + 'Saída</button><button class="btn line" data-a="mv-new" data-t="ajuste">Ajustar</button></div>' +
    M.sec('Movimentações') + (mv.length ? '<div class="list">' + mv.map(function (m) { return '<div class="li"><span class="li-ic ' + (m.qty > 0 ? 'ok' : 'grey') + '">' + (m.qty > 0 ? IC.plus : IC.minus) + '</span><span class="li-b"><b>' + (R[m.reason] || m.reason) + '</b><small>' + M.dfull(m.date) + (m.note ? ' · ' + esc(m.note) : '') + '</small></span><span class="li-r"><b class="' + (m.qty > 0 ? 'ok-t' : '') + '">' + (m.qty > 0 ? '+' : '') + m.qty + '</b></span></div>'; }).join('') + '</div>' : '<p class="muted small">Nenhuma movimentação.</p>') +
    '<div class="btns mt2"><button class="btn line" data-a="pr-edit">' + IC.edit + 'Editar produto</button></div>';
}
M.act['pr-open'] = function (el) {
  var p = db.get('product', el.dataset.id);
  var s = M.sheet({ title: p.name, sub: [p.brand, p.cat].filter(Boolean).join(' · '), cls: 'full', body: prDetail(p) }); s.data.prId = p.id;
  var off = db.on(function (k) { if ((k === 'product' || k === 'stockmove') && !s.closed) { var x = db.get('product', p.id); if (x) s.set(prDetail(x)); } });
  s.opts.onClose = off;
};
M.act['pr-edit'] = function (el, e, s) { var p = db.get('product', s.data.prId); s.close(); prForm(p); };
M.act['pr-del'] = function (el) { M.confirm('Excluir este produto e o histórico de estoque?', { ok: 'Excluir', danger: true }).then(function (ok) { if (ok) { db.removeWhere('stockmove', function (m) { return m.productId === el.dataset.id; }); db.remove('product', el.dataset.id); M.closeSheets(); M.toast('Produto excluído'); } }); };
M.act['mv-new'] = function (el, e, s) {
  var p = db.get('product', s.data.prId), t = el.dataset.t;
  var body = '<form data-f="mv-save">' + (t === 'uso' ? '<div class="field"><label>Motivo</label>' + M.f.pick('reason', [{ v: 'uso', l: 'Uso no salão' }, { v: 'venda', l: 'Venda avulsa' }, { v: 'perda', l: 'Perda/vencido' }], 'uso') + '</div>' : '<input type="hidden" name="reason" value="' + t + '">') +
    (t === 'ajuste' ? M.f.number('Quantidade real contada', 'qty', p.stock || 0, 'step="1"') : M.f.number('Quantidade', 'qty', 1, 'min="1" step="1" autofocus')) +
    (t === 'entrada' ? M.f.money('Custo unitário', 'cost', p.cost) + M.f.toggle('Lançar como despesa (compra de produtos)', 'expense', true) : '') +
    M.f.date('Data', 'date', M.today()) + M.f.text('Observação', 'note', '', 'placeholder="Ex.: Fornecedor, nota fiscal"') + '<button class="btn pri block">Salvar</button></form>';
  var s2 = M.sheet({ title: { entrada: 'Entrada de estoque', uso: 'Saída de estoque', ajuste: 'Ajustar estoque' }[t], sub: p.name, body: body });
  s2.data.prId = p.id; s2.data.t = t;
};
M.forms['mv-save'] = function (f, d, s) {
  var p = db.get('product', s.data.prId), t = s.data.t, q = Math.round(d.qty || 0), delta;
  if (t === 'ajuste') delta = q - (p.stock || 0); else { if (q <= 0) return M.toast('Informe a quantidade', true); delta = t === 'entrada' ? q : -q; }
  if (!delta) { s.close(); return; }
  db.save('stockmove', { productId: p.id, qty: delta, reason: d.reason || t, date: d.date || M.today(), note: d.note || '' });
  var patch = { stock: (p.stock || 0) + delta }; if (t === 'entrada' && d.cost) patch.cost = d.cost;
  db.save('product', Object.assign({}, p, patch));
  if (t === 'entrada' && d.expense && d.cost) db.save('expense', { description: 'Compra: ' + p.name + ' (' + q + ' ' + (p.unit || 'un') + ')', amount: Math.round(d.cost * q * 100) / 100, date: d.date || M.today(), category: 'Produtos/Fornecedores', paid: true, paidAt: d.date || M.today() });
  s.close(); M.toast('Estoque atualizado: ' + patch.stock + ' ' + (p.unit || 'un'));
};
})();
