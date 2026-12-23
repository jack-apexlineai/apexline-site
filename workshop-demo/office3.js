/* Office screens, part 3: the inspection sheet, invoices and Xero, stock and
   purchase orders, compliance, Earned Recognition, timesheets,
   reports and settings. Boots the app at the bottom. */
(function () {
  /* a brake figure on the sheet: 52%, N/A (no secondary on a trailer's printout, 11 Dec) or - when none was put in */
  function brakeFig(v) { return v === '' || v == null ? '-' : String(v).toUpperCase() === 'N/A' ? 'N/A' : String(v).replace(/[&<>"]/g, '') + '%'; }
  var $ = WS.$, esc = WS.esc, O = WS.O;
  var S = O.SCREENS, W = O.WIRE;
  var pill = O.pill, chip = O.chip, stat = O.stat, kpi = O.kpi, head = O.head, empty = O.empty;

  /* ============================ inspection sheet (read only) ============================ */
  /* the top of every inspection report, on screen and printed: who, what, when (the DVSA expects these on the record) */
  O.reportHead = function (j, ins) {
    var v = WS.vehicle(j.vehicleId) || {}, o = WS.operator(j.operatorId) || {}, h = ins.header || {}, st = WS.state.settings;
    var tacho = h.tachoNA ? 'No tachograph (N/A)' : h.tachoCal ? WS.dateUK(h.tachoCal) + (h.tachoNext ? ', next due ' + WS.dateUK(h.tachoNext) : '') : v.tachoCal ? WS.dateUK(v.tachoCal) : 'Not recorded';
    var cell = function (k, val, wide) { return '<div class="rh-c' + (wide ? ' rh-w' : '') + '"><div class="muted sm">' + esc(k) + '</div><div class="b">' + val + '</div></div>'; };
    return '<div class="rh"><div class="rh-top"><div><div class="rh-t">' + esc(ins.formName || 'Safety inspection') + ' report</div><div class="muted sm">' + esc(st.name || '') + (st.address ? ' · ' + esc(st.address) : '') + '</div></div>' +
      '<div class="rh-no">' + esc(j.no || '') + '</div></div><div class="rh-g">' +
      cell('Customer', esc(h.operator || o.name || '') + (o.address ? '<div class="muted sm" style="font-weight:400;white-space:pre-line">' + esc(o.address) + '</div>' : ''), true) +
      cell('Vehicle', '<span class="reg">' + esc(v.reg || '') + '</span>' + '<div class="muted sm" style="font-weight:400">' + esc(((v.make || '') + ' ' + (v.model || '')).trim() || v.type || '') + '</div>') +
      cell('Mileage', h.odometer ? (+h.odometer).toLocaleString('en-GB') + ' km' : 'Not recorded') +
      ((WS.sheetHas ? WS.sheetHas(ins, 'tacho') : !(WS.leanSheet && WS.leanSheet(ins))) ? cell('Tacho calibration', esc(tacho)) : '') +
      cell('Inspection date', esc(h.date ? WS.dateUK(h.date) : 'Not recorded') + (window.isoWeekLabel && isoWeekLabel(h.date) ? ' <span class="wk">· ' + esc(isoWeekLabel(h.date)) + '</span>' : '')) +   // the ISO week the ministry goes by (17 Dec)
      cell('Job number', esc(j.no || '')) +
      '</div></div>';
  };
  /* the time spent on each defect (4 Dec, the office: "it was rectified by him but it doesn't give you the time that they spent
     on that job"): the clock on stretches the technician started on that defect, by who, on screen and on the printout, and the
     whole job's clocked time at the top. Time on the job that was not started on a defect is in the job total, not the defect. */
  O.defectTimeHtml = function (j, sec, it, d, k) {
    var t = (j && j.tasks || []).filter(function (x) { return x.sd && x.sec === sec.id && x.item === it.name && (k ? x.dk === d.id : !x.dk); })[0];
    var by = {}, tot = 0, now = Date.now();
    if (t) (j.clockOns || []).forEach(function (c) {
      if (c.task !== t.id) return;
      var s = new Date(c.start).getTime(), e = c.end ? new Date(c.end).getTime() : now; if (!(e > s)) return;
      var h = (e - s) / 3600000, f = WS.fitter(c.fitterId), n = f ? f.name : 'Someone';
      by[n] = (by[n] || 0) + h; tot += h;
    });
    var names = Object.keys(by);
    return '<div class="muted sm dtime" style="margin-top:2px">' + (tot > 0
      ? 'Time on this defect: <b>' + esc(WS.dur(tot)) + '</b>' + (names.length > 1 || (names[0] && names[0] !== d.rectBy) ? ' (' + names.map(function (n) { return esc(n) + ' ' + esc(WS.dur(by[n])); }).join(', ') + ')' : '')
      : 'No time clocked on this defect itself (it went on the job)') + '</div>';
  };
  O.jobTimeHtml = function (j) {
    var by = {}, tot = 0, now = Date.now();
    (j && j.clockOns || []).forEach(function (c) {
      var s = new Date(c.start).getTime(), e = c.end ? new Date(c.end).getTime() : now; if (!(e > s)) return;
      var h = (e - s) / 3600000, f = WS.fitter(c.fitterId), n = f ? f.name : 'Someone';
      by[n] = (by[n] || 0) + h; tot += h;
    });
    var names = Object.keys(by).sort(function (a, b) { return by[b] - by[a]; });
    return '<div class="hint jtime" style="margin-bottom:10px">Time clocked on this job: <b>' + esc(WS.dur(tot)) + '</b>' + (names.length ? ' (' + names.map(function (n) { return esc(n) + ' ' + esc(WS.dur(by[n])); }).join(', ') + ')' : '') + '</div>';
  };
  O.sheetView = function (jobId) {
    var j = WS.job(jobId), v = WS.vehicle(j.vehicleId), o = WS.operator(j.operatorId);
    var ins = j.inspection;
    if (!ins) {
      O.modal('No inspection sheet yet',
        '<div class="hint">The fitter fills this in on the phone. Once it is signed off it locks and cannot be changed, which is what the DVSA asks for.</div>');
      return;
    }
    var defects = 0;
    var step0 = O.sheetStep || null;
    /* the office ticks a finding on a SIGNED sheet as sorted later, as on TruckFile (video 56601, 10 Dec). The signed finding
       stays exactly as it was: the mark is kept beside it (officeRect: who, when, an optional note), in the history too */
    var oRect = function (x, key) {
      var m = x.officeRect;
      if (m) return '<div class="orect-mark" style="margin-top:6px;padding:8px 10px;border-radius:9px;background:var(--soft);font-size:15px">' +
        '<b style="color:var(--ok, #157f3b)">Rectified by ' + esc(m.by) + ', ' + esc(WS.dateUK(String(m.at).slice(0, 10))) + '</b>' +
        ' <span class="muted sm">(marked in the office after sign off)</span>' + (m.note ? '<div style="margin-top:3px">' + esc(m.note) + '</div>' : '') +
        (ins.lockedAt ? ' <button type="button" class="btn alt sm noprint" data-orectx="' + key + '" style="margin-top:6px">Remove this mark</button>' : '') + '</div>';
      return ins.lockedAt ? '<div class="noprint" style="margin-top:8px" data-orectw="' + key + '"><button type="button" class="btn sm" data-orect="' + key + '" style="font-size:15px;font-weight:800">Mark as rectified</button></div>' : '';
    };
    /* off the road only when it really was: a sheet locked as NOT roadworthy, or (not locked yet) the vehicle marked off the road now */
    var offRoad = ins.lockedAt ? !!ins.notRoadworthy : !!(v && v.vor);
    ins.sections.forEach(function (s) { s.items.forEach(function (i) { if (i.state === 'D') defects++; }); });
    var body = O.reportHead(j, ins) +
      (ins.notRectified && (ins.notRectified.defects || []).length ? '<div class="flagbox" id="rNotRect" style="margin-bottom:14px;font-size:15px"><b>Defects NOT rectified:</b> ' + esc(ins.notRectified.defects.join('; ')) + '. Roadworthiness is not declared for these. Recorded by ' + esc(ins.notRectified.by) + '.</div>' : '') +
      (ins.notRoadworthy
        ? '<div class="flagbox" style="margin-bottom:14px"><b>Signed off and locked: NOT roadworthy.</b> ' +
          'Inspected by ' + esc(ins.sign.inspector.name) + ' at ' + esc(WS.whenUK(ins.sign.inspector.at)) + '. ' +
          '<b>Defects outstanding: ' + esc((ins.notRoadworthy.defects || []).join(', ')) + '. The vehicle was off the road.</b> Signed by ' + esc(ins.sign.declare.name) + ' at ' + esc(WS.whenUK(ins.sign.declare.at)) + '. ' +
          'This record cannot be altered and is kept for 15 months.</div>'
        : '<div class="note" style="margin-bottom:14px"><b>Signed off and locked.</b> ' +
          'Inspected by ' + esc(ins.sign.inspector.name) + ' at ' + esc(WS.whenUK(ins.sign.inspector.at)) + '. ' +
          'Declared roadworthy by ' + esc(ins.sign.declare.name) + ' at ' + esc(WS.whenUK(ins.sign.declare.at)) + '. ' +
          'This record cannot be altered and is kept for 15 months.</div>') +
      (ins.brake && ins.brake.na ? '<div class="flagbox" style="margin-bottom:14px"><b>No brake test on this inspection.</b> ' + esc(ins.brake.na.reason) + '<div class="muted sm">' + esc(ins.brake.na.by) + ', ' + esc(WS.whenUK(ins.brake.na.at)) + '</div></div>' : '') +
      (!(ins.brake && ins.brake.na) ? '<div class="grid g4" style="margin-bottom:14px">' +
      '<div class="k" style="background:var(--soft);border-radius:11px;padding:11px 13px"><div class="muted sm">Service brake</div><div class="b" style="font-size:18px">' + brakeFig(ins.brake.service) + '</div></div>' +
      '<div class="k" style="background:var(--soft);border-radius:11px;padding:11px 13px"><div class="muted sm">Secondary</div><div class="b" style="font-size:18px">' + brakeFig(ins.brake.secondary) + '</div></div>' +
      '<div class="k" style="background:var(--soft);border-radius:11px;padding:11px 13px"><div class="muted sm">Parking</div><div class="b" style="font-size:18px">' + brakeFig(ins.brake.parking) + '</div></div>' +
      '<div class="k" style="background:var(--soft);border-radius:11px;padding:11px 13px"><div class="muted sm">Method</div><div class="b sm">' + esc(ins.brake.method) + ', ' + esc(ins.brake.laden) + '</div></div>' +
      '</div>' : '') +
      (ins.retorque && ins.retorque.done ? '<div class="hint" style="margin-bottom:12px">Wheel re torque recorded at ' +
        (ins.retorque.km || 0).toLocaleString('en-GB') + ' km' + (ins.retorque.nm ? ' to ' + ins.retorque.nm + ' Nm' : '') + ' on ' + WS.dateUK(ins.retorque.at) + '.</div>' : '') +
      /* a symbol down the side of every item (tick, red cross, !, N/A), with the key at the top */
      '<div class="symkey" id="shKey" style="display:flex;gap:16px;flex-wrap:wrap;align-items:center;margin-bottom:12px;padding:9px 12px;border:1px solid var(--line);border-radius:10px;font-size:13px">' +
        '<b>Key</b>' + ['ok', 'D', 'A', 'N/A'].map(function (k) { return '<span style="display:inline-flex;align-items:center;gap:6px">' + O.sheetSym(k) + esc(O.SYM_WORD[k]) + '</span>'; }).join('') + '</div>' +
      O.jobTimeHtml(j) +
      (defects ? '<div class="flagbox">' + defects + ' defect' + (defects > 1 ? 's' : '') + ' found and recorded below.</div>' : '') +
      ins.sections.filter(function (sec) { return sec.items.length; }).map(function (sec) {
        var bad = sec.items.reduce(function (n, i) { return n + (i.state === 'D' ? 1 + (i.more || []).length : 0); }, 0);
        return '<div class="isec"><div class="sh">' + esc(sec.name) +
          '<span class="cnt">' + (bad ? bad + ' defect' : 'all serviceable') + '</span></div>' +
          sec.items.map(function (i) {
            return '<div class="iitem" data-sym="' + esc(i.state === 'D' || i.state === 'A' || i.state === 'N/A' ? i.state : 'ok') + '">' + O.sheetSym(i.state) + '<div class="nm">' + esc(i.name) + '</div>' +
              (i.state === 'A' && (i.note || i.photo || (i.photos || []).length || (i.videos || []).length) ? '<div class="dnote">' + esc(i.note || '') + (i.photo || (i.photos || []).length || (i.videos || []).length ? '<div style="margin-top:6px">' + (i.photo ? '<img class="thumb" src="' + i.photo + '" alt="advisory photo">' : '') + WS.storePhotoHtml(i) + '</div>' : '') + '</div>' : '') +
              (i.state === 'A' ? oRect(i, ins.sections.indexOf(sec) + '|' + sec.items.indexOf(i) + '|0') : '') +
              // every defect under the item, each with its own photo and who rectified it when (3 Dec: several defects per item)
              (i.state === 'D' ? [i].concat(i.more || []).map(function (d, k) {
                return '<div class="dnote"' + (k ? ' style="border-top:1px dashed var(--line);margin-top:8px;padding-top:8px"' : '') + '>' + (i.more && i.more.length ? '<div class="muted sm">Defect ' + (k + 1) + '</div>' : '') +
                  '<b>' + esc(d.note) + '</b>' + (d.photo || (d.photos || []).length || (d.videos || []).length ? '<div style="margin-top:6px">' + (d.photo ? '<img class="thumb" src="' + d.photo + '" alt="defect photo">' : '') + (WS.storePhotoHtml ? WS.storePhotoHtml(d) : '') + '</div>' : '') +
                  (d.rectBy && d.rectAt ? (d.fix ? '<div style="margin-top:4px">' + esc(d.fix) + '</div>' : '') + '<div class="muted sm" style="margin-top:4px">Rectified by ' + esc(d.rectBy) + ' on ' + WS.dateUK(d.rectAt) + '</div>' + O.defectTimeHtml(j, sec, i, d, k)
                    : '<div style="margin-top:4px;color:var(--bad);font-weight:700">' + (offRoad ? 'Not rectified: the vehicle was reported off the road' : 'Not rectified yet') + (d.officeRect ? ' when signed' : '') + '</div>' +
                      oRect(d, ins.sections.indexOf(sec) + '|' + sec.items.indexOf(i) + '|' + k)) + '</div>';
              }).join('') : '') +
              '</div>';
          }).join('') + '</div>';
      }).join('') +
      // photos of what was done (8 Dec), on the report and its print
      (WS.rectPhotoList && WS.rectPhotoList(j).length ? '<div class="isec rectsec"><div class="sh">Rectification photo' + (WS.rectPhotoList(j).length > 1 ? 's' : '') +
        '<span class="cnt">' + WS.rectPhotoList(j).length + '</span></div><div style="padding:8px 4px">' + WS.rectPhotosHtml(j, { big: true }) + '</div></div>' : '');
    O.modal('Safety inspection · ' + (v ? v.reg : ''), body, null, null, 'wide',
      '<button class="btn alt" id="shPrint">Print</button>');
    $('shPrint').onclick = function () { O.printModal(); };
    if (WS.fillStorePhotos) WS.fillStorePhotos(document.querySelector('.modal'));
    var at = function (key) { var q = key.split('|'), it = ins.sections[+q[0]].items[+q[1]]; return { it: it, d: +q[2] ? (it.more || [])[+q[2] - 1] : it, k: +q[2] }; };
    var who = function () { var u = WS.me && WS.me(); return u ? ((u.first || '') + ' ' + (u.last || '')).trim() || u.username : 'Office'; };
    var again = function () { O.sheetView(jobId, step0 || undefined); };
    document.querySelectorAll('[data-orect]').forEach(function (b) {
      b.onclick = function () {
        var w = b.parentNode, key = b.dataset.orect;
        w.innerHTML = '<label class="f" style="margin:0"><span class="lb" style="font-size:15px;font-weight:800">What was done? (you can leave it blank)</span>' +
          '<input class="in" data-orectn="' + key + '" maxlength="2000" style="font-size:16px" placeholder="Like: plates fitted by Mark 12 Dec"></label>' +
          '<div style="display:flex;gap:8px;margin-top:8px"><button type="button" class="btn" data-orectok="' + key + '">Save: rectified</button><button type="button" class="btn alt" data-orectno="1">Cancel</button></div>';
        w.querySelector('[data-orectno]').onclick = again;
        w.querySelector('[data-orectok]').onclick = function () {
          var x = at(key);
          if (!x.d || x.d.officeRect) { again(); return; }
          if (!ins.lockedAt) { WS.toast('That sheet is not signed off.', 'bad'); again(); return; }
          var note = (w.querySelector('[data-orectn]').value || '').trim().slice(0, 2000), by = who();
          x.d.officeRect = { by: by, at: WS.nowStamp(), note: note };
          WS.audit(j, by, 'Marked rectified on the signed ' + (ins.formName || 'inspection sheet') + (step0 ? ' (MOT step ' + step0 + ')' : '') + ': ' + x.it.name +
            (x.d.note ? ', ' + x.d.note : '') + (note ? '. ' + note : '') + '. The signed finding is kept as it was');
          WS.save(); WS.toast('Marked rectified. The signed sheet is unchanged.', 'ok'); again();
        };
        w.querySelector('input').focus();
      };
    });
    document.querySelectorAll('[data-orectx]').forEach(function (b) {
      b.onclick = function () {
        var x = at(b.dataset.orectx), m = x.d && x.d.officeRect;
        if (!m || !confirm('Remove the mark "Rectified by ' + m.by + '" from ' + x.it.name + '?')) return;
        delete x.d.officeRect;
        WS.audit(j, who(), 'Removed the mark "Rectified by ' + m.by + ', ' + WS.dateUK(String(m.at).slice(0, 10)) + '" from ' + x.it.name + ' on the signed sheet');
        WS.save(); again();
      };
    });
  };

  /* ============================ invoices ============================ */
  O.createInvoice = function (j) {
    if (j && j.internal && j.internal.at) { WS.toast(j.no + ' is internal, not billed (' + (j.internal.reason || '') + '), so it is never invoiced. To bill it, Undo it on Money, Money not invoiced, or untick Internal on its job card.', 'bad'); return; }
    var q = WS.quoteJob(j), o = WS.operator(j.operatorId);
    if (q.billed ? !(q.net > 0) : !q.hours && !(j.parts || []).length && !(q.workParts || []).length) { WS.toast('Nothing to invoice: no time clocked and no parts.', 'bad'); return; }
    var n = 4128 + WS.state.invoices.length;
    var inv = {
      id: WS.uid('i'), no: 'INV-' + n, jobId: j.id, vehicleId: j.vehicleId, operatorId: j.operatorId,
      date: WS.day(0), raisedAt: WS.nowStamp(), due: WS.day(WS.rateFor(j.operatorId).terms),
      hours: q.hours, rate: q.rate, labour: q.labour, partsNet: q.partsNet,
      discount: q.discount, net: q.net, vat: q.vat, total: q.total, cost: q.cost,
      xeroExported: '', xeroId: '', paid: '', parts: q.billed ? q.parts : (j.parts || []).concat(q.workParts || []), orderNo: j.orderNo || '',
      labourLines: q.billed ? WS.writeUpLabour(j, q.labourLines) : null, labourDesc: q.billed ? '' : WS.labourDesc(j), priceLines: q.billed ? q.priceLines.concat(WS.qcMissed ? WS.qcMissed(j, q) : []) : (WS.sheetNoteLines ? WS.sheetNoteLines(j) : []), fixedNet: q.fixedNet || 0   // passed at QC: itemised
    };
    WS.state.invoices.push(inv);
    j.invoiceId = inv.id;
    WS.audit(j, 'Office', 'Invoice ' + inv.no + ' raised for ' + WS.money(inv.total));
    var sent = false;
    if (WS.xeroOk() && WS.state.settings.xero.autoSend) {
      WS.xeroPush([inv]);
      sent = true;
    }
    WS.save();
    O.closeModal();
    O.render();
    O.invoiceView(inv.id);   // the new invoice opens where you are, not on Money
    WS.toast(inv.no + ' raised for ' + WS.money(inv.total) + (sent ? ' and pushed into Xero.' : '.'), 'ok');
  };

  /* the sheet's symbols: tick serviceable, red cross defect, ! advisory, N/A not applicable (the word is kept for screen readers) */
  O.SYM_WORD = { ok: 'Serviceable', D: 'Defect', A: 'Advisory', 'N/A': 'Not applicable' };
  O.sheetSym = function (state) {
    var k = state === 'D' || state === 'A' || state === 'N/A' ? state : 'ok';
    var look = { ok: ['\u2713', '#1f8a4c', '#e7f6ee'], D: ['\u2717', '#c62828', '#fdecec'], A: ['!', '#b26a00', '#fff4e0'], 'N/A': ['N/A', '#5f6b7a', '#eef1f5'] }[k];
    return '<span class="sym" role="img" aria-label="' + O.SYM_WORD[k] + '" title="' + O.SYM_WORD[k] + '" style="display:inline-flex;align-items:center;justify-content:center;flex:0 0 auto;min-width:26px;height:26px;padding:0 4px;border-radius:7px;' +
      'font-weight:800;font-size:' + (k === 'N/A' ? '11px' : '16px') + ';line-height:1;color:' + look[1] + ';background:' + look[2] + ';border:1.5px solid ' + look[1] + ';-webkit-print-color-adjust:exact;print-color-adjust:exact">' + look[0] + '</span>';
  };

  S.invoices = function () {
    var st = WS.state;
    var ready = st.jobs.filter(function (j) { return j.status === 'done' && !j.invoiceId && !(j.internal && j.internal.at); });   // internal, not billed: never waits to be billed
    var list = st.invoices.slice().sort(function (a, b) { return b.date.localeCompare(a.date) || b.no.localeCompare(a.no); });
    var pend = list.filter(function (i) { return !i.xeroExported; });
    var unpaid = list.filter(function (i) { return !i.paid; });
    var owed = unpaid.reduce(function (s2, i) { return s2 + i.total; }, 0);
    var x = st.settings.xero;

    return head('Invoices out', list.length + ' invoices · ' + ready.length + ' jobs ready to bill',
      (WS.xeroOk()
        ? '<button class="btn" id="iXero">Send ' + pend.length + ' to Xero</button>'
        : '<button class="btn alt" id="iCsv">Export CSV for Xero</button><button class="btn" data-go="settings">Connect Xero</button>')) +

      '<div class="conn ' + (WS.xeroOk() ? 'on' : '') + '" style="margin-bottom:16px"><span class="bl"></span>' +
      (WS.xeroOk()
        ? '<b>Xero connected</b> to ' + esc(x.tenantName || 'your organisation') + '. New invoices go across on their own' +
          (x.lastSync ? ', last sync ' + esc(WS.whenUK(x.lastSync)) : '') + '.'
        : '<b>Xero is not connected.</b> Paste your API key in Settings and invoices will post themselves.') +
      '<span class="sp">' + (WS.xeroOk() ? chip('live', 'ok') : '<button class="btn alt sm" data-go="settings">Set it up</button>') + '</span></div>' +

      '<div class="grid g4" style="margin-bottom:16px">' +
      stat('Ready to bill', ready.length, ready.length ? 'finished and not invoiced' : 'all billed', ready.length ? 'warn' : 'ok', ready.length ? 'invoices' : '') +
      stat('Not yet in Xero', pend.length, pend.length ? 'waiting to go across' : 'all synced', pend.length ? 'warn' : 'ok') +
      stat('Owed to you', WS.money0(owed), unpaid.length + ' unpaid invoices', owed > 8000 ? 'bad' : '') +
      stat('Invoiced this month', WS.money0(list.filter(function (i) {
        return WS.parse(i.date).getMonth() === new Date().getMonth();
      }).reduce(function (s2, i) { return s2 + i.net; }, 0)), 'before VAT', 'ok') +
      '</div>' +

      (ready.length ? '<div class="card"><div class="ch"><h2>Finished jobs waiting to be billed</h2></div>' +
        '<div class="tablewrap"><table class="tbl fitsm"><thead><tr><th>Job</th><th class="hide-sm">Vehicle</th><th class="hide-sm">Customer</th><th class="num">Value</th><th></th></tr></thead><tbody>' +
        ready.map(function (j) {
          var v = WS.vehicle(j.vehicleId), o = WS.operator(j.operatorId), q = WS.quoteJob(j);
          return '<tr><td>' + esc(j.no) + '<div class="muted sm">' + esc(j.type) + '</div>' +
            '<div class="only-sm"><span class="reg">' + esc(v ? v.reg : '') + '</span></div></td>' +
            '<td class="hide-sm"><span class="reg">' + esc(v ? v.reg : '') + '</span></td>' +
            '<td class="hide-sm">' + esc(o ? o.name : '') + '</td>' +
            '<td class="num">' + WS.money(q.total) + '</td>' +
            '<td class="num"><button class="btn sm" data-bill="' + j.id + '">Invoice it</button></td></tr>';
        }).join('') + '</tbody></table></div></div>' : '') +

      '<div class="tablewrap"><table class="tbl"><thead><tr><th>Invoice</th><th class="hide-sm">Customer</th>' +
      '<th class="hide-sm">Vehicle</th><th class="num hide-sm">Net</th><th class="num">Total</th><th class="hide-sm">Xero</th><th>Paid</th></tr></thead><tbody>' +
      (list.length ? list.slice(0, 60).map(function (i) {
        var o = WS.operator(i.operatorId), v = WS.vehicle(i.vehicleId);
        return '<tr class="click" data-inv="' + i.id + '"><td>' + esc(i.no) + '<div class="muted sm">' + WS.dateShort(i.date) + '</div></td>' +
          '<td class="hide-sm">' + esc(o ? o.name : '') + '</td>' +
          '<td class="hide-sm"><span class="reg">' + esc(v ? v.reg : '') + '</span></td>' +
          '<td class="num hide-sm">' + WS.money(i.net) + '</td><td class="num b">' + WS.money(i.total) + '</td>' +
          '<td class="hide-sm">' + (i.xeroExported ? pill('sent', 'ok') : pill('waiting', 'warn')) + '</td>' +
          '<td>' + (i.paid ? pill('paid', 'ok') : WS.daysBetween(i.due, WS.day(0)) > 0 ? pill('overdue', 'bad') : pill('due ' + WS.dateShort(i.due), '')) + '</td></tr>';
      }).join('') : '<tr><td colspan="7">' + empty('No invoices yet.') + '</td></tr>') +
      '</tbody></table></div>';
  };

  W.invoices = function () {
    document.querySelectorAll('[data-inv]').forEach(function (r) { r.onclick = function () { O.invoiceView(r.dataset.inv); }; });
    document.querySelectorAll('[data-bill]').forEach(function (b) {
      b.onclick = function (e) { e.stopPropagation(); O.createInvoice(WS.job(b.dataset.bill)); };
    });
    var cs = $('iCsv');
    if (cs) cs.onclick = exportXero;
    var xb = $('iXero');
    if (xb) xb.onclick = function () {
      var pend = WS.state.invoices.filter(function (i) { return !i.xeroExported; });
      if (!pend.length) { WS.toast('Everything is already in Xero.', 'ok'); return; }
      var n = WS.xeroPush(pend);
      WS.save(); O.render();
      WS.toast(n + ' invoice' + (n > 1 ? 's' : '') + ' posted into Xero as drafts.', 'ok');
    };
    O.wireGo();
  };

  function exportXero() {
    var pend = WS.state.invoices.filter(function (i) { return !i.xeroExported; });
    if (!pend.length) { WS.toast('Nothing new to export. Everything has already gone to Xero.', 'ok'); return; }
    var x = WS.state.settings.xero;
    var rows = [['*ContactName', 'EmailAddress', '*InvoiceNumber', 'Reference', '*InvoiceDate', '*DueDate',
      'Description', '*Quantity', '*UnitAmount', '*AccountCode', '*TaxType', 'TrackingName1', 'TrackingOption1']];
    pend.forEach(function (i) {
      var o = WS.operator(i.operatorId) || {}, v = WS.vehicle(i.vehicleId) || {};
      function row(desc, qty, unit, acc) { rows.push([o.name, o.email, i.no, v.reg, WS.dateUK(i.date), WS.dateUK(i.due), desc, qty, unit, acc, x.taxType, 'Vehicle', v.reg]); }
      /* one line per thing on the invoice, the very lines Xero gets (WS.invLines, 10 Dec): labour as hours x the hourly rate */
      WS.invLines(i.labourDesc ? i : Object.assign({}, i, { labourDesc: WS.labourDesc(WS.job(i.jobId), true) })).forEach(function (l) { row(l.desc, l.qty, l.unit, l.kind === 'parts' ? x.partsAccount : x.salesAccount); });
    });
    WS.download('xero-invoices-' + WS.day(0) + '.csv', WS.csv(rows));
    pend.forEach(function (i) { i.xeroExported = WS.nowStamp(); });
    WS.state.settings.xero.lastSync = WS.nowStamp();
    WS.save();
    O.render();
    WS.toast(pend.length + ' invoice' + (pend.length > 1 ? 's' : '') + ' exported. They will not go again.', 'ok');
  }

  /* the workshop's own invoice header (asked for: the workshop sends a blank template, on every invoice). When it comes: save
     it in this folder as invoice-header.png (wide, the top strip only), set the line below to 'invoice-header.png?v=1' and bump
     office3.js. Every invoice then opens with it in place of the logo, name and address; the number, dates and the rest stay. */
  WS.INVOICE_HEADER = WS.INVOICE_HEADER || '';
  function headerImg() { return WS.INVOICE_HEADER ? '<img id="invHeader" src="' + esc(WS.INVOICE_HEADER) + '" alt="' + esc(WS.state.settings.name || '') + '" style="display:block;width:100%;max-height:220px;object-fit:contain;object-position:left top;margin-bottom:12px">' : ''; }
  O.invoiceView = function (id) {
    var i = WS.invoice(id), o = WS.operator(i.operatorId), v = WS.vehicle(i.vehicleId);
    var j = WS.job(i.jobId), st = WS.state.settings;
    var rc = WS.rateFor(i.operatorId);
    var hd = headerImg();
    var body = '<div class="inv">' + hd +
      '<div class="ih"><div' + (hd ? ' style="display:none"' : '') + '>' + (st.logo ? WS.logoHtml('inv-logo') : '') + '<h2 id="invName">' + esc(st.name) + '</h2>' +   // 2 Dec: the name in words on every invoice, then address, telephone, email
      '<div class="muted" id="invFrom" style="font-size:12.5px;line-height:1.55;margin-top:6px">' + [st.address, st.phone ? 'Tel ' + st.phone : '', st.email].filter(Boolean).map(esc).join('<br>') + '<br>VAT ' + esc(st.vatNo) + ' · O licence ' + esc(st.opLicence) + '</div></div>' +
      '<div class="n"><div style="font-size:22px;font-weight:800">INVOICE</div>' +
      '<div style="font-size:14px;font-weight:700;margin-top:4px">' + esc(i.no) + '</div>' +
      '<div class="muted" style="font-size:12.5px;margin-top:6px">Date ' + WS.dateUK(i.date) + '<br>Due ' + WS.dateUK(i.due) + '</div></div></div>' +
      '<div style="display:flex;gap:30px;flex-wrap:wrap;margin-bottom:6px">' +
      '<div><div class="muted" style="font-size:11px;text-transform:uppercase;letter-spacing:.05em">Bill to</div>' +
      '<div style="font-weight:700;margin-top:4px">' + esc(o ? o.name : '') + '</div>' +
      '<div class="muted" style="font-size:12.5px">' + esc(o ? o.contact : '') + '</div>' +
      (o && o.address ? '<div class="muted" style="font-size:12.5px;white-space:pre-line">' + esc(o.address) + '</div>' : '') + '</div>' +
      '<div><div class="muted" style="font-size:11px;text-transform:uppercase;letter-spacing:.05em">Vehicle</div>' +
      '<div style="font-weight:700;margin-top:4px">' + esc(v ? v.reg : '') + '</div>' +
      '<div class="muted" style="font-size:12.5px">' + esc(v ? v.make + ' ' + v.model : '') + '</div></div>' +
      '<div><div class="muted" style="font-size:11px;text-transform:uppercase;letter-spacing:.05em">Job</div>' +
      '<div style="font-weight:700;margin-top:4px">' + esc(j ? j.no : '') + '</div>' +
      '<div class="muted" style="font-size:12.5px">' + esc(j ? j.type : '') + '</div></div></div>' +
      '<table><thead><tr><th>Description</th><th style="text-align:right">Qty</th><th style="text-align:right">Unit</th><th style="text-align:right">Amount</th></tr></thead><tbody>' +
      /* the lines Xero gets, to the penny (WS.invLines, 10 Dec): labour as hours x the hourly rate; the discount is in the totals */
      WS.invLines(i.labourDesc ? i : Object.assign({}, i, { labourDesc: WS.labourDesc(j, true) })).filter(function (l) { return l.kind !== 'discount'; }).map(function (l) {
        var what = l.kind === 'labour' ? esc(l.name) + '<div class="muted" style="font-size:11px">Labour, ' + WS.dur(l.hours) + (l.main ? '. Qty is in hours' : '') + '</div>'
          : esc(l.name) + (l.partNo ? ' <span class="muted">' + esc(l.partNo) + '</span>' : '');
        return '<tr><td>' + what + '</td><td style="text-align:right">' + (l.kind === 'labour' ? WS.hrsDec(l.qty) : l.qty) + '</td>' +
          '<td style="text-align:right">' + WS.money(l.unit) + '</td><td style="text-align:right">' + WS.money(l.amount) + '</td></tr>';
      }).join('') + '</tbody></table>' +
      '<div class="tot">' +
      (i.discount ? '<div><span>Subtotal</span><span>' + WS.money(Math.round((i.net + i.discount) * 100) / 100) + '</span></div><div><span>Contract discount</span><span>-' + WS.money(i.discount) + '</span></div>' : '') +
      '<div><span>Net</span><span>' + WS.money(i.net) + '</span></div>' +
      '<div><span>VAT at ' + st.vat + '%</span><span>' + WS.money(i.vat) + '</span></div>' +
      '<div class="g"><span>Total due</span><span>' + WS.money(i.total) + '</span></div></div>' +
      '<div class="muted" style="font-size:11.5px;margin-top:22px;border-top:1px solid #E4E8EF;padding-top:12px">' +
      (+rc.terms > 0 ? 'Payment within ' + rc.terms + ' days' : 'Payment due on receipt') + ' to ' + esc(st.bank) + '. ' +
      'Inspection records for this vehicle are kept for 15 months and are available on request.</div></div>';

    var extra = '<button class="btn alt" id="ivPrint">Print or save PDF</button>';
    if (!i.paid) extra += '<button class="btn alt" id="ivPaid">Mark as paid</button>';
    O.modal(i.no, body, i.xeroExported ? null : (WS.xeroOk() ? 'Send to Xero' : 'Export for Xero'), function () {
      if (WS.xeroOk()) { WS.xeroPush([i]); WS.save(); O.closeModal(); O.render(); WS.toast(i.no + ' posted into Xero.', 'ok'); }
      else { O.closeModal(); exportXero(); }
    }, 'wide', extra +
      (i.xeroExported ? '<span class="muted sm" style="align-self:center;margin-right:auto">Already sent to Xero ' +
        esc(WS.whenUK(i.xeroExported)) + (i.xeroId ? ' as ' + esc(i.xeroId) : '') + '</span>' : ''));
    $('ivPrint').onclick = function () { O.printModal(); };
    var pd = $('ivPaid');
    if (pd) pd.onclick = function () {
      i.paid = WS.nowStamp(); WS.save(); O.closeModal(); O.render();
      WS.toast(i.no + ' marked as paid.', 'ok');
    };
  };

  /* ============================ parts and stock ============================ */
  S.stock = function () {
    var st = WS.state, q = O.stockFilter.toLowerCase();
    var list = st.stock.filter(function (s) {
      return !q || (s.name + ' ' + s.partNo + ' ' + s.bin).toLowerCase().indexOf(q) >= 0;
    });
    var low = WS.lowStock();
    var openPo = st.pos.filter(function (p) { return p.status === 'Ordered'; });
    return head('Parts and stock', st.stock.length + ' lines · ' + WS.money0(WS.stockValue()) + ' on the shelf',
      '<button class="btn alt sm" id="stExp">Export CSV</button>' +
      (low.length ? '<button class="btn" id="stPo">Order the ' + low.length + ' low lines</button>' : '')) +
      '<div class="grid g4" style="margin-bottom:16px">' +
      stat('Stock value', WS.money0(WS.stockValue()), 'at cost') +
      stat('At or below minimum', low.length, low.length ? 'order these' : 'all healthy', low.length ? 'bad' : 'ok') +
      stat('On order', openPo.length, openPo.length ? 'purchase orders out' : 'nothing on order') +
      stat('Due in today', st.pos.filter(function (p) { return p.status === 'Ordered' && p.expected === WS.day(0); }).length, 'check the gate') +
      '</div>' +
      (WS.negStock && WS.negStock().length ? '<div class="flagbox" id="stNeg" style="margin-bottom:14px"><b>Count these, the system shows below 0:</b> ' +
        esc(WS.negStock().map(function (s) { return s.name + ' (' + s.qty + ')'; }).join(', ')) + '</div>' : '') +
      (low.length ? '<div class="flagbox" style="margin-bottom:14px"><b>Running low:</b> ' +
        esc(low.map(function (s) { return s.name + ' (' + s.qty + ')'; }).join(', ')) + '</div>' : '') +

      (openPo.length ? '<div class="card"><div class="ch"><h2>Purchase orders out</h2></div>' +
        '<div class="tablewrap"><table class="tbl"><thead><tr><th>PO</th><th>Supplier</th><th class="hide-sm">Lines</th><th>Expected</th><th></th></tr></thead><tbody>' +
        openPo.map(function (p) {
          var sp = WS.supplier(p.supplierId);
          return '<tr><td>' + esc(p.no) + '</td><td>' + esc(sp ? sp.name : '') + '</td>' +
            '<td class="hide-sm muted sm">' + esc(p.lines.map(function (l) { return l.qty + ' x ' + l.name; }).join(', ')) + '</td>' +
            '<td>' + WS.dayName(p.expected) + '</td>' +
            '<td class="num"><button class="btn sm" data-recv="' + p.id + '">Book it in</button></td></tr>';
        }).join('') + '</tbody></table></div></div>' : '') +

      '<div class="card tight" style="margin-bottom:14px"><input class="in" id="stQ" placeholder="Search part name, number or bin" value="' + esc(O.stockFilter) + '"></div>' +
      '<div class="tablewrap"><table class="tbl"><thead><tr><th>Part</th><th class="hide-sm">Number</th><th class="hide-sm">Bin</th>' +
      '<th class="num">In stock</th><th class="num hide-sm">Min</th><th class="num">Cost</th><th class="num">Sell</th><th class="hide-sm">Supplier</th></tr></thead><tbody>' +
      list.map(function (s) {
        var cls = s.qty <= 0 ? 'low' : s.qty <= s.min ? 'warn' : '';
        var sp = WS.supplier(s.supplierId);
        return '<tr class="click" data-st="' + s.id + '"><td>' + esc(s.name) +
          (s.onOrder ? ' ' + chip(s.onOrder + ' on order', 'go') : '') + '</td>' +
          '<td class="hide-sm muted sm">' + esc(s.partNo) + '</td>' +
          '<td class="hide-sm">' + esc(s.bin) + '</td>' +
          '<td class="num"><span class="qty ' + cls + '"><b>' + s.qty + '</b></span></td>' +
          '<td class="num hide-sm muted">' + s.min + '</td>' +
          '<td class="num">' + WS.money(s.cost) + '</td>' +
          '<td class="num">' + (+s.sell > 0 ? WS.money(s.sell) : '<span class="muted sm">cost + markup</span>') + '</td>' +
          '<td class="hide-sm muted sm">' + esc(sp ? sp.name : '') + '</td></tr>';
      }).join('') + '</tbody></table></div>';
  };

  W.stock = function () {
    var q = $('stQ');
    q.oninput = function () { O.stockFilter = q.value; var p = q.selectionStart; O.render(); var n = $('stQ'); n.focus(); n.setSelectionRange(p, p); };
    document.querySelectorAll('[data-st]').forEach(function (r) { r.onclick = function () { O.stockEdit(r.dataset.st); }; });
    document.querySelectorAll('[data-recv]').forEach(function (b) {
      b.onclick = function () {
        var po = WS.state.pos.filter(function (p) { return p.id === b.dataset.recv; })[0];
        po.status = 'Received'; po.received = WS.nowStamp();
        var sp = WS.supplier(po.supplierId);
        po.lines.forEach(function (l) {
          var s = WS.stockItem(l.stockId);
          if (s) { WS.stockMove(s, +l.qty || 0, { k: 'in', sup: sp ? sp.name : '', sid: po.supplierId || '', ref: po.no }); s.onOrder = Math.max(0, (+s.onOrder || 0) - l.qty); }
        });
        WS.save(); O.render();
        WS.toast(po.no + ' booked in. Stock updated.', 'ok');
      };
    });
    var po = $('stPo');
    if (po) po.onclick = function () {
      var low = WS.lowStock();
      var bySup = {};
      low.forEach(function (s) { (bySup[s.supplierId] = bySup[s.supplierId] || []).push(s); });
      var made = 0;
      Object.keys(bySup).forEach(function (sid) {
        var sp = WS.supplier(sid);
        var n = 3312 + WS.state.pos.length + made;
        WS.state.pos.push({
          id: WS.uid('po'), no: 'PO-' + n, supplierId: sid, date: WS.day(0), status: 'Ordered',
          lines: bySup[sid].map(function (s) {
            var qty = Math.max(s.min * 2 - s.qty, s.min);
            s.onOrder += qty;
            return { stockId: s.id, name: s.name, qty: qty, cost: s.cost };
          }),
          expected: WS.day((sp && sp.lead) || 1), received: ''
        });
        made++;
      });
      WS.save(); O.render();
      WS.toast(made + ' purchase order' + (made > 1 ? 's' : '') + ' raised and sent to the suppliers.', 'ok');
    };
    $('stExp').onclick = function () {
      var rows = [['Part', 'Number', 'Bin', 'In stock', 'Minimum', 'On order', 'Cost', 'Value', 'Supplier']];
      WS.state.stock.forEach(function (s) {
        rows.push([s.name, s.partNo, s.bin, s.qty, s.min, s.onOrder, s.cost, Math.round(s.qty * s.cost * 100) / 100, (WS.supplier(s.supplierId) || {}).name || '']);
      });
      WS.download('stock-' + WS.day(0) + '.csv', WS.csv(rows));
      WS.toast('Stock list downloaded.', 'ok');
    };
  };

  O.stockEdit = function (id) {
    var s = WS.stockItem(id);
    O.modal(s.name,
      '<div class="row"><label class="f"><span class="lb">In stock</span><input class="in" id="sQty" type="number" step="any" value="' + s.qty + '"></label>' +
      '<label class="f"><span class="lb">Minimum</span><input class="in" id="sMin" type="number" value="' + s.min + '"></label>' +
      '<label class="f"><span class="lb">Cost</span><input class="in" id="sCost" type="number" step="0.01" value="' + s.cost + '"></label>' +
      '<label class="f"><span class="lb">Sell each</span><input class="in" id="sSell" type="number" step="0.01" min="0" value="' + (+s.sell > 0 ? s.sell : '') + '" placeholder="Blank: cost plus markup"></label></div>' +
      '<div class="row"><label class="f"><span class="lb">Bin</span><input class="in" id="sBin" value="' + esc(s.bin) + '"></label>' +
      '<label class="f"><span class="lb">Part number</span><input class="in" id="sNo" value="' + esc(s.partNo) + '"></label>' +
      '<label class="f"><span class="lb">Warranty months</span><input class="in" id="sWar" type="number" value="' + s.warranty + '"></label></div>' +
      '<div class="hint">Parts come off this list every time a fitter adds one to a job card, so the shelf and the system stay in step.</div>',
      'Save', function () {
        var sq = parseFloat($('sQty').value); s.qty = isNaN(sq) ? 0 : Math.round(sq * 100) / 100;   // 2.5 litres stays 2.5 (audit C19)
        s.min = parseInt($('sMin').value, 10) || 0;
        s.cost = parseFloat($('sCost').value) || 0;
        var sv = parseFloat($('sSell').value); if (sv > 0) s.sell = Math.round(sv * 100) / 100; else delete s.sell;
        s.bin = $('sBin').value; s.partNo = $('sNo').value;
        s.warranty = parseInt($('sWar').value, 10) || 0;
        WS.save(); O.closeModal(); O.render();
        WS.toast(s.name + ' updated.', 'ok');
      });
  };

  /* ============================ compliance planner ============================ */
  /* Items the office has said it is not doing are kept on the vehicle itself:
     v.compSkip[key] = { date, reason, note, at }. The skip only matches that one due date,
     so when the vehicle's next date comes round it shows again on its own. */
  WS.COMP_REASONS = ['Customer uses someone else', 'Vehicle sold', 'Not our job', 'Other'];
  WS.compSkipped = function (i) {
    var s = i.vehicle.compSkip && i.vehicle.compSkip[i.key];
    return s && s.date === i.date ? s : null;
  };
  /* every due item, including off the road vehicles and the ones not being done */
  if (!WS.dueItemsAll) {
    WS.dueItemsAll = WS.dueItems;
    /* what still needs doing: off the road vehicles and items marked not doing come out,
       so the dashboard, Earned Recognition and the planner all count the same */
    WS.dueItems = function (withinDays) {
      return WS.dueItemsAll(withinDays).filter(function (i) { return !i.vehicle.vor && !WS.compSkipped(i); });
    };
  }

  S.compliance = function () {
    var all = WS.dueItemsAll(183);
    var items = all.filter(function (i) { return !i.vehicle.vor && !WS.compSkipped(i); });
    var linked = all.filter(function (i) { var s = !i.vehicle.vor && WS.compSkipped(i); return s && s.job; });   // already booked in on a job: shown, never counted
    var hidden = all.filter(function (i) { var s = !i.vehicle.vor && WS.compSkipped(i); return s && !s.job; });
    var vorVeh = WS.liveVehicles().filter(function (v) { return v.vor && !WS.isOldVeh(v); });
    var over = items.filter(function (i) { return i.st.days < 0; });
    var soon = items.filter(function (i) { return i.st.days >= 0 && i.st.days <= 14; });
    var toSun = (7 - WS.parse(WS.day(0)).getDay()) % 7, week = items.filter(function (i) { return i.st.days >= 0 && i.st.days <= toSun; });   // today to Sunday (15 Dec: "what we've actually got due this week")
    var months = [];
    for (var m = 0; m < 6; m++) {
      var d = new Date(); d.setDate(1); d.setMonth(d.getMonth() + m);
      months.push({ key: d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0'), label: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][d.getMonth()] + ' ' + String(d.getFullYear()).slice(2) });
    }
    var counts = months.map(function (mo) {
      return items.filter(function (i) { return i.date.slice(0, 7) === mo.key; }).length;
    });
    var max = Math.max.apply(null, counts.concat([1]));
    var sum = 'style="cursor:pointer;font-weight:700;padding:4px 0"';

    return head('Compliance planner', 'Six months ahead for every vehicle, as the DVSA asks for',
      '<button class="btn alt sm" id="cExp">Export CSV</button>' +
      (soon.length ? '<button class="btn" id="cRemind">Remind every operator</button>' : '')) +
      '<div class="grid g4" id="compStats" style="margin-bottom:16px;grid-template-columns:repeat(auto-fit,minmax(170px,1fr))">' +
      stat('Overdue now', over.length, over.length ? 'deal with these today' : 'nothing overdue', over.length ? 'bad' : 'ok') +
      stat('Due this week', week.length, 'today to Sunday', week.length ? 'warn' : 'ok') +
      stat('Due in 14 days', soon.length, 'book them in', soon.length ? 'warn' : 'ok') +
      stat('Due in 6 months', items.length, 'across ' + (WS.liveVehicles().length - vorVeh.length) + ' vehicles on the road') +
      stat('Vehicles off the road', vorVeh.length, vorVeh.length ? 'left off this list' : 'all running', vorVeh.length ? 'bad' : 'ok') +
      '</div>' +
      '<div class="card"><div class="ch"><h2>The next six months</h2></div>' +
      '<div class="chart">' + months.map(function (mo, i) {
        return '<div class="cb"><div class="vl">' + counts[i] + '</div>' +
          '<div class="bar2' + (i === 0 ? '' : ' ok') + '" style="height:' + Math.max(3, counts[i] / max * 120) + 'px"></div>' +
          '<div class="lb">' + esc(mo.label) + '</div></div>';
      }).join('') + '</div></div>' +
      (O.compFilter === 'overdue' ? '<div class="note" id="cFilt" style="margin:14px 0 10px;display:flex;align-items:center;gap:10px;flex-wrap:wrap"><b>Showing overdue only.</b>' +
        '<button type="button" class="btn alt sm" id="cAll">Show everything</button></div>' : '') +
      '<div class="vcards" id="compCards">' +
      (O.compFilter === 'overdue' ? over : items.concat(linked).sort(function (a, b) { return a.st.days - b.st.days; })).slice(0, 60).map(function (i) {
        var o = WS.operator(i.vehicle.operatorId), lk = WS.compSkipped(i), lj = lk && lk.job ? WS.job(lk.job) : null;
        if (lk && lk.job) return '<div class="vcard ccard ok" data-comp="' + i.vehicle.id + '" data-clinked="' + esc(i.key) + '">' +
          '<div class="vc-top"><span class="rl-plate">' + esc(i.vehicle.reg) + '</span>' + pill('Booked in: ' + (lk.jobNo || ''), 'ok') + '</div>' +
          '<div class="vc-mk">' + esc(i.kind) + ' <span class="muted">was due ' + WS.dateShort(i.date) + '</span></div>' +
          '<div style="font-size:15px;font-weight:800;color:var(--ok,#1f8a4c);margin:4px 0">Booked in: ' + esc(lk.jobNo || '') + (lj ? ' (' + esc(WS.compJobWhere(lj)) + ')' : '') + '</div>' +
          '<div class="muted sm">' + esc((i.vehicle.make + ' ' + i.vehicle.model).trim()) + (o ? ' · ' + esc(o.name) : '') + '</div>' +
          '<div class="vc-act" style="display:flex;flex-wrap:wrap;gap:6px">' + (lj ? '<button class="btn sm" data-cjob="' + esc(lj.id) + '">Open job</button>' : '') +
          '<button class="btn alt sm" data-cundo="' + i.vehicle.id + '" data-key="' + esc(i.key) + '">Unlink</button></div></div>';
        return '<div class="vcard ccard ' + i.st.cls + '" data-comp="' + i.vehicle.id + '">' +
          '<div class="vc-top"><span class="rl-plate">' + esc(i.vehicle.reg) + '</span>' + pill(i.st.label, i.st.cls) + '</div>' +
          '<div class="vc-mk">' + esc(i.kind) + ' <span class="muted">due ' + WS.dateShort(i.date) + '</span></div>' +
          '<div class="muted sm">' + esc((i.vehicle.make + ' ' + i.vehicle.model).trim()) + (o ? ' · ' + esc(o.name) : '') + '</div>' +
          '<div class="vc-act" style="display:flex;flex-wrap:wrap;gap:6px"><button class="btn sm" data-cdone="' + i.vehicle.id + '" data-key="' + esc(i.key) + '" style="background:#1f8a4c;border-color:#1f8a4c;font-weight:800">Done</button>' +
          (WS.compOpenJobs(i.vehicle).length ? '<button class="btn sm" data-clink="' + i.vehicle.id + '" data-key="' + esc(i.key) + '" style="font-weight:800">Already booked in</button>' : '') +
          '<button class="btn sm" data-book="' + i.vehicle.id + '" data-kind="' + esc(i.kind) + '">Book in</button>' +
          (O.vcalAct ? '<button class="btn alt sm" data-cmail="' + i.vehicle.id + '">Email or call</button>' : '') +
          '<button class="btn alt sm" data-cskip="' + i.vehicle.id + '" data-key="' + esc(i.key) + '">Not doing this one</button></div></div>';
      }).join('') + '</div>' +
      (items.length > 60 ? '<div class="hint" style="margin-top:10px">Showing the first 60. Export the CSV for the lot.</div>' : '') +
      (function () {
        var recent = [];
        WS.state.vehicles.forEach(function (v) { (v.compDone || []).forEach(function (e, k) { if (e && WS.daysBetween(String(e.at).slice(0, 10), WS.day(0)) <= 14) recent.push({ v: v, e: e, k: k }); }); });
        recent.sort(function (a, b) { return String(b.e.at).localeCompare(String(a.e.at)); });
        return recent.length ? '<details class="card" id="cDone" style="margin-top:16px"' + (O.compOpen === 'done' ? ' open' : '') + '><summary ' + sum + '>Marked done in the last 14 days (' + recent.length + ')</summary>' +
          '<ul class="feed">' + recent.slice(0, 100).map(function (x) {
            return '<li><div><div class="t"><span class="rl-plate">' + esc(x.v.reg) + '</span> ' + esc(x.e.kind) + ' <span class="muted">was due ' + esc(WS.dateUK(x.e.was)) + '</span></div>' +
              '<div class="s">Done ' + esc(WS.dateShort(x.e.doneOn)) + ', next due ' + esc(WS.dateShort(x.e.next)) + '. ' + esc(x.e.by) + ', ' + esc(WS.whenUK ? WS.whenUK(x.e.at) : x.e.at) + (x.e.note ? '. ' + esc(x.e.note) : '') + '</div></div>' +
              '<button class="btn alt sm" style="margin-left:auto" data-cdundo="' + x.v.id + '" data-idx="' + x.k + '">Undo</button></li>';
          }).join('') + '</ul></details>' : '';
      })() +
      (hidden.length ? '<details class="card" id="cHidden" style="margin-top:16px"' + (O.compOpen === 'hidden' ? ' open' : '') + '><summary ' + sum + '>Hidden (' + hidden.length + ')</summary>' +
        '<div class="hint" style="margin:6px 0 10px">Marked as not doing. Each one comes back when that vehicle\'s next date is due.</div>' +
        '<ul class="feed">' + hidden.map(function (i) {
          var s = WS.compSkipped(i);
          return '<li><div><div class="t"><span class="rl-plate">' + esc(i.vehicle.reg) + '</span> ' + esc(i.kind) + ' <span class="muted">due ' + WS.dateShort(i.date) + '</span></div>' +
            '<div class="s">' + esc(s.reason) + (s.note ? ': ' + esc(s.note) : '') + '</div></div>' +
            '<button class="btn alt sm" style="margin-left:auto" data-cundo="' + i.vehicle.id + '" data-key="' + esc(i.key) + '">Undo</button></li>';
        }).join('') + '</ul></details>' : '') +
      (vorVeh.length ? '<details class="card" id="cVor" style="margin-top:16px"' + (O.compOpen === 'vor' ? ' open' : '') + '><summary ' + sum + '>Off the road (' + vorVeh.length + ')</summary>' +
        '<div class="hint" style="margin:6px 0 10px">Not counted above. Put a vehicle back on the road from its file and its dates come straight back.</div>' +
        '<ul class="feed">' + vorVeh.map(function (v) {
          var due = all.filter(function (i) { return i.vehicle === v; });
          return '<li><div><div class="t"><span class="rl-plate">' + esc(v.reg) + '</span> ' + esc((v.make + ' ' + v.model).trim()) + '</div>' +
            '<div class="s">' + (due.length ? due.map(function (i) { return esc(i.kind) + ' ' + esc(i.st.short); }).join(' · ') : 'nothing due in six months') + '</div></div>' +
            '<button class="btn alt sm" style="margin-left:auto" data-cveh="' + v.id + '">Open</button></li>';
        }).join('') + '</ul></details>' : '');
  };


  /* Done (15 Dec: "can we add a button that says done ... it's pulling stuff that we know that we've done that's on Truckfile
     ... the customer can now see on the portal ... we're really keen to get this figure down"). For an item already done
     (on Truckfile, or anywhere): the date it was done and the next due date. The next due is worked out the way the system
     does it and can be changed before saving:
       PMI: the vehicle's own PMI interval (pmiWeeks, 6 weeks if none) after the day it was done, as a signed off sheet does
       Annual test (MOT): 12 months after. Tacho calibration: 2 years after. LOLER: 6 months after (lifting gear on a
       vehicle). Laden brake test: 12 months after (check: some customers want one at every PMI).
     Saving moves the vehicle's due date on, so the office, Home, the calendar, the counts and the customer portal all show the
     new date at once. Kept on the vehicle (compDone, the newest 50) with who, when, the date it was done and the date it
     replaced; Undo puts the old due date back if nothing has moved it since. */
  WS.COMP_NEXT = { nextPmi: { months: 0, why: 'the PMI interval' }, annualTest: { months: 12, why: '12 months' }, tacho: { months: 24, why: '2 years' }, loler: { months: 6, why: '6 months' }, brakeTest: { months: 12, why: '12 months' } };
  WS.compNextDue = function (v, key, doneOn) {
    if (!/^\d{4}-\d\d-\d\d$/.test(doneOn || '')) return '';
    if (key === 'nextPmi') return WS.isoAdd(doneOn, (+v.pmiWeeks || 6) * 7);
    var r = WS.COMP_NEXT[key]; if (!r) return '';
    var d = WS.parse(doneOn), day = d.getDate(); d.setDate(1); d.setMonth(d.getMonth() + r.months);
    var last = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate(); d.setDate(Math.min(day, last));
    return WS.iso(d);
  };
  function compWho() { var u = WS.me && WS.me(); return (u && (((u.first || '') + ' ' + (u.last || '')).trim() || u.name)) || 'Office'; }
  O.compDone = function (vid, key) {
    var v = WS.vehicle(vid);
    var it = v && WS.dueItemsAll(183).filter(function (i) { return i.vehicle === v && i.key === key; })[0];
    if (!it) return;
    var T = WS.day(0), d0 = T, rule = key === 'nextPmi' ? (+v.pmiWeeks || 6) + ' weeks (this vehicle\'s PMI interval)' : (WS.COMP_NEXT[key] || {}).why || '';
    O.modal('Done: ' + v.reg + ' ' + it.kind,
      '<div class="hint" style="margin-bottom:10px;font-size:15px">' + esc(it.kind) + ' was due ' + esc(WS.dateUK(it.date)) + '. Say when it was done and the next one moves on, here and on the customer\'s portal.</div>' +
      '<label class="f"><span class="lb">Done on</span><input class="in" type="date" id="cdOn" max="' + T + '" value="' + d0 + '" style="max-width:220px;font-size:16px;font-weight:700"></label>' +
      '<label class="f"><span class="lb">Next ' + esc(it.kind) + ' due</span><input class="in" type="date" id="cdNext" value="' + esc(WS.compNextDue(v, key, d0)) + '" style="max-width:220px;font-size:16px;font-weight:700"></label>' +
      '<div class="muted sm" id="cdRule">Worked out as ' + esc(rule) + ' after the day it was done. Change it if it is different.</div>' +
      '<div class="flagbox" id="cdWarn" style="display:none;margin-top:8px;font-weight:700"></div>' +
      '<label class="f" style="margin-top:8px"><span class="lb">Note (optional)</span><input class="in" id="cdNote" maxlength="120" placeholder="Like: done on Truckfile, sheet on file"></label>',
      'Mark as done', function () {
        var on = $('cdOn').value, nx = $('cdNext').value, note = $('cdNote').value.trim();
        if (!/^\d{4}-\d\d-\d\d$/.test(on) || on > T) { WS.toast('Put in the day it was done (today or before).', 'bad'); return; }
        if (!/^\d{4}-\d\d-\d\d$/.test(nx) || nx <= on) { WS.toast('Put in the next due date, after the day it was done.', 'bad'); return; }
        var was = v[key];
        if (was !== it.date) { WS.toast(v.reg + ' ' + it.kind + ' has just been changed on another device. Nothing was changed.', 'bad'); O.closeModal(); O.render(); return; }
        v[key] = nx;
        if (key === 'nextPmi') { v.lastPmi = on; v.pmiMoves = {}; }
        if (v.compSkip && v.compSkip[key]) delete v.compSkip[key];
        v.compDone = (v.compDone || []).concat([{ key: key, kind: it.kind, was: was, doneOn: on, next: nx, note: note, by: compWho(), at: WS.nowStamp() }]).slice(-50);
        WS.audit(v, compWho(), it.kind + ' due ' + WS.dateUK(was) + ' marked done on ' + WS.dateUK(on) + ', next due ' + WS.dateUK(nx) + (note ? ' (' + note + ')' : ''));
        WS.save(); O.closeModal(); O.render();
        WS.toast(v.reg + ' ' + it.kind + ' done. Next due ' + WS.dateShort(nx) + '.', 'ok');
      });
    /* a next due already past still counts as overdue: said in the box, so the latest date it was done goes in */
    var warn = function () { var n = $('cdNext') && $('cdNext').value, w = $('cdWarn'); if (!w) return; var past = /^\d{4}-\d\d-\d\d$/.test(n) && n < T;
      w.style.display = past ? '' : 'none'; w.textContent = past ? 'That next due date (' + WS.dateUK(n) + ') has already passed, so it will still show as overdue. If it has been done since, put the latest date it was done.' : ''; };
    var on = $('cdOn'); if (on) on.onchange = function () { var n = WS.compNextDue(v, key, this.value); if (n) $('cdNext').value = n; warn(); };
    if ($('cdNext')) $('cdNext').onchange = warn;
    warn();
  };
  /* undo the newest Done on that vehicle and item, while its due date is still the one Done set */
  O.compUndoDone = function (vid, idx) {
    var v = WS.vehicle(vid), e = v && (v.compDone || [])[+idx];
    if (!e) return;
    if (v[e.key] !== e.next) { WS.toast(v.reg + ' ' + e.kind + ' due date has moved on since (now ' + (v[e.key] ? WS.dateShort(v[e.key]) : 'none') + '), so it is left as it is.', 'bad'); return; }
    v[e.key] = e.was;
    v.compDone = v.compDone.filter(function (x, k) { return k !== +idx; });
    WS.audit(v, compWho(), e.kind + ' Done undone: due ' + WS.dateShort(e.was) + ' again');
    WS.save(); O.render();
    WS.toast(v.reg + ' ' + e.kind + ' back to due ' + WS.dateShort(e.was) + '.', 'ok');
  };


  /* Already booked in (16 Dec, the office video: "This job here, DE14LHJ, it's expired. It's here at our yard ... If I click Done,
     it comes up when it was done on, but it weren't done then. Is there an option to say that it's booked in already with the
     job raised? ... I don't want to create a new job"). Links the due item to a job already open for that lorry (the same reg,
     a second record of it too), no new job. Kept as the item's "not doing" entry with the job on it, v.compSkip[key] =
     { date, reason: 'Already booked in', job, jobNo, by, at }, so every count, the calendar and the customer's portal leave it
     off the overdue list (the portal shows the booked job) with nothing new on the server. The planner card says Booked in:
     JC#### and where it is. When that job is finished (passed QC) the item is done by itself: on the MOT's test date for an
     annual test when one was put in, else the day it passed QC, and the next due moves on as Done does. A job cancelled, or the
     due date moved on another way (a signed off sheet), takes the link off. Unlink puts it back. */
  function regKey(v) { return String((v && v.reg) || '').replace(/\s+/g, '').toUpperCase(); }
  WS.compOpenJobs = function (v) {
    var k = regKey(v); if (!k) return [];
    var ids = {}; WS.state.vehicles.forEach(function (x) { if (regKey(x) === k) ids[x.id] = 1; });
    return (WS.state.jobs || []).filter(function (j) { return j && ids[j.vehicleId] && j.status !== 'done' && j.status !== 'cancelled'; })
      .sort(function (a, b) { return String(b.date || '').localeCompare(String(a.date || '')); });
  };
  WS.compJobWhere = function (j) {
    if (!j) return '';
    if (j.yard && j.yard.in && !j.yard.out && j.status !== 'cancelled') return 'in the yard';
    return { booked: j.date ? 'booked for ' + WS.dateShort(j.date) : 'booked', in_progress: 'being worked on', waiting_parts: 'waiting on parts', qc: 'at QC',
      waiting_auth: 'waiting for the customer\'s OK', hold: 'on hold', done: 'finished', cancelled: 'cancelled' }[j.status] || j.status;
  };
  O.compLink = function (vid, key) {
    var v = WS.vehicle(vid);
    var it = v && WS.dueItemsAll(183).filter(function (i) { return i.vehicle === v && i.key === key; })[0];
    if (!it) return;
    var js = WS.compOpenJobs(v);
    if (!js.length) { WS.toast('No job is open for ' + v.reg + '. Use Book in to make one.', 'bad'); return; }
    O.modal('Already booked in: ' + v.reg + ' ' + it.kind,
      '<div class="hint" style="margin-bottom:10px;font-size:15px">' + esc(it.kind) + ' was due ' + esc(WS.dateUK(it.date)) + '. Pick the job it is booked in on. No new job is made. When that job is finished the ' + esc(it.kind) + ' is marked done and the next one moves on.</div>' +
      js.map(function (j, n) {
        var w = WS.compJobWhere(j);
        return '<label style="display:flex;gap:10px;align-items:center;padding:10px;border:2px solid var(--line);border-radius:10px;margin-bottom:8px;cursor:pointer"><input type="radio" name="clJob" value="' + esc(j.id) + '"' + (n === 0 ? ' checked' : '') + '>' +
          '<span><b style="font-size:16px">' + esc(j.no) + '</b> ' + esc(j.type || '') + '<div class="muted sm">' + esc(w) + (j.date ? ', ' + esc(WS.dateShort(j.date)) : '') + '</div></span></label>';
      }).join(''),
      'Link to this job', function (mask) {
        var r = mask.querySelector('input[name="clJob"]:checked'), j = r && WS.job(r.value);
        if (!j) { WS.toast('Pick the job.', 'bad'); return; }
        if (v[key] !== it.date) { WS.toast(v.reg + ' ' + it.kind + ' has just been changed on another device. Nothing was changed.', 'bad'); O.closeModal(); O.render(); return; }
        v.compSkip = v.compSkip || {};
        v.compSkip[key] = { date: it.date, reason: 'Already booked in', note: j.no, job: j.id, jobNo: j.no, by: compWho(), at: new Date().toISOString() };
        WS.audit(v, compWho(), it.kind + ' due ' + WS.dateUK(it.date) + ': already booked in on ' + j.no);
        WS.save(); O.closeModal(); O.render();
        WS.toast(v.reg + ' ' + it.kind + ' is booked in on ' + j.no + '. It comes off the overdue list.', 'ok');
      });
  };
  /* the linked job finished: done by itself; cancelled or the date moved: the link comes off */
  WS.compLinkSweep = function () {
    var n = 0, T = WS.day(0);
    (WS.state.vehicles || []).forEach(function (v) {
      var sk = v && v.compSkip; if (!sk) return;
      Object.keys(sk).forEach(function (key) {
        var s = sk[key]; if (!s || !s.job) return;
        var j = WS.job(s.job), kind = (WS.DUE_KINDS.filter(function (k) { return k.key === key; })[0] || {}).label || key;
        if (v[key] !== s.date) { delete sk[key]; n++; return; }   // moved on another way (a signed off sheet, the DVSA): nothing to do
        if (!j || j.status === 'cancelled') { delete sk[key]; WS.audit(v, 'The system', kind + ': ' + (s.jobNo || 'the job') + ' was cancelled, back on the planner'); n++; return; }
        if (j.status !== 'done') return;
        var mt = j.motTest && /^\d{4}-\d\d-\d\d$/.test(j.motTest.date || '') && j.motTest.date <= T ? j.motTest.date : '';
        var on = key === 'annualTest' && mt ? mt : j.qc && /^\d{4}-\d\d-\d\d/.test(j.qc.at || '') ? String(j.qc.at).slice(0, 10) : j.date && j.date <= T ? String(j.date).slice(0, 10) : T;
        var nx = WS.compNextDue(v, key, on);
        if (!nx || nx <= on) return;
        v[key] = nx;
        if (key === 'nextPmi') { v.lastPmi = on; v.pmiMoves = {}; }
        delete sk[key];
        v.compDone = (v.compDone || []).concat([{ key: key, kind: kind, was: s.date, doneOn: on, next: nx, note: 'Done on ' + (s.jobNo || j.no), by: 'The system', at: WS.nowStamp(), job: j.id }]).slice(-50);
        WS.audit(v, 'The system', kind + ' due ' + WS.dateUK(s.date) + ' done on ' + (s.jobNo || j.no) + ' (' + WS.dateUK(on) + '), next due ' + WS.dateUK(nx));
        n++;
      });
    });
    return n;
  };
  if (O.render && !O.render._compLink) {
    var rd0 = O.render, sweeping = false;
    O.render = function () {
      if (!sweeping) { sweeping = true; try { if (WS.compLinkSweep()) WS.save(); } catch (e) { console.warn('compliance links', e); } sweeping = false; }
      return rd0.apply(this, arguments);
    };
    O.render._compLink = true;
  }

  O.compSkip = function (vid, key) {
    var v = WS.vehicle(vid);
    var it = v && WS.dueItemsAll(183).filter(function (i) { return i.vehicle === v && i.key === key; })[0];
    if (!it) return;
    O.modal('Not doing ' + v.reg + ' ' + it.kind,
      '<div class="hint" style="margin-bottom:10px">Takes this one off the list and the counts. The next ' + esc(it.kind) + ' for ' + esc(v.reg) + ' still shows when it comes round.</div>' +
      WS.COMP_REASONS.map(function (r, n) {
        return '<label style="display:flex;gap:8px;align-items:center;padding:6px 0;cursor:pointer"><input type="radio" name="cskR" value="' + esc(r) + '"' + (n === 0 ? ' checked' : '') + '> ' + esc(r) + '</label>';
      }).join('') +
      '<label class="f" style="margin-top:8px"><span class="lb">Note (optional)</span><input class="in" id="cskNote" placeholder="Who does it now, say"></label>',
      'Take it off', function (mask) {
        var r = mask.querySelector('input[name="cskR"]:checked');
        var note = mask.querySelector('#cskNote').value.trim();
        if (r && r.value === 'Other' && !note) { WS.toast('Add a short note for Other.', 'bad'); return; }
        v.compSkip = v.compSkip || {};
        v.compSkip[key] = { date: it.date, reason: r ? r.value : 'Other', note: note, at: new Date().toISOString() };
        WS.save(); O.closeModal(); O.render();
        WS.toast(v.reg + ' ' + it.kind + ' taken off the list.', 'ok');
      });
  };

  W.compliance = function () {
    var ca = $('cAll');
    if (ca) ca.onclick = function () { O.compFilter = ''; O.render(); };
    ['cHidden', 'cVor', 'cDone'].forEach(function (id) {
      var el = $(id);
      if (el) el.ontoggle = function () { O.compOpen = el.open ? ({ cHidden: 'hidden', cVor: 'vor', cDone: 'done' })[id] : ''; };
    });
    document.querySelectorAll('[data-clink]').forEach(function (b) { b.onclick = function (e) { e.stopPropagation(); O.compLink(b.dataset.clink, b.dataset.key); }; });
    document.querySelectorAll('[data-cjob]').forEach(function (b) { b.onclick = function (e) { e.stopPropagation(); O.jobCard(b.dataset.cjob); }; });
    document.querySelectorAll('[data-cdone]').forEach(function (b) { b.onclick = function (e) { e.stopPropagation(); O.compDone(b.dataset.cdone, b.dataset.key); }; });
    document.querySelectorAll('[data-cdundo]').forEach(function (b) { b.onclick = function () { O.compUndoDone(b.dataset.cdundo, b.dataset.idx); }; });
    document.querySelectorAll('[data-cskip]').forEach(function (b) { b.onclick = function (e) { e.stopPropagation(); O.compSkip(b.dataset.cskip, b.dataset.key); }; });
    document.querySelectorAll('[data-cundo]').forEach(function (b) {
      b.onclick = function () {
        var v = WS.vehicle(b.dataset.cundo);
        if (!v || !v.compSkip) return;
        var was = v.compSkip[b.dataset.key];
        if (was && was.job) WS.audit(v, compWho(), 'Unlinked from ' + (was.jobNo || 'the job') + ': back on the planner');
        delete v.compSkip[b.dataset.key];
        WS.save(); O.render();
        WS.toast(v.reg + ' back on the list.', 'ok');
      };
    });
    document.querySelectorAll('[data-cveh]').forEach(function (b) { b.onclick = function () { O.vehicleFile(b.dataset.cveh); }; });
    document.querySelectorAll('[data-cmail]').forEach(function (b) { b.onclick = function (e) { e.stopPropagation(); O.vcalAct(b.dataset.cmail); }; });
    document.querySelectorAll('[data-comp]').forEach(function (c) { c.onclick = function (e) { if (e.target.closest('button')) return; O.vehicleFile(c.dataset.comp); }; });
    document.querySelectorAll('[data-book]').forEach(function (b) {
      b.onclick = function (e) {
        if (e) e.stopPropagation();
        var v = WS.vehicle(b.dataset.book);
        var k = b.dataset.kind;
        var t = k === 'PMI' ? 'PMI' : k === 'LOLER' ? 'LOLER' : k === 'Annual test' ? 'MOT' : 'PMI';   // an MOT is one job (8 Dec)
        O.bookinDraft = { op: v.operatorId, veh: v.id, type: t, est: WS.stdTime(t) };
        O.go('bookin');
      };
    });
    var rm = $('cRemind');
    if (rm) rm.onclick = function () {
      var soon = WS.dueItems(14);
      var byOp = {};
      soon.forEach(function (i) { (byOp[i.vehicle.operatorId] = byOp[i.vehicle.operatorId] || []).push(i); });
      var n = 0;
      Object.keys(byOp).forEach(function (opId) {
        var o = WS.operator(opId);
        if (!o) return;
        WS.notify(o.contact + ', ' + o.name, WS.channels(), 'Compliance due in the next 14 days',
          byOp[opId].length + ' item' + (byOp[opId].length > 1 ? 's' : '') + ' due: ' +
          byOp[opId].slice(0, 4).map(function (i) { return i.vehicle.reg + ' ' + i.kind; }).join(', ') + '. Reply to book them in.', 'reminder');
        n++;
      });
      WS.save();
      WS.toast('Reminder sent to ' + n + ' operator' + (n > 1 ? 's' : '') + ' by ' + WS.channels() + '.', 'ok');
    };
    $('cExp').onclick = function () {
      var rows = [['Reg', 'Make', 'Model', 'Operator', 'Item', 'Due', 'Days', 'Status']];
      WS.dueItemsAll(183).forEach(function (i) {
        var s = WS.compSkipped(i);
        rows.push([i.vehicle.reg, i.vehicle.make, i.vehicle.model, (WS.operator(i.vehicle.operatorId) || {}).name || '', i.kind, i.date, i.st.days,
          i.vehicle.vor ? 'Off the road' : s ? 'Not doing: ' + s.reason + (s.note ? ' (' + s.note + ')' : '') : 'To do']);
      });
      WS.download('compliance-' + WS.day(0) + '.csv', WS.csv(rows));
      WS.toast('Compliance planner downloaded.', 'ok');
    };
  };

/* ============================ Earned Recognition ============================ */
  S.er = function () {
    var e = WS.erStats(), t = WS.state.settings.erTargets;
    function g(v, target, higher) {
      var ok = higher === false ? v <= target : v >= target;
      return ok ? 'ok' : v >= target * 0.9 ? 'warn' : 'bad';
    }
    return head('Earned Recognition', 'The numbers the DVSA looks at, worked out from your own records',
      '<button class="btn alt sm" id="erExp">Export the quarterly report</button>') +
      '<div class="note" style="margin-bottom:16px">Earned Recognition means the DVSA checks your data instead of stopping your vehicles. ' +
      'These four figures are what they want to see, reported every four weeks. The system works them out as the work happens.</div>' +
      '<div class="kpi" style="margin-bottom:18px">' +
      kpi('PMIs done on time', e.pmiOnTime + '%', 'target ' + t.pmiOnTime + '% · ' + e.pmiCount + ' inspections', g(e.pmiOnTime, t.pmiOnTime), e.pmiOnTime) +
      kpi('Defects per inspection', e.defectsPerPmi, 'target under ' + t.defectsPerPmi, g(e.defectsPerPmi, t.defectsPerPmi, false), Math.min(100, e.defectsPerPmi / t.defectsPerPmi * 100)) +
      kpi('MOT first time pass', e.motFirstTime + '%', 'target ' + t.motFirstTime + '%', g(e.motFirstTime, t.motFirstTime), e.motFirstTime) +
      kpi('Driver checks done', e.driverChecks + '%', e.checksToday + ' of ' + e.driverCount + ' drivers today', g(e.driverChecks, t.driverChecks), e.driverChecks) +
      '</div>' +
      '<div class="grid g2">' +
      '<div class="card"><div class="ch"><h2>What would fail an audit today</h2></div>' +
      (e.overdue ? '<div class="flagbox"><b>' + e.overdue + ' compliance items are overdue.</b> An auditor would open on this. ' +
        '<button class="btn alt sm" data-go="compliance" style="margin-top:8px">Deal with them</button></div>' : '') +
      '<ul class="feed">' +
      [['Inspection records kept 15 months', 'Every signed sheet is locked and kept, with a full audit trail', true],
       ['Brake performance at every PMI', 'The sheet will not sign off without the three figures', true],
       ['Records cannot be altered after sign off', 'Locked, with who signed and when', true],
       ['Forward planner at least 6 months', 'The compliance planner runs six months out', true],
       ['Driver defect reports kept and actioned', 'Every check is stored and turns into a job card', true]].map(function (x) {
        return '<li><div class="ic ok">✓</div><div><div class="t">' + esc(x[0]) + '</div><div class="s">' + esc(x[1]) + '</div></div></li>';
      }).join('') + '</ul></div>' +
      '<div class="card"><div class="ch"><h2>Four week submission</h2></div>' +
      '<div class="hint">This is the file the scheme asks for. It pulls straight out of the job cards, so nobody has to build it by hand at month end.</div>' +
      '<div class="tablewrap" style="margin-top:12px"><table class="tbl"><tbody>' +
      '<tr><td>Vehicles on the licence</td><td class="num b">' + WS.liveVehicles().length + '</td></tr>' +
      '<tr><td>Safety inspections in the period</td><td class="num b">' + e.pmiCount + '</td></tr>' +
      '<tr><td>Inspections on time</td><td class="num b">' + e.pmiOnTime + '%</td></tr>' +
      '<tr><td>Driver defect reports</td><td class="num b">' + WS.state.checks.filter(function (c) { return c.defects.length; }).length + '</td></tr>' +
      '<tr><td>Vehicles off the road now</td><td class="num b">' + WS.liveVehicles().filter(function (v) { return v.vor; }).length + '</td></tr>' +
      '</tbody></table></div></div></div>';
  };

  W.er = function () {
    $('erExp').onclick = function () {
      var e = WS.erStats();
      var rows = [['Earned Recognition four week report', WS.dateUK(WS.day(0))], [],
        ['Measure', 'Result', 'Target'],
        ['PMIs done on time %', e.pmiOnTime, WS.state.settings.erTargets.pmiOnTime],
        ['Defects per inspection', e.defectsPerPmi, WS.state.settings.erTargets.defectsPerPmi],
        ['MOT first time pass %', e.motFirstTime, WS.state.settings.erTargets.motFirstTime],
        ['Driver checks completed %', e.driverChecks, WS.state.settings.erTargets.driverChecks],
        [], ['Vehicle', 'Operator', 'Last PMI', 'Next PMI', 'Annual test', 'Status']];
      WS.liveVehicles().forEach(function (v) {
        rows.push([v.reg, (WS.operator(v.operatorId) || {}).name || '', v.lastPmi, v.nextPmi, v.annualTest, v.vor ? 'VOR' : 'In service']);
      });
      WS.download('earned-recognition-' + WS.day(0) + '.csv', WS.csv(rows));
      WS.toast('Quarterly report downloaded.', 'ok');
    };
    O.wireGo();
  };

  /* ============================ timesheets ============================ */
  S.timesheets = function () {
    var p = WS.payroll(O.tsWeek);
    return head('Timesheets', 'Straight off the clock ons. Replaces the paper sheets.',
      '<button class="btn alt sm" id="tPrev">‹ Week before</button>' +
      '<button class="btn alt sm" id="tThis">This week</button>' +
      '<button class="btn alt sm" id="tNext">Week after ›</button>' +
      '<button class="btn" id="tExp">Export CSV</button>') +
      '<div class="card tight" style="margin-bottom:14px"><b>Week beginning ' + WS.dateUK(p.start) + '</b>' +
      '<span class="muted sm"> · ' + WS.hrs(p.rows.reduce(function (s, r) { return s + r.total; }, 0)) + ' paid across ' + p.rows.length + ' fitters (clock on to clock off, less lunch)</span></div>' +
      tsBar() +
      '<div class="tablewrap scroller"><table class="tbl wkgrid"><thead><tr><th>Fitter</th>' +
      p.days.map(function (d) { return '<th class="num">' + WS.dow3(d) + '<div class="muted sm">' + WS.dateShort(d).slice(0, 2) + '</div></th>'; }).join('') +
      '<th class="num">Total</th><th class="num">Time off</th><th class="num">Sold</th><th class="num">Recovery</th></tr></thead><tbody>' +
      p.rows.map(function (r) {
        var offT = 0;
        var tbl = WS.timeBreakLink ? WS.timeBreakLink(r.fitter.id, p.days[0], p.days[p.days.length - 1], r.total) : '';   // where the time went (8 Dec)
        return '<tr' + (tbl ? ' data-tbrow="1" style="cursor:pointer"' : '') + '><td>' + esc(r.fitter.name) + '<div class="muted sm">' + esc(r.fitter.role) + '</div>' + (tbl ? '<div>' + tbl + '</div>' : '') + '</td>' +
          r.days.map(function (h, di) {
            // a day off (holiday, sick, other) shows on the day with its paid hours, counted apart from the clock (3 Dec 13:30)
            var d = p.days[di], oh = WS.offHours ? WS.offHours(r.fitter.id, d) : 0, oe = oh ? WS.timeOff(r.fitter.id, d) : null; offT += oh;
            return '<td class="num">' + (h ? WS.hrs(h) : oe ? '' : '<span class="muted">-</span>') + (oe ? '<div class="sm b" style="color:var(--warn)" data-toff="' + esc(r.fitter.id + '|' + d) + '">' + esc(oe.kind) + ' ' + WS.hrs(oh) + '</div>' : '') + '</td>';
          }).join('') +
          '<td class="num b">' + WS.hrs(r.total) + '</td>' +
          '<td class="num">' + (offT ? WS.hrs(offT) : '<span class="muted">-</span>') + '</td>' +
          '<td class="num">' + WS.payV(WS.money(r.value)) + '</td>' +
          '<td class="num">' + WS.payV(pill(r.util + '%', r.util >= 85 ? 'ok' : r.util >= 70 ? 'warn' : 'bad')) + '</td></tr>';
      }).join('') +
      '<tr style="background:var(--th)"><td class="b">Everyone</td>' +
      p.days.map(function (d, i) {
        var t = p.rows.reduce(function (s, r) { return s + r.days[i]; }, 0);
        return '<td class="num b">' + (t ? WS.hrs(t) : '-') + '</td>';
      }).join('') +
      '<td class="num b">' + WS.hrs(p.rows.reduce(function (s, r) { return s + r.total; }, 0)) + '</td><td></td>' +
      '<td class="num b">' + WS.payV(WS.money(p.rows.reduce(function (s, r) { return s + r.value; }, 0))) + '</td><td></td></tr>' +
      '</tbody></table></div>' +
      '<div class="hint" style="margin-top:10px">Recovery is the share of paid time (clock on to clock off, less lunch) that ends up on an invoice. Anything under 70% is time you are paying for and not selling.</div>';
  };

  /* Sold and Recovery are blurred until the owner types their PIN, so the screen can be shown to the fitters (owner's video,
     3 Dec: "I want to be able to bring this up to the boys... I need this to be blurred out, access PIN only"). Same lock
     as pay: it blurs again after 2 minutes, on leaving the screen, or when the app goes into the background. */
  function tsBar() {
    if (!WS.isOwner || !WS.isOwner()) return '';
    return WS.payOpen()
      ? '<div class="paybar on"><span>Sold and Recovery are showing. They blur again after 2 minutes without touching it.</span><button type="button" class="btn alt sm" data-payhide="1">Blur them</button></div>'
      : '<div class="paybar"><span>Sold and Recovery are blurred, so you can show this to the team. Only you can see them, with your PIN.</span><button type="button" class="btn sm" data-payshow="1">Show figures</button></div>';
  }
  W.timesheets = function () {
    $('tPrev').onclick = function () { O.tsWeek--; O.render(); };
    $('tNext').onclick = function () { O.tsWeek++; O.render(); };
    $('tThis').onclick = function () { O.tsWeek = 0; O.render(); };
    $('tExp').onclick = function () {
      // the download carries Sold and Recovery only once the owner has shown them with the PIN
      var p = WS.payroll(O.tsWeek), money = !!(WS.payOpen && WS.payOpen());
      var rows = [['Fitter', 'Role'].concat(p.days.map(function (d) { return WS.dow3(d) + ' ' + WS.dateShort(d) + ', hours (decimal)'; })).concat(['Total, hours (decimal)', 'Holiday hours', 'Sick hours', 'Other time off hours', 'College hours']).concat(money ? ['Labour sold', 'Recovery %'] : [])];
      p.rows.forEach(function (r) {
        var off = { Holiday: 0, Sick: 0, Other: 0, College: 0 };
        p.days.forEach(function (d) { var oh = WS.offHours ? WS.offHours(r.fitter.id, d) : 0; if (oh) off[WS.timeOff(r.fitter.id, d).kind] = (off[WS.timeOff(r.fitter.id, d).kind] || 0) + oh; });
        rows.push([r.fitter.name, r.fitter.role].concat(r.days).concat([r.total, off.Holiday, off.Sick, off.Other, off.College]).concat(money ? [r.value, r.util] : []));
      });
      WS.download('timesheets-' + p.start + '.csv', WS.csv(rows));
      WS.toast('Timesheets downloaded.', 'ok');
    };
  };

  /* ============================ reports ============================ */
  S.reports = function () {
    var st = WS.state, T = WS.day(0);
    var mStart = new Date(); mStart.setDate(1); mStart.setHours(0, 0, 0, 0);
    var invM = st.invoices.filter(function (i) { return WS.parse(i.date) >= mStart; });
    var rev = invM.reduce(function (s, i) { return s + i.net; }, 0);
    var cost = invM.reduce(function (s, i) { return s + (i.cost || 0); }, 0);
    var margin = rev ? Math.round((rev - cost) / rev * 1000) / 10 : 0;

    var byOp = {};
    st.invoices.forEach(function (i) { byOp[i.operatorId] = (byOp[i.operatorId] || 0) + i.net; });
    var ops = Object.keys(byOp).map(function (k) { return { o: WS.operator(k), v: byOp[k] }; })
      .filter(function (x) { return x.o; }).sort(function (a, b) { return b.v - a.v; });
    var maxOp = Math.max.apply(null, ops.map(function (x) { return x.v; }).concat([1]));

    var byType = {};
    st.jobs.filter(function (j) { return j.status === 'done'; }).forEach(function (j) {
      byType[j.type] = (byType[j.type] || 0) + 1;
    });
    var types = Object.keys(byType).sort(function (a, b) { return byType[b] - byType[a]; });
    var maxT = Math.max.apply(null, types.map(function (t) { return byType[t]; }).concat([1]));

    var p = WS.payroll(0), own = WS.isOwner ? WS.isOwner() : true;   // wage cost per fitter: the owner only, blurred until the owner shows it
    var recov = p.rows.reduce(function (s, r) { return s + r.total; }, 0);
    var sold = p.rows.reduce(function (s, r) { return s + r.value; }, 0);

    /* estimate against actual, the number that decides whether the standard times are right */
    var dn = st.jobs.filter(function (j) { return j.status === 'done' && j.estHours && WS.hoursTaken(j) > 0; });
    var onTime = dn.filter(function (j) { return WS.hoursTaken(j) <= j.estHours * 1.1; }).length;
    var accuracy = dn.length ? Math.round(onTime / dn.length * 100) : 0;

    return head('Reports', 'Where the money and the hours actually go',
      '<button class="btn alt sm" id="rExp">Export the lot</button>') +
      '<div class="kpi" style="margin-bottom:18px">' +
      kpi('Invoiced this month', WS.money0(rev), invM.length + ' invoices', 'ok') +
      kpi('Gross margin', margin + '%', 'after parts and fitter time', margin > 45 ? 'ok' : margin > 30 ? 'warn' : 'bad', margin) +
      kpi('Labour recovery', (recov ? Math.round(sold / (recov * st.settings.labourRate) * 100) : 0) + '%', 'paid time that got sold', 'warn') +
      kpi('Jobs inside the estimate', accuracy + '%', 'of ' + dn.length + ' finished jobs', accuracy > 75 ? 'ok' : accuracy > 55 ? 'warn' : 'bad', accuracy) +
      '</div>' +
      '<div class="grid g2">' +
      '<div class="card"><div class="ch"><h2>Revenue by customer</h2></div>' +
      ops.slice(0, 8).map(function (x) {
        return '<div class="hbar"><div class="nm">' + esc(x.o.name) + '</div>' +
          '<div class="tr"><i style="width:' + Math.max(3, x.v / maxOp * 100) + '%"></i></div>' +
          '<div class="vl">' + WS.money0(x.v) + '</div></div>';
      }).join('') + '</div>' +
      '<div class="card"><div class="ch"><h2>Work by type</h2></div>' +
      types.slice(0, 8).map(function (t) {
        return '<div class="hbar"><div class="nm">' + esc(t) + '</div>' +
          '<div class="tr"><i style="width:' + Math.max(3, byType[t] / maxT * 100) + '%"></i></div>' +
          '<div class="vl">' + byType[t] + ' jobs</div></div>';
      }).join('') + '</div></div>' +
      '<div class="card"><div class="ch"><h2>Fitter productivity this week</h2></div>' + tsBar() +
      '<div class="tablewrap"><table class="tbl"><thead><tr><th>Fitter</th><th class="num">Paid hours</th>' +
      '<th class="num">Labour sold</th>' + (own ? '<th class="num">Wage cost</th><th class="num">Contribution</th>' : '') + '<th class="num">Recovery</th></tr></thead><tbody>' +
      p.rows.map(function (r) {
        var contrib = r.value - r.cost;
        return '<tr><td>' + esc(r.fitter.name) + '</td>' +
          '<td class="num">' + WS.hrs(r.total) + '</td>' +
          '<td class="num">' + WS.payV(WS.money(r.value)) + '</td>' +
          (own ? '<td class="num">' + WS.payV(WS.money(r.cost)) + '</td>' +
          '<td class="num b" style="color:' + (contrib > 0 ? 'var(--ok)' : 'var(--bad)') + '">' + WS.payV(WS.money(contrib)) + '</td>' : '') +
          '<td class="num">' + WS.payV(pill(r.util + '%', r.util >= 85 ? 'ok' : r.util >= 70 ? 'warn' : 'bad')) + '</td></tr>';
      }).join('') + '</tbody></table></div>' +
      '<div class="hint" style="margin-top:10px">' + (own ? 'Contribution is what each fitter brought in after their own wages. It is the number Truckfile and AssetMinder will not show you. Wages are blurred: click one and type your PIN to see them.' : 'Recovery is the clocked time that got sold. Efficiency per fitter is on Money.') + '</div>' +
      '</div>';
  };

  W.reports = function () {
    $('rExp').onclick = function () {
      var st = WS.state, p = WS.payroll(0);
      var rows = [['Workshop report', WS.dateUK(WS.day(0))], [], ['Revenue by customer']];
      var byOp = {};
      st.invoices.forEach(function (i) { byOp[i.operatorId] = (byOp[i.operatorId] || 0) + i.net; });
      Object.keys(byOp).forEach(function (k) { rows.push([(WS.operator(k) || {}).name || '', byOp[k]]); });
      // the fitters' figures go in only once the owner has shown them with the PIN (owner's request, 3 Dec: blurred on office logins too)
      var own = WS.isOwner ? WS.isOwner() : true, shown = own && WS.payOpen && WS.payOpen();
      rows.push([]); rows.push(shown ? ['Fitter', 'Hours (decimal)', 'Labour sold', 'Wage cost', 'Contribution', 'Recovery %'] : ['Fitter', 'Hours (decimal)']);
      p.rows.forEach(function (r) { rows.push(shown ? [r.fitter.name, r.total, r.value, r.cost, r.value - r.cost, r.util] : [r.fitter.name, r.total]); });
      WS.download('workshop-report-' + WS.day(0) + '.csv', WS.csv(rows));
      WS.toast('Report downloaded.', 'ok');
    };
  };

  /* ============================ settings ============================ */
  /* the standard labour rate changed (3 Dec): customers who were on the old standard are offered the new one, ticked; those on a
     rate of their own are listed and left alone. Moving one means it follows the standard from now on (its own rate is taken
     off), logged on the customer. Old customers are left out. */
  O.offerRateMove = function (oldRate, newRate) {
    var live = WS.state.operators.filter(function (o) { return !o.oldCustomer; });
    var same = live.filter(function (o) { return o.labourRate != null && o.labourRate !== '' && Math.abs(+o.labourRate - oldRate) < 0.005; })
      .sort(function (a, b) { return a.name.localeCompare(b.name); });
    var own = live.filter(function (o) { return o.labourRate != null && o.labourRate !== '' && Math.abs(+o.labourRate - oldRate) >= 0.005 && Math.abs(+o.labourRate - newRate) >= 0.005; });
    if (!same.length) { if (own.length) WS.toast(own.length + ' customer' + (own.length === 1 ? ' has' : 's have') + ' a rate of their own and stay on it.', ''); return; }
    O.modal('Move customers to ' + WS.money(newRate) + ' an hour?',
      '<div class="hint" style="margin-bottom:10px">' + same.length + ' customer' + (same.length === 1 ? ' is' : 's are') + ' still on the old standard rate, ' + WS.money(oldRate) + '. Ticked ones move to ' + WS.money(newRate) + ' and follow the standard from now on. Untick any that keep ' + WS.money(oldRate) + '.</div>' +
      '<div class="inline" style="gap:8px;margin-bottom:8px"><button type="button" class="btn alt sm" id="rmAll">Tick all</button><button type="button" class="btn alt sm" id="rmNone">Untick all</button></div>' +
      '<div class="tablewrap" style="max-height:360px;overflow:auto"><table class="tbl"><tbody>' + same.map(function (o) {
        return '<tr><td style="width:30px"><input type="checkbox" data-rmove="' + esc(o.id) + '" checked style="width:18px;height:18px"></td><td>' + esc(o.name) + '</td><td class="num">' + WS.money(oldRate) + '</td></tr>';
      }).join('') + '</tbody></table></div>' +
      (own.length ? '<div class="muted sm" style="margin-top:10px">' + own.length + ' with a rate of their own stay as they are: ' + esc(own.slice(0, 6).map(function (o) { return o.name + ' ' + WS.money(o.labourRate); }).join(', ')) + (own.length > 6 ? ' and ' + (own.length - 6) + ' more' : '') + '.</div>' : ''),
      'Move the ticked ones', function () {
        var u = WS.me && WS.me(), by = (u && (u.first ? u.first + (u.last ? ' ' + u.last : '') : u.name)) || 'Office', n = 0;
        document.querySelectorAll('[data-rmove]').forEach(function (c) {
          if (!c.checked) return; var o = WS.operator(c.dataset.rmove); if (!o) return;
          delete o.labourRate;
          o.rateLog = (o.rateLog || []).concat([{ at: WS.nowStamp(), by: by, what: 'Labour rate ' + WS.money(oldRate) + ' to the standard ' + WS.money(newRate) }]).slice(-20);
          n++;
        });
        WS.save(); O.closeModal(); O.render();
        WS.toast(n ? n + ' customer' + (n === 1 ? '' : 's') + ' moved to ' + WS.money(newRate) + '.' : 'Nobody moved.', 'ok');
      }, 'wide');
    var all = function (on) { document.querySelectorAll('[data-rmove]').forEach(function (c) { c.checked = on; }); };
    if ($('rmAll')) $('rmAll').onclick = function () { all(true); };
    if ($('rmNone')) $('rmNone').onclick = function () { all(false); };
  };
  S.settings = function () {
    var st = WS.state.settings, x = st.xero, own = WS.isOwner ? WS.isOwner() : true;   // cost and pay columns: the owner only
    return head('Settings', 'Everything the system needs to know about the workshop') +

      O.appearanceCard() +
      O.teamCard() +
      (function () {   // their own number first (fleet or trailer number)
        var m = WS.ownFirstMode(), opt = function (v, t, h) { return '<label class="inline" style="gap:8px;align-items:flex-start;margin-bottom:8px;cursor:pointer"><input type="radio" name="vnOwn" value="' + v + '"' + (m === v ? ' checked' : '') + ' style="margin-top:3px"><span><b>' + t + '</b><div class="muted sm">' + h + '</div></span></label>'; };
        return '<div class="card" id="vnCard"><div class="ch"><h2>Vehicles: show their own number first</h2></div>' +
          '<div class="hint" style="margin-bottom:10px">Where a customer has their own number for a vehicle (a fleet or trailer number), which comes first on the planner, board, calendar, job cards, the iPad and quotes. Searching finds a vehicle by either.</div>' +
          opt('cnumber', 'On C number trailers', 'Their number first, then the C number. A vehicle with a real reg shows the reg first.') +
          opt('all', 'On every vehicle', 'Their number first on everything that has one.') +
          opt('off', 'Off', 'The reg or C number always first.') + '</div>';
      })() +

      (function () {   // tyre size and date boxes on the inspection sheet (the demo has the one sheet), off until ticked, like the live system
        return '<div class="card" id="shCard"><div class="ch"><h2>Inspection and service sheets</h2></div>' +
          '<label class="inline" style="gap:8px;align-items:flex-start;cursor:pointer"><input type="checkbox" id="shTyre"' + (st.tyreInfo === true ? ' checked' : '') + ' style="margin-top:3px">' +
          '<span><b>Tyre size and date boxes</b><span class="muted sm" style="display:block">A size box and a DOT date box for every tyre on the sheet, next to the tread. A tyre 10 years old or more shows red. A sheet that already has them keeps showing them.</span></span></label></div>';
      })() +

      (function () {   // credit limits: warn, or stop (4 Dec call)
        if (!WS.creditMode) return '';
        var m = WS.creditMode(), opt = function (v, t, h) { return '<label class="inline" style="gap:8px;align-items:flex-start;margin-bottom:8px;cursor:pointer"><input type="radio" name="crMode" value="' + v + '"' + (m === v ? ' checked' : '') + ' style="margin-top:3px"><span><b>' + t + '</b><div class="muted sm">' + h + '</div></span></label>'; };
        return '<div class="card" id="crCard"><div class="ch"><h2>Credit limits</h2></div>' +
          '<div class="hint" style="margin-bottom:10px">Each customer\'s limit is set on their rate card or their Customers page. For a customer with a limit, when booking in, Pass QC or an invoice would take them to it, or they have an invoice past its due date, the office sees the figures. What happens next:</div>' +
          opt('warn', 'Warn, then carry on', 'The figures show and the office can carry on. It is written on the job.') +
          opt('block', 'Stop until someone says go ahead', 'The owner, and anyone ticked Let work through over a credit limit on Team, can let it through. Anyone with Manage users can too, with a reason typed in. Office logins without See money see On stop, with no figures. It is all written on the job with their name.') +
          '<div><button class="btn" id="crSave">Save</button></div></div>';
      })() +

      (function () {   // the daily overtime rules
        var pr = st.payRules || {}, techs = (st.fitters || []).filter(function (f) { return !f.inactive; });
        return '<div class="card" id="prCard"><div class="ch"><h2>Daily overtime rules</h2></div>' +
          '<label class="inline" style="gap:8px;margin-bottom:10px;cursor:pointer"><input type="checkbox" id="prOn"' + (pr.on ? ' checked' : '') + ' style="width:18px;height:18px"> <b>Work out overtime by these rules on Fitter pay</b></label>' +
          '<div class="row"><label class="f"><span class="lb">Weekend hours times normal rate</span><input class="in" id="prWe" type="number" step="0.05" value="' + (pr.weekendRate || 1.25) + '"></label>' +
          '<label class="f"><span class="lb">Unpaid lunch (minutes)</span><input class="in" id="prLunch" type="number" step="5" min="0" value="' + (pr.lunchMins != null ? pr.lunchMins : 30) + '"></label>' +
          '<label class="f"><span class="lb">Lunch comes off on a day over (hours)</span><input class="in" id="prLunchAfter" type="number" step="0.5" min="0" value="' + (pr.lunchAfter != null ? pr.lunchAfter : 6) + '"></label></div>' +
          '<label class="inline" style="gap:8px;margin-bottom:10px;cursor:pointer"><input type="checkbox" id="prSun"' + (pr.sundayAsSat !== false ? ' checked' : '') + '> Sunday hours paid like Saturday</label>' +
          '<div class="tablewrap"><table class="tbl" id="prTbl"><thead><tr><th>Technician</th><th>On the rules</th><th class="num">Normal day (hours)</th><th>Paid</th></tr></thead><tbody>' + techs.map(function (f) {
            return '<tr><td>' + esc(f.name) + '</td><td><input type="checkbox" data-pron="' + esc(f.id) + '"' + (f.onPayRules ? ' checked' : '') + ' style="width:18px;height:18px"></td><td class="num"><input class="in" data-prday="' + esc(f.id) + '" type="number" step="0.5" min="1" max="14" value="' + (+f.dayHours || 8) + '" style="max-width:90px"></td>' +
              '<td><select class="in" data-prper="' + esc(f.id) + '" style="max-width:130px"><option value="">Not set</option><option value="week"' + (f.payPeriod === 'week' ? ' selected' : '') + '>Weekly</option><option value="month"' + (f.payPeriod === 'month' ? ' selected' : '') + '>Monthly</option></select></td></tr>';
          }).join('') + '</tbody></table></div><button class="btn" id="prSave" style="margin-top:10px">Save the rules</button></div>';
      })() +

      '<div class="card"><div class="ch"><h2>Accounts: Xero</h2>' +
      '<div class="sp">' + (WS.xeroOk() ? pill('connected', 'ok') : pill('not connected', 'warn')) + '</div></div>' +
      '<div class="hint" style="margin-bottom:14px">Paste the API key from your Xero app. Once it is in, every invoice you raise ' +
      'posts itself into Xero as a draft, against the right account code and tax rate, with the registration on it as a tracking category. ' +
      'Nothing is sent until you say so.</div>' +
      '<div class="row">' +
      '<label class="f"><span class="lb">Xero API key</span><input class="in" id="xKey" type="password" placeholder="paste the key here" value="' + esc(x.key) + '"></label>' +
      '<label class="f"><span class="lb">Organisation</span><input class="in" id="xTen" placeholder="' + esc(st.name) + '" value="' + esc(x.tenantName) + '"></label>' +
      '</div>' +
      '<div class="row">' +
      '<label class="f"><span class="lb">Labour account code</span><input class="in" id="xSales" value="' + esc(x.salesAccount) + '"></label>' +
      '<label class="f"><span class="lb">Parts account code</span><input class="in" id="xParts" value="' + esc(x.partsAccount) + '"></label>' +
      '<label class="f"><span class="lb">Tax rate</span><select class="in" id="xTax">' +
      O.opts(['OUTPUT2', 'OUTPUT', 'ZERORATEDOUTPUT', 'NONE'], x.taxType) + '</select></label>' +
      '</div>' +
      '<label class="inline" style="margin:4px 0 14px"><input type="checkbox" id="xAuto"' + (x.autoSend ? ' checked' : '') + '> ' +
      '<span>Push every new invoice straight into Xero</span></label>' +
      '<div class="inline">' +
      '<button class="btn" id="xConn">' + (WS.xeroOk() ? 'Re-check the connection' : 'Connect to Xero') + '</button>' +
      (WS.xeroOk() ? '<button class="btn alt" id="xOff">Disconnect</button>' : '') +
      '</div>' +
      '<div id="xMsg" style="margin-top:12px"></div></div>' +

      '<div class="card"><div class="ch"><h2>The workshop</h2></div>' +
      '<div class="row">' +
      '<label class="f"><span class="lb">Display name</span><input class="in" id="sName" value="' + esc(st.name) + '">' +
      '<span class="hint">Shown on the sidebar, sign in, both phone apps, the portal and invoices. Use the trading name if the workshop trades under another name.</span></label>' +
      '<label class="f"><span class="lb">Short code on the logo</span><input class="in" id="sInit" maxlength="3" value="' + esc(st.initials) + '"></label>' +
      '<label class="f"><span class="lb">Brand colour</span><input class="in swatch" id="sBrand" type="color" value="' + esc(st.brand) + '" style="width:100%;height:42px;padding:3px"></label>' +
      '</div>' +
      '<div class="f"><span class="lb">Logo</span><div class="logoset">' +
      (st.logo ? '<span class="lgprev">' + WS.logoHtml('') + '</span>' : '<span class="muted sm">No logo yet, the short code shows instead</span>') +
      '<label class="btn alt sm" style="cursor:pointer">' + (st.logo ? 'Change' : 'Upload') + '<input type="file" id="sLogo" accept="image/png,image/svg+xml,image/jpeg,image/webp" hidden></label>' +
      (st.logo ? '<button type="button" class="btn alt sm" id="sLogoOff">Remove</button>' : '') + '</div>' +
      '<span class="hint">A wide logo works best. PNG or SVG, under 400 KB.</span></div>' +
      '<label class="f"><span class="lb">Address</span><input class="in" id="sAddr" value="' + esc(st.address) + '"></label>' +
      '<div class="row">' +
      '<label class="f"><span class="lb">Phone</span><input class="in" id="sPhone" value="' + esc(st.phone) + '"></label>' +
      '<label class="f"><span class="lb">Email</span><input class="in" id="sEmail" value="' + esc(st.email) + '"></label>' +
      '<label class="f"><span class="lb">Website</span><input class="in" id="sWeb" value="' + esc(st.web) + '"></label>' +
      '</div>' +
      '<div class="row">' +
      '<label class="f"><span class="lb">VAT number</span><input class="in" id="sVat" value="' + esc(st.vatNo) + '"></label>' +
      '<label class="f"><span class="lb">Company number</span><input class="in" id="sCo" value="' + esc(st.companyNo) + '"></label>' +
      '<label class="f"><span class="lb">O licence</span><input class="in" id="sOp" value="' + esc(st.opLicence) + '"></label>' +
      '</div>' +
      '<label class="f"><span class="lb">Bank details for the invoice</span><input class="in" id="sBank" value="' + esc(st.bank) + '"></label>' +
      '<button class="btn" id="sSave">Save the workshop details</button></div>' +

      '<div class="card"><div class="ch"><h2>Rates and the working day</h2></div>' +
      '<div class="row">' +
      '<label class="f"><span class="lb">Labour rate per hour</span><input class="in" id="sRate" type="number" value="' + st.labourRate + '"></label>' +
      '<label class="f"><span class="lb">Sundries on every invoice £ (blank for none)</span><input class="in" id="sSund" type="number" min="0" step="0.01" value="' + (st.sundries > 0 ? st.sundries : '') + '" placeholder="None"></label>' +
      '<label class="f"><span class="lb">Parts markup %</span><input class="in" id="sMk" type="number" value="' + st.markup + '"></label>' +
      '<label class="f"><span class="lb">VAT %</span><input class="in" id="sVatP" type="number" value="' + st.vat + '"></label>' +
      '</div>' +
      '<div class="row">' +
      '<label class="f"><span class="lb">Day starts at</span><input class="in" id="sStart" type="number" step="0.25" value="' + st.dayStart + '"></label>' +
      '<label class="f"><span class="lb">Hours in a day</span><input class="in" id="sHours" type="number" step="0.5" value="' + st.dayHours + '"></label>' +
      '<label class="f"><span class="lb">Overtime after</span><input class="in" id="sOt" type="number" step="0.5" value="' + st.overtimeAfter + '"></label>' +
      '</div>' +
      '<button class="btn" id="sRates">Save the rates</button></div>' +

      '<div class="card"><div class="ch"><h2>Standard times</h2>' +
      '<div class="sp"><span class="muted sm">What the planner books out for each job</span></div></div>' +
      '<div class="row">' + Object.keys(st.standardTimes).map(function (k) {
        return '<label class="f"><span class="lb">' + esc(k) + '</span>' +
          '<input class="in std" data-std="' + esc(k) + '" type="number" step="0.25" value="' + st.standardTimes[k] + '"></label>';
      }).join('') + '</div>' +
      '<button class="btn" id="sStd">Save the standard times</button></div>' +

      '<div class="card"><div class="ch"><h2>Fitters</h2><div class="sp"><button class="btn alt sm" id="fAdd">Add a fitter</button></div></div>' +
      '<div class="tablewrap"><table class="tbl"><thead><tr><th>Name</th><th class="hide-sm">Role</th><th>PIN</th>' +
      (own ? '<th class="num hide-sm">Cost per hour</th><th class="num">Pay</th>' : '') + '<th class="num">Day</th><th></th></tr></thead><tbody>' +
      st.fitters.map(function (f) {
        return '<tr><td>' + esc(f.name) + '</td><td class="hide-sm muted sm">' + esc(f.role) + '</td>' +
          '<td class="mono">' + esc(f.pin) + '</td>' +
          (own ? '<td class="num hide-sm">' + WS.payV(WS.money(f.costRate)) + '</td>' +
          '<td class="num">' + WS.payV(esc(WS.payLabel(f))) + '</td>' : '') +
          '<td class="num">' + WS.dur(f.dayHours) + '</td>' +
          '<td class="num"><button class="btn alt sm" data-fed="' + f.id + '">Edit</button></td></tr>';
      }).join('') + '</tbody></table></div></div>' +

      '<div class="card"><div class="ch"><h2>Customer rate cards</h2></div>' +
      '<div class="hint" style="margin-bottom:12px">Each customer can have their own labour rate, parts markup and contract discount. ' +
      'The job card and the invoice use it without anybody having to remember.</div>' +
      '<div class="tablewrap"><table class="tbl"><thead><tr><th>Customer</th><th class="num">Labour</th>' +
      '<th class="num">Markup</th><th class="num">Discount</th><th class="num hide-sm">Terms</th>' + (WS.canSeeCredit && WS.canSeeCredit() ? '<th class="num hide-sm">Credit limit</th>' : '') + '<th class="num hide-sm">Portal PIN</th><th></th></tr></thead><tbody>' +
      WS.state.operators.map(function (o) {
        return '<tr><td>' + esc(o.name) + '</td>' +
          '<td class="num">' + WS.money(o.labourRate || st.labourRate) + (o.labourRate && Math.abs(+o.labourRate - +st.labourRate) >= 0.005 ? '<div class="muted sm">their own</div>' : '') + '</td>' +
          '<td class="num">' + (o.markup != null ? o.markup : st.markup) + '%</td>' +
          '<td class="num">' + (o.discount || 0) + '%</td>' +
          '<td class="num hide-sm">' + WS.termsText(o.terms != null && o.terms !== '' ? o.terms : st.paymentTerms != null && st.paymentTerms !== '' ? st.paymentTerms : 30) + '</td>' +
          (WS.canSeeCredit && WS.canSeeCredit() ? '<td class="num hide-sm" data-oclim="' + o.id + '">' + esc(WS.creditText(WS.creditLimitOf(o))) + '</td>' : '') +
          '<td class="num hide-sm mono">' + esc(o.portalPin) + '</td>' +
          '<td class="num"><button class="btn alt sm" data-oed="' + o.id + '">Edit</button></td></tr>';
      }).join('') + '</tbody></table></div></div>' +

      '<div class="card"><div class="ch"><h2>How customers hear from you</h2></div>' +
      '<div class="hint" style="margin-bottom:12px">Pick the ways the system tells operators about ready vehicles, extra work and compliance dates.</div>' +
      '<div class="seg">' +
      '<button class="nb' + (st.notify.whatsapp ? ' on' : '') + '" data-nb="whatsapp">WhatsApp</button>' +
      '<button class="nb' + (st.notify.sms ? ' on' : '') + '" data-nb="sms">Text message</button>' +
      '<button class="nb' + (st.notify.email ? ' on' : '') + '" data-nb="email">Email</button>' +
      '</div></div>' +

      '<div class="card"><div class="ch"><h2>Inspection sheet template</h2></div>' +
      '<div class="hint" style="margin-bottom:12px">' + WS.state.template.length + ' sections, ' +
      WS.state.template.reduce(function (s, x) { return s + x.items.length; }, 0) + ' items, to the DVSA Guide to Maintaining Roadworthiness. ' +
      'A signed sheet always keeps the template it was signed against, so changing this never alters an old record.</div>' +
      WS.state.template.map(function (sec) {
        return '<div class="tag" style="margin:0 6px 6px 0">' + esc(sec.name) + ' <b>' + sec.items.length + '</b></div>';
      }).join('') + '</div>' +

      '<div class="card"><div class="ch"><h2>The other apps</h2></div>' +
      '<div class="row">' +
      '<div><div class="b">Fitter app</div><div class="muted sm" style="margin:4px 0 8px">Phone app for the workshop floor</div>' +
      '<a class="btn alt sm" href="fitter.html" target="_blank">Open it</a></div>' +
      '<div><div class="b">Driver app</div><div class="muted sm" style="margin:4px 0 8px">First use walkaround checks</div>' +
      '<a class="btn alt sm" href="driver.html" target="_blank">Open it</a></div>' +
      '<div><div class="b">Customer portal</div><div class="muted sm" style="margin:4px 0 8px">What your operators log into</div>' +
      '<a class="btn alt sm" href="portal.html" target="_blank">Open it</a></div>' +
      '</div></div>' +

      '<div class="card"><div class="ch"><h2>Demo</h2></div>' +
      '<div class="hint" style="margin-bottom:12px">Puts the sample data back the way it was and throws away anything you have changed, including the layout and appearance.</div>' +
      '<button class="btn danger" id="sReset">Reset the demo</button></div>';
  };

  W.settings = function () {
    var st = WS.state.settings;
    O.wireAppearance();
    O.wireTeam();
    if ($('prSave')) $('prSave').onclick = function () {
      var lm = parseFloat($('prLunch').value), la = parseFloat($('prLunchAfter').value);
      st.payRules = { on: $('prOn').checked, weekendRate: parseFloat($('prWe').value) || 1.25, lunchMins: lm >= 0 ? lm : 30, lunchAfter: la >= 0 ? la : 6, sundayAsSat: $('prSun').checked };
      document.querySelectorAll('[data-pron]').forEach(function (c) { var f = WS.fitter(c.dataset.pron); if (!f) return; if (c.checked) f.onPayRules = true; else delete f.onPayRules; });
      document.querySelectorAll('[data-prday]').forEach(function (i) { var f = WS.fitter(i.dataset.prday), v = parseFloat(i.value); if (f && v >= 1 && v <= 14) f.dayHours = Math.round(v * 2) / 2; });
      document.querySelectorAll('[data-prper]').forEach(function (i) { var f = WS.fitter(i.dataset.prper); if (!f) return; if (i.value) f.payPeriod = i.value; else delete f.payPeriod; });
      WS.save(); O.render(); WS.toast('Pay rules saved.', 'ok');
    };
    if ($('crSave')) $('crSave').onclick = function () {   // a Save with nothing changed writes nothing
      var r = document.querySelector('[name="crMode"]:checked'), v = r ? r.value : 'warn';
      if (v === WS.creditMode()) { WS.toast('Nothing changed.', 'ok'); return; }
      st.creditMode = v; WS.save(); O.render();
      WS.toast(v === 'block' ? 'Saved. Over the limit or past due now stops until someone says go ahead.' : 'Saved. Over the limit or past due now warns, then carries on.', 'ok');
    };
    document.querySelectorAll('[name="vnOwn"]').forEach(function (r) { r.onchange = function () { st.ownNumberFirst = r.value; WS.save(); O.render(); WS.toast('Saved.', 'ok'); }; });
    if ($('shTyre')) $('shTyre').onchange = function () { st.tyreInfo = this.checked; WS.save(); O.render(); WS.toast(this.checked ? 'Tyre size and date boxes on. New and open sheets show them.' : 'Tyre size and date boxes off.', 'ok'); };

    $('xConn').onclick = function () {
      var key = $('xKey').value.trim();
      var msg = $('xMsg');
      if (!key) { msg.innerHTML = '<div class="flagbox">Paste the API key from your Xero app first.</div>'; return; }
      if (!WS.xeroKeyLooksRight(key)) {
        msg.innerHTML = '<div class="flagbox">That does not look like a Xero key. They are at least 24 characters, letters and numbers.</div>';
        return;
      }
      msg.innerHTML = '<div class="conn"><span class="bl"></span>Checking the key with Xero...</div>';
      setTimeout(function () {
        st.xero.key = key;
        st.xero.tenantName = $('xTen').value.trim() || st.name;
        st.xero.salesAccount = $('xSales').value;
        st.xero.partsAccount = $('xParts').value;
        st.xero.taxType = $('xTax').value;
        st.xero.autoSend = $('xAuto').checked;
        st.xero.connected = true;
        st.xero.lastSync = WS.nowStamp();
        WS.save();
        O.render();
        WS.toast('Xero connected. New invoices will post themselves.', 'ok');
      }, 900);
    };
    var off = $('xOff');
    if (off) off.onclick = function () {
      st.xero.connected = false; st.xero.key = '';
      WS.save(); O.render();
      WS.toast('Xero disconnected. Invoices go back to CSV export.');
    };

    var lg = $('sLogo');
    if (lg) lg.onchange = function () {
      var file = lg.files && lg.files[0];
      if (!file) return;
      if (file.size > 400 * 1024) { WS.toast('That logo is over 400 KB. Try a smaller PNG or an SVG.', 'bad'); return; }
      var fr = new FileReader();
      fr.onload = function () {
        st.logo = st.logoStack = String(fr.result);
        st.logoMono = false;
        st.logoName = '';
        WS.save(); WS.applyBrand(); O.paintBrand(); O.render();
        WS.toast('Logo saved. The sidebar, sign in, start-up and invoices all use it.', 'ok');
      };
      fr.onerror = function () { WS.toast('Could not read that file.', 'bad'); };
      fr.readAsDataURL(file);
    };
    var lgo = $('sLogoOff');
    if (lgo) lgo.onclick = function () {
      st.logo = st.logoStack = '';
      WS.save(); WS.applyBrand(); O.paintBrand(); O.render();
      WS.toast('Logo removed. The short code shows instead.', 'ok');
    };

    $('sSave').onclick = function () {
      var tch = O.touched;   // only the boxes changed are written (review 4 Dec: a Save with nothing changed changes nothing)
      if (tch('sName')) st.name = $('sName').value || st.name;
      if (tch('sInit')) st.initials = ($('sInit').value || 'WS').toUpperCase();
      if (tch('sBrand')) st.brand = $('sBrand').value;
      [['sAddr', 'address'], ['sPhone', 'phone'], ['sEmail', 'email'], ['sWeb', 'web'], ['sVat', 'vatNo'], ['sCo', 'companyNo'], ['sOp', 'opLicence'], ['sBank', 'bank']]
        .forEach(function (x) { if ($(x[0]) && tch(x[0])) st[x[1]] = $(x[0]).value; });
      WS.save();
      WS.applyBrand();
      O.paintBrand();
      O.render();
      WS.toast('Workshop details saved. The logo, the apps and the invoices all follow.', 'ok');
    };

    $('sRates').onclick = function () {
      var oldRate = +st.labourRate;
      st.labourRate = parseFloat($('sRate').value) || st.labourRate;
      var newRate = +st.labourRate;
      st.sundries = parseFloat($('sSund').value) > 0 ? Math.round(parseFloat($('sSund').value) * 100) / 100 : '';
      st.markup = parseFloat($('sMk').value) || 0;
      st.vat = parseFloat($('sVatP').value) || 20;
      st.dayStart = parseFloat($('sStart').value) || 7.5;
      var oldDay = +st.dayHours || 8;
      st.dayHours = parseFloat($('sHours').value) || 8;
      st.overtimeAfter = parseFloat($('sOt').value) || 8;
      st.fitters.forEach(function (f) { if (!(+f.dayHours) || +f.dayHours === oldDay) f.dayHours = st.dayHours; });   // a technician with his own normal day (a 10 hour day, say) keeps it
      WS.save(); O.render();
      WS.toast('Rates saved.', 'ok');
      if (newRate !== oldRate && O.offerRateMove) O.offerRateMove(oldRate, newRate);
    };

    $('sStd').onclick = function () {
      document.querySelectorAll('[data-std]').forEach(function (i) {
        st.standardTimes[i.dataset.std] = parseFloat(i.value) || st.standardTimes[i.dataset.std];
      });
      WS.save(); O.render();
      WS.toast('Standard times saved. The planner uses them from now on.', 'ok');
    };

    document.querySelectorAll('[data-nb]').forEach(function (b) {
      b.onclick = function () {
        st.notify[b.dataset.nb] = !st.notify[b.dataset.nb];
        WS.save(); O.render();
      };
    });

    document.querySelectorAll('[data-fed]').forEach(function (b) {
      b.onclick = function () {
        var f = WS.fitter(b.dataset.fed);
        O.modal('Edit ' + f.name,
          '<div class="row"><label class="f"><span class="lb">Name</span><input class="in" id="fN" value="' + esc(f.name) + '"></label>' +
          '<label class="f"><span class="lb">Role</span><input class="in" id="fR" value="' + esc(f.role) + '"></label></div>' +
          '<div class="row"><label class="f"><span class="lb">4 digit PIN</span><input class="in" id="fP" maxlength="4" value="' + esc(f.pin) + '"></label>' +
          (WS.isOwner && !WS.isOwner() ? '' : '<label class="f"><span class="lb">Cost per hour</span><input class="in payv" id="fC" type="number" value="' + (f.costRate == null ? '' : f.costRate) + '"></label>') +
          '<label class="f"><span class="lb">Hours in a day</span><input class="in" id="fH" type="number" step="0.5" value="' + f.dayHours + '"></label></div>' +
          O.payFields(f),
          'Save', function () {
            f.name = $('fN').value || f.name; f.role = $('fR').value;
            f.pin = String($('fP').value || f.pin || '').replace(/\D/g, '').slice(0, 4) || f.pin;
            if ($('fC')) f.costRate = parseFloat($('fC').value) || f.costRate;
            f.dayHours = parseFloat($('fH').value) || f.dayHours;
            O.payRead(f);
            WS.save(); O.closeModal(); O.render();
            WS.toast('Saved.', 'ok');
          });
      };
    });
    $('fAdd').onclick = function () {
      O.modal('Add a fitter',
        '<div class="row"><label class="f"><span class="lb">Name</span><input class="in" id="fN"></label>' +
        '<label class="f"><span class="lb">Role</span><input class="in" id="fR" value="HGV technician"></label></div>' +
        '<div class="row"><label class="f"><span class="lb">4 digit PIN</span><input class="in" id="fP" maxlength="4"></label>' +
        (WS.isOwner && !WS.isOwner() ? '' : '<label class="f"><span class="lb">Cost per hour</span><input class="in payv" id="fC" type="number" value="22"></label>') + '</div>' +
        O.payFields({ payType: 'hour' }),
        'Add them', function () {
          var nm = $('fN').value.trim();
          if (!nm) { WS.toast('Give them a name.', 'bad'); return; }
          st.fitters.push({
            id: WS.uid('f'), name: nm, role: $('fR').value, pin: ($('fP').value || '9999').replace(/\D/g, '').slice(0, 4),
            costRate: ($('fC') && parseFloat($('fC').value)) || 22, dayHours: st.dayHours, skills: Object.keys(st.standardTimes)
          });
          O.payRead(st.fitters[st.fitters.length - 1]);
          WS.save(); O.closeModal(); O.render();
          WS.toast(nm + ' added. They can sign into the fitter app now.', 'ok');
        });
    };

    document.querySelectorAll('[data-oed]').forEach(function (b) {
      b.onclick = function () {
        var o = WS.operator(b.dataset.oed);
        O.modal(o.name,
          '<div class="row"><label class="f"><span class="lb">Contact</span><input class="in" id="oC" value="' + esc(o.contact) + '"></label>' +
          '<label class="f"><span class="lb">Phone</span><input class="in" id="oP" value="' + esc(o.phone) + '"></label>' +
          '<label class="f"><span class="lb">Email</span><input class="in" id="oE" value="' + esc(o.email) + '"></label></div>' +
          '<div class="row"><label class="f"><span class="lb">Labour rate</span><input class="in" id="oR" type="number" value="' + (o.labourRate || st.labourRate) + '"></label>' +
          '<label class="f"><span class="lb">Parts markup %</span><input class="in" id="oM" type="number" value="' + (o.markup != null ? o.markup : st.markup) + '"></label>' +
          '<label class="f"><span class="lb">Discount %</span><input class="in" id="oD" type="number" value="' + (o.discount || 0) + '"></label></div>' +
          '<div class="row">' + O.termsField('oT', o.terms != null && o.terms !== '' ? o.terms : st.paymentTerms != null && st.paymentTerms !== '' ? st.paymentTerms : 30) +
          '<label class="f"><span class="lb">Portal PIN</span><input class="in" id="oPin" maxlength="4" value="' + esc(o.portalPin) + '"></label></div>' +
          (O.creditField && WS.canSeeCredit() ? '<div class="row">' + O.creditField('oCr', o.creditLimit) + '</div>' : ''),
          'Save', function () {
            var tm = O.termsRead('oT');   // 0 is due on receipt (4 Dec call: Save put 30 back)
            if (isNaN(tm)) { WS.toast('Payment terms: put in the number of days (1 to 365), or pick Due on receipt.', 'bad'); return; }
            var cl = $('oCrSel') ? O.creditRead('oCr') : null;   // the credit limit: No credit limit, 5,000, 10,000 or another amount (4 Dec call)
            if (cl !== null && isNaN(cl)) { WS.toast('Credit limit: put in an amount in pounds, or pick No credit limit.', 'bad'); return; }
            /* only a box changed since it opened is written (Jack, 4 Dec: a Save with nothing changed changes nothing). Untouched: the
               customer's own rate, markup, discount and terms stay exactly as they were (an imported customer with their own rate keeps it).
               Emptied by hand: removed, so it follows the standard. Typed: that value, even when it equals the standard. */
            var ch = function (id) { return $(id).value !== at[id]; };
            ['oC', 'oP', 'oE'].forEach(function (id) { if (ch(id)) o[{ oC: 'contact', oP: 'phone', oE: 'email' }[id]] = $(id).value; });
            var oR = parseFloat($('oR').value);
            if (ch('oR')) { if (!(oR > 0)) delete o.labourRate; else o.labourRate = oR; }
            var mk = parseFloat($('oM').value); if (ch('oM')) { if (isNaN(mk)) delete o.markup; else o.markup = mk; }   // empty follows the standard markup, never NaN% (audit A9)
            var dc = parseFloat($('oD').value); if (ch('oD')) { if (isNaN(dc)) delete o.discount; else o.discount = dc; }
            if (tm !== at.terms) o.terms = tm;
            if (cl !== null && cl !== at.credit) O.creditWrite(o, cl);
            var pin = String(($('oPin') && $('oPin').value) || o.portalPin || '').replace(/\D/g, '').slice(0, 4); if (pin) o.portalPin = pin;   // 4 Dec: customers imported from the old system have no portal PIN, and this line threw before anything was saved
            WS.save(); O.closeModal(); O.render();
            WS.toast('Rate card saved.', 'ok');
          });
        var at = { oC: $('oC').value, oP: $('oP').value, oE: $('oE').value, oR: $('oR').value, oM: $('oM').value, oD: $('oD').value, terms: O.termsRead('oT'), credit: $('oCrSel') ? O.creditRead('oCr') : null };   // what each box showed when it opened
      };
    });

    $('sReset').onclick = function () {
      if (!confirm('Reset the demo back to the sample data?')) return;
      WS.reset();
      WS.resetLooks();
      location.reload();
    };
  };

  /* off we go */
  O.boot();
})();
