/* MOT as ONE job in three steps (3 Dec): 1 Pre MOT checks (steam clean, headlight alignment, loaded brake test, tyres),
   2 the full MOT inspection with its defects, 3 final checks before it goes to the MOT. Each step is its own sheet on the
   same job and the next one opens when the one before is signed off. Shared by the office and the fitter app. */
(function () {
  WS.MOT_STEPS = [{ n: 1, name: 'Pre MOT checks' }, { n: 2, name: 'MOT inspection' }, { n: 3, name: 'Final checks before the MOT' }];
  WS.isMotJob = function (j) { return !!j && j.type === 'MOT'; };
  /* 8 Dec (one MOT job card): a new MOT booking is ONE job card, type MOT.
     The three old types (MOT prep, MOT inspection, MOT QC) are never offered for a new booking; a job that already is one
     keeps its type (keep) and works as before. */
  WS.MOT_OLD = ['MOT prep', 'MOT inspection', 'MOT QC'];
  WS.bookTypes = function (list, keep) {
    var out = [];
    (list || []).forEach(function (t) {
      if (WS.MOT_OLD.indexOf(t) >= 0 && t !== keep) { if (out.indexOf('MOT') < 0 && (list || []).indexOf('MOT') < 0) out.push('MOT'); return; }
      if (out.indexOf(t) < 0) out.push(t);
    });
    if (out.indexOf('MOT') < 0) out.push('MOT');
    return out;
  };
  /* the time on an MOT job split by step: clock time up to step 1's sign off is step 1, then up to step 2's is step 2, the rest step 3 */
  function stampMs(s) { var t = s ? new Date(s).getTime() : NaN; return isNaN(t) ? null : t; }
  WS.motStepTimes = function (j) {
    if (!WS.isMotJob(j)) return null;
    var end = {};
    (j.motSteps || []).forEach(function (x) { var i = x && x.inspection, at = i && (i.lockedAt || (i.sign && i.sign.inspector && i.sign.inspector.at)); var t = stampMs(at); if (t != null) end[x.step] = t; });
    var b = [-Infinity, end[1] != null ? end[1] : Infinity, end[2] != null ? end[2] : Infinity, Infinity], mins = [0, 0, 0, 0], now = Date.now();
    if (b[2] < b[1]) b[2] = b[1];
    (j.clockOns || []).forEach(function (c) {
      var s = stampMs(c && c.start), e = c && c.end ? stampMs(c.end) : now;
      if (s == null || e == null || !(e > s)) return;
      for (var n = 1; n <= 3; n++) { var lo = Math.max(s, b[n - 1]), hi = Math.min(e, b[n]); if (hi > lo) mins[n] += (hi - lo) / 60000; }
    });
    return WS.MOT_STEPS.map(function (st) { return { n: st.n, name: st.name, hours: mins[st.n] / 60 }; });
  };
  WS.motTimesText = function (j) {
    var t = WS.motStepTimes(j); if (!t) return '';
    return t.map(function (x) { return x.n + '. ' + x.name + ' ' + WS.hhmm(x.hours); }).join(' · ');
  };
  /* the chip on a job: an MOT job says which step it is on */
  WS.jobChip = function (j) {
    if (!WS.isMotJob(j)) return j ? j.type : '';
    var done = (j.motSteps || []).length, n = WS.motStepOf(j), fin = done >= 3 || (n === 3 && j.inspection && j.inspection.lockedAt);
    return fin ? 'MOT, all 3 steps done' : 'MOT, step ' + n + ' of 3';
  };
  WS.motStepOf = function (j) {
    var n = +(j && j.motStep);
    if (n >= 1 && n <= 3) return n;
    var f = j && j.inspection && j.inspection.formId;
    return f === 'mot_qc' ? 3 : f === 'mot' ? 2 : 1;
  };
  WS.motStepForm = function (j, n) {
    if (n === 1) return { id: 'pre_mot', name: 'Pre MOT checks', brake: false, retorque: false, sections: [{ id: 'steps', name: 'Pre MOT steps', items: ['Loaded brake test carried out', 'Headlight alignment', 'Steam clean', 'Tyre check'] }] };
    if (n === 3) return { id: 'mot_qc', name: 'Final checks before the MOT', brake: false, retorque: false, sections: [{ id: 'qc', name: 'Checks', items: ['VTG6 plate displayed', 'Tyre data checked', 'Every defect rectified and signed for', 'Brake test printout with the job', 'Cab clean and tidy', 'Ready to present for MOT'] }] };
    return { id: 'mot', name: 'MOT inspection', brake: true, retorque: false, sections: (WS.state && WS.state.template) || [] };
  };
})();
/* Pre MOT is its steps only (a customer, 4 Dec): no tacho calibration and no tyre, pressure and pad readings, on the iPad or on the
   report. Kept on the sheet if already typed, just not shown. */
/* tyre size and tyre date boxes (asked for on the inspection paperwork). Off on every sheet until the workshop ticks "Tyre size and date boxes" on that sheet in Settings, Inspection and
   service sheets. Kept per tyre on each axle as a.tsize / a.tdate = { ns: [], os: [] }, the same layout as the tread. The date is
   the 4 figure DOT code on the sidewall, week then year (2419: week 24 of 2019). A sheet that already has any keeps showing them. */
WS.tyreInfoOn = function (i) {
  if (!i) return false;
  var f = WS.form && WS.form(i.formId);
  if (f && f.tyreInfo === true) return true;
  if (WS.state && WS.state.settings && WS.state.settings.tyreInfo === true) return true;   // the demo's one sheet: Settings, Inspection and service sheets
  return (i.axles || []).some(function (a) { return ['tsize', 'tdate'].some(function (k) { return a[k] && ['ns', 'os'].some(function (s) { return (a[k][s] || []).some(function (x) { return x !== '' && x != null; }); }); }); });
};
/* a DOT date code: '' (none), or { week, year, age (whole years at the sheet date), bad: 10 years or more } ; null when it is not one */
WS.tyreDate = function (raw, at) {
  var t = String(raw == null ? '' : raw).replace(/\s/g, '');
  if (t === '') return '';
  if (!/^\d{4}$/.test(t)) return null;
  var wk = +t.slice(0, 2), yr = 2000 + +t.slice(2);
  if (wk < 1 || wk > 53) return null;
  var d = at ? new Date(String(at).slice(0, 10) + 'T12:00:00') : new Date(), made = new Date(yr, 0, 1 + (wk - 1) * 7);
  if (made > d) return null;
  var age = Math.floor((d - made) / (365.25 * 86400000));
  return { week: wk, year: yr, age: age, bad: age >= 10, warn: age >= 6 && age < 10 };
};
WS.leanSheet = function (i) { return !!i && (i.formId === 'pre_mot' || /^pre mot( checks)?$/i.test(String(i.formName || '').trim())); };

/* what a sheet has besides its checks (23 Dec, a technician's sheet on an engine service: "the tyre depths and stuff, that's
   irrelevant"). Per sheet in Settings, Sheets: Tyre depths, pressures and brake pads (f.tyres) and Tacho calibration
   (f.tacho). Not set on the sheet: an engine or Y service (kind service) has neither, every other sheet has both, as
   before. A sheet keeps what it had when it was started (i.parts). A sheet started before this shows them as it did when it
   is signed or anything is already in them; an open one with nothing in them follows its sheet. The Pre MOT sheet never
   has them. */
WS.formParts = function (f) { var svc = !!f && f.kind === 'service'; return { tyres: f && f.tyres != null ? !!f.tyres : !svc, tacho: f && f.tacho != null ? !!f.tacho : !svc }; };
WS.sheetHas = function (i, part) {
  if (!i || (WS.leanSheet && WS.leanSheet(i))) return false;
  if (i.parts && typeof i.parts[part] === 'boolean') return i.parts[part];
  var sg = i.sign || {};
  if (i.lockedAt || (sg.inspector && sg.inspector.sig) || (sg.declare && sg.declare.sig)) return true;
  var full = function (x) { if (x == null || x === '' || x === false) return false; if (Array.isArray(x)) return x.some(full); if (typeof x === 'object') return Object.keys(x).some(function (k) { return full(x[k]); }); return true; };
  var h = i.header || {};
  if (part === 'tyres' && (i.padsNA || i.axleNAReason || (i.axles || []).some(function (a) { return a && Object.keys(a).some(function (k) { return k !== 't' && full(a[k]); }); }))) return true;
  if (part === 'tacho' && (h.tachoCal || h.tachoNext || h.tachoNA)) return true;
  var f = WS.form ? WS.form(i.formId) : null;
  return WS.formParts(f || (i.kind === 'service' ? { kind: 'service' } : null))[part];
};
