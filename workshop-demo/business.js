/* Business: how the business is doing. For the owner and people with See money (fitters never see it).
   The views:
     Profit and loss  revenue from our invoices (labour, parts, price list items), less the cost of the parts sold,
                      less fitter pay (the Fitter pay maths), = gross profit; less the overheads (the rows on the Overheads
                      tab, overheads.js), = estimated net profit. Against the same point in the period before.
     Per technician   each technician's hours paid, hours sold on invoices, efficiency, sold after discounts and (owner only) pay
                      and the difference. Labour on each invoice is shared by the hours clocked on the job, to the penny,
                      so the totals tie back to Profit and loss for the same dates.
     Customers        who spends most in the period, jobs, average job, margin, last job, what they owe, the change.
     Overheads        one row per outgoing going down: day, amount, VAT-able, category (overheads.js).
     Cashflow         money in (invoices by the date paid) and out (fitter pay, bills paid, overheads) a week for 12 weeks,
                      what is owed by how late, and the next 4 weeks from due dates.
     Forecast         the next 4, 8 and 12 weeks: booked jobs, work due on the Compliance planner not booked yet, and the
                      last 8 weeks carried on, each shown apart with how sure it is; and what goes out in those weeks (the
                      overheads, bills, VAT and pay, from the Cash flow forecast when it is there).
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

  var B = O.biz = O.biz || { tab: 'ov', per: '', from: '', to: '' };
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
    overheads: 'Your overheads (Business, Overheads): each row\'s monthly worth, before VAT when it is VAT-able, spread over the days in the period; a one-off in the period it goes. Parts, VAT, drawings and asset buys are not overheads.',
    gross: 'Revenue less the cost of parts and fitter pay.',
    net: 'Gross profit less overheads. An estimate: overheads are the rows typed in on Overheads.',
    paidIn: 'Invoices marked paid, and payments on Xero invoices, on the date paid, with VAT (the money that reached the bank).',
    payOut: 'Fitter pay for the week worked, from Fitter pay.',
    billsOut: 'Bills in marked paid (or paid in Xero), on the date paid, with VAT.',
    ohOut: 'Overheads: each payment on its day, with VAT (parts, and pay for anyone on Fitter pay, are left to bills and pay; one that is a bill in Bills in is left to the bill).',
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
  /* the overheads are the rows on the Overheads tab (overheads.js, 6 Dec): one row per outgoing */
  function overheadsMonthly() { return WS.ohMonthly ? WS.ohMonthly() : null; }
  function overheadsFor(from, to) { return WS.ohFor ? WS.ohFor(from, to) : { total: null, needs: 'your overheads' }; }
  function ohCash(from, to) { return WS.ohCash ? WS.ohCash(from, to).total : null; }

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

  /* ---------------- per technician (4 Dec call: "the hours actually worked and billable and their efficiency
     rates and what they actually earned us"), laid out like profit per lorry. The same invoices as Profit and loss:
       hours paid      their paid hours for the dates, from the clock, exactly as Fitter pay counts them
       hours sold      the labour on the invoices raised in the dates, in hours: the labour hours charged, plus price list
                       work at that invoice's labour rate
       labour sold     the labour lines on those invoices; price list work: the inspections, brake tests and so on
       pay             what Fitter pay works out for the dates (the owner only: pay is the owner's alone)
       discounts       each invoice's contract discount, the part of it on labour and price list work (the rest is on parts)
       sold            labour and price list work, less those discounts: what the invoices really charged for the work
       difference      sold, less pay
     A clinic invoice goes to the technicians on its lines (their amounts, and their hours for hours sold).
     An invoice goes to whoever clocked time on its job, split by the time each clocked (shared jobs); a job with no time
     clocked goes to the technician it was given to; anything else (no job, or from Xero) is "Not linked to a technician".
     Split to the penny, so every column adds up to Profit and loss for the same dates: labour, price list work, and the
     discounts (on the work here, plus the part on parts). Before VAT. */
  function splitPence(amount, parts) {   // parts: [[key, weight]] weights adding to 1; the pennies go out by the biggest remainder
    var p = Math.round((+amount || 0) * 100), raw = parts.map(function (x) { return p * x[1]; }), fl = raw.map(Math.floor), left = p - fl.reduce(function (a, b) { return a + b; }, 0);
    var order = raw.map(function (v, i) { return [v - fl[i], i]; }).sort(function (a, b) { return b[0] - a[0] || a[1] - b[1]; });
    for (var k = 0; k < left; k++) fl[order[k % order.length][1]]++;
    var out = {}; parts.forEach(function (x, i) { out[x[0]] = (out[x[0]] || 0) + fl[i] / 100; }); return out;
  }
  function clockSpan(c) { var a = new Date(c.start).getTime(), b = c.end ? new Date(c.end).getTime() : Date.now(); return b > a ? (b - a) / 3600000 : 0; }
  WS.bizTech = function (from, to) {
    var F = (WS.state.settings || {}).fitters || [], rows = {}, order = [], canCost = owner(), S0 = WS.state.settings || {};
    function row(id, name) {
      if (!rows[id]) { rows[id] = { id: id, name: name, paidH: 0, soldH: 0, labour: 0, services: 0, disc: 0, invs: {}, cost: null, payMissing: false, owner: false }; order.push(id); }
      return rows[id];
    }
    F.forEach(function (f) { row(f.id, f.name || 'Technician'); });
    var list = invIn(from, to), n = 0, discParts = 0;
    list.forEach(function (i) {
      n++;
      var lab = +i.labour || 0, fx = 0;
      (i.priceLines || []).forEach(function (l) { fx += (+l.price || 0) * (+l.qty || 0); });
      var fixed = +i.fixedNet || fx;   // the same as Profit and loss
      var rate = +i.rate || (i.operatorId && WS.rateFor ? +WS.rateFor(i.operatorId).rate : 0) || +S0.labourRate || 0;
      var soldH = (+i.hours > 0 ? +i.hours : rate > 0 ? lab / rate : 0) + (rate > 0 ? fixed / rate : 0);
      var dsc = +i.discount || 0, base = lab + fixed + (+i.partsNet || 0), dWork = dsc > 0 && base > 0 ? r2(dsc * (lab + fixed) / base) : 0;   // the discount is on the whole invoice: the work's share
      discParts += dsc - dWork;
      var j = i.jobId && WS.job(i.jobId), parts = [], hParts = null;
      if (j && j.clinic) {
        /* a clinic invoice (6 Dec): each line is a technician's day, so the money goes by each one's lines and the hours by
           their hours; a line added by hand has no technician */
        var la = {}, ha = {}, lt = 0, ht = 0;
        ((j.billing || {}).labour || []).forEach(function (l) { var k = l.fitterId || '', a = r2((+l.hours || 0) * (+l.rate || 0)); la[k] = (la[k] || 0) + a; lt += a; ha[k] = (ha[k] || 0) + (+l.hours || 0); ht += +l.hours || 0; });
        if (lt > 0) parts = Object.keys(la).sort().map(function (k) { return [k, la[k] / lt]; });
        if (ht > 0) hParts = Object.keys(la).sort().map(function (k) { return [k, (ha[k] || 0) / ht]; });
      } else if (j) {
        var by = {}, tot = 0;
        (j.clockOns || []).forEach(function (c) { var h = clockSpan(c) * (c.fitterId && WS.creditScale ? WS.creditScale(j, c.fitterId) : 1); if (h > 0 && c.fitterId) { by[c.fitterId] = (by[c.fitterId] || 0) + h; tot += h; } });   // by the time counted (an office amendment)
        if (tot > 0) parts = Object.keys(by).sort().map(function (k) { return [k, by[k] / tot]; });
        else if (j.fitterId) parts = [[j.fitterId, 1]];
      }
      if (!parts.length) parts = [['', 1]];
      parts.forEach(function (x) { if (!rows[x[0]]) row(x[0], x[0] ? 'No longer on the team' : 'Not linked to a technician'); rows[x[0]].invs[i.id] = 1; });
      var L = splitPence(lab, parts), X = splitPence(fixed, parts), H = splitPence(soldH, hParts || parts), D = splitPence(dWork, parts);
      Object.keys(L).forEach(function (k) { var r = rows[k]; r.labour += L[k]; r.services += X[k]; r.soldH += H[k]; r.disc += D[k]; });
    });
    /* pay and paid hours, from Fitter pay for the days so far */
    var T = WS.day(0), t2 = to > T ? T : to, payNeeds = '';
    if (from <= t2 && WS.fitterPay) {
      var fp = WS.fitterPay(from, t2);
      fp.rows.forEach(function (x) {
        var r = row(x.fitter.id, x.fitter.name || 'Technician');
        r.paidH = +x.hours || 0;
        if (canCost) { r.cost = r2(x.total); r.payMissing = !!x.missing && !(x.pay && x.pay.owner); r.owner = !!(x.pay && x.pay.owner); }
      });
      var lc = labourCost(from, to); if (canCost && lc.needs) payNeeds = lc.needs;
    } else if (canCost) { order.forEach(function (k) { rows[k].cost = 0; }); }
    var out = order.map(function (k) {
      var r = rows[k];
      r.labour = r2(r.labour); r.services = r2(r.services); r.disc = r2(r.disc); r.sold = r2(r.labour + r.services - r.disc); r.soldH = r2(r.soldH); r.paidH = r2(r.paidH);
      r.n = Object.keys(r.invs).length; r.eff = r.paidH > 0 ? Math.round(r.soldH / r.paidH * 100) : null;
      r.diff = canCost && r.cost != null && !r.payMissing ? r2(r.sold - r.cost) : null;
      return r;
    }).filter(function (r) { return r.paidH || r.sold || r.n || (canCost && r.cost); })
      .sort(function (a, b) { return (a.id === '') - (b.id === '') || b.sold - a.sold || b.paidH - a.paidH; });
    var t = out.reduce(function (s, r) { s.paidH += r.paidH; s.soldH += r.soldH; s.labour += r.labour; s.services += r.services; s.disc += r.disc; if (r.cost != null) s.cost += r.cost; return s; }, { paidH: 0, soldH: 0, labour: 0, services: 0, disc: 0, cost: 0 });
    ['paidH', 'soldH', 'labour', 'services', 'disc', 'cost'].forEach(function (k) { t[k] = r2(t[k]); });
    t.discParts = r2(discParts); t.sold = r2(t.labour + t.services - t.disc); t.eff = t.paidH > 0 ? Math.round(t.soldH / t.paidH * 100) : null;
    t.cost = canCost ? t.cost : null; t.diff = canCost ? r2(t.sold - t.cost) : null; t.n = n;
    return { from: from, to: to, rows: out, total: t, canCost: canCost, payNeeds: payNeeds };
  };

  /* cashflow: 12 weeks back, what is owed, 4 weeks ahead */
  function monday(d) { var x = WS.parse(d), dow = (x.getDay() + 6) % 7; return add(d, -dow); }
  WS.bizCash = function () {
    var T = WS.day(0), wk0 = monday(T), weeks = [], own = owner();
    var allB = WS.billsAll ? WS.billsAll() : (WS.state.bills || []);   // with the bills read from Xero, each bill once (xero-bills.js)
    var pays = [], bills = allB.filter(function (b) { return b && b.paid; });
    invs().forEach(function (i) { (i.fromXero ? i.payments : payOf(i)).forEach(function (q) { if (q.date && q.amount) pays.push(q); }); });
    for (var k = 11; k >= 0; k--) {
      var f = add(wk0, -7 * k), t = add(f, 6), tt = t > T ? T : t;
      var inn = r2(pays.filter(function (q) { return q.date >= f && q.date <= t; }).reduce(function (s, q) { return s + q.amount; }, 0));
      var bo = r2(bills.filter(function (b) { var d = String(b.paid).slice(0, 10); return d >= f && d <= t; }).reduce(function (s, b) { return s + (+b.total || 0); }, 0));
      var pay = own && WS.fitterPay ? r2(WS.fitterPay(f, tt).totals.total) : null, ohW = ohCash(f, tt);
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
    var unpaidBills = (WS.ohBills ? WS.ohBills() : allB).filter(function (b) { return b && !b.paid; });   // the same bill from Purchasing, a Xero file and Xero counts once
    for (var a = 0; a < 4; a++) {
      var af = add(wk0, 7 * a), at = add(af, 6);
      var expIn = r2(owedList.filter(function (x) { return x.due >= af && x.due <= at && x.due >= T; }).reduce(function (s, x) { return s + x.total; }, 0));
      var expBills = r2(unpaidBills.filter(function (b) { return b.due >= af && b.due <= at; }).reduce(function (s, b) { return s + (WS.billOwed ? WS.billOwed(b) : (+b.total || 0)); }, 0));
      var ohA = ohCash(af, at), expOut = r2(expBills + (ohA || 0) + (avgPay || 0));
      ahead.push({ from: af, to: at, inn: expIn, bills: expBills, oh: ohA, pay: avgPay, out: expOut, net: r2(expIn - expOut) });
    }
    var overdueNow = r2(owedList.filter(function (x) { return x.due && x.due < T; }).reduce(function (s, x) { return s + x.total; }, 0));
    var needs = [];
    if (!pays.length) needs.push('invoices marked paid: none yet, so money in shows nothing' + ((WS.state.xero_sales || []).length ? '' : ' (payments from Xero come in once reading sales from Xero is switched on)'));
    if (!own) needs.push('the owner signed in: fitter pay is the owner\'s alone, so money out leaves it out');
    if (overheadsMonthly() == null) needs.push('your overheads (type them in on Overheads)');
    return { weeks: weeks, ageing: ageing, owedTotal: r2(owedList.reduce(function (s, x) { return s + x.total; }, 0)), overdueNow: overdueNow, ahead: ahead, avgPay: avgPay, needs: needs };
  };

  /* forecast: booked, due not booked, run-rate */
  var DUE_TYPE = { nextPmi: 'PMI', annualTest: 'MOT', tacho: 'Tacho calibration', loler: 'LOLER', serviceDue: 'Service' };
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
  var TABS = [['ov', 'Overview'], ['pl', 'Profit and loss'], ['oh', 'Overheads'], ['tech', 'Per technician'], ['cust', 'Customers'], ['cash', 'Cashflow'], ['fc', 'Forecast']];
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
    var m = overheadsMonthly();
    return periodBar(r, p) + needsBox(a.needs) +
      '<div class="grid g4 bz-grid">' +
      box('Revenue', money(a.revenue), SRC.revenue, '', a.n + ' invoice' + (a.n === 1 ? '' : 's') + ' · ' + chg(change(a.revenue, b.revenue)) + ' on before', a.n ? '' : 'invoices') +
      box('Gross profit', money(a.gross), SRC.gross, a.gross < 0 ? 'bad' : 'ok', (a.margin == null ? '' : a.margin + '% margin · ') + chg(change(a.gross, b.gross)) + ' on before', a.gross == null ? (a.n ? a.labourNeeds : 'invoices') : '') +
      box('Overheads', money(a.overheads), SRC.overheads, '', m == null ? '' : WS.money(m) + ' a month', a.overheads == null ? 'your overheads' : '') +
      box('Estimated net profit', money(a.net), SRC.net, a.net < 0 ? 'bad' : 'ok', chg(change(a.net, b.net)) + ' on before', a.net == null ? (a.gross == null ? 'gross profit first' : 'your overheads') : '') +
      '</div>' +
      '<div class="card"><div class="ch"><h2>Where the money came from and went</h2></div><div class="tablewrap"><table class="tbl fitsm bz-tbl" id="bzPl"><thead><tr><th></th><th class="num">This period</th><th class="num hide-sm">Before</th><th class="num">Change</th></tr></thead><tbody>' +
      rows.map(function (x) {
        return '<tr class="' + (x[4] === 'tot' ? 'bz-tot' : '') + '"><td>' + esc(x[0]) + '<div class="bz-src">' + esc(x[5] ? 'Needs: ' + x[5] : x[3]) + '</div></td>' +
          '<td class="num">' + money(x[1]) + '</td><td class="num hide-sm">' + money(x[2]) + '</td><td class="num">' + chg(change(x[1] == null ? null : Math.abs(x[1]), x[2] == null ? null : Math.abs(x[2])), !/^Less/.test(x[0])) + '</td></tr>';
      }).join('') + '</tbody></table></div>' +
      '<div class="hint" style="margin-top:8px">Figures are before VAT. Margin is gross profit out of revenue. Change is against ' + (p.cut ? 'the same point in the period before.' : 'the period before.') + '</div></div>' +
      '<div class="card tight"><div class="inline" style="gap:10px;flex-wrap:wrap;justify-content:space-between"><span>' + (m == null ? 'No overheads yet: put them in on the Overheads tab, one row per outgoing.' :
        '<b>Overheads:</b> ' + WS.money(m) + ' a month before VAT, from ' + WS.ohRows().length + ' row' + (WS.ohRows().length === 1 ? '' : 's') + '.' +
        (a.overheads != null && (WS.ohFor(e.from, e.to).list || []).length ? ' <span class="muted sm">' + esc(WS.ohFor(e.from, e.to).list.slice().sort(function (x, y) { return y.amount - x.amount; }).slice(0, 4).map(function (x) { return x.name + ' ' + WS.money(x.amount); }).join(', ')) + (WS.ohFor(e.from, e.to).list.length > 4 ? ' and more' : '') + ' in this period.</span>' : '')) +
        '</span><button type="button" class="btn alt sm" data-bzt="oh">Change overheads</button></div></div>';
  }

  function hrs(n) { return n == null ? '-' : (Math.round(n * 100) / 100).toFixed(2); }
  function techView() {
    var r = curRange(), e = soFar(r), d = WS.bizTech(e.from, e.to), a = WS.bizPL(e.from, e.to), t = d.total, c = d.canCost;
    var needs = [];
    if (!d.total.n) needs.push('invoices: none raised in these dates, so nothing is sold yet');
    if (c && d.payNeeds) needs.push(d.payNeeds);
    var same = Math.abs(t.labour - a.labour) < 0.005 && Math.abs(t.services - a.servicesTotal) < 0.005 && Math.abs(t.disc + t.discParts - a.discount) < 0.005 && (!c || a.labourCost == null || Math.abs(t.cost - a.labourCost) < 0.005);
    var cell = function (v) { return '<td class="num">' + v + '</td>'; };
    var line = function (x, tot) {
      return '<tr class="' + (tot ? 'bz-tot' : '') + '"' + (tot ? ' id="btTot"' : ' data-bttech="' + esc(x.id || 'none') + '"') + '><td>' + (tot ? '<b>All technicians</b>' : esc(x.name)) + (!tot && x.n ? '<div class="bz-src">' + x.n + ' invoice' + (x.n === 1 ? '' : 's') + '</div>' : '') + '</td>' +
        cell(hrs(x.paidH)) + cell(hrs(x.soldH)) + cell(x.eff == null ? '-' : x.eff + '%') + cell(WS.money(x.labour)) + cell(WS.money(x.services)) + cell(x.disc ? '-' + WS.money(x.disc) : '-') + cell('<b>' + WS.money(x.sold) + '</b>') +
        (c ? cell(x.payMissing ? 'No pay rate' : x.owner ? 'Owner' : money(x.cost)) + cell(x.diff == null ? '-' : '<span class="' + (x.diff < 0 ? 'bz-chg bad' : 'bz-chg ok') + '">' + WS.money(x.diff) + '</span>') : '') + '</tr>';
    };
    return periodBar(r) + needsBox(needs) +
      '<div class="grid g4 bz-grid">' +
      box('Hours paid', hrs(t.paidH), 'Paid hours for these dates, from the clock, exactly as Fitter pay counts them.', '', '') +
      box('Hours sold', hrs(t.soldH), 'Labour on the invoices, in hours, plus price list work at that invoice\'s labour rate.', '', t.eff == null ? '' : t.eff + '% of hours paid') +
      box('Sold', WS.money(t.sold), 'Labour and price list work on the invoices raised in these dates, less their contract discounts, before VAT.', '', WS.money(t.labour) + ' labour, ' + WS.money(t.services) + ' price list' + (t.disc ? ', less ' + WS.money(t.disc) + ' discounts' : '')) +
      (c ? box('Sold less pay', money(t.diff), 'Sold after discounts, less what Fitter pay works out for these dates. Parts and overheads are not in it.', t.diff < 0 ? 'bad' : 'ok', 'pay ' + money(t.cost)) : '') + '</div>' +
      '<div class="card"><div class="ch"><h2>Each technician</h2></div><div class="tablewrap"><table class="tbl fitsm bz-tbl" id="bzTech"><thead><tr><th>Technician</th><th class="num">Hours paid</th><th class="num">Hours sold</th><th class="num">Efficiency</th>' +
      '<th class="num">Labour sold</th><th class="num">Price list work</th><th class="num">Discounts</th><th class="num">Sold</th>' + (c ? '<th class="num">Pay</th><th class="num">Difference</th>' : '') + '</tr></thead><tbody>' +
      (d.rows.length ? d.rows.map(function (x) { return line(x, false); }).join('') : '<tr><td colspan="' + (c ? 10 : 8) + '">' + empty('Nothing worked or sold in these dates.') + '</td></tr>') + line(t, true) + '</tbody></table></div>' +
      (function () {   // internal, not billed (22 Dec): paid, never sold
        var ih = WS.unbilledInternal ? WS.unbilledInternal(e.from, e.to).by : {}, ids = Object.keys(ih).filter(function (k) { return ih[k] > 0; });
        if (!ids.length) return '';
        var cost = function (fid) { var f = WS.fitter(fid), p = f && WS.payOf ? WS.payOf(f) : null; if (!p || p.missing || p.owner) return null; var hr = p.type === 'day' ? p.rate / ((f.dayHours || (WS.state.settings || {}).dayHours || 8)) : p.rate; return r2(ih[fid] * hr); };
        var tot = r2(ids.reduce(function (s, k) { return s + ih[k]; }, 0)), tc = r2(ids.reduce(function (s, k) { return s + (cost(k) || 0); }, 0));
        return '<div class="card" id="bzInternal" style="margin-top:12px"><div class="ch"><h2>Internal, not billed</h2><span class="muted sm">' + hrs(tot) + ' hours' + (c ? ', ' + WS.money(tc) + ' of pay' : '') + '</span></div>' +
          '<div class="hint" style="margin-bottom:6px">Yard shunting, workshop and plant maintenance and other internal work: paid, never invoiced. It is inside Hours paid and Pay above, so it is what pulls efficiency and the difference down.</div>' +
          '<div class="tablewrap"><table class="tbl fitsm"><thead><tr><th>Technician</th><th class="num">Internal hours</th>' + (c ? '<th class="num">Pay for them</th>' : '') + '</tr></thead><tbody>' +
          ids.map(function (k) { var f = WS.fitter(k); return '<tr data-bzint="' + esc(k) + '"><td>' + esc(f ? f.name : 'Technician') + '</td><td class="num">' + hrs(ih[k]) + '</td>' + (c ? '<td class="num">' + (cost(k) == null ? '-' : WS.money(cost(k))) + '</td>' : '') + '</tr>'; }).join('') +
          '</tbody></table></div></div>';
      })() +
      '<div class="hint" id="btTie" data-same="' + (same ? 1 : 0) + '" style="margin-top:8px">' +
      (same ? 'Adds up to Profit and loss for the same dates: labour ' + WS.money(a.labour) + ', price list work ' + WS.money(a.servicesTotal) + ' on ' + a.n + ' invoice' + (a.n === 1 ? '' : 's') + (a.discount ? ', discounts ' + WS.money(a.discount) + ' (' + WS.money(t.disc) + ' on the work here, ' + WS.money(t.discParts) + ' on parts)' : '') + (c && a.labourCost != null ? ', fitter pay ' + WS.money(a.labourCost) : '') + '. '
        : '<b>Does not match Profit and loss</b> (labour ' + WS.money(a.labour) + ', price list work ' + WS.money(a.servicesTotal) + '). Report a problem so it is looked at. ') +
      'An invoice goes to whoever clocked time on its job, split by their time; a job with no time clocked to the technician it was given to. Efficiency is hours sold out of hours paid.' +
      (c ? '' : ' Pay is the owner\'s alone, so it is not shown.') + '</div></div>';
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
      '</tbody></table></div><div class="bz-src" style="margin-top:8px">Due in: unpaid invoices by their due date (overdue ones are not counted again here: ' + WS.money(c.overdueNow) + ' is overdue now). Going out: bills due, the overheads that come out that week and ' +
      (c.avgPay == null ? 'no pay (owner only)' : 'the average weekly fitter pay of the last 4 weeks (' + WS.money(c.avgPay) + ')') + '.' +
      (WS.ohLooseText && WS.ohLooseText() ? ' <span id="bzLoose">' + esc(WS.ohLooseText()) + '</span>' : '') + '</div></div></div>';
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

  /* what goes out in the weeks ahead: the Cash flow forecast's model (overheads, bills, VAT, pay) over 4, 8 and 12 weeks */
  WS.bizOutAhead = function () {
    if (!WS.cfModel) return null;
    var m = WS.cfModel('weeks', WS.day(0), null, 12), W3 = [4, 8, 12];
    function sum(vals, n) { return r2(vals.slice(0, n).reduce(function (s, v) { return s + (v || 0); }, 0)); }
    return { groups: m.out.map(function (g) { return { name: g.name, w: W3.map(function (n) { return sum(g.vals, n); }) }; }),
      out: W3.map(function (n) { return sum(m.totOut, n); }), inn: W3.map(function (n) { return sum(m.totIn, n); }), net: W3.map(function (n) { return sum(m.net, n); }), notes: m.notes };
  };
  function outView() {
    var a = WS.bizOutAhead(); if (!a) return '';
    return '<div class="card"><div class="ch"><h2>Money going out in the weeks ahead</h2><button class="btn alt sm" data-go="cashflow">Open the Cash flow</button></div><div class="tablewrap"><table class="tbl fitsm bz-tbl" id="bzOut"><thead><tr><th></th><th class="num">Next 4 weeks</th><th class="num">Next 8 weeks</th><th class="num">Next 12 weeks</th></tr></thead><tbody>' +
      a.groups.map(function (g) { return '<tr><td>' + esc(g.name) + '</td>' + g.w.map(function (v) { return '<td class="num">' + WS.money(v) + '</td>'; }).join('') + '</tr>'; }).join('') +
      '<tr class="bz-tot"><td>Going out</td>' + a.out.map(function (v) { return '<td class="num">' + WS.money(v) + '</td>'; }).join('') + '</tr>' +
      '<tr><td>Coming in<div class="bz-src">Invoices not paid yet by their due date, and money in typed on the Cash flow.</div></td>' + a.inn.map(function (v) { return '<td class="num">' + WS.money(v) + '</td>'; }).join('') + '</tr>' +
      '<tr class="bz-tot"><td>Net</td>' + a.net.map(function (v) { return '<td class="num' + (v < 0 ? ' bz-neg' : '') + '">' + WS.money(v) + '</td>'; }).join('') + '</tr>' +
      '</tbody></table></div><div class="bz-src" style="margin-top:8px">With VAT, as it leaves the bank: your overheads on the day each one comes out, bills due, the VAT expected for the quarter (less the VAT on VAT-able overheads and bills) and pay from Fitter pay. The same figures as the Cash flow screen.' +
      (a.notes.length ? ' ' + esc(a.notes.join(' ')) : '') + '</div></div>';
  }

  /* ---------------- months: trends, customers coming back, recurring revenue ---------------- */
  var MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  function ymOf(d) { return String(d || '').slice(0, 7); }
  function ymAdd(ym, n) { var d = new Date(+ym.slice(0, 4), +ym.slice(5, 7) - 1 + n, 1); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0'); }
  function ymFrom(ym) { return ym + '-01'; }
  function ymTo(ym) { return iso(new Date(+ym.slice(0, 4), +ym.slice(5, 7), 0)); }
  function ymLabel(ym, long) { return MON[+ym.slice(5, 7) - 1] + (long ? ' ' + ym.slice(0, 4) : ''); }
  function keysOf(o) { return Object.keys(o); }
  /* who bought what in each month: { 'YYYY-MM': { customerKey: net } } */
  function spendByMonth() {
    var by = {};
    invs().forEach(function (i) { var m = ymOf(i.date), k = custKey(i); if (!m || !k) return; var b = by[m] || (by[m] = {}); b[k] = (b[k] || 0) + (+i.net || 0); });
    return by;
  }
  function activeIn(by, m0, m1) { var s = {}; for (var m = m0; m <= m1; m = ymAdd(m, 1)) keysOf(by[m] || {}).forEach(function (k) { s[k] = 1; }); return s; }

  /* the headline figures for any dates (the Overview tiles) */
  WS.bizStats = function (from, to) {
    var list = invIn(from, to), o = { from: from, to: to, n: list.length, revenue: 0, partsCost: 0, partsEst: 0, partsSold: 0, partsNoCost: 0, jobs: {}, cust: {} };
    list.forEach(function (i) {
      o.revenue += +i.net || 0; o.partsSold += +i.partsNet || 0; o.jobs[i.jobId || i.id] = 1; var k = custKey(i); if (k) o.cust[k] = 1;
      (i.parts || []).forEach(function (p) { if (+p.cost > 0) o.partsCost += +p.cost * (+p.qty || 1); else o.partsNoCost++; });
      if (i.fromXero) { o.partsCost += i.partsCostEst || 0; o.partsEst += i.partsCostEst || 0; }
    });
    var lc = labourCost(from, to), by = spendByMonth(), before = activeIn(by, ymAdd(ymOf(from), -12), ymAdd(ymOf(from), -1));
    var act = keysOf(o.cust), rep = act.filter(function (k) { return before[k]; }).length;
    o.revenue = r2(o.revenue); o.partsCost = r2(o.partsCost); o.partsEst = r2(o.partsEst); o.partsSold = r2(o.partsSold);
    o.jobsN = keysOf(o.jobs).length; o.avg = o.jobsN ? r2(o.revenue / o.jobsN) : null;
    o.labourCost = lc.total; o.labourNeeds = lc.needs;
    o.gross = o.n && lc.total != null ? r2(o.revenue - o.partsCost - lc.total) : null;
    o.margin = o.gross != null ? pct(o.gross, o.revenue) : null;
    o.partsPct = o.revenue > 0 ? pct(o.partsCost, o.revenue) : null;
    o.active = act.length; o.repeat = rep; o.repeatPct = act.length ? pct(rep, act.length) : null;
    delete o.jobs; delete o.cust;
    return o;
  };

  /* month by month for the trend charts: the last n months, this one so far */
  WS.bizMonths = function (n) {
    n = n || 12;
    var cur = ymOf(WS.day(0)), by = spendByMonth(), out = [];
    for (var k = n - 1; k >= 0; k--) {
      var m = ymAdd(cur, -k), s = WS.bizStats(ymFrom(m), ymTo(m));
      var now = by[m] || {}, prior3 = activeIn(by, ymAdd(m, -3), ymAdd(m, -1)), prior12 = activeIn(by, ymAdd(m, -12), ymAdd(m, -1));
      var act = keysOf(now), base = keysOf(prior3);
      // lost this month: their last work was 3 months ago, nothing since (each customer counted once, the month they go)
      var lost = keysOf(by[ymAdd(m, -3)] || {}).filter(function (c) { return !(by[ymAdd(m, -2)] || {})[c] && !(by[ymAdd(m, -1)] || {})[c] && !now[c]; }).length;
      out.push({ ym: m, label: ymLabel(m), long: ymLabel(m, true), running: m === cur, revenue: s.revenue, gross: s.gross, margin: s.margin, partsCost: s.partsCost, partsPct: s.partsPct, partsEst: s.partsEst,
        jobs: s.jobsN, avg: s.avg, n: s.n, active: act.length, repeat: act.filter(function (c) { return prior12[c]; }).length, newC: act.filter(function (c) { return !prior12[c]; }).length, lost: lost,
        // a month still running has had too little time for customers to come back: no figure until it is over
        retention: base.length && m !== cur ? pct(base.filter(function (c) { return now[c]; }).length, base.length) : null, retBase: base.length, labourNeeds: s.labourNeeds });
    }
    return out;
  };

  /* regulars who have gone quiet: work on 3 or more days in the last 6 months, nothing for 6 weeks or more, nothing booked */
  WS.bizSlipping = function () {
    var T = WS.day(0), since = add(T, -183), seen = {}, spend = {}, names = {};
    function visit(k, d) { if (!k || !d) return; (seen[k] = seen[k] || {})[d] = 1; }
    invs().forEach(function (i) { var k = custKey(i), d = String(i.date || '').slice(0, 10); if (k && i.contactName) names[k] = i.contactName; visit(k, d); if (d >= since) spend[k] = (spend[k] || 0) + (+i.net || 0); });
    WS.state.jobs.forEach(function (j) { if ((j.status === 'done' || j.status === 'qc') && j.operatorId && j.date && j.date <= T) visit(j.operatorId, j.date); });
    var booked = {}; WS.state.jobs.forEach(function (j) { if (j.operatorId && j.date >= T && !/^(done|cancelled)$/.test(j.status || '')) booked[j.operatorId] = 1; });
    return keysOf(seen).map(function (k) {
      var ds = keysOf(seen[k]).sort(), recent = ds.filter(function (d) { return d >= since; }), last = ds[ds.length - 1];
      var gaps = []; for (var x = 1; x < recent.length; x++) gaps.push(WS.daysBetween(recent[x - 1], recent[x]));
      return { id: k, name: opName(k), last: last, days: WS.daysBetween(last, T), visits: recent.length, gap: gaps.length ? Math.round(gaps.reduce(function (s, g) { return s + g; }, 0) / gaps.length) : null,
        spend: r2(spend[k] || 0), booked: !!booked[k], matched: !!WS.operator(k) };
    }).filter(function (c) { return c.visits >= 3 && c.days >= 42 && !c.booked; })
      .sort(function (a, b) { return b.spend - a.spend; });
  };

  /* recurring revenue: each regular customer's monthly spend over the last 6 whole months, recent months counting more */
  WS.bizRecurring = function () {
    var cur = ymOf(WS.day(0)), by = spendByMonth(), months = [], slip = {};
    for (var k = 6; k >= 1; k--) months.push(ymAdd(cur, -k));
    WS.bizSlipping().forEach(function (c) { slip[c.id] = 1; });
    var dataMonths = months.filter(function (m) { return keysOf(by[m] || {}).length; }).length;
    var who = {}; months.forEach(function (m) { keysOf(by[m] || {}).forEach(function (c) { who[c] = 1; }); });
    var regs = keysOf(who).map(function (c) {
      var s = months.map(function (m) { return +((by[m] || {})[c] || 0); }), inMonths = s.filter(function (v) { return v > 0; }).length;
      var avg6 = s.reduce(function (t, v) { return t + v; }, 0) / 6, avg3 = (s[3] + s[4] + s[5]) / 3;
      var w = s.reduce(function (t, v, i) { return t + v * (i + 1); }, 0) / 21;   // weights 1 to 6, the latest month counts six times the oldest
      return { id: c, name: opName(c), months: inMonths, avg6: r2(avg6), avg3: r2(avg3), likely: r2(w), low: slip[c] ? 0 : r2(Math.min(avg3, avg6)), high: r2(Math.max(avg3, avg6)), slipping: !!slip[c] };
    }).filter(function (r) { return r.months >= 3; }).sort(function (a, b) { return b.likely - a.likely; });
    var sum = function (k) { return r2(regs.reduce(function (t, r) { return t + r[k]; }, 0)); };
    var next = [1, 2, 3].map(function (i) { return ymLabel(ymAdd(cur, i), true); });
    var needs = [];
    if (dataMonths < 3) needs.push('at least 3 whole months of invoices (there ' + (dataMonths === 1 ? 'is 1' : 'are ' + dataMonths) + ' in the last 6)');
    return { regulars: regs, monthly: { low: sum('low'), likely: sum('likely'), high: sum('high') }, months: months.map(function (m) { return ymLabel(m, true); }), next: next, dataMonths: dataMonths, needs: needs };
  };

  /* ---------------- charts: inline SVG, no libraries; every mark has a tooltip and the figures are in a table ---------------- */
  function niceMax(v) { if (!(v > 0)) return 1; var p = Math.pow(10, Math.floor(Math.log(v) / Math.LN10)), f = v / p; return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 2.5 ? 2.5 : f <= 5 ? 5 : 10) * p; }
  function tick(v, kind) {
    if (kind === 'pct') return Math.round(v) + '%';
    if (kind === 'n') return String(Math.round(v));
    var a = Math.abs(v), s = v < 0 ? '-' : '';
    return s + '£' + (a >= 10000 ? Math.round(a / 1000) + 'K' : Math.round(a).toLocaleString('en-GB'));
  }
  function fmt(v, kind) { return v == null ? 'no figure' : kind === 'pct' ? v + '%' : kind === 'n' ? String(v) : WS.money(v); }
  function chartW(half) {
    var v = document.getElementById('view'), w = v && v.clientWidth ? v.clientWidth : 760;
    var inner = Math.max(260, Math.min(1000, w - (w < 600 ? 62 : 84)));
    return half && w >= 900 ? Math.floor((inner - 16) / 2) : inner;
  }
  function barPath(x, yb, yt, w) {
    var h = Math.abs(yb - yt); if (h < 0.5) return '';
    var r = Math.min(4, w / 2, h), up = yt < yb, e = up ? yt + r : yt - r;
    return 'M' + x + ',' + yb + 'V' + e + 'Q' + x + ',' + yt + ' ' + (x + r) + ',' + yt + 'H' + (x + w - r) + 'Q' + (x + w) + ',' + yt + ' ' + (x + w) + ',' + e + 'V' + yb + 'Z';
  }
  function legend(series) {
    if (series.length < 2) return '';
    return '<div class="bz-leg">' + series.map(function (s) { return '<span><i class="bz-sw ' + s.cls + '"></i>' + esc(s.name) + '</span>'; }).join('') + '</div>';
  }
  function figures(labels, series, kinds) {
    return '<details class="bz-fig"><summary>See the figures</summary><div class="tablewrap"><table class="tbl fitsm"><thead><tr><th></th>' + series.map(function (s) { return '<th class="num">' + esc(s.name) + '</th>'; }).join('') + '</tr></thead><tbody>' +
      labels.map(function (l, i) { return '<tr><td>' + esc(l) + '</td>' + series.map(function (s, k) { return '<td class="num">' + esc(fmt(s.values[i], (kinds || [])[k] || s.kind)) + '</td>'; }).join('') + '</tr>'; }).join('') + '</tbody></table></div></details>';
  }
  /* columns: one or more series per month, grouped, from one baseline (below it for a loss) */
  function colChart(o) {
    var W = o.w, H = o.h || 190, L = 48, R = 6, T0 = 10, B0 = 24, n = o.labels.length, S = o.series;
    var vals = []; S.forEach(function (s) { s.values.forEach(function (v) { if (v != null) vals.push(+v); }); });
    var hi = niceMax(Math.max.apply(null, vals.concat([0]))), lo = Math.min.apply(null, vals.concat([0])); lo = lo < 0 ? -niceMax(-lo) : 0;
    var y = function (v) { return T0 + (hi - v) / (hi - lo) * (H - T0 - B0); };
    var slot = (W - L - R) / n, g = S.length, bw = Math.max(3, Math.min(24, (slot * 0.72 - 2 * (g - 1)) / g)), every = slot < 30 ? 2 : 1;
    var out = '<svg class="bz-svg" width="' + W + '" height="' + H + '" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="' + esc(o.title) + '">';
    var nt = Math.abs(hi - lo) >= 10000 && ((hi - lo) / 4) % 1000 ? 5 : 4;   // clean steps: 0, 10K, 20K rather than 13K, 25K
    for (var t = 0; t <= nt; t++) { var v = lo + (hi - lo) * t / nt, yy = Math.round(y(v)) + 0.5; out += '<line class="bz-grid" x1="' + L + '" x2="' + (W - R) + '" y1="' + yy + '" y2="' + yy + '"/><text class="bz-ax" x="' + (L - 6) + '" y="' + (yy + 4) + '" text-anchor="end">' + esc(tick(v, o.kind)) + '</text>'; }
    if (lo < 0) { var y0 = Math.round(y(0)) + 0.5; out += '<line class="bz-base" x1="' + L + '" x2="' + (W - R) + '" y1="' + y0 + '" y2="' + y0 + '"/>'; }
    o.labels.forEach(function (lab, i) {
      var x0 = L + i * slot + (slot - (bw * g + 2 * (g - 1))) / 2, part = o.partial && i === n - 1;
      S.forEach(function (s, k) { var v = s.values[i]; if (v == null) return; out += '<path class="bz-bar ' + s.cls + (part ? ' bz-part' : '') + '" d="' + barPath(x0 + k * (bw + 2), y(0), y(+v), bw) + '"/>'; });
      if (i % every === (n - 1) % every) out += '<text class="bz-ax" x="' + (L + i * slot + slot / 2) + '" y="' + (H - 7) + '" text-anchor="middle">' + esc(lab) + (part ? '*' : '') + '</text>';
      out += '<rect class="bz-hit" x="' + (L + i * slot) + '" y="' + T0 + '" width="' + slot + '" height="' + (H - T0 - B0) + '" data-tip="' + esc((o.tipLabels ? o.tipLabels[i] : lab) + (part ? ' (so far)' : '') + ': ' + S.map(function (s) { return s.name + ' ' + fmt(s.values[i], o.kind); }).join(', ') + (o.tipExtra ? o.tipExtra(i) : '')) + '"/>';
    });
    return '<div class="bz-viz">' + legend(S) + out + '</svg>' + (o.partial ? '<div class="bz-note">* this month so far</div>' : '') + figures(o.tipLabels || o.labels, S.map(function (s) { return { name: s.name, values: s.values, kind: o.kind }; })) + '</div>';
  }
  /* a line, one series (a percentage over the months): gaps where there is no figure, the latest point labelled */
  function lineChart(o) {
    var W = o.w, H = o.h || 130, L = 48, R = 40, T0 = 12, B0 = 24, n = o.labels.length, vals = o.values;
    var hi = o.max || 100, lo = 0, y = function (v) { return T0 + (hi - v) / (hi - lo) * (H - T0 - B0); };
    var slot = (W - L - R) / n, x = function (i) { return L + i * slot + slot / 2; }, every = slot < 30 ? 2 : 1;
    var out = '<svg class="bz-svg" width="' + W + '" height="' + H + '" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="' + esc(o.title) + '">';
    [0, 50, 100].forEach(function (v) { var yy = Math.round(y(v)) + 0.5; out += '<line class="bz-grid" x1="' + L + '" x2="' + (W - R) + '" y1="' + yy + '" y2="' + yy + '"/><text class="bz-ax" x="' + (L - 6) + '" y="' + (yy + 4) + '" text-anchor="end">' + v + '%</text>'; });
    var d = '', on = false, last = -1;
    vals.forEach(function (v, i) { if (v == null) { on = false; return; } d += (on ? 'L' : 'M') + x(i).toFixed(1) + ',' + y(Math.max(lo, Math.min(hi, v))).toFixed(1); on = true; last = i; });
    if (d) out += '<path class="bz-line ' + (o.cls || 's1') + '" d="' + d + '"/>';
    vals.forEach(function (v, i) { if (v != null && (i === last || vals[i - 1] == null && vals[i + 1] == null)) out += '<circle class="bz-dot ' + (o.cls || 's1') + '" cx="' + x(i).toFixed(1) + '" cy="' + y(Math.max(lo, Math.min(hi, v))).toFixed(1) + '" r="4"/>'; });
    if (last >= 0) out += '<text class="bz-val" x="' + (x(last) + 8) + '" y="' + (y(vals[last]) + 4) + '">' + esc(vals[last] + '%') + '</text>';
    o.labels.forEach(function (lab, i) {
      if (i % every === (n - 1) % every) out += '<text class="bz-ax" x="' + x(i) + '" y="' + (H - 7) + '" text-anchor="middle">' + esc(lab) + (o.partial && i === n - 1 ? '*' : '') + '</text>';
      out += '<rect class="bz-hit" x="' + (L + i * slot) + '" y="' + T0 + '" width="' + slot + '" height="' + (H - T0 - B0) + '" data-tip="' + esc((o.tipLabels ? o.tipLabels[i] : lab) + ': ' + o.name + ' ' + fmt(vals[i], 'pct') + (o.tipExtra ? o.tipExtra(i) : '')) + '"/>';
    });
    return '<div class="bz-viz">' + out + '</svg>' + figures(o.tipLabels || o.labels, [{ name: o.name, values: vals, kind: 'pct' }]) + '</div>';
  }
  /* bars across: the top customers, name above its bar */
  function hbar(o) {
    var W = o.w, rowH = 34, H = o.items.length * rowH + 4, max = niceMax(Math.max.apply(null, o.items.map(function (x) { return x.value; }).concat([0])));
    var out = '<svg class="bz-svg" width="' + W + '" height="' + H + '" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="' + esc(o.title) + '">';
    o.items.forEach(function (it, i) {
      var y0 = i * rowH, bw = Math.max(2, (W - 4) * it.value / max), nm = String(it.label); if (nm.length > 44) nm = nm.slice(0, 42) + '…';
      out += '<text class="bz-lab" x="0" y="' + (y0 + 13) + '">' + esc(nm) + '</text><text class="bz-val" x="' + W + '" y="' + (y0 + 13) + '" text-anchor="end">' + esc(WS.money(it.value)) + '</text>' +
        '<path class="bz-bar s1" d="' + barH(0, y0 + 19, bw, 9) + '"/>' +
        '<rect class="bz-hit" x="0" y="' + y0 + '" width="' + W + '" height="' + rowH + '" data-tip="' + esc(it.tip || (it.label + ': ' + WS.money(it.value))) + '"/>';
    });
    return '<div class="bz-viz">' + out + '</svg>' + figures(o.items.map(function (x) { return x.label; }), [{ name: o.name || 'Revenue', values: o.items.map(function (x) { return x.value; }), kind: 'gbp' }]) + '</div>';
  }
  function barH(x, y, w, h) { var r = Math.min(4, h / 2, w); return 'M' + x + ',' + y + 'H' + (x + w - r) + 'Q' + (x + w) + ',' + y + ' ' + (x + w) + ',' + (y + r) + 'V' + (y + h - r) + 'Q' + (x + w) + ',' + (y + h) + ' ' + (x + w - r) + ',' + (y + h) + 'H' + x + 'Z'; }

  /* ---------------- Overview ---------------- */
  function ovPeriod() {
    var T = WS.day(0), cur = ymOf(T), early = +T.slice(8, 10) <= 7, m = early ? ymAdd(cur, -1) : cur;
    var a = { from: ymFrom(m), to: m === cur ? T : ymTo(m), label: early ? 'Last month' : 'This month so far', name: ymLabel(m, true) };
    var pm = ymAdd(m, -1), b = { from: ymFrom(pm), to: ymTo(pm), name: ymLabel(pm, true) };
    if (m === cur) { var p2 = add(b.from, WS.daysBetween(a.from, T)); if (p2 < b.to) b.to = p2; b.cut = true; }
    return { a: a, b: b };
  }
  function tile(label, val, src, foot, need, cls) { return box(label, val, src, cls || '', foot, need); }
  function ovView() {
    var P = ovPeriod(), a = WS.bizStats(P.a.from, P.a.to), b = WS.bizStats(P.b.from, P.b.to), M = WS.bizMonths(12);
    var on = ' on ' + P.b.name + (P.b.cut ? ' (same point)' : ''), noInv = a.n ? '' : 'invoices', needs = [];
    if (!M.some(function (m) { return m.n; })) needs.push('invoices: none in the last 12 months' + ((WS.state.xero_sales || []).length ? '' : ' (invoices made in Xero come in once reading sales from Xero is switched on)'));
    if (a.n && a.gross == null) needs.push(a.labourNeeds || 'fitter pay');
    if (a.partsEst) needs.push('note: ' + WS.money(a.partsEst) + ' of the parts cost is estimated from your markup (Xero does not hold what parts cost)');
    var labels = M.map(function (m) { return m.label; }), longs = M.map(function (m) { return m.long; }), part = M.length && M[M.length - 1].running;
    var tipM = function (i) { var m = M[i]; return m.margin == null ? '' : ', margin ' + m.margin + '%'; };
    return '<div class="muted sm" style="margin:-4px 0 12px">' + esc(P.a.label + ' (' + WS.dateUK(P.a.from) + ' to ' + WS.dateUK(P.a.to) + ') against ' + P.b.name + (P.b.cut ? ' to the same point' : '')) + '.</div>' + needsBox(needs) +
      '<div class="grid g4 bz-grid">' +
      tile('Revenue', money(a.revenue), SRC.revenue, chg(change(a.revenue, b.revenue)) + on, noInv) +
      tile('Gross profit', money(a.gross), SRC.gross, chg(change(a.gross, b.gross)) + on, a.gross == null ? (noInv || a.labourNeeds) : '', a.gross < 0 ? 'bad' : 'ok') +
      tile('Margin', a.margin == null ? '-' : a.margin + '%', 'Gross profit out of revenue.', b.margin == null ? '' : 'was ' + b.margin + '%' , a.margin == null ? (noInv || 'gross profit first') : '') +
      tile('Parts spend', money(a.partsCost), 'Parts sold, at what they cost (Xero ones worked back from your markup).', a.partsPct == null ? '' : a.partsPct + '% of revenue · ' + chg(change(a.partsCost, b.partsCost), false) + on, noInv) +
      tile('Jobs', String(a.jobsN), 'Jobs invoiced (each Xero invoice counts as one).', chg(change(a.jobsN, b.jobsN)) + on, noInv) +
      tile('Average job', money(a.avg), 'Revenue out of jobs invoiced.', chg(change(a.avg, b.avg)) + on, noInv) +
      tile('Active customers', String(a.active), 'Customers invoiced in the period.', chg(change(a.active, b.active)) + on, noInv) +
      tile('Repeat customers', a.repeatPct == null ? '-' : a.repeatPct + '%', 'Customers this period who had work in the 12 months before.', a.repeat + ' of ' + a.active, noInv) +
      '</div>' +
      '<div class="card"><div class="ch"><h2>Revenue and gross profit, 12 months</h2></div>' +
      colChart({ w: chartW(), h: 210, title: 'Revenue and gross profit by month', labels: labels, tipLabels: longs, kind: 'gbp', partial: part, tipExtra: tipM,
        series: [{ name: 'Revenue', cls: 's1', values: M.map(function (m) { return m.n ? m.revenue : null; }) }, { name: 'Gross profit', cls: 's2', values: M.map(function (m) { return m.gross; }) }] }) +
      '<h3 class="bz-h3">Margin</h3>' +
      lineChart({ w: chartW(), h: 120, title: 'Margin by month', name: 'Margin', labels: labels, tipLabels: longs, partial: part, values: M.map(function (m) { return m.margin; }) }) +
      '<div class="bz-src">Revenue: ' + esc(SRC.revenue) + ' Gross profit: ' + esc(SRC.gross) + ' Margin, on its own scale under the columns: gross profit out of revenue. Hover or tap a month for its figures.</div></div>' +
      '<div class="grid g2 bz-two"><div class="card"><div class="ch"><h2>Parts spend, at cost</h2></div>' +
      colChart({ w: chartW(true), h: 180, title: 'Parts spend at cost by month', labels: labels, tipLabels: longs, kind: 'gbp', partial: part,
        tipExtra: function (i) { return M[i].partsPct == null ? '' : ', ' + M[i].partsPct + '% of revenue'; },
        series: [{ name: 'Parts at cost', cls: 's1', values: M.map(function (m) { return m.n ? m.partsCost : null; }) }] }) +
      '<div class="bz-src">What the parts sold cost you, by the month invoiced (Xero ones worked back from your markup). As a share of revenue: ' +
      esc(M.filter(function (m) { return m.partsPct != null; }).slice(-3).map(function (m) { return m.label + ' ' + m.partsPct + '%'; }).join(', ') || 'no figures yet') + '.</div></div>' +
      '<div class="card"><div class="ch"><h2>Jobs a month</h2></div>' +
      colChart({ w: chartW(true), h: 180, title: 'Jobs invoiced by month', labels: labels, tipLabels: longs, kind: 'n', partial: part,
        tipExtra: function (i) { return M[i].avg == null ? '' : ', average job ' + WS.money(M[i].avg); },
        series: [{ name: 'Jobs', cls: 's1', values: M.map(function (m) { return m.jobs; }) }] }) +
      '<div class="bz-src">Jobs invoiced in the month (each Xero invoice counts as one).</div></div></div>';
  }

  /* ---------------- Customers: the extras (top, coming back, slipping) ---------------- */
  function custExtras() {
    var T = WS.day(0), lm = ymAdd(ymOf(T), -1), top = WS.bizCustomers(ymFrom(lm), ymTo(lm)).rows.filter(function (r) { return r.revenue > 0; }).slice(0, 8);
    var M = WS.bizMonths(12), labels = M.map(function (m) { return m.label; }), longs = M.map(function (m) { return m.long; }), part = M.length && M[M.length - 1].running;
    var last = M[M.length - 2] || {}, slip = WS.bizSlipping();
    return '<div class="grid g2 bz-two"><div class="card"><div class="ch"><h2>Top customers, ' + esc(ymLabel(lm, true)) + '</h2></div>' +
      (top.length ? hbar({ w: chartW(true), title: 'Top customers last month by revenue', items: top.map(function (r) { return { label: r.name, value: r.revenue, tip: r.name + ': ' + WS.money(r.revenue) + ', ' + r.jobs + ' job' + (r.jobs === 1 ? '' : 's') }; }) })
        : needsBox(['invoices from ' + ymLabel(lm, true)])) +
      '<div class="bz-src">Revenue before VAT from each customer\'s invoices last month, ours and Xero\'s.</div></div>' +
      '<div class="card"><div class="ch"><h2>Coming back</h2></div>' +
      '<div class="grid g2" style="margin-bottom:10px">' + box('Retention, ' + (last.long || ''), last.retention == null ? '-' : last.retention + '%', 'Customers with work in the 3 months before who came back that month.', last.retBase ? 'of ' + last.retBase + ' customers' : '', last.retention == null ? 'invoices from the months before' : '') +
      box('Slipping', String(slip.length), 'Regulars (work on 3 or more days in the last 6 months) with nothing for 6 weeks or more and nothing booked.', slip.length ? 'listed below' : 'none', '') + '</div>' +
      lineChart({ w: chartW(true), h: 120, title: 'Retention by month', name: 'Retention', labels: labels, tipLabels: longs, partial: part, values: M.map(function (m) { return m.retention; }),
        tipExtra: function (i) { return M[i].retBase ? ' of ' + M[i].retBase : ''; } }) +
      '<div class="bz-src">Each month: customers who had work in the 3 months before, and how many of them came back that month.</div></div></div>' +
      '<div class="card"><div class="ch"><h2>Repeat, new and lost customers</h2></div>' +
      colChart({ w: chartW(), h: 190, title: 'Repeat, new and lost customers by month', labels: labels, tipLabels: longs, kind: 'n', partial: part,
        series: [{ name: 'Repeat', cls: 's1', values: M.map(function (m) { return m.repeat; }) }, { name: 'New', cls: 's2', values: M.map(function (m) { return m.newC; }) }, { name: 'Lost', cls: 's3', values: M.map(function (m) { return m.lost; }) }] }) +
      '<div class="bz-src">Repeat: had work in the 12 months before. New: no work in the 12 months before. Lost: their last work was 3 months ago, nothing since (counted once, the month they go).</div></div>' +
      '<div class="card"><div class="ch"><h2>Slipping regulars</h2><span class="muted sm right">' + slip.length + '</span></div>' +
      (slip.length ? '<div class="tablewrap"><table class="tbl fitsm" id="bzSlip"><thead><tr><th>Customer</th><th class="num">Last work</th><th class="num hide-sm">Usually every</th><th class="num hide-sm">Last 6 months</th><th></th></tr></thead><tbody>' +
        slip.map(function (c) {
          return '<tr><td class="b">' + esc(c.name) + '<div class="only-sm muted sm">' + (c.gap ? 'usually every ' + c.gap + ' days, ' : '') + WS.money(c.spend) + ' in 6 months</div></td>' +
            '<td class="num">' + c.days + ' days ago<div class="muted sm">' + esc(WS.dateUK(c.last)) + '</div></td><td class="num hide-sm">' + (c.gap ? c.gap + ' days' : '-') + '</td><td class="num hide-sm">' + WS.money(c.spend) + '</td>' +
            '<td class="num">' + (c.matched ? '<button class="btn alt sm" data-bzcontact="' + esc(c.id) + '">Contact</button>' : '<span class="muted sm">Xero only</span>') + '</td></tr>';
        }).join('') + '</tbody></table></div>' : empty('No regulars have gone quiet.')) +
      '<div class="bz-src" style="margin-top:8px">Regulars with work on 3 or more days in the last 6 months, nothing for 6 weeks or more and nothing booked. Contact opens the usual send box: your own email or WhatsApp, nothing sends by itself.</div></div>';
  }

  /* ---------------- Forecast: recurring revenue with a range ---------------- */
  function recurringCard() {
    var R = WS.bizRecurring(), m = R.monthly;
    return '<div class="card" id="bzRec"><div class="ch"><h2>Recurring revenue, the next 3 months</h2></div>' + needsBox(R.needs) +
      (R.needs.length ? '' : '<div class="tablewrap"><table class="tbl fitsm"><thead><tr><th></th><th class="num">Low</th><th class="num">Likely</th><th class="num">High</th></tr></thead><tbody>' +
        R.next.map(function (n) { return '<tr><td>' + esc(n) + '</td><td class="num">' + WS.money(m.low) + '</td><td class="num b">' + WS.money(m.likely) + '</td><td class="num">' + WS.money(m.high) + '</td></tr>'; }).join('') +
        '<tr class="bz-tot"><td>3 months</td><td class="num">' + WS.money(m.low * 3) + '</td><td class="num">' + WS.money(m.likely * 3) + '</td><td class="num">' + WS.money(m.high * 3) + '</td></tr></tbody></table></div>' +
        '<details class="bz-fig"><summary>The ' + R.regulars.length + ' regular customers behind it</summary><div class="tablewrap"><table class="tbl fitsm"><thead><tr><th>Customer</th><th class="num">Months with work</th><th class="num">Likely a month</th><th class="num hide-sm">Low</th><th class="num hide-sm">High</th></tr></thead><tbody>' +
        R.regulars.map(function (r) { return '<tr><td>' + esc(r.name) + (r.slipping ? ' <span class="pill warn">slipping</span>' : '') + '</td><td class="num">' + r.months + ' of 6</td><td class="num">' + WS.money(r.likely) + '</td><td class="num hide-sm">' + WS.money(r.low) + '</td><td class="num hide-sm">' + WS.money(r.high) + '</td></tr>'; }).join('') +
        '</tbody></table></div></details>') +
      '<div class="bz-src" style="margin-top:8px"><b>How it is worked out:</b> a regular is a customer with work in at least 3 of the last 6 whole months (' + esc(R.months[0] + ' to ' + R.months[5]) + '). ' +
      'Likely: each regular\'s average a month, with recent months counting more (the latest month six times the oldest), added up. ' +
      'Low: each regular\'s lower of their 3 month and 6 month average, and nothing from any regular who is slipping. High: the higher of the two. ' +
      'Before VAT. Customers who only come now and then are not in it, so this is the floor of what comes in, not all of it.</div></div>';
  }

  S.business = function () {
    if (!WS.canBusiness()) return head('Business', '') + '<div class="card">' + empty('Business is for the owner and people with See money ticked.') + '</div>';
    var t = TABS.some(function (x) { return x[0] === B.tab; }) ? B.tab : 'ov';
    var inner = t === 'ov' ? ovView() : t === 'tech' ? techView() : t === 'cust' ? custView() + custExtras() : t === 'cash' ? cashView() : t === 'fc' ? recurringCard() + fcView() + outView() : t === 'oh' ? (WS.ohView ? WS.ohView() : '') : plView();
    return head('Business', 'Profit, customers, cashflow and what is coming. Every figure says where it comes from.', '<button class="btn alt sm" id="bzCsv">Download</button>') +
      '<div class="bz-tabs" role="tablist">' + TABS.map(function (x) { return '<button type="button" role="tab" aria-selected="' + (x[0] === t) + '" class="btn ' + (x[0] === t ? '' : 'alt ') + 'sm" data-bzt="' + x[0] + '">' + x[1] + '</button>'; }).join('') + '</div>' +
      '<div class="bz-body" data-bztab="' + t + '">' + inner + '</div>';
  };

  /* ---------------- downloads ---------------- */
  function csvRows() {
    var t = B.tab, r = curRange(), p = WS.bizPrev(B.per, r), rows = [[(WS.state.settings || {}).name || 'Business'], []];
    if (t === 'ov') {
      var M = WS.bizMonths(12);
      rows.push(['Month by month, the last 12 months (this month so far)'], [], ['Month', 'Revenue', 'Gross profit', 'Margin %', 'Parts at cost', 'Parts % of revenue', 'Jobs', 'Average job', 'Active customers', 'Repeat', 'New', 'Lost', 'Retention %']);
      M.forEach(function (m) { rows.push([m.long + (m.running ? ' (so far)' : ''), m.revenue, m.gross == null ? '' : m.gross, m.margin == null ? '' : m.margin, m.partsCost, m.partsPct == null ? '' : m.partsPct, m.jobs, m.avg == null ? '' : m.avg, m.active, m.repeat, m.newC, m.lost, m.retention == null ? '' : m.retention]); });
    } else if (t === 'pl') {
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
    } else if (t === 'oh') {
      rows.push(['Overheads'], [], ['What it is', 'How often', 'Day or date', 'Amount', 'VAT-able', 'Category', 'Until', 'In profit and loss']);
      WS.ohRows().forEach(function (x) { rows.push([x.name, (WS.OH_FREQ.filter(function (f) { return f[0] === x.freq; })[0] || ['', x.freq])[1], x.freq === 'monthly' ? (x.day === 'last' ? 'Last day' : x.day) : x.freq === 'asandwhen' ? 'No set date' : x.date || '', r2(x.amount), x.vat ? 'Yes' : 'No', x.cat, x.end || '', WS.ohInPL(x) ? 'Yes' : 'No, ' + WS.ohWhyNotPL(x)]); });
      rows.push([], ['A month in profit and loss (before VAT)', overheadsMonthly() == null ? '' : overheadsMonthly()]);
    } else if (t === 'tech') {
      var e2 = soFar(r), tq = WS.bizTech(e2.from, e2.to), cc = tq.canCost;
      rows.push(['Per technician', e2.from, e2.to], [], ['Technician', 'Invoices', 'Hours paid', 'Hours sold', 'Efficiency %', 'Labour sold', 'Price list work', 'Discounts', 'Sold'].concat(cc ? ['Pay', 'Difference'] : []));
      tq.rows.concat([Object.assign({ name: 'All technicians' }, tq.total)]).forEach(function (x) {
        rows.push([x.name, x.n, x.paidH, x.soldH, x.eff == null ? '' : x.eff, x.labour, x.services, x.disc ? -x.disc : 0, x.sold].concat(cc ? [x.payMissing ? 'No pay rate' : x.cost == null ? '' : x.cost, x.diff == null ? '' : x.diff] : []));
      });
      rows.push([], ['Before VAT. Sold is after the contract discounts on the work. The same invoices as Profit and loss for these dates.' + (cc ? '' : ' Pay is the owner\'s alone, so it is not in this download.')]);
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
    document.querySelectorAll('[data-bzt]').forEach(function (b) {
      b.onclick = function () {
        if (B.tab === 'oh' && b.dataset.bzt !== 'oh' && O.ohEdit && O.ohEdit.source !== 'sheet' && O.ohEdit.source !== 'suggest') O.ohEdit = null;   // rows changed and not saved are not kept when you go to another tab (a loaded sheet is)
        B.tab = b.dataset.bzt; O.render(); window.scrollTo(0, 0);
      };
    });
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
    if (B.tab === 'oh' && WS.ohWire) WS.ohWire();
    $('bzCsv').onclick = function () {
      var r = curRange(), nm = { ov: 'business-overview', pl: 'profit-and-loss', oh: 'overheads', tech: 'per-technician', cust: 'customer-spend', cash: 'cashflow', fc: 'revenue-forecast' }[B.tab] || 'business';
      WS.download(nm + '-' + (B.tab === 'pl' || B.tab === 'cust' || B.tab === 'tech' ? r.from + '-to-' + r.to : WS.day(0)) + '.csv', WS.csv(csvRows()));
    };
    // chart tooltips: hover with a mouse, tap on a phone
    var tipEl = $('bzTip'); if (!tipEl) { tipEl = WS.el('div', 'bz-tipbox'); tipEl.id = 'bzTip'; tipEl.setAttribute('role', 'status'); document.body.appendChild(tipEl); }
    var hideTip = function () { tipEl.style.display = 'none'; document.querySelectorAll('.bz-hit.on').forEach(function (h) { h.classList.remove('on'); }); };
    var showTip = function (h, ev) {
      document.querySelectorAll('.bz-hit.on').forEach(function (x) { x.classList.remove('on'); }); h.classList.add('on');
      tipEl.textContent = h.getAttribute('data-tip'); tipEl.style.display = 'block';
      var r = h.getBoundingClientRect(), tw = tipEl.offsetWidth, x = (ev && ev.clientX) || (r.left + r.width / 2);
      tipEl.style.left = Math.max(8, Math.min(window.innerWidth - tw - 8, x - tw / 2)) + 'px';
      tipEl.style.top = Math.max(8, r.top - tipEl.offsetHeight - 8) + 'px';
    };
    hideTip();
    document.querySelectorAll('.bz-viz .bz-hit').forEach(function (h) {
      h.addEventListener('pointerenter', function (e) { if (e.pointerType === 'mouse') showTip(h, e); });
      h.addEventListener('pointermove', function (e) { if (e.pointerType === 'mouse') showTip(h, e); });
      h.addEventListener('pointerleave', function (e) { if (e.pointerType === 'mouse') hideTip(); });
      var kind = '';
      h.addEventListener('pointerdown', function (e) { kind = e.pointerType; });
      // a mouse click keeps it showing (hover already did); a finger tap shows it, a second tap hides it
      h.addEventListener('click', function (e) { e.stopPropagation(); if (kind !== 'mouse' && h.classList.contains('on') && tipEl.style.display === 'block') hideTip(); else showTip(h, e); });
    });
    if (!O._bzTipWired) { O._bzTipWired = true; document.addEventListener('click', function () { var t0 = $('bzTip'); if (t0) t0.style.display = 'none'; }); window.addEventListener('scroll', function () { var t0 = $('bzTip'); if (t0) t0.style.display = 'none'; }, { passive: true }); }
    // the charts are drawn to the screen's width: drawn again when it changes (a phone turned round)
    if (!O._bzResize) { O._bzResize = true; var rw = window.innerWidth, rt = null; window.addEventListener('resize', function () { clearTimeout(rt); rt = setTimeout(function () { if (O.screen === 'business' && Math.abs(window.innerWidth - rw) > 40) { rw = window.innerWidth; O.render(); } }, 250); }); }
    // a slipping regular: the usual send box (their own email or WhatsApp, nothing sends by itself)
    document.querySelectorAll('[data-bzcontact]').forEach(function (b) {
      b.onclick = function () {
        var o = WS.operator(b.dataset.bzcontact); if (!o) return;
        var c = WS.bizSlipping().filter(function (x) { return x.id === o.id; })[0] || {}, first = String(o.contact || '').split(' ')[0] || 'there';
        var me0 = me() || {}, sign = ((me0.first || '') + ' ' + (me0.last || '')).trim();
        var body = 'Hi ' + first + ',\n\nWe have not seen your vehicles in for a little while (the last was ' + (c.last ? WS.dateUK(c.last) : 'a few weeks ago') + '). Is there anything due that we can book in for you, inspections, repairs or servicing?\n\nThanks,\n' + (sign || (WS.state.settings.name || ''));
        if (O.sendYourself) O.sendYourself(o, 'Anything we can book in?', body, null, 'Contact ' + (o.contact || o.name));
        else location.href = 'mailto:' + encodeURIComponent(o.email || '') + '?subject=' + encodeURIComponent('Anything we can book in?') + '&body=' + encodeURIComponent(body);
      };
    });
  };

  /* in the menu, after Money (the screen shows only for the owner and See money) */
  if (O.NAV && !O.NAV.some(function (n) { return n.id === 'business'; })) {   // the demo signs in after this loads: the screen itself checks who it is
    var at = -1; O.NAV.forEach(function (n, k) { if (n.id === 'money') at = k; });
    O.NAV.splice(at >= 0 ? at + 1 : O.NAV.length, 0, { id: 'business', name: 'Business', icon: '↗' });
  }
})();
