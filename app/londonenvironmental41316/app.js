/* London Environmental Group skip system. One page, hash routes, Supabase behind RLS.
   Every save is followed by a fresh read from the server, so what you see is what is stored. */
(function () {
  'use strict';
  var CFG = window.LEG_CONFIG || {};
  var sb = window.supabase.createClient(CFG.url, CFG.key, {
    auth: { persistSession: true, autoRefreshToken: true, storageKey: 'leg:auth', detectSessionInUrl: false }
  });
  var A = window.APXI;
  var S = { me: null, customers: [], orders: [], skips: [], stock: [], settings: {}, staff: [], loaded: false };
  var root = document.getElementById('root');

  /* ------------------------------------------------------------ helpers */
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function $(sel, el) { return (el || document).querySelector(sel); }
  function $$(sel, el) { return Array.prototype.slice.call((el || document).querySelectorAll(sel)); }
  function pad(n) { return n < 10 ? '0' + n : '' + n; }
  function todayIso() { var d = new Date(); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function addDays(iso, n) { var d = new Date(iso + 'T12:00:00'); d.setDate(d.getDate() + n); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function uk(iso) { if (!iso) return ''; var p = String(iso).slice(0, 10).split('-'); return p[2] + '/' + p[1] + '/' + p[0]; }
  var DAYN = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  function ukDay(iso) { if (!iso) return ''; return DAYN[new Date(iso + 'T12:00:00').getDay()] + ' ' + uk(iso); }
  function daysSince(iso) { return Math.max(0, Math.round((new Date(todayIso() + 'T12:00:00') - new Date(String(iso).slice(0, 10) + 'T12:00:00')) / 86400000)); }
  function money(n) { if (n == null || n === '' || isNaN(+n)) return ''; return '£' + (+n).toLocaleString('en-GB', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); }
  function money0(n) { return '£' + Math.round(+n || 0).toLocaleString('en-GB'); }
  function num(v) { if (v == null) return null; var s = String(v).replace(/[£,\s]/g, ''); if (s === '') return null; var n = +s; return isNaN(n) ? NaN : n; }
  function normName(s) { return String(s || '').trim().replace(/\s+/g, ' ').toLowerCase(); }
  function siteKey(a, p) { return ((a || '') + ' ' + (p || '')).toLowerCase().replace(/[^a-z0-9]/g, ''); }
  function postcodeOk(p) { return !p || /^[A-Z]{1,2}[0-9][A-Z0-9]?\s?[0-9][A-Z]{2}$/i.test(String(p).trim()) || /^[A-Z]{1,2}[0-9][A-Z0-9]?$/i.test(String(p).trim()); }
  function emailOk(e) { return !e || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(e).trim()); }
  function role() { return S.me && S.me.role; }
  function isMoney() { return role() === 'Director' || role() === 'Office'; }
  function isDirector() { return role() === 'Director'; }
  function vatRate() { return +((S.settings.business || {}).vat_rate || 20); }
  function sizes() { var l = S.settings.sizes || ['4yd', '6yd', '8yd', '12yd']; S.stock.forEach(function (s) { if (l.indexOf(s.size) < 0) l = l.concat([s.size]); }); return l; }
  function custById(id) { for (var i = 0; i < S.customers.length; i++) if (S.customers[i].id === id) return S.customers[i]; return null; }
  function toast(msg, bad) {
    var t = document.getElementById('toast'); t.textContent = msg; t.className = 'toast' + (bad ? ' bad' : ''); t.hidden = false;
    clearTimeout(toast.t); toast.t = setTimeout(function () { t.hidden = true; }, bad ? 5000 : 2600);
  }
  function plainErr(e) {
    var m = (e && (e.message || e.error_description)) || String(e || '');
    if (/customers_name_uq/.test(m)) return 'A customer with that name is already in the system.';
    if (/JWT|not signed|session/i.test(m)) return 'You have been signed out. Sign in again.';
    if (/Failed to fetch|NetworkError|network/i.test(m)) return 'No connection. Nothing was saved. Try again when you have signal.';
    if (/row-level security|permission denied/i.test(m)) return 'Your login cannot do that.';
    return 'That did not save: ' + m;
  }
  function icon(n) {
    var p = {
      home: '<path d="M3 11l9-7 9 7"/><path d="M5 10v10h14V10"/>',
      orders: '<rect x="4" y="3" width="16" height="18" rx="2"/><path d="M8 8h8M8 12h8M8 16h5"/>',
      skips: '<path d="M3 8h18l-2 11H5L3 8z"/><path d="M7 8l1-3h8l1 3"/>',
      cust: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.8-3.6 3.4-5.5 6.5-5.5s5.7 1.9 6.5 5.5"/><path d="M16 4.5a3.5 3.5 0 010 7M18.5 14.8c1.6.8 2.6 2.5 3 5.2"/>',
      more: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 00.3 1.8l.1.1a2 2 0 11-2.8 2.8l-.1-.1a1.7 1.7 0 00-1.8-.3 1.7 1.7 0 00-1 1.5V21a2 2 0 11-4 0v-.1a1.7 1.7 0 00-1.1-1.5 1.7 1.7 0 00-1.8.3l-.1.1a2 2 0 11-2.8-2.8l.1-.1a1.7 1.7 0 00.3-1.8 1.7 1.7 0 00-1.5-1H3a2 2 0 110-4h.1a1.7 1.7 0 001.5-1.1 1.7 1.7 0 00-.3-1.8l-.1-.1a2 2 0 112.8-2.8l.1.1a1.7 1.7 0 001.8.3H9a1.7 1.7 0 001-1.5V3a2 2 0 114 0v.1a1.7 1.7 0 001 1.5 1.7 1.7 0 001.8-.3l.1-.1a2 2 0 112.8 2.8l-.1.1a1.7 1.7 0 00-.3 1.8V9a1.7 1.7 0 001.5 1H21a2 2 0 110 4h-.1a1.7 1.7 0 00-1.5 1z"/>'
    }[n];
    return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">' + p + '</svg>';
  }

  /* ------------------------------------------------------------ data */
  function must(r) { if (r.error) throw r.error; return r.data; }
  function loadAll() {
    var q = [
      sb.from('customers').select('*').order('name'),
      sb.from('orders').select('*').order('job_date', { ascending: false }).order('order_no', { ascending: false }).limit(5000),
      sb.from('skips_out').select('*').is('collected_on', null).order('delivered_on'),
      sb.from('skip_stock').select('*').order('sort'),
      sb.from('settings').select('*')
    ];
    if (isDirector()) q.push(sb.from('staff').select('*').order('name'));
    return Promise.all(q).then(function (rs) {
      S.customers = must(rs[0]); S.orders = must(rs[1]); S.skips = must(rs[2]); S.stock = must(rs[3]);
      S.settings = {}; must(rs[4]).forEach(function (r) { S.settings[r.key] = r.value; });
      if (rs[5]) S.staff = must(rs[5]);
      S.loaded = true;
    });
  }

  /* ------------------------------------------------------------ sign in */
  function showLogin(msg) {
    document.getElementById('boot').hidden = true;
    root.innerHTML = '<div class="login"><div class="box">' +
      '<div class="mark big">LEG</div><h1>London Environmental Group</h1><p>Skip system. Sign in with your name and PIN.</p>' +
      '<form id="lf" autocomplete="off"><label for="lu">Your name</label><input id="lu" autocapitalize="none" autocorrect="off" spellcheck="false" placeholder="e.g. george" value="' + esc(localStorage.getItem('leg:lastuser') || '') + '">' +
      '<label for="lp">PIN</label><input id="lp" class="pin" type="password" inputmode="numeric" pattern="[0-9]*" maxlength="6" placeholder="••••">' +
      (msg ? '<div class="err" id="lerr">' + esc(msg) + '</div>' : '<div class="err" id="lerr" hidden></div>') +
      '<button class="btn y" id="lb" type="submit">Sign in</button></form>' +
      '<div class="foot">Forgot your PIN? Ask a Director to give you a new one.<br>Built by ApexLine</div></div></div>';
    var lu = $('#lu'), lp = $('#lp');
    (lu.value ? lp : lu).focus();
    $('#lf').onsubmit = function (e) {
      e.preventDefault();
      var u = lu.value.trim().toLowerCase(), p = lp.value.trim(), err = $('#lerr'), b = $('#lb');
      if (!u || !/^[0-9]{4,6}$/.test(p)) { err.textContent = 'Put in your name and your PIN.'; err.hidden = false; return; }
      b.disabled = true; b.textContent = 'Signing in...'; err.hidden = true;
      fetch(CFG.url + '/functions/v1/staff-login', { method: 'POST', headers: { 'Content-Type': 'application/json', apikey: CFG.key, Authorization: 'Bearer ' + CFG.key }, body: JSON.stringify({ username: u, pin: p }) })
        .then(function (r) { return r.json(); })
        .then(function (r) {
          if (!r.ok) throw new Error(r.reason || 'That name or PIN is not right.');
          localStorage.setItem('leg:lastuser', u);
          return sb.auth.verifyOtp({ token_hash: r.token_hash, type: 'magiclink' }).then(function (v) { if (v.error) throw new Error('Sign in is not working right now. Try again in a minute.'); });
        })
        .then(start)
        .catch(function (e) { b.disabled = false; b.textContent = 'Sign in'; lp.value = ''; err.textContent = /fetch/i.test(e.message) ? 'No connection. Try again when you have signal.' : e.message; err.hidden = false; lp.focus(); });
    };
  }

  function showNewPin(first) {
    document.getElementById('boot').hidden = true;
    var n = role() === 'Director' ? 6 : 4;
    var html = '<div class="login"><div class="box"><div class="mark big">LEG</div>' +
      '<h1>' + (first ? 'Pick your own PIN' : 'Change your PIN') + '</h1><p>' + (first ? 'Hi ' + esc(S.me.name) + '. The PIN you were given only works once. ' : '') + 'Pick ' + n + ' numbers only you know.</p>' +
      '<form id="pf"><label for="p1">New PIN</label><input id="p1" class="pin" type="password" inputmode="numeric" pattern="[0-9]*" maxlength="' + n + '">' +
      '<label for="p2">Same again</label><input id="p2" class="pin" type="password" inputmode="numeric" pattern="[0-9]*" maxlength="' + n + '">' +
      '<div class="err" id="perr" hidden></div><button class="btn y" id="pb" type="submit">Save my PIN</button>' +
      (first ? '<button class="btn ghost block" type="button" id="pout" style="margin-top:10px;background:transparent;color:#fff;border-color:#2c3a30">Sign out</button>' : '<button class="btn ghost block" type="button" id="pcan" style="margin-top:10px;background:transparent;color:#fff;border-color:#2c3a30">Cancel</button>') +
      '</form></div></div>';
    root.innerHTML = html;
    $('#p1').focus();
    if ($('#pout')) $('#pout').onclick = signOut;
    if ($('#pcan')) $('#pcan').onclick = function () { location.hash = '#/more'; render(); };
    $('#pf').onsubmit = function (e) {
      e.preventDefault();
      var a = $('#p1').value.trim(), b2 = $('#p2').value.trim(), err = $('#perr');
      if (a !== b2) { err.textContent = 'The two PINs are not the same.'; err.hidden = false; return; }
      $('#pb').disabled = true;
      sb.rpc('set_my_pin', { p_new: a }).then(function (r) {
        $('#pb').disabled = false;
        if (r.error) { err.textContent = plainErr(r.error); err.hidden = false; return; }
        if (!r.data.ok) { err.textContent = r.data.reason; err.hidden = false; return; }
        toast('PIN saved');
        if (first) start(); else { location.hash = '#/more'; render(); }
      });
    };
  }

  function signOut() { sb.auth.signOut().then(function () { S = { me: null, customers: [], orders: [], skips: [], stock: [], settings: {}, staff: [], loaded: false }; showLogin(); }); }

  function start() {
    return sb.auth.getSession().then(function (r) {
      if (!r.data.session) return showLogin();
      return sb.rpc('whoami').then(function (w) {
        if (w.error || !w.data || !w.data.active) { return sb.auth.signOut().then(function () { showLogin(w.data && !w.data.active ? 'That sign in is switched off.' : ''); }); }
        S.me = w.data;
        if (w.data.must_change) return showNewPin(true);
        if (S.me.role === 'Driver') return driverHome();
        return loadAll().then(function () { document.getElementById('boot').hidden = true; render(); });
      });
    }).catch(function (e) { showLogin(plainErr(e)); });
  }

  /* ------------------------------------------------------------ driver (full driver app comes next) */
  function driverHome() {
    document.getElementById('boot').hidden = true;
    var d = todayIso();
    sb.rpc('driver_jobs', { p_date: d }).then(function (r) {
      var jobs = r.data || [];
      root.innerHTML = topbar() + '<div class="main" style="padding-bottom:30px"><h2>Today, ' + esc(ukDay(d)) + '</h2>' +
        (jobs.length ? '<div class="list">' + jobs.map(function (j) {
          return '<div class="item"><span class="size">' + esc(j.size) + '</span><div class="main2"><div class="h">' + esc(j.service) + ' · ' + esc(j.slot) + '</div>' +
            '<div class="sub">' + esc(j.site_address) + ' ' + esc(j.site_postcode || '') + '</div><div class="sub">' + esc(j.customer) + (j.phone ? ' · <a href="tel:' + esc(j.phone) + '">' + esc(j.phone) + '</a>' : '') + '</div>' +
            (j.site_notes ? '<div class="sub">' + esc(j.site_notes) + '</div>' : '') + '</div><span class="pill">#' + esc(j.order_no) + '</span></div>';
        }).join('') + '</div>' : '<div class="card empty">No jobs booked for today.</div>') +
        '<p class="muted small" style="margin-top:20px">The full driver app (run order, signatures, photos, WTNs) is coming next.</p>' +
        '<button class="btn ghost" id="dout">Sign out</button></div>';
      $('#dout').onclick = signOut;
      bindTop();
    });
  }

  /* ------------------------------------------------------------ shell */
  function topbar() {
    return '<div class="top"><span class="mark">LEG</span><div class="t"><div class="n">London Environmental Group</div><div class="s">Skip system</div></div>' +
      '<button class="who" id="who" title="Signed in">' + esc(S.me.name.split(' ')[0]) + '<span class="wrole"> · ' + esc(S.me.role) + '</span></button></div>';
  }
  function bindTop() { var w = $('#who'); if (w) w.onclick = function () { location.hash = '#/more'; }; }
  var TABS = [['home', 'Today', '#/'], ['orders', 'Orders', '#/orders'], ['skips', 'Skips out', '#/skips'], ['cust', 'Customers', '#/customers'], ['more', 'Settings', '#/more']];
  function shell(active, body) {
    root.innerHTML = '<div class="shell">' + topbar() +
      '<nav class="tabs">' + TABS.map(function (t) { return '<a href="' + t[2] + '" class="' + (t[0] === active ? 'on' : '') + '">' + icon(t[0]) + '<span>' + t[1] + '</span></a>'; }).join('') + '</nav>' +
      '<div class="main" id="main">' + body + '</div></div>';
    bindTop();
    window.scrollTo(0, 0);
  }

  function route() {
    var h = location.hash.replace(/^#\/?/, '');
    var p = h.split('/');
    return { name: p[0] || 'home', id: p[1] ? decodeURIComponent(p[1]) : '', q: p[2] ? decodeURIComponent(p[2]) : '' };
  }
  function render() {
    if (!S.me) return showLogin();
    if (S.me.role === 'Driver') return driverHome();
    var r = route();
    var f = {
      home: viewHome, orders: viewOrders, order: viewOrder, neworder: viewOrderForm, editorder: viewOrderForm,
      skips: viewSkips, customers: viewCustomers, customer: viewCustomer, newcustomer: viewCustomerForm, editcustomer: viewCustomerForm,
      more: viewMore, stock: viewStock, team: viewTeam, mypin: function () { showNewPin(false); }, imports: viewImports, import: viewImport, xero: viewXero
    }[r.name] || viewHome;
    f(r);
  }
  window.addEventListener('hashchange', function () { if (S.loaded || (S.me && S.me.role === 'Driver')) render(); });
  // back to the app after a while away: fresh numbers
  var lastLoad = Date.now();
  document.addEventListener('visibilitychange', function () {
    if (document.visibilityState === 'visible' && S.loaded && Date.now() - lastLoad > 60000 && !$('form[data-dirty]')) {
      lastLoad = Date.now(); loadAll().then(render).catch(function () { });
    }
  });
  function refresh() { lastLoad = Date.now(); return loadAll(); }

  /* ------------------------------------------------------------ Today */
  function orderLine(o) {
    var c = custById(o.customer_id) || {};
    var st = o.status === 'Done' ? '<span class="pill g">Done</span>' : o.status === 'Cancelled' ? '<span class="pill r">Cancelled</span>' : '<span class="pill y">Booked</span>';
    return '<a class="item" href="#/order/' + o.id + '"><span class="size">' + esc(o.size) + '</span><div class="main2"><div class="h">' + esc(o.service) + ' · ' + esc(c.name || '') + '</div>' +
      '<div class="sub">' + esc(o.site_address) + (o.site_postcode ? ', ' + esc(o.site_postcode) : '') + '</div><div class="sub">' + esc(ukDay(o.job_date)) + ' · ' + esc(o.slot) + (o.permit ? ' · Permit' : '') + '</div></div>' +
      '<div class="r"><div class="small muted">#' + o.order_no + '</div>' + st + '</div></a>';
  }
  function stockRows() {
    var out = {}; S.skips.forEach(function (s) { out[s.size] = (out[s.size] || 0) + 1; });
    return S.stock.map(function (s) { return { size: s.size, owned: s.owned, out: out[s.size] || 0, yard: s.owned - (out[s.size] || 0) }; });
  }
  function viewHome() {
    var d = todayIso(), t2 = addDays(d, 1);
    var live = S.orders.filter(function (o) { return o.status !== 'Cancelled'; });
    var today = live.filter(function (o) { return o.job_date === d; });
    var tom = live.filter(function (o) { return o.job_date === t2; });
    var long = S.skips.filter(function (s) { return daysSince(s.delivered_on) >= 28; }).length;
    var inYard = stockRows().reduce(function (a, r) { return a + Math.max(0, r.yard); }, 0);
    var hasStock = S.stock.some(function (s) { return s.owned > 0; });
    var body = '<div class="row sp" style="margin-bottom:12px"><div><h2 style="margin:0">' + esc(ukDay(d)) + '</h2><div class="muted small">Good ' + (new Date().getHours() < 12 ? 'morning' : 'afternoon') + ', ' + esc(S.me.name.split(' ')[0]) + '</div></div>' +
      '<a class="btn y" href="#/neworder">+ New order</a></div>' +
      '<div class="stats"><a class="stat hot" href="#/orders/day/' + d + '"><div class="v">' + today.length + '</div><div class="l">Jobs today</div></a>' +
      '<a class="stat" href="#/orders/day/' + t2 + '"><div class="v">' + tom.length + '</div><div class="l">Jobs tomorrow</div></a>' +
      '<a class="stat" href="#/skips"><div class="v">' + S.skips.length + '</div><div class="l">Skips out on hire</div></a>' +
      '<a class="stat" href="#/skips"><div class="v" style="color:' + (long ? 'var(--red)' : 'inherit') + '">' + long + '</div><div class="l">Out 28 days or more</div></a></div>' +
      '<div class="card"><div class="row sp"><h3 style="margin:0">Today\'s jobs</h3><a class="small" href="#/orders/day/' + d + '">See all</a></div><div class="list" style="margin-top:10px">' +
      (today.length ? today.map(orderLine).join('') : '<div class="empty">Nothing booked for today.</div>') + '</div></div>' +
      '<div class="card"><div class="row sp"><h3 style="margin:0">Skips in the yard</h3>' + (isMoney() ? '<a class="small" href="#/stock">Skip stock</a>' : '') + '</div>' +
      (hasStock ? '<div class="stats" style="margin:10px 0 0">' + stockRows().filter(function (r) { return r.owned || r.out; }).map(function (r) {
        return '<div class="stat"><div class="v" style="color:' + (r.yard <= 0 ? 'var(--red)' : 'inherit') + '">' + r.yard + '</div><div class="l">' + esc(r.size) + ' in yard · ' + r.out + ' out</div></div>';
      }).join('') + '</div><div class="muted small" style="margin-top:6px">' + inYard + ' in the yard in all.</div>'
        : '<p class="muted small">Put in how many of each size you own and the system works out how many are in the yard. ' + (isMoney() ? '<a href="#/stock">Set skip stock</a>' : 'A Director or Office login can set it.') + '</p>') + '</div>';
    shell('home', body);
  }

  /* ------------------------------------------------------------ Orders */
  var oFilt = { q: '', st: 'Booked' };
  function viewOrders(r) {
    var day = r.id === 'day' ? r.q : '';
    var body = '<div class="row sp"><h2>' + (day ? 'Jobs ' + esc(ukDay(day)) : 'Orders') + '</h2><a class="btn y" href="#/neworder">+ New order</a></div>' +
      (day ? '<a class="back" href="#/orders">&larr; All orders</a>' : '') +
      '<input class="search" id="oq" placeholder="Search order no, customer, address, postcode" value="' + esc(oFilt.q) + '">' +
      '<div class="chips" style="margin-top:10px">' + ['Booked', 'Done', 'Cancelled', 'All'].map(function (s) { return '<button class="chip' + (oFilt.st === s ? ' on' : '') + '" data-st="' + s + '">' + s + '</button>'; }).join('') + '</div>' +
      '<div class="list" id="ol"></div>';
    shell('orders', body);
    function draw() {
      var q = oFilt.q.toLowerCase().trim();
      var l = S.orders.filter(function (o) {
        if (day && o.job_date !== day) return false;
        if (!day && oFilt.st !== 'All' && o.status !== oFilt.st) return false;
        if (!q) return true;
        var c = custById(o.customer_id) || {};
        return (String(o.order_no) + ' ' + c.name + ' ' + o.site_address + ' ' + (o.site_postcode || '') + ' ' + o.size + ' ' + o.service).toLowerCase().indexOf(q) >= 0;
      });
      if (oFilt.st === 'Booked' && !day) l = l.slice().sort(function (a, b) { return a.job_date < b.job_date ? -1 : a.job_date > b.job_date ? 1 : a.order_no - b.order_no; });
      $('#ol').innerHTML = l.length ? l.slice(0, 300).map(orderLine).join('') + (l.length > 300 ? '<div class="muted small">Showing 300 of ' + l.length + '. Search to narrow it down.</div>' : '') : '<div class="card empty">No orders here yet. <a href="#/neworder">Take a new order</a></div>';
    }
    $('#oq').oninput = function () { oFilt.q = this.value; draw(); };
    $$('.chip[data-st]').forEach(function (b) { b.onclick = function () { oFilt.st = b.dataset.st; $$('.chip[data-st]').forEach(function (x) { x.classList.toggle('on', x === b); }); draw(); }; });
    draw();
  }

  function orderTotals(o) {
    var net = (+o.price || 0) + (o.permit ? (+o.permit_cost || 0) : 0);
    var vat = Math.round(net * vatRate()) / 100;
    return { net: net, vat: vat, total: Math.round((net + vat) * 100) / 100 };
  }
  function viewOrder(r) {
    var o = S.orders.filter(function (x) { return x.id === r.id; })[0];
    if (!o) return shell('orders', '<a class="back" href="#/orders">&larr; Orders</a><div class="card empty">That order was not found.</div>');
    var c = custById(o.customer_id) || {}, t = orderTotals(o);
    var body = '<a class="back" href="#/orders">&larr; Orders</a><div class="row sp"><h2>Order #' + o.order_no + '</h2>' +
      (o.status === 'Done' ? '<span class="pill g">Done</span>' : o.status === 'Cancelled' ? '<span class="pill r">Cancelled</span>' : '<span class="pill y">Booked</span>') + '</div>' +
      '<div class="card"><div class="row" style="margin-bottom:12px"><span class="size">' + esc(o.size) + '</span><div><div class="h" style="font-weight:800;font-size:17px">' + esc(o.service) + '</div><div class="muted">' + esc(ukDay(o.job_date)) + ' · ' + esc(o.slot) + '</div></div></div>' +
      '<div class="kv"><div>Customer</div><div><a href="#/customer/' + c.id + '">' + esc(c.name) + '</a></div>' +
      '<div>Site</div><div>' + esc(o.site_address) + (o.site_postcode ? ', ' + esc(o.site_postcode) : '') + '</div>' +
      '<div>Placed on</div><div>' + (o.placement === 'Road' ? 'Road' : 'Private land') + '</div>' +
      (o.permit || o.placement === 'Road' ? '<div>Permit</div><div>' + (o.permit ? 'Yes' + (o.permit_ref ? ', ref ' + esc(o.permit_ref) : '') : '<span class="pill r">On the road with no permit</span>') + '</div>' : '') +
      '<div>Waste</div><div>' + esc(o.waste_type || '') + '</div>' +
      (o.contact || o.phone ? '<div>Site contact</div><div>' + esc(o.contact || '') + (o.phone ? ' · <a href="tel:' + esc(o.phone) + '">' + esc(o.phone) + '</a>' : '') + '</div>' : '') +
      (o.customer_po ? '<div>Customer PO</div><div>' + esc(o.customer_po) + '</div>' : '') +
      (o.site_notes ? '<div>Notes</div><div>' + esc(o.site_notes) + '</div>' : '') +
      '<div>Payment</div><div>' + esc(o.pay_status) + '</div></div></div>' +
      '<div class="card"><h3>Price</h3><div class="totals"><span>' + esc(o.size) + ' ' + esc(o.service.toLowerCase()) + '</span><span>' + money(o.price) + '</span>' +
      (o.permit ? '<span>Permit</span><span>' + money(o.permit_cost || 0) + '</span>' : '') +
      '<span>VAT ' + vatRate() + '%</span><span>' + money(t.vat) + '</span><span><b>Total</b></span><span><b>' + money(t.total) + '</b></span></div></div>' +
      '<div class="acts">' + (o.status === 'Booked' ? '<button class="btn" id="odone">Mark done</button>' : '') +
      (o.status !== 'Booked' ? '<button class="btn ghost" id="oreopen">Back to booked</button>' : '') +
      '<a class="btn ghost" href="#/editorder/' + o.id + '">Edit</a>' + (o.status === 'Booked' ? '<button class="btn ghost" id="ocancel">Cancel</button>' : '') + '</div>' +
      '<p class="muted small">Taken ' + esc(uk(o.created_at)) + '. Marking a delivery done puts the skip on site; an exchange swaps it; a collection takes it off.</p>';
    shell('orders', body);
    function setStatus(st, ask) {
      if (ask && !confirm(ask)) return;
      sb.from('orders').update({ status: st }).eq('id', o.id).then(function (res) {
        if (res.error) return toast(plainErr(res.error), true);
        refresh().then(function () { var n = S.orders.filter(function (x) { return x.id === o.id; })[0]; toast(n && n.status === st ? 'Order #' + o.order_no + ': ' + st : 'Check the order, it did not change', !(n && n.status === st)); render(); });
      });
    }
    if ($('#odone')) $('#odone').onclick = function () { setStatus('Done'); };
    if ($('#oreopen')) $('#oreopen').onclick = function () { setStatus('Booked', 'Put this order back to Booked? Any skip it moved stays where it is: change it in Skips out if needed.'); };
    if ($('#ocancel')) $('#ocancel').onclick = function () { setStatus('Cancelled', 'Cancel order #' + o.order_no + '?'); };
  }

  function seg(name, opts, val) {
    return '<div class="seg" data-seg="' + name + '">' + opts.map(function (v) { var k = Array.isArray(v) ? v[0] : v, l = Array.isArray(v) ? v[1] : v; return '<button type="button" data-v="' + esc(k) + '" class="' + (k === val ? 'on' : '') + '">' + esc(l) + '</button>'; }).join('') + '</div>';
  }
  function bindSegs(form, onChange) {
    $$('[data-seg]', form).forEach(function (g) {
      $$('button', g).forEach(function (b) { b.onclick = function () { $$('button', g).forEach(function (x) { x.classList.toggle('on', x === b); }); form.setAttribute('data-dirty', '1'); if (onChange) onChange(g.dataset.seg, b.dataset.v); }; });
    });
  }
  function segVal(form, name) { var b = $('[data-seg="' + name + '"] button.on', form); return b ? b.dataset.v : ''; }

  function viewOrderForm(r) {
    var o = r.name === 'editorder' ? S.orders.filter(function (x) { return x.id === r.id; })[0] : null;
    var pre = {};
    if (!o && r.id === 'skip') { // book a collection or exchange from a skip on site
      var sk = S.skips.filter(function (x) { return x.id === r.q; })[0];
      if (sk) pre = { customer_id: sk.customer_id, size: sk.size, site_address: sk.site_address, site_postcode: sk.site_postcode, placement: sk.placement, waste_type: sk.waste_type, contact: sk.site_contact, phone: sk.site_phone, service: 'Collection' };
    }
    if (!o && r.id === 'cust') pre = { customer_id: r.q };
    var v = o || pre;
    var cust = v.customer_id ? custById(v.customer_id) : null;
    var wastes = S.settings.waste_types || ['General mixed'];
    var body = '<a class="back" href="' + (o ? '#/order/' + o.id : '#/orders') + '">&larr; ' + (o ? 'Order #' + o.order_no : 'Orders') + '</a><h2>' + (o ? 'Edit order #' + o.order_no : 'New skip order') + '</h2>' +
      '<form id="of" class="card f two" novalidate>' +
      '<div class="full"><label>Customer <span class="req">*</span></label><input id="ocust" list="custlist" autocomplete="off" placeholder="Start typing a customer name" value="' + esc(cust ? cust.name : '') + '">' +
      '<datalist id="custlist">' + S.customers.filter(function (c) { return !c.archived; }).map(function (c) { return '<option value="' + esc(c.name) + '">'; }).join('') + '</datalist>' +
      '<div class="small muted" id="ocusthint" style="margin-top:4px">Not on the list? <a href="#/newcustomer">Add a new customer</a> first.</div></div>' +
      '<div class="full"><label>Service <span class="req">*</span></label>' + seg('service', ['Delivery', 'Exchange', 'Collection', 'Wait and load'], v.service || 'Delivery') + '</div>' +
      '<div class="full"><label>Skip size <span class="req">*</span></label>' + seg('size', sizes(), v.size || '') + '</div>' +
      '<div class="full"><label>Site address <span class="req">*</span></label><input id="oaddr" value="' + esc(v.site_address || '') + '" placeholder="House number and street, town"></div>' +
      '<div><label>Postcode</label><input id="opc" value="' + esc(v.site_postcode || '') + '" autocapitalize="characters" placeholder="SL3 9PE"></div>' +
      '<div><label>Placed on <span class="req">*</span></label>' + seg('placement', [['Private', 'Private land'], ['Road', 'Road']], v.placement || 'Private') + '</div>' +
      '<div id="permitbox" class="full" ' + ((v.placement || 'Private') === 'Road' ? '' : 'hidden') + '><label>Permit</label>' + seg('permit', [['yes', 'Permit needed'], ['no', 'No permit']], v.permit === false && o ? 'no' : 'yes') +
      '<div class="f two" style="margin-top:10px"><div><label>Permit cost (ex VAT)</label><input id="opcost" inputmode="decimal" value="' + esc(v.permit_cost == null ? '' : v.permit_cost) + '" placeholder="e.g. 45"></div>' +
      '<div><label>Permit ref</label><input id="opref" value="' + esc(v.permit_ref || '') + '"></div></div></div>' +
      '<div><label>Waste type</label><select id="owaste">' + ['<option value=""></option>'].concat(wastes.map(function (w) { return '<option' + (w === v.waste_type ? ' selected' : '') + '>' + esc(w) + '</option>'; })).join('') + '</select></div>' +
      '<div><label>Job date <span class="req">*</span></label><input id="odate" type="date" value="' + esc(v.job_date || todayIso()) + '"></div>' +
      '<div><label>Time</label>' + seg('slot', ['AM', 'PM', 'Any'], v.slot || 'Any') + '</div>' +
      '<div><label>Price ex VAT <span class="req">*</span></label><input id="oprice" inputmode="decimal" value="' + esc(v.price == null ? '' : v.price) + '" placeholder="e.g. 260"></div>' +
      '<div><label>Site contact</label><input id="ocontact" value="' + esc(v.contact || '') + '"></div>' +
      '<div><label>Site phone</label><input id="ophone" inputmode="tel" value="' + esc(v.phone || '') + '"></div>' +
      '<div><label>Customer PO</label><input id="opo" value="' + esc(v.customer_po || '') + '"></div>' +
      '<div><label>Payment</label><select id="opay">' + ['Unpaid', 'Paid', 'On account', 'No charge'].map(function (p) { return '<option' + (p === (v.pay_status || 'Unpaid') ? ' selected' : '') + '>' + p + '</option>'; }).join('') + '</select></div>' +
      (o ? '<div><label>Status</label><select id="ostatus">' + ['Booked', 'Done', 'Cancelled'].map(function (p) { return '<option' + (p === o.status ? ' selected' : '') + '>' + p + '</option>'; }).join('') + '</select></div>' : '') +
      '<div class="full"><label>Site notes</label><textarea id="onotes" placeholder="Gate code, where to put it, access">' + esc(v.site_notes || '') + '</textarea></div>' +
      '<div class="full"><div class="totals" id="otot"></div></div>' +
      '<div class="full formerr" id="oerr" hidden></div>' +
      '<div class="full acts"><button class="btn" type="submit" id="osave">' + (o ? 'Save changes' : 'Book it') + '</button></div></form>';
    shell('orders', body);
    var form = $('#of');
    function tot() {
      var pr = num($('#oprice').value), pc = segVal(form, 'placement') === 'Road' && segVal(form, 'permit') === 'yes' ? num($('#opcost').value) || 0 : 0;
      if (pr == null || isNaN(pr)) { $('#otot').innerHTML = '<span class="muted">Put in the price to see the total.</span><span></span>'; return; }
      var t = orderTotals({ price: pr, permit: pc > 0, permit_cost: pc });
      $('#otot').innerHTML = '<span>Net</span><span>' + money(t.net) + '</span><span>VAT ' + vatRate() + '%</span><span>' + money(t.vat) + '</span><span><b>Total</b></span><span><b>' + money(t.total) + '</b></span>';
    }
    bindSegs(form, function (n, val) { if (n === 'placement') $('#permitbox').hidden = val !== 'Road'; tot(); });
    form.oninput = function () { form.setAttribute('data-dirty', '1'); tot(); };
    $('#ocust').onchange = function () {
      var c = S.customers.filter(function (x) { return normName(x.name) === normName($('#ocust').value); })[0];
      $('#ocusthint').innerHTML = c ? esc([c.contact, c.phone, c.terms].filter(Boolean).join(' · ')) : 'Not on the list? <a href="#/newcustomer">Add a new customer</a> first.';
      if (c && !$('#ocontact').value && c.contact) $('#ocontact').value = c.contact;
      if (c && !$('#ophone').value && c.phone) $('#ophone').value = c.phone;
    };
    tot();
    form.onsubmit = function (e) {
      e.preventDefault();
      var err = $('#oerr'), probs = [];
      $$('.bad', form).forEach(function (x) { x.classList.remove('bad'); });
      var c = S.customers.filter(function (x) { return normName(x.name) === normName($('#ocust').value); })[0];
      if (!c) { probs.push('Pick a customer from the list (or add them first).'); $('#ocust').classList.add('bad'); }
      var size = segVal(form, 'size'); if (!size) probs.push('Pick a skip size.');
      var addr = $('#oaddr').value.trim(); if (!addr) { probs.push('Put in the site address.'); $('#oaddr').classList.add('bad'); }
      var pc = $('#opc').value.trim().toUpperCase(); if (!postcodeOk(pc)) { probs.push('That postcode does not look right.'); $('#opc').classList.add('bad'); }
      var date = $('#odate').value; if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) { probs.push('Pick the job date.'); $('#odate').classList.add('bad'); }
      else if (!o && date < addDays(todayIso(), -60)) { probs.push('That job date is more than 60 days ago. Check it.'); $('#odate').classList.add('bad'); }
      var price = num($('#oprice').value); if (price == null || isNaN(price) || price < 0 || price > 100000) { probs.push('Put in the price ex VAT (numbers only).'); $('#oprice').classList.add('bad'); }
      var road = segVal(form, 'placement') === 'Road', permit = road && segVal(form, 'permit') === 'yes';
      var pcost = permit ? num($('#opcost').value) : null; if (permit && pcost != null && (isNaN(pcost) || pcost < 0)) { probs.push('The permit cost is not a number.'); $('#opcost').classList.add('bad'); }
      if (probs.length) { err.innerHTML = probs.map(esc).join('<br>'); err.hidden = false; err.scrollIntoView({ block: 'center' }); return; }
      err.hidden = true;
      var row = {
        customer_id: c.id, service: segVal(form, 'service'), size: size, site_address: addr, site_postcode: pc || null, placement: road ? 'Road' : 'Private',
        permit: permit, permit_cost: permit ? pcost : null, permit_ref: permit ? ($('#opref').value.trim() || null) : null, waste_type: $('#owaste').value || null,
        job_date: date, slot: segVal(form, 'slot') || 'Any', price: price, contact: $('#ocontact').value.trim() || null, phone: $('#ophone').value.trim() || null,
        customer_po: $('#opo').value.trim() || null, pay_status: $('#opay').value, site_notes: $('#onotes').value.trim() || null
      };
      if (o) row.status = $('#ostatus').value;
      var b = $('#osave'); b.disabled = true; b.textContent = 'Saving...';
      var q = o ? sb.from('orders').update(row).eq('id', o.id).select().single() : sb.from('orders').insert(row).select().single();
      q.then(function (res) {
        if (res.error) { b.disabled = false; b.textContent = o ? 'Save changes' : 'Book it'; err.textContent = plainErr(res.error); err.hidden = false; return; }
        var id = res.data.id, no = res.data.order_no;
        form.removeAttribute('data-dirty');
        refresh().then(function () {
          var back = S.orders.filter(function (x) { return x.id === id; })[0];
          if (!back || back.price != price || back.site_address !== addr) { toast('Saved, but check it: the stored order looks different', true); }
          else toast(o ? 'Order #' + no + ' saved' : 'Booked: order #' + no);
          location.hash = '#/order/' + id;
        });
      });
    };
  }

  /* ------------------------------------------------------------ Skips out */
  var sFilt = { q: '', size: 'All' };
  function viewSkips() {
    var szs = ['All'].concat(sizes().filter(function (s) { return S.skips.some(function (k) { return k.size === s; }); }));
    var body = '<div class="row sp"><h2>Skips out on hire</h2><span class="pill k">' + S.skips.length + ' out</span></div>' +
      '<input class="search" id="sq" placeholder="Search customer, address, postcode" value="' + esc(sFilt.q) + '">' +
      '<div class="chips" style="margin-top:10px">' + szs.map(function (s) { return '<button class="chip' + (sFilt.size === s ? ' on' : '') + '" data-sz="' + esc(s) + '">' + esc(s) + '</button>'; }).join('') + '</div>' +
      '<div class="list" id="sl"></div><p class="muted small">Longest out first. Green under 14 days, yellow 14 to 27, red 28 or more.</p>';
    shell('skips', body);
    function draw() {
      var q = sFilt.q.toLowerCase().trim();
      var l = S.skips.filter(function (s) {
        if (sFilt.size !== 'All' && s.size !== sFilt.size) return false;
        if (!q) return true; var c = custById(s.customer_id) || {};
        return (c.name + ' ' + s.site_address + ' ' + (s.site_postcode || '')).toLowerCase().indexOf(q) >= 0;
      });
      $('#sl').innerHTML = l.length ? l.map(function (s) {
        var d = daysSince(s.delivered_on), c = custById(s.customer_id) || {};
        return '<div class="item skipi" style="cursor:default"><div class="days ' + (d >= 28 ? 'r' : d >= 14 ? 'y' : 'g') + '"><b>' + d + '</b><span>days</span></div><span class="size">' + esc(s.size) + '</span>' +
          '<div class="main2"><div class="h">' + esc(c.name || '') + '</div><div class="sub">' + esc(s.site_address) + (s.site_postcode ? ', ' + esc(s.site_postcode) : '') + '</div>' +
          '<div class="sub">Since ' + esc(uk(s.delivered_on)) + (s.placement ? ' · ' + (s.placement === 'Road' ? 'Road' : 'Private') : '') + (s.notes ? ' · ' + esc(s.notes) : '') + '</div></div>' +
          '<div class="r skipbtns"><a class="btn sm" href="#/neworder/skip/' + s.id + '">Book a job</a><button class="btn sm ghost" data-col="' + s.id + '">Mark collected</button></div></div>';
      }).join('') : '<div class="card empty">' + (S.skips.length ? 'Nothing matches.' : 'No skips out yet. They appear when a delivery is marked done, or ' + (isMoney() ? '<a href="#/import/skips">import the ones already out</a>.' : 'when the office imports them.')) + '</div>';
      $$('[data-col]').forEach(function (b) {
        b.onclick = function () {
          var s = S.skips.filter(function (x) { return x.id === b.dataset.col; })[0], c = custById(s.customer_id) || {};
          var when = prompt('Collected from ' + s.site_address + ' (' + c.name + ').\nDate collected (dd/mm/yyyy):', uk(todayIso()));
          if (when == null) return;
          var pd = A.parseDate(when);
          if (!pd.ok || !pd.v) return toast('That date is not right. Use dd/mm/yyyy.', true);
          if (pd.v < String(s.delivered_on).slice(0, 10)) return toast('Collected cannot be before it was delivered (' + uk(s.delivered_on) + ').', true);
          if (pd.v > todayIso()) return toast('Collected cannot be in the future.', true);
          sb.from('skips_out').update({ collected_on: pd.v }).eq('id', s.id).then(function (res) {
            if (res.error) return toast(plainErr(res.error), true);
            refresh().then(function () { toast(S.skips.some(function (x) { return x.id === s.id; }) ? 'Check it, the skip still shows as out' : 'Marked collected', S.skips.some(function (x) { return x.id === s.id; })); viewSkips(); });
          });
        };
      });
    }
    $('#sq').oninput = function () { sFilt.q = this.value; draw(); };
    $$('.chip[data-sz]').forEach(function (b) { b.onclick = function () { sFilt.size = b.dataset.sz; $$('.chip[data-sz]').forEach(function (x) { x.classList.toggle('on', x === b); }); draw(); }; });
    draw();
  }

  /* ------------------------------------------------------------ Customers */
  var cFilt = { q: '' };
  function viewCustomers() {
    var body = '<div class="row sp"><h2>Customers</h2><a class="btn y" href="#/newcustomer">+ New customer</a></div>' +
      '<input class="search" id="cq" placeholder="Search name, contact, email, phone, postcode" value="' + esc(cFilt.q) + '">' +
      '<div class="muted small" style="margin:8px 0">' + S.customers.filter(function (c) { return !c.archived; }).length + ' customers' + (isMoney() ? ' · <a href="#/import/customers">Import from Xero</a>' : '') + '</div><div class="list" id="cl"></div>';
    shell('cust', body);
    function draw() {
      var q = cFilt.q.toLowerCase().trim();
      var outBy = {}; S.skips.forEach(function (s) { outBy[s.customer_id] = (outBy[s.customer_id] || 0) + 1; });
      var l = S.customers.filter(function (c) { return !c.archived && (!q || [c.name, c.contact, c.email, c.phone, c.billing_postcode, c.ref].join(' ').toLowerCase().indexOf(q) >= 0); });
      $('#cl').innerHTML = l.length ? l.slice(0, 300).map(function (c) {
        return '<a class="item" href="#/customer/' + c.id + '"><div class="main2"><div class="h">' + esc(c.name) + '</div><div class="sub">' + esc([c.contact, c.phone, c.email].filter(Boolean).join(' · ') || 'No contact details yet') + '</div></div>' +
          '<div class="r">' + (outBy[c.id] ? '<span class="pill k">' + outBy[c.id] + ' out</span>' : '') + '<div class="small muted">' + esc(c.terms) + '</div></div></a>';
      }).join('') + (l.length > 300 ? '<div class="muted small">Showing 300 of ' + l.length + '. Search to narrow it down.</div>' : '') : '<div class="card empty">No customers found.</div>';
    }
    $('#cq').oninput = function () { cFilt.q = this.value; draw(); };
    draw();
  }
  function viewCustomer(r) {
    var c = custById(r.id);
    if (!c) return shell('cust', '<a class="back" href="#/customers">&larr; Customers</a><div class="card empty">That customer was not found.</div>');
    var os = S.orders.filter(function (o) { return o.customer_id === c.id; });
    var ss = S.skips.filter(function (s) { return s.customer_id === c.id; });
    var body = '<a class="back" href="#/customers">&larr; Customers</a><div class="row sp"><h2>' + esc(c.name) + '</h2><span class="pill">' + esc(c.ref) + '</span></div>' +
      '<div class="card"><div class="kv">' +
      '<div>Type</div><div>' + esc(c.kind) + '</div>' +
      '<div>Contact</div><div>' + esc(c.contact || '') + '</div>' +
      '<div>Phone</div><div>' + (c.phone ? '<a href="tel:' + esc(c.phone) + '">' + esc(c.phone) + '</a>' : '') + '</div>' +
      '<div>Email</div><div>' + esc(c.email || '') + '</div>' +
      (c.invoice_email ? '<div>Invoices to</div><div>' + esc(c.invoice_email) + '</div>' : '') +
      '<div>Billing address</div><div>' + esc(c.billing_address || '') + (c.billing_postcode ? ', ' + esc(c.billing_postcode) : '') + '</div>' +
      '<div>Payment terms</div><div>' + esc(c.terms) + '</div>' +
      (c.notes ? '<div>Notes</div><div>' + esc(c.notes) + '</div>' : '') + '</div>' +
      '<div class="row" style="margin-top:14px"><a class="btn sm" href="#/neworder/cust/' + c.id + '">+ New order</a><a class="btn sm ghost" href="#/editcustomer/' + c.id + '">Edit</a></div></div>' +
      '<div class="card"><h3>Skips on site (' + ss.length + ')</h3><div class="list">' + (ss.length ? ss.map(function (s) { var d = daysSince(s.delivered_on); return '<div class="item" style="cursor:default"><div class="days ' + (d >= 28 ? 'r' : d >= 14 ? 'y' : 'g') + '"><b>' + d + '</b><span>days</span></div><span class="size">' + esc(s.size) + '</span><div class="main2"><div class="sub">' + esc(s.site_address) + (s.site_postcode ? ', ' + esc(s.site_postcode) : '') + '</div></div></div>'; }).join('') : '<div class="muted small">None out right now.</div>') + '</div></div>' +
      '<div class="card"><h3>Orders (' + os.length + ')</h3><div class="list">' + (os.length ? os.slice(0, 50).map(orderLine).join('') : '<div class="muted small">No orders yet.</div>') + '</div></div>';
    shell('cust', body);
  }
  function viewCustomerForm(r) {
    var c = r.name === 'editcustomer' ? custById(r.id) : null, v = c || {};
    var terms = S.settings.terms || ['Pay on order', '7 days', '14 days', '30 days', 'End of month'];
    if (v.terms && terms.indexOf(v.terms) < 0) terms = terms.concat([v.terms]);
    var body = '<a class="back" href="' + (c ? '#/customer/' + c.id : '#/customers') + '">&larr; ' + (c ? esc(c.name) : 'Customers') + '</a><h2>' + (c ? 'Edit customer' : 'New customer') + '</h2>' +
      '<form id="cf" class="card f two" novalidate>' +
      '<div class="full"><label>Name <span class="req">*</span></label><input id="cname" value="' + esc(v.name || '') + '" placeholder="Business or person"></div>' +
      '<div><label>Type</label>' + seg('kind', ['Business', 'Private'], v.kind || 'Business') + '</div>' +
      '<div><label>Payment terms</label><select id="cterms">' + terms.map(function (t) { return '<option' + (t === (v.terms || '30 days') ? ' selected' : '') + '>' + esc(t) + '</option>'; }).join('') + '</select></div>' +
      '<div><label>Contact name</label><input id="ccontact" value="' + esc(v.contact || '') + '"></div>' +
      '<div><label>Phone</label><input id="cphone" inputmode="tel" value="' + esc(v.phone || '') + '"></div>' +
      '<div><label>Email</label><input id="cemail" type="email" inputmode="email" value="' + esc(v.email || '') + '"></div>' +
      '<div><label>Invoice email (if different)</label><input id="cinv" type="email" inputmode="email" value="' + esc(v.invoice_email || '') + '"></div>' +
      '<div class="full"><label>Billing address</label><input id="caddr" value="' + esc(v.billing_address || '') + '"></div>' +
      '<div><label>Billing postcode</label><input id="cpc" autocapitalize="characters" value="' + esc(v.billing_postcode || '') + '"></div>' +
      '<div class="full"><label>Notes</label><textarea id="cnotes">' + esc(v.notes || '') + '</textarea></div>' +
      (c ? '<div class="full"><label><input type="checkbox" id="carch" style="width:auto"' + (c.archived ? ' checked' : '') + '> Archived (hidden from lists, history kept)</label></div>' : '') +
      '<div class="full formerr" id="cerr" hidden></div><div class="full acts"><button class="btn" type="submit" id="csave">' + (c ? 'Save changes' : 'Add customer') + '</button></div></form>';
    shell('cust', body);
    var form = $('#cf');
    bindSegs(form);
    form.oninput = function () { form.setAttribute('data-dirty', '1'); };
    form.onsubmit = function (e) {
      e.preventDefault();
      var err = $('#cerr'), probs = []; $$('.bad', form).forEach(function (x) { x.classList.remove('bad'); });
      var name = $('#cname').value.trim().replace(/\s+/g, ' ');
      if (!name) { probs.push('Put in the customer name.'); $('#cname').classList.add('bad'); }
      else if (S.customers.some(function (x) { return normName(x.name) === normName(name) && (!c || x.id !== c.id); })) { probs.push('A customer called that is already in the system.'); $('#cname').classList.add('bad'); }
      if (!emailOk($('#cemail').value)) { probs.push('That email does not look right.'); $('#cemail').classList.add('bad'); }
      if (!emailOk($('#cinv').value)) { probs.push('That invoice email does not look right.'); $('#cinv').classList.add('bad'); }
      if (!postcodeOk($('#cpc').value)) { probs.push('That postcode does not look right.'); $('#cpc').classList.add('bad'); }
      if (probs.length) { err.innerHTML = probs.map(esc).join('<br>'); err.hidden = false; return; }
      var row = { name: name, kind: segVal(form, 'kind') || 'Business', terms: $('#cterms').value, contact: $('#ccontact').value.trim() || null, phone: $('#cphone').value.trim() || null,
        email: $('#cemail').value.trim() || null, invoice_email: $('#cinv').value.trim() || null, billing_address: $('#caddr').value.trim() || null,
        billing_postcode: $('#cpc').value.trim().toUpperCase() || null, notes: $('#cnotes').value.trim() || null };
      if (c) row.archived = $('#carch').checked;
      var b = $('#csave'); b.disabled = true;
      (c ? sb.from('customers').update(row).eq('id', c.id).select().single() : sb.from('customers').insert(row).select().single()).then(function (res) {
        if (res.error) { b.disabled = false; err.textContent = plainErr(res.error); err.hidden = false; return; }
        var id = res.data.id; form.removeAttribute('data-dirty');
        refresh().then(function () {
          var back = custById(id);
          toast(back && back.name === name ? (c ? 'Customer saved' : 'Customer added') : 'Saved, but check it', !(back && back.name === name));
          location.hash = '#/customer/' + id;
        });
      });
    };
  }

  /* ------------------------------------------------------------ Settings */
  function viewMore() {
    var body = '<h2>Settings</h2><div class="list">' +
      (isMoney() ? '<a class="item" href="#/stock"><div class="main2"><div class="h">Skip stock</div><div class="sub">How many of each size you own; the yard count works itself out</div></div></a>' : '') +
      (isMoney() ? '<a class="item" href="#/imports"><div class="main2"><div class="h">Import from a spreadsheet</div><div class="sub">Customers from Xero, invoices from Xero, skips already out</div></div></a>' : '') +
      (isMoney() ? '<a class="item" href="#/xero"><div class="main2"><div class="h">Invoices from Xero</div><div class="sub">What has gone out: by month, by size, by customer</div></div></a>' : '') +
      (isDirector() ? '<a class="item" href="#/team"><div class="main2"><div class="h">Team and logins</div><div class="sub">Add people, give starting PINs, switch logins off</div></div></a>' : '') +
      '<a class="item" href="#/mypin"><div class="main2"><div class="h">Change my PIN</div><div class="sub">Signed in as ' + esc(S.me.name) + ' (' + esc(S.me.username) + '), ' + esc(S.me.role) + '</div></div></a>' +
      '<button class="item" id="mout" style="text-align:left;font:inherit"><div class="main2"><div class="h">Sign out</div></div></button></div>' +
      '<p class="muted small" style="margin-top:18px">Help: WhatsApp ApexLine on +44 7949 088642.</p>';
    shell('more', body);
    $('#mout').onclick = signOut;
  }

  function viewStock() {
    if (!isMoney()) return viewMore();
    var rows = stockRows();
    var body = '<a class="back" href="#/more">&larr; Settings</a><h2>Skip stock</h2>' +
      '<form id="stf" class="card"><p class="muted small" style="margin-top:0">Put in how many of each size you own in total (in the yard and out on hire). Out on hire comes from Skips out.</p>' +
      '<div class="stock" style="font-size:12px;font-weight:700;color:var(--muted)"><span>Size</span><span>Own</span><span>Out</span><span>In yard</span></div>' +
      rows.map(function (r) { return '<div class="stock" style="margin-top:8px"><span class="size">' + esc(r.size) + '</span><input inputmode="numeric" data-size="' + esc(r.size) + '" value="' + r.owned + '"><b style="text-align:center">' + r.out + '</b><b style="text-align:center" data-yard="' + esc(r.size) + '">' + r.yard + '</b></div>'; }).join('') +
      '<div class="row" style="margin-top:14px"><input id="newsize" placeholder="Add a size, e.g. 20yd RoRo" style="flex:1;padding:10px;border-radius:10px;border:1px solid #d5dbd7"><button class="btn ghost sm" type="button" id="addsize">Add size</button></div>' +
      '<div class="formerr" id="sterr" hidden style="margin-top:10px"></div><div class="acts"><button class="btn" type="submit" id="stsave">Save skip stock</button></div></form>';
    shell('more', body);
    var form = $('#stf');
    form.oninput = function (e) { form.setAttribute('data-dirty', '1'); var i = e.target; if (i.dataset.size) { var r = rows.filter(function (x) { return x.size === i.dataset.size; })[0]; var n = parseInt(i.value, 10); $('[data-yard="' + i.dataset.size + '"]').textContent = isNaN(n) ? '?' : n - r.out; } };
    $('#addsize').onclick = function () {
      var s = $('#newsize').value.trim();
      if (!s) return; if (s.length > 20) return toast('Keep the size short, e.g. 20yd RoRo', true);
      if (S.stock.some(function (x) { return x.size.toLowerCase() === s.toLowerCase(); })) return toast('That size is already there', true);
      sb.from('skip_stock').insert({ size: s, owned: 0, sort: S.stock.length + 1 }).then(function (res) {
        if (res.error) return toast(plainErr(res.error), true);
        var l = (S.settings.sizes || []).concat([s]);
        sb.from('settings').upsert({ key: 'sizes', value: l }).then(function () { refresh().then(function () { toast('Size added'); viewStock(); }); });
      });
    };
    form.onsubmit = function (e) {
      e.preventDefault();
      var ups = [], bad = [];
      $$('input[data-size]', form).forEach(function (i) {
        var n = i.value.trim() === '' ? 0 : Number(i.value.trim()), r = rows.filter(function (x) { return x.size === i.dataset.size; })[0];
        if (!/^\d{0,4}$/.test(i.value.trim())) { bad.push(i.dataset.size + ': whole numbers only'); return; }
        if (n < r.out) bad.push(i.dataset.size + ': you have ' + r.out + ' out on hire, so you own at least ' + r.out);
        if (n !== r.owned) ups.push({ size: i.dataset.size, owned: n });
      });
      if (bad.length) { $('#sterr').innerHTML = bad.map(esc).join('<br>'); $('#sterr').hidden = false; return; }
      if (!ups.length) return toast('Nothing changed');
      $('#stsave').disabled = true;
      Promise.all(ups.map(function (u) { return sb.from('skip_stock').update({ owned: u.owned }).eq('size', u.size); })).then(function (rs) {
        var e2 = rs.filter(function (r) { return r.error; })[0];
        if (e2) { $('#stsave').disabled = false; return toast(plainErr(e2.error), true); }
        form.removeAttribute('data-dirty');
        refresh().then(function () {
          var ok = ups.every(function (u) { return S.stock.some(function (s) { return s.size === u.size && s.owned === u.owned; }); });
          toast(ok ? 'Skip stock saved' : 'Check it, the numbers did not all save', !ok); viewStock();
        });
      });
    };
  }

  function viewTeam() {
    if (!isDirector()) return viewMore();
    sb.rpc('staff_login_status').then(function (st) {
      var stat = {}; (st.data || []).forEach(function (x) { stat[x.staff_id] = x; });
      var body = '<a class="back" href="#/more">&larr; Settings</a><h2>Team and logins</h2>' +
        '<div class="card"><p class="muted small" style="margin-top:0">Director: everything. Office: everything but the team. Booking: customers, orders, skips (no imports, no Xero figures). Driver: today\'s jobs only for now. Directors have 6 number PINs, everyone else 4. Five wrong PINs lock a login for 15 minutes; a new starting PIN unlocks it.</p></div>' +
        '<div class="list">' + S.staff.map(function (p) {
          var s = stat[p.id] || {};
          var state = !p.active ? '<span class="pill r">Switched off</span>' : s.locked ? '<span class="pill r">Locked</span>' : !s.has_pin ? '<span class="pill y">No PIN yet</span>' : s.must_change ? '<span class="pill y">Starting PIN not used yet</span>' : '<span class="pill g">Ready</span>';
          var me = p.id === S.me.staff_id;
          return '<div class="item" style="cursor:default"><div class="main2"><div class="h">' + esc(p.name) + (me ? ' (you)' : '') + '</div><div class="sub">Sign in name: <b>' + esc(p.username) + '</b> · ' + esc(p.role) + (s.last_login ? ' · last in ' + esc(uk(s.last_login)) : '') + '</div><div style="margin-top:4px">' + state + '</div></div>' +
            (me ? '' : '<div class="r" style="display:flex;flex-direction:column;gap:6px"><button class="btn sm" data-pin="' + p.id + '">Starting PIN</button><button class="btn sm ghost" data-act="' + p.id + '">' + (p.active ? 'Switch off' : 'Switch on') + '</button></div>') + '</div>';
        }).join('') + '</div>' +
        '<form id="tf" class="card f two" style="margin-top:14px" novalidate><h3 class="full" style="margin:0">Add a person</h3>' +
        '<div><label>Name</label><input id="tname" placeholder="e.g. Danielle Smith"></div><div><label>Sign in name</label><input id="tuser" autocapitalize="none" placeholder="e.g. danielle"></div>' +
        '<div class="full"><label>Role</label>' + seg('role', ['Office', 'Booking', 'Driver', 'Director'], 'Office') + '</div>' +
        '<div class="full formerr" id="terr" hidden></div><div class="full"><button class="btn" type="submit">Add person</button></div></form>' +
        '<div id="pinshow"></div>';
      shell('more', body);
      var form = $('#tf'); bindSegs(form);
      $('#tname').oninput = function () { if (!$('#tuser').dataset.touched) $('#tuser').value = $('#tname').value.trim().split(/\s+/)[0].toLowerCase().replace(/[^a-z0-9._-]/g, ''); };
      $('#tuser').oninput = function () { this.dataset.touched = '1'; };
      form.onsubmit = function (e) {
        e.preventDefault();
        var n = $('#tname').value.trim(), u = $('#tuser').value.trim().toLowerCase(), err = $('#terr');
        if (!n) { err.textContent = 'Put in their name.'; err.hidden = false; return; }
        if (!/^[a-z0-9._-]{2,30}$/.test(u)) { err.textContent = 'Sign in name: 2 to 30 letters or numbers, no spaces.'; err.hidden = false; return; }
        if (S.staff.some(function (x) { return x.username.toLowerCase() === u; })) { err.textContent = 'Someone already signs in as ' + u + '.'; err.hidden = false; return; }
        sb.from('staff').insert({ name: n, username: u, role: segVal(form, 'role') }).select().single().then(function (res) {
          if (res.error) { err.textContent = plainErr(res.error); err.hidden = false; return; }
          refresh().then(function () { toast(n + ' added. Now give them a starting PIN.'); viewTeam(); });
        });
      };
      $$('[data-pin]').forEach(function (b) {
        b.onclick = function () {
          var p = S.staff.filter(function (x) { return x.id === b.dataset.pin; })[0];
          if (!confirm('Give ' + p.name + ' a new starting PIN? Their old PIN stops working and they pick their own the first time they sign in.')) return;
          sb.rpc('set_start_pin', { p_staff: p.id }).then(function (res) {
            if (res.error || !res.data.ok) return toast(res.error ? plainErr(res.error) : res.data.reason, true);
            $('#pinshow').innerHTML = '<div class="card" style="border-color:var(--yellow)"><h3>Starting PIN for ' + esc(p.name) + '</h3><div class="pinbig">' + esc(res.data.pin) + '</div>' +
              '<p class="small">Sign in name <b>' + esc(p.username) + '</b>. Tell them in person or by phone. It is shown once and works once: they pick their own PIN straight after.</p></div>';
            $('#pinshow').scrollIntoView({ block: 'center' });
            sb.rpc('staff_login_status').then(function () { });
          });
        };
      });
      $$('[data-act]').forEach(function (b) {
        b.onclick = function () {
          var p = S.staff.filter(function (x) { return x.id === b.dataset.act; })[0];
          if (p.active && !confirm('Switch off ' + p.name + '? They will not be able to sign in.')) return;
          sb.from('staff').update({ active: !p.active }).eq('id', p.id).then(function (res) {
            if (res.error) return toast(plainErr(res.error), true);
            refresh().then(function () { toast(p.name + (p.active ? ' switched off' : ' switched on')); viewTeam(); });
          });
        };
      });
    });
  }

  /* ------------------------------------------------------------ Imports */
  // The same three steps for every import: get the template, upload, check, then Add. Nothing is emailed.
  function H(h) { return A.norm(String(h || '').replace(/^\*/, '')).replace(/ /g, ''); }
  function pick(row, map, keys) { for (var i = 0; i < keys.length; i++) { var k = map[keys[i]]; if (k != null && String(row[k] || '').trim() !== '') return String(row[k]).trim(); } return ''; }
  function headMap(headers) { var m = {}; headers.forEach(function (h, i) { var k = H(h); if (k && m[k] == null) m[k] = i; }); return m; }
  function termsFrom(day, term) {
    var d = parseInt(day, 10); term = String(term || '').toUpperCase();
    if (!term && !d) return '';
    if (/DAYSAFTERBILLDATE|DAYS AFTER/.test(term) && d) return d + ' days';
    if (/OFFOLLOWINGMONTH|FOLLOWING MONTH/.test(term) && d) return 'Day ' + d + ' of the next month';
    if (/DAYSAFTERBILLMONTH|END OF/.test(term)) return d ? d + ' days after month end' : 'End of month';
    if (/OFCURRENTMONTH|CURRENT MONTH/.test(term) && d) return 'Day ' + d + ' of the month';
    return d ? d + ' days' : '';
  }
  function parseSize(t) {
    t = String(t || '').toLowerCase();
    var m = /(\d{1,2})\s*(?:-|\s)?\s*(?:yd|yds|yard|yards|cu\.?\s*yd|cubic)/.exec(t);
    var s = m ? m[1] + 'yd' : '';
    if (/\bro\s*-?\s*ro\b|roll on/.test(t)) return s ? s + ' RoRo' : 'RoRo';
    if (/\bgrab\b/.test(t)) { var g = /(\d{1,2})\s*t(?:onne)?\b/.exec(t); return g ? g[1] + 't grab' : 'Grab'; }
    if (/\bmini\b/.test(t) && !s) return '';
    return s;
  }
  function parseService(t) {
    t = String(t || '').toLowerCase();
    if (/exchange|exch\b|swap/.test(t)) return 'Exchange';
    if (/wait\s*(&|and|n)?\s*load|w\s*&\s*l\b/.test(t)) return 'Wait and load';
    if (/collect/.test(t)) return 'Collection';
    if (/permit/.test(t)) return 'Permit';
    if (/deliver|hire|skip/.test(t)) return 'Delivery';
    return '';
  }
  var IMP = {
    customers: {
      title: 'Customers', sub: 'From Xero: Contacts, All contacts, Export (CSV). Or fill our template.',
      template: [['Name', 'Contact', 'Email', 'Invoice email', 'Phone', 'Billing address', 'Postcode', 'Payment terms', 'Notes'],
        ['Example Builders Ltd', 'Sam Smith', 'sam@example.co.uk', 'accounts@example.co.uk', '07700 900123', '1 High Street, Slough', 'SL1 1AA', '30 days', 'Delete this example row']],
      parse: function (headers, rows) {
        var m = headMap(headers);
        if (m.contactname == null && m.name == null) return { error: 'This file has no ContactName or Name column. Use the Xero contacts export or our template.' };
        var have = {}; S.customers.forEach(function (c) { have[normName(c.name)] = c; });
        var seen = {};
        return {
          rows: rows.map(function (r, i) {
            var name = pick(r, m, ['contactname', 'name']).replace(/\s+/g, ' ');
            var fl = [pick(r, m, ['firstname']), pick(r, m, ['lastname'])].filter(Boolean).join(' ');
            var po = ['poaddressline1', 'poaddressline2', 'poaddressline3', 'poaddressline4', 'pocity', 'poregion'].map(function (k) { return pick(r, m, [k]); }).filter(Boolean);
            var sa = ['saaddressline1', 'saaddressline2', 'saaddressline3', 'saaddressline4', 'sacity', 'saregion'].map(function (k) { return pick(r, m, [k]); }).filter(Boolean);
            var addr = pick(r, m, ['billingaddress', 'address']) || (po.length ? po : sa).join(', ');
            var pc = (pick(r, m, ['postcode', 'billingpostcode']) || (po.length ? pick(r, m, ['popostalcode']) : pick(r, m, ['sapostalcode'])) || pick(r, m, ['popostalcode', 'sapostalcode'])).toUpperCase();
            var phone = pick(r, m, ['phone', 'phonenumber', 'mobilenumber', 'mobile', 'ddinumber']);
            var email = pick(r, m, ['email', 'emailaddress']);
            var out = { name: name, contact: pick(r, m, ['contact', 'poattentionto']) || fl, email: email, invoice_email: pick(r, m, ['invoiceemail']), phone: phone,
              billing_address: addr, billing_postcode: pc, terms: pick(r, m, ['paymentterms', 'terms']) || termsFrom(pick(r, m, ['duedatesalesday']), pick(r, m, ['duedatesalesterm'])),
              notes: pick(r, m, ['notes']), xero_account: pick(r, m, ['accountnumber']) };
            var st = 'new', why = '';
            if (!name) { st = 'bad'; why = 'No name'; }
            else if (/delete this example/i.test(out.notes)) { st = 'bad'; why = 'Example row'; }
            else if (have[normName(name)]) { st = 'have'; why = 'Already in the system'; }
            else if (seen[normName(name)]) { st = 'have'; why = 'Twice in this file'; }
            else if (email && !emailOk(email)) { why = 'Email looks wrong, check after'; }
            if (name) seen[normName(name)] = 1;
            return { line: i + 2, data: out, st: st, why: why, on: st === 'new' };
          })
        };
      },
      cols: [['Name', 'name'], ['Contact', 'contact'], ['Email', 'email'], ['Phone', 'phone'], ['Billing address', 'billing_address'], ['Postcode', 'billing_postcode'], ['Terms', 'terms']],
      commit: function (rows, file) { return sb.rpc('import_customers', { p_rows: rows, p_file: file }); },
      untick: 'Xero exports suppliers too. Untick any supplier before you press Add.'
    },
    invoices: {
      title: 'Invoices from Xero', sub: 'From Xero: Business, Invoices, Export (CSV), pick the dates. A record and report only: nothing is charged or emailed.',
      parse: function (headers, rows) {
        var m = headMap(headers);
        if (m.invoicenumber == null || m.contactname == null) return { error: 'This is not a Xero invoice export: it needs InvoiceNumber and ContactName columns.' };
        var have = {}; (S.xeroKeys || []).forEach(function (k) { have[k] = 1; });
        var pos = {}, seen = {};
        return {
          rows: rows.map(function (r, i) {
            var no = pick(r, m, ['invoicenumber']);
            pos[no] = (pos[no] || 0) + 1;
            var desc = pick(r, m, ['description']);
            var idt = A.parseDate(pick(r, m, ['invoicedate'])), ddt = A.parseDate(pick(r, m, ['duedate']));
            var la = num(pick(r, m, ['lineamount'])), qty = num(pick(r, m, ['quantity'])), ua = num(pick(r, m, ['unitamount']));
            if ((la == null || isNaN(la)) && qty != null && ua != null && !isNaN(qty) && !isNaN(ua)) la = Math.round(qty * ua * 100) / 100;
            var out = { line_key: no + '#' + pos[no], invoice_no: no, invoice_date: idt.ok ? idt.v : '', due_date: ddt.ok ? ddt.v : '', contact_name: pick(r, m, ['contactname']),
              reference: pick(r, m, ['reference']), description: desc, quantity: qty == null || isNaN(qty) ? '' : qty, unit_amount: ua == null || isNaN(ua) ? '' : ua,
              line_amount: la == null || isNaN(la) ? '' : la, tax_amount: (num(pick(r, m, ['taxamount'])) || '') + '', invoice_total: (num(pick(r, m, ['total'])) || '') + '',
              status: pick(r, m, ['status']), size: parseSize(desc), service: parseService(desc) };
            var st = 'new', why = '';
            if (!no) { st = 'bad'; why = 'No invoice number'; }
            else if (!out.invoice_date) { st = 'bad'; why = 'Invoice date not readable'; }
            else if (/^(void|deleted|draft)$/i.test(out.status)) { st = 'bad'; why = out.status + ' in Xero, left out'; }
            else if (have[out.line_key]) { st = 'have'; why = 'Already imported'; }
            else if (seen[out.line_key]) { st = 'have'; why = 'Twice in this file'; }
            else if (!out.size) { why = 'No skip size in the description'; }
            seen[out.line_key] = 1;
            return { line: i + 2, data: out, st: st, why: why, on: st === 'new' };
          })
        };
      },
      cols: [['Invoice', 'invoice_no'], ['Date', 'invoice_date'], ['Customer', 'contact_name'], ['Description', 'description'], ['Net', 'line_amount'], ['Size', 'size'], ['Service', 'service']],
      commit: function (rows, file) { return sb.rpc('import_xero_invoices', { p_rows: rows, p_file: file }); }
    },
    skips: {
      title: 'Skips already out on site', sub: 'Skips that are out on hire right now. Fill our template, one row per skip.',
      template: [['Customer', 'Site address', 'Postcode', 'Skip size', 'Date delivered', 'Road or private', 'Waste type', 'Site contact', 'Site phone', 'Notes'],
        ['Example Builders Ltd', '12 Station Road, Slough', 'SL1 2AB', '8yd', '01/12/2026', 'Private', 'General mixed', 'Sam', '07700 900123', 'Delete this example row']],
      parse: function (headers, rows) {
        var m = headMap(headers);
        if (m.customer == null || m.siteaddress == null || m.skipsize == null) return { error: 'This file needs Customer, Site address and Skip size columns. Use our template.' };
        var open = {}; S.skips.forEach(function (s) { var c = custById(s.customer_id); open[normName(c && c.name) + '|' + siteKey(s.site_address, s.site_postcode) + '|' + s.size] = 1; });
        // any skip already recorded at that site from that date on (exchanged or collected since): never put it back
        var since = {}; (S.allSkips || []).forEach(function (s) { var c = custById(s.customer_id); var k2 = normName(c && c.name) + '|' + siteKey(s.site_address, s.site_postcode); var d = String(s.delivered_on).slice(0, 10); if (!since[k2] || since[k2] < d) since[k2] = d; });
        var known = {}; S.customers.forEach(function (c) { known[normName(c.name)] = 1; });
        var szs = sizes().map(function (s) { return s.toLowerCase(); }), seen = {};
        return {
          rows: rows.map(function (r, i) {
            var cust = pick(r, m, ['customer']).replace(/\s+/g, ' '), addr = pick(r, m, ['siteaddress']), pc = pick(r, m, ['postcode']).toUpperCase();
            var size = pick(r, m, ['skipsize']).replace(/\s+/g, '').replace(/yard(s)?$/i, 'yd').replace(/^(\d+)$/, '$1yd').toLowerCase();
            var dt = A.parseDate(pick(r, m, ['datedelivered', 'deliveredon', 'delivered', 'date']));
            var pl = pick(r, m, ['roadorprivate', 'placement']).toLowerCase();
            var out = { customer: cust, site_address: addr, postcode: pc, size: size, delivered_on: dt.ok ? dt.v : '', placement: /road/.test(pl) ? 'Road' : pl ? 'Private' : '',
              waste_type: pick(r, m, ['wastetype']), site_contact: pick(r, m, ['sitecontact']), site_phone: pick(r, m, ['sitephone']), notes: pick(r, m, ['notes']) };
            var st = 'new', why = [], k = normName(cust) + '|' + siteKey(addr, pc) + '|' + size;
            if (!cust || !addr || !size) { st = 'bad'; why.push('Needs customer, site address and size'); }
            else if (/delete this example/i.test(out.notes)) { st = 'bad'; why.push('Example row'); }
            else if (!dt.ok || !out.delivered_on) { st = 'bad'; why.push('Date delivered not readable (use dd/mm/yyyy)'); }
            else if (out.delivered_on > todayIso()) { st = 'bad'; why.push('Delivered date is in the future'); }
            else if (szs.indexOf(size) < 0) { st = 'bad'; why.push('Size ' + size + ' is not in Skip stock. Add it there first'); }
            else if (open[k]) { st = 'have'; why.push('Already out in the system'); }
            else if (since[normName(cust) + '|' + siteKey(addr, pc)] >= out.delivered_on) { st = 'have'; why.push('Already recorded at this site since then (exchanged or collected)'); }
            else if (seen[k]) { st = 'have'; why.push('Twice in this file'); }
            if (st === 'new') {
              if (!known[normName(cust)]) why.push('New customer, will be added');
              if (!pc || !postcodeOk(pc) || pc.length < 5) why.push('Postcode missing or part only');
            }
            seen[k] = 1;
            if (st !== 'bad') out.size = sizes().filter(function (s) { return s.toLowerCase() === size; })[0] || size;
            return { line: i + 2, data: out, st: st, why: why.join('. '), on: st === 'new' };
          })
        };
      },
      cols: [['Customer', 'customer'], ['Site', 'site_address'], ['Postcode', 'postcode'], ['Size', 'size'], ['Delivered', 'delivered_on'], ['Placed', 'placement'], ['Notes', 'notes']],
      commit: function (rows, file) { return sb.rpc('import_skips', { p_rows: rows, p_file: file }); }
    }
  };
  function viewImports() {
    if (!isMoney()) return viewMore();
    var body = '<a class="back" href="#/more">&larr; Settings</a><h2>Import from a spreadsheet</h2>' +
      '<p class="muted">Three steps: get the file, upload it, check the list, then press Add. Nothing is saved until you press Add, nothing already in the system is changed or doubled up, and nothing is ever emailed to anyone.</p>' +
      '<div class="list">' + Object.keys(IMP).map(function (k) { return '<a class="item" href="#/import/' + k + '"><div class="main2"><div class="h">' + esc(IMP[k].title) + '</div><div class="sub">' + esc(IMP[k].sub) + '</div></div><span class="btn sm">Start</span></a>'; }).join('') + '</div>' +
      '<p class="muted small" style="margin-top:14px">Do them in this order: Customers, then Skips already out, then Invoices.</p>';
    shell('more', body);
  }
  var cur = null;
  function viewImport(r) {
    if (!isMoney()) return viewMore();
    var kind = IMP[r.id]; if (!kind) return viewImports();
    if (!cur || cur.kind !== r.id || cur.resultShown) cur = { kind: r.id, file: '', rows: null, result: null };
    if (cur.result) cur.resultShown = true; // the Done screen shows once; coming back starts a fresh import
    if (r.id === 'invoices' && !S.xeroKeys) shell('more', '<a class="back" href="#/imports">&larr; Imports</a><h2>' + esc(kind.title) + '</h2><div class="card empty">Loading...</div>');
    var p = (r.id === 'invoices' && !S.xeroKeys) ? sb.from('xero_invoices').select('line_key').limit(100000).then(function (res) { if (res.error) throw res.error; S.xeroKeys = (res.data || []).map(function (x) { return x.line_key; }); })
      : r.id === 'skips' ? sb.from('skips_out').select('customer_id,site_address,site_postcode,delivered_on').limit(100000).then(function (res) { if (res.error) throw res.error; S.allSkips = res.data || []; })
      : Promise.resolve();
    p = p.catch(function (e) { toast(plainErr(e), true); });
    p.then(function () { drawImport(r.id, kind); });
  }
  function drawImport(id, kind) {
    var body = '<a class="back" href="#/imports">&larr; Imports</a><h2>' + esc(kind.title) + '</h2><p class="muted">' + esc(kind.sub) + '</p>';
    if (cur.result) {
      body += '<div class="card" style="border-color:var(--green)"><h3>Done</h3><p><b>' + cur.result.added + '</b> added. ' + (cur.result.skipped ? cur.result.skipped + ' left alone because they were already in.' : '') + '</p>' +
        '<div class="row"><a class="btn" href="' + (id === 'customers' ? '#/customers' : id === 'skips' ? '#/skips' : '#/xero') + '">See them</a><button class="btn ghost" id="again">Import another file</button></div></div>';
      shell('more', body);
      $('#again').onclick = function () { cur = null; render(); };
      return;
    }
    body += '<div class="card"><h3>1. Get the file</h3>' + (kind.template ? '<button class="btn ghost sm" id="tpl">Download the template</button> <span class="small muted">One example row in grey: delete it.</span>' : '<p class="small" style="margin:0">In Xero: Business, Invoices. Pick the date range (for example 1 Jan 2026 to today), then Export, CSV. Do it once per tab if Xero asks.</p>') + '</div>' +
      '<div class="card"><h3>2. Upload it</h3><label class="dropz" id="dz"><input type="file" id="fi" accept=".csv,.xlsx,.xls,.txt" hidden><b>Pick the file</b><div class="small muted">CSV or Excel. ' + (cur.file ? 'Loaded: ' + esc(cur.file) : 'Or drop it here.') + '</div></label><div class="formerr" id="ierr" hidden style="margin-top:10px"></div></div>' +
      '<div id="chk"></div>';
    shell('more', body);
    if ($('#tpl')) $('#tpl').onclick = function () { A.download('LEG ' + kind.title + ' template.xlsx', A.xlsxWrite(kind.template, { sheet: kind.title.slice(0, 31), exampleRows: 1 }), 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'); };
    var dz = $('#dz');
    function take(f) {
      if (!f) return;
      if (f.size > 15 * 1024 * 1024) { $('#ierr').textContent = 'That file is too big (over 15MB).'; $('#ierr').hidden = false; return; }
      A.readFile(f).then(function (res) {
        var rows = (res.rows || []).filter(function (x) { return x.some(function (c) { return String(c || '').trim() !== ''; }); });
        if (rows.length < 2) throw new Error('That file has no rows under the headings.');
        if (rows.length > 20001) throw new Error('That file has over 20,000 rows. Split it into smaller date ranges.');
        var out = kind.parse(rows[0], rows.slice(1));
        if (out.error) throw new Error(out.error);
        cur.file = f.name; cur.rows = out.rows; drawCheck(id, kind);
      }).catch(function (e) { $('#ierr').textContent = e.message || 'Could not read that file.'; $('#ierr').hidden = false; });
    }
    $('#fi').onchange = function () { take(this.files[0]); };
    dz.ondragover = function (e) { e.preventDefault(); dz.classList.add('on'); };
    dz.ondragleave = function () { dz.classList.remove('on'); };
    dz.ondrop = function (e) { e.preventDefault(); dz.classList.remove('on'); take(e.dataTransfer.files[0]); };
    if (cur.rows) drawCheck(id, kind);
  }
  function drawCheck(id, kind) {
    var rows = cur.rows, n = { new: 0, have: 0, bad: 0 };
    rows.forEach(function (r) { n[r.st]++; });
    var show = rows.slice(0, 1500);
    var html = '<div class="card"><h3>3. Check, then Add</h3><p style="margin-top:0"><span class="pill g">' + n.new + ' new</span> <span class="pill">' + n.have + ' already in</span> <span class="pill r">' + n.bad + ' cannot go in</span></p>' +
      (kind.untick ? '<p class="small muted">' + esc(kind.untick) + '</p>' : '') +
      '<div class="row" style="margin-bottom:8px"><button class="btn ghost sm" id="all">Tick all new</button><button class="btn ghost sm" id="none">Untick all</button></div>' +
      '<div class="scroll"><table class="tbl"><thead><tr><th></th><th>Row</th>' + kind.cols.map(function (c) { return '<th>' + esc(c[0]) + '</th>'; }).join('') + '<th>Check</th></tr></thead><tbody>' +
      show.map(function (r, i) {
        return '<tr style="' + (r.st === 'bad' ? 'background:#fdf3f2' : r.st === 'have' ? 'color:#8a948e' : '') + '"><td>' + (r.st === 'new' ? '<input type="checkbox" data-i="' + i + '"' + (r.on ? ' checked' : '') + '>' : '') + '</td><td>' + r.line + '</td>' +
          kind.cols.map(function (c) { var v = r.data[c[1]]; if (c[1] === 'invoice_date' || c[1] === 'delivered_on') v = uk(v); if (c[1] === 'line_amount' && v !== '') v = money(v); return '<td>' + esc(v) + '</td>'; }).join('') +
          '<td>' + (r.st === 'new' ? (r.why ? '<span class="pill y">' + esc(r.why) + '</span>' : '<span class="pill g">New</span>') : r.st === 'have' ? esc(r.why) : '<span class="pill r">' + esc(r.why) + '</span>') + '</td></tr>';
      }).join('') + '</tbody></table></div>' + (rows.length > show.length ? '<p class="small muted">Showing the first 1,500 rows here. All ' + rows.length + ' are checked and imported.</p>' : '') +
      '<div class="formerr" id="cerr2" hidden style="margin-top:10px"></div><div class="acts"><button class="btn" id="add"></button></div></div>';
    $('#chk').innerHTML = html;
    function cnt() { var k = rows.filter(function (r) { return r.st === 'new' && r.on; }).length; $('#add').textContent = k ? 'Add ' + k.toLocaleString('en-GB') + (id === 'invoices' ? ' invoice lines' : id === 'skips' ? ' skips' : ' customers') : 'Nothing ticked to add'; $('#add').disabled = !k; }
    $$('input[data-i]').forEach(function (c) { c.onchange = function () { rows[+c.dataset.i].on = c.checked; cnt(); }; });
    $('#all').onclick = function () { rows.forEach(function (r) { if (r.st === 'new') r.on = true; }); $$('input[data-i]').forEach(function (c) { c.checked = true; }); cnt(); };
    $('#none').onclick = function () { rows.forEach(function (r) { r.on = false; }); $$('input[data-i]').forEach(function (c) { c.checked = false; }); cnt(); };
    cnt();
    $('#add').onclick = function () {
      var pickd = rows.filter(function (r) { return r.st === 'new' && r.on; }).map(function (r) { return r.data; });
      if (!pickd.length) return;
      var b = $('#add'); b.disabled = true; b.textContent = 'Adding...';
      var chunks = [], tot = { added: 0, skipped: 0 };
      for (var i = 0; i < pickd.length; i += 500) chunks.push(pickd.slice(i, i + 500));
      chunks.reduce(function (p, ch) {
        return p.then(function () { return kind.commit(ch, cur.file).then(function (res) { if (res.error) throw res.error; tot.added += res.data.added; tot.skipped += res.data.skipped; }); });
      }, Promise.resolve()).then(function () {
        S.xeroKeys = null;
        return refresh();
      }).then(function () { cur.result = tot; cur.rows = null; render(); })
        .catch(function (e) {
          b.disabled = false; cnt();
          $('#cerr2').textContent = plainErr(e) + (tot.added ? ' (' + tot.added + ' were added before it stopped; run the same file again and they will be skipped.)' : ''); $('#cerr2').hidden = false;
        });
    };
  }

  /* ------------------------------------------------------------ Xero invoices report */
  var xFilt = { year: '' };
  function viewXero() {
    if (!isMoney()) return viewMore();
    shell('more', '<a class="back" href="#/more">&larr; Settings</a><h2>Invoices from Xero</h2><div class="card empty">Loading...</div>');
    fetchAll().then(function (lines) {
      var years = {}; lines.forEach(function (l) { if (l.invoice_date) years[l.invoice_date.slice(0, 4)] = 1; });
      var yl = Object.keys(years).sort().reverse();
      if (!xFilt.year || yl.indexOf(xFilt.year) < 0) xFilt.year = yl[0] || '';
      var L = lines.filter(function (l) { return l.invoice_date && l.invoice_date.slice(0, 4) === xFilt.year; });
      var net = 0, inv = {}; L.forEach(function (l) { net += +l.line_amount || 0; inv[l.invoice_no] = 1; });
      function group(key) { var g = {}; L.forEach(function (l) { var k = key(l) || 'Not known'; g[k] = g[k] || { n: 0, net: 0, inv: {} }; g[k].n += 1; g[k].net += +l.line_amount || 0; g[k].inv[l.invoice_no] = 1; }); return g; }
      var byM = group(function (l) { return l.invoice_date.slice(0, 7); });
      var bySize = group(function (l) { return l.size; });
      var byCust = group(function (l) { return l.contact_name; });
      var MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
      function table(g, label, sortBy, fmt, limit) {
        var ks = Object.keys(g).sort(sortBy || function (a, b) { return g[b].net - g[a].net; }); if (limit) ks = ks.slice(0, limit);
        var max = Math.max.apply(null, ks.map(function (k) { return Math.abs(g[k].net); }).concat([1]));
        return '<table class="tbl"><thead><tr><th>' + label + '</th><th class="n">Lines</th><th class="n">Invoices</th><th class="n">Net</th><th style="width:30%"></th></tr></thead><tbody>' +
          ks.map(function (k) { return '<tr><td>' + esc(fmt ? fmt(k) : k) + '</td><td class="n">' + g[k].n + '</td><td class="n">' + Object.keys(g[k].inv).length + '</td><td class="n">' + money0(g[k].net) + '</td><td><div class="bar" style="width:' + Math.max(2, Math.round(Math.abs(g[k].net) / max * 100)) + '%"></div></td></tr>'; }).join('') + '</tbody></table>';
      }
      var body = '<a class="back" href="#/more">&larr; Settings</a><div class="row sp"><h2>Invoices from Xero</h2><a class="btn ghost sm" href="#/import/invoices">Import more</a></div>' +
        (lines.length ? '<div class="chips">' + yl.map(function (y) { return '<button class="chip' + (y === xFilt.year ? ' on' : '') + '" data-y="' + y + '">' + y + '</button>'; }).join('') + '</div>' +
          '<div class="stats"><div class="stat hot"><div class="v">' + money0(net) + '</div><div class="l">Net invoiced ' + esc(xFilt.year) + '</div></div><div class="stat"><div class="v">' + Object.keys(inv).length + '</div><div class="l">Invoices</div></div>' +
          '<div class="stat"><div class="v">' + Object.keys(byCust).length + '</div><div class="l">Customers</div></div><div class="stat"><div class="v">' + L.length + '</div><div class="l">Lines</div></div></div>' +
          '<div class="card"><h3>By month</h3><div class="scroll" style="max-height:none">' + table(byM, 'Month', function (a, b) { return a < b ? -1 : 1; }, function (k) { return MON[+k.slice(5, 7) - 1] + ' ' + k.slice(0, 4); }) + '</div></div>' +
          '<div class="card"><h3>By skip size</h3><p class="small muted" style="margin-top:0">Read from the invoice line description. "Not known" means the line does not say a size (permits, tonnage, other charges).</p><div class="scroll" style="max-height:none">' + table(bySize, 'Size') + '</div></div>' +
          '<div class="card"><h3>Top customers</h3><div class="scroll">' + table(byCust, 'Customer', null, null, 50) + '</div></div>' +
          '<p class="small muted">A record of what Xero holds. Net is before VAT. Xero stays the place invoices are raised and paid.</p>'
          : '<div class="card empty">No invoices imported yet. <a href="#/import/invoices">Import from Xero</a></div>');
      shell('more', body);
      $$('[data-y]').forEach(function (b) { b.onclick = function () { xFilt.year = b.dataset.y; viewXero(); }; });
    }).catch(function (e) { toast(plainErr(e), true); });
  }
  function fetchAll() {
    var out = [], size = 1000;
    function page(from) {
      return sb.from('xero_invoices').select('invoice_no,invoice_date,contact_name,line_amount,size,service').order('invoice_date').range(from, from + size - 1).then(function (r) {
        if (r.error) throw r.error; out = out.concat(r.data); return r.data.length === size ? page(from + size) : out;
      });
    }
    return page(0);
  }

  /* ------------------------------------------------------------ go */
  if (!CFG.url || !CFG.key) { document.getElementById('boot').hidden = true; root.innerHTML = '<div class="login"><div class="box"><h1>Not set up yet</h1><p>This system is being set up.</p></div></div>'; return; }
  sb.auth.onAuthStateChange(function (ev) { if (ev === 'SIGNED_OUT' && S.me) { S.me = null; showLogin('You have been signed out.'); } });
  start();
  if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(function () { });
  window.LEG = { S: S, sb: sb, parseSize: parseSize, parseService: parseService, termsFrom: termsFrom };
})();
