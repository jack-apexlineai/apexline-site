/* More than one technician on a job (George's video 9f5eb576, 3 Dec: "we need a way to put multiple technicians on one job.
   I've got Ryan working on it, but I also want to get Will working on it"). On the job card, under Fitter: Also on it, with
   + Add a technician. Kept on the job as j.helpers (fitter ids). The job shows on their iPads too, marked with whose job it
   is (fitter.js); their clock ons go on the job like anyone's; the job stays with the first fitter, who signs it off. */
(function () {
  var $ = WS.$, esc = WS.esc, O = WS.O;
  var css = document.createElement('style');
  css.textContent = '.jhelp{display:flex;flex-wrap:wrap;gap:6px;align-items:center;margin-top:10px;font-size:13.5px}' +
    '.jhelp .chip{display:inline-flex;gap:6px;align-items:center}.jhelp .chip button{border:0;background:none;cursor:pointer;font-size:15px;line-height:1;color:var(--muted);padding:0 2px}' +
    '.jhelp select{max-width:220px}.jtaken{margin-top:10px;padding:10px 12px;border-left:5px solid var(--warn);background:var(--warnbg,#fff6e5);font-size:17px;font-weight:800;border-radius:6px}' +
    '.jtaken span{display:block;font-size:15px;font-weight:700;margin-top:2px}';
  document.head.appendChild(css);
  function who() { var u = WS.me && WS.me(); return (u && (u.first || u.name)) || 'Office'; }
  function fitters() { return (WS.state.settings.fitters || []).filter(function (f) { return (f.role || '') !== 'Driver' && !f.inactive; }); }
  WS.jobHelpers = function (j) { return (j && j.helpers || []).filter(function (id) { return id !== j.fitterId && WS.fitter(id); }); };
  function dress(id) {
    var j = WS.job(id), sel = document.querySelector('.modal #jFit'); if (!j || !sel || document.getElementById('jHelp')) return;
    var open = j.status !== 'done' && j.status !== 'cancelled', hs = WS.jobHelpers(j);
    var pool = fitters().filter(function (f) { return f.id !== j.fitterId && hs.indexOf(f.id) < 0; });
    var html = '<div class="jhelp" id="jHelp"><span class="muted">Also on it:</span>' +
      (hs.length ? hs.map(function (fid) { var f = WS.fitter(fid); return '<span class="chip">' + esc(f.name) + (open ? '<button type="button" data-jhrm="' + esc(fid) + '" aria-label="Take ' + esc(f.name) + ' off this job">&times;</button>' : '') + '</span>'; }).join('') : '<span class="muted">nobody else</span>') +
      (open && j.fitterId && pool.length ? '<select class="in" id="jHelpAdd"><option value="">+ Add a technician</option>' + pool.map(function (f) { return '<option value="' + esc(f.id) + '">' + esc(f.name) + '</option>'; }).join('') + '</select>' : '') +
      (open && !j.fitterId ? '<span class="muted sm">Pick the fitter first, then add who is helping.</span>' : '') + '</div>';
    /* Find a job on the iPad (8 Dec): who took it and when, big, where the fitter is picked */
    var tk = j.taken;
    if (tk && tk.by) html = '<div class="jtaken" id="jTaken">Taken on the iPad by ' + esc(tk.by) + ', ' + esc(WS.dayName(String(tk.at).slice(0, 10))) + ' ' + esc(String(tk.at).slice(11, 16)) +
      '<span>' + (tk.fromName && tk.fromFid !== tk.fid ? 'It was ' + esc(tk.fromName) + '\'s' : 'No one was on it') + (tk.fromDate ? ', booked for ' + esc(WS.dayName(tk.fromDate)) : '') + '</span></div>' + html;
    var row = sel.closest('.row'); (row || sel.closest('label')).insertAdjacentHTML('afterend', html);
    if ($('jHelpAdd')) $('jHelpAdd').onchange = function () {
      var fid = this.value, f = WS.fitter(fid); if (!f) return;
      j.helpers = WS.jobHelpers(j).concat([fid]);
      WS.audit(j, who(), f.name + ' added to the job, helping ' + ((WS.fitter(j.fitterId) || {}).name || ''));
      WS.save(); WS.toast(f.name + ' is on ' + ((WS.vehicle(j.vehicleId) || {}).reg || 'the job') + ' too. It is on his iPad.', 'ok');
      O.jobCard(j.id);
    };
    document.querySelectorAll('.modal [data-jhrm]').forEach(function (b) {
      b.onclick = function () {
        var fid = b.dataset.jhrm, f = WS.fitter(fid);
        j.helpers = WS.jobHelpers(j).filter(function (x) { return x !== fid; });
        WS.audit(j, who(), (f ? f.name : 'A technician') + ' taken off the job (helping)');
        WS.save(); O.jobCard(j.id);
      };
    });
  }
  function install() {
    var jc0 = O.jobCard;
    if (jc0) O.jobCard = function (id) { var r = jc0.apply(this, arguments); try { dress(id); } catch (e) { console.warn('jobhelpers', e); } return r; };
  }
  var boot0 = O.boot;
  O.boot = function () { install(); return boot0.apply(this, arguments); };
})();
