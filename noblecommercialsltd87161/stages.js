/* Job stages (George's video, 2 Dec: "once a technician has completed a job... it would be good if we could have it like
   Truckfile: go on to view and then these ones are finished, so we can do the QC sign off from the control room and then it
   goes through to invoicing"). One screen, every job by where it is up to, the same stages in the same order as the old
   system. Finished jobs wait here with a QC sign off button; signed off jobs wait here with Create invoice. */
(function () {
  var $ = WS.$, esc = WS.esc, O = WS.O, S = O.SCREENS, W = O.WIRE;
  var css = document.createElement('style');
  css.textContent =
    '.st-tabs{display:flex;flex-wrap:wrap;gap:6px;margin:0 0 12px}' +
    '.st-tabs .btn .st-n{display:inline-block;min-width:20px;margin-left:6px;padding:1px 6px;border-radius:999px;background:rgba(127,127,127,.18);font-size:12px;font-weight:700;text-align:center}' +
    '.st-tabs .btn.st-need:not(.st-on) .st-n{background:var(--warn-l);color:var(--ink);outline:1px solid var(--warn)}' +
    '.st-bar{display:flex;gap:10px;align-items:center;flex-wrap:wrap;margin:0 0 10px}.st-bar .in{flex:1 1 220px;min-width:0}' +
    '.st-tbl td.st-act{text-align:right;white-space:nowrap}';
  document.head.appendChild(css);

  function started(j) { return (j.clockOns || []).length > 0 || (j.work || []).length > 0; }
  function inv(j) { return j.invoiceId ? WS.invoice(j.invoiceId) : null; }
  var TABS = [
    { k: 'booked', name: 'Booked', none: 'Nothing booked that has not been started.', is: function (j) { return (j.status === 'booked' || j.status === 'in_bay') && !started(j); } },
    { k: 'wip', name: 'In progress', none: 'Nothing is being worked on.', is: function (j) { return j.status === 'in_progress' || j.status === 'waiting_parts' || j.status === 'waiting_auth' || ((j.status === 'booked' || j.status === 'in_bay') && started(j)); } },
    { k: 'fin', name: 'Finished', need: true, none: 'Nothing is waiting for QC sign off.', is: function (j) { return j.status === 'qc'; } },
    { k: 'qc', name: 'QC signed off', need: true, none: 'Nothing is waiting to be invoiced.', is: function (j) { return j.status === 'done' && !j.invoiceId; } },
    { k: 'inv', name: 'Invoiced', none: 'No invoices are waiting to be paid.', is: function (j) { var i = inv(j); return !!j.invoiceId && !(i && i.paid); } },
    { k: 'paid', name: 'Paid', none: 'No paid jobs yet.', is: function (j) { var i = inv(j); return !!(i && i.paid); } },
    { k: 'hold', name: 'On hold', none: 'Nothing is on hold.', is: function (j) { return j.status === 'hold'; } },
    { k: 'cancelled', name: 'Not coming in', none: 'Nothing was cancelled.', is: function (j) { return j.status === 'cancelled'; } }
  ];
  function tab() { for (var i = 0; i < TABS.length; i++) if (TABS[i].k === O.stageTab) return TABS[i]; return TABS[2]; }
  function stageOf(j) { for (var i = TABS.length - 1; i >= 0; i--) if (TABS[i].is(j)) return TABS[i].k; return ''; }
  function lists() {
    var out = {}; TABS.forEach(function (t) { out[t.k] = []; });
    WS.state.jobs.forEach(function (j) { var k = stageOf(j); if (k) out[k].push(j); });
    return out;
  }
  WS.jobStage = stageOf;
  function norm(s) { return String(s || '').toLowerCase().replace(/[^a-z0-9]/g, ''); }
  function whoOn(j) {
    var ids = [];
    (j.clockOns || []).forEach(function (c) { if (c.fitterId && ids.indexOf(c.fitterId) < 0) ids.push(c.fitterId); });
    if (!ids.length && j.fitterId) ids.push(j.fitterId);
    return ids.map(function (id) { var f = WS.fitter(id); return f ? f.name : ''; }).filter(Boolean).join(', ');
  }
  var MAX = 150;
  function tableHtml(list, t) {
    var q = norm(O.stageQ);
    if (q) list = list.filter(function (j) {
      var v = WS.vehicle(j.vehicleId), o = WS.operator(j.operatorId || (v && v.operatorId));
      return [j.no, j.orderNo, v && v.reg, v && v.fleetNo, o && o.name].some(function (x) { return norm(x).indexOf(q) >= 0; });
    });
    list = list.slice().sort(function (a, b) {
      var d = String(a.date || '').localeCompare(String(b.date || ''));
      return (t.k === 'booked' ? d : -d) || String(a.no).localeCompare(String(b.no));
    });
    if (!list.length) return O.empty(q ? 'No job here matches that.' : t.none);
    return '<div class="tablewrap"><table class="tbl st-tbl"><thead><tr><th>Date</th><th>Job</th><th>Vehicle</th><th class="hide-sm">Customer</th><th class="hide-sm">Fitter</th>' +
      '<th class="num hide-sm">Allowed</th><th class="num hide-sm">Taken</th><th></th></tr></thead><tbody>' +
      list.slice(0, MAX).map(function (j) {
        var v = WS.vehicle(j.vehicleId), o = WS.operator(j.operatorId || (v && v.operatorId)), i = inv(j);
        var act = t.k === 'fin' ? '<button type="button" class="btn sm" data-stqc="' + esc(j.id) + '">QC sign off</button>'
          : t.k === 'qc' ? '<button type="button" class="btn sm" data-stinv="' + esc(j.id) + '">Create invoice</button>'
          : (t.k === 'inv' || t.k === 'paid') && i ? '<span class="muted sm">' + esc(i.no || '') + '</span>' : '';
        return '<tr class="click" data-stj="' + esc(j.id) + '"><td>' + esc(j.date ? WS.dateUK(j.date) : 'No date') + '</td>' +
          '<td><b>' + esc(j.no) + '</b><div class="muted sm">' + esc(j.type) + (j.orderNo ? ' · order ' + esc(j.orderNo) : '') + '</div>' + (WS.techWriteUpHtml ? WS.techWriteUpHtml(j, true) : '') + '</td>' +
          '<td><span class="reg">' + (v && v.reg ? WS.fleetLead(v) : '') + esc(v ? v.reg || v.fleetNo || '' : '') + (v && v.reg ? WS.fleetTag(v) : '') + '</span></td>' +
          '<td class="hide-sm">' + esc(o ? o.name : 'Internal') + '</td><td class="hide-sm">' + esc(whoOn(j) || 'Nobody yet') + '</td>' +
          '<td class="num hide-sm">' + esc(WS.hrs(j.estHours || 0)) + '</td><td class="num hide-sm">' + esc(WS.hhmm(WS.hoursOn(j))) + '</td>' +
          '<td class="st-act">' + act + '</td></tr>';
      }).join('') + '</tbody></table></div>' +
      (list.length > MAX ? '<div class="muted sm" style="margin-top:8px">Showing ' + MAX + ' of ' + list.length + '. Type a reg, job number or customer above to narrow it down.</div>' : '');
  }
  var HINT = {
    fin: 'The fitter has tapped Job done. Check it, then QC sign off. It moves to QC signed off, ready to invoice.',
    qc: 'Signed off and ready. Create invoice sends it through to invoicing.'
  };

  S.stages = function () {
    var L = lists(), t = tab();
    return O.head('Job stages', 'Every job by where it is up to. Finished jobs wait here for QC sign off, then go through to invoicing.',
      '<button class="btn alt" id="stFind">Find a job</button><button class="btn alt" data-go="board">Workshop board</button>') +
      '<div class="st-tabs" role="tablist" aria-label="Stage">' + TABS.map(function (x) {
        var n = L[x.k].length, on = x.k === t.k;
        return '<button type="button" role="tab" aria-selected="' + on + '" class="btn sm' + (on ? ' st-on' : ' alt') + (x.need && n ? ' st-need' : '') + '" data-st="' + x.k + '">' + esc(x.name) + '<span class="st-n">' + n + '</span></button>';
      }).join('') + '</div>' +
      '<div class="card tight"><div class="st-bar"><input class="in" id="stQ" type="search" autocomplete="off" spellcheck="false" placeholder="Reg, job number, order number or customer" aria-label="Narrow this list" value="' + esc(O.stageQ || '') + '"></div>' +
      (HINT[t.k] ? '<div class="hint" style="margin-bottom:10px">' + HINT[t.k] + '</div>' : '') +
      '<div id="stList">' + tableHtml(L[t.k], t) + '</div></div>';
  };
  function wireList() {
    document.querySelectorAll('#stList [data-stj]').forEach(function (r) { r.onclick = function (e) { if (e.target.closest('button')) return; O.jobCard(r.dataset.stj); }; });
    document.querySelectorAll('#stList [data-stqc]').forEach(function (b) { b.onclick = function () { var j = WS.job(b.dataset.stqc); if (j && j.status === 'qc') O.qcPass(j); else O.render(); }; });
    document.querySelectorAll('#stList [data-stinv]').forEach(function (b) { b.onclick = function () { var j = WS.job(b.dataset.stinv); if (j && j.status === 'done' && !j.invoiceId) O.createInvoice(j); else O.render(); }; });
  }
  W.stages = function () {
    document.querySelectorAll('[data-st]').forEach(function (b) { b.onclick = function () { O.stageTab = b.dataset.st; O.render(); }; });
    if ($('stFind')) $('stFind').onclick = function () { O.findJob(); };
    var q = $('stQ');
    if (q) q.oninput = function () { O.stageQ = q.value; var t = tab(); $('stList').innerHTML = tableHtml(lists()[t.k], t); wireList(); };
    wireList();
  };

  /* in the menu under the Workshop board, with the number of finished jobs waiting for QC */
  var at = O.NAV.map(function (n) { return n.id; }).indexOf('board');
  O.NAV.splice(at >= 0 ? at + 1 : O.NAV.length, 0, { id: 'stages', name: 'Job stages', icon: '☰' });
  var n0 = O.navCountData;
  O.navCountData = function () {
    var c = n0 ? n0.apply(this, arguments) : {};
    c.stages = WS.state.jobs.filter(function (j) { return j.status === 'qc'; }).length;
    return c;
  };
})();
