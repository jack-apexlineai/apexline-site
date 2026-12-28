/* Noble live: the price list with customer prices, aged debt for credit control, and profit per fitter.
   Loaded after money.js and before office3.js (which boots the office). */
(function () {
  var $ = WS.$, esc = WS.esc, O = WS.O;
  var pill = O.pill, stat = O.stat, head = O.head, empty = O.empty;
  function r2(n) { return Math.round((+n || 0) * 100) / 100; }
  function n(k, one, many) { return k + ' ' + (k === 1 ? one : many); }
  function me() { return (WS.me && WS.me()) || {}; }
  WS.can = function (p) { var u = me(); return !!(u.owner || (u.perms && u.perms[p])); };

  /* ============================ registration lookup ============================
     Only real details: what is already on the vehicle in this system. The DVLA and DVSA lookups
     switch on when the workshop's own link is set up, never sample details. */
  WS.regLookup = function (input) {
    var reg = WS.normReg(input);
    if (reg.length < 2) return null;
    var key = reg.replace(/\s/g, '');
    var v = WS.state.vehicles.filter(function (x) { return String(x.reg).replace(/\s/g, '') === key; })[0];
    // their own number works too: a trailer found by its fleet or chassis number (Lily, 3 Dec 13:06: "ALL12", "78856X")
    if (!v) v = WS.state.vehicles.filter(function (x) {
      var f = String(x.fleetNo || '').replace(/\s/g, '').toUpperCase(), c = String(x.vin || '').replace(/\s/g, '').toUpperCase();
      return (f && f === key) || (c && c === key);
    })[0];
    if (!v) return { reg: reg, inFleet: false, unknown: true, vehicle: null, make: '', model: '', year: '', weight: 0, operator: null, nextPmi: '' };
    return { reg: v.reg, inFleet: true, vehicle: v, make: v.make || '', model: v.model || '', year: v.year || '',
      colour: v.colour || '', first: v.firstReg ? WS.dateUK(v.firstReg) : '', fuel: v.fuel || '', weight: v.weightKg || 0,
      testDue: v.annualTest || '', operator: WS.operator(v.operatorId), nextPmi: v.nextPmi || '' };
  };
  WS.regLookupHtml = function (r) {
    var row = function (k, val) { return val ? '<div class="rl-k">' + esc(k) + '</div><div class="rl-v">' + esc(val) + '</div>' : ''; };
    if (!r.inFleet) return '<div class="reglook" data-reg="' + esc(r.reg) + '"><div class="rl-h"><span class="rl-plate">' + esc(r.reg) + '</span>' +
      '<div style="min-width:0"><b>Not in your fleet yet</b><div class="muted sm">Add it below, then put its model and inspection dates in on Vehicles.</div></div></div></div>';
    return '<div class="reglook" data-reg="' + esc(r.reg) + '"><div class="rl-h"><span class="rl-plate">' + esc(r.reg) + '</span>' +
      '<div style="min-width:0"><b>' + esc((r.make + ' ' + r.model).trim()) + '</b><div class="muted sm">Already in your fleet' + (r.operator ? ', ' + esc(r.operator.name) : '') + '</div></div></div>' +
      '<div class="rl-g">' + row('Colour', r.colour) + row('First registered', r.first) + row('Fuel', r.fuel) +
      row('Gross weight', r.weight ? r.weight.toLocaleString('en-GB') + ' kg' : '') + row('Annual test', r.testDue ? WS.dateUK(r.testDue) : '') +
      row('Next PMI', r.nextPmi ? WS.dateUK(r.nextPmi) : '') + '</div></div>';
  };

  /* ============================ price list ============================ */
  function prices() { return WS.state.prices || (WS.state.prices = []); }
  function custPrices() { return WS.state.customer_prices || (WS.state.customer_prices = []); }
  WS.priceItem = function (id) { return prices().filter(function (p) { return p.id === id; })[0] || null; };
  /* the price this customer pays: their own price if they have one, else the price list */
  WS.priceFor = function (priceId, operatorId) {
    var own = custPrices().filter(function (c) { return c.priceId === priceId && c.operatorId === operatorId; })[0];
    var p = WS.priceItem(priceId);
    if (own) return { price: +own.price, own: true, item: p };
    return { price: p ? +p.price : 0, own: false, item: p };
  };
  function unitTxt(u) { return u && u !== 'each' ? ' per ' + u : ''; }
  function sections() {
    var out = [], seen = {};
    prices().forEach(function (p) { if (!seen[p.section]) { seen[p.section] = 1; out.push(p.section); } });
    return out;
  }

  /* job card: add a line from the price list at this customer's price */
  O.addPriceLine = function (j, after) {
    var opts = sections().map(function (s) {
      return '<optgroup label="' + esc(s) + '">' + prices().filter(function (p) { return p.section === s && p.price != null; }).map(function (p) {
        var pr = WS.priceFor(p.id, j.operatorId);
        return '<option value="' + esc(p.id) + '">' + esc(p.name) + ', ' + WS.money(pr.price) + unitTxt(p.unit) + (pr.own ? ' (their price)' : '') + '</option>';
      }).join('') + '</optgroup>';
    }).join('');
    O.modal('Add from the price list',
      '<label class="f"><span class="lb">Item</span><select class="in" id="plItem">' + opts + '</select></label>' +
      '<div class="row"><label class="f"><span class="lb">Quantity</span><input class="in" id="plQty" type="number" min="0.25" step="0.25" value="1"></label>' +
      '<label class="f"><span class="lb">Price each £</span><input class="in" id="plPrice" type="number" min="0" step="0.01"></label></div>' +
      '<div class="hint" id="plHint"></div>',
      'Add', function () {
        var p = WS.priceItem($('plItem').value), qty = parseFloat($('plQty').value), price = parseFloat($('plPrice').value);
        if (!p) return;
        if (!(qty > 0)) { WS.toast('Put in a quantity.', 'bad'); return; }
        if (WS.unitQty && WS.unitQty(p.unit).whole && Math.round(qty) !== qty) { WS.toast(p.name + ' is counted in whole ' + (/axle/i.test(p.unit || '') ? 'axles' : 'numbers') + ', not ' + qty + '.', 'bad'); return; }   // 21 Dec: never a 0.5 brake test
        if (!(price >= 0)) { WS.toast('Put in a price.', 'bad'); return; }
        var pr = WS.priceFor(p.id, j.operatorId);
        j.priceLines = j.priceLines || [];
        j.priceLines.push({ id: WS.uid('pl'), priceId: p.id, name: p.section + ': ' + p.name, qty: qty, price: r2(price), own: pr.own, listPrice: pr.price });
        WS.audit(j, me().first || 'Office', 'Added ' + p.section + ': ' + p.name + ' at ' + WS.money(price) + (qty !== 1 ? ' x ' + qty : ''));
        WS.save();
        WS.toast('Added to the job card.', 'ok');
        if (after) after();
      });
    function fill() {
      var p = WS.priceItem($('plItem').value); if (!p) return;
      var pr = WS.priceFor(p.id, j.operatorId);
      $('plPrice').value = pr.price;
      $('plHint').textContent = pr.own ? 'This customer has their own price for this. The price list says ' + WS.money(p.price) + '.' :
        (p.note ? p.note : 'Price list price. You can change it for this job.');
    }
    $('plItem').onchange = fill; fill();
  };

  /* the Xero account code for a price list line on a job or invoice: the item's own code, else blank (the labour code is used) */
  WS.xeroCodeFor = function (l) { var p = l && l.priceId && WS.priceItem ? WS.priceItem(l.priceId) : null; return (l && l.xeroCode) || (p && p.xeroCode) || ''; };
  O.priceListScreen = function () {
    var canEdit = WS.can('prices') || WS.can('money');
    var ops = WS.state.operators.slice().sort(function (a, b) { return a.name.localeCompare(b.name); });
    var byOp = {};
    custPrices().forEach(function (c) { (byOp[c.operatorId] = byOp[c.operatorId] || []).push(c); });
    return head('Price list', 'Your prices, before VAT. A customer with their own price gets that one on their job cards and invoices.',
      canEdit ? '<button class="btn sm" id="plAdd">Add an item</button>' : '') +
      sections().map(function (s) {
        return '<div class="card"><div class="ch"><h2>' + esc(s) + '</h2></div><div class="tablewrap"><table class="tbl"><thead><tr><th>Item</th><th class="num">Price</th><th class="hide-sm">Customers on their own price</th>' + (canEdit ? '<th></th>' : '') + '</tr></thead><tbody>' +
          prices().filter(function (p) { return p.section === s; }).map(function (p) {
            var own = custPrices().filter(function (c) { return c.priceId === p.id; });
            return '<tr><td class="b">' + esc(p.name) + (p.note ? '<div class="muted sm">' + esc(p.note) + '</div>' : '') + (p.xeroCode ? '<div class="muted sm">Xero code ' + esc(p.xeroCode) + '</div>' : '') + '</td>' +
              '<td class="num b">' + (p.price == null ? 'POA' : WS.money(p.price) + '<span class="muted sm">' + esc(unitTxt(p.unit)) + '</span>') + '</td>' +
              '<td class="hide-sm">' + (own.length ? own.map(function (c) { var o = WS.operator(c.operatorId); return esc((o ? o.name : '?') + ' ' + WS.money(c.price)); }).join('<br>') : '<span class="muted">-</span>') + '</td>' +
              (canEdit ? '<td class="num"><button class="btn alt sm" data-pledit="' + esc(p.id) + '">Edit</button> <button class="btn alt sm" data-plown="' + esc(p.id) + '">Customer price</button></td>' : '') + '</tr>';
          }).join('') + '</tbody></table></div></div>';
      }).join('') +
      '<div class="card"><div class="ch"><h2>Customers on their own prices</h2></div>' +
      (Object.keys(byOp).length ? '<div class="tablewrap"><table class="tbl"><thead><tr><th>Customer</th><th>Item</th><th class="num">Their price</th><th class="num">Price list</th>' + (canEdit ? '<th></th>' : '') + '</tr></thead><tbody>' +
        ops.filter(function (o) { return byOp[o.id]; }).map(function (o) {
          return byOp[o.id].map(function (c) {
            var p = WS.priceItem(c.priceId) || {};
            return '<tr><td class="b">' + esc(o.name) + '</td><td>' + esc((p.section || '') + ': ' + (p.name || '')) + '</td><td class="num b">' + WS.money(c.price) + '</td>' +
              '<td class="num muted">' + (p.price != null ? WS.money(p.price) : '') + '</td>' +
              (canEdit ? '<td class="num"><button class="btn alt sm" data-cpdel="' + esc(c.id) + '">Remove</button></td>' : '') + '</tr>';
          }).join('');
        }).join('') + '</tbody></table></div>' : empty('Nobody is on their own prices yet. Press Customer price next to an item to set one.')) + '</div>';
  };

  O.wirePriceList = function () {
    var ops = WS.state.operators.slice().sort(function (a, b) { return a.name.localeCompare(b.name); });
    function editItem(p) {
      var isNew = !p;
      p = p || { id: WS.uid('pr'), section: sections()[0] || 'Other services', name: '', price: 0, unit: 'each', note: '', vat: true };
      O.modal(isNew ? 'Add an item' : 'Edit ' + p.name,
        '<label class="f"><span class="lb">Section</span><input class="in" id="peSec" list="peSecs" value="' + esc(p.section) + '"><datalist id="peSecs">' + sections().map(function (s) { return '<option value="' + esc(s) + '">'; }).join('') + '</datalist></label>' +
        '<label class="f"><span class="lb">Item</span><input class="in" id="peName" value="' + esc(p.name) + '"></label>' +
        '<div class="row"><label class="f"><span class="lb">Price £ (blank for POA)</span><input class="in" id="pePrice" type="number" step="0.01" min="0" value="' + (p.price == null ? '' : p.price) + '"></label>' +
        '<label class="f"><span class="lb">Per</span><select class="in" id="peUnit">' + ['each', 'hour', 'axle', 'litre', 'mile'].map(function (u) { return '<option' + (u === p.unit ? ' selected' : '') + '>' + u + '</option>'; }).join('') + '</select></label></div>' +
        '<label class="f"><span class="lb">Note</span><input class="in" id="peNote" value="' + esc(p.note || '') + '"></label>' +
        '<label class="f"><span class="lb">Xero account code <span class="muted sm">(optional: blank uses the labour code)</span></span><input class="in" id="peXero" maxlength="10" autocomplete="off" spellcheck="false" placeholder="like 210" value="' + esc(p.xeroCode || '') + '"></label>',
        'Save', function () {
          var nm = $('peName').value.trim(), sec = $('peSec').value.trim(), pv = $('pePrice').value.trim();
          if (!nm || !sec) { WS.toast('Put in the section and the item.', 'bad'); return; }
          if (!isNew && nm === p.name && sec === p.section && (pv === '' ? p.price == null : r2(parseFloat(pv)) === p.price) && $('peUnit').value === p.unit && $('peNote').value.trim() === (p.note || '') && $('peXero').value.trim() === (p.xeroCode || '')) { O.closeModal(); WS.toast('Nothing changed.', 'ok'); return; }   // Save with nothing changed writes nothing (a POA price stays exactly as it was)
          var was = p.price;
          p.name = nm; p.section = sec; p.price = pv === '' ? null : r2(parseFloat(pv)); p.unit = $('peUnit').value; p.note = $('peNote').value.trim();
          var xc = $('peXero').value.trim(); if (xc) p.xeroCode = xc; else delete p.xeroCode;   // its own line in Xero, so income shows per service
          p.changedBy = WS.ME; p.changedAt = WS.nowStamp();
          if (isNew) prices().push(p);
          else if (was !== p.price) { p.history = (p.history || []).concat([{ at: WS.nowStamp(), by: WS.ME, from: was, to: p.price }]); }
          WS.save(); O.closeModal(); O.render(); WS.toast('Price list saved.', 'ok');
        });
    }
    if ($('plAdd')) $('plAdd').onclick = function () { editItem(null); };
    document.querySelectorAll('[data-pledit]').forEach(function (b) { b.onclick = function () { editItem(WS.priceItem(b.dataset.pledit)); }; });
    document.querySelectorAll('[data-plown]').forEach(function (b) {
      b.onclick = function () {
        var p = WS.priceItem(b.dataset.plown);
        O.modal('Customer price: ' + p.name,
          '<label class="f"><span class="lb">Customer</span><select class="in" id="cpOp">' + ops.map(function (o) { return '<option value="' + esc(o.id) + '">' + esc(o.name) + '</option>'; }).join('') + '</select></label>' +
          '<label class="f"><span class="lb">Their price £</span><input class="in" id="cpPrice" type="number" step="0.01" min="0" value="' + (p.price || '') + '"></label>' +
          '<div class="hint">Price list: ' + (p.price == null ? 'POA' : WS.money(p.price)) + unitTxt(p.unit) + '. Their price is used on their job cards and invoices from now on.</div>',
          'Save', function () {
            var oid = $('cpOp').value, pr = parseFloat($('cpPrice').value);
            if (!(pr >= 0)) { WS.toast('Put in their price.', 'bad'); return; }
            var cur = custPrices().filter(function (c) { return c.priceId === p.id && c.operatorId === oid; })[0];
            if (cur) { cur.history = (cur.history || []).concat([{ at: WS.nowStamp(), by: WS.ME, from: cur.price, to: r2(pr) }]); cur.price = r2(pr); }
            else custPrices().push({ id: WS.uid('cp'), priceId: p.id, operatorId: oid, price: r2(pr), addedBy: WS.ME, addedAt: WS.nowStamp() });
            WS.save(); O.closeModal(); O.render(); WS.toast('Saved.', 'ok');
          });
      };
    });
    document.querySelectorAll('[data-cpdel]').forEach(function (b) {
      b.onclick = function () {
        var i = custPrices().map(function (c) { return c.id; }).indexOf(b.dataset.cpdel);
        if (i < 0 || !confirm('Take this customer off their own price? They go back to the price list.')) return;
        custPrices().splice(i, 1); WS.save(); O.render();
      };
    });
  };

  /* ============================ aged debt (credit control) ============================ */
  O.agedDebtCard = function () {
    var T = WS.day(0), rows = {}, list = [];
    var bands = [['Not due', -1e9, 0], ['1 to 30', 1, 30], ['31 to 60', 31, 60], ['61 to 90', 61, 90], ['Over 90', 91, 1e9]];
    WS.state.invoices.filter(function (i) { return !i.paid; }).concat((WS.xeroOwed ? WS.xeroOwed() : [])).forEach(function (i) {   // with what is unpaid in Xero
      var k = i.operatorId || (i.fromXero ? 'xero:' + String(i.contactName).toLowerCase() : ''), d = WS.daysBetween(i.due || i.date, T);
      if (!rows[k]) { rows[k] = { op: WS.operator(i.operatorId), name: i.fromXero && !i.operatorId ? i.contactName : '', b: [0, 0, 0, 0, 0], tot: 0 }; list.push(rows[k]); }
      var owed = r2((+i.total || 0) - (+i.paidPart || 0));
      bands.forEach(function (b, ix) { if (d >= b[1] && d <= b[2]) rows[k].b[ix] += owed; });
      rows[k].tot += owed;
    });
    list.sort(function (a, b) { return (b.b[4] - a.b[4]) || (b.b[3] - a.b[3]) || (b.tot - a.tot); });
    var tot = [0, 0, 0, 0, 0]; list.forEach(function (r) { r.b.forEach(function (v, i) { tot[i] += v; }); });
    return '<div class="card m1"><div class="ch"><h2>Aged debt</h2><div class="sp"><button class="btn alt sm" id="adCsv">Download</button></div></div>' +
      (list.length ? '<div class="tablewrap"><table class="tbl fitsm" id="adTbl"><thead><tr><th>Customer</th>' + bands.map(function (b) { return '<th class="num">' + b[0] + '</th>'; }).join('') +
        '<th class="num">Total</th><th class="num hide-sm">Credit limit</th></tr></thead><tbody>' +
        list.map(function (r) {
          var lim = r.op && r.op.creditLimit ? +r.op.creditLimit : 0;
          return '<tr><td class="b">' + esc(r.op ? r.op.name : r.name || 'No customer') + (r.name ? ' ' + pill('not matched', 'warn') : '') + (r.op && r.op.onStop ? ' ' + pill('On stop', 'bad') : '') + '</td>' +
            r.b.map(function (v, i) { return '<td class="num"' + (v && i >= 3 ? ' style="color:var(--bad);font-weight:700"' : '') + '>' + (v ? WS.money(v) : '-') + '</td>'; }).join('') +
            '<td class="num b">' + WS.money(r.tot) + '</td><td class="num hide-sm">' + (lim ? WS.money0(lim) + (r.tot > lim ? ' ' + pill('over', 'bad') : '') : '-') + '</td></tr>';
        }).join('') +
        '<tr class="b"><td>Total</td>' + tot.map(function (v) { return '<td class="num">' + WS.money(v) + '</td>'; }).join('') + '<td class="num">' + WS.money(tot.reduce(function (a, b) { return a + b; }, 0)) + '</td><td class="hide-sm"></td></tr>' +
        '</tbody></table></div>' : empty('Nothing owed. Unpaid invoices from Truckfile land here once they are imported.')) + '</div>';
  };
  O.wireAgedDebt = function () {
    var b = $('adCsv');
    if (!b) return;
    b.onclick = function () {
      var rows = [['Customer', 'Not due', '1 to 30', '31 to 60', '61 to 90', 'Over 90', 'Total']];
      document.querySelectorAll('#adTbl tbody tr').forEach(function (tr) {
        rows.push(Array.prototype.map.call(tr.children, function (td) { return td.textContent.replace(/On stop|over/g, '').trim(); }).slice(0, 7));
      });
      WS.download('aged-debt-' + WS.day(0) + '.csv', WS.csv(rows));
    };
  };

  /* ============================ profit per fitter ============================
     For each fitter, by the day the work was clocked (today, a week, a month or any dates):
       labour billed = their clocked hours on each job at that job's labour rate (fixed price items count here,
                       the customer's discount comes off), from the invoice once there is one, else from the job card
       parts margin  = parts sold on their jobs less the parts at cost, split by clocked hours like the labour
       pay           = their basic pay off the clock (day or hourly rate, as in Fitter pay), overtime and extras
                       added in Fitter pay; where none was added, hours past the overtime threshold at their overtime rate
       profit        = labour billed + parts margin - pay. Overheads (rent, tools) are not in it.
     Shared jobs are split by clocked hours. A fitter with no pay rate shows "Add pay rate", never a made up number.
     Only people with See money see it. */
  O.profitPeriod = O.profitPeriod || 'week';
  function canSee() { return WS.can('money'); }
  function periodDates(kind) {
    var T = WS.day(0), d = WS.parse(T), from = T, to = T;
    if (kind === 'week' || kind === 'lastweek') {
      var dow = (d.getDay() + 6) % 7; from = WS.day(-dow - (kind === 'lastweek' ? 7 : 0)); to = WS.day(-dow - (kind === 'lastweek' ? 7 : 0) + 6);
    } else if (kind === 'month' || kind === 'lastmonth') {
      var m = new Date(d.getFullYear(), d.getMonth() - (kind === 'lastmonth' ? 1 : 0), 1);
      var e = new Date(m.getFullYear(), m.getMonth() + 1, 0);
      from = WS.iso(m); to = WS.iso(e);
    } else if (kind === 'yesterday') { from = to = WS.day(-1); }
    else if (kind === 'custom') { from = O.profitFrom || T; to = O.profitTo || T; if (from > to) { var t0 = from; from = to; to = t0; } }
    return { from: from, to: to };
  }
  function span(c) { var s = new Date(c.start).getTime(), e = c.end ? new Date(c.end).getTime() : Date.now(); return e > s ? (e - s) / 3600000 : 0; }
  function partsCost(list) { return (list || []).reduce(function (s, p) { return s + (+p.cost || 0) * (+p.qty || 0); }, 0); }
  /* what a job brings in, before it is split between the fitters */
  function jobMoney(j) {
    var inv = j.invoiceId && WS.invoice(j.invoiceId), src;
    if (inv) src = { labour: +inv.labour || 0, fixed: +inv.fixedNet || 0, partsNet: +inv.partsNet || 0, discount: +inv.discount || 0, parts: inv.parts || j.parts };
    else { var q = WS.quoteJob(j); src = { labour: q.labour || 0, fixed: q.fixedNet || 0, partsNet: q.partsNet || 0, discount: q.discount || 0, parts: j.parts }; }
    var gross = src.labour + src.fixed + src.partsNet, k = gross > 0 ? (gross - src.discount) / gross : 1;
    return { labour: (src.labour + src.fixed) * k, parts: src.partsNet * k - partsCost(src.parts), invoiced: !!inv };
  }
  function days(from, to) { var out = []; for (var d = from; d <= to && out.length < 400; d = WS.isoAdd(d, 1)) out.push(d); return out; }
  function hasRate(f) { return +f.payRate > 0 || !!f.ownerUnpaid; }   // the owner on the tools counts at no pay cost

  O.profitData = function (kind) {
    var p = periodDates(kind), st = WS.state, set = st.settings, F = set.fitters, D = days(p.from, p.to);
    var rows = {};
    F.forEach(function (f) { rows[f.id] = { f: f, hours: 0, labour: 0, parts: 0, notInv: 0, jobs: {}, over: 0, basic: 0, ot: 0, extras: 0, entered: false, day: {} }; });
    function dayRow(r, d) { return r.day[d] || (r.day[d] = { labour: 0, parts: 0, pay: 0 }); }
    /* the money, by the day each fitter clocked the work */
    st.jobs.forEach(function (j) {
      if (j.clinic) return;   // a clinic invoice's job: its money comes from the clinic days below
      var cl = j.clockOns || [], tot = cl.reduce(function (s, c) { return s + span(c); }, 0), m = null;
      function add(fid, d, share) {
        var r = rows[fid]; if (!r || share <= 0) return;
        m = m || jobMoney(j);
        var lab = m.labour * share, pts = m.parts * share, dr = dayRow(r, d);
        r.labour += lab; r.parts += pts; dr.labour += lab; dr.parts += pts; r.jobs[j.id] = 1;
        if (!m.invoiced) r.notInv += lab + pts;
      }
      if (tot > 0) cl.forEach(function (c) {
        var d = String(c.start).slice(0, 10); if (d < p.from || d > p.to) return;
        var h = span(c); if (rows[c.fitterId]) rows[c.fitterId].hours += h;
        add(c.fitterId, d, h / tot);
      });
      else if ((j.status === 'done' || j.status === 'qc') && j.fitterId && j.date >= p.from && j.date <= p.to) add(j.fitterId, j.date, 1);
    });
    /* clinic time (6 Dec): billable, by the day it was worked: the clinic invoice's lines once raised, else the hours at the
       customer's rate (not invoiced yet) */
    if (WS.clinicByFitterDay) {
      var cd = WS.clinicByFitterDay(p.from, p.to);
      Object.keys(cd).forEach(function (fid) {
        var r = rows[fid]; if (!r) return;
        Object.keys(cd[fid]).forEach(function (d) { var c = cd[fid][d], dr = dayRow(r, d); r.hours += c.worked; r.labour += c.money; dr.labour += c.money; r.notInv += c.notInv; if (c.money > 0) r.jobs['clinic|' + d] = 1; });
      });
    }
    /* the pay: basic off the clock a day at a time, exactly as Fitter pay works it out */
    var many = D.length > 62;
    (many ? [[p.from, p.to]] : D.map(function (d) { return [d, d]; })).forEach(function (rg) {
      var fp = WS.fitterPay(rg[0], rg[1]);
      fp.rows.forEach(function (x) {
        var r = rows[x.fitter.id]; if (!r || !hasRate(x.fitter)) return;
        var otr = +x.fitter.otRate || x.otRateSuggest;
        // weekend, bank holiday worked, holiday and sick are their own lines on Fitter pay (28 Dec): wages here count them too
        var side = (x.weekendPay || 0) + (x.bankPay || 0) + (x.holidayPay || 0) + (x.sickPay || 0);
        r.basic += x.basic + side; r.over += x.over; r.ot += x.over * otr;
        if (!many) dayRow(r, rg[0]).pay += x.basic + side + x.over * otr;
      });
    });
    /* overtime and extras the office added in Fitter pay, for pay periods inside this one, take the place of the worked out overtime */
    var ex = st.payExtras || {};
    Object.keys(ex).forEach(function (key) {
      var pr = key.split('|'); if (pr.length !== 2 || pr[0] < p.from || pr[1] > p.to) return;
      Object.keys(ex[key] || {}).forEach(function (fid) {
        var x = ex[key][fid], r = rows[fid]; if (!x || !r) return;
        if (!r.entered) { r.entered = true; r.ot = 0; }
        // no overtime for him: saved overtime hours count for nothing, as on Fitter pay; only the extra money counts
        var noOt = !!(WS.noOtOf && WS.noOtOf(r.f || WS.fitter(fid)));
        if (!x.none) r.extras += (noOt ? 0 : (+x.otHours || 0) * (+x.otRate || 0)) + (+x.extra || 0);
      });
    });
    var list = F.map(function (f) {
      var r = rows[f.id];
      r.payMissing = !hasRate(f);
      r.labour = r2(r.labour); r.parts = r2(r.parts); r.notInv = r2(r.notInv);
      r.billed = r2(r.labour + r.parts);
      r.pay = r.payMissing ? null : r2(r.basic + r.ot + r.extras);
      r.profit = r.payMissing ? null : r2(r.billed - r.pay);
      r.jobsN = Object.keys(r.jobs).length;
      Object.keys(r.day).forEach(function (d) { var x = r.day[d]; x.profit = r.payMissing ? null : r2(x.labour + x.parts - x.pay); x.billed = r2(x.labour + x.parts); });
      return r;
    }).filter(function (r) { return r.jobsN || r.hours || !r.payMissing || (r.f.role || '') !== 'Driver'; })
      .sort(function (a, b) { return (b.profit == null ? -1e9 : b.profit) - (a.profit == null ? -1e9 : a.profit) || b.billed - a.billed; });
    return { from: p.from, to: p.to, days: many ? [] : D, rows: list };
  };

  function cell(n) { return n == null ? '' : WS.money(n); }
  O.profitScreen = function () {
    if (!canSee()) return head('Profit per fitter', '') + '<div class="card">' + empty('Profit per fitter is only for people with See money ticked.') + '</div>';
    var kind = O.profitPeriod, d = O.profitData(kind);
    var tot = d.rows.reduce(function (s, r) { s.l += r.labour; s.pt += r.parts; s.u += r.notInv; s.h += r.hours; if (!r.payMissing) { s.p += r.pay; s.pr += r.profit; } return s; }, { l: 0, pt: 0, p: 0, pr: 0, h: 0, u: 0 });
    var PER = [['today', 'Today'], ['yesterday', 'Yesterday'], ['week', 'This week'], ['lastweek', 'Last week'], ['month', 'This month'], ['lastmonth', 'Last month'], ['custom', 'Pick dates']];
    var missing = d.rows.filter(function (r) { return r.payMissing; });
    var grid = d.days.length > 1 ? '<div class="card"><div class="ch"><h2>Day by day</h2><div class="sp muted sm">Profit each day' + (missing.length ? ', or billed where there is no pay rate yet' : '') + '</div></div>' +
      '<div class="tablewrap"><table class="tbl pf-days"><thead><tr><th>Fitter</th>' + d.days.map(function (x) {
        var p = WS.parse(x); return '<th class="num">' + p.toLocaleDateString('en-GB', { weekday: 'short' }) + '<div class="muted sm">' + p.getDate() + '</div></th>';
      }).join('') + '</tr></thead><tbody>' + d.rows.map(function (r) {
        return '<tr><td class="b">' + esc(r.f.name.split(' ')[0]) + '</td>' + d.days.map(function (x) {
          var c = r.day[x];
          if (!c || (!c.billed && !c.pay)) return '<td class="num muted">-</td>';
          var v = r.payMissing ? c.billed : c.profit;
          return '<td class="num" style="' + (r.payMissing ? '' : 'color:' + (v >= 0 ? 'var(--ok)' : 'var(--bad)')) + '">' + WS.money0(v) + '</td>';
        }).join('') + '</tr>';
      }).join('') + '</tbody></table></div></div>' : '';
    return head('Profit per fitter', 'What each fitter brought in, less what they cost. ' + WS.dateUK(d.from) + (d.to !== d.from ? ' to ' + WS.dateUK(d.to) : ''),
      '<button class="btn alt sm" id="pfCsv">Download</button>') +
      '<div class="card tight" style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin-bottom:14px">' +
      PER.map(function (x) { return '<button class="btn ' + (x[0] === kind ? '' : 'alt ') + 'sm" data-pfp="' + x[0] + '">' + x[1] + '</button>'; }).join('') +
      (kind === 'custom' ? '<input class="in" type="date" id="pfFrom" value="' + esc(d.from) + '" style="width:auto"><input class="in" type="date" id="pfTo" value="' + esc(d.to) + '" style="width:auto">' : '') + '</div>' +
      '<div class="grid g4" style="margin-bottom:16px">' +
      stat('Labour billed', WS.money0(tot.l), WS.hrs(tot.h) + ' clocked on jobs', 'ok') +
      stat('Parts margin', WS.money0(tot.pt), 'parts sold less cost', tot.pt >= 0 ? 'ok' : 'bad') +
      stat('Fitter pay', WS.money0(tot.p), missing.length ? n(missing.length, 'fitter', 'fitters') + ' with no rate left out' : 'basic, overtime and extras', missing.length ? 'warn' : '') +
      stat('Profit', WS.money0(tot.pr), 'before overheads' + (missing.length ? ', rated fitters only' : ''), tot.pr >= 0 ? 'ok' : 'bad') +
      '</div>' +
      (missing.length ? '<div class="flagbox" style="margin-bottom:12px">No pay rate yet for ' + missing.map(function (r) { return esc(r.f.name); }).join(', ') +
        ', so their pay and profit are left blank. <button type="button" class="lnk" data-pfrate="1">Add pay rate</button></div>' : '') +
      '<div class="card"><div class="tablewrap"><table class="tbl" id="pfTbl"><thead><tr><th>Fitter</th><th class="num">Jobs</th><th class="num">Hours</th>' +
      '<th class="num">Labour billed</th><th class="num">Parts margin</th><th class="num">Pay</th><th class="num">Profit</th><th class="num hide-sm">Not invoiced yet</th></tr></thead><tbody>' +
      (d.rows.length ? d.rows.map(function (r) {
        return '<tr><td class="b">' + esc(r.f.name) + '<div class="muted sm">' + esc(r.f.role || '') + '</div></td><td class="num">' + r.jobsN + '</td>' +
          '<td class="num">' + WS.hrs(r.hours) + (r.over ? '<div class="muted sm">' + WS.hrs(r.over) + ' over</div>' : '') + '</td>' +
          '<td class="num">' + WS.money(r.labour) + '</td><td class="num">' + WS.money(r.parts) + '</td>' +
          '<td class="num">' + (r.f.ownerUnpaid ? '<span class="muted sm">Owner, not paid</span>' : r.payMissing ? '<button type="button" class="btn alt sm" data-pfrate="' + r.f.id + '">Add pay rate</button>' : WS.money(r.pay) + (r.extras ? '<div class="muted sm">incl. ' + WS.money(r.extras) + ' added</div>' : '')) + '</td>' +
          '<td class="num b"' + (r.payMissing ? '' : ' style="color:' + (r.profit >= 0 ? 'var(--ok)' : 'var(--bad)') + '"') + '>' + (r.payMissing ? '<span class="muted">-</span>' : WS.money(r.profit)) + '</td>' +
          '<td class="num hide-sm">' + (r.notInv ? WS.money(r.notInv) : '-') + '</td></tr>';
      }).join('') : '<tr><td colspan="8">' + empty('No fitters yet.') + '</td></tr>') + '</tbody></table></div>' +
      '<div class="hint" style="margin-top:10px">Labour billed is each fitter\'s clocked hours on a job at that job\'s labour rate (fixed price items count here, less any discount), taken from the invoice once there is one. ' +
      'Parts margin is the parts sold on their jobs less the parts at cost. Shared jobs are split by the time each fitter clocked on. ' +
      'Pay is their basic pay off the clock, as in Fitter pay, plus the overtime and extras added there; where none was added, hours past ' + (WS.state.settings.overtimeAfter || 8) + ' a day are costed at their overtime rate. ' +
      'Rent, tools and other overheads are not taken off.</div></div>' + grid;
  };
  O.wireProfit = function () {
    if (!canSee()) return;
    document.querySelectorAll('[data-pfp]').forEach(function (b) { b.onclick = function () { O.profitPeriod = b.dataset.pfp; O.render(); }; });
    if ($('pfFrom')) $('pfFrom').onchange = function () { O.profitFrom = this.value; O.render(); };
    if ($('pfTo')) $('pfTo').onchange = function () { O.profitTo = this.value; O.render(); };
    document.querySelectorAll('[data-pfrate]').forEach(function (b) {
      b.onclick = function () { if (O.payRatesModal) O.payRatesModal(); else { O.setMoneyView('pay'); O.render(); } };
    });
    $('pfCsv').onclick = function () {
      var d = O.profitData(O.profitPeriod);
      var rows = [['Profit per fitter', d.from, d.to], [], ['Fitter', 'Jobs', 'Hours (decimal)', 'Overtime hours (decimal)', 'Labour billed', 'Parts margin', 'Pay', 'Profit', 'Not invoiced yet']];
      d.rows.forEach(function (r) { rows.push([r.f.name, r.jobsN, r2(r.hours), r2(r.over), r.labour, r.parts, r.f.ownerUnpaid ? 'Owner, not paid' : r.payMissing ? 'No pay rate' : r.pay, r.payMissing ? '' : r.profit, r.notInv]); });
      if (d.days.length > 1) {
        rows.push([], ['Day by day', 'Fitter', 'Labour billed', 'Parts margin', 'Pay', 'Profit']);
        d.days.forEach(function (x) { d.rows.forEach(function (r) { var c = r.day[x]; if (c && (c.billed || c.pay)) rows.push([x, r.f.name, r2(c.labour), r2(c.parts), r.payMissing ? 'No pay rate' : r2(c.pay), r.payMissing ? '' : c.profit]); }); });
      }
      WS.download('profit-per-fitter-' + d.from + '-to-' + d.to + '.csv', WS.csv(rows));
    };
  };
})();
