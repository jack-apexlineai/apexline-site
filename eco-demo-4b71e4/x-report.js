/* Ben's morning report, on his phone (Jack, 6 Dec). A visual report of the business at 7am, read in two minutes from anywhere:
   revenue against last month and the target, gross profit, jobs, quotes won and lost, overdue money, top customers and who has
   gone quiet, profit per team member and partner problems. Ben picks what goes on it; the choice is saved.
   Every figure comes from the same numbers as his Home page (ECOMD.figures), so the phone and the office always agree.
   Sample data only. */
(function () {
  function ordn(n) { var v = n % 100, t = ['th', 'st', 'nd', 'rd']; return n + (t[(v - 20) % 10] || t[v] || t[0]); }
  function start(tries) {
    var UI = window.ECOUI, CS = window.CS, V3 = window.ECOV3;
    if (!(UI && UI.A && CS && CS.S && V3 && V3.all && window.ECOMD && window.ECOMD.figures && window.ECOPROFIT)) { if ((tries || 0) < 200) setTimeout(function () { start((tries || 0) + 1); }, 60); return; }
    var A = UI.A, ic = window.ic || function () { return ''; };
    function h(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
    function money(n) { var v = Math.round(n); return (v < 0 ? '-£' : '£') + Math.abs(v).toLocaleString('en-GB'); }
    function k(n) { return Math.abs(n) >= 1000 ? (n < 0 ? '-' : '') + '£' + (Math.round(Math.abs(n) / 100) / 10).toLocaleString('en-GB') + 'k' : money(n); }
    function pctOf(a, b) { return b ? Math.round(a / b * 100) : 0; }
    var C1 = '#E5007E', C2 = '#009EE2', INK = '#1E1448', MUT = '#6B6488', GRID = '#ECE9F5', BAD = '#D92D20';

    /* what can go on the report, in the order it reads */
    var PARTS = [
      ['rev', 'Revenue against last month and target'],
      ['gp', 'Gross profit'],
      ['jobs', 'Jobs booked'],
      ['quotes', 'Quotes won and lost'],
      ['overdue', 'Overdue money'],
      ['cust', 'Top customers and who has gone quiet'],
      ['team', 'Profit per team member'],
      ['partners', 'Partner problems']
    ];
    function cfg() {
      var st = CS.S.settings = CS.S.settings || {};
      if (!st.report) st.report = { on: PARTS.map(function (p) { return p[0]; }), at: '07:00' };
      return st.report;
    }
    function on(key) { return cfg().on.indexOf(key) >= 0; }

    /* ---------- charts: thin marks, rounded ends, recessive grid, plain labels ---------- */
    var W = 252;
    /* cumulative revenue by day of the month: this month, last month, and the target as a dashed line */
    function lineChart(F) {
      var dom = CS.dayDate(0).getDate(), days = new Date(CS.dayDate(0).getFullYear(), CS.dayDate(0).getMonth() + 1, 0).getDate();
      function cum(list, upTo) {
        var by = {}; (list || []).forEach(function (o) { var d = CS.dayDate(o.off).getDate(); by[d] = (by[d] || 0) + o.sell; });
        var out = [], t = 0; for (var d = 1; d <= upTo; d++) { t += by[d] || 0; out.push([d, t]); } return out;
      }
      var a = cum(F.cur.l, dom), pd = F.prev ? new Date(CS.dayDate(0).getFullYear(), CS.dayDate(0).getMonth(), 0).getDate() : 0, b = F.prev ? cum(F.prev.l, pd) : [];
      var H = 118, padL = 4, padR = 4, padT = 16, padB = 18, max = Math.max(F.target, b.length ? b[b.length - 1][1] : 0, a.length ? a[a.length - 1][1] : 0) * 1.05;
      var xs = function (d) { return padL + (d - 1) / (Math.max(days, pd) - 1) * (W - padL - padR); }, ys = function (v) { return padT + (1 - v / max) * (H - padT - padB); };
      function path(p) { return p.map(function (q, i) { return (i ? 'L' : 'M') + xs(q[0]).toFixed(1) + ' ' + ys(q[1]).toFixed(1); }).join(' '); }
      var ty = ys(F.target), last = a[a.length - 1] || [1, 0], same = b[Math.min(dom, b.length) - 1] || [dom, 0];
      return '<svg class="rp-svg" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Revenue so far this month against last month and the target">' +
        '<line x1="' + padL + '" x2="' + (W - padR) + '" y1="' + (H - padB) + '" y2="' + (H - padB) + '" stroke="' + GRID + '"/>' +
        '<line x1="' + padL + '" x2="' + (W - padR) + '" y1="' + ty + '" y2="' + ty + '" stroke="' + INK + '" stroke-width="1.5" stroke-dasharray="4 4"/>' +
        '<text x="' + (W - padR) + '" y="' + (ty - 4) + '" text-anchor="end" class="rp-t">Target ' + k(F.target) + '</text>' +
        (b.length ? '<path d="' + path(b) + '" fill="none" stroke="' + C2 + '" stroke-width="2" stroke-linejoin="round"><title>Last month: ' + k(b[b.length - 1][1]) + '</title></path>' : '') +
        '<path d="' + path(a) + '" fill="none" stroke="' + C1 + '" stroke-width="2.5" stroke-linejoin="round"><title>This month so far: ' + k(last[1]) + '</title></path>' +
        '<circle cx="' + xs(last[0]) + '" cy="' + ys(last[1]) + '" r="4" fill="' + C1 + '" stroke="#fff" stroke-width="2"><title>Day ' + last[0] + ': ' + k(last[1]) + ', last month by now ' + k(same[1]) + '</title></circle>' +
        '<text x="' + padL + '" y="' + (H - 4) + '" class="rp-t">1st</text><text x="' + (W - padR) + '" y="' + (H - 4) + '" text-anchor="end" class="rp-t">' + ordn(Math.max(days, pd)) + '</text>' +
        '</svg><div class="rp-leg"><span><i style="background:' + C1 + '"></i>This month</span><span><i style="background:' + C2 + '"></i>Last month</span><span><i class="dash"></i>Target</span></div>';
    }
    /* monthly bars, the current month picked out */
    function bars(list, fmt, label) {
      var H = 96, padT = 16, padB = 16, n = list.length, gap = 6, bw = (W - gap * (n - 1)) / n, max = Math.max.apply(null, list.map(function (x) { return x.v; })) || 1;
      return '<svg class="rp-svg" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="' + h(label) + '">' + list.map(function (x, i) {
        var bh = Math.max(2, x.v / max * (H - padT - padB)), X = i * (bw + gap), Y = H - padB - bh;
        return '<g><title>' + h(x.l) + ': ' + fmt(x.v) + (x.note ? ', ' + h(x.note) : '') + '</title><path d="' + barPath(X, Y, bw, bh) + '" fill="' + (x.hi ? C1 : '#F4B3D6') + '"/>' +
          '<text x="' + (X + bw / 2) + '" y="' + (H - 3) + '" text-anchor="middle" class="rp-t">' + h(x.l) + '</text>' +
          (x.hi || i === n - 2 ? '<text x="' + (X + bw / 2) + '" y="' + (Y - 4) + '" text-anchor="middle" class="rp-t b">' + fmt(x.v) + '</text>' : '') + '</g>';
      }).join('') + '<line x1="0" x2="' + W + '" y1="' + (H - padB) + '" y2="' + (H - padB) + '" stroke="' + GRID + '"/></svg>';
    }
    function barPath(x, y, w, hgt) { var r = Math.min(4, w / 2, hgt); return 'M' + x + ' ' + (y + hgt) + 'V' + (y + r) + 'Q' + x + ' ' + y + ' ' + (x + r) + ' ' + y + 'H' + (x + w - r) + 'Q' + (x + w) + ' ' + y + ' ' + (x + w) + ' ' + (y + r) + 'V' + (y + hgt) + 'Z'; }
    /* horizontal bars: name, bar, value */
    function hbars(rows) {
      var max = Math.max.apply(null, rows.map(function (r) { return Math.abs(r.v); })) || 1;
      return '<div class="rp-hb">' + rows.map(function (r) {
        return '<div class="rp-hr" title="' + h(r.l + ': ' + r.t) + '"><span class="rp-hl">' + h(r.l) + '</span><span class="rp-hbar"><i style="width:' + Math.max(3, Math.round(Math.abs(r.v) / max * 100)) + '%;background:' + (r.v < 0 ? BAD : C1) + '"></i></span><b>' + h(r.t) + '</b></div>';
      }).join('') + '</div>';
    }
    function card(key, title, big, sub, body) { return '<section class="rp-c" data-part="' + key + '"><small>' + h(title) + '</small>' + (big ? '<b class="rp-big">' + big + '</b>' : '') + (sub ? '<p class="rp-sub">' + sub + '</p>' : '') + body + '</section>'; }
    function arrow(d) { return '<i class="rp-ar ' + (d >= 0 ? 'up' : 'down') + '">' + (d >= 0 ? '&#9650; ' : '&#9660; ') + Math.abs(d) + '%</i>'; }

    /* ---------- the report ---------- */
    function sameDaysLast(F) { var dom = CS.dayDate(0).getDate(); return (F.prev && F.prev.l || []).filter(function (o) { return CS.dayDate(o.off).getDate() <= dom; }).reduce(function (a, o) { return a + o.sell; }, 0); }
    function html() {
      var F = window.ECOMD.figures(), out = [], months = CS.S.months.slice(-6);
      if (on('rev')) {
        var sd = sameDaysLast(F), d = sd ? Math.round((F.cur.s.rev - sd) / sd * 100) : 0;
        out.push(card('rev', 'Revenue, ' + F.cur.long, k(F.cur.s.rev) + ' ' + arrow(d), 'against ' + k(sd) + ' by this day last month. Heading for <b>' + k(F.monthEst) + '</b>, target ' + k(F.target) + '.', lineChart(F)));
      }
      if (on('gp')) {
        out.push(card('gp', 'Gross profit', k(F.cur.s.margin) + ' <i class="rp-pc">' + pctOf(F.cur.s.margin, F.cur.s.rev) + '%</i>', 'so far this month. Last month ' + k(F.prev ? F.prev.s.margin : 0) + ' at ' + pctOf(F.prev ? F.prev.s.margin : 0, F.prev ? F.prev.s.rev : 1) + '%.',
          bars(months.map(function (m, i) { return { l: m.m, v: m.margin, hi: i === months.length - 1, note: m.mtd ? 'so far' : '' }; }), k, 'Gross profit by month')));
      }
      if (on('jobs')) {
        var all = V3.all(), wdays = [], o = 0;
        while (wdays.length < 8) { var w = CS.dayDate(o).getDay(); if (w && w !== 6) wdays.unshift(o); o--; }
        var per = wdays.map(function (off) { return { l: off === 0 ? 'Today' : CS.dayDate(off).toLocaleDateString('en-GB', { weekday: 'short' }).slice(0, 2), v: all.filter(function (x) { return x.off === off; }).length, hi: off === 0, note: off === 0 ? 'so far' : '' }; });
        var avg = Math.round(per.slice(0, -1).reduce(function (a, x) { return a + x.v; }, 0) / (per.length - 1));
        out.push(card('jobs', 'Jobs booked', F.cur.s.n + ' this month', 'about ' + avg + ' a working day. ' + per[per.length - 1].v + ' booked so far today.', bars(per, function (v) { return String(v); }, 'Jobs booked each working day')));
      }
      if (on('quotes')) {
        var qs = CS.S.quotes, won = qs.filter(function (q) { return q.status === 'won'; }), lost = qs.filter(function (q) { return q.status === 'lost'; }), open = qs.filter(function (q) { return q.status === 'sent'; });
        var why = {}; lost.forEach(function (q) { var x = String(q.lostWhy || 'No reason given').split(',')[0]; why[x] = (why[x] || 0) + 1; });
        var top = Object.keys(why).sort(function (a, b) { return why[b] - why[a]; })[0];
        var tot = won.length + lost.length || 1;
        var qm = CS.quoteMonth();
        out.push(card('quotes', 'Quotes won and lost', qm.rate + '% won', 'This month ' + qm.won + ' won of ' + qm.sent + ' sent, ' + qm.lost + ' lost. ' + open.length + ' still open, worth ' + k(open.reduce(function (a, q) { return a + q.sell; }, 0)) + '.' + (top ? ' Most lost to: <b>' + h(top.toLowerCase()) + '</b>.' : ''),
          '<div class="rp-split" role="img" aria-label="' + qm.won + ' won, ' + qm.lost + ' lost"><i style="width:' + (qm.won / (qm.won + qm.lost || 1) * 100) + '%;background:' + C1 + '" title="Won ' + qm.won + '"></i><i style="width:' + (qm.lost / (qm.won + qm.lost || 1) * 100) + '%;background:' + C2 + '" title="Lost ' + qm.lost + '"></i></div><div class="rp-leg"><span><i style="background:' + C1 + '"></i>Won ' + qm.won + '</span><span><i style="background:' + C2 + '"></i>Lost ' + qm.lost + '</span></div>'));
      }
      if (on('overdue')) {
        out.push(card('overdue', 'Overdue', k(F.overdue), F.late + ' customer' + (F.late === 1 ? '' : 's') + ' late. Nicola\'s chase list is written and goes out today.',
          hbars(F.debtors.filter(function (x) { return x.over; }).slice(0, 4).map(function (x) { return { l: x.c.name, v: x.over, t: k(x.over) + ', ' + x.worst + 'd' }; }))));
      }
      if (on('cust')) {
        var quiet = F.churn.slice(0, 2);
        out.push(card('cust', 'Top customers, last 90 days', '', 'Gross profit by customer.',
          hbars(F.cl.slice(0, 5).map(function (r) { return { l: r.c.name, v: r.m, t: k(r.m) }; })) +
          (quiet.length ? '<p class="rp-warn">' + ic('alert') + '<span><b>Gone quiet:</b> ' + quiet.map(function (r) { return h(r.c.name) + ', ordering ' + Math.abs(Math.round(r.drop)) + '% less'; }).join('; ') + '.</span></p>' : '<p class="rp-sub">Nobody has gone quiet.</p>')));
      }
      if (on('team')) {
        var t = F.team;
        out.push(card('team', 'Profit per team member, ' + t.label.toLowerCase(), '', 'Gross profit on their orders, less their pay and their share of the costs.',
          hbars(t.list.map(function (r) { return { l: String(r.p.id === 'sam' && CS.bde ? CS.bde() : r.p.n).split(' ')[0], v: r.profit, t: k(r.profit) + ', ' + r.orders + ' orders' }; }))));
      }
      if (on('partners')) {
        var ch = CS.chaseLists ? CS.chaseLists() : { wtn: [] }, bad = F.worst.filter(function (s) { return s.onTime < 90; });
        var wtnN = window.ECOTEAM ? window.ECOTEAM.missing().length : CS.S.jobs.filter(function (j) { return j.wtn === 'missing' || j.wtn === 'chased'; }).length;   /* the same count Duty of care shows */
        out.push(card('partners', 'Partner problems', '', '',
          '<ul class="rp-list">' + bad.map(function (s) { return '<li>' + ic('clock') + '<span><b>' + h(s.name) + '</b> on time ' + s.onTime + '% of jobs</span></li>'; }).join('') +
          '<li>' + ic('file-text') + '<span><b>' + wtnN + ' transfer note' + (wtnN === 1 ? '' : 's') + '</b> still to come back, all being chased</span></li>' +
          '<li>' + ic('truck') + '<span><b>' + F.fails + ' late or missed</b> jobs this month across all partners</span></li></ul>'));
      }
      if (!out.length) out.push('<p class="rp-sub">Nothing picked. Tap Choose what\'s on it.</p>');
      return '<div class="rp"><div class="rp-hd"><div><small>Morning report</small><b>' + CS.dayDate(0).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' }) + '</b><span>Sent ' + h(cfg().at) + ' UK time</span></div><button class="rp-pick" data-act="rpPick">' + ic('settings') + 'Choose</button></div>' + out.join('') + '</div>';
    }
    /* Ben picks what goes on it: saved, so tomorrow's report is the same */
    function picker() {
      var c = cfg();
      return '<div class="rp"><div class="rp-hd"><div><small>Morning report</small><b>Choose what\'s on it</b><span>Saved for every morning</span></div></div>' +
        '<div class="rp-opts">' + PARTS.map(function (p) { var y = c.on.indexOf(p[0]) >= 0; return '<button class="rp-opt' + (y ? ' on' : '') + '" data-act="rpTog" data-v="' + p[0] + '" aria-pressed="' + y + '"><i>' + (y ? ic('check') : '') + '</i><span>' + h(p[1]) + '</span></button>'; }).join('') + '</div>' +
        '<div class="rp-opts"><small class="rp-l">Send it at</small><div class="rp-at">' + ['06:30', '07:00', '07:30', '08:00'].map(function (t) { return '<button class="rp-tm' + (c.at === t ? ' on' : '') + '" data-act="rpAt" data-v="' + t + '">' + t + '</button>'; }).join('') + '</div></div>' +
        '<button class="rp-done" data-act="rpDone">' + ic('check') + 'Save</button></div>';
    }
    var view = 'report';
    function paint() { var b = document.getElementById('rpBody'); if (b) b.innerHTML = view === 'pick' ? picker() : html(); }
    A.rpPick = function () { view = 'pick'; paint(); };
    A.rpTog = function (el) { var c = cfg(), i = c.on.indexOf(el.dataset.v); if (i >= 0) c.on.splice(i, 1); else { c.on.push(el.dataset.v); c.on.sort(function (a, b) { return PARTS.map(function (p) { return p[0]; }).indexOf(a) - PARTS.map(function (p) { return p[0]; }).indexOf(b); }); } CS.commit(); paint(); };
    A.rpAt = function (el) { cfg().at = el.dataset.v; CS.commit(); paint(); };
    A.rpDone = function () { view = 'report'; CS.commit(); paint(); var b = document.getElementById('rpBody'); if (b && b.parentNode) b.parentNode.scrollTop = 0; };
    window.ECOREPORT = { html: function () { view = 'report'; return '<div id="rpBody">' + html() + '</div>'; }, parts: PARTS, cfg: cfg };
  }
  start(0);
})();
