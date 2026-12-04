/* =====================================================================
   Inicialização: boas-vindas, dados iniciais, login, bloqueio e PWA.
   ===================================================================== */
(function () {
'use strict';
var db = M.db, esc = M.esc, IC = M.IC;
M.VERSION = '1.3.0';
var app = document.getElementById('app');


/* ---------------- dados iniciais ---------------- */
var L4 = function (a, b, c, d) { return [{ name: 'Curto', price: a }, { name: 'Médio', price: b }, { name: 'Longo', price: c }, { name: 'Super longo', price: d }]; };
var AVAL = 'Valores a partir de, podendo ter alteração após avaliação.';
// catálogo do Studio (WhatsApp Business) — fotos em img/servicos/
var SERVICES = [
  { key: 'acida', cat: 'Alisamentos', name: 'Progressiva ácida', dur: 210, priceFrom: true, variants: L4(280, 300, 340, 380), desc: 'Alinhamento com Brasoul Radiant Absolute Smooth (aminoplastia) — óleo de argan, óleo de coco e manteiga de karité. Fios lisos, macios e com brilho de espelho.', note: AVAL },
  { key: 'formol', cat: 'Alisamentos', name: 'Progressiva formol', dur: 180, priceFrom: true, variants: L4(260, 280, 310, 350), desc: 'Brasoul Luster Extreme Smooth · Brazilian Keratin. Liso intenso e duradouro, com óleo de abacate e manteiga de murumuru.', note: AVAL },
  { key: 'cristalizacao', cat: 'Alisamentos', name: 'Cristalização', dur: 150, priceFrom: true, variants: L4(230, 250, 280, 300), desc: 'Brasoul Radiant BB Cream 10 em 1 (aminoplastia): sela as cutículas, reduz o frizz e devolve o brilho com vitamina E e ômega 3.', note: AVAL },
  { key: 'botox', cat: 'Alisamentos', name: 'Botox · redução de volume', dur: 150, priceFrom: true, variants: L4(170, 180, 190, 210), desc: 'Redução de volume com Brasoul Sublime BTX orgânico. Fios alinhados, hidratados e sem frizz.', note: AVAL },
  { key: 'ozonio', cat: 'Tratamentos', name: 'Tratamento com vapor de ozônio', dur: 90, finish: true, variants: L4(110, 120, 140, 150), desc: 'Tratamento profundo com vapor de ozônio e máscara Brasoul Cure Bioactive. Com finalização.' },
  { key: 'moreno', cat: 'Coloração', name: 'Moreno iluminado', dur: 240, price: 260, priceFrom: true, finish: true, desc: 'Moreno iluminado sem descoloração, com finalização.', note: AVAL },
  { key: 'corte', cat: 'Cortes', name: 'Corte', dur: 60, price: 80, finish: true, desc: 'Corte com finalização.' }
];
function svcRecord(x, i) {
  var vs = x.variants || null, price = vs ? Math.min.apply(null, vs.map(function (v) { return v.price; })) : x.price;
  return { id: 'sv-' + x.key, name: x.name, cat: x.cat, price: price, dur: x.dur, priceFrom: !!x.priceFrom || !!vs, variants: vs || [], finish: !!x.finish, desc: x.desc || '', note: x.note || '',
    photo: 'img/servicos/' + x.key + '.jpg', gallery: ['img/servicos/' + x.key + '-1.jpg', 'img/servicos/' + x.key + '-2.jpg'], commission: '', online: true, active: true, sort: i + 1 };
}
M.CATALOG = SERVICES; M.svcRecord = svcRecord;
function seedBase() {
  var s = JSON.parse(JSON.stringify(M.DEFAULT_SETTINGS)); s.salon.ownerName = 'Mima';
  db.save('settings', s);
  db.saveMany('pro', [
    { id: 'mima', name: 'Mima Vasconcelos', role: 'Cabeleireira · Proprietária', color: '#d39482', commission: 0, productCommission: 0, sort: 1, online: true, active: true },
    { id: 'lorena', name: 'Lorena', role: 'Cabeleireira', color: '#b8915a', commission: 40, productCommission: 10, sort: 2, online: true, active: true }
  ]);
  db.saveMany('service', SERVICES.map(svcRecord));
  db.saveMany('template', M.DEFAULT_TEMPLATES.map(function (t) { return Object.assign({}, t); }));
}
function rng(seed) { return function () { seed = (seed * 1664525 + 1013904223) % 4294967296; return seed / 4294967296; }; }
function seedDemo() {
  var R = rng(20261204), pick = function (a) { return a[Math.floor(R() * a.length)]; }, chance = function (p) { return R() < p; };
  var td = M.today(), y = +td.slice(0, 4);
  var names = ['Ana Paula Ribeiro', 'Cristiane Souza', 'Raissa Oliveira', 'Eduarda Lima', 'Fernanda Castro', 'Isadora Martins', 'Regina Alves', 'Eliana Jonas', 'Catia Bugiga', 'Aline Miglioli', 'Julia Mendes', 'Dayana Rocha', 'Nanci Lauro', 'Keyla Godoy', 'Erica Camilo', 'Dilma Cristina', 'Simone Tieri', 'Cida Neves', 'Débora Matos', 'Nathy Araújo', 'Amanda Lopes', 'Maria Deusa', 'Tatiana Inês', 'Ellen Uberti', 'Rafaela Inácio', 'Jessica Wanderley', 'Daiane Costa', 'Thais Ubaldo', 'Miriam Moraes', 'Vanessa Leite', 'Jussara Esteves', 'Annie Prado', 'Grazy Centeno', 'Andressa Lima', 'Renata Bastos', 'Leide Coutinho'];
  var origins = ['Indicação', 'Instagram', 'Indicação', 'WhatsApp', 'Google', 'Passou em frente'];
  var clients = names.map(function (n, i) {
    var bm = i < 3 ? td.slice(5, 7) : M.pad(1 + Math.floor(R() * 12)), bd = i === 0 ? td.slice(8) : i === 1 ? M.addDays(td, 3).slice(8) : M.pad(1 + Math.floor(R() * 28));
    return { id: 'dc' + i, name: n, phone: '1199' + String(1000000 + Math.floor(R() * 8999999)), birth: (1970 + Math.floor(R() * 34)) + '-' + bm + '-' + bd, origin: pick(origins), demo: true, createdAt: new Date(Date.now() - (30 + i * 9) * 864e5).toISOString() };
  });
  clients[2].anamnese = { answers: { q1: true, q2: false, q6: 'Progressiva em agosto', q8: 'Ondulado', q9: ['Ressecado', 'Com frizz'], q11: true }, details: { q1: 'Formol' }, alert: 'alguma alergia (produtos, cosméticos, medicamentos): Formol', date: new Date().toISOString(), signature: '' };
  db.saveMany('client', clients);
  var svcs = M.services(), byName = function (n) { return svcs.filter(function (s) { return s.name === n; })[0]; };
  var mimaSvc = ['Progressiva ácida', 'Progressiva formol', 'Cristalização', 'Botox · redução de volume', 'Moreno iluminado', 'Corte', 'Tratamento com vapor de ozônio', 'Progressiva ácida'].map(byName);
  var loSvc = ['Corte', 'Tratamento com vapor de ozônio', 'Corte', 'Botox · redução de volume', 'Tratamento com vapor de ozônio'].map(byName);
  var itemOf = function (s) { var vs = M.svcVariants(s); if (!vs.length) return { serviceId: s.id, name: s.name, price: s.price, dur: s.dur }; var v = pick(vs); return { serviceId: s.id, variant: v.name, name: s.name + ' (' + v.name + ')', price: v.price, dur: s.dur }; };
  var products = [
    { name: 'Shampoo pós-química 300ml', brand: 'Brasoul', cat: 'Revenda', cost: 38, price: 79, stock: 9, minStock: 3 },
    { name: 'Máscara reconstrutora 500g', brand: 'Brasoul', cat: 'Revenda', cost: 55, price: 119, stock: 2, minStock: 3 },
    { name: 'Óleo de argan 60ml', brand: 'Brasoul', cat: 'Revenda', cost: 29, price: 69, stock: 12, minStock: 4 },
    { name: 'Leave-in termoativado', brand: 'Brasoul', cat: 'Revenda', cost: 24, price: 59, stock: 7, minStock: 3 },
    { name: 'Radiant Absolute Smooth (aminoplastia) 1L', brand: 'Brasoul', cat: 'Uso profissional', cost: 260, price: 0, stock: 3, minStock: 2 },
    { name: 'Luster Extreme Smooth 1L', brand: 'Brasoul', cat: 'Uso profissional', cost: 240, price: 0, stock: 2, minStock: 1 },
    { name: 'Radiant BB Cream 10 em 1 · 1L', brand: 'Brasoul', cat: 'Uso profissional', cost: 210, price: 0, stock: 1, minStock: 2 },
    { name: 'Sublime BTX orgânico 1kg', brand: 'Brasoul', cat: 'Uso profissional', cost: 190, price: 0, stock: 2, minStock: 1 },
    { name: 'Cure Bioactive Mask 300g', brand: 'Brasoul', cat: 'Uso profissional', cost: 85, price: 0, stock: 4, minStock: 2 }
  ].map(function (p, i) { return Object.assign({ id: 'dp' + i, unit: 'un', active: true, demo: true }, p); });
  db.saveMany('product', products);
  db.saveMany('stockmove', products.map(function (p) { return { productId: p.id, qty: p.stock, reason: 'inicial', date: M.addDays(td, -40), note: 'Estoque inicial', demo: true }; }));
  var OZ = byName('Tratamento com vapor de ozônio'), AC = byName('Progressiva ácida');
  var pk = db.saveMany('package', [
    { name: 'Ozônio · 4 sessões', items: [{ serviceId: OZ.id, qty: 4 }], price: 420, validity: 120, active: true },
    { name: 'Progressiva ácida + 2 ozônios', items: [{ serviceId: AC.id, qty: 1 }, { serviceId: OZ.id, qty: 2 }], price: 480, validity: 120, active: true }
  ]);
  db.save('clientpkg', { clientId: 'dc4', clientName: clients[4].name, packageId: pk[0].id, name: pk[0].name, price: 420, items: [{ serviceId: OZ.id, name: OZ.name, qty: 4, used: 1 }], soldAt: M.addDays(td, -20), expires: M.addDays(td, 100), history: [], demo: true });

  var appts = [], cmds = [], charges = [], num = 0, pays = ['Pix', 'Pix', 'Pix', 'Dinheiro', 'Cartão de débito', 'Cartão de crédito', 'Cartão de crédito'];
  var start = M.mshift(M.mkey(td), -1) + '-01', end = M.addDays(td, 24), online = 0;
  var blocks = {}; blocks[M.addDays(td, -3)] = ['mima', 'Médico', '15:00', '16:30']; blocks[M.addDays(td, 6)] = ['lorena', 'Curso Brasoul', '08:00', '12:00']; blocks[M.addDays(td, 2)] = ['mima', 'Igreja', '18:00', '19:00'];
  for (var d = start; d <= end; d = M.addDays(d, 1)) {
    if (M.holiday(d) === 'Natal' || M.holiday(d) === 'Ano Novo') continue;
    ['mima', 'lorena'].forEach(function (pid) {
      var h = M.hoursFor(pid, d); if (!h) return;
      var list = pid === 'mima' ? mimaSvc : loSvc, t = M.tmin(h[0]) + (chance(.4) ? 30 : 0), endM = M.tmin(h[1]);
      var max = d > td ? (M.diffDays(td, d) > 14 ? 1 + Math.floor(R() * 2) : 2 + Math.floor(R() * 3)) : 2 + Math.floor(R() * 4);
      if (blocks[d] && blocks[d][0] === pid) appts.push({ type: 'bloqueio', proId: pid, title: blocks[d][1], date: d, start: blocks[d][2], end: blocks[d][3], status: 'agendado', items: [], demo: true });
      for (var k = 0; k < max; k++) {
        var s = pick(list), s2 = s.cat !== 'Cortes' && chance(.12) ? byName('Corte') : null;
        var dur = s.dur + (s2 ? s2.dur : 0);
        if (t + dur > endM) break;
        if (blocks[d] && blocks[d][0] === pid && t < M.tmin(blocks[d][3]) && M.tmin(blocks[d][2]) < t + dur) { t = M.tmin(blocks[d][3]); continue; }
        if (pid === 'mima' && t < 13 * 60 && t + dur > 12 * 60 && chance(.6)) { t = 13 * 60; continue; }
        var c = pick(clients), items = [itemOf(s)];
        if (s2) items.push(itemOf(s2));
        var stt = d < td || (d === td && t + dur < M.nowMin()) ? (chance(.06) ? 'faltou' : chance(.05) ? 'cancelado' : 'concluido') : chance(.6) ? 'confirmado' : 'agendado';
        var src = 'agenda';
        var a = { id: 'da' + appts.length, type: 'cliente', proId: pid, clientId: c.id, clientName: c.name, phone: c.phone, items: items, date: d, start: M.hhmm(t), end: M.hhmm(t + dur), status: src === 'online' ? 'agendado' : stt, source: src, seen: src !== 'online', demo: true, createdAt: new Date(M.pd(d).getTime() - 5 * 864e5).toISOString() };
        appts.push(a);
        if (stt === 'concluido' && src !== 'online') {
          num++;
          var it = items.map(function (x, j) { return { id: 'di' + num + '_' + j, type: 'servico', refId: x.serviceId, name: x.name, qty: 1, price: x.price, proId: pid, commission: pid === 'lorena' ? 40 : 0 }; });
          if (chance(.15)) { var pr = pick(products.slice(0, 4)); it.push({ id: 'dpi' + num, type: 'produto', refId: pr.id, name: pr.name, qty: 1, price: pr.price, proId: pid, commission: pid === 'lorena' ? 10 : 0 }); }
          var tot = M.sum(it, function (x) { return x.price * x.qty; }), fiado = chance(.07) ? Math.round(tot * .5) : 0, mth = pick(pays);
          var cm = { id: 'dk' + num, number: num, date: d, status: 'fechada', clientId: c.id, clientName: c.name, proId: pid, items: it, payments: [{ method: mth, amount: tot - fiado }], discount: 0, discountType: 'valor', apptIds: [a.id], closedAt: M.pd(d).toISOString(), closedDate: d, effects: { moves: [], pkgs: [], uses: [], charge: null, appts: [] }, demo: true };
          if (fiado) { var ch = { id: 'dch' + num, clientId: c.id, clientName: c.name, description: 'Comanda #' + num + ' (' + M.dshort(d) + ')', amount: fiado, due: M.addDays(d, 10), status: chance(.4) ? 'pago' : 'pendente', comandaId: cm.id, demo: true }; if (ch.status === 'pago') { ch.paidAt = M.addDays(d, 8) + 'T12:00:00'; ch.method = 'Pix'; ch.paidAmount = fiado; } charges.push(ch); cm.effects.charge = ch.id; }
          a.comandaId = cm.id; cmds.push(cm);
        }
        t += dur + pick([0, 0, 0, 30, 30, 60]);
      }
    });
  }
  db.saveMany('appt', appts); db.saveMany('comanda', cmds); db.saveMany('charge', charges);
  // pedidos de pré-agendamento feitos pelas clientes no link
  var reqs = [
    ['Juliana Prado', '11987651234', [itemOf(byName('Progressiva ácida'))], null, M.addDays(td, 3), '09:00', 'Pix', 'Meu cabelo é bem volumoso, abaixo do ombro.', 'novo', 2],
    ['Bruna Teixeira', '11976543210', [itemOf(byName('Cristalização')), itemOf(byName('Corte'))], 'mima', M.addDays(td, 5), '', 'Cartão de crédito', '', 'novo', 5],
    ['Camila Duarte', '11965432109', [itemOf(byName('Moreno iluminado'))], null, '', '', 'Pix', 'Quero algo bem natural, mando foto de referência.', 'novo', 26],
    [clients[7].name, clients[7].phone, [itemOf(byName('Tratamento com vapor de ozônio'))], 'lorena', M.addDays(td, 2), '14:00', 'Dinheiro', '', 'conversando', 30]
  ];
  db.saveMany('request', reqs.map(function (r, i) {
    return { id: 'dr' + i, token: 'demo' + i, status: r[8], name: r[0], phone: r[1], items: r[2], proId: r[3], date: r[4], time: r[5], period: r[5] ? '' : 'tarde', payment: r[6], notes: r[7], source: 'online', demo: true, createdAt: new Date(Date.now() - r[9] * 36e5).toISOString() };
  }));
  var mk = M.mkey(td), pk2 = M.mshift(mk, -1), exp = [];
  [[pk2, true], [mk, false]].forEach(function (m) {
    exp.push({ description: 'Aluguel do salão', amount: 1800, date: m[0] + '-05', category: 'Aluguel', paid: true, paidAt: m[0] + '-05' });
    exp.push({ description: 'Energia elétrica', amount: m[1] ? 312.4 : 338.9, date: m[0] + '-12', category: 'Energia', paid: m[1], paidAt: m[1] ? m[0] + '-12' : null });
    exp.push({ description: 'Água', amount: 96.5, date: m[0] + '-15', category: 'Água', paid: m[1], paidAt: m[1] ? m[0] + '-15' : null });
    exp.push({ description: 'Internet + telefone', amount: 119.9, date: m[0] + '-10', category: 'Internet/Telefone', paid: true, paidAt: m[0] + '-10' });
    exp.push({ description: 'Compra Brasoul (distribuidora)', amount: m[1] ? 1240 : 860, date: m[0] + '-03', category: 'Produtos/Fornecedores', paid: true, paidAt: m[0] + '-03' });
    exp.push({ description: 'Impulsionamento Instagram', amount: 150, date: m[0] + '-20', category: 'Marketing', paid: m[1], paidAt: m[1] ? m[0] + '-20' : null });
  });
  exp.push({ description: 'Vale Lorena', amount: 200, date: mk + '-02', category: 'Salários/Vales', paid: true, paidAt: mk + '-02', proId: 'lorena' });
  db.saveMany('expense', exp.map(function (x) { x.demo = true; x.method = x.paid ? 'Pix' : ''; return x; }));
  var po = db.save('payout', { proId: 'lorena', amount: 1450, date: pk2 + '-28', method: 'Pix', note: 'Comissão ' + M.mlabel(pk2), demo: true });
  db.save('expense', { description: 'Comissão Lorena · ' + M.mlabel(pk2), amount: 1450, date: pk2 + '-28', category: 'Comissões', paid: true, paidAt: pk2 + '-28', method: 'Pix', proId: 'lorena', payoutId: po.id, demo: true });
}
M.seedBase = seedBase; M.seedDemo = seedDemo;

/* ---------------- telas antes do app ---------------- */
function welcome() {
  app.innerHTML = '<div class="auth">' + M.logo() + '<div class="card"><h1>Bem-vinda, Mima!</h1><p class="lead">Este é o sistema do Estúdio Mima Vasconcelos: agenda, clientes, comandas, financeiro e agendamento online — tudo no seu celular.</p>' +
    '<button class="btn gold block" data-a="wl-demo">' + IC.sparkle + 'Explorar com dados de exemplo</button>' +
    '<button class="btn line block mt" data-a="wl-zero">Começar do zero</button>' +
    '<p class="hint center mt">Os dois já vêm com Mima e Lorena, os serviços do seu catálogo (com fotos, preços por comprimento e descrições) e mensagens prontas. Os exemplos podem ser apagados depois em Configurações.</p></div></div>';
}
M.act['wl-demo'] = function () { seedBase(); seedDemo(); start(); M.toast('Dados de exemplo carregados'); };
M.act['wl-zero'] = function () { seedBase(); start(); M.go('servicos'); M.toast('Seu catálogo já está pronto'); };

var setup = null; // { ready, hasAdmin } do banco na nuvem
function authShell(inner) { app.innerHTML = '<div class="auth">' + M.logo() + inner + '<p class="hint center mt"><a href="#agendar">Sou cliente: quero agendar</a></p></div>'; }
function loginScreen(msg) {
  if (setup && !setup.hasAdmin) return signupScreen(msg);
  authShell('<form class="card" data-f="lg"><h1>Entrar</h1><p class="lead">Use o e-mail e a senha da sua conta do salão.</p>' +
    M.f.text('E-mail', 'email', M.ls('mima-email') || '', 'type="email" autocomplete="username" required') + M.f.text('Senha', 'pw', '', 'type="password" autocomplete="current-password" required') +
    '<p class="err" id="lg-err">' + esc(msg || '') + '</p><button class="btn pri block">Entrar</button><button type="button" class="btn ghost block mt" data-a="lg-forgot">Esqueci minha senha</button>' +
    '<button type="button" class="btn line block mt" data-a="lg-signup">Primeiro acesso: criar minha conta</button></form>');
}
function signupScreen(msg) {
  var first = setup && !setup.hasAdmin;
  authShell('<form class="card" data-f="su"><h1>' + (first ? 'Bem-vinda, Mima!' : 'Criar minha conta') + '</h1><p class="lead">' +
    (first ? 'Crie a conta da administradora do salão. Ela é a primeira e única com acesso total — depois você libera o acesso da equipe em Profissionais.' : 'Use o mesmo e-mail que a Mima cadastrou para você em Profissionais.') + '</p>' +
    M.f.text('Seu nome', 'name', '', 'autocomplete="name" required') + M.f.text('E-mail', 'email', M.ls('mima-email') || '', 'type="email" autocomplete="username" required') +
    M.f.text('Senha (mínimo 8 caracteres)', 'pw', '', 'type="password" autocomplete="new-password" minlength="8" required') + M.f.text('Repita a senha', 'pw2', '', 'type="password" autocomplete="new-password" required') +
    '<p class="err" id="su-err">' + esc(msg || '') + '</p><button class="btn pri block">Criar conta</button>' +
    (first ? '' : '<button type="button" class="btn ghost block mt" data-a="lg-back">Já tenho conta: entrar</button>') + '</form>');
}
M.act['lg-signup'] = function () { signupScreen(); };
M.act['lg-back'] = function () { loginScreen(); };
M.forms.su = function (f, d) {
  var err = M.$('#su-err');
  if ((d.name || '').trim().length < 2) { err.textContent = 'Digite seu nome.'; return; }
  if ((d.pw || '').length < 8) { err.textContent = 'A senha precisa ter pelo menos 8 caracteres.'; return; }
  if (d.pw !== d.pw2) { err.textContent = 'As senhas não conferem.'; return; }
  var b = M.$('button.pri', f); b.disabled = true; b.textContent = 'Criando…';
  M.ls('mima-email', d.email); M.ls('mima-signup-name', d.name.trim());
  db.signUp(d.email, d.pw).then(function (hasSession) {
    if (hasSession) { location.reload(); return; }
    authShell('<div class="card"><h1>Confirme seu e-mail</h1><p class="lead">Enviamos um link para <b>' + esc(d.email) + '</b>. Abra o e-mail, toque no link e depois volte aqui para entrar.</p><button class="btn pri block" data-a="lg-back">Já confirmei: entrar</button></div>');
  }, function (e) { b.disabled = false; b.textContent = 'Criar conta'; err.textContent = e.message; });
};
M.forms.lg = function (f, d) {
  var b = M.$('button.pri', f); b.disabled = true; b.textContent = 'Entrando…'; M.ls('mima-email', d.email);
  db.login(d.email, d.pw).then(function () { location.reload(); }, function (e) { b.disabled = false; b.textContent = 'Entrar'; M.$('#lg-err').textContent = e.message; });
};
M.act['lg-forgot'] = function () {
  var em = (M.$('[name=email]') || {}).value; if (!em) { M.$('#lg-err').textContent = 'Digite seu e-mail acima e toque de novo em “Esqueci minha senha”.'; return; }
  db.resetPassword(em).then(function () { M.$('#lg-err').textContent = ''; M.toast('Enviamos um link para ' + em); }, function (e) { M.$('#lg-err').textContent = e.message; });
};
function newPassScreen() {
  app.innerHTML = '<div class="auth">' + M.logo() + '<form class="card" data-f="np"><h1>Nova senha</h1><p class="lead">Escolha uma senha nova com pelo menos 8 caracteres.</p>' + M.f.text('Nova senha', 'p1', '', 'type="password" autocomplete="new-password"') + M.f.text('Repita', 'p2', '', 'type="password" autocomplete="new-password"') + '<p class="err" id="np-err"></p><button class="btn pri block">Salvar e entrar</button></form></div>';
}
M.forms.np = function (f, d) {
  if ((d.p1 || '').length < 8) { M.$('#np-err').textContent = 'Mínimo de 8 caracteres.'; return; } if (d.p1 !== d.p2) { M.$('#np-err').textContent = 'As senhas não conferem.'; return; }
  db.changePassword(d.p1).then(function () { history.replaceState(null, '', location.pathname + '#/agenda'); location.reload(); }, function (e) { M.$('#np-err').textContent = e.message; });
};
var pinBuf = '', pinBusy = false;
// bloqueio progressivo: depois de 5 erros, espera 30 s, 1 min, 2 min... (sobrevive a recarregar a página)
function pinLock() { try { return JSON.parse(M.ls('mima-pinlock') || '{"n":0,"until":0}'); } catch (e) { return { n: 0, until: 0 }; } }
function pinWait() { return Math.max(0, Math.ceil((pinLock().until - Date.now()) / 1000)); }
var pinTimer = null;
function lockScreen(err) {
  var w = pinWait();
  clearTimeout(pinTimer); if (w) pinTimer = setTimeout(function () { lockScreen(); }, Math.min(w, 1) * 1000);
  var msg = w ? '<span class="bad-t">Muitas tentativas. Aguarde ' + w + ' s</span>' : err ? '<span class="bad-t">PIN incorreto</span>' : 'Digite seu PIN';
  app.innerHTML = '<div class="auth">' + M.logo() + '<div class="center"><p class="lead" style="margin:0">' + msg + '</p><div class="pin">' + [0, 1, 2, 3].map(function (i) { return '<i class="' + (i < pinBuf.length ? 'on' : '') + '"></i>'; }).join('') + '</div>' +
    '<div class="keypad">' + [1, 2, 3, 4, 5, 6, 7, 8, 9, '', 0, '⌫'].map(function (k) { return k === '' ? '<span></span>' : '<button data-a="pin-k" data-k="' + k + '" aria-label="' + (k === '⌫' ? 'Apagar' : k) + '">' + k + '</button>'; }).join('') + '</div></div></div>';
}
M.act['pin-k'] = function (el) {
  var k = el.dataset.k; M.tap();
  if (pinBusy || pinWait()) return lockScreen();
  if (k === '⌫') pinBuf = pinBuf.slice(0, -1); else if (pinBuf.length < 4) pinBuf += k;
  if (pinBuf.length < 4) return lockScreen();
  pinBusy = true;
  M.pinCheck(pinBuf, M.cfg().pin).then(function (ok) {
    pinBuf = ''; pinBusy = false;
    if (ok) { M.ls('mima-pinlock', null); sessionStorage.setItem('mima-unlocked', '1'); start(); return; }
    var l = pinLock(); l.n++; if (l.n >= 5) l.until = Date.now() + 30000 * Math.pow(2, Math.min(l.n - 5, 6));
    M.ls('mima-pinlock', JSON.stringify(l)); lockScreen(true);
  }, function () { pinBuf = ''; pinBusy = false; lockScreen(true); });
};
M.act.logout = function () {
  M.drawer(false);
  if (!db.cloud) { if (M.cfg().pin) { sessionStorage.removeItem('mima-unlocked'); pinBuf = ''; M.booted = false; lockScreen(); } else M.toast('No modo local não há login. Crie um PIN em Configurações para bloquear o app.'); return; }
  M.confirm('Sair da sua conta neste aparelho?', { ok: 'Sair' }).then(function (ok) { if (ok) db.logout().then(function () { location.hash = ''; location.reload(); }); });
};

/* ---------------- abertura ---------------- */
function ensureDefaults() {
  if (!db.get('settings', 'main') && db.isAdmin()) seedBase();
  if (!db.isAdmin()) return;
  var keys = db.list('template').map(function (t) { return t.key; });
  var miss = M.DEFAULT_TEMPLATES.filter(function (t) { return keys.indexOf(t.key) < 0 && (!keys.length || t.key === 'saudacao' || t.key === 'pedido'); });
  if (miss.length) db.saveMany('template', miss.map(function (t) { return Object.assign({}, t); }));
}
function start() {
  ensureDefaults();
  M.booted = true;
  if (!/^#\//.test(location.hash)) history.replaceState(null, '', location.pathname + location.search + '#/agenda');
  M.render();
}
function boot() {
  if (location.hash.indexOf('#agendar') === 0) { M.startPublic(); return; }
  app.innerHTML = '<div class="auth">' + M.logo() + '</div>';
  db.init().then(function (r) {
    if (!db.cloud) return r;
    return db.setupStatus().then(function (st) { setup = st; return r; });
  }).then(function (r) {
    if (r.login) { if (db.recoveryMode) return newPassScreen(); return loginScreen(); }
    if (db.recoveryMode) return newPassScreen();
    if (db.cloud && setup && !setup.ready) return authShell('<div class="card"><h1>Falta 1 passo</h1><p class="lead">O banco de dados na nuvem ainda não foi preparado. Rode o arquivo <b>supabase/schema.sql</b> no SQL Editor do Supabase (veja o README) e abra o app de novo.</p><button class="btn pri block" data-a="reload">Já rodei: tentar de novo</button></div>');
    if (db.cloud && db.me() && db.me().role === 'none') {
      if (setup && !setup.hasAdmin) return db.claimAdmin(M.ls('mima-signup-name') || '').then(function () { location.reload(); }, function (e) { loginScreen(e.message); });
      return authShell('<div class="card"><h1>Quase lá</h1><p class="lead">Sua conta <b>' + esc(db.me().email) + '</b> foi criada, mas ainda não tem acesso ao salão. Peça para a Mima informar este e-mail no seu cadastro em <b>Profissionais</b>. Depois toque em “Tentar de novo”.</p><button class="btn pri block" data-a="reload">Tentar de novo</button><button class="btn ghost block mt" data-a="logout-now">Sair</button></div>');
    }
    if (!db.cloud && !db.get('settings', 'main')) return welcome();
    if (!db.cloud && M.cfg().pin && !sessionStorage.getItem('mima-unlocked')) return lockScreen();
    var migrated = function () { if (db.migrated) M.toast(db.migrated + ' registros deste aparelho foram levados para a nuvem'); };
    if (r.fresh) { app.innerHTML = '<div class="auth">' + M.logo() + '<p class="muted">Sincronizando…</p></div>'; return r.fresh.then(start, start).then(migrated); }
    start();
  }, function (e) {
    app.innerHTML = '<div class="auth">' + M.logo() + '<div class="card"><h1>Sem conexão</h1><p class="lead">' + esc(e.message || 'Não consegui abrir o app.') + '</p><button class="btn pri block" data-a="reload">Tentar de novo</button></div></div>';
  });
}
M.act.reload = function () { location.reload(); };
M.act['logout-now'] = function () { db.logout().then(function () { location.hash = ''; location.reload(); }); };
window.addEventListener('beforeinstallprompt', function (e) { e.preventDefault(); M.installPrompt = e; });
if ('serviceWorker' in navigator && location.protocol !== 'file:') {
  window.addEventListener('load', function () { navigator.serviceWorker.register('sw.js').catch(function () {}); });
}
boot();
})();
