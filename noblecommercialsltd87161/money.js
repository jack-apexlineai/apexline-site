/* Money: one section for everything in and out. A View dropdown at the top picks
   the overview, invoices out (what customers owe us), bills in (what we owe our
   suppliers) or fitter and staff pay. The last view chosen is remembered.
   The invoice and fitter pay screens themselves live in office3.js and fitterpay.js.
   Loaded before office3.js, which boots the app. */
(function () {
  var $ = WS.$, esc = WS.esc, O = WS.O;
  var S = O.SCREENS, W = O.WIRE;
  var pill = O.pill, stat = O.stat, head = O.head, empty = O.empty;

  var VIEWS = [
    ['overview', 'Overview'],
    ['unbilled', 'Money not invoiced'],
    ['report', 'Monthly report'],
    ['invoices', 'Invoices out (receivables)'],
    ['credit', 'Credit control'],
    ['efficiency', 'Efficiency per fitter'],
    ['profit', 'Profit and pay per fitter'],
    ['prices', 'Price list'],
    ['bills', 'Bills in (payables)'],
    ['pay', 'Fitter and staff pay']
  ];
  var VKEY = String(WS.KEY).split(':')[0] + ':moneyView';
  var BILL_TYPES = ['Parts', 'Tyres', 'Oil and fluids', 'Test fees', 'Subcontract', 'Waste and disposal', 'Other'];

  O.billFilter = 'all';

  function r2(n) { return Math.round((+n || 0) * 100) / 100; }
  function sum(list, k) { return r2(list.reduce(function (s, x) { return s + (+x[k] || 0); }, 0)); }
  function inMonth(d) { return String(d || '').slice(0, 7) === WS.day(0).slice(0, 7); }
  function overdue(x) { return !x.paid && x.due < WS.day(0); }
  function bills() { return WS.state.bills || (WS.state.bills = []); }   // the bills kept here (changed here)
  function allBills() { return WS.billsAll ? WS.billsAll() : bills(); }  // what Money shows: with the bills read from Xero, each bill once (xero-bills.js)
  function owe(b) { return WS.billOwed ? WS.billOwed(b) : (b.paid ? 0 : +b.total || 0); }
  function sumOwe(list) { return r2(list.reduce(function (s, b) { return s + owe(b); }, 0)); }
  function bpill(b) { return WS.billPill ? WS.billPill(b) : ''; }
  function byDue(a, b) { return a.due.localeCompare(b.due); }
  function n(k, one, many) { return k + ' ' + (k === 1 ? one : many); }

  /* ---------------- which view ---------------- */
  /* pay and profit per fitter: the owner only. Efficiency: the owner and See efficiency. The rest: See money. */
  function owner() { return WS.isOwner ? WS.isOwner() : true; }
  function seeView(x) {
    if (x[0] === 'pay' || x[0] === 'profit') return owner();
    if (x[0] === 'efficiency') return owner() || (WS.can && WS.can('efficiency'));
    return owner() || !WS.can || WS.can('money');
  }
  function okView(v) { return VIEWS.some(function (x) { return x[0] === v && seeView(x); }); }
  function firstView() { var f = VIEWS.filter(seeView)[0]; return f ? f[0] : 'overview'; }
  O.getMoneyView = function () {
    var v = '';
    try { v = localStorage.getItem(VKEY) || ''; } catch (e) { }
    return okView(v) ? v : (okView(O._moneyView) ? O._moneyView : firstView());
  };
  O.setMoneyView = function (v) {
    if (!okView(v)) v = firstView();
    O._moneyView = v;
    try { localStorage.setItem(VKEY, v); } catch (e) { }
  };

  function bar(v) {
    return '<div class="card tight mbar">' +
      '<div style="min-width:0"><div class="b">Money</div>' +
      '<div class="muted sm">Money in, money out, what is owed both ways' + (owner() ? ' and what the fitters are paid' : '') + '</div></div>' +
      '<label class="mpick"><span class="lb">View</span><select class="in" id="mView" aria-label="View">' +
      VIEWS.filter(seeView).map(function (x) {
        return '<option value="' + x[0] + '"' + (x[0] === v ? ' selected' : '') + '>' + esc(x[1]) + '</option>';
      }).join('') + '</select></label></div>';
  }

  S.money = function () {
    var v = O.getMoneyView();
    if (!okView(v)) return bar(v) + '<div class="card">' + empty('Nothing here for you.') + '</div>';
    var inner = v === 'report' && WS.MonthReport ? WS.MonthReport.screen() : v === 'unbilled' ? O.unbilledScreen() : v === 'invoices' ? S.invoices() : v === 'credit' ? creditScreen() : v === 'efficiency' ? O.effScreen() : v === 'profit' ? O.profitScreen() : v === 'prices' ? O.priceListScreen() : v === 'bills' ? billsScreen() : v === 'pay' ? S.fitterpay() : overview();
    if (v === 'pay' || v === 'profit') inner = O.payBar() + '<div class="payzone">' + inner + '</div>';   // blurred until the owner shows it
    return bar(v) + '<div class="mview" data-mview="' + v + '">' + inner + '</div>';
  };

  W.money = function () {
    var v = O.getMoneyView();
    if (!okView(v)) return;
    $('mView').onchange = function () {
      O.setMoneyView(this.value);
      window.scrollTo(0, 0);
      O.render();
    };
    if (v === 'report' && WS.MonthReport) WS.MonthReport.wire();
    else if (v === 'unbilled') O.wireUnbilled();
    else if (v === 'invoices') W.invoices();
    else if (v === 'pay') W.fitterpay();
    else if (v === 'bills') wireBills();
    else if (v === 'credit') { wireCredit(); if (O.wireAgedDebt) O.wireAgedDebt(); }
    else if (v === 'profit') O.wireProfit();
    else if (v === 'efficiency') O.wireEff();
    else if (v === 'prices') O.wirePriceList();
    else wireOverview();
  };

  /* ============================ overview ============================ */
  function overview() {
    var st = WS.state, inv = st.invoices, bl = allBills();
    var invM = inv.filter(function (i) { return inMonth(i.date); });
    var paidIn = inv.filter(function (i) { return i.paid && inMonth(i.paid); });
    var billM = bl.filter(function (b) { return inMonth(b.date); });
    var paidOut = bl.filter(function (b) { return b.paid && inMonth(b.paid); });
    var owedUs = inv.filter(function (i) { return !i.paid; }).concat((WS.xeroOwed ? WS.xeroOwed() : [])).sort(byDue);   // with what is unpaid in Xero
    var owedUsLate = owedUs.filter(overdue);
    var owedBy = bl.filter(function (b) { return !b.paid; }).sort(byDue);
    var owedByLate = owedBy.filter(overdue);
    var own = owner(), pp = WS.payPeriod('month'), fp = WS.fitterPay(pp[0], pp[1]);
    var month = WS.today().toLocaleDateString('en-GB', { month: 'long', year: 'numeric' });

    var inNet = sum(invM, 'net'), outNet = sum(billM, 'net'), pay = fp.totals.total;

    return head('Money overview', month + ' so far. Click any box to open the detail.') +

      '<div class="grid ' + (own ? 'g3' : 'g2') + '" style="margin-bottom:12px">' +
      stat('Money in this month', WS.money0(sum(invM, 'total')),
        'invoiced inc VAT · ' + WS.money0(sum(paidIn, 'total')) + ' paid in', 'ok', 'invoices') +
      stat('Money out this month', WS.money0(sum(billM, 'total')),
        'supplier bills inc VAT · ' + WS.money0(sum(paidOut, 'total')) + ' paid out', '', 'bills') +
      (own ? stat('Fitter pay this month', WS.money0(pay),
        'month so far, before tax and NI', 'payv', 'fitterpay') : '') +
      '</div>' +
      '<div class="grid g2" style="margin-bottom:16px">' +
      stat('Owed to us', WS.money0(sum(owedUs, 'total')),
        n(owedUs.length, 'unpaid invoice', 'unpaid invoices') + ' · ' + (owedUsLate.length ? WS.money0(sum(owedUsLate, 'total')) + ' overdue' : 'nothing overdue'),
        owedUsLate.length ? 'bad' : '', 'invoices') +
      stat('Owed by us', WS.money0(sumOwe(owedBy)),
        n(owedBy.length, 'bill', 'bills') + ' to pay · ' + (owedByLate.length ? WS.money0(sumOwe(owedByLate)) + ' overdue' : 'nothing overdue'),
        owedByLate.length ? 'warn' : '', 'bills') +
      '</div>' +

      '<div class="card"><div class="ch"><h2>This month, before VAT</h2></div>' +
      '<div class="tablewrap"><table class="tbl" id="mSum"><tbody>' +
      '<tr><td>Invoiced to customers<div class="muted sm">' + n(invM.length, 'invoice', 'invoices') + ', before VAT</div></td><td class="num b">' + WS.money(inNet) + '</td></tr>' +
      '<tr><td>Supplier bills<div class="muted sm">' + n(billM.length, 'bill', 'bills') + ' for parts, tyres, oil, tests and subcontract, before VAT</div></td><td class="num b">' + WS.money(outNet) + '</td></tr>' +
      (own ? '<tr><td>Fitter pay<div class="muted sm">' + n(fp.rows.length, 'fitter', 'fitters') + ', before tax and NI</div></td><td class="num b">' + WS.payV(WS.money(pay)) + '</td></tr>' : '') +
      '</tbody></table></div></div>' +

      '<div class="grid g2 m1">' +
      '<div class="card"><div class="ch"><h2>Owed to us, oldest first</h2><div class="sp"><button class="btn sm" data-go="credit">Credit control</button><button class="btn alt sm" data-go="invoices">All invoices</button></div></div>' +
      (owedUs.length ? '<div class="tablewrap"><table class="tbl"><tbody>' +
        owedUs.slice(0, 6).map(function (i) {
          var o = WS.operator(i.operatorId);
          if (i.fromXero) return '<tr><td>' + esc(WS.owedName(i)) + '<div class="muted sm">' + esc(i.no) + WS.fromXeroPill(i) + '</div></td><td class="num b">' + WS.money(i.total) + '<div>' + dueTag(i) + '</div></td></tr>';
          return '<tr class="click" data-minv="' + i.id + '"><td>' + esc(o ? o.name : '') + '<div class="muted sm">' + esc(i.no) + '</div></td>' +
            '<td class="num b">' + WS.money(i.total) + '<div>' + dueTag(i) + '</div></td></tr>';
        }).join('') + '</tbody></table></div>' : empty('Every invoice is paid.')) +
      '</div>' +
      '<div class="card"><div class="ch"><h2>Bills to pay next</h2><div class="sp"><button class="btn alt sm" data-go="bills">All bills</button></div></div>' +
      (owedBy.length ? '<div class="tablewrap"><table class="tbl" id="mBillsNext"><tbody>' +
        owedBy.slice(0, 6).map(function (b) {
          return '<tr' + (b.fromXero ? ' data-xbill="' + esc(b.xeroId) + '"' : '') + '><td>' + esc(b.supplier) + '<div class="muted sm">' + esc(b.type) + ' · ' + esc(b.ref) + bpill(b) + '</div></td>' +
            '<td class="num b">' + WS.money(owe(b)) + (owe(b) !== r2(b.total) ? '<div class="muted sm">of ' + WS.money(b.total) + '</div>' : '') + '<div>' + dueTag(b) + '</div></td></tr>';
        }).join('') + '</tbody></table></div>' : empty('No bills waiting to be paid.')) +
      '</div></div>';
  }

  function dueTag(x) {
    if (x.paid) return pill('paid ' + WS.dateShort(String(x.paid).slice(0, 10)), 'ok');
    if (overdue(x)) return pill('overdue', 'bad');
    var d = WS.daysBetween(WS.day(0), x.due);
    return pill('due ' + WS.dateShort(x.due), d <= 7 ? 'warn' : '');
  }

  /* ============================ credit control ============================
     Who owes what: every unpaid invoice with how late it is, a Chase button (in the demo nothing
     is really sent, the reminder is logged on the invoice) and the totals along the top. */
  function daysLate(i) { return WS.daysBetween(i.due, WS.day(0)); }
  function lastChase(i) { var c = i.chases || []; return c.length ? c[c.length - 1] : null; }
  function creditScreen() {
    var unpaid = WS.state.invoices.filter(function (i) { return !i.paid; }).concat((WS.xeroOwed ? WS.xeroOwed() : [])).sort(byDue);   // with what is unpaid in Xero
    var late = unpaid.filter(overdue);
    var chasedToday = unpaid.filter(function (i) { var c = lastChase(i); return c && String(c.at).slice(0, 10) === WS.day(0); });
    var by = {}, who = [];
    unpaid.forEach(function (i) {
      var k = i.operatorId || (i.fromXero ? 'xero:' + String(i.contactName).toLowerCase() : '');
      if (!by[k]) { by[k] = { op: WS.operator(i.operatorId), name: i.fromXero && !i.operatorId ? i.contactName : '', owed: 0, late: 0, n: 0, oldest: 0 }; who.push(by[k]); }
      by[k].owed += i.total; by[k].n++;
      if (overdue(i)) { by[k].late += i.total; by[k].oldest = Math.max(by[k].oldest, daysLate(i)); }
    });
    who.sort(function (a, b) { return b.late - a.late || b.owed - a.owed; });
    return head('Credit control', 'Who owes you, how late it is, and a reminder in one click') +
      '<div class="grid g4" style="margin-bottom:16px">' +
      stat('Owed to you', WS.money0(sum(unpaid, 'total')), n(unpaid.length, 'unpaid invoice', 'unpaid invoices'), unpaid.length ? 'warn' : 'ok') +
      stat('Overdue', WS.money0(sum(late, 'total')), late.length ? n(late.length, 'invoice', 'invoices') + ' past the due date' : 'nothing overdue', late.length ? 'bad' : 'ok') +
      stat('Oldest', late.length ? n(Math.max.apply(null, late.map(daysLate)), 'day', 'days') : 'None', late.length ? 'overdue' : 'nothing is late', late.length ? 'bad' : 'ok') +
      stat('Chased today', chasedToday.length, chasedToday.length ? 'reminders logged below' : 'no reminders sent yet today', chasedToday.length ? 'ok' : '') +
      '</div>' +

      (O.agedDebtCard ? O.agedDebtCard() : '') +
      '<div class="card"><div class="ch"><h2>Who owes what</h2></div>' +
      (who.length ? '<div class="tablewrap"><table class="tbl fitsm" id="ccWho"><thead><tr><th>Customer</th><th class="num hide-sm">Invoices</th><th class="num">Owed</th><th class="num">Overdue</th><th class="num hide-sm">Oldest</th></tr></thead><tbody>' +
        who.map(function (w) {
          return '<tr><td class="b">' + esc(w.op ? w.op.name : w.name || 'No customer') + (w.name ? ' <span class="pill warn">not matched</span>' : '') + '</td><td class="num hide-sm">' + w.n + '</td>' +
            '<td class="num b">' + WS.money(r2(w.owed)) + '</td>' +
            '<td class="num"' + (w.late ? ' style="color:var(--bad);font-weight:700"' : '') + '>' + (w.late ? WS.money(r2(w.late)) : '-') + '</td>' +
            '<td class="num hide-sm">' + (w.oldest ? n(w.oldest, 'day', 'days') : '-') + '</td></tr>';
        }).join('') + '</tbody></table></div>' : empty('Nobody owes you anything.')) + '</div>' +

      '<div class="card m1"><div class="ch"><h2>Unpaid invoices, most overdue first</h2></div>' +
      (unpaid.length ? '<div class="tablewrap"><table class="tbl fitsm" id="ccInv"><thead><tr><th>Customer</th><th class="hide-sm">Invoice</th><th class="hide-sm">Due</th><th>Days overdue</th><th class="num">Amount</th><th></th></tr></thead><tbody>' +
        unpaid.map(function (i) {
          var o = WS.operator(i.operatorId), d = daysLate(i), c = lastChase(i);
          if (i.fromXero) return '<tr><td class="b">' + esc(WS.owedName(i)) + '<div class="only-sm">' + esc(i.no) + WS.fromXeroPill(i) + '</div></td>' +
            '<td class="hide-sm">' + esc(i.no) + WS.fromXeroPill(i) + '</td><td class="hide-sm">' + esc(WS.dateShort(i.due)) + '</td>' +
            '<td>' + (d > 0 ? pill(n(d, 'day', 'days') + ' overdue', 'bad') : pill(d === 0 ? 'due today' : 'due in ' + n(-d, 'day', 'days'), d >= -7 ? 'warn' : '')) + '</td>' +
            '<td class="num b">' + WS.money(i.total) + '</td><td class="num"><button class="btn sm" data-ccxchase="' + esc(i.id) + '">Chase</button></td></tr>';
          var link = '<button type="button" class="linkbtn" data-ccview="' + i.id + '" style="background:none;border:0;padding:0;font:inherit;font-weight:500;color:var(--brand-ink);cursor:pointer;text-decoration:underline;text-underline-offset:2px">' + esc(i.no) + '</button>';
          return '<tr data-cc="' + i.id + '"><td class="b">' + esc(o ? o.name : '') + '<div class="only-sm">' + link + '</div></td>' +
            '<td class="hide-sm">' + link + '</td>' +
            '<td class="hide-sm">' + esc(WS.dateShort(i.due)) + '</td>' +
            '<td>' + (d > 0 ? pill(n(d, 'day', 'days') + ' overdue', 'bad') : pill(d === 0 ? 'due today' : 'due in ' + n(-d, 'day', 'days'), d >= -7 ? 'warn' : '')) +
            (c ? '<div class="muted sm" style="margin-top:4px">Reminder sent <span data-ago="' + esc(c.at) + '">' + esc(WS.agoText(c.at)) + '</span>' + ((i.chases || []).length > 1 ? ' (' + i.chases.length + ' sent)' : '') + '</div>' : '') + '</td>' +
            '<td class="num b">' + WS.money(i.total) + '</td>' +
            '<td class="num"><button class="btn sm" data-ccchase="' + i.id + '">Chase</button></td></tr>';
        }).join('') + '</tbody></table></div>' : empty('Every invoice is paid.')) + '</div>' +
      (O.xeroUnmatchedCard ? O.xeroUnmatchedCard() : '');
  }
  function wireCredit() {
    document.querySelectorAll('[data-ccxchase]').forEach(function (b) {
      b.onclick = function () { var x = WS.xeroOwed().filter(function (y) { return y.id === b.dataset.ccxchase; })[0]; if (x) O.chaseXero(x); };
    });
    document.querySelectorAll('[data-ccview]').forEach(function (b) { b.onclick = function () { O.invoiceView(b.dataset.ccview); }; });
    document.querySelectorAll('[data-ccchase]').forEach(function (b) {
      b.onclick = function () {
        var i = WS.invoice(b.dataset.ccchase), o = WS.operator(i.operatorId) || {};
        i.chases = i.chases || [];
        i.chases.push({ at: WS.stampSec(), by: (WS.me && WS.me() ? WS.me().first : '') || 'Office' });
        var d = daysLate(i);
        WS.notify((o.contact ? o.contact + ', ' : '') + (o.name || ''), 'email', 'Reminder: invoice ' + i.no,
          WS.wording ? WS.wording('chase', { first: String(o.contact || '').split(' ')[0] || 'there', invoice: i.no, amount: WS.money(i.total), when: d > 0 ? 'is now ' + n(d, 'day', 'days') + ' overdue.' : 'is due on ' + WS.dateShort(i.due) + '.' })
            : 'Invoice ' + i.no + ' for ' + WS.money(i.total) + (d > 0 ? ' is now ' + n(d, 'day', 'days') + ' overdue.' : ' is due on ' + WS.dateShort(i.due) + '.') + ' Could you let us know when it will be paid?', 'invoice');
        WS.save();
        if (window.NB && O.sendYourself) { O.render(); O.sendYourself(o, 'Reminder: invoice ' + i.no, WS.state.notifications && WS.state.notifications[0] ? WS.state.notifications[0].body : '', null, 'Chase ' + i.no); return; }
        WS.toast('Chase logged on ' + i.no + ' for ' + (o.name || 'the customer') + '. Reminder emails switch on with your email set-up; until then ring or email them yourself.', 'ok');
        O.render();
      };
    });
    O.wireGo();
  }

  function wireOverview() {
    document.querySelectorAll('[data-minv]').forEach(function (r) { r.onclick = function () { O.invoiceView(r.dataset.minv); }; });
  }

  /* ============================ bills in ============================ */
  var FILTERS = [['all', 'All'], ['topay', 'To pay'], ['overdue', 'Overdue'], ['paid', 'Paid']];

  function billsScreen() {
    var bl = allBills(), T = WS.day(0), fx = bl.filter(function (b) { return b.fromXero; }).length;
    var unpaid = bl.filter(function (b) { return !b.paid; });
    var late = unpaid.filter(overdue);
    var soon = unpaid.filter(function (b) { return b.due >= T && WS.daysBetween(T, b.due) <= 7; });
    var paidM = bl.filter(function (b) { return b.paid && inMonth(b.paid); });
    var f = O.billFilter;
    var list = bl.filter(function (b) {
      return f === 'topay' ? !b.paid : f === 'overdue' ? overdue(b) : f === 'paid' ? !!b.paid : true;
    }).sort(function (a, b) {
      if (!!a.paid !== !!b.paid) return a.paid ? 1 : -1;            // to pay first
      return a.paid ? String(b.paid).localeCompare(String(a.paid)) : byDue(a, b);
    });

    return head('Bills in', n(bl.length, 'supplier bill', 'supplier bills') + ' · ' + unpaid.length + ' to pay',
      (WS.XERO_LINK && window.NB && WS.xeroBillsOn && WS.xeroBillsOn() ? '<button class="btn alt" id="bXRead">Read from Xero</button>' : '') +
      (O.importBillsCsv ? '<button class="btn alt" id="bXCsv">Import Xero CSV</button>' : '') +
      '<button class="btn alt" id="bExp">Export CSV</button><button class="btn" id="bAdd">Add a bill</button>') +
      '<div class="grid g4" style="margin-bottom:16px">' +
      stat('Owed by us', WS.money0(sumOwe(unpaid)), n(unpaid.length, 'bill', 'bills') + ' to pay', '') +
      stat('Overdue', WS.money0(sumOwe(late)), late.length ? n(late.length, 'bill', 'bills') + ' past the due date' : 'nothing overdue', late.length ? 'bad' : 'ok') +
      stat('Due in the next 7 days', WS.money0(sumOwe(soon)), n(soon.length, 'bill', 'bills'), soon.length ? 'warn' : '') +
      stat('Paid this month', WS.money0(sum(paidM, 'total')), n(paidM.length, 'bill', 'bills'), 'ok') +
      '</div>' +
      '<div class="card tight" style="margin-bottom:14px"><div class="seg" id="bFilt">' + FILTERS.map(function (x) {
        return '<button type="button" data-bf="' + x[0] + '"' + (f === x[0] ? ' class="on"' : '') + '>' + esc(x[1]) + '</button>';
      }).join('') + '</div></div>' +
      '<div class="tablewrap"><table class="tbl" id="bTbl"><thead><tr><th>Supplier</th><th class="hide-sm">Their ref</th><th class="hide-sm">Type</th>' +
      '<th class="num">Total</th><th>Status</th></tr></thead><tbody>' +
      (list.length ? list.map(function (b) {
        return '<tr data-blrow="' + esc(b.id) + '"><td><b>' + esc(b.supplier) + '</b>' + bpill(b) + '<div class="muted sm">' + esc(b.detail) + '</div>' +
          (b.note ? '<div class="muted sm" data-bnote>' + esc(b.note) + '</div>' : '') +
          '<div class="muted sm only-sm">' + esc(b.ref) + ' · ' + WS.dateShort(b.date) + '</div></td>' +
          '<td class="hide-sm">' + esc(b.ref) + '<div class="muted sm">' + WS.dateShort(b.date) + '</div></td>' +
          '<td class="hide-sm">' + esc(b.type) + '</td>' +
          '<td class="num b">' + WS.money(b.total) + '<div class="muted sm">' + (b.noVat ? 'VAT not in the file' : WS.money(b.net) + ' + VAT') + '</div>' +
          (!b.paid && owe(b) !== r2(b.total) ? '<div class="muted sm">' + WS.money(owe(b)) + ' still to pay</div>' : '') + '</td>' +
          '<td>' + dueTag(b) +
          (overdue(b) ? '<div class="muted sm">was due ' + WS.dateShort(b.due) + '</div>' : '') +
          (b.paid || b.fromXero ? '' : '<div style="margin-top:6px"><button class="btn alt sm" data-bpay="' + esc(b.id) + '">Mark paid</button></div>') +
          '</td></tr>';
      }).join('') : '<tr><td colspan="5">' + empty('No bills here.') + '</td></tr>') +
      '</tbody></table></div>' +
      '<div class="note" style="margin-top:14px"><b>Where these come from.</b> Supplier invoices for parts, tyres, oil, test fees and subcontract work. ' +
      'Add them here, so what you owe sits next to what you are owed.' +
      (fx || (WS.xeroBillsOn && WS.xeroBillsOn() && WS.XERO_LINK) ? ' Bills marked from Xero are read from Xero every hour (paid in Xero shows paid here); change those in Xero.' : '') +
      ' Import Xero CSV takes the export from Xero (Business, Bills to pay, Export, or the Aged Payables report) and never adds the same bill twice.</div>';
  }

  function wireBills() {
    document.querySelectorAll('[data-bf]').forEach(function (b) {
      b.onclick = function () { O.billFilter = b.dataset.bf; O.render(); };
    });
    document.querySelectorAll('[data-bpay]').forEach(function (btn) {
      btn.onclick = function () {
        var b = bills().filter(function (x) { return x.id === btn.dataset.bpay; })[0];
        if (!b) return;
        b.paid = WS.nowStamp();
        WS.save(); O.render();
        WS.toast(b.ref + ' from ' + b.supplier + ' marked as paid.', 'ok');
      };
    });
    $('bExp').onclick = function () {
      var rows = [['Supplier', 'Their ref', 'Type', 'Details', 'Bill date', 'Due', 'Net', 'VAT', 'Total', 'Paid', 'Still to pay', 'Where from']];
      allBills().forEach(function (b) {
        rows.push([b.supplier, b.ref, b.type, b.detail, WS.dateUK(b.date), WS.dateUK(b.due), b.net, b.noVat ? '' : b.vat, b.total,
          b.paid ? WS.dateUK(String(b.paid).slice(0, 10)) : '', owe(b), b.fromXero ? 'Xero' : b.inXero ? 'Here and in Xero' : b.source === 'xero-csv' ? 'Xero file' : 'Here']);
      });
      WS.download('supplier-bills-' + WS.day(0) + '.csv', WS.csv(rows));
      WS.toast('Supplier bills downloaded.', 'ok');
    };
    $('bAdd').onclick = addBill;
    if ($('bXCsv')) $('bXCsv').onclick = function () { O.importBillsCsv(); };
    if ($('bXRead')) $('bXRead').onclick = function () { var b = $('bXRead'); WS.readXeroBillsToast(b, function () { O.render(); }); };
  }

  function addBill() {
    var names = {};
    (WS.state.suppliers || []).forEach(function (s) { names[s.name] = 1; });
    bills().forEach(function (b) { names[b.supplier] = 1; });
    var vat = WS.state.settings.vat || 20;
    O.modal('Add a bill',
      '<div class="row"><label class="f"><span class="lb">Supplier</span><input class="in" id="bSup" list="bSupList" autocomplete="off">' +
      '<datalist id="bSupList">' + Object.keys(names).sort().map(function (n) { return '<option value="' + esc(n) + '">'; }).join('') + '</datalist></label>' +
      '<label class="f"><span class="lb">Their invoice number</span><input class="in" id="bRef"></label></div>' +
      '<div class="row"><label class="f"><span class="lb">Type</span><select class="in" id="bType">' + O.opts(BILL_TYPES, 'Parts') + '</select></label>' +
      '<label class="f"><span class="lb">What it is for</span><input class="in" id="bDet"></label></div>' +
      '<div class="row"><label class="f"><span class="lb">Bill date</span><input class="in" type="date" id="bDate" value="' + WS.day(0) + '"></label>' +
      '<label class="f"><span class="lb">Due</span><input class="in" type="date" id="bDue" value="' + WS.day(30) + '"></label>' +
      '<label class="f"><span class="lb">Amount £ before VAT</span><input class="in" type="number" step="0.01" min="0" id="bNet"></label></div>' +
      '<label class="inline" style="margin-bottom:6px"><input type="checkbox" id="bVat" checked> Add VAT at ' + vat + '%</label>',
      'Add the bill', function () {
        var sup = $('bSup').value.trim(), net = r2(parseFloat($('bNet').value));
        if (!sup) { WS.toast('Say who the bill is from.', 'bad'); return; }
        if (!(net > 0)) { WS.toast('Put in the amount before VAT.', 'bad'); return; }
        var v = $('bVat').checked ? r2(net * vat / 100) : 0;
        var d = $('bDate').value || WS.day(0), due = $('bDue').value || d;
        bills().push({
          id: WS.uid('b'), supplier: sup, ref: $('bRef').value.trim() || 'No ref', type: $('bType').value,
          detail: $('bDet').value.trim(), date: d, due: due < d ? d : due, net: net, vat: v, total: r2(net + v), paid: ''
        });
        WS.save(); O.closeModal(); O.render();
        WS.toast('Bill from ' + sup + ' added.', 'ok');
      });
  }
})();
