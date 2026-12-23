/* Customer emails: is the system's email working? (23 Dec, pk 57759: the email key on the server was blank, and the first
   real Send to customer was refused while Lily waited. Now the office sees it first.) Settings, for the owner and anyone
   with Users, under Devices and versions: checks when Settings opens (at most every 10 minutes) and on Check now. It asks
   the send-docs function { action: 'mailcheck' }, which only reads (the key is never shown). The same key sends Send to
   customer and the skip system's emails. */
(function () {
  var WS = window.WS; if (!WS || !WS.O || !WS.O.SCREENS || !window.NB) return;
  var O = WS.O, $ = WS.$, esc = WS.esc;
  var last = null, busy = false;   // last: { at, ok, state, text }
  function allowed() { var u = WS.me && WS.me(); return !!(u && (u.owner || (u.perms && u.perms.users))); }
  function words(d) {
    if (!d) return { ok: null, text: 'Could not check just now (no answer). Try Check now in a minute.' };
    if (d.notOn) return { ok: null, text: 'Sending from the system is not switched on yet.' };
    if (d.ok) return { ok: true, text: 'Working. Send to customer emails go from the system.' };
    var why = d.state === 'blank' ? 'the email key is not set on the server'
      : d.state === 'refused' ? 'the email service refused the key'
      : d.state === 'domain' ? 'the sending address is not ready at the email service'
      : d.state === 'unreachable' ? 'the email service did not answer' : 'it did not check out';
    return { ok: false, text: 'Not working: ' + why + '. Nothing can be emailed from the system until ApexLine fixes it. Use Send from my own email for now.' };
  }
  function check(done) {
    if (busy) return; busy = true;
    NB.sb.functions.invoke('send-docs', { body: { action: 'mailcheck' } }).then(function (r) {
      var d = r && r.data && typeof r.data === 'object' ? r.data : null, st = r && r.error && r.error.context && r.error.context.status;
      if (!d && st === 404) d = { notOn: true };
      // send-docs before the mail check (v1) answers a mail check as a send with no job: it cannot check
      if (d && !d.notOn && !('state' in d)) d = null;
      return d;
    }, function () { return null; }).then(function (d) {
      busy = false; var w = words(d); last = { at: Date.now(), ok: w.ok, state: d && d.state, text: w.text }; if (done) done();
    });
  }
  function card() {
    if (!allowed()) return '';
    var w = last || { ok: null, text: 'Checking...' };
    var col = w.ok === true ? 'var(--ok,#15803d)' : w.ok === false ? 'var(--bad,#b91c1c)' : 'var(--muted,#666)';
    return '<div class="card" id="mcCard"><div class="ch"><h2>Customer emails</h2><div class="sp"><button class="btn alt sm" id="mcCheck">Check now</button></div></div>' +
      '<div id="mcState" data-ok="' + (w.ok === true ? 'yes' : w.ok === false ? 'no' : '') + '" style="font-weight:700;color:' + col + (w.ok === false ? ';background:var(--bad-l,#fee2e2);border-radius:10px;padding:10px 12px' : '') + '">' + esc(w.text) + '</div>' +
      (last ? '<div class="muted sm" style="margin-top:6px">Checked ' + esc(WS.hhmm ? WS.hhmm(last.at) : new Date(last.at).toTimeString().slice(0, 5)) + '</div>' : '') + '</div>';
  }
  function repaint() { if (O.screen === 'settings' && $('mcCard')) (O.softRender || O.render)(); }
  var se0 = O.SCREENS.settings, sw0 = O.WIRE.settings;
  if (se0) O.SCREENS.settings = function () { return se0.apply(this, arguments) + card(); };
  O.WIRE.settings = function () {
    var r = sw0 ? sw0.apply(this, arguments) : null;
    if ($('mcCard')) {
      if (!last || Date.now() - last.at > 600000) check(repaint);
      $('mcCheck').onclick = function () { var s = $('mcState'); if (s) s.textContent = 'Checking...'; check(repaint); };
    }
    return r;
  };
  WS.mailCheckState = function () { return last; };
})();
