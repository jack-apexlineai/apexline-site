/* Noble office side of the customer portal. Switched off: nothing here runs until WS.PORTAL_LIVE is true (store.js).
   - Customers: each customer firm's portal logins. Add one (a starting PIN shown once, sent by your own email or
     WhatsApp), reset a PIN, switch a login off. Owner or Manage users only; the server checks too.
   - A booking or problem a customer sends on the portal lands as "requested": the job card says so, with Confirm and
     Decline, and the customer is told from your own email or WhatsApp.
   Loaded after honest.js and before office3.js. */
(function () {
  if (!window.NB || !(WS.PORTAL_LIVE || window.NB_PORTAL_TEST)) return;
  var $ = WS.$, esc = WS.esc, O = WS.O, S = O.SCREENS, W = O.WIRE;
  WS.PORTAL_LIVE = true;
  O.portalUrl = function () { return location.origin + location.pathname.replace(/[^/]*$/, '') + 'portal'; };
  function canUsers() { return WS.can ? WS.can('users') : false; }
  function who() { var u = WS.me && WS.me(); return u ? ((u.first || '') + ' ' + (u.last || '')).trim() || u.username : 'Office'; }
  function first(o) { return String((o && o.contact) || '').split(' ')[0] || 'there'; }
  function rpc(name, args) {
    return NB.sb.rpc(name, args || {}).then(function (r) { return r.data || { ok: false, reason: (r.error && r.error.message) || 'No answer.' }; },
      function () { return { ok: false, reason: 'No signal. Try again in a minute.' }; });
  }
  function pinMessage(o, username, pin) {
    /* the firm's own link (?f=username): their phone opens straight to the PIN, no username to type */
    return 'Hi ' + first(o) + ',\n\nYou can now see your lorries, book them in and approve extra work on our customer portal:\n' + O.portalUrl() + '?f=' + encodeURIComponent(username) +
      '\n\nUsername: ' + username + '\nStarting PIN: ' + pin + '\n\nIt asks you to choose your own PIN the first time.\n\nThanks,\n' + WS.shortName(WS.state.settings.name);
  }

  /* ---------------- Customers: portal logins ---------------- */
  var c0 = S.customers, wc0 = W.customers;
  S.customers = function () {
    var h = c0.apply(this, arguments);
    if (!O.customerId || !canUsers()) return h;
    return h + '<div class="card" id="cpCard"><div class="ch"><h2>Customer portal</h2></div>' +
      '<div class="hint" style="margin-bottom:10px">One login for this firm. It sees only this firm\'s lorries, jobs, extra work and invoices, and can book in and report problems. Portal address: <b>' + esc(O.portalUrl()) + '</b></div>' +
      '<div class="row" style="margin-bottom:10px;align-items:flex-end"><label class="f" style="max-width:240px"><span class="lb">Portal bookings can fill up to (% of each day, all customers)</span>' +
        '<input class="in" id="cpCap" type="number" inputmode="numeric" min="0" max="100" step="5" value="' + esc(String(capPct())) + '"></label>' +
        '<div class="hint" style="flex:1">Of the technicians\' hours that day, less holidays and time off, counting every job already booked. Past that, customers see the day as full. You can still book any day yourselves.</div></div>' +
      (WS.isOwner && WS.isOwner() ? '<div class="inline" style="gap:10px;margin:0 0 12px;flex-wrap:wrap"><button class="btn" id="cpView" style="font-size:16px">View the portal as them</button><span class="muted sm">Read only: exactly what their login sees. Their login and PIN are not touched. Owner only.</span></div>' : '') +
      '<div id="cpList"><div class="muted sm">Loading...</div></div>' +
      '<div id="cpNew" hidden><div class="row" style="margin-top:10px"><label class="f"><span class="lb">Who looks after it at their end (optional)</span><input class="in" id="cpName" placeholder="like Tess Ray"></label>' +
      '<label class="f"><span class="lb">Username</span><input class="in" id="cpUser" autocapitalize="none" spellcheck="false" placeholder="like acme.haulage"></label></div>' +
      '<button class="btn" id="cpAdd">Make their portal login</button></div></div>';
  };
  /* George, 11 Dec: the portal may fill half of a day; the rest is kept for the office. The server (app.portal_free) applies it */
  function capPct() { var n = +(WS.state.settings || {}).portalCapPct; return (WS.state.settings || {}).portalCapPct === undefined || (WS.state.settings || {}).portalCapPct === '' || isNaN(n) ? 50 : Math.max(0, Math.min(100, n)); }
  function paintLogins(o) {
    var box = $('cpList'); if (!box) return;
    rpc('portal_logins', { p_op: o.id }).then(function (r) {
      if (!$('cpList')) return;
      if (!r.ok) { box.innerHTML = '<div class="flagbox">' + esc(r.reason || 'Could not load the logins.') + '</div>'; return; }
      box.innerHTML = r.logins.length ? '<div class="tablewrap"><table class="tbl"><thead><tr><th>Login</th><th>State</th><th class="hide-sm">Last signed in</th><th></th></tr></thead><tbody>' +
        r.logins.map(function (l) {
          var st = !l.active ? WS.O.pill('off', '') : l.locked ? WS.O.pill('locked 15 min', 'bad') : l.must_change ? WS.O.pill('not signed in yet', 'warn') : WS.O.pill('active', 'ok');
          return '<tr><td><b>' + esc(l.username) + '</b><div class="muted sm">' + esc(l.name || '') + '</div></td><td>' + st + '</td><td class="hide-sm">' + esc(l.last_login ? WS.whenUK(l.last_login) : 'never') + '</td>' +
            '<td class="num"><button class="btn alt sm" data-cpr="' + esc(l.login_id) + '" data-cpu="' + esc(l.username) + '">New PIN</button> ' +
            '<button class="btn alt sm" data-cpo="' + esc(l.login_id) + '" data-on="' + (l.active ? '0' : '1') + '">' + (l.active ? 'Switch off' : 'Switch on') + '</button></td></tr>';
        }).join('') + '</tbody></table></div>' : '<div class="muted sm">No portal login yet.</div>';
      if ($('cpNew')) $('cpNew').hidden = r.logins.length > 0;   // one login per customer firm
      box.querySelectorAll('[data-cpr]').forEach(function (b) {
        b.onclick = function () {
          if (!confirm('Give ' + b.dataset.cpu + ' a new starting PIN? Their old PIN stops working.')) return;
          rpc('portal_login_reset', { p_login: b.dataset.cpr }).then(function (x) {
            if (!x.ok) { WS.toast(x.reason || 'That did not work.', 'bad'); return; }
            showPin(o, b.dataset.cpu, x.pin); paintLogins(o);
          });
        };
      });
      box.querySelectorAll('[data-cpo]').forEach(function (b) {
        b.onclick = function () {
          rpc('portal_login_active', { p_login: b.dataset.cpo, p_on: b.dataset.on === '1' }).then(function (x) {
            WS.toast(x.ok ? (b.dataset.on === '1' ? 'Login switched on.' : 'Login switched off. It cannot sign in now.') : (x.reason || 'That did not work.'), x.ok ? 'ok' : 'bad'); paintLogins(o);
          });
        };
      });
    });
  }
  function showPin(o, username, pin) {
    O.modal('Starting PIN for ' + username,
      '<div class="note" style="margin-bottom:12px">Shown once. Send it to them now: they choose their own PIN the first time they sign in.</div>' +
      '<div style="font-size:15px">Username <b class="mono">' + esc(username) + '</b><br>Starting PIN <b class="mono" style="font-size:22px;letter-spacing:3px">' + esc(pin) + '</b></div>',
      'Send it to them', function () { O.closeModal(); if (O.sendYourself) O.sendYourself(o, 'Your customer portal login', pinMessage(o, username, pin), null, 'Send the login to ' + (o.contact || o.name)); });
  }
  W.customers = function () {
    if (wc0) wc0.apply(this, arguments);
    var o = O.customerId && WS.operator(O.customerId);
    if (!o || !$('cpCard')) return;
    paintLogins(o);
    /* View as customer (22 Dec): owner only, read only, logged on the customer with who and when */
    if ($('cpView')) $('cpView').onclick = function () {
      var w = window.open(O.portalUrl() + '?preview=' + encodeURIComponent(o.id), '_blank');
      if (!w) { WS.toast('The browser stopped the new tab. Allow pop ups for this site, then try again.', 'bad'); return; }
      var at = WS.nowStamp();
      o.portalViews = (o.portalViews || []).concat([{ by: who(), at: at }]).slice(-50);
      if (WS.audit) WS.audit(o, who(), 'Viewed the customer portal as ' + o.name + ' (preview, read only)');
      WS.save();
      WS.toast('Opened the portal as ' + o.name + ' in a new tab. Read only.', 'ok');
    };
    $('cpCap').onchange = function () {
      var n = Math.round(+this.value);
      if (this.value === '' || isNaN(n) || n < 0 || n > 100) { WS.toast('Type a number from 0 to 100.', 'bad'); this.value = capPct(); return; }
      WS.state.settings.portalCapPct = n; WS.save(); this.value = n;
      WS.toast(n === 0 ? 'Customers cannot book any day on the portal now.' : 'The portal can now fill up to ' + n + '% of a day.', 'ok');
    };
    $('cpUser').value = String(o.name || '').toLowerCase().replace(/\b(ltd|limited|plc|llp|uk|the)\b/g, '').replace(/[^a-z0-9]+/g, '.').replace(/^\.+|\.+$/g, '').slice(0, 40);
    $('cpName').oninput = function () {
      var u = $('cpUser');
      if (u.dataset.touched) return;
      u.value = String(o.name || '').toLowerCase().replace(/\b(ltd|limited|plc|llp|uk|the)\b/g, '').replace(/[^a-z0-9]+/g, '.').replace(/^\.+|\.+$/g, '').slice(0, 40);
    };
    $('cpUser').oninput = function () { this.dataset.touched = '1'; };
    $('cpAdd').onclick = function () {
      var b = this, un = $('cpUser').value.trim().toLowerCase();
      if (!/^[a-z0-9.]{3,40}$/.test(un)) { WS.toast('Usernames are 3 to 40 letters, numbers and dots, like acme.tess', 'bad'); return; }
      b.disabled = true;
      rpc('portal_login_add', { p_op: o.id, p_name: $('cpName').value.trim(), p_username: un }).then(function (x) {
        b.disabled = false;
        if (!x.ok) { WS.toast(x.reason || 'That did not work.', 'bad'); return; }
        $('cpName').value = ''; $('cpUser').value = ''; delete $('cpUser').dataset.touched;
        showPin(o, x.username, x.pin); paintLogins(o);
      });
    };
  };

  /* ---------------- requested on the portal: confirm or decline ---------------- */
  function confirmJob(j) {
    var o = WS.operator(j.operatorId), v = WS.vehicle(j.vehicleId);
    j.requested = false;
    /* the portal still asks for "MOT prep" (its database list): confirmed, it is one MOT job card with the three steps (8 Dec) */
    if (j.type === 'MOT prep' && !j.inspection && !(j.clockOns || []).length && WS.isMotJob) {
      j.type = 'MOT'; var sdm = (WS.state.settings.standardTimes || {}).MOT; if (sdm > 0) j.estHours = +sdm;
      WS.audit(j, who(), 'Booked as one MOT job card: pre MOT checks, MOT inspection and final checks');
    }
    if (!(j.tasks || []).length) j.tasks = (WS.tasksFor ? WS.tasksFor(j.type) : (WS.JOB_TASKS[j.type] || [])).map(function (t, i) { return { id: 't' + i, text: t, done: false }; });
    WS.audit(j, who(), 'Confirmed the portal booking');
    WS.save(); O.closeModal(); O.render();
    WS.toast((v ? v.reg : j.no) + ' confirmed for ' + WS.dayLabel(j.date) + '.', 'ok');
    if (O.sendYourself && o) O.sendYourself(o, (v ? v.reg : 'Your lorry') + ' booked in for ' + WS.dayLabel(j.date),
      'Hi ' + first(o) + ',\n\nThat is confirmed: ' + (v ? v.reg : 'your lorry') + ' is booked in for its ' + (WS.JOB_FOR[j.type] || j.type) + ' on ' + WS.dayLabel(j.date) +
      (j.dropOff ? ', drop off ' + j.dropOff : '') + '.\n\nThanks,\n' + WS.shortName(WS.state.settings.name), null, 'Tell ' + (o.contact || o.name) + ' it is confirmed');
  }
  function declineJob(j) {
    var o = WS.operator(j.operatorId), v = WS.vehicle(j.vehicleId);
    if (!confirm('Decline this booking? It comes off the calendar.')) return;
    WS.state.jobs = WS.state.jobs.filter(function (x) { return x.id !== j.id; });   // off the calendar and the planner, like deleting a job
    WS.save(); O.closeModal(); O.render();
    WS.toast((v ? v.reg : j.no) + ' booking declined.', 'ok');
    if (O.sendYourself && o) O.sendYourself(o, (v ? v.reg : 'Your lorry') + ': booking for ' + WS.dayLabel(j.date),
      'Hi ' + first(o) + ',\n\nWe cannot take ' + (v ? v.reg : 'your lorry') + ' on ' + WS.dayLabel(j.date) + '. Could you pick another day on the portal, or give us a call?\n\nThanks,\n' + WS.shortName(WS.state.settings.name),
      null, 'Tell ' + (o.contact || o.name));
  }
  var jc0 = O.jobCard;
  O.jobCard = function (id) {
    var r = jc0.apply(this, arguments), j = WS.job(id), mb = document.querySelector('.modal .mb');
    if (j && j.requested && j.status !== 'cancelled' && mb) {
      mb.insertAdjacentHTML('afterbegin', '<div class="flagbox" style="margin-bottom:12px"><b>Requested on the customer portal</b> by ' + esc(j.bookedBy || 'the customer') +
        ' for ' + esc(WS.dayLabel(j.date)) + (j.dropOff ? ', drop off ' + esc(j.dropOff) : '') + '. Move the date first if it suits you better.' +
        '<div class="inline" style="margin-top:8px;gap:8px"><button class="btn sm" id="jrOk">Confirm</button><button class="btn alt sm" id="jrNo">Decline</button></div></div>');
      $('jrOk').onclick = function () { confirmJob(j); };
      $('jrNo').onclick = function () { declineJob(j); };
    }
    return r;
  };
  var na0 = O.needsAlerts;
  if (na0) O.needsAlerts = function () {
    var a = na0.apply(this, arguments), n = WS.state.jobs.filter(function (j) { return j.requested && j.status !== 'cancelled'; }).length;
    if (n) a.unshift({ t: n + ' booking' + (n > 1 ? 's' : '') + ' from the customer portal waiting for you to confirm', go: 'vcal', cls: 'warn' });
    return a;
  };
})();
