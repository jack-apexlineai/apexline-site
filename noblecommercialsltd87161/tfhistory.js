/* Truckfile history: the jobs and invoices from before the new system, read only.
   They live in their own tables (tf_history, tf_invoices), not in the live records, so they are only fetched
   when someone opens a vehicle or a customer, never pushed to every phone. Invoices need See money (the
   database checks it too). Truckfile kept no payment record, so these are never counted as owed. */
(function () {
  var $ = WS.$, esc = WS.esc, O = WS.O, W = O.WIRE;
  function canMoney() { return WS.can ? WS.can('money') : false; }
  function online() { return !!(window.NB && NB.sb && navigator.onLine !== false); }
  function d(x) { return x ? WS.dateShort(x) : ''; }
  function hrs(n) { n = +n || 0; return n ? (Math.round(n * 100) / 100) + 'h' : ''; }

  function workHtml(h) {
    var w = (h.work || []).filter(function (x) { return x.what || x.tech; });
    var parts = (h.parts || []);
    return '<div class="tfh-row"><div class="tfh-top"><b>' + esc(d(h.date)) + '</b><span class="muted sm">' + esc(h.ref) +
      (h.mileage ? ' · ' + esc(h.mileage) : '') + (h.reg ? ' · ' + esc(h.reg) : '') + '</span></div>' +
      w.map(function (x) {
        return '<div class="tfh-w">' + esc(String(x.what || '').split('\n')[0].slice(0, 160)) +
          '<span class="muted sm">' + esc([x.tech, hrs(x.hours)].filter(Boolean).join(' · ')) + '</span></div>';
      }).join('') +
      (parts.length ? '<div class="muted sm" style="margin-top:3px">Parts: ' + esc(parts.map(function (p) {
        return p.name.trim() + (p.qty && p.qty !== 1 ? ' x' + p.qty : '');
      }).join(', ').slice(0, 300)) + '</div>' : '') + '</div>';
  }
  function invTable(list) {
    return '<div class="tablewrap"><table class="tbl"><thead><tr><th>Invoice</th><th>Date</th><th class="hide-sm">Reg</th><th class="hide-sm">Work</th><th class="num">Total</th></tr></thead><tbody>' +
      list.map(function (i) {
        return '<tr><td>' + esc(i.no) + '</td><td>' + esc(d(i.date)) + '</td><td class="hide-sm">' + esc(i.reg || '') + '</td>' +
          '<td class="hide-sm">' + esc(String(i.jobType || '').slice(0, 60)) + '</td><td class="num">' + WS.money(i.gross) + '</td></tr>';
      }).join('') + '</tbody></table></div>';
  }
  var NOTE = '<div class="hint" style="margin-top:8px">From Truckfile, read only. Truckfile kept no record of payments, so these are not counted as owed: what is owed comes from Xero.</div>';

  function load(table, col, id, limit) {
    return NB.sb.from(table).select('data', { count: 'exact' }).eq(col, id)
      .order(table === 'tf_history' ? 'job_date' : 'inv_date', { ascending: false }).limit(limit)
      .then(function (r) { if (r.error) throw r.error; return { rows: (r.data || []).map(function (x) { return x.data; }), count: r.count || 0 }; });
  }

  /* ---------------- vehicle file: last jobs from Truckfile ---------------- */
  var vf0 = O.vehicleFile;
  O.vehicleFile = function (id) {
    var r = vf0.apply(this, arguments);
    var mb = document.querySelector('.modal .mb');
    if (!window.NB || !mb || $('tfhVeh')) return r;   // no Truckfile history outside the live system
    mb.insertAdjacentHTML('beforeend', '<div class="card tight" id="tfhVeh" style="margin-top:14px"><div class="ch"><h2>Truckfile history</h2><div class="sp"><span class="muted sm" id="tfhVehN"></span></div></div>' +
      '<div id="tfhVehB" class="muted sm">' + (online() ? 'Loading...' : 'Needs signal to load.') + '</div></div>');
    if (!online()) return r;
    var showN = 8;
    function paint(res, inv) {
      var b = $('tfhVehB'); if (!b) return;
      $('tfhVehN').textContent = res.count ? res.count + ' job' + (res.count === 1 ? '' : 's') : '';
      b.className = '';
      b.innerHTML = (res.rows.length ? res.rows.slice(0, showN).map(workHtml).join('') +
          (res.rows.length > showN ? '<button type="button" class="btn alt sm" id="tfhMore" style="margin-top:8px">Show all ' + res.rows.length + '</button>' : '')
        : '<div class="muted sm">No Truckfile jobs for this vehicle since Aug 2025.</div>') +
        (inv && inv.rows.length ? '<h3 style="margin:14px 0 6px">Truckfile invoices <span class="muted sm">' + inv.count + '</span></h3>' + invTable(inv.rows.slice(0, 12)) + NOTE : '');
      var m = $('tfhMore'); if (m) m.onclick = function () { showN = 1000; paint(res, inv); };
    }
    Promise.all([load('tf_history', 'vehicle_id', id, 200), canMoney() ? load('tf_invoices', 'vehicle_id', id, 60) : Promise.resolve(null)])
      .then(function (x) { paint(x[0], x[1]); })
      .catch(function () { var b = $('tfhVehB'); if (b) b.textContent = 'Could not load the Truckfile history just now.'; });
    return r;
  };

  /* ---------------- customer page: Truckfile invoices and jobs ---------------- */
  var wc0 = W.customers;
  W.customers = function () {
    if (wc0) wc0.apply(this, arguments);
    var id = O.customerId;
    if (!window.NB || !id || $('tfhCust')) return;
    var anchor = $('cBack') ? $('cBack').closest('.phead') : null;
    if (!anchor) return;
    var wrap = anchor.parentNode;
    wrap.insertAdjacentHTML('beforeend', '<div class="card" id="tfhCust"><div class="ch"><h2>Truckfile history</h2><div class="sp"><span class="muted sm" id="tfhCustN"></span></div></div>' +
      '<div id="tfhCustB" class="muted sm">' + (online() ? 'Loading...' : 'Needs signal to load.') + '</div></div>');
    if (!online()) return;
    var showN = 20;
    function paint(h, inv) {
      var b = $('tfhCustB'); if (!b) return;
      b.className = '';
      $('tfhCustN').textContent = h.count + ' job' + (h.count === 1 ? '' : 's') + (inv ? ', ' + inv.count + ' invoice' + (inv.count === 1 ? '' : 's') : '');
      var total = inv ? inv.rows.reduce(function (s, i) { return s + (+i.gross || 0); }, 0) : 0;
      b.innerHTML = (inv ? (inv.rows.length ? '<h3 style="margin:0 0 6px">Invoices' + (inv.count <= inv.rows.length ? ', ' + WS.money(total) + ' in all' : ', latest ' + inv.rows.length) + '</h3>' +
          invTable(inv.rows.slice(0, showN)) + (inv.rows.length > showN ? '<button type="button" class="btn alt sm" id="tfhCMore" style="margin-top:8px">Show ' + inv.rows.length + '</button>' : '') + NOTE
          : '<div class="muted sm">No Truckfile invoices for this customer.</div>') : '') +
        '<h3 style="margin:14px 0 6px">Latest jobs</h3>' + (h.rows.length ? h.rows.slice(0, 10).map(workHtml).join('') : '<div class="muted sm">No Truckfile jobs since Aug 2025.</div>');
      var m = $('tfhCMore'); if (m) m.onclick = function () { showN = 5000; paint(h, inv); };
    }
    Promise.all([load('tf_history', 'operator_id', id, 10), canMoney() ? load('tf_invoices', 'operator_id', id, 2000) : Promise.resolve(null)])
      .then(function (x) { paint(x[0], x[1]); })
      .catch(function () { var b = $('tfhCustB'); if (b) b.textContent = 'Could not load the Truckfile history just now.'; });
  };
})();
