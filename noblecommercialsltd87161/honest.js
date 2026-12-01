/* Noble live: nothing pretends to send.
   Until the workshop's own email sending is set up (the domain pack with Resend), the system sends nothing to
   customers or suppliers by itself. Every message opens in the user's own email or WhatsApp, ready to send,
   or is kept in Activity marked "logged, not sent". Loaded on the office app only, before office3.js. */
(function () {
  if (!window.NB) return;
  var $ = WS.$, esc = WS.esc, O = WS.O, S = O.SCREENS;
  WS.SENDING_LIVE = false;
  WS.COMING_EMAIL = 'Coming: messages sent straight from your own email address. Until then each one opens in your email or WhatsApp, ready for you to send.';

  /* anything the screens log as sent is marked for what it is */
  var notify0 = WS.notify, via = '';
  WS.notify = function (to, channel, subject, body, kind) { return notify0.call(WS, to, via || 'logged, not sent', subject, body, kind); };
  WS.channels = function () { return 'your own email or WhatsApp'; };

  function waNum(p) {
    var d = String(p || '').replace(/[^\d+]/g, '');
    if (d.charAt(0) === '+') d = d.slice(1); else if (d.charAt(0) === '0') d = '44' + d.slice(1);
    return d.length >= 10 ? d : '';
  }
  function emailOk(e) { return /^[^@\s,;]+@[^@\s,;]+\.[^@\s,;]+$/.test(String(e || '').trim()); }
  WS.mailto = function (to, subject, body) {
    return 'mailto:' + String(to || '').trim() + '?subject=' + encodeURIComponent(subject || '') + '&body=' + encodeURIComponent(body || '');
  };

  /* the one way a message leaves the system for now: the user's own email or WhatsApp */
  O.sendYourself = function (o, subject, body, done, title) {
    o = o || {};
    var em = emailOk(o.email) ? String(o.email).trim() : '', wa = waNum(o.mobile || o.phone);
    var who = [o.contact, o.name].filter(Boolean).join(', ') || 'the customer';
    O.modal(title || 'Message to ' + (o.contact || o.name || 'the customer'),
      '<div class="note" style="margin-bottom:12px">' + esc(WS.COMING_EMAIL) + '</div>' +
      '<div class="muted sm" style="margin-bottom:8px">To ' + esc(who) + (em ? ' · ' + esc(em) : '') + (o.phone ? ' · ' + esc(o.phone) : '') + '</div>' +
      '<label class="f"><span class="lb">Subject</span><input class="in" id="sySub" value="' + esc(subject || '') + '"></label>' +
      '<label class="f"><span class="lb">Message</span><textarea class="in" id="syBody" rows="8">' + esc(body || '') + '</textarea></label>' +
      '<div class="inline" style="gap:8px;flex-wrap:wrap">' +
      (em ? '<a class="btn" id="syEm" href="#">Open in my email</a>' : '<span class="muted sm">No email address on file for them.</span>') +
      (wa ? '<a class="btn alt" id="syWa" href="#" target="_blank" rel="noopener">Open in WhatsApp</a>' : '') +
      '<button type="button" class="btn alt" id="syCp">Copy the message</button></div>', null, null);
    function log(how) {
      via = how;
      try { WS.notify(who, how, $('sySub').value, $('syBody').value, 'message'); } finally { via = ''; }
      WS.save();
      if (done) done(how);
    }
    var e = $('syEm');
    if (e) e.onclick = function () {
      this.href = WS.mailto(em, $('sySub').value, $('syBody').value);
      log('opened in your email');
      setTimeout(function () { O.closeModal(); WS.toast('Opened in your email. Press send there.', 'ok'); }, 60);
    };
    var w = $('syWa');
    if (w) w.onclick = function () {
      this.href = 'https://wa.me/' + wa + '?text=' + encodeURIComponent($('syBody').value);
      log('opened in WhatsApp');
      setTimeout(function () { O.closeModal(); WS.toast('Opened in WhatsApp. Press send there.', 'ok'); }, 60);
    };
    $('syCp').onclick = function () {
      var t = $('syBody').value;
      var ok = function () { log('copied to send yourself'); WS.toast('Copied. Paste it into your email or WhatsApp.', 'ok'); };
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(t).then(ok, function () { WS.toast('Could not copy. Select the message and copy it.', 'bad'); });
      else { $('syBody').select(); try { document.execCommand('copy'); ok(); } catch (x) { WS.toast('Select the message and copy it.', 'bad'); } }
    };
  };

  /* Activity says what it really is */
  var al0 = S.alerts;
  if (al0) S.alerts = function () {
    return al0.apply(this, arguments)
      .replace('Everything the system has sent out on your behalf', 'Messages you opened in your own email or WhatsApp, and anything logged but not sent')
      .replace('Nothing sent yet.', 'Nothing here yet.')
      .replace(/ by (logged, not sent|opened in your email|opened in WhatsApp|copied to send yourself)/g, ' · $1');
  };
})();
