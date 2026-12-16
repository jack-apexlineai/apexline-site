/* Eco-Cycle partner portal: what a supplier sees when they log in (Ben, 8 Dec: "our customers and suppliers all have access to it").
   Their purchase orders to confirm, today's deliveries and collections, a ticket and transfer note per collection,
   their price list and invoices sent straight to the supplier inbox, and what they are owed.
   Inside the office it works on the office's own records, so everything a partner does lands there at once. */
(function () {
  var P = window;
  try { if (window.parent && window.parent !== window && window.parent.CS && window.parent.CS.S) P = window.parent; } catch (e) {}
  var CS = P.CS, ic = window.ic, h = CS.esc, money = CS.money;
  if (P === window) CS.load();
  var params = new URLSearchParams(location.search);
  if (params.get('embed')) document.body.classList.add('embed');
  var sid = params.get('s') || 's1'; if (!CS.sup(sid)) sid = 's1';
  var su = CS.sup(sid), view = 'home', form = null;
  var MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'], DOW = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  function $(s) { return document.querySelector(s); }
  function dS(off) { var d = CS.dayDate(off); return off === 0 ? 'Today' : off === 1 ? 'Tomorrow' : off === -1 ? 'Yesterday' : DOW[d.getDay()] + ' ' + d.getDate() + ' ' + MON[d.getMonth()]; }
  function lc(off) { var s = dS(off); return /^(Today|Tomorrow|Yesterday)$/.test(s) ? s.toLowerCase() : s; }
  function dD(off) { var d = CS.dayDate(off); return d.getDate() + ' ' + MON[d.getMonth()]; }
  function toast(t, i) { var b = $('#toasts'), el = document.createElement('div'); el.className = 'toast'; el.innerHTML = ic(i || 'circle-check') + '<span>' + t + '</span>'; b.appendChild(el); setTimeout(function () { el.remove(); }, 5200); }
  function mine() { var L = CS.S.jobs.filter(function (j) { return j.sup === sid && j.status !== 'cancelled'; }), v = null; try { v = ppo(); } catch (e) {} return v ? L.concat([v]) : L; }
  function site(j) { var s = CS.jobSite(j); return s.name + (s.pc ? ', ' + s.pc : ''); }
  function SI() { try { return P.ECOSUPIN ? P.ECOSUPIN.si() : null; } catch (e) { return null; } }
  function poss(n) { return /s$/i.test(n) ? n + '\'' : n + '\'s'; }
  function commit(why) { CS.feed(why, 'warehouse'); CS.commit(); render(); }
  /* everything the partner has sent, newest first: price lists, invoices, tickets, transfer notes (seeded from their own orders) */
  function docs() {
    var D = CS.S.pdocs || (CS.S.pdocs = {});
    if (!D[sid]) {
      var J = CS.S.jobs.filter(function (j) { return j.sup === sid; }), dn = J.filter(function (j) { return j.status === 'done' || j.wtn === 'received'; }), c0 = dn[0] && CS.cust(dn[0].cust);
      var L = D[sid] = [];
      /* Jack, 16 Dec: every partner shows its own real items, and each one opens. A ticket and a transfer note per finished job. */
      var HJ = dn.map(function (j) { return { id: j.id, cust: j.cust, desc: CS.jobDesc(j), site: site(j), day: Math.min(j.day, -1), t: j.t || Math.round((CS.tonnes(j) || 2.1) * 10) / 10 }; });
      try { if (P.ECOV3 && P.ECOV3.all) P.ECOV3.all().filter(function (o) { return o.sup === sid && o.src === 'h' && o.status !== 'cancelled' && o.off < -1; }).sort(function (a, b) { return b.off - a.off; }).slice(0, 4).forEach(function (o) { if (HJ.length < 4) HJ.push({ id: o.id, cust: o.cust, desc: CS.jobDesc(o), site: (function () { try { return site(o); } catch (e) { return ''; } })(), day: o.off, t: Math.round((CS.tonnes(o) || 2.1) * 10) / 10 }); }); } catch (e) {}
      HJ.slice(0, 4).forEach(function (x, i) { var cn = (CS.cust(x.cust) || {}).name || 'the customer';
        L.push({ k: 'wtn', file: 'Transfer-note-' + x.id + '.pdf', day: x.day, at: ['08:51', '16:20', '09:35', '15:02'][i], st: 'Read and filed to ' + poss(cn) + ' portal', ok: 1, job: x });
        L.push({ k: 'ticket', file: 'Ticket-' + x.id + '.pdf', day: x.day, at: ['08:50', '16:19', '09:34', '15:01'][i], st: 'Read ' + x.t + ' t, matched to ' + x.id + ', weight filed', ok: 1, job: x }); });
      L.push({ k: 'inv', file: (su.name.split(' ')[0].slice(0, 2).toUpperCase()) + '-' + (2270 + sid.length * 7 + (+sid.slice(1) || 1)) + '.pdf', day: -6, at: '16:02', st: 'Matched to its purchase orders, in Xero, paid on your terms', ok: 1 });
      L.push({ k: 'price', file: su.name.replace(/\W+/g, '-') + '-prices-Dec.xlsx', day: -12, at: '09:14', st: 'Read: ' + (su.areas.length * 5 + 6) + ' prices, 3 changes within 5% went straight in', ok: 1 });
      L.push({ k: 'inv', file: (su.name.split(' ')[0].slice(0, 2).toUpperCase()) + '-' + (2241 + (+sid.slice(1) || 1)) + '.pdf', day: -20, at: '11:30', st: 'Matched, paid ' + dD(-8), ok: 1 });
    }
    return D[sid];
  }
  function logDoc(k, file, st) { docs().unshift({ k: k, file: file, day: 0, at: ('0' + new Date().getHours()).slice(-2) + ':' + ('0' + new Date().getMinutes()).slice(-2), st: st, ok: 1 }); }
  var DK = { price: ['list', 'Price list', 'brand'], inv: ['receipt', 'Invoice', 'mail'], ticket: ['receipt', 'Tickets', 'web'], wtn: ['certificate', 'Transfer note', 'ok'] };
  function docRow(d) { var k = DK[d.k], ix = docs().indexOf(d); return '<div class="sp-row sp-open" data-act="docOpen" data-i="' + ix + '" role="button" tabindex="0"><div class="sp-po"><small>' + k[1] + '</small><b>' + (d.day === 0 ? 'Today' : dS(d.day)) + '</b></div><div class="sp-bd"><b>' + h(d.file) + '</b><span>' + ic('sparkles') + h(d.st) + '</span></div><div class="sp-rt"><span class="tag ' + (d.reading ? 'amber' : k[2]) + '">' + (d.reading ? 'Being read' : d.at) + '</span><span class="sp-view">' + ic('eye') + 'Open</span></div></div>'; }
  /* open what was sent: the ticket, the transfer note, the price list or the invoice, as Eco-Cycle read it */
  function docView(d) {
    var k = DK[d.k], x = d.job, bx = function (l, v) { return '<div class="sp-dx"><small>' + l + '</small><b>' + v + '</b></div>'; }, body;
    if (d.k === 'ticket' && x) body = '<div class="sp-doc"><h3>Weighbridge ticket</h3><div class="sp-dg">' + bx('Order', h(x.id)) + bx('Date', dS(x.day)) + bx('Carrier', h(su.name)) + bx('Load', h(x.desc)) + bx('From', h(x.site)) + bx('Gross', (x.t + 9.6).toFixed(2) + ' t') + bx('Tare', '9.60 t') + bx('Net weight', x.t + ' t') + '</div></div>';
    else if (d.k === 'wtn' && x) body = '<div class="sp-doc"><h3>Waste transfer note</h3><div class="sp-dg">' + bx('Order', h(x.id)) + bx('Date', dS(x.day)) + bx('Producer', h((CS.cust(x.cust) || {}).name || '')) + bx('Carrier', h(su.name) + (su.cbdu ? ', ' + h(su.cbdu) : '')) + bx('Collected from', h(x.site)) + bx('Waste', h(x.desc) + ', mixed construction (EWC 17 09 04)') + bx('Weight', x.t + ' t') + bx('Taken to', h(su.name) + (su.base ? ', ' + h(su.base) : '')) + '</div><p class="muted">Signed by the driver and the site contact. Filed to the customer\'s portal.</p></div>';
    else if (d.k === 'price') { var R = (su.rates && su.rates.skip) || {}, zs = Object.keys(R); body = '<div class="sp-doc"><h3>Price list, ' + h(su.name) + '</h3><p class="muted">Covers ' + h(su.areas.join(', ')) + '. Prices + VAT.</p>' + (zs.length ? '<table class="sp-dt"><tr><th>Skip</th><th>Price</th></tr>' + zs.map(function (z) { return '<tr><td>' + z + ' yard</td><td>' + money(R[z]) + '</td></tr>'; }).join('') + '</table>' : '<p>' + h(d.st) + '</p>') + '</div>'; }
    else { var J = mine().slice(0, 4); body = '<div class="sp-doc"><h3>Invoice ' + h(d.file.replace(/\.\w+$/, '')) + '</h3>' + (J.length ? '<table class="sp-dt"><tr><th>Order</th><th>Job</th><th>Net</th></tr>' + J.map(function (j) { return '<tr><td>' + h(j.id) + '</td><td>' + h(CS.jobDesc(j)) + '</td><td>' + money(j.cost) + '</td></tr>'; }).join('') + '</table>' : '') + '<p class="muted">' + h(d.st) + '</p></div>'; }
    $('#layer').innerHTML = '<div class="scrim" data-act="close"></div><div class="modal" role="dialog" aria-label="' + h(d.file) + '"><div class="mhd"><h2>' + ic(k[0]) + h(d.file) + '</h2><button class="iconbtn" data-act="close" aria-label="Close">' + ic('x') + '</button></div><div class="mbd">' + body + '<p class="muted" style="font-size:13px">' + ic('sparkles') + ' ' + h(d.st) + '</p></div><div class="mft"><span class="sp"></span><button class="btn" data-act="close">Close</button></div></div>';
  }
  /* a new purchase order waiting for this partner when none of their live jobs needs confirming, so every partner has one to confirm */
  function ppo() {
    var D = CS.S.ppo || (CS.S.ppo = {});
    if (D[sid] === undefined) {
      D[sid] = null;
      if (!CS.S.jobs.some(function (j) { return j.sup === sid && j.status === 'booked'; })) {
        var o = null; try { o = P.ECOV3 && P.ECOV3.all ? P.ECOV3.all().filter(function (x) { return x.sup === sid && x.src === 'h' && x.status !== 'cancelled' && x.svc === 'skip'; })[0] : null; } catch (e) {}
        if (o) D[sid] = { id: 'ECO-' + (29400 + (+sid.slice(1) || 1)), virt: 1, cust: o.cust, site: o.site, addr: o.addr, svc: o.svc, size: o.size, qty: o.qty || 1, sup: sid, cost: o.cost, sell: o.sell, status: 'booked', day: 2, log: [] };
      }
    }
    return D[sid];
  }
  function groups() {
    var L = mine();
    return {
      confirm: L.filter(function (j) { return j.status === 'booked'; }),
      today: L.filter(function (j) { return (j.status === 'confirmed' && j.day <= 1) || (j.status === 'collection' && (j.colDay == null || j.colDay <= 1)) || (j.status === 'exchange' && (j.exDay == null || j.exDay <= 1)); }),
      onhire: L.filter(function (j) { return j.status === 'onhire'; }),
      later: L.filter(function (j) { return j.status === 'confirmed' && j.day > 1; }),
      done: L.filter(function (j) { return j.status === 'done'; }).sort(function (a, b) { return (b.doneAt || 0) - (a.doneAt || 0) || b.day - a.day; })
    };
  }
  function owed() {
    var s = SI(), L = s ? s.xero.filter(function (x) { return x.sup === su.name; }) : [];
    return { list: L, sum: L.reduce(function (a, x) { return a + x.amt; }, 0) };
  }
  function what(j) {
    if (j.status === 'booked') return ['New order, please confirm', 'amber'];
    if (j.status === 'confirmed') return ['Delivery ' + lc(j.day <= 0 ? 0 : j.day) + (j.eta ? ', ' + CS.ampm(j.eta) : ''), 'brand'];
    if (j.status === 'collection') return ['Collection ' + lc(j.colDay == null ? 0 : j.colDay), 'web'];
    if (j.status === 'exchange') return ['Exchange ' + lc(j.exDay == null ? 0 : j.exDay), 'mail'];
    if (j.status === 'onhire') return ['On site since ' + lc(j.day), 'ok'];
    return ['Done' + (j.t ? ', ' + j.t + ' t on the ticket' : ''), ''];
  }
  function btns(j) {
    /* Jack, 16 Dec: a new order is confirmed with the date and AM or PM it is booked for, and their own order number if they have one.
       Every job type then ends the same way: Complete, add ticket. */
    if (j.status === 'booked') { var d = CS.dayDate(Math.max(j.day, 0)), iso = d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2), pm = /^PM/.test(CS.ampm(j.eta) || '');
      return '<span class="sp-cf"><label>Confirm booked on<input type="date" id="cfD-' + j.id + '" value="' + iso + '"></label><label>Time<select id="cfT-' + j.id + '"><option' + (pm ? '' : ' selected') + '>AM (8 to 12)</option><option' + (pm ? ' selected' : '') + '>PM (12 to 4)</option></select></label><label>Add your order number<input id="cfR-' + j.id + '" placeholder="Optional" autocomplete="off"></label><button class="btn pri" data-act="confirm" data-id="' + j.id + '">' + ic('check') + 'Confirm booked on</button></span>'; }
    if ((j.status === 'confirmed' && j.day <= 1) || j.status === 'collection' || j.status === 'exchange') return '<button class="btn pri" data-act="complete" data-id="' + j.id + '">' + ic('receipt') + 'Complete, add ticket</button>';
    return '';
  }
  function row(j) {
    var w = what(j), c = CS.cust(j.cust) || {};
    return '<div class="sp-row" id="po-' + j.id + '"><div class="sp-po"><small>Purchase order</small><b>' + h(j.id) + '</b></div><div class="sp-bd"><b>' + h(CS.jobDesc(j)) + '</b><span>' + ic('map-pin') + h(site(j)) + '</span>' +
      (j.contact || c.contact ? '<span>' + ic('user') + 'Site contact ' + h(j.contact || c.contact) + (c.phone ? ', ' + h(c.phone) : '') + '</span>' : '') + (j.note ? '<span class="sp-note">' + ic('message') + h(j.note) + '</span>' : '') + (j.supRef ? '<span>' + ic('link') + 'Your order number ' + h(j.supRef) + '</span>' : '') +
      '</div><div class="sp-rt"><span class="tag ' + w[1] + '">' + h(w[0]) + '</span><b class="num">' + money(j.cost) + '</b><span class="sp-acts">' + btns(j) + '</span></div></div>';
  }
  function sec(t, icn, L, none) { return '<div class="cp-sec">' + ic(icn) + t + ' <span class="sp-n">' + L.length + '</span></div><div class="cp-card">' + (L.length ? L.map(row).join('') : '<div class="cp-none">' + none + '</div>') + '</div>'; }
  function vHome() {
    var G = groups(), O = owed();
    return '<div class="cp-hero sp-hero"><div class="bd"><h1>Hello ' + h(su.contact) + '</h1><p>' + h(su.name) + '. Your orders from Eco-Cycle, your tickets and your invoices in one place. Anything you do here reaches the Eco-Cycle office straight away.</p></div></div>' +
      '<div class="sp-kpis"><button data-act="go" data-v="orders"><small>' + ic('alert') + 'To confirm</small><b>' + G.confirm.length + '</b></button><button data-act="go" data-v="orders"><small>' + ic('truck') + 'Today and tomorrow</small><b>' + G.today.length + '</b></button><button data-act="go" data-v="orders"><small>' + ic('skip') + 'On hire</small><b>' + G.onhire.length + '</b></button><button data-act="go" data-v="money"><small>' + ic('pound') + 'Owed to you</small><b>' + money(O.sum) + '</b></button></div>' +
      (G.confirm.length ? sec('New orders to confirm', 'alert', G.confirm, '') : '') + sec('Today and tomorrow', 'truck', G.today, 'Nothing due. New orders show here the moment Eco-Cycle books them.') +
      '<div class="sp-up three"><button class="sp-big" data-act="go" data-v="docs">' + ic('certificate') + '<span><b>Send tickets and transfer notes</b><small>One file with every ticket is fine. Split, matched to each order and filed to the customer.</small></span></button><button class="sp-big" data-act="go" data-v="prices">' + ic('list') + '<span><b>Send your price list</b><small>PDF, Excel, CSV or a photo. Read into Eco-Cycle\'s postcode prices.</small></span></button><button class="sp-big" data-act="go" data-v="money">' + ic('receipt') + '<span><b>Send an invoice</b><small>Matched to the purchase orders and paid on your terms.</small></span></button></div>' +
      '<div class="cp-sec">' + ic('clock') + 'What you have sent lately</div><div class="cp-card">' + docs().slice(0, 5).map(docRow).join('') + '</div>';
  }
  function vDocs() {
    var need = mine().filter(function (j) { return (j.wtn === 'missing' || j.wtn === 'chased') && (j.status === 'onhire' || j.status === 'done' || j.status === 'collection' || j.status === 'exchange'); }).map(function (j) { return j.id; });
    try { if (P.ECOTEAM) P.ECOTEAM.missingAll().forEach(function (m) { if (m[1] === sid) need.push(m[0]); }); } catch (e) {}
    return '<div class="cp-h"><div class="bd"><h1>Tickets and transfer notes</h1><p>Send them as one file or one at a time, scanned or photographed. Each page is read, split, matched to its order and filed to the customer\'s portal. Weights go on the order.</p></div></div>' +
      (need.length ? '<div class="sp-need">' + ic('alert') + '<span><b>Eco-Cycle is waiting for ' + need.length + ' transfer note' + (need.length > 1 ? 's' : '') + ':</b> ' + need.map(function (id) { return h(id); }).join(', ') + '</span></div>' : '') +
      '<label class="drop sp-drop" for="spDoc">' + ic('download') + '<b>Drop tickets or transfer notes here</b><span>PDF or photos, one file or many. Or email them to suppliers@eco-cyclewaste.co.uk.</span><input type="file" id="spDoc" multiple hidden></label>' +
      '<div class="sp-or"><button class="btn pri" data-act="docSend">' + ic('send') + 'Send this week\'s tickets and transfer notes</button></div>' +
      '<div class="cp-sec">' + ic('list') + 'Sent before</div><div class="cp-card">' + docs().filter(function (d) { return d.k === 'ticket' || d.k === 'wtn'; }).map(docRow).join('') + '</div>';
  }
  /* read a pack of tickets and transfer notes: split by page, matched to each order, filed to the customer */
  var reading = false;
  function docPack(name) {
    if (reading) return; reading = true;
    var need = mine().filter(function (j) { return (j.wtn === 'missing' || j.wtn === 'chased') && j.status !== 'booked' && j.status !== 'confirmed'; });
    var DC = []; try { DC = P.ECOTEAM ? P.ECOTEAM.missingAll().filter(function (m) { return m[1] === sid; }).map(function (m) { return m[0]; }) : []; } catch (e) {}
    var J = need.length || DC.length ? need.slice(0, 4) : mine().filter(function (j) { return j.status === 'done'; }).slice(0, 2), n = Math.max(J.length + DC.length, 1), file = name || 'Tickets-and-WTNs-' + dD(0).replace(' ', '-') + '.pdf';
    docs().unshift({ k: 'ticket', file: file, day: 0, at: '', st: 'Reading ' + (n * 2) + ' pages...', reading: 1 }); render();
    toast('Sent. Eco-Cycle is reading it now.', 'send');
    setTimeout(function () {
      var custs = [];
      if (DC.length) { try { var TW = P.ECOTEAM.T().wtn; TW[sid] = Object.assign(TW[sid] || {}, { st: 'filed', at: Date.now() }); } catch (e) {} }
      J.forEach(function (j) { var c = CS.cust(j.cust) || {}; if (!j.t && j.status === 'done') j.t = Math.round((CS.tonnes(j) + 0.2) * 10) / 10; j.wtn = 'received'; CS.jobLog(j, 'Transfer note' + (j.t ? ' and ticket' : '') + ' sent by ' + su.name + ' on the partner portal, read and filed'); if (custs.indexOf(c.name) < 0) custs.push(c.name); });
      var d = docs()[0]; d.reading = 0; d.at = ('0' + new Date().getHours()).slice(-2) + ':' + ('0' + new Date().getMinutes()).slice(-2);
      var ids = J.map(function (j) { return j.id; }).concat(DC), nt = J.filter(function (j) { return j.t; }).length; if (DC.length && !custs.length) custs.push('the customers');
      d.st = (n * 2) + ' pages split: ' + ids.length + ' transfer note' + (ids.length === 1 ? '' : 's') + (nt ? ' and ' + nt + ' ticket' + (nt === 1 ? '' : 's') : '') + ', matched to ' + ids.join(', ') + '. Filed to ' + custs.join(' and ') + (custs.length > 1 || custs[0] === 'the customers' ? '\'' : '\'s') + ' portal' + (custs.length > 1 || custs[0] === 'the customers' ? 's' : '') + '.';
      reading = false; commit(su.name + ' sent ' + ids.length + ' transfer notes on the partner portal, read, matched and filed to ' + custs.join(' and '));
      toast('<b>' + ids.length + ' matched and filed.</b> ' + h(custs.join(' and ').replace(/^the customers$/, 'The customers')) + ' can see ' + (ids.length > 1 ? 'them' : 'it') + ' on their portal now.', 'certificate');
    }, 2400);
  }
  function vOrders() {
    var G = groups();
    return '<div class="cp-h"><div class="bd"><h1>Your orders</h1><p>Every purchase order from Eco-Cycle. Confirm new ones with the date you have booked them for. When a job is done, press Complete, add ticket.</p></div></div>' +
      (G.confirm.length ? sec('To confirm', 'alert', G.confirm, '') : '') + sec('Today and tomorrow', 'truck', G.today, 'Nothing due today or tomorrow.') + sec('Booked for later', 'calendar', G.later, 'Nothing booked further ahead.') + sec('On hire', 'skip', G.onhire, 'Nothing on hire.') + sec('Done', 'check', G.done.slice(0, 8), 'Nothing finished yet.');
  }
  function drop(kind) {
    return '<label class="drop sp-drop" for="spFile">' + ic('download') + '<b>' + (kind === 'price' ? 'Drop your price list here' : 'Drop your invoice here') + '</b><span>PDF, Excel, CSV or a photo. Or email it to suppliers@eco-cyclewaste.co.uk, it lands in the same place.</span><input type="file" id="spFile" data-kind="' + kind + '" hidden></label>' +
      '<div class="sp-or"><button class="btn pri" data-act="send" data-kind="' + kind + '">' + ic('send') + (kind === 'price' ? 'Send this month\'s price list' : 'Send this week\'s invoice') + '</button></div>';
  }
  function vPrices() {
    var s = SI(), L = s ? s.mails.filter(function (m) { return m.from === sid && m.kind === 'price'; }) : [];
    return '<div class="cp-h"><div class="bd"><h1>Your prices</h1><p>Send a new price list whenever it changes. It is read straight into Eco-Cycle\'s prices for every postcode you cover: ' + h(su.areas.join(', ')) + '.</p></div></div>' + drop('price') +
      '<div class="cp-sec">' + ic('list') + 'Sent before</div><div class="cp-card">' + docs().filter(function (d) { return d.k === 'price'; }).map(docRow).join('') + (L.map(function (m) { var n = m.pl.rows.filter(function (r) { return r.ok; }).length; return '<div class="sp-row"><div class="sp-bd"><b>' + h(m.file) + '</b><span>' + (m.day === 0 ? 'Today' : dS(m.day)) + ' ' + h(m.at) + '</span></div><div class="sp-rt"><span class="tag ' + (m.reading ? 'amber' : m.st === 'done' || n ? 'ok' : 'brand') + '">' + (m.reading ? 'Being read' : m.st === 'done' ? n + ' new price' + (n === 1 ? '' : 's') + ' in use' : n ? n + ' in use, ' + m.pl.rows.filter(function (r) { return r.ok == null; }).length + ' with Eco-Cycle to check' : 'With Eco-Cycle to check') + '</span></div></div>'; }).join('') || '<div class="cp-none">None sent yet.</div>') + '</div>';
  }
  function vMoney() {
    var s = SI(), O = owed(), M = s ? s.mails.filter(function (m) { return m.from === sid && m.kind === 'inv' && m.st !== 'xero'; }) : [];
    return '<div class="cp-h"><div class="bd"><h1>Your invoices</h1><p>Send an invoice and it is matched to Eco-Cycle\'s purchase orders. Matching invoices go for payment by themselves.</p></div></div>' + drop('inv') +
      '<div class="sp-kpis two"><div><small>' + ic('pound') + 'Approved, to be paid</small><b>' + money(O.sum) + '</b></div><div><small>' + ic('alert') + 'Being checked or queried</small><b>' + M.length + '</b></div></div>' +
      '<div class="cp-card">' + M.map(function (m) { return '<div class="sp-row"><div class="sp-bd"><b>Invoice ' + h(m.inv.ref) + '</b><span>' + h(m.file) + '</span>' + (m.st === 'queried' ? '<span class="sp-note">' + ic('message') + 'Eco-Cycle asked about a line. Reply to their email with the ticket or a photo.</span>' : '') + '</div><div class="sp-rt"><span class="tag ' + (m.reading ? 'amber' : m.st === 'queried' ? 'bad' : 'brand') + '">' + (m.reading ? 'Being matched' : m.st === 'queried' ? 'Queried' : 'Being checked') + '</span></div></div>'; }).join('') +
      O.list.map(function (x) { return '<div class="sp-row"><div class="sp-bd"><b>Invoice ' + h(x.ref) + '</b><span>Approved ' + lc(x.day) + '</span></div><div class="sp-rt"><span class="tag ok">Approved, due to be paid ' + dD(x.due) + '</span><b class="num">' + money(x.amt, true) + '</b></div></div>'; }).join('') + '</div>' +
      '<div class="cp-sec">' + ic('clock') + 'Earlier</div><div class="cp-card">' + docs().filter(function (d) { return d.k === 'inv'; }).map(docRow).join('') + '</div>';
  }
  var last = {};
  function set(sel, html) { if (last[sel] === html) return; last[sel] = html; $(sel).innerHTML = html; }
  var NAV = [['home', 'Home', 'home'], ['orders', 'Orders', 'truck'], ['docs', 'Tickets and notes', 'certificate'], ['prices', 'Prices', 'list'], ['money', 'Invoices', 'receipt']];
  function render() {
    try {
      su = CS.sup(sid);
      var nav = NAV.map(function (n) { return '<button data-act="go" data-v="' + n[0] + '" class="' + (view === n[0] ? 'on' : '') + '">' + ic(n[2]) + n[1] + '</button>'; }).join('');
      set('#cpnav', nav); set('#ptabs', nav); $('#spWho').textContent = su.name;
      set('#cview', view === 'orders' ? vOrders() : view === 'prices' ? vPrices() : view === 'money' ? vMoney() : view === 'docs' ? vDocs() : vHome());
    } catch (e) {}
  }
  function job(id) { var v = null; try { v = ppo(); } catch (e) {} return v && v.id === id ? v : CS.job(id); }
  function kindOf(j) { return j.status === 'exchange' ? 'Exchange' : j.status === 'collection' || j.status === 'onhire' ? 'Collection' : 'Delivery'; }
  function ticketForm(j, swap) {
    var c = CS.cust(j.cust) || {}, typ = CS.tonnes(j);
    var kd = kindOf(j), del = kd === 'Delivery'; form = { id: j.id, swap: swap, kd: kd };
    $('#layer').innerHTML = '<div class="scrim" data-act="close"></div><div class="modal" role="dialog" aria-label="Add the ticket"><div class="mhd"><h2>' + ic('receipt') + 'Complete ' + h(j.id) + ', ' + kd.toLowerCase() + '</h2><button class="iconbtn" data-act="close" aria-label="Close">' + ic('x') + '</button></div><div class="mbd">' +
      '<p style="margin-top:0"><b>' + h(CS.jobDesc(j)) + '</b>, ' + h(site(j)) + '</p>' +
      '<label class="drop sp-drop sm" for="spTk">' + ic('eye') + '<b>' + (del ? 'Photo of the delivery ticket' : 'Photo of the weighbridge ticket') + '</b><span id="spTkTxt">' + (del ? 'Take a photo or pick the file. It is filed to the order.' : 'Take a photo or pick the file. The weight is read off it for you.') + '</span><input type="file" id="spTk" accept="image/*,.pdf" hidden></label>' +
      (del ? '<p class="muted" style="font-size:13px">The customer is told it has arrived and the ticket is filed to ' + h(poss(c.name || 'the customer')) + ' portal.</p></div>' : '<div class="field"><label for="spT">Net weight on the ticket, tonnes</label><input id="spT" inputmode="decimal" value="' + typ + '"></div>' +
      '<p class="muted" style="font-size:13px">The transfer note is made from this and filed to ' + h(poss(c.name || 'the customer')) + ' portal with the ticket. Eco-Cycle invoices the job straight after.</p></div>') +
      '<div class="mft"><button class="btn" data-act="close">Cancel</button><span class="sp"></span><button class="btn pri" data-act="tkGo">' + ic('check') + 'Complete, add ticket</button></div></div>';
  }
  var A = {
    go: function (el) { view = el.dataset.v; render(); window.scrollTo(0, 0); },
    close: function () { $('#layer').innerHTML = ''; form = null; },
    confirm: function (el) {
      var j = job(el.dataset.id); if (!j) return; var dv = ($('#cfD-' + j.id) || {}).value, tv = ($('#cfT-' + j.id) || {}).value || 'AM (8 to 12)', rv = String(($('#cfR-' + j.id) || {}).value || '').trim();
      if (dv) { var p = dv.split('-'), d = new Date(+p[0], +p[1] - 1, +p[2]), off = Math.round((d - CS.dayDate(0)) / 86400000); if (!isNaN(off) && off >= 0) j.day = off; }
      j.status = 'confirmed'; j.eta = CS.ampm(tv); if (rv) j.supRef = rv;
      var when = dS(j.day) + ' ' + j.eta; CS.jobLog(j, 'Confirmed by ' + su.name + ' on the partner portal: booked on ' + when + (rv ? ', their order number ' + rv : ''));
      commit(su.name + ' confirmed ' + j.id + ' for ' + when + (rv ? ', their order number ' + rv : '')); toast('Confirmed booked on ' + h(when) + '. ' + h(j.id) + ' is on the Eco-Cycle board as confirmed.', 'check');
    },
    complete: function (el) { var j = job(el.dataset.id); if (j) ticketForm(j, j.status === 'exchange'); },
    delivered: function (el) { A.complete(el); },
    collect: function (el) { A.complete(el); },
    swapped: function (el) { A.complete(el); },
    docOpen: function (el) { var d = docs()[+el.dataset.i]; if (d && !d.reading) docView(d); },
    tkGo: function () {
      var j = form && job(form.id); if (!j) return;
      if (form.kd === 'Delivery') { var c0 = CS.cust(j.cust) || {}; j.status = 'onhire'; j.day = Math.min(j.day, 0); CS.jobLog(j, 'Delivery complete, ticket added by ' + su.name + ' on the partner portal'); logDoc('ticket', 'Ticket-' + j.id + '.jpg', 'Delivery ticket filed to ' + poss(c0.name || 'the customer') + ' portal'); A.close(); commit(su.name + ' completed the delivery on ' + j.id + ', ticket added'); toast('Complete. Ticket added and the customer has been told.', 'receipt'); return; }
      var t = parseFloat(String(($('#spT') || {}).value || '').replace(',', '.'));
      if (!(t > 0 && t < 40)) { toast('Put the net weight from the ticket in tonnes, for example 2.4.', 'alert'); return; }
      var c = CS.cust(j.cust) || {}, swap = form.swap; j.t = Math.round(t * 100) / 100; j.wtn = 'received'; j.tkBy = sid;
      if (swap) { j.status = 'onhire'; j.exDay = null; CS.jobLog(j, 'Exchange complete by ' + su.name + ', ticket ' + j.t + ' t added on the partner portal'); }
      else { j.status = 'done'; j.colDay = null; j.doneAt = Date.now(); CS.jobLog(j, 'Collection complete by ' + su.name + ', ticket ' + j.t + ' t and transfer note added on the partner portal'); }
      logDoc('ticket', 'Ticket-' + j.id + '.jpg', 'Read ' + j.t + ' t, transfer note filed to ' + poss(c.name || 'the customer') + ' portal');
      A.close(); commit(su.name + (swap ? ' completed the exchange on ' : ' completed the collection on ') + j.id + ', ticket ' + j.t + ' t, transfer note filed to ' + poss(c.name || 'the customer') + ' portal');
      toast('Complete. Ticket added, ' + j.t + ' t. The transfer note is on ' + h(poss(c.name || 'the customer')) + ' portal' + (swap ? '.' : ' and Eco-Cycle invoices the job now.'), 'receipt');
    },
    send: function (el) { upload(el.dataset.kind, null); },
    docSend: function () { docPack(null); }
  };
  function upload(kind, name) {
    var S0 = P.ECOSUPIN;
    if (!S0) { toast('Sent to Eco-Cycle.', 'send'); return; }
    var m = S0.fromPartner(sid, kind, name);
    S0.receive(name, { mail: m, via: 'portal', quiet: true, done: function () { render(); } });
    render();
    logDoc(kind, name || (kind === 'price' ? su.name.replace(/\W+/g, '-') + '-prices.xlsx' : 'Invoice-' + dD(0).replace(' ', '-') + '.pdf'), kind === 'price' ? 'Read into the postcode prices' : 'Matched to the purchase orders');
    toast((kind === 'price' ? 'Price list sent.' : 'Invoice sent.') + ' Eco-Cycle reads it in a few seconds.', 'send');
  }
  document.addEventListener('click', function (e) { var el = e.target.closest && e.target.closest('[data-act]'); if (el && A[el.dataset.act]) { e.preventDefault(); A[el.dataset.act](el); } });
  document.addEventListener('change', function (e) {
    var t = e.target; if (!t || !t.files || !t.files[0]) return;
    if (t.id === 'spFile') upload(t.dataset.kind, t.files[0].name);
    if (t.id === 'spDoc') docPack(t.files[0].name);
    if (t.id === 'spTk') { var x = $('#spTkTxt'), inp = $('#spT'); if (x) x.textContent = 'Reading ' + t.files[0].name + '...'; setTimeout(function () { var j = form && job(form.id), v = j ? Math.round((CS.tonnes(j) + 0.3) * 10) / 10 : 2.4; if (inp) inp.value = v; if (x) x.innerHTML = '<b>Read ' + v + ' t</b> off ' + h(t.files[0].name) + '. Check it and send.'; }, 1200); }
  });
  ['dragover', 'drop'].forEach(function (ev) { document.addEventListener(ev, function (e) { var d = e.target.closest && e.target.closest('.sp-drop'); e.preventDefault(); if (ev === 'drop' && d && e.dataTransfer.files[0]) { var inp = d.querySelector('input'); if (inp.id === 'spFile') upload(inp.dataset.kind, e.dataTransfer.files[0].name); if (inp.id === 'spDoc') docPack(e.dataTransfer.files[0].name); } }); });
  var alive = true; window.addEventListener('pagehide', function () { alive = false; });
  try { CS.on(function () { if (alive && document.body) render(); }); } catch (e) {}
  window.ECOPARTNER = { render: render, sid: sid };
  render();
})();
