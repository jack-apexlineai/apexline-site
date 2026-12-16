/* Pay is the owner's alone. Nobody else's device gets any pay data (the database refuses it and live.js clears
   any old copy). Even for the owner, rates, wages and pay show blurred until the owner clicks one, or Show pay, and types
   their own PIN (checked by the database, 5 wrong goes locks it for 15 minutes like signing in). It blurs again after
   2 minutes without touching it, on leaving the screen, or when the app goes into the background.
   WS.payV(html) wraps one figure; class "payv" blurs any element; a "payzone" blurs every figure inside it.
   Loaded early; the screen change hook goes in as the app starts. */
(function () {
  var $ = WS.$, esc = WS.esc, O = WS.O;
  var IDLE = 120000, until = 0, timer = null, asking = false;

  WS.isOwner = function () { return !!(window.NB && NB.isOwner ? NB.isOwner() : (WS.me && WS.me() && WS.me().owner)); };
  WS.payOpen = function () { return WS.isOwner() && until > Date.now(); };
  WS.payV = function (html) { return '<span class="payv">' + html + '</span>'; };
  function paint() { document.body.classList.toggle('paylock', !WS.payOpen()); }
  function touch() {
    if (!WS.payOpen()) return;
    until = Date.now() + IDLE;
    clearTimeout(timer); timer = setTimeout(function () { O.payHide(true); }, IDLE + 50);
  }
  O.payHide = function (quiet, noRender) {
    var was = WS.payOpen();
    until = 0; clearTimeout(timer); paint();
    if (!was) return;
    /* an open pay box stays open and blurs, with what was typed kept (audit A4: it closed on a tab switch or after 2 minutes
       and the typing was lost); the screen under it redraws only when no box is open */
    var box = document.querySelector('.mask .modal');
    if (!noRender && !box && O.render && O.screen) O.render();
    if (box && box.querySelector('.payzone, .payv')) { box.classList.add('payzone'); WS.toast('Pay is hidden again. What you typed is kept: tap it and type your PIN to carry on.', 'ok'); }
    else if (quiet) WS.toast('Pay is hidden again.', 'ok');
  };
  /* the owner types their own PIN; then fn runs */
  O.payUnlock = function (fn) {
    if (WS.payOpen()) { touch(); if (fn) fn(); return; }
    if (!WS.isOwner()) { WS.toast('Pay is only for the owner.', 'bad'); return; }
    if (asking) return;
    asking = true;
    var box = WS.el('div', 'paypin');
    box.innerHTML = '<div class="paypin-c" role="dialog" aria-modal="true" aria-label="Show pay">' +
      '<div class="b" style="font-size:16px">Show pay</div><div class="muted sm" style="margin:4px 0 12px">Type your PIN. It hides again after 2 minutes.</div>' +
      '<input class="in" id="ppPin" type="password" inputmode="numeric" autocomplete="off" maxlength="8" aria-label="Your PIN" style="font-size:20px;letter-spacing:6px;text-align:center">' +
      '<div class="pl-err" id="ppErr" style="color:var(--bad);font-size:13px;min-height:18px;margin:6px 0"></div>' +
      '<div class="inline" style="gap:8px;justify-content:flex-end"><button class="btn alt" id="ppNo" type="button">Cancel</button><button class="btn" id="ppGo" type="button">Show pay</button></div></div>';
    document.body.appendChild(box);
    var inp = $('ppPin'), go = $('ppGo');
    function close() { asking = false; box.remove(); }
    function send() {
      var pin = inp.value.trim();
      if (!/^\d{4,8}$/.test(pin)) { $('ppErr').textContent = 'Type your PIN.'; return; }
      go.disabled = true; $('ppErr').textContent = '';
      var call = window.NB && NB.sb ? NB.sb.rpc('verify_my_pin', { p_pin: pin }) : Promise.resolve({ data: { ok: true } });
      call.then(function (r) {
        var d = r && r.data;
        if (!d || !d.ok) { go.disabled = false; inp.value = ''; inp.focus(); $('ppErr').textContent = (d && d.reason) || (r && r.error && r.error.message) || 'That did not work.'; return; }
        close();
        until = Date.now() + IDLE; touch(); paint();
        if (O.render) O.render();
        if (fn) fn();
      }, function () { go.disabled = false; $('ppErr').textContent = 'No signal. Try again in a minute.'; });
    }
    go.onclick = send;
    $('ppNo').onclick = close;
    inp.onkeydown = function (e) { if (e.key === 'Enter') send(); if (e.key === 'Escape') close(); };
    box.onclick = function (e) { if (e.target === box) close(); };
    setTimeout(function () { inp.focus(); }, 30);
  };
  /* the bar at the top of a pay screen */
  O.payBar = function () {
    if (!WS.isOwner()) return '';
    return WS.payOpen()
      ? '<div class="paybar on"><span>Pay is showing. It hides again after 2 minutes without touching it.</span><button type="button" class="btn alt sm" data-payhide="1">Hide pay</button></div>'
      : '<div class="paybar"><span>Pay is blurred. Only you can see it, with your PIN.</span><button type="button" class="btn sm" data-payshow="1">Show pay</button></div>';
  };

  /* a click on anything blurred asks for the PIN first; it does nothing else until then */
  document.addEventListener('click', function (e) {
    var t = e.target;
    if (!t || !t.closest) return;
    if (t.closest('[data-payhide]')) { e.preventDefault(); O.payHide(); return; }
    if (t.closest('[data-payshow]')) { e.preventDefault(); O.payUnlock(); return; }
    if (WS.payOpen()) { if (t.closest('.payzone, .payv, .modal')) touch(); return; }
    if (t.closest('.paypin')) return;
    var z = t.closest('.payv') || (t.closest('.payzone') && !t.closest('[data-pfp], [data-pm], [data-tbf], .paybar, .mh .x, [data-close]') ? t : null);   // [data-tbf]: Where the time went is hours only, it opens without the PIN (8 Dec)
    if (!z || !WS.isOwner()) return;
    e.preventDefault(); e.stopPropagation();
    O.payUnlock();
  }, true);
  document.addEventListener('focusin', function (e) {
    var t = e.target;
    if (!WS.payOpen() && t && t.closest && t.closest('.payv') && WS.isOwner()) { t.blur(); O.payUnlock(); }
  }, true);
  document.addEventListener('keydown', function () { if (WS.payOpen()) touch(); }, true);
  document.addEventListener('visibilitychange', function () { if (document.hidden) O.payHide(); });

  function install() {
    paint();
    var go0 = O.go;
    O.go = WS.go = function (s) { if (s !== O.screen) O.payHide(false, true); return go0.apply(this, arguments); };
    var mv0 = O.setMoneyView;
    if (mv0) O.setMoneyView = function (v) { if (O.getMoneyView && v !== O.getMoneyView()) O.payHide(false, true); return mv0.apply(this, arguments); };
  }
  var boot0 = O.boot;
  O.boot = function () { install(); return boot0.apply(this, arguments); };
  void esc;
})();
