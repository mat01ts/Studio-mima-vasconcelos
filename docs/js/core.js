/* =====================================================================
   Núcleo: utilidades, ícones, componentes de interface, rotas e menu.
   Todos os módulos usam o objeto global M.
   ===================================================================== */
(function () {
'use strict';
var M = window.M = {};
var db = M.db = window.MIMA_DB;

/* ---------------- utilidades ---------------- */
var WEEK = M.WEEK = ['domingo', 'segunda-feira', 'terça-feira', 'quarta-feira', 'quinta-feira', 'sexta-feira', 'sábado'];
var WK3 = M.WK3 = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
var MON = M.MON = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
var MONL = M.MONL = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];

var esc = M.esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
var pad = M.pad = function (n, w) { return String(n).padStart(w || 2, '0'); };
M.brl = function (n) { return Number(n || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }); };
M.brl0 = function (n) { n = Math.round(Number(n || 0)); return 'R$ ' + n.toLocaleString('pt-BR'); };
M.num = function (v) {
  if (typeof v === 'number') return isFinite(v) ? v : 0;
  var s = String(v == null ? '' : v).replace(/[^\d,.-]/g, '');
  if (!s) return 0;
  if (s.indexOf(',') >= 0) s = s.replace(/\./g, '').replace(',', '.');
  else if (/^\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, '');
  var n = parseFloat(s); return isFinite(n) ? Math.round(n * 100) / 100 : 0;
};
M.mval = function (n) { n = Number(n || 0); return n ? n.toFixed(2).replace('.', ',') : ''; };
M.pct = function (n) { return (Math.round(Number(n || 0) * 10) / 10).toLocaleString('pt-BR') + '%'; };
var ymd = M.ymd = function (d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); };
var pd = M.pd = function (s) { var p = String(s).split('-').map(Number); return new Date(p[0], (p[1] || 1) - 1, p[2] || 1); };
M.addDays = function (s, n) { var d = pd(s); d.setDate(d.getDate() + n); return ymd(d); };
M.addMonths = function (s, n) { var d = pd(s), day = d.getDate(); d.setDate(1); d.setMonth(d.getMonth() + n); var last = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate(); d.setDate(Math.min(day, last)); return ymd(d); };
M.diffDays = function (a, b) { return Math.round((pd(b) - pd(a)) / 864e5); };
M.today = function () { return ymd(new Date()); };
M.tmin = function (t) { var p = String(t || '0:0').split(':').map(Number); return (p[0] || 0) * 60 + (p[1] || 0); };
M.hhmm = function (m) { m = Math.max(0, Math.round(m)); return pad(Math.floor(m / 60) % 24) + ':' + pad(m % 60); };
M.nowMin = function () { var n = new Date(); return n.getHours() * 60 + n.getMinutes(); };
M.dur = function (m) { m = Number(m) || 0; if (m < 60) return m + ' min'; var h = Math.floor(m / 60), r = m % 60; return h + 'h' + (r ? pad(r) : ''); };
M.cap = function (s) { s = String(s || ''); return s.charAt(0).toUpperCase() + s.slice(1); };
M.dlong = function (s) { var d = pd(s); return WEEK[d.getDay()] + ', ' + d.getDate() + ' de ' + MONL[d.getMonth()]; };
M.dmed = function (s) { var d = pd(s); return WK3[d.getDay()] + ', ' + d.getDate() + ' ' + MON[d.getMonth()]; };
M.dshort = function (s) { if (!s) return ''; var d = pd(s); return pad(d.getDate()) + '/' + pad(d.getMonth() + 1); };
M.dfull = function (s) { if (!s) return ''; var d = pd(s); return pad(d.getDate()) + '/' + pad(d.getMonth() + 1) + '/' + d.getFullYear(); };
M.dtime = function (iso) { if (!iso) return ''; var d = new Date(iso); return M.dfull(ymd(d)) + ' ' + pad(d.getHours()) + ':' + pad(d.getMinutes()); };
M.mkey = function (s) { return String(s).slice(0, 7); };
M.mlabel = function (k) { return M.cap(MONL[+k.slice(5, 7) - 1]) + ' ' + k.slice(0, 4); };
M.mshift = function (k, n) { var d = new Date(+k.slice(0, 4), +k.slice(5, 7) - 1 + n, 1); return d.getFullYear() + '-' + pad(d.getMonth() + 1); };
M.monthEnd = function (k) { var d = new Date(+k.slice(0, 4), +k.slice(5, 7), 0); return ymd(d); };
M.weekStart = function (s) { return M.addDays(s, -pd(s).getDay()); };
M.ago = function (s) {
  if (!s) return '—'; var n = M.diffDays(s, M.today());
  if (n === 0) return 'hoje'; if (n === 1) return 'ontem'; if (n < 0) return 'em ' + (-n) + ' dias';
  if (n < 30) return 'há ' + n + ' dias'; if (n < 365) { var m = Math.round(n / 30); return 'há ' + m + (m === 1 ? ' mês' : ' meses'); }
  var y = Math.floor(n / 365); return 'há ' + y + (y === 1 ? ' ano' : ' anos');
};
M.dig = function (s) { return String(s || '').replace(/\D/g, ''); };
M.fphone = function (s) {
  var d = M.dig(s); if (d.length > 11 && d.indexOf('55') === 0) d = d.slice(2); d = d.slice(0, 11);
  if (d.length <= 2) return d.length ? '(' + d : ''; if (d.length <= 6) return '(' + d.slice(0, 2) + ') ' + d.slice(2);
  if (d.length <= 10) return '(' + d.slice(0, 2) + ') ' + d.slice(2, 6) + '-' + d.slice(6); return '(' + d.slice(0, 2) + ') ' + d.slice(2, 7) + '-' + d.slice(7);
};
M.wanum = function (s) { var d = M.dig(s); return d.length <= 11 ? '55' + d : d; };
M.first = function (n) { return String(n || '').trim().split(/\s+/)[0] || ''; };
M.initials = function (n) { var p = String(n || '').trim().split(/\s+/).filter(Boolean); return ((p[0] || '?')[0] + (p.length > 1 ? p[p.length - 1][0] : '')).toUpperCase(); };
M.norm = function (s) { return String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim(); };
M.match = function (q, parts) { q = M.norm(q); if (!q) return true; var hay = M.norm(parts.join(' ')), qd = M.dig(q); return q.split(/\s+/).every(function (w) { return hay.indexOf(w) >= 0; }) || (qd.length >= 3 && M.dig(parts.join(' ')).indexOf(qd) >= 0); };
M.sum = function (arr, fn) { return arr.reduce(function (a, x) { return a + (Number(fn ? fn(x) : x) || 0); }, 0); };
M.by = function (key, desc) { return function (a, b) { var x = typeof key === 'function' ? key(a) : a[key], y = typeof key === 'function' ? key(b) : b[key]; if (x < y) return desc ? 1 : -1; if (x > y) return desc ? -1 : 1; return 0; }; };
M.alpha = function (a, b) { return String(a.name || '').localeCompare(String(b.name || ''), 'pt-BR'); };
M.debounce = function (fn, ms) { var t; return function () { var a = arguments, s = this; clearTimeout(t); t = setTimeout(function () { fn.apply(s, a); }, ms); }; };
M.$ = function (sel, root) { return (root || document).querySelector(sel); };
M.$$ = function (sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); };
M.tap = function () { try { navigator.vibrate && navigator.vibrate(8); } catch (e) {} };
M.ls = function (k, v) { try { if (v === undefined) return localStorage.getItem(k); if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch (e) { return null; } };
M.state = {};
M.ui = function (k, v) { var o; try { o = JSON.parse(M.ls('mima-ui') || '{}'); } catch (e) { o = {}; } if (v === undefined) return o[k]; o[k] = v; M.ls('mima-ui', JSON.stringify(o)); return v; };

/* ---------------- feriados nacionais ---------------- */
var holCache = {};
function easter(y) { var a = y % 19, b = Math.floor(y / 100), c = y % 100, d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3), h = (19 * a + b - d - g + 15) % 30, i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451), mo = Math.floor((h + l - 7 * m + 114) / 31), dd = ((h + l - 7 * m + 114) % 31) + 1; return new Date(y, mo - 1, dd); }
M.holidays = function (y) {
  if (holCache[y]) return holCache[y];
  var e = ymd(easter(y)), o = {};
  [['01-01', 'Ano Novo'], ['04-21', 'Tiradentes'], ['05-01', 'Dia do Trabalho'], ['09-07', 'Independência'], ['10-12', 'N. Sra. Aparecida'], ['11-02', 'Finados'], ['11-15', 'Proclamação da República'], ['11-20', 'Consciência Negra'], ['12-24', 'Véspera de Natal'], ['12-25', 'Natal'], ['12-31', 'Véspera de Ano Novo']].forEach(function (h) { o[y + '-' + h[0]] = h[1]; });
  o[M.addDays(e, -48)] = 'Carnaval'; o[M.addDays(e, -47)] = 'Carnaval'; o[M.addDays(e, -2)] = 'Sexta-feira Santa'; o[e] = 'Páscoa'; o[M.addDays(e, 60)] = 'Corpus Christi';
  (M.cfg().extraHolidays || []).forEach(function (h) { if (h.date && h.date.slice(0, 4) === String(y)) o[h.date] = h.name; });
  return (holCache[y] = o);
};
M.holiday = function (ds) { return M.holidays(+ds.slice(0, 4))[ds] || ''; };
db.on(function (k) { if (k === 'settings' || k === '*') holCache = {}; });

/* ---------------- ícones ---------------- */
function ico(d) { return '<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + d + '</svg>'; }
var IC = M.IC = {
  menu: ico('<path d="M4 7h16M4 12h16M4 17h11"/>'),
  agenda: ico('<path d="M12 6.5C10 5 7 4.5 3.5 5v13c3.5-.5 6.5 0 8.5 1.5 2-1.5 5-2 8.5-1.5V5C17 4.5 14 5 12 6.5z"/><path d="M12 6.5v13"/>'),
  charge: ico('<path d="M6 3.5h12v17l-2.5-1.5-2 1.5-1.5-1.2-1.5 1.2-2-1.5L6 20.5z"/><path d="M9.5 8h5M9.5 11.5h5M9.5 15h3"/>'),
  comanda: ico('<rect x="5" y="4.5" width="14" height="16" rx="2.5"/><path d="M9 4.5V3.5h6v1M9 10h6M9 13.5h6M9 17h3.5"/>'),
  chat: ico('<path d="M4.5 6.5A2.5 2.5 0 0 1 7 4h10a2.5 2.5 0 0 1 2.5 2.5v7A2.5 2.5 0 0 1 17 16h-6l-4.5 3.5V16a2.5 2.5 0 0 1-2-2.5z"/><path d="M8.5 9h7M8.5 12h4.5"/>'),
  users: ico('<circle cx="9" cy="8.5" r="3.2"/><path d="M3.5 19c.6-3 2.8-4.8 5.5-4.8s4.9 1.8 5.5 4.8"/><circle cx="16.5" cy="9.5" r="2.6"/><path d="M16 14.3c2.4-.2 4.1 1.3 4.6 4"/>'),
  user: ico('<circle cx="12" cy="8" r="3.7"/><path d="M5 20c.8-3.6 3.6-5.6 7-5.6s6.2 2 7 5.6"/>'),
  sparkle: ico('<path d="M11 3.5l1.9 5.1 5.1 1.9-5.1 1.9L11 17.5l-1.9-5.1L4 10.5l5.1-1.9z"/><path d="M18.5 15l.8 2 2 .8-2 .8-.8 2-.8-2-2-.8 2-.8z"/>'),
  scissors: ico('<circle cx="6.5" cy="7" r="2.5"/><circle cx="6.5" cy="17" r="2.5"/><path d="M8.6 8.4 19.5 17.5M8.6 15.6 19.5 6.5"/>'),
  bag: ico('<path d="M5.5 8h13l-1 12.5h-11z"/><path d="M9 8V6.5a3 3 0 0 1 6 0V8"/>'),
  wallet: ico('<rect x="3.5" y="6.5" width="17" height="13" rx="2.5"/><path d="M16 13h2"/><path d="M5 6.5l10-3 1.2 3"/>'),
  team: ico('<circle cx="11" cy="8" r="3.5"/><path d="M4 20c.8-3.6 3.6-5.6 7-5.6s6.2 2 7 5.6"/><path d="M18.5 3.5l.6 1.5 1.4.5-1.4.6-.6 1.4-.6-1.4-1.4-.6 1.4-.5z"/>'),
  link: ico('<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1"/><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/>'),
  gauge: ico('<path d="M4.5 17.5a8 8 0 1 1 15 0"/><path d="M12 13.5l3.5-4"/><circle cx="12" cy="13.5" r="1.2"/>'),
  chart: ico('<path d="M4 20h16"/><path d="M7 16.5V11M11 16.5V6.5M15 16.5v-4M19 16.5V9"/>'),
  crown: ico('<path d="M4 8l4 4 4-6.5 4 6.5 4-4-1.5 10h-13z"/><path d="M5.5 20.5h13"/>'),
  gear: ico('<circle cx="12" cy="12" r="3"/><path d="M12 2.8v2.4M12 18.8v2.4M2.8 12h2.4M18.8 12h2.4M5.5 5.5l1.7 1.7M16.8 16.8l1.7 1.7M5.5 18.5l1.7-1.7M16.8 7.2l1.7-1.7"/>'),
  help: ico('<circle cx="12" cy="12" r="8.5"/><path d="M9.6 9.4a2.5 2.5 0 0 1 4.8.9c0 1.7-2.4 2.2-2.4 3.7"/><path d="M12 17h.01"/>'),
  out: ico('<path d="M10 4H6a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h4M14 16l4-4-4-4M18 12H9"/>'),
  cake: ico('<path d="M4.5 20.5h15v-6.5a2 2 0 0 0-2-2h-11a2 2 0 0 0-2 2z"/><path d="M4.5 15.5c1.5 1 3 1 4.5 0s3-1 4.5 0 3 1 4.5 0"/><path d="M12 12V9M8 12V9.5M16 12V9.5"/><path d="M12 6.5c-.8-.7-.8-1.8 0-3 .8 1.2.8 2.3 0 3z"/>'),
  search: ico('<circle cx="11" cy="11" r="6.5"/><path d="M20 20l-4.2-4.2"/>'),
  cal: ico('<rect x="3.5" y="5" width="17" height="15" rx="3"/><path d="M3.5 10h17M8 3v4M16 3v4"/>'),
  calchk: ico('<rect x="3.5" y="5" width="17" height="15" rx="3"/><path d="M3.5 10h17M8 3v4M16 3v4M9 15l2 2 4-4"/>'),
  plus: ico('<path d="M12 5v14M5 12h14"/>'),
  minus: ico('<path d="M5 12h14"/>'),
  back: ico('<path d="M15 5l-7 7 7 7"/>'),
  next: ico('<path d="M9 5l7 7-7 7"/>'),
  down: ico('<path d="M6 9l6 6 6-6"/>'),
  chk: ico('<path d="M5 12.5l4.5 4.5L19 7.5"/>'),
  x: ico('<path d="M6 6l12 12M18 6L6 18"/>'),
  edit: ico('<path d="M4 20h4L19 9a2.8 2.8 0 0 0-4-4L4 16z"/><path d="M13.5 6.5l4 4"/>'),
  trash: ico('<path d="M4.5 7h15M10 11v6M14 11v6M6 7l1 12.5a1.5 1.5 0 0 0 1.5 1.5h7a1.5 1.5 0 0 0 1.5-1.5L18 7M9 7V4.5h6V7"/>'),
  clock: ico('<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>'),
  phone: ico('<path d="M5 4.5h3.5l1.5 4-2 1.3a10 10 0 0 0 6.2 6.2l1.3-2 4 1.5V19a1.5 1.5 0 0 1-1.6 1.5A15.5 15.5 0 0 1 3.5 6.1 1.5 1.5 0 0 1 5 4.5z"/>'),
  copy: ico('<rect x="8" y="8" width="12" height="12" rx="2.5"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/>'),
  share: ico('<path d="M12 15V3.5M7.5 8 12 3.5 16.5 8"/><path d="M5 12.5v6A2 2 0 0 0 7 20.5h10a2 2 0 0 0 2-2v-6"/>'),
  download: ico('<path d="M12 3.5V15M7.5 10.5 12 15l4.5-4.5"/><path d="M5 17.5v1A2 2 0 0 0 7 20.5h10a2 2 0 0 0 2-2v-1"/>'),
  upload: ico('<path d="M12 15V3.5M7.5 8 12 3.5 16.5 8"/><path d="M5 17.5v1A2 2 0 0 0 7 20.5h10a2 2 0 0 0 2-2v-1"/>'),
  box: ico('<path d="M3.5 7.5 12 3.5l8.5 4v9L12 20.5l-8.5-4z"/><path d="M3.5 7.5 12 11.5l8.5-4M12 11.5v9"/>'),
  gift: ico('<rect x="3.5" y="8" width="17" height="4" rx="1"/><path d="M5 12v8.5h14V12M12 8v12.5"/><path d="M12 8c-1.5-3-5.5-3.5-5.5-1.2C6.5 8 9 8 12 8zm0 0c1.5-3 5.5-3.5 5.5-1.2C17.5 8 15 8 12 8z"/>'),
  alert: ico('<path d="M12 4 2.8 19.5h18.4z"/><path d="M12 10v4.5M12 17h.01"/>'),
  lock: ico('<rect x="5" y="10.5" width="14" height="9.5" rx="2.5"/><path d="M8 10.5V8a4 4 0 0 1 8 0v2.5"/>'),
  dots: ico('<circle cx="5.5" cy="12" r="1.2"/><circle cx="12" cy="12" r="1.2"/><circle cx="18.5" cy="12" r="1.2"/>'),
  star: ico('<path d="M12 3.8l2.5 5.2 5.7.7-4.2 3.9 1.1 5.6L12 16.4l-5.1 2.8L8 13.6 3.8 9.7l5.7-.7z"/>'),
  cash: ico('<rect x="3" y="6.5" width="18" height="11" rx="2"/><circle cx="12" cy="12" r="2.5"/><path d="M6.5 9.5v5M17.5 9.5v5"/>'),
  repeat: ico('<path d="M17 3.5 20 6.5l-3 3"/><path d="M4 11.5v-1a4 4 0 0 1 4-4h12M7 20.5l-3-3 3-3"/><path d="M20 12.5v1a4 4 0 0 1-4 4H4"/>'),
  note: ico('<path d="M6 3.5h8.5L19 8v12.5H6z"/><path d="M14 3.5V8h5M9 12.5h6M9 16h4"/>'),
  cloud: ico('<path d="M7 18.5a4.5 4.5 0 0 1-.6-9 6 6 0 0 1 11.4 1.7A3.7 3.7 0 0 1 17.5 18.5z"/>'),
  ban: ico('<circle cx="12" cy="12" r="8.5"/><path d="M6 6l12 12"/>'),
  eye: ico('<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="3"/>'),
  heart: ico('<path d="M12 20s-7.5-4.6-7.5-10.2A4.3 4.3 0 0 1 12 7a4.3 4.3 0 0 1 7.5 2.8C19.5 15.4 12 20 12 20z"/>'),
  print: ico('<path d="M7 9V3.5h10V9"/><rect x="3.5" y="9" width="17" height="8" rx="2"/><path d="M7 14h10v6.5H7z"/>'),
  pin: ico('<path d="M12 21s-6.5-6-6.5-11a6.5 6.5 0 0 1 13 0c0 5-6.5 11-6.5 11z"/><circle cx="12" cy="10" r="2.3"/>'),
  insta: ico('<rect x="3.5" y="3.5" width="17" height="17" rx="5"/><circle cx="12" cy="12" r="4"/><path d="M17 7h.01"/>'),
  signal: ico('<path d="M3.5 12h3l2.5-6 4 12 2.5-6h5"/>')
};
IC.wa = '<svg class="ic" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2zm0 18.2a8.2 8.2 0 0 1-4.2-1.2l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2zm4.5-6.1c-.2-.1-1.5-.7-1.7-.8-.2-.1-.4-.1-.6.1l-.8 1c-.1.2-.3.2-.5.1a6.7 6.7 0 0 1-3.3-2.9c-.3-.4.2-.4.7-1.3.1-.2 0-.3 0-.4l-.8-1.8c-.2-.5-.4-.4-.6-.4h-.5a1 1 0 0 0-.7.3 3 3 0 0 0-.9 2.2 5.1 5.1 0 0 0 1.1 2.7 11.6 11.6 0 0 0 4.4 3.9c1.6.7 2.3.8 3.1.6a2.7 2.7 0 0 0 1.8-1.2 2.2 2.2 0 0 0 .1-1.2c0-.1-.2-.2-.4-.3z"/></svg>';

/* ---------------- marca ---------------- */
M.logo = function (sm) {
  return '<div class="logo' + (sm ? ' sm' : '') + '" role="img" aria-label="Estúdio Mima Vasconcelos"><span class="l-top">ESTÚDIO</span><span class="l-mima gold-t">Mima</span><span class="l-rule"></span><span class="l-sub gold-t">VASCONCELOS</span></div>';
};
M.ava = function (name, color, cls) { return '<span class="ava' + (cls ? ' ' + cls : '') + '"' + (color ? ' style="background:' + esc(color) + '"' : '') + '>' + esc(M.initials(name)) + '</span>'; };
M.empty = function (word, text, btn) { return '<div class="empty"><span class="script gold-t">' + esc(word) + '</span><p>' + text + '</p>' + (btn || '') + '</div>'; };

/* ---------------- avisos ---------------- */
var toastT;
M.toast = function (t, bad) {
  var o = M.$('.toast'); if (o) o.remove();
  var d = document.createElement('div'); d.className = 'toast' + (bad ? ' bad' : ''); d.setAttribute('role', 'status');
  d.innerHTML = (bad ? IC.alert : IC.chk) + '<span></span>'; d.lastChild.textContent = t; document.body.appendChild(d);
  clearTimeout(toastT); toastT = setTimeout(function () { d.classList.add('out'); setTimeout(function () { d.remove(); }, 260); }, bad ? 4200 : 2600);
};

/* ---------------- folhas (bottom sheets) ---------------- */
var sheetStack = [];
M.sheet = function (o) {
  var host = M.$('#sheets'); if (!host) { host = document.createElement('div'); host.id = 'sheets'; host.className = 'sheets'; document.body.appendChild(host); }
  var w = document.createElement('div'); w.className = 'sh-wrap';
  w.innerHTML = '<div class="sh-bg" data-a="sh-close"></div><div class="sheet' + (o.cls ? ' ' + o.cls : '') + '" role="dialog" aria-modal="true"><div class="sh-h"><h3></h3><button class="ib" data-a="sh-close" aria-label="Fechar">' + IC.x + '</button></div><div class="sh-b"></div>' + (o.foot ? '<div class="sh-f"></div>' : '') + '</div>';
  var s = { el: w, opts: o, data: o.data || {} };
  s.set = function (body, foot, title, sub) {
    if (title !== undefined || o.title) w.querySelector('h3').innerHTML = esc(title !== undefined ? title : o.title) + ((sub !== undefined ? sub : o.sub) ? '<small>' + esc(sub !== undefined ? sub : o.sub) + '</small>' : '');
    if (body != null) w.querySelector('.sh-b').innerHTML = body;
    if (foot != null) { var f = w.querySelector('.sh-f'); if (!f) { f = document.createElement('div'); f.className = 'sh-f'; w.querySelector('.sheet').appendChild(f); } f.innerHTML = foot; }
    if (o.mount) o.mount(s);
  };
  s.close = function (v) {
    if (s.closed) return; s.closed = true; sheetStack = sheetStack.filter(function (x) { return x !== s; });
    w.classList.add('closing'); w.querySelector('.sheet').classList.add('closing');
    setTimeout(function () { w.remove(); }, 200);
    if (o.onClose) o.onClose(v);
    if (!sheetStack.length) document.body.style.overflow = '';
  };
  s.find = function (sel) { return w.querySelector(sel); };
  s.body = function () { return w.querySelector('.sh-b'); };
  host.appendChild(w); sheetStack.push(s); document.body.style.overflow = 'hidden';
  s.set(o.body || '', o.foot || null, o.title || '', o.sub || '');
  setTimeout(function () { var f = w.querySelector('[autofocus]'); if (f && window.innerWidth > 700) f.focus(); }, 300);
  return s;
};
M.sheetOf = function (el) { var w = el && el.closest && el.closest('.sh-wrap'); return w ? sheetStack.filter(function (s) { return s.el === w; })[0] : null; };
M.topSheet = function () { return sheetStack[sheetStack.length - 1] || null; };
M.closeSheets = function () { sheetStack.slice().forEach(function (s) { s.close(); }); };
M.confirm = function (text, o) {
  o = o || {};
  return new Promise(function (res) {
    var s = M.sheet({ title: o.title || 'Confirmar', body: '<p style="margin:4px 2px 8px;font-size:15px;color:var(--ink-2)">' + esc(text) + '</p>', foot: '<button class="btn line" data-a="sh-close">' + esc(o.no || 'Voltar') + '</button><button class="btn ' + (o.danger ? 'danger' : 'pri') + '" data-a="cf-ok">' + esc(o.ok || 'Confirmar') + '</button>', onClose: function (v) { res(v === true); } });
    s.data.confirm = true;
  });
};
M.menu = function (anchor, items) {
  return new Promise(function (res) {
    var old = M.$('.menu-pop'); if (old) old.remove();
    var m = document.createElement('div'); m.className = 'menu-pop'; m.setAttribute('role', 'menu');
    m.innerHTML = items.map(function (it, i) { return '<button role="menuitem" data-i="' + i + '" class="' + (it.on ? 'on' : '') + '">' + (it.dot ? '<i class="dot" style="background:' + esc(it.dot) + '"></i>' : it.icon ? IC[it.icon] : '') + esc(it.label) + '</button>'; }).join('');
    document.body.appendChild(m);
    var r = anchor.getBoundingClientRect(), w = m.offsetWidth, h = m.offsetHeight;
    var left = Math.min(Math.max(8, r.right - w), window.innerWidth - w - 8), top = r.bottom + 6; if (top + h > window.innerHeight - 8) top = Math.max(8, r.top - h - 6);
    m.style.left = left + 'px'; m.style.top = top + 'px';
    function done(v) { m.remove(); document.removeEventListener('click', away, true); res(v); }
    function away(e) { if (!m.contains(e.target)) { e.stopPropagation(); e.preventDefault(); done(null); } else { var b = e.target.closest('button'); if (b) { e.stopPropagation(); e.preventDefault(); done(items[+b.dataset.i].value); } } }
    setTimeout(function () { document.addEventListener('click', away, true); }, 0);
  });
};

/* ---------------- formulários ---------------- */
M.f = {
  field: function (label, control, hint, id) { return '<div class="field"' + (id ? ' id="' + id + '"' : '') + '>' + (label ? '<label>' + esc(label) + '</label>' : '') + control + (hint ? '<p class="hint">' + hint + '</p>' : '') + '</div>'; },
  input: function (name, val, attrs) { return '<input class="input" name="' + name + '" value="' + esc(val == null ? '' : val) + '" ' + (attrs || '') + '>'; },
  text: function (label, name, val, attrs, hint) { return M.f.field(label, M.f.input(name, val, attrs), hint); },
  area: function (label, name, val, attrs, hint) { return M.f.field(label, '<textarea class="input" name="' + name + '" ' + (attrs || '') + '>' + esc(val || '') + '</textarea>', hint); },
  money: function (label, name, val, attrs, hint) { return M.f.field(label, '<div class="money"><input class="input" name="' + name + '" data-t="money" inputmode="decimal" placeholder="0,00" value="' + esc(M.mval(val)) + '" ' + (attrs || '') + '></div>', hint); },
  number: function (label, name, val, attrs, hint) { return M.f.field(label, M.f.input(name, val, 'type="number" inputmode="decimal" data-t="num" ' + (attrs || '')), hint); },
  phone: function (label, name, val, attrs) { return M.f.field(label, M.f.input(name, M.fphone(val), 'type="tel" inputmode="tel" data-t="phone" data-mask="phone" placeholder="(00) 00000-0000" autocomplete="tel" ' + (attrs || ''))); },
  date: function (label, name, val, attrs) { return M.f.field(label, M.f.input(name, val, 'type="date" ' + (attrs || ''))); },
  time: function (label, name, val, attrs) { return M.f.field(label, M.f.input(name, val, 'type="time" step="300" ' + (attrs || ''))); },
  select: function (label, name, opts, val, attrs, hint) {
    return M.f.field(label, '<select class="input" name="' + name + '" ' + (attrs || '') + '>' + opts.map(function (o) { if (typeof o !== 'object') o = { v: o, l: o }; return '<option value="' + esc(o.v) + '"' + (String(o.v) === String(val == null ? '' : val) ? ' selected' : '') + '>' + esc(o.l) + '</option>'; }).join('') + '</select>', hint);
  },
  toggle: function (label, name, on, sub) { return '<label class="sw"><span class="t">' + esc(label) + (sub ? '<small>' + sub + '</small>' : '') + '</span><input type="checkbox" name="' + name + '" data-t="bool"' + (on ? ' checked' : '') + '><span class="tg"></span></label>'; },
  check: function (label, name, on) { return '<label class="ck"><input type="checkbox" name="' + name + '" data-t="bool"' + (on ? ' checked' : '') + '><span>' + esc(label) + '</span></label>'; },
  pick: function (name, opts, vals, multi) {
    vals = [].concat(vals == null ? [] : vals).map(String);
    return '<div class="pick">' + opts.map(function (o) { if (typeof o !== 'object') o = { v: o, l: o }; return '<label><input type="' + (multi ? 'checkbox' : 'radio') + '" name="' + name + '" value="' + esc(o.v) + '"' + (multi ? ' data-t="multi"' : '') + (vals.indexOf(String(o.v)) >= 0 ? ' checked' : '') + '><span>' + (o.dot ? '<i class="dot" style="width:9px;height:9px;border-radius:50%;background:' + esc(o.dot) + '"></i>' : '') + esc(o.l) + (o.s ? ' <small>' + esc(o.s) + '</small>' : '') + '</span></label>'; }).join('') + '</div>';
  },
  colors: function (name, val) { return '<div class="colors">' + M.PRO_COLORS.map(function (c) { return '<label><input type="radio" name="' + name + '" value="' + c + '"' + (c === val ? ' checked' : '') + '><span style="background:' + c + '"></span></label>'; }).join('') + '</div>'; }
};
M.read = function (form) {
  var o = {};
  M.$$('[name]', form).forEach(function (el) {
    var n = el.name, t = el.dataset.t;
    if (el.type === 'checkbox' && t === 'multi') { if (!o[n]) o[n] = []; if (el.checked) o[n].push(el.value); return; }
    if (el.type === 'checkbox') { o[n] = el.checked; return; }
    if (el.type === 'radio') { if (el.checked) o[n] = el.value; else if (!(n in o)) o[n] = null; return; }
    var v = el.value;
    if (t === 'money' || t === 'num') v = M.num(v);
    else if (t === 'phone') v = M.dig(v);
    else if (typeof v === 'string') v = v.trim();
    o[n] = v;
  });
  return o;
};

/* ---------------- configurações e padrões ---------------- */
M.PRO_COLORS = ['#d39482', '#b8915a', '#c27b8c', '#8fa79f', '#9d8cb5', '#d1a06e', '#7f9fbf', '#b2636b'];
M.DEFAULT_ANAMNESE = [
  { id: 'q1', label: 'Possui alguma alergia (produtos, cosméticos, medicamentos)?', type: 'yesnotext' },
  { id: 'q2', label: 'Está gestante ou amamentando?', type: 'yesno' },
  { id: 'q3', label: 'Faz uso de medicamento contínuo?', type: 'yesnotext' },
  { id: 'q4', label: 'Possui alguma condição de saúde (hipertensão, diabetes, tireoide…)?', type: 'yesnotext' },
  { id: 'q5', label: 'Tem sensibilidade, feridas ou descamação no couro cabeludo?', type: 'yesnotext' },
  { id: 'q6', label: 'Já fez química nos cabelos? Qual e quando? (progressiva, aminoplastia, relaxamento…)', type: 'text' },
  { id: 'q7', label: 'Usa coloração ou descoloração? Desde quando?', type: 'text' },
  { id: 'q8', label: 'Tipo de cabelo', type: 'options', options: ['Liso', 'Ondulado', 'Cacheado', 'Crespo'] },
  { id: 'q9', label: 'Condição dos fios', type: 'multi', options: ['Saudável', 'Ressecado', 'Oleoso', 'Quebradiço', 'Poroso', 'Com frizz', 'Queda'] },
  { id: 'q10', label: 'Já teve reação a algum procedimento estético?', type: 'yesnotext' },
  { id: 'q11', label: 'Autoriza o uso de fotos (antes e depois) nas redes sociais?', type: 'yesno' },
  { id: 'q12', label: 'Observações', type: 'text' }
];
M.DEFAULT_TERMO = 'Declaro que as informações acima são verdadeiras e que fui orientada sobre o procedimento, seus cuidados e possíveis reações. Autorizo a realização do atendimento.';
M.DEFAULT_SETTINGS = {
  id: 'main',
  salon: { name: 'Estúdio Mima Vasconcelos', whats: '11986278131', phone: '', address: 'Rua Refinaria Mataripe, 499 B · sala 8 · Vila Antonieta', instagram: '', city: 'São Paulo - SP' },
  hours: { 0: null, 1: ['09:00', '19:00'], 2: ['09:00', '19:00'], 3: ['09:00', '19:00'], 4: ['09:00', '19:00'], 5: ['09:00', '19:00'], 6: ['08:00', '17:00'] },
  step: 30,
  payments: [{ name: 'Pix', fee: 0 }, { name: 'Dinheiro', fee: 0 }, { name: 'Cartão de débito', fee: 1.5 }, { name: 'Cartão de crédito', fee: 3.5 }],
  closedDays: [], extraHolidays: [],
  online: { enabled: true, mode: 'pedido', bio: 'Alisamentos, tratamentos, coloração e corte com produtos Brasoul. Escolha o serviço, sua preferência de dia e horário e a forma de pagamento — a Mima confirma com você pelo WhatsApp.', minAdvance: 2, maxDays: 60, step: 30, autoConfirm: false, showPrices: true, note: 'Valores a partir de, podendo ter alteração após avaliação.' },
  anamnese: M.DEFAULT_ANAMNESE, termo: M.DEFAULT_TERMO,
  serviceCats: ['Alisamentos', 'Tratamentos', 'Coloração', 'Cortes', 'Outros'],
  expenseCats: ['Aluguel', 'Água', 'Energia', 'Internet/Telefone', 'Produtos/Fornecedores', 'Comissões', 'Salários/Vales', 'Marketing', 'Impostos/Taxas', 'Manutenção', 'Equipamentos', 'Outros'],
  productCats: ['Revenda', 'Uso profissional'],
  pin: '', showCancelled: false
};
M.cfg = function () {
  var s = db.get('settings', 'main');
  if (!s) return M.DEFAULT_SETTINGS;
  if (!s._merged) { var d = M.DEFAULT_SETTINGS; Object.keys(d).forEach(function (k) { if (s[k] === undefined) s[k] = JSON.parse(JSON.stringify(d[k])); }); s.online = Object.assign({}, d.online, s.online); s.salon = Object.assign({}, d.salon, s.salon); Object.defineProperty(s, '_merged', { value: true, enumerable: false }); }
  return s;
};
M.saveCfg = function (patch) { var s = Object.assign({}, M.cfg(), patch); return db.save('settings', s); };

/* ---------------- domínio: consultas comuns ---------------- */
M.pros = function (all) { return db.list('pro').filter(function (p) { return all || p.active !== false; }).slice().sort(M.by(function (p) { return (p.sort || 0) + '|' + p.name; })); };
M.pro = function (id) { return db.get('pro', id); };
M.proColor = function (id) { var p = M.pro(id); return (p && p.color) || '#d39482'; };
M.client = function (id) { return db.get('client', id); };
M.svc = function (id) { return db.get('service', id); };
M.services = function (all) { return db.list('service').filter(function (s) { return all || s.active !== false; }).slice().sort(M.by(function (s) { return (s.cat || '') + '|' + M.pad(s.sort || 0, 4) + '|' + s.name; })); };
/* variações de preço (ex.: comprimento do cabelo) */
M.svcVariants = function (s) { return ((s && s.variants) || []).filter(function (v) { return v && v.name; }); };
M.svcMin = function (s) { var vs = M.svcVariants(s); return vs.length ? Math.min.apply(null, vs.map(function (v) { return +v.price || 0; })) : (+s.price || 0); };
M.svcOpts = function (list) {
  var out = [];
  list.forEach(function (s) {
    var vs = M.svcVariants(s);
    if (!vs.length) out.push({ v: s.id, l: s.name, s: M.dur(s.dur), serviceId: s.id, name: s.name, price: +s.price || 0, dur: s.dur });
    else vs.forEach(function (x) { out.push({ v: s.id + '::' + x.name, l: s.name + ' · ' + x.name, s: M.brl0(x.price), serviceId: s.id, variant: x.name, name: s.name + ' (' + x.name + ')', price: +x.price || 0, dur: +x.dur || s.dur }); });
  });
  return out;
};
M.svcPick = function (val) {
  var p = String(val || '').split('::'), s = M.svc(p[0]); if (!s) return null;
  if (p[1]) { var x = M.svcVariants(s).filter(function (v) { return v.name === p[1]; })[0]; if (x) return { serviceId: s.id, variant: x.name, name: s.name + ' (' + x.name + ')', price: +x.price || 0, dur: +x.dur || s.dur }; }
  var vs = M.svcVariants(s); if (vs.length && !p[1]) { var v0 = vs[0]; return { serviceId: s.id, variant: v0.name, name: s.name + ' (' + v0.name + ')', price: +v0.price || 0, dur: +v0.dur || s.dur }; }
  return { serviceId: s.id, name: s.name, price: +s.price || 0, dur: s.dur };
};
M.itemVal = function (i) { return (i.serviceId || '') + (i.variant ? '::' + i.variant : ''); };
M.paymentNames = function () { return (M.cfg().payments || []).map(function (p) { return p.name; }); };
M.payFee = function (name) { var p = (M.cfg().payments || []).filter(function (x) { return x.name === name; })[0]; return p ? Number(p.fee || 0) : 0; };
M.ST = { agendado: 'Agendado', confirmado: 'Confirmado', concluido: 'Concluído', faltou: 'Faltou', cancelado: 'Cancelado' };
M.STPILL = { agendado: '', confirmado: 'ok', concluido: 'gold', faltou: 'bad', cancelado: 'grey' };
M.apptTitle = function (a) { return a.type === 'bloqueio' ? (a.title || 'Bloqueio') : (a.clientName || 'Cliente'); };
M.apptSvcs = function (a) { return (a.items || []).map(function (i) { return i.name; }).join(' + '); };
M.apptPrice = function (a) { return M.sum(a.items || [], function (i) { return i.price; }); };
M.apptValue = M.apptPrice;
M.isWorkday = function (proId, ds) {
  var c = M.cfg(); if ((c.closedDays || []).some(function (x) { return x.date === ds; })) return false;
  var p = M.pro(proId); if (p && (p.off || []).indexOf(ds) >= 0) return false;
  return !!M.hoursFor(proId, ds);
};
M.hoursFor = function (proId, ds) {
  var c = M.cfg(), p = M.pro(proId), dow = pd(ds).getDay();
  var h = p && p.hours && p.hours[dow] !== undefined ? p.hours[dow] : c.hours[dow];
  return h && h[0] && h[1] ? h : null;
};
M.closedName = function (ds) { var x = (M.cfg().closedDays || []).filter(function (c) { return c.date === ds; })[0]; return x ? (x.name || 'Fechado') : ''; };
/* intervalos de atendimento (ex.: almoço, pausa) de uma profissional. aceita vários por dia. */
M.proBreaks = function (p) {
  if (!p) return [];
  if (p.breaks && p.breaks.length) return p.breaks.filter(function (b) { return b && b.start && b.end && b.start < b.end; });
  if (p.breakStart && p.breakEnd) return [{ start: p.breakStart, end: p.breakEnd }];
  return [];
};

/* comandas: totais */
M.cmdSubtotal = function (c) { return M.sum(c.items || [], function (i) { return (i.qty || 1) * (i.price || 0); }); };
M.cmdDiscount = function (c) { var st = M.cmdSubtotal(c); return Math.min(st, c.discountType === 'pct' ? st * (c.discount || 0) / 100 : (c.discount || 0)); };
M.cmdTotal = function (c) { return Math.max(0, Math.round((M.cmdSubtotal(c) - M.cmdDiscount(c)) * 100) / 100); };
M.cmdPaid = function (c) { return M.sum(c.payments || [], function (p) { return p.amount; }); };

/* entradas de dinheiro (regime de caixa) */
M.receipts = function (from, to) {
  var out = [];
  db.list('comanda').forEach(function (c) {
    if (c.status !== 'fechada') return; var d = c.closedDate || (c.closedAt || '').slice(0, 10); if (d < from || d > to) return;
    (c.payments || []).forEach(function (p) { if (p.amount > 0) out.push({ date: d, amount: p.amount, method: p.method, src: 'comanda', ref: c.id, clientId: c.clientId, label: 'Comanda #' + (c.number || '') + (c.clientName ? ' · ' + c.clientName : '') }); });
  });
  db.list('charge').forEach(function (ch) {
    if (ch.status !== 'pago' || !ch.paidAt) return; var d = ch.paidAt.slice(0, 10); if (d < from || d > to) return;
    out.push({ date: d, amount: ch.paidAmount != null ? ch.paidAmount : ch.amount, method: ch.method || 'Pix', src: 'cobranca', ref: ch.id, clientId: ch.clientId, label: 'Cobrança · ' + (ch.clientName || ch.description || '') });
  });
  return out.sort(M.by('date'));
};
/* comissões geradas por comandas fechadas */
M.commissionLines = function (from, to, proId) {
  var out = [];
  db.list('comanda').forEach(function (c) {
    if (c.status !== 'fechada') return; var d = c.closedDate || (c.closedAt || '').slice(0, 10); if (d < from || d > to) return;
    var st = M.cmdSubtotal(c), ratio = st > 0 ? M.cmdTotal(c) / st : 1;
    (c.items || []).forEach(function (i) {
      if (!i.proId || (proId && i.proId !== proId)) return;
      var base = (i.qty || 1) * (i.price || 0) * ratio, pc = Number(i.commission || 0);
      if (!base || !pc) return;
      out.push({ date: d, proId: i.proId, name: i.name, client: c.clientName || '', base: base, pct: pc, value: Math.round(base * pc) / 100, comandaId: c.id, number: c.number });
    });
  });
  return out.sort(M.by('date'));
};
M.clientStats = function (id) {
  var cs = db.list('comanda').filter(function (c) { return c.clientId === id && c.status === 'fechada'; });
  var ap = db.list('appt').filter(function (a) { return a.clientId === id && a.type !== 'bloqueio'; });
  var done = ap.filter(function (a) { return a.status === 'concluido'; });
  var dates = cs.map(function (c) { return c.closedDate || ''; }).concat(done.map(function (a) { return a.date; })).filter(Boolean).sort();
  var spent = M.sum(cs, M.cmdTotal);
  var visits = Math.max(cs.length, done.length);
  var future = ap.filter(function (a) { return a.date >= M.today() && (a.status === 'agendado' || a.status === 'confirmado'); }).sort(M.by(function (a) { return a.date + a.start; }));
  var debt = M.sum(db.list('charge').filter(function (c) { return c.clientId === id && c.status !== 'pago'; }), function (c) { return c.amount; });
  return { spent: spent, visits: visits, ticket: visits ? spent / visits : 0, last: dates[dates.length - 1] || '', first: dates[0] || '', noShow: ap.filter(function (a) { return a.status === 'faltou'; }).length, next: future[0] || null, debt: debt, appts: ap };
};
M.period = function (key, from, to) {
  var t = M.today(), k = M.mkey(t);
  switch (key) {
    case 'hoje': return { from: t, to: t, label: 'Hoje' };
    case '7d': return { from: M.addDays(t, -6), to: t, label: 'Últimos 7 dias' };
    case '30d': return { from: M.addDays(t, -29), to: t, label: 'Últimos 30 dias' };
    case 'mes_ant': var pk = M.mshift(k, -1); return { from: pk + '-01', to: M.monthEnd(pk), label: M.mlabel(pk) };
    case 'ano': return { from: t.slice(0, 4) + '-01-01', to: t.slice(0, 4) + '-12-31', label: 'Ano de ' + t.slice(0, 4) };
    case 'custom': return { from: from || t, to: to || t, label: M.dfull(from || t) + ' a ' + M.dfull(to || t) };
    default: return { from: k + '-01', to: M.monthEnd(k), label: M.mlabel(k) };
  }
};
M.periodBar = function (st, act) {
  var keys = [['mes', 'Este mês'], ['mes_ant', 'Mês passado'], ['7d', '7 dias'], ['30d', '30 dias'], ['ano', 'Ano'], ['custom', 'Período']];
  return '<div class="chips">' + keys.map(function (k) { return '<button class="chip' + (st.key === k[0] ? ' on' : '') + '" data-a="' + act + '" data-k="' + k[0] + '">' + k[1] + '</button>'; }).join('') + '</div>' +
    (st.key === 'custom' ? '<div class="f2 mt"><input class="input" type="date" data-c="' + act + '-from" value="' + esc(st.from || M.today()) + '"><input class="input" type="date" data-c="' + act + '-to" value="' + esc(st.to || M.today()) + '"></div>' : '');
};

/* ---------------- mensagens (WhatsApp) ---------------- */
M.publicLink = function () { var u = location.origin + location.pathname; return u.replace(/index\.html$/, '') + '#agendar'; };
M.fill = function (text, ctx) {
  ctx = ctx || {}; var c = M.cfg();
  var vars = { salao: c.salon.name || 'Estúdio Mima Vasconcelos', link: M.publicLink(), endereco: c.salon.address || '' };
  Object.keys(ctx).forEach(function (k) { vars[k] = ctx[k]; });
  return String(text || '').replace(/\{(\w+)\}/g, function (m, k) { return vars[k] != null ? vars[k] : ''; });
};
M.ctxAppt = function (a) {
  var p = M.pro(a.proId);
  return { cliente: a.clientName || '', primeiro_nome: M.first(a.clientName), data: M.dlong(a.date), hora: a.start, servicos: M.apptSvcs(a), profissional: p ? M.first(p.name) : '', valor: M.brl(M.apptValue(a)) };
};
M.waUrl = function (phone, text) { var n = M.dig(phone); return 'https://wa.me/' + (n ? M.wanum(n) : '') + '?text=' + encodeURIComponent(text || ''); };
M.openWa = function (phone, text) { window.open(M.waUrl(phone, text), '_blank', 'noopener'); };
M.copy = function (text) {
  var done = function () { M.toast('Copiado'); };
  if (navigator.clipboard && window.isSecureContext) return navigator.clipboard.writeText(text).then(done, fallback);
  fallback();
  function fallback() { var t = document.createElement('textarea'); t.value = text; t.style.position = 'fixed'; t.style.opacity = '0'; document.body.appendChild(t); t.select(); try { document.execCommand('copy'); done(); } catch (e) { M.toast('Não consegui copiar', true); } t.remove(); }
};
M.share = function (title, text, url) {
  if (navigator.share) return navigator.share({ title: title, text: text, url: url }).catch(function () {});
  M.copy(url || text);
};
M.download = function (name, content, type) {
  var b = new Blob([content], { type: type || 'application/octet-stream' }), u = URL.createObjectURL(b), a = document.createElement('a');
  a.href = u; a.download = name; document.body.appendChild(a); a.click(); setTimeout(function () { URL.revokeObjectURL(u); a.remove(); }, 500);
};
/* ---------------- criptografia (PIN e backup) ---------------- */
var subtle = window.crypto && crypto.subtle, enc = window.TextEncoder ? new TextEncoder() : null;
function b64(buf) { var s = '', a = new Uint8Array(buf); for (var i = 0; i < a.length; i++) s += String.fromCharCode(a[i]); return btoa(s); }
function unb64(t) { var s = atob(t), a = new Uint8Array(s.length); for (var i = 0; i < s.length; i++) a[i] = s.charCodeAt(i); return a; }
function rand(n) { var a = new Uint8Array(n); crypto.getRandomValues(a); return a; }
M.canCrypt = !!(subtle && enc);
function pbkdf2(pw, salt, iter, usage) {
  return subtle.importKey('raw', enc.encode(pw), 'PBKDF2', false, ['deriveBits', 'deriveKey']).then(function (k) {
    var alg = { name: 'PBKDF2', salt: salt, iterations: iter, hash: 'SHA-256' };
    return usage ? subtle.deriveKey(alg, k, { name: 'AES-GCM', length: 256 }, false, usage) : subtle.deriveBits(alg, k, 256);
  });
}
var PIN_ITER = 210000, BK_ITER = 250000;
// "p2$sal$hash": PBKDF2 com sal aleatório por aparelho
M.pinHash = function (pin) {
  var salt = rand(16);
  return pbkdf2('mima|' + pin, salt, PIN_ITER).then(function (bits) { return 'p2$' + b64(salt) + '$' + b64(bits); });
};
M.pinCheck = function (pin, stored) {
  stored = stored || '';
  if (stored.indexOf('p2$') === 0) {
    var parts = stored.split('$');
    return pbkdf2('mima|' + pin, unb64(parts[1]), PIN_ITER).then(function (bits) { return b64(bits) === parts[2]; });
  }
  // PIN antigo (SHA-256 simples): confere e já converte para o formato novo
  return subtle.digest('SHA-256', enc.encode('mima|' + pin)).then(function (b) {
    var hex = Array.prototype.map.call(new Uint8Array(b), function (x) { return x.toString(16).padStart(2, '0'); }).join('');
    if (hex !== stored) return false;
    return M.pinHash(pin).then(function (h) { M.saveCfg({ pin: h }); return true; });
  });
};
M.encryptJSON = function (obj, pw) {
  var salt = rand(16), iv = rand(12);
  return pbkdf2(pw, salt, BK_ITER, ['encrypt']).then(function (key) { return subtle.encrypt({ name: 'AES-GCM', iv: iv }, key, enc.encode(JSON.stringify(obj))); })
    .then(function (ct) { return { app: 'mima-vasconcelos', enc: 'AES-GCM/PBKDF2-SHA256', iter: BK_ITER, salt: b64(salt), iv: b64(iv), ct: b64(ct), exportedAt: obj.exportedAt }; });
};
M.decryptJSON = function (env, pw) {
  return pbkdf2(pw, unb64(env.salt), +env.iter || BK_ITER, ['decrypt']).then(function (key) { return subtle.decrypt({ name: 'AES-GCM', iv: unb64(env.iv) }, key, unb64(env.ct)); })
    .then(function (pt) { return JSON.parse(new TextDecoder().decode(pt)); }, function () { throw new Error('Senha incorreta ou arquivo danificado.'); });
};
// pede uma senha numa folha; resolve com a senha ou null se cancelar
M.askPassword = function (o) {
  return new Promise(function (res) {
    var s = M.sheet({ title: o.title, body: '<form data-f="ask-pw">' + (o.text ? '<p class="muted" style="margin-top:0">' + esc(o.text) + '</p>' : '') +
      M.f.text('Senha', 'p1', '', 'type="password" autocomplete="' + (o.confirm ? 'new-password' : 'current-password') + '" autofocus') +
      (o.confirm ? M.f.text('Repita a senha', 'p2', '', 'type="password" autocomplete="new-password"') : '') +
      '<p class="err" data-err></p><button class="btn pri block">' + esc(o.ok || 'Continuar') + '</button></form>', onClose: function (v) { res(typeof v === 'string' ? v : null); } });
    s.data.askPw = o;
  });
};
/* escolha de mensagem pronta e envio */
M.sendTemplate = function (phone, ctx, prefer, after) {
  var ts = db.list('template').slice().sort(M.by('sort'));
  if (!phone) { M.toast('Cadastre o WhatsApp da cliente primeiro', true); return; }
  var s = M.sheet({ title: 'Enviar mensagem', sub: 'WhatsApp · ' + M.fphone(phone),
    body: '<div class="list">' + ts.map(function (t) { return '<button class="li" data-a="tpl-send" data-id="' + esc(t.id) + '"><span class="li-ic' + (t.key === prefer ? ' gold' : '') + '">' + IC.chat + '</span><span class="li-b"><b>' + esc(t.title) + '</b><small>' + esc(M.fill(t.text, ctx).slice(0, 80)) + '</small></span>' + IC.next.replace('class="ic"', 'class="ic chev"') + '</button>'; }).join('') +
      '<button class="li" data-a="tpl-send" data-id=""><span class="li-ic grey">' + IC.edit + '</span><span class="li-b"><b>Mensagem em branco</b><small>Abrir conversa sem texto</small></span></button></div>' });
  s.data = { phone: phone, ctx: ctx, after: after };
};

/* ---------------- eventos (delegação) ---------------- */
M.act = {}; M.forms = {}; M.inputs = {}; M.changes = {};
M.forms['ask-pw'] = function (f, d, s) {
  var o = s.data.askPw, err = f.querySelector('[data-err]');
  if ((d.p1 || '').length < (o.min || 1)) { err.textContent = 'Use pelo menos ' + (o.min || 1) + ' caracteres.'; return; }
  if (o.confirm && d.p1 !== d.p2) { err.textContent = 'As senhas não conferem.'; return; }
  s.close(d.p1);
};
document.addEventListener('click', function (e) {
  var el = e.target.closest('[data-a]'); if (!el || el.disabled) return;
  var fn = M.act[el.dataset.a]; if (!fn) return;
  if (el.tagName === 'A' && !el.getAttribute('target')) e.preventDefault();
  if (el.tagName === 'BUTTON' && el.type === 'submit') e.preventDefault();
  try { fn(el, e, M.sheetOf(el)); } catch (err) { console.error(err); M.toast('Algo deu errado: ' + err.message, true); }
});
document.addEventListener('submit', function (e) {
  var f = e.target, fn = M.forms[f.dataset.f]; if (!fn) return; e.preventDefault();
  try { fn(f, M.read(f), M.sheetOf(f), e); } catch (err) { console.error(err); M.toast('Algo deu errado: ' + err.message, true); }
});
document.addEventListener('input', function (e) {
  var el = e.target;
  if (el.dataset.mask === 'phone') { var pos = el.value.length; el.value = M.fphone(el.value); if (document.activeElement === el && pos === el.value.length) {} }
  var fn = el.dataset.i && M.inputs[el.dataset.i]; if (fn) fn(el, e, M.sheetOf(el));
});
document.addEventListener('change', function (e) { var el = e.target, fn = el.dataset.c && M.changes[el.dataset.c]; if (fn) fn(el, e, M.sheetOf(el)); });
document.addEventListener('keydown', function (e) {
  if (e.key === 'Escape') { var s = M.topSheet(); if (s) s.close(); var m = M.$('.menu-pop'); if (m) m.remove(); toggleDrawer(false); }
});
M.act['sh-close'] = function (el, e, s) { if (s) s.close(); };
M.act['cf-ok'] = function (el, e, s) { s.close(true); };
M.act['tpl-send'] = function (el, e, s) {
  var t = db.get('template', el.dataset.id), d = s.data;
  M.openWa(d.phone, t ? M.fill(t.text, d.ctx) : ''); s.close(); if (d.after) d.after(t);
};
M.act.go = function (el) { M.go(el.dataset.to); };
M.act.wa = function (el) { M.openWa(el.dataset.phone, el.dataset.text || ''); };
M.act.call = function (el) { location.href = 'tel:' + M.dig(el.dataset.phone); };

/* ---------------- rotas e casca ---------------- */
M.routes = {};
M.route = function (name, def) { M.routes[name] = def; };
M.cur = { name: '', params: [] };
M.go = function (path, replace) {
  var h = '#/' + String(path).replace(/^#?\/?/, '');
  if (replace) history.replaceState(null, '', h); else if (location.hash !== h) { location.hash = h; return; }
  M.render();
};
M.back = function (fallback) { if (history.length > 1 && M.cur.prev) history.back(); else M.go(fallback || 'agenda'); };
function parse() {
  var h = location.hash.replace(/^#\/?/, '');
  var parts = h.split('/').filter(Boolean).map(decodeURIComponent);
  return { name: parts[0] || 'agenda', params: parts.slice(1) };
}
M.MENU = [
  { r: 'agenda', l: 'Agenda', i: 'agenda' },
  { r: 'pedidos', l: 'Pedidos de agendamento', i: 'calchk' },
  { r: 'cobrancas', l: 'Cobranças', i: 'charge' },
  { r: 'comandas', l: 'Comandas', i: 'comanda' },
  { hr: 1 },
  { r: 'mensagens', l: 'Msgs Pré-definidas', i: 'chat', admin: 1 },
  { r: 'clientes', l: 'Clientes & Anamnese', i: 'users' },
  { r: 'servicos', l: 'Serviços & Pacotes', i: 'sparkle', admin: 1 },
  { r: 'produtos', l: 'Produtos & Estoque', i: 'bag' },
  { r: 'despesas', l: 'Despesas', i: 'wallet', admin: 1 },
  { r: 'equipe', l: 'Profissionais & Comissão', i: 'team', admin: 1 },
  { r: 'pagina', l: 'Sua Página & Link Online', i: 'link', isNew: 1, admin: 1 },
  { sec: 'Relatórios', admin: 1 },
  { r: 'performance', l: 'Performance', i: 'gauge', admin: 1 },
  { r: 'financeiro', l: 'Resumo Financeiro', i: 'chart', admin: 1 },
  { r: 'melhores', l: 'Melhores Clientes', i: 'crown', admin: 1 },
  { hr: 1 },
  { r: 'ajustes', l: 'Configurações', i: 'gear' },
  { r: 'ajuda', l: 'Suporte / Ajuda', i: 'help' }
];
M.TABS = [['agenda', 'Agenda', 'agenda'], ['clientes', 'Clientes', 'users'], ['comandas', 'Comandas', 'comanda'], ['financeiro', 'Caixa', 'chart'], ['_menu', 'Menu', 'menu']];
M.newRequests = function () { return db.list('request').filter(function (r) { return r.status === 'novo'; }); };
M.badges = function () {
  var td = M.today();
  return {
    agenda: db.list('appt').filter(function (a) { return a.source === 'online' && !a.seen && a.status !== 'cancelado' && a.date >= td; }).length + M.newRequests().length,
    pedidos: M.newRequests().length,
    comandas: db.list('comanda').filter(function (c) { return c.status === 'aberta'; }).length,
    cobrancas: db.list('charge').filter(function (c) { return c.status !== 'pago' && c.due && c.due < td; }).length
  };
};
function toggleDrawer(on) {
  var d = M.$('.drawer'), s = M.$('.scrim'); if (!d) return;
  if (on === undefined) on = !d.classList.contains('on');
  d.classList.toggle('on', on); s.classList.toggle('on', on);
}
M.drawer = toggleDrawer;
M.act.menu = function () { toggleDrawer(); };
M.act.nav = function (el) { toggleDrawer(false); if (el.dataset.to === '_menu') { toggleDrawer(true); return; } M.go(el.dataset.to); };

function drawerHtml(active) {
  var me = db.me(), admin = db.isAdmin(), b = M.badges(), c = M.cfg();
  var who = db.cloud ? (me && (me.name || me.email)) : 'Modo local (neste aparelho)';
  var greet = db.cloud && me ? M.first(me.name || (M.pro(me.proId) || {}).name || 'Mima') : M.first(c.salon.ownerName || 'Mima');
  var items = M.MENU.filter(function (m) { return !m.admin || admin; }).map(function (m) {
    if (m.hr) return '<div class="dr-hr"></div>';
    if (m.sec) return '<div class="dr-sec">' + esc(m.sec) + '</div>';
    var bd = b[m.r] ? '<span class="badge">' + b[m.r] + '</span>' : m.isNew ? '<span class="new">NOVO</span>' : '';
    return '<a href="#/' + m.r + '" class="dr-item' + (active === m.r ? ' on' : '') + '" data-a="nav" data-to="' + m.r + '">' + IC[m.i] + '<span>' + esc(m.l) + '</span>' + bd + '</a>';
  }).join('');
  var sync = db.cloud ? (db.pending() ? '<span class="warn-t">' + db.pending() + ' alteração(ões) aguardando internet</span>' : db.sync.online ? '<span class="ok-t">● Sincronizado</span>' : '<span class="warn-t">● Sem internet</span>') : 'Dados salvos neste aparelho';
  return '<div class="dr-head">' + M.logo(true) + '<div class="dr-user">' + M.ava(greet, '', 'sm gold') + '<div><b>Olá, ' + esc(greet) + '</b><small>' + esc(who || '') + '</small></div></div></div>' +
    '<nav class="dr-nav" aria-label="Menu principal">' + items + '<button class="dr-item out" data-a="logout">' + IC.out + '<span>' + (db.cloud ? 'Sair' : (c.pin ? 'Bloquear' : 'Sair')) + '</span></button></nav>' +
    '<div class="dr-foot">' + sync + '</div>';
}

var shellReady = false;
function ensureShell() {
  if (shellReady && M.$('#view')) return;
  document.getElementById('app').innerHTML =
    '<div class="shell"><header class="top"><div class="top-in" id="topbar"></div></header><main id="view" class="view"></main></div>' +
    '<div class="scrim" data-a="menu"></div><aside class="drawer" id="drawer"></aside>' +
    '<nav class="tabbar" aria-label="Atalhos"><div class="tabbar-in" id="tabbar"></div></nav><div id="fabhost"></div><div id="sheets" class="sheets"></div>';
  shellReady = true;
}
M.render = function () {
  var r = parse(), def = M.routes[r.name];
  if (!def) { r = { name: 'agenda', params: [] }; def = M.routes.agenda; }
  if (def.admin && !db.isAdmin()) { r = { name: 'agenda', params: [] }; def = M.routes.agenda; }
  var changed = M.cur.name !== r.name || M.cur.params.join('/') !== r.params.join('/');
  if (changed) { M.cur.prev = M.cur.name ? M.cur.name + '/' + M.cur.params.join('/') : ''; }
  M.cur.name = r.name; M.cur.params = r.params;
  ensureShell();
  var focus = document.activeElement && document.activeElement.id, sel = null;
  try { sel = focus ? [document.activeElement.selectionStart, document.activeElement.selectionEnd] : null; } catch (e) {}
  var y = window.scrollY;
  var view = M.$('#view'), ctx = { params: r.params };
  var title = typeof def.title === 'function' ? def.title(ctx) : def.title;
  var actions = def.actions ? def.actions(ctx) : '';
  var left = def.back ? '<button class="ib" data-a="back" data-to="' + esc(def.back) + '" aria-label="Voltar">' + IC.back + '</button>' : '<button class="ib menu-btn" data-a="menu" aria-label="Abrir menu">' + IC.menu + '</button>';
  M.$('#topbar').innerHTML = left + '<h1>' + title + '</h1>' + actions;
  view.className = 'view' + (def.flush ? ' flush' : '');
  var pre = def.pre ? def.pre(ctx) : '';
  var oldPre = M.$('#prebar'); if (oldPre) oldPre.remove();
  if (pre) { var pb = document.createElement('div'); pb.id = 'prebar'; pb.innerHTML = pre; view.parentNode.insertBefore(pb, view); }
  view.innerHTML = def.render(ctx);
  var tabOn = def.tab || r.name, b = M.badges();
  M.$('#tabbar').innerHTML = M.TABS.filter(function (t) { return t[0] !== 'financeiro' || db.isAdmin(); }).map(function (t) {
    var bd = b[t[0]] ? '<span class="badge">' + b[t[0]] + '</span>' : '';
    return '<button data-a="nav" data-to="' + t[0] + '" class="' + (tabOn === t[0] ? 'on' : '') + '">' + IC[t[2]] + '<span>' + t[1] + '</span>' + bd + '</button>';
  }).join('');
  M.$('#tabbar').style.gridTemplateColumns = 'repeat(' + M.$$('#tabbar button').length + ',1fr)';
  M.$('#drawer').innerHTML = drawerHtml(def.menu || r.name);
  M.$('#fabhost').innerHTML = def.fab ? '<button class="fab" data-a="' + def.fab + '" aria-label="Adicionar">' + IC.plus + '</button>' : '';
  document.title = (typeof def.title === 'function' ? String(title).replace(/<[^>]+>/g, '') : def.title) + ' · Mima Vasconcelos';
  if (changed) window.scrollTo(0, 0); else window.scrollTo(0, y);
  if (focus) { var f = document.getElementById(focus); if (f) { f.focus(); try { if (sel) f.setSelectionRange(sel[0], sel[1]); } catch (e) {} } }
  if (def.after) def.after(ctx, changed);
};
M.act.back = function (el) { M.back(el.dataset.to); };
M.rerender = M.debounce(function () { if (M.booted && !M.publicMode) M.render(); }, 80);
db.on(function (k) { if (k === '_auth') { location.reload(); return; } if (k === '_denied') M.toast('Sem permissão para essa alteração', true); M.rerender(); });
window.addEventListener('hashchange', function () {
  if (!!M.publicMode !== (location.hash.indexOf('#agendar') === 0)) { location.reload(); return; }
  if (!M.booted || M.publicMode) return;
  M.closeSheets(); toggleDrawer(false); M.render();
});

/* seções e cabeçalhos utilitários */
M.sec = function (title, extra, right) { return '<div class="sec"><h2>' + esc(title) + (extra ? '<span>' + extra + '</span>' : '') + '</h2>' + (right || '') + '</div>'; };
M.searchBox = function (id, val, ph, handler) { return '<div class="search">' + IC.search + '<input class="input" id="' + id + '" type="search" placeholder="' + esc(ph) + '" value="' + esc(val || '') + '" data-i="' + handler + '" autocomplete="off"></div>'; };
M.kpi = function (label, value, sub, cls) { return '<div class="kpi' + (cls ? ' ' + cls : '') + '"><small>' + esc(label) + '</small><b>' + value + '</b>' + (sub ? '<em>' + sub + '</em>' : '') + '</div>'; };
M.chev = IC.next.replace('class="ic"', 'class="ic chev"');
})();
