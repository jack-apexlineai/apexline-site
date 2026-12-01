/* Business: how the business is doing. For the owner and people with See money (fitters never see it).
   Four views:
     Profit and loss  revenue from our invoices (labour, parts, price list items), less the cost of the parts sold,
                      less fitter pay (the Fitter pay maths), = gross profit; less the monthly overheads typed in here,
                      = estimated net profit. Against the same point in the period before.
     Customers        who spends most in the period, jobs, average job, margin, last job, what they owe, the change.
     Cashflow         money in (invoices by the date paid) and out (fitter pay, bills paid, overheads) a week for 12 weeks,
                      what is owed by how late, and the next 4 weeks from due dates.
     Forecast         the next 4, 8 and 12 weeks: booked jobs, work due on the Compliance planner not booked yet, and the
                      last 8 weeks carried on, each shown apart with how sure it is.
   Every figure says where it comes from. Where the data behind one is missing it says what it needs, never a guess.
   Loaded after money.js, before office3.js (which boots the app). */
(function () {
  var $ = WS.$, esc = WS.esc, O = WS.O, S = O.SCREENS, W = O.WIRE;
  var head = O.head, empty = O.empty;

  function r2(n) { return Math.round((+n || 0) * 100) / 100; }
  function me() { return WS.me && WS.me(); }
  function owner() { return WS.isOwner ? WS.isOwner() : !!(me() && me().owner); }
  WS.canBusiness = function () { var u = me(); return !!(u && (u.owner || (u.perms && u.perms.money))); };
  function iso(d) { return WS.iso(d); }
  function add(d, n) { return WS.isoAdd(d, n); }
  function money(n) { return n == null ? '-' : WS.money(n); }
  /* the invoices to count: the system's own, plus every sales invoice read from Xero (xero_sales, when the Xero read is
     switched on; ones the system sent to Xero itself are never in it, so nothing counts twice). A Xero one is shaped like
     ours: lines on the labour account are labour, on the parts account parts, the rest grouped by price list section
     (from the item's Xero code) or by account code. Xero does not hold what parts cost, so it is worked back from the
     parts markup and marked as an estimate. Money in is each payment on its date. */
  function payOf(i) { return i.paid ? [{ date: String(i.paid).slice(0, 10), amount: +i.total || 0 }] : []; }
  function fromXero(x) {
    var xs = ((WS.state.settings || {}).xero) || {}, lab = String(xs.salesAccount || '200'), prt = String(xs.partsAccount || '310');
    var sec = {}; (WS.state.prices || []).forEach(function (pi) { if (pi.xeroCode) sec[String(pi.xeroCode)] = pi.section; });
    var labour = 0, parts = 0, groups = {};
    (x.lines || []).forEach(function (l) {
      var a = String(l.account || ''), n = +l.net || 0;
      if (a === prt) parts += n; else if (a === lab || !a) labour += n; else { var g = sec[a] || ('Xero account ' + a); groups[g] = (groups[g] || 0) + n; }
    });
    var mk = (WS.rateFor && x.operatorId ? WS.rateFor(x.operatorId).markup : null); if (mk == null) mk = +((WS.state.settings || {}).markup) || 0;
    var pays = (x.payments && x.payments.length) ? x.payments.map(function (q) { return { date: q.date, amount: +q.amount || 0 }; }) : (x.paid ? [{ date: x.paid, amount: +x.total || 0 }] : []);
    return { id: 'xs_' + x.id, no: x.no, operatorId: x.operatorId || '', contactName: x.contactName || '', jobId: '', date: x.date, due: x.due, paid: x.paid || '', net: +x.net || 0, total: +x.total || 0,
      labour: r2(labour), partsNet: r2(parts), discount: 0, hours: 0, parts: [], fixedNet: r2(Object.keys(groups).reduce(function (t, k) { return t + groups[k]; }, 0)),
      priceLines: Object.keys(groups).map(function (k) { return { name: k, price: r2(groups[k]), qty: 1 }; }),
      partsCostEst: parts ? r2(parts / (1 + mk / 100)) : 0, payments: pays, fromXero: true };
  }
  function invs() {
    var own = (WS.state.invoices || []).filter(function (i) { return i && !i.void && !i.cancelled; });
    var xs = WS.canBusiness() ? (WS.state.xero_sales || []).filter(function (x) { return x && x.id && (x.status === 'AUTHORISED' || x.status === 'PAID'); }).map(fromXero) : [];
    return own.concat(xs);
  }
  function opName(id) { if (String(id).indexOf('xero:') === 0) return String(id).slice(5) + ' (in Xero, not matched to a customer)'; var o = id && WS.operator(id); return o ? o.name : 'No customer'; }
  function custKey(i) { return i.operatorId || (i.fromXero && i.contactName ? 'xero:' + i.contactName : ''); }
  function pct(a, b) { return b ? Math.round(a / b * 1000) / 10 : null; }
  function change(now, was) { if (now == null || was == null) return null; if (!was) return now ? null : 0; return Math.round((now - was) / Math.abs(was) * 1000) / 10; }

  var B = O.biz = O.biz || { tab: 'pl', per: '', from: '', to: '' };
  // in the first week of a month this month has hardly started: open on last month
  if (!B.per) B.per = +WS.day(0).slice(8, 10) <= 7 ? 'lastmonth' : 'month';

  /* ---------------- periods ---------------- */
  var PERIODS = [['week', 'This week'], ['month', 'This month'], ['lastmonth', 'Last month'], ['quarter', 'This quarter'], ['year', 'This year'], ['custom', 'Pick dates']];
  WS.bizRange = function (kind, from, to) {
    var T = WS.day(0), d = WS.parse(T), y = d.getFullYear(), m = d.getMonth();
    if (kind === 'week') { var dow = (d.getDay() + 6) % 7; return { from: WS.day(-dow), to: WS.day(-dow + 6) }; }
    if (kind === 'quarter') { var q = Math.floor(m / 3) * 3; return { from: iso(new Date(y, q, 1)), to: iso(new Date(y, q + 3, 0)) }; }
    if (kind === 'year') return { from: iso(new Date(y, 0, 1)), to: iso(new Date(y, 11, 31)) };
    if (kind === 'lastmonth') return { from: iso(new Date(y, m - 1, 1)), to: iso(new Date(y, m, 0)) };
    if (kind === 'custom' && from && to) return from <= to ? { from: from, to: to } : { from: to, to: from };
    return { from: iso(new Date(y, m, 1)), to: iso(new Date(y, m + 1, 0)) };
  };
  /* the period before, cut to the same point when this one is still running (so a half month is not set against a whole one) */
  WS.bizPrev = function (kind, r) {
    var T = WS.day(0), f = WS.parse(r.from), pf, pt;
    if (kind === 'month' || kind === 'lastmonth' || kind === 'quarter' || kind === 'year') {
      var back = kind === 'month' || kind === 'lastmonth' ? 1 : kind === 'quarter' ? 3 : 12;
      pf = iso(new Date(f.getFullYear(), f.getMonth() - back, 1));
      pt = add(r.from, -1);
    } else { var len = WS.daysBetween(r.from, r.to) + 1; pf = add(r.from, -len); pt = add(r.from, -1); }
    var cut = r.to > T && r.from <= T;
    if (cut) { var gone = WS.daysBetween(r.from, T); var p2 = add(pf, gone); if (p2 < pt) pt = p2; }
    return { from: pf, to: pt, cut: cut, upTo: cut ? T : r.to };
  };

  /* ---------------- where each figure comes from ---------------- */
  var SRC = {
    revenue: 'Invoices raised in the system, and sales invoices read from Xero, in the period, before VAT, after any discount.',
    labour: 'The labour lines on those invoices.',
    parts: 'The parts on those invoices, at the price charged.',
    services: 'Price list items on those invoices (inspections, brake tests and so on).',
    discount: 'Customer discounts on those invoices.',
    partsCost: 'The cost price of each part on those invoices (on Xero invoices, worked back from your parts markup: an estimate).',
    labourCost: 'Fitter pay for the period, worked out exactly as Money, Fitter and staff pay does.',
    overheads: 'Your monthly overheads typed in below, spread over the days in the period.',
    gross: 'Revenue less the cost of parts and fitter pay.',
    net: 'Gross profit less overheads. An estimate: overheads are your typed monthly figures.',
    paidIn: 'Invoices marked paid, and payments on Xero invoices, on the date paid, with VAT (the money that reached the bank).',
    payOut: 'Fitter pay for the week worked, from Fitter pay.',
    billsOut: 'Bills in marked paid, on the date paid, with VAT.',
    ohOut: 'Your monthly overheads, a week\'s worth (12 months over 52 weeks).',
    owed: 'Unpaid invoices raised here, plus what is unpaid in Xero (when Xero is connected).',
    booked: 'Jobs booked in for the weeks ahead, not done yet: estimated hours (or the standard time) at that customer\'s labour rate, price list items on the job, plus the typical parts for that kind of job.',
    due: 'Inspections and tests due on the Compliance planner with no job booked: the standard time at that customer\'s labour rate, plus typical parts. Off the road vehicles, items marked not doing and anything over 2 months overdue are left out.',
    run: 'Invoiced in the last 8 weeks (before VAT), a week\'s average carried on.',
    doneNotInv: 'Jobs finished but not invoiced yet: the time clocked and parts used, or the estimate where nothing was clocked.'
  };

  /* ---------------- the numbers ---------------- */
  function invIn(from, to) { return invs().filter(function (i) { var d = String(i.date || '').slice(0, 10); return d >= from && d <= to; }); }
  function labourCost(from, to) {
    if (!owner()) return { total: null, needs: 'the owner signed in: fitter pay is the owner\'s alone' };
    if (!WS.fitterPay) return { total: null, needs: 'Fitter pay' };
    var T = WS.day(0), t2 = to > T ? T : to;
    if (from > t2) return { total: 0, hours: 0, needs: '' };
    var p = WS.fitterPay(from, t2);
    if (!p.totals.hours) return { total: null, hours: 0, needs: 'fitters clocking on: no hours are recorded for these dates' };
    var miss = p.rows.filter(function (r) { return r.missing && r.hours > 0; }).map(function (r) { return r.fitter.name; });
    return { total: r2(p.totals.total), hours: p.totals.hours, needs: miss.length ? 'a pay rate for ' + miss.join(', ') + ' (their hours are not costed)' : '', partial: !!miss.length };
  }
  var OH = [['rent', 'Rent and rates'], ['utilities', 'Gas, electric and water'], ['vans', 'Vans and fuel'], ['insurance', 'Insurance'], ['other', 'Everything else']];
  function overheadsMonthly() {
    var o = (WS.state.settings || {}).overheads || {}, t = 0, any = false;
    OH.forEach(function (k) { var v = parseFloat(o[k[0]]); if (v >= 0 && o[k[0]] !== '' && o[k[0]] != null) { t += v; any = true; } });
    return any ? r2(t) : null;
  }
  function overheadsFor(from, to) {
    var m = overheadsMonthly(); if (m == null) return { total: null, needs: 'your monthly overheads (type them in below)' };
    var days = Math.max(0, WS.daysBetween(from, to) + 1);
    return { total: r2(m * 12 / 365 * days), needs: '' };
  }

  WS.bizPL = function (from, to) {
    var list = invIn(from, to), o = { from: from, to: to, n: list.length, xeroN: 0, labour: 0, parts: 0, services: {}, servicesTotal: 0, discount: 0, revenue: 0, partsCost: 0, partsEst: 0, partsNoCost: 0, hours: 0 };
    list.forEach(function (i) {
      o.labour += +i.labour || 0; o.parts += +i.partsNet || 0; o.discount += +i.discount || 0; o.revenue += +i.net || 0; o.hours += +i.hours || 0;
      var fx = 0;
      (i.priceLines || []).forEach(function (l) { var k = String(l.name || 'Price list items').split(':')[0].trim() || 'Price list items', v = (+l.price || 0) * (+l.qty || 0); o.services[k] = (o.services[k] || 0) + v; fx += v; });
      o.servicesTotal += +i.fixedNet || fx;
      (i.parts || []).forEach(function (p) { var c = +p.cost; if (c > 0) o.partsCost += c * (+p.qty || 1); else o.partsNoCost++; });
      if (i.fromXero) { o.xeroN++; o.partsCost += i.partsCostEst || 0; o.partsEst += i.partsCostEst || 0; }
    });
    ['labour', 'parts', 'discount', 'revenue', 'partsCost', 'partsEst', 'servicesTotal', 'hours'].forEach(function (k) { o[k] = r2(o[k]); });
    Object.keys(o.services).forEach(function (k) { o.services[k] = r2(o.services[k]); });
    var lc = labourCost(from, to), oh = overheadsFor(from, to);
    o.labourCost = lc.total; o.labourNeeds = lc.needs; o.labourPartial = !!lc.partial;
    o.overheads = oh.total; o.overheadNeeds = oh.needs;
    o.needs = [];
    if (!o.n) o.needs.push('invoices: none raised in the system for these dates' + ((WS.state.xero_sales || []).length ? ' or in Xero' : ' (invoices made in Xero come in once reading sales from Xero is switched on)'));
    if (o.partsNoCost) o.needs.push('a cost price on ' + o.partsNoCost + ' part' + (o.partsNoCost === 1 ? '' : 's') + ' sold (left out of the cost of parts)');
    if (lc.needs) o.needs.push(lc.needs);
    if (oh.needs) o.needs.push(oh.needs);
    o.gross = o.n && lc.total != null ? r2(o.revenue - o.partsCost - lc.total) : null;
    o.margin = o.gross != null ? pct(o.gross, o.revenue) : null;
    o.net = o.gross != null && oh.total != null ? r2(o.gross - oh.total) : null;
    return o;
  };

  /* customers: the ranking for the period */
  WS.bizCustomers = function (from, to, pf, pt) {
    var rows = {}, prev = {};
    function row(id) { return rows[id] || (rows[id] = { id: id, revenue: 0, jobs: {}, partsCost: 0, work: 0, prev: 0 }); }
    invIn(from, to).forEach(function (i) {
      var r = row(custKey(i)); r.revenue += +i.net || 0; r.jobs[i.jobId || i.id] = 1; r.work += (+i.labour || 0) + (+i.fixedNet || 0);
      (i.parts || []).forEach(function (p) { if (+p.cost > 0) r.partsCost += +p.cost * (+p.qty || 1); });
      r.partsCost += i.partsCostEst || 0;
    });
    if (pf) invIn(pf, pt).forEach(function (i) { prev[custKey(i)] = (prev[custKey(i)] || 0) + (+i.net || 0); });
    Object.keys(prev).forEach(function (id) { row(id).prev = prev[id]; });
    var lc = labourCost(from, to), allH = Object.keys(rows).reduce(function (s, k) { return s + rows[k].work; }, 0);
    var owed = {};
    invs().filter(function (i) { return !i.paid && !i.fromXero; }).forEach(function (i) { owed[i.operatorId || ''] = (owed[i.operatorId || ''] || 0) + (+i.total || 0); });
    (WS.xeroOwed ? WS.xeroOwed() : []).forEach(function (x) { if (x.operatorId) owed[x.operatorId] = (owed[x.operatorId] || 0) + (+x.total || 0); });
    var last = {};
    WS.state.jobs.forEach(function (j) { if ((j.status === 'done' || j.status === 'qc') && j.operatorId && j.date && (!last[j.operatorId] || j.date > last[j.operatorId])) last[j.operatorId] = j.date; });
    invs().forEach(function (i) { var d = String(i.date || '').slice(0, 10); if (i.operatorId && d && (!last[i.operatorId] || d > last[i.operatorId])) last[i.operatorId] = d; });
    var list = Object.keys(rows).map(function (id) {
      var r = rows[id], n = Object.keys(r.jobs).length, share = lc.total != null && allH > 0 ? lc.total * r.work / allH : null;
      var cost = r.partsCost + (share || 0);
      return { id: id, name: opName(id), revenue: r2(r.revenue), prev: r2(r.prev), change: change(r2(r.revenue), r2(r.prev)), jobs: n, avg: n ? r2(r.revenue / n) : null,
        margin: r.revenue > 0 ? pct(r.revenue - cost, r.revenue) : null, marginKind: share != null ? 'after parts and labour' : 'after parts only',
        last: last[id] || '', owed: r2(owed[id] || 0) };
    }).sort(function (a, b) { return b.revenue - a.revenue || b.prev - a.prev; });
    return { rows: list, labourSplit: lc.total != null, labourNeeds: lc.needs };
  };

  /* cashflow: 12 weeks back, what is owed, 4 weeks ahead */
  function monday(d) { var x = WS.parse(d), dow = (x.getDay() + 6) % 7; return add(d, -dow); }
  WS.bizCash = function () {
    var T = WS.day(0), wk0 = monday(T), weeks = [], ohM = overheadsMonthly(), ohW = ohM == null ? null : r2(ohM * 12 / 52), own = owner();
    var pays = [], bills = (WS.state.bills || []).filter(function (b) { return b && b.paid; });
    invs().forEach(function (i) { (i.fromXero ? i.payments : payOf(i)).forEach(function (q) { if (q.date && q.amount) pays.push(q); }); });
    for (var k = 11; k >= 0; k--) {
      var f = add(wk0, -7 * k), t = add(f, 6), tt = t > T ? T : t;
      var inn = r2(pays.filter(function (q) { return q.date >= f && q.date <= t; }).reduce(function (s, q) { return s + q.amount; }, 0));
      var bo = r2(bills.filter(function (b) { var d = String(b.paid).slice(0, 10); return d >= f && d <= t; }).reduce(function (s, b) { return s + (+b.total || 0); }, 0));
      var pay = own && WS.fitterPay ? r2(WS.fitterPay(f, tt).totals.total) : null;
      var out = r2(bo + (pay || 0) + (ohW || 0));
      weeks.push({ from: f, to: t, inn: inn, pay: pay, bills: bo, oh: ohW, out: out, net: r2(inn - out) });
    }
    var owedList = invs().filter(function (i) { return !i.paid && !i.fromXero; }).map(function (i) { return { no: i.no, operatorId: i.operatorId, due: String(i.due || i.date || '').slice(0, 10), total: +i.total || 0, xero: false }; })
      .concat((WS.xeroOwed ? WS.xeroOwed() : []).map(function (x) { return { no: x.no, operatorId: x.operatorId, name: x.contactName, due: x.due, total: +x.total || 0, xero: true }; }));
    var AGE = [['Not due yet', -1e9, 0], ['1 to 30 days late', 1, 30], ['31 to 60 days late', 31, 60], ['61 to 90 days late', 61, 90], ['Over 90 days late', 91, 1e9]];
    var ageing = AGE.map(function (a) {
      var l = owedList.filter(function (x) { var late = x.due ? WS.daysBetween(x.due, T) : 0; return late >= a[1] && late <= a[2]; });
      return { label: a[0], n: l.length, total: r2(l.reduce(function (s, x) { return s + x.total; }, 0)) };
    });
    var avgPay = null;
    if (own) { var pw = weeks.slice(-5, -1).map(function (w) { return w.pay || 0; }); avgPay = pw.length ? r2(pw.reduce(function (s, x) { return s + x; }, 0) / pw.length) : 0; }
    var ahead = [];
    var unpaidBills = (WS.state.bills || []).filter(function (b) { return b && !b.paid; });
    for (var a = 0; a < 4; a++) {
      var af = add(wk0, 7 * a), at = add(af, 6);
      var expIn = r2(owedList.filter(function (x) { return x.due >= af && x.due <= at && x.due >= T; }).reduce(function (s, x) { return s + x.total; }, 0));
      var expBills = r2(unpaidBills.filter(function (b) { return b.due >= af && b.due <= at; }).reduce(function (s, b) { return s + (+b.total || 0); }, 0));
      var expOut = r2(expBills + (ohW || 0) + (avgPay || 0));
      ahead.push({ from: af, to: at, inn: expIn, bills: expBills, oh: ohW, pay: avgPay, out: expOut, net: r2(expIn - expOut) });
    }
    var overdueNow = r2(owedList.filter(function (x) { return x.due && x.due < T; }).reduce(function (s, x) { return s + x.total; }, 0));
    var needs = [];
    if (!pays.length) needs.push('invoices marked paid: none yet, so money in shows nothing' + ((WS.state.xero_sales || []).length ? '' : ' (payments from Xero come in once reading sales from Xero is switched on)'));
    if (!own) needs.push('the owner signed in: fitter pay is the owner\'s alone, so money out leaves it out');
    if (ohW == null) needs.push('your monthly overheads (type them in on Profit and loss)');
    return { weeks: weeks, ageing: ageing, owedTotal: r2(owedList.reduce(function (s, x) { return s + x.total; }, 0)), overdueNow: overdueNow, ahead: ahead, avgPay: avgPay, needs: needs };
  };

  /* forecast: booked, due not booked, run-rate */
  var DUE_TYPE = { nextPmi: 'PMI', annualTest: 'MOT inspection', tacho: 'Tacho calibration', loler: 'LOLER' };
  WS.bizTypicalParts = function () {
    var T = WS.day(0), since = add(T, -183), by = {};
    invs().forEach(function (i) {
      if (String(i.date || '') < since) return;
      var j = i.jobId && WS.job(i.jobId), t = j ? j.type : ''; if (!t) return;
      var b = by[t] || (by[t] = { n: 0, sum: 0 }); b.n++; b.sum += +i.partsNet || 0;
    });
    Object.keys(by).forEach(function (t) { by[t].avg = r2(by[t].sum / by[t].n); });
    return by;
  };
  WS.bizJobValue = function (j, typical) {
    var rate = (WS.rateFor(j.operatorId) || {}).rate || WS.state.settings.labourRate || 0;
    var hrs = +j.estHours || WS.stdTime(j.type) || 0, lines = j.priceLines || [];
    var fixed = lines.reduce(function (s, l) { return s + (+l.price || 0) * (+l.qty || 0); }, 0);
    var labour = lines.length && !j.chargeLabour ? 0 : hrs * rate, tp = typical && typical[j.type];
    return { value: r2(labour + fixed + (tp ? tp.avg : 0)), partsKnown: !!tp, rate: rate };
  };
  WS.bizForecast = function () {
    var T = WS.day(0), typ = WS.bizTypicalParts(), st = WS.state, WIN = [4, 8, 12];
    var open = function (j) { return !/^(done|qc|cancelled|hold)$/.test(j.status || '') && !j.invoiceId; };
    var booked = st.jobs.filter(function (j) { return open(j) && j.date && j.date >= T && j.date < add(T, 84); }).map(function (j) { var v = WS.bizJobValue(j, typ); return { j: j, date: j.date, value: v.value, partsKnown: v.partsKnown }; });
    var due = [];
    (WS.dueItemsAll ? WS.dueItemsAll(84) : WS.dueItems(84)).forEach(function (i) {
      var type = DUE_TYPE[i.key], v = i.vehicle; if (!type || v.vor || (WS.compSkipped && WS.compSkipped(i))) return;
      if (WS.daysBetween(i.date, T) > 60) return;   // more than 2 months overdue: likely stale or gone elsewhere, not counted as coming in
      // a job already booked for it (up to two weeks after the due date) counts as booked, the same rule as the Due soon pop up
      if (st.jobs.some(function (j) { return j.vehicleId === v.id && j.status !== 'done' && j.status !== 'hold' && j.status !== 'cancelled' && j.date && j.date <= add(i.date, 14); })) return;
      var val = WS.bizJobValue({ operatorId: v.operatorId, type: type, estHours: WS.stdTime(type) }, typ);
      due.push({ vehicle: v, kind: i.kind, type: type, date: i.date < T ? T : i.date, overdue: i.date < T, value: val.value, partsKnown: val.partsKnown });
    });
    var since = add(T, -56), last8 = invs().filter(function (i) { var d = String(i.date || '').slice(0, 10); return d >= since && d < T; });
    var runWeek = last8.length ? r2(last8.reduce(function (s, i) { return s + (+i.net || 0); }, 0) / 8) : null;
    var first = last8.reduce(function (m, i) { var d = String(i.date).slice(0, 10); return !m || d < m ? d : m; }, '');
    var doneNot = st.jobs.filter(function (j) { return (j.status === 'qc' || j.status === 'done') && !j.invoiceId; }).map(function (j) {
      var q = WS.quoteJob(j); return { j: j, value: q.net > 0 ? q.net : WS.bizJobValue(j, typ).value, est: !(q.net > 0) };
    });
    var win = WIN.map(function (w) {
      var end = add(T, w * 7);
      var b = booked.filter(function (x) { return x.date < end; }), d = due.filter(function (x) { return x.date < end; });
      return { weeks: w, booked: { n: b.length, v: r2(b.reduce(function (s, x) { return s + x.value; }, 0)) },
        due: { n: d.length, v: r2(d.reduce(function (s, x) { return s + x.value; }, 0)) }, run: runWeek == null ? null : r2(runWeek * w) };
    });
    var byKind = {};
    due.filter(function (x) { return x.date < add(T, 84); }).forEach(function (x) { var k = byKind[x.kind] || (byKind[x.kind] = { n: 0, v: 0, overdue: 0 }); k.n++; k.v = r2(k.v + x.value); if (x.overdue) k.overdue++; });
    var needs = [], noParts = Object.keys(typ).length === 0;
    if (noParts) needs.push('invoiced jobs from the last 6 months to work out typical parts: until then booked and due work is labour and price list items only');
    if (runWeek == null) needs.push('invoices from the last 8 weeks for the run-rate');
    return { windows: win, booked: booked, due: due, byKind: byKind, runWeek: runWeek, runWeeksOfData: first ? Math.min(8, Math.ceil((WS.daysBetween(first, T)) / 7)) : 0,
      doneNot: { n: doneNot.length, v: r2(doneNot.reduce(function (s, x) { return s + x.value; }, 0)), est: doneNot.filter(function (x) { return x.est; }).length }, needs: needs, typical: typ };
  };

  /* ---------------- the screen ---------------- */
  var TABS = [['pl', 'Profit and loss'], ['cust', 'Customers'], ['cash', 'Cashflow'], ['fc', 'Forecast']];
  function needsBox(list) {
    if (!list || !list.length) return '';
    return '<div class="bz-needs"><b>Needs:</b><ul>' + list.map(function (n) { return '<li>' + esc(n) + '</li>'; }).join('') + '</ul></div>';
  }
  function box(label, val, src, cls, foot, need) {
    return '<div class="stat still bz-stat" title="' + esc(src) + '"><div class="k">' + esc(label) + '</div>' +
      (need ? '<div class="bz-need">Needs: ' + esc(need) + '</div>' : '<div class="v ' + (cls || '') + '">' + esc(val) + '</div>') +
      (foot && !need ? '<div class="f">' + foot + '</div>' : '') + '<div class="bz-src">' + esc(src) + '</div></div>';
  }
  function chg(c, good) {
    if (c == null) return '<span class="muted">-</span>';
    var up = c > 0, cls = c === 0 ? '' : (up === (good !== false) ? 'ok' : 'bad');
    return '<span class="bz-chg ' + cls + '">' + (up ? '+' : '') + c + '%</span>';
  }
  function periodBar(r, p) {
    return '<div class="card tight bz-per">' + PERIODS.map(function (x) { return '<button type="button" class="btn ' + (x[0] === B.per ? '' : 'alt ') + 'sm" data-bzp="' + x[0] + '">' + x[1] + '</button>'; }).join('') +
      (B.per === 'custom' ? '<input class="in" type="date" id="bzFrom" value="' + esc(r.from) + '" aria-label="From"><input class="in" type="date" id="bzTo" value="' + esc(r.to) + '" aria-label="To">' : '') +
      '<div class="muted sm bz-pertxt">' + (function () { var e = soFar(r); return esc(WS.dateUK(e.from) + ' to ' + WS.dateUK(e.to) + (e.running ? ', so far (the period runs to ' + WS.dateUK(r.to) + ')' : '')); })() +
      (p ? '. Set against ' + esc(WS.dateUK(p.from) + ' to ' + WS.dateUK(p.to)) + (p.cut ? ', the same point in the period before' : '') + '.' : '') + '</div></div>';
  }
  function curRange() { return WS.bizRange(B.per, B.from, B.to); }
  /* what has happened so far: a period still running counts up to today (set against the same point before) */
  function soFar(r) { var T = WS.day(0); return { from: r.from, to: r.to > T ? (r.from > T ? r.from : T) : r.to, running: r.from <= T && r.to > T }; }

  function plView() {
    var r = curRange(), p = WS.bizPrev(B.per, r), e = soFar(r), a = WS.bizPL(e.from, e.to), b = WS.bizPL(p.from, p.to);
    var rows = [
      ['Labour sold', a.labour, b.labour, SRC.labour, ''],
      ['Parts sold', a.parts, b.parts, SRC.parts, '']
    ];
    Object.keys(a.services).sort().forEach(function (k) { rows.push([k, a.services[k], b.services[k] || 0, SRC.services, '']); });
    if (a.discount || b.discount) rows.push(['Less discounts', -a.discount, -b.discount, SRC.discount, '']);
    rows.push(['Revenue', a.revenue, b.revenue, SRC.revenue, 'tot']);
    rows.push(['Less cost of parts', -a.partsCost, -b.partsCost, a.partsEst ? SRC.partsCost + ' ' + WS.money(a.partsEst) + ' of it is estimated, from ' + a.xeroN + ' Xero invoice' + (a.xeroN === 1 ? '' : 's') + '.' : SRC.partsCost, '']);
    rows.push(['Less fitter pay', a.labourCost == null ? null : -a.labourCost, b.labourCost == null ? null : -b.labourCost, SRC.labourCost, '', a.labourNeeds]);
    rows.push(['Gross profit', a.gross, b.gross, SRC.gross, 'tot']);
    rows.push(['Less overheads', a.overheads == null ? null : -a.overheads, b.overheads == null ? null : -b.overheads, SRC.overheads, '', a.overheadNeeds]);
    rows.push(['Estimated net profit', a.net, b.net, SRC.net, 'tot']);
    var o = (WS.state.settings || {}).overheads || {}, m = overheadsMonthly();
    return periodBar(r, p) + needsBox(a.needs) +
      '<div class="grid g4 bz-grid">' +
      box('Revenue', money(a.revenue), SRC.revenue, '', a.n + ' invoice' + (a.n === 1 ? '' : 's') + ' · ' + chg(change(a.revenue, b.revenue)) + ' on before', a.n ? '' : 'invoices') +
      box('Gross profit', money(a.gross), SRC.gross, a.gross < 0 ? 'bad' : 'ok', (a.margin == null ? '' : a.margin + '% margin · ') + chg(change(a.gross, b.gross)) + ' on before', a.gross == null ? (a.n ? a.labourNeeds : 'invoices') : '') +
      box('Overheads', money(a.overheads), SRC.overheads, '', m == null ? '' : WS.money(m) + ' a month', a.overheads == null ? 'your monthly overheads' : '') +
      box('Estimated net profit', money(a.net), SRC.net, a.net < 0 ? 'bad' : 'ok', chg(change(a.net, b.net)) + ' on before', a.net == null ? (a.gross == null ? 'gross profit first' : 'your monthly overheads') : '') +
      '</div>' +
      '<div class="card"><div class="ch"><h2>Where the money came from and went</h2></div><div class="tablewrap"><table class="tbl fitsm bz-tbl" id="bzPl"><thead><tr><th></th><th class="num">This period</th><th class="num hide-sm">Before</th><th class="num">Change</th></tr></thead><tbody>' +
      rows.map(function (x) {
        return '<tr class="' + (x[4] === 'tot' ? 'bz-tot' : '') + '"><td>' + esc(x[0]) + '<div class="bz-src">' + esc(x[5] ? 'Needs: ' + x[5] : x[3]) + '</div></td>' +
          '<td class="num">' + money(x[1]) + '</td><td class="num hide-sm">' + money(x[2]) + '</td><td class="num">' + chg(change(x[1] == null ? null : Math.abs(x[1]), x[2] == null ? null : Math.abs(x[2])), !/^Less/.test(x[0])) + '</td></tr>';
      }).join('') + '</tbody></table></div>' +
      '<div class="hint" style="margin-top:8px">Figures are before VAT. Margin is gross profit out of revenue. Change is against ' + (p.cut ? 'the same point in the period before.' : 'the period before.') + '</div></div>' +
      '<div class="card" id="bzOhCard"><div class="ch"><h2>Overheads, a month</h2></div>' +
      '<div class="hint" style="margin-bottom:10px">Type in what the business pays out each month, before VAT. They are spread over the days in each period for the estimated net profit, and a week\'s worth goes into the cashflow. Only you and people with See money see these.</div>' +
      '<div class="row bz-oh">' + OH.map(function (k) { return '<label class="f"><span class="lb">' + esc(k[1]) + ' £</span><input class="in" type="number" inputmode="decimal" min="0" step="0.01" data-oh="' + k[0] + '" value="' + esc(o[k[0]] != null ? o[k[0]] : '') + '" placeholder="0"></label>'; }).join('') + '</div>' +
      '<div class="inline" style="gap:10px;flex-wrap:wrap"><button class="btn" id="bzOhSave">Save overheads</button><span class="muted sm">' + (m == null ? 'Nothing typed in yet.' : 'Total ' + WS.money(m) + ' a month' + (o.at ? ', saved ' + esc(WS.dateUK(String(o.at).slice(0, 10))) + (o.by ? ' by ' + esc(o.by) : '') : '')) + '</span></div></div>';
  }

  function custView() {
    var r = curRange(), p = WS.bizPrev(B.per, r), e = soFar(r), d = WS.bizCustomers(e.from, e.to, p.from, p.to);
    var needs = [];
    if (!d.rows.length) needs.push('invoices: none raised in the system for these dates or the ones before');
    if (!d.labourSplit && d.rows.length) needs.push((d.labourNeeds || 'fitter pay') + ': margin is after parts only until then');
    return periodBar(r, p) + needsBox(needs) +
      '<div class="card"><div class="ch"><h2>Customers by revenue</h2><span class="muted sm right">' + d.rows.length + '</span></div><div class="tablewrap"><table class="tbl fitsm bz-tbl" id="bzCust"><thead><tr>' +
      '<th>Customer</th><th class="num">Revenue</th><th class="num">Change</th><th class="num hide-sm">Jobs</th><th class="num hide-sm">Average job</th><th class="num hide-sm">Margin</th><th class="hide-sm">Last job</th><th class="num">Owed</th></tr></thead><tbody>' +
      (d.rows.length ? d.rows.map(function (x, k) {
        return '<tr class="bz-row" data-bzcust="' + esc(x.id) + '" tabindex="0" role="button" aria-label="Open ' + esc(x.name) + '"><td class="b">' + (k + 1) + '. ' + esc(x.name) +
          '<div class="only-sm muted sm">' + x.jobs + ' job' + (x.jobs === 1 ? '' : 's') + (x.avg != null ? ', ' + WS.money(x.avg) + ' average' : '') + (x.margin != null ? ', ' + x.margin + '% margin' : '') + '</div></td>' +
          '<td class="num">' + WS.money(x.revenue) + '</td><td class="num">' + chg(x.change) + '</td><td class="num hide-sm">' + x.jobs + '</td><td class="num hide-sm">' + money(x.avg) + '</td>' +
          '<td class="num hide-sm" title="Margin ' + esc(x.marginKind) + '">' + (x.margin == null ? '-' : x.margin + '%') + '</td><td class="hide-sm">' + esc(x.last ? WS.dateUK(x.last) : '-') + '</td>' +
          '<td class="num' + (x.owed ? ' b' : '') + '">' + (x.owed ? WS.money(x.owed) : '-') + '</td></tr>';
      }).join('') : '<tr><td colspan="8">' + empty('No invoices for these dates yet.') + '</td></tr>') + '</tbody></table></div>' +
      '<div class="bz-src" style="margin-top:8px">Revenue: ' + esc(SRC.revenue) + ' Jobs: the jobs on those invoices. Margin: ' + (d.labourSplit ? 'revenue less parts at cost and fitter pay, shared out by the hours on each customer\'s invoices.' : 'revenue less parts at cost (fitter pay is not split by customer yet).') +
      ' Last job: the latest job finished or invoiced. Owed: ' + esc(SRC.owed) + ' Tap a customer to open them.</div></div>';
  }

  function cashView() {
    var c = WS.bizCash(), max = Math.max.apply(null, c.weeks.map(function (w) { return Math.max(w.inn, w.out); }).concat([1]));
    var tin = r2(c.weeks.reduce(function (s, w) { return s + w.inn; }, 0)), tout = r2(c.weeks.reduce(function (s, w) { return s + w.out; }, 0));
    return needsBox(c.needs) +
      '<div class="grid g4 bz-grid">' +
      box('Money in, 12 weeks', WS.money(tin), SRC.paidIn, 'ok') +
      box('Money out, 12 weeks', WS.money(tout), 'Fitter pay, bills paid and overheads, as below.', '') +
      box('Owed to you now', WS.money(c.owedTotal), SRC.owed, '', c.overdueNow ? WS.money(c.overdueNow) + ' of it overdue' : 'none overdue') +
      box('Next 4 weeks, net', WS.money(c.ahead.reduce(function (s, a) { return s + a.net; }, 0)), 'Money due in by its due date, less bills due, overheads and the average weekly pay.', '') +
      '</div>' +
      '<div class="card"><div class="ch"><h2>The last 12 weeks</h2></div><div class="tablewrap"><table class="tbl fitsm bz-tbl" id="bzCash"><thead><tr><th>Week starting</th><th class="num">In</th><th class="num">Out</th><th class="num">Net</th><th class="hide-sm" style="width:28%"></th></tr></thead><tbody>' +
      c.weeks.map(function (w) {
        return '<tr><td>' + esc(WS.dateShort(w.from)) + '<div class="only-sm"><span class="bz-bar in" style="width:' + Math.round(w.inn / max * 100) + '%"></span><span class="bz-bar out" style="width:' + Math.round(w.out / max * 100) + '%"></span></div></td>' +
          '<td class="num">' + WS.money(w.inn) + '</td><td class="num" title="' + esc('Pay ' + money(w.pay) + ', bills ' + WS.money(w.bills) + ', overheads ' + money(w.oh)) + '">' + WS.money(w.out) + '</td>' +
          '<td class="num b ' + (w.net < 0 ? 'bz-neg' : '') + '">' + WS.money(w.net) + '</td>' +
          '<td class="hide-sm"><span class="bz-bar in" style="width:' + Math.round(w.inn / max * 100) + '%"></span><span class="bz-bar out" style="width:' + Math.round(w.out / max * 100) + '%"></span></td></tr>';
      }).join('') + '</tbody></table></div>' +
      '<div class="bz-src" style="margin-top:8px">In: ' + esc(SRC.paidIn) + ' Out: ' + esc(SRC.payOut) + ' ' + esc(SRC.billsOut) + ' ' + esc(SRC.ohOut) + ' Green bar in, red bar out.</div></div>' +
      '<div class="grid g2 bz-two"><div class="card"><div class="ch"><h2>Owed to you, by how late</h2></div><div class="tablewrap"><table class="tbl" id="bzAge"><tbody>' +
      c.ageing.map(function (a) { return '<tr><td>' + esc(a.label) + '<div class="muted sm">' + a.n + ' invoice' + (a.n === 1 ? '' : 's') + '</div></td><td class="num b' + (/late/.test(a.label) && a.total ? ' bz-neg' : '') + '">' + WS.money(a.total) + '</td></tr>'; }).join('') +
      '</tbody></table></div><div class="bz-src" style="margin-top:8px">' + esc(SRC.owed) + ' Late is counted from the due date.</div></div>' +
      '<div class="card"><div class="ch"><h2>The next 4 weeks</h2></div><div class="tablewrap"><table class="tbl" id="bzAhead"><thead><tr><th>Week starting</th><th class="num">Due in</th><th class="num">Going out</th><th class="num">Net</th></tr></thead><tbody>' +
      c.ahead.map(function (a) { return '<tr><td>' + esc(WS.dateShort(a.from)) + '</td><td class="num">' + WS.money(a.inn) + '</td><td class="num" title="' + esc('Bills due ' + WS.money(a.bills) + ', overheads ' + money(a.oh) + ', pay ' + money(a.pay)) + '">' + WS.money(a.out) + '</td><td class="num b ' + (a.net < 0 ? 'bz-neg' : '') + '">' + WS.money(a.net) + '</td></tr>'; }).join('') +
      '</tbody></table></div><div class="bz-src" style="margin-top:8px">Due in: unpaid invoices by their due date (overdue ones are not counted again here: ' + WS.money(c.overdueNow) + ' is overdue now). Going out: bills due, a week of overheads and ' +
      (c.avgPay == null ? 'no pay (owner only)' : 'the average weekly fitter pay of the last 4 weeks (' + WS.money(c.avgPay) + ')') + '.</div></div></div>';
  }

  function fcView() {
    var f = WS.bizForecast();
    var conf = [['booked', 'Booked in', 'Firm', 'ok', SRC.booked], ['due', 'Due, not booked yet', 'Likely', 'warn', SRC.due], ['run', 'Run-rate', f.runWeeksOfData >= 8 ? 'A guide' : 'A rough guide', '', SRC.run]];
    return needsBox(f.needs) +
      '<div class="card"><div class="ch"><h2>Revenue in the weeks ahead</h2></div><div class="tablewrap"><table class="tbl fitsm bz-tbl" id="bzFc"><thead><tr><th></th>' +
      f.windows.map(function (w) { return '<th class="num">Next ' + w.weeks + ' weeks</th>'; }).join('') + '</tr></thead><tbody>' +
      conf.map(function (c) {
        return '<tr><td><b>' + esc(c[1]) + '</b> <span class="pill ' + c[3] + '">' + esc(c[2]) + '</span><div class="bz-src">' + esc(c[0] === 'run' && f.runWeek == null ? 'Needs: invoices from the last 8 weeks' : c[4]) + '</div></td>' +
          f.windows.map(function (w) {
            if (c[0] === 'run') return '<td class="num">' + (w.run == null ? '<span class="muted">-</span>' : WS.money(w.run)) + '</td>';
            var x = w[c[0]]; return '<td class="num">' + WS.money(x.v) + '<div class="muted sm">' + x.n + ' job' + (x.n === 1 ? '' : 's') + '</div></td>';
          }).join('') + '</tr>';
      }).join('') +
      '<tr class="bz-tot"><td>Booked plus due<div class="bz-src">The two above added. The run-rate is a separate check, not added on.</div></td>' + f.windows.map(function (w) { return '<td class="num">' + WS.money(w.booked.v + w.due.v) + '</td>'; }).join('') + '</tr>' +
      '</tbody></table></div><div class="hint" style="margin-top:8px">Before VAT. Firm: in the diary. Likely: due by law or the customer\'s schedule, so it usually comes in, but nothing is booked yet. Run-rate: what the last 8 weeks would bring in if they carried on.</div></div>' +
      '<div class="grid g2 bz-two"><div class="card"><div class="ch"><h2>Due, not booked, next 12 weeks</h2></div><div class="tablewrap"><table class="tbl" id="bzDue"><tbody>' +
      (Object.keys(f.byKind).length ? Object.keys(f.byKind).map(function (k) { var x = f.byKind[k]; return '<tr><td>' + esc(k) + '<div class="muted sm">' + x.n + ' vehicle' + (x.n === 1 ? '' : 's') + (x.overdue ? ', ' + x.overdue + ' already overdue' : '') + '</div></td><td class="num b">' + WS.money(x.v) + '</td></tr>'; }).join('')
        : '<tr><td>' + empty('Nothing due that is not booked.') + '</td></tr>') +
      '</tbody></table></div><div class="bz-src" style="margin-top:8px">' + esc(SRC.due) + ' Book them from the Compliance planner.</div>' +
      '<button class="btn alt sm" data-go="compliance" style="margin-top:10px">Open the Compliance planner</button></div>' +
      '<div class="card"><div class="ch"><h2>Done, not invoiced yet</h2></div>' +
      '<div class="bz-big">' + WS.money(f.doneNot.v) + '</div><div class="muted sm">' + f.doneNot.n + ' job' + (f.doneNot.n === 1 ? '' : 's') + (f.doneNot.est ? ', ' + f.doneNot.est + ' priced from the estimate (no time clocked)' : '') + '</div>' +
      '<div class="bz-src" style="margin-top:8px">' + esc(SRC.doneNotInv) + ' Not in the forecast above: it is money already earned.</div></div></div>';
  }

  S.business = function () {
    if (!WS.canBusiness()) return head('Business', '') + '<div class="card">' + empty('Business is for the owner and people with See money ticked.') + '</div>';
    var t = TABS.some(function (x) { return x[0] === B.tab; }) ? B.tab : 'pl';
    var inner = t === 'cust' ? custView() : t === 'cash' ? cashView() : t === 'fc' ? fcView() : plView();
    return head('Business', 'Profit, customers, cashflow and what is coming. Every figure says where it comes from.', '<button class="btn alt sm" id="bzCsv">Download</button>') +
      '<div class="bz-tabs" role="tablist">' + TABS.map(function (x) { return '<button type="button" role="tab" aria-selected="' + (x[0] === t) + '" class="btn ' + (x[0] === t ? '' : 'alt ') + 'sm" data-bzt="' + x[0] + '">' + x[1] + '</button>'; }).join('') + '</div>' +
      '<div class="bz-body" data-bztab="' + t + '">' + inner + '</div>';
  };

  /* ---------------- downloads ---------------- */
  function csvRows() {
    var t = B.tab, r = curRange(), p = WS.bizPrev(B.per, r), rows = [[(WS.state.settings || {}).name || 'Business'], []];
    if (t === 'pl') {
      var e = soFar(r), a = WS.bizPL(e.from, e.to), b = WS.bizPL(p.from, p.to);
      rows.push(['Profit and loss', r.from, r.to, 'set against', p.from, p.to], [], ['Line', 'This period', 'Before', 'Where it comes from']);
      var L = [['Labour sold', a.labour, b.labour, SRC.labour], ['Parts sold', a.parts, b.parts, SRC.parts]];
      Object.keys(a.services).forEach(function (k) { L.push([k, a.services[k], b.services[k] || 0, SRC.services]); });
      L.push(['Discounts', -a.discount, -b.discount, SRC.discount], ['Revenue', a.revenue, b.revenue, SRC.revenue], ['Cost of parts', -a.partsCost, -b.partsCost, SRC.partsCost],
        ['Fitter pay', a.labourCost == null ? 'needs: ' + a.labourNeeds : -a.labourCost, b.labourCost == null ? '' : -b.labourCost, SRC.labourCost],
        ['Gross profit', a.gross == null ? '' : a.gross, b.gross == null ? '' : b.gross, SRC.gross], ['Overheads', a.overheads == null ? 'needs: overheads' : -a.overheads, b.overheads == null ? '' : -b.overheads, SRC.overheads],
        ['Estimated net profit', a.net == null ? '' : a.net, b.net == null ? '' : b.net, SRC.net]);
      rows = rows.concat(L);
      if (a.needs.length) rows.push([], ['Needs'].concat(a.needs));
    } else if (t === 'cust') {
      var d = WS.bizCustomers(soFar(r).from, soFar(r).to, p.from, p.to);
      rows.push(['Customers by revenue', r.from, r.to], [], ['Customer', 'Revenue', 'Before', 'Change %', 'Jobs', 'Average job', 'Margin %', 'Margin is', 'Last job', 'Owed']);
      d.rows.forEach(function (x) { rows.push([x.name, x.revenue, x.prev, x.change == null ? '' : x.change, x.jobs, x.avg == null ? '' : x.avg, x.margin == null ? '' : x.margin, x.marginKind, x.last, x.owed]); });
    } else if (t === 'cash') {
      var c = WS.bizCash();
      rows.push(['Cashflow, last 12 weeks'], [], ['Week starting', 'In', 'Fitter pay', 'Bills paid', 'Overheads', 'Out', 'Net']);
      c.weeks.forEach(function (w) { rows.push([w.from, w.inn, w.pay == null ? 'owner only' : w.pay, w.bills, w.oh == null ? 'needs overheads' : w.oh, w.out, w.net]); });
      rows.push([], ['Owed, by how late'], ['How late', 'Invoices', 'Amount']);
      c.ageing.forEach(function (a) { rows.push([a.label, a.n, a.total]); });
      rows.push([], ['Next 4 weeks'], ['Week starting', 'Due in', 'Bills due', 'Overheads', 'Pay (average)', 'Going out', 'Net']);
      c.ahead.forEach(function (a) { rows.push([a.from, a.inn, a.bills, a.oh == null ? '' : a.oh, a.pay == null ? 'owner only' : a.pay, a.out, a.net]); });
    } else {
      var f = WS.bizForecast();
      rows.push(['Revenue forecast from ' + WS.day(0)], [], ['', 'Next 4 weeks', 'Next 8 weeks', 'Next 12 weeks', 'How sure']);
      rows.push(['Booked in'].concat(f.windows.map(function (w) { return w.booked.v; })).concat(['Firm']));
      rows.push(['Due, not booked yet'].concat(f.windows.map(function (w) { return w.due.v; })).concat(['Likely']));
      rows.push(['Run-rate'].concat(f.windows.map(function (w) { return w.run == null ? 'needs invoices' : w.run; })).concat(['A guide']));
      rows.push([], ['Jobs', 'Date', 'Registration', 'Customer', 'Type', 'Value', 'Kind']);
      f.booked.forEach(function (x) { var v = WS.vehicle(x.j.vehicleId) || {}; rows.push([x.j.no, x.date, v.reg || '', opName(x.j.operatorId), x.j.type, x.value, 'Booked']); });
      f.due.forEach(function (x) { rows.push(['', x.date, x.vehicle.reg || '', opName(x.vehicle.operatorId), x.kind, x.value, x.overdue ? 'Due (overdue), not booked' : 'Due, not booked']); });
      if (f.needs.length) rows.push([], ['Needs'].concat(f.needs));
    }
    return rows;
  }

  W.business = function () {
    if (!WS.canBusiness()) return;
    document.querySelectorAll('[data-bzt]').forEach(function (b) { b.onclick = function () { B.tab = b.dataset.bzt; O.render(); }; });
    document.querySelectorAll('[data-bzp]').forEach(function (b) {
      b.onclick = function () { if (b.dataset.bzp === 'custom' && !B.from) { var r0 = curRange(); B.from = r0.from; B.to = r0.to; } B.per = b.dataset.bzp; O.render(); };
    });
    if ($('bzFrom')) $('bzFrom').onchange = function () { if (this.value) { B.from = this.value; O.render(); } };
    if ($('bzTo')) $('bzTo').onchange = function () { if (this.value) { B.to = this.value; O.render(); } };
    document.querySelectorAll('[data-bzcust]').forEach(function (tr) {
      var open = function () { var id = tr.dataset.bzcust; if (!id || !WS.operator(id)) { WS.toast('That customer is not on the system.', 'bad'); return; } O.go('customers'); O.customerId = id; O.render(); window.scrollTo(0, 0); };
      tr.onclick = open; tr.onkeydown = function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open(); } };
    });
    document.querySelectorAll('.bz-body [data-go]').forEach(function (b) { b.onclick = function () { O.go(b.dataset.go); }; });
    if ($('bzOhSave')) $('bzOhSave').onclick = function () {
      var o = {}, bad = '';
      document.querySelectorAll('[data-oh]').forEach(function (i) {
        var raw = String(i.value).trim(); if (raw === '') { o[i.dataset.oh] = ''; return; }
        var n = Number(raw); if (isNaN(n) || n < 0 || n > 10000000) { bad = 'Overheads are amounts of £0 or more.'; return; }
        o[i.dataset.oh] = r2(n);
      });
      if (bad) { WS.toast(bad, 'bad'); return; }
      var u = me() || {};
      o.at = WS.nowStamp(); o.by = ((u.first || '') + ' ' + (u.last || '')).trim();
      WS.state.settings.overheads = o; WS.save();
      WS.toast('Overheads saved.', 'ok'); O.render();
    };
    $('bzCsv').onclick = function () {
      var r = curRange(), nm = { pl: 'profit-and-loss', cust: 'customer-spend', cash: 'cashflow', fc: 'revenue-forecast' }[B.tab] || 'business';
      WS.download(nm + '-' + (B.tab === 'pl' || B.tab === 'cust' ? r.from + '-to-' + r.to : WS.day(0)) + '.csv', WS.csv(csvRows()));
    };
  };

  /* in the menu, after Money (the screen shows only for the owner and See money) */
  if (O.NAV && !O.NAV.some(function (n) { return n.id === 'business'; })) {   // the demo signs in after this loads: the screen itself checks who it is
    var at = -1; O.NAV.forEach(function (n, k) { if (n.id === 'money') at = k; });
    O.NAV.splice(at >= 0 ? at + 1 : O.NAV.length, 0, { id: 'business', name: 'Business', icon: '↗' });
  }
})();
