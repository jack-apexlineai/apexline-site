/* Supplier bills already in Xero (HubDoc puts them there), shown on Money: Bills to pay next, Bills in, the supplier bills
   line and the VAT card. Read from Xero by the workshop's own server every hour and on Read bills now (read only, nothing
   ever goes back to Xero): each one is a 'xero_bills' record (owner and See money only, written only by the server).
   Switch on Settings, Xero: "Show bills from Xero" (on unless switched off; the owner, or See money and Send to Xero, may change it).
   No double counting:
   - a Purchasing bill already sent to Xero (the purchase has the Xero id) and the same bill read back are ONE bill;
   - a bill here (typed in, imported or from Purchasing) with the same supplier and invoice number as one in Xero is ONE
     bill, marked "also in Xero" (HubDoc put it there too);
   - a Xero bill that matches a purchase still to check in Purchasing shows once, from Xero, marked so.
   Paid in Xero = paid here. Also: Import from a Xero CSV (the fallback), with a preview and never twice.
   Loaded before money.js. */
(function () {
  var O = WS.O, esc = WS.esc;
  function r2(n) { return Math.round((+n || 0) * 100) / 100; }
  function L() { return window.PURL || null; }
  function key(s) { return String(s == null ? '' : s).toLowerCase().replace(/[^a-z0-9]/g, ''); }
  function supKey(s) { var l = L(); return l ? l.supKey(s) : key(String(s == null ? '' : s).replace(/\b(ltd|limited|plc|llp|uk|the|co|company)\b\.?/gi, ' ')); }
  function sameNo(a, b) { var l = L(); return l ? l.sameNo(a, b) : (key(a) && key(a) === key(b)); }
  function moneyMe() { if (!WS.me) return true; var u = WS.me(); return !!(u && (u.owner || (u.perms && u.perms.money))); }
  /* who may change the switch: the owner, or See money AND Send to Xero (saving settings_money needs owner or See money) */
  WS.canXeroSwitch = function () { if (!WS.me) return true; var u = WS.me(); return !!(u && (u.owner || (u.perms && u.perms.money && u.perms.xero))); };
  WS.xeroBillsOn = function () { var x = (WS.state.settings && WS.state.settings.xero) || {}; return x.bills !== false; };
  var STATUS = { DRAFT: 'draft in Xero', SUBMITTED: 'awaiting approval in Xero', AUTHORISED: 'awaiting payment in Xero', PAID: 'paid in Xero' };

  /* the bills read from Xero, for people who may see money and only while the switch is on */
  WS.xeroBillsRaw = function () {
    if (!window.NB) demoSeed();
    if (!moneyMe() || !WS.xeroBillsOn()) return [];
    return (WS.state.xero_bills || []).filter(function (x) { return x && x.id && !x.deleted; });
  };
  function view(x, note) {
    var paid = x.status === 'PAID' ? (x.paid || WS.day(0)) : '';
    return { id: 'xb_' + x.id, xeroId: x.id, supplier: x.supplier || 'Supplier in Xero', ref: x.no || x.reference || 'No ref', type: 'From Xero',
      detail: x.reference && x.reference !== x.no ? x.reference : '', date: x.date || '', due: x.due || x.date || '', net: r2(x.net), vat: r2(x.vat), total: r2(x.total),
      owed: paid ? 0 : r2(x.amountDue != null ? x.amountDue : x.total), paid: paid, fromXero: true, xeroStatus: x.status || '', currency: x.currency || 'GBP',
      note: note || '' };
  }
  function purchases() { return (WS.state.purchases || []).filter(function (p) { return p && !p.deleted && p.status !== 'rejected'; }); }
  /* which Xero bill an own bill is (by the purchase it came from, then by supplier and number) */
  function link(own, xs) {
    var byId = {}, used = {}, out = {};
    xs.forEach(function (x) { byId[x.id] = x; });
    var pById = {}; purchases().forEach(function (p) { pById[p.id] = p; });
    own.forEach(function (b) {
      var p = b.purchaseId ? pById[b.purchaseId] : null;
      if (p && p.xeroId && byId[p.xeroId] && !used[p.xeroId]) { used[p.xeroId] = 1; out[b.id] = { x: byId[p.xeroId], how: 'sent' }; }
    });
    own.forEach(function (b) {
      if (out[b.id] || !b.supplier) return;
      var sk = supKey(b.supplier);
      var x = sk && xs.filter(function (y) { return !used[y.id] && supKey(y.supplier) === sk && sameNo(y.no, b.ref); })[0];
      if (x) { used[x.id] = 1; out[b.id] = { x: x, how: 'same' }; }
    });
    return { of: out, used: used };
  }
  /* every bill, as Money shows it: own bills (with Xero's paid status where it is the same bill) and the rest from Xero */
  WS.billsAll = function () {
    var own = (WS.state.bills || []).filter(function (b) { return b && !b.deleted; });
    var xs = WS.xeroBillsRaw();
    if (!xs.length) return own;
    var m = link(own, xs), out = [];
    own.forEach(function (b) {
      var hit = m.of[b.id];
      if (!hit) { out.push(b); return; }
      var x = hit.x, v = {}; for (var k in b) if (Object.prototype.hasOwnProperty.call(b, k)) v[k] = b[k];
      v.xeroId = x.id; v.xeroStatus = x.status; v.inXero = hit.how;
      if (!b.paid && x.status === 'PAID') { v.paid = x.paid || WS.day(0); v.paidBy = 'Xero'; }
      if (!v.paid && x.amountDue != null && +x.amountDue < +b.total) v.owed = r2(x.amountDue);
      v.note = hit.how === 'sent' ? 'Sent to Xero from Purchasing' : 'Also in Xero as ' + (x.no || 'a bill') + (x.status ? ' (' + (STATUS[x.status] || x.status.toLowerCase()) + ')' : '');
      out.push(v);
    });
    var ps = purchases().filter(function (p) { return p.status === 'check' || p.status === 'reading'; });
    xs.forEach(function (x) {
      if (m.used[x.id]) return;
      var sk = supKey(x.supplier), p = sk && ps.filter(function (q) { return supKey(q.supplier) === sk && sameNo(q.invoiceNo, x.no); })[0];
      out.push(view(x, p ? 'Also in Purchasing, still to check' : ''));
    });
    return out;
  };
  /* what is still to pay on a bill (Xero knows part payments) */
  WS.billOwed = function (b) { return !b || b.paid ? 0 : r2(b.owed != null ? b.owed : b.total); };
  WS.billPill = function (b) {
    if (!b) return '';
    if (b.fromXero) return ' <span class="pill" title="Read from Xero, kept up to date every hour. Change it in Xero.">' + esc(STATUS[b.xeroStatus] || 'from Xero') + '</span>';
    if (b.inXero) return ' <span class="pill ok" title="' + esc(b.note || '') + '">also in Xero</span>';
    if (b.source === 'xero-csv') return ' <span class="pill" title="Imported from a Xero export">from a Xero file</span>';
    return '';
  };

  /* VAT card: Xero bills not already counted through Purchasing (approved or paid in Xero counted, drafts as to check) */
  O.xeroBillsVat = function (q) {
    var t = { inN: 0, inNet: 0, inVat: 0, checkN: 0, checkVat: 0 };
    var xs = WS.xeroBillsRaw(); if (!xs.length) return t;
    var all = purchases(), sent = {};
    all.forEach(function (p) { if (p.xeroId) sent[p.xeroId] = 1; });
    xs.forEach(function (x) {
      if (!x.date || x.date < q.from || x.date > q.to || (x.currency && x.currency !== 'GBP') || sent[x.id]) return;
      var sk = supKey(x.supplier);
      if (sk && all.some(function (p) { return supKey(p.supplier) === sk && sameNo(p.invoiceNo, x.no); })) return;   // counted in Purchasing already
      if (x.status === 'AUTHORISED' || x.status === 'PAID') { t.inN++; t.inNet = r2(t.inNet + (+x.net || 0)); t.inVat = r2(t.inVat + (+x.vat || 0)); }
      else { t.checkN++; t.checkVat = r2(t.checkVat + (+x.vat || 0)); }
    });
    return t;
  };

  /* ---------- Read bills now (the server reads Xero; the list arrives as records) ---------- */
  WS.readXeroBills = function () {
    if (!window.NB || !NB.sb || !NB.sb.functions) return Promise.resolve({ ok: false, reason: 'Reading from Xero works on the live system only.' });
    return NB.sb.functions.invoke('xero', { body: { action: 'bills' } }).then(function (r) {
      return (r && r.data) || { ok: false, reason: 'No answer from the Xero link.' };
    }, function () { return { ok: false, reason: 'No signal. Try again in a minute.' }; });
  };
  WS.readXeroBillsToast = function (btn, after) {
    if (btn) { btn.disabled = true; btn.textContent = 'Reading Xero...'; }
    return WS.readXeroBills().then(function (r) {
      if (btn) { btn.disabled = false; btn.textContent = 'Read bills now'; }
      if (r && r.ok && r.off) WS.toast('Bills from Xero are switched off in Settings.', 'ok');
      else if (r && r.ok) WS.toast('Bills read from Xero: ' + (r.kept || 0) + ((r.new || r.changed || r.gone) ? ' (' + [r.new ? r.new + ' new' : '', r.changed ? r.changed + ' changed' : '', r.gone ? r.gone + ' gone' : ''].filter(Boolean).join(', ') + ')' : ', nothing new') + '.', 'ok');
      else WS.toast((r && r.reason) || 'Could not read bills from Xero.', 'bad');
      if (window.NB && NB.pull) { try { NB.pull(); } catch (e) { } }
      if (after) after(r);
      return r;
    });
  };

  /* ---------- Settings: the switch (xero-live.js puts this in the Xero card) ---------- */
  var xbSt = null;   // the last Xero status the card was drawn with
  function xbStateText(on, st, kept) {
    var n = kept != null ? kept : (WS.state.xero_bills || []).filter(function (x) { return x && !x.deleted; }).length;
    var last = st && st.last_bills ? (WS.whenUK ? WS.whenUK(st.last_bills) : String(st.last_bills).slice(0, 16).replace('T', ' ')) : '';
    return on ? (st && st.connected ? n + ' bill' + (n === 1 ? '' : 's') + ' from Xero in the system' + (last ? ', last read ' + last : ', not read yet') + '.' : 'Xero is not connected, so nothing is read.') : 'Switched off: no bills are read from Xero.';
  }
  O.xeroBillsBlock = function (st) {
    var on = WS.xeroBillsOn(), can = WS.canXeroSwitch();
    xbSt = st || null;
    return '<div class="card tight" id="xbBlock" style="margin:12px 0;display:block"><div class="b" style="margin-bottom:4px">Supplier bills from Xero</div>' +
      '<div class="muted sm" style="margin-bottom:8px">The supplier bills already in Xero (from HubDoc or typed in Xero) show on Money: Bills in, Bills to pay next and the VAT card, with their due dates. ' +
      'Read only: nothing is ever changed in Xero. Read every hour, paid in Xero shows as paid here.</div>' +
      '<label class="inline" style="margin-bottom:8px"><input type="checkbox" id="xbOn"' + (on ? ' checked' : '') + (can ? '' : ' disabled') + '> <b>Show bills from Xero</b> <span class="muted sm">(saves as soon as you tick or untick it)</span></label>' +
      (can ? '' : '<div class="muted sm" style="margin-bottom:8px">Only the owner, or someone with See money and Send to Xero, can change this.</div>') +
      '<div class="muted sm" style="margin-bottom:8px" id="xbState">' + esc(xbStateText(on, st)) + '</div>' +
      (st && st.connected ? '<div class="inline" id="xbReadRow" style="gap:8px;flex-wrap:wrap' + (on ? '' : ';display:none') + '"><button class="btn alt" id="xbRead">Read bills now</button></div>' : '') + '</div>';
  };
  O.wireXeroBillsBlock = function () {
    /* the tick saves itself: a separate Save next to the card's own Save was easy to miss (untick, press the other Save, lost).
       Only this block's line changes after: the rest of the card is not redrawn, so codes typed but not saved yet stay. */
    var sv = WS.$('xbOn'), rd = WS.$('xbRead');
    function paint(kept) {
      var on = WS.xeroBillsOn(), el = WS.$('xbState'), row = WS.$('xbReadRow');
      if (el) el.textContent = xbStateText(on, xbSt, kept);
      if (row) row.style.display = on ? '' : 'none';
    }
    function done(r) {
      if (r && r.ok && !r.off) { if (xbSt) xbSt.last_bills = new Date().toISOString(); paint(r.kept || 0); }
      else paint();
    }
    if (sv && !sv.disabled) sv.onchange = function () {
      if (!WS.canXeroSwitch()) return;
      var want = !!sv.checked, x = WS.state.settings.xero = WS.state.settings.xero || {};
      if ((x.bills !== false) === want) return;
      x.bills = want;
      WS.save();
      var linked = !!(xbSt && xbSt.connected);
      WS.toast(want ? 'Bills from Xero switched on.' + (linked ? ' Reading them now.' : ' They are read once Xero is connected.') : 'Bills from Xero switched off. They no longer show on Money.', 'ok');
      paint(want ? undefined : 0);
      if (!linked) return;   // nothing to read (or empty) until Xero is connected
      var go = function () { WS.readXeroBillsToast(null, done); };
      /* the server reads the switch from the database, so wait (up to 20 seconds) until the change is there */
      var until = Date.now() + 20000, txt = '"bills":' + want;
      (function look() {
        if (!window.NB || !NB.serverHas || NB.serverHas('settings_money', '_', txt) || Date.now() > until) return go();
        Promise.resolve(NB.flush && NB.flush()).catch(function () { }).then(function () { setTimeout(look, 300); });
      })();
    };
    if (rd) rd.onclick = function () { WS.readXeroBillsToast(rd, done); };
  };

  /* ================= import from a Xero CSV (the fallback) =================
     Business > Bills to pay > Export, or the Aged Payables export. Columns matched by name, tolerant of how Xero words
     them; a supplier name on its own line (the aged payables layout) carries down. Each bill keeps the id 'bx_' + its
     supplier and number, so a second import of the same file changes nothing. */
  function csvRows(text) {
    var rows = [], row = [], cell = '', q = false, s = String(text || '').replace(/^﻿/, '');
    var sep = (function () { var first = s.split(/\r?\n/)[0] || ''; return (first.match(/;/g) || []).length > (first.match(/,/g) || []).length ? ';' : (first.indexOf('\t') >= 0 && first.indexOf(',') < 0 ? '\t' : ','); })();
    for (var i = 0; i < s.length; i++) {
      var c = s[i];
      if (q) { if (c === '"') { if (s[i + 1] === '"') { cell += '"'; i++; } else q = false; } else cell += c; continue; }
      if (c === '"') q = true;
      else if (c === sep) { row.push(cell); cell = ''; }
      else if (c === '\n' || c === '\r') { if (c === '\r' && s[i + 1] === '\n') i++; row.push(cell); rows.push(row); row = []; cell = ''; }
      else cell += c;
    }
    if (cell !== '' || row.length) { row.push(cell); rows.push(row); }
    return rows.map(function (r) { return r.map(function (x) { return String(x).trim(); }); });
  }
  var HEADS = {
    supplier: ['from', 'contact', 'contactname', 'supplier', 'suppliername', 'name', 'payee'],
    no: ['invoicenumber', 'invoiceno', 'billnumber', 'billno', 'number', 'invoice', 'reference', 'ref', 'theirref', 'supplierref', 'supplierinvoicenumber'],
    date: ['date', 'invoicedate', 'billdate', 'issuedate'],
    due: ['duedate', 'paymentduedate', 'dueon'],
    amountDue: ['due', 'amountdue', 'balance', 'balancedue', 'outstanding', 'tobepaid', 'owed'],
    paid: ['paid', 'amountpaid', 'paidamount'],
    total: ['total', 'invoicetotal', 'billtotal', 'gross', 'totalamount', 'amount', 'totalincvat', 'totalgbp'],
    vat: ['tax', 'vat', 'taxtotal', 'totaltax', 'taxamount', 'vatamount'],
    net: ['subtotal', 'net', 'netamount', 'amountexvat', 'totalexvat', 'exvat'],
    status: ['status']
  };
  function headMap(row) {
    var m = {}, keys = row.map(key);
    Object.keys(HEADS).forEach(function (f) {
      for (var j = 0; j < HEADS[f].length; j++) { var at = keys.indexOf(HEADS[f][j]); if (at >= 0 && !Object.keys(m).some(function (g) { return m[g] === at; })) { m[f] = at; return; } }
    });
    return m;
  }
  var MON = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, sept: 9, oct: 10, nov: 11, dec: 12, january: 1, february: 2, march: 3, april: 4, june: 6, july: 7, august: 8, september: 9, october: 10, november: 11, december: 12 };
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function okDate(y, m, d) { var x = new Date(Date.UTC(y, m - 1, d)); return x.getUTCFullYear() === y && x.getUTCMonth() === m - 1 && x.getUTCDate() === d ? y + '-' + pad(m) + '-' + pad(d) : ''; }
  function toDate(s) {
    s = String(s || '').trim(); if (!s) return '';
    var m = /^(\d{4})-(\d{1,2})-(\d{1,2})/.exec(s); if (m) return okDate(+m[1], +m[2], +m[3]);
    m = /^(\d{1,2})[\/.\-](\d{1,2})[\/.\-](\d{2}|\d{4})$/.exec(s); if (m) return okDate(m[3].length === 2 ? 2000 + +m[3] : +m[3], +m[2], +m[1]);   // UK: day first
    m = /^(\d{1,2})(?:st|nd|rd|th)?[\s\-]+([A-Za-z]{3,9})\.?[\s\-,]+(\d{2}|\d{4})$/.exec(s);   // 6 Dec 2026, 06-Dec-26, 6 December 2026
    if (m) { var mo = MON[m[2].toLowerCase()] || MON[m[2].toLowerCase().slice(0, 3)]; if (mo) return okDate(m[3].length === 2 ? 2000 + +m[3] : +m[3], mo, +m[1]); }
    return '';
  }
  function toAmount(s) {
    s = String(s == null ? '' : s).trim(); if (!s || s === '-') return null;
    var neg = /^\(.*\)$/.test(s) || /^-/.test(s) || /-$/.test(s);
    var t = s.replace(/[()£$€\s,]|GBP|-/gi, '');
    if (!/^\d+(\.\d+)?$/.test(t)) return null;
    return r2((neg ? -1 : 1) * parseFloat(t));
  }
  WS.parseBillsCsv = function (text) {
    var rows = csvRows(text), hi = -1, m = null;
    for (var i = 0; i < Math.min(rows.length, 25); i++) {
      var h = headMap(rows[i]), n = Object.keys(h).length;
      if (n >= 2 && (h.no != null || h.supplier != null) && (h.total != null || h.amountDue != null)) { hi = i; m = h; break; }
    }
    if (hi < 0) return { ok: false, reason: 'This does not look like a Xero bills export: no columns for the supplier or number and the amount.', bills: [], skipped: [] };
    var bills = [], skipped = [], cur = '';
    for (var r = hi + 1; r < rows.length; r++) {
      var row = rows[r], get = function (f) { return m[f] != null ? (row[m[f]] || '') : ''; };
      var filled = row.filter(function (x) { return x !== ''; });
      if (!filled.length) continue;
      if (/^total\b/i.test(filled[0]) || /^(grand )?total/i.test(row[0] || '')) continue;
      if (m.supplier == null && filled.length === 1 && toAmount(filled[0]) == null && !toDate(filled[0])) { cur = filled[0]; continue; }   // aged payables: the supplier on its own line
      var sup = m.supplier != null ? get('supplier') : cur, no = get('no'), date = toDate(get('date')), due = toDate(get('due'));
      var total = toAmount(get('total')), owe = toAmount(get('amountDue')), paidAmt = toAmount(get('paid')), vat = toAmount(get('vat')), net = toAmount(get('net'));
      var status = get('status').toLowerCase();
      if (total == null && owe != null) total = r2(owe + (paidAmt || 0));
      if (owe == null && total != null) owe = /paid/.test(status) && !/part|awaiting|unpaid/.test(status) ? 0 : r2(total - (paidAmt || 0));
      var why = !sup ? 'no supplier' : total == null ? 'no amount' : total < 0 ? 'a credit note (put it in by hand)' : !date && !due ? 'no date' : /void|deleted/.test(status) ? 'voided in Xero' : '';
      var line = r + 1;
      if (why) { skipped.push({ line: line, supplier: sup, no: no, why: why }); continue; }
      if (net == null && vat != null) net = r2(total - vat);
      if (vat == null && net != null) vat = r2(total - net);
      var noVat = vat == null;
      bills.push({ line: line, supplier: sup.slice(0, 120), ref: (no || 'No ref').slice(0, 60), date: date || due, due: due || date, total: r2(total),
        net: noVat ? r2(total) : r2(net), vat: noVat ? 0 : r2(vat), noVat: noVat, owed: r2(Math.max(0, owe)), paidUp: owe <= 0 });
    }
    return { ok: true, bills: bills, skipped: skipped, header: hi + 1 };
  };
  WS.billCsvId = function (b) { return 'bx_' + supKey(b.supplier).slice(0, 30) + '_' + (key(b.ref) && b.ref !== 'No ref' ? key(b.ref).slice(0, 30) : key(b.date + '_' + b.total).slice(0, 30)); };
  /* what an import would do: new, update or skip, each with its reason */
  WS.planBillsImport = function (parsed) {
    var own = (WS.state.bills || []).filter(function (b) { return b && !b.deleted; }), xs = WS.xeroBillsRaw(), seen = {}, plan = [];
    parsed.bills.forEach(function (b) {
      var id = WS.billCsvId(b), sk = supKey(b.supplier);
      if (seen[id]) { plan.push({ b: b, id: id, act: 'skip', why: 'twice in this file' }); return; }
      seen[id] = 1;
      var mine = own.filter(function (x) { return x.id === id; })[0];
      var other = own.filter(function (x) { return x.id !== id && x.source !== 'xero-csv' && supKey(x.supplier) === sk && b.ref !== 'No ref' && sameNo(x.ref, b.ref); })[0];
      var inX = xs.filter(function (x) { return supKey(x.supplier) === sk && b.ref !== 'No ref' && sameNo(x.no, b.ref); })[0];
      if (other) { plan.push({ b: b, id: id, act: 'skip', why: 'already on Bills in' + (other.purchaseId ? ' (from Purchasing)' : '') }); return; }
      if (inX) { plan.push({ b: b, id: id, act: 'skip', why: 'already read from Xero' }); return; }
      if (!mine) { plan.push({ b: b, id: id, act: b.paidUp ? 'skip' : 'new', why: b.paidUp ? 'already paid' : '' }); return; }
      var paidNow = b.paidUp && !mine.paid, ch = paidNow || r2(mine.total) !== b.total || mine.due !== b.due || r2(WS.billOwed(mine)) !== (b.paidUp ? 0 : b.owed) || mine.date !== b.date;
      plan.push({ b: b, id: id, act: ch ? 'update' : 'skip', why: ch ? (paidNow ? 'now paid' : 'changed') : 'already imported, no change' });
    });
    return plan;
  };
  WS.applyBillsImport = function (plan) {
    var bl = WS.state.bills || (WS.state.bills = []), n = 0, at = WS.nowStamp();
    plan.forEach(function (p) {
      if (p.act !== 'new' && p.act !== 'update') return;
      var b = p.b, cur = bl.filter(function (x) { return x && x.id === p.id; })[0];
      var rec = cur || { id: p.id, type: 'Other', detail: '', paid: '' };
      rec.supplier = b.supplier; rec.ref = b.ref; rec.date = b.date; rec.due = b.due < b.date ? b.date : b.due;
      rec.net = b.net; rec.vat = b.vat; rec.total = b.total; rec.source = 'xero-csv'; rec.importedAt = at;
      if (b.noVat) rec.noVat = true; else delete rec.noVat;
      if (b.paidUp) { if (!rec.paid) rec.paid = WS.day(0); delete rec.owed; }
      else if (b.owed < b.total) rec.owed = b.owed; else delete rec.owed;
      if (!cur) bl.push(rec);
      n++;
    });
    if (n) WS.save();
    return n;
  };
  O.importBillsCsv = function () {
    if (!moneyMe()) { WS.toast('Only people with See money can import bills.', 'bad'); return; }
    var inp = document.createElement('input'); inp.type = 'file'; inp.accept = '.csv,text/csv'; inp.style.display = 'none';
    document.body.appendChild(inp);
    inp.onchange = function () {
      var f = inp.files && inp.files[0]; inp.remove(); if (!f) return;
      if (f.size > 5 * 1024 * 1024) { WS.toast('That file is too big for a bills export.', 'bad'); return; }
      var rd = new FileReader();
      rd.onload = function () { O.previewBillsImport(String(rd.result || ''), f.name); };
      rd.onerror = function () { WS.toast('Could not open that file.', 'bad'); };
      rd.readAsText(f);
    };
    inp.click();
  };
  O.previewBillsImport = function (text, name) {
    var parsed = WS.parseBillsCsv(text);
    if (!parsed.ok) { WS.toast(parsed.reason, 'bad'); return; }
    var plan = WS.planBillsImport(parsed), add = plan.filter(function (p) { return p.act === 'new'; }), upd = plan.filter(function (p) { return p.act === 'update'; }),
      skip = plan.filter(function (p) { return p.act === 'skip'; }).concat(parsed.skipped.map(function (s) { return { b: { supplier: s.supplier, ref: s.no || '', total: null, line: s.line }, act: 'skip', why: s.why }; }));
    var noVat = add.concat(upd).filter(function (p) { return p.b.noVat; }).length;
    var line = function (p) {
      return '<tr><td>' + esc(p.b.supplier || '-') + '<div class="muted sm">' + esc(p.b.ref || '') + (p.b.line ? ' · line ' + p.b.line : '') + '</div></td>' +
        '<td class="hide-sm">' + (p.b.due ? esc(WS.dateShort(p.b.due)) : '') + '</td><td class="num">' + (p.b.total == null ? '' : WS.money(p.b.total)) + '</td>' +
        '<td>' + (p.act === 'new' ? '<span class="pill ok">add</span>' : p.act === 'update' ? '<span class="pill warn">update</span>' : '<span class="pill">skip</span>') + (p.why ? '<div class="muted sm">' + esc(p.why) + '</div>' : '') + '</td></tr>';
    };
    O.modal('Import bills from Xero',
      '<div class="muted sm" style="margin-bottom:10px">' + esc(name || 'The file') + ': ' + add.length + ' to add, ' + upd.length + ' to update, ' + skip.length + ' left out. Nothing is saved until you press Import.</div>' +
      (noVat ? '<div class="note" style="margin-bottom:10px">' + noVat + ' bill' + (noVat === 1 ? ' has' : 's have') + ' no VAT column in this file: the total is shown, the VAT is not counted on the VAT card.</div>' : '') +
      '<div class="tablewrap" style="max-height:50vh;overflow:auto"><table class="tbl fitsm" id="bxPrev"><thead><tr><th>Supplier</th><th class="hide-sm">Due</th><th class="num">Total</th><th></th></tr></thead><tbody>' +
      add.concat(upd, skip).map(line).join('') + '</tbody></table></div>',
      add.length || upd.length ? 'Import ' + (add.length + upd.length) : 'Close', function () {
        var n = WS.applyBillsImport(plan);
        O.closeModal(); O.render();
        WS.toast(n ? n + ' bill' + (n === 1 ? '' : 's') + ' imported from Xero.' : 'Nothing new to import.', 'ok');
      });
  };

  /* demo (no server): a few made up bills as if read from Xero, put in the first time they are looked for */
  function demoSeed() {
    if (window.NB || !WS.state || WS.state.xero_bills) return;
    var d = function (n) { return WS.day(n); };
    WS.state.xero_bills = [
      { id: 'xbd-1', no: 'TC/88190', supplier: 'Tread and Co Tyres', date: d(-2), due: d(28), net: 590, vat: 118, total: 708, amountDue: 708, amountPaid: 0, status: 'DRAFT', paid: '', currency: 'GBP', source: 'xero' },
      { id: 'xbd-2', no: 'FL-5490', supplier: 'Fernmoor Lubricants Ltd', date: d(-9), due: d(21), net: 636.8, vat: 127.36, total: 764.16, amountDue: 764.16, amountPaid: 0, status: 'AUTHORISED', paid: '', currency: 'GBP', source: 'xero' },
      { id: 'xbd-3', no: 'BK-1187', supplier: 'Brakeline Supplies', date: d(-35), due: d(-5), net: 412.5, vat: 82.5, total: 495, amountDue: 495, amountPaid: 0, status: 'AUTHORISED', paid: '', currency: 'GBP', source: 'xero' },
      { id: 'xbd-4', no: '20455', supplier: 'Hollin Test Centre', date: d(-12), due: d(3), net: 160, vat: 32, total: 192, amountDue: 92, amountPaid: 100, status: 'AUTHORISED', paid: '', currency: 'GBP', source: 'xero' },
      { id: 'xbd-5', no: 'WD-3302', supplier: 'Greystone Waste Disposal', date: d(-20), due: d(-6), net: 85, vat: 17, total: 102, amountDue: 0, amountPaid: 102, status: 'PAID', paid: d(-4), currency: 'GBP', source: 'xero' }
    ];
  }
  demoSeed();
})();
