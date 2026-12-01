/* Settings > Download all your data: one Excel workbook, a sheet for each part of the system, straight from
   what this browser already holds plus the Truckfile history tables. Read only: nothing is changed or sent.
   Only the owner or someone with Manage users sees it. Loaded after settings-live.js. */
(function () {
  var $ = WS.$, esc = WS.esc, O = WS.O;
  function allowed() { return WS.can ? WS.can('users') : false; }
  var SHEETS = [
    ['jobs', 'Jobs'], ['vehicles', 'Vehicles'], ['operators', 'Customers'], ['invoices', 'Invoices'], ['quotes', 'Quotes'],
    ['approvals', 'Authorisations'], ['stock', 'Parts and stock'], ['pos', 'Purchase orders'], ['suppliers', 'Suppliers'], ['bills', 'Bills'],
    ['campaigns', 'Campaigns'], ['users', 'People'], ['notifications', 'Activity'], ['followUps', 'Follow ups'], ['paySent', 'Pay sent'],
    ['dayClocks', 'Gate clock'], ['library', 'Library'], ['prices', 'Price list'], ['drivers', 'Drivers'], ['checks', 'Driver checks']
  ];
  var MAX = 32000;   // Excel holds up to 32,767 characters in a cell
  function cell(v) {
    if (v == null) return '';
    if (typeof v === 'number' || typeof v === 'boolean') return v;
    if (typeof v === 'string') return /^data:/.test(v) ? '[photo or file kept in the system]' : v.length > MAX ? v.slice(0, MAX) + '...' : v;
    var s = JSON.stringify(v, function (k, x) { return typeof x === 'string' && /^data:/.test(x) ? '[photo or file]' : x; });
    return s.length > MAX ? s.slice(0, MAX) + '...' : s;
  }
  function sheetRows(list) {
    var cols = [], seen = {};
    list.forEach(function (o) { Object.keys(o || {}).forEach(function (k) { if (k.charAt(0) !== '_' && !seen[k] && k !== 'pin') { seen[k] = 1; cols.push(k); } }); });
    return [cols].concat(list.map(function (o) { return cols.map(function (k) { return cell(o[k]); }); }));
  }
  function fetchTable(table) {
    if (!window.NB || !NB.sb) return Promise.resolve([]);
    var out = [], size = 1000;
    function page(from) {
      var q = NB.sb.from(table).select('*'), paged = typeof q.range === 'function';
      q = paged ? q.range(from, from + size - 1) : q.limit ? q.limit(20000) : q;
      return Promise.resolve(q).then(function (r) {
        if (!r || r.error) return out;
        out = out.concat(r.data || []);
        return paged && (r.data || []).length === size ? page(from + size) : out;
      });
    }
    try { return page(0).catch(function () { return out; }); } catch (e) { return Promise.resolve(out); }
  }
  function loadXlsx() {
    if (window.XLSX) return Promise.resolve(window.XLSX);
    return new Promise(function (ok, bad) {
      var s = document.createElement('script');
      s.src = 'https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js';
      s.onload = function () { ok(window.XLSX); }; s.onerror = function () { bad(new Error('xlsx')); };
      document.head.appendChild(s);
    });
  }
  O.exportAll = function (btn) {
    if (!allowed()) { WS.toast('Only the owner or someone with Manage users can download everything.', 'bad'); return; }
    var st = WS.state, money = WS.can('money');
    if (btn) { btn.disabled = true; btn.textContent = 'Getting it ready...'; }
    var done = function () { if (btn) { btn.disabled = false; btn.textContent = 'Download all your data'; } };
    Promise.all([loadXlsx(), fetchTable('tf_history'), money ? fetchTable('tf_invoices') : Promise.resolve([])]).then(function (r) {
      var X = r[0], wb = X.utils.book_new(), n = 0, set = st.settings || {};
      var add = function (name, rows) { if (rows.length > 1 || rows[0].length) { X.utils.book_append_sheet(wb, X.utils.aoa_to_sheet(rows), name.slice(0, 31)); n++; } };
      var about = [['Everything in ' + (set.name || 'the workshop system')], ['Downloaded', new Date().toLocaleString('en-GB', { timeZone: 'Europe/London' }) + ' UK time'],
        ['By', (WS.me && WS.me() ? WS.me().username : '')], [], ['Sheet', 'Rows']];
      SHEETS.forEach(function (s) {
        var list = st[s[0]];
        if (!Array.isArray(list) || !list.length) return;
        if ((s[0] === 'invoices' || s[0] === 'bills') && !money) return;
        add(s[1], sheetRows(list)); about.push([s[1], list.length]);
      });
      var fit = (set.fitters || []).map(function (f) {
        var o = Object.assign({}, f); delete o.pin;
        if (!(window.NB && NB.isOwner && NB.isOwner())) ['payType', 'payRate', 'costRate', 'otRate', 'holidayRate', 'sickPay'].forEach(function (k) { delete o[k]; });
        return o;
      });
      if (fit.length) { add('Fitters', sheetRows(fit)); about.push(['Fitters', fit.length]); }
      var s2 = Object.assign({}, set); delete s2.fitters;
      add('Settings', [['Setting', 'Value']].concat(Object.keys(s2).filter(function (k) { return k.charAt(0) !== '_' && (money || ['bank', 'xero'].indexOf(k) < 0); })
        .map(function (k) { return [k, cell(s2[k])]; })));
      if (r[1].length) { add('Truckfile history', sheetRows(r[1])); about.push(['Truckfile history', r[1].length]); }
      if (r[2].length) { add('Truckfile invoices', sheetRows(r[2])); about.push(['Truckfile invoices', r[2].length]); }
      X.utils.book_append_sheet(wb, X.utils.aoa_to_sheet(about), 'About this file');
      wb.SheetNames.unshift(wb.SheetNames.pop());
      var file = String(set.name || 'workshop').replace(/[^A-Za-z0-9]+/g, '-').replace(/^-|-$/g, '').toLowerCase() + '-all-data-' + WS.day(0) + '.xlsx';
      X.writeFile(wb, file);
      WS.toast('Downloaded ' + file + ': ' + n + ' sheets.', 'ok');
      done();
    }).catch(function () {
      WS.toast('Could not build the Excel file just now. Check the signal and try again.', 'bad');
      done();
    });
  };

  var c0 = O.settingsExtraCards, w0 = O.wireSettingsExtra;
  O.settingsExtraCards = function () {
    var h = c0 ? c0.apply(this, arguments) : '';
    if (!allowed()) return h;
    return h + '<div class="card" id="exCard"><div class="ch"><h2>Your data</h2></div>' +
      '<div class="hint" style="margin-bottom:12px">Everything in the system in one Excel file: jobs, vehicles, customers, invoices, quotes, parts, people, ' +
      'Truckfile history and the settings, a sheet for each. It is yours: keep a copy whenever you like. Nothing is changed or sent.</div>' +
      '<button type="button" class="btn alt" id="exAll">Download all your data</button></div>';
  };
  O.wireSettingsExtra = function () {
    if (w0) w0.apply(this, arguments);
    var b = $('exAll'); if (b) b.onclick = function () { O.exportAll(b); };
  };
})();
