/* Make this a job (5 Dec: "Don't ask for his finish time, just make it so they can mend it"). A technician who puts
   work under Other (or Clinic) on the iPad, like "Exhaust replacement" with the reg in the note, leaves time nobody can bill.
   The office turns that entry into a job card: customer and vehicle (a reg lookup adds a new one), job type, and the job is
   made with a clock on for that technician from the entry's own start and end, numbered after the highest JC, ready for
   Pass QC, with the technician's note as the write up. An entry with no end asks for the end first.
   The entry is marked (madeJob on the entry, fromEntry on the job, so either one is enough), the button goes, and its
   hours leave Other in the day split: the time is on the job now, never counted twice. Pay is from clock on to clock off
   (or the larger of that and the job clocks), and the new clock sits inside the day, so pay does not change: an end after
   their clock off, or over another clock of theirs, is refused (review 5 Dec), the day is mended first.
   A made job that is cancelled keeps its clock, and a cancelled job's clocks still count in hours (WS.jobTimeOn), so the
   time stays its: "Make it again" moves that clock to the new job, never a second clock for the same time.
   Job numbers are made on each device, and now an iPad with no signal makes jobs too: two live jobs with one number are
   put right on every device the same way (WS.fixJobNumbers, below).
   Reached from Mend a day and the Live view (office), and + Add a job on the iPad (from a voice note, 5 Dec).
   Shared by the office and the fitter app. */
(function () {
  var MAKE = { other: 1, clinic: 1 };
  /* Workshop maintenance with a reg in the note is work on a customer's vehicle too (7 Dec): it can be made a job */
  function makeable(p) { return !!(p && (MAKE[p.k] || (p.k === 'maint' && WS.regInNote(p.note)))); }
  WS.MAKE_JOB_KINDS = MAKE;
  function ms(s) { return s ? WS.parse(s).getTime() : NaN; }
  function hm(s) { return String(s || '').slice(11, 16); }
  function stampNow() { return WS.nowStamp(); }
  function kindName(k) { return (WS.DAY_KINDS && WS.DAY_KINDS[k]) || k; }
  function regKey(s) { return String(s || '').toUpperCase().replace(/[^A-Z0-9]/g, ''); }
  /* the iPad loads neither reglookup.js nor settings-live.js: the same two rules here, so a reg and a task list come out
     the same on every device (review 5 Dec) */
  if (!WS.normReg) WS.normReg = function (s) {
    var r = String(s || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
    return /^[A-Z]{2}\d{2}[A-Z]{3}$/.test(r) ? r.slice(0, 4) + ' ' + r.slice(4) : r;
  };
  if (!WS.tasksFor) WS.tasksFor = function (type) {
    var t = ((WS.state.settings || {}).jobTasks || {})[type];
    return (t || (WS.JOB_TASKS || {})[type] || []).slice();
  };

  function sameStart(a, b) { return ms(a) === ms(b) || String(a).slice(0, 16) === String(b).slice(0, 16); }   // the same minute: a start mended to the minute
  function fromClocks(j, fid) { return (j.clockOns || []).filter(function (c) { return c.fromEntry && c.fitterId === fid; }); }
  /* the job holding an entry's time, or null: a live job made from it, else a cancelled one that still has its clock
     (that clock still counts in hours). A job that has gone, or a cancelled one with no clock left, frees the entry. */
  WS.madeJobOf = function (fid, p) {
    if (!p || !p.start) return null;
    var mine = function (x) { return x && x.fromEntry && x.fromEntry.fitterId === fid && sameStart(x.fromEntry.start, p.start); };
    var j = p.madeJob ? WS.job(p.madeJob) : null;
    if (j && j.status !== 'cancelled') return j;
    var all = (WS.state.jobs || []).filter(mine);
    return all.filter(function (x) { return x.status !== 'cancelled'; })[0] ||
      (j && j.status === 'cancelled' && fromClocks(j, fid).length ? j : null) ||
      all.filter(function (x) { return fromClocks(x, fid).length; })[0] || null;
  };
  WS.canMakeJob = function (fid, p) { var h = WS.madeJobOf(fid, p); return !!(makeable(p) && (!h || h.status === 'cancelled')); };

  /* a vehicle by its reg or fleet number, on any customer's fleet */
  WS.vehicleByReg = function (reg) {
    var k = regKey(reg); if (!k) return null;
    var hit = (WS.state.vehicles || []).filter(function (v) { return regKey(v.reg) === k || (v.fleetNo && regKey(v.fleetNo) === k); });
    return hit.filter(function (v) { return !WS.isSold(v); })[0] || hit[0] || null;   // one still ours first
  };
  /* a reg written in the technician's note ("Exhaust replacement mk75jzp"): the first word that is a vehicle we have */
  WS.regInNote = function (note) {
    var words = String(note || '').split(/[^A-Za-z0-9]+/);
    for (var i = 0; i < words.length; i++) { if (words[i].length >= 4 && /\d/.test(words[i]) && /[A-Za-z]/.test(words[i]) && WS.vehicleByReg(words[i])) return WS.vehicleByReg(words[i]); }
    for (var n = 0; n + 1 < words.length; n++) { var two = words[n] + words[n + 1]; if (two.length >= 5 && two.length <= 8 && WS.vehicleByReg(two)) return WS.vehicleByReg(two); }   // "MK75 JZP"
    return null;
  };
  WS.entryOf = function (fid, date, start) {
    var f = WS.fitter(fid), e = WS.dayEntry(f, date); if (!e) return null;
    var t = ms(start);
    var list = e.st || [];
    return list.filter(function (p) { return ms(p.start) === t; })[0] ||
      list.filter(function (p) { return String(p.start).slice(0, 16) === String(start).slice(0, 16); })[0] || null;   // mended to the minute
  };

  /* make the job. o = { fitterId, date, start, end (only when the entry has none), vehicleId, newVehicle, type, note, who, running }
     (force is no longer used: an overlap is always refused.)
     running: the iPad's + Add a job while the Other is still going, the clock runs on from the entry's start.
     Returns { job } or { err } (with clash: another clock of theirs overlaps; offDay: the end is after their clock off). */
  WS.jobFromEntry = function (o) {
    var f = WS.fitter(o.fitterId), p = f && WS.entryOf(o.fitterId, o.date, o.start);
    if (!p) return { err: 'That time has changed since this opened. Open it again.' };
    if (!makeable(p)) return { err: 'Only Other, Clinic, and Workshop maintenance with a reg, can be made into a job.' };
    var made = WS.madeJobOf(f.id, p);
    if (made && made.status !== 'cancelled') return { err: 'That time is already on ' + made.no + '.', job: made, already: true };
    var moving = made ? fromClocks(made, f.id) : [];   // made before, then cancelled: its clock moves to the new job
    var end = o.running ? '' : (p.end || o.end || '');
    if (!o.running && !end) return { err: 'Put in the time the work finished.', needEnd: true };
    if (end && !(ms(end) > ms(p.start))) return { err: 'The end has to be after ' + hm(p.start) + ', when it started.', needEnd: true };
    if (end && ms(end) > Date.now() + 5 * 60000) return { err: 'That end time is in the future.', needEnd: true };
    var day = WS.dayEntry(f, o.date);
    if (end && day && day.off && ms(end) > ms(day.off) + 60000)
      return { err: f.name.split(' ')[0] + ' clocked off at ' + hm(day.off) + '. Mend the day first if the work ran later.', needEnd: true, offDay: true };
    var nv = o.newVehicle || null, v = nv || WS.vehicle(o.vehicleId);   // newVehicle: a reg on nobody's fleet, added only when the job is made
    if (!v) return { err: 'Pick the vehicle, or type its reg.' };
    if (nv && WS.vehicleByReg(nv.reg)) return { err: nv.reg + ' is already on a fleet. Look it up again.' };
    if (!v.operatorId || !WS.operator(v.operatorId)) return { err: v.reg + ' is not on a customer\'s fleet. Pick the customer.' };
    var type = String(o.type || '').trim();
    if (!type) return { err: 'Pick the job type.' };
    var a = ms(p.start), b = end ? ms(end) : Date.now();
    /* every clock of theirs counts in hours, a cancelled job's too, so an overlap would count twice: refused, mend that clock first */
    var clash = null;
    (WS.state.jobs || []).forEach(function (j) { (j.clockOns || []).forEach(function (c) {
      if (clash || c.fitterId !== f.id || !c.start || moving.indexOf(c) >= 0) return;
      var s = ms(c.start), e2 = c.end ? ms(c.end) : Date.now();
      if (s < b && e2 > a) clash = { job: j, c: c };
    }); });
    if (clash) return { clash: clash, err: f.name.split(' ')[0] + ' was clocked on ' + (((WS.vehicle(clash.job.vehicleId) || {}).reg) || clash.job.no) + ' (' + clash.job.no + ') ' + hm(clash.c.start) + ' to ' + (clash.c.end ? hm(clash.c.end) : 'now') + ' in that time, so it would count twice. Mend that clock first.' };
    var who = o.who || 'Office', note = String(o.note != null ? o.note : p.note || '').trim();
    var tasks = (WS.tasksFor ? WS.tasksFor(type) : ((WS.JOB_TASKS || {})[type] || [])).map(function (x, i) { return { id: 't' + i, text: x, done: !o.running }; });
    var span = kindName(p.k) + (p.note ? ' (' + p.note + ')' : '') + ', ' + f.name + ' ' + WS.dateShort(o.date) + ' ' + hm(p.start) + ' to ' + (end ? hm(end) : 'now');
    var j = {
      id: WS.uid('j'), no: 'JC' + WS.nextNo(WS.state.jobs, 1000),
      vehicleId: v.id, operatorId: v.operatorId, type: type, date: o.date, bay: '', fitterId: f.id,
      estHours: end ? Math.round((b - a) / 36000) / 100 : WS.stdTime(type), order: 99, priority: 'normal',
      source: o.running ? 'iPad' : 'Office', status: o.running ? 'in_progress' : 'qc',
      tasks: tasks, notes: o.running ? note : 'Made from ' + span + '.', orderNo: '',
      parts: [], clockOns: [{ fitterId: f.id, start: p.start, end: end, fromEntry: true }], photos: [],
      inspection: null, defects: [], qc: null, invoiceId: '',
      fitterNotes: o.running ? '' : note,
      fromEntry: { fitterId: f.id, date: o.date, start: p.start, k: p.k },
      createdAt: WS.nowStamp(),
      audit: [{ at: WS.nowStamp(), who: who, what: 'Job card made from ' + span + (o.running ? '' : '. Ready for Pass QC') }]
    };
    if (nv) WS.state.vehicles.push(nv);
    if (moving.length) {
      made.clockOns = (made.clockOns || []).filter(function (c) { return moving.indexOf(c) < 0; });
      WS.audit(made, who, 'Clock on ' + hm(p.start) + ' to ' + (moving[0].end ? hm(moving[0].end) : 'now') + ' moved to ' + j.no + ' (made again from the same time)');
      j.audit.push({ at: WS.nowStamp(), who: who, what: 'Made again: ' + made.no + ' was cancelled, its clock moved here' });
    }
    var pe = WS.dayEntry(f, o.date), preDay = pe ? JSON.parse(JSON.stringify(pe)) : null;
    if (!p.end) p.end = end || stampNow();   // the Other ends here: the time is the job's now
    p.madeJob = j.id;
    if (WS.renoteOfficeDay) WS.renoteOfficeDay(f, o.date, preDay);   // a mended day: its note keeps the made job
    if (o.running) { var e = WS.dayEntry(f, o.date); if (e) e.resume = ''; }
    f.timeEdits = (f.timeEdits || []).concat([{ at: WS.nowStamp(), by: who, date: o.date, what: 'Made into ' + j.no + ': ' + span }]).slice(-200);
    WS.state.jobs.push(j);
    WS.save();
    return { job: j };
  };

  /* the day split: an entry made into a job is time on that job, so it leaves Other (or Clinic) */
  var split0 = WS.daySplit;
  if (split0) WS.daySplit = function (f, d) {
    var out = split0.apply(this, arguments), e = WS.dayEntry(f, d);
    if (!e || !out) return out;
    (e.st || []).forEach(function (p) {
      if (!(MAKE[p.k] || p.k === 'maint') || !p.end || !WS.madeJobOf(f.id, p) || out[p.k] == null) return;
      var h = (ms(p.end) - ms(p.start)) / 3600000;
      if (h > 0) out[p.k] = Math.max(0, Math.round((out[p.k] - h) * 100) / 100);
    });
    return out;
  };

  /* ---------------- one number, one job ----------------
     Review 5 Dec: numbers are made on the device ('JC' + the highest + 1). An iPad with no signal and the office can both make
     JC1051. Records are kept by id, so nothing is lost, but the number goes on the invoice and to Xero. After a load and
     after every change (here or arriving), on every device by the same rule so they agree: in a group of live jobs with one
     number, the one made first (createdAt, then id) keeps it, or the invoiced one if one is; every other one that has no
     invoice gets the next free number, with a line in its history. An invoiced job is never touched: two invoiced ones are
     left and reported once. Also two live jobs made from the same Other time (two office people at once): the later one is
     marked (twinOf) and the job card says so; nothing is deleted. twinOf '' means no twin. */
  function invoiced(j) {
    return !!j.invoiceId || (WS.state.invoices || []).some(function (i) { return i && i.jobId === j.id && !i.deleted; });
  }
  function order(a, b) { return String(a.createdAt || '').localeCompare(String(b.createdAt || '')) || String(a.id).localeCompare(String(b.id)); }
  WS.fixJobNumbers = function () {
    var jobs = (WS.state.jobs || []).filter(function (j) { return j && j.id && j.no; }), by = {}, changed = 0, next = 0;
    jobs.forEach(function (j) { var k = String(j.no).trim().toUpperCase(); (by[k] = by[k] || []).push(j); });
    Object.keys(by).forEach(function (k) {
      var g = by[k]; if (g.length < 2) return;
      g.sort(order);
      var keep = g.filter(invoiced)[0] || g[0];
      g.forEach(function (j) {
        if (j === keep) return;
        if (invoiced(j)) {
          var key = 'ws:dupNo:' + k;
          try {
            if (localStorage.getItem(key)) return;
            /* the key had another prefix before 10 Dec: read once, so a browser that already reported this number stays quiet */
            var old = Object.keys(localStorage).filter(function (x) { return x !== key && x.slice(-(':dupNo:' + k).length) === ':dupNo:' + k; })[0];
            localStorage.setItem(key, '1');
            if (old) { localStorage.removeItem(old); return; }
          } catch (e) { }
          if (WS.reportError) WS.reportError('Job numbers', k + ' is on two invoiced jobs (' + keep.id + ', ' + j.id + '): left as they are, needs a look');
          return;
        }
        if (!next) next = WS.nextNo(WS.state.jobs, 1000);
        var was = j.no, pre = String(was).replace(/\d+\s*$/, '') || 'JC';
        j.no = pre + next++;
        var v = WS.vehicle(keep.vehicleId);
        WS.audit(j, 'System', 'Job number ' + was + ' changed to ' + j.no + ': ' + was + ' was also given to ' + ((v && v.reg) || 'another job') + ' (' + (keep.source || 'made') + ', ' + String(keep.createdAt || '').replace('T', ' ').slice(0, 16) + '), made on two devices at once');
        changed++;
      });
    });
    /* two live jobs from the same Other time */
    var seen = {};
    jobs.filter(function (j) { return j.fromEntry && j.status !== 'cancelled'; }).sort(order).forEach(function (j) {
      var k = j.fromEntry.fitterId + '|' + String(j.fromEntry.start).slice(0, 16);
      if (!seen[k]) { seen[k] = j; if (j.twinOf) { j.twinOf = ''; changed++; } return; }   // set to empty, never removed: a removed field can come back through a merge
      if (j.twinOf !== seen[k].id) {
        j.twinOf = seen[k].id;
        WS.audit(j, 'System', 'Made from the same time as ' + seen[k].no + ' (made twice at once): check it is not the same work twice');
        changed++;
      }
    });
    return changed;
  };
  var fixT = null, fixing = false;
  function fixSoon() {
    if (fixing) return;
    clearTimeout(fixT);
    fixT = setTimeout(function () {
      fixing = true;
      try { if (WS.fixJobNumbers()) WS.save(); } catch (e) { console.error('fixJobNumbers', e); }
      fixing = false;
    }, 400);
  }
  if (WS.onChange) WS.onChange(fixSoon);
  fixSoon();

  /* ---------------- the office ---------------- */
  if (!(WS.O && WS.O.WIRE)) return;
  var O = WS.O, $ = WS.$, esc = WS.esc;
  var css = document.createElement('style');
  css.textContent = '.mj-list{margin:6px 0 4px}.mj-it{display:flex;gap:10px;align-items:center;flex-wrap:wrap;padding:7px 0;border-bottom:1px solid var(--line)}' +
    '.mj-it .t{flex:1 1 220px;min-width:0}.mj-live{padding:8px 12px;border-bottom:1px solid var(--line);background:var(--soft);font-size:13px}' +
    '.mj-live .mj-it{border:0;padding:4px 0}.mj-two{display:grid;grid-template-columns:1fr 1fr;gap:10px}@media (max-width:640px){.mj-two{grid-template-columns:1fr}}';
  document.head.appendChild(css);
  function me() { var u = WS.me && WS.me(); return (u && (u.first || u.name)) || 'Office'; }
  function can() { return WS.canMendTimes ? WS.canMendTimes() : false; }
  function itemHtml(f, d, p) {
    var mj = WS.madeJobOf(f.id, p);
    var txt = '<b>' + esc(kindName(p.k)) + '</b> ' + esc(hm(p.start)) + ' to ' + (p.end ? esc(hm(p.end)) : '<i>no end</i>') + (p.note ? ': ' + esc(p.note) : '');
    var gone = mj && mj.status === 'cancelled';
    return '<div class="mj-it"><div class="t">' + txt + '</div>' + (mj
      ? '<span class="pill ' + (gone ? 'warn' : 'ok') + '">Made into ' + esc(mj.no) + (gone ? ', cancelled' : '') + '</span><button type="button" class="btn alt sm" data-mjopen="' + esc(mj.id) + '">Open</button>' : '') +
      (!mj || gone ? '<button type="button" class="btn sm" data-mjf="' + esc(f.id) + '" data-mjd="' + esc(d) + '" data-mjs="' + esc(p.start) + '">' + (gone ? 'Make it again' : 'Make this a job') + '</button>' : '') + '</div>';
  }
  function wireItems(back) {
    document.querySelectorAll('[data-mjf]').forEach(function (b) { b.onclick = function (ev) { ev.stopPropagation(); WS.makeJobForm(b.dataset.mjf, b.dataset.mjd, b.dataset.mjs, back); }; });
    document.querySelectorAll('[data-mjopen]').forEach(function (b) { b.onclick = function (ev) { ev.stopPropagation(); O.jobCard(b.dataset.mjopen); }; });
  }
  function types() { var s = WS.state.settings.standardTimes || {}; return WS.bookTypes ? WS.bookTypes(Object.keys(s)) : Object.keys(s); }   // an MOT is one job (8 Dec)

  /* the form: end (when it has none), vehicle (reg lookup, or customer then vehicle), job type, write up */
  WS.makeJobForm = function (fid, date, start, back) {
    if (!can()) { WS.toast('Making a job from a technician\'s time needs Manage users or Book in jobs. Ask the owner.', 'bad'); return; }
    var f = WS.fitter(fid), p = WS.entryOf(fid, date, start);
    if (!f || !p) { WS.toast('That time has changed. Open it again.', 'bad'); return; }
    var mj = WS.madeJobOf(fid, p);
    if (mj && mj.status !== 'cancelled') { WS.toast('Already made into ' + mj.no + '.', ''); O.jobCard(mj.id); return; }
    var guess = WS.regInNote(p.note), T = types();
    var defType = T.indexOf('Repair') >= 0 ? 'Repair' : T[0] || '';
    var opSel = guess ? guess.operatorId : '';
    O.modal('Make this a job',
      '<div class="hint" style="margin-bottom:12px"><b>' + esc(f.name) + '</b>, ' + esc(WS.dateShort(date)) + ': ' + esc(kindName(p.k)) + ' ' + esc(hm(p.start)) + ' to ' + (p.end ? esc(hm(p.end)) : 'no end') + (p.note ? ', "' + esc(p.note) + '"' : '') + '.<br>' +
        'The job gets a clock on for ' + esc(f.name.split(' ')[0]) + ' over that time, goes to Pass QC, and the time leaves ' + esc(kindName(p.k)) + '. Pay does not change.</div>' +
      (p.end ? '' : '<div class="flagbox" style="margin-bottom:12px"><b>This was never ended.</b> When did the work finish?' +
        '<div class="mj-two" style="margin-top:8px"><label class="f"><span class="lb">Finished, date</span><input class="in" type="date" id="mjEndD" value="' + esc(date) + '"></label>' +
        '<label class="f"><span class="lb">Time</span><input class="in" type="time" id="mjEndT"></label></div></div>') +
      '<label class="f"><span class="lb">Reg</span><div class="inline" style="gap:8px"><input class="in" id="mjReg" maxlength="12" autocapitalize="characters" value="' + esc(guess ? guess.reg : '') + '" placeholder="Like MK75 JZP" style="flex:1 1 auto">' +
        '<button type="button" class="btn alt" id="mjLook">Look up</button></div></label><div id="mjLookRes"></div>' +
      '<div class="mj-two"><label class="f"><span class="lb">Customer</span><select class="in" id="mjOp"><option value="">Pick the customer</option>' + O.opts(WS.pickOps(opSel).slice().sort(function (a, b) { return String(a.name).localeCompare(String(b.name)); }), opSel, 'id', 'name') + '</select></label>' +
        '<label class="f"><span class="lb">Vehicle</span><select class="in" id="mjVeh"></select></label></div>' +
      '<div id="mjNear"></div>' +
      '<label class="f"><span class="lb">Job type</span><select class="in" id="mjType">' + T.map(function (t) { return '<option' + (t === defType ? ' selected' : '') + '>' + esc(t) + '</option>'; }).join('') + '</select></label>' +
      '<label class="f"><span class="lb">Write up (from ' + esc(f.name.split(' ')[0]) + '\'s note; goes on the invoice)</span><textarea class="in" id="mjNote" rows="3" maxlength="4000">' + esc(p.note || '') + '</textarea></label>',
      'Make the job', function () { return save(); }, 'mj-modal',
      back ? '<button class="btn alt" id="mjBack" style="margin-right:auto">Back</button>' : '');
    var looked = null;   // the DVLA answer for a reg not on any fleet, so a new vehicle gets its make and model
    function fillVeh(keep) {
      var op = $('mjOp').value, list = WS.liveVehicles().filter(function (v) { return v.operatorId === op; }).sort(function (a, b) { return String(a.reg).localeCompare(String(b.reg)); });
      var reg = regKey($('mjReg').value), hit = list.filter(function (v) { return regKey(v.reg) === reg; })[0];
      $('mjVeh').innerHTML = (op ? '<option value="">' + (list.length ? 'Pick the vehicle' : 'No vehicles on their fleet') + '</option>' : '<option value="">Pick the customer first</option>') +
        list.map(function (v) { return '<option value="' + esc(v.id) + '"' + ((keep && keep === v.id) || (hit && hit.id === v.id) ? ' selected' : '') + '>' + esc(v.reg + (v.make ? ' · ' + v.make : '')) + '</option>'; }).join('') +
        (op && reg && !hit && !WS.vehicleByReg(reg) ? '<option value="__new" selected>+ Add ' + esc(String($('mjReg').value).toUpperCase().trim()) + ' to their fleet</option>' : '');
    }
    function byReg() {
      var v = WS.vehicleByReg($('mjReg').value);
      if (v) { $('mjOp').value = v.operatorId; fillVeh(v.id); $('mjLookRes').innerHTML = '<div class="hint">' + esc(v.reg) + (v.make ? ', ' + esc(v.make + ' ' + (v.model || '')) : '') + ', on ' + esc(WS.shortName((WS.operator(v.operatorId) || {}).name)) + '\'s fleet.</div>'; }
      else { fillVeh(); $('mjLookRes').innerHTML = regKey($('mjReg').value) ? '<div class="hint">Not on any fleet yet: pick the customer and it is added to their fleet.</div>' : ''; }
    }
    $('mjReg').oninput = function () { looked = null; byReg(); };
    $('mjOp').onchange = function () { fillVeh(); };
    $('mjVeh').onchange = function () { var v = WS.vehicle(this.value); if (v) { $('mjReg').value = v.reg; looked = null; $('mjLookRes').innerHTML = ''; } };
    $('mjLook').onclick = function () {
      var reg = String($('mjReg').value).trim(); if (!reg) { WS.toast('Type the reg first.', 'bad'); return; }
      var b = this; b.disabled = true; $('mjLookRes').innerHTML = '<div class="reglook rl-wait"><span class="rl-spin"></span>Checking ' + esc(reg.toUpperCase()) + '...</div>';
      (WS.vehicleChecks ? WS.vehicleChecks(reg) : Promise.resolve()).then(function () {
        b.disabled = false; if (!$('mjLookRes')) return;
        var r = WS.regLookup ? WS.regLookup(reg) : null;
        looked = r && !r.inFleet ? r : null;
        byReg();
        if (r && WS.regLookupHtml) $('mjLookRes').insertAdjacentHTML('afterbegin', WS.regLookupHtml(r));
      }, function () { b.disabled = false; byReg(); });
    };
    if ($('mjBack')) $('mjBack').onclick = function () { back(); };
    if (guess) fillVeh(guess.id); else fillVeh();
    if (guess) $('mjLookRes').innerHTML = '<div class="hint">Found ' + esc(guess.reg) + ' in the note: on ' + esc(WS.shortName((WS.operator(guess.operatorId) || {}).name)) + '\'s fleet.</div>';

    function save() {
      var end = '';
      if (!p.end) {
        var d = $('mjEndD').value, t = $('mjEndT').value;
        if (!d || !/^\d\d:\d\d$/.test(t)) { WS.toast('Put in the time the work finished.', 'bad'); $('mjEndT').focus(); return false; }
        end = d + 'T' + t + ':00';
      }
      var vid = $('mjVeh').value, reg = String($('mjReg').value).trim().toUpperCase(), nv = null;
      if (vid === '__new') {
        var op = $('mjOp').value; if (!op) { WS.toast('Pick the customer.', 'bad'); return false; }
        // a reg one character off one already on a fleet: asked once, "Did you mean" (regnear.js)
        if (WS.regNearAsk && WS.regNearAsk({ reg: reg, opId: op, dv: looked && regKey(looked.reg) === regKey(reg) && looked.dvla && looked.dvla.ok ? looked.dvla.vehicle : null, box: $('mjNear'), go: function (c) {
          if (c.v) { $('mjReg').value = c.v.reg; looked = null; $('mjOp').value = c.v.operatorId; fillVeh(c.v.id); }
          var b = document.querySelector('.modal [data-ok]'); if (b) b.click();
        } })) return false;
        nv = { id: WS.uid('v'), reg: WS.normReg ? WS.normReg(reg) : reg, vin: '', make: '', model: '', year: '', type: '', operatorId: op, odometer: 0, pmiWeeks: 6, lastPmi: '', nextPmi: '', annualTest: '',
          brakeTest: '', tacho: '', loler: '', vor: false, notes: 'Added when ' + f.name + '\'s ' + kindName(p.k) + ' time was made into a job: fill in the make, model and dates on Vehicles.', docs: [] };
        var r = looked && regKey(looked.reg) === regKey(reg) ? looked : null;
        if (r && r.dvla && r.dvla.ok && WS.dvlaFields) Object.assign(nv, WS.dvlaFields(r.dvla.vehicle));
        if (r && r.dvsa && r.dvsa.ok && WS.dvsaFields) { var df = WS.dvsaFields(r.dvsa); Object.assign(nv, df, { model: nv.model || df.model || '' }); }
        vid = nv.id;
      }
      if (!vid) { WS.toast('Pick the vehicle, or type its reg.', 'bad'); return false; }
      var res = WS.jobFromEntry({ fitterId: fid, date: date, start: start, end: end, vehicleId: vid, newVehicle: nv, type: $('mjType').value, note: $('mjNote').value, who: me() });
      if (res.err) { WS.toast(res.err, 'bad'); if (res.already && res.job) O.jobCard(res.job.id); return false; }
      WS.toast(res.job.no + ' made for ' + ((WS.vehicle(res.job.vehicleId) || {}).reg || '') + ', ready for Pass QC.', 'ok');
      setTimeout(function () { O.jobCard(res.job.id); }, 0);
      return false;
    }
  };

  /* the job card: a job made twice from the same time says so (made by two people at once, see fixJobNumbers) */
  var jc0 = O.jobCard;
  if (jc0) O.jobCard = function (id) {
    var r = jc0.apply(this, arguments);
    try {
      var j = WS.job(id), t = j && j.twinOf && j.status !== 'cancelled' && WS.job(j.twinOf), mb = document.querySelector('.modal .mb');
      if (t && t.status !== 'cancelled' && mb && !mb.querySelector('.mj-twin')) mb.insertAdjacentHTML('afterbegin', '<div class="flagbox mj-twin" style="margin-bottom:12px"><b>Made from the same time as ' + esc(t.no) + '.</b> Two people made a job from one stretch of ' +
        esc((WS.fitter(j.fromEntry.fitterId) || {}).name || '') + '\'s time at once. Check it is not the same work twice, and cancel this one if it is.</div>');
    } catch (x) { console.warn('makejob', x); }
    return r;
  };

  /* Mend a day: the day's Other and Clinic time, each with Make this a job (or the job it was made into) */
  var md0 = WS.mendDay;
  if (md0) WS.mendDay = function (fid, date) {
    var r = md0.apply(this, arguments);
    try {
      var F = (WS.state.settings.fitters || []), f = WS.fitter(fid) || F[0], d = date || WS.day(0);
      var e = f && WS.dayEntry(f, d), list = e ? (e.st || []).filter(function (p) { return MAKE[p.k]; }) : [];
      var mb = document.querySelector('.modal .mb'), h = mb && [].filter.call(mb.querySelectorAll('h3'), function (x) { return /^Job clock ons that day/.test(x.textContent.trim()); })[0];
      if (list.length && h && can()) {
        h.insertAdjacentHTML('beforebegin', '<h3 style="margin:14px 0 4px">Other and Clinic time</h3><div class="hint">Work done under Other or at a clinic can be billed: make it a job card.</div>' +
          '<div class="mj-list" id="mjDay">' + list.map(function (p) { return itemHtml(f, d, p); }).join('') + '</div>');
        wireItems(function () { WS.mendDay(f.id, d); });
      }
    } catch (x) { console.warn('makejob', x); }
    return r;
  };
  /* mending the day keeps the mark (mendtimes copies each entry it saves) */

  /* Live view: today's Other and Clinic time under each technician */
  var W = O.WIRE, boot0 = O.boot;
  O.boot = function () {
    var lw0 = W.live;
    W.live = function () {
      var r = lw0 ? lw0.apply(this, arguments) : null;
      try { dressLive(); } catch (x) { console.warn('makejob', x); }
      return r;
    };
    return boot0.apply(this, arguments);
  };
  function dressLive() {
    if (!can()) return;
    var T = WS.day(0), st = WS.state;
    var F = WS.fitterSort ? WS.fitterSort(st.settings.fitters) : st.settings.fitters;
    var cols = document.querySelectorAll('.live .lcol');
    F.forEach(function (f, i) {
      var col = cols[i]; if (!col) return;
      var nm = col.querySelector('.nm'); if (!nm || nm.textContent !== f.name) return;   // the columns are drawn in the same order
      var e = WS.dayEntry(f, T), list = e ? (e.st || []).filter(function (p) { return MAKE[p.k]; }) : [];
      if (!list.length || col.querySelector('.mj-live')) return;
      var hd = col.querySelector('.lhead');
      if (hd) hd.insertAdjacentHTML('afterend', '<div class="mj-live" data-mjlive="' + esc(f.id) + '">' + list.map(function (p) { return itemHtml(f, T, p); }).join('') + '</div>');
    });
    wireItems(null);
  }
})();
