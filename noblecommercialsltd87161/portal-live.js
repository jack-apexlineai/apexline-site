/* Noble customer portal (live). Each customer firm signs in with the username and PIN the workshop office gave
   them and sees only their own lorries, what is due, where each job is, extra work waiting on their OK and what
   they owe. They can book lorries in on days with room and report problems. Everything goes through the
   workshop's own server (portal_* functions), which only ever touches that customer's firm.
   PORTAL_ON stays false until it has been tested and George says go: until then the page says it is coming. */
(function () {
  var PORTAL_ON = true;
  var URL = 'https://gqndktkpasendasoeiqc.supabase.co', KEY = 'sb_publishable_ELTVLRtrOaDfnoNx0QTbMQ_3-Rnh9mB';
  var $ = function (id) { return document.getElementById(id); };
  var V = $('pv');
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function money(n) { return '£' + (Math.round((+n || 0) * 100) / 100).toLocaleString('en-GB', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); }
  function parse(iso) { var p = String(iso || '').slice(0, 10).split('-'); return new Date(+p[0], +p[1] - 1, +p[2]); }
  function iso(d) { return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
  function today() { return iso(new Date(new Date().toLocaleString('en-US', { timeZone: 'Europe/London' }))); }
  function addDays(s, n) { var d = parse(s); d.setDate(d.getDate() + n); return iso(d); }
  function days(a, b) { return Math.round((parse(b) - parse(a)) / 864e5); }
  function dayLabel(s) { return s ? parse(s).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' }) : ''; }
  function dateUK(s) { return s ? parse(s).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : ''; }
  function toast(msg, kind) {
    var w = document.querySelector('.toasts'), t = document.createElement('div');
    t.className = 'toast ' + (kind || ''); t.textContent = msg; w.appendChild(t);
    setTimeout(function () { t.remove(); }, 5000);
  }

  if (!PORTAL_ON && !window.PORTAL_TEST) {
    V.innerHTML = '<div class="pl-login"><div class="card"><div class="pl-brand"><img src="brand/noble-badge.png" alt=""><h1>Customer portal</h1></div>' +
      '<p class="hint" style="text-align:center;font-size:14px">Coming soon. Until then, ring or email the workshop to book in or ask about a job.</p></div></div>';
    return;
  }

  /* View as customer (22 Dec, George: see what a customer sees on the portal "before he starts finding faults", without touching
     their login). Opened from the office (Customers, the customer, View the portal as them), owner only: portal.html?preview=<id>.
     It uses the owner's own office sign in on this computer (never the firm's login, PIN or password), asks the same portal
     functions for that firm (the server allows it to the owner only: Workshop/sql/noble_portal_preview.sql), and is read only:
     booking, approving, reporting and PINs are never sent. */
  var PREVIEW = (function () { var m = /[?&]preview=([^&#]+)/.exec(location.search); return m ? decodeURIComponent(m[1]) : ''; })();
  var sb;
  if (PREVIEW) {
    var tok = '';
    try { var ss = JSON.parse(localStorage.getItem('noble:auth:office') || 'null'); tok = (ss && (ss.access_token || (ss.currentSession && ss.currentSession.access_token))) || ''; } catch (e) { tok = ''; }
    if (!tok) {
      V.innerHTML = '<div class="pl-login"><div class="card"><div class="pl-brand"><img src="brand/noble-badge.png" alt=""><h1>Preview</h1></div>' +
        '<p class="hint" style="text-align:center;font-size:15px">Open the preview from the office on this computer, signed in as the owner: Customers, the customer, View the portal as them.</p></div></div>';
      return;
    }
    sb = window.supabase.createClient(URL, KEY, { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false }, global: { headers: { Authorization: 'Bearer ' + tok, 'x-portal-preview': PREVIEW } } });
    var rpc0 = sb.rpc.bind(sb), READ = { portal_data: 1, portal_history: 1, portal_sheets: 1, portal_sheet: 1 };
    sb.rpc = function (n, a) {
      if (READ[n]) return rpc0(n, a);
      toast('Preview: nothing is sent. This is only what they see.', 'bad');
      return Promise.resolve({ data: { ok: false, reason: 'Preview, read only: nothing was sent.' }, error: null });
    };
  } else sb = window.supabase.createClient(URL, KEY, { auth: { persistSession: true, autoRefreshToken: true, storageKey: 'noble:portal', detectSessionInUrl: false } });
  var D = null, tab = 'lorries', startPin = '', busy = false;
  /* the lorry page (Schedule, Documents and timeline, Vehicle details) or the fleet calendar, on My lorries; LQ the registration search */
  function newLV(vid, fleet) { return { vid: vid, fleet: fleet, cal: { tab: 'sched', view: vid ? 'year' : 'month', year: 0, month: '', day: '', filter: 'all' } }; }
  var LV = newLV('', false), LQ = '';
  var bk = { sel: {}, date: '', time: '08:00', note: '', done: '' };
  var rp = { vid: '', newReg: '', chips: [], desc: '', photos: [], drive: true, date: '', time: '08:00', addr: '', who: '', urg: 'soon', done: '' };
  var TIMES = ['07:30', '08:00', '08:30', '09:00', '09:30', '10:00'];
  var CHIPS = ['Brakes', 'Lights', 'Tyres', 'Air leak', 'Warning light', 'Engine or gearbox', 'Hydraulics', 'Bodywork', 'Tail lift', 'Other'];
  var DUE = [['nextPmi', 'PMI'], ['annualTest', 'MOT'], ['brakeTest', 'Brake test'], ['tacho', 'Tacho'], ['loler', 'LOLER']];
  var OPEN = ['booked', 'in_bay', 'in_progress', 'waiting_parts', 'waiting_auth', 'qc'];
  function status(j) {
    if (j.requested && j.status === 'booked') return ['Requested: the workshop will confirm', 'warn'];
    return ({ booked: ['Booked in', 'go'], in_bay: ['In the workshop', 'go'], in_progress: ['Being worked on', 'go'], waiting_parts: ['Waiting on parts', 'warn'],
      waiting_auth: ['Waiting on your OK', 'bad'], qc: ['Finished, final checks', 'ok'], done: ['Done', 'ok'] })[j.status] || [j.status || '', ''];
  }
  function veh(id) { return (D.allVehicles || D.vehicles || []).filter(function (v) { return v.id === id; })[0] || {}; }
  function brand(w) {
    var c = /^#[0-9a-f]{6}$/i.test(w.brand || '') ? w.brand : '#B3262B', r = document.documentElement.style;
    r.setProperty('--brand', c); r.setProperty('--brand-fill-l', c); r.setProperty('--brand-on-l', '#fff'); r.setProperty('--brand-ink-l', c); r.setProperty('--brand-l', c + '1A');
    document.title = 'Customer portal · ' + (w.name || 'Workshop');
  }
  function logo(w) { return '<img src="' + esc(/^brand\/[a-z0-9._-]+$/i.test(w.logo || '') ? w.logo : 'brand/noble-badge.png') + '" alt="">'; }

  /* ---------------- sign in ---------------- */
  /* 11 Dec, George: "select their company like Quick Skips and then just type in their PIN". No list of firms anywhere (anyone
     with the link would see every customer): each firm gets its own link, portal.html?f=<username>, and the phone remembers the
     firm after the first sign in. Either way they only type the PIN. The username form is still there for anyone else.
     Same portal-login function, same PIN lockout and rate limits. */
  var FORCE_FORM = false;
  function presetUser() {
    var f = ''; try { f = (new URLSearchParams(location.search).get('f') || '').trim().toLowerCase(); } catch (e) { }
    if (/^[a-z0-9.]{3,40}$/.test(f)) return f;
    try { var u = (localStorage.getItem('noble:portal:user') || '').trim().toLowerCase(); return /^[a-z0-9.]{3,40}$/.test(u) ? u : ''; } catch (e) { return ''; }
  }
  function rememberedFirm(u) {
    try { var x = JSON.parse(localStorage.getItem('noble:portal:firm') || 'null'); return x && x.u === u && x.n ? String(x.n) : ''; } catch (e) { return ''; }
  }
  function loginView(err) {
    var pre = FORCE_FORM ? '' : presetUser();
    if (pre) return pinOnlyView(pre, err);
    V.innerHTML = '<div class="pl-login"><div class="card"><div class="pl-brand"><img src="brand/noble-badge.png" alt=""><h1>Customer portal</h1>' +
      '<div class="hint">Sign in with the username and PIN the workshop gave you.</div></div>' +
      '<label class="f"><span class="lb">Username</span><input class="in" id="lu" autocomplete="username" autocapitalize="none" spellcheck="false"></label>' +
      '<label class="f"><span class="lb">PIN</span><input class="in" id="lp" type="password" inputmode="numeric" maxlength="4" autocomplete="current-password"></label>' +
      '<div class="pl-err" id="le">' + esc(err || '') + '</div><button class="btn pbig" id="lg">Sign in</button>' +
      '<p class="hint" style="margin-top:14px;text-align:center">Forgotten your PIN? Ring the workshop and they will give you a new one.</p></div></div>';
    try { $('lu').value = localStorage.getItem('noble:portal:user') || ''; } catch (e) { }
    ($('lu').value ? $('lp') : $('lu')).focus();
    var go = function () {
      if (busy) return;
      var u = $('lu').value.trim(), p = $('lp').value.trim();
      if (!u || !/^\d{4}$/.test(p)) { $('le').textContent = 'Put in your username and your 4 digit PIN.'; return; }
      FORCE_FORM = false; signIn(u, p);
    };
    $('lg').onclick = go;
    $('lp').onkeydown = function (e) { if (e.key === 'Enter') go(); };
  }
  /* the firm is already known (its own link, or this phone signed in before): just the PIN */
  function pinOnlyView(u, err) {
    var firm = rememberedFirm(u);
    V.innerHTML = '<div class="pl-login"><div class="card"><div class="pl-brand"><img src="brand/noble-badge.png" alt="">' +
      '<h1 id="lfirm">' + esc(firm || 'Customer portal') + '</h1><div class="hint">' + (firm ? '' : 'Account <b>' + esc(u) + '</b>. ') + 'Type your 4 digit PIN.</div></div>' +
      '<label class="f"><span class="lb">PIN</span><input class="in pl-pin" id="lp" type="password" inputmode="numeric" pattern="[0-9]*" maxlength="4" autocomplete="current-password" aria-label="Your 4 digit PIN"></label>' +
      '<input type="hidden" id="lu" value="' + esc(u) + '">' +
      '<div class="pl-err" id="le">' + esc(err || '') + '</div><button class="btn pbig" id="lg">Sign in</button>' +
      '<p class="hint" style="margin-top:14px;text-align:center"><button type="button" class="lnk" id="lother">Not ' + esc(firm || u) + '? Sign in with a username</button></p>' +
      '<p class="hint" style="margin-top:6px;text-align:center">Forgotten your PIN? Ring the workshop and they will give you a new one.</p></div></div>';
    $('lp').focus();
    var go = function () {
      if (busy) return;
      var p = $('lp').value.trim();
      if (!/^\d{4}$/.test(p)) { $('le').textContent = 'Your PIN is 4 numbers.'; return; }
      signIn(u, p);
    };
    $('lg').onclick = go;
    $('lp').onkeydown = function (e) { if (e.key === 'Enter') go(); };
    $('lp').oninput = function () { this.value = this.value.replace(/\D/g, '').slice(0, 4); if (this.value.length === 4) go(); };   // the 4th number signs in
    $('lother').onclick = function () { FORCE_FORM = true; try { localStorage.removeItem('noble:portal:user'); localStorage.removeItem('noble:portal:firm'); } catch (e) { } loginView(); };
  }
  function signIn(u, p) {
      busy = true; $('lg').disabled = true; $('lg').textContent = 'Signing in...';
      sb.functions.invoke('portal-login', { body: { username: u, pin: p } }).then(function (r) {
        var d = r && r.data;
        if (!d || !d.ok) throw new Error((d && d.reason) || 'Sign in is not working right now. Try again in a minute.');
        try { localStorage.setItem('noble:portal:user', u); } catch (e) { }
        return sb.auth.verifyOtp({ token_hash: d.token_hash, type: 'magiclink' }).then(function (v) {
          if (v.error) throw new Error('Sign in is not working right now. Try again in a minute.');
          busy = false;
          if (d.must_change) { startPin = p; pinView(); } else load();
        });
      }).catch(function (e) { busy = false; if ($('lg')) { $('lg').disabled = false; $('lg').textContent = 'Sign in'; } if ($('le')) $('le').textContent = e.message; if ($('lp')) { $('lp').value = ''; $('lp').focus(); } });
  }
  function pinView(err) {
    V.innerHTML = '<div class="pl-login"><div class="card"><div class="pl-brand"><img src="brand/noble-badge.png" alt=""><h1>Choose your own PIN</h1>' +
      '<div class="hint">4 numbers only you know. Not 1234, 0000 or a pattern.</div></div>' +
      (startPin ? '' : '<label class="f"><span class="lb">The PIN you were given</span><input class="in" id="po" type="password" inputmode="numeric" maxlength="4"></label>') +
      '<label class="f"><span class="lb">New PIN</span><input class="in" id="pn" type="password" inputmode="numeric" maxlength="4"></label>' +
      '<label class="f"><span class="lb">New PIN again</span><input class="in" id="pn2" type="password" inputmode="numeric" maxlength="4"></label>' +
      '<div class="pl-err" id="pe">' + esc(err || '') + '</div><button class="btn pbig" id="pg">Save my PIN</button></div></div>';
    $('pg').onclick = function () {
      var o = startPin || ($('po') ? $('po').value.trim() : ''), a = $('pn').value.trim(), b = $('pn2').value.trim();
      if (!/^\d{4}$/.test(a)) { $('pe').textContent = 'Your PIN is 4 numbers.'; return; }
      if (a !== b) { $('pe').textContent = 'The two PINs are not the same.'; return; }
      $('pg').disabled = true;
      sb.rpc('portal_set_pin', { p_old: o, p_new: a }).then(function (r) {
        var d = r.data;
        if (!d || !d.ok) { $('pg').disabled = false; $('pe').textContent = (d && d.reason) || 'That did not work. Try again.'; return; }
        startPin = ''; toast('PIN saved.', 'ok'); load();
      });
    };
  }
  function signOut() { sb.auth.signOut().then(function () { D = null; RS = { list: null, docs: [], at: 0, q: '', err: '', busy: false }; LV = newLV('', false); LQ = ''; HS = { list: null, busy: false, at: 0 }; closeSheet(); loginView(); }); }

  /* ---------------- data ---------------- */
  function load(quiet) {
    return sb.rpc('portal_data').then(function (r) {
      var d = r.data;
      if (!d || !d.ok) {
        if (PREVIEW) { V.innerHTML = '<div class="pl-login"><div class="card"><div class="pl-brand"><img src="brand/noble-badge.png" alt=""><h1>Preview</h1></div><p class="hint" style="text-align:center;font-size:15px">The preview did not open. It is for the owner, signed in to the office on this computer: open it again from the customer. If it still does not open, the server needs its preview update.</p></div></div>'; return; }
        if (d && d.code === 'set_pin') { pinView(); return; }
        if (!quiet || !D) loginView(d && d.code === 'signin' ? '' : 'Could not load your account. Try again in a minute.');
        return;
      }
      D = d; brand(d.workshop || {});
      d.allVehicles = d.vehicles || []; d.vehicles = d.allVehicles.filter(function (v) { return !v.sold; });   // sold: off their lists, its invoices still show the reg
      if (!PREVIEW) try { if (d.me && d.me.username && d.firm && d.firm.name) localStorage.setItem('noble:portal:firm', JSON.stringify({ u: String(d.me.username).toLowerCase(), n: d.firm.name })); } catch (e) { }
      var a = document.activeElement;
      if (quiet && a && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName)) return;   // never under someone typing
      render();
    }, function () { if (!quiet) loginView('No signal. Try again when you have signal.'); });
  }
  setInterval(function () { if (D && document.visibilityState === 'visible') load(true); }, 60000);
  document.addEventListener('visibilitychange', function () { if (D && document.visibilityState === 'visible') load(true); });

  /* ---------------- the account ---------------- */
  function waiting() { return (D.approvals || []).filter(function (a) { return a.status === 'Sent' || a.status === 'Draft'; }); }
  function openJobs() { return (D.jobs || []).filter(function (j) { return OPEN.indexOf(j.status) >= 0; }); }
  function unpaid() { return (D.invoices || []).filter(function (i) { return !i.paid; }); }
  function render() {
    var w = D.workshop || {}, wa = waiting().length;
    var T = [['lorries', 'My lorries', ''], ['reports', 'Inspection reports', ''], ['jobs', 'Jobs', openJobs().length || ''], ['extra', 'Extra work', wa || ''], ['book', 'Book in', ''], ['report', 'Report a problem', ''], ['owe', 'What we owe', unpaid().length || '']];
    V.innerHTML = (PREVIEW ? '<div class="pnote" id="plPreview" style="border:3px solid #b45309;background:#fff7ed;font-size:16px"><b style="font-size:18px">Preview: what ' + esc(D.firm.name) + ' sees.</b> Read only: nothing you tap is sent. Their login and PIN are not touched.</div>' : '') +
      '<div class="ph">' + logo(w) + '<div class="t"><b>' + esc(D.firm.name) + '</b><span>' + esc(PREVIEW ? 'Preview for the owner' : D.me.name || D.me.username) + ' · ' + esc(w.name || '') + '</span></div>' +
      '<button class="btn alt sm" id="so">' + (PREVIEW ? 'Close preview' : 'Sign out') + '</button></div>' +
      (wa ? '<div class="pnote"><b>' + wa + ' job' + (wa > 1 ? 's are' : ' is') + ' waiting on your OK.</b> Nothing extra is done until you answer. <button class="lnk" data-t="extra">See it</button></div>' : '') +
      '<div class="ptabs" role="tablist">' + T.map(function (t) { return '<button role="tab" data-t="' + t[0] + '"' + (tab === t[0] ? ' class="on" aria-selected="true"' : '') + '>' + t[1] + (t[2] !== '' ? '<span class="n">' + t[2] + '</span>' : '') + '</button>'; }).join('') + '</div>' +
      '<div id="pb">' + ({ lorries: lorriesHtml, reports: reportsHtml, jobs: jobsHtml, extra: extraHtml, book: bookHtml, report: reportHtml, owe: oweHtml })[tab]() + '</div>' +
      '<div class="pfoot">' + esc(w.name || '') + (w.phone ? ' · ' + esc(w.phone) : '') + (w.email ? ' · ' + esc(w.email) : '') + '</div>';
    $('so').onclick = PREVIEW ? function () { window.close(); if (!window.closed) location.href = 'index.html'; } : signOut;
    document.querySelectorAll('[data-t]').forEach(function (b) { b.onclick = function () { if (b.dataset.t === 'lorries') LV = newLV('', false); tab = b.dataset.t; render(); window.scrollTo(0, 0); }; });
    ({ lorries: wireLorries, reports: wireReports, jobs: function () { }, extra: wireExtra, book: wireBook, report: wireReport, owe: function () { } })[tab]();
    document.querySelectorAll('.pthumbs img').forEach(function (im) { im.onclick = function () { var z = document.createElement('div'); z.className = 'pzoom'; z.innerHTML = '<img src="' + im.src + '" alt="">'; z.onclick = function () { z.remove(); }; document.body.appendChild(z); }; });
  }
  function dueChip(v, k) {
    var d = v[k[0]]; if (!d) return '';
    var n = days(today(), d), cls = n < 0 ? 'bad' : n <= 14 ? 'warn' : '';
    return '<span class="pill ' + cls + '">' + esc(k[1]) + ' ' + esc(parse(d).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })) + (n < 0 ? ', overdue' : '') + '</span>';
  }
  function lorriesHtml() {
    if (LV.vid && !veh(LV.vid).id) LV.vid = '';
    if (LV.vid || LV.fleet) return lorryPageHtml();
    /* the overview (29 Dec, George: in the workshop, booked in, overdue, jobs done), in place of the one In the workshop now list */
    return ovHtml() +
      '<div class="card"><div class="ch"><h2>Your lorries</h2><div class="sp"><span class="muted sm">' + D.vehicles.length + '</span></div></div>' +
      (D.vehicles.length ? '<button type="button" class="btn" id="plfleet" style="margin-bottom:12px">Calendar for all lorries</button>' +
        '<input class="plq" id="plq" type="search" placeholder="Search by registration" aria-label="Search by registration" autocomplete="off" autocapitalize="characters" spellcheck="false" value="' + esc(LQ) + '">' +
        '<div class="muted" id="plqn" hidden></div>' +
        '<div class="hint" style="margin-bottom:8px">Tap a lorry to see its schedule, its documents and its details.</div>' : '') +
      (D.vehicles.length ? D.vehicles.map(function (v) {
        return '<button type="button" class="plorry tap" data-plv="' + esc(v.id) + '" data-rk="' + esc(regKey(v.reg) + ' ' + regKey(v.fleetNo)) + '"><span class="cal">Open ›</span><div class="r1"><span class="reg">' + esc(v.reg || v.fleetNo || '') + '</span><b style="font-size:13.5px">' + esc(((v.make || '') + ' ' + (v.model || '')).trim() || 'Details to follow') + '</b>' +
          (v.vor ? '<span class="pill bad">off the road</span>' : '') + (v.needsCheck ? '<span class="pill">being checked</span>' : '') + '</div>' +
          '<div class="dues">' + (DUE.map(function (k) { return dueChip(v, k); }).join('') || '<span class="muted sm">No dates on file yet</span>') + '</div></button>';
      }).join('') : '<div class="muted">No lorries on your account yet. Ring the workshop to add them.</div>') + '</div>';
  }
  /* ---------------- a lorry's own calendar, or all of them (11 Dec, George: "go on to each individual lorry and get like a
     calendar view of when they're due their safety inspections"). Drawn by portal-cal.js from this firm's own data only. */
  function lorryPageHtml() {
    var v = LV.vid ? veh(LV.vid) : null;
    var head = v ? '<div class="plv-h"><span class="reg">' + esc(v.reg || v.fleetNo || '') + '</span><b>' + esc(((v.make || '') + ' ' + (v.model || '')).trim()) + '</b>' +
        (v.vor ? '<span class="pill bad">off the road</span>' : '') + '</div><div class="dues" style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:6px">' + DUE.map(function (k) { return dueChip(v, k); }).join('') + '</div>' +
        (v.noPmi ? '<div class="hint">No regular safety inspections are set for this one. Ring the workshop if it needs them.</div>' : +v.pmiWeeks ? '<div class="hint">Safety inspection every ' + (+v.pmiWeeks) + ' weeks.</div>' : '')
      : '<div class="hint">Every lorry on your account. Tap a lorry in a day to open its documents and reports, or a lorry in the list to open its own calendar.</div>';
    return '<div class="card"><div class="ch"><h2>' + (v ? 'Your lorry' : 'All lorries calendar') + '</h2><div class="sp"><button type="button" class="btn alt sm" id="plback">' + (v && LV.fleet ? 'All lorries calendar' : 'Back to my lorries') + '</button></div></div>' +
      head + '<div id="pcbox">' + lvCalHtml() + '</div></div>';
  }
  function lvCalData() {
    var vs = LV.vid ? [veh(LV.vid)] : (D.vehicles || []);
    return { today: today(), fleet: !LV.vid, phone: (D.workshop || {}).phone || '', compFrom: (D.workshop || {}).compFrom || '', vehicles: vs, jobs: D.jobs || [], sheets: RS.list || [], docs: RS.docs || [], history: HS.list || [],
      sheetsLoading: !RS.list, historyLoading: !HS.list };
  }
  function lvCalHtml() {
    if (!window.PortalCal) return '<div class="muted">The calendar could not load. Pull down to refresh.</div>';
    return PortalCal.page(LV.cal, lvCalData());
  }
  /* the work done before the move to this system (the old system's history), the firm's own lorries only (portal_history).
     If it cannot load, the page carries on without it */
  var HS = { list: null, busy: false, at: 0 };
  function loadHistory() {
    if (HS.busy || (HS.list && Date.now() - HS.at < 300000)) return;
    HS.busy = true;
    sb.rpc('portal_history').then(function (r) {
      HS.busy = false; var d = r && r.data;
      if (d && d.code === 'set_pin') { pinView(); return; }
      HS.list = d && d.ok && Array.isArray(d.history) ? d.history : (HS.list || []); HS.at = Date.now();
      if (tab === 'lorries' && LV.vid && $('pcbox')) lvDrawCal();
    }, function () { HS.busy = false; if (!HS.list) HS.list = []; if (tab === 'lorries' && LV.vid && $('pcbox')) lvDrawCal(); });
  }
  function lvDrawCal() { var b = $('pcbox'); if (!b) return; b.innerHTML = lvCalHtml(); lvWireCal(); }
  function lvWireCal() {
    if (!window.PortalCal) return;
    PortalCal.wire($('pcbox'), LV.cal, { redraw: lvDrawCal, sheet: function (j, k) { openSheet(j, k); }, doc: function (p, b) { openDoc(p, b); },
      veh: function (id) { var keep = LV.vid ? LV.fleetCal : LV.cal; LV = newLV(id, true); LV.fleetCal = keep; render(); window.scrollTo(0, 0); },
      docs: function (id, month) {
        if (LV.vid) { LV.cal.tab = 'docs'; LV.cal.back = month; LV.cal.backSelf = true; LV.cal.filter = 'all'; lvDrawCal(); window.scrollTo(0, 0); return; }
        var keep = LV.cal; LV = newLV(id, true); LV.fleetCal = keep; LV.cal.tab = 'docs'; LV.cal.back = month; render(); window.scrollTo(0, 0);
      },
      back: function () {
        if (!LV.vid || LV.cal.backSelf || !LV.fleetCal || !LV.fleet) return false;
        LV = { vid: '', fleet: true, cal: LV.fleetCal }; LV.cal.day = ''; render(); window.scrollTo(0, 0); return true;
      },
      book: function (list) { bookFrom(list); } });
  }
  /* "Book it in" on the calendar: open Book in with those lorries ticked and the right job picked */
  function bookFrom(list) {
    var ok = (D.types || []).map(function (t) { return t.type; });
    bk.sel = {}; bk.date = ''; bk.done = '';
    list.forEach(function (x) { if (veh(x.vid).id) bk.sel[x.vid] = ok.indexOf(x.type) >= 0 ? x.type : suggest(veh(x.vid)); });
    tab = 'book'; render(); window.scrollTo(0, 0);
  }
  var OV = { pick: 'shop' };
  function ovData() { return { today: today(), compFrom: (D.workshop || {}).compFrom || '', vehicles: D.vehicles || [], jobs: D.jobs || [], statusOf: status, typeOf: function (j) { return j.tfType || j.type; } }; }
  function ovHtml() { return window.PortalOverview ? PortalOverview.html(OV, ovData()) : ''; }
  function ovWire() {
    if (!window.PortalOverview) return;
    PortalOverview.wire($('pOverview'), OV, { redraw: function () { var b = $('pOverview'); if (!b) return; b.outerHTML = ovHtml(); ovWire(); }, book: function (list) { bookFrom(list); } });
  }
  function wireLorries() {
    ovWire();
    document.querySelectorAll('[data-plv]').forEach(function (b) { b.onclick = function () { LV = newLV(b.dataset.plv, false); render(); window.scrollTo(0, 0); }; });
    if ($('plfleet')) $('plfleet').onclick = function () { LV = newLV('', true); render(); window.scrollTo(0, 0); };
    if ($('plback')) $('plback').onclick = function () {
      var keep = LV.vid && LV.fleet ? LV.fleetCal : null;
      LV = newLV('', !!(LV.vid && LV.fleet));
      if (keep) { LV.cal = keep; LV.cal.day = ''; }   // back to the all lorries calendar on the month it was on
      render(); window.scrollTo(0, 0);
    };
    if ($('pcbox')) { lvWireCal(); loadReports(); if (LV.vid) loadHistory(); }
    var q = $('plq');
    if (q) {
      var filter = function () {
        var k = regKey(q.value), shown = [];
        document.querySelectorAll('[data-rk]').forEach(function (b) { var on = !k || b.dataset.rk.indexOf(k) >= 0; b.hidden = !on; if (on) shown.push(b); });
        var n = $('plqn'); n.hidden = !k || shown.length > 0; n.textContent = k ? 'No lorry on your account with ' + q.value.trim().toUpperCase() + ' in the registration.' : '';
        return shown;
      };
      q.oninput = function () { LQ = q.value; filter(); };
      q.onkeydown = function (e) { if (e.key === 'Enter') { var sh = filter(); if (sh.length === 1) sh[0].click(); } };
      filter();
    }
  }
  function jobsHtml() {
    var list = (D.jobs || []);
    if (!list.length) return '<div class="card"><div class="muted">No jobs in the last four months.</div></div>';
    return '<div class="card"><div class="ch"><h2>Where each job is</h2></div>' + list.map(function (j) {
      var v = veh(j.vehicleId), s = status(j);
      return '<div class="prow"><span class="reg">' + esc(v.reg || '') + '</span><div class="m"><b>' + esc(j.tfType || j.type) + '</b><div>' + esc(dateUK(j.date)) + ' · ' + esc(j.no || '') + (j.orderNo ? ' · order ' + esc(j.orderNo) : '') + '</div></div><span class="pill ' + s[1] + '">' + esc(s[0]) + '</span></div>';
    }).join('') + '</div>';
  }
  /* ---------------- inspection reports (10 Dec: "Inspection reports is the main one customer will be after", George) ----------------
     Every signed sheet on the firm's own lorries, MOT step sheets too, and the brake test printouts the office has scanned in,
     newest first, found by registration. Each opens full screen and prints or saves as a PDF. Only ever this firm's: the server
     (portal_sheets, portal_sheet and the file store rule) checks the job and the lorry are theirs. */
  var RS = { list: null, docs: [], at: 0, q: '', err: '', busy: false };
  function regKey(s) { return String(s || '').replace(/\s+/g, '').toUpperCase(); }
  function loadReports(force) {
    if (RS.busy || (!force && RS.list && Date.now() - RS.at < 60000)) return;
    RS.busy = true;
    sb.rpc('portal_sheets').then(function (r) {
      RS.busy = false;
      var d = r.data;
      if (!d || !d.ok) { if (d && d.code === 'set_pin') { pinView(); return; } RS.err = (d && d.reason) || 'Could not load your reports. Try again in a minute.'; if (!RS.list) RS.list = []; }
      else { RS.list = d.sheets || []; RS.docs = d.docs || []; RS.at = Date.now(); RS.err = ''; }
      if (tab === 'reports' && $('psl')) { $('psl').innerHTML = reportRows(); wireRows(); }
      if (tab === 'lorries' && (LV.vid || LV.fleet) && $('pcbox')) lvDrawCal();
    }, function () { RS.busy = false; RS.err = 'No signal. Try again when you have signal.'; if (!RS.list) RS.list = []; if (tab === 'reports' && $('psl')) $('psl').innerHTML = reportRows(); });
  }
  function reportRows() {
    if (!RS.list) return '<div class="muted psempty">Loading your reports...</div>';
    var q = regKey(RS.q);
    var rows = RS.list.map(function (s) { return { k: 's', d: s.date || '', at: s.lockedAt || '', s: s }; })
      .concat(RS.docs.map(function (x) { return { k: 'd', d: x.date || '', at: '', s: x }; }))
      .filter(function (r) { return !q || regKey(r.s.reg).indexOf(q) >= 0; })
      .sort(function (a, b) { return b.d.localeCompare(a.d) || b.at.localeCompare(a.at) || ((b.s.step || 0) - (a.s.step || 0)); });
    if (!rows.length) return (RS.err ? '<div class="pl-err">' + esc(RS.err) + '</div>' : '') + '<div class="muted psempty">' + (q ? 'No reports for a lorry with ' + esc(RS.q.trim().toUpperCase()) + ' in the registration.'
      : 'No signed inspection reports yet. Reports signed off from 1 December 2026 show here. For anything older, ask the workshop.') + '</div>';
    return (RS.err ? '<div class="pl-err">' + esc(RS.err) + '</div>' : '') + '<div class="muted sm" style="margin-bottom:4px">' + rows.length + ' report' + (rows.length > 1 ? 's' : '') + ', newest first</div>' + rows.map(function (r) {
      var s = r.s;
      if (r.k === 'd') return '<button type="button" class="psrow" data-psdoc="' + esc(s.path) + '"><span class="reg">' + esc(s.reg || '') + '</span><div class="m"><b>' + esc(s.kind) + '</b><div>' + esc(dateUK(s.date)) + ' · PDF from the workshop</div></div>' +
        '<div class="pills"><span class="pill">PDF</span></div><span class="go" aria-hidden="true">›</span></button>';
      var pills = (s.notRoadworthy ? '<span class="pill bad">Not roadworthy</span>' : s.defects ? '<span class="pill warn">' + s.defects + ' defect' + (s.defects > 1 ? 's' : '') + '</span>' : '<span class="pill ok">No defects</span>') +
        (s.advisories ? '<span class="pill">' + s.advisories + ' advisor' + (s.advisories > 1 ? 'ies' : 'y') + '</span>' : '');
      return '<button type="button" class="psrow" data-psjob="' + esc(s.jobId) + '" data-pskey="' + esc(s.key) + '"><span class="reg">' + esc(s.reg || '') + '</span><div class="m"><b>' + esc(s.form) + (s.step ? ', MOT step ' + esc(s.step) + ' of 3' : '') + '</b>' +
        '<div>' + esc(dateUK(s.date)) + (window.isoWeekLabel && isoWeekLabel(s.date) ? ' · ' + esc(isoWeekLabel(s.date)) : '') + ' · ' + esc(s.no || '') + (s.inspector ? ' · ' + esc(s.inspector) : '') + '</div></div><div class="pills">' + pills + '</div><span class="go" aria-hidden="true">›</span></button>';
    }).join('');
  }
  function reportsHtml() {
    loadReports(false);
    return '<div class="card"><div class="ch"><h2>Inspection reports</h2></div>' +
      '<div class="hint" style="margin-bottom:10px">Every inspection the workshop has signed off on your lorries, with brake test printouts. Open one to read it, print it or save it as a PDF for the DVSA.</div>' +
      '<div class="psfilt"><input class="in" id="psq" type="search" inputmode="search" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="Type a registration" aria-label="Find a lorry by registration" list="psregs" value="' + esc(RS.q) + '">' +
      (RS.q ? '<button type="button" class="btn alt sm" id="psqx">Clear</button>' : '') + '</div>' +
      '<datalist id="psregs">' + (D.vehicles || []).map(function (v) { return '<option value="' + esc(v.reg || '') + '">'; }).join('') + '</datalist>' +
      '<div id="psl">' + reportRows() + '</div></div>';
  }
  function wireRows() {
    document.querySelectorAll('[data-psjob]').forEach(function (b) { b.onclick = function () { openSheet(b.dataset.psjob, +b.dataset.pskey || 0); }; });
    document.querySelectorAll('[data-psdoc]').forEach(function (b) { b.onclick = function () { openDoc(b.dataset.psdoc, b); }; });
  }
  function wireReports() {
    var q = $('psq');
    q.oninput = function () { RS.q = q.value; $('psl').innerHTML = reportRows(); wireRows(); var x = $('psqx'); if (!!RS.q !== !!x) { render(); var n = $('psq'); n.focus(); try { n.setSelectionRange(n.value.length, n.value.length); } catch (e) { } } };
    if ($('psqx')) $('psqx').onclick = function () { RS.q = ''; render(); };
    wireRows();
  }
  function fileUrl(path) {
    return sb.storage.from('job-docs').createSignedUrl(path, 300).then(function (r) { return (r && r.data && (r.data.signedUrl || r.data.signedURL)) || ''; }, function () { return ''; });
  }
  function openDoc(path, b) {
    var w = null; try { w = window.open('', '_blank'); } catch (e) { }   // opened now, inside the tap, so a phone does not block it
    b.disabled = true;
    fileUrl(path).then(function (u) {
      b.disabled = false;
      if (!u) { if (w) w.close(); toast('That printout could not be opened. Ask the workshop for a copy.', 'bad'); return; }
      if (w) w.location.href = u; else location.href = u;
    });
  }
  var sv = null;   // the report open now
  function closeSheet(fromBack) {
    var m = $('psv'); if (m) m.remove();
    document.body.classList.remove('psv-open');
    if (sv && sv.pushed && !fromBack) { sv.pushed = false; try { history.back(); } catch (e) { } }
    sv = null;
  }
  window.addEventListener('popstate', function () { if (sv) { sv.pushed = false; closeSheet(true); } });
  function openSheet(jobId, key) {
    var m = $('psv');
    if (!m) {
      m = document.createElement('div'); m.className = 'psv'; m.id = 'psv'; m.setAttribute('role', 'dialog'); m.setAttribute('aria-modal', 'true'); m.setAttribute('aria-label', 'Inspection report');
      document.body.appendChild(m); document.body.classList.add('psv-open');
      sv = { pushed: false };
      try { history.pushState({ psv: 1 }, ''); sv.pushed = true; } catch (e) { }
    }
    m.innerHTML = '<div class="psv-bar"><button type="button" class="btn alt sm" id="psvx">Back</button><div class="t">Inspection report</div></div><div class="psv-body"><div class="muted">Opening the report...</div></div>';
    $('psvx').onclick = function () { closeSheet(); };
    sb.rpc('portal_sheet', { p_job: jobId, p_key: key }).then(function (r) {
      var d = r.data;
      if (!$('psv')) return;
      if (!d || !d.ok) { m.querySelector('.psv-body').innerHTML = '<div class="pl-err">' + esc((d && d.reason) || 'That report could not be opened. Try again in a minute.') + '</div>'; return; }
      d.steps = (RS.list || []).filter(function (s) { return s.jobId === jobId && s.step; }).map(function (s) { return { key: +s.key, n: +s.step }; });
      if (d.steps.length < 2) d.steps = [];
      var title = PortalSheet.fileName(d);
      m.innerHTML = '<div class="psv-bar"><button type="button" class="btn alt sm" id="psvx">Back</button><div class="t">' + esc((d.inspection.formName || 'Safety inspection') + ' · ' + (d.vehicle.reg || '')) + '</div>' +
        '<button type="button" class="btn sm" id="psvp">Print or save PDF</button></div><div class="psv-body">' + PortalSheet.html(d) + '</div>';
      $('psvx').onclick = function () { closeSheet(); };
      PortalSheet.fill(m, fileUrl);
      m.querySelector('.psheet').onclick = function (e) {   // tap a photo to see it big, as on the office
        var im = e.target.closest && e.target.closest('img.thumb, img.psrp, img.psbpi');
        if (!im || !im.getAttribute('src')) return;
        var z = document.createElement('div'); z.className = 'pzoom'; z.setAttribute('role', 'button'); z.setAttribute('aria-label', 'Close the photo');
        z.innerHTML = '<img src="' + esc(im.getAttribute('src')) + '" alt="' + esc(im.alt || '') + '">'; z.onclick = function () { z.remove(); }; document.body.appendChild(z);
      };
      m.querySelectorAll('[data-pskey]').forEach(function (b) { b.onclick = function () { openSheet(jobId, +b.dataset.pskey); }; });
      m.scrollTop = 0;
      $('psvp').onclick = function () {
        var t0 = document.title, off = function () { document.title = t0; window.removeEventListener('afterprint', off); };
        document.title = title; window.addEventListener('afterprint', off);
        PortalSheet.whenLoaded(m, function () { window.print(); setTimeout(off, 1500); });
      };
    }, function () { if ($('psv')) m.querySelector('.psv-body').innerHTML = '<div class="pl-err">No signal. Try again when you have signal.</div>'; });
  }

  /* ---------------- extra work ---------------- */
  function extraHtml() {
    var list = D.approvals || [];
    if (!list.length) return '<div class="card"><div class="muted">Nothing has needed your OK.</div></div>';
    return list.map(function (a) {
      var v = veh(a.vehicleId), p = a.price || {}, open = a.status === 'Sent' || a.status === 'Draft';
      return '<div class="appr ' + (a.status === 'Approved' ? 'done' : a.status === 'Declined' ? 'no' : '') + '"><div class="ah"><div><h3>' + esc(a.title) + '</h3>' +
        '<div class="meta"><span class="reg" style="font-size:12px">' + esc(v.reg || '') + '</span> found by ' + esc(a.raisedBy || 'the workshop') + '</div></div>' +
        '<div class="sp"><span class="pill ' + (a.status === 'Approved' ? 'ok' : a.status === 'Declined' ? 'bad' : 'warn') + '">' + esc(open ? 'Needs your OK' : a.status) + '</span></div></div>' +
        (a.detail ? '<div class="det">' + esc(a.detail) + '</div>' : '') +
        ((a.photos || []).length ? '<div class="pthumbs">' + a.photos.slice(0, 6).map(function (s) { return /^data:image\//.test(s) || /^https:\/\//.test(s) ? '<img src="' + esc(s) + '" alt="What the fitter found">' : ''; }).join('') + '</div>' : '') +
        '<div class="pprice"><div><span>Labour' + (a.estHours ? ', ' + esc(a.estHours) + ' h' : '') + '</span><b>' + money(p.labour) + '</b></div>' +
        ((a.parts || []).length ? '<div><span>' + esc(a.parts.map(function (x) { return x.qty + ' x ' + x.name; }).join(', ')) + '</span><b>' + money(p.parts) + '</b></div>' : '') +
        '<div><span>Price before VAT</span><b>' + money(p.net) + '</b></div><div><span>VAT</span><b>' + money(p.vat) + '</b></div>' +
        '<div class="g"><span>Price with VAT</span><span>' + money(p.total) + '</span></div></div>' +
        (open ? '<div class="big2" style="margin-top:14px"><button class="bad" data-no="' + esc(a.id) + '">No, leave it</button><button class="ok" data-yes="' + esc(a.id) + '">Yes, do the work</button></div>'
          : '<div class="muted sm" style="margin-top:10px">' + esc(a.status) + (a.decidedBy ? ' by ' + esc(a.decidedBy) : '') + '</div>') + '</div>';
    }).join('');
  }
  function wireExtra() {
    var go = function (id, yes, b) {
      var a = (D.approvals || []).filter(function (x) { return x.id === id; })[0]; if (!a) return;
      if (!confirm((yes ? 'Go ahead with ' : 'Leave ') + a.title + '? ' + (yes ? money((a.price || {}).total) + ' with VAT.' : 'The fitter will put it back together as it was.'))) return;
      b.disabled = true;
      sb.rpc('portal_decide', { p_approval: id, p_yes: yes, p_note: '' }).then(function (r) {
        var d = r.data;
        if (!d || !d.ok) { b.disabled = false; toast((d && d.reason) || 'That did not go through. Try again.', 'bad'); return; }
        toast(yes ? 'Approved. The workshop has it now.' : 'Declined. The workshop has it now.', 'ok'); load();
      });
    };
    document.querySelectorAll('[data-yes]').forEach(function (b) { b.onclick = function () { go(b.dataset.yes, true, b); }; });
    document.querySelectorAll('[data-no]').forEach(function (b) { b.onclick = function () { go(b.dataset.no, false, b); }; });
  }
  /* ---------------- book in ---------------- */
  function typeHours(t) { var x = (D.types || []).filter(function (y) { return y.type === t; })[0]; return x ? +x.hours : 1.5; }
  function calHtml(sel, need, attr) {
    var list = D.days || [], first = list.length ? parse(list[0].date) : new Date(), lead = (first.getDay() + 6) % 7;
    var h = '<div class="pcal">' + ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map(function (d) { return '<div class="dw">' + d + '</div>'; }).join('');
    for (var i = 0; i < lead; i++) h += '<button class="gap" disabled></button>';
    list.forEach(function (d) {
      var full = !d.closed && d.free < Math.max(need, 0.5), off = d.closed || full, dt = parse(d.date);
      var lab = d.closed ? 'Closed' : full ? 'Full' : d.free >= 16 ? 'Room' : 'Filling';   // never hours: the portal's share of a day is the office's business
      h += '<button data-' + attr + '="' + d.date + '"' + (sel === d.date ? ' class="on"' : '') + (off ? ' disabled' : '') + ' aria-label="' + esc(dayLabel(d.date) + ', ' + (full ? 'Full, pick another day' : lab)) + '"><b>' + dt.getDate() + '</b><i>' +
        (dt.getDate() === 1 ? dt.toLocaleDateString('en-GB', { month: 'short' }) : lab) + '</i></button>';
    });
    return h + '</div>';
  }
  function suggest(v) {
    var best = null;
    DUE.forEach(function (k) { if (v[k[0]] && (k[0] === 'nextPmi' || k[0] === 'annualTest') && (!best || v[k[0]] < best.d)) best = { d: v[k[0]], t: k[0] === 'annualTest' ? 'MOT prep' : 'PMI' }; });
    return best ? best.t : 'PMI';
  }
  /* 11 Dec, the workshop office: "this used to give an estimate when booking a lorry in". It is what the office's own Book in
     shows: How long should it take, the workshop's standard time for the job (Settings, the same figures the office uses), as
     the office writes it ("1h 30m"). Time only: the office shows no price when it books in. */
  function dur(hours) { var m = Math.max(0, Math.round((+hours || 0) * 60)), h = Math.floor(m / 60), r = m % 60; return !h ? r + 'm' : r ? h + 'h ' + r + 'm' : h + 'h'; }
  function typeLabel(t) { var x = (D.types || []).filter(function (y) { return y.type === t; })[0]; return x ? x.label : t; }
  function estHtml(ids) {
    if (!ids.length) return '';
    var tot = ids.reduce(function (s, id) { return s + typeHours(bk.sel[id]); }, 0);
    return '<div class="pest" id="bkEst"><div class="pest-h">How long it should take</div>' + ids.map(function (id) {
        var v = veh(id);
        return '<div class="pest-r"><span class="reg">' + esc(v.reg || v.fleetNo || '') + '</span><span class="m">' + esc(typeLabel(bk.sel[id])) + '</span><b>' + esc(dur(typeHours(bk.sel[id]))) + '</b></div>';
      }).join('') +
      (ids.length > 1 ? '<div class="pest-r pest-t"><span class="m">Total</span><b>' + esc(dur(tot)) + '</b></div>' : '') +
      '<div class="muted sm">An estimate, from the workshop\'s standard time for the job. Any defects found are on top.</div></div>';
  }
  function bookHtml() {
    var ids = Object.keys(bk.sel), need = ids.reduce(function (s, id) { return s + typeHours(bk.sel[id]); }, 0);
    if (bk.date) { var dd = (D.days || []).filter(function (x) { return x.date === bk.date; })[0]; if (!dd || dd.closed || dd.free < need) bk.date = ''; }
    return (bk.done ? '<div class="pok">' + esc(bk.done) + '</div>' : '') +
      '<div class="card"><div class="ch"><h2>1. Which lorries</h2></div>' + (D.vehicles.length ? D.vehicles.map(function (v) {
        var on = !!bk.sel[v.id];
        return '<label class="pveh' + (on ? ' on' : '') + '"><input type="checkbox" data-bv="' + esc(v.id) + '"' + (on ? ' checked' : '') + '><div class="m"><span class="reg">' + esc(v.reg || '') + '</span> <span class="muted sm">' + esc(((v.make || '') + ' ' + (v.model || '')).trim()) + '</span>' +
          '<div class="dues" style="display:flex;gap:5px;flex-wrap:wrap;margin-top:6px">' + DUE.slice(0, 2).map(function (k) { return dueChip(v, k); }).join('') + '</div>' +
          (on ? '<select class="in" data-bt="' + esc(v.id) + '">' + (D.types || []).map(function (t) { return '<option value="' + esc(t.type) + '"' + (bk.sel[v.id] === t.type ? ' selected' : '') + '>' + esc(t.label) + '</option>'; }).join('') + '</select>' : '') + '</div></label>';
      }).join('') : '<div class="muted">No lorries on your account yet.</div>') + '</div>' +
      '<div class="card"><div class="ch"><h2>2. Pick a day</h2></div><div class="hint" style="margin-bottom:10px">' + (ids.length ? 'Tomorrow up to 8 weeks ahead. A day marked Full or Closed cannot be picked: pick another day.' : 'Pick lorries first.') + '</div>' + calHtml(bk.date, need, 'bd') + '</div>' +
      '<div class="card"><div class="ch"><h2>3. Drop off time</h2></div><div class="seg">' + TIMES.map(function (t) { return '<button data-btm="' + t + '"' + (bk.time === t ? ' class="on"' : '') + '>' + t + '</button>'; }).join('') + '</div>' +
      '<label class="f" style="margin-top:12px"><span class="lb">Anything the workshop should know (optional)</span><textarea class="in" id="bn" rows="2">' + esc(bk.note) + '</textarea></label>' +
      estHtml(ids) +
      '<button class="btn pbig" id="bgo"' + (ids.length && bk.date ? '' : ' disabled') + '>Request ' + (ids.length ? ids.length + ' lorr' + (ids.length === 1 ? 'y' : 'ies') + (bk.date ? ' for ' + esc(dayLabel(bk.date)) : '') : 'the booking') + '</button>' +
      '<div class="hint" style="margin-top:8px">The workshop confirms every booking. You will hear back from them.' + ((D.workshop || {}).phone ? ' Or ring the workshop on ' + esc(D.workshop.phone) + '.' : '') + '</div></div>';
  }
  function wireBook() {
    document.querySelectorAll('[data-bv]').forEach(function (c) { c.onchange = function () { var v = veh(c.dataset.bv); if (c.checked) bk.sel[v.id] = suggest(v); else delete bk.sel[v.id]; bk.done = ''; render(); }; });
    document.querySelectorAll('[data-bt]').forEach(function (s) { s.onclick = function (e) { e.stopPropagation(); }; s.onchange = function () { bk.sel[s.dataset.bt] = s.value; render(); }; });
    document.querySelectorAll('[data-bd]').forEach(function (b) { b.onclick = function () { bk.date = b.dataset.bd; render(); }; });
    document.querySelectorAll('[data-btm]').forEach(function (b) { b.onclick = function () { bk.time = b.dataset.btm; render(); }; });
    $('bn').oninput = function () { bk.note = this.value; };
    $('bgo').onclick = function () {
      var b = this, ids = Object.keys(bk.sel); if (!ids.length || !bk.date) return;
      b.disabled = true; b.textContent = 'Sending...';
      sb.rpc('portal_book', { p_date: bk.date, p_time: bk.time, p_items: ids.map(function (id) { return { vehicleId: id, type: bk.sel[id] }; }), p_note: bk.note }).then(function (r) {
        var d = r.data;
        if (!d || !d.ok) { toast((d && d.reason) || 'That did not go through. Try again.', 'bad'); load(); return; }
        bk.done = 'Requested: ' + d.jobs.map(function (j) { return j.reg; }).join(', ') + ' on ' + dayLabel(bk.date) + ', drop off ' + bk.time + '. The workshop will confirm.';
        bk.sel = {}; bk.date = ''; bk.note = ''; toast('Sent to the workshop.', 'ok'); load();
      });
    };
  }
  /* ---------------- report a problem ---------------- */
  function reportHtml() {
    var need = typeHours('Repair');
    if (rp.date) { var dd = (D.days || []).filter(function (x) { return x.date === rp.date; })[0]; if (!dd || dd.closed || dd.free < need) rp.date = ''; }
    return (rp.done ? '<div class="pok">' + esc(rp.done) + '</div>' : '') +
      '<div class="card"><div class="ch"><h2>1. Which lorry</h2></div><select class="in" id="rv"><option value="">Pick the lorry</option>' + D.vehicles.map(function (v) {
        return '<option value="' + esc(v.id) + '"' + (rp.vid === v.id ? ' selected' : '') + '>' + esc((v.reg || '') + '  ' + ((v.make || '') + ' ' + (v.model || '')).trim()) + '</option>';
      }).join('') + '<option value="__new"' + (rp.vid === '__new' ? ' selected' : '') + '>Not on the list: type the reg</option></select>' +
      (rp.vid === '__new' ? '<input class="in" id="rr" placeholder="KX19 ABC" style="margin-top:8px;text-transform:uppercase" value="' + esc(rp.newReg) + '">' : '') + '</div>' +
      '<div class="card"><div class="ch"><h2>2. What is wrong</h2></div><div class="pchips">' + CHIPS.map(function (c) { return '<button data-rc="' + esc(c) + '"' + (rp.chips.indexOf(c) >= 0 ? ' class="on"' : '') + '>' + esc(c) + '</button>'; }).join('') + '</div>' +
      '<textarea class="in" id="rd" rows="3" placeholder="Say what is happening" style="margin-top:10px">' + esc(rp.desc) + '</textarea>' +
      '<div class="pthumbs">' + rp.photos.map(function (s) { return '<img src="' + s + '" alt="">'; }).join('') + '</div>' +
      (rp.photos.length < 4 ? '<label class="btn alt sm" style="cursor:pointer">Add a photo<input type="file" accept="image/*" id="rph" hidden></label>' : '') + '</div>' +
      '<div class="card"><div class="ch"><h2>3. Can it be driven in?</h2></div><div class="seg"><button data-rdr="1"' + (rp.drive ? ' class="on"' : '') + '>Yes, we will bring it</button><button data-rdr="0"' + (!rp.drive ? ' class="on"' : '') + '>No, it needs collecting</button></div>' +
      (rp.drive ? '<div class="hint" style="margin:10px 0">Pick a day with room.</div>' + calHtml(rp.date, need, 'rdd') + '<div class="seg" style="margin-top:10px">' + TIMES.map(function (t) { return '<button data-rtm="' + t + '"' + (rp.time === t ? ' class="on"' : '') + '>' + t + '</button>'; }).join('') + '</div>'
        : '<label class="f" style="margin-top:10px"><span class="lb">Where is it</span><input class="in" id="ra" value="' + esc(rp.addr) + '" placeholder="Address or where it has stopped"></label>' +
          '<label class="f"><span class="lb">Who should the workshop call</span><input class="in" id="rw" value="' + esc(rp.who) + '" placeholder="Name and phone number"></label>') + '</div>' +
      '<div class="card"><div class="ch"><h2>4. How urgent</h2></div><div class="seg">' + [['vor', 'Off the road now'], ['soon', 'Soon'], ['next', 'Next visit']].map(function (x) { return '<button data-ru="' + x[0] + '"' + (rp.urg === x[0] ? ' class="on"' : '') + '>' + x[1] + '</button>'; }).join('') + '</div>' +
      '<div class="pl-err" id="re"></div><button class="btn pbig" id="rgo">Send it to the workshop</button></div>';
  }
  function shrink(file, done) {
    var r = new FileReader();
    r.onload = function () {
      var im = new Image();
      im.onload = function () {
        var s = Math.min(1, 1280 / Math.max(im.width, im.height)), c = document.createElement('canvas');
        c.width = Math.round(im.width * s); c.height = Math.round(im.height * s);
        c.getContext('2d').drawImage(im, 0, 0, c.width, c.height);
        done(c.toDataURL('image/jpeg', 0.72));
      };
      im.onerror = function () { done(''); };
      im.src = r.result;
    };
    r.readAsDataURL(file);
  }
  function wireReport() {
    $('rv').onchange = function () { rp.vid = this.value; rp.done = ''; render(); };
    if ($('rr')) $('rr').oninput = function () { rp.newReg = this.value; };
    document.querySelectorAll('[data-rc]').forEach(function (b) { b.onclick = function () { var i = rp.chips.indexOf(b.dataset.rc); if (i >= 0) rp.chips.splice(i, 1); else rp.chips.push(b.dataset.rc); render(); }; });
    $('rd').oninput = function () { rp.desc = this.value; };
    if ($('rph')) $('rph').onchange = function () { var f = this.files && this.files[0]; if (f) shrink(f, function (u) { if (u) { rp.photos.push(u); render(); } }); };
    document.querySelectorAll('[data-rdr]').forEach(function (b) { b.onclick = function () { rp.drive = b.dataset.rdr === '1'; render(); }; });
    document.querySelectorAll('[data-rdd]').forEach(function (b) { b.onclick = function () { rp.date = b.dataset.rdd; render(); }; });
    document.querySelectorAll('[data-rtm]').forEach(function (b) { b.onclick = function () { rp.time = b.dataset.rtm; render(); }; });
    document.querySelectorAll('[data-ru]').forEach(function (b) { b.onclick = function () { rp.urg = b.dataset.ru; render(); }; });
    if ($('ra')) $('ra').oninput = function () { rp.addr = this.value; };
    if ($('rw')) $('rw').oninput = function () { rp.who = this.value; };
    $('rgo').onclick = function () {
      var e = $('re'), concern = (rp.chips.join(', ') + (rp.chips.length && rp.desc.trim() ? ': ' : '') + rp.desc.trim()).trim();
      if (!rp.vid) { e.textContent = 'Pick the lorry first.'; return; }
      if (rp.vid === '__new' && !/^[A-Za-z0-9 ]{2,9}$/.test(rp.newReg.trim())) { e.textContent = 'Type the registration, like KX19 ABC.'; return; }
      if (!concern) { e.textContent = 'Say what is wrong: tap one or more, or describe it.'; return; }
      if (rp.drive && !rp.date) { e.textContent = 'Pick a day to bring it in.'; return; }
      if (!rp.drive && !rp.addr.trim()) { e.textContent = 'Say where it is so the workshop can collect it.'; return; }
      var b = this; b.disabled = true; b.textContent = 'Sending...';
      sb.rpc('portal_report', { p_vehicle: rp.vid === '__new' ? '' : rp.vid, p_new_reg: rp.vid === '__new' ? rp.newReg : '', p_concern: concern, p_photos: rp.photos,
        p_drive: rp.drive, p_date: rp.drive ? rp.date : null, p_time: rp.time, p_addr: rp.addr, p_contact: rp.who, p_urgency: rp.urg }).then(function (r) {
        var d = r.data;
        if (!d || !d.ok) { b.disabled = false; b.textContent = 'Send it to the workshop'; e.textContent = (d && d.reason) || 'That did not go through. Try again.'; return; }
        rp = { vid: '', newReg: '', chips: [], desc: '', photos: [], drive: true, date: '', time: '08:00', addr: '', who: '', urg: 'soon',
          done: 'Sent: ' + d.job.reg + ', job ' + d.job.no + '. The workshop will be in touch.' };
        toast('Sent to the workshop.', 'ok'); load(); window.scrollTo(0, 0);
      });
    };
  }
  /* ---------------- what we owe ---------------- */
  function oweHtml() {
    var list = D.invoices || [], T = today(), un = unpaid(), late = un.filter(function (i) { return i.due && i.due < T; });
    var sum = function (l) { return l.reduce(function (s, i) { return s + (+i.total || 0); }, 0); };
    return '<div class="pfig"><div><b>' + money(sum(un)) + '</b><span>to pay</span></div><div><b>' + money(sum(late)) + '</b><span>overdue</span></div><div><b>' + list.length + '</b><span>invoices</span></div></div>' +
      '<div class="card"><div class="ch"><h2>Invoices</h2></div>' + (list.length ? list.map(function (i) {
        var v = veh(i.vehicleId), od = !i.paid && i.due && i.due < T;
        return '<div class="prow"><div class="m"><b>' + esc(i.no) + '</b><div>' + esc(dateUK(i.date)) + (v.reg ? ' · ' + esc(v.reg) : '') + (i.orderNo ? ' · order ' + esc(i.orderNo) : '') + '</div></div>' +
          '<b>' + money(i.total) + '</b><span class="pill ' + (i.paid ? 'ok' : od ? 'bad' : '') + '">' + (i.paid ? 'Paid' : od ? 'Overdue' : 'Due ' + esc(parse(i.due).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }))) + '</span></div>';
      }).join('') : '<div class="muted">No invoices yet.</div>') + '</div>' +
      '<div class="hint">To pay, use the details on your invoice or ring the workshop.</div>';
  }

  if (PREVIEW) load();
  else sb.auth.getSession().then(function (r) { if (r.data && r.data.session) load(); else loginView(); }, function () { loginView(); });
})();
