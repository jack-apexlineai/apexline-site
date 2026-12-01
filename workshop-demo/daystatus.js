/* A fitter's day, separate from the job clocks (1 Dec): Clock on (on site) when they arrive, then Lunch, Waiting on
   parts, Workshop maintenance or Other (with a note) when they are not on a job, Back to work, and Clock off at the end.
   The time between clocking on and starting a job is the grace time the owner wants to see.
   Kept on the fitter's own record (f.dayLog, the last 62 days), which their app may write, so it needs no change on the
   server: [{ date, on, off, st: [{ k: 'lunch' | 'parts' | 'maint' | 'other', start, end, note }] }].
   Shared by the fitter app and the office. */
(function () {
  WS.DAY_KINDS = { lunch: 'Lunch', parts: 'Waiting on parts', maint: 'Workshop maintenance', other: 'Other' };
  function ms(s) { return s ? new Date(s).getTime() : Date.now(); }
  WS.dayEntry = function (f, d) { return f ? (f.dayLog || []).filter(function (e) { return e.date === d; })[0] || null : null; };
  WS.dayActive = function (e) { return e ? (e.st || []).filter(function (p) { return !p.end; })[0] || null : null; };
  WS.runningJobOf = function (fid) {
    var hit = null;
    (WS.state.jobs || []).forEach(function (j) { (j.clockOns || []).forEach(function (c) { if (c.fitterId === fid && !c.end) hit = j; }); });
    return hit;
  };
  /* where a fitter is right now: off, on site with no job, on a job, or one of the day statuses */
  WS.dayStatusOf = function (f) {
    var e = WS.dayEntry(f, WS.day(0)), job = f && WS.runningJobOf(f.id);
    if (job) return { k: 'job', label: 'On ' + ((WS.vehicle(job.vehicleId) || {}).reg || job.no), since: '', job: job, cls: 'go' };
    if (!e || !e.on) return { k: 'off', label: 'Not clocked on', cls: '' };
    if (e.off) return { k: 'off', label: 'Clocked off ' + String(e.off).slice(11, 16), cls: '' };
    var a = WS.dayActive(e);
    if (a) return { k: a.k, label: WS.DAY_KINDS[a.k] + (a.note ? ': ' + a.note : '') + ' since ' + String(a.start).slice(11, 16), since: a.start, cls: a.k === 'lunch' ? '' : 'warn' };
    return { k: 'onsite', label: 'On site, no job since ' + String(lastFree(e)).slice(11, 16), since: lastFree(e), cls: 'warn' };
  };
  /* a coloured label for a fitter's column header (Live view, Day planner): where they are when not on a job */
  var PILL = { lunch: 'Lunch', parts: 'Waiting parts', maint: 'Maintenance', other: 'Other', onsite: 'Idle, on site with no job', off: '' };
  WS.dayPill = function (f) {
    var ds = WS.dayStatusOf(f); if (!ds || ds.k === 'job') return '';
    var e = WS.dayEntry(f, WS.day(0)), a = WS.dayActive(e);
    if (ds.k === 'off') return e && e.off ? '<span class="dpill dp-off" data-dpill="off">Clocked off ' + WS.esc(String(e.off).slice(11, 16)) + '</span>' : '';
    var since = ds.since ? ' since ' + String(ds.since).slice(11, 16) : '';
    return '<span class="dpill dp-' + ds.k + '" data-dpill="' + ds.k + '" title="' + WS.esc(ds.label) + '"><i></i>' + WS.esc(PILL[ds.k] + (ds.k === 'other' && a && a.note ? ': ' + a.note : '') + since) + '</span>';
  };
  function lastFree(e) {
    var t = e.on;
    (e.away || []).forEach(function (g) { if (g.to > t) t = g.to; });
    (e.st || []).forEach(function (p) { if (p.end && p.end > t) t = p.end; });
    return t;
  }
  /* one day split up, in hours: on site (clock on to clock off, or now), and each status */
  WS.daySplit = function (f, d) {
    var e = WS.dayEntry(f, d), out = { onSite: 0, lunch: 0, parts: 0, maint: 0, other: 0, on: '', off: '' };
    if (!e || !e.on) return out;
    var end = e.off ? ms(e.off) : (d === WS.day(0) ? Date.now() : ms(d + 'T23:59:00'));
    out.on = e.on; out.off = e.off || '';
    out.onSite = Math.max(0, (end - ms(e.on)) / 3600000);
    (e.away || []).forEach(function (g) { var a = ms(g.from), b = ms(g.to); if (b > a) out.onSite -= (b - a) / 3600000; });   // clocked off and back on: the gap is not on site
    out.onSite = Math.max(0, out.onSite);
    (e.st || []).forEach(function (p) {
      var a = ms(p.start), b = p.end ? ms(p.end) : end;
      if (b > a && out[p.k] != null) out[p.k] += (b - a) / 3600000;
    });
    Object.keys(out).forEach(function (k) { if (typeof out[k] === 'number') out[k] = Math.round(out[k] * 100) / 100; });
    return out;
  };

  /* the office: Live view shows where each fitter is when they are not on a job */
  if (WS.O && WS.O.WIRE) {
    var O = WS.O, W = O.WIRE, boot0 = O.boot;
    O.boot = function () {
      /* Settings, owner only: pay hourly fitters from the app's Clock on to Clock off (off unless the owner turns it on) */
      var se0 = O.SCREENS.settings, sw0 = W.settings;
      function owner() { var u = WS.me && WS.me(); return !!(u && u.owner); }
      if (se0) O.SCREENS.settings = function () {
        var h = se0.apply(this, arguments);
        if (!owner()) return h;
        var on = WS.state.settings.payFromAppClock !== false;   // on in the demo unless switched off
        return h + '<div class="card" id="dsPayCard"><div class="ch"><h2>Fitters\' day and pay</h2></div>' +
          '<label class="inline" style="gap:10px;align-items:flex-start;cursor:pointer"><input type="checkbox" id="dsPayApp"' + (on ? ' checked' : '') + ' style="width:20px;height:20px;margin-top:2px">' +
          '<span><b>Pay hourly fitters from app clock on to clock off (less lunch)</b><div class="muted sm">Off: Fitter pay and efficiency count the gate clock, or the job clocks, exactly as before. ' +
          'On: on a day with no gate clock, the time from Clock on to Clock off in the fitter app counts as at work, less the lunch they recorded (or half an hour on a day over 6 hours). Only you see this.</div></span></label></div>';
      };
      if (sw0) W.settings = function () {
        var r = sw0.apply(this, arguments), cb = WS.$('dsPayApp');
        if (cb) cb.onchange = function () {
          if (!owner()) return;
          WS.state.settings.payFromAppClock = this.checked;
          WS.save();
          WS.toast(this.checked ? 'Pay and efficiency now use the app clock on to clock off on days with no gate clock.' : 'Pay and efficiency are back to the gate clock and job clocks only.', 'ok');
        };
        return r;
      };
      /* Timesheets: the week split the same way as the fitter's day */
      var S = O.SCREENS, ts0 = S.timesheets;
      if (ts0) S.timesheets = function () {
        var h = ts0.apply(this, arguments), p = WS.payroll ? WS.payroll(O.tsWeek || 0) : null;
        if (!p) return h;
        var hr = function (n) { return n ? WS.hrs(n) : '-'; };
        var rows = WS.state.settings.fitters.filter(function (f) { return (f.role || '') !== 'Driver'; }).map(function (f) {
          var t = { onSite: 0, lunch: 0, parts: 0, maint: 0, other: 0, jobs: 0 };
          p.days.forEach(function (d) { var sp = WS.daySplit(f, d); Object.keys(t).forEach(function (k) { if (sp[k]) t[k] += sp[k]; }); });
          var pr = p.rows.filter(function (r) { return r.fitter.id === f.id; })[0]; t.jobs = pr ? pr.total : 0;
          t.free = Math.max(0, t.onSite - t.lunch - t.parts - t.maint - t.other - t.jobs);
          return { f: f, t: t };
        }).filter(function (x) { return x.t.onSite || x.t.jobs; });
        return h + '<div class="card"><div class="ch"><h2>The week by the fitter app</h2></div>' +
          '<div class="hint" style="margin-bottom:10px">On site is Clock on to Clock off in the fitter app. Grace is on site with no job and no status (arriving, between jobs). Lunch is not idle.</div>' +
          (rows.length ? '<div class="tablewrap"><table class="tbl fitsm"><thead><tr><th>Fitter</th><th class="num">On site</th><th class="num">On jobs</th><th class="num">Lunch</th><th class="num">Waiting parts</th><th class="num">Maintenance</th><th class="num hide-sm">Other</th><th class="num">Grace</th></tr></thead><tbody>' +
            rows.map(function (x) { var t = x.t; return '<tr><td class="b">' + WS.esc(x.f.name) + '</td><td class="num">' + hr(t.onSite) + '</td><td class="num">' + hr(t.jobs) + '</td><td class="num">' + hr(t.lunch) + '</td><td class="num">' + hr(t.parts) + '</td><td class="num">' + hr(t.maint) + '</td><td class="num hide-sm">' + hr(t.other) + '</td><td class="num b">' + hr(t.free) + '</td></tr>'; }).join('') +
            '</tbody></table></div>' : O.empty('Nobody has clocked on in the fitter app this week yet.')) + '</div>';
      };
      // Live view and Day planner draw each fitter's status in their own column header (office.js, WS.dayPill)
      return boot0.apply(this, arguments);
    };
  }
})();
