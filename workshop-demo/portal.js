/* Customer portal. What the operator logs into: their vehicles, what is in the
   workshop, the extra work waiting on their OK, their inspection sheets and bills.
   Most workshop systems have nothing like this, or a read only one. */
(function () {
  var $ = WS.$, esc = WS.esc;
  var me = null, tab = 'fleet', pick = null, pinBuf = '', demoFor = '';
  function newLV(vid, fleet) { return { vid: vid, fleet: fleet, cal: { tab: 'sched', view: vid ? 'year' : 'month', year: 0, month: '', day: '', filter: 'all' } }; }
  var LV = newLV('', false);
  var OV = { pick: 'shop' };   // the overview's tile: set here, before the first draw (a saved sign in draws straight away, 29 Dec)   // a vehicle's page (Schedule, Documents and timeline, Vehicle details) or the fleet calendar, mirrors the live portal

  WS.initTheme();
  (function () {
    WS.load();
    WS.applyBrand();
    WS.banner();
    $('app').hidden = false;
    var hash = location.hash.replace('#', '');
    try { me = WS.operator(localStorage.getItem('wsDemo:op')) || null; } catch (e) { }
    // opened from the office's Customer portal window: already signed in as that customer
    var dm = /[?&]demo=([a-z0-9]+)/i.exec(location.search);
    if (dm && WS.inDock && WS.operator(dm[1])) { demoFor = dm[1]; me = null; try { localStorage.removeItem('wsDemo:op'); } catch (e) { } }
    var as = /[?&]as=([a-z0-9]+)/i.exec(location.search);
    if (as && WS.inDock && WS.operator(as[1])) { me = WS.operator(as[1]); try { localStorage.setItem('wsDemo:op', me.id); } catch (e) { } }
    if (hash && WS.operator(hash)) pick = hash;
    WS.watch();
    WS.onChange(function () {
      // live updates from the workshop, but never under someone who is typing into a form
      var a = document.activeElement;
      if (a && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName) && a.closest('#pview')) return;
      render();
    });
    render();
  })();

  function render() {
    var v = $('pview');
    if (!me) { v.innerHTML = loginHtml(); wireLogin(); return; }
    v.innerHTML = shellHtml();
    wireShell();
    window.scrollTo(0, 0);
  }

  function signOut() {
    me = null; pick = null; pinBuf = ''; tab = 'fleet'; LV = newLV('', false);
    try { localStorage.removeItem('wsDemo:op'); } catch (e) { }
    render();
  }

  /* ---------------- sign in ---------------- */
  var fLink = false;
  function loginHtml() {
    var st = WS.state.settings;
    /* a customer's own link, portal.html?f=<username>, goes straight to their PIN (mirrors the live portal, 11 Dec) */
    if (!pick && !fLink) {
      fLink = true;
      var f = ''; try { f = (new URLSearchParams(location.search).get('f') || '').trim().toLowerCase(); } catch (e) { }
      var fo = f && WS.state.operators.filter(function (x) { return portalUser(x) === f; })[0];
      if (fo) { pick = fo.id; pinBuf = ''; }
    }
    if (!pick) {
      return '<div style="padding:30px 2px 14px;text-align:center">' +
        WS.logoHtml('applogo') +
        '<h1 style="margin-bottom:5px">' + esc(WS.logoShowsName() ? 'Customer portal' : st.name) + '</h1>' +
        '<div class="muted sm" style="margin-bottom:22px">' + (WS.logoShowsName() ? '' : 'Customer portal. ') + 'Your fleet, your bookings and your paperwork, 24 hours a day.</div></div>' +
        '<form class="card pu-card" id="puForm" autocomplete="off" novalidate><h2 style="margin-bottom:12px">Sign in to your account</h2>' +
        '<label class="f"><span class="lb">Username</span><input class="in mono" id="puUser" placeholder="your company username" autocapitalize="none" spellcheck="false" value="' + (demoFor ? esc(portalUser(WS.operator(demoFor))) : '') + '"></label>' +
        '<div class="lockerr" id="puErr"></div>' +
        '<button class="btn block lg" id="puGo" type="submit">Continue</button></form>' +
        '<div class="muted sm" style="margin:20px 0 10px;text-align:center">Demo customers. Tap one to sign in as them.</div>' +
        '<div class="grid g2">' + WS.state.operators.map(function (o) {
          var waiting = WS.state.approvals.filter(function (a) { return a.operatorId === o.id && a.status === 'Sent'; }).length;
          return '<div class="fjob' + (o.id === demoFor ? ' sel' : '') + '" data-pick="' + o.id + '"><div class="r1">' +
            '<span class="rg" style="font-size:16px">' + esc(o.name) + '</span>' +
            (waiting ? '<span class="pill warn right">' + waiting + ' to approve</span>' : '') + '</div>' +
            '<div class="mk"><span class="mono">' + esc(portalUser(o)) + '</span> · PIN ' + esc(o.portalPin) + ' · ' + WS.vehiclesOf(o.id).length + ' vehicles</div></div>';
        }).join('') + '</div>';
    }
    var o = WS.operator(pick);
    return '<div style="max-width:380px;margin:0 auto;padding:26px 2px 6px;text-align:center">' +
      '<h1 style="margin-bottom:4px">' + esc(o.name) + '</h1>' +
      '<div class="muted sm">Signed in as <b class="mono">' + esc(portalUser(o)) + '</b>. ' + (pinBuf.length === 4 && o.id === demoFor ? 'PIN filled in for the demo, tap Sign in' : 'Enter your 4 digit PIN') + '</div>' +
      '<div class="pindots">' + [0, 1, 2, 3].map(function (i) { return '<i class="' + (pinBuf.length > i ? 'on' : '') + '"></i>'; }).join('') + '</div>' +
      '<div class="lockerr" id="pErr"></div>' +
      (pinBuf.length === 4 ? '<button class="btn block lg" id="pSignIn" style="margin:2px 0 14px">Sign in</button>' : '') +
      '<div class="pinpad">' +
      [1, 2, 3, 4, 5, 6, 7, 8, 9].map(function (n) { return '<button data-k="' + n + '">' + n + '</button>'; }).join('') +
      '<button data-k="back">←</button><button data-k="0">0</button><button data-k="clear">✕</button></div>' +
      '<button class="btn alt block" id="pBack" style="margin-top:16px">Not us</button>' +
      '<div class="hint" style="margin-top:12px">Demo PIN is ' + esc(o.portalPin) + '</div></div>';
  }

  /* each customer signs in with their own username: the first word of the company name */
  function portalUser(o) { return o.portalUser || String(o.name || '').split(/\s+/)[0].toLowerCase().replace(/[^a-z0-9]/g, ''); }
  function wireLogin() {
    var f = $('puForm');
    if (f) f.onsubmit = function (e) {
      e.preventDefault();
      var u = $('puUser').value.trim().toLowerCase();
      var o = WS.state.operators.filter(function (x) { return portalUser(x) === u; })[0];
      if (!u) { $('puErr').textContent = 'Put in your username.'; return; }
      if (!o) { $('puErr').textContent = 'We do not have an account called ' + u + '. Try thameside, or tap a demo customer below.'; return; }
      pick = o.id; pinBuf = o.id === demoFor ? o.portalPin : ''; render();
    };
    var si = $('pSignIn');
    if (si) si.onclick = function () {
      var o = WS.operator(pick);
      if (o && o.portalPin === pinBuf) { me = o; try { localStorage.setItem('wsDemo:op', o.id); } catch (e) { } pick = null; pinBuf = ''; tab = 'fleet'; render(); }
    };
    document.querySelectorAll('[data-pick]').forEach(function (b) {
      b.onclick = function () { pick = b.dataset.pick; pinBuf = pick === demoFor ? WS.operator(pick).portalPin : ''; render(); };
    });
    if ($('pBack')) $('pBack').onclick = function () { pick = null; pinBuf = ''; location.hash = ''; render(); };
    document.querySelectorAll('.pinpad button').forEach(function (b) {
      b.onclick = function () {
        var k = b.dataset.k;
        if (k === 'back') pinBuf = pinBuf.slice(0, -1);
        else if (k === 'clear') pinBuf = '';
        else if (pinBuf.length < 4) pinBuf += k;
        if (pinBuf.length === 4) {
          var o = WS.operator(pick);
          if (o.portalPin === pinBuf) {
            me = o;
            try { localStorage.setItem('wsDemo:op', o.id); } catch (e) { }
            pick = null; pinBuf = '';
            render();
            return;
          }
          pinBuf = '';
          render();
          if ($('pErr')) $('pErr').textContent = 'That PIN is not right.';
          return;
        }
        render();
      };
    });
  }

  /* ---------------- the portal ---------------- */
  function myVehicles() { return WS.vehiclesOf(me.id); }
  function myJobs() {
    return WS.state.jobs.filter(function (j) { return j.operatorId === me.id; })
      .sort(function (a, b) { return b.date.localeCompare(a.date); });
  }
  function myApprovals() {
    return WS.state.approvals.filter(function (a) { return a.operatorId === me.id; })
      .sort(function (a, b) { return String(b.raisedAt).localeCompare(String(a.raisedAt)); });
  }
  function myInvoices() {
    return WS.state.invoices.filter(function (i) { return i.operatorId === me.id; })
      .sort(function (a, b) { return b.date.localeCompare(a.date); });
  }

  function shellHtml() {
    var st = WS.state.settings;
    var waiting = myApprovals().filter(function (a) { return a.status === 'Sent'; });
    var inShop = myJobs().filter(function (j) { return WS.OPEN_STATUSES.indexOf(j.status) >= 0; });
    var due = myVehicles().filter(function (v) {
      return WS.DUE_KINDS.some(function (k) { var d = WS.dueState(v[k.key]); return d && d.days <= 14; });
    });
    var unpaid = myInvoices().filter(function (i) { return !i.paid; });

    return '<div class="phero">' +
      '<div class="ph-brand">' + WS.logoHtml('phlogo') + '<div class="muted sm">Customer portal</div></div>' +
      '<div class="ph-acct"><div class="ph-av">' + esc(String(me.name).charAt(0)) + '</div><div><div style="font-weight:800;font-size:17px">' + esc(me.name) + '</div>' +
      '<div class="muted sm">' + esc(me.contact) + ' · <span class="mono">' + esc(portalUser(me)) + '</span></div></div></div>' +
      '<div class="sp"><button class="btn alt sm" id="pOut">Sign out</button></div></div>' +

      (waiting.length ? '<div class="flagbox" style="margin-bottom:16px"><b>' + waiting.length +
        ' job' + (waiting.length > 1 ? 's are' : ' is') + ' waiting on your OK.</b> ' +
        'Nothing is being done to the vehicle until you answer.</div>' : '') +

      '<div class="grid g4" style="margin-bottom:16px">' +
      statBox('Waiting on you', waiting.length, waiting.length ? 'approve or decline' : 'nothing to do', waiting.length ? 'warn' : 'ok') +
      statBox('Jobs open with us', inShop.length, 'across your ' + myVehicles().length + ' vehicles') +
      statBox('Due in 14 days', due.length, 'PMI, test or LOLER', due.length ? 'warn' : 'ok') +
      statBox('Unpaid bills', WS.money0(unpaid.reduce(function (s, i) { return s + i.total; }, 0)), unpaid.length + ' invoices') +
      '</div>' +

      '<div class="ptab">' +
      [['fleet', 'My fleet', myVehicles().length], ['home', 'Approvals', waiting.length], ['shop', 'In the workshop', inShop.length],
       ['book', 'Book vehicles in', dueSoon().length || ''], ['repair', 'Report a repair', ''], ['docs', 'Inspection reports', ''],
       ['bills', 'Invoices', myInvoices().length]].map(function (t) {
        return '<button data-pt="' + t[0] + '"' + (tab === t[0] ? ' class="on"' : '') + '>' + t[1] +
          (t[2] !== '' ? '<span class="n">' + t[2] + '</span>' : '') + '</button>';
      }).join('') + '</div>' +

      (tab === 'fleet' || tab === 'veh' ? fleetHtml()
        : tab === 'home' ? approvalsHtml()
        : tab === 'shop' ? shopHtml()
        : tab === 'veh' ? vehHtml()
        : tab === 'book' ? bookHtml()
        : tab === 'repair' ? repairHtml()
        : tab === 'docs' ? docsHtml()
        : billsHtml());
  }

  /* ---------------- My fleet: the account home ---------------- */
  function fleetHtml() {
    if (LV.vid && !myVehicles().some(function (v) { return v.id === LV.vid; })) LV.vid = '';
    if (LV.vid || LV.fleet) return calPageHtml();
    var open = myJobs().filter(function (j) { return WS.OPEN_STATUSES.indexOf(j.status) >= 0; })
      .sort(function (a, b) { return a.date.localeCompare(b.date); });
    var vs = myVehicles().slice().sort(function (a, b) { return a.reg.localeCompare(b.reg); });
    var chip = function (v, k) {
      var d = v[k.key];
      if (!d) return '';
      var n = WS.daysBetween(WS.day(0), d), cls = n < 0 ? 'bad' : n <= 14 ? 'warn' : '';
      return '<span class="pill ' + cls + '" data-due="' + k.key + '" data-cls="' + cls + '">' + esc(WS.DUE_SHORT[k.key]) + ' ' +
        esc(WS.parse(d).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })) + (n < 0 ? ', overdue' : '') + '</span>';
    };
    return '<div class="pacts">' +
      '<button type="button" class="pact" data-pt="book"><b>Book vehicles in</b><span>See what is due and pick a day with room</span></button>' +
      '<button type="button" class="pact" data-pt="repair"><b>Report a repair</b><span>Tell us what is wrong and get an estimate</span></button></div>' +
      ovHtml() +   // the overview (29 Dec): in the workshop, booked in, overdue, jobs done, in place of the one In the workshop now list
      '<div class="card"><div class="ch"><h2>Your fleet</h2><div class="sp"><span class="muted sm">' + vs.length + ' vehicles</span></div></div>' +
      (vs.length ? '<button type="button" class="btn" id="plfleet" style="margin-bottom:12px">Calendar for all vehicles</button>' +
        '<input class="plq" id="plq" type="search" placeholder="Search by registration" aria-label="Search by registration" autocomplete="off" autocapitalize="characters" spellcheck="false">' +
        '<div class="muted" id="plqn" hidden></div>' +
        '<div class="muted sm" style="margin-bottom:8px">Tap a vehicle to see its schedule, its documents and its details.</div>' : '') +
      '<div class="pfleet">' + vs.map(function (v) {
        return '<div class="pfv" data-pfv="' + v.id + '" data-rk="' + esc(String(v.reg || '').replace(/\s+/g, '').toUpperCase()) + '" role="button" tabindex="0" style="cursor:pointer"><div class="pfv-h"><span class="rg">' + esc(v.reg) + '</span>' + (v.vor ? '<span class="pill bad">off the road</span>' : '') +
          '<span style="margin-left:auto;font-size:13px;font-weight:700;color:var(--brand)">Open ›</span>' +
          (v.needsCheck ? '<span class="pill">being checked</span>' : '') + '</div>' +
          '<div class="muted sm">' + esc((v.make + ' ' + v.model).trim() || 'Details to follow') + (v.type ? ' · ' + esc(v.type) : '') + '</div>' +
          '<div class="pfv-d">' + WS.DUE_KINDS.map(function (k) { return chip(v, k); }).join('') + '</div></div>';
      }).join('') + '</div></div>';
  }

  /* ---------------- a vehicle's own calendar, or the whole fleet (portal-cal.js, shared with the live portal) ---------------- */
  function calPageHtml() {
    var v = LV.vid ? WS.vehicle(LV.vid) : null;
    var head = v ? '<div class="plv-h"><span class="reg">' + esc(v.reg) + '</span><b>' + esc((v.make + ' ' + v.model).trim()) + '</b>' + (v.vor ? '<span class="pill bad">off the road</span>' : '') + '</div>' +
        (v.noPmi ? '<div class="muted sm">No regular safety inspections are set for this one.</div>' : '<div class="muted sm">Safety inspection every ' + (+v.pmiWeeks || 6) + ' weeks.</div>')
      : '<div class="muted sm">Every vehicle on your account. Tap a day to see what is due, or a vehicle in the list to open its own calendar.</div>';
    return '<div class="card"><div class="ch"><h2>' + (v ? 'Your vehicle' : 'Fleet calendar') + '</h2><div class="sp"><button type="button" class="btn alt sm" id="plback">' + (v && LV.fleet ? 'Fleet calendar' : 'Back to my fleet') + '</button></div></div>' +
      head + '<div id="pcbox" style="margin-top:8px">' + lvCalHtml() + '</div></div>';
  }
  function lvCalHtml() {
    if (!window.PortalCal) return empty('The calendar could not load.');
    var vs = LV.vid ? [WS.vehicle(LV.vid)] : myVehicles();
    return PortalCal.page(LV.cal, { today: WS.day(0), fleet: !LV.vid, phone: (WS.state.settings || {}).phone || '', compFrom: (WS.state.settings || {}).compFrom || '', vehicles: vs, jobs: myJobs(), sheets: mySheets(), docs: [], history: [] });
  }
  function lvDrawCal() { var b = $('pcbox'); if (!b) return; b.innerHTML = lvCalHtml(); lvWireCal(); }
  function lvWireCal() {
    if (!window.PortalCal) return;
    PortalCal.wire($('pcbox'), LV.cal, { redraw: lvDrawCal, sheet: function (j, k) { sheetView(j, k); },
      veh: function (id) { var keep = LV.vid ? LV.fleetCal : LV.cal; LV = newLV(id, true); LV.fleetCal = keep; render(); },
      docs: function (id, month) {
        if (LV.vid) { LV.cal.tab = 'docs'; LV.cal.back = month; LV.cal.backSelf = true; LV.cal.filter = 'all'; render(); window.scrollTo(0, 0); return; }
        var keep = LV.cal; LV = newLV(id, true); LV.fleetCal = keep; LV.cal.tab = 'docs'; LV.cal.back = month; render(); window.scrollTo(0, 0);
      },
      back: function () {
        if (!LV.vid || LV.cal.backSelf || !LV.fleetCal || !LV.fleet) return false;
        LV = { vid: '', fleet: true, cal: LV.fleetCal }; LV.cal.day = ''; render(); window.scrollTo(0, 0); return true;
      },
      book: function (list) {
        bk.sel = {}; bk.date = ''; bk.done = null;
        list.forEach(function (x) { var v = WS.vehicle(x.vid); if (!v) return; var d = dueOf(v, 60)[0]; bk.sel[v.id] = d ? WS.DUE_JOB[d.key] : 'Service'; });
        tab = 'book'; render(); window.scrollTo(0, 0);
      } });
  }
  function ovData() {
    var from = WS.iso ? WS.iso(new Date(WS.parse(WS.day(0)).getTime() - 120 * 864e5)) : '';   // jobs as far back as the live portal keeps them
    return { today: WS.day(0), compFrom: (WS.state.settings || {}).compFrom || '', vehicles: myVehicles().filter(function (v) { return !v.sold; }),
      jobs: myJobs().filter(function (j) { return WS.OPEN_STATUSES.indexOf(j.status) >= 0 || !from || j.date >= from; }),
      statusOf: function (j) { return [WS.statusLabel(j.status), WS.statusCls(j.status)]; }, typeOf: function (j) { return j.type; } };
  }
  function ovHtml() { return window.PortalOverview ? PortalOverview.html(OV, ovData()) : ''; }
  function ovWire() {
    if (!window.PortalOverview) return;
    PortalOverview.wire($('pOverview'), OV, { redraw: function () { var b = $('pOverview'); if (!b) return; b.outerHTML = ovHtml(); ovWire(); },
      book: function (list) {
        bk.sel = {}; bk.date = ''; bk.done = null;
        list.forEach(function (x) { var v = WS.vehicle(x.vid); if (!v) return; var d = dueOf(v, 60)[0]; bk.sel[v.id] = d ? WS.DUE_JOB[d.key] : 'Service'; });
        tab = 'book'; render(); window.scrollTo(0, 0);
      } });
  }
  function wireLorries() {
    ovWire();
    document.querySelectorAll('[data-pfv]').forEach(function (r) {
      var go = function () { LV = newLV(r.dataset.pfv, false); render(); };
      r.onclick = go; r.onkeydown = function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go(); } };
    });
    if ($('plfleet')) $('plfleet').onclick = function () { LV = newLV('', true); render(); };
    if ($('plback')) $('plback').onclick = function () {
      var keep = LV.vid && LV.fleet ? LV.fleetCal : null;
      LV = newLV('', !!(LV.vid && LV.fleet));
      if (keep) { LV.cal = keep; LV.cal.day = ''; }   // back to the fleet calendar on the month it was on
      render();
    };
    if ($('pcbox')) lvWireCal();
    var q = $('plq');
    if (q) {
      var filter = function () {
        var k = q.value.replace(/\s+/g, '').toUpperCase(), shown = [];
        document.querySelectorAll('[data-pfv][data-rk]').forEach(function (b) { var on = !k || b.dataset.rk.indexOf(k) >= 0; b.style.display = on ? '' : 'none'; if (on) shown.push(b); });
        $('plqn').hidden = !k || shown.length > 0; $('plqn').textContent = k ? 'No vehicle on your account with ' + q.value.trim().toUpperCase() + ' in the registration.' : '';
        return shown;
      };
      q.oninput = filter;
      q.onkeydown = function (e) { if (e.key === 'Enter') { var sh = filter(); if (sh.length === 1) sh[0].click(); } };
    }
  }

  /* ---------------- Book vehicles in ---------------- */
  var bk = { sel: {}, date: '', time: '08:00', done: null, rep: {} };
  var BK_TYPES = [['PMI', 'PMI'], ['MOT prep', 'MOT (annual test)'], ['LOLER', 'LOLER'], ['Service', 'Service'], ['Repair', 'Repair or defect'], ['Tyres', 'Tyres']];
  function dueOf(v, days) {
    var T = WS.day(0), lim = WS.isoAdd(T, days);
    return WS.DUE_KINDS.filter(function (k) { return v[k.key] && v[k.key] <= lim; })
      .map(function (k) { return { key: k.key, kind: WS.DUE_SHORT[k.key], date: v[k.key], u: WS.urgency(v[k.key]) }; })
      .sort(function (a, b) { return a.date.localeCompare(b.date); });
  }
  function dueSoon() { return myVehicles().filter(function (v) { return dueOf(v, 30).length; }); }
  function need() {
    var ids = Object.keys(bk.sel);
    return ids.reduce(function (s2, id) { return s2 + WS.stdTime(bk.sel[id]); }, 0);
  }
  /* the portal may fill only part of a day (default half; the office sets it): the rest is kept for the office */
  function portalDay(d) {
    var c = WS.dayCapacity(d), st = WS.state.settings || {}, p = st.portalCapPct === undefined || st.portalCapPct === '' || isNaN(+st.portalCapPct) ? 50 : Math.max(0, Math.min(100, +st.portalCapPct));
    var cap = c.cap * p / 100;
    return { closed: c.closed, cap: cap, used: c.used, free: Math.max(0, Math.round((cap - c.used) * 100) / 100) };
  }
  /* the next five weeks, Monday first: closed, past and full days greyed from the fitters' free hours */
  function dayCells(sel, hrs, attr) {
    var T = WS.day(0), g0 = WS.weekStartOf(T), cells = '', lastMonth = '';
    ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].forEach(function (d) { cells += '<div class="dw">' + d + '</div>'; });
    for (var i = 0; i < 35; i++) {
      var d = WS.isoAdd(g0, i), cap = portalDay(d), dt = WS.parse(d);
      var past = d <= T, full = !cap.closed && cap.free < Math.max(hrs, 1);
      var off = past || cap.closed || full;
      var lab = past ? '' : cap.closed ? 'Closed' : full ? 'Full' : cap.free >= cap.cap * 0.4 ? 'Room' : 'Filling up';
      var mon = dt.toLocaleDateString('en-GB', { month: 'short' });
      cells += '<button type="button" class="bk-d' + (sel === d ? ' on' : '') + (!off && cap.free < cap.cap * 0.4 ? ' mid' : '') + '" data-' + attr + '="' + d + '"' + (off ? ' disabled' : '') +
        ' aria-label="' + esc(WS.dayLabel(d) + (lab ? ', ' + lab : '')) + '"><b>' + dt.getDate() + '</b>' +
        (mon !== lastMonth && dt.getDate() <= 7 ? '<i>' + mon + '</i>' : '<i>' + esc(lab) + '</i>') + (off ? '' : '<span class="dt"></span>') + '</button>';
      if (dt.getDate() <= 7) lastMonth = mon;
    }
    return cells;
  }
  function firstOpenDay(hrs) {
    var T = WS.day(0);
    for (var i = 1; i < 40; i++) {
      var d = WS.isoAdd(T, i), c = portalDay(d);
      if (!c.closed && c.free >= Math.max(hrs, 1)) return d;
    }
    return '';
  }
  function chipsHtml(sel, attr, key) {
    return '<div class="rp-chips" role="group" aria-label="What is wrong">' + WS.REPAIR_CHIPS.map(function (c) {
      var on = sel.indexOf(c[0]) >= 0;
      return '<button type="button" class="rp-chip' + (on ? ' on' : '') + '" aria-pressed="' + on + '" data-' + attr + '="' + (key ? key + '|' : '') + c[0] + '">' + esc(c[1]) + '</button>';
    }).join('') + '</div>';
  }

  /* How long it should take, as the office's Book in fills it in (standard time for the job), per vehicle and in total */
  function bookEstHtml() {
    var ids = Object.keys(bk.sel); if (!ids.length) return '';
    var lab = function (t) { var x = BK_TYPES.filter(function (y) { return y[0] === t; })[0]; return x ? x[1] : t; };
    return '<div class="pest" id="bkEst"><div class="pest-h">How long it should take</div>' + ids.map(function (id) {
        var v = WS.vehicle(id) || {};
        return '<div class="pest-r"><span class="reg">' + esc(v.reg || '') + '</span><span class="m">' + esc(lab(bk.sel[id])) + '</span><b>' + esc(WS.dur(WS.stdTime(bk.sel[id]))) + '</b></div>';
      }).join('') +
      (ids.length > 1 ? '<div class="pest-r pest-t"><span class="m">Total</span><b>' + esc(WS.dur(need())) + '</b></div>' : '') +
      '<div class="muted sm">An estimate, from the workshop\'s standard time for the job. Any defects found are on top.</div></div>';
  }
  function bookHtml() {
    var T = WS.day(0), vs = myVehicles().slice().sort(function (a, b) {
      var da = dueOf(a, 60)[0], db = dueOf(b, 60)[0];
      return (da ? da.date : '9') .localeCompare(db ? db.date : '9') || a.reg.localeCompare(b.reg);
    });
    var picked = Object.keys(bk.sel).length, hrs = need();
    var html = '';
    if (bk.done) {
      html += '<div class="note" style="margin-bottom:14px" id="bkDone"><b>Booked.</b> ' + esc(bk.done) + ' The workshop can see it now.</div>';
    }
    html += '<div class="bk-steps">' +
      '<div class="card"><div class="ch"><h2>1. Pick the vehicles</h2></div><div class="hint" style="margin-bottom:10px">What is due in the next 60 days is shown under each one.</div><div class="bk-veh">' +
      vs.map(function (v) {
        var due = dueOf(v, 60), on = !!bk.sel[v.id];
        return '<label class="bk-v' + (on ? ' on' : '') + '"><input type="checkbox" data-bkv="' + v.id + '"' + (on ? ' checked' : '') + '>' +
          '<span class="bk-m"><span class="rg" style="font-size:15px">' + esc(v.reg) + '</span> <span class="muted sm">' + esc(v.make + ' ' + v.model) + '</span>' +
          '<span class="bk-due">' + (due.length ? due.map(function (x) {
            return '<span class="pill ' + (x.u || '') + '">' + esc(x.kind + ' ' + WS.parse(x.date).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })) + '</span>';
          }).join('') : '<span class="muted sm">Nothing due soon</span>') + '</span>' +
          (on ? '<select class="in" data-bkt="' + v.id + '" aria-label="What for">' + BK_TYPES.map(function (t) {
            return '<option value="' + t[0] + '"' + (bk.sel[v.id] === t[0] ? ' selected' : '') + '>' + esc(t[1]) + '</option>';
          }).join('') + '</select>' : '') +
          (on && bk.sel[v.id] === 'Repair' ? '<span class="bk-rep">' + chipsHtml((bk.rep[v.id] || {}).chips || [], 'bkrc', v.id) +
            '<textarea class="in" data-bkrd="' + v.id + '" rows="2" placeholder="Describe it (optional)">' + esc((bk.rep[v.id] || {}).desc || '') + '</textarea></span>' : '') + '</span></label>';
      }).join('') + '</div></div>';

    var cells = dayCells(bk.date, hrs, 'bkd');
    html += '<div><div class="card"><div class="ch"><h2>2. Pick a day</h2></div>' +
      '<div class="hint" style="margin-bottom:10px">Greyed out days are full or closed. ' + (picked ? 'Your ' + picked + ' vehicle' + (picked === 1 ? '' : 's') + ' need' + (picked === 1 ? 's' : '') + ' about ' + WS.dur(hrs) + ' of workshop time.' : 'Pick vehicles first to see the days with room for them.') + '</div>' +
      '<div class="bk-cal">' + cells + '</div></div>' +
      '<div class="card"><div class="ch"><h2>3. Drop off time</h2></div><div class="bk-times seg" role="radiogroup">' + WS.OPEN_TIMES.map(function (t) {
        return '<button type="button" role="radio" data-bkt2="' + t + '" aria-checked="' + (bk.time === t) + '"' + (bk.time === t ? ' class="on"' : '') + '>' + t + '</button>';
      }).join('') + '</div>' +
      '<div class="bk-sum">' + (picked && bk.date
        ? '<div class="hint" style="margin-bottom:10px" id="bkSum">' + picked + ' vehicle' + (picked === 1 ? '' : 's') + ' on ' + esc(WS.dayLabel(bk.date)) + ', drop off ' + bk.time + '.</div>'
        : '<div class="hint" style="margin-bottom:10px" id="bkSum">Pick at least one vehicle and a day.</div>') +
      bookEstHtml() +
      '<button class="btn block lg" id="bkGo"' + (picked && bk.date ? '' : ' disabled') + '>Confirm booking</button></div></div></div></div>';
    return html;
  }
  function wireBook() {
    document.querySelectorAll('[data-bkv]').forEach(function (c) {
      c.onchange = function () {
        var v = WS.vehicle(c.dataset.bkv);
        if (c.checked) { var d = dueOf(v, 60)[0]; bk.sel[v.id] = d ? WS.DUE_JOB[d.key] : 'Service'; }
        else delete bk.sel[v.id];
        bk.done = null;
        // a day picked earlier may not have room any more
        if (bk.date) { var cap = portalDay(bk.date); if (cap.free < need()) bk.date = ''; }
        render();
      };
    });
    document.querySelectorAll('[data-bkt]').forEach(function (s2) {
      s2.onclick = function (e) { e.stopPropagation(); };
      s2.onchange = function () { bk.sel[s2.dataset.bkt] = s2.value; render(); };
    });
    document.querySelectorAll('[data-bkrc]').forEach(function (b) {
      b.onclick = function (e) {
        e.preventDefault(); e.stopPropagation();
        var p = b.dataset.bkrc.split('|'), r = bk.rep[p[0]] = bk.rep[p[0]] || { chips: [], desc: '' }, i = r.chips.indexOf(p[1]);
        if (i >= 0) r.chips.splice(i, 1); else r.chips.push(p[1]);
        render();
      };
    });
    document.querySelectorAll('[data-bkrd]').forEach(function (t) {
      t.onclick = function (e) { e.stopPropagation(); };
      t.oninput = function () { var r = bk.rep[t.dataset.bkrd] = bk.rep[t.dataset.bkrd] || { chips: [], desc: '' }; r.desc = t.value; };
    });
    document.querySelectorAll('[data-bkd]').forEach(function (b) { b.onclick = function () { bk.date = b.dataset.bkd; bk.done = null; render(); }; });
    document.querySelectorAll('[data-bkt2]').forEach(function (b) { b.onclick = function () { bk.time = b.dataset.bkt2; render(); }; });
    var go = $('bkGo');
    if (go) go.onclick = function () {
      var ids = Object.keys(bk.sel);
      if (!ids.length || !bk.date) return;
      var jobs = WS.bookVehicles({
        operatorId: me.id, by: me.contact, date: bk.date, time: bk.time,
        items: ids.map(function (id) {
          var r = bk.sel[id] === 'Repair' ? bk.rep[id] || {} : {};
          return { vehicleId: id, type: bk.sel[id], chips: r.chips || [], desc: r.desc || '' };
        })
      });
      bk.rep = {};
      bk.done = jobs.map(function (j) { var v = WS.vehicle(j.vehicleId); return (v ? v.reg : '') + ' for its ' + (WS.JOB_FOR[j.type] || j.type); }).join(', ') +
        ' on ' + WS.dayLabel(bk.date) + ', drop off ' + bk.time + '.';
      bk.sel = {}; bk.date = '';
      render();
      WS.toast('Booked in. The workshop has it.', 'ok');
    };
  }

  /* ---------------- Report a repair ---------------- */
  var rp = { vid: '', newReg: '', chips: [], desc: '', photos: [], drive: 'yes', date: '', time: '08:00', addr: '', who: '', urg: 'soon', done: null };
  function repairHtml() {
    var vs = myVehicles().slice().sort(function (a, b) { return a.reg.localeCompare(b.reg); });
    var hrs = WS.stdTime('Repair');
    if (rp.drive === 'yes' && (!rp.date || portalDay(rp.date).free < hrs)) rp.date = firstOpenDay(hrs);
    if (!rp.who) rp.who = me.contact + (me.phone ? ', ' + me.phone : '');
    var html = '';
    if (rp.done) html += '<div class="note" style="margin-bottom:14px" id="rpDone"><b>Reported.</b> ' + esc(rp.done) + '. The workshop can see it now.</div>';
    var chosen = rp.vid === '__new' ? null : WS.vehicle(rp.vid);
    html += '<div class="bk-steps">' +
      '<div><div class="card"><div class="ch"><h2>1. Which lorry</h2></div>' +
      '<input class="in" id="rpQ" placeholder="Search by reg" autocomplete="off" style="margin-bottom:10px">' +
      '<div class="bk-veh rp-veh">' + vs.map(function (v) {
        var on = rp.vid === v.id;
        return '<button type="button" class="bk-v rp-v' + (on ? ' on' : '') + '" data-rpv="' + v.id + '" data-q="' + esc((v.reg + ' ' + v.make + ' ' + v.model).toLowerCase()) + '" aria-pressed="' + on + '">' +
          '<span class="rp-dot"></span><span class="bk-m"><span class="rg" style="font-size:15px">' + esc(v.reg) + '</span> <span class="muted sm">' + esc((v.make + ' ' + v.model).trim()) + '</span>' +
          (v.vor ? ' <span class="pill bad">off the road</span>' : '') + '</span></button>';
      }).join('') + '</div>' +
      '<div class="rp-new"><div class="muted sm" style="margin-bottom:6px">Not on the list? Type the reg</div>' +
      '<div class="inline"><input class="in mono" id="rpNewReg" placeholder="KX19 ABC" value="' + esc(rp.newReg) + '" autocomplete="off" style="flex:1;text-transform:uppercase">' +
      '<button type="button" class="btn alt" id="rpNewAdd">Use this reg</button></div>' +
      (rp.vid === '__new' ? '<div class="hint" style="margin-top:6px" id="rpNewNote"><b>' + esc(rp.newReg) + '</b> will be added to your fleet. The workshop will check the details.</div>' : '') +
      '</div></div>' +
      '<div class="card"><div class="ch"><h2>2. What is wrong</h2></div>' + chipsHtml(rp.chips, 'rpc') +
      '<textarea class="in" id="rpDesc" rows="3" placeholder="Describe it in a few words" style="margin-top:12px">' + esc(rp.desc) + '</textarea>' +
      '<div class="inline" style="margin-top:10px;flex-wrap:wrap">' + rp.photos.map(function (ph) { return '<img class="thumb" src="' + ph + '" alt="photo">'; }).join('') +
      '<label class="btn alt sm" style="cursor:pointer">Add photos<input type="file" accept="image/*" capture="environment" multiple id="rpPh" hidden></label></div></div></div>' +

      '<div><div class="card"><div class="ch"><h2>3. Can it be driven in?</h2></div>' +
      '<div class="seg rp-seg" role="radiogroup" aria-label="Can it be driven in">' +
      [['yes', 'Yes, we will bring it'], ['no', 'No, it needs collecting']].map(function (x) {
        return '<button type="button" role="radio" data-rpd="' + x[0] + '" aria-checked="' + (rp.drive === x[0]) + '"' + (rp.drive === x[0] ? ' class="on"' : '') + '>' + x[1] + '</button>';
      }).join('') + '</div>' +
      (rp.drive === 'yes'
        ? '<div class="hint" style="margin:12px 0 8px">The first day with room is picked for you. Greyed out days are full or closed.</div>' +
          '<div class="bk-cal">' + dayCells(rp.date, hrs, 'rpday') + '</div>' +
          '<div class="lb" style="margin:14px 0 6px">Drop off time</div><div class="bk-times seg" role="radiogroup">' + WS.OPEN_TIMES.map(function (t) {
            return '<button type="button" role="radio" data-rpt="' + t + '" aria-checked="' + (rp.time === t) + '"' + (rp.time === t ? ' class="on"' : '') + '>' + t + '</button>';
          }).join('') + '</div>'
        : '<label class="f" style="margin-top:12px"><span class="lb">Where is it</span><input class="in" id="rpAddr" placeholder="Address or where it has stopped" value="' + esc(rp.addr) + '"></label>' +
          '<label class="f"><span class="lb">Who should the workshop call</span><input class="in" id="rpWho" value="' + esc(rp.who) + '"></label>' +
          '<div class="hint">The workshop calls you back to arrange collection or recovery.</div>') +
      '</div>' +
      '<div class="card"><div class="ch"><h2>4. How urgent</h2></div><div class="seg rp-seg" role="radiogroup" aria-label="How urgent">' +
      [['vor', 'Off the road now'], ['soon', 'Soon'], ['next', 'Next visit']].map(function (x) {
        return '<button type="button" role="radio" data-rpu="' + x[0] + '" aria-checked="' + (rp.urg === x[0]) + '"' + (rp.urg === x[0] ? ' class="on' + (x[0] === 'vor' ? ' bad' : '') + '"' : '') + '>' + x[1] + '</button>';
      }).join('') + '</div>' +
      '<div class="hint" id="rpSum" style="margin:14px 0 10px">' + esc(summary(chosen)) + '</div>' +
      estHtml() +
      '<div class="lockerr" id="rpErr"></div>' +
      '<button class="btn block lg" id="rpGo">Send it to the workshop</button></div></div></div>';
    return html;
  }
  function estHtml() {
    if (!rp.chips.length && !rp.desc.trim()) return '';
    var e = WS.repairEstimate(me.id, rp.chips);
    return '<div class="rp-est" id="rpEst"><div class="rp-est-k">Estimate</div><div class="rp-est-v">' + esc(WS.money0(e.low)) + ' to ' + esc(WS.money0(e.high)) + ' <span>+ VAT</span></div>' +
      '<div class="rp-est-n">' + esc(e.note) + '</div></div>';
  }
  function summary(v) {
    var reg = v ? v.reg : rp.vid === '__new' ? rp.newReg : 'Pick a lorry';
    return reg + (rp.chips.length || rp.desc ? ': ' + WS.repairConcern(rp.chips, rp.desc) : '') + '. ' +
      (rp.drive === 'yes' ? (rp.date ? 'Drop off ' + WS.dayLabel(rp.date) + ' ' + rp.time + '.' : 'Pick a day.') : 'Needs collecting, the workshop will call you.');
  }
  function wireRepair() {
    var q = $('rpQ');
    if (q) q.oninput = function () {
      var t = q.value.trim().toLowerCase().replace(/\s+/g, '');
      document.querySelectorAll('[data-rpv]').forEach(function (b) { b.hidden = !!t && b.dataset.q.replace(/\s+/g, '').indexOf(t) < 0; });
    };
    document.querySelectorAll('[data-rpv]').forEach(function (b) { b.onclick = function () { rp.vid = b.dataset.rpv; rp.newReg = ''; rp.done = null; render(); }; });
    $('rpNewAdd').onclick = function () {
      var r = $('rpNewReg').value.toUpperCase().replace(/\s+/g, ' ').trim();
      if (!/^[A-Z0-9 ]{2,9}$/.test(r)) { WS.toast('Type the registration, like KX19 ABC.', 'bad'); return; }
      var have = myVehicles().filter(function (v) { return v.reg.replace(/\s/g, '') === r.replace(/\s/g, ''); })[0];
      if (have) { rp.vid = have.id; rp.newReg = ''; } else { rp.vid = '__new'; rp.newReg = r; }
      render();
    };
    document.querySelectorAll('[data-rpc]').forEach(function (b) {
      b.onclick = function () { var i = rp.chips.indexOf(b.dataset.rpc); if (i >= 0) rp.chips.splice(i, 1); else rp.chips.push(b.dataset.rpc); render(); };
    });
    $('rpDesc').oninput = function () {
      var had = !!(rp.chips.length || rp.desc.trim());
      rp.desc = this.value;
      $('rpSum').textContent = summary(rp.vid === '__new' ? null : WS.vehicle(rp.vid));
      if (!had && rp.desc.trim()) { var e = $('rpSum'); e.insertAdjacentHTML('afterend', estHtml()); }
    };
    var ph = $('rpPh');
    if (ph) ph.onchange = function () {
      [].slice.call(ph.files || []).slice(0, 4).forEach(function (f) { WS.readPhoto(f, function (url) { if (url) { rp.photos.push(url); render(); } }); });
    };
    document.querySelectorAll('[data-rpd]').forEach(function (b) { b.onclick = function () { rp.drive = b.dataset.rpd; render(); }; });
    document.querySelectorAll('[data-rpday]').forEach(function (b) { b.onclick = function () { rp.date = b.dataset.rpday; render(); }; });
    document.querySelectorAll('[data-rpt]').forEach(function (b) { b.onclick = function () { rp.time = b.dataset.rpt; render(); }; });
    document.querySelectorAll('[data-rpu]').forEach(function (b) { b.onclick = function () { rp.urg = b.dataset.rpu; render(); }; });
    if ($('rpAddr')) $('rpAddr').oninput = function () { rp.addr = this.value; };
    if ($('rpWho')) $('rpWho').oninput = function () { rp.who = this.value; };
    $('rpGo').onclick = function () {
      var err = $('rpErr');
      if (!rp.vid) { err.textContent = 'Pick the lorry first, or type its reg.'; return; }
      if (!rp.chips.length && !rp.desc.trim()) { err.textContent = 'Say what is wrong: tap one or more, or describe it.'; return; }
      if (rp.drive === 'yes' && !rp.date) { err.textContent = 'Pick a day to bring it in.'; return; }
      if (rp.drive === 'no' && !rp.addr.trim()) { err.textContent = 'Say where it is so we can collect it.'; return; }
      var j = WS.reportRepair({
        operatorId: me.id, by: me.contact, vehicleId: rp.vid === '__new' ? '' : rp.vid, newReg: rp.newReg,
        chips: rp.chips.slice(), desc: rp.desc, photos: rp.photos.slice(), drive: rp.drive, date: rp.date, time: rp.time,
        addr: rp.addr, contact: rp.who, urgency: rp.urg
      });
      rp = { vid: '', newReg: '', chips: [], desc: '', photos: [], drive: 'yes', date: '', time: '08:00', addr: '', who: '', urg: 'soon', done: j.portalLine.replace(/^[^,]*? reported/, 'You reported') + '. ' + j.estimate.text + ', final price after inspection' };
      render();
      window.scrollTo(0, 0);
      WS.toast('Sent. The workshop has it.', 'ok');
    };
  }

  function statBox(k, v, f, cls) {
    return '<div class="stat" style="cursor:default"><div class="k">' + esc(k) + '</div>' +
      '<div class="v ' + (cls || '') + '">' + esc(String(v)) + '</div>' +
      '<div class="f">' + esc(f) + '</div></div>';
  }

  function approvalsHtml() {
    var list = myApprovals();
    if (!list.length) return '<div class="card">' + empty('Nothing has needed your OK.') + '</div>';
    return list.map(function (a) {
      var v = WS.vehicle(a.vehicleId), t = WS.approvalTotals(a);
      var open = a.status === 'Sent';
      return '<div class="appr ' + (a.status === 'Approved' ? 'done' : a.status === 'Declined' ? 'no' : '') + '">' +
        '<div class="ah"><div><h3>' + esc(a.title) + '</h3>' +
        '<div class="meta">' + esc(v ? v.reg + ' · ' + v.make + ' ' + v.model : '') + ' · found by ' + esc(a.raisedBy) + ' at ' + esc(WS.timeUK(a.raisedAt)) + '</div></div>' +
        '<div class="sp">' + '<span class="pill ' + (a.status === 'Approved' ? 'ok' : a.status === 'Declined' ? 'bad' : 'warn') + '">' +
        esc(open ? 'Needs your OK' : a.status) + '</span></div></div>' +
        '<div class="det">' + esc(a.detail) + '</div>' +
        ((a.photos || []).length ? '<div class="thumbs" style="margin-bottom:12px">' +
          a.photos.map(function (p) { return '<img class="thumb" src="' + p + '" alt="What the fitter found">'; }).join('') + '</div>'
          : '<div class="hint" style="margin-bottom:12px">The fitter did not attach a photo to this one.</div>') +
        '<div class="money">' +
        '<div><span>Extra labour, ' + WS.hrs(a.estHours) + ' at ' + WS.money(t.rate) + '</span><b>' + WS.money(t.labour) + '</b></div>' +
        (a.parts.length ? '<div><span>' + esc(a.parts.map(function (p) { return p.qty + ' x ' + p.name; }).join(', ')) + '</span><b>' + WS.money(t.parts) + '</b></div>' : '') +
        '<div><span>Price before VAT</span><b>' + WS.money(t.net) + '</b></div>' +
        '<div><span>VAT</span><b>' + WS.money(t.vat) + '</b></div>' +
        '<div class="g"><span>Price with VAT</span><span>' + WS.money(t.total) + '</span></div></div>' +
        (open ? '<div class="big2" style="margin-top:14px">' +
          '<button class="bad" data-no="' + a.id + '">No, leave it</button>' +
          '<button class="ok" data-yes="' + a.id + '">Yes, do the work</button></div>'
          : '<div class="muted sm" style="margin-top:12px">' + esc(a.status) + ' at ' + esc(WS.whenUK(a.decidedAt)) + '</div>') +
        '</div>';
    }).join('');
  }

  function shopHtml() {
    var list = myJobs().filter(function (j) { return WS.OPEN_STATUSES.indexOf(j.status) >= 0; });
    if (!list.length) return '<div class="card">' + empty('None of your vehicles are with us at the moment.') + '</div>';
    return '<div class="tablewrap"><table class="tbl"><thead><tr><th>Vehicle</th><th>What for</th>' +
      '<th class="hide-sm">Booked</th><th>Where it is up to</th></tr></thead><tbody>' +
      list.map(function (j) {
        var v = WS.vehicle(j.vehicleId);
        return '<tr><td><span class="reg">' + esc(v ? v.reg : '') + '</span>' +
          '<div class="muted sm">' + esc(v ? v.make + ' ' + v.model : '') + '</div></td>' +
          '<td>' + esc(j.type) + '</td>' +
          '<td class="hide-sm">' + esc(WS.dayName(j.date)) + '</td>' +
          '<td><span class="pill ' + WS.statusCls(j.status) + '">' + esc(WS.statusLabel(j.status)) + '</span></td></tr>';
      }).join('') + '</tbody></table></div>';
  }

  function vehHtml() {
    return '<div class="tablewrap"><table class="tbl"><thead><tr><th>Vehicle</th><th class="hide-sm">Type</th>' +
      '<th>Next PMI</th><th>Annual test</th><th>Status</th></tr></thead><tbody>' +
      myVehicles().map(function (v) {
        var p = WS.dueState(v.nextPmi), a = WS.dueState(v.annualTest);
        return '<tr><td><span class="reg">' + esc(v.reg) + '</span>' +
          '<div class="muted sm">' + esc(v.make + ' ' + v.model) + '</div></td>' +
          '<td class="hide-sm">' + esc(v.type) + '</td>' +
          '<td>' + WS.dateShort(v.nextPmi) + (p ? ' <span class="pill ' + p.cls + '">' + esc(p.short) + '</span>' : '') + '</td>' +
          '<td>' + WS.dateShort(v.annualTest) + (a && a.days <= 30 ? ' <span class="pill ' + a.cls + '">' + esc(a.short) + '</span>' : '') + '</td>' +
          '<td>' + (v.vor ? '<span class="pill bad">off the road</span>' : '<span class="pill ok">in service</span>') + '</td></tr>';
      }).join('') + '</tbody></table></div>';
  }

  /* Inspection reports (mirrors the live portal, 10 Dec): every signed sheet on this customer's vehicles, MOT step sheets too,
     newest first, found by registration, each opening full screen to read, print or save as a PDF (portal-sheet.js) */
  var dq = '';
  function regKey(s) { return String(s || '').replace(/\s+/g, '').toUpperCase(); }
  function mySheets() {
    var out = [];
    myJobs().forEach(function (j) {
      var v = WS.vehicle(j.vehicleId);
      if (!v || v.operatorId !== me.id) return;
      var add = function (ins, key, step) {
        if (!ins || !ins.lockedAt) return;
        var d = 0, a = 0;
        (ins.sections || []).forEach(function (s) { (s.items || []).forEach(function (i) { if (i.state === 'D') d += 1 + (i.more || []).length; if (i.state === 'A') a++; }); });
        out.push({ jobId: j.id, key: key, step: step, no: j.no, vehicleId: v.id, reg: v.reg, form: ins.formName || 'Safety inspection', date: (ins.header && ins.header.date) || j.date,
          lockedAt: ins.lockedAt, defects: d, advisories: a, notRoadworthy: !!ins.notRoadworthy, inspector: ins.sign && ins.sign.inspector && ins.sign.inspector.name });
      };
      (j.motSteps || []).forEach(function (x) { add(x.inspection, x.step, x.step); });
      add(j.inspection, 0, j.type === 'MOT' ? (WS.motStepOf ? WS.motStepOf(j) : 1) : null);
    });
    return out.sort(function (a, b) { return String(b.date).localeCompare(String(a.date)) || String(b.lockedAt).localeCompare(String(a.lockedAt)) || ((b.step || 0) - (a.step || 0)); });
  }
  function docRows() {
    var q = regKey(dq), list = mySheets().filter(function (s) { return !q || regKey(s.reg).indexOf(q) >= 0; });
    if (!list.length) return '<div class="card">' + empty(q ? 'No reports for a vehicle with ' + dq.trim().toUpperCase() + ' in the registration.' : 'No signed inspection reports yet.') + '</div>';
    return '<div class="muted sm" style="margin-bottom:4px">' + list.length + ' report' + (list.length > 1 ? 's' : '') + ', newest first</div><div class="card" style="padding:4px 14px">' + list.map(function (s) {
      var pills = (s.notRoadworthy ? '<span class="pill bad">Not roadworthy</span>' : s.defects ? '<span class="pill warn">' + s.defects + ' defect' + (s.defects > 1 ? 's' : '') + '</span>' : '<span class="pill ok">No defects</span>') +
        (s.advisories ? '<span class="pill">' + s.advisories + ' advisor' + (s.advisories > 1 ? 'ies' : 'y') + '</span>' : '');
      return '<button type="button" class="psrow" data-sheet="' + esc(s.jobId) + '" data-pskey="' + s.key + '"><span class="reg">' + esc(s.reg) + '</span><div class="m"><b>' + esc(s.form) + (s.step ? ', MOT step ' + s.step + ' of 3' : '') + '</b>' +
        '<div>' + esc(WS.dateUK(s.date)) + (window.isoWeekLabel && isoWeekLabel(s.date) ? ' · ' + esc(isoWeekLabel(s.date)) : '') + ' · ' + esc(s.no || '') + (s.inspector ? ' · ' + esc(s.inspector) : '') + '</div></div><div class="pills">' + pills + '</div><span class="go" aria-hidden="true">›</span></button>';
    }).join('') + '</div>';
  }
  function docsHtml() {
    return '<div class="note" style="margin-bottom:14px">Every safety inspection we have done on your vehicles, signed and locked. ' +
      'Kept for 15 months. Open one to read it, print it or save it as a PDF for the DVSA.</div>' +
      '<div class="psfilt"><input class="in" id="psq" type="search" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="Type a registration" aria-label="Find a vehicle by registration" list="psregs" value="' + esc(dq) + '"></div>' +
      '<datalist id="psregs">' + myVehicles().map(function (v) { return '<option value="' + esc(v.reg) + '">'; }).join('') + '</datalist>' +
      '<div id="psl">' + docRows() + '</div>';
  }
  function wireDocs() {
    var q = $('psq'); if (!q) return;
    q.oninput = function () { dq = q.value; $('psl').innerHTML = docRows(); wireSheetRows(); };
    wireSheetRows();
  }
  function wireSheetRows() {
    document.querySelectorAll('#psl [data-sheet]').forEach(function (r) { r.onclick = function () { sheetView(r.dataset.sheet, +r.dataset.pskey || 0); }; });
  }

  function billsHtml() {
    var list = myInvoices(), f = WS.customerFigures(me.id);
    var fig = function (k, v, sub) { return '<div class="cfig"><div class="k">' + esc(k) + '</div><div class="v">' + esc(v) + '</div>' + (sub ? '<div class="f">' + esc(sub) + '</div>' : '') + '</div>'; };
    return '<div class="cfigs" id="pFigs">' + fig('Invoiced this year', WS.money0(f.invoiced)) + fig('Paid', WS.money0(f.paid)) +
      fig('Owed', WS.owedText(f), WS.lateText(f)) + fig('Pending estimates', WS.estText(f), f.estN ? 'nothing done over an estimate without your OK' : '') + '</div>' +
      '<div class="tablewrap"><table class="tbl"><thead><tr><th>Invoice</th><th class="hide-sm">Vehicle</th>' +
      '<th class="num">Total</th><th>Due</th><th></th></tr></thead><tbody>' +
      (list.length ? list.map(function (i) {
        var v = WS.vehicle(i.vehicleId);
        var late = !i.paid && WS.daysBetween(i.due, WS.day(0)) > 0;
        return '<tr class="click" data-inv="' + i.id + '"><td>' + esc(i.no) + '<div class="muted sm">' + WS.dateShort(i.date) + '</div></td>' +
          '<td class="hide-sm"><span class="reg">' + esc(v ? v.reg : '') + '</span></td>' +
          '<td class="num b">' + WS.money(i.total) + '</td>' +
          '<td>' + (i.paid ? '<span class="pill ok">paid</span>' : late ? '<span class="pill bad">overdue</span>' : '<span class="pill">' + WS.dateShort(i.due) + '</span>') + '</td>' +
          '<td class="num">' + (i.paid ? '' : '<button class="btn sm" data-pay="' + i.id + '">Pay now</button>') + '</td></tr>';
      }).join('') : '<tr><td colspan="5">' + empty('No invoices yet.') + '</td></tr>') +
      '</tbody></table></div>';
  }

  function empty(m) { return '<div class="empty">' + esc(m) + '</div>'; }

  function wireShell() {
    $('pOut').onclick = signOut;
    document.querySelectorAll('[data-pt]').forEach(function (b) {
      b.onclick = function () { if (b.dataset.pt === 'fleet') LV = newLV('', false); tab = b.dataset.pt; render(); };
    });
    document.querySelectorAll('[data-yes]').forEach(function (b) {
      b.onclick = function () { decide(b.dataset.yes, true); };
    });
    document.querySelectorAll('[data-no]').forEach(function (b) {
      b.onclick = function () { decide(b.dataset.no, false); };
    });
    document.querySelectorAll('[data-inv]').forEach(function (r) {
      r.onclick = function (e) { if (e.target.closest('button')) return; invoiceView(r.dataset.inv); };
    });
    document.querySelectorAll('[data-pay]').forEach(function (b) {
      b.onclick = function (e) { e.stopPropagation(); pay(b.dataset.pay); };
    });
    if (tab === 'book') wireBook();
    if (tab === 'repair') wireRepair();
    if (tab === 'docs') wireDocs();
    if (tab === 'fleet' || tab === 'veh') wireLorries();
  }

  function decide(id, yes) {
    var a = WS.approval(id), j = WS.job(a.jobId), v = WS.vehicle(a.vehicleId);
    a.status = yes ? 'Approved' : 'Declined';
    a.decidedAt = WS.nowStamp();
    a.decidedBy = me.contact;
    if (j) {
      if (yes) {
        j.estHours = Math.round((j.estHours + a.estHours) * 100) / 100;
        (a.parts || []).forEach(function (p) { j.parts.push({ name: p.name, qty: p.qty, cost: p.cost }); });
        (j.tasks || []).push({ id: 't' + Date.now(), text: a.title, done: false });
        j.status = (j.clockOns || []).some(function (c) { return !c.end; }) ? 'in_progress' : 'in_bay';
      } else {
        j.status = (j.clockOns || []).some(function (c) { return !c.end; }) ? 'in_progress' : 'in_bay';
      }
      WS.audit(j, me.contact + ' (' + me.name + ')',
        (yes ? 'Approved' : 'Declined') + ' the extra work: ' + a.title);
    }
    WS.notify('Workshop', 'in app', (yes ? 'Extra work approved' : 'Extra work declined'),
      me.contact + ' at ' + me.name + ' ' + (yes ? 'approved' : 'declined') + ' ' + a.title +
      ' on ' + (v ? v.reg : '') + '.', yes ? 'ready' : 'defect');
    WS.save();
    render();
    WS.toast(yes
      ? 'Approved. The fitter has been told to carry on.'
      : 'Declined. The fitter will put it back together as it was.', yes ? 'ok' : '');
  }

  function pay(id) {
    var i = WS.invoice(id);
    var mask = WS.el('div', 'mask');
    mask.innerHTML = '<div class="modal"><div class="mh"><h2>Pay ' + esc(i.no) + '</h2><button class="x">&times;</button></div>' +
      '<div class="mb"><div class="money"><div><span>Amount</span><b>' + WS.money(i.total) + '</b></div>' +
      '<div class="g"><span>To pay now</span><span>' + WS.money(i.total) + '</span></div></div>' +
      '<div class="hint" style="margin-top:14px">In the real system this is a pay by link card page. ' +
      'The bill clears straight into Xero and the vehicle is released for collection. Nothing is charged in the demo.</div></div>' +
      '<div class="mf"><button class="btn alt" data-close>Cancel</button><button class="btn" id="payGo">Pay ' + WS.money(i.total) + '</button></div></div>';
    document.body.appendChild(mask);
    var close = function () { mask.remove(); };
    mask.querySelector('.x').onclick = close;
    mask.querySelector('[data-close]').onclick = close;
    mask.onclick = function (e) { if (e.target === mask) close(); };
    $('payGo').onclick = function () {
      i.paid = WS.nowStamp();
      WS.notify('Workshop', 'in app', 'Invoice paid', me.name + ' paid ' + i.no + ', ' + WS.money(i.total) + '.', 'ready');
      WS.save();
      close();
      render();
      WS.toast(i.no + ' paid. Thank you.', 'ok');
    };
  }

  function sheetView(jobId, key) {
    var j = WS.job(jobId), v = WS.vehicle(j.vehicleId), st = WS.state.settings, k = key || 0;
    if (!v || v.operatorId !== me.id) return;
    var ins = k ? ((j.motSteps || []).filter(function (x) { return x.step === k; })[0] || {}).inspection : j.inspection;
    if (!ins || !ins.lockedAt) return;
    var steps = mySheets().filter(function (s) { return s.jobId === jobId && s.step; }).map(function (s) { return { key: s.key, n: s.step }; });
    var R = { key: k, step: k || (j.type === 'MOT' && WS.motStepOf ? WS.motStepOf(j) : null), steps: steps.length > 1 ? steps : [],
      job: { no: j.no, type: j.type, date: j.date, qc: j.qc && j.qc.by ? { by: j.qc.by, at: j.qc.at } : null }, inspection: ins, rectPhotos: [],
      vehicle: { reg: v.reg, make: v.make, model: v.model, type: v.type, tachoCal: v.tachoCal }, firm: { name: me.name, address: me.address },
      workshop: { name: st.name, address: st.address, phone: st.phone, email: st.email } };
    var m = $('psv');
    if (!m) { m = WS.el('div', 'psv'); m.id = 'psv'; m.setAttribute('role', 'dialog'); m.setAttribute('aria-modal', 'true'); document.body.appendChild(m); document.body.classList.add('psv-open'); }
    m.innerHTML = '<div class="psv-bar"><button type="button" class="btn alt sm" id="psvx">Back</button><div class="t">' + esc((ins.formName || 'Safety inspection') + ' · ' + v.reg) + '</div>' +
      '<button type="button" class="btn sm" id="psvp">Print or save PDF</button></div><div class="psv-body">' + PortalSheet.html(R) + '</div>';
    m.scrollTop = 0;
    $('psvx').onclick = function () { m.remove(); document.body.classList.remove('psv-open'); };
    m.querySelectorAll('[data-pskey]').forEach(function (b) { b.onclick = function () { sheetView(jobId, +b.dataset.pskey); }; });
    $('psvp').onclick = function () {
      var t0 = document.title, off = function () { document.title = t0; window.removeEventListener('afterprint', off); };
      document.title = PortalSheet.fileName(R); window.addEventListener('afterprint', off);
      PortalSheet.whenLoaded(m, function () { window.print(); setTimeout(off, 1500); });
    };
  }

  function invoiceView(id) {
    var i = WS.invoice(id), v = WS.vehicle(i.vehicleId), st = WS.state.settings;
    var rc = WS.rateFor(i.operatorId);
    pop(i.no, '<div class="inv"><div class="ih"><div>' + (st.logo ? WS.logoHtml('inv-logo') : '') + '<h2' + (WS.logoShowsName() ? ' class="vh"' : '') + '>' + esc(st.name) + '</h2>' +
      '<div class="muted" style="font-size:12.5px;margin-top:6px">' + esc(st.address) + '<br>VAT ' + esc(st.vatNo) + '</div></div>' +
      '<div class="n"><div style="font-size:20px;font-weight:800">INVOICE</div>' +
      '<div style="font-weight:700;margin-top:4px">' + esc(i.no) + '</div>' +
      '<div class="muted" style="font-size:12.5px;margin-top:6px">' + WS.dateUK(i.date) + '</div></div></div>' +
      '<table><thead><tr><th>Description</th><th style="text-align:right">Qty</th><th style="text-align:right">Amount</th></tr></thead><tbody>' +
      '<tr><td>Workshop labour on ' + esc(v ? v.reg : '') + ', ' + WS.dur(i.hours) + '<div class="muted" style="font-size:11px">Qty in hours (decimal)</div></td><td style="text-align:right">' + WS.hrsDec(i.hours) + '</td>' +
      '<td style="text-align:right">' + WS.money(i.labour) + '</td></tr>' +
      (i.parts || []).map(function (p) {
        var unit = Math.round(p.cost * (1 + rc.markup / 100) * 100) / 100;
        return '<tr><td>' + esc(p.name) + '</td><td style="text-align:right">' + p.qty + '</td>' +
          '<td style="text-align:right">' + WS.money(unit * p.qty) + '</td></tr>';
      }).join('') + '</tbody></table>' +
      '<div class="tot"><div><span>Net</span><span>' + WS.money(i.net) + '</span></div>' +
      '<div><span>VAT</span><span>' + WS.money(i.vat) + '</span></div>' +
      '<div class="g"><span>Total</span><span>' + WS.money(i.total) + '</span></div></div></div>');
  }

  function pop(title, body) {
    var mask = WS.el('div', 'mask');
    mask.innerHTML = '<div class="modal wide"><div class="mh"><h2>' + esc(title) + '</h2><button class="x">&times;</button></div>' +
      '<div class="mb">' + body + '</div>' +
      '<div class="mf noprint"><button class="btn alt" data-close>Close</button>' +
      '<button class="btn" id="popPrint">Print</button></div></div>';
    document.body.appendChild(mask);
    var close = function () { mask.remove(); };
    mask.querySelector('.x').onclick = close;
    mask.querySelector('[data-close]').onclick = close;
    mask.onclick = function (e) { if (e.target === mask) close(); };
    $('popPrint').onclick = function () { window.print(); };
  }
})();
