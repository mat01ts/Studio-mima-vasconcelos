/* =====================================================================
   Inicialização: boas-vindas, dados iniciais, login, bloqueio e PWA.
   ===================================================================== */
(function () {
'use strict';
var db = M.db, esc = M.esc, IC = M.IC;
M.VERSION = '1.0.0';
var app = document.getElementById('app');

M.hashPin = function (pin) {
  var s = 'mima|' + pin;
  if (window.crypto && crypto.subtle && window.TextEncoder) return crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)).then(function (b) { return Array.prototype.map.call(new Uint8Array(b), function (x) { return x.toString(16).padStart(2, '0'); }).join(''); });
  var h = 0; for (var i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0; return Promise.resolve('h' + h);
};

/* ---------------- dados iniciais ---------------- */
var SERVICES = [
  ['Cabelo', 'Corte feminino', 90, 60], ['Cabelo', 'Escova', 60, 45], ['Cabelo', 'Escova modelada', 75, 60], ['Cabelo', 'Penteado', 150, 60],
  ['Química', 'Aminoplastia', 280, 180, 1], ['Química', 'Progressiva', 250, 180, 1], ['Química', 'Botox capilar', 180, 120, 1], ['Química', 'Selagem', 200, 150, 1],
  ['Tratamentos', 'Hidratação', 80, 45], ['Tratamentos', 'Reconstrução', 110, 60], ['Tratamentos', 'Cronograma capilar', 95, 60], ['Tratamentos', 'Cauterização', 120, 60],
  ['Coloração', 'Coloração', 150, 90, 1], ['Coloração', 'Mechas / Luzes', 380, 240, 1], ['Coloração', 'Tonalização', 120, 60],
  ['Unhas', 'Manicure', 35, 45], ['Unhas', 'Pedicure', 40, 45], ['Unhas', 'Pé e mão', 70, 90],
  ['Sobrancelhas & Cílios', 'Design de sobrancelha', 45, 30], ['Sobrancelhas & Cílios', 'Design com henna', 55, 40]
];
function seedBase() {
  var s = JSON.parse(JSON.stringify(M.DEFAULT_SETTINGS)); s.salon.ownerName = 'Mima';
  db.save('settings', s);
  db.saveMany('pro', [
    { id: 'mima', name: 'Mima Vasconcelos', role: 'Cabeleireira · Proprietária', color: '#d39482', commission: 0, productCommission: 0, sort: 1, online: true, active: true },
    { id: 'lorena', name: 'Lorena', role: 'Cabeleireira e manicure', color: '#b8915a', commission: 40, productCommission: 10, sort: 2, online: true, active: true }
  ]);
  db.saveMany('service', SERVICES.map(function (x, i) { return { name: x[1], cat: x[0], price: x[2], dur: x[3], priceFrom: !!x[4], commission: '', online: true, active: true, sort: i }; }));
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
  var mimaSvc = ['Aminoplastia', 'Progressiva', 'Botox capilar', 'Coloração', 'Corte feminino', 'Mechas / Luzes', 'Escova modelada', 'Hidratação', 'Selagem', 'Reconstrução'].map(byName);
  var loSvc = ['Manicure', 'Pé e mão', 'Pedicure', 'Escova', 'Design de sobrancelha', 'Hidratação', 'Design com henna', 'Cronograma capilar'].map(byName);
  var products = [
    { name: 'Shampoo pós-química 300ml', brand: 'Brasoul', cat: 'Revenda', cost: 38, price: 79, stock: 9, minStock: 3 },
    { name: 'Máscara reconstrutora 500g', brand: 'Brasoul', cat: 'Revenda', cost: 55, price: 119, stock: 2, minStock: 3 },
    { name: 'Óleo de argan 60ml', brand: 'Brasoul', cat: 'Revenda', cost: 29, price: 69, stock: 12, minStock: 4 },
    { name: 'Leave-in termoativado', brand: 'Brasoul', cat: 'Revenda', cost: 24, price: 59, stock: 7, minStock: 3 },
    { name: 'Aminoplastia Absolute Smooth 1L', brand: 'Brasoul', cat: 'Uso profissional', cost: 260, price: 0, stock: 3, minStock: 2, unit: 'un' },
    { name: 'Coloração 7.0', brand: 'Profissional', cat: 'Uso profissional', cost: 18, price: 0, stock: 14, minStock: 6 },
    { name: 'Esmalte cremoso', brand: 'Diversas', cat: 'Uso profissional', cost: 6, price: 0, stock: 40, minStock: 15 },
    { name: 'Lixa descartável (cx)', brand: 'Diversas', cat: 'Uso profissional', cost: 22, price: 0, stock: 1, minStock: 2, unit: 'cx' }
  ].map(function (p, i) { return Object.assign({ id: 'dp' + i, unit: 'un', active: true, demo: true }, p); });
  db.saveMany('product', products);
  db.saveMany('stockmove', products.map(function (p) { return { productId: p.id, qty: p.stock, reason: 'inicial', date: M.addDays(td, -40), note: 'Estoque inicial', demo: true }; }));
  var pk = db.saveMany('package', [
    { name: 'Cronograma 4 sessões', items: [{ serviceId: byName('Hidratação').id, qty: 2 }, { serviceId: byName('Reconstrução').id, qty: 1 }, { serviceId: byName('Cauterização').id, qty: 1 }], price: 340, validity: 90, active: true },
    { name: 'Progressiva + 2 hidratações', items: [{ serviceId: byName('Progressiva').id, qty: 1 }, { serviceId: byName('Hidratação').id, qty: 2 }], price: 360, validity: 120, active: true }
  ]);
  db.save('clientpkg', { clientId: 'dc4', clientName: clients[4].name, packageId: pk[0].id, name: pk[0].name, price: 340, items: [{ serviceId: byName('Hidratação').id, name: 'Hidratação', qty: 2, used: 1 }, { serviceId: byName('Reconstrução').id, name: 'Reconstrução', qty: 1, used: 0 }, { serviceId: byName('Cauterização').id, name: 'Cauterização', qty: 1, used: 0 }], soldAt: M.addDays(td, -20), expires: M.addDays(td, 70), history: [], demo: true });

  var appts = [], cmds = [], charges = [], num = 0, pays = ['Pix', 'Pix', 'Pix', 'Dinheiro', 'Cartão de débito', 'Cartão de crédito', 'Cartão de crédito'];
  var start = M.mshift(M.mkey(td), -1) + '-01', end = M.addDays(td, 24), online = 0;
  var blocks = {}; blocks[M.addDays(td, -3)] = ['mima', 'Médico', '15:00', '16:30']; blocks[M.addDays(td, 6)] = ['lorena', 'Curso de nail design', '08:00', '12:00']; blocks[M.addDays(td, 2)] = ['mima', 'Igreja', '18:00', '19:00'];
  for (var d = start; d <= end; d = M.addDays(d, 1)) {
    if (M.holiday(d) === 'Natal' || M.holiday(d) === 'Ano Novo') continue;
    ['mima', 'lorena'].forEach(function (pid) {
      var h = M.hoursFor(pid, d); if (!h) return;
      var list = pid === 'mima' ? mimaSvc : loSvc, t = M.tmin(h[0]) + (chance(.4) ? 30 : 0), endM = M.tmin(h[1]);
      var max = d > td ? (M.diffDays(td, d) > 14 ? 1 + Math.floor(R() * 2) : 2 + Math.floor(R() * 3)) : 2 + Math.floor(R() * 4);
      if (blocks[d] && blocks[d][0] === pid) appts.push({ type: 'bloqueio', proId: pid, title: blocks[d][1], date: d, start: blocks[d][2], end: blocks[d][3], status: 'agendado', items: [], demo: true });
      for (var k = 0; k < max; k++) {
        var s = pick(list), s2 = pid === 'lorena' && chance(.15) ? byName('Design de sobrancelha') : null;
        var dur = s.dur + (s2 ? s2.dur : 0);
        if (t + dur > endM) break;
        if (blocks[d] && blocks[d][0] === pid && t < M.tmin(blocks[d][3]) && M.tmin(blocks[d][2]) < t + dur) { t = M.tmin(blocks[d][3]); continue; }
        if (pid === 'mima' && t < 13 * 60 && t + dur > 12 * 60 && chance(.6)) { t = 13 * 60; continue; }
        var c = pick(clients), items = [{ serviceId: s.id, name: s.name, price: s.price, dur: s.dur }];
        if (s2) items.push({ serviceId: s2.id, name: s2.name, price: s2.price, dur: s2.dur });
        var stt = d < td || (d === td && t + dur < M.nowMin()) ? (chance(.06) ? 'faltou' : chance(.05) ? 'cancelado' : 'concluido') : chance(.6) ? 'confirmado' : 'agendado';
        var src = d >= td && online < 3 && chance(.12) ? 'online' : 'agenda'; if (src === 'online') online++;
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
    '<p class="hint center mt">Os dois já vêm com Mima e Lorena, os serviços mais comuns (com valores sugeridos para você ajustar) e mensagens prontas. Os exemplos podem ser apagados depois em Configurações.</p></div></div>';
}
M.act['wl-demo'] = function () { seedBase(); seedDemo(); start(); M.toast('Dados de exemplo carregados'); };
M.act['wl-zero'] = function () { seedBase(); start(); M.go('servicos'); M.toast('Revise os valores dos serviços'); };

function loginScreen(msg) {
  app.innerHTML = '<div class="auth">' + M.logo() + '<form class="card" data-f="lg"><h1>Entrar</h1><p class="lead">Use o e-mail e a senha cadastrados para o salão.</p>' +
    M.f.text('E-mail', 'email', M.ls('mima-email') || '', 'type="email" autocomplete="username" required') + M.f.text('Senha', 'pw', '', 'type="password" autocomplete="current-password" required') +
    '<p class="err" id="lg-err">' + esc(msg || '') + '</p><button class="btn pri block">Entrar</button><button type="button" class="btn ghost block mt" data-a="lg-forgot">Esqueci minha senha</button></form>' +
    '<p class="hint center mt"><a href="#agendar">Sou cliente: quero agendar</a></p></div>';
}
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
var pinBuf = '';
function lockScreen(err) {
  app.innerHTML = '<div class="auth">' + M.logo() + '<div class="center"><p class="lead" style="margin:0">' + (err ? '<span class="bad-t">PIN incorreto</span>' : 'Digite seu PIN') + '</p><div class="pin">' + [0, 1, 2, 3].map(function (i) { return '<i class="' + (i < pinBuf.length ? 'on' : '') + '"></i>'; }).join('') + '</div>' +
    '<div class="keypad">' + [1, 2, 3, 4, 5, 6, 7, 8, 9, '', 0, '⌫'].map(function (k) { return k === '' ? '<span></span>' : '<button data-a="pin-k" data-k="' + k + '" aria-label="' + (k === '⌫' ? 'Apagar' : k) + '">' + k + '</button>'; }).join('') + '</div></div></div>';
}
M.act['pin-k'] = function (el) {
  var k = el.dataset.k; M.tap();
  if (k === '⌫') pinBuf = pinBuf.slice(0, -1); else if (pinBuf.length < 4) pinBuf += k;
  if (pinBuf.length < 4) return lockScreen();
  M.hashPin(pinBuf).then(function (h) { var ok = h === M.cfg().pin; pinBuf = ''; if (ok) { sessionStorage.setItem('mima-unlocked', '1'); start(); } else lockScreen(true); });
};
M.act.logout = function () {
  M.drawer(false);
  if (!db.cloud) { if (M.cfg().pin) { sessionStorage.removeItem('mima-unlocked'); pinBuf = ''; M.booted = false; lockScreen(); } else M.toast('No modo local não há login. Crie um PIN em Configurações para bloquear o app.'); return; }
  M.confirm('Sair da sua conta neste aparelho?', { ok: 'Sair' }).then(function (ok) { if (ok) db.logout().then(function () { location.hash = ''; location.reload(); }); });
};

/* ---------------- abertura ---------------- */
function ensureDefaults() {
  if (!db.get('settings', 'main') && db.isAdmin()) seedBase();
  if (!db.list('template').length && db.isAdmin()) db.saveMany('template', M.DEFAULT_TEMPLATES.map(function (t) { return Object.assign({}, t); }));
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
    if (r.login) { if (db.recoveryMode) return newPassScreen(); return loginScreen(); }
    if (db.recoveryMode) return newPassScreen();
    if (db.cloud && db.me() && db.me().role === 'none') return loginScreen('Este e-mail ainda não tem acesso ao salão. Peça para a administradora cadastrar você.');
    if (!db.cloud && !db.get('settings', 'main')) return welcome();
    if (!db.cloud && M.cfg().pin && !sessionStorage.getItem('mima-unlocked')) return lockScreen();
    if (r.fresh) { app.innerHTML = '<div class="auth">' + M.logo() + '<p class="muted">Sincronizando…</p></div>'; return r.fresh.then(start, start); }
    start();
  }, function (e) {
    app.innerHTML = '<div class="auth">' + M.logo() + '<div class="card"><h1>Sem conexão</h1><p class="lead">' + esc(e.message || 'Não consegui abrir o app.') + '</p><button class="btn pri block" data-a="reload">Tentar de novo</button></div></div>';
  });
}
M.act.reload = function () { location.reload(); };
window.addEventListener('beforeinstallprompt', function (e) { e.preventDefault(); M.installPrompt = e; });
if ('serviceWorker' in navigator && location.protocol !== 'file:') {
  window.addEventListener('load', function () { navigator.serviceWorker.register('sw.js').catch(function () {}); });
}
boot();
})();
