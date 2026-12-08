/* Eco-Cycle layer. Home opens on the order flow: every order from the first message to the money in, one band,
   each stage a number you can tap. Every figure is counted from the same sample data the rest of the demo uses. */
(function () {
  function start(tries) {
    var UI = window.ECOUI, CS = window.CS, V2 = window.ECOV2, V3 = window.ECOV3;
    if (!(UI && UI.V && UI.V.home && CS && CS.S && V2 && V2.x && V3 && V3.forecast && V3.all && window.ECOHOME)) { if ((tries || 0) < 120) setTimeout(function () { start((tries || 0) + 1); }, 50); return; }
    var ui = UI.ui, ic = window.ic || function () { return ''; }, orig = UI.V.home;
    function h(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
    function money(n) { return '£' + Math.round(n).toLocaleString('en-GB'); }
    function plural(n, one, many) { return n + ' ' + (n === 1 ? one : (many || one + 's')); }

    /* money in this month: every order whose payment landed between the 1st and yesterday, whenever the order was */
    function paidIn() { var f = -(CS.dayDate(0).getDate() - 1); return V3.all().filter(function (o) { if (o.pay !== 'paid' || o.payDays == null) return false; var d = Math.min(-1, o.off + o.payDays); return d >= f && d <= -1; }).reduce(function (a, o) { return a + o.sell; }, 0); }
    window.ECOPAIDIN = paidIn;
    var CH = { phone: ['Phone', 'phone'], wa: ['WhatsApp', 'whatsapp'], email: ['Email', 'mail'], web: ['Website', 'world'], portal: ['Portal', 'user'] };
    function stages() {
      var S = CS.S, today = 0;
      var inT = S.threads.filter(function (t) { return !t.done && CS.needsYou(t) && t.party && (t.party.type === 'customer' || t.party.type === 'lead' || t.party.type === 'newlead'); });
      var byCh = {}; inT.forEach(function (t) { var k = t.portal ? 'portal' : t.ch; byCh[k] = (byCh[k] || 0) + 1; });
      var q = S.quotes.filter(function (x) { return x.status === 'sent'; });
      var booked = S.jobs.filter(function (j) { return j.status === 'booked'; });
      var conf = S.jobs.filter(function (j) { return j.status === 'confirmed' && j.day >= today; });
      var onsite = S.jobs.filter(function (j) { return j.status === 'onhire' || j.status === 'exchange' || j.status === 'collection'; });
      var unpaid = S.invoices.filter(function (i) { return i.status !== 'paid'; }), late = unpaid.filter(function (i) { return i.due < 0; });
      var paid = paidIn();
      function sum(l, k) { return l.reduce(function (a, x) { return a + (x[k] || 0); }, 0); }
      return [
        { k: 'in', n: inT.length, t: 'New in', s: inT.length ? Object.keys(byCh).map(function (c) { return (CH[c] || [c])[0] + ' ' + byCh[c]; }).join(' · ') : 'Nothing waiting', act: 'data-act="go" data-v="inbox"', live: true },
        { k: 'quoted', n: q.length, t: 'Quoted', s: q.length ? money(sum(q, 'sell')) + ' waiting for a yes' : 'No quotes out', act: 'data-act="go" data-v="quotes"' },
        { k: 'booked', n: booked.length, t: 'Sent to partner', s: booked.length ? 'Waiting for them to confirm' : 'All confirmed', act: 'data-act="go" data-v="jobs"', warn: booked.length > 0 },
        { k: 'conf', n: conf.length, t: 'Confirmed', s: 'Day and window agreed', act: 'data-act="go" data-v="board"' },
        { k: 'site', n: onsite.length, t: 'On site', s: 'Skips out, swaps and collections', act: 'data-act="jobTab" data-v="skips"' },
        { k: 'inv', n: unpaid.length, t: 'Invoiced', s: late.length ? '<b class="late">' + money(sum(late, 'amount')) + ' overdue</b>' : money(sum(unpaid, 'amount')) + ' to come in', act: 'data-act="go" data-v="credit"' },
        { k: 'paid', n: money(paid), t: 'Paid this month', s: 'Matched to the invoice', act: 'data-act="go" data-v="money"', end: true }
      ];
    }
    function flow() {
      var st = stages(), firstSeen = !ui.ecoFlowSeen; ui.ecoFlowSeen = true;
      return '<section class="eco-flow' + (firstSeen ? ' first' : '') + '" id="ecoFlow" aria-label="Every order, from the first message to the money in">' +
        '<div class="ef-h"><div><small class="ef-k"><i class="ef-dot"></i>Live order flow</small><h3>Every order, from the first message to the money in.</h3></div>' +
        '<span class="ef-chan" aria-label="Where orders come in">' + ['phone', 'whatsapp', 'mail', 'world', 'user'].map(function (n) { return ic(n); }).join('') + '</span></div>' +
        '<ol class="ef-row">' + st.map(function (x, i) {
          return '<li class="ef-st ef-' + x.k + (x.warn ? ' warn' : '') + (x.end ? ' end' : '') + '" style="--i:' + i + '"><button ' + x.act + '>' +
            '<b class="ef-n">' + x.n + '</b><span class="ef-t">' + h(x.t) + '</span><small class="ef-s">' + x.s + '</small></button></li>';
        }).join('') + '</ol>' +
        '<div class="ef-f">' + ic('bolt') + '<span>Phone, WhatsApp, email, the website and the customer portal all land in one inbox, already read and priced. Nothing lives in someone\'s head or a spreadsheet.</span></div>' +
        '</section>';
    }
    UI.V.home = function () {
      var html = orig.apply(this, arguments);
      return html;   /* the order flow band now opens the Live board (Jack, 1 Dec) */
    };
    /* the stopwatch: from opening an order to it being placed (partner booked, customer told, invoice raised), timed for real on screen */
    var A = UI.A, t0 = 0;
    ['newOrder'].forEach(function (k) { var f = A[k]; if (f) A[k] = function () { t0 = Date.now(); return f.apply(this, arguments); }; });
    if (V2.x && V2.x.order) { var xo = V2.x.order; V2.x.order = function () { if (!window.ECOSW.hold) t0 = Date.now(); return xo.apply(this, arguments); }; }
    window.ECOSW = { hold: false, start: function () { t0 = Date.now(); } };   /* Quick order (x-quick.js) starts the clock when it opens */
    var place = A.ordPlace;
    if (place) A.ordPlace = function () {
      var before = CS.S.jobs.length, started = t0, out = place.apply(this, arguments), nj = CS.S.jobs.length > before ? CS.S.jobs[CS.S.jobs.length - 1] : null;
      if (nj && started && !window.ECOSW.hold) {
        t0 = 0; var ms = Math.max(100, Date.now() - started); window.ECOSW.last = ms; stopwatch(ms, nj);
        /* the big number on the Order placed card */
        var dc = document.querySelector('#layer .donecard'), s1 = ms / 1000;
        if (dc && !dc.querySelector('.sw-big')) { var bg = document.createElement('div'); bg.className = 'sw-big'; bg.innerHTML = '<small>Order placed in</small><b>' + (s1 < 60 ? (Math.round(s1 * 10) / 10).toFixed(1) + ' seconds' : Math.floor(s1 / 60) + ' min ' + Math.round(s1 % 60) + ' s') + '</b>'; dc.insertBefore(bg, dc.firstChild); }
      }
      return out;
    };
    function stopwatch(sec, j) {
      try {
        var old = document.getElementById('ecoSw'); if (old) old.remove();
        var c = CS.cust(j.cust) || {}, su = CS.sup(j.sup) || {}, s1 = sec / 1000, mm = Math.floor(s1 / 60), ss = Math.round(s1 % 60), shown = s1 < 60 ? (Math.round(s1 * 10) / 10).toFixed(1) + '<i> seconds</i>' : mm + ':' + (ss < 10 ? '0' : '') + ss;
        var d = document.createElement('div'); d.id = 'ecoSw'; d.className = 'eco-sw'; d.setAttribute('role', 'status');
        d.innerHTML = '<div class="sw-t"><small>Order placed in</small><b>' + shown + '</b></div><ul>' +
          '<li>' + ic('check') + h(su.name || 'Partner') + ' booked</li><li>' + ic('check') + h(window.ECOSTAFF ? window.ECOSTAFF.first() : 'Ben') + ' sent ' + h((c.first || c.name || 'the customer')) + ' the confirmation ' + (c.email ? 'by email' : 'on WhatsApp') + '</li><li>' + ic('check') + (/after the job/.test(((document.querySelector('#layer .donecard') || {}).textContent) || '') ? 'Invoice goes after the job' : 'Invoice raised') + '</li></ul>' +
          '<button class="sw-x" data-act="ecoSwClose" aria-label="Close">' + ic('x') + '</button>';
        document.body.appendChild(d);
        clearTimeout(window.__ecoSwT); window.__ecoSwT = setTimeout(function () { d.classList.add('out'); setTimeout(function () { if (d.parentNode) d.parentNode.removeChild(d); }, 400); }, 9000);
      } catch (e) {}
    }
    A.ecoSwClose = function () { var d = document.getElementById('ecoSw'); if (d) d.remove(); };
    /* ---------- the live board: every job today and every skip out, on one map, with what needs a look ---------- */
    (function () {
      var L = UI.VIEWS; if (L.some(function (x) { return x.k === 'board'; })) return;
      var at = -1; L.forEach(function (x, i) { if (x.k === 'inbox') at = i; });
      L.splice(at < 0 ? 1 : at + 1, 0, { k: 'board', g: 'Work', n: 'Live board', ic: 'map-pin', sub: 'Every job today and every skip out, on one map, with what needs a look' });
    })();
    var X2 = V2.x;
    var OUT = { WA1: [53.39, -2.59], WA4: [53.37, -2.56], WA5: [53.40, -2.64], WA7: [53.33, -2.70], WN5: [53.54, -2.68], NR6: [52.66, 1.27], NR13: [52.64, 1.44], B26: [52.47, -1.78], B14: [52.42, -1.88],
      PR8: [53.63, -3.01], PR9: [53.66, -2.98], SE16: [51.495, -0.05], LS25: [53.78, -1.36], L37: [53.565, -3.06], M50: [53.47, -2.29], L23: [53.485, -3.02], L3: [53.41, -2.99] };
    var TOWN = { Warrington: [53.39, -2.59], 'Stoke-on-Trent': [53.00, -2.18], Norwich: [52.63, 1.30], Wigan: [53.55, -2.63], Manchester: [53.48, -2.24], Preston: [53.76, -2.70], Wolverhampton: [52.59, -2.13],
      Buxton: [53.26, -1.91], Barking: [51.54, 0.08], Croydon: [51.37, -0.10], Walsall: [52.59, -1.98], Oldham: [53.54, -2.12], Bootle: [53.45, -2.99], Leeds: [53.80, -1.55], Wakefield: [53.68, -1.50], 'St Helens': [53.45, -2.74], Runcorn: [53.34, -2.73] };
    function where(j, wide) {
      var pc = String(CS.jobSite(j).pc || '').toUpperCase(), o = OUT[pc.split(' ')[0]] || [53.2, -1.9], k = X2.hash ? X2.hash(pc + j.id) : 0, f = wide ? 9 : 1;   /* the network's other sites spread round the area */
      return [o[0] + ((k % 17) - 8) * 0.0022 * f, o[1] + ((Math.floor(k / 17) % 17) - 8) * 0.0035 * f];
    }
    var COL = { 0: '#F59E0B', 1: '#5B3FB0', 2: '#009EE2', 3: '#16A34A' };
    function boardData() {
      var moves = X2.movesOn(0).map(function (m) { var tk = X2.track(m.j, 0, m.what); return { m: m, j: m.j, tk: tk, st: tk[2] }; });
      /* Ben sees the whole network today at real volume (v3.js today's orders) */
      var osB = [];
      if (window.ECOSTAFF && window.ECOSTAFF.as() === 'ben' && window.ECOV3) window.ECOV3.all().forEach(function (o) {
        if (o.today && o.off === 0) { var tk = X2.track(o, 0, 'Delivery'); moves.push({ m: { what: 'Delivery' }, j: o, tk: tk, st: tk[2], bulk: 1 }); return; }
        if (o.src === 'h' && o.off <= 0 && o.off > -14 && /^(skip|welfare|toilet|container)$/.test(o.svc) && osB.length < 160) osB.push(o);
      });
      var os = X2.onSite(), now = new Date(), hr = now.getHours() + now.getMinutes() / 60;
      var TY = window.ECOSTAFF && window.ECOSTAFF.as() === 'tyler' && window.ECOROLES;   /* Tyler's board is his own jobs only */
      if (TY) { moves = moves.filter(function (x) { return window.ECOROLES.jobMine(x.j); }); os = os.filter(function (x) { return window.ECOROLES.jobMine(x.j); }); }
      var looks = [];
      moves.forEach(function (x) { if (x.st === 0) looks.push({ ic: 'clock', t: x.j.id + ' waiting on ' + CS.sup(x.j.sup).name + ' to confirm', s: x.m.what + ' today, ' + X2.eta(x.j) + ', ' + CS.cust(x.j.cust).name, id: x.j.id, b: 'Chase' }); });
      os.filter(function (x) { return x.due; }).forEach(function (x) { looks.push({ ic: 'skip', t: CS.jobDesc(x.j) + ' past its hire, day ' + x.on + ' of ' + x.period, s: CS.cust(x.j.cust).name + ', ' + CS.jobSite(x.j).pc + '. Collection not booked', id: x.j.id, b: 'Book it' }); });
      (function () { var M = window.ECOTEAM && window.ECOTEAM.missing ? window.ECOTEAM.missing() : [], g = {}; M.forEach(function (m) { (g[m[1]] = g[m[1]] || []).push(m[0]); }); Object.keys(g).forEach(function (k) { looks.push({ ic: 'certificate', t: g[k].length + ' transfer note' + (g[k].length === 1 ? '' : 's') + ' not back from ' + CS.sup(k).name, s: 'After 7 days: ' + g[k].join(', '), go: 'paperwork', b: 'Chase' }); }); })();
      if (!TY) CS.S.invoices.filter(function (i) { return i.status !== 'paid' && i.due < -14; }).forEach(function (i) { looks.push({ ic: 'pound', t: i.id + ' is ' + (-i.due) + ' days late', s: CS.cust(i.cust).name + ', ' + money(i.amount), inv: i.id, b: 'Credit' }); });
      var marg = moves.filter(function (x) { return x.m.what === 'Delivery'; }).reduce(function (a, x) { return a + (x.j.sell - x.j.cost); }, 0);
      return { moves: moves, os: os, osB: osB, looks: looks, marg: marg, hr: hr,
        n: { all: moves.length, done: moves.filter(function (x) { return x.st === 3; }).length, way: moves.filter(function (x) { return x.st === 2; }).length, wait: moves.filter(function (x) { return x.st === 0; }).length,
             skips: os.length, due: os.filter(function (x) { return x.due; }).length, parts: Object.keys(moves.reduce(function (a, x) { a[x.j.sup] = 1; return a; }, {})).length } };
    }
    window.ECOBOARD = { data: function () { return boardData(); } };
    UI.V.board = function () {
      var D = boardData(), N = D.n, FL = flow();
      function k(n, l, s, cls) { return '<div class="card eb-k' + (cls ? ' ' + cls : '') + '"><b>' + n + '</b><span>' + l + '</span>' + (s ? '<small>' + s + '</small>' : '') + '</div>'; }
      var rows = D.moves.map(function (x) {
        var j = x.j, c = CS.cust(j.cust), su = CS.sup(j.sup), mg = j.sell - j.cost;
        return '<button class="eb-row" data-act="openJob" data-id="' + h(j.id) + '"><i class="eb-dot" style="background:' + COL[x.st] + '"></i><span class="eb-w">' + h(X2.eta(j)) + '</span>' +
          '<span class="eb-d"><b>' + h(x.m.what === 'Delivery' ? CS.jobDesc(j) : x.m.what + ', ' + CS.jobDesc(j)) + '</b><small>' + h(c.name) + ' · ' + h(CS.jobSite(j).pc) + ' · ' + h(su.name) + '</small></span>' +
          '<span class="eb-r"><span class="tag ' + x.tk[1] + '">' + h(x.tk[0]) + '</span><small class="' + (mg >= 0 ? 'ok' : 'bad') + '">' + money(mg) + ' margin</small></span></button>';
      }).join('');
      var looks = D.looks.length ? D.looks.map(function (l) {
        return '<div class="eb-look">' + ic(l.ic) + '<span><b>' + h(l.t) + '</b><small>' + h(l.s) + '</small></span>' +
          (l.go ? '<button class="btn sm" data-act="go" data-v="' + l.go + '">' + l.b + '</button>' : l.inv ? '<button class="btn sm" data-act="go" data-v="credit">' + l.b + '</button>' : '<button class="btn sm" data-act="openJob" data-id="' + h(l.id) + '">' + l.b + '</button>') + '</div>';
      }).join('') : '<div class="empty">' + ic('circle-check') + 'Nothing needs a look.</div>';
      return FL + '<div class="eb-kpis">' + k(N.all, 'Jobs today', 'deliveries, swaps and collections · ' + N.done + ' done · ' + N.way + ' on the way') + k(N.wait, 'Waiting on a partner', N.wait ? 'chase is written' : 'all confirmed', N.wait ? 'warn' : '') +
        k(N.skips, 'Skips and units out', N.due ? N.due + ' past their hire' : 'none overdue', N.due ? 'bad' : '') + k(N.parts, 'Partners working today', 'across the country') + k(money(D.marg), 'Margin on today\'s deliveries', 'cost and price on every job', 'hero') + '</div>' +
        '<div class="eb-grid"><section class="card eb-mapc"><div class="eb-mh"><h2>' + ic('map-pin') + 'Today, across the country</h2><span class="eb-leg"><i style="background:' + COL[0] + '"></i>Waiting on partner<i style="background:' + COL[1] + '"></i>Confirmed<i style="background:' + COL[2] + '"></i>On the way<i style="background:' + COL[3] + '"></i>Done<i class="sq"></i>Skip out</span></div>' +
        '<div id="ecoMap" class="eb-map" role="img" aria-label="Map of today\'s jobs and skips on site"></div><small class="eb-note">Pins are the sites. Status comes from the partner: their WhatsApp, email or their driver\'s tap on a link. Live lorry positions need the partner\'s tracker feed.</small></section>' +
        '<div class="eb-side"><section class="card eb-looks"><div class="hd"><h2>' + ic('alert') + 'Needs a look</h2><span class="tag ' + (D.looks.length ? 'bad' : 'ok') + '">' + D.looks.length + '</span></div>' + looks + '</section>' +
        '<section class="card eb-list"><div class="hd"><h2>' + ic('truck') + 'Every job today</h2><button class="btn sm" data-act="jobTab" data-v="live">Live jobs</button></div><div class="eb-rows" data-keep="ebRows">' + rows + '</div></section></div></div>';
    };
    var MAP = null;
    function drawMap() {
      var el = document.getElementById('ecoMap'); if (!el || el.getAttribute('data-on')) return; el.setAttribute('data-on', '1');
      var D = boardData();
      if (MAP) { try { MAP.remove(); } catch (e) {} MAP = null; }
      if (!window.L) { svgMap(el, D); return; }
      try {
        MAP = window.L.map(el, { zoomControl: true, attributionControl: true, scrollWheelZoom: false }).setView([53.0, -1.6], 6);
        window.L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Light_Gray_Base/MapServer/tile/{z}/{y}/{x}', { maxZoom: 16, attribution: 'Tiles &copy; Esri' }).addTo(MAP);
        Object.keys(TOWN).forEach(function (t) { window.L.circleMarker(TOWN[t], { radius: 4, color: '#9CA3AF', weight: 1, fillColor: '#D1D5DB', fillOpacity: 1 }).bindTooltip('Partner depot, ' + t).addTo(MAP); });
        D.os.forEach(function (x) { var p = where(x.j); window.L.marker(p, { icon: window.L.divIcon({ className: 'eb-sq' + (x.due ? ' due' : ''), iconSize: [12, 12] }) }).bindTooltip(h(CS.jobDesc(x.j) + ', ' + CS.cust(x.j.cust).name + ', day ' + x.on + ' of ' + x.period)).on('click', function () { A.openJob({ dataset: { id: x.j.id } }); }).addTo(MAP); });
        (D.osB || []).forEach(function (o) { window.L.marker(where(o, 1), { icon: window.L.divIcon({ className: 'eb-sq', iconSize: [9, 9] }) }).bindTooltip(h(CS.jobDesc(o) + ', ' + CS.cust(o.cust).name + ', out since ' + CS.fmtDay(o.off))).on('click', function () { A.ordOpen({ dataset: { id: o.id } }); }).addTo(MAP); });
        D.moves.forEach(function (x) { var p = where(x.j, x.bulk); window.L.marker(p, { icon: window.L.divIcon({ className: 'eb-pin s' + x.st, html: '<i style="background:' + COL[x.st] + '"></i>', iconSize: [18, 18] }) }).bindTooltip(h(x.j.id + ', ' + CS.jobDesc(x.j) + ', ' + x.tk[0] + ', ' + X2.eta(x.j))).on('click', function () { if (x.bulk) A.ordOpen({ dataset: { id: x.j.id } }); else A.openJob({ dataset: { id: x.j.id } }); }).addTo(MAP); });
        var pts = D.moves.map(function (x) { return where(x.j, x.bulk); }).concat(D.os.map(function (x) { return where(x.j); }));
        setTimeout(function () { try { MAP.invalidateSize(); if (pts.length) MAP.fitBounds(pts, { padding: [40, 40], maxZoom: 8 }); } catch (e) {} }, 60);
      } catch (e) { svgMap(el, D); }
    }
    function svgMap(el, D) {
      var la0 = 51.2, la1 = 54.1, ln0 = -3.5, ln1 = 1.8;
      function X(l) { return ((l - ln0) / (ln1 - ln0) * 600).toFixed(1); } function Y(l) { return ((1 - (l - la0) / (la1 - la0)) * 460).toFixed(1); }
      var o = '<svg viewBox="0 0 600 460" class="eb-svg"><rect width="600" height="460" rx="12" fill="var(--sunk)"/>';
      Object.keys(TOWN).forEach(function (t) { o += '<circle cx="' + X(TOWN[t][1]) + '" cy="' + Y(TOWN[t][0]) + '" r="3" fill="#C4C4CC"/><text x="' + (+X(TOWN[t][1]) + 6) + '" y="' + (+Y(TOWN[t][0]) + 4) + '" font-size="10" fill="#9CA3AF">' + t + '</text>'; });
      D.os.forEach(function (x) { var p = where(x.j); o += '<rect x="' + (X(p[1]) - 5) + '" y="' + (Y(p[0]) - 5) + '" width="10" height="10" rx="2" fill="' + (x.due ? '#DC2626' : '#6B7280') + '"/>'; });
      (D.osB || []).forEach(function (q) { var p = where(q, 1); o += '<rect x="' + (X(p[1]) - 4) + '" y="' + (Y(p[0]) - 4) + '" width="8" height="8" rx="2" fill="#6B7280"/>'; });
      D.moves.forEach(function (x) { var p = where(x.j, x.bulk); o += '<circle cx="' + X(p[1]) + '" cy="' + Y(p[0]) + '" r="7" fill="' + COL[x.st] + '" stroke="#fff" stroke-width="2"/>'; });
      el.innerHTML = o + '</svg>';
    }
    if (window.MutationObserver) new MutationObserver(function () { if (ui.view === 'board') drawMap(); }).observe(document.getElementById('view'), { childList: true });
    setInterval(function () { if (ui.view === 'board' && !document.getElementById('layer').innerHTML && !document.activeElement.closest('#view input')) { var el = document.getElementById('ecoMap'); if (el) { UI.render(); } } }, 60000);   /* statuses follow the clock, once a minute */

    /* ---------- Duty of care: each supplier's own transfer note template, used when reading their notes (Jack, 1 Dec) ---------- */
    var TPL = [['s1', 'v3', 9, 26, ''], ['s2', 'v2', 10, 84, ''], ['s14', 'v1', 9, 190, ''], ['s7', 'v4', 11, 300, ''], ['s3', 'v2', 9, 1500, 'New layout spotted on their last note. Check the 2 fields it was unsure of.'], ['s10', 'v1', 8, 2900, '']];
    var FIELDS = [['Waste description', 'Waste', 'Mixed construction and demolition'], ['EWC code', 'EWC', '17 09 04'], ['Container', 'Container', '8 yard skip'], ['Weight', 'Tonnes', '2.38 t'], ['Collected from', 'Site and postcode', 'Callands phase 2, WA5 9TS'], ['Carrier', 'Carrier and CBDU', 'their name and licence'], ['Taken to', 'Receiving site and permit', 'their tip and permit'], ['Date and time', 'Date', 'Mon 7 Dec, 10:42'], ['Signed', 'Both signatures', 'driver and site']];
    var pw = UI.V.paperwork;
    if (pw) UI.V.paperwork = function () {
      var rows = TPL.map(function (t) { var su = CS.sup(t[0]); if (!su) return '';
        return '<div class="tp-r' + (t[4] ? ' warn' : '') + '"><span class="tp-i">' + ic('certificate') + '</span><span class="tp-b"><b>' + h(su.name) + '</b><small>' + (t[4] ? h(t[4]) : 'Their transfer note, template ' + t[1] + ', ' + t[2] + ' fields mapped. Last note read ' + (t[3] < 60 ? t[3] + ' min' : Math.round(t[3] / 60) === 1 ? '1 hour' : Math.round(t[3] / 60) + ' hours') + ' ago') + '</small></span><button class="btn sm" data-act="tplOpen" data-id="' + t[0] + '">' + (t[4] ? 'Check it' : 'See the template') + '</button></div>'; }).join('');
      return '<section class="card tp-card"><div class="hd"><h2>' + ic('certificate') + 'Each supplier\'s own transfer note</h2><span class="muted">Their note, read with their template</span></div><p class="tp-p">Every supplier\'s waste transfer note looks different. The system keeps each one\'s template, so when a note comes in it knows exactly where the EWC code, the weight, the site and the signatures are on that supplier\'s paper. Nothing gets read into the wrong box.</p>' + rows + '</section>' + pw.apply(this, arguments);
    };
    A.tplOpen = function (el) {
      var su = CS.sup(el.dataset.id), t = TPL.filter(function (x) { return x[0] === el.dataset.id; })[0] || [];
      document.getElementById('layer').innerHTML = '<div class="scrim" data-act="close"></div><div class="modal wide" role="dialog" aria-label="Transfer note template"><div class="mhd"><h2>' + ic('certificate') + h(su.name) + ', transfer note template ' + (t[1] || '') + '</h2><button class="iconbtn" data-act="close" aria-label="Close">' + ic('x') + '</button></div><div class="mbd">' +
        '<p style="margin:0 0 10px;font-size:13.5px">Where each box sits on ' + h(su.name) + '\'s note, and what it is read into. Built from their first note, checked by a person, used on every note after.</p><div class="tw"><table class="t"><thead><tr><th>Their box</th><th>Read into</th><th>Example</th></tr></thead><tbody>' +
        FIELDS.map(function (f, i) { var unsure = t[4] && (i === 3 || i === 6); return '<tr' + (unsure ? ' class="tp-uns"' : '') + '><td>' + h(f[0]) + '</td><td>' + h(f[1]) + '</td><td>' + (unsure ? '<span class="tag amber">Check: moved on their new layout</span>' : h(f[2])) + '</td></tr>'; }).join('') +
        '</tbody></table></div><small class="muted">Built from each supplier\'s own notes the first time one comes in, and a person checks it.</small></div><div class="mft"><button class="btn pri" data-act="close">Done</button></div></div>';
    };

    /* presenter guide steps for Ben's call */
    var BUNDLE = 'Morning Ben, starting the Crosby job Monday 7am, L23 5SE: 3 loads of muck away, 40 ton of type 1 back in and a 12 yard skip please', BUNDLE_WHO = 'c10';
    function addRuns(tries) {
      var G = window.ECOG; if (!(G && G.RUN)) { if ((tries || 0) < 60) setTimeout(function () { addRuns((tries || 0) + 1); }, 100); return; }
      var R = G.RUN;
      function closeAll() { var b = document.getElementById('boot'); if (b) b.remove(); try { A.close(); A.closePhone(); A.closeSide(); } catch (e) {} A.ecoSwClose(); }
      R.ecoBundle = function () {
        closeAll(); A.go({ dataset: { v: 'inbox' } }); A.tryIt();
        setTimeout(function () { var w = document.getElementById('tryWho'), t = document.getElementById('tryText'); if (w) w.value = BUNDLE_WHO; if (t) { t.value = BUNDLE; t.focus(); } }, 80);
      };
      R.ecoOrder = function () { closeAll(); A.newOrder(); };
      R.ecoOrderFill = function () {
        closeAll(); A.newOrder();
        setTimeout(function () {
          var c = document.getElementById('ordCust'); if (c) { c.value = 'c6'; c.dispatchEvent(new Event('change', { bubbles: true })); }
          setTimeout(function () { var b = document.querySelector('#layer [data-act="ordSvc"][data-v="aggregates"]'); if (b) b.click(); }, 120);
        }, 120);
      };
      R.ecoBoard = function () { closeAll(); A.go({ dataset: { v: 'board' } }); };
      R.ecoFlow = function () { closeAll(); A.go({ dataset: { v: 'board' } }); var f = document.getElementById('ecoFlow'); if (f) f.scrollIntoView({ block: 'start' }); window.scrollTo(0, 0); };
      G.acts = Object.keys(R);
    }
    addRuns(0);
    window.ECOFLOW = { stages: stages, bundle: BUNDLE };
    if (ui.view === 'home') UI.render();
  }
  start(0);
})();
