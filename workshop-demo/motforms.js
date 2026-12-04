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
WS.leanSheet = function (i) { return !!i && (i.formId === 'pre_mot' || /^pre mot( checks)?$/i.test(String(i.formName || '').trim())); };
