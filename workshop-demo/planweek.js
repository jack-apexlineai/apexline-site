/* Day planner, Day | Week (9 Dec: "instead of the vehicles coming up as a daily due ... like a weekly view"). Week shows
   the whole week inside the Day planner itself: a column a day, Monday to Sunday, every vehicle booked or due that day as a
   card (reg, job type, hours booked, job number, customer, status and who it is on). Arrows step a week, This week comes
   back, today is marked. Tap a day's name to drop into that day; tap a card to open the job (or the vehicle that is due);
   drag a card onto another day on a laptop, the same as the Vehicle calendar. The choice is remembered on this device, so
   left on Week it opens on Week next time. The daily planner and the Vehicle calendar are unchanged. */
(function () {
  var $ = WS.$, esc = WS.esc, O = WS.O, S = O.SCREENS, W = O.WIRE;
  var KEY = 'wsDemo:planMode';
  function mode() { try { return localStorage.getItem(KEY) === 'week' ? 'week' : 'day'; } catch (e) { return 'day'; } }
  function setMode(m) { try { localStorage.setItem(KEY, m); } catch (e) { } }
  /* on a phone the calendar shrinks its cards to coloured bars; in the planner they keep their words, a full card each */
  (function () {
    var st = document.createElement('style'); st.id = 'planweekCss';
    st.textContent = '@media(max-width:700px){.pwk .vcal-week .vchip.vwk{height:auto;padding:9px 11px;font-size:13px;gap:2px;pointer-events:auto}' +
      '.pwk .vcal-week .vchip.vwk span{display:block}.pwk .vcal-week .vchip.vwk .wk1{display:flex}.pwk .vcal-week .vchip.vwk b{display:inline}' +
      '.pwk .vcal-week .vchip.vwk .wk1 b{font-size:15px}.pwk .vw-h b{font-size:15px}}';
    document.head.appendChild(st);
  })();
  /* the week on screen is always the week of the planner's day (O.planDay), never a week left over from before: the arrows
     move the day a week, so Day and Week always agree on the date */
  function w0() { return WS.weekStartOf(WS.day(O.planDay || 0)); }
  /* "open this day" from anywhere (the Vehicle calendar, time off): always the Day view on that date, whatever was remembered */
  O.planOpenDay = function (iso) { setMode('day'); O.planDay = WS.daysBetween(WS.day(0), iso); };
  function seg(on) {
    return '<div class="seg pdw" role="radiogroup" aria-label="Day or week">' +
      '<button type="button" role="radio" id="pDay" aria-checked="' + (on === 'day') + '"' + (on === 'day' ? ' class="on"' : '') + '>Day</button>' +
      '<button type="button" role="radio" id="pWeek" aria-checked="' + (on === 'week') + '"' + (on === 'week' ? ' class="on"' : '') + ' title="The whole week, a column a day">Week</button></div>';
  }
  function weekView() {
    var a = w0(), thisWk = a === WS.weekStartOf(WS.day(0)), title = 'Week of ' + WS.dayLabel(a);
    return O.head('Day planner', 'Every vehicle booked or due, a column a day. Tap a day to plan it, tap a card to open it',
      seg('week') +
      '<button class="btn alt sm" id="pwPrev" aria-label="Week before">‹</button>' +
      '<b class="pw-t" id="pwTitle" style="font-size:20px;font-weight:800;align-self:center;white-space:nowrap">' + esc(title) + '</b>' +
      '<button class="btn alt sm" id="pwNext" aria-label="Week after">›</button>' +
      (thisWk ? '' : '<button class="btn alt sm" id="pwToday">This week</button>') +
      '<button class="btn alt sm" id="pwVcal">Vehicle calendar</button>') +
      '<div class="card vcal pwk"><div class="vc-key"><span><i class="st-done"></i>Done</span><span><i class="st-prog"></i>In progress</span>' +
      '<span><i class="st-wait"></i>Booked or waiting</span><span><i class="due"></i>Due, not booked</span>' +
      '<span class="vc-hint">Tap a day to plan it. Drag a card onto another day on a laptop.</span></div>' +
      O.vcalWeekHtml(a) + '</div>';
  }
  function toDay(iso) { O.planDay = WS.daysBetween(WS.day(0), iso); O.suggest = null; setMode('day'); O.render(); window.scrollTo(0, 0); }

  var sp0 = S.planner, wp0 = W.planner;
  S.planner = function () {
    if (mode() === 'week' && O.vcalWeekHtml) return weekView();
    var h = sp0.apply(this, arguments), at = h.indexOf('<button class="btn alt sm" id="pPrev"');
    return at >= 0 ? h.slice(0, at) + seg('day') + h.slice(at) : h;
  };
  W.planner = function () {
    if (mode() === 'week' && O.vcalWeekHtml) {
      var root = document.querySelector('.card.pwk'), a = w0();
      if (O.vcalWireChips) O.vcalWireChips(root);
      root.querySelectorAll('[data-vplan]').forEach(function (b) {
        b.title = 'Plan ' + WS.dayLabel(b.dataset.vplan);
        b.onclick = function (e) { e.stopPropagation(); if (O.vdragJust && O.vdragJust()) return; toDay(b.dataset.vplan); };
      });
      $('pDay').onclick = function () { setMode('day'); O.render(); };
      $('pWeek').onclick = function () { };
      $('pwPrev').onclick = function () { O.planDay = (O.planDay || 0) - 7; O.suggest = null; O.render(); };
      $('pwNext').onclick = function () { O.planDay = (O.planDay || 0) + 7; O.suggest = null; O.render(); };
      if ($('pwToday')) $('pwToday').onclick = function () { O.planDay = 0; O.suggest = null; O.render(); };
      $('pwVcal').onclick = function () { if (O.vcal) O.vcal.week = a; O.go('vcal'); };
      if (O.vdragInit) O.vdragInit(root);
      return;
    }
    var r = wp0 ? wp0.apply(this, arguments) : null;
    if ($('pWeek')) $('pWeek').onclick = function () { setMode('week'); O.render(); };
    if ($('pDay')) $('pDay').onclick = function () { };
    return r;
  };
})();
