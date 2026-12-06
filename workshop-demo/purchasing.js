/* Purchasing: supplier invoices in, checked, approved, on to Xero, with the VAT kept. Built 4 Dec to replace a separate
   receipts app: load the supplier invoices, approve them here, they go to Xero as bills and stay here for the VAT; about
   1,500 purchase invoices a month; the two run side by side for 1 to 2 weeks first.
   Money and people > Purchasing (See money only).
   - Upload invoices (PDF or photos, several at once) or Take a photo. The file goes to the private file store (job-docs,
     under purchases/), never inside the record. The record (collection purchases) keeps where it is and what was read.
   - The reader (edge function "purchasing", Claude) reads supplier, invoice number, date, net, VAT, total and the lines.
     With no reader (not set up, no signal) it waits for someone to type the figures in. Nothing is ever approved by itself.
   - To check: open one, the invoice on one side, the figures on the other. Approve needs every figure, net plus VAT equal
     to the total, VAT no more than 20%, and no duplicate (same supplier and invoice number, or same supplier, date and
     total) unless "not a duplicate" is ticked. Save for later keeps what is typed, even with figures missing.
   - Approved: a bill on Money, Bills in (so what we owe sits with what we are owed) and the VAT counted in the quarter.
     Undo approval takes it back off (not once it is paid or in Xero). Reject keeps it, with why; nothing is deleted.
   - Xero: only when "Send approved bills to Xero" is on (off while HubDoc runs alongside, or bills go in twice). The edge
     function sends the bill and the invoice file; it looks in Xero first, so one already there (from HubDoc) is linked,
     not sent again.
   - Book parts in: an approved invoice with part lines opens Goods in with them filled in.
   - VAT this quarter: VAT on approved purchases, VAT still to check, VAT on our sales invoices, and the difference.
   Same file in the demo (workshop-demo), where the store and the reader are pretend. Pure rules in purlogic.js. */
(function () {
  var O = WS.O, L = window.PURL; if (!O || !O.SCREENS || !L) return;
  var $ = WS.$, esc = WS.esc, S = O.SCREENS, W = O.WIRE;
  var LIVE = !!(window.NB && NB.start);
  var BUCKET = 'job-docs';
  var r2 = L.r2;
  var DEMO_FILES = {};   // the demo keeps picked files in memory only

  function me() { return (WS.me && WS.me()) || {}; }
  function who() { var u = me(); return (u.first ? u.first + (u.last ? ' ' + u.last : '') : u.name) || 'Office'; }
  function canSee() { var u = me(); return !!(u.owner || (u.perms && u.perms.money) || (!LIVE && !WS.me)); }
  function canEdit() { return canSee() && (!LIVE || !NB.canWrite || NB.canWrite('purchases', 'x')); }
  /* sending a bill to Xero: See money AND Send to Xero, the same rule the purchasing function checks (purchase_can_send) */
  function canSend() { return canEdit() && (!WS.can || WS.can('xero')); }
  /* a send to Xero under way here, or claimed on another device in the last 10 minutes: Undo approval waits for it */
  var sending = {};
  function inFlight(p) { return !!(p && (sending[p.id] || (p.xeroClaim && Date.now() - new Date(p.xeroClaim).getTime() < 600000))); }
  function canSettings() { var u = me(); return !!(u.owner || (u.perms && u.perms.users)) && (!LIVE || !NB.canWrite || NB.canWrite('settings', '_')); }
  function list() { return WS.state.purchases || (WS.state.purchases = []); }
  function bills() { return WS.state.bills || (WS.state.bills = []); }
  function get(id) { return list().filter(function (p) { return p && p.id === id; })[0] || null; }
  function cfg() { return L.settings((WS.state.settings || {}).purchasing); }
  function store() { return LIVE && NB.sb && NB.sb.storage ? NB.sb.storage.from(BUCKET) : null; }
  function today() { return WS.day(0); }
  function ourNames() { var s = WS.state.settings || {}; return [s.name, s.legalName, s.tradingName].filter(Boolean); }
  function checksOf(p) { return L.checks(p, list(), bills(), { today: today(), ourNames: ourNames() }); }
  function money(n) { return L.has(n) ? WS.money(+n) : '-'; }
  function stuck(p) { return p.status === 'reading' && (!p.readFrom || Date.now() - new Date(p.readFrom).getTime() > 3 * 60000); }
  WS.purchases = list;
  WS.purchaseChecks = checksOf;

  /* ---------------------------------------------------------------- menu: after Money (and Business), See money only */
  if (O.NAV && canSee() && !O.NAV.some(function (n) { return n.id === 'purchasing'; })) {
    var at = -1; O.NAV.forEach(function (n, k) { if (n.id === 'money' || n.id === 'business') at = k; });
    O.NAV.splice(at >= 0 ? at + 1 : O.NAV.length, 0, { id: 'purchasing', name: 'Purchasing', icon: '⇩' });
  }
  var go0 = O.go;
  O.go = function (s) {
    if (s === 'purchasing' && !canSee()) { WS.toast('Purchasing is only for people with See money ticked.', 'bad'); s = 'home'; }
    return go0.call(O, s);
  };

  /* ---------------------------------------------------------------- files in */
  /* a photo the reader cannot take as it is (HEIC, or very big): made into a JPEG of up to 2400 pixels on its long side */
  function toJpeg(file) {
    return new Promise(function (ok, bad) {
      var url = URL.createObjectURL(file), im = new Image();
      im.onload = function () {
        var k = Math.min(1, 2400 / Math.max(im.naturalWidth, im.naturalHeight)), c = document.createElement('canvas');
        c.width = Math.max(1, Math.round(im.naturalWidth * k)); c.height = Math.max(1, Math.round(im.naturalHeight * k));
        var x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(im, 0, 0, c.width, c.height);
        URL.revokeObjectURL(url);
        c.toBlob(function (b) {
          if (!b) return bad(new Error('That photo could not be read.'));
          ok(new File([b], String(file.name || 'photo').replace(/\.[a-z0-9]+$/i, '') + '.jpg', { type: 'image/jpeg' }));
        }, 'image/jpeg', 0.85);
      };
      im.onerror = function () { URL.revokeObjectURL(url); bad(new Error('That photo type cannot be opened here. Take the photo again, or save it as a PDF or JPEG.')); };
      im.src = url;
    });
  }
  function prep(file) {
    var k = L.kindOf(file.name, file.type);
    if (!k) return Promise.reject(new Error(file.name + ' is not a PDF or a photo.'));
    if (k === 'pdf') return file.size > L.MAX_BYTES ? Promise.reject(new Error(file.name + ' is ' + Math.round(file.size / 104857.6) / 10 + 'MB. The most is 10MB.')) : Promise.resolve(file);
    if (k === 'image' && file.size <= 3 * 1024 * 1024) return Promise.resolve(file);
    return toJpeg(file);
  }
  /* one file: to the store, then the purchase, then the reader */
  function addOne(file, source) {
    return prep(file).then(function (f) {
      var id = WS.uid('pu'), d = today();
      var path = 'purchases/' + d.slice(0, 7) + '/' + id + '-' + L.safeName(f.name);
      var put = LIVE ? (store() ? store().upload(path, f, { contentType: L.mediaType(f.name, f.type) || f.type, upsert: false }).then(function (r) {
        if (r && r.error) throw new Error(/mime|type/i.test(r.error.message || '') ? f.name + ' is not a PDF or a photo.' : /size|large/i.test(r.error.message || '') ? f.name + ' is too big. The most is 10MB.' : f.name + ' did not upload. Check the signal and try again.');
      }, function () { throw new Error(f.name + ' did not upload. Check the signal and try again.'); }) : Promise.reject(new Error('Uploading needs signal. Try again in a minute.')))
        : Promise.resolve().then(function () { DEMO_FILES[path] = f; });
      return put.then(function () {
        var p = { id: id, status: 'reading', readFrom: new Date().toISOString(), source: source || 'upload', file: { path: path, name: String(f.name).slice(0, 120), type: L.mediaType(f.name, f.type) || f.type, size: f.size },
          supplier: '', invoiceNo: '', date: '', due: '', net: '', vat: '', total: '', type: 'Parts', notes: '', lines: [], at: WS.nowStamp(), by: who() };
        list().unshift(p);
        WS.save();
        return p.id;
      });
    });
  }
  O.purUpload = function (files, source) {
    files = [].slice.call(files || []);
    if (!files.length) return Promise.resolve([]);
    if (!canEdit()) { WS.toast('Your sign in cannot add purchase invoices. Ask the owner to tick See money for you.', 'bad'); return Promise.resolve([]); }
    var ids = [], bad = [];
    WS.toast('Uploading ' + files.length + (files.length === 1 ? ' invoice' : ' invoices') + '...', '');
    return files.reduce(function (pr, f) {
      return pr.then(function () { return addOne(f, source).then(function (id) { ids.push(id); if (O.screen === 'purchasing') O.render(); }, function (e) { bad.push(e.message || String(e)); }); });
    }, Promise.resolve()).then(function () {
      if (ids.length) WS.toast(ids.length + (ids.length === 1 ? ' invoice' : ' invoices') + ' in. Reading ' + (ids.length === 1 ? 'it' : 'them') + ' now.', 'ok');
      if (bad.length) WS.toast(bad.join(' '), 'bad');
      return ids.reduce(function (pr, id) { return pr.then(function () { return O.purRead(id, { queued: true }); }); }, Promise.resolve()).then(function () { return ids; });
    });
  };

  /* ---------------------------------------------------------------- the reader */
  function demoRead(p) {
    var DEMO = [
      { supplier_name: 'Axlewise Parts Ltd', invoice_number: 'AX-20418', net: 412.50, vat: 82.50, total: 495.00, lines: [{ description: 'Brake pad set, front', part_number: 'BP-4471', quantity: 2, unit_price: 96.25, net: 192.50 }, { description: 'Brake disc', part_number: 'BD-2210', quantity: 2, unit_price: 110, net: 220 }] },
      { supplier_name: 'Tread and Co Tyres', invoice_number: 'TC/88213', net: 1180.00, vat: 236.00, total: 1416.00, lines: [{ description: '315/80R22.5 drive tyre', part_number: 'T31580D', quantity: 4, unit_price: 295, net: 1180 }] },
      { supplier_name: 'Fernmoor Lubricants', invoice_number: 'FL-5531', net: 318.40, vat: 63.68, total: 382.08, lines: [{ description: '15W-40 engine oil, 205 litres', part_number: 'OIL-205', quantity: 1, unit_price: 318.40, net: 318.40 }] }
    ];
    var x = DEMO[Math.abs(String(p.file && p.file.name || p.id).split('').reduce(function (a, c) { return a + c.charCodeAt(0); }, 0)) % DEMO.length];
    return Object.assign({ doc_type: 'invoice', supplier_vat_number: 'GB 123 4567 89', invoice_date: WS.day(-2), due_date: WS.day(28), currency: 'GBP', addressed_to: (WS.state.settings || {}).name || '', notes: '' }, x);
  }
  /* the reader and the Xero send read the record from the database, so the change must have been sent there first (the save
     goes in the background a moment later): wait up to 20 seconds for it, pushing the send along */
  function onServer(id, text) {
    var until = Date.now() + 20000;
    return new Promise(function (done) {
      (function look() {
        if (!NB.serverHas || NB.serverHas('purchases', id, text)) return done(true);
        if (Date.now() > until) return done(false);
        Promise.resolve(NB.flush && NB.flush()).catch(function () { }).then(function () { setTimeout(look, 300); });
      })();
    });
  }
  /* A read only ever fills a purchase that is still waiting for it. Once someone has typed it in (Save for later), approved it
     or rejected it, a read that lands late changes nothing: in a 50 file upload the last ones wait minutes for their turn. */
  O.purRead = function (id, opt) {
    var p = get(id); if (!p || !p.file || !p.file.path) return Promise.resolve(false);
    if (opt && opt.queued ? p.status !== 'reading' : (p.status !== 'check' && p.status !== 'reading')) return Promise.resolve(false);
    var tok = WS.uid('rd');
    p.status = 'reading'; p.readFrom = new Date().toISOString(); p.readTok = tok;
    WS.save();
    var path = p.file.path;
    var call = LIVE ? onServer(id, path).then(function (there) {
      if (!there) return { ok: false, reason: 'Not saved to the system yet (no signal?). Press Read again in a minute.' };
      return NB.sb.functions.invoke('purchasing', { body: { action: 'read', id: id, path: path } }).then(function (r) {
        if (r && r.error) throw new Error('net');
        return r ? r.data : null;
      });
    }) : new Promise(function (ok) { setTimeout(function () { ok({ ok: true, read: demoRead(p), model: 'demo' }); }, 700); });
    function mine(q) { return q && q.status === 'reading' && q.readTok === tok; }
    return call.then(function (d) {
      var q = get(id); if (!mine(q)) return false;
      if (d && d.ok && d.read) {
        var f = L.fromRead(d.read);
        ['supplier', 'supplierVat', 'invoiceNo', 'date', 'due', 'net', 'vat', 'total', 'credit', 'docType', 'currency', 'addressedTo', 'lines'].forEach(function (k) { q[k] = f[k]; });
        var sup = (WS.state.suppliers || []).filter(function (s) { return L.supKey(s.name) === L.supKey(f.supplier); })[0];
        if (sup) q.supplier = sup.name;   // the name we already use for them
        q.read = { ok: true, at: WS.nowStamp(), model: d.model || '', notes: f.readNotes, filled: f.filled };
      } else {
        q.read = { ok: false, at: WS.nowStamp(), error: (d && d.reason) || 'It could not be read: type the figures in.' };
      }
      q.status = 'check'; delete q.readFrom; delete q.readTok;
      WS.save();
      if (O.screen === 'purchasing' && !document.querySelector('.mask')) O.render();
      return true;
    }, function () {
      var q = get(id); if (!mine(q)) return false;
      q.status = 'check'; delete q.readFrom; delete q.readTok;
      q.read = { ok: false, at: WS.nowStamp(), error: 'No signal to read it: press Read again, or type the figures in.' };
      WS.save();
      if (O.screen === 'purchasing' && !document.querySelector('.mask')) O.render();
      return false;
    });
  };

  /* ---------------------------------------------------------------- the screen */
  O.purTab = O.purTab || 'check';
  O.purQ = O.purQ || '';
  O.purBack = O.purBack || 0;
  O.purMore = 0;
  var TABS = [['check', 'To check'], ['approved', 'Approved'], ['rejected', 'Rejected'], ['all', 'All']];
  function inTab(p, t) {
    if (!p || p.deleted) return false;
    if (t === 'check') return p.status === 'check' || p.status === 'reading';
    if (t === 'approved') return p.status === 'approved';
    if (t === 'rejected') return p.status === 'rejected';
    return true;
  }
  function flagsHtml(p) {
    if (p.status === 'reading' && !stuck(p)) return '<span class="pill">Being read</span>';
    if (p.status === 'reading') return '<span class="pill warn">Not read</span>';
    if (p.status === 'rejected') return '<span class="pill">Rejected</span>';
    if (p.status === 'approved') {
      return '<span class="pill ok">Approved</span>' + (p.xeroId ? ' <span class="pill ok">In Xero</span>' : p.xeroError ? ' <span class="pill bad" title="' + esc(p.xeroError) + '">Xero said no</span>' : '');
    }
    var c = checksOf(p), b = L.blocking(c);
    var dup = c.filter(function (x) { return x.k === 'dup'; })[0];
    return (dup && dup.block ? '<span class="pill bad">Duplicate?</span> ' : '') + (b.length && !(dup && b.length === 1) ? '<span class="pill warn">' + b.length + (b.length === 1 ? ' thing' : ' things') + ' to fix</span>' : !b.length ? '<span class="pill ok">Ready to approve</span>' : '');
  }
  function rowHtml(p) {
    return '<tr data-pur="' + esc(p.id) + '" style="cursor:pointer"><td><b>' + esc(p.supplier || (p.file && p.file.name) || 'Not read yet') + '</b>' +
      '<div class="muted sm">' + esc(p.invoiceNo || '') + (p.source === 'email' ? ' · by email' : '') + '</div></td>' +
      '<td class="hide-sm">' + (p.date ? esc(WS.dateShort(p.date)) : '<span class="muted">-</span>') + '</td>' +
      '<td class="num hide-sm">' + money(p.net) + '</td><td class="num hide-sm">' + money(p.vat) + '</td>' +
      '<td class="num b">' + money(p.total) + '</td><td>' + flagsHtml(p) + '</td></tr>';
  }
  function vatCard() {
    var c = cfg(), q = L.quarter(today(), c.qEnd, O.purBack);
    var t = L.vatTotals(q, list(), WS.state.invoices || []);
    var xb = O.xeroBillsVat ? O.xeroBillsVat(q) : { inN: 0, inVat: 0, checkN: 0, checkVat: 0 };   // bills read from Xero, not already counted here
    if (xb.inN || xb.checkN) { t.inN += xb.inN; t.inVat = L.r2(t.inVat + xb.inVat); t.checkN += xb.checkN; t.checkVat = L.r2(t.checkVat + xb.checkVat); t.toPay = L.r2(t.outVat - t.inVat); }
    return '<div class="card" id="purVat"><div class="ch"><h2>VAT ' + esc(q.label) + '</h2><div class="sp">' +
      '<div class="seg" id="purQ"><button type="button" data-pq="0"' + (O.purBack === 0 ? ' class="on"' : '') + '>This quarter</button><button type="button" data-pq="1"' + (O.purBack === 1 ? ' class="on"' : '') + '>Last quarter</button></div>' +
      '<button class="btn alt sm" id="purCsv">Download</button></div></div>' +
      '<div class="grid g4">' +
      O.stat('VAT on sales', WS.money0(t.outVat), t.outN + (t.outN === 1 ? ' invoice' : ' invoices') + ' raised here') +
      O.stat('VAT on purchases', WS.money0(t.inVat), t.inN + ' approved' + (xb.inN ? ', ' + xb.inN + ' of them from Xero' : '')) +
      O.stat('Still to check', WS.money0(t.checkVat), t.checkN + (t.checkN === 1 ? ' invoice' : ' invoices') + (xb.checkN ? ' (' + xb.checkN + ' not approved in Xero yet)' : '') + ', not counted yet', t.checkN ? 'warn' : '') +
      O.stat(t.toPay >= 0 ? 'VAT to pay (estimate)' : 'VAT back (estimate)', WS.money0(Math.abs(t.toPay)), 'sales VAT less purchase VAT', t.toPay > 0 ? 'warn' : 'ok') +
      '</div><div class="muted sm" style="margin-top:8px">From the invoices in this system and the supplier bills read from Xero (each bill once), by invoice date. Your accountant\'s VAT return from Xero is the real figure.</div></div>';
  }
  function settingsLine() {
    var c = cfg();
    return '<div class="card tight" id="purSet"><div style="min-width:0"><b>Xero</b> <span class="muted sm">' +
      (c.xeroBills ? 'Approved bills go to Xero as ' + (c.status === 'AUTHORISED' ? 'approved bills' : 'drafts') + ', account ' + esc(c.account) + '.'
        : 'Bills are not sent to Xero from here yet, so nothing goes in twice while HubDoc runs alongside. Switch it on when HubDoc is cancelled.') +
      '</span>' + (c.inbox ? '<div class="muted sm">Forward invoices by email to <b>' + esc(c.inbox) + '</b></div>' : '') + '</div>' +
      (canSettings() ? '<button class="btn alt sm" id="purCfg">Purchasing settings</button>' : '') + '</div>';
  }
  S.purchasing = function () {
    if (!canSee()) return O.head('Purchasing', '') + '<div class="card">' + O.empty('Purchasing is only for people with See money ticked.') + '</div>';
    var all = list(), q = L.key(O.purQ);
    var rows = all.filter(function (p) { return inTab(p, O.purTab); }).filter(function (p) {
      return !q || L.key(p.supplier + ' ' + p.invoiceNo + ' ' + (p.file && p.file.name || '')).indexOf(q) >= 0;
    }).sort(function (a, b) {
      if (O.purTab === 'check') return String(a.at || '').localeCompare(String(b.at || ''));   // oldest first, so nothing waits forever
      return String(b.date || b.at || '').localeCompare(String(a.date || a.at || ''));
    });
    var n = function (t) { return all.filter(function (p) { return inTab(p, t); }).length; };
    var shown = 100 + O.purMore * 200;
    return O.head('Purchasing', 'Supplier invoices: read, checked, approved, and the VAT kept',
      (canEdit() ? '<button class="btn alt" id="purType">Type one in</button><label class="btn alt" style="cursor:pointer">Take a photo<input id="purCam" type="file" accept="image/*" capture="environment" hidden></label>' +
        '<label class="btn" style="cursor:pointer">Upload invoices<input id="purFile" type="file" accept="application/pdf,image/*" multiple hidden></label>' : '')) +
      settingsLine() +
      '<div id="purDrop" class="card tight" style="border-style:dashed;justify-content:center;text-align:center"><div class="muted sm" style="width:100%">Drop PDF invoices or photos here, as many as you like.</div></div>' +
      vatCard() +
      '<div class="card tight" style="margin:14px 0"><div class="seg" id="purTabs">' + TABS.map(function (t) {
        return '<button type="button" data-pt="' + t[0] + '"' + (O.purTab === t[0] ? ' class="on"' : '') + '>' + esc(t[1]) + (t[0] !== 'all' ? ' (' + n(t[0]) + ')' : '') + '</button>';
      }).join('') + '</div><input class="in" id="purSearch" placeholder="Search supplier or invoice number" value="' + esc(O.purQ) + '" style="max-width:280px"></div>' +
      '<div class="tablewrap"><table class="tbl" id="purTbl"><thead><tr><th>Supplier</th><th class="hide-sm">Date</th><th class="num hide-sm">Net</th><th class="num hide-sm">VAT</th><th class="num">Total</th><th>Status</th></tr></thead><tbody>' +
      (rows.length ? rows.slice(0, shown).map(rowHtml).join('') : '<tr><td colspan="6">' + O.empty(O.purTab === 'check' ? 'Nothing to check. Upload supplier invoices and they are read for you.' : 'None here.') + '</td></tr>') +
      '</tbody></table></div>' + (rows.length > shown ? '<button class="btn alt sm" id="purMore" style="margin-top:8px">Show more (' + (rows.length - shown) + ')</button>' : '');
  };
  W.purchasing = function () {
    if (!canSee()) return;
    function picked(inp, src) { if (inp) inp.onchange = function () { var fs = inp.files; O.purUpload(fs, src); inp.value = ''; }; }
    picked($('purFile'), 'upload'); picked($('purCam'), 'photo');
    var drop = $('purDrop');
    if (drop) {
      drop.ondragover = function (e) { e.preventDefault(); drop.style.background = 'var(--hover, rgba(0,0,0,.04))'; };
      drop.ondragleave = function () { drop.style.background = ''; };
      drop.ondrop = function (e) { e.preventDefault(); drop.style.background = ''; if (e.dataTransfer && e.dataTransfer.files) O.purUpload(e.dataTransfer.files, 'upload'); };
    }
    if ($('purType')) $('purType').onclick = function () { O.purTyped(); };
    document.querySelectorAll('[data-pt]').forEach(function (b) { b.onclick = function () { O.purTab = b.dataset.pt; O.purMore = 0; O.render(); }; });
    document.querySelectorAll('[data-pq]').forEach(function (b) { b.onclick = function () { O.purBack = +b.dataset.pq; O.render(); }; });
    document.querySelectorAll('[data-pur]').forEach(function (tr) { tr.onclick = function () { O.purOpen(tr.dataset.pur); }; });
    var s = $('purSearch'); if (s) s.oninput = function () { O.purQ = s.value; clearTimeout(O._purQT); O._purQT = setTimeout(function () { O.render(); var x = $('purSearch'); if (x) { x.focus(); x.setSelectionRange(x.value.length, x.value.length); } }, 250); };
    if ($('purMore')) $('purMore').onclick = function () { O.purMore++; O.render(); };
    if ($('purCsv')) $('purCsv').onclick = csv;
    if ($('purCfg')) $('purCfg').onclick = settingsBox;
  };

  /* the quarter's purchases for the accountant */
  function csv() {
    var c = cfg(), q = L.quarter(today(), c.qEnd, O.purBack);
    var rows = [['Status', 'Supplier', 'Their invoice number', 'Invoice date', 'Due', 'Type', 'Net', 'VAT', 'Total', 'Approved by', 'In Xero']];
    list().filter(function (p) { return p && !p.deleted && p.status !== 'rejected' && p.date >= q.from && p.date <= q.to; })
      .sort(function (a, b) { return String(a.date).localeCompare(String(b.date)); })
      .forEach(function (p) { rows.push([L.STATUS[p.status] || p.status, p.supplier, p.invoiceNo, WS.dateUK(p.date), p.due ? WS.dateUK(p.due) : '', p.type, p.net, p.vat, p.total, p.approvedBy || '', p.xeroId ? 'Yes' : '']); });
    WS.download('purchases-' + q.from + '-to-' + q.to + '.csv', WS.csv(rows));
    WS.toast('Purchases for ' + q.label + ' downloaded.', 'ok');
  }

  /* ---------------------------------------------------------------- settings */
  function settingsBox() {
    var c = cfg();
    O.modal('Purchasing settings',
      '<label class="inline" style="margin-bottom:6px"><input type="checkbox" id="pcX"' + (c.xeroBills ? ' checked' : '') + '> Send approved bills to Xero</label>' +
      '<div class="hint" style="margin-bottom:12px">Leave this off while HubDoc is still sending bills to Xero, or every bill goes in twice. Switch it on the day HubDoc is cancelled. Before it sends one, it looks in Xero for that supplier\'s invoice number and links to it if it is already there.</div>' +
      '<div class="row"><label class="f"><span class="lb">Bills go into Xero as</span><select class="in" id="pcSt">' + O.opts([['DRAFT', 'Drafts, to approve in Xero'], ['AUTHORISED', 'Approved bills']].map(function (x) { return { v: x[0], l: x[1] }; }), c.status, 'v', 'l') + '</select></label>' +
      '<label class="f"><span class="lb">Xero account code</span><input class="in" id="pcAcc" value="' + esc(c.account) + '" maxlength="10"></label></div>' +
      '<div class="row"><label class="f"><span class="lb">Invoices with no VAT go in as</span><select class="in" id="pcNv">' + O.opts([['NONE', 'No VAT'], ['ZERORATEDINPUT', 'Zero rated'], ['EXEMPTINPUT', 'Exempt']].map(function (x) { return { v: x[0], l: x[1] }; }), c.noVatTax, 'v', 'l') + '</select></label>' +
      '<label class="f"><span class="lb">VAT quarters end in</span><select class="in" id="pcQ">' + O.opts([[3, 'Mar, Jun, Sep, Dec'], [1, 'Jan, Apr, Jul, Oct'], [2, 'Feb, May, Aug, Nov']].map(function (x) { return { v: x[0], l: x[1] }; }), c.qEnd, 'v', 'l') + '</select></label></div>' +
      '<div class="hint">Ask your accountant which account code and no VAT type they want. Bills can always be changed in Xero.</div>',
      'Save', function () {
        var acc = String($('pcAcc').value || '').trim();
        if (!/^[A-Za-z0-9.-]{1,10}$/.test(acc)) { WS.toast('Put in the Xero account code, for example 300.', 'bad'); return; }
        var s = WS.state.settings = WS.state.settings || {};
        s.purchasing = Object.assign({}, s.purchasing || {}, { xeroBills: $('pcX').checked, status: $('pcSt').value, account: acc, noVatTax: $('pcNv').value, qEnd: +$('pcQ').value });
        WS.save(); O.closeModal(); O.render();
        WS.toast('Purchasing settings saved.' + (s.purchasing.xeroBills ? ' Approved bills now go to Xero.' : ''), 'ok');
      });
  }

  /* ---------------------------------------------------------------- one purchase invoice */
  function previewHtml(p) {
    if (!p.file) return '<div class="muted sm" style="padding:20px;text-align:center">Typed in: no file.</div>';
    return '<div id="puView" style="min-height:300px;display:flex;align-items:center;justify-content:center;background:var(--bg2, #f3f5f9);border-radius:10px;overflow:hidden">' +
      '<div class="muted sm">Opening the invoice...</div></div>' +
      '<div class="muted sm" style="margin-top:6px">' + esc(p.file.name) + ' <a href="#" id="puOpenTab">Open it full size</a></div>';
  }
  function fillPreview(p) {
    var box = $('puView'); if (!box || !p.file) return;
    var url = function (u) {
      var b = $('puView'); if (!b) return;
      b.innerHTML = /pdf/.test(p.file.type) ? '<iframe src="' + esc(u) + '" title="The invoice" style="width:100%;height:520px;border:0;background:#fff"></iframe>'
        : '<img src="' + esc(u) + '" alt="The invoice" style="max-width:100%;max-height:640px;display:block">';
      var a = $('puOpenTab'); if (a) a.onclick = function (e) { e.preventDefault(); window.open(u, '_blank'); };
    };
    if (!LIVE) {
      var f = DEMO_FILES[p.file.path];
      if (f) return url(URL.createObjectURL(f));
      box.innerHTML = '<div style="background:#fff;color:#222;padding:22px;width:100%;max-width:420px;font:13px/1.5 Inter,system-ui"><b style="font-size:16px">' + esc(p.supplier || 'Sample supplier') + '</b><div>Invoice ' + esc(p.invoiceNo) + '</div><div>' + esc(p.date) + '</div><hr>' +
        (p.lines || []).map(function (l) { return '<div style="display:flex;justify-content:space-between"><span>' + esc(l.qty + ' x ' + l.desc) + '</span><span>' + money(l.net) + '</span></div>'; }).join('') +
        '<hr><div style="display:flex;justify-content:space-between"><span>Net</span><b>' + money(p.net) + '</b></div><div style="display:flex;justify-content:space-between"><span>VAT</span><b>' + money(p.vat) + '</b></div><div style="display:flex;justify-content:space-between"><span>Total</span><b>' + money(p.total) + '</b></div><div class="muted sm" style="margin-top:10px">Demo: a sample invoice</div></div>';
      return;
    }
    var st = store(); if (!st) { box.innerHTML = '<div class="muted sm">The invoice needs signal to open.</div>'; return; }
    st.createSignedUrl(p.file.path, 600).then(function (r) {
      if (r && r.data && r.data.signedUrl) url(r.data.signedUrl);
      else { var b = $('puView'); if (b) b.innerHTML = '<div class="muted sm">The invoice could not be opened. Try again in a minute.</div>'; }
    }, function () { var b = $('puView'); if (b) b.innerHTML = '<div class="muted sm">The invoice needs signal to open.</div>'; });
  }
  function field(id, label, val, type, extra) {
    return '<label class="f"><span class="lb">' + esc(label) + '</span><input class="in" id="' + id + '" ' + (type ? 'type="' + type + '" ' : '') + 'value="' + esc(val == null ? '' : val) + '"' + (extra || '') + '></label>';
  }
  function stockMatches(p) {
    return (p.lines || []).filter(function (l) { return l.partNo && WS.stockByNo && WS.stockByNo(l.partNo); }).length;
  }
  function bookedIn(p) {
    return (WS.state.pos || []).filter(function (x) { return x && x.kind === 'invoice' && L.sameNo(x.invoiceNo, p.invoiceNo) && (!x.supplierId || !WS.supplier || L.supKey((WS.supplier(x.supplierId) || {}).name) === L.supKey(p.supplier)); })[0] || null;
  }
  function linesHtml(p) {
    if (!(p.lines || []).length) return '';
    var m = stockMatches(p), bi = bookedIn(p);
    return '<details style="margin-top:12px"' + (p.lines.length <= 6 ? ' open' : '') + '><summary class="b" style="cursor:pointer">' + p.lines.length + (p.lines.length === 1 ? ' line' : ' lines') + ' on the invoice' +
      (m ? ' · ' + m + ' match parts we stock' : '') + (bi ? ' · booked in on Goods in' : '') + '</summary>' +
      '<div class="tablewrap"><table class="tbl" id="puLines"><thead><tr><th>Part</th><th class="hide-sm">Part number</th><th class="num">Qty</th><th class="num hide-sm">Each</th><th class="num">Net</th></tr></thead><tbody>' +
      p.lines.map(function (l) {
        var s = l.partNo && WS.stockByNo ? WS.stockByNo(l.partNo) : null;
        return '<tr><td>' + esc(l.desc) + (s ? ' <span class="pill ok" title="On the stock list">stocked</span>' : '') + '</td><td class="hide-sm">' + esc(l.partNo) + '</td><td class="num">' + esc(L.has(l.qty) ? l.qty : '') + '</td><td class="num hide-sm">' + money(l.unit) + '</td><td class="num">' + money(l.net) + '</td></tr>';
      }).join('') + '</tbody></table></div></details>';
  }
  function checksHtml(list0) {
    if (!list0.length) return '<div class="note ok" id="puChecks" style="margin-top:10px">Everything adds up. Ready to approve.</div>';
    return '<div id="puChecks" style="margin-top:10px">' + list0.map(function (c) {
      return '<div class="note ' + (c.block ? 'bad' : 'warn') + '" data-pck="' + c.k + '" style="margin-bottom:6px">' + esc(c.msg) + '</div>';
    }).join('') + '</div>';
  }
  /* what is typed in the box, on a copy of the purchase */
  function fromForm(p) {
    var q = JSON.parse(JSON.stringify(p));
    var v = function (id) { var e = $(id); return e ? String(e.value).trim() : ''; };
    var n = function (id) { var s = v(id).replace(/[£,\s]/g, ''); return s === '' || !isFinite(+s) ? '' : r2(+s); };
    if ($('puSup')) {
      q.supplier = v('puSup').slice(0, 120); q.invoiceNo = v('puNo').slice(0, 60); q.date = L.dateOk(v('puDate')); q.due = L.dateOk(v('puDue'));
      q.net = n('puNet'); q.vat = n('puVat'); q.total = n('puTot'); q.type = v('puTypeSel') || 'Parts'; q.notes = v('puNotes').slice(0, 300);
      q.notDup = !!($('puNotDup') && $('puNotDup').checked);
      q.vatMix = !!($('puVatMix') && $('puVatMix').checked);
    }
    return q;
  }
  function keep(p, q) { ['supplier', 'invoiceNo', 'date', 'due', 'net', 'vat', 'total', 'type', 'notes', 'notDup', 'vatMix'].forEach(function (k) { p[k] = q[k]; }); }

  O.purOpen = function (id) {
    var p = get(id); if (!p) { WS.toast('That purchase invoice is not here any more.', 'bad'); return; }
    var locked = p.status === 'approved' || p.status === 'rejected' || !canEdit();
    var sups = {}; (WS.state.suppliers || []).forEach(function (s) { sups[s.name] = 1; }); list().forEach(function (x) { if (x.supplier) sups[x.supplier] = 1; });
    var c = checksOf(p), dup = c.filter(function (x) { return x.k === 'dup'; })[0];
    var readLine = p.status === 'reading' ? '<div class="note" style="margin-bottom:10px">' + (stuck(p) ? 'This one was not read. Press Read again, or type the figures in.' : 'Being read now. The figures fill in by themselves in a moment.') + '</div>'
      : p.read && !p.read.ok ? '<div class="note warn" style="margin-bottom:10px">' + esc(p.read.error) + '</div>'
      : p.read && p.read.ok ? '<div class="muted sm" style="margin-bottom:10px">Read for you' + (p.read.notes ? ': ' + esc(p.read.notes) : '') + '. Check each figure against the invoice before approving.</div>' : '';
    var form = locked
      ? '<div class="grid g2" style="gap:8px 16px">' + [['Supplier', p.supplier], ['Their invoice number', p.invoiceNo], ['Invoice date', p.date ? WS.dateUK(p.date) : '-'], ['Due', p.due ? WS.dateUK(p.due) : '-'],
        ['Type', p.type], ['Before VAT', money(p.net)], ['VAT', money(p.vat)], ['Total', money(p.total)]].map(function (x) { return '<div><div class="muted sm">' + esc(x[0]) + '</div><div class="b">' + esc(x[1] || '-') + '</div></div>'; }).join('') + '</div>' +
        (p.notes ? '<div class="muted sm" style="margin-top:8px">' + esc(p.notes) + '</div>' : '') +
        (p.status === 'approved' ? '<div class="muted sm" style="margin-top:10px">Approved by ' + esc(p.approvedBy || '') + ' ' + esc(WS.whenUK ? WS.whenUK(p.approvedAt) : p.approvedAt || '') + '. On Money, Bills in.' +
          (p.xeroId ? ' In Xero' + (p.xeroAttached ? ' with the invoice attached' : '') + '.' : '') + (p.xeroNote ? ' ' + esc(p.xeroNote) : '') + '</div>' + (p.xeroError ? '<div class="note bad" style="margin-top:8px">Xero: ' + esc(p.xeroError) + '</div>' : '') : '') +
        (p.status === 'rejected' ? '<div class="note" style="margin-top:10px">Rejected by ' + esc(p.rejectedBy || '') + ': ' + esc(p.rejectWhy || '') + '</div>' : '')
      : '<div class="row">' + field('puSup', 'Supplier', p.supplier, '', ' list="puSups" autocomplete="off"') + field('puNo', 'Their invoice number', p.invoiceNo) + '</div>' +
        '<datalist id="puSups">' + Object.keys(sups).sort().map(function (n) { return '<option value="' + esc(n) + '">'; }).join('') + '</datalist>' +
        '<div class="row">' + field('puDate', 'Invoice date', p.date, 'date') + field('puDue', 'Due (if it says)', p.due, 'date') +
        '<label class="f"><span class="lb">Type</span><select class="in" id="puTypeSel">' + O.opts(L.TYPES, p.type || 'Parts') + '</select></label></div>' +
        '<div class="row">' + field('puNet', 'Before VAT £', p.net, 'number', ' step="0.01" inputmode="decimal"') + field('puVat', 'VAT £', p.vat, 'number', ' step="0.01" inputmode="decimal"') + field('puTot', 'Total £', p.total, 'number', ' step="0.01" inputmode="decimal"') + '</div>' +
        '<label class="f"><span class="lb">Notes (optional)</span><input class="in" id="puNotes" value="' + esc(p.notes || '') + '" maxlength="300"></label>' +
        '<label class="inline" id="puNotDupRow" style="margin-top:8px;' + (dup ? '' : 'display:none') + '"><input type="checkbox" id="puNotDup"' + (p.notDup ? ' checked' : '') + '> I have checked: this is not a duplicate</label>' +
        '<label class="inline" id="puVatMixRow" style="margin-top:8px;' + (/^(five|part)$/.test(L.vatPart(p)) ? '' : 'display:none') + '"><input type="checkbox" id="puVatMix"' + (p.vatMix ? ' checked' : '') + '> Part of it has 20% VAT and the rest has no VAT (so it goes to Xero as two lines)</label>';
    var cfx = cfg();
    var extra = '';
    if (p.status === 'approved') {
      if (!p.xeroId && !inFlight(p) && canEdit()) extra += '<button class="btn alt" id="puUndo">Undo approval</button>';
      if (cfx.xeroBills && !p.xeroId && !inFlight(p) && canSend() && !(+p.total < 0)) extra += '<button class="btn alt" id="puXero">Send to Xero</button>';
      if ((p.lines || []).length && O.goodsIn && !bookedIn(p) && canEdit()) extra += '<button class="btn alt" id="puBook">Book parts in</button>';
      extra += '<button class="btn alt" id="puShowX">What goes to Xero</button>';
    } else if (p.status === 'rejected') {
      if (canEdit()) extra += '<button class="btn alt" id="puBack">Put back to check</button>';
    } else if (canEdit()) {
      extra += '<button class="btn alt" id="puRej">Reject</button>';
      if (p.file) extra += '<button class="btn alt" id="puAgain">Read again</button>';
      extra += '<button class="btn alt" id="puSave">Save for later</button>';
    }
    var title = (p.supplier || 'Purchase invoice') + (p.invoiceNo ? ' ' + p.invoiceNo : '');
    O.modal(title,
      '<div class="grid g2" style="gap:16px;align-items:start"><div>' + previewHtml(p) + '</div><div>' + readLine + form +
      (locked ? '' : checksHtml(c)) + linesHtml(p) + '</div></div>',
      (p.status === 'check' || p.status === 'reading') && canEdit() ? 'Approve' : '', approve, 'wide', extra);
    var md = document.querySelector('.mask .modal'); if (md) { md.style.maxWidth = '1180px'; md.style.width = '96vw'; md.dataset.pur = id; }
    fillPreview(p);
    function live() {
      var q = fromForm(get(id) || p), l2 = checksOf(q), box = $('puChecks');
      if (box) box.outerHTML = checksHtml(l2);
      var d2 = l2.filter(function (x) { return x.k === 'dup'; })[0];
      var row = $('puNotDupRow'); if (row) row.style.display = d2 ? '' : 'none';
      var mix = $('puVatMixRow'); if (mix) mix.style.display = /^(five|part)$/.test(L.vatPart(q)) ? '' : 'none';
    }
    ['puSup', 'puNo', 'puDate', 'puDue', 'puNet', 'puVat', 'puTot', 'puNotDup'].forEach(function (k) { var e = $(k); if (e) { e.addEventListener('input', live); e.addEventListener('change', live); } });
    /* net and VAT typed in: the total fills itself if it is empty */
    ['puNet', 'puVat'].forEach(function (k) {
      var e = $(k); if (e) e.addEventListener('blur', function () { var t = $('puTot'), a = $('puNet').value, b = $('puVat').value; if (t && t.value === '' && a !== '' && b !== '' && isFinite(+a) && isFinite(+b)) { t.value = r2(+a + +b).toFixed(2); live(); } });
    });
    function approve() {
      var cur = get(id); if (!cur) return;
      if (cur.status !== 'check' && cur.status !== 'reading') { WS.toast('This one has already been ' + (L.STATUS[cur.status] || cur.status).toLowerCase() + '.', 'bad'); O.closeModal(); O.render(); return; }
      var q = fromForm(cur), b = L.blocking(checksOf(q));
      if (b.length) { WS.toast(b[0].msg, 'bad'); var el = document.querySelector('[data-pck="' + b[0].k + '"]'); if (el && el.scrollIntoView) el.scrollIntoView({ block: 'center' }); return; }
      keep(cur, q);
      var sup = (WS.state.suppliers || []).filter(function (s) { return L.supKey(s.name) === L.supKey(cur.supplier); })[0];
      cur.status = 'approved'; cur.approvedBy = who(); cur.approvedAt = WS.nowStamp(); delete cur.readFrom; delete cur.readTok;
      var bill = L.billFrom(cur, sup && sup.terms);
      var bl = bills(), at0 = -1; bl.forEach(function (x, k) { if (x && x.id === bill.id) at0 = k; });
      if (at0 >= 0) bl[at0] = bill; else bl.push(bill);
      cur.billId = bill.id;
      WS.save(); O.closeModal(); O.render();
      WS.toast('Approved: ' + cur.supplier + ' ' + cur.invoiceNo + ', ' + WS.money(cur.total) + '. It is on Money, Bills in.', 'ok');
      if (cfg().xeroBills && !(+cur.total < 0)) { if (canSend()) O.purXero(cur.id); else WS.toast('Someone with Send to Xero sends it to Xero.', ''); }
    }
    function on(idb, fn) { var e = $(idb); if (e) e.onclick = fn; }
    on('puSave', function () {
      var cur = get(id); if (!cur) return;
      keep(cur, fromForm(cur));
      if (cur.status === 'reading') { cur.status = 'check'; delete cur.readFrom; delete cur.readTok; }   // typed in by a person: a read still to come leaves it alone
      WS.save(); O.closeModal(); O.render();
      WS.toast('Saved. It stays on To check.', 'ok');
    });
    on('puAgain', function () {
      var cur = get(id); if (!cur) return;
      keep(cur, fromForm(cur)); WS.save(); O.closeModal(); O.render();
      WS.toast('Reading it again...', '');
      O.purRead(id).then(function () { if (O.screen === 'purchasing' && !document.querySelector('.mask')) O.purOpen(id); });
    });
    on('puRej', function () { reject(id); });
    on('puBack', function () {
      var cur = get(id); if (!cur) return;
      cur.status = 'check'; cur.restoredBy = who(); cur.restoredAt = WS.nowStamp();
      WS.save(); O.closeModal(); O.render(); WS.toast('Back on To check.', 'ok');
    });
    on('puUndo', function () { undo(id); });
    on('puXero', function () { O.closeModal(); O.purXero(id); });
    on('puShowX', function () { showXero(id); });
    on('puBook', function () { bookIn(id); });
  };

  function reject(id) {
    O.modal('Reject this invoice?',
      '<div class="hint" style="margin-bottom:10px">It is kept, marked rejected with why, and counts for nothing. Put back to check brings it back.</div>' +
      '<label class="f"><span class="lb">Why</span><select class="in" id="prWhy">' + O.opts(['A duplicate', 'Not our invoice', 'A statement, not an invoice', 'A delivery note or quote', 'Cannot read it', 'Other']) + '</select></label>' +
      '<label class="f"><span class="lb">More (optional)</span><input class="in" id="prMore" maxlength="200"></label>',
      'Reject it', function () {
        var cur = get(id); if (!cur) return;
        cur.status = 'rejected'; cur.rejectWhy = ($('prWhy').value + ($('prMore').value.trim() ? ': ' + $('prMore').value.trim() : '')).slice(0, 240);
        cur.rejectedBy = who(); cur.rejectedAt = WS.nowStamp(); delete cur.readFrom;
        WS.save(); O.closeModal(); O.render();
        WS.toast('Rejected: ' + (cur.supplier || 'the invoice') + '. Kept on Rejected.', 'ok');
      });
  }
  function undo(id) {
    var cur = get(id); if (!cur) return;
    var b = bills().filter(function (x) { return x && x.id === cur.billId; })[0];
    if (cur.xeroId) { WS.toast('It is in Xero already: change it there.', 'bad'); return; }
    if (inFlight(cur)) { WS.toast('It is being sent to Xero right now. Wait a minute, then look again.', 'bad'); return; }
    if (b && b.paid) { WS.toast('That bill is marked paid on Bills in, so the approval stays.', 'bad'); return; }
    O.modal('Undo the approval?', '<div class="hint">It goes back on To check and comes off Money, Bills in and the VAT.</div>', 'Undo approval', function () {
      var c2 = get(id); if (!c2) return;
      if (c2.xeroId || inFlight(c2)) { O.closeModal(); WS.toast(c2.xeroId ? 'It went to Xero meanwhile: change it there.' : 'It is being sent to Xero right now. Wait a minute, then look again.', 'bad'); return; }
      WS.state.bills = bills().filter(function (x) { return !(x && x.id === c2.billId && !x.paid); });
      c2.status = 'check'; c2.undoneBy = who(); c2.undoneAt = WS.nowStamp(); delete c2.billId;
      WS.save(); O.closeModal(); O.render(); WS.toast('Approval undone. It is back on To check.', 'ok');
    });
  }
  function showXero(id) {
    var cur = get(id); if (!cur) return;
    var c = cfg(), x = L.xeroBill(cur, { account: c.account, noVatTax: c.noVatTax, status: c.status });
    O.modal('What goes to Xero',
      x.error ? '<div class="note bad">' + esc(x.error) + '</div>' :
        '<div class="hint" style="margin-bottom:10px">A bill to ' + esc(cur.supplier) + ', their invoice number ' + esc(x.bill.InvoiceNumber) + ', dated ' + esc(WS.dateUK(x.bill.Date)) + ', due ' + esc(WS.dateUK(x.bill.DueDate)) + ', as a ' + (x.bill.Status === 'DRAFT' ? 'draft' : 'approved bill') + ', with the invoice file attached.</div>' +
        '<div class="tablewrap"><table class="tbl" id="puXLines"><thead><tr><th>Line</th><th>Account</th><th>VAT</th><th class="num">Amount</th><th class="num">VAT</th></tr></thead><tbody>' +
        x.bill.LineItems.map(function (l) { return '<tr><td>' + esc(l.Description) + '</td><td>' + esc(l.AccountCode) + '</td><td>' + esc({ INPUT2: '20% (VAT on expenses)', NONE: 'No VAT', ZERORATEDINPUT: 'Zero rated', EXEMPTINPUT: 'Exempt' }[l.TaxType] || l.TaxType) + '</td><td class="num" style="white-space:nowrap">' + money(l.UnitAmount) + '</td><td class="num" style="white-space:nowrap">' + money(l.TaxAmount) + '</td></tr>'; }).join('') +
        '<tr><td colspan="3" class="b">Total</td><td class="num b" colspan="2" id="puXTot" style="white-space:nowrap">' + money(x.total) + '</td></tr></tbody></table></div>' +
        (c.xeroBills ? '' : '<div class="muted sm" style="margin-top:8px">Sending to Xero is off in Purchasing settings, so nothing has been sent.</div>'),
      '', null);
  }
  function bookIn(id) {
    var cur = get(id); if (!cur || !O.goodsIn) return;
    O.goodsIn();
    var set = function (sel, v) { var e = document.querySelector(sel); if (e && v != null && v !== '') { e.value = v; e.dispatchEvent(new Event('input', { bubbles: true })); e.dispatchEvent(new Event('change', { bubbles: true })); } };
    set('#giSup', cur.supplier); set('#giInv', cur.invoiceNo); set('#giDate', cur.date);
    var lines = (cur.lines || []).filter(function (l) { return l.desc || l.partNo; });
    lines.forEach(function (l, k) {
      if (k > 0) { var a = $('giAdd'); if (a) a.click(); }
      var rows = document.querySelectorAll('#giTbl tbody tr'), tr = rows[rows.length - 1]; if (!tr) return;
      var f = function (n, v) { var e = tr.querySelector('[data-f="' + n + '"]'); if (e && v !== '' && v != null) { e.value = v; e.dispatchEvent(new Event('input', { bubbles: true })); if (n === 'no') e.dispatchEvent(new Event('change', { bubbles: true })); } };
      f('name', l.desc); f('no', l.partNo); f('qty', L.has(l.qty) && +l.qty > 0 ? l.qty : 1);
      var each = L.has(l.unit) ? l.unit : L.has(l.net) && +l.qty > 0 ? r2(l.net / l.qty) : '';
      f('cost', each);
    });
    WS.toast('Goods in is filled in from ' + cur.supplier + ' ' + cur.invoiceNo + '. Check the markup and bins, then Book it in.', 'ok');
  }

  /* ---------------------------------------------------------------- Xero */
  O.purXero = function (id) {
    var cur = get(id); if (!cur) return Promise.resolve(false);
    var c = cfg();
    if (!c.xeroBills) { WS.toast('Sending to Xero is off in Purchasing settings.', 'bad'); return Promise.resolve(false); }
    var x = L.xeroBill(cur, { account: c.account, noVatTax: c.noVatTax, status: c.status });
    if (x.error) { cur.xeroError = x.error; WS.save(); WS.toast('Not sent to Xero: ' + x.error, 'bad'); if (O.screen === 'purchasing' && !document.querySelector('.mask')) O.render(); return Promise.resolve(false); }
    if (sending[id]) return Promise.resolve(false);
    sending[id] = 1;
    /* sending[id] is let go in every case (a finally): whatever throws below, Send to Xero comes back */
    function done() { delete sending[id]; if (O.screen === 'purchasing' && !document.querySelector('.mask')) O.render(); }
    var call = LIVE ? Promise.resolve().then(function () { return onServer(id, '"status":"approved"'); }).then(function (there) {
      if (!there) return { ok: false, reason: 'The approval has not reached the system yet (no signal?). Press Send to Xero again in a minute.' };
      return NB.sb.functions.invoke('purchasing', { body: { action: 'xero', id: id } }).then(function (r) { if (r && r.error) throw new Error('net'); return r ? r.data : null; });
    })
      : Promise.resolve({ ok: true, xeroId: 'demo-' + id, attached: true, linked: false });
    return call.then(function (d) {
      var q = get(id); if (!q) return false;
      if (d && d.ok && d.xeroId) {
        q.xeroId = d.xeroId; q.xeroStatus = d.status || c.status; q.xeroAt = WS.nowStamp(); q.xeroError = ''; q.xeroAttached = !!d.attached;
        q.xeroNote = d.linked ? 'It was already in Xero (from HubDoc or by hand): linked, not sent again.' : d.attached === false ? 'The bill is in Xero but the invoice file did not attach: Xero needs connecting again once to allow attachments (Settings, Xero: Disconnect, then Connect to Xero).' : '';
        WS.save();
        WS.toast(d.linked ? q.supplier + ' ' + q.invoiceNo + ' was already in Xero: linked, not sent twice.' : 'In Xero: ' + q.supplier + ' ' + q.invoiceNo + '.', 'ok');
      } else {
        q.xeroError = (d && d.reason) || 'Xero did not take it.'; WS.save();
        WS.toast('Not sent to Xero: ' + q.xeroError, 'bad');
      }
      return !!(d && d.ok);
    }, function () { WS.toast('No signal to reach Xero. Press Send to Xero again in a minute.', 'bad'); return false; })
      .then(function (r) { done(); return r; }, function (e) { done(); throw e; });
  };

  /* ---------------------------------------------------------------- typed in by hand (no file) */
  O.purTyped = function () {
    if (!canEdit()) return;
    var p = { id: WS.uid('pu'), status: 'check', source: 'typed', supplier: '', invoiceNo: '', date: today(), due: '', net: '', vat: '', total: '', type: 'Parts', notes: '', lines: [], at: WS.nowStamp(), by: who() };
    list().unshift(p);
    WS.save();
    O.purOpen(p.id);
  };

  /* demo: a few made up supplier invoices to look at */
  if (!LIVE && !WS.state.purchases) {
    var d0 = function (n) { return WS.day(n); };
    WS.state.purchases = [
      { id: 'pu_demo1', status: 'check', source: 'upload', file: { path: 'demo/1', name: 'AX-20391.pdf', type: 'application/pdf', size: 81234 }, supplier: 'Axlewise Parts Ltd', invoiceNo: 'AX-20391', date: d0(-3), due: d0(27), net: 286.40, vat: 57.28, total: 343.68, type: 'Parts', notes: '', lines: [{ desc: 'Air dryer cartridge', partNo: 'AD-1120', qty: 2, unit: 64.2, net: 128.4 }, { desc: 'Fuel filter', partNo: 'FF-3307', qty: 4, unit: 39.5, net: 158 }], read: { ok: true, model: 'demo' }, at: WS.nowStamp(), by: 'Demo' },
      { id: 'pu_demo2', status: 'check', source: 'email', file: { path: 'demo/2', name: 'Invoice 88190.pdf', type: 'application/pdf', size: 64000 }, supplier: 'Tread and Co Tyres', invoiceNo: 'TC/88190', date: d0(-2), due: '', net: 590, vat: 118, total: 780, type: 'Tyres', notes: '', lines: [{ desc: '385/65R22.5 trailer tyre', partNo: 'T38565', qty: 2, unit: 295, net: 590 }], read: { ok: true, model: 'demo' }, at: WS.nowStamp(), by: 'Email' },
      { id: 'pu_demo3', status: 'approved', source: 'upload', file: { path: 'demo/3', name: 'FL-5490.pdf', type: 'application/pdf', size: 51000 }, supplier: 'Fernmoor Lubricants', invoiceNo: 'FL-5490', date: d0(-9), due: d0(21), net: 636.80, vat: 127.36, total: 764.16, type: 'Oil and fluids', notes: '', lines: [], read: { ok: true, model: 'demo' }, at: WS.nowStamp(), by: 'Demo', approvedBy: 'Demo', approvedAt: WS.nowStamp(), billId: 'b_pu_demo3' },
      { id: 'pu_demo4', status: 'check', source: 'upload', file: { path: 'demo/4', name: 'AX-20391 copy.pdf', type: 'application/pdf', size: 81234 }, supplier: 'Axlewise Parts', invoiceNo: 'AX20391', date: d0(-3), due: '', net: 286.40, vat: 57.28, total: 343.68, type: 'Parts', notes: '', lines: [], read: { ok: true, model: 'demo' }, at: WS.nowStamp(), by: 'Demo' }
    ];
    if (!bills().some(function (b) { return b.id === 'b_pu_demo3'; })) bills().push(L.billFrom(WS.state.purchases[2]));
  }
})();
