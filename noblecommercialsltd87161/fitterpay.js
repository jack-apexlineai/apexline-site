/* Fitter pay: hours off the clock, each fitter's day or hourly rate, overtime and
   extras, and one spreadsheet for the accountant. Pick a period, answer the overtime
   and extras question for each fitter, say who gets it, send.
   Live: nothing is sent by the system yet. The last step downloads the spreadsheet and opens the user's own
   email to the accountant, ready to attach and send. Sending straight from the system comes with the email set-up.
   Loaded before office3.js, which boots the app. */
(function () {
  var $ = WS.$, esc = WS.esc, O = WS.O;
  var S = O.SCREENS, W = O.WIRE;
  var stat = O.stat, head = O.head, empty = O.empty;

  var OFFER_XLSX = false;                       // this demo does not load an Excel library
  var TO_KEY = String(WS.KEY).split(':')[0] + ':payTo';
  var DEFAULT_TO = 'accounts@example-accountants.co.uk';
  var STEPS = ['Period', 'Who is on payroll', 'Overtime and extras', 'Who gets it', 'Send'];

  O.payMode = 'week';
  O.payFrom = ''; O.payTo = '';

  function r2(n) { return Math.round((+n || 0) * 100) / 100; }
  function otMult() { var v = +WS.state.settings.overtimeRate; return v > 0 ? v : 1.25; }   // the Settings default is 1.25 (audit A9: some places fell back to 1.5)
  /* the unpaid lunch on a day of so many hours: Settings > Pay rules (30 minutes, on any day over "lunch after"), whether or not
     the rules are switched on. Never the lunch they happened to tap (audit C3) */
  /* a day with no lunch taken (4 Dec call, George: "when I add a day to say did they take a lunch or not", and on clock off "a bar
     to say no lunch was taken"): the day entry carries noLunch true, and no unpaid lunch comes off that day. Set on the iPad at
     clock off, or in the office (Mend a day, Add the day). False or missing: the lunch comes off as the Pay rules say. */
  WS.noLunchOn = function (f, d) { var e = f && d && WS.dayEntry ? WS.dayEntry(f, d) : null; return !!(e && e.noLunch === true); };
  /* the lunch to take off a day from its split: the lunch rule, less Not paid minutes already over a recorded lunch (review 9 Dec) */
  WS.lunchLess = function (sp, f, d) { var on = sp.span != null ? sp.span : sp.onSite; return Math.max(0, WS.lunchFor(sp.spanFull || on, f, d) - (sp.unpaidLunch || 0)); };
  WS.lunchFor = function (h, f, d) { if (f && d && WS.noLunchOn(f, d)) return 0; var pr = WS.state.settings.payRules || {}, after = pr.lunchAfter != null && pr.lunchAfter !== '' ? +pr.lunchAfter : 6, mins = pr.lunchMins != null && pr.lunchMins !== '' ? +pr.lunchMins : 30; return h > after ? Math.min(h, mins / 60) : 0; };
  /* pay is the owner's: anyone else is told, never shown "Saved" for a change the database will refuse (audit A1) */
  WS.payBlocked = function () { if (WS.isOwner && !WS.isOwner()) { WS.toast('Only the owner can change pay at the moment, so this was not saved. Ask George.', 'bad'); return true; } return false; };
  function f2(n) { return r2(n).toFixed(2); }
  function addDays(iso, n) { var d = WS.parse(iso); d.setDate(d.getDate() + n); return WS.iso(d); }
  function plural(n, one, many) { return n + ' ' + (n === 1 ? one : many); }
  function andList(a) { return a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1]; }

  /* ---------------- pay rates ---------------- */
  /* only the rate the office set: a fitter with no rate pays 0 here and shows "Add pay rate", never a made up number */
  WS.payOf = function (f) {
    var type = f && f.payType === 'day' ? 'day' : 'hour';
    if (f && f.ownerUnpaid) return { type: type, rate: 0, missing: false, owner: true };   // the owner on the tools: not paid through Fitter pay
    var rate = parseFloat(f && f.payRate);
    return { type: type, rate: rate > 0 ? rate : 0, missing: !(rate > 0) };
  };
  WS.payLabel = function (f) {
    var p = WS.payOf(f);
    return p.owner ? 'Owner, not paid' : p.missing ? 'No pay rate yet' : WS.money(p.rate) + (p.type === 'day' ? ' a day' : ' an hour');
  };

  /* the two fields on the Settings edit and add a fitter boxes */
  O.payFields = function (f) {
    if (WS.isOwner && !WS.isOwner()) return '';   // pay is the owner's alone
    var p = WS.payOf(f);
    return '<div class="row"><label class="f"><span class="lb">Paid by</span><select class="in payv" id="fPT">' +
      '<option value="hour"' + (p.type === 'hour' ? ' selected' : '') + '>The hour</option>' +
      '<option value="day"' + (p.type === 'day' ? ' selected' : '') + '>The day</option></select></label>' +
      '<label class="f"><span class="lb">Pay rate £ (day or hour)</span><input class="in payv" id="fPR" type="number" step="0.01" min="0" placeholder="Add pay rate" value="' + (p.missing ? '' : f2(p.rate)) + '"></label></div>';
  };
  O.payRead = function (f) {
    var t = $('fPT'), r = $('fPR');
    if (!t || !r) return;
    if (WS.payBlocked()) return 'blocked';
    if (!(parseFloat(r.value) > 0) && +f.payRate > 0) return 'Put a pay rate in for ' + (f.name || 'them') + ': they had one before. To stop paying someone, suspend them on Team.';
    f.payType = t.value === 'day' ? 'day' : 'hour';
    var v = parseFloat(r.value);
    if (v > 0) f.payRate = r2(v);   // left empty: no rate yet, nothing made up
  };

  /* ---------------- periods ---------------- */
  var MODES = [['week', 'This week'], ['lastweek', 'Last week'], ['month', 'This month'], ['lastmonth', 'Last month'], ['custom', 'Dates']];
  function monthRange(off) {
    var d = WS.today(); d.setDate(1); d.setMonth(d.getMonth() + off);
    return [WS.iso(d), WS.iso(new Date(d.getFullYear(), d.getMonth() + 1, 0))];
  }
  WS.payPeriod = function (mode) {
    if (mode === 'lastweek') return [WS.weekStart(-1), addDays(WS.weekStart(-1), 6)];
    if (mode === 'month') return monthRange(0);
    if (mode === 'lastmonth') return monthRange(-1);
    if (mode === 'custom' && O.payFrom && O.payTo) return O.payFrom <= O.payTo ? [O.payFrom, O.payTo] : [O.payTo, O.payFrom];
    return [WS.weekStart(0), addDays(WS.weekStart(0), 6)];
  };
  function periodLabel(p) { return WS.dateUK(p.from) + ' to ' + WS.dateUK(p.to); }
  WS.payFile = function (p, ext) {
    // a whole calendar month reads better as fitter-pay-2026-10
    var whole = p.from.slice(8) === '01' && p.to === WS.iso(new Date(+p.from.slice(0, 4), +p.from.slice(5, 7), 0));
    return 'fitter-pay-' + (whole ? p.from.slice(0, 7) : p.from + (p.from !== p.to ? '-to-' + p.to : '')) + '.' + (ext || 'csv');
  };

  /* ---------------- the maths ----------------
     A day's hours are the gate clock (in to out, less half an hour for lunch on a
     day over 6 hours), or the job clock ons if they add up to more. Hourly fitters
     get their rate for up to the overtime threshold each day. Day rate fitters get a
     day for each day worked, half a day under 6 hours. Hours past the threshold are
     only paid once the office adds them as overtime, and a few minutes past it
     (under a quarter of an hour) is not flagged. */
  function gateHours(c, raw, f) {
    var st = WS.state.settings, s = new Date(c.start).getTime(), e;
    if (c.end) e = new Date(c.end).getTime();
    else e = Math.min(Date.now(), s + ((st.dayHours || 8) + 0.5) * 3600000);   // still on site: up to a normal day
    var h = (e - s) / 3600000;
    if (h <= 0) return 0;
    // a day marked no lunch taken (the day entry's noLunch, as on every other path) keeps the whole day (6 Dec review)
    return raw ? h : h > 6 && !(f && WS.noLunchOn(f, c.date)) ? h - 0.5 : h;
  }
  /* the rules in force for a technician, or null: Settings > Pay rules switched on, and the office has put him on them */
  WS.payRulesOf = function (f) {
    var s = WS.state.settings, pr = s.payRules || {};
    if (!pr.on || !f || !f.onPayRules) return null;
    return { normal: +f.dayHours || +s.dayHours || 8, weekendRate: +pr.weekendRate || 1.25, lunch: (pr.lunchMins != null ? +pr.lunchMins : 30) / 60, lunchAfter: pr.lunchAfter != null ? +pr.lunchAfter : 6, sundayAsSat: pr.sundayAsSat !== false,
      bankRate: +s.bankHolidayRate > 0 ? +s.bankHolidayRate : +pr.weekendRate || 1.25 };   // a bank holiday worked, not booked off (Settings > Pay)
  };
  /* the weekend and bank holiday rates with the daily rules switched off: the same Settings figures the rules use */
  WS.payRatesOff = function () {
    var s = WS.state.settings, pr = s.payRules || {};
    return { weekendRate: +pr.weekendRate || 1.25, bankRate: +s.bankHolidayRate > 0 ? +s.bankHolidayRate : +pr.weekendRate || 1.25, sundayAsSat: pr.sundayAsSat !== false, off: true };
  };
  /* one day under the rules: { date, clocked, lunch, paid, normal, ot, weekend, hol, sick, other } in hours */
  WS.payDayOf = function (f, d, R, gateRawH) {
    R = R || WS.payRulesOf(f);
    var out = { date: d, clocked: 0, lunch: 0, paid: 0, normal: 0, ot: 0, weekend: 0, bank: 0, hol: 0, sick: 0, other: 0, jobs: 0 };
    if (!R) return out;
    var clocked = gateRawH || 0, ap = WS.payApproved(f, d);
    var lunchOn = 0, unp = 0, unpL = 0;
    if (!clocked && WS.daySplit) { var sp = WS.daySplit(f, d); if (sp.open && !ap) { out.open = true; return out; } clocked = sp.span != null ? sp.span : sp.onSite || 0; lunchOn = sp.spanFull || 0; unp = sp.unpaid || 0; unpL = sp.unpaidLunch || 0; }
    var jobs = WS.jobTimeOn ? WS.jobTimeOn(f.id, d).actual : 0;   // the time clocked (the book time on a finish early yes is billed, never paid)
    var lunch = Math.max(0, (Math.max(clocked, lunchOn) > R.lunchAfter && !WS.noLunchOn(f, d) ? R.lunch : 0) - unpL);   // Not paid over a recorded lunch is not taken twice
    // a college day (4 Dec, George: "they're still at work, still get paid for it") is paid as his normal day, on top of anything clocked
    var col = WS.collegeHours ? WS.collegeHours(f, d) : 0;
    var paid = ap ? r2(Math.max(0, +ap.h)) : r2(Math.max(0, clocked - lunch, jobs - unp) + col);   // never below nothing (review 9 Dec: a day all Not paid gave -0.5h)   // approved by the office: that figure (8 Dec)
    if (ap) out.approved = ap;
    out.clocked = r2(clocked); out.lunch = r2(lunch); out.jobs = r2(jobs); out.paid = paid; out.college = r2(col);
    var wd = WS.parse(d).getDay(), weekend = wd === 6 || (wd === 0 && R.sundayAsSat);
    var e = WS.timeOff ? WS.timeOff(f.id, d) : null;
    // a bank holiday not booked off is a working day, every hour at the bank holiday rate (4 Dec call: "they get paid the time and a quarter to work it")
    var bank = !weekend && wd !== 0 && wd !== 6 && WS.bankHol && WS.bankHol(d) && !(e && e.kind === 'Holiday');
    if (weekend) out.weekend = paid;
    else if (bank) { out.bank = paid; out.bankName = WS.bankHol(d); }
    else if (WS.noOtOf(f)) { out.normal = paid; out.ot = 0; out.noOt = true; }   // no overtime: every weekday hour at his normal rate
    else { out.normal = r2(Math.min(paid, R.normal)); out.ot = r2(Math.max(0, paid - R.normal)); }
    if (e && e.kind !== 'College' && wd !== 0 && wd !== 6) {
      var oh = +e.hours > 0 ? Math.min(R.normal, +e.hours) : R.normal;
      if (e.kind === 'Holiday') out.hol = r2(oh); else if (e.kind === 'Sick') out.sick = r2(oh); else out.other = r2(oh);
    }
    return out;
  };
  function pct(a, b) { return b ? Math.round(a / b * 100) + '%' : '0%'; }
  /* one day's paid hours for a technician: the same number on Fitter pay, Timesheets and the reports (4 Dec call:
     Timesheets showed Aaron 1h 46m, his job clocks only, and a day George added by hand for Peter showed nothing, while
     pay used the whole day). The gate clock, or the app's Clock on to Clock off when that is switched on, less lunch; or
     the job clocks if more; plus a college day. On the daily rules, the rules' paid hours. */
  /* Paid hours approved by the office (8 Dec, George, Danielle and Lily: "the office has the final say on paid hours"). On a
     fitter's day: pay the clocked time, pay the worked time only (jobs, clinic, other, maintenance, waiting on parts: no
     unaccounted time, no lunch), or hours typed in. Kept on his record, f.payOk[date] = { mode, h, by, at, basis } (basis: the
     paid hours the clocks gave when it was approved). Pay uses the approved figure from then on, whatever the clocks say;
     the iPad never sends it (only changed fields are sent). Only the owner or someone with Manage users approves. */
  WS.PAY_OK_MODES = { clocked: 'the clocked time', worked: 'worked time only', typed: 'hours typed in' };
  WS.payApproved = function (f, d) { var a = f && f.payOk; return a && typeof a === 'object' && a[d] && a[d].h != null && isFinite(+a[d].h) ? a[d] : null; };
  WS.payApprovedText = function (x) { return 'Approved: pay ' + WS.dur(+x.h) + ' (' + (WS.PAY_OK_MODES[x.mode] || x.mode) + '), by ' + (x.by || 'the office') + (x.at && WS.whenUK ? ', ' + WS.whenUK(x.at) : ''); };
  WS.canApprovePay = function () { var u = WS.me && WS.me(); return !!(u && (u.owner || (u.perms && u.perms.users))) || !!(WS.isOwner && WS.isOwner()); };
  /* a day still going (clocked on, not off): its hours are not known yet, so it can not be approved (review 8 Dec) */
  WS.dayIsOpen = function (f, d) { var e = WS.dayEntry && WS.dayEntry(f, d); if (e && e.on && !e.off) return true; var sp = WS.daySplit ? WS.daySplit(f, d) : null; return !!(sp && sp.open); };
  WS.approvePay = function (f, d, mode, h, basis) {
    if (!WS.canApprovePay()) { WS.toast('Approving paid hours needs the owner or Manage users. Ask George.', 'bad'); return false; }
    h = r2(+h);
    if (!f || !d || !(h >= 0) || h > 48) { WS.toast('Put in the hours to pay, like 8.5.', 'bad'); return false; }
    if (h > 24 && !confirm('Pay ' + WS.dur(h) + ' for one day? That is more than 24 hours: check the clocks first.')) return false;   // asked, not refused (10 Dec)
    if (WS.dayIsOpen && WS.dayIsOpen(f, d)) { WS.toast(f.name + ' is not clocked off on ' + WS.dateShort(d) + '. Clock off or mend the day first, then approve.', 'bad'); return false; }   // review 8 Dec
    var u = WS.me && WS.me(), by = (u && (u.first || u.name)) || 'Office', all = f.payOk && typeof f.payOk === 'object' ? f.payOk : {}, keep = {};
    Object.keys(all).forEach(function (k) { if (k !== d) keep[k] = all[k]; });
    keep[d] = { mode: mode, h: h, by: by, at: WS.nowStamp(), basis: basis != null ? r2(+basis) : null };
    f.payOk = keep;
    f.timeEdits = (f.timeEdits || []).concat([{ at: WS.nowStamp(), by: by, date: d, what: 'Paid hours approved: ' + WS.dur(h) + ' (' + (WS.PAY_OK_MODES[mode] || mode) + ')' + (basis != null ? '; the clocks gave ' + WS.dur(+basis) : '') }]).slice(-200);
    WS.save();
    return true;
  };
  WS.unapprovePay = function (f, d) {
    if (!WS.canApprovePay() || !WS.payApproved(f, d)) return false;
    var u = WS.me && WS.me(), by = (u && (u.first || u.name)) || 'Office', keep = {};
    Object.keys(f.payOk).forEach(function (k) { if (k !== d) keep[k] = f.payOk[k]; });
    f.payOk = keep;
    f.timeEdits = (f.timeEdits || []).concat([{ at: WS.nowStamp(), by: by, date: d, what: 'Paid hours approval taken off: pay goes back to the clocks' }]).slice(-200);
    WS.save();
    return true;
  };
  WS.dayPaidHours = function (f, dd) {
    var ap0 = WS.payApproved(f, dd); if (ap0) return r2(+ap0.h);   // approved by the office: that figure
    return WS.dayPaidHoursRaw(f, dd);
  };
  WS.dayPaidHoursRaw = function (f, dd) {
    var st = WS.state, set = st.settings, R = WS.payRulesOf ? WS.payRulesOf(f) : null, g = null, gr = 0, appSp = null;
    (st.dayClocks || []).forEach(function (c) { if (c.fitterId === f.id && c.date === dd) { g = (g || 0) + gateHours(c, false, f); gr += gateHours(c, true); } });
    if (R) return WS.payDayOf(f, dd, R, gr).paid;
    if (g == null && WS.daySplit && set.payFromAppClock === true) {
      var sp = WS.daySplit(f, dd), on = sp.span != null ? sp.span : sp.onSite;
      if (sp.open) return 0;   // not clocked off: held until the day is mended (it shows on Fitter pay)
      if (on) g = Math.max(0, on - WS.lunchLess(sp, f, dd));
      appSp = sp;
    }
    /* Not paid comes off only a day the app's clock gives: a gate clock day is the gate's, the same as on the pay rules (review 9 Dec) */
    var job = WS.jobTimeOn ? WS.jobTimeOn(f.id, dd).actual : 0, unp = appSp ? (appSp.unpaid || 0) : 0;
    return r2(Math.max(0, g || 0, job - unp) + (WS.collegeHours ? WS.collegeHours(f, dd) : 0));
  };
  /* where a technician's overtime starts: his own normal day (Settings, Hours in a day; Danielle, 3 Dec: "Vilma 10hr days"),
     else the workshop's overtime after */
  /* no overtime for this person (Danielle, 9 Dec: "he isn't paid overtime he is standard hourly rate"): every hour at his normal rate; nothing past his normal
     day waits to be added; weekends and bank holidays as the pay rules say. f.otLog says who set it and when. */
  WS.noOtOf = function (f) { return !!(f && f.noOvertime); };
  WS.otModeHtml = function (f, attr) {
    var on = WS.noOtOf(f), last = (f.otLog || []).slice(-1)[0];
    return '<select class="in" ' + attr + '="' + WS.esc(f.id) + '" style="font-weight:700' + (on ? ';border-color:var(--warn,#b45309)' : '') + '">' +
      '<option value="ot"' + (on ? '' : ' selected') + '>Paid at overtime rate</option>' +
      '<option value="none"' + (on ? ' selected' : '') + '>No overtime, every hour at normal rate</option></select>' +
      (last ? '<div class="muted sm" data-otlog="' + WS.esc(f.id) + '">' + WS.esc(last.what + ' by ' + last.by + ', ' + WS.dateShort(String(last.at).slice(0, 10))) + '</div>' : '');
  };
  WS.setNoOt = function (f, on) {
    if (!f || WS.noOtOf(f) === !!on) return false;
    var u = WS.me && WS.me(), by = u ? (u.first ? u.first + (u.last ? ' ' + u.last : '') : u.name || 'Office') : 'Office';
    if (on) f.noOvertime = true; else delete f.noOvertime;
    f.otLog = (f.otLog || []).concat([{ at: WS.nowStamp(), by: by, what: on ? 'Set to no overtime' : 'Set to paid at overtime rate' }]).slice(-20);
    return true;
  };
  WS.otAfterOf = function (f) { var s = WS.state.settings; return +(f && f.dayHours) > 0 ? +f.dayHours : (s.overtimeAfter || 8); };
  /* the overtime rate a technician is offered: his own (Settings, the pay boxes), else his rate times the workshop's overtime
     rate (4 Dec call: Vilma's own overtime rate is her normal 18 an hour, the box offered 22.50) */
  WS.otRateOf = function (f, hourly) { return +(f && f.otRate) > 0 ? r2(+f.otRate) : r2(hourly * otMult()); };
  /* pick: the people ticked for this send (Danielle, 28 Dec: "not all of our guys are on payroll"); missing: everyone */
  WS.fitterPay = function (from, to, byPeriod, pick) {
    var st = WS.state, set = st.settings, ot = set.overtimeAfter || 8, otx = otMult();
    var days = [];
    for (var d = from; d <= to; d = addDays(d, 1)) days.push(d);
    var key = from + '|' + to, saved = (st.payExtras || {})[key] || {};
    /* each person is paid weekly or monthly (Danielle, 3 Dec: "I do weekly pay and monthly pay for different staff"): a week
       shows the weekly staff, a month the monthly ones; anyone not set yet shows in both; picked dates show everyone */
    var span = WS.daysBetween ? WS.daysBetween(from, to) : 6, want = !byPeriod || O.payMode === 'custom' ? '' : span <= 7 ? 'week' : 'month';   // only the Fitter pay screen and its send: reports and profit count everyone
    var rows = set.fitters.filter(function (f) { return (!want || !f.payPeriod || f.payPeriod === want) && (!pick || pick.indexOf(f.id) >= 0); }).map(function (f) {
      var pay = WS.payOf(f), gate = {}, job = {};
      var gateRaw = {};
      (st.dayClocks || []).forEach(function (c) {
        if (c.fitterId === f.id && c.date >= from && c.date <= to) { gate[c.date] = (gate[c.date] || 0) + gateHours(c, false, f); gateRaw[c.date] = (gateRaw[c.date] || 0) + gateHours(c, true); }
      });
      /* only when the owner has switched it on (Settings, Fitters' day): with no gate clock that day, the fitter's own Clock on
         and Clock off in their app, less the lunch they recorded (or half an hour on a day over 6 hours when they did not
         record one). Off, pay and efficiency count exactly what they always did. */
      if (WS.daySplit && set.payFromAppClock === true) days.forEach(function (dd) {
        if (gate[dd] != null) return;
        var sp = WS.daySplit(f, dd), on = sp.span != null ? sp.span : sp.onSite; if (!on || sp.open) return;
        gate[dd] = Math.max(0, on - WS.lunchLess(sp, f, dd));
      });
      st.jobs.forEach(function (j) {
        (j.clockOns || []).forEach(function (c) {
          var dd = String(c.start).slice(0, 10);
          if (c.fitterId !== f.id || dd < from || dd > to || (WS.clockNoPay && WS.clockNoPay(j, c))) return;   // noPay: taken off this day's pay by the office
          var s = new Date(c.start).getTime(), e = c.end ? new Date(c.end).getTime() : Date.now();
          if (e > s) job[dd] = (job[dd] || 0) + (e - s) / 3600000;
        });
      });
      /* the overtime rules (Danielle, 3 Dec, 55768: "Per day. Anything over 8 for will, gav, Steve, Ryan, aiden, Harvir. Vilma 10hr
         days. Saturdays all time and quarter. Lunch is unpaid 30mins"): for a technician the office has put on them (Settings >
         Pay rules), each day is worked out by itself: the clocked day (gate clock, or the app's Clock on to Clock off), less the
         unpaid lunch on a day long enough to have one, or the job clocks if more; on a weekday up to his normal day is basic and
         the rest is overtime at his overtime rate; every hour on a Saturday or Sunday is at the weekend rate; a booked holiday is
         paid at his normal day (or the hours put on it). Sick and other time off are listed, not paid here. */
      var R = WS.payRulesOf ? WS.payRulesOf(f) : null, otF = WS.otAfterOf(f), noOt = WS.noOtOf(f);
      var bankH = 0, bankDays = 0;
      var wkPast = 0, hours = 0, basicHours = 0, over = 0, worked = 0, labour = 0, satH = 0, holH = 0, sickH = 0, offH = 0, autoOt = 0, colH = 0, byDay = [], open = [], wkDays = 0;
      days.forEach(function (dd) {
        labour += job[dd] || 0;
        if (WS.daySplit && WS.daySplit(f, dd).open && !(gateRaw[dd] > 0) && !WS.payApproved(f, dd)) open.push(dd);   // never clocked off: held, said on screen
        if (R) {
          var g = WS.payDayOf(f, dd, R, gateRaw[dd]);
          if (g.paid || g.hol || g.sick || g.other) byDay.push(g);
          bankH += g.bank || 0;
          hours += g.paid; basicHours += g.normal; autoOt += g.ot; satH += g.weekend; holH += g.hol; sickH += g.sick; offH += g.other; colH += g.college || 0;
          if (g.paid) { var dw = g.paid >= 6 ? 1 : 0.5; if (g.weekend) wkDays += dw; else if (g.bank) bankDays += dw; else worked += dw; }   // a day rate pays a weekend day once, at the weekend rate (C4)
          return;
        }
        var colD = WS.collegeHours ? WS.collegeHours(f, dd) : 0; colH += colD;
        /* with the daily rules switched off (Danielle, 28 Dec, pk 58116: "the boys don't seem to have holiday hours, weekend pay, sick
           pay... despite putting the sick and the holiday in"): a booked holiday or sick day on a weekday, a weekend and a bank holiday
           worked still get their own lines, as on the rules. Only the overtime stays the office's to add. */
        var wdN = WS.parse(dd).getDay(), isWe = wdN === 6 || wdN === 0, off = WS.timeOff ? WS.timeOff(f.id, dd) : null;
        var isBank = !isWe && WS.bankHol && WS.bankHol(dd) && !(off && off.kind === 'Holiday');
        if (off && off.kind !== 'College' && !isWe) {
          var dh0 = WS.dayHoursOf ? WS.dayHoursOf(f) : 8, oh0 = +off.hours > 0 ? Math.min(dh0, +off.hours) : dh0;
          if (off.kind === 'Holiday') holH += oh0; else if (off.kind === 'Sick') sickH += oh0; else offH += oh0;
        }
        var h = WS.dayPaidHours(f, dd);   // a college day is a day at work
        if (!h) return;
        hours += h;
        var dw0 = h >= 6 ? 1 : 0.5;
        if (isWe) { satH += h; wkDays += dw0; return; }
        if (isBank) { bankH += h; bankDays += dw0; return; }
        basicHours += noOt ? h : Math.min(h, otF);
        if (!noOt && h - otF >= 0.25) over += h - otF;
        wkPast += Math.max(0, h - otF);
        worked += dw0;
      });
      hours = r2(hours); basicHours = r2(basicHours); over = r2(over); labour = r2(Math.min(labour, hours));
      var basic = pay.type === 'day' ? r2(worked * pay.rate) : r2(basicHours * pay.rate);
      var hourly = pay.type === 'day' ? pay.rate / (f.dayHours || set.dayHours || 8) : pay.rate;
      var x = saved[f.id] || null;
      var otHours = x && !x.none && !noOt ? r2(x.otHours) : 0, otRate = x && !x.none && !noOt ? r2(x.otRate) : 0;   // no overtime: one added before never counts
      var satPay = 0, holPay = 0, bankPay = 0, sickPay = 0;
      var RR = R || WS.payRatesOff();   // the weekend and bank holiday rates from Settings, with the daily rules on or off
      if (R) {   // the rules work out the overtime: only one off extras are asked for
        otHours = r2(autoOt); otRate = noOt ? 0 : WS.otRateOf(f, hourly);
      }
      satH = r2(satH); holH = r2(holH); sickH = r2(sickH); offH = r2(offH); bankH = r2(bankH);
      if (!pay.owner && !pay.missing) {
        satPay = pay.type === 'day' ? r2(wkDays * pay.rate * RR.weekendRate) : r2(satH * hourly * RR.weekendRate);
        bankPay = pay.type === 'day' ? r2(bankDays * pay.rate * RR.bankRate) : r2(bankH * hourly * RR.bankRate);
        // holiday at his holiday rate an hour (the staff sheet), else his normal hourly rate; sick at his sick pay an hour, else listed only
        holPay = r2(holH * (+f.holidayRate > 0 ? +f.holidayRate : hourly));
        sickPay = +f.sickPay > 0 ? r2(sickH * +f.sickPay) : 0;
      }
      var otPay = r2(otHours * otRate), extra = x && !x.none ? r2(x.extra) : 0;
      /* pay amended on jobs (19 Dec): the hours paid less the hours clocked, at the basic hourly rate, as its own line */
      var pa = WS.payAdjDays ? WS.payAdjDays(f.id, from, to) : { total: 0, jobs: [] }, paH = r2(pa.total), paPay = pay.owner || pay.missing ? 0 : r2(paH * hourly);
      return {
        fitter: f, pay: pay, missing: pay.missing, days: r2(worked + wkDays + bankDays), open: open, hours: hours, labour: labour, basicHours: basicHours, over: R ? 0 : over,
        otRateSuggest: WS.otRateOf(f, hourly), otAfter: otF, basic: basic, otHours: otHours, otRate: otRate, otPay: otPay,
        auto: !!R, rules: R || RR, noOt: noOt, weekendHours: satH, weekendPay: satPay, bankHours: bankH, bankPay: bankPay, holidayHours: holH, holidayPay: holPay, sickHours: sickH, sickPay: sickPay, otherOffHours: offH, collegeHours: r2(colH), byDay: byDay,
        extra: extra, note: x && !x.none ? (x.note || '') : '', answered: !!x || !!R,
        payAdjH: paH, payAdjPay: paPay, payAdjJobs: pa.jobs,
        /* overtime saved by hand that is more than the weekday hours past his day, while he has weekend or bank holiday hours on
           their own lines (28 Dec: Aaron's overtime was typed when the weekend was still in his basic, so it held weekend hours
           too). Only a warning: no figure or total is changed by it, and the send goes on. Rules off only. */
        otWarn: !R && otHours > r2(wkPast) + 0.25 && (satH > 0 || bankH > 0) ? { saved: otHours, wk: r2(wkPast), we: satH, bank: bankH, wkDays: wkDays, bankDays: bankDays, rate: RR.weekendRate } : null,
        total: r2(basic + otPay + satPay + bankPay + holPay + sickPay + extra + paPay)
      };
    });
    var sum = function (k) { return r2(rows.reduce(function (s, r) { return s + r[k]; }, 0)); };
    return {
      from: from, to: to, key: key, days: days, rows: rows, ot: ot, otx: otx, byPeriod: !!byPeriod, want: want, pick: pick || null,
      totals: { days: sum('days'), hours: sum('hours'), labour: sum('labour'), basicHours: sum('basicHours'), basic: sum('basic'),
        otHours: sum('otHours'), otPay: sum('otPay'), extra: sum('extra'), payAdjH: sum('payAdjH'), payAdjPay: sum('payAdjPay'), total: sum('total'), over: sum('over'),
        weekendHours: sum('weekendHours'), weekendPay: sum('weekendPay'), bankHours: sum('bankHours'), bankPay: sum('bankPay'), holidayHours: sum('holidayHours'), holidayPay: sum('holidayPay'), sickHours: sum('sickHours'), sickPay: sum('sickPay'), collegeHours: sum('collegeHours') }
    };
  };
  WS.otWarnText = function (r) {
    var w = r.otWarn; if (!w) return '';
    var first = String(r.fitter.name || '').split(' ')[0], day = r.pay.type === 'day';
    var we = w.we ? (day ? plural(w.wkDays, 'weekend day', 'weekend days') : WS.dur(w.we) + ' weekend') : '', bk = w.bank ? WS.dur(w.bank) + ' bank holiday' : '';
    return first + ': ' + WS.dur(w.saved) + ' overtime saved, but only about ' + WS.dur(w.wk) + ' are past their normal day on weekdays. Their ' +
      [we, bk].filter(Boolean).join(' and ') + ' hours are now paid on their own line' + (w.we ? ' at ' + w.rate + ' times' : '') + '. Check the overtime so the weekend is not paid twice.';
  };
  function warnBox(rows, id) {
    var ws = rows.filter(function (r) { return r.otWarn; });
    if (!ws.length) return '';
    return '<div class="flagbox" id="' + id + '" style="margin-bottom:12px">' + ws.map(function (r) {
      return '<div data-otwarn="' + esc(r.fitter.id) + '" style="margin:4px 0">' + esc(WS.otWarnText(r)) +
        ' <button type="button" class="btn alt sm" data-otfix="' + esc(r.fitter.id) + '">Check ' + esc(String(r.fitter.name).split(' ')[0]) + '\'s overtime</button></div>';
    }).join('') + '</div>';
  }
  function current() { var pp = WS.payPeriod(O.payMode); return WS.fitterPay(pp[0], pp[1], true); }

  /* ---------------- the spreadsheet ---------------- */
  WS.payRows = function (p) {
    var set = WS.state.settings, t = p.totals;
    var rows = [['Fitter pay', set.name], ['Period', periodLabel(p)], [],
      ['Fitter', 'Role', 'Paid by', 'Rate', 'Days worked', 'Hours clocked, hours (decimal)', 'Basic hours, hours (decimal)', 'Basic pay',
        'Overtime, hours (decimal)', 'Overtime rate', 'Overtime pay', 'Weekend, hours (decimal)', 'Weekend pay', 'Holiday, hours (decimal)', 'Holiday pay', 'Sick, hours (decimal)',
        'College, hours (decimal)', 'Extras', 'Extras note', 'Total pay',
        // new columns go on the end, so an accountant importing by position still finds every older column where it was
        'Bank holiday worked, hours (decimal)', 'Bank holiday pay', 'Pay amended on jobs, hours (decimal)', 'Pay amended on jobs', 'Sick pay']];
    p.rows.forEach(function (r) {
      rows.push([r.fitter.name, r.fitter.role, r.pay.owner ? 'Owner' : r.pay.type === 'day' ? 'Day rate' : 'Hourly', r.pay.owner ? 'Owner, not paid' : r.missing ? 'No pay rate' : r2(r.pay.rate), r.days, r.hours,
        r.basicHours, r.basic, r.otHours, r.otRate, r.otPay, r.weekendHours || 0, r.weekendPay || 0, r.holidayHours || 0, r.holidayPay || 0, r.sickHours || 0, r.collegeHours || 0, r.extra, r.note, r.total, r.bankHours || 0, r.bankPay || 0, r.payAdjH || 0, r.payAdjPay || 0, r.sickPay || 0]);
    });
    rows.push(['Total', '', '', '', t.days, t.hours, t.basicHours, t.basic, t.otHours, '', t.otPay, t.weekendHours || 0, t.weekendPay || 0, t.holidayHours || 0, t.holidayPay || 0, t.sickHours || 0, t.collegeHours || 0, t.extra, '', t.total, t.bankHours || 0, t.bankPay || 0, t.payAdjH || 0, t.payAdjPay || 0, t.sickPay || 0]);
    return rows;
  };
  var MONEY_COLS = [3, 7, 9, 10, 12, 14, 17, 19, 21, 23, 24];
  /* the hours by day, one row per technician per day, for the accountant (and the daily sign-off) */
  WS.payDayRows = function (p) {
    var set = WS.state.settings;
    var rows = [['Hours by day', set.name], ['Period', periodLabel(p)], [],
      ['Date', 'Day', 'Fitter', 'On the rules', 'Clocked, hours (decimal)', 'Unpaid lunch, hours (decimal)', 'Paid hours (decimal)', 'Normal (decimal)', 'Overtime (decimal)', 'Weekend (decimal)', 'Holiday (decimal)', 'Sick (decimal)', 'Other time off (decimal)', 'College (decimal)', 'On jobs (decimal)', 'Bank holiday worked (decimal)']];
    p.days.forEach(function (d) {
      p.rows.forEach(function (r) {
        var g = (r.byDay || []).filter(function (x) { return x.date === d; })[0];
        if (r.auto) { if (g) rows.push([d, WS.dow3(d), r.fitter.name, 'Yes', g.clocked, g.lunch, g.paid, g.normal, g.ot, g.weekend, g.hol, g.sick, g.other, g.college || 0, g.jobs, g.bank || 0]); return; }
        var j = WS.jobTimeOn ? WS.jobTimeOn(r.fitter.id, d).actual : 0, sp = WS.daySplit ? WS.daySplit(r.fitter, d) : { onSite: 0 };
        var cl = WS.collegeHours ? WS.collegeHours(r.fitter, d) : 0;
        var wd = WS.parse(d).getDay(), we = wd === 0 || wd === 6, off = WS.timeOff ? WS.timeOff(r.fitter.id, d) : null, ph = WS.dayPaidHours(r.fitter, d);
        var bank = !we && WS.bankHol && WS.bankHol(d) && !(off && off.kind === 'Holiday') ? ph : 0, dh = WS.dayHoursOf ? WS.dayHoursOf(r.fitter) : 8;
        var oh = off && off.kind !== 'College' && !we ? (+off.hours > 0 ? Math.min(dh, +off.hours) : dh) : 0;
        if (j || sp.onSite || cl || oh) rows.push([d, WS.dow3(d), r.fitter.name, 'No, overtime added by hand', r2(sp.onSite), '', r2(ph), '', '', we ? r2(ph) : 0,
          off && off.kind === 'Holiday' ? r2(oh) : 0, off && off.kind === 'Sick' ? r2(oh) : 0, off && off.kind !== 'Holiday' && off.kind !== 'Sick' ? r2(oh) : 0, cl ? r2(cl) : '', r2(j), r2(bank)]);
      });
    });
    return rows;
  };
  WS.payDayCsv = function (p) { return WS.csv(WS.payDayRows(p)); };
  WS.payCsv = function (p) {
    return WS.csv(WS.payRows(p).map(function (row, i) {
      if (i < 4) return row;
      return row.map(function (v, c) { return MONEY_COLS.indexOf(c) >= 0 && typeof v === 'number' ? f2(v) : v; });
    }));
  };
  function downloadCsv(p) {
    WS.download(WS.payFile(p), WS.payCsv(p));
    WS.toast('Spreadsheet downloaded: ' + WS.payFile(p) + '.', 'ok');
  }
  var xlsxLoading = false;
  function downloadXlsx(p) {
    function go() {
      var X = window.XLSX, wb = X.utils.book_new();
      X.utils.book_append_sheet(wb, X.utils.aoa_to_sheet(WS.payRows(p)), 'Fitter pay');
      X.writeFile(wb, WS.payFile(p, 'xlsx'));
      WS.toast('Spreadsheet downloaded: ' + WS.payFile(p, 'xlsx') + '.', 'ok');
    }
    if (window.XLSX) return go();
    if (xlsxLoading) return;
    xlsxLoading = true;
    var s = document.createElement('script');
    s.src = 'https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js';
    s.onload = function () { xlsxLoading = false; go(); };
    s.onerror = function () { xlsxLoading = false; WS.toast('Could not load the Excel writer. The CSV opens in Excel too.', 'bad'); };
    document.head.appendChild(s);
  }

  /* ---------------- who gets it, remembered in this browser ---------------- */
  function savedTo() {
    var a = null;
    try { a = JSON.parse(localStorage.getItem(TO_KEY) || 'null'); } catch (e) { }
    return Array.isArray(a) && a.length ? a.slice(0, 3) : window.NB ? [] : [DEFAULT_TO];   // live: no made up accountant address
  }
  function saveTo(list) { try { localStorage.setItem(TO_KEY, JSON.stringify(list.slice(0, 3))); } catch (e) { } }
  function emailOk(e) { return /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(e); }

  /* ---------------- screen ---------------- */
  function money(n) { return n ? WS.money(n) : '<span class="muted">-</span>'; }

  S.fitterpay = function () {
    var p = current(), t = p.totals, sent = WS.state.paySent || [];
    var extras = r2(t.otPay + t.extra);
    return head('Fitter pay', 'Hours off the clock, each fitter\'s rate, overtime and extras. One spreadsheet for the accountant.',
      '<button class="btn alt" id="fpRates">Pay rates</button>' +
      '<button class="btn alt" id="fpCsv">Download spreadsheet</button>' +
      '<button class="btn alt" id="fpDays">Hours by day</button>' +
      (OFFER_XLSX ? '<button class="btn alt" id="fpXlsx">Excel (.xlsx)</button>' : '') +
      '<button class="btn" id="fpSend">Send to the accountant</button>') +

      '<div class="card tight" style="margin-bottom:14px">' +
      '<div class="seg" id="fpMode">' + MODES.map(function (m) {
        return '<button type="button" data-pm="' + m[0] + '"' + (O.payMode === m[0] ? ' class="on"' : '') + '>' + esc(m[1]) + '</button>';
      }).join('') + '</div>' +
      '<div class="inline" style="margin-top:10px">' +
      '<input class="in" type="date" id="fpFrom" value="' + p.from + '" style="width:auto;flex:0 1 170px" aria-label="From">' +
      '<span class="muted sm">to</span>' +
      '<input class="in" type="date" id="fpTo" value="' + p.to + '" style="width:auto;flex:0 1 170px" aria-label="To">' +
      '<button class="btn alt sm" id="fpGo">Show</button></div>' +
      '<div style="margin-top:10px"><b id="fpPer">' + esc(periodLabel(p)) + '</b>' +
      '<span class="muted sm"> · ' + plural(p.rows.length, 'fitter', 'fitters') + ' · ' + ((WS.state.settings.payRules || {}).on ? 'overtime by the daily rules for those on them; for anyone else, past their normal day only counts once you add it' : 'past each person\'s normal day only counts once you add it as overtime') + '</span></div></div>' +

      '<div class="grid g4" style="margin-bottom:16px">' +
      stat('Hours clocked', WS.hrs(t.hours), (t.labour ? WS.hrs(t.labour) + ' of it on jobs (' + pct(t.labour, t.hours) + ')' : 'across ' + p.rows.length + ' fitters') +
        (t.over ? ', ' + WS.hrs(t.over) + ' past their normal day' : ''), t.over ? 'warn' : '') +
      stat('Basic pay', WS.money0(t.basic), 'rates times days or hours') +
      stat('Overtime and extras', WS.money0(extras), t.otHours ? WS.hrs(t.otHours) + ' overtime added' : 'nothing added yet', extras ? 'warn' : '') +
      stat('Total to pay', WS.money0(t.total), 'before tax and NI', 'ok') +
      '</div>' +

      /* who this view leaves out (4 Dec call: Aaron is paid monthly, the screen opened on This week and he was just missing) */
      (function () {
        if (!p.want) return '';
        var away = WS.state.settings.fitters.filter(function (f) { return !f.ownerUnpaid && f.payPeriod && f.payPeriod !== p.want; });
        if (!away.length) return '';
        var other = p.want === 'week' ? 'month' : 'week';
        return '<div class="note" id="fpAway" style="margin-bottom:12px">Paid ' + (other === 'month' ? 'monthly' : 'weekly') + ', so not in this ' + p.want + ': <b>' +
          esc(andList(away.map(function (f) { return f.name; }))) + '</b>. <button type="button" class="lnk" data-pm="' + (other === 'month' ? 'month' : 'week') + '">See this ' + other + '</button></div>';
      })() +
      (p.rows.some(function (r) { return r.missing; }) ? '<div class="flagbox" style="margin-bottom:12px">No pay rate yet for ' +
        esc(andList(p.rows.filter(function (r) { return r.missing; }).map(function (r) { return r.fitter.name; }))) + ', so their basic pay shows as nothing. ' +
        '<button type="button" class="lnk" data-fprate="1">Add pay rate</button></div>' : '') +
      warnBox(p.rows, 'fpOtWarn') +
      '<div class="tablewrap scroller"><table class="tbl" id="fpTbl"><thead><tr><th>Fitter</th>' +
      '<th class="num hide-sm">Days</th><th class="num">Hours</th><th class="num hide-sm">Rate</th><th class="num hide-sm">Basic pay</th>' +
      '<th class="num hide-sm">Overtime</th><th class="num hide-sm">Extras</th><th class="num">Total</th><th class="hide-sm"></th></tr></thead><tbody>' +
      p.rows.map(function (r) {
        var offLines = (r.weekendHours ? '<div class="sm" data-fpwe="' + r.fitter.id + '">' + WS.hrs(r.weekendHours) + ' weekend · ' + WS.money(r.weekendPay) + '<div class="muted sm">at ' + r.rules.weekendRate + ' times</div></div>' : '') +
            (r.bankHours ? '<div class="sm" data-fpbh="' + r.fitter.id + '">' + WS.hrs(r.bankHours) + ' bank holiday worked · ' + WS.money(r.bankPay) + '<div class="muted sm">at ' + r.rules.bankRate + ' times</div></div>' : '') +
            (r.holidayHours ? '<div class="sm" data-fphol="' + r.fitter.id + '">' + WS.hrs(r.holidayHours) + ' holiday · ' + WS.money(r.holidayPay) + '</div>' : '') +
            (r.sickHours ? '<div class="sm" data-fpsick="' + r.fitter.id + '">' + WS.hrs(r.sickHours) + ' sick · ' + (r.sickPay ? WS.money(r.sickPay) : '<span class="muted">no sick pay rate, not paid here</span>') + '</div>' : '');
        var otCell = (r.auto
          ? (r.otHours ? WS.hrs(r.otHours) + ' · ' + WS.money(r.otPay) + '<div class="muted sm">at ' + WS.money(r.otRate) + ', by the rules</div>' : '<span class="muted sm">none, by the rules</span>')
          : r.otHours
          ? WS.hrs(r.otHours) + ' · ' + WS.money(r.otPay) + '<div class="muted sm">at ' + WS.money(r.otRate) + '</div>'
          : (r.over && !r.answered ? '<span class="muted sm">' + WS.hrs(r.over) + ' past ' + WS.dur(r.otAfter) + ', not added</span>' : offLines ? '' : '<span class="muted">-</span>')) + offLines;
        var btn = function (lbl) { return '<button class="btn alt sm" data-fpx="' + r.fitter.id + '">' + lbl + '</button>'; };
        var openTxt = r.open && r.open.length ? '<div class="sm" style="color:var(--warn)" data-fpopen="' + r.fitter.id + '">Not clocked off on ' + esc(andList(r.open.map(function (d) { return WS.dateUK(d); }))) + ': not paid until the day is mended (Timesheets, Mend a day).</div>' : '';   // audit C11
        var tbl = WS.timeBreakLink ? WS.timeBreakLink(r.fitter.id, p.from, p.to, r.hours) : '';   // where the time went (George, 8 Dec)
        return '<tr data-fprow="' + r.fitter.id + '"' + (tbl ? ' data-tbrow="1" style="cursor:pointer"' : '') + '><td><b>' + esc(r.fitter.name) + '</b>' + openTxt + (tbl ? '<div>' + tbl + '</div>' : '') +
          '<div class="muted sm">' + esc(WS.payLabel(r.fitter)) + (r.fitter.payPeriod ? ' · paid ' + (r.fitter.payPeriod === 'month' ? 'monthly' : 'weekly') : '') + (r.auto ? ' · ' + WS.dur(r.rules.normal) + ' day, on the rules' : WS.payRulesOf && (WS.state.settings.payRules || {}).on ? ' · <span style="color:var(--warn)">overtime rule not set</span>' : '') + '</div>' +
          '<div class="only-sm" style="margin-top:6px">' + btn(r.answered ? 'Change extras' : 'Add extras') + '</div></td>' +
          '<td class="num hide-sm">' + (r.days || '<span class="muted">-</span>') + '</td>' +
          '<td class="num">' + (r.hours ? WS.hrs(r.hours) : '<span class="muted">-</span>') +
          (r.labour ? '<div class="muted sm" data-fplab="' + r.fitter.id + '">' + WS.hrs(r.labour) + ' on jobs · ' + pct(r.labour, r.hours) + '</div>' : '') +
          (r.hours && r.hours !== r.basicHours ? '<div class="muted sm hide-sm">' + WS.hrs(r.basicHours) + ' basic</div>' : '') + '</td>' +
          '<td class="num hide-sm">' + (r.pay.owner ? '<span class="muted sm">Owner, not paid</span>' : r.missing ? '<button class="btn alt sm" data-fprate="1">Add pay rate</button>' : WS.money(r.pay.rate) + '<div class="muted sm">' + (r.pay.type === 'day' ? 'a day' : 'an hour') + '</div>') + '</td>' +
          '<td class="num hide-sm">' + money(r.basic) + '</td>' +
          '<td class="num hide-sm">' + otCell + '</td>' +
          '<td class="num hide-sm">' + money(r.extra) + (r.note ? '<div class="muted sm">' + esc(r.note) + '</div>' : '') +
            (r.payAdjH ? '<div class="sm b" data-fppa="' + r.fitter.id + '">' + (r.payAdjH > 0 ? '+' : '') + WS.hrs(Math.abs(r.payAdjH)).replace(/^/, r.payAdjH < 0 ? '-' : '') + ' pay amended on ' + r.payAdjJobs.map(function (x) { return esc(x.job.no); }).join(', ') + ' · ' + WS.payV(WS.money(r.payAdjPay)) + '</div>' : '') + '</td>' +
          '<td class="num b">' + WS.money(r.total) +
          (r.otPay || r.extra ? '<div class="muted sm only-sm">' + (r.otPay + r.extra >= 0 ? '+' : '') + WS.money(r.otPay + r.extra) + ' added</div>' : '') + '</td>' +
          '<td class="num hide-sm">' + btn(r.answered ? 'Change' : 'Add extras') + '</td></tr>';
      }).join('') +
      '<tr style="background:var(--th)" data-fptot="1"><td class="b">Everyone</td>' +
      '<td class="num b hide-sm">' + t.days + '</td><td class="num b">' + WS.hrs(t.hours) + '</td><td class="hide-sm"></td>' +
      '<td class="num b hide-sm">' + WS.money(t.basic) + '</td>' +
      '<td class="num b hide-sm">' + (t.otPay ? WS.money(t.otPay) : '-') + '</td>' +
      '<td class="num b hide-sm">' + (t.extra ? WS.money(t.extra) : '-') + '</td>' +
      '<td class="num b">' + WS.money(t.total) + '</td><td class="hide-sm"></td></tr>' +
      '</tbody></table></div>' +

      '<div class="note" style="margin-top:14px"><b>How the hours are worked out.</b> Off the clock: in at the gate to out at the gate, less half an hour for lunch. ' +
      '<b>On jobs</b> is the time clocked onto jobs: the labour that goes on the invoice and teaches the planner. ' +
      'Hourly fitters are paid their rate for up to their normal day (Hours in a day on Settings, Fitters; ' + p.ot + ' unless set). Day rate fitters get a day for each day worked, half a day under 6 hours. ' +
      'Anything past their normal day is only paid when you add it as overtime, at their own overtime rate if they have one, so nothing goes to the accountant you have not seen.' +
      ((WS.state.settings.payRules || {}).on ? ' <b>On the daily rules</b> (Settings, Pay rules): each day by itself, the unpaid lunch off first, past their normal day is overtime at their overtime rate, every weekend hour at the weekend rate, every hour on a bank holiday not booked off at the bank holiday rate (' + (WS.payRulesOf ? (function () { var s = WS.state.settings; return +s.bankHolidayRate > 0 ? +s.bankHolidayRate : +((s.payRules || {}).weekendRate) || 1.25; })() : '') + ' times, Settings, Pay), and a holiday at their normal day.' : '') + '</div>' +

      '<div class="card" style="margin-top:16px"><div class="ch"><h2>Sent</h2><div class="sp"><span class="muted sm">Last ten</span></div></div>' +
      (sent.length
        ? '<div class="tablewrap"><table class="tbl" id="fpSent"><thead><tr><th>When</th><th>Period</th><th class="hide-sm">To</th><th class="hide-sm">File</th><th class="num">Total</th></tr></thead><tbody>' +
          sent.slice(0, 10).map(function (x) {
            return '<tr><td class="nowrap">' + esc(WS.whenUK(x.at)) + '</td><td>' + esc(WS.dateShort(x.from) + ' to ' + WS.dateShort(x.to)) +
              '<div class="muted sm only-sm">' + esc(x.to_.join(', ')) + '</div></td>' +
              '<td class="hide-sm">' + esc(x.to_.join(', ')) + '</td><td class="hide-sm mono sm">' + esc(x.file) + '</td>' +
              '<td class="num b">' + WS.money(x.total) + '</td></tr>';
          }).join('') + '</tbody></table></div>'
        : empty('Nothing sent yet. Press Send to the accountant when the period is done.')) +
      '<div class="hint" style="margin-top:10px">Sending by email switches on with your email set-up. Until then use Download spreadsheet and send it yourself.</div></div>';
  };

  W.fitterpay = function () {
    document.querySelectorAll('[data-pm]').forEach(function (b) {
      b.onclick = function () {
        O.payMode = b.dataset.pm;
        if (O.payMode === 'custom' && !O.payFrom) { O.payFrom = $('fpFrom').value; O.payTo = $('fpTo').value; }
        O.render();
      };
    });
    $('fpGo').onclick = function () {
      var a = $('fpFrom').value, b = $('fpTo').value;
      if (!a || !b) { WS.toast('Pick both dates.', 'bad'); return; }
      O.payFrom = a; O.payTo = b; O.payMode = 'custom';
      O.render();
    };
    $('fpRates').onclick = ratesModal;
    document.querySelectorAll('[data-fprate]').forEach(function (b) { b.onclick = ratesModal; });
    $('fpCsv').onclick = function () { downloadCsv(current()); };
    if ($('fpDays')) $('fpDays').onclick = function () { var p = current(); WS.download(WS.payFile(p).replace(/^fitter-pay-/, 'hours-by-day-'), WS.payDayCsv(p)); };
    var xb = $('fpXlsx');
    if (xb) xb.onclick = function () { downloadXlsx(current()); };
    $('fpSend').onclick = function () { askWho(current()); };
    document.querySelectorAll('#fpOtWarn [data-otfix]').forEach(function (b) {
      b.onclick = function () { var p = current(); p.rows.forEach(function (r, i) { if (r.fitter.id === b.dataset.otfix) askExtras(p, i, true); }); };
    });
    document.querySelectorAll('[data-fpx]').forEach(function (b) {
      b.onclick = function () {
        var p = current();
        p.rows.forEach(function (r, i) { if (r.fitter.id === b.dataset.fpx) askExtras(p, i, true); });
      };
    });
  };

  /* ---------------- pay rates (a fitter with no rate yet shows an empty box, never a made up number) ---------------- */
  O.payRatesModal = function () {
    if (WS.isOwner && !WS.isOwner()) { WS.toast('Pay rates are only for the owner.', 'bad'); return; }
    (O.payUnlock || function (fn) { fn(); })(function () { ratesModal(); var mb = document.querySelector('.modal .mb'); if (mb) mb.classList.add('payzone'); });
  };
  function ratesModal() {
    var fs = WS.state.settings.fitters;
    O.modal('Pay rates',
      '<div class="hint" style="margin-bottom:14px">Each fitter is paid by the day or by the hour, before tax. ' +
      'The rate goes on the spreadsheet for the accountant.</div>' +
      fs.filter(function (f) { return !f.ownerUnpaid; }).map(function (f) {
        var p = WS.payOf(f);
        return '<div class="row" style="align-items:flex-end">' +
          '<div style="flex:1 1 150px;padding-bottom:14px"><div class="b">' + esc(f.name) + '</div><div class="muted sm">' + esc(f.role) + '</div></div>' +
          '<label class="f" style="flex:1 1 120px"><span class="lb">Paid by</span><select class="in" data-prt="' + f.id + '">' +
          '<option value="hour"' + (p.type === 'hour' ? ' selected' : '') + '>The hour</option>' +
          '<option value="day"' + (p.type === 'day' ? ' selected' : '') + '>The day</option></select></label>' +
          '<label class="f" style="flex:1 1 110px"><span class="lb">Rate £</span><input class="in" type="number" step="0.01" min="0" data-prr="' + f.id + '" value="' + (+f.payRate > 0 ? f2(f.payRate) : '') + '" placeholder="Add pay rate"></label>' +
          '<label class="f" style="flex:1 1 110px"><span class="lb">Overtime £ an hour</span><input class="in" type="number" step="0.01" min="0" data-pro="' + f.id + '" value="' + (+f.otRate > 0 ? f2(f.otRate) : '') + '" placeholder="' + (p.type === 'hour' && p.rate ? f2(p.rate * otMult()) : 'Rate x ' + otMult()) + '"></label>' +
          '<label class="f" style="flex:1 1 230px"><span class="lb">Overtime</span>' + WS.otModeHtml(f, 'data-pnot') + '</label></div>';
      }).join(''),
      'Save the rates', function (mask) {
        /* a blank box is "no rate yet" for someone who has none, and the rest still save (4 Dec call: Peter had no rate, so
           every other change, James to 180 a day, was refused). Emptying a rate someone has is asked about, never guessed. */
        if (WS.payBlocked()) return;
        var cleared = [], none = [];
        fs = fs.filter(function (f) { return !f.ownerUnpaid; });
        fs.forEach(function (f) {
          var v = parseFloat(mask.querySelector('[data-prr="' + f.id + '"]').value);
          if (!(v > 0)) { if (+f.payRate > 0) cleared.push(f.name); else none.push(f.name); }
        });
        if (cleared.length) { WS.toast('Put a rate in for ' + andList(cleared) + ': they had one before. To stop paying someone, suspend them on Team.', 'bad'); return; }
        fs.forEach(function (f) {   // only the boxes changed are written (review 4 Dec: Save with nothing changed made Peter a pay row)
          var tb = mask.querySelector('[data-prt="' + f.id + '"]'), rb = mask.querySelector('[data-prr="' + f.id + '"]');
          var v = parseFloat(rb.value);
          if (O.touched(tb) || (O.touched(rb) && v > 0)) f.payType = tb.value === 'day' ? 'day' : 'hour';   // a rate typed in is a rate of the kind shown beside it
          if (O.touched(rb) && v > 0) f.payRate = r2(v);
          var ob = mask.querySelector('[data-pro="' + f.id + '"]'), o = ob ? parseFloat(ob.value) : NaN;   // their standing overtime rate (audit A3); empty is the workshop's x rate
          if (ob && O.touched(ob)) { if (o > 0) f.otRate = r2(o); else delete f.otRate; }
          var nb = mask.querySelector('[data-pnot="' + f.id + '"]'); if (nb) WS.setNoOt(f, nb.value === 'none');   // only a change is written, with who
        });
        WS.save(); O.closeModal(); O.render();
        WS.toast('Pay rates saved.' + (none.length ? ' No rate yet for ' + andList(none) + '.' : ''), 'ok');
      });
  }

  /* ---------------- step 2: overtime and extras, one fitter at a time ---------------- */
  function stepsBar(cur) {
    return '<div class="steps">' + STEPS.map(function (n, i) {
      return '<div class="sp2 ' + (i < cur ? 'dn' : i === cur ? 'on' : '') + '"><i>' + (i < cur ? '✓' : i + 1) + '</i>' + esc(n) + '</div>';
    }).join('') + '</div>';
  }
  function storeExtras(p, fid, val) {
    var st = WS.state;
    if (WS.payBlocked()) return false;
    st.payExtras = st.payExtras || {};
    st.payExtras[p.key] = st.payExtras[p.key] || {};
    st.payExtras[p.key][fid] = val;
    WS.save();
  }

  function askExtras(p, i, single) {
    var r = p.rows[i], f = r.fitter, first = f.name.split(' ')[0];
    var prev = (WS.state.payExtras || {})[p.key] || {}, x = prev[f.id] || null;
    var yes = x && !x.none, no = x && x.none;
    var clock = r.hours
      ? WS.hrs(r.hours) + ' clocked over ' + plural(r.days, 'day', 'days') + ', ' + WS.payLabel(f) + '. Basic pay ' + WS.money(r.basic) + '.'
      : 'No hours on the clock for this period.';
    var body = (single ? '' : stepsBar(2)) +
      '<div class="muted sm">' + (single ? '' : 'Fitter ' + (i + 1) + ' of ' + p.rows.length + ' · ') + esc(periodLabel(p)) + '</div>' +
      '<h3 style="margin:8px 0 6px;font-size:17px" id="fxQ">' + (r.noOt ? 'Any extras for ' : 'Any overtime or extras for ') + esc(f.name) + '?</h3>' +
      (r.noOt ? '<div class="note" id="fxNoOt" style="margin-bottom:8px;font-weight:700">' + esc(first) + ' is on no overtime: every hour is at the normal rate' + (r.auto ? ' (weekends and bank holidays as the pay rules say)' : '') + '. Add only one off extras here.</div>' : '') +
      '<div class="hint">' + esc(clock) + '</div>' +
      (r.otWarn ? '<div class="flagbox" id="fxOtWarn" style="margin-bottom:8px">' + esc(WS.otWarnText(r)) + '</div>' : '') +
      (r.over ? '<div class="flagbox" style="margin-bottom:0">The clock shows <b>' + WS.hrs(r.over) + '</b> past ' + WS.dur(r.otAfter) + ', ' + first + '\'s normal day. ' +
        'It is not paid unless you add it as overtime.</div>' : '') +
      '<div class="big2" style="margin:14px 0">' +
      '<button type="button" data-yn="no"' + (no ? ' class="ok"' : '') + '>No</button>' +
      '<button type="button" data-yn="yes"' + (yes ? ' class="ok"' : '') + '>Yes</button></div>' +
      '<div id="fxFields"' + (yes ? '' : ' hidden') + '>' +
      '<div class="row">' +
      '<label class="f"><span class="lb">Overtime hours</span><input class="in" id="fxOtH" type="number" step="0.25" min="0" value="' + (yes ? (x.otHours || '') : (r.over ? Math.round(r.over * 4) / 4 : '')) + '" placeholder="0"></label>' +
      '<label class="f"><span class="lb">Overtime rate per hour £</span><input class="in" id="fxOtR" type="number" step="0.01" min="0" value="' + (yes && x.otRate ? f2(x.otRate) : r.otRateSuggest ? f2(r.otRateSuggest) : '') + '"></label></div>' +
      '<div class="row">' +
      '<label class="f"><span class="lb">One off extra £ (minus for a deduction)</span><input class="in" id="fxEx" type="number" step="0.01" value="' + (yes && x.extra ? x.extra : '') + '" placeholder="0.00"></label>' +
      '<label class="f"><span class="lb">What it is for</span><input class="in" id="fxNote" value="' + esc(yes ? x.note || '' : '') + '" placeholder="Tool allowance, bonus, advance back"></label></div>' +
      '<div class="hint" id="fxSum"></div></div>';

    var last = i === p.rows.length - 1;
    var okLabel = single ? 'Save' : (last ? 'Next: who gets it' : 'Next fitter');
    var back = !single ? '<button class="btn alt" id="fxBack">Back</button>' : '';
    var mask = O.modal(single ? 'Overtime and extras' : 'Send fitter pay', body, okLabel, function () { commit(); }, '', back);
    if (r.noOt) { var nr = $('fxOtH'); if (nr && nr.closest('.row')) nr.closest('.row').style.display = 'none'; }   // no overtime: no overtime boxes
    if (r.auto && !r.noOt) {   // on the rules: the overtime is worked out, only one off extras are asked for
      var oh = $('fxOtH'), orr = $('fxOtR');
      if (oh) { oh.value = r.otHours || 0; oh.disabled = true; }
      if (orr) { orr.value = f2(r.otRate); orr.disabled = true; }
      var fl = mask.querySelector('.flagbox'); if (fl) fl.remove();
      $('fxQ').insertAdjacentHTML('afterend', '<div class="note" id="fxRules" style="margin-bottom:8px">On the pay rules: ' + WS.hrs(r.basicHours) + ' basic, ' + (r.otHours ? WS.hrs(r.otHours) + ' overtime at ' + WS.money(r.otRate) : 'no overtime') +
        (r.weekendHours ? ', ' + WS.hrs(r.weekendHours) + ' weekend at ' + r.rules.weekendRate + ' times' : '') + (r.holidayHours ? ', ' + WS.hrs(r.holidayHours) + ' holiday' : '') + '. Add only one off extras here.</div>');
    }
    var choice = yes ? 'yes' : no ? 'no' : '';

    function vals() {
      return {   // on the rules the overtime boxes only show the rules' figures: what was stored stays (review 4 Dec)
        otHours: r.noOt ? 0 : r.auto ? (yes ? r2(x.otHours || 0) : 0) : r2(Math.max(0, parseFloat($('fxOtH').value) || 0)),
        otRate: r.noOt ? 0 : r.auto ? (yes ? r2(x.otRate || 0) : 0) : r2(Math.max(0, parseFloat($('fxOtR').value) || 0)),
        extra: r2(parseFloat($('fxEx').value) || 0),
        note: $('fxNote').value.trim()
      };
    }
    function paintSum() {
      var v = vals(), add = r2((r.auto ? (r.otHours || 0) * (r.otRate || 0) : v.otHours * v.otRate) + v.extra);   // on the rules the sum still shows the rules' overtime
      $('fxSum').textContent = (add >= 0 ? 'Adds ' + WS.money(add) : 'Takes ' + WS.money(-add) + ' off') + ' ' + first + '\'s pay. ' +
        'New total ' + WS.money(r.basic + add) + '.';
    }
    function next() {
      O.closeModal();
      var np = WS.fitterPay(p.from, p.to, p.byPeriod, p.pick);
      O.render();
      if (single) return;
      if (last) askTo(np); else askExtras(np, i + 1);
    }
    function commit() {
      if (!choice) { WS.toast('Press No or Yes for ' + first + '.', 'bad'); return; }
      if (choice === 'no') { if (storeExtras(p, f.id, { none: true }) === false) return; return next(); }
      var v = vals();
      // nothing in the boxes is a no (4 Dec call: George cleared Vilma's hours as she gets none, and Save refused)
      if (!v.otHours && !v.extra) { if (storeExtras(p, f.id, { none: true }) === false) return; WS.toast('Saved: no overtime or extras for ' + first + '.', 'ok'); return next(); }
      if (v.otHours && !v.otRate) { WS.toast('Put in the overtime rate.', 'bad'); return; }
      if (v.extra && !v.note) { WS.toast('Say what the ' + (v.extra < 0 ? 'deduction' : 'extra') + ' is for.', 'bad'); return; }
      if (!v.otHours) v.otRate = 0;
      if (storeExtras(p, f.id, v) === false) return;
      next();
    }
    mask.querySelectorAll('[data-yn]').forEach(function (b) {
      b.onclick = function () {
        choice = b.dataset.yn;
        mask.querySelectorAll('[data-yn]').forEach(function (o) { o.classList.toggle('ok', o === b); });
        $('fxFields').hidden = choice !== 'yes';
        if (choice === 'no') commit();
        else { paintSum(); $('fxOtH').focus(); }
      };
    });
    ['fxOtH', 'fxOtR', 'fxEx'].forEach(function (id) { $(id).oninput = paintSum; });
    if (yes) paintSum();
    var bb = $('fxBack');
    if (bb) bb.onclick = function () { if (i === 0) askWho(WS.fitterPay(p.from, p.to, p.byPeriod)); else askExtras(WS.fitterPay(p.from, p.to, p.byPeriod, p.pick), i - 1); };
  }

  /* ---------------- step 2: who is on payroll (Danielle, 28 Dec, pk 58117: "I want to be able to pick the actual employee... not
     all of our guys are on payroll"). A tick for each person in this period; only the ticked go on the spreadsheet, the
     overtime questions and the total. The ones left off are remembered for next time (payExtras.payroll.out, the owner's
     money record, so every device sees the same), and anyone new starts ticked. */
  function payrollOut() { var x = (WS.state.payExtras || {}).payroll; return x && Array.isArray(x.out) ? x.out : null; }
  function askWho(p) {
    var out = payrollOut();
    var ticked = function (r) { return out ? out.indexOf(r.fitter.id) < 0 : !r.pay.owner; };
    var body = stepsBar(1) +
      '<div class="muted sm">' + esc(periodLabel(p)) + '</div>' +
      '<h3 style="margin:8px 0 6px;font-size:17px">Who is on payroll this time?</h3>' +
      '<div class="hint" style="margin-bottom:10px">Tick the people to send to the accountant. Only they go on the spreadsheet and in the total. What you pick is remembered for next time.</div>' +
      '<div class="inline" style="margin-bottom:8px;gap:8px"><button type="button" class="btn alt sm" id="pwAll">Tick everyone</button><button type="button" class="btn alt sm" id="pwNone">Untick everyone</button></div>' +
      '<div class="pw-list" id="pwList">' + p.rows.map(function (r) {
        return '<label class="pw-row"><input type="checkbox" data-pw="' + esc(r.fitter.id) + '"' + (ticked(r) ? ' checked' : '') + '>' +
          '<span class="pw-n"><b>' + esc(r.fitter.name) + '</b><span class="muted sm"> ' + esc(r.fitter.role || '') + ' · ' + esc(WS.payLabel(r.fitter)) + '</span></span>' +
          '<span class="num b">' + WS.money(r.total) + '</span></label>';
      }).join('') + '</div>' +
      '<div class="hint" id="pwSum" style="margin-top:10px"></div>';
    var mask = O.modal('Send fitter pay', body, 'Next: overtime and extras', function () {
      var pick = [], left = [];
      mask.querySelectorAll('[data-pw]').forEach(function (c) { (c.checked ? pick : left).push(c.dataset.pw); });
      if (!pick.length) { WS.toast('Tick at least one person to send.', 'bad'); return; }
      if (WS.payBlocked()) return;
      // remember who was left off; people not in this period keep what they had
      var shown = p.rows.map(function (r) { return r.fitter.id; }), keep = (out || []).filter(function (id) { return shown.indexOf(id) < 0; });
      var u = WS.me && WS.me();
      WS.state.payExtras = WS.state.payExtras || {};
      WS.state.payExtras.payroll = { out: keep.concat(left), by: (u && (u.first || u.name)) || 'Office', at: WS.nowStamp() };
      WS.save();
      askExtras(WS.fitterPay(p.from, p.to, p.byPeriod, pick), 0);
    });
    function paint() {
      var n = 0, tot = 0;
      mask.querySelectorAll('[data-pw]').forEach(function (c) { if (!c.checked) return; n++; p.rows.forEach(function (r) { if (r.fitter.id === c.dataset.pw) tot += r.total; }); });
      $('pwSum').textContent = n + ' of ' + p.rows.length + ' ticked, ' + WS.money(r2(tot)) + ' before overtime and extras.';
    }
    mask.querySelectorAll('[data-pw]').forEach(function (c) { c.onchange = paint; });
    $('pwAll').onclick = function () { mask.querySelectorAll('[data-pw]').forEach(function (c) { c.checked = true; }); paint(); };
    $('pwNone').onclick = function () { mask.querySelectorAll('[data-pw]').forEach(function (c) { c.checked = false; }); paint(); };
    paint();
  }
  if (!document.getElementById('pwCss')) {
    var pwc = document.createElement('style'); pwc.id = 'pwCss';
    pwc.textContent = '.pw-list{display:grid;gap:6px;max-height:min(52vh,460px);overflow:auto;border:1px solid var(--line);border-radius:10px;padding:8px}' +
      '.pw-row{display:flex;gap:10px;align-items:center;padding:8px 6px;border-radius:8px;cursor:pointer}.pw-row:hover{background:var(--soft)}' +
      '.pw-row input{width:20px;height:20px;flex:0 0 20px}.pw-n{flex:1 1 auto;min-width:0;overflow-wrap:anywhere}';
    document.head.appendChild(pwc);
  }

  /* ---------------- step 3: who gets it ---------------- */
  function askTo(p) {
    var list = savedTo();
    var labels = ['Accountant\'s email', 'Also send to', 'And to'];
    var body = stepsBar(3) +
      '<h3 style="margin:0 0 6px;font-size:17px">Who gets it?</h3>' +
      '<div class="hint" style="margin-bottom:14px">Up to three email addresses. They are remembered for next time.</div>' +
      labels.map(function (l, n) {
        return '<label class="f"><span class="lb">' + esc(l) + (n ? ' (optional)' : '') + '</span>' +
          '<input class="in" type="email" data-to="' + n + '" autocomplete="off" value="' + esc(list[n] || '') + '"' +
          (n ? '' : ' placeholder="' + (window.NB ? 'Your accountant\'s email' : DEFAULT_TO) + '"') + '></label>';
      }).join('');
    var mask = O.modal('Send fitter pay', body, 'Next: check and send', function () {
      var to = [], bad = '';
      mask.querySelectorAll('[data-to]').forEach(function (inp) {
        var v = inp.value.trim();
        if (!v) return;
        if (!emailOk(v)) bad = bad || v;
        else if (to.indexOf(v) < 0) to.push(v);
      });
      if (bad) { WS.toast(bad + ' does not look like an email address.', 'bad'); return; }
      if (!to.length) { WS.toast('Put in at least one email address.', 'bad'); return; }
      saveTo(to);
      review(p, to);
    }, '', '<button class="btn alt" id="toBack">Back</button>');
    $('toBack').onclick = function () { askExtras(p, p.rows.length - 1); };
  }

  /* ---------------- step 4: check and send ---------------- */
  function review(p, to) {
    p = WS.fitterPay(p.from, p.to, p.byPeriod, p.pick);
    var t = p.totals, file = WS.payFile(p);
    var left = p.pick ? WS.fitterPay(p.from, p.to, p.byPeriod).rows.filter(function (r) { return p.pick.indexOf(r.fitter.id) < 0; }).map(function (r) { return r.fitter.name; }) : [];
    var body = stepsBar(4) +
      '<div class="muted sm">Fitter pay for</div><div class="b" style="margin-bottom:12px">' + esc(periodLabel(p)) + '</div>' +
      '<div class="tablewrap"><table class="tbl"><thead><tr><th>Fitter</th><th class="num hide-sm">Hours</th><th class="num hide-sm">Basic</th>' +
      '<th class="num"><span class="hide-sm">Overtime and extras</span><span class="only-sm">Added</span></th><th class="num">Total</th></tr></thead><tbody>' +
      p.rows.map(function (r) {
        return '<tr><td>' + esc(r.fitter.name) + '</td><td class="num hide-sm">' + WS.hrs(r.hours) + '</td><td class="num hide-sm">' + WS.money(r.basic) + '</td>' +
          '<td class="num">' + money(r2(r.otPay + r.extra)) + '</td><td class="num b">' + WS.money(r.total) + '</td></tr>';
      }).join('') +
      '<tr style="background:var(--th)"><td class="b">Everyone</td><td class="num b hide-sm">' + WS.hrs(t.hours) + '</td><td class="num b hide-sm">' + WS.money(t.basic) + '</td>' +
      '<td class="num b">' + WS.money(r2(t.otPay + t.extra)) + '</td><td class="num b">' + WS.money(t.total) + '</td></tr></tbody></table></div>' +
      '<div class="card tight" style="margin:14px 0 0;box-shadow:none">' +
      '<div class="muted sm">To</div><div class="b" id="rvTo">' + esc(to.join(', ')) + '</div>' +
      (warnBox(p.rows, 'rvOtWarn') ? '<div style="margin-top:12px">' + warnBox(p.rows, 'rvOtWarn') + '</div>' : '') +
      (left.length ? '<div class="muted sm" style="margin-top:8px">Not in this send</div><div id="rvLeft">' + esc(andList(left)) + '</div>' : '') +
      '<div class="muted sm" style="margin-top:8px">Subject</div><div>' + esc(WS.state.settings.name + ': fitter pay, ' + periodLabel(p)) + '</div>' +
      '<div class="muted sm" style="margin-top:8px">Attached</div><div class="mono sm">' + esc(file) + '</div></div>';
    var extra = '<button class="btn alt" id="rvBack">Back</button>' +
      '<button class="btn alt" id="rvCsv">Download spreadsheet</button>' +
      (OFFER_XLSX ? '<button class="btn alt" id="rvXlsx">Excel</button>' : '');
    var mask = O.modal('Send fitter pay', body, window.NB ? 'Download and open my email' : 'Send to accountant', function () {
      if (window.NB) {
        downloadCsv(p);
        var a = document.createElement('a');
        a.href = (WS.mailto || function (t, s, b) { return 'mailto:' + t + '?subject=' + encodeURIComponent(s) + '&body=' + encodeURIComponent(b); })(to.join(','),
          WS.state.settings.name + ': fitter pay, ' + periodLabel(p), 'Hi,\n\nFitter pay for ' + periodLabel(p) + ' is attached (' + file + ').\n\nThanks,\n' + WS.shortName(WS.state.settings.name));
        document.body.appendChild(a); a.click(); a.remove();
        sent(p, to, file);
        return;
      }
      var b = mask.querySelector('[data-ok]');
      b.disabled = true; b.textContent = 'Sending...';
      setTimeout(function () { sent(p, to, file); }, 700);
    }, '', extra);
    $('rvBack').onclick = function () { askTo(p); };
    mask.querySelectorAll('#rvOtWarn [data-otfix]').forEach(function (b) {   // reopen his overtime; Send again after
      b.onclick = function () { p.rows.forEach(function (r, i) { if (r.fitter.id === b.dataset.otfix) askExtras(p, i, true); }); };
    });
    $('rvCsv').onclick = function () { downloadCsv(p); };
    var rx = $('rvXlsx');
    if (rx) rx.onclick = function () { downloadXlsx(p); };
  }

  function sent(p, to, file) {
    var st = WS.state;
    st.paySent = st.paySent || [];
    st.paySent.unshift({ at: WS.nowStamp(), from: p.from, to: p.to, to_: to.slice(), file: file, total: p.totals.total, who: p.rows.map(function (r) { return r.fitter.name; }) });
    if (st.paySent.length > 30) st.paySent.length = 30;
    WS.save();
    O.closeModal();
    if (O.screen === 'money' || O.screen === 'fitterpay') O.render();
    var msg = window.NB ? 'Spreadsheet downloaded and your email opened to ' + andList(to) + '. Attach ' + file + ' and press send.' : 'Sent to ' + andList(to) + ' with ' + file + ' attached.';
    O.modal(window.NB ? 'Ready to send' : 'Sent',
      stepsBar(5) +
      '<div class="note" id="fpDone"><b>' + esc(msg) + '</b></div>' +
      '<div class="hint" style="margin-top:12px">' + plural(p.rows.length, 'fitter', 'fitters') + ', ' + WS.money(p.totals.total) + ' in total for ' +
      esc(periodLabel(p)) + '. It is in the Sent list on this screen.</div>' +
      '<div class="hint" style="margin-top:8px">' + (window.NB ? 'Sending straight from the system is coming. Until then it goes from your own email.' : 'Logged here. Sending by email switches on with your email set-up: until then download the spreadsheet and send it yourself.') + '</div>');
    WS.toast(msg, 'ok');
  }
})();
