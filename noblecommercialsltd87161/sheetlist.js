/* Inspection reports: every signed sheet (PMI, MOT, Pre MOT, MOT QC, services) and every document on a vehicle file, in
   one list, filtered by registration, customer, kind and dates, so the office can hand one over weeks later (George,
   1 Dec). Open shows the report with both signatures; Send to customer is there once the control room has signed.
   A screen under Fleet. Loaded before office3.js. */
(function () {
  var $ = WS.$, esc = WS.esc, O = WS.O, S = O.SCREENS, W = O.WIRE;
  var F = O.sheetFilter = O.sheetFilter || { reg: '', op: '', kind: '', from: '', to: '' };
  var at = O.NAV.map(function (n) { return n.id; }).indexOf('compliance');
  O.NAV.splice(at >= 0 ? at + 1 : O.NAV.length, 0, { id: 'sheets', name: 'Inspection reports', icon: '▤' });
  var shown = [];
  function norm(s) { return String(s || '').toUpperCase().replace(/[^A-Z0-9]/g, ''); }
  function kindOf(i) { var n = String(i.formName || '').toLowerCase(); return /mot/.test(n) ? 'MOT' : /service/.test(n) ? 'Service' : 'Safety inspection'; }
  function rows() {
    var out = [];
    WS.state.jobs.forEach(function (j) {   // every signed sheet: the MOT steps kept on the job too (Lily, 10 Dec)
      (WS.signedSheets ? WS.signedSheets(j) : j.inspection && j.inspection.lockedAt ? [{ ins: j.inspection, step: null }] : []).forEach(function (x) {
        var i = x.ins;
        out.push({ kind: kindOf(i), name: (i.formName || 'Safety inspection') + (x.step ? ' (MOT step ' + x.step + ')' : ''), step: x.step, date: String(i.header && i.header.date || j.date || '').slice(0, 10), vehicleId: j.vehicleId, operatorId: j.operatorId, jobId: j.id, no: j.no, nr: !!i.notRoadworthy, two: !!(WS.reportControlOf ? WS.reportControlOf(j, i) : WS.reportControl && WS.reportControl(j)) });
      });
    });
    WS.state.vehicles.forEach(function (v) {
      (v.docs || []).forEach(function (d, k) { if (!d || d.removed) return; out.push({ kind: 'Document', name: (d.kind ? d.kind + ': ' : '') + (d.name || 'Document'), date: String(d.date || d.at || '').slice(0, 10), vehicleId: v.id, operatorId: v.operatorId, doc: d, docKey: v.id + '|' + k }); });
    });
    // documents added on a job (brake test reports, certificates) are on the vehicle too (Lily, 4 Dec)
    WS.state.jobs.forEach(function (j) {
      (j.docs || []).forEach(function (d) { if (!d || d.removed) return; out.push({ kind: 'Document', name: (d.kind ? d.kind + ': ' : '') + (d.name || 'Document'), date: String(d.date || d.at || '').slice(0, 10), vehicleId: j.vehicleId, operatorId: j.operatorId, doc: d, no: j.no }); });
    });
    return out.sort(function (a, b) { return b.date.localeCompare(a.date); });
  }
  function match(r) {
    var v = WS.vehicle(r.vehicleId) || {};
    if (F.reg && norm(v.reg).indexOf(norm(F.reg)) < 0 && norm(v.fleetNo).indexOf(norm(F.reg)) < 0) return false;
    if (F.op && r.operatorId !== F.op) return false;
    if (F.kind && r.kind !== F.kind) return false;
    if (F.from && r.date < F.from) return false;
    if (F.to && r.date > F.to) return false;
    return true;
  }
  S.sheets = function () {
    var all = rows(), list = all.filter(match);
    shown = list;
    var ops = WS.state.operators.slice().sort(function (a, b) { return a.name.localeCompare(b.name); });
    return O.head('Inspection reports', 'Every signed sheet and every document on a vehicle or a job. Find one by registration or customer and send it on.') +
      '<div class="card tight"><div class="row">' +
      '<label class="f"><span class="lb">Registration</span><input class="in" id="slReg" value="' + esc(F.reg) + '" placeholder="Any" autocomplete="off" spellcheck="false"></label>' +
      '<label class="f"><span class="lb">Customer</span><select class="in" id="slOp"><option value="">Any customer</option>' + ops.map(function (o) { return '<option value="' + esc(o.id) + '"' + (o.id === F.op ? ' selected' : '') + '>' + esc(o.name) + '</option>'; }).join('') + '</select></label>' +
      '<label class="f"><span class="lb">Kind</span><select class="in" id="slKind">' + [['', 'All'], ['Safety inspection', 'Safety inspections (PMI)'], ['MOT', 'MOT'], ['Service', 'Services'], ['Document', 'Documents']].map(function (k) { return '<option value="' + k[0] + '"' + (k[0] === F.kind ? ' selected' : '') + '>' + k[1] + '</option>'; }).join('') + '</select></label>' +
      '<label class="f"><span class="lb">From</span><input class="in" type="date" id="slFrom" value="' + esc(F.from) + '"></label>' +
      '<label class="f"><span class="lb">To</span><input class="in" type="date" id="slTo" value="' + esc(F.to) + '"></label></div>' +
      '<div class="inline" style="gap:8px"><span class="muted sm">' + list.length + ' of ' + all.length + '</span>' + (F.reg || F.op || F.kind || F.from || F.to ? '<button type="button" class="btn alt sm" id="slClear">Clear the filters</button>' : '') + '</div></div>' +
      '<div class="card"><div class="tablewrap"><table class="tbl fitsm"><thead><tr><th>Date</th><th>Registration</th><th class="hide-sm">Customer</th><th>Report</th><th></th></tr></thead><tbody>' +
      (list.length ? list.slice(0, 300).map(function (r) {
        var v = WS.vehicle(r.vehicleId) || {}, o = WS.operator(r.operatorId) || {};
        return '<tr><td>' + esc(r.date ? WS.dateUK(r.date) : '') + (r.jobId && window.isoWeekLabel && isoWeekLabel(r.date) ? '<div class="muted sm wk" style="white-space:nowrap">' + esc(isoWeekLabel(r.date)) + '</div>' : '') + '</td><td class="b">' + esc(v.reg || '') + '<div class="only-sm muted sm">' + esc(o.name || '') + '</div></td><td class="hide-sm">' + esc(o.name || '') + '</td>' +
          '<td>' + esc(r.name) + (r.no ? '<div class="muted sm">' + esc(r.no) + '</div>' : '') + (r.jobId ? '<div>' + (r.nr ? O.pill('NOT roadworthy', 'bad') + ' ' : '') + O.pill(r.two ? 'signed off twice' : 'waiting for the control room', r.two ? 'ok' : 'warn') + '</div>' : '') + '</td>' +
          '<td class="num">' + (r.jobId ? '<button class="btn alt sm" data-slopen="' + esc(r.jobId) + '"' + (r.step ? ' data-slstep="' + r.step + '"' : '') + '>Open</button>' : (r.doc && r.doc.path ? '<button class="btn alt sm" data-sldoc="' + list.indexOf(r) + '">Open</button> <button class="btn sm" data-sldl="' + list.indexOf(r) + '">Download</button>' : r.doc && r.doc.url ? '<a class="btn alt sm" href="' + esc(r.doc.url) + '" target="_blank" rel="noopener">Open</a>' : '<button class="btn alt sm" data-slveh="' + esc(r.vehicleId) + '">Vehicle file</button>')) + '</td></tr>';
      }).join('') : '<tr><td colspan="5">' + O.empty(all.length ? 'Nothing matches those filters.' : 'No signed reports yet. They show here once a fitter signs a sheet off.') + '</td></tr>') +
      '</tbody></table></div>' + (list.length > 300 ? '<div class="hint">Showing the newest 300. Narrow it down with the filters.</div>' : '') + '</div>';
  };
  W.sheets = function () {
    var re = function () { O.render(); };
    var t = null;
    $('slReg').oninput = function () { F.reg = this.value; clearTimeout(t); var el = this, pos = el.selectionStart; t = setTimeout(function () { re(); var n = $('slReg'); if (n) { n.focus(); try { n.setSelectionRange(pos, pos); } catch (e) { } } }, 350); };
    $('slOp').onchange = function () { F.op = this.value; re(); };
    $('slKind').onchange = function () { F.kind = this.value; re(); };
    $('slFrom').onchange = function () { F.from = this.value; re(); };
    $('slTo').onchange = function () { F.to = this.value; re(); };
    if ($('slClear')) $('slClear').onclick = function () { F.reg = F.op = F.kind = F.from = F.to = ''; re(); };
    document.querySelectorAll('[data-slopen]').forEach(function (b) { b.onclick = function () { O.sheetView(b.dataset.slopen, b.dataset.slstep ? +b.dataset.slstep : undefined); }; });
    document.querySelectorAll('[data-slveh]').forEach(function (b) { b.onclick = function () { O.vehicleFile(b.dataset.slveh); }; });
    document.querySelectorAll('[data-sldl]').forEach(function (b) { b.onclick = function () { var r = shown[+b.dataset.sldl], v = r && WS.vehicle(r.vehicleId); if (r && r.doc && WS.downloadDoc) WS.downloadDoc(r.doc, v ? v.reg || v.fleetNo : ''); }; });
    document.querySelectorAll('[data-sldoc]').forEach(function (b) { b.onclick = function () { var r = shown[+b.dataset.sldoc]; if (r && r.doc) (WS.openAnyDoc || WS.openJobDoc)(r.doc); }; });
  };
})();
