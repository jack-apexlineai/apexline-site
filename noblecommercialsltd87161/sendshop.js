/* Send to the workshop (George's video, 2 Dec: a Truckfile job found with Find a job, "we now want to put that into the
   workshop loading and get that in a technician's name. We can't work out how to do that"). They had done it right with
   the Fitter and Date boxes, but nothing said so and that fitter's column was off the bottom of the board.
   So every open job card now says in plain words where the job is, and has one button that puts it on a fitter's list
   for today and then shows it on the board. Installed as the app starts. */
(function () {
  var $ = WS.$, esc = WS.esc, O = WS.O, W = O.WIRE;
  var css = document.createElement('style');
  css.textContent =
    '.ss-bar{display:flex;align-items:center;justify-content:space-between;gap:10px 14px;flex-wrap:wrap;border-radius:11px;padding:11px 13px;margin-bottom:12px;font-size:14px;line-height:1.4}' +
    '.ss-bar.ok{background:var(--ok-l);border:1px solid var(--ok)}.ss-bar.warn{background:var(--warn-l);border:1px solid var(--warn)}' +
    '.ss-bar .ss-t{flex:1 1 220px;min-width:0}.ss-bar .btn{flex:0 0 auto}' +
    '.ss-list{display:grid;gap:8px}' +
    '.ss-f{display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;width:100%;text-align:left;padding:12px 14px;min-height:54px;border:1px solid var(--line);border-radius:11px;background:var(--card);color:var(--ink);font:inherit;cursor:pointer}' +
    '.ss-f:hover,.ss-f:focus-visible{border-color:var(--brand);background:var(--hover)}.ss-f b{font-size:15px}' +
    '.jcard.ss-flash{background:var(--ok-l);outline:3px solid var(--ok);outline-offset:2px;animation:ssPulse 1s ease-in-out 6}' +
    '@keyframes ssPulse{50%{outline-color:transparent}}';
  document.head.appendChild(css);

  function who() { return WS.me && WS.me() ? WS.me().first : 'Office'; }
  function fitters() {
    return (WS.state.settings.fitters || []).filter(function (f) { return !f.inactive && f.status !== 'off' && (f.role || '') !== 'Driver'; });
  }
  function reg(j) { var v = WS.vehicle(j.vehicleId); return v && v.reg ? v.reg : j.no; }
  function runningOn(j) { return (j.clockOns || []).filter(function (c) { return !c.end; })[0]; }
  /* where the job is, in plain words */
  function where(j) {
    var T = WS.day(0), f = WS.fitter(j.fitterId), on = runningOn(j), fo = on ? WS.fitter(on.fitterId) : null;
    if (on) return { cls: 'ok', k: 'now', t: '<b>In the workshop now.</b> ' + esc(fo ? fo.name : 'A fitter') + ' is on it.', show: j.date === T };
    if (j.date === T && f) return { cls: 'ok', k: 'today', t: '<b>In the workshop today.</b> It is on ' + esc(f.name) + '\'s list.', show: true };
    if (j.date === T) return { cls: 'warn', k: 'nofit', t: '<b>Booked for today, but nobody has it yet.</b>', send: 'Send to the workshop' };
    return { cls: 'warn', k: 'notin', t: '<b>Not in the workshop today.</b> ' + (j.date ? 'Booked for ' + esc(WS.dayName(j.date)) + (f ? ' with ' + esc(f.name) : '') + '.' : 'It has no date.'), send: 'Send to the workshop today' };
  }
  function barHtml(j) {
    var w = where(j);
    return '<div class="ss-bar ' + w.cls + '" id="ssBar" data-ss="' + w.k + '"><div class="ss-t">' + w.t + '</div>' +
      (w.send ? '<button type="button" class="btn sm" id="ssSend">' + w.send + '</button>' : '') +
      (w.show ? '<button type="button" class="btn alt sm" id="ssShow">Show on the board</button>' : '') + '</div>';
  }
  function paintBar(j) {
    var old = $('ssBar'), mb = document.querySelector('.modal .mb');
    if (old) old.outerHTML = barHtml(j); else if (mb) mb.insertAdjacentHTML('afterbegin', barHtml(j));
    if ($('ssSend')) $('ssSend').onclick = function () { pickFitter(j); };
    if ($('ssShow')) $('ssShow').onclick = function () { O.closeModal(); showOnBoard(j.id); };
  }

  /* ---------------- the board: bring the job into view and ring it ---------------- */
  var flash = null;
  function ring() {
    if (!flash || Date.now() > flash.until || O.screen !== 'board') return null;
    var el = document.querySelector('#view .jcard[data-job="' + flash.id + '"]');
    if (el) el.classList.add('ss-flash');
    return el;
  }
  function showOnBoard(id) {
    flash = { id: id, until: Date.now() + 6000 };
    if (O.screen !== 'board') O.go('board'); else O.render();
    var el = ring();
    if (el && el.scrollIntoView) el.scrollIntoView({ block: 'center' });
    setTimeout(function () { var x = document.querySelector('.jcard.ss-flash'); if (x) x.classList.remove('ss-flash'); }, 6200);
  }

  /* ---------------- who is doing it ---------------- */
  function pickFitter(j) {
    var T = WS.day(0), F = fitters();
    var rows = F.map(function (f) {
      var hrs = WS.plannedHours(f.id, T), cap = +f.dayHours || WS.state.settings.dayHours || 8;
      var rj = WS.runningJobOf ? WS.runningJobOf(f.id) : null, ds = WS.dayStatusOf ? WS.dayStatusOf(f) : null;
      var doing = rj ? 'On ' + reg(rj) + ' now' : ds ? ds.label : 'Not clocked on';
      return '<button type="button" class="ss-f" data-ssf="' + esc(f.id) + '"><b>' + esc(f.name) + '</b>' +
        '<span class="muted sm">' + esc(doing) + ' · ' + esc(WS.hrs(hrs)) + ' of ' + esc(WS.hrs(cap)) + ' planned today' + (j.fitterId === f.id ? ' · has it now' : '') + '</span></button>';
    }).join('');
    var m = O.modal('Send ' + reg(j) + ' to the workshop', '<div class="muted" style="margin-bottom:12px">Who is doing it? It goes on their list for today and they see it on their phone.</div>' +
      (rows ? '<div class="ss-list">' + rows + '</div>' : '<div class="muted sm">There is nobody to give it to yet. Add your fitters in Team first.</div>'), null, null, '');
    function back() { O.closeModal(); O.jobCard(j.id); }
    m.querySelector('.x').onclick = back;
    m.querySelector('[data-close]').onclick = back;
    m.querySelector('[data-close]').textContent = 'Back';
    m.querySelectorAll('[data-ssf]').forEach(function (b) { b.onclick = function () { send(j, b.dataset.ssf); }; });
  }
  function send(j, fid) {
    var T = WS.day(0), f = WS.fitter(fid), was = j.date;
    if (!f || j.status === 'done' || j.status === 'qc') return;
    if (was !== T) {
      if (j.dateTo && was) j.dateTo = WS.isoAdd(j.dateTo, WS.daysBetween(was, T));   // a job over several days keeps its length
      j.date = T;
      if (j.dateTo && j.dateTo < T) j.dateTo = T;   // never ends before it starts
    }
    if (j.fitterId !== fid || was !== T) {
      var others = WS.dayPlan(fid, T).filter(function (x) { return x.id !== j.id; });
      j.fitterId = fid;
      j.order = others.length ? Math.max.apply(null, others.map(function (x) { return +x.order || 0; })) + 1 : 0;   // last on their list
    }
    WS.audit(j, who(), 'Sent to the workshop: on ' + f.name + '\'s list for today');
    WS.save();
    O.closeModal();
    showOnBoard(j.id);
    WS.toast(reg(j) + ' is on ' + f.name + '\'s list for today.', 'ok');
  }
  O.sendToWorkshop = pickFitter;

  function install() {
    var jc0 = O.jobCard;
    O.jobCard = function (id) {
      var r = jc0.apply(this, arguments), j = WS.job(id);
      if (!j || !document.querySelector('.modal .mb')) return r;
      if (j.status === 'done' || j.status === 'qc' || j.status === 'hold' || j.status === 'cancelled') return r;
      paintBar(j);
      // the Fitter and Date boxes still work as before: the line at the top keeps up with them
      ['jFit', 'jDate'].forEach(function (k) { if ($(k)) $(k).addEventListener('change', function () { if ($('ssBar')) paintBar(j); }); });
      return r;
    };
    var w0 = W.board;
    W.board = function () { var r = w0 ? w0.apply(this, arguments) : null; ring(); return r; };
  }
  var boot0 = O.boot;
  O.boot = function () { install(); return boot0.apply(this, arguments); };
})();
