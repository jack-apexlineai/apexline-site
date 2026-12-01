/* Settings > Bays. The workshop's own bays: add, rename, remove, reorder, and which are MOT bays.
   Shared core for every workshop build. Kept as settings.bays (names, in order, what every screen reads)
   and settings.motBays (the names that are MOT bays). "Mobile van" is not a bay: it is always offered
   for roadside work and shows on the board only when a job is out on it.
   Changing a bay never loses a job: renaming moves the open jobs with it, and removing a bay that has
   open jobs asks where they go first. Finished jobs keep the bay name they were done in.
   Only the owner and people with "Manage users" (users and settings) can change bays. */
(function () {
  var $ = WS.$, esc = WS.esc, O = WS.O;
  var VAN = 'Mobile van';
  var MOT_TYPES = ['MOT inspection', 'MOT prep', 'MOT QC', 'MOT'];

  function st() { return WS.state.settings; }
  function bays() { return st().bays || (st().bays = []); }
  function motBays() { return st().motBays || (st().motBays = bays().filter(function (b) { return /mot/i.test(b); })); }
  function me() { return (WS.me && WS.me()) || {}; }
  function canEdit() { var u = me(); return !!(u.owner || (u.perms && u.perms.users)); }
  function openJobsIn(b) { return WS.state.jobs.filter(function (j) { return j.bay === b && j.status !== 'done' && j.status !== 'hold' && j.status !== 'cancelled'; }); }
  function who() { return me().first || 'Office'; }

  /* every bay a job can go in, plus the van for roadside work */
  WS.bayOptions = function () { return bays().concat([VAN]); };
  WS.isMotBay = function (b) { return motBays().indexOf(b) >= 0; };
  WS.isBay = function (b) { return !!b && (bays().indexOf(b) >= 0 || b === VAN); };
  /* the first free bay for a job on a day: MOT work goes to an MOT bay first, everything else keeps MOT bays for last */
  WS.freeBay = function (j, day) {
    var taken = WS.jobsOn(day || j.date).filter(function (y) { return y.bay && y.id !== j.id && y.status !== 'done'; }).map(function (y) { return y.bay; });
    var free = bays().filter(function (b) { return taken.indexOf(b) < 0; });
    var mot = MOT_TYPES.indexOf(j.type) >= 0;
    free.sort(function (a, b) { return (WS.isMotBay(b) === mot) - (WS.isMotBay(a) === mot); });
    return free[0] || '';
  };

  function uniqueName(base, skip) {
    var n = base, i = 2;
    while (bays().some(function (b) { return b.toLowerCase() === n.toLowerCase() && b !== skip; })) n = base + ' ' + i++;
    return n;
  }

  O.baysCard = function () {
    var edit = canEdit();
    return '<div class="card" id="baysCard"><div class="ch"><h2>Bays</h2>' +
      (edit ? '<div class="sp"><button type="button" class="btn sm" id="bayAdd">Add a bay</button></div>' : '') + '</div>' +
      '<div class="hint" style="margin-bottom:12px">The bays on the workshop board, the job card and Book in, in this order. ' +
      'Tick MOT for the bay or bays you test in: MOT work goes there first. Mobile van is always there for roadside work and is not a bay.' +
      (edit ? '' : ' Only the owner or someone with Manage users can change these.') + '</div>' +
      (bays().length ? '<div class="tablewrap"><table class="tbl" id="bayTbl"><thead><tr><th>Bay</th><th>MOT bay</th><th class="num">Open jobs</th>' + (edit ? '<th></th>' : '') + '</tr></thead><tbody>' +
        bays().map(function (b, i) {
          var n = openJobsIn(b).length;
          return '<tr data-bayrow="' + i + '"><td>' + (edit ? '<input class="in" data-bayname="' + i + '" value="' + esc(b) + '" aria-label="Bay name" style="max-width:240px">' : '<b>' + esc(b) + '</b>') + '</td>' +
            '<td><label class="inline" style="gap:6px"><input type="checkbox" data-baymot="' + i + '"' + (WS.isMotBay(b) ? ' checked' : '') + (edit ? '' : ' disabled') + '> MOT</label></td>' +
            '<td class="num">' + (n || '-') + '</td>' +
            (edit ? '<td class="num" style="white-space:nowrap"><button type="button" class="btn alt sm" data-bayup="' + i + '"' + (i ? '' : ' disabled') + ' aria-label="Move up">&uarr;</button> ' +
              '<button type="button" class="btn alt sm" data-baydown="' + i + '"' + (i < bays().length - 1 ? '' : ' disabled') + ' aria-label="Move down">&darr;</button> ' +
              '<button type="button" class="btn alt sm" data-bayrm="' + i + '">Remove</button></td>' : '') + '</tr>';
        }).join('') + '</tbody></table></div>' : O.empty('No bays yet. Add one.')) + '</div>';
  };

  function saved(msg) { WS.save(); O.render(); if (msg) WS.toast(msg, 'ok'); }

  function rename(i, to) {
    var from = bays()[i];
    to = String(to || '').trim().replace(/\s+/g, ' ');
    if (!to || to === from) { O.render(); return; }
    if (to.toLowerCase() === VAN.toLowerCase()) { WS.toast('Mobile van is kept for roadside work. Pick another name.', 'bad'); O.render(); return; }
    if (bays().some(function (b, k) { return k !== i && b.toLowerCase() === to.toLowerCase(); })) { WS.toast('There is already a bay called ' + to + '.', 'bad'); O.render(); return; }
    bays()[i] = to;
    var m = motBays().indexOf(from); if (m >= 0) motBays()[m] = to;
    var moved = openJobsIn(from);
    moved.forEach(function (j) { j.bay = to; WS.audit(j, who(), 'Bay renamed from ' + from + ' to ' + to); });
    saved(from + ' is now ' + to + (moved.length ? ', with its ' + moved.length + ' open job' + (moved.length > 1 ? 's' : '') : '') + '.');
  }

  function remove(i) {
    var b = bays()[i], jobs = openJobsIn(b);
    if (!jobs.length) {
      if (!confirm('Remove ' + b + '? It has no open jobs.')) return;
      bays().splice(i, 1);
      st().motBays = motBays().filter(function (x) { return x !== b; });
      saved(b + ' removed.');
      return;
    }
    var others = WS.bayOptions().filter(function (x) { return x !== b; });
    O.modal('Remove ' + b,
      '<div class="flagbox" style="margin-bottom:12px">' + jobs.length + ' open job' + (jobs.length > 1 ? 's are' : ' is') + ' in ' + esc(b) + '. Say where ' + (jobs.length > 1 ? 'they go' : 'it goes') + ' first.</div>' +
      '<div class="tablewrap" style="margin-bottom:12px"><table class="tbl"><tbody>' +
      jobs.map(function (j) { var v = WS.vehicle(j.vehicleId); return '<tr><td class="b">' + esc(j.no) + '</td><td>' + esc(v ? v.reg : j.type) + '</td><td>' + esc(WS.dayName(j.date)) + '</td><td>' + esc(WS.statusLabel(j.status)) + '</td></tr>'; }).join('') +
      '</tbody></table></div>' +
      '<label class="f"><span class="lb">Move ' + (jobs.length > 1 ? 'them' : 'it') + ' to</span><select class="in" id="bayTo">' +
      others.map(function (x) { return '<option>' + esc(x) + '</option>'; }).join('') +
      '<option value="">No bay, back to waiting to go in</option></select></label>',
      'Move and remove the bay', function () {
        var to = $('bayTo').value;
        jobs.forEach(function (j) {
          j.bay = to;
          if (!to && j.status === 'in_bay') j.status = 'booked';
          WS.audit(j, who(), 'Moved from ' + b + (to ? ' to ' + to : ' to waiting to go in') + ': ' + b + ' was removed');
        });
        var k = bays().indexOf(b); if (k >= 0) bays().splice(k, 1);
        st().motBays = motBays().filter(function (x) { return x !== b; });
        O.closeModal();
        saved(b + ' removed. ' + jobs.length + ' job' + (jobs.length > 1 ? 's' : '') + ' moved to ' + (to || 'waiting to go in') + '.');
      });
  }

  O.wireBays = function () {
    if (!$('baysCard') || !canEdit()) return;
    if ($('bayAdd')) $('bayAdd').onclick = function () {
      var name = uniqueName('Bay ' + (bays().length + 1));
      bays().push(name);
      saved(name + ' added. Click its name to rename it.');
      var inp = document.querySelector('[data-bayname="' + (bays().length - 1) + '"]');
      if (inp) { inp.focus(); inp.select(); }
    };
    document.querySelectorAll('[data-bayname]').forEach(function (inp) {
      var i = +inp.dataset.bayname;
      inp.onchange = function () { rename(i, inp.value); };
      inp.onkeydown = function (e) { if (e.key === 'Enter') { e.preventDefault(); inp.blur(); } };
    });
    document.querySelectorAll('[data-baymot]').forEach(function (c) {
      c.onchange = function () {
        var b = bays()[+c.dataset.baymot], m = motBays().filter(function (x) { return x !== b; });
        if (c.checked) m.push(b);
        st().motBays = bays().filter(function (x) { return m.indexOf(x) >= 0; });
        saved(b + (c.checked ? ' is an MOT bay.' : ' is not an MOT bay.'));
      };
    });
    function swap(i, k) { var a = bays(); var t = a[i]; a[i] = a[k]; a[k] = t; saved(); }
    document.querySelectorAll('[data-bayup]').forEach(function (b) { b.onclick = function () { var i = +b.dataset.bayup; if (i > 0) swap(i, i - 1); }; });
    document.querySelectorAll('[data-baydown]').forEach(function (b) { b.onclick = function () { var i = +b.dataset.baydown; if (i < bays().length - 1) swap(i, i + 1); }; });
    document.querySelectorAll('[data-bayrm]').forEach(function (b) { b.onclick = function () { remove(+b.dataset.bayrm); }; });
  };
})();
