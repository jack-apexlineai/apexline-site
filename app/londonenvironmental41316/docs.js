/* LEG plug-in: paperwork. Business details for paperwork, waste transfer notes (screen, print, PDF) and customer emails.
   Emails only go out through the leg-send-mail edge function, and only when a person presses Send.
   While "Email customers" is off, every email goes to the test address only. */
(function () {
  'use strict';
  var EXT = window.LEG_EXT = window.LEG_EXT || {};
  ['more', 'orderExtras', 'afterOrder'].forEach(function (k) { EXT[k] = EXT[k] || []; });
  EXT.routes = EXT.routes || {};

  var JSPDF_URL = 'https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js';
  var EWC_DEFAULTS = [
    { name: 'General mixed', ewc: '17 09 04' }, { name: 'Soil and rubble', ewc: '17 05 04' }, { name: 'Green waste', ewc: '20 02 01' },
    { name: 'Wood', ewc: '17 02 01' }, { name: 'Plasterboard', ewc: '17 08 02' }
  ];
  var EMAIL_DEFAULTS = { send_to_customers: false, test_address: '', booking: true, on_the_way: true, done_wtn: true };
  var KIND_LABEL = { booking: 'Booking confirmation', on_the_way: 'Driver on the way', done_wtn: 'Done + waste transfer note', test: 'Test email' };

  function biz(X) { return X.S.settings.business || {}; }
  function ewcList(X) { var l = X.S.settings.waste_types_ewc; return Array.isArray(l) && l.length ? l : EWC_DEFAULTS; }
  function emailSet(X) { var e = X.S.settings.emails || {}, o = {}; Object.keys(EMAIL_DEFAULTS).forEach(function (k) { o[k] = e[k] == null ? EMAIL_DEFAULTS[k] : e[k]; }); return o; }
  function ewcFor(X, w) { var n = String(w || '').trim().toLowerCase(); if (!n) return ''; var r = ewcList(X).filter(function (x) { return String(x.name).trim().toLowerCase() === n; })[0]; return r ? r.ewc : ''; }
  function custOrder(X, id) { return X.S.orders.filter(function (o) { return o.id === id; })[0]; }
  function doneWord(service) { return { Delivery: 'delivered', Exchange: 'exchanged', Collection: 'collected', 'Wait and load': 'loaded and taken away' }[service] || 'done'; }
  function staffOnly(X) { return X.role() && X.role() !== 'Driver'; }

  /* who an email will go to: the same rule as the edge function */
  function recipient(X, kind, c) {
    var e = emailSet(X);
    if (kind !== 'test' && e[kind] === false) return { to: '', why: KIND_LABEL[kind] + ' emails are switched off in Settings, Emails.' };
    if (kind === 'test' || !e.send_to_customers) {
      var t = String(e.test_address || '').trim();
      return t ? { to: t, test: true } : { to: '', test: true, why: 'Nothing will be sent. Customer emails are off and there is no test address. Add one in Settings, Emails.' };
    }
    var to = String((c && (c.invoice_email || c.email)) || '').trim();
    return to ? { to: to, test: false } : { to: '', why: 'This customer has no email address. Add one on the customer first.' };
  }

  function modeBanner(X, small) {
    var e = emailSet(X), t = String(e.test_address || '').trim();
    if (e.send_to_customers) return '<div class="mailmode live' + (small ? ' sm' : '') + '" id="mailmode"><b>Customer emails are ON.</b> Emails go to the customer\'s email address.</div>';
    return '<div class="mailmode test' + (small ? ' sm' : '') + '" id="mailmode"><b>TEST MODE: customers are not emailed.</b> ' +
      (t ? 'Every email goes to <b>' + X.esc(t) + '</b> only.' : 'There is no test address, so nothing is sent at all.') + '</div>';
  }

  /* ------------------------------------------------------------ Settings list */
  EXT.more.push({ href: '#/business', title: 'Business details for paperwork', sub: 'Name, address, waste carrier registration, permit, EWC codes', paid: true, when: function (X) { return X.isMoney(); } });
  EXT.more.push({ href: '#/emails', title: 'Customer emails', sub: 'Test mode, test address, which emails, what has been sent', paid: true, when: function (X) { return X.isMoney(); } });

  /* ------------------------------------------------------------ Business details */
  EXT.routes.business = function (r, X) {
    if (!X.isMoney()) { location.hash = '#/more'; return; }
    var b = biz(X), esc = X.esc, wl = ewcList(X).map(function (x) { return { name: x.name, ewc: x.ewc }; });
    function f(id, label, val, ph, full) { return '<div' + (full ? ' class="full"' : '') + '><label for="' + id + '">' + label + '</label><input id="' + id + '" value="' + esc(val || '') + '" placeholder="' + esc(ph || '') + '"></div>'; }
    var body = '<a class="back" href="#/more">&larr; Settings</a><h2>Business details for paperwork' + X.pill() + '</h2>' +
      '<p class="muted" style="margin-top:-6px">These go on every waste transfer note and customer email.</p>' +
      '<form id="bzf" class="card f two" novalidate>' +
      f('bzlegal', 'Legal name', b.legal_name || b.name, 'London Environmental Group Ltd', true) +
      f('bzaddr', 'Address', b.address, 'Yard address, town, postcode', true) +
      f('bzphone', 'Phone', b.phone, '020 ...') + f('bzemail', 'Email (replies go here)', b.email, 'office@...') +
      f('bzcarrier', 'Waste carrier registration number', b.carrier_reg, 'CBDU...') + f('bzpermit', 'Environmental permit or exemption number', b.permit_no, '') +
      f('bzco', 'Company number', b.company_no, '') +
      '<div><label for="bzvat">VAT on your prices</label><select id="bzvat"><option value="20"' + (+(b.vat_rate == null ? 20 : b.vat_rate) === 20 ? ' selected' : '') + '>Add 20% VAT</option>' +
      '<option value="0"' + (b.vat_rate === 0 || b.vat_rate === '0' ? ' selected' : '') + '>No VAT (not VAT registered)</option></select></div>' +
      '<div class="full"><label>Waste types and EWC codes</label><div class="ewcrows" id="ewcrows"></div>' +
      '<button type="button" class="btn ghost sm" id="ewcadd" style="margin-top:8px">+ Add a waste type</button>' +
      '<div class="small muted" style="margin-top:6px">These names are the waste types on the order form. The EWC code prints on the waste transfer note.</div></div>' +
      '<div class="full formerr" id="bzerr" hidden></div><div class="full acts"><button class="btn" type="submit" id="bzsave">Save business details</button></div></form>';
    X.shell('more', body);
    var form = X.$('#bzf');
    function drawRows() {
      X.$('#ewcrows').innerHTML = wl.map(function (w, i) {
        return '<div class="ewcrow"><input data-wn="' + i + '" value="' + esc(w.name) + '" placeholder="Waste type"><input data-we="' + i + '" value="' + esc(w.ewc) + '" placeholder="17 09 04" inputmode="numeric">' +
          '<button type="button" class="btn ghost sm" data-wx="' + i + '" title="Remove">Remove</button></div>';
      }).join('');
      X.$$('[data-wn]').forEach(function (i) { i.oninput = function () { wl[+i.dataset.wn].name = i.value; }; });
      X.$$('[data-we]').forEach(function (i) { i.oninput = function () { wl[+i.dataset.we].ewc = i.value; }; });
      X.$$('[data-wx]').forEach(function (bt) { bt.onclick = function () { wl.splice(+bt.dataset.wx, 1); form.setAttribute('data-dirty', '1'); drawRows(); }; });
    }
    drawRows();
    X.$('#ewcadd').onclick = function () { wl.push({ name: '', ewc: '' }); form.setAttribute('data-dirty', '1'); drawRows(); X.$('[data-wn="' + (wl.length - 1) + '"]').focus(); };
    form.oninput = function () { form.setAttribute('data-dirty', '1'); };
    form.onsubmit = function (e) {
      e.preventDefault();
      var err = X.$('#bzerr'), probs = [];
      X.$$('.bad', form).forEach(function (x) { x.classList.remove('bad'); });
      var v = function (id) { return X.$('#' + id).value.trim(); };
      if (!v('bzlegal')) { probs.push('Put in the legal name.'); X.$('#bzlegal').classList.add('bad'); }
      if (v('bzemail') && !X.emailOk(v('bzemail'))) { probs.push('That email does not look right.'); X.$('#bzemail').classList.add('bad'); }
      var rows = wl.map(function (w) { return { name: String(w.name || '').trim().replace(/\s+/g, ' '), ewc: String(w.ewc || '').trim().replace(/\s+/g, ' ') }; }).filter(function (w) { return w.name || w.ewc; });
      var seen = {};
      rows.forEach(function (w) {
        if (!w.name) probs.push('Every EWC code needs a waste type name.');
        else if (seen[w.name.toLowerCase()]) probs.push(w.name + ' is in the list twice.');
        if (w.ewc && !/^\d{2} ?\d{2} ?\d{2}\*?$/.test(w.ewc)) probs.push(w.name + ': an EWC code is 6 numbers, like 17 09 04.');
        seen[w.name.toLowerCase()] = 1;
      });
      if (!rows.length) probs.push('Keep at least one waste type.');
      if (probs.length) { err.innerHTML = probs.filter(function (p, i) { return probs.indexOf(p) === i; }).map(esc).join('<br>'); err.hidden = false; return; }
      err.hidden = true;
      rows = rows.map(function (w) { var d = w.ewc.replace(/\s/g, ''); return { name: w.name, ewc: d ? d.slice(0, 2) + ' ' + d.slice(2, 4) + ' ' + d.slice(4) : '' }; });
      var nb = {}; Object.keys(b).forEach(function (k) { nb[k] = b[k]; });
      nb.legal_name = v('bzlegal'); nb.address = v('bzaddr'); nb.phone = v('bzphone'); nb.email = v('bzemail');
      nb.carrier_reg = v('bzcarrier'); nb.permit_no = v('bzpermit'); nb.company_no = v('bzco');
      if (!nb.name) nb.name = nb.legal_name;
      nb.vat_rate = +X.$('#bzvat').value === 0 ? 0 : 20;
      var btn = X.$('#bzsave'); btn.disabled = true; btn.textContent = 'Saving...';
      X.sb.from('leg_settings').upsert([{ key: 'business', value: nb }, { key: 'waste_types_ewc', value: rows }, { key: 'waste_types', value: rows.map(function (w) { return w.name; }) }]).then(function (res) {
        if (res.error) { btn.disabled = false; btn.textContent = 'Save business details'; err.textContent = X.plainErr(res.error); err.hidden = false; return; }
        form.removeAttribute('data-dirty');
        X.refresh().then(function () {
          var bb = biz(X), back = ewcList(X);
          var ok = bb.legal_name === nb.legal_name && bb.carrier_reg === nb.carrier_reg && bb.address === nb.address && +bb.vat_rate === +nb.vat_rate &&
            back.length === rows.length && back.every(function (w, i) { return w.name === rows[i].name && w.ewc === rows[i].ewc; });
          X.toast(ok ? 'Business details saved' : 'Check it, the stored details look different', !ok);
          EXT.routes.business(r, X);
        });
      });
    };
  };

  /* ------------------------------------------------------------ WTN data (one source for screen and PDF) */
  function loadWtn(X, id) {
    var sb = X.sb, d = {};
    return sb.from('leg_orders').select('*').eq('id', id).maybeSingle().then(function (r) {
      if (r.error) throw r.error;
      if (!r.data) return null;
      d.o = r.data;
      var q = [
        sb.from('leg_customers').select('*').eq('id', d.o.customer_id).maybeSingle(),
        sb.from('leg_job_files').select('data,created_at').eq('order_id', id).eq('kind', 'signature').order('created_at', { ascending: false }).limit(1),
        d.o.lorry_id ? sb.from('leg_lorries').select('reg,name,driver_staff_id').eq('id', d.o.lorry_id).maybeSingle() : Promise.resolve({ data: null })
      ];
      return Promise.all(q).then(function (rs) {
        if (rs[0].error) throw rs[0].error;
        d.c = rs[0].data || {};
        d.sig = rs[1].error || !rs[1].data || !rs[1].data.length ? '' : rs[1].data[0].data;
        if (!/^data:image\/(png|jpe?g);base64,[A-Za-z0-9+/=]+$/.test(d.sig)) d.sig = '';
        d.lorry = rs[2].error ? null : rs[2].data;
        var did = d.lorry && d.lorry.driver_staff_id;
        return did ? sb.from('leg_staff').select('name').eq('id', did).maybeSingle().then(function (s) { d.driver = s.data ? s.data.name : ''; return d; }) : d;
      });
    });
  }
  function wtnModel(X, d) {
    var o = d.o, c = d.c, b = biz(X);
    var when = o.completed_at || o.done_at;
    var whenTxt = when ? new Date(when).toLocaleString('en-GB', { timeZone: 'Europe/London', day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : X.uk(o.job_date);
    var site = o.site_address + (o.site_postcode ? ', ' + o.site_postcode : '');
    var bill = [c.billing_address, c.billing_postcode].filter(Boolean).join(', ');
    var ewc = ewcFor(X, o.waste_type);
    return {
      no: o.order_no + '-WTN', orderNo: String(o.order_no), date: whenTxt,
      bizName: b.legal_name || b.name || 'London Environmental Group Ltd', bizAddr: b.address || '', bizPhone: b.phone || '', bizEmail: b.email || '',
      missing: [!b.carrier_reg && 'waste carrier registration number', !b.address && 'business address', !ewc && 'EWC code for ' + (o.waste_type || 'this waste type')].filter(Boolean),
      sections: [
        { t: '1. Description of the waste', rows: [['Description', o.waste_type || 'Not stated'], ['EWC code', ewc || 'Not set'],
          ['Container', o.size + ' skip (' + o.service + ')'], ['Quantity', '1'], ['Physical form', 'Solid']] },
        { t: '2. Transferor (producer or holder)', rows: [['Name', c.name || ''], ['Billing address', bill || 'Not provided'], ['Site address', site],
          ['SIC code', c.kind === 'Private' ? 'Household (domestic)' : (c.sic_code || c.sic || 'Not provided')]] },
        { t: '3. Transferee (carrier)', rows: [['Name', b.legal_name || b.name || ''], ['Address', b.address || 'Not set'],
          ['Waste carrier registration', b.carrier_reg || 'Not set'], ['Environmental permit or exemption', b.permit_no || 'Not set'],
          ['Company number', b.company_no || 'Not set'],
          ['Vehicle', d.lorry ? d.lorry.reg + (d.driver ? ', driver ' + d.driver : '') : 'Not recorded']] },
        { t: '4. Transfer', rows: [['Date and time of transfer', whenTxt], ['Place of transfer', site], ['Order', String(o.order_no)]]
          .concat(o.customer_po ? [['Customer PO', o.customer_po]] : []).concat(o.driver_note ? [['Driver note', o.driver_note]] : []) }
      ],
      declaration: 'The transferor confirms the waste is as described above and that they have applied the waste management hierarchy as required by Regulation 12 of the Waste (England and Wales) Regulations 2011.',
      sig: d.sig, signedBy: o.signed_by || '', driver: d.driver || '',
      foot: 'Keep this note for at least 2 years.' + (b.phone ? '  ·  ' + b.phone : '') + (b.email ? '  ·  ' + b.email : '')
    };
  }
  function wtnSheet(X, m) {
    var esc = X.esc;
    return '<div class="wtn" id="wtnsheet"><div class="wtnhead"><div><div class="wtnbiz">' + esc(m.bizName) + '</div><div class="wtnsub">' + esc([m.bizAddr, m.bizPhone, m.bizEmail].filter(Boolean).join('  ·  ')) + '</div></div>' +
      '<div class="wtnttl"><b>WASTE TRANSFER NOTE</b><div>No. <span id="wtnno">' + esc(m.no) + '</span></div><div>' + esc(m.date) + '</div></div></div>' +
      m.sections.map(function (s) {
        return '<div class="wtnsec"><div class="wtnh">' + esc(s.t) + '</div><table class="wtnt">' + s.rows.map(function (r) { return '<tr><td class="k">' + esc(r[0]) + '</td><td>' + esc(r[1]) + '</td></tr>'; }).join('') + '</table></div>';
      }).join('') +
      '<p class="wtndecl">' + esc(m.declaration) + '</p>' +
      '<div class="wtnsigs"><div><div class="lab">Transferor signature</div>' + (m.sig ? '<img id="wtnsig" alt="Signature" src="' + esc(m.sig) + '">' : '<div class="sigline">Not signed</div>') +
      '<div>Signed by: <b id="wtnsignedby">' + esc(m.signedBy || 'Not recorded') + '</b></div></div>' +
      '<div><div class="lab">Carrier</div><div class="sigline">' + esc(m.driver) + '</div><div>' + esc(m.bizName) + '</div></div></div>' +
      '<p class="wtnfoot">' + esc(m.foot) + '</p></div>';
  }

  /* ------------------------------------------------------------ PDF (jsPDF text and table drawing) */
  var pdfLoading = null;
  function loadJsPdf() {
    if (window.jspdf && window.jspdf.jsPDF) return Promise.resolve(window.jspdf.jsPDF);
    if (pdfLoading) return pdfLoading;
    pdfLoading = new Promise(function (ok, bad) {
      var s = document.createElement('script'); s.src = JSPDF_URL; s.crossOrigin = 'anonymous';
      s.onload = function () { window.jspdf && window.jspdf.jsPDF ? ok(window.jspdf.jsPDF) : bad(new Error('PDF maker did not load')); };
      s.onerror = function () { pdfLoading = null; bad(new Error('Could not load the PDF maker. Check your connection.')); };
      document.head.appendChild(s);
    });
    return pdfLoading;
  }
  function buildPdf(m) {
    return loadJsPdf().then(function (JsPDF) {
      var doc = new JsPDF({ unit: 'mm', format: 'a4' }), W = 210, M = 14, y;
      doc.setProperties({ title: m.orderNo + ' Waste Transfer Note', author: m.bizName });
      doc.setFillColor(15, 23, 18); doc.rect(0, 0, W, 32, 'F'); doc.setFillColor(47, 158, 42); doc.rect(0, 32, W, 1.6, 'F');
      doc.setTextColor(255, 255, 255); doc.setFont('helvetica', 'bold'); doc.setFontSize(14);
      doc.text(doc.splitTextToSize(m.bizName, 110)[0], M, 12);
      doc.setFont('helvetica', 'normal'); doc.setFontSize(8.5);
      doc.splitTextToSize([m.bizAddr, [m.bizPhone, m.bizEmail].filter(Boolean).join('  ·  ')].filter(Boolean).join('\n'), 110).slice(0, 3).forEach(function (l, i) { doc.text(l, M, 18 + i * 4.2); });
      doc.setTextColor(246, 196, 20); doc.setFont('helvetica', 'bold'); doc.setFontSize(14); doc.text('WASTE TRANSFER NOTE', W - M, 12, { align: 'right' });
      doc.setTextColor(255, 255, 255); doc.setFontSize(10); doc.text('No. ' + m.no, W - M, 19, { align: 'right' });
      doc.setFont('helvetica', 'normal'); doc.text(m.date, W - M, 24.5, { align: 'right' });
      y = 41; doc.setTextColor(15, 23, 18);
      function room(h) { if (y + h > 282) { doc.addPage(); y = 16; } }
      m.sections.forEach(function (s) {
        room(16);
        doc.setFillColor(232, 245, 231); doc.rect(M, y - 4.6, W - 2 * M, 7, 'F');
        doc.setFont('helvetica', 'bold'); doc.setFontSize(10.5); doc.setTextColor(35, 128, 31); doc.text(s.t, M + 2, y); y += 7;
        doc.setTextColor(15, 23, 18); doc.setFontSize(9.5);
        s.rows.forEach(function (r) {
          var lines = doc.splitTextToSize(String(r[1] == null ? '' : r[1]), W - 2 * M - 62);
          room(lines.length * 4.6 + 2);
          doc.setFont('helvetica', 'bold'); doc.setTextColor(108, 118, 112); doc.text(String(r[0]), M + 2, y);
          doc.setFont('helvetica', 'normal'); doc.setTextColor(15, 23, 18); doc.text(lines, M + 62, y);
          y += lines.length * 4.6 + 1.6;
          doc.setDrawColor(227, 231, 228); doc.line(M, y - 3.2, W - M, y - 3.2);
        });
        y += 4;
      });
      room(40);
      doc.setFontSize(8); doc.setTextColor(61, 72, 66);
      var dl = doc.splitTextToSize(m.declaration, W - 2 * M); doc.text(dl, M, y); y += dl.length * 3.8 + 5;
      room(40);
      doc.setFontSize(8.5); doc.setFont('helvetica', 'bold'); doc.setTextColor(108, 118, 112);
      doc.text('TRANSFEROR SIGNATURE', M, y); doc.text('CARRIER', W / 2 + 4, y); y += 2;
      if (m.sig) { try { doc.addImage(m.sig, /jpe?g/i.test(m.sig.slice(0, 20)) ? 'JPEG' : 'PNG', M, y, 60, 22); } catch (e) { } }
      doc.setDrawColor(150, 150, 150); doc.line(M, y + 23, M + 80, y + 23); doc.line(W / 2 + 4, y + 23, W - M, y + 23);
      doc.setFont('helvetica', 'normal'); doc.setTextColor(15, 23, 18); doc.setFontSize(9.5);
      if (!m.sig) doc.text('Not signed', M, y + 20);
      if (m.driver) doc.text(m.driver, W / 2 + 4, y + 20);
      doc.text('Signed by: ' + (m.signedBy || 'Not recorded'), M, y + 28); doc.text(doc.splitTextToSize(m.bizName, 80)[0], W / 2 + 4, y + 28);
      y += 38; room(10);
      doc.setFontSize(8); doc.setTextColor(108, 118, 112); doc.text(m.foot, W / 2, Math.max(y, 286), { align: 'center' });
      return doc;
    });
  }
  function pdfName(m) { return m.orderNo + ' Waste Transfer Note.pdf'; }
  function pdfBase64(doc) {
    var buf = new Uint8Array(doc.output('arraybuffer')), s = '', i;
    for (i = 0; i < buf.length; i += 0x8000) s += String.fromCharCode.apply(null, buf.subarray(i, i + 0x8000));
    return btoa(s);
  }

  /* ------------------------------------------------------------ WTN screen */
  EXT.routes.wtn = function (r, X) {
    if (!staffOnly(X) || X.role() === 'Driver') { location.hash = '#/'; return; }
    X.shell('orders', '<a class="back noprint" href="#/order/' + encodeURIComponent(r.id) + '">&larr; Order</a><h2>Waste transfer note' + X.pill() + '</h2><div class="card empty">Loading...</div>');
    loadWtn(X, r.id).then(function (d) {
      if (!d) return X.shell('orders', '<a class="back" href="#/orders">&larr; Orders</a><h2>Waste transfer note' + X.pill() + '</h2><div class="card empty">That order was not found.</div>');
      var m = wtnModel(X, d), o = d.o;
      var body = '<a class="back noprint" href="#/order/' + o.id + '">&larr; Order #' + o.order_no + '</a>' +
        '<div class="row sp noprint"><h2>Waste transfer note' + X.pill() + '</h2><div class="row"><button class="btn" id="wtnpdf">Download PDF</button><button class="btn ghost" id="wtnprint">Print</button></div></div>' +
        (o.status !== 'Done' ? '<div class="mailmode test noprint">This order is not marked done yet. The note is a draft until the job is done.</div>' : '') +
        (m.missing.length && X.isMoney() ? '<div class="mailmode test noprint">Missing: ' + X.esc(m.missing.join(', ')) + '. <a href="#/business">Add it in Business details</a>.</div>' : '') +
        wtnSheet(X, m);
      X.shell('orders', body);
      X.$('#wtnprint').onclick = function () { window.print(); };
      X.$('#wtnpdf').onclick = function () {
        var b = this; b.disabled = true; b.textContent = 'Making PDF...';
        buildPdf(m).then(function (doc) { doc.save(pdfName(m)); X.toast('PDF downloaded'); })
          .catch(function (e) { X.toast(e.message || 'The PDF did not make', true); })
          .then(function () { b.disabled = false; b.textContent = 'Download PDF'; });
      };
    }).catch(function (e) { X.toast(X.plainErr(e), true); });
  };

  /* ------------------------------------------------------------ order page: paperwork and email buttons */
  EXT.orderExtras.push(function (o, X) {
    if (!staffOnly(X)) return '';
    var done = o.status === 'Done';
    if (o.status === 'Cancelled') return '';
    return '<div class="card docsbox"><h3>Paperwork and emails</h3>' + modeBanner(X, true) +
      '<div class="row" style="margin-top:10px">' +
      '<button class="btn ghost sm" id="mailbook">Email booking confirmation</button>' +
      (done ? '<a class="btn ghost sm" id="wtnopen" href="#/wtn/' + o.id + '">Waste transfer note</a><button class="btn ghost sm" id="maildone">Email done + WTN</button>' : '') +
      '</div><div id="mailask"></div></div>';
  });
  EXT.afterOrder.push(function (o, X) {
    if (!staffOnly(X) || o.status === 'Cancelled') return;
    if (X.$('#mailbook')) X.$('#mailbook').onclick = function () { askSend(X, o, 'booking'); };
    if (X.$('#maildone')) X.$('#maildone').onclick = function () { askSend(X, o, 'done_wtn'); };
  });

  function askSend(X, o, kind) {
    var c = X.custById(o.customer_id) || {}, rc = recipient(X, kind, c), box = X.$('#mailask'), esc = X.esc;
    if (!rc.to) {
      box.innerHTML = '<div class="mailask bad" id="mailnone">' + esc(rc.why) + (X.isMoney() ? ' <a href="#/emails">Email settings</a>' : '') + '</div>';
      return;
    }
    box.innerHTML = '<div class="mailask' + (rc.test ? ' test' : '') + '"><div class="small muted">' + esc(KIND_LABEL[kind]) + ' for order #' + o.order_no + '</div>' +
      '<div class="mailto">This will go to <b id="mailto">' + esc(rc.to) + '</b></div>' +
      (rc.test ? '<div class="small"><b>Test mode:</b> the customer (' + esc(c.invoice_email || c.email || 'no email') + ') will NOT get it.</div>' : '<div class="small">This goes to the customer.</div>') +
      (kind === 'done_wtn' ? '<div class="small muted">The waste transfer note PDF is attached.</div>' : '') +
      '<div class="row" style="margin-top:10px"><button class="btn sm" id="mailgo">Send now</button><button class="btn ghost sm" id="mailcancel">Cancel</button></div></div>';
    X.$('#mailcancel').onclick = function () { box.innerHTML = ''; };
    X.$('#mailgo').onclick = function () {
      var b = this; b.disabled = true; b.textContent = 'Sending...';
      var pre = kind === 'done_wtn' ? loadWtn(X, o.id).then(function (d) { var m = wtnModel(X, d); return buildPdf(m).then(function (doc) { return { pdf_base64: pdfBase64(doc), pdf_name: pdfName(m) }; }); }) : Promise.resolve({});
      pre.then(function (extra) {
        return X.sb.auth.getSession().then(function (s) {
          var tok = s.data && s.data.session && s.data.session.access_token;
          if (!tok) throw new Error('You have been signed out. Sign in again.');
          var payload = { order_id: o.id, kind: kind, expect_to: rc.to };
          if (extra.pdf_base64) { payload.pdf_base64 = extra.pdf_base64; payload.pdf_name = extra.pdf_name; }
          return fetch(X.cfg.url + '/functions/v1/leg-send-mail', { method: 'POST', headers: { 'Content-Type': 'application/json', apikey: X.cfg.key, Authorization: 'Bearer ' + tok }, body: JSON.stringify(payload) })
            .then(function (r) { return r.json().catch(function () { return { ok: false, reason: 'The email service did not answer.' }; }); });
        });
      }).then(function (res) {
        if (!res.ok) throw new Error(res.reason || 'That email did not send.');
        box.innerHTML = '<div class="mailask ok" id="mailsent">Sent to <b>' + esc(res.to) + '</b>' + (res.test_mode ? ' (test mode)' : '') + '.</div>';
        X.toast('Email sent to ' + res.to);
      }).catch(function (e) {
        b.disabled = false; b.textContent = 'Send now';
        X.toast(/fetch/i.test(e.message) ? 'No connection. Nothing was sent.' : e.message, true);
      });
    };
  }

  /* ------------------------------------------------------------ Emails: settings and log */
  EXT.routes.emails = function (r, X) {
    if (!X.isMoney()) { location.hash = '#/more'; return; }
    var e = emailSet(X), esc = X.esc;
    X.shell('more', '<a class="back" href="#/more">&larr; Settings</a><h2>Customer emails' + X.pill() + '</h2><div class="card empty">Loading...</div>');
    X.sb.from('leg_emails').select('*').order('created_at', { ascending: false }).limit(200).then(function (lg) {
      var log = lg.error ? [] : lg.data || [];
      var byId = {}; X.S.orders.forEach(function (o) { byId[o.id] = o; });
      function sw(id, label, on, sub) { return '<label class="sw"><input type="checkbox" id="' + id + '"' + (on ? ' checked' : '') + '><span><b>' + label + '</b>' + (sub ? '<br><span class="small muted">' + sub + '</span>' : '') + '</span></label>'; }
      var body = '<a class="back" href="#/more">&larr; Settings</a><h2>Customer emails' + X.pill() + '</h2>' + modeBanner(X) +
        '<form id="emf" class="card f" novalidate>' +
        sw('emlive', 'Email customers', e.send_to_customers, 'Off: every email goes to the test address only. On: emails go to the customer.') +
        '<div><label for="emtest">Test address</label><input id="emtest" type="email" inputmode="email" value="' + esc(e.test_address) + '" placeholder="you@yourcompany.co.uk"></div>' +
        '<div><label>Which emails can be sent</label>' + sw('embook', 'Booking confirmation', e.booking) + sw('emway', 'Driver on the way', e.on_the_way) + sw('emdone', 'Done + waste transfer note', e.done_wtn) + '</div>' +
        '<div class="small muted">Nothing is ever sent by itself. Every email is sent from the order page by a person pressing Send.</div>' +
        '<div class="formerr" id="emerr" hidden></div><div class="acts"><button class="btn" type="submit" id="emsave">Save email settings</button><button class="btn ghost" type="button" id="emtestgo">Send a test email</button></div></form>' +
        '<div class="card"><h3>Sent emails</h3>' + (lg.error ? '<p class="muted small">Could not load the log: ' + esc(X.plainErr(lg.error)) + '</p>' : '') +
        (log.length ? '<div class="scroll"><table class="tbl" id="emlog"><thead><tr><th>When</th><th>Email</th><th>Order</th><th>To</th><th>Result</th></tr></thead><tbody>' + log.map(function (x) {
          var o = byId[x.order_id];
          return '<tr><td>' + esc(new Date(x.created_at).toLocaleString('en-GB', { timeZone: 'Europe/London', day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' })) + '</td><td>' + esc(KIND_LABEL[x.kind] || x.kind) + '</td>' +
            '<td>' + (o ? '<a href="#/order/' + o.id + '">#' + o.order_no + '</a>' : '') + '</td><td>' + esc(x.to_address || '') + (x.test_mode ? ' <span class="pill y">Test</span>' : '') + '</td>' +
            '<td>' + (x.status === 'sent' ? '<span class="pill g">Sent</span>' : '<span class="pill r">' + esc(x.status) + '</span>') + (x.error ? '<div class="small muted">' + esc(x.error) + '</div>' : '') + '</td></tr>';
        }).join('') + '</tbody></table></div>' : '<p class="muted small" id="emempty">Nothing sent yet.</p>') + '</div>';
      X.shell('more', body);
      var form = X.$('#emf');
      form.oninput = function () { form.setAttribute('data-dirty', '1'); };
      form.onsubmit = function (ev) {
        ev.preventDefault();
        var err = X.$('#emerr'), t = X.$('#emtest').value.trim(), live = X.$('#emlive').checked;
        if (t && !X.emailOk(t)) { err.textContent = 'That test address does not look right.'; err.hidden = false; return; }
        if (live && !e.send_to_customers && !confirm('Switch customer emails ON? From now on, emails you send go to the real customer, not the test address.')) return;
        err.hidden = true;
        var nv = { send_to_customers: live, test_address: t, booking: X.$('#embook').checked, on_the_way: X.$('#emway').checked, done_wtn: X.$('#emdone').checked };
        var b = X.$('#emsave'); b.disabled = true;
        X.sb.from('leg_settings').upsert({ key: 'emails', value: nv }).then(function (res) {
          if (res.error) { b.disabled = false; err.textContent = X.plainErr(res.error); err.hidden = false; return; }
          form.removeAttribute('data-dirty');
          X.refresh().then(function () {
            var back = emailSet(X), ok = Object.keys(nv).every(function (k) { return back[k] === nv[k]; });
            X.toast(ok ? 'Email settings saved' : 'Check it, the stored settings look different', !ok);
            EXT.routes.emails(r, X);
          });
        });
      };
      X.$('#emtestgo').onclick = function () {
        if (form.getAttribute('data-dirty')) return X.toast('Save the settings first', true);
        var rc = recipient(X, 'test', null);
        if (!rc.to) return X.toast(rc.why, true);
        if (!confirm('Send a test email to ' + rc.to + '?')) return;
        var b = this; b.disabled = true;
        X.sb.auth.getSession().then(function (s) {
          var tok = s.data && s.data.session && s.data.session.access_token;
          return fetch(X.cfg.url + '/functions/v1/leg-send-mail', { method: 'POST', headers: { 'Content-Type': 'application/json', apikey: X.cfg.key, Authorization: 'Bearer ' + tok }, body: JSON.stringify({ kind: 'test', expect_to: rc.to }) }).then(function (x) { return x.json(); });
        }).then(function (res) {
          b.disabled = false;
          if (!res.ok) return X.toast(res.reason || 'That email did not send.', true);
          X.toast('Test email sent to ' + res.to); EXT.routes.emails(r, X);
        }).catch(function () { b.disabled = false; X.toast('No connection. Nothing was sent.', true); });
      };
    });
  };

  // for tests and the driver app: the same WTN model and PDF maker
  window.LEG_DOCS = { recipient: recipient, wtnModel: wtnModel, buildPdf: buildPdf, loadWtn: loadWtn };
})();
