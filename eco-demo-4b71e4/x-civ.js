/* Every customer invoice, in one place (Jack, 16 Dec, items 13 and 14). On Money > Invoices and statements.
   Every invoice raised from every order, by anyone: who it is for, which order, the amount, who booked it, sent or not.
   One button like Tyler's: Send all invoices for complete jobs. Each goes to the customer on their own channel and into
   Xero as a sales invoice. Anything Tyler did on the job (cancelled it, a note on the invoice, an internal note when booking)
   shows on that line for Nicola. */
(function () {
  function start(tries) {
    var UI = window.ECOUI, CS = window.CS;
    if (!(UI && UI.V && UI.V.autobill && UI.A && CS && CS.S && window.ECOSTAFF && window.ic)) { if ((tries || 0) < 300) setTimeout(function () { start((tries || 0) + 1); }, 60); return; }
    if (window.ECOCIV) return;
    var A = UI.A, ui = UI.ui, ic = window.ic;
    function h(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
    function money(n) { return CS.money(n); }
    function me() { return window.ECOSTAFF.as(); }
    function toast(t, i) { var b = document.getElementById('toasts'); if (!b) return; var el = document.createElement('div'); el.className = 'toast'; el.innerHTML = ic(i || 'circle-check') + '<span>' + t + '</span>'; b.appendChild(el); setTimeout(function () { el.remove(); }, 4200); }
    function hm() { var d = new Date(); return ('0' + d.getHours()).slice(-2) + ':' + ('0' + d.getMinutes()).slice(-2); }
    var NAME = { ben: 'Ben', tyler: 'Tyler', sam: 'Sam', ellie: 'Ellie', nicola: 'Nicola', jess: 'Nicola' };
    /* customers who order and answer on WhatsApp; the rest by email */
    var WA = { c1: 1, c4: 1, c5: 1, c11: 1, c12: 1 };
    function chOf(c) { return c && (c.pref === 'wa' || WA[c.id]) ? 'wa' : 'email'; }
    function chWord(ch) { return ch === 'wa' ? 'WhatsApp' : 'email'; }
    function invOf(j) { return CS.S.invoices.filter(function (i) { return (i.jobs || []).indexOf(j.id) >= 0; })[0]; }

    /* the jobs finished today and waiting for their invoice, set up once per day's data */
    var READY = [['ECO-29022', 'tyler'], ['ECO-29024', 'tyler'], ['ECO-29038', 'sam'], ['ECO-29023', 'ben']];
    function D() {
      var d = CS.S.civ;
      if (!d) {
        d = CS.S.civ = { ready: [], sent: {} };
        READY.forEach(function (r) { var j = CS.job(r[0]); if (!j || invOf(j)) return; d.ready.push({ job: j.id, by: r[1], done: hm() }); });
        /* Tyler's notes on two of them (item 14): one for the invoice, one internal from when he booked it */
        var a = CS.job('ECO-29024'); if (a) { a.custNote = a.custNote || 'Please put PO TH-4471 on the invoice'; a.notes = a.notes || []; a.notes.push({ by: 'tyler', t: 'Note on the invoice: put PO TH-4471 on it, Kate asked', at: Date.now() - 3 * 3600000 }); CS.jobLog(a, 'Tyler added a note to the invoice: put PO TH-4471 on it'); }
        var b = CS.job('ECO-29022'); if (b) { b.notes = b.notes || []; b.notes.push({ by: 'tyler', t: 'Internal note when booking: gate code 4412, Craig wants a call 30 minutes out', at: Date.now() - 26 * 3600000 }); CS.jobLog(b, 'Tyler, internal note when booking: gate code 4412, Craig wants a call 30 minutes out'); }
        CS.save();
      }
      return d;
    }
    /* every line: the finished jobs waiting, then each invoice already raised (newest first) */
    function rows() {
      var d = D(), out = [];
      d.ready.forEach(function (r) { var j = CS.job(r.job); if (!j) return; var inv = invOf(j); out.push({ ready: !inv || !inv.sent, inv: inv, j: j, by: r.by, done: r.done }); });
      CS.S.invoices.slice().sort(function (a, b) { return b.issued - a.issued; }).forEach(function (i) {
        if (out.some(function (o) { return o.inv === i; })) return;
        var j = (i.jobs || []).length ? CS.job(i.jobs[0]) : null, c = CS.cust(i.cust) || {};
        out.push({ ready: false, inv: i, j: j, by: (j && j.owner) || c.owner || 'ben' });
      });
      return out;
    }
    function cancels() { var x = CS.S.xCancel || {}; return Object.keys(x).map(function (k) { return x[k]; }).filter(function (r) { return r && r.id; }).sort(function (a, b) { return b.at - a.at; }); }
    function notesOf(j) {
      if (!j) return [];
      var L = (j.notes || []).map(function (n) { return [NAME[n.by] || n.by, n.t]; });
      if (j.custNote && !L.some(function (n) { return /on the invoice/i.test(n[1]); })) L.push(['On the invoice', j.custNote]);
      if (j.note && !L.some(function (n) { return /internal/i.test(n[1]); })) L.push(['Internal note', j.note]);
      return L;
    }
    function card() {
      if (me() === 'tyler') return '';
      var R = rows(), ready = R.filter(function (r) { return r.ready; }), cx = cancels();
      var tot = ready.reduce(function (a, r) { return a + (r.inv ? r.inv.amount : r.j.sell); }, 0);
      var line = function (r) {
        var i = r.inv, j = r.j, c = CS.cust(i ? i.cust : j.cust) || {}, amt = i ? i.amount : j.sell, ch = chOf(c), nt = notesOf(j);
        var st = r.ready ? '<span class="tag amber">' + ic('clock') + 'Complete, not sent</span>' : i && i.sent ? '<span class="tag ok">' + ic('check') + 'Sent ' + h(i.sentAt || '') + ' by ' + chWord(i.ch || ch) + (i.xero ? ', in Xero' : '') + '</span>' : i && i.status === 'paid' ? '<span class="tag ok">Paid</span>' : '<span class="tag ok">' + ic('check') + 'Sent</span>';
        return '<div class="civ-r' + (r.ready ? ' rdy' : '') + '"><div class="civ-c"><b>' + h(c.name || '') + '</b><small>' + h(c.contact || '') + ', by ' + chWord(ch) + '</small></div>' +
          '<div class="civ-c">' + (j ? '<button class="civ-l" data-act="openJob" data-id="' + h(j.id) + '">' + h(j.id) + '</button><small>' + h(CS.jobDesc(j)) + '</small>' : '<small>' + h((i && i.extra) || 'Account invoice') + '</small>') + '</div>' +
          '<div class="civ-c">' + (i ? h(i.id) : '<small>Raised when sent</small>') + '</div><div class="civ-c civ-a"><b>' + money(amt) + '</b><small>+ VAT</small></div><div class="civ-c civ-by">' + h(NAME[r.by] || r.by) + '</div><div class="civ-c">' + st + '</div>' +
          (nt.length ? '<div class="civ-n">' + nt.map(function (n) { return '<p>' + ic('pencil') + '<b>' + h(n[0]) + ':</b> ' + h(n[1]) + '</p>'; }).join('') + '</div>' : '') + '</div>';
      };
      var shown = R.slice(0, 14);
      return '<section class="card civ-card"><div class="hd"><h2>' + ic('receipt') + 'Every customer invoice</h2><span class="tag">' + R.length + '</span><span class="sp"></span>' +
        (ready.length ? '<button class="btn pri" data-act="cvSendAll">' + ic('send') + 'Send all invoices for complete jobs (' + ready.length + ')</button>' : '<span class="tag ok">' + ic('circle-check') + 'Every complete job is invoiced</span>') + '</div>' +
        '<p class="muted civ-p">Every invoice from every order, whoever booked it. ' + (ready.length ? ready.length + ' complete job' + (ready.length === 1 ? '' : 's') + ' waiting, ' + money(tot) + ' + VAT. ' : '') + 'Send all sends each one to the customer on their own channel and puts it in Xero as a sales invoice.</p>' +
        '<div class="civ-t"><div class="civ-r civ-h"><div class="civ-c">Customer</div><div class="civ-c">Order</div><div class="civ-c">Invoice</div><div class="civ-c civ-a">Amount</div><div class="civ-c civ-by">Booked by</div><div class="civ-c">Status</div></div>' + shown.map(line).join('') + '</div>' +
        (R.length > shown.length ? '<p class="muted civ-p">' + (R.length - shown.length) + ' older invoices, all sent.</p>' : '') +
        (cx.length ? '<h3 class="si-h3">Cancelled by the team</h3>' + cx.map(function (x) { return '<div class="si-lg"><span class="si-lgi w">' + ic('x') + '</span><span><b>' + h(x.id) + ', ' + h(x.cust || '') + '</b><small>Cancelled by ' + h(NAME[x.by] || x.by || 'Ben') + ': ' + h(x.reason || '') + (x.invRemoved && x.invRemoved.length ? '. Invoice ' + h(x.invRemoved.map(function (y) { return y.inv.id; }).join(', ')) + ' taken off' : '') + (x.feeInv ? '. Cancellation charge on ' + h(x.feeInv) : '') + '</small></span></div>'; }).join('') : '') +
        '</section>';
    }
    var ab0 = UI.V.autobill;
    UI.V.autobill = function () { return card() + ab0.apply(this, arguments); };
    A.cvSendAll = function () {
      var R = rows().filter(function (r) { return r.ready; }); if (!R.length) return;
      var n = { wa: 0, email: 0 }, at = hm();
      R.forEach(function (r) {
        var j = r.j, c = CS.cust(j.cust) || {}, ch = chOf(c), i = r.inv;
        if (!i) { i = { id: CS.nextId('inv', 'INV-'), cust: j.cust, amount: j.sell, issued: 0, due: c.limit === 0 ? 0 : 30, status: 'unpaid', jobs: [j.id], pay: c.limit === 0 ? 'link' : 'account' }; if (j.custNote) i.note = j.custNote; CS.S.invoices.unshift(i); }
        i.sent = true; i.sentAt = at; i.ch = ch; i.xero = true; n[ch]++;
        CS.jobLog(j, 'Invoiced on ' + i.id + ', sent to ' + (c.contact || c.name) + ' by ' + chWord(ch) + ' and into Xero as a sales invoice');
      });
      CS.feed(R.length + ' invoices sent for complete jobs and put in Xero', 'receipt'); CS.commit(); UI.render();
      toast('<b>' + R.length + ' invoices sent.</b> ' + n.email + ' by email, ' + n.wa + ' on WhatsApp, each on the customer\'s own channel. All ' + R.length + ' are in Xero as sales invoices.', 'send');
    };
    /* the person cancelling is kept on the record, so Nicola sees who did it */
    var go0 = A.xcGo; if (go0) A.xcGo = function (el) { var id = el && el.dataset && el.dataset.id, r = go0.apply(this, arguments); try { var x = (CS.S.xCancel || {})[id]; if (x && !x.by) { x.by = me(); CS.save(); } } catch (e) {} return r; };
    window.ECOCIV = { rows: rows, ready: function () { return rows().filter(function (r) { return r.ready; }); } };
    try { if (ui.view === 'autobill') UI.render(); } catch (e) {}
  }
  start(0);
})();
