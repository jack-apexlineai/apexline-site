/* LEG plug-in: Reports and lorry profit. Registers into window.LEG_EXT before app.js loads.
   Everything is worked out in the browser from tables the office can already read.
   Money (booked value, unpaid, Xero, lorry profit) is for Director and Office logins only. */
(function () {
  'use strict';
  var EXT = window.LEG_EXT = window.LEG_EXT || {};
  EXT.routes = EXT.routes || {};
  ['more', 'home'].forEach(function (k) { EXT[k] = EXT[k] || []; });

  var MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  var PICKS = [['week', 'This week'], ['month', 'This month'], ['last', 'Last month'], ['year', 'This year'], ['custom', 'Pick dates']];
  var MONEY_PARTS = ['money', 'xero', 'lorries'];
  var st = { pick: 'month', from: '', to: '' };
  var csv = {};

  /* ------------------------------------------------------------ small helpers */
  function pence(n) { return Math.round((+n || 0) * 100); }
  function p2(p) { return (p / 100).toFixed(2); }               // pence to "1234.50" for CSV
  function m(X, p) { return X.money(p / 100); }                  // pence to "£1,234.50"
  function monthLabel(k) { return MON[+k.slice(5, 7) - 1] + ' ' + k.slice(0, 4); }
  function firstOfMonth(iso) { return iso.slice(0, 8) + '01'; }
  function nextMonth(iso) { var y = +iso.slice(0, 4), mo = +iso.slice(5, 7); mo++; if (mo > 12) { mo = 1; y++; } return y + '-' + (mo < 10 ? '0' : '') + mo + '-01'; }
  function prevMonth(iso) { var y = +iso.slice(0, 4), mo = +iso.slice(5, 7); mo--; if (mo < 1) { mo = 12; y--; } return y + '-' + (mo < 10 ? '0' : '') + mo + '-01'; }
  function londonDate(ts) { try { return new Date(ts).toLocaleDateString('en-CA', { timeZone: 'Europe/London' }); } catch (e) { return String(ts).slice(0, 10); } }
  function isoOk(s) { return /^\d{4}-\d{2}-\d{2}$/.test(s || ''); }

  function range(X) {
    var t = X.todayIso();
    if (st.pick === 'week') { var dow = (new Date(t + 'T12:00:00').getDay() + 6) % 7, f = X.addDays(t, -dow); return { from: f, to: X.addDays(f, 6) }; }
    if (st.pick === 'last') { var f2 = prevMonth(firstOfMonth(t)); return { from: f2, to: X.addDays(firstOfMonth(t), -1) }; }
    if (st.pick === 'year') return { from: t.slice(0, 4) + '-01-01', to: t.slice(0, 4) + '-12-31' };
    if (st.pick === 'custom' && isoOk(st.from) && isoOk(st.to)) return st.from <= st.to ? { from: st.from, to: st.to } : { from: st.to, to: st.from };
    return { from: firstOfMonth(t), to: X.addDays(nextMonth(t), -1) };
  }
  function inR(d, r) { return !!d && d >= r.from && d <= r.to; }
  function monthsIn(r) { var out = [], k = firstOfMonth(r.from); while (k <= r.to) { out.push(k.slice(0, 7)); k = nextMonth(k); } return out; }

  // live orders in range: cancelled never count
  function liveOrders(X, r) { return X.S.orders.filter(function (o) { return o.status !== 'Cancelled' && inR(o.job_date, r); }); }
  function orderPence(X, o) { var t = X.orderTotals(o); return { net: pence(t.net), vat: pence(t.vat), total: pence(t.net) + pence(t.vat) }; }

  /* A table: cols [{h, n (numeric), t(row) text, csv(row) value, href(row)}]. Text is always escaped.
     The same rows go to the CSV, so the file holds the numbers on screen. */
  function table(X, id, name, cols, rows, opts) {
    opts = opts || {};
    var body = [cols.map(function (c) { return c.h; })];
    rows.forEach(function (r) { body.push(cols.map(function (c) { return c.csv ? c.csv(r) : c.t(r); })); });
    if (opts.foot) body.push(cols.map(function (c, i) { return opts.foot.csv[i]; }));
    csv[id] = { name: name, rows: body };
    var max = 1; if (opts.bar) rows.forEach(function (r) { max = Math.max(max, Math.abs(opts.bar(r))); });
    return '<div class="rp-tw"><div class="scroll rp-scroll"><table class="tbl" data-tbl="' + id + '"><thead><tr>' + cols.map(function (c) { return '<th' + (c.n ? ' class="n"' : '') + '>' + X.esc(c.h) + '</th>'; }).join('') +
      (opts.bar ? '<th class="rp-barc"></th>' : '') + '</tr></thead><tbody>' +
      rows.map(function (r) {
        return '<tr>' + cols.map(function (c) { var v = X.esc(c.t(r)); if (c.href) v = '<a href="' + X.esc(c.href(r)) + '">' + v + '</a>'; return '<td' + (c.n ? ' class="n"' : '') + '>' + v + '</td>'; }).join('') +
          (opts.bar ? '<td class="rp-barc"><div class="bar" style="width:' + Math.max(2, Math.round(Math.abs(opts.bar(r)) / max * 100)) + '%"></div></td>' : '') + '</tr>';
      }).join('') + '</tbody>' +
      (opts.foot ? '<tfoot><tr class="rp-foot">' + opts.foot.t.map(function (v, i) { return '<td' + (cols[i].n ? ' class="n"' : '') + '>' + X.esc(v) + '</td>'; }).join('') + (opts.bar ? '<td></td>' : '') + '</tr></tfoot>' : '') +
      '</table></div><button class="btn ghost sm rp-csv" data-csv="' + id + '">Download CSV</button></div>';
  }
  function card(title, inner, id) { return '<div class="card rp-card"' + (id ? ' id="' + id + '"' : '') + '><h3>' + title + '</h3>' + inner + '</div>'; }
  function empty(msg) { return '<div class="empty rp-empty">' + msg + '</div>'; }

  /* ------------------------------------------------------------ the parts */
  function partMoney(X, r) {
    var L = liveOrders(X, r), by = {}, tot = { net: 0, vat: 0, total: 0, n: 0 };
    ['Paid', 'Unpaid', 'On account', 'No charge', 'Charged elsewhere'].forEach(function (k) { by[k] = { k: k, n: 0, net: 0, vat: 0, total: 0 }; });
    L.forEach(function (o) {
      var p = orderPence(X, o), g = by[o.pay_status] || (by[o.pay_status] = { k: o.pay_status, n: 0, net: 0, vat: 0, total: 0 });
      g.n++; g.net += p.net; g.vat += p.vat; g.total += p.total; tot.n++; tot.net += p.net; tot.vat += p.vat; tot.total += p.total;
    });
    var groups = Object.keys(by).map(function (k) { return by[k]; }).filter(function (g) { return g.k !== 'Charged elsewhere' || g.n; });
    var V = X.vatOn();
    var stats = V ? '<div class="stats rp-stats"><div class="stat hot"><div class="v" id="rp-net">' + m(X, tot.net) + '</div><div class="l">Booked ex VAT</div></div>' +
      '<div class="stat"><div class="v" id="rp-vat">' + m(X, tot.vat) + '</div><div class="l">VAT</div></div>' +
      '<div class="stat"><div class="v" id="rp-total">' + m(X, tot.total) + '</div><div class="l">Total inc VAT</div></div>' +
      '<div class="stat"><div class="v" id="rp-unpaid">' + m(X, by.Unpaid.total) + '</div><div class="l">Unpaid inc VAT</div></div></div>'
      : '<div class="stats rp-stats"><div class="stat hot"><div class="v" id="rp-net">' + m(X, tot.net) + '</div><div class="l">Booked</div></div>' +
      '<div class="stat"><div class="v" id="rp-unpaid">' + m(X, by.Unpaid.total) + '</div><div class="l">Unpaid</div></div>' +
      '<div class="stat"><div class="v" id="rp-onacc">' + m(X, by['On account'].total) + '</div><div class="l">On account</div></div>' +
      '<div class="stat"><div class="v" id="rp-paid">' + m(X, by.Paid.total) + '</div><div class="l">Paid</div></div></div>';
    var split = V ? table(X, 'money', 'Money booked', [
      { h: 'Payment', t: function (g) { return g.k; } },
      { h: 'Jobs', n: 1, t: function (g) { return String(g.n); } },
      { h: 'Ex VAT', n: 1, t: function (g) { return m(X, g.net); }, csv: function (g) { return p2(g.net); } },
      { h: 'VAT', n: 1, t: function (g) { return m(X, g.vat); }, csv: function (g) { return p2(g.vat); } },
      { h: 'Total', n: 1, t: function (g) { return m(X, g.total); }, csv: function (g) { return p2(g.total); } }
    ], groups, { bar: function (g) { return g.net; }, foot: { t: ['Total', String(tot.n), m(X, tot.net), m(X, tot.vat), m(X, tot.total)], csv: ['Total', String(tot.n), p2(tot.net), p2(tot.vat), p2(tot.total)] } })
      : table(X, 'money', 'Money booked', [
      { h: 'Payment', t: function (g) { return g.k; } },
      { h: 'Jobs', n: 1, t: function (g) { return String(g.n); } },
      { h: 'Total', n: 1, t: function (g) { return m(X, g.total); }, csv: function (g) { return p2(g.total); } }
    ], groups, { bar: function (g) { return g.net; }, foot: { t: ['Total', String(tot.n), m(X, tot.total)], csv: ['Total', String(tot.n), p2(tot.total)] } });
    var t = X.todayIso();
    var un = L.filter(function (o) { return o.pay_status === 'Unpaid'; }).sort(function (a, b) { return a.job_date < b.job_date ? -1 : a.job_date > b.job_date ? 1 : a.order_no - b.order_no; });
    var unT = un.length ? table(X, 'unpaid', 'Unpaid jobs', [
      { h: 'Customer', t: function (o) { return (X.custById(o.customer_id) || {}).name || ''; } },
      { h: 'Order', t: function (o) { return '#' + o.order_no; }, csv: function (o) { return String(o.order_no); }, href: function (o) { return '#/order/' + o.id; } },
      { h: 'Job date', t: function (o) { return X.uk(o.job_date); } },
      { h: V ? 'Total inc VAT' : 'Total', n: 1, t: function (o) { return m(X, orderPence(X, o).total); }, csv: function (o) { return p2(orderPence(X, o).total); } },
      { h: 'Days since job', n: 1, t: function (o) { return o.job_date > t ? 'Not yet' : String(X.daysSince(o.job_date)); } }
    ], un) : empty('Nothing unpaid in these dates.');
    return card('Money booked' + X.pill(), (tot.n ? stats + split : empty('No jobs booked in these dates.')) +
      '<p class="small muted">Price plus permit' + (V ? ', before VAT' : '') + '. Cancelled jobs are left out. Paid, Unpaid, On account and No charge come from the payment box on each order.</p>', 'rp-money') +
      card('Unpaid, oldest first', unT, 'rp-unpaidlist');
  }

  function count(L, key) { var g = {}; L.forEach(function (o) { var k = key(o) || 'Not known'; g[k] = g[k] || { k: k, n: 0, net: 0 }; g[k].n++; g[k].net += o._net; }); return Object.keys(g).map(function (k) { return g[k]; }); }
  function partJobs(X, r, money) {
    var L = liveOrders(X, r).map(function (o) { o._net = orderPence(X, o).net; return o; });
    if (!L.length) return card('Jobs', empty('No jobs in these dates.'), 'rp-jobs');
    function cols(h, fmt) {
      var c = [{ h: h, t: function (g) { return fmt ? fmt(g.k) : g.k; } }, { h: 'Jobs', n: 1, t: function (g) { return String(g.n); } }];
      if (money) c.push({ h: X.exVat('Value'), n: 1, t: function (g) { return m(X, g.net); }, csv: function (g) { return p2(g.net); } });
      return c;
    }
    var byN = function (a, b) { return b.n - a.n || (a.k < b.k ? -1 : 1); };
    var svc = count(L, function (o) { return o.service; }).sort(byN);
    var sz = X.sizes(), size = count(L, function (o) { return o.size; }).sort(function (a, b) { var i = sz.indexOf(a.k), j = sz.indexOf(b.k); return (i < 0 ? 99 : i) - (j < 0 ? 99 : j) || (a.k < b.k ? -1 : 1); });
    var cust = count(L, function (o) { return (X.custById(o.customer_id) || {}).name; }).sort(byN).slice(0, 20);
    var mon = count(L, function (o) { return o.job_date.slice(0, 7); }).sort(function (a, b) { return a.k < b.k ? -1 : 1; });
    var bar = function (g) { return g.n; };
    return '<div id="rp-jobs"><div class="card rp-card"><h3>Jobs</h3><div class="stats rp-stats"><div class="stat hot"><div class="v" id="rp-jobcount">' + L.length + '</div><div class="l">Jobs (not cancelled)</div></div>' +
      '<div class="stat"><div class="v">' + L.filter(function (o) { return o.status === 'Done'; }).length + '</div><div class="l">Done</div></div>' +
      '<div class="stat"><div class="v">' + L.filter(function (o) { return o.status === 'Booked'; }).length + '</div><div class="l">Still booked</div></div>' +
      '<div class="stat"><div class="v">' + cust.length + (cust.length === 20 ? '+' : '') + '</div><div class="l">Customers</div></div></div></div>' +
      '<div class="rp-grid">' + card('By service', table(X, 'service', 'Jobs by service', cols('Service'), svc, { bar: bar })) +
      card('By skip size', table(X, 'size', 'Jobs by size', cols('Size'), size, { bar: bar })) + '</div>' +
      '<div class="rp-grid">' + card('Top customers', table(X, 'customer', 'Jobs by customer', cols('Customer'), cust, { bar: bar })) +
      card('By month', table(X, 'month', 'Jobs by month', cols('Month', monthLabel), mon, { bar: bar })) + '</div></div>';
  }

  function partSkips(X) {
    var S = X.S, sk = S.skips;
    if (!sk.length) return card('Skips out on hire right now', empty('No skips out on hire right now.'), 'rp-skips');
    var days = sk.map(function (s) { return X.daysSince(s.delivered_on); }), sum = days.reduce(function (a, b) { return a + b; }, 0);
    var avg = Math.round(sum / sk.length * 10) / 10;
    var bySize = {}; sk.forEach(function (s, i) { var g = bySize[s.size] = bySize[s.size] || { k: s.size, n: 0, d: 0, old: 0 }; g.n++; g.d += days[i]; if (days[i] >= 28) g.old++; });
    var sz = X.sizes(), sizeRows = Object.keys(bySize).map(function (k) { return bySize[k]; }).sort(function (a, b) { var i = sz.indexOf(a.k), j = sz.indexOf(b.k); return (i < 0 ? 99 : i) - (j < 0 ? 99 : j) || (a.k < b.k ? -1 : 1); });
    var byC = {}; sk.forEach(function (s, i) { var c = X.custById(s.customer_id) || {}; var g = byC[s.customer_id] = byC[s.customer_id] || { k: c.name || '', id: s.customer_id, n: 0, old: 0 }; g.n++; if (days[i] >= 28) g.old++; });
    var custRows = Object.keys(byC).map(function (k) { return byC[k]; }).sort(function (a, b) { return b.n - a.n || (a.k < b.k ? -1 : 1); });
    var old = sk.map(function (s, i) { return { s: s, d: days[i] }; }).filter(function (x) { return x.d >= 28; }).sort(function (a, b) { return b.d - a.d; });
    var over = sk.filter(function (s, i) { return days[i] >= 28; }).length;
    return '<div id="rp-skips"><div class="card rp-card"><h3>Skips out on hire right now</h3><div class="stats rp-stats"><div class="stat hot"><div class="v" id="rp-skipsout">' + sk.length + '</div><div class="l">On hire now</div></div>' +
      '<div class="stat"><div class="v" id="rp-avgdays">' + avg.toFixed(1) + '</div><div class="l">Average days out</div></div>' +
      '<div class="stat"><div class="v" id="rp-over28" style="color:' + (over ? 'var(--red)' : 'inherit') + '">' + over + '</div><div class="l">Out 28 days or more</div></div>' +
      '<div class="stat"><div class="v">' + custRows.length + '</div><div class="l">Customers with skips out</div></div></div>' +
      '<p class="small muted" style="margin:0">This part is always today, whatever dates are picked above.</p></div>' +
      '<div class="rp-grid">' + card('By size', table(X, 'skipsize', 'Skips out by size', [
        { h: 'Size', t: function (g) { return g.k; } }, { h: 'Out', n: 1, t: function (g) { return String(g.n); } },
        { h: 'Average days', n: 1, t: function (g) { return (Math.round(g.d / g.n * 10) / 10).toFixed(1); } }, { h: '28 days or more', n: 1, t: function (g) { return String(g.old); } }
      ], sizeRows, { bar: function (g) { return g.n; } })) +
      card('By customer', table(X, 'skipcust', 'Skips out by customer', [
        { h: 'Customer', t: function (g) { return g.k; }, href: function (g) { return '#/customer/' + g.id; } }, { h: 'Out', n: 1, t: function (g) { return String(g.n); } }, { h: '28 days or more', n: 1, t: function (g) { return String(g.old); } }
      ], custRows, { bar: function (g) { return g.n; } })) + '</div>' +
      card('Out 28 days or more', old.length ? table(X, 'skipold', 'Skips out 28 days or more', [
        { h: 'Days', n: 1, t: function (x) { return String(x.d); } }, { h: 'Size', t: function (x) { return x.s.size; } },
        { h: 'Customer', t: function (x) { return (X.custById(x.s.customer_id) || {}).name || ''; } },
        { h: 'Site', t: function (x) { return x.s.site_address + (x.s.site_postcode ? ', ' + x.s.site_postcode : ''); } },
        { h: 'Delivered', t: function (x) { return X.uk(x.s.delivered_on); } }
      ], old) : empty('None out 28 days or more.')) + '</div>';
  }

  function partXero(X, r, xero) {
    var months = monthsIn(r), byX = {}, byB = {}, nx = 0;
    xero.forEach(function (l) { if (!inR(l.invoice_date, r)) return; var k = l.invoice_date.slice(0, 7); byX[k] = (byX[k] || 0) + pence(l.line_amount); nx++; });
    liveOrders(X, r).forEach(function (o) { var k = o.job_date.slice(0, 7); byB[k] = (byB[k] || 0) + orderPence(X, o).net; });
    var rows = months.filter(function (k) { return k in byX || k in byB; }).map(function (k) { return { k: k, x: byX[k], b: byB[k] }; });
    var tx = 0, tb = 0; rows.forEach(function (x) { tx += x.x || 0; tb += x.b || 0; });
    var inner = rows.length ? table(X, 'xero', 'Monthly Xero and booked', [
      { h: 'Month', t: function (x) { return monthLabel(x.k); } },
      { h: 'From Xero (imported)', n: 1, t: function (x) { return x.x == null ? 'None' : m(X, x.x); }, csv: function (x) { return x.x == null ? '' : p2(x.x); } },
      { h: 'Booked in this system', n: 1, t: function (x) { return x.b == null ? 'None' : m(X, x.b); }, csv: function (x) { return x.b == null ? '' : p2(x.b); } }
    ], rows, { foot: { t: ['Total', m(X, tx), m(X, tb)], csv: ['Total', p2(tx), p2(tb)] } }) : empty('No Xero lines and no booked jobs in these dates.');
    return card('Monthly: Xero and this system' + X.pill(), inner +
      '<p class="small muted">Two separate records side by side, never added together. "From Xero (imported)" is the net of the invoice lines you imported (' + nx + ' lines in these dates). "Booked in this system" is price plus permit' + (X.vatOn() ? ' before VAT' : '') + ' for jobs taken here, by job date.' +
      (xero.length ? '' : ' No Xero invoices imported yet: <a href="#/import/invoices">import them</a>.') + '</p>', 'rp-xero');
  }

  function partLorries(X, r, lorries) {
    if (!lorries.length) return card('Lorry profit' + X.pill(), empty('Add your lorries in Settings to see profit per lorry.'), 'rp-lorries');
    var by = {};
    lorries.forEach(function (l) { by[l.id] = { l: l, jobs: 0, rev: 0, days: {} }; });
    X.S.orders.forEach(function (o) {
      if (o.status !== 'Done' || !o.lorry_id || !by[o.lorry_id]) return;
      var d = o.completed_at ? londonDate(o.completed_at) : o.job_date;
      if (!inR(d, r)) return;
      var g = by[o.lorry_id]; g.jobs++; g.rev += pence(o.price); g.days[d] = 1;
    });
    var rows = lorries.map(function (l) {
      var g = by[l.id], nd = Object.keys(g.days).length;
      g.nd = nd; g.driver = pence(l.day_rate) * nd; g.fuel = Math.round(pence(l.weekly_fuel) * nd / 5); g.profit = g.rev - g.driver - g.fuel;
      return g;
    }).filter(function (g) { return g.l.active || g.jobs; });
    var T = { jobs: 0, nd: 0, rev: 0, driver: 0, fuel: 0, profit: 0 };
    rows.forEach(function (g) { ['jobs', 'nd', 'rev', 'driver', 'fuel', 'profit'].forEach(function (k) { T[k] += g[k]; }); });
    var staff = {}; (X.S.staff || []).forEach(function (s) { staff[s.id] = s.name; });
    var inner = table(X, 'lorries', 'Lorry profit', [
      { h: 'Lorry', t: function (g) { return g.l.reg + (g.l.name ? ' ' + g.l.name : '') + (staff[g.l.driver_staff_id] ? ' (' + staff[g.l.driver_staff_id] + ')' : ''); } },
      { h: 'Jobs done', n: 1, t: function (g) { return String(g.jobs); } },
      { h: 'Days worked', n: 1, t: function (g) { return String(g.nd); } },
      { h: X.exVat('Revenue'), n: 1, t: function (g) { return m(X, g.rev); }, csv: function (g) { return p2(g.rev); } },
      { h: 'Driver', n: 1, t: function (g) { return m(X, g.driver); }, csv: function (g) { return p2(g.driver); } },
      { h: 'Fuel', n: 1, t: function (g) { return m(X, g.fuel); }, csv: function (g) { return p2(g.fuel); } },
      { h: 'Profit', n: 1, t: function (g) { return m(X, g.profit); }, csv: function (g) { return p2(g.profit); } }
    ], rows, { foot: { t: ['Total', String(T.jobs), String(T.nd), m(X, T.rev), m(X, T.driver), m(X, T.fuel), m(X, T.profit)], csv: ['Total', String(T.jobs), String(T.nd), p2(T.rev), p2(T.driver), p2(T.fuel), p2(T.profit)] } });
    return card('Lorry profit' + X.pill(), inner +
      '<p class="rp-note"><b>Tip costs not included yet.</b></p>' +
      '<p class="small muted">Jobs marked Done on each lorry, dated by when they were done (or the job date). Revenue is the job price' + (X.vatOn() ? ' before VAT' : '') + ' (permits left out). Driver is the day rate for each day the lorry did at least one job. Fuel is the weekly fuel figure split over 5 working days, for each day used.</p>', 'rp-lorries');
  }

  /* ------------------------------------------------------------ the page */
  function view(rr, X) {
    var money = X.isMoney(), part = rr.id || 'all';
    if (['all', 'money', 'jobs', 'skips', 'xero', 'lorries'].indexOf(part) < 0) part = 'all';
    var head = '<a class="back" href="#/more">&larr; Settings</a><div class="row sp"><h2>Reports' + X.pill() + '</h2></div>';
    if (!money && MONEY_PARTS.indexOf(part) >= 0) {
      return X.shell('more', head + '<div class="card empty" id="rp-nomoney">Money figures are for Director and Office logins. <a href="#/reports">See jobs and skips</a></div>');
    }
    var r = range(X);
    var parts = [['all', 'Everything'], ['jobs', 'Jobs'], ['skips', 'Skips out']];
    if (money) parts.splice(1, 0, ['money', 'Money']), parts.push(['xero', 'Xero by month'], ['lorries', 'Lorry profit']);
    var top = head +
      '<div class="chips rp-picks">' + PICKS.map(function (p) { return '<button class="chip' + (st.pick === p[0] ? ' on' : '') + '" data-rp="' + p[0] + '">' + p[1] + '</button>'; }).join('') + '</div>' +
      (st.pick === 'custom' ? '<form class="rp-custom card" id="rpf"><div><label for="rpfrom">From</label><input type="date" id="rpfrom" value="' + X.esc(st.from || r.from) + '"></div><div><label for="rpto">To</label><input type="date" id="rpto" value="' + X.esc(st.to || r.to) + '"></div><button class="btn sm" type="submit">Show</button></form>' : '') +
      '<div class="rp-range" id="rp-range">' + X.esc(X.uk(r.from)) + ' to ' + X.esc(X.uk(r.to)) + '</div>' +
      '<div class="chips rp-parts">' + parts.map(function (p) { return '<a class="chip' + (part === p[0] ? ' on' : '') + '" href="#/reports/' + p[0] + '">' + p[1] + '</a>'; }).join('') + '</div>';
    X.shell('more', top + '<div id="rp-body"><div class="card empty">Loading...</div></div>');
    bindTop(X);
    var need = money && (part === 'all' || part === 'xero' || part === 'lorries');
    var load = need ? Promise.all([fetchXero(X, r), fetchLorries(X)]) : Promise.resolve([[], []]);
    load.then(function (d) {
      if (location.hash.replace(/^#\/?/, '').split('/')[0] !== 'reports') return;
      csv = {};
      var out = '';
      if (money && (part === 'all' || part === 'money')) out += partMoney(X, r);
      if (part === 'all' || part === 'jobs') out += partJobs(X, r, money);
      if (money && (part === 'all' || part === 'xero')) out += partXero(X, r, d[0]);
      if (money && (part === 'all' || part === 'lorries')) out += partLorries(X, r, d[1]);
      if (part === 'all' || part === 'skips') out += partSkips(X);
      var b = document.getElementById('rp-body'); if (!b) return;
      b.innerHTML = out;
      X.$$('[data-csv]', b).forEach(function (btn) {
        btn.onclick = function () {
          var c = csv[btn.dataset.csv]; if (!c) return;
          X.A.download('LEG ' + c.name + ' ' + r.from + ' to ' + r.to + '.csv', '﻿' + X.A.toCsv(c.rows), 'text/csv;charset=utf-8');
        };
      });
    }).catch(function (e) { X.toast(X.plainErr(e), true); var b = document.getElementById('rp-body'); if (b) b.innerHTML = '<div class="card empty">Could not load the report. Try again.</div>'; });
  }
  function bindTop(X) {
    X.$$('[data-rp]').forEach(function (b) {
      b.onclick = function () {
        st.pick = b.dataset.rp;
        if (st.pick === 'custom' && !(isoOk(st.from) && isoOk(st.to))) { var t = X.todayIso(); st.from = firstOfMonth(t); st.to = t; }
        X.render();
      };
    });
    var f = document.getElementById('rpf');
    if (f) f.onsubmit = function (e) {
      e.preventDefault();
      var a = document.getElementById('rpfrom').value, b2 = document.getElementById('rpto').value;
      if (!isoOk(a) || !isoOk(b2)) return X.toast('Pick both dates.', true);
      st.from = a; st.to = b2; X.render();
    };
  }
  function fetchXero(X, r) {
    var out = [], size = 1000;
    function page(from) {
      return X.sb.from('leg_xero_invoices').select('invoice_date,line_amount').gte('invoice_date', r.from).lte('invoice_date', r.to).order('invoice_date').order('id').range(from, from + size - 1).then(function (res) {
        if (res.error) throw res.error; out = out.concat(res.data); return res.data.length === size ? page(from + size) : out;
      });
    }
    return page(0);
  }
  function fetchLorries(X) {
    // the lorries table comes with the day plan build; until it is there, there is simply no lorry profit
    return X.sb.from('leg_lorries').select('*').order('sort').order('reg').then(function (res) { return res.error ? [] : (res.data || []); }, function () { return []; });
  }

  EXT.routes.reports = view;
  EXT.home.push(function (X) {
    if (!X.isMoney()) return '';
    var t = X.todayIso(), r = { from: firstOfMonth(t), to: X.addDays(nextMonth(t), -1) };
    var L = liveOrders(X, r), net = 0; L.forEach(function (o) { net += orderPence(X, o).net; });
    return '<a class="card rp-home" href="#/reports" id="rp-home"><div class="row sp"><h3 style="margin:0">This month' + X.pill() + '</h3><span class="small">Reports</span></div>' +
      '<div class="stats" style="margin:10px 0 0"><div class="stat"><div class="v" id="rp-home-jobs">' + L.length + '</div><div class="l">Jobs booked</div></div>' +
      '<div class="stat"><div class="v" id="rp-home-net">' + m(X, net) + '</div><div class="l">' + X.exVat('Booked') + '</div></div></div></a>';
  });
})();
