// London Environmental Group draft: header, menu, reveal, action bar, hours, quote form.
(function () {
  var doc = document.documentElement, body = document.body;
  var header = document.getElementById('header');
  var bar = document.getElementById('actionbar');
  var calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // Header turns solid after the hero; action bar shows once you scroll
  function onScroll() {
    var y = window.scrollY;
    if (header) header.classList.toggle('solid', y > 40);
    if (bar) bar.classList.toggle('show', y > 320 || !body.classList.contains('home'));
  }
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  // Mobile menu
  var btn = document.getElementById('menu-btn');
  if (btn) {
    btn.addEventListener('click', function () {
      var open = !body.classList.contains('menu-open');
      body.classList.toggle('menu-open', open);
      btn.setAttribute('aria-expanded', open ? 'true' : 'false');
      btn.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
    });
    document.querySelectorAll('#mobile-nav a').forEach(function (a) {
      a.addEventListener('click', function () { body.classList.remove('menu-open'); btn.setAttribute('aria-expanded', 'false'); });
    });
  }

  // Quiet reveal; everything shows within 2s regardless
  var els = [].slice.call(document.querySelectorAll('.reveal'));
  function showAll() { els.forEach(function (el) { el.classList.add('in'); }); }
  if (calm || !('IntersectionObserver' in window)) showAll();
  else {
    els.forEach(function (el) {
      var sibs = [].slice.call(el.parentNode.children).filter(function (c) { return c.classList.contains('reveal'); });
      var i = sibs.indexOf(el); if (i > 0) el.style.transitionDelay = Math.min(i, 4) * 0.08 + 's';
    });
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } });
    }, { rootMargin: '0px 0px -6% 0px' });
    els.forEach(function (el) { io.observe(el); });
    setTimeout(showAll, 2000);
  }

  // Opening hours: highlight today, open now (UK time)
  var table = document.getElementById('hours');
  if (table) {
    var hrs = { 1: [6, 17], 2: [6, 17], 3: [6, 17], 4: [6, 17], 5: [6, 17], 6: [9, 17], 0: null }, now;
    try { now = new Date(new Date().toLocaleString('en-US', { timeZone: 'Europe/London' })); } catch (e) { now = new Date(); }
    var d = now.getDay(), row = table.querySelector('tr[data-day="' + d + '"]');
    if (row) row.classList.add('today');
    var h = now.getHours() + now.getMinutes() / 60, span = hrs[d], open = !!span && h >= span[0] && h < span[1];
    var el = document.getElementById('open-now');
    if (el) el.innerHTML = '<i style="background:' + (open ? '#2f9e2a' : '#c7372b') + '"></i>' + (open ? 'Open now' : 'Closed now');
  }

  // Quote form: size from the link, validation. Draft: nothing is sent.
  var form = document.getElementById('quote-form');
  if (form) {
    var size = new URLSearchParams(location.search).get('size');
    var sel = document.getElementById('size');
    if (size && sel && sel.querySelector('option[value="' + size + '"]')) sel.value = size;
    var status = document.getElementById('form-status');
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var bad = [].slice.call(form.querySelectorAll('[required]')).filter(function (f) {
        var ok = f.value.trim() !== ''; f.setAttribute('aria-invalid', ok ? 'false' : 'true'); return !ok;
      });
      if (bad.length) { status.className = 'form-status err'; status.textContent = 'Please add your name, phone and delivery postcode.'; bad[0].focus(); return; }
      status.className = 'form-status ok';
      status.textContent = 'Thanks. We\'ll call you back shortly with a price. (Draft preview: nothing has been sent.)';
      form.reset();
    });
  }
})();
