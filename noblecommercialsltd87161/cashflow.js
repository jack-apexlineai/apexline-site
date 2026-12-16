/* Cash flow forecast (George, 4 Dec, video 60c54209, his weekly cash flow spreadsheet: "all of our direct debits that go out...
   parts... pulling through automatically... the VAT should be pulled through from your system... the wages... and then the ins,
   based on the invoices that we've sent out"). For the owner and people with See money.
   A week by week forecast (13 weeks, or the next 4 quarters), grouped like his sheet: money in, money out, net, and the bank
   balance carried on from an opening balance typed in.
   - Money going out that is typed in is the Overheads list on Business (overheads.js, 6 Dec: one row per outgoing, the day it
     comes out, the amount, VAT-able, the category). Each payment goes in the week of its day. Rows loaded from his spreadsheet
     keep his figures for the weeks the sheet covers, then carry on by the row. Any week can be typed over here.
   - Money coming in that is typed in (ad-hoc customers, cash jobs) is kept here, in settings.cashflow.items.
   - From the system: money in is every unpaid invoice in the week it is due (its due date, or the date plus the customer's
     terms), by customer, with what Xero says is still owed; parts and other bills are the bills in Bills in (from Purchasing,
     typed in, or read from Xero: the same supplier invoice counts once), supplier invoices in Purchasing still to approve, and
     goods in invoices that are not a bill, by when they are due; VAT is the output VAT on our invoices less the VAT on bills,
     goods in, purchases and VAT-able overheads, for each VAT quarter, in the week it is paid (one month and 7 days after the
     quarter ends); wages are each technician's normal week from Fitter pay (weekly staff every week, monthly staff on the
     monthly pay day). Every system line says where it comes from.
   - Nothing counts twice: an overhead payment that is a bill in Bills in is left to the bill; parts rows only top up the parts
     booked in; wages rows for someone on Fitter pay are his sheet's figures inside the sheet's weeks, Fitter pay after.
   - Anything unsure (the VAT quarter, the pay day, the opening balance) is asked at the top.
   Kept in settings.cashflow, which is stored with the money settings (See money only).
   Loaded after overheads.js and business.js, before office3.js (which boots the app). */
(function () {
  var O = WS.O; if (!O || !O.SCREENS) return;
  var $ = WS.$, esc = WS.esc, S = O.SCREENS, W = O.WIRE, head = O.head, empty = O.empty;

  function r2(n) { return Math.round((+n || 0) * 100) / 100; }
  function me() { return WS.me && WS.me(); }
  function who() { var u = me() || {}; return ((u.first || '') + ' ' + (u.last || '')).trim() || u.name || 'Office'; }
  function can() { return WS.canBusiness ? WS.canBusiness() : !!(me() && (me().owner || (me().perms && me().perms.money))); }
  function owner() { var u = me(); return !!(u && u.owner); }
  function money(n) { return WS.money(r2(n)); }
  function cell(n) { n = r2(n); return n ? WS.money(n) : '<span class="muted">-</span>'; }

  var OUT_GROUPS = WS.OH_CATS || ['Main creditors', 'Parts', 'General expenses', 'Aged debt', 'VAT', 'Vehicle lease deposit', 'Asset purchase', 'Fuel', 'Wages and salaries', 'Capital expenditure', 'Personal drawings'];
  var IN_GROUPS = ['Customers', 'Expected'];
  var FREQ = [['weekly', 'Every week'], ['4weekly', 'Every 4 weeks'], ['monthly', 'Every month'], ['quarterly', 'Every 3 months'], ['once', 'Once'], ['', 'Only the weeks typed in']];
  var STAGGER = { 1: [1, 4, 7, 10], 2: [2, 5, 8, 11], 3: [3, 6, 9, 12] };
  var STAGGER_NAME = { 1: 'January, April, July and October', 2: 'February, May, August and November', 3: 'March, June, September and December' };
  var PART_TYPES = ['Parts', 'Tyres', 'Oil and fluids'];
  var MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

  /* ---------------- dates ---------------- */
  function add(s, n) { return WS.isoAdd(s, n); }
  function monday(s) { var d = WS.parse(s), k = (d.getDay() + 6) % 7; return add(s, -k); }
  function dim(y, m) { return new Date(y, m, 0).getDate(); }
  function ymd(y, m, d) {
    while (m > 12) { m -= 12; y++; }
    while (m < 1) { m += 12; y--; }
    return y + '-' + String(m).padStart(2, '0') + '-' + String(Math.min(d, dim(y, m))).padStart(2, '0');
  }
  function addMonths(s, n, dom) { return ymd(+s.slice(0, 4), +s.slice(5, 7) + n, dom || +s.slice(8, 10)); }
  function lastOfMonth(s) { return ymd(+s.slice(0, 4), +s.slice(5, 7), 31); }
  function okDate(s) { return /^\d{4}-\d{2}-\d{2}$/.test(String(s || '')); }
  function dmy(s) { return s ? WS.dateShort(s) : ''; }

  /* ---------------- what is kept ---------------- */
  WS.cfConfig = function () {
    var c = (WS.state.settings || {}).cashflow;
    c = c ? JSON.parse(JSON.stringify(c)) : (window.NB ? {} : demoConfig());
    c.items = Array.isArray(c.items) ? c.items : [];
    c.opening = c.opening || {};
    c.vat = c.vat || {};
    c.pay = c.pay || {};
    return c;
  };
  /* the demo only (no live link): a made-up small workshop's money in, so the screen is full the first time it opens (its
     outgoings are the demo's overheads rows) */
  function demoConfig() {
    var t = WS.day(0), m = monday(t);
    return {
      items: [
        { id: 'cfdemo1', name: 'Cash jobs and card machine', dir: 'in', group: 'Expected', amount: 900, freq: 'weekly', first: add(m, 4) },
        { id: 'cfdemo2', name: 'Work not invoiced yet', dir: 'in', group: 'Expected', amount: 9500, freq: 'weekly', first: add(m, 25) }
      ],
      opening: { amount: 48500, date: t },
      vat: { stagger: 1, confirmed: true },
      pay: { monthDay: 28, confirmed: true }
    };
  }
  /* the same plan, whatever the stamp, key order or an empty part ({} or '') */
  function plain(x) {
    if (Array.isArray(x)) return x.map(plain);
    if (!x || typeof x !== 'object') return x;
    var o = {};
    Object.keys(x).sort().forEach(function (k) {
      if (k === 'at' || k === 'by') return;
      var v = plain(x[k]);
      if (v === '' || v == null || (typeof v === 'object' && !Array.isArray(v) && !Object.keys(v).length)) return;
      o[k] = v;
    });
    return o;
  }
  /* c: the cash flow settings; rows (optional): the overheads rows, when a week of one was typed over here */
  function save(c, msg, rows) {
    /* Save with nothing changed writes nothing (save sweep, 5 Dec: the settings Save stamped who and when on the server) */
    var cur = WS.state.settings.cashflow, oh = WS.state.settings.overheads;
    var sameC = cur ? JSON.stringify(plain(cur)) === JSON.stringify(plain(c)) : !Object.keys(plain(c)).length;
    var sameR = !rows || (oh && JSON.stringify(plain(oh.rows || [])) === JSON.stringify(plain(rows)));
    if (sameC && sameR) { WS.toast('Nothing changed.', ''); O.render(); return; }
    if (!sameC) { c.at = WS.nowStamp(); c.by = who(); WS.state.settings.cashflow = c; }
    if (!sameR) { var o = JSON.parse(JSON.stringify(oh)); o.rows = rows; o.at = WS.nowStamp(); o.by = who(); WS.state.settings.overheads = o; }
    WS.save();
    if (msg) WS.toast(msg, 'ok');
    O.render();
  }

  /* when one typed line goes, between from and to: the same rule as the overheads rows (overheads.js) */
  WS.cfOccur = function (it, from, to) { return WS.ohOccur(it, from, to); };

  /* ---------------- the columns ---------------- */
  WS.cfCols = function (view, start, n) {
    var cols = [];
    if (view === 'quarters') {
      var y = +start.slice(0, 4), m = +start.slice(5, 7), q0 = m - (m - 1) % 3;
      for (var k = 0; k < (n || 4); k++) {
        var f = ymd(y, q0 + 3 * k, 1), t = lastOfMonth(ymd(y, q0 + 3 * k + 2, 1));
        cols.push({ from: f, to: t, label: MONTHS[+f.slice(5, 7) - 1].slice(0, 3) + ' to ' + MONTHS[+t.slice(5, 7) - 1].slice(0, 3) + ' ' + t.slice(0, 4) });
      }
    } else {
      var m0 = monday(start);
      for (var i = 0; i < (n || 13); i++) { var a = add(m0, 7 * i); cols.push({ from: a, to: add(a, 6), label: dmy(a) }); }
    }
    return cols;
  };
  function colOf(cols, date) {
    if (date < cols[0].from) return 0;   // overdue: counted in the first column
    for (var k = 0; k < cols.length; k++) if (date >= cols[k].from && date <= cols[k].to) return k;
    return -1;
  }

  /* ---------------- from the system ---------------- */
  function opName(id) { var o = id && WS.operator && WS.operator(id); return o ? o.name : ''; }
  function termsOf(opId) { var t = WS.rateFor ? +WS.rateFor(opId).terms : 30; return t > 0 ? t : 30; }
  /* every invoice still owed: ours (Xero's amount still due when Xero has read it), and Xero's own when the Xero read is on */
  WS.cfOwed = function () {
    var out = [];
    (WS.state.invoices || []).forEach(function (i) {
      if (!i || i.void || i.cancelled || i.paid || /^(VOIDED|DELETED|PAID)$/.test(String(i.xeroStatus || ''))) return;
      var tot = r2(i.total), due = i.xeroDue != null && i.xeroDue !== '' && +i.xeroDue >= 0 && +i.xeroDue < tot ? r2(i.xeroDue) : tot;
      if (!(due > 0)) return;
      var d = okDate(String(i.due || '').slice(0, 10)) ? String(i.due).slice(0, 10) : add(String(i.date).slice(0, 10), termsOf(i.operatorId));
      out.push({ name: opName(i.operatorId) || 'No customer', due: d, amount: due, what: 'Invoice ' + (i.no || '') + ', due ' + dmy(d) });
    });
    (WS.state.xero_sales || []).forEach(function (x) {
      if (!x || x.status !== 'AUTHORISED' || x.paid) return;
      var paid = (x.payments || []).reduce(function (s, p) { return s + (+p.amount || 0); }, 0), amt = r2((+x.total || 0) - paid);
      if (!(amt > 0)) return;
      var d = String(x.due || x.date || '').slice(0, 10);
      if (!okDate(d)) return;
      out.push({ name: opName(x.operatorId) || x.contactName || 'Xero customer', due: d, amount: amt, what: 'Xero invoice ' + (x.no || '') + ', due ' + dmy(d) });
    });
    return out;
  };
  function supName(id) { var s = (WS.state.suppliers || []).filter(function (x) { return x.id === id; })[0]; return s ? s.name : ''; }
  function supTerms(id) { var s = (WS.state.suppliers || []).filter(function (x) { return x.id === id; })[0]; return s && +s.terms > 0 ? +s.terms : 30; }
  function isBill(list, sup, no) { var k = WS.ohSupKey(sup); return !!no && list.some(function (b) { return b && WS.ohSupKey(b.supplier) === k && WS.ohSameNo(b.ref || b.invoiceNo, no); }); }
  /* supplier invoices in Purchasing still to approve (once approved each is a bill): what will be owed, and their VAT */
  function pendingPurchases(bills) {
    return (WS.state.purchases || []).filter(function (p) {
      return p && !p.deleted && (p.status === 'check' || p.status === 'reading') && !p.billId && +p.total > 0 && okDate(String(p.date || '').slice(0, 10)) && !isBill(bills, p.supplier, p.invoiceNo);
    });
  }
  /* goods in invoices that are not also a bill or a purchase (the same supplier and invoice number) */
  function goodsInOnly(bills) {
    var pur = (WS.state.purchases || []).filter(function (p) { return p && !p.deleted && p.status !== 'rejected'; });
    return (WS.state.pos || []).filter(function (p) {
      if (!p || p.kind !== 'invoice' || !(+p.total > 0) || !okDate(String(p.date || '').slice(0, 10))) return false;
      var sn = supName(p.supplierId), inv = String(p.invoiceNo || '').trim();
      return !(inv && (isBill(bills, sn, inv) || pur.some(function (q) { return WS.ohSupKey(q.supplier) === WS.ohSupKey(sn) && WS.ohSameNo(q.invoiceNo, inv); })));
    });
  }
  /* what we owe suppliers: bills not paid yet (Bills in, each supplier invoice once), purchases still to approve, and goods
     in invoices that are not also one of those. Goods in does not record paying, so one is counted until its due date (the
     date plus the supplier's terms, 30 days if none) and then taken as paid. Goods in prices are before VAT: VAT at the rate
     in Settings is added. A bill more than 60 days past its due date is left out (likely paid another way, or in dispute),
     the same 2 month rule as the forecast's money in: the list carries how many and how much (stale) for a note. */
  WS.cfPayables = function (from) {
    var vr = +((WS.state.settings || {}).vat) || 20, out = [], bills = WS.ohBills(), cut = add(WS.day(0), -60), stale = { n: 0, total: 0 };
    bills.forEach(function (b) {
      if (!b || b.paid) return;
      var d = okDate(String(b.due || '').slice(0, 10)) ? String(b.due).slice(0, 10) : String(b.date || '').slice(0, 10);
      if (okDate(d) && d < cut) { stale.n++; stale.total = r2(stale.total + r2(b.total)); return; }
      out.push({ name: b.supplier || 'Supplier', parts: PART_TYPES.indexOf(b.type) >= 0, due: d, date: String(b.date || '').slice(0, 10), amount: r2(b.total), vat: r2(b.vat), what: 'Bill ' + (b.ref || '') + ' from ' + (b.supplier || '') + ', due ' + dmy(d) });
    });
    pendingPurchases(bills).forEach(function (p) {
      var date = String(p.date).slice(0, 10), due = okDate(String(p.due || '').slice(0, 10)) && p.due >= date ? String(p.due).slice(0, 10) : add(date, 30);
      out.push({ name: p.supplier || 'Supplier', parts: PART_TYPES.indexOf(p.type || 'Parts') >= 0, due: due, date: date, amount: r2(p.total), vat: r2(p.vat), what: 'Purchase ' + (p.invoiceNo || '') + ' from ' + (p.supplier || '') + ' (to approve), due ' + dmy(due) });
    });
    goodsInOnly(bills).forEach(function (p) {
      var sn = supName(p.supplierId), date = String(p.date || '').slice(0, 10), due = add(date, supTerms(p.supplierId));
      var net = r2(p.total), vat = r2(net * vr / 100);
      out.push({ name: sn || 'Supplier', parts: true, goodsIn: true, due: due, date: date, amount: r2(net + vat), vat: vat, what: 'Goods in ' + (p.invoiceNo ? 'invoice ' + p.invoiceNo : '') + ' from ' + sn + ', due ' + dmy(due) });
    });
    var res = out.filter(function (x) { return !x.goodsIn || !from || x.due >= from; });
    res.stale = stale;
    return res;
  };
  /* VAT for one quarter: output VAT on our invoices (and Xero's) dated in it, less the VAT on bills, purchases to approve and
     goods in dated in it (each supplier invoice once), and the VAT on VAT-able overheads paid in it */
  WS.cfVatFor = function (qFrom, qTo) {
    var outV = 0, inV = 0, ohV = 0, first = '';
    (WS.state.invoices || []).forEach(function (i) {
      if (!i || i.void || i.cancelled || i.deleted || /^(VOIDED|DELETED)$/.test(String(i.xeroStatus || ''))) return;
      var d = String(i.date || '').slice(0, 10); if (!first || d < first) first = d;
      if (d >= qFrom && d <= qTo) outV += +i.vat || 0;
    });
    (WS.state.xero_sales || []).forEach(function (x) {
      if (!x || (x.status !== 'AUTHORISED' && x.status !== 'PAID')) return;
      var d = String(x.date || '').slice(0, 10); if (!first || d < first) first = d;
      if (d >= qFrom && d <= qTo) outV += (+x.total || 0) - (+x.net || 0);
    });
    var vr = +((WS.state.settings || {}).vat) || 20, bills = WS.ohBills();
    function inQ(x) { var d = String((x && x.date) || '').slice(0, 10); return d >= qFrom && d <= qTo; }
    bills.forEach(function (b) { if (inQ(b)) inV += +b.vat || 0; });
    pendingPurchases(bills).forEach(function (p) { if (inQ(p)) inV += +p.vat || 0; });
    goodsInOnly(bills).forEach(function (p) { if (inQ(p)) inV += (+p.total || 0) * vr / 100; });
    ohV = WS.ohVatIn ? WS.ohVatIn(qFrom, qTo) : 0;
    return { out: r2(outV), inn: r2(inV + ohV), bills: r2(inV), oh: r2(ohV), due: r2(outV - inV - ohV), first: first };
  };
  /* the VAT quarters: set on Purchasing (its settings) when that has been saved, else asked here */
  WS.cfStagger = function (c) {
    var p = (WS.state.settings || {}).purchasing;
    if (p && [1, 2, 3].indexOf(+p.qEnd) >= 0) return { s: +p.qEnd, fromPurchasing: true };
    return { s: +((c || WS.cfConfig()).vat.stagger) || 1, fromPurchasing: false };
  };
  /* the VAT quarters paid between from and to: the quarter, and the day it is paid (one month and 7 days after it ends) */
  WS.cfVatPayments = function (stagger, from, to) {
    var ends = STAGGER[stagger] || STAGGER[1], out = [], y = +from.slice(0, 4) - 1;
    for (; y <= +to.slice(0, 4) + 1; y++) ends.forEach(function (e) {
      var qTo = lastOfMonth(ymd(y, e, 1)), qFrom = ymd(y, e - 2, 1), pay = ymd(y, e + 2, 7);
      if (pay >= from && pay <= to) out.push({ from: qFrom, to: qTo, pay: pay });
    });
    return out.sort(function (a, b) { return a.pay < b.pay ? -1 : 1; });
  };
  /* a technician's normal week of pay, before tax: a day rate x 5, or the hourly rate x their day x 5 */
  WS.cfWeekPay = function (f) {
    var p = WS.payOf ? WS.payOf(f) : { rate: 0, missing: true };
    if (!p || p.owner || p.missing || !(p.rate > 0)) return null;
    var set = WS.state.settings || {}, day = +f.dayHours || +set.dayHours || 8;
    return r2(p.type === 'day' ? p.rate * 5 : p.rate * day * 5);
  };
  function staff() { return ((WS.state.settings || {}).fitters || []).filter(function (f) { return f && !f.inactive && !f.ownerUnpaid; }); }
  function payDay(c, s) {   // the monthly pay day in the month of s
    var d = c.pay.monthDay;
    return d && +d >= 1 && +d <= 31 ? ymd(+s.slice(0, 4), +s.slice(5, 7), +d) : lastOfMonth(s);
  }

  /* ---------------- the forecast ---------------- */
  WS.cfModel = function (view, start, c, nCols) {
    c = c || WS.cfConfig();
    view = view === 'quarters' ? 'quarters' : 'weeks';
    var cols = WS.cfCols(view, start, nCols), from = cols[0].from, to = cols[cols.length - 1].to, n = cols.length;
    var groups = {}, notes = [];
    function zero() { var a = []; for (var k = 0; k < n; k++) a.push(0); return a; }
    function row(dir, group, r) {
      var key = dir + '|' + group; if (!groups[key]) groups[key] = { dir: dir, name: group, rows: [] };
      r.vals = r.vals || zero(); r.detail = r.detail || cols.map(function () { return []; });
      groups[key].rows.push(r); return r;
    }
    function put(r, date, amount, what) { var k = colOf(cols, date); if (k < 0) return; r.vals[k] = r2(r.vals[k] + amount); if (what) r.detail[k].push(what + ': ' + money(amount)); }
    var sh = WS.ohSheet ? WS.ohSheet() : null, win = sh && sh.from ? sh : null;   // the weeks his own sheet covers
    var bills = WS.ohBills(), own = owner(), usedB = {};   // usedB: each bill stands in for one payment at most
    function inSheet(d) { return !!win && d >= win.from && d <= add(win.to, 6); }

    /* typed lines: the overheads rows going out, the cash flow's own lines coming in */
    WS.ohRows().forEach(function (it) {
      if (it.freq === 'asandwhen') return;   // as and when: no date, one note below (WS.ohLooseText), never spread over the weeks
      var gone = (it.end && it.end < from) || (it.freq === 'once' && it.date < monday(from));   // ended, or a one-off already paid: only shown if a week of it falls here
      if (gone && !WS.ohOccur(it, from, to).length) return;
      var g = OUT_GROUPS.indexOf(it.cat) >= 0 ? it.cat : 'General expenses', f = WS.ohFitter(it);
      var r = row('out', g, { id: it.id, name: it.name, kind: 'typed', oh: true, role: it.cat === 'Parts' ? 'parts' : '', freq: it.freq || '', src: ohText(it) + (f && own ? ' ' + f.name + ' is on Fitter pay: the sheet\'s figures in its weeks, Fitter pay after.' : '') });
      WS.ohOccur(it, from, to).forEach(function (o) {
        if (f && own && !(o.typed && inSheet(o.date))) return;   // on Fitter pay: his sheet's weeks only, the rest comes from Fitter pay
        var b = WS.ohBillFor(it, o.date, bills, usedB);
        if (b) { r.detail[colOf(cols, o.date) < 0 ? 0 : colOf(cols, o.date)].push('Left to the bill from ' + (b.supplier || '') + ' ' + (b.ref || '') + ' (Bills in), not counted twice'); return; }
        put(r, o.date, o.amount, o.typed ? 'Typed in for the week' : 'Due ' + dmy(o.date));
      });
    });
    c.items.forEach(function (it) {
      if (it.dir !== 'in') return;   // money going out is the overheads list now
      var r = row('in', it.group || 'Expected', { id: it.id, name: it.name, kind: 'typed', role: '', freq: it.freq || '', src: ruleText(it) });
      WS.cfOccur(it, from, to).forEach(function (o) { put(r, o.date, o.amount); });
    });

    /* money in: invoices still owed, by customer */
    var byCust = {}, owed = WS.cfOwed(), late = 0;
    owed.forEach(function (x) {
      var r = byCust[x.name] || (byCust[x.name] = row('in', 'Customers', { id: 'sys:cust:' + x.name, name: x.name, kind: 'system', src: 'Invoices not paid yet, in the week each is due (Xero says what is still owed).' }));
      if (x.due < from) late = r2(late + x.amount);
      put(r, x.due, x.amount, x.what + (x.due < from ? ' (overdue)' : ''));
    });
    if (late) notes.push(money(late) + ' of invoices are past their due date: they are counted in the first ' + (view === 'weeks' ? 'week' : 'quarter') + '.');

    /* parts and other bills */
    if (WS.ohLooseText && WS.ohLooseText()) notes.push(WS.ohLooseText());
    var pay = WS.cfPayables(from);
    if (pay.stale && pay.stale.n) notes.push(pay.stale.n + ' supplier bill' + (pay.stale.n === 1 ? '' : 's') + ' more than 60 days past due (' + money(pay.stale.total) + ') ' + (pay.stale.n === 1 ? 'is' : 'are') + ' left out: likely paid another way or in dispute. Check ' + (pay.stale.n === 1 ? 'it' : 'them') + ' in Xero.');
    var parts = row('out', 'Parts', { id: 'sys:parts', name: 'Parts booked in (bills and goods in)', kind: 'system', src: 'Supplier bills not paid yet and goods in invoices, in the week each is due.' });
    var other = null;
    pay.forEach(function (b) {
      if (b.parts) put(parts, b.due, b.amount, b.what);
      else { other = other || row('out', 'General expenses', { id: 'sys:bills', name: 'Bills in, not parts', kind: 'system', src: 'Supplier bills not paid yet (not parts), in the week each is due.' }); put(other, b.due, b.amount, b.what); }
    });
    // an expected parts figure tops up what is booked in, never on top of it
    (groups['out|Parts'] ? groups['out|Parts'].rows : []).forEach(function (r) {
      if (r.kind !== 'typed' || r.role !== 'parts') return;   // a parts row (from the overheads) is what is expected: booked in parts come off it
      r.name0 = r.name; r.topup = true;
      r.vals = r.vals.map(function (v, k) { return r2(Math.max(0, v - parts.vals[k])); });
    });

    /* VAT */
    var vatG = groups['out|VAT'] ? groups['out|VAT'].rows : [], stag = WS.cfStagger(c).s;
    WS.cfVatPayments(stag, from, to).forEach(function (q) {
      /* a VAT payment typed in (or from his sheet) up to two weeks before the day, or a week after, is that quarter's */
      var lo = add(q.pay, -14), hi = add(q.pay, 7);
      var typed = vatG.some(function (r) { return r.kind === 'typed' && cols.some(function (col, k) { return r.vals[k] && col.to >= lo && col.from <= hi; }); });
      var v = WS.cfVatFor(q.from, q.to), adj = r2((c.vat.adjust || {})[q.pay]);
      var r = row('out', 'VAT', { id: 'sys:vat:' + q.pay, name: 'VAT, quarter ' + dmy(q.from) + ' to ' + dmy(q.to), kind: 'system',
        src: 'Output VAT on invoices dated in the quarter (' + money(v.out) + ') less VAT on bills, purchases and goods in (' + money(v.bills) + ') and on VAT-able overheads (' + money(v.oh) + ')' + (adj ? ' plus ' + money(adj) + ' typed in for before the system' : '') + ', paid ' + dmy(q.pay) + '. An estimate until the return is done.' });
      if (typed) { r.src = 'Your typed VAT line is used for the week this quarter is paid.'; return; }
      put(r, q.pay, r2(v.due + adj), 'VAT for the quarter to ' + dmy(q.to));
      if (v.first && v.first > q.from && !adj) r.part = 'The system has invoices from ' + dmy(v.first) + ': type in the VAT for the months before (Settings on this screen).';
    });

    /* wages from Fitter pay, after the weeks his sheet covers */
    if (!own) notes.push('Wages from Fitter pay show for the owner only (pay rates are the owner\'s).');
    else {
      var noRate = [];
      staff().forEach(function (f) {
        var wk = WS.cfWeekPay(f);
        if (wk == null) { if ((f.role || '') !== 'Director') noRate.push(f.name); return; }
        var monthly = f.payPeriod === 'month', r = row('out', 'Wages and salaries', { id: 'sys:pay:' + f.id, name: f.name + (monthly ? ' (monthly)' : ' (weekly)'), kind: 'system',
          src: (monthly ? 'A month of pay (' + money(r2(wk * 52 / 12)) + ', the normal week x 52 / 12) on the monthly pay day' : 'A normal week of pay (' + money(wk) + '), paid each Friday') + ', from the rate on Fitter pay, before tax and NI.' });
        if (monthly) {
          for (var m = addMonths(from.slice(0, 8) + '01', -1); m <= to; m = addMonths(m, 1, 1)) { var d = payDay(c, m); if (d >= from && d <= to && !inSheet(d)) put(r, d, r2(wk * 52 / 12), 'Monthly pay'); }
        } else {
          for (var w = monday(from); w <= to; w = add(w, 7)) { var fr = add(w, 4); if (fr >= from && fr <= to && !inSheet(fr)) put(r, fr, wk, 'Weekly pay'); }
        }
      });
      if (noRate.length) notes.push('No pay rate on Fitter pay for ' + noRate.join(', ') + ': not in wages.');
    }

    /* the groups in his order, totals, balance */
    Object.keys(groups).forEach(function (k) { groups[k].rows = groups[k].rows.filter(function (r) { return r.kind !== 'system' || r.part || r.vals.some(function (v) { return v; }); }); if (!groups[k].rows.length) delete groups[k]; });
    var order = OUT_GROUPS.map(function (g) { return 'out|' + g; }), inOrder = IN_GROUPS.map(function (g) { return 'in|' + g; });
    Object.keys(groups).forEach(function (k) { if (order.indexOf(k) < 0 && inOrder.indexOf(k) < 0) (groups[k].dir === 'in' ? inOrder : order).push(k); });
    var outGroups = order.filter(function (k) { return groups[k]; }).map(function (k) { return groups[k]; });
    var inGroups = inOrder.filter(function (k) { return groups[k]; }).map(function (k) { return groups[k]; });
    [outGroups, inGroups].forEach(function (gs) { gs.forEach(function (g) { g.rows.forEach(function (r) { r.total = r2(r.vals.reduce(function (s, v) { return s + v; }, 0)); }); g.vals = zero().map(function (z, k) { return r2(g.rows.reduce(function (s, r) { return s + r.vals[k]; }, 0)); }); }); });
    var sum = function (gs) { return zero().map(function (z, k) { return r2(gs.reduce(function (s, g) { return s + g.vals[k]; }, 0)); }); };
    var tin = sum(inGroups), tout = sum(outGroups), net = tin.map(function (v, k) { return r2(v - tout[k]); });
    var bal = null, op = c.opening || {};
    if (op.amount !== '' && op.amount != null && !isNaN(+op.amount) && okDate(op.date)) {
      /* the balance is taken as at the start of the week it was typed for; the weeks between it and the first column are
         carried on week by week */
      var carry = 0, nW = Math.round((WS.parse(monday(from)) - WS.parse(monday(op.date))) / 604800000);
      if (nW > 0) { var gap = WS.cfModel('weeks', op.date, Object.assign({}, c, { opening: {} }), nW); carry = r2(gap.net.reduce(function (s, v) { return s + v; }, 0)); }
      var running = r2(+op.amount + carry), started = op.date <= cols[0].to;
      bal = cols.map(function (col, k) {
        if (!started && op.date >= col.from && op.date <= col.to) started = true;
        if (!started) return null;
        running = r2(running + net[k]); return running;
      });
    }
    return { view: view, cols: cols, out: outGroups, inn: inGroups, totIn: tin, totOut: tout, net: net, bal: bal, notes: notes, from: from, to: to };
  };
  function ruleText(it) {
    var f = (FREQ.filter(function (x) { return x[0] === (it.freq || ''); })[0] || FREQ[5])[1];
    if (!it.freq) return 'Typed in for each week.';
    return money(it.amount) + ', ' + f.toLowerCase() + (it.freq === 'once' ? ' on ' : ' from ') + dmy(it.first) + (it.end ? ' to ' + dmy(it.end) : '') +
      (it.weeks && Object.keys(it.weeks).length ? '. Some weeks typed over' + (it.fromSheet ? ' (from your sheet)' : '') : '') + '.';
  }
  function ohText(it) {
    return 'From Overheads: ' + money(it.amount) + ', ' + WS.ohRuleText(it) + (it.end ? ' until ' + dmy(it.end) : '') + (it.vat ? ', VAT-able' : ', no VAT') + '.' +
      (it.weeks && Object.keys(it.weeks).length ? ' Some weeks typed over' + (it.fromSheet ? ' (from your sheet)' : '') + '.' : '');
  }

  /* ---------------- what to ask ---------------- */
  WS.cfQuestions = function (c) {
    c = c || WS.cfConfig();
    var q = [], op = c.opening || {};
    if (op.amount === '' || op.amount == null || !okDate(op.date)) q.push({ k: 'opening', text: 'What is in the bank today? Type the opening balance so the running balance shows.' });
    else if (op.date < WS.day(-7)) q.push({ k: 'opening', text: 'The opening balance is from ' + dmy(op.date) + '. Type today\'s bank balance to keep the running balance right.' });
    if (!c.vat.confirmed && !WS.cfStagger(c).fromPurchasing) q.push({ k: 'vat', text: 'Which months do your VAT quarters end? Showing ' + STAGGER_NAME[WS.cfStagger(c).s] + ', paid one month and 7 days after.' });
    if (!c.pay.confirmed) q.push({ k: 'pay', text: 'When are the monthly staff paid? Showing ' + (c.pay.monthDay ? 'the ' + c.pay.monthDay + ordinal(+c.pay.monthDay) : 'the last day of the month') + '. And should wages show before tax (as now) or take-home?' });
    return q;
  };
  function ordinal(n) { return n % 10 === 1 && n !== 11 ? 'st' : n % 10 === 2 && n !== 12 ? 'nd' : n % 10 === 3 && n !== 13 ? 'rd' : 'th'; }

  /* ---------------- the spreadsheet out, in his layout ---------------- */
  WS.cfSheets = function (m) {
    var dates = m.cols.map(function (c) { return m.view === 'weeks' ? c.from : c.label; });
    function tab(title, gs, tot) {
      var rows = [[title], [], [''].concat(dates).concat(['Total'])];
      gs.forEach(function (g) {
        rows.push([g.name]);
        g.rows.forEach(function (r) { rows.push([r.name].concat(r.vals).concat([r.total])); });
      });
      rows.push([], ['Total ' + title].concat(tot).concat([r2(tot.reduce(function (s, v) { return s + v; }, 0))]));
      return rows;
    }
    var sum = [['Cashflow summary'], [], [''].concat(dates).concat(['Total']),
      ['Cash in'].concat(m.totIn).concat([r2(m.totIn.reduce(function (s, v) { return s + v; }, 0))]),
      ['Cash out'].concat(m.totOut).concat([r2(m.totOut.reduce(function (s, v) { return s + v; }, 0))]),
      ['Net'].concat(m.net).concat([r2(m.net.reduce(function (s, v) { return s + v; }, 0))])];
    if (m.bal) sum.push(['Bank balance at the end'].concat(m.bal.map(function (v) { return v == null ? '' : v; })));
    return { 'Cash out': tab('Cash Out', m.out, m.totOut), 'Cash in': tab('Cash In', m.inn, m.totIn), 'Summary': sum };
  };
  /* ---------------- the screen ---------------- */
  var V = O.cf = O.cf || { view: 'weeks', start: '' };
  var css = document.createElement('style');
  css.textContent = '.cf-t{font-size:12.5px;white-space:nowrap}.cf-t th,.cf-t td{padding:5px 8px}.cf-t td:first-child,.cf-t th:first-child{position:sticky;left:0;background:var(--card,#fff);z-index:1;white-space:normal;min-width:190px;max-width:260px}' +
    '.cf-t tr.cf-g td{font-weight:700;background:var(--bg2,#f4f5f7)}.cf-t tr.cf-g td:first-child{background:var(--bg2,#f4f5f7)}.cf-t tr.cf-tot td{font-weight:700;border-top:2px solid var(--line)}' +
    '.cf-t td.cf-c{cursor:pointer}.cf-t td.cf-c:hover{text-decoration:underline}.cf-t .cf-sys{font-size:11px;color:var(--muted)}.cf-t .cf-neg{color:var(--bad)}' +
    '.cf-q{border-left:4px solid var(--warn,#d99a00);padding:8px 10px;margin-bottom:8px;background:var(--bg2,#f9f6ee);border-radius:6px}.cf-q .btn{margin:6px 6px 0 0}' +
    '.cf-top{display:flex;gap:10px;flex-wrap:wrap;align-items:end;margin-bottom:12px}.cf-top .f{margin:0}';
  document.head.appendChild(css);

  function startOf() { return V.start && okDate(V.start) ? V.start : WS.day(0); }
  function rowHtml(r, m, dir) {
    var nm = esc(r.name) + (r.topup ? ' <span class="cf-sys">(less what is booked in)</span>' : '') + (r.kind === 'system' ? ' <span class="cf-sys">from the system</span>' : '') + (r.check ? ' <span class="pill warn">check</span>' : '') + (r.part ? ' <span class="pill warn">part</span>' : '');
    return '<tr data-cfrow="' + esc(r.id) + '"><td' + (r.kind === 'typed' ? ' class="cf-c" ' + (r.oh ? 'data-cfoh="1"' : 'data-cfedit="' + esc(r.id) + '"') : '') + ' title="' + esc(r.src + (r.part ? ' ' + r.part : '')) + '">' + nm + '</td>' +
      r.vals.map(function (v, k) { return '<td class="num cf-c" data-cfcell="' + esc(r.id) + '" data-k="' + k + '">' + cell(v) + '</td>'; }).join('') +
      '<td class="num"><b>' + cell(r.total) + '</b></td></tr>';
  }
  function groupHtml(g, m) {
    return '<tr class="cf-g"><td>' + esc(g.name) + '</td>' + g.vals.map(function (v) { return '<td class="num">' + cell(v) + '</td>'; }).join('') + '<td class="num">' + cell(g.vals.reduce(function (s, v) { return s + v; }, 0)) + '</td></tr>' +
      g.rows.map(function (r) { return rowHtml(r, m); }).join('');
  }
  function totRow(label, vals, id, signed) {
    var t = r2(vals.reduce(function (s, v) { return s + (v || 0); }, 0));
    return '<tr class="cf-tot" id="' + id + '"><td>' + esc(label) + '</td>' + vals.map(function (v) { return '<td class="num' + (signed && v < 0 ? ' cf-neg' : '') + '">' + (v == null ? '<span class="muted">-</span>' : WS.money(v)) + '</td>'; }).join('') +
      '<td class="num">' + (id === 'cfBal' ? '' : WS.money(t)) + '</td></tr>';
  }
  function questionsHtml(c) {
    var q = WS.cfQuestions(c);
    if (!q.length) return '';
    return '<div class="card"><div class="ch"><h2>To check (' + q.length + ')</h2></div>' + q.map(function (x) {
      var b = '';
      b = '<button class="btn alt sm" data-cfset="1">Answer in Settings</button>';
      return '<div class="cf-q" data-cfqk="' + x.k + '">' + esc(x.text) + '<div>' + b + '</div></div>';
    }).join('') + '</div>';
  }
  S.cashflow = function () {
    if (!can()) return head('Cash flow', '') + '<div class="card">' + empty('Cash flow is for the owner and people with See money ticked.') + '</div>';
    var c = WS.cfConfig(), m = WS.cfModel(V.view, startOf(), c), op = c.opening || {};
    var cols = m.cols.map(function (col) { return '<th class="num">' + (m.view === 'weeks' ? 'w/c ' : '') + esc(col.label) + '</th>'; }).join('');
    var table = '<div class="tablewrap"><table class="tbl cf-t" id="cfTable"><thead><tr><th></th>' + cols + '<th class="num">Total</th></tr></thead><tbody>' +
      '<tr class="cf-g"><td colspan="' + (m.cols.length + 2) + '">Cash in</td></tr>' +
      (m.inn.length ? m.inn.map(function (g) { return groupHtml(g, m); }).join('') : '<tr><td colspan="' + (m.cols.length + 2) + '" class="muted">Nothing coming in yet.</td></tr>') +
      totRow('Total cash in', m.totIn, 'cfIn') +
      '<tr class="cf-g"><td colspan="' + (m.cols.length + 2) + '">Cash out</td></tr>' +
      (m.out.length ? m.out.map(function (g) { return groupHtml(g, m); }).join('') : '<tr><td colspan="' + (m.cols.length + 2) + '" class="muted">Nothing going out yet. Put your outgoings in on Business, Overheads, or load your cash flow sheet.</td></tr>') +
      totRow('Total cash out', m.totOut, 'cfOut') + totRow('Net', m.net, 'cfNet', true) +
      (m.bal ? totRow('Bank balance at the end', m.bal, 'cfBal', true) : '') +
      '</tbody></table></div>';
    return head('Cash flow', 'Money in and out, week by week, from your invoices, bills, pay and your overheads. Tap a figure to see what is in it.',
      '<button class="btn alt sm" id="cfImp">Load your cash flow sheet</button> <button class="btn alt sm" id="cfXls">Download for Excel</button>') +
      '<div class="cf-top">' +
      '<div class="inline" style="gap:6px"><button class="btn ' + (m.view === 'weeks' ? '' : 'alt ') + 'sm" data-cfv="weeks">13 weeks</button><button class="btn ' + (m.view === 'quarters' ? '' : 'alt ') + 'sm" data-cfv="quarters">4 quarters</button></div>' +
      '<label class="f"><span class="lb">From</span><input class="in" type="date" id="cfStart" value="' + esc(startOf()) + '"></label>' +
      '<div class="muted sm">Opening balance: ' + (op.amount !== '' && op.amount != null && okDate(op.date) ? '<b>' + money(op.amount) + '</b> on ' + esc(dmy(op.date)) : 'not typed in yet') + '</div>' +
      '<button class="btn alt sm" id="cfOh">Change the outgoings</button><button class="btn alt sm" id="cfAdd">Add money coming in</button><button class="btn alt sm" data-cfset="1">Settings</button></div>' +
      questionsHtml(c) +
      (m.notes.length ? '<div class="note" style="margin-bottom:10px">' + m.notes.map(esc).join('<br>') + '</div>' : '') +
      '<div class="card">' + table + '</div>';
  };

  function findRow(m, id) { var out = null; m.out.concat(m.inn).forEach(function (g) { g.rows.forEach(function (r) { if (r.id === id) out = r; }); }); return out; }
  /* a line of money coming in (money going out is the overheads list on Business) */
  function editItem(id) {
    var c = WS.cfConfig(), it = c.items.filter(function (x) { return x.id === id; })[0];
    var isNew = !it; it = it || { id: WS.uid('cf'), name: '', dir: 'in', group: 'Expected', amount: '', freq: 'weekly', first: WS.day(0), end: '' };
    O.modal(isNew ? 'Add money coming in' : it.name,
      '<label class="f"><span class="lb">What it is</span><input class="in" id="cfN" maxlength="80" value="' + esc(it.name) + '" placeholder="Like: Cash jobs and card machine"></label>' +
      '<div class="row"><label class="f"><span class="lb">Amount £</span><input class="in" id="cfA" type="number" step="0.01" min="0" value="' + (it.amount === '' ? '' : r2(it.amount)) + '"></label>' +
      '<label class="f"><span class="lb">How often</span><select class="in" id="cfF">' + FREQ.map(function (f) { return '<option value="' + f[0] + '"' + (f[0] === (it.freq || '') ? ' selected' : '') + '>' + esc(f[1]) + '</option>'; }).join('') + '</select></label></div>' +
      '<div class="row"><label class="f"><span class="lb">First (or only) date</span><input class="in" id="cfS" type="date" value="' + esc(it.first || '') + '"></label>' +
      '<label class="f"><span class="lb">Last date (blank if it carries on)</span><input class="in" id="cfE" type="date" value="' + esc(it.end || '') + '"></label></div>' +
      '<div class="hint">Every month goes on the same day of the month as the first date. Money from your invoices comes in by itself: this is for money that has no invoice here. Money going out is on Business, Overheads.</div>' +
      (isNew ? '' : '<div style="margin-top:12px"><button type="button" class="lnk" id="cfDel" style="color:var(--bad)">Remove this line</button></div>'),
      'Save', function () {
        var nm = $('cfN').value.trim(), a = $('cfA').value.trim(), f = $('cfF').value, s = $('cfS').value, e = $('cfE').value;
        if (!nm) { WS.toast('Say what it is.', 'bad'); return; }
        var amt = a === '' ? 0 : Number(a);
        if (isNaN(amt) || amt < 0 || amt > 10000000) { WS.toast('The amount is £0 or more.', 'bad'); return; }
        if (f && !(amt > 0)) { WS.toast('Put the amount.', 'bad'); return; }
        if (f && !okDate(s)) { WS.toast('Put the first date.', 'bad'); return; }
        if (e && s && e < s) { WS.toast('The last date is after the first.', 'bad'); return; }
        if (!f && !(it.weeks && Object.keys(it.weeks).length)) { WS.toast('Pick how often it comes in.', 'bad'); return; }
        var c2 = WS.cfConfig(), cur = c2.items.filter(function (x) { return x.id === it.id; })[0];
        if (!cur) { cur = { id: it.id }; c2.items.push(cur); }
        cur.name = nm; cur.dir = 'in'; cur.group = cur.group || 'Expected'; cur.amount = r2(amt); cur.freq = f; cur.first = f ? s : (cur.first || ''); cur.end = e || '';
        O.closeModal(); save(c2, isNew ? nm + ' added.' : nm + ' saved.');
      });
    if ($('cfDel')) $('cfDel').onclick = function () {
      if (!window.confirm('Remove ' + it.name + ' from the cash flow?')) return;
      var c2 = WS.cfConfig(); c2.items = c2.items.filter(function (x) { return x.id !== it.id; }); O.closeModal(); save(c2, it.name + ' removed.');
    };
  }
  function editCell(id, k) {
    var m = WS.cfModel(V.view, startOf()), r = findRow(m, id), col = m.cols[k]; if (!r || !col) return;
    if (r.kind === 'system' || m.view !== 'weeks' || r.topup) {
      var lines = r.detail[k] || [];
      O.modal(r.name + ', ' + (m.view === 'weeks' ? 'week of ' : '') + col.label, '<div class="hint" style="margin-bottom:8px">' + esc(r.src) + '</div>' + (r.topup ? '<div class="hint">Your expected parts figure, less what is already booked in that week.</div>' : '') +
        (lines.length ? '<div class="mt-log">' + lines.map(function (l) { return '<div>' + esc(l) + '</div>'; }).join('') + '</div>' : (r.kind === 'system' ? '<div class="muted">Nothing in it.</div>' : '')) +
        (r.kind === 'typed' ? '<div class="hint" style="margin-top:8px">' + (m.view !== 'weeks' ? 'Change a single week on the 13 weeks view.' : '') + '</div>' : ''), null);
      return;
    }
    var c = WS.cfConfig(), rows = WS.ohRows(), isOh = r.oh;
    var it = (isOh ? rows : c.items).filter(function (x) { return x.id === id; })[0]; if (!it) return;
    var wk = col.from, has = it.weeks && it.weeks[wk] != null;
    function store(fn) {   // change the line in its own list, then save the one that changed
      var c2 = WS.cfConfig(), r2s = WS.ohRows(), cur = (isOh ? r2s : c2.items).filter(function (x) { return x.id === id; })[0];
      fn(cur); return isOh ? [c2, r2s] : [c2, null];
    }
    O.modal(it.name + ', week of ' + col.label,
      '<label class="f"><span class="lb">Amount that week £ (0 for nothing)</span><input class="in" id="cfW" type="number" step="0.01" min="0" value="' + r2(r.vals[k]) + '"></label>' +
      '<div class="hint">' + esc(isOh ? ohText(it) : ruleText(it)) + '</div>' + (has ? '<div style="margin-top:10px"><button type="button" class="lnk" id="cfWr">Go back to the rule for this week</button></div>' : ''),
      'Save', function () {
        var v = Number($('cfW').value); if ($('cfW').value.trim() === '' || isNaN(v) || v < 0 || v > 10000000) { WS.toast('The amount is £0 or more.', 'bad'); return; }
        var x = store(function (cur) { cur.weeks = cur.weeks || {}; cur.weeks[wk] = r2(v); });
        O.closeModal(); save(x[0], it.name + ', week of ' + col.label + ': ' + money(v) + '.', x[1]);
      });
    if ($('cfWr')) $('cfWr').onclick = function () { var x = store(function (cur) { delete cur.weeks[wk]; }); O.closeModal(); save(x[0], 'Back to the rule for that week.', x[1]); };
  }
  function settings() {
    var c = WS.cfConfig(), op = c.opening || {}, sg = WS.cfStagger(c), st = sg.s;
    var curQ = WS.cfVatPayments(st, WS.day(0), WS.day(400))[0];
    O.modal('Cash flow settings',
      '<h3 class="bq-h">Bank</h3><div class="row"><label class="f"><span class="lb">Bank balance £</span><input class="in" id="cfOb" type="number" step="0.01" value="' + (op.amount === '' || op.amount == null ? '' : r2(op.amount)) + '"></label>' +
      '<label class="f"><span class="lb">On</span><input class="in" id="cfOd" type="date" value="' + esc(op.date || WS.day(0)) + '"></label></div>' +
      '<h3 class="bq-h">VAT</h3><label class="f"><span class="lb">VAT quarters end in</span><select class="in" id="cfVs"' + (sg.fromPurchasing ? ' disabled' : '') + '>' + [1, 2, 3].map(function (s) { return '<option value="' + s + '"' + (s === st ? ' selected' : '') + '>' + STAGGER_NAME[s] + '</option>'; }).join('') + '</select></label>' +
      (sg.fromPurchasing ? '<div class="hint">Set on Purchasing (its Settings), so both show the same quarters.</div>' : '') +
      (curQ ? '<label class="f"><span class="lb">VAT for the quarter paid ' + esc(dmy(curQ.pay)) + ' from before the system (£, from your books)</span><input class="in" id="cfVa" data-pay="' + curQ.pay + '" type="number" step="0.01" value="' + (((c.vat.adjust || {})[curQ.pay]) || '') + '"></label>' : '') +
      '<h3 class="bq-h">Monthly pay</h3><label class="f"><span class="lb">Monthly staff are paid on</span><select class="in" id="cfPd"><option value="">The last day of the month</option>' +
      Array.apply(null, { length: 28 }).map(function (z, i) { var d = i + 1; return '<option value="' + d + '"' + (+c.pay.monthDay === d ? ' selected' : '') + '>The ' + d + ordinal(d) + '</option>'; }).join('') + '</select></label>',
      'Save', function () {
        var c2 = WS.cfConfig(), ob = $('cfOb').value.trim(), od = $('cfOd').value;
        if (ob !== '' && (isNaN(+ob) || Math.abs(+ob) > 100000000)) { WS.toast('The bank balance is an amount.', 'bad'); return; }
        if (ob !== '' && !okDate(od)) { WS.toast('Put the date of the bank balance.', 'bad'); return; }
        c2.opening = ob === '' ? {} : { amount: r2(+ob), date: od };
        if (!sg.fromPurchasing) { c2.vat.stagger = +$('cfVs').value; c2.vat.confirmed = true; delete c2.vat.fromSheet; }
        if ($('cfVa')) {   // the quarter just picked: changing the quarters and typing the VAT in one go files it under the new pay date
          var va = $('cfVa').value.trim(), nq = WS.cfVatPayments(WS.cfStagger(c2).s, WS.day(0), WS.day(400))[0], key = nq ? nq.pay : $('cfVa').dataset.pay;
          c2.vat.adjust = c2.vat.adjust || {}; delete c2.vat.adjust[$('cfVa').dataset.pay];
          if (va !== '' && !isNaN(+va)) c2.vat.adjust[key] = r2(+va);
        }
        c2.pay.monthDay = $('cfPd').value ? +$('cfPd').value : ''; c2.pay.confirmed = true;
        O.closeModal(); save(c2, 'Cash flow settings saved.');
      });
  }
  W.cashflow = function () {
    if (!can()) return;
    document.querySelectorAll('[data-cfv]').forEach(function (b) { b.onclick = function () { V.view = b.dataset.cfv; O.render(); }; });
    if ($('cfStart')) $('cfStart').onchange = function () { if (okDate(this.value)) { V.start = this.value; O.render(); } };
    if ($('cfAdd')) $('cfAdd').onclick = function () { editItem(null); };
    document.querySelectorAll('[data-cfset]').forEach(function (b) { b.onclick = settings; });
    document.querySelectorAll('[data-cfedit]').forEach(function (b) { b.onclick = function (e) { e.stopPropagation(); editItem(b.dataset.cfedit); }; });
    document.querySelectorAll('[data-cfcell]').forEach(function (td) { td.onclick = function () { editCell(td.dataset.cfcell, +td.dataset.k); }; });
    document.querySelectorAll('[data-cfoh]').forEach(function (b) { b.onclick = function () { if (O.biz) O.biz.tab = 'oh'; O.go('business'); }; });
    if ($('cfOh')) $('cfOh').onclick = function () { if (O.biz) O.biz.tab = 'oh'; O.go('business'); };
    if ($('cfXls')) $('cfXls').onclick = function () {
      var m = WS.cfModel(V.view, startOf()), sh = WS.cfSheets(m), file = 'cash-flow-' + m.from + (m.view === 'quarters' ? '-quarters' : '') + '.xlsx';
      WS.ohWithXlsx(function (X) { var wb = X.utils.book_new(); Object.keys(sh).forEach(function (k) { X.utils.book_append_sheet(wb, X.utils.aoa_to_sheet(sh[k]), k); }); X.writeFile(wb, file); WS.toast('Downloaded ' + file + '.', 'ok'); });
    };
    if ($('cfImp')) $('cfImp').onclick = function () { WS.ohPickSheet(); };
  };

  /* in the menu, after Business, for the owner and See money only (the demo signs in after this loads: the screen itself checks) */
  if (O.NAV && (can() || !window.NB) && !O.NAV.some(function (n) { return n.id === 'cashflow'; })) {
    var at = -1; O.NAV.forEach(function (n, k) { if (n.id === 'business') at = k; });
    O.NAV.splice(at >= 0 ? at + 1 : O.NAV.length, 0, { id: 'cashflow', name: 'Cash flow', icon: '£' });
  }
})();
