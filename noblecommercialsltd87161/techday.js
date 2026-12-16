/* A technician's day for the office (George, 3 Dec 15:17, video 55788: "if we wanted to look at an individual technician for
   their day, there's no way of actually accessing that... We need to be able to look at his day as a whole").
   Tap a technician's day on Timesheets, his name on Reports > Fitter productivity, or his name on the Day planner:
   on site from and to, every job clock (start, stop, time, job, vehicle and their number, type, assisting), every status
   (lunch, waiting on parts, maintenance, clinic, other) with its note, the gaps with nothing clocked, and the totals: on site,
   on jobs (the same WS.jobTimeOn as the On jobs column under Timesheets and his own My hours, so all three match to the minute; the Timesheets day cells are paid hours), lunch, on site less
   lunch. Arrows go to the day before and after; Mend this day opens Mend a day for those allowed to mend times. */
(function () {
  var $ = WS.$, esc = WS.esc, O = WS.O, W = O.WIRE;
  var KIND = { lunch: 'Lunch', parts: 'Waiting on parts', maint: 'Workshop maintenance', other: 'Other', clinic: 'Clinic', assist: 'Assisting' };
  function ms(s) { return new Date(s).getTime(); }
  function hm(t) { var d = new Date(t); return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0'); }

  /* the day as blocks, in time order, with the gaps between them */
  WS.techDayBlocks = function (fid, d) {
    var f = WS.fitter(fid), e = WS.dayEntry ? WS.dayEntry(f, d) : null, now = Date.now(), isToday = d === WS.day(0);
    var end = e && e.off ? ms(e.off) : isToday ? now : e && e.on ? ms(d + 'T23:59:00') : 0;
    var blocks = [];
    (WS.state.jobs || []).forEach(function (j) {
      (j.clockOns || []).forEach(function (c) {
        if (c.fitterId !== fid || !c.start || String(c.start).slice(0, 10) !== d) return;
        var a = ms(c.start), b = c.end ? ms(c.end) : now; if (!(b > a)) return;
        blocks.push({ k: 'job', from: a, to: b, open: !c.end, job: j, assist: !!c.assist, task: c.task || '' });
      });
    });
    ((e && e.st) || []).forEach(function (p) {
      if (p.k === 'assist') return;   // assisting is time on a job: the job clock shows it
      var a = ms(p.start), b = p.end ? ms(p.end) : end || now; if (!(b > a)) return;
      blocks.push({ k: p.k, from: a, to: b, open: !p.end, note: p.note || '' });
    });
    ((e && e.away) || []).forEach(function (g) { var a = ms(g.from), b = ms(g.to); if (b > a) blocks.push({ k: 'away', from: a, to: b }); });
    blocks.sort(function (x, y) { return x.from - y.from || (x.k === 'job' ? -1 : 1); });
    // gaps: on site, and nothing clocked or no status (clinic counts as covered: he is out at a customer's site)
    var gaps = [];
    if (e && e.on) {
      var cov = blocks.map(function (b) { return [b.from, b.to]; }).sort(function (x, y) { return x[0] - y[0]; });
      var t = ms(e.on);
      cov.forEach(function (c) { if (c[0] > t && c[0] - t >= 60000) gaps.push({ k: 'gap', from: t, to: Math.min(c[0], end) }); if (c[1] > t) t = c[1]; });
      if (end - t >= 60000) gaps.push({ k: 'gap', from: t, to: end });
      gaps = gaps.filter(function (g) { return g.to - g.from >= 60000 && g.from < end; });
    }
    return { f: f, e: e, end: end, list: blocks.concat(gaps).sort(function (x, y) { return x.from - y.from || (x.k === 'gap' ? 1 : -1); }) };
  };

  O.techDay = function (fid, d) {
    var f = WS.fitter(fid); if (!f) return;
    d = d || WS.day(0);
    var x = WS.techDayBlocks(fid, d), t = WS.jobTimeOn(fid, d), sp = WS.daySplit ? WS.daySplit(f, d) : { onSite: 0, lunch: 0 };
    var gapT = x.list.filter(function (b) { return b.k === 'gap'; }).reduce(function (s, b) { return s + (b.to - b.from) / 3600000; }, 0);
    var off = WS.timeOff ? WS.timeOff(fid, d) : null;
    var tile = function (lab, val, id, sub) { return '<div class="cfig"' + (id ? ' id="' + id + '"' : '') + '><div class="k">' + esc(lab) + '</div><div class="v">' + val + '</div>' + (sub ? '<div class="f">' + sub + '</div>' : '') + '</div>'; };
    var row = function (b) {
      var dur = WS.hrs((b.to - b.from) / 3600000), when = hm(b.from) + ' to ' + (b.open ? 'now' : hm(b.to));
      if (b.k === 'job') {
        var j = b.job, v = WS.vehicle(j.vehicleId) || {}, std = j.estHours || WS.stdTime(j.type);
        return '<tr data-tdjob="' + esc(j.id) + '" class="click"><td class="mono">' + when + '</td><td><span class="reg">' + (WS.fleetLead ? WS.fleetLead(v) : '') + esc(v.reg || '') + (WS.fleetTag ? WS.fleetTag(v) : '') + '</span>' +
          '<div class="muted sm">' + esc(j.type) + ' · job ' + esc(j.no) + (b.assist ? ' · assisting ' + esc(((WS.fitter(j.fitterId) || {}).name || '').split(' ')[0]) : '') + (b.open ? ' · <b>clocked on now</b>' : '') + '</div></td>' +
          '<td class="num mono b">' + dur + '</td><td class="num mono muted">' + WS.hrs(std) + ' std</td></tr>';
      }
      if (b.k === 'gap') return '<tr class="td-gap"><td class="mono">' + when + '</td><td style="color:var(--warn)"><b>Nothing clocked</b><div class="muted sm">on site, not on a job or a status</div></td><td class="num mono b" style="color:var(--warn)">' + dur + '</td><td></td></tr>';
      if (b.k === 'away') return '<tr><td class="mono">' + when + '</td><td class="muted">Clocked off, away from the workshop</td><td class="num mono">' + dur + '</td><td></td></tr>';
      return '<tr><td class="mono">' + when + '</td><td>' + esc(KIND[b.k] || b.k) + (b.note ? '<div class="muted sm">' + esc(b.note) + '</div>' : '') + (b.open ? '<div class="muted sm"><b>now</b></div>' : '') + '</td><td class="num mono">' + dur + '</td><td></td></tr>';
    };
    var canMend = WS.canMendTimes ? WS.canMendTimes() : false;
    O.modal(f.name + ': ' + WS.dayLong(d),
      '<div class="inline" style="gap:8px;margin-bottom:12px"><button type="button" class="btn alt sm" id="tdPrev">‹ Day before</button>' +
      (d < WS.day(0) ? '<button type="button" class="btn alt sm" id="tdNext">Day after ›</button>' : '') +
      (d !== WS.day(0) ? '<button type="button" class="btn alt sm" id="tdToday">Today</button>' : '') +
      (canMend ? '<button type="button" class="btn sm right" id="tdMend">Mend this day</button>' : '') + '</div>' +
      (off ? '<div class="note" style="margin-bottom:10px"><b>' + esc(WS.offLabel(off)) + '</b>' + (off.note ? ', ' + esc(off.note) : '') + '</div>' : '') +
      '<div class="cfigs" style="margin-bottom:12px">' +
      tile('On site', WS.hrs(sp.onSite), 'tdOnSite', x.e && x.e.on ? esc(String(x.e.on).slice(11, 16)) + ' to ' + (x.e.off ? esc(String(x.e.off).slice(11, 16)) : d === WS.day(0) ? 'now' : 'no clock off') : 'not clocked on') +
      tile('On jobs', WS.hrs(t.total), 'tdOnJobs', t.jobs.length + ' job' + (t.jobs.length === 1 ? '' : 's') + (sp.assist ? ', ' + WS.hrs(sp.assist) + ' assisting' : '')) +
      tile('Lunch', WS.hrs(sp.lunch), 'tdLunch', x.e && x.e.noLunch === true ? 'no lunch taken: none comes off pay' : 'not paid') +
      tile('On site less lunch', WS.hrs(Math.max(0, sp.onSite - sp.lunch)), 'tdPaid', 'normal and overtime come with the overtime rules') +
      tile('Nothing clocked', WS.hrs(gapT), 'tdGaps', gapT >= 1 / 60 ? 'on site, no job or status' : 'none') + '</div>' +
      (x.list.length ? '<div class="tablewrap"><table class="tbl" id="tdTbl"><thead><tr><th>When</th><th>What</th><th class="num">Time</th><th class="num"></th></tr></thead><tbody>' + x.list.map(row).join('') + '</tbody></table></div>'
        : '<div class="muted">Nothing clocked on ' + esc(WS.dayName(d)) + '.</div>') +
      (x.e && x.e.on && !x.e.off && d < WS.day(0) ? '<div class="flagbox" style="margin-top:10px">No clock off on this day. Mend this day to put the time he went home.</div>' : ''),
      null, null, 'wide');
    var go = function (n) { O.closeModal(); O.techDay(fid, n); };
    if ($('tdPrev')) $('tdPrev').onclick = function () { go(WS.isoAdd ? WS.isoAdd(d, -1) : WS.iso(new Date(WS.parse(d).getTime() - 864e5))); };
    if ($('tdNext')) $('tdNext').onclick = function () { go(WS.isoAdd ? WS.isoAdd(d, 1) : WS.iso(new Date(WS.parse(d).getTime() + 864e5))); };
    if ($('tdToday')) $('tdToday').onclick = function () { go(WS.day(0)); };
    if ($('tdMend')) $('tdMend').onclick = function () { O.closeModal(); WS.mendDay(fid, d); };
    document.querySelectorAll('[data-tdjob]').forEach(function (r) { r.onclick = function () { O.closeModal(); O.jobCard(r.dataset.tdjob); }; });
  };

  /* the ways in: Timesheets (a day, or his name), Reports > Fitter productivity (his name), the Day planner (his name) */
  function wrap(k, fn) { var w0 = W[k]; W[k] = function () { var r = w0 ? w0.apply(this, arguments) : null; try { fn(); } catch (e) { console.warn('techday', e); } return r; }; }
  wrap('timesheets', function () {
    var p = WS.payroll(O.tsWeek), tb = document.querySelector('.wkgrid tbody'); if (!tb) return;
    var trs = tb.querySelectorAll('tr');
    p.rows.forEach(function (r, ri) {
      var tr = trs[ri]; if (!tr) return;
      var tds = tr.querySelectorAll('td');
      if (tds[0]) { tds[0].style.cursor = 'pointer'; tds[0].title = 'See ' + r.fitter.name + '\'s day'; tds[0].onclick = function () { O.techDay(r.fitter.id, p.days.indexOf(WS.day(0)) >= 0 ? WS.day(0) : p.days[6]); }; }
      p.days.forEach(function (d, di) {
        var td = tds[di + 1]; if (!td) return;
        td.style.cursor = 'pointer'; td.title = 'See ' + r.fitter.name + '\'s ' + WS.dateShort(d); td.dataset.tdfit = r.fitter.id; td.dataset.tdday = d;
        td.onclick = function (ev) { if (ev && ev.target && ev.target.closest && ev.target.closest('[data-toff]')) return; O.techDay(r.fitter.id, d); };
      });
    });
  });
  wrap('reports', function () {
    var h = [].filter.call(document.querySelectorAll('.card h2'), function (x) { return /Fitter productivity/.test(x.textContent); })[0]; if (!h) return;
    var p = WS.payroll(0), trs = h.closest('.card').querySelectorAll('tbody tr');
    p.rows.forEach(function (r, i) { var tr = trs[i]; if (!tr || !tr.cells[0]) return; var c = tr.cells[0]; c.style.cursor = 'pointer'; c.style.textDecoration = 'underline'; c.title = 'See his day'; c.dataset.tdfit = r.fitter.id; c.onclick = function () { O.techDay(r.fitter.id, WS.day(0)); }; });
  });
  wrap('planner', function () {
    document.querySelectorAll('.fcol[data-fitter] .fh .nm').forEach(function (n) {
      var fid = n.closest('.fcol').dataset.fitter; n.style.cursor = 'pointer'; n.title = 'See his day'; n.dataset.tdfit = fid;
      n.onclick = function (ev) { ev.stopPropagation(); O.techDay(fid, WS.day(O.planDay || 0)); };
    });
  });
  if (O.screen === 'timesheets' || O.screen === 'reports' || O.screen === 'planner') O.render();
})();
