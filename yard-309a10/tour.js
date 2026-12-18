/* Steps: a welcome card with a short numbered list of what was shown on the call.
   Each line has one "View this here" button that opens that screen. Shown once per device on first open,
   and the Steps button in the top bar brings the list back at any time. It only opens screens: it never changes the data. */
(function () {
  var SEEN = 'ks3-steps-seen';
  function get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function put(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
  function q(s, r) { return (r || document).querySelector(s); }
  function UI() { return window.DSGUI; }
  function A() { return UI().A; }
  function has(v) { return !!(UI() && UI().V && UI().V[v]); }
  function go(v) { A().go({ dataset: { v: v } }); window.scrollTo(0, 0); }
  function closeAll() {
    try { if (A().close) A().close(); } catch (e) {}
    try { if (A().closePhone) A().closePhone(); } catch (e) {}
    try { if (A().closeSide) A().closeSide(); } catch (e) {}
    try { var p = q('#skPanel'); if (p && !p.hidden && A().skToggle) A().skToggle(); } catch (e) {}
  }
  function later(fn) { setTimeout(fn, 250); }

  var STEPS = [
    { t: 'Placing an order', s: 'New booking: postcode, permit, price, and the skip stock goes down by itself.', need: 'bookings',
      open: function () { go('bookings'); later(function () { if (A().yBook) A().yBook(); }); } },
    { t: 'Day plan and live tracking', s: 'The planner, each lorry\'s run, and the lorries on the map.', need: 'plan',
      open: function () { go('plan'); } },
    { t: 'Driver app', s: 'What the drivers see on their phone.', need: 'driver',
      open: function () { go('driver'); } },
    { t: 'Waste in and the weighbridge', s: 'Lorries back to tip, and the ticket filled in for you.', need: 'wastein',
      open: function () { go('wastein'); } },
    { t: 'Deliveries', s: 'Every order for the day, with its delivery note.', need: 'orders',
      open: function () { go('orders'); } },
    { t: 'Customer portal', s: 'Book again, close a site, and site reports.', need: 'portal',
      open: function () { go('portal'); try { if (A().xpPortal) A().xpPortal({ dataset: { id: 'c1' } }); } catch (e) {} } },
    { t: 'Tickets and waste transfer notes', s: 'Every ticket and note, made from the job and kept for good.', need: 'tickets',
      open: function () { go('tickets'); } },
    { t: 'Money found and invoices', s: 'Work that would slip through, invoiced in one tap. Skips are all-in.', need: 'home',
      open: function () { go('home'); later(function () { var f = q('#ksFound'); if (f) f.scrollIntoView({ block: 'start' }); }); } },
    { t: 'Defra', s: 'Set up with Defra to send records straight into their system, and passes all 14 of their tests.', need: 'defra',
      open: function () { go('defra'); } },
    { t: 'Skipper, ask it anything', s: 'The helper in the corner. Ask it a question in plain words.', need: null,
      open: function () { later(function () { var p = q('#skPanel'); if ((!p || p.hidden) && A().skToggle) A().skToggle(); }); } }
  ];
  function list() { return STEPS.filter(function (s) { return s.need === null ? !!q('#skFab') : has(s.need); }); }
  function esc(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); }
  function ready() { return UI() && UI().A && UI().V && window.CS && window.CS.S && !q('#xsign') && !q('#boot') && !document.documentElement.classList.contains('xb-pre'); }

  function topBtn() {
    var top = q('header.top'); if (!top || q('#ktBtn')) return;
    var b = document.createElement('button'); b.id = 'ktBtn'; b.className = 'btn kt-btn'; b.setAttribute('data-nobrand', ''); b.setAttribute('aria-label', 'Show the steps');
    b.innerHTML = (window.ic ? window.ic('list') : '') + '<span>Steps</span>';
    b.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); show(); });
    var help = q('#xhBtn', top); if (help) top.insertBefore(b, help); else top.appendChild(b);
  }
  function show() {
    if (q('#ktWel')) return;
    var L = list(), w = document.createElement('div');
    w.id = 'ktWel'; w.className = 'kt-wel'; w.setAttribute('data-nobrand', ''); w.setAttribute('role', 'dialog'); w.setAttribute('aria-label', 'Welcome');
    w.innerHTML = '<div class="kt-wcard"><div class="kt-wh"><img src="brand/kestrel-logo.svg" alt="Kestrel Skips"><button class="kt-x" data-kt="close" aria-label="Close">Close</button></div>' +
      '<h2>Welcome</h2><p>This is a demo version, here to show what\'s possible. Every system we build is customised around how your team and staff actually work.</p>' +
      '<p class="kt-sub">What we looked at on the call:</p><ol class="kt-list">' +
      L.map(function (s, i) { return '<li><span class="kt-no">' + (i + 1) + '</span><span class="kt-bd"><b>' + esc(s.t) + '</b><small>' + esc(s.s) + '</small></span><button class="btn pri" data-kt="go" data-i="' + i + '">View this here</button></li>'; }).join('') +
      '</ol><div class="kt-wb"><button class="btn" data-kt="close">Look around myself</button></div><small class="kt-foot">The Steps button at the top brings this list back.</small></div>';
    w.addEventListener('click', function (e) {
      var k = e.target.closest('[data-kt]');
      if (!k) { if (e.target === w) hide(); return; }
      var a = k.getAttribute('data-kt'); hide();
      if (a === 'go') { var s = list()[+k.getAttribute('data-i')]; if (s) { closeAll(); try { s.open(); } catch (x) {} } }
    });
    document.body.appendChild(w);
  }
  function hide() { put(SEEN, '1'); var w = q('#ktWel'); if (w) w.remove(); }

  function boot(tries) {
    if (!ready()) { if ((tries || 0) < 1200) setTimeout(function () { boot((tries || 0) + 1); }, 150); return; }
    topBtn();
    new MutationObserver(topBtn).observe(document.body, { childList: true, subtree: true });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && q('#ktWel')) hide(); });
    if (get(SEEN) !== '1' && !/[?&]steps=0\b/.test(location.search) && !document.body.classList.contains('walking')) setTimeout(show, 300);
  }
  if (/[?&]steps=1\b/.test(location.search)) { try { localStorage.removeItem(SEEN); } catch (e) {} }   /* ?steps=1 shows the welcome card again, for testing */
  window.DSGSTEPS = { show: show, hide: hide, items: function () { return list().map(function (s) { return s.t; }); } };
  boot(0);
})();
