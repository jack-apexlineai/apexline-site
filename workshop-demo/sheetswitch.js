/* Change the sheet between PMI and MOT (30 Dec: a technician started a PMI sheet on what was an MOT, twice in a day, and
   the office had to ask us to fix it by hand). On the office job card only (never the iPad, the Workshop Hub or the wall
   screen): one button, Change sheet to MOT (or to PMI), with a plain confirm.
   What it changes: the job type PMI <-> MOT; the sheet's form (id, name, kind); every standard check's name IM <-> TM (the
   two HGV sheets are the same 78 checks in the same 7 sections, only the number prefix differs; checks with no number, like
   the recalls, OBD, tyre pressures and coolant, are the same on both); the same names in the tick all undo list and on the
   Defects to fix lines raised from the sheet; one line in the job history. What it keeps: every answer (state, note, photo,
   photos, rectified by and when, what was done, the more defects), any check the technician added, the wheel re torque and
   brake figures, the tyre grid, the status, the technician, the date, the clocks, the parts.
   Refused, with the reason: a locked or signed sheet, a trailer sheet (the PMI and MOT trailer sheets are different lists),
   an MOT that already has a step signed, any other sheet (pre MOT, MOT final checks, a service), and a sheet too big to merge
   safely (over 300 KB: an iPad's later save could put it back whole; none open on 30 Dec was over 205 KB).
   An iPad holding the job open: the sheet is one of the fields the server and the iPads merge three ways (live.js M3_KEYS and
   apply_changes), so an iPad's later save keeps the new form and names (it did not change them) and adds its own answers. */
(function () {
  var O = WS.O; if (!O || !O.jobCard) return;
  var esc = WS.esc;
  var PAIR = { pmi: 'hgv_smi', mot: 'mot_hgv' }, MAX = 300000;
  /* the two sheets: this workshop's own (hgv_smi and mot_hgv), or, where it has none, the standard checklist both ways (no
     form on the PMI sheet, 'mot' on the MOT's step 2: the same checks, so nothing is renamed) */
  function own() { return !!(WS.form && WS.form(PAIR.pmi) && WS.form(PAIR.mot)); }
  function formFor(side, j) {
    if (own()) return WS.form(PAIR[side]);
    if (side === 'mot') return WS.motStepForm ? WS.motStepForm(j, 2) : null;
    return { id: '', name: 'Safety inspection', kind: 'pmi', sections: (WS.state && WS.state.template) || [] };
  }
  function isSide(i, side) { return own() ? i.formId === PAIR[side] : side === 'mot' ? i.formId === 'mot' : !i.formId; }
  function who() { var u = WS.me && WS.me(); return (u && (u.first ? u.first + (u.last ? ' ' + u.last : '') : u.name || u.username)) || 'Office'; }
  /* only the office: not the Workshop Hub, a technician, a driver or the wall screen */
  WS.canSwitchSheet = function () {
    var u = WS.me && WS.me(); if (!u) return false;
    if (WS.isHub && WS.isHub(u)) return false;
    var p = u.perms || {};
    return !(u.role === 'Fitter' || u.role === 'Driver' || u.role === 'Screen' || u.role === 'Workshop Hub' || p.fitterOnly || p.driverOnly || p.screenOnly || p.hubOnly);
  };
  function signed(i) { var s = (i && i.sign) || {}; return !!(i && (i.lockedAt || (s.inspector && s.inspector.sig) || (s.declare && s.declare.sig))); }
  /* the job's side now and where it would go: { from: 'pmi' | 'mot', to, why } (why: the reason it cannot) */
  WS.sheetSwitchOf = function (j) {
    if (!j) return null;
    var from = j.type === 'PMI' ? 'pmi' : j.type === 'MOT' ? 'mot' : '';
    if (!from) return null;   // only a PMI or an MOT job
    var to = from === 'pmi' ? 'mot' : 'pmi', i = j.inspection, out = { from: from, to: to, why: '' };
    if (/^(done|cancelled)$/.test(j.status || '') || j.invoiceId) out.why = 'This job is finished, so its sheet is not changed.';
    else if (from === 'mot' && (j.motSteps || []).length) out.why = 'This MOT already has a step signed off (' + (j.motSteps || []).map(function (x) { return 'step ' + x.step; }).join(', ') + '), so it stays an MOT.';
    else if (i) {
      if (signed(i)) out.why = 'The sheet is ' + (i.lockedAt ? 'locked' : 'signed') + ', so it cannot be changed. Send it back to the technician first if it needs to change.';
      else if (!isSide(i, from)) out.why = /trailer/.test(i.formId || '') ? 'This is a trailer sheet. The PMI and MOT trailer sheets are different lists, so it is not switched here.' : 'This sheet (' + (i.formName || i.formId || 'not a PMI or MOT sheet') + ') is not switched here.';
      else if (JSON.stringify(i).length > MAX) out.why = 'This sheet is too big to change safely while an iPad may have it open. Ask ApexLine to change it.';
    }
    return out;
  };
  /* old check name to new, from the two templates, section by section and place by place */
  function nameMap(a, b) {
    var map = {};
    if (!a || !b) return map;
    a.sections.forEach(function (s, si) {
      var t = b.sections.filter(function (x) { return x.id === s.id; })[0] || b.sections[si];
      if (!t) return;
      s.items.forEach(function (nm, k) { if (t.items[k] != null && t.items[k] !== nm) map[s.id + '|' + nm] = t.items[k]; });
    });
    return map;
  }
  /* the switch itself: true when done, a reason string when not */
  WS.switchSheet = function (j, by) {
    var w = WS.sheetSwitchOf(j); if (!w) return 'Only a PMI or an MOT job can be changed.';
    if (w.why) return w.why;
    var from = w.from, to = w.to, f2 = formFor(to, j), i = j.inspection, n = 0;
    if (!f2) return 'The ' + to.toUpperCase() + ' sheet is missing from this system.';
    if (i) {
      var map = nameMap(formFor(from, j), f2), wasName = i.formName || (from === 'mot' ? 'MOT inspection' : 'Safety inspection');
      if (f2.id) { i.formId = f2.id; i.formName = f2.name; } else { delete i.formId; delete i.formName; }
      i.kind = f2.kind || to;
      (i.sections || []).forEach(function (s) {
        (s.items || []).forEach(function (it) { var nn = map[s.id + '|' + it.name]; if (nn) { it.name = nn; n++; } });   // a check he added keeps its name
      });
      if (i.tickUndo && i.tickUndo.keys) i.tickUndo.keys = i.tickUndo.keys.map(function (k) { var nn = map[k]; return nn ? k.slice(0, k.indexOf('|') + 1) + nn : k; });
      if (to === 'pmi' && !i.retorque) { var v = WS.vehicle(j.vehicleId) || {}; i.retorque = { done: false, at: '', km: +((i.header || {}).odometer) || v.odometer || 0 }; }   // a PMI has the wheel re torque tick; an MOT's is kept as it is
      (j.tasks || []).forEach(function (t) {
        if (!t || !t.sd) return;
        var nn = map[t.sec + '|' + t.item]; if (!nn) return;
        var old = t.item; t.item = nn;
        if (t.text) t.text = String(t.text).split(old).join(nn);
        if (t.desc) t.desc = String(t.desc).split(old).join(nn);
      });
    }
    j.type = to === 'mot' ? 'MOT' : 'PMI';
    if (to === 'pmi') delete j.motStep;
    WS.audit(j, by || who(), 'Changed the sheet from ' + from.toUpperCase() + ' to ' + to.toUpperCase() + (i ? ' (' + wasName + ' to ' + f2.name + ', ' + n + ' check' + (n === 1 ? '' : 's') + ' renamed)' : ' (no sheet started yet)') + '. Every tick, note and photo kept.');
    WS.save();
    return true;
  };
  function words(w, j) {
    return (w.to === 'mot' ? 'Changes this job and its sheet to MOT (MOT and HGV safety inspection).' : 'Changes this job and its sheet to PMI (HGV safety inspection).') +
      (j.inspection ? ' Every tick, note and photo is kept, and any check the technician added.' : ' No sheet is started yet, so only the job type changes.');
  }
  var jc0 = O.jobCard;
  O.jobCard = function (id) {
    var r = jc0.apply(this, arguments);
    try {
      var j = WS.job(id), w = WS.sheetSwitchOf(j), mf = document.querySelector('.mask .modal .mf');
      if (!j || !w || !mf || !WS.canSwitchSheet() || document.getElementById('jSwitch')) return r;
      var b = document.createElement('button');
      b.className = 'btn alt'; b.id = 'jSwitch'; b.type = 'button';
      b.textContent = 'Change sheet to ' + w.to.toUpperCase();
      b.title = w.why || words(w, j);
      mf.insertBefore(b, mf.firstChild);
      b.onclick = function () {
        var jj = WS.job(id), ww = WS.sheetSwitchOf(jj);
        if (!ww) return;
        if (ww.why) { WS.toast(ww.why, 'bad'); return; }
        if (!window.confirm(words(ww, jj) + '\n\nChange it?')) return;
        var res = WS.switchSheet(jj, who());
        if (res !== true) { WS.toast(res, 'bad'); return; }
        O.closeModal(); O.jobCard(id); if (O.render) O.render();
        WS.toast(jj.no + ' is now ' + (ww.to === 'mot' ? 'an MOT' : 'a PMI') + '. Every tick, note and photo kept.', 'ok');
      };
    } catch (e) { if (window.console) console.warn('sheet switch', e); }
    return r;
  };
})();
