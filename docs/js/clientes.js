/* =====================================================================
   Clientes & Anamnese
   ===================================================================== */
(function () {
'use strict';
var db = M.db, esc = M.esc, IC = M.IC;
var ORIGINS = ['Indicação', 'Instagram', 'Google', 'WhatsApp', 'Passou em frente', 'Agendamento online', 'Outro'];

function filt() { return M.state.clf || (M.state.clf = { q: '', f: 'todas' }); }
function listHtml() {
  var s = filt(), td = M.today(), mo = td.slice(5, 7);
  var stats = {};
  var all = db.list('client');
  var list = all.filter(function (c) { return M.match(s.q, [c.name, c.phone, c.email, c.notes]); });
  if (s.f !== 'todas') {
    list = list.filter(function (c) {
      if (s.f === 'aniver') return c.birth && c.birth.slice(5, 7) === mo;
      var st = stats[c.id] || (stats[c.id] = M.clientStats(c.id));
      if (s.f === 'debito') return st.debt > 0;
      if (s.f === 'sumidas') return st.last && M.diffDays(st.last, td) >= 60 && !st.next;
      if (s.f === 'novas') return c.createdAt && M.diffDays(c.createdAt.slice(0, 10), td) <= 30;
      return true;
    });
  }
  list.sort(s.f === 'aniver' ? M.by(function (c) { return c.birth.slice(5); }) : M.alpha);
  if (!all.length) return M.empty('Clientes', 'Cadastre sua primeira cliente ou importe da agenda do celular.', '<button class="btn pri" data-a="cl-new">' + IC.plus + 'Nova cliente</button>');
  if (!list.length) return M.empty('Nada', 'Nenhuma cliente encontrada.');
  var out = '', letter = '';
  list.forEach(function (c) {
    var L = s.f === 'todas' ? (M.norm(c.name)[0] || '#').toUpperCase() : '';
    if (L && L !== letter) { letter = L; out += '<div class="li-group">' + esc(L) + '</div>'; }
    var sub = M.fphone(c.phone) || 'Sem telefone';
    if (s.f === 'aniver') sub = 'Aniversário ' + M.dshort(c.birth);
    if (s.f === 'debito') sub = 'Em aberto: ' + M.brl(stats[c.id].debt);
    if (s.f === 'sumidas') sub = 'Última visita ' + M.ago(stats[c.id].last);
    out += '<a class="li" href="#/cliente/' + esc(c.id) + '">' + M.ava(c.name) + '<span class="li-b"><b>' + esc(c.name) + '</b><small>' + esc(sub) + '</small></span>' + (c.anamnese && c.anamnese.date ? '<span class="pill gold" title="Anamnese preenchida">ficha</span>' : '') + M.chev + '</a>';
  });
  return '<p class="hint" style="margin:0 2px 8px">' + list.length + (list.length === 1 ? ' cliente' : ' clientes') + '</p><div class="list">' + out + '</div>';
}
M.route('clientes', {
  title: 'Clientes', fab: 'cl-new', tab: 'clientes',
  actions: function () { return '<button class="ib" data-a="cl-more" aria-label="Mais opções">' + IC.dots + '</button>'; },
  render: function () {
    var s = filt();
    var chips = [['todas', 'Todas'], ['aniver', 'Aniversariantes do mês'], ['debito', 'Com débito'], ['sumidas', 'Sumidas +60 dias'], ['novas', 'Novas']].map(function (f) { return '<button class="chip' + (s.f === f[0] ? ' on' : '') + '" data-a="cl-f" data-v="' + f[0] + '">' + f[1] + '</button>'; }).join('');
    return M.searchBox('cl-q', s.q, 'Buscar cliente por nome ou telefone', 'cl-q') + '<div class="chips mt">' + chips + '</div><div id="cl-list" class="mt">' + listHtml() + '</div>';
  }
});
M.inputs['cl-q'] = function (el) { filt().q = el.value; M.$('#cl-list').innerHTML = listHtml(); };
M.act['cl-f'] = function (el) { filt().f = el.dataset.v; M.render(); };
M.act['cl-more'] = function (el) {
  var items = [{ label: 'Nova cliente', value: 'new', icon: 'plus' }];
  if ('contacts' in navigator && 'select' in navigator.contacts) items.push({ label: 'Importar dos contatos', value: 'import', icon: 'download' });
  items.push({ label: 'Exportar planilha (CSV)', value: 'csv', icon: 'upload' });
  M.menu(el, items).then(function (v) {
    if (v === 'new') clientForm({});
    if (v === 'import') importContacts();
    if (v === 'csv') exportCsv();
  });
};
function exportCsv() {
  var rows = [['Nome', 'WhatsApp', 'E-mail', 'Aniversário', 'CPF', 'Endereço', 'Instagram', 'Origem', 'Visitas', 'Total gasto', 'Última visita', 'Observações']];
  db.list('client').slice().sort(M.alpha).forEach(function (c) { var s = M.clientStats(c.id); rows.push([c.name, M.fphone(c.phone), c.email || '', M.dfull(c.birth), c.cpf || '', c.address || '', c.instagram || '', c.origin || '', s.visits, M.mval(s.spent), M.dfull(s.last), (c.notes || '').replace(/\n/g, ' ')]); });
  var csv = '﻿' + rows.map(function (r) { return r.map(function (v) { v = String(v == null ? '' : v); return /[";\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; }).join(';'); }).join('\n');
  M.download('clientes-mima-' + M.today() + '.csv', csv, 'text/csv;charset=utf-8');
}
function importContacts() {
  navigator.contacts.select(['name', 'tel'], { multiple: true }).then(function (list) {
    var n = 0, phones = db.list('client').map(function (c) { return M.dig(c.phone); });
    var add = [];
    list.forEach(function (ct) {
      var name = (ct.name && ct.name[0]) || '', tel = M.dig((ct.tel && ct.tel[0]) || '');
      if (tel.length > 11 && tel.indexOf('55') === 0) tel = tel.slice(2);
      if (!name || (tel && phones.indexOf(tel) >= 0)) return;
      add.push({ name: name, phone: tel, origin: 'Contatos' }); n++;
    });
    if (add.length) db.saveMany('client', add);
    M.toast(n ? n + ' cliente(s) importada(s)' : 'Nenhuma cliente nova');
  }).catch(function () {});
}

/* ---------------- cadastro ---------------- */
function clientForm(c, after) {
  var s = M.sheet({ title: c.id ? 'Editar cliente' : 'Nova cliente', cls: 'full',
    body: '<form data-f="cl-save" id="clf">' +
      M.f.text('Nome completo', 'name', c.name, 'required autocomplete="off" autocapitalize="words"') +
      M.f.phone('WhatsApp', 'phone', c.phone) +
      '<div class="f2">' + M.f.date('Aniversário', 'birth', c.birth) + M.f.text('CPF', 'cpf', c.cpf, 'inputmode="numeric"') + '</div>' +
      M.f.text('E-mail', 'email', c.email, 'type="email" autocomplete="off"') +
      M.f.text('Instagram', 'instagram', c.instagram, 'placeholder="@usuario"') +
      M.f.text('Endereço', 'address', c.address) +
      M.f.select('Como conheceu o salão', 'origin', [{ v: '', l: '—' }].concat(ORIGINS), c.origin) +
      M.f.area('Observações', 'notes', c.notes, 'rows="3" placeholder="Preferências, cuidados, histórico…"') + '</form>',
    foot: '<button class="btn line" data-a="sh-close">Cancelar</button><button class="btn pri" data-a="cl-submit">Salvar</button>' });
  s.data.client = c; s.data.after = after;
}
M.clientForm = clientForm;
M.act['cl-new'] = function () { clientForm({}); };
M.act['cl-submit'] = function (el, e, s) { var f = s.find('#clf'); M.forms['cl-save'](f, M.read(f), s); };
M.forms['cl-save'] = function (f, d, s) {
  if (!d.name) return M.toast('Informe o nome', true);
  var c0 = s.data.client;
  if (d.phone) { var dup = db.list('client').filter(function (x) { return x.id !== c0.id && M.dig(x.phone) === d.phone; })[0]; if (dup && !s.data.dupOk) { s.data.dupOk = true; return M.toast('Já existe ' + dup.name + ' com esse telefone. Toque em Salvar de novo para manter as duas.', true); } }
  var c = db.save('client', Object.assign({}, c0, d));
  // mantém o nome atualizado nos agendamentos futuros
  if (c0.id && c0.name !== c.name) db.list('appt').filter(function (a) { return a.clientId === c.id && a.date >= M.today(); }).forEach(function (a) { db.save('appt', Object.assign({}, a, { clientName: c.name, phone: c.phone })); });
  s.close(); M.toast('Cliente salva');
  if (s.data.after) s.data.after(c); else if (!c0.id) M.go('cliente/' + c.id);
};

/* ---------------- ficha da cliente ---------------- */
function tabState() { return M.state.clTab || 'hist'; }
function histHtml(c, st) {
  var ap = st.appts.slice().sort(M.by(function (a) { return a.date + a.start; }, true));
  var td = M.today(), fut = ap.filter(function (a) { return a.date >= td && a.status !== 'cancelado' && a.status !== 'concluido' && a.status !== 'faltou'; }).reverse(), past = ap.filter(function (a) { return fut.indexOf(a) < 0; });
  var row = function (a) { var p = M.pro(a.proId); return '<button class="li" data-a="ap-open" data-id="' + esc(a.id) + '"><span class="li-ic' + (a.status === 'concluido' ? ' gold' : a.status === 'faltou' ? ' bad' : a.status === 'cancelado' ? ' grey' : '') + '">' + IC.cal + '</span><span class="li-b"><b>' + M.dshort(a.date) + '/' + a.date.slice(2, 4) + ' · ' + a.start + '</b><small>' + esc(M.apptSvcs(a)) + (p ? ' · ' + esc(M.first(p.name)) : '') + '</small></span><span class="li-r"><b>' + M.brl0(M.apptValue(a)) + '</b><small>' + M.ST[a.status] + '</small></span></button>'; };
  return (fut.length ? M.sec('Próximos') + '<div class="list">' + fut.map(row).join('') + '</div>' : '') +
    M.sec('Histórico', past.length + '') + (past.length ? '<div class="list">' + past.map(row).join('') + '</div>' : M.empty('Ainda não', 'Nenhum atendimento registrado.'));
}
function anamHtml(c) {
  var a = c.anamnese, qs = M.cfg().anamnese || M.DEFAULT_ANAMNESE;
  if (!a || !a.date) return M.empty('Anamnese', 'Ficha de saúde e histórico capilar ainda não preenchida.', '<button class="btn pri" data-a="an-fill" data-id="' + esc(c.id) + '">' + IC.note + 'Preencher anamnese</button>');
  var rows = qs.map(function (q) {
    var v = a.answers ? a.answers[q.id] : null, det = a.details ? a.details[q.id] : '';
    if (v == null || v === '' || (Array.isArray(v) && !v.length)) return '';
    var txt = Array.isArray(v) ? v.join(', ') : v === true ? 'Sim' : v === false ? 'Não' : v;
    return '<div class="qa"><small>' + esc(q.label) + '</small><div' + (v === true && /yesno/.test(q.type) ? ' class="warn-t"' : '') + '>' + esc(txt) + (det ? ' — ' + esc(det) : '') + '</div></div>';
  }).join('');
  return (a.alert ? '<div class="banner gold">' + '<span class="li-ic gold">' + IC.alert + '</span><span class="grow"><b>Atenção</b><small>' + esc(a.alert) + '</small></span></div>' : '') +
    '<div class="card pad">' + rows + '</div>' +
    '<div class="card pad mt"><div class="caps gold-c">Termo de consentimento</div><p class="small" style="color:var(--ink-2)">' + esc(a.termo || M.cfg().termo) + '</p>' + (a.signature ? '<img class="sig-img" alt="Assinatura" src="' + esc(a.signature) + '">' : '<p class="muted small">Sem assinatura</p>') + '<p class="hint">Preenchida em ' + esc(M.dtime(a.date)) + '</p></div>' +
    '<div class="btns mt"><button class="btn line" data-a="an-fill" data-id="' + esc(c.id) + '">' + IC.edit + 'Atualizar</button><button class="btn line" data-a="an-print">' + IC.print + 'Imprimir</button></div>';
}
function cmdHtml(c) {
  var cs = db.list('comanda').filter(function (x) { return x.clientId === c.id; }).sort(M.by(function (x) { return x.closedDate || x.date || ''; }, true));
  return '<div class="btns" style="margin-bottom:12px"><button class="btn soft" data-a="cl-cmd" data-id="' + esc(c.id) + '">' + IC.plus + 'Nova comanda</button></div>' +
    (cs.length ? '<div class="list">' + cs.map(function (x) { return M.cmdRow(x); }).join('') + '</div>' : M.empty('Comandas', 'Nenhuma comanda para esta cliente.'));
}
function pkgHtml(c) {
  var ps = db.list('clientpkg').filter(function (x) { return x.clientId === c.id; }).sort(M.by('createdAt', true));
  return '<div class="btns" style="margin-bottom:12px"><button class="btn soft" data-a="cl-pkg" data-id="' + esc(c.id) + '">' + IC.gift + 'Vender pacote</button></div>' +
    (ps.length ? ps.map(function (p) { return M.clientPkgCard(p); }).join('') : M.empty('Pacotes', 'Nenhum pacote vendido para esta cliente.'));
}
function chgHtml(c) {
  var ch = db.list('charge').filter(function (x) { return x.clientId === c.id; }).sort(M.by('due', true));
  return '<div class="btns" style="margin-bottom:12px"><button class="btn soft" data-a="ch-new" data-client="' + esc(c.id) + '">' + IC.plus + 'Nova cobrança</button></div>' +
    (ch.length ? '<div class="list">' + ch.map(function (x) { return M.chargeRow(x); }).join('') + '</div>' : M.empty('Em dia', 'Nenhuma cobrança para esta cliente.'));
}
M.route('cliente', {
  title: 'Cliente', back: 'clientes', menu: 'clientes', tab: 'clientes',
  actions: function (ctx) { return '<button class="ib" data-a="cl-edit" data-id="' + esc(ctx.params[0]) + '" aria-label="Editar">' + IC.edit + '</button><button class="ib" data-a="cl-opts" data-id="' + esc(ctx.params[0]) + '" aria-label="Mais">' + IC.dots + '</button>'; },
  render: function (ctx) {
    var c = M.client(ctx.params[0]); if (!c) return M.empty('Ops', 'Cliente não encontrada.', '<a class="btn line" href="#/clientes">Voltar</a>');
    var st = M.clientStats(c.id), t = tabState();
    var age = c.birth && c.birth.slice(0, 4) > '1900' ? Math.floor(M.diffDays(c.birth, M.today()) / 365.25) : null;
    var hero = '<div class="cl-hero">' + M.ava(c.name, '', 'lg') + '<h2>' + esc(c.name) + '</h2><div class="muted">' + esc(M.fphone(c.phone) || 'Sem telefone') + (c.birth ? ' · ' + IC.cake.replace('class="ic"', 'class="ic" style="width:15px;height:15px;vertical-align:-2px"') + ' ' + M.dshort(c.birth) + (age ? ' (' + age + ' anos)' : '') : '') + '</div>' +
      '<div class="btns">' + (c.phone ? '<button class="btn sm wa" data-a="cl-wa" data-id="' + esc(c.id) + '">' + IC.wa + 'WhatsApp</button><button class="btn sm line" data-a="call" data-phone="' + esc(c.phone) + '">' + IC.phone + 'Ligar</button>' : '') + '<button class="btn sm pri" data-a="cl-book" data-id="' + esc(c.id) + '">' + IC.cal + 'Agendar</button></div></div>';
    var kpis = '<div class="kpis mt">' + M.kpi('Visitas', st.visits, st.noShow ? st.noShow + ' falta(s)' : '') + M.kpi('Total gasto', M.brl0(st.spent), 'ticket ' + M.brl0(st.ticket)) + M.kpi('Última visita', st.last ? M.dshort(st.last) : '—', st.last ? M.ago(st.last) : '') + M.kpi('Próximo', st.next ? M.dshort(st.next.date) : '—', st.next ? st.next.start : '') + '</div>';
    var debt = st.debt > 0 ? '<button class="banner gold mt" data-a="cl-tab" data-v="cob"><span class="li-ic gold">' + IC.charge + '</span><span class="grow"><b>Em aberto: ' + M.brl(st.debt) + '</b><small>Toque para ver as cobranças</small></span>' + M.chev + '</button>' : '';
    var notes = c.notes ? '<div class="card pad mt"><div class="caps gold-c">Observações</div><p style="margin:6px 0 0;white-space:pre-wrap">' + esc(c.notes) + '</p></div>' : '';
    var tabs = [['hist', 'Histórico'], ['anam', 'Anamnese'], ['cmd', 'Comandas'], ['pkg', 'Pacotes'], ['cob', 'Cobranças']];
    var body = t === 'anam' ? anamHtml(c) : t === 'cmd' ? cmdHtml(c) : t === 'pkg' ? pkgHtml(c) : t === 'cob' ? chgHtml(c) : histHtml(c, st);
    return hero + debt + kpis + notes + '<div class="tabs">' + tabs.map(function (x) { return '<button class="' + (t === x[0] ? 'on' : '') + '" data-a="cl-tab" data-v="' + x[0] + '">' + x[1] + '</button>'; }).join('') + '</div>' + body;
  }
});
M.act['cl-tab'] = function (el) { M.state.clTab = el.dataset.v; M.render(); };
M.act['cl-edit'] = function (el) { clientForm(JSON.parse(JSON.stringify(M.client(el.dataset.id)))); };
M.act['cl-wa'] = function (el) { var c = M.client(el.dataset.id); M.sendTemplate(c.phone, { cliente: c.name, primeiro_nome: M.first(c.name) }, 'saudade'); };
M.act['cl-book'] = function (el) {
  var c = M.client(el.dataset.id), p = (M.pros()[0] || {}).id;
  var d = M.today(), step = M.cfg().step || 30;
  M.apptForm({ clientId: c.id, clientName: c.name, proId: (db.me() && db.me().proId) || p, date: d, start: M.hhmm(Math.ceil((M.nowMin() + 1) / step) * step) });
};
M.act['cl-cmd'] = function (el) { M.newComanda({ clientId: el.dataset.id }); };
M.act['cl-pkg'] = function (el) { M.sellPackage(el.dataset.id); };
M.act['cl-opts'] = function (el) {
  var c = M.client(el.dataset.id);
  M.menu(el, [{ label: 'Enviar mensagem', value: 'msg', icon: 'chat' }, { label: 'Preencher anamnese', value: 'anam', icon: 'note' }, { label: 'Excluir cliente', value: 'del', icon: 'trash' }]).then(function (v) {
    if (v === 'msg') M.act['cl-wa'](el);
    if (v === 'anam') anamForm(c);
    if (v === 'del') M.confirm('Excluir ' + c.name + '? O histórico de agendamentos e comandas continua, mas sem a ficha.', { ok: 'Excluir', danger: true }).then(function (ok) { if (ok) { db.remove('client', c.id); M.toast('Cliente excluída'); M.go('clientes'); } });
  });
};

/* ---------------- anamnese ---------------- */
function anamForm(c) {
  var qs = M.cfg().anamnese || M.DEFAULT_ANAMNESE, a = c.anamnese || {}, ans = a.answers || {}, det = a.details || {};
  var body = qs.map(function (q) {
    var v = ans[q.id], name = 'q_' + q.id;
    if (q.type === 'yesno' || q.type === 'yesnotext') {
      return '<div class="field"><label>' + esc(q.label) + '</label>' + M.f.pick(name, [{ v: 'sim', l: 'Sim' }, { v: 'nao', l: 'Não' }], v === true ? 'sim' : v === false ? 'nao' : '') +
        (q.type === 'yesnotext' ? '<input class="input mt" name="d_' + esc(q.id) + '" placeholder="Se sim, qual?" value="' + esc(det[q.id] || '') + '" style="margin-top:8px">' : '') + '</div>';
    }
    if (q.type === 'options') return '<div class="field"><label>' + esc(q.label) + '</label>' + M.f.pick(name, q.options || [], v) + '</div>';
    if (q.type === 'multi') return '<div class="field"><label>' + esc(q.label) + '</label>' + M.f.pick(name, q.options || [], v || [], true) + '</div>';
    return M.f.area(q.label, name, v || '', 'rows="2"');
  }).join('');
  var termo = M.cfg().termo || M.DEFAULT_TERMO;
  var s = M.sheet({ title: 'Anamnese', sub: c.name, cls: 'full',
    body: '<form id="anf">' + body + '<div class="card pad"><div class="caps gold-c">Termo de consentimento</div><p class="small" style="color:var(--ink-2)">' + esc(termo) + '</p><canvas class="sig" id="sig" aria-label="Assine aqui"></canvas><div class="row" style="justify-content:space-between;margin-top:6px"><span class="hint">Assinatura da cliente (com o dedo)</span><button type="button" class="btn sm ghost" data-a="sig-clear">Limpar</button></div></div></form>',
    foot: '<button class="btn line" data-a="sh-close">Cancelar</button><button class="btn pri" data-a="an-save">Salvar ficha</button>' });
  s.data.client = c;
  setTimeout(function () { s.data.sig = sigPad(s.find('#sig'), a.signature); }, 320);
}
M.act['an-fill'] = function (el) { anamForm(M.client(el.dataset.id)); };
M.act['an-print'] = function () { window.print(); };
M.act['sig-clear'] = function (el, e, s) { if (s.data.sig) s.data.sig.clear(); };
M.act['an-save'] = function (el, e, s) {
  var f = s.find('#anf'), d = M.read(f), qs = M.cfg().anamnese || M.DEFAULT_ANAMNESE, answers = {}, details = {}, alerts = [];
  qs.forEach(function (q) {
    var v = d['q_' + q.id];
    if (q.type === 'yesno' || q.type === 'yesnotext') v = v === 'sim' ? true : v === 'nao' ? false : null;
    answers[q.id] = v;
    if (q.type === 'yesnotext' && d['d_' + q.id]) details[q.id] = d['d_' + q.id];
    if (v === true && (q.type === 'yesnotext' || /gestante|alerg|rea[cç][aã]o|sensib/i.test(q.label)) && !/foto/i.test(q.label)) alerts.push(q.label.replace(/\?.*$/, '').replace(/^(Possui|Está|Faz uso de|Tem|Já teve)\s+/i, '') + (details[q.id] ? ': ' + details[q.id] : ''));
  });
  var c = M.client(s.data.client.id);
  var sig = s.data.sig && s.data.sig.data();
  db.save('client', Object.assign({}, c, { anamnese: { answers: answers, details: details, signature: sig || (c.anamnese && c.anamnese.signature) || '', termo: M.cfg().termo || M.DEFAULT_TERMO, date: new Date().toISOString(), alert: alerts.join(' · ') } }));
  s.close(); M.state.clTab = 'anam'; M.toast('Anamnese salva');
};
function sigPad(cv, initial) {
  if (!cv) return null;
  var r = cv.getBoundingClientRect(), dpr = Math.min(2, window.devicePixelRatio || 1);
  cv.width = r.width * dpr; cv.height = r.height * dpr;
  var ctx = cv.getContext('2d'); ctx.scale(dpr, dpr); ctx.lineWidth = 2.2; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.strokeStyle = '#3a2a26';
  var drawing = false, dirty = false, last = null;
  if (initial) { var im = new Image(); im.onload = function () { ctx.drawImage(im, 0, 0, r.width, r.height); }; im.src = initial; }
  function pos(e) { var b = cv.getBoundingClientRect(); return { x: e.clientX - b.left, y: e.clientY - b.top }; }
  cv.addEventListener('pointerdown', function (e) { drawing = true; dirty = true; last = pos(e); cv.setPointerCapture(e.pointerId); ctx.beginPath(); ctx.arc(last.x, last.y, 1, 0, 7); ctx.fillStyle = '#3a2a26'; ctx.fill(); });
  cv.addEventListener('pointermove', function (e) { if (!drawing) return; var p = pos(e); ctx.beginPath(); ctx.moveTo(last.x, last.y); ctx.lineTo(p.x, p.y); ctx.stroke(); last = p; });
  ['pointerup', 'pointercancel', 'pointerleave'].forEach(function (ev) { cv.addEventListener(ev, function () { drawing = false; }); });
  return {
    clear: function () { ctx.clearRect(0, 0, cv.width, cv.height); dirty = true; initial = ''; cleared = true; },
    data: function () {
      if (!dirty) return initial || '';
      // reduz para economizar espaço
      var o = document.createElement('canvas'); o.width = 480; o.height = Math.round(480 * cv.height / cv.width);
      var x = o.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, o.width, o.height); x.drawImage(cv, 0, 0, o.width, o.height);
      var blank = !ctx.getImageData(0, 0, cv.width, cv.height).data.some(function (v, i) { return i % 4 === 3 && v > 0; });
      return blank ? '' : o.toDataURL('image/jpeg', 0.7);
    }
  };
  var cleared = false;
}
})();
