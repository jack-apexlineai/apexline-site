/* The quote as a real PDF file, sent with the email (Lily, 3 Dec 13:49: "the customer's asking me for that quote. So how do I
   get that attached... Hi, please see attached quote, and there's like a PDF attached to it").
   - Send quote on an authorisation: the PDF is made here in the browser (a small PDF writer below, no outside code), kept
     against the job in Documents, then shared (the share sheet with the PDF on, where the browser can) or downloaded with
     the email opened ready: "please see the attached quote". The system sends nothing itself.
   - A part with no price never goes out at £0: Send is stopped until it has a price or is ticked No charge.
   - Edit on a waiting authorisation: the wording, hours and parts with their prices; marked changed since it was sent.
   - The figures sent are kept on the authorisation (a.frozen), so a later rate change does not move them. */
(function () {
  var $ = WS.$, esc = WS.esc, O = WS.O;
  function who() { var u = WS.me && WS.me(); return (u && (u.first ? u.first + (u.last ? ' ' + u.last : '') : u.name)) || 'Office'; }

  /* ---------------- a small PDF writer: A4, Helvetica, text and lines ---------------- */
  var W_HELV = [278,278,355,556,556,889,667,191,333,333,389,584,278,333,278,278,556,556,556,556,556,556,556,556,556,556,278,278,584,584,584,556,1015,667,667,722,722,667,611,778,722,278,500,667,556,833,722,778,667,778,722,667,611,722,667,944,667,667,611,278,278,278,469,556,333,556,556,500,556,556,278,556,556,222,222,500,222,833,556,556,556,556,333,500,278,556,500,722,500,500,500,334,260,334,584];
  function ansi(s) {   // the text as WinAnsi bytes: £ and accents kept, anything else a plain stand in
    return String(s == null ? '' : s).replace(/[\u2018\u2019]/g, "'").replace(/[\u201c\u201d]/g, '"').replace(/[\u2013\u2014]/g, '-').replace(/[^\x20-\x7e\xa0-\xff]/g, '?');
  }
  function textW(s, size, bold) { var w = 0; s = ansi(s); for (var i = 0; i < s.length; i++) { var c = s.charCodeAt(i); w += c >= 32 && c <= 126 ? W_HELV[c - 32] : 556; } return w * size / 1000 * (bold ? 1.06 : 1); }
  function pdfStr(s) { return '(' + ansi(s).replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)') + ')'; }
  function Doc() { this.pages = []; this.newPage(); }
  Doc.prototype.newPage = function () { this.cur = []; this.pages.push(this.cur); this.y = 800; };
  Doc.prototype.text = function (x, y, s, size, bold, align) {
    if (align === 'right') x -= textW(s, size, bold);
    this.cur.push('BT /' + (bold ? 'F2' : 'F1') + ' ' + size + ' Tf ' + x.toFixed(1) + ' ' + y.toFixed(1) + ' Td ' + pdfStr(s) + ' Tj ET');
  };
  Doc.prototype.line = function (x1, y1, x2, y2, w, grey) { this.cur.push((grey ? '0.75 G ' : '0 G ') + (w || 0.6) + ' w ' + x1 + ' ' + y1.toFixed(1) + ' m ' + x2 + ' ' + y2.toFixed(1) + ' l S 0 G'); };
  Doc.prototype.wrap = function (s, size, max, bold) {
    var out = [];
    String(s || '').split('\n').forEach(function (para) {
      var words = para.split(/\s+/), cur = '';
      words.forEach(function (w) { var t = cur ? cur + ' ' + w : w; if (textW(t, size, bold) > max && cur) { out.push(cur); cur = w; } else cur = t; });
      out.push(cur);
    });
    return out;
  };
  Doc.prototype.bytes = function () {
    var objs = [], pageIds = [], n = this.pages.length;
    // 1 catalog, 2 pages, 3 font, 4 bold font, then each page and its content
    objs[1] = '<< /Type /Catalog /Pages 2 0 R >>';
    objs[3] = '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>';
    objs[4] = '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>';
    for (var i = 0; i < n; i++) {
      var pid = 5 + i * 2, cid = pid + 1, body = this.pages[i].join('\n');
      pageIds.push(pid + ' 0 R');
      objs[pid] = '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ' + cid + ' 0 R >>';
      objs[cid] = '<< /Length ' + body.length + ' >>\nstream\n' + body + '\nendstream';
    }
    objs[2] = '<< /Type /Pages /Kids [' + pageIds.join(' ') + '] /Count ' + n + ' >>';
    var out = '%PDF-1.4\n%\xe2\xe3\xcf\xd3\n', offs = [];
    for (var k = 1; k < objs.length; k++) { offs[k] = out.length; out += k + ' 0 obj\n' + objs[k] + '\nendobj\n'; }
    var xref = out.length;
    out += 'xref\n0 ' + objs.length + '\n0000000000 65535 f \n';
    for (k = 1; k < objs.length; k++) out += String(offs[k]).padStart(10, '0') + ' 00000 n \n';
    out += 'trailer\n<< /Size ' + objs.length + ' /Root 1 0 R >>\nstartxref\n' + xref + '\n%%EOF\n';
    var b = new Uint8Array(out.length); for (k = 0; k < out.length; k++) b[k] = out.charCodeAt(k) & 255;
    return b;
  };

  /* ---------------- the quote ---------------- */
  function rc(a) { return WS.rateFor(a.operatorId); }
  function each(p, a) { return WS.approvalPartEach ? WS.approvalPartEach(p, rc(a)) : Math.round((+p.cost || 0) * (1 + rc(a).markup / 100) * 100) / 100; }
  WS.unpricedParts = function (a) { return (a.parts || []).filter(function (p) { return !p.noCharge && !(each(p, a) > 0); }); };
  function quoteNo(a) { return a.quoteNo || ('Q' + String(a.id).replace(/[^A-Za-z0-9]/g, '').slice(-6).toUpperCase()); }
  WS.quoteFileName = function (a) {
    var v = WS.vehicle(a.vehicleId), j = a.jobId ? WS.job(a.jobId) : null, st = WS.state.settings;
    var short = String((WS.shortName ? WS.shortName(st.name || '') : st.name || '') || 'Workshop').split(' ')[0];
    return (short + ' quote ' + (v ? (WS.fleetFirst && WS.fleetFirst(v) ? WS.fleetNo(v) : v.reg) : '') + (j ? ' ' + j.no : '')).replace(/[\/\\:*?"<>|]+/g, '-').replace(/\s+/g, ' ').trim() + '.pdf';
  };
  WS.quotePdf = function (a) {
    var st = WS.state.settings, o = WS.operator(a.operatorId) || {}, v = WS.vehicle(a.vehicleId), j = a.jobId ? WS.job(a.jobId) : null, t = WS.approvalTotals(a);
    var d = new Doc(), L = 42, R = 553, y = 800, money = function (n) { return WS.money(n); };
    function need(h) { if (d.y - h < 60) { d.newPage(); } }
    // the workshop
    d.text(L, d.y, st.name || 'Workshop', 15, true); d.y -= 16;
    d.text(L, d.y, st.address || '', 9); d.y -= 12;
    var contact = [st.phone ? 'Tel ' + st.phone : '', st.email || '', st.web || ''].filter(Boolean).join('   ');
    if (contact) { d.text(L, d.y, contact, 9); d.y -= 12; }
    var reg = [st.vatNo ? 'VAT ' + st.vatNo : '', st.companyNo ? 'Company ' + st.companyNo : ''].filter(Boolean).join('   ');
    if (reg) { d.text(L, d.y, reg, 9); d.y -= 12; }
    d.text(R, 800, 'QUOTE', 18, true, 'right');
    d.text(R, 783, quoteNo(a), 10, false, 'right');
    d.text(R, 770, WS.dateUK(WS.day(0)), 10, false, 'right');
    if (j) d.text(R, 757, 'Job ' + j.no, 10, false, 'right');
    d.y = Math.min(d.y, 750) - 10; d.line(L, d.y, R, d.y, 0.8); d.y -= 22;
    // who and what
    d.text(L, d.y, 'For', 8, true); d.text(300, d.y, 'Vehicle', 8, true); d.y -= 13;
    d.text(L, d.y, o.name || '', 11, true);
    var vtxt = v ? (WS.fleetFirst && WS.fleetFirst(v) ? WS.fleetNo(v) + ' (' + v.reg + ')' : v.reg + (WS.fleetNo && WS.fleetNo(v) ? ' (' + WS.fleetNo(v) + ')' : '')) : '';
    d.text(300, d.y, vtxt, 11, true); d.y -= 13;
    if (o.contact) d.text(L, d.y, o.contact, 9);
    if (v) d.text(300, d.y, ((v.make || '') + ' ' + (v.model || '')).trim(), 9);
    d.y -= 24;
    d.text(L, d.y, 'Work found', 8, true); d.y -= 14;
    d.wrap(a.title, 11, R - L, true).forEach(function (ln) { need(14); d.text(L, d.y, ln, 11, true); d.y -= 14; });
    if (a.detail) d.wrap(a.detail, 10, R - L).forEach(function (ln) { need(13); d.text(L, d.y, ln, 10); d.y -= 13; });
    d.y -= 12;
    // the lines, like an invoice
    var cQ = 360, cE = 450, cA = R;
    function head() { d.text(L, d.y, 'Item', 8, true); d.text(cQ, d.y, 'Qty', 8, true, 'right'); d.text(cE, d.y, 'Each', 8, true, 'right'); d.text(cA, d.y, 'Amount', 8, true, 'right'); d.y -= 6; d.line(L, d.y, R, d.y, 0.5, true); d.y -= 14; }
    head();
    function row(desc, sub, q, e, amt) {
      var lines = d.wrap(desc, 10, cQ - L - 40);
      need(14 * lines.length + (sub ? 12 : 0) + 6);
      lines.forEach(function (ln, i) { d.text(L, d.y, ln, 10); if (!i) { d.text(cQ, d.y, String(q), 10, false, 'right'); d.text(cE, d.y, e, 10, false, 'right'); d.text(cA, d.y, amt, 10, false, 'right'); } d.y -= 13; });
      if (sub) { d.text(L, d.y, sub, 8); d.y -= 11; }
      d.y -= 3;
    }
    row('Labour', WS.hrs(a.estHours) + ' at ' + money(t.rate) + ' an hour', WS.hrs(a.estHours), money(t.rate), money(t.labour));
    (t.lines || []).forEach(function (p) { row(p.name, p.partNo ? 'Part number ' + p.partNo : (p.noCharge ? 'No charge' : ''), p.qty, money(p.each), money(p.total)); });
    need(80);
    d.line(L, d.y + 4, R, d.y + 4, 0.5, true); d.y -= 10;
    [['Parts', money(t.parts)], ['Subtotal', money(t.net)], ['VAT ' + (st.vat || 20) + '%', money(t.vat)]].forEach(function (x) { d.text(cE, d.y, x[0], 10, false, 'right'); d.text(cA, d.y, x[1], 10, false, 'right'); d.y -= 14; });
    d.line(380, d.y + 6, R, d.y + 6, 0.8); d.y -= 6;
    d.text(cE, d.y, 'Total', 12, true, 'right'); d.text(cA, d.y, money(t.total), 12, true, 'right'); d.y -= 30;
    // how to say yes
    need(60);
    d.text(L, d.y, 'To go ahead: reply to this email' + (st.phone ? ' or call ' + st.phone : '') + '.', 10, true); d.y -= 14;
    d.text(L, d.y, 'Nothing extra is done until you say yes.', 9); d.y -= 13;
    if (+st.quoteValidDays > 0) { d.text(L, d.y, 'Prices held for ' + st.quoteValidDays + ' days from the date above.', 9); d.y -= 13; }
    return { bytes: d.bytes(), name: WS.quoteFileName(a), no: quoteNo(a), totals: t };
  };

  /* ---------------- send it ---------------- */
  function mail(url) { (WS._mailto || function (u) { location.href = u; })(url); }
  function body(a, t) {
    var o = WS.operator(a.operatorId) || {}, v = WS.vehicle(a.vehicleId), st = WS.state.settings;
    return 'Hi ' + (String(o.contact || '').split(' ')[0] || 'there') + ',\n\nPlease see the attached quote for ' + (v ? v.reg : 'your vehicle') + ': ' + a.title + '.\n' +
      'Total ' + WS.money(t.total) + ' including VAT.\n\nTo go ahead, just reply to this email' + (st.phone ? ' or call ' + st.phone : '') + '.\n\nThanks,\n' + (WS.shortName ? WS.shortName(st.name || '') : st.name || '');
  }
  O.approvalSend = function (id) {
    var a = WS.approval(id); if (!a) return;
    var bad = WS.unpricedParts(a);
    if (bad.length) { WS.toast('Put a price on ' + bad.map(function (p) { return p.name; }).join(', ') + ' (or tick No charge) before the quote goes.', 'bad'); O.approvalEdit(id); return; }
    var q = WS.quotePdf(a), file;
    try { file = new File([q.bytes], q.name, { type: 'application/pdf' }); } catch (e) { file = new Blob([q.bytes], { type: 'application/pdf' }); file.name = q.name; }
    // the figures as sent, kept: a rate change later does not move them
    a.quoteNo = q.no; a.frozen = q.totals; a.changedSinceSent = false;
    a.sentQuote = { no: q.no, at: WS.nowStamp(), by: who(), total: q.totals.total, file: q.name };
    if (a.status === 'Draft') { a.status = 'Sent'; a.sentAt = WS.nowStamp(); a.channel = 'email'; }
    var j = a.jobId ? WS.job(a.jobId) : null, o = WS.operator(a.operatorId) || {}, v = WS.vehicle(a.vehicleId);
    if (j) WS.audit(j, who(), 'Quote ' + q.no + ' sent as a PDF: ' + a.title + ', ' + WS.money(q.totals.total) + ' inc VAT');
    WS.save();
    // kept with the job, so the office can always open exactly what the customer got
    if (j && WS.addJobDoc) WS.addJobDoc(j, file, 'Quote').then(function (d) { a.sentQuote.docId = d.id; WS.save(); }, function () { });
    var subject = 'Quote ' + q.no + ' for ' + (v ? v.reg : 'your vehicle'), text = body(a, q.totals);
    var canShare = false; try { canShare = !!(navigator.canShare && navigator.canShare({ files: [file] })); } catch (e) { }
    if (canShare) {
      navigator.share({ files: [file], title: subject, text: text }).then(function () { WS.toast('Quote ' + q.no + ' shared.', 'ok'); }, function () { WS.toast('Not sent. Tap Send quote again when ready.', ''); });
    } else {
      var url = URL.createObjectURL(file), link = document.createElement('a');
      link.href = url; link.download = q.name; document.body.appendChild(link); link.click(); link.remove();
      setTimeout(function () { URL.revokeObjectURL(url); }, 60000);
      mail('mailto:' + encodeURIComponent(o.email || '') + '?subject=' + encodeURIComponent(subject) + '&body=' + encodeURIComponent(text));
      WS.toast('The quote is in your Downloads (' + q.name + '): drag it into the email that has opened.', 'ok');
    }
    if (O.render) O.render();
  };

  /* ---------------- edit a waiting authorisation ---------------- */
  O.approvalEdit = function (id) {
    var a = WS.approval(id); if (!a) return;
    if (a.status !== 'Sent' && a.status !== 'Draft') { WS.toast('That one has been answered, so it cannot be changed.', 'bad'); return; }
    var r = rc(a);
    function prow(p, k) {
      var e = each(p, a);
      return '<tr data-aep="' + k + '"><td><input class="in" data-k="name" value="' + esc(p.name || '') + '" placeholder="Part"></td>' +
        '<td><input class="in" data-k="partNo" value="' + esc(p.partNo || '') + '" placeholder="Number" style="max-width:110px"></td>' +
        '<td><input class="in" data-k="qty" type="number" min="0.5" step="0.5" value="' + esc(p.qty || 1) + '" style="max-width:70px"></td>' +
        '<td><input class="in" data-k="sell" type="number" min="0" step="0.01" value="' + (e > 0 ? e : '') + '" placeholder="£ each" style="max-width:100px' + (e > 0 || p.noCharge ? '' : ';border-color:var(--bad)') + '"></td>' +
        '<td><label class="inline sm" style="gap:4px"><input type="checkbox" data-k="noCharge"' + (p.noCharge ? ' checked' : '') + '> No charge</label></td>' +
        '<td><button type="button" class="btn alt sm" data-aerm="' + k + '">Remove</button></td></tr>';
    }
    O.modal('Change the authorisation',
      '<label class="f"><span class="lb">What was found</span><input class="in" id="aeTitle" value="' + esc(a.title || '') + '"></label>' +
      '<label class="f"><span class="lb">More detail</span><textarea class="in" id="aeDetail">' + esc(a.detail || '') + '</textarea></label>' +
      '<label class="f" style="max-width:200px"><span class="lb">Labour hours (at ' + WS.money(r.rate) + ' an hour)</span><input class="in" id="aeHrs" type="number" min="0" step="0.25" value="' + esc(a.estHours || 0) + '"></label>' +
      '<div class="tablewrap"><table class="tbl"><thead><tr><th>Part</th><th>Number</th><th>Qty</th><th>Price each</th><th></th><th></th></tr></thead><tbody id="aeParts">' +
      (a.parts || []).map(prow).join('') + '</tbody></table></div>' +
      '<button type="button" class="btn alt sm" id="aeAdd" style="margin-top:8px">+ Add a part</button>' +
      '<div class="hint" style="margin-top:8px">Every part needs a price, or tick No charge. ' + (a.sentQuote ? 'It has been sent: after saving, send the new quote.' : '') + '</div>',
      'Save the changes', function () {
        var title = $('aeTitle').value.trim(), hrs = parseFloat($('aeHrs').value);
        if (!title) { WS.toast('Say what was found.', 'bad'); return; }
        if (!(hrs >= 0)) { WS.toast('Labour hours are a number, 0 or more.', 'bad'); return; }
        var rows = [].map.call(document.querySelectorAll('#aeParts tr'), function (tr) {
          var g = function (k) { return tr.querySelector('[data-k="' + k + '"]'); }, old = (a.parts || [])[+tr.dataset.aep] || {};
          var name = g('name').value.trim(); if (!name) return null;
          var p = { name: name, qty: parseFloat(g('qty').value) || 1, cost: +old.cost || 0 };
          if (g('partNo').value.trim()) p.partNo = g('partNo').value.trim().slice(0, 60);
          var sv = parseFloat(g('sell').value); if (sv > 0) p.sell = Math.round(sv * 100) / 100;
          if (g('noCharge').checked) p.noCharge = true;
          return p;
        }).filter(Boolean);
        var before = WS.approvalTotals(a).total;
        a.title = title.slice(0, 200); a.detail = $('aeDetail').value.trim().slice(0, 2000); a.estHours = Math.round(hrs * 100) / 100; a.parts = rows;
        delete a.frozen;   // the figures now follow the change, until it is sent again
        if (a.sentQuote) a.changedSinceSent = true;
        a.changedAt = WS.nowStamp(); a.changedBy = who();
        var j = a.jobId ? WS.job(a.jobId) : null, after = WS.approvalTotals(a).total;
        if (j) WS.audit(j, who(), 'Authorisation changed: ' + a.title + ' (' + WS.money(before) + ' to ' + WS.money(after) + ' inc VAT)');
        WS.save(); O.closeModal(); O.render && O.render();
        var left = WS.unpricedParts(a);
        WS.toast(left.length ? 'Saved. Still no price on ' + left.map(function (p) { return p.name; }).join(', ') + '.' : 'Saved.' + (a.sentQuote ? ' Send the new quote when ready.' : ''), left.length ? 'bad' : 'ok');
      }, 'wide');
    function wire() {
      document.querySelectorAll('[data-aerm]').forEach(function (b) { b.onclick = function () { b.closest('tr').remove(); }; });
    }
    $('aeAdd').onclick = function () { var tb = $('aeParts'), k = 1000 + tb.children.length; tb.insertAdjacentHTML('beforeend', prow({ name: '', qty: 1, cost: 0 }, k)); wire(); };
    wire();
  };
})();
