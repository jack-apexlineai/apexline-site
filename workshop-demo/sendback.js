/* Send back to workshop (asked by a workshop office, 10 Dec). Any job at QC: the office types what is missing and it goes back to
   the technician who did it, marked sent back, with the note big on his iPad. He adds what is missing and Job done sends it to
   QC again. A signed inspection sheet he must change is opened again: who signed it and when stay on record (signedBefore),
   shown on the sheet as Changed after it was signed, and every change after is in the job history.
   Its own file so the office's job card (office2.js), the sheet (office3.js) and the iPad (fitter.js) change by a line or two.
   Loaded by the office (after office3.js) and by the iPad (before fitter.js). */
(function () {
  var esc = WS.esc, $ = function (id) { return document.getElementById(id); };

  /* ---------------- both apps ---------------- */
  WS.sbOpen = function (j) { return !!(j && j.sentBack && !j.sentBack.doneAt && !/^(qc|done|cancelled)$/.test(j.status || '')); };
  /* Job done on the iPad: the send back is answered */
  WS.sbDone = function (j, who) {
    if (!j || !j.sentBack || j.sentBack.doneAt) return;
    j.sentBack.doneAt = WS.nowStamp(); j.sentBack.doneBy = who || '';
    (j.sendBacks || []).forEach(function (s) { if (s.at === j.sentBack.at && !s.doneAt) { s.doneAt = j.sentBack.doneAt; s.doneBy = j.sentBack.doneBy; } });
    WS.audit(j, who || 'Technician', 'Sent to QC again after the send back');
  };
  WS.sbBox = function (j) {
    if (!WS.sbOpen(j)) return '';
    var s = j.sentBack;
    return '<div class="flagbox sentbk" style="margin-bottom:14px"><div style="font-size:20px;font-weight:900">Sent back by ' + esc(s.by) + ', ' + esc(WS.whenUK(s.at)) + '</div>' +
      '<div style="font-size:19px;font-weight:800;margin-top:6px">' + esc(s.note) + '</div>' +
      '<div class="muted sm" style="margin-top:6px">Add what is missing, then press Job done: it goes back to QC.</div></div>';
  };
  /* his My day: every job sent back to him, first, big and red */
  WS.sbMyDay = function (fid) {
    return (WS.state.jobs || []).filter(function (j) { return WS.sbOpen(j) && (j.sentBack.fid || j.fitterId) === fid; }).map(function (j) {
      return '<div class="card sbjob" data-job="' + esc(j.id) + '" role="button" style="border:3px solid var(--bad);cursor:pointer"><div class="rg" style="font-size:22px;font-weight:900">' +
        esc((WS.vehicle(j.vehicleId) || {}).reg || j.no) + ' <span class="pill bad">sent back</span></div>' + WS.sbBox(j) + '</div>';
    }).join('');
  };

  /* ---------------- the office ---------------- */
  WS.sentBackHtml = function (j) {
    var L = (j.sendBacks || []).slice().reverse(); if (!L.length) return '';
    var cur = j.sentBack && !j.sentBack.doneAt ? j.sentBack : null;
    return '<div class="flagbox" id="jSentBack" style="margin-bottom:14px;font-size:16px">' +
      (cur ? '<div style="font-size:19px;font-weight:900">Sent back to ' + esc((WS.fitter(cur.fid) || {}).name || 'the workshop') + ', ' + esc(WS.whenUK(cur.at)) + '</div>' +
        '<div style="font-size:17px;font-weight:800;margin-top:4px">' + esc(cur.note) + '</div><div class="muted sm">by ' + esc(cur.by) + '. It comes back to QC when he presses Job done.</div>'
        : '<div style="font-weight:800">Sent back to the workshop ' + L.length + (L.length === 1 ? ' time' : ' times') + '</div>') +
      L.filter(function (s) { return s.at !== (cur && cur.at); }).map(function (s) {
        return '<div class="muted sm" style="margin-top:6px">' + esc(WS.whenUK(s.at)) + ', ' + esc(s.by) + ': ' + esc(s.note) +
          (s.doneAt ? '. Back at QC ' + esc(WS.whenUK(s.doneAt)) + (s.doneBy ? ' (' + esc(s.doneBy) + ')' : '') : '') + '</div>';
      }).join('') + '</div>';
  };
  WS.signedBeforeHtml = function (ins) {
    var L = ins && ins.signedBefore || []; if (!L.length) return '';
    return '<div class="flagbox" id="sSignedBefore" style="margin-bottom:14px"><b>Changed after it was signed.</b>' + L.map(function (s) {
      var g = s.sign || {}, ii = g.inspector || {}, dd = g.declare || {};
      return '<div style="margin-top:6px">Signed ' + esc(WS.whenUK(s.lockedAt)) + ': inspected by ' + esc(ii.name || '') + (dd.name ? ', declared by ' + esc(dd.name) : '') +
        (s.control && s.control.name ? ', control room ' + esc(s.control.name) : '') + '. Opened again by ' + esc(s.openedBy) + ' ' + esc(WS.whenUK(s.openedAt)) +
        (s.why ? ': ' + esc(s.why) : '') + '. Every change after is in the job history with who and when.</div>';
    }).join('') + '</div>';
  };
  function sendBack(j) {
    var O = WS.O, lead = WS.fitter(j.fitterId), ins = j.inspection, signed = !!(ins && ins.lockedAt);
    var me0 = WS.me && WS.me(), by = me0 ? ((me0.first || '') + ' ' + (me0.last || '')).trim() || me0.username : 'Office';
    O.closeModal();
    O.modal('Send ' + j.no + ' back to the workshop',
      '<div class="hint" style="font-size:17px;font-weight:800;color:var(--ink);margin-bottom:12px">It goes back to ' + esc(lead ? lead.name : 'the workshop') +
        ', marked sent back, with your note big on his iPad. He adds what is missing and presses Job done: it comes back to QC.</div>' +
      '<label class="f"><span class="lb" style="font-size:16px;font-weight:800">What is missing?</span><textarea class="in" id="sbNote" rows="4" maxlength="4000" style="font-size:17px" placeholder="Like: no write up on the air dryer valve, and the brake test printout is not on"></textarea></label>' +
      (signed ? '<label class="inline" style="gap:10px;margin-top:8px;font-size:16px"><input type="checkbox" id="sbSheet" style="width:22px;height:22px"> He needs to change the signed inspection sheet' +
        ' <span class="muted sm">(the signatures stay on record with who and when; he signs it again)</span></label>' : ''),
      'Send it back', function () {
        var note = ($('sbNote').value || '').trim();
        if (!note) { WS.toast('Say what is missing first: he sees it on his iPad.', 'bad'); $('sbNote').focus(); return; }
        if (j.status !== 'qc') { WS.toast(j.no + ' is not at QC any more.', 'bad'); O.closeModal(); return; }
        var at = WS.nowStamp(), sb = { by: by, at: at, note: note.slice(0, 4000), fid: j.fitterId || '' };
        j.sendBacks = (j.sendBacks || []).concat([sb]); j.sentBack = Object.assign({}, sb);
        j.status = 'in_progress';
        WS.audit(j, by, 'Sent back to the workshop' + (lead ? ' (' + lead.name + ')' : '') + ': ' + sb.note);
        if (signed && $('sbSheet') && $('sbSheet').checked) {
          var keep = { sign: JSON.parse(JSON.stringify(ins.sign || {})), lockedAt: ins.lockedAt, openedBy: by, openedAt: at, why: sb.note };
          if (ins.control) keep.control = JSON.parse(JSON.stringify(ins.control));
          if (ins.notRoadworthy) keep.notRoadworthy = ins.notRoadworthy;
          ins.signedBefore = (ins.signedBefore || []).concat([keep]);
          ins.lockedAt = ''; delete ins.control;
          ins.sign = { inspector: { name: '', at: '', sig: '' }, declare: { name: '', at: '', sig: '' } };
          WS.audit(j, by, 'Signed inspection sheet opened again for changes. Signed ' + WS.whenUK(keep.lockedAt) + ' by ' + ((keep.sign.inspector || {}).name || '') + ', kept on record');
        }
        WS.save(); O.closeModal(); if (O.render) O.render();
        WS.toast(j.no + ' sent back to ' + (lead ? lead.name.split(' ')[0] : 'the workshop') + '. It is on his iPad.', 'ok');
      }, 'wide');
    setTimeout(function () { var t = $('sbNote'); if (t) t.focus(); }, 50);
  }
  function install() {
    var O = WS.O;
    var jc0 = O.jobCard;
    O.jobCard = function (id) {
      var r = jc0.apply(this, arguments), j = WS.job(id);
      var mb = document.querySelector('.mask .modal .mb'), mf = document.querySelector('.mask .modal .mf');
      if (!j || !mb) return r;
      if (!$('jSentBack')) mb.insertAdjacentHTML('afterbegin', WS.sentBackHtml(j));
      if (j.status === 'qc' && mf && !$('jSendBack2')) {
        var b = '<button class="btn danger" id="jSendBack2">Send back to workshop</button>', q = $('jQc');
        if (q) q.insertAdjacentHTML('beforebegin', b); else mf.insertAdjacentHTML('afterbegin', b);
        $('jSendBack2').onclick = function () { sendBack(j); };
      }
      return r;
    };
    var sv0 = O.sheetView;
    if (sv0) O.sheetView = function (jobId, step) {
      var r = sv0.apply(this, arguments), j = WS.job(jobId), mb = document.querySelector('.mask .modal .mb');
      if (!j || !mb || $('sSignedBefore')) return r;
      var on = document.querySelector('.mot-tabs .on'), n = on ? +on.dataset.motstep : +step || 0, ins = j.inspection;
      if (n && (j.motSteps || []).length) { var hit = j.motSteps.filter(function (x) { return x.step === n; })[0]; ins = hit ? hit.inspection : WS.motStepOf && WS.motStepOf(j) === n ? j.inspection : null; }
      var h = WS.signedBeforeHtml(ins); if (!h) return r;
      var first = mb.querySelector(':scope > .note, :scope > .flagbox');
      if (first) first.insertAdjacentHTML('afterend', h); else mb.insertAdjacentHTML('afterbegin', h);
      return r;
    };
  }
  if (WS.O && WS.O.jobCard) install();
})();
