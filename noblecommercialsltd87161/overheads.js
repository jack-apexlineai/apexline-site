/* Overheads, one row per outgoing, going down the page (George, 6 Dec, video 7f8405cf, on the Business page: "we'd have it
   coming down each bracket so the top one would be rent, what day the rent comes out and how much it is, is it vatable, the
   next one would be like the brake rollers ... Pretty much how the cash flow forecast that Danielle sent you is").
   For the owner and people with See money. Each row: what it is, how often (every month on a day, every week, every 4 weeks,
   every 3 months, every year, once) with the day or date it comes out, the amount as it leaves the bank, VAT-able or not, a
   category (the groups on their own cash flow sheet) and an optional last date.
   - Profit and loss: each row's monthly worth (before VAT when it is VAT-able) spread over the days in the period; a one-off in
     the period it goes. Parts, VAT, drawings, deposits, asset buys and old debts are cash, not overheads, so they are left out
     (the cost of parts comes from the invoices). Wages for someone on Fitter pay are counted there, not twice.
   - Cashflow (Business) and the Cash flow screen: each payment on its day, with VAT. A bill in Bills in from the same
     supplier within 10 days of a payment takes its place, so nothing counts twice.
   - VAT: the VAT on VAT-able rows is counted in the VAT the forecast expects to reclaim.
   - Loading their cash flow spreadsheet (Cash out tab, a row of week dates, a row per outgoing) fills the list as a
     suggestion: the day from the weeks it goes out, VAT-able from the kind of payment. Nothing is used until Save.
   - The rows from before (five monthly boxes: rent, utilities, vans, insurance, everything else) carry over as rows.
   Kept in settings.overheads, stored with the money settings (See money only).
   Loaded after money.js, before business.js and cashflow.js. */
(function () {
  var O = WS.O; if (!O) return;
  var $ = WS.$, esc = WS.esc;

  function r2(n) { return Math.round((+n || 0) * 100) / 100; }
  function me() { return WS.me && WS.me(); }
  function who() { var u = me() || {}; return ((u.first || '') + ' ' + (u.last || '')).trim() || u.name || 'Office'; }
  function money(n) { return WS.money(r2(n)); }
  /* a row id: a count as well as the time, so 70 rows made in the same moment never share one (they did with WS.uid) */
  var SEQ = 0;
  function uid(p) { return (p || 'oh') + Date.now().toString(36) + (++SEQ).toString(36) + Math.random().toString(36).slice(2, 6); }
  WS.ohUid = uid;

  var CATS = ['Main creditors', 'Parts', 'General expenses', 'Aged debt', 'VAT', 'Vehicle lease deposit', 'Asset purchase', 'Fuel', 'Wages and salaries', 'Capital expenditure', 'Personal drawings'];
  /* cash going out that is not a running cost of the business: left out of profit and loss */
  var NOT_PL = { 'Parts': 'the cost of parts comes from the invoices', 'Aged debt': 'paying off old debt', 'VAT': 'VAT is not a cost', 'Vehicle lease deposit': 'a deposit', 'Asset purchase': 'buying an asset', 'Capital expenditure': 'buying an asset', 'Personal drawings': 'drawings' };
  /* As and when (7 Dec): paid when the cash is there, no set day. The amount is a typical month: profit and loss counts it like
     monthly, but it is never put on a date in the Cash flow or Cashflow; they show it once as a note (WS.ohLoose) */
  var FREQ = [['monthly', 'Every month'], ['weekly', 'Every week'], ['4weekly', 'Every 4 weeks'], ['quarterly', 'Every 3 months'], ['yearly', 'Every year'], ['once', 'Once'], ['asandwhen', 'As and when']];
  var PER_MONTH = { monthly: 1, weekly: 52 / 12, '4weekly': 13 / 12, quarterly: 1 / 3, yearly: 1 / 12, asandwhen: 1 };
  function undated(r) { return !!r && r.freq === 'asandwhen'; }
  WS.OH_CATS = CATS; WS.OH_FREQ = FREQ;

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
  function okDate(s) { return /^\d{4}-\d{2}-\d{2}$/.test(String(s || '')); }
  function dmy(s) { return s ? WS.dateShort(s) : ''; }
  function days(a, b) { return Math.round((WS.parse(b) - WS.parse(a)) / 86400000); }
  function ordinal(n) { return n % 10 === 1 && n !== 11 ? 'st' : n % 10 === 2 && n !== 12 ? 'nd' : n % 10 === 3 && n !== 13 ? 'rd' : 'th'; }
  WS.ohDates = { add: add, monday: monday, ymd: ymd, addMonths: addMonths, okDate: okDate, dmy: dmy, ordinal: ordinal };
  function vatRate() { var v = +((WS.state.settings || {}).vat); return v > 0 ? v : 20; }

  /* ---------------- the rows ---------------- */
  var OLD = [['rent', 'Rent and rates'], ['utilities', 'Gas, electric and water'], ['vans', 'Vans and fuel'], ['insurance', 'Insurance'], ['other', 'Everything else']];
  /* the five monthly boxes from before become rows (monthly, on the 1st, not VAT-able: the boxes were before VAT, so profit
     and loss stays the same) */
  function fromOld(o) {
    var rows = [];
    OLD.forEach(function (k) {
      var v = o[k[0]]; if (v === '' || v == null || isNaN(+v) || !(+v > 0)) return;
      rows.push({ id: 'oh_' + k[0], name: k[1], cat: k[0] === 'vans' ? 'Fuel' : 'Main creditors', freq: 'monthly', day: 1, amount: r2(v), vat: false, note: 'From the monthly box before (before VAT).' });
    });
    return rows;
  }
  WS.ohSaved = function () {
    var o = (WS.state.settings || {}).overheads;
    if (!o || typeof o !== 'object') return { rows: [], old: false };
    if (Array.isArray(o.rows)) return { rows: JSON.parse(JSON.stringify(o.rows)), sheet: o.sheet || null, at: o.at, by: o.by, old: false };
    var rows = fromOld(o);
    return { rows: rows, old: rows.length > 0, at: o.at, by: o.by };
  };
  WS.ohRows = function () { return WS.ohSaved().rows; };
  WS.ohSheet = function () { return WS.ohSaved().sheet || null; };

  /* someone on Fitter pay: their pay is counted from there, not from the row */
  WS.ohFitter = function (r) {
    if (!r || r.cat !== 'Wages and salaries' || !r.fitterId) return null;
    return ((WS.state.settings || {}).fitters || []).filter(function (f) { return f && f.id === r.fitterId; })[0] || null;
  };
  WS.ohInPL = function (r) { return !NOT_PL[r.cat] && !WS.ohFitter(r); };
  WS.ohWhyNotPL = function (r) { return NOT_PL[r.cat] || (WS.ohFitter(r) ? 'on Fitter pay, counted there' : ''); };
  /* the part of an amount that is VAT, for a VAT-able row */
  WS.ohVatOf = function (r, amount) { return r.vat ? r2(amount - amount / (1 + vatRate() / 100)) : 0; };

  /* the days a row's rule puts a payment on, between from and to */
  function ruleDates(r, from, to) {
    var out = [], f = r.freq, anchor = okDate(r.date) ? r.date : okDate(r.first) ? r.first : '';
    if (f === 'monthly') {
      var day = r.day === 'last' ? 31 : +r.day || (anchor ? +anchor.slice(8, 10) : 0);
      if (!(day >= 1 && day <= 31)) return out;
      for (var m = addMonths(from.slice(0, 8) + '01', -1, 1); m <= to; m = addMonths(m, 1, 1)) {
        var d = ymd(+m.slice(0, 4), +m.slice(5, 7), day);
        if (d >= from && d <= to && (!r.first || d >= r.first)) out.push(d);
      }
      return out;
    }
    if (!anchor) return out;
    if (f === 'once') { if (anchor >= from && anchor <= to) out.push(anchor); return out; }
    if (f === 'weekly' || f === '4weekly') {
      var step = f === 'weekly' ? 7 : 28, n = anchor < from ? Math.floor(days(anchor, from) / step) : 0;
      for (var x = add(anchor, step * n), k = 0; x <= to && k < 2000; x = add(anchor, step * (++n)), k++) if (x >= from) out.push(x);
      return out;
    }
    if (f === 'quarterly' || f === 'yearly') {
      var mm = f === 'quarterly' ? 3 : 12, dom = +anchor.slice(8, 10), i = 0;
      if (anchor < from) i = Math.max(0, Math.floor(((+from.slice(0, 4) - +anchor.slice(0, 4)) * 12 + (+from.slice(5, 7) - +anchor.slice(5, 7))) / mm) - 1);
      for (var q = addMonths(anchor, mm * i, dom), g = 0; q <= to && g < 500; q = addMonths(anchor, mm * (++i), dom), g++) if (q >= from) out.push(q);
      return out;
    }
    return out;
  }
  /* each payment of a row between from and to: [{ date, amount }]. A week typed over (or from their sheet) replaces what the
     rule puts in that week, a blank one included. Works for the cash flow's own lines too (first, freq, amount). */
  WS.ohOccur = function (r, from, to) {
    if (undated(r)) return [];   // as and when: no payment on any date (not the sheet's weeks either)
    var res = [], wk = r.weeks || {}, amt = r2(r.amount);
    if (amt && r.freq) ruleDates(r, from, to).forEach(function (d) { if ((!r.end || d <= r.end) && wk[monday(d)] == null) res.push({ date: d, amount: amt }); });
    var f0 = monday(from);
    Object.keys(wk).forEach(function (w) { var v = r2(wk[w]); if (v && w >= f0 && w <= to) res.push({ date: w, amount: v, typed: true }); });
    return res.sort(function (a, b) { return a.date < b.date ? -1 : 1; });
  };

  /* bills, each counted once: Bills in can hold the same supplier invoice twice when it came from Purchasing and again from
     Xero (or was typed in by hand too). The same supplier and invoice number is one bill; the one from Purchasing is kept. */
  function supKey(s) { return window.PURL ? PURL.supKey(s) : String(s || '').toLowerCase().replace(/\b(ltd|limited|plc|llp|uk|the|co|company)\b\.?/gi, ' ').replace(/[^a-z0-9]/g, ''); }
  function sameNo(a, b) { if (window.PURL) return PURL.sameNo(a, b); var x = String(a || '').toLowerCase().replace(/[^a-z0-9]/g, ''); return !!x && x === String(b || '').toLowerCase().replace(/[^a-z0-9]/g, ''); }
  WS.ohSupKey = supKey; WS.ohSameNo = sameNo;
  /* kept until anything changes (WS._rev, or a new state or bills list), as Business and the Cash flow ask for it many times a
     render; the same supplier is only compared with its own bills */
  var billsMemo = null;
  WS.ohBills = function () {
    var st = WS.state || {}, src = st.bills, xs = st.xero_bills;
    var m = billsMemo;
    if (m && m.rev === WS._rev && m.st === st && m.src === src && m.n === (src || []).length && m.xs === xs && m.xn === (xs || []).length) return m.out.slice();
    var out = [], byKey = {};
    (WS.billsAll ? WS.billsAll() : (st.bills || []).filter(function (b) { return b && !b.deleted; })).sort(function (a, b) { return (b.purchaseId ? 1 : 0) - (a.purchaseId ? 1 : 0); }).forEach(function (b) {
      var k = supKey(b.supplier), mine = k ? (byKey[k] || (byKey[k] = [])) : null;
      if (k && b.ref && b.ref !== 'No ref' && mine.some(function (x) { return sameNo(x.ref, b.ref) && r2(x.total) === r2(b.total); })) return;
      out.push(b); if (mine) mine.push(b);
    });
    billsMemo = { rev: WS._rev, st: st, src: src, n: (src || []).length, xs: xs, xn: (xs || []).length, out: out };
    return out.slice();
  };
  /* a bill in Bills in that is this payment: the supplier's name and the row's name share a word of 4 letters or more
     ("EDF energy" and "EDF Energy Ltd", "Shire Leasing"), and it is dated or due within 10 days */
  var STOP = /\b(ltd|limited|plc|llp|uk|the|co|company|and|for|finance|financial|leasing|lease|card|payment|plan|monthly|business|services?|supplies|solutions|group|commercials?|trucks?|motors|parts|waste|energy|electric|water|phones?|direct|debit|recovery|hire|rental)\b/g;
  var WMEMO = {};
  function words(s) {
    s = String(s || ''); if (WMEMO[s]) return WMEMO[s];
    return (WMEMO[s] = s.toLowerCase().replace(STOP, ' ').split(/[^a-z0-9]+/).filter(function (w) { return w.length >= 4 || /^(edf|bnp|eon)$/.test(w); }));
  }
  function billDay(b) { return okDate(String(b.due || '').slice(0, 10)) ? String(b.due).slice(0, 10) : String(b.date || '').slice(0, 10); }
  function billId(b) { return b.id || (b.supplier + '|' + b.ref + '|' + b.total); }
  /* one bill is one payment: a bill stands in only for the row's payment nearest to it (so a weekly row keeps its other weeks),
     a bill already paid never stands in for a payment still to come, and with used (a pass over several rows) a bill that has
     stood in once is not used again */
  WS.ohBillFor = function (r, date, bills, used) {
    if (!r || r.cat === 'Parts' || r.cat === 'VAT') return null;
    var rw = words(r.name); if (!rw.length) return null;
    var T = WS.day(0), best = null, gap0 = 99;
    (bills || WS.ohBills()).forEach(function (b) {
      if (!b || (used && used[billId(b)])) return;
      if (b.paid && date > T) return;
      var d = billDay(b), gap = okDate(d) ? Math.abs(days(d, date)) : 99;
      if (gap > 10 || gap >= gap0) return;
      if (!words(b.supplier).some(function (w) { return rw.indexOf(w) >= 0; })) return;
      // the row's own payment nearest to this bill must be this one
      var near = WS.ohOccur(r, add(d, -10), add(d, 10)).reduce(function (m, o) { var g = Math.abs(days(d, o.date)); return !m || g < m.g || (g === m.g && o.date < m.date) ? { date: o.date, g: g } : m; }, null);
      if (near && near.date !== date) return;
      best = b; gap0 = gap;
    });
    if (best && used) used[billId(best)] = 1;
    return best;
  };

  /* profit and loss: the overheads between two dates, before VAT */
  WS.ohMonthly = function (rows) {
    rows = rows || WS.ohRows(); if (!rows.length) return null;
    var t = 0;
    rows.forEach(function (r) { if (WS.ohInPL(r) && PER_MONTH[r.freq] && !r.end) t += (+r.amount || 0) * PER_MONTH[r.freq] - (r.vat ? WS.ohVatOf(r, (+r.amount || 0) * PER_MONTH[r.freq]) : 0); });
    return r2(t);
  };
  WS.ohFor = function (from, to) {
    var rows = WS.ohRows(); if (!rows.length) return { total: null, needs: 'your overheads (on Business, Overheads)' };
    var t = 0, list = [];
    rows.forEach(function (r) {
      if (!WS.ohInPL(r)) return;
      var v = 0;
      if (PER_MONTH[r.freq]) {
        var a = from, b = r.end && r.end < to ? r.end : to;
        if (b >= a) { var gross = (+r.amount || 0) * PER_MONTH[r.freq] * 12 / 365 * (days(a, b) + 1); v = gross - WS.ohVatOf(r, gross); }
      } else WS.ohOccur(r, from, to).forEach(function (o) { v += o.amount - WS.ohVatOf(r, o.amount); });
      v = r2(v); if (v) { t += v; list.push({ name: r.name, cat: r.cat, amount: v }); }
    });
    return { total: r2(t), list: list, needs: '' };
  };
  /* cash: the payments between two dates, with VAT, for the Business cashflow. Parts rows are left out (bills cover what is
     bought), and wages for someone on Fitter pay (pay covers them); a payment that is a bill in Bills in is left to the bill. */
  WS.ohCash = function (from, to, o) {
    o = o || {};
    var rows = WS.ohRows(), bills = WS.ohBills(), t = 0, list = [], used = {};
    rows.forEach(function (r) {
      if (r.cat === 'Parts' && !o.parts) return;
      if (WS.ohFitter(r) && !o.pay) return;
      WS.ohOccur(r, from, to).forEach(function (x) {
        if (WS.ohBillFor(r, x.date, bills, used)) return;
        t += x.amount; list.push({ name: r.name, date: x.date, amount: x.amount });
      });
    });
    return { total: rows.length ? r2(t) : null, list: list };
  };
  /* VAT on the rows paid between two dates (to reclaim); payments that are a bill are left to the bill's VAT, and parts rows
     to the parts bills */
  WS.ohVatIn = function (from, to) {
    var t = 0, bills = WS.ohBills(), used = {};
    WS.ohRows().forEach(function (r) {
      if (!r.vat || r.cat === 'VAT' || r.cat === 'Parts') return;   // parts: the VAT is on the bills and purchases themselves
      WS.ohOccur(r, from, to).forEach(function (x) { if (!WS.ohBillFor(r, x.date, bills, used)) t += WS.ohVatOf(r, x.amount); });
    });
    return r2(t);
  };
  /* the as and when rows still going: { rows, total } a month, with VAT, as it leaves the bank */
  WS.ohLoose = function (rows) {
    var T = WS.day(0), list = (rows || WS.ohRows()).filter(function (r) { return undated(r) && +r.amount > 0 && (!r.end || r.end >= T); });
    return { rows: list, total: r2(list.reduce(function (s, r) { return s + (+r.amount || 0); }, 0)) };
  };
  WS.ohLooseText = function () {
    var l = WS.ohLoose(); if (!l.rows.length) return '';
    return 'As and when: ' + money(l.total) + ' a month, not dated (' + l.rows.map(function (r) { return r.name; }).join(', ') + '). Paid when the cash is there, so it is not in any week here.';
  };
  WS.ohRuleText = function (r) {
    if (undated(r)) return 'as and when, about ' + money(r.amount) + ' a month, no set date';
    if (r.freq === 'monthly') return 'every month on the ' + (r.day === 'last' ? 'last day' : (+r.day || '?') + ordinal(+r.day || 0));
    var f = (FREQ.filter(function (x) { return x[0] === r.freq; })[0] || ['', ''])[1].toLowerCase();
    return r.freq === 'once' ? 'once, on ' + dmy(r.date) : f + (r.date ? ' from ' + dmy(r.date) : '');
  };

  /* ---------------- loading their cash flow spreadsheet ---------------- */
  var GROUP_RX = [[/^main creditors/i, 'Main creditors'], [/^parts$/i, 'Parts'], [/^general expen[cs]es$/i, 'General expenses'], [/^aged debt/i, 'Aged debt'], [/^vat$/i, 'VAT'],
    [/^vehicle lease deposit/i, 'Vehicle lease deposit'], [/^asset purchase/i, 'Asset purchase'], [/^fuel$/i, 'Fuel'], [/^wages/i, 'Wages and salaries'], [/^capital expenditure/i, 'Capital expenditure'],
    [/^personal drawings/i, 'Personal drawings'], [/^main debtors/i, 'Customers']];
  function num(v) { if (v == null || v === '') return 0; var n = typeof v === 'number' ? v : parseFloat(String(v).replace(/[£,\s]/g, '')); return isNaN(n) ? 0 : n; }
  function norm(s) { return String(s || '').toLowerCase().replace(/[^a-z]/g, '').replace(/(.)\1+/g, '$1'); }
  function staff() { return ((WS.state.settings || {}).fitters || []).filter(function (f) { return f && !f.inactive && !f.ownerUnpaid; }); }
  function matchStaff(name) {
    var a = norm(name); if (!a) return null;
    return staff().filter(function (f) {
      var b = norm(String(f.name || '').split(' ')[0]);
      return b && (a === b || ((a.indexOf(b) === 0 || b.indexOf(a) === 0) && Math.abs(a.length - b.length) <= 1));
    })[0] || null;
  }
  function serial(n) { return new Date(Date.UTC(1899, 11, 30) + Math.round(+n) * 86400000).toISOString().slice(0, 10); }
  WS.cfSerial = serial;
  function headerRow(aoa) {
    for (var r = 0; r < Math.min(aoa.length, 30); r++) {
      var row = aoa[r] || [], idx = [];
      row.forEach(function (v, k) { if (typeof v === 'number' && v > 40000 && v < 60000) idx.push(k); else if (v instanceof Date) idx.push(k); });
      if (idx.length >= 4) return { r: r, cols: idx, weeks: idx.map(function (k) { var v = row[k]; return monday(v instanceof Date ? WS.iso(v) : serial(v)); }) };
    }
    return null;
  }
  /* VAT-able, from the kind of payment (the sheet does not say). Every one is a suggestion the office checks before Save.
     [test, VAT-able, sure]: not sure ones say so on the row. */
  var VAT_RULES = [
    [/hmrc|paye|\bvat\b|nest\b|pension|salar|wage|drawing/i, false, true],
    [/insur|premium credit/i, false, true],
    [/loan|bounce|funding circle|flex|amex|credit card|klarna/i, false, true],
    [/dvla|tax\b|licen[cs]|mot lane|dvsa|test fee/i, false, true],
    [/college|training/i, false, false],
    [/water/i, false, false],
    [/rent|rates/i, true, false],
    [/finance|financial|lease|leasing|autolease|hire/i, true, false],
    [/deposit/i, true, false],
    [/edf|electric|gas|energy|phone|4com|\bee\b|internet|broadband|xero|apple|software|telematic|tracker|waste|rags|mewa|thirsty|directory|media|social|health|safety|uniform|recovery|site services|fuel|parts|ashwell|gym|clean|pump|calibration|it system|truckfile|poly|block|lift|expen/i, true, true]
  ];
  function vatGuess(name, cat) {
    if (cat === 'Wages and salaries' || cat === 'VAT' || cat === 'Personal drawings') return { vat: false, sure: true };
    var hit = VAT_RULES.filter(function (x) { return x[0].test(name); })[0];
    if (hit) return { vat: hit[1], sure: hit[2] };
    if (cat === 'Parts' || cat === 'Fuel') return { vat: true, sure: true };
    return { vat: true, sure: false };
  }
  /* the day of the month that puts a monthly payment in the same weeks as the sheet */
  function bestDay(weeks, at) {
    var want = {}; at.forEach(function (k) { want[weeks[k]] = 1; });
    var lo = weeks[0], hi = add(weeks[weeks.length - 1], 6), best = null;
    for (var d = 1; d <= 28; d++) {
      var got = {};
      for (var m = addMonths(lo.slice(0, 8) + '01', -1, 1); m <= hi; m = addMonths(m, 1, 1)) {
        var x = ymd(+m.slice(0, 4), +m.slice(5, 7), d); if (x < lo || x > hi) continue;
        got[monday(x)] = 1;
      }
      var hit = 0, miss = 0, extra = 0;
      Object.keys(want).forEach(function (w) { if (got[w]) hit++; else miss++; });
      Object.keys(got).forEach(function (w) { if (!want[w] && w >= weeks[at[0]] && w <= weeks[at[at.length - 1]]) extra++; });
      var score = hit * 2 - miss - extra;
      if (!best || score > best.score) best = { score: score, exact: !miss && !extra, d: d };
    }
    return best;
  }
  /* how often a line goes, from the weeks it shows in */
  function infer(weeks, hit, cat) {
    var at = []; hit.forEach(function (v, k) { if (v) at.push(k); });
    var gaps = []; for (var k = 1; k < at.length; k++) gaps.push(at[k] - at[k - 1]);
    var firstW = weeks[at[0]], lastIdx = at[at.length - 1], amt = r2(hit[lastIdx]);
    var vary = at.some(function (k) { return r2(hit[k]) !== amt; }) ? 'The amounts change in the sheet; it carries on at ' + money(amt) + '.' : '';
    var oneOffCats = ['General expenses', 'Aged debt', 'Vehicle lease deposit', 'Asset purchase', 'Capital expenditure', 'VAT'];
    if (at.length === 1) return { freq: 'once', date: firstW, amount: amt, check: cat === 'Main creditors' ? 'Only once in the sheet (week of ' + dmy(firstW) + '). A one-off, or how often does it go?' : '' };
    if (at.length < 3 && oneOffCats.indexOf(cat) >= 0) return { freq: 'once', date: weeks[lastIdx], amount: amt, check: '' };
    var o, maxGap = Math.max.apply(null, gaps), allOne = gaps.every(function (g) { return g === 1; });
    if (allOne || (at.length >= 6 && maxGap <= 3)) o = { freq: 'weekly', date: firstW, amount: amt, check: vary };
    else {
      var fit = bestDay(weeks, at), four = gaps.every(function (g) { return g === 4; });
      if (gaps.every(function (g) { return g >= 3 && g <= 5; })) o = { freq: 'monthly', day: fit.d, amount: amt, check: four && !fit.exact ? 'Every 4 weeks in the sheet: every month or every 4 weeks? Showing every month. ' + vary : fit.exact ? vary : 'About once a month in the sheet. Which day of the month does it go? ' + vary };
      else o = { freq: 'monthly', day: fit.d, amount: amt, check: 'Not sure how often it goes from the sheet. Showing every month. ' + vary };
    }
    if (lastIdx < weeks.length - 4) { o.end = add(weeks[lastIdx], 6); o.check = ('Stops after the week of ' + dmy(weeks[lastIdx]) + ' in the sheet, so it ends there. Still paid? Clear Until to carry it on. ' + (o.check || '')).trim(); }
    o.check = String(o.check || '').trim();
    return o;
  }
  /* sheets: { tab name: rows of cells }. Returns the rows it would make and what it found, nothing is saved here. */
  WS.ohImport = function (sheets) {
    var names = Object.keys(sheets), rep = { rows: [], inLines: [], skipped: [], totals: [], weeks: null };
    function find(rx) { return names.filter(function (n) { return rx.test(String(n).trim()); })[0]; }
    var outName = find(/^cash\s*out$/i), inName = find(/^cash\s*in$/i);
    if (!outName) { rep.error = 'No "Cash out" tab in that spreadsheet.'; return rep; }
    function read(name, dir) {
      var aoa = sheets[name] || [], h = headerRow(aoa);
      if (!h) { rep.error = 'No row of week dates found on the "' + name + '" tab.'; return; }
      if (!rep.weeks) rep.weeks = h.weeks;
      var cat = dir === 'in' ? 'Customers' : 'Main creditors', sums = h.cols.map(function () { return 0; }), stated = null;
      for (var r = h.r + 1; r < aoa.length; r++) {
        var row = aoa[r] || [], nm = String(row[0] == null ? '' : row[0]).trim(), vals = h.cols.map(function (k) { return r2(num(row[k])); });
        var any = vals.some(function (v) { return v; });
        if (/^total/i.test(nm)) { stated = vals; continue; }
        var g = GROUP_RX.filter(function (x) { return x[0].test(nm); })[0];
        if (g) { cat = g[1]; if (!any) continue; }
        if (!nm && !any) continue;
        if (!any) { rep.skipped.push({ name: nm, why: 'no amounts in the sheet' }); continue; }
        if (!nm) nm = cat;
        vals.forEach(function (v, k) { sums[k] = r2(sums[k] + v); });
        if (dir === 'in') {
          if (/ad.?hoc/i.test(nm)) { var a = infer(h.weeks, vals, 'Expected'); rep.inLines.push({ id: uid('cf'), name: nm, dir: 'in', group: 'Expected', amount: a.amount, freq: a.freq, first: a.date || h.weeks[0], fromSheet: true }); }
          else rep.skipped.push({ name: nm, why: 'money in comes from the invoices', dir: 'in' });
          continue;
        }
        var wk = {}; h.weeks.forEach(function (w, k) { wk[w] = vals[k]; });
        var inf = infer(h.weeks, vals, cat), vg = vatGuess(nm, cat);
        var it = { id: uid('oh'), name: nm.slice(0, 80), cat: cat, freq: inf.freq, amount: r2(inf.amount), vat: vg.vat, weeks: wk, fromSheet: true };
        if (inf.freq === 'monthly') it.day = inf.day; else it.date = inf.date;
        if (inf.end) it.end = inf.end;
        var chk = inf.check || '';
        if (!vg.sure) chk = (chk + ' VAT-able worked out from the name: check.').trim();
        if (cat === 'Wages and salaries') { var f = matchStaff(nm); if (f) { it.fitterId = f.id; chk = (chk + ' This is ' + f.name + ' on Fitter pay: after the sheet, their pay comes from there.').trim(); } }
        if (chk) it.check = chk;
        rep.rows.push(it);
      }
      rep.totals.push({ dir: dir, tab: name, stated: stated, ours: sums, match: !!stated && stated.every(function (v, k) { return Math.abs(v - sums[k]) < 0.005; }) });
    }
    read(outName, 'out');
    if (inName && !rep.error) read(inName, 'in');
    return rep;
  };
  function withXlsx(go) {
    if (window.XLSX) return go(window.XLSX);
    var s = document.createElement('script');
    s.src = 'https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js';
    s.onload = function () { go(window.XLSX); };
    s.onerror = function () { WS.toast('Could not load the Excel reader. Check the internet and try again.', 'bad'); };
    document.head.appendChild(s);
  }
  WS.ohWithXlsx = withXlsx;
  /* a loaded sheet becomes the suggestion on the Overheads tab: rows from the last sheet are swapped, rows typed in stay */
  WS.ohSuggest = function (rep, file) {
    if (rep.error) { WS.toast(rep.error, 'bad'); return false; }
    var cur = WS.ohSaved();
    var keep = cur.old ? [] : cur.rows.filter(function (r) { return !r.fromSheet; });
    O.ohEdit = { rows: keep.concat(rep.rows), source: 'sheet', file: file || 'your spreadsheet', rep: rep, sheet: { from: rep.weeks[0], to: rep.weeks[rep.weeks.length - 1] }, inLines: rep.inLines };
    if (O.biz) O.biz.tab = 'oh';
    if (O.screen !== 'business') O.go('business'); else O.render();
    return true;
  };
  WS.ohPickSheet = function () {
    var inp = document.createElement('input'); inp.type = 'file'; inp.accept = '.xlsx,.xls,.xlsm'; inp.style.display = 'none';
    inp.onchange = function () {
      var f = inp.files && inp.files[0]; if (!f) return;
      withXlsx(function (X) {
        var rd = new FileReader();
        rd.onload = function () {
          try {
            var wb = X.read(new Uint8Array(rd.result), { type: 'array' }), sheets = {};
            wb.SheetNames.forEach(function (n) { sheets[n] = X.utils.sheet_to_json(wb.Sheets[n], { header: 1, raw: true, defval: '' }); });
            WS.ohSuggest(WS.ohImport(sheets), f.name);
          } catch (e) { WS.toast('That file could not be read as a spreadsheet.', 'bad'); }
        };
        rd.readAsArrayBuffer(f);
      });
    };
    document.body.appendChild(inp); inp.click(); setTimeout(function () { inp.remove(); }, 60000);
  };

  /* ---------------- the Overheads tab on Business ---------------- */
  var css = document.createElement('style');
  css.textContent = '.oh-list{display:flex;flex-direction:column;gap:0}.oh-row,.oh-headrow{display:grid;grid-template-columns:minmax(150px,2.2fr) 1.2fr 1.1fr 0.9fr 64px 1.3fr 1.1fr 30px;gap:6px;align-items:start;padding:6px 0;border-bottom:1px solid var(--line)}' +
    '.oh-headrow{font-size:12px;color:var(--muted);font-weight:600;border-bottom:2px solid var(--line)}.oh-row .in{width:100%;min-width:0;padding:6px 7px;font-size:13.5px}.oh-row .oh-v{display:flex;align-items:center;justify-content:center;height:34px}' +
    '.oh-row .oh-v input{width:20px;height:20px}.oh-row .oh-x{background:none;border:0;color:var(--bad);font-size:20px;line-height:30px;cursor:pointer;padding:0}.oh-chk{grid-column:1/-1;font-size:12px;color:var(--warn,#a66b00);margin-top:-2px}' +
    '.oh-sub{grid-column:1/-1;font-size:11.5px;color:var(--muted);margin-top:-3px}.oh-lb{display:none}.oh-cat{font-size:12px;font-weight:700;padding:10px 0 2px;color:var(--muted);text-transform:uppercase;letter-spacing:.03em}' +
    '.oh-sug{border-left:4px solid var(--warn,#d99a00);padding:8px 10px;margin-bottom:10px;background:var(--bg2,#f9f6ee);border-radius:6px}' +
    '.oh-row>div{min-width:0}.oh-row .in[type=date]{padding-top:5px;padding-bottom:5px}' +
    '@media(max-width:860px){.oh-headrow{display:none}.oh-row{grid-template-columns:1fr 1fr;padding:12px 0;position:relative;row-gap:8px}.oh-row .oh-name{grid-column:1/-1;padding-right:34px}' +
    '.oh-lb{display:block;font-size:11.5px;color:var(--muted);margin-bottom:2px}.oh-row .oh-v{flex-direction:column;align-items:flex-start;justify-content:flex-start;height:auto}' +
    '.oh-row .oh-x{position:absolute;top:26px;right:0;width:30px}}';
  document.head.appendChild(css);

  function blank() { return { id: uid('oh'), name: '', cat: 'Main creditors', freq: 'monthly', day: 1, amount: '', vat: true, blank: true }; }
  function editing() {
    if (O.ohEdit) return O.ohEdit;
    var s = WS.ohSaved(), sug = (WS.state.settings || {}).overheadsSuggest;
    if (!s.rows.length && sug && Array.isArray(sug.rows) && sug.rows.length && !O.ohSugHidden) {
      var rows = JSON.parse(JSON.stringify(sug.rows));
      rows.forEach(function (r) {   // wages for someone on Fitter pay: matched on this system's own people, as loading the sheet does
        if (r.cat !== 'Wages and salaries' || r.fitterId) return;
        var f = matchStaff(r.name); if (f) { r.fitterId = f.id; r.check = ((r.check || '') + ' This is ' + f.name + ' on Fitter pay: after the sheet, their pay comes from there.').trim(); }
      });
      return (O.ohEdit = { rows: rows, source: 'suggest', file: sug.file || 'your cash flow sheet', sheet: sug.sheet || null, inLines: sug.inLines || [] });
    }
    return { rows: s.rows.length ? s.rows : [blank()], source: s.old ? 'old' : 'saved' };
  }
  function dayCell(r) {
    if (undated(r)) return '<div class="muted sm" id="ohNd_' + r.id + '" style="padding:8px 0 0">No set date</div>';
    if (r.freq === 'monthly') {
      return '<select class="in" id="ohDay_' + r.id + '" aria-label="Day of the month">' + Array.apply(null, { length: 31 }).map(function (z, i) { var d = i + 1; return '<option value="' + d + '"' + (+r.day === d ? ' selected' : '') + '>The ' + d + ordinal(d) + '</option>'; }).join('') +
        '<option value="last"' + (r.day === 'last' ? ' selected' : '') + '>Last day</option></select>';
    }
    return '<input class="in" type="date" id="ohDt_' + r.id + '" aria-label="Date" value="' + esc(r.date || '') + '">';
  }
  function rowHtml(r) {
    var why = r.blank ? '' : WS.ohWhyNotPL(r);
    return '<div class="oh-row" data-ohrow="' + esc(r.id) + '">' +
      '<div class="oh-name"><span class="oh-lb">What it is</span><input class="in" id="ohN_' + r.id + '" maxlength="80" value="' + esc(r.name || '') + '" placeholder="Like: Rent" aria-label="What it is"></div>' +
      '<div><span class="oh-lb">How often</span><select class="in" id="ohF_' + r.id + '" data-ohf="' + esc(r.id) + '" aria-label="How often">' + FREQ.map(function (f) { return '<option value="' + f[0] + '"' + (f[0] === r.freq ? ' selected' : '') + '>' + f[1] + '</option>'; }).join('') + '</select></div>' +
      '<div data-ohday="' + esc(r.id) + '"><span class="oh-lb">Day it comes out</span>' + dayCell(r) + '</div>' +
      '<div><span class="oh-lb">Amount £</span><input class="in" id="ohA_' + r.id + '" type="number" inputmode="decimal" min="0" step="0.01" value="' + (r.amount === '' || r.amount == null ? '' : r2(r.amount)) + '" aria-label="Amount"></div>' +
      '<div class="oh-v"><span class="oh-lb">VAT-able</span><input type="checkbox" id="ohV_' + r.id + '"' + (r.vat ? ' checked' : '') + ' aria-label="VAT-able"></div>' +
      '<div><span class="oh-lb">Category</span><select class="in" id="ohC_' + r.id + '" aria-label="Category">' + CATS.map(function (c) { return '<option' + (c === r.cat ? ' selected' : '') + '>' + esc(c) + '</option>'; }).join('') + '</select></div>' +
      '<div><span class="oh-lb">Until (if it stops)</span><input class="in" type="date" id="ohE_' + r.id + '" value="' + esc(r.end || '') + '" aria-label="Until"></div>' +
      '<button type="button" class="oh-x" data-ohdel="' + esc(r.id) + '" title="Take this row off" aria-label="Take ' + esc(r.name || 'this row') + ' off">&times;</button>' +
      (r.check ? '<div class="oh-chk">Check: ' + esc(r.check) + '</div>' : '') +
      (why || r.note ? '<div class="oh-sub">' + esc([why ? 'Not in profit and loss: ' + why + '.' : '', r.note || ''].filter(Boolean).join(' ')) + '</div>' : '') +
      '</div>';
  }
  WS.ohView = function () {
    var E = editing(), s = WS.ohSaved(), pend = E.source === 'sheet' || E.source === 'suggest';
    var pl = WS.ohMonthly(s.rows), cash = 0;
    s.rows.forEach(function (r) { if (PER_MONTH[r.freq] && !r.end) cash += (+r.amount || 0) * PER_MONTH[r.freq]; });
    var rep = E.rep, chk = E.rows.filter(function (r) { return r.check; }).length, outT = rep ? rep.totals.filter(function (t) { return t.dir === 'out'; })[0] : null;
    var banner = pend ? '<div class="oh-sug" id="ohSug"><b>Suggested from ' + esc(E.file) + '.</b> ' + E.rows.filter(function (r) { return r.fromSheet; }).length + ' outgoings, one row each, in the order on the sheet. ' +
      'The sheet does not say the day or VAT: the day is worked out from the week each one goes out, and VAT-able from the kind of payment. ' + (chk ? chk + ' rows say Check. ' : '') +
      (outT ? (outT.match ? 'Every week of the sheet adds up to its own Total Cash Out. ' : 'Some weeks of the sheet do not add up to its own Total Cash Out. ') : '') +
      '<b>Nothing is used until you press Save.</b> <button type="button" class="lnk" id="ohSugNo">Not now</button></div>' : '';
    var list = '<div class="oh-list" id="ohList"><div class="oh-headrow"><div>What it is</div><div>How often</div><div>Day it comes out</div><div>Amount £</div><div style="text-align:center">VAT-able</div><div>Category</div><div>Until</div><div></div></div>' +
      E.rows.map(rowHtml).join('') + '</div>';
    return '<div class="card" id="bzOhCard"><div class="ch"><h2>Overheads</h2><div class="inline" style="gap:6px"><button class="btn alt sm" id="ohLoad">Load your cash flow sheet</button></div></div>' +
      '<div class="hint" style="margin-bottom:10px">One row for each outgoing: what it is, the day it comes out, the amount as it leaves the bank (with VAT when it is VAT-able), VAT-able or not, and its category. ' +
      'Profit and loss takes each row\'s monthly worth before VAT; Cashflow and the Cash flow forecast take each payment on its day; the VAT on VAT-able rows counts as VAT to claim back. ' +
      'As and when is for ones paid when the cash is there: put a typical month; profit and loss counts it, and the Cash flow shows it as one line with no date. Only you and people with See money see these.</div>' +
      banner + list +
      '<div class="inline" style="gap:10px;flex-wrap:wrap;margin-top:12px"><button class="btn alt sm" id="ohAdd">Add a row</button><button class="btn" id="bzOhSave">Save overheads</button><span class="muted sm" id="ohTot">' +
      (pl == null ? 'Nothing saved yet.' : 'In profit and loss: ' + money(pl) + ' a month before VAT. Going out: about ' + money(cash) + ' a month with VAT, ' + s.rows.length + ' row' + (s.rows.length === 1 ? '' : 's') + (s.at ? ', saved ' + esc(WS.dateUK(String(s.at).slice(0, 10))) + (s.by ? ' by ' + esc(s.by) : '') : '') + '.') +
      (s.old ? ' Carried over from the monthly boxes.' : '') + '</span></div></div>';
  };

  /* what is on the screen now, as rows (keeps what is not on the screen: the sheet's weeks, who is on Fitter pay) */
  function readRows(E) {
    var by = {}; E.rows.forEach(function (r) { by[r.id] = r; });
    var out = [], bad = '';
    document.querySelectorAll('[data-ohrow]').forEach(function (el) {
      var id = el.dataset.ohrow, r0 = by[id] || { id: id }, g = function (p) { var x = $(p + id); return x ? x.value : ''; };
      var r = JSON.parse(JSON.stringify(r0));
      r.name = g('ohN_').trim(); r.freq = g('ohF_') || 'monthly'; r.cat = g('ohC_') || 'Main creditors'; r.vat = !!($('ohV_' + id) && $('ohV_' + id).checked); r.end = g('ohE_');
      var a = g('ohA_').trim();
      if (undated(r)) { delete r.day; delete r.date; }
      else if ($('ohDay_' + id)) { var dv = g('ohDay_'); r.day = dv === 'last' ? 'last' : +dv; delete r.date; } else { r.date = g('ohDt_'); delete r.day; }
      r.amount = a === '' ? '' : Number(a);
      r._blank = !r.name && a === '';
      out.push(r);
      if (r._blank) return;
      if (!r.name) bad = bad || 'Say what each row is (a row with an amount has no name).';
      else if (a === '' || isNaN(r.amount) || r.amount < 0 || r.amount > 10000000) bad = bad || r.name + ': the amount is £0 or more.';
      else if (r.freq !== 'monthly' && !undated(r) && !okDate(r.date)) bad = bad || r.name + ': put the date it comes out.';
      else if (r.end && !okDate(r.end)) bad = bad || r.name + ': Until is a date.';
      else if (r.end && r.freq !== 'monthly' && r.date && r.end < r.date) bad = bad || r.name + ': Until is before the date it comes out.';
    });
    return { rows: out, bad: bad };
  }
  /* the same rows, whatever the key order or an empty part, and what the screen does not show */
  function plain(rows) {
    return JSON.stringify(rows.filter(function (r) { return !r._blank && !r.blank; }).map(function (r) {
      var o = {}; ['id', 'name', 'cat', 'freq', 'day', 'date', 'amount', 'vat', 'end'].forEach(function (k) { var v = r[k]; if (v === '' || v == null) return; o[k] = k === 'amount' ? r2(v) : k === 'vat' ? !!v : v; });
      if (o.freq === 'monthly') delete o.date; else delete o.day;
      if (o.freq === 'asandwhen') delete o.date;
      return o;
    }));
  }
  function ruleOf(r) { return JSON.stringify([r.freq, r.freq === 'monthly' ? r.day : undated(r) ? '' : r.date, r2(r.amount), r.end || '']); }
  function keepScreen() { var E = editing(); if (!document.getElementById('ohList')) return E; var x = readRows(E); E.rows = x.rows.map(function (r) { var b = r._blank; delete r._blank; if (b) r.blank = true; else delete r.blank; return r; }); O.ohEdit = E; return E; }

  WS.ohWire = function () {
    if (!$('bzOhCard')) return;
    document.querySelectorAll('[data-ohf]').forEach(function (s) {
      s.onchange = function () {
        var id = s.dataset.ohf, cell = document.querySelector('[data-ohday="' + id + '"]'); if (!cell) return;
        var old = $('ohDt_' + id), dold = $('ohDay_' + id), r = { id: id, freq: s.value, day: dold ? dold.value : 1, date: old ? old.value : WS.day(0) };
        if (s.value === 'monthly' && old && okDate(old.value)) r.day = +old.value.slice(8, 10);
        if (s.value !== 'monthly' && !old) r.date = dold ? ymd(+WS.day(0).slice(0, 4), +WS.day(0).slice(5, 7), dold.value === 'last' ? 31 : +dold.value) : WS.day(0);
        cell.innerHTML = '<span class="oh-lb">Day it comes out</span>' + dayCell(r);
      };
    });
    if ($('ohAdd')) $('ohAdd').onclick = function () { var E = keepScreen(); E.rows.push(blank()); O.ohEdit = E; O.render(); var n = E.rows[E.rows.length - 1]; setTimeout(function () { var x = $('ohN_' + n.id); if (x) x.focus(); }, 30); };
    document.querySelectorAll('[data-ohdel]').forEach(function (b) {
      b.onclick = function () { var E = keepScreen(); E.rows = E.rows.filter(function (r) { return r.id !== b.dataset.ohdel; }); if (!E.rows.length) E.rows.push(blank()); O.ohEdit = E; O.render(); WS.toast('Row taken off. Save to keep it that way.', ''); };
    });
    if ($('ohLoad')) $('ohLoad').onclick = function () { WS.ohPickSheet(); };
    if ($('ohSugNo')) $('ohSugNo').onclick = function () { if (O.ohEdit && O.ohEdit.source === 'suggest') O.ohSugHidden = true; O.ohEdit = null; O.render(); };
    $('bzOhSave').onclick = function () {
      var E = editing(), x = readRows(E), cur = WS.ohSaved(), pend = E.source === 'sheet' || E.source === 'suggest';
      if (x.bad) { WS.toast(x.bad, 'bad'); return; }
      var rows = x.rows.filter(function (r) { return !r._blank; });
      /* a Save with nothing changed writes nothing (the rows carried over from the boxes before included: they stay as they are) */
      if (!pend && plain(rows) === plain(cur.rows)) { WS.toast('Nothing changed.', 'ok'); return; }
      var was = {}; cur.rows.forEach(function (r) { was[r.id] = r; });
      rows = rows.map(function (r) {
        delete r._blank; delete r.blank; delete r.check;
        if (r.freq === 'monthly') delete r.date; else delete r.day;
        if (undated(r)) { delete r.date; delete r.weeks; }   // as and when: no dated weeks from a sheet either
        r.amount = r2(r.amount); if (!r.end) delete r.end;
        // a changed rule takes over from the weeks the sheet (or the grid) had: the new figure is what is wanted
        var w0 = was[r.id] || (pend ? null : r);
        if (r.weeks && w0 && ruleOf(w0) !== ruleOf(r)) delete r.weeks;
        if (!pend && !was[r.id]) delete r.weeks;
        if (r.cat !== 'Wages and salaries') delete r.fitterId;
        return r;
      });
      var s = WS.state.settings, o = { rows: rows, at: WS.nowStamp(), by: who() };
      var sheet = pend && E.sheet ? E.sheet : cur.sheet;
      if (sheet && rows.some(function (r) { return r.fromSheet; })) o.sheet = sheet;
      s.overheads = o;
      if (pend && E.inLines && E.inLines.length) {   // the regular money in on the sheet (ad-hoc customers) goes on the Cash flow forecast
        var c = s.cashflow ? JSON.parse(JSON.stringify(s.cashflow)) : {};
        c.items = (Array.isArray(c.items) ? c.items : []).filter(function (it) { return !it.fromSheet; }).concat(E.inLines);
        s.cashflow = c;
      }
      if (s.overheadsSuggest) delete s.overheadsSuggest;
      O.ohEdit = null;
      WS.save();
      WS.toast('Overheads saved: ' + rows.length + ' row' + (rows.length === 1 ? '' : 's') + '.', 'ok');
      O.render();
    };
  };
})();
