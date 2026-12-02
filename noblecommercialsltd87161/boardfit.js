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
  function fitters() {
    var F = (WS.state.settings.fitters || []).filter(function (f) { return !f.inactive && f.status !== 'off' && (f.role || '') !== 'Driver'; });
    var o = order();
    if (!o.length) return F;
    return F.map(function (f, i) { var at = o.indexOf(f.id); return { f: f, k: at < 0 ? 1000 + i : at }; })
      .sort(function (a, b) { return a.k - b.k; }).map(function (x) { return x.f; });
  }
  function moveCol(fid, toFid) {
    var ids = fitters().map(function (f) { return f.id; }), from = ids.indexOf(fid), to = ids.indexOf(toFid);
    if (from < 0 || to < 0 || from === to) return;
    ids.splice(from, 1); ids.splice(to, 0, fid);   // it lands where the other one was
    try { localStorage.setItem(OKEY, JSON.stringify(ids)); } catch (e) { }
    O.render();
    WS.toast((WS.fitter(fid) || {}).name + ' moved. The order is kept on this computer.', 'ok');
  }
  WS.boardMoveFitter = moveCol;
  function live(j) { return j.status !== 'hold' && j.status !== 'cancelled'; }
  function card(j) {
    var v = WS.vehicle(j.vehicleId), o = WS.operator(j.operatorId), p = WS.jobProgress(j);
    var fin = j.status === 'qc' || j.status === 'done', running = (j.clockOns || []).some(function (c) { return !c.end; });
    return '<div class="jcard' + (fin ? ' bf-fin' : '') + '" data-job="' + j.id + '">' +
      '<div class="r1"><span class="rg">' + esc(v ? v.reg : j.type) + '</span>' + O.chip(j.type, 'go') + '</div>' +
      '<div class="op">' + esc(o ? o.name : 'Internal') + '</div>' +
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
        var hrs = list.reduce(function (s, j) { return s + (+j.estHours || 0); }, 0), cap = +f.dayHours || WS.state.settings.dayHours || 8;
        var on = list.filter(function (j) { return (j.clockOns || []).some(function (c) { return c.fitterId === f.id && !c.end; }); })[0];
        return '<div class="bay" data-fit="' + esc(f.id) + '"><div class="bh" data-bfgrip="' + esc(f.id) + '" style="cursor:grab" title="Drag to move ' + esc(f.name) + '\'s column"><div class="t">' + esc(f.name) + '</div>' +
          '<span class="right">' + O.chip(WS.hrs(hrs) + ' of ' + WS.hrs(cap), hrs > cap ? 'bad' : hrs >= cap - 0.5 ? 'warn' : 'ok') + '</span></div>' +
          nowBox(f) + (list.length ? '' : '<div class="muted sm" style="margin:-4px 0 8px">Nothing planned today.</div>') +
          list.map(card).join('') + (list.length ? '' : '<div class="fe">Free today.</div>') + '</div>';
      }).join('') + '</div>';
  }
  function give(jobId, fid) {
    var j = WS.job(jobId); if (!j || (j.fitterId || '') === fid) return;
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
      var grabbed = '';
      document.querySelectorAll('.bf-board .bh[data-bfgrip]').forEach(function (h) { h.addEventListener('pointerdown', function () { grabbed = h.dataset.bfgrip; }); });
      O.dragDrop('.bf-board .bh[data-bfgrip]', '.bf-board .bay', function (x, z) { var g = grabbed; grabbed = ''; if (g && z.dataset.fit) moveCol(g, z.dataset.fit); }, null);
      O.wireGo();
    };
  }
  var boot0 = O.boot;
  O.boot = function () { install(); return boot0.apply(this, arguments); };
})();
