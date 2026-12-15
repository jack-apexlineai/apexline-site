/* Monthly report (15 Dec, Jack: "the system reporting function", like the monthly PPC report: what the system did this month,
   attached to the monthly invoice so the customer sees what they pay for). Money, View "Monthly report", the owner or See money
   only. Pick a month: every figure is worked out from this system's own records on this device, nothing typed in. Download
   PDF prints it on its own page (Save as PDF). From the 1st to the 7th it opens on the month just gone and Home says it is
   ready, so it is there on the day the invoice goes.
   Reusable: the top half (WS.MonthReport) knows nothing about workshops. It takes a figures function for a month and draws
   a title, one big figure, tiles, a "worth a check" box and notes. The bottom half is this workshop's figures. A yard (jobs
   and tonnes) or an order system (orders and revenue through it) keeps the top half and writes its own figures.
   Real numbers only: an estimate is shown with its method, or not at all. Loaded before office3.js (which boots the app). */
(function () {
  var $ = WS.$, esc = WS.esc, O = WS.O;

  /* ============================ the reusable part ============================ */
  var R = WS.MonthReport = WS.MonthReport || {};
  R.title = R.title || 'Your system: monthly report';
  R.by = R.by || 'Prepared by ApexLine';
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  var MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  /* a month as YYYY-MM: its first and last day, and today's date when it is the month we are in (so far) */
  R.month = function (ym) {
    var y = +ym.slice(0, 4), mo = +ym.slice(5, 7), last = new Date(y, mo, 0).getDate(), T = WS.day(0);
    var from = ym + '-01', end = ym + '-' + pad(last), cur = T.slice(0, 7) === ym;
    return { ym: ym, from: from, to: cur ? T : end, end: end, partial: cur, label: MONTHS[mo - 1] + ' ' + y,
      range: cur ? '1 to ' + (+T.slice(8, 10)) + ' ' + MONTHS[mo - 1] + ' ' + y + ', so far' : '1 to ' + last + ' ' + MONTHS[mo - 1] + ' ' + y };
  };
  R.ymAdd = function (ym, n) { var y = +ym.slice(0, 4), m = +ym.slice(5, 7) - 1 + n; y += Math.floor(m / 12); m = ((m % 12) + 12) % 12; return y + '-' + pad(m + 1); };
  /* the month it opens on: the month just gone from the 1st to the 7th (the invoice goes then), else this month */
  R.defaultYm = function () { var T = WS.day(0); return +T.slice(8, 10) <= 7 ? R.ymAdd(T.slice(0, 7), -1) : T.slice(0, 7); };
  R.inMonth = function (d, m) { var x = String(d || '').slice(0, 10); return x >= m.from && x <= m.to; };
  R.n = function (v, dp) { return (+v || 0).toLocaleString('en-GB', { minimumFractionDigits: dp || 0, maximumFractionDigits: dp || 0 }); };
  R.html = function (ym) {
    var m = R.month(ym), f = R.figures(m), st = (WS.state && WS.state.settings) || {};
    var tile = function (t) { return '<div class="mr-tile"><div class="mr-n">' + esc(t.n) + '</div><div class="mr-l">' + esc(t.l) + '</div>' + (t.d ? '<div class="mr-d">' + esc(t.d) + '</div>' : '') + '</div>'; };
    return '<div class="mr" id="mrReport">' +
      '<div class="mr-top">' + (st.logo && WS.logoHtml ? '<span class="mr-logo">' + WS.logoHtml('') + '</span>' : '') +
        '<div><div class="mr-h">' + esc(R.title) + '</div><div class="mr-sub">' + esc(m.range) + '</div></div>' +
        '<div class="mr-by">' + esc(st.name || '') + '<br>' + esc(R.by) + '<br>Worked out ' + esc(WS.whenUK ? WS.whenUK(WS.nowStamp()) : WS.nowStamp()) + '</div></div>' +
      (f.hero ? '<div class="mr-hero"><div class="mr-big">' + esc(f.hero.n) + '</div><div class="mr-ht"><b>' + esc(f.hero.l) + '</b>' + (f.hero.d ? '<br>' + esc(f.hero.d) : '') + '</div></div>' : '') +
      '<div class="mr-sec">' + esc(f.heading || 'What went through the system') + '</div>' +
      '<div class="mr-grid">' + (f.tiles || []).map(tile).join('') + '</div>' +
      (f.checks && f.checks.length ? '<div class="mr-check"><b>Worth a check:</b> ' + f.checks.map(esc).join(' ') + '</div>' : '') +
      (f.notes || []).map(function (x) { return '<div class="mr-sec">' + esc(x[0]) + '</div><div class="mr-note">' + esc(x[1]) + '</div>'; }).join('') +
      '<div class="mr-foot">Every figure is worked out from this system\'s own records. Nothing is estimated unless it says how.</div></div>';
  };
  R.css = '.mr{background:#fff;color:#111827;border-radius:14px;padding:18px 20px;max-width:900px}' +
    '.mr-top{display:flex;align-items:center;gap:14px;border-bottom:3px solid #111827;padding-bottom:10px}.mr-logo img{height:56px;width:auto}' +
    '.mr-h{font-size:22px;font-weight:800}.mr-sub{font-size:13px;color:#4b5563;margin-top:2px}.mr-by{margin-left:auto;text-align:right;font-size:11px;color:#6b7280;line-height:1.45}' +
    '.mr-hero{margin-top:12px;background:#111827;color:#fff;border-radius:12px;padding:12px 16px;display:flex;gap:16px;align-items:center;flex-wrap:wrap}' +
    '.mr-big{font-size:32px;font-weight:800;color:#ff5a4f;white-space:nowrap}.mr-ht{font-size:13.5px;line-height:1.4}' +
    '.mr-sec{font-size:12px;text-transform:uppercase;letter-spacing:.6px;color:#c62828;font-weight:800;margin:14px 0 6px}' +
    '.mr-grid{display:grid;grid-template-columns:repeat(3,1fr);gap:8px}@media (max-width:700px){.mr-grid{grid-template-columns:1fr 1fr}}' +
    '.mr-tile{border:1.5px solid #e5e7eb;border-radius:10px;padding:9px 11px}.mr-n{font-size:24px;font-weight:800;line-height:1.1}' +
    '.mr-l{font-size:12px;font-weight:800;margin-top:2px}.mr-d{font-size:10.5px;color:#4b5563;margin-top:3px;line-height:1.35}' +
    '.mr-check{margin-top:10px;border:2px solid #c62828;background:#fdecec;border-radius:10px;padding:9px 12px;font-size:12px;line-height:1.45}' +
    '.mr-note{font-size:12px;line-height:1.5;color:#374151}.mr-foot{margin-top:14px;border-top:1px solid #e5e7eb;padding-top:6px;font-size:10.5px;color:#6b7280}' +
    '@media print{.mr{padding:0;border-radius:0}.mr-grid{grid-template-columns:repeat(3,1fr)}}';
  var cssOn = false;
  function css() { if (cssOn) return; cssOn = true; var s = document.createElement('style'); s.textContent = R.css; document.head.appendChild(s); }
  R.canSee = function () {
    var u = WS.me && WS.me();
    if (WS.unbilledCanSee) return WS.unbilledCanSee();
    return !!(u && (u.owner || (u.perms || {}).money));
  };
  var cur = null;
  R.screen = function () {
    css();
    if (!R.canSee()) return '<div class="card">Only the owner or someone with See money sees the monthly report.</div>';
    cur = cur || R.defaultYm();
    var first = R.firstYm ? R.firstYm() : R.ymAdd(WS.day(0).slice(0, 7), -11), opts = [], ym = WS.day(0).slice(0, 7);
    for (var k = 0; k < 24 && ym >= first; k++) { opts.push(ym); ym = R.ymAdd(ym, -1); }
    if (opts.indexOf(cur) < 0) opts.push(cur);
    return '<div class="card tight" style="display:flex;gap:10px;flex-wrap:wrap;align-items:center;margin-bottom:12px">' +
      '<label class="f" style="margin:0"><span class="lb">Month</span><select class="in" id="mrMonth" style="font-size:16px;font-weight:700;min-width:200px">' +
        opts.map(function (x) { return '<option value="' + x + '"' + (x === cur ? ' selected' : '') + '>' + esc(R.month(x).label + (R.month(x).partial ? ' (so far)' : '')) + '</option>'; }).join('') + '</select></label>' +
      '<button class="btn" id="mrPdf" style="font-size:16px;font-weight:800;min-height:46px;margin-left:auto">Download PDF</button></div>' +
      R.html(cur);
  };
  R.wire = function () {
    if ($('mrMonth')) $('mrMonth').onchange = function () { cur = this.value; O.render(); };
    if ($('mrPdf')) $('mrPdf').onclick = function () { R.pdf(cur); };
  };
  R.open = function (ym) { cur = ym || R.defaultYm(); };
  /* the report on its own page: the browser's Save as PDF (the same as invoices and sheets) */
  R.pdf = function (ym) {
    css();
    O.modal('Monthly report ' + R.month(ym).label, R.html(ym), null, null, 'wide', '<button class="btn" id="mrPrint">Download PDF</button>');
    if ($('mrPrint')) $('mrPrint').onclick = function () { O.printModal(); };
    O.printModal();
  };
  /* Home, the 1st to the 7th: last month's report is ready (the owner and See money) */
  R.homePrompt = function () {
    var T = WS.day(0);
    if (+T.slice(8, 10) > 7 || !R.canSee() || !R.figures) return '';
    var m = R.month(R.ymAdd(T.slice(0, 7), -1));
    return '<div class="card" id="mrHome" style="display:flex;gap:12px;align-items:center;flex-wrap:wrap"><div style="font-size:17px;font-weight:800">' + esc(m.label) + ' monthly report is ready.</div>' +
      '<button class="btn" id="mrHomeGo" style="margin-left:auto">Open it</button></div>';
  };

  /* ============================ this workshop's figures ============================ */
  function r1(n) { return Math.round((+n || 0) * 10) / 10; }
  function r2(n) { return Math.round((+n || 0) * 100) / 100; }
  function hrs(a, b) { var x = (WS.parse(b).getTime() - WS.parse(a).getTime()) / 3600000; return x > 0 && x < 30 ? x : 0; }   // a day or a clock over 30 hours is a mistake, not counted
  function pl(n, one, many) { return R.n(n) + ' ' + (+n === 1 ? one : (many || one + 's')); }
  function gone(i) { return /^(DELETED|VOIDED)$/i.test(String(i && i.xeroStatus || '')); }
  function list(o) { return Object.keys(o).sort(function (a, b) { return o[b] - o[a]; }).map(function (k) { return o[k] + ' ' + k; }).join(', '); }
  R.firstYm = function () {
    var f = (WS.state.settings || {}).liveFrom || '';
    (WS.state.invoices || []).forEach(function (i) { if (i.date && (!f || i.date < f)) f = i.date; });
    return f ? f.slice(0, 7) : R.ymAdd(WS.day(0).slice(0, 7), -11);
  };
  R.figures = function (m) {
    var S = WS.state, jobs = S.jobs || [], fitters = (S.settings || {}).fitters || [], within = function (d) { return R.inMonth(d, m); };
    // jobs booked in the system (jobs brought across from the old system are counted on their own)
    var bySrc = {}, booked = 0, carried = 0, portal = 0;
    jobs.forEach(function (j) {
      if (!j || !within(j.createdAt)) return;
      if (/truckfile/i.test(j.source || '')) { carried++; return; }
      booked++; var s = j.source === 'Customer portal' ? 'by customers on the portal' : j.source === 'iPad' ? 'from the iPads' : j.source === 'Vehicle calendar' ? 'on the vehicle calendar' : j.source === 'Breakdown' ? 'as breakdowns' : 'by the office';
      bySrc[s] = (bySrc[s] || 0) + 1; if (j.source === 'Customer portal') portal++;
    });
    // job time clocked
    var jh = 0, ce = 0, cj = {}, cf = {};
    jobs.forEach(function (j) {
      (j && j.clockOns || []).forEach(function (c) {
        if (!c || !c.end || !within(c.start)) return;
        var h = hrs(c.start, c.end); if (!h) return;
        jh += h; ce++; cj[j.id] = 1; if (c.fitterId) cf[c.fitterId] = 1;
      });
    });
    // the technicians' day clocks and clinic time
    var dh = 0, dd = 0, ch = 0;
    fitters.forEach(function (f) {
      (f.dayLog || []).forEach(function (e) {
        if (!e || !within(e.date)) return;
        if (e.on && e.off) { var h = hrs(e.on, e.off); if (h) { dh += h; dd++; } }
        (e.st || []).forEach(function (p) { if (p && p.k === 'clinic' && p.end) ch += hrs(p.start, p.end); });
      });
    });
    // inspection sheets signed off
    var sheets = 0, forms = {}, items = 0, dCount = 0, aCount = 0, qc = 0, wu = 0;
    jobs.forEach(function (j) {
      if (!j) return;
      var i = j.inspection;
      if (i && i.lockedAt && within(i.lockedAt)) {
        sheets++; var fn = i.formName || ({ pmi: 'Safety inspection', mot: 'MOT' }[i.kind] || 'Sheet'); forms[fn] = (forms[fn] || 0) + 1;
        (i.sections || []).forEach(function (s) { (s.items || []).forEach(function (it) { items++; if (it.state === 'D') dCount++; if (it.state === 'A') aCount++; }); });
      }
      if (j.qc && j.qc.at && within(j.qc.at)) qc++;
      (j.work || []).forEach(function (w) { if (w && within(w.at)) wu++; });
    });
    // invoices
    var inv = (S.invoices || []).filter(function (i) { return i && within(i.date); });
    var live = inv.filter(function (i) { return !gone(i) && !i.void && !i.cancelled; }), out = inv.filter(gone);
    var net = r2(live.reduce(function (s, i) { return s + (+i.net || 0); }, 0)), gross = r2(live.reduce(function (s, i) { return s + (+i.total || 0); }, 0));
    var clinic = live.filter(function (i) { var j = WS.job(i.jobId); return j && j.clinic; }), clinicNet = r2(clinic.reduce(function (s, i) { return s + (+i.net || 0); }, 0));
    var goneNet = r2(out.reduce(function (s, i) { return s + (+i.net || 0); }, 0));
    // extra work sent for the customer's OK
    var ap = (S.approvals || []).filter(function (a) { return a && within(a.raisedAt); }), apOk = ap.filter(function (a) { return a.status === 'Approved'; });
    var apNet = r2(apOk.reduce(function (s, a) { try { return s + WS.approvalTotals(a).net; } catch (e) { return s; } }, 0));
    // what is on Money not invoiced today
    var ub = null; try { ub = WS.unbilledTotal ? WS.unbilledTotal() : null; } catch (e) { ub = null; }
    var money = function (v) { return WS.money(v); };
    var tiles = [
      { n: R.n(booked), l: 'Jobs booked in', d: (list(bySrc) || 'None yet') + '.' + (carried ? ' Plus ' + pl(carried, 'open booking') + ' carried across from the old system.' : '') },
      { n: R.n(r1(jh), 1) + ' h', l: 'Job time clocked live', d: pl(Object.keys(cj).length, 'job') + ', ' + pl(ce, 'clock on') + ' by ' + pl(Object.keys(cf).length, 'technician') + ', against a job card.' },
      { n: R.n(r1(dh), 1) + ' h', l: 'Technician day clocks', d: pl(dd, 'technician day') + ' on the iPads' + (ch ? ', including ' + R.n(r1(ch), 1) + ' hours of clinic time at customer sites' : '') + '.' },
      { n: R.n(sheets), l: 'Inspection sheets signed off', d: sheets ? list(forms) + '. Signed and locked on the iPad.' : 'None this month.' },
      { n: R.n(items), l: 'Checks recorded', d: 'Every item on those sheets, with ' + dCount + ' defect' + (dCount === 1 ? '' : 's') + ' and ' + aCount + ' advisor' + (aCount === 1 ? 'y' : 'ies') + ' written up for the customer.' },
      { n: R.n(qc), l: 'Jobs passed QC', d: 'Checked by the office before billing. ' + wu + ' write up' + (wu === 1 ? '' : 's') + ' made by technicians on the iPads.' },
      { n: money(net), l: 'Invoiced through the system', d: pl(live.length, 'invoice') + ', ' + money(gross) + ' with VAT' + (clinic.length ? ', including ' + clinic.length + ' clinic invoice' + (clinic.length === 1 ? '' : 's') + ' (' + money(clinicNet) + ')' : '') + '.' },
      { n: R.n(ap.length), l: 'Extra work sent for OK', d: ap.length ? apOk.length + ' approved by the customer, ' + money(apNet) + ' net added to the work.' : 'None this month.' },
      { n: R.n(portal), l: 'Customer portal bookings', d: 'Jobs booked by customers themselves on the portal.' }
    ];
    var checks = [];
    if (out.length) checks.push(pl(out.length, 'invoice') + ' raised in the system, ' + money(goneNet) + ' net, ' + (out.length === 1 ? 'shows' : 'show') + ' as deleted or voided in Xero. If not raised again by hand, that is money still to bill.');
    if (ub && ub.total >= 0.5) checks.push('Money not invoiced shows ' + money(ub.total) + ' today (' + ub.n + ' item' + (ub.n === 1 ? '' : 's') + ', ' + R.n(r1(ub.hours), 1) + ' hours): done but not on an invoice yet.');
    return {
      hero: net > 0 || booked > 0 ? { n: money(net), l: 'Invoiced through the system, ' + m.range + '.', d: pl(live.length, 'invoice') + ' from ' + R.n(r1(jh), 1) + ' hours of clocked job time, ' + pl(sheets, 'inspection sheet') + ' and ' + pl(qc, 'job') + ' through QC.' } : null,
      heading: 'What went through the system, ' + m.range,
      tiles: tiles,
      checks: checks,
      notes: [['Time saved', 'Measured with you, not guessed: a timed before and after on booking in, inspection sheets and raising invoices. Shown here once it is measured.']]
    };
  };

  /* ============================ on the screens ============================ */
  var S = O.SCREENS, W = O.WIRE;
  if (S && S.home) {
    var home0 = S.home;
    S.home = function () { var h = home0.apply(this, arguments), p = ''; try { p = R.homePrompt(); } catch (e) { p = ''; } return p + h; };
  }
  if (W && W.home) {
    var wh0 = W.home;
    W.home = function () {
      var r = wh0.apply(this, arguments);
      if ($('mrHomeGo')) $('mrHomeGo').onclick = function () { R.open(R.ymAdd(WS.day(0).slice(0, 7), -1)); if (O.setMoneyView) O.setMoneyView('report'); O.go('money'); };
      return r;
    };
  }
})();
