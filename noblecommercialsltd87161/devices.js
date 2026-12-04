/* Which version each device is on (3 Dec: after a push, Jack and the master chat need to see which iPads and office PCs have
   taken it). Every device says what it is running when it opens and every 30 minutes while open, only when something changed
   or half an hour has gone by:
   - an office PC or laptop: a record in devices (one per device, kept on the device as noble:dev);
   - an iPad or phone on the fitter app: on the technician's own record (f.devices), the one record their app may write.
   The version is a short code made from the files the page loads (the same list the Update button compares), so two devices
   on the same push show the same code. Settings > Devices and versions lists them for the owner and anyone with Users, with
   Up to date or An older version against what the site serves now. Nothing here is money or pay. */
(function () {
  var NB = window.NB, WS = window.WS; if (!NB || !WS) return;
  var EVERY = 30 * 60000;
  function hash(s) { var h = 5381; for (var i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0; return (h >>> 0).toString(36); }
  function sigOf(html) { return NB.upd && NB.upd.sig ? NB.upd.sig(html) : ''; }
  WS.verOf = function (html) { var s = sigOf(html); return s ? hash(s) : ''; };
  function myVer() { var s = (NB.upd && NB.upd.loaded) || sigOf(document.documentElement.outerHTML); return s ? hash(s) : ''; }
  function devId() {
    try { var d = localStorage.getItem('noble:dev'); if (!d) { d = 'dv' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6); localStorage.setItem('noble:dev', d); } return d; }
    catch (e) { return ''; }
  }
  /* "iPad, Safari", "Windows PC, Chrome" from the browser's own description */
  WS.deviceName = function (ua) {
    ua = String(ua || navigator.userAgent || '');
    var touchMac = /Macintosh/.test(ua) && typeof navigator !== 'undefined' && navigator.maxTouchPoints > 1;
    var d = /iPad/.test(ua) || touchMac ? 'iPad' : /iPhone/.test(ua) ? 'iPhone' : /Android/.test(ua) ? (/Mobile/.test(ua) ? 'Android phone' : 'Android tablet') :
      /Windows/.test(ua) ? 'Windows PC' : /Macintosh|Mac OS X/.test(ua) ? 'Mac' : /CrOS/.test(ua) ? 'Chromebook' : /Linux/.test(ua) ? 'Linux PC' : 'Device';
    var b = /Edg\//.test(ua) ? 'Edge' : /CriOS|Chrome\//.test(ua) ? 'Chrome' : /FxiOS|Firefox\//.test(ua) ? 'Firefox' : /Safari\//.test(ua) ? 'Safari' : '';
    return d + (b ? ', ' + b : '');
  };
  function who() { var u = WS.me && WS.me(); return (u && (u.first ? u.first + (u.last ? ' ' + u.last : '') : u.name)) || ''; }

  function report(force) {
    try {
      var id = devId(), ver = myVer(); if (!id || !ver || !WS.state) return;
      var now = WS.nowStamp(), ua = String(navigator.userAgent || '').slice(0, 200), app = NB.kind === 'fitter' ? 'iPad app' : 'Office';
      var fresh = function (e) { return e && e.ver === ver && !force && Date.now() - new Date(e.at).getTime() < EVERY; };
      if (NB.kind === 'fitter') {
        var fid = null; try { fid = localStorage.getItem('noble:fitter'); } catch (e) { }
        var f = fid && WS.fitter ? WS.fitter(fid) : null; if (!f) return;
        var list = (f.devices || []).filter(function (x) { return x && x.id; }), e0 = list.filter(function (x) { return x.id === id; })[0];
        if (fresh(e0)) return;
        list = list.filter(function (x) { return x.id !== id; }).concat([{ id: id, app: app, ver: ver, at: now, ua: ua }])
          .sort(function (a, b) { return String(b.at).localeCompare(String(a.at)); }).slice(0, 4);
        f.devices = list; WS.save();
        return;
      }
      if (!WS.me || !WS.me()) return;
      WS.state.devices = WS.state.devices || [];
      var d = WS.state.devices.filter(function (x) { return x.id === id; })[0];
      if (fresh(d) && d.who === who()) return;
      if (!d) { d = { id: id }; WS.state.devices.push(d); }
      d.app = app; d.ver = ver; d.at = now; d.ua = ua; d.who = who(); d.userId = (WS.me() || {}).id || '';
      WS.save();
    } catch (e) { console.warn('devices', e); }
  }
  WS.reportDevice = report;
  /* never in the way of real work: half a minute after opening, and only when nothing else is waiting to send */
  function quiet() { if (NB.outbox && NB.outbox.length) return; report(false); }
  setTimeout(quiet, 30000);
  setInterval(quiet, 5 * 60000);   // cheap: it writes only when half an hour has gone by or the version changed

  /* ---------------- office: Settings > Devices and versions ---------------- */
  var O = WS.O; if (!O || !O.SCREENS) return;
  function allowed() { var u = WS.me && WS.me(); return !!(u && (u.owner || (u.perms && u.perms.users))); }
  var base = location.pathname.replace(/\/[^\/]*\.html$/, '/').replace(/\/?$/, '/');   // /noblecommercialsltd87161/
  WS.devCurrentUrls = WS.devCurrentUrls || { office: base, fitter: base + 'fitter' };
  var cur = { office: '', fitter: '', at: 0 };
  function fetchCurrent(done) {
    if (Date.now() - cur.at < 60000) { done(); return; }
    var get = function (u) { return fetch(u + (u.indexOf('?') < 0 ? '?' : '&') + 'ver=' + Date.now(), { cache: 'no-store', credentials: 'same-origin' }).then(function (r) { return r.ok ? r.text() : ''; }).catch(function () { return ''; }); };
    Promise.all([get(WS.devCurrentUrls.office), get(WS.devCurrentUrls.fitter)]).then(function (t) {
      cur.office = WS.verOf(t[0]); cur.fitter = WS.verOf(t[1]); cur.at = Date.now(); done();
    });
  }
  WS.deviceRows = function () {
    var rows = [];
    (WS.state.devices || []).forEach(function (d) { rows.push({ id: d.id, who: d.who || '', app: d.app || 'Office', ver: d.ver, at: d.at, ua: d.ua, kind: 'office' }); });
    (WS.state.settings.fitters || []).forEach(function (f) { (f.devices || []).forEach(function (d) { rows.push({ id: d.id, who: f.name, app: d.app || 'iPad app', ver: d.ver, at: d.at, ua: d.ua, kind: 'fitter' }); }); });
    rows.forEach(function (r) { var c = r.kind === 'fitter' ? cur.fitter : cur.office; r.state = !c ? '' : r.ver === c ? 'ok' : 'old'; });
    return rows.sort(function (a, b) { return (a.state === 'old' ? 0 : 1) - (b.state === 'old' ? 0 : 1) || String(b.at).localeCompare(String(a.at)); });
  };
  function card() {
    if (!allowed()) return '';
    var rows = WS.deviceRows(), since = WS.day(-14), esc = WS.esc;
    rows = rows.filter(function (r) { return String(r.at).slice(0, 10) >= since; });
    var old = rows.filter(function (r) { return r.state === 'old'; }).length;
    return '<div class="card" id="dvCard"><div class="ch"><h2>Devices and versions</h2><div class="sp"><button class="btn alt sm" id="dvCheck">Check again</button></div></div>' +
      '<div class="hint" style="margin-bottom:10px">Every PC and iPad that has opened the system in the last two weeks, and whether it has the newest version. An older one updates by itself when nobody is in the middle of anything, or with the Update button.' +
      (cur.at ? ' ' + (old ? '<b>' + old + ' on an older version.</b>' : 'All up to date.') : ' Checking what the site has now.') + '</div>' +
      (rows.length ? '<div class="tablewrap"><table class="tbl" id="dvTbl"><thead><tr><th>Who</th><th>Device</th><th>App</th><th>Version</th><th>Last open</th></tr></thead><tbody>' + rows.map(function (r) {
        return '<tr data-dev="' + esc(r.id) + '"><td>' + esc(r.who || 'Signed out') + '</td><td>' + esc(WS.deviceName(r.ua)) + '</td><td>' + esc(r.app) + '</td>' +
          '<td>' + (r.state === 'ok' ? '<span class="pill ok">Up to date</span>' : r.state === 'old' ? '<span class="pill warn">An older version</span>' : '<span class="muted sm">checking</span>') + ' <span class="muted sm mono">' + esc(r.ver || '') + '</span></td>' +
          '<td>' + esc(WS.whenUK ? WS.whenUK(r.at) : r.at) + '</td></tr>';
      }).join('') + '</tbody></table></div>' : '<div class="muted">No device has reported yet. Each one does when it next opens.</div>') + '</div>';
  }
  var se0 = O.SCREENS.settings, sw0 = O.WIRE.settings;
  if (se0) O.SCREENS.settings = function () { return se0.apply(this, arguments) + card(); };
  O.WIRE.settings = function () {
    var r = sw0 ? sw0.apply(this, arguments) : null;
    if (WS.$('dvCard')) {
      if (!cur.at) fetchCurrent(function () { if (O.screen === 'settings' && WS.$('dvCard')) (O.softRender || O.render)(); });
      WS.$('dvCheck').onclick = function () { cur.at = 0; report(true); fetchCurrent(function () { O.render(); }); };
    }
    return r;
  };
})();
