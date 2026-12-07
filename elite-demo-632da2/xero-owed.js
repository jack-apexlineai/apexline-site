/* What customers still owe in Xero, read from Xero by the workshop's own server (read only, nothing goes back).
   Every unpaid sales invoice in Xero becomes a 'xero_owed' record (owner and See money only). They show beside the
   system's own invoices in who owes you, overdue, credit control, aged debt and the customer's page, marked
   "from Xero". Paid in Xero: gone at the next hourly read. Matched to a customer by the Xero contact, then the
   same name; one that is not matched still counts, under its Xero name, and is listed under Not matched.
   Loaded before money.js. In this demo Xero is simulated: a few sample unpaid Xero invoices, one not matched. */
(function () {
  var O = WS.O, esc = WS.esc;
  function sample() {
    if (window.NB || !WS.state || WS.state.xero_owed) return;
    var ops = (WS.state.operators || []).filter(function (o) { return o.id !== 'o2'; }).slice(0, 2), x = [];   // the video's customer (o2) owes nothing
    ops.forEach(function (o, i) {
      x.push({ id: 'XD-' + (i + 1), no: 'INV-0' + (311 + i * 7), contactId: 'xc' + i, contactName: o.name, date: WS.day(-48 + i * 9), due: WS.day(-18 + i * 9), total: [1840, 612.5][i], amountDue: [1840, 412.5][i], currency: 'GBP', reference: '', source: 'xero', operatorId: o.id });
    });
    x.push({ id: 'XD-9', no: 'INV-0298', contactId: 'xc9', contactName: 'Brookfield Plant Hire', date: WS.day(-70), due: WS.day(-40), total: 960, amountDue: 960, currency: 'GBP', reference: '', source: 'xero', operatorId: '' });
    WS.state.xero_owed = x;
  }
  WS.xeroOwed = function () {
    sample();
    var u = WS.me && WS.me();
    if (!u || !(u.owner || (u.perms && u.perms.money))) return [];
    return (WS.state.xero_owed || []).filter(function (x) { return x && +x.amountDue > 0; }).map(function (x) {
      var op = x.operatorId && WS.operator(x.operatorId) ? x.operatorId : '';
      return { id: 'xo_' + x.id, xeroId: x.id, no: x.no || 'Xero invoice', operatorId: op, contactName: x.contactName || '', date: x.date || '', due: x.due || x.date || '',
        total: Math.round((+x.amountDue || 0) * 100) / 100, invTotal: +x.total || 0, reference: x.reference || '', currency: x.currency || 'GBP', fromXero: true, paid: '' };
    });
  };
  WS.xeroOwedUnmatched = function () { return WS.xeroOwed().filter(function (x) { return !x.operatorId; }); };
  /* the customer's name for a line: ours, or the name in Xero */
  WS.owedName = function (x) { var o = x.operatorId && WS.operator(x.operatorId); return o ? o.name : x.fromXero ? (x.contactName || 'Not matched') : ''; };
  WS.fromXeroPill = function (x) { return x && x.fromXero ? ' <span class="pill" title="Unpaid in Xero: read from Xero, kept up to date every hour">from Xero</span>' : ''; };
  /* a reminder for one from Xero: your own email or WhatsApp (nothing is logged on Xero) */
  O.chaseXero = function (x) {
    var o = (x.operatorId && WS.operator(x.operatorId)) || { name: x.contactName };
    var d = WS.daysBetween(x.due, WS.day(0));
    var body = WS.wording ? WS.wording('chase', { first: String(o.contact || '').split(' ')[0] || 'there', invoice: x.no, amount: WS.money(x.total), when: d > 0 ? 'is now ' + d + ' day' + (d === 1 ? '' : 's') + ' overdue.' : 'is due on ' + WS.dateShort(x.due) + '.' })
      : 'Invoice ' + x.no + ' for ' + WS.money(x.total) + (d > 0 ? ' is now ' + d + ' days overdue.' : ' is due on ' + WS.dateShort(x.due) + '.') + ' Could you let us know when it will be paid?';
    if (O.sendYourself) O.sendYourself(o, 'Reminder: invoice ' + x.no, body, null, 'Chase ' + x.no);
    else location.href = 'mailto:' + encodeURIComponent(o.email || '') + '?subject=' + encodeURIComponent('Reminder: invoice ' + x.no) + '&body=' + encodeURIComponent(body);
  };
  O.xeroUnmatchedCard = function () {
    var list = WS.xeroOwedUnmatched();
    if (!list.length) return '';
    return '<div class="card m1"><div class="ch"><h2>From Xero, not matched to a customer (' + list.length + ')</h2></div>' +
      '<div class="hint" style="margin-bottom:10px">These are unpaid in Xero under a name that is not a customer here. They are counted above under their Xero name. ' +
      'To match one, give the customer here the same name as in Xero; it matches at the next hourly read.</div>' +
      '<div class="tablewrap"><table class="tbl fitsm"><thead><tr><th>Name in Xero</th><th>Invoice</th><th class="hide-sm">Due</th><th class="num">Owed</th></tr></thead><tbody>' +
      list.map(function (x) { return '<tr><td class="b">' + esc(x.contactName) + '</td><td>' + esc(x.no) + '</td><td class="hide-sm">' + esc(WS.dateShort(x.due)) + '</td><td class="num b">' + WS.money(x.total) + '</td></tr>'; }).join('') +
      '</tbody></table></div></div>';
  };
})();
