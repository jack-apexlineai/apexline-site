/* Elite Fleet Repairs demo (for the recorded video, 8 Dec).
   1. The invoice in blocks, one per defect: each defect on the job card is a heading, then its labour and its parts, then
      its own total. Built from what was ticked at Pass QC, so nothing is typed twice.
   2. "In Xero": after Send to Xero, a screen showing how the invoice lands in Xero, the same lines split per defect, the
      account and VAT on each, and the job sheet attached. DEMO ONLY: nothing is sent to Xero and there is no Xero
      connection here; it says so on the screen. */
(function () {
  var esc = WS.esc, O = WS.O;
  function r2(n) { return Math.round((+n || 0) * 100) / 100; }
  function unitOf(i, p) {
    if (p.sell != null) return +p.sell;
    var rc = WS.rateFor(i.operatorId);
    return r2(p.cost * (1 + (rc.markup || 0) / 100));
  }
  /* what the defect work was, without the concern in front (the block's heading says it) */
  function workText(d, desc) {
    var s = String(desc || '');
    if (d && d.concern && s.toLowerCase().indexOf(d.concern.toLowerCase() + ':') === 0) s = s.slice(d.concern.length + 1).trim();
    return s || (d && d.fix) || 'Labour';
  }
  /* { groups: [{ d, labour: [], parts: [], total }], other: { labour, priceLines, parts } } */
  WS.invGroups = function (i) {
    var ds = i && i.defects || [], byKey = {}, groups = [];
    ds.forEach(function (d) { var g = { d: d, labour: [], parts: [], total: 0 }; byKey[d.key] = g; groups.push(g); });
    var other = { labour: [], priceLines: (i && i.priceLines) || [], parts: [] };
    function home(key) { var m = /^(work:[^:]+)/.exec(String(key || '')); return m && byKey[m[1]] || null; }
    ((i && i.labourLines) || []).forEach(function (l) { var g = home(l.key); if (g) { g.labour.push(l); g.total = r2(g.total + l.amount); } else other.labour.push(l); });
    ((i && i.parts) || []).forEach(function (p) { var g = home(p.key); if (g) { g.parts.push(p); g.total = r2(g.total + r2(unitOf(i, p) * p.qty)); } else other.parts.push(p); });
    groups = groups.filter(function (g) { return g.labour.length || g.parts.length; });
    return { groups: groups, other: other };
  };
  var R = ' style="text-align:right"';
  WS.invGroupsHtml = function (i) {
    var G = WS.invGroups(i), h = '';
    G.groups.forEach(function (g, k) {
      h += '<tr class="dfh"><td colspan="4" style="background:var(--brand-xl,#F3F6FB);border-bottom:1px solid #E4E8EF;padding-top:11px">' +
        '<b>Defect ' + (k + 1) + '. ' + esc(g.d.concern || 'Work') + '</b>' + (g.d.location ? ' <span class="muted">' + esc(g.d.location) + '</span>' : '') + '</td></tr>';
      g.labour.forEach(function (l) {
        h += '<tr><td style="padding-left:22px">' + esc(workText(g.d, l.desc)) + '<div class="muted" style="font-size:11px">Labour, ' + WS.dur(l.hours) + '</div></td>' +
          '<td' + R + '>' + WS.hrsDec(l.hours) + '</td><td' + R + '>' + WS.money(l.rate) + '</td><td' + R + '>' + WS.money(l.amount) + '</td></tr>';
      });
      g.parts.forEach(function (p) {
        var u = unitOf(i, p);
        h += '<tr><td style="padding-left:22px">' + esc(p.name) + (p.partNo ? ' <span class="muted">' + esc(p.partNo) + '</span>' : '') + '<div class="muted" style="font-size:11px">Part</div></td>' +
          '<td' + R + '>' + p.qty + '</td><td' + R + '>' + WS.money(u) + '</td><td' + R + '>' + WS.money(r2(u * p.qty)) + '</td></tr>';
      });
      h += '<tr class="dfs"><td colspan="3"' + R + '><span class="muted">Defect ' + (k + 1) + ' total</span></td><td' + R + '><b>' + WS.money(g.total) + '</b></td></tr>';
    });
    var o = G.other;
    o.labour.forEach(function (l) {
      h += '<tr><td>' + esc(l.desc) + '<div class="muted" style="font-size:11px">Labour, ' + WS.dur(l.hours) + '</div></td><td' + R + '>' + WS.hrsDec(l.hours) + '</td><td' + R + '>' + WS.money(l.rate) + '</td><td' + R + '>' + WS.money(l.amount) + '</td></tr>';
    });
    o.priceLines.forEach(function (l) {
      h += '<tr><td>' + esc(l.name) + '</td><td' + R + '>' + l.qty + '</td><td' + R + '>' + WS.money(l.price) + '</td><td' + R + '>' + WS.money(r2(l.price * l.qty)) + '</td></tr>';
    });
    o.parts.forEach(function (p) {
      var u = unitOf(i, p);
      h += '<tr><td>' + esc(p.name) + (p.partNo ? ' <span class="muted">' + esc(p.partNo) + '</span>' : '') + '</td><td' + R + '>' + p.qty + '</td><td' + R + '>' + WS.money(u) + '</td><td' + R + '>' + WS.money(r2(u * p.qty)) + '</td></tr>';
    });
    return h;
  };

  /* the invoice as it lands in Xero: one line per labour and per part, each saying which defect it is for */
  function xeroLines(i) {
    var x = WS.state.settings.xero || {}, G = WS.invGroups(i), out = [];
    var lab = (x.salesAccount || '200') + ' Labour sales', prt = (x.partsAccount || '210') + ' Parts sales', tax = '20% (VAT on Income)';
    G.groups.forEach(function (g, k) {
      var tag = 'Defect ' + (k + 1) + ': ' + (g.d.concern || 'Work') + (g.d.location ? ', ' + g.d.location : '');
      g.labour.forEach(function (l) { out.push({ n: k + 1, item: 'LABOUR', desc: tag + '. ' + workText(g.d, l.desc), qty: l.hours, unit: l.rate, acct: lab, tax: tax, amt: l.amount }); });
      g.parts.forEach(function (p) { var u = unitOf(i, p); out.push({ n: k + 1, item: p.partNo || 'PART', desc: tag + '. ' + p.name, qty: p.qty, unit: u, acct: prt, tax: tax, amt: r2(u * p.qty) }); });
    });
    G.other.labour.forEach(function (l) { out.push({ item: 'LABOUR', desc: l.desc, qty: l.hours, unit: l.rate, acct: lab, tax: tax, amt: l.amount }); });
    G.other.priceLines.forEach(function (l) { out.push({ item: l.sundries ? 'SUNDRIES' : 'SERVICE', desc: l.name, qty: l.qty, unit: l.price, acct: (l.xeroCode || x.salesAccount || '200') + ' Labour sales', tax: tax, amt: r2(l.price * l.qty) }); });
    G.other.parts.forEach(function (p) { var u = unitOf(i, p); out.push({ item: p.partNo || 'PART', desc: p.name, qty: p.qty, unit: u, acct: prt, tax: tax, amt: r2(u * p.qty) }); });
    return out;
  }
  var CLIP = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 11.5l-8.6 8.6a5.5 5.5 0 0 1-7.8-7.8l8.6-8.6a3.7 3.7 0 0 1 5.2 5.2l-8.6 8.6a1.8 1.8 0 0 1-2.6-2.6l8-8"/></svg>';
  var SHADE = ['#EEF4FF', '#F2FAF4', '#FFF7EC', '#F7F0FF', '#EFFAFA', '#FFF0F4'];
  O.xeroLanded = function (id) {
    var i = WS.invoice(id); if (!i) return;
    var o = WS.operator(i.operatorId) || {}, v = WS.vehicle(i.vehicleId) || {}, j = WS.job(i.jobId) || {};
    var L = xeroLines(i), TH = 'style="text-align:left;font-size:11px;text-transform:uppercase;letter-spacing:.04em;color:#5f6b7a;padding:8px 6px;border-bottom:1px solid #dfe3e8;white-space:nowrap"';
    var body = '<div class="xl-demo" role="note" style="margin-bottom:14px;padding:10px 12px;border-radius:10px;background:#fff4e5;border:1px solid #f0b35a;color:#7a4b00;font-size:13px">' +
      '<b>Demo only.</b> Nothing was sent to Xero, and this demo has no Xero connection. This shows how the invoice lands in Xero, line for line.</div>' +
      '<div id="xlBox" style="border:1px solid #dfe3e8;border-radius:12px;overflow:hidden;background:#fff;color:#1b2433">' +
      '<div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;padding:12px 16px;background:#f6f8fa;border-bottom:1px solid #dfe3e8">' +
      '<span style="font-weight:800;font-size:15px">Xero</span><span class="muted sm">Sales &rsaquo; Invoices &rsaquo; ' + esc(i.no) + '</span>' +
      '<span class="pill ok" id="xlStatus" style="margin-left:auto">Awaiting payment</span></div>' +
      '<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:12px;padding:14px 16px;font-size:13px">' +
      '<div><div class="muted sm">To</div><b>' + esc(o.name || '') + '</b></div>' +
      '<div><div class="muted sm">Date</div><b>' + WS.dateUK(i.date) + '</b></div>' +
      '<div><div class="muted sm">Due date</div><b>' + WS.dateUK(i.due) + '</b></div>' +
      '<div><div class="muted sm">Invoice number</div><b>' + esc(i.no) + '</b></div>' +
      '<div><div class="muted sm">Reference</div><b>' + esc([j.no, v.reg].filter(Boolean).join(' · ')) + '</b></div>' +
      '<div><div class="muted sm">Amounts are</div><b>Tax exclusive</b></div></div>' +
      '<div style="overflow-x:auto"><table id="xlLines" style="width:100%;border-collapse:collapse;font-size:12.5px;min-width:720px"><thead><tr>' +
      '<th ' + TH + '>Item</th><th ' + TH + '>Description</th><th ' + TH.replace('left', 'right') + '>Qty</th><th ' + TH.replace('left', 'right') + '>Price</th><th ' + TH + '>Account</th><th ' + TH + '>Tax rate</th><th ' + TH.replace('left', 'right') + '>Amount GBP</th></tr></thead><tbody>' +
      L.map(function (l) {
        var bg = l.n ? SHADE[(l.n - 1) % SHADE.length] : '#fff';
        var td = 'padding:8px 6px;border-bottom:1px solid #eef1f4;', nw = td + 'white-space:nowrap;';
        return '<tr data-xl="' + (l.n || 0) + '" style="background:' + bg + '"><td style="' + nw + 'font-weight:600;font-size:11.5px">' + esc(l.item) + '</td>' +
          '<td style="' + td + '">' + esc(l.desc) + '</td>' +
          '<td style="' + nw + 'text-align:right">' + esc(l.item === 'LABOUR' && WS.hrsDec ? WS.hrsDec(l.qty) : l.qty) + '</td>' +
          '<td style="' + nw + 'text-align:right">' + (+l.unit).toFixed(2) + '</td>' +
          '<td style="' + nw + '">' + esc(l.acct) + '</td>' +
          '<td style="' + nw + 'font-size:11.5px">' + esc(l.tax) + '</td>' +
          '<td style="' + nw + 'text-align:right">' + (+l.amt).toFixed(2) + '</td></tr>';
      }).join('') + '</tbody></table></div>' +
      '<div style="display:flex;gap:16px;flex-wrap:wrap;align-items:flex-start;padding:14px 16px">' +
      '<div style="flex:1 1 240px"><div class="muted sm" style="margin-bottom:6px">Files</div>' +
      '<span id="xlFile" style="display:inline-flex;align-items:center;gap:6px;padding:6px 10px;border:1px solid #dfe3e8;border-radius:999px;font-size:12.5px;margin:0 6px 6px 0">' + CLIP + 'Job sheet ' + esc(j.no || '') + '.pdf</span>' +
      '<span style="display:inline-flex;align-items:center;gap:6px;padding:6px 10px;border:1px solid #dfe3e8;border-radius:999px;font-size:12.5px;margin:0 6px 6px 0">' + CLIP + esc(i.no) + '.pdf</span></div>' +
      '<div style="width:260px;font-size:13px">' +
      (i.discount ? '<div style="display:flex;justify-content:space-between;padding:4px 0"><span>Discount</span><span>-' + (+i.discount).toFixed(2) + '</span></div>' : '') +
      '<div style="display:flex;justify-content:space-between;padding:4px 0"><span>Subtotal</span><span>' + (+i.net).toFixed(2) + '</span></div>' +
      '<div style="display:flex;justify-content:space-between;padding:4px 0"><span>Total VAT 20%</span><span>' + (+i.vat).toFixed(2) + '</span></div>' +
      '<div style="display:flex;justify-content:space-between;padding:8px 0 0;margin-top:4px;border-top:2px solid #1b2433;font-weight:800;font-size:15px"><span>Total</span><span id="xlTotal">' + (+i.total).toFixed(2) + '</span></div></div></div></div>' +
      '<div class="muted sm" style="margin-top:10px">' + WS.invGroups(i).groups.length + ' defects, ' + L.length + ' lines, the same as the invoice. Back in the workshop system the invoice now shows <span class="pill ok">In Xero</span>.</div>';
    O.modal('In Xero: ' + i.no, body, null, null, 'wide', '<button class="btn alt" id="xlInv">Back to the invoice</button>');
    var b = document.getElementById('xlInv');
    if (b) b.onclick = function () { O.closeModal(); O.invoiceView(i.id); };
  };
})();
