/* Where a technician's time went (George, 8 Dec, on a call: "HUGE discrepancies between time clocked into the system and
   time actually spent on jobs. Be able to click into each fitter and see the breakdown of where the fitters spent their
   time"). On Fitter pay and Timesheets a fitter's row opens, for the same dates, read only:
     - Clocked in: every minute between Clock on and Clock off, and on the gate clock, plus any job or status time outside
       them, each minute counted once;
     - each minute goes to one thing, in this order: a job clock (Assisting when it is assisting), then Lunch, Waiting on
       parts, Workshop maintenance, Other, Clinic; a minute on site with none of them is UNACCOUNTED (clocked in, no status,
       no job). So the parts always add up to the clocked total;
     - on jobs per job and reg, clinic per site, Other per note with its times, the unaccounted stretches with their times;
     - day by day underneath, and a flag on a day over 24 hours, a day or clock running overnight, or a day never clocked off.
   Hours only, no money. Who can open it: the owner and anyone with See money. Installed as the app starts. */
(function () {
  var $ = WS.$, esc = WS.esc, O = WS.O;
  var KINDS = [['job', 'On jobs'], ['assist', 'Assisting'], ['lunch', 'Lunch'], ['parts', 'Waiting on parts'], ['maint', 'Workshop maintenance'], ['other', 'Other'], ['clinic', 'Clinic'], ['none', 'Unaccounted']];
  var NAME = {}; KINDS.forEach(function (k) { NAME[k[0]] = k[1]; });
  var ST_ORDER = ['lunch', 'parts', 'maint', 'other', 'clinic'];
  function ms(s) { return s ? new Date(s).getTime() : NaN; }
  function r2(n) { return Math.round((+n || 0) * 100) / 100; }
  function hm(t) { var d = new Date(t); return ('0' + d.getHours()).slice(-2) + ':' + ('0' + d.getMinutes()).slice(-2); }
  function isoOf(t) { var d = new Date(t); return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }
  function addDays(iso, n) { var d = WS.parse(iso); d.setDate(d.getDate() + n); return WS.iso(d); }
  function pct(a, b) { return b > 0 ? Math.round(a / b * 100) : 0; }
  WS.timeBreakOk = function () { return !!((WS.isOwner && WS.isOwner()) || (WS.can && WS.can('money')) || !WS.can); };

  /* one day: { date, on, off, total, by: { job, assist, ... none }, jobs: { id: { job, h, assist } }, sites, notes, gaps, flags } */
  WS.timeBreakDay = function (f, d) {
    var st = WS.state, now = Date.now(), e = WS.dayEntry ? WS.dayEntry(f, d) : null, today = d === WS.day(0);
    var win = [], segs = [], flags = [], out = { date: d, on: '', off: '', total: 0, by: {}, jobs: {}, sites: {}, sitesNp: {}, unpaid: 0, notes: [], gaps: [], flags: flags, clocks: [], mends: [] };
    KINDS.forEach(function (k) { out.by[k[0]] = 0; });
    var dayEnd = today ? now : ms(d + 'T23:59:00');
    if (e && e.on) {
      var a = ms(e.on), b = e.off ? ms(e.off) : dayEnd;
      out.on = e.on; out.off = e.off || '';
      if (!e.off && !today) flags.push('Never clocked off: counted to 23:59');
      if (!e.off && today) flags.push('Still clocked on now');
      if (e.off && isoOf(b) !== d) flags.push('Clock off is the next day (overnight): ' + WS.dateShort(isoOf(b)) + ' ' + hm(b));
      var cuts = (e.away || []).map(function (g) { return [ms(g.from), ms(g.to)]; }).filter(function (g) { return g[1] > g[0]; }).sort(function (x, y) { return x[0] - y[0]; });
      var s0 = a;
      cuts.forEach(function (g) { if (g[0] > s0) win.push([s0, Math.min(g[0], b)]); s0 = Math.max(s0, g[1]); });
      if (b > s0) win.push([s0, b]);
    }
    // the gate clock too (pay counts it first): a minute inside either is clocked in, counted once
    (st.dayClocks || []).forEach(function (c) {
      if (c.fitterId !== f.id || c.date !== d || !c.start) return;
      var a2 = ms(c.start), b2 = c.end ? ms(c.end) : Math.min(now, a2 + ((st.settings.dayHours || 8) + 0.5) * 3600000);
      if (b2 > a2) { win.push([a2, b2]); if (!e || !e.on) { if (!out.on || c.start < out.on) out.on = c.start; if (c.end && c.end > out.off) out.off = c.end; } }
      if (c.end && isoOf(b2) !== d) flags.push('Gate clock off is the next day (overnight)');
    });
    // job clocks started this day (as pay counts them)
    (st.jobs || []).forEach(function (j) {
      (j.clockOns || []).forEach(function (c, ci) {
        if (c.fitterId !== f.id || !c.start || String(c.start).slice(0, 10) !== d) return;
        var a3 = ms(c.start), b3 = c.end ? ms(c.end) : (today ? now : dayEnd);
        if (!(b3 > a3)) return;
        var v = WS.vehicle(j.vehicleId) || {}, lab = (v.reg || j.no) + ' ' + hm(a3) + ' to ' + hm(b3);
        /* taken off this day's pay by the office (already in another day): listed, not counted (8 Dec) */
        var np0 = WS.clockNoPay ? WS.clockNoPay(j, c) : null;
        if (np0) { out.clocks.push({ jid: j.id, i: ci, np: true, text: 'Not counted in pay (already in another day): ' + lab + ', by ' + (np0.by || 'the office') }); return; }
        // a 2 to 5 minute clock: often a job signed off late, the work already in another day (Danielle, 8 Dec)
        if (c.end && b3 - a3 < 5 * 60000) out.clocks.push({ jid: j.id, i: ci, np: false, text: 'A job clock under 5 minutes: ' + lab + ' (' + WS.dur((b3 - a3) / 3600000) + '). Signed off late? If the work is already in another day, don\'t count it in pay' });
        if (!c.end && !today) flags.push('A job clock on ' + (v.reg || j.no) + ' was never stopped: counted to 23:59');
        if (c.end && isoOf(b3) !== d) flags.push('A job clock on ' + (v.reg || j.no) + ' ran overnight, ' + hm(a3) + ' to ' + WS.dateShort(isoOf(b3)) + ' ' + hm(b3));
        else if ((b3 - a3) / 3600000 > 12) flags.push('A job clock on ' + (v.reg || j.no) + ' ran ' + WS.dur((b3 - a3) / 3600000));
        segs.push({ t: c.assist ? 'assist' : 'job', a: a3, b: b3, j: j, reg: v.reg || '' });
      });
    });
    // the statuses (assisting comes from its job clock)
    if (e) (e.st || []).forEach(function (p, i) {
      if (!p || ST_ORDER.indexOf(p.k) < 0 || !p.start) return;
      var a4 = ms(p.start), b4 = p.end ? ms(p.end) : (out.off ? ms(out.off) : dayEnd);
      if (b4 > a4) segs.push({ t: p.k, a: a4, b: b4, p: p, i: i });
    });
    // every edge, then each stretch between two edges goes to one thing
    var pts = [];
    win.forEach(function (w) { pts.push(w[0], w[1]); });
    segs.forEach(function (s) { pts.push(s.a, s.b); });
    pts = pts.filter(function (x) { return isFinite(x); }).sort(function (x, y) { return x - y; });
    var noteAt = {}, gap = null;
    for (var n = 0; n + 1 < pts.length; n++) {
      var x = pts[n], y = pts[n + 1]; if (!(y > x)) continue;
      var mid = (x + y) / 2, h = (y - x) / 3600000;
      var inWin = win.some(function (w) { return mid > w[0] && mid < w[1]; });
      var on = segs.filter(function (s) { return mid > s.a && mid < s.b; });
      var jobs = on.filter(function (s) { return s.t === 'job' || s.t === 'assist'; });
      if (!inWin && !on.length) { gap = null; continue; }
      out.total += h;
      if (jobs.length) {
        jobs.forEach(function (s) {   // two job clocks at once: the time is shared, never counted twice
          var share = h / jobs.length, k = s.j.id;
          out.by[s.t] += share;
          var J = out.jobs[k] || (out.jobs[k] = { job: s.j, reg: s.reg, h: 0, assist: 0 });
          J.h += share; if (s.t === 'assist') J.assist += share;
        });
        gap = null; continue;
      }
      var stx = null;
      ST_ORDER.some(function (k) { stx = on.filter(function (s) { return s.t === k; })[0] || null; return !!stx; });
      if (stx) {
        out.by[stx.t] += h; gap = null;
        if (stx.p && stx.p.unpaid && stx.t !== 'lunch') out.unpaid += h;   // ticked Not paid by the office: never offered as worked time (review 9 Dec)
        if (stx.t === 'clinic') { var site = String(stx.p.note || 'Site not given'); out.sites[site] = (out.sites[site] || 0) + h; if (stx.p.unpaid) out.sitesNp[site] = (out.sitesNp[site] || 0) + h; }
        if (stx.t === 'other') {
          var nk = stx.i;
          if (!noteAt[nk]) { noteAt[nk] = { note: String(stx.p.note || '').trim() || 'No note given', from: stx.p.start, to: stx.p.end || '', h: 0, unpaid: !!stx.p.unpaid }; out.notes.push(noteAt[nk]); }
          noteAt[nk].h += h;
        }
        continue;
      }
      out.by.none += h;
      if (gap && gap.b === x) { gap.b = y; gap.h += h; } else { gap = { a: x, b: y, h: h }; out.gaps.push(gap); }
    }
    if (out.total > 24) flags.unshift('Over 24 hours in one day (' + WS.dur(out.total) + ')');
    else if (out.total > 12) flags.unshift('Over 12 hours in one day (' + WS.dur(out.total) + ')');
    /* changed in the office (Mend a day, Clock off, Made into a job): who, when, the old and new times and why, so the office
       can check it and put it right itself (8 Dec: Aaron's Sun 6 Dec, 04:00 to 21:00, mended by George) */
    (f.timeEdits || []).forEach(function (x) {
      if (!x || x.date !== d || /^Paid hours approv/.test(String(x.what || ''))) return;
      out.mends.push(x);
      flags.push('Changed in the office by ' + (x.by || 'the office') + ', ' + (WS.whenUK ? WS.whenUK(x.at) : x.at) + ': ' + x.what);
    });
    out.total = r2(out.total); out.unpaid = r2(out.unpaid);
    Object.keys(out.by).forEach(function (k) { out.by[k] = r2(out.by[k]); });
    return out;
  };

  /* the period: the days, then the totals, the jobs, the sites, the notes and the stretches with nothing on */
  WS.timeBreak = function (f, from, to) {
    var days = [], t = { total: 0, by: {}, jobs: {}, sites: {}, sitesNp: {}, notes: [], gaps: [], flags: [], clocks: [] };
    KINDS.forEach(function (k) { t.by[k[0]] = 0; });
    for (var d = from; d <= to; d = addDays(d, 1)) {
      var x = WS.timeBreakDay(f, d);
      if (!x.total && !x.flags.length && !x.clocks.length) continue;
      days.push(x);
      t.total += x.total;
      Object.keys(x.by).forEach(function (k) { t.by[k] += x.by[k]; });
      Object.keys(x.jobs).forEach(function (k) { var a = x.jobs[k], b = t.jobs[k] || (t.jobs[k] = { job: a.job, reg: a.reg, h: 0, assist: 0 }); b.h += a.h; b.assist += a.assist; });
      Object.keys(x.sites).forEach(function (k) { t.sites[k] = (t.sites[k] || 0) + x.sites[k]; });
      Object.keys(x.sitesNp || {}).forEach(function (k) { t.sitesNp[k] = (t.sitesNp[k] || 0) + x.sitesNp[k]; });
      x.notes.forEach(function (o) { t.notes.push(Object.assign({ date: d }, o)); });
      x.gaps.forEach(function (g) { t.gaps.push({ date: d, a: g.a, b: g.b, h: g.h }); });
      x.flags.forEach(function (m) { t.flags.push({ date: d, text: m }); });
      x.clocks.forEach(function (c) { t.clocks.push(Object.assign({ date: d }, c)); });
    }
    t.total = r2(t.total);
    Object.keys(t.by).forEach(function (k) { t.by[k] = r2(t.by[k]); });
    return { fitter: f, from: from, to: to, days: days, t: t };
  };

  function bar(h, tot, col) { return '<div class="tb-bar" style="height:8px;border-radius:5px;background:var(--soft,#eee);margin-top:5px"><i style="display:block;height:8px;border-radius:5px;width:' + Math.min(100, pct(h, tot)) + '%;background:' + col + '"></i></div>'; }
  function item(k, h, tot, detail) {
    var bad = k === 'none', col = k === 'job' || k === 'assist' ? 'var(--ok)' : bad ? 'var(--bad)' : 'var(--warn)';
    return '<div class="tb-row" data-tbk="' + k + '" style="padding:11px 0;border-bottom:1px solid var(--line)">' +
      '<div style="display:flex;align-items:baseline;gap:10px;flex-wrap:wrap"><span style="font-size:19px;font-weight:800' + (bad && h > 0 ? ';color:var(--bad)' : '') + '">' + esc(bad ? 'UNACCOUNTED' : NAME[k]) + '</span>' +
      '<span style="margin-left:auto;font-size:19px;font-weight:800" data-tbh="' + k + '">' + WS.dur(h) + '</span>' +
      '<span class="muted" style="font-size:15px;font-weight:700;min-width:48px;text-align:right" data-tbp="' + k + '">' + pct(h, tot) + '%</span></div>' +
      (bad ? '<div class="muted sm">Clocked in, with no job and no status (Lunch, Waiting on parts, Maintenance, Other or Clinic).</div>' : '') +
      bar(h, tot, col) + (detail || '') + '</div>';
  }
  function list(rows) { return rows.length ? '<div class="tb-det" style="margin-top:8px;display:grid;gap:4px">' + rows.join('') + '</div>' : ''; }
  function line(l, r, attr) { return '<div style="display:flex;gap:10px;font-size:15px"' + (attr || '') + '><span>' + l + '</span><span style="margin-left:auto;font-weight:700;white-space:nowrap">' + r + '</span></div>'; }
  function dayHead(d) { return WS.dow3 ? WS.dow3(d) + ' ' + WS.dateShort(d) : WS.dateShort(d); }

  /* the Paid cell of a day: the hours pay uses, approved or not, and Approve (8 Dec: the office has the final say on paid hours) */
  function workedOf(x) { return r2(['job', 'assist', 'clinic', 'other', 'maint', 'parts'].reduce(function (s, k) { return s + (x.by[k] || 0); }, 0)); }
  function paidCell(f, x) {
    var ap = WS.payApproved && WS.payApproved(f, x.date), sp = WS.daySplit ? WS.daySplit(f, x.date) : {}, open = sp.open && !ap;
    var h = WS.dayPaidHours(f, x.date), raw = WS.dayPaidHoursRaw ? WS.dayPaidHoursRaw(f, x.date) : h;
    return '<td data-tbpaidday="' + esc(x.date) + '"><div style="font-size:17px;font-weight:900">' + (open ? '<span style="color:var(--bad)">Held: not clocked off</span>' : esc(WS.dur(h))) + '</div>' +
      (ap ? '<div class="sm" style="color:var(--ok,#0f7b3a);font-weight:800" data-tbappr="yes">' + esc(WS.payApprovedText(ap)) + '</div>' +
          (ap.basis != null && Math.abs(r2(raw) - r2(ap.basis)) > 0.01 ? '<div class="sm" style="color:var(--bad);font-weight:800">The clocks changed since: now ' + esc(WS.dur(raw)) + '</div>' : '')
        : '<div class="sm" style="color:var(--bad);font-weight:800" data-tbappr="no">Not approved</div>') +
      (WS.canApprovePay && WS.canApprovePay() ? '<button type="button" class="btn alt sm" style="margin-top:4px" data-tbapprove="' + esc(x.date) + '">' + (ap ? 'Change' : 'Approve paid hours') + '</button>' : '') + '</td>';
  }
  /* how Fitter pay makes up the money from these hours (Danielle, 8 Dec: "he could have left that clock running and I'm going
     to pay him 31 hours overtime"): basic, what is past the normal day and whether it is added. Money only for the owner. */
  function payMakeUp(B) {
    if (!WS.fitterPay) return '';
    var p = null; try { p = WS.fitterPay(B.from, B.to); } catch (e) { return ''; }
    var r = p && p.rows.filter(function (x) { return x.fitter.id === B.fitter.id; })[0]; if (!r) return '';
    var own = !!(WS.isOwner && WS.isOwner()), m = function (v) { return own && WS.money ? ' = ' + WS.money(v) : ''; };
    var rate = own && r.pay && r.pay.rate ? ' x ' + (WS.money ? WS.money(r.pay.rate) : r.pay.rate) + (r.pay.type === 'day' ? ' a day' : ' an hour') : '';
    var unapproved = B.days.filter(function (x) { return x.total > 0 && !(WS.payApproved && WS.payApproved(B.fitter, x.date)); }).length;
    return '<div class="card tight" id="tbPay" style="margin-bottom:14px;border:2px solid var(--line)"><h3 style="margin:0 0 8px">How Fitter pay makes up these hours</h3>' +
      '<div style="display:grid;gap:6px;font-size:16px">' +
      '<div><b>Paid hours: ' + esc(WS.dur(r.hours)) + '</b> <span class="muted sm">(each day: the clocked day less unpaid lunch, or the job clocks if more, or the hours the office approved)</span></div>' +
      (r.auto ? '<div><b>On the daily rules:</b> basic ' + esc(WS.dur(r.basicHours)) + ', overtime ' + esc(WS.dur(r.otHours)) + ' worked out by the rules, weekend ' + esc(WS.dur(r.weekendHours || 0)) + '.</div>'
        : '<div><b>Basic: ' + esc(WS.dur(r.basicHours)) + '</b>' + esc(rate) + esc(m(r.basic)) + ' <span class="muted sm">' + (r.noOt ? '(every hour he works, at the normal rate)' : '(up to ' + esc(WS.dur(r.otAfter)) + ' a day)') + '</span></div>' +
          (r.noOt ? '<div data-tbnoot style="font-weight:800">No overtime: every hour at the normal rate</div>' : '') +
          (r.noOt ? '' : '<div data-tbover style="font-weight:800;color:' + (r.over && !r.otHours ? 'var(--bad)' : 'inherit') + '">' + (r.over ? esc(WS.dur(r.over)) + ' past ' + esc(WS.dur(r.otAfter)) + ' a day, ' + (r.otHours ? 'overtime added: ' + esc(WS.dur(r.otHours)) + esc(m(r.otPay)) : 'not added') : 'Nothing past ' + esc(WS.dur(r.otAfter)) + ' a day') + '</div>') +
          (r.noOt ? '' : '<div class="sm">On Fitter pay, <b>Add</b> puts the hours past the normal day in as overtime at the overtime rate. It does not lock or finalise anything: you can change it or take it off again any time before you send pay.</div>')) +
      (unapproved ? '<div style="font-weight:800;color:var(--bad)">' + unapproved + ' day' + (unapproved === 1 ? '' : 's') + ' with hours not approved yet (Paid column below).</div>' : '') +
      '</div></div>';
  }
  WS.timeBreakHtml = function (B, paid) {
    var t = B.t, tot = t.total, onJobs = r2(t.by.job + t.by.assist), off = r2(tot - onJobs);
    var jobs = Object.keys(t.jobs).map(function (k) { return t.jobs[k]; }).sort(function (a, b) { return b.h - a.h; });
    var det = {
      job: list(jobs.filter(function (J) { return J.h - J.assist > 0.004; }).map(function (J) { return line('<b>' + esc(J.reg || '') + '</b> ' + esc(J.job.no || '') + ' <span class="muted sm">' + esc(J.job.type || '') + '</span>', WS.dur(J.h - J.assist), ' data-tbjob="' + esc(J.job.id) + '"'); })),
      assist: list(jobs.filter(function (J) { return J.assist > 0.004; }).map(function (J) { return line('Assisting on <b>' + esc(J.reg || '') + '</b> ' + esc(J.job.no || ''), WS.dur(J.assist)); })),
      clinic: list(Object.keys(t.sites).sort(function (a, b) { return t.sites[b] - t.sites[a]; }).map(function (s) { return line(esc(s) + (t.sitesNp[s] ? ' <b style="color:var(--bad)" data-tbsitenp="1">not paid (office) ' + esc(WS.dur(t.sitesNp[s])) + '</b>' : ''), WS.dur(t.sites[s]), ' data-tbsite="1"'); })),
      other: list(t.notes.slice().sort(function (a, b) { return b.h - a.h; }).map(function (o) {
        return line('<b>' + esc(o.note) + '</b>' + (o.unpaid ? ' <b style="color:var(--bad)">not paid (office)</b>' : '') + ' <span class="muted sm">' + esc(dayHead(o.from ? isoOf(ms(o.from)) : o.date)) + ', ' + esc(hm(ms(o.from))) + ' to ' + esc(o.to ? hm(ms(o.to)) : 'not ended') + '</span>', WS.dur(o.h), ' data-tbnote="1"'); })),
      none: list(t.gaps.filter(function (g) { return g.h >= 1 / 60; }).sort(function (a, b) { return b.h - a.h; }).slice(0, 25).map(function (g) {
        return line(esc(dayHead(isoOf(g.a))) + ', ' + esc(hm(g.a)) + ' to ' + (isoOf(g.b) !== isoOf(g.a) ? esc(dayHead(isoOf(g.b))) + ' ' : '') + esc(hm(g.b)), WS.dur(g.h), ' data-tbgap="1"'); }))   // its own date (after midnight on an overnight day)
    };
    var nonJob = ['none', 'other', 'lunch', 'maint', 'parts', 'clinic'].filter(function (k) { return t.by[k] > 0; }).sort(function (a, b) { return t.by[b] - t.by[a]; });
    var tile = function (l, v, sub, col, attr) { return '<div class="k" style="background:var(--soft);border-radius:11px;padding:12px 14px"' + (attr || '') + '><div class="muted sm">' + l + '</div><div style="font-size:26px;font-weight:800' + (col ? ';color:' + col : '') + '">' + v + '</div>' + (sub ? '<div class="muted sm">' + sub + '</div>' : '') + '</div>'; };
    var cols = ['job', 'assist', 'clinic', 'other', 'maint', 'parts', 'lunch', 'none'];
    return '<div class="tbreak" id="tbBody">' +
      '<div class="muted sm" style="margin-bottom:10px">' + esc(WS.dateUK(B.from)) + ' to ' + esc(WS.dateUK(B.to)) + ' · read only, straight from the clocks</div>' +
      (t.flags.length || t.clocks.length ? '<div class="flagbox" id="tbFlags" style="margin-bottom:12px"><b style="font-size:17px">Check ' + (t.flags.length + t.clocks.length > 1 ? 'these ' + (t.flags.length + t.clocks.length) : 'this') + ':</b>' +
        t.flags.map(function (x) { return '<div style="font-weight:700;margin-top:4px" data-tbflag="' + esc(x.date) + '">' + esc(dayHead(x.date)) + ': ' + esc(x.text) + '</div>'; }).join('') +
        t.clocks.map(function (x) {
          return '<div style="font-weight:700;margin-top:6px" data-tbclock="' + esc(x.jid) + '|' + x.i + '"' + (x.np ? ' data-tbnp="1"' : '') + '>' + esc(dayHead(x.date)) + ': ' + esc(x.text) +
            (WS.toggleNoPay && WS.canMendTimes && WS.canMendTimes() ? ' <button type="button" class="btn alt sm" data-tbnopay="' + esc(x.jid) + '" data-tbi="' + x.i + '">' + (x.np ? 'Count it in pay again' : 'Don\'t count this in pay') + '</button>' : '') + '</div>';
        }).join('') + '</div>' : '') +
      payMakeUp(B) +
      '<div class="grid g3" style="margin-bottom:14px">' +
      tile('Clocked in', '<span data-tbtot>' + WS.dur(tot) + '</span>', paid != null && paid !== '' ? 'Fitter pay counts ' + esc(WS.dur(+paid)) : 'every minute clocked, counted once') +
      tile('On jobs', WS.dur(onJobs) + ' <span style="font-size:18px">' + pct(onJobs, tot) + '%</span>', t.by.assist ? WS.dur(t.by.assist) + ' of it assisting' : '', 'var(--ok)', ' data-tbjobs') +
      tile('Not on a job', WS.dur(off) + ' <span style="font-size:18px">' + pct(off, tot) + '%</span>', t.by.none ? '<b style="color:var(--bad)">' + WS.dur(t.by.none) + ' unaccounted</b>' : 'nothing unaccounted', off > 0 ? 'var(--bad)' : '', ' data-tboff') +
      '</div>' +
      (tot ? item('job', t.by.job, tot, det.job) + (t.by.assist ? item('assist', t.by.assist, tot, det.assist) : '') +
        (nonJob.length ? '<h3 style="margin:16px 0 0;font-size:16px">Not on a job, biggest first</h3>' + nonJob.map(function (k) { return item(k, t.by[k], tot, det[k]); }).join('') : '')
        : '<div class="hint">Nothing clocked by ' + esc(B.fitter.name) + ' in these dates.</div>') +
      (B.days.length ? '<h3 style="margin:18px 0 8px">Day by day</h3><div class="tablewrap scroller"><table class="tbl" id="tbDays"><thead><tr><th>Day</th><th>On / off</th><th class="num">Clocked</th>' +
        cols.map(function (k) { return '<th class="num">' + esc(k === 'none' ? 'Unaccounted' : NAME[k]) + '</th>'; }).join('') + (WS.dayPaidHours ? '<th style="min-width:200px">Paid</th>' : '') + '</tr></thead><tbody>' +
        B.days.map(function (x) {
          return '<tr data-tbday="' + esc(x.date) + '"' + (x.flags.length ? ' style="background:var(--badbg,#fdecec)"' : '') + '><td class="b" style="min-width:190px">' + esc(dayHead(x.date)) +
            (x.flags.length ? '<div class="sm" style="color:var(--bad);font-weight:700">' + esc(x.flags.join('. ')) + '</div>' : '') + '</td>' +
            '<td class="sm" style="white-space:nowrap">' + (x.on ? esc(hm(ms(x.on))) + ' to ' + (x.off ? (isoOf(ms(x.off)) !== x.date ? '<b style="color:var(--bad)">' + esc(WS.dateShort(isoOf(ms(x.off)))) + ' ' + esc(hm(ms(x.off))) + '</b>' : esc(hm(ms(x.off)))) : '<b style="color:var(--bad)">not off</b>') : '<span class="muted">job clocks only</span>') + '</td>' +
            '<td class="num b">' + WS.dur(x.total) + '</td>' +
            cols.map(function (k) { var h = x.by[k]; return '<td class="num' + (k === 'none' && h > 0 ? ' b" style="color:var(--bad)' : '') + '">' + (h > 0 ? WS.dur(h) + '<div class="muted sm">' + pct(h, x.total) + '%</div>' : '<span class="muted">-</span>') + '</td>'; }).join('') +
            (WS.dayPaidHours ? paidCell(B.fitter, x) : '') + '</tr>';
        }).join('') + '</tbody></table></div>' : '') +
      '<div class="hint" style="margin-top:10px">Each minute counts once: a job clock first, then Lunch, Waiting on parts, Maintenance, Other and Clinic. Unaccounted is clocked in with none of them on. ' +
      'Fitter pay takes the unpaid lunch off and pays the job clocks if they come to more, so its hours can differ from Clocked in.</div></div>';
  };

  /* back: the week it was opened from, when one day of it is opened (Danielle, 8 Dec: a day row opens that day) */
  WS.openTimeBreak = function (fid, from, to, paid, back) {
    if (!WS.timeBreakOk()) { WS.toast('Only the owner, or someone with See money, can open this.', 'bad'); return; }
    var f = WS.fitter(fid); if (!f || !from || !to) return;
    var B = WS.timeBreak(f, from, to);
    WS._tbLast = [fid, from, to, paid];
    WS._tbBack = back || null;
    O.modal('Where ' + f.name + '\'s time went' + (from === to ? ', ' + (WS.dow3 ? WS.dow3(from) + ' ' : '') + WS.dateShort(from) : ''), WS.timeBreakHtml(B, paid), null, null, 'wide',
      (back ? '<button class="btn alt" id="tbBack">&lsaquo; Back to the week</button>' : '') + '<button class="btn alt" id="tbPrint">Print</button>');
    var pb = $('tbPrint'); if (pb) pb.onclick = function () { O.printModal(); };
    var bb = $('tbBack'); if (bb) bb.onclick = function () { WS.openTimeBreak(back[0], back[1], back[2], back[3]); };
    if (from !== to) document.querySelectorAll('#tbDays tr[data-tbday]').forEach(function (tr) { tr.style.cursor = 'pointer'; tr.title = 'Open this day'; });
  };
  WS.timeBreakLink = function (fid, from, to, paid) {
    if (!WS.timeBreakOk()) return '';
    return '<button type="button" class="lnk tb-open" style="font-weight:700;margin-top:3px" data-tbf="' + esc(fid) + '" data-tbfrom="' + esc(from) + '" data-tbto="' + esc(to) + '"' +
      (paid != null ? ' data-tbpaid="' + esc(String(paid)) + '"' : '') + '>Where the time went ›</button>' + WS.timeChecksHtml(fid, from, to);
  };
  /* under each fitter on Fitter pay, Timesheets and the week (8 Dec: the office must see long or odd days at a glance): in red,
     days over 12 hours, days changed in the office (who and when), days still open, short job clocks, days not approved */
  WS.timeChecks = function (fid, from, to) {
    var f = WS.fitter(fid), out = []; if (!f || !from || !to) return out;
    var notOk = 0, today = WS.day(0);
    for (var d = from; d <= to; d = addDays(d, 1)) {
      var x = WS.timeBreakDay(f, d), dh = dayHead(d);
      if (x.total > 12) out.push(dh + ' ' + WS.dur(x.total));
      if (x.on && !x.off && d < today) out.push(dh + ' never clocked off');
      if (x.mends.length) { var m = x.mends[x.mends.length - 1]; out.push(dh + ' changed by ' + (m.by || 'the office') + ' ' + (WS.whenUK ? WS.whenUK(m.at) : '')); }
      var sh = x.clocks.filter(function (c) { return !c.np; }).length; if (sh) out.push(dh + ' ' + sh + ' job clock' + (sh === 1 ? '' : 's') + ' under 5 min');
      if (x.total > 0 && d < today && WS.payApproved && !WS.payApproved(f, d)) notOk++;
    }
    if (notOk && WS.payApproved) out.push(notOk + ' day' + (notOk === 1 ? '' : 's') + ' not approved');
    return out;
  };
  WS.timeChecksHtml = function (fid, from, to) {
    var c = []; try { c = WS.timeChecks(fid, from, to); } catch (e) { console.warn('timeChecks', e); }
    return c.length ? '<div class="tb-chk" data-tbchk style="color:var(--bad);font-weight:800;font-size:16px;margin-top:3px;max-width:340px;white-space:normal">Check: ' + esc(c.join(' · ')) + '</div>' : '';
  };
  function reopen() { var L = WS._tbLast; if (L) WS.openTimeBreak(L[0], L[1], L[2], L[3], WS._tbBack); }
  /* Approve paid hours for one day: the clocked time, worked time only, or hours typed in */
  WS.approvePayForm = function (fid, d) {
    var f = WS.fitter(fid); if (!f) return;
    if (!WS.canApprovePay()) { WS.toast('Approving paid hours needs the owner or Manage users. Ask George.', 'bad'); return; }
    if (WS.dayIsOpen && WS.dayIsOpen(f, d)) { WS.toast(f.name + ' is not clocked off on ' + WS.dateShort(d) + '. Clock off or mend the day first, then approve.', 'bad'); return; }
    var x = WS.timeBreakDay(f, d), raw = WS.dayPaidHoursRaw ? WS.dayPaidHoursRaw(f, d) : WS.dayPaidHours(f, d), wk = r2(Math.max(0, workedOf(x) - (x.unpaid || 0))), ap = WS.payApproved(f, d);
    var opt = function (v, label, h, sub) { return '<label class="inline" style="gap:10px;align-items:flex-start;margin:8px 0;font-size:17px"><input type="radio" name="apMode" value="' + v + '"' + ((ap ? ap.mode : 'clocked') === v ? ' checked' : '') + ' style="width:22px;height:22px">' +
      '<span><b>' + esc(label) + (h != null ? ': ' + esc(WS.dur(h)) : '') + '</b>' + (sub ? '<div class="muted sm">' + esc(sub) + '</div>' : '') + '</span></label>'; };
    O.modal('Approve paid hours: ' + f.name + ', ' + (WS.dow3 ? WS.dow3(d) + ' ' : '') + WS.dateShort(d),
      '<div class="hint" style="margin-bottom:8px">Clocked in ' + esc(WS.dur(x.total)) + ': on jobs ' + esc(WS.dur((x.by.job || 0) + (x.by.assist || 0))) + ', clinic ' + esc(WS.dur(x.by.clinic || 0)) + ', other ' + esc(WS.dur(x.by.other || 0)) +
        ', maintenance ' + esc(WS.dur(x.by.maint || 0)) + ', waiting on parts ' + esc(WS.dur(x.by.parts || 0)) + ', lunch ' + esc(WS.dur(x.by.lunch || 0)) + ', <b style="color:var(--bad)">unaccounted ' + esc(WS.dur(x.by.none || 0)) + '</b>.</div>' +
      opt('clocked', 'Pay the clocked time', raw, 'What the clocks give: the day less unpaid lunch, or the job clocks if more.') +
      opt('worked', 'Pay worked time only', wk, 'Jobs, clinic, other, maintenance and waiting on parts. No unaccounted time, no lunch.') +
      opt('typed', 'Type the hours', null, '') + '<input class="in" id="apHours" type="number" step="0.25" min="0" max="24" style="max-width:150px;margin-left:32px" value="' + (ap && ap.mode === 'typed' ? esc(String(ap.h)) : '') + '" placeholder="like 8.5">' +
      (ap ? '<div style="margin-top:12px;font-weight:800">' + esc(WS.payApprovedText(ap)) + '</div><button type="button" class="lnk" id="apOff" style="color:var(--bad);margin-top:6px">Take the approval off (pay goes back to the clocks)</button>' : '') +
      '<div class="muted sm" style="margin-top:10px">Pay uses the approved hours from now on, whatever the clocks say. Kept on his record with your name. You can change it any time before you send pay.</div>',
      'Approve', function () {
        var mEl = document.querySelector('input[name="apMode"]:checked'), mode = mEl ? mEl.value : 'clocked';
        var h = mode === 'clocked' ? raw : mode === 'worked' ? wk : parseFloat(($('apHours') || {}).value);
        if (mode === 'typed' && !(h >= 0)) { WS.toast('Type the hours to pay, like 8.5.', 'bad'); return false; }
        if (WS.approvePay(f, d, mode, h, raw)) { WS.toast('Paid hours approved for ' + f.name + ', ' + WS.dateShort(d) + ': ' + WS.dur(h) + '.', 'ok'); setTimeout(reopen, 0); }
        return false;
      }, 'ap-modal');
    var off = $('apOff'); if (off) off.onclick = function () { if (WS.unapprovePay(f, d)) { WS.toast('Approval taken off: pay goes back to the clocks.', 'ok'); reopen(); } };
  };
  // a click on the link, or anywhere on a fitter's row that has one (not its buttons and boxes)
  document.addEventListener('click', function (ev) {
    var t = ev.target; if (!t || !t.closest) return;
    var ab = t.closest('[data-tbapprove]');
    if (ab) { var L = WS._tbLast; if (L) WS.approvePayForm(L[0], ab.dataset.tbapprove); return; }
    var nb = t.closest('[data-tbnopay]');
    if (nb) { WS.toggleNoPay(nb.dataset.tbnopay, +nb.dataset.tbi, reopen); return; }
    var dr = t.closest('#tbDays tr[data-tbday]');   // a day row in a week's breakdown: that day on its own
    if (dr) {
      var W = WS._tbLast;
      if (W && W[1] !== W[2] && !t.closest('button, a, input, select, textarea, label')) { ev.preventDefault(); WS.openTimeBreak(W[0], dr.dataset.tbday, dr.dataset.tbday, null, W); }
      return;
    }
    var b = t.closest('[data-tbf]');
    if (!b) {
      var tr = t.closest('tr[data-tbrow]');
      if (!tr || t.closest('button, a, input, select, textarea, label, [data-toff]')) return;
      for (var el = t; el && el !== tr; el = el.parentElement) if (el.onclick) return;   // a cell with its own tap (a Timesheets day opens his day)
      b = tr.querySelector('[data-tbf]'); if (!b) return;
    }
    ev.preventDefault();
    WS.openTimeBreak(b.dataset.tbf, b.dataset.tbfrom, b.dataset.tbto, b.dataset.tbpaid);
  });
})();
