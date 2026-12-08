/* Clock watch (8 Dec, George: "today can we concentrate on getting the clocking system working? This is our only major
   problem"). The clocks themselves reach the office fine; what goes wrong is technicians not on the clock, or on Workshop
   maintenance or Other while they are on a job, and clocks left running overnight. So the office sees it at a glance:
   - Live view, "Not on a job clock": anyone whose iPad is on today (or who has jobs planned) and has not clocked on, anyone on
     Workshop maintenance or Other for 45 minutes, on site with no job and no status for 30 minutes, or no job clocked at all
     2 hours after clocking on. "Tell their iPad" puts a note on his iPad; it says when he has seen it.
   - Live view, "Check these clocks": a job clock left running from an earlier day, running past 12 hours, still running after
     he clocked off, or one that ran over 12 hours in the last week. Nothing is changed by itself: Mend it opens the day, and
     Checked takes it off the list.
   Shared with the fitter app for WS.clockNudgeFor (the note on his iPad). */
(function () {
  var esc = WS.esc;
  var NUDGE_STATUS = 45, NUDGE_IDLE = 30, NUDGE_NOJOB = 120, LONG = 12;
  function ms(s) { var t = s ? new Date(s).getTime() : NaN; return isNaN(t) ? null : t; }
  function mins(a, b) { return Math.round(((b == null ? Date.now() : b) - a) / 60000); }
  function hm(s) { return String(s || '').slice(11, 16); }
  function dur(m) { return WS.hhmm ? WS.hhmm(m / 60) : m + 'm'; }
  function regOf(j) { return ((WS.vehicle(j.vehicleId) || {}).reg) || j.no || 'a job'; }
  function people() {
    var F = (WS.state.settings && WS.state.settings.fitters) || [];
    return F.filter(function (f) { return f && f.id && (f.role || '') !== 'Driver' && !f.left && f.active !== false; });
  }
  function offToday(f, T) { return !!(WS.timeOff && WS.timeOff(f.id, T) && WS.offHours && WS.offHours(f.id, T) > 0); }
  function seenToday(f, T) {
    var at = ''; (f.devices || []).forEach(function (d) { if (d && String(d.at || '').slice(0, 10) === T && String(d.at) > at) at = String(d.at); });
    return at;
  }
  function startMs(T) { var s = String((WS.state.settings || {}).normalFrom || '07:00'); return ms(T + 'T' + (/^\d\d:\d\d$/.test(s) ? s : '07:00') + ':00'); }

  /* who is not on a job clock right now, and why: one row each */
  WS.clockWatch = function (nowMs) {
    var T = WS.day(0), now = nowMs || Date.now(), out = [];
    people().forEach(function (f) {
      if (offToday(f, T)) return;
      var e = WS.dayEntry(f, T), job = WS.runningJobOf(f.id);
      if (job) return;
      var seen = seenToday(f, T), planned = WS.dayPlan ? WS.dayPlan(f.id, T).filter(function (j) { return !/^(done|qc|hold|cancelled)$/.test(j.status); }).length : 0;
      if (!e || !e.on) {
        if ((seen || planned) && now >= startMs(T) + 30 * 60000)
          out.push({ f: f, k: 'none', text: 'Not clocked on' + (seen ? ' (iPad on today, last ' + hm(seen) + ')' : '') + (planned ? ', ' + planned + ' job' + (planned === 1 ? '' : 's') + ' planned' : '') });
        return;
      }
      if (e.off) return;
      var a = WS.dayActive(e);
      if (a && (a.k === 'clinic' || a.k === 'lunch' || a.k === 'parts' || a.k === 'assist')) return;
      if (!a && e.at) return;   // at a clinic site
      if (a && (a.k === 'maint' || a.k === 'other')) {
        var m = mins(ms(a.start), now);
        if (m >= NUDGE_STATUS) out.push({ f: f, k: 'status', text: 'On ' + WS.DAY_KINDS[a.k] + (a.note ? ': ' + a.note : '') + ' for ' + dur(m) });
        return;
      }
      var ds = WS.dayStatusOf(f);
      if (ds && ds.k === 'onsite' && ds.since && mins(ms(ds.since), now) >= NUDGE_IDLE) { out.push({ f: f, k: 'idle', text: 'On site, no job and no status for ' + dur(mins(ms(ds.since), now)) }); return; }
      var any = (WS.state.jobs || []).some(function (j) { return (j.clockOns || []).some(function (c) { return c.fitterId === f.id && String(c.start || '').slice(0, 10) === T; }); });
      if (!any && mins(ms(e.on), now) >= NUDGE_NOJOB) out.push({ f: f, k: 'nojob', text: 'No job clocked today (on site since ' + hm(e.on) + ')' });
    });
    return out;
  };

  /* clocks to check: left on overnight, past 12 hours, still on after clocking off, or a long one this week */
  WS.clockOdd = function (nowMs) {
    var T = WS.day(0), now = nowMs || Date.now(), weekAgo = WS.day(-7), out = [], seen = {};
    var chk = (WS.state.settings && WS.state.settings.clockChecked) || {};
    var F = {}; people().forEach(function (f) { F[f.id] = f; });
    (WS.state.jobs || []).forEach(function (j) {
      (j.clockOns || []).forEach(function (c) {
        var f = c && F[c.fitterId]; if (!f || !c.start) return;
        var d = String(c.start).slice(0, 10); if (d < weekAgo) return;
        var key = j.id + '|' + c.fitterId + '|' + c.start; if (chk[key] || seen[key]) return;
        var s = ms(c.start), e = c.end ? ms(c.end) : null, row = null;
        if (s == null) return;
        if (e == null) {
          var day = WS.dayEntry(f, T);
          if (d < T) row = 'Clock on ' + regOf(j) + ' still running from ' + WS.dayName(d) + ' ' + hm(c.start);
          else if (mins(s, now) >= LONG * 60) row = 'Clock on ' + regOf(j) + ' running ' + dur(mins(s, now)) + ' (since ' + hm(c.start) + ')';
          else if (day && day.off && ms(day.off) > s) row = 'Still clocked on to ' + regOf(j) + ' after clocking off at ' + hm(day.off);
        } else if (e - s >= LONG * 3600000) row = 'Clock on ' + regOf(j) + ' ran ' + dur(mins(s, e)) + ' (' + WS.dateShort(d) + ' ' + hm(c.start) + ' to ' + WS.dateShort(String(c.end).slice(0, 10)) + ' ' + hm(c.end) + ')';
        if (row) { seen[key] = 1; out.push({ f: f, key: key, date: d, job: j, text: row, open: e == null }); }
      });
    });
    return out.sort(function (a, b) { return String(a.date).localeCompare(String(b.date)); });
  };

  /* the note the office put on his iPad: still to be seen, from today */
  WS.clockNudgeFor = function (f) {
    var n = f && f.nudge;
    if (!n || !n.id || !n.at || String(n.at).slice(0, 10) !== WS.day(0) || f.nudgeSeen === n.id) return null;
    // done what it asked already (clocked on, off Maintenance or Other, on a job): the note goes by itself
    var e = WS.dayEntry ? WS.dayEntry(f, WS.day(0)) : null, act = e && WS.dayActive ? WS.dayActive(e) : null;
    if (n.k === 'none' && e && e.on) return null;
    if (n.k === 'status' && !(act && (act.k === 'maint' || act.k === 'other'))) return null;
    if ((n.k === 'idle' || n.k === 'nojob') && WS.runningJobOf && WS.runningJobOf(f.id)) return null;
    return n;
  };

  if (!WS.O || !WS.O.WIRE) return;   // the rest is the office's Live view
  var O = WS.O, S = O.SCREENS, W = O.WIRE;
  function who() { var u = WS.me && WS.me(); return (u && (u.first || u.username)) || 'The office'; }
  function canMend() { return !WS.canMendTimes || WS.canMendTimes(); }
  /* Checked is kept in Settings, which only reach the server for the owner or Manage users (review 8 Dec) */
  function canCheck() { return canMend() && (!(window.NB && NB.canWrite) || !!NB.canWrite('settings', 'main')); }
  function strip() {
    var a = WS.clockWatch(), b = WS.clockOdd();
    if (!a.length && !b.length) return '<div class="card tight cw-ok" id="cwStrip" style="margin-bottom:14px"><b>Clocks:</b> <span class="muted">everyone on site is on a job clock or a status.</span></div>';
    var row = function (x) {
      var n = x.f.nudge, told = n && n.id && String(n.at).slice(0, 10) === WS.day(0) && n.k === x.k ? ' <span class="muted sm">Told ' + esc(hm(n.at)) + (x.f.nudgeSeen === n.id ? ', seen' : ', not seen yet') + '</span>' : '';
      return '<div class="cw-r" data-cwf="' + esc(x.f.id) + '"><div class="m"><b>' + esc(x.f.name) + '</b> <span class="cw-t">' + esc(x.text) + '</span>' + told + '</div>' +
        '<button type="button" class="btn sm" data-cwtell="' + esc(x.f.id) + '" data-cwk="' + esc(x.k) + '">Tell their iPad</button>' +
        (O.techDay ? '<button type="button" class="btn alt sm" data-cwday="' + esc(x.f.id) + '">Their day</button>' : '') + '</div>';
    };
    var odd = function (x) {
      return '<div class="cw-r cw-odd" data-cwkey="' + esc(x.key) + '"><div class="m"><b>' + esc(x.f.name) + '</b> <span class="cw-t">' + esc(x.text) + '</span></div>' +
        (canMend() && WS.mendDay ? '<button type="button" class="btn sm" data-cwmend="' + esc(x.f.id) + '" data-cwd="' + esc(x.date) + '">Mend it</button>' : '') +
        (canCheck() ? '<button type="button" class="btn alt sm" data-cwchk="' + esc(x.key) + '">Checked</button>' : '') + '</div>';
    };
    return '<div class="cw" id="cwStrip">' +
      (a.length ? '<div class="card tight cw-box" id="cwNot"><div class="cw-h"><b>Not on a job clock (' + a.length + ')</b> <span class="muted sm">on site but not clocked on to a job</span></div>' + a.map(row).join('') + '</div>' : '') +
      (b.length ? '<div class="card tight cw-box" id="cwOdd"><div class="cw-h"><b>Check these clocks (' + b.length + ')</b> <span class="muted sm">left on overnight or over 12 hours: nothing is changed by itself</span></div>' + b.map(odd).join('') + '</div>' : '') +
      '</div>';
  }
  function wire() {
    document.querySelectorAll('[data-cwtell]').forEach(function (b) {
      b.onclick = function () {
        var f = WS.fitter(b.dataset.cwtell); if (!f) return;
        var x = WS.clockWatch().filter(function (r) { return r.f.id === f.id; })[0];
        var text = x ? (x.k === 'none' ? 'You are not clocked on. Clock on, then clock on to your job.' : x.k === 'status' ? x.text + '. On a job? Clock on to it.' : 'You are not clocked on to a job. Clock on to the one you are doing.') : 'Clock on to the job you are doing.';
        f.nudge = { id: WS.uid ? WS.uid('n') : String(Date.now()), at: WS.nowStamp(), by: who(), k: x ? x.k : '', text: text };
        WS.save(); WS.toast('Sent to ' + f.name.split(' ')[0] + '\'s iPad.', 'ok'); O.render();
      };
    });
    document.querySelectorAll('[data-cwday]').forEach(function (b) { b.onclick = function () { O.techDay(b.dataset.cwday, WS.day(0)); }; });
    document.querySelectorAll('[data-cwmend]').forEach(function (b) { b.onclick = function () { WS.mendDay(b.dataset.cwmend, b.dataset.cwd); }; });
    document.querySelectorAll('[data-cwchk]').forEach(function (b) {
      b.onclick = function () {
        if (!canCheck()) { WS.toast('Checked is kept in Settings: ask someone with Manage users.', 'bad'); return; }
        var s = WS.state.settings; s.clockChecked = Object.assign({}, s.clockChecked || {});
        Object.keys(s.clockChecked).forEach(function (k) { if (String(k.split('|')[2] || '').slice(0, 10) < WS.day(-14)) delete s.clockChecked[k]; });   // a fortnight is enough
        s.clockChecked[b.dataset.cwchk] = { by: who(), at: WS.nowStamp() };
        WS.save(); WS.toast('Taken off the list.', 'ok'); O.render();
      };
    });
  }
  var css = document.createElement('style');
  css.textContent = '.cw{margin-bottom:14px;display:grid;gap:10px}.cw-box{border-left:3px solid var(--warn)}#cwOdd{border-left-color:var(--bad)}' +
    '.cw-h{margin-bottom:6px}.cw-h b{font-size:19px;font-weight:800}.cw-r{font-size:15px}.cw-r b{font-weight:800}#cwNot .cw-h b{color:var(--warn)}#cwOdd .cw-h b{color:var(--bad)}.cw-ok b{font-size:15px}.cw-r{display:flex;align-items:center;gap:8px;flex-wrap:wrap;padding:6px 0;border-top:1px solid var(--line)}' +
    '.cw-r .m{flex:1 1 260px;min-width:0}.cw-t{color:var(--ink)}';
  document.head.appendChild(css);
  /* office3.js has already run O.boot() by the time this loads (as devices.js), so wrap the Live view straight away */
  var s0 = S.live, w0 = W.live;
  if (s0) S.live = function () {
    var h = s0.apply(this, arguments), at = h.indexOf('<div class="grid g4"');
    return at > 0 ? h.slice(0, at) + strip() + h.slice(at) : h + strip();
  };
  W.live = function () { var r = w0 ? w0.apply(this, arguments) : null; wire(); return r; };
  if (/^#?live$/.test(String(location.hash || '').replace(/[?].*/, '')) && O.render) try { O.render(); } catch (e) {}
})();
