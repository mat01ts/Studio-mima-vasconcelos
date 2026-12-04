/* =====================================================================
   Relatórios: Performance, Resumo Financeiro e Melhores Clientes
   ===================================================================== */
(function () {
'use strict';
var db = M.db, esc = M.esc, IC = M.IC;
function per(k) { var s = M.state[k] || (M.state[k] = { key: 'mes' }); return { st: s, p: M.period(s.key, s.from, s.to) }; }
function bindPeriod(name, stateKey) {
  M.act[name] = function (el) { var s = M.state[stateKey]; s.key = el.dataset.k; if (s.key === 'custom' && !s.from) { s.from = M.mkey(M.today()) + '-01'; s.to = M.today(); } M.render(); };
  M.changes[name + '-from'] = function (el) { M.state[stateKey].from = el.value; M.render(); };
  M.changes[name + '-to'] = function (el) { M.state[stateKey].to = el.value; M.render(); };
}
function closedIn(from, to) { return db.list('comanda').filter(function (c) { return c.status === 'fechada' && c.closedDate >= from && c.closedDate <= to; }); }
function bars(series, fmt) {
  var max = Math.max.apply(null, series.map(function (x) { return x.v; }).concat([1]));
  var every = series.length > 16 ? Math.ceil(series.length / 10) : 1;
  return '<div class="bars">' + series.map(function (x, i) { return '<div class="b' + (x.cur ? ' cur' : '') + '" title="' + esc(x.t + ': ' + fmt(x.v)) + '"><i style="height:' + Math.max(1.5, x.v / max * 100) + '%"></i><span>' + (i % every === 0 ? esc(x.l) : '&nbsp;') + '</span></div>'; }).join('') + '</div>';
}
function hbars(rows, fmt, gold) {
  var max = Math.max.apply(null, rows.map(function (r) { return r.v; }).concat([1]));
  return rows.map(function (r) { return '<div class="hbar' + (gold ? ' gold' : '') + '"><div class="row"><span class="grow ell">' + esc(r.l) + (r.s ? ' <small class="muted">' + esc(r.s) + '</small>' : '') + '</span><b>' + fmt(r.v) + '</b></div><div class="tr"><i style="width:' + (r.v / max * 100) + '%"></i></div></div>'; }).join('');
}
function series(from, to, valueOf) {
  var days = M.diffDays(from, to) + 1, out = [], td = M.today();
  if (days <= 45) { for (var d = from; d <= to; d = M.addDays(d, 1)) out.push({ l: String(M.pd(d).getDate()), t: M.dshort(d), v: valueOf(d, d), cur: d === td }); }
  else { var k = M.mkey(from); while (k <= M.mkey(to)) { var a = k + '-01', b = M.monthEnd(k); out.push({ l: M.MON[+k.slice(5) - 1], t: M.mlabel(k), v: valueOf(a < from ? from : a, b > to ? to : b), cur: k === M.mkey(td) }); k = M.mshift(k, 1); } }
  return out;
}

/* ================= PERFORMANCE ================= */
bindPeriod('pf-per', 'pfP');
M.route('performance', {
  title: 'Performance', admin: true,
  render: function () {
    var x = per('pfP'), p = x.p, from = p.from, to = p.to;
    var rec = M.receipts(from, to), fat = M.sum(rec, function (r) { return r.amount; });
    var cmds = closedIn(from, to), sold = M.sum(cmds, M.cmdTotal);
    var appts = db.list('appt').filter(function (a) { return a.type !== 'bloqueio' && a.date >= from && a.date <= to; });
    var done = appts.filter(function (a) { return a.status === 'concluido'; }), miss = appts.filter(function (a) { return a.status === 'faltou'; }), canc = appts.filter(function (a) { return a.status === 'cancelado'; });
    var online = appts.filter(function (a) { return a.source === 'online'; }).length;
    var newC = db.list('client').filter(function (c) { return c.createdAt && c.createdAt.slice(0, 10) >= from && c.createdAt.slice(0, 10) <= to; }).length;
    // ocupação: minutos agendados / minutos disponíveis (até hoje)
    var lim = to < M.today() ? to : M.today(), avail = 0, booked = 0;
    if (from <= lim) for (var d = from; d <= lim; d = M.addDays(d, 1)) M.pros().forEach(function (pr) { if (!M.isWorkday(pr.id, d)) return; var h = M.hoursFor(pr.id, d); avail += M.tmin(h[1]) - M.tmin(h[0]) - M.sum(M.proBreaks(pr), function (b) { return M.tmin(b.end) - M.tmin(b.start); }); });
    appts.forEach(function (a) { if (a.date <= lim && a.status !== 'cancelado' && a.status !== 'faltou') booked += M.tmin(a.end) - M.tmin(a.start); });
    var occ = avail ? Math.min(100, booked / avail * 100) : 0;
    var kpis = '<div class="kpis">' + M.kpi('Faturamento', M.brl(fat), cmds.length + ' comanda(s) · vendido ' + M.brl0(sold), 'hero') +
      M.kpi('Atendimentos', done.length, appts.length + ' agendado(s)') + M.kpi('Ticket médio', M.brl(cmds.length ? sold / cmds.length : 0)) +
      M.kpi('Ocupação', M.pct(occ), 'da agenda até hoje') + M.kpi('Novas clientes', newC, online + ' agend. online') +
      M.kpi('Faltas', miss.length, appts.length ? M.pct(miss.length / appts.length * 100) + ' dos agendamentos' : '') + M.kpi('Cancelados', canc.length) + '</div>';
    var chart = M.sec('Faturamento', p.label) + '<div class="card pad">' + bars(series(from, to, function (a, b) { return M.sum(rec.filter(function (r) { return r.date >= a && r.date <= b; }), function (r) { return r.amount; }); }), M.brl) + '</div>';
    // serviços mais vendidos
    var sv = {}, prd = {}, byPro = {}, types = { servico: 0, produto: 0, pacote: 0 };
    cmds.forEach(function (c) {
      var st = M.cmdSubtotal(c), ratio = st ? M.cmdTotal(c) / st : 1;
      (c.items || []).forEach(function (i) {
        var v = (i.qty || 1) * i.price * ratio; types[i.type] = (types[i.type] || 0) + v;
        var key = i.name, bag = i.type === 'produto' ? prd : sv;
        bag[key] = bag[key] || { v: 0, n: 0 }; bag[key].v += v; bag[key].n += (i.qty || 1);
        if (i.proId) { byPro[i.proId] = byPro[i.proId] || { v: 0, n: 0 }; byPro[i.proId].v += v; byPro[i.proId].n++; }
      });
    });
    var top = function (bag, n) { return Object.keys(bag).map(function (k) { return { l: k, s: bag[k].n + '×', v: bag[k].v }; }).sort(function (a, b) { return b.v - a.v; }).slice(0, n); };
    var sTop = top(sv, 8), pTop = top(prd, 5);
    var pros = Object.keys(byPro).map(function (id) { var pr = M.pro(id); return { l: pr ? pr.name : '—', s: byPro[id].n + ' itens', v: byPro[id].v }; }).sort(function (a, b) { return b.v - a.v; });
    var origin = {}; appts.forEach(function (a) { var k = a.source === 'online' ? 'Página online' : 'Agenda'; origin[k] = (origin[k] || 0) + 1; });
    return M.periodBar(x.st, 'pf-per') + '<p class="hint" style="margin:6px 2px 12px">' + esc(p.label) + '</p>' + kpis + chart +
      (sTop.length ? M.sec('Serviços que mais faturaram') + '<div class="card pad">' + hbars(sTop, M.brl0) + '</div>' : '') +
      (pros.length ? M.sec('Produção por profissional') + '<div class="card pad">' + hbars(pros, M.brl0, true) + '</div>' : '') +
      (pTop.length ? M.sec('Produtos mais vendidos') + '<div class="card pad">' + hbars(pTop, M.brl0) + '</div>' : '') +
      (sold ? M.sec('Vendas por tipo') + '<div class="card pad">' + hbars([{ l: 'Serviços', v: types.servico || 0 }, { l: 'Produtos', v: types.produto || 0 }, { l: 'Pacotes', v: types.pacote || 0 }].filter(function (r) { return r.v; }), M.brl0, true) + '</div>' : '') +
      (appts.length ? M.sec('Origem dos agendamentos') + '<div class="card pad">' + hbars(Object.keys(origin).map(function (k) { return { l: k, v: origin[k] }; }), function (v) { return v; }) + '</div>' : '') +
      (!fat && !appts.length ? M.empty('Sem dados', 'Ainda não há movimento em ' + esc(p.label.toLowerCase()) + '.') : '');
  }
});

/* ================= RESUMO FINANCEIRO ================= */
bindPeriod('fi-per', 'fiP');
function finData(from, to) {
  var rec = M.receipts(from, to), ent = M.sum(rec, function (r) { return r.amount; });
  var fees = M.sum(rec, function (r) { return r.amount * M.payFee(r.method) / 100; });
  var exps = db.list('expense').filter(function (x) { return x.paid && (x.paidAt || x.date) >= from && (x.paidAt || x.date) <= to; });
  var out = M.sum(exps, function (x) { return x.amount; });
  var pend = db.list('appt').filter(function (a) { return a.type !== 'bloqueio' && a.date >= from && a.date <= to && a.status !== 'cancelado' && a.status !== 'faltou' && a.status !== 'concluido' && !a.comandaId; });
  var forecast = M.sum(pend, M.apptValue);
  return { rec: rec, ent: ent, fees: fees, exps: exps, out: out, profit: ent - fees - out, pend: pend, forecast: forecast };
}
M.route('financeiro', {
  title: 'Resumo Financeiro', admin: true, tab: 'financeiro',
  actions: function () { return '<button class="ib" data-a="fi-csv" aria-label="Exportar extrato">' + IC.download + '</button>'; },
  render: function () {
    var x = per('fiP'), p = x.p, from = p.from, to = p.to, f = finData(from, to), td = M.today();
    var byM = {}; f.rec.forEach(function (r) { byM[r.method] = (byM[r.method] || 0) + r.amount; });
    var byC = {}; f.exps.forEach(function (e) { byC[e.category || 'Outros'] = (byC[e.category || 'Outros'] || 0) + e.amount; });
    var recv = db.list('charge').filter(function (c) { return c.status !== 'pago'; });
    var topay = db.list('expense').filter(function (e) { return !e.paid && e.date <= M.addDays(td, 30); });
    var comDue = M.sum(M.pros(true), function (pr) {
      var gen = M.sum(M.commissionLines('0000-01-01', '9999-12-31', pr.id), function (l) { return l.value; });
      var paid = M.sum(db.list('payout').filter(function (q) { return q.proId === pr.id; }), function (q) { return q.amount; });
      var vales = M.sum(db.list('expense').filter(function (q) { return q.proId === pr.id && !q.payoutId; }), function (q) { return q.amount; });
      return Math.max(0, gen - paid - vales);
    });
    var todayRec = M.sum(M.receipts(td, td), function (r) { return r.amount; });
    var kpis = '<div class="kpis">' + M.kpi('Lucro do período', '<span class="' + (f.profit < 0 ? 'bad-t' : '') + '">' + M.brl(f.profit) + '</span>', 'entradas − taxas − despesas pagas', 'hero') +
      M.kpi('Previsto (agendamentos)', M.brl(f.forecast), f.pend.length + ' atendimento(s) ainda não realizado(s)') +
      M.kpi('Entradas', M.brl(f.ent), f.rec.length + ' recebimento(s)') + M.kpi('Despesas pagas', M.brl(f.out), f.exps.length + ' lançamento(s)') +
      M.kpi('Taxas de cartão', M.brl(f.fees)) + M.kpi('Caixa de hoje', M.brl(todayRec)) + '</div>';
    var byDay = {}; f.pend.forEach(function (a) { byDay[a.date] = (byDay[a.date] || 0) + M.apptValue(a); });
    var fore = Object.keys(byDay).sort().slice(0, 14).map(function (d) { return { l: M.dshort(d) + (d === td ? ' · hoje' : ''), v: byDay[d] }; });
    var pend = M.sec('Pendências') + '<div class="list">' +
      '<a class="li" href="#/cobrancas"><span class="li-ic gold">' + IC.charge + '</span><span class="li-b"><b>A receber de clientes</b><small>' + recv.length + ' cobrança(s) em aberto</small></span><span class="li-r"><b>' + M.brl(M.sum(recv, function (c) { return c.amount; })) + '</b></span></a>' +
      '<a class="li" href="#/despesas"><span class="li-ic bad">' + IC.wallet + '</span><span class="li-b"><b>Contas a pagar</b><small>vencidas e próximos 30 dias</small></span><span class="li-r"><b>' + M.brl(M.sum(topay, function (e) { return e.amount; })) + '</b></span></a>' +
      '<a class="li" href="#/equipe" data-a="fi-com"><span class="li-ic">' + IC.team + '</span><span class="li-b"><b>Comissões a pagar</b><small>saldo acumulado da equipe</small></span><span class="li-r"><b>' + M.brl(comDue) + '</b></span></a></div>';
    var chart = M.sec('Entradas x despesas', p.label) + '<div class="card pad">' + bars(series(from, to, function (a, b) { return M.sum(f.rec.filter(function (r) { return r.date >= a && r.date <= b; }), function (r) { return r.amount; }); }), M.brl) + '<p class="hint center">Entradas por ' + (M.diffDays(from, to) > 45 ? 'mês' : 'dia') + '</p></div>';
    var methods = Object.keys(byM).map(function (k) { return { l: k, s: M.payFee(k) ? 'taxa ' + M.pct(M.payFee(k)) : '', v: byM[k] }; }).sort(function (a, b) { return b.v - a.v; });
    var cats = Object.keys(byC).map(function (k) { return { l: k, v: byC[k] }; }).sort(function (a, b) { return b.v - a.v; });
    var ext = f.rec.map(function (r) { return { d: r.date, l: r.label, s: r.method, v: r.amount }; }).concat(f.exps.map(function (e) { return { d: e.paidAt || e.date, l: e.description, s: e.category, v: -e.amount }; })).sort(function (a, b) { return a.d < b.d ? 1 : -1; });
    return M.periodBar(x.st, 'fi-per') + '<p class="hint" style="margin:6px 2px 12px">' + esc(p.label) + '</p>' + kpis + pend + chart +
      (fore.length ? M.sec('Previsão por agendamentos', 'próximos atendimentos ainda não realizados nem lançados em comanda') + '<div class="card pad">' + hbars(fore, M.brl0) + '</div>' : '') +
      (methods.length ? M.sec('Entradas por forma de pagamento') + '<div class="card pad">' + hbars(methods, M.brl) + '</div>' : '') +
      (cats.length ? M.sec('Despesas por categoria') + '<div class="card pad">' + hbars(cats, M.brl, true) + '</div>' : '') +
      M.sec('Extrato', ext.length + ' lançamento(s)') + (ext.length ? '<div class="list">' + ext.slice(0, 200).map(function (e) { return '<div class="li"><span class="li-ic ' + (e.v > 0 ? 'ok' : 'bad') + '">' + (e.v > 0 ? IC.plus : IC.minus) + '</span><span class="li-b"><b>' + esc(e.l) + '</b><small>' + M.dshort(e.d) + ' · ' + esc(e.s || '') + '</small></span><span class="li-r"><b class="' + (e.v > 0 ? 'ok-t' : '') + '">' + (e.v > 0 ? '+ ' : '− ') + M.brl(Math.abs(e.v)) + '</b></span></div>'; }).join('') + '</div>' : M.empty('Extrato', 'Nenhuma movimentação no período.'));
  }
});
M.act['fi-com'] = function () { M.state.eqTab = 'com'; M.go('equipe'); };
M.act['fi-csv'] = function () {
  var x = per('fiP'), f = finData(x.p.from, x.p.to);
  var rows = [['Data', 'Tipo', 'Descrição', 'Forma/Categoria', 'Valor']];
  f.rec.forEach(function (r) { rows.push([M.dfull(r.date), 'Entrada', r.label, r.method, M.mval(r.amount)]); });
  f.exps.forEach(function (e) { rows.push([M.dfull(e.paidAt || e.date), 'Saída', e.description, e.category, '-' + M.mval(e.amount)]); });
  rows.push([]); rows.push(['', '', 'Entradas', '', M.mval(f.ent)]); rows.push(['', '', 'Taxas', '', '-' + M.mval(f.fees)]); rows.push(['', '', 'Despesas', '', '-' + M.mval(f.out)]); rows.push(['', '', 'Lucro', '', M.mval(f.profit)]);
  M.download('financeiro-' + x.p.from + '-a-' + x.p.to + '.csv', '﻿' + rows.map(function (r) { return r.map(function (v) { v = String(v == null ? '' : v); return /[;"\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; }).join(';'); }).join('\n'), 'text/csv');
};

/* ================= MELHORES CLIENTES ================= */
bindPeriod('mc-per', 'mcP');
M.route('melhores', {
  title: 'Melhores Clientes', admin: true,
  render: function () {
    var x = per('mcP'); if (!M.state.mcSort) M.state.mcSort = 'valor';
    var p = x.p, cmds = closedIn(p.from, p.to), agg = {};
    cmds.forEach(function (c) { if (!c.clientId) return; var a = agg[c.clientId] || (agg[c.clientId] = { id: c.clientId, name: c.clientName, v: 0, n: 0, last: '' }); a.v += M.cmdTotal(c); a.n++; if (c.closedDate > a.last) a.last = c.closedDate; });
    db.list('appt').forEach(function (ap) { if (ap.status !== 'concluido' || !ap.clientId || ap.comandaId || ap.date < p.from || ap.date > p.to) return; var a = agg[ap.clientId] || (agg[ap.clientId] = { id: ap.clientId, name: ap.clientName, v: 0, n: 0, last: '' }); a.n++; if (ap.date > a.last) a.last = ap.date; });
    var list = Object.keys(agg).map(function (k) { var a = agg[k], c = M.client(k); if (c) a.name = c.name; return a; });
    list.sort(M.state.mcSort === 'visitas' ? function (a, b) { return b.n - a.n || b.v - a.v; } : function (a, b) { return b.v - a.v || b.n - a.n; });
    var tot = M.sum(list, function (a) { return a.v; }), top10 = M.sum(list.slice(0, 10), function (a) { return a.v; });
    var medal = ['#d4af37', '#b8b8c0', '#c58b5a'];
    var rows = list.slice(0, 50).map(function (a, i) {
      return '<a class="li" href="#/cliente/' + esc(a.id) + '"><span class="ava sm' + (i < 3 ? '' : ' gold') + '" style="' + (i < 3 ? 'background:' + medal[i] + ';color:#fff' : '') + '">' + (i < 3 ? IC.crown.replace('class="ic"', 'class="ic" style="width:16px;height:16px"') : (i + 1)) + '</span><span class="li-b"><b>' + esc(a.name) + '</b><small>' + a.n + (a.n === 1 ? ' visita' : ' visitas') + ' · ticket ' + M.brl0(a.n ? a.v / a.n : 0) + ' · última ' + M.dshort(a.last) + '</small></span><span class="li-r"><b>' + M.brl0(a.v) + '</b><small>' + (tot ? M.pct(a.v / tot * 100) : '') + '</small></span></a>';
    }).join('');
    return M.periodBar(x.st, 'mc-per') + '<p class="hint" style="margin:6px 2px 12px">' + esc(p.label) + '</p>' +
      '<div class="kpis">' + M.kpi('Clientes atendidas', list.length) + M.kpi('Top 10 representam', tot ? M.pct(top10 / tot * 100) : '—', 'do faturamento') + '</div>' +
      '<div class="seg full mt2"><button class="' + (M.state.mcSort === 'valor' ? 'on' : '') + '" data-a="mc-sort" data-v="valor">Por valor gasto</button><button class="' + (M.state.mcSort === 'visitas' ? 'on' : '') + '" data-a="mc-sort" data-v="visitas">Por visitas</button></div>' +
      '<div class="mt">' + (rows ? '<div class="list">' + rows + '</div>' : M.empty('Ranking', 'Feche comandas para ver o ranking das clientes.')) + '</div>';
  }
});
M.act['mc-sort'] = function (el) { M.state.mcSort = el.dataset.v; M.render(); };
})();
