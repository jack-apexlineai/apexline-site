/* Office screens, part 2: the job card, the inspection sheet, authorisations,
   driver checks, quotes, campaigns and the activity log. */
(function () {
  var $ = WS.$, esc = WS.esc, O = WS.O;
  var S = O.SCREENS, W = O.WIRE;
  var pill = O.pill, chip = O.chip, stat = O.stat, head = O.head, empty = O.empty;

  /* ============================ find a job: reg, job number, order number or customer ============================ */
  /* Quick reg search (29 Dec, George: "if you type the reg in, it'll bring up the job where it is currently in the workshop at
     the minute... type in E-Y-P. Bang. So it'd be this one in progress"). The job in the workshop now comes first, marked, and
     Enter opens it; then what is booked in; then every other job, newest first. In the workshop now means started and not done:
     in the bay, being worked on, waiting on parts, waiting on authority, final checks (the same as the portal's overview).
     It opens from the top bar on every screen (the magnifier) or the F key (quickfind.js). */
  var FJ_NOW = ['in_bay', 'in_progress', 'waiting_parts', 'waiting_auth', 'qc'];
  O.findJob = function (q0) {
    O.modal('Find a job', '<input class="in" id="fjQ" type="search" autocomplete="off" spellcheck="false" placeholder="Reg, job number, order number or customer" aria-label="Find a job">' +
      '<div id="fjRes" class="fj-res" style="margin-top:10px"></div>', null, null, 'wide');
    var inp = $('fjQ'), res = $('fjRes');
    function norm(s) { return String(s || '').toLowerCase().replace(/[^a-z0-9]/g, ''); }
    function row(j) {
      var v = WS.vehicle(j.vehicleId), o = WS.operator(j.operatorId || (v && v.operatorId));
      return '<tr class="click" data-fj="' + j.id + '"><td><b>' + esc(j.no) + '</b>' + (j.orderNo ? '<div class="muted sm">Order ' + esc(j.orderNo) + '</div>' : '') + '</td>' +
        '<td><span class="reg">' + (v && v.reg ? WS.fleetLead(v) : '') + esc(v ? v.reg || v.fleetNo || '' : '') + (v && v.reg ? WS.fleetTag(v) : '') + '</span>' + '<div class="muted sm">' + esc(j.type) + '</div></td>' +
        '<td class="hide-sm">' + esc(o ? o.name : '') + '</td><td>' + esc(j.date ? WS.dateUK(j.date) : '') + '<div class="muted sm">' + esc(WS.statusLabel(j.status) + (WS.fitter(j.fitterId) ? ' · ' + WS.fitter(j.fitterId).name : '')) + '</div></td></tr>';
    }
    function table(list) { return '<div class="tablewrap"><table class="tbl"><thead><tr><th>Job</th><th>Vehicle</th><th class="hide-sm">Customer</th><th>Date</th></tr></thead><tbody>' + list.map(row).join('') + '</tbody></table></div>'; }
    function nowCard(j, first) {
      var v = WS.vehicle(j.vehicleId), o = WS.operator(j.operatorId || (v && v.operatorId)), f = WS.fitter(j.fitterId);
      return '<button type="button" class="fj-now" data-fj="' + j.id + '"' + (first ? ' data-fjfirst="1"' : '') + '>' +
        '<span class="reg fj-reg">' + (v && v.reg ? WS.fleetLead(v) : '') + esc(v ? v.reg || v.fleetNo || '' : '') + (v && v.reg ? WS.fleetTag(v) : '') + '</span>' +
        '<span class="fj-m"><b>' + esc(j.type || 'Job') + ' · ' + esc(j.no || '') + '</b><span class="muted sm">' + esc((o ? o.name + ' · ' : '') + (j.date ? WS.dateUK(j.date) : '') + (f ? ' · ' + f.name : '')) + '</span></span>' +
        '<span class="pill ' + esc(WS.statusCls(j.status)) + '">' + esc(WS.statusLabel(j.status)) + '</span>' +
        '<span class="fj-go">' + (first ? 'Enter to open ›' : 'Open ›') + '</span></button>';
    }
    function paint() {
      var t = norm(inp.value);
      if (t.length < 2) { res.innerHTML = '<div class="muted sm">Type at least two letters or numbers of the reg, like EYP.</div>'; return; }
      var hits = WS.state.jobs.filter(function (j) {
        var v = WS.vehicle(j.vehicleId), o = WS.operator(j.operatorId || (v && v.operatorId));
        return [j.no, j.orderNo, v && v.reg, v && v.fleetNo, o && o.name].some(function (x) { return norm(x).indexOf(t) >= 0; });
      });
      var byNew = function (a, b) { return String(b.date || '').localeCompare(String(a.date || '')); };
      var now = hits.filter(function (j) { return FJ_NOW.indexOf(j.status) >= 0; }).sort(byNew);
      var booked = hits.filter(function (j) { return j.status === 'booked'; }).sort(function (a, b) { return String(a.date || '').localeCompare(String(b.date || '')); });
      var rest = hits.filter(function (j) { return FJ_NOW.indexOf(j.status) < 0 && j.status !== 'booked'; }).sort(byNew);
      if (!hits.length) { res.innerHTML = '<div class="muted sm">No job matches that.</div>'; return; }
      var left = 50, cut = function (l) { var x = l.slice(0, Math.max(0, left)); left -= x.length; return x; };
      var b2 = cut(booked), r2 = cut(rest), shown = now.length + b2.length + r2.length;
      res.innerHTML = (now.length ? '<div class="fj-h" id="fjNowH">In the workshop now</div><div id="fjNow">' + now.map(function (j, i) { return nowCard(j, i === 0); }).join('') + '</div>'
          : '<div class="muted sm" id="fjNoneNow" style="margin-bottom:8px">Nothing on that reg is in the workshop now.</div>') +
        (b2.length ? '<div class="fj-h">Booked in</div>' + table(b2) : '') +
        (r2.length ? '<div class="fj-h">Other jobs</div>' + table(r2) : '') +
        (shown < hits.length ? '<div class="muted sm" style="margin-top:6px">Showing ' + shown + ' of ' + hits.length + '. Type more to narrow it down.</div>' : '');
      res.querySelectorAll('[data-fj]').forEach(function (r) { r.onclick = function () { O.closeModal(); O.jobCard(r.dataset.fj); }; });
    }
    inp.oninput = paint;
    // Enter opens the job in the workshop now, or the first one listed
    inp.onkeydown = function (e) { if (e.key === 'Enter') { e.preventDefault(); var r = res.querySelector('[data-fj]'); if (r) r.click(); } };
    if (q0) inp.value = q0;
    paint();
    setTimeout(function () { inp.focus(); }, 30);
  };
  if (!document.getElementById('fjCss')) {
    var fjc = document.createElement('style'); fjc.id = 'fjCss';
    fjc.textContent = '.fj-h{font-weight:800;font-size:13px;text-transform:uppercase;letter-spacing:.04em;color:var(--muted);margin:12px 0 6px}.fj-h:first-child{margin-top:2px}' +
      '.fj-now{display:flex;align-items:center;gap:12px;width:100%;text-align:left;background:var(--brand-l,#fdecec);border:2px solid var(--brand,#B3262B);border-radius:12px;padding:12px 14px;margin-bottom:8px;cursor:pointer;font:inherit;color:var(--ink)}' +
      '.fj-now:hover,.fj-now:focus-visible{box-shadow:0 0 0 3px var(--brand-m,rgba(179,38,43,.25));outline:none}' +
      '.fj-now .fj-reg{font-size:18px;flex:0 0 auto}.fj-m{display:flex;flex-direction:column;min-width:0;flex:1 1 auto}.fj-m b{font-size:15px}.fj-go{font-weight:800;color:var(--brand,#B3262B);white-space:nowrap;flex:0 0 auto}' +
      '@media(max-width:640px){.fj-now{flex-wrap:wrap}.fj-go{width:100%}}';
    document.head.appendChild(fjc);
  }

  /* ============================ job card ============================ */
  O.jobCard = function (id) {
    var j = WS.job(id);
    if (!j) return;
    var v = WS.vehicle(j.vehicleId), o = WS.operator(j.operatorId), f = WS.fitter(j.fitterId);
    var q = WS.quoteJob(j), p = WS.jobProgress(j);
    var st = WS.state;
    var open = j.status !== 'done';
    var appr = st.approvals.filter(function (a) { return a.jobId === j.id; });

    var clocks = (j.clockOns || []).map(function (c) {
      var ff = WS.fitter(c.fitterId);
      var mins = c.end ? (new Date(c.end) - new Date(c.start)) / 60000 : (Date.now() - new Date(c.start)) / 60000;
      return '<tr><td>' + esc(ff ? ff.name : '') + (c.assist ? ' <span class="pill">assisting</span>' : '') + '</td><td>' + WS.timeUK(c.start) + '</td>' +
        '<td>' + (c.end ? WS.timeUK(c.end) : '<span class="pill go">on it now</span>') + '</td>' +
        '<td class="num">' + WS.hhmm(mins / 60) + '</td></tr>';
    }).join('');

    var body = (WS.sheetWorkHtml ? WS.sheetWorkHtml(j) : '') + (WS.techWriteUpHtml ? WS.techWriteUpHtml(j) : '') +   // what the technician did, first thing the office sees (Lily, 8 Dec)
      (WS.rectPhotoBtn ? '<div id="jRectAdd" style="margin:-4px 0 14px">' + WS.rectPhotoBtn(j) + '</div>' : '') +   // a photo of what was done (Danielle 56368, 8 Dec)
      '<div class="grid g2" style="margin-bottom:14px">' +
      '<div><div class="muted sm">Vehicle</div>' +
      '<div style="font-size:19px;font-weight:800">' + (v ? WS.fleetLead(v) : '') + esc(v ? v.reg : 'No vehicle') + (v ? WS.fleetTag(v) : '') +
        (v ? ' <button type="button" class="btn alt sm" id="jFleet" style="vertical-align:middle;font-size:12px">' + (WS.fleetNo(v) ? 'Change their number' : '+ Their number') + '</button>' : '') + '</div>' +
      '<div class="muted sm">' + esc(v ? v.make + ' ' + v.model + ' · ' + v.type : 'Internal work') + '</div>' +
      (j.odometer ? '<div class="muted sm">Odometer at this job: <b style="color:var(--ink)">' + Number(j.odometer).toLocaleString('en-GB') + '</b></div>' : '') +
      '<div class="muted sm" style="margin-top:8px">Operator</div><div class="b">' + esc(o ? o.name : 'Internal') + '</div></div>' +
      '<div><div class="muted sm">Job</div><div class="b">' + esc(j.no + ' · ' + j.type) + '</div>' +
      (j.orderNo ? '<div class="muted sm">Order number <b style="color:var(--ink)">' + esc(j.orderNo) + '</b></div>' : '') +
      '<div style="margin-top:6px">' + pill(WS.statusLabel(j.status), WS.statusCls(j.status)) +
      (j.priority === 'high' ? ' ' + chip('urgent', 'bad') : '') +
      (j.source !== 'Office' ? ' ' + chip('from ' + j.source.toLowerCase(), 'warn') : '') + '</div>' +
      '<div class="muted sm" style="margin-top:8px">Booked for</div><div class="b">' + WS.dayName(j.date) + '</div></div>' +
      '</div>' +

      '<div class="card tight" style="margin-bottom:14px"><div class="row">' +
      '<label class="f" style="margin:0"><span class="lb">Fitter</span><select class="in" id="jFit"' + (open ? '' : ' disabled') + '>' +
      '<option value="">Not planned</option>' + O.opts(st.settings.fitters, j.fitterId, 'id', 'name') + '</select></label>' +
      '<label class="f" style="margin:0"><span class="lb">Bay</span><select class="in" id="jBay"' + (open ? '' : ' disabled') + '>' +
      '<option value="">No bay</option>' + O.opts(WS.bayOptions().concat(j.bay && !WS.isBay(j.bay) ? [j.bay] : []), j.bay) + '</select></label>' +
      '<label class="f" style="margin:0"><span class="lb">Standard time</span><input class="in" id="jEst" type="number" step="0.25" min="0.25" value="' + j.estHours + '"' + (open ? '' : ' disabled') + '></label>' +
      '<label class="f" style="margin:0"><span class="lb">Date</span><input class="in" id="jDate" type="date" value="' + j.date + '"' + (open ? '' : ' disabled') + '></label>' +
      '</div><div class="row" style="margin-top:10px">' +
      '<label class="f" style="margin:0"><span class="lb">Order number <span class="muted sm">(optional)</span></span><input class="in" id="jOrd" maxlength="40" autocomplete="off" spellcheck="false" placeholder="The customer\'s order or PO number" value="' + esc(j.orderNo || '') + '"' + (j.invoiceId ? ' disabled title="Already invoiced"' : '') + '></label>' +
      '</div></div>' +

      '<div class="grid g3" style="margin-bottom:16px">' +
      '<div class="k" style="background:var(--soft);border-radius:11px;padding:11px 13px"><div class="l muted sm">Standard time</div><div style="font-size:19px;font-weight:800">' + WS.hrs(p.est) + '</div></div>' +
      '<div class="k" style="background:var(--soft);border-radius:11px;padding:11px 13px"><div class="l muted sm">Clocked so far</div><div style="font-size:19px;font-weight:800">' + WS.hhmm(p.actual) + '</div></div>' +
      '<div class="k" style="background:var(--soft);border-radius:11px;padding:11px 13px"><div class="l muted sm">Against the estimate</div>' +
      '<div style="font-size:19px;font-weight:800;color:' + (p.state === 'over' ? 'var(--bad)' : p.state === 'close' ? 'var(--warn)' : 'var(--ok)') + '">' +
      (p.over > 0.01 ? '+' + WS.hhmm(p.over) : p.actual ? WS.hhmm(p.est - p.actual) + ' left' : 'not started') + '</div></div>' +
      '</div>' +

      (appr.length ? '<h3 style="margin:0 0 8px">Extra work</h3>' + appr.map(function (a) {
        var t = WS.approvalTotals(a);
        return '<div class="appr ' + (a.status === 'Approved' ? 'done' : a.status === 'Declined' ? 'no' : '') + '" style="padding:12px 14px">' +
          '<div class="ah"><div><h3>' + esc(a.title) + '</h3>' +
          '<div class="meta">' + esc(a.raisedBy) + ' · ' + WS.money(t.total) + ' inc VAT</div></div>' +
          '<div class="sp">' + pill(a.status, a.status === 'Approved' ? 'ok' : a.status === 'Declined' ? 'bad' : 'warn') + '</div></div></div>';
      }).join('') : '') +

      (j.estimate ? '<div class="note estnote" style="margin-top:14px"><b>Customer was given an estimate: ' + esc(WS.money0(j.estimate.low)) + ' to ' + esc(WS.money0(j.estimate.high)) + ' + VAT.</b> ' +
        'Indicative only, from ' + esc(WS.hrs(j.estimate.hours)) + ' at ' + esc(WS.money(j.estimate.rate)) + ' an hour' + (j.estimate.parts.length ? ' and typical parts (' + esc(j.estimate.parts.join(', ')) + ')' : '') +
        '. Get their OK before going over it.</div>' : '') +
      ((j.work || []).length ? '<h3 style="margin:16px 0 8px">Work on this job card</h3>' + j.work.map(WS.workHtml).join('') : '') +

      '<h3 style="margin:16px 0 8px">Tasks</h3>' +
      '<div class="card tight" style="padding:4px 14px">' +
      (j.tasks || []).map(function (t) {
        return '<div class="task' + (t.done ? ' on' : '') + '" data-task="' + t.id + '"' + (open ? '' : ' style="cursor:default"') + '>' +
          '<div class="bx">✓</div><div class="tx">' + esc(t.text) + (t.bd && t.fix ? '<div class="dfix-w">' + esc(t.fix) + '<span class="muted sm"> ' + esc((t.doneBy || '') + (t.doneAt ? ', ' + String(t.doneAt).slice(11, 16) : '')) + '</span></div>' : '') +
          (t.bd && (t.photos || []).length ? '<div class="inline" style="margin-top:6px;flex-wrap:wrap">' + WS.storePhotoHtml(t) + '</div>' : '') +
          (t.bd && WS.taskHours && WS.taskHours(j, t.id) > 0 ? '<div class="muted sm">clocked on it ' + esc(WS.dur(WS.taskHours(j, t.id))) + '</div>' : '') + '</div></div>';
      }).join('') + '</div>' +

      (j.notes ? '<h3 style="margin:16px 0 6px">Notes</h3><div class="hint">' + esc(j.notes) + '</div>' : '') +
      (j.fitterNotes && WS.techWriteUp && (WS.techWriteUp(j) || {}).src !== 'notes' ? '<h3 style="margin:16px 0 6px">Rectification</h3><div class="hint" id="jRect" style="white-space:pre-wrap">' + esc(j.fitterNotes) + '</div>' : '') +

      (j.defects && j.defects.length ? '<h3 style="margin:16px 0 8px">Defects found</h3>' +
        j.defects.map(function (d) {
          return '<div class="flagbox"><b>' + esc(d.item) + '</b><br>' + esc(d.note) +
            // the defect's photos and videos from the iPad, to look at and play here (videos: Lily 55915, 4 Dec)
            ((d.photos || []).length || (d.videos || []).length ? '<div class="inline" style="margin-top:6px;flex-wrap:wrap">' + WS.storePhotoHtml(d) + '</div>' : '') +
            (d.rectBy ? '<div class="muted sm" style="margin-top:4px">Rectified by ' + esc(d.rectBy) + ' on ' + WS.dateUK(d.rectAt) + '</div>' : '') + '</div>';
        }).join('') : '') +

      '<h3 style="margin:16px 0 8px">Parts used</h3>' +
      '<div class="tablewrap" id="jParts"><table class="tbl"><thead><tr><th>Part</th><th class="hide-sm">Number</th><th class="num">Qty</th><th class="num">Cost</th><th class="num">Sell each</th><th class="num">Charged</th>' + (open ? '<th></th>' : '') + '</tr></thead><tbody>' +
      ((j.parts || []).length ? j.parts.map(function (pt, i) {
        var rc = WS.rateFor(j.operatorId);
        return '<tr><td>' + esc(pt.name) + '</td><td class="hide-sm muted sm">' + esc(pt.partNo || '') + '</td>' +
          '<td class="num">' + pt.qty + '</td><td class="num">' + WS.money(pt.cost * pt.qty) + '</td>' +
          (function () { var each = pt.sell != null && pt.sell !== '' && +pt.sell > 0 ? +pt.sell : Math.round(pt.cost * (1 + rc.markup / 100) * 100) / 100;
            return '<td class="num">' + (open ? '<input class="in" type="number" min="0" step="0.01" data-psell="' + i + '" value="' + each + '" aria-label="Sell each for ' + esc(pt.name) + '" style="width:92px;text-align:right">' : WS.money(each)) + '</td>' +
              '<td class="num">' + WS.money(Math.round(each * pt.qty * 100) / 100) + '</td>'; })() +
          (open ? '<td class="num"><button class="btn alt sm" data-delpart="' + i + '">Remove</button></td>' : '') + '</tr>';
      }).join('') : '<tr><td colspan="7">' + empty('No parts on this job.') + '</td></tr>') +
      '</tbody></table></div>' +
      (open ? '<div style="margin-top:10px"><button class="btn alt sm" id="jAddPart">Add a part</button></div>' : '') +
      ((j.priceLines || []).length || ((st.prices || []).length && open) ? '<h3 style="margin:16px 0 8px">From the price list</h3>' +
        '<div class="tablewrap"><table class="tbl"><thead><tr><th>Item</th><th class="num">Qty</th><th class="num">Price</th><th class="num">Charged</th>' + (open ? '<th></th>' : '') + '</tr></thead><tbody>' +
        ((j.priceLines || []).length ? j.priceLines.map(function (l, i) {
          return '<tr><td>' + esc(l.name) + (l.own ? ' <span class="muted sm">customer price</span>' : '') + '</td><td class="num">' + l.qty + '</td><td class="num">' + WS.money(l.price) + '</td>' +
            '<td class="num">' + WS.money(l.price * l.qty) + '</td>' + (open ? '<td class="num"><button class="btn alt sm" data-delpl="' + i + '">Remove</button></td>' : '') + '</tr>';
        }).join('') : '<tr><td colspan="5">' + empty('Nothing from the price list yet.') + '</td></tr>') + '</tbody></table></div>' +
        (open && (st.prices || []).length ? '<div style="margin-top:10px"><button class="btn alt sm" id="jAddPrice">Add from the price list</button></div>' : '') +
        ((j.priceLines || []).length ? '<label class="inline" style="gap:6px;margin-top:10px"><input type="checkbox" id="jChargeLab"' + (j.chargeLabour ? ' checked' : '') + (open || j.status === 'qc' ? '' : ' disabled') + '> Charge the clocked labour as well (normally the fixed price covers it)</label>' : '') : '') +

      (clocks ? '<h3 style="margin:18px 0 8px">Clock ons</h3><div class="tablewrap"><table class="tbl">' +
        '<thead><tr><th>Fitter</th><th>On</th><th>Off</th><th class="num">Time</th></tr></thead><tbody>' + clocks + '</tbody></table></div>' : '') +
      // finished early with a yes: billed at least the book time; the clocks above stay the real time (6 Dec review)
      (j.finishEarly && j.finishEarly.ans === 'yes' ? '<div class="hint" data-billed style="margin-top:8px">Billed at least the book time, ' + esc(WS.dur(WS.feBook(j))) + ': ' +
        esc(j.finishEarly.by || 'the technician') + ' finished early and said yes at Job done. Billed ' + esc(WS.dur(WS.hoursBilled(j))) + ', time really on the job ' + esc(WS.dur(WS.hoursTaken(j))) + '.</div>' : '') +

      ((j.photos || []).length ? '<h3 style="margin:18px 0 8px">Photos</h3><div class="thumbs">' +
        j.photos.map(function (src, i) { return WS.photoTag ? WS.photoTag(src, 'thumb', 'Job photo', ' data-ph="' + i + '"') : '<img class="thumb" src="' + src + '" data-ph="' + i + '" alt="Job photo">'; }).join('') + '</div>' : '') +

      '<div class="sep"></div>' +
      '<div class="money">' +
      (q.labourCovered ? '<div><span>Labour, ' + WS.hrs(q.hours) + ', covered by the fixed price</span><b>' + WS.money(0) + '</b></div>' : '<div><span>Labour, ' + WS.hrs(q.hours) + ' at ' + WS.money(q.rate) + '</span><b>' + WS.money(q.labour) + '</b></div>') +
      '<div><span>Parts and materials</span><b>' + WS.money(q.partsNet) + '</b></div>' +
      (q.fixedNet ? '<div><span>From the price list</span><b>' + WS.money(q.fixedNet) + '</b></div>' : '') +
      (q.discount ? '<div><span>Contract discount ' + q.discountPct + '%</span><b>-' + WS.money(q.discount) + '</b></div>' : '') +
      '<div><span>VAT at ' + st.settings.vat + '%</span><b>' + WS.money(q.vat) + '</b></div>' +
      '<div class="g"><span>Total</span><span>' + WS.money(q.total) + '</span></div>' +
      '</div>' +
      '<div class="hint" style="margin-top:8px">Margin on this job is about ' + q.margin + '% after parts cost and fitter time.</div>' +

      (j.qc ? '<div class="note" style="margin-top:14px"><b>QC signed off</b> by ' + esc(j.qc.by) + ' at ' + WS.whenUK(j.qc.at) + '. ' + esc(j.qc.note || '') + '</div>' : '') +
      (j.invoiceId ? '<div class="note" style="margin-top:12px"><b>Invoiced</b> as ' + esc((WS.invoice(j.invoiceId) || {}).no || '') + '.</div>' : '') +

      '<h3 style="margin:18px 0 8px">Audit trail</h3><ul class="tl">' +
      (j.audit || []).slice().reverse().map(function (a) {
        return '<li><span class="w">' + esc(WS.whenUK(a.at)) + '</span><span>' + esc(a.who) + ': ' + esc(a.what) + '</span></li>';
      }).join('') + '</ul>';

    var actions = '';
    if (j.inspection || j.type === 'PMI' || (j.motSteps || []).some(function (x) { return x && x.inspection; })) actions += '<button class="btn alt" id="jSheet">Inspection sheet</button>';   // an MOT step sheet too (Lily, 10 Dec: step 2 signed, step 3 not started)
    if (open) actions += '<button class="btn alt" id="jPartFoot">Add a part' + ((j.parts || []).length ? ' (' + j.parts.length + ' on)' : '') + '</button>';   // George, 3 Dec 12:30: "there's nowhere to actually add parts"
    if (open) actions += '<button class="btn alt" id="jExtra">Extra work found</button>';
    if (j.status === 'qc') actions += '<button class="btn alt" id="jQc">Pass QC</button>';

    var okLabel = j.status === 'done' && !j.invoiceId ? 'Create invoice' : j.invoiceId ? 'View invoice' : null;
    var m = O.modal(j.no + ' · ' + (v ? v.reg : j.type), body, okLabel, function () {
      if (j.invoiceId) { O.closeModal(); O.invoiceView(j.invoiceId); return; }
      O.createInvoice(j);
    }, 'wide', actions);

    var jo = $('jOrd');
    if (jo && !jo.disabled) jo.onchange = function () {
      var nv = this.value.trim(); if (nv === (j.orderNo || '')) return;
      j.orderNo = nv;
      WS.audit(j, (WS.me && WS.me() ? WS.me().first : 'Office'), nv ? 'Order number set to ' + nv : 'Order number removed');
      WS.save(); WS.toast(nv ? 'Order number ' + nv + ' saved on ' + j.no + '.' : 'Order number removed from ' + j.no + '.', 'ok');
    };
    if (open) {
      m.querySelectorAll('[data-task]').forEach(function (t) {
        t.onclick = function () {
          var task = j.tasks.filter(function (x) { return x.id === t.dataset.task; })[0];
          if (!task.done && task.bd && !String(task.fix || '').trim()) {   // a booked defect is never ticked without what was done (10 Dec)
            var wu = window.prompt('What was done on this booked defect?\n' + (task.desc || task.text) + '\n\nIt goes on the invoice. Nothing is ticked without it.');
            if (!wu || !wu.trim()) { WS.toast('Not ticked: say what was done on it first.', 'bad'); return; }
            var ub = WS.me && WS.me() ? (WS.me().first || WS.me().username) : 'Office';
            task.fix = wu.trim().slice(0, 2000); task.doneBy = ub; task.doneAt = WS.nowStamp();
            WS.audit(j, ub, 'Defect done (in the office): ' + (task.desc || task.text) + '. ' + task.fix);
          }
          task.done = !task.done;
          t.classList.toggle('on', task.done);
          WS.save();
        };
      });
      $('jFit').onchange = function () {
        var onDay = WS.carriedNow(j) ? WS.day(0) : j.date, offE = this.value && WS.timeOff ? WS.timeOff(this.value, onDay) : null;
        if (offE && WS.offHours(this.value, onDay) > 0 && !window.confirm(WS.fitter(this.value).name.split(' ')[0] + ' is ' + (offE.kind === 'Holiday' ? 'on holiday' : offE.kind === 'Sick' ? 'off sick' : offE.kind === 'College' ? 'at college' : 'off') + ' on ' + WS.dayName(onDay) + '. Put the job on him anyway?')) { this.value = j.fitterId || ''; return; }
        if (WS.carriedNow(j)) WS.toToday(j, 'Office');   // carried over: it becomes today's job
        j.fitterId = this.value;
        if (this.value) j.order = WS.dayPlan(this.value, j.date).length - 1;
        WS.audit(j, 'Office', this.value ? 'Planned to ' + WS.fitter(this.value).name : 'Taken off the plan');
        WS.save(); O.render();
        var fn = this.value ? WS.fitter(this.value).name : '';   // say where it went, not just that it changed (George, 2 Dec)
        WS.toast(!fn ? 'Taken off the fitter.' : j.date === WS.day(0) ? fn + ' has it on their list for today.' : j.date ? fn + ' has it for ' + WS.dayName(j.date) + '. Use Send to the workshop to do it today.' : fn + ' has it. It still needs a date.', 'ok');
      };
      $('jBay').onchange = function () {
        j.bay = this.value;
        if (this.value && j.status === 'booked') j.status = 'in_bay';
        WS.audit(j, 'Office', this.value ? 'Moved to ' + this.value : 'Moved out of the bay');
        WS.save(); O.render();
      };
      $('jEst').onchange = function () {
        j.estHours = parseFloat(this.value) || j.estHours;
        WS.audit(j, 'Office', 'Standard time set to ' + WS.hrs(j.estHours));
        WS.save(); O.render();
      };
      $('jDate').onchange = function () {
        var was = j.date;
        j.date = this.value;
        if (j.dateTo && was && j.date) {   // a job over several days keeps its length, and never ends before it starts
          j.dateTo = WS.isoAdd(j.dateTo, WS.daysBetween(was, j.date));
          if (j.dateTo < j.date) j.dateTo = j.date;
        }
        WS.audit(j, 'Office', 'Moved to ' + WS.dayName(j.date));
        WS.save(); O.render(); WS.toast('Moved to ' + WS.dayName(j.date) + '.');
      };
      var jcl = $('jChargeLab');
      if (jcl) jcl.onchange = function () {
        j.chargeLabour = this.checked;
        WS.audit(j, (WS.me && WS.me() ? WS.me().first : 'Office'), this.checked ? 'Clocked labour charged as well as the fixed price' : 'Fixed price covers the labour');
        WS.save(); O.closeModal(); O.jobCard(j.id);
      };
      var apl = $('jAddPrice');
      if (apl) apl.onclick = function () { O.addPriceLine(j, function () { O.closeModal(); O.jobCard(j.id); }); };
      m.querySelectorAll('[data-delpl]').forEach(function (b) {
        b.onclick = function () {
          var l = j.priceLines.splice(parseInt(b.dataset.delpl, 10), 1)[0];
          WS.audit(j, (WS.me && WS.me() ? WS.me().first : 'Office'), 'Removed ' + l.name + ' from the price list');
          WS.save(); O.closeModal(); O.jobCard(j.id);
        };
      });
      // their own number, from where she is looking: opens the vehicle file at that box (Lily, 3 Dec 12:41)
      if ($('jFleet')) $('jFleet').onclick = function () { O.closeModal(); O.vehicleFile(v.id); setTimeout(function () { var f = $('vfFleet'); if (f) { f.focus(); f.select(); } }, 80); };
      var ap = $('jAddPart'), apf = $('jPartFoot');
      if (ap) ap.onclick = function () { O.addPart(j, function () { O.closeModal(); O.jobCard(j.id); }); };
      if (apf) apf.onclick = function () { O.addPart(j, function () { O.closeModal(); O.jobCard(j.id); }); };
      // the price on the job can be changed (the office sees what will be charged)
      m.querySelectorAll('[data-psell]').forEach(function (inp) {
        inp.onchange = function () {
          var p = j.parts[+inp.dataset.psell], v = parseFloat(inp.value);
          if (!p || !(v >= 0)) { WS.toast('The price is an amount in pounds.', 'bad'); O.closeModal(); O.jobCard(j.id); return; }
          p.sell = Math.round(v * 100) / 100;
          WS.audit(j, (WS.me && WS.me() ? WS.me().first : 'Office'), 'Price of ' + p.name + ' set to ' + WS.money(p.sell) + ' each');
          WS.save(); WS.toast(p.name + ': ' + WS.money(p.sell) + ' each.', 'ok'); O.closeModal(); O.jobCard(j.id);
        };
      });
      m.querySelectorAll('[data-delpart]').forEach(function (b) {
        b.onclick = function () {
          var p = j.parts.splice(parseInt(b.dataset.delpart, 10), 1)[0];
          var back = p && WS.stockBack ? WS.stockBack(p) : null;   // back on the shelf (audit C19)
          if (p) WS.audit(j, 'Office', 'Removed part: ' + p.name + (back ? ', ' + p.qty + ' back in stock' : ''));
          WS.save(); O.closeModal(); O.jobCard(j.id);
        };
      });
      var ex = $('jExtra');
      if (ex) ex.onclick = function () { O.closeModal(); O.raiseExtra(j, 'Office'); };
    }
    var sh = $('jSheet');
    if (sh) sh.onclick = function () { O.closeModal(); O.sheetView(j.id); };
    var qc = $('jQc');
    if (qc) qc.onclick = function () {
      O.closeModal();
      O.modal('Pass QC on ' + j.no,
        '<div class="hint">The job goes to done and can be invoiced. Your name goes on the record.</div>' +
        '<label class="f" style="margin-top:12px"><span class="lb">Who is signing it off</span><input class="in" id="qBy" value="' + esc(((WS.me && WS.me()) ? (WS.me().first + ' ' + WS.me().last) : '')) + '"></label>' +
        '<label class="f"><span class="lb">Note</span><input class="in" id="qNote" placeholder="Checked and road tested"></label>',
        'Pass it', function () {
          j.qc = { by: $('qBy').value || 'Office', at: WS.nowStamp(), note: $('qNote').value };
          j.status = 'done';
          WS.audit(j, j.qc.by, 'QC signed off');
          var vv = WS.vehicle(j.vehicleId), oo = WS.operator(j.operatorId);
          var readyTx = vv ? vv.reg + ' has passed ' + (j.type === 'PMI' ? 'its safety inspection' : 'its ' + j.type.toLowerCase()) + ' and is ready for collection.' : '';
          if (vv && oo && window.NB && O.sendYourself) {
            WS.save(); O.closeModal(); O.render();
            WS.toast('QC passed.', 'ok');
            O.sendYourself(oo, vv.reg + ' is ready', 'Hi ' + (String(oo.contact || '').split(' ')[0] || 'there') + ',\n\n' + readyTx + '\n\nThanks,\n' + WS.shortName(WS.state.settings.name), null, 'Tell ' + (oo.contact || oo.name) + ' it is ready');
            return;
          }
          if (vv && oo) WS.notify(oo.contact + ', ' + oo.name, WS.channels(), 'Vehicle ready', readyTx, 'ready');
          WS.save(); O.closeModal(); O.render();
          WS.toast('QC passed. The operator has been told it is ready.', 'ok');
        });
    };
    m.querySelectorAll('[data-ph]').forEach(function (img) {
      img.onclick = function () { O.modal('Photo', '<img src="' + img.src + '" style="width:100%;border-radius:12px">'); };
    });
    if (WS.wireRectPhotos) WS.wireRectPhotos(m, function () { var u = WS.me && WS.me(); return u ? ((u.first || '') + ' ' + (u.last || '')).trim() || u.username || 'Office' : 'Office'; },
      function (jj) { if (document.body.contains(m)) O.jobCard(jj.id); });   // the card still open: shown again with the photo
    if (WS.fillStorePhotos) WS.fillStorePhotos(m);
  };

  /* add a part, with a stock level and warranty check */
  O.addPart = function (j, after) {
    var st = WS.state;
    var m = O.modal('Add a part to ' + j.no,
      '<label class="f"><span class="lb">Part</span><select class="in" id="pSel">' +
      '<option value="">Pick from stock</option>' +
      st.stock.map(function (s) {
        return '<option value="' + s.id + '">' + esc(s.name + ' · ' + s.partNo + ' · ' + s.qty + ' in bin ' + s.bin) + '</option>';
      }).join('') + '<option value="__other">Something else, type it in</option></select></label>' +
      '<div id="pOther" hidden><div class="row">' +
      '<label class="f"><span class="lb">Name</span><input class="in" id="pName"></label>' +
      '<label class="f"><span class="lb">Cost each</span><input class="in" id="pCost" type="number" step="0.01" value="0"></label></div></div>' +
      '<label class="f"><span class="lb">How many</span><input class="in" id="pQty" type="number" min="1" value="1"></label>' +
      '<div id="pFlag"></div>',
      'Add it', function () {
        var sel = $('pSel').value, qty = parseFloat($('pQty').value) || 1;
        var name, cost, partNo = '';
        if (sel === '__other') {
          name = $('pName').value.trim();
          cost = parseFloat($('pCost').value) || 0;
          if (!name) { WS.toast('Give the part a name.', 'bad'); return; }
        } else {
          var s = WS.stockItem(sel);
          if (!s) { WS.toast('Pick a part.', 'bad'); return; }
          name = s.name; cost = s.cost; partNo = s.partNo;
          WS.stockOut(s, qty);
        }
        var np = { name: name, partNo: partNo, qty: qty, cost: cost }; if (sel !== '__other') { np.stockId = sel; if (+s.sell > 0) np.sell = +s.sell; }
        j.parts.push(np);
        WS.audit(j, 'Office', 'Added ' + qty + ' x ' + name);
        WS.save();
        O.closeModal();
        WS.toast(name + ' added and taken out of stock.', 'ok');
        if (after) after();
      });
    $('pSel').onchange = function () {
      $('pOther').hidden = this.value !== '__other';
      var flag = $('pFlag');
      flag.innerHTML = '';
      var s = WS.stockItem(this.value);
      if (!s) return;
      if (s.qty <= 0) flag.innerHTML = '<div class="flagbox">None in stock. It will go on a purchase order.</div>';
      else if (s.qty <= s.min) flag.innerHTML = '<div class="flagbox">Only ' + s.qty + ' left, minimum is ' + s.min + '.</div>';
      var wf = WS.warrantyFlag(j.vehicleId, s.name);
      if (wf) flag.innerHTML += '<div class="note" style="margin-top:8px"><b>Warranty check.</b> One of these was fitted to this vehicle ' +
        wf.monthsAgo + ' months ago on ' + esc(wf.job.no) + ', inside the ' + wf.warranty + ' month warranty. Claim it before you charge for it.</div>';
    };
    return m;
  };

  /* ============================ extra work found ============================ */
  O.raiseExtra = function (j, who) {
    var v = WS.vehicle(j.vehicleId), o = WS.operator(j.operatorId);
    var rc = WS.rateFor(j.operatorId);
    O.modal('Extra work found on ' + (v ? v.reg : j.no),
      '<div class="hint">This goes to ' + esc(o ? o.contact : 'the operator') + ' at ' + esc(o ? o.name : '') +
      ' by ' + esc(WS.channels()) + ', with the photos and the price. The job waits until they answer.</div>' +
      '<label class="f" style="margin-top:12px"><span class="lb">What have you found</span>' +
      '<input class="in" id="xTitle" placeholder="Nearside front brake discs below limit"></label>' +
      '<label class="f"><span class="lb">Tell them what you can see</span>' +
      '<textarea class="in" id="xDetail" placeholder="Both discs scored past the wear groove, pads down to 3 mm. It will not pass a brake test like this."></textarea></label>' +
      '<div class="row"><label class="f"><span class="lb">Extra time needed</span>' +
      '<input class="in" id="xHours" type="number" step="0.25" min="0.25" value="2"></label>' +
      '<label class="f"><span class="lb">Labour rate</span><input class="in" value="' + WS.money(rc.rate) + '" disabled></label></div>' +
      '<label class="f"><span class="lb">Parts needed</span>' +
      '<select class="in" id="xPart"><option value="">None</option>' +
      WS.state.stock.map(function (s) { return '<option value="' + s.id + '">' + esc(s.name + ' · ' + WS.money(s.cost)) + '</option>'; }).join('') +
      '</select></label>' +
      '<label class="f"><span class="lb">How many</span><input class="in" id="xQty" type="number" step="any" min="0" value="1"></label>' +
      '<div id="xTot" class="money"></div>',
      'Send it for authorisation', function () {
        var title = $('xTitle').value.trim();
        if (!title) { WS.toast('Say what you have found.', 'bad'); return; }
        var parts = [];
        var sp = WS.stockItem($('xPart').value);
        if (sp) parts.push({ name: sp.name, qty: (parseFloat($('xQty').value) > 0 ? parseFloat($('xQty').value) : 1), cost: sp.cost });
        var a = {
          id: WS.uid('a'), jobId: j.id, operatorId: j.operatorId, vehicleId: j.vehicleId,
          raisedBy: who, raisedAt: WS.nowStamp(),
          title: title, detail: $('xDetail').value,
          estHours: parseFloat($('xHours').value) || 1, parts: parts, photos: [],
          status: 'Sent', sentAt: WS.nowStamp(), decidedAt: '', decidedBy: '', channel: WS.channels()
        };
        WS.state.approvals.push(a);
        j.status = 'waiting_auth';
        WS.audit(j, who, 'Raised extra work for authorisation: ' + title);
        var t = WS.approvalTotals(a);
        var askTx = 'We have found something on ' + (v ? v.reg : 'your vehicle') + ' that needs your authorisation: ' + title + '. ' + WS.money(t.total) + ' inc VAT.';
        if (window.NB && O.sendYourself) {
          WS.save(); O.closeModal(); O.go('approvals');
          WS.toast('Logged on the job. Now ask ' + (o ? o.contact || o.name : 'the operator') + ' for their OK.', 'ok');
          O.sendYourself(o, 'Extra work needs your OK' + (v ? ': ' + v.reg : ''), 'Hi ' + (String((o && o.contact) || '').split(' ')[0] || 'there') + ',\n\n' + askTx +
            ' Can you let us know if we can go ahead?\n\nThanks,\n' + WS.shortName(WS.state.settings.name), null, 'Ask ' + (o ? o.contact || o.name : 'the operator') + ' for their OK');
          return;
        }
        WS.notify((o ? o.contact + ', ' + o.name : 'the operator'), WS.channels(), 'Extra work needs your OK', askTx + ' Photos and the full price are on your portal.', 'approval');
        WS.save();
        O.closeModal();
        O.go('approvals');
        WS.toast('Sent to ' + (o ? o.contact : 'the operator') + ' by ' + WS.channels() + '.', 'ok');
      });
    function recalc() {
      var sp = WS.stockItem($('xPart').value);
      var hours = parseFloat($('xHours').value) || 0;
      var qty = (parseFloat($('xQty').value) > 0 ? parseFloat($('xQty').value) : 1);
      var labour = hours * rc.rate;
      var parts = sp ? sp.cost * qty * (1 + rc.markup / 100) : 0;
      var net = labour + parts, vat = net * WS.state.settings.vat / 100;
      $('xTot').innerHTML =
        '<div><span>Labour ' + WS.hrs(hours) + '</span><b>' + WS.money(labour) + '</b></div>' +
        '<div><span>Parts</span><b>' + WS.money(parts) + '</b></div>' +
        '<div><span>VAT</span><b>' + WS.money(vat) + '</b></div>' +
        '<div class="g"><span>They will be asked to approve</span><span>' + WS.money(net + vat) + '</span></div>';
    }
    ['xHours', 'xPart', 'xQty'].forEach(function (id) {
      var el = $(id);
      el.oninput = recalc; el.onchange = recalc;
    });
    recalc();
    setTimeout(function () { var t = $('xTitle'); if (t) t.focus(); }, 60);
  };

  /* ============================ authorisations ============================ */
  S.approvals = function () {
    var st = WS.state;
    var tab = O.tab.appr || 'open';
    var all = st.approvals.slice().sort(function (a, b) { return String(b.raisedAt).localeCompare(String(a.raisedAt)); });
    var open = all.filter(function (a) { return a.status === 'Sent' || a.status === 'Draft'; });
    var list = tab === 'open' ? open : tab === 'yes' ? all.filter(function (a) { return a.status === 'Approved'; })
      : tab === 'no' ? all.filter(function (a) { return a.status === 'Declined'; }) : all;
    var waiting = open.reduce(function (s2, a) { return s2 + WS.approvalTotals(a).total; }, 0);

    return head('Authorisations', 'Extra work the fitters have found that the customer has to say yes to',
      (window.NB ? '' : '<button class="btn alt sm" id="aPortal">Open the customer portal</button>')) +
      '<div class="grid g3" style="margin-bottom:16px">' +
      stat('Waiting on a reply', open.length, open.length ? 'jobs are stopped' : 'nothing pending', open.length ? 'warn' : 'ok') +
      stat('Value held up', WS.money0(waiting), 'inc VAT', waiting ? 'warn' : '') +
      stat('Approved this month', all.filter(function (a) { return a.status === 'Approved'; }).length, 'extra work sold', 'ok') +
      '</div>' +
      '<div class="ptab">' +
      [['open', 'Waiting', open.length], ['yes', 'Approved', all.filter(function (a) { return a.status === 'Approved'; }).length],
       ['no', 'Declined', all.filter(function (a) { return a.status === 'Declined'; }).length], ['all', 'Everything', all.length]].map(function (t) {
        return '<button data-tab="' + t[0] + '"' + (tab === t[0] ? ' class="on"' : '') + '>' + t[1] + '<span class="n">' + t[2] + '</span></button>';
      }).join('') + '</div>' +
      (list.length ? list.map(function (a) {
        var v = WS.vehicle(a.vehicleId), o = WS.operator(a.operatorId), t = WS.approvalTotals(a);
        var cls = a.status === 'Approved' ? 'done' : a.status === 'Declined' ? 'no' : '';
        return '<div class="appr ' + cls + '">' +
          '<div class="ah"><div><h3>' + esc(a.title) + '</h3>' +
          '<div class="meta">' + esc(v ? v.reg : '') + ' · ' + esc(o ? o.name : '') + ' · found by ' + esc(a.raisedBy) + ' at ' + esc(WS.timeUK(a.raisedAt)) + '</div></div>' +
          '<div class="sp">' + pill(a.status === 'Sent' ? 'Waiting on ' + (o ? o.contact.split(' ')[0] : 'them') : a.status,
            a.status === 'Approved' ? 'ok' : a.status === 'Declined' ? 'bad' : 'warn') + '</div></div>' +
          '<div class="det">' + esc(a.detail) + '</div>' +
          '<div class="money">' +
          '<div><span>Extra labour ' + WS.hrs(a.estHours) + ' at ' + WS.money(t.rate) + '</span><b>' + WS.money(t.labour) + '</b></div>' +
          // each part on its own line with its price, like an invoice; no price shows red (it cannot be sent at £0)
          (t.lines || []).map(function (l) { return '<div' + (l.each > 0 || l.noCharge ? '' : ' style="color:var(--bad);font-weight:700"') + '><span>' + esc(l.qty + ' x ' + l.name) + (l.partNo ? ' <span class="muted sm">' + esc(l.partNo) + '</span>' : '') + (l.each > 0 ? ' at ' + WS.money(l.each) : l.noCharge ? ' (no charge)' : ' (no price yet)') + '</span><b>' + WS.money(l.total) + '</b></div>'; }).join('') +
          ((t.lines || []).length ? '<div><span>Parts</span><b>' + WS.money(t.parts) + '</b></div>' : '') +
          '<div><span>VAT</span><b>' + WS.money(t.vat) + '</b></div>' +
          '<div class="g"><span>Total</span><span>' + WS.money(t.total) + '</span></div></div>' +
          (WS.unpricedParts && WS.unpricedParts(a).length && (a.status === 'Sent' || a.status === 'Draft') ? '<div class="flagbox" style="margin-top:10px">No price on ' + esc(WS.unpricedParts(a).map(function (p) { return p.name; }).join(', ')) + '. Tap Edit to price them (or tick No charge) before the quote goes.</div>' : '') +
          (a.changedSinceSent && (a.status === 'Sent' || a.status === 'Draft') ? '<div class="flagbox" style="margin-top:10px">Changed since it was sent. Send the new quote.</div>' : '') +
          (a.sentQuote ? '<div class="muted sm" style="margin-top:8px">Quote ' + esc(a.sentQuote.no) + ' sent as a PDF by ' + esc(a.sentQuote.by) + ', ' + esc(WS.timeUK(a.sentQuote.at)) + ', ' + WS.money(a.sentQuote.total) + '</div>' : '') +
          '<div class="inline" style="margin-top:12px">' + (a.status === 'Sent' || a.status === 'Draft' ? '<button class="btn sm" data-aqsend="' + esc(a.id) + '">Send quote (PDF)</button><button class="btn alt sm" data-aedit="' + esc(a.id) + '">Edit</button>' : '') + '<button class="btn alt sm" data-aquote="' + esc(a.id) + '">View quote</button>' +
          (a.status === 'Sent'
            ? (function () {
              // the count runs from the last time anyone contacted them: the send, or the latest chase
              var c = (a.chases || []).length ? a.chases[a.chases.length - 1] : null, from = c ? c.at : a.sentAt;
              return '<div class="await" style="flex-basis:100%;display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:10px;padding:9px 12px;border-radius:10px;background:var(--warn-l);color:var(--ink);font-size:13.5px">' +
                '<span style="width:8px;height:8px;border-radius:50%;background:var(--warn);flex:none"></span>' +
                '<b>' + (c ? 'Chased by ' + esc(c.by) : 'Sent') + ' <span data-ago="' + esc(from) + '">' + esc(WS.agoText(from)) + '</span>, no response</b>' +
                '<span class="muted sm">' + (c ? 'first sent ' : 'sent ') + 'by ' + esc(a.channel) + ' at ' + esc(WS.timeUK(a.sentAt)) +
                ((a.chases || []).length ? ' · chased ' + a.chases.length + (a.chases.length === 1 ? ' time' : ' times') : '') + '</span></div>' +
                '<span class="muted sm b">Chase by</span>' +
                '<button class="btn alt sm" data-chase="' + a.id + '" data-by="WhatsApp">WhatsApp</button>' +
                '<button class="btn alt sm" data-chase="' + a.id + '" data-by="text">Text</button>' +
                '<button class="btn alt sm" data-chase="' + a.id + '" data-by="phone">Call</button>' +
                (window.NB ? '' : '<button class="btn alt sm right" data-aview="' + a.id + '">See what they see</button>');
            })()
            : '<span class="muted sm">' + esc(a.status) + ' by ' + esc(a.decidedBy || (o ? o.contact : '')) + ' at ' + esc(WS.whenUK(a.decidedAt)) + '</span>') +
          '</div></div>';
      }).join('') : '<div class="card">' + empty('Nothing here.') + '</div>');
  };

  W.approvals = function () {
    // opened after the click has finished, so the click that opened it cannot close it again
    document.querySelectorAll('[data-aqsend]').forEach(function (b) { b.onclick = function (e) { e.stopPropagation(); var id = b.dataset.aqsend; setTimeout(function () { O.approvalSend(id); }, 0); }; });
    document.querySelectorAll('[data-aedit]').forEach(function (b) { b.onclick = function (e) { e.stopPropagation(); var id = b.dataset.aedit; setTimeout(function () { O.approvalEdit(id); }, 0); }; });
    document.querySelectorAll('[data-aquote]').forEach(function (b) { b.onclick = function (e) { e.stopPropagation(); var id = b.dataset.aquote; setTimeout(function () { O.approvalQuote(id); }, 0); }; });
    document.querySelectorAll('[data-tab]').forEach(function (b) {
      b.onclick = function () { O.tab.appr = b.dataset.tab; O.render(); };
    });
    document.querySelectorAll('[data-chase]').forEach(function (b) {
      b.onclick = function () {
        var a = WS.approval(b.dataset.chase), o = WS.operator(a.operatorId), v = WS.vehicle(a.vehicleId);
        var by = b.dataset.by || 'WhatsApp';
        // logged on the request, and the "no response" count starts again from now
        a.chases = a.chases || [];
        a.chases.push({ at: WS.stampSec(), by: by, who: (WS.me && WS.me() ? WS.me().first : '') || 'Office' });
        if (by === 'phone') {
          WS.notify(o.contact + ', ' + o.name, 'phone', 'Call logged: extra work on ' + (v ? v.reg : ''),
            'Rang ' + o.contact + ' on ' + (o.phone || 'the number on file') + ' about ' + a.title + '.', 'approval');
        } else {
          WS.notify(o.contact + ', ' + o.name, by === 'text' ? 'SMS' : 'WhatsApp', 'Reminder: extra work on ' + (v ? v.reg : ''),
            'Just a reminder that ' + (v ? v.reg : 'your vehicle') + ' is waiting on your OK for ' + a.title + '.', 'approval');
        }
        WS.save();
        WS.toast(by === 'phone' ? 'Call to ' + o.contact + ' logged on the request.' : 'Chase logged on the request. Sending by ' + by + ' switches on with your email set-up; until then contact ' + o.contact + ' yourself.', 'ok');
        O.render();
      };
    });
    document.querySelectorAll('[data-aview]').forEach(function (b) {
      b.onclick = function () {
        var a = WS.approval(b.dataset.aview), oid = (WS.operator(a.operatorId) || {}).id;
        // on a laptop the customer's portal opens over the office, signed in as them
        if (O.openPortal && window.innerWidth > 760) O.openPortal(oid); else window.open('portal.html#' + oid, '_blank');
      };
    });
    var p = $('aPortal');
    if (p) p.onclick = function () { if (O.openPortal && window.innerWidth > 760) O.openPortal(null, { site: true }); else window.open('portal.html', '_blank'); };
  };

  /* ============================ driver checks ============================ */
  S.checks = function () {
    var st = WS.state, T = WS.day(0);
    var today = st.checks.filter(function (c) { return c.date === T; })
      .sort(function (a, b) { return String(b.at).localeCompare(String(a.at)); });
    var withDef = today.filter(function (c) { return c.defects.length; });
    var missing = st.drivers.filter(function (d) {
      return !st.checks.some(function (c) { return c.driverId === d.id && c.date === T; });
    });

    return head('Driver checks', 'First use checks sent in from the drivers this morning',
      '<button class="btn alt sm" id="ckApp">Open the driver app</button>') +
      '<div class="grid g4" style="margin-bottom:16px">' +
      stat('Checks in today', today.length + ' of ' + st.drivers.length, missing.length ? missing.length + ' not done yet' : 'everyone has checked in',
        missing.length ? 'warn' : 'ok') +
      stat('Defects reported', withDef.length, withDef.length ? 'needs a job card' : 'all nil defect', withDef.length ? 'bad' : 'ok') +
      stat('Turned into jobs', today.filter(function (c) { return c.jobId; }).length, 'already on the board', 'ok') +
      stat('Nil defect', today.length - withDef.length, 'nothing found', 'ok') +
      '</div>' +
      (missing.length ? '<div class="flagbox" style="margin-bottom:14px"><b>Not checked in yet:</b> ' +
        esc(missing.map(function (d) { return d.name; }).join(', ')) + '. The operator should be chasing these.</div>' : '') +
      '<div class="tablewrap"><table class="tbl"><thead><tr>' +
      '<th>Time</th><th>Driver</th><th>Vehicle</th><th class="hide-sm">Where</th><th>Result</th><th></th></tr></thead><tbody>' +
      (today.length ? today.map(function (c) {
        var d = WS.driver(c.driverId), v = WS.vehicle(c.vehicleId);
        var def = c.defects[0];
        return '<tr class="click" data-ck="' + c.id + '"><td>' + esc(WS.timeUK(c.at)) + '</td>' +
          '<td>' + esc(d ? d.name : '') + '</td>' +
          '<td><span class="reg">' + esc(v ? v.reg : '') + '</span></td>' +
          '<td class="hide-sm muted sm">' + esc(c.location || '') + '</td>' +
          '<td>' + (def ? pill(def.severity + ': ' + def.item, def.severity === 'Dangerous' ? 'bad' : 'warn') : pill('Nil defect', 'ok')) + '</td>' +
          '<td class="num">' + (c.jobId ? chip('job raised', 'ok') : def ? '<button class="btn sm" data-mkjob="' + c.id + '">Raise a job</button>' : '') + '</td></tr>';
      }).join('') : '<tr><td colspan="6">' + empty('No checks in yet today.') + '</td></tr>') +
      '</tbody></table></div>';
  };

  W.checks = function () {
    document.querySelectorAll('[data-ck]').forEach(function (r) {
      r.onclick = function (e) { if (e.target.closest('button')) return; O.checkView(r.dataset.ck); };
    });
    document.querySelectorAll('[data-mkjob]').forEach(function (b) {
      b.onclick = function (e) { e.stopPropagation(); O.jobFromCheck(b.dataset.mkjob); };
    });
    $('ckApp').onclick = function () { window.open('driver.html', '_blank'); };
  };

  O.checkView = function (id) {
    var c = WS.check(id), d = WS.driver(c.driverId), v = WS.vehicle(c.vehicleId);
    var body = '<div class="grid g3" style="margin-bottom:14px">' +
      '<div><div class="muted sm">Driver</div><div class="b">' + esc(d ? d.name : '') + '</div></div>' +
      '<div><div class="muted sm">Vehicle</div><div class="b">' + esc(v ? v.reg : '') + '</div></div>' +
      '<div><div class="muted sm">When and where</div><div class="b">' + esc(WS.whenUK(c.at)) + '</div>' +
      '<div class="muted sm">' + esc(c.location || '') + '</div></div></div>' +
      (c.defects.length ? c.defects.map(function (df) {
        return '<div class="flagbox"><b>' + esc(df.severity) + ' · ' + esc(df.item) + '</b><br>' + esc(df.note) + '</div>';
      }).join('') : '<div class="note">Nil defect. The driver checked every item and found nothing.</div>') +
      c.sections.map(function (sec) {
        var bad = sec.items.filter(function (i) { return i.state === 'D'; }).length;
        return '<div class="isec"><div class="sh">' + esc(sec.name) +
          '<span class="cnt">' + (bad ? bad + ' defect' : 'all clear') + '</span></div>' +
          sec.items.map(function (i) {
            return '<div class="iitem"><div class="nm">' + esc(i.name) + '</div>' +
              pill(i.state === 'D' ? 'Defect' : 'Serviceable', i.state === 'D' ? 'bad' : 'ok') + '</div>';
          }).join('') + '</div>';
      }).join('');
    O.modal('Driver check · ' + (v ? v.reg : ''), body,
      c.defects.length && !c.jobId ? 'Raise a job card' : null,
      function () { O.closeModal(); O.jobFromCheck(id); }, 'wide');
  };

  O.jobFromCheck = function (id) {
    var c = WS.check(id), v = WS.vehicle(c.vehicleId), df = c.defects[0];
    var n = WS.nextNo(WS.state.jobs, 1000);
    var j = {
      id: WS.uid('j'), no: 'JC' + n, vehicleId: c.vehicleId, operatorId: c.operatorId,
      type: 'Defect', date: WS.day(0), bay: '', fitterId: '',
      estHours: WS.stdTime('Defect'), order: 99,
      priority: df && df.severity === 'Dangerous' ? 'high' : 'normal',
      source: 'Driver check', status: 'booked',
      tasks: (WS.tasksFor ? WS.tasksFor('Defect') : WS.JOB_TASKS['Defect']).map(function (t, i) { return { id: 't' + i, text: t, done: false }; }),
      notes: 'Driver check ' + WS.timeUK(c.at) + ': ' + (df ? df.item + '. ' + df.note : ''),
      parts: [], clockOns: [], photos: [], inspection: null,
      defects: df ? [{ item: df.item, note: df.note, rectBy: '', rectAt: '', photo: df.photo || '' }] : [],
      qc: null, invoiceId: '', createdAt: WS.nowStamp(),
      audit: [{ at: WS.nowStamp(), who: 'Office', what: 'Job card raised from the driver check' }]
    };
    WS.state.jobs.push(j);
    c.jobId = j.id;
    if (df && df.severity === 'Dangerous' && v) {
      v.vor = true;
      v.notes = 'Off road after a driver defect report: ' + df.item;
    }
    WS.save();
    O.closeModal();
    O.render();
    WS.toast(j.no + ' raised from ' + (v ? v.reg : '') + '. Plan it onto a fitter.', 'ok');
  };

  /* ============================ quotes ============================ */
  S.quotes = function () {
    var st = WS.state;
    var list = st.quotes.slice().sort(function (a, b) { return b.date.localeCompare(a.date); });
    var open = list.filter(function (q) { return q.status === 'Sent'; });
    var val = open.reduce(function (s2, q) { return s2 + WS.quoteTotals(q).total; }, 0);
    return head('Quotes', 'Priced work out with the customer before it starts',
      '<button class="btn" id="qNew">New quote</button>') +
      '<div class="grid g3" style="margin-bottom:16px">' +
      stat('Out with customers', open.length, WS.money0(val) + ' of work', open.length ? 'warn' : '') +
      stat('Accepted', list.filter(function (q) { return q.status === 'Accepted'; }).length, 'ready to book in', 'ok') +
      stat('Win rate', (function () {
        var dec = list.filter(function (q) { return q.status === 'Accepted' || q.status === 'Declined'; });
        return dec.length ? Math.round(list.filter(function (q) { return q.status === 'Accepted'; }).length / dec.length * 100) + '%' : 'n/a';
      })(), 'of quotes decided', 'ok') +
      '</div>' +
      '<div class="tablewrap"><table class="tbl"><thead><tr><th>Quote</th><th>Customer</th><th class="hide-sm">Vehicle</th>' +
      '<th class="num">Total</th><th>Status</th><th></th></tr></thead><tbody>' +
      (list.length ? list.map(function (q) {
        var o = WS.operator(q.operatorId), v = WS.vehicle(q.vehicleId), t = WS.quoteTotals(q);
        return '<tr class="click" data-q="' + q.id + '"><td>' + esc(q.no) + '<div class="muted sm">' + esc(q.title) + '</div></td>' +
          '<td>' + esc(o ? o.name : '') + '</td>' +
          '<td class="hide-sm"><span class="reg">' + esc(v ? v.reg : '') + '</span></td>' +
          '<td class="num">' + WS.money(t.total) + '</td>' +
          '<td>' + pill(q.status, q.status === 'Accepted' ? 'ok' : q.status === 'Declined' ? 'bad' : q.status === 'Sent' ? 'warn' : '') + '</td>' +
          '<td class="num"><span class="muted sm">Open ›</span></td></tr>';
      }).join('') : '<tr><td colspan="6">' + empty('No quotes yet.') + '</td></tr>') +
      '</tbody></table></div>';
  };

  W.quotes = function () {
    document.querySelectorAll('[data-q]').forEach(function (r) { r.onclick = function () { O.quoteView(r.dataset.q); }; });
    $('qNew').onclick = function () { O.newQuote(); };
  };

  /* the quote for extra work, as the customer sees it: print or save as a PDF, or email it (Lily, 3 Dec 13:23: "How do you view the quote?") */
  O.approvalQuote = function (id) {
    var a = WS.approval(id); if (!a) return;
    var o = WS.operator(a.operatorId) || {}, v = WS.vehicle(a.vehicleId), j = a.jobId ? WS.job(a.jobId) : null, t = WS.approvalTotals(a), rc = WS.rateFor(a.operatorId), st = WS.state.settings;
    var reg = v ? v.reg + (WS.fleetNo && WS.fleetNo(v) ? ' (' + WS.fleetNo(v) + ')' : '') : '';
    var row = function (d, q, u, tot) { return '<tr><td>' + esc(d) + '</td><td class="num">' + q + '</td><td class="num">' + u + '</td><td class="num">' + tot + '</td></tr>'; };
    var lines = row('Labour', WS.hrs(a.estHours), WS.money(t.rate) + ' an hour', WS.money(t.labour)) +
      (t.lines || []).map(function (l) { return row(l.name + (l.partNo ? ' (' + l.partNo + ')' : '') + (l.each > 0 || l.noCharge ? '' : ': NO PRICE YET'), l.qty, l.noCharge ? 'no charge' : WS.money(l.each), WS.money(l.total)); }).join('');
    var body = '<div class="aq" id="aqDoc">' +
      '<div class="inline" style="justify-content:space-between;align-items:flex-start;margin-bottom:14px"><div><div class="b" style="font-size:17px">' + esc(st.name || '') + '</div>' +
      '<div class="muted sm">' + esc([st.address, st.phone, st.email].filter(Boolean).join(' · ')) + '</div></div>' +
      '<div style="text-align:right"><div class="b" style="font-size:17px">Quote for extra work</div><div class="muted sm">' + esc(WS.dateUK(String(a.raisedAt || '').slice(0, 10))) + (j ? ' · ' + esc(j.no) : '') + '</div></div></div>' +
      '<div class="grid g3" style="margin-bottom:14px"><div><div class="muted sm">Customer</div><div class="b">' + esc(o.name || '') + '</div><div class="sm">' + esc(o.contact || '') + '</div></div>' +
      '<div><div class="muted sm">Vehicle</div><div class="b">' + esc(reg) + '</div></div>' +
      '<div><div class="muted sm">Status</div><div class="b">' + esc(a.status === 'Sent' ? 'Waiting for your OK' : a.status) + '</div></div></div>' +
      '<h3 style="margin:0 0 6px">' + esc(a.title) + '</h3>' + (a.detail ? '<div style="margin-bottom:12px">' + esc(a.detail) + '</div>' : '') +
      '<div class="tablewrap"><table class="tbl"><thead><tr><th>Item</th><th class="num">Qty</th><th class="num">Each</th><th class="num">Amount</th></tr></thead><tbody>' + lines +
      '<tr><td colspan="3" class="num">Subtotal</td><td class="num">' + WS.money(t.net) + '</td></tr>' +
      '<tr><td colspan="3" class="num">VAT</td><td class="num">' + WS.money(t.vat) + '</td></tr>' +
      '<tr><td colspan="3" class="num b">Total</td><td class="num b">' + WS.money(t.total) + '</td></tr></tbody></table></div>' +
      '<div class="muted sm" style="margin-top:10px">Found by ' + esc(a.raisedBy || '') + '. Nothing extra is done until you say yes.</div></div>';
    O.modal('Quote: ' + (v ? v.reg : '') + ' · ' + a.title, body, 'Print or save as PDF', function () { O.printModal(); }, 'wide',
      '<button class="btn alt" id="aqMail">Email it</button>');
    var mb = $('aqMail');
    if (mb) mb.onclick = function () {
      var text = 'Hi ' + (String(o.contact || '').split(' ')[0] || 'there') + ',\n\nOn ' + (v ? v.reg : 'your vehicle') + ' we found: ' + a.title + (a.detail ? '. ' + a.detail : '') + '.\n\n' +
        'Labour ' + WS.hrs(a.estHours) + ': ' + WS.money(t.labour) + '\n' + (a.parts || []).map(function (p) { return p.qty + ' x ' + p.name; }).join(', ') + ((a.parts || []).length ? ': ' + WS.money(t.parts) + '\n' : '') +
        'VAT: ' + WS.money(t.vat) + '\nTotal: ' + WS.money(t.total) + '\n\nCan you let us know if you are happy for us to go ahead?\n\nThanks,\n' + (WS.shortName ? WS.shortName(st.name || '') : st.name || '');
      if (O.sendYourself) O.sendYourself(o, 'Quote for extra work: ' + (v ? v.reg : ''), text, null, 'Email the quote');
      else location.href = 'mailto:' + encodeURIComponent(o.email || '') + '?subject=' + encodeURIComponent('Quote for extra work') + '&body=' + encodeURIComponent(text);
    };
  };
  O.quoteView = function (id) {
    var q = WS.quote(id), o = WS.operator(q.operatorId), v = WS.vehicle(q.vehicleId), t = WS.quoteTotals(q);
    var body = '<div class="grid g3" style="margin-bottom:14px">' +
      '<div><div class="muted sm">Customer</div><div class="b">' + esc(o ? o.name : '') + '</div></div>' +
      '<div><div class="muted sm">Vehicle</div><div class="b">' + esc(v ? v.reg : '') + '</div></div>' +
      '<div><div class="muted sm">Raised</div><div class="b">' + WS.dateUK(q.date) + '</div></div></div>' +
      '<h3 style="margin:0 0 8px">' + esc(q.title) + '</h3>' +
      '<div class="tablewrap"><table class="tbl"><thead><tr><th>Item</th><th class="num">Qty</th><th class="num">Unit</th><th class="num">Total</th></tr></thead><tbody>' +
      q.lines.map(function (l) {
        return '<tr><td>' + esc(l.desc) + '<div class="muted sm">' + esc(l.kind) + '</div></td>' +
          '<td class="num">' + l.qty + '</td><td class="num">' + WS.money(l.unit) + '</td>' +
          '<td class="num">' + WS.money(l.qty * l.unit) + '</td></tr>';
      }).join('') + '</tbody></table></div>' +
      '<div class="money" style="margin-top:12px"><div><span>Net</span><b>' + WS.money(t.net) + '</b></div>' +
      '<div><span>VAT</span><b>' + WS.money(t.vat) + '</b></div>' +
      '<div class="g"><span>Total</span><span>' + WS.money(t.total) + '</span></div></div>';
    var extra = q.status === 'Draft' ? '<button class="btn alt" id="qSend">Send it to the customer</button>' :
      q.status === 'Sent' ? '<button class="btn alt" id="qAcc">Mark as accepted</button>' : '';
    O.modal(q.no, body, q.status === 'Accepted' ? 'Book the work in' : null, function () {
      O.bookinDraft = { op: q.operatorId, veh: q.vehicleId, type: 'Repair', est: q.lines.filter(function (l) { return l.kind === 'Labour'; }).reduce(function (s2, l) { return s2 + l.qty; }, 0) || 2 };
      O.closeModal(); O.go('bookin');
    }, 'wide', extra);
    var sd = $('qSend');
    if (sd && window.NB && O.sendYourself) sd.onclick = function () {
      var vq = WS.vehicle(q.vehicleId);
      O.closeModal();
      O.sendYourself(o, 'Quote ' + q.no + (vq ? ' for ' + vq.reg : ''), 'Hi ' + (String(o.contact || '').split(' ')[0] || 'there') + ',\n\nHere is our quote ' + q.no + (vq ? ' for ' + vq.reg : '') + ': ' +
        q.title + ', ' + WS.money(t.total) + ' inc VAT.\n\nLet us know if you would like us to go ahead.\n\nThanks,\n' + WS.shortName(WS.state.settings.name), function () {
          q.status = 'Sent'; q.sentAt = WS.nowStamp(); WS.save(); O.render();
        }, 'Send quote ' + q.no);
    }
    else if (sd) sd.onclick = function () {
      q.status = 'Sent'; q.sentAt = WS.nowStamp();
      WS.notify(o.contact + ', ' + o.name, WS.channels(), 'Quote ' + q.no, q.title + ' · ' + WS.money(t.total) + ' inc VAT.', 'quote');
      WS.save(); O.closeModal(); O.render();
      WS.toast('Quote sent to ' + o.contact + '.', 'ok');
    };
    var ac = $('qAcc');
    if (ac) ac.onclick = function () {
      q.status = 'Accepted'; q.decidedAt = WS.nowStamp();
      WS.save(); O.closeModal(); O.render();
      WS.toast('Marked as accepted.', 'ok');
    };
  };

  O.newQuote = function () {
    var st = WS.state;
    O.modal('New quote',
      '<div class="row"><label class="f"><span class="lb">Customer</span><select class="in" id="qOp">' +
      O.opts(WS.pickOps(), '', 'id', 'name') + '</select></label>' +
      '<label class="f"><span class="lb">Vehicle</span><select class="in" id="qVeh"></select></label></div>' +
      '<label class="f"><span class="lb">What is it for</span><input class="in" id="qTitle" placeholder="Brake overhaul, drive axle"></label>' +
      '<label class="f"><span class="lb">Description for the customer</span><textarea class="in" id="qDesc" rows="2" placeholder="Strip and inspect both drive axle brakes, replace pads and discs, road test"></textarea></label>' +
      '<div class="row"><label class="f"><span class="lb">Labour hours</span><input class="in" id="qLh" type="number" step="0.25" min="0" value="3"></label>' +
      '<label class="f"><span class="lb">Labour rate per hour £</span><input class="in" id="qRate" type="number" step="0.5" min="0"></label></div>' +
      '<div class="row"><label class="f"><span class="lb">Parts</span><input class="in" id="qPd" placeholder="Pads and discs, drive axle"></label>' +
      '<label class="f"><span class="lb">Parts cost to you £</span><input class="in" id="qPc" type="number" step="0.01" min="0" value="0"></label></div>' +
      '<label class="f"><span class="lb">Customer PO number (if they use one)</span><input class="in" id="qPo" placeholder="Carried onto the invoice"></label>' +
      '<div id="qPrev" class="money"></div>',
      'Create the quote', function () {
        var opId = $('qOp').value, rc = WS.rateFor(opId);
        var lh = parseFloat($('qLh').value) || 0, pc = parseFloat($('qPc').value) || 0;
        var rate = parseFloat($('qRate').value) || rc.rate;
        var title = $('qTitle').value.trim() || 'Workshop work';
        var lines = [{ kind: 'Labour', desc: $('qDesc').value.trim() || title, qty: lh, unit: rate }];
        if (pc) lines.push({ kind: 'Part', desc: $('qPd').value.trim() || 'Parts and materials', qty: 1, unit: Math.round(pc * (1 + rc.markup / 100) * 100) / 100 });
        var q = {
          id: WS.uid('q'), no: 'QT-' + (2043 + st.quotes.length + 1), operatorId: opId,
          vehicleId: $('qVeh').value, date: WS.day(0), title: title, lines: lines, po: $('qPo').value.trim(),
          status: 'Draft', sentAt: '', decidedAt: ''
        };
        st.quotes.push(q);
        WS.save(); O.closeModal(); O.render();
        WS.toast(q.no + ' created as a draft' + (q.po ? ', PO ' + q.po : '') + '.', 'ok');
      });
    function fillV() {
      var list = WS.vehiclesOf($('qOp').value);
      $('qVeh').innerHTML = list.map(function (v) { return '<option value="' + v.id + '">' + esc(v.reg) + '</option>'; }).join('');
      $('qRate').value = WS.rateFor($('qOp').value).rate;
    }
    function prev() {
      var rc = WS.rateFor($('qOp').value);
      var lh = parseFloat($('qLh').value) || 0, pc = parseFloat($('qPc').value) || 0;
      var rate = parseFloat($('qRate').value) || 0;
      var parts = pc * (1 + rc.markup / 100);
      var net = lh * rate + parts;
      var vat = net * st.settings.vat / 100;
      $('qPrev').innerHTML = '<div><span>Labour ' + WS.hrs(lh) + ' at ' + WS.money(rate) + ' an hour</span><b>' + WS.money(lh * rate) + '</b></div>' +
        '<div><span>Parts plus ' + rc.markup + '%</span><b>' + WS.money(parts) + '</b></div>' +
        '<div><span>Net</span><b>' + WS.money(net) + '</b></div>' +
        '<div><span>VAT ' + st.settings.vat + '%</span><b>' + WS.money(vat) + '</b></div>' +
        '<div class="g"><span>Total inc VAT</span><span>' + WS.money(net + vat) + '</span></div>';
    }
    $('qOp').onchange = function () { fillV(); prev(); };
    ['qLh', 'qPc', 'qRate'].forEach(function (i) { $(i).oninput = prev; });
    fillV(); prev();
  };

  /* ============================ campaigns and recalls ============================ */
  S.campaigns = function () {
    var st = WS.state;
    return head('Campaigns and recalls', 'Jobs that apply to a group of vehicles, tracked until every one is done',
      '<button class="btn alt sm" data-go="library">Technical library</button><button class="btn" id="cNew">New campaign</button>') +
      st.campaigns.map(function (c) {
        var hits = WS.liveVehicles().filter(function (v) {
          return (c.applies.make && c.applies.make === v.make) || (c.applies.type && c.applies.type === v.type);
        });
        var done = hits.filter(function (v) { return c.done.indexOf(v.id) >= 0; });
        var pct = hits.length ? Math.round(done.length / hits.length * 100) : 100;
        var du = WS.dueState(c.due);
        return '<div class="card"><div class="ch"><div><h2>' + esc(c.ref) + ' · ' + esc(c.title) + '</h2>' +
          '<div class="sub muted sm">' + esc(c.kind) + ' · applies to ' + esc(c.applies.make || c.applies.type) + '</div></div>' +
          '<div class="sp">' + pill(du.label, du.cls) + '</div></div>' +
          '<div class="hint" style="margin-bottom:12px">' + esc(c.detail) + '</div>' +
          '<div class="inline" style="margin-bottom:8px"><b>' + done.length + ' of ' + hits.length + ' done</b>' +
          '<span class="muted sm">' + pct + '%</span></div>' +
          '<div class="gauge"><i class="' + (pct === 100 ? 'ok' : pct > 50 ? 'warn' : 'bad') + '" style="width:' + Math.max(2, pct) + '%"></i></div>' +
          '<div class="tablewrap" style="margin-top:12px"><table class="tbl"><tbody>' +
          hits.map(function (v) {
            var isDone = c.done.indexOf(v.id) >= 0;
            return '<tr><td><span class="reg">' + esc(v.reg) + '</span> <span class="muted sm">' + esc(v.make + ' ' + v.model) + '</span></td>' +
              '<td>' + esc((WS.operator(v.operatorId) || {}).name || '') + '</td>' +
              '<td class="num">' + (isDone ? pill('done', 'ok') :
                '<button class="btn alt sm" data-camp="' + c.id + '" data-cv="' + v.id + '">Mark done</button>') + '</td></tr>';
          }).join('') + '</tbody></table></div></div>';
      }).join('');
  };

  W.campaigns = function () {
    document.querySelectorAll('[data-camp]').forEach(function (b) {
      b.onclick = function () {
        var c = WS.state.campaigns.filter(function (x) { return x.id === b.dataset.camp; })[0];
        c.done.push(b.dataset.cv);
        WS.save(); O.render();
        WS.toast('Marked off the campaign.', 'ok');
      };
    });
    $('cNew').onclick = function () {
      var makes = WS.state.vehicles.map(function (v) { return v.make; }).filter(function (m, i, a) { return a.indexOf(m) === i; });
      O.modal('New campaign',
        '<label class="f"><span class="lb">Reference</span><input class="in" id="cRef" placeholder="INT-010"></label>' +
        '<label class="f"><span class="lb">Title</span><input class="in" id="cTitle"></label>' +
        '<div class="row"><label class="f"><span class="lb">Kind</span><select class="in" id="cKind">' +
        O.opts(['Internal campaign', 'Manufacturer recall', 'Software update', 'Safety notice']) + '</select></label>' +
        '<label class="f"><span class="lb">Applies to make</span><select class="in" id="cMake">' + O.opts(makes) + '</select></label>' +
        '<label class="f"><span class="lb">Do it by</span><input class="in" id="cDue" type="date" value="' + WS.day(30) + '"></label></div>' +
        '<label class="f"><span class="lb">What to do</span><textarea class="in" id="cDet"></textarea></label>',
        'Create it', function () {
          WS.state.campaigns.push({
            id: WS.uid('c'), ref: $('cRef').value || 'INT', title: $('cTitle').value || 'Campaign',
            kind: $('cKind').value, applies: { make: $('cMake').value }, detail: $('cDet').value,
            due: $('cDue').value, created: WS.day(0), done: []
          });
          WS.save(); O.closeModal(); O.render();
          WS.toast('Campaign created and applied to every matching vehicle.', 'ok');
        });
    };
    O.wireGo();
  };

  S.library = function () {
    return head('Technical library', 'Torque settings, schedules and procedures the fitters can pull up on the phone') +
      WS.state.library.map(function (l) {
        return '<div class="card"><div class="ch"><div><h2>' + esc(l.title) + '</h2>' +
          '<div class="sub muted sm">' + esc(l.kind) + ' · ' + esc(l.applies) + '</div></div></div>' +
          '<div class="hint">' + esc(l.body) + '</div></div>';
      }).join('');
  };

  /* ============================ activity log ============================ */
  S.alerts = function () {
    var st = WS.state;
    var items = (st.notifications || []).map(function (n) {
      return '<li><div class="ic ' + (n.kind === 'approval' ? 'warn' : n.kind === 'ready' ? 'ok' : 'go') + '">' +
        (n.channel.indexOf('WhatsApp') >= 0 ? '◎' : n.channel === 'SMS' ? '✉' : '@') + '</div>' +
        '<div style="min-width:0"><div class="t">' + esc(n.subject) + '</div>' +
        '<div class="s">' + esc(n.body) + '</div>' +
        '<div class="s muted">To ' + esc(n.to) + ' by ' + esc(n.channel) + '</div></div>' +
        '<div class="w">' + esc(WS.whenUK(n.at)) + '</div></li>';
    }).join('');
    return head('Activity', 'Everything the system has sent out on your behalf') +
      '<div class="note" style="margin-bottom:14px">These are logged here. Sending by WhatsApp, text and email switches on with your messaging set-up.</div>' +
      '<div class="card">' + (items ? '<ul class="feed">' + items + '</ul>' : empty('Nothing sent yet.')) + '</div>';
  };
  W.alerts = function () { };
})();
