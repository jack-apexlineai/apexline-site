/* Kestrel Skips sample yard: the menu holds the main things only. Every other page still opens from a link, it is just off the menu. Loaded last. */
(function () {
  var UI = window.DSGUI; if (!UI || !UI.VIEWS) return;
  var KEEP = { home: 1, inbox: 1, bookings: 1, plan: 1, skips: 1, permits: 1, tracking: 1, customers: 1, quotes: 1, credit: 1, cash: 1, prices: 1, wastein: 1, driver: 1, tickets: 1, defra: 1, orders: 1, history: 1 };
  UI.VIEWS.forEach(function (v) { if (!KEEP[v.k]) v.hide = true; else v.hide = false; });
  /* Reset the demo: reload after, so every set-up step runs again on the fresh sample data */
  if (UI.A && typeof UI.A.reset === 'function' && !UI.A.reset.ks) { var r0 = UI.A.reset; UI.A.reset = function () { var o = r0.apply(this, arguments); setTimeout(function () { location.reload(); }, 60); return o; }; UI.A.reset.ks = 1; }
  if (typeof UI.render === 'function') UI.render('menu');
})();
