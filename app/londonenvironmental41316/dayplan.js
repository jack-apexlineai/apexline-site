/* LEG plug-in: lorries, day plan (who drives what, in what order) and the driver's proof on each order.
   Registers into window.LEG_EXT before app.js loads. Every save is read back from the server. */
(function () {
  'use strict';
  var EXT = window.LEG_EXT = window.LEG_EXT || {};
  ['more', 'home', 'afterHome', 'orderExtras', 'afterOrder'].forEach(function (k) { EXT[k] = EXT[k] || []; });
  EXT.routes = EXT.routes || {};
  var D = { lorries: null, drivers: null, date: null, open: null };

  function office(X) { var r = X.role(); return r === 'Director' || r === 'Office' || r === 'Booking'; }
  function loadLorries(X) {
    var q = [X.sb.from('leg_lorries').select('*').order('sort').order('reg'),
      X.sb.from('leg_staff').select('id,name,role,active').eq('role', 'Driver').order('name')];
    return Promise.all(q).then(function (rs) {
      if (rs[0].error) throw rs[0].error;
      D.lorries = rs[0].data || []; D.drivers = rs[1].error ? [] : (rs[1].data || []);
    });
  }
  function lorryById(id) { return (D.lorries || []).filter(function (l) { return l.id === id; })[0]; }
  function staffName(id) { var s = (D.drivers || []).filter(function (x) { return x.id === id; })[0]; return s ? s.name : ''; }
  function lorryLabel(l) { return l ? l.reg + (l.name ? ' · ' + l.name : '') : 'Not given a lorry yet'; }

  /* ------------------------------------------------------------ Settings list and Today card */
  EXT.more.push({ href: '#/dayplan', title: 'Day plan', sub: 'Put each job on a lorry and in running order', paid: true, when: office });
  EXT.more.push({ href: '#/lorries', title: 'Lorries', sub: 'Regs, drivers, day rate and fuel', paid: true, when: function (X) { return X.isMoney(); } });
  EXT.home.push(function (X) {
    if (!office(X)) return '';
    var d = X.todayIso(), jobs = X.S.orders.filter(function (o) { return o.job_date === d && o.status !== 'Cancelled'; });
    var none = jobs.filter(function (o) { return !o.lorry_id; }).length;
    return '<a class="card dp-home" href="#/dayplan" style="display:block;text-decoration:none;color:inherit"><div class="row sp"><h3 style="margin:0">Day plan' + X.pill() + '</h3><span class="btn sm">Open</span></div>' +
      '<div class="muted small" style="margin-top:6px">' + jobs.length + ' jobs today' + (jobs.length ? (none ? ' · <b style="color:var(--red)">' + none + ' not given a lorry yet</b>' : ' · all on a lorry') : '') + '</div></a>';
  });

  /* ------------------------------------------------------------ Lorries */
  EXT.routes.lorries = function (r, X) {
    if (!X.isMoney()) { location.hash = '#/more'; return; }
    X.shell('more', '<a class="back" href="#/more">&larr; Settings</a><h2>Lorries' + X.pill() + '</h2><div class="card empty">Loading...</div>');
    loadLorries(X).then(function () { drawLorries(r, X); }).catch(function (e) { X.toast(X.plainErr(e), true); });
  };
  function drawLorries(r, X) {
    var esc = X.esc, edit = r.id && r.id !== 'new' ? lorryById(r.id) : null, v = edit || { active: true };
    var body = '<a class="back" href="#/more">&larr; Settings</a><h2>Lorries' + X.pill() + '</h2>' +
      '<div class="list" id="lolist">' + (D.lorries.length ? D.lorries.map(function (l) {
        return '<a class="item" href="#/lorries/' + l.id + '" data-lorry="' + esc(l.reg) + '"><span class="size dp-reg">' + esc(l.reg) + '</span><div class="main2"><div class="h">' + esc(l.name || l.reg) + '</div>' +
          '<div class="sub">' + (l.driver_staff_id ? 'Driver: ' + esc(staffName(l.driver_staff_id) || 'switched off') : 'No driver set') +
          (l.day_rate != null ? ' · ' + X.money(l.day_rate) + ' a day' : '') + (l.weekly_fuel != null ? ' · fuel ' + X.money(l.weekly_fuel) + ' a week' : '') + '</div></div>' +
          (l.active ? '<span class="pill g">On the road</span>' : '<span class="pill r">Off the road</span>') + '</a>';
      }).join('') : '<div class="card empty">No lorries yet. Add your first one below.</div>') + '</div>' +
      '<form id="lf2" class="card f two" style="margin-top:14px" novalidate><h3 class="full" style="margin:0">' + (edit ? 'Edit ' + esc(edit.reg) : 'Add a lorry') + '</h3>' +
      '<div><label>Reg <span class="req">*</span></label><input id="lreg" autocapitalize="characters" value="' + esc(v.reg || '') + '" placeholder="e.g. LX21 ABC"></div>' +
      '<div><label>Name</label><input id="lname" value="' + esc(v.name || '') + '" placeholder="e.g. Skip lorry 1"></div>' +
      '<div class="full"><label>Driver</label><select id="ldriver"><option value="">No driver set</option>' + D.drivers.filter(function (s) { return s.active || s.id === v.driver_staff_id; }).map(function (s) {
        return '<option value="' + s.id + '"' + (s.id === v.driver_staff_id ? ' selected' : '') + '>' + esc(s.name) + '</option>'; }).join('') + '</select>' +
      (D.drivers.length ? '' : '<div class="small muted" style="margin-top:4px">No Driver logins yet. A Director adds them in Team and logins.</div>') + '</div>' +
      '<div><label>Day rate (£)</label><input id="lrate" inputmode="decimal" value="' + esc(v.day_rate == null ? '' : v.day_rate) + '" placeholder="e.g. 180"></div>' +
      '<div><label>Weekly fuel (£)</label><input id="lfuel" inputmode="decimal" value="' + esc(v.weekly_fuel == null ? '' : v.weekly_fuel) + '" placeholder="e.g. 450"></div>' +
      '<div class="full"><label><input type="checkbox" id="lact" style="width:auto"' + (v.active ? ' checked' : '') + '> On the road (shows on the day plan)</label></div>' +
      '<div class="full formerr" id="lerr2" hidden></div><div class="full row"><button class="btn" type="submit" id="lsave">' + (edit ? 'Save lorry' : 'Add lorry') + '</button>' +
      (edit ? '<a class="btn ghost" href="#/lorries">Cancel</a>' : '') + '</div></form>';
    X.shell('more', body);
    var form = X.$('#lf2');
    form.oninput = function () { form.setAttribute('data-dirty', '1'); };
    form.onsubmit = function (e) {
      e.preventDefault();
      var err = X.$('#lerr2'), probs = [];
      var reg = X.$('#lreg').value.trim().toUpperCase().replace(/\s+/g, ' ');
      var rate = X.num(X.$('#lrate').value), fuel = X.num(X.$('#lfuel').value);
      if (!reg || reg.length > 12) probs.push('Put in the reg (12 letters or fewer).');
      else if (D.lorries.some(function (l) { return l.reg.replace(/\s/g, '') === reg.replace(/\s/g, '') && (!edit || l.id !== edit.id); })) probs.push('That reg is already on the list.');
      if (rate != null && (isNaN(rate) || rate < 0 || rate > 99999)) probs.push('Day rate: numbers only.');
      if (fuel != null && (isNaN(fuel) || fuel < 0 || fuel > 99999)) probs.push('Weekly fuel: numbers only.');
      if (probs.length) { err.innerHTML = probs.map(X.esc).join('<br>'); err.hidden = false; return; }
      var row = { reg: reg, name: X.$('#lname').value.trim() || null, driver_staff_id: X.$('#ldriver').value || null, day_rate: rate, weekly_fuel: fuel, active: X.$('#lact').checked };
      if (!edit) row.sort = D.lorries.length + 1;
      var b = X.$('#lsave'); b.disabled = true;
      (edit ? X.sb.from('leg_lorries').update(row).eq('id', edit.id).select().single() : X.sb.from('leg_lorries').insert(row).select().single()).then(function (res) {
        if (res.error) { b.disabled = false; err.textContent = /duplicate|unique/.test(res.error.message) ? 'That reg is already on the list.' : X.plainErr(res.error); err.hidden = false; return; }
        var id = res.data.id; form.removeAttribute('data-dirty');
        loadLorries(X).then(function () {
          var back = lorryById(id);
          var ok = back && back.reg === reg && (back.driver_staff_id || null) === row.driver_staff_id && back.active === row.active && (back.day_rate == null ? null : +back.day_rate) === rate;
          X.toast(ok ? (edit ? 'Lorry saved' : 'Lorry added') : 'Saved, but check it: the stored lorry looks different', !ok);
          if (location.hash === '#/lorries') drawLorries({ id: '' }, X); else location.hash = '#/lorries';
        });
      });
    };
  }

  /* ------------------------------------------------------------ Day plan */
  var SLOT = { AM: 0, Any: 1, PM: 2 };
  function sortJobs(a, b) {
    var ra = a.run_order == null ? 1e9 : a.run_order, rb = b.run_order == null ? 1e9 : b.run_order;
    return ra - rb || (SLOT[a.slot] || 0) - (SLOT[b.slot] || 0) || a.order_no - b.order_no;
  }
  function columns(X, date) {
    var jobs = X.S.orders.filter(function (o) { return o.job_date === date && o.status !== 'Cancelled'; });
    var live = D.lorries.filter(function (l) { return l.active || jobs.some(function (o) { return o.lorry_id === l.id; }); });
    var cols = live.map(function (l) { return { id: l.id, lorry: l, jobs: [] }; });
    var none = { id: '', lorry: null, jobs: [] };
    jobs.forEach(function (o) { var c = cols.filter(function (x) { return x.id === o.lorry_id; })[0] || none; c.jobs.push(o); });
    cols.push(none);
    cols.forEach(function (c) { c.jobs.sort(sortJobs); });
    return cols;
  }
  EXT.routes.dayplan = function (r, X) {
    if (!office(X)) { location.hash = '#/'; return; }
    if (/^\d{4}-\d{2}-\d{2}$/.test(r.id)) D.date = r.id;
    if (!D.date) D.date = X.todayIso();
    X.shell('home', '<h2>Day plan' + X.pill() + '</h2><div class="card empty">Loading...</div>');
    loadLorries(X).then(function () { drawPlan(X); }).catch(function (e) { X.toast(X.plainErr(e), true); });
  };
  function card(o, X, ci, ji, cols) {
    var esc = X.esc, c = X.custById(o.customer_id) || {};
    var st = o.status === 'Done' ? '<span class="pill g">' + esc(o.drive_status || 'Done') + '</span>' : o.drive_status === 'On the way' ? '<span class="pill k">On the way</span>' : '<span class="pill y">Booked</span>';
    var menu = D.open === o.id ? '<div class="dp-menu">' + cols.map(function (cc, k) {
      return k === ci ? '' : '<button type="button" class="btn sm ghost" data-mv="' + o.id + '" data-to="' + k + '">Move to ' + esc(cc.lorry ? cc.lorry.reg : 'Not given a lorry yet') + '</button>';
    }).join('') + (ji > 0 ? '<button type="button" class="btn sm ghost" data-up="' + o.id + '">Up</button>' : '') +
      (ji < cols[ci].jobs.length - 1 ? '<button type="button" class="btn sm ghost" data-down="' + o.id + '">Down</button>' : '') + '</div>' : '';
    return '<div class="dp-job" draggable="true" data-job="' + o.id + '" data-no="' + o.order_no + '"><div class="dp-n">' + (ji + 1) + '</div><span class="size">' + esc(o.size) + '</span>' +
      '<div class="main2"><div class="h">' + esc(o.service) + ' · ' + esc(o.slot) + ' <span class="muted small">#' + o.order_no + '</span></div>' +
      '<div class="sub">' + esc(o.site_address) + (o.site_postcode ? ', ' + esc(o.site_postcode) : '') + '</div><div class="sub">' + esc(c.name || '') + '</div><div style="margin-top:4px">' + st + '</div></div>' +
      '<button type="button" class="dp-more" data-open="' + o.id + '" aria-label="Move job #' + o.order_no + '">&#8942;</button>' + menu + '</div>';
  }
  function drawPlan(X) {
    var esc = X.esc, d = D.date, cols = columns(X, d);
    var body = '<div class="row sp"><h2 style="margin:0">Day plan' + X.pill() + '</h2><a class="btn sm ghost" href="#/lorries">Lorries</a></div>' +
      '<div class="row dp-date"><button class="btn sm ghost" id="dprev" aria-label="Day before">&larr;</button><input type="date" id="ddate" value="' + esc(d) + '"><button class="btn sm ghost" id="dnext" aria-label="Day after">&rarr;</button>' +
      (d !== X.todayIso() ? '<button class="btn sm ghost" id="dtoday">Today</button>' : '') + '<b>' + esc(X.ukDay(d)) + '</b></div>' +
      (D.lorries.length ? '' : '<div class="card small">No lorries yet. ' + (X.isMoney() ? '<a href="#/lorries">Add your lorries</a> and the plan gets a column for each.' : 'A Director or Office login adds them.') + '</div>') +
      '<div class="dp-cols">' + cols.map(function (c, ci) {
        return '<div class="dp-col' + (c.lorry ? '' : ' none') + '" data-col="' + ci + '"><div class="dp-head"><div><b>' + esc(c.lorry ? c.lorry.reg : 'Not given a lorry yet') + '</b>' +
          (c.lorry ? '<div class="small muted">' + esc([c.lorry.name, staffName(c.lorry.driver_staff_id)].filter(Boolean).join(' · ')) + '</div>' : '') + '</div><span class="pill' + (c.lorry ? ' k' : c.jobs.length ? ' r' : '') + '">' + c.jobs.length + '</span></div>' +
          '<div class="dp-list" data-list="' + ci + '">' + (c.jobs.length ? c.jobs.map(function (o, ji) { return card(o, X, ci, ji, cols); }).join('') : '<div class="dp-empty">' + (c.lorry ? 'Drop jobs here' : 'Every job is on a lorry') + '</div>') + '</div></div>';
      }).join('') + '</div><p class="muted small">Drag a job to a lorry and into running order, or tap &#8942; on a job. The driver sees their jobs in this order.</p>';
    X.shell('home', body);
    var go = function (n) { D.date = n; D.open = null; location.hash = '#/dayplan/' + n; };
    X.$('#dprev').onclick = function () { go(X.addDays(d, -1)); };
    X.$('#dnext').onclick = function () { go(X.addDays(d, 1)); };
    if (X.$('#dtoday')) X.$('#dtoday').onclick = function () { go(X.todayIso()); };
    X.$('#ddate').onchange = function () { if (/^\d{4}-\d{2}-\d{2}$/.test(this.value)) go(this.value); };
    X.$$('[data-open]').forEach(function (b) { b.onclick = function (e) { e.stopPropagation(); D.open = D.open === b.dataset.open ? null : b.dataset.open; drawPlan(X); }; });
    function find(id) { for (var i = 0; i < cols.length; i++) for (var j = 0; j < cols[i].jobs.length; j++) if (cols[i].jobs[j].id === id) return [i, j]; return null; }
    X.$$('[data-mv]').forEach(function (b) { b.onclick = function () { var at = find(b.dataset.mv); move(X, cols, at[0], at[1], +b.dataset.to, cols[+b.dataset.to].jobs.length); }; });
    X.$$('[data-up]').forEach(function (b) { b.onclick = function () { var at = find(b.dataset.up); move(X, cols, at[0], at[1], at[0], at[1] - 1); }; });
    X.$$('[data-down]').forEach(function (b) { b.onclick = function () { var at = find(b.dataset.down); move(X, cols, at[0], at[1], at[0], at[1] + 1); }; });
    // drag and drop (desktop)
    var dragId = null;
    X.$$('.dp-job').forEach(function (el) {
      el.addEventListener('dragstart', function (e) { dragId = el.dataset.job; el.classList.add('drag'); try { e.dataTransfer.setData('text/plain', dragId); e.dataTransfer.effectAllowed = 'move'; } catch (x) { } });
      el.addEventListener('dragend', function () { el.classList.remove('drag'); X.$$('.dp-col.over').forEach(function (c) { c.classList.remove('over'); }); });
    });
    X.$$('.dp-col').forEach(function (col) {
      col.addEventListener('dragover', function (e) { e.preventDefault(); col.classList.add('over'); });
      col.addEventListener('dragleave', function (e) { if (!col.contains(e.relatedTarget)) col.classList.remove('over'); });
      col.addEventListener('drop', function (e) {
        e.preventDefault(); col.classList.remove('over');
        var id = dragId || (e.dataTransfer && e.dataTransfer.getData('text/plain')); if (!id) return;
        var at = find(id); if (!at) return;
        var to = +col.dataset.col, idx = 0;
        X.$$('.dp-job', col).forEach(function (j) { if (j.dataset.job === id) return; var r = j.getBoundingClientRect(); if (e.clientY > r.top + r.height / 2) idx++; });
        move(X, cols, at[0], at[1], to, idx);
      });
    });
  }
  // move one job, renumber the columns it touched, save only rows that changed, then read back
  function move(X, cols, fc, fj, tc, tj) {
    var job = cols[fc].jobs.splice(fj, 1)[0];
    tj = Math.max(0, Math.min(tj, cols[tc].jobs.length));
    cols[tc].jobs.splice(tj, 0, job);
    var want = {}, ups = [];
    [fc, tc].forEach(function (ci) {
      cols[ci].jobs.forEach(function (o, k) {
        var lid = cols[ci].id || null, ro = cols[ci].id ? k + 1 : null;
        want[o.id] = { lorry_id: lid, run_order: ro };
        if ((o.lorry_id || null) !== lid || (o.run_order == null ? null : o.run_order) !== ro) ups.push({ id: o.id, lorry_id: lid, run_order: ro });
      });
    });
    D.open = null;
    if (!ups.length) return drawPlan(X);
    X.$$('.dp-job').forEach(function (b) { b.style.opacity = '.6'; });
    Promise.all(ups.map(function (u) { return X.sb.from('leg_orders').update({ lorry_id: u.lorry_id, run_order: u.run_order }).eq('id', u.id).select('id'); })).then(function (rs) {
      var bad = rs.filter(function (r) { return r.error || !r.data || !r.data.length; })[0];
      return X.refresh().then(function () {
        var ok = !bad && ups.every(function (u) { var o = X.S.orders.filter(function (x) { return x.id === u.id; })[0]; return o && (o.lorry_id || null) === u.lorry_id && (o.run_order == null ? null : o.run_order) === u.run_order; });
        X.toast(ok ? 'Day plan saved' : (bad && bad.error ? X.plainErr(bad.error) : 'Check the plan, it did not all save'), !ok);
        drawPlan(X);
      });
    }).catch(function (e) { X.toast(X.plainErr(e), true); drawPlan(X); });
  }

  /* ------------------------------------------------------------ on the order: lorry, driver, proof */
  EXT.orderExtras.push(function (o, X) {
    if (!X.isMoney()) return '';
    var esc = X.esc;
    if (!o.lorry_id && !o.drive_status && !o.completed_at) return '<div class="card dp-proof"><h3>Driver</h3><p class="muted small" style="margin:0">Not on a lorry yet. <a href="#/dayplan/' + esc(o.job_date) + '">Open the day plan</a></p></div>';
    return '<div class="card dp-proof"><h3>Driver</h3><div class="kv">' +
      '<div>Lorry</div><div id="dplorry">' + (o.lorry_id ? '...' : 'Not given a lorry yet') + '</div>' +
      (o.run_order ? '<div>Run order</div><div>Job ' + o.run_order + ' of the day</div>' : '') +
      (o.drive_status ? '<div>Driver status</div><div><span class="pill ' + (o.status === 'Done' ? 'g' : 'k') + '">' + esc(o.drive_status) + '</span></div>' : '') +
      (o.completed_at ? '<div>Completed</div><div>' + esc(X.uk(o.completed_at)) + ' ' + esc(new Date(o.completed_at).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })) + '</div>' : '') +
      (o.signed_by ? '<div>Signed by</div><div>' + esc(o.signed_by) + '</div>' : '') +
      (o.driver_note ? '<div>Driver note</div><div>' + esc(o.driver_note) + '</div>' : '') +
      '</div><div class="dp-files" id="dpfiles"></div></div>';
  });
  EXT.afterOrder.push(function (o, X) {
    if (!X.isMoney() || !X.$('.dp-proof')) return;
    if (o.lorry_id) X.sb.from('leg_lorries').select('reg,name').eq('id', o.lorry_id).maybeSingle().then(function (r) { var el = X.$('#dplorry'); if (el && r.data) el.textContent = r.data.reg + (r.data.name ? ' · ' + r.data.name : ''); });
    if (!o.completed_at) return;
    X.sb.from('leg_job_files').select('id,kind,data,created_at').eq('order_id', o.id).order('created_at').then(function (r) {
      var el = X.$('#dpfiles'); if (!el || r.error) return;
      el.innerHTML = (r.data || []).map(function (f) {
        var safe = /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+\/=]+$/.test(f.data) ? f.data : '';
        var n = f.kind === 'signature' ? 'Signature' : 'Photo';
        return safe ? '<button type="button" class="dp-file ' + f.kind + '" title="Tap to make it bigger"><img alt="' + n + '" src="' + safe + '"><span>' + n + '</span></button>' : '';
      }).join('');
      X.$$('.dp-file', el).forEach(function (b) { b.onclick = function () { b.classList.toggle('zoom'); }; });
    });
  });
})();
