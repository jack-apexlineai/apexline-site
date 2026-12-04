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
        '<td>' + esc(lastText(f)) + '</td></tr>';
    }).join('');
    var tot = '<tr class="ctot"><td><b>All customers</b></td><td></td><td class="num">' + T.vehicles + '</td>' +
      '<td class="num" data-tot="invoiced">' + WS.money0(T.invoiced) + '</td><td class="num">' + WS.money0(T.paid) + '</td>' +
      '<td class="num" data-tot="owed">' + esc(WS.owedText(T)) + (T.late30 ? '<div class="muted sm">' + WS.money0(T.late30) + ' over 30 days</div>' : '') + '</td>' +
      '<td class="num" data-tot="pending">' + WS.money0(T.pending) + '<div class="muted sm">' + T.pendingN + ' jobs</div></td>' +
      '<td class="num">' + esc(WS.estText(T)) + '</td><td></td><td></td></tr>';
    return O.head('Customers', 'Every operator you bill, from the live figures. Money is inc VAT, pending work is before VAT.',
      (olds.length ? '<button class="btn alt" id="cOld" aria-pressed="' + !!O.showOldCust + '">' + (O.showOldCust ? 'Hide old customers' : 'Show old customers (' + olds.length + ')') + '</button>' : '') +
      (canEditCust() ? '<button class="btn" id="cAdd">Add a customer</button>' : '')) +
      (olds.length && !O.showOldCust ? '<div class="hint" id="cOldNote" style="margin-bottom:10px">' + olds.length + ' marked no longer a customer are left out' + (oldOwed > 0.005 ? ', and they still owe ' + WS.money0(oldOwed) : '') + '. Their vehicles, jobs and invoices are all kept.</div>' : '') +
      '<div class="card"><div class="tablewrap"><table class="tbl ctbl"><thead><tr>' +
      '<th>Customer</th><th>Contact</th><th class="num">Vehicles</th><th class="num">Invoiced this year</th><th class="num">Paid</th>' +
      '<th class="num">Owed</th><th class="num">Pending, not invoiced</th><th class="num">Pending estimates</th><th>Next due</th><th>Last visit</th>' +
      '</tr></thead><tbody>' + rows + '</tbody><tfoot>' + tot + '</tfoot></table></div></div>';
  };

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
      ratesCard(o) +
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
        if (isNew) { o.id = WS.uid('o'); o.trade = ''; o.creditLimit = 5000; o.portalPin = String(7000 + WS.state.operators.length + 1); }
        o.name = nm; o.contact = $('cfCon').value.trim(); o.phone = $('cfPh').value.trim(); o.email = em; o.address = $('cfAddr').value.trim();
        if (rr === '') delete o.labourRate; else o.labourRate = Math.round(parseFloat(rr) * 100) / 100;
        o.markup = mk; o.discount = disc; o.terms = terms;
        if ($('cfSund').checked) delete o.noSundries; else o.noSundries = true;
        if (isNew) WS.state.operators.push(o);
        WS.save(); O.closeModal();
        WS.toast(isNew ? nm + ' added.' : 'Saved.', 'ok');
        if (done) done(o); else O.render();
      });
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
  // leaving Customers goes back to the list next time
  var go0 = O.go;
  O.go = WS.go = function (s) { if (s !== 'customers') O.customerId = ''; return go0(s); };
})();
