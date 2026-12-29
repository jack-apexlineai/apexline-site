/* The customer portal's overview (29 Dec 2026, the workshop asked: "an overview here so we can see what's in the workshop, what's
   booked in the workshop, what's overdue, safety inspection or any other service, and jobs completed"). Four counts at the top
   of the lorries page, each opening its own list:
   - In the workshop: their open jobs that have started (in the bay, being worked on, waiting on parts, waiting on their OK,
     final checks).
   - Booked in: their open jobs not started yet (booked, or asked for and waiting to be confirmed).
   - Overdue: every date before today from the portal calendar's own list (PortalCal.items), the same as the calendar's Overdue
     line: the next safety inspection (PMI) and the ones after it at the lorry's interval, MOT, brake test, tacho and LOLER, a
     lorry off the road shows none, a date the office marked not doing is left off, nothing before the office's Start from day.
     Booked ones still count and say when they are booked in for.
   - Jobs done: their jobs marked done, newest first, as far back as the portal keeps jobs (four months).
   Only ever the firm's own lorries and jobs: it reads nothing but what the page was given for that firm.
   Shared by the live portal and the workshop demo. No customer names in here. */
(function (root) {
  var STARTED = ['in_bay', 'in_progress', 'waiting_parts', 'waiting_auth', 'qc'];
  var BOOK_TYPE = { pmi: 'PMI', annualTest: 'MOT prep', brakeTest: 'PMI', tacho: 'Repair', loler: 'Repair' };
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function arr(x) { return Array.isArray(x) ? x : []; }
  function ok(d) { return /^\d{4}-\d{2}-\d{2}/.test(String(d || '')); }
  function parse(s) { var p = String(s).slice(0, 10).split('-'); return new Date(+p[0], +p[1] - 1, +p[2]); }
  function nice(s) { return ok(s) ? parse(s).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' }) : ''; }
  function daysLate(T, d) { return Math.round((parse(T) - parse(d)) / 864e5); }

  /* o: { today, vehicles, jobs, compFrom, statusOf(job) -> [label, cls], typeOf(job) } */
  function lists(o) {
    var T = o.today, vs = arr(o.vehicles), ids = {};
    vs.forEach(function (v) { ids[v.id] = v; });
    var jobs = arr(o.jobs).filter(function (j) { return ids[j.vehicleId]; });   // only their own lorries' jobs
    var byDate = function (a, b) { return String(a.date || '').localeCompare(String(b.date || '')); };
    var shop = jobs.filter(function (j) { return STARTED.indexOf(j.status) >= 0; }).sort(byDate);
    var booked = jobs.filter(function (j) { return j.status === 'booked'; }).sort(byDate);
    var done = jobs.filter(function (j) { return j.status === 'done'; }).sort(function (a, b) { return byDate(b, a); });
    var late = root.PortalCal ? root.PortalCal.items({ today: T, compFrom: o.compFrom, vehicles: vs, jobs: jobs, sheets: [], docs: [], history: [] })
      .filter(function (x) { return x.state === 'overdue'; }) : [];
    return { shop: shop, booked: booked, late: late, done: done, ids: ids };
  }
  var TILES = [['shop', 'In the workshop', 'now'], ['booked', 'Booked in', 'not started yet'], ['late', 'Overdue', 'inspections and dates'], ['done', 'Jobs done', 'last four months']];
  function jobRow(j, v, o) {
    var s = o.statusOf ? o.statusOf(j) : [j.status, ''];
    return '<div class="prow" data-ovj="' + esc(j.id) + '"><span class="reg">' + esc(v.reg || v.fleetNo || '') + '</span><div class="m"><b>' + esc(o.typeOf ? o.typeOf(j) : j.type) + '</b><div>' +
      esc(nice(j.date)) + (j.no ? ' · ' + esc(j.no) : '') + (j.dropOff ? ', drop off ' + esc(j.dropOff) : '') + '</div></div><span class="pill ' + esc(s[1]) + '">' + esc(s[0]) + '</span></div>';
  }
  function lateRow(x, T) {
    var n = daysLate(T, x.date), bk = BOOK_TYPE[x.kind] && !x.job;
    return '<div class="prow" data-ovl="' + esc(x.vid + ':' + x.key + ':' + x.date) + '"><span class="reg">' + esc(x.reg || '') + '</span><div class="m"><b>' + esc(x.label) + '</b><div>Was due ' + esc(nice(x.date)) +
      ', ' + n + (n === 1 ? ' day' : ' days') + ' overdue' + (x.job ? (ok(x.job.date) ? '. Booked in for ' + esc(nice(x.job.date)) : '. Booked in') : '') + '</div></div>' +
      (bk ? '<button type="button" class="btn sm" data-ovbook="' + esc(x.vid + ':' + BOOK_TYPE[x.kind]) + '">Book it in</button>' : x.job ? '<span class="pill ok">Booked</span>' : '<span class="pill bad">Overdue</span>') + '</div>';
  }
  /* st: { pick } the tile showing */
  function html(st, o) {
    st = st || {};   // never break the page over a missing state
    var L = lists(o), T = o.today, pick = st.pick || 'shop';
    var n = { shop: L.shop.length, booked: L.booked.length, late: L.late.length, done: L.done.length };
    var tiles = '<div class="pov" role="tablist" aria-label="Overview">' + TILES.map(function (t) {
      var cls = t[0] === 'late' && n.late ? ' bad' : '';
      return '<button type="button" role="tab" class="pov-t' + cls + (pick === t[0] ? ' on' : '') + '" data-ov="' + t[0] + '" aria-selected="' + (pick === t[0]) + '">' +
        '<span class="pov-n">' + n[t[0]] + '</span><span class="pov-l">' + esc(t[1]) + '</span><span class="pov-s">' + esc(t[2]) + '</span></button>';
    }).join('') + '</div>';
    var title = { shop: 'In the workshop now', booked: 'Booked in', late: 'Overdue', done: 'Jobs done' }[pick];
    var none = { shop: 'Nothing of yours is in the workshop.', booked: 'Nothing booked in that has not started.', late: 'Nothing overdue. Everything on file is in date.', done: 'No jobs finished in the last four months.' }[pick];
    var rows = pick === 'late' ? L.late.map(function (x) { return lateRow(x, T); }) : (L[pick] || []).map(function (j) { return jobRow(j, L.ids[j.vehicleId] || {}, o); });
    return '<div class="card" id="pOverview"><div class="ch"><h2>Overview</h2></div>' + tiles +
      '<div class="pov-list" id="povList" data-ovpick="' + pick + '"><h3 class="pov-h">' + esc(title) + '</h3>' + (rows.length ? rows.join('') : '<div class="muted">' + esc(none) + '</div>') + '</div></div>';
  }
  /* h: { redraw(), book([{ vid, type }]) } */
  function wire(box, st, h) {
    if (!box || !st) return;
    box.querySelectorAll('[data-ov]').forEach(function (b) { b.onclick = function () { st.pick = b.dataset.ov; h.redraw(); }; });
    box.querySelectorAll('[data-ovbook]').forEach(function (b) {
      b.onclick = function () { var p = b.dataset.ovbook.split(':'); if (h.book) h.book([{ vid: p[0], type: p.slice(1).join(':') }]); };
    });
  }
  if (!document.getElementById('povCss')) {
    var c = document.createElement('style'); c.id = 'povCss';
    c.textContent = '.pov{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:10px;margin-bottom:14px}' +
      '.pov-t{display:flex;flex-direction:column;align-items:flex-start;gap:2px;text-align:left;border:1.5px solid var(--line,#e2e5ea);background:var(--card,#fff);color:var(--ink,#111);border-radius:12px;padding:12px 14px;cursor:pointer;font:inherit;min-width:0}' +
      '.pov-t:hover{border-color:var(--brand,#B3262B)}.pov-t.on{border-color:var(--brand,#B3262B);box-shadow:inset 0 0 0 1px var(--brand,#B3262B)}' +
      '.pov-t:focus-visible{outline:2px solid var(--brand,#B3262B);outline-offset:2px}' +
      '.pov-n{font-size:30px;font-weight:800;line-height:1.05}.pov-t.bad .pov-n{color:#C0262D}.pov-l{font-weight:700;font-size:14.5px}.pov-s{font-size:12px;color:var(--muted,#6b7280)}' +
      '.pov-h{font-size:15px;margin:0 0 8px}.pov-list .prow .btn{flex:0 0 auto}' +
      /* the rows, the same as the live portal's own (the demo has no portal.css) */
      '.pov-list .prow{display:flex;align-items:center;gap:10px;padding:10px 0;border-top:1px solid var(--line,#e2e5ea)}.pov-list .prow:first-of-type{border-top:0}' +
      '.pov-list .prow .m{min-width:0;flex:1}.pov-list .prow .m div{font-size:12.5px;color:var(--muted,#6b7280)}.pov-list .prow .pill{white-space:normal;text-align:center;max-width:44%;flex:0 1 auto}' +
      '.pov-list .reg{font-weight:800;background:#F5C518;color:#111;border-radius:5px;padding:2px 7px;font-size:14px;letter-spacing:.3px;white-space:nowrap}' +
      '@media(max-width:640px){.pov{grid-template-columns:repeat(2,minmax(0,1fr))}.pov-n{font-size:26px}}';
    document.head.appendChild(c);
  }
  root.PortalOverview = { lists: lists, html: html, wire: wire };
})(window);
