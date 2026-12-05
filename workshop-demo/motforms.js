/* MOT as ONE job in three steps (3 Dec): 1 Pre MOT checks (steam clean, headlight alignment, loaded brake test, tyres),
   2 the full MOT inspection with its defects, 3 final checks before it goes to the MOT. Each step is its own sheet on the
   same job and the next one opens when the one before is signed off. Shared by the office and the fitter app. */
(function () {
  WS.MOT_STEPS = [{ n: 1, name: 'Pre MOT checks' }, { n: 2, name: 'MOT inspection' }, { n: 3, name: 'Final checks before the MOT' }];
  WS.isMotJob = function (j) { return !!j && j.type === 'MOT'; };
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
