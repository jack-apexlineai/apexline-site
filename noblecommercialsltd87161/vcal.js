/* Vehicle calendar: every PMI, annual test (MOT), brake test, tacho and LOLER date across the
   fleet on a month, week or list view, with plain English prompts at the top, an email to every
   customer with work due, and the bookings customers make on the portal. */
(function () {
  var $ = WS.$, esc = WS.esc, O = WS.O;
  var S = O.SCREENS, W = O.WIRE;

  // its own place in the menu, under Fleet after Vehicles
  for (var i = 0; i < O.NAV.length; i++) {
    if (O.NAV[i].id === 'vehicles') { O.NAV.splice(i + 1, 0, { id: 'vcal', name: 'Vehicle calendar', icon: '▦' }); break; }
  }

  var VIEW = 'noble:vcalView';
  O.vcal = { view: null, month: null, week: null };
  function view() {
    if (O.vcal.view) return O.vcal.view;
    var v = null;
    try { v = localStorage.getItem(VIEW); } catch (e) { }
    return v === 'week' || v === 'list' ? v : 'month';
  }
  function setView(v) { O.vcal.view = v; try { localStorage.setItem(VIEW, v); } catch (e) { } }

  /* ---------------- one customer at a time: Month, Week, List and the day planner link ---------------- */
  var CUST = 'noble:vcalCust';
  O.vcal.cust = (function () { try { return sessionStorage.getItem(CUST) || ''; } catch (e) { return ''; } })();
  function cust0() { if (O.vcal.cust && !WS.operator(O.vcal.cust)) setCust(''); return O.vcal.cust; }
  function setCust(id) { O.vcal.cust = id || ''; try { if (id) sessionStorage.setItem(CUST, id); else sessionStorage.removeItem(CUST); } catch (e) { } }
  O.vcalSetCust = setCust;
  function opOfJob(j) { if (j.operatorId) return j.operatorId; var v = WS.vehicle(j.vehicleId); return v ? v.operatorId : ''; }
  function dueOk(x) { var c = cust0(); return !c || (x.op ? x.op.id : x.v.operatorId) === c; }
  /* the open job booked for this due item, if there is one */
  /* a later inspection in the plan (x.sched) is stood for only by a job booked near its own day (21 Dec, a Truckfile booking on
     the same day as the plan's next inspection showed twice): within NEAR days either side, nearest first. The due date itself
     (not sched) is stood for by any open job of its type, as before. A job type that names the inspection ("PMI Safety
     Inspection") counts as a PMI. */
  var NEAR = 14;
  function typeOk(x, j, ty) { return j.type === ty || (x.key === 'annualTest' && /MOT/.test(j.type)) || (x.key === 'nextPmi' && /^PMI\b|safety inspection/i.test(j.type || '')); }
  function bookedFor(x) {
    var ty = (WS.DUE_JOB && WS.DUE_JOB[x.key]) || x.kind;
    var js = WS.state.jobs.filter(function (j) { return j.vehicleId === x.v.id && j.status !== 'done' && j.status !== 'hold' && j.status !== 'cancelled' && typeOk(x, j, ty); });
    if (!x.sched) return js[0];
    js = js.filter(function (j) { return j.date && Math.abs(WS.daysBetween(x.date, j.date)) <= NEAR; })
      .sort(function (a, b) { return Math.abs(WS.daysBetween(x.date, a.date)) - Math.abs(WS.daysBetween(x.date, b.date)); });
    return js[0];
  }
  O.vcalBookedFor = bookedFor;
  /* once it is booked in, the booking stands for it: the due card no longer shows on the due day as well (George's video,
     3 Dec: "it's still showing in Monday, so we've got like two copies of it"). Later inspections in the plan still show. */
  function calOk(x) { return dueOk(x) && !bookedFor(x); }   // a later inspection with its own booking near it: the booking shows, once
  function jobOk(j) { var c = cust0(); return !c || opOfJob(j) === c; }
  O.vcalJobOk = jobOk;

  function chip(x, withDate) {
    return '<button type="button" class="vchip ' + (x.u || '') + (x.sched ? ' sch' : '') + '" data-vdrag="due" data-vveh="' + x.v.id + '" data-vdate="' + x.date + '" data-vkey="' + (x.key || '') + '" title="' + esc(x.v.reg + ' · ' + x.long + (x.sched ? ' booked for ' : ' due ') + WS.dateUK(x.date) + (x.op ? ' · ' + x.op.name : '')) + '">' +
      '<b>' + esc(x.v.reg) + '</b><span>' + esc(x.kind) + (x.sched ? ' · booked' : '') + (withDate ? ' · ' + esc(WS.dayLabel(x.date)) : '') + '</span></button>';
  }
  function bookedChip(j) {
    var v = WS.vehicle(j.vehicleId), lock = WS.jobLock ? WS.jobLock(j) : '';
    var st = j.status === 'done' ? 'Done' : j.status === 'qc' ? 'Finished, QC' : j.status === 'in_progress' ? 'In progress' :
      j.date < WS.day(0) ? 'Booked, not done' : 'Booked';
    return '<button type="button" class="vchip bk' + (lock ? ' vlock' : '') + '" data-vdrag="job" data-vjob="' + j.id + '" data-vdate="' + j.date + '" title="' + esc(WS.bookingLine(j) + (lock ? ' · locked: ' + lock : '')) + '">' +
      '<b>' + esc(v ? v.reg : j.no) + '</b><span>' + (lock ? '<i class="vlk" aria-hidden="true"></i>' : '') + st + ' · ' + esc(j.type) + (j.dropOff ? ' ' + esc(j.dropOff) : '') + '</span></button>';
  }
  function bookedOn(iso) {
    /* every job booked for a vehicle on that day: from the office, the portal, Truckfile or a drag on this calendar */
    return WS.state.jobs.filter(function (j) { return j.date === iso && j.vehicleId && jobOk(j); });
  }

  /* ---------------- the prompts ---------------- */
  O.vcalPrompts = function () {
    var T = WS.day(0), wkEnd = WS.isoAdd(WS.weekStartOf(T), 6);
    var nm = WS.isoAdd(WS.monthEnd(T), 1), nmEnd = WS.monthEnd(nm);
    var out = [];
    var od = WS.dueBetween('0000-00-00', WS.isoAdd(T, -1));
    if (od.length) out.push({ cls: 'bad', k: 'Overdue', t: WS.countKinds(od) + ' past the due date', go: 'overdue' });
    var wk = WS.dueBetween(T, wkEnd);
    out.push({ cls: wk.length ? 'warn' : 'ok', k: 'This week', t: wk.length ? WS.countKinds(wk) + ' due' : 'Nothing due', go: 'week' });
    var rest = WS.dueBetween(WS.isoAdd(wkEnd, 1), WS.monthEnd(T));
    if (rest.length) out.push({ cls: '', k: 'Rest of ' + WS.monthName(T), t: WS.countKinds(rest), go: 'month' });
    var next = WS.dueBetween(nm, nmEnd);
    out.push({ cls: '', k: 'Next month', t: next.length ? WS.countKinds(next) + ' in ' + WS.monthName(nm) : 'Nothing due in ' + WS.monthName(nm), go: 'next' });
    // per operator, the next 30 days
    var soon = WS.dueBetween(T, WS.isoAdd(T, 30)), byOp = {};
    soon.forEach(function (x) { var id = x.op ? x.op.id : ''; (byOp[id] = byOp[id] || []).push(x); });
    var ops = Object.keys(byOp).filter(Boolean).sort(function (a, b) { return byOp[b].length - byOp[a].length; });
    var opLines = ops.map(function (id) {
      var list = byOp[id], first = list[0];
      var months = {}; list.forEach(function (x) { months[WS.monthName(x.date)] = 1; });
      return { op: WS.operator(id), t: WS.shortName(WS.operator(id).name) + ': ' + WS.countKinds(list) + ' due ' +
        (Object.keys(months).length === 1 ? 'in ' + Object.keys(months)[0] : 'by ' + WS.dayLabel(list[list.length - 1].date)), first: first };
    });
    return { lines: out, ops: opLines };
  };

  /* ---------------- the views ---------------- */
  var DOW = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
  function monthHtml() {
    var T = WS.day(0), m0 = O.vcal.month || WS.monthStart(T), m1 = WS.monthEnd(m0);
    var g0 = WS.weekStartOf(m0), g1 = WS.isoAdd(WS.weekStartOf(m1), 6);
    var items = WS.dueBetween(g0, g1).filter(calOk), byDay = {};
    items.forEach(function (x) { (byDay[x.date] = byDay[x.date] || []).push(x); });
    var h = '<div class="vcal-grid" role="grid" aria-label="' + esc(WS.monthName(m0)) + '">' +
      DOW.map(function (d) { return '<div class="vc-dow" role="columnheader">' + d + '</div>'; }).join('');
    for (var d = g0; d <= g1; d = WS.isoAdd(d, 1)) {
      var list = byDay[d] || [], bk = bookedOn(d), out = d < m0 || d > m1, wd = WS.parse(d).getDay();
      var cls = 'vc-day' + (out ? ' out' : '') + (d === T ? ' today' : '') + (wd === 0 || wd === 6 ? ' wkend' : '');
      var shown = list.slice(0, 3), bkShown = bk.slice(0, 4), more = list.length - shown.length + bk.length - bkShown.length;
      h += '<div class="' + cls + '" role="gridcell" data-vday="' + d + '"><div class="vc-n"><button type="button" class="vc-dn" data-vplan="' + d + '" title="Open ' + esc(WS.dayLabel(d)) + ' in the day planner">' + WS.parse(d).getDate() + '</button>' + (d === T ? '<span>Today</span>' : '') + '</div>' +
        shown.map(function (x) { return chip(x); }).join('') + bkShown.map(bookedChip).join('') +
        (more > 0 ? '<button type="button" class="vc-more" data-vmore="' + d + '">+' + more + ' more</button>' : '') + '</div>';
    }
    return h + '</div>';
  }
  /* ---------------- Week view: a small card per job, like a planner board ---------------- */
  function vehId(v) { return v ? (v.reg || v.fleetNo || v.vin || '') : ''; }   // trailers: their ministry or fleet number
  function hhmm(h) { var m = Math.round(h * 60); return String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0'); }
  function startOf(j) {
    if (j.startTime) return j.startTime;
    if (j.fitterId && WS.dayPlan) { WS.dayPlan(j.fitterId, j.date); if (j._planStart != null) return hhmm(j._planStart); }
    return j.dropOff || '';
  }
  function typeOf(j, v) {
    if (j.tfType) {
      var t = j.tfType.replace(/^(Safety Inspection|Legal|Maintenance)\s*-\s*/i, '').replace(/^Noble Commercials\s*-\s*/i, '').replace(/\s*\(Generic\)/i, '').replace(/TRAILER/g, 'Trailer').trim();
      return t || j.type;
    }
    if (j.type === 'PMI' && WS.isTrailer && WS.isTrailer(v)) return 'Trailer safety';
    return j.type;
  }
  function cust(id) { var o = WS.operator(id); return o ? WS.shortName(o.name) : ''; }
  function weekJob(j) {
    var v = WS.vehicle(j.vehicleId), lock = WS.jobLock ? WS.jobLock(j) : '', time = startOf(j);
    var st = j.status === 'done' ? 'Done' : j.status === 'qc' ? 'Finished, QC' : j.status === 'in_progress' ? 'In progress' : j.date < WS.day(0) ? 'Booked, not done' : 'Booked';
    var f = j.fitterId && WS.fitter ? WS.fitter(j.fitterId) : null;
    /* colour like the Truckfile week: green done, amber in progress, red booked or waiting */
    var sc = j.status === 'done' || j.status === 'qc' ? ' st-done' : j.status === 'in_progress' ? ' st-prog' : ' st-wait';
    return '<button type="button" class="vchip bk vwk' + sc + (lock ? ' vlock' : '') + '" data-vdrag="job" data-vjob="' + j.id + '" data-vdate="' + j.date + '" title="' + esc(WS.bookingLine(j) + (lock ? ' · locked: ' + lock : '')) + '">' +
      '<span class="wk1"><b>' + (v && v.reg && WS.fleetLead ? WS.fleetLead(v) : '') + esc(vehId(v) || j.no) + (v && v.reg && WS.fleetTag ? WS.fleetTag(v) : '') + '</b>' + (time ? '<em>' + esc(time) + '</em>' : '') + '</span>' +
      '<span class="wk2">' + esc(typeOf(j, v)) + (SHOWH && j.estHours ? ' · <b class="wkh">' + esc(WS.hrs(j.estHours)) + '</b>' : '') + '</span>' +
      '<span class="wk3">' + esc(j.no) + (j.orderNo ? ' · Order ' + esc(j.orderNo) : '') + '</span>' +
      '<span class="wk4">' + esc(cust(j.operatorId || (v && v.operatorId))) + '</span>' +
      '<span class="wk5">' + (lock ? '<i class="vlk" aria-hidden="true"></i>' : '') + esc(st + (f ? ' · ' + f.name.split(' ')[0] : '')) + '</span></button>';
  }
  function weekDue(x) {
    var bj = bookedFor(x);
    return '<button type="button" class="vchip vwk ' + (x.u || '') + (x.sched ? ' sch' : '') + '" data-vdrag="due" data-vveh="' + x.v.id + '" data-vdate="' + x.date + '" data-vkey="' + (x.key || '') + '" title="' + esc(x.v.reg + ' · ' + x.long + ' due ' + WS.dateUK(x.date) + (x.op ? ' · ' + x.op.name : '')) + '">' +
      '<span class="wk1"><b>' + (x.v.reg && WS.fleetLead ? WS.fleetLead(x.v) : '') + esc(vehId(x.v)) + (x.v.reg && WS.fleetTag ? WS.fleetTag(x.v) : '') + '</b></span>' +
      '<span class="wk2">' + esc(x.kind) + ' due</span>' +
      '<span class="wk4">' + esc(x.op ? WS.shortName(x.op.name) : '') + '</span>' +
      '<span class="wk5">' + (bj ? 'Booked ' + esc(bj.no) + ', ' + esc(WS.dayLabel(bj.date)) : 'Not booked') + '</span></button>';
  }
  /* the Day planner's Week (planweek.js): this week grid for any week, every customer, with the hours booked on each job */
  var SHOWH = false;
  O.vcalWeekHtml = function (w0) {
    var wk = O.vcal.week, c = O.vcal.cust; O.vcal.week = w0; O.vcal.cust = ''; SHOWH = true;
    try { return weekHtml(); } finally { O.vcal.week = wk; O.vcal.cust = c; SHOWH = false; }
  };
  function weekHtml() {
    var T = WS.day(0), w0 = O.vcal.week || WS.weekStartOf(T), w1 = WS.isoAdd(w0, 6);
    var items = WS.dueBetween(w0, w1).filter(calOk), byDay = {};
    items.forEach(function (x) { (byDay[x.date] = byDay[x.date] || []).push(x); });
    var h = '<div class="vcal-week">';
    for (var d = w0; d <= w1; d = WS.isoAdd(d, 1)) {
      var list = byDay[d] || [], bk = bookedOn(d), cap = WS.dayCapacity(d);
      /* the Day planner's Week (review 9 Dec): a job carried over from before this week, still being worked on, shows on today */
      var carry = SHOWH && d === T && WS.carriedNow ? WS.state.jobs.filter(function (j) { return j.vehicleId && j.date < w0 && jobOk(j) && WS.carriedNow(j); }) : [];
      h += '<div class="vw-col' + (d === T ? ' today' : '') + (cap.closed ? ' wkend' : '') + '" data-vday="' + d + '"><div class="vw-h"><button type="button" class="vc-dn wk" data-vplan="' + d + '" title="Open in the day planner">' + esc(WS.dayLabel(d)) + '</button>' +
        '<span>' + (cap.closed ? 'Closed' : WS.dur(cap.free) + ' free') + '</span>' +
        // who is off that day (holiday, sick)
        (cap.closed || !WS.offHours ? '' : (function () { var off = (WS.state.settings.fitters || []).filter(function (f) { return WS.offHours(f.id, d) > 0; });
          return off.length ? '<span class="muted sm" style="display:block;color:var(--warn)" data-voff="' + d + '">' + esc(off.map(function (f) { return f.name.split(' ')[0]; }).join(', ')) + ' off</span>' : ''; })()) + '</div>' +
        carry.map(function (j) { var h = weekJob(j).replace('class="vchip bk vwk', 'data-vcarry="1" class="vchip bk vwk'), at = h.lastIndexOf('</button>'); return h.slice(0, at) + '<span class="sm" style="display:block;font-weight:800">Carried over from ' + esc(WS.dayLabel(j.date)) + '</span></button>'; }).join('') +
        (list.length || bk.length || carry.length ? bk.slice().sort(function (p, q) { return (startOf(p) || '99').localeCompare(startOf(q) || '99'); }).map(weekJob).join('') +
          list.map(weekDue).join('') : '<div class="vw-none">' + (cust0() ? 'Nothing for ' + esc(cust(cust0())) : 'Nothing due') + '</div>') + '</div>';
    }
    return h + '</div>';
  }
  function listHtml() {
    var T = WS.day(0), end = WS.isoAdd(T, 90), items = WS.dueBetween(T, end, true).filter(dueOk), byDay = {};
    items.forEach(function (x) { (byDay[x.date] = byDay[x.date] || { due: [], jobs: [] }).due.push(x); });
    WS.state.jobs.forEach(function (j) {
      if (!j.vehicleId || !j.date || j.date > end || !jobOk(j)) return;
      if (j.date < T && (j.status === 'done' || j.date < WS.isoAdd(T, -14))) return;   // the past: only the last two weeks of unfinished bookings
      (byDay[j.date] = byDay[j.date] || { due: [], jobs: [] }).jobs.push(j);
    });
    var strip = '<div class="vl-strip" aria-label="Drag onto a day">';
    for (var d = T, k = 0; k < 28; d = WS.isoAdd(d, 1), k++) {
      var p = WS.parse(d);
      strip += '<button type="button" class="vl-pill' + (d === T ? ' today' : '') + (p.getDay() === 0 || p.getDay() === 6 ? ' wkend' : '') + '" data-vday="' + d + '" data-vplan="' + d + '">' +
        '<span>' + p.toLocaleDateString('en-GB', { weekday: 'short' }) + '</span><b>' + p.getDate() + '</b></button>';
    }
    strip += '</div>';
    var days = Object.keys(byDay).sort();
    if (!days.length) return strip + O.empty(cust0() ? 'Nothing due or booked for ' + cust(cust0()) + ' in the next 90 days.' : 'Nothing due or booked in the next 90 days.');
    var rows = days.map(function (dd) {
      var g = byDay[dd], st = WS.dueState(dd);
      return '<tr class="vl-day" data-vday="' + dd + '"><td colspan="4"><button type="button" class="vc-dn" data-vplan="' + dd + '">' + esc(WS.dayLabel(dd)) + '</button>' +
          (dd < T ? ' <span class="muted sm">' + esc(st.label) + '</span>' : '') + '</td></tr>' +
        g.due.map(function (x) {
          var s2 = WS.dueState(x.date);
          return '<tr class="click" data-vdrag="due" data-vday="' + dd + '" data-vveh="' + x.v.id + '" data-vdate="' + x.date + '" data-vkey="' + (x.key || '') + '"><td><span class="reg">' + esc(x.v.reg) + '</span> <span class="muted sm hide-sm">' + esc(x.v.make + ' ' + x.v.model) + '</span></td>' +
            '<td>' + esc(x.kind) + ' due</td><td class="hide-sm">' + esc(x.op ? x.op.name : '') + '</td><td>' + O.pill(s2.label, x.u || '') + '</td></tr>';
        }).join('') +
        g.jobs.map(function (j) {
          var v = WS.vehicle(j.vehicleId), op = WS.operator(j.operatorId), lock = WS.jobLock ? WS.jobLock(j) : '';
          return '<tr class="click vl-job' + (lock ? ' vlock' : '') + '" data-vdrag="job" data-vday="' + dd + '" data-vjob="' + j.id + '" data-vdate="' + j.date + '"><td><span class="reg">' + esc(v ? v.reg : '') + '</span> <span class="muted sm hide-sm">' + esc(j.no) + '</span></td>' +
            '<td>' + esc(j.type) + ' booked</td><td class="hide-sm">' + esc(op ? op.name : '') + '</td><td>' + (lock ? O.pill('Locked: ' + lock, '') : O.pill(j.fitterId ? 'Planned' : 'Not planned yet', j.fitterId ? 'ok' : '')) + '</td></tr>';
        }).join('');
    }).join('');
    return strip + '<div class="tablewrap"><table class="tbl vl-tbl"><thead><tr><th>Vehicle</th><th>What</th><th class="hide-sm">Operator</th><th>When</th></tr></thead><tbody>' + rows + '</tbody></table></div>';
  }
  function navTitle() {
    var v = view(), T = WS.day(0);
    if (v === 'month') { var m0 = O.vcal.month || WS.monthStart(T); return WS.parse(m0).toLocaleDateString('en-GB', { month: 'long', year: 'numeric' }); }
    if (v === 'week') { var w0 = O.vcal.week || WS.weekStartOf(T); return 'Week of ' + WS.dayLabel(w0); }
    return 'Overdue and the next 90 days';
  }

  function custPicker() {
    var c = cust0(), o = c ? WS.operator(c) : null;
    return '<div class="vcf" id="vcCust"><button type="button" class="btn alt sm vcf-btn' + (o ? ' on' : '') + '" id="vcCustBtn" aria-haspopup="listbox" aria-expanded="false">' +
      '<span class="vcf-l">Customer</span><b>' + esc(o ? WS.shortName(o.name) : 'All customers') + '</b><span class="vcf-c" aria-hidden="true">▾</span></button>' +
      (o ? '<button type="button" class="vcf-x" id="vcCustX" aria-label="Show all customers" title="Show all customers">&times;</button>' : '') +
      '<div class="vcf-pop" id="vcCustPop" hidden><input class="in" id="vcCustQ" type="search" placeholder="Search customers" autocomplete="off" spellcheck="false" aria-label="Search customers">' +
      '<div class="vcf-list" id="vcCustList" role="listbox" aria-label="Customers"></div></div></div>';
  }
  function wirePicker() {
    var btn = $('vcCustBtn'), pop = $('vcCustPop'), q = $('vcCustQ'), box = $('vcCustList');
    if (!btn) return;
    var T = WS.day(0), n = {}, hi = 0, rows = [];
    WS.dueBetween(WS.isoAdd(T, -30), WS.isoAdd(T, 30), true).forEach(function (x) { var id = x.op ? x.op.id : x.v.operatorId; if (id) n[id] = (n[id] || 0) + 1; });
    var ops = WS.pickOps(O.vcal && O.vcal.op).slice().sort(function (a, b) { return String(a.name || '').localeCompare(String(b.name || '')); });
    function paint() {
      var t = q.value.trim().toLowerCase();
      rows = [{ id: '', name: 'All customers' }].concat(ops.filter(function (o) {
        return !t || String(o.name || '').toLowerCase().indexOf(t) >= 0 || String(o.contact || '').toLowerCase().indexOf(t) >= 0;
      }));
      if (t) rows.shift();
      if (hi >= rows.length) hi = rows.length - 1;
      if (hi < 0) hi = 0;
      box.innerHTML = rows.length ? rows.slice(0, 200).map(function (o, i) {
        return '<button type="button" role="option" class="vcf-o' + (i === hi ? ' hi' : '') + (o.id === cust0() ? ' sel' : '') + '" data-vcust="' + esc(o.id) + '" aria-selected="' + (o.id === cust0()) + '">' +
          '<span>' + esc(o.name) + '</span>' + (o.id && n[o.id] ? '<em>' + n[o.id] + ' due</em>' : '') + '</button>';
      }).join('') : '<div class="vcf-none">No customer matches that.</div>';
      box.querySelectorAll('[data-vcust]').forEach(function (b) { b.onclick = function (e) { e.stopPropagation(); pick(b.dataset.vcust); }; });
      var h = box.querySelector('.hi'); if (h && h.scrollIntoView) h.scrollIntoView({ block: 'nearest' });
    }
    function open(on) {
      pop.hidden = !on; btn.setAttribute('aria-expanded', String(on));
      if (on) { q.value = ''; hi = 0; paint(); setTimeout(function () { q.focus(); }, 0); document.addEventListener('pointerdown', away, true); }
      else document.removeEventListener('pointerdown', away, true);
    }
    function away(e) { if (!e.target.closest || !e.target.closest('#vcCust')) open(false); }
    function pick(id) { open(false); setCust(id); O.render(); }
    btn.onclick = function (e) { e.stopPropagation(); open(pop.hidden); };
    q.oninput = function () { hi = 0; paint(); };
    q.onkeydown = function (e) {
      if (e.key === 'ArrowDown') { e.preventDefault(); hi = Math.min(rows.length - 1, hi + 1); paint(); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); hi = Math.max(0, hi - 1); paint(); }
      else if (e.key === 'Enter') { e.preventDefault(); if (rows[hi]) pick(rows[hi].id); }
      else if (e.key === 'Escape') { e.preventDefault(); open(false); btn.focus(); }
    };
    if ($('vcCustX')) $('vcCustX').onclick = function (e) { e.stopPropagation(); setCust(''); O.render(); };
  }
  /* click an empty space on a day: Book in, with that date and the customer already filled */
  function bookOn(d) {
    if (d < WS.day(0)) { WS.toast(WS.dayLabel(d) + ' has gone. Pick today or a day ahead to book in.', 'bad'); return; }
    O.bookinDraft = { date: d, op: cust0() || '' };
    O.go('bookin');
  }
  O.vcalBookOn = bookOn;

  S.vcal = function () {
    var P = O.vcalPrompts(), v = view();
    var bookings = WS.portalBookings().filter(function (j) { return j.date >= WS.day(0); });
    return O.head('Vehicle calendar', 'Every PMI, MOT, brake test, tacho and LOLER date across the fleet',
      '<button class="btn alt" id="vcFind">Find a job</button><button class="btn alt" id="vcPlan">Day planner</button>' + (O.canOverrideLog && O.canOverrideLog() ? '<button class="btn alt" id="vcOvLog">Override log</button>' : '') +
      '<button class="btn" id="vcMail">Email customers with work due</button>') +
      '<div class="vprompts">' + P.lines.map(function (l) {
        return '<button type="button" class="vp ' + l.cls + '" data-vp="' + l.go + '"><span class="vp-k">' + esc(l.k) + '</span><span class="vp-t">' + esc(l.t) + '</span></button>';
      }).join('') + '</div>' +
      (P.ops.length ? '<div class="card tight vops"><div class="vops-h">By customer, next 30 days</div><ul>' + P.ops.map(function (o) {
        return '<li><span class="vo-dot ' + (o.first.u || '') + '"></span>' + esc(o.t) + '</li>';
      }).join('') + '</ul></div>' : '') +
      (bookings.length ? '<div class="card tight vbook"><div class="vops-h">Booked in by customers on the portal</div><ul>' + bookings.slice(0, 6).map(function (j) {
        return '<li data-vjob="' + j.id + '"><span class="vo-dot go"></span>' + esc(WS.bookingLine(j)) + '</li>';
      }).join('') + '</ul></div>' : '') +
      '<div class="card vcal"><div class="vc-bar">' + custPicker() +
      '<div class="seg" role="radiogroup" aria-label="View">' + [['month', 'Month'], ['week', 'Week'], ['list', 'List']].map(function (x) {
        return '<button type="button" role="radio" data-vview="' + x[0] + '" aria-checked="' + (v === x[0]) + '"' + (v === x[0] ? ' class="on"' : '') + '>' + x[1] + '</button>';
      }).join('') + '</div>' +
      '<div class="vc-nav">' + (v === 'list' ? '' : '<button type="button" class="btn alt sm" id="vcPrev" aria-label="Back">‹</button>') +
      '<b id="vcTitle">' + esc(navTitle()) + '</b>' +
      (v === 'list' ? '' : '<button type="button" class="btn alt sm" id="vcNext" aria-label="Forward">›</button><button type="button" class="btn alt sm" id="vcToday">Today</button>') + '</div>' +
      '<div class="vc-key">' + (v === 'week' ? '<span><i class="st-done"></i>Done</span><span><i class="st-prog"></i>In progress</span><span><i class="st-wait"></i>Booked or waiting</span><span><i class="due"></i>Due, not booked</span><span><i class="lk"></i>Locked</span>'
        : '<span><i class="bad"></i>Overdue</span><span><i class="warn"></i>Next 7 days</span><span><i></i>Later</span><span><i class="bk"></i>Booked</span>') + '<span class="vc-hint">Drag a booking or anything due onto another day. Click an empty space on a day to book in.</span></div></div>' +
      (v === 'month' ? monthHtml() : v === 'week' ? weekHtml() : listHtml()) + '</div>';
  };

  function dayModal(iso) {
    var list = WS.dueBetween(iso, iso).filter(calOk), bk = bookedOn(iso);
    O.modal(WS.dayLabel(iso), '<div class="vday-list">' + list.map(function (x) { return chip(x); }).join('') + bk.map(bookedChip).join('') + '</div>',
      iso >= WS.day(0) ? 'Book in on this day' : null, iso >= WS.day(0) ? function () { O.closeModal(); bookOn(iso); } : null);
    wireChips(document.querySelector('.modal'));
  }
  /* click a vehicle that is due: email the customer, call them, or open the vehicle */
  O.vcalActMail = function (vid, pmiDate) { var f = O.vcalBookedFor; O.vcalBookedFor = bookedFor = function () { return null; }; try { return O.vcalAct(vid, pmiDate); } finally { O.vcalBookedFor = bookedFor = f; } };
  O.vcalAct = function (vid, pmiDate) {
    var v = WS.vehicle(vid); if (!v) return;
    var op = WS.operator(v.operatorId) || {}, S2 = WS.state.settings, T = WS.day(0);
    var due = WS.DUE_KINDS.map(function (k) { return { k: k, d: v[k.key] }; })
      .filter(function (x) { return x.d && WS.daysBetween(T, x.d) <= 60 && !(v.compSkip && v.compSkip[x.k.key] && v.compSkip[x.k.key].date === x.d); })
      .sort(function (a, b) { return a.d < b.d ? -1 : 1; });
    if (pmiDate) due = due.filter(function (x) { return x.k.key !== 'nextPmi'; }).concat([{ k: WS.DUE_KINDS.filter(function (k) { return k.key === 'nextPmi'; })[0], d: pmiDate }]).sort(function (a, b) { return a.d < b.d ? -1 : 1; });   // opened on a day in the plan: that day (21 Dec)
    var dueTx = due.map(function (x) { return x.k.label + ' ' + WS.parse(x.d).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' }); });
    var joined = dueTx.length > 1 ? dueTx.slice(0, -1).join(', ') + ' and ' + dueTx[dueTx.length - 1] : (dueTx[0] || 'work');
    var first = String(op.contact || '').split(' ')[0] || 'there';
    /* not doing it: the same Not doing this one as the Compliance planner, or the whole vehicle off the road */
    var can = O.compSkip && WS.dueItemsAll ? WS.dueItemsAll(183).filter(function (i) { return i.vehicle === v && !(WS.compSkipped && WS.compSkipped(i)); }) : [];
    var skips = due.filter(function (x) { return can.some(function (i) { return i.key === x.k.key && i.date === x.d; }); });
    var notDoing = v.vor ? '' : '<div class="vact" id="vaNot" style="margin-top:12px"><div><b>Not doing it?</b><div class="muted sm">Takes it off the calendar. Nothing is deleted.</div></div>' +
      '<div style="display:flex;flex-wrap:wrap;gap:6px;justify-content:flex-end">' + skips.map(function (x) {
        return '<button type="button" class="btn alt sm" data-vaskip="' + esc(x.k.key) + '">Not doing this ' + esc(x.k.label) + '</button>';
      }).join('') + '<button type="button" class="btn alt sm" id="vaVor">Off the road</button></div></div>';
    /* already booked in for this one (21 Dec): the booking leads, no email offered first; the email stays one tap away */
    var bkj = (function () {
      if (pmiDate) return bookedFor({ v: v, key: 'nextPmi', kind: WS.DUE_SHORT ? WS.DUE_SHORT.nextPmi : 'PMI', date: pmiDate, sched: pmiDate !== v.nextPmi });
      return due.map(function (x) { return bookedFor({ v: v, key: x.k.key, kind: x.k.label, date: x.d }); }).filter(Boolean)[0] || null;
    })();
    var linkable = O.compLink && WS.compOpenJobs && WS.compOpenJobs(v).length ? can.filter(function (i) { return !(i.skip || (v.compSkip && v.compSkip[i.key] && v.compSkip[i.key].date === i.date)); }) : [];
    if (notDoing && linkable.length) notDoing = notDoing.replace('<button type="button" class="btn alt sm" id="vaVor">', linkable.map(function (i) { return '<button type="button" class="btn sm" data-valink="' + esc(i.key) + '">Already booked in: ' + esc(i.kind) + '</button>'; }).join('') + '<button type="button" class="btn alt sm" id="vaVor">');
    var link = location.origin + location.pathname.replace(/[^/]*$/, '') + 'portal#' + (op.id || '');
    var body = 'Hi ' + first + ',\n\n' + v.reg + ' is due its ' + joined + '. ' + (window.NB ? 'Reply to this email or give us a call and we will book it in.' : 'Pick a day to send it in here: ' + link +
      '\n\nOr just reply to this email and we will book it for you.') + '\n\nThanks,\n' + WS.shortName(S2.name);
    var m = O.modal(v.reg + ' · ' + (op.name || ''),
      (bkj ? '<div class="flagbox" id="vaBooked" style="margin-bottom:12px;font-size:17px;background:var(--ok-l,#e8f5ec);border-color:var(--ok,#1a7f37)"><b style="font-size:19px">Already booked in: ' + esc(bkj.no) + '</b>, ' + esc(WS.dayLabel(bkj.date)) + ' (' + esc(WS.statusLabel ? WS.statusLabel(bkj.status) : bkj.status) + ').' +
        '<div class="muted sm" style="margin-top:4px">No email needed. It comes off this list when that job is done.</div><div style="margin-top:8px"><button type="button" class="btn" id="vaJob">Open ' + esc(bkj.no) + '</button> <button type="button" class="lnk" id="vaMail">Email them anyway</button></div></div>' : '') +
      '<div id="vaMailBox"' + (bkj ? ' hidden' : '') + '>' +
      '<div class="muted sm" style="margin-bottom:10px">Due: <b style="color:var(--ink)">' + esc(joined) + '</b></div>' +
      '<div class="vact"><div><b>' + esc(op.contact || '') + '</b><div class="muted sm">' + esc(op.email || '') + ' · ' + esc(op.phone || '') + '</div></div>' +
      '<a class="btn alt sm" href="tel:' + esc(String(op.phone || '').replace(/\s/g, '')) + '" id="vaCall">Call ' + esc(first) + '</a></div>' +
      '<label class="f" style="margin-top:12px"><span class="lb">Email to ' + esc(op.email || '') + '</span>' +
      '<textarea class="in" id="vaBody" rows="7">' + esc(body) + '</textarea></label></div>' +
      (pmiDate ? '<div class="vact" style="margin-top:12px"><div><b>Inspection booked for ' + esc(WS.dayLabel(pmiDate)) + '</b><div class="muted sm">Every ' + (WS.pmiWeeksOf ? WS.pmiWeeksOf(v) : (v.pmiWeeks || 6)) + ' weeks. Move this one to fit the diary.</div></div>' +
        '<input class="in" type="date" id="vaMove" value="' + pmiDate + '" style="width:auto;padding:5px 8px"></div>' : '') +
      notDoing +
      '<div class="inline" style="margin-top:4px"><button type="button" class="lnk" id="vaOpen">Open the vehicle file</button></div>',
      bkj ? null : window.NB && O.sendYourself ? 'Send it from my email' : 'Send the email', bkj ? null : function () {
        if (window.NB && O.sendYourself) { var tx = $('vaBody').value; O.closeModal(); O.sendYourself(op, v.reg + ' is due', tx); return; }
        WS.notify(op.contact + ', ' + op.name, 'Email', v.reg + ' is due', $('vaBody').value, 'message');
        WS.save();
        O.closeModal();
        WS.toast('Email to ' + (op.contact || op.name) + ' logged in Alerts. Sending switches on with your email set-up.', 'ok');
      });
    $('vaOpen').onclick = function () { O.closeModal(); O.vehicleFile(vid); };
    if ($('vaJob')) $('vaJob').onclick = function () { O.closeModal(); if (O.jobCard) O.jobCard(bkj.id); };
    if ($('vaMail')) $('vaMail').onclick = function () { O.closeModal(); var m2 = O.vcalActMail(vid, pmiDate); return m2; };
    m.querySelectorAll('[data-valink]').forEach(function (b) { b.onclick = function () { O.closeModal(); O.compLink(vid, b.dataset.valink); }; });
    m.querySelectorAll('[data-vaskip]').forEach(function (b) { b.onclick = function () { O.closeModal(); O.compSkip(vid, b.dataset.vaskip); }; });
    if ($('vaVor')) $('vaVor').onclick = function () {
      if (!confirm('Mark ' + v.reg + ' off the road?\n\nEverything due on it comes off the calendar, the planner and the counts. Nothing is deleted. Put it back on the road from its vehicle file and its dates come straight back.')) return;
      v.vor = true;
      WS.save(); O.closeModal(); O.render();
      WS.toast(v.reg + ' marked off the road. Its dates are off the calendar.', 'ok');
    };
    if ($('vaMove')) $('vaMove').onchange = function () {
      var nd = this.value; if (!nd || nd === pmiDate) return;
      var sch = WS.pmiSchedule ? WS.pmiSchedule(v, 6) : [], hit = sch.filter(function (x) { return x.date === pmiDate; })[0];
      if (!hit || hit.k === 0) v.nextPmi = nd; else { v.pmiMoves = v.pmiMoves || {}; v.pmiMoves[hit.k] = nd; }
      WS.save(); O.closeModal(); O.render();
      WS.toast(v.reg + ' inspection moved to ' + WS.dayLabel(nd) + '. The customer email moves with it.', 'ok');
    };
    $('vaCall').onclick = function () { WS.toast('Calling ' + op.contact + ' on ' + op.phone + '.', 'ok'); };
    return m;
  };
  O.vcalWireChips = function (root) { wireChips(root); };
  function wireChips(root) {
    (root || document).querySelectorAll('[data-vveh]').forEach(function (b) {
      b.onclick = function (e) { e.stopPropagation(); if (O.vdragJust && O.vdragJust()) return; O.closeModal(); O.vcalAct(b.dataset.vveh, b.dataset.vkey === 'nextPmi' ? b.dataset.vdate : ''); };
    });
    (root || document).querySelectorAll('[data-vjob]').forEach(function (b) {
      b.onclick = function (e) { e.stopPropagation(); if (O.vdragJust && O.vdragJust()) return; O.closeModal(); if (O.jobCard) O.jobCard(b.dataset.vjob); };
    });
  }

  W.vcal = function () {
    var T = WS.day(0);
    wireChips();
    document.querySelectorAll('[data-vview]').forEach(function (b) { b.onclick = function () { setView(b.dataset.vview); O.render(); }; });
    document.querySelectorAll('[data-vmore]').forEach(function (b) { b.onclick = function (e) { e.stopPropagation(); dayModal(b.dataset.vmore); }; });
    /* an empty space on a day books in on that day; on a phone the chips are just marks, so a day with work opens its list */
    document.querySelectorAll('.vcal-grid .vc-day, .vcal-week .vw-col').forEach(function (c) {
      c.onclick = function (e) {
        if (O.vdragJust && O.vdragJust()) return;
        if (e.target.closest && e.target.closest('button, a, input, select, .vchip')) return;
        if (c.classList.contains('vc-day') && window.innerWidth <= 700 && c.querySelector('.vchip')) { dayModal(c.dataset.vday); return; }
        bookOn(c.dataset.vday);
      };
    });
    wirePicker();
    var step = function (dir) {
      if (view() === 'month') { var d = WS.parse(O.vcal.month || WS.monthStart(T)); d.setMonth(d.getMonth() + dir); O.vcal.month = WS.monthStart(WS.iso(d)); }
      else O.vcal.week = WS.isoAdd(O.vcal.week || WS.weekStartOf(T), 7 * dir);
      O.render();
    };
    if ($('vcPrev')) $('vcPrev').onclick = function () { step(-1); };
    if ($('vcNext')) $('vcNext').onclick = function () { step(1); };
    if ($('vcToday')) $('vcToday').onclick = function () { O.vcal.month = null; O.vcal.week = null; O.render(); };
    document.querySelectorAll('[data-vp]').forEach(function (b) {
      b.onclick = function () {
        var g = b.dataset.vp;
        if (g === 'overdue') setView('list');
        else if (g === 'week') { setView('week'); O.vcal.week = null; }
        else if (g === 'month') { setView('month'); O.vcal.month = null; }
        else if (g === 'next') { setView('month'); O.vcal.month = WS.isoAdd(WS.monthEnd(T), 1); }
        O.render();
      };
    });
    $('vcMail').onclick = O.vcalEmail;
    $('vcPlan').onclick = function () { O.openPlanner(WS.day(0)); };
    $('vcFind').onclick = function () { O.findJob(); };
    if ($('vcOvLog')) $('vcOvLog').onclick = function () { O.overrideLog(); };
    document.querySelectorAll('[data-vplan]').forEach(function (b) {
      b.onclick = function (e) { e.stopPropagation(); if (O.vdragJust && O.vdragJust()) return; O.openPlanner(b.dataset.vplan); };
    });
    if (O.vdragInit) O.vdragInit(document.querySelector('.card.vcal'));
  };

  /* ---------------- email every customer with work due ---------------- */
  var PERIODS = [['14', 'Overdue and the next 14 days'], ['week', 'This week'], ['30', 'Next 30 days'], ['month', 'Rest of this month'], ['next', 'Next month']];
  function periodRange(p) {
    var T = WS.day(0);
    if (p === 'week') return [T, WS.isoAdd(WS.weekStartOf(T), 6), false];
    if (p === '30') return [T, WS.isoAdd(T, 30), false];
    if (p === 'month') return [T, WS.monthEnd(T), false];
    if (p === 'next') { var n = WS.isoAdd(WS.monthEnd(T), 1); return [n, WS.monthEnd(n), false]; }
    return [T, WS.isoAdd(T, 14), true];
  }
  O.vcalDrafts = function (p) {
    var r = periodRange(p), items = WS.dueBetween(r[0], r[1], r[2]), byOp = {};
    items.forEach(function (x) { if (x.op) (byOp[x.op.id] = byOp[x.op.id] || []).push(x); });
    var S2 = WS.state.settings, link = location.origin + location.pathname.replace(/[^/]*$/, '') + 'portal#';
    return Object.keys(byOp).map(function (id) {
      var op = WS.operator(id), list = byOp[id];
      var regs = {}; list.forEach(function (x) { (regs[x.v.reg] = regs[x.v.reg] || []).push(x.kind + ' ' + WS.parse(x.date).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })); });
      var parts = Object.keys(regs).map(function (r) { return r + ' (' + regs[r].join(', ') + ')'; });
      var joined = parts.length > 1 ? parts.slice(0, -1).join(', ') + ' and ' + parts[parts.length - 1] : parts[0];
      var first = String(op.contact || '').split(' ')[0] || 'there';
      return {
        op: op, n: list.length, vehicles: Object.keys(regs).length,
        subject: 'Work due on your vehicles',
        body: 'Hi ' + first + ',\n\nYour vehicle' + (parts.length > 1 ? 's ' : ' ') + joined + (parts.length > 1 ? ' are' : ' is') + ' due. ' +
          (window.NB ? 'Reply to this email or give us a call and we will book ' + (parts.length > 1 ? 'them' : 'it') + ' in.' : 'Pick a day to send ' + (parts.length > 1 ? 'them' : 'it') + ' in: ' + link + op.id) + '\n\nThanks,\n' + WS.shortName(S2.name)
      };
    }).sort(function (a, b) { return b.n - a.n; });
  };
  O.vcalEmail = function () {
    var p = '14', own = !!(window.NB && O.sendYourself);
    var m = O.modal('Email customers with work due',
      '<div class="note" style="margin-bottom:14px">' + (own ? esc(WS.COMING_EMAIL) + ' Press Open in my email on each one.' : '<b>Demo.</b> Nothing is sent from here. On the real system each customer gets one email from the workshop\'s own address.') + '</div>' +
      '<label class="f"><span class="lb">Work due in</span><select class="in" id="veP">' + PERIODS.map(function (x) { return '<option value="' + x[0] + '">' + esc(x[1]) + '</option>'; }).join('') + '</select></label>' +
      '<div id="veList"></div>', own ? null : 'Send', null, 'wide');
    var send = m.querySelector('[data-ok]');
    function paint() {
      var d = O.vcalDrafts(p);
      if (own) {
        $('veList').innerHTML = d.length ? '<div class="muted sm" style="margin-bottom:8px">' + d.length + ' email' + (d.length === 1 ? '' : 's') + ', one per customer.</div>' +
          d.map(function (x, i) {
            return '<div class="vemail"><div class="vem-h" style="display:flex;gap:8px;align-items:center;flex-wrap:wrap"><b>' + esc(x.op.name) + '</b>' +
              '<span class="muted sm">' + esc(x.op.contact) + ' · ' + esc(x.op.email) + '</span>' +
              '<button type="button" class="btn sm" style="margin-left:auto" data-vemo="' + i + '">Open in my email</button></div>' +
              '<pre class="vem-b">' + esc(x.body) + '</pre></div>';
          }).join('') : O.empty('No customers have work due in that period.');
        m.querySelectorAll('[data-vemo]').forEach(function (b) {
          b.onclick = function () { var x = d[+b.dataset.vemo]; O.closeModal(); O.sendYourself(x.op, x.subject, x.body); };
        });
        return;
      }
      $('veList').innerHTML = d.length ? '<div class="muted sm" style="margin-bottom:8px">' + d.length + ' email' + (d.length === 1 ? '' : 's') + ', one per customer. Untick any you do not want to send.</div>' +
        d.map(function (x, i) {
          return '<div class="vemail"><label class="vem-h"><input type="checkbox" data-vem="' + i + '" checked><b>' + esc(x.op.name) + '</b>' +
            '<span class="muted sm">' + esc(x.op.contact) + ' · ' + esc(x.op.email) + '</span></label>' +
            '<pre class="vem-b">' + esc(x.body) + '</pre></div>';
        }).join('') : O.empty('No customers have work due in that period.');
      var count = function () { return m.querySelectorAll('[data-vem]:checked').length; };
      var label = function () { var n = count(); send.textContent = n ? 'Send ' + n + ' email' + (n === 1 ? '' : 's') : 'Send'; send.disabled = !n; };
      m.querySelectorAll('[data-vem]').forEach(function (c) { c.onchange = label; });
      label();
      send.onclick = function () {
        var picked = [].map.call(m.querySelectorAll('[data-vem]:checked'), function (c) { return d[+c.dataset.vem]; });
        if (!picked.length) return;
        picked.forEach(function (x) { WS.notify(x.op.contact + ', ' + x.op.name, 'Email', x.subject, x.body, 'message'); });
        WS.save();
        O.closeModal();
        WS.toast('Demo: ' + picked.length + ' email' + (picked.length === 1 ? '' : 's') + ' drafted, nothing was actually sent. They are in Alerts as a record.', 'ok');
      };
    }
    $('veP').onchange = function () { p = this.value; paint(); };
    paint();
  };

  /* Book in: what customers have booked themselves sits on top */
  var bookin0 = S.bookin, wbookin0 = W.bookin;
  S.bookin = function () {
    var html = bookin0();
    var list = WS.portalBookings().filter(function (j) { return j.date >= WS.day(0); });
    if (!list.length) return html;
    var card = '<div class="card vbook" id="bkPortal" style="max-width:720px"><div class="vops-h">Booked in by customers on the portal</div><ul>' + list.map(function (j) {
      return '<li data-vjob="' + j.id + '"><span class="vo-dot go"></span>' + esc(WS.bookingLine(j)) + (j.fitterId ? '' : ' · <span class="muted">not planned yet</span>') + '</li>';
    }).join('') + '</ul></div>';
    var at = html.indexOf('<div class="card"');
    return at < 0 ? html + card : html.slice(0, at) + card + html.slice(at);
  };
  W.bookin = function () { if (wbookin0) wbookin0(); var r = document.getElementById('bkPortal'); if (r) wireChips(r); };

  /* ---------------- bookings from the portal, live in this browser ---------------- */
  var SEEN = 'noble:bookSeen';
  function seen() { try { return JSON.parse(sessionStorage.getItem(SEEN) || '[]'); } catch (e) { return []; } }
  function setSeen(a) { try { sessionStorage.setItem(SEEN, JSON.stringify(a)); } catch (e) { } }
  O.watchBookings = function () {
    var known = seen();
    if (!known.length) setSeen(WS.portalBookings().map(function (j) { return j.id; }).concat(['_']));
    WS.onChange(function () {
      var k = seen(), fresh = WS.portalBookings().filter(function (j) { return k.indexOf(j.id) < 0; });
      if (!fresh.length) return;
      setSeen(k.concat(fresh.map(function (j) { return j.id; })));
      fresh.forEach(function (j) { WS.toast(WS.bookingLine(j) + '.', 'ok'); });
    });
    /* a customer approves or declines extra work on the portal: it pops up here */
    var AS = 'noble:apprSeen';
    var aseen = function () { try { return JSON.parse(sessionStorage.getItem(AS) || 'null'); } catch (e) { return null; } };
    var setA = function (a) { try { sessionStorage.setItem(AS, JSON.stringify(a)); } catch (e) { } };
    var decided = function () { return WS.state.approvals.filter(function (a) { return (a.status === 'Approved' || a.status === 'Declined') && a.decidedAt; }); };
    if (!aseen()) setA(decided().map(function (a) { return a.id; }));
    WS.onChange(function () {
      var k = aseen() || [], fresh = decided().filter(function (a) { return k.indexOf(a.id) < 0; });
      if (!fresh.length) return;
      setA(k.concat(fresh.map(function (a) { return a.id; })));
      fresh.forEach(function (a) {
        var v = WS.vehicle(a.vehicleId), op = WS.operator((v || {}).operatorId), yes = a.status === 'Approved';
        WS.toast('Extra work ' + (yes ? 'approved' : 'declined') + ' by ' + (a.decidedBy || 'the customer') +
          (op ? ', ' + WS.shortName(op.name) : '') + ': ' + a.title + (v ? ' on ' + v.reg : '') + '.', yes ? 'ok' : 'bad');
      });
    });
  };
})();
