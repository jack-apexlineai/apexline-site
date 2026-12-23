/* Send to customer, straight from the system (22 Dec, George with Lily at the office: "when we hit the send button, it would
   send straight away from the system to the email address that's currently saved in the system").
   On a report signed off twice, Send to customer makes the report a real PDF here (WS.pdfFromEl: the sheet as it shows
   and prints), then a box: To (the customer's saved email, can be changed), Copy to, the PDF and the job's own
   documents (brake test, MOT certificate...) ticked, subject and message. Send now sends it from the workshop's server
   (the "send-docs" function: the workshop's name, replies go to the workshop's email). No email saved: it says so and
   asks for one. Sent: kept on the job (who, when, to, what went), in its history, and shown on the report and the
   vehicle file. Send from my own email instead is the old way (print to PDF, then your own email). */
(function () {
  if (!window.WS || !WS.O) return;
  var $ = WS.$, esc = WS.esc, O = WS.O;
  var EMAIL = /^[^\s@,;<>]+@[^\s@,;<>]+\.[^\s@,;<>]{2,}$/;
  function who() { var u = WS.me && WS.me(); return (u && ((u.first || '') + ' ' + (u.last || '')).trim()) || (u && (u.name || u.username)) || 'Office'; }
  function addrs(s) { return String(s || '').split(/[\s,;]+/).map(function (x) { return x.trim(); }).filter(Boolean); }
  function kb(n) { return n >= 1048576 ? (Math.round(n / 104857.6) / 10) + 'MB' : Math.max(1, Math.round(n / 1024)) + 'KB'; }
  function dmy(d) { var p = String(d || '').slice(0, 10).split('-'); return p.length === 3 ? p[2] + '-' + p[1] + '-' + p[0] : ''; }
  function shop() { return (WS.state.settings && WS.state.settings.name) || 'The workshop'; }
  function short() { return WS.shortName ? WS.shortName(shop()) : shop(); }
  function sheetOf(j, step) {
    if (step && j.motSteps) { var s = j.motSteps.filter(function (x, i) { return x && (x.step === step || i + 1 === step); })[0]; if (s && s.inspection) return s.inspection; }
    return j.inspection;
  }
  function docsOf(j) { return (j.docs || []).filter(function (d) { return d && d.path && !d.removed; }); }
  WS.reportMailOf = function (j, step) {   // what went for this sheet, newest last
    return (j.mailLog || []).filter(function (m) { return m && m.what === 'inspection' && (m.step || null) === (step || null); });
  };
  O.reportSentNote = function (j, step) {
    var l = WS.reportMailOf(j, step), m = l[l.length - 1];
    return m ? 'Emailed to ' + m.to.join(', ') + (m.cc && m.cc.length ? ' (copy ' + m.cc.join(', ') + ')' : '') + ' by ' + m.by + ', ' + (WS.whenUK ? WS.whenUK(m.at) : m.at) + (l.length > 1 ? ' (' + l.length + ' times)' : '') : '';
  };

  /* step 1: the report on screen as a PDF (photos from the file store first, as for printing) */
  O.sendReport = function (j, ins, step) {
    var m = document.querySelector('.mask .modal'), mb = m && m.querySelector('.mb'), b = $('rsSend');
    if (!mb) return;
    ins = ins || sheetOf(j, step);
    var v = WS.vehicle(j.vehicleId) || {}, reg = String(v.reg || '').replace(/\s+/g, '');
    var name = (ins.formName || 'Safety inspection'), date = (ins.header && ins.header.date) || j.date || WS.day(0);
    var title = ((m.querySelector('.mh h2') || {}).textContent || name).trim();
    var fileName = [reg, name, dmy(date)].filter(Boolean).join(' ').replace(/[\\/:*?"<>|]+/g, ' ').replace(/\s+/g, ' ').trim() + '.pdf';
    if (b) { b.disabled = true; b.textContent = 'Making the PDF...'; }
    if (WS.fillStorePhotos) try { WS.fillStorePhotos(m); } catch (e) { }
    var t0 = Date.now();
    (function wait() {
      var pending = [].slice.call(m.querySelectorAll('img[data-dpx],img[data-dpq]')).filter(function (im) { return !im.complete || !im.getAttribute('src'); });
      if (pending.length && Date.now() - t0 < 6000) { setTimeout(wait, 150); return; }
      WS.pdfFromEl(mb, { title: title, name: fileName, foot: shop() + (reg ? '  ' + reg : '') }).then(function (pdf) {
        box(j, ins, step, pdf, v);
      }, function () {
        if (b) { b.disabled = false; b.textContent = 'Send to customer'; }
        WS.toast('The PDF could not be made on this computer. Use Send from my own email.', 'bad');
        if (O.sendReportOwn) O.sendReportOwn(j, ins);
      });
    })();
  };

  /* step 2: who it goes to and what goes with it */
  function box(j, ins, step, pdf, v) {
    var o = WS.operator(j.operatorId) || {}, em = EMAIL.test(String(o.email || '').trim()) ? String(o.email).trim() : '';
    var name = ins.formName || 'Safety inspection', reg = v.reg || '', docs = docsOf(j), first = String(o.contact || '').split(' ')[0] || 'there';
    var url = URL.createObjectURL(new Blob([pdf.bytes], { type: 'application/pdf' }));
    var subject = name + ' report: ' + reg + (j.no ? ' (job ' + j.no + ')' : '');
    var body = 'Hi ' + first + ',\n\nPlease find attached the ' + name.toLowerCase() + ' report for ' + reg + ', carried out on ' + WS.dateUK((ins.header && ins.header.date) || j.date) +
      ' and signed off by our technician and control room.' + (docs.length ? ' The other documents for the job are attached too.' : '') + '\n\nThanks,\n' + short();
    var last = O.reportSentNote(j, step), mine = EMAIL.test(String((WS.state.settings || {}).email || '').trim()) ? String(WS.state.settings.email).trim() : '';
    O.modal('Send to customer',
      (last ? '<div class="note" id="scLast" style="margin-bottom:12px">Already sent: ' + esc(last) + '</div>' : '') +
      '<div class="muted" style="margin-bottom:10px;font-size:15px">' + esc(o.name || 'Customer') + (o.contact ? ' · ' + esc(o.contact) : '') + '</div>' +
      (em ? '' : '<div class="flagbox" id="scNoMail" style="margin-bottom:12px;font-size:16px"><b>No email saved for ' + esc(o.name || 'this customer') + '.</b> Type it below to send now. To keep it for next time, add it on the customer: Customers, ' + esc(o.name || 'the customer') + ', Edit details.</div>') +
      '<label class="f"><span class="lb" style="font-size:15px;font-weight:700">To</span><input class="in" id="scTo" type="email" inputmode="email" autocomplete="off" style="font-size:18px;font-weight:700" value="' + esc(em) + '" placeholder="their email address"></label>' +
      '<label class="f"><span class="lb">Copy to (optional, more than one: put a comma between)</span><input class="in" id="scCc" inputmode="email" autocomplete="off" placeholder="like accounts@theirfirm.co.uk"></label>' +
      '<div class="lb" style="margin:6px 0 4px;font-weight:700">Attached</div>' +
      '<div class="tablewrap"><table class="tbl"><tbody>' +
      '<tr><td style="width:34px"><input type="checkbox" id="scPdf" checked disabled></td><td><b>' + esc(pdf.name) + '</b><div class="muted sm">The report as it prints, ' + pdf.pages + ' page' + (pdf.pages > 1 ? 's' : '') + ', ' + kb(pdf.bytes.length) + '</div></td>' +
        '<td class="num"><a class="btn alt sm" id="scView" href="' + url + '" target="_blank" rel="noopener">Open the PDF</a></td></tr>' +
      docs.map(function (d) {
        var nm = WS.docFileName ? WS.docFileName(d, reg) : d.name;
        return '<tr><td><input type="checkbox" data-scdoc="' + esc(d.path) + '" checked></td><td><b>' + esc(nm) + '</b><div class="muted sm">' + esc(d.kind || 'Document') + (d.size ? ', ' + kb(d.size) : '') + '</div></td><td></td></tr>';
      }).join('') + '</tbody></table></div>' +
      '<label class="f" style="margin-top:10px"><span class="lb">Subject</span><input class="in" id="scSub" value="' + esc(subject) + '"></label>' +
      '<label class="f"><span class="lb">Message</span><textarea class="in" id="scMsg" rows="7">' + esc(body) + '</textarea></label>' +
      '<div class="flagbox" id="scErr" hidden style="margin-bottom:10px;font-size:15px"></div>' +
      '<div class="inline" style="gap:10px;flex-wrap:wrap;align-items:center"><button class="btn" id="scSend" style="font-size:18px;padding:12px 22px">Send now</button>' +
      '<button class="btn alt" id="scOwn">Send from my own email instead</button></div>' +
      '<div class="muted sm" style="margin-top:8px">It goes from ' + esc(short()) + '\'s system; when they reply, it comes to your email' + (mine ? ' (' + esc(mine) + '), which gets a copy too' : '') + '.</div>',
      null, null, 'scModal');
    // what was typed here stays: a click on the grey around this box does nothing; Close or the cross shuts it (23 Dec)
    var mk = document.querySelector('.scModal'); if (mk && mk.parentNode) mk.parentNode.onclick = function () { };
    var shut0 = O.closeModal;
    function err(t) { var e = $('scErr'); e.hidden = !t; e.textContent = t || ''; }
    $('scTo').oninput = $('scCc').oninput = function () { err(''); };
    $('scOwn').onclick = function () { URL.revokeObjectURL(url); O.closeModal(); O.sheetView(j.id, step || undefined); setTimeout(function () { if (O.sendReportOwn) O.sendReportOwn(j, ins); }, 200); };
    $('scSend').onclick = function () {
      var to = addrs($('scTo').value), cc = addrs($('scCc').value), bad = to.concat(cc).filter(function (a) { return !EMAIL.test(a); });
      if (!to.length) { err('Put their email address in To.'); $('scTo').focus(); return; }
      if (bad.length) { err('This does not look like an email address: ' + bad.join(', ') + '. Check it and try again.'); return; }
      if (to.length > 3 || cc.length > 5) { err('Up to 3 in To and 5 in Copy to.'); return; }
      var paths = [].slice.call(document.querySelectorAll('[data-scdoc]')).filter(function (c) { return c.checked; }).map(function (c) { return c.dataset.scdoc; });
      var dsend = docs.filter(function (d) { return paths.indexOf(d.path) >= 0; }).map(function (d) { return { path: d.path, name: WS.docFileName ? WS.docFileName(d, reg) : d.name }; });
      var files = [pdf.name].concat(dsend.map(function (d) { return d.name; }));
      var b = this; b.disabled = true; b.textContent = 'Sending...'; err('');
      var req = { jobId: j.id, step: step || null, to: to, cc: cc, subject: $('scSub').value.trim() || subject, text: $('scMsg').value, pdf: { name: pdf.name, b64: pdf.b64 }, docs: dsend };
      send(req).then(function (r) {
        if (!r || !r.ok) {
          b.disabled = false; b.textContent = 'Send now';
          // the email service itself said no (23 Dec: its key): no service words on screen, just what to do now
          var svc = r && (r.code === 'send' || r.code === 'error' || r.code === 'setup');
          if (svc && window.console) console.warn('send-docs', r.reason);
          err(svc ? 'It did not send: the system\'s email is not working right now. Nothing went to the customer. Use Send from my own email instead for now.'
            : (r && r.reason) || 'It did not send. Nothing went to the customer. Try again, or use Send from my own email instead.');
          if (svc) { var ow = $('scOwn'); if (ow) ow.classList.remove('alt'); }
          return;
        }
        var rec = { at: WS.nowStamp(), by: who(), what: 'inspection', step: step || null, to: to, cc: cc, subject: req.subject, files: files, id: r.id || '', demo: !!r.demo };
        j.mailLog = (j.mailLog || []).concat([rec]).slice(-30);
        WS.audit(j, who(), (step ? 'MOT step ' + step + ' report' : 'Inspection report') + ' emailed to ' + to.join(', ') + (cc.length ? ' (copy ' + cc.join(', ') + ')' : '') + ' from the system: ' + files.join(', '));
        WS.save();
        URL.revokeObjectURL(url);
        O.closeModal();
        O.sheetView(j.id, step || undefined);
        WS.toast((r.demo ? 'Demo: in the real system this goes now to ' : 'Sent to ') + to.join(', ') + '.', 'ok');
      });
    };
    O.closeModal = function () { O.closeModal = shut0; try { URL.revokeObjectURL(url); } catch (e) { } return shut0.apply(this, arguments); };
  }

  /* step 3: the workshop's server sends it (send-docs); the demo has no server and says what would happen */
  function send(req) {
    if (!window.NB || !NB.sb || !NB.sb.functions) return new Promise(function (ok) { setTimeout(function () { ok({ ok: true, demo: true }); }, 500); });
    return NB.sb.functions.invoke('send-docs', { body: req }).then(function (r) {
      if (r && r.data && typeof r.data === 'object') return r.data;
      var ctx = r && r.error && r.error.context;
      var st = ctx && ctx.status;
      if (st === 404) return { ok: false, reason: 'Sending from the system is not switched on yet. Nothing went. Use Send from my own email for now.' };
      if (ctx && ctx.json) return ctx.json().then(function (d) { return d && d.reason ? d : { ok: false }; }, function () { return { ok: false }; });
      return { ok: false };
    }, function () { return { ok: false, reason: 'No signal. Nothing went to the customer. Try again in a minute.' }; });
  }
})();
