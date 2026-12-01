/* Noble customer portal (live). Each customer firm signs in with the username and PIN the workshop office gave
   them and sees only their own lorries, what is due, where each job is, extra work waiting on their OK and what
   they owe. They can book lorries in on days with room and report problems. Everything goes through the
   workshop's own server (portal_* functions), which only ever touches that customer's firm.
   PORTAL_ON stays false until it has been tested and George says go: until then the page says it is coming. */
(function () {
  var PORTAL_ON = false;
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

  var sb = window.supabase.createClient(URL, KEY, { auth: { persistSession: true, autoRefreshToken: true, storageKey: 'noble:portal', detectSessionInUrl: false } });
  var D = null, tab = 'lorries', startPin = '', busy = false;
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
  function veh(id) { return (D.vehicles || []).filter(function (v) { return v.id === id; })[0] || {}; }
  function brand(w) {
    var c = /^#[0-9a-f]{6}$/i.test(w.brand || '') ? w.brand : '#B3262B', r = document.documentElement.style;
    r.setProperty('--brand', c); r.setProperty('--brand-fill-l', c); r.setProperty('--brand-on-l', '#fff'); r.setProperty('--brand-ink-l', c); r.setProperty('--brand-l', c + '1A');
    document.title = 'Customer portal · ' + (w.name || 'Workshop');
  }
  function logo(w) { return '<img src="' + esc(/^brand\/[a-z0-9._-]+$/i.test(w.logo || '') ? w.logo : 'brand/noble-badge.png') + '" alt="">'; }

  /* ---------------- sign in ---------------- */
  function loginView(err) {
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
      }).catch(function (e) { busy = false; if ($('lg')) { $('lg').disabled = false; $('lg').textContent = 'Sign in'; } if ($('le')) $('le').textContent = e.message; if ($('lp')) $('lp').value = ''; });
    };
    $('lg').onclick = go;
    $('lp').onkeydown = function (e) { if (e.key === 'Enter') go(); };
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
  function signOut() { sb.auth.signOut().then(function () { D = null; loginView(); }); }

  /* ---------------- data ---------------- */
  function load(quiet) {
    return sb.rpc('portal_data').then(function (r) {
      var d = r.data;
      if (!d || !d.ok) {
        if (d && d.code === 'set_pin') { pinView(); return; }
        if (!quiet || !D) loginView(d && d.code === 'signin' ? '' : 'Could not load your account. Try again in a minute.');
        return;
      }
      D = d; brand(d.workshop || {});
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
    var T = [['lorries', 'My lorries', ''], ['jobs', 'Jobs', openJobs().length || ''], ['extra', 'Extra work', wa || ''], ['book', 'Book in', ''], ['report', 'Report a problem', ''], ['owe', 'What we owe', unpaid().length || '']];
    V.innerHTML = '<div class="ph">' + logo(w) + '<div class="t"><b>' + esc(D.firm.name) + '</b><span>' + esc(D.me.name || D.me.username) + ' · ' + esc(w.name || '') + '</span></div>' +
      '<button class="btn alt sm" id="so">Sign out</button></div>' +
      (wa ? '<div class="pnote"><b>' + wa + ' job' + (wa > 1 ? 's are' : ' is') + ' waiting on your OK.</b> Nothing extra is done until you answer. <button class="lnk" data-t="extra">See it</button></div>' : '') +
      '<div class="ptabs" role="tablist">' + T.map(function (t) { return '<button role="tab" data-t="' + t[0] + '"' + (tab === t[0] ? ' class="on" aria-selected="true"' : '') + '>' + t[1] + (t[2] !== '' ? '<span class="n">' + t[2] + '</span>' : '') + '</button>'; }).join('') + '</div>' +
      '<div id="pb">' + ({ lorries: lorriesHtml, jobs: jobsHtml, extra: extraHtml, book: bookHtml, report: reportHtml, owe: oweHtml })[tab]() + '</div>' +
      '<div class="pfoot">' + esc(w.name || '') + (w.phone ? ' · ' + esc(w.phone) : '') + (w.email ? ' · ' + esc(w.email) : '') + '</div>';
    $('so').onclick = signOut;
    document.querySelectorAll('[data-t]').forEach(function (b) { b.onclick = function () { tab = b.dataset.t; render(); window.scrollTo(0, 0); }; });
    ({ lorries: function () { }, jobs: function () { }, extra: wireExtra, book: wireBook, report: wireReport, owe: function () { } })[tab]();
    document.querySelectorAll('.pthumbs img').forEach(function (im) { im.onclick = function () { var z = document.createElement('div'); z.className = 'pzoom'; z.innerHTML = '<img src="' + im.src + '" alt="">'; z.onclick = function () { z.remove(); }; document.body.appendChild(z); }; });
  }
  function dueChip(v, k) {
    var d = v[k[0]]; if (!d) return '';
    var n = days(today(), d), cls = n < 0 ? 'bad' : n <= 14 ? 'warn' : '';
    return '<span class="pill ' + cls + '">' + esc(k[1]) + ' ' + esc(parse(d).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })) + (n < 0 ? ', overdue' : '') + '</span>';
  }
  function lorriesHtml() {
    var open = openJobs().slice().sort(function (a, b) { return String(a.date).localeCompare(String(b.date)); });
    return '<div class="card"><div class="ch"><h2>In the workshop now</h2></div>' + (open.length ? open.map(function (j) {
        var v = veh(j.vehicleId), s = status(j);
        return '<div class="prow"><span class="reg">' + esc(v.reg || '') + '</span><div class="m"><b>' + esc(j.tfType || j.type) + '</b><div>' + esc(dayLabel(j.date)) + (j.dropOff ? ', drop off ' + esc(j.dropOff) : '') + '</div></div><span class="pill ' + s[1] + '">' + esc(s[0]) + '</span></div>';
      }).join('') : '<div class="muted">Nothing of yours is in the workshop.</div>') + '</div>' +
      '<div class="card"><div class="ch"><h2>Your lorries</h2><div class="sp"><span class="muted sm">' + D.vehicles.length + '</span></div></div>' +
      (D.vehicles.length ? D.vehicles.map(function (v) {
        return '<div class="plorry"><div class="r1"><span class="reg">' + esc(v.reg || v.fleetNo || '') + '</span><b style="font-size:13.5px">' + esc(((v.make || '') + ' ' + (v.model || '')).trim() || 'Details to follow') + '</b>' +
          (v.vor ? '<span class="pill bad">off the road</span>' : '') + (v.needsCheck ? '<span class="pill">being checked</span>' : '') + '</div>' +
          '<div class="dues">' + (DUE.map(function (k) { return dueChip(v, k); }).join('') || '<span class="muted sm">No dates on file yet</span>') + '</div></div>';
      }).join('') : '<div class="muted">No lorries on your account yet. Ring the workshop to add them.</div>') + '</div>';
  }
  function jobsHtml() {
    var list = (D.jobs || []);
    if (!list.length) return '<div class="card"><div class="muted">No jobs in the last four months.</div></div>';
    return '<div class="card"><div class="ch"><h2>Where each job is</h2></div>' + list.map(function (j) {
      var v = veh(j.vehicleId), s = status(j);
      return '<div class="prow"><span class="reg">' + esc(v.reg || '') + '</span><div class="m"><b>' + esc(j.tfType || j.type) + '</b><div>' + esc(dateUK(j.date)) + ' · ' + esc(j.no || '') + (j.orderNo ? ' · order ' + esc(j.orderNo) : '') + '</div></div><span class="pill ' + s[1] + '">' + esc(s[0]) + '</span></div>';
    }).join('') + '</div>';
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
      var lab = d.closed ? 'Closed' : full ? 'Full' : d.free >= 16 ? 'Room' : 'Filling';
      h += '<button data-' + attr + '="' + d.date + '"' + (sel === d.date ? ' class="on"' : '') + (off ? ' disabled' : '') + ' aria-label="' + esc(dayLabel(d.date) + ', ' + lab) + '"><b>' + dt.getDate() + '</b><i>' +
        (dt.getDate() === 1 ? dt.toLocaleDateString('en-GB', { month: 'short' }) : lab) + '</i></button>';
    });
    return h + '</div>';
  }
  function suggest(v) {
    var best = null;
    DUE.forEach(function (k) { if (v[k[0]] && (k[0] === 'nextPmi' || k[0] === 'annualTest') && (!best || v[k[0]] < best.d)) best = { d: v[k[0]], t: k[0] === 'annualTest' ? 'MOT prep' : 'PMI' }; });
    return best ? best.t : 'PMI';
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
      '<div class="card"><div class="ch"><h2>2. Pick a day</h2></div><div class="hint" style="margin-bottom:10px">' + (ids.length ? 'Tomorrow up to 8 weeks ahead. Greyed days are closed or full.' : 'Pick lorries first.') + '</div>' + calHtml(bk.date, need, 'bd') + '</div>' +
      '<div class="card"><div class="ch"><h2>3. Drop off time</h2></div><div class="seg">' + TIMES.map(function (t) { return '<button data-btm="' + t + '"' + (bk.time === t ? ' class="on"' : '') + '>' + t + '</button>'; }).join('') + '</div>' +
      '<label class="f" style="margin-top:12px"><span class="lb">Anything the workshop should know (optional)</span><textarea class="in" id="bn" rows="2">' + esc(bk.note) + '</textarea></label>' +
      '<button class="btn pbig" id="bgo"' + (ids.length && bk.date ? '' : ' disabled') + '>Request ' + (ids.length ? ids.length + ' lorr' + (ids.length === 1 ? 'y' : 'ies') + (bk.date ? ' for ' + esc(dayLabel(bk.date)) : '') : 'the booking') + '</button>' +
      '<div class="hint" style="margin-top:8px">The workshop confirms every booking. You will hear back from them.</div></div>';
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

  sb.auth.getSession().then(function (r) { if (r.data && r.data.session) load(); else loginView(); }, function () { loginView(); });
})();
