/* Office sign in and sign out go through the workshop's own database (live.js).
   People without "See money" do not get the money screens (the database hides the figures anyway). */
(function () {
  var O = WS.O;
  O.signIn = function (done) { done(!!NB.fresh); };
  O.signOut = function () { NB.signOut(); };
  var MONEY = ['money', 'reports', 'invoices', 'bills', 'credit', 'fitterpay', 'payroll', 'profit', 'prices'];
  function canMoney() { var u = WS.me && WS.me(); return !!(u && (u.owner || (u.perms && (u.perms.money || u.perms.pay)))); }
  if (O.NAV && !canMoney()) O.NAV = O.NAV.filter(function (n) { return MONEY.indexOf(n.id) < 0; });
  var go0 = O.go;
  O.go = function (s) {
    if (MONEY.indexOf(s) >= 0 && !canMoney()) { WS.toast('Money is only for people with See money ticked.', 'bad'); s = 'home'; }
    O.trail = (O.trail || []).concat([s + ' ' + new Date().toTimeString().slice(0, 5)]).slice(-10);   // for problem reports
    return go0.call(O, s);
  };
})();
