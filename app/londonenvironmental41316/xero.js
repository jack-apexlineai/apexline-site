/* LEG plug-in: Xero invoicing. Settings > Xero invoicing (connect, send waiting invoices, check payments, log) and a Xero
   card on a done order (Send to Xero, once). Everything goes through the leg-xero edge function; the browser never sees a
   Xero token. Director and Office only. Until ApexLine sets the link up, it says "Xero is not connected yet". */
(function () {
  'use strict';
  var EXT = window.LEG_EXT = window.LEG_EXT || {};
  ['more', 'orderExtras', 'afterOrder'].forEach(function (k) { EXT[k] = EXT[k] || []; });
  EXT.routes = EXT.routes || {};
  var GONE = ['VOIDED', 'DELETED'];
  var SVC = { Delivery: 'delivery', Exchange: 'exchange', Collection: 'collection', 'Wait and load': 'wait and load' };
  var STATUS_WORD = { DRAFT: 'Draft', SUBMITTED: 'Awaiting approval', AUTHORISED: 'Awaiting payment', PAID: 'Paid', VOIDED: 'Voided', DELETED: 'Deleted' };
  var cache = { at: 0, st: null };

  function call(X, body) {
    return X.sb.auth.getSession().then(function (s) {
      var tok = s.data && s.data.session && s.data.session.access_token;
      if (!tok) throw new Error('You have been signed out. Sign in again.');
      return fetch(X.cfg.url + '/functions/v1/leg-xero', { method: 'POST', headers: { 'Content-Type': 'application/json', apikey: X.cfg.key, Authorization: 'Bearer ' + tok }, body: JSON.stringify(body) })
        .then(function (r) { return r.json().catch(function () { return { ok: false, reason: 'The Xero link did not answer.' }; }); });
    }).catch(function (e) { return { ok: false, code: 'offline', reason: /fetch|network/i.test(e.message) ? 'No connection. Nothing was sent.' : e.message }; });
  }
  function status(X, fresh) {
    if (!fresh && cache.st && Date.now() - cache.at < 60000) return Promise.resolve(cache.st);
    return call(X, { action: 'status' }).then(function (st) { cache = { at: Date.now(), st: st }; return st; });
  }
  function when(X, iso) {
    if (!iso) return '';
    return new Date(iso).toLocaleString('en-GB', { timeZone: 'Europe/London', day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });
  }
  function settings(X) { var x = X.S.settings.xero || {}; return { sales_account: String(x.sales_account || '200'), send_as: x.send_as === 'AUTHORISED' ? 'AUTHORISED' : 'DRAFT' }; }

  /* the same never-twice rule as the server (logic.ts whyNot) */
  function canSend(o) {
    if (o.xero_invoice_id && GONE.indexOf(String(o.xero_status || '')) < 0) return 'Already in Xero' + (o.xero_invoice_number ? ' ' + o.xero_invoice_number : '');
    if (o.status !== 'Done') return 'Mark the order done to send it to Xero.';
    if (o.pay_status === 'No charge') return 'No charge: nothing to invoice.';
    if (o.pay_status === 'Charged elsewhere') return 'Already charged elsewhere: nothing to send.';
    if (!(+o.price > 0)) return 'Put the price on the order to send it to Xero.';
    return '';
  }
  function lines(X, o) {
    var site = [o.site_address, o.site_postcode].filter(function (x) { return String(x || '').trim(); }).join(', ');
    var first = (o.size ? o.size + ' ' : '') + 'skip ' + (SVC[o.service] || String(o.service || '').toLowerCase());
    var l = [[[first, site, X.uk(o.job_date)].filter(Boolean).join(', '), +o.price || 0]];
    if (o.permit && +o.permit_cost > 0) l.push(['Skip permit' + (o.permit_ref ? ' ref ' + o.permit_ref : '') + ', ' + site, +o.permit_cost]);
    return l;
  }

  /* ------------------------------------------------------------ Settings list */
  EXT.more.push({ href: '#/xerolink', title: 'Xero invoicing', sub: 'Connect Xero, send invoices, read payments back', paid: true, when: function (X) { return X.isMoney(); } });

  /* ------------------------------------------------------------ Settings, Xero invoicing */
  EXT.routes.xerolink = function (r, X) {
    if (!X.isMoney()) { location.hash = '#/more'; return; }
    var esc = X.esc, back = /[?&]xero=([a-z_]+)/.exec(location.search);
    if (back) {
      var msg = { connected: ['Xero connected', false], cancelled: ['Xero was not connected (cancelled in Xero).', true], expired: ['That Xero sign in timed out. Press Connect again.', true],
        failed: ['Xero did not connect. Press Connect again.', true], no_org: ['No Xero organisation was picked. Press Connect again and pick London Environmental Group.', true],
        not_set_up: ['Xero is not connected yet.', true], choose: ['Xero gave more than one organisation. Pick London Environmental Group below.', false] }[back[1]] || ['Back from Xero', false];
      try { history.replaceState(null, '', location.pathname + location.hash); } catch (e) { }
      setTimeout(function () { X.toast(msg[0], msg[1]); }, 50);
    }
    X.shell('more', '<a class="back" href="#/more">&larr; Settings</a><h2>Xero invoicing' + X.pill() + '</h2><div class="card empty">Loading...</div>');
    status(X, true).then(function (st) {
      if (location.hash.indexOf('#/xerolink') !== 0) return;
      var s = settings(X), vat = X.vatRate();
      var head = '<a class="back" href="#/more">&larr; Settings</a><h2>Xero invoicing' + X.pill() + '</h2>';
      var stat;
      if (!st || st.code === 'not_set_up' || st.code === 'offline' || (!st.ok && st.code !== 'not_allowed')) {
        stat = '<div class="card" id="xstat"><div class="row sp"><b>Not set up</b><span class="pill">Off</span></div><p class="muted" style="margin-bottom:0">' +
          (st && st.code === 'offline' ? esc(st.reason) : 'Xero is not connected yet. ApexLine sets up the link, then you press Connect here.') + '</p></div>';
      } else if (!st.ok) {
        location.hash = '#/more'; return;
      } else if (!st.connected && st.status === 'choose') {
        // one Xero sign-in brought back more than one organisation: nothing goes anywhere until the right one is picked
        stat = '<div class="card" id="xstat" style="border-color:var(--yellow)"><div class="row sp"><b>Pick your organisation</b><span class="pill y">One more step</span></div>' +
          '<p>Xero gave more than one organisation. Pick <b>London Environmental Group</b>. Invoices only ever go to the one you pick.</p>' +
          '<div class="list" id="xchoices">' + (st.choices || []).map(function (c, i) {
            return '<label class="item xchoice" style="cursor:pointer"><input type="radio" name="xorg" value="' + esc(c.tenant_id) + '"' + (/london environmental/i.test(c.name || '') ? ' checked' : '') + ' style="width:22px;height:22px"><span class="h">' + esc(c.name) + '</span></label>';
          }).join('') + '</div>' +
          '<div class="acts"><button class="btn" id="xchoose">Use this organisation</button></div></div>';
      } else if (!st.connected) {
        stat = '<div class="card" id="xstat"><div class="row sp"><b>' + (st.status === 'needs_reconnect' ? 'Xero needs connecting again' : 'Not connected') + '</b><span class="pill r">Not connected</span></div>' +
          '<p class="muted">Connect signs in to Xero in this window. Pick London Environmental Group when Xero asks, then press Allow access.</p>' +
          (st.last_error ? '<p class="small" style="color:var(--red)">' + esc(st.last_error) + '</p>' : '') +
          '<div class="acts"><button class="btn" id="xconnect">Connect to Xero</button></div></div>';
      } else {
        stat = '<div class="card" id="xstat"><div class="row sp"><b id="xorg" style="font-size:19px">Connected to ' + esc(st.tenant_name || 'Xero') + '</b><span class="pill g">Connected</span></div>' +
          '<p class="muted small">Since ' + esc(when(X, st.connected_at)) + (st.connected_by ? ' by ' + esc(st.connected_by) : '') + '.' +
          (st.last_push ? ' Last send ' + esc(when(X, st.last_push)) + '.' : '') + (st.last_sync ? ' Payments last checked ' + esc(when(X, st.last_sync)) + '.' : '') + '</p>' +
          (st.last_error ? '<p class="small" style="color:var(--red)" id="xlasterr">' + esc(st.last_error) + '</p>' : '') +
          '<div class="stats" style="margin:10px 0"><div class="stat"><div class="v" id="xwaiting">' + (+st.waiting || 0) + '</div><div class="l">Done orders waiting to go to Xero</div></div>' +
          '<div class="stat"><div class="v" style="color:' + (+st.errors ? 'var(--red)' : 'inherit') + '">' + (+st.errors || 0) + '</div><div class="l">Did not go (see the order)</div></div></div>' +
          '<div class="acts"><button class="btn" id="xpush">Send waiting invoices</button><button class="btn ghost" id="xsync">Check payments now</button><button class="btn ghost" id="xdisc">Disconnect</button></div>' +
          '<p class="muted small" style="margin-bottom:0">Waiting means done, charged orders dated since Xero was connected. Older orders go one at a time from the order page.</p></div>';
      }
      var form = '<form id="xsf" class="card f two" novalidate><h3 class="full" style="margin:0">How invoices go to Xero</h3>' +
        '<div><label for="xacc">Sales account code</label><input id="xacc" inputmode="numeric" value="' + esc(s.sales_account) + '" placeholder="200"></div>' +
        '<div><label>Send invoices as</label>' + X.seg('xsendas', [['DRAFT', 'Draft (check in Xero first)'], ['AUTHORISED', 'Approved']], s.send_as) + '</div>' +
        '<div class="full small muted">Tax: ' + (vat === 0 ? '<b>No VAT</b> (tax type NONE), from Business details.' : '<b>' + vat + '% VAT</b> (tax type OUTPUT2), from Business details.') +
        ' Xero numbers each invoice. The reference is the order number and the customer PO.</div>' +
        '<div class="full formerr" id="xserr" hidden></div><div class="full acts"><button class="btn" type="submit" id="xssave">Save</button></div></form>';
      var rec = (st && st.recent) || [];
      var log = '<div class="card"><h3>Log</h3>' + (rec.length ? '<div class="list" id="xlog">' + rec.map(function (x) {
        return '<div class="item"><div class="main2"><div class="h small">' + esc(x.detail || x.kind) + '</div><div class="sub">' + esc(when(X, x.at)) +
          (x.order_id && x.order_no ? ' · <a href="#/order/' + esc(x.order_id) + '">#' + esc(x.order_no) + '</a>' : '') + '</div></div>' +
          '<div class="r">' + (x.ok ? '<span class="pill g">OK</span>' : '<span class="pill r">Problem</span>') + '</div></div>';
      }).join('') + '</div>' : '<p class="muted small" id="xlogempty">Nothing yet.</p>') + '</div>';
      X.shell('more', head + stat + form + log);
      var f = X.$('#xsf');
      X.bindSegs(f);
      f.oninput = function () { f.setAttribute('data-dirty', '1'); };
      f.onsubmit = function (ev) {
        ev.preventDefault();
        var acc = X.$('#xacc').value.trim(), err = X.$('#xserr');
        if (!/^[A-Za-z0-9.\-]{1,10}$/.test(acc)) { err.textContent = 'Put in the sales account code from Xero, like 200.'; err.hidden = false; X.$('#xacc').classList.add('bad'); return; }
        err.hidden = true;
        var nv = { sales_account: acc, send_as: X.segVal(f, 'xsendas') || 'DRAFT' };
        if (nv.send_as === 'AUTHORISED' && s.send_as !== 'AUTHORISED' && !confirm('Send invoices to Xero already approved? They will be ready to send to the customer with no check in Xero first.')) return;
        var b = X.$('#xssave'); b.disabled = true;
        X.sb.from('leg_settings').upsert({ key: 'xero', value: nv }).then(function (res) {
          if (res.error) { b.disabled = false; err.textContent = X.plainErr(res.error); err.hidden = false; return; }
          f.removeAttribute('data-dirty');
          X.refresh().then(function () {
            var bk = settings(X), good = bk.sales_account === nv.sales_account && bk.send_as === nv.send_as;
            X.toast(good ? 'Xero settings saved' : 'Check it, the stored settings look different', !good);
            EXT.routes.xerolink(r, X);
          });
        });
      };
      function act(btn, body, done) {
        btn.disabled = true; var t = btn.textContent; btn.textContent = 'Working...';
        call(X, body).then(function (res) {
          btn.disabled = false; btn.textContent = t;
          if (!res.ok) return X.toast(res.reason || 'That did not work. Try again.', true);
          X.toast(done(res));
          X.refresh().then(function () { EXT.routes.xerolink(r, X); });
        });
      }
      if (X.$('#xconnect')) X.$('#xconnect').onclick = function () {
        var b = this; b.disabled = true;
        call(X, { action: 'connect' }).then(function (res) {
          b.disabled = false;
          if (!res.ok || !/^https?:\/\//.test(res.url || '')) return X.toast(res.reason || 'Could not start the Xero sign in.', true);
          location.href = res.url;
        });
      };
      if (X.$('#xchoose')) X.$('#xchoose').onclick = function () {
        var pick = X.$('input[name="xorg"]:checked');
        if (!pick) return X.toast('Pick London Environmental Group first.', true);
        var name = pick.parentNode.textContent.trim();
        if (!confirm('Send invoices to ' + name + ' in Xero?')) return;
        act(this, { action: 'choose', tenant_id: pick.value }, function (res) { return 'Connected to ' + (res.tenant_name || name); });
      };
      if (X.$('#xpush')) X.$('#xpush').onclick = function () {
        if (!confirm('Send ' + (+st.waiting || 0) + ' waiting invoice' + (+st.waiting === 1 ? '' : 's') + ' to ' + (st.tenant_name || 'Xero') + ' in Xero as ' + (s.send_as === 'AUTHORISED' ? 'approved' : 'drafts') + '?')) return;
        act(this, { action: 'push' }, function (res) { return 'Sent ' + res.sent + ' to Xero' + (res.failed ? ', ' + res.failed + ' did not go (see the log)' : ''); });
      };
      if (X.$('#xsync')) X.$('#xsync').onclick = function () {
        act(this, { action: 'sync' }, function (res) { return 'Checked ' + res.checked + ' in Xero' + (res.paid ? ', ' + res.paid + ' now paid' : '') + (res.gone ? ', ' + res.gone + ' voided or deleted' : ''); });
      };
      if (X.$('#xdisc')) X.$('#xdisc').onclick = function () {
        if (!confirm('Disconnect Xero? Nothing in Xero is changed or deleted. Invoices stop going across until you connect again.')) return;
        act(this, { action: 'disconnect' }, function () { return 'Xero disconnected'; });
      };
    });
  };

  /* ------------------------------------------------------------ order page */
  EXT.orderExtras.push(function (o, X) {
    if (!X.isMoney()) return '';
    return '<div class="card" id="xerocard"><div class="row sp"><h3 style="margin:0">Xero' + X.pill() + '</h3><span id="xeropill"></span></div><div id="xerobody" class="small muted" style="margin-top:8px">Checking Xero...</div></div>';
  });
  EXT.afterOrder.push(function (o, X) {
    if (!X.isMoney() || !X.$('#xerobody')) return;
    var esc = X.esc, body = X.$('#xerobody'), pillEl = X.$('#xeropill');
    var inX = o.xero_invoice_id && GONE.indexOf(String(o.xero_status || '')) < 0;
    if (o.xero_invoice_id) pillEl.innerHTML = '<span class="pill ' + (o.xero_status === 'PAID' ? 'g' : GONE.indexOf(o.xero_status) >= 0 ? 'r' : 'y') + '" id="xerostatus">' + esc(STATUS_WORD[o.xero_status] || o.xero_status || 'In Xero') + '</span>';
    var info = o.xero_invoice_id ? '<div><b id="xerono">' + esc(o.xero_invoice_number || 'In Xero') + '</b>' + (o.xero_total != null ? ' · ' + X.money(o.xero_total) : '') +
      ' · sent ' + esc(when(X, o.xero_pushed_at)) + '</div>' : '';
    if (inX) {
      body.innerHTML = info + '<button class="btn ghost sm" id="xerosend" disabled style="margin-top:10px">Already in Xero ' + esc(o.xero_invoice_number || '') + '</button>';
      return;
    }
    var why = canSend(o);
    var gone = o.xero_invoice_id ? '<div style="color:var(--red)">' + esc(o.xero_invoice_number || 'The invoice') + ' was ' + esc(String(o.xero_status).toLowerCase()) + ' in Xero. You can send it again.</div>' : '';
    var err = o.xero_error ? '<div class="formerr" id="xeroerr" style="margin-top:8px">Did not go to Xero: ' + esc(o.xero_error) + '</div>' : '';
    if (why) { body.innerHTML = info + gone + '<div id="xerowhy">' + esc(why) + '</div>' + err; return; }
    status(X).then(function (st) {
      if (!X.$('#xerobody')) return;
      if (!st || !st.ok || !st.connected) { body.innerHTML = info + gone + '<div id="xeronot">Xero is not connected yet.' + (st && st.ok ? ' <a href="#/xerolink">Connect in Settings</a>' : '') + '</div>' + err; return; }
      body.innerHTML = info + gone + err + '<div id="xeroorg" style="margin-top:6px">Goes to <b>' + esc(st.tenant_name || 'Xero') + '</b> in Xero</div>' +
        '<button class="btn sm" id="xerosend" style="margin-top:10px">' + (gone ? 'Send to Xero again' : 'Send to Xero') + '</button>';
      X.$('#xerosend').onclick = function () {
        var c = X.custById(o.customer_id) || {}, l = lines(X, o), t = X.orderTotals(o), s = settings(X);
        var ask = 'Send to ' + (st.tenant_name || 'Xero') + ' in Xero as ' + (s.send_as === 'AUTHORISED' ? 'an approved invoice' : 'a draft') + '?\n\nXero organisation: ' + (st.tenant_name || '') + '\nCustomer: ' + (c.name || '') + '\n' +
          l.map(function (x) { return x[0] + '   ' + X.money(x[1]); }).join('\n') + '\n\nTotal ' + X.money(t.total) + (X.vatRate() === 0 ? ' (no VAT)' : ' (with VAT)') +
          '\nReference: LEG ' + o.order_no + (o.customer_po ? ' / PO ' + o.customer_po : '');
        if (!confirm(ask)) return;
        var b = this; b.disabled = true; b.textContent = 'Sending...';
        call(X, { action: 'push', ids: [o.id] }).then(function (res) {
          X.refresh().then(function () {
            var n = X.S.orders.filter(function (x) { return x.id === o.id; })[0] || {};
            if (n.xero_invoice_id && GONE.indexOf(String(n.xero_status || '')) < 0) X.toast('In Xero as ' + (n.xero_invoice_number || 'a new invoice'));
            else X.toast(res.ok ? (n.xero_error ? 'Did not go to Xero: ' + n.xero_error : 'Not sent. Try again.') : (res.reason || 'Not sent. Try again.'), true);
            X.render();
          });
        });
      };
    });
  });

  window.LEG_XERO = { canSend: canSend, lines: lines };
})();
