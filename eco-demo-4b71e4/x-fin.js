/* Nicola's finance login and Tyler's portfolio (Jack, 1 Dec).
   - Nicola Dexter, finance (n.dexter, PIN 1357). Her Home is the money: in this week and this month, owed, overdue by age,
     today's chase list with each chase already written by Autopilot (one tap sends it), partner bills in and the bill check,
     credit limits and who is on hold, the VAT and month-end checklist, the Xero sync and a 4 week cash forecast.
     A credit limit rise, a write-off or a refund goes to Ben's For your review. She never sees the sales pipeline,
     commission or Ben's exceptions beyond money.
   - Tyler opens Home and Orders on My customers (his accounts), with All for the team's.
   Sample data. Nothing is sent and nothing reaches Xero in the demo. */
(function () {
  function start(tries) {
    var UI = window.ECOUI, CS = window.CS, V3 = window.ECOV3;
    if (!(UI && UI.V && UI.V.home && UI.V.orders && UI.A && CS && CS.S && V3 && V3.all && window.ECOSTAFF && window.ECOMD && window.ECOG && window.ECOG.RUN)) { if ((tries || 0) < 200) setTimeout(function () { start((tries || 0) + 1); }, 60); return; }
    var A = UI.A, ui = UI.ui, ic = window.ic || function () { return ''; };
    function h(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
    function money(n) { var v = Math.round(n); return (v < 0 ? '-£' : '£') + Math.abs(v).toLocaleString('en-GB'); }
    function k(n) { return Math.abs(n) >= 1000 ? (n < 0 ? '-' : '') + '£' + (Math.round(Math.abs(n) / 100) / 10).toLocaleString('en-GB') + 'k' : money(n); }
    function toast(t, i) { var b = document.getElementById('toasts'); if (!b) return; var el = document.createElement('div'); el.className = 'toast'; el.innerHTML = ic(i || 'circle-check') + '<span>' + t + '</span>'; b.appendChild(el); setTimeout(function () { el.remove(); }, 4200); }
    function me() { return window.ECOSTAFF.as(); }
    function dl(off) { return CS.dayDate(off).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }); }
    function wd0() { var w = CS.dayDate(0).getDay(); return w === 0 ? 6 : w - 1; }   /* days since Monday */
    function F() { if (!CS.S.fin) CS.S.fin = { chased: {}, edits: {}, close: { bank: true, invoiced: true }, sync: null, asked: {} }; return CS.S.fin; }

    /* ---------- the figures ---------- */
    function unpaid() { return CS.S.invoices.filter(function (i) { return i.status !== 'paid'; }); }
    function paidIn(from) {   /* money in since a day offset, by the day each order was paid */
      return V3.all().filter(function (o) { if (o.pay !== 'paid' || o.payDays == null) return false; var d = Math.min(-1, o.off + o.payDays); return d >= from && d <= -1; }).reduce(function (a, o) { return a + o.sell; }, 0)
        + CS.S.invoices.filter(function (i) { return i.status === 'paid' && i.paidDay === 0; }).reduce(function (a, i) { return a + i.amount; }, 0);
    }
    function ageing() {
      var B = [['1 to 30 days', 1, 30], ['31 to 60 days', 31, 60], ['61 to 90 days', 61, 90], ['Over 90 days', 91, 9999]].map(function (b) { return { n: b[0], lo: b[1], hi: b[2], amt: 0, inv: [] }; });
      unpaid().forEach(function (i) { var late = -i.due; if (late < 1) return; B.forEach(function (b) { if (late >= b.lo && late <= b.hi) { b.amt += i.amount; b.inv.push(i); } }); });
      return B;
    }
    function figures() {
      var u = unpaid(), owed = u.reduce(function (a, i) { return a + i.amount; }, 0), over = u.filter(function (i) { return i.due < 0; });
      return { week: paidIn(-7), prevWeek: paidIn(-14) - paidIn(-7), d30: paidIn(-30), month: paidIn(1 - CS.dayDate(0).getDate()), owed: owed, overdue: over.reduce(function (a, i) { return a + i.amount; }, 0), late: over.length, ageing: ageing() };
    }
    /* who to chase today: every customer with an overdue invoice, biggest first, the chase written in Nicola's tone */
    function chases() {
      var by = {};
      unpaid().filter(function (i) { return i.due < 0; }).forEach(function (i) { (by[i.cust] = by[i.cust] || []).push(i); });
      return Object.keys(by).map(function (cid) {
        var c = CS.cust(cid), l = by[cid].sort(function (a, b) { return a.due - b.due; }), tot = l.reduce(function (a, i) { return a + i.amount; }, 0), late = -l[0].due;
        var tone = late > 30 ? 'final' : late > 14 ? 'firm' : 'friendly', refs = l.map(function (i) { return i.id; }).join(', ');
        var txt = tone === 'friendly'
          ? 'Hi ' + c.first + ', hope you\'re well. Just a nudge on ' + refs + ' for ' + money(tot) + ' + VAT, due on ' + dl(l[0].due) + '. Could you let me know when it\'s going over? I\'ve attached ' + (l.length > 1 ? 'copies' : 'a copy') + '. Thanks, Nicola'
          : tone === 'firm'
            ? 'Hi ' + c.first + ', ' + refs + ' for ' + money(tot) + ' + VAT is now ' + late + ' days past due. Can you get it paid this week, or tell me what\'s holding it up? Copies attached. Thanks, Nicola'
            : 'Hi ' + c.first + ', ' + refs + ' for ' + money(tot) + ' + VAT is ' + late + ' days overdue and we\'ve not heard back. Please pay by Friday, or we\'ll have to hold new orders until it\'s cleared. Happy to talk it through. Nicola';
        return { cust: c, inv: l, tot: tot, late: late, tone: tone, txt: F().edits[cid] || txt, sent: F().chased[cid] };
      }).sort(function (a, b) { return b.tot - a.tot; });
    }
    function credit() {
      return CS.S.customers.map(function (c) { var cr = CS.credit(c.id, 0); return { c: c, cr: cr, use: c.limit ? Math.round(cr.owed / c.limit * 100) : 0 }; })
        .filter(function (x) { return x.c.limit && (x.use >= 75 || x.cr.hold || x.c.stop); }).sort(function (a, b) { return b.use - a.use; });
    }
    function forecast() {   /* customers pay about 35 days after the job, partners are paid at 30 days */
      var w0 = -wd0(), out = [];
      for (var w = 0; w < 4; w++) {
        var a = w0 + w * 7, b = a + 6, all = V3.all();
        var inn = all.filter(function (o) { return o.off >= a - 35 && o.off <= b - 35; }).reduce(function (s, o) { return s + o.sell; }, 0);
        var ot = all.filter(function (o) { return o.off >= a - 30 && o.off <= b - 30; }).reduce(function (s, o) { return s + o.cost; }, 0);
        out.push({ lbl: 'w/c ' + dl(a), inn: inn * 1.2, out: ot * 1.2 });
      }
      return out;
    }
    function vat() {   /* the quarter so far, 20% on sales and on partner costs */
      var d = CS.dayDate(0), qs = new Date(d.getFullYear(), Math.floor(d.getMonth() / 3) * 3, 1), from = Math.round((qs - CS.dayDate(0)) / 86400000);
      var l = V3.all().filter(function (o) { return o.off >= from && o.off <= 0; }), s = l.reduce(function (a, o) { return a + o.sell; }, 0), c = l.reduce(function (a, o) { return a + o.cost; }, 0);
      var qe = new Date(qs.getFullYear(), qs.getMonth() + 3, 0), due = new Date(qe.getFullYear(), qe.getMonth() + 2, 7);
      function f(x) { return x.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }); }
      return { out: s * 0.2, inn: c * 0.2, net: (s - c) * 0.2, from: f(qs), to: f(qe), due: due.toLocaleDateString('en-GB', { day: 'numeric', month: 'long' }) };
    }

    /* ---------- Nicola's dashboards: money in by week, and where the money owed sits (Jack, 7 Dec: charts, not just tables) ---------- */
    function weeksIn() {
      var out = []; for (var k = 11; k >= 0; k--) { var a = paidIn(-7 * (k + 1)) - (k ? paidIn(-7 * k) : 0); out.push({ lbl: dl(-7 * (k + 1) + 1), amt: Math.max(0, a) }); }
      return out;
    }
    function inChart() {
      var L = weeksIn(), mx = Math.max.apply(null, L.map(function (w) { return w.amt; })) || 1, Wd = 480, Ht = 150, bw = 24, gap = (Wd - bw * L.length) / (L.length - 1);
      var avg = L.reduce(function (a, w) { return a + w.amt; }, 0) / L.length, ay = Ht - Math.round(avg / mx * (Ht - 18));
      var bars = L.map(function (w, i) {
        var x = Math.round(i * (bw + gap)), hgt = Math.max(3, Math.round(w.amt / mx * (Ht - 18))), y = Ht - hgt, last = i === L.length - 1;
        return '<g class="fin-cb' + (last ? ' now' : '') + '"><rect x="' + (x - 4) + '" y="0" width="' + (bw + 8) + '" height="' + Ht + '" fill="transparent"></rect><path d="M' + x + ',' + Ht + 'V' + (y + 4) + 'Q' + x + ',' + y + ' ' + (x + 4) + ',' + y + 'H' + (x + bw - 4) + 'Q' + (x + bw) + ',' + y + ' ' + (x + bw) + ',' + (y + 4) + 'V' + Ht + 'Z"></path><title>w/c ' + h(w.lbl) + ': ' + money(w.amt) + ' in</title>' +
          (last ? '<text x="' + (x + bw / 2) + '" y="' + (y - 6) + '" text-anchor="middle" class="fin-ct">' + k(w.amt) + '</text>' : '') + '</g>';
      }).join('');
      var labels = L.map(function (w, i) { return i % 3 === 2 || i === 0 ? '<text x="' + Math.round(i * (bw + gap) + bw / 2) + '" y="' + (Ht + 16) + '" text-anchor="middle" class="fin-cx">' + h(w.lbl) + '</text>' : ''; }).join('');
      return card('Money in, last 12 weeks', 'trending-up', '<svg class="fin-chart" viewBox="-6 -6 ' + (Wd + 12) + ' ' + (Ht + 26) + '" role="img" aria-label="Money in each week for the last 12 weeks">' +
        '<line x1="0" x2="' + Wd + '" y1="' + Ht + '" y2="' + Ht + '" class="fin-ax"></line><line x1="0" x2="' + Wd + '" y1="' + ay + '" y2="' + ay + '" class="fin-avg"></line>' + bars + labels + '</svg>' +
        '<p class="fin-l"><span class="fin-key in"></span>Paid in each week · <span class="fin-key avg"></span>Average ' + k(avg) + ' a week · hover a bar for the figure</p>', 'fin-dash');
    }
    function owedChart(G) {
      var B = G.ageing, notDue = Math.max(0, G.owed - G.overdue), parts = [{ n: 'Not due yet', amt: notDue, c: 'nd' }].concat(B.map(function (b, i) { return { n: b.n, amt: b.amt, c: 'a' + i }; }));
      var tot = parts.reduce(function (a, p) { return a + p.amt; }, 0) || 1;
      var bar = '<div class="fin-stack" role="img" aria-label="Money owed by age">' + parts.filter(function (p) { return p.amt > 0; }).map(function (p) { return '<i class="' + p.c + '" style="width:' + Math.max(1.5, p.amt / tot * 100).toFixed(1) + '%" title="' + h(p.n) + ': ' + money(p.amt) + '"></i>'; }).join('') + '</div>';
      var leg = '<div class="fin-leg">' + parts.map(function (p) { return '<span><span class="fin-key ' + p.c + '"></span>' + h(p.n) + '<b>' + money(p.amt) + '</b><small>' + Math.round(p.amt / tot * 100) + '%</small></span>'; }).join('') + '</div>';
      return card('Owed to us, ' + money(G.owed), 'pound', '<p class="fin-l" style="margin-top:0">' + Math.round(notDue / tot * 100) + '% not due yet. ' + money(G.overdue) + ' overdue across ' + G.late + ' invoice' + (G.late === 1 ? '' : 's') + '.</p>' + bar + leg, 'fin-dash');
    }

    /* ---------- Nicola's Home ---------- */
    function card(t, icn, body, cls, extra) { return '<section class="card md-c fin-c' + (cls ? ' ' + cls : '') + '"><div class="hd"><h2>' + ic(icn) + h(t) + '</h2>' + (extra || '') + '</div><div class="fin-b">' + body + '</div></section>'; }
    function finHome() {
      var G = figures(), C = chases(), hr = new Date().getHours(), greet = hr < 12 ? 'Good morning' : hr < 18 ? 'Good afternoon' : 'Good evening';
      var day = CS.dayDate(0).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' }), mon = CS.dayDate(0).toLocaleDateString('en-GB', { month: 'long' });
      var waiting = C.filter(function (x) { return !x.sent; });
      var head = '<div class="xh2-head"><div><small class="xh2-date">' + h(day.toUpperCase()) + '</small><h2 id="greet">' + greet + ', Nicola</h2><p class="muted" style="margin:4px 0 0">The money, on one screen. Autopilot has written today\'s chases.</p></div></div>';
      var hero = '<section class="md-hero fin-hero"><div class="md-hl"><small class="md-k">Money in, last 7 days</small><b class="md-big">' + money(G.week) + '</b><span class="md-d ' + (G.week >= G.prevWeek ? 'up' : 'down') + '">' + (G.week >= G.prevWeek ? '&#9650; ' : '&#9660; ') + money(Math.abs(G.week - G.prevWeek)) + ' on the 7 days before</span></div>' +
        '<div class="md-hs"><div><small>Money in, 30 days</small><b>' + money(G.d30) + '</b><em>' + money(G.month) + ' in ' + h(mon) + '</em></div><div><small>Owed to us</small><b>' + money(G.owed) + '</b><em>' + unpaid().length + ' invoices open</em></div><div><small>Overdue</small><b class="' + (G.overdue ? 'warn' : '') + '">' + money(G.overdue) + '</b><em>' + G.late + ' invoice' + (G.late === 1 ? '' : 's') + ' late</em></div>' +
        '<div><small>Chases ready</small><b>' + waiting.length + '</b><em>written by Autopilot</em></div></div></section>';
      var chase = card('Chase today', 'send', C.length ? C.map(function (x) {
        return '<div class="fin-ch' + (x.sent ? ' done' : '') + '" data-cid="' + x.cust.id + '"><div class="fin-chh"><b>' + h(x.cust.name) + '</b><span class="tag ' + (x.tone === 'final' ? 'bad' : x.tone === 'firm' ? 'amber' : '') + '">' + x.late + ' days late</span><span class="fin-amt">' + money(x.tot) + '</span></div>' +
          (x.sent ? '<p class="fin-sent">' + ic('check') + 'Sent to ' + h(x.cust.first) + ' by email at ' + h(x.sent) + '. Autopilot chases again in 3 days if it isn\'t paid.</p>'
            : '<div class="fin-draft"><small>' + ic('sparkles') + 'Drafted by Autopilot, in your words</small><p id="finTxt-' + x.cust.id + '">' + h(x.txt) + '</p></div><div class="fin-acts"><button class="btn sm pri" data-act="finSend" data-id="' + x.cust.id + '">' + ic('send') + 'Send</button><button class="btn sm" data-act="finEdit" data-id="' + x.cust.id + '">' + ic('pencil') + 'Edit</button>' +
              (x.tone === 'final' ? '<button class="btn sm" data-act="finAsk" data-k="writeoff" data-id="' + x.cust.id + '">' + ic('send') + 'Ask Ben about it</button>' : '') + '</div>') + '</div>';
      }).join('') : '<div class="empty">' + ic('check') + 'Nobody is overdue. Nothing to chase.</div>', 'fin-wide', '<span class="muted">' + waiting.length + ' to send</span>');
      var age = card('Overdue by age', 'clock', '<div class="fin-age">' + G.ageing.map(function (b) { var mx = Math.max.apply(null, G.ageing.map(function (x) { return x.amt; })) || 1; return '<div class="fin-ar"><span>' + h(b.n) + '</span><i><em style="width:' + Math.round(b.amt / mx * 100) + '%"></em></i><b>' + money(b.amt) + '</b><small>' + b.inv.length + '</small></div>'; }).join('') + '</div>');
      var bills = CS.S.bills || [], bad = bills.filter(function (b) { return b.billed !== b.expected; });
      var bc = card('Partner bills', 'receipt', '<p class="fin-l"><b>' + bills.length + '</b> in this week, <b>' + (bills.length - bad.length) + '</b> match the job, <b>' + bad.length + '</b> to look at.</p>' +
        bad.map(function (b) { var su = CS.sup(b.sup) || {}; return '<div class="fin-row"><span><b>' + h(su.name || b.sup) + '</b><small>' + h(b.id) + ' · ' + h(b.job) + (b.note ? ' · ' + h(b.note) : '') + '</small></span><span class="fin-d">' + money(b.billed - b.expected) + ' over</span></div>'; }).join('') +
        (window.ECONICOLA ? window.ECONICOLA.billsLine() : '') + '<button class="btn sm" data-act="go" data-v="bills">' + ic('receipt') + 'Open the bill check</button>');
      var cr = credit();
      var cc = card('Credit limits', 'lock', (cr.length ? cr.map(function (x) {
        return '<div class="fin-row"><span><b>' + h(x.c.name) + '</b><small>' + money(x.cr.owed) + ' of ' + money(x.c.limit) + (x.cr.hold ? ' · <b class="warn">on hold</b>' : '') + '</small><i class="fin-bar"><em class="' + (x.use >= 100 ? 'bad' : x.use >= 90 ? 'amber' : '') + '" style="width:' + Math.min(100, x.use) + '%"></em></i></span><span class="fin-cr"><b>' + x.use + '%</b><button class="btn sm" data-act="finAsk" data-k="limit" data-id="' + x.c.id + '">Ask Ben to raise it</button></span></div>';
      }).join('') : '<p class="fin-l">Everyone is inside their limit.</p>') + '<p class="fin-l muted">' + (CS.S.customers.filter(function (c) { return c.stop; }).length ? CS.S.customers.filter(function (c) { return c.stop; }).length + ' on stop.' : 'No one on stop.') + ' Over the limit puts new orders on hold until you or Ben say so.</p>');
      var fc = forecast(), mx = Math.max.apply(null, fc.map(function (w) { return Math.max(w.inn, w.out); })) || 1, run = 0;
      var cf = card('Cash, next 4 weeks', 'trending-up', '<div class="fin-fc">' + fc.map(function (w) { run += w.inn - w.out; return '<div class="fin-w"><div class="fin-bars"><i class="in" style="height:' + Math.round(w.inn / mx * 100) + '%" title="In ' + money(w.inn) + '"></i><i class="out" style="height:' + Math.round(w.out / mx * 100) + '%" title="Out ' + money(w.out) + '"></i></div><b>' + (w.inn - w.out >= 0 ? '+' : '') + k(w.inn - w.out) + '</b><small>' + h(w.lbl) + '</small></div>'; }).join('') + '</div>' +
        '<p class="fin-l"><span class="fin-key in"></span>In ' + k(fc.reduce(function (a, w) { return a + w.inn; }, 0)) + ' <span class="fin-key out"></span>Out to partners ' + k(fc.reduce(function (a, w) { return a + w.out; }, 0)) + ' · <b>' + (run >= 0 ? '+' : '') + k(run) + '</b> over the four weeks, with VAT</p><p class="fin-l muted">From when each customer usually pays and your partners\' terms.</p>');
      var v = vat(), cl = F().close, items = [['bank', 'Bank reconciled to the end of last month'], ['bills', 'Partner bills matched to jobs'], ['invoiced', 'Every completed job invoiced'], ['credits', 'Credit notes approved'], ['accruals', 'Accruals for partner bills not in yet'], ['vat', 'VAT figure checked']];
      var me2 = card('Month end and VAT', 'check', '<div class="fin-vat"><span><small>VAT ' + h(v.from) + ' to ' + h(v.to) + ', so far</small><b>' + money(v.net) + '</b><small>' + money(v.out) + ' on sales less ' + money(v.inn) + ' on partner bills · due ' + h(v.due) + '</small></span></div>' +
        '<div class="fin-cl">' + items.map(function (x) { return '<label class="fin-ck"><input type="checkbox" data-fincl="' + x[0] + '"' + (cl[x[0]] ? ' checked' : '') + '><span>' + h(x[1]) + '</span></label>'; }).join('') + '</div>' +
        '<p class="fin-l muted">' + items.filter(function (x) { return cl[x[0]]; }).length + ' of ' + items.length + ' done for the ' + h(CS.dayDate(-CS.dayDate(0).getDate()).toLocaleDateString('en-GB', { month: 'long' })) + ' close.</p>');
      var sy = F().sync || '09:58';
      var xc = card('Xero', 'link', '<div class="fin-sync"><span class="fin-dot"></span><span><b>Connected</b><small>Last sync ' + h(sy) + ' · 14 invoices and 9 partner bills sent today · 0 errors</small></span></div><p class="fin-l muted">Invoices, credit notes, payments in and partner bills go across by themselves.</p><div class="fin-acts">' + (window.ECONICOLA ? window.ECONICOLA.recBtn() : '') + '<button class="btn sm" data-act="finSync">' + ic('refresh') + 'Sync now</button></div>');
      var sent = window.ECOMD.reviews().filter(function (r) { return r.from === 'nicola' || r.from === 'jess'; }).slice(0, 4);
      var ask = card('Sent to Ben', 'send', (sent.length ? sent.map(function (r) { return '<div class="fin-row"><span><b>' + h(r.title) + '</b><small>' + h(r.kind) + '</small></span><span class="tag ' + (r.st === 'approved' ? 'ok' : r.st === 'declined' ? 'bad' : 'amber') + '">' + (r.st === 'waiting' ? 'Waiting for Ben' : r.st === 'approved' ? 'Approved' : 'Declined') + '</span></div>'; }).join('') : '<p class="fin-l">Nothing waiting for Ben.</p>') +
        '<div class="fin-acts"><button class="btn sm" data-act="finAsk" data-k="limit" data-id="c3">' + ic('lock') + 'Credit limit rise</button><button class="btn sm" data-act="finAsk" data-k="writeoff">' + ic('x') + 'Write-off</button><button class="btn sm" data-act="finAsk" data-k="refund">' + ic('receipt') + 'Refund</button></div>');
      return '<div class="fin">' + head + (window.ECOCOVER ? window.ECOCOVER.strip(false) : '') + hero + '<div class="fin-g fin-dashes">' + inChart() + owedChart(G) + '</div><div class="fin-g">' + chase + '<div class="fin-col">' + age + cf + '</div>' + bc + cc + me2 + '<div class="fin-col">' + xc + ask + '</div></div>' + (window.ECONICOLA ? '<div class="fin-g nk-g">' + window.ECONICOLA.acCard() + window.ECONICOLA.stmtCard() + window.ECONICOLA.payCard() + '</div>' : '') + '</div>';
    }

    /* ---------- actions ---------- */
    A.finSend = function (el) {
      var x = chases().filter(function (c) { return c.cust.id === el.dataset.id; })[0]; if (!x) return;
      var ta = document.getElementById('finTa-' + x.cust.id), txt = ta ? ta.value : x.txt;
      var t = CS.newThread({ type: 'customer', id: x.cust.id }, 'email', 'Overdue: ' + x.inv.map(function (i) { return i.id; }).join(', '));
      CS.addMsg(t, 'out', txt, { by: 'Nicola', att: x.inv.map(function (i) { return { n: i.id + '.pdf', t: 'inv', job: i.id }; }) }); t.done = true; t.unread = false;
      var d = new Date(); F().chased[x.cust.id] = ('0' + d.getHours()).slice(-2) + ':' + ('0' + d.getMinutes()).slice(-2);
      x.inv.forEach(function (i) { i.chased = (i.chased || 0) + 1; });
      CS.feed('Chase sent to ' + x.cust.name + ' for ' + money(x.tot), 'send'); CS.save(); UI.render();
      toast('Chase sent to ' + h(x.cust.first) + ' at ' + h(x.cust.name) + ', with the invoice' + (x.inv.length > 1 ? 's' : '') + ' attached.', 'send');
    };
    A.finEdit = function (el) {
      var p = document.getElementById('finTxt-' + el.dataset.id); if (!p) return;
      var ta = document.createElement('textarea'); ta.id = 'finTa-' + el.dataset.id; ta.className = 'fin-ta'; ta.value = p.textContent; ta.rows = 4;
      ta.addEventListener('input', function () { F().edits[el.dataset.id] = ta.value; CS.save(); });
      p.replaceWith(ta); ta.focus();
    };
    var ASK = {
      limit: function (c) { var cr = CS.credit(c.id, 0), nl = Math.ceil(c.limit * 1.5 / 5000) * 5000; return { kind: 'Credit limit rise', title: c.name + ': ' + money(c.limit) + ' to ' + money(nl), why: 'They keep hitting the limit and new orders go on hold. Orders most weeks.', nums: [['Owed now', money(cr.owed)], ['Limit', money(c.limit)], ['Late now', cr.worst ? cr.worst + ' days' : 'Nothing late']], ref: ['openCust', c.id] }; },
      writeoff: function (c) { return c ? { kind: 'Write-off', title: c.name + ': write off part of ' + money(chases().filter(function (x) { return x.cust.id === c.id; }).reduce(function (a, x) { return a + x.tot; }, 0)), why: 'Over 30 days late and no answer to three chases. Do we hold their orders, or settle?', nums: [['Owed', money(CS.credit(c.id, 0).owed)], ['Days late', String(CS.credit(c.id, 0).worst || 0)]], ref: ['openCust', c.id] }
        : { kind: 'Write-off', title: 'Kestrel Lofts: write off £340', why: 'The firm has been dissolved. One small invoice from August, three chases, no reply.', nums: [['Amount', '£340'], ['Age', '118 days']], ref: ['go', 'credit'] }; },
      refund: function () { return { kind: 'Refund', title: 'Corley Roofing: refund £165, collection not done', why: 'The partner missed the collection on Friday and the customer paid by card. Partner has credited us.', nums: [['Refund', '£165'], ['Partner credit', '£140'], ['Paid by', 'Card']], ref: ['go', 'credit'] }; }
    };
    A.finAsk = function (el) {
      var c = el.dataset.id ? CS.cust(el.dataset.id) : null, it = ASK[el.dataset.k](c);
      var r = { id: 'rv' + Date.now().toString(36) + Math.floor(Math.random() * 99), kind: it.kind, from: 'nicola', at: Date.now(), title: it.title, why: it.why, nums: it.nums, ref: it.ref, st: 'waiting', notes: [] };
      window.ECOMD.reviews().unshift(r); CS.save(); UI.render();
      toast('Sent to Ben for review: ' + h(it.title) + '. You\'ll get his answer here.', 'send');
    };
    A.finSync = function () { var d = new Date(); F().sync = ('0' + d.getHours()).slice(-2) + ':' + ('0' + d.getMinutes()).slice(-2); CS.save(); UI.render(); toast('Synced with Xero. Nothing waiting.', 'refresh'); };
    document.addEventListener('change', function (e) { var t = e.target; if (t && t.dataset && t.dataset.fincl) { F().close[t.dataset.fincl] = t.checked; CS.save(); UI.render(); } });

    /* ---------- Tyler: My customers first ---------- */
    function myAcc() { var c = window.ECOCOVER && window.ECOCOVER.state(), t = c && c.team.filter(function (p) { return p.id === 'tyler'; })[0]; return (t && t.acc) || ['c1', 'c6', 'c10']; }
    function mineOn() { return me() === 'tyler' && ui.tyAll !== true; }
    function bar() {
      var acc = myAcc();
      return '<div class="fin-port"><div class="seg" role="tablist">' + [['mine', 'My customers (' + acc.length + ')'], ['all', 'All the team\'s']].map(function (x) { return '<button data-act="tyScope" data-v="' + x[0] + '" class="' + ((x[0] === 'all') === (ui.tyAll === true) ? 'on' : '') + '">' + x[1] + '</button>'; }).join('') + '</div>' +
        (ui.tyAll === true ? '' : '<span class="muted">' + acc.map(function (id) { return h((CS.cust(id) || {}).name); }).join(', ') + '</span>') + '</div>';
    }
    function portfolio() {
      var acc = myAcc();
      return '<section class="card fin-pf"><div class="hd"><h2>' + ic('users') + 'My customers</h2><span class="muted">Your accounts. The team\'s are under All.</span></div><div class="fin-pfl">' + acc.map(function (id) {
        var c = CS.cust(id); if (!c) return '';
        var all = V3.all().filter(function (o) { return o.cust === id; }), next = all.filter(function (o) { return o.off >= 0; }).sort(function (a, b) { return a.off - b.off; })[0];
        var m30 = all.filter(function (o) { return o.off >= -29 && o.off <= 0; }), rev = m30.reduce(function (a, o) { return a + o.sell; }, 0), cr = CS.credit(id, 0);
        return '<div class="fin-pc" role="button" tabindex="0" data-act="openCust" data-id="' + id + '"><b>' + h(c.name) + '</b><small>' + h(c.contact) + '</small><span>' + money(rev) + ' <i>last 30 days</i></span><span>' + (next ? (next.off === 0 ? 'Today' : next.off === 1 ? 'Tomorrow' : CS.fmtDay(next.off)) + ': ' + h(CS.jobDesc(next)) : 'Nothing booked') + '</span>' + (cr.overdue ? '<span class="warn">' + money(cr.overdue) + ' overdue <button class="btn sm ez-rem" data-act="ezRemind" data-id="' + id + '">Remind</button></span>' : '') + '</div>';
      }).join('') + '</div></section>';
    }
    A.tyScope = function (el) { ui.tyAll = el.dataset.v === 'all'; UI.render(); };
    var home0 = UI.V.home;
    UI.V.home = function () {
      if (me() === 'nicola') return finHome();
      var out = home0.apply(this, arguments);
      if (me() === 'tyler') {   /* greeting and Who's in first, then his customers */
        var add = bar() + (mineOn() ? portfolio() : ''), si = out.indexOf('<div class="cv-strip'), se = si >= 0 ? out.indexOf('</div>', si) : -1;
        out = se >= 0 ? out.slice(0, se + 6) + add + out.slice(se + 6) : add + out;
      }
      return out;
    };
    var ord0 = UI.V.orders;
    UI.V.orders = function () {
      if (!mineOn()) return (me() === 'tyler' ? bar() : '') + ord0.apply(this, arguments);
      var all0 = V3.all, acc = myAcc();
      V3.all = function () { return all0.apply(V3, arguments).filter(function (o) { return acc.indexOf(o.cust) >= 0; }); };
      try { return bar() + ord0.apply(this, arguments); } finally { V3.all = all0; }
    };

    /* ---------- the guide ---------- */
    var G = window.ECOG;
    G.RUN.mdNicola = function () { try { A.close(); } catch (e) {} window.ECOSTAFF.set('nicola', true); A.go({ dataset: { v: 'home' } }); };
    G.RUN.finChaseTop = function () { G.RUN.mdNicola(); var x = chases().filter(function (c) { return !c.sent; })[0]; if (x) setTimeout(function () { A.finSend({ dataset: { id: x.cust.id } }); }, 300); };
    G.acts = Object.keys(G.RUN);

    window.ECOFIN = {
      figures: figures, chases: chases, ageing: ageing, forecast: forecast, credit: credit, vat: vat, myAcc: myAcc,
      bootLines: function () {
        var G2 = figures(), C = chases().filter(function (x) { return !x.sent; }), bad = (CS.S.bills || []).filter(function (b) { return b.billed !== b.expected; }).length;
        return [['pound', '<b>' + money(G2.week) + '</b> in over the last 7 days, <b>' + money(G2.month) + '</b> this month.'],
          ['clock', '<b>' + money(G2.overdue) + '</b> overdue across ' + G2.late + ' invoices.'],
          ['send', '<b>' + C.length + '</b> chases written by Autopilot, ready to send.'],
          ['receipt', '<b>' + bad + '</b> partner bill' + (bad === 1 ? '' : 's') + ' to look at.']];
      }
    };
    if (ui.view === 'home' || ui.view === 'orders') UI.render();
  }
  start(0);
})();
