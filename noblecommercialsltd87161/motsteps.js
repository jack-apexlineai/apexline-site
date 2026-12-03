/* MOT as one job in three steps, the office side (George's video, 3 Dec). The inspection report of an MOT job has a tab
   for each step: 1 Pre MOT checks, 2 MOT inspection, 3 Final checks, each its own signed sheet. The job card says which
   step it is on. The steps themselves run in the fitter app (fitter.js) and the forms are in forms.js. */
(function () {
  var esc = WS.esc, O = WS.O;
  var css = document.createElement('style');
  css.textContent = '.mot-tabs{display:flex;flex-wrap:wrap;gap:6px;margin:0 0 12px}.mot-tabs .btn.on{outline:2px solid var(--brand);outline-offset:1px}' +
    '.mot-step-pill{margin-left:6px}';
  document.head.appendChild(css);
  function stepSheets(j) {
    var out = (j.motSteps || []).map(function (x) { return { n: x.step, i: x.inspection }; });
    if (j.inspection) out.push({ n: WS.motStepOf(j), i: j.inspection, current: true });
    return out.sort(function (a, b) { return a.n - b.n; });
  }
  function install() {
    var sv0 = O.sheetView, busy = false;
    if (sv0) O.sheetView = function (jobId, step) {
      var j = WS.job(jobId);
      if (busy || !j || !WS.isMotJob || !WS.isMotJob(j) || !(j.motSteps || []).length) return sv0.apply(this, arguments);
      busy = true;
      var list = stepSheets(j), pick = list.filter(function (x) { return x.n === +step; })[0] || list[list.length - 1];
      var real = j.inspection, had = Object.prototype.hasOwnProperty.call(j, 'inspection');
      j.inspection = pick.i;   // shown for this one report only; put straight back, nothing saved
      var r;
      try { r = sv0.call(this, jobId); } finally { busy = false; if (had) j.inspection = real; else delete j.inspection; }
      var mb = document.querySelector('.modal .mb');
      document.querySelectorAll('.modal .mot-tabs').forEach(function (x) { x.remove(); });
      if (mb) mb.insertAdjacentHTML('afterbegin', '<div class="mot-tabs">' + WS.MOT_STEPS.map(function (s) {
        var has = list.filter(function (x) { return x.n === s.n; })[0];
        return '<button type="button" class="btn ' + (s.n === pick.n ? '' : 'alt ') + 'sm' + (s.n === pick.n ? ' on' : '') + '" data-motstep="' + s.n + '"' + (has ? '' : ' disabled') + '>' + s.n + '. ' + esc(s.name) + '</button>';
      }).join('') + '</div>');
      document.querySelectorAll('[data-motstep]').forEach(function (b) { b.onclick = function () { O.sheetView(jobId, +b.dataset.motstep); }; });
      return r;
    };
    var jc0 = O.jobCard;
    if (jc0) O.jobCard = function (id) {
      var r = jc0.apply(this, arguments), j = WS.job(id);
      if (j && WS.isMotJob && WS.isMotJob(j)) {
        var h = document.querySelector('.modal .mh h2'), n = WS.motStepOf(j), done = (j.motSteps || []).length;
        var fin = done >= 3 || (n === 3 && j.inspection && j.inspection.lockedAt);
        if (h && !h.querySelector('.mot-step-pill')) h.insertAdjacentHTML('beforeend', ' <span class="pill ' + (fin ? 'ok' : 'go') + ' mot-step-pill">' + (fin ? 'all 3 MOT steps done' : 'MOT step ' + n + ' of 3: ' + esc(WS.MOT_STEPS[n - 1].name)) + '</span>');
      }
      return r;
    };
  }
  var boot0 = O.boot;
  O.boot = function () { install(); return boot0.apply(this, arguments); };
})();
