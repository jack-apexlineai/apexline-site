/* The inspection report as the customer sees it in the portal: the same report the office prints (office3.js O.sheetView and
   O.reportHead, reportsign.js axleView and sigBox, motsteps.js step tabs), drawn from the one signed sheet the server sends.
   The office one needs the whole office app loaded, so the portal has its own copy of the drawing here. Keep the two in step.
   Left out on purpose: the time clocked on the job and on each defect (the workshop's own business, not the customer's).
   Photos kept in the workshop's file store come out as <img data-psp="path">; the page fills them in (PortalSheet.fill).
   Shared by the live portal and the workshop demo. No customer names in here. */
(function (root) {
  var MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function pad(n) { return String(n).padStart(2, '0'); }
  function parse(d) { var p = String(d || '').slice(0, 10).split('-'); return new Date(+p[0], +p[1] - 1, +p[2]); }
  function ok(d) { return /^\d{4}-\d{2}-\d{2}/.test(String(d || '')); }
  function dateUK(d) { if (!d) return ''; if (!ok(d)) return String(d); var x = parse(d); return pad(x.getDate()) + ' ' + MON[x.getMonth()] + ' ' + x.getFullYear(); }
  function dateShort(d) { if (!ok(d)) return ''; var x = parse(d); return pad(x.getDate()) + ' ' + MON[x.getMonth()]; }
  /* the stamps are UK wall clock time with no zone ("2026-12-09T12:59:00"): read the time off the stamp, so a phone abroad shows the same */
  function timeUK(t) { var m = /T(\d{2}):(\d{2})/.exec(String(t || '')); return m ? m[1] + ':' + m[2] : ''; }
  function whenUK(t) { return t ? (dateShort(t) + ' ' + timeUK(t)).trim() : ''; }
  function arr(x) { return Array.isArray(x) ? x : []; }
  /* a finding the office marked sorted AFTER sign off (office3.js oRect, v165). The signed finding is shown exactly as it was;
     the mark sits beside it, as on the office's printed report */
  function oRect(x) {
    var m = x && x.officeRect; if (!m || typeof m !== 'object') return '';
    return '<div class="psorect"><b>Rectified by ' + esc(m.by || 'the workshop') + (m.at ? ', ' + esc(dateUK(String(m.at).slice(0, 10))) : '') + '</b>' +
      ' <span class="muted sm">(marked in the office after sign off)</span>' + (m.note ? '<div class="psorn">' + esc(m.note) + '</div>' : '') + '</div>';
  }
  function isImg(s) { return typeof s === 'string' && /^data:image\//.test(s); }

  var SYM_WORD = { ok: 'Serviceable', D: 'Defect', A: 'Advisory', 'N/A': 'Not applicable' };
  function sym(state) {
    var k = state === 'D' || state === 'A' || state === 'N/A' ? state : 'ok';
    var look = { ok: ['✓', '#1f8a4c', '#e7f6ee'], D: ['✗', '#c62828', '#fdecec'], A: ['!', '#b26a00', '#fff4e0'], 'N/A': ['N/A', '#5f6b7a', '#eef1f5'] }[k];
    return '<span class="sym" role="img" aria-label="' + SYM_WORD[k] + '" title="' + SYM_WORD[k] + '" style="display:inline-flex;align-items:center;justify-content:center;flex:0 0 auto;min-width:26px;height:26px;padding:0 4px;border-radius:7px;' +
      'font-weight:800;font-size:' + (k === 'N/A' ? '11px' : '16px') + ';line-height:1;color:' + look[1] + ';background:' + look[2] + ';border:1.5px solid ' + look[1] + ';-webkit-print-color-adjust:exact;print-color-adjust:exact">' + look[0] + '</span>';
  }
  function leanSheet(i) { return !!i && (i.formId === 'pre_mot' || /^pre mot( checks)?$/i.test(String(i.formName || '').trim())); }
  // a sheet started without the tyre grid or the tacho (a service, 23 Dec) shows neither (the office's own rule: forms.js WS.sheetHas)
  function noPart(i, k) { return leanSheet(i) || !!(i && i.parts && i.parts[k] === false); }
  function tyreDate(raw, at) {
    var t = String(raw == null ? '' : raw).replace(/\s/g, '');
    if (t === '' || !/^\d{4}$/.test(t)) return null;
    var wk = +t.slice(0, 2), yr = 2000 + +t.slice(2);
    if (wk < 1 || wk > 53) return null;
    var d = at && ok(at) ? new Date(String(at).slice(0, 10) + 'T12:00:00') : new Date(), made = new Date(yr, 0, 1 + (wk - 1) * 7);
    if (made > d) return null;
    var age = Math.floor((d - made) / (365.25 * 86400000));
    return { age: age, bad: age >= 10, warn: age >= 6 && age < 10 };
  }

  /* a photo: inline, or from the file store (filled in by the page), or one still on its way from the iPad */
  function photo(p, alt, cls, style) {
    if (isImg(p)) return '<img class="' + (cls || 'thumb') + '" src="' + esc(p) + '" alt="' + esc(alt) + '"' + (style ? ' style="' + style + '"' : '') + '>';
    if (p && p.kind === 'video' && p.path) return '<a class="psvid" data-psv="' + esc(p.path) + '" target="_blank" rel="noopener">Play the video</a>';
    if (p && p.path) return '<img class="' + (cls || 'thumb') + '" data-psp="' + esc(p.path) + '" alt="' + esc(alt) + '"' + (style ? ' style="' + style + '"' : '') + '>';
    if (p && p.q) return '<span class="muted sm psq">' + (p.kind === 'video' ? 'Video' : 'Photo') + ' still on its way from the workshop</span>';
    return '';
  }
  function photosOf(d, alt) {
    var out = (d.photo ? photo(d.photo, alt) : '') + arr(d.photos).concat(arr(d.videos)).map(function (p) { return photo(p, alt); }).join('');
    return out ? '<div class="psph">' + out + '</div>' : '';
  }

  /* tyre depths and brake pads (reportsign.js) */
  var AXLE = { steer: 'Steer', twin: 'Twin', single: 'Single', rearsteer: 'Rear steer', lift: 'Lift or tag' };
  function treadCls(x) { if (x === '' || x == null || isNaN(+x)) return ''; return +x < 1 ? 'bad' : +x < 3 ? 'warn' : 'ok'; }
  function padUnit(a) { return a && a.pu === '%' ? '%' : 'mm'; }
  function padCls(x, u) { if (x === '' || x == null || isNaN(+x)) return ''; if (u === '%') return +x < 10 ? 'bad' : +x < 20 ? 'warn' : 'ok'; return +x < 2 ? 'bad' : +x < 3 ? 'warn' : 'ok'; }
  function axleFlags(axles) {
    var red = 0;
    arr(axles).forEach(function (a) {
      arr(a.ns).concat(arr(a.os)).forEach(function (x) { if (treadCls(x) === 'bad') red++; });
      [a.pns, a.pos].forEach(function (x) { if (padCls(x, padUnit(a)) === 'bad') red++; });
    });
    return red;
  }
  function psiView(ins) {
    function pv(a, s) { var x = a.psi && a.psi[s]; return Array.isArray(x) ? x : []; }
    if (!ins.axles.some(function (a) { return pv(a, 'ns').concat(pv(a, 'os')).some(function (x) { return x !== '' && x != null; }); })) return '';
    function side(a, s) { if (a.na) return '<span class="muted">N/A</span>'; var x = pv(a, s), n = a.t === 'twin' ? 2 : 1, out = []; for (var k = 0; k < n; k++) out.push(x[k] === '' || x[k] == null ? '-' : esc(x[k])); return out.join(' / '); }
    return '<h3 class="psh3">Tyre pressures (PSI)</h3><div class="tablewrap"><table class="tbl"><thead><tr><th>Axle</th><th>Nearside</th><th>Offside</th></tr></thead><tbody>' +
      ins.axles.map(function (a, ai) { return '<tr><td class="b">' + (ai + 1) + '</td><td>' + side(a, 'ns') + '</td><td>' + side(a, 'os') + '</td></tr>'; }).join('') + '</tbody></table></div>';
  }
  function tyreInfoView(ins) {
    function g(a, k, s) { var x = a[k] && a[k][s]; return Array.isArray(x) ? x : []; }
    if (!ins.axles.some(function (a) { return ['tsize', 'tdate'].some(function (k) { return g(a, k, 'ns').concat(g(a, k, 'os')).some(function (x) { return x !== '' && x != null; }); }); })) return '';
    var at = ins.header && ins.header.date, anySz = ins.axles.some(function (a) { return g(a, 'tsize', 'ns').concat(g(a, 'tsize', 'os')).some(function (x) { return x !== '' && x != null; }); });
    function cell(a, s) {
      if (a.na) return '<span class="muted">N/A</span>';
      var n = a.t === 'twin' ? 2 : 1, out = [];
      for (var k = 0; k < n; k++) {
        var sz = g(a, 'tsize', s)[k], dt = g(a, 'tdate', s)[k], t = tyreDate(dt, at);
        out.push((anySz ? (sz ? esc(sz) : '-') + ', ' : '') + (dt ? '<span class="ax-v ' + (t && t.bad ? 'bad' : t && t.warn ? 'warn' : '') + '">' + esc(dt) + (t ? ' (' + (t.age < 1 ? 'under 1 year' : t.age + (t.age === 1 ? ' year' : ' years')) + ')' : '') + '</span>' : '-'));
      }
      return out.join(' / ');
    }
    return '<h3 class="psh3">' + (anySz ? 'Tyre size and date' : 'Tyre date (DOT code)') + '</h3><div class="tablewrap"><table class="tbl"><thead><tr><th>Axle</th><th>Nearside</th><th>Offside</th></tr></thead><tbody>' +
      ins.axles.map(function (a, ai) { return '<tr><td class="b">' + (ai + 1) + '</td><td>' + cell(a, 'ns') + '</td><td>' + cell(a, 'os') + '</td></tr>'; }).join('') + '</tbody></table></div>' +
      '<div class="muted sm" style="margin-top:6px">' + (anySz ? 'Size, then the' : 'The') + ' DOT date code (week and year) with the tyre\'s age. Red: 10 years or older. Amber: 6 or older.</div>';
  }
  function axleView(ins) {
    if (!arr(ins.axles).length) return '';
    function val(x, cls, old, u) { var sfx = u === '%' ? '%' : ''; return (old != null ? '<span class="ax-v bad" style="text-decoration:line-through">' + esc(old) + sfx + '</span> to ' : '') + '<span class="ax-v ' + cls(x, u) + '">' + (x === '' || x == null ? '-' : esc(x) + sfx) + '</span>'; }
    var anyPct = ins.axles.some(function (a) { return padUnit(a) === '%'; });
    function was(a, k) { return a.was && a.was[k] != null ? a.was[k] : null; }
    function side(a, s) { return a.na ? '<span class="muted">N/A</span>' : arr(a[s]).map(function (x, k) { return val(x, treadCls, was(a, s + k)); }).join(' / '); }
    var red = axleFlags(ins.axles);
    return '<h3 class="psh3">Tyre depths and brake pads (' + (anyPct ? 'mm or %' : 'mm') + ')</h3>' +
      (red ? '<div class="flagbox">' + red + ' reading' + (red > 1 ? 's' : '') + ' below the limit (tread under 1mm or pads under 2mm' + (anyPct ? ' or 10%' : '') + ').</div>' : '') +
      '<div class="tablewrap"><table class="tbl"><thead><tr><th>Axle</th><th>Tyres nearside</th><th>Tyres offside</th><th>Pads NS</th><th>Pads OS</th></tr></thead><tbody>' +
      ins.axles.map(function (a, ai) {
        return '<tr><td class="b">' + (ai + 1) + '<div class="muted sm">' + esc(AXLE[a.t] || a.t || '') + '</div></td><td>' + side(a, 'ns') + '</td><td>' + side(a, 'os') + '</td>' +
          (a.na || ins.padsNA ? '<td colspan="2" class="muted">' + (a.na ? 'N/A' : 'Drum brakes') + '</td></tr>' : '<td>' + val(a.pns, padCls, was(a, 'pns'), padUnit(a)) + '</td><td>' + val(a.pos, padCls, was(a, 'pos'), padUnit(a)) + '</td></tr>');
      }).join('') + '</tbody></table></div>' +
      psiView(ins) + tyreInfoView(ins) +
      (ins.axleNAReason ? '<div class="flagbox" style="margin-top:8px"><b>No tyre readings (every axle N/A):</b> ' + esc(ins.axleNAReason) + '</div>' : '') +
      '<div class="muted sm" style="margin-top:6px">Twins are shown outer / inner on the nearside and inner / outer on the offside. Red: tread under 1mm, pads under 2mm. Amber: under 3mm.' + (anyPct ? ' Pads marked % were read from a scanner as what is left: red under 10%, amber under 20%.' : '') + ' A struck through figure was replaced: old to new.</div>';
  }
  function sigBox(title, s, extra) {
    return '<div class="rs-box"><div class="muted sm">' + esc(title) + '</div>' +
      (s && s.name ? (isImg(s.sig) ? '<img class="rs-sig" src="' + esc(s.sig) + '" alt="Signature of ' + esc(s.name) + '">' : '<div class="rs-sig rs-typed">' + esc(s.name) + '</div>') +
        '<div class="b">' + esc(s.name) + '</div><div class="muted sm">' + esc(whenUK(s.at)) + (extra || '') + '</div>'
        : '<div class="rs-sig rs-none">Not signed yet</div>') + '</div>';
  }
  function control(R) {
    var ins = R.inspection || {}, qc = R.job && R.job.qc;
    if (ins.control && ins.control.name) return ins.control;
    return qc && qc.by ? { name: qc.by, at: qc.at, fromQc: true } : null;
  }

  var MOT_STEPS = [{ n: 1, name: 'Pre MOT checks' }, { n: 2, name: 'MOT inspection' }, { n: 3, name: 'Final checks before the MOT' }];

  /* R: { job: {no, type, date, qc}, inspection, rectPhotos, vehicle: {reg, make, model, type, tachoCal}, firm: {name, address},
          workshop: {name, address, phone, email}, step, steps: [{key, n}] (the MOT step sheets of this job, when there are any), key } */
  function html(R) {
    var j = R.job || {}, ins = R.inspection || {}, v = R.vehicle || {}, o = R.firm || {}, w = R.workshop || {}, h = ins.header || {};
    var sign = ins.sign || {}, insp = sign.inspector || {}, dec = sign.declare || {}, secs = arr(ins.sections), brake = ins.brake, lean = leanSheet(ins);
    var defects = 0, advis = 0;
    /* every defect counts, a second one on the same item too, so the top agrees with each section and the list (the office counts items) */
    secs.forEach(function (s) { arr(s.items).forEach(function (i) { if (i.state === 'D') defects += 1 + arr(i.more).length; if (i.state === 'A') advis++; }); });
    var tacho = h.tachoNA ? 'No tachograph (N/A)' : h.tachoCal ? dateUK(h.tachoCal) + (h.tachoNext ? ', next due ' + dateUK(h.tachoNext) : '') : v.tachoCal ? dateUK(v.tachoCal) : 'Not recorded';
    var cell = function (k, val, wide) { return '<div class="rh-c' + (wide ? ' rh-w' : '') + '"><div class="muted sm">' + esc(k) + '</div><div class="b">' + val + '</div></div>'; };
    var steps = arr(R.steps);
    var c = control(R), nr = ins.notRoadworthy && typeof ins.notRoadworthy === 'object' ? ins.notRoadworthy : null;
    var nrt = ins.notRectified && typeof ins.notRectified === 'object' && arr(ins.notRectified.defects).length ? ins.notRectified : null;   // 16 Dec: defects not rectified, with why
    return '<div class="psheet">' + (nrt ? '<div class="pnotrect" style="border:2px solid #d92d20;background:#fde8e7;color:#7a1d16;border-radius:10px;padding:10px 12px;margin-bottom:12px;font-weight:700">Defects NOT rectified: ' + esc(arr(nrt.defects).join('; ')) + '.</div>' : '') +
      (steps.length ? '<div class="mot-tabs" role="tablist" aria-label="MOT steps">' + MOT_STEPS.map(function (s) {
        var has = steps.filter(function (x) { return x.n === s.n; })[0], on = has && has.key === R.key;
        return '<button type="button" role="tab" class="btn ' + (on ? '' : 'alt ') + 'sm' + (on ? ' on' : '') + '"' + (has ? ' data-pskey="' + has.key + '"' : ' disabled') + (on ? ' aria-selected="true"' : '') + '>' + s.n + '. ' + esc(s.name) + '</button>';
      }).join('') + '</div>' : '') +
      '<div class="rh"><div class="rh-top"><div><div class="rh-t">' + esc(ins.formName || 'Safety inspection') + ' report</div><div class="muted sm">' + esc(w.name || '') + (w.address ? ' · ' + esc(w.address) : '') + '</div></div>' +
      '<div class="rh-no">' + esc(j.no || '') + '</div></div><div class="rh-g">' +
      cell('Customer', esc(h.operator || o.name || '') + (o.address ? '<div class="muted sm" style="font-weight:400;white-space:pre-line">' + esc(o.address) + '</div>' : ''), true) +
      cell('Vehicle', '<span class="reg">' + esc(v.reg || '') + '</span><div class="muted sm" style="font-weight:400">' + esc(((v.make || '') + ' ' + (v.model || '')).trim() || v.type || '') + '</div>') +
      cell('Mileage', h.odometer ? esc((+h.odometer).toLocaleString('en-GB')) + ' km' : 'Not recorded') +
      (noPart(ins, 'tacho') ? '' : cell('Tacho calibration', esc(tacho))) +
      cell('Inspection date', esc(h.date ? dateUK(h.date) : 'Not recorded') + (root.isoWeekLabel && root.isoWeekLabel(h.date) ? ' <span class="wk">· ' + esc(root.isoWeekLabel(h.date)) + '</span>' : '')) +   // the ISO week the ministry goes by (17 Dec)
      cell('Job number', esc(j.no || '') + (R.step ? '<div class="muted sm" style="font-weight:400">MOT step ' + R.step + ' of 3</div>' : '')) +
      '</div></div>' +
      (nr
        ? '<div class="flagbox psbig"><b>Signed off and locked: NOT roadworthy.</b> Inspected by ' + esc(insp.name || '') + (insp.at ? ' at ' + esc(whenUK(insp.at)) : '') + '. ' +
          '<b>Defects outstanding: ' + esc(arr(nr.defects).join(', ')) + '. The vehicle was off the road.</b>' + (dec.name ? ' Signed by ' + esc(dec.name) + (dec.at ? ' at ' + esc(whenUK(dec.at)) : '') + '.' : '') +
          ' This record cannot be altered and is kept for 15 months.</div>'
        : '<div class="note psbig"><b>Signed off and locked.</b> Inspected by ' + esc(insp.name || '') + (insp.at ? ' at ' + esc(whenUK(insp.at)) : '') + '. ' +
          (dec.name ? 'Declared roadworthy by ' + esc(dec.name) + (dec.at ? ' at ' + esc(whenUK(dec.at)) : '') + '. ' : '') +
          'This record cannot be altered and is kept for 15 months.</div>') +
      (brake && brake.na ? '<div class="flagbox"><b>No brake test on this inspection.</b> ' + esc(brake.na.reason || '') + '<div class="muted sm">' + esc(brake.na.by || '') + (brake.na.at ? ', ' + esc(whenUK(brake.na.at)) : '') + '</div></div>' : '') +
      (brake && !brake.na && (brake.service != null || brake.secondary != null || brake.parking != null) ? '<div class="psbrake">' +
        [['Service brake', brake.service, '%'], ['Secondary', brake.secondary, '%'], ['Parking', brake.parking, '%']].map(function (b) {
          return '<div><div class="muted sm">' + b[0] + '</div><div class="b psbn">' + (b[1] === '' || b[1] == null ? '-' : String(b[1]).toUpperCase() === 'N/A' ? 'N/A' : esc(b[1]) + b[2]) + '</div></div>';
        }).join('') + '<div><div class="muted sm">Method</div><div class="b sm">' + esc([brake.method, brake.laden].filter(Boolean).join(', ') || 'Not recorded') + '</div></div></div>' : '') +
      (brake && (isImg(brake.photo) || (brake.photo && (brake.photo.path || brake.photo.q))) ? '<div class="psbp"><div class="muted sm">Brake test printout</div>' + photo(brake.photo, 'Brake test printout', 'psbpi') + '</div>' : '') +
      (brake && brake.lowReason ? '<div class="flagbox"><b>Brakes below the legal minimum, signed off with a reason:</b> ' + esc(brake.lowReason) + ' (' + esc(brake.lowBy || '') + (brake.lowAt ? ', ' + esc(whenUK(brake.lowAt)) : '') + ')</div>' : '') +
      (ins.retorque && ins.retorque.done ? '<div class="hint" style="margin-bottom:12px">Wheel re torque recorded at ' + esc((+ins.retorque.km || 0).toLocaleString('en-GB')) + ' km' + (ins.retorque.nm ? ' to ' + esc(ins.retorque.nm) + ' Nm' : '') + (ins.retorque.at ? ' on ' + esc(dateUK(ins.retorque.at)) : '') + '.</div>' : '') +
      '<div class="symkey"><b>Key</b>' + ['ok', 'D', 'A', 'N/A'].map(function (k) { return '<span>' + sym(k) + esc(SYM_WORD[k]) + '</span>'; }).join('') + '</div>' +
      (defects ? '<div class="flagbox">' + defects + ' defect' + (defects > 1 ? 's' : '') + ' found and recorded below.</div>' : '') +
      (advis ? '<div class="hint" style="margin-bottom:10px">' + advis + ' advisor' + (advis > 1 ? 'ies' : 'y') + ' noted below.</div>' : '') +
      secs.filter(function (s) { return arr(s.items).length; }).map(function (sec) {
        var bad = arr(sec.items).reduce(function (n, i) { return n + (i.state === 'D' ? 1 + arr(i.more).length : 0); }, 0);
        return '<div class="isec"><div class="sh">' + esc(sec.name) + '<span class="cnt">' + (bad ? bad + ' defect' + (bad > 1 ? 's' : '') : 'all serviceable') + '</span></div>' +
          arr(sec.items).map(function (i) {
            return '<div class="iitem" data-sym="' + esc(i.state === 'D' || i.state === 'A' || i.state === 'N/A' ? i.state : 'ok') + '">' + sym(i.state) + '<div class="nm">' + esc(i.name) + '</div>' +
              (i.state === 'A' && (i.note || i.photo || arr(i.photos).length || arr(i.videos).length) ? '<div class="dnote psadv">' + esc(i.note || '') + photosOf(i, 'Advisory photo') + '</div>' : '') +
              (i.state === 'A' ? oRect(i) : '') +
              (i.state === 'D' ? [i].concat(arr(i.more)).map(function (d, k) {
                return '<div class="dnote"' + (k ? ' style="border-top:1px dashed var(--line);margin-top:8px;padding-top:8px"' : '') + '>' + (arr(i.more).length ? '<div class="muted sm">Defect ' + (k + 1) + '</div>' : '') +
                  '<b>' + esc(d.note || '') + '</b>' + photosOf(d, 'Defect photo') +
                  (d.rectBy && d.rectAt ? (d.fix ? '<div style="margin-top:4px">' + esc(d.fix) + '</div>' : '') + '<div class="muted sm" style="margin-top:4px">Rectified by ' + esc(d.rectBy) + ' on ' + esc(dateUK(d.rectAt)) + '</div>'
                    : '<div style="margin-top:4px;color:var(--bad);font-weight:700">' + (nr ? 'Not rectified: the vehicle was reported off the road' : 'Not rectified yet') + (d.officeRect ? ' when signed' : '') + '</div>' + oRect(d)) + '</div>';
              }).join('') : '') + '</div>';
          }).join('') + '</div>';
      }).join('') +
      (arr(R.rectPhotos).filter(function (p) { return p && (p.path || p.q); }).length ? '<div class="isec rectsec"><div class="sh">Rectification photos</div><div class="psph" style="padding:8px">' +
        arr(R.rectPhotos).map(function (p) { return photo(p, 'Rectification photo', 'psrp'); }).join('') + '</div></div>' : '') +
      (noPart(ins, 'tyres') ? '' : axleView(ins)) +
      '<div class="rs-sigs"><h3 class="psh3">Signed off</h3><div class="rs-row">' + sigBox('1. Technician', insp) + sigBox('2. Control room', c, c && c.fromQc ? ' (QC sign-off)' : '') + '</div></div>' +
      '<div class="muted sm psfoot">' + esc(w.name || '') + (w.phone ? ' · ' + esc(w.phone) : '') + (w.email ? ' · ' + esc(w.email) : '') + '</div>' +
      '</div>';
  }

  /* fill the file store photos and videos in a drawn report. url(path) gives a Promise of a short lived link, or '' */
  function fill(rootEl, url) {
    [].slice.call((rootEl || document).querySelectorAll('img[data-psp]:not([data-psok])')).forEach(function (im) {
      im.setAttribute('data-psok', '1');
      Promise.resolve(url(im.getAttribute('data-psp'))).then(function (u) {
        if (u) { im.src = u; return; }
        var s = document.createElement('span'); s.className = 'muted sm psq'; s.textContent = 'Photo kept at the workshop. Ask them for a copy.';
        if (im.parentNode) im.parentNode.replaceChild(s, im);
      }, function () { im.alt = 'Photo (needs signal)'; });
    });
    [].slice.call((rootEl || document).querySelectorAll('a[data-psv]:not([data-psok])')).forEach(function (a) {
      a.setAttribute('data-psok', '1');
      Promise.resolve(url(a.getAttribute('data-psv'))).then(function (u) { if (u) a.href = u; else a.textContent = 'Video kept at the workshop'; });
    });
  }
  /* wait (up to 6 seconds) for the photos so they are on the paper too, as the office print does */
  function whenLoaded(rootEl, done) {
    var t0 = Date.now();
    (function go() {
      var wait = [].slice.call(rootEl.querySelectorAll('img')).filter(function (im) { return !im.complete || !im.getAttribute('src'); });
      if (wait.length && Date.now() - t0 < 6000) { setTimeout(go, 150); return; }
      done();
    })();
  }
  /* the saved file's name: job, reg, report, date */
  function fileName(R) {
    var ins = R.inspection || {}, h = ins.header || {};
    var parts = [R.job && R.job.no, R.vehicle && R.vehicle.reg, ins.formName || 'Safety inspection', h.date ? dateUK(h.date) : ''];
    return parts.map(function (x) { return String(x || '').replace(/[\\/:*?"<>|]+/g, ' ').replace(/\s+/g, ' ').trim(); }).filter(Boolean).join(' ').slice(0, 120);
  }

  root.PortalSheet = { html: html, fill: fill, whenLoaded: whenLoaded, fileName: fileName, dateUK: dateUK, leanSheet: leanSheet, MOT_STEPS: MOT_STEPS };
})(typeof window !== 'undefined' ? window : this);
