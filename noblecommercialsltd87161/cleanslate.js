/* Compliance from a start date (George's video, 3 Dec: "rather than going so far back, somebody's going back to 427 days,
   can we take it from this week onwards, so we've got a clean slate rather than looking back"). One date kept in Settings
   as compFrom. Anything due before it is left off the Compliance planner, the Home count, the start-up briefing and the
   calendar. Nothing is deleted and no vehicle is changed: Show the older ones brings them all back on screen. */
(function () {
  var $ = WS.$, esc = WS.esc, O = WS.O, S = O.SCREENS, W = O.WIRE;
  function set() { return (WS.state && WS.state.settings) || {}; }
  function from() { var d = set().compFrom; return d && /^\d{4}-\d\d-\d\d$/.test(d) && !O.compOlder ? d : ''; }
  function monday() { var t = WS.today(); return WS.isoAdd(WS.day(0), -((t.getDay() + 6) % 7)); }

  var all0 = WS.dueItemsAll || WS.dueItems;
  var wrapAll = function (withinDays) {
    var f = from(), out = all0.apply(this, arguments);
    return f ? out.filter(function (i) { return i.date >= f; }) : out;
  };
  if (WS.dueItemsAll) WS.dueItemsAll = wrapAll; else WS.dueItems = wrapAll;
  var between0 = WS.dueBetween;
  if (between0) WS.dueBetween = function () {
    var f = from(), out = between0.apply(this, arguments);
    return f ? out.filter(function (x) { return x.date >= f; }) : out;
  };
  /* what a date would leave off: still to do, on the road, due before it */
  function olderThan(d) {
    return all0.call(WS, 183).filter(function (i) { return i.date < d && !i.vehicle.vor && !(WS.compSkipped && WS.compSkipped(i)); }).length;
  }
  O.compOlderCount = olderThan;

  function bar() {
    var d = set().compFrom, n, b = 'style="margin:0 0 14px;display:flex;align-items:center;gap:10px;flex-wrap:wrap"';
    if (d) {
      n = olderThan(d);
      if (O.compOlder) return '<div class="note" id="csBar" ' + b + '><span>Showing everything, with ' + n + (n === 1 ? ' item' : ' items') + ' from before <b>' + esc(WS.dayLong(d)) + '</b>.</span>' +
        '<button type="button" class="btn alt sm" id="csHide">Hide the older ones</button></div>';
      return '<div class="note" id="csBar" ' + b + '><span>Starting from <b>' + esc(WS.dayLong(d)) + '</b>.' + (n ? ' ' + n + ' older ' + (n === 1 ? 'item is' : 'items are') + ' left off here, on Home and on the calendar. Nothing is deleted.' : '') + '</span>' +
        (n ? '<button type="button" class="btn alt sm" id="csShow">Show the older ones</button>' : '') +
        '<button type="button" class="btn alt sm" id="csOff">Go back to showing everything</button></div>';
    }
    var m = monday(); n = olderThan(m);
    if (!n) return '';
    return '<div class="note" id="csBar" ' + b + '><span>' + n + (n === 1 ? ' item was' : ' items were') + ' already overdue before this week.</span>' +
      '<button type="button" class="btn sm" id="csSet">Start from this week</button><span class="muted sm">Leaves the old ones off the list. Nothing is deleted.</span></div>';
  }
  var s0 = S.compliance;
  S.compliance = function () {
    var html = s0.apply(this, arguments), at = html.indexOf('<div class="grid g4"');
    return at < 0 ? bar() + html : html.slice(0, at) + bar() + html.slice(at);
  };
  var w0 = W.compliance;
  W.compliance = function () {
    if (w0) w0.apply(this, arguments);
    var who = WS.me && WS.me() && WS.me().first ? WS.me().first : 'Office';
    if ($('csSet')) $('csSet').onclick = function () {
      var m = monday(), n = olderThan(m);
      if (!confirm('Start the Compliance planner from ' + WS.dayLong(m) + '?\n\n' + n + ' older ' + (n === 1 ? 'item comes' : 'items come') + ' off the list, Home and the calendar. Nothing is deleted and you can show them again.')) return;
      set().compFrom = m; set().compFromBy = who + ', ' + WS.nowStamp(); O.compOlder = false;
      WS.save(); O.render(); WS.toast('Compliance now starts from ' + WS.dayLong(m) + '.', 'ok');
    };
    if ($('csShow')) $('csShow').onclick = function () { O.compOlder = true; O.render(); };
    if ($('csHide')) $('csHide').onclick = function () { O.compOlder = false; O.render(); };
    if ($('csOff')) $('csOff').onclick = function () {
      if (!confirm('Go back to showing every overdue item, however old?')) return;
      delete set().compFrom; delete set().compFromBy; O.compOlder = false;
      WS.save(); O.render(); WS.toast('Compliance shows everything again.', 'ok');
    };
  };
})();
