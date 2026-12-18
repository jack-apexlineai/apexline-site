/* The customer portal's lorry page (11 Dec 2026, the workshop asked for each lorry to have a calendar of when its safety
   inspections are due, laid out like the customer side of the system they used before): Schedule (a year of months, a month,
   or a list), Documents and timeline, and Vehicle details. Or one calendar for the whole fleet (month and list).
   What is due is exactly what the office's Vehicle calendar shows (see items below): the next PMI and the ones after it at
   the lorry's own interval or where the office moved them, and the MOT, brake test, tacho and LOLER dates. Inspections already done are the signed reports, each one tap away.
   Shared by the live portal and the workshop demo. No customer names in here. */
(function (root) {
  var MON = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  var DOW = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
  var OPEN = ['booked', 'in_bay', 'in_progress', 'waiting_parts', 'waiting_auth', 'qc'];
  var CATS = { si: 'Safety inspection', mot: 'MOT', brake: 'Brake test', work: 'Work done' }, CRANK = { mot: 0, si: 1, brake: 2, work: 3 };
  /* England and Wales bank holidays (gov.uk), shown in red on the year view */
  var BH = {
    '2025-01-01': 'New Year\'s Day', '2025-04-18': 'Good Friday', '2025-04-21': 'Easter Monday', '2025-05-05': 'Early May bank holiday',
    '2025-05-26': 'Spring bank holiday', '2025-08-25': 'Summer bank holiday', '2025-12-25': 'Christmas Day', '2025-12-26': 'Boxing Day',
    '2026-01-01': 'New Year\'s Day', '2026-04-03': 'Good Friday', '2026-04-06': 'Easter Monday', '2026-05-04': 'Early May bank holiday',
    '2026-05-25': 'Spring bank holiday', '2026-08-31': 'Summer bank holiday', '2026-12-25': 'Christmas Day', '2026-12-28': 'Boxing Day (substitute day)',
    '2027-01-01': 'New Year\'s Day', '2027-03-26': 'Good Friday', '2027-03-29': 'Easter Monday', '2027-05-03': 'Early May bank holiday',
    '2027-05-31': 'Spring bank holiday', '2027-08-30': 'Summer bank holiday', '2027-12-27': 'Christmas Day (substitute day)', '2027-12-28': 'Boxing Day (substitute day)',
    '2028-01-03': 'New Year\'s Day (substitute day)', '2028-04-14': 'Good Friday', '2028-04-17': 'Easter Monday', '2028-05-01': 'Early May bank holiday',
    '2028-05-29': 'Spring bank holiday', '2028-08-28': 'Summer bank holiday', '2028-12-25': 'Christmas Day', '2028-12-26': 'Boxing Day' };
  var ONE = [['annualTest', 'MOT', 'MOT (annual test)'], ['brakeTest', 'Brake', 'Laden brake test'], ['tacho', 'Tacho', 'Tacho calibration'], ['loler', 'LOLER', 'LOLER']];
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function ok(d) { return /^\d{4}-\d{2}-\d{2}/.test(String(d || '')); }
  function parse(s) { var p = String(s).slice(0, 10).split('-'); return new Date(+p[0], +p[1] - 1, +p[2]); }
  function iso(d) { return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
  function addDays(s, n) { var d = parse(s); d.setDate(d.getDate() + n); return iso(d); }
  function addMonths(m, n) { var p = m.split('-'), d = new Date(+p[0], +p[1] - 1 + n, 1); return iso(d).slice(0, 7); }
  function nice(s) { return parse(s).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' }); }
  var DAYL = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  function longDate(s) { var d = parse(s); return DAYL[d.getDay()] + ' ' + d.getDate() + ' ' + MON[d.getMonth()] + ' ' + d.getFullYear(); }   // Tuesday 20 October 2026, same in every browser
  function wk(s) { var l = root.isoWeekLabel ? root.isoWeekLabel(String(s || '').slice(0, 10)) : ''; return l ? ', ' + l : ''; }   // ", Wk 51": the ISO week an inspection was done in (17 Dec)
  function dayShort(s) { return parse(s).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric' }); }
  function monthName(m) { var p = m.split('-'); return MON[+p[1] - 1] + ' ' + p[0]; }
  function arr(x) { return Array.isArray(x) ? x : []; }
  /* what kind of work a line is, for the filter and the colour */
  function cat(t) {
    t = String(t || '');
    if (/\bMOT\b|annual test/i.test(t)) return 'mot';
    if (/inspection|\bS[MI]?I\b|\bPMI\b/i.test(t)) return 'si';
    if (/brake (roller )?test|\bLBT\b|loaded brake/i.test(t)) return 'brake';
    return 'work';
  }
  /* a job from before the move (the old system's history): its work lines, the main one first */
  function histLines(h) { return arr(h.items).filter(function (x) { return x; }).slice().sort(function (a, b) { return (CRANK[cat(a)] - CRANK[cat(b)]) || String(a).localeCompare(String(b)); }); }
  function histCat(h) { var L = histLines(h); return L.length ? cat(L[0]) : 'work'; }
  function histTitle(h) { var L = histLines(h); return L.length ? L.join(', ') : (h.fixed ? 'Defects fixed' : 'Work done'); }

  /* 11 Dec: the portal shows exactly what the workshop's own calendar shows, the one true source; the two are never
     different. So what is due is worked out exactly as the office's Vehicle calendar does it, nothing of the portal's own:
     - booking.js WS.dueBetween: each lorry's next PMI, MOT, brake test, tacho and LOLER date as the office holds it; a lorry
       off the road shows none; a date the office marked "Not doing this one" (compSkip, that date only) is left off;
     - schedule.js: the next 8 inspections after the next PMI, every pmiWeeks (WS.pmiWeeksOf), or on the date the office moved
       one to (pmiMoves), past ones included, as the office counts them;
     - cleanslate.js: when the office has set "Start from" (compFrom), nothing due before that day;
     - vcal.js bookedFor / calOk: an open job of the matching type (not done, on hold or cancelled) means it is booked in: the
       due card is not shown twice, and the booking date is given. Overdue = before today, as WS.urgency. */
  var DUE_JOB = { nextPmi: 'PMI', annualTest: 'MOT', brakeTest: 'PMI', tacho: 'Service', loler: 'LOLER', serviceDue: 'Service' };
  function skipDate(v, key) { var x = v.compSkip && v.compSkip[key]; return x && typeof x === 'object' ? x.date : x || ''; }
  function bookedJob(v, key, jobs) {
    var ty = DUE_JOB[key];
    return jobs.filter(function (j) { return j.vehicleId === v.id && j.status !== 'done' && j.status !== 'hold' && j.status !== 'cancelled' &&
      (j.type === ty || (key === 'annualTest' && /MOT/.test(j.type || ''))); })[0] || null;
  }

  /* every date for the lorries given, from (a year back) to (a year ahead):
     { date, vid, reg, kind, short, label, state: overdue | due | booked | done, jobId, key, path } */
  function items(o) {
    var T = o.today, until = addDays(T, 366), out = [], byId = {};
    var cf = ok(o.compFrom) ? String(o.compFrom).slice(0, 10) : '', jobs = arr(o.jobs);
    var due = function (v, key, d, extra) {
      d = String(d).slice(0, 10); if (cf && d < cf) return;
      var bj = bookedJob(v, key, jobs);
      out.push(Object.assign({ date: d, vid: v.id, reg: v.reg, key: key, state: d < T ? 'overdue' : 'due', job: bj ? { date: String(bj.date || '').slice(0, 10), no: bj.no || '' } : null }, extra));
    };
    arr(o.vehicles).forEach(function (v) {
      byId[v.id] = v;
      if (v.vor) return;   // off the road: nothing due shows, as the office calendar
      if (ok(v.nextPmi) && skipDate(v, 'nextPmi') !== v.nextPmi) due(v, 'nextPmi', v.nextPmi, { kind: 'pmi', short: 'PMI', label: 'Safety inspection (PMI)', k: 0 });
      if (ok(v.nextPmi)) {
        var w = +v.pmiWeeks || 6, mv = v.pmiMoves && typeof v.pmiMoves === 'object' ? v.pmiMoves : {};
        for (var k = 1; k < 9; k++) {
          var d = mv[k] || addDays(v.nextPmi, k * w * 7);
          if (ok(d)) due(v, 'nextPmi', d, { kind: 'pmi', short: 'PMI', label: 'Safety inspection (PMI), every ' + w + ' weeks', k: k, sched: true });
        }
      }
      ONE.forEach(function (x) {
        var d = v[x[0]]; if (!ok(d) || skipDate(v, x[0]) === d) return;
        due(v, x[0], d, { kind: x[0], short: x[1], label: x[2] });
      });
    });
    var from = addDays(T, -366);
    arr(o.jobs).forEach(function (j) {
      var v = byId[j.vehicleId]; if (!v || !ok(j.date) || OPEN.indexOf(j.status) < 0 || j.date < from || j.date > until) return;
      out.push({ date: String(j.date).slice(0, 10), vid: v.id, reg: v.reg, kind: 'job', short: 'Booked', label: 'Booked in: ' + (j.tfType || j.type || 'work') + (j.no ? ' (' + j.no + ')' : ''), state: 'booked' });
    });
    arr(o.history).forEach(function (h) {
      var v = byId[h.vehicleId], c = histCat(h); if (!v || !ok(h.date) || c === 'work') return;
      out.push({ date: String(h.date).slice(0, 10), vid: v.id, reg: v.reg, kind: 'hist', cat: c, short: 'Done', label: CATS[c] + ': ' + histTitle(h), state: 'done' });
    });
    arr(o.sheets).forEach(function (s) {
      var v = byId[s.vehicleId]; if (!v || !ok(s.date)) return;
      out.push({ date: String(s.date).slice(0, 10), vid: v.id, reg: v.reg, kind: 'sheet', cat: s.step ? 'mot' : cat(s.form || 'inspection'), short: 'Done', label: (s.form || 'Safety inspection') + (s.step ? ', MOT step ' + s.step : '') + ', signed off' + wk(s.date) +
        (s.notRoadworthy ? ', not roadworthy' : s.defects ? ', ' + s.defects + ' defect' + (s.defects > 1 ? 's' : '') : ', no defects'), state: 'done', jobId: s.jobId, key: s.key || 0, no: s.no });
    });
    arr(o.docs).forEach(function (d) {
      var v = byId[d.vehicleId]; if (!v || !ok(d.date) || !d.path) return;
      out.push({ date: String(d.date).slice(0, 10), vid: v.id, reg: v.reg, kind: 'doc', cat: cat(d.kind), short: 'Done', label: (d.kind || 'Printout') + ' (PDF)', state: 'done', path: d.path });
    });
    var rank = { overdue: 0, booked: 1, due: 2, done: 3 };
    return out.sort(function (a, b) { return a.date < b.date ? -1 : a.date > b.date ? 1 : (rank[a.state] - rank[b.state]) || String(a.reg).localeCompare(String(b.reg)); });
  }

  function row(x, fleet) {
    var tap = x.kind === 'sheet' ? ' data-pcs="' + esc(x.jobId) + '" data-pckey="' + esc(x.key) + '"' : x.kind === 'doc' ? ' data-pcdoc="' + esc(x.path) + '"' : fleet ? ' data-pcveh="' + esc(x.vid) + '"' : '';
    var tag = x.state === 'overdue' ? '<span class="pill bad">overdue</span>' : x.state === 'booked' ? '<span class="pill ok">booked</span>' : x.state === 'done' ? '<span class="pill ok">done</span>' : '';
    if (x.book) return '<div class="pcrow-w">' + row(Object.assign({}, x, { book: false }), fleet) + bookBtn(x) + '</div>';
    return '<' + (tap ? 'button type="button"' : 'div') + ' class="pcrow pc-' + x.state + '"' + tap + '><span class="pcd">' + esc(nice(x.date)) + '</span>' +
      '<div class="m">' + (fleet ? '<span class="reg">' + esc(x.reg) + '</span> ' : '') + '<b>' + esc(x.label) + '</b>' + (x.kind === 'sheet' || x.kind === 'doc' ? '<div class="muted sm">Tap to open the report</div>' : x.kind === 'hist' ? '<div class="muted sm">Earlier record. Ask the workshop for a copy.</div>' : '') + '</div>' + tag +
      (tap ? '<span class="go" aria-hidden="true">›</span></button>' : '</div>');
  }

  /* 11 Dec, Jack: they book their lorries in here, they do not ring. Anything overdue, or due in the next 14 days, on a lorry
     with nothing booked from today on, gets a "Book it in" button that opens Book in with that lorry ticked. */
  var BOOK_TYPE = { pmi: 'PMI', annualTest: 'MOT prep', brakeTest: 'PMI', tacho: 'Repair', loler: 'Repair' };
  function markBookable(all, T) {
    var soon = addDays(T, 14);
    all.forEach(function (x) { x.book = !!(BOOK_TYPE[x.kind] && !x.job && (x.state === 'overdue' || (x.state === 'due' && x.date <= soon))); });
    return all;
  }
  function bookAttr(list) {
    var seen = {}, out = [];
    list.forEach(function (x) { if (x.book && !seen[x.vid]) { seen[x.vid] = 1; out.push(x.vid + ':' + BOOK_TYPE[x.kind]); } });
    return esc(out.join(','));
  }
  /* and the workshop's number as plain text, only when the office has put one in Settings (Jack: no tap-to-call) */
  var PHONE = '';
  function ringLine(cls) { return PHONE ? '<div class="' + cls + '">or ring the workshop on ' + esc(PHONE) + '</div>' : ''; }
  function bookBtn(x) { return '<span class="pc-bkw"><button type="button" class="btn sm pc-bk" data-pcbook="' + bookAttr([x]) + '">Book it in</button>' + ringLine('pc-ring sm') + '</span>'; }

  /* st: { view: 'year' | 'month' | 'list', year, month: 'YYYY-MM', day }; o: { today, fleet, vehicles, sheets, docs, jobs, history } */
  function html(st, o) {
    var T = o.today, every = markBookable(items(o), o.today), fleet = !!o.fleet;
    /* as the office calendar (vcal.js calOk): once booked in, the booking stands for the due card; later inspections still show */
    var all = every.filter(function (x) { return !(x.job && !x.sched); });
    PHONE = String(o.phone || '').trim();
    var views = fleet ? [['month', 'Month'], ['list', 'List']] : [['year', 'Year'], ['month', 'Month'], ['list', 'List']];
    if (!views.some(function (v) { return v[0] === st.view; })) st.view = views[0][0];
    var m = st.month || T.slice(0, 7), lo = addMonths(T.slice(0, 7), -12), hi = addMonths(T.slice(0, 7), 12);
    if (m < lo) m = lo; if (m > hi) m = hi; st.month = m;
    var head = '<div class="pc-h"><div class="pc-v" role="tablist">' + views.map(function (v) {
      return '<button type="button" data-pcv="' + v[0] + '"' + (st.view === v[0] ? ' class="on" aria-selected="true"' : '') + '>' + v[1] + '</button>'; }).join('') + '</div>' +
      '<div class="pc-key"><span class="k pmi">Inspection due</span><span class="k overdue">Overdue</span><span class="k booked">Booked in</span><span class="k done">Done</span></div></div>';
    /* anything overdue is said at the top, whatever month is showing */
    var late = every.filter(function (x) { return x.state === 'overdue'; });   // the office's Overdue count: booked ones too
    var toBook = late.filter(function (x) { return x.book; }), nb = {};
    toBook.forEach(function (x) { nb[x.vid] = 1; }); nb = Object.keys(nb).length;
    if (late.length) head += '<div class="pc-late" role="alert"><b>' + (late.length === 1 ? 'Overdue: ' : late.length + ' overdue: ') + '</b>' + late.slice(0, 4).map(function (x) {
      return esc((fleet ? x.reg + ' ' : '') + x.short + ' was due ' + nice(x.date) + (x.job && ok(x.job.date) ? ', booked in for ' + nice(x.job.date) : x.job ? ', booked in' : '')); }).join('; ') + (late.length > 4 ? '; and ' + (late.length - 4) + ' more in the list' : '') +
      '.' + (nb ? '<button type="button" class="btn pc-bkall" data-pcbook="' + bookAttr(toBook) + '">' + (nb === 1 ? 'Book it in' : 'Book ' + (fleet ? 'these ' + nb + ' lorries' : 'them') + ' in') + '</button>' + ringLine('pc-ring') : '') + '</div>';
    if (st.view === 'year') return '<div class="pcview">' + head + yearHtml(st, o, all) + '</div>';
    if (st.view === 'list') {
      var due = all.filter(function (x) { return x.state === 'overdue'; }).concat(all.filter(function (x) { return x.state !== 'overdue' && x.state !== 'done' && x.date >= T; }));
      var done = all.filter(function (x) { return x.state === 'done'; }).reverse();
      return '<div class="pcview">' + head +
        '<h3 class="pc-t">Coming up</h3>' + (due.length ? due.map(function (x) { return row(x, fleet); }).join('') : '<div class="muted pc-none">Nothing due in the next year on file. Ring the workshop if that looks wrong.</div>') +
        '<h3 class="pc-t">Done</h3>' + (done.length ? done.map(function (x) { return row(x, fleet); }).join('') : '<div class="muted pc-none">No signed reports yet.</div>') + '</div>';
    }
    var first = parse(m + '-01'), lead = (first.getDay() + 6) % 7, n = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate();
    var inM = all.filter(function (x) { return x.date.slice(0, 7) === m; }), by = {};
    inM.forEach(function (x) { (by[x.date] = by[x.date] || []).push(x); });
    var cells = '';
    for (var i = 0; i < lead; i++) cells += '<div class="pc-c pc-x"></div>';
    for (var d = 1; d <= n; d++) {
      var ds = m + '-' + String(d).padStart(2, '0'), L = by[ds] || [];
      var marks = L.slice(0, 3).map(function (x) { return '<span class="pc-m pc-' + (x.state === 'due' ? (x.kind === 'pmi' ? 'pmi' : 'oth') : x.state) + '" data-pcdv="' + esc(x.vid) + '">' + esc(fleet ? x.reg : x.short) + '</span>'; }).join('') +
        (L.length > 3 ? '<span class="pc-more">+' + (L.length - 3) + '</span>' : '');
      var dv = vidsOf(L);
      cells += '<button type="button" class="pc-c' + (ds === T ? ' pc-today' : '') + (ds === st.day ? ' pc-sel' : '') + (L.length ? ' pc-has' : '') + '" data-pcd="' + ds + '"' + (dv.length ? ' data-pcdvs="' + esc(dv.join(',')) + '"' : '') +
        ' aria-label="' + esc(nice(ds) + (L.length ? ', ' + L.length + ' on this day' + (dv.length === 1 ? ', tap for ' + (fleet ? L[0].reg + "'s" : 'its') + ' documents' : dv.length > 1 ? ', tap to pick a lorry for its documents' : '') : '')) + '"><span class="pc-n">' + d + '</span>' + marks + '</button>';
    }
    var pick = st.day && st.day.slice(0, 7) === m ? st.day : '', show = pick ? (by[pick] || []) : inM;
    return '<div class="pcview">' + head +
      '<div class="pc-nav"><button type="button" class="btn alt sm" data-pcm="-1"' + (m <= lo ? ' disabled' : '') + ' aria-label="Month before">‹</button><b>' + esc(monthName(m)) + '</b>' +
      '<button type="button" class="btn alt sm" data-pcm="1"' + (m >= hi ? ' disabled' : '') + ' aria-label="Month after">›</button>' +
      (m !== T.slice(0, 7) ? '<button type="button" class="lnk" data-pcm="0">This month</button>' : '') + '</div>' +
      '<div class="pc-g">' + DOW.map(function (w) { return '<div class="pc-w">' + w + '</div>'; }).join('') + cells + '</div>' +
      '<h3 class="pc-t" id="pcDayT">' + (pick ? esc(nice(pick)) : 'In ' + esc(monthName(m))) + '</h3>' +
      (pick && fleet && vidsOf(show).length > 1 ? docPick(show) : '') +
      (show.length ? show.map(function (x) { return row(x, fleet); }).join('') : '<div class="muted pc-none">' + (pick ? 'Nothing on this day.' : 'Nothing due this month.') + '</div>') + '</div>';
  }

  /* 11 Dec, the workshop office: "with this calendar we want to be able to click into the box and it will pull up the documents
     for those vehicles". A lorry's mark in a day, or a day with one lorry in it, opens that lorry's Documents and timeline;
     a day with several lists them, each one opening its documents. Only lorries already on this page, so only the firm's own. */
  function vidsOf(L) { var seen = {}, out = []; L.forEach(function (x) { if (x.vid && !seen[x.vid]) { seen[x.vid] = 1; out.push(x.vid); } }); return out; }
  function docPick(L) {
    var by = {}, order = [];
    L.forEach(function (x) { if (!by[x.vid]) { by[x.vid] = []; order.push(x.vid); } by[x.vid].push(x.short); });
    var reg = function (vid) { return L.filter(function (x) { return x.vid === vid; })[0].reg; };
    return '<div class="pc-dp"><div class="muted sm">Tap a lorry for its documents and reports.</div>' + order.map(function (vid) {
      return '<button type="button" class="pc-dpb" data-pcdocs="' + esc(vid) + '"><span class="reg">' + esc(reg(vid)) + '</span><span class="m">' + esc(by[vid].join(', ')) + '</span><span class="go">Documents ›</span></button>';
    }).join('') + '</div>';
  }

  /* a year of months, one box each, like a wall planner: what is due or was done, bank holidays in red */
  function tapOf(x) { return x.kind === 'sheet' ? ' data-pcs="' + esc(x.jobId) + '" data-pckey="' + esc(x.key) + '"' : x.kind === 'doc' ? ' data-pcdoc="' + esc(x.path) + '"' : ''; }
  function yearHtml(st, o, all) {
    var T = o.today, ty = +T.slice(0, 4), lo = ty - 1, hi = ty + 1;
    all.forEach(function (x) { var y = +x.date.slice(0, 4); if (y < lo && y >= ty - 6) lo = y; });
    var Y = +st.year || ty; if (Y < lo) Y = lo; if (Y > hi) Y = hi; st.year = Y;
    var nav = '<div class="pc-nav"><button type="button" class="btn alt sm" data-pcy="-1"' + (Y <= lo ? ' disabled' : '') + ' aria-label="Year before">‹</button><b>' + Y + '</b>' +
      '<button type="button" class="btn alt sm" data-pcy="1"' + (Y >= hi ? ' disabled' : '') + ' aria-label="Year after">›</button>' +
      (Y !== ty ? '<button type="button" class="lnk" data-pcy="0">This year</button>' : '') + '</div>';
    var boxes = MON.map(function (name, i) {
      var m = Y + '-' + String(i + 1).padStart(2, '0'), L = all.filter(function (x) { return x.date.slice(0, 7) === m; });
      var bh = Object.keys(BH).filter(function (d) { return d.slice(0, 7) === m; }).sort();
      return '<div class="pcy-b' + (m === T.slice(0, 7) ? ' pcy-now' : '') + '"><button type="button" class="pcy-h" data-pcym="' + m + '" aria-label="Open ' + esc(name + ' ' + Y) + ' as a month">' + esc(name + ' ' + Y) + '</button>' +
        (L.length ? L.map(function (x) {
          var tap = tapOf(x);
          return '<' + (tap ? 'button type="button"' : 'div') + ' class="pcy-e pc-' + x.state + '"' + tap + '><span class="pcy-d">' + esc(dayShort(x.date)) + '</span> <span class="pcy-l">' + esc(x.label) + '</span>' +
            (tap ? '<span class="pcy-v">Tap to view the report</span>' : x.state === 'overdue' ? '<span class="pcy-v bad">Overdue</span>' : x.state === 'booked' ? '<span class="pcy-v">Booked in</span>' : '') +
            (tap ? '</button>' : (x.book ? bookBtn(x) : '') + '</div>');
        }).join('') : '<div class="pcy-none">Nothing</div>') +
        bh.map(function (d) { return '<div class="pcy-bh">' + esc(dayShort(d)) + ' ' + esc(BH[d]) + '</div>'; }).join('') + '</div>';
    }).join('');
    return nav + '<div class="pcy">' + boxes + '</div>';
  }

  /* everything on file for one lorry, newest first: signed reports and printouts (each opens), finished jobs, and the work
     done before the move from the old system's history */
  function timeline(o) {
    var v = arr(o.vehicles)[0] || {}, out = [], withSheet = {};
    arr(o.sheets).forEach(function (s) {
      if (s.vehicleId !== v.id || !ok(s.date)) return; withSheet[s.jobId] = 1;
      out.push({ date: s.date.slice(0, 10), cat: s.step ? 'mot' : cat(s.form || 'inspection'), title: (s.form || 'Safety inspection') + (s.step ? ', MOT step ' + s.step : ''), tap: ' data-pcs="' + esc(s.jobId) + '" data-pckey="' + esc(s.key || 0) + '"',
        sub: 'Signed off' + wk(s.date) + ', ' + (s.notRoadworthy ? 'not roadworthy' : s.defects ? s.defects + ' defect' + (s.defects > 1 ? 's' : '') : 'no defects') + (s.no ? ', job ' + s.no : '') });
    });
    arr(o.docs).forEach(function (d) {
      if (d.vehicleId !== v.id || !ok(d.date) || !d.path) return;
      out.push({ date: d.date.slice(0, 10), cat: cat(d.kind), title: d.kind || 'Printout', tap: ' data-pcdoc="' + esc(d.path) + '"', sub: 'PDF from the workshop' });
    });
    arr(o.jobs).forEach(function (j) {
      if (j.vehicleId !== v.id || !ok(j.date) || OPEN.indexOf(j.status) >= 0 || j.status === 'cancelled' || withSheet[j.id] || j.date.slice(0, 10) > o.today) return;
      out.push({ date: j.date.slice(0, 10), cat: cat(j.tfType || j.type), title: j.tfType || j.type || 'Work', sub: 'Job ' + (j.no || '') + ', finished' });
    });
    arr(o.history).forEach(function (h) {
      if (h.vehicleId !== v.id || !ok(h.date)) return;
      out.push({ date: h.date.slice(0, 10), cat: histCat(h), title: histTitle(h), old: 1,
        sub: [h.ref ? 'Ref ' + h.ref : '', h.mileage || '', h.fixed ? h.fixed + ' defect' + (h.fixed > 1 ? 's' : '') + ' fixed' : ''].filter(function (x) { return x; }).join(', ') });
    });
    return out.sort(function (a, b) { return a.date < b.date ? 1 : a.date > b.date ? -1 : (a.tap ? 0 : 1) - (b.tap ? 0 : 1); });
  }
  var FILTERS = [['all', 'All'], ['si', 'Safety inspections'], ['mot', 'MOT and brake tests'], ['work', 'Repairs and services'], ['open', 'Reports you can open']];
  function inFilter(f, r) { return f === 'all' || (f === 'open' ? !!r.tap : f === 'mot' ? (r.cat === 'mot' || r.cat === 'brake') : r.cat === f); }
  function timelineHtml(st, o) {
    var all = timeline(o), f = st.filter || 'all';
    var rows = all.filter(function (r) { return inFilter(f, r); });
    return '<div class="pct">' + (st.back ? '<button type="button" class="btn alt sm pc-back" data-pcback>‹ Back to the calendar, ' + esc(monthName(st.back)) + '</button>' : '') +
      '<label class="pct-f"><span>Show</span><select data-pcf>' + FILTERS.map(function (x) {
        return '<option value="' + x[0] + '"' + (f === x[0] ? ' selected' : '') + '>' + x[1] + ' (' + all.filter(function (r) { return inFilter(x[0], r); }).length + ')</option>'; }).join('') + '</select></label>' +
      (o.sheetsLoading ? '<div class="muted sm">Loading the signed reports...</div>' : '') + (o.historyLoading ? '<div class="muted sm">Loading the earlier work...</div>' : '') +
      (rows.length ? rows.map(function (r) {
        return '<' + (r.tap ? 'button type="button"' : 'div') + ' class="pct-r"' + (r.tap || '') + '><div class="m"><div class="pct-d">' + esc(longDate(r.date)) + '</div>' +
          '<div class="pct-t"><span class="pct-k pct-' + r.cat + '">' + esc(CATS[r.cat]) + '</span> <b>' + esc(r.title) + '</b></div>' +
          '<div class="muted sm">' + esc(r.sub) + (r.tap ? '. Tap to open.' : r.old ? (r.sub ? '. ' : '') + 'Earlier record, ask the workshop for a copy.' : '') + '</div></div>' +
          (r.tap ? '<span class="go" aria-hidden="true">›</span></button>' : '</div>');
      }).join('') : '<div class="muted pc-none">' + (all.length ? 'Nothing of that kind on file for this lorry.' : 'Nothing on file for this lorry yet.') + '</div>') + '</div>';
  }

  /* the lorry as the workshop has it on file */
  function detailsHtml(o) {
    var v = arr(o.vehicles)[0] || {}, d = function (x) { return ok(x) ? longDate(x) : ''; };
    var rows = [['Registration', v.reg], ['Fleet number', v.fleetNo], ['Make', v.make], ['Model', v.model], ['Type', v.type], ['Class', v['class']], ['Year', v.year],
      ['First registered', d(v.firstReg)], ['VIN (chassis number)', v.vin], ['Fuel', v.fuel], ['Euro status', v.euroStatus],
      ['Gross weight', +v.weightKg ? (+v.weightKg).toLocaleString('en-GB') + ' kg' : ''], ['Colour', v.colour],
      ['On the road', v.vor ? 'No, off the road' : 'Yes'],
      ['Safety inspections', v.noPmi ? 'None set' : 'Every ' + (+v.pmiWeeks || 6) + ' weeks'], ['Last safety inspection', d(v.lastPmi) + (d(v.lastPmi) ? wk(v.lastPmi) : '')], ['Next safety inspection', v.noPmi ? '' : d(v.nextPmi)],
      ['MOT due', d(v.annualTest)], ['Laden brake test due', d(v.brakeTest)], ['Tacho calibration due', d(v.tacho)], ['LOLER due', d(v.loler)]];
    return '<dl class="pcd-l">' + rows.filter(function (r) { return r[1] !== undefined && r[1] !== null && String(r[1]).trim() !== ''; }).map(function (r) {
      return '<div><dt>' + esc(r[0]) + '</dt><dd>' + esc(r[1]) + '</dd></div>'; }).join('') + '</dl>' +
      '<div class="hint" style="margin-top:10px">Anything wrong here? Ring the workshop and they will put it right.</div>';
  }

  /* one lorry's page: Schedule, Documents and timeline, Vehicle details. The whole fleet: just the calendar */
  var TABS = [['sched', 'Schedule'], ['docs', 'Documents and timeline'], ['details', 'Vehicle details']];
  function page(st, o) {
    if (o.fleet) return html(st, o);
    var t = st.tab || 'sched';
    return '<div class="pc-tabs" role="tablist">' + TABS.map(function (x) {
        return '<button type="button" role="tab" data-pct="' + x[0] + '"' + (t === x[0] ? ' class="on" aria-selected="true"' : ' aria-selected="false"') + '>' + x[1] + '</button>'; }).join('') + '</div>' +
      (t === 'docs' ? timelineHtml(st, o) : t === 'details' ? detailsHtml(o) : html(st, o) + (o.sheetsLoading ? '<div class="muted sm" style="margin-top:8px">Loading the signed reports...</div>' : ''));
  }

  /* cb: { redraw(), sheet(jobId, key), doc(path, button), veh(vid), docs(vid, month) for the fleet calendar, back() } */
  function wire(box, st, cb) {
    if (!box) return;
    box.querySelectorAll('[data-pcv]').forEach(function (b) { b.onclick = function () { st.view = b.dataset.pcv; st.day = ''; cb.redraw(); }; });
    box.querySelectorAll('[data-pcm]').forEach(function (b) { b.onclick = function () { var n = +b.dataset.pcm; st.month = n ? addMonths(st.month, n) : ''; st.day = ''; cb.redraw(); }; });
    box.querySelectorAll('[data-pct]').forEach(function (b) { b.onclick = function () { st.tab = b.dataset.pct; st.day = ''; st.back = ''; st.backSelf = false; cb.redraw(); }; });
    box.querySelectorAll('[data-pcy]').forEach(function (b) { b.onclick = function () { var n = +b.dataset.pcy; st.year = n ? (+st.year + n) : 0; cb.redraw(); }; });
    box.querySelectorAll('[data-pcym]').forEach(function (b) { b.onclick = function () { st.view = 'month'; st.month = b.dataset.pcym; st.day = ''; cb.redraw(); }; });
    box.querySelectorAll('[data-pcf]').forEach(function (b) { b.onchange = function () { st.filter = b.value; cb.redraw(); }; });
    var docs = function (vid) {
      if (cb.docs) return cb.docs(vid, st.month);
      st.tab = 'docs'; st.back = st.month; st.filter = 'all'; cb.redraw();   // a lorry's own page: its own Documents tab
    };
    box.querySelectorAll('[data-pcd]').forEach(function (b) {
      b.onclick = function (e) {
        var chip = e && e.target && e.target.closest ? e.target.closest('[data-pcdv]') : null;
        if (chip && chip.dataset.pcdv) return docs(chip.dataset.pcdv);
        var vids = (b.dataset.pcdvs || '').split(',').filter(Boolean);
        if (vids.length === 1) return docs(vids[0]);
        st.day = st.day === b.dataset.pcd ? '' : b.dataset.pcd; cb.redraw();
        if (vids.length > 1 && st.day) { var t = box.querySelector('#pcDayT'); if (t && t.scrollIntoView) t.scrollIntoView({ block: 'start', behavior: 'smooth' }); }
      };
    });
    box.querySelectorAll('[data-pcdocs]').forEach(function (b) { b.onclick = function () { docs(b.dataset.pcdocs); }; });
    box.querySelectorAll('[data-pcback]').forEach(function (b) {
      b.onclick = function () { if (cb.back && cb.back()) return; st.tab = 'sched'; st.view = 'month'; st.month = st.back || st.month; st.back = ''; st.backSelf = false; st.day = ''; cb.redraw(); };
    });
    box.querySelectorAll('[data-pcs]').forEach(function (b) { b.onclick = function () { if (cb.sheet) cb.sheet(b.dataset.pcs, +b.dataset.pckey || 0); }; });
    box.querySelectorAll('[data-pcdoc]').forEach(function (b) { b.onclick = function () { if (cb.doc) cb.doc(b.dataset.pcdoc, b); }; });
    box.querySelectorAll('[data-pcveh]').forEach(function (b) { b.onclick = function () { if (cb.veh) cb.veh(b.dataset.pcveh); }; });
    box.querySelectorAll('[data-pcbook]').forEach(function (b) { b.onclick = function (e) {
      e.stopPropagation(); if (!cb.book) return;
      cb.book(b.dataset.pcbook.split(',').filter(Boolean).map(function (p) { var i = p.indexOf(':'); return { vid: p.slice(0, i), type: p.slice(i + 1) }; }));
    }; });
  }

  root.PortalCal = { items: items, html: html, page: page, timeline: timeline, wire: wire, cat: cat };
})(window);
