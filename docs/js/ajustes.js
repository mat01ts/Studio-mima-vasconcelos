/* =====================================================================
   Configurações · Sua Página & Link Online · Suporte / Ajuda
   ===================================================================== */
(function () {
'use strict';
var db = M.db, esc = M.esc, IC = M.IC;

/* ================= CONFIGURAÇÕES ================= */
function row(act, icon, title, sub, cls) { return '<button class="li" data-a="' + act + '"><span class="li-ic' + (cls ? ' ' + cls : '') + '">' + IC[icon] + '</span><span class="li-b"><b>' + esc(title) + '</b><small>' + sub + '</small></span>' + M.chev + '</button>'; }
M.route('ajustes', {
  title: 'Configurações',
  render: function () {
    var c = M.cfg(), admin = db.isAdmin();
    var days = [1, 2, 3, 4, 5, 6, 0].filter(function (d) { return c.hours[d]; }).map(function (d) { return M.WK3[d]; }).join(', ');
    var out = '';
    if (admin) {
      out += M.sec('Salão') + '<div class="list">' +
        row('cf-salon', 'heart', 'Dados do salão', esc(c.salon.name) + (c.salon.whats ? ' · ' + esc(M.fphone(c.salon.whats)) : '')) +
        row('cf-hours', 'clock', 'Horário de funcionamento', esc(days || 'Nenhum dia aberto') + ' · grade de ' + (c.step || 30) + ' min') +
        row('cf-closed', 'cal', 'Feriados e dias fechados', (c.closedDays || []).filter(function (x) { return x.date >= M.today(); }).length + ' dia(s) fechado(s) à frente') +
        row('cf-pay', 'cash', 'Formas de pagamento e taxas', esc(M.paymentNames().join(', '))) +
        row('cf-anam', 'note', 'Ficha de anamnese', (c.anamnese || []).length + ' perguntas + termo de consentimento') +
        row('cf-cats', 'box', 'Categorias', 'Serviços, despesas e produtos') + '</div>';
    }
    out += M.sec('Segurança') + '<div class="list">' + (db.cloud ? row('cf-pass', 'lock', 'Trocar minha senha', esc((db.me() || {}).email || '')) : row('cf-pin', 'lock', c.pin ? 'Senha de bloqueio ativada' : 'Criar senha de bloqueio', c.pin ? 'Pede um PIN de 4 dígitos ao abrir o app' : 'Proteja o app com um PIN de 4 dígitos', c.pin ? 'ok' : '')) + '</div>';
    out += M.sec('Dados') + '<div class="list">' + row('cf-sync', db.cloud ? 'cloud' : 'box', db.cloud ? 'Sincronização na nuvem' : 'Modo local (neste aparelho)', db.cloud ? (db.pending() ? db.pending() + ' alteração(ões) aguardando envio' : 'Tudo sincronizado') : 'Faça backup com frequência', db.cloud ? 'ok' : 'gold') +
      (admin ? row('cf-backup', 'download', 'Backup', 'Baixar cópia de segurança ou restaurar') : '') +
      (admin && db.list('client').some(function (x) { return x.demo; }) ? row('cf-demo', 'trash', 'Apagar dados de exemplo', 'Remove clientes, agenda e vendas de demonstração', 'bad') : '') + '</div>';
    out += M.sec('App') + '<div class="list">' + row('cf-install', 'download', 'Instalar na tela inicial', 'Use como aplicativo, em tela cheia') + row('cf-about', 'help', 'Sobre', 'Estúdio Mima Vasconcelos · versão ' + M.VERSION) + '</div>';
    return out;
  }
});
function cfgSheet(title, body, act, sub) { return M.sheet({ title: title, sub: sub, cls: 'full', body: '<form id="cff">' + body + '</form>', foot: '<button class="btn line" data-a="sh-close">Cancelar</button><button class="btn pri" data-a="' + act + '">Salvar</button>' }); }
function form(s) { return M.read(s.find('#cff')); }

M.act['cf-salon'] = function () {
  var c = M.cfg().salon;
  cfgSheet('Dados do salão', M.f.text('Nome do salão', 'name', c.name, 'required') + M.f.text('Seu nome (aparece na saudação do menu)', 'ownerName', c.ownerName || 'Mima') + M.f.phone('WhatsApp do salão', 'whats', c.whats) +
    '<p class="hint" style="margin-top:-8px;margin-bottom:14px">As clientes falam com esse número pela página online.</p>' + M.f.text('Endereço', 'address', c.address, 'placeholder="Rua, número, bairro"') + M.f.text('Cidade', 'city', c.city) + M.f.text('Instagram', 'instagram', c.instagram, 'placeholder="@estudiomimavasconcelos"'), 'cf-salon-save');
};
M.act['cf-salon-save'] = function (el, e, s) { var d = form(s); if (!d.name) return M.toast('Informe o nome', true); M.saveCfg({ salon: Object.assign({}, M.cfg().salon, d) }); s.close(); M.toast('Salvo'); };

M.act['cf-hours'] = function () {
  var c = M.cfg();
  var rows = [1, 2, 3, 4, 5, 6, 0].map(function (d) { var h = c.hours[d]; return '<div class="row" style="gap:8px;margin-bottom:8px"><label class="ck" style="width:96px;padding:0"><input type="checkbox" name="on' + d + '" data-t="bool"' + (h ? ' checked' : '') + '>' + M.WK3[d] + '</label><input class="input" type="time" name="s' + d + '" value="' + (h ? h[0] : '09:00') + '"><input class="input" type="time" name="e' + d + '" value="' + (h ? h[1] : '18:00') + '"></div>'; }).join('');
  cfgSheet('Horário de funcionamento', '<p class="hint" style="margin-top:0">Vale para todas as profissionais, a não ser quem tiver horário próprio (em Profissionais).</p>' + rows +
    M.f.select('Intervalo da grade da agenda', 'step', [{ v: 15, l: '15 minutos' }, { v: 30, l: '30 minutos' }, { v: 60, l: '1 hora' }], c.step || 30), 'cf-hours-save');
};
M.act['cf-hours-save'] = function (el, e, s) { var d = form(s), h = {}; for (var i = 0; i < 7; i++) h[i] = d['on' + i] && d['s' + i] && d['e' + i] && d['s' + i] < d['e' + i] ? [d['s' + i], d['e' + i]] : null; M.saveCfg({ hours: h, step: +d.step || 30 }); s.close(); M.toast('Horários salvos'); };

function closedBody() {
  var c = M.cfg(), td = M.today(), y = +td.slice(0, 4), hol = M.holidays(y), hol2 = M.holidays(y + 1);
  var next = Object.keys(hol).concat(Object.keys(hol2)).filter(function (d) { return d >= td; }).sort().slice(0, 8);
  var cl = (c.closedDays || []).slice().sort(M.by('date')).filter(function (x) { return x.date >= M.addDays(td, -30); });
  var ex = (c.extraHolidays || []).slice().sort(M.by('date'));
  return M.sec('Salão fechado') + (cl.length ? '<div class="list">' + cl.map(function (x) { return '<div class="li"><span class="li-ic grey">' + IC.ban + '</span><span class="li-b"><b>' + M.dfull(x.date) + '</b><small>' + esc(x.name || 'Fechado') + '</small></span><button class="ib" data-a="cl-rm" data-d="' + x.date + '" aria-label="Remover">' + IC.trash + '</button></div>'; }).join('') + '</div>' : '<p class="muted small">Nenhum dia fechado. A agenda e o link online não oferecem horários nesses dias.</p>') +
    '<form data-f="cl-add" class="card pad mt"><div class="f2">' + M.f.date('Data', 'date', '') + M.f.text('Motivo', 'name', '', 'placeholder="Ex.: Férias"') + '</div><div class="f2">' + M.f.date('Até (opcional)', 'until', '') + '<div class="field"><label>&nbsp;</label><button class="btn soft block">' + IC.plus + 'Fechar</button></div></div></form>' +
    M.sec('Feriados municipais e datas especiais') + (ex.length ? '<div class="list">' + ex.map(function (x) { return '<div class="li"><span class="li-ic gold">' + IC.star + '</span><span class="li-b"><b>' + esc(x.name) + '</b><small>' + M.dfull(x.date) + '</small></span><button class="ib" data-a="hx-rm" data-d="' + x.date + '" aria-label="Remover">' + IC.trash + '</button></div>'; }).join('') + '</div>' : '') +
    '<form data-f="hx-add" class="card pad mt"><div class="f2">' + M.f.date('Data', 'date', '') + M.f.text('Nome', 'name', '', 'placeholder="Ex.: Aniversário da cidade"') + '</div><button class="btn soft block">' + IC.plus + 'Adicionar data</button></form>' +
    M.sec('Próximos feriados nacionais') + '<div class="card pad">' + next.map(function (d) { return '<div class="kv"><span>' + M.dfull(d) + ' · ' + M.WK3[M.pd(d).getDay()] + '</span><b>' + esc(hol[d] || hol2[d]) + '</b></div>'; }).join('') + '<p class="hint">Aparecem na agenda em dourado. Para fechar o salão num feriado, adicione-o em “Salão fechado”.</p></div>';
}
M.act['cf-closed'] = function () { M.sheet({ title: 'Feriados e dias fechados', cls: 'full', body: closedBody() }); };
M.forms['cl-add'] = function (f, d, s) {
  if (!d.date) return M.toast('Escolha a data', true);
  var list = (M.cfg().closedDays || []).slice(), end = d.until && d.until > d.date ? d.until : d.date, n = 0;
  for (var x = d.date; x <= end && n < 90; x = M.addDays(x, 1), n++) { list = list.filter(function (c) { return c.date !== x; }); list.push({ date: x, name: d.name || 'Fechado' }); }
  M.saveCfg({ closedDays: list }); s.set(closedBody()); M.toast(n + ' dia(s) fechado(s)');
};
M.act['cl-rm'] = function (el, e, s) { M.saveCfg({ closedDays: (M.cfg().closedDays || []).filter(function (c) { return c.date !== el.dataset.d; }) }); s.set(closedBody()); };
M.forms['hx-add'] = function (f, d, s) { if (!d.date || !d.name) return M.toast('Preencha data e nome', true); M.saveCfg({ extraHolidays: (M.cfg().extraHolidays || []).filter(function (h) { return h.date !== d.date; }).concat([{ date: d.date, name: d.name }]) }); s.set(closedBody()); };
M.act['hx-rm'] = function (el, e, s) { M.saveCfg({ extraHolidays: (M.cfg().extraHolidays || []).filter(function (h) { return h.date !== el.dataset.d; }) }); s.set(closedBody()); };

function payBody() {
  var ps = M.cfg().payments || [];
  return '<div class="list">' + ps.map(function (p, i) { return '<div class="li"><span class="li-ic gold">' + IC.cash + '</span><span class="li-b"><b>' + esc(p.name) + '</b><small>' + (p.fee ? 'Taxa ' + M.pct(p.fee) : 'Sem taxa') + '</small></span><button class="ib" data-a="py-rm" data-i="' + i + '" aria-label="Remover">' + IC.trash + '</button></div>'; }).join('') + '</div>' +
    '<form data-f="py-add" class="card pad mt"><div class="f2">' + M.f.text('Nova forma', 'name', '', 'placeholder="Ex.: Crédito 3x"') + M.f.number('Taxa (%)', 'fee', '', 'min="0" step="0.01" placeholder="0"') + '</div><button class="btn soft block">' + IC.plus + 'Adicionar</button></form>' +
    '<p class="hint">A taxa da maquininha é descontada no Resumo Financeiro para mostrar o lucro real.</p>';
}
M.act['cf-pay'] = function () { M.sheet({ title: 'Formas de pagamento', body: payBody() }); };
M.forms['py-add'] = function (f, d, s) { if (!d.name) return; var ps = (M.cfg().payments || []).filter(function (p) { return p.name !== d.name; }); ps.push({ name: d.name, fee: d.fee || 0 }); M.saveCfg({ payments: ps }); s.set(payBody()); };
M.act['py-rm'] = function (el, e, s) { var ps = (M.cfg().payments || []).slice(); if (ps.length <= 1) return M.toast('Mantenha pelo menos uma forma', true); ps.splice(+el.dataset.i, 1); M.saveCfg({ payments: ps }); s.set(payBody()); };

/* anamnese */
var TYPES = [{ v: 'yesnotext', l: 'Sim/Não + detalhe' }, { v: 'yesno', l: 'Sim/Não' }, { v: 'text', l: 'Texto livre' }, { v: 'options', l: 'Escolha uma opção' }, { v: 'multi', l: 'Várias opções' }];
function anamBody(qs, termo) {
  return '<p class="hint" style="margin-top:0">Essas perguntas aparecem na ficha de cada cliente. Opções separadas por vírgula.</p>' + qs.map(function (q, i) {
    return '<div class="card pad" style="margin-bottom:10px" data-q="' + i + '"><div class="row"><b class="grow caps gold-c">Pergunta ' + (i + 1) + '</b><button type="button" class="ib" data-a="aq-up" data-i="' + i + '" aria-label="Subir"' + (i ? '' : ' disabled') + '>' + IC.back.replace('M15 5l-7 7 7 7', 'M5 15l7-7 7 7') + '</button><button type="button" class="ib" data-a="aq-rm" data-i="' + i + '" aria-label="Remover">' + IC.trash + '</button></div>' +
      '<input class="input" name="l' + i + '" value="' + esc(q.label) + '" style="margin:6px 0 8px"><div class="f2"><select class="input" name="t' + i + '">' + TYPES.map(function (t) { return '<option value="' + t.v + '"' + (q.type === t.v ? ' selected' : '') + '>' + t.l + '</option>'; }).join('') + '</select><input class="input" name="o' + i + '" placeholder="Opções" value="' + esc((q.options || []).join(', ')) + '"></div></div>';
  }).join('') + '<button type="button" class="btn soft block" data-a="aq-add">' + IC.plus + 'Nova pergunta</button>' + M.f.area('Termo de consentimento', 'termo', termo, 'rows="4"') + '<button type="button" class="btn ghost sm" data-a="aq-reset">Restaurar ficha padrão</button>';
}
function anamCollect(s) {
  var d = M.read(s.find('#cff')), qs = s.data.qs;
  return { qs: qs.map(function (q, i) { return { id: q.id, label: d['l' + i] || q.label, type: d['t' + i] || q.type, options: String(d['o' + i] || '').split(',').map(function (x) { return x.trim(); }).filter(Boolean) }; }), termo: d.termo };
}
M.act['cf-anam'] = function () { var c = M.cfg(), qs = JSON.parse(JSON.stringify(c.anamnese || M.DEFAULT_ANAMNESE)); var s = cfgSheet('Ficha de anamnese', anamBody(qs, c.termo || M.DEFAULT_TERMO), 'aq-save'); s.data.qs = qs; };
function anamRedraw(s, x) { s.data.qs = x.qs; s.find('#cff').innerHTML = anamBody(x.qs, x.termo); }
M.act['aq-add'] = function (el, e, s) { var x = anamCollect(s); x.qs.push({ id: 'q' + db.uid(), label: 'Nova pergunta', type: 'yesnotext', options: [] }); anamRedraw(s, x); };
M.act['aq-rm'] = function (el, e, s) { var x = anamCollect(s); x.qs.splice(+el.dataset.i, 1); anamRedraw(s, x); };
M.act['aq-up'] = function (el, e, s) { var x = anamCollect(s), i = +el.dataset.i; var t = x.qs[i]; x.qs[i] = x.qs[i - 1]; x.qs[i - 1] = t; anamRedraw(s, x); };
M.act['aq-reset'] = function (el, e, s) { anamRedraw(s, { qs: JSON.parse(JSON.stringify(M.DEFAULT_ANAMNESE)), termo: M.DEFAULT_TERMO }); };
M.act['aq-save'] = function (el, e, s) { var x = anamCollect(s); M.saveCfg({ anamnese: x.qs, termo: x.termo }); s.close(); M.toast('Ficha salva'); };

M.act['cf-cats'] = function () {
  var c = M.cfg();
  cfgSheet('Categorias', M.f.area('Categorias de serviços (uma por linha)', 'sc', (c.serviceCats || []).join('\n'), 'rows="6"') + M.f.area('Categorias de despesas', 'ec', (c.expenseCats || []).join('\n'), 'rows="8"') + M.f.area('Tipos de produto', 'pc', (c.productCats || []).join('\n'), 'rows="3"'), 'cats-save');
};
M.act['cats-save'] = function (el, e, s) {
  var d = form(s), sp = function (t) { return String(t || '').split('\n').map(function (x) { return x.trim(); }).filter(Boolean); };
  M.saveCfg({ serviceCats: sp(d.sc), expenseCats: sp(d.ec), productCats: sp(d.pc) }); s.close(); M.toast('Categorias salvas');
};

/* segurança */
M.act['cf-pin'] = function () {
  var c = M.cfg();
  M.sheet({ title: c.pin ? 'Senha de bloqueio' : 'Criar senha de bloqueio', body: '<form data-f="pin-save">' + M.f.text('Novo PIN (4 dígitos)', 'pin', '', 'type="password" inputmode="numeric" maxlength="4" pattern="[0-9]{4}" autocomplete="new-password"') + M.f.text('Repita o PIN', 'pin2', '', 'type="password" inputmode="numeric" maxlength="4" autocomplete="new-password"') +
    '<p class="hint">O app pede o PIN ao abrir e trava por alguns minutos depois de 5 tentativas erradas. Atenção: o PIN protege a tela, mas quem tem o aparelho desbloqueado e conhecimento técnico ainda consegue ler os dados locais.</p><div class="btns mt">' + (c.pin ? '<button type="button" class="btn danger" data-a="pin-off">Desativar</button>' : '') + '<button class="btn pri">Salvar PIN</button></div></form>' });
};
M.forms['pin-save'] = function (f, d, s) { if (!/^\d{4}$/.test(d.pin)) return M.toast('Use exatamente 4 números', true); if (d.pin !== d.pin2) return M.toast('Os PINs não conferem', true); if (!M.canCrypt) return M.toast('Este navegador não suporta o PIN seguro', true); M.ls('mima-pinlock', null); M.pinHash(d.pin).then(function (h) { M.saveCfg({ pin: h }); sessionStorage.setItem('mima-unlocked', '1'); s.close(); M.toast('PIN ativado'); }); };
M.act['pin-off'] = function (el, e, s) { M.saveCfg({ pin: '' }); s.close(); M.toast('PIN desativado'); };
M.act['cf-pass'] = function () {
  M.sheet({ title: 'Trocar senha', body: '<form data-f="pw-save">' + M.f.text('Nova senha', 'p1', '', 'type="password" minlength="8" autocomplete="new-password"') + M.f.text('Repita a senha', 'p2', '', 'type="password" autocomplete="new-password"') + '<button class="btn pri block">Salvar</button></form>' });
};
M.forms['pw-save'] = function (f, d, s) { if ((d.p1 || '').length < 8) return M.toast('Mínimo de 8 caracteres', true); if (d.p1 !== d.p2) return M.toast('As senhas não conferem', true); db.changePassword(d.p1).then(function () { s.close(); M.toast('Senha alterada'); }, function (e) { M.toast(e.message, true); }); };

/* dados */
M.act['cf-sync'] = function () {
  if (!db.cloud) return M.sheet({ title: 'Modo local', body: '<p>Os dados ficam salvos <b>só neste aparelho</b>, no navegador. É rápido e funciona sem internet, mas:</p><ul><li>Se limpar os dados do navegador ou trocar de celular, perde tudo — faça <b>backup</b>.</li><li>A página de agendamento online só recebe pedidos de clientes no modo nuvem.</li><li>Mima e Lorena não compartilham a mesma agenda em aparelhos diferentes.</li></ul><p>Para ativar a nuvem (Supabase, gratuito), siga o passo a passo do README do projeto.</p><button class="btn pri block" data-a="cf-backup">' + IC.download + 'Fazer backup agora</button>' });
  M.sheet({ title: 'Sincronização', body: '<div class="card pad"><div class="kv"><span>Conectado como</span><b>' + esc((db.me() || {}).email || '') + '</b></div><div class="kv"><span>Internet</span><b>' + (db.sync.online ? 'Online' : 'Sem conexão') + '</b></div><div class="kv"><span>Aguardando envio</span><b>' + db.pending() + '</b></div>' + (db.sync.lastErr ? '<div class="kv"><span>Último erro</span><b class="bad-t small">' + esc(db.sync.lastErr) + '</b></div>' : '') + '</div><div class="btns mt"><button class="btn pri" data-a="sync-now">' + IC.repeat + 'Sincronizar agora</button></div>' });
};
M.act['sync-now'] = function (el, e, s) { db.flush().then(function () { return db.refresh(); }).then(function () { s.close(); M.toast('Sincronizado'); }, function () { M.toast('Sem conexão com o servidor', true); }); };
M.act['cf-backup'] = function () {
  M.closeSheets();
  var last = M.ls('mima-lastbackup');
  M.sheet({ title: 'Backup', body: '<p class="muted" style="margin-top:0">' + (last ? 'Último backup: ' + esc(M.dtime(last)) : 'Você ainda não fez backup.') + '</p>' +
    '<button class="btn pri block" data-a="bk-down">' + IC.download + 'Baixar backup completo</button>' +
    '<label class="btn line block mt" style="cursor:pointer">' + IC.upload + 'Restaurar de um arquivo<input type="file" accept=".json,application/json" data-c="bk-file" hidden></label>' +
    '<p class="hint">O arquivo inclui clientes (com anamnese), agenda, comandas, financeiro e configurações. Ele é <b>protegido por uma senha</b> que você escolhe na hora: sem ela ninguém consegue abrir — nem você, então anote. Guarde no Google Drive ou envie para você mesma no WhatsApp.</p>' +
    (db.cloud ? '' : '<hr class="sep"><button class="btn danger block" data-a="bk-wipe">' + IC.trash + 'Apagar todos os dados deste aparelho</button>') });
};
M.act['bk-down'] = function () {
  if (!M.canCrypt) return M.toast('Este navegador não consegue proteger o backup com senha. Use o Chrome ou o Safari atualizados.', true);
  M.askPassword({ title: 'Senha do backup', text: 'Escolha uma senha para proteger o arquivo. Ela será pedida para restaurar.', confirm: true, min: 6, ok: 'Baixar backup' }).then(function (pw) {
    if (!pw) return;
    M.toast('Protegendo o arquivo…');
    return M.encryptJSON(db.exportAll(), pw).then(function (env) {
      M.download('backup-mima-vasconcelos-' + M.today() + '.json', JSON.stringify(env), 'application/json');
      M.ls('mima-lastbackup', new Date().toISOString()); M.toast('Backup baixado');
    });
  }).catch(function (e) { M.toast('Não consegui gerar o backup: ' + e.message, true); });
};
M.changes['bk-file'] = function (el, e, s) {
  var file = el.files && el.files[0]; el.value = ''; if (!file) return;
  var rd = new FileReader();
  rd.onload = function () {
    var json; try { json = JSON.parse(rd.result); } catch (x) { return M.toast('Arquivo inválido', true); }
    if (!json || json.app !== 'mima-vasconcelos') return M.toast('Este arquivo não é um backup do app', true);
    var open = json.enc ? M.askPassword({ title: 'Senha do backup', text: 'Digite a senha usada quando este backup foi feito.', ok: 'Abrir backup' }).then(function (pw) { return pw ? M.decryptJSON(json, pw) : null; }) : Promise.resolve(json);
    open.then(function (data) {
      if (!data) return;
      var n = 0; Object.keys(data.data || {}).forEach(function (k) { n += (Array.isArray(data.data[k]) ? data.data[k] : []).length; });
      return M.confirm('Restaurar ' + n + ' registros do backup de ' + M.dtime(data.exportedAt) + '? Os dados atuais serão substituídos.', { ok: 'Restaurar', danger: true }).then(function (ok) {
        if (!ok) return; return db.importAll(data, 'replace').then(function () { M.closeSheets(); M.toast('Backup restaurado'); M.render(); });
      });
    }).catch(function (x) { M.toast(x.message, true); });
  };
  rd.readAsText(file);
};
M.act['bk-wipe'] = function () {
  M.confirm('Apagar TODOS os dados deste aparelho? Isso não pode ser desfeito. Faça um backup antes.', { ok: 'Apagar tudo', danger: true }).then(function (ok) { if (ok) db.wipeLocal().then(function () { sessionStorage.removeItem('mima-unlocked'); location.hash = ''; location.reload(); }); });
};
M.act['cf-demo'] = function () {
  M.confirm('Apagar os dados de exemplo (clientes, agendamentos, comandas, cobranças, despesas e produtos marcados como exemplo)? Suas configurações, serviços e profissionais continuam.', { ok: 'Apagar exemplos', danger: true }).then(function (ok) {
    if (!ok) return; var n = 0;
    ['client', 'appt', 'comanda', 'charge', 'expense', 'product', 'stockmove', 'clientpkg', 'payout', 'request'].forEach(function (k) { n += db.removeWhere(k, function (x) { return x.demo; }); });
    M.toast(n + ' registros de exemplo apagados'); M.go('agenda');
  });
};
M.act['cf-install'] = function () {
  if (M.installPrompt) { M.installPrompt.prompt(); M.installPrompt = null; return; }
  var ios = /iphone|ipad|ipod/i.test(navigator.userAgent);
  M.sheet({ title: 'Instalar o app', body: '<ol style="padding-left:20px;line-height:1.7">' + (ios ? '<li>Abra este endereço no <b>Safari</b>.</li><li>Toque em <b>Compartilhar</b> (quadrado com seta).</li><li>Escolha <b>Adicionar à Tela de Início</b>.</li>' : '<li>Abra no <b>Chrome</b>.</li><li>Toque no menu <b>⋮</b>.</li><li>Escolha <b>Instalar app</b> ou <b>Adicionar à tela inicial</b>.</li>') + '</ol><p class="hint">O ícone dourado “Mima” aparece junto dos seus apps e abre em tela cheia.</p>' });
};
M.act['cf-about'] = function () {
  M.sheet({ title: 'Sobre', body: '<div class="center" style="padding:10px 0 6px">' + M.logo() + '</div><div class="card pad mt"><div class="kv"><span>Versão</span><b>' + M.VERSION + '</b></div><div class="kv"><span>Modo</span><b>' + (db.cloud ? 'Nuvem (Supabase)' : 'Local (neste aparelho)') + '</b></div><div class="kv"><span>Clientes</span><b>' + db.list('client').length + '</b></div><div class="kv"><span>Agendamentos</span><b>' + db.list('appt').length + '</b></div><div class="kv"><span>Comandas</span><b>' + db.list('comanda').length + '</b></div></div><p class="hint center">Fontes: Montserrat e Mrs Saint Delafield (SIL Open Font License).</p>' });
};

/* ================= SUA PÁGINA & LINK ONLINE ================= */
function loadQr() {
  if (window.qrcode) return Promise.resolve();
  return new Promise(function (res, rej) { var s = document.createElement('script'); s.src = 'js/vendor/qrcode.js'; s.onload = res; s.onerror = rej; document.head.appendChild(s); });
}
M.route('pagina', {
  title: 'Sua Página & Link', admin: true,
  render: function () {
    var c = M.cfg(), o = c.online, link = M.publicLink(), mk = M.mkey(M.today());
    var on = db.list('request'), onM = on.filter(function (a) { return M.mkey(a.createdAt || M.today()) === mk; }), novos = M.newRequests().length;
    var greet = M.greetingText();
    var svcOn = M.services().filter(function (s) { return s.online !== false; }).length, proOn = M.pros().filter(function (p) { return p.online !== false; }).length;
    return (db.cloud ? '' : '<div class="banner gold"><span class="li-ic gold">' + IC.alert + '</span><span class="grow"><b>Modo local: só demonstração</b><small>Os pedidos feitos pelo link ficam neste aparelho. Ative a nuvem para receber das clientes.</small></span></div>') +
      '<div class="cl-hero"><div class="caps gold-c">Seu catálogo e pré-agendamento</div><div style="font-weight:600;margin:10px 0 4px;word-break:break-all;font-size:14px">' + esc(link) + '</div>' +
      '<div class="btns"><button class="btn sm pri" data-a="pg-copy">' + IC.copy + 'Copiar</button><button class="btn sm line" data-a="pg-share">' + IC.share + 'Compartilhar</button><a class="btn sm line" href="#agendar" target="_blank" rel="noopener">' + IC.eye + 'Ver como cliente</a></div></div>' +
      '<div class="kpis mt">' + M.kpi('Status', o.enabled ? '<span class="ok-t">No ar</span>' : '<span class="bad-t">Pausada</span>') + M.kpi('Pedidos no mês', onM.length, novos ? '<a href="#/pedidos">' + novos + ' novo(s)</a>' : on.length + ' no total') + '</div>' +
      M.sec('Mensagem automática do WhatsApp', 'saudação') + '<div class="card pad"><p class="small muted" style="margin:0 0 10px">Quando a cliente mandar “bom dia”, “boa tarde” ou qualquer mensagem, o WhatsApp Business responde sozinho com o link do catálogo e do pré-agendamento.</p>' +
      '<div class="wa-preview">' + esc(greet) + '</div>' +
      '<div class="btns mt"><button class="btn sm pri" data-a="pg-greet-copy">' + IC.copy + 'Copiar mensagem</button><a class="btn sm line" href="#/mensagens">' + IC.edit + 'Editar texto</a></div>' +
      '<ol class="steps-list"><li>Abra o <b>WhatsApp Business</b> › <b>Ferramentas comerciais</b>.</li><li>Toque em <b>Mensagem de saudação</b> e ative.</li><li>Apague o texto e <b>cole</b> a mensagem copiada.</li><li>Em <b>Destinatários</b>, escolha <b>Todos</b> (ou “Todos fora da lista de contatos”) e salve.</li><li>Opcional: repita em <b>Mensagem de ausência</b> para responder fora do horário.</li></ol>' +
      '<p class="hint">Dica: em <b>Ferramentas comerciais › Perfil</b>, coloque o link também no campo “Site” — ele aparece no perfil do salão.</p></div>' +
      M.sec('QR Code', 'para imprimir no balcão') + '<div class="card pad center"><div id="qr" style="display:inline-block;padding:10px;background:#fff;border-radius:12px"></div><div class="btns mt" style="justify-content:center"><button class="btn sm line" data-a="pg-qr">' + IC.download + 'Baixar QR Code</button></div></div>' +
      M.sec('Configurações da página') + '<form data-f="pg-save" class="card pad">' +
      M.f.toggle('Catálogo ativo (aceitando pré-agendamentos)', 'enabled', o.enabled) +
      M.f.toggle('Mostrar preços', 'showPrices', o.showPrices) +
      M.f.area('Apresentação', 'bio', o.bio, 'rows="3"') +
      M.f.text('Aviso no rodapé do catálogo', 'note', o.note || '', 'placeholder="Ex.: Valores a partir de, podendo ter alteração após avaliação."') +
      '<div class="f3">' + M.f.number('Antecedência mínima (h)', 'minAdvance', o.minAdvance, 'min="0" step="1"') + M.f.number('Agenda aberta (dias)', 'maxDays', o.maxDays, 'min="1" max="180" step="1"') + M.f.select('Horários a cada', 'step', [{ v: 15, l: '15 min' }, { v: 30, l: '30 min' }, { v: 60, l: '1 hora' }], o.step) + '</div>' +
      '<button class="btn pri block">Salvar</button></form>' +
      M.sec('O que aparece') + '<div class="list"><a class="li" href="#/servicos"><span class="li-ic">' + IC.sparkle + '</span><span class="li-b"><b>' + svcOn + ' serviço(s) no catálogo</b><small>Fotos, preços e comprimentos em Serviços & Pacotes</small></span>' + M.chev + '</a><a class="li" href="#/equipe"><span class="li-ic">' + IC.team + '</span><span class="li-b"><b>' + proOn + ' profissional(is) no link</b><small>Escolha em Profissionais</small></span>' + M.chev + '</a><a class="li" href="#/mensagens"><span class="li-ic">' + IC.chat + '</span><span class="li-b"><b>Mensagem com o link</b><small>Modelo pronto em Msgs Pré-definidas</small></span>' + M.chev + '</a></div>';
  },
  after: function () {
    var el = M.$('#qr'); if (!el) return;
    loadQr().then(function () { var q = window.qrcode(0, 'M'); q.addData(M.publicLink()); q.make(); el.innerHTML = q.createSvgTag({ cellSize: 5, margin: 2, scalable: true }); var sv = el.querySelector('svg'); if (sv) { sv.style.width = '190px'; sv.style.height = '190px'; } }).catch(function () { el.textContent = 'QR indisponível offline'; });
  }
});
M.act['pg-copy'] = function () { M.copy(M.publicLink()); };
M.greetingText = function () { var t = db.list('template').filter(function (x) { return x.key === 'saudacao'; })[0] || M.DEFAULT_TEMPLATES.filter(function (x) { return x.key === 'saudacao'; })[0]; return M.fill(t.text, {}); };
M.act['pg-greet-copy'] = function () { M.copy(M.greetingText()); };
M.act['pg-share'] = function () { var t = db.list('template').filter(function (x) { return x.key === 'link'; })[0]; M.share(M.cfg().salon.name, M.fill(t ? t.text : 'Agende pelo link: {link}'), M.publicLink()); };
M.act['pg-qr'] = function () {
  loadQr().then(function () {
    var q = window.qrcode(0, 'M'); q.addData(M.publicLink()); q.make();
    var n = q.getModuleCount(), cell = 14, m = 4, size = (n + m * 2) * cell, cv = document.createElement('canvas'); cv.width = size; cv.height = size + 120;
    var x = cv.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, cv.width, cv.height); x.fillStyle = '#3a2a26';
    for (var r = 0; r < n; r++) for (var c = 0; c < n; c++) if (q.isDark(r, c)) x.fillRect((c + m) * cell, (r + m) * cell, cell, cell);
    x.fillStyle = '#8c6833'; x.textAlign = 'center'; x.font = '600 30px Montserrat, sans-serif'; x.fillText('AGENDE SEU HORÁRIO', size / 2, size + 40); x.font = '22px Montserrat, sans-serif'; x.fillStyle = '#6b5550'; x.fillText(M.cfg().salon.name, size / 2, size + 80);
    cv.toBlob(function (b) { var u = URL.createObjectURL(b), a = document.createElement('a'); a.href = u; a.download = 'qrcode-agendamento.png'; a.click(); setTimeout(function () { URL.revokeObjectURL(u); }, 800); });
  });
};
M.forms['pg-save'] = function (f, d) {
  M.saveCfg({ online: Object.assign({}, M.cfg().online, { enabled: !!d.enabled, showPrices: !!d.showPrices, bio: d.bio, note: d.note || '', minAdvance: Math.max(0, d.minAdvance || 0), maxDays: Math.min(180, Math.max(1, d.maxDays || 60)), step: +d.step || 30 }) });
  M.toast('Página atualizada');
};

/* ================= AJUDA ================= */
var FAQ = [
  ['Como faço um agendamento?', 'Na Agenda, toque no horário vazio da coluna da profissional ou no botão <b>+</b>. Escolha a cliente (ou cadastre na hora), os serviços e confirme. O app oferece mandar a confirmação no WhatsApp.'],
  ['Como vejo a semana ou o mês inteiro?', 'Toque no ícone de calendário no topo da Agenda. Escolha <b>Semanal</b> ou <b>Mensal</b>, e <b>Visão Nomes</b> (nome das clientes) ou <b>Visão Contador</b> (quantidade por dia). Toque num dia para abrir.'],
  ['Como recebo o pagamento?', 'Abra o agendamento e toque em <b>Comanda</b>. Os serviços já entram. Adicione produtos se precisar, lance o pagamento (pode dividir em Pix e cartão) e toque em <b>Fechar comanda</b>. Se faltar valor, ele vira uma cobrança da cliente.'],
  ['Como funciona a comissão?', 'Cada profissional tem um percentual padrão (em Profissionais). Um serviço pode ter percentual próprio (em Serviços). A comissão é calculada quando a comanda é fechada e aparece em <b>Profissionais › Comissões</b>, onde você registra o pagamento.'],
  ['Como vendo um pacote?', 'Cadastre o pacote em <b>Serviços & Pacotes › Pacotes</b>. Na ficha da cliente, toque em <b>Pacotes › Vender pacote</b> e feche a comanda. Nas próximas visitas, a sessão é descontada automaticamente.'],
  ['Como mando lembretes?', 'No menu <b>⋮</b> da Agenda ou em <b>Msgs Pré-definidas</b>, abra <b>Lembretes de amanhã</b> e toque em Enviar em cada cliente. O WhatsApp abre com a mensagem pronta.'],
  ['Como funciona o pré-agendamento?', 'A cliente abre o catálogo pelo link (ou pela mensagem automática do WhatsApp), escolhe o serviço e o comprimento, a preferência de dia e horário e a forma de pagamento. O pedido aparece em <b>Pedidos de agendamento</b>; você conversa com ela pelo WhatsApp e toca em <b>Agendar</b> para marcar na agenda. Ela acompanha tudo na <b>Minha área</b>. Para receber pedidos de outras pessoas, o app precisa estar no modo nuvem.'],
  ['Onde ficam meus dados?', 'No modo local, ficam só neste aparelho: faça backup em Configurações. No modo nuvem, ficam no banco do salão (Supabase) e sincronizam entre os celulares.'],
  ['Como instalo no celular?', 'iPhone: Safari › Compartilhar › Adicionar à Tela de Início. Android: Chrome › ⋮ › Instalar app.']
];
M.route('ajuda', {
  title: 'Suporte / Ajuda',
  render: function () {
    return '<div class="cl-hero"><span class="script gold-t" style="font-size:54px">Ajuda</span><p class="muted" style="margin:6px 0 0">Tudo o que você precisa para usar o app no dia a dia.</p></div>' + M.sec('Perguntas frequentes') +
      FAQ.map(function (q) { return '<details class="faq"><summary>' + esc(q[0]) + '</summary><p>' + q[1] + '</p></details>'; }).join('') +
      M.sec('Atalhos') + '<div class="list"><button class="li" data-a="cf-install"><span class="li-ic">' + IC.download + '</span><span class="li-b"><b>Instalar o app</b><small>Ícone na tela inicial</small></span>' + M.chev + '</button><button class="li" data-a="cf-backup"><span class="li-ic gold">' + IC.box + '</span><span class="li-b"><b>Fazer backup</b><small>Cópia de segurança dos dados</small></span>' + M.chev + '</button></div>';
  }
});
})();
