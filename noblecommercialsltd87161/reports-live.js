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
    if (!v) return { reg: reg, inFleet: false, unknown: true, vehicle: null, make: '', model: '', year: '', weight: 0, operator: null, nextPmi: '' };
    return { reg: v.reg, inFleet: true, vehicle: v, make: v.make || '', model: v.model || '', year: v.year || '',
      colour: v.colour || '', first: v.firstReg ? WS.dateUK(v.firstReg) : '', fuel: v.fuel || '', weight: v.weightKg || 0,
      testDue: v.annualTest || '', operator: WS.operator(v.operatorId), nextPmi: v.nextPmi || '' };
  };
  WS.regLookupHtml = function (r) {
    var row = function (k, val) { return val ? '<div class="rl-k">' + esc(k) + '</div><div class="rl-v">' + esc(val) + '</div>' : ''; };
    if (!r.inFleet) return '<div class="reglook" data-reg="' + esc(r.reg) + '"><div class="rl-h"><span class="rl-plate">' + esc(r.reg) + '</span>' +
      '<div style="min-width:0"><b>Not in your fleet yet</b><div class="muted sm">Add it below, then put its make, model and dates in on Vehicles. The DVLA and MOT lookup fills these in once it is switched on.</div></div></div></div>';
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
            return '<tr><td class="b">' + esc(p.name) + (p.note ? '<div class="muted sm">' + esc(p.note) + '</div>' : '') + '</td>' +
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
        '<label class="f"><span class="lb">Note</span><input class="in" id="peNote" value="' + esc(p.note || '') + '"></label>',
        'Save', function () {
          var nm = $('peName').value.trim(), sec = $('peSec').value.trim(), pv = $('pePrice').value.trim();
          if (!nm || !sec) { WS.toast('Put in the section and the item.', 'bad'); return; }
          var was = p.price;
          p.name = nm; p.section = sec; p.price = pv === '' ? null : r2(parseFloat(pv)); p.unit = $('peUnit').value; p.note = $('peNote').value.trim();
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
    WS.state.invoices.filter(function (i) { return !i.paid; }).forEach(function (i) {
      var k = i.operatorId || '', d = WS.daysBetween(i.due || i.date, T);
      if (!rows[k]) { rows[k] = { op: WS.operator(k), b: [0, 0, 0, 0, 0], tot: 0 }; list.push(rows[k]); }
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
          return '<tr><td class="b">' + esc(r.op ? r.op.name : 'No customer') + (r.op && r.op.onStop ? ' ' + pill('On stop', 'bad') : '') + '</td>' +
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
     For each fitter, in the period:
       billed   = their share of every invoice dated in the period (shared jobs split by clocked hours),
                  after discount, with the parts at cost taken off, so it is labour + price list items + parts margin
       not billed yet = the same worked out on finished jobs with no invoice yet (shown apart, not in profit)
       pay      = hours clocked in the period at their rate, past the overtime threshold a day at their overtime rate,
                  plus any overtime or extras added in Fitter pay
       profit   = billed - pay. Overheads (rent, tools) are not in it. */
  O.profitPeriod = O.profitPeriod || 'week';
  function periodDates(kind) {
    var T = WS.day(0), d = WS.parse(T), from = T, to = T;
    if (kind === 'week' || kind === 'lastweek') {
      var dow = (d.getDay() + 6) % 7; from = WS.day(-dow - (kind === 'lastweek' ? 7 : 0)); to = WS.day(-dow - (kind === 'lastweek' ? 7 : 0) + 6);
    } else if (kind === 'month' || kind === 'lastmonth') {
      var m = new Date(d.getFullYear(), d.getMonth() - (kind === 'lastmonth' ? 1 : 0), 1);
      var e = new Date(m.getFullYear(), m.getMonth() + 1, 0);
      from = WS.iso(m); to = WS.iso(e);
    } else if (kind === 'yesterday') { from = to = WS.day(-1); }
    else if (kind === 'custom') { from = O.profitFrom || T; to = O.profitTo || T; }
    return { from: from, to: to };
  }
  function clockHoursByFitterDay(from, to) {
    var out = {};
    WS.state.jobs.forEach(function (j) {
      (j.clockOns || []).forEach(function (c) {
        var day = String(c.start).slice(0, 10);
        if (day < from || day > to) return;
        var s = new Date(c.start).getTime(), e = c.end ? new Date(c.end).getTime() : Date.now();
        if (e <= s) return;
        var k = c.fitterId + '|' + day;
        out[k] = (out[k] || 0) + (e - s) / 3600000;
      });
    });
    return out;
  }
  function jobShares(j) {
    var by = {}, tot = 0;
    (j.clockOns || []).forEach(function (c) {
      var s = new Date(c.start).getTime(), e = c.end ? new Date(c.end).getTime() : Date.now();
      if (e > s) { by[c.fitterId] = (by[c.fitterId] || 0) + (e - s) / 3600000; tot += (e - s) / 3600000; }
    });
    if (!tot && j.fitterId) { by[j.fitterId] = 1; tot = 1; }
    Object.keys(by).forEach(function (k) { by[k] = by[k] / tot; });
    return by;
  }
  function partsCost(list) { return (list || []).reduce(function (s, p) { return s + (+p.cost || 0) * (+p.qty || 0); }, 0); }

  O.profitData = function (kind) {
    var p = periodDates(kind), st = WS.state, set = st.settings, ot = set.overtimeAfter || 8;
    var rows = {}, F = set.fitters;
    F.forEach(function (f) { rows[f.id] = { f: f, billed: 0, labourHrs: 0, unbilled: 0, jobs: {}, hours: 0, normal: 0, over: 0, pay: 0, extras: 0 }; });
    st.invoices.forEach(function (i) {
      if (!i.date || i.date < p.from || i.date > p.to) return;
      var j = WS.job(i.jobId); if (!j) return;
      var contrib = (+i.net || 0) - partsCost(i.parts);
      var sh = jobShares(j);
      Object.keys(sh).forEach(function (fid) { if (rows[fid]) { rows[fid].billed += contrib * sh[fid]; rows[fid].jobs[j.id] = 1; } });
    });
    st.jobs.forEach(function (j) {
      if (j.invoiceId || (j.status !== 'done' && j.status !== 'qc')) return;
      if (!j.date || j.date < p.from || j.date > p.to) return;
      var q = WS.quoteJob(j), contrib = q.net - partsCost(j.parts), sh = jobShares(j);
      Object.keys(sh).forEach(function (fid) { if (rows[fid]) rows[fid].unbilled += contrib * sh[fid]; });
    });
    var hrs = clockHoursByFitterDay(p.from, p.to);
    Object.keys(hrs).forEach(function (k) {
      var fid = k.split('|')[0], r = rows[fid]; if (!r) return;
      var h = hrs[k]; r.hours += h; r.normal += Math.min(h, ot); r.over += Math.max(0, h - ot);
    });
    var extras = (st.payExtras || {});
    Object.keys(extras).forEach(function (key) {
      var parts = key.split('|'); if (parts.length !== 2) return;
      if (parts[0] < p.from || parts[1] > p.to) return;   // only extras for a pay period inside this one
      Object.keys(extras[key] || {}).forEach(function (fid) {
        var x = extras[key][fid]; if (!x || x.none || !rows[fid]) return;
        rows[fid].extras += (+x.otHours || 0) * (+x.otRate || 0) + (+x.extra || 0);
      });
    });
    var list = F.map(function (f) {
      var r = rows[f.id], rate = +f.payRate || 0, otr = +f.otRate || rate * (set.overtimeRate || 1.25);
      r.payMissing = !rate;
      if (f.payType === 'day') r.pay = Object.keys(hrs).filter(function (k) { return k.indexOf(f.id + '|') === 0; }).reduce(function (s, k) { return s + (hrs[k] >= 6 ? rate : rate / 2); }, 0);
      else r.pay = r.normal * rate + r.over * otr;
      r.pay += r.extras;
      r.billed = r2(r.billed); r.unbilled = r2(r.unbilled); r.pay = r2(r.pay);
      r.profit = r2(r.billed - r.pay);
      r.jobsN = Object.keys(r.jobs).length;
      return r;
    }).sort(function (a, b) { return b.profit - a.profit; });
    return { from: p.from, to: p.to, rows: list };
  };

  O.profitScreen = function () {
    var kind = O.profitPeriod, d = O.profitData(kind);
    var tot = d.rows.reduce(function (s, r) { s.b += r.billed; s.u += r.unbilled; s.p += r.pay; s.h += r.hours; return s; }, { b: 0, u: 0, p: 0, h: 0 });
    var PER = [['yesterday', 'Yesterday'], ['week', 'This week'], ['lastweek', 'Last week'], ['month', 'This month'], ['lastmonth', 'Last month'], ['custom', 'Pick dates']];
    var missing = d.rows.filter(function (r) { return r.payMissing; });
    return head('Profit per fitter', 'What each fitter brought in, less what they cost. ' + WS.dateUK(d.from) + (d.to !== d.from ? ' to ' + WS.dateUK(d.to) : ''),
      '<button class="btn alt sm" id="pfCsv">Download</button>') +
      '<div class="card tight" style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin-bottom:14px">' +
      PER.map(function (x) { return '<button class="btn ' + (x[0] === kind ? '' : 'alt ') + 'sm" data-pfp="' + x[0] + '">' + x[1] + '</button>'; }).join('') +
      (kind === 'custom' ? '<input class="in" type="date" id="pfFrom" value="' + esc(d.from) + '" style="width:auto"><input class="in" type="date" id="pfTo" value="' + esc(d.to) + '" style="width:auto">' : '') + '</div>' +
      '<div class="grid g4" style="margin-bottom:16px">' +
      stat('Billed by the fitters', WS.money0(tot.b), 'labour, price list items and parts margin', 'ok') +
      stat('Fitter pay', WS.money0(tot.p), WS.hrs(tot.h) + ' clocked', '') +
      stat('Profit', WS.money0(tot.b - tot.p), 'before overheads', tot.b - tot.p >= 0 ? 'ok' : 'bad') +
      stat('Done, not billed yet', WS.money0(tot.u), 'finished jobs with no invoice', tot.u ? 'warn' : '') +
      '</div>' +
      (missing.length ? '<div class="flagbox" style="margin-bottom:12px">No pay rate for ' + missing.map(function (r) { return esc(r.f.name); }).join(', ') + '. Set it in Money, Fitter and staff pay, Pay rates.</div>' : '') +
      '<div class="card"><div class="tablewrap"><table class="tbl" id="pfTbl"><thead><tr><th>Fitter</th><th class="num">Jobs billed</th><th class="num">Hours</th><th class="num">Overtime</th>' +
      '<th class="num">Billed</th><th class="num">Pay</th><th class="num">Profit</th><th class="num hide-sm">Not billed yet</th></tr></thead><tbody>' +
      d.rows.map(function (r) {
        return '<tr><td class="b">' + esc(r.f.name) + '<div class="muted sm">' + esc(r.f.role || '') + '</div></td><td class="num">' + r.jobsN + '</td>' +
          '<td class="num">' + WS.hrs(r.hours) + '</td><td class="num">' + (r.over ? WS.hrs(r.over) : '-') + '</td>' +
          '<td class="num">' + WS.money(r.billed) + '</td><td class="num">' + (r.payMissing ? pill('no rate', 'warn') : WS.money(r.pay)) + '</td>' +
          '<td class="num b" style="color:' + (r.profit >= 0 ? 'var(--ok)' : 'var(--bad)') + '">' + WS.money(r.profit) + '</td>' +
          '<td class="num hide-sm">' + (r.unbilled ? WS.money(r.unbilled) : '-') + '</td></tr>';
      }).join('') + '</tbody></table></div>' +
      '<div class="hint" style="margin-top:10px">Billed is each invoice dated in the period, after any discount, less the parts at cost, split between the fitters by the time they clocked on that job. ' +
      'Pay is their clocked hours at their rate, hours past ' + (WS.state.settings.overtimeAfter || 8) + ' a day at their overtime rate, plus overtime and extras added in Fitter pay. Rent, tools and other overheads are not taken off.</div></div>';
  };
  O.wireProfit = function () {
    document.querySelectorAll('[data-pfp]').forEach(function (b) { b.onclick = function () { O.profitPeriod = b.dataset.pfp; O.render(); }; });
    if ($('pfFrom')) $('pfFrom').onchange = function () { O.profitFrom = this.value; O.render(); };
    if ($('pfTo')) $('pfTo').onchange = function () { O.profitTo = this.value; O.render(); };
    $('pfCsv').onclick = function () {
      var d = O.profitData(O.profitPeriod);
      var rows = [['Profit per fitter', d.from, d.to], [], ['Fitter', 'Jobs billed', 'Hours (decimal)', 'Overtime hours (decimal)', 'Billed', 'Pay', 'Profit', 'Not billed yet']];
      d.rows.forEach(function (r) { rows.push([r.f.name, r.jobsN, r2(r.hours), r2(r.over), r.billed, r.pay, r.profit, r.unbilled]); });
      WS.download('profit-per-fitter-' + d.from + '-to-' + d.to + '.csv', WS.csv(rows));
    };
  };
})();
