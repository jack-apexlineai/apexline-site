/* LEG skip system: keeps the app's own files on the phone so it opens fast. Data is never cached here. */
var CACHE = 'leg-skips-v7';
var CDN = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.45.4/dist/umd/supabase.min.js';
self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(CACHE).then(function (c) { return c.addAll(['./', 'index.html', 'app.css?v=4', 'app.js?v=6', 'xero.js?v=3', 'payments.js?v=3', 'dayplan.js?v=2', 'docs.js?v=3', 'reports.js?v=5', 'config.js?v=1', 'apx-import.js?v=1', 'imports.js?v=3', 'icon.svg', CDN]).catch(function () { }); }));
  self.skipWaiting();
});
self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (ks) { return Promise.all(ks.filter(function (k) { return k.indexOf('leg-skips-') === 0 && k !== CACHE; }).map(function (k) { return caches.delete(k); })); }).then(function () { return self.clients.claim(); }));
});
self.addEventListener('fetch', function (e) {
  var r = e.request, u = new URL(r.url);
  if (r.method !== 'GET') return;
  var mine = u.origin === location.origin && u.pathname.indexOf(new URL('./', location.href).pathname) === 0;
  if (!(mine || r.url === CDN)) return;
  e.respondWith(fetch(r).then(function (res) {
    if (res && res.ok) { var cp = res.clone(); caches.open(CACHE).then(function (c) { c.put(r, cp); }); }
    return res;
  }).catch(function () { return caches.match(r, { ignoreSearch: r.mode === 'navigate' }).then(function (m) { return m || (r.mode === 'navigate' ? caches.match('index.html') : new Response('', { status: 504 })); }); }));
});
