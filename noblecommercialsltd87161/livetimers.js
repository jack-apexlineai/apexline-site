/* Live view timers (George's video, 3 Dec: "Steve's clocked on at the job and you can see his timer. Will's clocked on this
   morning at the clinic and his timer isn't running, so we can see how long he's been on site or been working"). Someone
   who is not on a job but is on a clinic, lunch, waiting on parts, maintenance, other work, or on site with no job now has
   a running timer of how long they have been on that, and everyone clocked on today shows how long they have been on
   site. Reads the day clock only; nothing is saved from here. */
(function () {
  var esc = WS.esc, O = WS.O, W = O.WIRE;
  var WORD = { clinic: 'at the clinic', lunch: 'on lunch', parts: 'waiting on parts', maint: 'on maintenance', other: 'on other work', onsite: 'on site, no job' };
  var css = document.createElement('style');
  css.textContent = '.lv-site{font-size:11.5px;color:var(--muted);margin-top:3px;font-variant-numeric:tabular-nums}.lv-site b{color:var(--ink);font-weight:700}' +
    '.lhead .big.lv-idle{color:var(--muted)}.lhead .big.lv-k-clinic{color:#0f766e}.lhead .big.lv-k-onsite,.lhead .big.lv-k-parts{color:var(--warn)}';
  document.head.appendChild(css);
  function ms(t) { return WS.parse(t).getTime(); }
  function hm(h) { var m = Math.max(0, Math.round(h * 60)); return Math.floor(m / 60) + 'h ' + String(m % 60).padStart(2, '0') + 'm'; }
  function fitters() { var F = WS.state.settings.fitters || []; return WS.fitterSort ? WS.fitterSort(F) : F; }
  function siteText(f) {
    var T = WS.day(0), e = WS.dayEntry ? WS.dayEntry(f, T) : null;
    if (!e || !e.on || !WS.daySplit) return '';
    var h = WS.daySplit(f, T).onSite;
    return e.off ? 'On site <b>' + hm(h) + '</b> today' : 'On site <b>' + hm(h) + '</b>, in at ' + esc(String(e.on).slice(11, 16));
  }
  function dress() {
    var cols = document.querySelectorAll('#view .live > .lcol'), F = fitters();
    if (!cols.length || cols.length !== F.length || !WS.dayStatusOf) return;
    cols.forEach(function (col, i) {
      var f = F[i], ds = WS.dayStatusOf(f), big = col.querySelector('.lhead .big'), ro = col.querySelector('.lhead .ro'), st = col.querySelector('.lhead .st');
      col.dataset.lvfit = f.id;
      if (big && ro && ds && WORD[ds.k] && ds.since && !big.hasAttribute('data-timer')) {
        big.dataset.since = ds.since; big.classList.add('lv-idle', 'lv-k-' + ds.k);
        big.textContent = WS.hms(Date.now() - ms(ds.since));
        ro.textContent = WORD[ds.k];
      }
      var s = siteText(f);
      if (s && st && !col.querySelector('.lv-site')) {
        var d = document.createElement('div'); d.className = 'lv-site'; d.dataset.lvsite = f.id; d.innerHTML = s;
        var pill = col.querySelector('.lhead .dpill');
        (pill || st).insertAdjacentElement('afterend', d);
      }
    });
  }
  var w0 = W.live;
  W.live = function () { var r = w0 ? w0.apply(this, arguments) : null; dress(); return r; };
  /* tick with the job timers: the idle timers every second, time on site each half minute */
  var p0 = O.paintTimers, n = 0;
  O.paintTimers = function () {
    var r = p0 ? p0.apply(this, arguments) : null;
    document.querySelectorAll('#view .lhead .big[data-since]').forEach(function (el) { el.textContent = WS.hms(Date.now() - ms(el.dataset.since)); });
    if (++n % 30 === 0) document.querySelectorAll('#view [data-lvsite]').forEach(function (el) { var f = WS.fitter(el.dataset.lvsite); if (f) { var s = siteText(f); if (s) el.innerHTML = s; } });
    return r;
  };
})();
