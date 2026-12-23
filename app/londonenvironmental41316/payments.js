/* LEG plug-in: card payments through LEG's own Stripe account (Stripe Checkout).
   Staff make a card payment link for an order and send it to the customer. Stripe hosts the card form,
   so no card number ever touches this system. When the customer pays, Stripe tells the leg-stripe
   edge function and the order turns Paid by itself. Links only come from the edge function, only when a person asks. */
(function () {
  'use strict';
  var EXT = window.LEG_EXT = window.LEG_EXT || {};
  ['more', 'orderExtras', 'afterOrder'].forEach(function (k) { EXT[k] = EXT[k] || []; });
  EXT.routes = EXT.routes || {};

  var NOT_SET = 'Card payments switch on once your Stripe account is connected.';
  var status = null; // cached answer from the function: { ok, set_up, mode } or { code: 'not_set_up' }

  function staff(X) { var r = X.role(); return r === 'Director' || r === 'Office' || r === 'Booking'; }
  function pence(X, o) { var t = X.orderTotals(o); return Math.round(t.total * 100); }
  function gbp(X, p) { return X.money(p / 100); }
  function when(iso) { return iso ? new Date(iso).toLocaleString('en-GB', { timeZone: 'Europe/London', day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : ''; }
  function canLink(o) { return o.status !== 'Cancelled' && (o.pay_status === 'Unpaid' || o.pay_status === 'On account'); }

  function call(X, payload) {
    return X.sb.auth.getSession().then(function (s) {
      var tok = s.data && s.data.session && s.data.session.access_token;
      if (!tok) throw new Error('You have been signed out. Sign in again.');
      return fetch(X.cfg.url + '/functions/v1/leg-stripe', { method: 'POST', headers: { 'Content-Type': 'application/json', apikey: X.cfg.key, Authorization: 'Bearer ' + tok }, body: JSON.stringify(payload) })
        .then(function (r) { return r.json().catch(function () { return { ok: false, reason: 'Card payments are not working right now.' }; }); });
    });
  }
  function getStatus(X, fresh) {
    if (status && !fresh) return Promise.resolve(status);
    return call(X, { action: 'status' }).then(function (j) { status = j; return j; }, function () { return { ok: false, offline: true }; });
  }
  function setUp(st) { return !!(st && st.ok && st.set_up); }

  /* ------------------------------------------------------------ order page */
  EXT.orderExtras.push(function (o, X) {
    if (!staff(X)) return '';
    return '<div id="paybox"></div>';
  });
  EXT.afterOrder.push(function (o, X) {
    if (!staff(X) || !X.$('#paybox')) return;
    Promise.all([
      getStatus(X),
      X.sb.from('leg_payments').select('id,status,url,amount_pence,created_at,paid_at').eq('order_id', o.id).order('created_at', { ascending: false }).limit(20)
    ]).then(function (rs) { drawBox(X, o, rs[0], rs[1].error ? [] : rs[1].data || []); });
  });

  function drawBox(X, o, st, pays) {
    var box = X.$('#paybox'); if (!box) return;
    var esc = X.esc, paid = pays.filter(function (p) { return p.status === 'paid'; })[0];
    var open = pays.filter(function (p) { return p.status === 'open'; })[0];
    var amt = pence(X, o);
    if (paid) {
      box.innerHTML = '<div class="card paycard"><h3>Card payment' + X.pill() + '</h3><div class="paydone" id="paydone">Paid by card ' + esc(when(paid.paid_at)) + ' · ' + gbp(X, paid.amount_pence) + '</div>' +
        (o.pay_status !== 'Paid' ? '<div class="mailask bad small" style="margin-top:10px">The card payment came in but the order is marked ' + esc(o.pay_status) + '. The order may have changed after the link was sent. Check it.</div>' : '') + '</div>';
      return;
    }
    if (!setUp(st)) {
      box.innerHTML = X.isDirector() && !st.offline ? '<div class="card paycard"><h3>Card payment' + X.pill() + '</h3><p class="muted" id="paynotset" style="margin:0">' + NOT_SET + ' <a href="#/cardpay">How to connect</a></p></div>' : '';
      return;
    }
    if (!canLink(o) || !(amt > 0)) { box.innerHTML = ''; return; }
    var openOk = open && open.amount_pence === amt;
    box.innerHTML = '<div class="card paycard"><h3>Card payment' + X.pill() + (st.mode === 'test' ? ' <span class="pill y" title="Stripe test mode: no real money moves">Test mode</span>' : '') + '</h3>' +
      (openOk ? linkHtml(X, open, 'open') : '<p class="small muted" style="margin-top:0">Send the customer a secure Stripe link to pay ' + gbp(X, amt) + ' by card. The order turns Paid by itself when they pay.</p>' +
        (open ? '<p class="small muted">The last link was for ' + gbp(X, open.amount_pence) + '. The price has changed, so a new link replaces it.</p>' : '') +
        '<button class="btn sm" id="paylink">Card payment link</button>') +
      '<div id="payask"></div></div>';
    if (openOk) bindLink(X, o, open.url);
    if (X.$('#paylink')) X.$('#paylink').onclick = function () { ask(X, o, amt); };
  }

  function linkHtml(X, p, st) {
    var esc = X.esc;
    return '<div class="paylinkbox"><div class="row sp"><span class="small muted">Link for ' + gbp(X, p.amount_pence) + (X.vatOn() ? ' inc VAT' : '') + '</span><span class="pill ' + (st === 'open' ? 'y' : 'g') + '" id="paystate">' + (st === 'open' ? 'Waiting for payment' : 'Paid') + '</span></div>' +
      '<input class="payurl" id="payurl" readonly value="' + esc(p.url) + '">' +
      '<div class="row" style="margin-top:8px"><button class="btn sm" id="paycopy">Copy</button><a class="btn ghost sm" id="payopen" href="' + esc(p.url) + '" target="_blank" rel="noopener noreferrer">Open</a>' +
      '<a class="btn ghost sm" id="paywa" target="_blank" rel="noopener noreferrer" href="#">WhatsApp</a></div></div>';
  }
  function bindLink(X, o, url) {
    var msg = 'Hi, here is the secure card payment link for your skip, order ' + o.order_no + ': ' + url;
    X.$('#paywa').href = 'https://wa.me/?text=' + encodeURIComponent(msg);
    X.$('#paycopy').onclick = function () {
      var done = function () { X.toast('Link copied'); };
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(url).then(done, function () { X.$('#payurl').select(); document.execCommand('copy'); done(); });
      else { X.$('#payurl').select(); document.execCommand('copy'); done(); }
    };
  }

  function ask(X, o, amt) {
    var box = X.$('#payask');
    box.innerHTML = '<div class="mailask" id="payconfirm"><div class="small muted">Card payment link for order #' + o.order_no + '</div>' +
      '<div class="mailto">The customer pays <b id="payamt">' + gbp(X, amt) + '</b>' + (X.vatOn() ? ' inc VAT' : '') + '</div>' +
      '<div class="small">Nothing is sent. You get a link to send them by WhatsApp, text or email.</div>' +
      '<div class="row" style="margin-top:10px"><button class="btn sm" id="paygo">Make the link</button><button class="btn ghost sm" id="paycancel">Cancel</button></div></div>';
    X.$('#paycancel').onclick = function () { box.innerHTML = ''; };
    X.$('#paygo').onclick = function () {
      var b = this; b.disabled = true; b.textContent = 'Making the link...';
      call(X, { action: 'link', order_id: o.id, expect_pence: amt }).then(function (j) {
        if (j.ok) {
          X.$('#paybox .paycard').innerHTML = '<h3>Card payment' + X.pill() + '</h3>' + linkHtml(X, { url: j.url, amount_pence: j.amount_pence }, 'open');
          bindLink(X, o, j.url);
          X.toast(j.reused ? 'This order already has a link: here it is' : 'Card payment link made');
          return;
        }
        if (j.code === 'paid') { X.toast(j.reason); return X.refresh().then(function () { X.render(); }); }
        if (j.code === 'not_set_up') { status = null; box.innerHTML = X.isDirector() ? '<div class="mailask bad">' + NOT_SET + '</div>' : ''; return; }
        box.innerHTML = '<div class="mailask bad" id="payerr">' + X.esc(j.reason || 'The link was not made.') + '</div>';
      }).catch(function (e) { box.innerHTML = '<div class="mailask bad" id="payerr">' + X.esc(X.plainErr(e).replace(/^That did not save: /, '')) + '</div>'; });
    };
  }

  /* ------------------------------------------------------------ Settings > Card payments (Director) */
  EXT.more.push({ href: '#/cardpay', title: 'Card payments', sub: 'Stripe card links for orders: status and how to connect', paid: true, when: function (X) { return X.isDirector(); } });
  EXT.routes.cardpay = function (r, X) {
    if (!X.isDirector()) { location.hash = '#/more'; return; }
    var esc = X.esc, hook = X.cfg.url + '/functions/v1/leg-stripe/webhook';
    X.shell('more', '<a class="back" href="#/more">&larr; Settings</a><h2>Card payments' + X.pill() + '</h2><div class="card empty">Loading...</div>');
    Promise.all([getStatus(X, true), X.sb.from('leg_payments').select('order_id,status,amount_pence,created_at,paid_at').order('created_at', { ascending: false }).limit(15)]).then(function (rs) {
      var st = rs[0], pays = rs[1].error ? [] : rs[1].data || [];
      var badge = setUp(st) ? (st.mode === 'live' ? '<span class="pill g" id="paymode">Live: real card payments</span>' : '<span class="pill y" id="paymode">Test mode: no real money moves</span>')
        : '<span class="pill r" id="paymode">Not set up</span>';
      var byId = {}; X.S.orders.forEach(function (o) { byId[o.id] = o; });
      var body = '<a class="back" href="#/more">&larr; Settings</a><h2>Card payments' + X.pill() + '</h2>' +
        '<div class="card"><div class="row sp"><h3 style="margin:0">Status</h3>' + badge + '</div>' +
        (setUp(st) ? '<p class="muted" style="margin-bottom:0">Card payment links work. Open any unpaid order and press Card payment link.</p>'
          : '<p class="muted" style="margin-bottom:0">' + NOT_SET + '</p>') + '</div>' +
        '<div class="card"><h3>How to connect</h3><ol class="paysteps">' +
        '<li>Sign in to your own Stripe account (or open one at stripe.com). The money goes straight to your bank from Stripe.</li>' +
        '<li>In Stripe, go to Developers, Webhooks, Add endpoint. Paste this address:' +
        '<div class="row" style="margin-top:6px"><input class="payurl" id="payhook" readonly value="' + esc(hook) + '"><button class="btn ghost sm" id="hookcopy">Copy</button></div>' +
        'Pick the events <b>checkout.session.completed</b> and <b>checkout.session.expired</b>.</li>' +
        '<li>Send ApexLine your Stripe secret key (starts sk_live_) and the webhook signing secret (starts whsec_) by phone, never by email. They are stored on the server only and never shown here.</li>' +
        '<li>Make a link for a small test order and pay it. It turns Paid by itself.</li></ol>' +
        '<p class="small muted">Customers pay on Stripe\'s own secure page. No card details ever come into this system.</p></div>' +
        (pays.length ? '<div class="card"><h3>Recent card links</h3><div class="scroll"><table class="tbl"><thead><tr><th>Order</th><th class="n">Amount</th><th>Made</th><th>Status</th></tr></thead><tbody>' +
          pays.map(function (p) {
            var o = byId[p.order_id];
            return '<tr><td>' + (o ? '<a href="#/order/' + o.id + '">#' + o.order_no + '</a>' : '') + '</td><td class="n">' + gbp(X, p.amount_pence) + '</td><td>' + esc(when(p.created_at)) + '</td><td>' +
              (p.status === 'paid' ? '<span class="pill g" title="' + esc(when(p.paid_at)) + '">Paid</span>' : p.status === 'open' ? '<span class="pill y">Waiting</span>' : '<span class="pill">' + esc(p.status === 'expired' ? 'Closed' : 'Refunded') + '</span>') + '</td></tr>';
          }).join('') + '</tbody></table></div></div>' : '');
      X.shell('more', body);
      X.$('#hookcopy').onclick = function () { var i = X.$('#payhook'); i.select(); (navigator.clipboard ? navigator.clipboard.writeText(hook) : Promise.reject()).catch(function () { document.execCommand('copy'); }); X.toast('Webhook address copied'); };
    });
  };
})();
