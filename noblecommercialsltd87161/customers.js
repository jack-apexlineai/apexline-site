/* Customers: every operator the workshop bills, as a plain table of figures from the live demo
   data, and a page per customer. Words and numbers only on the money columns, no traffic light
   colours. Money in is inc VAT, the same as Money's "Owed to us"; pending work is before VAT. */
(function () {
  var $ = WS.$, esc = WS.esc, O = WS.O;
  var S = O.SCREENS, W = O.WIRE;

  // its own place in the menu, under Money and people, first
  for (var i = 0; i < O.NAV.length; i++) {
    if (O.NAV[i].g === 'Money and people') { O.NAV.splice(i + 1, 0, { id: 'customers', name: 'Customers', icon: '◎' }); break; }
  }
  O.customerId = '';

  function nextText(f) {
    if (!f.next) return 'Nothing booked';
    var n = WS.daysBetween(WS.day(0), f.next.date);
    return f.next.kind + ' on ' + f.next.reg + ', ' + WS.dateShort(f.next.date) + (n < 0 ? ', overdue' : '');
  }
  function lastText(f) { return f.last ? WS.dayName(f.last) : 'No visits yet'; }

  S.customers = function () {
    if (O.customerId && WS.operator(O.customerId)) return customerPage(O.customerId);
    O.customerId = '';
    var allOps = WS.state.operators.slice().sort(function (a, b) { return a.name.localeCompare(b.name); });
    var olds = allOps.filter(function (o) { return o.oldCustomer; });
    var ops = O.showOldCust ? allOps : allOps.filter(function (o) { return !o.oldCustomer; });   // old customers left out unless asked for
    var cr = WS.canSeeCredit(), CR = {};
    if (cr) allOps.forEach(function (o) { CR[o.id] = WS.creditCheck(o.id, 0, ''); });
    var flagged = cr ? ops.filter(function (o) { return CR[o.id].reached || CR[o.id].late.length; }) : [];
    if (O.custCreditOnly && cr) ops = flagged;
    var oldOwed = olds.reduce(function (s2, o) { return s2 + (WS.customerFigures(o.id).owed || 0); }, 0);
    var T = { vehicles: 0, invoiced: 0, paid: 0, owed: 0, owedN: 0, late30: 0, late: 0, pending: 0, pendingN: 0, estN: 0, estLow: 0, estHigh: 0 };
    var rows = ops.map(function (o) {
      var f = WS.customerFigures(o.id);
      Object.keys(T).forEach(function (k) { T[k] += f[k] || 0; });
      return '<tr class="click" data-cust="' + o.id + '">' +
        '<td><b>' + esc(o.name) + '</b>' + (o.oldCustomer ? ' <span class="pill">No longer a customer</span>' : '') + '<div class="muted sm">' + esc(o.trade || '') + '</div></td>' +
        '<td>' + esc(o.contact) + '<div class="muted sm">' + esc(o.phone) + '</div></td>' +
        '<td class="num">' + f.vehicles + '</td>' +
        '<td class="num">' + WS.money0(f.invoiced) + '</td>' +
        '<td class="num">' + WS.money0(f.paid) + '</td>' +
        '<td class="num" data-owed="' + f.owed + '">' + esc(WS.owedText(f)) + (WS.lateText(f) ? '<div class="muted sm">' + esc(WS.lateText(f)) + '</div>' : '') + '</td>' +
        '<td class="num" data-pending="' + f.pending + '">' + (f.pendingN ? WS.money0(f.pending) + '<div class="muted sm">' + f.pendingN + ' job' + (f.pendingN === 1 ? '' : 's') + '</div>' : 'None') + '</td>' +
        '<td class="num" data-est="' + f.estN + '">' + esc(WS.estText(f)) + '</td>' +
        '<td>' + esc(nextText(f)) + '</td>' +
        '<td>' + esc(lastText(f)) + '</td>' + (cr ? creditCell(CR[o.id]) : '') + '</tr>';
    }).join('');
    var tot = '<tr class="ctot"><td><b>All customers</b></td><td></td><td class="num">' + T.vehicles + '</td>' +
      '<td class="num" data-tot="invoiced">' + WS.money0(T.invoiced) + '</td><td class="num">' + WS.money0(T.paid) + '</td>' +
      '<td class="num" data-tot="owed">' + esc(WS.owedText(T)) + (T.late30 ? '<div class="muted sm">' + WS.money0(T.late30) + ' over 30 days</div>' : '') + '</td>' +
      '<td class="num" data-tot="pending">' + WS.money0(T.pending) + '<div class="muted sm">' + T.pendingN + ' jobs</div></td>' +
      '<td class="num">' + esc(WS.estText(T)) + '</td><td></td><td></td>' + (cr ? '<td></td>' : '') + '</tr>';
    return O.head('Customers', 'Every operator you bill, from the live figures. Money is inc VAT, pending work is before VAT.',
      (cr ? '<button class="btn ' + (O.custCreditOnly ? '' : 'alt') + '" id="cCredit" aria-pressed="' + !!O.custCreditOnly + '">' + (O.custCreditOnly ? 'Show every customer' : 'Over the limit or past due (' + flagged.length + ')') + '</button>' : '') +
      (olds.length ? '<button class="btn alt" id="cOld" aria-pressed="' + !!O.showOldCust + '">' + (O.showOldCust ? 'Hide old customers' : 'Show old customers (' + olds.length + ')') + '</button>' : '') +
      (canEditCust() ? '<button class="btn" id="cAdd">Add a customer</button>' : '')) +
      (olds.length && !O.showOldCust ? '<div class="hint" id="cOldNote" style="margin-bottom:10px">' + olds.length + ' marked no longer a customer are left out' + (oldOwed > 0.005 ? ', and they still owe ' + WS.money0(oldOwed) : '') + '. Their vehicles, jobs and invoices are all kept.</div>' : '') +
      '<div class="card"><div class="tablewrap"><table class="tbl ctbl"><thead><tr>' +
      '<th>Customer</th><th>Contact</th><th class="num">Vehicles</th><th class="num">Invoiced this year</th><th class="num">Paid</th>' +
      '<th class="num">Owed</th><th class="num">Pending, not invoiced</th><th class="num">Pending estimates</th><th>Next due</th><th>Last visit</th>' + (cr ? '<th>Credit</th>' : '') +
      '</tr></thead><tbody>' + (rows || (O.custCreditOnly ? '<tr><td colspan="11">' + O.empty('Nobody is over their credit limit or past due.') + '</td></tr>' : '')) + '</tbody><tfoot>' + tot + '</tfoot></table></div></div>';
  };
  /* the Credit column: words, the limit, and a pill only when it needs looking at */
  function creditCell(c) {
    var st = c.over ? 'over' : c.reached ? 'at' : c.limit ? 'ok' : 'none';
    return '<td data-credit="' + st + '" data-late="' + (c.late.length ? 1 : 0) + '">' +
      (c.over ? '<span class="pill bad">Over the limit</span><div class="muted sm">by ' + WS.money(c.overBy) + ' of ' + WS.money0(c.limit) + '</div>'
        : c.reached ? '<span class="pill bad">At the limit</span><div class="muted sm">' + WS.money0(c.limit) + '</div>'
        : c.limit ? WS.money(c.left) + ' left<div class="muted sm">of ' + WS.money0(c.limit) + '</div>' : '<span class="muted">No limit</span>') +
      (c.late.length ? '<div><span class="pill warn">' + WS.money(c.lateSum) + ' past due</span></div>' : '') + '</td>';
  }

  function customerPage(id) {
    var o = WS.operator(id), f = WS.customerFigures(id), st = WS.state, T = WS.day(0);
    var vs = WS.vehiclesOf(id).slice().sort(function (a, b) { return a.reg.localeCompare(b.reg); });
    var jobs = st.jobs.filter(function (j) { return j.operatorId === id; });
    var open = jobs.filter(function (j) { return WS.OPEN_STATUSES.indexOf(j.status) >= 0; }).sort(function (a, b) { return a.date.localeCompare(b.date); });
    var recent = jobs.filter(function (j) { return j.status === 'done'; }).sort(function (a, b) { return b.date.localeCompare(a.date); }).slice(0, 8);
    var inv = st.invoices.filter(function (i) { return i.operatorId === id; })
      .concat((WS.xeroOwed ? WS.xeroOwed() : []).filter(function (x) { return x.operatorId === id; }))   // with what is unpaid in Xero
      .sort(function (a, b) { return String(b.date).localeCompare(String(a.date)); });
    var ests = jobs.filter(function (j) { return j.estimate && WS.notStarted(j) && j.status !== 'done'; });
    var appr = st.approvals.filter(function (a) { return a.operatorId === id && a.status === 'Sent'; });
    var books = WS.portalBookings ? WS.portalBookings().filter(function (j) { return j.operatorId === id && j.date >= T; }) : [];
    var fig = function (k, v, sub) { return '<div class="cfig"><div class="k">' + esc(k) + '</div><div class="v">' + esc(v) + '</div>' + (sub ? '<div class="f">' + esc(sub) + '</div>' : '') + '</div>'; };
    var jobRow = function (j) {
      var v = WS.vehicle(j.vehicleId);
      return '<tr class="click" data-cjob="' + j.id + '"><td><span class="reg">' + esc(v ? v.reg : '') + '</span></td><td>' + esc(j.type) + '</td><td>' + esc(WS.dayName(j.date)) + '</td><td>' + esc(WS.statusLabel(j.status)) + '</td></tr>';
    };
    return '<div class="phead"><div><button type="button" class="btn alt sm" id="cBack" style="margin-bottom:10px">‹ All customers</button>' +
      '<h1>' + esc(o.name) + '</h1><div class="sub">' + esc([o.contact, o.phone, o.email || 'no email address yet', termsOf(o) + ' day terms'].filter(Boolean).join(' · ')) + '</div>' +
      (o.oldCustomer ? '<div class="flagbox" id="cOldFlag" style="margin-top:8px"><b>No longer a customer</b> since ' + esc(WS.dateShort(String(o.oldCustomer.at).slice(0, 10))) + (o.oldCustomer.by ? ', marked by ' + esc(o.oldCustomer.by) : '') + '. Left out of booking, reminders and the planner. Everything here is kept.</div>' : '') +
      (o.address ? '<div class="sub">' + esc(o.address) + '</div>' : '') + '</div>' +
      '<div class="sp">' + (canEditCust() ? '<button class="btn alt" id="cOldSw">' + (o.oldCustomer ? 'Back as a customer' : 'No longer a customer') + '</button><button class="btn alt" id="cEdit">Edit details</button>' : '') + (window.NB ? '' : '<button class="btn" id="cAsCust" data-as="' + id + '">View as customer</button>') + '</div></div>' +
      '<div class="cfigs">' +
      fig('Invoiced this year', WS.money0(f.invoiced)) + fig('Paid this year', WS.money0(f.paid)) +
      fig('Owed', WS.owedText(f), WS.lateText(f)) + fig('Pending, not invoiced', f.pendingN ? WS.money0(f.pending) : 'None', f.pendingN ? f.pendingN + ' finished job' + (f.pendingN === 1 ? '' : 's') + ', before VAT' : '') +
      fig('Pending estimates', WS.estText(f)) + fig('Next due', nextText(f)) + '</div>' +
      (WS.canSeeCredit() ? creditCard(o) : '') + ratesCard(o) +
      '<div class="card"><div class="ch"><h2>Vehicles</h2><div class="sp"><span class="muted sm">' + vs.length + '</span></div></div><div class="tablewrap"><table class="tbl"><thead><tr><th>Reg</th><th class="hide-sm">Vehicle</th><th>Next PMI</th><th>MOT</th><th></th></tr></thead><tbody>' +
      vs.map(function (v) {
        return '<tr class="click" data-cveh="' + v.id + '"><td><span class="reg">' + esc(v.reg) + '</span></td><td class="hide-sm">' + esc((v.make + ' ' + v.model).trim() || v.type) + '</td>' +
          '<td>' + esc(v.nextPmi ? WS.dateShort(v.nextPmi) : v.noPmi ? 'Not inspected here' : 'Not set') + '</td><td>' + esc(v.annualTest ? WS.dateShort(v.annualTest) : 'Not set') + '</td>' +
          '<td>' + (v.vor ? 'Off the road' : v.needsCheck ? 'Added by the customer, check it' : '') + '</td></tr>';
      }).join('') + '</tbody></table></div></div>' +
      '<div class="grid g2" style="align-items:start">' +
      '<div class="card"><div class="ch"><h2>Jobs open now</h2></div>' + (open.length ? '<div class="tablewrap"><table class="tbl"><tbody>' + open.map(jobRow).join('') + '</tbody></table></div>' : O.empty('Nothing open.')) +
      (recent.length ? '<h3 style="margin:14px 0 6px">Recently finished</h3><div class="tablewrap"><table class="tbl"><tbody>' + recent.map(jobRow).join('') + '</tbody></table></div>' : '') + '</div>' +
      '<div class="card"><div class="ch"><h2>Estimates pending</h2></div>' +
      (ests.length || appr.length ? '<ul class="clist">' + ests.map(function (j) {
        var v = WS.vehicle(j.vehicleId);
        return '<li data-cjob="' + j.id + '"><b>' + esc(v ? v.reg : '') + '</b> ' + esc(j.work && j.work[0] ? j.work[0].concern : j.type) + '<span>' + WS.money0(j.estimate.low) + ' to ' + WS.money0(j.estimate.high) + ' + VAT, repair estimate</span></li>';
      }).join('') + appr.map(function (a) {
        var v = WS.vehicle(a.vehicleId);
        return '<li><b>' + esc(v ? v.reg : '') + '</b> ' + esc(a.title) + '<span>' + WS.money0(WS.approvalTotals(a).net) + ' + VAT, extra work waiting on their OK</span></li>';
      }).join('') + '</ul>' : O.empty('No estimates waiting.')) +
      (window.NB ? '' : '<h3 style="margin:14px 0 6px">Bookings from the portal</h3>' +
      (books.length ? '<ul class="clist">' + books.map(function (j) { return '<li data-cjob="' + j.id + '">' + esc(WS.bookingLine(j)) + '</li>'; }).join('') + '</ul>' : O.empty('No upcoming bookings.'))) + '</div></div>' +
      '<div class="card"><div class="ch"><h2>Invoices</h2><div class="sp"><span class="muted sm">' + inv.length + '</span></div></div><div class="tablewrap"><table class="tbl"><thead><tr><th>Invoice</th><th>Date</th><th class="num">Total</th><th>Paid</th></tr></thead><tbody>' +
      inv.map(function (i) {
        var over = !i.paid && i.due < T ? WS.daysBetween(i.due, T) : 0;
        return '<tr' + (i.fromXero ? '' : ' class="click" data-cinv="' + i.id + '"') + '><td>' + esc(i.no) + (WS.fromXeroPill ? WS.fromXeroPill(i) : '') + '</td><td>' + esc(WS.dateShort(i.date)) + '</td><td class="num">' + WS.money(i.total) + '</td>' +
          '<td>' + esc(i.paid ? 'Paid ' + WS.dateShort(String(i.paid).slice(0, 10)) : over ? 'Unpaid, ' + over + ' day' + (over === 1 ? '' : 's') + ' past due' : 'Unpaid, due ' + WS.dateShort(i.due)) + '</td></tr>';
      }).join('') + '</tbody></table></div></div>';
  }

  /* what they owe against their limit, and the invoices and jobs it is made of */
  function creditCard(o) {
    var c = WS.creditCheck(o.id, 0, ''), fig = function (k, v, sub, id) { return '<div class="cfig"' + (id ? ' id="' + id + '"' : '') + '><div class="k">' + esc(k) + '</div><div class="v">' + esc(v) + '</div>' + (sub ? '<div class="f">' + esc(sub) + '</div>' : '') + '</div>'; };
    var lines = c.invoices.map(function (x) {
      var late = x.due && x.due < WS.day(0);
      return '<tr><td>' + esc(x.no) + (x.xero ? ' <span class="pill">from Xero</span>' : '') + '</td><td>Unpaid invoice, due ' + esc(WS.dateShort(x.due)) + (late ? ' <span class="pill warn">past due</span>' : '') + '</td><td class="num">' + WS.money(x.owed) + '</td></tr>';
    }).concat(c.work.map(function (x) { return '<tr class="click" data-cjob="' + esc(x.id) + '"><td>' + esc(x.no) + '</td><td>Done, not invoiced yet</td><td class="num">' + WS.money(x.value) + '</td></tr>'; }));
    return '<div class="card" id="cCreditCard"><div class="ch"><h2>Credit</h2>' + (c.reached ? '<div class="sp"><span class="pill bad">' + (c.over ? 'Over the limit' : 'At the limit') + '</span></div>' : '') + '</div>' +
      '<div class="grid g4" style="margin-bottom:10px">' +
      fig('Credit limit', WS.creditText(c.limit), '', 'cCrLim') +
      fig('Owes now', WS.money(c.now), 'unpaid ' + WS.money(c.owed) + ' + not invoiced ' + WS.money(c.notInv), 'cCrNow') +
      fig(c.limit ? (c.over ? 'Over by' : 'Left') : 'Left', c.limit ? WS.money(c.over ? c.overBy : Math.max(0, c.left)) : '-', '', 'cCrLeft') +
      fig('Past due', c.late.length ? WS.money(c.lateSum) : 'Nothing', c.late.length ? c.late.length + ' invoice' + (c.late.length === 1 ? '' : 's') + ', terms ' + WS.termsText(c.terms) : 'terms ' + WS.termsText(c.terms), 'cCrLate') + '</div>' +
      (lines.length ? '<div class="tablewrap"><table class="tbl fitsm" id="cCrLines"><thead><tr><th>Invoice or job</th><th></th><th class="num">With VAT</th></tr></thead><tbody>' + lines.join('') +
        '<tr class="b"><td colspan="2">Owes now</td><td class="num">' + WS.money(c.now) + '</td></tr></tbody></table></div>' : '<div class="hint">Nothing unpaid and no finished work waiting to be invoiced.</div>') +
      '<div class="hint" style="margin-top:8px">' + (c.limit ? 'Booking in, Pass QC and invoicing ' + (WS.creditMode() === 'block' ? 'stop' : 'warn') + ' when a job would take them to the limit, or when an invoice is past due. ' : 'With no limit set, nothing stops or pops up; invoices past due show here and on their job cards. ') +
      'Set the limit with Edit details.</div></div>';
  }

  /* ---------------- add and edit a customer, their rates and their own service prices ---------------- */
  function termsOf(o) { var s = WS.state.settings; return o && o.terms != null && o.terms !== '' ? +o.terms : s.paymentTerms != null && s.paymentTerms !== '' ? +s.paymentTerms : 30; }
  function canEditCust() { return WS.can ? WS.can('money') || WS.can('bookin') || (WS.me && WS.me() && WS.me().owner) : true; }
  function canPrice() { return WS.can ? WS.can('money') || WS.can('prices') || (WS.me && WS.me() && WS.me().owner) : true; }
  function std() { return WS.state.settings; }
  function custPrices() { return WS.state.customer_prices || (WS.state.customer_prices = []); }
  function svcItems() { return (WS.state.prices || []).filter(function (p) { return p.price != null && !/labour rates/i.test(p.section || ''); }); }
  function ratesCard(o) {
    var s = std(), own = function (pid) { return custPrices().filter(function (c) { return c.priceId === pid && c.operatorId === o.id; })[0]; };
    var items = svcItems(), mine = items.filter(function (p) { return own(p.id); });
    var rate = o.labourRate != null && o.labourRate !== '' ? +o.labourRate : null;
    return '<div class="card" id="cRates"><div class="ch"><h2>Rates and prices</h2>' + (canPrice() ? '<div class="sp"><button class="btn alt sm" id="cPrices">Set their prices</button></div>' : '') + '</div>' +
      '<div class="grid g4" style="margin-bottom:10px">' +
      '<div class="cfig"><div class="k">Hourly rate</div><div class="v">' + WS.money(rate != null ? rate : s.labourRate) + '</div><div class="f">' + (rate != null && rate !== +s.labourRate ? 'their own rate (standard ' + WS.money(s.labourRate) + ')' : 'the standard rate') + '</div></div>' +
      '<div class="cfig"><div class="k">Parts markup</div><div class="v">' + (o.markup != null ? o.markup : s.markup) + '%</div><div class="f">' + (o.markup != null && +o.markup !== +s.markup ? 'their own' : 'standard') + '</div></div>' +
      '<div class="cfig"><div class="k">Contract discount</div><div class="v">' + (o.discount || 0) + '%</div><div class="f">off every invoice</div></div>' +
      '<div class="cfig"><div class="k">Payment terms</div><div class="v">' + WS.termsText(termsOf(o)) + '</div></div></div>' +
      (mine.length ? '<div class="tablewrap"><table class="tbl fitsm"><thead><tr><th>Their own prices</th><th class="num">Standard</th><th class="num">Theirs</th></tr></thead><tbody>' +
        mine.map(function (p) { return '<tr><td>' + esc(p.section + ': ' + p.name) + '</td><td class="num">' + WS.money(p.price) + '</td><td class="num b">' + WS.money(own(p.id).price) + '</td></tr>'; }).join('') + '</tbody></table></div>'
        : '<div class="hint">They pay the standard price list. Set their own price for a service (a 2 axle inspection, a brake test) with Set their prices.</div>') +
      '<div class="hint" style="margin-top:8px">Pass QC and the invoice use these by themselves: their rate on defect labour, their price on each service.' +
      (o.noSundries ? ' <b id="cNoSund">No sundries on their invoices.</b>' : '') + '</div></div>';
  }
  /* the one form for a new customer and for editing one: name, contact, email, phone, address, terms, rates */
  O.customerForm = function (o, done) {
    var s = std(), isNew = !o; o = o || {};
    var rate = o.labourRate != null && o.labourRate !== '' ? o.labourRate : '';
    O.modal(isNew ? 'Add a customer' : 'Edit ' + o.name,
      '<label class="f"><span class="lb">Business name</span><input class="in" id="cfName" value="' + esc(o.name || '') + '" autocomplete="off"></label>' +
      '<div class="row"><label class="f"><span class="lb">Contact name</span><input class="in" id="cfCon" value="' + esc(o.contact || '') + '"></label>' +
      '<label class="f"><span class="lb">Phone</span><input class="in" id="cfPh" type="tel" value="' + esc(o.phone || '') + '"></label></div>' +
      '<label class="f"><span class="lb">Email (invoices and reports go here)</span><input class="in" id="cfEm" type="email" value="' + esc(o.email || '') + '"></label>' +
      '<label class="f"><span class="lb">Address</span><textarea class="in" id="cfAddr" rows="2">' + esc(o.address || '') + '</textarea></label>' +
      '<div class="row"><label class="f"><span class="lb">Hourly rate £ (blank: standard ' + WS.money(s.labourRate) + ')</span><input class="in" id="cfRate" type="number" min="0" step="0.01" value="' + esc(rate) + '" placeholder="' + s.labourRate + '"></label>' +
      '<label class="f"><span class="lb">Parts markup %</span><input class="in" id="cfMk" type="number" min="0" step="0.5" value="' + (o.markup != null ? o.markup : s.markup) + '"></label></div>' +
      '<div class="row"><label class="f"><span class="lb">Contract discount %</span><input class="in" id="cfDisc" type="number" min="0" max="100" step="0.5" value="' + (o.discount || 0) + '"></label>' +
      O.termsField('cfTerms', termsOf(o)) + '</div>' +
      (WS.canSeeCredit() ? '<div class="row">' + O.creditField('cfCredit', isNew ? '' : o.creditLimit) + '</div>' : '') +
      // sundries (2 Dec: "not every customer gets charged this"): off here and Pass QC leaves it unticked for them
      '<label class="inline" style="gap:10px;margin-top:12px;cursor:pointer;align-items:flex-start"><input type="checkbox" id="cfSund"' + (o.noSundries ? '' : ' checked') + ' style="width:20px;height:20px;margin-top:1px">' +
      '<span><b>Charge sundries on their invoices</b><div class="muted sm">' + (WS.sundries && WS.sundries() ? WS.money(WS.sundries()) + ' before VAT on each invoice. Untick it for a customer who does not pay it.' : 'No sundries figure is set yet (Settings, Invoices).') + '</div></span></label>',
      isNew ? 'Add the customer' : 'Save', function () {
        var nm = $('cfName').value.trim(), em = $('cfEm').value.trim(), rr = String($('cfRate').value).trim();
        if (!nm) { WS.toast('Put the business name in.', 'bad'); return; }
        if (WS.state.operators.some(function (x) { return x !== o && String(x.name || '').trim().toLowerCase() === nm.toLowerCase(); })) { WS.toast(nm + ' is already a customer.', 'bad'); return; }
        if (em && !/^[^@\s]+@([A-Za-z0-9-]+\.)+[A-Za-z]{2,}$/.test(em)) { WS.toast('That email address does not look right.', 'bad'); return; }
        if (rr !== '' && !(parseFloat(rr) > 0)) { WS.toast('The hourly rate is an amount, or blank for the standard rate.', 'bad'); return; }
        var mk = parseFloat($('cfMk').value), disc = parseFloat($('cfDisc').value) || 0, terms = O.termsRead('cfTerms');   // 0 is due on receipt
        if (!(mk >= 0) || disc < 0 || disc > 100) { WS.toast('Check the markup and discount.', 'bad'); return; }
        if (!(terms >= 0)) { WS.toast('Payment terms: put in the number of days (1 to 365), or pick Due on receipt.', 'bad'); return; }
        var lim = $('cfCreditSel') ? O.creditRead('cfCredit') : null;
        if (lim !== null && isNaN(lim)) { WS.toast('Credit limit: put in an amount in pounds, or pick No credit limit.', 'bad'); return; }
        if (isNew) { o.id = WS.uid('o'); o.trade = ''; o.creditLimit = ''; o.portalPin = String(7000 + WS.state.operators.length + 1); }   // no limit until the office sets one
        if (lim !== null && (isNew || lim !== atCr)) O.creditWrite(o, lim);   // only a box changed since it opened: another device's limit is never undone
        o.name = nm; o.contact = $('cfCon').value.trim(); o.phone = $('cfPh').value.trim(); o.email = em; o.address = $('cfAddr').value.trim();
        if (rr === '') delete o.labourRate; else o.labourRate = Math.round(parseFloat(rr) * 100) / 100;
        o.markup = mk; o.discount = disc; o.terms = terms;
        if ($('cfSund').checked) delete o.noSundries; else o.noSundries = true;
        if (isNew) WS.state.operators.push(o);
        WS.save(); O.closeModal();
        WS.toast(isNew ? nm + ' added.' : 'Saved.', 'ok');
        if (done) done(o); else O.render();
      });
    var atCr = $('cfCreditSel') ? O.creditRead('cfCredit') : null;   // what the limit box showed when it opened
  };
  O.addOperator = function () { O.customerForm(null, function (o) { O.bookinDraft = O.bookinDraft || {}; O.bookinDraft.op = o.id; O.render(); }); };   // Book in's quick add
  function pricesForm(o) {
    var own = function (pid) { return custPrices().filter(function (c) { return c.priceId === pid && c.operatorId === o.id; })[0]; };
    var secs = []; svcItems().forEach(function (p) { if (secs.indexOf(p.section) < 0) secs.push(p.section); });
    O.modal('Prices for ' + o.name,
      '<div class="hint" style="margin-bottom:10px">Leave a box blank for the standard price. Pass QC and the invoice use their price by themselves.</div>' +
      '<div class="tablewrap"><table class="tbl fitsm"><thead><tr><th>Service</th><th class="num">Standard</th><th class="num">Their price £</th></tr></thead><tbody>' +
      secs.map(function (sec) {
        return '<tr><td colspan="3" class="b" style="padding-top:12px">' + esc(sec) + '</td></tr>' + svcItems().filter(function (p) { return p.section === sec; }).map(function (p) {
          var c = own(p.id);
          return '<tr><td>' + esc(p.name) + (p.unit && p.unit !== 'each' ? ' <span class="muted sm">per ' + esc(p.unit) + '</span>' : '') + '</td><td class="num">' + WS.money(p.price) + '</td>' +
            '<td class="num"><input class="in" type="number" min="0" step="0.01" data-cpp="' + esc(p.id) + '" value="' + (c ? c.price : '') + '" placeholder="' + p.price + '" style="width:100px" aria-label="' + esc(o.name + ' price for ' + p.section + ' ' + p.name) + '"></td></tr>';
        }).join('');
      }).join('') + '</tbody></table></div>',
      'Save their prices', function () {
        var bad = '';
        document.querySelectorAll('[data-cpp]').forEach(function (i) { var v = String(i.value).trim(); if (v !== '' && !(parseFloat(v) >= 0)) bad = 'Prices are amounts in pounds, or blank for standard.'; });
        if (bad) { WS.toast(bad, 'bad'); return; }
        var list = custPrices(), n = 0;
        document.querySelectorAll('[data-cpp]').forEach(function (i) {
          var pid = i.dataset.cpp, v = String(i.value).trim(), c = own(pid);
          if (v === '') { if (c) { list.splice(list.indexOf(c), 1); n++; } return; }
          var pr = Math.round(parseFloat(v) * 100) / 100;
          if (c) { if (+c.price !== pr) { c.price = pr; n++; } } else { list.push({ id: WS.uid('cp'), priceId: pid, operatorId: o.id, price: pr }); n++; }
        });
        WS.save(); O.closeModal(); O.render();
        WS.toast(n ? 'Their prices saved.' : 'Nothing changed.', 'ok');
      }, 'wide');
  }

  W.customers = function () {
    if ($('cAdd')) $('cAdd').onclick = function () { O.customerForm(null, function (o) { O.customerId = o.id; O.render(); window.scrollTo(0, 0); }); };
    if ($('cEdit')) $('cEdit').onclick = function () { O.customerForm(WS.operator(O.customerId)); };
    if ($('cOld')) $('cOld').onclick = function () { O.showOldCust = !O.showOldCust; O.render(); };
    if ($('cCredit')) $('cCredit').onclick = function () { O.custCreditOnly = !O.custCreditOnly; O.render(); };
    if ($('cOldSw')) $('cOldSw').onclick = function () { O.setOldCustomer(O.customerId, !WS.isOldOp(O.customerId)); };
    if ($('cPrices')) $('cPrices').onclick = function () { pricesForm(WS.operator(O.customerId)); };
    document.querySelectorAll('[data-cust]').forEach(function (r) { r.onclick = function () { O.customerId = r.dataset.cust; O.render(); window.scrollTo(0, 0); }; });
    var b = $('cBack');
    if (b) b.onclick = function () { O.customerId = ''; O.render(); };
    var as = $('cAsCust');
    if (as) as.onclick = function () { if (O.openPortal) O.openPortal(as.dataset.as); };
    document.querySelectorAll('[data-cjob]').forEach(function (r) { r.onclick = function () { O.jobCard(r.dataset.cjob); }; });
    document.querySelectorAll('[data-cveh]').forEach(function (r) { r.onclick = function () { O.vehicleFile(r.dataset.cveh); }; });
    document.querySelectorAll('[data-cinv]').forEach(function (r) { r.onclick = function () { O.invoiceView(r.dataset.cinv); }; });
  };
  /* mark a customer no longer a customer, or bring them back; their open jobs are listed, nothing is changed on them */
  O.setOldCustomer = function (id, on) {
    var o = WS.operator(id); if (!o || !canEditCust()) return;
    var u = WS.me && WS.me(), by = (u && (u.first ? u.first + (u.last ? ' ' + u.last : '') : u.name)) || 'Office';
    var open = WS.state.jobs.filter(function (j) { return j.operatorId === id && WS.OPEN_STATUSES.indexOf(j.status) >= 0; });
    if (on && !window.confirm('Mark ' + o.name + ' as no longer a customer?\n\nThey come off the booking lists, reminders and the Compliance planner. Their vehicles, jobs and invoices are all kept, and Back as a customer undoes it.' +
      (open.length ? '\n\n' + open.length + ' job' + (open.length === 1 ? ' is' : 's are') + ' still open for them. They stay as they are.' : ''))) return;
    if (on) o.oldCustomer = { at: WS.nowStamp(), by: by }; else delete o.oldCustomer;
    o.oldLog = (o.oldLog || []).concat([{ at: WS.nowStamp(), by: by, what: on ? 'Marked no longer a customer' : 'Back as a customer' }]).slice(-20);
    WS.save(); O.render();
    WS.toast(on ? o.name + ' is marked no longer a customer.' : o.name + ' is a customer again.', 'ok');
  };
  /* ================= credit limits (George, 4 Dec call: "if the credit limit is reached, it pings up") =================
     Each customer can have a credit limit in pounds, set by the office (No credit limit, 5,000, 10,000 or another amount).
     Blank or 0 is no limit, and a customer with no limit never gets a limit alert. What they owe:
       unpaid invoices  the system's own unpaid invoices (with VAT, less anything part paid) plus what is unpaid in Xero
       work not invoiced  jobs QC passed and not invoiced yet, at what the invoice would be (with VAT)
     Booking in, Pass QC and raising an invoice add that job (with VAT) and check it, for a customer with a limit. When it
     would reach or pass the limit, or they have an invoice past its due date (their terms; due on receipt is due the day it
     is raised), the office sees the figures. Past due with no limit set never pops up: it shows on the customer and the job
     card. Settings, Credit limits: Warn (the default: see it and carry on) or Stop (the owner, and anyone ticked "Let work
     through over a credit limit" on Team, can let it through; anyone with Manage users can too, with a reason typed in).
     One box per job per stage a day, and none at the invoice when it was answered at Pass QC that day. What was decided is
     written on the job once the step has gone through, never before. The figures need invoices, so they show to people with
     See money; in Stop mode anyone else gets a plain "on stop" for a customer with a limit, with no figures. */
  function r2(n) { return Math.round((+n || 0) * 100) / 100; }
  if (WS.PERMS && !WS.PERMS.some(function (p) { return p[0] === 'creditOk'; })) {   // off for every role: the owner, and whoever the owner ticks
    var at0 = -1; WS.PERMS.forEach(function (p, k) { if (p[0] === 'users') at0 = k; });
    WS.PERMS.splice(at0 >= 0 ? at0 : WS.PERMS.length, 0, ['creditOk', 'Let work through over a credit limit']);
  }
  WS.creditLimitOf = function (o) { var n = o ? parseFloat(o.creditLimit) : NaN; return n > 0 ? r2(n) : 0; };
  WS.creditMode = function () { return ((WS.state && WS.state.settings) || {}).creditMode === 'block' ? 'block' : 'warn'; };
  WS.canSeeCredit = function () { return WS.can ? WS.can('money') : true; };
  WS.canLetCredit = function () { return WS.can ? WS.can('creditOk') : true; };
  WS.creditText = function (n) { return n > 0 ? WS.money0(n) : 'No credit limit'; };
  /* the unpaid invoices and the finished work behind what a customer owes; skip: a job already counted as the new amount */
  WS.creditCheck = function (opId, extra, skip) {
    var o = WS.operator(opId), T = WS.day(0), lim = WS.creditLimitOf(o);
    var inv = (WS.state.invoices || []).filter(function (i) { return i && i.operatorId === opId && !i.paid && !i.void && !i.cancelled; })
      .map(function (i) { return { no: i.no, date: String(i.date || '').slice(0, 10), due: String(i.due || i.date || '').slice(0, 10), owed: r2((+i.total || 0) - (+i.paidPart || 0)), xero: false }; })
      .concat((WS.xeroOwed ? WS.xeroOwed() : []).filter(function (x) { return x.operatorId === opId; })
        .map(function (x) { return { no: x.no, date: String(x.date || '').slice(0, 10), due: String(x.due || x.date || '').slice(0, 10), owed: r2(x.total), xero: true }; }))
      .filter(function (x) { return x.owed > 0.005; });
    var work = WS.state.jobs.filter(function (j) { return j.operatorId === opId && j.id !== skip && j.status === 'done' && !j.invoiceId && !j.cancelled; })
      .map(function (j) { return { no: j.no, id: j.id, value: r2(WS.quoteJob(j).total) }; }).filter(function (x) { return x.value > 0; });
    var late = inv.filter(function (x) { return x.due && x.due < T; }).map(function (x) { return Object.assign({ days: WS.daysBetween(x.due, T) }, x); })
      .sort(function (a, b) { return b.days - a.days; });
    var owed = r2(inv.reduce(function (s, x) { return s + x.owed; }, 0)), notInv = r2(work.reduce(function (s, x) { return s + x.value; }, 0));
    var now = r2(owed + notInv), total = r2(now + (+extra || 0));
    return {
      op: o, limit: lim, invoices: inv, owed: owed, work: work, notInv: notInv, now: now, extra: r2(extra), total: total,
      over: lim > 0 && total > lim + 0.005, reached: lim > 0 && total >= lim - 0.005, left: lim > 0 ? r2(lim - total) : null, overBy: lim > 0 ? r2(total - lim) : 0,
      late: late, lateSum: r2(late.reduce(function (s, x) { return s + x.owed; }, 0)), terms: termsOf(o)
    };
  };
  /* a customer's credit in a few words, for the list and their page */
  WS.creditWords = function (c) {
    var a = c.limit ? (c.over ? 'Over the limit by ' + WS.money(c.overBy) : c.reached ? 'At the limit' : WS.money(c.left) + ' left of ' + WS.money0(c.limit)) : 'No credit limit';
    return c.late.length ? a + '. ' + WS.money(c.lateSum) + ' past due' : a;
  };
  /* the limit box: No credit limit, 5,000, 10,000 (George's brackets) or another amount */
  O.creditField = function (id, val, label) {
    var n = WS.creditLimitOf({ creditLimit: val }), k = !n ? 'none' : n === 5000 ? '5000' : n === 10000 ? '10000' : 'other';
    var opt = function (v, t) { return '<option value="' + v + '"' + (k === v ? ' selected' : '') + '>' + t + '</option>'; };
    return '<div class="f"><span class="lb">' + esc(label || 'Credit limit') + '</span><div class="inline" style="gap:8px;flex-wrap:nowrap">' +
      '<select class="in" id="' + id + 'Sel" style="flex:1 1 auto" onchange="var b=document.getElementById(\'' + id + 'Box\');if(b)b.style.display=this.value===\'other\'?\'\':\'none\'">' +
      opt('none', 'No credit limit') + opt('5000', '£5,000') + opt('10000', '£10,000') + opt('other', 'Another amount') + '</select>' +
      '<span class="inline" id="' + id + 'Box" style="gap:6px;flex:0 0 auto' + (k === 'other' ? '' : ';display:none') + '"><span class="muted sm">£</span>' +
      '<input class="in" type="number" min="1" step="0.01" inputmode="decimal" id="' + id + '" value="' + (k === 'other' ? n : '') + '" style="width:110px" aria-label="Credit limit in pounds"></span></div></div>';
  };
  /* 0 for no limit, the amount, or NaN when Another amount is not an amount */
  O.creditRead = function (id) {
    var s = $(id + 'Sel'); if (!s) return NaN;
    if (s.value === 'none') return 0;
    if (s.value === '5000' || s.value === '10000') return +s.value;
    var n = parseFloat($(id).value);
    return n > 0 && n < 1e8 ? r2(n) : NaN;
  };
  /* write the limit only when it changed: no limit is kept as blank */
  O.creditWrite = function (o, n) {
    if (isNaN(n) || n === WS.creditLimitOf(o)) return false;
    o.creditLimit = n > 0 ? n : '';
    return true;
  };

  function meName() { var u = WS.me && WS.me(); return (u && ((u.first || '') + ' ' + (u.last || '')).trim()) || 'Office'; }
  function letters() {   // who can let it through, by name
    return (WS.state.users || []).filter(function (u) { return u && !u.deleted && !u.disabled && (u.owner || (u.perms && u.perms.creditOk)); })
      .map(function (u) { return ((u.first || '') + ' ' + (u.last || '')).trim() || u.username; }).filter(Boolean);
  }
  /* the check: nothing to say, or the figures and carry on / let it through / stopped. stage: bookin, qc or invoice */
  var answered = {};   // job and stage answered today on this device: { note }
  function akey(opId, skip, stage) { return WS.day(0) + '|' + opId + '|' + (skip || 'new') + '|' + stage; }
  function auditedToday(jobId) {   // a credit check already written on the job today (Pass QC, on any device)
    var j = jobId && WS.job(jobId), T = WS.day(0);
    return !!(j && (j.audit || []).some(function (x) { return x && /^Credit check, passing QC/.test(x.what || '') && String(x.at || '').slice(0, 10) === T; }));
  }
  function canUsers() { return WS.can ? WS.can('users') : true; }
  O.creditGate = function (opId, extra, skip, what, go, stage) {
    stage = stage || 'bookin';
    var o = opId && WS.operator(opId);
    if (!o) return go('');
    var k = akey(opId, skip, stage);
    if (answered[k]) return go(answered[k].note);
    if (stage === 'invoice' && (answered[akey(opId, skip, 'qc')] || auditedToday(skip))) return go('');
    var block = WS.creditMode() === 'block', lim = WS.creditLimitOf(o), nm = o.name;
    if (!lim) return go('');   // no limit set: past due shows on the customer and the job card, no box
    var sees = WS.canSeeCredit(), c = sees ? WS.creditCheck(opId, extra, skip) : null;
    if (sees ? !c.reached && !c.late.length : !block) return go('');
    var mayFree = block && WS.canLetCredit(), mayWhy = block && !mayFree && canUsers(), may = !block || mayFree || mayWhy;
    var row = function (k2, v, cls) { return '<tr' + (cls ? ' class="' + cls + '"' : '') + '><td>' + k2 + '</td><td class="num">' + v + '</td></tr>'; };
    var about = stage === 'qc';   // before the charges are picked at Pass QC: the invoice can come out a little different
    var body;
    if (sees) {
      var head2 = c.reached && c.late.length ? 'Over their credit limit, and invoices past due' : c.reached ? (c.over ? 'This takes them over their credit limit' : 'This takes them to their credit limit') : 'They have invoices past due';
      body = '<div class="flagbox" id="crdHead" style="margin-bottom:12px"><b>' + esc(head2) + '.</b> ' + esc(nm) + ', ' + esc(what) + '.</div>' +
        '<table class="tbl fitsm" id="crdFig"><tbody>' +
        row('Credit limit', WS.money(c.limit)) +
        row('Unpaid invoices (' + c.invoices.length + ')', WS.money(c.owed)) +
        row('Work done, not invoiced yet (' + c.work.length + ' job' + (c.work.length === 1 ? '' : 's') + ')', WS.money(c.notInv)) +
        (c.extra ? row(esc(what.charAt(0).toUpperCase() + what.slice(1)) + (about ? ', about' : '') + ', with VAT', (about ? 'about ' : '') + WS.money(c.extra)) : '') +
        row('<b>Total</b>', '<b>' + (about ? 'about ' : '') + WS.money(c.total) + '</b>', 'b') +
        row(c.over ? '<b>Over the limit by</b>' : c.reached ? '<b>At the limit</b>' : 'Left', c.over ? '<b>' + WS.money(c.overBy) + '</b>' : WS.money(Math.max(0, c.left))) +
        '</tbody></table>' +
        (c.late.length ? '<h3 style="margin:14px 0 6px">Past due (their terms: ' + esc(WS.termsText(c.terms)) + ')</h3><div class="tablewrap"><table class="tbl fitsm" id="crdLate"><thead><tr><th>Invoice</th><th>Due</th><th class="num">Owed</th></tr></thead><tbody>' +
          c.late.map(function (x) { return '<tr><td>' + esc(x.no) + (x.xero ? ' <span class="pill">from Xero</span>' : '') + '</td><td>' + esc(WS.dateShort(x.due)) + ', ' + x.days + ' day' + (x.days === 1 ? '' : 's') + ' ago</td><td class="num">' + WS.money(x.owed) + '</td></tr>'; }).join('') +
          '<tr class="b"><td colspan="2">Past due in all</td><td class="num">' + WS.money(c.lateSum) + '</td></tr></tbody></table></div>' : '') +
        (about ? '<div class="muted sm" style="margin-top:8px">About: this job is worked out before the charges are picked at Pass QC.</div>' : '');
    } else {
      body = '<div class="flagbox" id="crdHead" style="margin-bottom:12px"><b>On stop until it is checked.</b> ' + esc(nm) + ' has a credit limit, and the workshop is set to stop here.</div>';
    }
    var askWho = letters();
    body += (mayWhy ? '<label class="f" style="margin-top:12px"><span class="lb">Why it is going through (written on the job with your name)</span><textarea class="in" id="crdWhy" rows="2" placeholder="For example: owner said yes on the phone"></textarea></label>' : '') +
      '<div class="hint" id="crdWhat" style="margin-top:12px">' + (block ? (mayFree ? 'The workshop is set to stop here. You can let it through: it is written on the job with your name.'
        : mayWhy ? 'The workshop is set to stop here. You can let it through with Manage users: type why, and it is written on the job with your name.'
        : 'On stop: ask ' + (askWho.length ? esc(askWho.join(' or ')) : 'the owner') + ' to let it through. Close this for now.')
        : 'You can carry on. It is written on the job that you saw this.') + (sees ? ' Figures include VAT.' : '') + '</div>';
    O.modal('Credit check: ' + nm, body, may ? (block ? 'Let it through' : 'Carry on') : null, function () {
      var why = $('crdWhy') ? $('crdWhy').value.trim() : '';
      if (mayWhy && why.length < 3) { WS.toast('Type why it is going through.', 'bad'); if ($('crdWhy')) $('crdWhy').focus(); return false; }
      var note = 'Credit check, ' + what + ': ' + (sees ? 'limit ' + WS.money(c.limit) + ', owed ' + WS.money(c.owed) + ', not invoiced ' + WS.money(c.notInv) + (c.extra ? ', this ' + (about ? 'about ' : '') + WS.money(c.extra) : '') + ', total ' + (about ? 'about ' : '') + WS.money(c.total) +
        (c.late.length ? ', ' + c.late.length + ' invoice' + (c.late.length === 1 ? '' : 's') + ' past due ' + WS.money(c.lateSum) : '') : 'on stop, limit ' + WS.money(lim) + ', figures not seen') + '. ' +
        (block ? 'Let through by ' + meName() + (why ? ' (Manage users): ' + why : '') : 'Carried on by ' + meName());
      if (stage !== 'bookin') answered[k] = { note: note };   // book in: there is no job yet, so a second try asks again
      O.closeModal();
      go(note);
    }, 'crd');
    return undefined;
  };
  /* the job card: past due and the limit, for people with See money (no box for past due alone) */
  function dressJob(id) {
    var j = WS.job(id), mb = document.querySelector('.modal .mb');
    if (!j || !j.operatorId || !mb || !WS.canSeeCredit() || $('jCredit')) return;
    var c = WS.creditCheck(j.operatorId, 0, '');
    if (!c.late.length && !c.reached) return;
    var bits = [];
    if (c.reached) bits.push(c.over ? 'Over their credit limit by ' + WS.money(c.overBy) + ' (limit ' + WS.money0(c.limit) + ')' : 'At their credit limit of ' + WS.money0(c.limit));
    if (c.late.length) bits.push(WS.money(c.lateSum) + ' past due on ' + c.late.length + ' invoice' + (c.late.length === 1 ? '' : 's') + ', the oldest ' + c.late[0].days + ' day' + (c.late[0].days === 1 ? '' : 's'));
    mb.insertAdjacentHTML('afterbegin', '<div class="flagbox" id="jCredit" style="margin-bottom:12px"><b>' + esc(c.op.name) + ':</b> ' + esc(bits.join('. ')) + '.</div>');
  }
  /* what a job at book in is worth, before it is a job: the services picked plus the defect hours (or the book time when
     there are no services) at their rate, less their discount, with VAT */
  function bookinValue(opId) {
    var d = O.bookinDraft || {}, rc = WS.rateFor(opId), S0 = WS.state.settings || {};
    var svc = (d.services || []).reduce(function (s, x) {
      var p = WS.priceItem ? WS.priceItem(x.priceId) : null; if (!p) return s;
      var pr = WS.priceFor ? WS.priceFor(x.priceId, opId).price : +p.price;
      return s + r2(r2(pr) * (+x.qty > 0 ? +x.qty : 1));
    }, 0);
    var dh = (d.defects || []).reduce(function (s, x) { return s + (String(x.desc || '').trim() && +x.hours > 0 ? +x.hours : 0); }, 0);
    var est = parseFloat($('bEst') && $('bEst').value) || 0, hrs = svc > 0 ? dh : (dh || est);
    var net = r2(r2(svc + hrs * (+rc.rate || 0)) * (1 - (+rc.discount || 0) / 100));
    return r2(net + Math.round(net * (+S0.vat || 0)) / 100);
  }
  WS.bookinValue = bookinValue;
  var pass = {};
  /* Book in: checked before anything is made; Carry on presses Create the job card again */
  document.addEventListener('click', function (e) {
    var b = e.target && e.target.closest ? e.target.closest('#bGo') : null;
    if (!b || O.screen !== 'bookin') return;
    if (pass.bookin) return;
    var vId = $('bVeh') ? $('bVeh').value : '', v = vId && WS.vehicle(vId), opId = v ? v.operatorId : ($('bOp') ? $('bOp').value : '');
    if (!opId || opId === '__new' || !WS.operator(opId) || !WS.creditLimitOf(WS.operator(opId))) return;
    var sees = WS.canSeeCredit(), c = sees ? WS.creditCheck(opId, bookinValue(opId), '') : null;
    if (sees ? !c.reached && !c.late.length : WS.creditMode() !== 'block') return;
    e.preventDefault(); e.stopImmediatePropagation();
    O.creditGate(opId, c ? c.extra : 0, '', 'booking this job in', function (note) {
      var before = WS.state.jobs.length;
      pass.bookin = true;
      try { b.click(); } finally { pass.bookin = false; }
      if (note && WS.state.jobs.length > before) { WS.audit(WS.state.jobs[WS.state.jobs.length - 1], meName(), note); WS.save(); }
    }, 'bookin');
  }, true);
  /* Pass QC and raising an invoice: checked first. The note goes on the job once QC is passed or the invoice is raised:
     closing the QC box, or "Nothing to invoice", writes nothing */
  function install() {
    var qc0 = O.qcPass;
    if (qc0 && !qc0._credit) {
      O.qcPass = function (j) {
        var self = this, args = arguments;
        if (!j || !j.operatorId) return qc0.apply(self, args);
        return O.creditGate(j.operatorId, r2(WS.quoteJob(j).total), j.id, 'passing QC on ' + j.no, function (note) {
          if (!note) return qc0.apply(self, args);
          var at0 = j.qc && j.qc.at, m0 = O.modal, hooked = false, noted = false;
          O.modal = function (title, body, okLabel, onOk) {   // the QC box: once its own Pass it has gone through, the note
            var a = Array.prototype.slice.call(arguments);
            if (!hooked && typeof onOk === 'function') {
              hooked = true;
              a[3] = function () {
                var r = onOk.apply(this, arguments);
                if (!noted && j.status === 'done' && j.qc && j.qc.at && j.qc.at !== at0) { noted = true; WS.audit(j, meName(), note); WS.save(); }
                return r;
              };
            }
            return m0.apply(this, a);
          };
          try { return qc0.apply(self, args); } finally { O.modal = m0; }
        }, 'qc');
      };
      O.qcPass._credit = true;
    }
    var ci0 = O.createInvoice;
    if (ci0 && !ci0._credit) {
      O.createInvoice = function (j) {
        var self = this, args = arguments;
        if (!j || !j.operatorId || j.invoiceId) return ci0.apply(self, args);
        return O.creditGate(j.operatorId, r2(WS.quoteJob(j).total), j.id, 'raising the invoice for ' + j.no, function (note) {
          var r = ci0.apply(self, args);
          if (note && j.invoiceId) { WS.audit(j, meName(), note); WS.save(); }
          return r;
        }, 'invoice');
      };
      O.createInvoice._credit = true;
    }
    var jc0 = O.jobCard;
    if (jc0 && !jc0._credit) {
      O.jobCard = function (id) { var r = jc0.apply(this, arguments); try { dressJob(id); } catch (e) { console.warn('credit', e); } return r; };
      O.jobCard._credit = true;
    }
  }
  var boot1 = O.boot;
  O.boot = function () { install(); return boot1.apply(this, arguments); };

  // leaving Customers goes back to the list next time
  var go0 = O.go;
  O.go = WS.go = function (s) { if (s !== 'customers') O.customerId = ''; return go0(s); };
})();
