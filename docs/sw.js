/* Service worker: o app abre mesmo sem internet. */
var CACHE = 'mima-1.2.0';
var ASSETS = ['./', 'index.html', 'manifest.webmanifest', 'css/app.css?v=1.2.0',
  'js/config.js?v=1.2.0', 'js/store.js?v=1.2.0', 'js/core.js?v=1.2.0', 'js/agenda.js?v=1.2.0', 'js/clientes.js?v=1.2.0', 'js/financeiro.js?v=1.2.0',
  'js/catalogo.js?v=1.2.0', 'js/equipe.js?v=1.2.0', 'js/relatorios.js?v=1.2.0', 'js/ajustes.js?v=1.2.0', 'js/pedidos.js?v=1.2.0', 'js/publico.js?v=1.2.0', 'js/main.js?v=1.2.0',
  'fonts/Montserrat.woff2', 'fonts/MrsSaintDelafield.woff2', 'img/icon-192.png', 'img/favicon-64.png'];
self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(CACHE).then(function (c) { return c.addAll(ASSETS); }).then(function () { return self.skipWaiting(); }));
});
self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (ks) { return Promise.all(ks.filter(function (k) { return k !== CACHE; }).map(function (k) { return caches.delete(k); })); }).then(function () { return self.clients.claim(); }));
});
self.addEventListener('fetch', function (e) {
  var req = e.request, url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== location.origin) return;
  if (req.mode === 'navigate') {
    e.respondWith(fetch(req).then(function (r) { var cp = r.clone(); caches.open(CACHE).then(function (c) { c.put('index.html', cp); }); return r; }).catch(function () { return caches.match('index.html'); }));
    return;
  }
  e.respondWith(caches.match(req).then(function (hit) {
    var net = fetch(req).then(function (r) { if (r.ok) { var cp = r.clone(); caches.open(CACHE).then(function (c) { c.put(req, cp); }); } return r; });
    return hit || net;
  }));
});
