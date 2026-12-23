/* Settings the workshop changes itself (shared core for every workshop build).
   Job types, inspection and service sheets, inspections and reminders (with the wording), invoices,
   the out of hours rate, pay rules, opening hours and closed days, and what a new person starts with.
   Only the owner and people with "Manage users" can change these (the database refuses anyone else).
   Anything already in use is handled safely: renaming a job type moves its open jobs with it, removing
   one with open jobs asks which type they become, a sheet a job type uses cannot be removed, and a
   signed sheet always keeps the wording it was signed against. */
(function () {
  var $ = WS.$, esc = WS.esc, O = WS.O, pill = O.pill;
  function st() { return (WS.state && WS.state.settings) || {}; }
  function me() { return (WS.me && WS.me()) || {}; }
  function canEdit() { var u = me(); return !!(u.owner || (u.perms && u.perms.users)); }
  function who() { return me().first || 'Office'; }
  function saved(msg) { WS.save(); O.render(); if (msg) WS.toast(msg, 'ok'); }
  function ro() { return canEdit() ? '' : ' disabled'; }
  var LOCKED = ['PMI', 'Defect', 'Roadside callout', 'Collection / delivery', 'Workshop duties'];   // the system relies on these names
  var DAYS = [['mon', 'Monday'], ['tue', 'Tuesday'], ['wed', 'Wednesday'], ['thu', 'Thursday'], ['fri', 'Friday'], ['sat', 'Saturday'], ['sun', 'Sunday']];
  var CLASSES = ['HGV', 'Trailer', 'LCV', 'PSV', 'Other'];
  var WORDING = [
    ['pmi', 'Safety inspection reminder', 'Hi {first},\n\n{reg} is due its safety inspection on {date}. It is booked in with us for that day. If you need to move it, just reply.\n\nThanks,\n{workshop}'],
    ['mot', 'MOT reminder', 'Hi {first},\n\n{reg} is due its MOT on {date}. Reply to this and we will book it in.\n\nThanks,\n{workshop}'],
    ['chase', 'Payment reminder', 'Invoice {invoice} for {amount} {when}. Could you let us know when it will be paid?'],
    ['booking', 'Booking confirmation', 'Hi {first},\n\n{reg} is booked in with us on {date} for {job}. Drop it off from {open}.\n\nThanks,\n{workshop}']
  ];

  /* ---------------------------------------------------------------- what the rest of the system reads */
  WS.tasksFor = function (type) {
    var t = (st().jobTasks || {})[type];
    return (t || WS.JOB_TASKS[type] || []).slice();
  };
  WS.pmiWeeksOf = function (v) {
    if (v && v.pmiWeeks) return v.pmiWeeks;
    var d = st().pmiDefaults || {}, c = v ? (WS.isTrailer && WS.isTrailer(v) ? 'Trailer' : (v.class || 'HGV')) : 'HGV';
    return d[c] || d.Other || 6;
  };
  WS.reminderDays = function () { return +st().reminderDays || 7; };
  /* wording with the blanks filled in; the workshop's own wording if it has set one */
  WS.wording = function (key, vars, fallback) {
    var w = (st().wording || {})[key];
    if (!w) w = fallback || (WORDING.filter(function (x) { return x[0] === key; })[0] || [])[2] || '';
    var v = Object.assign({ workshop: WS.shortName ? WS.shortName(st().name) : st().name }, vars || {});
    return String(w).replace(/\{(\w+)\}/g, function (m, k) { return v[k] != null ? v[k] : m; });
  };
  WS.isClosed = function (day) {
    var s = st(), d = WS.parse(day), k = DAYS[(d.getDay() + 6) % 7][0];
    if ((s.closedDates || []).some(function (c) { return c.date === day; })) return (s.closedDates.filter(function (c) { return c.date === day; })[0].why || 'Closed');
    var h = (s.openHours || {})[k];
    return h && h.closed ? 'Closed on ' + DAYS[(d.getDay() + 6) % 7][1] + 's' : '';
  };
  var rolePerms0 = WS.rolePerms;
  WS.rolePerms = function (role) {
    var d = (st() && st().roleDefaults || {})[role];
    if (!d) return rolePerms0(role);
    var o = {}; WS.PERMS.forEach(function (p) { o[p[0]] = !!d[p[0]]; }); return o;
  };
  /* the sheets and which job type uses which live in forms.js (the fitter app needs them too) */

  /* ---------------------------------------------------------------- job types */
  function types() { return Object.keys(st().standardTimes || {}); }
  function openJobs(t) { return WS.state.jobs.filter(function (j) { return j.type === t && j.status !== 'done'; }); }
  function rebuildTimes(fn) {   // keep the order: rebuild the object
    var old = st().standardTimes, out = {};
    fn(Object.keys(old)).forEach(function (k) { out[k.name || k] = k.name ? k.h : old[k]; });
    st().standardTimes = out;
  }
  function formOpts(sel) {
    return '<option value=""' + (!sel ? ' selected' : '') + '>Automatic</option><option value="none"' + (sel === 'none' ? ' selected' : '') + '>No sheet</option>' +
      (WS.FORMS || []).map(function (f) { return '<option value="' + esc(f.id) + '"' + (sel === f.id ? ' selected' : '') + '>' + esc(f.name) + '</option>'; }).join('');
  }
  function jobTypesCard() {
    var T = types(), jf = st().jobForms || {};
    return '<div class="card" id="jtCard"><div class="ch"><h2>Job types</h2>' + (canEdit() ? '<div class="sp"><button class="btn sm" id="jtAdd">Add a job type</button></div>' : '') + '</div>' +
      '<div class="hint" style="margin-bottom:12px">What can be booked, in this order on Book in. The standard time is what the planner books out. ' +
      'The checklist is the tasks on each new job card. Automatic picks the HGV or trailer sheet by itself. Types with a lock are used by the system: you can change their time, checklist and sheet.</div>' +
      '<div class="tablewrap"><table class="tbl" id="jtTbl"><thead><tr><th>Job type</th><th class="num">Standard time (hours)</th><th>Sheet</th><th>Checklist</th><th class="num">Open jobs</th>' + (canEdit() ? '<th></th>' : '') + '</tr></thead><tbody>' +
      T.map(function (t, i) {
        var lock = LOCKED.indexOf(t) >= 0, n = openJobs(t).length;
        return '<tr><td>' + (lock || !canEdit() ? '<b>' + esc(t) + '</b>' + (lock ? ' <span class="muted sm" title="Used by the system">locked</span>' : '') : '<input class="in" data-jtname="' + i + '" value="' + esc(t) + '" style="max-width:220px">') + '</td>' +
          '<td class="num"><input class="in" data-jth="' + i + '" type="number" step="0.25" min="0.25" value="' + st().standardTimes[t] + '" style="width:90px"' + ro() + '></td>' +
          '<td><select class="in" data-jtf="' + i + '" style="max-width:230px"' + ro() + '>' + formOpts(jf[t]) + '</select></td>' +
          '<td><button type="button" class="btn alt sm" data-jtc="' + i + '">' + WS.tasksFor(t).length + ' tasks</button></td>' +
          '<td class="num">' + (n || '-') + '</td>' +
          (canEdit() ? '<td class="num" style="white-space:nowrap"><button type="button" class="btn alt sm" data-jtup="' + i + '"' + (i ? '' : ' disabled') + '>&uarr;</button> ' +
            '<button type="button" class="btn alt sm" data-jtdn="' + i + '"' + (i < T.length - 1 ? '' : ' disabled') + '>&darr;</button> ' +
            (lock ? '' : '<button type="button" class="btn alt sm" data-jtrm="' + i + '">Remove</button>') + '</td>' : '') + '</tr>';
      }).join('') + '</tbody></table></div></div>';
  }
  function wireJobTypes() {
    if (!$('jtCard')) return;
    document.querySelectorAll('[data-jtc]').forEach(function (b) {
      b.onclick = function () {
        var t = types()[+b.dataset.jtc];
        O.modal('Checklist: ' + t, '<div class="hint" style="margin-bottom:8px">One task per line. New job cards of this type get these. Jobs already booked keep theirs.</div>' +
          '<textarea class="in" id="jtTasks" rows="9"' + ro() + '>' + esc(WS.tasksFor(t).join('\n')) + '</textarea>',
          canEdit() ? 'Save' : null, function () {
            st().jobTasks = st().jobTasks || {};
            st().jobTasks[t] = $('jtTasks').value.split('\n').map(function (x) { return x.trim(); }).filter(Boolean);
            O.closeModal(); saved('Checklist for ' + t + ' saved.');
          });
      };
    });
    if (!canEdit()) return;
    if ($('jtAdd')) $('jtAdd').onclick = function () {
      var n = 'New job type', k = 2; while (types().indexOf(n) >= 0) n = 'New job type ' + k++;
      st().standardTimes[n] = 1; saved(n + ' added. Click its name to rename it.');
      var inp = document.querySelector('[data-jtname="' + (types().length - 1) + '"]'); if (inp) { inp.focus(); inp.select(); }
    };
    document.querySelectorAll('[data-jth]').forEach(function (i) {
      i.onchange = function () { var t = types()[+i.dataset.jth], h = parseFloat(i.value); if (!(h > 0)) { O.render(); return; } st().standardTimes[t] = h; saved(t + ': ' + WS.hrs(h) + '.'); };
    });
    document.querySelectorAll('[data-jtf]').forEach(function (s) {
      s.onchange = function () { var t = types()[+s.dataset.jtf]; st().jobForms = st().jobForms || {}; if (s.value) st().jobForms[t] = s.value; else delete st().jobForms[t]; saved(t + ' sheet saved.'); };
    });
    document.querySelectorAll('[data-jtname]').forEach(function (inp) {
      inp.onkeydown = function (e) { if (e.key === 'Enter') { e.preventDefault(); inp.blur(); } };
      inp.onchange = function () {
        var i = +inp.dataset.jtname, from = types()[i], to = inp.value.trim().replace(/\s+/g, ' ');
        if (!to || to === from) { O.render(); return; }
        if (types().some(function (x, k) { return k !== i && x.toLowerCase() === to.toLowerCase(); })) { WS.toast('There is already a job type called ' + to + '.', 'bad'); O.render(); return; }
        rebuildTimes(function (ks) { return ks.map(function (k) { return k === from ? { name: to, h: st().standardTimes[from] } : k; }); });
        ['jobTasks', 'jobForms'].forEach(function (key) { var o = st()[key]; if (o && o[from] !== undefined) { o[to] = o[from]; delete o[from]; } });
        if (!(st().jobTasks || {})[to] && WS.JOB_TASKS[from]) { st().jobTasks = st().jobTasks || {}; st().jobTasks[to] = WS.JOB_TASKS[from].slice(); }
        // sheets that pick themselves by job type follow the new name
        if ((WS.FORMS || []).some(function (f) { return (f.types || []).indexOf(from) >= 0; })) {
          ensureOwnForms().forEach(function (f) { f.types = (f.types || []).map(function (x) { return x === from ? to : x; }); });
          WS.FORMS = st().forms;
        }
        var moved = openJobs(from);
        moved.forEach(function (j) { j.type = to; WS.audit(j, who(), 'Job type renamed from ' + from + ' to ' + to); });
        saved(from + ' is now ' + to + (moved.length ? ', with its ' + moved.length + ' open job' + (moved.length > 1 ? 's' : '') : '') + '.');
      };
    });
    function swap(i, k) { rebuildTimes(function (ks) { var t = ks[i]; ks[i] = ks[k]; ks[k] = t; return ks; }); saved(); }
    document.querySelectorAll('[data-jtup]').forEach(function (b) { b.onclick = function () { var i = +b.dataset.jtup; if (i) swap(i, i - 1); }; });
    document.querySelectorAll('[data-jtdn]').forEach(function (b) { b.onclick = function () { var i = +b.dataset.jtdn; if (i < types().length - 1) swap(i, i + 1); }; });
    document.querySelectorAll('[data-jtrm]').forEach(function (b) {
      b.onclick = function () {
        var t = types()[+b.dataset.jtrm], jobs = openJobs(t);
        var drop = function () { delete st().standardTimes[t]; ['jobTasks', 'jobForms'].forEach(function (key) { if (st()[key]) delete st()[key][t]; }); };
        if (!jobs.length) { if (!confirm('Remove the job type ' + t + '? Finished jobs keep it on their record.')) return; drop(); saved(t + ' removed.'); return; }
        O.modal('Remove ' + t, '<div class="flagbox" style="margin-bottom:12px">' + jobs.length + ' open job' + (jobs.length > 1 ? 's are ' : ' is ') + esc(t) + '. Pick what ' + (jobs.length > 1 ? 'they' : 'it') + ' becomes first.</div>' +
          '<label class="f"><span class="lb">Change them to</span><select class="in" id="jtTo">' + types().filter(function (x) { return x !== t; }).map(function (x) { return '<option>' + esc(x) + '</option>'; }).join('') + '</select></label>',
          'Change them and remove', function () {
            var to = $('jtTo').value;
            jobs.forEach(function (j) { j.type = to; WS.audit(j, who(), 'Job type changed from ' + t + ' to ' + to + ': ' + t + ' was removed'); });
            drop(); O.closeModal(); saved(t + ' removed. ' + jobs.length + ' job' + (jobs.length > 1 ? 's' : '') + ' now ' + to + '.');
          });
      };
    });
  }

  /* ---------------------------------------------------------------- inspection and service sheets */
  O.sheetPick = O.sheetPick || '';
  function sheetsCard() {
    var F = WS.FORMS || [], f = WS.form(O.sheetPick) || F[0];
    if (!f) return '';
    O.sheetPick = f.id;
    var used = types().filter(function (t) { var m = (st().jobForms || {})[t]; return m === f.id || (!m && (f.types || []).indexOf(t) >= 0); });
    return '<div class="card" id="shCard"><div class="ch"><h2>Inspection and service sheets</h2>' +
      (canEdit() ? '<div class="sp"><button class="btn alt sm" id="shCopy">Copy as a new sheet</button></div>' : '') + '</div>' +
      '<div class="hint" style="margin-bottom:12px">Change the checks on any sheet. One check per line. A sheet a fitter has already signed keeps the wording it was signed against.</div>' +
      '<div class="row"><label class="f"><span class="lb">Sheet</span><select class="in" id="shPick">' + F.map(function (x) { return '<option value="' + esc(x.id) + '"' + (x.id === f.id ? ' selected' : '') + '>' + esc(x.name) + '</option>'; }).join('') + '</select></label>' +
      '<label class="f"><span class="lb">Name</span><input class="in" id="shName" value="' + esc(f.name) + '"' + ro() + '></label></div>' +
      '<div class="inline" style="gap:16px;margin:4px 0 10px;flex-wrap:wrap">' +
      '<label class="inline" style="gap:6px"><input type="checkbox" id="shBrake"' + (f.brake ? ' checked' : '') + ro() + '> Brake test figures</label>' +
      '<label class="inline" style="gap:6px"><input type="checkbox" id="shTorque"' + (f.retorque ? ' checked' : '') + ro() + '> Wheel re torque</label>' +
      '<label class="inline" style="gap:6px"><input type="checkbox" id="shTyres"' + (WS.formParts(f).tyres ? ' checked' : '') + ro() + '> Tyre depths, pressures and brake pads</label>' +
      '<label class="inline" style="gap:6px"><input type="checkbox" id="shTyre"' + (f.tyreInfo === true ? ' checked' : '') + ro() + '> Tyre size and date boxes</label>' +
      '<label class="inline" style="gap:6px"><input type="checkbox" id="shTacho"' + (WS.formParts(f).tacho ? ' checked' : '') + ro() + '> Tacho calibration</label>' +
      '<label class="inline" style="gap:6px">Counts as <select class="in" id="shKind" style="width:auto"' + ro() + '>' +
      [['pmi', 'a safety inspection (moves the next PMI date)'], ['mot', 'an MOT'], ['service', 'a service'], ['check', 'a check']].map(function (k) { return '<option value="' + k[0] + '"' + (f.kind === k[0] ? ' selected' : '') + '>' + k[1] + '</option>'; }).join('') + '</select></label></div>' +
      '<div class="muted sm" style="margin-bottom:10px">Used by: ' + (used.length ? used.map(esc).join(', ') : 'no job type yet (pick it on Job types)') + '</div>' +
      f.sections.map(function (s, i) {
        return '<div class="card tight" style="margin-bottom:10px"><div class="inline" style="gap:8px;margin-bottom:6px"><input class="in" data-shsec="' + i + '" value="' + esc(s.name) + '" style="font-weight:700"' + ro() + '>' +
          (canEdit() ? '<button type="button" class="btn alt sm" data-shrm="' + i + '">Remove section</button>' : '') + '</div>' +
          '<textarea class="in" data-shitems="' + i + '" rows="' + Math.min(12, s.items.length + 1) + '"' + ro() + '>' + esc(s.items.join('\n')) + '</textarea></div>';
      }).join('') +
      (canEdit() ? '<div class="inline" style="gap:8px"><button type="button" class="btn alt sm" id="shAddSec">Add a section</button><button type="button" class="btn" id="shSave">Save the sheet</button>' +
        (used.length ? '' : '<button type="button" class="btn alt sm" id="shDel">Remove this sheet</button>') + '</div>' : '') + '</div>';
  }
  function ensureOwnForms() { if (!st().forms || !st().forms.length) st().forms = JSON.parse(JSON.stringify(WS.FORMS || [])); return st().forms; }
  function readSheet(f) {
    f.name = $('shName').value.trim() || f.name; f.brake = $('shBrake').checked; f.retorque = $('shTorque').checked; f.kind = $('shKind').value;
    if ($('shTyre') && ($('shTyre').checked || f.tyreInfo != null)) f.tyreInfo = $('shTyre').checked;   // off by default; set, never removed
    /* the tyre grid and the tacho box (23 Dec): written only once they differ from what the sheet's kind gives (a service has
       neither, the rest have both), and kept from then on; sheets already started keep what they had */
    var dflt = f.kind !== 'service';
    ['tyres', 'tacho'].forEach(function (k) { var b = $(k === 'tyres' ? 'shTyres' : 'shTacho'); if (b && (f[k] != null || b.checked !== dflt)) f[k] = b.checked; });
    f.sections = f.sections.map(function (s, i) {
      var items = document.querySelector('[data-shitems="' + i + '"]').value.split('\n').map(function (x) { return x.trim(); }).filter(Boolean);
      return Object.assign({}, s, { name: document.querySelector('[data-shsec="' + i + '"]').value.trim() || s.name, items: items, std: false });
    }).filter(function (s) { return s.items.length; });
  }
  function wireSheets() {
    if (!$('shCard')) return;
    $('shPick').onchange = function () { O.sheetPick = this.value; O.render(); setTimeout(function () { $('shCard') && $('shCard').scrollIntoView(); }, 30); };
    if (!canEdit()) return;
    function cur() { return ensureOwnForms().filter(function (x) { return x.id === O.sheetPick; })[0]; }
    /* a Save with nothing changed changes nothing (call-batch-3 sweep: on a copy that never saved a sheet it wrote the whole
       standard list into Settings) */
    $('shSave').onclick = function () {
      if (!O.anyTouched($('shCard'), '#shName,#shBrake,#shTorque,#shTyre,#shTyres,#shTacho,#shKind,[data-shsec],[data-shitems]')) { WS.toast('Nothing changed.', 'ok'); return; }
      var f = cur(); readSheet(f); WS.FORMS = st().forms; saved(f.name + ' saved. New sheets use it from now on.');
    };
    $('shAddSec').onclick = function () { var f = cur(); readSheet(f); f.sections.push({ id: WS.uid('s'), name: 'New section', items: ['New check'] }); WS.FORMS = st().forms; saved(); };
    document.querySelectorAll('[data-shrm]').forEach(function (b) {
      b.onclick = function () { var f = cur(); if (!confirm('Remove this section from ' + f.name + '?')) return; readSheet(f); f.sections.splice(+b.dataset.shrm, 1); WS.FORMS = st().forms; saved('Section removed.'); };
    });
    $('shCopy').onclick = function () {
      var f = cur(), c = JSON.parse(JSON.stringify(f)); c.id = WS.uid('form'); c.name = f.name + ' (copy)'; c.types = [];
      ensureOwnForms().push(c); WS.FORMS = st().forms; O.sheetPick = c.id; saved('Copied. Rename it, change the checks and pick it on a job type.');
    };
    if ($('shDel')) $('shDel').onclick = function () {
      var F = ensureOwnForms(); if (F.length < 2) return;
      if (!confirm('Remove the sheet ' + cur().name + '? Signed sheets keep their wording.')) return;
      F.splice(F.indexOf(cur()), 1); WS.FORMS = F; O.sheetPick = F[0].id; saved('Sheet removed.');
    };
  }

  /* ---------------------------------------------------------------- inspections, reminders and wording */
  function remindersCard() {
    var d = st().pmiDefaults || {}, w = st().wording || {};
    return '<div class="card" id="rmCard"><div class="ch"><h2>Inspections, reminders and wording</h2></div>' +
      '<div class="hint" style="margin-bottom:12px">How often each kind of vehicle has its safety inspection when the vehicle has no interval of its own, how many days before the customer is reminded, and the wording. Blanks in curly brackets fill themselves in: {first} {reg} {date} {job} {invoice} {amount} {when} {open} {workshop}.</div>' +
      '<div class="row">' + CLASSES.map(function (c) { return '<label class="f"><span class="lb">' + c + ' every (weeks)</span><input class="in" data-pmid="' + c + '" type="number" min="1" max="52" value="' + (d[c] || '') + '" placeholder="6"' + ro() + '></label>'; }).join('') + '</div>' +
      '<div class="row"><label class="f"><span class="lb">Remind the customer this many days before</span><input class="in" id="rmDays" type="number" min="1" max="30" value="' + WS.reminderDays() + '"' + ro() + '></label></div>' +
      WORDING.map(function (x) {
        return '<label class="f"><span class="lb">' + esc(x[1]) + '</span><textarea class="in" data-wd="' + x[0] + '" rows="4"' + ro() + '>' + esc(w[x[0]] || x[2]) + '</textarea></label>';
      }).join('') +
      (canEdit() ? '<button class="btn" id="rmSave">Save</button> <span class="muted sm">Emails and texts are drafted and logged; sending switches on with your email set-up.</span>' : '') + '</div>';
  }
  function wireReminders() {
    if (!$('rmCard') || !canEdit()) return;
    $('rmSave').onclick = function () {
      /* only what was changed is written (review 4 Dec: a Save with nothing changed changes nothing) */
      var card = $('rmCard'), any = false;
      if (O.anyTouched(card, '[data-pmid]')) { var d = {}; document.querySelectorAll('[data-pmid]').forEach(function (i) { var n = parseInt(i.value, 10); if (n > 0) d[i.dataset.pmid] = n; }); st().pmiDefaults = d; any = true; }
      if (O.touched('rmDays')) { st().reminderDays = Math.max(1, parseInt($('rmDays').value, 10) || 7); any = true; }
      if (O.anyTouched(card, '[data-wd]')) {
        var w = {}; document.querySelectorAll('[data-wd]').forEach(function (t) {
          var def = WORDING.filter(function (x) { return x[0] === t.dataset.wd; })[0][2];
          if (t.value.trim() && t.value.trim() !== def.trim()) w[t.dataset.wd] = t.value;
        });
        st().wording = w; any = true;
      }
      if (!any) { WS.toast('Nothing changed.', 'ok'); return; }
      saved('Saved.');
    };
  }

  /* ---------------------------------------------------------------- vehicles: their own number first (3 Dec, 55771) */
  function vehiclesCard() {
    var m = WS.ownFirstMode ? WS.ownFirstMode() : 'cnumber';
    var opt = function (v, t, h) { return '<label class="inline" style="gap:8px;align-items:flex-start;margin-bottom:8px;cursor:pointer"><input type="radio" name="vnOwn" value="' + v + '"' + (m === v ? ' checked' : '') + ro() + ' style="margin-top:3px"><span><b>' + t + '</b><div class="muted sm">' + h + '</div></span></label>'; };
    return '<div class="card" id="vnCard"><div class="ch"><h2>Vehicles: show their own number first</h2></div>' +
      '<div class="hint" style="margin-bottom:10px">Where a customer has their own number for a vehicle (a fleet or trailer number), which comes first on the planner, board, calendar, job cards, the iPad and quotes. Searching finds a vehicle by either.</div>' +
      opt('cnumber', 'On C number trailers', 'Their number first, then the C number: 68046XC · C576248. A vehicle with a real reg shows the reg first: LN67 AED · 74.') +
      opt('all', 'On every vehicle', 'Their number first on everything that has one: 74 · LN67 AED.') +
      opt('off', 'Off', 'The reg or C number always first.') + '</div>';
  }
  function wireVehicles() {
    if (!$('vnCard') || !canEdit()) return;
    document.querySelectorAll('[name="vnOwn"]').forEach(function (r) {
      r.onchange = function () { st().ownNumberFirst = r.value; saved('Saved. ' + (r.value === 'off' ? 'The reg comes first everywhere.' : 'Their own number comes first ' + (r.value === 'all' ? 'on every vehicle that has one.' : 'on C number trailers.'))); };
    });
  }

  /* ---------------------------------------------------------------- invoices and the out of hours rate */
  function invoicesCard() {
    var s = st(), next = WS.nextNo(WS.state.invoices || [], (s.invoiceStart || 1001) - 1);
    return '<div class="card" id="ivCard"><div class="ch"><h2>Invoices</h2></div>' +
      '<div class="row"><label class="f"><span class="lb">Invoice number starts with</span><input class="in" id="ivPre" value="' + esc(s.invoicePrefix || 'INV-') + '"' + ro() + '></label>' +
      '<label class="f"><span class="lb">Next invoice number</span><input class="in" id="ivNext" type="number" min="' + WS.nextNo(WS.state.invoices || [], 0) + '" value="' + next + '"' + ro() + '></label>' +
      (canEdit() ? O.termsField('ivTerms', s.paymentTerms != null && s.paymentTerms !== '' ? s.paymentTerms : 30, 'Payment terms, unless the customer has their own')
        : '<label class="f"><span class="lb">Payment terms, unless the customer has their own</span><input class="in" id="ivTerms" value="' + esc(WS.termsText(s.paymentTerms != null && s.paymentTerms !== '' ? s.paymentTerms : 30)) + '" disabled></label>') + '</div>' +
      '<label class="f"><span class="lb">Footer on every invoice</span><textarea class="in" id="ivFoot" rows="2"' + ro() + '>' + esc(s.invoiceFooter || '') + '</textarea></label>' +
      '<div class="row"><label class="f"><span class="lb">Sundries on every invoice (£ before VAT, blank for none)</span><input class="in" id="ivSund" type="number" min="0" step="0.01" value="' + (s.sundries > 0 ? s.sundries : '') + '" placeholder="None"' + ro() + '></label></div>' +
      '<div class="sep"></div><h3 style="margin:6px 0 8px">Out of hours labour</h3>' +
      '<div class="row"><label class="f"><span class="lb">Out of hours rate per hour (£)</span><input class="in" id="ivOoh" type="number" step="0.01" value="' + (s.labourRateOut || '') + '"' + ro() + '></label>' +
      '<label class="f"><span class="lb">Normal hours from</span><input class="in" id="ivFrom" type="time" value="' + (s.normalFrom || '07:00') + '"' + ro() + '></label>' +
      '<label class="f"><span class="lb">to</span><input class="in" id="ivTo" type="time" value="' + (s.normalTo || '17:00') + '"' + ro() + '></label></div>' +
      '<label class="inline" style="gap:6px;margin-bottom:10px"><input type="checkbox" id="ivOohOn"' + (s.chargeOutOfHours ? ' checked' : '') + ro() + '> Charge time clocked outside normal hours at the out of hours rate (customers on their own labour rate stay on it)</label>' +
      '<div class="sep"></div><h3 style="margin:6px 0 8px">MOT jobs</h3>' +
      '<label class="inline" style="gap:6px;margin-bottom:10px"><input type="checkbox" id="ivMotFees"' + (s.motTestFees ? ' checked' : '') + ro() + '> On an MOT job, also put the MOT test fee (by axle) and the lane fee on the invoice. Off: the MOT inspection fee only</label>' +
      (canEdit() ? '<div><button class="btn" id="ivSave">Save</button></div>' : '') + '</div>';
  }
  function wireInvoices() {
    if (!$('ivCard') || !canEdit()) return;
    $('ivSave').onclick = function () {
      /* only the boxes changed are written (review 4 Dec: a Save with nothing changed changes nothing; the shown defaults stay defaults) */
      var s = st(), T = O.touched, used = WS.nextNo(WS.state.invoices || [], 0), want = parseInt($('ivNext').value, 10) || 1;
      if (T('ivNext') && want < used) { WS.toast('Invoice numbers cannot go backwards: the next one has to be ' + used + ' or more.', 'bad'); return; }
      var tm = O.termsRead('ivTerms'), tmT = T('ivTermsSel') || T('ivTerms');   // 0 is due on receipt (4 Dec call: it used to turn back into 30)
      if (tmT && isNaN(tm)) { WS.toast('Payment terms: put in the number of days (1 to 365), or pick Due on receipt.', 'bad'); return; }
      var sd = String($('ivSund').value).trim();
      if (T('ivSund') && sd !== '' && !(parseFloat(sd) >= 0)) { WS.toast('Sundries is an amount in pounds, or blank for none.', 'bad'); return; }
      if (!O.anyTouched($('ivCard'))) { WS.toast('Nothing changed.', 'ok'); return; }
      if (T('ivPre')) s.invoicePrefix = $('ivPre').value.trim() || 'INV-';
      if (T('ivNext')) s.invoiceStart = want;
      if (tmT) s.paymentTerms = tm;
      if (T('ivFoot')) s.invoiceFooter = $('ivFoot').value.trim();
      if (T('ivSund')) s.sundries = sd === '' || !(parseFloat(sd) > 0) ? '' : Math.round(parseFloat(sd) * 100) / 100;
      if (T('ivOoh')) s.labourRateOut = parseFloat($('ivOoh').value) || null;
      if (T('ivFrom')) s.normalFrom = $('ivFrom').value || '07:00';
      if (T('ivTo')) s.normalTo = $('ivTo').value || '17:00';
      if (T('ivOohOn') || T('ivOoh')) s.chargeOutOfHours = $('ivOohOn').checked && !!s.labourRateOut;
      if (T('ivMotFees')) s.motTestFees = $('ivMotFees').checked;
      saved('Invoice settings saved.');
    };
  }
  /* ---------------------------------------------------------------- credit limits: warn, or stop (4 Dec call) */
  function creditCard() {
    if (!WS.creditMode) return '';
    var m = WS.creditMode();
    var opt = function (v, t, h) { return '<label class="inline" style="gap:8px;align-items:flex-start;margin-bottom:8px;cursor:pointer"><input type="radio" name="crMode" value="' + v + '"' + (m === v ? ' checked' : '') + ro() + ' style="margin-top:3px"><span><b>' + t + '</b><div class="muted sm">' + h + '</div></span></label>'; };
    return '<div class="card" id="crCard"><div class="ch"><h2>Credit limits</h2></div>' +
      '<div class="hint" style="margin-bottom:10px">Each customer\'s limit is set on their rate card or their Customers page. For a customer with a limit, when booking in, Pass QC or an invoice would take them to it, or they have an invoice past its due date, the office sees the figures. What happens next:</div>' +
      opt('warn', 'Warn, then carry on', 'The figures show and the office can carry on. It is written on the job.') +
      opt('block', 'Stop until someone says go ahead', 'The owner, and anyone ticked Let work through over a credit limit on Team, can let it through. Anyone with Manage users can too, with a reason typed in. Office logins without See money see On stop, with no figures. It is all written on the job with their name.') +
      (canEdit() ? '<div><button class="btn" id="crSave">Save</button></div>' : '') + '</div>';
  }
  function wireCredit() {
    if (!$('crCard') || !canEdit() || !$('crSave')) return;
    $('crSave').onclick = function () {
      var r = document.querySelector('[name="crMode"]:checked'), v = r ? r.value : 'warn';
      if (v === WS.creditMode()) { WS.toast('Nothing changed.', 'ok'); return; }   // a Save with nothing changed writes nothing
      st().creditMode = v;
      saved(v === 'block' ? 'Saved. Over the limit or past due now stops until someone says go ahead.' : 'Saved. Over the limit or past due now warns, then carries on.');
    };
  }
  /* hours on a job split into normal and out of hours, from the clock ons */
  WS.splitHours = function (job) {
    var s = st(), from = String(s.normalFrom || '07:00').split(':'), to = String(s.normalTo || '17:00').split(':');
    var a = +from[0] * 60 + (+from[1] || 0), b = +to[0] * 60 + (+to[1] || 0), norm = 0, out = 0;
    (job.clockOns || []).forEach(function (c) {
      var t = new Date(c.start).getTime(), e = c.end ? new Date(c.end).getTime() : Date.now();
      while (t < e) {
        var step = Math.min(e, t + 60000), d = new Date(t), m = d.getHours() * 60 + d.getMinutes(), dow = d.getDay();
        var closed = WS.isClosed(WS.iso(d));
        if (!closed && m >= a && m < b) norm += step - t; else out += step - t;
        t = step;
      }
    });
    return { normal: norm / 3600000, out: out / 3600000 };
  };
  var quote0 = WS.quoteJob;
  /* the out of hours rate on a job's figures. Passed at QC too (audit C17: billing.js wraps quoteJob after this file, so QC
     invoices never had it): there it is its own labour line, the hours clocked out of hours (no more than the hours charged)
     at the difference, so the invoice lines and Xero add up to the total */
  WS.oohApply = function (job, q) {
    var s = st(), o = WS.operator(job.operatorId) || {};
    if (!q || q.labourCovered || q.oohDone || !s.chargeOutOfHours || !s.labourRateOut || o.labourRate != null && o.labourRate !== s.labourRate) return q;
    var h = WS.splitHours(job); if (!h.out) return q;
    if (q.billed) {
      var oh = Math.round(Math.min(h.out, q.hours || 0) * 100) / 100, up = Math.round((s.labourRateOut - q.rate) * 100) / 100;
      if (!(oh > 0) || !(up > 0)) return q;
      var ex = WS.lineAmt(oh, up), g2 = Math.round((q.labour + ex + q.partsNet + (q.fixedNet || 0)) * 100) / 100;   // to the penny, as Xero works the line (10 Dec)
      var d2 = WS.lineAmt(g2, (+q.discountPct || 0) / 100), n2 = Math.round((g2 - d2) * 100) / 100, v2 = Math.round(n2 * s.vat) / 100;
      return Object.assign({}, q, { oohDone: true, labour: Math.round((q.labour + ex) * 100) / 100, outHours: oh, outRate: s.labourRateOut,
        labourLines: (q.labourLines || []).concat([{ desc: 'Out of hours, ' + WS.money(s.labourRateOut) + ' an hour instead of ' + WS.money(q.rate) + ' (the difference)', hours: oh, rate: up, amount: ex, ooh: true }]),
        discount: d2, net: n2, vat: v2, total: Math.round((n2 + v2) * 100) / 100, margin: n2 > 0 ? Math.round((n2 - q.cost) / n2 * 1000) / 10 : 0 });
    }
    /* 10 Dec: the out of hours on its own line in Xero and on the invoice, the hours (to 2 places) at the difference, to the penny */
    var outH = Math.round(h.out * 100) / 100, extra = WS.lineAmt(outH, Math.round((s.labourRateOut - q.rate) * 100) / 100);
    var gross = Math.round((q.labour + extra + q.partsNet + (q.fixedNet || 0)) * 100) / 100;
    var discount = WS.lineAmt(gross, (+q.discountPct || 0) / 100), net = Math.round((gross - discount) * 100) / 100, vat = Math.round(net * s.vat) / 100;
    return Object.assign({}, q, { labour: Math.round((q.labour + extra) * 100) / 100, outHours: outH, outRate: s.labourRateOut,
      oohDone: true, discount: discount, net: net, vat: vat, total: Math.round((net + vat) * 100) / 100, margin: net > 0 ? Math.round((net - q.cost) / net * 1000) / 10 : 0 });
  };
  WS.quoteJob = function (job) { var q = WS.oohApply(job, quote0(job)); return WS.quoteVat ? WS.quoteVat(job, q) : q; };   // VAT line by line, as Xero (10 Dec)

  /* ---------------------------------------------------------------- pay rules */
  /* what the bank holiday rate is set to now, in words, under its box (5 Dec: George's says 1.5, the call said time and a
     quarter; the workshop changes it, we never do). Unset: the weekend rate, as the pay rules use it. */
  function rateWords(x) { return x === 1.25 ? 'time and a quarter' : x === 1.5 ? 'time and a half' : x === 2 ? 'double time' : x === 1 ? 'the normal rate' : x + ' times the normal rate'; }
  function bankNow(s) {
    var set = +s.bankHolidayRate > 0, x = set ? +s.bankHolidayRate : +((s.payRules || {}).weekendRate) || 1.25;
    return '<span class="hint" id="pyBhNow" style="display:block;margin-top:4px">Set now: ' + esc(String(x)) + ', ' + esc(rateWords(x)) + (set ? '' : ' (not set, so the weekend rate)') + '. Time and a quarter is 1.25.</span>';
  }
  function payCard() {
    var s = st();
    return '<div class="card" id="pyCard"><div class="ch"><h2>Pay rules</h2></div>' +
      '<div class="hint" style="margin-bottom:12px">Used by Fitter pay and Profit per fitter. Each fitter\'s own rate and overtime rate are on Money, Fitter and staff pay.</div>' +
      '<div class="row"><label class="f"><span class="lb">Overtime after (hours a day)</span><input class="in" id="pyAfter" type="number" step="0.5" value="' + (s.overtimeAfter || 8) + '"' + ro() + '></label>' +
      '<label class="f"><span class="lb">Overtime times normal rate (when a fitter has no overtime rate)</span><input class="in" id="pyX" type="number" step="0.05" value="' + (s.overtimeRate || 1.25) + '"' + ro() + '></label>' +
      '<label class="f"><span class="lb">Bank holiday worked (not booked off), times normal rate</span><input class="in" id="pyBh" type="number" step="0.05" value="' + (s.bankHolidayRate || 1.5) + '"' + ro() + '>' + bankNow(s) + '</label>' +
      '<label class="f"><span class="lb">Holiday days a year (including bank holidays)</span><input class="in" id="pyHol" type="number" step="0.5" value="' + (s.holidayDays || 28) + '"' + ro() + '></label></div>' +
      rulesPart(s) +
      (canEdit() ? '<button class="btn" id="pySave">Save</button>' : '') + '</div>';
  }
  /* the daily overtime rules (Danielle, 3 Dec, 55768): per day, overtime past each technician's normal day, every weekend hour at the
     weekend rate, the unpaid lunch off first. Only technicians ticked here are worked out this way; the rest are as before. */
  function rulesPart(s) {
    var pr = s.payRules || {}, techs = (s.fitters || []).filter(function (f) { return !f.inactive; });
    return '<div class="sep"></div><h3 style="margin:6px 0 8px">Daily overtime rules</h3>' +
      '<label class="inline" style="gap:8px;margin-bottom:10px;cursor:pointer"><input type="checkbox" id="prOn"' + (pr.on ? ' checked' : '') + ro() + ' style="width:18px;height:18px"> <b>Work out overtime by these rules on Fitter pay</b></label>' +
      '<div class="row"><label class="f"><span class="lb">Weekend hours times normal rate</span><input class="in" id="prWe" type="number" step="0.05" value="' + (pr.weekendRate || 1.25) + '"' + ro() + '></label>' +
      '<label class="f"><span class="lb">Unpaid lunch (minutes)</span><input class="in" id="prLunch" type="number" step="5" min="0" value="' + (pr.lunchMins != null ? pr.lunchMins : 30) + '"' + ro() + '></label>' +
      '<label class="f"><span class="lb">Lunch comes off on a day over (hours)</span><input class="in" id="prLunchAfter" type="number" step="0.5" min="0" value="' + (pr.lunchAfter != null ? pr.lunchAfter : 6) + '"' + ro() + '></label></div>' +
      '<label class="inline" style="gap:8px;margin-bottom:10px;cursor:pointer"><input type="checkbox" id="prSun"' + (pr.sundayAsSat !== false ? ' checked' : '') + ro() + '> Sunday hours paid like Saturday</label>' +
      '<div class="hint" style="margin-bottom:8px"><b>Overtime: No overtime</b> pays every hour at his normal rate, on the rules or not; weekends and bank holidays stay as these rules say. Tick each technician paid this way and put their normal day: past it is overtime at their own overtime rate. Untick anyone paid differently: their overtime is added by hand as before. Paid weekly or monthly: Fitter pay shows the weekly staff on a week and the monthly staff on a month.</div>' +
      '<div class="tablewrap"><table class="tbl" id="prTbl"><thead><tr><th>Technician</th><th>On the rules</th><th class="num">Normal day (hours)</th><th class="num">Holiday a year (days, incl. bank holidays)</th><th>Paid</th><th>Overtime</th></tr></thead><tbody>' + techs.map(function (f) {
        return '<tr><td>' + esc(f.name) + '<div class="muted sm">' + esc(f.role || '') + '</div></td><td><input type="checkbox" data-pron="' + esc(f.id) + '"' + (f.onPayRules ? ' checked' : '') + ro() + ' style="width:18px;height:18px"></td>' +
          '<td class="num"><input class="in" data-prday="' + esc(f.id) + '" type="number" step="0.5" min="1" max="14" value="' + (+f.dayHours || 8) + '" style="max-width:90px"' + ro() + '></td>' +
          '<td class="num"><input class="in" data-prhol="' + esc(f.id) + '" type="number" step="0.5" min="0" max="60" value="' + (f.holidayDays != null && f.holidayDays !== '' ? +f.holidayDays : '') + '" placeholder="' + (s.holidayDays || 28) + '" style="max-width:90px"' + ro() + '></td>' +
          '<td><select class="in" data-prper="' + esc(f.id) + '" style="max-width:130px"' + ro() + '><option value="">Not set</option><option value="week"' + (f.payPeriod === 'week' ? ' selected' : '') + '>Weekly</option><option value="month"' + (f.payPeriod === 'month' ? ' selected' : '') + '>Monthly</option></select></td>' + '<td style="min-width:240px">' + (WS.otModeHtml ? WS.otModeHtml(f, 'data-prnot') : '') + '</td></tr>';
      }).join('') + '</tbody></table></div>';
  }
  function wirePay() {
    if (!$('pyCard') || !canEdit()) return;
    $('pySave').onclick = function () {
      var s = st();
      s.overtimeAfter = parseFloat($('pyAfter').value) || 8; s.overtimeRate = parseFloat($('pyX').value) || 1.25;
      s.bankHolidayRate = parseFloat($('pyBh').value) || 1.5; s.holidayDays = parseFloat($('pyHol').value) || 28;
      if ($('prOn')) {
        var lm = parseFloat($('prLunch').value), la = parseFloat($('prLunchAfter').value);
        s.payRules = { on: $('prOn').checked, weekendRate: parseFloat($('prWe').value) || 1.25, lunchMins: lm >= 0 ? lm : 30, lunchAfter: la >= 0 ? la : 6, sundayAsSat: $('prSun').checked };
        document.querySelectorAll('[data-pron]').forEach(function (c) { var f = WS.fitter(c.dataset.pron); if (!f) return; if (c.checked) f.onPayRules = true; else delete f.onPayRules; });
        document.querySelectorAll('[data-prday]').forEach(function (i) { var f = WS.fitter(i.dataset.prday), v = parseFloat(i.value); if (f && v >= 1 && v <= 14) f.dayHours = Math.round(v * 2) / 2; });
        // each technician's own holiday allowance; empty uses Holiday days a year above
        document.querySelectorAll('[data-prhol]').forEach(function (i) { var f = WS.fitter(i.dataset.prhol), v = i.value.trim(), n = Math.round(parseFloat(v) * 2) / 2; if (!f) return; if (v === '') delete f.holidayDays; else if (n >= 0 && n <= 60) f.holidayDays = n; });
        document.querySelectorAll('[data-prnot]').forEach(function (i) { var f = WS.fitter(i.dataset.prnot); if (f && WS.setNoOt) WS.setNoOt(f, i.value === 'none'); });   // only a change is written, with who
        document.querySelectorAll('[data-prper]').forEach(function (i) { var f = WS.fitter(i.dataset.prper); if (!f) return; if (i.value) f.payPeriod = i.value; else delete f.payPeriod; });
      }
      saved('Pay rules saved.');
    };
  }

  /* ---------------------------------------------------------------- opening hours and closed days */
  function hoursCard() {
    var s = st(), h = s.openHours || {};
    return '<div class="card" id="ohCard"><div class="ch"><h2>Opening hours and closed days</h2></div>' +
      '<div class="hint" style="margin-bottom:12px">Book in warns before booking a job on a closed day. Closed days also count as out of hours for the out of hours rate.</div>' +
      '<div class="tablewrap"><table class="tbl"><tbody>' + DAYS.map(function (d) {
        var x = h[d[0]] || { open: '07:00', close: '17:00', closed: d[0] === 'sun' };
        return '<tr><td class="b">' + d[1] + '</td><td><label class="inline" style="gap:6px"><input type="checkbox" data-ohc="' + d[0] + '"' + (x.closed ? ' checked' : '') + ro() + '> Closed</label></td>' +
          '<td><input class="in" type="time" data-oho="' + d[0] + '" value="' + esc(x.open || '07:00') + '"' + ro() + '></td><td><input class="in" type="time" data-ohx="' + d[0] + '" value="' + esc(x.close || '17:00') + '"' + ro() + '></td></tr>';
      }).join('') + '</tbody></table></div>' +
      '<h3 style="margin:14px 0 8px">Closed days</h3>' +
      ((s.closedDates || []).length ? '<div class="tablewrap"><table class="tbl"><tbody>' + s.closedDates.slice().sort(function (a, b) { return a.date < b.date ? -1 : 1; }).map(function (c) {
        return '<tr><td>' + esc(WS.dateUK(c.date)) + '</td><td>' + esc(c.why || '') + '</td>' + (canEdit() ? '<td class="num"><button class="btn alt sm" data-ohdel="' + esc(c.date) + '">Remove</button></td>' : '') + '</tr>';
      }).join('') + '</tbody></table></div>' : O.empty('No closed days added.')) +
      (canEdit() ? '<div class="row" style="margin-top:10px"><label class="f"><span class="lb">Date</span><input class="in" type="date" id="ohDate"></label>' +
        '<label class="f"><span class="lb">Why</span><input class="in" id="ohWhy" placeholder="Bank holiday"></label></div>' +
        '<div class="inline" style="gap:8px"><button class="btn alt sm" id="ohAdd">Add the closed day</button><button class="btn alt sm" id="ohUk">Add the UK bank holidays for 2026 and 2027</button><button class="btn" id="ohSave">Save the opening hours</button></div>' : '') + '</div>';
  }
  var UK_BH = [['2026-12-25', 'Christmas Day'], ['2026-12-28', 'Boxing Day (substitute day)'], ['2027-01-01', 'New Year\'s Day'], ['2027-03-26', 'Good Friday'], ['2027-03-29', 'Easter Monday'],
    ['2027-05-03', 'Early May bank holiday'], ['2027-05-31', 'Spring bank holiday'], ['2027-08-30', 'Summer bank holiday'], ['2027-12-27', 'Christmas Day (substitute day)'], ['2027-12-28', 'Boxing Day (substitute day)']];
  function wireHours() {
    if (!$('ohCard') || !canEdit()) return;
    var s = st();
    $('ohSave').onclick = function () {
      if (!O.anyTouched($('ohCard'), '[data-ohc], [data-oho], [data-ohx]')) { WS.toast('Nothing changed.', 'ok'); return; }   // review 4 Dec: the shown 07:00 to 17:00 is not written unless changed
      var h = {}; DAYS.forEach(function (d) { h[d[0]] = { closed: document.querySelector('[data-ohc="' + d[0] + '"]').checked, open: document.querySelector('[data-oho="' + d[0] + '"]').value || '07:00', close: document.querySelector('[data-ohx="' + d[0] + '"]').value || '17:00' }; });
      s.openHours = h; saved('Opening hours saved.');
    };
    $('ohAdd').onclick = function () {
      var d = $('ohDate').value; if (!d) { WS.toast('Pick the date.', 'bad'); return; }
      s.closedDates = (s.closedDates || []).filter(function (c) { return c.date !== d; }).concat([{ date: d, why: $('ohWhy').value.trim() || 'Closed' }]);
      saved(WS.dateUK(d) + ' added.');
    };
    $('ohUk').onclick = function () {
      var have = (s.closedDates || []).map(function (c) { return c.date; });
      s.closedDates = (s.closedDates || []).concat(UK_BH.filter(function (b) { return have.indexOf(b[0]) < 0; }).map(function (b) { return { date: b[0], why: b[1] }; }));
      saved('UK bank holidays added. Check them against your own diary.');
    };
    document.querySelectorAll('[data-ohdel]').forEach(function (b) { b.onclick = function () { s.closedDates = s.closedDates.filter(function (c) { return c.date !== b.dataset.ohdel; }); saved(); }; });
  }

  /* ---------------------------------------------------------------- what a new person starts with */
  function rolesCard() {
    var R = ['Director', 'Office', 'Accounts', 'Fitter'];
    return '<div class="card" id="rdCard"><div class="ch"><h2>What a new person starts with</h2></div>' +
      '<div class="hint" style="margin-bottom:12px">The switches already on when you add someone with each role. You can still change them for each person. Nobody can be given something the person adding them does not have.</div>' +
      '<div class="tablewrap"><table class="tbl"><thead><tr><th>Role</th>' + WS.PERMS.filter(function (p) { return p[0] !== 'driverOnly' && p[0] !== 'screenOnly'; }).map(function (p) { return '<th class="num" style="font-size:11px">' + esc(p[1]) + '</th>'; }).join('') + '</tr></thead><tbody>' +
      R.map(function (r) {
        var p = WS.rolePerms(r);
        return '<tr><td class="b">' + r + '</td>' + WS.PERMS.filter(function (x) { return x[0] !== 'driverOnly' && x[0] !== 'screenOnly'; }).map(function (x) {
          return '<td class="num"><input type="checkbox" data-rd="' + r + '|' + x[0] + '"' + (p[x[0]] ? ' checked' : '') + ro() + '></td>';
        }).join('') + '</tr>';
      }).join('') + '</tbody></table></div>' + (canEdit() ? '<button class="btn" id="rdSave" style="margin-top:10px">Save</button>' : '') + '</div>';
  }
  function wireRoles() {
    if (!$('rdCard') || !canEdit()) return;
    $('rdSave').onclick = function () {
      var d = {};
      document.querySelectorAll('[data-rd]').forEach(function (c) { var k = c.dataset.rd.split('|'); (d[k[0]] = d[k[0]] || {})[k[1]] = c.checked; });
      st().roleDefaults = d; saved('Saved. New people start with these.');
    };
  }

  /* ---------------------------------------------------------------- on the Settings screen */
  O.settingsExtraCards = function () {
    return (canEdit() ? '' : '<div class="note" style="margin-bottom:14px">Only the owner or someone with Manage users can change the workshop settings. You can look.</div>') +
      jobTypesCard() + sheetsCard() + remindersCard() + invoicesCard() + creditCard() + vehiclesCard() + payCard() + hoursCard() + rolesCard();
  };
  O.wireSettingsExtra = function () { wireJobTypes(); wireSheets(); wireReminders(); wireInvoices(); wireCredit(); wireVehicles(); wirePay(); wireHours(); wireRoles(); };
})();
