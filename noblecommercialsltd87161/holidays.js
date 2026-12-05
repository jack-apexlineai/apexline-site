/* Holidays: the year planner, each technician's allowance, holiday requests from the iPad, and college days (George, 4 Dec,
   55845: "click on holidays and you can see like a yearly planner of everyone's holiday that's booked ... the boys to have a tab
   so when they're logged in they can see how many holidays they've got left, what holidays they've booked and ... request
   holiday ... when they are on holiday, it actually blocks them out on the day"; 55846: "a tab on there so the boys can actually
   clock on to college so they're still at work, still get paid for it but it's blocked out and we know that they're at college").
   Kept on the technician's own record, each part written by one side only, so the iPad and the office never overwrite each other:
   - f.holidayDays: his holiday allowance for the year, in days (the office sets it in the planner). The holiday year starts on the
     1st of the month in settings.holidayYearStart (1 = January, the default).
   - f.holReq: [{ id, from, to, hours, note, at }] the requests he makes on his iPad (his app writes it); cancelled: when he takes
     one back before the office answers.
   - f.timeOff (the office, timeoff.js): an approved request becomes a Holiday there with reqId, so the planner, board, capacity
     and pay all take it from the one place as before. f.holDecl: [{ reqId, by, at, why }] the ones the office said no to.
   - f.collegeLog: [{ date, at }] the days he tapped At college today (his app writes it). The office can also book College ahead
     in Time off. A college day counts as a day at work: paid as his normal day, and blocked out on the planner like time off.
   Days of holiday count Monday to Friday, not the days the workshop is closed (Settings, closed dates); half a day when a
   holiday was booked for half his day or less. */
(function () {
  var WS = window.WS; if (!WS) return;
  var esc = WS.esc;
  if (WS.TIME_OFF_KINDS && WS.TIME_OFF_KINDS.indexOf('College') < 0) WS.TIME_OFF_KINDS.push('College');
  function addD(iso, n) { var d = WS.parse(iso); d.setDate(d.getDate() + n); return WS.iso(d); }
  function stamp() { return WS.nowStamp ? WS.nowStamp() : new Date().toISOString(); }
  function uid(p) { return p + Date.now().toString(36) + Math.random().toString(36).slice(2, 6); }
  function closedDate(d) { var s = WS.state && WS.state.settings || {}; return (s.closedDates || []).some(function (c) { return c && c.date === d; }); }
  function workday(d) { var w = WS.parse(d).getDay(); return w !== 0 && w !== 6 && !closedDate(d); }
  function first(f) { return String(f && f.name || '').split(' ')[0]; }

  /* ---------- bank holidays (4 Dec call: "they get 20 days holiday with eight bank holidays but I require them to book the bank
     holidays off"; "28 days including bank holidays"; "when they request a bank holiday it pops up"; worked = time and a quarter).
     England and Wales, from gov.uk. The allowance includes them: a bank holiday comes off it only when it is booked off as a
     holiday. One not booked off is a working day; under the Pay rules, hours worked on it are paid at Settings > Pay, Bank holiday
     times normal rate. */
  WS.BANK_HOLS = {
    '2026-01-01': 'New Year\'s Day', '2026-04-03': 'Good Friday', '2026-04-06': 'Easter Monday', '2026-05-04': 'Early May bank holiday',
    '2026-05-25': 'Spring bank holiday', '2026-08-31': 'Summer bank holiday', '2026-12-25': 'Christmas Day', '2026-12-28': 'Boxing Day (substitute day)',
    '2027-01-01': 'New Year\'s Day', '2027-03-26': 'Good Friday', '2027-03-29': 'Easter Monday', '2027-05-03': 'Early May bank holiday',
    '2027-05-31': 'Spring bank holiday', '2027-08-30': 'Summer bank holiday', '2027-12-27': 'Christmas Day (substitute day)', '2027-12-28': 'Boxing Day (substitute day)',
    '2028-01-03': 'New Year\'s Day (substitute day)', '2028-04-14': 'Good Friday', '2028-04-17': 'Easter Monday', '2028-05-01': 'Early May bank holiday',
    '2028-05-29': 'Spring bank holiday', '2028-08-28': 'Summer bank holiday', '2028-12-25': 'Christmas Day', '2028-12-26': 'Boxing Day'
  };
  WS.bankHol = function (d) { return WS.BANK_HOLS[String(d || '').slice(0, 10)] || ''; };
  /* the bank holidays from a to b that are working days here (a weekday the workshop is open) */
  WS.bankHolsIn = function (a, b) {
    var out = []; if (!a) return out; b = b || a;
    Object.keys(WS.BANK_HOLS).sort().forEach(function (d) { if (d >= a && d <= b && workday(d)) out.push({ date: d, name: WS.BANK_HOLS[d] }); });
    return out;
  };
  /* "Mon 28 Dec (Boxing Day, substitute day)" for a popup */
  WS.bankHolText = function (list) { return list.map(function (x) { return WS.dow3(x.date) + ' ' + WS.dateShort(x.date) + ' (' + x.name.replace(' (', ', ').replace(')', '') + ')'; }).join(', '); };
  /* the popup before a holiday with a bank holiday in it is booked: true to go on */
  WS.bankHolAsk = function (f, a, b, who) {
    var bh = WS.bankHolsIn(a, b); if (!bh.length) return true;
    var s = WS.holSummary ? WS.holSummary(f, a) : null, al = s && s.allowance != null ? s.allowance + ' days' : 'the';
    return window.confirm((who ? who + ' is booking ' : 'You are booking ') + (bh.length === 1 ? 'a bank holiday' : bh.length + ' bank holidays') + ' off: ' + WS.bankHolText(bh) + '.\n\n' +
      'This is a bank holiday. Booked off, it comes off ' + (who ? 'their ' : 'your ') + al + ' holiday allowance (the allowance includes the bank holidays).\n\nBook it off?');
  };

  /* ---------- college days count as off the tools (blocked out) but at work (paid) ---------- */
  var to0 = WS.timeOff;
  if (to0 && !to0._col) {
    WS.timeOff = function (fid, d) {
      var e = to0.apply(this, arguments); if (e) return e;
      var f = WS.fitter && WS.fitter(fid); if (!f || !d) return null;
      var c = (f.collegeLog || []).filter(function (x) { return x && x.date === d && !x.removed; })[0];
      return c ? { id: 'col' + d, kind: 'College', from: d, to: d, self: true, at: c.at } : null;
    };
    WS.timeOff._col = true;
  }
  /* the college hours on a weekday: his normal day, or the hours booked */
  WS.collegeHours = function (f, d) {
    var e = WS.timeOff(f.id, d); if (!e || e.kind !== 'College') return 0;
    var w = WS.parse(d).getDay(); if (w === 0 || w === 6) return 0;
    var full = WS.dayHoursOf ? WS.dayHoursOf(f) : 8;
    return +e.hours > 0 ? Math.min(full, +e.hours) : full;
  };

  /* ---------- the holiday year and the days counted ---------- */
  WS.holYear = function (d) {
    var m = +((WS.state.settings || {}).holidayYearStart) || 1, x = WS.parse(d || WS.day(0)), y = x.getFullYear();
    if (x.getMonth() + 1 < m) y--;
    var s = y + '-' + String(m).padStart(2, '0') + '-01';
    var e = addD((m === 1 ? y + 1 : y + 1) + '-' + String(m).padStart(2, '0') + '-01', -1);
    return { from: s, to: e, label: m === 1 ? String(y) : WS.dateUK(s) + ' to ' + WS.dateUK(e) };
  };
  function daysIn(f, e, a, b) {
    var from = e.from > a ? e.from : a, to = (e.to || e.from) < b ? (e.to || e.from) : b, n = 0;
    var full = WS.dayHoursOf ? WS.dayHoursOf(f) : 8, part = +e.hours > 0 ? (+e.hours >= full ? 1 : +e.hours <= full / 2 ? 0.5 : 1) : 1;
    for (var d = from; d <= to; d = addD(d, 1)) if (workday(d)) n += part;
    return n;
  }
  WS.holDaysIn = daysIn;
  function holidays(f) { return (f.timeOff || []).filter(function (e) { return e && !e.removed && e.kind === 'Holiday'; }); }
  WS.holReqState = function (f, r) {
    if (r.cancelled) return 'cancelled';
    if ((f.timeOff || []).some(function (e) { return e && !e.removed && e.reqId === r.id; })) return 'approved';
    if ((f.holDecl || []).some(function (x) { return x && x.reqId === r.id; })) return 'declined';
    if ((f.timeOff || []).some(function (e) { return e && e.reqId === r.id; })) return 'taken off';
    return 'pending';
  };
  WS.holPending = function (f) {
    var list = f ? [f] : (WS.state.settings.fitters || []).filter(function (x) { return !x.inactive; }), out = [];
    list.forEach(function (x) { (x.holReq || []).forEach(function (r) { if (WS.holReqState(x, r) === 'pending') out.push({ f: x, r: r }); }); });
    return out.sort(function (a, b) { return String(a.r.from).localeCompare(String(b.r.from)); });
  };
  WS.holSummary = function (f, d) {
    var yr = WS.holYear(d), T = WS.day(0), y1 = addD(T, -1), taken = 0, booked = 0, asked = 0;
    holidays(f).forEach(function (e) {
      if ((e.to || e.from) < yr.from || e.from > yr.to) return;
      taken += daysIn(f, e, yr.from, y1 < yr.to ? y1 : yr.to);
      booked += daysIn(f, e, T > yr.from ? T : yr.from, yr.to);
    });
    WS.holPending(f).forEach(function (x) { if ((x.r.to || x.r.from) >= yr.from && x.r.from <= yr.to) asked += daysIn(f, x.r, yr.from, yr.to); });
    // his own allowance, else the workshop's (Settings > Pay, Holiday days a year)
    var sd = (WS.state.settings || {}).holidayDays, allow = f.holidayDays != null && f.holidayDays !== '' ? +f.holidayDays : sd != null && sd !== '' ? +sd : null;
    var bh = WS.bankHolsIn(yr.from, yr.to), bhOff = bh.filter(function (x) { var e = WS.timeOff(f.id, x.date); return e && e.kind === 'Holiday'; }).length;
    return { year: yr, allowance: allow, taken: taken, booked: booked, used: taken + booked, left: allow == null ? null : allow - taken - booked, asked: asked, bank: bh.length, bankOff: bhOff };
  };
  function nDays(n) { return (Math.round(n * 2) / 2) + ' day' + (n === 1 ? '' : 's'); }
  function span(e) { return e.to && e.to !== e.from ? WS.dayName(e.from) + ' to ' + WS.dayName(e.to) : WS.dayName(e.from); }
  WS.holSpan = span;

  /* ================= the iPad: Holidays (his own), Request holiday, At college today ================= */
  /* sheet and rerender come from fitter.js (its bottom sheet and its render) */
  WS.holMine = function (f, sheet, rerender) {
    if (!f) return;
    var s = WS.holSummary(f), T = WS.day(0);
    var mine = holidays(f).filter(function (e) { return (e.to || e.from) >= T; }).sort(function (a, b) { return String(a.from).localeCompare(String(b.from)); });
    var reqs = (f.holReq || []).filter(function (r) { var st = WS.holReqState(f, r); return st === 'pending' || (st === 'declined' && (r.to || r.from) >= T); });
    var col = (f.timeOff || []).filter(function (e) { return e && !e.removed && e.kind === 'College' && (e.to || e.from) >= T; });
    sheet('My holidays',
      '<div class="grid g3" id="hmSum" style="gap:8px;margin-bottom:12px">' +
        '<div class="k" style="background:var(--soft);border-radius:11px;padding:10px 12px"><div class="muted sm">Left this year</div><div class="b" style="font-size:22px" id="hmLeft">' + (s.left == null ? '-' : esc(nDays(s.left))) + '</div></div>' +
        '<div class="k" style="background:var(--soft);border-radius:11px;padding:10px 12px"><div class="muted sm">Booked to come</div><div class="b" style="font-size:22px">' + esc(nDays(s.booked)) + '</div></div>' +
        '<div class="k" style="background:var(--soft);border-radius:11px;padding:10px 12px"><div class="muted sm">Taken so far</div><div class="b" style="font-size:22px">' + esc(nDays(s.taken)) + '</div></div></div>' +
      '<div class="hint" style="margin-bottom:12px">' + (s.allowance == null ? 'The office has not put your allowance in yet, so it cannot say how many are left.' : 'Your allowance is ' + esc(nDays(s.allowance)) + ' for ' + esc(s.year.label) + ', including bank holidays' + (s.bank ? ' (' + s.bank + ' this year, ' + s.bankOff + ' booked off)' : '') + '. A bank holiday comes off it only when you book it off; one you do not book off, you are working.') +
        (s.asked ? ' ' + esc(nDays(s.asked)) + ' asked for, waiting on the office.' : '') + '</div>' +
      '<h3 style="margin:4px 0 8px">Booked</h3>' + (mine.length ? mine.map(function (e) { return '<div class="note" style="margin-bottom:6px">' + esc(WS.offLabel(e)) + ', ' + esc(span(e)) + (e.note ? '<div class="muted sm">' + esc(e.note) + '</div>' : '') + '</div>'; }).join('') : '<div class="muted" style="margin-bottom:8px">Nothing booked.</div>') +
      (col.length ? '<h3 style="margin:12px 0 8px">College</h3>' + col.map(function (e) { return '<div class="note" style="margin-bottom:6px">' + esc(span(e)) + '</div>'; }).join('') : '') +
      (reqs.length ? '<h3 style="margin:12px 0 8px">Asked for</h3>' + reqs.map(function (r) {
        var st = WS.holReqState(f, r);
        return '<div class="card tight" style="margin-bottom:6px" data-hmreq="' + esc(r.id) + '"><div class="inline" style="gap:8px"><b>' + esc(span(r)) + '</b>' +
          (st === 'pending' ? '<span class="pill warn">Waiting on the office</span><button type="button" class="btn alt sm right" data-hmcancel="' + esc(r.id) + '">Take back</button>' : '<span class="pill bad">Not this time</span>') + '</div>' +
          (st === 'declined' ? (function () { var x = (f.holDecl || []).filter(function (y) { return y.reqId === r.id; })[0] || {}; return x.why ? '<div class="muted sm" style="margin-top:4px">' + esc(x.why) + '</div>' : ''; })() : '') + '</div>';
      }).join('') : '') +
      '<button type="button" class="btn block" id="hmAsk" style="margin-top:14px">Request holiday</button>', null, null);
    document.querySelectorAll('[data-hmcancel]').forEach(function (b) {
      b.onclick = function () {
        var r = (f.holReq || []).filter(function (x) { return x.id === b.dataset.hmcancel; })[0]; if (!r || WS.holReqState(f, r) !== 'pending') return;
        r.cancelled = stamp(); WS.save(); WS.toast('Taken back.', 'ok'); closeTop(); rerender(); WS.holMine(f, sheet, rerender);
      };
    });
    document.getElementById('hmAsk').onclick = function () { closeTop(); WS.holAsk(f, sheet, rerender); };
  };
  function closeTop() { var m = document.querySelectorAll('.mask'); if (m.length) { m[m.length - 1].remove(); document.body.style.overflow = ''; } }
  WS.holAsk = function (f, sheet, rerender) {
    var d0 = WS.day(1);
    sheet('Request holiday',
      '<div class="row"><label class="f"><span class="lb">First day</span><input class="in" id="hqFrom" type="date" min="' + esc(WS.day(0)) + '" value="' + esc(d0) + '"></label>' +
      '<label class="f"><span class="lb">Last day</span><input class="in" id="hqTo" type="date" min="' + esc(WS.day(0)) + '" value="' + esc(d0) + '"></label></div>' +
      '<label class="f"><span class="lb">How long</span><select class="in" id="hqLen"><option value="">All day</option><option value="half">Half a day</option></select></label>' +
      '<label class="f"><span class="lb">Note for the office (optional)</span><input class="in" id="hqNote" maxlength="120" placeholder="Like a wedding"></label>' +
      '<div class="hint" id="hqDays"></div>',
      'Send to the office', function () {
        var from = document.getElementById('hqFrom').value, to = document.getElementById('hqTo').value || from, half = document.getElementById('hqLen').value === 'half';
        if (!from) { WS.toast('Pick the first day.', 'bad'); return false; }
        if (from < WS.day(0)) { WS.toast('That day has gone. Pick a day from today on.', 'bad'); return false; }
        if (to < from) { WS.toast('The last day is before the first.', 'bad'); return false; }
        var r = { id: uid('hq'), from: from, to: to, note: document.getElementById('hqNote').value.trim().slice(0, 120), at: stamp() };
        if (half) r.hours = Math.round((WS.dayHoursOf ? WS.dayHoursOf(f) : 8) / 2 * 2) / 2;
        if (!daysIn(f, r, from, to)) { WS.toast('Those are not working days. Pick a weekday.', 'bad'); return false; }
        var clash = (f.timeOff || []).filter(function (x) { return x && !x.removed && x.from <= to && from <= (x.to || x.from); })[0] ||
          (f.holReq || []).filter(function (x) { return WS.holReqState(f, x) === 'pending' && x.from <= to && from <= (x.to || x.from); })[0];
        if (clash) { WS.toast('You already have ' + span(clash) + ' booked or asked for.', 'bad'); return false; }
        if (!WS.bankHolAsk(f, from, to)) return false;
        f.holReq = (f.holReq || []).concat([r]).slice(-60);
        WS.save(); WS.toast('Sent to the office. It shows here once they say yes.', 'ok');
        setTimeout(rerender, 50);
      });
    function show() {
      var from = document.getElementById('hqFrom').value, to = document.getElementById('hqTo').value || from, half = document.getElementById('hqLen').value === 'half';
      if (to < from && from) { document.getElementById('hqTo').value = from; to = from; }
      var n = from ? daysIn(f, { from: from, to: to, hours: half ? 1 : 0 }, from, to) : 0, s = WS.holSummary(f, from || WS.day(0));
      var bh = from ? WS.bankHolsIn(from, to) : [];
      document.getElementById('hqDays').textContent = from ? nDays(n) + ' of holiday' + (s.left != null ? ', ' + nDays(s.left - s.asked) + ' left before this' : '') + '.' +
        (bh.length ? ' ' + WS.bankHolText(bh) + (bh.length === 1 ? ' is a bank holiday' : ' are bank holidays') + ': booked off, it comes off your allowance.' : '') : '';
    }
    ['hqFrom', 'hqTo', 'hqLen'].forEach(function (k) { document.getElementById(k).onchange = document.getElementById(k).oninput = show; });
    show();
  };
  /* the college card on My day: one tap, today only */
  WS.collegeCard = function (f) {
    if (!f) return '';
    var T = WS.day(0), w = WS.parse(T).getDay(); if (w === 0 || w === 6) return '';
    var e = WS.timeOff(f.id, T);
    if (e && e.kind === 'College') return '<div class="note" id="fCol" style="margin-bottom:14px"><b>At college today.</b> Paid as your normal day and blocked out for jobs.' +
      (e.self ? ' <button type="button" class="btn alt sm" id="fColUndo" style="margin-left:6px">Not at college</button>' : '') + '</div>';
    if (e) return '';
    // apprentices, and anyone the office has booked college for or who has clocked on to it before
    if (!/apprentice/i.test(f.role || '') && !f.college && !(f.collegeLog || []).length && !(f.timeOff || []).some(function (x) { return x && x.kind === 'College' && !x.removed; })) return '';
    return '<div class="card tight" id="fColCard" style="margin-bottom:14px"><div class="inline" style="gap:10px"><div><b>College today?</b><div class="muted sm">Tap when you get there. You are paid for the day and the office sees you at college.</div></div>' +
      '<button type="button" class="btn right" id="fColOn">Clock on to college</button></div></div>';
  };
  WS.wireCollege = function (f, sheet, rerender) {
    var T = WS.day(0), on = document.getElementById('fColOn'), un = document.getElementById('fColUndo');
    if (on) on.onclick = function () {
      sheet('Clock on to college', '<div>You are at college today, ' + esc(WS.dayName(T)) + '. You are paid as your normal day, and no jobs go on you today.</div>', 'Yes, at college today', function () {
        if (WS.timeOff(f.id, T)) return;
        var open = (WS.state.jobs || []).some(function (j) { return (j.clockOns || []).some(function (c) { return c.fitterId === f.id && !c.end; }); });
        if (open) { WS.toast('Clock off the job you are on first.', 'bad'); return false; }
        f.collegeLog = (f.collegeLog || []).filter(function (x) { return x && x.date; }).concat([{ date: T, at: stamp() }]).slice(-120);
        WS.save(); WS.toast('At college today. Paid as a normal day.', 'ok'); setTimeout(rerender, 50);
      });
    };
    if (un) un.onclick = function () {
      sheet('Not at college today?', '<div>This takes today off as a college day.</div>', 'Take it off', function () {
        (f.collegeLog || []).forEach(function (x) { if (x && x.date === T && !x.removed) x.removed = stamp(); });
        WS.save(); setTimeout(rerender, 50);
      });
    };
  };

  /* ================= the office: the year planner ================= */
  var O = WS.O; if (!O || !O.modal) return;
  function who() { var u = WS.me && WS.me(); return (u && (u.first ? u.first + (u.last ? ' ' + u.last : '') : u.name)) || 'Office'; }
  function techs() { return (WS.state.settings.fitters || []).filter(function (f) { return !f.inactive && f.role !== 'Driver'; }); }
  var MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  var COL = { Holiday: '#16a34a', Sick: '#dc2626', College: '#2563eb', Other: '#64748b', Asked: '#f59e0b' };
  var css = document.createElement('style');
  css.textContent = '.hyp{border-collapse:separate;border-spacing:1px;font-size:11px;margin-bottom:10px}.hyp th{font-weight:600;color:var(--muted);padding:1px 0;text-align:center;min-width:19px}' +
    '.hyp td{height:20px;min-width:19px;padding:0;text-align:center;background:var(--soft);border-radius:3px;cursor:pointer}.hyp td.nm{background:none;text-align:left;white-space:nowrap;padding-right:8px;cursor:default;font-size:12px;min-width:110px}' +
    '.hyp td.bh{background:#fde68a;color:#78350f;font-size:9px;font-weight:700}.hyp td.we{background:#e2e8f0}.hyp td.cl{background:#cbd5e1}.hyp td.td{outline:2px solid var(--brand)}.hyp td.x{color:#fff;font-weight:700}.hyp td.na{cursor:default}' +
    '.hykey{display:flex;gap:14px;flex-wrap:wrap;font-size:12px;margin-bottom:10px}.hykey i{display:inline-block;width:12px;height:12px;border-radius:3px;margin-right:5px;vertical-align:-2px}' +
    '.hymo{font-weight:700;margin:8px 0 2px}';
  document.head.appendChild(css);
  var shown = null;
  function x0(f) { return f.holidayDays != null && f.holidayDays !== '' ? +f.holidayDays : null; }
  O.holPlanner = function (ref) {
    var yr = WS.holYear(ref || shown || WS.day(0)); shown = yr.from;
    var T = WS.day(0), list = techs(), pend = WS.holPending();
    function cell(f, d) {
      var w = WS.parse(d).getDay(), e = WS.timeOff(f.id, d), req = !e && WS.holPending(f).filter(function (x) { return x.r.from <= d && d <= (x.r.to || x.r.from); })[0];
      var cls = (w === 0 || w === 6 ? 'we' : closedDate(d) ? 'cl' : '') + (d === T ? ' td' : ''), st = '', t = WS.dateUK(d), lab = '';
      if (e) { st = 'background:' + (COL[e.kind] || COL.Other); t += ': ' + WS.offLabel(e) + (e.note ? ', ' + e.note : ''); lab = e.kind === 'College' ? 'C' : e.kind === 'Sick' ? 'S' : +e.hours > 0 ? '½' : ''; cls += ' x'; }
      else if (req) { st = 'background:' + COL.Asked; t += ': asked for holiday'; lab = '?'; cls += ' x'; }
      else if (closedDate(d)) t += ': workshop closed';
      if (WS.bankHol(d)) { t += ' (bank holiday: ' + WS.bankHol(d) + ')'; if (!e && !req && w !== 0 && w !== 6) { cls += ' bh'; lab = 'BH'; } }
      return '<td class="' + cls + '" style="' + st + '" title="' + esc(f.name + ', ' + t) + '" data-hyf="' + esc(f.id) + '" data-hyd="' + d + '"' + (e ? ' data-hye="' + esc(e.self ? '' : e.id) + '"' : '') + '>' + lab + '</td>';
    }
    var months = [];
    for (var m = 0; m < 12; m++) { var s = WS.parse(yr.from); s.setMonth(s.getMonth() + m); months.push(WS.iso(s)); }
    var grid = months.map(function (ms) {
      var x = WS.parse(ms), n = new Date(x.getFullYear(), x.getMonth() + 1, 0).getDate(), days = [];
      for (var i = 1; i <= n; i++) days.push(ms.slice(0, 8) + String(i).padStart(2, '0'));
      return '<div class="hymo">' + MON[x.getMonth()] + ' ' + x.getFullYear() + '</div><div class="tablewrap"><table class="hyp"><thead><tr><th></th>' + days.map(function (d) { return '<th>' + (+d.slice(8)) + '<br>' + WS.dow3(d).charAt(0) + '</th>'; }).join('') + '</tr></thead><tbody>' +
        list.map(function (f) { return '<tr><td class="nm">' + esc(f.name) + '</td>' + days.map(function (d) { return cell(f, d); }).join('') + '</tr>'; }).join('') + '</tbody></table></div>';
    }).join('');
    var sum = '<div class="tablewrap"><table class="tbl" id="hySum"><thead><tr><th>Who</th><th class="num">Allowance (days, including bank holidays)</th><th class="num">Taken</th><th class="num">Booked to come</th><th class="num">Left</th><th class="num">Asked for</th></tr></thead><tbody>' +
      list.map(function (f) {
        var s = WS.holSummary(f, yr.from);
        return '<tr data-hyrow="' + esc(f.id) + '"><td>' + esc(f.name) + '</td><td class="num"><input class="in" style="width:80px;text-align:right" type="number" min="0" max="60" step="0.5" data-hyal="' + esc(f.id) + '" value="' + (x0(f) == null ? '' : x0(f)) + '" placeholder="' + (WS.state.settings.holidayDays ? esc(String(WS.state.settings.holidayDays)) : 'Set') + '"></td>' +
          '<td class="num">' + s.taken + '</td><td class="num">' + s.booked + '</td><td class="num b">' + (s.left == null ? '-' : s.left) + '</td><td class="num">' + (s.asked || '') + '</td></tr>';
      }).join('') + '</tbody></table></div>';
    var reqHtml = pend.length ? '<div class="card tight" id="hyReqs" style="margin-bottom:12px;border-color:' + COL.Asked + '"><h3 style="margin:0 0 8px">Holiday asked for (' + pend.length + ')</h3>' + pend.map(function (x) {
      var s = WS.holSummary(x.f, x.r.from), n = daysIn(x.f, x.r, x.r.from, x.r.to || x.r.from), clash = list.filter(function (o) { return o.id !== x.f.id && (function () { for (var d = x.r.from; d <= (x.r.to || x.r.from); d = addD(d, 1)) { var e = WS.timeOff(o.id, d); if (e && e.kind === 'Holiday') return true; } return false; })(); });
      var rbh = WS.bankHolsIn(x.r.from, x.r.to || x.r.from);
      return '<div class="inline" style="gap:10px;padding:6px 0;border-top:1px solid var(--line)" data-hyreq="' + esc(x.f.id + '|' + x.r.id) + '"><div><b>' + esc(x.f.name) + '</b>, ' + esc(span(x.r)) + (x.r.hours ? ' (half a day)' : '') + ', ' + esc(nDays(n)) + (rbh.length ? ', <span class="pill warn">' + (rbh.length === 1 ? 'a bank holiday' : rbh.length + ' bank holidays') + '</span>' : '') +
        '<div class="muted sm">' + (s.left != null ? esc(nDays(s.left)) + ' left before this' : 'No allowance set') + (clash.length ? '. Also off then: ' + esc(clash.map(function (o) { return o.name; }).join(', ')) : '') + (x.r.note ? '. "' + esc(x.r.note) + '"' : '') + '</div></div>' +
        '<div class="right inline" style="gap:6px"><button class="btn sm" data-hyok="' + esc(x.f.id + '|' + x.r.id) + '">Yes, book it</button><button class="btn alt sm" data-hyno="' + esc(x.f.id + '|' + x.r.id) + '">No</button></div></div>';
    }).join('') + '</div>' : '';
    var m0 = +((WS.state.settings || {}).holidayYearStart) || 1;
    O.modal('Holiday planner, ' + yr.label,
      '<div class="inline" style="gap:8px;margin-bottom:10px;flex-wrap:wrap"><button class="btn alt sm" id="hyPrev">&larr; Year before</button><button class="btn alt sm" id="hyNow">This year</button><button class="btn alt sm" id="hyNext">Year after &rarr;</button>' +
        '<label class="inline right" style="gap:6px">Holiday year starts <select class="in" id="hyStart" style="width:auto">' + MON.map(function (x, i) { return '<option value="' + (i + 1) + '"' + (i + 1 === m0 ? ' selected' : '') + '>1 ' + x + '</option>'; }).join('') + '</select></label></div>' +
      reqHtml +
      '<div class="hint" style="margin-bottom:8px">The allowance includes the bank holidays (marked BH): a bank holiday comes off it only when it is booked off as a holiday. Days count Monday to Friday, leaving out the days the workshop is closed. An empty allowance uses the workshop\'s ' + (WS.state.settings.holidayDays ? esc(String(WS.state.settings.holidayDays)) + ' days' : 'number') + ' (Settings, Pay). Tap a day to book someone off or change it.</div>' + sum +
      '<div class="hykey" style="margin-top:12px">' + ['Holiday', 'Sick', 'College', 'Other', 'Asked'].map(function (k) { return '<span><i style="background:' + COL[k] + '"></i>' + (k === 'Asked' ? 'Asked for, not booked' : k) + '</span>'; }).join('') + '<span><i style="background:#e2e8f0"></i>Weekend</span><span><i style="background:#cbd5e1"></i>Closed</span><span><i style="background:#fde68a"></i>BH: bank holiday, working unless booked off</span></div>' +
      '<div id="hyGrid">' + grid + '</div>',
      '+ Time off', function () { O.timeOff(); }, 'wide', '<button class="btn alt" id="hyList">As a list</button>');
    var md = document.querySelector('.mask .modal'); if (md) { md.style.maxWidth = '1300px'; md.style.width = '97vw'; }
    function again() { O.holPlanner(shown); }
    document.getElementById('hyPrev').onclick = function () { var d = WS.parse(yr.from); d.setFullYear(d.getFullYear() - 1); O.holPlanner(WS.iso(d)); };
    document.getElementById('hyNext').onclick = function () { var d = WS.parse(yr.from); d.setFullYear(d.getFullYear() + 1); O.holPlanner(WS.iso(d)); };
    document.getElementById('hyNow').onclick = function () { shown = null; O.holPlanner(WS.day(0)); };
    document.getElementById('hyList').onclick = function () { O.timeOffList(); };
    document.getElementById('hyStart').onchange = function () { WS.state.settings.holidayYearStart = +this.value; WS.save(); shown = null; O.holPlanner(WS.day(0)); };
    document.querySelectorAll('[data-hyal]').forEach(function (i) {
      i.onchange = function () {
        var f = WS.fitter(i.dataset.hyal), v = i.value.trim(); if (!f) return;
        var n = v === '' ? null : Math.round(parseFloat(v) * 2) / 2, was = x0(f);
        if (n === was) return;   // nothing changed (leaving the box fires this again)
        if (n === null) delete f.holidayDays; else { if (!(n >= 0 && n <= 60)) { WS.toast('Put the allowance in days, like 28.', 'bad'); return; } f.holidayDays = n; }
        WS.save(); WS.toast(first(f) + '\'s allowance saved.', 'ok'); setTimeout(again, 0);
      };
    });
    document.querySelectorAll('#hyGrid td[data-hyd]').forEach(function (td) {
      td.onclick = function () {
        var fid = td.dataset.hyf, d = td.dataset.hyd, eid = td.dataset.hye;
        if (eid) { O.timeOff(fid, null, eid); return; }
        if (td.hasAttribute('data-hye')) { WS.toast(first(WS.fitter(fid)) + ' clocked on to college on his iPad that day.', 'ok'); return; }
        O.timeOff(fid, d);
      };
    });
    function find(k) { var p = k.split('|'), f = WS.fitter(p[0]); return { f: f, r: f && (f.holReq || []).filter(function (x) { return x.id === p[1]; })[0] }; }
    document.querySelectorAll('[data-hyok]').forEach(function (b) {
      b.onclick = function () {
        var x = find(b.dataset.hyok); if (!x.r || WS.holReqState(x.f, x.r) !== 'pending') { WS.toast('That one has changed. Look again.', 'bad'); again(); return; }
        var to = x.r.to || x.r.from, clash = (x.f.timeOff || []).filter(function (e) { return e && !e.removed && e.from <= to && x.r.from <= (e.to || e.from); })[0];
        if (clash) { WS.toast(first(x.f) + ' is already off ' + span(clash) + ' (' + clash.kind + '). Change that one, or say no.', 'bad'); return; }
        var e = { id: 'to' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5), kind: 'Holiday', from: x.r.from, to: to, note: x.r.note || '', by: who(), at: stamp(), reqId: x.r.id, asked: x.r.at };
        if (+x.r.hours > 0) e.hours = +x.r.hours;
        x.f.timeOff = (x.f.timeOff || []).concat([e]);
        WS.save(); WS.toast(first(x.f) + ' is booked on holiday ' + span(e) + '. It shows on his iPad.', 'ok'); again();
      };
    });
    document.querySelectorAll('[data-hyno]').forEach(function (b) {
      b.onclick = function () {
        var x = find(b.dataset.hyno); if (!x.r || WS.holReqState(x.f, x.r) !== 'pending') { again(); return; }
        var why = window.prompt('Say why, so ' + first(x.f) + ' knows (optional):', '');
        if (why === null) return;
        x.f.holDecl = (x.f.holDecl || []).concat([{ reqId: x.r.id, by: who(), at: stamp(), why: String(why).trim().slice(0, 120) }]).slice(-60);
        WS.save(); WS.toast('Said no. ' + first(x.f) + ' sees it on his iPad.', 'ok'); again();
      };
    });
  };
  /* Holidays (Timesheets and the Day planner) opens the planner, with how many are waiting */
  function badge() {
    var b = document.getElementById('toList'); if (!b) return;
    var n = WS.holPending().length;
    b.textContent = n ? 'Holidays (' + n + ' asked)' : 'Holidays';
    b.onclick = function () { O.holPlanner(); };
  }
  ['timesheets', 'planner'].forEach(function (k) {
    var w0 = O.WIRE[k];
    O.WIRE[k] = function () { var r = w0 ? w0.apply(this, arguments) : null; try { badge(); } catch (e) { console.warn('holidays', e); } return r; };
  });
  if (O.screen === 'timesheets' || O.screen === 'planner') O.render();
})();
