/* Workshop Hub login (18 Dec, George, voice note: "I need another access to the system ... called Workshop Hub ... I want
   the boys to be able to log into it if they need to, like to move jobs around").
   A shared office login with the role Workshop Hub (Settings, Team, Add user, Role: Workshop Hub; it ticks "Workshop Hub
   only"). It sees the Day planner, the Workshop board, Live view and the Vehicle calendar, and nothing else: no Home, no
   Settings, no alerts, no money screens. Opening a job shows its own small card, with no prices anywhere: the vehicle, the
   job, its status and work, and Move it (the day, the technician, the bay), saved with the job history line "by Workshop
   Hub". Moving on the planner, the board and the calendar works as for the office. The database already keeps every money
   figure from a login without See money (app.can_read), so none ever reaches that computer. */
(function () {
  var $ = WS.$, esc = WS.esc, O = WS.O; if (!O) return;
  var OK = ['planner', 'board', 'live', 'vcal'];
  WS.isHub = function (u) { u = u || (WS.me && WS.me()); return !!(u && !u.owner && (u.role === 'Workshop Hub' || (u.perms && u.perms.hubOnly))); };
  var css = document.createElement('style');
  css.textContent = 'body.hub-only #wsGear,body.hub-only #wsBell,body.hub-only #wsHome,body.hub-only .askbtn,body.hub-only #wsAsk,body.hub-only .sidefoot,body.hub-only #wLaunch,body.hub-only #wMenu{display:none !important}' +
    '.hub-card .hub-big{font-size:20px;font-weight:800}.hub-card .f .lb{font-size:16px;font-weight:800}';
  document.head.appendChild(css);
  function first() { return OK.filter(function (s) { return !O.NAV || O.NAV.some(function (n) { return n.id === s; }); })[0] || 'planner'; }
  function enter() {
    document.body.classList.add('hub-only');
    if (O.NAV && !O._hubNav) {
      O.NAV = O.NAV.filter(function (n) { return n.g || OK.indexOf(n.id) >= 0; }); O._hubNav = true;
      if (O.buildNav) try { O.buildNav(); } catch (e) { }
    }
  }
  var go0 = O.go;
  O.go = WS.go = function (s) {
    if (WS.isHub()) { enter(); if (OK.indexOf(s) < 0) s = first(); }
    return go0.call(this, s);
  };
  var r0 = O.render;
  O.render = function () {
    if (WS.isHub()) { enter(); if (OK.indexOf(O.screen) < 0) O.screen = first(); }
    return r0.apply(this, arguments);
  };
  // the office has already drawn its first screen by the time this loads: a Hub sign in goes to its own screens now
  if (WS.isHub() && document.getElementById('shell') && !document.getElementById('shell').hidden) { enter(); O.go(OK.indexOf(O.screen) >= 0 ? O.screen : first()); }
  function regOf(j) { var v = WS.vehicle(j.vehicleId); return (v && v.reg) || j.no || 'Job'; }
  /* the Hub's job card: no money, and Move it */
  var jc0 = O.jobCard;
  O.jobCard = function (id) {
    if (!WS.isHub()) return jc0.apply(this, arguments);
    var j = WS.job(id); if (!j) return;
    var v = WS.vehicle(j.vehicleId), op = WS.operator(j.operatorId), st = WS.state.settings;
    var fixed = /^(done|qc|cancelled)$/.test(j.status || '');
    var tasks = (j.tasks || []).filter(function (t) { return t && (t.text || t.desc); });
    var body = '<div class="hub-card"><div class="hub-big">' + esc(regOf(j)) + '</div>' +
      '<div class="muted">' + esc([j.no, j.type, v ? (v.make + ' ' + v.model).trim() : '', op ? op.name : ''].filter(Boolean).join(' · ')) + '</div>' +
      '<div style="margin:8px 0 12px"><span class="pill ' + esc(WS.statusCls ? WS.statusCls(j.status) : '') + '">' + esc(WS.statusLabel ? WS.statusLabel(j.status) : j.status) + '</span></div>' +
      (tasks.length ? '<h3 style="margin:10px 0 6px">The work</h3><ul style="margin:0 0 12px 18px">' + tasks.slice(0, 20).map(function (t) { return '<li>' + esc(t.desc || t.text) + (t.done ? ' (done)' : '') + '</li>'; }).join('') + '</ul>' : '') +
      (fixed ? '<div class="note">This job is ' + esc(WS.statusLabel ? WS.statusLabel(j.status).toLowerCase() : j.status) + ', so it stays where it is.</div>' :
        '<h3 style="margin:14px 0 8px">Move it</h3>' +
        '<div class="row"><label class="f"><span class="lb">Day</span><input class="in" type="date" id="hubDate" value="' + esc(j.date || '') + '" style="font-size:16px"></label>' +
        '<label class="f"><span class="lb">Technician</span><select class="in" id="hubFit" style="font-size:16px"><option value="">Not planned</option>' +
        (st.fitters || []).filter(function (f) { return (f.role || '') !== 'Driver' && !f.left; }).map(function (f) { return '<option value="' + esc(f.id) + '"' + (f.id === j.fitterId ? ' selected' : '') + '>' + esc(f.name) + '</option>'; }).join('') + '</select></label>' +
        '<label class="f"><span class="lb">Bay</span><select class="in" id="hubBay" style="font-size:16px"><option value="">No bay</option>' +
        (st.bays || []).map(function (b) { return '<option' + (b === j.bay ? ' selected' : '') + '>' + esc(b) + '</option>'; }).join('') + '</select></label></div>') + '</div>';
    O.modal(regOf(j) + ' · ' + (j.no || ''), body, fixed ? '' : 'Save', function () {
      var jj = WS.job(id); if (!jj) return;
      if (/^(done|qc|cancelled)$/.test(jj.status || '')) { WS.toast('That job has just been finished. It stays where it is.', 'bad'); O.closeModal(); O.render(); return false; }
      var d = $('hubDate').value, f = $('hubFit').value, b = $('hubBay').value;
      if (!/^\d{4}-\d\d-\d\d$/.test(d)) { WS.toast('Pick the day.', 'bad'); return false; }
      var bits = [];
      if (d !== (jj.date || '')) bits.push('day ' + (jj.date ? WS.dateShort(jj.date) : 'none') + ' to ' + WS.dateShort(d));
      if (f !== (jj.fitterId || '')) bits.push('technician ' + (jj.fitterId && WS.fitter(jj.fitterId) ? WS.fitter(jj.fitterId).name : 'none') + ' to ' + (f && WS.fitter(f) ? WS.fitter(f).name : 'none'));
      if (b !== (jj.bay || '')) bits.push('bay ' + (jj.bay || 'none') + ' to ' + (b || 'none'));
      if (!bits.length) { WS.toast('Nothing changed.', ''); return false; }
      jj.date = d; jj.fitterId = f; jj.bay = b;
      if (b && jj.status === 'booked') jj.status = 'in_bay';
      if (!b && jj.status === 'in_bay') jj.status = 'booked';
      if (f && d) jj.order = WS.dayPlan ? WS.dayPlan(f, d).length : jj.order;
      var u = WS.me && WS.me();
      WS.audit(jj, (u && (u.first ? u.first + (u.last ? ' ' + u.last : '') : u.username)) || 'Workshop Hub', 'Moved: ' + bits.join(', '));
      WS.save(); O.closeModal(); O.render();
      WS.toast(regOf(jj) + ' moved.', 'ok');
      return true;
    }, 'wide');
  };
})();
