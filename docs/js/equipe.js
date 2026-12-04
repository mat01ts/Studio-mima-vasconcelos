/* =====================================================================
   Profissionais & Comissão · Mensagens pré-definidas
   ===================================================================== */
(function () {
'use strict';
var db = M.db, esc = M.esc, IC = M.IC;

/* ================= PROFISSIONAIS ================= */
function eqTab() { return M.state.eqTab || 'pros'; }
function eqPeriod() { return M.state.eqP || (M.state.eqP = { key: 'mes' }); }
M.route('equipe', {
  title: 'Profissionais & Comissão', fab: 'pf-new', admin: true,
  render: function () {
    var t = eqTab();
    return '<div class="seg full" style="margin-bottom:14px"><button class="' + (t === 'pros' ? 'on' : '') + '" data-a="eq-tab" data-v="pros">Profissionais</button><button class="' + (t === 'com' ? 'on' : '') + '" data-a="eq-tab" data-v="com">Comissões</button></div>' + (t === 'com' ? comView() : prosView());
  }
});
M.act['eq-tab'] = function (el) { M.state.eqTab = el.dataset.v; M.render(); };
function prosView() {
  var ps = M.pros(true);
  if (!ps.length) return M.empty('Equipe', 'Cadastre as profissionais do salão.', '<button class="btn pri" data-a="pf-new">' + IC.plus + 'Nova profissional</button>');
  return '<div class="list">' + ps.map(function (p) {
    return '<button class="li" data-a="pf-edit" data-id="' + esc(p.id) + '"' + (p.active === false ? ' style="opacity:.5"' : '') + '>' + M.ava(p.name, p.color) + '<span class="li-b"><b>' + esc(p.name) + '</b><small>' + esc(p.role || 'Profissional') + (p.active === false ? ' · inativa' : '') + '</small></span><span class="li-r"><b>' + M.pct(p.commission || 0) + '</b><small>comissão</small></span></button>';
  }).join('') + '</div><p class="hint center mt">A comissão de cada serviço pode ser ajustada em Serviços. Ela é calculada quando a comanda é fechada.</p>';
}
function brkRow(b) {
  return '<div class="var-row"><input class="input" type="time" data-bs value="' + esc(b.start || '') + '"><span class="muted" style="flex:0">até</span><input class="input" type="time" data-be value="' + esc(b.end || '') + '"><button type="button" class="ib" data-a="pf-brkdel" aria-label="Remover">' + IC.x + '</button></div>';
}
function pfForm(p) {
  var c = M.cfg(), own = !!p.hours;
  var hours = [0, 1, 2, 3, 4, 5, 6].map(function (d) {
    var h = own ? p.hours[d] : c.hours[d];
    return '<div class="row" style="gap:8px;margin-bottom:8px"><label class="ck" style="width:92px;padding:0"><input type="checkbox" name="on' + d + '" data-t="bool"' + (h ? ' checked' : '') + '>' + M.WK3[d] + '</label><input class="input" type="time" name="s' + d + '" value="' + (h ? h[0] : '09:00') + '"><input class="input" type="time" name="e' + d + '" value="' + (h ? h[1] : '18:00') + '"></div>';
  }).join('');
  var brks = M.proBreaks(p);
  var svcs = M.services();
  var s = M.sheet({ title: p.id ? 'Editar profissional' : 'Nova profissional', cls: 'full', body: '<form id="pff">' +
    M.f.text('Nome', 'name', p.name, 'required') + M.f.text('Especialidade', 'role', p.role, 'placeholder="Ex.: Cabeleireira, Manicure"') + M.f.phone('WhatsApp', 'phone', p.phone) +
    '<div class="field"><label>Cor na agenda</label>' + M.f.colors('color', p.color || M.PRO_COLORS[M.pros(true).length % M.PRO_COLORS.length]) + '</div>' +
    '<div class="f2">' + M.f.number('Comissão em serviços (%)', 'commission', p.commission != null ? p.commission : 40, 'min="0" max="100" step="0.5"') + M.f.number('Comissão em produtos (%)', 'productCommission', p.productCommission != null ? p.productCommission : 10, 'min="0" max="100" step="0.5"') + '</div>' +
    M.sec('Horário de atendimento') + M.f.toggle('Horário próprio', 'ownHours', own, 'Desligado: segue o horário do salão (Configurações)') + '<div id="pf-hours"' + (own ? '' : ' hidden') + '>' + hours + '</div>' +
    '<div class="field"><label>Intervalos (almoço, pausas...)</label><div id="pf-brks">' + brks.map(brkRow).join('') + '</div><div class="btns" style="margin-top:8px"><button type="button" class="btn sm soft" data-a="pf-brkadd">' + IC.plus + 'Intervalo</button></div><p class="hint">A agenda não oferece horário nesses intervalos. Pode criar quantos precisar.</p></div>' +
    (svcs.length ? M.sec('Serviços que realiza') + '<p class="hint" style="margin-top:-4px">Nenhum marcado = faz todos.</p>' + M.f.pick('services', svcs.map(function (v) { return { v: v.id, l: v.name }; }), p.services || [], true) : '') +
    M.sec('Mais') + M.f.toggle('Aparece na página de agendamento online', 'online', p.online !== false) + M.f.toggle('Profissional ativa', 'active', p.active !== false) +
    (db.cloud ? M.sec('Acesso ao app') + '<div id="pf-access"><p class="muted small">Carregando…</p></div>' : '') +
    (p.id ? '<button type="button" class="btn danger block mt" data-a="pf-del" data-id="' + esc(p.id) + '">' + IC.trash + 'Excluir profissional</button>' : '') + '</form>',
    foot: '<button class="btn line" data-a="sh-close">Cancelar</button><button class="btn pri" data-a="pf-save">Salvar</button>' });
  s.data.pro = p;
  if (db.cloud) loadAccess(s, p);
}
// e-mail com que a profissional entra no app (tabela staff, só a administradora mexe)
function loadAccess(s, p) {
  db.staffList().then(function (list) {
    var me = (db.me() || {}).email, row = p.id ? list.filter(function (x) { return x.proId === p.id; })[0] : null;
    s.data.access = row || null;
    var self = row && row.email === me, box = s.find('#pf-access'); if (!box) return;
    box.innerHTML = M.f.text('E-mail de acesso', 'accEmail', row ? row.email : '', 'type="email" autocomplete="off" placeholder="email@exemplo.com"' + (self ? ' readonly' : '')) +
      (self ? '<p class="hint">Esta é a sua conta de administradora.</p>' : M.f.toggle('Administradora (acesso total, inclusive financeiro)', 'accAdmin', !!(row && row.role === 'admin')) +
      '<p class="hint">Depois de salvar, ela abre o app, toca em <b>Primeiro acesso: criar minha conta</b> e usa este mesmo e-mail. Para tirar o acesso, apague o e-mail.</p>');
  }, function () { var box = s.find('#pf-access'); if (box) box.innerHTML = '<p class="hint">Não consegui carregar os acessos agora (sem internet?).</p>'; });
}
function saveAccess(s, pro, d) {
  var row = s.data.access, em = String(d.accEmail || '').trim().toLowerCase(), me = (db.me() || {}).email;
  if (s.data.access === undefined || (row && row.email === me)) return Promise.resolve();
  var role = d.accAdmin ? 'admin' : 'profissional';
  if (!em) return row ? db.staffRemove(row.email) : Promise.resolve();
  if (row && row.email === em && row.role === role && row.name === pro.name) return Promise.resolve();
  return (row && row.email !== em ? db.staffRemove(row.email) : Promise.resolve()).then(function () { return db.staffSet(em, pro.id, role, pro.name); });
}
document.addEventListener('change', function (e) { if (e.target.name === 'ownHours') { var s = M.sheetOf(e.target); if (s) s.find('#pf-hours').hidden = !e.target.checked; } });
M.act['pf-new'] = function () { pfForm({}); };
M.act['pf-edit'] = function (el) { pfForm(M.pro(el.dataset.id)); };
M.act['pf-brkadd'] = function (el, e, s) { s.find('#pf-brks').insertAdjacentHTML('beforeend', brkRow({})); };
M.act['pf-brkdel'] = function (el) { var r = el.closest('.var-row'); r.parentNode.removeChild(r); };
M.act['pf-save'] = function (el, e, s) {
  var f = s.find('#pff'), d = M.read(f); if (!d.name) return M.toast('Informe o nome', true);
  var hours = null;
  if (d.ownHours) { hours = {}; for (var i = 0; i < 7; i++) hours[i] = d['on' + i] && d['s' + i] && d['e' + i] ? [d['s' + i], d['e' + i]] : null; }
  var breaks = M.$$('.var-row', s.find('#pf-brks')).map(function (r) { return { start: M.$('[data-bs]', r).value, end: M.$('[data-be]', r).value }; }).filter(function (b) { return b.start && b.end && b.start < b.end; });
  if (d.accEmail && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(String(d.accEmail).trim())) return M.toast('E-mail de acesso inválido', true);
  var pro = db.save('pro', Object.assign({}, s.data.pro, { name: d.name, role: d.role, phone: d.phone, color: d.color || M.PRO_COLORS[0], commission: d.commission, productCommission: d.productCommission, hours: hours, breaks: breaks, breakStart: '', breakEnd: '', services: d.services || [], online: !!d.online, active: !!d.active }));
  s.close();
  if (!db.cloud) return M.toast('Profissional salva');
  saveAccess(s, pro, d).then(function () { M.toast('Profissional salva'); }, function (e) { M.toast('Profissional salva, mas o acesso não foi alterado: ' + e.message, true); });
};
M.act['pf-del'] = function (el) {
  var p = M.pro(el.dataset.id), n = db.list('appt').filter(function (a) { return a.proId === p.id; }).length;
  if (n) return M.confirm(p.name + ' tem ' + n + ' agendamento(s) no histórico. Em vez de excluir, desativar? Ela some da agenda e do link, mas o histórico fica.', { ok: 'Desativar' }).then(function (ok) { if (ok) { db.save('pro', Object.assign({}, p, { active: false })); M.closeSheets(); } });
  M.confirm('Excluir ' + p.name + '?', { ok: 'Excluir', danger: true }).then(function (ok) { if (ok) { db.remove('pro', p.id); M.closeSheets(); } });
};

/* ---------------- comissões ---------------- */
function balance(proId) {
  var gen = M.sum(M.commissionLines('0000-01-01', '9999-12-31', proId), function (l) { return l.value; });
  var paid = M.sum(db.list('payout').filter(function (x) { return x.proId === proId; }), function (x) { return x.amount; });
  var vales = M.sum(db.list('expense').filter(function (x) { return x.proId === proId && !x.payoutId; }), function (x) { return x.amount; });
  return { gen: gen, paid: paid, vales: vales, due: Math.round((gen - paid - vales) * 100) / 100 };
}
function comView() {
  var st = eqPeriod(), per = M.period(st.key, st.from, st.to);
  var cards = M.pros(true).map(function (p) {
    var lines = M.commissionLines(per.from, per.to, p.id), gen = M.sum(lines, function (l) { return l.value; }), base = M.sum(lines, function (l) { return l.base; }), b = balance(p.id);
    if (p.active === false && !lines.length && Math.abs(b.due) < 0.01) return '';
    return '<div class="card pad" style="margin-bottom:12px"><div class="row">' + M.ava(p.name, p.color) + '<div class="grow"><b>' + esc(p.name) + '</b><div class="muted small">Produziu ' + M.brl(base) + ' · ' + lines.length + ' item(ns)</div></div><div style="text-align:right"><b style="font-size:18px">' + M.brl(gen) + '</b><div class="muted small">no período</div></div></div>' +
      '<hr class="sep"><div class="kv"><span>Saldo a pagar (acumulado)</span><b class="' + (b.due > 0 ? 'gold-c' : '') + '">' + M.brl(b.due) + '</b></div>' + (b.vales ? '<div class="kv"><span>Vales/adiantamentos descontados</span><b>' + M.brl(b.vales) + '</b></div>' : '') +
      '<div class="btns mt"><button class="btn sm line" data-a="co-det" data-id="' + esc(p.id) + '">Detalhes</button><button class="btn sm pri" data-a="co-pay" data-id="' + esc(p.id) + '"' + (b.due > 0 ? '' : ' disabled') + '>' + IC.cash + 'Pagar comissão</button></div></div>';
  }).join('');
  return M.periodBar(st, 'eq-per') + '<p class="hint" style="margin:6px 2px 12px">' + esc(per.label) + '</p>' + (cards || M.empty('Comissões', 'Cadastre as profissionais e feche comandas para ver as comissões.'));
}
M.act['eq-per'] = function (el) { eqPeriod().key = el.dataset.k; M.render(); };
M.changes['eq-per-from'] = function (el) { eqPeriod().from = el.value; M.render(); };
M.changes['eq-per-to'] = function (el) { eqPeriod().to = el.value; M.render(); };
M.act['co-det'] = function (el) {
  var p = M.pro(el.dataset.id), st = eqPeriod(), per = M.period(st.key, st.from, st.to), lines = M.commissionLines(per.from, per.to, p.id);
  var pays = db.list('payout').filter(function (x) { return x.proId === p.id; }).sort(M.by('date', true));
  var vales = db.list('expense').filter(function (x) { return x.proId === p.id && !x.payoutId; }).sort(M.by('date', true));
  var csv = lines.length ? '<button class="btn sm line" data-a="co-csv" data-id="' + esc(p.id) + '">' + IC.download + 'Exportar</button>' : '';
  M.sheet({ title: p.name, sub: 'Comissões · ' + per.label, cls: 'full', body:
    (lines.length ? '<div class="list">' + lines.map(function (l) { return '<div class="li"><span class="li-b"><b>' + esc(l.name) + '</b><small>' + M.dshort(l.date) + ' · ' + esc(l.client) + ' · #' + l.number + ' · ' + M.brl(l.base) + ' × ' + M.pct(l.pct) + '</small></span><span class="li-r"><b>' + M.brl(l.value) + '</b></span></div>'; }).join('') + '</div>' : M.empty('Nada', 'Nenhuma comissão no período.')) +
    '<div class="row mt">' + csv + '</div>' +
    M.sec('Pagamentos de comissão') + (pays.length ? '<div class="list">' + pays.map(function (x) { return '<div class="li"><span class="li-ic ok">' + IC.chk + '</span><span class="li-b"><b>' + M.dfull(x.date) + '</b><small>' + esc(x.method || '') + (x.note ? ' · ' + esc(x.note) : '') + '</small></span><span class="li-r"><b>' + M.brl(x.amount) + '</b></span><button class="ib" data-a="po-del" data-id="' + esc(x.id) + '" aria-label="Excluir">' + IC.trash + '</button></div>'; }).join('') + '</div>' : '<p class="muted small">Nenhum pagamento registrado.</p>') +
    M.sec('Vales e adiantamentos') + (vales.length ? '<div class="list">' + vales.map(function (x) { return '<div class="li"><span class="li-b"><b>' + esc(x.description) + '</b><small>' + M.dfull(x.date) + '</small></span><span class="li-r"><b>' + M.brl(x.amount) + '</b></span></div>'; }).join('') + '</div>' : '<p class="muted small">Lance vales em Despesas escolhendo a profissional.</p>') });
};
M.act['co-csv'] = function (el) {
  var p = M.pro(el.dataset.id), st = eqPeriod(), per = M.period(st.key, st.from, st.to), lines = M.commissionLines(per.from, per.to, p.id);
  var rows = [['Data', 'Comanda', 'Cliente', 'Item', 'Base', '%', 'Comissão']].concat(lines.map(function (l) { return [M.dfull(l.date), l.number, l.client, l.name, M.mval(l.base), l.pct, M.mval(l.value)]; }));
  M.download('comissao-' + M.norm(p.name).replace(/\s+/g, '-') + '-' + per.from + '.csv', '﻿' + rows.map(function (r) { return r.join(';'); }).join('\n'), 'text/csv');
};
M.act['co-pay'] = function (el) {
  var p = M.pro(el.dataset.id), b = balance(p.id);
  var s = M.sheet({ title: 'Pagar comissão', sub: p.name + ' · saldo ' + M.brl(b.due), body: '<form data-f="co-pay">' + M.f.money('Valor', 'amount', b.due) + '<div class="field"><label>Forma</label>' + M.f.pick('method', M.paymentNames(), M.paymentNames()[0]) + '</div>' + M.f.date('Data', 'date', M.today()) + M.f.text('Observação', 'note', '', 'placeholder="Ex.: Quinzena 1 a 15"') + '<p class="hint">Também entra em Despesas, na categoria Comissões.</p><button class="btn pri block mt">Registrar pagamento</button></form>' });
  s.data.proId = p.id;
};
M.forms['co-pay'] = function (f, d, s) {
  if (!(d.amount > 0)) return M.toast('Informe o valor', true);
  var p = M.pro(s.data.proId), po = db.save('payout', { proId: p.id, amount: d.amount, date: d.date || M.today(), method: d.method, note: d.note || '' });
  db.save('expense', { description: 'Comissão ' + p.name + (d.note ? ' · ' + d.note : ''), amount: d.amount, date: po.date, category: 'Comissões', paid: true, paidAt: po.date, method: d.method, proId: p.id, payoutId: po.id });
  s.close(); M.toast('Comissão paga');
};
M.act['po-del'] = function (el, e, s) {
  M.confirm('Excluir este pagamento de comissão? A despesa ligada também sai.', { ok: 'Excluir', danger: true }).then(function (ok) {
    if (!ok) return; db.removeWhere('expense', function (x) { return x.payoutId === el.dataset.id; }); db.remove('payout', el.dataset.id); M.closeSheets(); M.toast('Excluído');
  });
};

/* ================= MENSAGENS PRÉ-DEFINIDAS ================= */
M.VARS = [['primeiro_nome', 'Primeiro nome'], ['cliente', 'Nome completo'], ['data', 'Data'], ['hora', 'Hora'], ['servicos', 'Serviços'], ['profissional', 'Profissional'], ['valor', 'Valor'], ['descricao', 'Descrição'], ['salao', 'Nome do salão'], ['endereco', 'Endereço'], ['link', 'Link do catálogo'], ['preferencia', 'Preferência do pedido'], ['pagamento', 'Forma de pagamento']];
M.DEFAULT_TEMPLATES = [
  { key: 'confirmacao', title: 'Confirmação de agendamento', sort: 1, text: 'Olá, {primeiro_nome}! ✨ Aqui é do {salao}.\n\nSeu horário está confirmado:\n🗓 {data} às {hora}\n💇‍♀️ {servicos}\n👩 Com {profissional}\n\nQualquer imprevisto, é só avisar por aqui. Até lá! 💕' },
  { key: 'lembrete', title: 'Lembrete (véspera)', sort: 2, text: 'Oi, {primeiro_nome}! 🌸 Passando para lembrar do seu horário amanhã, {data} às {hora} ({servicos}) com {profissional}.\n\nPodemos confirmar? Responda SIM 💕' },
  { key: 'agradecimento', title: 'Agradecimento pós-atendimento', sort: 3, text: 'Obrigada pela visita, {primeiro_nome}! 💕 Foi um prazer cuidar de você.\n\nSe puder, conta pra gente o que achou do resultado. Até a próxima! — {salao}' },
  { key: 'aniversario', title: 'Feliz aniversário', sort: 4, text: 'Feliz aniversário, {primeiro_nome}! 🎂✨\n\nToda a equipe do {salao} deseja um ano lindo, cheio de saúde e brilho pra você. Tem um mimo te esperando no seu próximo horário! 💕' },
  { key: 'cobranca', title: 'Cobrança amigável', sort: 5, text: 'Oi, {primeiro_nome}! Tudo bem? 🌸\n\nPassando para lembrar do valor em aberto de {valor} ({descricao}). Pode ser pago por Pix ou no seu próximo horário.\n\nQualquer dúvida estou à disposição! 💕' },
  { key: 'saudade', title: 'Sentimos sua falta', sort: 6, text: 'Oi, {primeiro_nome}! Estamos com saudade de você aqui no {salao} 💕\n\nQue tal reservar um horário para cuidar de você? É rapidinho pelo link: {link}' },
  { key: 'link', title: 'Link do catálogo', sort: 7, text: 'Veja o catálogo do {salao} com fotos e valores e faça seu pré-agendamento ✨\n{link}' },
  { key: 'saudacao', title: 'Mensagem automática (saudação do WhatsApp)', sort: 0, text: 'Olá! ✨ Seja bem-vinda ao {salao} 💕\n\nVeja nosso catálogo com fotos e valores e faça seu pré-agendamento em 1 minutinho — escolha o serviço, o dia de preferência e a forma de pagamento:\n👉 {link}\n\nAssim que receber seu pedido, a Mima te responde por aqui para confirmar o horário. 🌸' },
  { key: 'pedido', title: 'Resposta ao pré-agendamento', sort: 0.5, text: 'Olá, {primeiro_nome}! ✨ Aqui é a Mima, do {salao}.\n\nRecebi seu pedido de *{servicos}* ({preferencia}, pagamento: {pagamento}). Vou conferir a agenda e já te passo o melhor horário, tá? 💕' },
  { key: 'pos_quimica', title: 'Cuidados pós-química', sort: 8, text: '{primeiro_nome}, seguem os cuidados para o seu tratamento durar muito mais: ✨\n\n• Aguarde 72h para lavar\n• Não prenda o cabelo nem use grampos nesse período\n• Use shampoo sem sal e sem sulfato\n• Hidrate semanalmente\n\nQualquer dúvida, me chama! 💕' }
];
M.route('mensagens', {
  title: 'Msgs Pré-definidas', fab: 'tp-new', admin: true,
  render: function () {
    var ts = db.list('template').slice().sort(M.by('sort'));
    var tm = M.addDays(M.today(), 1);
    var nRem = db.list('appt').filter(function (a) { return a.date === tm && a.type !== 'bloqueio' && (a.status === 'agendado' || a.status === 'confirmado') && !a.reminded; }).length;
    var nBd = db.list('client').filter(function (c) { return c.birth && c.birth.slice(5) === M.today().slice(5); }).length;
    var quick = '<div class="list"><button class="li" data-a="ms-rem"><span class="li-ic">' + IC.clock + '</span><span class="li-b"><b>Lembretes de amanhã</b><small>' + (nRem ? nRem + ' cliente(s) para lembrar' : 'Nenhum lembrete pendente') + '</small></span>' + (nRem ? '<span class="badge">' + nRem + '</span>' : '') + M.chev + '</button>' +
      '<button class="li" data-a="ag-bday"><span class="li-ic gold">' + IC.cake + '</span><span class="li-b"><b>Aniversariantes</b><small>' + (nBd ? nBd + ' fazendo aniversário hoje' : 'Ninguém hoje — veja a semana') + '</small></span>' + (nBd ? '<span class="badge gold">' + nBd + '</span>' : '') + M.chev + '</button>' +
      '<button class="li" data-a="ms-sumidas"><span class="li-ic grey">' + IC.heart + '</span><span class="li-b"><b>Clientes sumidas</b><small>Sem visita há mais de 60 dias</small></span>' + M.chev + '</button></div>';
    var list = ts.length ? '<div class="list">' + ts.map(function (t) { return '<button class="li" data-a="tp-edit" data-id="' + esc(t.id) + '" style="align-items:flex-start"><span class="li-ic">' + IC.chat + '</span><span class="li-b"><b>' + esc(t.title) + '</b><small style="white-space:normal;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical">' + esc(t.text) + '</small></span></button>'; }).join('') + '</div>' : M.empty('Mensagens', 'Nenhuma mensagem pronta.', '<button class="btn pri" data-a="tp-reset">Restaurar mensagens padrão</button>');
    return M.sec('Envios rápidos') + quick + M.sec('Modelos', ts.length + '', '<button class="lnk" data-a="tp-reset">Restaurar padrão</button>') + list + '<p class="hint center mt">As palavras entre chaves, como {primeiro_nome}, são trocadas pelos dados da cliente na hora de enviar.</p>';
  }
});
M.act['ms-rem'] = function () { M.reminders(); };
M.act['ms-sumidas'] = function () { M.state.clf = { q: '', f: 'sumidas' }; M.go('clientes'); };
function tpForm(t) {
  var chips = M.VARS.map(function (v) { return '<button type="button" class="chip" data-a="tp-var" data-v="' + v[0] + '">' + v[1] + '</button>'; }).join('');
  var s = M.sheet({ title: t.id ? 'Editar mensagem' : 'Nova mensagem', cls: 'full', body: '<form id="tpf">' + M.f.text('Título', 'title', t.title, 'required') + M.f.area('Texto', 'text', t.text, 'rows="8" id="tp-text" data-i="tp-prev"') +
    '<div class="field"><label>Inserir informação</label><div class="chips wrap">' + chips + '</div></div>' +
    '<div class="field"><label>Prévia</label><div class="receipt" id="tp-prev" style="font-family:inherit"></div></div>' +
    (t.id ? '<button type="button" class="btn danger block" data-a="tp-del" data-id="' + esc(t.id) + '">' + IC.trash + 'Excluir</button>' : '') + '</form>',
    foot: '<button class="btn line" data-a="sh-close">Cancelar</button><button class="btn pri" data-a="tp-save">Salvar</button>' });
  s.data.tp = t; prev(s);
}
function prev(s) { var ta = s.find('#tp-text'); s.find('#tp-prev').textContent = M.fill(ta.value, { cliente: 'Ana Paula Souza', primeiro_nome: 'Ana', data: M.dlong(M.addDays(M.today(), 1)), hora: '14:00', servicos: 'Aminoplastia', profissional: 'Mima', valor: 'R$ 250,00', descricao: 'Comanda #12', preferencia: 'sex, 12/12 · tarde', pagamento: 'Pix' }); }
M.inputs['tp-prev'] = function (el, e, s) { prev(s); };
M.act['tp-var'] = function (el, e, s) {
  var ta = s.find('#tp-text'), v = '{' + el.dataset.v + '}', a = ta.selectionStart || ta.value.length, b = ta.selectionEnd || a;
  ta.value = ta.value.slice(0, a) + v + ta.value.slice(b); ta.focus(); ta.setSelectionRange(a + v.length, a + v.length); prev(s);
};
M.act['tp-new'] = function () { tpForm({ sort: 99 }); };
M.act['tp-edit'] = function (el) { tpForm(db.get('template', el.dataset.id)); };
M.act['tp-save'] = function (el, e, s) { var d = M.read(s.find('#tpf')); if (!d.title || !d.text) return M.toast('Preencha título e texto', true); db.save('template', Object.assign({}, s.data.tp, { title: d.title, text: d.text })); s.close(); M.toast('Mensagem salva'); };
M.act['tp-del'] = function (el) { M.confirm('Excluir esta mensagem?', { ok: 'Excluir', danger: true }).then(function (ok) { if (ok) { db.remove('template', el.dataset.id); M.closeSheets(); } }); };
M.act['tp-reset'] = function () {
  M.confirm('Restaurar as mensagens padrão? As que você criou continuam; as padrão voltam ao texto original.', { ok: 'Restaurar' }).then(function (ok) {
    if (!ok) return; var cur = db.list('template');
    M.DEFAULT_TEMPLATES.forEach(function (t) { var ex = cur.filter(function (x) { return x.key === t.key; })[0]; db.save('template', Object.assign({}, ex || {}, t)); });
    M.toast('Mensagens restauradas');
  });
};
})();
