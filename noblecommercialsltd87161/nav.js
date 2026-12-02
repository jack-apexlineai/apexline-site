/* Back: takes you back to exactly where you just were. Every move between screens keeps a note of where you
   were (the screen, the calendar's view, week or month and customer filter, the customer, the planner's day, the
   Money view, how far down you had scrolled and the job, vehicle or invoice you had open), and the Back arrow,
   the browser's Back and a phone's swipe back all go back through them. Undo is separate.
   Leaving Book in with something typed asks first. Installed as the app starts, after every other screen. */
(function () {
  var $ = WS.$, O = WS.O;
  var stack = [], restoring = false, inGo = 0, MAX = 40, openModal = null, bookinStart = null;

  function snap() {
    var v = O.vcal || {};
    return { screen: O.screen, vcal: { view: v.view, month: v.month, week: v.week, cust: v.cust, fromCal: v.fromCal },
      customerId: O.customerId || '', planDay: O.planDay || 0, money: O.getMoneyView ? O.getMoneyView() : '', comp: O.compFilter || '',
      scroll: window.scrollY || 0, modal: openModal ? { kind: openModal.kind, id: openModal.id } : null };
  }
  function paintBtn() {
    var b = $('navBack'); if (!b) return;
    b.disabled = !stack.length;
    b.title = stack.length ? 'Back to ' + label(stack[stack.length - 1]) : 'Nothing to go back to';
  }
  function label(s) {
    var nm = s.screen;
    (O.NAV || []).forEach(function (n) { if (n.id === s.screen) nm = n.name; });
    return s.modal ? nm + ' (' + s.modal.kind + ')' : nm;
  }
  /* Book in with something typed into it */
  function bookinDirty() {
    if (O.screen !== 'bookin' || !bookinStart || O.bookinSaved) return false;   // just made into a job card: nothing to discard (2 Dec)
    return Object.keys(bookinStart).some(function (id) { var el = $(id); return el && String(el.value) !== bookinStart[id]; });
  }
  function okToLeave() {
    if (!bookinDirty()) return true;
    if (!confirm('Discard this booking?')) return false;
    O.bookinDraft = {}; bookinStart = null;
    return true;
  }
  function restore(s) {
    restoring = true;
    try {
      if (O.closeModal) O.closeModal();
      if (O.vcal && s.vcal) { O.vcal.view = s.vcal.view; O.vcal.month = s.vcal.month; O.vcal.week = s.vcal.week; O.vcal.fromCal = s.vcal.fromCal;
        if (O.vcalSetCust) O.vcalSetCust(s.vcal.cust || ''); else O.vcal.cust = s.vcal.cust; }
      O.customerId = s.customerId; O.planDay = s.planDay;
      if (s.money && O.setMoneyView) O.setMoneyView(s.money);
      O.go(s.screen);
      if (s.comp && s.screen === 'compliance') { O.compFilter = s.comp; O.render(); }
      setTimeout(function () {
        window.scrollTo(0, s.scroll || 0);
        if (s.modal) {
          if (s.modal.kind === 'job' && O.jobCard && WS.job(s.modal.id)) O.jobCard(s.modal.id);
          else if (s.modal.kind === 'vehicle' && O.vehicleFile && WS.vehicle(s.modal.id)) O.vehicleFile(s.modal.id);
          else if (s.modal.kind === 'invoice' && O.invoiceView && WS.invoice(s.modal.id)) O.invoiceView(s.modal.id);
        }
      }, 30);
    } finally { restoring = false; paintBtn(); }
  }
  O.navBack = function () { if (stack.length) history.back(); };

  function install() {
    /* every move to another screen leaves a note of where you were */
    var go0 = O.go;
    O.go = WS.go = function (s) {
      if (restoring) { inGo++; try { return go0.apply(this, arguments); } finally { inGo--; } }
      var before = snap();
      if (!okToLeave()) return;
      var r;
      inGo++;   // the app sets the address (#screen) as it changes screen, and Chrome fires a popstate for that: not a Back
      try { r = go0.apply(this, arguments); } finally { inGo--; }
      if (before.screen && (before.screen !== O.screen || before.modal)) {
        stack.push(before); if (stack.length > MAX) stack.shift();
        // a new screen already made a browser history entry (the address changed); the same screen needs one adding
        try { history[before.screen !== O.screen ? 'replaceState' : 'pushState']({ nav: stack.length }, '', location.pathname + location.search + '#' + O.screen); } catch (e) { }
      }
      paintBtn();
      return r;
    };
    /* what is open on top of the screen */
    [['jobCard', 'job'], ['vehicleFile', 'vehicle'], ['invoiceView', 'invoice']].forEach(function (x) {
      var f0 = O[x[0]]; if (!f0) return;
      O[x[0]] = function (id) { var r = f0.apply(this, arguments); openModal = { kind: x[1], id: id }; return r; };
    });
    var cm0 = O.closeModal;
    O.closeModal = function () { openModal = null; return cm0.apply(this, arguments); };
    /* the starting values on Book in, to know if anything was typed */
    var wb0 = O.WIRE.bookin;
    O.WIRE.bookin = function () {
      var r = wb0 ? wb0.apply(this, arguments) : null;
      bookinStart = {}; O.bookinSaved = false;
      ['bReg', 'bOp', 'bVeh', 'bNotes', 'bOrd', 'bEst', 'bDate', 'bFit', 'bType'].forEach(function (id) { var el = $(id); if (el) bookinStart[id] = String(el.value); });
      return r;
    };
    /* the browser's Back and a phone's swipe back */
    window.addEventListener('popstate', function (e) {
      if (inGo) return;
      var want = e.state && e.state.nav != null ? e.state.nav : 0;
      if (want < stack.length) {
        if (!okToLeave()) { try { history.pushState({ nav: stack.length }, '', location.pathname + location.search + '#' + O.screen); } catch (x) { } return; }
        var s = null;
        while (stack.length > want) s = stack.pop();
        if (s) restore(s);
      } else {
        var h = location.hash.replace('#', '');
        if (h && h !== O.screen && O.SCREENS[h]) { restoring = true; try { O.go(h); } finally { restoring = false; } }
        paintBtn();
      }
    });
    try { history.replaceState({ nav: 0 }, '', location.pathname + location.search + location.hash); } catch (e) { }
    /* the arrow, at the start of the bar along the top, on every screen */
    var tries = 0;
    (function addBtn() {
      var g = document.querySelector('.dbar .dgrp');
      if (!g) { if (tries++ < 40) setTimeout(addBtn, 150); return; }
      if ($('navBack')) return;
      var b = document.createElement('button');
      b.type = 'button'; b.id = 'navBack'; b.className = 'navback';
      b.setAttribute('aria-label', 'Back');
      b.innerHTML = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 18l-6-6 6-6"/></svg><span>Back</span>';
      b.onclick = O.navBack;
      g.insertBefore(b, g.firstChild);
      paintBtn();
    })();
    /* Backspace on its own does nothing; Alt and Left arrow goes back, like a browser */
    document.addEventListener('keydown', function (e) {
      if (e.altKey && e.key === 'ArrowLeft' && !/^(INPUT|TEXTAREA|SELECT)$/.test((document.activeElement || {}).tagName || '')) { e.preventDefault(); O.navBack(); }
    });
  }
  var boot0 = O.boot;
  O.boot = function () { install(); return boot0.apply(this, arguments); };
})();
