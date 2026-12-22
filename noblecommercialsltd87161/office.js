/* Office screens, part 1: home, day planner, live view, board, book in,
   vehicles and the job card. */
(function () {
  var $ = WS.$, esc = WS.esc, O = WS.O;
  var S = O.SCREENS, W = O.WIRE;
  var pill = O.pill, chip = O.chip, stat = O.stat, vehLine = O.vehLine, head = O.head, empty = O.empty;

  /* what needs George: Home's Needs you list and the bell panel share it */
  O.needsAlerts = function () {
    var T = WS.day(0), st = WS.state;
    var auth = st.approvals.filter(function (a) { return a.status === 'Sent'; }).length;
    var alerts = [];
    if (auth) alerts.push({ t: auth + ' job' + (auth > 1 ? 's' : '') + ' waiting on the customer to authorise extra work', go: 'approvals', cls: 'warn' });
    var dc = st.checks.filter(function (c) { return c.date === T && c.defects.length && !c.jobId; }).length;
    if (dc && WS.DRIVER_CHECKS !== false) alerts.push({ t: dc + ' driver defect report' + (dc > 1 ? 's' : '') + ' from this morning with no job card yet', go: 'checks', cls: 'bad' });
    var ls = WS.lowStock().length;
    if (ls) alerts.push({ t: ls + ' part' + (ls > 1 ? 's are' : ' is') + ' at or below the minimum stock level', go: 'stock', cls: 'warn' });
    var od = WS.dueItems(-1).length;
    if (od) alerts.push({ t: od + ' compliance item' + (od > 1 ? 's are' : ' is') + ' overdue across the fleet', go: 'compliance', cls: 'bad' });
    (WS.portalBookings ? WS.portalBookings() : []).filter(function (j) { return !j.fitterId && j.date >= T; }).slice(0, 3).forEach(function (j) {
      alerts.unshift({ t: WS.bookingLine(j), go: 'vcal', cls: 'go' });
    });
    if (O.followUpAlerts) O.followUpAlerts().forEach(function (a) { alerts.unshift(a); });
    if (!WS.XERO_LINK && !WS.xeroOk()) alerts.push({ t: WS.XERO_NOTE || 'Use Export CSV for Xero on Invoices', go: 'money', cls: 'go' });
    return alerts;
  };

  /* ============================ home ============================ */
  S.home = function () {
    var T = WS.day(0), st = WS.state, today = WS.jobsOn(T);
    var inProg = today.filter(function (j) { return j.status === 'in_progress'; }).length;
    var waiting = st.jobs.filter(function (j) { return j.status === 'waiting_parts'; }).length;
    var readyJobs = st.jobs.filter(function (j) { return j.status === 'done' && !j.invoiceId; }), ready = readyJobs.length;
    var readyVal = readyJobs.reduce(function (s2, j) { return s2 + (WS.quoteJob(j).net || 0); }, 0);
    var overduePmi = WS.liveVehicles().filter(function (v) { if (WS.isOldVeh(v)) return false; var d = WS.dueState(v.nextPmi); return d && d.days <= 7; }).length;
    var vor = WS.liveVehicles().filter(function (v) { return v.vor; }).length;
    var auth = st.approvals.filter(function (a) { return a.status === 'Sent'; }).length;

    var mStart = new Date(); mStart.setDate(1); mStart.setHours(0, 0, 0, 0);
    var hrs = 0, rev = 0;
    st.jobs.forEach(function (j) { if (WS.parse(j.date) >= mStart) hrs += WS.hoursOn(j); });
    st.invoices.forEach(function (i) { if (WS.parse(i.date) >= mStart) rev += i.net; });

    /* the day at a glance, by fitter */
    var fit = st.settings.fitters.map(function (f) {
      var plan = WS.dayPlan(f.id, T);
      var planned = plan.reduce(function (s2, j) { return s2 + (j.estHours || 0); }, 0);
      var doneH = plan.filter(function (j) { return j.status === 'done' || j.status === 'qc'; })
        .reduce(function (s2, j) { return s2 + WS.hoursOn(j); }, 0);
      var live = plan.filter(function (j) { return j.status === 'in_progress'; })[0];
      return { f: f, planned: planned, doneH: doneH, live: live, n: plan.length };
    });

    var feed = (st.notifications || []).slice(0, 5).map(function (n) {
      var ic = n.kind === 'approval' ? 'warn' : n.kind === 'ready' ? 'ok' : 'go';
      return '<li><div class="ic ' + ic + '">' + (n.channel.indexOf('WhatsApp') >= 0 ? '◎' : n.channel === 'SMS' ? '✉' : '@') + '</div>' +
        '<div style="min-width:0"><div class="t">' + esc(n.subject) + '</div>' +
        '<div class="s">' + esc(n.to) + ' · ' + esc(n.channel) + '</div></div>' +
        '<div class="w">' + esc(WS.timeUK(n.at)) + '</div></li>';
    }).join('');

    var alerts = O.needsAlerts();

    /* one HTML string per block; personalise.js lays them out in the order you chose */
    var blocks = {
      today: stat('In today', today.length, inProg + ' being worked on', '', 'board'),
      parts: stat('Waiting on parts', waiting, waiting ? 'see the parts list' : 'nothing held up', waiting ? 'warn' : '', 'stock'),
      ready: stat('Ready to invoice', ready, ready ? 'worth ' + WS.money0(readyVal) : 'all invoiced', ready ? 'ok' : '', 'invoices'),
      auth: stat('Needs authorising', auth, auth ? 'customer has not replied' : 'nothing pending', auth ? 'warn' : '', 'approvals'),
      pmi: stat('PMIs due this week', overduePmi, 'next 7 days', overduePmi ? 'warn' : '', 'compliance'),
      vor: stat('Off the road', vor, vor ? 'losing the operator money' : 'all running', vor ? 'bad' : 'ok', 'vehicles'),
      hours: stat('Hours this month', WS.hrs(hrs), 'clocked by the fitters', '', 'timesheets'),
      invoiced: stat('Invoiced this month', WS.money0(rev), 'before VAT', 'ok', 'invoices'),

      needs: alerts.length ? '<div class="card"><div class="ch"><h2>Needs you</h2></div>' +
        '<ul class="feed">' + alerts.map(function (a) {
          return '<li style="cursor:pointer" data-go="' + a.go + '"><div class="ic ' + a.cls + '">!</div>' +
            '<div><div class="t">' + esc(a.t) + '</div></div><div class="w">Open</div></li>';
        }).join('') + '</ul></div>' : '',

      fitters: '<div class="card"><div class="ch"><h2>The day by fitter</h2><div class="sp">' +
      '<button class="btn alt sm" data-go="live">Live view</button>' +
      '<button class="btn alt sm" data-go="planner">Day planner</button></div></div>' +
      '<div class="grid g4">' + fit.map(function (x) {
        var pctDone = x.planned ? Math.round(x.doneH / x.planned * 100) : 0;
        var cls = x.planned > x.f.dayHours ? 'bad' : x.planned >= x.f.dayHours - 0.5 ? 'warn' : 'ok';
        return '<div class="k" style="background:var(--soft);border:1px solid var(--line);border-radius:12px;padding:13px 14px">' +
          '<div style="display:flex;align-items:center;gap:9px">' +
          '<div class="av" style="width:28px;height:28px;border-radius:50%;background:var(--brand);color:#fff;display:grid;place-items:center;font-size:11px;font-weight:800">' + esc(O.initials(x.f.name)) + '</div>' +
          '<div style="min-width:0"><div style="font-weight:700;font-size:13.5px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">' + esc(x.f.name) + '</div>' +
          '<div class="muted sm">' + (x.live ? 'On ' + esc((WS.vehicle(x.live.vehicleId) || {}).reg || x.live.type) : x.n ? x.n + ' jobs today' : 'Nothing planned') + '</div></div></div>' +
          '<div class="cap"><i class="' + cls + '" style="width:' + Math.min(100, x.planned / x.f.dayHours * 100) + '%"></i></div>' +
          '<div class="muted sm" style="margin-top:6px">' + WS.dur(x.planned) + ' planned of ' + WS.dur(x.f.dayHours) + ' · ' + pctDone + '% done</div>' +
          '</div>';
      }).join('') + '</div></div>',

      messages: '<div class="card"><div class="ch"><h2>Last messages out</h2><div class="sp"><button class="btn alt sm" data-go="alerts">All activity</button></div></div>' +
      (feed ? '<ul class="feed">' + feed + '</ul>' : empty('Nothing sent yet today.')) + '</div>',

      next: '<div class="card"><div class="ch"><h2>Coming next</h2></div>' +
      '<div class="hint">Built and ready to switch on when you are:</div>' +
      '<ul class="feed" style="margin-top:8px">' +
      [['Telematics fault codes booking their own jobs', 'Read the fault off the vehicle and open a job card before it breaks down'],
       ['Pay by link on the invoice', 'Customer pays the bill before they collect'],
       ['Tyre and brake wear tracking', 'Predict the next change from the last three readings'],
       ['Multi site', 'Run a second workshop off the same system']].map(function (c) {
        return '<li><div class="ic go">+</div><div><div class="t">' + esc(c[0]) + '</div><div class="s">' + esc(c[1]) + '</div></div></li>';
      }).join('') + '</ul></div>'
    };

    return O.homeView((WS.greeting ? WS.greeting(WS.greetName ? WS.greetName() : '') : 'Good ' + (new Date().getHours() < 12 ? 'morning' : new Date().getHours() < 17 ? 'afternoon' : 'evening')) + '.',
      WS.dayName(T) + ' · ' + today.length + ' jobs on the board',
      '<button class="btn alt" data-go="planner">Plan the day</button><button class="btn" data-go="bookin">Book a vehicle in</button>',
      blocks);
  };
  W.home = function () { O.wireGo(); O.wireHome(); };

  /* ============================ day planner ============================ */
  S.planner = function () {
    var d = WS.day(O.planDay), st = WS.state, T = WS.day(0);
    var pool = WS.unplanned(d);
    var totalPlanned = 0, totalCap = 0;
    var cols = (WS.fitterSort ? WS.fitterSort(st.settings.fitters) : st.settings.fitters).map(function (f) {   // in the order set by dragging a name
      var plan = WS.dayPlan(f.id, d);
      var planned = plan.reduce(function (s2, j) { return s2 + (j.estHours || 0); }, 0);
      // off that day (holiday, sick): his hours come down, all day off means none
      var off = WS.timeOff ? WS.timeOff(f.id, d) : null;
      if (off && WS.offHours(f.id, d) > 0) f = Object.assign(Object.create(f), { dayHours: WS.capOn(f, d), _off: off });
      totalPlanned += planned; totalCap += f.dayHours;
      return { f: f, plan: plan, planned: planned, full: planned >= f.dayHours - 0.25 };
    });
    // fitters with time to spare first, a full day moves to the end of the row
    cols = cols.map(function (c, i) { c.i = i; return c; }).sort(function (a, b) { return (WS.fitterOrderSet && WS.fitterOrderSet() ? 0 : (a.full ? 1 : 0) - (b.full ? 1 : 0)) || a.i - b.i; });   // once an order is set by hand, it is kept
    var poolHours = pool.reduce(function (s2, j) { return s2 + (j.estHours || 0); }, 0);

    var rel = O.planDay === 0 ? 'Today, ' : O.planDay === 1 ? 'Tomorrow, ' : O.planDay === -1 ? 'Yesterday, ' : '';
    return head('Day planner', rel + WS.dayLong(d) + ' · tap a job to put it on a fitter, or drag it across on a laptop. Drag a name to move that fitter',
      '<button class="btn alt sm" id="pPrev" aria-label="Day before">‹</button>' +
      '<input class="in" type="date" id="pDate" value="' + d + '" aria-label="Pick a day" style="width:auto;flex:0 0 auto;padding:5px 8px;font-size:13px">' +
      '<button class="btn alt sm" id="pNext" aria-label="Day after">›</button>' +
      (O.planDay !== 0 ? '<button class="btn alt sm" id="pToday">Back to today</button>' : '') +
      (totalPlanned ? '<button class="btn alt sm" id="pClearAll">Clear the day</button>' : '') +
      '<button class="btn" id="pAuto">Suggest a plan</button>') +

      '<div class="grid g4" style="margin-bottom:16px">' +
      stat('Work planned', WS.hrs(totalPlanned), 'across ' + cols.length + ' fitters') +
      stat('Hours available', WS.hrs(totalCap), WS.dur(st.settings.dayHours) + ' each') +
      stat('Spare capacity', WS.hrs(Math.max(0, totalCap - totalPlanned)), totalPlanned > totalCap ? 'the day is overbooked' : 'room for more work',
        totalPlanned > totalCap ? 'bad' : totalCap - totalPlanned > 4 ? 'warn' : 'ok') +
      stat('Not planned yet', pool.length, WS.hrs(poolHours) + ' of work', pool.length ? 'warn' : 'ok') +
      '</div>' +

      '<div class="card tight" style="margin-bottom:14px"><div class="legend">' +
      '<b style="color:var(--ink)">Standard times</b>' +
      Object.keys(st.settings.standardTimes).slice(0, 7).map(function (k) {
        return '<span class="tag">' + esc(k) + ' <b>' + WS.hrs(st.settings.standardTimes[k]) + '</b></span>';
      }).join('') +
      '<span class="right"><button class="btn alt sm" data-go="settings">Change these</button></span>' +
      '</div></div>' +

      '<div class="card" id="poolCard"><div class="ch"><h2>Waiting to be planned</h2>' +
      '<div class="sp">' + (pool.length ? chip(WS.hrs(poolHours) + ' of work', 'warn') : chip('all planned', 'ok')) + '</div></div>' +
      '<div class="pool" data-drop="pool">' +
      (pool.length ? '<div style="display:grid;gap:8px;grid-template-columns:repeat(auto-fill,minmax(210px,1fr))">' +
        pool.map(function (j) { return pjob(j, true); }).join('') + '</div>'
        : '<div style="text-align:center;color:var(--muted);font-size:13px;padding:10px">Everything booked in for this day has a fitter against it.</div>') +
      '</div></div>' +

      (O.suggest && O.suggest.day === d ? sugBar() : '') +

      '<div class="plan">' + cols.map(function (c) {
        var over = c.planned > c.f.dayHours;
        var cls = over ? 'over' : c.planned >= c.f.dayHours - 0.5 ? 'full' : 'ok';
        var barCls = over ? 'bad' : c.planned >= c.f.dayHours - 0.5 ? 'warn' : 'ok';
        var lunched = false;
        return '<div class="fcol' + (c.full ? ' isfull' : '') + '" data-drop="' + c.f.id + '" data-fitter="' + c.f.id + '">' +
          '<div class="fh"><div class="n">' +
          '<div class="av">' + esc(O.initials(c.f.name)) + '</div>' +
          '<div style="min-width:0"><div class="nm">' + esc(c.f.name) + '</div><div class="ro">' + esc(c.f.role) + '</div>' + (WS.dayPill ? WS.dayPill(c.f, d) : '') + '</div>' +
          '<div class="sp"><div class="hh ' + cls + '">' + WS.hrs(c.planned) + '</div><div class="ro">of ' + c.f.dayHours + 'h</div></div>' +
          '</div><div class="capr"><div class="cap"><i class="' + barCls + '" style="width:' + (c.f.dayHours > 0 ? Math.min(100, c.planned / c.f.dayHours * 100) : c.planned ? 100 : 0) + '%"></i></div>' +
          (c.plan.length ? '<button class="clr" data-clear="' + c.f.id + '" title="Take the jobs that have not started off this day">Clear</button>' : '') + '</div></div>' +
          '<div class="fb">' +
          (c.plan.length ? c.plan.map(function (j, i) {
            var out = '';
            if (!lunched && j._planStart >= 12.5) { out += '<div class="lunch">Half hour break</div>'; lunched = true; }
            return out + pjob(j, false, i, c.plan.length);
          }).join('') : '') +
          sugFor(c.f.id).map(sugCard).join('') +
          slotsHtml(c) +
          (over ? '<div class="flagbox" style="margin:2px 0 8px">That is ' + WS.hrs(c.planned - c.f.dayHours) + ' more than ' + esc(c.f.name.split(' ')[0]) + ' has in the day.</div>' : '') +
          '</div></div>';
      }).join('') + '</div>';
  };

  /* the day as six slots: jobs fill them in order, the rest are drop targets showing the time left */
  var SLOTS = 6;
  function slotsHtml(c) {
    var used = c.plan.length + sugFor(c.f.id).length, left = Math.max(0, SLOTS - used);
    var free = Math.max(0, c.f.dayHours - c.planned), out = '';
    if (c.f._off && c.f.dayHours <= 0) return '<div class="pslot off" aria-hidden="true"><span>' + esc(c.f._off.kind === 'Holiday' ? 'On holiday' : c.f._off.kind === 'Sick' ? 'Off sick' : c.f._off.kind === 'College' ? 'At college' : 'Off') + '</span></div>';
    for (var k = 0; k < left; k++) {
      out += c.full
        ? '<div class="pslot off" aria-hidden="true"><span>Day full</span></div>'
        : '<div class="pslot" data-drop="' + c.f.id + '" data-slot="' + k + '"><span class="ps-plus">+</span><span class="ps-t">Drop a job here</span>' +
          (k === 0 ? '<span class="ps-f">' + WS.hrs(free) + ' free</span>' : '') + '</div>';
    }
    return out;
  }

  /* the same live status the live view shows: Complete with a tick, In progress with the running
     time, Waiting on parts */
  var PTICK = '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="vertical-align:-1px;margin-right:4px"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';
  function pstate(j, p) {
    var fin = j.status === 'done' || j.status === 'qc';
    if (fin) return '<span class="pill ok">' + PTICK + 'Complete</span>' + (p.actual ? '<span class="muted sm mono">' + WS.hhmm(p.actual) + '</span>' : '');
    if (p.running) return '<span class="pill go">In progress</span><span class="sm mono b" data-timer="' + j.id + '"' +
      (p.state === 'over' ? ' style="color:var(--bad)" title="Over the estimate by ' + WS.hhmm(p.over) + '"' : '') + '>' + WS.hms(p.actual * 3600000) + '</span>';
    if (j.status === 'waiting_parts') return '<span class="pill warn">Waiting on parts</span>' + (p.actual ? '<span class="muted sm mono">' + WS.hhmm(p.actual) + '</span>' : '');
    return pill(WS.statusLabel(j.status), WS.statusCls(j.status)) + (p.actual ? '<span class="muted sm mono">' + WS.hhmm(p.actual) + '</span>' : '');
  }
  function pjob(j, inPool, i, n) {
    var v = WS.vehicle(j.vehicleId), op = WS.operator(j.operatorId);
    var p = WS.jobProgress(j);
    var cls = j.status === 'done' || j.status === 'qc' ? 'ok'
      : j.status === 'in_progress' ? 'go'
      : j.status === 'waiting_parts' || j.status === 'waiting_auth' ? 'warn'
      : j.priority === 'high' ? 'bad' : '';
    return '<div class="pjob ' + cls + '" data-job="' + j.id + '">' +
      '<div class="t1">' +
      (inPool ? '' : '<span class="tm">' + WS.clockHM(j._planStart) + '</span>') +
      '<span class="rg">' + (v ? WS.fleetLead(v) : '') + esc(v ? v.reg : j.type) + (v ? WS.fleetTag(v) : '') + '</span>' +
      '<span class="es">' + WS.hrs(j.estHours) + '</span></div>' +
      '<div class="t2">' + (v ? esc(j.type) + (op ? ' · ' + esc(op.name) : '') : 'Internal work') + '</div>' +
      '<div class="t3">' + (inPool ? '' : WS.carriedChip(j, WS.day(O.planDay || 0))) + pstate(j, p) +
      (j.priority === 'high' ? chip('urgent', 'bad') : '') +
      (j.source && j.source !== 'Office' && j.source !== 'Vehicle calendar' ? chip(j.source === 'Customer portal' ? 'booked on the portal' : j.source, 'warn') : '') + '</div>' +   // George, 2 Dec: the Vehicle calendar tag read like it was not in the fitter's name
      (inPool ? '' : '<div class="hd">' +
        (i > 0 ? '<button data-up="' + j.id + '" title="Move up">▲</button>' : '') +
        (i < n - 1 ? '<button data-down="' + j.id + '" title="Move down">▼</button>' : '') +
        '<button data-un="' + j.id + '" title="Take off the day">✕</button></div>') +
      '</div>';
  }

  /* ---------- suggested plan ----------
     Reads the shop's own history: who is actually quicker at what, over how many
     jobs. It proposes, it never just does it. */
  function sugFor(fitterId) {
    if (!O.suggest) return [];
    return O.suggest.items.filter(function (x) { return x.fitterId === fitterId; });
  }

  function sugCard(x) {
    var j = WS.job(x.jobId), v = WS.vehicle(j.vehicleId);
    return '<div class="pjob sug" data-sug="' + j.id + '">' +
      '<div class="t1"><span class="tm">new</span>' +
      '<span class="rg">' + (v ? WS.fleetLead(v) : '') + esc(v ? v.reg : j.type) + (v ? WS.fleetTag(v) : '') + '</span>' +
      '<span class="es">' + WS.hrs(j.estHours) + '</span></div>' +
      '<div class="t2">' + esc(j.type) + '</div>' +
      '<div class="why">' + esc(x.reason) + '</div></div>';
  }

  function sugBar() {
    var n = O.suggest.items.length;
    if (!n) return '<div class="card tight sugbar"><b>Nothing left to suggest.</b> ' +
      '<span class="muted sm">Everything booked for this day already has a fitter.</span>' +
      '<span class="right"><button class="btn alt sm" id="pDiscard">Close</button></span></div>';
    return '<div class="card tight sugbar"><div class="inline">' +
      '<b>Suggested plan</b>' +
      '<span class="muted sm">' + n + ' job' + (n > 1 ? 's' : '') + ' placed by who is actually quickest at them. Nothing is saved until you apply it.</span>' +
      '<span class="right inline">' +
      '<button class="btn alt sm" id="pWhy">Why these?</button>' +
      '<button class="btn alt sm" id="pDiscard">Discard</button>' +
      '<button class="btn sm" id="pApply">Apply the plan</button></span></div></div>';
  }

  function buildSuggestion(day) {
    var stats = WS.fitterStats();
    var fitters = WS.state.settings.fitters.filter(function (f) { return !WS.capOn || WS.capOn(f, day) > 0; });   // nobody off all day
    var load = {};
    fitters.forEach(function (f) { load[f.id] = WS.plannedHours(f.id, day); });
    var pool = WS.unplanned(day).slice().sort(function (a, b) {
      return (b.priority === 'high' ? 1 : 0) - (a.priority === 'high' ? 1 : 0);
    });
    var items = [];
    pool.forEach(function (j) {
      var est = j.estHours || WS.stdTime(j.type);
      var able = fitters.filter(function (f) { return (f.skills || []).indexOf(j.type) >= 0; });
      if (!able.length) able = fitters;
      var scored = able.map(function (f) {
        var rec = WS.record(f.id, j.type, stats);
        return { f: f, rec: rec, free: Math.round(((WS.capOn ? WS.capOn(f, day) : f.dayHours) - load[f.id]) * 100) / 100 };
      });
      var bySpeed = function (a, b) {
        if (a.rec.known !== b.rec.known) return a.rec.known ? -1 : 1;
        if (Math.abs(a.rec.ratio - b.rec.ratio) > 0.04) return a.rec.ratio - b.rec.ratio;
        return b.free - a.free;
      };
      var fits = scored.filter(function (x) { return x.free >= est; });
      var use = (fits.length ? fits : scored).slice().sort(bySpeed)[0];
      if (!use) return;
      // the quickest hand at this job, whether or not he has the room
      var ideal = scored.slice().sort(bySpeed)[0];
      var first = use.f.name.split(' ')[0];
      var reason;
      if (!use.rec.known) {
        reason = 'Not enough history on ' + j.type + ' yet, so this is on spare time: ' + first + ' has ' + WS.hrs(use.free) + ' free.';
      } else if (use.rec.vsShop >= 5) {
        reason = first + ' is ' + use.rec.vsShop + '% quicker than the shop on ' + j.type + ', over ' + use.rec.n + ' jobs.';
      } else if (use.rec.vsShop <= -5) {
        reason = first + ' runs ' + Math.abs(use.rec.vsShop) + '% over on ' + j.type + ', but he is the one with the time.';
      } else {
        reason = first + ' works ' + j.type + ' to time, over ' + use.rec.n + ' jobs.';
      }
      // say out loud when a quicker pair of hands was passed over for want of time
      if (ideal && ideal.f.id !== use.f.id && ideal.rec.known && ideal.rec.vsShop >= 5) {
        reason = ideal.f.name.split(' ')[0] + ' is ' + ideal.rec.vsShop + '% quicker at ' + j.type +
          ' but has only ' + WS.hrs(Math.max(0, ideal.free)) + ' left, so ' + reason;
      }
      if (!fits.length) reason += ' Nobody has a clear gap, so this takes him over his ' + use.f.dayHours + ' hours.';
      load[use.f.id] += est;
      items.push({ jobId: j.id, fitterId: use.f.id, reason: reason, n: use.rec.n, known: use.rec.known });
    });
    return { day: day, items: items };
  }

  function whyModal() {
    var stats = WS.fitterStats();
    var types = {};
    O.suggest.items.forEach(function (x) { types[WS.job(x.jobId).type] = 1; });
    var body = '<div class="hint" style="margin-bottom:14px">Every finished job records the standard time against what was actually clocked. ' +
      'This is that history, by fitter, for the kinds of work being planned. Anything under ' + WS.MIN_SAMPLES +
      ' jobs is not treated as a pattern.</div>' +
      Object.keys(types).map(function (t) {
        var shop = stats.shop[t];
        return '<h3 style="margin:16px 0 8px">' + esc(t) + '<span class="muted sm" style="font-weight:500"> · shop average ' +
          (shop ? WS.hhmm(shop.avg) + ' over ' + shop.n + ' jobs' : 'no history') + '</span></h3>' +
          '<div class="tablewrap"><table class="tbl"><thead><tr><th>Fitter</th><th class="num">Jobs</th>' +
          '<th class="num">Average</th><th class="num">Against the shop</th></tr></thead><tbody>' +
          WS.state.settings.fitters.map(function (f) {
            var rec = WS.record(f.id, t, stats);
            if (!rec.n) return '';
            return '<tr><td>' + esc(f.name) + '</td><td class="num">' + rec.n + '</td>' +
              '<td class="num">' + WS.hhmm(rec.avg) + '</td>' +
              '<td class="num">' + (rec.known
                ? pill((rec.vsShop > 0 ? rec.vsShop + '% quicker' : rec.vsShop < 0 ? Math.abs(rec.vsShop) + '% slower' : 'to time'),
                       rec.vsShop >= 5 ? 'ok' : rec.vsShop <= -5 ? 'bad' : '')
                : '<span class="muted sm">too few to call</span>') + '</td></tr>';
          }).join('') + '</tbody></table></div>';
      }).join('') +
      '<div class="note" style="margin-top:16px">It places the urgent jobs first, then picks whoever is quickest at that kind of work ' +
      'and still has room in the day. If nobody has room it says so on the card rather than quietly overbooking anyone.</div>';
    O.modal('Why these fitters', body, null, null, 'wide');
  }

  W.planner = function () {
    var d = WS.day(O.planDay);
    $('pPrev').onclick = function () { O.planDay--; O.suggest = null; O.render(); };
    $('pNext').onclick = function () { O.planDay++; O.suggest = null; O.render(); };
    if ($('pToday')) $('pToday').onclick = function () { O.planDay = 0; O.suggest = null; O.render(); };
    $('pDate').onchange = function () {
      if (!this.value) return;
      O.planDay = WS.daysBetween(WS.day(0), this.value); O.suggest = null; O.render();
    };
    $('pAuto').onclick = function () {
      O.suggest = buildSuggestion(d);
      O.render();
      if (!O.suggest.items.length) WS.toast('Everything on this day already has a fitter.');
    };
    var ca = $('pClearAll');
    if (ca) ca.onclick = function () {
      var all = WS.jobsOn(d).filter(function (j) { return j.fitterId && j.status !== 'done'; });
      var list = all.filter(WS.notStarted);
      var held = all.length - list.length;
      if (!list.length) {
        WS.toast(held ? 'Nothing to clear. The rest have been started.' : 'Nothing to clear.');
        return;
      }
      if (!confirm('Take ' + list.length + ' job' + (list.length > 1 ? 's' : '') + ' off the day? They go back to waiting to be planned.' +
        (held ? '\n\n' + held + ' job' + (held > 1 ? 's have' : ' has') + ' already been started and will stay put.' : ''))) return;
      list.forEach(function (j) {
        if (WS.carriedNow(j)) WS.toToday(j, 'Office');
        j.fitterId = ''; j.order = 99;
        WS.audit(j, 'Office', 'Taken off the day plan');
      });
      O.suggest = null;
      WS.save(); O.render();
      WS.toast(list.length + ' job' + (list.length > 1 ? 's' : '') + ' put back in the waiting list' +
        (held ? ', ' + held + ' left alone because they are under way.' : '.'), 'ok');
    };
    document.querySelectorAll('[data-clear]').forEach(function (b) {
      b.onclick = function (e) {
        e.stopPropagation();
        var f = WS.fitter(b.dataset.clear);
        var mine = WS.dayPlan(f.id, d).filter(function (j) { return j.status !== 'done'; });
        var list = mine.filter(WS.notStarted);
        var held = mine.length - list.length;
        if (!list.length) {
          WS.toast(held ? f.name.split(' ')[0] + ' has started everything on his day.' : f.name.split(' ')[0] + ' has nothing to clear.');
          return;
        }
        if (!confirm('Clear ' + f.name + "'s day? " + list.length + ' job' + (list.length > 1 ? 's go' : ' goes') + ' back to waiting to be planned.' +
          (held ? '\n\n' + held + ' job' + (held > 1 ? 's are' : ' is') + ' already under way and will stay with him.' : ''))) return;
        list.forEach(function (j) {
          if (WS.carriedNow(j)) WS.toToday(j, 'Office');
          j.fitterId = ''; j.order = 99;
          WS.audit(j, 'Office', 'Taken off ' + f.name + "'s day");
        });
        O.suggest = null;
        WS.save(); O.render();
        WS.toast(f.name.split(' ')[0] + "'s day cleared" + (held ? ', bar the ' + held + ' under way.' : '.'), 'ok');
      };
    });
    var ap = $('pApply');
    if (ap) ap.onclick = function () {
      var n = 0;
      O.suggest.items.forEach(function (x) {
        var j = WS.job(x.jobId);
        if (!j || j.fitterId) return;
        j.fitterId = x.fitterId;
        j.order = WS.dayPlan(x.fitterId, d).length;
        if (!j.bay && j.type !== 'Roadside callout' && j.type !== 'Breakdown' && j.type !== 'Collection / delivery') {
          j.bay = WS.freeBay(j, d);
        }
        WS.audit(j, 'Office', 'Planned to ' + WS.fitter(x.fitterId).name + ': ' + x.reason);
        n++;
      });
      O.suggest = null;
      WS.save(); O.render();
      WS.toast(n + ' job' + (n > 1 ? 's' : '') + ' put on the board. The reason is on each job card.', 'ok');
    };
    var dc = $('pDiscard');
    if (dc) dc.onclick = function () { O.suggest = null; O.render(); };
    var wy = $('pWhy');
    if (wy) wy.onclick = whyModal;

    document.querySelectorAll('[data-sug]').forEach(function (el) {
      el.onclick = function () { O.jobCard(el.dataset.sug); };
    });
    O.dragDrop('.pjob:not(.sug)', '[data-drop]',
      function (jobId, z) { assignFitter(jobId, z.dataset.drop === 'pool' ? '' : z.dataset.drop, d); },
      function (jobId) { O.jobCard(jobId); });
    document.querySelectorAll('[data-up]').forEach(function (b) { b.onclick = function (e) { e.stopPropagation(); move(b.dataset.up, -1, d); }; });
    document.querySelectorAll('[data-down]').forEach(function (b) { b.onclick = function (e) { e.stopPropagation(); move(b.dataset.down, 1, d); }; });
    document.querySelectorAll('[data-un]').forEach(function (b) { b.onclick = function (e) { e.stopPropagation(); assignFitter(b.dataset.un, '', d); }; });
    O.wireGo();
  };

  function assignFitter(jobId, fitterId, day) {
    var j = WS.job(jobId);
    if (!j) return;
    if (j.fitterId === fitterId) return;
    var offE = fitterId && WS.timeOff ? WS.timeOff(fitterId, day) : null;
    if (offE && WS.offHours(fitterId, day) > 0) {
      var fo = WS.fitter(fitterId);
      if (!window.confirm(fo.name.split(' ')[0] + ' is ' + (offE.kind === 'Holiday' ? 'on holiday' : offE.kind === 'Sick' ? 'off sick' : offE.kind === 'College' ? 'at college' : 'off') + ' on ' + WS.dayName(day) + (+offE.hours > 0 ? ' (' + offE.hours + 'h)' : '') + '. Put the job on him anyway?')) { O.render(); return; }
    }
    var carried = day === WS.day(0) && WS.carriedNow(j);   // decided before anything changes (the status can go back to booked)
    var startedBy = '';
    if (!fitterId && !WS.notStarted(j)) {
      /* a started job can come out of someone's name once nobody is on it (George, 3 Dec 11:56: "this job needs to come out
         of his name... we don't need it allocated in his name at the minute and no one's working on it"). The time already
         on it stays on the job. Not while someone is clocked on to it, and not once it is at QC or done. */
      var who = WS.fitter(j.fitterId), first = who ? who.name.split(' ')[0] : 'the technician';
      if (j.status === 'qc' || j.status === 'done') { WS.toast('That one is finished and waiting for QC, so it stays with ' + first + '.', 'bad'); O.render(); return; }
      if ((j.clockOns || []).some(function (c) { return !c.end; })) { WS.toast(first + ' is clocked on to it now. Once he clocks off it can go back to waiting.', 'bad'); O.render(); return; }
      if (!window.confirm(first + ' has ' + WS.hrs(WS.hoursOn(j)) + ' on this job. Take it out of his name and back to waiting to be planned? His time stays on the job.')) { O.render(); return; }
      startedBy = who ? who.name : '';
      if (j.status === 'in_progress' || j.status === 'in_bay') j.status = 'booked';
    }
    if (carried) WS.toToday(j, 'Office');   // carried over: it becomes today's job, today's waiting list if taken off
    var f = WS.fitter(fitterId);
    if (fitterId) {
      j.order = WS.dayPlan(fitterId, day).length;
      j.fitterId = fitterId;
      if (!j.bay && j.type !== 'Roadside callout' && j.type !== 'Breakdown' && j.type !== 'Collection / delivery') {
        j.bay = WS.freeBay(j, day);
      }
      WS.audit(j, 'Office', 'Planned to ' + f.name + ' for ' + WS.dayName(day));
      WS.toast(j.type + ' put on ' + f.name.split(' ')[0] + "'s day.", 'ok');
    } else {
      j.fitterId = ''; j.order = 99;
      WS.audit(j, 'Office', startedBy ? 'Taken out of ' + startedBy + "'s name, back to waiting to be planned (" + WS.hrs(WS.hoursOn(j)) + ' already on it stays on the job)' : 'Taken off the day plan');
      WS.toast('Moved back to waiting to be planned.');
    }
    WS.save();
    O.render();
  }

  function move(jobId, dir, day) {
    var j = WS.job(jobId);
    var list = WS.dayPlan(j.fitterId, day);
    var i = list.indexOf(j), k = i + dir;
    if (k < 0 || k >= list.length) return;
    list.splice(i, 1);
    list.splice(k, 0, j);
    list.forEach(function (x, n) { x.order = n; });
    WS.save();
    O.render();
  }

  /* ============================ live view ============================ */
  S.live = function () {
    var T = WS.day(0), st = WS.state;
    var cols = (WS.fitterSort ? WS.fitterSort(st.settings.fitters) : st.settings.fitters).map(function (f) {
      var plan = WS.dayPlan(f.id, T);
      var live = plan.filter(function (j) { return (j.clockOns || []).some(function (c) { return !c.end && c.fitterId === f.id; }); })[0] ||
        plan.filter(function (j) { return (j.clockOns || []).some(function (c) { return !c.end; }); })[0] || null;
      if (!live && WS.runningJobOf && !(WS.dayStatusOf && WS.dayStatusOf(f).k === 'assist')) live = WS.runningJobOf(f.id);   // on a job in another's column
      var planned = plan.reduce(function (s2, j) { return s2 + (j.estHours || 0); }, 0);
      var worked = plan.reduce(function (s2, j) { return s2 + WS.hoursOn(j); }, 0);
      var doneN = plan.filter(function (j) { return j.status === 'done' || j.status === 'qc'; }).length;
      return { f: f, plan: plan, live: live, planned: planned, worked: worked, doneN: doneN };
    });
    var running = cols.filter(function (c) { return c.live; }).length;
    var over = 0;
    var onToday = {}; st.jobs.forEach(function (j) { if (j.date === T) onToday[j.id] = j; }); cols.forEach(function (c) { c.plan.forEach(function (j) { onToday[j.id] = j; }); });
    Object.keys(onToday).forEach(function (id) { if (WS.jobProgress(onToday[id]).state === 'over') over++; });

    return head('Live view', 'Every fitter, what they are on and whether it is running to time',
      '<button class="btn alt sm" data-go="planner">Day planner</button>' +
      '<span class="tag" style="align-self:center">Updates by itself</span>') +

      '<div class="grid g4" style="margin-bottom:14px">' +
      stat('Clocked on now', running + ' of ' + cols.length, running ? 'spanners turning' : 'nobody on a job', running ? 'ok' : 'warn') +
      stat('Jobs done today', cols.reduce(function (s2, c) { return s2 + c.doneN; }, 0), 'out of ' + WS.jobsOn(T).length + ' on the board', 'ok') +
      stat('Hours clocked', WS.hrs(cols.reduce(function (s2, c) { return s2 + c.worked; }, 0)), 'of ' + WS.hrs(cols.reduce(function (s2, c) { return s2 + c.planned; }, 0)) + ' planned') +
      stat('Running over', over, over ? 'look at the red ones' : 'everything to time', over ? 'bad' : 'ok') +
      '</div>' +

      '<div class="card tight" style="margin-bottom:14px"><div class="legend">' +
      '<span><i class="ok"></i> inside the estimate</span>' +
      '<span><i class="warn"></i> nearly out of time</span>' +
      '<span><i class="bad"></i> over the estimate</span>' +
      '<span><i class="go"></i> on it now</span>' +
      '<span class="right">The mark on each bar is the standard time for that job.</span>' +
      '</div></div>' +

      '<div class="live">' + cols.map(function (c) {
        var lv = c.live ? WS.vehicle(c.live.vehicleId) : null;
        return '<div class="lcol' + (c.live ? ' on' : '') + '">' +
          '<div class="lhead' + (c.live ? ' go' : '') + '"><div class="n">' +
          '<div class="av">' + esc(O.initials(c.f.name)) + '</div>' +
          '<div style="min-width:0"><div class="nm">' + esc(c.f.name) + '</div>' +
          '<div class="st"><span class="bl"></span>' +
          (c.live ? 'On ' + esc(lv ? lv.reg : c.live.type) + ' · ' + esc(c.live.type) : WS.dayStatusOf && WS.dayStatusOf(c.f).k === 'assist' ? esc(WS.dayStatusOf(c.f).label) : WS.dayStatusOf && WS.dayStatusOf(c.f).k !== 'off' ? 'Clocked on, no job running' : c.plan.length ? 'Not clocked on' : 'Nothing planned') +
          '</div>' + (WS.dayPill ? WS.dayPill(c.f) : '') + '</div>' +
          '<div class="sp"><div class="big" ' + (c.live ? 'data-timer="' + c.live.id + '"' : '') + '>' +
          (c.live ? '00:00:00' : WS.hrs(c.worked)) + '</div>' +
          '<div class="ro muted sm">' + (c.live ? 'on this job' : 'clocked today') + '</div></div>' +
          '</div></div>' +
          (c.plan.length ? c.plan.map(function (j) { return lrow(j); }).join('') : '<div class="fe" style="padding:18px 12px">No jobs on the plan for today.</div>') +
          '<div class="lfoot"><span>' + c.doneN + ' of ' + c.plan.length + ' done</span>' +
          '<span class="sp">' + WS.hrs(c.worked) + ' / ' + WS.hrs(c.planned) + '</span></div>' +
          '</div>';
      }).join('') + '</div>';
  };

  function lrow(j) {
    var v = WS.vehicle(j.vehicleId), p = WS.jobProgress(j);
    var done = j.status === 'done' || j.status === 'qc';
    var cls = p.running ? 'now' : done ? (p.state === 'over' ? 'warn' : 'ok') : p.state === 'over' ? 'bad' : p.state === 'close' ? 'warn' : '';
    var ic = done ? '<div class="ic ok">✓</div>'
      : p.running ? '<div class="ic go">▶</div>'
      : j.status === 'waiting_parts' || j.status === 'waiting_auth' ? '<div class="ic warn">⏸</div>'
      : '<div class="ic">' + ((j.order || 0) + 1) + '</div>';
    var barCls = p.state === 'over' ? 'bad' : p.state === 'close' ? 'warn' : p.running ? '' : 'ok';
    var mark = p.est > 0 ? Math.min(99, 100 / Math.max(1, p.pct / 100 > 1.2 ? 1.2 : 1) ) : 100;
    var fill = Math.min(100, p.est ? (p.actual / (p.est * 1.2)) * 100 : 0);
    var markPos = 100 / 1.2;
    return '<div class="lrow ' + cls + '" data-job="' + j.id + '">' + ic +
      '<div class="bd"><div class="r1"><span class="rg">' + (v ? WS.fleetLead(v) : '') + esc(v ? v.reg : j.type) + (v ? WS.fleetTag(v) : '') + '</span>' +
      '<span class="ty">' + esc(v ? j.type : 'Internal') + '</span></div>' +
      (WS.carriedChip(j, WS.day(0)) ? '<div style="margin:3px 0">' + WS.carriedChip(j, WS.day(0)) + '</div>' : '') +
      '<div class="r2"><span>' + WS.clockHM(j._planStart || 0) + '</span>' +
      '<span>est <b>' + WS.hrs(p.est) + '</b></span>' +
      (p.actual ? '<span>run <b>' + WS.hhmm(p.actual) + '</b></span>' : '') +
      (done && p.over > 0.02 ? '<span class="ov">+' + WS.hhmm(p.over) + '</span>' : '') +
      (done && p.over <= 0.02 ? '<span class="un">to time</span>' : '') +
      (!done && p.state === 'over' ? '<span class="ov">over by ' + WS.hhmm(p.over) + '</span>' : '') +
      (j.status === 'waiting_parts' ? '<span class="ov">waiting on ' + esc(WS.partsWaiting && WS.partsWaiting(j)[0] ? WS.partsWaiting(j)[0].name : 'parts') + '</span>' : '') +
      (j.status === 'waiting_auth' ? '<span class="ov">waiting on the customer</span>' : '') +
      '</div>' +
      '<div class="bar"><i class="' + barCls + '" style="width:' + fill + '%"></i><u style="left:' + markPos + '%"></u></div>' +
      '</div></div>';
  }

  W.live = function () {
    document.querySelectorAll('.lrow').forEach(function (r) { r.onclick = function () { O.jobCard(r.dataset.job); }; });
    O.paintTimers();
    O.wireGo();
  };
  O.paintTimers = function () {
    document.querySelectorAll('[data-timer]').forEach(function (el) {
      var j = WS.job(el.dataset.timer);
      if (!j) return;
      var c = (j.clockOns || []).filter(function (x) { return !x.end; })[0];
      if (!c) return;
      // all the time on the job so far, the same figure as "run" and "over by" beside it
      el.textContent = WS.hms(WS.hoursOn(j) * 3600000);
    });
  };

  /* ============================ workshop board ============================ */
  S.board = function () {
    var T = WS.day(0), st = WS.state;
    var today = WS.jobsOn(T);
    // a job with no bay, or in a bay that is no longer on the list, waits to go in
    var un = today.filter(function (j) { return !WS.isBay(j.bay) && j.status !== 'done'; });
    var van = today.filter(function (j) { return j.bay === 'Mobile van' && j.status !== 'done'; });
    return head('Workshop board', WS.dayName(T) + ' · drag a vehicle into a bay',
      '<button class="btn alt" id="bdFind">Find a job</button><button class="btn alt" data-go="planner">Day planner</button><button class="btn" data-go="bookin">Book in</button>') +
      '<div class="board">' +
      '<div class="bay unassigned" data-bay=""><div class="bh"><div class="t">Waiting to go in</div>' +
      '<span class="right">' + chip(un.length + ' jobs') + '</span></div>' +
      un.map(jobCardHtml).join('') + (un.length ? '' : '<div class="fe">Nothing waiting.</div>') + '</div>' +
      st.settings.bays.map(function (b) {
        var inBay = today.filter(function (j) { return j.bay === b && j.status !== 'done'; });
        return '<div class="bay" data-bay="' + esc(b) + '"><div class="bh"><div class="t">' + esc(b) + '</div>' + (WS.isMotBay(b) ? chip('MOT', 'warn') : '') +
          '<span class="right">' + chip(inBay.length ? inBay.length + ' in' : 'free', inBay.length ? 'go' : 'ok') + '</span></div>' +
          inBay.map(jobCardHtml).join('') + (inBay.length ? '' : '<div class="fe">Free.</div>') + '</div>';
      }).join('') +
      (van.length ? '<div class="bay" data-bay="Mobile van"><div class="bh"><div class="t">Mobile van</div><span class="right">' + chip(van.length + ' out', 'go') + '</span></div>' +
        van.map(jobCardHtml).join('') + '</div>' : '') + '</div>';
  };

  function jobCardHtml(j) {
    var v = WS.vehicle(j.vehicleId), o = WS.operator(j.operatorId), f = WS.fitter(j.fitterId);
    var p = WS.jobProgress(j);
    return '<div class="jcard" data-job="' + j.id + '">' +
      '<div class="r1"><span class="rg">' + (v ? WS.fleetLead(v) : '') + esc(v ? v.reg : j.type) + (v ? WS.fleetTag(v) : '') + '</span>' + chip(j.type, 'go') + '</div>' +
      '<div class="op">' + esc(o ? o.name : 'Internal') + '</div>' +
      '<div class="r2">' + (j.status === 'qc' || j.status === 'done' ? '<span class="pill ok">' + PTICK + 'Complete</span>' : pill(WS.statusLabel(j.status), WS.statusCls(j.status))) +
      (f ? '<span class="muted sm">' + esc(f.name.split(' ')[0]) + '</span>' : '<span class="muted sm">no fitter</span>') +
      // the fitter has finished it: it stays in the bay until the office passes QC on the job card
      (j.status === 'qc' ? chip('QC to pass', 'warn') : p.state === 'over' ? chip('over time', 'bad') : '') + '</div></div>';
  }

  W.board = function () {
    if ($('bdFind')) $('bdFind').onclick = function () { O.findJob(); };
    O.dragDrop('.jcard', '.bay',
      function (jobId, z) { assignBay(jobId, z.dataset.bay); },
      function (jobId) { O.jobCard(jobId); });
    O.wireGo();
  };

  function assignBay(jobId, bay) {
    var j = WS.job(jobId);
    if (!j || j.bay === bay) return;
    j.bay = bay;
    if (bay && j.status === 'booked') j.status = 'in_bay';
    if (!bay && j.status === 'in_bay') j.status = 'booked';
    WS.audit(j, 'Office', bay ? 'Moved to ' + bay : 'Moved out of the bay');
    WS.save();
    O.render();
    WS.toast(bay ? 'Moved to ' + bay + '.' : 'Back on the waiting list.');
  }

  /* ============================ book in ============================ */
  S.bookin = function () {
    var st = WS.state, d = O.bookinDraft;
    var types = WS.bookTypes ? WS.bookTypes(Object.keys(st.settings.standardTimes)) : Object.keys(st.settings.standardTimes);   // an MOT is one job (8 Dec)
    /* 2 Dec: "when we do a PMI, there should be a drop-down here for PMI trailer". It is still a PMI on the job card and the
       price list; picking it puts the trailer safety inspection sheet on the job and marks the vehicle as a trailer. */
    var typeOpts = types.slice(), pmiAt = typeOpts.indexOf('PMI');
    if (pmiAt >= 0 && typeOpts.indexOf('PMI trailer') < 0) typeOpts.splice(pmiAt + 1, 0, 'PMI trailer');
    return head('Book a vehicle in', 'Creates a job card, and puts it straight on a fitter if you pick one') +
      '<div class="card" style="max-width:720px">' +
      '<label class="f"><span class="lb">Registration</span>' +
      '<div class="inline" style="gap:8px;flex-wrap:nowrap"><input class="in rl-in" id="bReg" placeholder="Type a reg, e.g. LN68 ZHV" autocomplete="off" spellcheck="false" value="' + esc(d.reg || '') + '">' +
      '<button class="btn" id="bLook" type="button">Look up</button></div></label>' +
      '<div id="bLookRes"></div>' +
      '<div class="row">' +
      '<label class="f"><span class="lb">Operator</span><input class="in" id="bOpQ" placeholder="Type to find, like ev cargo" autocomplete="off" style="margin-bottom:6px"><select class="in" id="bOp">' +
      '<option value="">Pick an operator</option>' + O.opts(WS.pickOps(d.op), d.op, 'id', 'name') +
      '<option value="__new">+ Add a new operator</option></select></label>' +
      '<label class="f"><span class="lb">Vehicle</span><select class="in" id="bVeh"><option value="">Pick the operator first</option></select></label>' +
      '</div>' +
      '<div class="row">' +
      '<label class="f"><span class="lb">Job type</span><select class="in" id="bType">' + O.opts(typeOpts, d.type || 'PMI') + '</select></label>' +
      '<label class="f"><span class="lb">How long should it take</span><input class="in" id="bEst" type="number" step="0.25" min="0.25" value="' + (d.est || 1.5) + '"></label>' +
      '<label class="f"><span class="lb">Date</span><input class="in" id="bDate" type="date" value="' + (d.date || WS.day(0)) + '"></label>' +
      '</div>' +
      '<div class="row">' +
      '<label class="f"><span class="lb">Fitter</span><select class="in" id="bFit"><option value="">Leave it to be planned</option>' +
      O.opts(st.settings.fitters, d.fit, 'id', 'name') + '</select></label>' +
      '<label class="f"><span class="lb">Bay</span><select class="in" id="bBay"><option value="">No bay yet</option>' +
      O.opts(WS.bayOptions(), d.bay) + '</select></label>' +
      '<label class="f"><span class="lb">Priority</span><select class="in" id="bPri">' +
      '<option value="normal">Normal</option><option value="high">Urgent</option></select></label>' +
      '</div>' +
      '<div class="row">' +
      '<label class="f"><span class="lb">Order number <span class="muted sm">(optional)</span></span><input class="in" id="bOrd" maxlength="40" autocomplete="off" spellcheck="false" placeholder="The customer\'s order or PO number" value="' + esc(d.orderNo || '') + '"></label>' +
      '</div>' +
      '<div class="row">' +
      '<label class="f"><span class="lb">Booking</span><select class="in" id="bRep">' +
      '<option value="once"' + (d.rep === 'sched' ? '' : ' selected') + '>One-off job</option>' +
      '<option value="sched"' + (d.rep === 'sched' ? ' selected' : '') + '>On a schedule (it repeats)</option></select></label>' +
      '<label class="f" id="bRepWL"' + (d.rep === 'sched' ? '' : ' hidden') + '><span class="lb">Repeat every</span><select class="in" id="bRepW">' +
      [6, 8, 10, 12].map(function (w) { return '<option value="' + w + '"' + (+d.repW === w ? ' selected' : '') + '>' + w + ' weeks</option>'; }).join('') + '</select>' +
      /* 18 Dec, Lily: a service is not an inspection, "it needs to be on repeat once a year": any other job type repeats in months */
      '<select class="in" id="bRepM" hidden>' + [1, 2, 3, 4, 6, 12, 18, 24].map(function (m) { return '<option value="' + m + '"' + ((+d.repM || 12) === m ? ' selected' : '') + '>' + (m === 12 ? '12 months (once a year)' : m === 24 ? '24 months' : m + ' month' + (m === 1 ? '' : 's')) + '</option>'; }).join('') + '</select></label>' +
      '</div>' +
      '<div class="hint" id="bRepHint"' + (d.rep === 'sched' ? '' : ' hidden') + ' style="margin:-4px 0 12px"></div>' +
      '<label class="f"><span class="lb">Notes for the fitter</span><textarea class="in" id="bNotes" placeholder="What the driver reported, what to look at">' + esc(d.notes || '') + '</textarea></label>' +
      '<div id="bWarn"></div>' +
      '<div class="inline" style="margin-top:6px"><button class="btn lg" id="bGo">Create the job card</button>' +
      '<button class="btn alt" id="bClear">Clear</button></div>' +
      '</div>';
  };

  W.bookin = function () {
    var op = $('bOp'), veh = $('bVeh'), type = $('bType'), est = $('bEst');
    /* type to find the customer: letters and numbers only, so "ev cargo" finds "E V Cargo Global Forwarding Ltd" (Lily, 3 Dec 13:06).
       The list is rebuilt (Safari ignores hidden options); one match is picked for you. */
    var opQ = $('bOpQ'), opAll = WS.pickOps(op.value).slice().sort(function (a, b) { return String(a.name).localeCompare(String(b.name)); });
    if (opQ) opQ.oninput = function () {
      var q = opQ.value.toLowerCase().replace(/[^a-z0-9]/g, ''), cur = op.value;
      var hits = opAll.filter(function (o) { return !q || String(o.name || '').toLowerCase().replace(/[^a-z0-9]/g, '').indexOf(q) >= 0; });
      op.innerHTML = '<option value="">' + (q ? (hits.length ? hits.length + ' found' : 'None found') : 'Pick an operator') + '</option>' +
        hits.map(function (o) { return '<option value="' + esc(o.id) + '"' + (o.id === cur ? ' selected' : '') + '>' + esc(o.name) + '</option>'; }).join('') +
        '<option value="__new">+ Add a new operator</option>';
      if (q && hits.length === 1 && cur !== hits[0].id) { op.value = hits[0].id; op.dispatchEvent(new Event('change')); }
    };
    function fillVeh() {
      var list = op.value && op.value !== '__new' ? WS.vehiclesOf(op.value) : [];
      veh.innerHTML = list.length
        ? '<option value="">Pick a vehicle</option>' + list.map(function (v) {
          return '<option value="' + v.id + '"' + (O.bookinDraft.veh === v.id ? ' selected' : '') + '>' + esc(v.reg + (WS.fleetNo && WS.fleetNo(v) ? ' · ' + WS.fleetNo(v) : '') + ' · ' + v.make + ' ' + v.model) + '</option>';
        }).join('') + '<option value="__new">+ Add a new vehicle</option>'
        : '<option value="">Pick the operator first</option>';
      checkDue();
    }
    function realType(t) { return t === 'PMI trailer' ? 'PMI' : t; }
    function isTr(v) { return !!v && (/trailer/i.test(v.class || '') || /trailer/i.test(v.type || '')); }
    function checkDue() {
      var w = $('bWarn'); w.innerHTML = '';
      var v = WS.vehicle(veh.value);
      if (v && isTr(v) && type.value === 'PMI') type.value = 'PMI trailer';   // a trailer on a PMI: say so in the box
      if (!v) return;
      var bits = [];
      WS.DUE_KINDS.forEach(function (k) {
        var st2 = WS.dueState(v[k.key]);
        if (st2 && st2.days <= 14) bits.push(k.label + ' ' + st2.label.toLowerCase());
      });
      var camp = WS.state.campaigns.filter(function (c) {
        return (c.applies.make && c.applies.make === v.make) || (c.applies.type && c.applies.type === v.type);
      }).filter(function (c) { return c.done.indexOf(v.id) < 0; });
      if (bits.length) w.innerHTML += '<div class="flagbox">While it is in: ' + esc(bits.join(', ')) + '.</div>';
      if (camp.length) w.innerHTML += '<div class="note" style="margin-top:8px"><b>Open campaign:</b> ' +
        camp.map(function (c) { return esc(c.ref + ' ' + c.title); }).join(', ') + '. Worth doing on the same visit.</div>';
    }
    op.onchange = function () {
      if (op.value === '__new') { op.value = ''; O.addOperator(); return; }
      O.bookinDraft.op = op.value; fillVeh();
    };
    veh.onchange = function () {
      if (veh.value === '__new') { veh.value = ''; O.addVehicle(op.value); return; }
      O.bookinDraft.veh = veh.value; checkDue();
    };
    type.onchange = function () { est.value = WS.stdTime(realType(type.value)); };
    $('bOrd').oninput = function () { O.bookinDraft.orderNo = this.value; };
    fillVeh();

    /* type a reg, Look up: the lorry fills itself (DVLA and DVSA on the real system) */
    var regIn = $('bReg'), look = $('bLook');
    /* a reg nobody has on their fleet yet: pick whose lorry it is and add it, right here */
    function addBox(r) {
      var cur = op.value && op.value !== '__new' ? op.value : '';
      return '<div class="rl-add" id="bLookBox" style="margin:10px 0 6px;padding:12px 14px;border:1px solid var(--line);border-radius:12px;background:var(--soft)">' +
        '<div class="b" style="margin-bottom:8px">' + esc(r.reg) + ' is not on a customer\'s fleet yet. Whose lorry is it?</div>' +
        '<div class="inline" style="gap:8px;flex-wrap:wrap">' +
        '<select class="in" id="bLookOp" aria-label="Customer" style="width:auto;min-width:220px;flex:1 1 220px"><option value="">Pick the customer</option>' +
        O.opts(WS.pickOps(cur), cur, 'id', 'name') + '<option value="__new">+ Add a new operator</option></select>' +
        '<button class="btn" id="bLookAdd" type="button">Add ' + esc(r.reg) + ' to their fleet</button></div>' +
        '<div id="bTypeWarn">' + (cur && WS.regTypeWarnHtml ? WS.regTypeWarnHtml(r.dvla && r.dvla.ok ? r.dvla.vehicle : null, cur, r.reg) : '') + '</div><div id="bNear"></div></div>';
    }
    function showLook(r) {
      var box = $('bLookRes');
      if (!box) return;
      r = WS.regLookup(r.reg) || r;                 // it may have been added since
      box.innerHTML = WS.regLookupHtml(r) + (r.inFleet ? '' : addBox(r));
      if (r.inFleet) {
        op.value = r.vehicle.operatorId; O.bookinDraft.op = op.value; O.bookinDraft.veh = r.vehicle.id; fillVeh();
        veh.value = r.vehicle.id; checkDue();
        return;
      }
      var lop = $('bLookOp');
      lop.onchange = function () {
        if (lop.value === '__new') { lop.value = ''; O.addOperator(); return; }
        op.value = lop.value; O.bookinDraft.op = op.value; O.bookinDraft.veh = ''; fillVeh();
        if ($('bTypeWarn') && WS.regTypeWarnHtml) $('bTypeWarn').innerHTML = WS.regTypeWarnHtml(r.dvla && r.dvla.ok ? r.dvla.vehicle : null, lop.value, r.reg);   // a van on a fleet of lorries
      };
      $('bLookAdd').onclick = function () {
        if (!lop.value) { WS.toast('Pick the customer first.', 'bad'); lop.focus(); return; }
        var o = WS.operator(lop.value);
        // a reg one character off one already on a fleet: asked once, "Did you mean" (regnear.js, 2 Dec)
        if (WS.regNearAsk && WS.regNearAsk({ reg: r.reg, opId: lop.value, dv: r.dvla && r.dvla.ok ? r.dvla.vehicle : null, box: $('bNear'), go: function (c) {
          if (!c.v) { $('bLookAdd').click(); return; }
          regIn.value = c.v.reg; O.bookinDraft.reg = c.v.reg; O.bookinDraft.looked = c.v.reg;
          showLook(WS.regLookup(c.v.reg));
          WS.toast(c.v.reg + ' picked: on ' + WS.shortName((WS.operator(c.v.operatorId) || {}).name || '') + '\'s fleet.', 'ok');
        } })) return;
        var v = {
          id: WS.uid('v'), reg: r.reg, vin: '', make: r.make, model: r.model, year: r.year,
          type: window.NB ? '' : r.weight >= 32000 ? 'Hook loader 32t' : 'Skip loader 26t', operatorId: lop.value,
          odometer: 0, pmiWeeks: 6, lastPmi: '', nextPmi: '', annualTest: '',
          brakeTest: '', tacho: '', loler: '', vor: false, notes: window.NB ? 'Added on Book in: fill in the make, model and dates on Vehicles.' : 'Details from the DVLA and DVSA (sample in the demo).', docs: []
        };
        if (r.dvla && r.dvla.ok && WS.dvlaFields) {   // what the DVLA said goes on the vehicle
          Object.assign(v, WS.dvlaFields(r.dvla.vehicle));
          v.dvla = { checkedAt: r.dvla.checkedAt || '', taxStatus: v.taxStatus || '', taxDue: v.taxDue || '', euroStatus: v.euroStatus || '', motExpiry: v.annualTest || '' };
          v.notes = 'Added on Book in with the DVLA details: fill in the model and the inspection dates on Vehicles.';
        }
        if (r.dvsa && r.dvsa.ok && WS.dvsaFields) {   // the annual test date and model from the DVSA
          var df = WS.dvsaFields(r.dvsa);
          Object.assign(v, df, { model: v.model || df.model || '' });
        }
        WS.state.vehicles.push(v); WS.save();
        op.value = lop.value; O.bookinDraft.op = op.value; O.bookinDraft.veh = v.id;
        fillVeh(); veh.value = v.id; checkDue();
        $('bLookBox').innerHTML = '<div class="inline" style="gap:8px;flex-wrap:wrap"><span class="pill ok">Added to ' + esc(WS.shortName(o.name)) + '\'s fleet</span>' +
          '<span class="muted sm">Now pick the job and the day below, as a one-off or on a schedule.</span></div>';
        WS.toast(r.reg + ' added to ' + WS.shortName(o.name) + '\'s fleet.', 'ok');
      };
    }
    function doLook() {
      var r = WS.regLookup && WS.regLookup(regIn.value);
      if (!r) { WS.toast('Type a registration first.', 'bad'); regIn.focus(); return; }
      regIn.value = r.reg; O.bookinDraft.reg = r.reg;
      var box = $('bLookRes');
      box.innerHTML = '<div class="reglook rl-wait"><span class="rl-spin"></span>Checking ' + esc(r.reg) + '...</div>';
      look.disabled = true;
      /* the live DVLA check (kept 24 hours), then what this system already has on the vehicle */
      (WS.vehicleChecks ? WS.vehicleChecks(r.reg) : WS.dvlaLookup ? WS.dvlaLookup(r.reg) : new Promise(function (ok) { setTimeout(ok, 900); })).then(function () {
        look.disabled = false;
        if (!$('bLookRes')) return;
        O.bookinDraft.looked = r.reg;
        r = WS.regLookup(r.reg) || r;
        if (r.inFleet && r.dvsa && WS.applyDvsa && WS.applyDvsa(r.vehicle, r.dvsa)) {   // the DVSA's annual test date, when ours is missing or older
          WS.save();
          WS.toast(r.reg + ': annual test date set to ' + WS.dateUK(r.vehicle.annualTest) + ' from the DVSA.', 'ok');
        }
        showLook(r);
        if (r.inFleet) WS.toast(r.reg + ' found: ' + r.make + ' ' + r.model + ', ' + WS.shortName(r.operator ? r.operator.name : '') + '.', 'ok');
      });
    }
    /* coming back to the screen (a new operator was just added, say): the look up is still there */
    if (O.bookinDraft.looked && O.bookinDraft.looked === O.bookinDraft.reg) { var again = WS.regLookup(O.bookinDraft.reg); if (again) showLook(again); }

    /* one-off, or on a schedule: the inspection comes round every so many weeks from this date */
    var rep = $('bRep'), repW = $('bRepW'), repM = $('bRepM');
    function repInsp() { return realType(type.value) === 'PMI'; }   // an inspection repeats in weeks; any other job in months
    function repHint() {
      var on = rep.value === 'sched', insp = repInsp();
      $('bRepWL').hidden = !on; $('bRepHint').hidden = !on; repW.hidden = !insp; repM.hidden = insp;
      O.bookinDraft.rep = rep.value; O.bookinDraft.repW = +repW.value; O.bookinDraft.repM = +repM.value;
      if (!on) return;
      var d0 = $('bDate').value || WS.day(0), nx = WS.parse(d0);
      if (insp) {
        nx.setDate(nx.getDate() + (+repW.value) * 7);
        $('bRepHint').innerHTML = 'Inspection every <b>' + (+repW.value) + ' weeks</b> from ' + esc(WS.dateShort(d0)) + '. The one after this is <b>' + esc(WS.dateShort(WS.iso(nx))) + '</b>, and they all go on the vehicle calendar.';
      } else {
        var nm = WS.compNextDue ? WS.compNextDue({ serviceEvery: +repM.value }, 'serviceDue', d0) : '';
        $('bRepHint').innerHTML = esc(realType(type.value) || 'This job') + ' every <b>' + (+repM.value) + ' month' + (+repM.value === 1 ? '' : 's') + '</b> from ' + esc(WS.dateShort(d0)) + '. The one after this is <b>' + esc(nm ? WS.dateShort(nm) : '') + '</b>, on the vehicle calendar, the due dates and the Compliance planner as Service.';
      }
    }
    rep.onchange = repHint; repW.onchange = repHint; repM.onchange = repHint; $('bDate').onchange = repHint;
    var tch0 = type.onchange; type.onchange = function () { if (tch0) tch0.apply(this, arguments); repHint(); };
    repHint();
    look.onclick = doLook;
    regIn.onkeydown = function (e) { if (e.key === 'Enter') { e.preventDefault(); doLook(); } };

    $('bClear').onclick = function () { O.bookinDraft = {}; O.render(); };
    $('bGo').onclick = function () {
      var asTrailer = type.value === 'PMI trailer', t = realType(type.value), vId = veh.value;
      if (WS.NON_VEHICLE_TYPES.indexOf(t) < 0 && !vId) { WS.toast('Pick a vehicle first.', 'bad'); return; }
      var v = WS.vehicle(vId);
      if (asTrailer && v && !isTr(v) && String(v.type || '').trim() &&
        !confirm(v.reg + ' is down as "' + v.type + '". Book it as a trailer and change it to a trailer on Vehicles?')) return;
      var date = $('bDate').value || WS.day(0);
      var shut = WS.isClosed && WS.isClosed(date);
      if (shut && !confirm(WS.dayLong(date) + ': ' + shut + '. Book it in anyway?')) return;
      var fit = $('bFit').value;
      /* the same vehicle, the same kind of job, the same day, already booked: ask before making a second one */
      var twin = v ? WS.state.jobs.filter(function (x) { return x.vehicleId === vId && x.type === t && x.date === date && x.status !== 'done' && x.status !== 'cancelled'; })[0] : null;
      if (twin && !confirm(v.reg + ' already has a ' + t + ' booked for ' + WS.dayName(date) + ' (' + twin.no + '). Book another one?')) return;
      var n = WS.nextNo(WS.state.jobs, 1000);
      var j = {
        id: WS.uid('j'), no: 'JC' + n,
        vehicleId: vId, operatorId: v ? v.operatorId : op.value,
        type: t, date: date, bay: $('bBay').value, fitterId: fit,
        estHours: parseFloat(est.value) || WS.stdTime(t),
        order: fit ? WS.dayPlan(fit, date).length : 99,
        priority: $('bPri').value, source: 'Office',
        status: $('bBay').value ? 'in_bay' : 'booked',
        tasks: (WS.tasksFor ? WS.tasksFor(t) : (WS.JOB_TASKS[t] || [])).map(function (x, i) { return { id: 't' + i, text: x, done: false }; }),
        notes: $('bNotes').value, orderNo: $('bOrd').value.trim(), parts: [], clockOns: [], photos: [],
        inspection: null, defects: [], qc: null, invoiceId: '',
        createdAt: WS.nowStamp(),
        audit: [{ at: WS.nowStamp(), who: 'Office', what: 'Job card created' }]
      };
      if (asTrailer) {
        if (WS.form && WS.form('trailer_smi')) j.formId = 'trailer_smi';
        if (v && !isTr(v)) { v.type = 'Trailer'; if (!v.class) v.class = 'Trailer'; }
        WS.audit(j, 'Office', 'Booked as a trailer safety inspection');
      }
      WS.state.jobs.push(j);
      var more = '';
      if ($('bRep').value === 'sched' && v && t !== 'PMI') {
        // any other job on a schedule (18 Dec): kept as the vehicle's Service due date, every so many months, and this job is
        // linked to it, so when it is done the next one moves on by itself (office3.js, compLinkSweep)
        v.serviceEvery = +$('bRepM').value || 12; v.serviceDue = date; v.serviceType = t;
        v.compSkip = v.compSkip || {};
        v.compSkip.serviceDue = { date: date, reason: 'Already booked in', note: j.no, job: j.id, jobNo: j.no, by: 'Office', at: new Date().toISOString() };
        var nm2 = WS.compNextDue ? WS.compNextDue(v, 'serviceDue', date) : '';
        more = ' Repeats every ' + v.serviceEvery + ' month' + (v.serviceEvery === 1 ? '' : 's') + (nm2 ? ', next one ' + WS.dateShort(nm2) : '') + '.';
        WS.audit(j, 'Office', 'Booked on a schedule: ' + t + ' every ' + v.serviceEvery + ' month' + (v.serviceEvery === 1 ? '' : 's'));
        WS.audit(v, 'Office', t + ' on repeat every ' + v.serviceEvery + ' month' + (v.serviceEvery === 1 ? '' : 's') + ', first ' + WS.dateUK(date) + ' (' + j.no + ')');
      } else if ($('bRep').value === 'sched' && v) {
        // on a schedule: this date is the first inspection and it comes round every so many weeks
        v.pmiWeeks = +$('bRepW').value || 6; v.nextPmi = date; v.pmiMoves = {};
        var nx = WS.parse(date); nx.setDate(nx.getDate() + v.pmiWeeks * 7);
        more = ' Repeats every ' + v.pmiWeeks + ' weeks, next one ' + WS.dateShort(WS.iso(nx)) + '.';
        WS.audit(j, 'Office', 'Booked on a schedule, every ' + v.pmiWeeks + ' weeks');
      }
      WS.save();
      O.bookinDraft = {}; O.bookinSaved = true;   // it is a job card now: leaving this screen has nothing to discard
      WS.toast(j.no + ' created for ' + (v ? v.reg : t) + '.' + more, 'ok');
      O.go(fit ? 'planner' : 'board');
    };
  };

  O.addOperator = function () {
    var m = O.modal('New operator',
      '<label class="f"><span class="lb">Business name</span><input class="in" id="nOp"></label>' +
      '<div class="row"><label class="f"><span class="lb">Contact</span><input class="in" id="nCon"></label>' +
      '<label class="f"><span class="lb">Phone</span><input class="in" id="nPh"></label></div>' +
      '<label class="f"><span class="lb">Email</span><input class="in" id="nEm" type="email"></label>' +
      '<div class="row"><label class="f"><span class="lb">Labour rate</span><input class="in" id="nRate" type="number" value="' + WS.state.settings.labourRate + '"></label>' +
      '<label class="f"><span class="lb">Parts markup %</span><input class="in" id="nMk" type="number" value="' + WS.state.settings.markup + '"></label>' +
      O.termsField('nTerms', WS.state.settings.paymentTerms != null && WS.state.settings.paymentTerms !== '' ? WS.state.settings.paymentTerms : 30) + '</div>',
      'Add the operator', function () {
        var nm = $('nOp').value.trim();
        if (!nm) { WS.toast('Give the operator a name.', 'bad'); return; }
        var o = {
          id: WS.uid('o'), name: nm, contact: $('nCon').value, phone: $('nPh').value,
          email: $('nEm').value, trade: '', portalPin: String(7000 + WS.state.operators.length + 1),
          terms: isNaN(O.termsRead('nTerms')) ? 30 : O.termsRead('nTerms'),
          labourRate: parseFloat($('nRate').value) || WS.state.settings.labourRate,
          discount: 0, markup: parseFloat($('nMk').value) || WS.state.settings.markup, creditLimit: ''
        };
        WS.state.operators.push(o);
        WS.save();
        O.bookinDraft.op = o.id;
        O.closeModal();
        O.render();
        WS.toast(nm + ' added.', 'ok');
      });
    setTimeout(function () { $('nOp').focus(); }, 60);
    return m;
  };

  /* add a vehicle from the Vehicles screen: whose it is first, then the usual New vehicle box with the reg already in it */
  O.addVehicleAsk = function (reg) {
    var ops = WS.state.operators.slice().sort(function (a, b) { return String(a.name).localeCompare(String(b.name)); });
    O.modal('Add a vehicle', '<label class="f"><span class="lb">Whose vehicle is it?</span><select class="in" id="avOp"><option value="">Pick the customer</option>' +
      O.opts(ops, O.vehFilter.op, 'id', 'name') + '</select></label>' +
      '<div class="hint">Not on the list? Add them on Customers first, then come back.</div>', 'Next', function () {
        var opId = $('avOp').value;
        if (!opId) { WS.toast('Pick the customer first.', 'bad'); return; }
        var n0 = WS.state.vehicles.length;
        O.addVehicle(opId);
        var r = $('nReg');
        if (r && reg) { r.value = String(reg).toUpperCase(); r.dispatchEvent(new Event('input', { bubbles: true })); }
        var okb = document.querySelector('.modal [data-ok]');
        if (okb) okb.addEventListener('click', function () {
          setTimeout(function () {   // once it is added, show it on the list
            if (WS.state.vehicles.length <= n0 || O.screen !== 'vehicles') return;
            var nv = WS.state.vehicles[WS.state.vehicles.length - 1];
            O.vehFilter.q = nv.reg; O.vehFilter.op = ''; O.vehFilter.type = ''; O.vehFilter.vor = '';
            O.render();
          }, 0);
        });
      });
  };

  O.addVehicle = function (opId) {
    if (!opId) { WS.toast('Pick an operator first.', 'bad'); return; }
    O.modal('New vehicle',
      '<div class="row"><label class="f"><span class="lb">Registration</span><input class="in" id="nReg" style="text-transform:uppercase"></label>' +
      '<label class="f"><span class="lb">Type</span><select class="in" id="nType">' +
      O.opts(['Skip loader 18t', 'Skip loader 26t', 'Hook loader 32t', 'Tipper 32t', 'Tractor unit 44t', 'Rigid box 18t', 'Tipping trailer', 'Curtainsider trailer'].concat(WS.VAN_TYPES).concat([WS.OTHER_TYPE])) +
      '</select><input class="in" id="nTypeOther" maxlength="40" placeholder="Type it, like Minibus or Car" hidden style="margin-top:6px"></label></div>' +
      '<div class="hint" id="nVanHint" style="margin:-4px 0 10px"></div>' +
      '<div id="nNear"></div>' +
      '<div class="row"><label class="f"><span class="lb">Make</span><input class="in" id="nMake"></label>' +
      '<label class="f"><span class="lb">Model</span><input class="in" id="nModel"></label>' +
      '<label class="f"><span class="lb">Odometer km</span><input class="in" id="nOdo" type="number" value="0"></label></div>' +
      '<div class="row"><label class="f"><span class="lb">Inspections every</span><select class="in" id="nPmi" onchange="var f=document.getElementById(\'nNextF\');if(f)f.style.display=this.value===\'none\'?\'none\':\'\'"><option value="6">6 weeks</option><option value="8">8 weeks</option><option value="10">10 weeks</option><option value="12">12 weeks</option><option value="none">We don\'t inspect this one</option></select></label>' +
      '<label class="f" id="nNextF"><span class="lb">Next inspection</span><input class="in" id="nNext" type="date" value="' + WS.day(14) + '"></label>' +
      '<label class="f"><span class="lb">Annual test</span><input class="in" id="nTest" type="date" value="' + WS.day(180) + '"></label></div>',
      'Add the vehicle', function () {
        var rg = $('nReg').value.trim().toUpperCase();
        if (!rg) { WS.toast('Give it a registration.', 'bad'); return; }
        var tyO = $('nType').value === WS.OTHER_TYPE ? ($('nTypeOther').value || '').trim() : '';
        if ($('nType').value === WS.OTHER_TYPE && !tyO) { WS.toast('Type what kind of vehicle it is, or pick one from the list.', 'bad'); $('nTypeOther').focus(); return; }
        // a reg one character off one already on a fleet: asked once, "Did you mean" (regnear.js)
        var fill0 = O._dvlaFill && O._dvlaFill.reg === rg.replace(/[^A-Z0-9]/g, '') ? O._dvlaFill.fields : null;
        if (WS.regNearAsk && WS.regNearAsk({ reg: rg, opId: opId, dv: fill0, box: $('nNear'), go: function (c) {
          if (!c.v) { var b = document.querySelector('.modal [data-ok]'); if (b) b.click(); return; }
          O.bookinDraft.op = c.v.operatorId; O.bookinDraft.veh = c.v.id; O.closeModal(); O.render();
          WS.toast(c.v.reg + ' is on ' + WS.shortName((WS.operator(c.v.operatorId) || {}).name || '') + '\'s fleet already: picked that one.', 'ok');
        } })) return;
        var v = {
          id: WS.uid('v'), reg: rg, vin: '', make: $('nMake').value, model: $('nModel').value,
          year: new Date().getFullYear(), type: tyO || $('nType').value, operatorId: opId,
          odometer: parseInt($('nOdo').value, 10) || 0,
          pmiWeeks: parseInt($('nPmi').value, 10) || 6, noPmi: $('nPmi').value === 'none',   // Lily, 3 Dec: some are only in for defects
          lastPmi: '', nextPmi: $('nPmi').value === 'none' ? '' : $('nNext').value, annualTest: $('nTest').value,
          brakeTest: '', tacho: '', loler: '', vor: false, notes: '', docs: []
        };
        var fill = O._dvlaFill;   // looked up with the DVLA in this form
        if (fill && fill.reg === rg.replace(/[^A-Z0-9]/g, '')) {
          ['colour', 'fuel', 'year', 'firstReg', 'weightKg', 'euroStatus', 'taxDue', 'taxStatus'].forEach(function (k) { if (fill.fields[k]) v[k] = fill.fields[k]; });
          if (!v.make && fill.fields.make) v.make = fill.fields.make;
        }
        var mfill = O._dvsaFill;   // the DVSA's annual test date was put in the form; say where it came from
        if (mfill && mfill.reg === rg.replace(/[^A-Z0-9]/g, '') && v.annualTest === mfill.fields.annualTest) {
          v.annualTestSource = 'DVSA'; v.annualTestNote = mfill.fields.annualTestNote;
        }
        if (WS.isVanType(v.type)) v.class = 'LCV';   // a van: the LCV inspection interval, never the HGV one (22 Dec)
        WS.state.vehicles.push(v);
        WS.save();
        O.bookinDraft.veh = v.id;
        O.closeModal();
        O.render();
        WS.toast(rg + ' added.', 'ok');
      });
    O._nTypeTouched = false;
    $('nType').onchange = function () { O._nTypeTouched = true; WS.newVehVan(false); };
    setTimeout(function () { var r = $('nReg'); if (r) r.focus(); }, 60);   // closed already: nothing to focus
  };
  /* Vans (22 Dec: a Volkswagen Crafter looked up on New vehicle, and the Type list was all lorries and trailers). Van (up to
     3.5t) and Large van / LCV (3.5t to 7.5t) are class LCV, whose inspection interval is the LCV one in Settings (Inspections,
     reminders and wording); with none set there, a van is not inspected here unless someone picks an interval, so no 6 weekly
     inspection is assumed. Other lets any type be typed. The DVLA and DVSA look up picks Van from the weight or a van model,
     until someone picks a type themselves. */
  WS.VAN_TYPES = ['Van (up to 3.5t)', 'Large van / LCV (3.5t to 7.5t)'];
  WS.OTHER_TYPE = 'Other (type it)';
  WS.isVanType = function (t) { return WS.VAN_TYPES.indexOf(t) >= 0 || /^van\b|\bvan\b|\blcv\b/i.test(String(t || '')); };
  var VAN_MODELS = /crafter|transit|sprinter|transporter|caddy|vivaro|movano|ducato|boxer|relay|trafic|master\b|proace|partner|berlingo|expert|dispatch|e-?nv|primastar|interstar|nv200|nv300|nv400|daily 35|vito|citan|custom/i;
  WS.vanTypeFor = function (f) {
    f = f || {};
    var w = +f.weightKg || 0, txt = String(f.make || '') + ' ' + String(f.model || '');
    if (w > 0 && w <= 3500) return WS.VAN_TYPES[0];
    if (w > 3500 && w <= 7500 && VAN_MODELS.test(txt)) return WS.VAN_TYPES[1];
    if (!w && VAN_MODELS.test(txt)) return WS.VAN_TYPES[0];
    return '';
  };
  /* the New vehicle form: a van picked, by hand or from the look up */
  WS.newVehVan = function (auto) {
    var t = $('nType'); if (!t) return;
    var other = t.value === WS.OTHER_TYPE, ob = $('nTypeOther'); if (ob) ob.hidden = !other;
    if (!WS.isVanType(t.value)) return;
    var p = $('nPmi'), wk = +((WS.state.settings.pmiDefaults || {}).LCV) || 0;
    if (p) {
      if (wk && ![].some.call(p.options, function (o) { return o.value === String(wk); })) p.insertAdjacentHTML('afterbegin', '<option value="' + wk + '">' + wk + ' weeks</option>');
      p.value = wk ? String(wk) : 'none'; if (p.onchange) p.onchange();
    }
    var h = $('nVanHint'); if (h) h.innerHTML = '<b>A van:</b> ' + (wk ? 'inspected every ' + wk + ' weeks (the LCV interval in Settings)' : 'not inspected here unless you pick an interval') + '. Its MOT date comes from the DVSA when you look it up.' + (auto ? ' Picked from the look up: change it if it is wrong.' : '');
  };
  WS.newVehLooked = function (f) {
    var t = $('nType'); if (!t || O._nTypeTouched) return;
    var vt = WS.vanTypeFor(f); if (!vt) return;
    t.value = vt; WS.newVehVan(true);
  };


  /* ============================ vehicles ============================ */
  S.vehicles = function () {
    var st = WS.state, f = O.vehFilter, live = WS.liveVehicles(), nSold = st.vehicles.length - live.length;
    if (f.vor === 's' && !nSold) f.vor = '';
    var list = (f.vor === 's' ? st.vehicles.filter(function (x) { return WS.isSold(x); }) : live).filter(function (v) {
      if (f.op && v.operatorId !== f.op) return false;
      if (f.type && v.type !== f.type) return false;
      if (f.vor === 'y' && !v.vor) return false;
      if (f.vor === 'd') { var d = WS.dueState(v.nextPmi); if (!d || d.days > 14) return false; }
      if (f.q) {
        var q = f.q.toLowerCase(), qs = q.replace(/\s/g, '');
        // by the reg or their own number, with or without spaces (3 Dec: "sort and search by either")
        if ((v.reg + ' ' + v.make + ' ' + v.model + ' ' + v.type + ' ' + (v.fleetNo || '')).toLowerCase().indexOf(q) < 0 &&
          !(qs && (String(v.reg || '') + '|' + String(v.fleetNo || '')).toLowerCase().replace(/\s/g, '').indexOf(qs) >= 0)) return false;
      }
      return true;
    });
    // sorted by the reg, or by their own number (those with one first, in number order)
    var nat = function (a, b) { return String(a).localeCompare(String(b), 'en', { numeric: true, sensitivity: 'base' }); };
    if (f.sort === 'reg') list.sort(function (a, b) { return nat(a.reg || '', b.reg || ''); });
    else if (f.sort === 'own') list.sort(function (a, b) { var fa = WS.fleetNo(a), fb = WS.fleetNo(b); if (!!fa !== !!fb) return fa ? -1 : 1; return fa ? nat(fa, fb) : nat(a.reg || '', b.reg || ''); });
    var types = st.vehicles.map(function (v) { return v.type; }).filter(function (t, i, a) { return a.indexOf(t) === i; });

    return head('Vehicles', f.vor === 's' ? list.length + ' sold or no longer ours' : list.length + ' of ' + live.length + ' vehicles' + (nSold ? ' (' + nSold + ' sold, not counted)' : ''),
      '<button class="btn sm" id="vAdd">Add a vehicle</button><button class="btn alt sm" id="vExp">Export CSV</button>') +
      '<div class="card tight" style="margin-bottom:14px"><div class="row">' +
      '<input class="in" id="vQ" placeholder="Search reg, their number, make or model" value="' + esc(f.q) + '">' +
      '<select class="in" id="vOp"><option value="">Every operator</option>' + O.opts(st.operators, f.op, 'id', 'name') + '</select>' +
      '<select class="in" id="vType"><option value="">Every type</option>' + O.opts(types, f.type) + '</select>' +
      '<select class="in" id="vVor"><option value="">Everything</option>' +
      '<option value="y"' + (f.vor === 'y' ? ' selected' : '') + '>Off the road</option>' +
      '<option value="d"' + (f.vor === 'd' ? ' selected' : '') + '>PMI due or overdue</option>' +
      (nSold ? '<option value="s"' + (f.vor === 's' ? ' selected' : '') + '>Sold / removed (' + nSold + ')</option>' : '') + '</select>' +
      '<select class="in" id="vSort" aria-label="Sort"><option value="">As added</option><option value="reg"' + (f.sort === 'reg' ? ' selected' : '') + '>Sort by reg</option><option value="own"' + (f.sort === 'own' ? ' selected' : '') + '>Sort by their number</option></select>' +
      '</div></div>' +
      (list.length ? '<div class="vcards">' + list.map(function (v) {
        var o = WS.operator(v.operatorId), p = WS.dueState(v.nextPmi), a = WS.dueState(v.annualTest);
        return '<button type="button" class="vcard' + (v.vor ? ' vor' : '') + '" data-veh="' + v.id + '">' +
          '<div class="vc-top">' + WS.fleetLead(v) + '<span class="rl-plate">' + esc(v.reg) + '</span>' + WS.fleetTag(v) + (WS.isSold(v) ? chip('Sold ' + WS.dateShort(v.sold.date || String(v.sold.at).slice(0, 10)), 'bad') : v.vor ? chip('Off the road', 'bad') : '') + '</div>' +
          '<div class="vc-mk">' + esc((v.make + ' ' + v.model).trim() || 'Details to check') + '</div>' +
          '<div class="muted sm">' + esc(v.type) + (o ? ' · ' + esc(o.name) : '') + '</div>' +
          '<div class="vc-due"><div><span class="muted sm">Next PMI</span><b>' + (v.nextPmi ? WS.dateShort(v.nextPmi) : v.noPmi ? 'Not inspected here' : '-') + '</b>' + (p ? pill(p.short, p.cls) : '') + '</div>' +
          '<div><span class="muted sm">Annual test</span><b>' + (v.annualTest ? WS.dateShort(v.annualTest) : '-') + '</b>' + (a && a.days <= 30 ? pill(a.short, a.cls) : '') + '</div>' +
          '<div><span class="muted sm">Odometer</span><b>' + (v.odometer ? v.odometer.toLocaleString('en-GB') + ' km' : '-') + '</b></div></div>' +
          '</button>';
      }).join('') + '</div>' : (function () {
        // nothing found: if a reg was typed, offer to add it (2 Dec: "when I type the registration in there's nowhere to add a new vehicle")
        var q = String(f.q || '').trim().toUpperCase();
        if (!/^[A-Z0-9 ]{2,10}$/.test(q) || f.type || f.vor) return empty('Nothing matches that.');
        return '<div class="empty">No vehicle matches ' + esc(q) + '.<div style="margin-top:12px"><button class="btn" id="vAddQ" data-q="' + esc(q) + '">Add ' + esc(q) + ' as a new vehicle</button></div></div>';
      })());
  };

  W.vehicles = function () {
    var q = $('vQ');
    q.oninput = function () { O.vehFilter.q = q.value; var p = q.selectionStart; O.render(); var n = $('vQ'); n.focus(); n.setSelectionRange(p, p); };
    $('vOp').onchange = function () { O.vehFilter.op = this.value; O.render(); };
    $('vType').onchange = function () { O.vehFilter.type = this.value; O.render(); };
    $('vVor').onchange = function () { O.vehFilter.vor = this.value; O.render(); };
    if ($('vSort')) $('vSort').onchange = function () { O.vehFilter.sort = this.value; O.render(); };
    document.querySelectorAll('[data-veh]').forEach(function (r) { r.onclick = function () { O.vehicleFile(r.dataset.veh); }; });
    if ($('vAdd')) $('vAdd').onclick = function () { O.addVehicleAsk(''); };
    if ($('vAddQ')) $('vAddQ').onclick = function () { O.addVehicleAsk(this.dataset.q); };
    $('vExp').onclick = function () {
      var rows = [['Reg', 'Make', 'Model', 'Type', 'Operator', 'Odometer', 'Next PMI', 'Annual test', 'Brake test', 'Tacho', 'LOLER', 'VOR']];
      WS.liveVehicles().forEach(function (v) {
        var o = WS.operator(v.operatorId);
        rows.push([v.reg, v.make, v.model, v.type, o ? o.name : '', v.odometer, v.nextPmi, v.annualTest, v.brakeTest, v.tacho, v.loler, v.vor ? 'Yes' : 'No']);
      });
      WS.download('vehicles-' + WS.day(0) + '.csv', WS.csv(rows));
      WS.toast('Vehicle list downloaded.', 'ok');
    };
  };

  O.vehicleFile = function (id) {
    var v = WS.vehicle(id), o = WS.operator(v.operatorId);
    var jobs = WS.state.jobs.filter(function (j) { return j.vehicleId === id; })
      .sort(function (a, b) { return b.date.localeCompare(a.date); });
    var camp = WS.state.campaigns.filter(function (c) {
      return ((c.applies.make && c.applies.make === v.make) || (c.applies.type && c.applies.type === v.type)) && c.done.indexOf(v.id) < 0;
    });
    var checks = WS.state.checks.filter(function (c) { return c.vehicleId === id; }).slice(-5).reverse();

    var body =
      '<div class="grid g2" style="margin-bottom:14px">' +
      '<div><div class="muted sm">Operator</div><div class="b">' + esc(o ? o.name : '') + '</div>' +
      '<div class="muted sm" style="margin-top:8px">Make and model</div><div class="b">' + esc(((v.make || '') + ' ' + (v.model || '')).trim() + (v.year ? ' (' + v.year + ')' : '')) + '</div>' +
      '<div class="muted sm" style="margin-top:8px">Type</div><div class="b">' + esc(v.type) + '</div></div>' +
      '<div><div class="muted sm">VIN</div><div class="b mono">' + esc(v.vin || 'not recorded') + '</div>' +
      '<div class="muted sm" style="margin-top:8px">Their own number (fleet number)</div><div class="inline" style="gap:6px;flex-wrap:nowrap">' +
      '<input class="in" id="vfFleet" value="' + esc(v.fleetNo || '') + '" placeholder="Like 78856X" maxlength="40" style="max-width:190px;text-transform:uppercase">' +
      '<button class="btn alt sm" id="vfFleetSave" type="button">Save</button></div>' +
      '<div class="muted sm" style="margin-top:8px">Odometer</div><div class="b">' + (v.odometer ? v.odometer.toLocaleString('en-GB') + ' km' : 'not recorded') + '</div>' +
      '</div>' +
      '</div>' +
      (v.vor ? '<div class="flagbox"><b>Off the road.</b> ' + esc(v.notes) + '</div>' : '') +
      (camp.length ? '<div class="note" style="margin-bottom:12px"><b>Open campaigns:</b> ' +
        camp.map(function (c) { return esc(c.ref + ' ' + c.title); }).join(' · ') + '</div>' : '') +

      '<h3 style="margin:16px 0 8px">Compliance dates</h3>' +
      '<div class="tablewrap"><table class="tbl"><tbody>' +
      WS.DUE_KINDS.map(function (k) {
        var d = v[k.key], st2 = WS.dueState(d);
        return '<tr><td>' + esc(k.label) + '</td><td>' + (d ? WS.dateUK(d) : '<span class="muted">not applicable</span>') + '</td>' +
          '<td class="num">' + (st2 ? pill(st2.label, st2.cls) : '') + '</td></tr>';
      }).join('') + '</tbody></table></div>' +

      '<h3 style="margin:18px 0 8px">Documents on file</h3>' +
      '<div class="tablewrap"><table class="tbl"><tbody>' +
      ((v.docs || []).length ? v.docs.map(function (d) {
        return '<tr><td>' + esc(d.name) + '</td><td class="num muted sm">uploaded ' + WS.dateUK(d.at) + '</td></tr>';
      }).join('') : '<tr><td>' + empty('No documents uploaded.') + '</td></tr>') + '</tbody></table></div>' +

      (checks.length && WS.DRIVER_CHECKS !== false ? '<h3 style="margin:18px 0 8px">Last driver checks</h3><ul class="feed">' +
        checks.map(function (c) {
          var dr = WS.driver(c.driverId);
          return '<li><div class="ic ' + (c.defects.length ? 'bad' : 'ok') + '">' + (c.defects.length ? '!' : '✓') + '</div>' +
            '<div><div class="t">' + esc(dr ? dr.name : 'Driver') + (c.defects.length ? ' reported ' + esc(c.defects[0].item) : ' · nil defect') + '</div>' +
            '<div class="s">' + esc(c.location || '') + '</div></div>' +
            '<div class="w">' + esc(WS.dateShort(c.date)) + '</div></li>';
        }).join('') + '</ul>' : '') +

      '<h3 style="margin:18px 0 8px">Job history</h3>' +
      '<div class="tablewrap"><table class="tbl"><thead><tr><th>Date</th><th>Job</th><th class="hide-sm">Fitter</th><th>Status</th><th class="num">Hours</th></tr></thead><tbody>' +
      (jobs.length ? jobs.slice(0, 25).map(function (j) {
        var f = WS.fitter(j.fitterId);
        return '<tr class="click" data-vjob="' + j.id + '"><td>' + WS.dateShort(j.date) + '</td>' +
          '<td>' + esc(j.type) + '<div class="muted sm">' + esc(j.no) + '</div>' + (WS.techWriteUpHtml ? WS.techWriteUpHtml(j, true) : '') + '</td>' +
          '<td class="hide-sm">' + esc(f ? f.name : '') + '</td>' +
          '<td>' + pill(WS.statusLabel(j.status), WS.statusCls(j.status)) + '</td>' +
          '<td class="num">' + WS.hrs(WS.hoursOn(j)) + '</td></tr>';
      }).join('') : '<tr><td colspan="5">' + empty('No jobs yet.') + '</td></tr>') +
      '</tbody></table></div>';

    var m = O.modal(v.reg + ' · ' + v.make + ' ' + v.model, body, v.vor ? 'Back on the road' : 'Mark off the road',
      function () {
        v.vor = !v.vor;
        if (!v.vor) v.notes = '';
        WS.save(); O.closeModal(); O.render();
        WS.toast(v.reg + (v.vor ? ' marked off the road.' : ' back on the road.'), v.vor ? 'bad' : 'ok');
      }, 'wide',
      '<button class="btn alt" id="vBook">Book it in</button>');
    m.querySelectorAll('[data-vjob]').forEach(function (r) { r.onclick = function () { O.jobCard(r.dataset.vjob); }; });
    if ($('vfFleet')) {
      var fsave = function () {
        var nv = $('vfFleet').value.trim().toUpperCase().slice(0, 40);
        if (nv === String(v.fleetNo || '')) { WS.toast('No change to save.', 'ok'); return; }
        v.fleetNo = nv; WS.save();
        WS.toast(nv ? v.reg + ' now shows ' + nv + ' beside it.' : v.reg + ': their number taken off.', 'ok');
      };
      $('vfFleetSave').onclick = fsave;
      $('vfFleet').onkeydown = function (e) { if (e.key === 'Enter') { e.preventDefault(); fsave(); } };
    }
    $('vBook').onclick = function () {
      O.bookinDraft = { op: v.operatorId, veh: v.id, type: 'PMI', est: WS.stdTime('PMI') };
      O.closeModal(); O.go('bookin');
    };
  };
})();
