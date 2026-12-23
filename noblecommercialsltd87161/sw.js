/* Noble live: keeps the app itself on the phone so it opens with no signal.
   Data is not cached here (live.js keeps it on the device and queues changes). */
var CACHE = 'noble-live-v207';
var CDN = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.45.4/dist/umd/supabase.min.js';
self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(CACHE).then(function (c) {
    return c.addAll(['./', 'index.html', 'fitter.html', 'app.css?v=44', 'live.css?v=41', 'selectsafe.js?v=1', 'data.js?v=13', 'store.js?v=61', 'isoweek.js?v=1', 'live.js?v=42', 'forms.js?v=22', 'daystatus.js?v=21', 'makejob.js?v=6', 'regnear.js?v=2', 'holidays.js?v=3', 'breakdown.js?v=4', 'clockwatch.js?v=4', 'sendback.js?v=1', 'fitter.js?v=96', 'devices.js?v=4', 'brand/noble-badge.png', CDN]).catch(function () { });
  }));
  self.skipWaiting();
});
// the one previous copy is kept: a page that was mid-load when this version took over can still find its files (5 Dec)
self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (ks) {
    var old = ks.filter(function (k) { return k.indexOf('noble-live-') === 0 && k !== CACHE; });
    return Promise.all(old.slice(0, -1).map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});
function isCode(r, u) { return r.destination === 'script' || r.destination === 'style' || /\.(js|css)$/.test(u.pathname); }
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
    // no network: this exact file from any copy on the phone; for code, one more try after 400ms. Never another version
    // of a code file: a stale file mixed into a new version is worse than the Try again screen (the page retries itself)
    return caches.match(r, { ignoreSearch: r.mode === 'navigate' }).then(function (m) {
      if (m) return m;
      if (r.mode === 'navigate') return caches.match(u.pathname.indexOf('fitter') >= 0 ? 'fitter.html' : 'index.html');
      if (!isCode(r, u)) return undefined;
      return new Promise(function (ok) { setTimeout(ok, 400); }).then(function () { return fetch(r); }).then(function (res) { return res && res.ok ? res : undefined; }, function () { return undefined; });
    }).then(function (m) { return m || new Response('', { status: 504 }); });
  }));
});
