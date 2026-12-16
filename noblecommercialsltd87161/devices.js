/* Which version each device is on (3 Dec: after a push, Jack and the master chat need to see which iPads and office PCs have
   taken it). Every device says what it is running when it opens and every 30 minutes while open, only when something changed
   or half an hour has gone by:
   - an office PC or laptop: a record in devices (one per device, kept on the device as noble:dev);
   - an iPad or phone on the fitter app: on the technician's own record (f.devices), the one record their app may write.
   The version is a short code made from the files the page loads (the same list the Update button compares), so two devices
   on the same push show the same code. Settings > Devices and versions lists them for the owner and anyone with Users, with
   Up to date or An older version against what the site serves now. Nothing here is money or pay.
   6 Dec (Aaron Hunt's iPad sat on v26 for a day, every save failing, and the list could not show it): each device also says
   its version in words (v31, from live.js, and the app copy noble-live-v130), how many changes are waiting to send and for
   how long, and whether its saves are failing. It says so every 30 minutes even with changes waiting (before, a device with
   anything waiting never reported, so the stuck one was the one that went quiet). Red: more than one version behind, saves
   failing or changes stuck, or silent for over an hour while that technician is clocked on (with no report at all, a row
   says so). */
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
      var hl = health();
      var fresh = function (e) { return e && e.ver === ver && e.live === hl.live && (e.stuck || '') === hl.stuck && (e.sw || '') === hl.sw && !force && Date.now() - new Date(e.at).getTime() < EVERY; };
      if (NB.kind === 'fitter') {
        var fid = null; try { fid = localStorage.getItem('noble:fitter'); } catch (e) { }
        var f = fid && WS.fitter ? WS.fitter(fid) : null; if (!f) return;
        var list = (f.devices || []).filter(function (x) { return x && x.id; }), e0 = list.filter(function (x) { return x.id === id; })[0];
        if (fresh(e0)) return;
        list = list.filter(function (x) { return x.id !== id; }).concat([Object.assign({ id: id, app: app, ver: ver, at: now, ua: ua }, hl)])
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
      Object.keys(hl).forEach(function (k) { d[k] = hl[k]; });
      WS.save();
    } catch (e) { console.warn('devices', e); }
  }
  WS.reportDevice = report;
  /* this device's version in words and whether what it does is reaching the office */
  function health() {
    var o = NB.oldestWait ? NB.oldestWait() : 0;
    return { live: (NB.CODE && NB.CODE.live) || 0, sw: (NB.CODE && NB.CODE.sw) || '', q: (NB.outbox || []).length,
      qMin: o ? Math.round((Date.now() - o) / 60000) : 0, stuck: NB.stuck ? NB.stuck() : '' };
  }
  WS.deviceHealth = health;
  /* half a minute after opening, then every 5 minutes it looks: it writes only when half an hour has gone by, the version
     changed, or it has just become stuck or unstuck. Changes waiting no longer stop it (the stuck device is the one to see) */
  function quiet() { report(false); }
  setTimeout(quiet, 30000);
  setInterval(quiet, 5 * 60000);   // cheap: it writes only when half an hour has gone by or the version changed

  /* ---------------- office: Settings > Devices and versions ---------------- */
  var O = WS.O; if (!O || !O.SCREENS) return;
  function allowed() { var u = WS.me && WS.me(); return !!(u && (u.owner || (u.perms && u.perms.users))); }
  var base = location.pathname.replace(/\/[^\/]*\.html$/, '/').replace(/\/?$/, '/');   // /noblecommercialsltd87161/
  WS.devCurrentUrls = WS.devCurrentUrls || { office: base, fitter: base + 'fitter' };
  var cur = { office: '', fitter: '', officeLive: 0, fitterLive: 0, at: 0 };
  function fetchCurrent(done) {
    if (Date.now() - cur.at < 60000) { done(); return; }
    var get = function (u) { return fetch(u + (u.indexOf('?') < 0 ? '?' : '&') + 'ver=' + Date.now(), { cache: 'no-store', credentials: 'same-origin' }).then(function (r) { return r.ok ? r.text() : ''; }).catch(function () { return ''; }); };
    Promise.all([get(WS.devCurrentUrls.office), get(WS.devCurrentUrls.fitter)]).then(function (t) {
      cur.office = WS.verOf(t[0]); cur.fitter = WS.verOf(t[1]); cur.at = Date.now();
      var lv = function (h) { var m = /live\.js\?v=(\d+)/.exec(String(h || '')); return m ? +m[1] : 0; };
      cur.officeLive = lv(t[0]); cur.fitterLive = lv(t[1]); done();
    });
  }
  var SILENT = 65 * 60000;   // a device reports every 30 minutes while open: over an hour quiet while clocked on is a problem
  function clockedOn(f) { var st = WS.dayStatusOf ? WS.dayStatusOf(f) : null; return !!(st && st.k !== 'off') || !!(WS.runningJobOf && WS.runningJobOf(f.id)); }
  function ageMs(at) { var t = at ? new Date(at).getTime() : 0; return t ? Date.now() - t : Infinity; }
  WS.devCur = function () { return cur; };
  WS.deviceRows = function () {
    var rows = [];
    (WS.state.devices || []).forEach(function (d) { rows.push({ id: d.id, who: d.who || '', app: d.app || 'Office', ver: d.ver, at: d.at, ua: d.ua, kind: 'office', live: d.live || 0, sw: d.sw || '', q: d.q || 0, qMin: d.qMin || 0, stuck: d.stuck || '' }); });
    (WS.state.settings.fitters || []).forEach(function (f) {
      var mine = (f.devices || []).map(function (d) { return { id: d.id, who: f.name, fid: f.id, app: d.app || 'iPad app', ver: d.ver, at: d.at, ua: d.ua, kind: 'fitter', live: d.live || 0, sw: d.sw || '', q: d.q || 0, qMin: d.qMin || 0, stuck: d.stuck || '' }; });
      var on = f.active !== false && clockedOn(f);
      // clocked on, and the newest report from any of their devices is over an hour old (or there is none at all)
      var newest = mine.reduce(function (m, r) { return Math.min(m, ageMs(r.at)); }, Infinity);
      if (on && newest > SILENT) {
        if (!mine.length) rows.push({ id: 'none-' + f.id, who: f.name, fid: f.id, app: 'iPad app', ver: '', at: '', ua: '', kind: 'fitter', none: true, live: 0, sw: '', q: 0, qMin: 0, stuck: '' });
        mine.forEach(function (r) { if (ageMs(r.at) === newest) r.silent = true; });
      }
      rows = rows.concat(mine);
    });
    rows.forEach(function (r) {
      var c = r.kind === 'fitter' ? cur.fitter : cur.office, cl = r.kind === 'fitter' ? cur.fitterLive : cur.officeLive;
      r.state = !c ? '' : r.ver === c ? 'ok' : 'old';
      r.behind = cl && r.live ? Math.max(0, cl - r.live) : 0;
      r.why = [];
      if (r.none) r.why.push('Clocked on, but this iPad has never reported. Its saves may not be reaching the office');
      if (r.silent) r.why.push('Clocked on, nothing from this device for ' + Math.round(ageMs(r.at) / 60000) + ' minutes');
      if (r.stuck === 'save') r.why.push('Saves failing on this device');
      else if (r.stuck === 'send') r.why.push((r.q || 'Some') + ' changes not reaching the office for ' + (r.qMin || 3) + ' minutes');
      if (r.behind > 1) r.why.push(r.behind + ' versions behind');
      else if (c && !r.live && r.ver && r.state === 'old') r.why.push('An old version from before version numbers');
      r.flag = r.why.length ? 'red' : r.state === 'old' || r.behind === 1 ? 'amber' : r.state === 'ok' ? 'ok' : '';
    });
    var rank = { red: 0, amber: 1, '': 2, ok: 3 };
    return rows.sort(function (a, b) { return rank[a.flag] - rank[b.flag] || String(b.at).localeCompare(String(a.at)); });
  };
  /* "v31" in words, never a code */
  WS.verWords = function (r) { return r.live ? 'v' + r.live : r.ver ? 'Before v32' : ''; };
  function card() {
    if (!allowed()) return '';
    var rows = WS.deviceRows(), since = WS.day(-14), esc = WS.esc;
    rows = rows.filter(function (r) { return r.none || r.flag === 'red' || String(r.at).slice(0, 10) >= since; });
    var red = rows.filter(function (r) { return r.flag === 'red'; }).length, old = rows.filter(function (r) { return r.flag === 'amber'; }).length;
    var mv = WS.state.app_version && +WS.state.app_version.min_live, site = cur.fitterLive || cur.officeLive;
    return '<div class="card" id="dvCard"><div class="ch"><h2>Devices and versions</h2><div class="sp"><button class="btn alt sm" id="dvCheck">Check again</button></div></div>' +
      (red ? '<div id="dvRed" role="alert" style="background:var(--bad-l,#fee2e2);color:var(--bad,#b91c1c);border-radius:10px;padding:10px 12px;margin-bottom:10px;font-weight:700">' + red + (red === 1 ? ' device needs' : ' devices need') + ' attention: what is done on ' + (red === 1 ? 'it' : 'them') + ' may not be reaching the office.</div>' : '') +
      '<div class="hint" style="margin-bottom:10px">Every PC and iPad that has opened the system in the last two weeks, its version, when it was last seen and whether its changes are reaching the office. An older one updates by itself at the first quiet moment.' +
      (site ? ' The site has v' + site + '.' : '') + (mv ? ' Lowest version allowed: v' + mv + '.' : '') +
      (cur.at ? ' ' + (red || old ? (old ? '<b>' + old + ' on an older version.</b>' : '') : 'All up to date.') : ' Checking what the site has now.') + '</div>' +
      (rows.length ? '<div class="tablewrap"><table class="tbl" id="dvTbl"><thead><tr><th>Who</th><th>Device</th><th>App</th><th>Version</th><th>Last seen</th><th>Sending</th></tr></thead><tbody>' + rows.map(function (r) {
        var pill = r.flag === 'red' ? '<span class="pill bad" style="background:var(--bad-l,#fee2e2);color:var(--bad,#b91c1c)">' + (r.behind > 1 ? 'Too old' : 'Needs attention') + '</span>'
          : r.flag === 'amber' ? '<span class="pill warn">' + (r.behind === 1 ? 'One version behind' : 'An older version') + '</span>'
          : r.flag === 'ok' ? '<span class="pill ok">Up to date</span>' : '<span class="muted sm">checking</span>';
        var send = r.none ? '<span class="muted sm">Nothing heard</span>' : r.stuck === 'save' ? '<b style="color:var(--bad,#b91c1c)">Saves failing</b>'
          : r.q ? (r.stuck ? '<b style="color:var(--bad,#b91c1c)">' : '<span>') + r.q + ' waiting' + (r.qMin ? ', ' + r.qMin + ' min' : '') + (r.stuck ? '</b>' : '</span>') : '<span class="muted sm">All sent</span>';
        return '<tr data-dev="' + esc(r.id) + '" data-flag="' + r.flag + '"' + (r.flag === 'red' ? ' style="background:var(--bad-l,#fee2e2)"' : '') + '><td>' + esc(r.who || 'Signed out') + '</td><td>' + esc(r.none ? 'No report' : WS.deviceName(r.ua)) + '</td><td>' + esc(r.app) + '</td>' +
          '<td>' + pill + ' <b class="dv-ver">' + esc(WS.verWords(r)) + '</b>' + (r.sw ? ' <span class="muted sm">' + esc(r.sw.replace('noble-live-', 'app ')) + '</span>' : '') +
          (r.why.length ? '<div class="sm" style="color:var(--bad,#b91c1c);margin-top:3px">' + esc(r.why.join('. ')) + '.</div>' : '') + '</td>' +
          '<td>' + (r.at ? esc(WS.whenUK ? WS.whenUK(r.at) : r.at) : '<span class="muted sm">Never</span>') + '</td><td>' + send + '</td></tr>';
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
