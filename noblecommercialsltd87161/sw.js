/* Noble live: keeps the app itself on the phone so it opens with no signal.
   Data is not cached here (live.js keeps it on the device and queues changes). */
var CACHE = 'noble-live-v105';
var CDN = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.45.4/dist/umd/supabase.min.js';
self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(CACHE).then(function (c) {
    return c.addAll(['./', 'index.html', 'fitter.html', 'app.css?v=44', 'live.css?v=37', 'data.js?v=12', 'store.js?v=43', 'live.js?v=22', 'fitter.js?v=57', 'brand/noble-badge.png', CDN]).catch(function () { });
  }));
  self.skipWaiting();
});
self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (ks) {
    return Promise.all(ks.filter(function (k) { return k.indexOf('noble-live-') === 0 && k !== CACHE; }).map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});
self.addEventListener('fetch', function (e) {
  var r = e.request, u = new URL(r.url);
  if (r.method !== 'GET') return;
  var mine = u.origin === location.origin && u.pathname.indexOf(new URL('./', location.href).pathname) === 0;
  if (!(mine || r.url === CDN || u.hostname === 'fonts.googleapis.com' || u.hostname === 'fonts.gstatic.com')) return;
  // pages and code: the network first so updates land, this phone's copy when there is no signal
  e.respondWith(fetch(r).then(function (res) {
    if (res && res.ok) { var cp = res.clone(); caches.open(CACHE).then(function (c) { c.put(r, cp); }); }
    return res;
  }).catch(function () {
    return caches.match(r, { ignoreSearch: r.mode === 'navigate' }).then(function (m) {
      return m || (r.mode === 'navigate' ? caches.match(u.pathname.indexOf('fitter') >= 0 ? 'fitter.html' : 'index.html') : undefined) || new Response('', { status: 504 });
    });
  }));
});
