/* Mend times (George's video, 3 Dec: "if Will comes to me and says I forgot to clock off one of the jobs, I need a way of
   going in and mending their times"; and video 709f14d2, a technician who clocked on under someone else's login).
   The office can correct:
   - a job's clock ons (on the job card, Clock ons, Edit or Add a missed clock on): start, end, which technician, add a
     missed one, remove a wrong one. Every change goes in the job's history with who did it, the old value and the new one.
   - a technician's day (Timesheets, tap a day, or Mend a day): clock on, clock off, clinic, lunch and the other statuses,
     add or remove one, remove a day clocked on by mistake, and move the whole day (with that day's job clock ons) to the
     right technician. Each change is kept on the technician's record (timeEdits) with who, the old value and the new one.
   Timesheets, pay, efficiency, Live view and the board all read the same clock ons and day entries, so they follow.
   Owner, Manage users or Book in jobs. */
(function () {
  var $ = WS.$, esc = WS.esc, O = WS.O, S = O.SCREENS, W = O.WIRE;
  var css = document.createElement('style');
  css.textContent = '.mt-row{display:grid;grid-template-columns:1.2fr 1fr 1fr 1.4fr auto;gap:8px;align-items:end;margin-bottom:8px}' +
    '.mt-row .f{margin:0}.mt-two{display:grid;grid-template-columns:1fr 1fr;gap:10px}.mt-log{font-size:12.5px;color:var(--muted);margin-top:4px}' +
    '.mt-log div{padding:3px 0;border-bottom:1px solid var(--line)}.mt-edit{padding:2px 9px;font-size:12px}' +
    '.wkgrid td.mt-cell{cursor:pointer}.wkgrid td.mt-cell:hover{background:var(--brand-l, rgba(0,0,0,.05));text-decoration:underline}' +
    '.lhead .oc-row{margin-top:8px}.mt-gap{display:grid;grid-template-columns:1fr 1fr auto;gap:10px;align-items:end}.mt-gap .f{margin:0 0 8px}.mt-toff{display:flex;gap:8px;align-items:center;flex-wrap:wrap;padding:8px 10px;margin:0 0 10px;border:1px solid var(--line);border-radius:8px}' +
    '@media (max-width:640px){.mt-row{grid-template-columns:1fr 1fr}.mt-two{grid-template-columns:1fr}}';
  document.head.appendChild(css);

  function who() { var u = WS.me && WS.me(); return (u && (u.first || u.name)) || 'Office'; }
  WS.canMendTimes = function () {
    var u = WS.me && WS.me(); if (!u) return false;
    return !!(u.owner || (u.perms && (u.perms.users || u.perms.bookin)));
  };
  function fitters() { return (WS.state.settings.fitters || []).filter(function (f) { return (f.role || '') !== 'Driver'; }); }
  function fname(id) { var f = WS.fitter(id); return f ? f.name : 'nobody'; }
  function ms(t) { return t ? WS.parse(t).getTime() : NaN; }
  function hm(t) { t = String(t || ''); return t.length === 5 ? t : t.slice(11, 16); }   // a stamp, or a time already typed
  function dmy(t) { return t ? WS.dateShort(String(t).slice(0, 10)) : ''; }
  /* clocked off not after clocked on: say what was typed (Danielle, 4 Dec: on a Mac set to 12 hour time, 4:30 typed
     for clocking off goes in as 04:30 AM). Never moved to PM by itself, as this is pay: the office picks PM or types 16:30. */
  function offBefore(on, off) {
    var t = function (s) { return String(s).slice(11, 16); }, dd = String(on).slice(0, 10) !== String(off).slice(0, 10);
    var dt = function (s) { return dd ? ' on ' + WS.dateShort(String(s).slice(0, 10)) : ''; };
    var m = 'Clocked off ' + t(off) + dt(off) + ' is ' + (ms(off) === ms(on) ? 'the same as' : 'before') + ' clocked on ' + t(on) + dt(on) + '.';
    var h = +t(off).slice(0, 2), pm = (h + 12) + ':' + t(off).slice(3);
    if (!dd && h >= 1 && h < 12 && pm > t(on)) m += ' Finished in the afternoon? Pick PM or type ' + pm + '.';
    return m;
  }
  /* a clock off typed earlier than the clock on, on the same date, that makes sense as the small hours of the next day (4 Dec
     call: Robson on 1 Dec, 18:00 to 00:00, was refused as "before clocked on"): asks, "Clocked off midnight on 2 December,
     the next day?", with the hours that makes. Always asked, however long (10 Dec: 04:30 to 01:30 the next day,
     21 hours, was refused). Over 16 hours it says it is a long day: Cancel and pick PM if it was the afternoon (07:30 on,
     04:30 off is a 12 hour Mac, see offBefore). quiet: no question (the paid hours shown while typing), the next day. */
  function nextDayOff(on, off, quiet) {
    if (!on || !off || ms(off) > ms(on) || String(on).slice(0, 10) !== String(off).slice(0, 10)) return off;
    var d = WS.parse(String(off).slice(0, 10)); d.setDate(d.getDate() + 1);
    var n = WS.iso(d) + String(off).slice(10), h = (ms(n) - ms(on)) / 3600000;
    if (!(h > 0)) return off;
    if (quiet) return n;
    var t = String(off).slice(11, 16), hh = +t.slice(0, 2), pm = (hh + 12) + ':' + t.slice(3);
    var long = function (x) { return x.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' }); };
    return confirm('Clocked off ' + (t === '00:00' ? 'midnight' : t) + ' on ' + long(d) + ', the next day?\n\n' +
      'That makes a ' + WS.dur(h) + ' day, from clocking on at ' + String(on).slice(11, 16) + ' on ' + long(WS.parse(String(on).slice(0, 10))) + '.' +
      (h > 16 ? '\n\nThat is a long day. If it was ' + t + ' in the afternoon on the same day, press Cancel' + (hh >= 1 && hh < 12 ? ' and pick PM, or type ' + pm : '') + '.' : '')) ? n : off;
  }
  function stamp(d, t) { return d && /^\d{4}-\d\d-\d\d$/.test(d) && /^\d\d:\d\d$/.test(t || '') ? d + 'T' + t + ':00' : ''; }
  function span(c) { return fname(c.fitterId) + (c.assist ? ' (assisting)' : '') + ' ' + dmy(c.start) + ' ' + hm(c.start) + ' to ' + (c.end ? (String(c.end).slice(0, 10) !== String(c.start).slice(0, 10) ? dmy(c.end) + ' ' : '') + hm(c.end) : 'still on it'); }
  function regOf(j) { return (WS.vehicle(j.vehicleId) || {}).reg || j.no || 'job'; }
  /* every clock of one technician, on any job, but one (the one being mended) */
  function otherClocks(fid, skipJob, skipIdx) {
    var out = [];
    (WS.state.jobs || []).forEach(function (j) {
      (j.clockOns || []).forEach(function (c, i) { if (c.fitterId === fid && !(j.id === skipJob && i === skipIdx)) out.push({ j: j, c: c }); });
    });
    return out;
  }

  /* ---------------- a job's clock ons ---------------- */
  WS.mendClock = function (jobId, idx, back) {
    var j = WS.job(jobId); if (!j) return;
    if (!WS.canMendTimes()) { WS.toast('Mending times needs Manage users or Book in jobs. Ask George.', 'bad'); return; }
    var add = idx < 0 || idx == null, c = add ? null : (j.clockOns || [])[idx];
    if (!add && !c) { WS.toast('That clock on has changed. Open the job again.', 'bad'); return; }
    var T = WS.day(0);
    var on = c ? c.start : '', off = c ? c.end : '';
    var opts = fitters().map(function (f) { return '<option value="' + esc(f.id) + '"' + (c && c.fitterId === f.id ? ' selected' : '') + '>' + esc(f.name) + '</option>'; }).join('');
    O.modal((add ? 'Add a missed clock on' : 'Mend a clock on') + ': ' + regOf(j),
      '<div class="hint" style="margin-bottom:12px">' + (add ? 'For time a technician worked on this job but did not clock.' : 'Was: <b>' + esc(span(c)) + '</b>') + ' The change goes in the job history with your name.</div>' +
      '<label class="f"><span class="lb">Technician</span><select class="in" id="mtFit">' + (add ? '<option value="">Pick the technician</option>' : '') + opts + '</select></label>' +
      '<div class="mt-two"><label class="f"><span class="lb">Clocked on, date</span><input class="in" type="date" id="mtOnD" value="' + esc(on ? on.slice(0, 10) : (j.date || T)) + '"></label>' +
      '<label class="f"><span class="lb">Time</span><input class="in" type="time" id="mtOnT" value="' + esc(hm(on)) + '"></label></div>' +
      '<div class="mt-two"><label class="f"><span class="lb">Clocked off, date</span><input class="in" type="date" id="mtOffD" value="' + esc(off ? off.slice(0, 10) : (on ? on.slice(0, 10) : (j.date || T))) + '"></label>' +
      '<label class="f"><span class="lb">Time</span><input class="in" type="time" id="mtOffT" value="' + esc(hm(off)) + '"></label></div>' +
      '<label class="inline" style="gap:8px;margin:2px 0 12px"><input type="checkbox" id="mtOpen"' + (c && !c.end ? ' checked' : '') + '> Still on it now (no clock off yet)</label>' +
      '<label class="f"><span class="lb">Why (goes in the job history)</span><input class="in" id="mtWhy" maxlength="120" placeholder="Like: Will forgot to clock off, finished at 12:30"></label>',
      'Save', function () { return saveClock(j, add ? -1 : idx, back); }, '',
      (add ? '' : '<button class="btn alt" id="mtDel" style="margin-right:auto;color:var(--bad)">Remove this clock on</button>') +
      '<button class="btn alt" id="mtBack">Back</button>');
    var sync = function () { var o = $('mtOpen').checked; $('mtOffD').disabled = o; $('mtOffT').disabled = o; };
    $('mtOpen').onchange = sync; sync();
    $('mtBack').onclick = function () { if (back) back(); else O.jobCard(j.id); };
    if ($('mtDel')) $('mtDel').onclick = function () {
      var cur = (j.clockOns || [])[idx];
      if (!cur || cur !== c) { WS.toast('That clock on has changed. Open the job again.', 'bad'); return; }
      if (!this.__yes) { var self = this; mtAsk({ title: 'Remove this clock on?', html: '<b>' + esc(span(cur)) + '</b><div class="muted" style="margin-top:6px">It comes off the job, the timesheet and pay.</div>',
        choices: [{ label: 'Keep the clock on', run: function () { } }, { label: 'Remove this clock on', bad: true, run: function () { self.__yes = 1; try { self.onclick(); } finally { self.__yes = 0; } } }] }); return; }
      var why = $('mtWhy').value.trim();
      j.clockOns.splice(idx, 1);
      forgetOff(cur.fitterId, String(cur.start).slice(0, 10));
      WS.audit(j, who(), 'Clock on removed in the office: ' + span(cur) + (why ? '. Why: ' + why : ''));
      WS.save();
      WS.toast('Clock on removed.', 'ok');
      if (back) back(); else O.jobCard(j.id);
    };
  };
  function saveClock(j, idx, back, ans) {
    ans = ans || {};
    var fid = $('mtFit').value, open = $('mtOpen').checked, why = $('mtWhy').value.trim();
    var st = stamp($('mtOnD').value, $('mtOnT').value), en = open ? '' : stamp($('mtOffD').value, $('mtOffT').value);
    var c0 = idx >= 0 ? (j.clockOns || [])[idx] : null, sm = function (x, y) { return x && y && String(x).slice(0, 16) === String(y).slice(0, 16); };
    if (c0 && sm(st, c0.start)) st = c0.start;   // not changed: keeps its seconds
    if (c0 && sm(en, c0.end)) en = c0.end;
    var now = Date.now() + 5 * 60000;
    if (!fid) { WS.toast('Pick the technician.', 'bad'); return false; }
    if (!st) { WS.toast('Put in the date and time they clocked on.', 'bad'); return false; }
    if (!open && !en) { WS.toast('Put in the date and time they clocked off, or tick Still on it now.', 'bad'); return false; }
    var nEn = nextDayOff(st, en, true);
    if (nEn !== en) {
      if (!ans.nextDay) { var q = nextDayAsk(st, en, nEn); mtAsk({ title: q.title, html: q.html, choices: [{ label: q.yes, run: function () { ans.nextDay = 1; saveClock(j, idx, back, ans); } }, { label: q.no, run: function () { ans.nextDay = -1; saveClock(j, idx, back, ans); } }] }); return false; }
      if (ans.nextDay === 1) en = nEn;   // No: the time as typed, which is then refused with what to type instead
    }
    if (ms(st) > now || (en && ms(en) > now)) { WS.toast('That time is in the future. Put a time up to now (' + WS.nowStamp().slice(11, 16) + ').', 'bad'); return false; }
    if (en && ms(en) <= ms(st)) { WS.toast(offBefore(st, en), 'bad'); return false; }
    var c = idx >= 0 ? j.clockOns[idx] : null;
    if (idx >= 0 && !c) { WS.toast('That clock on has changed. Open the job again.', 'bad'); return false; }
    var others = otherClocks(fid, j.id, idx);
    if (open) {
      var run = others.filter(function (x) { return !x.c.end; })[0];
      if (run) { WS.toast(fname(fid) + ' is on ' + regOf(run.j) + ' now. Stop that one first, or give this one a clock off time.', 'bad'); return false; }
    }
    var a = ms(st), b = en ? ms(en) : Date.now();
    /* the office has the final say (11 Dec): an overlap of a minute or more is said after the save, not asked; a long clock is not asked */
    var clash = others.filter(function (x) { var s = ms(x.c.start), e = x.c.end ? ms(x.c.end) : Date.now(); return Math.min(e, b) - Math.max(s, a) >= 60000; })[0];
    var clashT = clash ? ' It overlaps ' + fname(fid) + ' on ' + regOf(clash.j) + ' (' + hm(clash.c.start) + ' to ' + (clash.c.end ? hm(clash.c.end) : 'now') + '), so that time counts twice. Mend one of them if that is wrong.' : '';
    var was = c ? span(c) : '';
    if (c) {
      if (!(c.fitterId === fid && ms(c.start) === ms(st) && (c.end ? ms(c.end) : 0) === (en ? ms(en) : 0))) forgetOff(c.fitterId, String(c.start).slice(0, 10));
      if (c.fitterId === fid && ms(c.start) === ms(st) && (c.end ? ms(c.end) : 0) === (en ? ms(en) : 0)) { WS.toast('Nothing changed.', ''); return false; }   // the same moment written another way (with Z) is not a change (review 4 Dec)
      var np1 = WS.clockNoPay(j, c); if (np1) setNoPay(j, c, false);
      c.fitterId = fid; c.start = st; c.end = en;
      if (np1) setNoPay(j, c, np1);   // taken off pay stays taken off on the mended clock
    } else {
      c = { fitterId: fid, start: st, end: en, added: true };
      j.clockOns = j.clockOns || [];
      j.clockOns.push(c);
      j.clockOns.sort(function (x, y) { return String(x.start).localeCompare(String(y.start)); });
    }
    if (!j.fitterId) j.fitterId = fid;
    forgetOff(fid, String(st).slice(0, 10));
    WS.audit(j, who(), (was ? 'Clock on mended in the office: ' + was + ' changed to ' + span(c) : 'Missed clock on added in the office: ' + span(c)) + (why ? '. Why: ' + why : ''));
    WS.save();
    WS.toast((was ? 'Clock on mended.' : 'Clock on added.') + clashT, clashT ? 'warn' : 'ok');
    setTimeout(function () { if (back) back(); else O.jobCard(j.id); }, 0);
    return false;   // the job card (or the day) opens again in its place
  }

  /* ---------------- a technician's day ---------------- */
  var KINDS = function () { var k = WS.DAY_KINDS || { lunch: 'Lunch', parts: 'Waiting on parts', maint: 'Workshop maintenance', other: 'Other', clinic: 'Clinic' }; return k; };
  function logDay(f, date, what) {
    f.timeEdits = (f.timeEdits || []).concat([{ at: WS.nowStamp(), by: who(), date: date, what: what }]).slice(-200);
  }
  function dayText(e) {
    if (!e) return 'no day';
    var K = KINDS();
    return 'on ' + hm(e.on) + ', off ' + (e.off ? hm(e.off) : 'not yet') + gapText(e) +
      ((e.st || []).length ? '; ' + e.st.map(function (p) { return (K[p.k] || p.k) + (p.note ? ' (' + p.note + ')' : '') + ' ' + hm(p.start) + ' to ' + (p.end ? hm(p.end) : 'now') + (p.unpaid && p.k !== 'lunch' ? ' not paid' : ''); }).join(', ') : '') +
      (e.noLunch === true ? '; no lunch taken' : '');
  }
  /* CLOCKED OFF (NOT WORKING) inside a day (7 Dec: "he clocks off at 10 in the morning ... he's coming back in the evening.
     There's no way for me to re-clock him back on"; and a day still running with four hours of nothing clocked: "he's not
     actually working ... he doesn't get paid for these four hours ... it doesn't let me remove that time"). The office marks a
     stretch inside the day, from and to. Kept the way the iPad keeps its own clock off and back on, as a gap in day.away
     [{ from, to }], marked office: true. A gap the office marked comes off on-site hours, Timesheets and pay (daySplit);
     the iPad's own short gaps stay paid, first clock on to last clock off (4 Dec, C6). */
  function gapsOf(e) { return (e && e.away || []).filter(function (g) { return g && g.from && g.to; }); }
  function gapText(e) { return gapsOf(e).map(function (g) { return '; clocked off (not working) ' + hm(g.from) + ' to ' + hm(g.to) + (g.office ? '' : ' (on the iPad)'); }).join(''); }
  function gapHtml(g, i) {
    return '<div class="mt-gap" data-mdgap="' + i + '">' +
      '<label class="f"><span class="lb">Clocked off (not working) from</span><input class="in" type="time" data-gpf value="' + esc(hm(g.from)) + '"></label>' +
      '<label class="f"><span class="lb">Back on at</span><input class="in" type="time" data-gpt value="' + esc(hm(g.to)) + '"></label>' +
      '<button type="button" class="btn alt sm" data-gprm="' + i + '" title="Remove" style="margin-bottom:8px">Remove</button>' +
      (g.office ? payPill(false, 'not working') : payPill(true, 'clocked off and on again on the iPad: paid as it stands unless Not paid is ticked')) +
      (!g._ipad ? '' : '<label class="inline muted sm" style="grid-column:1/-1;gap:8px;margin:-4px 0 8px;align-items:flex-start"><input type="checkbox" data-gpnp' + (g.office ? ' checked' : '') + ' style="width:18px;height:18px">' +
        '<span><b>Not paid</b> (not working then). Clocked off and on again on the iPad, so paid as it stands: first clock on to last clock off. Changing the times makes it not paid too.</span></label>') + '</div>';
  }
  function readGaps(gp) {
    document.querySelectorAll('#mdGaps [data-mdgap]').forEach(function (r) {
      var g = gp[+r.dataset.mdgap]; if (!g) return;
      g.from = r.querySelector('[data-gpf]').value; g.to = r.querySelector('[data-gpt]').value; g._typed = true;
      var np = r.querySelector('[data-gpnp]'); if (np) g.office = np.checked;   // the iPad's own gap, ticked Not paid
    });
  }
  function wireGaps(gp) {
    var draw = function () { $('mdGaps').innerHTML = gp.map(gapHtml).join(''); wireGaps(gp); };
    document.querySelectorAll('[data-gprm]').forEach(function (b) { b.onclick = function () { readGaps(gp); gp.splice(+b.dataset.gprm, 1); draw(); }; });
    if ($('mdAddGap')) $('mdAddGap').onclick = function () { readGaps(gp); gp.push({ from: '', to: '', office: true, _typed: true }); draw(); var x = document.querySelector('#mdGaps [data-mdgap="' + (gp.length - 1) + '"] [data-gpf]'); if (x) x.focus(); };
  }
  /* a note on the technician's record, like the office clock off: f.officeGaps[date] = { on, gaps, off, wasOff, st }. His iPad, out
     of signal when the office marked the time, can send back its older copy of the day. Every device puts the office's gaps
     back from the note (WS.officeGapsFix, daystatus.js). */
  function noteGaps(f, date, x) {
    var keep = {}, from = WS.day(-14), oo = f.officeGaps && typeof f.officeGaps === 'object' ? f.officeGaps : {};
    Object.keys(oo).forEach(function (d) { if (d >= from && d !== date) keep[d] = oo[d]; });
    if (x) keep[date] = x;
    f.officeGaps = keep;
  }
  function forgetGaps(f, date) { if (f && f.officeGaps && typeof f.officeGaps === 'object' && f.officeGaps[date]) noteGaps(f, date, null); }
  /* time off booked on that day (holiday, sick, college, other), with Change and Take off right here (7 Dec: college booked on
     the wrong day was looked for in Mend a day) */
  function offOn(f, date) {
    var l = (f.timeOff || []).filter(function (x) { return x && !x.removed && x.from <= date && date <= (x.to || x.from); });
    // a college day he marked himself on the iPad (holidays.js, f.collegeLog)
    if ((f.collegeLog || []).some(function (x) { return x && x.date === date && !x.removed; })) l.push({ id: 'col' + date, kind: 'College', from: date, to: date, note: 'marked on the iPad', self: true });
    return l;
  }
  function offHtml(f, date) {
    var l = offOn(f, date);
    return '<h3 style="margin:6px 0 8px">Time off this day</h3>' + (l.length ? l.map(function (x) {
      var when = x.to && x.to !== x.from ? WS.dateShort(x.from) + ' to ' + WS.dateShort(x.to) : WS.dateShort(x.from);
      return '<div class="mt-toff" data-mdoff="' + esc(x.id) + '"><b>' + esc(WS.offLabel ? WS.offLabel(x) : x.kind) + '</b><span class="muted sm">' + esc(when) + (x.note ? ', ' + esc(x.note) : '') + '</span>' +
        '<span style="margin-left:auto;display:inline-flex;gap:6px">' + (x.self ? '' : '<button type="button" class="btn alt sm" data-mdoffch="' + esc(x.id) + '">Change</button>') + '<button type="button" class="btn alt sm" data-mdoffrm="' + esc(x.id) + '">Take off</button></span></div>';
    }).join('') : '<div class="hint" style="margin-bottom:8px">None booked. <button type="button" class="lnk" id="mdOffAdd">+ Time off this day</button></div>');
  }
  function wireOff(f, date) {
    var find = function (id) { return offOn(f, date).filter(function (x) { return x.id === id; })[0]; };
    document.querySelectorAll('[data-mdoffch]').forEach(function (b) { b.onclick = function () { if (O.timeOff) O.timeOff(f.id, null, b.dataset.mdoffch); }; });
    document.querySelectorAll('[data-mdoffrm]').forEach(function (b) {
      b.onclick = function () {
        var x = find(b.dataset.mdoffrm); if (!x || x.removed) return;
        var when = x.to && x.to !== x.from ? WS.dateShort(x.from) + ' to ' + WS.dateShort(x.to) : WS.dateShort(x.from);
        if (!b.__yes) { mtAsk({ title: 'Take ' + f.name.split(' ')[0] + '\'s ' + String(x.kind).toLowerCase() + ' (' + when + ') off?', html: '',
          choices: [{ label: 'Keep it booked', run: function () { } }, { label: 'Take it off', bad: true, run: function () { b.__yes = 1; try { b.onclick(); } finally { b.__yes = 0; } } }] }); return; }
        if (x.self) (f.collegeLog || []).forEach(function (c) { if (c && c.date === date && !c.removed) c.removed = WS.nowStamp ? WS.nowStamp() : new Date().toISOString(); });
        else x.removed = { at: WS.nowStamp(), by: who() };
        logDay(f, date, 'Time off taken off in Mend a day: ' + (WS.offLabel ? WS.offLabel(x) : x.kind) + ', ' + when);
        WS.save(); WS.toast('Taken off. ' + f.name.split(' ')[0] + ' is back on ' + (x.to && x.to !== x.from ? 'those days' : 'that day') + '.', 'ok');
        WS.mendDay(f.id, date);
      };
    });
    if ($('mdOffAdd')) $('mdOffAdd').onclick = function () { if (O.timeOff) O.timeOff(f.id, date); };
  }
  /* Danielle, 8 Dec: "I can't tell if they count towards pay". Every entry says it plainly, big enough to read. */
  function payPill(yes, why) {
    return '<div class="mt-pay" data-mtpay="' + (yes ? 'yes' : 'no') + '" style="grid-column:1/-1;margin:-2px 0 8px;font-weight:800;font-size:16px;color:' + (yes ? 'var(--ok,#0f7b3a)' : 'var(--bad,#c0262d)') + '">' +
      (yes ? 'Counted in pay' : 'Not counted in pay') + (why ? '<span style="font-weight:600"> (' + esc(why) + ')</span>' : '') + '</div>';
  }
  /* a job clock the office takes off a day's pay (8 Dec: Aaron signed Sunday's jobs off on Monday, 2 to 5 minute clocks on
     Monday, the work already in Sunday): the clock stays on the job card and the inspection sheet; pay and the day's job
     time leave it out. Its history says who, when and why. */
  /* on (true) or off (false): the note on his record (store.js WS.clockNoPay); returns the note or null */
  function setNoPay(j, c, on, from) {
    var f = WS.fitter(c.fitterId); if (!f) return null;
    var all = f.noPay && typeof f.noPay === 'object' ? f.noPay : {}, keep = {}, k = WS.npKey(j, c), cut = Date.now() - 62 * 864e5;
    Object.keys(all).forEach(function (x) { var t = +String(x).split('|').pop(); if (x !== k && !(t < cut)) keep[x] = all[x]; });
    if (on) keep[k] = typeof on === 'object' ? on : { by: who(), at: WS.nowStamp(), why: 'Already in another day' };
    f.noPay = keep;
    if (c.noPay) delete c.noPay;
    return on ? keep[k] : null;
  }
  WS.toggleNoPay = function (jobId, i, done) {
    if (!WS.canMendTimes()) { WS.toast('Changing what counts in pay needs Manage users or Book in jobs. Ask George.', 'bad'); return; }
    var j = WS.job(jobId), c = j && (j.clockOns || [])[i]; if (!c) { WS.toast('That clock on has changed. Open it again.', 'bad'); return; }
    var f = WS.fitter(c.fitterId), span = hm(c.start) + ' to ' + (c.end ? hm(c.end) : 'now'), nm = f ? f.name : 'the technician';
    var np = setNoPay(j, c, !WS.clockNoPay(j, c));
    var what = 'Clock on ' + span + ' for ' + nm + (np ? ': not counted in pay (already in another day). Still on the job card and sheet' : ': counted in pay again');
    WS.audit(j, who(), what);
    if (f) logDay(f, String(c.start).slice(0, 10), regOf(j) + ' ' + what);
    WS.save();
    WS.toast(np ? 'Not counted in pay: ' + regOf(j) + ' ' + span + '. It stays on the job card.' : 'Counted in pay again: ' + regOf(j) + ' ' + span + '.', 'ok');
    if (done) done();
  };
  /* Paid or Not paid (Danielle, 9 Dec): the office has the final say on pay. Not paid takes the time off the day's paid hours */
  function paidSeg(p, i) {
    var b = function (v, t) { var on = v === (p.unpaid ? '0' : '1'); return '<button type="button" role="radio" aria-checked="' + on + '"' + (on ? ' class="on"' : '') + ' data-mtpaid="' + i + '" data-v="' + v + '" style="font-size:16px;font-weight:800;padding:9px 18px' + (on ? ';color:#fff;background:' + (v === '1' ? 'var(--ok,#0f7b3a)' : 'var(--bad,#c0262d)') + ';border-color:' + (v === '1' ? 'var(--ok,#0f7b3a)' : 'var(--bad,#c0262d)') : '') + '">' + t + '</button>'; };
    return '<div class="seg mt-pseg" role="radiogroup" aria-label="Paid or not paid" style="grid-column:1/-1;margin:2px 0 4px">' + b('1', 'Paid') + b('0', 'Not paid') + '</div>';
  }
  function rowHtml(p, i) {
  var K = KINDS();
    return '<div class="mt-row" data-mtst="' + i + '">' +
      '<label class="f"><span class="lb">What</span><select class="in" data-mtk>' + Object.keys(K).filter(function (k) { return k !== 'assist' || p.k === 'assist'; }).map(function (k) { return '<option value="' + k + '"' + (p.k === k ? ' selected' : '') + '>' + esc(K[k]) + '</option>'; }).join('') + '</select></label>' +
      '<label class="f"><span class="lb">From</span><input class="in" type="time" data-mts value="' + esc(hm(p.start)) + '"></label>' +
      '<label class="f"><span class="lb">To</span><input class="in" type="time" data-mte value="' + esc(hm(p.end)) + '" placeholder="still on"></label>' +
      '<label class="f"><span class="lb">Note or site</span><input class="in" data-mtn maxlength="60" value="' + esc(p.note || '') + '"></label>' +
      '<button type="button" class="btn alt sm" data-mtrm="' + i + '" title="Remove">Remove</button>' +
      (p.k === 'lunch' ? payPill(false, 'unpaid lunch: half an hour comes off a day over 6 hours, unless No lunch taken is ticked') : p.k === 'assist' ? payPill(true, 'time on a job, from the job clocks') :
        p.k ? paidSeg(p, i) + payPill(!p.unpaid, p.unpaid ? 'office choice: comes off this day\'s paid hours' : 'inside the day clock, paid like the rest of the day') : '') + '</div>';
  }
  /* Mend a day is wider than other boxes on a desktop, and its job clock ons never squash to a letter a line (Danielle, 9 Dec) */
  (function () {
    if (document.getElementById('mdWideCss')) return;
    var st = document.createElement('style'); st.id = 'mdWideCss';
    st.textContent = '.modal.mt-modal{max-width:min(1100px,92vw)}.mt-modal .md-reg{font-weight:700;white-space:nowrap}.mt-modal td.md-job{min-width:100px}' +
      '.mt-modal td.md-t,.mt-modal td.md-pay b,.mt-modal td.md-pay .btn{white-space:nowrap}.mt-modal th{white-space:nowrap}';
    document.head.appendChild(st);
  })();
  WS.mendDay = function (fid, date) {
    if (!WS.canMendTimes()) { WS.toast('Mending times needs Manage users or Book in jobs. Ask George.', 'bad'); return; }
    var F = fitters(), f = WS.fitter(fid) || F[0]; if (!f) return;
    date = date || WS.day(0);
    var e = WS.dayEntry(f, date), K = KINDS();
    var row = rowHtml;
    var jobsToday = [];
    (WS.state.jobs || []).forEach(function (j) { (j.clockOns || []).forEach(function (c, i) { if (c.fitterId === f.id && String(c.start).slice(0, 10) === date) jobsToday.push({ j: j, c: c, i: i }); }); });
    jobsToday.sort(function (x, y) { return String(x.c.start).localeCompare(String(y.c.start)); });
    var log = (f.timeEdits || []).filter(function (x) { return x.date === date; }).slice(-8).reverse();
    var st = e ? (e.st || []).map(function (p) { return { k: p.k, start: p.start, end: p.end, note: p.note || '', job: p.job || '', aj: p.aj, madeJob: p.madeJob, unpaid: !!p.unpaid }; }) : [];
    var gp = gapsOf(e).map(function (g) { return { from: g.from, to: g.to, office: !!g.office, _ipad: !g.office, _was: { from: g.from, to: g.to } }; });
    O.modal('Mend a day',
      '<div class="mt-two"><label class="f"><span class="lb">Technician</span><select class="in" id="mdFit">' + F.map(function (x) { return '<option value="' + esc(x.id) + '"' + (x.id === f.id ? ' selected' : '') + '>' + esc(x.name) + '</option>'; }).join('') + '</select></label>' +
      '<label class="f"><span class="lb">Day</span><input class="in" type="date" id="mdDate" value="' + esc(date) + '"></label></div>' +
      offHtml(f, date) +
      (WS.putBackDue && WS.putBackDue(f, date) ? '<div class="flagbox" id="mdConflict" style="margin:4px 0 10px;font-size:17px;font-weight:800">' + esc(f.name.split(' ')[0]) + '\'s iPad sent an older copy of this day over your change. Put your change back?' +
        '<div><button type="button" class="btn sm" id="mdPutBack" style="margin-top:8px">Put my change back</button></div></div>' : '') +
      (e ? '<div class="mt-paid" data-mdpaid style="margin:4px 0 10px;padding:10px 12px;border-radius:10px;background:var(--soft,#f1f3f6)"><span class="muted sm">Paid hours this day</span>' +
          '<div style="font-size:26px;font-weight:900" data-mdpaidh>' + (WS.daySplit && WS.daySplit(f, date).open ? '<span style="color:var(--bad)">Not clocked off: held, not paid yet</span>' : esc(WS.dur(WS.dayPaidHours ? WS.dayPaidHours(f, date) : 0))) + '</div>' +
          (WS.payApproved && WS.payApproved(f, date) ? '<div class="sm b">' + esc(WS.payApprovedText(WS.payApproved(f, date))) + '</div>' : '') + '</div>' +
        '<h3 style="margin:6px 0 8px">The day clock</h3>' +
        '<div class="mt-two"><label class="f"><span class="lb">Clocked on (on site)</span><input class="in" type="time" id="mdOn" value="' + esc(hm(e.on)) + '"></label>' +
        '<label class="f"><span class="lb">Clocked off (blank if still on site)</span><input class="in" type="time" id="mdOff" value="' + esc(hm(e.off)) + '"></label></div>' +
        '<div id="mdGaps">' + gp.map(gapHtml).join('') + '</div>' +
        '<button type="button" class="btn alt sm" id="mdAddGap">+ Clocked off (not working)</button>' +
        '<div class="muted sm" style="margin-top:4px">Time inside the day they were not working: clocked off and back in later, or hours with nothing clocked. Not paid.</div>' +
        '<h3 style="margin:10px 0 8px">Lunch, clinic and the rest</h3><div id="mdSt">' + st.map(row).join('') + '</div>' +
        '<button type="button" class="btn alt sm" id="mdAddSt">+ Add one</button>' +
        '<label class="inline" style="gap:8px;margin-top:12px;align-items:flex-start"><input type="checkbox" id="mdNoLunch"' + (e.noLunch === true ? ' checked' : '') + ' style="width:20px;height:20px">' +
          '<span><b>No lunch taken this day</b><div class="muted sm">No unpaid lunch comes off this day\'s pay.</div></span></label>' +
        '<label class="f" style="margin-top:12px"><span class="lb">Why (kept with the change)</span><input class="in" id="mdWhy" maxlength="120" placeholder="Like: forgot to clock off, left at 17:00"></label>'
        : '<div class="card tight" style="margin:6px 0 12px"><b>' + esc(f.name) + ' has no day clock on ' + esc(WS.dateShort(date)) + '.</b>' +
          '<div class="mt-two" style="margin-top:10px"><label class="f"><span class="lb">Clocked on</span><input class="in" type="time" id="mdNewOn"></label>' +
          '<label class="f"><span class="lb">Clocked off (blank if still on site)</span><input class="in" type="time" id="mdNewOff"></label></div>' +
          '<label class="f"><span class="lb">Took a lunch?</span><select class="in" id="mdNewLunch" style="max-width:260px"><option value="">Pick one</option><option value="yes">Yes, lunch taken</option><option value="no">No lunch taken</option></select></label>' +
          '<button type="button" class="btn sm" id="mdNew">Add the day</button></div>') +
      '<h3 style="margin:14px 0 8px">Job clock ons that day</h3>' +
      (jobsToday.length ? '<div class="tablewrap"><table class="tbl"><thead><tr><th>Job</th><th>On</th><th>Off</th><th class="num">Time</th><th>Pay</th><th></th></tr></thead><tbody>' +
        jobsToday.map(function (x) {
          var h = ((x.c.end ? ms(x.c.end) : Date.now()) - ms(x.c.start)) / 3600000, npx = WS.clockNoPay(x.j, x.c), np = !!npx;
          /* one line each: reg, on, off, time; the pay button short, the reason in its tooltip and once under the table (Danielle, 9 Dec) */
          return '<tr data-mdclock="' + esc(x.j.id) + '|' + x.i + '"' + (np ? ' style="opacity:.75"' : '') + '><td class="md-job"><span class="md-reg">' + esc(regOf(x.j)) + '</span>' + (x.c.assist ? ' <span class="pill">assisting</span>' : '') + (h < 5 / 60 && x.c.end ? ' <span class="pill warn">under 5 min</span>' : '') + '</td><td class="md-t">' + esc(hm(x.c.start)) + '</td><td class="md-t">' + (x.c.end ? esc(hm(x.c.end)) : '<span class="pill go">on it now</span>') + '</td>' +
            '<td class="num md-t">' + WS.hhmm(Math.max(0, h)) + '</td>' +
            '<td class="md-pay">' + (np ? '<b style="color:var(--bad);font-size:16px">Not counted in pay</b><div class="muted sm">already in another day (' + esc(npx.by || '') + ')</div>' : '<b style="color:var(--ok,#0f7b3a);font-size:16px">Counted in pay</b>') +
              '<div style="margin-top:6px"><button type="button" class="btn alt sm" data-mdnopay="' + esc(x.j.id) + '" data-mdi="' + x.i + '" title="' + (np ? 'Count this clock on in this day\'s pay again' : 'Don\'t count this in pay (already in another day). It stays on the job card and sheet.') + '">' + (np ? 'Count it in pay again' : 'Take out of pay') + '</button></div></td>' +
            '<td><button type="button" class="btn alt sm mt-edit" data-mdjob="' + esc(x.j.id) + '" data-mdi="' + x.i + '">Edit</button></td></tr>';
        }).join('') + '</tbody></table></div><div class="muted sm md-payhint" style="margin-top:6px">Take out of pay: for a clock on that is already in another day (signed off late). It stays on the job card and sheet.</div>' : '<div class="hint">No job clock ons that day. Add a missed one from the job card (Clock ons).</div>') +
      (e || jobsToday.length ? '<h3 style="margin:14px 0 8px">Wrong login? Move the whole day</h3>' +
        '<div class="hint" style="margin-bottom:8px">For when someone clocked on as somebody else. Moves the day clock and every job clock on that day to the right technician.</div>' +
        '<div class="inline" style="gap:8px;flex-wrap:wrap"><select class="in" id="mdTo" style="max-width:240px"><option value="">Move to</option>' +
        F.filter(function (x) { return x.id !== f.id; }).map(function (x) { return '<option value="' + esc(x.id) + '">' + esc(x.name) + '</option>'; }).join('') + '</select>' +
        '<label class="inline" style="gap:6px"><input type="checkbox" id="mdJobsToo" checked> Give the jobs they were planned for that day to them too</label>' +
        '<button type="button" class="btn alt sm" id="mdMove">Move the day</button></div>' : '') +
      (e ? '<div style="margin-top:14px"><button type="button" class="lnk" id="mdDelDay" style="color:var(--bad)">Remove this day (clocked on by mistake)</button></div>' : '') +
      (log.length ? '<h3 style="margin:14px 0 6px">Changes made in the office</h3><div class="mt-log">' + log.map(function (x) { return '<div><b>' + esc(x.by) + '</b> ' + esc(WS.whenUK(x.at)) + ': ' + esc(x.what) + '</div>'; }).join('') + '</div>' : ''),
      e ? 'Save the day' : '', e ? function () { return saveDay(f, date, st, gp); } : null, 'mt-modal');
    var reopen = function () { WS.mendDay(f.id, date); };
    $('mdFit').onchange = function () { WS.mendDay(this.value, $('mdDate').value || date); };
    $('mdDate').onchange = function () { if (this.value) WS.mendDay(f.id, this.value); };
    document.querySelectorAll('[data-mdjob]').forEach(function (b) { b.onclick = function () { WS.mendClock(b.dataset.mdjob, +b.dataset.mdi, reopen); }; });
    document.querySelectorAll('[data-mdnopay]').forEach(function (b) { b.onclick = function () { WS.toggleNoPay(b.dataset.mdnopay, +b.dataset.mdi, reopen); }; });
    if ($('mdAddSt')) $('mdAddSt').onclick = function () {
      readRows(st);
      st.push({ k: 'lunch', start: '', end: '', note: '' });
      $('mdSt').innerHTML = st.map(row).join(''); wireRows(st);
    };
    live = { f: f, date: date, st: st };
    wireRows(st); wireGaps(gp); wireOff(f, date);
    ['mdOn', 'mdOff', 'mdNoLunch'].forEach(function (id) { var x = $(id); if (x) { x.addEventListener('input', livePaid); x.addEventListener('change', livePaid); } });
    if ($('mdAddSt')) { var add0 = $('mdAddSt').onclick; $('mdAddSt').onclick = function () { add0.apply(this, arguments); livePaid(); }; }
    if ($('mdNew')) $('mdNew').onclick = function () {
      var on = stamp(date, $('mdNewOn').value), off = $('mdNewOff').value ? stamp(date, $('mdNewOff').value) : '';
      if (!on) { WS.toast('Put in the time they clocked on.', 'bad'); return; }
      var nOffA = nextDayOff(on, off, true), self = this;
      if (nOffA !== off) {
        if (!self.__nd) { var q = nextDayAsk(on, off, nOffA); mtAsk({ title: q.title, html: q.html, choices: [{ label: q.yes, run: function () { self.__nd = 1; try { self.onclick(); } finally { self.__nd = 0; } } }, { label: q.no, run: function () { self.__nd = -1; try { self.onclick(); } finally { self.__nd = 0; } } }] }); return; }
        if (self.__nd === 1) off = nOffA;
      }
      if (ms(on) > Date.now() + 5 * 60000) { WS.toast('That time is in the future. Put a time up to now (' + WS.nowStamp().slice(11, 16) + ').', 'bad'); return; }
      if (off && ms(off) <= ms(on)) { WS.toast(offBefore(on, off), 'bad'); return; }
      var lch = $('mdNewLunch').value;
      if (off && !lch) { WS.toast('Took a lunch? Pick yes or no.', 'bad'); return; }
      f.dayLog = (f.dayLog || []).concat([{ date: date, on: on, off: off, st: [], noLunch: lch === 'no' }]).sort(function (a, b) { return String(a.date).localeCompare(String(b.date)); }).slice(-62);
      if (WS.noteOfficeDay) WS.noteOfficeDay(f, date, null, who());   // an older copy without the day can not take it away
      logDay(f, date, 'Day added in the office: on ' + hm(on) + ', off ' + (off ? hm(off) : 'not yet') + (lch === 'no' ? ', no lunch taken' : lch === 'yes' ? ', lunch taken' : ''));
      WS.save(); WS.toast('Day added for ' + f.name + '.', 'ok'); reopen();
    };
    if ($('mdPutBack')) $('mdPutBack').onclick = function () {
      if (WS.putBackMend(f, date)) WS.toast('Your change is back.', 'ok'); else WS.toast('Nothing to put back: the day has changed since.', '');
      WS.mendDay(f.id, date);
    };
    if ($('mdDelDay')) $('mdDelDay').onclick = function () {
      var cur = WS.dayEntry(f, date); if (!cur) return;
      if (!this.__yes) { var self = this; mtAsk({ title: 'Remove ' + f.name + '\'s day on ' + WS.dateShort(date) + '?', html: esc(dayText(cur)) + '<div class="muted" style="margin-top:6px">Job clock ons are not touched.</div>',
        choices: [{ label: 'Keep the day', run: function () { } }, { label: 'Remove the day', bad: true, run: function () { self.__yes = 1; try { self.onclick(); } finally { self.__yes = 0; } } }] }); return; }
      var was0 = JSON.parse(JSON.stringify(cur));
      f.dayLog = (f.dayLog || []).filter(function (x) { return x !== cur; });
      forgetOff(f.id, date); forgetGaps(f, date);
      if (WS.noteOfficeDay) WS.noteOfficeDay(f, date, was0, who());   // an older copy can not bring the day back
      logDay(f, date, 'Day removed in the office (was ' + dayText(cur) + ')');
      WS.save(); WS.toast('Day removed.', 'ok'); reopen();
    };
    if ($('mdMove')) $('mdMove').onclick = function () { moveDay(f, date, $('mdTo').value, $('mdJobsToo').checked); };
  };
  /* Paid hours this day as typed (Danielle, 9 Dec: it stayed 15h while she typed): worked out from the boxes as they stand,
     the day put back straight after, nothing saved. An approved day keeps its approved figure. */
  var live = null;
  function livePaid() {
    var box = document.querySelector('[data-mdpaidh]'); if (!box || !live || !$('mdOn')) return;
    var f = live.f, date = live.date, st = live.st, e = WS.dayEntry(f, date); if (!e) return;
    if (WS.payApproved && WS.payApproved(f, date)) return;
    readRows(st);
    var on = stamp(date, $('mdOn').value); if (!on) return;
    var off = nextDayOff(on, $('mdOff').value ? stamp(date, $('mdOff').value) : '', true);   // asked on Save, not on every key
    var nd = off && off.slice(0, 10) !== date ? off.slice(0, 10) : '';
    var nd1 = !off && date < WS.day(0) ? (function () { var d = WS.parse(date); d.setDate(d.getDate() + 1); return WS.iso(d); })() : '';   // a day still running from an earlier date
    var at = function (t) { var x = stamp(date, t); if (x && (nd || nd1) && ms(x) < Math.floor(ms(on) / 60000) * 60000) { var y = stamp(nd || nd1, t); if (nd || ms(y) <= Date.now() + 300000) x = y; } return x; };   // to the minute: seconds on the clock on never move a time a day
    var keep = { on: e.on, off: e.off, st: e.st }, hadNL = Object.prototype.hasOwnProperty.call(e, 'noLunch'), nl0 = e.noLunch;
    try {
      e.on = on; e.off = off; e.noLunch = !!($('mdNoLunch') && $('mdNoLunch').checked);
      e.st = st.map(function (p) {
        var s = p._typed ? at(p.start) : p.start, en = p._typed ? (p.end ? at(p.end) : '') : p.end;
        return s ? { k: p.k, start: s, end: en || '', unpaid: !!p.unpaid } : null;
      }).filter(Boolean);
      var sp = WS.daySplit(f, date);
      box.innerHTML = sp.open ? '<span style="color:var(--bad)">Not clocked off: held, not paid yet</span>' : esc(WS.dur(WS.dayPaidHours(f, date)));
    } catch (x) { } finally {
      e.on = keep.on; e.off = keep.off; e.st = keep.st;
      if (hadNL) e.noLunch = nl0; else delete e.noLunch;
    }
  }
  function readRows(st) {
    document.querySelectorAll('#mdSt [data-mtst]').forEach(function (r) {
      var p = st[+r.dataset.mtst]; if (!p) return;
      if (!p._typed) p._was = { start: p.start, end: p.end };   // as kept, with the seconds
      p.k = r.querySelector('[data-mtk]').value;
      p.start = r.querySelector('[data-mts]').value; p.end = r.querySelector('[data-mte]').value; p.note = r.querySelector('[data-mtn]').value.trim();
      p._typed = true;
    });
  }
  function wireRows(st) {
    var redo = function () { $('mdSt').innerHTML = st.map(function (p, i) { return rowHtml(p, i); }).join(''); wireRows(st); livePaid(); };
    document.querySelectorAll('[data-mtrm]').forEach(function (b) {
      b.onclick = function () { readRows(st); st.splice(+b.dataset.mtrm, 1); redo(); };
    });
    // Paid / Not paid: one tap; What changed: the row shows its own pay line; any time typed: the paid hours follow
    document.querySelectorAll('#mdSt [data-mtpaid]').forEach(function (b) {
      b.onclick = function () { readRows(st); var p = st[+b.dataset.mtpaid]; if (!p) return; p.unpaid = b.dataset.v === '0'; redo(); };
    });
    document.querySelectorAll('#mdSt [data-mtk]').forEach(function (s) { s.addEventListener('change', function () { readRows(st); redo(); }); });
    document.querySelectorAll('#mdSt input').forEach(function (x) { x.addEventListener('input', livePaid); x.addEventListener('change', livePaid); });
  }
  /* A choice inside Mend a day, on top of it (11 Dec: OK and Cancel on the browser's own box read backwards, so a clock off
     typed on purpose looked refused). Big buttons that say what each one does; the first is the default. Back, Escape or a
     tap outside the box: nothing saved, the day as typed is still there to change. */
  function mtAsk(o) {
    var old = document.getElementById('mtAsk'); if (old) { if (old.__done) old.__done(); else old.remove(); }
    var w = document.createElement('div'); w.id = 'mtAsk'; w.className = 'mt-ask';
    w.setAttribute('style', 'position:fixed;top:0;left:0;right:0;bottom:0;z-index:100000;background:rgba(10,14,22,.55);display:flex;align-items:center;justify-content:center;padding:16px');
    w.innerHTML = '<div role="dialog" aria-modal="true" aria-labelledby="mtAskH" style="background:var(--card,#fff);color:var(--ink,#111);border-radius:16px;max-width:560px;width:100%;padding:22px;box-shadow:0 20px 60px rgba(0,0,0,.35)">' +
      '<h2 id="mtAskH" style="margin:0 0 10px;font-size:22px;font-weight:800">' + esc(o.title) + '</h2>' +
      (o.html ? '<div style="font-size:16px;line-height:1.45;margin-bottom:14px">' + o.html + '</div>' : '') +
      o.choices.map(function (c, n) {
        return '<button type="button" class="btn block' + (n && !c.bad ? ' alt' : '') + '" data-mtask="' + n + '" style="font-size:' + (n ? 17 : 19) + 'px;font-weight:800;min-height:' + (n ? 50 : 58) + 'px;margin-top:10px;width:100%' + (c.bad ? ';background:var(--bad);border-color:var(--bad);color:#fff' : '') + '">' + esc(c.label) + '</button>';
      }).join('') +
      (o.note ? '<div class="muted" style="font-size:15px;margin-top:12px">' + o.note + '</div>' : '') +
      '<div style="margin-top:12px;text-align:center"><button type="button" class="lnk" data-mtask="back">Back to the day, change nothing</button></div></div>';
    var t0 = Date.now(), downOn = null, host = document.querySelector('.mask .modal');
    var done = function () { w.remove(); document.removeEventListener('keydown', key, true); };
    w.__done = done;
    var key = function (e) {
      if (e.key === 'Escape') { e.stopPropagation(); e.preventDefault(); done(); return; }
      if (e.key === 'Tab') {   // Tab stays in the box: the day underneath can not be changed while it asks
        var bs = [].slice.call(w.querySelectorAll('button')), i = bs.indexOf(document.activeElement); if (!bs.length) return;
        e.preventDefault(); e.stopPropagation(); bs[i < 0 ? 0 : (i + (e.shiftKey ? bs.length - 1 : 1)) % bs.length].focus();
      }
    };
    w.onmousedown = function (e) { downOn = e.target; };
    w.onclick = function (e) {
      if (e.target === w) { if (downOn === w && Date.now() - t0 > 400) done(); return; }   // a double click on Save does not close it at once
      var b = e.target.closest && e.target.closest('[data-mtask]'); if (!b) return;
      done(); if (host && !document.body.contains(host)) return;   // the window it asked about has closed: nothing is run
      if (b.dataset.mtask !== 'back') o.choices[+b.dataset.mtask].run();
    };
    document.addEventListener('keydown', key, true);
    document.body.appendChild(w);
    var f0 = w.querySelector('[data-mtask="0"]'); if (f0) f0.focus();
  }
  /* clocked off the next day: the question as words for mtAsk (the old browser box, same facts) */
  function nextDayAsk(on, off, n) {
    var t = String(off).slice(11, 16), hh = +t.slice(0, 2), pm = (hh + 12) + ':' + t.slice(3), h = (ms(n) - ms(on)) / 3600000;
    var long = function (x) { return x.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' }); };
    return { title: 'Clocked off ' + (t === '00:00' ? 'midnight' : t) + ' the next day?',
      html: 'That makes a <b>' + esc(WS.dur(h)) + '</b> day, from clocking on at ' + esc(String(on).slice(11, 16)) + ' on ' + esc(long(WS.parse(String(on).slice(0, 10)))) + ' to ' + esc(t) + ' on ' + esc(long(WS.parse(String(n).slice(0, 10)))) + '.' +
        (h > 16 ? '<div style="margin-top:8px"><b>That is a long day.</b> If it was ' + esc(t) + ' in the afternoon on the same day, go back' + (hh >= 1 && hh < 12 ? ' and type ' + esc(pm) : '') + '.</div>' : ''),
      yes: 'Yes, clock off ' + (t === '00:00' ? 'midnight' : t) + ' the next day', no: 'No, go back and change the time' };
  }
  function saveDay(f, date, st, gp, ans) {
    ans = ans || {};
    var e = WS.dayEntry(f, date); if (!e) return false;
    readRows(st); gp = gp || []; readGaps(gp);
    var K = KINDS(), why = $('mdWhy').value.trim();
    var on = stamp(date, $('mdOn').value), off = $('mdOff').value ? stamp(date, $('mdOff').value) : '';
    var now = Date.now() + 5 * 60000;
    if (!on) { WS.toast('Put in the time they clocked on.', 'bad'); return false; }
    var nOff0 = nextDayOff(on, off, true);
    if (nOff0 !== off) {
      if (!ans.nextDay) { var q = nextDayAsk(on, off, nOff0); mtAsk({ title: q.title, html: q.html, choices: [{ label: q.yes, run: function () { ans.nextDay = 1; saveDay(f, date, st, gp, ans); } }, { label: q.no, run: function () { ans.nextDay = -1; saveDay(f, date, st, gp, ans); } }] }); return false; }
      if (ans.nextDay === 1) off = nOff0;   // No: the time as typed, which is then refused with what to type instead
    }
    // the clock on and off not changed keep their seconds (a part in the same minute is then not outside)
    if (e.on && String(on).slice(0, 16) === String(e.on).slice(0, 16)) on = e.on;
    if (off && e.off && String(off).slice(0, 16) === String(e.off).slice(0, 16)) off = e.off;
    // a day that runs past midnight: anything typed earlier than the clock on is the next morning
    var nd = off && off.slice(0, 10) !== date ? off.slice(0, 10) : '';
    var nd1 = !off && date < WS.day(0) ? (function () { var d = WS.parse(date); d.setDate(d.getDate() + 1); return WS.iso(d); })() : '';   // a day still running from an earlier date
    var at = function (t) { var x = stamp(date, t); if (x && (nd || nd1) && ms(x) < Math.floor(ms(on) / 60000) * 60000) { var y = stamp(nd || nd1, t); if (nd || ms(y) <= Date.now() + 300000) x = y; } return x; };   // to the minute: seconds on the clock on never move a time a day
    if (ms(on) > now || (off && ms(off) > now)) { WS.toast('That time is in the future. Put a time up to now (' + WS.nowStamp().slice(11, 16) + ').', 'bad'); return false; }
    if (off && ms(off) <= ms(on)) { WS.toast(offBefore(on, off), 'bad'); return false; }
    /* clocked off (not working): inside the day, from before to, not in the future, never overlapping. A time not changed
       keeps its seconds; a gap from the iPad that is not changed stays the iPad's (paid) */
    var keepS = function (x, w) { return x && w && String(x).slice(0, 16) === String(w).slice(0, 16) ? w : x; };
    // a day still running from an earlier date: a gap typed earlier than the clock on is the next morning
    var atG = function (t) { var x = at(t); if (x && !off && date < WS.day(0) && ms(x) < Math.floor(ms(on) / 60000) * 60000) { var d = WS.parse(date); d.setDate(d.getDate() + 1); x = stamp(WS.iso(d), t); } return x; };
    var away = [], dayTo = off || '', adj = [];   // adj: what Save sorted out by itself (the office has the final say, 8 Dec: only impossible times are refused)
    var dayKept = String(on).slice(0, 16) === String(e.on || '').slice(0, 16) && String(off || '').slice(0, 16) === String(e.off || '').slice(0, 16);
    for (var gi0 = 0; gi0 < gp.length; gi0++) {
      var g0 = gp[gi0], w0 = g0._was || {};
      if (!g0.from || !g0.to) { WS.toast('Clocked off (not working): put in from and back on.', 'bad'); return false; }
      var ga = keepS(atG(g0.from), w0.from), gb = keepS(atG(g0.to), w0.to);
      var same0 = !!g0._was && ga === w0.from && gb === w0.to && dayKept;   // checked again when the clock on or off moved
      if (same0) { var gs = { from: ga, to: gb }; if (g0.office) gs.office = true; gs._same = true; away.push(gs); continue; }   // as it was: not checked again
      var gtx = 'Clocked off (not working) ' + hm(ga) + ' to ' + hm(gb);
      if (ms(gb) <= ms(ga)) { WS.toast(gtx + ': back on has to be after ' + hm(ga) + '.', 'bad'); return false; }
      if (ms(ga) <= ms(on) || (dayTo && ms(gb) >= ms(dayTo))) {   // past the day clock: only the part inside the day is kept
        if (ms(ga) <= ms(on)) ga = WS.stampOf(new Date(ms(on) + 60000));
        if (dayTo && ms(gb) >= ms(dayTo)) gb = WS.stampOf(new Date(ms(dayTo) - 60000));
        if (ms(gb) <= ms(ga)) { adj.push(gtx + ' is outside the day, so it was left out'); continue; }
        adj.push(gtx + ' made ' + hm(ga) + ' to ' + hm(gb) + ', inside the day');
      }
      if (ms(gb) > Date.now() + 60000) { WS.toast(gtx + ': back on is in the future.', 'bad'); return false; }
      var mine = g0.office || !g0._was || ga !== w0.from || gb !== w0.to;
      var gq = { from: ga, to: gb }; if (mine) gq.office = true;
      away.push(gq);
    }
    away.sort(function (a, b) { return String(a.from).localeCompare(String(b.from)); });
    for (var gk = 1; gk < away.length; gk++) if (!(away[gk]._same && away[gk - 1]._same) && ms(away[gk].from) < ms(away[gk - 1].to)) {   // overlapping: made one
      var g1 = away[gk - 1], g2 = away[gk];
      adj.push('Clocked off (not working) ' + hm(g1.from) + ' to ' + hm(g1.to) + ' and ' + hm(g2.from) + ' to ' + hm(g2.to) + ' overlapped, so they were made one');
      if (ms(g2.to) > ms(g1.to)) g1.to = g2.to;
      g1.office = true; delete g1._same; away.splice(gk, 1); gk--;
    }
    var list = [], openN = 0, keptOut = [];
    for (var i = 0; i < st.length; i++) {
      var p = st[i], s = p._typed ? at(p.start) : p.start, en = p._typed ? (p.end ? at(p.end) : '') : p.end;
      /* a time not changed keeps its seconds (5 Dec: Save turned 13:28:07 into 13:28:00 on every entry of the day) */
      var w = p._was || {}, same = function (x, y) { return x && y && String(x).slice(0, 16) === String(y).slice(0, 16); };
      if (same(s, w.start)) s = w.start;
      if (same(en, w.end)) en = w.end;
      var nm = K[p.k] || p.k;
      if (!s) { WS.toast(nm + ': put in the time it started.', 'bad'); return false; }
      if (en && ms(en) <= ms(s)) { WS.toast(nm + ': the end has to be after the start.', 'bad'); return false; }
      if (!en && off) { en = ms(s) < ms(off) ? off : s; adj.push(nm + ' ended at ' + hm(off) + ', when they clocked off'); }
      if (!en) openN++;
      var q = { k: p.k, start: s, end: en, note: p.note || '', job: p.job || '' }; if (p.aj) q.aj = p.aj; if (p.madeJob) q.madeJob = p.madeJob; if (p.tr && p.k === 'clinic') q.tr = p.tr;   // clinic travel (16 Dec) stays travel   // made into a job (makejob.js): the mark stays
      if (p.unpaid && p.k !== 'lunch' && p.k !== 'assist') q.unpaid = true;   // the office ticked Not paid (9 Dec)
      list.push(q);
    }

    /* a part outside the day clock: offer to move the day clock to take it in, never refuse without a way through (4 Dec
       call: Aaron's day was 14:31 to 14:32, the buttons pressed in a minute; George put his clinic at 05:00 to 07:00 and
       Save only said it had to be between clocking on and off). A day of a few minutes is replaced, a real one is widened. */
    /* a few minutes either side is inside the day clock (11 Dec: a clinic ended 19:38:39, the clock off was typed 19:38, and the
       question came up over 39 seconds; the owner: "it shouldn't be as strict, maybe have a few minutes"): a part up to 5
       minutes before the clock on or after the clock off starts or ends there, nothing asked. Only past 5 minutes is it asked. */
    var GRACE = 5 * 60000;
    list.forEach(function (q) {
      if (ms(q.start) < ms(on) && ms(on) - ms(q.start) <= GRACE && (!q.end || ms(q.end) > ms(on))) q.start = on;
      if (off && q.end && ms(q.end) > ms(off) && ms(q.end) - ms(off) <= GRACE && ms(q.start) < ms(off)) q.end = off;
    });
    var outs = list.filter(function (q) { return ms(q.start) < ms(on) || (off && ms(q.end || q.start) > ms(off)); });
    if (outs.length) {
      var first = list.reduce(function (a, q) { return ms(q.start) < ms(a) ? q.start : a; }, list[0].start);
      var last = list.reduce(function (a, q) { var e = q.end || q.start; return ms(e) > ms(a) ? e : a; }, list[0].end || list[0].start);
      var tiny = off && ms(off) - ms(on) < 15 * 60000;
      var nOn = tiny || ms(first) < ms(on) ? first : on;
      var nOff = !off ? off : tiny || ms(last) > ms(off) ? last : off;
      var outN = outs.map(function (q) { return (K[q.k] || q.k) + ' ' + hm(q.start) + ' to ' + (q.end ? hm(q.end) : 'now'); });
      var outT = outs.map(function (q) { return hm(q.start) + ' to ' + (q.end ? hm(q.end) : 'now'); });
      /* asked once: a part the office chose to keep outside (keptOut on the day), with the day clock as it was, is not asked
         again; nor when the stretch would land on the same minutes */
      var oKey = function (q) { return q.k + '|' + q.start + '|' + (q.end || ''); }, kept0 = Array.isArray(e.keptOut) ? e.keptOut : [];
      var fresh = outs.filter(function (q) { return !dayKept || kept0.indexOf(oKey(q)) < 0; });
      if (ans.outs == null && (!fresh.length || (hm(nOn) === hm(on) && hm(nOff || '') === hm(off || '')))) ans.outs = 'keep';
      if (ans.outs == null) {
        var onCh = nOn !== on, offCh = nOff !== off, nm1 = String(f.name || '').split(' ')[0] || 'they';
        var keepL = onCh && offCh ? 'Keep clock on ' + hm(on) + ' and off ' + (off ? hm(off) : 'not yet') : onCh ? 'Keep clock on at ' + hm(on) : 'Keep clock off at ' + (off ? hm(off) : 'not yet');
        var strL = onCh && offCh ? 'Stretch the day to ' + hm(nOn) + ' to ' + (nOff ? hm(nOff) : 'not yet') : onCh ? 'Stretch the day to start at ' + hm(nOn) : 'Stretch the day to ' + (nOff ? hm(nOff) : 'not yet');
        mtAsk({ title: (outs.length === 1 ? 'This is' : 'These are') + ' outside the day clock',
          html: 'Clocked on ' + hm(on) + ', off ' + (off ? hm(off) : 'not yet') + '.<ul style="margin:8px 0 0 18px;padding:0">' + outN.map(function (x) { return '<li><b>' + esc(x) + '</b></li>'; }).join('') + '</ul>',
          choices: [{ label: keepL, run: function () { ans.outs = 'keep'; saveDay(f, date, st, gp, ans); } }, { label: strL, run: function () { ans.outs = 'stretch'; saveDay(f, date, st, gp, ans); } }],
          note: 'If you keep it, the ' + esc(outT.join(', ')) + ' time stays on the day as not paid. Delete ' + (outs.length === 1 ? 'that line' : 'those lines') + ' if ' + esc(nm1) + ' was not working.' });
        return false;
      }
      if (ans.outs === 'stretch') { on = nOn; off = nOff; }
      else { outN.forEach(function (x) { adj.push(x + ' is outside the day clock, kept as typed (time outside the day clock is not paid)'); }); keptOut = outs.map(oKey); }
    }
    list.sort(function (a, b) { return String(a.start).localeCompare(String(b.start)); });
    for (var k = 1; k < list.length; k++) {   // one still going or overlapping the next: it ends where the next starts
      var pv = list[k - 1];
      if (!pv.end || ms(pv.end) > ms(list[k].start)) { adj.push((K[pv.k] || pv.k) + ' ' + hm(pv.start) + ' now ends at ' + hm(list[k].start) + ', when ' + (K[list[k].k] || list[k].k) + ' started'); pv.end = list[k].start; }
    }
    // nothing clocked while not working (a status still going counts to now)
    for (var gi = 0; gi < away.length; gi++) {
      var g = away[gi]; if (!g.office) continue;   // the iPad's own gaps are left as they are
      var inG = list.filter(function (q) { return ms(q.start) < ms(g.to) && (q.end ? ms(q.end) : Infinity) > ms(g.from); })[0];
      if (inG) adj.push((K[inG.k] || inG.k) + ' ' + hm(inG.start) + ' to ' + (inG.end ? hm(inG.end) : 'now') + ' is while ' + f.name + ' was clocked off (not working, ' + hm(g.from) + ' to ' + hm(g.to) + '): kept as you set it');
    }
    away.forEach(function (g) { delete g._same; });
    var was = dayText(e), nl = !!($('mdNoLunch') && $('mdNoLunch').checked);
    var after = { date: e.date, on: on, off: off, st: list, noLunch: nl, away: away };
    if (dayText(after) === was) {   // Keep on a day not otherwise changed: only the choice is kept, so it is not asked again
      if (keptOut.length && JSON.stringify(keptOut) !== JSON.stringify(e.keptOut || [])) { e.keptOut = keptOut; WS.save(); WS.toast('Kept as it is. Not asked again for that line.', 'ok'); return false; }
      WS.toast('Nothing changed.', ''); return false;
    }
    var wasOff = e.off || '', wasDay = JSON.parse(JSON.stringify(e));
    e.on = on; e.off = off; e.st = list;
    if (keptOut.length || e.keptOut) e.keptOut = keptOut;   // what the office chose to keep outside: not asked again
    if (away.length || e.away) e.away = away;   // set, never removed (a removed field can come back through a merge)
    var og = away.filter(function (g) { return g.office; });
    if (og.length) noteGaps(f, date, { on: on, gaps: JSON.parse(JSON.stringify(og)), off: off, wasOff: wasOff, st: JSON.parse(JSON.stringify(list)) });
    else forgetGaps(f, date);
    if (nl || e.noLunch != null) e.noLunch = nl;   // set, never removed (a removed field can come back through a merge)
    if (off) e.at = '';
    forgetOff(f.id, date);
    if (WS.noteOfficeDay) WS.noteOfficeDay(f, date, wasDay, who());   // his iPad's older copy of the day can never undo this mend
    logDay(f, date, 'Day mended in the office: was ' + was + '; now ' + dayText(e) + (why ? '. Why: ' + why : '') + (adj.length ? '. Sorted out on save: ' + adj.join('; ') : ''));
    WS.save();
    /* pay is the day less lunch or the job clocks, whichever is more: a job clock through time marked not working still pays it */
    var jw = [];
    (WS.state.jobs || []).forEach(function (j) { (j.clockOns || []).forEach(function (c) {
      if (c.fitterId !== f.id || !c.start) return;
      var cs = ms(c.start), ce = c.end ? ms(c.end) : Date.now();
      og.forEach(function (g) { if (!jw.length && cs < ms(g.to) && ce > ms(g.from)) jw.push(regOf(j) + ' (' + hm(c.start) + ' to ' + (c.end ? hm(c.end) : 'now') + ')'); });
    }); });
    if (jw.length) WS.toast('Day mended for ' + f.name + '. ' + jw[0] + ' is clocked on in the time marked not working, so it is still paid. Mend that job clock below.', 'warn');
    else if (adj.length) WS.toast('Day mended for ' + f.name + '. Also sorted out: ' + adj.join('; ') + '.', 'warn');
    else WS.toast('Day mended for ' + f.name + '.', 'ok');
    setTimeout(function () { WS.mendDay(f.id, date); }, 0);
    return false;
  }
  function moveDay(f, date, toId, jobsToo, ans) {
    var t = WS.fitter(toId);
    if (!t) { WS.toast('Pick who to move it to.', 'bad'); return; }
    var e = WS.dayEntry(f, date), te = WS.dayEntry(t, date);
    if (e && te) { WS.toast(t.name + ' already has a day clock on ' + WS.dateShort(date) + '. Mend or remove that one first.', 'bad'); return; }
    var clocks = [];
    (WS.state.jobs || []).forEach(function (j) { (j.clockOns || []).forEach(function (c) { if (c.fitterId === f.id && String(c.start).slice(0, 10) === date) clocks.push({ j: j, c: c }); }); });
    var run = clocks.filter(function (x) { return !x.c.end; })[0], tRun = WS.runningJobOf && WS.runningJobOf(t.id);
    if (run && tRun) { WS.toast(t.name + ' is on ' + regOf(tRun) + ' now, and ' + f.name + ' is on ' + regOf(run.j) + '. Stop one first.', 'bad'); return; }
    if (!ans) { var mq = 'Move ' + f.name + '\'s ' + WS.dateShort(date) + ' to ' + t.name + '?\n' + (e ? 'The day clock (' + dayText(e) + ')\n' : '') + clocks.length + ' job clock on' + (clocks.length === 1 ? '' : 's') + (jobsToo ? ', and the jobs planned for ' + f.name + ' that day' : '');
      mtAsk({ title: 'Move ' + f.name + '\'s ' + WS.dateShort(date) + ' to ' + t.name + '?', html: esc(mq).replace(/\n/g, '<br>'),
        choices: [{ label: 'Keep it with ' + f.name, run: function () { } }, { label: 'Move the day to ' + t.name, run: function () { moveDay(f, date, toId, jobsToo, 1); } }] });
      return; }
    var eWas = e ? JSON.parse(JSON.stringify(e)) : null;
    if (e) {
      f.dayLog = (f.dayLog || []).filter(function (x) { return x !== e; });
      t.dayLog = (t.dayLog || []).concat([e]).sort(function (a, b) { return String(a.date).localeCompare(String(b.date)); }).slice(-62);
    }
    forgetOff(f.id, date); forgetOff(t.id, date);
    var gn = f.officeGaps && typeof f.officeGaps === 'object' ? f.officeGaps[date] : null;
    forgetGaps(f, date); forgetGaps(t, date);
    if (e && gn) noteGaps(t, date, gn);   // the office's clocked off (not working) note goes with the day
    if (e && WS.noteOfficeDay) { WS.noteOfficeDay(f, date, eWas, who()); WS.noteOfficeDay(t, date, null, who()); }   // an older copy on either iPad can not undo the move
    var jobsMoved = {};
    clocks.forEach(function (x) {
      var npm = WS.clockNoPay(x.j, x.c); if (npm) setNoPay(x.j, x.c, false);
      x.c.fitterId = t.id;
      if (npm) setNoPay(x.j, x.c, npm);
      if (jobsToo && x.j.fitterId === f.id && x.j.date === date) { x.j.fitterId = t.id; jobsMoved[x.j.id] = 1; }
    });
    var touched = {};
    clocks.forEach(function (x) { touched[x.j.id] = x.j; });
    Object.keys(touched).forEach(function (id) {
      WS.audit(touched[id], who(), 'Clock ons on ' + WS.dateShort(date) + ' moved in the office from ' + f.name + ' to ' + t.name + ' (wrong login)' + (jobsMoved[id] ? '; job given to ' + t.name : ''));
    });
    var what = (e ? 'day clock' : '') + (e && clocks.length ? ' and ' : '') + (clocks.length ? clocks.length + ' job clock on' + (clocks.length === 1 ? '' : 's') : '');
    logDay(f, date, 'Moved to ' + t.name + ' in the office: ' + what + (e ? ' (' + dayText(e) + ')' : ''));
    logDay(t, date, 'Moved from ' + f.name + ' in the office: ' + what + (e ? ' (' + dayText(e) + ')' : ''));
    WS.save();
    WS.toast(f.name + '\'s day moved to ' + t.name + '.', 'ok');
    WS.mendDay(t.id, date);
  }

  /* ---------------- Clock off from the Live view ----------------
     George's video, 6 Dec: "sometimes they forget to clock off. So we need a way that we can actually clock them off from the
     main hub". A technician still clocked on today gets a Clock off button on the Live view (only for those allowed to mend
     times). It asks the time (now, or a quick pick: the end of his last job, a normal day, closing time), Took a lunch? as
     his iPad asks it, and why. It then does what his iPad's Clock off does, at that time: the open lunch, clinic or other
     entry ends, the job clock still running stops (job history "Clocked off (clocked off for the day)", with who in the office
     did it), the day clock goes off. The change is kept on his record like Mend a day (timeEdits), and a note of it
     (officeOff) lets every device put the day right again if his iPad, out of signal at the time, sends back its older copy
     of the day (WS.officeOffFix, daystatus.js). Refused before his clock on, before what is still running started, and
     after now. */
  function upHM(t) { var x = Math.ceil(ms(t) / 60000) * 60000; return WS.stampOf(new Date(x)).slice(11, 16); }
  function runningOf(fid, T) {   // his job clocks still running that started today
    var out = [];
    (WS.state.jobs || []).forEach(function (j) { (j.clockOns || []).forEach(function (c) { if (c.fitterId === fid && !c.end && String(c.start).slice(0, 10) === T) out.push({ j: j, c: c }); }); });
    return out;
  }
  function runningEarlier(fid, T) {
    var out = [];
    (WS.state.jobs || []).forEach(function (j) { (j.clockOns || []).forEach(function (c) { if (c.fitterId === fid && !c.end && String(c.start).slice(0, 10) < T) out.push({ j: j, c: c }); }); });
    return out;
  }
  WS.stillClockedOn = function (f) {
    if (!f) return false;
    var e = WS.dayEntry ? WS.dayEntry(f, WS.day(0)) : null;
    return !!((e && e.on && !e.off) || runningOf(f.id, WS.day(0)).length);
  };
  /* the earliest he can be clocked off: nothing he did today may end after it */
  function floorOf(f, T, e, run) {
    var first = f.name.split(' ')[0], K = KINDS(), list = [];
    if (e && e.on) list.push({ t: ms(e.on), why: 'That is before ' + first + ' clocked on at ' + hm(e.on) + '.' });
    (e && e.away || []).forEach(function (a) { if (a && a.to) list.push({ t: ms(a.to), why: first + ' clocked on again at ' + hm(a.to) + '.' }); });
    (e && e.st || []).forEach(function (p) {
      var nm = K[p.k] || p.k;
      if (p.end) list.push({ t: ms(p.end), why: nm + ' ran until ' + hm(p.end) + '.' });
      else list.push({ t: ms(p.start), why: nm + ' started at ' + hm(p.start) + '.' });
    });
    run.forEach(function (x) { list.push({ t: ms(x.c.start), why: first + ' started ' + regOf(x.j) + ' at ' + hm(x.c.start) + '.' }); });
    (WS.state.jobs || []).forEach(function (j) { (j.clockOns || []).forEach(function (c) {
      if (c.fitterId === f.id && c.end && String(c.start).slice(0, 10) === T) list.push({ t: ms(c.end), why: first + ' was on ' + regOf(j) + ' until ' + hm(c.end) + '.' });
    }); });
    list = list.filter(function (x) { return !isNaN(x.t); });
    return list.reduce(function (a, x) { return !a || x.t > a.t ? x : a; }, null);
  }
  function lastJobEnd(f, T) {
    var best = null;
    (WS.state.jobs || []).forEach(function (j) { (j.clockOns || []).forEach(function (c) {
      if (c.fitterId === f.id && c.end && String(c.start).slice(0, 10) === T && (!best || ms(c.end) > ms(best.c.end))) best = { j: j, c: c };
    }); });
    return best;
  }
  function picksFor(f, T, e, run) {
    var on = e && e.on ? e.on : run.length ? run[0].c.start : '', out = [], now = Date.now();
    var lo = on ? ms(on) : 0;   // the office has the final say: any time from his clock on (8 Dec)
    var add = function (t, label) {
      var x = stamp(T, t); if (!x || ms(x) < lo || ms(x) > now) return;
      if (out.some(function (o) { return o.t === t; })) return;
      out.push({ t: t, label: label + ', ' + t });
    };
    add(WS.nowStamp().slice(11, 16), 'Now');
    var lj = lastJobEnd(f, T);
    if (lj && !run.length) add(hm(lj.c.end), 'End of his last job (' + regOf(lj.j) + ')');
    if (on) {
      var day = +f.dayHours || +WS.state.settings.dayHours || 8, pr = WS.state.settings.payRules || {};
      var lunchM = pr.lunchMins != null && pr.lunchMins !== '' ? +pr.lunchMins : 30, after = pr.lunchAfter != null && pr.lunchAfter !== '' ? +pr.lunchAfter : 6;
      var mins = Math.round(day * 60 + (day > after ? lunchM : 0));
      add(WS.stampOf(new Date(ms(on) + mins * 60000)).slice(11, 16), 'A normal day (' + WS.dur(day) + (day > after && lunchM ? ' plus lunch' : '') + ')');
    }
    var D = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'][WS.parse(T).getDay()], oh = (WS.state.settings.openHours || {})[D];
    if (oh && !oh.closed && /^\d\d:\d\d$/.test(oh.close || '')) add(oh.close, 'Closing time');
    return out;
  }
  /* Clock off has to be impossible to miss (8 Dec: the office clocked Aaron off and it never saved, nobody saw why). A refused
     save shows a big red box in the middle of the screen with why and what time to pick; a saved one a big green box that
     stays until closed and says when it is on the server. The small message still shows as well. */
  function ocBig(good, title, body, sub) {
    var old = document.getElementById('ocBig'); if (old) old.remove();
    var d = document.createElement('div');
    d.id = 'ocBig'; d.setAttribute('data-ocbig', good ? 'ok' : 'bad'); d.setAttribute('role', good ? 'status' : 'alert');
    d.style.cssText = 'position:fixed;top:0;left:0;right:0;bottom:0;z-index:100000;background:rgba(0,0,0,.5);display:flex;align-items:center;justify-content:center;padding:16px';
    d.innerHTML = '<div style="background:' + (good ? '#0f7b3a' : '#c0262d') + ';color:#fff;max-width:600px;width:100%;padding:28px 26px;border-radius:16px;text-align:center;box-shadow:0 12px 40px rgba(0,0,0,.4)">' +
      '<div style="font-size:30px;font-weight:900;line-height:1.2;margin-bottom:12px" data-ocbigt>' + esc(title) + '</div>' +
      '<div style="font-size:21px;font-weight:700;line-height:1.4" data-ocbigb>' + esc(body) + '</div>' +
      (sub ? '<div style="font-size:18px;font-weight:700;margin-top:12px;opacity:.95" data-ocbigs>' + esc(sub) + '</div>' : '') +
      '<button type="button" data-ocbigclose style="margin-top:20px;background:#fff;color:#111;border:0;border-radius:10px;font-size:20px;font-weight:800;padding:12px 30px;cursor:pointer">' + (good ? 'Close' : 'OK, change it') + '</button></div>';
    document.body.appendChild(d);
    d.querySelector('[data-ocbigclose]').onclick = function () { d.remove(); };
    return d;
  }
  WS.ocBig = ocBig;
  function refuse(msg, pick) {
    WS._bigSkip = 1; try { WS.toast(msg, 'bad'); } finally { WS._bigSkip = 0; }   // this box says it with the time to pick
    ocBig(false, 'Not clocked off. Nothing was saved.', msg + (pick && msg.indexOf('Pick ') < 0 ? ' ' + pick : ''));
    return false;
  }
  /* the green box: on the server once nothing for him is waiting to be sent */
  function watchSent(box, fid) {
    var line = box.querySelector('[data-ocbigs]'), t0 = Date.now();
    var tick = function () {
      if (!document.body.contains(box) || !line) return;
      var wait = window.NB && Array.isArray(NB.outbox) ? NB.outbox.filter(function (o) { return o && o.coll === 'fitters' && String(o.id) === String(fid); }).length : 0;
      if (!wait) { line.textContent = 'Saved on the server.'; line.setAttribute('data-ocsent', '1'); return; }
      if (Date.now() - t0 > 15000) line.textContent = 'Not on the server yet (no signal?). Keep this screen open: it sends when the signal is back.';
      if (Date.now() - t0 < 300000) setTimeout(tick, 500);
    };
    setTimeout(tick, 300);
  }
  WS.officeClockOff = function (fid) {
    if (!WS.canMendTimes() || (WS.isScreen && WS.isScreen())) { refuse('Clocking someone off needs Manage users or Book in jobs. Ask George.'); return; }
    var f = WS.fitter(fid); if (!f) return;
    var T = WS.day(0);
    if (!WS.stillClockedOn(f)) { WS.toast(f.name + ' is not clocked on.', ''); if (O.render) O.render(); return; }
    var go = function () { clockOffForm(f, T); };
    if (WS.signedGate) WS.signedGate(T, 'Clock off ' + f.name, go); else go();
  };
  function clockOffForm(f, T) {
    var e = WS.dayEntry(f, T), run = runningOf(f.id, T), old = runningEarlier(f.id, T), first = f.name.split(' ')[0], K = KINDS();
    var a = WS.dayActive(e), lunch = (e && e.st || []).filter(function (p) { return p.k === 'lunch'; }), dayOff = !!(e && e.on && e.off);
    var picks = picksFor(f, T, e, run);
    var now = (dayOff ? 'Clocked off for the day at ' + hm(e.off) + ', but still on a job' : e && e.on ? 'On site since ' + hm(e.on) : 'Not clocked on for the day') +
      (run.length ? '. On ' + run.map(function (x) { return regOf(x.j) + (x.c.assist ? ' (assisting)' : '') + ' since ' + hm(x.c.start); }).join(', ') : '') +
      (a && a.k !== 'assist' ? '. ' + (K[a.k] || a.k) + (a.note ? ': ' + a.note : '') + ' since ' + hm(a.start) : '') + '.';
    O.modal('Clock off ' + f.name,
      '<div class="hint" style="margin-bottom:12px">' + esc(now) + ' This does what his iPad\'s Clock off does, at the time you put: ' +
        (run.length ? 'the job clock stops, ' : '') + 'the day clock goes off and pay counts to then. Anything on his day after that time ends there. The office has the final say: his iPad can not undo it. It goes on his record with your name.</div>' +
      '<label class="f"><span class="lb">Clocked off at (today)</span><input class="in" type="time" id="ocTime" value="' + esc(WS.nowStamp().slice(11, 16)) + '" style="max-width:170px"></label>' +
      (picks.length ? '<div class="inline" style="gap:6px;flex-wrap:wrap;margin:-4px 0 12px">' + picks.map(function (p) { return '<button type="button" class="btn alt sm" data-octime="' + esc(p.t) + '">' + esc(p.label) + '</button>'; }).join('') + '</div>' : '') +
      (dayOff ? '' : lunch.length ? '<div class="hint" style="margin-bottom:12px">Lunch on his iPad: ' + esc(lunch.map(function (p) { return hm(p.start) + ' to ' + (p.end ? hm(p.end) : 'now'); }).join(', ')) + '.</div>'
        : '<label class="f"><span class="lb">Took a lunch?</span><select class="in" id="ocLunch" style="max-width:260px"><option value="">Pick one</option><option value="yes">Yes, lunch taken</option><option value="no">No lunch taken</option></select></label>') +
      '<label class="f"><span class="lb">Why (kept with the change)</span><input class="in" id="ocWhy" maxlength="120" value="Forgot to clock off"></label>' +
      (old.length ? '<div class="flagbox" style="margin-top:4px">' + esc(old.map(function (x) { return 'His clock on ' + regOf(x.j) + ' is still running from ' + WS.dateShort(String(x.c.start).slice(0, 10)) + ' at ' + hm(x.c.start) + '.'; }).join(' ')) +
        ' This does not stop it: open the job and mend that clock on.</div>' : ''),
      'Clock off', function () { return saveClockOff(f, T); }, 'oc-modal');
    document.querySelectorAll('[data-octime]').forEach(function (b) { b.onclick = function () { $('ocTime').value = b.dataset.octime; }; });
  }
  function saveClockOff(f, T) {
    var e = WS.dayEntry(f, T), run = runningOf(f.id, T), first = f.name.split(' ')[0];
    if (!WS.canMendTimes()) return refuse('Clocking someone off needs Manage users or Book in jobs. Ask George.');
    if (!((e && e.on && !e.off) || run.length)) { WS.toast(f.name + ' is already clocked off.', ''); O.closeModal(); if (O.render) O.render(); ocBig(true, f.name + ' is already clocked off', (e ? 'Day: ' + dayText(e) : 'No day clock') + '. Nothing was changed.'); return false; }
    var at = stamp(T, $('ocTime').value), why = $('ocWhy').value.trim();
    /* the office has the final say (8 Dec): only an impossible time is refused, before he clocked on or after now. Whatever his
       iPad started after the time picked ends there (WS.cutDayAt) */
    var onAt = e && e.on ? e.on : run.reduce(function (s, x) { return !s || ms(x.c.start) < ms(s) ? x.c.start : s; }, '');
    var pickOk = onAt ? 'Pick ' + upHM(onAt) + ' to ' + WS.nowStamp().slice(11, 16) + '.' : '';
    if (!at) return refuse('Put in the time ' + first + ' clocked off.', pickOk);
    if (ms(at) > Date.now()) return refuse('That is after now (' + WS.nowStamp().slice(11, 16) + '). Put the time ' + first + ' went home.', pickOk);
    if (onAt && ms(at) < Math.floor(ms(onAt) / 60000) * 60000) return refuse('That is before ' + first + ' clocked on at ' + hm(onAt) + '.', pickOk);
    if (onAt && ms(at) < ms(onAt)) at = onAt;   // the same minute he clocked on (he clocked on at 07:30:45, 07:30 picked): seconds never refuse
    var dayOff = !!(e && e.on && e.off && ms(at) >= ms(e.off));   // he clocked off the day himself, then went back on a job: only the job clock stops
    var hadLunch = dayOff || !!(e && (e.st || []).some(function (p) { return p.k === 'lunch'; }));
    var lch = $('ocLunch') ? $('ocLunch').value : '';
    if (!hadLunch && !lch) return refuse('Took a lunch? Pick yes or no.');
    if (!why) return refuse('Say why, like: forgot to clock off.');
    var was = e ? dayText(e) : 'no day clock', preDay = e ? JSON.parse(JSON.stringify(e)) : null;
    if (!e) {   // on a job but never clocked on for the day: on site from when that job started, as his iPad does
      var st0 = run.reduce(function (s, x) { return !s || ms(x.c.start) < ms(s) ? x.c.start : s; }, '');
      e = { date: T, on: st0, off: '', st: [] };
      f.dayLog = (f.dayLog || []).concat([e]).sort(function (x, y) { return String(x.date).localeCompare(String(y.date)); }).slice(-62);
    }
    run.forEach(function (x) { x.c.end = ms(x.c.start) >= ms(at) ? x.c.start : at; });   // started after the time picked: counts nothing
    var cut = WS.cutDayAt ? WS.cutDayAt(f, T, at, who(), why) : { st: [], jobs: [] };   // everything else of his after that time
    if (!dayOff) {
      var act = WS.dayActive(e); if (act) act.end = at;
      e.off = at; e.at = '';
      if (!hadLunch) e.noLunch = lch === 'no';
    }
    var jl = run.map(function (x) { return { id: x.j.id, start: x.c.start }; });
    cut.jobs.forEach(function (r) { if (!jl.some(function (y) { return y.id === r.id && y.start === r.start; })) jl.push(r); });
    var note = { ver: 2, on: e.on, off: at, by: who(), at: WS.nowStamp(), why: why, jobs: jl };   // ver 2: the final say rule (daystatus.js)
    if (dayOff) note.jobsOnly = true;
    if (!hadLunch) note.noLunch = lch === 'no';
    var keep = {}, from = WS.day(-14), oo = f.officeOff && typeof f.officeOff === 'object' ? f.officeOff : {};
    Object.keys(oo).forEach(function (d) { if (d >= from && d !== T) keep[d] = oo[d]; });
    keep[T] = note; f.officeOff = keep;
    if (WS.renoteOfficeDay) WS.renoteOfficeDay(f, T, preDay);   // a day the office mended earlier: its note now ends at this clock off
    var regs = run.map(function (x) { return regOf(x.j); }).filter(function (r, i, l) { return l.indexOf(r) === i; });
    logDay(f, T, 'Clocked off in the office at ' + hm(at) + ': ' + (dayOff ? 'the day clock was already off (' + was + ')' : 'was ' + was + '; now ' + dayText(e)) + (hadLunch || lch === 'no' ? '' : '; lunch taken') +
      (regs.length ? '; stopped the clock on ' + regs.join(', ') : '') + (cut.st.length || cut.jobs.length ? '; ended at ' + hm(at) + ': ' + (cut.st.length + cut.jobs.length) + ' thing' + (cut.st.length + cut.jobs.length === 1 ? '' : 's') + ' his iPad had going after it' : '') + '. Why: ' + why);
    var done = {};
    run.forEach(function (x) { if (done[x.j.id]) return; done[x.j.id] = 1; WS.audit(x.j, who(), 'Clocked off (clocked off for the day) for ' + f.name + ' by the office at ' + hm(at) + '. Why: ' + why); });
    WS.save();
    O.closeModal();
    WS.toast(f.name + ' clocked off at ' + hm(at) + '.', 'ok');
    if (O.render) O.render();
    watchSent(ocBig(true, f.name + ' clocked off at ' + hm(at), (dayOff ? 'The day clock was already off' : 'Day clock off at ' + hm(at)) +
      (regs.length ? '. Job clock stopped on ' + regs.join(', ') : '') + '. Pay counts to ' + hm(at) + '.', 'Saving to the server...'), f.id);
    return false;
  }
  /* the office mending the day or its clocks by hand takes over from a Live view clock off: its note goes, so the day is
     never put back to the earlier clock off */
  function forgetOff(fid, date) {
    var f = WS.fitter(fid); if (!f || !f.officeOff || typeof f.officeOff !== 'object' || !f.officeOff[date]) return;
    var keep = {}; Object.keys(f.officeOff).forEach(function (d) { if (d !== date) keep[d] = f.officeOff[d]; });
    f.officeOff = keep;
  }
  WS.forgetOfficeOff = forgetOff;
  function dressLive() {
    if (!WS.canMendTimes() || (WS.isScreen && WS.isScreen())) return;
    var F = WS.state.settings.fitters || [], cols = document.querySelectorAll('#view .live > .lcol');
    F = WS.fitterSort ? WS.fitterSort(F) : F;
    F.forEach(function (f, i) {
      var col = cols[i]; if (!col || col.querySelector('[data-ocoff]')) return;
      var nm = col.querySelector('.lhead .nm'); if (!nm || nm.textContent !== f.name) return;   // drawn in the same order
      if (!WS.stillClockedOn(f)) return;
      var hd = col.querySelector('.lhead'); if (!hd) return;
      hd.insertAdjacentHTML('beforeend', '<div class="oc-row"><button type="button" class="btn alt sm" data-ocoff="' + esc(f.id) + '">Clock off</button></div>');
    });
    document.querySelectorAll('[data-ocoff]').forEach(function (b) { b.onclick = function (ev) { ev.stopPropagation(); WS.officeClockOff(b.dataset.ocoff); }; });
  }

  /* ---------------- where it is reached ---------------- */
  function install() {
    // the Live view: Clock off for anyone still clocked on
    var lw0 = W.live;
    W.live = function () {
      var r = lw0 ? lw0.apply(this, arguments) : null;
      try { dressLive(); } catch (e) { console.warn('mendtimes', e); }
      return r;
    };
    // the job card: Edit on each clock on, and Add a missed clock on
    var jc0 = O.jobCard;
    if (jc0) O.jobCard = function (id) {
      var r = jc0.apply(this, arguments);
      try { dressCard(id); } catch (e) { console.warn('mendtimes', e); }
      return r;
    };
    // Timesheets: tap a day to mend it, and Mend a day
    var w0 = W.timesheets;
    W.timesheets = function () {
      var r = w0 ? w0.apply(this, arguments) : null;
      try { dressTimesheets(); } catch (e) { console.warn('mendtimes', e); }
      return r;
    };
  }
  function dressCard(id) {
    var j = WS.job(id), mb = document.querySelector('.modal .mb'); if (!j || !mb || !WS.canMendTimes()) return;
    var h = [].filter.call(mb.querySelectorAll('h3'), function (x) { return x.textContent.trim() === 'Clock ons'; })[0];
    var btn = '<button type="button" class="btn alt sm" id="mtAdd">+ Add a missed clock on</button>';
    if (h) {
      var wrap = h.nextElementSibling, rows = wrap ? wrap.querySelectorAll('tbody tr') : [];
      var th = wrap && wrap.querySelector('thead tr'); if (th) th.insertAdjacentHTML('beforeend', '<th></th>');
      [].forEach.call(rows, function (tr, i) { tr.insertAdjacentHTML('beforeend', '<td><button type="button" class="btn alt sm mt-edit" data-mtc="' + i + '">Edit</button></td>'); });
      if (wrap) wrap.insertAdjacentHTML('afterend', '<div style="margin-top:8px">' + btn + '</div>');
    } else {
      var sep = mb.querySelector('.sep');
      var html = '<h3 style="margin:18px 0 8px">Clock ons</h3><div class="hint">Nobody has clocked on this job.</div><div style="margin-top:8px">' + btn + '</div>';
      if (sep) sep.insertAdjacentHTML('beforebegin', html); else mb.insertAdjacentHTML('beforeend', html);
    }
    mb.querySelectorAll('[data-mtc]').forEach(function (b) { b.onclick = function () { WS.mendClock(id, +b.dataset.mtc); }; });
    if ($('mtAdd')) $('mtAdd').onclick = function () { WS.mendClock(id, -1); };
  }
  function dressTimesheets() {
    if (!WS.canMendTimes()) return;
    var p = WS.payroll(O.tsWeek), tb = document.querySelector('.wkgrid tbody'); if (!tb) return;
    var trs = tb.querySelectorAll('tr');
    p.rows.forEach(function (r, ri) {
      var tr = trs[ri]; if (!tr) return;
      var tds = tr.querySelectorAll('td');
      p.days.forEach(function (d, di) {
        var td = tds[di + 1]; if (!td) return;
        td.classList.add('mt-cell'); td.title = 'Mend ' + r.fitter.name + '\'s ' + WS.dateShort(d);
        td.dataset.mtfit = r.fitter.id; td.dataset.mtday = d;
        td.onclick = function () { WS.mendDay(r.fitter.id, d); };
      });
    });
    var exp = $('tExp');
    if (exp && !$('tMend')) {
      exp.insertAdjacentHTML('beforebegin', '<button class="btn alt sm" id="tMend">Mend a day</button>');
      $('tMend').onclick = function () { var f = fitters()[0]; if (f) WS.mendDay(f.id, WS.day(0)); };
    }
    var card = document.querySelector('.wkgrid');
    if (card && !document.getElementById('tMendHint')) card.closest('.tablewrap').insertAdjacentHTML('afterend', '<div class="hint" id="tMendHint" style="margin-top:8px">Tap a day to mend it: clock on and off, lunch, clinic, the job clock ons, or move it to the right technician.</div>');
  }
  var boot0 = O.boot;
  O.boot = function () { install(); return boot0.apply(this, arguments); };
})();
