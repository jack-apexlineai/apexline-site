/* GRN Personal HQ: the dartboard menu (George, 17 Dec: "like the wheel on Noble's, maybe a dart board").
   A small gold dartboard button sits above the brain dump button. Tap it and the board opens out of it.
   Every section that is switched on in flags.js is one segment, in the same order as the side menu,
   so new drops land on the board by themselves. Aim by moving round it (mouse, or drag a finger),
   tap or let go on a segment to go there. Tap the bull, outside, or press Esc to close.
   Keys: arrows go round, 1 to 9 and 0 jump, Enter goes, Tab moves through, Esc closes. */
(function () {
  var G = window.GRN, esc = G.esc;
  var RM = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : { matches: false };
  var LINE = {
    today: 'Your day at a glance', calendar: 'Plan the week, fit actions in', dump: 'Say it, it lands as actions',
    projects: 'Your workspaces and projects', journal: 'Write the day down', growth: 'Goals, habits and the plan',
    health: 'Body, sleep and checkups', settings: 'Your HQ, your way', household: 'Bills and the house',
    wealth: 'Everything you own and owe', pots: 'Savings, week by week', focus: 'Focus and cash flow',
    delegate: 'What others are doing for you', vault: 'Your important papers', news: 'What matters today',
    reset: 'Tick off the night, every night', diary: 'Plan tomorrow hour by hour', mindset: 'Be better than yesterday',
    reviews: 'Reviews and alerts', trends: 'How things are moving', property: 'Places worth a look',
    social: 'Followers and views by date', business: 'The businesses at a glance', stats: 'Views, wins, goals and health', focussheet: '90 day goals, this week, graded'
  };
  // board, in a 420 box centred on 0,0. A real board's proportions, with a bigger bull to tap.
  var R = { bull: 18, obull: 40, in2: 100, tr2: 110, out2: 174, db2: 186, ring: 200 };
  var btn, ov = null, hi = -1, secs = [], down = null;

  function f(n) { return Math.round(n * 100) / 100; }
  function pt(r, deg) { var a = deg * Math.PI / 180; return [f(r * Math.cos(a)), f(r * Math.sin(a))]; }
  function wedge(r1, r2, a0, a1) {
    var big = a1 - a0 > 180 ? 1 : 0, p1 = pt(r2, a0), p2 = pt(r2, a1), p3 = pt(r1, a1), p4 = pt(r1, a0);
    if (a1 - a0 >= 359.9) return 'M' + r2 + ' 0A' + r2 + ' ' + r2 + ' 0 1 1 ' + (-r2) + ' 0A' + r2 + ' ' + r2 + ' 0 1 1 ' + r2 + ' 0ZM' + r1 + ' 0A' + r1 + ' ' + r1 + ' 0 1 0 ' + (-r1) + ' 0A' + r1 + ' ' + r1 + ' 0 1 0 ' + r1 + ' 0Z';
    return 'M' + p1[0] + ' ' + p1[1] + 'A' + r2 + ' ' + r2 + ' 0 ' + big + ' 1 ' + p2[0] + ' ' + p2[1] + 'L' + p3[0] + ' ' + p3[1] + 'A' + r1 + ' ' + r1 + ' 0 ' + big + ' 0 ' + p4[0] + ' ' + p4[1] + 'Z';
  }
  function lines(t) {
    if (t.length <= 9 || t.indexOf(' ') < 0) return [t];
    var best = -1, mid = t.length / 2;
    for (var i = 0; i < t.length; i++) if (t[i] === ' ' && (best < 0 || Math.abs(i - mid) < Math.abs(best - mid))) best = i;
    return [t.slice(0, best), t.slice(best + 1)];
  }
  function key(i) { return i < 9 ? String(i + 1) : i === 9 ? '0' : ''; }

  function boardSvg(mini) {
    var n = secs.length, span = 360 / n, s = '', cur = G.route(), many = n > 12;
    s += '<circle r="' + R.ring + '" class="db-rim"/><circle r="' + R.db2 + '" class="db-base"/>';
    secs.forEach(function (x, i) {
      var a0 = -90 - span / 2 + i * span, a1 = a0 + span, mid = -90 + i * span, odd = i % 2;
      var g = '<g class="db-seg' + (odd ? ' b' : ' a') + (x.k === cur ? ' cur' : '') + '" data-i="' + i + '"' +
        (mini ? '' : ' id="dbSeg' + i + '" role="menuitem" tabindex="-1" aria-label="' + esc(x.t) + (x.k === cur ? ', you are here' : '') + '"') + '>' +
        '<path class="s1" d="' + wedge(R.obull, R.in2, a0, a1) + '"/><path class="s3" d="' + wedge(R.in2, R.tr2, a0, a1) + '"/>' +
        '<path class="s1" d="' + wedge(R.tr2, R.out2, a0, a1) + '"/><path class="s3" d="' + wedge(R.out2, R.db2, a0, a1) + '"/>';
      if (!mini) {
        var ic = pt(many ? 142 : 70, mid), sz = many ? 24 : 30;
        g += '<svg class="db-ic" x="' + f(ic[0] - sz / 2) + '" y="' + f(ic[1] - sz / 2) + '" width="' + sz + '" height="' + sz + '" viewBox="0 0 24 24" aria-hidden="true">' + x.i + '</svg>';
        if (!many) {
          var lp = pt(142, mid), ls = lines(x.t), y0 = lp[1] - (ls.length - 1) * 7.5;
          g += '<text class="db-lb" aria-hidden="true" x="' + lp[0] + '" y="' + f(y0) + '">' + ls.map(function (l, j) { return '<tspan x="' + lp[0] + '" y="' + f(y0 + j * 15) + '">' + esc(l) + '</tspan>'; }).join('') + '</text>';
        }
        if (key(i) && n <= 10) { var kp = pt(193, mid); g += '<text class="db-no" aria-hidden="true" x="' + kp[0] + '" y="' + kp[1] + '">' + key(i) + '</text>'; }
        g += '<path class="db-hl" d="' + wedge(R.obull, R.db2, a0, a1) + '"/>';
      }
      s += g + '</g>';
    });
    // wires: the rings and the spokes
    var w = '';
    [R.obull, R.in2, R.tr2, R.out2, R.db2].forEach(function (r) { w += '<circle r="' + r + '"/>'; });
    if (n > 1) for (var i = 0; i < n; i++) { var a = -90 - span / 2 + i * span, p = pt(R.obull, a), q = pt(R.db2, a); w += '<line x1="' + p[0] + '" y1="' + p[1] + '" x2="' + q[0] + '" y2="' + q[1] + '"/>'; }
    s += '<g class="db-wire" aria-hidden="true">' + w + '</g>';
    s += '<g class="db-bull"' + (mini ? '' : ' id="dbBull" role="button" tabindex="-1" aria-label="Close the dartboard"') + '><circle r="' + R.obull + '" class="ob"/><circle r="' + R.bull + '" class="ib"/>' +
      (mini ? '' : '<circle r="' + R.obull + '" class="db-hl"/>') + '</g>';
    return s;
  }

  function build() {
    btn = document.createElement('button');
    btn.type = 'button'; btn.id = 'dartFab'; btn.className = 'dartfab'; btn.hidden = true;
    btn.setAttribute('aria-label', 'Open the dartboard menu');
    btn.setAttribute('aria-haspopup', 'dialog'); btn.setAttribute('aria-expanded', 'false');
    btn.addEventListener('click', function () { if (ov) close(); else open(); });
    document.body.appendChild(btn);
    var mic = document.getElementById('micFab');
    var sync = function () { btn.hidden = mic.hidden; if (mic.hidden && ov) close(true); };
    if (window.MutationObserver) new MutationObserver(sync).observe(mic, { attributes: true, attributeFilter: ['hidden'] });
    sync();
    window.addEventListener('hashchange', function () { if (ov) close(true); });
  }
  function paintBtn() {
    secs = G.sections();
    btn.innerHTML = '<svg viewBox="-205 -205 410 410" aria-hidden="true" focusable="false">' + boardSvg(true) + '</svg>';
  }

  function caption() {
    var t = document.getElementById('dbT'), l = document.getElementById('dbL');
    if (!t) return;
    if (hi >= 0) { t.textContent = secs[hi].t; l.textContent = LINE[secs[hi].k] || ''; }
    else if (hi === -2) { t.textContent = 'Close'; l.textContent = 'Back to where you were'; }
    else { t.textContent = 'Where to?'; l.textContent = secs.length > 12 ? 'Aim at a section, tap again to go' : 'Tap a section'; }
  }
  function setHi(i, focus) {
    hi = i;
    ov.querySelectorAll('.db-seg').forEach(function (g) { var on = +g.dataset.i === i; g.classList.toggle('hi', on); g.setAttribute('tabindex', on ? '0' : '-1'); });
    var bull = document.getElementById('dbBull'); bull.classList.toggle('hi', i === -2); bull.setAttribute('tabindex', i === -2 ? '0' : '-1');
    caption();
    if (focus) { var el = i === -2 ? bull : document.getElementById('dbSeg' + i); if (el) try { el.focus({ preventScroll: true }); } catch (e) { el.focus(); } }
  }
  function go(i) { var k = secs[i].k; close(true); if (G.route() === k && location.hash.slice(1) === k) return; location.hash = '#' + k; }

  function geo(e) {
    var r = ov.querySelector('.db-board').getBoundingClientRect(), k = r.width / 420;
    var dx = e.clientX - (r.left + r.width / 2), dy = e.clientY - (r.top + r.height / 2);
    var d = Math.sqrt(dx * dx + dy * dy) / k, deg = Math.atan2(dy, dx) * 180 / Math.PI, n = secs.length;
    var i = ((Math.round((deg + 90) / (360 / n)) % n) + n) % n;
    return { d: d, i: d <= R.obull ? -2 : d <= R.db2 ? i : -1 };
  }

  function size() { return Math.round(Math.max(240, Math.min(560, window.innerWidth - 28, window.innerHeight - 190))); }
  window.addEventListener('resize', function () { if (!ov) return; var b = ov.querySelector('.db-board'), D = size(); b.style.width = b.style.height = D + 'px'; });
  function open() {
    if (ov) return;
    secs = G.sections(); hi = -1;
    var cur = G.route(), ci = -1; secs.forEach(function (x, i) { if (x.k === cur) ci = i; });
    var D = size();
    ov = document.createElement('div');
    ov.className = 'dboard'; ov.id = 'dBoard';
    ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-modal', 'true'); ov.setAttribute('aria-labelledby', 'dbT'); ov.setAttribute('aria-describedby', 'dbHint');
    ov.innerHTML = '<div class="db-veil"></div>' +
      '<div class="db-cap" aria-live="polite"><div class="db-t" id="dbT">Where to?</div><div class="db-l" id="dbL"></div></div>' +
      '<div class="db-board" style="width:' + D + 'px;height:' + D + 'px"><svg viewBox="-210 -210 420 420" role="menu" aria-label="Your sections">' + boardSvg(false) + '</svg></div>' +
      '<div class="db-hint" id="dbHint">' + (matchMedia('(hover: hover)').matches ? 'Click a section. Click the bull, outside, or press Esc to close.' : 'Tap a section. Tap the bull or outside to close.') + '</div>';
    document.body.appendChild(ov);
    document.body.classList.add('db-open');
    btn.classList.add('open'); btn.setAttribute('aria-expanded', 'true');
    setHi(ci >= 0 ? ci : 0, true); if (ci < 0) { hi = -1; caption(); }

    ov.addEventListener('pointerdown', function (e) { down = { x: e.clientX, y: e.clientY, t: e.pointerType, g: geo(e), moved: false }; if (e.pointerType !== 'mouse' && down.g.i >= 0) setHi(down.g.i, false); });
    ov.addEventListener('pointermove', function (e) {
      if (!ov) return;
      if (down && Math.abs(e.clientX - down.x) + Math.abs(e.clientY - down.y) > 10) down.moved = true;
      if (e.pointerType === 'mouse' || down) { var g = geo(e); if (g.i !== hi && (g.i >= 0 || g.i === -2 || e.pointerType === 'mouse')) setHi(g.i, false); }
    });
    ov.addEventListener('pointerup', function (e) {
      if (!ov || !down) return;
      var g = geo(e), d = down; down = null;
      if (g.i === -2 || g.i === -1) { if (d.g.i === g.i || d.moved) close(); return; }
      if (d.t !== 'mouse' && !d.moved && secs.length > 12 && d.g.i === g.i && hi !== g.i) { setHi(g.i, false); return; }
      go(g.i);
    });
    ov.addEventListener('pointercancel', function () { down = null; });
    ov.addEventListener('keydown', onKey);

    if (!RM.matches && ov.animate) {
      var board = ov.querySelector('.db-board'), lr = btn.getBoundingClientRect(), wr = board.getBoundingClientRect();
      var dx = (lr.left + lr.width / 2) - (wr.left + wr.width / 2), dy = (lr.top + lr.height / 2) - (wr.top + wr.height / 2), k = Math.max(0.08, lr.width / wr.width);
      board.animate([{ transform: 'translate(' + dx + 'px,' + dy + 'px) scale(' + k + ') rotate(-120deg)', opacity: 0.5 }, { transform: 'none', opacity: 1 }], { duration: 360, easing: 'cubic-bezier(.2,.9,.22,1)' });
      ov.querySelector('.db-veil').animate([{ opacity: 0 }, { opacity: 1 }], { duration: 220, easing: 'ease-out' });
      ov.querySelectorAll('.db-ic,.db-lb,.db-no').forEach(function (el, i) { el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 260, delay: 160 + (i % secs.length) * 22, fill: 'backwards' }); });
      ov.querySelectorAll('.db-cap,.db-hint').forEach(function (el) { el.animate([{ opacity: 0, transform: 'translateY(6px)' }, { opacity: 1, transform: 'none' }], { duration: 240, delay: 200, fill: 'backwards' }); });
    }
  }

  function close(fast) {
    if (!ov) return;
    var m = ov; ov = null; down = null; m.id = '';
    document.body.classList.remove('db-open');
    btn.classList.remove('open'); btn.setAttribute('aria-expanded', 'false');
    if (!fast) try { btn.focus({ preventScroll: true }); } catch (e) { }
    if (!RM.matches && m.animate) {
      m.style.pointerEvents = 'none';
      var lr = btn.getBoundingClientRect(), b = m.querySelector('.db-board'), wr = b.getBoundingClientRect();
      var dx = (lr.left + lr.width / 2) - (wr.left + wr.width / 2), dy = (lr.top + lr.height / 2) - (wr.top + wr.height / 2), k = Math.max(0.08, lr.width / wr.width);
      b.animate([{ transform: 'none', opacity: 1 }, fast ? { transform: 'scale(.96)', opacity: 0 } : { transform: 'translate(' + dx + 'px,' + dy + 'px) scale(' + k + ') rotate(90deg)', opacity: 0.3 }], { duration: fast ? 140 : 240, easing: 'ease-in', fill: 'forwards' });
      m.animate([{ opacity: 1 }, { opacity: 0 }], { duration: fast ? 140 : 240, easing: 'ease-in', fill: 'forwards' });
      setTimeout(function () { m.remove(); }, fast ? 140 : 240);
    } else m.remove();
  }

  function onKey(e) {
    var n = secs.length, k = e.key;
    if (k === 'Escape') { e.preventDefault(); close(); return; }
    if (k === 'Enter' || k === ' ') { e.preventDefault(); if (hi === -2) close(); else if (hi >= 0) go(hi); return; }
    if (/^[0-9]$/.test(k)) { var i = (+k + 9) % 10; if (i < n && n <= 10) { e.preventDefault(); go(i); } return; }
    var step = 0;
    if (k === 'ArrowRight' || k === 'ArrowDown') step = 1;
    else if (k === 'ArrowLeft' || k === 'ArrowUp') step = -1;
    else if (k === 'Tab') step = e.shiftKey ? -1 : 1;
    else if (k === 'Home') { e.preventDefault(); setHi(0, true); return; }
    else if (k === 'End') { e.preventDefault(); setHi(n - 1, true); return; }
    if (!step) return;
    e.preventDefault();
    if (k === 'Tab') { // Tab goes round the segments, then the bull, and back: focus stays on the board
      var order = secs.map(function (x, i) { return i; }).concat([-2]), at = order.indexOf(hi), L = order.length;
      setHi(order[at < 0 ? (step > 0 ? 0 : L - 1) : (at + step + L) % L], true);
      return;
    }
    setHi(hi < 0 ? (step > 0 ? 0 : n - 1) : (hi + step + n) % n, true);
  }

  build(); paintBtn();
  G.dart = { open: open, close: close, isOpen: function () { return !!ov; } };
})();
