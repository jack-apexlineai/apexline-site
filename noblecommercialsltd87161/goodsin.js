/* Goods in: book parts in from a supplier invoice (George, 4 Dec voice note: "the parts team need to book parts in off the
   supplier invoice: type the part number, how many and what we paid, and it goes on the stock list; markup and what we paid
   set on the booking in screen; then on a job they take it from stock").
   Parts and stock > Book in a supplier invoice. Supplier, their invoice number and date, then one line per part: part number
   (an existing stock line fills itself in), name, how many, paid each, markup % or sell each (either one works out the other),
   bin, and optionally the job it came in for. Booking in:
   - adds the quantity to the stock line (or makes a new line), sets its cost to what was paid and its sell to the price set here;
   - a line for a job goes straight onto that job at that price, so it is not counted on the shelf, and any part that job was
     waiting for with the same number or name is marked arrived (the job goes back on the technician's list when nothing else
     is outstanding);
   - the invoice itself is kept as a received purchase order (pos, kind 'invoice'), listed on the stock screen as Booked in.
   Taking a part from stock onto a job stays where it is: the job card, Add a part, pick it from stock. */
(function () {
  var O = WS.O; if (!O || !O.SCREENS) return;
  var $ = WS.$, esc = WS.esc, S = O.SCREENS, W = O.WIRE;
  function who() { var u = WS.me && WS.me(); return (u && (u.first ? u.first + (u.last ? ' ' + u.last : '') : u.name)) || 'Office'; }
  function key(s) { return String(s || '').toLowerCase().replace(/[^a-z0-9]/g, ''); }
  function r2(n) { return Math.round(n * 100) / 100; }
  function mk0() { return +(WS.state.settings || {}).markup || 0; }
  WS.stockByNo = function (no) {
    var k = key(no); if (!k) return null;
    return (WS.state.stock || []).filter(function (s) { return key(s.partNo) === k; })[0] || null;
  };
  function openJobs() {
    return (WS.state.jobs || []).filter(function (j) { return j && !j.deleted && j.no && j.status !== 'done' && j.status !== 'cancelled' && j.status !== 'invoiced'; });
  }
  function jobLabel(j) { var v = WS.vehicle(j.vehicleId); return j.no + (v ? ' ' + (v.reg || v.fleetNo || '') : ''); }
  function findJob(txt) {
    var t = key(txt); if (!t) return null;
    var list = openJobs();
    return list.filter(function (j) { return key(jobLabel(j)) === t; })[0] || list.filter(function (j) { return key(j.no) === t; })[0] ||
      list.filter(function (j) { var v = WS.vehicle(j.vehicleId); return v && key(v.reg) === t; })[0] || null;
  }

  /* one line of the invoice */
  function lineHtml(i) {
    return '<tr data-gi="' + i + '">' +
      '<td><input class="in" data-f="no" list="giNos" placeholder="Part number" autocomplete="off" style="width:140px"></td>' +
      '<td><input class="in" data-f="name" placeholder="What it is" style="width:100%;min-width:200px"><div class="muted sm" data-f="hint" style="margin-top:3px"></div></td>' +
      '<td><input class="in" data-f="qty" type="number" min="0.01" step="any" value="1" style="width:64px"></td>' +
      '<td><input class="in" data-f="cost" type="number" min="0" step="0.01" placeholder="£" style="width:84px"></td>' +
      '<td><input class="in" data-f="mk" type="number" step="0.1" value="' + mk0() + '" style="width:64px"></td>' +
      '<td><input class="in" data-f="sell" type="number" min="0" step="0.01" placeholder="£" style="width:84px"></td>' +
      '<td><input class="in" data-f="bin" placeholder="Bin" style="width:64px"></td>' +
      '<td><input class="in" data-f="job" list="giJobs" placeholder="Into stock" autocomplete="off" style="width:150px"></td>' +
      '<td><button type="button" class="btn alt sm" data-girm="' + i + '" aria-label="Take this line off">&times;</button></td></tr>';
  }

  O.goodsIn = function () {
    var sups = (WS.state.suppliers || []).slice().sort(function (a, b) { return String(a.name).localeCompare(String(b.name)); });
    var n = 0;
    O.modal('Book in a supplier invoice',
      '<div class="hint" style="margin-bottom:10px">Type each part off the supplier\'s invoice. A part number we already stock fills itself in. ' +
      'Set the markup or the sell price, either one works out the other. Leave "For a job" as Into stock, or pick the job it came in for and it goes straight onto that job.</div>' +
      '<div class="row"><label class="f"><span class="lb">Supplier</span><input class="in" id="giSup" list="giSups" autocomplete="off" placeholder="Who it came from"></label>' +
      '<label class="f"><span class="lb">Their invoice number</span><input class="in" id="giInv"></label>' +
      '<label class="f" style="max-width:170px"><span class="lb">Invoice date</span><input class="in" id="giDate" type="date" value="' + WS.day(0) + '"></label></div>' +
      '<datalist id="giSups">' + sups.map(function (s) { return '<option value="' + esc(s.name) + '">'; }).join('') + '</datalist>' +
      '<datalist id="giNos">' + (WS.state.stock || []).filter(function (s) { return s.partNo; }).slice(0, 2000).map(function (s) { return '<option value="' + esc(s.partNo) + '">' + esc(s.name) + '</option>'; }).join('') + '</datalist>' +
      '<datalist id="giJobs"><option value="Into stock">' + openJobs().slice(0, 600).map(function (j) { return '<option value="' + esc(jobLabel(j)) + '">' + esc(j.title || WS.JOB_FOR && WS.JOB_FOR[j.type] || '') + '</option>'; }).join('') + '</datalist>' +
      '<style>#giTbl td{padding:6px 4px;vertical-align:top}#giTbl th{padding:6px 4px;white-space:nowrap}#giTbl .in{padding:8px 8px}</style>' +
      '<div class="tablewrap"><table class="tbl" id="giTbl"><thead><tr><th>Part number</th><th>Part</th><th>How many</th><th>Paid each</th><th>Markup %</th><th>Sell each</th><th>Bin</th><th>For a job</th><th></th></tr></thead><tbody></tbody></table></div>' +
      '<button type="button" class="btn alt sm" id="giAdd" style="margin-top:8px">+ Another line</button>' +
      '<div id="giTot" class="muted sm" style="margin-top:10px"></div>',
      'Book it in', book, 'wide');
    var md = document.querySelector('.mask .modal'); if (md) { md.style.maxWidth = '1240px'; md.style.width = '96vw'; }
    var tb = document.querySelector('#giTbl tbody');
    function add() {
      tb.insertAdjacentHTML('beforeend', lineHtml(n)); var tr = tb.querySelector('[data-gi="' + n + '"]'); n++;
      wire(tr); var f = tr.querySelector('[data-f="no"]'); if (f) f.focus();
    }
    function g(tr, f) { return tr.querySelector('[data-f="' + f + '"]'); }
    function total() {
      var t = 0, c = 0;
      tb.querySelectorAll('tr').forEach(function (tr) { var q = parseFloat(g(tr, 'qty').value), p = parseFloat(g(tr, 'cost').value); if (q > 0 && p >= 0) { t += q * p; c++; } });
      $('giTot').textContent = c ? c + (c === 1 ? ' line, ' : ' lines, ') + WS.money(r2(t)) + ' paid before VAT.' : '';
    }
    function wire(tr) {
      var no = g(tr, 'no'), cost = g(tr, 'cost'), mk = g(tr, 'mk'), sell = g(tr, 'sell');
      no.onchange = no.onblur = function () {
        var s = WS.stockByNo(no.value), h = g(tr, 'hint');
        tr.dataset.sid = s ? s.id : '';
        if (s) {
          if (!g(tr, 'name').value) g(tr, 'name').value = s.name || '';
          if (!g(tr, 'bin').value) g(tr, 'bin').value = s.bin || '';
          if (cost.value === '' && +s.cost > 0) cost.value = s.cost;
          if (sell.value === '' && +s.sell > 0) { sell.value = s.sell; if (+cost.value > 0) mk.value = r2((s.sell / cost.value - 1) * 100); }
          else if (sell.value === '' && +cost.value > 0) sell.value = r2(cost.value * (1 + (+mk.value || 0) / 100));
          h.textContent = 'In stock: ' + (+s.qty || 0) + (s.bin ? ', bin ' + s.bin : '') + ', last paid ' + WS.money(+s.cost || 0);
        } else h.textContent = no.value.trim() ? 'A new part: it is added to the stock list' : '';
        total();
      };
      cost.oninput = function () { if (+cost.value >= 0 && cost.value !== '') sell.value = r2(cost.value * (1 + (+mk.value || 0) / 100)); total(); };
      mk.oninput = function () { if (+cost.value > 0) sell.value = r2(cost.value * (1 + (+mk.value || 0) / 100)); };
      sell.oninput = function () { if (+cost.value > 0 && +sell.value > 0) mk.value = r2((sell.value / cost.value - 1) * 100); };
      g(tr, 'qty').oninput = total;
      tr.querySelector('[data-girm]').onclick = function () { tr.remove(); if (!tb.querySelector('tr')) add(); total(); };
    }
    $('giAdd').onclick = add;
    add(); setTimeout(function () { var s = $('giSup'); if (s) s.focus(); }, 60);

    function book() {
      var supName = $('giSup').value.trim(), inv = $('giInv').value.trim(), date = $('giDate').value || WS.day(0);
      if (!supName) { WS.toast('Who is the supplier?', 'bad'); return; }
      var lines = [], bad = '';
      tb.querySelectorAll('tr').forEach(function (tr, k) {
        var no = g(tr, 'no').value.trim(), name = g(tr, 'name').value.trim(), qty = parseFloat(g(tr, 'qty').value), c = g(tr, 'cost').value, sv = g(tr, 'sell').value, jt = g(tr, 'job').value.trim();
        if (!no && !name && c === '') return;   // an empty line is left out
        if (!name && !no) bad = bad || 'Line ' + (k + 1) + ' needs a part number or a name.';
        else if (!(qty > 0)) bad = bad || 'Line ' + (k + 1) + ': how many is more than 0.';
        else if (c === '' || !(parseFloat(c) >= 0)) bad = bad || 'Line ' + (k + 1) + ': what did we pay each?';
        var job = jt && !/^into stock$/i.test(jt) ? findJob(jt) : null;
        if (jt && !/^into stock$/i.test(jt) && !job) bad = bad || 'Line ' + (k + 1) + ': no open job called ' + jt + '. Pick it from the list, or leave it Into stock.';
        lines.push({ no: no, name: name || no, qty: qty, cost: r2(parseFloat(c) || 0), sell: +sv > 0 ? r2(+sv) : '', bin: g(tr, 'bin').value.trim(), job: job });
      });
      if (bad) { WS.toast(bad, 'bad'); return; }
      if (!lines.length) { WS.toast('Add at least one part off the invoice.', 'bad'); return; }
      var st = WS.state, me = who(), now = WS.nowStamp();
      var sup = (st.suppliers || []).filter(function (s) { return key(s.name) === key(supName); })[0];
      if (!sup) { sup = { id: 's_' + key(supName).slice(0, 40) + '_' + Date.now().toString(36).slice(-4), name: supName, lead: 1 }; st.suppliers = st.suppliers || []; st.suppliers.push(sup); }
      var made = 0, onJobs = 0, arrived = 0, poLines = [];
      lines.forEach(function (l) {
        var s = l.no ? WS.stockByNo(l.no) : (st.stock || []).filter(function (x) { return !x.partNo && key(x.name) === key(l.name); })[0];
        if (!s) {
          s = { id: WS.uid('p_'), name: l.name, partNo: l.no, bin: l.bin, qty: 0, min: 0, cost: l.cost, warranty: 12, supplierId: sup.id, onOrder: 0, source: 'Goods in' };
          st.stock.push(s); made++;
        }
        if (l.name && !s.name) s.name = l.name;
        if (l.bin) s.bin = l.bin;
        s.cost = l.cost; if (l.sell !== '') s.sell = l.sell;
        s.supplierId = sup.id;
        s.onOrder = Math.max(0, (+s.onOrder || 0) - l.qty);
        s.receipts = [{ at: now, by: me, qty: l.qty, cost: l.cost, sell: l.sell, supplierId: sup.id, inv: inv, job: l.job ? l.job.no : '' }].concat(s.receipts || []).slice(0, 20);
        if (l.job) {
          var j = l.job, sell = l.sell !== '' ? l.sell : r2(l.cost * (1 + ((WS.rateFor(j.operatorId) || {}).markup || 0) / 100));
          j.parts = j.parts || []; j.parts.push({ name: s.name, partNo: s.partNo || '', qty: l.qty, cost: l.cost, sell: sell, stockId: s.id, inv: inv });
          WS.audit(j, me, 'Booked in ' + l.qty + ' x ' + s.name + ' from ' + sup.name + (inv ? ' (invoice ' + inv + ')' : '') + ' straight onto this job at ' + WS.money(sell) + ' each');
          // a part this job was waiting for: arrived
          var k1 = key(s.partNo), k2 = key(s.name), hit = false;
          (j.partsWait || []).forEach(function (e) {
            if (hit || !e || e.status === 'arrived') return;
            if ((k1 && key(e.partNo) === k1) || key(e.name) === k2) { e.status = 'arrived'; e.arrivedBy = me; e.arrivedAt = now; hit = true; arrived++; }
          });
          if (hit && j.status === 'waiting_parts' && !(WS.partsWaiting ? WS.partsWaiting(j).length : 0)) {
            j.status = (j.clockOns || []).length ? 'in_progress' : 'booked';
            WS.audit(j, me, 'Every part it was waiting for has arrived: back on the list');
          }
          onJobs++;
          WS.stockMove(s, 0, { k: 'injob', j: j.no, ji: j.id, sup: sup.name, sid: sup.id, ref: inv, by: me });   // never on the shelf: the line says where it went
        } else {
          WS.stockMove(s, l.qty, { k: 'in', sup: sup.name, sid: sup.id, ref: inv, by: me });
        }
        poLines.push({ stockId: s.id, name: s.name, partNo: s.partNo || '', qty: l.qty, cost: l.cost, sell: l.sell, job: l.job ? l.job.no : '' });
      });
      st.pos = st.pos || [];
      st.pos.push({ id: WS.uid('po'), no: inv ? 'INV ' + inv : 'GI-' + WS.day(0), kind: 'invoice', invoiceNo: inv, supplierId: sup.id, date: date, status: 'Received', lines: poLines,
        expected: date, received: now, by: me, total: r2(poLines.reduce(function (t, l) { return t + l.qty * l.cost; }, 0)) });
      WS.save(); O.closeModal(); O.render();
      WS.toast(lines.length + (lines.length === 1 ? ' part' : ' parts') + ' booked in from ' + sup.name + '.' + (made ? ' ' + made + ' new on the stock list.' : '') +
        (onJobs ? ' ' + onJobs + ' straight onto ' + (onJobs === 1 ? 'a job' : 'jobs') + '.' : '') + (arrived ? ' ' + arrived + ' waited-for ' + (arrived === 1 ? 'part' : 'parts') + ' marked arrived.' : ''), 'ok');
    }
  };

  /* Parts and stock: the Book in button and the last two weeks of invoices booked in */
  function recent() {
    var since = WS.day(-14);
    return (WS.state.pos || []).filter(function (p) { return p && p.kind === 'invoice' && String(p.received || p.date).slice(0, 10) >= since; })
      .sort(function (a, b) { return String(b.received).localeCompare(String(a.received)); });
  }
  function card() {
    var r = recent();
    return '<div class="card" id="giCard"><div class="ch"><h2>Goods in</h2><div class="sp"><button class="btn sm" id="giBtn">Book in a supplier invoice</button></div></div>' +
      (r.length ? '<div class="tablewrap"><table class="tbl"><thead><tr><th>Booked in</th><th>Supplier</th><th>Invoice</th><th class="hide-sm">Parts</th><th class="num">Paid</th></tr></thead><tbody>' +
        r.slice(0, 10).map(function (p) {
          var sp = WS.supplier(p.supplierId);
          return '<tr><td>' + esc(WS.whenUK ? WS.whenUK(p.received) : p.received) + (p.by ? '<div class="muted sm">' + esc(p.by) + '</div>' : '') + '</td><td>' + esc(sp ? sp.name : '') + '</td><td>' + esc(p.invoiceNo || '') + '</td>' +
            '<td class="hide-sm muted sm">' + esc((p.lines || []).map(function (l) { return l.qty + ' x ' + l.name + (l.job ? ' (' + l.job + ')' : ''); }).join(', ')) + '</td>' +
            '<td class="num">' + WS.money(+p.total || 0) + '</td></tr>';
        }).join('') + '</tbody></table></div>'
        : '<div class="muted sm">When parts arrive with a supplier invoice, book them in here: they go on the stock list, or straight onto the job they came in for.</div>') + '</div>';
  }
  var s0 = S.stock, w0 = W.stock;
  if (s0) S.stock = function () {
    var h = s0.apply(this, arguments), at = h.indexOf('<div class="card tight"');
    return at > 0 ? h.slice(0, at) + card() + h.slice(at) : h + card();
  };
  W.stock = function () {
    var r = w0 ? w0.apply(this, arguments) : null, b = $('giBtn');
    if (b) b.onclick = function () { O.goodsIn(); };
    return r;
  };
})();
