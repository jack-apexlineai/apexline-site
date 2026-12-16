/* Purchasing for Nicola (Master Chat 7 Dec): every invoice Eco-Cycle is sent, in one list.
   Overheads (rent, phones, insurance, software) and partner invoices for jobs.
   Each one is checked (VAT, duplicates, bank details, the job or order it belongs to), then sent to Xero.
   Separate from Bill check, which lines a partner's statement up against the jobs booked. */
(function () {
  function start(tries) {
    var UI = window.ECOUI, CS = window.CS;
    if (!(UI && UI.V && UI.A && UI.VIEWS && CS && CS.S && window.ECONAV && window.ECOSTAFF && window.ECOROLES)) { if ((tries || 0) < 200) setTimeout(function () { start((tries || 0) + 1); }, 50); return; }
    if (window.ECOPURCH) return;
    var A = UI.A, ui = UI.ui, ic = window.ic || function () { return ''; };
    function h(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
    function money(n, p) { return '£' + Number(n).toLocaleString('en-GB', { minimumFractionDigits: p ? 2 : 0, maximumFractionDigits: p ? 2 : 0 }); }
    function toast(t, i) { var b = document.getElementById('toasts'); if (!b) return; var el = document.createElement('div'); el.className = 'toast'; el.innerHTML = ic(i || 'circle-check') + '<span>' + t + '</span>'; b.appendChild(el); setTimeout(function () { el.remove(); }, 4800); }
    function layer(title, body, foot, icon) { document.getElementById('layer').innerHTML = '<div class="scrim" data-act="close"></div><div class="modal wide" role="dialog" aria-label="' + h(title) + '"><div class="mhd"><h2>' + ic(icon || 'receipt') + h(title) + '</h2><button class="iconbtn" data-act="close" aria-label="Close">' + ic('x') + '</button></div><div class="mbd">' + body + '</div><div class="mft">' + foot + '</div></div>'; }
    function dShort(off) { return CS.dayDate(off).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }); }

    /* overheads: made-up suppliers. day = when it came in (working days back), due = days from today */
    var SEED = [
      { id: 'p1', sup: 'Mill Lane Properties', ref: 'ML-2026-12', day: -1, due: 6, net: 2400, vat: 480, acc: '7100 Rent', lines: [['Office and yard rent, December', 2400]], how: 'email' },
      { id: 'p2', sup: 'Brightwater Office Cleaning', ref: 'BOC-448120', day: -1, due: 13, net: 535.25, vat: 107.05, acc: '7505 Cleaning', lines: [['Office cleaning, November', 535.25]], how: 'email' },
      { id: 'p3', sup: 'Brightline Telecom', ref: 'BTL-90231', day: 0, due: 14, net: 155, vat: 31, acc: '7502 Telephone', lines: [['Mobiles x 5 and office line, December', 155]], how: 'email', dup: 'BTL-90217' },
      { id: 'p4', sup: 'Harbour Insurance Brokers', ref: 'HIB-7781', day: -3, due: 20, net: 1140, vat: 0, acc: '7700 Insurance', lines: [['Goods in transit and public liability, quarter', 1140]], how: 'post', note: 'No VAT on insurance. Insurance premium tax is in the price.' },
      { id: 'p5', sup: 'Calder Accountants', ref: 'CA-3315', day: -2, due: 28, net: 850, vat: 170, acc: '7600 Accountancy', lines: [['Management accounts, November', 850]], how: 'email' },
      { id: 'p6', sup: 'Northline Office Equipment', ref: 'NOE-118842', day: 0, due: 10, net: 489, vat: 97.8, acc: '7400 Equipment leasing', lines: [['Copier and office equipment lease, December', 489]], how: 'email', bank: true },
      { id: 'p7', sup: 'Cloudworks Software', ref: 'CW-55102', day: -4, due: 0, net: 310, vat: 62, acc: '7550 Software', lines: [['Office software, 5 users, December', 310]], how: 'email', st: 'xero' },
      { id: 'p8', sup: 'Kestrel Office Supplies', ref: 'KOS-20981', day: -5, due: 25, net: 62.15, vat: 12.43, acc: '7500 Office costs', lines: [['Paper, toner, envelopes', 62.15]], how: 'email', st: 'checked' }
    ];
    function P() { var s = CS.S.purch; if (!s) { s = CS.S.purch = { over: SEED.map(function (x) { return Object.assign({ st: 'in' }, x); }), sent: 0 }; CS.save(); } return s; }
    /* partner invoices: the bills the partners send for jobs, with Bill check's answer */
    function partners() {
      return (CS.S.bills || []).map(function (b, i) {
        var su = CS.sup(b.sup) || { name: 'Partner' }, ps = (P().pst || {})[b.id];
        return { id: 'b:' + b.id, bill: b, sup: su.name, ref: b.id, day: -(1 + (i % 4)), due: 30 - i * 3, net: b.billed, vat: Math.round(b.billed * 20) / 100, acc: '5000 Cost of sales, partner work', lines: [[b.job + ', ' + (CS.job(b.job) ? CS.jobDesc(CS.job(b.job)) : 'job'), b.billed]], job: b.job, st: ps || (b.status === 'matched' ? 'checked' : 'in'), query: b.status === 'query' ? (b.note || 'Billed more than booked') : '' };
      });
    }
    function all(tab) { return tab === 'partners' ? partners() : P().over; }
    function setSt(x, st) { if (x.bill) { var p = P(); p.pst = p.pst || {}; p.pst[x.bill.id] = st; } else x.st = st; CS.save(); }
    function find(id) { return all('over').concat(all('partners')).filter(function (x) { return x.id === id; })[0]; }
    function stTag(x) { return x.st === 'xero' ? '<span class="tag ok">' + ic('check') + 'In Xero</span>' : x.st === 'checked' ? '<span class="tag ok">Checked</span>' : x.query ? '<span class="tag bad">Queried</span>' : (x.dup || x.bank) ? '<span class="tag amber">' + ic('alert') + 'Check</span>' : '<span class="tag">To check</span>'; }
    function checks(x) {
      var c = [];
      c.push([Math.abs(x.vat - (x.acc.indexOf('Insurance') >= 0 ? 0 : x.net * 0.2)) < 0.02, x.vat ? 'VAT is 20% of the net' : 'No VAT charged, right for this account']);
      c.push([!x.dup, x.dup ? 'Looks like ' + x.dup + ' again: same supplier, same amount, same month' : 'Not a duplicate of anything already in']);
      c.push([!x.bank, x.bank ? 'Their bank details are different from the last invoice. Ring them on the number you already have before it is paid' : 'Bank details match the last invoice']);
      if (x.job) c.push([!x.query, x.query ? 'Bill check: ' + x.query : 'Matches what was booked on ' + x.job]);
      return c;
    }

    /* Jack, 16 Dec: a queried bill gets the choice right on its line. Yes adds the charge to the customer's invoice; Yes or No
       turns it from Queried to Checked in place, ready for Xero. Later leaves it queried. */
    function qd() { var p = P(); p.qd = p.qd || {}; return p.qd; }
    function recharge(x) { var l = (CS.S.leaks || []).filter(function (y) { return y.bill === x.bill.id; })[0]; return l ? l.recharge : Math.round((x.bill.billed - x.bill.expected) * 1.3); }
    function qRow(x) {
      var d = qd()[x.bill ? x.bill.id : x.id];
      if (d === 'yes') return '<tr class="pu-qd"><td colspan="6">' + ic('circle-check') + 'Recharged: ' + money(recharge(x)) + ' added to ' + h(CS.cust(CS.job(x.job).cust).name) + '\'s invoice for ' + h(x.job) + '.</td></tr>';
      if (d === 'no') return '<tr class="pu-qd"><td colspan="6">' + ic('circle-check') + 'Dismissed: paid as billed, no recharge.</td></tr>';
      if (!x.query || x.st !== 'in') return '';
      var j = CS.job(x.job), c = j ? CS.cust(j.cust) : null;
      return '<tr class="pu-q"><td colspan="6"><span class="pu-qt">' + ic('alert') + '<b>Bill check: ' + h(x.query) + '</b>' + (c ? ' Recharge ' + money(recharge(x)) + ' to ' + h(c.name) + '?' : '') + '</span>' +
        '<span class="pu-qb"><button class="btn sm pri" data-act="puQ" data-v="yes" data-id="' + h(x.id) + '">' + ic('check') + 'Yes, recharge</button><button class="btn sm" data-act="puQ" data-v="no" data-id="' + h(x.id) + '">' + ic('x') + 'No, dismiss</button><button class="btn sm" data-act="puQ" data-v="later" data-id="' + h(x.id) + '">' + ic('clock') + 'Later</button></span></td></tr>';
    }
    A.puQ = function (el) {
      var x = find(el.dataset.id), v = el.dataset.v; if (!x) return;
      if (v === 'later') { toast('Left queried. It stays here until you decide.', 'clock'); return; }
      var key = x.bill ? x.bill.id : x.id; qd()[key] = v;
      if (x.bill) {
        var b = x.bill, jb = CS.job(b.job); b.status = 'approved';
        if (v === 'yes' && jb) {
          var r = recharge(x); (CS.S.leaks || []).forEach(function (l) { if (l.bill === b.id) l.status = 'recharged'; });
          jb.cost = b.billed; jb.sell += r; CS.jobLog(jb, 'Overweight recharged, ' + money(r) + ', by Nicola from Purchasing');
          var iv = CS.S.invoices.filter(function (y) { return y.jobs.indexOf(jb.id) >= 0; })[0]; if (iv) iv.amount += r;
          CS.feed('Recharged ' + money(r) + ' on ' + jb.id + ' to ' + CS.cust(jb.cust).name, 'receipt');
        } else if (jb) { jb.cost = b.billed; CS.jobLog(jb, 'Bill ' + b.id + ' paid as billed, no recharge (Nicola)'); }
      }
      setSt(x, 'checked'); UI.render();
      toast(v === 'yes' ? '<b>Recharged.</b> Added to the customer\'s invoice. ' + h(x.ref) + ' is checked.' : '<b>Dismissed.</b> ' + h(x.ref) + ' is checked, paid as billed.', 'check');
    };

    var at = UI.VIEWS.map(function (v) { return v.k; }).indexOf('bills'); UI.VIEWS.splice(at < 0 ? UI.VIEWS.length : at + 1, 0, { k: 'purchasing', g: 'Money', n: 'Purchasing', ic: 'receipt', sub: 'Every invoice you are sent, checked and into Xero' });
    window.ECONAV.arrange();

    UI.V.purchasing = function () {
      var tab = ui.puTab || 'over', L = all(tab), o = all('over'), pt = all('partners'), both = o.concat(pt);
      var toCheck = both.filter(function (x) { return x.st === 'in'; }), ready = both.filter(function (x) { return x.st === 'checked'; }), inX = both.filter(function (x) { return x.st === 'xero'; });
      var tabReady = L.filter(function (x) { return x.st === 'checked'; });
      var sum = function (l) { return l.reduce(function (a, x) { return a + x.net + x.vat; }, 0); };
      var k = function (n, l, s, cls) { return '<div class="card kpi pu-k' + (cls ? ' ' + cls : '') + '"><small>' + l + '</small><b>' + n + '</b><span class="muted">' + s + '</span></div>'; };
      var rows = L.slice().sort(function (a, b) { return (a.st === 'xero') - (b.st === 'xero') || a.due - b.due; }).map(function (x) {
        return '<tr class="click" data-act="puOpen" data-id="' + h(x.id) + '"><td><b>' + h(x.sup) + '</b><small>' + h(x.ref) + ' · ' + h(x.lines[0][0]) + '</small></td><td class="hide-sm">' + dShort(x.day) + '</td><td>' + (x.due <= 0 ? '<span class="tag amber">Due today</span>' : 'In ' + x.due + ' day' + (x.due === 1 ? '' : 's')) + '</td>' +
          '<td class="hide-md">' + h(x.acc) + '</td><td class="r"><b class="num">' + money(x.net + x.vat, true) + '</b><small>' + money(x.vat, true) + ' VAT</small></td><td>' + stTag(x) + '</td></tr>' + qRow(x);
      }).join('');
      return '<div class="pu-kpis">' + k(toCheck.length, 'To check', money(sum(toCheck), true)) + k(ready.length, 'Checked, ready for Xero', money(sum(ready), true), ready.length ? 'pu-go' : '') + k(inX.length, 'In Xero this month', money(sum(inX), true)) + k(both.filter(function (x) { return x.st !== 'xero' && x.due <= 7; }).length, 'Due in the next 7 days', 'goes on the pay run') + '</div>' +
        '<section class="card pu-card"><div class="hd"><div class="seg" role="tablist">' + [['over', 'Suppliers\' invoices (' + o.length + ')'], ['partners', 'Partner invoices (' + pt.length + ')']].map(function (x) { return '<button data-act="puTab" data-v="' + x[0] + '" class="' + (tab === x[0] ? 'on' : '') + '">' + x[1] + '</button>'; }).join('') + '</div>' +
        '<span class="sp"></span><button class="btn sm" data-act="puAdd">' + ic('file-text') + 'Add an invoice</button><button class="btn sm pri" data-act="puXeroAll"' + (tabReady.length ? '' : ' disabled') + '>' + ic('send') + 'Send ' + tabReady.length + ' checked to Xero</button></div>' +
        '<p class="muted pu-p">' + (tab === 'partners' ? 'What the partners bill for each job. Bill check lines their statement up against what was booked; anything it queried waits here until it is sorted.' : 'Rent, phones, insurance and the rest. Invoices emailed to the accounts address land here by themselves; paper ones go in with Add an invoice.') + '</p>' +
        '<div class="tw"><table class="t pu-t"><thead><tr><th>Supplier</th><th class="hide-sm">In</th><th>Due</th><th class="hide-md">Xero account</th><th class="r">Total</th><th>Status</th></tr></thead><tbody>' + rows + '</tbody></table></div></section>';
    };
    A.puTab = function (el) { ui.puTab = el.dataset.v; UI.render(); };
    A.puOpen = function (el) {
      var x = find(el.dataset.id); if (!x) return; var c = checks(x), ok = c.every(function (y) { return y[0]; });
      layer(x.sup + ', ' + x.ref,
        '<dl class="kv rv-kv"><dt>Came in</dt><dd>' + dShort(x.day) + ' by ' + (x.how === 'post' ? 'post, added by hand' : 'email to the accounts address') + '</dd><dt>Due</dt><dd>' + dShort(x.due) + '</dd><dt>Xero account</dt><dd>' + h(x.acc) + '</dd>' + (x.job ? '<dt>Job</dt><dd>' + h(x.job) + '</dd>' : '') + '</dl>' +
        '<div class="tw" style="margin:12px 0"><table class="t"><thead><tr><th>Line</th><th class="r">Net</th></tr></thead><tbody>' + x.lines.map(function (l) { return '<tr><td>' + h(l[0]) + '</td><td class="r num">' + money(l[1], true) + '</td></tr>'; }).join('') +
        '<tr><td class="muted">VAT</td><td class="r num">' + money(x.vat, true) + '</td></tr><tr><td><b>Total</b></td><td class="r num"><b>' + money(x.net + x.vat, true) + '</b></td></tr></tbody></table></div>' +
        '<h3 class="rv-sh">Checks</h3><ul class="pu-ck">' + c.map(function (y) { return '<li class="' + (y[0] ? 'ok' : 'bad') + '">' + ic(y[0] ? 'circle-check' : 'alert') + '<span>' + h(y[1]) + '</span></li>'; }).join('') + '</ul>' + (x.note ? '<p class="muted" style="font-size:12.5px">' + h(x.note) + '</p>' : ''),
        '<button class="btn" data-act="close">Close</button><span class="sp"></span>' +
        (x.st === 'xero' ? '<span class="tag ok">' + ic('check') + 'In Xero</span>' :
          (x.query ? '<button class="btn" data-act="go" data-v="bills">' + ic('receipt') + 'Open Bill check</button>' : '') +
          (x.st === 'in' ? '<button class="btn' + (ok ? ' pri' : '') + '" data-act="puCheck" data-id="' + h(x.id) + '">' + ic('check') + (ok ? 'Checked' : 'Checked anyway') + '</button>' : '') +
          '<button class="btn pri" data-act="puXero" data-id="' + h(x.id) + '"' + (x.st === 'in' && !ok ? ' disabled' : '') + '>' + ic('send') + 'Send to Xero</button>'), 'receipt');
    };
    A.puCheck = function (el) { var x = find(el.dataset.id); if (!x) return; setSt(x, 'checked'); A.close(); UI.render(); toast(h(x.sup) + ' ' + h(x.ref) + ' checked. Ready for Xero.', 'check'); };
    A.puXero = function (el) { var x = find(el.dataset.id); if (!x) return; setSt(x, 'xero'); CS.feed(x.sup + ' ' + x.ref + ' sent to Xero, ' + money(x.net + x.vat, true), 'receipt'); A.close(); UI.render(); toast(h(x.sup) + ' ' + h(x.ref) + ' is in Xero as a bill, coded to ' + h(x.acc) + '.', 'send'); };
    A.puXeroAll = function () { var L = all(ui.puTab || 'over').filter(function (x) { return x.st === 'checked'; }); if (!L.length) return; L.forEach(function (x) { setSt(x, 'xero'); }); CS.feed(L.length + ' purchase invoices sent to Xero', 'receipt'); UI.render(); toast(L.length + ' invoice' + (L.length === 1 ? '' : 's') + ' in Xero as bills, each on its own account code.', 'send'); };
    A.puAdd = function () {
      layer('Add an invoice', '<p>Drop a PDF or photo of the invoice. It is read into supplier, number, date, lines and VAT, and you check it before it goes in.</p><button class="btn" data-act="puRead">' + ic('file-text') + 'Paper invoice, photographed</button><div id="puRead"></div>', '<button class="btn" data-act="close">Cancel</button>', 'file-text');
    };
    A.puRead = function () {
      var x = { id: 'p' + Date.now().toString(36), sup: 'Mersey Print Co', ref: 'MPC-4410', day: 0, due: 30, net: 386, vat: 77.2, acc: '7500 Office costs', lines: [['Printed order pads and letterheads', 386]], how: 'post', st: 'in' };
      var b = document.getElementById('puRead'); if (!b) return;
      b.innerHTML = '<div class="note" style="margin-top:12px">' + ic('sparkles') + '<span>Read: <b>' + h(x.sup) + '</b>, ' + h(x.ref) + ', ' + h(x.lines[0][0]) + ', ' + money(x.net, true) + ' + ' + money(x.vat, true) + ' VAT. Coded to ' + h(x.acc) + '.</span></div><div class="row" style="justify-content:flex-end;margin-top:10px"><button class="btn pri" data-act="puAddGo">' + ic('check') + 'Add it</button></div>';
      ui.puNew = x;
    };
    A.puAddGo = function () { var x = ui.puNew; if (!x) return; P().over.unshift(x); ui.puNew = null; ui.puTab = 'over'; CS.save(); A.close(); UI.render(); toast(h(x.sup) + ' ' + h(x.ref) + ' added. Check it, then send it to Xero.', 'check'); };

    window.ECOPURCH = { all: all };
    try { UI.render(); } catch (e) {}
  }
  start(0);
})();
