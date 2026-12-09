/* Workshop board by fitter (George, 1 Dec: "we don't really work with bays here"). Fitter names across the top, each
   column the jobs planned to that fitter today in running order, with their status and planned hours against the day.
   Drag a job onto a fitter to give it to them (or onto Not given out to take it off them). By bay is still there, one
   tap away, for workshops that use bays; the choice is kept on this device. Installed as the app starts. */
(function () {
  var $ = WS.$, esc = WS.esc, O = WS.O, S = O.SCREENS, W = O.WIRE;
  var DEFAULT = 'fitter', KEY = 'noble:boardBy';
  /* George, 2 Dec: the board opens by technician every time (a By bay tap once was being kept on his Mac). By bay is
     still one tap away for this visit only. */
  var sess = '';
  try { localStorage.removeItem(KEY); } catch (e) { }
  function by() { return sess === 'bay' || sess === 'fitter' ? sess : DEFAULT; }
  function setBy(v) { sess = v; }
  /* George, 2 Dec: from across the office, each technician's column says what they are on and how they are getting on
     against the time allowed: green inside it, amber nearly out of time, red over (the same as the fitter's own bar),
     or where they are when not on a job (lunch, waiting on parts, maintenance, clinic, on site with no job, off) */
  function nowState(j) { var p = WS.jobProgress(j); return { p: p, st: p.state === 'over' ? 'bad' : p.state === 'close' ? 'warn' : 'ok' }; }
  function nowWord(p, st) { return st === 'bad' ? 'over by ' + WS.hhmm(p.over) : WS.hhmm(Math.max(0, p.est - p.actual)) + ' left'; }
  function nowBox(f) {
    var ds = WS.dayStatusOf ? WS.dayStatusOf(f) : null, j = WS.runningJobOf ? WS.runningJobOf(f.id) : null;
    if (j) {
      var v = WS.vehicle(j.vehicleId) || {}, n = nowState(j), p = n.p;
      return '<div class="bf-now ' + n.st + '" data-bfnow="' + n.st + '" data-bfjob="' + esc(j.id) + '"><div class="bf-rg">' + esc(v.reg || j.no) + '</div>' +
        '<div class="bf-ty">' + esc((ds && ds.k === 'assist' ? 'Assisting · ' : '') + j.type) + '</div>' +
        '<div class="bf-bar"><i style="width:' + Math.min(100, p.est ? p.actual / p.est * 100 : 0) + '%"></i></div>' +
        '<div class="bf-hrs"><span class="bf-t">' + WS.hhmm(p.actual) + '</span> of ' + esc(WS.hrs(p.est)) + ' · <b class="bf-w">' + esc(nowWord(p, n.st)) + '</b></div></div>';
    }
    var k = ds ? ds.k : 'off';
    return '<div class="bf-now idle k-' + esc(k) + '" data-bfnow="' + esc(k) + '"><div class="bf-ty">' + esc(ds ? ds.label : 'Not clocked on') + '</div></div>';
  }
  /* the time on the job ticks over while the board is open, without redrawing it (a drag is never interrupted) */
  setInterval(function () {
    document.querySelectorAll('.bf-now[data-bfjob]').forEach(function (el) {
      var j = WS.job(el.dataset.bfjob); if (!j) return;
      var n = nowState(j), t = el.querySelector('.bf-t'), w = el.querySelector('.bf-w'), b = el.querySelector('.bf-bar i');
      if (t) t.textContent = WS.hhmm(n.p.actual);
      if (w) w.textContent = nowWord(n.p, n.st);
      if (b) b.style.width = Math.min(100, n.p.est ? n.p.actual / n.p.est * 100 : 0) + '%';
      el.classList.remove('ok', 'warn', 'bad'); el.classList.add(n.st); el.dataset.bfnow = n.st;
    });
  }, 30000);
  WS.boardByFitter = function () { return by() === 'fitter'; };
  /* 2 Dec: "grab that box and put him here": drag a fitter's name onto another fitter's column and it takes that place.
     The order is kept on this computer; anyone not placed yet follows in the usual order. */
  var OKEY = KEY.replace('boardBy', 'boardOrder');
  function order() { try { var a = JSON.parse(localStorage.getItem(OKEY) || '[]'); return Array.isArray(a) ? a : []; } catch (e) { return []; } }
  /* any list of fitters in the saved order (the board, the Day planner and the Live view all use it) */
  function sortF(F) {
    var o = order();
    if (!o.length) return F.slice();
    return F.map(function (f, i) { var at = o.indexOf(f.id); return { f: f, k: at < 0 ? 1000 + i : at }; })
      .sort(function (a, b) { return a.k - b.k; }).map(function (x) { return x.f; });
  }
  WS.fitterSort = sortF;
  WS.fitterOrderSet = function () { return order().length > 0; };
  function fitters() {
    return sortF((WS.state.settings.fitters || []).filter(function (f) { return !f.inactive && f.status !== 'off' && (f.role || '') !== 'Driver'; }));
  }
  /* put one fitter just before or just after another. Worked out over everyone, so people who are only on the Day planner
     (drivers, the office) keep their place too. */
  function place(fid, toFid, after) {
    var ids = sortF(WS.state.settings.fitters || []).map(function (f) { return f.id; }), was = ids.join(',');
    if (fid === toFid || ids.indexOf(fid) < 0 || ids.indexOf(toFid) < 0) return;
    ids.splice(ids.indexOf(fid), 1);
    ids.splice(ids.indexOf(toFid) + (after ? 1 : 0), 0, fid);
    if (ids.join(',') === was) return;
    try { localStorage.setItem(OKEY, JSON.stringify(ids)); } catch (e) { }
    O.render();
    WS.toast((WS.fitter(fid) || {}).name + ' moved. The order is kept on this computer.', 'ok');
  }
  function moveCol(fid, toFid) {   // it takes the other one's place
    var ids = sortF(WS.state.settings.fitters || []).map(function (f) { return f.id; });
    place(fid, toFid, ids.indexOf(fid) < ids.indexOf(toFid));
  }
  /* drag a fitter's name (Jack, 2 Dec: it worked but was glitchy). A label follows the mouse, the column being moved fades,
     and a green bar on the left or right edge of the column under the mouse shows exactly where it will land. Mouse only:
     a finger scrolls. Nothing redraws under a drag. */
  var dcss = document.createElement('style');
  dcss.textContent = '.bf-ghost{position:fixed;z-index:9999;pointer-events:none;background:var(--ink);color:var(--card);font-weight:700;font-size:14px;padding:8px 14px;border-radius:10px;box-shadow:0 12px 32px rgba(0,0,0,.35);white-space:nowrap}' +
    '.bf-moving{opacity:.4}.bf-insb{box-shadow:-6px 0 0 0 var(--ok) !important}.bf-insa{box-shadow:6px 0 0 0 var(--ok) !important}' +
    '.bf-grab{cursor:grab;-webkit-user-select:none;user-select:none}body.bf-dragging,body.bf-dragging *{cursor:grabbing !important;-webkit-user-select:none !important;user-select:none !important}';
  document.head.appendChild(dcss);
  function colDrag(headSel, colSel, idOf) {
    function cols() { return [].slice.call(document.querySelectorAll(colSel)).filter(function (c) { return !!idOf(c); }); }
    function clear() { cols().forEach(function (c) { c.classList.remove('bf-insb', 'bf-insa'); }); }
    document.querySelectorAll(headSel).forEach(function (h) {
      var col = h.closest(colSel); if (!col || !idOf(col)) return;
      var f = WS.fitter(idOf(col)) || {}, pid = null, sx = 0, sy = 0, lx = 0, ly = 0, raf = 0, moving = false, ghost = null, target = null, after = false;
      /* which column the mouse is over, and which half of it */
      function aim() {
        var el = document.elementFromPoint(lx, ly), c = el && el.closest ? el.closest(colSel) : null;
        clear(); target = null;
        if (c && idOf(c) && c !== col) {
          var r = c.getBoundingClientRect();
          after = lx > r.left + r.width / 2; target = c;
          c.classList.add(after ? 'bf-insa' : 'bf-insb');
        }
      }
      /* held near the top or bottom of the window the page keeps scrolling by itself, so someone on the bottom row can be
         taken up to the top row in one go */
      function edge() {
        raf = 0;
        if (!moving) return;
        var top = 0, dy = 0;
        document.querySelectorAll('.dbar,.topbar').forEach(function (b) { var r = b.getBoundingClientRect(); if (r.height && r.top < 120) top = Math.max(top, r.bottom); });
        if (ly < top + 70) dy = -Math.ceil((top + 70 - ly) / 4); else if (ly > window.innerHeight - 70) dy = Math.ceil((ly - (window.innerHeight - 70)) / 4);
        if (dy) { var y0 = window.scrollY; window.scrollBy(0, Math.max(-22, Math.min(22, dy))); if (window.scrollY !== y0) aim(); }
        raf = requestAnimationFrame(edge);
      }
      h.classList.add('bf-grab'); h.title = 'Drag to move ' + (f.name || 'this fitter');
      function finish(drop) {
        if (pid == null) return;
        try { h.releasePointerCapture(pid); } catch (x) { }
        var t = target, a = after, was = moving;
        pid = null; moving = false; target = null;
        if (raf) { cancelAnimationFrame(raf); raf = 0; }
        if (ghost) { ghost.remove(); ghost = null; }
        col.classList.remove('bf-moving'); clear();
        document.body.classList.remove('bf-dragging');
        if (was) O.dragging = false;
        if (was && drop && t) place(idOf(col), idOf(t), a);
      }
      h.addEventListener('pointerdown', function (e) {
        if (e.pointerType === 'touch' || e.button !== 0 || e.target.closest('button,select,input,a')) return;
        pid = e.pointerId; sx = e.clientX; sy = e.clientY; moving = false;
        try { h.setPointerCapture(pid); } catch (x) { }
      });
      h.addEventListener('pointermove', function (e) {
        if (pid !== e.pointerId) return;
        if (!moving) {
          if (Math.abs(e.clientX - sx) < 6 && Math.abs(e.clientY - sy) < 6) return;
          moving = true; O.dragging = true;
          document.body.classList.add('bf-dragging'); col.classList.add('bf-moving');
          ghost = document.createElement('div'); ghost.className = 'bf-ghost'; ghost.textContent = f.name || 'Fitter';
          document.body.appendChild(ghost);
        }
        e.preventDefault();
        lx = e.clientX; ly = e.clientY;
        ghost.style.left = (lx + 14) + 'px'; ghost.style.top = (ly + 14) + 'px';
        aim();
        if (!raf) raf = requestAnimationFrame(edge);
      });
      h.addEventListener('pointerup', function (e) { if (pid === e.pointerId) finish(true); });
      h.addEventListener('pointercancel', function () { finish(false); });
      h.addEventListener('lostpointercapture', function () { if (moving) finish(false); });
      h.addEventListener('dragstart', function (e) { e.preventDefault(); });
    });
  }
  WS.boardMoveFitter = moveCol;
  function live(j) { return j.status !== 'hold' && j.status !== 'cancelled'; }
  function card(j) {
    var v = WS.vehicle(j.vehicleId), o = WS.operator(j.operatorId), p = WS.jobProgress(j);
    var fin = j.status === 'qc' || j.status === 'done', running = (j.clockOns || []).some(function (c) { return !c.end; });
    return '<div class="jcard' + (fin ? ' bf-fin' : '') + '" data-job="' + j.id + '">' +
      '<div class="r1"><span class="rg">' + (v ? WS.fleetLead(v) : '') + esc(v ? v.reg : j.type) + (v ? WS.fleetTag(v) : '') + '</span>' + O.chip(j.type, 'go') + '</div>' +
      '<div class="op">' + esc(o ? o.name : 'Internal') + '</div>' + (WS.carriedChip(j, WS.day(0)) ? '<div style="margin:3px 0">' + WS.carriedChip(j, WS.day(0)) + '</div>' : '') +
      '<div class="r2">' + (fin ? '<span class="pill ok">Complete</span>' : O.pill(running ? 'On it now' : WS.statusLabel(j.status), running ? 'go' : WS.statusCls(j.status))) +
      '<span class="muted sm">' + (j._planStart != null ? esc(WS.clockHM(j._planStart)) + ' · ' : '') + esc(WS.hrs(j.estHours || 0)) + '</span>' +
      (j.status === 'qc' ? O.chip('QC to pass', 'warn') : p.state === 'over' ? O.chip('over time', 'bad') : '') + '</div></div>';
  }
  function boardHtml() {
    var T = WS.day(0), today = WS.jobsOn(T).filter(live), F = fitters();
    var ids = F.map(function (f) { return f.id; });
    var none = today.filter(function (j) { return (!j.fitterId || ids.indexOf(j.fitterId) < 0) && j.status !== 'done'; });
    return '<div class="board bf-board">' +
      '<div class="bay unassigned" data-fit=""><div class="bh"><div class="t">Not given out</div><span class="right">' + O.chip(none.length + ' jobs') + '</span></div>' +
      none.map(card).join('') + (none.length ? '' : '<div class="fe">Every job has a fitter.</div>') + '</div>' +
      F.map(function (f) {
        var list = WS.dayPlan(f.id, T).filter(live);
        var hrs = list.reduce(function (s, j) { return s + (+j.estHours || 0); }, 0), cap = WS.capOn ? WS.capOn(f, WS.day(0)) : (+f.dayHours || WS.state.settings.dayHours || 8);
        var on = list.filter(function (j) { return (j.clockOns || []).some(function (c) { return c.fitterId === f.id && !c.end; }); })[0];
        return '<div class="bay" data-fit="' + esc(f.id) + '"><div class="bh" data-bfgrip="' + esc(f.id) + '"><div class="t">' + esc(f.name) + '</div>' +
          '<span class="right">' + O.chip(WS.hrs(hrs) + ' of ' + WS.hrs(cap), hrs > cap ? 'bad' : hrs >= cap - 0.5 ? 'warn' : 'ok') + '</span></div>' +
          nowBox(f) + (list.length ? '' : '<div class="muted sm" style="margin:-4px 0 8px">Nothing planned today.</div>') +
          list.map(card).join('') + (list.length ? '' : '<div class="fe">Free today.</div>') + '</div>';
      }).join('') + '</div>';
  }
  function give(jobId, fid) {
    var j = WS.job(jobId); if (!j || (j.fitterId || '') === fid) return;
    if (WS.carriedNow(j)) WS.toToday(j, (WS.me && WS.me() ? WS.me().first : 'Office'));   // carried over: it becomes today's job
    var f = WS.fitter(fid);
    j.fitterId = fid;
    j.order = fid ? WS.dayPlan(fid, j.date || WS.day(0)).length : 99;
    WS.audit(j, (WS.me && WS.me() ? WS.me().first : 'Office'), f ? 'Given to ' + f.name + ' on the board' : 'Taken off the fitter on the board');
    WS.save(); O.render();
    WS.toast(f ? (WS.vehicle(j.vehicleId) || {}).reg + ' given to ' + f.name + '.' : 'Back to Not given out.', 'ok');
  }
  function install() {
    var s0 = S.board, w0 = W.board;
    S.board = function () {
      var h = s0.apply(this, arguments);
      var tog = '<div class="seg bf-tog" role="group" aria-label="Board by"><button type="button" data-bfby="fitter"' + (by() === 'fitter' ? ' class="on"' : '') + '>By fitter</button>' +
        '<button type="button" data-bfby="bay"' + (by() === 'bay' ? ' class="on"' : '') + '>By bay</button></div>';
      var at = h.indexOf('<div class="board">');
      if (by() !== 'fitter') return at > 0 ? h.slice(0, at) + tog + h.slice(at) : h;
      var head = at > 0 ? h.slice(0, at) : h;
      head = head.replace('drag a vehicle into a bay', 'drag a job onto a fitter to give it to them, drag a name to move that fitter');
      return head + tog + boardHtml();
    };
    W.board = function () {
      document.querySelectorAll('[data-bfby]').forEach(function (b) { b.onclick = function () { setBy(b.dataset.bfby); O.render(); }; });
      if (by() !== 'fitter') return w0 ? w0.apply(this, arguments) : null;
      if ($('bdFind')) $('bdFind').onclick = function () { O.findJob(); };
      O.dragDrop('.jcard', '.bay', function (jobId, z) { give(jobId, z.dataset.fit || ''); }, function (jobId) { O.jobCard(jobId); });
      colDrag('.bf-board .bay .bh[data-bfgrip]', '.bf-board .bay', function (c) { return c.dataset.fit || ''; });
      O.wireGo();
    };
  }
  /* the Day planner: the same drag on a fitter's name, the same saved order */
  function installPlanner() {
    var wp0 = W.planner;
    W.planner = function () {
      var r = wp0 ? wp0.apply(this, arguments) : null;
      colDrag('.plan .fcol[data-fitter] .fh', '.plan .fcol', function (c) { return c.dataset.fitter || ''; });
      return r;
    };
  }
  var boot0 = O.boot;
  O.boot = function () { install(); installPlanner(); return boot0.apply(this, arguments); };
})();
