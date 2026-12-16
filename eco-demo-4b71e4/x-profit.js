/* Profit per person, like profit per lorry (Jack, 1 Dec).
   For each person who takes orders: the gross profit on the orders they booked, minus what they cost to employ for those days,
   minus their share of the business costs. Finance (Nicola) takes no orders, so her cost is shared across the order takers.
   Costs: any extra business cost, one-off or monthly, spread across the team or put on one person. Today, this week, this month, last month.
   The Team page shows each person's revenue and profit, and each person can add the stats they want to see.
   Sample figures for a broker turning over about £400k a month. */
(function () {
  function start(tries) {
    var UI = window.ECOUI, CS = window.CS, V3 = window.ECOV3, V2 = window.ECOV2;
    if (!(UI && UI.V && UI.V.team && UI.A && CS && CS.S && V3 && V3.all && V2 && V2.x)) { if ((tries || 0) < 140) setTimeout(function () { start((tries || 0) + 1); }, 50); return; }
    var A = UI.A, ui = UI.ui, ic = window.ic || function () { return ''; };
    function h(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
    function money(n) { var v = Math.round(n); return (v < 0 ? '-£' : '£') + Math.abs(v).toLocaleString('en-GB'); }
    function toast(t, i) { var b = document.getElementById('toasts'); if (!b) return; var el = document.createElement('div'); el.className = 'toast'; el.innerHTML = ic(i || 'circle-check') + '<span>' + t + '</span>'; b.appendChild(el); setTimeout(function () { el.remove(); }, 3800); }

    var WD_YEAR = 253;
    var PEOPLE = [
      { id: 'ben', n: 'Ben Lukey', r: 'Managing Director', c: '#E5007E', pay: 72000, takes: true },
      { id: 'tyler', n: 'Tyler Sampson', r: 'Account manager', c: '#009EE2', pay: 38500, takes: true },
      { id: 'sam', n: 'Sam', r: 'Account manager', c: '#7A3FF2', pay: 36000, takes: true },
      { id: 'ellie', n: 'Ellie Ward', r: 'Office admin', c: '#0E9F6E', pay: 30500, takes: true },
      { id: 'jess', n: 'Nicola Dexter', r: 'Finance', c: '#2563EB', pay: 33000, takes: false }
    ];
    function person(id) { return PEOPLE.filter(function (p) { return p.id === id; })[0]; }
    function nm(p) { return p.id === 'sam' && CS.bde ? CS.bde() : p.n; }
    function first(p) { return String(nm(p)).split(' ')[0]; }
    var ACC = { c1: 'tyler', c6: 'tyler', c10: 'tyler', c7: 'sam', c8: 'sam', c9: 'sam' };
    /* who booked an order: the account's own manager most of the time, the office on the phone some of the time */
    function bookedBy(o) {
      if (o.bookedBy) return o.bookedBy;
      /* Sam books the most, Tyler next, then Ellie on the phones, then Ben (Jack's walkthrough 7 Dec, B9) */
      var k = (V2.x.hash ? V2.x.hash(String(o.id)) : 0) % 100;
      return k < 40 ? 'sam' : k < 75 ? 'tyler' : k < 89 ? 'ellie' : 'ben';
    }

    /* ---------- costs ---------- */
    function costs() {
      if (!CS.S.costs) {
        var d3 = -(CS.dayDate(0).getDate() - 3);
        CS.S.costs = [
          { id: 'k1', n: 'Office rent, main office', amt: 1850, how: 'monthly', on: 'all' },
          { id: 'k2', n: 'Office rent, second office', amt: 1250, how: 'monthly', on: 'all' },
          { id: 'k3', n: 'Software, phones and broadband', amt: 690, how: 'monthly', on: 'all' },
          { id: 'k4', n: 'Insurance', amt: 940, how: 'monthly', on: 'all' },
          { id: 'k5', n: 'Phone and laptop', amt: 120, how: 'monthly', on: 'tyler' },
          { id: 'k6', n: 'Phone and laptop', amt: 120, how: 'monthly', on: 'sam' },
          { id: 'k7', n: 'Trade show stand', amt: 2400, how: 'oneoff', on: 'all', day: d3 }
        ];
      }
      return CS.S.costs;
    }
    function wdIn(a, b) { var n = 0; for (var o = a; o <= b; o++) { var w = CS.dayDate(o).getDay(); if (w && w !== 6) n++; } return n; }
    function range(per) {
      var now = CS.dayDate(0), dom = now.getDate(), dow = (now.getDay() + 6) % 7;
      if (per === 'today') return [0, 0, 'Today'];
      if (per === 'week') return [-dow, 0, 'This week'];
      if (per === 'last') { var pl = new Date(now.getFullYear(), now.getMonth(), 0).getDate(); return [-(dom - 1) - pl, -dom, new Date(now.getFullYear(), now.getMonth() - 1, 1).toLocaleDateString('en-GB', { month: 'long' })]; }
      return [-(dom - 1), 0, 'This month'];
    }
    function figures(per) {
      var R = range(per), a = R[0], b = R[1], days = Math.max(1, wdIn(a, b)), takers = PEOPLE.filter(function (p) { return p.takes; });
      var rows = {}; PEOPLE.forEach(function (p) { rows[p.id] = { p: p, orders: 0, rev: 0, gp: 0, wage: p.pay / WD_YEAR * days, share: 0, costs: [] }; });
      V3.all().forEach(function (o) { if (o.off < a || o.off > b) return; var r = rows[bookedBy(o)]; if (!r) return; r.orders++; r.rev += o.sell; r.gp += o.sell - o.cost; });
      function put(id, v, label) { if (id === 'all') takers.forEach(function (p) { rows[p.id].share += v / takers.length; rows[p.id].costs.push([label, v / takers.length]); }); else if (rows[id]) { rows[id].share += v; rows[id].costs.push([label, v]); } }
      costs().forEach(function (c) {
        if (c.how === 'monthly') put(c.on, c.amt * 12 / WD_YEAR * days, c.n);
        else if (c.day != null && c.day >= a && c.day <= b) put(c.on, c.amt, c.n);
      });
      var jess = rows.jess; put('all', jess.wage, 'Accounts (' + first(jess.p) + '), shared');
      var list = takers.map(function (p) { var r = rows[p.id]; r.profit = r.gp - r.wage - r.share; r.perDay = r.profit / days; return r; }).sort(function (x, y) { return y.profit - x.profit; });
      return { label: R[2], days: days, list: list, jess: jess, tot: list.reduce(function (t, r) { t.rev += r.rev; t.gp += r.gp; t.cost += r.wage + r.share; t.profit += r.profit; return t; }, { rev: 0, gp: 0, cost: 0, profit: 0 }) };
    }
    /* the same team figures, kept for Ben's phone, which shows them without working them out again */
    function snap() {
      var m = figures('month'), w = figures('week'), wk = {}; w.list.forEach(function (r) { wk[r.p.id] = r; });
      CS.S.teamSnap = { at: Date.now(), label: m.label, list: m.list.map(function (r) { var x = wk[r.p.id] || {}; return { id: r.p.id, n: nm(r.p), r: r.p.r, c: r.p.c, orders: r.orders, rev: Math.round(r.rev), gp: Math.round(r.gp), profit: Math.round(r.profit), wkOrders: x.orders || 0, wkProfit: Math.round(x.profit || 0) }; }), tot: { rev: Math.round(m.tot.rev), profit: Math.round(m.tot.profit) } };
      CS.save();
    }
    window.ECOPROFIT = { figures: figures, bookedBy: bookedBy, people: PEOPLE, costs: costs, snap: snap };

    /* ---------- Profit per person ---------- */
    (function () {
      var L = UI.VIEWS; if (L.some(function (x) { return x.k === 'profit'; })) return;
      var at = -1; L.forEach(function (x, i) { if (x.k === 'team') at = i; });
      L.splice(at < 0 ? L.length : at + 1, 0, { k: 'profit', g: 'Money', n: 'Profit per person', ic: 'trending-up', sub: 'What each person brings in, after what they cost and their share of the overheads' });
      if (window.ECONAV) window.ECONAV.arrange();
    })();
    var PER = [['today', 'Today'], ['week', 'This week'], ['month', 'This month'], ['last', 'Last month']];
    function perSeg(act) { var per = ui.pfPer || 'month'; return '<div class="seg">' + PER.map(function (x) { return '<button class="' + (per === x[0] ? 'on' : '') + '" data-act="' + act + '" data-v="' + x[0] + '">' + x[1] + '</button>'; }).join('') + '</div>'; }
    UI.V.profit = function () {
      var F = figures(ui.pfPer || 'month'), top = F.list[0], max = Math.max.apply(null, F.list.map(function (r) { return Math.abs(r.profit); }).concat([1]));
      var board = F.list.map(function (r, i) {
        var p = r.p, pos = r.profit >= 0;
        return '<div class="card pf-r' + (i === 0 ? ' lead' : '') + '"><span class="pf-rk">' + (i === 0 ? ic('star') : i + 1) + '</span>' +
          '<span class="av" style="--c:' + p.c + '">' + h(CS.initials(nm(p))) + '</span><span class="pf-n"><b>' + h(nm(p)) + '</b><small>' + h(p.r) + ' · ' + r.orders + ' orders</small></span>' +
          '<span class="pf-bar"><i class="' + (pos ? '' : 'neg') + '" style="width:' + Math.round(Math.abs(r.profit) / max * 100) + '%"></i></span>' +
          '<span class="pf-f"><small>Revenue</small><b>' + money(r.rev) + '</b></span><span class="pf-f"><small>Gross profit</small><b>' + money(r.gp) + '</b></span>' +
          '<span class="pf-f"><small>Wage</small><b>-' + money(r.wage).replace('£', '£') + '</b></span><span class="pf-f" title="' + h(r.costs.map(function (c) { return c[0] + ' ' + money(c[1]); }).join(', ')) + '"><small>Share of costs</small><b>-' + money(r.share) + '</b></span>' +
          '<span class="pf-p ' + (pos ? 'ok' : 'bad') + '"><small>Profit</small><b>' + money(r.profit) + '</b><em>' + money(r.perDay) + ' a working day</em></span></div>';
      }).join('');
      var cs = costs().map(function (c) {
        var on = c.on === 'all' ? 'Spread across the team' : 'On ' + first(person(c.on) || { n: c.on, id: c.on });
        return '<div class="pf-c"><span><b>' + h(c.n) + '</b><small>' + (c.how === 'monthly' ? 'Monthly' : 'One-off, ' + CS.dayDate(c.day || 0).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })) + ' · ' + h(on) + '</small></span><b>' + money(c.amt) + '</b><button class="iconbtn" data-act="pfDel" data-id="' + c.id + '" aria-label="Remove ' + h(c.n) + '">' + ic('x') + '</button></div>';
      }).join('');
      return '<div class="pf-hd"><div><h2>' + ic('trending-up') + 'Profit per person</h2><small>Gross profit on the orders each person booked, minus what they cost for those days and their share of the overheads. ' + F.days + ' working day' + (F.days === 1 ? '' : 's') + '.</small></div>' + perSeg('pfPer') + '</div>' +
        '<div class="pf-tot"><div class="card"><small>Revenue</small><b>' + money(F.tot.rev) + '</b></div><div class="card"><small>Gross profit</small><b>' + money(F.tot.gp) + '</b></div><div class="card"><small>People and overheads</small><b>-' + money(F.tot.cost) + '</b></div><div class="card hero"><small>Profit, ' + h(F.label.toLowerCase()) + '</small><b>' + money(F.tot.profit) + '</b></div></div>' +
        '<div class="pf-grid"><section class="pf-board"><div class="pf-sub">' + ic('target') + 'The leaderboard' + (top ? ' · <b>' + h(first(top.p)) + '</b> is top' : '') + '</div>' + board +
        '</section>' +   /* Nicola takes no orders, so no row of her own; her cost is in everyone's share (run-through 7 Dec, item 24) */
        '<section class="card pf-costs"><div class="hd"><h2>' + ic('receipt') + 'Business costs</h2><button class="btn sm pri" data-act="pfAdd">' + ic('plus') + 'Add a cost</button></div>' + cs +
        '<small class="pf-note">Monthly costs are spread over the working days. One-offs land on their day. Wages include employer NI and pension.</small></section></div>';
    };
    A.pfPer = function (el) { ui.pfPer = el.dataset.v; UI.render(); };
    A.pfDel = function (el) { CS.S.costs = costs().filter(function (c) { return c.id !== el.dataset.id; }); CS.save(); UI.render(); toast('Cost removed. Everyone\'s profit is worked out again.', 'check'); };
    A.pfAdd = function () {
      document.getElementById('layer').innerHTML = '<div class="scrim" data-act="close"></div><div class="modal" role="dialog" aria-label="Add a cost"><div class="mhd"><h2>' + ic('plus') + 'Add a cost</h2><button class="iconbtn" data-act="close" aria-label="Close">' + ic('x') + '</button></div><div class="mbd">' +
        '<div class="field"><label for="pfN">What is it</label><input id="pfN" placeholder="Rent, software, a phone, a trade show, anything"></div>' +
        '<div class="field"><label for="pfA">Amount, £</label><input id="pfA" inputmode="decimal" placeholder="450"></div>' +
        '<div class="field"><label>How often</label><div class="chips"><button class="pk on" data-act="pfHow" data-v="monthly">Monthly</button><button class="pk" data-act="pfHow" data-v="oneoff">One-off, today</button></div></div>' +
        '<div class="field"><label for="pfOn">Who carries it</label><select id="pfOn"><option value="all">Spread across the team</option>' + PEOPLE.filter(function (p) { return p.takes; }).map(function (p) { return '<option value="' + p.id + '">' + h(nm(p)) + '</option>'; }).join('') + '</select></div>' +
        '</div><div class="mft"><button class="btn" data-act="close">Cancel</button><button class="btn pri" data-act="pfSave">' + ic('check') + 'Add it</button></div></div>';
      ui.pfHow = 'monthly'; setTimeout(function () { var i = document.getElementById('pfN'); if (i) i.focus(); }, 40);
    };
    A.pfHow = function (el) { ui.pfHow = el.dataset.v; [].forEach.call(document.querySelectorAll('[data-act="pfHow"]'), function (b) { b.classList.toggle('on', b.dataset.v === ui.pfHow); }); };
    A.pfSave = function () {
      var n = (document.getElementById('pfN').value || '').trim(), a = parseFloat(String(document.getElementById('pfA').value).replace(/[^\d.]/g, '')), on = document.getElementById('pfOn').value;
      if (!n) { toast('Say what the cost is', 'alert'); return; } if (!(a > 0)) { toast('Put the amount in', 'alert'); return; }
      costs().push({ id: 'k' + Date.now().toString(36), n: n, amt: Math.round(a * 100) / 100, how: ui.pfHow || 'monthly', on: on, day: 0 });
      CS.save(); A.close(); UI.render(); toast(h(n) + ' added. Profit per person updated.', 'check');
    };

    /* ---------- Team: revenue and profit per person, and Add a stat ---------- */
    var STATS = {
      rev: ['Revenue booked', function (r) { return money(r.rev); }], profit: ['Profit after costs', function (r) { return money(r.profit); }], gp: ['Gross profit', function (r) { return money(r.gp); }],
      orders: ['Orders placed', function (r) { return r.orders; }], avg: ['Average order', function (r) { return r.orders ? money(r.rev / r.orders) : '£0'; }],
      won: ['Quotes won', function (r, x) { return x.won; }], conv: ['Quote win rate', function (r, x) { return x.conv + '%'; }], reply: ['Average reply time', function (r, x) { return x.reply + ' min'; }],
      msgs: ['Messages answered', function (r, x) { return x.msgs; }], cash: ['Cash collected', function (r, x) { return money(x.cash); }], comm: ['Commission, 10% of gross profit', function (r) { return money(r.gp * 0.1); }],
      perDay: ['Profit a working day', function (r) { return money(r.perDay); }]
    };
    var DEF = { ben: ['rev', 'profit', 'orders'], tyler: ['rev', 'profit', 'conv'], sam: ['rev', 'profit', 'comm'], ellie: ['rev', 'profit', 'msgs'], jess: ['msgs', 'reply'] };
    var EXTRA = { ben: { won: 9, conv: 64, reply: 11, msgs: 41, cash: 0 }, tyler: { won: 14, conv: 58, reply: 6, msgs: 128, cash: 0 }, sam: { won: 11, conv: 52, reply: 8, msgs: 112, cash: 0 }, ellie: { won: 6, conv: 46, reply: 4, msgs: 236, cash: 0 }, jess: { won: 0, conv: 0, reply: 9, msgs: 88, cash: 148200 } };
    function myStats(id) { var s = CS.S.teamStats = CS.S.teamStats || {}; if (!s[id]) s[id] = DEF[id].slice(); return s[id]; }
    UI.V.team = function () {
      var F = figures(ui.pfPer || 'month'), by = {}; F.list.forEach(function (r) { by[r.p.id] = r; }); by.jess = F.jess; F.jess.profit = -F.jess.wage; F.jess.perDay = F.jess.profit / F.days;
      /* profit per person is the people who sell; Nicola's cost is shared across them, not a card of her own (run-through 7 Dec, item 24) */
      var cards = PEOPLE.filter(function (p) { return p.takes; }).map(function (p) {
        var r = by[p.id], x = EXTRA[p.id], ss = myStats(p.id);
        return '<div class="card tm-c"><div class="tm-h"><span class="av" style="--c:' + p.c + '">' + h(CS.initials(nm(p))) + '</span><span><b>' + h(nm(p)) + '</b><small>' + h(p.r) + '</small></span></div>' +
          '<div class="tm-big">' + (p.takes ? '<div><small>Total revenue</small><b>' + money(r.rev) + '</b></div><div><small>Total profit</small><b class="' + (r.profit >= 0 ? 'ok' : 'bad') + '">' + money(r.profit) + '</b></div>' : '<div><small>Cash collected</small><b>' + money(x.cash) + '</b></div><div><small>Cost shared</small><b>' + money(r.wage) + '</b></div>') + '</div>' +
          '<div class="tm-s">' + ss.filter(function (k) { return STATS[k] && !(k === 'rev' || k === 'profit'); }).map(function (k) { return '<div class="tm-st"><small>' + h(STATS[k][0]) + '</small><b>' + STATS[k][1](r, x) + '</b><button class="tm-x" data-act="tmDel" data-p="' + p.id + '" data-k="' + k + '" aria-label="Remove ' + h(STATS[k][0]) + '">' + ic('x') + '</button></div>'; }).join('') + '</div>' +
          '<button class="btn sm tm-add" data-act="tmAdd" data-p="' + p.id + '">' + ic('plus') + 'Add a stat</button></div>';
      }).join('');
      return '<div class="pf-hd"><div><h2>' + ic('users') + 'Team</h2><small>Total revenue and total profit per person, after their wage and share of costs. Everyone picks the numbers they want on their card.</small></div><div class="row" style="gap:8px">' + perSeg('pfPer') + '<button class="btn" data-act="go" data-v="profit">' + ic('trending-up') + 'Profit per person</button></div></div>' +
        '<div class="tm-grid">' + cards + '</div>';
    };
    A.tmAdd = function (el) {
      var id = el.dataset.p, ss = myStats(id), p = person(id);
      document.getElementById('layer').innerHTML = '<div class="scrim" data-act="close"></div><div class="modal" role="dialog" aria-label="Add a stat"><div class="mhd"><h2>' + ic('plus') + 'Add a stat for ' + h(first(p)) + '</h2><button class="iconbtn" data-act="close" aria-label="Close">' + ic('x') + '</button></div><div class="mbd"><div class="chips">' +
        Object.keys(STATS).filter(function (k) { return k !== 'rev' && k !== 'profit'; }).map(function (k) { return '<button class="pk' + (ss.indexOf(k) >= 0 ? ' on' : '') + '" data-act="tmPick" data-p="' + id + '" data-k="' + k + '">' + h(STATS[k][0]) + '</button>'; }).join('') +
        '</div><small class="muted" style="display:block;margin-top:10px">Tap to add or take off. Saved for ' + h(first(p)) + '\'s card.</small></div><div class="mft"><button class="btn pri" data-act="close">Done</button></div></div>';
    };
    A.tmPick = function (el) { var ss = myStats(el.dataset.p), k = el.dataset.k, i = ss.indexOf(k); if (i >= 0) ss.splice(i, 1); else ss.push(k); el.classList.toggle('on', i < 0); CS.save(); var lay = document.getElementById('layer').innerHTML; UI.render(); document.getElementById('layer').innerHTML = lay; };
    A.tmDel = function (el) { var ss = myStats(el.dataset.p), i = ss.indexOf(el.dataset.k); if (i >= 0) ss.splice(i, 1); CS.save(); UI.render(); };
    function addRuns(tries) {
      var G = window.ECOG; if (!(G && G.RUN)) { if ((tries || 0) < 60) setTimeout(function () { addRuns((tries || 0) + 1); }, 100); return; }
      G.RUN.ecoProfit = function () { try { A.close(); } catch (e) {} ui.pfPer = 'month'; A.go({ dataset: { v: 'profit' } }); };
      G.RUN.ecoTeam = function () { try { A.close(); } catch (e) {} A.go({ dataset: { v: 'team' } }); };
      G.acts = Object.keys(G.RUN);
    }
    addRuns(0);
    if (ui.view === 'team' || ui.view === 'profit') UI.render();
  }
  start(0);
})();
