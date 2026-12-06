/* Office sign in and sign out go through the workshop's own database (live.js).
   People without "See money" do not get the money screens (the database hides the figures anyway). */
(function () {
  var O = WS.O;
  O.signIn = function (done) { done(!!NB.fresh); };
  O.signOut = function () { NB.signOut(); };
  var MONEY = ['money', 'business', 'cashflow', 'reports', 'invoices', 'bills', 'credit', 'fitterpay', 'payroll', 'profit', 'prices'];
  function canMoney() { var u = WS.me && WS.me(); return !!(u && (u.owner || (u.perms && u.perms.money))); }
  function canEff() { var u = WS.me && WS.me(); return !!(u && (u.owner || (u.perms && u.perms.efficiency))); }
  function canScreen(s) { return MONEY.indexOf(s) < 0 || canMoney() || (s === 'money' && canEff()); }   // See efficiency alone opens Money on Efficiency
  if (O.NAV && !canMoney()) O.NAV = O.NAV.filter(function (n) { return canScreen(n.id); });
  var go0 = O.go;
  O.go = function (s) {
    if (!canScreen(s)) { WS.toast('Money is only for people with See money ticked.', 'bad'); s = 'home'; }
    if (s === 'checks' && WS.DRIVER_CHECKS === false) s = 'home';   // driver checks are hidden on this system
    O.trail = (O.trail || []).concat([s + ' ' + new Date().toTimeString().slice(0, 5)]).slice(-10);   // for problem reports
    return go0.call(O, s);
  };
})();

/* Urgent pop ups: one summary a session, not one per vehicle (a real fleet has dozens due at once,
   and reminder emails are not switched on yet). It opens the vehicle calendar. */
(function () {
  var O = WS.O, KEY = 'noble:urgentSummary';
  var scan0 = O.urgentScan;
  O.urgentScan = function () {
    if (!WS.state || document.getElementById('wsBoot') || O.introState === 'playing') { clearTimeout(O._uT); O._uT = setTimeout(O.urgentScan, 1500); return; }
    try { if (sessionStorage.getItem(KEY)) return; } catch (e) { }
    var list = WS.dueSoonUnactioned ? WS.dueSoonUnactioned() : [];
    if (!list.length) return;
    try { sessionStorage.setItem(KEY, '1'); } catch (e) { }
    var wrap = WS.el('div', 'upops'); wrap.id = 'wsUrgent'; document.body.appendChild(wrap);
    var c = WS.el('div', 'upop');
    c.innerHTML = '<div class="up-h"><span class="up-dot"></span><b>Due in the next 2 days</b><button type="button" class="up-x" aria-label="Dismiss">&times;</button></div>' +
      '<div class="up-t">' + list.length + ' inspection' + (list.length > 1 ? 's or tests are' : ' or test is') + ' due in the next 2 days with no job booked.</div>' +
      '<div class="up-b"><button type="button" class="btn sm" data-upgo>Open the vehicle calendar</button><button type="button" class="btn alt sm" data-upno>Not now</button></div>';
    wrap.appendChild(c);
    c.querySelector('.up-x').onclick = c.querySelector('[data-upno]').onclick = function () { wrap.remove(); };
    c.querySelector('[data-upgo]').onclick = function () { wrap.remove(); O.go('vcal'); };
  };
  void scan0;
})();

/* Forgotten PINs: people who manage users get a message when someone presses "Forgot your PIN?".
   Clicking your own name in the top bar changes your own PIN. */
(function () {
  var O = WS.O, seen = null;
  function canUsers() { var u = WS.me && WS.me(); return !!(u && (u.owner || (u.perms && u.perms.users))); }
  function check() {
    if (!canUsers()) return;
    var open = (WS.state.pinRequests || []).filter(function (r) { return r.status === 'open'; });
    var ids = open.map(function (r) { return r.id; });
    if (seen === null) { seen = []; }
    open.forEach(function (r) {
      if (seen.indexOf(r.id) >= 0) return;
      seen.push(r.id);
      WS.toast(r.name + ' has forgotten their PIN. Settings, Team and permissions: Give a new PIN.', 'warn');
    });
    seen = seen.filter(function (id) { return ids.indexOf(id) >= 0; });
  }
  WS.onChange(check);
  setTimeout(check, 4000);
  document.addEventListener('click', function (e) {
    var w = e.target.closest && e.target.closest('#wsWho');
    if (w) NB.changePin();
  });
})();
