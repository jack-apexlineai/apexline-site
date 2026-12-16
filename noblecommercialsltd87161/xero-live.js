/* Noble: the real Xero link, the screens. Switched off: nothing here runs until WS.XERO_LINK is true
   (store.js), which happens only once Jack's Xero app and the four secrets are in and it has been tested
   against Xero's Demo Company. The work is done on the workshop's own server (the "xero" function):
   Settings, Connect to Xero, sign in, approve. From then on every new invoice goes to Xero by itself
   (a draft unless set to approved), and paid status comes back every hour.
   Only people with Send to Xero or See money see or use any of it. Loaded before office3.js. */
(function () {
  if (!window.NB || !(WS.XERO_LINK || window.NB_XERO_TEST)) return;
  var $ = WS.$, esc = WS.esc, O = WS.O, S = O.SCREENS, W = O.WIRE;
  WS.XERO_LINK = true;
  WS.XERO_NOTE = 'Xero is linked. Only people with See money or Send to Xero see its details.';   // the old "being set up" note is gone for good
  var X = { st: null, at: 0, busy: false };
  function can() { return WS.can ? WS.can('xero') || WS.can('money') : true; }
  function call(action, extra) {
    return NB.sb.functions.invoke('xero', { body: Object.assign({ action: action }, extra || {}) }).then(function (r) {
      return (r && r.data) || { ok: false, reason: 'No answer from the Xero link.' };
    }, function () { return { ok: false, reason: 'No signal. Try again in a minute.' }; });
  }
  function refresh(force) {
    if (!can()) return Promise.resolve(null);
    if (!force && X.st && Date.now() - X.at < 30000) return Promise.resolve(X.st);
    return call('status').then(function (s) { X.st = s; X.at = Date.now(); return s; });
  }
  WS.xeroOk = function () { return !!(X.st && X.st.connected); };
  WS.xeroSyncNow = function () { return can() ? call('sync') : Promise.resolve({ ok: false }); };   // a draft deleted in Xero shows here at once (14 Dec, Change this invoice)
  WS.xeroPush = function (list) {   // send now: the server sends, and writes the answer back on each invoice
    var ids = (list || []).map(function (i) { return i.id; }).filter(Boolean);
    call('push', ids.length ? { ids: ids } : {}).then(function (r) {
      if (r.ok && r.sent) WS.toast(r.sent + ' invoice' + (r.sent > 1 ? 's' : '') + ' sent to Xero.', 'ok');
      else if (r.ok && r.failed) WS.toast('Xero did not take ' + r.failed + '. The reason is on the invoice.', 'bad');
      else if (!r.ok) WS.toast(r.reason || 'Could not reach Xero.', 'bad');
      refresh(true).then(function () { if (O.screen === 'money' || O.screen === 'settings') O.render(); });
    });
    return 0;
  };
  function when(t) { return t ? WS.whenUK ? WS.whenUK(t) : String(t).slice(0, 16).replace('T', ' ') : ''; }

  /* back from Xero's sign in */
  (function () {
    var m = /[?&]xero=([a-z_]+)/.exec(location.search); if (!m) return;
    var msg = { connected: ['Xero is connected. New invoices now go across by themselves.', 'ok'], cancelled: ['Xero was not connected: the sign in was cancelled.', 'bad'],
      expired: ['That Xero sign in took too long. Press Connect to Xero again.', 'bad'], failed: ['Xero did not finish connecting. Press Connect to Xero again.', 'bad'],
      no_org: ['No Xero organisation was picked. Press Connect to Xero and pick Noble.', 'bad'], not_set_up: ['The Xero link is still being set up with ApexLine.', 'bad'] }[m[1]];
    try { history.replaceState(null, '', location.pathname + location.hash); } catch (e) { }
    if (msg) setTimeout(function () { WS.toast(msg[0], msg[1]); }, 1200);
  })();

  /* ---------- Settings: the Xero card ---------- */
  var NOTE = '<div class="conn" style="margin-bottom:14px"><span class="bl"></span>' + esc(WS.XERO_NOTE) + '</div>';
  /* office3.js defines Settings and Invoices after this file, so the wrappers go on as the app boots */
  var boot0 = O.boot;
  O.boot = function () { install(); return boot0.apply(this, arguments); };
  function install() {
  var s0 = S.settings, w0 = W.settings;
  S.settings = function () {
    var h = s0.apply(this, arguments);
    return can() ? h.replace(NOTE, '<div id="xLive" style="margin-bottom:14px"><div class="conn"><span class="bl"></span>Checking the Xero link...</div></div>') : h;
  };
  function optsHtml() {
    var x = WS.state.settings.xero || {};
    var sel = function (id, cur, list) { return '<select class="in" id="' + id + '">' + list.map(function (o) { return '<option value="' + o[0] + '"' + (o[0] === cur ? ' selected' : '') + '>' + esc(o[1]) + '</option>'; }).join('') + '</select>'; };
    return '<div class="row">' +
      '<label class="f"><span class="lb">New invoices arrive in Xero as</span>' + sel('xoAs', x.sendAs === 'AUTHORISED' ? 'AUTHORISED' : 'DRAFT', [['DRAFT', 'Drafts (you approve them in Xero)'], ['AUTHORISED', 'Approved, ready to send']]) + '</label>' +
      '<label class="f"><span class="lb">Invoice numbers</span>' + sel('xoNo', x.numbering === 'xero' ? 'xero' : 'ours', [['ours', 'Ours (' + esc((WS.state.settings.invoicePrefix || 'INV-') + '...') + ')'], ['xero', 'Xero numbers them']]) + '</label></div>' +
      '<div class="row">' +
      '<label class="f"><span class="lb">A customer not in Xero yet</span>' + sel('xoCt', x.contacts === 'match' ? 'match' : 'create', [['create', 'Add them to Xero'], ['match', 'Hold the invoice until they are added']]) + '</label>' +
      '<label class="f"><span class="lb">Registration on each line</span>' + sel('xoTr', x.tracking ? 'on' : 'off', [['off', 'No'], ['on', 'Yes, as a tracking category']]) + '</label>' +
      '<label class="f"><span class="lb">Tracking category name</span><input class="in" id="xoTn" value="' + esc(x.trackingName || 'Vehicle') + '"></label></div>' +
      '<div class="inline"><button class="btn alt" id="xoSave">Save the Xero choices</button></div>';
  }
  function cardHtml(s) {
    if (!s || !s.ok) return '<div class="conn"><span class="bl"></span>' + esc((s && s.reason) || 'Could not check the Xero link just now.') + '</div>';
    var top = s.connected
      ? '<div class="conn on"><span class="bl"></span><b>Connected to ' + esc(s.tenant_name || 'Xero') + '</b>&nbsp;by ' + esc(s.connected_by || '') + ', ' + esc(when(s.connected_at)) + '</div>'
      : s.status === 'needs_reconnect'
        ? '<div class="flagbox"><b>Xero needs connecting again.</b> ' + esc(s.last_error || '') + '</div>'
        : '<div class="conn"><span class="bl"></span><b>Not connected.</b>&nbsp;Press Connect to Xero, sign in to Xero and pick your organisation. That is all.</div>';
    var line = s.connected ? '<div class="muted sm" style="margin:8px 0">' + (s.waiting ? s.waiting + ' invoice' + (s.waiting > 1 ? 's' : '') + ' waiting to go across' : 'Every invoice is across') +
      (s.errors ? ', <b style="color:var(--bad)">' + s.errors + ' with a problem</b> (see Invoices)' : '') + '. Sent ' + esc(s.last_push ? when(s.last_push) : 'not yet') + ', paid status checked ' + esc(s.last_sync ? when(s.last_sync) : 'not yet') + '.</div>' : '';
    var btns = '<div class="inline" style="gap:8px;flex-wrap:wrap;margin:10px 0">' +
      (s.connected ? '<button class="btn" id="xlPush">Send waiting invoices now</button><button class="btn alt" id="xlSync">Check paid now</button><button class="btn alt" id="xlOff">Disconnect</button>'
        : '<button class="btn" id="xlOn">Connect to Xero</button>') + '</div>';
    var recent = (s.recent || []).length ? '<details style="margin-top:6px"><summary class="muted sm">Recent Xero activity</summary><ul class="clist" style="margin-top:6px">' +
      s.recent.map(function (r) { return '<li><span class="muted sm">' + esc(when(r.at)) + '</span> ' + (r.ok ? '' : '<b style="color:var(--bad)">Problem:</b> ') + esc(r.detail || r.kind) + '</li>'; }).join('') + '</ul></details>' : '';
    return top + line + btns + (O.xeroBillsBlock ? O.xeroBillsBlock(s) : '') + (s.connected || s.status === 'needs_reconnect' ? optsHtml() : '') + recent;
  }
  function wireCard() {
    var box = $('xLive'); if (!box) return;
    var paint = function (s) { if (!$('xLive')) return; box.innerHTML = cardHtml(s); wireCard2(); };
    refresh(true).then(paint);
    function wireCard2() {
      var on = $('xlOn'), off = $('xlOff'), push = $('xlPush'), sync = $('xlSync'), sv = $('xoSave');
      if (O.wireXeroBillsBlock) O.wireXeroBillsBlock();   // supplier bills from Xero: the switch (xero-bills.js)
      if (on) on.onclick = function () {
        on.disabled = true; on.textContent = 'Opening Xero...';
        call('connect').then(function (r) {
          if (r.ok && r.url && /^https:\/\/login\.xero\.com\//.test(r.url)) location.href = r.url;
          else { on.disabled = false; on.textContent = 'Connect to Xero'; WS.toast(r.reason || 'Could not start the Xero sign in.', 'bad'); }
        });
      };
      if (off) off.onclick = function () {
        if (!confirm('Disconnect Xero? New invoices stop going across until someone connects it again. Nothing already in Xero changes.')) return;
        call('disconnect').then(function (r) { WS.toast(r.ok ? 'Xero disconnected.' : (r.reason || 'Could not disconnect.'), r.ok ? 'ok' : 'bad'); refresh(true).then(paint); });
      };
      if (push) push.onclick = function () { push.disabled = true; WS.xeroPush([]); setTimeout(function () { refresh(true).then(paint); }, 2500); };
      if (sync) sync.onclick = function () {
        sync.disabled = true;
        call('sync').then(function (r) { WS.toast(r.ok ? (r.paid ? r.paid + ' marked paid from Xero.' : 'Checked: nothing new paid.') : (r.reason || 'Could not reach Xero.'), r.ok ? 'ok' : 'bad'); refresh(true).then(paint); });
      };
      if (sv) sv.onclick = function () {
        var x = WS.state.settings.xero = WS.state.settings.xero || {};
        x.sendAs = $('xoAs').value; x.numbering = $('xoNo').value; x.contacts = $('xoCt').value; x.tracking = $('xoTr').value === 'on';
        x.trackingName = ($('xoTn').value || 'Vehicle').trim().slice(0, 100);
        WS.save(); WS.toast('Xero choices saved. They apply to the next invoices that go across.', 'ok');
      };
    }
  }
  W.settings = function () { if (w0) w0.apply(this, arguments); wireCard(); };
  /* Home: a nudge only when the link needs someone (not connected, or Xero wants it connected again) */
  var na0 = O.needsAlerts;
  if (na0) O.needsAlerts = function () {
    var a = na0.apply(this, arguments);
    if (can() && X.st && X.st.ok && !X.st.connected) a.push({ t: X.st.status === 'needs_reconnect' ? 'Xero needs connecting again: Settings, Accounts: Xero' : 'Xero is not connected: Settings, Accounts: Xero', go: 'settings', cls: 'warn' });
    return a;
  };
  if (can()) refresh(false);
  installMoney();
  }

  /* ---------- Invoices: the real state, and send now ---------- */
  function installMoney() {
  var i0 = S.invoices, wi0 = W.invoices;
  if (i0) S.invoices = function () {
    var h = i0.apply(this, arguments), s = X.st;
    if (!can()) return h;
    var conn = s && s.connected
      ? '<div class="conn on" style="margin-bottom:16px"><span class="bl"></span>Xero is connected' + (s.tenant_name ? ' to ' + esc(s.tenant_name) : '') + '. New invoices go across by themselves.' +
        (s.waiting ? ' <button class="btn sm" id="ixPush" style="margin-left:auto">Send ' + s.waiting + ' now</button>' : '') + '</div>'
      : s && s.status === 'needs_reconnect' ? '<div class="flagbox" style="margin-bottom:16px"><b>Xero needs connecting again</b> in Settings. Until then use Export CSV for Xero.</div>'
        : '<div class="conn" style="margin-bottom:16px"><span class="bl"></span>Xero is not connected. Connect it in Settings, or use Export CSV for Xero.</div>';
    return h.replace(NOTE.replace('margin-bottom:14px', 'margin-bottom:16px'), conn);
  };
  if (wi0) W.invoices = function () {
    wi0.apply(this, arguments);
    var b = $('ixPush'); if (b) b.onclick = function () { b.disabled = true; WS.xeroPush([]); };
    var stale = !X.st || Date.now() - X.at > 30000;
    if (stale) refresh(true).then(function () { if (O.screen === 'money' && O.getMoneyView && O.getMoneyView() === 'invoices') O.render(); });
  };

  /* the invoice itself: what Xero said, and send again */
  var v0 = O.invoiceView;
  if (v0) O.invoiceView = function (id) {
    var r = v0.apply(this, arguments), i = WS.invoice(id), mb = document.querySelector('.modal .mb');
    if (!i || !mb || !can()) return r;
    var bit = i.xeroId ? '<div class="conn on" style="margin-bottom:12px"><span class="bl"></span>In Xero as ' + esc(i.xeroNo || i.no) + ' (' + esc(String(i.xeroStatus || '').toLowerCase()) + ')' + (i.paidBy === 'Xero' ? ', paid on ' + esc(WS.dateUK(i.paid)) : '') +
        (WS.xeroResendOk(i) ? ' <button class="btn sm" id="ivXeroResend">Send to Xero again</button>' : '') + '</div>' +
        (i.xeroWarn ? '<div class="flagbox" id="ivXeroWarn" style="margin-bottom:12px"><b>Check this one in Xero:</b> ' + esc(i.xeroWarn) + '</div>' : '')   // v10 reads Xero's total back (10 Dec)
      : i.xeroError ? '<div class="flagbox" style="margin-bottom:12px"><b>Xero did not take it:</b> ' + esc(i.xeroError) + ' <button class="btn sm" id="ivXeroAgain">Send again</button></div>'
        : X.st && X.st.connected ? '<div class="conn" style="margin-bottom:12px"><span class="bl"></span>Waiting to go to Xero (within ten minutes). <button class="btn sm" id="ivXeroAgain">Send now</button></div>' : '';
    if (bit) mb.insertAdjacentHTML('afterbegin', bit);
    var a = $('ivXeroAgain'); if (a) a.onclick = function () { a.disabled = true; WS.xeroPush([i]); };
    var rs = $('ivXeroResend'); if (rs) rs.onclick = function () {
      rs.disabled = true;
      WS.xeroResend(i).then(function (ok) { if (ok) O.invoiceView(i.id); else rs.disabled = false; });
    };
    return r;
  };

  /* Send to Xero again (10 Dec, Lily, INV-15622): the copy in Xero was deleted or voided, so it goes across again as
     hours x the hourly rate, with VAT worked per line as Xero works it. The net never changes: if the lines do not add up
     to the net on the invoice it is refused. It asks first, with the old and new total; Cancel changes nothing.
     Never twice: the button is off while it works, the database's own copy is read first (another device that already sent
     it again, or a copy in Xero that is no longer deleted, stops it with nothing changed), and xeroCheck makes the server
     look the number up in Xero before it sends, so a copy already there is linked, never sent a second time. */
  var resending = {};
  var goneSt = function (s) { return /^(DELETED|VOIDED)$/.test(String(s || '')); };
  WS.xeroResendOk = function (i) {
    return !!(i && i.xeroId && goneSt(i.xeroStatus) && !i.paid && ((WS.state.settings.xero || {}).numbering !== 'xero') && can());
  };
  WS.xeroResend = function (i) {
    var no = Promise.resolve(false);
    if (!i || resending[i.id]) return no;
    if (!WS.xeroResendOk(i)) { WS.toast('Only an invoice whose copy in Xero was deleted or voided can be sent to Xero again.', 'bad'); return no; }
    var full = i.labourDesc ? i : Object.assign({}, i, { labourDesc: WS.labourDesc(WS.job(i.jobId), true) });
    var t = WS.invTotals(WS.invLines(full), +WS.state.settings.vat || 0);
    var pence = function (n) { return Math.round((+n || 0) * 100); };
    if (pence(t.net) !== pence(i.net)) {
      WS.toast('Not sent: the lines on ' + i.no + ' add up to ' + WS.money(t.net) + ' net but the invoice says ' + WS.money(i.net) + '. Nothing was changed.', 'bad');
      return no;
    }
    var same = pence(t.total) === pence(i.total);
    if (!confirm('This sends ' + i.no + ' to Xero again as hours x rate. ' + (same ? 'The total stays ' + WS.money(i.total) + '.'
      : 'Total changes from ' + WS.money(i.total) + ' to ' + WS.money(t.total) + ' (VAT worked per line, as Xero does).'))) return no;
    resending[i.id] = 1;
    var oldId = i.xeroId, oldNo = i.xeroNo || i.no, oldSt = String(i.xeroStatus || '').toLowerCase();
    var done = function (v) { delete resending[i.id]; return v; };
    return Promise.resolve(NB.sb.from('records').select('coll,id,data').eq('coll', 'invoices').eq('id', i.id)).then(function (r) {
      if (r.error) throw r.error;
      var row = (r.data || []).filter(function (x) { return x.coll === 'invoices' && String(x.id) === String(i.id); })[0], d = (row && row.data) || {};
      return { ok: d.xeroId === oldId && goneSt(d.xeroStatus) };
    }).then(function (s) {
      if (!s.ok) {
        WS.toast(i.no + ' has already been sent to Xero again, or its copy in Xero has changed. Nothing was sent. Refresh to see it.', 'bad');
        return done(false);
      }
      WS.audit(i, WS.stockWho ? WS.stockWho() : 'Office', 'Sent to Xero again (the copy in Xero, ' + oldNo + ' id ' + oldId + ', was ' + oldSt + '). VAT ' +
        WS.money(i.vat) + ' to ' + WS.money(t.vat) + ', total ' + WS.money(i.total) + ' to ' + WS.money(t.total) + ' (hours x rate, VAT per line). Net ' + WS.money(i.net) + ' unchanged.');
      i.vat = t.vat; i.total = t.total;
      ['xeroId', 'xeroNo', 'xeroStatus', 'xeroWarn', 'xeroError', 'xeroErrorAt', 'xeroHold', 'xeroExported'].forEach(function (k) { if (i[k] !== undefined) i[k] = ''; });
      ['xeroTotal', 'xeroDue'].forEach(function (k) { if (i[k] !== undefined) i[k] = null; });
      i.xeroCheck = true;   // the server looks the number up in Xero first
      try { WS.save(); } catch (e) { if (!(e && e.__nbQueued)) { WS.toast('That did not save. Nothing was sent. Try again.', 'bad'); return done(false); } }
      // pushed only once the change has reached the database (a send already on its way is waited for, up to 8 seconds)
      var landed = function (n) {
        return Promise.resolve(NB.flush ? NB.flush() : null).then(function () {
          var w = (NB.outbox || []).some(function (o) { return o.coll === 'invoices' && String(o.id) === String(i.id); });
          return !w || n <= 0 ? !w : new Promise(function (res) { setTimeout(res, 500); }).then(function () { return landed(n - 1); });
        });
      };
      return landed(16).then(function (ok) {
        if (!ok) WS.toast('Saved on this device. It goes to Xero once it reaches the office: press Send now on ' + i.no + ' when there is signal.', 'bad');
        else WS.xeroPush([i]);
        return done(true);
      });
    }, function () { WS.toast('No signal: nothing was changed or sent. Try again in a minute.', 'bad'); return done(false); })
      .catch(function (e) { console.error('send to Xero again', e); return done(false); });
  };

  /* a new invoice goes straight across (the server's ten minute timer catches anything missed) */
  var c0 = O.createInvoice;
  if (c0) O.createInvoice = function (j) {
    var before = j.invoiceId, r = c0.apply(this, arguments);
    if (!before && j.invoiceId && X.st && X.st.connected) setTimeout(function () { call('push', { ids: [j.invoiceId] }).then(function () { refresh(true); }); }, 5000);
    return r;
  };
  }

  refresh(false);
})();
