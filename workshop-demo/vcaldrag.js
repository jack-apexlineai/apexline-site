/* Vehicle calendar: drag a booking, or anything due, onto another day. Mouse: press and drag. Touch tablet or
   phone: press and hold for a moment, then drag (a quick swipe still scrolls). Month, Week and List views.
   - A due item that is not booked yet becomes a booking (a job card) on the day it is dropped on.
   - A booked job moves its date and keeps its job number, customer and history. It goes back to "waiting to be
     planned" on the new day so the day planner can put it on a fitter.
   - Every drop shows a message with Undo.
   - Done, finished (QC), started and past jobs are locked, and nothing moves into the past. The owner and the
     office can override with their own PIN, checked on the server like sign in; every override is logged for the owner.
   Changes go through the normal save, so they reach the database, the other office screens and the fitters' phones. */
(function () {
  var $ = WS.$, esc = WS.esc, O = WS.O, S = O.SCREENS, W = O.WIRE;
  var DUE_TYPE = { nextPmi: 'PMI', annualTest: 'MOT', brakeTest: 'PMI', tacho: 'Service', loler: 'LOLER', serviceDue: 'Service' };   // an MOT is one job (8 Dec)

  function me() { return (WS.me && WS.me()) || {}; }
  function who() { var u = me(); return ((u.first || '') + ' ' + (u.last || '')).trim() || u.username || 'Office'; }
  function canOverride() { var u = me(); return !!(u.id && u.role !== 'Fitter' && u.role !== 'Driver' && !(u.perms && u.perms.fitterOnly)); }
  O.canOverrideLog = function () { var u = me(); return !!(u.owner || (u.perms && u.perms.users)); };

  /* why a job cannot just be dragged, or '' when it can */
  WS.jobLock = function (j) {
    if (!j) return '';
    if (j.status === 'done') return 'done';
    if (j.status === 'qc') return 'finished, waiting for QC';
    if ((j.clockOns || []).length) return 'work has started';
    if (j.date && j.date < WS.day(0)) return 'in the past';
    return '';
  };

  /* from the calendar: the planner keeps the calendar's customer filter (their jobs stand out) until you leave the planner */
  O.openPlanner = function (iso) { O.planDay = WS.daysBetween(WS.day(0), iso); if (O.planOpenDay) O.planOpenDay(iso); O.suggest = null; O.vcal.fromCal = true; O.go('planner'); };
  var go0 = O.go;
  O.go = WS.go = function (s) { if (s !== 'planner' && O.vcal) O.vcal.fromCal = false; return go0.apply(this, arguments); };
  function planCust() { var c = O.vcal && O.vcal.fromCal && O.vcal.cust; return c && WS.operator(c) ? WS.operator(c) : null; }

  /* ---------------- a message with Undo ---------------- */
  function undoToast(msg, undo) {
    var wrap = document.querySelector('.toasts');
    if (!wrap) { wrap = document.createElement('div'); wrap.className = 'toasts'; document.body.appendChild(wrap); }
    var t = document.createElement('div');
    t.className = 'toast ok vundo';
    t.innerHTML = '<div></div><button type="button" class="btn alt sm tundo">Undo</button><button class="x" aria-label="Close">&times;</button>';
    t.firstChild.textContent = msg;
    t.querySelector('.x').onclick = function () { t.remove(); };
    t.querySelector('.tundo').onclick = function () { t.remove(); undo(); };
    wrap.appendChild(t);
    while (wrap.children.length > 3) wrap.removeChild(wrap.firstChild);
    setTimeout(function () { t.remove(); }, 9000);
  }

  /* ---------------- the moves ---------------- */
  var KEEP = ['date', 'dateTo', 'fitterId', 'order', 'status', 'bay', 'tfOverdue'];
  function moveJob(j, to, how) {
    var from = j.date, v = WS.vehicle(j.vehicleId), prev = {};
    KEEP.forEach(function (k) { prev[k] = j[k]; });
    if (j.dateTo && from) j.dateTo = WS.isoAdd(j.dateTo, WS.daysBetween(from, to));
    j.date = to;
    if (!(j.clockOns || []).length && j.status !== 'done' && j.status !== 'qc') {
      if (j.fitterId) { j.fitterId = ''; j.order = 99; }              // back to waiting to be planned on the new day
      if (j.status === 'in_bay') { j.status = 'booked'; j.bay = ''; }
    }
    if (j.tfOverdue && to >= WS.day(0)) j.tfOverdue = false;
    WS.audit(j, who(), 'Moved from ' + WS.dayLabel(from) + ' to ' + WS.dayLabel(to) + ' on the vehicle calendar' + (how ? ' (' + how + ')' : ''));
    WS.save(); O.render();
    var reg = v ? v.reg : j.no;
    undoToast('Moved ' + reg + ' to ' + WS.dayLabel(to), function () {
      var cur = WS.job(j.id); if (!cur) return;
      KEEP.forEach(function (k) { if (prev[k] === undefined) delete cur[k]; else cur[k] = prev[k]; });
      WS.audit(cur, who(), 'Move undone: back to ' + WS.dayLabel(from));
      WS.save(); O.render();
      WS.toast(reg + ' is back on ' + WS.dayLabel(from) + '.', 'ok');
    });
  }

  function openJobFor(vid, type) {
    return WS.state.jobs.filter(function (j) { return j.vehicleId === vid && j.type === type && j.status !== 'done' && j.status !== 'qc' && j.date >= WS.day(0); })
      .sort(function (a, b) { return a.date < b.date ? -1 : 1; })[0] || null;
  }
  function bookDue(vid, key, dueDate, to) {
    var v = WS.vehicle(vid); if (!v) return;
    var times = (WS.state.settings && WS.state.settings.standardTimes) || {};
    var t = DUE_TYPE[key] in times ? DUE_TYPE[key] : (WS.DUE_JOB && WS.DUE_JOB[key]) || 'PMI';
    var already = openJobFor(vid, t);
    if (already) {
      if (already.date === to) { WS.toast(v.reg + ' already has a ' + t + ' booked for ' + WS.dayLabel(to) + '.', 'ok'); return; }
      if (confirm(v.reg + ' already has a ' + t + ' booked for ' + WS.dayLabel(already.date) + ' (' + already.no + '). Move that booking to ' + WS.dayLabel(to) + ' instead?')) moveJob(already, to);
      return;
    }
    var j = {
      id: WS.uid('j'), no: 'JC' + WS.nextNo(WS.state.jobs, 1000), vehicleId: vid, operatorId: v.operatorId, type: t, date: to,
      bay: '', fitterId: '', estHours: WS.stdTime(t), order: 99, priority: 'normal', source: 'Vehicle calendar', status: 'booked',
      tasks: (WS.tasksFor ? WS.tasksFor(t) : (WS.JOB_TASKS[t] || [])).map(function (x, i) { return { id: 't' + i, text: x, done: false }; }),
      notes: (WS.DUE_LONG[key] || key) + ' due ' + WS.dayLabel(dueDate) + '. Booked from the vehicle calendar.',
      parts: [], clockOns: [], photos: [], inspection: null, defects: [], qc: null, invoiceId: '', createdAt: WS.nowStamp(),
      dueKey: key, dueDate: dueDate,
      audit: [{ at: WS.nowStamp(), who: who(), what: 'Booked for ' + WS.dayLabel(to) + ' from the vehicle calendar (' + (WS.DUE_LONG[key] || key) + ' due ' + WS.dayLabel(dueDate) + ')' }]
    };
    WS.state.jobs.push(j);
    WS.save(); O.render();
    undoToast('Booked ' + v.reg + ' ' + (WS.DUE_SHORT[key] || t) + ' for ' + WS.dayLabel(to), function () {
      var cur = WS.job(j.id);
      if (cur && ((cur.clockOns || []).length || cur.fitterId)) { WS.toast(v.reg + ' has been planned or started since, so it stays. Open the job to change it.', 'bad'); return; }
      WS.state.jobs = WS.state.jobs.filter(function (x) { return x.id !== j.id; });
      WS.save(); O.render();
      WS.toast('Booking for ' + v.reg + ' taken off.', 'ok');
    });
  }

  /* DEMO: the PIN is checked against the signed-in person's demo PIN in this browser (the owner and Office: 1234);
     on a live system the server checks it and keeps the log */
  function demoCheck(pin, j, to) {
    return new Promise(function (ok) { setTimeout(ok, 350); }).then(function () {
      var u = me();
      if (!u.pin || String(u.pin) !== pin) return { data: { ok: false, reason: 'That PIN is not right. (Demo: your PIN is on the sign in screen.)' } };
      var v = WS.vehicle(j.vehicleId);
      WS.state.overrides = WS.state.overrides || [];
      WS.state.overrides.push({ id: WS.uid('ov'), at: WS.nowStamp(), by: who(), username: u.username, jobId: j.id, jobNo: j.no, reg: v ? v.reg : '', status: j.status, from: j.date, to: to });
      return { data: { ok: true } };
    });
  }
  /* a locked job: the person types their own PIN, the server checks it and logs the override */
  function override(j, to, why) {
    if (!canOverride()) { WS.toast('That job is locked (' + why + '). Only the owner or the office can override it.', 'bad'); return; }
    var v = WS.vehicle(j.vehicleId);
    var m = O.modal('Override a locked job',
      '<div class="note" style="margin-bottom:12px"><b>' + esc((v ? v.reg + ' · ' : '') + j.no + ' · ' + j.type) + '</b> is locked: ' + esc(why) + '.<br>' +
      'Moving it from ' + esc(WS.dayLabel(j.date)) + ' to ' + esc(WS.dayLabel(to)) + ' is logged with your name for the owner.</div>' +
      '<label class="f"><span class="lb">Your own PIN</span><input class="in" id="ovPin" type="password" inputmode="numeric" maxlength="4" autocomplete="off" style="max-width:140px;letter-spacing:.3em"></label>' +
      '<div class="si-err" id="ovErr" role="alert" style="color:var(--bad);min-height:18px"></div>',
      'Override and move', function () {
        var pin = $('ovPin').value.trim();
        if (!/^\d{4}$/.test(pin)) { $('ovErr').textContent = 'Put in your 4 digit PIN.'; return; }
        var ok = m.querySelector('[data-ok]'); ok.disabled = true; ok.textContent = 'Checking...';
        demoCheck(pin, j, to).then(function (r) {
          var d = r && r.data;
          if (r.error || !d || !d.ok) {
            ok.disabled = false; ok.textContent = 'Override and move';
            $('ovErr').textContent = (d && d.reason) || 'Could not check that just now. Try again.';
            $('ovPin').value = ''; $('ovPin').focus();
            return;
          }
          O.closeModal();
          moveJob(WS.job(j.id) || j, to, 'override by ' + who());
        }).catch(function () {
          ok.disabled = false; ok.textContent = 'Override and move';
          $('ovErr').textContent = 'No signal. Try again when there is.';
        });
      });
    setTimeout(function () { var p = $('ovPin'); if (p) p.focus(); }, 50);
    $('ovPin').onkeydown = function (e) { if (e.key === 'Enter') m.querySelector('[data-ok]').click(); };
  }

  function drop(el, to) {
    var from = el.dataset.vdate, T = WS.day(0);
    var shut = WS.isClosed && WS.isClosed(to);
    if (shut && !confirm(WS.dayLong(to) + ': ' + shut + '. Put it on that day anyway?')) return;
    if (el.dataset.vdrag === 'job') {
      var j = WS.job(el.dataset.vjob); if (!j) return;
      if (j.date === to) return;
      var why = WS.jobLock(j) || (to < T ? 'that day is in the past' : '');
      // a job nobody has started, left on an earlier day, brought forward to today or later: no PIN
      if (why === 'in the past' && to >= T) why = '';
      if (why) { override(j, to, why); return; }
      moveJob(j, to);
      return;
    }
    if (to < T) { WS.toast('Pick today or a day after: a booking cannot go in the past.', 'bad'); return; }
    bookDue(el.dataset.vveh, el.dataset.vkey, from, to);
  }

  /* ---------------- dragging: mouse, touch and pen ---------------- */
  var drag = null, justAt = 0;
  O.vdragJust = function () { return Date.now() - justAt < 450; };
  function targetAt(x, y) {
    var el = document.elementFromPoint(x, y);
    var t = el && el.closest ? el.closest('[data-vday]') : null;
    return t && t.closest('.card.vcal') ? t : null;
  }
  function start() {
    drag.on = true;
    var r = drag.el.getBoundingClientRect();
    var g = drag.el.cloneNode(true);
    g.className += ' vdrag-ghost'; g.removeAttribute('id');
    if (g.tagName === 'TR') {   // a list row travels as a chip
      var reg = drag.el.querySelector('.reg'), what = drag.el.children[1];
      g = document.createElement('div'); g.className = 'vchip vdrag-ghost';
      g.innerHTML = '<b>' + esc(reg ? reg.textContent : '') + '</b><span>' + esc(what ? what.textContent : '') + '</span>';
    }
    g.style.width = Math.min(r.width, 220) + 'px';
    document.body.appendChild(g);
    drag.ghost = g;
    drag.el.classList.add('vdrag-src');
    document.body.classList.add('vdragging');
    if (navigator.vibrate) try { navigator.vibrate(15); } catch (e) { }
    move(drag.x, drag.y);
    tick();
  }
  function move(x, y) {
    drag.x = x; drag.y = y;
    if (!drag.on) return;
    drag.ghost.style.left = x + 'px'; drag.ghost.style.top = y + 'px';
    var t = targetAt(x, y);
    if (t !== drag.over) {
      if (drag.over) drag.over.classList.remove('vdrop');
      drag.over = t;
      if (t && t.dataset.vday !== drag.el.dataset.vdate) t.classList.add('vdrop');
    }
  }
  function tick() {   // scroll the page when the finger or mouse is near the top or bottom
    if (!drag || !drag.on) return;
    var y = drag.y, h = window.innerHeight, sp = y < 70 ? -14 : y > h - 70 ? 14 : 0;
    if (sp) { window.scrollBy(0, sp); move(drag.x, drag.y); }
    var wk = document.querySelector('.vcal-week');   // tablet: the week scrolls sideways
    if (wk && wk.scrollWidth > wk.clientWidth) {
      var wr = wk.getBoundingClientRect();
      if (drag.y >= wr.top && drag.y <= wr.bottom) {
        if (drag.x < wr.left + 40) { wk.scrollLeft -= 12; move(drag.x, drag.y); } else if (drag.x > wr.right - 40) { wk.scrollLeft += 12; move(drag.x, drag.y); }
      }
    }
    var strip = document.querySelector('.vl-strip');
    if (strip) {
      var sr = strip.getBoundingClientRect();
      if (drag.y >= sr.top && drag.y <= sr.bottom) {
        if (drag.x < sr.left + 40) strip.scrollLeft -= 12; else if (drag.x > sr.right - 40) strip.scrollLeft += 12;
      }
    }
    drag.raf = requestAnimationFrame(tick);
  }
  function end(e, cancelled) {
    if (!drag) return;
    var d = drag; drag = null;
    clearTimeout(d.timer);
    cancelAnimationFrame(d.raf);
    document.removeEventListener('pointermove', onMove);
    document.removeEventListener('pointerup', onUp);
    document.removeEventListener('pointercancel', onCancel);
    if (!d.on) return;
    justAt = Date.now();
    if (d.ghost) d.ghost.remove();
    d.el.classList.remove('vdrag-src');
    document.body.classList.remove('vdragging');
    if (d.over) d.over.classList.remove('vdrop');
    if (cancelled || !d.over) return;
    var to = d.over.dataset.vday;
    if (to && to !== d.el.dataset.vdate) drop(d.el, to);
  }
  function onMove(e) {
    if (!drag || e.pointerId !== drag.id) return;
    var dx = e.clientX - drag.sx, dy = e.clientY - drag.sy, far = Math.sqrt(dx * dx + dy * dy);
    if (!drag.on) {
      if (drag.touch) { if (far > 10) end(e, true); return; }   // a swipe: let the page scroll
      if (far > 6) { drag.x = e.clientX; drag.y = e.clientY; start(); }
      return;
    }
    e.preventDefault();
    move(e.clientX, e.clientY);
  }
  function onUp(e) { if (drag && e.pointerId === drag.id) end(e, false); }
  function onCancel(e) { if (drag && e.pointerId === drag.id) end(e, true); }
  function down(e) {
    if (drag || (e.pointerType === 'mouse' && e.button !== 0)) return;
    var el = e.target.closest && e.target.closest('[data-vdrag]');
    if (!el || e.target.closest('[data-vplan]')) return;
    drag = { el: el, id: e.pointerId, sx: e.clientX, sy: e.clientY, x: e.clientX, y: e.clientY, on: false, touch: e.pointerType !== 'mouse' };
    if (drag.touch) drag.timer = setTimeout(function () { if (drag && !drag.on) start(); }, 320);
    document.addEventListener('pointermove', onMove, { passive: false });
    document.addEventListener('pointerup', onUp);
    document.addEventListener('pointercancel', onCancel);
  }
  // once a touch drag has started the page must not scroll under the finger
  document.addEventListener('touchmove', function (e) { if (drag && drag.on) e.preventDefault(); }, { passive: false });
  document.addEventListener('contextmenu', function (e) { if (drag || O.vdragJust()) { var c = e.target.closest && e.target.closest('[data-vdrag]'); if (c) e.preventDefault(); } });
  function pinStrip() {   // List view: the strip of days stays just under the top bar(s)
    var strip = document.querySelector('.vl-strip'); if (!strip) return;
    var tb = document.querySelector('.topbar'), top = 0;
    if (tb && getComputedStyle(tb).position === 'sticky') top = (parseFloat(getComputedStyle(tb).top) || 0) + tb.offsetHeight;
    else { var db = document.querySelector('.dbar'); if (db && getComputedStyle(db).position === 'sticky') top = db.offsetHeight; }
    strip.style.top = top + 'px';
  }
  window.addEventListener('resize', pinStrip);
  O.vdragInit = function (root) {
    pinStrip();
    if (!root || root._vdrag) return;
    root._vdrag = true;
    root.addEventListener('pointerdown', down);
  };

  /* ---------------- the override log, for the owner ---------------- */
  O.overrideLog = function () {
    var list = (WS.state.overrides || []).slice().sort(function (a, b) { return String(b.at).localeCompare(String(a.at)); });
    O.modal('Override log', list.length
      ? '<div class="hint" style="margin-bottom:10px">Every time someone moved a locked job with their own PIN. Nobody can change or delete these.</div>' +
        '<div class="tablewrap"><table class="tbl"><thead><tr><th>When</th><th>Who</th><th>Job</th><th>From</th><th>To</th></tr></thead><tbody>' +
        list.map(function (x) {
          return '<tr><td>' + esc(WS.dateShort(String(x.at).slice(0, 10)) + ' ' + String(x.at).slice(11, 16)) + '</td><td>' + esc(x.by || x.username) + '</td>' +
            '<td>' + esc((x.reg ? x.reg + ' · ' : '') + (x.jobNo || '')) + '<div class="muted sm">was ' + esc(x.status || '') + '</div></td>' +
            '<td>' + esc(x.from ? WS.dayLabel(x.from) : '') + '</td><td>' + esc(x.to ? WS.dayLabel(x.to) : '') + '</td></tr>';
        }).join('') + '</tbody></table></div>'
      : O.empty('No overrides yet.'), null, null, 'wide');
  };

  /* ---------------- the day planner links back ---------------- */
  var sp0 = S.planner, wp0 = W.planner;
  S.planner = function () {
    var h = sp0.apply(this, arguments), o = planCust();
    h = h.replace('<button class="btn" id="pAuto">', '<button class="btn alt sm" id="pVcal">Vehicle calendar</button><button class="btn" id="pAuto">');
    if (o) {
      var note = '<div class="note vfnote" id="pVcf">Showing <b>' + esc(WS.shortName(o.name)) + '</b> from the vehicle calendar: their jobs stand out, everyone else is faded. ' +
        '<button type="button" class="lnk" id="pVcfAll">Show everyone</button></div>', at = h.indexOf('<div class="grid g4"');
      h = at >= 0 ? h.slice(0, at) + note + h.slice(at) : note + h;
    }
    return h;
  };
  W.planner = function () {
    if (wp0) wp0.apply(this, arguments);
    var b = $('pVcal'), o = planCust();
    if (o) document.querySelectorAll('.pjob[data-job]').forEach(function (el) { var j = WS.job(el.dataset.job); if (j && !O.vcalJobOk(j)) el.classList.add('vfdim'); });
    if ($('pVcfAll')) $('pVcfAll').onclick = function () { O.vcalSetCust(''); O.render(); };
    if (b) b.onclick = function () {
      var d = WS.day(O.planDay || 0);
      O.vcal.month = WS.monthStart(d); O.vcal.week = WS.weekStartOf(d);
      O.go('vcal');
    };
  };
})();
