/* Inspection reports: signed off at two points, then sent to the customer (1 Dec).
   1. The technician signs the sheet in the fitter app (that locks it).
   2. The control room signs it off in the office: Control room sign-off on the sheet (name, date and time).
      A QC sign-off on the job counts as the control room if nobody has signed the sheet itself.
   The report (the sheet view and its print) shows both signatures. Once the control room has signed, Send to customer
   prints it (save as PDF) and opens your own email to the operator with a short message; nothing is sent by the system.
   Signed reports are listed on the vehicle file. Installed as the app starts. */
(function () {
  var $ = WS.$, esc = WS.esc, O = WS.O;
  function me() { var u = WS.me && WS.me(); return u ? ((u.first || '') + ' ' + (u.last || '')).trim() || u.username : 'Office'; }
  /* every signed sheet of a job, oldest step first: the MOT steps kept in j.motSteps and the sheet in hand (once signed).
     { ins, step } (step: the MOT step, or null). Inspection reports, the vehicle record and the portal list them all. */
  WS.signedSheets = function (j) {
    if (!j) return [];
    var cur = j.inspection, n = cur && WS.isMotJob && WS.isMotJob(j) && WS.motStepOf ? WS.motStepOf(j) : null, by = {}, out = [];
    (j.motSteps || []).forEach(function (x) { if (x && x.inspection && x.inspection.lockedAt && x.inspection !== cur && !(cur && cur.lockedAt && x.step === n)) by[x.step] = x.inspection; });
    Object.keys(by).sort(function (a, b) { return a - b; }).forEach(function (k) { out.push({ ins: by[k], step: +k }); });
    if (cur && cur.lockedAt) out.push({ ins: cur, step: (j.motSteps || []).length ? n : null });
    return out;
  };
  /* the control room's signature on one sheet (a step sheet, or the sheet in hand) */
  WS.reportControlOf = function (j, ins) {
    if (!ins) return null;
    if (ins.control && ins.control.name) return ins.control;
    return j && j.qc && j.qc.by ? { name: j.qc.by, at: j.qc.at, fromQc: true } : null;
  };
  WS.reportControl = function (j) {
    var ins = j && j.inspection; if (!ins) return null;
    if (ins.control && ins.control.name) return ins.control;
    return j.qc && j.qc.by ? { name: j.qc.by, at: j.qc.at, fromQc: true } : null;
  };
  /* tyre depths and brake pads, one row per axle (George's sketch: NS | OS, twins as two boxes with a slash).
     Axle kinds: steer (single wheels), twin (drive or trailing, inner and outer), single (single wheels, not steering).
     Kept on the sheet (i.axles) and the layout on the vehicle (v.axleLayout) so it is set next time.
     Tread under 1mm is red (illegal on an HGV), under 3mm amber; pads under 2mm red, under 3mm amber. */
  WS.AXLE_KINDS = [['steer', 'Steer'], ['twin', 'Twin'], ['single', 'Single'], ['rearsteer', 'Rear steer'], ['lift', 'Lift or tag']];   // Twin: drive or trailing, inner and outer; the rest single wheels
  WS.axleDefault = function (v) {
    if (v && Array.isArray(v.axleLayout) && v.axleLayout.length) return v.axleLayout.slice();
    return WS.isTrailer && WS.isTrailer(v) ? ['single', 'single', 'single'] : ['steer', 'twin'];
  };
  WS.axleBlank = function (t) { return { t: t, ns: t === 'twin' ? ['', ''] : [''], os: t === 'twin' ? ['', ''] : [''], pns: '', pos: '' }; };
  WS.treadCls = function (x) { if (x === '' || x == null || isNaN(+x)) return ''; return +x < 1 ? 'bad' : +x < 3 ? 'warn' : 'ok'; };
  /* brake pads in mm (a gauge) or % (some scanners show what is left as a percentage on the dash; George, 8 Dec). The unit is
     kept per axle as a.pu = '%'; no pu is mm, so every reading taken before stays mm. Under 10% red, under 20% amber. */
  WS.padUnit = function (a) { return a && a.pu === '%' ? '%' : 'mm'; };
  WS.padCls = function (x, u) { if (x === '' || x == null || isNaN(+x)) return ''; if (u === '%') return +x < 10 ? 'bad' : +x < 20 ? 'warn' : 'ok'; return +x < 2 ? 'bad' : +x < 3 ? 'warn' : 'ok'; };
  WS.axleFlags = function (axles) {
    var red = 0, amber = 0;
    (axles || []).forEach(function (a) {
      a.ns.concat(a.os).forEach(function (x) { var c = WS.treadCls(x); if (c === 'bad') red++; if (c === 'warn') amber++; });
      [a.pns, a.pos].forEach(function (x) { var c = WS.padCls(x, WS.padUnit(a)); if (c === 'bad') red++; if (c === 'warn') amber++; });
    });
    return { red: red, amber: amber };
  };
  /* tyre pressures on the report (PSI), only when any were taken */
  function psiView(ins) {
    function pv(a, s) { var x = a.psi && a.psi[s]; return Array.isArray(x) ? x : []; }
    var any = ins.axles.some(function (a) { return pv(a, 'ns').concat(pv(a, 'os')).some(function (x) { return x !== '' && x != null; }); });
    if (!any) return '';
    function side(a, s) { if (a.na) return '<span class="muted">N/A</span>'; var x = pv(a, s), n = a.t === 'twin' ? 2 : 1, out = []; for (var k = 0; k < n; k++) out.push(x[k] === '' || x[k] == null ? '-' : esc(x[k])); return out.join(' / '); }
    return '<h3 style="margin:16px 0 8px">Tyre pressures (PSI)</h3><div class="tablewrap"><table class="tbl"><thead><tr><th>Axle</th><th>Nearside</th><th>Offside</th></tr></thead><tbody>' +
      ins.axles.map(function (a, ai) { return '<tr><td class="b">' + (ai + 1) + '</td><td>' + side(a, 'ns') + '</td><td>' + side(a, 'os') + '</td></tr>'; }).join('') + '</tbody></table></div>';
  }
  /* tyre size and DOT date on the report, only when any were typed; 10 years or older red */
  function tyreInfoView(ins) {
    function g(a, k, s) { var x = a[k] && a[k][s]; return Array.isArray(x) ? x : []; }
    var any = ins.axles.some(function (a) { return ['tsize', 'tdate'].some(function (k) { return g(a, k, 'ns').concat(g(a, k, 'os')).some(function (x) { return x !== '' && x != null; }); }); });
    if (!any) return '';
    var at = ins.header && ins.header.date, anySz = ins.axles.some(function (a) { return g(a, 'tsize', 'ns').concat(g(a, 'tsize', 'os')).some(function (x) { return x !== '' && x != null; }); });
    function cell(a, s) {
      if (a.na) return '<span class="muted">N/A</span>';
      var n = a.t === 'twin' ? 2 : 1, out = [];
      for (var k = 0; k < n; k++) {
        var sz = g(a, 'tsize', s)[k], dt = g(a, 'tdate', s)[k], t = WS.tyreDate ? WS.tyreDate(dt, at) : null;
        out.push((anySz ? (sz ? esc(sz) : '-') + ', ' : '') + (dt ? '<span class="ax-v ' + (t && t.bad ? 'bad' : t && t.warn ? 'warn' : '') + '">' + esc(dt) + (t ? ' (' + (t.age < 1 ? 'under 1 year' : t.age + (t.age === 1 ? ' year' : ' years')) + ')' : '') + '</span>' : '-'));
      }
      return out.join(' / ');
    }
    return '<h3 style="margin:16px 0 8px">' + (anySz ? 'Tyre size and date' : 'Tyre date (DOT code)') + '</h3><div class="tablewrap"><table class="tbl" id="rsTyreInfo"><thead><tr><th>Axle</th><th>Nearside</th><th>Offside</th></tr></thead><tbody>' +
      ins.axles.map(function (a, ai) { return '<tr><td class="b">' + (ai + 1) + '</td><td>' + cell(a, 'ns') + '</td><td>' + cell(a, 'os') + '</td></tr>'; }).join('') + '</tbody></table></div>' +
      '<div class="muted sm" style="margin-top:6px">' + (anySz ? 'Size, then the' : 'The') + ' DOT date code (week and year) with the tyre\'s age. Red: 10 years or older. Amber: 6 or older.</div>';
  }
  /* the tyre and brake pad grid on the report, read only */
  function axleView(ins) {
    if (!ins.axles || !ins.axles.length) return '';
    var kind = {}; WS.AXLE_KINDS.forEach(function (k) { kind[k[0]] = k[1]; });
    function val(x, cls, old, u) { var sfx = u === '%' ? '%' : ''; return (old != null ? '<span class="ax-v bad" style="text-decoration:line-through">' + esc(old) + sfx + '</span> to ' : '') + '<span class="ax-v ' + cls(x, u) + '">' + (x === '' || x == null ? '-' : esc(x) + sfx) + '</span>'; }
    var anyPct = ins.axles.some(function (a) { return WS.padUnit(a) === '%'; });
    function was(a, k) { return a.was && a.was[k] != null ? a.was[k] : null; }   // a red reading replaced: old to new
    function side(a, s) { return a.na ? '<span class="muted">N/A</span>' : a[s].map(function (x, k) { return val(x, WS.treadCls, was(a, s + k)); }).join(' / '); }
    var f = WS.axleFlags(ins.axles);
    return '<h3 style="margin:16px 0 8px">Tyre depths and brake pads (' + (anyPct ? 'mm or %' : 'mm') + ')</h3>' +
      (f.red ? '<div class="flagbox">' + f.red + ' reading' + (f.red > 1 ? 's' : '') + ' below the limit (tread under 1mm or pads under 2mm' + (anyPct ? ' or 10%' : '') + ').</div>' : '') +
      '<div class="tablewrap"><table class="tbl"><thead><tr><th>Axle</th><th>Tyres nearside</th><th>Tyres offside</th><th>Pads NS</th><th>Pads OS</th></tr></thead><tbody>' +
      ins.axles.map(function (a, ai) {
        return '<tr><td class="b">' + (ai + 1) + '<div class="muted sm">' + esc(kind[a.t] || a.t) + '</div></td><td>' + side(a, 'ns') + '</td><td>' + side(a, 'os') + '</td>' +
          (a.na || ins.padsNA ? '<td colspan="2" class="muted">' + (a.na ? 'N/A' : 'Drum brakes') + '</td></tr>' : '<td>' + val(a.pns, WS.padCls, was(a, 'pns'), WS.padUnit(a)) + '</td><td>' + val(a.pos, WS.padCls, was(a, 'pos'), WS.padUnit(a)) + '</td></tr>');
      }).join('') + '</tbody></table></div>' +
      psiView(ins) + tyreInfoView(ins) +
      (ins.axleNAReason ? '<div class="flagbox" style="margin-top:8px"><b>No tyre readings (every axle N/A):</b> ' + esc(ins.axleNAReason) + '</div>' : '') +
      '<div class="muted sm" style="margin-top:6px">Twins are shown outer / inner on the nearside and inner / outer on the offside. Red: tread under 1mm, pads under 2mm. Amber: under 3mm.' + (anyPct ? ' Pads marked % were read from a scanner as what is left: red under 10%, amber under 20%.' : '') + ' A struck through figure was replaced: old to new.</div>';
  }
  function sigBox(title, s, extra) {
    return '<div class="rs-box"><div class="muted sm">' + esc(title) + '</div>' +
      (s && s.name ? (s.sig ? '<img class="rs-sig" src="' + esc(s.sig) + '" alt="Signature of ' + esc(s.name) + '">' : '<div class="rs-sig rs-typed">' + esc(s.name) + '</div>') +
        '<div class="b">' + esc(s.name) + '</div><div class="muted sm">' + esc(WS.whenUK(s.at)) + (extra || '') + '</div>'
        : '<div class="rs-sig rs-none">Not signed yet</div>') + '</div>';
  }
  function sendIt(j, ins0) {
    var v = WS.vehicle(j.vehicleId), o = WS.operator(j.operatorId) || {}, ins = ins0 || j.inspection;
    var first = String(o.contact || '').split(' ')[0] || 'there', name = (ins.formName || 'Safety inspection'), reg = v ? v.reg : '';
    var body = 'Hi ' + first + ',\n\nPlease find attached the ' + name.toLowerCase() + ' report for ' + reg + ', carried out on ' + WS.dateUK(ins.header.date || j.date) +
      ' and signed off by our technician and control room.\n\nThanks,\n' + (WS.shortName ? WS.shortName(WS.state.settings.name) : WS.state.settings.name);
    WS.toast('Save the report as a PDF in the print box, then attach it to the email.', 'ok');
    setTimeout(function () {
      O.printModal();
      var subject = name + ' report: ' + reg;
      if (O.sendYourself) O.sendYourself(o, subject, body, null, 'Send the report to ' + (o.contact || o.name || 'the customer'));
      else location.href = 'mailto:' + encodeURIComponent(o.email || '') + '?subject=' + encodeURIComponent(subject) + '&body=' + encodeURIComponent(body);
      WS.audit(j, me(), 'Inspection report sent to the customer (by own email)');
      WS.save();
    }, 300);
  }
  O.sendReportOwn = sendIt;
  function controlSign(j, ins0, step) {
    var box = WS.el('div', 'paypin');
    box.innerHTML = '<div class="paypin-c" role="dialog" aria-modal="true" aria-label="Control room sign-off" style="max-width:400px">' +
      '<div class="b" style="font-size:16px;margin-bottom:6px">Control room sign-off</div>' +
      '<div class="muted sm" style="margin-bottom:10px">You have checked this report. Your name, the date and the time go on it as the second signature.</div>' +
      '<label class="f"><span class="lb">Your name</span><input class="in" id="rsName" value="' + esc(me()) + '"></label>' +
      '<div class="inline" style="gap:8px;justify-content:flex-end"><button class="btn alt" type="button" id="rsNo">Cancel</button><button class="btn" type="button" id="rsOk">Sign it off</button></div></div>';
    document.body.appendChild(box);
    $('rsNo').onclick = function () { box.remove(); };
    $('rsOk').onclick = function () {
      var n = $('rsName').value.trim();
      if (!n) { WS.toast('Type your name.', 'bad'); return; }
      var ins = ins0 || j.inspection; if (!ins) { box.remove(); return; }   // the sheet that was on screen (an MOT step sheet too)
      ins.control = { name: n, at: WS.nowStamp(), by: WS.me && WS.me() ? WS.me().username : '' };
      WS.audit(j, n, 'Inspection report' + (step ? ' (MOT step ' + step + ')' : '') + ' signed off by the control room');
      WS.save(); box.remove();
      WS.toast('Signed off. You can send it to the customer now.', 'ok');
      O.sheetView(j.id, step || undefined);
    };
  }

  function install() {
    var sv0 = O.sheetView;
    O.sheetView = function (jobId) {
      var r = sv0.apply(this, arguments), j = WS.job(jobId), ins = j && j.inspection;
      var mb = document.querySelector('.modal .mb'), mf = document.querySelector('.modal .mf');
      if (!ins || !mb || !mf || !ins.sign) return r;
      var c = WS.reportControl(j), signed = ins.sign.inspector && ins.sign.inspector.name;
      if (ins.brake && ins.brake.lowReason) mb.insertAdjacentHTML('beforeend', '<div class="flagbox" style="margin-top:12px"><b>Brakes below the legal minimum, signed off with a reason:</b> ' + esc(ins.brake.lowReason) + ' (' + esc(ins.brake.lowBy || '') + ', ' + esc(WS.whenUK(ins.brake.lowAt)) + ')</div>');
      if (WS.sheetHas ? WS.sheetHas(ins, 'tyres') : !(WS.leanSheet && WS.leanSheet(ins))) mb.insertAdjacentHTML('beforeend', axleView(ins));
      mb.insertAdjacentHTML('beforeend', '<div class="rs-sigs"><h3 style="margin:16px 0 8px">Signed off</h3><div class="rs-row">' +
        sigBox('1. Technician', ins.sign.inspector) + sigBox('2. Control room', c, c && c.fromQc ? ' (QC sign-off)' : '') + '</div></div>');
      if (!signed) return r;
      if (!c) mf.insertAdjacentHTML('afterbegin', '<button class="btn" id="rsSign">Control room sign-off</button>');
      else mf.insertAdjacentHTML('afterbegin', '<button class="btn" id="rsSend">Send to customer</button>');
      var step = O.sheetStep || null;   // an MOT step sheet on screen (motsteps.js): sign and send that one
      if ($('rsSign')) $('rsSign').onclick = function () { controlSign(j, ins, step); };
      /* Send to customer goes straight from the system with the PDF (sendcust.js, 22 Dec); the old way is still there in it */
      if ($('rsSend')) $('rsSend').onclick = function () { if (O.sendReport && window.WS.pdfFromEl) O.sendReport(j, ins, step); else sendIt(j, ins); };
      var sent = O.reportSentNote ? O.reportSentNote(j, step) : '';
      if (sent && $('rsSend')) mf.insertAdjacentHTML('afterbegin', '<span class="pill ok" id="rsSent" style="white-space:normal;max-width:420px">' + esc(sent) + '</span>');
      return r;
    };
    var vf0 = O.vehicleFile;
    O.vehicleFile = function (id) {
      var r = vf0.apply(this, arguments), mb = document.querySelector('.modal .mb');
      if (!mb) return r;
      /* every signed sheet, MOT step sheets kept on the job included (10 Dec) */
      var hd = function (x) { return String((x.ins.header && x.ins.header.date) || x.j.date || ''); }, list = [];
      WS.state.jobs.forEach(function (j) { if (j.vehicleId === id) WS.signedSheets(j).forEach(function (x) { list.push({ j: j, ins: x.ins, step: x.step }); }); });
      list.sort(function (a, b) { return hd(b).localeCompare(hd(a)) || (b.step || 0) - (a.step || 0); });
      mb.insertAdjacentHTML('beforeend', '<h3 style="margin:16px 0 8px">Inspection reports</h3>' + (list.length ? '<div class="tablewrap"><table class="tbl"><tbody>' + list.map(function (x) {
        var j = x.j, c = WS.reportControlOf(j, x.ins);
        return '<tr><td class="b">' + esc(x.ins.formName || 'Safety inspection') + (x.step ? ' <span class="muted">(MOT step ' + x.step + ')</span>' : '') + '<div class="muted sm">' + esc(WS.dateUK(hd(x))) + (window.isoWeekLabel && isoWeekLabel(hd(x)) ? ' · ' + esc(isoWeekLabel(hd(x))) : '') + ' · ' + esc(j.no) + '</div></td>' +
          '<td>' + O.pill(c ? 'signed off twice' : 'waiting for the control room', c ? 'ok' : 'warn') + (O.reportSentNote && O.reportSentNote(j, x.step || null) ? '<div class="muted sm" data-rssent style="margin-top:4px">' + esc(O.reportSentNote(j, x.step || null)) + '</div>' : '') + '</td>' +
          '<td class="num"><button class="btn alt sm" data-rsopen="' + j.id + '"' + (x.step ? ' data-rsstep="' + x.step + '"' : '') + '>Open</button></td></tr>';
      }).join('') + '</tbody></table></div>' : '<div class="hint">No signed inspection reports for this vehicle yet.</div>'));
      mb.querySelectorAll('[data-rsopen]').forEach(function (b) { b.onclick = function () { O.closeModal(); O.sheetView(b.dataset.rsopen, b.dataset.rsstep ? +b.dataset.rsstep : undefined); }; });
      return r;
    };
  }
  var boot0 = O.boot;
  O.boot = function () { install(); return boot0.apply(this, arguments); };
})();
