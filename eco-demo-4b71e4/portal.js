/* Eco-Cycle customer portal: what a customer sees. A dashboard, book a job, their orders and their paperwork.
   Every request lands in the Eco-Cycle inbox for a person to approve. Sample data only, nothing is really sent. */
(function () {
  /* inside the office, the order history is the office's own, so every order number belongs to one customer only (Master Chat, 8 Dec) */
  try { if (window.parent && window.parent !== window && window.parent.ECOV3 && window.parent.ECOV3.all) window.ECOV3 = window.parent.ECOV3; } catch (e) {}
  var CS = window.CS, h = CS.esc, money = CS.money, ic = window.ic;
  var params = new URLSearchParams(location.search);
  var embed = !!params.get('embed');
  if (embed) document.body.classList.add('embed');
  var S = CS.load();
  var cid = params.get('c') || 'c1'; if (!CS.cust(cid)) cid = 'c1';
  var qid = params.get('q');
  var asked = {};
  var VIEWS = ['home', 'book', 'orders', 'docs', 'green'];
  var view = (location.hash || '').replace('#', '') || params.get('v') || ''; if (view === 'documents') view = 'docs'; if (VIEWS.indexOf(view) < 0) view = 'home';
  var docTab = 'ord', docQ = '', ordF = 'all', ordQ = '', B = null;
  var NM = (function () { if (params.get('nm') === '1') return true; try { var P = window.parent !== window && window.parent.ECOSTAFF; return !!(P && P.as() === 'tyler'); } catch (e) { return false; } })();
  var gP = 'all', gFrom = '', gTo = '', gS = 'all', gSOpen = false;   /* gS: one site, or all (Jack, 8 Dec: their report by site) */
  function gL() { return gLoads().filter(function (l) { return gS === 'all' || gS.indexOf(l.site) >= 0; }); }
  /* Sites: one dropdown, tick several, Select all, Select none (Jack, 16 Dec). gS is 'all' or the list of ticked site names */
  function gSNames() { return CS.cust(cid).sites.map(function (s) { return s.name; }); }
  function gSOn(n) { return gS === 'all' || gS.indexOf(n) >= 0; }
  function gSTxt() { return gS === 'all' ? '' : gS.join(', '); }
  function gSLab() { var N = gSNames(); return gS === 'all' || gS.length === N.length ? 'All sites' : gS.length === 0 ? 'No sites' : gS.length === 1 ? gS[0] : gS.length + ' of ' + N.length + ' sites'; }
  function gSDrop() {
    var N = gSNames();
    return '<div class="cp-sd' + (gSOpen ? ' open' : '') + '" id="gSd"><button type="button" class="cp-sdb" data-act="gSOpen" aria-expanded="' + gSOpen + '">' + ic('map-pin') + h(gSLab()) + ' \u25be</button>' +
      (gSOpen ? '<div class="cp-sdp" role="group" aria-label="Sites"><div class="cp-sda"><button type="button" data-act="gSAll" data-v="1">Select all</button><button type="button" data-act="gSAll" data-v="0">Select none</button></div>' +
        N.map(function (n) { return '<button type="button" class="cp-sdi' + (gSOn(n) ? ' on' : '') + '" data-act="gSite" data-v="' + h(n) + '" role="checkbox" aria-checked="' + gSOn(n) + '"><i>' + (gSOn(n) ? ic('check') : '') + '</i>' + h(n) + '</button>'; }).join('') +
        '<button type="button" class="cp-sdd" data-act="gSOpen">Done</button></div>' : '') + '</div>';
  }   /* Waste and carbon: the period picked */
  try { var gs0 = JSON.parse(sessionStorage.getItem('eco-portal-green') || 'null'); if (gs0 && gs0.c === cid) { gP = gs0.p || 'all'; gFrom = gs0.f || ''; gTo = gs0.t || ''; } } catch (e) {}

  var DOWL = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  var MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  var MONL = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  var ST = { booked: ['Booked, confirming', 'amber'], confirmed: ['Confirmed', 'brand'], onhire: ['On site', 'ok'], exchange: ['Swap booked', 'mail'], collection: ['Collection booked', 'web'], done: ['Completed', ''] };
  var SIZES = [4, 6, 8, 12];
  var OTHER = [['toilet', 'Site toilet'], ['welfare', 'Welfare unit'], ['container', 'Storage container'], ['aggregates', 'Aggregates'], ['concrete', 'Readymix concrete']];

  function $(s) { return document.querySelector(s); }
  function toast(t, i) { var b = $('#toasts'), el = document.createElement('div'); el.className = 'toast'; el.innerHTML = ic(i || 'circle-check') + '<span>' + t + '</span>'; b.appendChild(el); setTimeout(function () { el.style.transition = 'opacity .4s'; el.style.opacity = 0; setTimeout(function () { el.remove(); }, 400); }, 3600); }
  function cap(s) { s = String(s); return s.charAt(0).toUpperCase() + s.slice(1); }
  function low(s) { return /^(Today|Tomorrow|Yesterday)$/.test(s) ? s.toLowerCase() : s; }
  function dLong(off) { var d = CS.dayDate(off); return DOWL[d.getDay()] + ' ' + d.getDate() + ' ' + MON[d.getMonth()]; }
  function dNum(off) { var d = CS.dayDate(off); return d.getDate() + ' ' + MON[d.getMonth()] + ' ' + d.getFullYear(); }
  function clean(s, n) { return String(s || '').replace(/\s+/g, ' ').trim().replace(/[.,;:\s]+$/, '').slice(0, n || 140); }
  function jobs() { return CS.S.jobs.filter(function (j) { return j.cust === cid; }); }
  function byNew(a, b) { return b.day - a.day || (a.id < b.id ? 1 : -1); }
  function onSite(j) { return j.status === 'onhire' || j.status === 'exchange' || j.status === 'collection'; }
  function coming(j) { return j.status === 'booked' || j.status === 'confirmed'; }
  /* their earlier orders on file, last 30 days, for Past */
  var PASTJ = {};
  function pastJobs() {
    var mine = {}; jobs().forEach(function (j) { mine[j.id] = 1; }); PASTJ = {};
    try { return CS.report(cid).jobs.filter(function (j) { var d = j.day != null ? j.day : j.off; return !mine[j.id] && d < 0; }).map(function (j) { var k = {}; Object.keys(j).forEach(function (x) { k[x] = j[x]; }); if (k.day == null) k.day = k.off; if (k.status !== 'cancelled') k.status = 'done'; PASTJ[k.id] = k; return k; }); } catch (e) { return []; }
  }
  function past(j) { return j.status === 'done' || j.status === 'cancelled' || (!onSite(j) && !coming(j) && (Number(j.day) || 0) < 0); }
  function siteLine(j) { var s = CS.jobSite(j); return s.name + (s.pc ? ', ' + s.pc : ''); }
  function whenTxt(j) {
    if (j.status === 'exchange') return 'Swap ' + low(CS.fmtDay(j.exDay));
    if (j.status === 'collection') return 'Collection ' + low(CS.fmtDay(j.colDay));
    if (j.status === 'onhire' || j.status === 'done') return 'Delivered ' + low(CS.fmtDay(j.day));
    return 'Due ' + low(CS.fmtDay(j.day));
  }
  function stTag(j) { var st = ST[j.status] || [cap(j.status), '']; return '<span class="tag ' + st[1] + '">' + st[0] + '</span>'; }
  function waiting() { return CS.S.threads.filter(function (t) { return t.portalReq && !t.done && t.party && t.party.type === 'customer' && t.party.id === cid; }).reverse(); }

  /* ---------- page frame ---------- */
  function chrome() {
    S = CS.S;
    var theme = params.get('theme') || S.settings.theme;
    document.documentElement.setAttribute('data-theme', theme);
    $('#plogo').src = theme === 'dark' ? 'brand/eco-logo-inverted.svg' : 'brand/eco-logo.svg';
    $('#callBtn').innerHTML = ic('phone') + '03300 248 680';
  }
  function nav() {
    var items = [['home', 'home', 'Home'], ['orders', 'list', 'Orders'], ['docs', 'file-text', 'Documents'], ['green', 'leaf', 'Waste and carbon']];
    $('#cpnav').innerHTML = items.map(function (x) { return '<button data-act="go" data-v="' + x[0] + '" class="' + (view === x[0] ? 'on' : '') + '">' + ic(x[1]) + x[2] + '</button>'; }).join('');
    $('#bookTop').innerHTML = ic('plus') + 'Book a job';
    var tabs = [['home', 'home', 'Home'], ['book', 'plus', 'Book'], ['orders', 'list', 'Orders'], ['docs', 'file-text', 'Docs'], ['green', 'leaf', 'Carbon']];
    $('#ptabs').innerHTML = tabs.map(function (x) { return '<button data-act="' + (x[0] === 'book' ? 'book' : 'go') + '" data-v="' + x[0] + '" class="' + (view === x[0] ? 'on' : '') + (x[0] === 'book' ? ' main' : '') + '">' + ic(x[1]) + x[2] + '</button>'; }).join('');
  }
  function foot() {
    return '<p class="cp-demo">Requests go to the Eco-Cycle office and a person approves each one.' + (embed ? '' : ' <a class="link" href="index.html#customers">Back to the office</a>') + '</p>';
  }
  function go(v, keepScroll) {
    view = v; if (v === 'book' && !B) B = newB();
    try { history.replaceState(null, '', location.pathname + location.search + (v === 'home' ? '' : '#' + v)); } catch (e) {}
    render(); if (!keepScroll) window.scrollTo(0, 0);
  }
  function render() {
    chrome();
    document.body.classList.add('cp');
    var ae = document.activeElement, fid = ae && ae.id && $('#cview').contains(ae) ? ae.id : null, ss = null;
    if (fid) { try { ss = ae.selectionStart; } catch (e) {} }
    nav();
    $('#cview').innerHTML = (view === 'book' ? vBook() : view === 'orders' ? vOrders() : view === 'docs' ? vDocs() : view === 'green' ? vGreen() : vHome()) + foot();
    if (fid) { var el = document.getElementById(fid); if (el) { el.focus(); try { if (ss != null) el.setSelectionRange(ss, ss); } catch (e2) {} } }
    if (view === 'green') gChartEnd();
  }

  /* ---------- home ---------- */
  function waitRows() {
    return waiting().map(function (t) {
      var q = t.portalReq;
      return '<div class="cp-row"><span class="rico">' + ic('clock') + '</span><span class="bd"><b>' + h(q.what) + '</b><small>' + h(q.site) + ' · ' + h(q.day) + '</small></span><span class="tag amber">' + (q.quote ? 'Quote asked for' : 'Sent to Eco-Cycle') + '</span></div>';
    }).join('');
  }
  function siteJob(j) {
    if (j.status !== 'onhire') delete asked[j.id];
    var can = j.status === 'onhire' && j.svc === 'skip' && !asked[j.id];
    return '<div class="cp-sj"><div class="cp-sjt"><span class="bd"><b>' + h(CS.jobDesc(j)) + '</b><small>' + h(whenTxt(j)) + ' · ' + j.id + '</small></span>' +
      (asked[j.id] ? '<span class="tag amber">' + ic('clock') + h(asked[j.id]) + ' requested</span>' : stTag(j)) + '</div>' +
      (can ? '<div class="cp-sjb"><button class="btn pri" data-act="swap" data-id="' + j.id + '">' + ic('exchange') + 'Swap it</button><button class="btn" data-act="collect" data-id="' + j.id + '">' + ic('archive') + 'Collect it</button></div>' : '') + '</div>';
  }
  function orderRow(j) {
    return '<button class="cp-row" data-act="ordDocs" data-id="' + j.id + '"><span class="rico">' + ic(CS.svc(j.svc).icon || 'truck') + '</span><span class="bd"><b>' + h(CS.jobDesc(j)) + '</b><small>' + j.id + ' · ' + h(siteLine(j)) + ' · ' + h(whenTxt(j)) + '</small></span>' + stTag(j) + ic('chevron-right', 'go') + '</button>';
  }
  function vHome() {
    var c = CS.cust(cid), js = jobs(), now = CS.dayDate(0);
    var on = js.filter(onSite), month = js.filter(function (j) { var d = CS.dayDate(j.day); return d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear(); });
    var unpaid = S.invoices.filter(function (i) { return i.cust === cid && i.status !== 'paid'; }), owed = unpaid.reduce(function (a, i) { return a + i.amount; }, 0);
    var allJ = js.concat(pastJobs()), wtns = allJ.filter(wtnOn);
    var toCome = allJ.filter(function (j) { return hasWaste(j) && !coming(j) && j.status !== 'cancelled' && (onSite(j) || j.status === 'done' || past(j)) && !wtnOn(j); });
    var r = gSum(gLoads(), gRange('all')), w = waitRows();
    var sites = c.sites.map(function (s, i) {
      var live = js.filter(function (j) { return j.site === i && j.status !== 'done'; }).sort(function (a, b) { return (onSite(b) ? 1 : 0) - (onSite(a) ? 1 : 0) || a.day - b.day; });
      var n = live.filter(onSite).length;
      return '<div class="cp-card"><div class="hd"><span class="pin">' + ic('map-pin') + '</span><span class="bd"><b>' + h(s.name) + '</b><small>' + h(s.pc) + ' · ' + (n ? n + ' on site now' : 'Nothing on site') + '</small></span></div>' +
        (live.map(siteJob).join('') || '<div class="cp-none">Nothing on this site right now.</div>') +
        '<div class="ft"><button class="btn" data-act="book" data-site="' + i + '">' + ic('plus') + 'Book a job for this site</button></div></div>';
    }).join('');
    var recent = allJ.slice().sort(function (a, b) { return docRank(a) - docRank(b) || byNew(a, b); }).slice(0, 4);
    return '<div class="cp-hero"><div class="bd"><h1>Hello ' + h(c.first) + '</h1><p>' + h(c.name) + '. Your sites, orders and paperwork in one place.</p></div><button class="btn pri" data-act="book">' + ic('plus') + 'Book a job</button></div>' +
      (w ? '<div class="cp-sec">' + ic('clock') + 'Waiting for Eco-Cycle to confirm</div><div class="cp-card cp-wait">' + w + '</div>' : '') +
      '<div class="cp-stats">' +
      '<button class="cp-stat" data-act="ordF" data-f="site"><small>' + ic('skip') + 'On site now</small><b>' + on.length + '</b><span>' + (on.length === 1 ? 'job on your sites' : 'jobs on your sites') + '</span></button>' +
      '<button class="cp-stat" data-act="ordF" data-f="all"><small>' + ic('calendar') + 'Orders this month</small><b>' + month.length + '</b><span>' + MONL[now.getMonth()] + ' ' + now.getFullYear() + '</span></button>' +
      (NM ? '<button class="cp-stat" data-act="go" data-v="docs"><small>' + ic('certificate') + 'Paperwork</small><b>' + docOrders().length + '</b><span>Orders with their notes</span>' : '<button class="cp-stat" data-act="docTab" data-tab="inv"><small>' + ic('receipt') + 'Invoices to pay</small><b>' + unpaid.length + '</b><span>' + (unpaid.length ? money(owed, true) + ' + VAT' : 'All paid up') + '</span>') + '</button>' +
      '<button class="cp-stat" data-act="docTab" data-tab="wtn"><small>' + ic('certificate') + 'Waste transfer notes</small><b>' + wtns.length + '</b><span>on file</span></button>' +
      '</div>' +
      '<div class="cp-sec">' + ic('map-pin') + 'Your sites</div><div class="cp-sites' + (c.sites.length === 1 ? ' solo' : '') + '">' + sites + '</div>' +
      '<div class="cp-two">' +
      '<div><div class="cp-sec" style="margin-bottom:10px">' + ic('shield-check') + 'Compliance</div><div class="cp-card"><div class="cp-kv">' +
      '<div><small>Notes on file</small><b>' + wtns.length + '</b></div><div><small>Notes still to come</small><b>' + toCome.length + '</b></div>' +
      '<div><small>Waste moved</small><b>' + r.t + ' t</b></div><div><small>Diverted from landfill</small><b>' + (r.n ? r.pct + '%' : 'n/a') + '</b></div></div>' +
      '<div class="cp-foot">Worked out from the waste transfer notes on file. <a class="link" data-act="go" data-v="green">See your recycling</a></div></div></div>' +
      '<div><div class="cp-sec" style="margin-bottom:10px">' + ic('list') + 'Latest orders<span class="sp"></span><a class="link" data-act="go" data-v="orders">All orders</a></div><div class="cp-card">' + (recent.map(orderRow).join('') || '<div class="cp-none">No orders yet.</div>') + '</div></div>' +
      '</div>';
  }

  /* ---------- waste and carbon: this customer's own loads, for the period they pick ----------
     One list of loads feeds every figure on the page, so the totals, the chart, the materials and the sites always add up.
     Loads are the waste transfer notes on file. While CS.SAMPLE_HISTORY is on, earlier months are filled from this
     customer's own loads (the same thing the six month chart already did); on a real install it is real loads only. */
  var GP = [['month', 'This month so far'], ['6m', 'Last 6 months'], ['year', 'Last year'], ['all', 'All time'], ['pick', 'Pick dates']];
  var GHIST = [0.88, 0.74, 0.63, 0.55, 0.42, 0.4, 0.37, 0.35, 0.32, 0.3, 0.28, 0.25, 0.22, 0.2];   /* months back 1 to 14, against this customer's loads on file */
  function r1(n) { return Math.round(n * 10) / 10; }
  function offOf(d) { return Math.round((new Date(d.getFullYear(), d.getMonth(), d.getDate()) - CS.dayDate(0)) / 86400000); }
  function iso(off) { var d = CS.dayDate(off); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
  function fromIso(v) { var m = /^(\d{4})-(\d\d)-(\d\d)$/.exec(String(v || '')); if (!m) return null; var d = new Date(+m[1], +m[2] - 1, +m[3]); return isNaN(d.getTime()) || d.getDate() !== +m[3] ? null : offOf(d); }
  function gLoad(j) {
    var su = CS.sup(j.sup) || {}, soil = j.svc !== 'skip', sv = CS.svc(j.svc) || {};
    return { id: j.id, day: j.day, t: CS.tonnes(j), rec: (su.recov || 90) / 100, soil: soil, mat: j.mat || (soil ? 'Soil and stones' : 'Mixed construction waste'), ewc: sv.ewc || '',
      sup: su, site: CS.jobSite(j).name, desc: CS.jobDesc(j), siteLine: siteLine(j), wb: !!j.t, src: j };
  }
  var gCache = null;
  function gLoads() {
    var real = CS.report(cid).jobs.map(function (j) { if (j.day == null && j.off != null) { var k = {}; Object.keys(j).forEach(function (x) { k[x] = j[x]; }); k.day = j.off; return gLoad(k); } return gLoad(j); }), key = cid + '|' + CS.dayDate(0).getTime() + '|' + real.map(function (l) { return l.id + l.day + l.t; }).join(',');
    if (gCache && gCache.key === key) return gCache.list;
    var out = real.slice(), V3 = window.ECOV3;
    /* every earlier load on file for this customer, from the order history (the last 30 days are already in CS.report) */
    if (V3 && V3.all) V3.all().forEach(function (o) { if (o.src === 'h' && o.cust === cid && o.off <= -30 && (o.svc === 'skip' || o.svc === 'grab') && CS.tonnes(o) > 0) { var j = {}; Object.keys(o).forEach(function (x) { j[x] = o[x]; }); j.day = o.off; var l = gLoad(j); l.old = true; out.push(l); } });
    else if (CS.SAMPLE_HISTORY && real.length) {
      var tot = real.reduce(function (a, l) { return a + l.t; }, 0), tpl = real.slice().sort(function (a, b) { return a.id < b.id ? -1 : 1; }), now = CS.dayDate(0);
      GHIST.forEach(function (f, k) {
        var mb = k + 1, y = new Date(now.getFullYear(), now.getMonth() - mb, 1).getFullYear(), m = new Date(now.getFullYear(), now.getMonth() - mb, 1).getMonth();
        var len = new Date(y, m + 1, 0).getDate(), want = tot * f, sum = 0, pick = [], n = 0;
        while (n < 400 && pick.length < 120) {
          var tp = null; for (var q = 0; q < tpl.length && !tp; q++) { var c0 = tpl[(mb * 3 + n * 2 + 1 + q) % tpl.length]; if (sum + c0.t / 2 <= want) tp = c0; }
          if (!tp) break; pick.push(tp); sum += tp.t; n++;
        }
        pick.forEach(function (tp, i) {
          var d = new Date(y, m, Math.max(1, Math.min(len, 1 + Math.floor((i + 0.5) * len / pick.length))));
          if (d.getDay() === 0) d.setDate(d.getDate() + (d.getDate() < len ? 1 : -2)); else if (d.getDay() === 6) d.setDate(d.getDate() + (d.getDate() > 1 ? -1 : 2));
          var l = {}; Object.keys(tp).forEach(function (x) { l[x] = tp[x]; });
          l.id = ''; l.day = offOf(d); l.old = true; out.push(l);
        });
      });
    }
    out.sort(function (a, b) { return a.day - b.day || (a.id < b.id ? -1 : 1); });
    gCache = { key: key, list: out };
    return out;
  }
  function gRange(p) {
    p = p || gP;
    var now = CS.dayDate(0), y = now.getFullYear(), m = now.getMonth(), L = gLoads();
    if (p === 'month') return { a: offOf(new Date(y, m, 1)), b: 0 };
    if (p === '6m') return { a: offOf(new Date(y, m - 5, 1)), b: 0 };
    if (p === 'year') return { a: offOf(new Date(y, m - 11, 1)), b: 0 };
    if (p === 'pick') {
      var a = fromIso(gFrom), b = fromIso(gTo);
      if (a == null) a = offOf(new Date(y, m - 1, 1));
      if (b == null) b = 0;
      return a <= b ? { a: a, b: b } : { a: b, b: a };
    }
    return { a: L.length ? Math.min(0, L[0].day) : 0, b: L.length ? Math.max(0, L[L.length - 1].day) : 0 };
  }
  /* round to tenths so the parts add up to the total exactly (largest remainder) */
  function share(vals, total) {
    var T = Math.round(total * 10), fl = vals.map(function (v) { return Math.floor(v * 10 + 1e-9); }), rem = T - fl.reduce(function (a, x) { return a + x; }, 0);
    vals.map(function (v, i) { return [v * 10 - fl[i], i]; }).sort(function (a, b) { return b[0] - a[0] || a[1] - b[1]; }).forEach(function (x) { if (rem > 0) { fl[x[1]]++; rem--; } });
    return fl.map(function (x) { return x / 10; });
  }
  function gBuckets(rg) {
    var out = [], i;
    if (rg.b - rg.a <= 45) {
      var s = rg.a - (CS.dayDate(rg.a).getDay() + 6) % 7;
      for (i = s; i <= rg.b; i += 7) { var d = CS.dayDate(Math.max(i, rg.a)); out.push({ a: Math.max(i, rg.a), b: Math.min(i + 6, rg.b), l: d.getDate() + ' ' + MON[d.getMonth()], now: i <= 0 && i + 6 >= 0 }); }
      return { unit: 'week', list: out };
    }
    var d0 = CS.dayDate(rg.a), d1 = CS.dayDate(rg.b), yrs = d0.getFullYear() !== d1.getFullYear(), now = CS.dayDate(0);
    for (var y = d0.getFullYear(), m = d0.getMonth(); y < d1.getFullYear() || (y === d1.getFullYear() && m <= d1.getMonth()); m++) {
      if (m > 11) { m = 0; y++; }
      if (y > d1.getFullYear() || (y === d1.getFullYear() && m > d1.getMonth())) break;
      out.push({ a: Math.max(rg.a, offOf(new Date(y, m, 1))), b: Math.min(rg.b, offOf(new Date(y, m + 1, 0))), l: MON[m] + (yrs ? ' \'' + String(y).slice(2) : ''), now: y === now.getFullYear() && m === now.getMonth() });
    }
    return { unit: 'month', list: out };
  }
  /* every figure for one period */
  function gSum(L, rg) {
    var ls = L.filter(function (l) { return l.day >= rg.a && l.day <= rg.b; }), mats = {}, sites = {}, co2 = 0;
    ls.forEach(function (l) {
      var k = l.mat + '|' + (l.sup.id || ''), x = mats[k] || (mats[k] = { mat: l.mat, ewc: l.ewc, sup: l.sup, soil: l.soil, rec: l.rec, t: 0, n: 0 });
      x.t += l.t; x.n++;
      var s2 = sites[l.site] || (sites[l.site] = { n: l.site, t: 0, d: 0, loads: 0 }); s2.t += l.t; s2.d += l.t * l.rec; s2.loads++;
      co2 += l.soil ? (l.t * l.rec * 1.01 + l.t * (1 - l.rec) * 19.55) : (l.t * l.rec * 1.01 + l.t * (1 - l.rec) * 4.65);
    });
    var mr = Object.keys(mats).map(function (k) { var x = mats[k]; x.tr = r1(x.t); x.dr = Math.min(x.tr, r1(x.t * x.rec)); x.lr = r1(x.tr - x.dr); return x; }).sort(function (a, b) { return b.t - a.t || (a.mat < b.mat ? -1 : 1); });
    var T = r1(mr.reduce(function (a, x) { return a + x.tr; }, 0)), D = r1(mr.reduce(function (a, x) { return a + x.dr; }, 0));
    var streams = {}; mr.forEach(function (x) { streams[x.mat] = r1((streams[x.mat] || 0) + x.tr); });
    var sl = Object.keys(sites).map(function (k) { return sites[k]; }).sort(function (a, b) { return b.t - a.t; }), st = share(sl.map(function (x) { return x.t; }), T);
    sl.forEach(function (x, i) { x.tr = st[i]; x.p = x.t ? Math.round(x.d / x.t * 100) : 0; });
    var bk = gBuckets(rg);
    bk.list.forEach(function (b) { b.t = 0; b.d = 0; b.n = 0; ls.forEach(function (l) { if (l.day >= b.a && l.day <= b.b) { b.t += l.t; b.d += l.t * l.rec; b.n++; } }); });
    var bt = share(bk.list.map(function (b) { return b.t; }), T);
    bk.list.forEach(function (b, i) { b.tr = bt[i]; b.p = b.t ? Math.round(b.d / b.t * 100) : null; });
    var open = CS.S.jobs.filter(function (j) { return j.cust === cid && j.wtn && j.wtn !== 'received' && j.status !== 'booked' && j.status !== 'confirmed' && j.day >= rg.a && j.day <= rg.b; }).length;
    return { loads: ls, n: ls.length, t: T, d: D, l: r1(T - D), pct: T ? Math.round(D / T * 100) : 0, co2: Math.round(co2), mats: mr, streams: streams, sites: sl, bk: bk, notes: ls.length, notesAll: ls.length + open, rg: rg };
  }
  function gSave() { try { sessionStorage.setItem('eco-portal-green', JSON.stringify({ c: cid, p: gP, f: gFrom, t: gTo })); } catch (e) {} }
  function gRangeTxt(rg) { return rg.a === rg.b ? dNum(rg.a) : dNum(rg.a) + ' to ' + dNum(rg.b); }
  function tTxt(n) { return (Math.round(n * 10) / 10) + ' t'; }
  function gPicker() {
    var rg = gRange();
    return '<div class="cp-per" id="gPer"><div class="cp-seg" role="group" aria-label="Period">' + GP.map(function (x) {
      return '<button type="button" data-act="gPer" data-p="' + x[0] + '" class="' + (gP === x[0] ? 'on' : '') + '"' + (gP === x[0] ? ' aria-pressed="true"' : '') + '>' + (x[0] === 'pick' ? ic('calendar') : '') + x[1] + '</button>';
    }).join('') + '</div>' +
      (gP === 'pick' ? '<div class="cp-dates"><label><span>From</span><input type="date" id="gFrom" data-bind="gFrom" value="' + h(fromIso(gFrom) != null ? gFrom : iso(rg.a)) + '" max="' + iso(0) + '" aria-label="From date"></label><label><span>To</span><input type="date" id="gTo" data-bind="gTo" value="' + h(fromIso(gTo) != null ? gTo : iso(rg.b)) + '" max="' + iso(0) + '" aria-label="To date"></label></div>' : '') +
      '<p class="cp-per-sub" id="gRangeTxt">' + ic('calendar') + '<span>' + gRangeTxt(rg) + '</span></p></div>';
  }
  /* Ben, 8 Dec: "the rubble went here, the timber went there, the plastic went there, the glass went there".
     The mixed loads, split the way the transfer stations sort them, from each station's monthly sorting figures */
  var SPLIT = [['Rubble and hardcore', .40, 'Crushed into recycled aggregate'], ['Timber', .19, 'Chipped for board and biomass'], ['Card and paper', .09, 'Baled for the paper mill'], ['Plastics', .07, 'Sent to a plastics reprocessor'], ['Metal', .06, 'Sent to a metal recycler'], ['Plasterboard', .05, 'Gypsum recycled into new board'], ['Glass', .04, 'Crushed into cullet'], ['Soil and fines', .10, 'Screened and used as cover']];
  function gSplit(r) {
    var mix = r.mats.filter(function (x) { return !x.soil; }); if (!mix.length) return '';
    var tr = mix.reduce(function (a, x) { return a + x.tr; }, 0), dr = mix.reduce(function (a, x) { return a + x.dr; }, 0), lr = Math.round((tr - dr) * 10) / 10;
    var rows = SPLIT.map(function (s) { return [s[0], Math.round(dr * s[1] * 10) / 10, s[2]]; }).concat([['Left over', lr, 'To landfill']]);
    var mx = Math.max.apply(null, rows.map(function (x) { return x[1]; }).concat([0.1]));
    return '<div class="card cp-gk" id="gSplit"><div class="hd"><h2>' + ic('filter') + 'What was in your mixed loads, and where each part went</h2><span class="muted cp-gsub">' + r1(tr) + ' tonnes of mixed waste, sorted at the transfer station</span></div><div class="bd">' +
      rows.map(function (x, i) { var last = i === rows.length - 1; return '<div class="cp-split' + (last ? ' lf' : '') + '"><span class="n"><b>' + h(x[0]) + '</b><small>' + h(x[2]) + '</small></span><span class="tr"><i style="width:' + Math.max(2, Math.round(x[1] / mx * 100)) + '%"></i></span><span class="v">' + x[1] + ' t</span></div>'; }).join('') +
      '<p class="muted" style="font-size:12.5px;margin:10px 0 0">Worked out from the sorting rates for mixed construction waste at the transfer stations used. Each station\'s own monthly figures replace these as they come in.</p></div></div>';
  }
  function gBody() {
    var c = CS.cust(cid), r = gSum(gL(), gRange()), bk = r.bk.list, many = bk.length > 7;
    var mx = Math.max.apply(null, bk.map(function (x) { return x.tr; }).concat([0.1]));
    var wtnPct = r.notesAll ? Math.round(r.notes / r.notesAll * 100) : 0, ns = r.sites.length;
    var none = '<div class="cp-none">No loads in this period. Try a longer one.</div>';
    return '<div class="grid g4 kpis cp-gk">' +
      '<div class="card kpi hero"><small>' + ic('leaf') + 'Diverted from landfill</small><b id="gPct">' + (r.n ? r.pct + '%' : 'n/a') + '</b><span class="d">' + (r.n ? r.d + ' of ' + r.t + ' tonnes' : 'No loads in this period') + '</span></div>' +
      '<div class="card kpi"><small>' + ic('truck') + 'Waste moved</small><b id="gT">' + r.t + ' t</b><span class="d">' + (r.n ? r.n + (r.n === 1 ? ' load' : ' loads') + ' across ' + ns + (ns === 1 ? ' site' : ' sites') : 'No loads in this period') + '</span></div>' +
      '<div class="card kpi"><small>' + ic('certificate') + 'Transfer notes on file</small><b>' + (r.notesAll ? wtnPct + '%' : 'n/a') + '</b><span class="d">' + (r.notesAll ? r.notes + ' of ' + r.notesAll + (r.notes < r.notesAll ? ', the rest are on their way' : ' loads, every one covered') : 'No loads in this period') + '</span></div>' +
      '<div class="card kpi"><small>' + ic('sparkles') + 'Carbon, estimated</small><b>' + (r.co2 >= 1000 ? r1(r.co2 / 1000) + ' t' : r.co2 + ' kg') + '</b><span class="d">CO2e from disposal, UK 2026 factors</span></div></div>' +
      '<div class="card cp-gk" id="gWhere"><div class="hd"><h2>' + ic('leaf') + 'Where it went: rubble, timber, plastic, glass</h2><span class="muted cp-gsub">' + r.n + (r.n === 1 ? ' load' : ' loads') + ', ' + r.t + ' tonnes</span></div>' +
      (r.mats.length ? '<div class="cp-mats"><div class="cp-mat cp-mat-hd" aria-hidden="true"><span>Material</span><span>Where it went</span><span>What happened</span><span class="r">Tonnes</span></div>' + r.mats.map(function (x) {
        var verb = x.soil ? 'recovered' : 'recycled', pc = Math.round(x.rec * 100);
        return '<div class="cp-mat"><span class="m"><b>' + h(x.mat) + '</b><small>' + (x.ewc ? 'EWC ' + h(x.ewc) + ' · ' : '') + x.n + (x.n === 1 ? ' load' : ' loads') + '</small></span>' +
          '<span class="w"><small>Where it went</small><b>' + h(x.sup.name || 'Licensed site') + '</b><small>' + (x.soil ? 'Soil recovery' : 'Waste transfer station') + (x.sup.base ? ', ' + h(x.sup.base) : '') + '</small></span>' +
          '<span class="f"><small>What happened</small><b>' + (x.soil ? 'Screened, ' : 'Sorted, ') + pc + '% ' + verb + '</b><small>' + x.dr + ' t ' + verb + ', ' + x.lr + ' t to landfill</small></span>' +
          '<span class="t"><b>' + x.tr + ' t</b></span></div>';
      }).join('') +
        '<div class="cp-mat cp-mat-tot"><span class="m"><b>Total</b><small>' + r.n + (r.n === 1 ? ' load' : ' loads') + '</small></span><span class="w"></span><span class="f"><small>What happened</small><b>' + r.pct + '% diverted from landfill</b><small>' + r.d + ' t recycled or recovered, ' + r.l + ' t to landfill</small></span><span class="t"><b>' + r.t + ' t</b></span></div></div>' : none) + '</div>' +
      gSplit(r) +
      '<div class="grid g2 cp-gk" style="align-items:start">' +
      '<div class="card"><div class="hd"><h2>' + ic('trending-up') + (r.bk.unit === 'week' ? 'Week by week' : 'Month by month') + '</h2><span class="muted cp-gsub">tonnes moved, and % diverted from landfill</span></div><div class="bd"><div class="cp-chartx" id="gChart"><div class="pchart' + (many ? ' many' : '') + '" style="grid-template-columns:repeat(' + bk.length + ',minmax(' + (many ? 34 : 0) + 'px,1fr))">' +
      bk.map(function (x) { return '<div class="pcol' + (x.now ? ' now' : '') + '"><span class="pv">' + (x.p == null ? '&nbsp;' : x.p + '%') + '</span><span class="pbar"><i style="height:' + (x.tr ? Math.max(6, Math.round(x.tr / mx * 100)) : 0) + '%"></i></span><b>' + (x.tr ? x.tr + ' t' : 'None') + '</b><small>' + h(x.l) + '</small></div>'; }).join('') +
      '</div></div></div></div>' +
      '<div class="card"><div class="hd"><h2>' + ic('stack') + 'By waste stream</h2></div><div class="bd">' +
      (Object.keys(r.streams).map(function (k) { var v = r.streams[k]; return '<div class="hbar" style="grid-template-columns:170px minmax(0,1fr) 60px"><span>' + h(k) + '</span><span class="tr"><i style="width:' + Math.round(v / (r.t || 1) * 100) + '%"></i></span><span class="v">' + v + ' t</span></div>'; }).join('') || none) +
      '<div class="note" style="margin-top:12px">' + ic('certificate') + '<span>Use the diversion figure for BREEAM and your own carbon reporting. Every number comes off the transfer notes and weighbridge tickets.</span></div></div></div></div>' +
      loadsCard(r) +
      '<div class="card cp-gk"><div class="hd"><h2>' + ic('map-pin') + 'Every site</h2></div><div class="tw"><table class="t"><thead><tr><th>Site</th><th class="r">Tonnes</th><th class="r">Loads</th><th class="r">Diverted</th></tr></thead><tbody>' +
      (r.sites.map(function (x) { return '<tr><td><b>' + h(x.n) + '</b></td><td class="r num">' + x.tr + '</td><td class="r num">' + x.loads + '</td><td class="r"><span class="tag ' + (x.p >= 90 ? 'ok' : 'amber') + '">' + x.p + '%</span></td></tr>'; }).join('') +
        (r.sites.length > 1 ? '<tr class="cp-trtot"><td><b>Total</b></td><td class="r num"><b>' + r.t + '</b></td><td class="r num"><b>' + r.n + '</b></td><td class="r"><span class="tag ' + (r.pct >= 90 ? 'ok' : 'amber') + '">' + r.pct + '%</span></td></tr>' : '') || '<tr><td colspan="4">No loads in this period.</td></tr>') +
      '</tbody></table></div></div>' +
      '<p class="cp-note">Tonnes are the weighbridge weight when the supplier sends one, otherwise a typical weight for the container. Recovery is each recycling site\'s own reported rate. Carbon is an estimate from the UK government\'s 2026 conversion factors.</p>';
  }
  function vGreen() {
    var c = CS.cust(cid);
    return '<div class="cp-hero"><div class="bd"><h1>Waste and carbon</h1><p>' + h(c.name) + '. Every load we have moved for you, where it went, how much was diverted from landfill and the carbon, from the notes on file.</p></div><button class="btn pri" data-act="greenCsv">' + ic('download') + 'Download your report</button></div>' +
      gPicker() + (c.sites.length > 1 ? gSDrop() : '') + '<div class="cp-gbody" id="gBody">' + gBody() + '</div>';
  }
  /* every load in the period, each with its weighbridge ticket and its transfer note, to open or download */
  var LOADJ = {}, gShow = 10, PACK = 60;
  function tkNo(id) { var n = 0; String(id).split('').forEach(function (ch) { n = (n * 31 + ch.charCodeAt(0)) % 89999; }); return 'T' + (10000 + n); }
  function loadJob(id) { return CS.job(id) || PASTJ[id] || LOADJ[id]; }
  function loadsCard(r) {
    var L = r.loads.slice().sort(function (a, b) { return b.day - a.day || (a.id < b.id ? 1 : -1); }), n = L.length, show = L.slice(0, gShow);
    L.forEach(function (l) { if (l.src && !CS.job(l.id) && !PASTJ[l.id]) LOADJ[l.id] = l.src; });
    return '<div class="card cp-gk cp-loads" id="gLoads"><div class="hd"><h2>' + ic('truck') + 'Delivery tickets and waste transfer notes, to download</h2><span class="sp"></span>' +
      (n ? '<button class="btn" data-act="greenCsv">' + ic('download') + 'Spreadsheet</button><button class="btn pri" data-act="greenPdf">' + ic('download') + 'Every ticket and note, PDF</button>' : '') + '</div>' +
      (n ? '<div class="tw"><table class="t"><thead><tr><th>Date</th><th>Order</th><th class="hide-sm">Site</th><th>What</th><th class="r">Weight</th><th class="r">Diverted</th><th>Documents</th></tr></thead><tbody>' +
        show.map(function (l) {
          return '<tr><td>' + dNum(l.day) + '</td><td><b>' + h(l.id) + '</b></td><td class="hide-sm">' + h(l.site) + '</td><td>' + h(l.desc) + '<small class="cp-lm">' + h(l.mat) + '</small></td><td class="r num"><b>' + r1(l.t) + ' t</b></td><td class="r"><span class="tag ' + (l.rec >= 0.9 ? 'ok' : 'amber') + '">' + Math.round(l.rec * 100) + '%</span></td>' +
            '<td class="cp-ld"><button class="btn sm" data-act="ticket" data-id="' + h(l.id) + '">' + ic('receipt') + 'Ticket</button><button class="btn sm" data-act="wtn" data-id="' + h(l.id) + '">' + ic('certificate') + 'Transfer note</button></td></tr>';
        }).join('') + '</tbody></table></div>' +
        (n > 10 ? '<div class="cp-lmore"><span class="muted">Showing the latest ' + Math.min(gShow, n) + ' of ' + n + '</span>' + (n > gShow ? '<button class="btn" data-act="gAllLoads" data-v="more">Show ' + Math.min(40, n - gShow) + ' more</button>' : '') + (gShow > 10 ? '<button class="btn" data-act="gAllLoads" data-v="less">Show the latest 10</button>' : '') + '</div>' : '')
        : '<div class="cp-none">No loads in this period. Try a longer one.</div>') + '</div>';
  }
  function wtnHtml(j) {
      var su = CS.sup(j.sup) || {}, sv = CS.svc(j.svc), c = CS.cust(cid), s = CS.jobSite(j), t = CS.tonnes(j), soil = j.svc !== 'skip';
    return docHead('Waste Transfer Note', 'Ref ' + j.id + ' · ' + dNum(j.day)) + '<div class="dg">' +
        bx('Waste', h(sv.waste || '') + '<br>EWC ' + h(sv.ewc || '') + '<br>Container: ' + h(CS.jobDesc(j))) + bx('Site', h(s.name) + '<br>' + h(s.pc)) +
        bx('Transferor (producer)', h(c.name)) + bx('Transferee (carrier)', h(su.name || '') + '<br>' + h(su.cbdu || '')) +
        (t ? bx('Weight', '<span class="big">' + (Math.round(t * 10) / 10) + ' tonnes</span><br>' + (j.t || past(j) ? 'Weighbridge ticket ' + tkNo(j.id) : 'Typical weight for the container')) : '') +
        (su.name ? bx('Destination', h(su.name) + (su.base ? ', ' + h(su.base) : '') + '<br>' + (soil ? 'Soil recovery, ' + (su.recov || 90) + '% recovered' : 'Waste transfer station, ' + (su.recov || 90) + '% recycled')) : '') +
        bx('Broker', 'Eco-Cycle Waste Management Ltd<br>CBDU555070') + bx('Signed', '<span class="sig">' + h(su.contact || '') + '</span><br>' + h(c.contact)) + '</div>';
  }
  function ticketsHtml(j) { var q = j.svc === 'skip' ? 1 : Math.max(1, j.qty || 1), out = ''; for (var i = 1; i <= q; i++) out += (i > 1 ? '<div class="cp-tk2"></div>' : '') + ticketHtml(j, q > 1 ? i : 0, q); return out; }
  function ticketHtml(j, part, of) {
    var su = CS.sup(j.sup) || {}, s = CS.jobSite(j), t = Math.round((CS.tonnes(j) || 0) / (of || 1) * 100) / 100, k = parseInt(tkNo(j.id + (part || '')).slice(1), 10), tare = Math.round(((j.svc === 'skip' ? 7.6 : j.svc === 'roro' ? 11.6 : 16.6) + (k % 9) / 10) * 100) / 100;
    var reg = ['MV', 'YK', 'LN', 'BD', 'WA'][k % 5] + (20 + k % 6) + ' ' + String.fromCharCode(65 + k % 26) + String.fromCharCode(65 + (k >> 3) % 26) + String.fromCharCode(65 + (k >> 5) % 26), tin = 8 + k % 8, min = k % 45 + 5;
    return docHead('Weighbridge ticket ' + tkNo(j.id) + (part ? '-' + part : ''), (su.name || 'Licensed site') + (su.base ? ', ' + h(su.base) : '') + ' · ' + dNum(j.day)) + '<div class="dg">' +
      bx('Order', '<span class="big">' + h(j.id) + '</span><br>' + h(CS.jobDesc(j)) + (part ? ', load ' + part + ' of ' + of : '')) + bx('From site', h(s.name) + '<br>' + h(s.pc || '')) +
      bx('Vehicle', h(reg) + '<br>' + h(su.name || '')) + bx('In and out', tin + ':' + String(min).padStart(2, '0') + ' in, ' + tin + ':' + String(min + 9).padStart(2, '0') + ' out') +
      bx('Gross', (Math.round((tare + t) * 100) / 100).toFixed(2) + ' t') + bx('Tare', tare.toFixed(2) + ' t') +
      bx('Net weight', '<span class="big">' + t.toFixed(2) + ' tonnes</span>') + bx('Waste', h(j.mat || (j.svc !== 'skip' ? 'Soil and stones' : 'Mixed construction waste')) + '<br>EWC ' + h((CS.svc(j.svc) || {}).ewc || '')) + '</div>' +
      '<p class="dn">Weighed on arrival at ' + h(su.name || 'the receiving site') + '. The net weight is the one on the transfer note and your recycling figures.</p>';
  }
  /* the dates are typed a part at a time, so only the figures below them are redrawn */
  function gRedraw() {
    var b = $('#gBody'), t = $('#gRangeTxt span');
    if (b) b.innerHTML = gBody();
    if (t) t.textContent = gRangeTxt(gRange());
    gChartEnd();
  }
  function gChartEnd() { var ch = $('#gChart'); if (ch && ch.scrollWidth > ch.clientWidth) ch.scrollLeft = ch.scrollWidth; }

  /* ---------- orders ---------- */
  function vOrders() {
    var js = jobs().concat(pastJobs()).sort(byNew), w = waitRows();
    var F = [['all', 'All', js.length], ['site', 'On site', js.filter(onSite).length], ['coming', 'Coming up', js.filter(coming).length], ['past', 'Past', js.filter(past).length]];
    if (!F.some(function (f) { return f[0] === ordF && f[2]; })) ordF = 'all';
    var list = js.filter(function (j) { return ordF === 'all' || (ordF === 'site' && onSite(j)) || (ordF === 'coming' && coming(j)) || (ordF === 'past' && past(j)); });
    if (ordF === 'all') { var rk = function (j) { return coming(j) ? 2 : onSite(j) ? 1 : 0; }; list.sort(function (a, b) { return rk(a) - rk(b) || byNew(a, b); }); }
    ordL = list;
    return '<div class="cp-h"><div class="bd"><h1>Your orders</h1><p>Everything booked with Eco-Cycle, live and past. Tap one to see the order.</p></div></div>' +
      (w ? '<div class="cp-sec">' + ic('clock') + 'Waiting for Eco-Cycle to confirm</div><div class="cp-card cp-wait">' + w + '</div>' : '') +
      '<div class="cp-seg">' + F.filter(function (f) { return f[0] === 'all' || f[2]; }).map(function (f) { return '<button data-act="ordF" data-f="' + f[0] + '" class="' + (ordF === f[0] ? 'on' : '') + '">' + f[1] + ' ' + f[2] + '</button>'; }).join('') + '</div>' +
      '<label class="cp-search cp-oq">' + ic('search') + '<input id="ordQ" data-bind="ordQ" type="search" autocomplete="off" placeholder="Search order number, PO number, postcode or service" aria-label="Search orders" value="' + h(ordQ) + '"></label>' +
      '<div class="cp-card" id="ordList">' + ordRows() + '</div>';
  }
  /* search the orders by order number, PO number, postcode or service (Jack, 16 Dec) */
  var ordL = [];
  function ordRows() {
    var q = ordQ.toLowerCase().replace(/\s+/g, ' ').trim(), L = !q ? ordL : ordL.filter(function (j) { var s = CS.jobSite(j) || {}, hay = [j.id, j.po || '', CS.jobDesc(j), j.svc || '', s.name || '', s.pc || ''].join(' ').toLowerCase(); return q.split(' ').every(function (w) { return hay.indexOf(w) >= 0 || hay.replace(/\s/g, '').indexOf(w) >= 0; }); });
    return L.map(orderRow).join('') || '<div class="cp-none">' + (q ? 'Nothing matches "' + h(ordQ) + '". Try an order number, a PO number, a postcode or a service.' : 'No orders yet. Book your first job and it will show here.') + '</div>';
  }

  /* ---------- documents ---------- */
  function gross(n) { return Math.round(n * 120) / 100; }
  function invJobs(i) {
    var js = (i.jobs || []).map(function (id) { return CS.job(id); }).filter(Boolean);
    var sum = js.reduce(function (a, j) { return a + j.sell; }, 0);
    return js.length && Math.abs(sum - i.amount) < 0.01 ? js : [];
  }
  function paidDate(i) { return CS.dayDate(i.paidDay != null ? i.paidDay : 0); }
  function statements() {
    var invs = S.invoices.filter(function (i) { return i.cust === cid; }), now = CS.dayDate(0), out = [];
    var first = new Date(now.getFullYear(), now.getMonth() - 2, 1);
    invs.forEach(function (i) { var d = CS.dayDate(i.issued), m = new Date(d.getFullYear(), d.getMonth(), 1); if (m < first) first = m; });
    for (var k = 0; k < 6; k++) {
      var a = new Date(now.getFullYear(), now.getMonth() - k, 1), b = new Date(now.getFullYear(), now.getMonth() - k + 1, 1);
      if (a < first) break;
      var st = { key: a.getFullYear() + '-' + (a.getMonth() + 1), name: MONL[a.getMonth()] + ' ' + a.getFullYear(), bf: 0, inv: [], paid: [], current: k === 0 };
      invs.forEach(function (i) {
        var d = CS.dayDate(i.issued), p = i.status === 'paid' ? paidDate(i) : null;
        if (d < a && (!p || p >= a)) st.bf += gross(i.amount);
        if (d >= a && d < b) st.inv.push(i);
        if (p && p >= a && p < b) st.paid.push(i);
      });
      st.invT = st.inv.reduce(function (x, i) { return x + gross(i.amount); }, 0);
      st.paidT = st.paid.reduce(function (x, i) { return x + gross(i.amount); }, 0);
      st.bal = Math.round((st.bf + st.invT - st.paidT) * 100) / 100;
      out.push(st);
    }
    return out;
  }
  function docItems(tab) {
    var js = jobs().sort(byNew);
    if (tab === 'wtn') return js.filter(function (j) { return j.wtn === 'received'; }).map(function (j) {
      return { act: 'wtn', id: j.id, icon: 'certificate', t: j.id + ' · ' + CS.jobDesc(j), s: siteLine(j) + ' · ' + CS.fmtDay(j.day), tag: '<span class="tag ok">On file</span>', hay: j.id + ' ' + CS.jobDesc(j) + ' ' + siteLine(j) };
    });
    if (tab === 'conf') return js.filter(function (j) { return j.status !== 'booked'; }).map(function (j) {
      return { act: 'conf', id: j.id, icon: 'file-text', t: j.id + ' · ' + CS.jobDesc(j), s: siteLine(j) + ' · ' + whenTxt(j), tag: stTag(j), hay: j.id + ' ' + CS.jobDesc(j) + ' ' + siteLine(j) };
    });
    if (tab === 'inv') return S.invoices.filter(function (i) { return i.cust === cid; }).sort(function (a, b) { return b.issued - a.issued; }).map(function (i) {
      var ij = invJobs(i);
      return { act: 'inv', id: i.id, icon: 'receipt', t: i.id + ' · ' + money(i.amount, true) + ' + VAT', s: 'Sent ' + low(CS.fmtDay(i.issued)) + ' · ' + (i.status === 'paid' ? 'Paid' : 'Due ' + low(CS.fmtDay(i.due))),
        tag: '<span class="tag ' + (i.status === 'paid' ? 'ok' : i.due < 0 ? 'bad' : '') + '">' + (i.status === 'paid' ? 'Paid' : i.due < 0 ? (-i.due) + ' days over' : 'To pay') + '</span>',
        hay: i.id + ' ' + (i.jobs || []).join(' ') + ' ' + ij.map(siteLine).join(' ') };
    });
    return statements().map(function (st) {
      var n = st.inv.length;
      return { act: 'stmt', id: st.key, icon: 'calendar', t: st.name, s: (n ? n + (n === 1 ? ' invoice' : ' invoices') : 'Nothing invoiced') + ' · Balance ' + money(st.bal, true) + (st.current ? ' so far' : ''),
        tag: st.bal > 0 ? '<span class="tag">' + money(st.bal, true) + ' to pay</span>' : '<span class="tag ok">Nothing to pay</span>', hay: st.name + ' statement ' + st.inv.map(function (i) { return i.id; }).join(' ') };
    });
  }
  /* one card per order that has gone out: tap it for the invoice and the waste transfer note */
  function docRank(j) { return coming(j) ? 3 : onSite(j) ? 2 : wtnOn(j) ? 0 : 1; }
  function docOrders() { return jobs().concat(pastJobs()).filter(function (j) { return !coming(j); }).sort(function (a, b) { return docRank(a) - docRank(b) || byNew(a, b); }); }
  function invFor(j) { return S.invoices.filter(function (i) { return i.cust === cid && (i.jobs || []).indexOf(j.id) >= 0; })[0] || null; }
  function hasWaste(j) { return !!(CS.svc(j.svc) || {}).waste; }
  function mset() { var m = {}; try { var T = (window.parent && window.parent !== window && window.parent.ECOTEAM) || window.ECOTEAM; if (T && T.missingAll) T.missingAll().forEach(function (x) { m[x[0]] = 1; }); } catch (e) {} return m; }
  function wtnOn(j) { if (j.wtn === 'received') return true; if (j.wtn === 'missing' || j.wtn === 'chased' || j.status === 'cancelled') return false; return hasWaste(j) && past(j) && !onSite(j) && !coming(j) && !mset()[j.id]; }
  function wtnWhy(j) {
    if (!hasWaste(j)) return 'No waste taken away, so no note is needed';
    if (wtnOn(j)) return 'On file';
    if (mset()[j.id]) return 'Not back from the carrier yet. Eco-Cycle is chasing it';
    if (j.wtn === 'missing' || j.wtn === 'chased') return 'Not back from the carrier yet. Eco-Cycle is chasing it';
    return j.status === 'done' || j.status === 'collection' ? 'Not back from the carrier yet' : 'Issued once the waste is taken away';
  }
  function ordHay(j) { var s = CS.jobSite(j); return [j.id, CS.jobDesc(j), s.name, s.pc, dNum(j.day), dLong(j.day)].join(' '); }
  function ordCard(j) {
    var inv = invFor(j), w = wtnOn(j);
    return '<button class="cp-oc" data-act="ordDocs" data-id="' + h(j.id) + '" aria-label="Documents for order ' + h(j.id) + '">' +
      '<span class="cp-oc-top"><span class="rico">' + ic(CS.svc(j.svc).icon || 'truck') + '</span><span class="bd"><b>' + h(CS.jobDesc(j)) + '</b><small class="num">' + h(j.id) + '</small></span>' + ic('chevron-right', 'go') + '</span>' +
      '<span class="cp-oc-meta"><span>' + ic('map-pin') + h(siteLine(j)) + '</span><span>' + ic('calendar') + 'Delivered ' + dNum(j.day) + '</span></span>' +
      '<span class="cp-oc-docs"><i class="' + (inv && inv.status === 'paid' ? 'ok' : '') + '">' + ic('receipt') + 'Invoice' + (inv ? ' ' + h(inv.id) : '') + '</i>' +
      (hasWaste(j) ? '<i class="' + (w ? 'ok' : 'wait') + '">' + ic(w ? 'certificate' : 'clock') + (w ? 'Transfer note' : 'Note to come') + '</i>' : '') + '</span></button>';
  }
  var DT = [['ord', 'By order'], ['inv', 'Invoices'], ['stmt', 'Statements']];
  function docCount(t) { return t === 'ord' ? docOrders().length : docItems(t).length; }
  function docList() {
    var q = docQ.toLowerCase().replace(/\s+/g, ' ').trim();
    function hit(hs) { hs = hs.toLowerCase(); return !q || hs.indexOf(q) >= 0 || hs.replace(/\s+/g, '').indexOf(q.replace(/\s+/g, '')) >= 0; }
    if (docTab === 'ord') {
      var os = docOrders(), ol = os.filter(function (j) { return hit(ordHay(j)); });
      return ol.map(ordCard).join('') || '<div class="cp-none cp-oc-none">' + (os.length ? 'No order matches that search.' : 'No delivered orders yet. Paperwork shows here once a job has gone out.') + '</div>';
    }
    var all = docItems(docTab), list = all.filter(function (d) { return hit(d.hay); });
    return list.map(function (d) {
      return '<button class="cp-row" data-act="' + d.act + '" data-id="' + d.id + '"><span class="rico">' + ic(d.icon) + '</span><span class="bd"><b>' + h(d.t) + '</b><small>' + h(d.s) + '</small></span>' + d.tag + ic('chevron-right', 'go') + '</button>';
    }).join('') || '<div class="cp-none">' + (all.length ? 'Nothing matches that search.' : 'None on file yet.') + '</div>';
  }
  function vDocs() {
    if (NM) docTab = 'ord';
    if (DT.every(function (t) { return t[0] !== docTab; })) docTab = 'ord';
    var ord = docTab === 'ord';
    return '<div class="cp-h"><div class="bd"><h1>Your documents</h1><p>' + (ord ? 'One card for each order. Tap one for its invoice and waste transfer note.' : 'Your invoices, and a statement for each month.') + '</p></div></div>' +
      '<div class="cp-tools"><div class="cp-tabs cp-tabs3">' + DT.filter(function (t) { return !NM || t[0] === 'ord'; }).map(function (t) { return '<button data-act="docTab" data-tab="' + t[0] + '" class="' + (docTab === t[0] ? 'on' : '') + '"><span>' + t[1] + '</span><i>' + docCount(t[0]) + '</i></button>'; }).join('') + '</div>' +
      '<label class="cp-search">' + ic('search') + '<input id="docQ" data-bind="docQ" type="search" autocomplete="off" placeholder="' + (ord ? 'Search order number, site or postcode' : 'Search invoice number, order or site') + '" aria-label="Search documents" value="' + h(docQ) + '"></label></div>' +
      (ord ? '<div class="cp-ocs" id="docList">' + docList() + '</div><p class="cp-note">Orders still to be delivered are under Orders. Their paperwork shows here once the job has gone out.</p>' : '<div class="cp-card" id="docList">' + docList() + '</div>');
  }
  function docModal(title, body, back) {
    $('#layer').innerHTML = '<div class="scrim" data-act="closeL"></div><div class="modal cpdoc" role="dialog" aria-label="' + h(title) + '"><div class="mhd">' +
      (back ? '<button class="iconbtn" data-act="ordDocs" data-id="' + h(back) + '" aria-label="Back to order ' + h(back) + '">' + ic('chevron-left') + '</button>' : '') +
      '<h2>' + h(title) + '</h2><button class="iconbtn" data-act="closeL" aria-label="Close">' + ic('x') + '</button></div><div class="mbd"><div class="doc">' + body + '</div></div></div>';
  }
  /* the order's own sheet: what it was, then its documents */
  function ordSheet(id) {
    var j = (CS.job(id) || PASTJ[id]); if (!j || j.cust !== cid) return;
    var inv = invFor(j), w = wtnOn(j), s = CS.jobSite(j);
    function act(on, a, icon, t, sub) {
      return on ? '<button class="cp-oact" data-act="' + a + '" data-id="' + h(j.id) + '"><span class="rico">' + ic(icon) + '</span><span class="bd"><b>' + t + '</b><small>' + sub + '</small></span>' + ic('chevron-right', 'go') + '</button>'
        : '<div class="cp-oact off" aria-disabled="true"><span class="rico">' + ic(icon) + '</span><span class="bd"><b>' + t + '</b><small>' + sub + '</small></span></div>';
    }
    var invSub = inv ? h(inv.id) + ' · ' + (inv.status === 'paid' ? 'Paid' : inv.due < 0 ? (-inv.due) + ' days over' : 'Due ' + low(CS.fmtDay(inv.due))) : money(j.sell, true) + ' + VAT · ' + h(CS.cust(cid).terms);
    $('#layer').innerHTML = '<div class="scrim" data-act="closeL"></div><div class="modal cpsheet" role="dialog" aria-label="Order ' + h(j.id) + '"><div class="mhd"><h2>Order ' + h(j.id) + '</h2><button class="iconbtn" data-act="closeL" aria-label="Close">' + ic('x') + '</button></div><div class="mbd">' +
      '<div class="cp-osum"><b>' + h(CS.jobDesc(j)) + '</b><span>' + ic('map-pin') + h(s.name) + (s.pc ? ', ' + h(s.pc) : '') + '</span><span>' + ic('calendar') + (coming(j) ? 'Due ' : 'Delivered ') + dLong(j.day) + ' ' + CS.dayDate(j.day).getFullYear() + '</span></div>' +
      '<div class="cp-oacts">' + (NM ? '' : act(true, 'ordInv', 'receipt', 'View invoice', invSub)) +
      act(w, 'ordWtn', 'certificate', 'View waste transfer note', h(wtnWhy(j))) +
      act(true, 'ordConf', 'file-text', 'View booking confirmation', 'What was booked, where and when') + '</div></div></div>';
  }
  function docHead(title, sub) { return '<div class="dochd"><img src="brand/eco-logo.svg" alt="Eco-Cycle Waste Management"><div><h4>' + title + '</h4><span>' + sub + '</span></div></div>'; }
  function bx(k, v) { return '<div class="bx"><small>' + k + '</small>' + v + '</div>'; }
  var D = {
    wtn: function (id, back) { var j = loadJob(id); if (!j) return; docModal('Waste transfer note ' + j.id, wtnHtml(j), back); },
    ticket: function (id, back) { var j = loadJob(id); if (!j) return; var q = j.svc === 'skip' ? 1 : Math.max(1, j.qty || 1); docModal(q > 1 ? q + ' weighbridge tickets, ' + j.id : 'Weighbridge ticket ' + tkNo(j.id), ticketsHtml(j), back); },
    conf: function (id, back) {
      var j = CS.job(id) || PASTJ[id]; if (!j) return;
      var c = CS.cust(cid), s = CS.jobSite(j), wait = j.status === 'booked', st = ST[j.status] || [cap(j.status)];
      docModal((wait ? 'Order ' : 'Order confirmation ') + j.id, docHead(wait ? 'Order, waiting to be confirmed' : 'Order confirmation', 'Order ' + j.id) + '<div class="dg">' +
        bx('Customer', h(c.name) + '<br>' + h(c.contact)) + bx('Site', h(s.name) + '<br>' + h(s.pc)) +
        bx('What', '<span class="big">' + h(CS.jobDesc(j)) + '</span>') + bx(j.status === 'onhire' || j.status === 'done' || j.status === 'exchange' || j.status === 'collection' ? 'Delivered' : 'Delivery day', dNum(j.day) + (j.eta && coming(j) ? '<br>Window ' + h(j.eta) : '')) +
        (NM ? '' : bx('Price', '<span class="big">' + money(j.sell, true) + '</span> + VAT')) + bx('Status', h(st[0]) + (j.status === 'exchange' ? '<br>Swap ' + dNum(j.exDay) : j.status === 'collection' ? '<br>Collection ' + dNum(j.colDay) : '')) + '</div>' +
        '<p class="dn">' + (wait ? 'Eco-Cycle is confirming this order. You will get a confirmation once it is booked.' : 'Booked through Eco-Cycle Waste Management Ltd, CBDU555070.' + (j.wtn ? ' The waste transfer note is filed under Documents once it is in.' : '')) + '</p>', back);
    },
    /* an order with no invoice of its own on file: the invoice built from the order itself */
    ordInv: function (id) {
      var j = (CS.job(id) || PASTJ[id]), c = CS.cust(cid); if (!j) return;
      var s = CS.jobSite(j);
      docModal('Invoice for order ' + j.id, docHead('Invoice', 'Order ' + j.id + ' · ' + dNum(j.day)) + '<div class="dg" style="margin-bottom:12px">' + bx('To', h(c.name) + '<br>' + h(c.contact)) +
        bx('Site', h(s.name) + '<br>' + h(s.pc)) + '</div>' +
        '<table class="dt"><tr><th>Item</th><th class="r">Net</th></tr><tr><td>' + h(CS.jobDesc(j)) + '<small>' + j.id + ' · Delivered ' + dNum(j.day) + '</small></td><td class="r">' + money(j.sell, true) + '</td></tr>' +
        '<tr><td>Net</td><td class="r">' + money(j.sell, true) + '</td></tr><tr><td>VAT at 20%</td><td class="r">' + money(gross(j.sell) - j.sell, true) + '</td></tr>' +
        '<tr class="tot"><td><b>Total</b></td><td class="r"><b>' + money(gross(j.sell), true) + '</b></td></tr></table>' +
        '<p class="dn">Terms: ' + h(c.terms) + '. Prices are plus VAT at 20%.</p>', j.id);
    },
    inv: function (id, back) {
      var i = CS.inv(id), c = CS.cust(cid); if (!i) return;
      var ij = invJobs(i);
      var rows = ij.length ? ij.map(function (j) { return '<tr><td>' + h(CS.jobDesc(j)) + '<small>' + j.id + ' · ' + h(siteLine(j)) + '</small></td><td class="r">' + money(j.sell, true) + '</td></tr>'; }).join('')
        : '<tr><td>Services on account<small>See your statement for the month</small></td><td class="r">' + money(i.amount, true) + '</td></tr>';
      docModal('Invoice ' + i.id, docHead('Invoice ' + i.id, 'Sent ' + dNum(i.issued)) + '<div class="dg" style="margin-bottom:12px">' + bx('To', h(c.name) + '<br>' + h(c.contact)) +
        bx(i.status === 'paid' ? 'Paid' : 'Due', i.status === 'paid' ? dNum(i.paidDay != null ? i.paidDay : 0) : dNum(i.due) + (i.due < 0 ? '<br>' + (-i.due) + ' days over' : '')) + '</div>' +
        '<table class="dt"><tr><th>Item</th><th class="r">Net</th></tr>' + rows +
        '<tr><td>Net</td><td class="r">' + money(i.amount, true) + '</td></tr><tr><td>VAT at 20%</td><td class="r">' + money(gross(i.amount) - i.amount, true) + '</td></tr>' +
        '<tr class="tot"><td><b>Total</b></td><td class="r"><b>' + money(gross(i.amount), true) + '</b></td></tr></table>' +
        '<p class="dn">' + (i.status === 'paid' ? 'Paid, thank you.' : 'Terms: ' + h(c.terms) + '.') + '</p>', back);
    },
    stmt: function (key) {
      var st = statements().filter(function (x) { return x.key === key; })[0], c = CS.cust(cid); if (!st) return;
      var lines = st.inv.map(function (i) { return { d: i.issued, t: 'Invoice ' + i.id, a: gross(i.amount) }; }).concat(st.paid.map(function (i) { return { d: i.paidDay != null ? i.paidDay : 0, t: 'Payment received, ' + i.id, a: -gross(i.amount) }; })).sort(function (a, b) { return a.d - b.d; });
      docModal('Statement, ' + st.name, docHead('Statement of account', st.name) + '<div class="dg" style="margin-bottom:12px">' + bx('Account', h(c.name) + '<br>' + h(c.terms)) + bx(st.current ? 'Balance so far' : 'Balance at month end', '<span class="big">' + money(st.bal, true) + '</span>') + '</div>' +
        '<table class="dt"><tr><th>Date</th><th>Detail</th><th class="r">Amount</th></tr>' +
        '<tr><td></td><td>Brought forward</td><td class="r">' + money(st.bf, true) + '</td></tr>' +
        (lines.map(function (l) { return '<tr><td>' + dNum(l.d).replace(/ \d{4}$/, '') + '</td><td>' + h(l.t) + '</td><td class="r">' + money(l.a, true) + '</td></tr>'; }).join('') || '<tr><td></td><td>No invoices or payments in ' + st.name + '</td><td class="r"></td></tr>') +
        '<tr class="tot"><td></td><td><b>Balance</b></td><td class="r"><b>' + money(st.bal, true) + '</b></td></tr></table>' +
        '<p class="dn">All amounts include VAT at 20%.</p>');
    }
  };

  /* ---------- book a job ---------- */
  function newB(site) { return { step: site != null ? 2 : 1, site: site != null ? site : null, addr: '', pc: '', svc: null, size: 8, loads: 1, other: 'aggregates', more: false, day: null, note: '', sent: null }; }
  function item() { return B.svc === 'skip' ? { svc: 'skip', size: B.size, qty: 1 } : B.svc === 'grab' ? { svc: 'grab', qty: B.loads } : { svc: B.other }; }
  function itemLabel(it) {
    if (it.svc === 'skip') return it.size + ' yard skip';
    if (it.svc === 'grab') return 'grab hire, ' + it.qty + (it.qty > 1 ? ' loads' : ' load');
    var o = OTHER.filter(function (x) { return x[0] === it.svc; })[0]; return o ? o[1].toLowerCase().replace('heras', 'Heras') : it.svc;
  }
  /* the price only shows for a service this customer has had before on this site: priced the same way the office prices it */
  function rate(site, it) {
    if (site == null || site === 'new' || (it.svc !== 'skip' && it.svc !== 'grab')) return null;
    var had = jobs().filter(function (j) { return j.site === site && j.svc === it.svc && (it.svc !== 'skip' || j.size === it.size); });
    if (!had.length) return null;
    try { var r = CS.lookup(CS.cust(cid).sites[site].pc, it); if (r.length && r[0].sell) return r[0].sell; } catch (e) {}
    var last = had[had.length - 1]; return Math.round(last.sell / (last.qty || 1) * (it.qty || 1));
  }
  function bSite() { var c = CS.cust(cid); return B.site === 'new' ? clean(B.addr, 80) + ', ' + fixPc(B.pc) : B.site != null ? c.sites[B.site].name + ', ' + c.sites[B.site].pc : ''; }
  function fixPc(p) { p = String(p || '').toUpperCase().replace(/[^A-Z0-9]/g, ''); return p.length > 3 ? p.slice(0, -3) + ' ' + p.slice(-3) : p; }
  function priceLine(r, per) { return r != null ? '<span class="pr">' + money(r) + ' <small>+ VAT' + (per || '') + '</small></span><small>Your agreed rate</small>' : '<span class="tag amber">Quote needed</span>'; }
  function steps() {
    var L = ['Site', 'Service', 'Day'];
    return '<ol class="cp-steps">' + L.map(function (l, i) {
      var n = i + 1, done = B.step > n, inner = '<span class="n">' + (done ? ic('check') : n) + '</span><span class="lb">' + l + '</span>';
      return '<li class="' + (B.step === n ? 'on' : done ? 'done' : '') + '">' + (done ? '<button data-act="bkStep" data-n="' + n + '">' + inner + '</button>' : '<span class="st">' + inner + '</span>') + '</li>';
    }).join('') + '</ol>';
  }
  function vBook() {
    if (!B) B = newB();
    var c = CS.cust(cid), js = jobs(), out = '';
    if (B.sent) {
      var q = B.sent;
      return '<div class="cp-wiz"><div class="cp-done"><span class="big">' + ic('check') + '</span><h2>' + (q.quote ? 'Quote request sent' : 'Booking request created') + '</h2>' +
        '<p>' + (q.quote ? 'Eco-Cycle will send you a price first. Nothing is booked until you agree it.' : 'We\'ll confirm when it\'s done.') + '</p>' +
        '<div class="what">' + h(q.what) + '<br>' + h(q.site) + '<br>' + h(q.day) + (q.price != null ? '<br>' + money(q.price) + ' + VAT, your agreed rate' : '') + '</div>' +
        '<div class="btns"><button class="btn pri" data-act="go" data-v="home">' + ic('home') + 'Back to home</button><button class="btn" data-act="bkAgain">' + ic('plus') + 'Book another job</button></div></div></div>';
    }
    out += '<div class="cp-h"><div class="bd"><h1>Book a job</h1><p>Three quick steps. It goes to the Eco-Cycle office to confirm.</p></div></div>' + steps();
    if (B.step === 1) {
      out += '<div class="cp-q">Which site is it for?</div><div class="cp-opts one">' + c.sites.map(function (s, i) {
        var n = js.filter(function (j) { return j.site === i && onSite(j); }).length;
        return '<button class="cp-opt rowy' + (B.site === i ? ' on' : '') + '" data-act="bkSite" data-site="' + i + '"><span class="pin">' + ic('map-pin') + '</span><span class="bd"><b>' + h(s.name) + '</b><small>' + h(s.pc) + ' · ' + (n ? n + ' on site now' : 'Nothing on site') + '</small></span>' + ic('chevron-right') + '</button>';
      }).join('') +
        '<button class="cp-opt rowy' + (B.site === 'new' ? ' on' : '') + '" data-act="bkSite" data-site="new"><span class="pin">' + ic('plus') + '</span><span class="bd"><b>A new site</b><small>Somewhere we have not been for you yet. Eco-Cycle will send you a price first.</small></span>' + ic('chevron-right') + '</button></div>';
      if (B.site === 'new') out += '<div class="cp-form"><div class="field"><label for="bkAddr">Site address</label><input id="bkAddr" data-bind="addr" autocomplete="off" placeholder="12 Mill Lane" value="' + h(B.addr) + '"></div>' +
        '<div class="field"><label for="bkPc">Postcode</label><input id="bkPc" data-bind="pc" autocomplete="off" placeholder="WA1 2AB" value="' + h(B.pc) + '"></div>' +
        '<button class="btn pri" data-act="bkNew">Next' + ic('arrow-right') + '</button></div>';
    } else if (B.step === 2) {
      var isNew = B.site === 'new', gr = rate(B.site, { svc: 'grab', qty: B.loads });
      out += '<div class="cp-q">What do you need?<small>' + h(bSite()) + (isNew ? '. A new site, so Eco-Cycle will send you a price first.' : '') + '</small></div>' +
        '<div class="cp-grp">' + ic('skip') + 'Skip hire</div><div class="cp-opts four">' + SIZES.map(function (z) {
          return '<button class="cp-opt' + (B.svc === 'skip' && B.size === z ? ' on' : '') + '" data-act="bkSize" data-size="' + z + '"><b>' + z + ' yard skip</b>' + priceLine(rate(B.site, { svc: 'skip', size: z, qty: 1 })) + '</button>';
        }).join('') + '</div>' +
        '<div class="cp-grp">' + ic('truck') + 'Grab hire</div><div class="cp-opt cp-grab' + (B.svc === 'grab' ? ' on' : '') + '"><span class="bd"><b>Grab hire, by the load</b>' + priceLine(gr, B.loads > 1 ? ' for ' + B.loads + ' loads' : ' a load') + '</span>' +
        '<span class="cp-stepper"><button data-act="bkLoads" data-d="-1" aria-label="One load fewer">-</button><span>' + B.loads + (B.loads > 1 ? ' loads' : ' load') + '</span><button data-act="bkLoads" data-d="1" aria-label="One load more">+</button></span>' +
        '<button class="btn pri" data-act="bkGrab">Choose' + ic('arrow-right') + '</button></div>' +
        '<div class="cp-grp">' + ic('stack') + 'Something else</div>' +
        (B.more ? '<div class="cp-form"><div class="field"><label for="bkOther">What do you need?</label><select id="bkOther" data-bind="other">' + OTHER.map(function (o) { return '<option value="' + o[0] + '"' + (B.other === o[0] ? ' selected' : '') + '>' + o[1] + '</option>'; }).join('') + '</select></div>' +
          '<button class="btn pri" data-act="bkOther">Choose' + ic('arrow-right') + '</button></div>'
          : '<button class="cp-opt rowy" data-act="bkMore"><span class="pin">' + ic('plus') + '</span><span class="bd"><b>Something else</b><small>Aggregates, readymix concrete, site toilets, welfare units and storage containers. Eco-Cycle will send you a price.</small></span>' + ic('chevron-right') + '</button>');
    } else {
      var it = item(), r = rate(B.site, it), other = it.svc !== 'skip' && it.svc !== 'grab';
      out += '<div class="cp-q">Which day?<small>' + h(cap(itemLabel(it))) + ' · ' + h(bSite()) + '</small></div><div class="cp-days">' + [1, 2, 3, 4, 5].map(function (n) {
        var off = CS.wd(n), d = CS.dayDate(off);
        return '<button class="cp-opt' + (B.day === off ? ' on' : '') + '" data-act="bkDay" data-day="' + off + '"><b>' + (off === 1 ? 'Tomorrow' : DOWL[d.getDay()]) + '</b><small>' + d.getDate() + ' ' + MON[d.getMonth()] + '</small></button>';
      }).join('') + '</div>' +
        '<div class="cp-form"><div class="field"><label for="bkNote">' + (other ? 'How many, and for how long?' : 'Anything we should know? (optional)') + '</label><input id="bkNote" data-bind="note" autocomplete="off" placeholder="' + (other ? '2 toilets for 6 weeks' : 'Gate code, where to put it, mornings only') + '" value="' + h(B.note) + '"></div></div>' +
        '<div class="cp-sum"><dl><dt>Site</dt><dd>' + h(bSite()) + (B.site === 'new' ? ' <span class="tag">New site</span>' : '') + '</dd><dt>Service</dt><dd>' + h(cap(itemLabel(it))) + '</dd><dt>Day</dt><dd>' + (B.day != null ? h(dLong(B.day)) : '<span class="muted">Pick a day above</span>') + '</dd>' +
        '</dl><dl class="tot"><dt>Price</dt><dd>' + (r != null ? money(r) + ' <small>+ VAT, your agreed rate</small>' : '<small>Eco-Cycle will send you a price</small>') + '</dd></dl>' +
        '<div class="act"><button class="btn pri" data-act="bkSend">' + ic('send') + (r != null ? 'Send booking request' : 'Request a quote') + '</button><p>' + (r != null ? 'This goes to the Eco-Cycle office as a request. We\'ll confirm when it\'s done.' : (B.site === 'new' ? 'A new site' : 'A new service for this site') + ', so Eco-Cycle will price it and come back to you.') + '</p></div></div>';
    }
    return '<div class="cp-wiz">' + out + '</div>';
  }
  function sendBooking() {
    if (B.day == null) { toast('Pick a day first.', 'calendar'); return; }
    var c = CS.cust(cid), it = item(), isNew = B.site === 'new', r = rate(B.site, it), note = clean(B.note, 160);
    var siteTxt = isNew ? 'NEW site: ' + clean(B.addr, 80) + ', ' + fixPc(B.pc) : 'Existing site: ' + c.sites[B.site].name + ' ' + c.sites[B.site].pc;
    var want = 'Wants: ' + itemLabel(it) + ', ' + dLong(B.day) + '.';
    var text = r != null
      ? 'Portal request. Existing customer: ' + c.name + '. ' + siteTxt + '. ' + want + ' Had before on this site. Please book it at their agreed rate, ' + money(r) + ' + VAT.'
      : 'Portal request for a quote. Existing customer: ' + c.name + '. ' + siteTxt + '. ' + want + (isNew ? '' : ' New service for this site, no agreed rate yet.');
    if (note) text += ' Note from ' + c.first + ': ' + note + '.';
    var t = CS.incoming({ party: { type: 'customer', id: cid }, ch: 'portal', subject: r != null ? 'Portal booking request' : 'Portal quote request', text: text });
    B.sent = { what: cap(itemLabel(it)), site: bSite(), day: dLong(B.day), quote: r == null, price: r };
    t.portalReq = B.sent;
    CS.commit('portal'); window.scrollTo(0, 0);
  }

  /* a quote sent from the office, opened from the link in the WhatsApp or email */
  function renderQuote() {
    chrome();
    var q = CS.quote(qid);
    if (!q) { $('#cview').innerHTML = '<div class="phello"><h2>Quote not found</h2><p>Give us a ring on 03300 248 680 and we\'ll sort it.</p></div>'; return; }
    var p = CS.party(q.cust ? { type: 'customer', id: q.cust } : { type: 'lead', id: q.lead });
    var held = new Date(); held.setDate(held.getDate() + 14);
    $('#cview').innerHTML = '<div class="phello"><h2>Hi ' + h(p.first) + '</h2><p>Here\'s your price from Eco-Cycle. One tap and it\'s booked.</p></div>' +
      '<div class="acard pquote"><small class="muted">Quote ' + h(q.id) + '</small><b class="pqi">' + h(q.desc) + '</b>' + (q.when ? '<span class="muted">' + h(q.when) + (q.pc ? ' · ' + h(q.pc) : '') + '</span>' : '') +
      '<div class="pqp">' + money(q.sell) + '<small> + VAT</small></div>' +
      '<ul class="pqinc">' + (q.roro ? '<li>' + ic('check') + q.roro.allow + ' tonnes included. Over that, £' + q.roro.sell + ' a tonne + VAT</li>' : '') + '<li>' + ic('check') + 'Delivery and collection</li><li>' + ic('check') + 'Waste transfer note, sent to you</li>' + (q.permit ? '<li>' + ic('check') + 'Council permit sorted</li>' : '') + '<li>' + ic('check') + 'Registered carrier CBDU555070</li></ul>' +
      '<small class="muted">Price held until ' + held.toLocaleDateString('en-GB', { day: 'numeric', month: 'long' }) + '</small>' +
      (q.accepted ? '<div class="note" style="background:var(--ok-l);margin-top:12px">' + ic('circle-check') + '<span><b>Accepted, thank you.</b> We\'ll confirm the delivery window on WhatsApp shortly.</span></div>' :
        '<div class="btns" style="margin-top:14px;grid-template-columns:1fr"><button class="btn pri" data-act="acceptQ" style="height:48px;font-size:15px">' + ic('check') + 'Accept and book it</button><a class="btn" href="tel:03300248680">' + ic('phone') + 'Ring us about it</a></div>') + '</div>' +
      '<p class="muted" style="text-align:center;font-size:11.5px;margin:10px 0 0">A single point of contact for complex waste requirements.</p>';
  }
  function acceptQuote() {
    var q = CS.quote(qid); if (!q || q.accepted) return;
    q.accepted = true; q.status = 'won';
    var p = q.cust ? { type: 'customer', id: q.cust } : { type: 'lead', id: q.lead };
    CS.incoming({ party: p, ch: 'portal', subject: 'Quote ' + q.id + ' accepted', text: 'Accepted quote ' + q.id + ': ' + (q.item || q.desc) + ' at ' + (q.pc || '') + ' ' + (q.when || '').toLowerCase() + ', ' + money(q.sell) + ' + VAT. Please book it.' });
    CS.commit('portal'); renderQuote(); toast('Accepted. Eco-Cycle will confirm the window on WhatsApp.', 'circle-check');
  }
  /* swap or collect a skip that is on site: the office inbox already knows these two */
  function request(kind, jid) {
    var j = CS.job(jid), s = CS.jobSite(j), ex = kind === 'exchange';
    asked[jid] = ex ? 'Swap' : 'Collection';
    CS.incoming({ party: { type: 'customer', id: cid }, ch: 'portal', subject: 'Customer link request', text: (ex ? 'Swap' : 'Collection') + ' requested for the ' + CS.lcDesc(CS.jobDesc(j)) + ' at ' + s.name + ' (' + j.id + '), tomorrow if possible.', scn: { kind: kind, job: jid, day: 1 } });
    CS.commit('portal');
    toast((ex ? 'Swap' : 'Collection') + ' request created. We\'ll confirm when it\'s done.', 'circle-check');
  }

  var A = {
    go: function (el) { go(el.dataset.v); },
    book: function (el) { B = newB(el.dataset.site != null ? +el.dataset.site : null); go('book'); },
    ordF: function (el) { ordF = el.dataset.f; go('orders', view === 'orders'); },
    docTab: function (el) { var t = el.dataset.tab; docTab = t === 'wtn' || t === 'conf' ? 'ord' : t; docQ = ''; go('docs', view === 'docs'); },
    ordDocs: function (el) { ordSheet(el.dataset.id); },
    ordInv: function (el) { if (NM) return; var j = (CS.job(el.dataset.id) || PASTJ[el.dataset.id]); if (!j) return; var i = invFor(j); if (i) D.inv(i.id, j.id); else D.ordInv(j.id); },
    ordWtn: function (el) { D.wtn(el.dataset.id, el.dataset.id); },
    ordConf: function (el) { D.conf(el.dataset.id, el.dataset.id); },
    gSite: function (el) { var n = el.dataset.v, N = gSNames(), L = gS === 'all' ? N.slice() : gS.slice(), i = L.indexOf(n); if (i >= 0) L.splice(i, 1); else L.push(n); gS = L.length === N.length ? 'all' : N.filter(function (x) { return L.indexOf(x) >= 0; }); render(); gChartEnd(); },
    gSAll: function (el) { gS = el.dataset.v === '1' ? 'all' : []; render(); gChartEnd(); },
    gSOpen: function () { gSOpen = !gSOpen; render(); gChartEnd(); },
    gPer: function (el) {
      var p = el.dataset.p; if (!GP.some(function (x) { return x[0] === p; })) return;
      if (p === 'pick' && gP !== 'pick') { var rg = gRange(); gFrom = iso(rg.a); gTo = iso(rg.b); }
      gP = p; gSave(); render(); gChartEnd();
    },
    greenCsv: function () {
      var rg = gRange(), r = gSum(gL(), rg), c = CS.cust(cid), rows = [['Waste and carbon, ' + (gS === 'all' ? '' : gSTxt() + ', ') + gRangeTxt(rg)], [], ['Date', 'Order', 'Site', 'What', 'Material', 'Taken to', 'Weighbridge ticket', 'Transfer note', 'Tonnes', 'Recycled or recovered %']];
      r.loads.forEach(function (l) { rows.push([dNum(l.day), l.id, l.siteLine, l.desc, l.mat, (l.sup.name || '') + (l.sup.base ? ', ' + l.sup.base : ''), tkNo(l.id), l.id, r1(l.t), Math.round(l.rec * 100)]); });
      rows.push([]); rows.push(['Total', '', '', r.n + (r.n === 1 ? ' load' : ' loads'), '', '', '', '', r.t, r.pct]);
      var csv = rows.map(function (x) { return x.map(function (v) { v = String(v == null ? '' : v); return /[",\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; }).join(','); }).join('\n');
      try { var a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' })); a.download = c.name.replace(/[^A-Za-z0-9]+/g, '-') + '-recycling-report.csv'; document.body.appendChild(a); a.click(); setTimeout(function () { a.remove(); }, 500); } catch (e) {}
      toast('Your recycling report is downloading.', 'download');
    },
    ticket: function (el) { D.ticket(el.dataset.id); },
    gAllLoads: function (el) { var more = el && el.dataset.v === 'more'; gShow = more ? gShow + 40 : 10; var b = $('#gBody'); if (b) b.innerHTML = gBody(); var c = $('#gLoads'); if (c && !more) c.scrollIntoView({ block: 'start' }); },
    greenPdf: function () {
      var rg = gRange(), r = gSum(gL(), rg), c = CS.cust(cid), L = r.loads.slice().sort(function (a, b) { return b.day - a.day; }), all = L.length; L = L.slice(0, PACK);
      var out = '<div class="pp-cover">' + docHead('Tickets and transfer notes', h(c.name) + (gS === 'all' ? '' : ', ' + h(gSTxt())) + ' · ' + h(gRangeTxt(rg))) + '<p>' + (all > L.length ? 'The latest ' + L.length + ' of ' + all + ' loads. ' : L.length + (L.length === 1 ? ' load. ' : ' loads. ') ) + 'In this period: ' + r.t + ' tonnes, ' + r.pct + '% diverted from landfill.</p></div>';
      L.forEach(function (l) { var j = l.src || loadJob(l.id); if (!j) return; out += '<div class="pp-doc">' + ticketsHtml(j) + '</div><div class="pp-doc">' + wtnHtml(j) + '</div>'; });
      var p = document.getElementById('cpPrint'); if (!p) { p = document.createElement('div'); p.id = 'cpPrint'; document.body.appendChild(p); }
      p.innerHTML = out; document.body.classList.add('cp-printing');
      toast('Your ' + L.length * 2 + ' documents are ready' + (all > L.length ? ', the latest ' + L.length + ' loads. Pick a shorter period for earlier ones' : '') + '. Choose Save as PDF to download them.', 'download');
      setTimeout(function () { try { window.print(); } catch (e) {} setTimeout(function () { document.body.classList.remove('cp-printing'); }, 400); }, 300);
    },
    swap: function (el) { request('exchange', el.dataset.id); },
    collect: function (el) { request('collect', el.dataset.id); },
    wtn: function (el) { D.wtn(el.dataset.id); },
    conf: function (el) { D.conf(el.dataset.id); },
    inv: function (el) { if (!NM) D.inv(el.dataset.id); },
    stmt: function (el) { if (!NM) D.stmt(el.dataset.id); },
    bkSite: function (el) { var v = el.dataset.site; B.svc = null; B.day = null; if (v === 'new') { B.site = 'new'; render(); var a = $('#bkAddr'); if (a) a.focus(); } else { B.site = +v; B.step = 2; render(); window.scrollTo(0, 0); } },
    bkNew: function () {
      if (clean(B.addr).length < 4) { toast('Add the site address.', 'map-pin'); return; }
      if (!/^[A-Z]{1,2}\d[A-Z\d]?\d[A-Z]{2}$/.test(fixPc(B.pc).replace(' ', ''))) { toast('Add the full site postcode.', 'map-pin'); return; }
      B.step = 2; render(); window.scrollTo(0, 0);
    },
    bkSize: function (el) { B.svc = 'skip'; B.size = +el.dataset.size; B.step = 3; render(); window.scrollTo(0, 0); },
    bkLoads: function (el) { B.loads = Math.max(1, Math.min(6, B.loads + (+el.dataset.d))); render(); },
    bkGrab: function () { B.svc = 'grab'; B.step = 3; render(); window.scrollTo(0, 0); },
    bkMore: function () { B.more = true; render(); },
    bkOther: function () { B.svc = 'other'; B.step = 3; render(); window.scrollTo(0, 0); },
    bkDay: function (el) { B.day = +el.dataset.day; render(); },
    bkStep: function (el) { B.step = +el.dataset.n; render(); window.scrollTo(0, 0); },
    bkSend: function () { sendBooking(); },
    bkAgain: function () { B = newB(); go('book'); },
    acceptQ: function () { acceptQuote(); },
    closeL: function () { $('#layer').innerHTML = ''; }
  };
  document.addEventListener('click', function (e) { var el = e.target.closest('[data-act]'); if (!el) return; var a = el.getAttribute('data-act'); if (A[a]) { e.preventDefault(); A[a](el); } });
  function bind(e) {
    var el = e.target, k = el && el.getAttribute && el.getAttribute('data-bind'); if (!k) return;
    if (k === 'ordQ') { ordQ = el.value; var ol = $('#ordList'); if (ol) ol.innerHTML = ordRows(); }
    if (k === 'docQ') { docQ = el.value; var l = $('#docList'); if (l) l.innerHTML = docList(); }
    else if (k === 'gFrom' || k === 'gTo') { if (fromIso(el.value) == null) return; if (k === 'gFrom') gFrom = el.value; else gTo = el.value; gSave(); gRedraw(); }
    else if (B) B[k] = el.value;
  }
  document.addEventListener('input', bind);
  document.addEventListener('change', bind);
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') A.closeL();
    if (e.key === 'Enter' && e.target && (e.target.id === 'bkAddr' || e.target.id === 'bkPc')) A.bkNew();
  });
  window.addEventListener('hashchange', function () { if (qid) return; var v = (location.hash || '').replace('#', ''); if (v === 'documents') v = 'docs'; if (VIEWS.indexOf(v) < 0) v = 'home'; if (v !== view) { A.closeL(); go(v); } });
  CS.on(function () { if (!$('#layer').innerHTML) { if (qid) renderQuote(); else render(); } });
  if (qid) renderQuote(); else render();
})();
