/* Money report (16 Dec, Jack: the monthly report split in two. This one is the office's, to run the business: "money put
   through the system; jobs done; parts invoiced; labour invoiced; extra work found and put through, by parts, labour and where
   it came from; uninvoiced money: how much, where it sits, which customer, how old, one tap to the job"). Money, View "Money
   report", the owner or See money only. Any period: this week, last week, this month, last month, or two dates. Download PDF.
   The other half, the System report (what the system did for the workshop, sent with ApexLine's invoice), is worked out on
   the server (functions/noble-monthly-report-ready) by the same rules, so the two never disagree.
   Every figure comes from the records: invoices raised in the period (a copy deleted or voided in Xero left out and named),
   their labour and parts as raised, and for extra work, each labour line on those invoices put to where it came from:
     found on an inspection sheet  the line is a defect from the job's sheet (an item marked as a defect)
     written up on the iPad        the line is a technician's write up on the job
     extra work the customer OKd   the write up was sent for the customer's approval and approved
   with the parts on those write ups. Not invoiced yet is what Money not invoiced shows today. Loaded before office3.js. */
(function () {
  var $ = WS.$, esc = WS.esc, O = WS.O;
  function r2(n) { return Math.round((+n || 0) * 100) / 100; }
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  var MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  var MR = WS.MoneyReport = {};

  /* ---------------- the period ---------------- */
  function dLong(d) { return (+d.slice(8, 10)) + ' ' + MONTHS[+d.slice(5, 7) - 1].slice(0, 3) + ' ' + d.slice(0, 4); }
  MR.period = function (kind, from, to) {
    var T = WS.day(0), p;
    if (kind === 'week' || kind === 'lastweek') {
      var dow = (WS.parse(T).getDay() + 6) % 7, mon = WS.isoAdd(T, -dow - (kind === 'lastweek' ? 7 : 0));
      p = { from: mon, to: kind === 'week' ? T : WS.isoAdd(mon, 6) };
    } else if (kind === 'month' || kind === 'lastmonth') {
      var y = +T.slice(0, 4), m = +T.slice(5, 7) - (kind === 'lastmonth' ? 1 : 0); if (m < 1) { m = 12; y--; }
      var last = new Date(y, m, 0).getDate(), f = y + '-' + pad(m) + '-01';
      p = { from: f, to: kind === 'month' ? T : y + '-' + pad(m) + '-' + pad(last) };
    } else {
      from = /^\d{4}-\d\d-\d\d$/.test(from || '') ? from : T; to = /^\d{4}-\d\d-\d\d$/.test(to || '') ? to : T;
      if (to < from) { var x = from; from = to; to = x; }
      p = { from: from, to: to };
    }
    p.kind = kind; p.label = dLong(p.from) + ' to ' + dLong(p.to) + (p.to === T && kind !== 'custom' ? ', so far' : '');
    return p;
  };

  /* ---------------- the figures (the same rules as the server's System report) ---------------- */
  var gone = function (i) { return /^(DELETED|VOIDED)$/i.test(String(i && i.xeroStatus || '')); };
  function lineAmt(q, u) { return WS.lineAmt ? WS.lineAmt(q, u) : r2((+q || 0) * (+u || 0)); }
  /* the defects on a job's sheets (an MOT's steps too): the item names */
  function sheetDefects(j) {
    var out = [];
    [j.inspection].concat((j.motSteps || []).map(function (s) { return s && s.inspection; })).forEach(function (i) {
      if (!i || typeof i !== 'object') return;
      (i.sections || []).forEach(function (s) { (s && s.items || []).forEach(function (it) { if (it && it.state === 'D' && it.name && out.indexOf(it.name) < 0) out.push(it.name); }); });
    });
    return out;
  }
  function apOk(S, id) { var a = (S.approvals || []).filter(function (x) { return x && x.id === id; })[0]; return !!a && a.status === 'Approved'; }
  function key(s) { return String(s || '').trim().toLowerCase(); }
  /* extra work on one invoice: labour lines and parts put to where they came from */
  MR.extraOf = function (inv, j, S) {
    var out = { sheet: { n: 0, labour: 0, parts: 0 }, writeup: { n: 0, labour: 0, parts: 0 }, approval: { n: 0, labour: 0, parts: 0 } };
    if (!j || j.clinic) return out;
    var defs = sheetDefects(j), work = (j.work || []).filter(function (w) { return w && String(w.concern || '').trim(); });
    (inv.labourLines || []).forEach(function (l) {
      var desc = String(l && l.desc || ''), amt = l.amount != null ? +l.amount : lineAmt(l.hours, l.rate);
      if (!(amt > 0)) return;
      var w = work.filter(function (x) { return desc.indexOf(String(x.concern).trim()) === 0; })[0];
      var src = w ? (w.aprId && apOk(S, w.aprId) ? 'approval' : 'writeup') : defs.some(function (n) { return desc.indexOf(n) === 0; }) ? 'sheet' : '';
      if (!src) return;
      out[src].n++; out[src].labour = r2(out[src].labour + amt);
    });
    /* parts on a write up that are on the invoice (by part number, else by name), each counted once */
    var used = {};
    (j.work || []).forEach(function (w) {
      if (!w) return;
      var src = w.aprId && apOk(S, w.aprId) ? 'approval' : 'writeup';
      (w.parts || []).forEach(function (p) {
        var k1 = key(p.partNo), k2 = key(p.desc);
        (inv.parts || []).forEach(function (ip, ix) {
          if (used[ix] || !ip) return;
          if ((k1 && key(ip.partNo) === k1) || (k2 && key(ip.name) === k2)) { used[ix] = 1; out[src].parts = r2(out[src].parts + lineAmt(+ip.qty || 1, ip.sell != null && ip.sell !== '' ? +ip.sell : +ip.cost || 0)); }
        });
      });
    });
    return out;
  };
  /* S: { jobs, invoices, approvals } as the app holds them; p: { from, to } */
  MR.figures = function (p, S) {
    var within = function (d) { var x = String(d || '').slice(0, 10); return x >= p.from && x <= p.to; };
    var byId = {}; (S.jobs || []).forEach(function (j) { if (j && j.id) byId[j.id] = j; });
    var inv = (S.invoices || []).filter(function (i) { return i && within(i.date); });
    var live = inv.filter(function (i) { return !gone(i) && !i.void && !i.cancelled; }), out = inv.filter(gone);
    var sum = function (k) { return r2(live.reduce(function (s, i) { return s + (+i[k] || 0); }, 0)); };
    var net = sum('net'), gross = sum('total'), labour = sum('labour'), parts = sum('partsNet'), hours = r2(live.reduce(function (s, i) { return s + (+i.hours || 0); }, 0));
    var jobs = {}; live.forEach(function (i) { if (i.jobId) jobs[i.jobId] = 1; });
    var qc = (S.jobs || []).filter(function (j) { return j && j.qc && within(j.qc.at); }).length;
    var ex = { sheet: { n: 0, labour: 0, parts: 0 }, writeup: { n: 0, labour: 0, parts: 0 }, approval: { n: 0, labour: 0, parts: 0 } };
    live.forEach(function (i) { var e = MR.extraOf(i, byId[i.jobId], S); Object.keys(ex).forEach(function (k) { ex[k].n += e[k].n; ex[k].labour = r2(ex[k].labour + e[k].labour); ex[k].parts = r2(ex[k].parts + e[k].parts); }); });
    var exTotal = r2(Object.keys(ex).reduce(function (s, k) { return s + ex[k].labour + ex[k].parts; }, 0)), exN = Object.keys(ex).reduce(function (s, k) { return s + ex[k].n; }, 0);
    return { invoices: live.length, net: net, gross: gross, labour: labour, parts: parts, other: r2(net - labour - parts), hours: hours, jobs: Object.keys(jobs).length, qc: qc,
      extra: ex, extraTotal: exTotal, extraN: exN, gone: out.length, goneNet: r2(out.reduce(function (s, i) { return s + (+i.net || 0); }, 0)) };
  };
  /* not invoiced yet, by customer, as Money not invoiced shows it today */
  MR.unbilled = function () {
    var items = []; try { items = WS.unbilledItems ? WS.unbilledItems() : []; } catch (e) { items = []; }
    var open = items.filter(function (x) { return !x.cleared && x.sec !== 'check' && x.value > 0; }), by = {};
    open.forEach(function (x) {
      var c = x.cust || 'No customer picked', g = by[c] = by[c] || { cust: c, value: 0, n: 0, oldest: '', rows: [] };
      g.value = r2(g.value + x.value); g.n++; if (x.date && (!g.oldest || x.date < g.oldest)) g.oldest = x.date; g.rows.push(x);
    });
    var list = Object.keys(by).map(function (k) { return by[k]; }).sort(function (a, b) { return b.value - a.value; });
    list.forEach(function (g) { g.rows.sort(function (a, b) { return b.value - a.value; }); });
    return { total: r2(open.reduce(function (s, x) { return s + x.value; }, 0)), n: open.length, customers: list };
  };

  /* ---------------- the page ---------------- */
  var SRC = [['sheet', 'Found on an inspection sheet'], ['writeup', 'Written up on the iPad by a technician'], ['approval', 'Extra work the customer OKd']];
  function ago(d) { if (!d) return ''; var n = WS.daysBetween(d, WS.day(0)); return n <= 0 ? 'today' : n === 1 ? '1 day' : n + ' days'; }
  function secName(s) { var x = (WS.UB_SECTIONS || []).filter(function (y) { return y[0] === s; })[0]; return x ? x[1] : s; }
  MR.html = function (p, live) {
    var f = MR.figures(p, { jobs: WS.state.jobs, invoices: WS.state.invoices, approvals: WS.state.approvals }), u = MR.unbilled(), st = WS.state.settings || {}, m = WS.money;
    var tile = function (n, l, d) { return '<div class="mr-tile"><div class="mr-n">' + esc(n) + '</div><div class="mr-l">' + esc(l) + '</div>' + (d ? '<div class="mr-d">' + esc(d) + '</div>' : '') + '</div>'; };
    var exRows = SRC.map(function (s) { var e = f.extra[s[0]]; return '<tr><td>' + esc(s[1]) + '</td><td class="num">' + e.n + '</td><td class="num">' + m(e.labour) + '</td><td class="num">' + m(e.parts) + '</td><td class="num b">' + m(r2(e.labour + e.parts)) + '</td></tr>'; }).join('');
    var ub = u.customers.map(function (g, gi) {
      return '<tr class="mo-cust"><td><b>' + esc(g.cust) + '</b><div class="muted sm">' + g.n + ' item' + (g.n === 1 ? '' : 's') + '</div></td><td class="num b">' + m(g.value) + '</td><td class="num">' + esc(ago(g.oldest)) + '</td><td></td></tr>' +
        g.rows.slice(0, live ? 50 : 6).map(function (x) {
          return '<tr class="mo-job"><td style="padding-left:18px">' + esc((x.jobNo || '') + (x.reg ? ' ' + x.reg : '') + (x.site ? ' ' + x.site : '')) + '<div class="muted sm">' + esc(secName(x.sec)) + '</div></td><td class="num">' + m(x.value) + '</td><td class="num">' + esc(ago(x.date)) + '</td><td class="num">' +
            (live && x.job ? '<button class="btn sm" data-mojob="' + esc(x.job) + '" style="font-weight:800">Open job</button>' : '') + '</td></tr>';
        }).join('');
    }).join('');
    return '<div class="mr" id="moReport">' +
      '<div class="mr-top">' + (st.logo && WS.logoHtml ? '<span class="mr-logo">' + WS.logoHtml('') + '</span>' : '') +
        '<div><div class="mr-h">Money report</div><div class="mr-sub">' + esc(p.label) + '</div></div>' +
        '<div class="mr-by">' + esc(st.name || '') + '<br>Worked out ' + esc(WS.whenUK ? WS.whenUK(WS.nowStamp()) : WS.nowStamp()) + '</div></div>' +
      '<div class="mr-hero"><div class="mr-big">' + esc(m(f.net)) + '</div><div class="mr-ht"><b>Money put through the system, ' + esc(p.label) + '.</b><br>' + f.invoices + ' invoice' + (f.invoices === 1 ? '' : 's') + ', ' + esc(m(f.gross)) + ' with VAT, for ' + f.jobs + ' job' + (f.jobs === 1 ? '' : 's') + '.</div></div>' +
      '<div class="mr-sec">Invoiced</div><div class="mr-grid">' +
        tile(m(f.labour), 'Labour invoiced', WS.hrs ? WS.hrs(f.hours) + ' on the invoices' : f.hours + ' hours') +
        tile(m(f.parts), 'Parts invoiced', 'At the price on the invoice.') +
        tile(m(f.other), 'Price list, fees and sundries', 'Fixed prices, MOT fees and sundries, less discounts.') +
        tile(String(f.jobs), 'Jobs invoiced', f.qc + ' job' + (f.qc === 1 ? '' : 's') + ' passed QC in the period.') + '</div>' +
      '<div class="mr-sec">Extra work found and put through: ' + esc(m(f.extraTotal)) + '</div>' +
      '<div class="tablewrap"><table class="tbl" id="moExtra"><thead><tr><th>Where it came from</th><th class="num">Lines</th><th class="num">Labour</th><th class="num">Parts</th><th class="num">Total</th></tr></thead><tbody>' + exRows + '</tbody></table></div>' +
      '<div class="muted sm" style="margin-top:4px">Each labour line on the period\'s invoices, put to where it came from; parts are the ones on those write ups. Work booked in by the customer is not counted as extra.</div>' +
      (f.gone ? '<div class="mr-check"><b>Worth a check:</b> ' + f.gone + ' invoice' + (f.gone === 1 ? '' : 's') + ' in the period, ' + esc(m(f.goneNet)) + ' net, ' + (f.gone === 1 ? 'shows' : 'show') + ' as deleted or voided in Xero and ' + (f.gone === 1 ? 'is' : 'are') + ' not counted above.</div>' : '') +
      '<div class="mr-sec">Not invoiced yet, today: ' + esc(m(u.total)) + '</div>' +
      (u.n ? '<div class="tablewrap"><table class="tbl" id="moUnbilled"><thead><tr><th>Customer and job</th><th class="num">To invoice</th><th class="num">Waiting</th><th></th></tr></thead><tbody>' + ub + '</tbody></table></div>'
        : '<div class="note">Nothing finished is waiting to be invoiced.</div>') +
      '<div class="mr-foot">Worked out from this system\'s own records. Not invoiced yet is what Money not invoiced shows today, whatever the period.</div></div>';
  };
  var CSS = '.mo-cust td{background:var(--chip,#f3f4f6);border-top:2px solid #e5e7eb}#moReport .tbl td,#moReport .tbl th{font-size:13.5px}';
  var cur = null;
  MR.screen = function () {
    if (WS.MonthReport && WS.MonthReport.css && !document.getElementById('mrCss')) { var s = document.createElement('style'); s.id = 'mrCss'; s.textContent = WS.MonthReport.css + CSS; document.head.appendChild(s); }
    if (!(WS.MonthReport ? WS.MonthReport.canSee() : true)) return '<div class="card">Only the owner or someone with See money sees the money report.</div>';
    cur = cur || MR.period('month');
    var b = function (k, t) { return '<button class="btn ' + (cur.kind === k ? '' : 'alt ') + 'sm" data-moper="' + k + '" style="font-weight:800">' + t + '</button>'; };
    return '<div class="card tight" style="display:flex;gap:8px;flex-wrap:wrap;align-items:flex-end;margin-bottom:12px">' +
      b('week', 'This week') + b('lastweek', 'Last week') + b('month', 'This month') + b('lastmonth', 'Last month') +
      '<label class="f" style="margin:0"><span class="lb">From</span><input class="in" type="date" id="moFrom" value="' + esc(cur.from) + '"></label>' +
      '<label class="f" style="margin:0"><span class="lb">To</span><input class="in" type="date" id="moTo" value="' + esc(cur.to) + '"></label>' +
      '<button class="btn" id="moPdf" style="font-size:16px;font-weight:800;min-height:46px;margin-left:auto">Download PDF</button></div>' + MR.html(cur, true);
  };
  MR.wire = function () {
    document.querySelectorAll('[data-moper]').forEach(function (x) { x.onclick = function () { cur = MR.period(x.dataset.moper); O.render(); }; });
    var ch = function () { cur = MR.period('custom', $('moFrom').value, $('moTo').value); O.render(); };
    if ($('moFrom')) $('moFrom').onchange = ch; if ($('moTo')) $('moTo').onchange = ch;
    if ($('moPdf')) $('moPdf').onclick = function () { MR.pdf(cur); };
    document.querySelectorAll('[data-mojob]').forEach(function (x) { x.onclick = function () { O.jobCard(x.dataset.mojob); }; });
  };
  MR.open = function (p) { cur = p; };
  MR.pdf = function (p) {
    O.modal('Money report ' + p.label, MR.html(p, false), null, null, 'wide', '<button class="btn" id="moPrint">Download PDF</button>');
    if ($('moPrint')) $('moPrint').onclick = function () { O.printModal(); };
    O.printModal();
  };
})();
