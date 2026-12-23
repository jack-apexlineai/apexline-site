/* Fitter app. Phone first. Same browser storage as the office app, so the office
   sees a clock on within a few seconds. */
(function () {
  var $ = WS.$, esc = WS.esc;
  var me = null, view = 'jobs', jobId = null, pinBuf = '', pickFitter = null, openSec = {};
  /* in the middle of a job, a sheet, a spoken card or typing a PIN: an update waits (see the end of live.js) */
  WS.fitterBusy = function () { return view !== 'jobs' || !!pinBuf || (typeof vs !== 'undefined' && !!vs && vs.stage !== 'idle' && vs.stage !== 'done') || WS.fitterRisky(); };
  /* what an update would actually lose: a PIN half typed or a spoken card being made. Being inside a job or a sheet loses
     nothing (every tick and clock is saved as it happens), so the update can be taken there (George, 3 Dec 13:44: an iPad was
     five versions behind because its technician never left his job). The job or sheet he was on opens again after it. */
  WS.fitterRisky = function () { return !!pinBuf || (typeof vs !== 'undefined' && !!vs && vs.stage !== 'idle' && vs.stage !== 'done') ||
    !!document.querySelector('.vrec, .vmeta') || !!(WS.photoQ && WS.photoQ.saving && WS.photoQ.saving()); };   // a video being recorded, read or kept (6 Dec): a reload would lose it
  WS.fitterKeepPlace = function () { try { sessionStorage.setItem('noble:back', JSON.stringify({ view: view, jobId: jobId, at: Date.now() })); } catch (e) { } };
  var newPin = null;   // set while someone is choosing their own PIN on first sign in
  var quietAt = 0;     // a save that must not redraw the screen (notes saved as you leave the box: your next tap still lands)
  /* what breakdown.js needs from this screen (6 Dec): who is signed in, the clock, a redraw and a quiet save */
  WS.FA = { me: function () { return me; }, clockOn: function (j, sure) { return clockOn(j, null, sure); }, render: function () { render(); },
    quiet: function () { quietAt = Date.now(); }, readPhoto: function (f, cb) { return readPhoto(f, cb); } };
  function bdTop(j) { return !!(me && WS.isBreakdown && WS.isBreakdown(j) && WS.bdOpen(j) && j.fitterId === me.id); }   // shown red at the top of My day instead
  function signedIn(f) {
    me = f;
    try { localStorage.setItem('noble:fitter', f.id); } catch (e) { }
    pickFitter = null; pinBuf = '';
    render();
  }

  WS.initTheme();
  (function () {
    WS.load();
    WS.applyBrand();
    WS.banner();
    $('app').hidden = false;
    try { me = WS.fitter(localStorage.getItem('noble:fitter')) || null; } catch (e) { }
    // back where he was before an update: the same job or sheet, if it is still his and the update was just now
    try {
      var back = JSON.parse(sessionStorage.getItem('noble:back') || 'null'); sessionStorage.removeItem('noble:back');
      // after the rest of this file has run (the job screen needs it), so straight after the first draw
      if (back && me && Date.now() - back.at < 120000 && back.jobId && WS.job(back.jobId) && (back.view === 'job' || back.view === 'sheet'))
        setTimeout(function () { if (view !== 'jobs' || !WS.job(back.jobId)) return; jobId = back.jobId; view = back.view; render(); }, 0);
      /* any other restart (22 Dec, the iPad page closed by itself mid job): back on the same job or sheet, signed in as before,
         if it was in the last 45 minutes and the job is still open. Twice in 3 minutes and it stays on My day, so a screen
         that keeps closing can never trap anyone. */
      else {
        var pl = JSON.parse(localStorage.getItem('noble:place') || 'null'), rs = JSON.parse(localStorage.getItem('noble:placeBack') || '[]').filter(function (t) { return Date.now() - t < 180000; });
        var pj = pl && WS.job(pl.j);
        if (pl && me && pl.f === me.id && (pl.v === 'job' || pl.v === 'sheet') && Date.now() - pl.at < 45 * 60000 && pj && !/^(done|invoiced|cancelled)$/.test(pj.status || '') && rs.length < 2) {
          localStorage.setItem('noble:placeBack', JSON.stringify(rs.concat([Date.now()])));
          setTimeout(function () {
            if (view !== 'jobs' || !WS.job(pl.j)) return;
            jobId = pl.j; view = pl.v; render();
            WS.toast('Back where you were: ' + ((WS.vehicle(pj.vehicleId) || {}).reg || 'your job') + '.', 'ok');
          }, 0);
        }
      }
    } catch (e) { }
    WS.watch();
    WS.onChange(function () { if (Date.now() - quietAt < 900) return; if ((view === 'jobs' || view === 'hours' || (view === 'job' && (!vs || vs.stage === 'idle' || vs.stage === 'done'))) && !typing()) render(); });
    $('fOut').onclick = signOut;
    setInterval(tick, 1000);
    render();
  })();

  /* the fitter is typing on the screen (or has notes not saved yet): a live update from the office waits */
  function typing() {
    var a = document.activeElement, v = $('fview');
    if (a && v && v.contains(a) && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName)) return true;
    var n = $('jNotes'), j = jobId && WS.job(jobId);
    return !!(n && j && n.value !== boxBase(n, j));
  }
  /* the notes as they were when this box was drawn: only what the technician changed since is his to save (10 Dec, two iPads:
     a line the helper or the office added was put back to this box's older copy by the next redraw) */
  function boxBase(n, j) { return n.dataset.base != null ? n.dataset.base : (j.fitterNotes || ''); }
  /* the notes changed on another iPad or in the office while this box was open: theirs are kept and the lines typed here go after */
  function mergeNotes(base, mine, theirs) {
    base = base || ''; mine = mine || ''; theirs = theirs || '';
    if (mine === base || mine === theirs) return theirs;
    if (theirs === base) return mine;
    var b = base.split('\n'), t = theirs.split('\n');
    var add = mine.split('\n').filter(function (l) { var i = b.indexOf(l); if (i >= 0) { b.splice(i, 1); return false; } return l.trim() !== '' && t.indexOf(l) < 0; });
    return add.length ? theirs.replace(/\s+$/, '') + (theirs.trim() ? '\n' : '') + add.join('\n') : theirs;
  }
  /* notes typed and not saved yet are kept on the device, so a reload or a flat battery does not lose them */
  function noteDraft(j) { try { var d = localStorage.getItem('noble:note:' + j.id); return d != null && d !== (j.fitterNotes || '') ? d : null; } catch (e) { return null; } }
  function setDraft(id, v, base) {
    try {
      if (v == null) { localStorage.removeItem('noble:note:' + id); localStorage.removeItem('noble:noteb:' + id); return; }
      localStorage.setItem('noble:note:' + id, v);
      if (base != null && localStorage.getItem('noble:noteb:' + id) == null) localStorage.setItem('noble:noteb:' + id, base);   // what the draft was typed over
    } catch (e) { }
  }
  function noteBase(j) { try { var b = noteDraft(j) != null ? localStorage.getItem('noble:noteb:' + j.id) : null; return b != null ? b : (j.fitterNotes || ''); } catch (e) { return j.fitterNotes || ''; } }
  function signOut() {
    // a clock left running overnight puts hours on the job, the pay and the efficiency that nobody worked
    var o = me && openJob();
    if (o && !confirm('You are still clocked on to ' + ((WS.vehicle(o.vehicleId) || {}).reg || o.no) + '. Sign out and leave the clock running?')) return;
    NB.signOut();
  }

  /* the phone's swipe back and the browser's Back go up a level: sheet to job card, job card to My jobs */
  var navDepth = 0, navSkip = 0;
  function depthOf(v) { return v === 'sheet' ? 2 : v === 'job' || v === 'hours' ? 1 : 0; }
  function syncHistory() {
    if (!me) return;
    var d = depthOf(view);
    while (navDepth < d) { navDepth++; try { history.pushState({ fv: navDepth }, ''); } catch (e) { } }
    if (navDepth > d) { navSkip += 1; var n = navDepth - d; navDepth = d; try { history.go(-n); } catch (e) { navSkip = 0; } }
  }
  window.addEventListener('popstate', function () {
    if (navSkip > 0) { navSkip--; return; }
    if (navDepth > 0 && me) { navDepth--; view = navDepth === 1 ? 'job' : 'jobs'; render(); }
  });
  function render() {
    try { if (me) localStorage.setItem('noble:place', JSON.stringify({ f: me.id, v: view, j: jobId, at: Date.now() })); } catch (e) { }   // where to come back to (22 Dec)
    // notes typed but not saved (the phone's swipe back, a tap elsewhere) are kept
    var nb = $('jNotes'), nj = nb && WS.job(nb.dataset.job);
    if (nj && me && nb.value !== boxBase(nb, nj)) {
      var nv0 = mergeNotes(boxBase(nb, nj), nb.value, nj.fitterNotes);
      setDraft(nj.id, null);
      if (nv0 !== (nj.fitterNotes || '')) { nj.fitterNotes = nv0; nj.fitterNotesBy = me.name; nj.fitterNotesAt = WS.nowStamp(); WS.audit(nj, me.name, 'Rectification updated'); WS.save(); }
    }
    syncHistory();
    var v = $('fview');
    // signed out if the office suspends or removes them
    if (me && !WS.loginFitters().some(function (f) { return f.id === me.id; })) {
      me = null;
      try { localStorage.removeItem('noble:fitter'); } catch (e) { }
      WS.toast('Your sign in has been switched off by the office.', 'bad');
    }
    $('fhead').hidden = !me;
    if (!me) { v.innerHTML = loginHtml(); wireLogin(); return; }
    $('fWho').textContent = me.name;
    var open = openJob();
    $('fSub').textContent = open ? 'working on ' + (WS.vehicle(open.vehicleId) || {}).reg : me.role;
    if (view === 'job' && jobId && laterDay(WS.job(jobId))) { v.innerHTML = laterHtml(WS.job(jobId)); wireLater(); }
    else if (view === 'job' && jobId) { v.innerHTML = jobHtml(); wireJob(); }
    else if (view === 'sheet' && jobId) { v.innerHTML = sheetHtml(); wireSheet(); }
    else if (view === 'hours') { v.innerHTML = hoursHtml(); wireHours(); }
    else { v.innerHTML = jobsHtml(); wireJobs(); }
    tick();
    var where = view + '|' + (jobId || '');
    if (where !== lastWhere) window.scrollTo(0, 0);
    lastWhere = where;
  }
  var lastWhere = '';

  /* ---------------- login ---------------- */
  function loginHtml() {
    if (window.NB) return '<div style="padding:40px 8px;text-align:center">' + WS.logoHtml('applogo') +
      '<h1 style="margin:14px 0 6px">Not set up on the fitter app</h1><div class="muted">Your sign in is switched off or has no fitter profile. Ask the office.</div>' +
      '<button class="btn block" style="margin-top:20px" onclick="NB.signOut()">Sign out</button></div>';
    var fitters = WS.loginFitters();
    if (!pickFitter) {
      return '<div style="padding:26px 2px 10px;text-align:center">' +
        WS.logoHtml('applogo') +
        '<h1 style="margin-bottom:4px">' + esc(WS.logoShowsName() ? 'Fitter app' : WS.state.settings.name) + '</h1>' +
        '<div class="muted sm" style="margin-bottom:22px">Tap your name to clock on</div></div>' +
        fitters.map(function (f) {
          return '<div class="fjob" data-pick="' + f.id + '"><div class="r1"><span class="rg" style="font-size:17px">' + esc(f.name) + '</span></div>' +
            '<div class="mk">' + esc(f.role) + '</div></div>';
        }).join('') +
        '<div class="card tight" style="margin-top:18px"><div class="hint"><b class="b">Demo PINs</b><br>' +
        fitters.map(function (f) { return esc(f.name) + ' · ' + (f.mustChange ? 'starting PIN from the office' : esc(f.pin)); }).join('<br>') + '</div></div>';
    }
    var f = WS.fitter(pickFitter);
    if (newPin) return WS.newPinHtml(f.name, newPin, pinBuf, 'fErr', 'fBack');
    return '<div style="padding:22px 2px 6px;text-align:center">' +
      '<h1 style="margin-bottom:4px">' + esc(f.name) + '</h1>' +
      '<div class="muted sm">Enter your 4 digit PIN</div>' +
      '<div class="pindots">' + [0, 1, 2, 3].map(function (i) { return '<i class="' + (pinBuf.length > i ? 'on' : '') + '"></i>'; }).join('') + '</div>' +
      '<div class="lockerr" id="fErr"></div></div>' +
      '<div class="pinpad">' +
      [1, 2, 3, 4, 5, 6, 7, 8, 9].map(function (n) { return '<button data-k="' + n + '">' + n + '</button>'; }).join('') +
      '<button data-k="back">←</button><button data-k="0">0</button><button data-k="clear">✕</button>' +
      '</div>' +
      '<button class="btn alt block" id="fBack" style="margin-top:16px">Not me</button>' +
      (f.mustChange ? '' : '<div class="hint" style="text-align:center;margin-top:12px">Demo PIN for ' + esc(f.name.split(' ')[0]) + ' is ' + esc(f.pin) + '</div>');
  }

  function wireLogin() {
    document.querySelectorAll('[data-pick]').forEach(function (b) {
      b.onclick = function () { pickFitter = b.dataset.pick; pinBuf = ''; render(); };
    });
    if ($('fBack')) $('fBack').onclick = function () { pickFitter = null; pinBuf = ''; newPin = null; render(); };
    document.querySelectorAll('.pinpad button').forEach(function (b) {
      b.onclick = function () {
        var k = b.dataset.k;
        if (k === 'back') pinBuf = pinBuf.slice(0, -1);
        else if (k === 'clear') pinBuf = '';
        else if (pinBuf.length < 4) pinBuf += k;
        if (pinBuf.length === 4) {
          var f = WS.fitter(pickFitter);
          if (newPin) {
            var how = WS.pinFlowKey(newPin, pinBuf);
            pinBuf = '';
            if (how === 'done') { newPin = null; signedIn(f); WS.toast('Your new PIN is saved.', 'ok'); return; }
            render();
            return;
          }
          if (f.pin === pinBuf && f.mustChange) { newPin = WS.pinFlow(f); pinBuf = ''; render(); return; }
          if (f.pin === pinBuf) {
            me = f;
            try { localStorage.setItem('noble:fitter', f.id); } catch (e) { }
            pickFitter = null; pinBuf = '';
            WS.toast('Morning ' + f.name.split(' ')[0] + '.', 'ok');
            render();
            return;
          }
          pinBuf = '';
          render();
          if ($('fErr')) $('fErr').textContent = 'That PIN is not right.';
          return;
        }
        render();
      };
    });
  }

  /* ---------------- my jobs ---------------- */
  /* more than one technician on a job (George, 3 Dec: "I've got Ryan working on it, but I also want to get Will working on
     it"): the office adds them on the job card (j.helpers, fitter ids) and the job shows on their My day too, saying whose it is */
  function helping(j) { return !!j && j.fitterId !== me.id && (j.helpers || []).indexOf(me.id) >= 0; }
  function onIt(j) { return j.fitterId === me.id || helping(j); }
  function myJobs() {
    var T = WS.day(0);
    WS.dayPlan(me.id, T);
    return WS.state.jobs.filter(function (j) {
      return j.date === T && onIt(j) && j.status !== 'done' && j.status !== 'qc';
    }).sort(function (a, b) {
      var mine = function (j) { return j.fitterId === me.id ? 0 : 1; };
      if (mine(a) !== mine(b)) return mine(a) - mine(b);
      return (a.order || 0) - (b.order || 0);
    });
  }
  /* a job given to me that is dated an earlier day and not finished (George, 3 Dec: a job put in Hanvir's name, still dated
     30 Nov from Truckfile, did not show on his tablet): it shows on My day under From an earlier day, so it is never missing */
  function earlierJobs() {
    var T = WS.day(0), from = WS.day(-14);
    return WS.state.jobs.filter(function (j) {
      return onIt(j) && j.date && j.date < T && j.date >= from && !/^(done|qc|cancelled|hold)$/.test(j.status || '') && !bdTop(j);
    }).sort(function (a, b) { return String(a.date).localeCompare(String(b.date)); });
  }
  function openJob() {
    var found = null;
    WS.state.jobs.forEach(function (j) {
      (j.clockOns || []).forEach(function (c) { if (c.fitterId === me.id && !c.end) found = j; });
    });
    return found;
  }

  /* "Start PMI", "Start repair": the button says what you are starting */
  function startLabel(j) {
    var t = (j && j.type) || 'job', m = { 'MOT prep': 'MOT prep', 'MOT': 'MOT', 'PMI': 'PMI', 'LOLER': 'LOLER' };
    return 'Start ' + (m[t] || t.toLowerCase());
  }
  /* his own booked time off, today and the next two weeks (3 Dec: the office puts it in, he sees it here) */
  function myTimeOff() {
    var f = myFitter && myFitter(); if (!f || !WS.timeOff) return '';
    var T = WS.day(0), end = WS.day(14);
    var list = (f.timeOff || []).filter(function (e) { return !e.removed && (e.to || e.from) >= T && e.from <= end; }).sort(function (a, b) { return String(a.from).localeCompare(String(b.from)); });
    if (!list.length) return '';
    return '<div class="note" id="fOff" style="margin-bottom:14px"><b>Your time off:</b> ' + list.map(function (e) {
      return esc(WS.offLabel(e) + ', ' + (e.to && e.to !== e.from ? WS.dayName(e.from) + ' to ' + WS.dayName(e.to) : WS.dayName(e.from)));
    }).join('; ') + '</div>';
  }
  /* looking ahead (Lily, 3 Dec 14:31: "How does he get up the date for Saturday? Because there's loads of jobs in his name for
     this weekend but it's not showing on there"): Today, Tomorrow and the next 7 days along the top of My day, each with how
     many jobs are planned in his name. A coming day is read only: he can open a job to read it, but it starts on the day, or
     once the office moves it to today (starting Saturday's job on Friday would clock time against a job planned for another
     day). After ten minutes away it goes back to today. */
  var ahead = 0, aheadAt = 0;
  function jobsOn(d) {
    return WS.state.jobs.filter(function (j) { return j.date === d && onIt(j) && !/^(done|qc|cancelled)$/.test(j.status || ''); });
  }
  function laterDay(j) {
    return !!j && !!j.date && j.date > WS.day(0) && !/^(in_progress|waiting_parts|done|qc)$/.test(j.status || '') &&
      !(j.clockOns || []).some(function (c) { return !c.end; });
  }
  function shortDay(d) { return WS.dow3(d) + ' ' + String(WS.dateShort(d)).replace(/^0/, ''); }
  function daysStrip(todayCount) {
    var h = '<div id="fDays" style="display:flex;flex-wrap:wrap;gap:6px;margin:0 0 14px">';
    for (var i = 0; i <= 8; i++) {
      var d = WS.day(i), n = i === 0 ? todayCount : jobsOn(d).length, off = WS.timeOff ? WS.timeOff(me.id, d) : null;
      var lab = i === 0 ? 'Today' : i === 1 ? 'Tomorrow' : WS.dow3(d) + ' ' + (+String(d).slice(8, 10));
      h += '<button type="button" class="btn sm' + (i === ahead ? '' : ' alt') + '" data-ahead="' + i + '" aria-pressed="' + (i === ahead) + '" style="flex:0 0 auto;white-space:nowrap">' +
        esc(lab) + '<span class="mono" data-n style="display:inline-block;min-width:20px;margin-left:7px;padding:1px 6px;border-radius:9px;font-size:12px;font-weight:800;text-align:center;' +
        (i === ahead ? 'background:rgba(255,255,255,.25)' : n ? 'background:var(--brand-l);color:var(--brand-ink, var(--brand))' : 'background:var(--soft);color:var(--muted)') + '">' + n + '</span>' +
        (off ? ' <span class="sm" style="margin-left:4px;opacity:.8">' + esc(off.kind === 'Holiday' ? 'holiday' : 'off') + '</span>' : '') + '</button>';
    }
    return h + '</div>';
  }
  function laterRow(j) {
    var v = WS.vehicle(j.vehicleId) || {}, o = WS.operator(j.operatorId) || {};
    return '<div class="fjob" data-job="' + esc(j.id) + '"><div class="r1">' +
      (j.fitterId === me.id && j._planStart != null ? '<span class="muted sm mono">' + WS.clockHM(j._planStart) + '</span>' : '') +
      '<span class="rg">' + WS.fleetLead(v) + esc(v.reg || j.type) + WS.fleetTag(v) + '</span>' +
      '<span class="chip">' + esc(WS.jobChip ? WS.jobChip(j) : j.type) + '</span>' +
      (helping(j) ? '<span class="pill go">with ' + esc(((WS.fitter(j.fitterId) || {}).name || 'another tech').split(' ')[0]) + '</span>' : '') +
      '<span class="muted sm right mono">' + WS.hrs(j.estHours || WS.stdTime(j.type)) + '</span></div>' +
      '<div class="mk">' + esc(o.name || '') + (v.make || v.model ? ' · ' + esc(((v.make || '') + ' ' + (v.model || '')).trim()) : '') + '</div>' +
      '<div class="r2"><span class="pill ' + WS.statusCls(j.status) + '">' + esc(WS.statusLabel(j.status)) + '</span>' +
      (j.bay ? '<span class="muted sm">' + esc(j.bay) + '</span>' : '') +
      '<span class="muted sm">job ' + esc(j.no) + '</span>' +
      (j.priority === 'high' ? '<span class="chip bad">urgent</span>' : '') + '</div></div>';
  }
  function laterListHtml() {
    var d = WS.day(ahead), list = jobsOn(d);
    WS.dayPlan(me.id, d);   // the planned clock on his own jobs
    list.sort(function (a, b) {
      var mine = function (j) { return j.fitterId === me.id ? 0 : 1; };
      if (mine(a) !== mine(b)) return mine(a) - mine(b);
      return ((a._planStart || 0) - (b._planStart || 0)) || ((a.order || 0) - (b.order || 0));
    });
    var hrs = list.reduce(function (s2, j) { return s2 + (j.estHours || WS.stdTime(j.type)); }, 0);
    var off = WS.timeOff ? WS.timeOff(me.id, d) : null;
    return '<div class="phead" style="margin-bottom:14px"><div><h1>' + esc(WS.dayLong(d)) + '</h1>' +
      '<div class="sub" id="fLaterSub">' + list.length + ' job' + (list.length === 1 ? '' : 's') + ' planned for you' + (list.length ? ', ' + WS.hrs(hrs) + ' standard time' : '') + '</div></div></div>' +
      daysStrip(myJobs().length) +
      (off ? '<div class="note" style="margin-bottom:14px"><b>You are booked off:</b> ' + esc(WS.offLabel(off)) + (off.note ? ', ' + esc(off.note) : '') + '</div>' : '') +
      '<div class="hint" style="margin-bottom:10px">Planned for ' + esc(shortDay(d)) + '. Tap a job to read it. It starts on the day, or ask the office to move it to today.</div>' +
      (list.length ? list.map(laterRow).join('') : '<div class="card"><div class="empty">Nothing planned in your name for ' + esc(WS.dayName(d)) + ' yet.</div></div>');
  }
  /* a coming day's job: everything to read, nothing to start */
  function laterHtml(j) {
    var v = WS.vehicle(j.vehicleId) || {}, o = WS.operator(j.operatorId) || {};
    var bds = (j.tasks || []).filter(function (t) { return t.bd && !t.sd; });
    return '<button class="btn alt sm" id="jBack" style="margin-bottom:14px">← My jobs</button>' +
      '<div class="card" id="jLater">' +
      '<div class="inline"><span class="rg" style="font-size:22px;font-weight:800">' + WS.fleetLead(v) + esc(v.reg || j.type) + WS.fleetTag(v) + '</span>' +
      '<span class="chip">' + esc(WS.jobChip ? WS.jobChip(j) : j.type) + '</span>' +
      '<span class="pill ' + WS.statusCls(j.status) + ' right">' + esc(WS.statusLabel(j.status)) + '</span></div>' +
      '<div class="muted sm" style="margin-top:5px">' + esc(((v.make || '') + ' ' + (v.model || '')).trim()) + (o.name ? ' · ' + esc(o.name) : '') + '</div>' +
      '<div class="muted sm">' + (j.bay ? esc(j.bay) + ' · ' : '') + 'job ' + esc(j.no) + (j.orderNo ? ' · order ' + esc(j.orderNo) : '') + '</div>' +
      '<div class="flagbox" style="margin-top:12px" id="jLaterNote"><b>Planned for ' + esc(shortDay(j.date)) + '.</b> You can read it now. It starts on the day, or ask the office to move it to today if it is coming in early.</div>' +
      '<div class="inline" style="margin-top:12px"><div><div class="muted sm">Standard time</div><div style="font-size:18px;font-weight:800" class="mono">' + WS.hrs(j.estHours || WS.stdTime(j.type)) + '</div></div>' +
      (j.fitterId !== me.id ? '<div class="right muted sm">' + esc((WS.fitter(j.fitterId) || {}).name || '') + '\'s job, you are helping</div>' : '') + '</div>' +
      (bds.length ? '<div class="infor" style="margin-top:12px"><b>In for:</b> ' + esc(bds.map(function (t) { return t.desc || t.text; }).join(', ')) + '</div>' : '') +
      faultHtml(j) + '</div>';
  }
  function wireLater() {
    $('jBack').onclick = function () { view = 'jobs'; render(); };
  }
  /* My hours (Lily, 3 Dec 15:03: "a summary for the day for the techs, so that they can see the hours of the day, how many hours
     they put on each job and what jobs they have done. They want to see it themselves, not the office"). His own figures only,
     no pay or money: on site, on jobs (the same figure as Timesheets for that day, WS.jobTimeOn), lunch, waiting on parts,
     maintenance, clinic, other, each job with his time against the standard time, and what he finished. Today or any of the
     last 14 days, with the week's total on jobs. */
  var hoursBack = 0;
  function finishedOn(d) {
    return WS.state.jobs.filter(function (j) {
      if (!/^(done|qc)$/.test(j.status || '') || !(j.clockOns || []).some(function (c) { return c.fitterId === me.id; })) return false;
      return (j.audit || []).some(function (a) { return /^Job marked done/.test(a.what || '') && String(a.at).slice(0, 10) === d && a.who === me.name; });
    });
  }
  function mySoFar() {
    var d = WS.day(0), f = myFitter(); if (!f || !WS.jobTimeOn) return '';
    var t = WS.jobTimeOn(me.id, d), sp = WS.daySplit ? WS.daySplit(f, d) : { onSite: 0 }, fin = finishedOn(d).length;
    return '<div class="card tight" id="fSoFar" role="button" tabindex="0" style="margin-bottom:14px;cursor:pointer"><div class="inline"><div style="min-width:0"><div class="muted sm">My day so far</div>' +
      '<div class="b">On site ' + WS.hrs(sp.onSite) + ' · on jobs ' + WS.hrs(t.total) + (fin ? ' · ' + fin + ' finished' : '') + '</div></div>' +
      '<span class="btn alt sm right">My hours</span></div></div>';
  }
  function hoursHtml() {
    var f = myFitter(), d = WS.day(-hoursBack), t = WS.jobTimeOn(me.id, d), sp = WS.daySplit(f, d), fin = finishedOn(d);
    var opts = '';
    for (var i = 0; i <= 14; i++) { var dd = WS.day(-i); opts += '<option value="' + i + '"' + (i === hoursBack ? ' selected' : '') + '>' + esc(i === 0 ? 'Today' : i === 1 ? 'Yesterday' : WS.dayLong(dd)) + '</option>'; }
    // the week this day is in, Monday to Sunday, up to today: the same total as Timesheets for him
    var wd = (WS.parse(d).getDay() + 6) % 7, wk = 0, wDays = [];
    for (var k = 0; k < 7; k++) { var back = hoursBack + wd - k; if (back < 0) break; var x = WS.day(-back); wDays.push(x); wk += WS.jobTimeOn(me.id, x).total; }
    wk = Math.round(wk * 100) / 100;
    var free = Math.max(0, sp.onSite - sp.lunch - sp.parts - sp.maint - sp.other - sp.clinicFree - t.total);
    var tile = function (lab, h, id, sub) { return '<div class="card tight" style="margin:0"' + (id ? ' id="' + id + '"' : '') + '><div class="muted sm">' + lab + '</div><div style="font-size:20px;font-weight:800" class="mono">' + WS.hrs(h) + '</div>' + (sub ? '<div class="muted sm">' + sub + '</div>' : '') + '</div>'; };
    var bits = [['Lunch', sp.lunch], ['Waiting on parts', sp.parts], ['Workshop maintenance', sp.maint], ['Clinic, not on a job', sp.clinicFree], ['Other', sp.other], ['Not on a job or status', free]].filter(function (b) { return b[1] >= 1 / 60; });
    var jobs = t.jobs.slice().sort(function (a, b) { return b.h - a.h; });
    return '<button class="btn alt sm" id="hBack" style="margin-bottom:14px">← My jobs</button>' +
      '<div class="phead" style="margin-bottom:12px"><div><h1>My hours</h1><div class="sub">Your own clock ons. The office sees the same on jobs figure on Timesheets.</div></div></div>' +
      '<label class="f" style="max-width:320px;margin-bottom:14px"><span class="lb">Day</span><select class="in" id="hDay">' + opts + '</select></label>' +
      '<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:10px;margin-bottom:14px">' +
      tile('On site', sp.onSite, 'hOnSite', sp.on ? esc(String(sp.on).slice(11, 16)) + ' to ' + (sp.off ? esc(String(sp.off).slice(11, 16)) : hoursBack ? 'not clocked off' : 'now') : 'Not clocked on') +
      tile('On jobs', t.total, 'hOnJobs', jobs.length + ' job' + (jobs.length === 1 ? '' : 's') + (sp.assist ? ', ' + WS.hrs(sp.assist) + ' assisting' : '')) +
      '<div class="card tight" style="margin:0" id="hFin"><div class="muted sm">Finished</div><div style="font-size:20px;font-weight:800">' + fin.length + ' job' + (fin.length === 1 ? '' : 's') + '</div></div>' +
      tile('This week on jobs', wk, 'hWeek', WS.dow3(wDays[0] || d) + ' ' + String(WS.dateShort(wDays[0] || d)).replace(/^0/, '') + ' to ' + (hoursBack + wd - 6 < 0 ? 'today' : WS.dow3(wDays[wDays.length - 1]) + ' ' + String(WS.dateShort(wDays[wDays.length - 1])).replace(/^0/, ''))) +
      '</div>' +
      (bits.length ? '<div class="card" id="hBits" style="margin-bottom:14px"><h2>Not on a job</h2>' + bits.map(function (b) { return '<div class="inline" style="padding:7px 0;border-bottom:1px solid var(--line)"><span>' + esc(b[0]) + '</span><b class="mono right">' + WS.hrs(b[1]) + '</b></div>'; }).join('') + '</div>' : '') +
      '<div class="card" id="hJobs"><h2>Each job</h2>' +
      (jobs.length ? '<div class="tablewrap"><table class="tbl"><thead><tr><th>Vehicle and job</th><th class="num">Your time</th><th class="num">Standard</th><th></th></tr></thead><tbody>' + jobs.map(function (x) {
        var j = x.job, v = WS.vehicle(j.vehicleId) || {}, std = j.estHours || WS.stdTime(j.type), h = Math.round(x.h * 100) / 100;
        var state = fin.indexOf(j) >= 0 ? '<span class="pill ok">Finished</span>' : x.running ? '<span class="pill go">On it now</span>' : '<span class="pill ' + WS.statusCls(j.status) + '">' + esc(WS.statusLabel(j.status)) + '</span>';
        return '<tr data-hjob="' + esc(j.id) + '"><td><span class="rg">' + WS.fleetLead(v) + esc(v.reg || '') + WS.fleetTag(v) + '</span><div class="muted sm">' + esc(j.type) + ' · job ' + esc(j.no) + '</div></td>' +
          '<td class="num mono b">' + WS.hrs(h) + (x.assist ? '<div class="muted sm">assisting</div>' : '') + (WS.timeAdjOf && WS.timeAdjOf(j, me.id) ? '<div class="sm" style="color:var(--ok);font-weight:800" data-hadj="' + esc(j.id) + '">Counted on the job: ' + WS.hrs(WS.timeAdjOf(j, me.id).h) + '</div>' : '') + '</td><td class="num mono">' + WS.hrs(std) + '</td><td class="num">' + state + '</td></tr>';
      }).join('') + '</tbody></table></div>' : '<div class="empty">No time on jobs ' + (hoursBack ? 'that day' : 'yet today') + '.</div>') + '</div>';
  }
  function wireHours() {
    $('hBack').onclick = function () { view = 'jobs'; render(); };
    $('hDay').onchange = function () { hoursBack = +this.value; render(); };
  }
  function jobsHtml() {
    if (ahead && Date.now() - aheadAt > 600000) ahead = 0;
    if (ahead > 0) return laterListHtml();
    var list = myJobs().filter(function (j) { return !bdTop(j); }), open = openJob();
    var done = WS.state.jobs.filter(function (j) { return j.date === WS.day(0) && onIt(j) && (j.status === 'done' || j.status === 'qc'); });
    var plan = WS.dayPlan(me.id, WS.day(0));
    var planned = plan.reduce(function (s2, j) { return s2 + (j.estHours || 0); }, 0);
    var clocked = plan.reduce(function (s2, j) { return s2 + WS.hoursOn(j); }, 0);
    var cap = me.dayHours || 8;
    var capCls = planned > cap ? 'bad' : planned >= cap - 0.5 ? 'warn' : 'ok';
    return '<div class="phead" style="margin-bottom:14px"><div><h1>My day</h1>' +
      '<div class="sub">' + esc(WS.dayName(WS.day(0))) + ' · ' + list.length + ' to do' + (done.length ? ', ' + done.length + ' finished' : '') + '</div></div>' +
      '<div class="sp"><button type="button" class="btn sm fj-btn" id="fFindJob">Find a job</button>' + (WS.jobFromEntry ? '<button type="button" class="btn sm" id="fAddJob">+ Add a job</button>' : '') + '<button type="button" class="btn alt sm" id="fMySig">' + ((myFitter() || {}).sig ? 'My signature' : 'Add my signature') + '</button>' +
        (WS.holMine ? '<button type="button" class="btn alt sm" id="fHol">Holidays</button>' : '') + '</div></div>' +
      daysStrip(list.length) +
      myTimeOff() +
      (WS.collegeCard ? WS.collegeCard(myFitter()) : '') +
      (WS.bdFitterTop ? WS.bdFitterTop() : '') +
      officeNudge() +
      (WS.sbMyDay ? WS.sbMyDay(me.id) : '') +   // jobs the office sent back to him (sendback.js)
      dayCard(open) +
      statusNudge(open) +
      '<div class="muted sm fsync" id="fSync" aria-live="polite"></div>' +
      overnight(open) +
      mySoFar() +
      (open ? '<div class="card tight wkon" data-job="' + esc(open.id) + '" role="button" style="border-color:var(--brand);margin-bottom:14px;cursor:pointer">' +
        '<div class="muted sm">Working on</div>' +
        '<div class="inline" style="margin-top:4px"><span class="rg" style="font-size:18px;font-weight:800">' + WS.fleetLead(WS.vehicle(open.vehicleId)) + esc((WS.vehicle(open.vehicleId) || {}).reg) + '</span>' + WS.fleetTag(WS.vehicle(open.vehicleId)) +
        '<span class="bigtimer right" id="hdrTimer" data-tjob="' + open.id + '">' + WS.hms(WS.hoursOn(open) * 3600000) + '</span></div></div>' : '') +
      (!open && nextJob(list) ? '<div class="card tight upnext"><div class="muted sm">Up next</div>' +
        '<div class="inline" style="margin-top:4px"><span class="rg" style="font-size:18px;font-weight:800">' + WS.fleetLead(WS.vehicle(nextJob(list).vehicleId)) + esc((WS.vehicle(nextJob(list).vehicleId) || {}).reg || nextJob(list).type) + '</span>' + WS.fleetTag(WS.vehicle(nextJob(list).vehicleId)) +
        '<span class="chip">' + esc(nextJob(list).type) + '</span>' +
        '<button class="btn right" id="fNextOn" data-next="' + esc(nextJob(list).id) + '">' + esc(startLabel(nextJob(list))) + '</button></div></div>' : '') +
      (done.length ? '<h3 style="margin:6px 0 10px" class="muted">Finished today</h3>' + done.map(jobRow).join('') +
        (list.length ? '<h3 style="margin:20px 0 10px" class="muted">Still to do</h3>' : '') : '') +
      (list.length ? list.map(jobRow).join('') : '<div class="card"><div class="empty">Nothing left on your list today.</div></div>') +
      (function () {
        var e = earlierJobs(); if (!e.length) return '';
        return '<h3 style="margin:20px 0 6px" class="muted" id="fEarlier">From an earlier day, not finished</h3>' +
          '<div class="hint" style="margin-bottom:10px">Given to you, but dated ' + e.map(function (j) { return WS.dayName(j.date); }).filter(function (x, i, a) { return a.indexOf(x) === i; }).join(', ') + '. Start it as normal.</div>' +
          e.map(jobRow).join('');
      })();
  }

  /* ---------------- the fitter's day: on site, lunch, waiting on parts, workshop maintenance ---------------- */
  function today() { return WS.day(0); }
  function myDay() { return WS.dayEntry(myFitter(), today()); }
  function saveDay(f) {
    f.dayLog = (f.dayLog || []).filter(function (e) { return e && e.date; }).slice(-62);
    WS.save();
  }
  function pauseJob(why) {
    var j = openJob(); if (!j) return null;
    j.clockOns.forEach(function (c) { if (c.fitterId === me.id && !c.end) c.end = clockStamp(); });
    WS.audit(j, me.name, 'Clocked off (' + why + ')');
    return j;
  }
  function endStatus(e, at) { var a = WS.dayActive(e); if (a) a.end = at; return a; }
  function dayOn(at) {
    var f = myFitter(); if (!f) return null;
    f.dayLog = f.dayLog || [];
    var e = WS.dayEntry(f, today());
    if (e && e.on && !e.off) return e;
    if (e && e.off) {   // back on site later the same day: the time away is kept apart, never counted as on site
      e.away = (e.away || []).concat([{ from: e.off, to: at || clockStamp() }]);
      e.off = '';
      return e;
    }
    e = { date: today(), on: at || clockStamp(), off: '', st: [] };
    f.dayLog.push(e);
    return e;
  }
  /* Parts used at a clinic (16 Dec, George: the weekly clinic invoice needs the parts for that clinic). Kept on the day
     (e.cparts: id, site, name, partNo, qty, cost, sell, stockId, at, by); one from the shelf comes off stock now, as on a job.
     The office's clinic review for that site and week lists them to bill. One not on an invoice yet can be taken off here. */
  function clinicPartsHtml(e, a) {
    if (!e || !a || a.k !== 'clinic' || a.tr) return '';
    var site = String(a.note || '').trim().toLowerCase(), ps = (e.cparts || []).filter(function (p) { return p && String(p.site || '').trim().toLowerCase() === site; });
    if (!ps.length) return '';
    return '<div class="note" id="fCParts" style="margin-top:10px;font-size:16px"><b>Parts used at ' + esc(a.note) + ' today</b>' + ps.map(function (p) {
      var on = WS.clinicPartBilled && WS.clinicPartBilled(p.id);
      return '<div class="inline" style="gap:8px;margin-top:6px"><span style="flex:1">' + esc((+p.qty || 1) + ' x ' + p.name) + '</span>' + (on ? '<span class="muted sm">On ' + esc(on.no) + '</span>' : '<button type="button" class="btn alt sm" data-cpdel="' + esc(p.id) + '">Take off</button>') + '</div>';
    }).join('') + '</div>';
  }
  function clinicPartSheet(site) {
    sheet('Parts used at ' + site,
      '<label class="f"><span class="lb">Find it</span><input class="in" id="cpFind" placeholder="Type a name or part number" autocomplete="off"></label>' +
      '<div id="cpList" class="aplist"></div><input type="hidden" id="cpSel" value="">' +
      '<label class="f"><span class="lb">Or type a part that is not on the shelf</span><input class="in" id="cpName" placeholder="Part name" maxlength="120"></label>' +
      '<label class="f"><span class="lb">How many</span><input class="in" id="cpQty" type="number" value="1" min="0.01" step="any" inputmode="decimal"></label>',
      'Add', function () {
        var item = WS.stockItem($('cpSel').value), typed = $('cpName').value.trim(), name = typed || (item ? item.name : '');
        if (!name) { WS.toast('Pick or type a part.', 'bad'); return false; }
        var qty = parseFloat($('cpQty').value); if (!(qty > 0)) { WS.toast('How many is more than 0.', 'bad'); return false; }
        var e = myDay(), f = myFitter(); if (!e || !f) { WS.toast('Clock on first.', 'bad'); return false; }
        var fromShelf = !typed && item, p = { id: WS.uid('cp'), site: site, name: name, partNo: fromShelf ? item.partNo || '' : '', qty: qty, cost: fromShelf ? +item.cost || 0 : '', at: clockStamp(), by: me.name };
        if (fromShelf) { p.stockId = item.id; if (+item.sell > 0) p.sell = +item.sell; WS.stockOut(item, qty, { j: 'Clinic at ' + site, ji: 'clinic', by: me.name }); }
        e.cparts = (e.cparts || []).concat([p]);
        saveDay(f);
        WS.toast(qty + ' x ' + name + ' kept for the ' + site + ' clinic invoice.', 'ok');
        render();
      });
    var find = $('cpFind');
    if (find) find.oninput = function () {
      var words = String(find.value).toLowerCase().split(/\s+/).filter(Boolean);
      var hits = words.length ? (WS.state.stock || []).filter(function (s) { var t = ((s.name || '') + ' ' + (s.partNo || '')).toLowerCase(); return words.every(function (w) { return t.indexOf(w) >= 0; }); }).slice(0, 10) : [];
      $('cpList').innerHTML = hits.map(function (s) { return '<button type="button" class="apitem" data-cpfind="' + esc(s.id) + '"><b>' + esc(s.name) + '</b> <span class="muted sm">' + esc((s.partNo ? s.partNo + ' · ' : '') + s.qty + ' left') + '</span></button>'; }).join('') +
        (words.length && !hits.length ? '<div class="muted sm" style="padding:6px 2px">Not on the shelf. Type it below and the office will price it.</div>' : '');
      document.querySelectorAll('[data-cpfind]').forEach(function (b) { b.onclick = function () { $('cpSel').value = b.dataset.cpfind; $('cpName').value = ''; $('cpList').innerHTML = '<div class="note sm">Picked ' + esc((WS.stockItem(b.dataset.cpfind) || {}).name || '') + '</div>'; }; });
    };
  }
  function clinicPartDel(id) {
    var e = myDay(), f = myFitter(), p = e && (e.cparts || []).filter(function (x) { return x && x.id === id; })[0];
    if (!p) return;
    if (WS.clinicPartBilled && WS.clinicPartBilled(id)) { WS.toast('That part is on a clinic invoice now. Tell the office.', 'bad'); render(); return; }
    if (!confirm('Take ' + (+p.qty || 1) + ' x ' + p.name + ' off?' + (p.stockId ? ' It goes back on the shelf.' : ''))) return;
    var s = p.stockId && WS.stockItem(p.stockId);
    if (s) WS.stockMove(s, +p.qty || 0, { k: 'back', j: 'Clinic at ' + p.site, ji: 'clinic', by: me.name });
    e.cparts = e.cparts.filter(function (x) { return x !== p; });
    saveDay(f);
    WS.toast('Taken off.', 'ok');
    render();
  }
  function dayStatus(k, note, tr) {
    if (tooSoon('day:' + k)) return;
    var at = clockStamp(), f = myFitter(), e = dayOn(at);
    var a = WS.dayActive(e);
    if (a && a.k === k && (a.tr || '') !== (tr || '')) a = null, endStatus(e, at);   // travelling there, then at the site: a new line
    /* already on it: a double tap, or Start tapped again on a box an error left open (4 Dec: the same Other note 2 to 5 times,
       a second apart). The same kind with the same note never starts again; a different note does */
    if (a && a.k === k && (!note || String(a.note || '').trim().toLowerCase() === String(note).trim().toLowerCase())) { render(); return; }
    endStatus(e, at);
    var j = pauseJob(WS.DAY_KINDS[k].toLowerCase());
    var np = { k: k, start: at, end: '', note: note || '', job: a && a.k === 'assist' ? (a.job || '') : j ? j.id : '' };
    if (k === 'clinic' && tr) np.tr = tr;   // clinic travel (16 Dec): billed at the travel rate on the clinic invoice
    e.st.push(np);
    if (k === 'clinic') e.at = note || '';   // where they are for the day: lunch and waiting there go back to the clinic after
    saveDay(f);
    WS.toast((k === 'clinic' ? (tr === 'to' ? 'Travelling to ' + note + '. Tap Arrived when you get there' : tr === 'from' ? 'Travelling back from ' + note + '. Tap Back at the workshop when you get in' : 'At ' + note) : WS.DAY_KINDS[k]) + (j ? '. ' + ((WS.vehicle(j.vehicleId) || {}).reg || 'The job') + ' is paused.' : '.'), 'ok');
    render();
  }
  /* ---------------- Assisting another tech (George, 2 Dec) ----------------
     Helping on someone else's job (lifting a head off): they pick the job, from the jobs on today or by typing the reg,
     and their time clocks onto THAT job card, marked as assisting, until Done assisting (or Pause on it). The job stays
     the first fitter's. If that fitter is on a defect, the help goes on the same defect. Their own job is paused, and
     Carry on brings it back after. */
  function regKey(s) { return String(s || '').toUpperCase().replace(/[^A-Z0-9]/g, ''); }
  function assistable() {
    var mine = function (j) { return (j.clockOns || []).some(function (c) { return c.fitterId === me.id && !c.end; }); };
    var live = function (j) { return (j.clockOns || []).some(function (c) { return c.fitterId !== me.id && !c.end; }); };
    return WS.state.jobs.filter(function (j) {
      return !/^(done|qc|hold|cancelled)$/.test(j.status) && j.fitterId !== me.id && !mine(j) && (live(j) || (j.date === today() && j.status !== 'booked') || j.status === 'in_progress');
    }).sort(function (a, b) { return (live(b) ? 1 : 0) - (live(a) ? 1 : 0); });
  }
  function assistSheet() {
    var L = assistable();
    var lbl = function (j) {
      var v = WS.vehicle(j.vehicleId) || {}, f = WS.fitter(j.fitterId), on = (j.clockOns || []).some(function (c) { return c.fitterId !== me.id && !c.end; });
      return (v.reg || j.no) + ' · ' + j.type + (f ? ' · ' + f.name.split(' ')[0] + (on ? ' (on it now)' : '') : '');
    };
    sheet('Assisting another tech',
      '<div class="hint" style="margin-bottom:10px">Your time goes on that job card until you tap Done assisting. Your own job is paused.</div>' +
      (L.length ? '<label class="f"><span class="lb">Which job are you helping on</span><select class="in" id="asJob"><option value="">Pick the job</option>' +
        L.map(function (j) { return '<option value="' + esc(j.id) + '">' + esc(lbl(j)) + '</option>'; }).join('') + '</select></label>' : '') +
      '<label class="f"><span class="lb">' + (L.length ? 'Or type the reg' : 'Type the reg of the job') + '</span><input class="in" id="asReg" maxlength="12" autocapitalize="characters" placeholder="Like MK75 JZP"></label>', 'Start', function () {
      var r = regKey($('asReg').value), id = $('asJob') ? $('asJob').value : '', j = null;
      if (r) {
        var hits = WS.state.jobs.filter(function (x) { return !/^(done|qc|cancelled)$/.test(x.status) && (function (v) { return regKey(v.reg) === r || (v.fleetNo && regKey(v.fleetNo) === r); })(WS.vehicle(x.vehicleId) || {}); });
        hits.sort(function (a, b) { return (b.status === 'in_progress' ? 1 : 0) - (a.status === 'in_progress' ? 1 : 0) || String(b.date || '').localeCompare(String(a.date || '')); });
        j = hits[0] || null;
        if (!j) { WS.toast('No open job for ' + $('asReg').value.trim().toUpperCase() + '. Check the reg, or ask the office.', 'bad'); return false; }
      } else if (id) j = WS.job(id);
      if (!j) { WS.toast('Pick the job, or type its reg.', 'bad'); return false; }
      if (j.fitterId === me.id) { WS.toast('That is your own job: tap Start on it in My jobs.', 'bad'); return false; }
      if (j.status === 'hold') { WS.toast('The office has that job on hold. Ask them first.', 'bad'); return false; }
      startAssist(j);
    });
  }
  function startAssist(j) {
    if (tooSoon('assist')) return;
    var at = clockStamp(), f = myFitter(), e = dayOn(at), a = WS.dayActive(e), keep = '';
    if (a && a.k === 'assist') { keep = a.job || ''; stopAssistClock(a, at); }
    endStatus(e, at);
    var reg = (WS.vehicle(j.vehicleId) || {}).reg || j.no;
    var mine = pauseJob('assisting on ' + reg);
    var lead = (j.clockOns || []).filter(function (c) { return c.fitterId !== me.id && !c.end; })[0];
    var s = { fitterId: me.id, start: at, end: '', assist: true };
    if (lead && lead.task) s.task = lead.task;   // on a defect: the help goes on that defect
    j.clockOns = j.clockOns || []; j.clockOns.push(s);
    if (j.status === 'booked' || j.status === 'in_bay') j.status = 'in_progress';
    /* helping on it: the job shows on his iPad marked whose it is, and he opens it to add defects, fill in the sheet and log
       his time, as when the office adds him under Also on it (10 Dec, video: "he can't get into the job he is helping on") */
    if (j.fitterId !== me.id && (j.helpers || []).indexOf(me.id) < 0) j.helpers = (j.helpers || []).concat([me.id]);
    if (e) e.st.push({ k: 'assist', start: at, end: '', note: reg, job: mine ? mine.id : keep || e.resume || '', aj: j.id });
    WS.audit(j, me.name, 'Assisting on this job');
    if (f) saveDay(f); else WS.save();
    WS.toast('Assisting on ' + reg + '. Your time goes on that job card. Tap it to open it.' + (mine ? ' ' + ((WS.vehicle(mine.vehicleId) || {}).reg || 'Your job') + ' is paused.' : ''), 'ok');
    render();
  }
  function stopAssistClock(a, at) {
    var aj = a && a.aj && WS.job(a.aj); if (!aj) return;
    var was = false;
    (aj.clockOns || []).forEach(function (c) { if (c.fitterId === me.id && !c.end) { c.end = at; was = true; } });
    if (was) WS.audit(aj, me.name, 'Stopped assisting');
  }
  function backToWork() {
    if (tooSoon('back')) return;
    var f = myFitter(), e = myDay(); if (!e) return;
    var at = clockStamp(), a = endStatus(e, at);
    if (a && a.k === 'assist') stopAssistClock(a, at);
    if (a) {
      e.resume = a.job || ''; resumeAt = Date.now();
      if (a.k === 'clinic' && a.tr === 'to') { e.st.push({ k: 'clinic', start: at, end: '', note: a.note || '', job: '' }); e.at = a.note || ''; e.resume = ''; WS.toast('Arrived at ' + (a.note || 'the clinic') + '. Clinic time running.', 'ok'); }
      else if (a.k === 'clinic') { e.at = ''; WS.toast('Back at the workshop.', 'ok'); }
      else if (e.at) { e.st.push({ k: 'clinic', start: at, end: '', note: e.at, job: '' }); WS.toast('Back to work at ' + e.at + '.', 'ok'); }
      else WS.toast('Back to work.', 'ok');
      saveDay(f);
    }
    render();
  }
  /* Clock off. No Lunch tapped today: ask whether they took one (4 Dec call, George: "if they didn't take a lunch... a bar to
     say no lunch was taken"), so the unpaid lunch does not come off a day they worked through. The office can change it on
     Mend a day. */
  function dayOff() {
    var f = myFitter(), e = myDay(); if (!e || e.off) return;
    var j = openJob(), q = 'Clock off for the day' + (j ? ' and stop the clock on ' + ((WS.vehicle(j.vehicleId) || {}).reg || j.no) : '') + '?';
    var hadLunch = (e.st || []).some(function (p) { return p.k === 'lunch'; });
    if (hadLunch) { if (!confirm(q)) return; offNow(f, e, null); return; }
    sheet('Clock off', '<div style="margin-bottom:12px">' + esc(q) + '</div><div class="b" style="margin-bottom:8px">Did you take a lunch today?</div>' +
      '<label class="inline" style="gap:10px;margin-bottom:10px"><input type="radio" name="offLunch" id="offLunchYes" value="yes" style="width:22px;height:22px"> Yes, I had lunch</label>' +
      '<label class="inline" style="gap:10px"><input type="radio" name="offLunch" id="offLunchNo" value="no" style="width:22px;height:22px"> No lunch taken</label>', 'Clock off', function () {
      var pick = document.querySelector('input[name="offLunch"]:checked');
      if (!pick) { WS.toast('Did you take a lunch? Pick yes or no.', 'bad'); return false; }
      if (e.off) return;
      offNow(f, e, pick.value === 'no');
    });
  }
  function offNow(f, e, noLunch) {
    var at = clockStamp();
    endStatus(e, at); pauseJob('clocked off for the day');
    e.off = at; e.at = '';
    if (noLunch != null) e.noLunch = noLunch;
    saveDay(f);
    WS.toast('Clocked off. See you tomorrow.', 'ok');
    render();
    if (window.NB && confirm('Sign out of this iPad or phone now? (Do, if someone else uses it.)')) NB.signOut();
  }
  function dayCard(open) {
    var f = myFitter(); if (!f) return '';
    // an earlier day left on: put in the time they went home
    var left = (f.dayLog || []).filter(function (e) { return e.date < today() && e.on && !e.off; }).pop();
    if (left) return '<div class="flagbox" style="margin-bottom:14px"><b>You did not clock off on ' + esc(WS.dayName(left.date)) + '.</b>' +
      '<div class="muted sm" style="margin:4px 0 8px">Put in the time you went home that day.</div>' +
      '<div class="inline" style="gap:8px;flex-wrap:wrap"><input class="in" type="time" id="fDayOffT" value="17:00" style="max-width:140px">' +
      '<button type="button" class="btn sm" id="fDayOffGo" data-date="' + esc(left.date) + '">Clocked off then</button></div>' +
      '<label class="inline" style="gap:8px;margin-top:10px"><input type="checkbox" id="fDayOffNoL" style="width:20px;height:20px"> No lunch taken that day</label></div>';
    var e = myDay();
    if ((!e || !e.on) && open) {   // on a job but never clocked on for the day: on site from when that job started
      var oc = (open.clockOns || []).filter(function (c) { return c.fitterId === me.id && !c.end; })[0];
      e = dayOn(oc && String(oc.start).slice(0, 10) === today() ? oc.start : clockStamp()); saveDay(f);
    }
    var st = WS.dayStatusOf(f), a = WS.dayActive(e);
    /* clocked off by the office (8 Dec: the office has the final say): who and when, big, so he knows it was not him */
    var oo = e && e.off && f.officeOff && typeof f.officeOff === 'object' ? f.officeOff[today()] : null, ooBy = oo && !oo.jobsOnly && oo.off === e.off ? String(oo.by || 'the office') : '';
    if (!e || !e.on || e.off) return '<div class="card daycard"' + (ooBy ? ' data-offby="' + esc(ooBy) + '"' : '') + '><div class="inline"><div><div class="b" style="font-size:' + (ooBy ? '22px;font-weight:900' : '16px') + '">' +
      (e && e.off ? (ooBy ? 'Clocked off by ' + esc(ooBy) + ' at ' : 'Clocked off at ') + esc(String(e.off).slice(11, 16)) : 'Not clocked on yet') + '</div>' +
      '<div class="muted sm">' + (ooBy ? 'The office clocked you off. Back at work? Clock on again: the office sees it.' : e && e.off ? 'Back in? Clock on again.' : 'Clock on when you get here, before your first job.') + '</div></div></div>' +
      '<button type="button" class="btn block lg dayon" id="fDayOn">Clock on (on site)</button></div>';
    var btn = function (k, txt) { return '<button type="button" class="btn ' + (a && a.k === k ? '' : 'alt ') + 'daybtn" data-dayk="' + k + '">' + txt + '</button>'; };
    return '<div class="card daycard"><div class="inline" style="align-items:flex-start;gap:10px"><div style="min-width:0">' +
      '<div class="muted sm">On site since ' + esc(String(e.on).slice(11, 16)) + '</div>' +
      '<div class="b daynow ' + esc(st.cls || '') + '">' + esc(st.label) + '</div></div>' +
      '<button type="button" class="btn alt sm right" id="fDayOff">Clock off</button></div>' +
      (a ? '<button type="button" class="btn block lg" id="fDayBack" style="margin-top:10px">' + (a.k === 'clinic' ? (a.tr === 'to' ? 'Arrived at ' + esc(a.note || 'the clinic') : 'Back at the workshop') : a.k === 'assist' ? 'Done assisting, back to work' : 'Back to work') + '</button>' : '') +
      (function () {   // after lunch or waiting: carry on with the job that was paused, in one tap
        var rj = (!a || (a.k === 'clinic' && !a.tr)) && e.resume && WS.job(e.resume);
        if (!rj || st.k === 'job' || st.k === 'assist' || /^(done|qc|hold|cancelled)$/.test(rj.status)) return '';
        return '<button type="button" class="btn block lg" id="fDayResume" data-resume="' + esc(rj.id) + '" style="margin-top:10px">Carry on with ' + esc((WS.vehicle(rj.vehicleId) || {}).reg || rj.no) + '</button>';
      })() +
      (a && a.k === 'clinic' && !a.tr ? '<div class="inline" style="gap:10px;margin-top:10px;flex-wrap:wrap"><button type="button" class="btn alt lg" id="fDayTravBack" style="flex:1 1 220px">Leaving: travelling back</button>' +
        '<button type="button" class="btn alt lg" id="fDayCParts" style="flex:1 1 220px">Parts used here</button></div>' : '') + clinicPartsHtml(e, a) +
      '<div class="daybtns">' + btn('lunch', 'Lunch') + btn('parts', 'Waiting on parts') + btn('maint', 'Workshop maintenance') + btn('other', 'Other') + btn('assist', 'Assisting another tech') + btn('clinic', 'Clinic') + '</div></div>';
  }
  /* 8 Dec (clocking): the office's "Tell their iPad" note (clockwatch.js), seen with one tap */
  function officeNudge() {
    var n = WS.clockNudgeFor ? WS.clockNudgeFor(myFitter()) : null; if (!n) return '';
    return '<div class="flagbox" id="fOffNudge" style="margin-bottom:14px;font-size:17px"><b>' + esc(n.by || 'The office') + ', ' + esc(String(n.at).slice(11, 16)) + ':</b> ' + esc(n.text || '') +
      '<div style="margin-top:8px"><button type="button" class="btn sm" id="fOffNudgeOk">OK, seen</button></div></div>';
  }
  /* 45 minutes on Workshop maintenance or Other: on a job? clock on to it, so the office sees the job */
  function statusNudge(open) {
    var e = myDay(), a = WS.dayActive(e); if (open || !a || (a.k !== 'maint' && a.k !== 'other')) return '';
    var m = Math.round((Date.now() - new Date(a.start).getTime()) / 60000); if (!(m >= 45)) return '';
    return '<div class="flagbox" id="fStNudge" style="margin-bottom:14px;font-size:17px"><b>On ' + esc(WS.DAY_KINDS[a.k]) + ' for ' + esc(WS.hhmm(m / 60)) + '.</b> On a job? Clock on to it, so the office sees the job.' +
      '<div style="margin-top:8px"><button type="button" class="btn sm" id="fStNudgeGo">Back to work, pick the job</button></div></div>';
  }
  /* a job open for a reg typed in an Other note ("Brake pads with Steve on LO73 VTN"): his own, one with no fitter, or one to help on */
  function regInNote(note) {
    var k = regKey(note); if (k.length < 5) return null;
    var hits = WS.state.jobs.filter(function (j) {
      if (/^(done|qc|hold|cancelled)$/.test(j.status)) return false;
      var r = regKey((WS.vehicle(j.vehicleId) || {}).reg); return r.length >= 5 && k.indexOf(r) >= 0;
    });
    hits.sort(function (a, b) { return (b.date === today() ? 1 : 0) - (a.date === today() ? 1 : 0) || (b.status === 'in_progress' ? 1 : 0) - (a.status === 'in_progress' ? 1 : 0); });
    return hits[0] || null;
  }
  /* the line under the day card: saved on the iPad, sending, or the office has it (8 Dec: the same tap 2 to 5 times) */
  var syncSig = '', syncAt = 0;
  function syncLine() {
    var el = $('fSync'); if (!el) return;
    var f = myFitter(), e = myDay(), o = openJob && openJob();
    var sig = JSON.stringify([e && e.on, e && e.off, e && (e.st || []).length, e && WS.dayActive(e) && WS.dayActive(e).start, o && o.id, o && (o.clockOns || []).length]);
    if (sig !== syncSig) { if (syncSig) syncAt = Date.now(); syncSig = sig; }
    var q = window.NB && NB.outbox ? NB.outbox.length : 0, t = '';
    if (navigator.onLine === false && syncAt) t = 'No signal: saved on this iPad. It goes to the office when you have signal.';
    else if (q && syncAt) t = 'Saved on this iPad, sending to the office...';
    else if (syncAt && Date.now() - syncAt < 120000) t = 'Done. The office can see it.';
    if (el.textContent !== t) el.textContent = t;
    el.className = 'muted sm fsync' + (t && !q && navigator.onLine !== false ? ' ok' : '');
    if (!f) return;
  }
  function wireDay() {
    if ($('fOffNudgeOk')) $('fOffNudgeOk').onclick = function () { var f = myFitter(), n = WS.clockNudgeFor(f); if (f && n) { f.nudgeSeen = n.id; WS.save(); } render(); };
    if ($('fStNudgeGo')) $('fStNudgeGo').onclick = function () {
      backToWork();
      setTimeout(function () { var r = document.querySelector('#fview [data-job]'); if (r && r.scrollIntoView) r.scrollIntoView({ block: 'center' }); }, 50);
    };
    syncLine();
    if ($('fDayOn')) $('fDayOn').onclick = function () { dayOn(clockStamp()); saveDay(myFitter()); WS.toast('Clocked on. Morning ' + me.name.split(' ')[0] + '.', 'ok'); render(); };
    if ($('fDayOff')) $('fDayOff').onclick = dayOff;
    if ($('fDayBack')) $('fDayBack').onclick = backToWork;
    if ($('fDayTravBack')) $('fDayTravBack').onclick = function () { var a = WS.dayActive(myDay()); if (a && a.k === 'clinic') dayStatus('clinic', a.note, 'from'); };
    if ($('fDayCParts')) $('fDayCParts').onclick = function () { var a = WS.dayActive(myDay()); if (a && a.k === 'clinic') clinicPartSheet(a.note); };
    document.querySelectorAll('[data-cpdel]').forEach(function (b) { b.onclick = function () { clinicPartDel(b.dataset.cpdel); }; });
    if ($('fDayResume')) $('fDayResume').onclick = function (ev) {
      ev.stopPropagation();
      if (Date.now() - resumeAt < 600) return;   // it appears in the spot Back to work was: a double tap on Back to work is not a Carry on
      var j = WS.job(this.dataset.resume); if (j) { jobId = j.id; clockOn(j, null, true); }   // lunch or waiting paused it, he did not clock off: no 5 minute question (9 Dec)
    };
    document.querySelectorAll('[data-dayk]').forEach(function (b) {
      b.onclick = function () {
        var k = b.dataset.dayk;
        if (k === 'clinic') {
          var sites = WS.clinicSites(), cur = WS.dayActive(myDay());
          sheet('Clinic', '<div class="lb" style="font-size:17px;font-weight:800;margin-bottom:6px">What are you doing</div><input type="hidden" id="dayClinicTr" value="">' +
            '<div class="inline" style="gap:10px;flex-wrap:wrap;margin-bottom:12px"><button type="button" class="btn alt lg" data-cltr="to" style="flex:1 1 200px">Leaving the workshop, travelling there</button>' +
            '<button type="button" class="btn alt lg" data-cltr="site" style="flex:1 1 200px">At the site, working</button></div>' +
            '<label class="f"><span class="lb">Which site</span><select class="in" id="dayClinic"><option value="">Pick the site</option>' +
            sites.map(function (s) { return '<option' + (cur && cur.k === 'clinic' && cur.note === s ? ' selected' : '') + '>' + esc(s) + '</option>'; }).join('') + '</select></label>' +
            '<label class="f"><span class="lb">Somewhere else</span><input class="in" id="dayClinicOther" maxlength="60" placeholder="Type the site if it is not on the list"></label>', 'Start', function () {
            var o = $('dayClinicOther').value.trim(), s = o || $('dayClinic').value;
            var tw = $('dayClinicTr').value;
            if (!tw) { WS.toast('Tap Travelling there or At the site first.', 'bad'); return false; }
            if (!s) { WS.toast('Pick the site.', 'bad'); return false; }
            dayStatus('clinic', s, tw === 'to' ? 'to' : '');
          });
          document.querySelectorAll('[data-cltr]').forEach(function (x) { x.onclick = function () { $('dayClinicTr').value = x.dataset.cltr; document.querySelectorAll('[data-cltr]').forEach(function (y) { y.classList.toggle('alt', y !== x); }); }; });
          return;
        }
        if (k === 'assist') { assistSheet(); return; }
        if (k !== 'other') { dayStatus(k); return; }
        sheet('Other', '<label class="f"><span class="lb">What are you doing</span><input class="in" id="dayNote" maxlength="80" placeholder="Like: collecting a part, cleaning the bay"></label>', 'Start', function () {
          var n = $('dayNote').value.trim();
          if (!n) { WS.toast('Put a few words in.', 'bad'); return false; }
          /* 8 Dec: a reg in the note with a job open for it: clock on to that job instead, so the time goes on the job */
          var rj = regInNote(n);
          if (rj && !(rj.clockOns || []).some(function (c) { return c.fitterId === me.id && !c.end; })) {
            var rr = (WS.vehicle(rj.vehicleId) || {}).reg || rj.no, lead = rj.fitterId && rj.fitterId !== me.id ? WS.fitter(rj.fitterId) : null;
            if (confirm(rr + ' has a job open' + (lead ? ' (' + lead.name.split(' ')[0] + '\'s)' : '') + '. Clock on to that job instead, so your time goes on it?\n\nOK: ' + (lead ? 'assist on ' : 'clock on to ') + rr + '. Cancel: start Other.')) {
              if (lead) startAssist(rj); else { jobId = rj.id; clockOn(rj); }
              return;
            }
          }
          dayStatus('other', n);
        });
      };
    });
    if ($('fDayOffGo')) $('fDayOffGo').onclick = function () {
      var d = this.dataset.date, f = myFitter(), e = WS.dayEntry(f, d), t = $('fDayOffT').value || '17:00', at = d + 'T' + t + ':00';
      if (!e) { render(); return; }
      if (at <= e.on) {   // 8 Dec: nights (on at 20:21, finished 03:41): a time before the clock on is the next morning, asked with the hours (10 Dec: however long)
        var nx = WS.iso(new Date(WS.parse(d).getTime() + 864e5)) + 'T' + t + ':00', hn = (new Date(nx).getTime() - new Date(e.on).getTime()) / 3600000;
        if (new Date(nx).getTime() > Date.now()) { WS.toast('That is before you clocked on (' + String(e.on).slice(11, 16) + ').', 'bad'); return; }
        if (!confirm('Clocked off at ' + t + ' the next morning, ' + WS.dateShort(nx.slice(0, 10)) + '?\n\nThat makes ' + WS.dur(hn) + ' from clocking on at ' + String(e.on).slice(11, 16) + '.' + (hn > 16 ? ' That is a long day: if you finished at ' + t + ' in the afternoon, press Cancel and put the time in 24 hour, like ' + ((+t.slice(0, 2) + 12) % 24 < 10 ? '0' : '') + ((+t.slice(0, 2) + 12) % 24) + t.slice(2) + '.' : ''))) return;
        at = nx;
      }
      /* never two days over the same minutes (review 8 Dec): a job started after midnight opened the next day, so this day
         stops when that one started, and the rest stays on the next day's clock */
      var nd = WS.iso(new Date(WS.parse(d).getTime() + 864e5)), ne = WS.dayEntry(f, nd), capped = false;
      if (ne && ne.on && at > ne.on) { at = ne.on; capped = true; }
      endStatus(e, at); e.off = at; if ($('fDayOffNoL') && $('fDayOffNoL').checked) e.noLunch = true; saveDay(f);
      WS.toast(capped ? 'Saved: clocked off at ' + String(at).slice(11, 16) + ', when your next day started. The time after that is on that day, so it is never counted twice.' : 'Saved: clocked off at ' + t + '.', 'ok'); render();
    };
  }
  /* a clock left running from an earlier day: say so and stop it at the time they really finished */
  function myOpenClock(j) { return j ? (j.clockOns || []).filter(function (c) { return c.fitterId === me.id && !c.end; })[0] : null; }
  function overnight(j) {
    var c = myOpenClock(j);
    if (!c || String(c.start).slice(0, 10) >= WS.day(0)) return '';
    var d = String(c.start).slice(0, 10), st = String(c.start).slice(11, 16);
    return '<div class="flagbox" id="fOvn" style="margin-bottom:14px"><b>Your clock on ' + esc((WS.vehicle(j.vehicleId) || {}).reg || j.no) + ' is still running from ' + esc(WS.dayName(d)) + ' at ' + esc(st) + '.</b>' +
      '<div class="muted sm" style="margin:4px 0 8px">Put in the time you stopped (after midnight is fine), so the hours on the job are right.</div>' +
      '<div class="inline" style="gap:8px;flex-wrap:wrap"><input class="in" type="time" id="fOvnT" value="' + esc(st > '17:00' ? st : '17:00') + '" style="max-width:140px">' +
      '<button type="button" class="btn sm" id="fOvnGo">Stop it then</button></div></div>';
  }
  function wireOvernight() {
    var b = $('fOvnGo'); if (!b) return;
    b.onclick = function () {
      var j = openJob(), c = myOpenClock(j); if (!c) { render(); return; }
      var t = $('fOvnT').value || '17:00', d0 = String(c.start).slice(0, 10), end = d0 + 'T' + t + ':00';
      if (end <= String(c.start)) end = WS.iso(new Date(WS.parse(d0).getTime() + 864e5)) + 'T' + t + ':00';   // earlier than the start: after midnight, the next morning
      if (new Date(end).getTime() > Date.now()) { WS.toast('That time has not happened yet.', 'bad'); return; }
      var hrs = (new Date(end).getTime() - new Date(c.start).getTime()) / 3600000;
      if (hrs > 12 && !confirm('That makes ' + (Math.round(hrs * 10) / 10) + ' hours on this job, stopped at ' + t + ' on ' + WS.dayName(end.slice(0, 10)).replace(/^(Today|Yesterday)$/, function (w) { return w.toLowerCase(); }) + '. Is that right?')) return;
      c.end = end;
      WS.audit(j, me.name, 'Clock left running: stopped at ' + t + ' on ' + WS.dateShort(String(c.start).slice(0, 10)));
      WS.save(); WS.toast('Stopped at ' + t + '.', 'ok'); render();
    };
  }
  function jobRow(j) {
    var v = WS.vehicle(j.vehicleId) || {}, o = WS.operator(j.operatorId) || {};
    var running = (j.clockOns || []).filter(function (c) { return !c.end; })[0];
    var h = WS.hoursOn(j), p = WS.jobProgress(j);
    var fill = Math.min(100, p.est ? p.actual / (p.est * 1.2) * 100 : 0);
    var fin = j.status === 'done' || j.status === 'qc';
    var barCls = fin ? 'ok' : p.state === 'over' ? 'bad' : p.state === 'close' ? 'warn' : running ? '' : 'ok';
    /* one clear state along the top of the card: Complete with a tick, In progress with the
       running clock, or Waiting on parts. The clock is the whole time on the job, the same
       figure as the bar underneath and as the office screens. */
    var TICK = '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';
    var strip = function (bg, fg, html) {
      return '<div class="fstate" style="display:flex;align-items:center;gap:7px;margin:-15px -16px 12px;padding:8px 16px;border-radius:var(--r) var(--r) 0 0;background:' + bg + ';color:' + fg + ';font-size:13px;font-weight:800;letter-spacing:.02em">' + html + '</div>';
    };
    var top = fin ? strip('var(--ok-l)', 'var(--ok)', TICK + '<span>Complete</span>' + (h ? '<span style="margin-left:auto;font-weight:700" class="mono">' + WS.hhmm(h) + '</span>' : ''))
      : running ? strip('var(--brand-l)', 'var(--brand-ink, var(--brand))', '<span class="fdot" style="width:8px;height:8px;border-radius:50%;background:currentColor"></span><span>In progress</span><span class="mono" style="margin-left:auto" data-tjob="' + j.id + '">' + WS.hms(h * 3600000) + '</span>')
      : j.status === 'waiting_parts' ? strip('var(--warn-l)', 'var(--warn)', '<span>Waiting on parts</span>' + (h ? '<span style="margin-left:auto;font-weight:700" class="mono">' + WS.hhmm(h) + '</span>' : ''))
      : '';
    return '<div class="fjob" data-job="' + j.id + '"' + (fin ? ' style="border-color:var(--ok)"' : '') + '>' + top +
      '<div class="r1">' +
      (j._planStart != null ? '<span class="muted sm mono">' + WS.clockHM(j._planStart) + '</span>' : '') +
      '<span class="rg">' + WS.fleetLead(v) + esc(v.reg || j.type) + WS.fleetTag(v) + '</span>' +
      '<span class="chip">' + esc(WS.jobChip ? WS.jobChip(j) : j.type) + '</span>' +
      (helping(j) ? '<span class="pill go">with ' + esc(((WS.fitter(j.fitterId) || {}).name || 'another tech').split(' ')[0]) + '</span>' : '') +
      (function () {   // the part it waits for, then Parts here once the partsman marks it arrived
        var pw = j.partsWait || [], w = pw.filter(function (e) { return e.status !== 'arrived'; });
        var here = pw.filter(function (e) { return e.status === 'arrived' && String(e.arrivedAt || '').slice(0, 10) === WS.day(0); });
        return w.length ? '<span class="pill warn">waiting: ' + esc(w[0].qty + ' x ' + w[0].name) + (w.length > 1 ? ' +' + (w.length - 1) : '') + '</span>' : here.length ? '<span class="pill ok">Parts here</span>' : '';
      })() +
      (running ? '<span class="muted sm right mono">' + WS.hrs(p.est) + ' allowed</span>' : (h ? '<span class="muted sm right mono">' + WS.hhmm(h) + '</span>' : '<span class="muted sm right mono">' + WS.hrs(p.est) + '</span>')) + '</div>' +
      '<div class="mk">' + esc((v.make || '') + ' ' + (v.model || '')) + (o.name ? ' · ' + esc(o.name) : '') + '</div>' +
      (p.actual ? '<div class="bar" style="margin-top:9px"><i class="' + barCls + '" style="width:' + fill + '%"></i><u style="left:83.3%"></u></div>' +
        '<div class="muted sm" style="margin-top:5px">' + WS.hhmm(p.actual) + ' of ' + WS.hrs(p.est) +
        (p.state === 'over' && !fin ? ' <b style="color:var(--bad)">over by ' + WS.hhmm(p.over) + '</b>' : '') + '</div>' : '') +
      '<div class="r2"><span class="pill ' + (fin ? 'ok' : WS.statusCls(j.status)) + '">' + esc(fin ? 'Complete' : WS.statusLabel(j.status)) + '</span>' +
      (j.bay ? '<span class="muted sm">' + esc(j.bay) + '</span>' : '') +   // bays are optional (Noble does not use them)
      (j.priority === 'high' ? '<span class="chip bad">urgent</span>' : '') +
      (j.fitterId === me.id || helping(j) ? '' : '<span class="pill">spare job</span>') + '</div></div>';
  }

  function nextJob(list) {
    return (list || myJobs()).filter(function (j) { return j.fitterId === me.id && (j.status === 'booked' || j.status === 'in_bay'); })[0] || null;
  }
  /* the signed in fitter's own record, fresh from the state */
  function myFitter() { return me ? WS.fitter(me.id) : null; }
  function O_initials(n) { return String(n || '').split(/\s+/).slice(0, 2).map(function (p) { return p[0] || ''; }).join('').toUpperCase(); }
  var declOther = false;
  /* My signature: draw it once, then sign offs are one tap */
  function mySignature() {
    var mf = myFitter();
    sheet('My signature',
      (mf.sig ? '<div class="hint" style="margin-bottom:10px">This goes on your sign offs when you tap Sign as ' + esc(me.name) + '. Saved ' + esc(WS.whenUK(mf.sigAt)) + '.</div>' +
        '<div class="sigbox sigdone" style="padding:8px;margin-bottom:12px"><img class="sigimg" src="' + mf.sig + '" alt="your signature"></div>' +
        '<div class="hint" style="margin-bottom:8px">To change it, sign again below.</div>'
        : '<div class="hint" style="margin-bottom:10px">Sign once here. After that every sign off is one tap.</div>') +
      '<div class="sigbox"><canvas data-sig="mine"></canvas><div class="ph">Sign here</div></div>' +
      '<input type="hidden" data-signame="mine" value="' + esc(me.name) + '">',
      'Save my signature', function () {
        var cv = document.querySelector('[data-sig="mine"]');
        if (!cv || !cv.dataset.drawn) { WS.toast('Sign in the box first.', 'bad'); return false; }
        var f = myFitter();
        f.sig = sigData(cv);
        f.sigAt = WS.nowStamp();
        WS.save();
        WS.toast('Signature saved. Sign offs are one tap now.', 'ok');
        render();
      });
    var cv = document.querySelector('[data-sig="mine"]');
    if (cv) initPad(cv);
  }
  function wireJobs() {
    wireOvernight();
    wireDay();
    if ($('fMySig')) $('fMySig').onclick = mySignature;
    if ($('fAddJob')) $('fAddJob').onclick = addJobSheet;
    if ($('fFindJob')) $('fFindJob').onclick = function () { findJobSheet(''); };
    if ($('fHol')) $('fHol').onclick = function () { WS.holMine(myFitter(), sheet, render); };
    if (WS.wireCollege) WS.wireCollege(myFitter(), sheet, render);
    if ($('fSoFar')) $('fSoFar').onclick = function () { hoursBack = 0; view = 'hours'; render(); };
    document.querySelectorAll('[data-ahead]').forEach(function (b) { b.onclick = function () { ahead = +b.dataset.ahead; aheadAt = Date.now(); render(); }; });
    var nx = $('fNextOn');
    // the job this button showed, so a double tap never starts it and then the one after
    if (nx) nx.onclick = function () { var j = WS.job(nx.dataset.next); if (j) { jobId = j.id; clockOn(j); } };
    document.querySelectorAll('[data-job]').forEach(function (c) {
      c.onclick = function () { jobId = c.dataset.job; view = 'job'; render(); };
    });
  }

  /* ---------------- job card ---------------- */
  function jobHtml() {
    var j = WS.job(jobId);
    if (!j) { view = 'jobs'; return jobsHtml(); }
    var v = WS.vehicle(j.vehicleId) || {}, o = WS.operator(j.operatorId) || {};
    var running = (j.clockOns || []).filter(function (c) { return c.fitterId === me.id && !c.end; })[0];
    var h = WS.hoursOn(j), prog = WS.jobProgress(j);
    var myAppr = WS.state.approvals.filter(function (a) { return a.jobId === j.id; });

    if (syncSheetJob(j)) WS.save();
    var shF = !!WS.formFor(j), shDone = sheetFilled(j), curT = running && running.task, tShut = parked(j) || j.status === 'done' || j.status === 'qc';
    var anyLock = false;
    var tasks = (j.tasks || []).filter(function (t) { return !t.bd; }).map(function (t) {
      var isSh = shF && sheetTask(t), lock = checkLocked(j, t), on = curT === t.id, hrs = WS.taskHours ? WS.taskHours(j, t.id) : 0;
      if (lock) anyLock = true;
      return '<div class="task' + (t.done ? ' on' : '') + (lock ? ' locked' : '') + (on ? ' going' : '') + '" data-task="' + t.id + '"><div class="bx">' + (lock ? '&#128274;' : '✓') + '</div><div class="tx">' + esc(t.text) +
        (on ? ' <span class="pill go">on it now</span>' : '') +
        (on || hrs > 0 ? '<div class="muted sm">clocked on it <span ' + (on ? 'data-tdef="' + t.id + '"' : '') + '>' + WS.hhmm(hrs) + '</span></div>' : '') +
        (isSh && !t.done ? '<div class="muted sm">Ticks itself when every item on the sheet is marked.</div>' : '') + '</div>' +
        (!t.done && !lock && !isSh && !on && !tShut ? '<button type="button" class="btn alt sm tgo" data-tgo="' + t.id + '">Start</button>' : '') + '</div>';
    }).join('');
    tasks = tasks ? (anyLock ? '<div class="hint lockhint">Do the sheet first. The checks below unlock when every item on it is marked.</div>' : '') + tasks : '<div class="hint">No checks on this one.</div>';
    var bds = (j.tasks || []).filter(function (t) { return t.bd; });

    var parts = (j.parts || []).map(function (p, i) {
      return '<div class="inline" style="padding:9px 0;border-bottom:1px solid var(--line)"><span class="b">' + esc(p.name) + '</span>' +
        '<span class="muted sm">x' + p.qty + '</span>' +
        '<button class="btn alt sm right" data-rmpart="' + i + '">Remove</button></div>';
    }).join('') || '<div class="hint">No parts used yet.</div>';

    var photos = '<div class="thumbs">' +
      (j.photos || []).map(function (p, i) { return WS.photoTag ? WS.photoTag(p, 'thumb', 'job photo', ' data-ph="' + i + '"') : '<img class="thumb" src="' + p + '" data-ph="' + i + '" alt="job photo">'; }).join('') +
      '<label class="addph">Add<br>photo<input type="file" accept="image/*" capture="environment" id="jPhoto" hidden></label></div>';

    return '<button class="btn alt sm" id="jBack" style="margin-bottom:14px">← My jobs</button>' + clockBanner(j, running) + (WS.sbBox ? WS.sbBox(j) : '') +
      '<div class="card">' +
      '<div class="inline"><span class="rg" style="font-size:22px;font-weight:800">' + WS.fleetLead(v) + esc(v.reg) + WS.fleetTag(v) + '</span>' +
      '<span class="chip">' + esc(WS.jobChip ? WS.jobChip(j) : j.type) + '</span>' +
      '<span class="pill ' + WS.statusCls(j.status) + ' right">' + esc(WS.statusLabel(j.status)) + '</span></div>' +
      '<div class="muted sm" style="margin-top:5px">' + esc(v.make + ' ' + v.model) + ' · ' + esc(o.name || '') + '</div>' +
      '<div class="muted sm">' + (j.bay ? esc(j.bay) + ' · ' : '') + 'job ' + esc(j.no) + '</div>' +   // bays are optional
      (running && running.assist ? '<div class="infor asst"><b>You are assisting on this job.</b> Your time goes on it. Tap Pause, or Done assisting on My jobs, when you finish.</div>' : '') +
      (bds.some(function (t) { return !t.sd; }) ? '<div class="infor"><b>In for:</b> ' + esc(bds.filter(function (t) { return !t.sd; }).map(function (t) { return t.desc || t.text; }).join(', ')) + '</div>' : '') +
      faultHtml(j) +
      '<div class="sep"></div>' +
      '<div class="inline"><div><div class="muted sm">Time on this job</div>' +
      '<div class="bigtimer" ' + (running ? 'data-tjob="' + j.id + '"' : '') + '>' + (running ? WS.hms(h * 3600000) : WS.hhmm(h)) + '</div></div>' +
      '<div class="right">' + (running
        ? '<button class="btn alt lg" id="jOff">Pause</button>'
        : parked(j) || (WS.isBreakdown && WS.isBreakdown(j) && /^(sent|accepted)$/.test(WS.bdStage(j))) ? '' : '<button class="btn lg" id="jOn">' + esc(startLabel(j)) + '</button>') + '</div></div>' +
      (parked(j) ? '<div class="flagbox" style="margin-top:12px"><b>' + (j.status === 'hold' ? 'The office has put this job on hold' : 'The office has marked this one not coming in') + '.</b> ' +
        esc(((j.held || j.cancelled || {}).reason) || '') + ' Do not start it: ask the office if it is in front of you.</div>' : '') +
      '<div class="bar" style="margin-top:12px"><i class="' + (prog.state === 'over' ? 'bad' : prog.state === 'close' ? 'warn' : 'ok') + '" ' +
      'style="width:' + Math.min(100, prog.est ? prog.actual / (prog.est * 1.2) * 100 : 0) + '%"></i><u style="left:83.3%"></u></div>' +
      '<div class="muted sm" style="margin-top:6px">You are allowed <b>' + WS.hrs(prog.est) + '</b> for this one' +
      (prog.state === 'over' ? ' · <b style="color:var(--bad)">over by ' + WS.hhmm(prog.over) + '</b>' : prog.actual ? ' · ' + WS.hhmm(Math.max(0, prog.est - prog.actual)) + ' left' : '') + '</div>' +
      '</div>' +

      (WS.bdFitterCard ? WS.bdFitterCard(j) : '') +

      defectsHtml(j, running, bds) +

      voiceHtml(j) +

      (WS.isMotJob && WS.isMotJob(j) ? motStepsHtml(j) : '') +
      (WS.motOld && WS.motOld(j) ? motOldHtml(j) : '') +
      (WS.formFor(j) ? '<div class="card"><div class="ch"><h2>' + esc((WS.isMotJob && WS.isMotJob(j) ? 'Step ' + WS.motStepOf(j) + ': ' : '') + ((j.inspection && j.inspection.formName) || WS.formFor(j).name)) + '</h2>' +
        (j.inspection && j.inspection.lockedAt ? '<span class="pill ok right">signed off</span>' : '') + '</div>' +
        '<div class="hint" style="margin-bottom:12px">Every item Serviceable, Defect, Advisory or N/A' + (WS.formFor(j).brake ? ', the brake test' : '') + ' and sign off.</div>' +
        '<button class="btn block" id="jSheet">' + (j.inspection ? (j.inspection.lockedAt ? 'View the sheet' : 'Carry on with the sheet') : 'Start the sheet') + '</button></div>' : '') +

      '<div class="card"><h2>Checks for this job</h2><div class="sep" style="margin:10px 0"></div>' + tasks +
      '<div class="hint" style="margin-top:10px">Set up with you: anything you want your fitters to double check on every job goes here.</div></div>' +

      '<div class="card" hidden><h2>Parts used</h2><div class="sep" style="margin:10px 0"></div>' + parts +
      '<button class="btn alt block" id="jAddPart" style="margin-top:12px">Add a part</button></div>' +

      '<div class="card" hidden><h2>Photos</h2><div class="sep" style="margin:10px 0"></div>' + photos + '</div>' +

      '<div class="card"><h2>Rectification</h2><div class="muted sm" style="margin-top:3px">What you found and what you did to fix it.</div><div class="sep" style="margin:10px 0"></div>' +
      '<div class="inline" style="align-items:flex-start"><textarea class="in" id="jNotes" data-job="' + j.id + '" data-base="' + esc(noteBase(j)) + '" placeholder="What you found, what you did to fix it">' + esc(noteDraft(j) != null ? noteDraft(j) : (j.fitterNotes || '')) + '</textarea>' +
      (WS.speechOk() ? '<button class="mic" id="jMic" title="Speak the note" aria-label="Speak the note">🎤</button>' : '') + '</div>' +
      '<button class="btn alt block" id="jSaveNotes" style="margin-top:10px">Save</button>' +
      (WS.rectPhotosHtml ? '<div id="jRectPh">' + WS.rectPhotosHtml(j, { add: true, capture: true }) + '</div>' : '') + '</div>' +

      '<div class="card"><h2>Found something else wrong</h2><div class="sep" style="margin:10px 0"></div>' +
      (myAppr.length ? myAppr.map(function (a) {
        var t = WS.approvalTotals(a);
        return '<div class="' + (a.status === 'Approved' ? 'note' : a.status === 'Declined' ? 'flagbox' : 'flagbox') + '" style="margin-bottom:10px">' +
          '<b>' + esc(a.title) + '</b><br>' + WS.money(t.total) + ' inc VAT · ' +
          (a.status === 'Sent' ? 'waiting on the customer' : a.status === 'Approved' ? 'the customer said yes, crack on' : 'the customer said no, leave it') + '</div>';
      }).join('') : '<div class="hint" style="margin-bottom:12px">Take a photo, say what you have found and roughly how long it will take. ' +
        'The office sends it to the customer with the price. You get a yes or a no back on here.</div>') +
      '<button class="btn block" id="jExtra">Send extra work for authorisation</button></div>' +

      '<div class="card"><h2>Report a problem</h2><div class="sep" style="margin:10px 0"></div>' +
      '<div class="stack">' +
      '<button class="btn alt" data-prob="waiting_parts">Waiting on parts</button>' +
      '<button class="btn alt" data-prob="vor">Off the road (VOR)</button>' +
      '<button class="btn alt" id="jLib">Look something up</button>' +
      '</div></div>' +

      (j.status === 'done' || j.status === 'qc' ? '<div class="card"><div class="inline">' +
        '<span class="pill ok">sent to QC</span><span class="muted sm">the office has it</span></div></div>'
        : '<div class="fbar"><button class="btn danger" id="jProb2">Problem</button><button class="btn" id="jDone">Job done</button></div>');
  }

  /* ---------------- the defects the vehicle is in for (from the owner's video, 2 Dec) ----------------
     Each booked defect: what it is, the time clocked on it, Start on this one (the time from then goes against it), a
     What you did box (kept as you type, even through a reload) and OK, this one is done. The generic checks stay in
     Checks for this job. */
  var FIXKEY = 'noble:fix:';
  function fixDraft(j, t) { try { var d = localStorage.getItem(FIXKEY + j.id + ':' + t.id); if (d != null) return d; } catch (e) { } return t.fix || ''; }
  function setFixDraft(j, tid, v) { try { if (v == null) localStorage.removeItem(FIXKEY + j.id + ':' + tid); else localStorage.setItem(FIXKEY + j.id + ':' + tid, v); } catch (e) { } }
  /* ---------------- the sheet first, then the checks; time on a step; the sheet's defects to fix (George, 2 Dec) ----------------
     On a job with a sheet, the step that says "to the sheet" is the sheet itself: it ticks when every item is marked, and
     the other checks stay locked until then. Any check can be started so the time goes on it (the same task id on the
     clock on stretch as a defect). Every item marked Defect on the sheet becomes a line in Defects to fix (sd: true): the
     fitter starts on it, writes what was done and OKs it, which fills in Rectified by and the date on the sheet. */
  function sheetTask(t) { return !!t && !t.bd && /to the sheet|inspection sheet/i.test(String(t.text || '')); }
  function sheetFilled(j) {
    var i = j && j.inspection; if (!i) return false; if (i.lockedAt) return true;
    var n = 0, m = 0; (i.sections || []).forEach(function (s) { (s.items || []).forEach(function (it) { n++; if (it.state) m++; }); });
    return n > 0 && n === m;
  }
  function checkLocked(j, t) { return !!WS.formFor(j) && !t.bd && !sheetTask(t) && !t.done && !sheetFilled(j); }
  /* every sheet on the job: the one being done, and on an MOT job the steps already signed off */
  function jobSheets(j) { return [j && j.inspection].concat((j && j.motSteps || []).map(function (x) { return x.inspection; })).filter(Boolean); }
  function sheetItem(j, t) {
    var hit = null;
    jobSheets(j).forEach(function (i) {
      if (hit) return;
      var s = (i.sections || []).filter(function (x) { return x.id === t.sec; })[0];
      if (s) hit = s.items.filter(function (x) { return x.name === t.item; })[0] || null;
      if (hit && t.dk) hit = (hit.more || []).filter(function (d) { return d.id === t.dk; })[0] || null;
    });
    return hit;
  }
  /* an MOT booked the old way (MOT prep / MOT inspection, before 8 Dec): where the QC is, and Start the QC (Lily 56392) */
  function motOldHtml(j) {
    var qc = WS.motOldQc(j);
    return '<div class="card" id="jMotOld" style="border-left:6px solid var(--warn)"><h2>Where is the MOT QC?</h2>' +
      (qc ? '<div style="font-size:17px;font-weight:700">The MOT QC for this lorry is its own job: ' + esc(qc.no) + '.</div>'
        : '<div style="font-size:17px;font-weight:700;margin:4px 0 10px">' + esc(WS.motOldText(j)) + '</div><button type="button" class="btn" id="fMotOld" style="font-size:18px;font-weight:800;padding:14px 18px">Start the QC (final checks)</button>') + '</div>';
  }
  document.addEventListener('click', function (ev) {
    var b = ev.target && ev.target.closest && ev.target.closest('#fMotOld'); if (!b || !me) return;
    var j = WS.job(jobId); if (!j || tooSoon('motold')) return;
    if (!confirm('Start the QC on ' + j.no + '?\n\n' + WS.motOldText(j))) return;
    var n = WS.motMakeOne(j, me.name); if (!n) { render(); return; }
    WS.toast('One MOT job now. Step ' + n + ' of 3: ' + WS.MOT_STEPS[n - 1].name + '.', 'ok');
    render();
  });
  function motStepsHtml(j) {
    var cur = WS.motStepOf(j), done = j.motSteps || [];
    var tms = WS.motStepTimes ? WS.motStepTimes(j) : null;
    return '<div class="card" id="jMot"><h2>MOT in three steps</h2><div class="hint" style="margin:4px 0 10px">One job card. One step at a time: the next one opens when this one is signed off.</div>' +
      WS.MOT_STEPS.map(function (s) {
        var tm = tms && tms[s.n - 1] && tms[s.n - 1].hours > 0 ? ' · ' + WS.hhmm(tms[s.n - 1].hours) + ' clocked' : '';
        var d = done.filter(function (x) { return x.step === s.n; })[0], on = !d && s.n === cur, lock = !d && s.n > cur, skip = !d && s.n < cur;
        var by = d && d.inspection && d.inspection.sign && d.inspection.sign.inspector ? d.inspection.sign.inspector.name : '';
        return '<div class="mstep' + (d ? ' done' : on ? ' on' : ' locked') + '" data-mstep="' + s.n + '"><span class="mnum">' + (d ? '✓' : lock ? '&#128274;' : s.n) + '</span>' +
          '<div><b>' + s.n + '. ' + esc(s.name) + '</b><div class="muted sm">' +
          (d ? 'Done' + (by ? ' by ' + esc(by) : '') + (d.inspection && d.inspection.lockedAt ? ', ' + esc(WS.whenUK(d.inspection.lockedAt)) : '') + tm : on ? 'Doing this one now' + tm : skip ? 'Not done on this job' : 'Opens when step ' + (s.n - 1) + ' is done') + '</div></div></div>';
      }).join('') + '</div>';
  }
  function syncSheetJob(j) {
    var i = j && j.inspection, ch = false; if (!i && !(j && (j.motSteps || []).length)) return false;
    var filled = sheetFilled(j);
    if (i) (j.tasks || []).forEach(function (t) { if (sheetTask(t) && !!t.done !== filled) { t.done = filled; ch = true; } });
    var want = {}, have = {};
    jobSheets(j).forEach(function (sh) { (sh.sections || []).forEach(function (s) { (s.items || []).forEach(function (it) {
      eachDefect(it, function (d, k) { var key = s.id + '|' + it.name + (k ? '|' + d.id : ''); if (!want[key]) want[key] = { s: s, it: it, d: d, k: k }; });
    }); }); });
    j.tasks = (j.tasks || []).filter(function (t) {
      if (!t.sd) return true;
      var tk = t.sec + '|' + t.item + (t.dk ? '|' + t.dk : ''), w = want[tk];
      if (w) {
        have[tk] = 1;
        if (w.k) { var nt = w.it.name + (w.d.note ? ': ' + String(w.d.note).split('\n')[0].slice(0, 60) : ' (defect ' + (w.k + 1) + ')'); if (t.text !== nt) { t.text = t.desc = nt; ch = true; } }
        if (w.d.rectBy && w.d.rectAt && !t.done && !t.reopened) { t.done = true; t.fix = t.fix || w.d.fix || 'Rectified (on the sheet)'; t.doneBy = t.doneBy || w.d.rectBy; t.doneAt = t.doneAt || clockStamp(); ch = true; }
        return true;
      }
      if (t.done || (t.photos || []).length || (WS.taskHours && WS.taskHours(j, t.id) > 0)) return true;   // time, a write up or a photo on it: kept
      ch = true; return false;
    });
    Object.keys(want).forEach(function (k) {
      if (have[k]) return;
      var w = want[k];
      var tx = w.k ? w.it.name + (w.d.note ? ': ' + String(w.d.note).split('\n')[0].slice(0, 60) : ' (defect ' + (w.k + 1) + ')') : w.it.name;
      var nt = { id: 'sd' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), text: tx, desc: tx, hours: 0, bd: true, sd: true, sec: w.s.id, item: w.it.name, done: false };
      if (w.k) nt.dk = w.d.id;
      j.tasks.push(nt);
      ch = true;
    });
    return ch;
  }
  var dfOpen = {};   // a long list stays short: a write up box opens on the one they are on, or when they tap for it
  function defectsHtml(j, running, bds) {
    if (!bds.length) return '';
    var cur = running && running.task, shut = parked(j) || j.status === 'done' || j.status === 'qc';
    var openN = bds.filter(function (t) { return !t.done; }).length, sdN = bds.filter(function (t) { return t.sd; }).length;
    return '<div class="card" id="jDefects"><div class="inline"><h2>Defects to fix</h2><span class="muted sm right">' + (bds.length - openN) + ' of ' + bds.length + ' done</span></div>' +
      '<div class="hint" style="margin:4px 0 10px">' + (sdN < bds.length ? 'What the vehicle is in for' + (sdN ? ', and what the sheet found' : '') + '. ' : 'What the sheet found. ') + 'Start on the one you are doing, so the time goes against it. Write what you did, then OK.' +
      (sdN ? ' Found on the sheet and not agreed with the customer? Check with the office (Extra work) before you fix it.' : '') + '</div>' +
      bds.filter(function (t) { return !t.done; }).concat(bds.filter(function (t) { return t.done; })).map(function (t) {
        var si = t.sd ? sheetItem(j, t) : null, box = cur === t.id || openN <= 3 || !!fixDraft(j, t.id) || !!dfOpen[j.id + '|' + t.id];
        var on = cur === t.id, hrs = WS.taskHours ? WS.taskHours(j, t.id) : 0;
        return '<div class="dfix' + (t.done ? ' done' : '') + (on ? ' on' : '') + '" data-dfix="' + t.id + '">' +
          '<div class="inline" style="gap:8px;flex-wrap:wrap"><b class="dfix-n">' + esc(t.desc || t.text) + '</b>' +
          (on ? '<span class="pill go">on this one now</span>' : '') + (t.done ? '<span class="pill ok right">done</span>' : '') + '</div>' +
          (t.sd ? '<div class="muted sm" style="margin-top:2px">Found on the sheet' + (si && si.note ? ': ' + esc(si.note) : '') + '</div>' : '') +
          (t.detail ? '<div class="muted sm" style="margin-top:2px">' + esc(t.detail) + '</div>' : '') +   // work added in the office: what they can see
          '<div class="muted sm" style="margin-top:3px">' + (+t.hours > 0 ? 'Booked ' + esc(WS.dur(+t.hours)) + ' · ' : '') + 'clocked on it ' + '<span ' + (on ? 'data-tdef="' + t.id + '"' : '') + '>' + WS.hhmm(hrs) + '</span></div>' +
          (t.done
            ? '<div class="dfix-w">' + esc(t.fix || '') + '</div><div class="muted sm">' + esc((t.doneBy || '') + (t.doneAt ? ', ' + WS.dateShort(String(t.doneAt).slice(0, 10)) + ' ' + String(t.doneAt).slice(11, 16) : '')) + '</div>' +
              (shut ? '' : '<button type="button" class="btn alt sm" data-dfreopen="' + t.id + '" style="margin-top:8px">Change what I wrote</button>')
            : shut ? '' :
              (on ? '' : '<button type="button" class="btn alt sm" data-dfstart="' + t.id + '" style="margin-top:8px">' + (running ? 'Switch to this one' : 'Start on this one') + '</button>') +
              (!box ? ' <button type="button" class="btn alt sm" data-dfexp="' + t.id + '" style="margin-top:8px">Write up what you did</button>' :
              '<label class="f" style="margin:10px 0 8px"><span class="lb">What you did</span><span class="inline" style="align-items:flex-start;display:flex;gap:8px">' +
              '<textarea class="in" rows="3" data-dfw="' + t.id + '" id="dfw_' + t.id + '" placeholder="Like: removed and replaced the leaf spring, extra time as the U bolt was seized, re torqued to manufacturer spec">' + esc(fixDraft(j, t)) + '</textarea>' +
              (WS.speechOk() ? '<button type="button" class="mic" id="dfm_' + t.id + '" title="Speak it" aria-label="Speak what you did">🎤</button>' : '') + '</span></label>' +
              '<button type="button" class="btn sm" data-dfok="' + t.id + '">OK, this one is done</button>')) +
          dfPhotosHtml(t, shut) +
          '</div>';
      }).join('') + '</div>';
  }
  /* a photo on each defect line (7 Dec, video 35f70d5c: "I'd like to take a photo of the test to prove that's what's going on").
     As many as they need, before or after OK. Kept like the sheet's defect photos: on this iPad first, then the file store. */
  function dfPhotosHtml(t, shut) {
    var has = (t.photos || []).length;
    if (!has && shut) return '';
    return '<div class="inline dfix-ph" style="margin-top:8px;flex-wrap:wrap;gap:6px">' + WS.storePhotoHtml(t) +
      (shut ? '' : '<label class="btn alt sm">' + (has ? '+ Add another photo' : 'Add photo') + '<input type="file" accept="image/*" capture="environment" data-dfph="' + t.id + '" hidden></label>') + '</div>';
  }
  /* on to one defect: the stretch running now ends and a new one starts against it, so the job's total never changes */
  function startDefect(j, tid) {
    if (tooSoon('def:' + j.id)) return;
    var c = (j.clockOns || []).filter(function (x) { return x.fitterId === me.id && !x.end; })[0], t = (j.tasks || []).filter(function (x) { return x.id === tid; })[0];
    if (!c) { clockOn(j, tid); return; }
    if (c.task === tid) return;
    var at = clockStamp();
    if (String(c.start) === at) c.task = tid;   // started this second: just say which one
    else { c.end = at; j.clockOns.push({ fitterId: me.id, start: at, end: '', task: tid }); }
    WS.audit(j, me.name, (t && !t.bd ? 'On: ' : 'On defect: ') + (t ? t.desc || t.text : tid));
    WS.save(); render();
  }
  /* a defect done with what was done on it: the sheet says rectified, the job history says what, the time on it stops */
  function defectDone(j, t, txt) {
    var tid = t.id;
    t.fix = txt.slice(0, 20000); t.done = true; t.doneBy = me.name; t.doneAt = clockStamp(); delete t.reopened;
    setFixDraft(j, tid, null);
    if (t.sd && j.inspection && !j.inspection.lockedAt) { var si = sheetItem(j, t); if (si && (si.state === 'D' || t.dk)) { si.rectBy = me.name; si.rectAt = WS.day(0); si.fix = t.fix; } }   // the sheet says rectified, by whom and when
    else if (t.sd && j.inspection && j.inspection.lockedAt) {   // a signed sheet: the words change (they are what is billed), who rectified it stays, and it says it changed after signing
      var sl = sheetItem(j, t);
      if (sl && (sl.state === 'D' || t.dk) && sl.fix !== t.fix) { sl.fixWas = sl.fixWas || sl.fix || ''; sl.fix = t.fix; sl.fixChanged = { by: me.name, at: clockStamp() }; WS.audit(j, me.name, 'Changed after the sheet was signed: ' + (t.desc || t.text)); }
    }
    WS.audit(j, me.name, 'Defect done: ' + (t.desc || t.text) + '. ' + t.fix);
    // the time on this one stops here; a last open defect picks the clock up, else it runs on the job
    var c = (j.clockOns || []).filter(function (x) { return x.fitterId === me.id && !x.end && x.task === tid; })[0];
    if (c) {
      var at = clockStamp(), left = (j.tasks || []).filter(function (x) { return x.bd && !x.done; }), next = { fitterId: me.id, start: at, end: '' };
      if (left.length === 1) next.task = left[0].id;
      if (String(c.start) === at) { if (next.task) c.task = next.task; else delete c.task; } else { c.end = at; j.clockOns.push(next); }
    }
  }
  /* booked defects not done and with nothing written on what was done (Robson, 10 Dec: Job done ticked one with no write up) */
  function needWriteUp(j) { return (j.tasks || []).filter(function (t) { return t && t.bd && !t.done && !String(t.fix || '').trim() && !(t.sd && openOnSheet(j, t)); }); }
  /* a defect found on the sheet and left not rectified (the vehicle off the road, the sheet locks NOT roadworthy): nothing was done, so nothing to write */
  function openOnSheet(j, t) { var si = sheetItem(j, t); return !si || !(si.rectBy && si.rectAt); }
  /* asks what was done on each, a box each with the mic, as the defect's own OK button does; nothing is ticked without it.
     Saved: each one done (defectDone), then go() carries on (Job done, the sign off, the tick) */
  function askWriteUps(j, list, go) {
    if (document.getElementById('wuAsk')) return;   // asked already (a double tap)
    sheet(list.length === 1 ? 'What did you do on this defect?' : 'What did you do on each defect?',
      '<div class="hint" id="wuAsk" style="margin-bottom:12px;font-size:17px;font-weight:800;color:var(--ink)">' + (list.length === 1 ? 'This booked defect has' : 'These ' + list.length + ' booked defects have') +
        ' nothing written on what was done. Write it (or tap the mic and say it): it goes on the invoice. Nothing is ticked without it.</div>' +
      list.map(function (t) {
        return '<label class="f"><span class="lb" style="font-size:16px;font-weight:800;color:var(--ink)">' + esc(t.desc || t.text) + '</span><span class="inline" style="gap:6px;align-items:flex-start;width:100%">' +
          '<textarea class="in" rows="3" data-wuw="' + esc(t.id) + '" id="wuw_' + esc(t.id) + '" placeholder="Like: removed and replaced the valve, tested for leaks, all OK">' + esc(fixDraft(j, t)) + '</textarea>' +
          (WS.speechOk() ? '<button type="button" class="mic" id="wum_' + esc(t.id) + '" title="Speak it" aria-label="Speak what you did">🎤</button>' : '') + '</span></label>';
      }).join(''),
      'Save', function () {
        var cur = list.map(function (t) { return (j.tasks || []).filter(function (x) { return x.id === t.id; })[0]; }).filter(function (t) { return t && !t.done; });
        var miss = cur.filter(function (t) { var b = $('wuw_' + t.id); return !(b && b.value.trim()); })[0];
        if (miss) { WS.toast('Write what you did on ' + (miss.desc || miss.text) + ' first (or tap the mic and say it).', 'bad'); var mb = $('wuw_' + miss.id); if (mb) mb.focus(); return false; }
        cur.forEach(function (t) { defectDone(j, t, $('wuw_' + t.id).value.trim()); });
        WS.save();
        setTimeout(go, 0);
      });
    list.forEach(function (t) {
      var a = $('wuw_' + t.id); if (a) a.oninput = function () { setFixDraft(j, t.id, a.value); };
      wireMic('wuw_' + t.id, 'wum_' + t.id);
    });
  }
  /* the sheet locked now sends the job to QC (not an MOT step before the last) */
  function lockSendsQc(j) { return !(WS.isMotJob && WS.isMotJob(j) && WS.motStepOf(j) < 3); }
  function wireDefects(j) {
    document.querySelectorAll('[data-dfstart]').forEach(function (b) { b.onclick = function () { startDefect(j, b.dataset.dfstart); }; });
    document.querySelectorAll('[data-dfexp]').forEach(function (b) { b.onclick = function () { dfOpen[j.id + '|' + b.dataset.dfexp] = 1; render(); var a = $('dfw_' + b.dataset.dfexp); if (a) a.focus(); }; });
    document.querySelectorAll('[data-dfw]').forEach(function (a) {
      a.oninput = function () { setFixDraft(j, a.dataset.dfw, a.value); };
      wireMic('dfw_' + a.dataset.dfw, 'dfm_' + a.dataset.dfw);
    });
    document.querySelectorAll('[data-dfok]').forEach(function (b) {
      b.onclick = function () {
        var tid = b.dataset.dfok, t = (j.tasks || []).filter(function (x) { return x.id === tid; })[0], box = $('dfw_' + tid);
        var txt = box ? box.value.trim() : '';
        if (!t) return;
        if (!txt) { WS.toast('Write what you did first (or tap the mic and say it).', 'bad'); if (box) box.focus(); return; }
        defectDone(j, t, txt);
        WS.save(); WS.toast((t.desc || 'Defect') + ' done.', 'ok'); render();
      };
    });
    document.querySelectorAll('[data-dfph]').forEach(function (inp) {
      inp.onchange = function () {
        var tid = inp.dataset.dfph;
        if (!inp.files || !inp.files[0]) return;
        readPhoto(inp.files[0], function (url) {
          var t = (j.tasks || []).filter(function (x) { return x.id === tid; })[0]; if (!t) return;
          WS.photoQ.add(j.id, url, me.name).then(function (m) {
            t.photos = (t.photos || []).concat([m]);
            WS.audit(j, me.name, 'Defect photo added: ' + (t.desc || t.text));
            WS.save(); render();
            WS.photoQ.flush().then(function () {
              WS.photoQ.src(m.q);   // keeps it showing here
              if (!m.path) WS.toast('Photo saved on this iPad. It uploads by itself when there is signal.', 'ok');
            });
          }, function () { WS.toast('That photo could not be kept on this iPad. Take it again.', 'bad'); });
        });
      };
    });
    if (WS.fillStorePhotos) WS.fillStorePhotos(document.getElementById('jDefects'));
    document.querySelectorAll('[data-dfreopen]').forEach(function (b) {
      b.onclick = function () {
        var t = (j.tasks || []).filter(function (x) { return x.id === b.dataset.dfreopen; })[0]; if (!t) return;
        /* 16 Dec (a technician's iPad, PX20LVR: "Change what I wrote" did nothing): on a signed sheet the rectified line stays on
           the sheet, and the sheet's line ticked the defect again at once. It stays open now (t.reopened) until the new words
           are saved with OK; what was written goes on the bill and the job history. */
        t.done = false; t.reopened = WS.nowStamp(); setFixDraft(j, t.id, t.fix || '');
        if (t.sd && j.inspection && !j.inspection.lockedAt) { var si = sheetItem(j, t); if (si) { si.rectBy = ''; si.rectAt = ''; delete si.fix; } }
        WS.audit(j, me.name, 'Reopened defect: ' + (t.desc || t.text));
        WS.save(); render();
      };
    });
  }

  /* ---------------- the job card: one standard format, typed or spoken ----------------
     The voice part is a scripted preview, not speech recognition. It plays one worked
     example so everyone can see what voice job cards will do: say it, it fills the
     standard fields, reads it back, you approve it. */
  var MIC = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="2.5" width="6" height="12" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3.5"/></svg>';
  var SPK = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z"/><path d="M15.5 9a4 4 0 0 1 0 6M18.5 6.5a7.5 7.5 0 0 1 0 11"/></svg>';
  var FILL = ['concern', 'location', 'cause', 'fix', 'parts', 'labour', 'urgency', 'odometer'];
  var vs = { jobId: null, stage: 'idle', words: 0, filled: 0, f: null };
  var vTimers = [];
  function vClear() { vTimers.forEach(clearTimeout); vTimers = []; }
  function vLater(fn, ms) { vTimers.push(setTimeout(fn, ms)); }

  /* the worked example, built off the vehicle the fitter is on */
  function voiceScript(j) {
    var v = WS.vehicle(j.vehicleId) || {};
    var odo = v.odometer ? Math.round((v.odometer + 1300) / 100) * 100 : 0;
    return {
      said: 'Nearside front brake pads are down to three mil, needs new pads and check the disc, part number 81508206092, one set, about two hours, do it today' +
        (odo ? ', odometer reads ' + odo.toLocaleString('en-GB') : '') + '.',
      entry: {
        concern: 'Brake pads, worn', location: 'Nearside front (NSF)', cause: 'Pads at 3 mm', fix: 'Replace pads, inspect disc',
        parts: [{ partNo: '81508206092', desc: 'Brake pads', qty: '1 set' }], labour: '2', urgency: 'Urgent', photos: [], odometer: odo ? String(odo) : ''
      }
    };
  }
  function fieldText(e, k) {
    if (k === 'odometer') return e.odometer ? Number(e.odometer).toLocaleString('en-GB') : '';
    return WS.workText(e, k);
  }
  function vReadBack() {
    var e = vs.f;
    if (!e) return;
    var bits = [e.concern, e.location ? e.location.replace(/\s*\(.*\)/, '') : '', e.cause.replace(/(\d)\s*mm/, '$1 millimetres'), e.fix,
      (e.parts || []).map(function (p) { return 'part ' + String(p.partNo || '').split('').join(' ') + (p.qty ? ', ' + WS.partQty(p) : ''); }).join(', '),
      e.labour ? e.labour + ' hours' : '', e.urgency ? WS.urgencyLabel(e.urgency) : '', e.odometer ? 'odometer ' + Number(e.odometer).toLocaleString('en-GB') : ''];
    var line = bits.filter(Boolean).join('. ') + '.';
    try {
      if (!window.speechSynthesis) return;
      speechSynthesis.cancel();
      var u = new SpeechSynthesisUtterance(line);
      u.lang = 'en-GB';
      var gb = speechSynthesis.getVoices().filter(function (x) { return /en-GB/i.test(x.lang); })[0];
      if (gb) u.voice = gb;
      speechSynthesis.speak(u);
    } catch (err) { }
  }

  /* what the job is in for, said plainly at the top (2 Dec: "when they log on the job we want to see what the actual fault is,
     so Fault: vehicle smoking"). A job brought across from the old system carries its description in the note. */
  function faultHtml(j) {
    if (!j.notes) return '';
    var lines = String(j.notes).split('\n'), m = /^From Truckfile:\s*(.+?)(?:\s*\([^()]*\))?\s*$/i.exec(lines[0]);
    var box = function (lab, txt) { return '<div class="jfault" style="margin-top:12px;padding:11px 12px;background:var(--soft);border-radius:10px;font-size:13.5px"><b>' + lab + ':</b> ' + esc(txt) + '</div>'; };
    if (!m) return box('Note from the office', j.notes);
    var rest = lines.slice(1).join('\n').trim();
    return box(j.type === 'Repair' || j.type === 'Defect' ? 'Fault' : 'Booked for', m[1]) + (rest ? box('Note', rest) : '');
  }

  /* the same fields, as a form: used for typed work, for editing a spoken card and for extra work */
  var formPhotos = {};
  /* a write up can carry several parts (2 Dec: "they can only add one part... a cable tie or a nut, bolt"): the first line
     keeps its boxes, every extra line has a cross to take it off. Extra work for authorisation still prices one part. */
  function unitSel(attr, u) {
    return '<select class="in" ' + attr + ' aria-label="Counted in">' + WS.PART_UNITS.map(function (r) { return '<option value="' + r[0] + '"' + (r[0] === (u || '') ? ' selected' : '') + '>' + r[1] + '</option>'; }).join('') + '</select>';
  }
  function partRow(p) {
    p = p || {};
    return '<div class="wparts wpx" data-wpx>' +
      '<input class="in" data-k="pno" list="wsStockList" value="' + esc(p.partNo || '') + '" placeholder="Part number" aria-label="Part number">' +
      '<input class="in" data-k="pdesc" value="' + esc(p.desc || '') + '" placeholder="Description" aria-label="Part description">' +
      '<input class="in" data-k="pqty" value="' + esc(p.qty || '') + '" placeholder="Qty" aria-label="Quantity">' + unitSel('data-k="punit"', p.unit) +
      '<button type="button" class="wprm" data-wprm aria-label="Take this part off" title="Take this part off">&times;</button></div>';
  }
  function workFormHtml(e, px, nh) {
    e = e || {};
    var part = (e.parts || [])[0] || {};
    var miss = function (k) { return nh && !fieldText(e, k) ? ' nh' : ''; };
    var ph = function (k) { return nh && !fieldText(e, k) ? 'Not heard, tap to add' : ''; };
    formPhotos[px] = (e.photos || []).slice();
    return '<div class="wform">' +
      '<label class="f' + miss('concern') + '"><span class="lb">Concern</span><input class="in" id="' + px + 'concern" value="' + esc(e.concern || '') + '" placeholder="' + (ph('concern') || 'What was reported or found') + '"></label>' +
      '<label class="f' + miss('location') + '"><span class="lb">Location</span><select class="in" id="' + px + 'location"><option value="">' + (ph('location') || 'Pick where') + '</option>' +
      WS.LOCATIONS.map(function (l) { return '<option' + (l === e.location ? ' selected' : '') + '>' + esc(l) + '</option>'; }).join('') + '</select></label>' +
      '<label class="f' + miss('cause') + '"><span class="lb">Cause or finding</span><input class="in" id="' + px + 'cause" value="' + esc(e.cause || '') + '" placeholder="' + (ph('cause') || 'What you found') + '"></label>' +
      '<label class="f' + miss('fix') + '"><span class="lb">Fix</span><input class="in" id="' + px + 'fix" value="' + esc(e.fix || '') + '" placeholder="' + (ph('fix') || 'What it needs') + '"></label>' +
      '<div class="f' + miss('parts') + '"><span class="lb">Parts</span><div class="wparts' + (px === 'x' ? ' wp3' : '') + '">' +
      '<input class="in" id="' + px + 'pno" list="wsStockList" value="' + esc(part.partNo || '') + '" placeholder="' + (ph('parts') || 'Part number') + '" aria-label="Part number">' +
      '<input class="in" id="' + px + 'pdesc" value="' + esc(part.desc || '') + '" placeholder="Description" aria-label="Part description">' +
      '<input class="in" id="' + px + 'pqty" value="' + esc(part.qty || '') + '" placeholder="Qty" aria-label="Quantity">' + (px === 'x' ? '' : unitSel('id="' + px + 'punit"', part.unit)) + '</div>' +
      (px === 'x' ? '' : '<div id="' + px + 'pmore">' + (e.parts || []).slice(1).map(partRow).join('') + '</div>' +
        '<button type="button" class="btn alt sm wpadd" id="' + px + 'padd">+ Add another part</button>') + '</div>' +
      '<div class="row" style="gap:10px">' +
      '<label class="f' + miss('labour') + '"><span class="lb">Labour, hours</span><input class="in" id="' + px + 'labour" type="number" step="0.25" min="0" inputmode="decimal" value="' + esc(e.labour || '') + '" placeholder="' + (ph('labour') || 'Estimate') + '"></label>' +
      '<label class="f' + miss('odometer') + '"><span class="lb">Odometer</span><input class="in" id="' + px + 'odometer" type="number" inputmode="numeric" value="' + esc(e.odometer || '') + '" placeholder="' + (ph('odometer') || 'Off the dash') + '"></label></div>' +
      // 2 Dec: "it's taken longer than what the book time is, they could state in there the reasons why"
      (px === 'x' ? '' : '<label class="f"><span class="lb">Took longer than the book time? Say why</span><input class="in" id="' + px + 'why" maxlength="2000" autocomplete="off" value="' + esc(e.extraWhy || '') + '" placeholder="e.g. bumper had to come off to get to it"></label>') +
      '<div class="f' + miss('urgency') + '"><span class="lb">Urgency</span><div class="seg wurg" id="' + px + 'urgency">' +
      WS.URGENCY.map(function (u) { return '<button type="button" data-u="' + u[0] + '" title="' + esc(u[1]) + '"' + (u[0] === e.urgency ? ' class="on"' : '') + '>' + esc(u[0]) + '</button>'; }).join('') + '</div></div>' +
      '<div class="f' + miss('photos') + '"><span class="lb">Photos</span><div class="thumbs" id="' + px + 'phs">' +
      formPhotos[px].map(function (p) { return WS.photoTag ? WS.photoTag(p, 'thumb', 'work photo, tap to take it off', ' data-fph="1"') : '<img class="thumb" src="' + p + '" alt="work photo, tap to take it off" data-fph="1">'; }).join('') +
      '<label class="addph">' + (nh && !formPhotos[px].length ? 'Not heard,<br>tap to add' : 'Add<br>photo') + '<input type="file" accept="image/*" capture="environment" id="' + px + 'file" hidden></label></div></div>' +
      '<datalist id="wsStockList">' + WS.state.stock.map(function (st) { return '<option value="' + esc(st.partNo || '') + '">' + esc(st.name) + '</option>'; }).join('') + '</datalist>' +
      '</div>';
  }
  function wireWorkForm(px, onChange) {
    var u = $(px + 'urgency');
    if (u) u.querySelectorAll('button').forEach(function (b) {
      b.onclick = function () {
        var was = b.classList.contains('on');
        u.querySelectorAll('button').forEach(function (x) { x.classList.remove('on'); });
        if (!was) b.classList.add('on');
        if (onChange) onChange();
      };
    });
    var pno = $(px + 'pno'), pd = $(px + 'pdesc');
    if (pno) pno.addEventListener('change', function () {
      var st = WS.state.stock.filter(function (x) { return x.partNo && x.partNo.toLowerCase() === pno.value.trim().toLowerCase(); })[0];
      if (st && !pd.value) pd.value = st.name;
      if (onChange) onChange();
    });
    var pm = $(px + 'pmore'), pa = $(px + 'padd');
    function wireRow(row) {
      var n = row.querySelector('[data-k="pno"]'), d = row.querySelector('[data-k="pdesc"]'), q = row.querySelector('[data-k="pqty"]');
      n.addEventListener('change', function () {
        var st = WS.state.stock.filter(function (x) { return x.partNo && x.partNo.toLowerCase() === n.value.trim().toLowerCase(); })[0];
        if (st && !d.value) d.value = st.name;
        if (onChange) onChange();
      });
      if (onChange) q.oninput = onChange;
      row.querySelector('[data-wprm]').onclick = function () { row.remove(); if (onChange) onChange(); };
    }
    if (pm) pm.querySelectorAll('[data-wpx]').forEach(wireRow);
    if (pa) pa.onclick = function () {
      pm.insertAdjacentHTML('beforeend', partRow());
      var row = pm.lastElementChild; wireRow(row);
      row.querySelector('[data-k="pdesc"]').focus();
    };
    var ff = $(px + 'file'), phs = $(px + 'phs');
    // tap a photo to take it off (asked first); the order on screen is the order kept
    if (phs) phs.onclick = function (ev) {
      var img = ev.target && ev.target.tagName === 'IMG' ? ev.target : null; if (!img) return;
      var at = Array.prototype.indexOf.call(phs.querySelectorAll('img.thumb'), img);
      if (at < 0 || !confirm('Take this photo off?')) return;
      formPhotos[px].splice(at, 1); img.remove();
      if (onChange) onChange();
    };
    if (ff) ff.onchange = function () {
      readPhoto(ff.files[0], function (url) {
        if (!url) return;
        // to the file store through the photo queue (22 Dec): the write up keeps only where it is, never the photo
        (WS.keepPhoto || function (a, u, b, d) { d(u); })(jobId, url, me && me.name, function (mark) {   // held until the write up is saved
          if (!formPhotos[px]) return;
          formPhotos[px].push(mark);
          var box = $(px + 'phs'); if (!box) return;
          var tmp = document.createElement('div'); tmp.innerHTML = WS.photoTag ? WS.photoTag(mark, 'thumb', 'work photo, tap to take it off', ' data-fph="1"') : '<img class="thumb" src="' + mark + '" alt="work photo, tap to take it off">';
          box.insertBefore(tmp.firstChild, box.lastElementChild);
          if (WS.fillStorePhotos) WS.fillStorePhotos(box);
        }, true);
        ff.value = '';
      });
    };
    ['labour', 'pqty'].forEach(function (k) { var e = $(px + k); if (e && onChange) e.oninput = onChange; });
  }
  function readWorkForm(px) {
    var v = function (k) { var e = $(px + k); return e ? e.value.trim() : ''; };
    var on = $(px + 'urgency') && $(px + 'urgency').querySelector('.on');
    var part = { partNo: v('pno'), desc: v('pdesc'), qty: v('pqty') };
    if (v('punit')) part.unit = v('punit');   // only kept when it is not each, so an old write up reads the same
    var parts = part.partNo || part.desc ? [part] : [], pm = $(px + 'pmore');
    if (pm) pm.querySelectorAll('[data-wpx]').forEach(function (r) {
      var g = function (k) { return r.querySelector('[data-k="' + k + '"]').value.trim(); };
      var p = { partNo: g('pno'), desc: g('pdesc'), qty: g('pqty') };
      if (g('punit')) p.unit = g('punit');
      if (p.partNo || p.desc) parts.push(p);
    });
    var out = {
      concern: v('concern'), location: v('location'), cause: v('cause'), fix: v('fix'),
      parts: parts, labour: v('labour'), urgency: on ? on.dataset.u : '',
      photos: (formPhotos[px] || []).slice(), odometer: v('odometer')
    };
    if (v('why')) out.extraWhy = v('why');   // only kept when something was written
    return out;
  }
  function saveWork(j, e, source, status) {
    e.id = WS.uid('w');
    e.by = me.name;
    e.at = WS.nowStamp();
    e.source = source;
    if (status) e.status = status;
    j.work = j.work || [];
    j.work.push(e);
    if (e.odometer) j.odometer = +e.odometer;
    WS.audit(j, me.name, (source === 'voice' ? 'Voice job card approved: ' : 'Work added: ') + (e.concern || 'work') + (e.location ? ', ' + e.location : ''));
    photosOnTheirWay(e);
  }
  function photosOnTheirWay(e) { if (WS.photoQ && window.NB && ((e && e.photos) || []).some(function (p) { return p && p.q && !p.path; })) setTimeout(function () { WS.photoQ.flush(); }, 400); }
  function typeWork(j) {
    sheet('Add a defect or work',
      '<div class="hint" style="margin-bottom:12px">Same fields as every job card, so the office reads it the same way.</div>' + workFormHtml({}, 't'),
      'Add to the job card', function () {
        var e = readWorkForm('t');
        if (!e.concern) { WS.toast('Put in the concern first.', 'bad'); return false; }
        saveWork(j, e, 'typed');
        WS.save();
        WS.toast('Added to the job card. The office can see it.', 'ok');
        render();
      });
    wireWorkForm('t');
  }

  /* go back into a write up (George, 2 Dec): change any field, add a photo or take one off. It stays the same entry, with who
     changed it and when, and the change goes on the job's history. */
  function editWork(j, id) {
    var w = (j.work || []).filter(function (x) { return x.id === id; })[0];
    if (!w || j.status === 'done') { render(); return; }
    sheet('Change this write up',
      '<div class="hint" style="margin-bottom:12px">Change anything, add a photo, or tap a photo to take it off. Then Save.</div>' + workFormHtml(w, 'e'),
      'Save changes', function () {
        var e = readWorkForm('e');
        if (!e.concern) { WS.toast('Put in the concern first.', 'bad'); return false; }
        var keys = ['concern', 'location', 'cause', 'fix', 'parts', 'labour', 'urgency', 'photos', 'odometer', 'extraWhy'];
        var was = JSON.stringify(keys.map(function (k) { return w[k] == null ? '' : w[k]; }));
        if (was === JSON.stringify(keys.map(function (k) { return e[k] == null ? '' : e[k]; }))) { WS.toast('Nothing was changed.', ''); return; }
        var photosWas = (w.photos || []).length;
        keys.forEach(function (k) { w[k] = e[k]; });
        w.editedBy = me.name; w.editedAt = WS.nowStamp();
        if (e.odometer) j.odometer = +e.odometer;
        var dp = (w.photos || []).length - photosWas;
        WS.audit(j, me.name, 'Work changed: ' + (w.concern || 'work') + (w.location ? ', ' + w.location : '') + (dp > 0 ? ' (' + dp + ' photo' + (dp > 1 ? 's' : '') + ' added)' : dp < 0 ? ' (' + (-dp) + ' photo' + (dp < -1 ? 's' : '') + ' taken off)' : ''));
        WS.save();
        photosOnTheirWay(w);
        WS.toast('Saved. The office can see the change.', 'ok');
        render();
      });
    wireWorkForm('e');
  }

  function voiceHtml(j) {
    if (vs.jobId !== j.id) { vClear(); vs = { jobId: j.id, stage: 'idle', words: 0, filled: 0, f: null }; }
    var sc = voiceScript(j), words = sc.said.split(' ');
    var h = '<div class="card vcard" id="vcard"><div class="ch"><h2>Job card</h2><span class="ptag">Voice preview</span></div>' +
      WS.jobHeaderHtml(j, me.name);
    if (vs.stage === 'idle' || vs.stage === 'done') {
      h += '<div class="vgo"><button type="button" class="btn vbtn" id="vGo">' + MIC + '<span>Speak the job card</span><span class="ptag sm">Preview</span></button>' +
        '<button type="button" class="btn alt" id="vType">Add work done</button></div>';
    } else if (vs.stage === 'listening') {
      h += '<div class="vlisten" role="status"><span class="vmic">' + MIC + '</span><div><b>Listening...</b><div class="muted sm">Playing a worked example</div></div></div>';
    } else {
      h += '<div class="vsaid"><div class="vlab">Example of what a fitter says</div><p>' + esc(words.slice(0, vs.words).join(' ')) + (vs.stage === 'typing' ? '<i class="vcaret"></i>' : '') + '</p></div>';
    }
    if (vs.stage === 'filling' || vs.stage === 'review') {
      var e = vs.f, fields = WS.WORK_FIELDS.concat([['odometer', 'Odometer']]);
      h += '<div class="vlab" style="margin-top:12px">Into the job card</div><div class="vgrid" id="vGrid">' + fields.map(function (x) {
        var k = x[0], t = fieldText(e, k), idx = FILL.indexOf(k);
        var shown = vs.stage === 'review' || (idx >= 0 && idx < vs.filled);
        var hl = vs.stage === 'filling' && idx === vs.filled - 1;
        var val = shown && t ? esc(t)
          : (vs.stage === 'review' || (vs.stage === 'filling' && idx < 0 && vs.filled >= FILL.length)) ? '<button type="button" class="vnh" data-nh="' + k + '">Not heard, tap to add</button>'
          : '<span class="vwait">...</span>';
        return '<div class="vk">' + esc(x[1]) + '</div><div class="vv' + (hl ? ' hl' : '') + '" data-vf="' + k + '">' + val + '</div>';
      }).join('') + '</div>';
      if (vs.stage === 'review') h += '<div class="vacts">' +
        '<button type="button" class="btn alt sm vspk" id="vSpk" aria-label="Read it back again">' + SPK + '<span>Read it back</span></button>' +
        '<button type="button" class="btn alt sm" id="vEdit">Edit</button>' +
        '<button type="button" class="btn sm" id="vOk">Approve</button></div>';
    }
    if (vs.stage === 'edit') {
      h += '<div class="vlab" style="margin-top:12px">Check and change anything</div>' + workFormHtml(vs.f, 'v', true) +
        '<div class="vacts"><button type="button" class="btn alt sm" id="vCancel">Cancel</button><button type="button" class="btn sm" id="vOk">Approve</button></div>';
    }
    var work = j.work || [];
    if (work.length) h += '<div class="vlab" style="margin-top:14px">On this job card</div>' + work.map(function (w) {
      var can = j.status !== 'done' && w.id;   // 2 Dec: "we want to be able to click on it and edit it": a tap on the write up itself opens it too
      return (can ? '<div class="wtap" data-wtap="' + esc(w.id) + '" title="Tap to change this">' + WS.workHtml(w) + '</div>' : WS.workHtml(w)) +
        (can ? '<button type="button" class="btn alt sm wedit" data-wedit="' + esc(w.id) + '">Change this or add a photo</button>' : '');
    }).join('');
    h += '</div>';
    return h;
  }
  function paintVoice() {
    var j = WS.job(jobId), el = $('vcard');
    if (!j || !el || view !== 'job') return;
    var t = document.createElement('div');
    t.innerHTML = voiceHtml(j);
    el.parentNode.replaceChild(t.firstChild, el);
    wireVoice(j);
  }
  function wireVoice(j) {
    if ($('vType')) $('vType').onclick = function () { typeWork(j); };
    document.querySelectorAll('[data-wedit]').forEach(function (b) { b.onclick = function () { editWork(j, b.dataset.wedit); }; });
    document.querySelectorAll('[data-wtap]').forEach(function (b) { b.onclick = function () { editWork(j, b.dataset.wtap); }; });
    if ($('vGo')) $('vGo').onclick = function () {
      vClear();
      var sc = voiceScript(j), n = sc.said.split(' ').length;
      vs.stage = 'listening'; vs.words = 0; vs.filled = 0; vs.f = sc.entry;
      paintVoice();
      vLater(function () {
        vs.stage = 'typing'; paintVoice();
        for (var i = 1; i <= n; i++) (function (k) { vLater(function () { vs.words = k; paintVoice(); }, k * 80); })(i);
        var t0 = n * 80 + 350;
        vLater(function () { vs.stage = 'filling'; vs.filled = 0; paintVoice(); }, t0);
        for (var f = 1; f <= FILL.length; f++) (function (k) { vLater(function () { vs.filled = k; paintVoice(); }, t0 + k * 380); })(f);
        vLater(function () { vs.stage = 'review'; paintVoice(); vReadBack(); }, t0 + FILL.length * 380 + 450);
      }, 2000);
    };
    if ($('vSpk')) $('vSpk').onclick = vReadBack;
    function edit(focus) {
      vs.stage = 'edit'; paintVoice();
      if (focus === 'photos') { var ff = $('vfile'); if (ff) ff.click(); }
      else if (focus && $('v' + focus)) $('v' + focus).focus();
    }
    if ($('vEdit')) $('vEdit').onclick = function () { edit(); };
    document.querySelectorAll('[data-nh]').forEach(function (b) { b.onclick = function () { edit(b.dataset.nh); }; });
    if (vs.stage === 'edit') wireWorkForm('v');
    if ($('vCancel')) $('vCancel').onclick = function () { vs.stage = 'review'; paintVoice(); };
    if ($('vOk')) $('vOk').onclick = function () {
      var e = vs.stage === 'edit' ? readWorkForm('v') : JSON.parse(JSON.stringify(vs.f));
      try { if (window.speechSynthesis) speechSynthesis.cancel(); } catch (err) { }
      saveWork(j, e, 'voice');
      vs.stage = 'done';
      WS.save();
      WS.toast('Added to the job card. The office can see it.', 'ok');
      paintVoice();
    };
  }

  function wireJob() {
    var j = WS.job(jobId);
    wireVoice(j);
    $('jBack').onclick = function () { view = 'jobs'; render(); };
    if ($('jOn')) $('jOn').onclick = function () { clockOn(j); };
    if ($('jOff')) $('jOff').onclick = function () { clockOff(j); };
    if ($('jSheet')) $('jSheet').onclick = function () { ensureSheet(j); view = 'sheet'; render(); };
    document.querySelectorAll('[data-tgo]').forEach(function (b) { b.onclick = function (e) { e.stopPropagation(); startDefect(j, b.dataset.tgo); }; });
    document.querySelectorAll('[data-task]').forEach(function (t) {
      t.onclick = function () {
        var task = j.tasks.filter(function (x) { return x.id === t.dataset.task; })[0];
        if (!task) return;
        if (WS.formFor(j) && sheetTask(task)) { ensureSheet(j); view = 'sheet'; render(); return; }   // the sheet step is the sheet
        if (!task.done && task.bd && !String(task.fix || '').trim()) { askWriteUps(j, [task], function () { render(); }); return; }   // a booked defect: what was done first
        if (checkLocked(j, task)) { WS.toast('Do the sheet first: the checks unlock when every item on it is marked.', 'bad'); return; }
        task.done = !task.done;
        if (task.done) {   // ticked while the clock was on it: the time stops going on this step, the job clock runs on
          var rc = (j.clockOns || []).filter(function (x) { return x.fitterId === me.id && !x.end && x.task === task.id; })[0];
          if (rc) { var at = clockStamp(); if (String(rc.start) === at) delete rc.task; else { rc.end = at; j.clockOns.push({ fitterId: me.id, start: at, end: '' }); } }
        }
        WS.audit(j, me.name, (task.done ? 'Ticked' : 'Unticked') + ' task: ' + task.text);
        WS.save();
        render();
      };
    });
    document.querySelectorAll('[data-rmpart]').forEach(function (b) {
      b.onclick = function () {
        var p0 = j.parts[+b.dataset.rmpart];
        if (!p0 || !confirm('Take ' + p0.name + ' off this job?')) return;
        var p = j.parts.splice(+b.dataset.rmpart, 1)[0];
        var back = WS.stockBack ? WS.stockBack(p) : null;   // back on the shelf (audit C19)
        WS.audit(j, me.name, 'Removed part: ' + p.name + (back ? ', ' + p.qty + ' back in stock' : ''));
        WS.save();
        render();
      };
    });
    $('jAddPart').onclick = function () { addPart(j); };
    if ($('jExtra')) $('jExtra').onclick = function () { raiseExtra(j); };
    if ($('jLib')) $('jLib').onclick = function () { library(j); };
    wireDefects(j);
    if (WS.wireRectPhotos) { WS.wireRectPhotos($('jRectPh'), function () { return me.name; }, function () { render(); }); if (WS.fillStorePhotos) WS.fillStorePhotos($('jRectPh')); }   // photos of what was done (Danielle 56368, 8 Dec)
    wireMic('jNotes', 'jMic');
    var saveNotes = function (quiet) {
      var box = $('jNotes'), nv = box ? mergeNotes(boxBase(box, j), box.value, j.fitterNotes) : '';
      if (box) { box.dataset.base = nv; if (box.value !== nv) box.value = nv; }   // the box now shows what is saved, with anything added on another iPad
      if (nv === (j.fitterNotes || '')) { setDraft(j.id, null); if (!quiet) WS.toast('Notes saved.', 'ok'); return; }   // already saved as you left the box
      j.fitterNotes = nv; j.fitterNotesBy = me.name; j.fitterNotesAt = WS.nowStamp(); setDraft(j.id, null);   // who wrote it and when, for the office (8 Dec)
      WS.audit(j, me.name, 'Rectification updated');
      if (quiet) quietAt = Date.now();
      WS.save();
      if (!quiet) WS.toast('Notes saved.', 'ok');
    };
    $('jSaveNotes').onclick = function () { saveNotes(false); };
    $('jNotes').onchange = function () { saveNotes(true); };   // saved when you leave the box, so nothing typed is lost
    $('jNotes').oninput = function () { setDraft(j.id, this.value, this.dataset.base); };
    if (noteDraft(j) != null) saveNotes(true);   // a draft from before a reload: save it now
    var ph = $('jPhoto');
    if (ph) ph.onchange = function () {
      readPhoto(ph.files[0], function (url) {
        (WS.keepPhoto || function (a, u, b, d) { d(u); })(j.id, url, me.name, function (mark) {   // to the file store (22 Dec)
          var jj = WS.job(j.id) || j;
          jj.photos = jj.photos || [];
          jj.photos.push(mark);
          WS.audit(jj, me.name, 'Added a photo');
          WS.save();
          render();
        });
      });
    };
    document.querySelectorAll('[data-prob]').forEach(function (b) {
      b.onclick = function () { problem(j, b.dataset.prob); };
    });
    if ($('jProb2')) $('jProb2').onclick = function () { problem(j, 'waiting_parts'); };
    if ($('jDone')) $('jDone').onclick = function () { finish(j); };
    if (WS.bdFitterWire) WS.bdFitterWire(j);
  }

  /* clock ons are stamped to the second, so a job just started reads 00:00:00 and counts up
     (the minute stamps used elsewhere would start it part way through the minute) */
  function clockStamp() { var d = new Date(); return WS.stampOf(d).slice(0, -2) + String(d.getSeconds()).padStart(2, '0'); }
  var lastFlip = {}, resumeAt = 0;
  /* a double or triple tap on the SAME button is ignored for a second; a different button always works
     (Start and Pause are the same button on screen, so they share one key per job) */
  function tooSoon(k, ms) { k = k || 'x'; var n = Date.now(); if (n - (lastFlip[k] || 0) < (ms || 1000)) return true; lastFlip[k] = n; return false; }
  /* double taps on the clock (9 Dec, Aaron: 11:35-11:35, 11:35-11:36, then 11:36 on). A repeat tap on Start or Pause inside
     3 seconds is ignored. A Pause within 5 minutes of starting the job, or a Start within 5 minutes of coming off the same
     job, asks first (Jack, 9 Dec: 5 minutes, not 2) in a big box in the middle of the screen; No leaves the clock as it is. */
  var QUICK_MS = 300000, FLIP_MS = 3000;
  function runSince(j) {   // when his clock on this job started, back through the stretches a defect change split it into
    var mine = (j.clockOns || []).filter(function (c) { return c.fitterId === me.id; });
    var cur = mine.filter(function (c) { return !c.end; })[0]; if (!cur) return '';
    var s = String(cur.start), k = 0, prev;
    while (k++ < 60 && (prev = mine.filter(function (c) { return c.end && String(c.end) === s && String(c.start) !== s; })[0])) s = String(prev.start);
    return s;
  }
  function lastOff(j) { var e = ''; (j.clockOns || []).forEach(function (c) { if (c.fitterId === me.id && c.end && String(c.end) > e) e = String(c.end); }); return e; }
  function agoMs(st) { var t = st ? new Date(st).getTime() : NaN; return isNaN(t) ? Infinity : Date.now() - t; }
  function agoText(ms) { var m = Math.floor(ms / 60000); return m < 1 ? 'less than a minute ago' : m === 1 ? '1 minute ago' : m + ' minutes ago'; }
  function quickAsk(title, yes, no, onYes) {
    if (document.getElementById('fQuick')) return;   // one at a time: a tap behind it does nothing
    var d = document.createElement('div');
    d.id = 'fQuick'; d.setAttribute('role', 'alertdialog');
    d.innerHTML = '<div class="fq-card"><div class="fq-t" data-qt></div><div class="fq-b">' +
      '<button type="button" class="fq-yes" data-qyes></button><button type="button" class="fq-no" data-qno></button></div></div>';
    d.querySelector('[data-qt]').textContent = title;
    d.querySelector('[data-qyes]').textContent = yes;
    d.querySelector('[data-qno]').textContent = no;
    document.body.appendChild(d);
    d.querySelector('[data-qyes]').onclick = function () { d.remove(); onYes(); };
    d.querySelector('[data-qno]').onclick = function () { d.remove(); render(); };
  }
  function clockBanner(j, running) {
    if (running) return '<div class="fClk on" id="fClkBan">ON: ' + esc(j.no) + ' since ' + esc(String(runSince(j) || running.start).slice(11, 16)) + '</div>';
    if (j.status === 'done' || j.status === 'qc') return '';
    return '<div class="fClk off" id="fClkBan">OFF<span>Not clocked on to ' + esc(j.no) + '</span></div>';
  }
  /* ---------------- + Add a job (George's voice note 55941) ----------------
     A job that is not on their list (a lorry that turned up, work they were sent out to): they type the reg, pick the
     customer if it is a lorry we have never had, the job type and what the job is, and it starts. On Other, the time since
     the Other started goes on the new job (makejob.js), so nothing is left under Other to mend. Customers are only picked:
     a new customer is added in the office. */
  function addJobSheet(pre) {
    pre = typeof pre === 'string' ? pre : '';
    var e = myDay(), a = WS.dayActive(e), useOther = a && a.k === 'other' && WS.canMakeJob(me.id, a) ? a : null;
    var guess = useOther ? WS.regInNote(a.note) : null;
    var T = Object.keys(WS.state.settings.standardTimes || {}); if (WS.bookTypes) T = WS.bookTypes(T);   // an MOT is one job (8 Dec)
    var defType = T.indexOf('Repair') >= 0 ? 'Repair' : T[0] || '';
    var ops = WS.pickOps().slice().sort(function (x, y) { return String(x.name).localeCompare(String(y.name)); });
    sheet('Add a job',
      (useOther ? '<label class="inline" style="gap:10px;align-items:flex-start;margin-bottom:12px"><input type="checkbox" id="ajOther" checked style="width:22px;height:22px;margin-top:1px">' +
        '<span><b>Put my Other time on it</b><div class="muted sm">Since ' + esc(String(a.start).slice(11, 16)) + (a.note ? ': ' + esc(a.note) : '') + '</div></span></label>' : '') +
      '<label class="f"><span class="lb">Reg</span><input class="in" id="ajReg" maxlength="12" autocapitalize="characters" placeholder="Like MK75 JZP" value="' + esc(guess ? guess.reg : pre) + '"></label>' +
      '<div class="hint" id="ajFound" style="margin:-4px 0 10px"></div><div id="ajOpen"></div>' +
      '<label class="f" id="ajOpWrap"><span class="lb">Customer</span><select class="in" id="ajOp"><option value="">Pick the customer</option>' +
        ops.map(function (o) { return '<option value="' + esc(o.id) + '">' + esc(o.name) + '</option>'; }).join('') + '</select></label>' +
      '<div id="ajNear"></div>' +
      '<label class="f"><span class="lb">Job type</span><select class="in" id="ajType">' + T.map(function (t) { return '<option' + (t === defType ? ' selected' : '') + '>' + esc(t) + '</option>'; }).join('') + '</select></label>' +
      '<label class="f"><span class="lb">What is the job</span><input class="in" id="ajNote" maxlength="200" value="' + esc(useOther ? a.note || '' : '') + '" placeholder="Like: exhaust replacement"></label>',
      'Add and start', function () {
        var reg = String($('ajReg').value).trim().toUpperCase(), v = WS.vehicleByReg(reg), nv = null, note = $('ajNote').value.trim(), type = $('ajType').value;
        if (!regKey(reg)) { WS.toast('Type the reg.', 'bad'); return false; }
        if (!v) {
          var op = $('ajOp').value;
          if (!op) { WS.toast(reg + ' is new to us: pick the customer. Not on the list? Ask the office to add them.', 'bad'); return false; }
          // a reg one character off one already on a fleet: asked once, "Did you mean" (regnear.js)
          if (WS.regNearAsk && WS.regNearAsk({ reg: reg, opId: op, dv: null, box: $('ajNear'), go: function (c) {
            if (c.v) $('ajReg').value = c.v.reg;
            var b = document.getElementById('shOk'); if (b) b.click();
          } })) return false;
          nv = { id: WS.uid('v'), reg: WS.normReg ? WS.normReg(reg) : reg, vin: '', make: '', model: '', year: '', type: '', operatorId: op, odometer: 0, pmiWeeks: 6, lastPmi: '', nextPmi: '', annualTest: '',
            brakeTest: '', tacho: '', loler: '', vor: false, notes: 'Added on the iPad by ' + me.name + ': fill in the make, model and dates on Vehicles.', docs: [] };
        } else if (!v.operatorId || !WS.operator(v.operatorId)) { WS.toast(reg + ' is not on a customer\'s fleet. Ask the office.', 'bad'); return false; }
        if (!type) { WS.toast('Pick the job type.', 'bad'); return false; }
        if (!note) { WS.toast('Say what the job is.', 'bad'); return false; }
        // a job already open on this lorry is shown first, so the same work is never booked twice (8 Dec); a second tap adds it
        var oj = v ? openJobsOn(v.id) : [], ob = $('ajOpen');
        if (oj.length && ob && ob.dataset.shown !== regKey(reg)) {
          ob.dataset.shown = regKey(reg);
          ob.innerHTML = '<div class="fj-warn">' + esc(v.reg) + ' already has ' + (oj.length > 1 ? oj.length + ' open jobs' : 'an open job') + '. Take it below, or tap Add and start again for a new job.</div>' + oj.map(jobPick).join('');
          bindTake(ob); ob.scrollIntoView({ block: 'nearest' });
          return false;
        }
        if (tooSoon('addjob')) return false;
        if (useOther && $('ajOther') && $('ajOther').checked) {
          var o = { fitterId: me.id, date: today(), start: useOther.start, vehicleId: v ? v.id : '', newVehicle: nv, type: type, note: note, who: me.name, running: true };
          var res = WS.jobFromEntry(o);   // an overlap with another clock of theirs is refused, with what to do
          if (res.err) { WS.toast(res.err, 'bad'); return false; }
          jobId = res.job.id; view = 'job';
          WS.toast(res.job.no + ' started on ' + ((WS.vehicle(res.job.vehicleId) || {}).reg || reg) + ', with your Other time since ' + String(useOther.start).slice(11, 16) + '.', 'ok');
          render();
          return;
        }
        if (nv) WS.state.vehicles.push(nv);
        var veh = nv || v;
        var j = {
          id: WS.uid('j'), no: 'JC' + WS.nextNo(WS.state.jobs, 1000), vehicleId: veh.id, operatorId: veh.operatorId,
          type: type, date: today(), bay: '', fitterId: me.id, estHours: WS.stdTime(type), order: 99, priority: 'normal',
          source: 'iPad', status: 'booked',
          tasks: (WS.tasksFor ? WS.tasksFor(type) : ((WS.JOB_TASKS || {})[type] || [])).map(function (x, i) { return { id: 't' + i, text: x, done: false }; }),
          notes: note, orderNo: '', parts: [], clockOns: [], photos: [], inspection: null, defects: [], qc: null, invoiceId: '',
          createdAt: WS.nowStamp(), audit: [{ at: WS.nowStamp(), who: me.name, what: 'Job card added on the iPad' }]
        };
        WS.state.jobs.push(j);
        jobId = j.id; view = 'job';
        clockOn(j);   // saves, and ends lunch or waiting as any start does
      });
    var found = function () {
      var v = WS.vehicleByReg($('ajReg').value), o = v && WS.operator(v.operatorId);
      if ($('ajOpen') && $('ajOpen').dataset.shown !== regKey($('ajReg').value)) { $('ajOpen').innerHTML = ''; $('ajOpen').dataset.shown = ''; }
      $('ajFound').textContent = v ? v.reg + (v.make ? ', ' + v.make : '') + (o ? ', ' + o.name : '') : regKey($('ajReg').value).length >= 4 ? 'Not one we have had before: pick the customer.' : '';
      $('ajOpWrap').style.display = v ? 'none' : '';
    };
    $('ajReg').oninput = found; found();
  }
  function parked(j) { return !!j && (j.status === 'hold' || j.status === 'cancelled'); }

  /* ---------------- Find a job (8 Dec) ----------------
     A technician types a reg (or part of one) and sees every open job on that lorry: booked, any date, his, someone else's or
     no one's. Take this job puts it on his day (today, in his name) and opens it; the office sees who took it and when (the
     job's taken, its audit and the job card). No job open: Add a job with the reg filled in. Never a second job for the same work. */
  function openJobsOn(vid) {
    return WS.state.jobs.filter(function (j) { return j.vehicleId === vid && !j.invoiceId && !/^(done|qc|cancelled)$/.test(j.status || ''); })
      .sort(function (a, b) { return String(a.date || '').localeCompare(String(b.date || '')); });
  }
  function runningBy(j) { var c = (j.clockOns || []).filter(function (c) { return !c.end && c.fitterId !== me.id; })[0]; return c ? WS.fitter(c.fitterId) || { name: 'Someone' } : null; }
  function onMyDay(j) { return onIt(j) && j.date === today(); }
  /* taken on another iPad in the last 15 minutes (review 8 Dec): said before anyone takes it again */
  function justTaken(j) {
    var t = j && j.taken; if (!t || !t.at || t.fid === me.id) return null;
    var a = new Date(t.at).getTime(); return !isNaN(a) && Date.now() - a < 15 * 60000 ? t : null;
  }
  function jobPick(j) {
    var f = j.fitterId && WS.fitter(j.fitterId), on = runningBy(j), tk = justTaken(j);
    var who = !f ? 'No one on it yet' : f.id === me.id ? 'Yours' : f.name;
    var when = !j.date ? 'no date' : j.date === today() ? 'today' : WS.dayName(j.date);
    var what = String(j.notes || '').split('\n')[0].trim();
    var act = parked(j) ? '<div class="fj-why">On hold: ask the office</div>'
      : on ? '<div class="fj-why">' + esc(on.name) + ' is on it now</div>'
      : '<button type="button" class="btn fj-take" data-fjtake="' + esc(j.id) + '">' + (onMyDay(j) ? 'Open it' : 'Take this job') + '</button>';
    return '<div class="fj-row" data-fjrow="' + esc(j.id) + '"><div class="fj-main"><div class="fj-top"><b>' + esc(j.no) + '</b> <span>' + esc(j.type || 'Job') + '</span></div>' +
      (what ? '<div class="fj-what">' + esc(what.slice(0, 120)) + '</div>' : '') +
      '<div class="fj-who">' + esc(who) + ', ' + esc(when) + '</div>' +
      (tk ? '<div class="fj-taken" style="font-size:18px;font-weight:800;color:var(--bad,#c0262d);margin-top:4px">Taken by ' + esc(tk.by || 'someone') + ' at ' + esc(String(tk.at).slice(11, 16)) + '</div>' : '') + '</div>' + act + '</div>';
  }
  function topSheet() { var m = document.querySelectorAll('.mask'); return m.length ? m[m.length - 1] : null; }
  function closeTop() { var m = topSheet(); if (m) m.remove(); document.body.style.overflow = ''; }
  function bindTake(box) { box.querySelectorAll('[data-fjtake]').forEach(function (b) { b.onclick = function () { closeTop(); takeJob(b.dataset.fjtake); }; }); }
  function takeJob(id) {
    var j = WS.job(id); if (!j) return;
    if (tooSoon('take:' + id)) return;
    if (parked(j)) { WS.toast('The office has taken this job off the calendar. Ask them before you start it.', 'bad'); return; }
    if (j.invoiceId || /^(done|qc)$/.test(j.status || '')) { WS.toast(j.no + ' is finished already.', 'bad'); render(); return; }
    var on = runningBy(j); if (on) { WS.toast(on.name + ' is on ' + j.no + ' now. Ask him, or the office.', 'bad'); return; }
    var tk = justTaken(j);
    if (tk && !onMyDay(j) && !confirm('Taken by ' + (tk.by || 'someone') + ' at ' + String(tk.at).slice(11, 16) + '.\n\nTake ' + j.no + ' from them?')) return;
    if (!onMyDay(j)) {
      var was = j.fitterId && WS.fitter(j.fitterId), fromDate = j.date || '';
      j.taken = { by: me.name, fid: me.id, at: WS.nowStamp(), fromFid: j.fitterId || '', fromName: was ? was.name : '', fromDate: fromDate };
      j.fitterId = me.id; j.date = today(); j.order = 99;
      if (j.helpers) j.helpers = j.helpers.filter(function (x) { return x !== me.id; });
      WS.audit(j, me.name, 'Taken on the iPad' + (was && was.id !== me.id ? ' from ' + was.name : was ? '' : ' (no one was on it)') + (fromDate && fromDate !== today() ? ', it was on ' + fromDate : ''));
      WS.save();
      WS.toast(j.no + ' is on your day now. The office can see you took it.', 'ok');
    }
    jobId = j.id; view = 'job'; render();
  }
  function findJobSheet(pre) {
    sheet('Find a job',
      '<label class="f"><span class="lb fj-lb">Reg</span><input class="in fj-reg" id="fjReg" maxlength="12" autocapitalize="characters" autocomplete="off" placeholder="Type the reg, like MK75 JZP" value="' + esc(pre || '') + '"></label>' +
      '<div id="fjList"></div>', null, null);
    var paint = function () {
      var box = $('fjList'); if (!box) return;
      var typed = String($('fjReg').value || '').trim().toUpperCase(), k = regKey(typed);
      if (k.length < 3) { box.innerHTML = '<div class="fj-hint">Type 3 or more letters or numbers of the reg.</div>'; return; }
      var vs = WS.state.vehicles.filter(function (v) { return v && regKey(v.reg).indexOf(k) >= 0 && (!WS.isSold || !WS.isSold(v) || openJobsOn(v.id).length); })
        .sort(function (a, b) { return (regKey(a.reg) === k ? 0 : 1) - (regKey(b.reg) === k ? 0 : 1); });
      var groups = vs.map(function (v) { return { v: v, jobs: openJobsOn(v.id) }; }).filter(function (g) { return g.jobs.length; }).slice(0, 6);
      var add = WS.jobFromEntry ? '<button type="button" class="btn fj-add" id="fjAdd">+ Add a job' + (groups.length ? ' instead' : '') + '</button>' : '';
      box.innerHTML = groups.length ? groups.map(function (g) {
        var o = WS.operator(g.v.operatorId);
        return '<div class="fj-veh"><div class="fj-vh"><span class="reg">' + esc(g.v.reg) + '</span>' + (o ? ' <b>' + esc(o.name) + '</b>' : '') + '</div>' + g.jobs.map(jobPick).join('') + '</div>';
      }).join('') + '<div class="fj-foot">Not one of these?' + add + '</div>'
        : '<div class="fj-none"><div class="fj-big">No open job on ' + esc(vs.length === 1 ? vs[0].reg : typed) + '</div>' + add + '</div>';
      bindTake(box);
      if ($('fjAdd')) $('fjAdd').onclick = function () { var r = vs.length === 1 ? vs[0].reg : typed; closeTop(); addJobSheet(r); };
    };
    $('fjReg').oninput = paint; paint();
    try { $('fjReg').focus(); } catch (x) { }
  }
  (function () {
    var css = document.createElement('style');
    css.textContent = '.fj-btn{font-weight:800}.fj-lb{font-size:18px;font-weight:800}.fj-reg{font-size:24px;font-weight:800;letter-spacing:1px;text-transform:uppercase}' +
      '.fj-hint{font-size:16px;color:var(--muted);margin-top:6px}.fj-veh{margin-top:14px}.fj-vh{display:flex;gap:10px;align-items:center;font-size:18px;margin-bottom:6px}' +
      '.fj-row{display:flex;gap:12px;align-items:center;justify-content:space-between;padding:12px 0;border-top:1px solid var(--line)}' +
      '.fj-main{min-width:0;flex:1}.fj-top{font-size:20px;font-weight:800}.fj-top span{font-size:16px;font-weight:700;color:var(--muted)}' +
      '.fj-what{font-size:16px;font-weight:600;margin-top:2px}.fj-who{font-size:16px;font-weight:700;margin-top:2px}' +
      '.fj-take{font-size:18px;font-weight:800;padding:14px 18px;white-space:nowrap}.fj-why{font-size:16px;font-weight:800;color:var(--warn);text-align:right}' +
      '.fj-none{margin-top:14px}.fj-big{font-size:22px;font-weight:800;margin-bottom:12px}.fj-foot{display:flex;gap:12px;align-items:center;flex-wrap:wrap;margin-top:16px;font-size:16px;font-weight:700}' +
      '.fj-add{font-size:17px;font-weight:800}.fj-warn{font-size:17px;font-weight:800;color:var(--warn);margin:4px 0 6px}' +
      '.fClk{font-size:30px;font-weight:900;text-align:center;padding:14px 12px;border-radius:14px;margin-bottom:14px;color:#fff;letter-spacing:.5px}' +
      '.fClk.on{background:#1a7f37}.fClk.off{background:#4b5563}.fClk span{display:block;font-size:18px;font-weight:700;letter-spacing:0;margin-top:2px}' +
      '#fQuick{position:fixed;inset:0;z-index:100000;background:rgba(0,0,0,.55);display:flex;align-items:center;justify-content:center;padding:16px}' +
      '#fQuick .fq-card{background:#fff;color:#111;max-width:560px;width:100%;padding:28px 22px;border-radius:18px;text-align:center;box-shadow:0 12px 40px rgba(0,0,0,.4)}' +
      '#fQuick .fq-t{font-size:28px;font-weight:900;line-height:1.25}#fQuick .fq-b{display:flex;gap:12px;margin-top:24px}' +
      '#fQuick button{flex:1;font-size:22px;font-weight:800;padding:18px 10px;border-radius:12px;border:0;cursor:pointer}' +
      '#fQuick .fq-yes{background:#1a7f37;color:#fff}#fQuick .fq-no{background:#e5e7eb;color:#111}';
    document.head.appendChild(css);
  })();
  function clockOn(j, taskId, sure) {
    if (!sure && tooSoon('clock:' + j.id, FLIP_MS)) { WS.toast('Got it. Wait a moment before tapping again.', ''); return; }   // a repeat tap inside 3 s: ignored, and said so
    if (parked(j)) { WS.toast('The office has taken this job off the calendar. Ask them before you start it.', 'bad'); render(); return; }
    if ((j.clockOns || []).some(function (c) { return c.fitterId === me.id && !c.end; })) { render(); return; }   // already on it (a double tap)
    var offAgo = agoMs(lastOff(j));
    if (!sure && offAgo >= 0 && offAgo < QUICK_MS) {
      quickAsk('You clocked off this job ' + agoText(offAgo) + '. Clock back on?', 'Yes, clock back on', 'No, stay off',
        function () { clockOn(WS.job(j.id) || j, taskId, true); });
      return;
    }
    var mf = myFitter();
    if (mf) {   // starting a job ends lunch or waiting, and puts them on site for the day if they had not clocked on
      var de = WS.dayEntry(mf, today()), was = !de || !de.on || de.off;
      de = dayOn(clockStamp());
      var da = WS.dayActive(de);
      if (!da || da.k !== 'clinic') endStatus(de, clockStamp());   // a job at a clinic keeps them at the clinic
      de.resume = '';
      mf.dayLog = mf.dayLog.slice(-62);
      if (was) WS.toast('Clocked on for the day too.', '');
    }
    var prev = openJob();
    if (prev && prev.id !== j.id) {
      prev.clockOns.forEach(function (c) { if (c.fitterId === me.id && !c.end) c.end = clockStamp(); });
      WS.audit(prev, me.name, 'Clocked off (moved to ' + (WS.vehicle(j.vehicleId) || {}).reg + ')');
      WS.toast('Paused ' + (WS.vehicle(prev.vehicleId) || {}).reg + '.', '');
    }
    j.clockOns = j.clockOns || [];
    var openD = (j.tasks || []).filter(function (t) { return t.bd && !t.done; }), stretch = { fitterId: me.id, start: clockStamp(), end: '' };
    if (taskId) stretch.task = taskId; else if (openD.length === 1) stretch.task = openD[0].id;   // one defect left: the time is on it
    j.clockOns.push(stretch);
    if (!j.fitterId) j.fitterId = me.id;
    if (j.status === 'booked' || j.status === 'in_bay') j.status = 'in_progress';
    else if (j.status === 'waiting_parts') { j.status = 'in_progress'; WS.audit(j, me.name, 'Back on it (parts here)'); }
    WS.audit(j, me.name, 'Clocked on');
    WS.save();
    WS.toast('Started ' + (WS.vehicle(j.vehicleId) || {}).reg + '. The office can see it live.', 'ok');
    render();
  }

  function clockOff(j, sure) {
    if (!sure && tooSoon('clock:' + j.id, FLIP_MS)) { WS.toast('Got it. Wait a moment before tapping again.', ''); return; }   // a repeat tap inside 3 s: ignored, and said so
    if (!(j.clockOns || []).some(function (c) { return c.fitterId === me.id && !c.end; })) { render(); return; }   // already paused (a double tap)
    var onAgo = agoMs(runSince(j));
    if (!sure && onAgo >= 0 && onAgo < QUICK_MS) {
      quickAsk('You only clocked on ' + agoText(onAgo) + '. Clock off ' + j.no + ' now?', 'Yes, clock off', 'No, keep me on',
        function () { clockOff(WS.job(j.id) || j, true); });
      return;
    }
    j.clockOns.forEach(function (c) { if (c.fitterId === me.id && !c.end) c.end = clockStamp(); });
    var de = myDay(), da = WS.dayActive(de);
    if (da && da.k === 'assist' && da.aj === j.id) { da.end = clockStamp(); de.resume = da.job || ''; }
    WS.audit(j, me.name, da && da.k === 'assist' && da.aj === j.id ? 'Stopped assisting' : 'Clocked off');
    WS.save();
    WS.toast('Paused.', 'ok');
    render();
  }

  function addPart(j) {
    var opts = WS.state.stock.map(function (s) {
      return '<option value="' + s.id + '">' + esc(s.name + ' · bin ' + s.bin + ' · ' + s.qty + ' left') + '</option>';
    }).join('');
    sheet('Add a part',
      '<label class="f"><span class="lb">Find it</span><input class="in" id="pFind" placeholder="Type a name or part number, like bulb or filter" autocomplete="off"></label>' +
      '<div id="pList" class="aplist"></div>' +
      '<select class="in" id="pSel" hidden><option value="">Pick a part</option>' + opts + '</select>' +
      '<div id="pFlag"></div>' +
      '<label class="f"><span class="lb">Or type a part that is not on the shelf</span><input class="in" id="pName" placeholder="Part name"></label>' +
      '<label class="f"><span class="lb">Part number (if you have it)</span><input class="in" id="pNo"></label>' +
      '<label class="f"><span class="lb">How many</span><input class="in" id="pQty" type="number" value="1" min="0.01" step="any"></label>',
      'Add', function () {
        var sel = $('pSel'), typed = $('pName').value.trim();
        var item = WS.stockItem(sel.value);
        var name = typed || (item ? item.name : '');
        if (!name) { WS.toast('Pick or type a part.', 'bad'); return false; }
        var qty = parseFloat($('pQty').value); if (!(qty > 0)) { WS.toast('How many is more than 0.', 'bad'); return false; }
        var fromShelf = !typed && item;
        var neg = fromShelf ? WS.stockOut(item, qty) : false;
        j.parts = j.parts || [];
        var part = { name: name, partNo: fromShelf ? item.partNo : $('pNo').value.trim(), qty: qty, cost: fromShelf ? item.cost : 0 };
        if (fromShelf) { part.stockId = item.id; if (+item.sell > 0) part.sell = +item.sell; }   // the shelf's own sell price, not cost plus a markup (audit C14)
        if (neg) WS.toast('Stock now shows ' + item.qty + ' of ' + item.name + '. The office will count it.', 'ok');
        if (!fromShelf) part.noCost = true;   // the office puts the price on at QC
        j.parts.push(part);
        WS.audit(j, me.name, 'Used ' + qty + ' x ' + name);
        WS.save();
        render();
      });
    var find = $('pFind');
    if (find) find.oninput = function () {
      var words = String(find.value).toLowerCase().split(/\s+/).filter(Boolean);
      var hits = words.length ? WS.state.stock.filter(function (s) { var t = ((s.name || '') + ' ' + (s.partNo || '')).toLowerCase(); return words.every(function (w) { return t.indexOf(w) >= 0; }); }).slice(0, 10) : [];
      $('pList').innerHTML = hits.map(function (s) { return '<button type="button" class="apitem" data-pfind="' + s.id + '"><b>' + esc(s.name) + '</b> <span class="muted sm">' + esc((s.partNo ? s.partNo + ' · ' : '') + 'bin ' + s.bin + ' · ' + s.qty + ' left') + '</span></button>'; }).join('') +
        (words.length && !hits.length ? '<div class="muted sm" style="padding:6px 2px">Not on the shelf. Type it below and the office will price it.</div>' : '');
      document.querySelectorAll('[data-pfind]').forEach(function (b) { b.onclick = function () { $('pSel').value = b.dataset.pfind; $('pName').value = ''; $('pSel').onchange(); $('pList').innerHTML = '<div class="note sm">Picked ' + esc(WS.stockItem(b.dataset.pfind).name) + '.</div>'; }; });
    };
    var sel = $('pSel');
    if (sel) sel.onchange = function () {
      var f = $('pFlag'); f.innerHTML = '';
      var it = WS.stockItem(sel.value);
      if (!it) return;
      if (it.qty <= 0) f.innerHTML = '<div class="flagbox">None on the shelf. The office will put it on order.</div>';
      else if (it.qty <= it.min) f.innerHTML = '<div class="flagbox">Last ' + it.qty + '. The office gets told to reorder.</div>';
      var w = WS.warrantyFlag(j.vehicleId, it.name);
      if (w) f.innerHTML += '<div class="note" style="margin-top:8px"><b>Warranty.</b> We fitted one of these ' + w.monthsAgo +
        ' months ago on ' + esc(w.job.no) + '. Tell the office before you charge it.</div>';
    };
  }

  /* extra work found: the office sends it to the customer with a price */
  function raiseExtra(j) {
    var v = WS.vehicle(j.vehicleId) || {}, o = WS.operator(j.operatorId) || {};
    var rc = WS.rateFor(j.operatorId);
    function stockFor(e) {
      var p = (e.parts || [])[0];
      if (!p) return null;
      var key = (p.partNo || '').toLowerCase(), d = (p.desc || '').toLowerCase();
      return WS.state.stock.filter(function (s) { return (key && (s.partNo || '').toLowerCase() === key) || (d && s.name.toLowerCase() === d); })[0] || null;
    }
    sheet('Extra work on ' + (v.reg || j.no),
      '<div class="hint" style="margin-bottom:12px">This goes to ' + esc(o.contact || 'the customer') + ' with your photos and a price. ' +
      'The job waits until they answer, so nobody can say you did work they never asked for. Same fields as every job card.</div>' +
      workFormHtml({ labour: '2' }, 'x') +
      '<div class="money" id="xT2"></div>',
      'Send it to the office', function () {
        var e = readWorkForm('x');
        if (!e.concern) { WS.toast('Put in the concern first.', 'bad'); return false; }
        if (e.labour !== '' && !/^\d+(\.\d+)?$/.test(e.labour)) { WS.toast('Labour is hours, a number like 2 or 1.5.', 'bad'); return false; }
        if (+e.labour > 24 && !confirm(e.labour + ' hours of labour on this one. That is right?')) return false;   // a big engine or chassis job: asked, never refused (10 Dec)
        if (e.parts[0] && e.parts[0].qty !== '' && (!/^\d+(\.\d+)?$/.test(e.parts[0].qty) || !(+e.parts[0].qty > 0))) { WS.toast('How many is a number more than 0 (2.5 is fine for litres).', 'bad'); return false; }
        if (e.parts[0] && +e.parts[0].qty > 999 && !confirm(e.parts[0].qty + ' of ' + (e.parts[0].desc || e.parts[0].partNo || 'that part') + '. That is right?')) return false;
        var title = e.concern + (e.location ? ', ' + e.location : '');
        var parts = [], sp = stockFor(e), p0 = e.parts[0];
        if (p0) parts.push({ name: sp ? sp.name : (p0.desc || p0.partNo), qty: parseFloat(p0.qty) || 1, cost: sp ? sp.cost : 0 });
        var a = {
          id: WS.uid('a'), jobId: j.id, operatorId: j.operatorId, vehicleId: j.vehicleId,
          raisedBy: me.name, raisedAt: WS.nowStamp(), title: title, detail: [e.cause, e.fix].filter(Boolean).join('. '),
          estHours: parseFloat(e.labour) || 1, parts: parts, photos: e.photos.map(function (p) { return typeof p === 'string' || !p || !p.q || !WS.photoQ || !WS.photoQ.local ? p : WS.photoQ.local(p.q) || p; }),
          status: 'Sent', sentAt: WS.nowStamp(), decidedAt: '', decidedBy: '', channel: WS.channels()
        };
        WS.state.approvals.push(a);
        /* the write up is tied to its authorisation: the part sent for the customer's OK (the first, when there is one) is billed
           once. A yes adds it to the job's parts (the portal, the office "They said yes"), so it is not billed again off this write
           up (11 Dec: an approved "Air bag x1" was on the invoice twice) */
        e.aprId = a.id; e.aprParts = parts.length;
        saveWork(j, e, 'typed', 'sent for authorisation');
        j.status = 'waiting_auth';
        WS.audit(j, me.name, 'Found extra work and sent it for authorisation: ' + title);
        var t = WS.approvalTotals(a);
        if (!window.NB) WS.notify((o.contact ? o.contact + ', ' + o.name : 'the operator'), WS.channels(), 'Extra work needs your OK',
          'We have found something on ' + (v.reg || 'your vehicle') + ': ' + title + '. ' + WS.money(t.total) +
          ' inc VAT. Photos and the price are on your portal.', 'approval');
        WS.save();
        WS.toast(window.NB ? 'Sent to the office. They will get the customer\'s OK.' : 'Sent. The office has it and the customer has been messaged.', 'ok');
        render();
      });
    function calc() {
      var e = readWorkForm('x'), sp = stockFor(e), p0 = e.parts[0];
      var badL = e.labour !== '' && !/^\d+(\.\d+)?$/.test(e.labour);
      var badQ = p0 && p0.qty !== '' && (!/^\d+(\.\d+)?$/.test(p0.qty) || !(+p0.qty > 0));
      if (badL || badQ) { $('xT2').innerHTML = '<div class="flagbox">' + (badL ? 'Labour is hours, a number like 2 or 1.5.' : 'How many is a number more than 0.') + '</div>'; return; }
      var hrs = parseFloat(e.labour) || 0, qty = p0 ? parseFloat(p0.qty) || 1 : 0;
      var lab = hrs * rc.rate, pt = sp ? sp.cost * qty * (1 + rc.markup / 100) : 0;
      var net = lab + pt, vat = net * WS.state.settings.vat / 100;
      $('xT2').innerHTML = '<div><span>Labour ' + WS.hrs(hrs) + '</span><b>' + WS.money(lab) + '</b></div>' +
        '<div><span>Parts' + (p0 && !sp ? ', not in stock, the office will price it' : '') + '</span><b>' + WS.money(pt) + '</b></div>' +
        '<div class="g"><span>They will be asked to approve</span><span>' + WS.money(net + vat) + '</span></div>';
    }
    wireWorkForm('x', calc);
    ['xpno', 'xpdesc'].forEach(function (id) { var e = $(id); if (e) e.addEventListener('input', calc); });
    calc();
  }

  /* the technical library, on the phone, where the fitter actually needs it */
  /* Look something up (from the owner's video, 2 Dec): ask a technical question about the vehicle on the job and get an
     answer (the workshop assistant, technical mode, told the make, model, type and weight), with the library underneath.
     Safety critical figures always come with: check the manufacturer's data before you tighten anything. */
  function library(j) {
    var v = WS.vehicle(j.vehicleId) || {};
    var lib = WS.state.library || [];
    var mine = lib.filter(function (l) { return l.applies === 'All' || l.applies === v.make || l.applies === v.type; });
    var rest = lib.filter(function (l) { return mine.indexOf(l) < 0; });
    var what = [v.make, v.model, v.type].filter(Boolean).join(' ') || 'this vehicle';
    sheet('Look something up',
      '<label class="f"><span class="lb">Ask a question about ' + esc(what) + (v.reg ? ' (' + esc(v.reg) + ')' : '') + '</span>' +
      '<span style="display:flex;gap:8px;align-items:flex-start"><textarea class="in" id="tqIn" rows="3" placeholder="Like: what are the front wheel nut torque settings?"></textarea>' +
      (WS.speechOk() ? '<button type="button" class="mic" id="tqMic" title="Speak it" aria-label="Speak the question">🎤</button>' : '') + '</span></label>' +
      '<button type="button" class="btn block" id="tqGo">Ask</button>' +
      '<div id="tqOut" aria-live="polite"></div>' +
      '<div class="hint" style="margin-top:10px"><b>Safety critical figures</b> (wheel nut and brake torques and the like): always check the manufacturer\'s data or the label on the vehicle before you tighten anything.</div>' +
      '<h3 style="margin:16px 0 8px">The workshop\'s own library</h3>' +
      (lib.length ? (v.make ? '<div class="hint" style="margin-bottom:10px">What applies to this ' + esc(v.make) + ' first.</div>' : '') +
        mine.concat(rest).map(function (l) {
          return '<div class="card tight" style="margin-bottom:10px"><div class="b">' + esc(l.title) + '</div>' +
            '<div class="muted sm" style="margin:3px 0 7px">' + esc(l.kind) + ' · ' + esc(l.applies) + '</div>' +
            '<div class="hint">' + esc(l.body) + '</div></div>';
        }).join('')
        : '<div class="hint">Nothing saved yet. The office can add torque settings, schedules and procedures under Technical library, and they show here.</div>'),
      null, null);
    wireMic('tqIn', 'tqMic');
    var veh = { reg: v.reg || '', make: v.make || '', model: v.model || '', type: v.type || '', class: v.class || '', weightKg: v.weightKg || '', year: v.year || v.firstReg || '' };
    var busy = false;
    $('tqGo').onclick = function () {
      var q = $('tqIn').value.trim();
      if (!q) { WS.toast('Type or say the question first.', 'bad'); return; }
      if (busy) return; busy = true;
      $('tqGo').disabled = true;
      $('tqOut').innerHTML = '<div class="tq-a muted">Looking it up...</div>';
      function done(ans, err) {
        busy = false; var b = $('tqGo'); if (b) b.disabled = false;
        var o = $('tqOut'); if (!o) return;
        o.innerHTML = ans ? '<div class="tq-a">' + esc(ans).replace(/\n/g, '<br>') + '</div><div class="flagbox" style="margin-top:8px">Check the manufacturer\'s data before you tighten anything.</div>'
          : '<div class="flagbox">' + esc(err) + '</div>';
      }
    if (!window.NB || !NB.sb) { done(null, 'The assistant only answers on the live system.'); return; }
    NB.sb.functions.invoke('assistant', { body: { text: q, mode: 'tech', vehicle: veh, screen: 'fitter technical lookup' } }).then(function (r) {
      var d = r && r.data;
      if (d && d.ok) done(d.reply);
      else done(null, d && d.reason === 'not_set_up' ? 'The assistant is not switched on yet. Ask the office.' : (d && d.reason) || 'No answer just now. Try again in a minute.');
    }).catch(function () { done(null, 'No answer: check the signal and try again.'); });
    };
  }

  /* speak a note instead of typing it with oily hands */
  function wireMic(fieldId, micId) {
    var mic = $(micId), fld = $(fieldId);
    if (!mic || !fld) return;
    var rec = null;
    mic.onclick = function () {
      if (rec) { try { rec.stop(); } catch (e) { } rec = null; mic.classList.remove('on'); return; }
      var base = fld.value ? fld.value.trim() + ' ' : '';
      mic.classList.add('on');
      rec = WS.listen(function (text) {
        fld.value = base + text;
      }, function (err) {
        mic.classList.remove('on');
        rec = null;
        if (err) WS.toast(err, 'bad');
      });
    };
  }

  function problem(j, kind) {
    var titles = { waiting_parts: 'Waiting on parts', vor: 'Off the road (VOR)' };
    var wp = kind === 'waiting_parts';
    sheet(titles[kind],
      (wp ? '<label class="f"><span class="lb">Which part</span><input class="in" id="prPart" placeholder="Like brake chamber, nearside rear" autocomplete="off"></label>' +
        '<div class="row"><label class="f"><span class="lb">Part number (if you have it)</span><input class="in" id="prNo"></label>' +
        '<label class="f" style="max-width:110px"><span class="lb">How many</span><input class="in" id="prQty" type="number" min="1" step="1" value="1" inputmode="numeric"></label></div>' : '') +
      '<label class="f"><span class="lb">' + (wp ? 'Anything else (optional)' : 'What is the problem') + '</span><textarea class="in" id="prNote" placeholder="' +
      (wp ? 'Like the bracket is cracked as well' : 'Why it cannot go out') + '"></textarea></label>',
      'Send to the office', function () {
        var note = $('prNote').value.trim();
        // waiting on parts says which part, so the partsman sees it on his list (George, 3 Dec 12:36)
        if (wp && !$('prPart').value.trim()) { WS.toast('Say which part it is waiting for.', 'bad'); return false; }
        if (wp && WS.addPartsWait) { WS.addPartsWait(j, { name: $('prPart').value, partNo: $('prNo').value, qty: $('prQty').value, note: note }, me.name); note = note || ($('prQty').value + ' x ' + $('prPart').value.trim()); }
        if (!note) { WS.toast('Put a line in so the office knows.', 'bad'); return false; }
        if (kind === 'vor') {
          var v = WS.vehicle(j.vehicleId);
          v.vor = true;
          v.notes = (v.notes ? v.notes + '\n' : '') + WS.dateShort(WS.day(0)) + ' ' + me.name + ': ' + note;   // added, never wiping what was there
          j.status = 'waiting_parts';
        } else if (kind === 'waiting_parts') {
          j.status = 'waiting_parts';
        }
        j.notes = (j.notes ? j.notes + '\n' : '') + me.name + ': ' + note;
        if (!wp) WS.audit(j, me.name, 'Reported ' + titles[kind].toLowerCase() + ': ' + note);
        // the clock stops while it waits, so the hours are only the time worked
        var ran = false;
        (j.clockOns || []).forEach(function (c) { if (c.fitterId === me.id && !c.end) { c.end = clockStamp(); ran = true; } });
        if (ran) WS.audit(j, me.name, 'Clocked off (' + titles[kind].toLowerCase() + ')');
        WS.save();
        WS.toast('Sent to the office.', 'ok');
        render();
      });
  }

  function finish(j) {
    if (helping(j)) {   // helping on someone else's job: Job done is done on it for me; the job stays with them
      var lead = (WS.fitter(j.fitterId) || {}).name || 'the technician on it';
      if (!confirm('This is ' + lead + '\'s job. You are done on it: clock off it? ' + lead.split(' ')[0] + ' signs it off.')) return;
      j.clockOns.forEach(function (c) { if (c.fitterId === me.id && !c.end) c.end = clockStamp(); });
      WS.audit(j, me.name, 'Done helping on this job');
      WS.save(); WS.toast('Clocked off. ' + lead.split(' ')[0] + ' signs it off.', 'ok');
      view = 'jobs'; render(); return;
    }
    if (WS.bdBeforeDone && !WS.bdBeforeDone(j)) return;   // a breakdown: what was found and recovery first
    if (WS.formFor(j) && (!j.inspection || !j.inspection.lockedAt)) {
      var mf = myFitter();
      if (j.inspection && !sheetGaps(j.inspection) && mf && mf.sig) {
        // the sheet is filled in: Job done signs it as them (inspected and roadworthy), locks it and sends it to QC
        var nw0 = lockSendsQc(j) ? needWriteUp(j) : [];
        if (nw0.length) { askWriteUps(j, nw0, function () { finish(j); }); return; }
        var nr0 = openDefects(j.inspection).length;
        if (!confirm(nr0 ? 'You are signing this sheet as the inspector. Defects are not rectified and the vehicle is off the road, so it locks as NOT roadworthy. Sign it off and lock it?'
          : 'You are signing this sheet as the inspector AND declaring the vehicle roadworthy. Sign it off and lock it?')) return;
        var at = WS.nowStamp(), i = j.inspection;
        if (!i.sign.inspector.sig) i.sign.inspector = { name: me.name, at: at, sig: sigUse(mf.sig) };
        if (!i.sign.declare.sig) i.sign.declare = { name: me.name, at: at, sig: sigUse(mf.sig) };
        var err = lockSheet(j, true);
        if (err) { WS.toast(err, 'bad'); return; }
        view = WS.isMotJob && WS.isMotJob(j) && !j.inspection ? 'job' : 'jobs';
        render();
        return;
      }
      ensureSheet(j);
      WS.toast('Finish the inspection sheet, then one tap signs it off.', 'bad');
      view = 'sheet';
      render();
      return;
    }
    var waitingOk = WS.state.approvals.filter(function (a) { return a.jobId === j.id && (a.status === 'Sent' || a.status === 'Waiting'); });
    if (waitingOk.length && !confirm('Extra work on this job is still waiting for the customer\'s OK (' + waitingOk.map(function (a) { return a.title; }).join(', ') + '). Send it to QC anyway?')) return;
    var undone = (j.tasks || []).filter(function (t) { return !t.done; });
    var nw = needWriteUp(j);
    if (nw.length) { askWriteUps(j, nw, function () { finish(j); }); return; }   // never ticked without what was done
    if (undone.length && !confirm(undone.length + ' not ticked yet:\n' + undone.slice(0, 8).map(function (t) { return '- ' + t.text; }).join('\n') + (undone.length > 8 ? '\n...' : '') + '\n\nAll done? They get ticked and it goes to QC.')) return;
    if (j.status === 'qc' || j.status === 'done') { view = 'jobs'; render(); return; }   // a double tap
    /* finished early (4 Dec call, George: "Done in 15 minutes, book time is 1 hour. Complete the hour?"): yes makes the job and
       the clock card up to the book time and the customer is billed it; the time really taken stays for efficiency and pay */
    var early = earlyBy(j);
    if (!early) { doneNow(j, undone, null); return; }
    var bk = mins(early.book), tk = mins(early.taken);
    sheet('Job done',
      '<div class="hint" style="margin-bottom:12px;font-size:16px" id="feAsk">Done in ' + esc(tk) + ', book time is ' + esc(bk) + '. Complete the ' + esc(early.book === 1 ? 'hour' : bk) + '?</div>' +
      '<label class="inline" style="gap:10px;margin-bottom:10px"><input type="radio" name="feTop" id="feYes" value="yes" style="width:22px;height:22px"> Yes, put ' + esc(bk) + ' on the job</label>' +
      '<label class="inline" style="gap:10px"><input type="radio" name="feTop" id="feNo" value="no" style="width:22px;height:22px"> No, keep ' + esc(tk) + '</label>',
      'Job done', function () {
        var y = document.getElementById('feYes').checked, n = document.getElementById('feNo').checked;
        if (!y && !n) { WS.toast('Complete the book time? Pick yes or no.', 'bad'); return false; }
        doneNow(j, undone, y ? early : null, early);
      });
  }
  /* the book time against the time taken, counted as if every clock on it stopped now; null when not short by 5 minutes or
     more. Only a job with its own book time (never a guessed one from the job type), never a fixed price job (the labour is
     in the price, so it changes nothing), and only once: a job already answered keeps its answer (6 Dec review) */
  function earlyBy(j) {
    if (WS.isBreakdown && WS.isBreakdown(j)) return null;   // a breakdown bills travel and on site time, not a book time
    var book = +j.estHours > 0 ? +j.estHours : 0, fixed = (j.priceLines || []).length && !j.chargeLabour;
    var taken = WS.hoursTaken(j);
    if (!(book > 0) || fixed || j.finishEarly || !(taken > 0) || book - taken < 5 / 60) return null;
    return { book: book, taken: taken };
  }
  function mins(h) { var m = Math.round(h * 60), hh = Math.floor(m / 60), r = m % 60;
    return (hh ? hh + (hh === 1 ? ' hour' : ' hours') : '') + (hh && r ? ' ' : '') + (r || !hh ? r + (r === 1 ? ' minute' : ' minutes') : ''); }
  function doneNow(j, undone, top, early) {
    if (j.status === 'qc' || j.status === 'done') { view = 'jobs'; render(); return; }   // a double tap
    undone = undone.filter(function (t) { return !(t.bd && !String(t.fix || '').trim()); });   // a booked defect with no write up is never ticked here
    if (undone.length) { undone.forEach(function (t) { t.done = true; }); WS.audit(j, me.name, 'Ticked ' + undone.length + ' left at Job done'); }
    j.clockOns = j.clockOns || [];
    var at = clockStamp(), mine = null;
    j.clockOns.forEach(function (c) { if (c.fitterId === me.id && !c.end) { c.end = at; mine = c; } });
    if (early) {
      // the answer goes on the job, not on a clock: billing works out max(time on the job, book time) each time it bills
      var taken = WS.hoursTaken(j);
      j.finishEarly = { ans: top ? 'yes' : 'no', book: early.book, taken: Math.round(taken * 10000) / 10000, by: me.name, at: at };
      WS.audit(j, me.name, 'Finished early: done in ' + mins(taken) + ', book time ' + mins(early.book) + (top ? '. Bill the book time (at least ' + mins(early.book) + ')' : '. Kept the time taken'));
    }
    if (WS.bdOnDone) WS.bdOnDone(j, at);   // a breakdown: Job done is the last step, and the location stops
    if (WS.sbDone) WS.sbDone(j, me.name);   // a send back answered (sendback.js)
    j.status = 'qc';
    WS.audit(j, me.name, 'Job marked done, sent to QC');
    WS.save();
    WS.toast('Sent to QC. Nice one.', 'ok');
    view = 'jobs';
    render();
  }

  /* ---------------- inspection sheet ---------------- */
  function ensureSheet(j) {
    if (j.inspection) return;
    var v = WS.vehicle(j.vehicleId) || {}, o = WS.operator(j.operatorId) || {};
    var form = WS.formFor(j) || { id: '', name: 'Inspection', kind: 'pmi', brake: true, retorque: true, sections: WS.state.template };
    j.inspection = {
      formId: form.id, formName: form.name, kind: form.kind,
      header: { operator: o.name || '', date: WS.day(0), odometer: '', inspector: me.name },   // typed off the dash every time, never copied from last time
      sections: form.sections.map(function (s) {
        return {
          id: s.id, name: s.name,
          items: s.items.map(function (nm) { return { name: nm, state: '', note: '', photo: '', rectBy: '', rectAt: '' }; })
        };
      }),
      brake: form.brake ? { method: 'Roller brake test', laden: 'Laden', service: '', secondary: '', parking: '', photo: '' } : null,
      retorque: form.retorque ? { done: false, at: '', km: v.odometer || 0 } : null,
      sign: { inspector: { name: '', at: '', sig: '' }, declare: { name: '', at: '', sig: '' } },
      lockedAt: ''
    };
    /* 15 Dec (report 145, a technician's iPhone: "undefined is not an object (evaluating 'i.axles[...]')"): the tyre grid was
       only made when the sheet was drawn, after the first save, so the database's answer to that save came back without it
       and took it off the open sheet; the next reading typed had nowhere to go. Now the sheet is made with its axles. */
    // what this sheet has besides its checks, fixed when it is started (23 Dec): no tyre grid or tacho on a service
    if (WS.formParts && !(WS.leanSheet && WS.leanSheet(j.inspection))) j.inspection.parts = WS.formParts(form);
    if (!(WS.leanSheet && WS.leanSheet(j.inspection)) && (!WS.sheetHas || WS.sheetHas(j.inspection, 'tyres')) && !j.inspection.axles) j.inspection.axles = WS.axleDefault(WS.vehicle(j.vehicleId)).map(WS.axleBlank);
    WS.audit(j, me.name, 'Started the ' + form.name + ' sheet');
    WS.save();
  }

  /* tacho calibration: the date on the plaque by the door, and the next one due two years on (still editable).
     It goes on the sheet and on the vehicle (v.tachoCal, and v.tacho is the next due date the Compliance planner uses). */
  WS.tachoNext = function (d) {
    var p = String(d || '').split('-'); if (p.length !== 3) return '';
    var n = new Date(+p[0] + 2, +p[1] - 1, +p[2]); return WS.iso(n);
  };
  function tachoNA(i, v) { var h = i.header || {}; return h.tachoNA != null ? !!h.tachoNA : !!(WS.isTrailer && WS.isTrailer(v)); }
  function tachoHtml(i, v, locked) {
    var h = i.header, na = tachoNA(i, v), dis = locked || na ? ' disabled' : '';
    return '<div class="row tc-row">' +
      '<label class="f"><span class="lb">Tacho calibration date (from the plaque)</span><input class="in" type="date" id="iTc" value="' + esc(h.tachoCal || v.tachoCal || '') + '"' + dis + '></label>' +
      '<label class="f"><span class="lb">Tacho next due</span><input class="in" type="date" id="iTn" value="' + esc(h.tachoNext || v.tacho || '') + '"' + dis + '></label>' +
      '</div><label class="inline sm" style="gap:8px;margin-top:-4px"><input type="checkbox" id="iTna"' + (na ? ' checked' : '') + (locked ? ' disabled' : '') + '> No tachograph on this vehicle (N/A)</label>';
  }
  /* tyre depths and brake pads, one row per axle (George's sketch: NS | OS, twins as two boxes with a slash).
     Axle kinds: steer (single wheels), twin (drive or trailing, inner and outer), single (single wheels, not steering).
     Kept on the sheet (i.axles) and the layout on the vehicle (v.axleLayout) so it is set next time.
     Tread under 1mm is red (illegal on an HGV), under 3mm amber; pads under 2mm red, under 3mm amber. */
  WS.AXLE_KINDS = [['steer', 'Steer'], ['twin', 'Twin'], ['single', 'Single'], ['rearsteer', 'Rear steer'], ['lift', 'Lift or tag']];   // Twin: drive or trailing, inner and outer; the rest single wheels
  WS.axleDefault = function (v) {
    if (v && Array.isArray(v.axleLayout) && v.axleLayout.length) return v.axleLayout.slice();
    return WS.axleLayoutFor ? WS.axleLayoutFor(v) : WS.isTrailer && WS.isTrailer(v) ? ['single', 'single', 'single'] : ['steer', 'twin'];
  };
  WS.axleBlank = function (t) { return { t: t, ns: t === 'twin' ? ['', ''] : [''], os: t === 'twin' ? ['', ''] : [''], pns: '', pos: '' }; };
  WS.treadCls = function (x) { if (x === '' || x == null || isNaN(+x)) return ''; return +x < 1 ? 'bad' : +x < 3 ? 'warn' : 'ok'; };
  /* brake pads in mm (a gauge) or % (some scanners show what is left as a percentage on the dash; George, 8 Dec). The unit is
     kept per axle as a.pu = '%'; no pu is mm, so every reading taken before stays mm. Under 10% red, under 20% amber. */
  WS.padUnit = function (a) { return a && a.pu === '%' ? '%' : 'mm'; };
  WS.padCls = function (x, u) { if (x === '' || x == null || isNaN(+x)) return ''; if (u === '%') return +x < 10 ? 'bad' : +x < 20 ? 'warn' : 'ok'; return +x < 2 ? 'bad' : +x < 3 ? 'warn' : 'ok'; };
  WS.axleFlags = function (axles) {
    var red = 0, amber = 0;
    (axles || []).forEach(function (a) {
      a.ns.concat(a.os).forEach(function (x) { var c = WS.treadCls(x); if (c === 'bad') red++; if (c === 'warn') amber++; });
      [a.pns, a.pos].forEach(function (x) { var c = WS.padCls(x, WS.padUnit(a)); if (c === 'bad') red++; if (c === 'warn') amber++; });
    });
    return { red: red, amber: amber };
  };
  /* tyre pressures in PSI, per tyre, the same layout as the tread (George's video, 3 Dec: "there should be another one exactly
     the same as that that should allow us to type in tyre pressures... in PSI"). Kept on each axle as a.psi = { ns: [], os: [] }. */
  function psiVal(a, s, k) { return a.psi && Array.isArray(a.psi[s]) && a.psi[s][k] != null ? a.psi[s][k] : ''; }
  function psiRows(i, dis) {
    function box(ai, s, k, ph) {
      var d = dis || (i.axles[ai].na ? ' disabled' : ''), val = psiVal(i.axles[ai], s, k);
      return '<input class="in ax-in" type="number" inputmode="decimal" step="1" min="0" max="200" data-psi="' + ai + '" data-side="' + s + '" data-k="' + k + '" value="' + esc(val) + '" placeholder="' + ph + '" aria-label="Axle ' + (ai + 1) + ' ' + s.toUpperCase() + ' ' + ph + ' tyre pressure PSI"' + d + '>';
    }
    function side(a, ai, s) {
      if (a.t !== 'twin') return box(ai, s, 0, 'PSI');
      return s === 'ns' ? box(ai, s, 0, 'out') + '<span class="ax-sl">/</span>' + box(ai, s, 1, 'in') : box(ai, s, 0, 'in') + '<span class="ax-sl">/</span>' + box(ai, s, 1, 'out');
    }
    return '<h3 style="margin:14px 0 6px">Tyre pressures</h3><div class="ax-grid" id="axPsi"><div class="ax-h"><span></span><span>Nearside (PSI)</span><span>Offside (PSI)</span></div>' +
      i.axles.map(function (a, ai) {
        return '<div class="ax-r"><div class="ax-n"><b>Axle ' + (ai + 1) + '</b></div><div class="ax-s">' + side(a, ai, 'ns') + '</div><div class="ax-s">' + side(a, ai, 'os') + '</div></div>';
      }).join('') + '</div>';
  }
  /* tyre size and DOT date per tyre, when the sheet has them switched on (Settings, the sheet, Tyre size and date boxes) */
  function tiVal(a, k, s, n) { return a[k] && Array.isArray(a[k][s]) && a[k][s][n] != null ? a[k][s][n] : ''; }
  function tdSlots(a) { var n = a.t === 'twin' ? 2 : 1, out = []; ['ns', 'os'].forEach(function (s) { for (var k = 0; k < n; k++) out.push([s, k]); }); return out; }
  function tdAxleNa(a) { return tdSlots(a).every(function (x) { return tiVal(a, 'tdate', x[0], x[1]) === 'N/A'; }); }
  function tdAllNa(i) { var live = (i.axles || []).filter(function (a) { return !a.na; }); return live.length > 0 && live.every(tdAxleNa); }
  /* N/A on every date box of an axle that has no date in it yet (on = false: those N/A back to blank). A date typed is kept. */
  function tdSetNa(a, on) {
    var n = 0;
    tdSlots(a).forEach(function (x) {
      var v = tiVal(a, 'tdate', x[0], x[1]);
      if (on ? v !== '' : v !== 'N/A') return;
      a.tdate = a.tdate || {}; a.tdate[x[0]] = Array.isArray(a.tdate[x[0]]) ? a.tdate[x[0]] : [];
      while (a.tdate[x[0]].length <= x[1]) a.tdate[x[0]].push('');
      a.tdate[x[0]][x[1]] = on ? 'N/A' : ''; n++;
    });
    return n;
  }
  function tyreAgeTxt(raw, at) { var t = WS.tyreDate(raw, at); return !t ? '' : t.age < 1 ? 'under a year old' : t.age + (t.age === 1 ? ' year' : ' years') + ' old'; }
  /* 11 Dec (a technician via George): the tyre date on the drive axle tyres, so the DOT date row shows on every full sheet, every
     axle; the size row still only when the sheet has Tyre size and date boxes on (Settings) or a size typed */
  function tyreAny(i, k) { return (i.axles || []).some(function (a) { return a[k] && ['ns', 'os'].some(function (s) { return (a[k][s] || []).some(function (x) { return x !== '' && x != null; }); }); }); }
  function tyreSizeOn(i) { var f = WS.form && WS.form(i.formId); return !!(f && f.tyreInfo === true) || tyreAny(i, 'tsize'); }
  function tyreRows(i, dis, withSize) {
    var at = i.header && i.header.date;
    function box(ai, s, n, kind) {
      var d = dis || (i.axles[ai].na ? ' disabled' : ''), val = tiVal(i.axles[ai], kind, s, n), t = kind === 'tdate' ? WS.tyreDate(val, at) : '';
      return kind === 'tsize'
        ? '<input class="in ax-in" style="min-width:110px" maxlength="24" data-tsz="' + ai + '" data-side="' + s + '" data-k="' + n + '" value="' + esc(val) + '" placeholder="315/80R22.5" aria-label="Axle ' + (ai + 1) + ' ' + s.toUpperCase() + ' tyre size"' + d + '>'
        : '<input class="in ax-in ' + (val === 'N/A' ? 'tdna' : t && t.bad ? 'bad' : t && t.warn ? 'warn' : '') + '" inputmode="numeric" maxlength="4" data-tdt="' + ai + '" data-side="' + s + '" data-k="' + n + '" value="' + esc(val) + '" placeholder="WWYY" aria-label="Axle ' + (ai + 1) + ' ' + s.toUpperCase() + ' tyre date code"' + d + '>';
    }
    function side(a, ai, s, kind) {
      if (a.t !== 'twin') return box(ai, s, 0, kind);
      return s === 'ns' ? box(ai, s, 0, kind) + '<span class="ax-sl">/</span>' + box(ai, s, 1, kind) : box(ai, s, 0, kind) + '<span class="ax-sl">/</span>' + box(ai, s, 1, kind);
    }
    return (withSize ? '<h3 style="margin:14px 0 6px">Tyre size</h3><div class="ax-grid" id="axSize"><div class="ax-h"><span></span><span>Nearside</span><span>Offside</span></div>' +
      i.axles.map(function (a, ai) { return '<div class="ax-r"><div class="ax-n"><b>Axle ' + (ai + 1) + '</b></div><div class="ax-s">' + side(a, ai, 'ns', 'tsize') + '</div><div class="ax-s">' + side(a, ai, 'os', 'tsize') + '</div></div>'; }).join('') + '</div>' : '') +
      /* 15 Dec (George: "you've got the tyre dates on there. Can we have a button added that says NA"): N/A for a tyre with no
         date to read (worn off, a retread, a spare). Each axle has its own N/A, and one for every tyre; N/A typed in a box works
         too. Saved as N/A, shown as N/A on the report and the portal, never stops a sign off (dates never did). */
      '<div class="inline" style="margin:14px 0 6px;gap:10px;flex-wrap:wrap;align-items:center"><h3 style="margin:0">Tyre date (DOT code)</h3>' +
        (dis ? '' : '<button type="button" class="btn alt" id="tdAllNa" style="font-size:16px;font-weight:800;min-height:46px">' + (tdAllNa(i) ? 'Put the dates back (clear N/A)' : 'All tyre dates N/A') + '</button>') + '</div>' +
      '<style>.ax-in.tdna{color:#5f6b7a;font-weight:800;background:#eef1f5}.td-na{display:block;margin-top:6px;min-height:40px;min-width:64px;font-size:15px;font-weight:800}</style>' +
      '<div class="ax-grid" id="axDate"><div class="ax-h"><span></span><span>Nearside</span><span>Offside</span></div>' +
      i.axles.map(function (a, ai) { return '<div class="ax-r"><div class="ax-n"><b>Axle ' + (ai + 1) + '</b>' + (dis || a.na ? '' : '<button type="button" class="btn alt sm td-na" data-tdna="' + ai + '" aria-label="Axle ' + (ai + 1) + ' tyre dates N/A">' + (tdAxleNa(a) ? 'Clear N/A' : 'N/A') + '</button>') + '</div><div class="ax-s">' + side(a, ai, 'ns', 'tdate') + '</div><div class="ax-s">' + side(a, ai, 'os', 'tdate') + '</div></div>'; }).join('') + '</div>' +
      '<div class="hint" style="margin-top:6px">The 4 figures at the end of the DOT code on the sidewall: week then year (2419 is week 24 of 2019). 10 years or older is red, 6 or older amber.</div>';
  }
  function axleRows(i, locked) {
    var dis = locked ? ' disabled' : '';
    function box(ai, side, k, val, ph) {
      var d = dis || (i.axles[ai].na ? ' disabled' : '');
      return '<input class="in ax-in ' + WS.treadCls(val) + '" type="number" inputmode="decimal" step="0.1" min="0" max="30" data-ax="' + ai + '" data-side="' + side + '" data-k="' + k + '" value="' + esc(val) + '" placeholder="' + ph + '" aria-label="Axle ' + (ai + 1) + ' ' + side.toUpperCase() + ' ' + ph + ' mm"' + d + '>';
    }
    function side(a, ai, s) {
      if (a.t !== 'twin') return box(ai, s, 0, a[s][0], 'mm');
      // outside first on the nearside, inside first on the offside, as you look at the back of the vehicle
      return s === 'ns' ? box(ai, s, 0, a.ns[0], 'out') + '<span class="ax-sl">/</span>' + box(ai, s, 1, a.ns[1], 'in')
        : box(ai, s, 0, a.os[0], 'in') + '<span class="ax-sl">/</span>' + box(ai, s, 1, a.os[1], 'out');
    }
    function pad(ai, k, val) {
      var d = dis || (i.axles[ai].na || i.padsNA ? ' disabled' : ''), u = WS.padUnit(i.axles[ai]);
      return '<input class="in ax-in ' + WS.padCls(val, u) + '" type="number" inputmode="decimal" step="' + (u === '%' ? '1' : '0.1') + '" min="0" max="' + (u === '%' ? 100 : 40) + '" data-ax="' + ai + '" data-pad="' + k + '" value="' + esc(val) + '" placeholder="' + u + '" aria-label="Axle ' + (ai + 1) + ' ' + (k === 'pns' ? 'NS' : 'OS') + ' brake pad ' + u + '"' + d + '>';
    }
    function padUnitSel(ai) {
      var u = WS.padUnit(i.axles[ai]), d = dis || (i.axles[ai].na || i.padsNA ? ' disabled' : '');
      return '<select class="in ax-pu" data-axpu="' + ai + '" aria-label="Axle ' + (ai + 1) + ' brake pad readings in"' + d + '><option value="mm"' + (u === 'mm' ? ' selected' : '') + '>mm</option><option value="%"' + (u === '%' ? ' selected' : '') + '>%</option></select>';
    }
    return '<div class="ax-grid"><div class="ax-h"><span></span><span>Nearside (mm)</span><span>Offside (mm)</span></div>' +
      i.axles.map(function (a, ai) {
        return '<div class="ax-r"><div class="ax-n"><b>Axle ' + (ai + 1) + '</b><select class="in ax-t" data-axt="' + ai + '"' + dis + ' aria-label="Axle ' + (ai + 1) + ' type">' +
          WS.AXLE_KINDS.map(function (k) { return '<option value="' + k[0] + '"' + (a.t === k[0] ? ' selected' : '') + '>' + k[1] + '</option>'; }).join('') + '</select>' +
          '<label class="ax-na"><input type="checkbox" data-axna="' + ai + '"' + (a.na ? ' checked' : '') + dis + '> N/A</label></div>' +
          '<div class="ax-s">' + side(a, ai, 'ns') + '</div><div class="ax-s">' + side(a, ai, 'os') + '</div></div>';
      }).join('') + '</div>' +
      '<h3 style="margin:14px 0 6px">Brake pads</h3>' +
      '<label class="ax-na" style="margin-bottom:6px"><input type="checkbox" id="axPadsNA"' + (i.padsNA ? ' checked' : '') + dis + '> Drum brakes, no pads to measure</label><div class="ax-grid" id="axPads"><div class="ax-h"><span>Reading in</span><span>Nearside</span><span>Offside</span></div>' +
      i.axles.map(function (a, ai) {
        return '<div class="ax-r"><div class="ax-n"><b>Axle ' + (ai + 1) + '</b>' + padUnitSel(ai) + '</div><div class="ax-s">' + pad(ai, 'pns', a.pns) + '</div><div class="ax-s">' + pad(ai, 'pos', a.pos) + '</div></div>';
      }).join('') + '</div>' +
      psiRows(i, dis) + (!locked || tyreAny(i, 'tdate') || tyreAny(i, 'tsize') ? tyreRows(i, dis, tyreSizeOn(i)) : '') +
      (locked ? '' : '<div class="inline" style="gap:8px;margin-top:10px"><button type="button" class="btn alt sm" id="axAdd">+ Add axle</button>' +
        (i.axles.length > 1 ? '<button type="button" class="btn alt sm" id="axDel">Remove last axle</button>' : '') + '</div>') +
      '<div class="hint" style="margin-top:8px">Tread under 1mm is red (below the legal minimum), under 3mm amber. Pads under 2mm red, under 3mm amber; in % (from a scanner) under 10% red, under 20% amber. Replaced a red one? Type the new depth over it; the report shows old to new.</div>' +
      '<div id="axWasBox">' + wasList(i) + '</div>';
  }
  function wasList(i) {
    var w = [];
    (i.axles || []).forEach(function (a, ai) { Object.keys(a.was || {}).forEach(function (k) {
      var now = k === 'pns' || k === 'pos' ? a[k] : (a[k.slice(0, 2)] || [])[+k.slice(2)];
      var u = k === 'pns' || k === 'pos' ? WS.padUnit(a) : 'mm';
      w.push('Axle ' + (ai + 1) + ' ' + (k === 'pns' ? 'NS pad' : k === 'pos' ? 'OS pad' : k.slice(0, 2).toUpperCase() + ' tyre') + ' ' + a.was[k] + u + ' to ' + now + u);
    }); });
    return w.length ? '<div class="note" id="axWas" style="margin-top:8px"><b>Replaced:</b> ' + esc(w.join(', ')) + '</div>' : '';
  }
  function axleCard(i, v, locked) {
    if (!i.axles) { i.axles = WS.axleDefault(v).map(WS.axleBlank); if (!locked) i.__axNew = 1; }
    var f = WS.axleFlags(i.axles);
    return '<div class="card"><div class="inline"><h2>Tyre depths, pressures and brake pads</h2>' +
      (f.red ? '<span class="pill bad right">' + f.red + ' below the limit</span>' : f.amber ? '<span class="pill warn right">' + f.amber + ' getting low</span>' : '') + '</div>' +
      '<div id="axBox" style="margin-top:8px">' + axleRows(i, locked) + '</div></div>';
  }
  function wireAxles(i, veh, save) {
    var box = $('axBox'); if (!box) return;
    /* the grid made on screen for a sheet that had none (axleCard) is saved straight away, so nothing can take it off again */
    if (i.__axNew) { delete i.__axNew; try { WS.save(); } catch (e) { } }
    /* and should it ever have gone, it is put back from the vehicle before a reading or a button uses it: what was typed lands */
    var ensure = function () { if (!Array.isArray(i.axles) || !i.axles.length) { i.axles = WS.axleDefault(veh).map(WS.axleBlank); if (veh && !veh.axleLayout) veh.axleLayout = i.axles.map(function (a) { return a.t; }); } };
    box.addEventListener('change', ensure, true); box.addEventListener('click', ensure, true); box.addEventListener('input', ensure, true);
    function layout() { if (veh) veh.axleLayout = i.axles.map(function (a) { return a.t; }); }
    function redraw() { box.innerHTML = axleRows(i, false); wire(); }
    function wire() {
      box.querySelectorAll('[data-axna]').forEach(function (el) {
        el.onchange = function () { var ai = +el.dataset.axna; i.axles[ai].na = el.checked; save('Axle ' + (ai + 1) + (el.checked ? ' readings N/A' : ' readings needed')); redraw(); };
      });
      if ($('axPadsNA')) $('axPadsNA').onchange = function () { i.padsNA = this.checked; save(this.checked ? 'Drum brakes: no pads to measure' : 'Brake pads to be measured'); redraw(); };
      box.querySelectorAll('[data-axpu]').forEach(function (el) {
        el.onchange = function () {
          var ai = +el.dataset.axpu, a = i.axles[ai], u = el.value === '%' ? '%' : 'mm', had = [a.pns, a.pos].filter(function (x) { return x !== '' && x != null; });
          if (u === WS.padUnit(a)) return;
          /* a reading means something else in the other unit: the ones typed go, after a yes */
          if (had.length && !window.confirm('Change axle ' + (ai + 1) + ' brake pads to ' + u + '? The readings typed (' + had.map(function (x) { return x + WS.padUnit(a); }).join(', ') + ') are cleared so they can be typed again in ' + u + '.')) { el.value = WS.padUnit(a); return; }
          if (had.length) { a.pns = ''; a.pos = ''; if (a.was) { delete a.was.pns; delete a.was.pos; } }
          if (u === '%') a.pu = '%'; else delete a.pu;
          save('Axle ' + (ai + 1) + ' brake pads read in ' + u); redraw();
        };
      });
      box.querySelectorAll('[data-ax]').forEach(function (el) {
        el.onchange = function () {
          var a0 = i.axles[+el.dataset.ax], pu = el.dataset.pad ? WS.padUnit(a0) : 'mm';
          var raw = String(el.value).trim(), max = el.dataset.pad ? (pu === '%' ? 100 : 40) : 30, num = Number(raw);
          var was = el.dataset.pad ? a0[el.dataset.pad] : a0[el.dataset.side][+el.dataset.k];
          if (raw !== '' && (isNaN(num) || num < 0 || (num > max && (el.dataset.pad || num > 100)))) { WS.toast((el.dataset.pad ? 'Pads' : 'Tread') + ' readings are 0 to ' + max + pu + '.', 'bad'); el.value = was; return; }
          if (raw !== '' && !el.dataset.pad && num > max && !confirm('Tread ' + num + 'mm. That is right?')) { el.value = was; return; }   // deep or regrooved tread: asked (10 Dec)
          var a = a0, v = raw === '' ? '' : Math.round(num * 100) / 100;   // 2.25 stays 2.25
          var key = el.dataset.pad || (el.dataset.side + el.dataset.k), redWas = (el.dataset.pad ? WS.padCls(was, pu) : WS.treadCls(was)) === 'bad';
          a0.was = a0.was || {};
          if (redWas && v !== '' && v !== was && a0.was[key] == null) a0.was[key] = was;   // the first red reading stays on the report: old to new
          if (a0.was[key] != null && (v === '' || v === a0.was[key])) delete a0.was[key];
          if (el.dataset.pad) { a[el.dataset.pad] = v; el.className = 'in ax-in ' + WS.padCls(v, pu); }
          else { a[el.dataset.side][+el.dataset.k] = v; el.className = 'in ax-in ' + WS.treadCls(v); }
          if (box.querySelector('#axWasBox')) box.querySelector('#axWasBox').innerHTML = wasList(i);
          save('Axle ' + (+el.dataset.ax + 1) + (el.dataset.pad ? ' brake pad ' : ' tread ') + (el.dataset.pad ? (el.dataset.pad === 'pns' ? 'NS' : 'OS') : el.dataset.side.toUpperCase()) + ' ' + (v === '' ? 'cleared' : v + pu));
        };
      });
      box.querySelectorAll('[data-psi]').forEach(function (el) {
        el.onchange = function () {
          var a = i.axles[+el.dataset.psi], s = el.dataset.side, k = +el.dataset.k, raw = String(el.value).trim(), num = Number(raw), was = psiVal(a, s, k);
          if (raw !== '' && (isNaN(num) || num < 0 || num > 200)) { WS.toast('Tyre pressures are 0 to 200 PSI.', 'bad'); el.value = was; return; }
          var v = raw === '' ? '' : Math.round(num * 10) / 10;
          a.psi = a.psi || {}; a.psi[s] = Array.isArray(a.psi[s]) ? a.psi[s] : [];
          while (a.psi[s].length <= k) a.psi[s].push('');
          a.psi[s][k] = v;
          save('Axle ' + (+el.dataset.psi + 1) + ' tyre pressure ' + s.toUpperCase() + (a.t === 'twin' ? (s === 'ns' ? (k ? ' inner' : ' outer') : (k ? ' outer' : ' inner')) : '') + ' ' + (v === '' ? 'cleared' : v + ' PSI'));
        };
      });
      box.querySelectorAll('[data-tsz],[data-tdt]').forEach(function (el) {
        el.onchange = function () {
          var kind = el.dataset.tsz != null ? 'tsize' : 'tdate', ai = +(el.dataset.tsz != null ? el.dataset.tsz : el.dataset.tdt), a = i.axles[ai], s = el.dataset.side, k = +el.dataset.k, was = tiVal(a, kind, s, k);
          var v = kind === 'tsize' ? String(el.value).trim().toUpperCase().slice(0, 24) : String(el.value).replace(/\s/g, '');
          if (kind === 'tdate' && /^n\/?a$/i.test(v)) v = 'N/A';
          if (kind === 'tdate' && v !== '' && v !== 'N/A' && !WS.tyreDate(v, i.header && i.header.date)) { WS.toast('The tyre date is the 4 figures from the DOT code, week then year, like 2419.', 'bad'); el.value = was; return; }
          if (v === was) { el.value = v; return; }
          var naWas = kind === 'tdate' ? [tdAxleNa(a), tdAllNa(i)].join() : '';
          a[kind] = a[kind] || {}; a[kind][s] = Array.isArray(a[kind][s]) ? a[kind][s] : [];
          while (a[kind][s].length <= k) a[kind][s].push('');
          a[kind][s][k] = v; el.value = v;
          if (kind === 'tdate') { var t = WS.tyreDate(v, i.header && i.header.date); el.className = 'in ax-in ' + (v === 'N/A' ? 'tdna' : t && t.bad ? 'bad' : t && t.warn ? 'warn' : ''); }
          var pos = ' ' + s.toUpperCase() + (a.t === 'twin' ? (s === 'ns' ? (k ? ' inner' : ' outer') : (k ? ' outer' : ' inner')) : '');
          save('Axle ' + (ai + 1) + pos + (kind === 'tsize' ? ' tyre size ' : ' tyre date ') + (v === '' ? 'cleared' : v + (kind === 'tdate' && v !== 'N/A' ? ' (' + tyreAgeTxt(v, i.header && i.header.date) + ')' : '')));
          if (kind === 'tdate' && [tdAxleNa(a), tdAllNa(i)].join() !== naWas) redraw();   // only when an N/A button's words change (a redraw while typing loses the next tap)
        };
      });
      box.querySelectorAll('[data-tdna]').forEach(function (el) {
        el.onclick = function () {
          var ai = +el.dataset.tdna, a = i.axles[ai], on = !tdAxleNa(a), n = tdSetNa(a, on);
          if (!n) { WS.toast(on ? 'Every tyre date box on axle ' + (ai + 1) + ' is filled in already.' : 'Nothing to clear.', ''); return; }
          save('Axle ' + (ai + 1) + ' tyre dates ' + (on ? 'N/A' : 'N/A cleared')); redraw();
        };
      });
      if ($('tdAllNa')) $('tdAllNa').onclick = function () {
        var on = !tdAllNa(i), n = 0;
        i.axles.forEach(function (a) { if (!a.na) n += tdSetNa(a, on); });
        if (!n) { WS.toast(on ? 'Every tyre date box is filled in already.' : 'Nothing to clear.', ''); return; }
        save(on ? 'Tyre dates N/A on ' + n + ' tyre' + (n === 1 ? '' : 's') : 'Tyre dates N/A cleared'); redraw();
      };
      box.querySelectorAll('[data-axt]').forEach(function (el) {
        el.onchange = function () {
          var ai = +el.dataset.axt, old = i.axles[ai], n = WS.axleBlank(el.value);
          n.pns = old.pns; n.pos = old.pos; n.na = old.na; if (old.pu) n.pu = old.pu;
          ['tsize', 'tdate'].forEach(function (kk) { if (old[kk]) n[kk] = { ns: [tiVal(old, kk, 'ns', 0)].concat(n.t === 'twin' ? [tiVal(old, kk, 'ns', 1)] : []), os: [tiVal(old, kk, 'os', 0)].concat(n.t === 'twin' ? [tiVal(old, kk, 'os', 1)] : []) }; });
          if (old.psi) n.psi = { ns: [psiVal(old, 'ns', 0)].concat(n.t === 'twin' ? [psiVal(old, 'ns', 1)] : []), os: [psiVal(old, 'os', 0)].concat(n.t === 'twin' ? [psiVal(old, 'os', 1)] : []) };
          // keep every reading that still has a box (twin to single and back keeps the inner one tucked away)
          n.ns[0] = old.ns[0]; n.os[0] = old.os[0];
          if (n.t === 'twin') { n.ns[1] = old.ns[1] != null ? old.ns[1] : (old.nsIn || ''); n.os[1] = old.os[1] != null ? old.os[1] : (old.osIn || ''); }
          else { if (old.ns[1] != null && old.ns[1] !== '') n.nsIn = old.ns[1]; else if (old.nsIn) n.nsIn = old.nsIn; if (old.os[1] != null && old.os[1] !== '') n.osIn = old.os[1]; else if (old.osIn) n.osIn = old.osIn; }
          i.axles[ai] = n; layout(); save('Axle ' + (ai + 1) + ' set to ' + el.options[el.selectedIndex].text); redraw();
        };
      });
      if ($('axAdd')) $('axAdd').onclick = function () { i.axles.push(WS.axleBlank('twin')); layout(); save('Axle ' + i.axles.length + ' added'); redraw(); };
      if ($('axDel')) $('axDel').onclick = function () {
        if (!confirm('Remove axle ' + i.axles.length + ' and its readings?')) return;
        i.axles.pop(); layout(); save('Axle ' + (i.axles.length + 1) + ' removed'); redraw();
      };
    }
    wire();
  }
  /* Other (George, 2 Dec, the fitters asked): a box at the bottom of every sheet for anything not on it. They type
     the item (as many as they need), and it takes Serviceable, Defect, Advisory or N/A, a note and a photo like any
     other item, so it goes on the report and the defects list the same way. No DVSA IM number: it is their own words. */
  function ensureOther(i) {
    if (i.lockedAt || (i.sections || []).some(function (s) { return s.id === 'other'; })) return;
    i.sections.push({ id: 'other', name: 'Other (not on the sheet)', items: [], own: true });
  }
  function sheetHtml() {
    var j = WS.job(jobId), i = j.inspection, v = WS.vehicle(j.vehicleId) || {};
    ensureOther(i);
    var locked = !!i.lockedAt;
    var total = 0, done = 0, defects = 0;
    i.sections.forEach(function (s) {
      s.items.forEach(function (it) { total++; if (it.state) done++; if (it.state === 'D') defects++; });
    });

    var secs = i.sections.map(function (s, si) {
      var sDone = s.items.filter(function (it) { return it.state; }).length;
      var sBad = s.items.filter(function (it) { return it.state === 'D'; }).length;
      var open = openSec[s.id] || (s.id === 'other' && !locked);
      if (s.id === 'other' && locked && !s.items.length) return '';
      return '<div class="isec' + (s.id === 'other' ? ' iother' : '') + '"><div class="sh" data-sec="' + s.id + '">' + esc(s.name) +
        '<span class="cnt">' + (sBad ? '<span class="chip bad">' + sBad + ' defect</span> ' : '') + sDone + '/' + s.items.length + '</span></div>' +
        (open && !locked && sDone < s.items.length ? '<div class="tk-row" style="padding:10px 12px 2px"><button type="button" class="btn block tk-btn" data-tickall="' + si + '" style="font-size:17px;font-weight:800;min-height:52px">Tick all in ' + esc(s.name) + ' as S (' + (s.items.length - sDone) + ' left)</button></div>' : '') +
        (open ? s.items.map(function (it, ii) {
          return '<div class="iitem">' +
            '<div class="nm">' + esc(it.name) + (s.id === 'other' && !locked ? ' <button type="button" class="lnk" data-orm="' + si + '|' + ii + '">Remove</button>' : '') + '</div>' +
            '<div class="sw">' +
            '<button class="s' + (it.state === 'S' ? ' on' : '') + '" data-set="' + si + '|' + ii + '|S"' + (locked ? ' disabled' : '') + '>S</button>' +
            '<button class="d' + (it.state === 'D' ? ' on' : '') + '" data-set="' + si + '|' + ii + '|D"' + (locked ? ' disabled' : '') + '>Defect</button>' +
            '<button class="a' + (it.state === 'A' ? ' on' : '') + '" data-set="' + si + '|' + ii + '|A"' + (locked ? ' disabled' : '') + '>Advisory</button>' +
            '<button class="n' + (it.state === 'N/A' ? ' on' : '') + '" data-set="' + si + '|' + ii + '|N/A"' + (locked ? ' disabled' : '') + '>N/A</button>' +
            '</div>' +
            (it.state === 'A' ? '<div class="dnote"><textarea class="in" data-note="' + si + '|' + ii + '" placeholder="What to keep an eye on"' + (locked ? ' disabled' : '') + '>' + esc(it.note) + '</textarea>' +
              '<div class="inline" style="margin-top:8px">' + (it.photo ? (WS.photoTag ? WS.photoTag(it.photo, 'thumb', 'advisory photo') : '<img class="thumb" src="' + it.photo + '" alt="advisory photo">') : '') + WS.storePhotoHtml(it, locked ? '' : si + '|' + ii) +
              (locked ? '' : '<label class="btn alt sm">' + (it.photo || (it.photos || []).length ? '+ Add another photo' : 'Add photo') + '<input type="file" accept="image/*" capture="environment" data-dph="' + si + '|' + ii + '" hidden></label>' + WS.videoBtnHtml(si + '|' + ii, it)) + '</div></div>' : '') +
            (it.state === 'D' ? defBlock(si, ii, it, 0, locked) + (it.more || []).map(function (d, k) { return defBlock(si, ii, d, k + 1, locked); }).join('') +
              (locked ? '' : '<button type="button" class="btn alt sm" data-dadd="' + si + '|' + ii + '" style="margin-top:8px">+ Add another defect</button>') : '') +
            '</div>';
        }).join('') + (s.id === 'other' && !locked ? '<div class="iitem oadd">' + (s.items.length ? '' : '<div class="muted sm" style="margin-bottom:8px">Anything you checked that is not on the sheet: type it here.</div>') +
          '<div class="inline" style="gap:8px"><input class="in" id="oNew" maxlength="80" placeholder="Type the item, like: tail lift hinge" autocomplete="off">' +
          '<button type="button" class="btn sm" id="oAdd">Add</button></div></div>' : '') : '') + '</div>';
    }).join('');

    var mine = myFitter(), mySig = mine && mine.sig;
    if (mySig) sigUse(mySig);   // the small copy is made while the sheet is open, ready for Sign as
    var notRw = locked ? !!i.notRoadworthy : !!(openDefects(i).length && v.vor);   // a defect left on a vehicle off the road
    // his saved signature, nothing signed yet, and he is declaring it himself: one tap does both
    var oneTap = !locked && !!mySig && !declOther && !i.sign.inspector.sig && !i.sign.declare.sig;
    var sigBox = function (which, s) {
      if (s.sig) {
        return '<div class="sigbox sigdone" style="padding:8px"><img class="sigimg" src="' + s.sig + '" alt="signature"></div>' +
          '<div class="sm b" style="margin-top:6px">' + esc(s.name) + '</div>' +
          '<div class="muted sm">' + esc(WS.whenUK(s.at)) + '</div>';
      }
      if (locked) return '<div class="hint">Not signed.</div>';
      // someone else declaring it roadworthy: their name, and they draw it
      if (which === 'declare' && declOther) {
        return '<input class="in" data-signame="declare" placeholder="Their full name" value="" style="margin-bottom:8px" autocomplete="off">' +
          '<div class="sigbox"><canvas data-sig="declare"></canvas><div class="ph">Sign here, or tap to sign with the name above</div></div>' +
          '<div class="inline" style="margin-top:8px"><button class="btn alt sm" data-sigclear="declare">Clear</button>' +
          '<button class="btn sm" data-sigsave="declare">Save signature</button>' +
          '<button type="button" class="lnk right" data-sigmine="declare">I am declaring it</button></div>';
      }
      var who = '<div class="signer"><span class="sg-av">' + esc(O_initials(me.name)) + '</span><div><b>' + esc(me.name) + '</b><div class="muted sm">signed in on this phone</div></div></div>' +
        '<input type="hidden" data-signame="' + which + '" value="' + esc(me.name) + '">';
      var other = which === 'declare' ? '<button type="button" class="lnk" data-sigother="declare">Someone else is declaring it</button>' : '';
      if (mySig) {
        return who + '<button type="button" class="btn block lg sigme" data-sigme="' + which + '"><img src="' + mySig + '" alt="" class="sigthumb">Sign as ' + esc(me.name) + '</button>' +
          (other ? '<div style="margin-top:8px">' + other + '</div>' : '');
      }
      return who + '<div class="sigbox"><canvas data-sig="' + which + '"></canvas><div class="ph">Sign here, or tap to sign with your name</div></div>' +
        '<label class="inline sm" style="margin-top:8px;gap:8px"><input type="checkbox" data-sigkeep="' + which + '" checked> Save this as my signature</label>' +
        '<div class="inline" style="margin-top:8px"><button class="btn alt sm" data-sigclear="' + which + '">Clear</button>' +
        '<button class="btn sm" data-sigsave="' + which + '">Save signature</button>' + (other ? '<span class="right">' + other + '</span>' : '') + '</div>';
    };

    return '<button class="btn alt sm" id="sBack" style="margin-bottom:14px">← Job card</button>' +
      '<div class="card"><div class="inline"><h2>' + esc(i.formName || 'PMI inspection') + '</h2>' +
      (locked ? '<span class="pill ok right">locked</span>'
        : '<span class="pill ' + (done === total ? 'ok' : 'warn') + ' right">' + done + '/' + total + '</span>') + '</div>' +
      '<div class="muted sm" style="margin-top:4px">' + esc(v.reg + ' · ' + v.make + ' ' + v.model) + '</div>' +
      '<div class="sep" style="margin:12px 0"></div>' +
      '<div class="row">' +
      '<label class="f"><span class="lb">Operator</span><input class="in" id="iOp" value="' + esc(i.header.operator) + '"' + (locked ? ' disabled' : '') + '></label>' +
      '<label class="f"><span class="lb">Date <b id="iWk" class="wk">' + esc(window.isoWeekLabel ? isoWeekLabel(i.header.date) : '') + '</b></span><input class="in" type="date" id="iDate" value="' + esc(i.header.date) + '"' + (locked ? ' disabled' : '') + '></label>' +
      '</div><div class="row">' +
      '<label class="f"><span class="lb">Odometer (km)' + (+v.odometer && !locked ? ' <span class="muted">last: ' + (+v.odometer).toLocaleString('en-GB') + '</span>' : '') + '</span><input class="in" type="number" inputmode="numeric" id="iOdo" value="' + esc(i.header.odometer || '') + '" placeholder="' + (trailerSheet(i) ? 'Not needed on a trailer' : 'Off the dash') + '"' + (locked ? ' disabled' : '') + '></label>' +
      '<label class="f"><span class="lb">Inspector</span><input class="in" id="iInsp" value="' + esc(i.header.inspector) + '"' + (locked ? ' disabled' : '') + '></label>' +
      '</div>' + (WS.sheetHas(i, 'tacho') ? tachoHtml(i, v, locked) : '') + '</div>' +

      '<div class="card"><div class="inline"><h2>Checks</h2>' +
      (!locked && done < total ? '<button type="button" class="btn right tk-btn" id="sAllS" style="font-size:17px;font-weight:800;min-height:48px">Tick all as S (' + (total - done) + ' left)</button>' : '') + '</div>' +
      (!locked && i.tickUndo && (i.tickUndo.keys || []).length && !(i.sign && ((i.sign.inspector || {}).sig || (i.sign.declare || {}).sig)) ? '<div class="flagbox" id="tkUndoBox" style="margin:10px 0 0;display:flex;align-items:center;gap:10px;flex-wrap:wrap"><span><b>Tick all</b> by ' + esc(i.tickUndo.by) + ', ' + esc(WS.whenUK(i.tickUndo.at)) + ': ' + i.tickUndo.keys.length + ' item' + (i.tickUndo.keys.length === 1 ? '' : 's') + ' marked S.</span>' +
        '<button type="button" class="btn alt" id="tkUndo" style="font-weight:800">Undo tick all</button></div>' : '') +
      '<div class="hint" style="margin:6px 0 12px">Serviceable, Defect, Advisory or N/A on every item. Tap a section to open it.</div>' +
      secs +
      (defects ? '<div class="inline" style="margin-top:10px"><span class="pill bad">' + defects + ' defect' + (defects > 1 ? 's' : '') + ' raised</span></div>' : '') +
      '</div>' +

      (WS.sheetHas(i, 'tyres') ? axleCard(i, v, locked) : '') +
      (i.brake && i.brake.na ? '<div class="card" id="bNaCard"><h2>Brake performance</h2>' +
      '<div class="flagbox" style="margin-top:8px"><b>No brake test on this one.</b> ' + esc(i.brake.na.reason) +
      '<div class="muted sm" style="margin-top:4px">' + esc(i.brake.na.by) + ', ' + esc(WS.whenUK(i.brake.na.at)) + '</div></div>' +
      (locked ? '' : '<button type="button" class="lnk" id="bNaUndo" style="margin-top:8px">A brake test was done after all: put the figures in</button>') + '</div>' : '') +
      (i.brake && !i.brake.na ? '<div class="card"><h2>Brake performance</h2>' +
      '<div class="hint" style="margin:6px 0 10px">Recorded at every safety inspection.</div>' +
      (locked ? '' : '<button type="button" class="btn alt block" id="bNa" style="margin:0 0 12px">No brake test on this one (N/A)</button>') +
      '<div class="row">' +
      '<label class="f"><span class="lb">Method</span><select class="in" id="bMethod"' + (locked ? ' disabled' : '') + '>' +
      ['Roller brake test', 'Decelerometer', 'EBPMS'].map(function (m) { return '<option' + (i.brake.method === m ? ' selected' : '') + '>' + m + '</option>'; }).join('') + '</select></label>' +
      '<label class="f"><span class="lb">Condition</span><select class="in" id="bLaden"' + (locked ? ' disabled' : '') + '>' +
      ['Laden', 'Unladen'].map(function (m) { return '<option' + (i.brake.laden === m ? ' selected' : '') + '>' + m + '</option>'; }).join('') + '</select></label>' +
      '</div><div class="row">' +
      ['service', 'secondary', 'parking'].map(function (k) {
        var m = brakeMins(i)[k], v = i.brake[k], low = v !== '' && v != null && m && +v < m;
        if (k === 'secondary' && secNA(i)) return '<label class="f"><span class="lb">Secondary %</span><input class="in" type="text" id="bSec" value="N/A" disabled style="font-weight:800"></label>';
        return '<label class="f"><span class="lb">' + { service: 'Service %', secondary: 'Secondary %', parking: 'Parking %' }[k] + '</span><input class="in' + (low ? ' brlow' : '') + '" type="number" inputmode="numeric" min="0" max="100" step="1" id="' + { service: 'bServ', secondary: 'bSec', parking: 'bPark' }[k] + '" value="' + esc(v) + '"' + (locked ? ' disabled' : '') + '></label>';
      }).join('') +
      '</div>' +
      /* 11 Dec, a technician's video: "There isn't a way to put NA for the secondary on the brake tester... because it's trailer".
         A trailer's printout has service and parking only. Ticked, Secondary saves as N/A (never 0, never blank), the box is
         cleared and locked, and it never stops a sign off or a pass. Unticked, the box is back to fill in. */
      (locked ? '' : '<label class="brsecna" style="display:flex;align-items:center;gap:12px;min-height:52px;margin:4px 0 10px;padding:8px 12px;border:2px solid var(--line, #d0d5dd);border-radius:12px;font-size:17px;font-weight:800;cursor:pointer">' +
        '<input type="checkbox" id="bSecNA" style="width:26px;height:26px;flex:none"' + (secNA(i) ? ' checked' : '') + '> N/A, no secondary' + (trailerSheet(i) ? ' (trailer)' : ' on the printout') + '</label>') +
      '<div class="hint">Minimums: ' + ['service', 'secondary', 'parking'].filter(function (k) { return brakeMins(i)[k]; }).map(function (k) { return k + ' ' + brakeMins(i)[k] + '%'; }).join(', ') + '.</div>' +
      '<div id="bLowBox">' + brakeLowHtml(i) + '</div>' +
      '<div class="inline" style="margin-top:10px">' +
      (i.brake.photo ? (WS.photoTag ? WS.photoTag(i.brake.photo, 'thumb', 'brake printout') : '<img class="thumb" src="' + i.brake.photo + '" alt="brake printout">') : '') +
      (locked ? '' : '<label class="btn alt sm">Attach the printout<input type="file" accept="image/*" capture="environment" id="bPhoto" hidden></label>') +
      '</div></div>' : '') +

      (i.retorque ? '<div class="card"><h2>Wheel re torque</h2>' +
      '<div class="task' + (i.retorque.done ? ' on' : '') + '" id="rtTick"><div class="bx">✓</div>' +
      '<div class="tx">Wheel nuts re torqued and recorded</div></div>' +
      (i.retorque.done ? '<div class="muted sm" style="margin-top:8px">' + esc(WS.dateUK(i.retorque.at)) + ' at ' + (+i.retorque.km || 0).toLocaleString('en-GB') + ' km</div>' : '') +
      '</div>' : '') +

      '<div class="card"><h2>Sign off</h2>' +
      (locked ? (i.notRoadworthy ? '<div class="flagbox" style="margin:8px 0 12px"><b>NOT roadworthy.</b> Defects outstanding: ' + esc(i.notRoadworthy.defects.join(', ')) + '. The vehicle was off the road.</div>' : '') +
          (i.notRectified ? '<div class="flagbox" style="margin:8px 0 12px"><b>NOT rectified:</b> ' + esc(i.notRectified.defects.join('; ')) + '.</div>' : '')
        : '<div id="sPre" style="margin-top:8px">' + preSignHtml(j) + '</div>') +
      (oneTap
        ? '<div class="hint" style="margin:6px 0 14px">' + (notRw ? 'Inspected by and signed off as NOT roadworthy by. One tap signs both. Locked afterwards.' : 'Inspected by and roadworthiness declared by. One tap signs both. Locked afterwards.') + '</div>' +
          '<div class="signer"><span class="sg-av">' + esc(O_initials(me.name)) + '</span><div><b>' + esc(me.name) + '</b><div class="muted sm">signed in on this phone</div></div></div>' +
          '<button type="button" class="btn block lg sigme" data-sigme="both"><img src="' + mySig + '" alt="" class="sigthumb">Sign as ' + esc(me.name) + '</button>' +
          '<div style="margin-top:8px"><button type="button" class="lnk" data-sigother="declare">Someone else is declaring it</button></div>'
        : '<div class="hint" style="margin:6px 0 14px">Two signatures: the person who inspected it, then the person ' + (notRw ? 'signing it off as NOT roadworthy' : 'declaring it roadworthy') + '. Locked afterwards.</div>' +
          '<h3 style="margin-bottom:8px">Inspected by</h3>' + sigBox('inspector', i.sign.inspector) +
          '<div class="sep"></div>' +
          '<h3 style="margin-bottom:8px">' + (notRw ? 'Signed off as NOT roadworthy by' : 'Roadworthiness declared by') + '</h3>' + sigBox('declare', i.sign.declare)) +
      (locked ? '<div class="inline" style="margin-top:14px"><span class="pill ok">Locked ' + esc(WS.whenUK(i.lockedAt)) + '</span>' +
        '<span class="muted sm">kept on file for 15 months</span></div>'
        : '<div id="sGaps"></div><button class="btn block lg" id="sLock" style="margin-top:16px">Complete and lock the sheet</button>') +
      '</div>';
  }

  function wireSheet() {
    var j = WS.job(jobId), i = j.inspection, locked = !!i.lockedAt;
    $('sBack').onclick = function () { view = 'job'; render(); };
    document.querySelectorAll('[data-sec]').forEach(function (h) {
      h.onclick = function () { openSec[h.dataset.sec] = !openSec[h.dataset.sec]; render(); };
    });
    if (locked) return;

    var save = function (what) { WS.audit(j, me.name, what); syncSheetJob(j); WS.save(); };
    $('iOp').onchange = function () { i.header.operator = this.value; save('Inspection header updated'); };
    $('iDate').onchange = function () {
      if (!validDate(this.value) || this.value > WS.day(0)) { WS.toast('The inspection date is needed (today or before).', 'bad'); this.value = i.header.date || WS.day(0); return; }
      i.header.date = this.value; if ($('iWk')) $('iWk').textContent = window.isoWeekLabel ? isoWeekLabel(i.header.date) : '';   // the ISO week follows the date (17 Dec)
      save('Inspection header updated');
    };
    $('iOdo').onchange = function () {
      var raw = String(this.value).trim(), n = Number(raw), was = +((WS.vehicle(j.vehicleId) || {}).odometer) || 0;
      if (raw === '' || isNaN(n) || n < 0 || n > 9999999) { WS.toast('Put the odometer reading in (km, no minus).', 'bad'); this.value = i.header.odometer || ''; return; }
      if (was && n < was && !confirm('That is lower than the last reading (' + was.toLocaleString('en-GB') + ' km). Is it right?')) { this.value = i.header.odometer || ''; return; }
      i.header.odometer = Math.round(n); save('Odometer recorded');
    };
    $('iInsp').onchange = function () { i.header.inspector = this.value.trim(); save('Inspection header updated'); };
    var veh = WS.vehicle(j.vehicleId);
    function tachoToVehicle() {
      if (!veh || i.header.tachoNA) return;
      if (i.header.tachoCal) veh.tachoCal = i.header.tachoCal;
      if (i.header.tachoNext) veh.tacho = i.header.tachoNext;
    }
    if ($('iTc')) $('iTc').onchange = function () {
      if (this.value && (!validDate(this.value) || this.value > WS.day(0))) { WS.toast('The plaque date is today or before.', 'bad'); this.value = i.header.tachoCal || ''; return; }
      i.header.tachoCal = this.value;
      if (this.value) { i.header.tachoNext = WS.tachoNext(this.value); $('iTn').value = i.header.tachoNext; }
      tachoToVehicle(); save('Tacho calibration ' + (this.value ? WS.dateShort(this.value) + ', next due ' + WS.dateShort(i.header.tachoNext) : 'cleared'));
    };
    if ($('iTn')) $('iTn').onchange = function () {
      if (this.value && (!validDate(this.value) || (i.header.tachoCal && this.value <= i.header.tachoCal))) { WS.toast('Next due has to be after the calibration date.', 'bad'); this.value = i.header.tachoNext || ''; return; }
      i.header.tachoNext = this.value; tachoToVehicle(); save('Tacho next due set to ' + (this.value ? WS.dateShort(this.value) : 'nothing'));
    };
    if (veh && !veh.axleLayout && i.axles) { veh.axleLayout = i.axles.map(function (a) { return a.t; }); }
    wireAxles(i, veh, save);
    if ($('iTna')) $('iTna').onchange = function () {
      i.header.tachoNA = this.checked; $('iTc').disabled = $('iTn').disabled = this.checked;
      if (!this.checked) tachoToVehicle();
      save(this.checked ? 'Tacho: not fitted (N/A)' : 'Tacho: fitted');
    };

    /* Tick all (11 Dec, a technician via George: Truckfile ticked every box in one go). Every item still blank in the sheet, or in
       one section, becomes S; an item already marked Defect, Advisory or N/A is never touched, and one the readings say otherwise
       is left for him. The last tick all is kept on the sheet (who, when, which items) so Undo puts those items back to blank,
       on any iPad, until the sheet is signed. */
    var tkKey = function (s, it) { return s.id + '|' + it.name; };
    var tickAll = function (secs, label) {
      var n = 0, skipped = [], keys = [];
      secs.forEach(function (s) { s.items.forEach(function (it) {
        if (it.state) return;
        var why = conflict(i, it, 'S'); if (why) { skipped.push(it.name); return; }
        it.state = 'S'; n++; keys.push(tkKey(s, it));
      }); });
      if (!n) { WS.toast(skipped.length ? 'Nothing ticked. Left for you: ' + skipped.join(', ') + ' (the readings say otherwise, or it is not recorded yet).' : 'Nothing left to tick.', 'bad'); return; }
      i.tickUndo = { by: me.name, at: WS.nowStamp(), what: label, keys: keys };
      save('Tick all by ' + me.name + (label ? ' (' + label + ')' : '') + ': ' + n + ' item' + (n === 1 ? '' : 's') + ' marked serviceable');
      WS.toast(n + ' item' + (n === 1 ? '' : 's') + ' marked S.' + (skipped.length ? ' Left for you: ' + skipped.join(', ') + ' (the readings say otherwise, or it is not recorded yet).' : ' Change any that are not, or Undo.'), skipped.length ? 'bad' : 'ok');
      render();
    };
    if ($('sAllS')) $('sAllS').onclick = function () { tickAll(i.sections, 'whole sheet'); };
    document.querySelectorAll('[data-tickall]').forEach(function (b) {
      b.onclick = function () { var s = i.sections[+b.dataset.tickall]; if (s) tickAll([s], s.name); };
    });
    if ($('tkUndo')) $('tkUndo').onclick = function () {
      var u = i.tickUndo; if (!u || i.lockedAt || (i.sign && ((i.sign.inspector || {}).sig || (i.sign.declare || {}).sig))) return;
      var n = 0;
      i.sections.forEach(function (s) { s.items.forEach(function (it) { if (it.state === 'S' && (u.keys || []).indexOf(tkKey(s, it)) >= 0) { it.state = ''; n++; } }); });
      delete i.tickUndo;
      save('Undo tick all by ' + me.name + ': ' + n + ' item' + (n === 1 ? '' : 's') + ' back to blank');
      WS.toast(n + ' item' + (n === 1 ? '' : 's') + ' back to blank.', 'ok');
      render();
    };
    if ($('oAdd')) {
      var addOther = function () {
        var n = $('oNew').value.trim().replace(/\s+/g, ' ');
        if (!n) { WS.toast('Type the item first.', 'bad'); return; }
        var os = i.sections.filter(function (s) { return s.id === 'other'; })[0]; if (!os) return;
        if (os.items.some(function (x) { return x.name.toLowerCase() === n.toLowerCase(); })) { WS.toast(n + ' is on already.', 'bad'); return; }
        os.items.push({ name: n, state: '', note: '', photo: '', rectBy: '', rectAt: '', own: true });
        save('Added to Other: ' + n);
        render();
        var nx = $('oNew'); if (nx) nx.focus();
      };
      $('oAdd').onclick = addOther;
      $('oNew').onkeydown = function (e) { if (e.key === 'Enter') { e.preventDefault(); addOther(); } };
    }
    document.querySelectorAll('[data-orm]').forEach(function (b) {
      b.onclick = function (e) {
        e.stopPropagation();
        var p = b.dataset.orm.split('|'), s = i.sections[+p[0]], it = s && s.items[+p[1]]; if (!it) return;
        if ((it.state || it.note) && !confirm('Remove ' + it.name + ' from the sheet?')) return;
        s.items.splice(+p[1], 1);
        if (i.tickUndo && i.tickUndo.keys) { i.tickUndo.keys = i.tickUndo.keys.filter(function (k) { return k !== s.id + '|' + it.name; }); if (!i.tickUndo.keys.length) delete i.tickUndo; }
        save('Removed from Other: ' + it.name);
        render();
      };
    });
    document.querySelectorAll('[data-set]').forEach(function (b) {
      b.onclick = function () {
        var p = b.dataset.set.split('|'), it = i.sections[+p[0]].items[+p[1]];
        var why = conflict(i, it, p[2]); if (why) { WS.toast(why, 'bad'); return; }
        if (p[2] === 'N/A' && isTread(it)) {
          var rt = redReadings(i).filter(function (r) { return /tyre/.test(r); });
          if (rt.length && !confirm('A tyre reads below 1mm (' + rt.join(', ') + '). Mark tread depth N/A anyway?')) return;
        }
        /* photos or videos would come off: asked first, every time (6 Dec) */
        var media = function (d) { return d ? (d.photo ? 1 : 0) + (d.photos || []).length + (d.videos || []).length : 0; }, lose = 0;
        if (p[2] !== 'D' && it.state !== p[2]) { if (p[2] !== 'A') lose += media(it); (it.more || []).forEach(function (d) { lose += media(d); }); }
        if (lose && !confirm('Mark ' + it.name + ' ' + (p[2] === 'S' ? 'serviceable' : p[2] === 'A' ? 'an advisory' : 'not applicable') + '? That takes ' + lose + (lose === 1 ? ' photo or video' : ' photos and videos') + ' off it.')) return;
        if (lose) { var offV = []; if (p[2] !== 'A') offV = offV.concat(it.videos || []); (it.more || []).forEach(function (d) { offV = offV.concat(d.videos || []); }); dropVideos(offV); }
        it.state = p[2];
        if (p[2] !== 'D') { if (p[2] !== 'A') { it.note = ''; it.photo = ''; delete it.photos; delete it.videos; } it.rectBy = ''; it.rectAt = ''; delete it.more; }   // an Advisory keeps its note and photo
        // a defect starts NOT rectified: the fitter says who fixed it and when (Rectified now, or type it)
        if (i.tickUndo && i.tickUndo.keys) { var sk = i.sections[+p[0]].id + '|' + it.name; i.tickUndo.keys = i.tickUndo.keys.filter(function (k) { return k !== sk; }); if (!i.tickUndo.keys.length) delete i.tickUndo; }
        WS.audit(j, me.name, it.name + ' marked ' + (p[2] === 'S' ? 'serviceable' : p[2] === 'D' ? 'a defect' : p[2] === 'A' ? 'an advisory' : 'not applicable'));
        syncSheetJob(j);
        WS.save();
        render();
      };
    });
    document.querySelectorAll('[data-note]').forEach(function (t) {
      t.onchange = function () {
        defAt(i, t.dataset.note).d.note = t.value;
        syncSheetJob(j);
        save('Defect note updated');
      };
    });
    document.querySelectorAll('[data-rnot]').forEach(function (b) {
      b.onclick = function () {
        var x = defAt(i, b.dataset.rnot);
        if (!x.d || !String(x.d.note || '').trim()) { WS.toast('Say what is wrong first.', 'bad'); return; }
        rnOpen = rnOpen === b.dataset.rnot ? '' : b.dataset.rnot; render();
        setTimeout(function () { var bx = $('rnBox'); if (bx && bx.scrollIntoView) bx.scrollIntoView({ block: 'center' }); }, 50);
      };
    });
    document.querySelectorAll('[data-rnwhy]').forEach(function (b) {
      b.onclick = function () {
        var x = defAt(i, rnOpen), nm = x.it.name + (x.k ? ' (defect ' + (x.k + 1) + ')' : ''), note = String(($('rnNote') || {}).value || '').trim().slice(0, 150), why = b.dataset.rnwhy;
        if (why === 'Something else' && !note) { WS.toast('Say why in the box under the buttons.', 'bad'); return; }
        x.d.notRect = { why: why, note: note, by: me.name, at: WS.nowStamp() };
        rnOpen = '';
        save('Defect NOT rectified: ' + nm + ' (' + why + (note ? ', ' + note : '') + ')'); render();
        WS.toast(nm + ': not rectified (' + why + '). The sheet can be signed off.', 'ok');
      };
    });
    document.querySelectorAll('[data-rnotx]').forEach(function (b) {
      b.onclick = function () { var x = defAt(i, b.dataset.rnotx); delete x.d.notRect; save('Not rectified taken off: ' + x.it.name); render(); };
    });
    document.querySelectorAll('[data-rfix]').forEach(function (b) {
      b.onclick = function () {
        var x = defAt(i, b.dataset.rfix), it = x.it, d = x.d, nm = it.name + (x.k ? ' (defect ' + (x.k + 1) + ')' : '');
        if (!d || !String(d.note || '').trim()) { WS.toast('Say what was wrong first.', 'bad'); return; }
        if (!confirm('Confirm ' + nm + ' is fixed, by you, today?')) return;
        d.rectBy = me.name; d.rectAt = WS.day(0); delete d.notRect;
        syncSheetJob(j);
        save('Defect rectified: ' + nm); render();
      };
    });
    document.querySelectorAll('[data-dadd]').forEach(function (b) {
      b.onclick = function () {
        var it = defAt(i, b.dataset.dadd).it;
        it.more = (it.more || []).concat([{ id: 'dx' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5), note: '', photo: '', rectBy: '', rectAt: '' }]);
        syncSheetJob(j);
        save('Another defect added: ' + it.name); render();
        setTimeout(function () { var t = document.querySelector('[data-note="' + b.dataset.dadd + '|' + it.more.length + '"]'); if (t) t.focus(); }, 60);
      };
    });
    document.querySelectorAll('[data-ddel]').forEach(function (b) {
      b.onclick = function () {
        var x = defAt(i, b.dataset.ddel); if (!x.k || !x.d) return;
        var nm = (x.d.photo ? 1 : 0) + (x.d.photos || []).length + (x.d.videos || []).length;   // with photos or videos: asked every time (6 Dec)
        if ((x.d.note || nm) && !confirm('Take defect ' + (x.k + 1) + ' off ' + x.it.name + '?' + (nm ? ' Its ' + nm + (nm === 1 ? ' photo or video comes' : ' photos and videos come') + ' off too.' : ''))) return;
        dropVideos(x.d.videos);
        x.it.more.splice(x.k - 1, 1); if (!x.it.more.length) delete x.it.more;
        syncSheetJob(j);
        save('Defect ' + (x.k + 1) + ' taken off ' + x.it.name); render();
      };
    });
    document.querySelectorAll('[data-rb]').forEach(function (t) {
      t.onchange = function () { defAt(i, t.dataset.rb).d.rectBy = t.value; syncSheetJob(j); save('Rectification updated'); };
    });
    document.querySelectorAll('[data-ra]').forEach(function (t) {
      t.onchange = function () { defAt(i, t.dataset.ra).d.rectAt = t.value; syncSheetJob(j); save('Rectification updated'); };
    });
    document.querySelectorAll('[data-dph]').forEach(function (inp) {
      inp.onchange = function () {
        var x = defAt(i, inp.dataset.dph);
        readPhoto(inp.files[0], function (url) {
          /* no limit on photos (Lily, 4 Dec 55881: "we need it to come off so we can add as many photos as we want"). Every
             photo is kept on this iPad first (WS.photoQ), the job gets only a mark, and the photo goes to Noble's file store
             by itself, now if there is signal or as soon as there is. A job never grows, and nothing is lost with no signal. */
          var what = (x.it.state === 'A' ? 'Advisory' : 'Defect') + ' photo added: ' + x.it.name + (x.k ? ' (defect ' + (x.k + 1) + ')' : '');
          WS.photoQ.add(j.id, url, me.name).then(function (m) {
            x.d.photos = (x.d.photos || []).concat([m]);
            syncSheetJob(j); save(what); render();
            WS.photoQ.flush().then(function () {
              WS.photoQ.src(m.q);   // keeps it showing here
              if (!m.path) WS.toast('Photo saved on this iPad. It uploads by itself when there is signal.', 'ok');
            });
          }, function () { WS.toast('That photo could not be kept on this iPad. Take it again.', 'bad'); });
        });
      };
    });

    /* a video on a defect or advisory (Lily 55915, 4 Dec): recorded here (60 seconds at most), kept on this iPad, uploads by
       itself like the photos */
    /* videos taken off (by a state change or Take this one off): one not sent yet is not sent at all (6 Dec) */
    function dropVideos(list) { (list || []).forEach(function (v) { if (v && v.q && !v.path) WS.photoQ.drop(v.q); }); }
    function addVideo(x, blob, meta, viaRec) {
      var what = (x.it.state === 'A' ? 'Advisory' : 'Defect') + ' video added: ' + x.it.name + (x.k ? ' (defect ' + (x.k + 1) + ')' : '');
      var p = WS.photoQ.addVideo(j.id, blob, me.name, meta).then(function (m) {
        x.d.videos = (x.d.videos || []).concat([m]);
        syncSheetJob(j); save(what); render();
        WS.photoQ.flushAll().then(function () { if (!m.path) WS.toast('Video saved on this iPad. It uploads by itself when there is signal.', 'ok'); });
        return m;
      });
      // the in-app recorder shows a failure itself and keeps the clip; from the iPad camera it is said here
      if (!viaRec) p.catch(function (err) { WS.toast(/kind of video|too big/.test(String(err && err.message)) ? err.message : 'That video could not be kept on this iPad. Record it again.', 'bad'); });
      return p;
    }
    document.querySelectorAll('[data-dvd]').forEach(function (b) {
      b.onclick = function () { var x = defAt(i, b.dataset.dvd); WS.recordVideo(function (blob, meta, fromFile) { return addVideo(x, blob, meta, !fromFile); }); };
    });
    /* a wrong video taken off before sign off (6 Dec): asked first; one not sent yet is not sent at all */
    document.querySelectorAll('[data-dvrm]').forEach(function (b) {
      b.onclick = function () {
        var x = defAt(i, b.dataset.dvrm), id = b.dataset.dvid, n = x.d ? (x.d.videos || []).findIndex(function (v) { return (v.q || v.path) === id; }) : -1, v = n >= 0 ? x.d.videos[n] : null;
        if (!v) return;   // found by what it is at the tap, never by its place in the list
        var where = x.it.name + (x.k ? ' (defect ' + (x.k + 1) + ')' : '');
        if (!confirm('Remove this video from ' + where + '? It cannot be put back.')) return;
        x.d.videos.splice(n, 1);
        if (v.q) WS.photoQ.drop(v.q);
        syncSheetJob(j); save((x.it.state === 'A' ? 'Advisory' : 'Defect') + ' video removed: ' + where); render();
      };
    });
    document.querySelectorAll('[data-dvf]').forEach(function (inp) {
      inp.onchange = function () { var x = defAt(i, inp.dataset.dvf); WS.videoFromFile(inp.files[0], function (blob, meta) { addVideo(x, blob, meta); }); };
    });

    // another photo on a defect: to the file store, the job keeps where it is
    document.querySelectorAll('[data-dpm]').forEach(function (inp) {
      inp.onchange = function () {
        var x = defAt(i, inp.dataset.dpm), lab = inp.parentElement;
        readPhoto(inp.files[0], function (url) {
          if (lab) lab.firstChild.textContent = 'Saving the photo';
          WS.putStorePhoto(j.id, url).then(function (r) {
            x.d.photos = (x.d.photos || []).concat([{ path: r.path, at: clockStamp(), by: me.name }]).slice(0, WS.DEF_PHOTOS_MAX);
            syncSheetJob(j);
            save('Another ' + (x.it.state === 'A' ? 'advisory' : 'defect') + ' photo added: ' + x.it.name + (x.k ? ' (defect ' + (x.k + 1) + ')' : ''));
            render();
          }, function () {
            if (lab) lab.firstChild.textContent = '+ Another photo';
            WS.toast('Another photo needs signal. The first photo works without; try this one again when there is signal.', 'bad');
          });
        });
      };
    });
    WS.fillStorePhotos(document.getElementById('fview'));

    /* No brake test on this one (George, 3 Dec: "on this one the brake test should be NA... he can't sign this job off because
       it's asking for a brake test report"). A reason must be picked or typed; it goes on the sheet and the report with who
       and when, and the vehicle's brake test date is not moved on. */
    if ($('bNa')) $('bNa').onclick = function () {
      var R = ['Brake test done separately, printout to follow', 'Cannot be brake tested here (no rollers or decelerometer for this vehicle)', 'Not part of this inspection: the customer only asked for the checks', 'Vehicle could not be moved or loaded for a test'];
      sheet('No brake test on this one',
        '<div class="hint" style="margin-bottom:10px">The sheet can be signed off without brake figures. Say why: it goes on the sheet and the report with your name.</div>' +
        '<label class="f"><span class="lb">Why</span><select class="in" id="bNaWhy"><option value="">Pick a reason</option>' + R.map(function (r) { return '<option>' + esc(r) + '</option>'; }).join('') + '</select></label>' +
        '<label class="f"><span class="lb">Or type it</span><input class="in" id="bNaTxt" maxlength="160" placeholder="Like: brake tested at the MOT station this morning"></label>', 'No brake test', function () {
        var why = ($('bNaTxt').value.trim() || $('bNaWhy').value).slice(0, 160);
        if (!why) { WS.toast('Pick a reason or type one.', 'bad'); return false; }
        i.brake.na = { reason: why, by: me.name, at: WS.nowStamp() };
        delete i.brake.lowReason;
        save('No brake test on this inspection: ' + why);
        render();
      });
    };
    if ($('bNaUndo')) $('bNaUndo').onclick = function () {
      var was = i.brake.na && i.brake.na.reason; delete i.brake.na;
      save('Brake test put back on the sheet (was: no brake test, ' + (was || '') + ')');
      render();
    };
    if (i.brake && !i.brake.na) {
    $('bMethod').onchange = function () { i.brake.method = this.value; save('Brake test updated'); };
    $('bLaden').onchange = function () { i.brake.laden = this.value; save('Brake test updated'); };
    [['bServ', 'service'], ['bSec', 'secondary'], ['bPark', 'parking']].forEach(function (x) {
      $(x[0]).onchange = function () {
        var raw = String(this.value).trim(), n = Number(raw);
        if (raw !== '' && (isNaN(n) || n < 0 || n > 999)) { WS.toast('Brake figures are a percentage, like 52.', 'bad'); this.value = i.brake[x[1]]; return; }
        if (raw !== '' && n > 100 && !confirm(n + '%? Over 100% can happen on a lightly laden test. Keep it?')) { this.value = i.brake[x[1]]; return; }   // asked, not refused (10 Dec)
        i.brake[x[1]] = raw === '' ? '' : Math.round(n);   // 0 is kept as 0
        delete i.brake.lowReason;   // new figures: any reason given for low ones is asked again
        delete whyDraft[j.id];
        save('Brake figures recorded');
        // in place, no redraw: a redraw as the box loses focus swallowed the next tap (Secondary, Parking, Complete)
        var m = brakeMins(i);
        [['bServ', 'service'], ['bSec', 'secondary'], ['bPark', 'parking']].forEach(function (y) {
          var el = $(y[0]), bv = i.brake[y[1]]; if (el) el.classList.toggle('brlow', bv !== '' && bv != null && !!m[y[1]] && +bv < m[y[1]]);
        });
        if ($('bLowBox')) $('bLowBox').innerHTML = brakeLowHtml(i);
        if ($('sPre')) $('sPre').innerHTML = preSignHtml(j);
      };
    });
    }
    if ($('bSecNA')) $('bSecNA').onchange = function () {
      i.brake.secondary = this.checked ? 'N/A' : '';
      delete i.brake.lowReason;   // new figures: any reason given for low ones is asked again (as a typed figure does)
      delete whyDraft[j.id];
      save(this.checked ? 'Secondary brake: N/A, no secondary' : 'Secondary brake: put the figure in');
      render();
    };
    if ($('bPhoto')) $('bPhoto').onchange = function () {
      var inp = this;
      readPhoto(inp.files[0], function (url) {   // to the file store (22 Dec): the sheet keeps where it is
        (WS.keepPhoto || function (a, u, b, d) { d(u); })(j.id, url, me.name, function (mark) { i.brake.photo = mark; save('Brake printout attached'); render(); });
      });
    };

    if ($('rtTick')) $('rtTick').onclick = function () {
      i.retorque.done = !i.retorque.done;
      i.retorque.at = i.retorque.done ? WS.day(0) : '';
      i.retorque.km = +i.header.odometer || (WS.vehicle(j.vehicleId) || {}).odometer || 0;
      save('Wheel re torque ' + (i.retorque.done ? 'recorded' : 'cleared'));
      render();
    };

    document.querySelectorAll('[data-sig]').forEach(function (cv) { initPad(cv); });
    document.querySelectorAll('[data-sigclear]').forEach(function (b) {
      b.onclick = function () {
        var cv = document.querySelector('[data-sig="' + b.dataset.sigclear + '"]');
        var c = cv.getContext('2d');
        c.clearRect(0, 0, cv.width, cv.height);
        cv.dataset.drawn = ''; cv.__len = 0;
        cv.parentNode.querySelector('.ph').style.display = '';
      };
    });
    document.querySelectorAll('[data-sigsave]').forEach(function (b) {
      b.onclick = function () {
        var which = b.dataset.sigsave;
        var cv = document.querySelector('[data-sig="' + which + '"]');
        var nameIn = document.querySelector('[data-signame="' + which + '"]');
        if (!nameIn.value.trim()) return WS.toast('Put the name in first.', 'bad');
        if (!cv.dataset.drawn) return WS.toast('Sign in the box first.', 'bad');
        i.sign[which] = { name: nameIn.value.trim(), at: WS.nowStamp(), sig: sigData(cv) };
        var keep = document.querySelector('[data-sigkeep="' + which + '"]');
        if (keep && keep.checked && nameIn.value.trim() === me.name) {
          var mf = myFitter();
          if (mf && !mf.sig) { mf.sig = i.sign[which].sig; mf.sigAt = WS.nowStamp(); WS.toast('Saved as your signature. Next time it is one tap.', 'ok'); }
        }
        save((which === 'inspector' ? 'Inspector' : 'Roadworthiness') + ' signature captured: ' + nameIn.value.trim());
        render();
      };
    });
    document.querySelectorAll('[data-sigme]').forEach(function (b) {
      b.onclick = function () {
        var which = b.dataset.sigme, mf = myFitter();
        if (!mf || !mf.sig) return;
        var at = WS.nowStamp();
        if (which === 'both') {
          i.sign.inspector = { name: me.name, at: at, sig: sigUse(mf.sig) };
          i.sign.declare = { name: me.name, at: at, sig: sigUse(mf.sig) };
          save('Inspected and roadworthiness declared, signed: ' + me.name);
          render();
          return;
        }
        i.sign[which] = { name: me.name, at: at, sig: sigUse(mf.sig) };
        save((which === 'inspector' ? 'Inspector' : 'Roadworthiness') + ' signature captured: ' + me.name);
        render();
      };
    });
    document.querySelectorAll('[data-sigother]').forEach(function (b) { b.onclick = function () { declOther = true; render(); }; });
    document.querySelectorAll('[data-sigmine]').forEach(function (b) { b.onclick = function () { declOther = false; render(); }; });

    $('sLock').onclick = function () {
      // a signature drawn and named but not saved yet still counts
      ['inspector', 'declare'].forEach(function (which) {
        if (i.sign[which].sig) return;
        var cv = document.querySelector('[data-sig="' + which + '"]'), nm = document.querySelector('[data-signame="' + which + '"]');
        if (cv && nm && cv.dataset.drawn && nm.value.trim()) i.sign[which] = { name: nm.value.trim(), at: WS.nowStamp(), sig: sigData(cv) };
      });
      var gl = lockGaps(j);
      if ($('sGaps')) $('sGaps').innerHTML = gl.length > 1 ? '<div class="flagbox" style="margin-top:14px"><b>Still to do before it locks:</b><ul style="margin:6px 0 0 18px;padding:0">' +
        gl.map(function (g) { return '<li>' + esc(g) + '</li>'; }).join('') + '</ul></div>' : '';
      var again = wuAgain; wuAgain = false;
      var err = lockSheet(j, false, again);
      if (err && err.ask) { askWriteUps(j, err.ask, function () { wuAgain = true; if ($('sLock')) $('sLock').click(); }); return; }   // the sheet's own questions first, then what was done on each booked defect
      if (err) return WS.toast(err, 'bad');
      declOther = false;
      view = WS.isMotJob && WS.isMotJob(j) && !j.inspection ? 'job' : 'jobs';
      render();
    };
  }

  /* sign off and lock the PMI sheet, clock off and send the job to QC. Returns a reason if it cannot. */
  /* DVSA Guide to Maintaining Roadworthiness: brake minimums (service, secondary, parking); trailers 45% service, 18% parking */
  if (!WS.isTrailer) WS.isTrailer = function (v) { return !!v && (/trailer/i.test(v.class || '') || /trailer/i.test(v.type || '')); };
  function sheetVeh(i) { var jj = WS.state.jobs.find(function (x) { return x.inspection === i; }) || WS.job(jobId); return jj ? WS.vehicle(jj.vehicleId) : null; }
  function trailerSheet(i) { return WS.isTrailer(sheetVeh(i)) || /trailer/i.test((i.formId || '') + ' ' + (i.formName || '')); }
  function brakeMins(i) { return trailerSheet(i) ? { service: 45, secondary: 0, parking: 18 } : { service: 50, secondary: 25, parking: 16 }; }
  /* the secondary brake marked N/A (a trailer: no secondary on the printout) */
  function secNA(i) { return !!(i && i.brake) && String(i.brake.secondary == null ? '' : i.brake.secondary).toUpperCase() === 'N/A'; }
  function brakeLowHtml(i) {
    var low = brakeLow(i); if (!low.length) return '';
    return '<div class="flagbox" style="margin-top:8px"><b>Below the legal minimum:</b> ' + esc(low.join(', ')) + '. Signing it off needs a reason.' +
      (i.brake.lowReason ? '<div class="muted sm">Reason given: ' + esc(i.brake.lowReason) + '</div>' : '') + '</div>';
  }
  /* shown above the signatures: what is not rectified, and the brake reason, so nobody signs blind */
  var whyDraft = {};   // the brake reason being typed, per job, kept across redraws
  document.addEventListener('input', function (e) { if (e.target && e.target.id === 'bWhy' && jobId) whyDraft[jobId] = e.target.value; });
  function preSignHtml(j) {
    var i = j.inspection, out = '', open = openDefects(i), vv = WS.vehicle(j.vehicleId) || {}, low = brakeLow(i);
    if (open.length) out += '<div class="flagbox" style="margin-bottom:10px"><b>Not rectified:</b> ' + esc(open.join(', ')) + '. ' +
      (vv.vor ? '<b>The vehicle is off the road, so this sheet locks as NOT roadworthy.</b>' : 'Put who fixed it and when, or report the vehicle Off the road (then it locks as NOT roadworthy).') + '</div>';
    if (low.length) out += '<div class="flagbox" style="margin-bottom:10px"><b>Brakes below the minimum:</b> ' + esc(low.join(', ')) + '.' +
      (i.brake.lowReason ? '<div class="muted sm">Reason: ' + esc(i.brake.lowReason) + '</div>'
        : '<label class="f" style="margin:8px 0 0"><span class="lb">Reason it is being signed off</span><textarea class="in" id="bWhy" rows="2" placeholder="For example: retested on the rollers, printout attached">' + esc(whyDraft[j.id] || '') + '</textarea></label>') + '</div>';
    return out;
  }
  function brakeLow(i) {
    if (!i.brake || i.brake.na) return [];
    var m = brakeMins(i), out = [];
    ['service', 'secondary', 'parking'].forEach(function (k) { var v = i.brake[k]; if (k === 'secondary' && secNA(i)) return; if (v !== '' && v != null && m[k] && +v < m[k]) out.push(k + ' ' + v + '% (minimum ' + m[k] + '%)'); });
    return out;
  }
  function validDate(d) { return /^\d{4}-\d{2}-\d{2}$/.test(String(d || '')) && !isNaN(WS.parse(d).getTime()); }
  function safetySheet(i) { return !(WS.leanSheet && WS.leanSheet(i)) && (!WS.sheetHas || WS.sheetHas(i, 'tyres')) && ((i.kind || 'pmi') === 'pmi' || i.kind === 'mot'); }   // tyre and pad readings are needed on these (never on the Pre MOT sheet: it has no readings)
  function isTread(it) { return /tread/i.test(it.name); }
  function isRetorque(it) { return /re ?torque/i.test(it.name); }
  /* an item set to Serviceable that the readings on the sheet say is not */
  function conflict(i, it, state) {
    if (state !== 'S') return '';
    if (isTread(it) && i.axles && (!WS.sheetHas || WS.sheetHas(i, 'tyres'))) {
      if (allAxlesNA(i)) return 'Tread depth cannot be Serviceable with no tyre readings. Put the readings in, or mark it N/A.';
      var f = WS.axleFlags ? WS.axleFlags(i.axles.filter(function (a) { return !a.na; }).map(function (a) { return { ns: a.ns, os: a.os, pns: '', pos: '' }; })) : { red: 0 };
      if (f.red) return 'Tread depth cannot be Serviceable: a tyre reading is below 1mm.';
      if (tyreGap(i)) return 'Put the tyre tread readings in before marking tread depth Serviceable.';
    }
    if (isRetorque(it) && i.retorque && !i.retorque.done) return 'Record the wheel re torque (the tick) before marking it Serviceable, or mark it N/A.';
    return '';
  }
  function tyreGap(i) {
    if (!i.axles || !i.axles.length) return 'Put the tyre tread depths in.';
    for (var k = 0; k < i.axles.length; k++) {
      var a = i.axles[k]; if (a.na) continue;
      if (a.ns.concat(a.os).some(function (x) { return x === '' || x == null; })) return 'Tyre tread depths are missing on axle ' + (k + 1) + ' (or tick N/A for that axle).';
      if (!i.padsNA && (a.pns === '' || a.pns == null || a.pos === '' || a.pos == null)) return 'Brake pad readings are missing on axle ' + (k + 1) + ' (or tick Drum brakes, no pads).';
    }
    return '';
  }
  /* everything still missing on the sheet, as one list (sheetGaps gives the first, or '' when it is complete) */
  function sheetGapList(i) {
    var gaps = [];
    if (!validDate(i.header.date)) gaps.push('Put the inspection date in.');
    if (!String(i.header.inspector || '').trim()) gaps.push('Put the inspector\'s name in.');
    if (!trailerSheet(i) && !(+i.header.odometer > 0)) gaps.push('Put the odometer reading in.');
    var missing = 0;
    i.sections.forEach(function (s) { s.items.forEach(function (it) { if (!it.state) missing++; }); });
    if (missing) gaps.push(missing + ' item' + (missing > 1 ? 's are' : ' is') + ' not set yet.');
    if (i.brake && !i.brake.na && (i.brake.service === '' || (brakeMins(i).secondary && i.brake.secondary === '') || i.brake.parking === '') && !i.brake.photo) gaps.push('Put the brake figures in, attach the printout, or tap No brake test on this one (N/A) on the brake card.');
    i.sections.forEach(function (s) { s.items.forEach(function (it) {
      if (it.state === 'D' && WS.sheetDefects(it).some(function (x) { return !String(x.d.note || '').trim(); })) eachDefect(it, function (d, k) { if (!String(d.note || '').trim()) gaps.push('Say what is wrong on the defect: ' + it.name + (k ? ' (defect ' + (k + 1) + ')' : '') + '.'); });
      else if (conflict(i, it, it.state)) gaps.push(it.name + ': ' + conflict(i, it, it.state));
    }); });
    if (safetySheet(i)) { var tg = tyreGap(i); if (tg) gaps.push(tg); }
    return gaps;
  }
  function sheetGaps(i) { return sheetGapList(i)[0] || ''; }
  /* defects found and not fixed */
  /* one defect on a sheet item: the item itself is the first, it.more holds the others, each with its own note, photo and
     rectified by (Gav, 3 Dec 13:43: "if you have multiple defects in one category you have to just write underneath... if someone
     comes along and only rectifies one thing, they can't really add their own time to it") */
  /* Not rectified (16 Dec, a technician's iPad: a defect on the sheet they have not fixed, 2nd axle air bag leaking; sign off would
     not go through without who rectified it). Not rectified, with why: the customer declined, waiting on parts, an advisory to
     the customer, or something else said. Kept on the defect (d.notRect = { why, note, by, at }). The sheet then signs off: the
     report and the customer's portal say NOT rectified with why, and roadworthiness is not declared for it; the office gets a
     follow up. Rectifying it later (who and when) takes the not rectified off. */
  var RN_WHY = ['Customer declined', 'Waiting on parts', 'Advisory to the customer', 'Something else'], rnOpen = '';
  function defBlock(si, ii, d, k, locked) {
    var key = si + '|' + ii + (k ? '|' + k : '');
    return '<div class="dnote"' + (k ? ' data-dk="' + key + '" style="border-top:1px dashed var(--line);margin-top:10px;padding-top:10px"' : '') + '>' +
      (k ? '<div class="inline" style="justify-content:space-between;margin-bottom:6px"><b class="sm">Defect ' + (k + 1) + '</b>' + (locked ? '' : '<button type="button" class="btn alt sm" data-ddel="' + key + '">Take this one off</button>') + '</div>' : '') +
      '<textarea class="in" data-note="' + key + '" placeholder="What is wrong"' + (locked ? ' disabled' : '') + '>' + esc(d.note) + '</textarea>' +
      '<div class="inline" style="margin-top:8px">' +
      (d.photo ? (WS.photoTag ? WS.photoTag(d.photo, 'thumb', 'defect photo') : '<img class="thumb" src="' + d.photo + '" alt="defect photo">') : '') + WS.storePhotoHtml(d, locked ? '' : key) +
      (locked ? '' : '<label class="btn alt sm">' + (d.photo || (d.photos || []).length ? '+ Add another photo' : 'Add photo') + '<input type="file" accept="image/*" capture="environment" data-dph="' + key + '" hidden></label>' + WS.videoBtnHtml(key, d)) +
      '</div>' +
      '<div class="row" style="margin-top:8px">' +
      '<label class="f" style="margin:0"><span class="lb">Rectified by</span><input class="in" data-rb="' + key + '" value="' + esc(d.rectBy) + '"' + (locked ? ' disabled' : '') + '></label>' +
      '<label class="f" style="margin:0"><span class="lb">Date rectified</span><input class="in" type="date" data-ra="' + key + '" value="' + esc(d.rectAt) + '"' + (locked ? ' disabled' : '') + '></label>' +
      '</div>' +
      (d.rectBy && d.rectAt ? '<div class="muted sm" style="margin-top:6px">Rectified by ' + esc(d.rectBy) + ' on ' + esc(WS.dateShort(d.rectAt)) + '</div>'
        : d.notRect ? '<div class="flagbox" style="margin-top:8px;font-weight:700">NOT rectified: ' + esc(d.notRect.why + (d.notRect.note ? ', ' + d.notRect.note : '')) + '<div class="muted sm" style="font-weight:400">' + esc(d.notRect.by + ', ' + WS.dateShort(String(d.notRect.at).slice(0, 10))) + '. On the report and the customer\'s portal; the office follows it up.</div>' +
            (locked ? '' : '<button type="button" class="btn alt sm" data-rnotx="' + key + '" style="margin-top:6px">Undo, it is being rectified</button>') + '</div>'
        : '<div class="inline" style="margin-top:8px;gap:8px;flex-wrap:wrap"><span class="pill bad">Not rectified yet</span>' + (locked ? '' : '<button type="button" class="btn alt sm" data-rfix="' + key + '">Rectified now, by me</button>' +
            '<button type="button" class="btn alt sm" data-rnot="' + key + '" style="font-weight:800">Not rectified</button>') + '</div>' +
          (locked || rnOpen !== key ? '' : '<div class="note" id="rnBox" style="margin-top:8px"><b>Why is it not being rectified?</b><div class="inline" style="gap:8px;flex-wrap:wrap;margin:8px 0">' +
            RN_WHY.map(function (w) { return '<button type="button" class="btn alt sm" data-rnwhy="' + esc(w) + '" style="min-height:44px">' + esc(w) + '</button>'; }).join('') + '</div>' +
            '<input class="in" id="rnNote" maxlength="150" placeholder="Anything to add (optional), like: customer will book it in next week"></div>')) +
      '</div>';
  }
  /* the defect a key points at: si|ii is the item (the first defect), si|ii|k the k+1th */
  function defAt(i, key) {
    var p = String(key).split('|'), it = i.sections[+p[0]].items[+p[1]], k = +(p[2] || 0);
    return { it: it, k: k, d: k ? (it.more || [])[k - 1] : it };
  }
  function eachDefect(it, fn) { if (it.state !== 'D') return; fn(it, 0); (it.more || []).forEach(function (d, k) { fn(d, k + 1); }); }
  WS.sheetDefects = function (it) { var o = []; eachDefect(it, function (d, k) { o.push({ d: d, k: k }); }); return o; };
  function notRectList(i) { var o = []; i.sections.forEach(function (s) { s.items.forEach(function (it) { eachDefect(it, function (d, k) { if (!(d.rectBy && d.rectAt) && d.notRect) o.push(it.name + (k ? ' (defect ' + (k + 1) + ')' : '') + ': ' + d.notRect.why + (d.notRect.note ? ', ' + d.notRect.note : '')); }); }); }); return o; }
  function openDefects(i) { var o = []; i.sections.forEach(function (s) { s.items.forEach(function (it) { eachDefect(it, function (d, k) { if (!(d.rectBy && d.rectAt) && !d.notRect) o.push(it.name + (k ? ' (defect ' + (k + 1) + ')' : '')); }); }); }); return o; }
  /* tyre and pad readings below the limit, named (Axle 1 NS 0.4mm) */
  function redReadings(i) {
    var out = [];
    (i.axles || []).forEach(function (a, ai) {
      ['ns', 'os'].forEach(function (sd) { (a[sd] || []).forEach(function (x) { if (WS.treadCls(x) === 'bad') out.push('Axle ' + (ai + 1) + ' ' + sd.toUpperCase() + ' tyre ' + x + 'mm'); }); });
      if (!i.padsNA) [['pns', 'NS'], ['pos', 'OS']].forEach(function (k) { if (WS.padCls(a[k[0]], WS.padUnit(a)) === 'bad') out.push('Axle ' + (ai + 1) + ' ' + k[1] + ' pad ' + a[k[0]] + WS.padUnit(a)); });
    });
    return out;
  }
  function allAxlesNA(i) { return !!(i.axles && i.axles.length && i.axles.every(function (a) { return a.na; })); }
  function treadItem(i) { var t = null; i.sections.forEach(function (s) { s.items.forEach(function (it) { if (!t && isTread(it)) t = it; }); }); return t; }
  /* everything stopping the lock, all at once: the gaps, then the signatures, then defects not fixed */
  function lockGaps(j) {
    var i = j.inspection, g = sheetGapList(i).slice();
    if (!i.sign.inspector.sig || !i.sign.declare.sig) g.push('Both signatures are needed.');
    var open = openDefects(i), vv = WS.vehicle(j.vehicleId) || {};
    if (open.length && !vv.vor) g.push('Not rectified: ' + open.join(', ') + '. Put who fixed it and when, or report the vehicle Off the road first (it cannot be declared roadworthy with a defect left).');
    return g;
  }
  var wuAgain = false;   // the sign off clicked again after the write ups: the red readings were already answered
  function lockSheet(j, asked, again) {
    var i = j.inspection;
    var gaps = lockGaps(j);
    if (gaps.length) return gaps.length === 1 ? gaps[0] : 'Still to do (' + gaps.length + '): ' + gaps.join(' ');
    var open = openDefects(i);
    // every axle N/A on a safety inspection: no tyre readings at all, so it needs a reason
    if (safetySheet(i) && allAxlesNA(i) && !i.axleNAReason) {
      var why0 = window.prompt('Every axle is ticked N/A, so there are no tyre readings on this inspection.\nWhy? (for example: tyres checked on a separate tyre report)');
      if (!why0 || !why0.trim()) return 'Not signed off: no tyre readings at all needs a reason.';
      i.axleNAReason = why0.trim(); WS.audit(j, me.name, 'No tyre readings (every axle N/A): ' + why0.trim());
    }
    var low = brakeLow(i);
    var typed = String(($('bWhy') ? $('bWhy').value : '') || whyDraft[j.id] || '').trim();
    if (low.length && !i.brake.lowReason && typed) { i.brake.lowReason = typed; i.brake.lowBy = me.name; i.brake.lowAt = WS.nowStamp(); WS.audit(j, me.name, 'Brakes below the minimum (' + low.join(', ') + ') signed off: ' + typed); }
    if (low.length && !i.brake.lowReason) {
      var why = window.prompt('Brakes below the legal minimum: ' + low.join(', ') + '.\nWhy is it being signed off? (for example: retested on the rollers, printout attached)');
      if (!why || !why.trim()) return 'Not signed off: brakes below the minimum need a reason.';
      i.brake.lowReason = why.trim(); i.brake.lowBy = me.name; i.brake.lowAt = WS.nowStamp();
      WS.audit(j, me.name, 'Brakes below the minimum (' + low.join(', ') + ') signed off: ' + why.trim());
    }
    // readings below the legal limit, and booked defects not ticked, are asked about before it is signed roadworthy
    var reds = redReadings(i), ti = treadItem(i);
    if (reds.length && !again && !confirm((ti && ti.state === 'N/A' && reds.some(function (r) { return /tyre/.test(r); }) ? 'Tread depth is marked N/A, but a tyre reads below 1mm.\n' : '') +
      'Below the limit (red on the sheet):\n' + reds.map(function (r) { return '- ' + r; }).join('\n') + '\n\nSign it off anyway?')) return 'Not signed off: check the red readings first.';
    var nwA = !asked && lockSendsQc(j) ? needWriteUp(j) : [];
    if (nwA.length) return { ask: nwA };   // a booked defect is never ticked without what was done
    var openD = (j.tasks || []).filter(function (t) { return t.bd && !t.sd && !t.done; });
    if (openD.length && !confirm(openD.length + ' booked defect' + (openD.length > 1 ? 's are' : ' is') + ' not ticked:\n' + openD.map(function (t) { return '- ' + t.text; }).join('\n') + '\n\nAll fixed? They get ticked when it locks.')) return 'Not signed off: tick the defects you have fixed first.';
    var nrl = notRectList(i);
    if (nrl.length) {
      if (!asked && !again && !confirm('Signing off with ' + nrl.length + ' defect' + (nrl.length > 1 ? 's' : '') + ' NOT rectified:\n' + nrl.map(function (x) { return '- ' + x; }).join('\n') + '\n\nThe report and the customer\'s portal say so, and the office follows it up. Carry on?')) return 'Not signed off.';
      i.notRectified = { defects: nrl, by: me.name, at: WS.nowStamp() };
      WS.audit(j, me.name, 'Signed off with defects NOT rectified: ' + nrl.join('; '));
      var vr = WS.vehicle(j.vehicleId) || {};
      WS.state.followUps = WS.state.followUps || [];
      WS.state.followUps.push({ id: WS.uid('fu'), text: (vr.reg || j.no) + ': not rectified on ' + j.no + ': ' + nrl.join('; ') + '. Tell the customer, or book it in.', due: WS.day(0), at: WS.nowStamp(), by: me.name, jobId: j.id, vehicleId: j.vehicleId });
    } else delete i.notRectified;
    // a defect left open on a vehicle reported off the road: signed and locked as NOT roadworthy, never declared roadworthy
    if (open.length) {
      if (!asked && !confirm('NOT roadworthy: ' + open.join(', ') + ' not rectified and the vehicle is off the road.\nThe sheet locks as NOT roadworthy. Carry on?')) return 'Not signed off.';
      i.notRoadworthy = { defects: open, by: me.name, at: WS.nowStamp() };
      WS.audit(j, me.name, 'Signed off as NOT roadworthy: defects outstanding (' + open.join(', ') + '), vehicle off the road');
    } else delete i.notRoadworthy;
    i.lockedAt = WS.nowStamp(); delete i.tickUndo;   // signed: a tick all can no longer be undone, also after a send back
    j.defects = [];
    ((j.motSteps || []).map(function (x) { return x.inspection; }).concat([i])).forEach(function (sh) {   // an MOT job: every step's defects
      (sh.sections || []).forEach(function (s) {
        s.items.forEach(function (it) {
          eachDefect(it, function (d) { j.defects.push({ item: it.name, note: d.note, rectBy: d.rectBy, rectAt: d.rectAt, photo: d.photo, photos: d.photos || [], videos: d.videos || [] }); });
        });
      });
    });
    var v = WS.vehicle(j.vehicleId);
    if (v && (i.kind || 'pmi') !== 'pmi') { if (i.header.odometer) v.odometer = +i.header.odometer; if (i.brake && !i.brake.na) v.brakeTest = i.header.date; v = null; }
    if (v && validDate(i.header.date)) {   // never a NaN date on the vehicle
      v.lastPmi = i.header.date;
      var nx = WS.parse(i.header.date);
      nx.setDate(nx.getDate() + (+v.pmiWeeks || 6) * 7);
      if (!isNaN(nx.getTime())) v.nextPmi = WS.iso(nx);
      if (i.header.odometer) v.odometer = +i.header.odometer;
      if (!(i.brake && i.brake.na)) v.brakeTest = i.header.date;   // no brake test on this one: the date is not moved on
    }
    WS.audit(j, me.name, 'Inspection signed off and locked');
    if (WS.isMotJob && WS.isMotJob(j) && WS.motStepOf(j) < 3) {   // an MOT step done: the next step opens, the job carries on
      var mn = WS.motStepOf(j), nx = WS.MOT_STEPS[mn];
      j.motSteps = (j.motSteps || []).filter(function (x) { return x.step !== mn; }).concat([{ step: mn, inspection: i }]);
      j.motStep = mn + 1;
      delete j.inspection;
      WS.audit(j, me.name, 'MOT step ' + mn + ' done (' + WS.MOT_STEPS[mn - 1].name + '). Step ' + (mn + 1) + ' open: ' + nx.name);
      WS.save();
      WS.toast('Step ' + mn + ' done. Step ' + (mn + 1) + ' is open: ' + nx.name + '.', 'ok');
      return '';
    }
    (j.tasks || []).forEach(function (t) { if (!(t.bd && !String(t.fix || '').trim())) t.done = true; });   // a booked defect with no write up is never ticked here
    (j.clockOns || []).forEach(function (c) { if (c.fitterId === me.id && !c.end) c.end = clockStamp(); });
    if (WS.sbDone) WS.sbDone(j, me.name);   // a send back answered (sendback.js)
    j.status = 'qc';
    WS.audit(j, me.name, 'Job marked done, sent to QC');
    WS.save();
    WS.toast(i.notRoadworthy ? 'Sheet locked as NOT roadworthy (off the road, defects outstanding). It is with the office.'
      : 'Sheet signed and locked. ' + ((WS.vehicle(j.vehicleId) || {}).reg || 'The job') + ' is done and with the office for QC.', i.notRoadworthy ? 'bad' : 'ok');
    return '';
  }

  /* a signature as a small picture (22 Dec, white screens: 225 full size signatures were 8MB of the records): the ink only,
     at most 300 x 75 on white, so it looks the same on the report and its print and is a few KB */
  function sigData(cv) {
    try {
      var w = cv.width, h = cv.height, d = cv.getContext('2d').getImageData(0, 0, w, h).data, x0 = w, y0 = h, x1 = -1, y1 = -1;
      for (var y = 0; y < h; y++) for (var x = 0; x < w; x++) if (d[(y * w + x) * 4 + 3] > 16) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
      if (x1 < 0) return cv.toDataURL('image/png');
      var pad = 6; x0 = Math.max(0, x0 - pad); y0 = Math.max(0, y0 - pad); x1 = Math.min(w - 1, x1 + pad); y1 = Math.min(h - 1, y1 + pad);
      var cw = x1 - x0 + 1, ch = y1 - y0 + 1, k = Math.min(1, 300 / cw, 75 / ch), out = document.createElement('canvas');
      out.width = Math.max(1, Math.round(cw * k)); out.height = Math.max(1, Math.round(ch * k));
      var o = out.getContext('2d'); o.fillStyle = '#fff'; o.fillRect(0, 0, out.width, out.height);
      o.drawImage(cv, x0, y0, cw, ch, 0, 0, out.width, out.height);
      return out.toDataURL('image/jpeg', 0.7);
    } catch (e) { return cv.toDataURL('image/png'); }
  }
  WS.sigData = sigData;
  /* a saved signature from before (full size): the small one is used on new sign offs, the saved one itself is left alone */
  var sigSmall = {};
  function sigUse(s) {
    if (!s || typeof s !== 'string' || s.length < 12000) return s;
    if (sigSmall[s]) return sigSmall[s];
    if (sigSmall[s] !== 0) {
      sigSmall[s] = 0;
      var im = new Image();
      im.onload = function () { try { var c = document.createElement('canvas'); c.width = im.naturalWidth; c.height = im.naturalHeight; c.getContext('2d').drawImage(im, 0, 0); var u = sigData(c); sigSmall[s] = u.length < s.length ? u : s; } catch (e) { sigSmall[s] = s; } };
      im.src = s;
    }
    return s;
  }
  WS.sigUse = sigUse;
  function initPad(cv) {
    var rect = cv.getBoundingClientRect();
    cv.width = Math.max(300, Math.floor(rect.width));
    cv.height = 150;
    var c = cv.getContext('2d');
    c.lineWidth = 2.2;
    c.lineCap = 'round';
    c.lineJoin = 'round';
    c.strokeStyle = '#1B2433';   // ink on paper, in both themes
    var drawing = false, last = null;
    function pos(e) {
      var r = cv.getBoundingClientRect();
      var t = e.touches ? e.touches[0] : e;
      return { x: (t.clientX - r.left) * (cv.width / r.width), y: (t.clientY - r.top) * (cv.height / r.height) };
    }
    var moved = false, down = null;
    function start(e) {
      e.preventDefault();
      drawing = true;
      moved = false;
      last = pos(e);
      down = last; cv.__len = cv.__len || 0;
      var ph = cv.parentNode.querySelector('.ph');
      if (ph) ph.style.display = 'none';
    }
    function move(e) {
      if (!drawing) return;
      e.preventDefault();
      var p = pos(e);
      if (Math.abs(p.x - down.x) + Math.abs(p.y - down.y) > 4) moved = true;
      cv.__len = (cv.__len || 0) + Math.abs(p.x - last.x) + Math.abs(p.y - last.y);
      if (cv.__len > 80) cv.dataset.drawn = '1';   // a real signature, not a dot or a tap
      c.beginPath();
      c.moveTo(last.x, last.y);
      c.lineTo(p.x, p.y);
      c.stroke();
      last = p;
    }
    /* a tap with no stroke signs with the name typed above, in a handwriting style */
    function end() {
      if (drawing && !moved) {
        var nm = document.querySelector('[data-signame="' + cv.dataset.sig + '"]');
        var name = nm ? nm.value.trim() : '';
        c.clearRect(0, 0, cv.width, cv.height);
        if (name) {
          c.save();
          c.fillStyle = c.strokeStyle;
          var fs = 46;
          c.font = 'italic 600 ' + fs + 'px "Snell Roundhand","Segoe Script","Brush Script MT","Apple Chancery",cursive';
          while (c.measureText(name).width > cv.width - 40 && fs > 18) { fs -= 2; c.font = 'italic 600 ' + fs + 'px "Snell Roundhand","Segoe Script","Brush Script MT","Apple Chancery",cursive'; }
          c.fillText(name, 24, cv.height / 2 + fs / 3);
          c.restore();
        } else {
          c.beginPath(); c.arc(down.x, down.y, 2.2, 0, Math.PI * 2); c.fill();
          WS.toast('Put your name in above, then tap again to sign with it.', '');
        }
      }
      drawing = false;
    }
    cv.addEventListener('mousedown', start);
    cv.addEventListener('mousemove', move);
    window.addEventListener('mouseup', end);
    cv.addEventListener('touchstart', start, { passive: false });
    cv.addEventListener('touchmove', move, { passive: false });
    cv.addEventListener('touchend', end);
  }

  /* ---------------- photos ---------------- */
  function readPhoto(file, cb) {
    if (!file) return;
    var fr = new FileReader();
    fr.onload = function () {
      var img = new Image();
      img.onload = function () {
        var max = 720, w = img.width, h = img.height;
        if (w > max || h > max) { var s = max / Math.max(w, h); w = Math.round(w * s); h = Math.round(h * s); }
        var cv = document.createElement('canvas');
        cv.width = w; cv.height = h;
        cv.getContext('2d').drawImage(img, 0, 0, w, h);
        cb(cv.toDataURL('image/jpeg', 0.62));
      };
      img.onerror = function () { WS.toast('That image would not open.', 'bad'); };
      img.src = fr.result;
    };
    fr.readAsDataURL(file);
  }

  /* ---------------- bottom sheet modal ---------------- */
  function sheet(title, body, okLabel, onOk) {
    var mask = WS.el('div', 'mask');
    mask.innerHTML = '<div class="modal"><div class="mh"><h2>' + esc(title) + '</h2><button class="x">&times;</button></div>' +
      '<div class="mb">' + body + '</div>' +
      '<div class="mf"><button class="btn alt" data-close>' + (okLabel ? 'Cancel' : 'Close') + '</button>' +
      (okLabel ? '<button class="btn" id="shOk">' + esc(okLabel) + '</button>' : '') + '</div></div>';
    document.body.appendChild(mask);
    document.body.style.overflow = 'hidden';
    var close = function () { mask.remove(); document.body.style.overflow = ''; };
    mask.querySelector('.x').onclick = close;
    mask.querySelector('[data-close]').onclick = close;
    // a tap outside a form never throws away what was typed in it (only Cancel or the cross does)
    mask.onclick = function (e) { if (e.target === mask && !okLabel) close(); };
    var ok = mask.querySelector('#shOk'), busy = false, closed = false;
    if (ok) ok.onclick = function () {
      if (busy || closed) return;   // a double tap sends it once
      busy = true;
      var r;
      try { r = onOk(); } finally { busy = false; }
      if (r !== false) { closed = true; close(); }
    };
  }

  /* ---------------- running timers ---------------- */
  var nudgeChk = 0;
  function tick() {
    try { syncLine(); } catch (x) { }
    // the 45 minute nudge appears by itself (checked every 30 seconds, only on My day and never while typing)
    try { if (view === 'jobs' && me && Date.now() - nudgeChk > 30000 && !typing() && !document.querySelector('.sheet, .mask')) { nudgeChk = Date.now(); if (!!statusNudge(openJob()) !== !!$('fStNudge')) render(); } } catch (x) { }
    document.querySelectorAll('[data-start]').forEach(function (el) {
      el.textContent = WS.hms(Date.now() - new Date(el.dataset.start).getTime());
    });
    /* a job's clock is all the time on it so far (every clock on, plus the one running), so the
       clock, the bar and "over by" always agree, here and on the office screens */
    document.querySelectorAll('[data-tdef]').forEach(function (el) { var jj = WS.job(jobId); if (jj && WS.taskHours) el.textContent = WS.hhmm(WS.taskHours(jj, el.dataset.tdef)); });
    document.querySelectorAll('[data-tjob]').forEach(function (el) {
      var j = WS.job(el.dataset.tjob);
      if (j) el.textContent = WS.hms(WS.hoursOn(j) * 3600000);
    });
  }
})();
