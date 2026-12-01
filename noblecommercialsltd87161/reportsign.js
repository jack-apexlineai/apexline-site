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
  WS.reportControl = function (j) {
    var ins = j && j.inspection; if (!ins) return null;
    if (ins.control && ins.control.name) return ins.control;
    return j.qc && j.qc.by ? { name: j.qc.by, at: j.qc.at, fromQc: true } : null;
  };
  function sigBox(title, s, extra) {
    return '<div class="rs-box"><div class="muted sm">' + esc(title) + '</div>' +
      (s && s.name ? (s.sig ? '<img class="rs-sig" src="' + esc(s.sig) + '" alt="Signature of ' + esc(s.name) + '">' : '<div class="rs-sig rs-typed">' + esc(s.name) + '</div>') +
        '<div class="b">' + esc(s.name) + '</div><div class="muted sm">' + esc(WS.whenUK(s.at)) + (extra || '') + '</div>'
        : '<div class="rs-sig rs-none">Not signed yet</div>') + '</div>';
  }
  function sendIt(j) {
    var v = WS.vehicle(j.vehicleId), o = WS.operator(j.operatorId) || {}, ins = j.inspection;
    var first = String(o.contact || '').split(' ')[0] || 'there', name = (ins.formName || 'Safety inspection'), reg = v ? v.reg : '';
    var body = 'Hi ' + first + ',\n\nPlease find attached the ' + name.toLowerCase() + ' report for ' + reg + ', carried out on ' + WS.dateUK(ins.header.date || j.date) +
      ' and signed off by our technician and control room.\n\nThanks,\n' + (WS.shortName ? WS.shortName(WS.state.settings.name) : WS.state.settings.name);
    WS.toast('Save the report as a PDF in the print box, then attach it to the email.', 'ok');
    setTimeout(function () {
      window.print();
      var subject = name + ' report: ' + reg;
      if (O.sendYourself) O.sendYourself(o, subject, body, null, 'Send the report to ' + (o.contact || o.name || 'the customer'));
      else location.href = 'mailto:' + encodeURIComponent(o.email || '') + '?subject=' + encodeURIComponent(subject) + '&body=' + encodeURIComponent(body);
      WS.audit(j, me(), 'Inspection report sent to the customer (by own email)');
      WS.save();
    }, 300);
  }
  function controlSign(j) {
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
      j.inspection.control = { name: n, at: WS.nowStamp(), by: WS.me && WS.me() ? WS.me().username : '' };
      WS.audit(j, n, 'Inspection report signed off by the control room');
      WS.save(); box.remove();
      WS.toast('Signed off. You can send it to the customer now.', 'ok');
      O.sheetView(j.id);
    };
  }

  function install() {
    var sv0 = O.sheetView;
    O.sheetView = function (jobId) {
      var r = sv0.apply(this, arguments), j = WS.job(jobId), ins = j && j.inspection;
      var mb = document.querySelector('.modal .mb'), mf = document.querySelector('.modal .mf');
      if (!ins || !mb || !mf || !ins.sign) return r;
      var c = WS.reportControl(j), signed = ins.sign.inspector && ins.sign.inspector.name;
      mb.insertAdjacentHTML('beforeend', '<div class="rs-sigs"><h3 style="margin:16px 0 8px">Signed off</h3><div class="rs-row">' +
        sigBox('1. Technician', ins.sign.inspector) + sigBox('2. Control room', c, c && c.fromQc ? ' (QC sign-off)' : '') + '</div></div>');
      if (!signed) return r;
      if (!c) mf.insertAdjacentHTML('afterbegin', '<button class="btn" id="rsSign">Control room sign-off</button>');
      else mf.insertAdjacentHTML('afterbegin', '<button class="btn" id="rsSend">Send to customer</button>');
      if ($('rsSign')) $('rsSign').onclick = function () { controlSign(j); };
      if ($('rsSend')) $('rsSend').onclick = function () { sendIt(j); };
      return r;
    };
    var vf0 = O.vehicleFile;
    O.vehicleFile = function (id) {
      var r = vf0.apply(this, arguments), mb = document.querySelector('.modal .mb');
      if (!mb) return r;
      var list = WS.state.jobs.filter(function (j) { return j.vehicleId === id && j.inspection && j.inspection.lockedAt; })
        .sort(function (a, b) { return String(b.inspection.header.date || b.date).localeCompare(String(a.inspection.header.date || a.date)); });
      mb.insertAdjacentHTML('beforeend', '<h3 style="margin:16px 0 8px">Inspection reports</h3>' + (list.length ? '<div class="tablewrap"><table class="tbl"><tbody>' + list.map(function (j) {
        var c = WS.reportControl(j);
        return '<tr><td class="b">' + esc(j.inspection.formName || 'Safety inspection') + '<div class="muted sm">' + esc(WS.dateUK(j.inspection.header.date || j.date)) + ' · ' + esc(j.no) + '</div></td>' +
          '<td>' + O.pill(c ? 'signed off twice' : 'waiting for the control room', c ? 'ok' : 'warn') + '</td>' +
          '<td class="num"><button class="btn alt sm" data-rsopen="' + j.id + '">Open</button></td></tr>';
      }).join('') + '</tbody></table></div>' : '<div class="hint">No signed inspection reports for this vehicle yet.</div>'));
      mb.querySelectorAll('[data-rsopen]').forEach(function (b) { b.onclick = function () { O.closeModal(); O.sheetView(b.dataset.rsopen); }; });
      return r;
    };
  }
  var boot0 = O.boot;
  O.boot = function () { install(); return boot0.apply(this, arguments); };
})();
