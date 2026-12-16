/* MOT as one job in three steps, the office side (George's video, 3 Dec). The inspection report of an MOT job has a tab
   for each step: 1 Pre MOT checks, 2 MOT inspection, 3 Final checks, each its own signed sheet. The job card says which
   step it is on. The steps themselves run in the fitter app (fitter.js) and the forms are in forms.js. */
(function () {
  var esc = WS.esc, O = WS.O;
  var css = document.createElement('style');
  css.textContent = '.mot-tabs{display:flex;flex-wrap:wrap;gap:6px;margin:0 0 12px}.mot-tabs .btn.on{outline:2px solid var(--brand);outline-offset:1px}' +
    '.mot-step-pill{margin-left:6px}.mot-chip{margin-left:6px;white-space:nowrap}.mot-times{margin-bottom:12px}.mot-big{font-size:19px;font-weight:800;color:var(--ink);margin-bottom:4px}';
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
      if (busy || !j || !(j.motSteps || []).length) { O.sheetStep = null; return sv0.apply(this, arguments); }
      busy = true;
      /* no step asked for: the latest signed one (step 3 started but not signed shows step 2, 10 Dec), else the latest */
      var list = stepSheets(j), signed = list.filter(function (x) { return x.i && x.i.lockedAt; });
      var pick = list.filter(function (x) { return x.n === +step; })[0] || signed[signed.length - 1] || list[list.length - 1];
      O.sheetStep = pick.n;   // the step on screen: the control room signs and sends that one (reportsign.js)
      var real = j.inspection, had = Object.prototype.hasOwnProperty.call(j, 'inspection');
      j.inspection = pick.i;   // shown for this one report only; put straight back, nothing saved
      var r;
      try { r = sv0.call(this, jobId); } finally { busy = false; if (had) j.inspection = real; else delete j.inspection; O.sheetStep = null; }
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
      try { oldMot(j); } catch (e) { console.warn('motsteps old', e); }
      if (j && WS.isMotJob && WS.isMotJob(j)) {
        var h = document.querySelector('.modal .mh h2'), n = WS.motStepOf(j), done = (j.motSteps || []).length;
        var fin = done >= 3 || (n === 3 && j.inspection && j.inspection.lockedAt);
        if (h && !h.querySelector('.mot-step-pill')) h.insertAdjacentHTML('beforeend', ' <span class="pill ' + (fin ? 'ok' : 'go') + ' mot-step-pill">' + (fin ? 'all 3 MOT steps done' : 'MOT step ' + n + ' of 3: ' + esc(WS.MOT_STEPS[n - 1].name)) + '</span>');
        /* one job card, the time on each step (8 Dec) */
        var mb = document.querySelector('.modal .mb');
        if (mb && WS.motTimesText && !document.getElementById('motTimes')) mb.insertAdjacentHTML('afterbegin', '<div class="note mot-times" id="motTimes"><div class="mot-big">' + (fin ? 'MOT: all 3 steps done' : 'MOT step ' + n + ' of 3: ' + esc(WS.MOT_STEPS[n - 1].name)) + '</div><b>MOT, one job card in three steps.</b> Time clocked on each: ' + esc(WS.motTimesText(j)) +
          (fin ? '' : '<div id="motQcWhere" style="font-size:16px;font-weight:800;margin-top:6px">The QC is Step 3: Final checks, on the technician\'s iPad' + (n < 3 ? ', after step ' + n + ' is signed off.' : ', now.') + '</div>') + '</div>');
      }
      return r;
    };
  }
  /* An old MOT prep / MOT inspection job (Lily 56392): where the QC is, and Start the QC (forms.js WS.motMakeOne) */
  function who() { var u = WS.me && WS.me(); return (u && (u.first ? (u.first + ' ' + (u.last || '')).trim() : u.username)) || 'Office'; }
  function oldMot(j) {
    if (!WS.motOld || !WS.motOld(j) || document.getElementById('motOld')) return;
    var mb = document.querySelector('.modal .mb'); if (!mb) return;
    var qc = WS.motOldQc(j);
    mb.insertAdjacentHTML('afterbegin', '<div class="note mot-times" id="motOld" style="border-left:5px solid var(--warn)"><div class="mot-big">Where is the MOT QC?</div>' +
      (qc ? '<div style="font-size:16px;font-weight:700">The MOT QC for this lorry is its own job: ' + esc(qc.no) + '.</div>'
        : '<div style="font-size:16px;font-weight:700;margin-bottom:8px">' + esc(WS.motOldText(j)) + '</div>' +
          '<button type="button" class="btn" id="motOldGo" style="font-size:17px;font-weight:800">Start the QC (final checks)</button>') + '</div>');
    var b = document.getElementById('motOldGo'); if (!b) return;
    b.onclick = function () {
      var jj = WS.job(j.id); if (!jj) return;
      if (!confirm('Start the QC on ' + jj.no + '?\n\n' + WS.motOldText(jj))) return;
      var n = WS.motMakeOne(jj, who()); if (!n) return;
      WS.toast(jj.no + ' is one MOT job, step ' + n + ' of 3: ' + WS.MOT_STEPS[n - 1].name + '.', 'ok');
      O.jobCard(jj.id);
    };
  }
  /* the board, Live view and day planner: an MOT job card says which step it is on */
  function decorate() {
    var view = document.getElementById('view'); if (!view || !WS.isMotJob) return;
    view.querySelectorAll('[data-job]').forEach(function (el) {
      var j = WS.job(el.dataset.job); if (!j || !WS.isMotJob(j) || j.status === 'done' || el.querySelector('.mot-chip')) return;
      var t = document.createElement('span'); t.className = 'chip mot-chip'; t.textContent = WS.jobChip(j);
      (el.querySelector('.t3') || el.querySelector('.r2') || el).appendChild(t);   // with the job's details: planner .t3, Live and bay cards .r2
    });
  }
  var r0 = O.render;
  if (r0) O.render = WS.rerender = function () { var r = r0.apply(this, arguments); try { decorate(); } catch (e) { console.warn('motsteps', e); } return r; };
  var boot0 = O.boot;
  O.boot = function () { install(); return boot0.apply(this, arguments); };
})();
