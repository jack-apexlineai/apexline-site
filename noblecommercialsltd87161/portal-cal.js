/* The customer portal's inspection calendar (11 Dec 2026, the workshop asked for each lorry to have a calendar
   of when its safety inspections are due). One lorry, or the whole fleet: a month view and a simple list.
   What is due comes from the lorry record the workshop keeps: the next PMI rolled forward at the lorry's own interval,
   any PMI the office has moved (the same rule as the office's schedule.js WS.pmiSchedule), and the MOT, brake test,
   tacho and LOLER dates. Inspections already done are the signed reports, each one tap away.
   Shared by the live portal and the workshop demo. No customer names in here. */
(function (root) {
  var MON = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  var DOW = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
  var OPEN = ['booked', 'in_bay', 'in_progress', 'waiting_parts', 'waiting_auth', 'qc'];
  var ONE = [['annualTest', 'MOT', 'MOT (annual test)'], ['brakeTest', 'Brake', 'Laden brake test'], ['tacho', 'Tacho', 'Tacho calibration'], ['loler', 'LOLER', 'LOLER']];
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function ok(d) { return /^\d{4}-\d{2}-\d{2}/.test(String(d || '')); }
  function parse(s) { var p = String(s).slice(0, 10).split('-'); return new Date(+p[0], +p[1] - 1, +p[2]); }
  function iso(d) { return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
  function addDays(s, n) { var d = parse(s); d.setDate(d.getDate() + n); return iso(d); }
  function addMonths(m, n) { var p = m.split('-'), d = new Date(+p[0], +p[1] - 1 + n, 1); return iso(d).slice(0, 7); }
  function nice(s) { return parse(s).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' }); }
  function monthName(m) { var p = m.split('-'); return MON[+p[1] - 1] + ' ' + p[0]; }
  function arr(x) { return Array.isArray(x) ? x : []; }

  /* every date for the lorries given, from (a year back) to (a year ahead):
     { date, vid, reg, kind, short, label, state: overdue | due | booked | done, jobId, key, path } */
  function items(o) {
    var T = o.today, until = addDays(T, 366), out = [], byId = {};
    arr(o.vehicles).forEach(function (v) {
      byId[v.id] = v;
      if (!v.noPmi && ok(v.nextPmi)) {
        var w = Math.max(1, +v.pmiWeeks || 6), mv = v.pmiMoves && typeof v.pmiMoves === 'object' ? v.pmiMoves : {};
        for (var k = 0; k < 60; k++) {
          var d = k === 0 ? v.nextPmi : (ok(mv[k]) ? String(mv[k]).slice(0, 10) : addDays(v.nextPmi, k * w * 7));
          if (d > until) break;
          if (k > 0 && d < T) continue;   // a date rolled forward that is already behind us is not a real one
          out.push({ date: String(d).slice(0, 10), vid: v.id, reg: v.reg, kind: 'pmi', short: 'PMI', label: 'Safety inspection (PMI)' + (k === 0 ? '' : ', every ' + w + ' weeks'),
            state: d < T ? 'overdue' : 'due' });
        }
      }
      ONE.forEach(function (x) {
        var d = v[x[0]]; if (!ok(d) || d > until) return;
        out.push({ date: String(d).slice(0, 10), vid: v.id, reg: v.reg, kind: x[0], short: x[1], label: x[2], state: d < T ? 'overdue' : 'due' });
      });
    });
    var from = addDays(T, -366);
    arr(o.jobs).forEach(function (j) {
      var v = byId[j.vehicleId]; if (!v || !ok(j.date) || OPEN.indexOf(j.status) < 0 || j.date < from || j.date > until) return;
      out.push({ date: String(j.date).slice(0, 10), vid: v.id, reg: v.reg, kind: 'job', short: 'Booked', label: 'Booked in: ' + (j.tfType || j.type || 'work') + (j.no ? ' (' + j.no + ')' : ''), state: 'booked' });
    });
    arr(o.sheets).forEach(function (s) {
      var v = byId[s.vehicleId]; if (!v || !ok(s.date)) return;
      out.push({ date: String(s.date).slice(0, 10), vid: v.id, reg: v.reg, kind: 'sheet', short: 'Done', label: (s.form || 'Safety inspection') + (s.step ? ', MOT step ' + s.step : '') + ', signed off' +
        (s.notRoadworthy ? ', not roadworthy' : s.defects ? ', ' + s.defects + ' defect' + (s.defects > 1 ? 's' : '') : ', no defects'), state: 'done', jobId: s.jobId, key: s.key || 0, no: s.no });
    });
    arr(o.docs).forEach(function (d) {
      var v = byId[d.vehicleId]; if (!v || !ok(d.date) || !d.path) return;
      out.push({ date: String(d.date).slice(0, 10), vid: v.id, reg: v.reg, kind: 'doc', short: 'Done', label: (d.kind || 'Printout') + ' (PDF)', state: 'done', path: d.path });
    });
    /* an inspection still dated in the past on the lorry record, with a signed report on or after that date, has been done:
       the record just has not moved on yet. Show the report, not "overdue" */
    out = out.filter(function (x) {
      return !(x.state === 'overdue' && x.kind === 'pmi' && out.some(function (y) { return y.kind === 'sheet' && y.vid === x.vid && y.date >= x.date; }));
    });
    var rank = { overdue: 0, booked: 1, due: 2, done: 3 };
    return out.sort(function (a, b) { return a.date < b.date ? -1 : a.date > b.date ? 1 : (rank[a.state] - rank[b.state]) || String(a.reg).localeCompare(String(b.reg)); });
  }

  function row(x, fleet) {
    var tap = x.kind === 'sheet' ? ' data-pcs="' + esc(x.jobId) + '" data-pckey="' + esc(x.key) + '"' : x.kind === 'doc' ? ' data-pcdoc="' + esc(x.path) + '"' : fleet ? ' data-pcveh="' + esc(x.vid) + '"' : '';
    var tag = x.state === 'overdue' ? '<span class="pill bad">overdue</span>' : x.state === 'booked' ? '<span class="pill ok">booked</span>' : x.state === 'done' ? '<span class="pill ok">done</span>' : '';
    return '<' + (tap ? 'button type="button"' : 'div') + ' class="pcrow pc-' + x.state + '"' + tap + '><span class="pcd">' + esc(nice(x.date)) + '</span>' +
      '<div class="m">' + (fleet ? '<span class="reg">' + esc(x.reg) + '</span> ' : '') + '<b>' + esc(x.label) + '</b>' + (x.kind === 'sheet' || x.kind === 'doc' ? '<div class="muted sm">Tap to open the report</div>' : '') + '</div>' + tag +
      (tap ? '<span class="go" aria-hidden="true">›</span></button>' : '</div>');
  }

  /* st: { month: 'YYYY-MM', view: 'month' | 'list', day: '' }; o: { today, fleet, vehicles, sheets, docs, jobs } */
  function html(st, o) {
    var T = o.today, all = items(o), fleet = !!o.fleet;
    var m = st.month || T.slice(0, 7), lo = addMonths(T.slice(0, 7), -12), hi = addMonths(T.slice(0, 7), 12);
    if (m < lo) m = lo; if (m > hi) m = hi; st.month = m;
    var head = '<div class="pc-h"><div class="pc-v" role="tablist">' + [['month', 'Month'], ['list', 'List']].map(function (v) {
      return '<button type="button" data-pcv="' + v[0] + '"' + (st.view === v[0] ? ' class="on" aria-selected="true"' : '') + '>' + v[1] + '</button>'; }).join('') + '</div>' +
      '<div class="pc-key"><span class="k pmi">Inspection due</span><span class="k overdue">Overdue</span><span class="k booked">Booked in</span><span class="k done">Done</span></div></div>';
    /* anything overdue is said at the top, whatever month is showing */
    var late = all.filter(function (x) { return x.state === 'overdue'; });
    if (late.length) head += '<div class="pc-late" role="alert"><b>' + (late.length === 1 ? 'Overdue: ' : late.length + ' overdue: ') + '</b>' + late.slice(0, 4).map(function (x) {
      return esc((fleet ? x.reg + ' ' : '') + x.short + ' was due ' + nice(x.date)); }).join('; ') + (late.length > 4 ? '; and ' + (late.length - 4) + ' more in the list' : '') +
      '. Ring the workshop to book it in.</div>';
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
      var marks = L.slice(0, 3).map(function (x) { return '<span class="pc-m pc-' + (x.state === 'due' ? (x.kind === 'pmi' ? 'pmi' : 'oth') : x.state) + '">' + esc(fleet ? x.reg : x.short) + '</span>'; }).join('') +
        (L.length > 3 ? '<span class="pc-more">+' + (L.length - 3) + '</span>' : '');
      cells += '<button type="button" class="pc-c' + (ds === T ? ' pc-today' : '') + (ds === st.day ? ' pc-sel' : '') + (L.length ? ' pc-has' : '') + '" data-pcd="' + ds + '"' +
        ' aria-label="' + esc(nice(ds) + (L.length ? ', ' + L.length + ' on this day' : '')) + '"><span class="pc-n">' + d + '</span>' + marks + '</button>';
    }
    var pick = st.day && st.day.slice(0, 7) === m ? st.day : '', show = pick ? (by[pick] || []) : inM;
    return '<div class="pcview">' + head +
      '<div class="pc-nav"><button type="button" class="btn alt sm" data-pcm="-1"' + (m <= lo ? ' disabled' : '') + ' aria-label="Month before">‹</button><b>' + esc(monthName(m)) + '</b>' +
      '<button type="button" class="btn alt sm" data-pcm="1"' + (m >= hi ? ' disabled' : '') + ' aria-label="Month after">›</button>' +
      (m !== T.slice(0, 7) ? '<button type="button" class="lnk" data-pcm="0">This month</button>' : '') + '</div>' +
      '<div class="pc-g">' + DOW.map(function (w) { return '<div class="pc-w">' + w + '</div>'; }).join('') + cells + '</div>' +
      '<h3 class="pc-t">' + (pick ? esc(nice(pick)) : 'In ' + esc(monthName(m))) + '</h3>' +
      (show.length ? show.map(function (x) { return row(x, fleet); }).join('') : '<div class="muted pc-none">' + (pick ? 'Nothing on this day.' : 'Nothing due this month.') + '</div>') + '</div>';
  }

  /* cb: { redraw(), sheet(jobId, key), doc(path, button), veh(vid) } */
  function wire(box, st, cb) {
    if (!box) return;
    box.querySelectorAll('[data-pcv]').forEach(function (b) { b.onclick = function () { st.view = b.dataset.pcv; st.day = ''; cb.redraw(); }; });
    box.querySelectorAll('[data-pcm]').forEach(function (b) { b.onclick = function () { var n = +b.dataset.pcm; st.month = n ? addMonths(st.month, n) : ''; st.day = ''; cb.redraw(); }; });
    box.querySelectorAll('[data-pcd]').forEach(function (b) { b.onclick = function () { st.day = st.day === b.dataset.pcd ? '' : b.dataset.pcd; cb.redraw(); }; });
    box.querySelectorAll('[data-pcs]').forEach(function (b) { b.onclick = function () { if (cb.sheet) cb.sheet(b.dataset.pcs, +b.dataset.pckey || 0); }; });
    box.querySelectorAll('[data-pcdoc]').forEach(function (b) { b.onclick = function () { if (cb.doc) cb.doc(b.dataset.pcdoc, b); }; });
    box.querySelectorAll('[data-pcveh]').forEach(function (b) { b.onclick = function () { if (cb.veh) cb.veh(b.dataset.pcveh); }; });
  }

  root.PortalCal = { items: items, html: html, wire: wire };
})(window);
