/* A fitter's day, separate from the job clocks (George, 1 Dec): Clock on (on site) when they arrive, then Lunch, Waiting on
   parts, Workshop maintenance or Other (with a note) when they are not on a job, Back to work, and Clock off at the end.
   The time between clocking on and starting a job is the grace time George wants to see.
   Kept on the fitter's own record (f.dayLog, the last 62 days), which their app may write, so it needs no change on the
   server: [{ date, on, off, st: [{ k: 'lunch' | 'parts' | 'maint' | 'other', start, end, note }] }].
   Shared by the fitter app and the office. */
(function () {
  WS.DAY_KINDS = { lunch: 'Lunch', parts: 'Waiting on parts', maint: 'Workshop maintenance', other: 'Other', clinic: 'Clinic', assist: 'Assisting another tech' };
  /* Clinic (George, 2 Dec): a fitter out at a customer's site for the day. They pick the site; the list is editable in Settings. */
  WS.CLINIC_SITES = ['Quick Skips main yard', 'Quick Skips GS yard', 'Quick Skips concrete yard', 'SQS Scratchwood', 'SQS Croydon', 'SQS Ringmere', 'Pallet Network'];
  WS.clinicSites = function () { var s = WS.state && WS.state.settings && WS.state.settings.clinicSites; return Array.isArray(s) && s.length ? s.slice() : WS.CLINIC_SITES.slice(); };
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
    if (job) {
      /* Assisting another tech (George, 2 Dec): their clock is on someone else's job, marked as assisting */
      var ac = (job.clockOns || []).filter(function (c) { return c.fitterId === f.id && !c.end && c.assist; })[0];
      var rg = (WS.vehicle(job.vehicleId) || {}).reg || job.no;
      if (ac) { var ld = WS.fitter && WS.fitter(job.fitterId); return { k: 'assist', label: 'Assisting on ' + rg + (ld && ld.id !== f.id ? ' (' + ld.name.split(' ')[0] + '\'s job)' : ''), since: ac.start, job: job, cls: 'go' }; }
      return { k: 'job', label: 'On ' + rg, since: '', job: job, cls: 'go' };
    }
    if (!e || !e.on) return { k: 'off', label: 'Not clocked on', cls: '' };
    if (e.off) return { k: 'off', label: 'Clocked off ' + String(e.off).slice(11, 16), cls: '' };
    var a = WS.dayActive(e);
    if (a) return { k: a.k, label: (a.k === 'clinic' && a.tr ? (a.tr === 'to' ? 'Travelling to ' : 'Travelling back from ') + (a.note || 'the clinic') : WS.DAY_KINDS[a.k] + (a.note ? ': ' + a.note : '')) + ' since ' + String(a.start).slice(11, 16), since: a.start, cls: a.k === 'lunch' ? '' : a.k === 'clinic' ? 'go' : 'warn' };
    return { k: 'onsite', label: 'On site, no job since ' + String(lastFree(e)).slice(11, 16), since: lastFree(e), cls: 'warn' };
  };
  /* a coloured label for a fitter's column header (Live view, Day planner): where they are when not on a job */
  var PILL = { lunch: 'Lunch', parts: 'Waiting parts', maint: 'Maintenance', other: 'Other', clinic: 'Clinic', onsite: 'Idle, on site with no job', off: '' };
  WS.dayPill = function (f, d) {
    var off = WS.timeOff && WS.timeOff(f.id, d || WS.day(0));
    if (off && WS.offHours(f.id, d || WS.day(0)) > 0) return '<span class="dpill dp-off" data-dpill="timeoff" style="background:var(--warn-l);color:var(--warn)">' + WS.esc(off.kind === 'Holiday' ? 'On holiday' : off.kind === 'Sick' ? 'Off sick' : off.kind === 'College' ? 'At college' : 'Off') + (+off.hours > 0 ? ' ' + off.hours + 'h' : '') + '</span>';
    var ds = WS.dayStatusOf(f); if (!ds || ds.k === 'job' || ds.k === 'assist') return '';
    var e = WS.dayEntry(f, WS.day(0)), a = WS.dayActive(e);
    if (ds.k === 'off') return e && e.off ? '<span class="dpill dp-off" data-dpill="off">Clocked off ' + WS.esc(String(e.off).slice(11, 16)) + '</span>' : '';
    var since = ds.since ? ' since ' + String(ds.since).slice(11, 16) : '';
    return '<span class="dpill dp-' + ds.k + '" data-dpill="' + ds.k + '" title="' + WS.esc(ds.label) + '"><i></i>' + WS.esc(PILL[ds.k] + ((ds.k === 'other' || ds.k === 'clinic') && a && a.note ? ': ' + a.note : '') + since) + '</span>';
  };
  function lastFree(e) {
    var t = e.on;
    (e.away || []).forEach(function (g) { if (g.to > t) t = g.to; });
    (e.st || []).forEach(function (p) { if (p.end && p.end > t) t = p.end; });
    return t;
  }
  /* one day split up, in hours: on site (clock on to clock off, or now), and each status */
  WS.daySplit = function (f, d) {
    var e = WS.dayEntry(f, d), out = { onSite: 0, lunch: 0, parts: 0, maint: 0, other: 0, clinic: 0, clinicFree: 0, assist: 0, on: '', off: '' };
    if (!e || !e.on) return out;
    var end = e.off ? ms(e.off) : (d === WS.day(0) ? Date.now() : ms(d + 'T23:59:00'));
    out.on = e.on; out.off = e.off || '';
    out.onSite = Math.max(0, (end - ms(e.on)) / 3600000);
    out.span = out.onSite;   // first clock on to last clock off: what pay counts (audit 4 Dec, C6: away gaps cost Will 1.95h)
    out.notWorking = 0;   // the gaps the office marked Clocked off (not working) in Mend a day (7 Dec): not paid either
    out.open = !e.off && d < WS.day(0);   // a past day never clocked off: pay waits until it is mended (C11), not counted to 23:59
    (e.away || []).forEach(function (g) { var a = ms(g.from), b = ms(g.to); if (b > a) { out.onSite -= (b - a) / 3600000; if (g.office) { out.span -= (b - a) / 3600000; out.notWorking += (b - a) / 3600000; } } });
    out.span = Math.max(0, out.span);   // clocked off and back on: the gap is not on site
    /* a stretch the office ticked Not paid in Mend a day (Danielle, 9 Dec: paperwork 11:30 to 12:15, "I don't want to pay
       him"): kept on the day as it was, its time off the paid span. Lunch has its own rule; assisting is job time. */
    out.unpaid = 0;
    var iv = [];
    (e.st || []).forEach(function (p) {
      if (!p || !p.unpaid || p.k === 'lunch' || p.k === 'assist' || !p.start) return;
      var a = Math.max(ms(p.start), ms(e.on)), b = Math.min(p.end ? ms(p.end) : end, end);
      if (b > a) iv.push([a, b]);
    });
    /* minutes already off the span are not taken off twice: an office Clocked off (not working) gap, or two Not paid rows
       over the same minutes (review 9 Dec) */
    (e.away || []).forEach(function (g) {
      var ga = ms(g.from), gb = ms(g.to); if (!g.office || !(gb > ga)) return;
      iv = [].concat.apply([], iv.map(function (x) { if (gb <= x[0] || ga >= x[1]) return [x]; var o = []; if (ga > x[0]) o.push([x[0], ga]); if (gb < x[1]) o.push([gb, x[1]]); return o; }));
    });
    iv.sort(function (x, y) { return x[0] - y[0]; });
    var reach = -Infinity;
    iv.forEach(function (x) { var a = Math.max(x[0], reach); if (x[1] > a) out.unpaid += (x[1] - a) / 3600000; reach = Math.max(reach, x[1]); });
    /* Not paid over a recorded lunch (review 9 Dec): those minutes are already off as lunch, so they are counted once.
       out.unpaidLunch is the overlap; the lunch taken off is the lunch rule less it (WS.lunchLess) */
    function merge(L) { var m = []; L.slice().sort(function (x, y) { return x[0] - y[0]; }).forEach(function (x) { var l = m[m.length - 1]; if (l && x[0] <= l[1]) l[1] = Math.max(l[1], x[1]); else m.push([x[0], x[1]]); }); return m; }
    var lr = [];
    (e.st || []).forEach(function (p) { if (!p || p.k !== 'lunch' || !p.start) return; var a = Math.max(ms(p.start), ms(e.on)), b = Math.min(p.end ? ms(p.end) : end, end); if (b > a) lr.push([a, b]); });
    out.unpaidLunch = 0;
    merge(iv).forEach(function (x) { merge(lr).forEach(function (y) { var a = Math.max(x[0], y[0]), b = Math.min(x[1], y[1]); if (b > a) out.unpaidLunch += (b - a) / 3600000; }); });
    out.spanFull = out.span;   // the whole day: the lunch rule goes by this, so Not paid never switches lunch off
    out.span = Math.max(0, out.span - out.unpaid);
    out.onSite = Math.max(0, out.onSite);
    (e.st || []).forEach(function (p) {
      var a = ms(p.start), b = p.end ? ms(p.end) : end;
      if (b > a && p.k !== 'assist' && out[p.k] != null) out[p.k] += (b - a) / 3600000;   // assisting is time on a job: it comes from the clocks
    });
    /* at a clinic, jobs clocked there are on jobs; only the rest of the clinic time is free (it is not idle at the workshop) */
    var clocks = [];
    (WS.state.jobs || []).forEach(function (j) { (j.clockOns || []).forEach(function (c) {
      if (c.fitterId !== f.id || !c.start) return;
      clocks.push([ms(c.start), c.end ? ms(c.end) : end]);
      if (c.assist && String(c.start).slice(0, 10) === d) { var x = (c.end ? ms(c.end) : end) - ms(c.start); if (x > 0) out.assist += x / 3600000; }   // part of the time on jobs, shown apart
    }); });
    (e.st || []).forEach(function (p) {
      if (p.k !== 'clinic') return;
      var a = ms(p.start), b = p.end ? ms(p.end) : end, busy = 0;
      if (b <= a) return;
      clocks.forEach(function (c) { var x = Math.max(a, c[0]), y = Math.min(b, c[1]); if (y > x) busy += y - x; });
      out.clinicFree += Math.max(0, (b - a) - busy) / 3600000;
    });
    Object.keys(out).forEach(function (k) { if (typeof out[k] === 'number') out[k] = Math.round(out[k] * 100) / 100; });
    return out;
  };

  /* The office has the final say on a clock off (8 Dec, after the call with George, Danielle and Lily): at that time everything
     on his day ends. A status or job clock going on past it ends there; one started after it (his iPad, not knowing yet)
     ends where it started, so it counts nothing, and stays on record; a stretch clocked off (not working) after it goes.
     Only his job clocks started that day. Each job touched gets a line in its history (who: the office). Returns
     { st, jobs: [{ id, start }] } of what changed. */
  WS.cutDayAt = function (f, d, at, who, why, until) {
    var t = ms(at), e = WS.dayEntry(f, d), st = [], jobs = [], u = until ? ms(until) : Infinity;
    if (!f || !at || isNaN(t)) return { st: st, jobs: jobs };
    if (e) {
      (e.st || []).forEach(function (p) {
        if (!p || !p.start || ms(p.start) >= u) return;   // started on a fresh Clock on after it: his own
        if (ms(p.start) >= t) { if (p.end !== p.start) { p.end = p.start; st.push(p); } }
        else if (!p.end || ms(p.end) > t) { p.end = at; st.push(p); }
      });
      if (u === Infinity && Array.isArray(e.away) && e.away.some(function (g) { return g && ((g.from && ms(g.from) >= t) || (g.to && ms(g.to) > t)); })) {
        e.away = e.away.filter(function (g) { return g && !(g.from && ms(g.from) >= t); }).map(function (g) { if (g.to && ms(g.to) > t) g.to = at; return g; });
        st.push({ away: true });
      }
    }
    (WS.state.jobs || []).forEach(function (j) {
      var hit = false;
      (j.clockOns || []).forEach(function (c) {
        if (!c || c.fitterId !== f.id || !c.start || String(c.start).slice(0, 10) !== d || ms(c.start) >= u) return;
        if (c.end && ms(c.end) <= t) return;
        c.end = ms(c.start) >= t ? c.start : at; hit = true; jobs.push({ id: j.id, start: c.start });
      });
      if (hit && who && WS.audit) WS.audit(j, who, 'Clock on ended at ' + String(at).slice(11, 16) + ' for ' + f.name + ': clocked off by the office' + (why ? '. Why: ' + why : ''));
    });
    return { st: st, jobs: jobs };
  };
  /* A clock off from the office's Live view (mendtimes.js, 6 Dec) leaves a note on the technician's record:
     f.officeOff[date] = { on, off, by, jobs: [{ id, start }], noLunch, jobsOnly }. His iPad sends his day and his job clocks
     whole, so an iPad out of signal when the office clocked him off can send its older copy back, still going, or clocked off
     later by himself. Every device puts it right from the note: the day goes off at the office's time and everything after it
     ends there (WS.cutDayAt), whatever his iPad did meanwhile. Only a fresh Clock on after the office's clock off (his iPad
     keeps the time away from that clock off, from = the office's time) is his own again; a day the office mended by hand
     (the note goes) is left as it is. jobsOnly: he had clocked off the day himself, only the job clocks were stopped.
     Only the office's devices and his own iPad put it right (review, 7 Dec): another technician's iPad would send his
     job's clocks whole. It runs once when the app opens, and again whenever the data changes. */
  WS.officeOffFix = function () {
    var F = WS.state && WS.state.settings && WS.state.settings.fitters, hit = false;
    if (!Array.isArray(F)) return false;
    var me = window.NB && NB.kind === 'fitter' ? String((NB.me && NB.me.fitter_id) || '') : null;   // a fitter iPad: only its own technician
    var m16 = function (v) { return String(v || '').slice(0, 16); };
    F.forEach(function (f) {
      if (me !== null && (!f || f.id !== me)) return;
      var oo = f && f.officeOff; if (!oo || typeof oo !== 'object') return;
      Object.keys(oo).forEach(function (d) {
        var x = oo[d]; if (!x || !x.off || !x.on) return;
        var e = WS.dayEntry(f, d);
        /* a note written before the final say (v146, 6 to 8 Dec, no ver) keeps its old rule: only a day still open on the same
           clock on, with nothing on it after the clock off, is closed again, and only the job clocks it stopped that are still
           going (review, 8 Dec: the new rule must never re-apply to those days on first load) */
        if (!(x.ver >= 2)) {
          var t0 = ms(x.off);
          if (e && e.on && !e.off && String(e.on) === String(x.on) &&
            !(e.away || []).some(function (g) { return g && g.to && ms(g.to) > t0; }) &&
            !(e.st || []).some(function (p) { return p && p.start && ms(p.start) > t0; })) {
            (e.st || []).forEach(function (p) { if (p && !p.end) p.end = x.off; });
            e.off = x.off; e.at = '';
            if (x.noLunch != null && e.noLunch == null) e.noLunch = x.noLunch;
            hit = true;
          }
          (x.jobs || []).forEach(function (r) {
            var j = r && WS.job ? WS.job(r.id) : null; if (!j) return;
            (j.clockOns || []).forEach(function (c) { if (c && c.fitterId === f.id && !c.end && String(c.start) === String(r.start)) { c.end = x.off; hit = true; } });
          });
          return;
        }
        if (x.jobsOnly) {   // only the job clocks it stopped
          (x.jobs || []).forEach(function (r) {
            var j = r && WS.job ? WS.job(r.id) : null; if (!j) return;
            (j.clockOns || []).forEach(function (c) { if (c && c.fitterId === f.id && String(c.start) === String(r.start) && (!c.end || ms(c.end) > ms(x.off))) { c.end = ms(c.start) >= ms(x.off) ? c.start : x.off; hit = true; } });
          });
          return;
        }
        if (!e || !e.on || String(e.on) !== String(x.on)) return;   // another clock on (mended): not this note's day
        if ((e.away || []).some(function (g) { return g && m16(g.from) === m16(x.off); })) return;   // he clocked on again after it himself
        /* his iPad, out of signal, clocked off later by itself and then on again: what he started from that fresh Clock on is his
           own and is never ended; only what ran between the office's time and it ends, and the time between is clocked off */
        var t = ms(x.off), reOn = (e.away || []).filter(function (g) { return g && g.to && ms(g.to) > t; })
          .reduce(function (m, g) { return !m || ms(g.to) < ms(m) ? g.to : m; }, '');
        var c = WS.cutDayAt(f, d, x.off, 'Office', '', reOn);
        if (c.st.length || c.jobs.length) hit = true;
        if (reOn) {
          // one gap from the office's time to his fresh Clock on, in place of his iPad's own clock off inside it
          var gs = (e.away || []).filter(function (g) { return g && !(g.from && ms(g.from) >= t && g.to && ms(g.to) < ms(reOn)); });
          var g0 = gs.filter(function (g) { return g && g.to === reOn; })[0];
          if (g0 && (!g0.from || ms(g0.from) > t)) { g0.from = x.off; hit = true; }
          if (gs.length !== (e.away || []).length) { e.away = gs; hit = true; }
          if (x.noLunch != null && e.noLunch == null) { e.noLunch = x.noLunch; hit = true; }
          return;
        }
        // never later than his own clock off: a day his iPad clocked off before the office's time keeps its clock off
        if (!e.off || ms(e.off) > t) { e.off = x.off; e.at = ''; hit = true; }
        if (x.noLunch != null && e.noLunch == null) { e.noLunch = x.noLunch; hit = true; }
      });
    });
    return hit;
  };
  /* Clocked off (not working) marked in Mend a day (mendtimes.js, 7 Dec) leaves a note on the technician's record:
     f.officeGaps[date] = { on, gaps, off, wasOff, st }. His iPad, out of signal at the time, can send its older copy of the day
     back without them. Every device puts each missing gap back from the note, when nothing clocked on that copy falls in it.
     A day clocked off at the start of a gap (off at 10, the office then put him back on in the evening) gets the office's
     clock off back too. A day mended again changes or drops the note. The same devices as the office clock off. */
  var told = {};
  function tellGap(f, d, g, p) {
    var k = f.id + '|' + d + '|' + g.from;
    if (told[k] || (window.NB && NB.kind === 'fitter') || !WS.toast) return;
    told[k] = 1;
    var hm = function (t) { return String(t || '').slice(11, 16); };
    WS.toast((f.name || 'A technician') + ', ' + (WS.dateShort ? WS.dateShort(d) : d) + ': the clocked off (not working) ' + hm(g.from) + ' to ' + hm(g.to) +
      ' was not put back, because their iPad sent the day with something clocked inside it (' + hm(p.start) + '). Check the day in Mend a day.', 'warn');
  }
  WS.officeGapsFix = function () {
    var F = WS.state && WS.state.settings && WS.state.settings.fitters, hit = false;
    if (!Array.isArray(F)) return false;
    var me = window.NB && NB.kind === 'fitter' ? String((NB.me && NB.me.fitter_id) || '') : null;
    var m16 = function (t) { return String(t || '').slice(0, 16); };
    F.forEach(function (f) {
      if (me !== null && (!f || f.id !== me)) return;
      var oo = f && f.officeGaps; if (!oo || typeof oo !== 'object') return;
      Object.keys(oo).forEach(function (d) {
        var x = oo[d]; if (!x || !x.on || !Array.isArray(x.gaps) || !x.gaps.length) return;
        var e = WS.dayEntry(f, d); if (!e || m16(e.on) !== m16(x.on)) return;
        var have = (e.away || []).filter(function (g) { return g && g.from && g.to; });
        // an office gap counts as there only when it is still marked office (a stale iPad copy of a gap ticked Not paid has the same times, unmarked)
        var miss = x.gaps.filter(function (g) { return g && g.from && g.to && !have.some(function (h) { return h.office && m16(h.from) === m16(g.from) && m16(h.to) === m16(g.to); }); });
        if (!miss.length) return;
        var put = false, st = e.st || [];
        var later = function (t) { return have.some(function (h) { return ms(h.to) > ms(t); }) || st.some(function (p) { return p && p.start && ms(p.start) >= ms(t); }); };
        // the older copy clocked off where the office put a gap (and nothing after it): the office's clock off comes back too
        if (e.off && x.off && ms(e.off) < ms(x.off) && !later(e.off) && miss.some(function (g) { return m16(g.from) === m16(e.off); })) {
          var cut = e.off;
          e.off = x.off; e.at = '';
          e.st = st.concat((x.st || []).filter(function (p) { return p && p.start && ms(p.start) >= ms(cut); }).map(function (p) { return JSON.parse(JSON.stringify(p)); }))
            .sort(function (p, q) { return String(p.start).localeCompare(String(q.start)); });
          st = e.st; put = true;
        }
        var end = e.off ? ms(e.off) : Infinity, add = [], cur = have.slice();
        miss.forEach(function (g) {
          var a = ms(g.from), b = ms(g.to);
          if (!(a > ms(e.on) && b < end)) return;
          var inSt = st.filter(function (p) { return p && p.start && ms(p.start) < b && (p.end ? ms(p.end) : Infinity) > a; })[0];
          var ov = cur.concat(add).filter(function (h) { return ms(h.from) < b && ms(h.to) > a; });
          if (ov.length && !inSt) {
            /* gaps already there over that time (his iPad's own clock off and on, the whole of it or a short part): one gap, the
               office's, covering both, not paid; the others go */
            var all = ov.concat([g]), h0 = ov[0];
            var f0 = all.reduce(function (m, h) { return ms(h.from) < ms(m) ? h.from : m; }, g.from), t0 = all.reduce(function (m, h) { return ms(h.to) > ms(m) ? h.to : m; }, g.to);
            if (h0.from !== f0 || h0.to !== t0 || !h0.office || ov.length > 1) put = true;
            h0.from = f0; h0.to = t0; h0.office = true;
            ov.slice(1).forEach(function (h) { [cur, add].forEach(function (l) { var i = l.indexOf(h); if (i >= 0) l.splice(i, 1); }); });
            return;
          }
          if (ov.length) ov.forEach(function (h) { if (!h.office) { h.office = true; put = true; } });
          // something clocked inside it on the copy that came back: not put back, and the office is told
          if (inSt) { tellGap(f, d, g, inSt); return; }
          add.push(JSON.parse(JSON.stringify(g)));
        });
        if (put || add.length) {
          e.away = (e.away || []).filter(function (g) { return !(g && g.from && g.to); }).concat(cur, add).sort(function (p, q) { return String(p.from).localeCompare(String(q.from)); });
          put = true;
        }
        if (put) hit = true;
      });
    });
    return hit;
  };
  /* A day mended in the office (Mend a day, Add a day, Remove the day, Move the day; mendtimes.js, 8 Dec) leaves a note on the
     technician's record: f.officeDay[date] = { day: the day as the office left it (null: removed), olds: [the versions the
     office replaced], at, by }. His iPad sends his whole list of days whenever he taps anything; one out of signal when the
     office mended a day still holds the older copy and can send it back over the mend (George, 8 Dec: "office mends must
     never be overwritten by an iPad"). Every device puts the office's day back from the note when the day on the record is
     one of the versions the office replaced. Anything else he did on the day since (his own taps after the mend) is left as
     it is; on a past day that means his iPad sent a day the office never saw, and the office is told to check it.
     The note is a field of its own, so his iPad's older copy of his days never takes the note away (only changed fields are
     sent). The same devices as the office clock off: the office's, and his own iPad. Notes older than 35 days go. */
  WS.dayCanon = function (e) {
    if (!e) return 'none';
    var s = function (v) { return String(v || ''); };
    return JSON.stringify([s(e.on), s(e.off), !!e.noLunch,
      (e.st || []).filter(Boolean).map(function (p) { return [s(p.k), s(p.start), s(p.end), s(p.note), s(p.madeJob)].concat(p.unpaid ? [1] : []); }),
      (e.away || []).filter(Boolean).map(function (g) { return [s(g.from), s(g.to), !!g.office]; })]);
  };
  /* the office has just changed the day on date (was: the day before the change, a copy; undefined when only refreshing) */
  WS.noteOfficeDay = function (f, date, was, by) {
    if (!f || !date) return;
    var all = f.officeDay && typeof f.officeDay === 'object' ? f.officeDay : {}, from = WS.day(-35), keep = {};
    Object.keys(all).forEach(function (d) { if (d >= from && d !== date) keep[d] = all[d]; });
    var x = all[date] || null, e = WS.dayEntry(f, date), olds = x && Array.isArray(x.olds) ? x.olds.slice() : [];
    if (x) olds.push(WS.dayCanon(x.day));
    if (was !== undefined) olds.push(WS.dayCanon(was));
    var now = WS.dayCanon(e);
    olds = olds.filter(function (o, i, l) { return o !== now && l.indexOf(o) === i; }).slice(-6);
    if (!olds.length) { f.officeDay = keep; return; }   // nothing the office replaced: no note needed
    /* base: the day as it was before the office's first mend in this note, so the fields the office set are known (review 8 Dec) */
    var base = x && x.base !== undefined ? x.base : was !== undefined ? (was ? JSON.parse(JSON.stringify(was)) : null) : undefined;
    keep[date] = { day: e ? JSON.parse(JSON.stringify(e)) : null, olds: olds, at: WS.nowStamp(), by: by || (x && x.by) || '' };
    if (base !== undefined) keep[date].base = base;
    f.officeDay = keep;
  };
  /* a day the office changed by other means (Clock off, Made into a job): the note follows it, if there is one; was: the day
     just before that change, so an older copy of it is put right too */
  WS.renoteOfficeDay = function (f, date, was) { if (f && f.officeDay && typeof f.officeDay === 'object' && f.officeDay[date]) WS.noteOfficeDay(f, date, was); };
  var toldDay = {};
  /* what the office set (want against base) put back on e; returns true when anything changed */
  function reMend(e, base, want) {
    var s = function (v) { return String(v || ''); }, ch = false;
    base = base || { st: [], away: [] };
    ['on', 'off'].forEach(function (k) { if (s(base[k]) !== s(want[k]) && s(e[k]) !== s(want[k])) { e[k] = want[k] || ''; if (k === 'off') e.at = ''; ch = true; } });
    if (!!base.noLunch !== !!want.noLunch && !!e.noLunch !== !!want.noLunch) { e.noLunch = want.noLunch; ch = true; }
    [['st', 'start', function (p) { return JSON.stringify([s(p.k), s(p.start), s(p.end), s(p.note), s(p.madeJob)].concat(p.unpaid ? [1] : [])); }],
     ['away', 'from', function (g) { return JSON.stringify([s(g.from), s(g.to), !!g.office]); }]].forEach(function (L) {
      var key = L[0], at = L[1], cn = L[2], m16 = function (v) { return s(v).slice(0, 16); };
      var bs = (base[key] || []).filter(Boolean), ws = (want[key] || []).filter(Boolean), es = (e[key] || []).filter(Boolean);
      var bC = bs.map(cn), wC = ws.map(cn);
      var set = ws.filter(function (p) { return bC.indexOf(cn(p)) < 0; });   // added or changed by the office
      var gone = bs.filter(function (p) { return wC.indexOf(cn(p)) < 0; });   // changed or removed by the office
      if (!set.length && !gone.length) return;
      var goneAt = gone.map(function (p) { return m16(p[at]); }), setAt = set.map(function (p) { return m16(p[at]); });
      var out = es.filter(function (p) { var t = m16(p[at]); return goneAt.indexOf(t) < 0 && setAt.indexOf(t) < 0; })
        .concat(set.map(function (p) { return JSON.parse(JSON.stringify(p)); }))
        .sort(function (p, q) { return s(p[at]).localeCompare(s(q[at])); });
      if (JSON.stringify(out.map(cn)) !== JSON.stringify(es.map(cn))) { e[key] = out; ch = true; }
    });
    return ch;
  }
  /* the latest time on a copy of a day: a tap he made after the mend has a time after it */
  function newestOn(e) {
    var t = 0, add = function (v) { var x = v ? ms(v) : NaN; if (!isNaN(x) && x > t) t = x; };
    if (!e) return 0;
    add(e.on); add(e.off);
    (e.st || []).forEach(function (p) { if (p) { add(p.start); add(p.end); } });
    (e.away || []).forEach(function (g) { if (g) { add(g.from); add(g.to); } });
    return t;
  }
  /* an older copy over the office's mend, not an exact one: every time on it before the mend, and it undoes something the
     office set. Only then is the office asked */
  WS.putBackDue = function (f, d) {
    var x = f && f.officeDay && f.officeDay[d], e = WS.dayEntry(f, d);
    if (!x || !x.day || !e || x.base === undefined || !x.at) return false;
    if (WS.dayCanon(e) === WS.dayCanon(x.day) || (x.olds || []).indexOf(WS.dayCanon(e)) >= 0) return false;
    if (newestOn(e) >= ms(x.at)) return false;   // a tap after the mend: his, it stands
    return reMend(JSON.parse(JSON.stringify(e)), x.base, x.day);
  };
  /* the office's one button: what the office set goes back on the day, once, and the note takes in the copy it replaced */
  WS.putBackMend = function (f, d) {
    if (!WS.putBackDue(f, d)) return false;
    var x = f.officeDay[d], e = WS.dayEntry(f, d), was = JSON.parse(JSON.stringify(e));
    reMend(e, x.base, x.day);
    WS.noteOfficeDay(f, d, was, x.by || '');
    WS.save();
    return true;
  };
  WS.askPutBack = function (f, d) {
    if (window.NB && NB.kind === 'fitter') return;
    var old = document.getElementById('wsAsk'); if (old) old.remove();
    var first = String(f.name || 'Their').split(' ')[0], when = WS.dateShort ? WS.dateShort(d) : d;
    var box = document.createElement('div');
    box.id = 'wsAsk'; box.setAttribute('role', 'alertdialog'); box.setAttribute('data-wsask', f.id + '|' + d);
    box.style.cssText = 'position:fixed;inset:0;z-index:100000;background:rgba(0,0,0,.5);display:flex;align-items:center;justify-content:center;padding:16px';
    box.innerHTML = '<div style="background:#c0262d;color:#fff;max-width:600px;width:100%;padding:26px 24px;border-radius:16px;text-align:center;box-shadow:0 12px 40px rgba(0,0,0,.4)">' +
      '<div style="font-size:26px;font-weight:900;line-height:1.25" data-wsaskt></div>' +
      '<div style="font-size:17px;font-weight:700;margin-top:10px;line-height:1.4">Everything on it is from before your change. Anything he did after your change is never touched.</div>' +
      '<button type="button" data-wsaskyes style="margin-top:20px;background:#fff;color:#111;border:0;border-radius:10px;font-size:20px;font-weight:800;padding:12px 30px;cursor:pointer">Put my change back</button>' +
      '<div><button type="button" data-wsaskno style="margin-top:12px;background:none;color:#fff;border:0;font-size:16px;font-weight:700;text-decoration:underline;cursor:pointer">Leave it as it is</button></div></div>';
    box.querySelector('[data-wsaskt]').textContent = first + '\'s iPad sent an older copy of ' + when + '. Put your change back?';
    document.body.appendChild(box);
    box.querySelector('[data-wsaskyes]').onclick = function () {
      box.remove();
      if (WS.putBackMend(f, d)) WS.toast('Your change to ' + first + '\'s ' + when + ' is back.', 'ok');
      else WS.toast('Nothing to put back: the day has changed since.', '');
      if (window.O && O.render) O.render();
    };
    box.querySelector('[data-wsaskno]').onclick = function () { box.remove(); };
  };
  WS.officeDayFix = function () {
    var F = WS.state && WS.state.settings && WS.state.settings.fitters, hit = false;
    if (!Array.isArray(F)) return false;
    var me = window.NB && NB.kind === 'fitter' ? String((NB.me && NB.me.fitter_id) || '') : null;
    F.forEach(function (f) {
      if (me !== null && (!f || f.id !== me)) return;
      var nn = f && f.officeDay; if (!nn || typeof nn !== 'object') return;
      Object.keys(nn).forEach(function (d) {
        var x = nn[d]; if (!x || !Array.isArray(x.olds)) return;
        var e = WS.dayEntry(f, d), now = WS.dayCanon(e), want = WS.dayCanon(x.day);
        if (now === want) return;
        if (x.olds.indexOf(now) >= 0) {   // an older copy came back over the office's mend: the office's day goes back
          var rest = (f.dayLog || []).filter(function (y) { return y && y.date !== d; });
          if (x.day) rest.push(JSON.parse(JSON.stringify(x.day)));
          f.dayLog = rest.sort(function (a, b) { return String(a.date).localeCompare(String(b.date)); }).slice(-62);
          hit = true;
          return;
        }
        /* something else (third review, 8 Dec: safe by design, never automatic). Anything on his copy timed after the mend is his
           own later tap: it always stands and nothing is asked. A copy with every time on it before the mend that undoes
           something the office set is an older copy: the office is asked, once, with one button (WS.askPutBack); nothing
           changes unless the office presses it. */
        if (me !== null || !WS.putBackDue(f, d)) return;
        var k = f.id + '|' + d + '|' + now;
        if (toldDay[k]) return;
        toldDay[k] = 1;
        WS.askPutBack(f, d);
      });
    });
    return hit;
  };
  var offT = null, offFixing = false;
  function offFixSoon() {
    if (offFixing) return;
    clearTimeout(offT);
    offT = setTimeout(function () {
      offFixing = true;
      try { if (WS.officeDayFix()) { console.warn('office mend put back'); WS.save(); } } catch (x) { console.error('officeDayFix', x); }
      try { if (WS.officeOffFix()) { console.warn('office clock off put back'); WS.save(); } } catch (x) { console.error('officeOffFix', x); }
      try { if (WS.officeGapsFix()) { console.warn('office not working time put back'); WS.save(); } } catch (x) { console.error('officeGapsFix', x); }
      offFixing = false;
    }, 400);
  }
  if (WS.onChange) WS.onChange(offFixSoon);
  offFixSoon();   // once when the app opens

  /* the office: Live view shows where each fitter is when they are not on a job */
  if (WS.O && WS.O.WIRE) {
    var O = WS.O, W = O.WIRE, boot0 = O.boot;
    O.boot = function () {
      /* Settings, owner only: pay hourly fitters from the app's Clock on to Clock off (off unless the owner turns it on) */
      var se0 = O.SCREENS.settings, sw0 = W.settings;
      function owner() { var u = WS.me && WS.me(); return !!(u && u.owner); }
      function clinicCard() {
        return '<div class="card" id="dsClinicCard"><div class="ch"><h2>Clinic sites</h2></div>' +
          '<div class="hint" style="margin-bottom:8px">The sites a fitter picks from when they tap Clinic in the fitter app. One per line. They can also type a site that is not on the list.</div>' +
          '<textarea class="in" id="dsClinic" rows="8" style="width:100%">' + WS.esc(WS.clinicSites().join('\n')) + '</textarea></div>';
      }
      if (se0) O.SCREENS.settings = function () {
        var h = se0.apply(this, arguments) + clinicCard();
        if (!owner()) return h;
        var on = WS.state.settings.payFromAppClock === true;
        return h + '<div class="card" id="dsPayCard"><div class="ch"><h2>Fitters\' day and pay</h2></div>' +
          '<label class="inline" style="gap:10px;align-items:flex-start;cursor:pointer"><input type="checkbox" id="dsPayApp"' + (on ? ' checked' : '') + ' style="width:20px;height:20px;margin-top:2px">' +
          '<span><b>Pay hourly fitters from app clock on to clock off (less lunch)</b><div class="muted sm">Off: Fitter pay and efficiency count the gate clock, or the job clocks, exactly as before. ' +
          'On: on a day with no gate clock, the time from Clock on to Clock off in the fitter app counts as at work, less the lunch they recorded (or half an hour on a day over 6 hours). Only you see this.</div></span></label></div>';
      };
      if (sw0) W.settings = function () {
        var r = sw0.apply(this, arguments), cb = WS.$('dsPayApp'), ta = WS.$('dsClinic');
        if (ta) ta.onchange = function () {
          var seen = {}, l = this.value.split('\n').map(function (x) { return x.trim().slice(0, 60); }).filter(function (x) { var k = x.toLowerCase(); if (!x || seen[k]) return false; seen[k] = 1; return true; });
          WS.state.settings.clinicSites = l;
          WS.save();
          if (!l.length) this.value = WS.clinicSites().join('\n');
          WS.toast(l.length ? 'Clinic sites saved (' + l.length + ').' : 'No sites left, so the standard list is back.', 'ok');
        };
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
          var t = { onSite: 0, lunch: 0, parts: 0, maint: 0, other: 0, clinic: 0, clinicFree: 0, assist: 0, jobs: 0 };
          p.days.forEach(function (d) { var sp = WS.daySplit(f, d); Object.keys(t).forEach(function (k) { if (sp[k]) t[k] += sp[k]; }); });
          var pr = p.rows.filter(function (r) { return r.fitter.id === f.id; })[0]; t.jobs = pr ? (pr.jobTotal != null ? pr.jobTotal : pr.total) : 0;
          t.free = Math.max(0, t.onSite - t.lunch - t.parts - t.maint - t.other - t.clinicFree - t.jobs);
          return { f: f, t: t };
        }).filter(function (x) { return x.t.onSite || x.t.jobs; });
        return h + '<div class="card"><div class="ch"><h2>The week by the fitter app</h2></div>' +
          '<div class="hint" style="margin-bottom:10px">On site is Clock on to Clock off in the fitter app. Grace is on site with no job and no status (arriving, between jobs). Lunch is not idle. Clinic is time out at a customer\'s site; jobs done there count as on jobs.</div>' +
          (rows.length ? '<div class="tablewrap"><table class="tbl fitsm"><thead><tr><th>Fitter</th><th class="num">On site</th><th class="num">On jobs</th><th class="num">Lunch</th><th class="num">Waiting parts</th><th class="num">Maintenance</th><th class="num">Clinic</th><th class="num hide-sm">Other</th><th class="num">Grace</th></tr></thead><tbody>' +
            rows.map(function (x) { var t = x.t, tbl = WS.timeBreakLink ? WS.timeBreakLink(x.f.id, p.days[0], p.days[p.days.length - 1]) : ''; return '<tr' + (tbl ? ' data-tbrow="1" style="cursor:pointer"' : '') + '><td class="b">' + WS.esc(x.f.name) + (tbl ? '<div>' + tbl + '</div>' : '') + '</td><td class="num">' + hr(t.onSite) + '</td><td class="num">' + hr(t.jobs) + (t.assist ? '<div class="muted sm">' + hr(t.assist) + ' assisting</div>' : '') + '</td><td class="num">' + hr(t.lunch) + '</td><td class="num">' + hr(t.parts) + '</td><td class="num">' + hr(t.maint) + '</td><td class="num">' + hr(t.clinic) + '</td><td class="num hide-sm">' + hr(t.other) + '</td><td class="num b">' + hr(t.free) + '</td></tr>'; }).join('') +
            '</tbody></table></div>' : O.empty('Nobody has clocked on in the fitter app this week yet.')) + '</div>';
      };
      // Live view and Day planner draw each fitter's status in their own column header (office.js, WS.dayPill)
      return boot0.apply(this, arguments);
    };
  }
})();
