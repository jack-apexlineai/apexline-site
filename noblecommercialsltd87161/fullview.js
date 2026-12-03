/* Full view (George's video, 3 Dec: "I'm not able to drag the boys around... I need to get it on the screen and it's not
   lining up. There used to be a button on one of the systems we used where you could press it and it would go wide and get
   a full visual"). A Full view button on the Workshop board and the Live view. The page goes edge to edge, the menu steps
   aside and every technician's column is laid out in even rows that fit the width of the screen, with tighter cards, so
   the whole team is in front of you and a name can be dragged straight to where it should go. The choice lasts while you
   move between the board, the Live view and the Day planner; any other screen puts things back. */
(function () {
  var $ = WS.$, O = WS.O, W = O.WIRE;
  var SCREENS = { board: 1, live: 1, planner: 1 }, MIN = { board: 150, live: 165 };
  var css = document.createElement('style');
  css.textContent =
    'html:not([data-menu="wheel"]) body.fv-wide nav.side{display:none}' +
    'body.fv-wide main{max-width:none !important;margin:0 !important;padding:10px 12px 40px !important}' +
    'body.fv-wide .phead{margin-bottom:8px}body.fv-wide .phead .sub{display:none}' +
    'body.fv-wide .bf-tog{margin-bottom:8px}' +
    'body.fv-wide .bf-board,body.fv-wide .live{grid-template-columns:repeat(var(--fvc,6),minmax(0,1fr));gap:8px}' +
    'body.fv-wide .bf-board .bay{padding:8px;min-height:0;min-width:0}' +
    'body.fv-wide .bf-board .bh{margin-bottom:6px;gap:4px;flex-wrap:wrap}body.fv-wide .bf-board .bh .t{font-size:14px;line-height:1.2}' +
    'body.fv-wide .bf-board .bh .chip{font-size:10.5px;padding:1px 6px}' +
    'body.fv-wide .bf-now{padding:6px 8px;margin-bottom:6px}body.fv-wide .bf-now .bf-rg{font-size:15px}body.fv-wide .bf-now.idle .bf-ty{font-size:12.5px}' +
    'body.fv-wide .bf-board .jcard{padding:6px 8px;margin-bottom:6px;font-size:12px}body.fv-wide .bf-board .jcard .r1,body.fv-wide .bf-board .jcard .r2{flex-wrap:wrap;gap:4px}' +
    'body.fv-wide .bf-board .jcard .chip,body.fv-wide .bf-board .jcard .pill{font-size:10.5px;padding:1px 6px}' +
    'body.fv-wide .bf-board .jcard .op{font-size:11px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}' +
    'body.fv-wide .bf-board .fe{padding:6px 0;font-size:11.5px}' +
    'body.fv-wide .live .lcol{min-width:0}body.fv-wide .lhead{padding:8px 9px}body.fv-wide .lhead .n{gap:6px;flex-wrap:wrap}' +
    'body.fv-wide .lhead .av{width:26px;height:26px;font-size:10.5px}body.fv-wide .lhead .nm{font-size:13px;line-height:1.2}' +
    'body.fv-wide .lrow{padding:7px 9px;gap:7px}body.fv-wide .lfoot{padding:6px 9px}' +
    'body.fv-wide .fv-hide{display:none !important}';
  document.head.appendChild(css);

  function on() { return document.body.classList.contains('fv-wide'); }
  /* even rows that fit the width: as few rows as will keep each column wide enough to read */
  function fit() {
    if (!on()) return;
    var grid = document.querySelector('.bf-board') || document.querySelector('#view .live');
    if (!grid) return;
    var n = grid.children.length, w = grid.clientWidth, min = grid.classList.contains('live') ? MIN.live : MIN.board, rows = 1;
    if (!n || !w) return;
    while (rows < n && (w - (Math.ceil(n / rows) - 1) * 8) / Math.ceil(n / rows) < min) rows++;
    grid.style.setProperty('--fvc', Math.ceil(n / rows));
  }
  O.fullViewFit = fit;
  /* in the page only: the browser's own full screen is left to whoever is at the screen */
  function set(v) { document.body.classList.toggle('fv-wide', !!v); }
  O.fullView = function (v) { set(v); if (SCREENS[O.screen]) O.render(); };
  function button() {
    var sp = document.querySelector('#view .phead .sp');
    if (!sp || $('fvBtn')) return;
    var b = document.createElement('button');
    b.type = 'button'; b.id = 'fvBtn'; b.className = 'btn alt' + (O.screen === 'live' ? ' sm' : '');
    b.textContent = on() ? 'Leave full view' : 'Full view';
    b.title = on() ? 'Back to the usual layout' : 'Everyone on one screen, edge to edge';
    b.onclick = function () { O.fullView(!on()); };
    sp.insertBefore(b, sp.firstChild);
  }
  function wrap(name, withButton) {
    var w0 = W[name];
    W[name] = function () {
      var r = w0 ? w0.apply(this, arguments) : null;
      if (withButton) button();
      if (name === 'live') {   // the key to the colours takes a row the team needs
        var lg = document.querySelector('#view .legend'), card = lg && lg.closest('.card');
        if (card) card.classList.toggle('fv-hide', on());
      }
      fit();
      return r;
    };
  }
  function install() { wrap('board', true); wrap('live', true); wrap('planner', false); }
  window.addEventListener('resize', function () { if (on()) fit(); });
  var go0 = O.go;
  O.go = WS.go = function (s) { if (!SCREENS[s] && on()) set(false); return go0.apply(this, arguments); };
  var boot0 = O.boot;
  O.boot = function () { install(); return boot0.apply(this, arguments); };
})();
