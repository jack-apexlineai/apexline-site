/* London Environmental Group: the driver app. Same sign in as the office. Today's jobs for my lorry, in running order.
   On my way, then Done with photo, signature and name. Nothing is kept on the phone except the sign in. */
(function () {
  'use strict';
  var CFG = window.LEG_CONFIG || {};
  var sb = window.supabase.createClient(CFG.url, CFG.key, {
    auth: { persistSession: true, autoRefreshToken: true, storageKey: 'leg:auth', detectSessionInUrl: false }
  });
  var S = { me: null, info: null, jobs: [], form: {} };
  var root = document.getElementById('root');
  var NOSIG = 'No signal. Nothing was saved. Try again.';

  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function $(sel, el) { return (el || document).querySelector(sel); }
  function $$(sel, el) { return Array.prototype.slice.call((el || document).querySelectorAll(sel)); }
  function pad(n) { return n < 10 ? '0' + n : '' + n; }
  function localToday() { var d = new Date(); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function today() { return (S.info && S.info.today) || localToday(); }
  var DAYN = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  function ukDay(iso) { var p = iso.split('-'); return DAYN[new Date(iso + 'T12:00:00').getDay()] + ' ' + p[2] + '/' + p[1] + '/' + p[0]; }
  function toast(msg, bad) {
    var t = $('#toast'); t.textContent = msg; t.className = 'toast' + (bad ? ' bad' : ''); t.hidden = false;
    clearTimeout(toast.t); toast.t = setTimeout(function () { t.hidden = true; }, bad ? 5000 : 2600);
  }
  function isNet(e) { var m = (e && (e.message || e.details)) || String(e || ''); return /Failed to fetch|NetworkError|network|Load failed|fetch/i.test(m); }
  function plainErr(e) {
    if (isNet(e)) return NOSIG;
    var m = (e && (e.message || e.error_description)) || String(e || '');
    if (/JWT|not signed|session/i.test(m)) return 'You have been signed out. Sign in again.';
    if (/row-level security|permission denied|cannot do that/i.test(m)) return 'Your login cannot do that.';
    return m;
  }
  function daysLeft() {
    var t = S.info && S.info.trial; if (!t || !t.start) return 0;
    var gone = Math.round((new Date(today() + 'T12:00:00') - new Date(String(t.start).slice(0, 10) + 'T12:00:00')) / 86400000);
    return Math.max(0, (+t.days || 14) - Math.max(0, gone));
  }
  function pill() { var d = daysLeft(); return d > 0 ? ' <span class="pill y trialpill" title="Included while you try it">' + d + (d === 1 ? ' day left' : ' days left') + '</span>' : ''; }
  var OUTCOME = { Delivery: 'Delivered', Exchange: 'Exchanged', Collection: 'Collected', 'Wait and load': 'Wait and load done' };

  /* ------------------------------------------------------------ sign in (same as the office app) */
  function showLogin(msg) {
    $('#boot').hidden = true;
    root.innerHTML = '<div class="login"><div class="box"><div class="mark big">LEG</div><h1>Driver sign in</h1><p>London Environmental Group. Sign in with your name and PIN.</p>' +
      '<form id="lf" autocomplete="off"><label for="lu">Your name</label><input id="lu" autocapitalize="none" autocorrect="off" spellcheck="false" placeholder="e.g. dave" value="' + esc(localStorage.getItem('leg:lastuser') || '') + '">' +
      '<label for="lp">PIN</label><input id="lp" class="pin" type="password" inputmode="numeric" pattern="[0-9]*" maxlength="6" placeholder="••••">' +
      '<div class="err" id="lerr"' + (msg ? '' : ' hidden') + '>' + esc(msg || '') + '</div>' +
      '<button class="btn y" id="lb" type="submit">Sign in</button></form><div class="foot">Forgot your PIN? Ask a Director to give you a new one.<br>Built by ApexLine</div></div></div>';
    var lu = $('#lu'), lp = $('#lp'); (lu.value ? lp : lu).focus();
    $('#lf').onsubmit = function (e) {
      e.preventDefault();
      var u = lu.value.trim().toLowerCase(), p = lp.value.trim(), err = $('#lerr'), b = $('#lb');
      if (!u || !/^[0-9]{4,6}$/.test(p)) { err.textContent = 'Put in your name and your PIN.'; err.hidden = false; return; }
      b.disabled = true; b.textContent = 'Signing in...'; err.hidden = true;
      fetch(CFG.url + '/functions/v1/leg-staff-login', { method: 'POST', headers: { 'Content-Type': 'application/json', apikey: CFG.key, Authorization: 'Bearer ' + CFG.key }, body: JSON.stringify({ username: u, pin: p }) })
        .then(function (r) { return r.json(); })
        .then(function (r) {
          if (!r.ok) throw new Error(r.reason || 'That name or PIN is not right.');
          localStorage.setItem('leg:lastuser', u);
          return sb.auth.verifyOtp({ token_hash: r.token_hash, type: 'magiclink' }).then(function (v) { if (v.error) throw new Error('Sign in is not working right now. Try again in a minute.'); });
        })
        .then(start)
        .catch(function (e) { b.disabled = false; b.textContent = 'Sign in'; lp.value = ''; err.textContent = /fetch/i.test(e.message) ? 'No signal. Try again when you have signal.' : e.message; err.hidden = false; lp.focus(); });
    };
  }
  function showNewPin() {
    $('#boot').hidden = true;
    var n = S.me.role === 'Director' ? 6 : 4;
    root.innerHTML = '<div class="login"><div class="box"><div class="mark big">LEG</div><h1>Pick your own PIN</h1><p>Hi ' + esc(S.me.name) + '. The PIN you were given only works once. Pick ' + n + ' numbers only you know.</p>' +
      '<form id="pf"><label for="p1">New PIN</label><input id="p1" class="pin" type="password" inputmode="numeric" pattern="[0-9]*" maxlength="' + n + '">' +
      '<label for="p2">Same again</label><input id="p2" class="pin" type="password" inputmode="numeric" pattern="[0-9]*" maxlength="' + n + '">' +
      '<div class="err" id="perr" hidden></div><button class="btn y" id="pb" type="submit">Save my PIN</button>' +
      '<button class="btn ghost block" type="button" id="pout" style="margin-top:10px;background:transparent;color:#fff;border-color:#2c3a30">Sign out</button></form></div></div>';
    $('#p1').focus(); $('#pout').onclick = signOut;
    $('#pf').onsubmit = function (e) {
      e.preventDefault();
      var a = $('#p1').value.trim(), b2 = $('#p2').value.trim(), err = $('#perr');
      if (a !== b2) { err.textContent = 'The two PINs are not the same.'; err.hidden = false; return; }
      $('#pb').disabled = true;
      sb.rpc('leg_set_my_pin', { p_new: a }).then(function (r) {
        $('#pb').disabled = false;
        if (r.error) { err.textContent = plainErr(r.error); err.hidden = false; return; }
        if (!r.data.ok) { err.textContent = r.data.reason; err.hidden = false; return; }
        toast('PIN saved'); start();
      });
    };
  }
  function signOut() { sb.auth.signOut().then(function () { S = { me: null, info: null, jobs: [], form: {} }; showLogin(); }); }
  function start() {
    return sb.auth.getSession().then(function (r) {
      if (!r.data.session) return showLogin();
      return sb.rpc('leg_whoami').then(function (w) {
        if (w.error && isNet(w.error)) { $('#boot').hidden = true; root.innerHTML = '<div class="login"><div class="box"><h1>No signal</h1><p>Try again when you have signal.</p><button class="btn y" id="retry">Try again</button></div></div>'; $('#retry').onclick = start; return; }
        if (w.error || !w.data || !w.data.active) return sb.auth.signOut().then(function () { showLogin(w.data && !w.data.active ? 'That sign in is switched off.' : ''); });
        S.me = w.data;
        if (w.data.must_change) return showNewPin();
        if (S.me.role !== 'Driver' && S.me.role !== 'Director') {
          $('#boot').hidden = true;
          root.innerHTML = '<div class="login"><div class="box"><div class="mark big">LEG</div><h1>This is the driver app</h1><p>Your login (' + esc(S.me.role) + ') uses the office app.</p><a class="btn y block" href="../">Open the office app</a>' +
            '<button class="btn ghost block" type="button" id="pout" style="margin-top:10px;background:transparent;color:#fff;border-color:#2c3a30">Sign out</button></div></div>';
          $('#pout').onclick = signOut; return;
        }
        return load().then(function () { $('#boot').hidden = true; render(); });
      });
    }).catch(function (e) { showLogin(plainErr(e)); });
  }
  function load() {
    return sb.rpc('leg_driver_info').then(function (r) {
      if (r.error) throw r.error; S.info = r.data || {};
      return sb.rpc('leg_driver_jobs', { p_date: today() });
    }).then(function (r) { if (r.error) throw r.error; S.jobs = r.data || []; });
  }
  function job(id) { return S.jobs.filter(function (j) { return j.id === id; })[0]; }

  /* ------------------------------------------------------------ screens */
  function top() {
    var lo = S.info && S.info.lorry;
    return '<div class="top"><span class="mark">LEG</span><div class="t"><div class="n">' + esc(lo ? lo.reg : 'Driver') + pill() + '</div><div class="s">' + esc(S.me.name) + (lo && lo.name ? ' · ' + esc(lo.name) : '') + '</div></div>' +
      '<button class="who" id="dref" title="Check for new jobs">Refresh</button></div>';
  }
  function route() { var h = location.hash.replace(/^#\/?/, '').split('/'); return { name: h[0] || 'list', id: h[1] || '' }; }
  function render() {
    if (!S.me) return showLogin();
    var r = route();
    if (r.name === 'done' && job(r.id) && job(r.id).status !== 'Done') return viewDone(job(r.id));
    viewList();
  }
  window.addEventListener('hashchange', function () { if (S.info) render(); });
  document.addEventListener('visibilitychange', function () {
    if (document.visibilityState === 'visible' && S.info && route().name === 'list') load().then(render).catch(function () { });
  });

  function mapUrl(j) { return 'https://www.google.com/maps/dir/?api=1&destination=' + encodeURIComponent([j.site_address, j.site_postcode].filter(Boolean).join(', ')); }
  function jobCard(j, i, cur) {
    var done = j.status === 'Done', otw = j.drive_status === 'On the way';
    return '<div class="card dj' + (done ? ' done' : '') + (cur ? ' cur' : '') + '" data-job="' + j.id + '" data-no="' + esc(j.order_no) + '">' +
      '<div class="dj-top"><span class="dj-no">' + (i + 1) + '</span><span class="size dj-size">' + esc(j.size) + '</span><div class="dj-what"><div class="dj-svc">' + esc(j.service) + '</div><div class="muted">' + esc(j.slot === 'Any' ? 'Any time' : j.slot) + ' · #' + esc(j.order_no) + '</div></div>' +
      (done ? '<span class="pill g">' + esc(j.drive_status || 'Done') + '</span>' : otw ? '<span class="pill k">On the way</span>' : '') + '</div>' +
      '<div class="dj-addr">' + esc(j.site_address) + (j.site_postcode ? '<b> ' + esc(j.site_postcode) + '</b>' : '') + '</div>' +
      '<div class="muted small">' + esc(j.customer) + (j.placement === 'Road' ? ' · On the road' + (j.permit ? ' (permit)' : '') : '') + (j.waste_type ? ' · ' + esc(j.waste_type) : '') + '</div>' +
      (j.site_notes ? '<div class="dj-notes">' + esc(j.site_notes) + '</div>' : '') +
      (done ? '<div class="muted small" style="margin-top:8px">' + (j.signed_by ? 'Signed by ' + esc(j.signed_by) : 'Done') + (j.completed_at ? ' at ' + esc(new Date(j.completed_at).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })) : '') + '</div>' :
        '<div class="dj-btns"><a class="btn ghost" target="_blank" rel="noopener" href="' + esc(mapUrl(j)) + '">Navigate</a>' +
        (j.phone ? '<a class="btn ghost" href="tel:' + esc(String(j.phone).replace(/[^0-9+]/g, '')) + '">Call ' + esc(j.contact || 'site') + '</a>' : '') + '</div>' +
        '<div class="dj-btns">' + (otw ? '<a class="btn y big" href="#/done/' + j.id + '" data-done="' + j.id + '">Done</a>' : '<button class="btn big" data-go="' + j.id + '">On my way</button><a class="btn ghost" href="#/done/' + j.id + '" data-done="' + j.id + '">Done</a>') + '</div>') +
      '</div>';
  }
  function viewList() {
    var left = S.jobs.filter(function (j) { return j.status !== 'Done'; });
    var cur = (left.filter(function (j) { return j.drive_status === 'On the way'; })[0] || left[0] || {}).id;
    var lo = S.info && S.info.lorry;
    root.innerHTML = top() + '<div class="main drv-main"><h2>Today, ' + esc(ukDay(today())) + '</h2>' +
      '<p class="muted small" style="margin-top:-8px">' + (S.jobs.length ? left.length + ' of ' + S.jobs.length + ' left' : '') + (lo ? '' : (S.jobs.length ? ' · ' : '') + 'You are not on a lorry yet, so this shows every job today.') + '</p>' +
      (S.jobs.length ? S.jobs.map(function (j, i) { return jobCard(j, i, j.id === cur); }).join('') : '<div class="card empty">No jobs for you today. Pull Refresh if the office has just added some.</div>') +
      '<button class="btn ghost block" id="dout" style="margin-top:20px">Sign out</button></div>';
    $('#dout').onclick = signOut;
    $('#dref').onclick = function () { var b = this; b.disabled = true; load().then(function () { toast('Up to date'); render(); }).catch(function (e) { b.disabled = false; toast(plainErr(e), true); }); };
    $$('[data-go]').forEach(function (b) {
      b.onclick = function () {
        b.disabled = true; b.textContent = 'Saving...';
        sb.rpc('leg_driver_start', { p_order: b.dataset.go }).then(function (r) {
          if (r.error) throw r.error;
          return load().then(function () {
            var j = job(b.dataset.go), ok = j && (j.drive_status === 'On the way' || j.status === 'Done');
            toast(ok ? 'On your way. The office can see it.' : 'Check it, that did not save', !ok); render();
          });
        }).catch(function (e) { b.disabled = false; b.textContent = 'On my way'; toast(plainErr(e), true); });
      };
    });
  }

  /* ------------------------------------------------------------ Done: photo, signature, name, note */
  function viewDone(j) {
    var F = S.form[j.id] = S.form[j.id] || { photos: [], sig: null, name: j.contact || '', note: '' };
    var oc = OUTCOME[j.service] || 'Done';
    root.innerHTML = top() + '<div class="main drv-main"><a class="back" href="#/">&larr; Today\'s jobs</a>' +
      '<div class="row" style="margin-bottom:10px"><span class="size dj-size">' + esc(j.size) + '</span><div><div class="dj-svc">' + esc(j.service) + '</div><div class="muted small">' + esc(j.site_address) + ' ' + esc(j.site_postcode || '') + '</div></div></div>' +
      '<form id="df" class="card f" novalidate>' +
      '<div><label>What happened</label><div class="seg"><button type="button" class="on" id="doc">' + esc(oc) + '</button></div></div>' +
      '<div><label>Photos (optional)</label><label class="btn ghost block" for="dph">Take a photo</label><input id="dph" type="file" accept="image/*" capture="environment" hidden><div class="dphotos" id="dphotos"></div></div>' +
      '<div><label>Customer signature</label><canvas id="dsig" class="dsig" aria-label="Sign here"></canvas><div class="row sp"><span class="muted small">Sign in the box with a finger</span><button type="button" class="btn sm ghost" id="dclr">Clear</button></div></div>' +
      '<div><label for="dname">Signed by</label><input id="dname" autocomplete="off" value="' + esc(F.name) + '" placeholder="Their name"></div>' +
      '<div><label for="dnote">Note (optional)</label><textarea id="dnote" placeholder="Anything the office should know">' + esc(F.note) + '</textarea></div>' +
      '<div class="formerr" id="derr" hidden></div>' +
      '<button class="btn y big block" type="submit" id="dsave">' + esc(oc) + ': job done</button></form></div>';
    $('#dref').onclick = function () { location.hash = '#/'; };
    $('#dname').oninput = function () { F.name = this.value; };
    $('#dnote').oninput = function () { F.note = this.value; };
    drawPhotos(F);
    $('#dph').onchange = function () {
      var f = this.files && this.files[0]; this.value = '';
      if (!f) return;
      if (F.photos.length >= 6) return toast('Six photos at most.', true);
      shrink(f).then(function (d) { F.photos.push(d); drawPhotos(F); }).catch(function () { toast('That photo could not be read. Try again.', true); });
    };
    var spad = sigPad($("#dsig"), F);
    $("#dclr").onclick = function () { spad.clear(); };
    $('#df').onsubmit = function (e) {
      e.preventDefault();
      var err = $('#derr'), name = $('#dname').value.trim(), b = $('#dsave');
      if (F.sig && !name) { err.textContent = 'Put in the name of who signed.'; err.hidden = false; $('#dname').focus(); return; }
      if (b.disabled) return;
      b.disabled = true; b.textContent = 'Saving...'; err.hidden = true;
      sb.rpc('leg_driver_complete', { p_order: j.id, p_signed_by: name || null, p_note: $('#dnote').value.trim() || null, p_signature: F.sig, p_photos: F.photos.length ? F.photos : null }).then(function (r) {
        if (r.error) throw r.error;
        return load().then(function () {
          var back = job(j.id), ok = back && back.status === 'Done';
          if (ok) delete S.form[j.id];
          toast(ok ? oc + '. Job done.' : 'Check it, the job does not show as done', !ok);
          location.hash = '#/'; render();
        });
      }).catch(function (e2) { b.disabled = false; b.textContent = oc + ': job done'; err.textContent = plainErr(e2); err.hidden = false; err.scrollIntoView({ block: 'center' }); });
    };
  }
  function drawPhotos(F) {
    var el = $('#dphotos'); if (!el) return;
    el.innerHTML = F.photos.map(function (p, i) { return '<div class="dphoto"><img alt="Photo ' + (i + 1) + '" src="' + p + '"><button type="button" data-rm="' + i + '" aria-label="Remove photo">&times;</button></div>'; }).join('');
    $$('[data-rm]', el).forEach(function (b) { b.onclick = function () { F.photos.splice(+b.dataset.rm, 1); drawPhotos(F); }; });
  }
  // photos go up small: longest side 1280px, JPEG
  function shrink(file) {
    return new Promise(function (ok, bad) {
      var rd = new FileReader();
      rd.onerror = bad;
      rd.onload = function () {
        var im = new Image();
        im.onerror = bad;
        im.onload = function () {
          var k = Math.min(1, 1280 / Math.max(im.width, im.height)), c = document.createElement('canvas');
          c.width = Math.max(1, Math.round(im.width * k)); c.height = Math.max(1, Math.round(im.height * k));
          var g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(im, 0, 0, c.width, c.height);
          var d = c.toDataURL('image/jpeg', 0.7);
          if (d.length > 1500000) d = c.toDataURL('image/jpeg', 0.5);
          ok(d);
        };
        im.src = rd.result;
      };
      rd.readAsDataURL(file);
    });
  }
  function sigPad(cv, F) {
    var ratio = Math.min(2, window.devicePixelRatio || 1), w = cv.clientWidth || 320, h = cv.clientHeight || 180;
    cv.width = Math.round(w * ratio); cv.height = Math.round(h * ratio);
    var g = cv.getContext('2d'); g.scale(ratio, ratio); g.lineWidth = 2.4; g.lineCap = 'round'; g.lineJoin = 'round'; g.strokeStyle = '#0f1712';
    if (F.sig) { var im = new Image(); im.onload = function () { g.drawImage(im, 0, 0, w, h); }; im.src = F.sig; }
    var down = false, last = null;
    function pt(e) { var r = cv.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; }
    cv.addEventListener('pointerdown', function (e) { e.preventDefault(); down = true; last = pt(e); try { cv.setPointerCapture(e.pointerId); } catch (x) { } g.beginPath(); g.arc(last.x, last.y, 1.2, 0, 7); g.fill(); });
    cv.addEventListener('pointermove', function (e) { if (!down) return; e.preventDefault(); var p = pt(e); g.beginPath(); g.moveTo(last.x, last.y); g.lineTo(p.x, p.y); g.stroke(); last = p; });
    function up() { if (!down) return; down = false; F.sig = cv.toDataURL('image/png'); }
    cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up); cv.addEventListener('pointerleave', up);
    return { clear: function () { g.clearRect(0, 0, w, h); F.sig = null; } };
  }

  /* ------------------------------------------------------------ go */
  if (!CFG.url || !CFG.key) { $('#boot').hidden = true; root.innerHTML = '<div class="login"><div class="box"><h1>Not set up yet</h1></div></div>'; return; }
  sb.auth.onAuthStateChange(function (ev) { if (ev === 'SIGNED_OUT' && S.me) { S.me = null; showLogin('You have been signed out.'); } });
  start();
})();
