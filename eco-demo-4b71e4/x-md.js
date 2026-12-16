/* Ben's control room (Jack, batch 2). When the MD signs in, Home is the whole business on one screen: money against last month
   and target with the month-end forecast, cash, customers (top 10, concentration, churn warnings, new), partners (network health,
   worst three, gaps), growth by service and region, team profit, sales, and exceptions only, each with a See why.
   Plus: For Ben's review (staff send an item up with one button, Ben approves, declines or comments, the answer goes back and is
   logged), Connected systems (Salesforce, Xero or Sage, Microsoft 365 or Google, WhatsApp Business) and a Monday brief.
   Staff keep the work Home. Every figure comes from the same sample data as the rest of the demo. */
(function () {
  function start(tries) {
    var UI = window.ECOUI, CS = window.CS, V3 = window.ECOV3;
    if (!(UI && UI.V && UI.V.home && UI.A && CS && CS.S && V3 && V3.forecast && window.ECOSTAFF && window.ECOPROFIT && window.ECOBOARD && window.ECONAV && window.ECOPAIDIN)) { if ((tries || 0) < 180) setTimeout(function () { start((tries || 0) + 1); }, 50); return; }
    var A = UI.A, ui = UI.ui, ic = window.ic || function () { return ''; };
    function h(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
    function money(n) { var v = Math.round(n); return (v < 0 ? '-£' : '£') + Math.abs(v).toLocaleString('en-GB'); }
    function k(n) { return Math.abs(n) >= 1000 ? '£' + (Math.round(n / 100) / 10).toLocaleString('en-GB') + 'k' : money(n); }
    function pct(a, b) { return b ? Math.round(a / b * 1000) / 10 : 0; }
    function toast(t, i) { var b = document.getElementById('toasts'); if (!b) return; var el = document.createElement('div'); el.className = 'toast'; el.innerHTML = ic(i || 'circle-check') + '<span>' + t + '</span>'; b.appendChild(el); setTimeout(function () { el.remove(); }, 4200); }
    function arrow(d) { return '<i class="md-ar ' + (d > 0.5 ? 'up' : d < -0.5 ? 'down' : 'flat') + '">' + (d > 0.5 ? '&#9650;' : d < -0.5 ? '&#9660;' : '&#9654;') + ' ' + Math.abs(Math.round(d)) + '%</i>'; }
    var isMD = function () { return window.ECOSTAFF.as() === 'ben'; };
    var NAMES = { ben: 'Ben', tyler: 'Tyler', sam: 'Sam', ellie: 'Ellie', jess: 'Nicola', nicola: 'Nicola' };

    /* ---------- the figures ---------- */
    var SVCG = { skip: 'Skips and RoRos', grab: 'Grab lorries', muck: 'Grab lorries', aggregates: 'Aggregates', concrete: 'Concrete', welfare: 'Site hire', container: 'Site hire', toilet: 'Site hire' };
    var REG = { WA: 'North West', L: 'North West', PR: 'North West', M: 'North West', WN: 'North West', CH: 'North West', LS: 'Yorkshire', WF: 'Yorkshire', B: 'Midlands', NR: 'East Anglia', PE: 'East Anglia', SE: 'London', E: 'London' };
    function region(o) { var c = CS.cust(o.cust), s = c && c.sites[o.site || 0]; var pc = (o.pc || (s && s.pc) || ''); return REG[CS.area(CS.outward(pc))] || 'Elsewhere'; }
    function sum(l) { return l.reduce(function (a, o) { a.rev += o.sell; a.m += o.sell - o.cost; a.n++; return a; }, { rev: 0, m: 0, n: 0 }); }
    function figures() {
      var f = V3.forecast(), cur = f.cur, prev = f.prev, all = V3.all(), dom = CS.dayDate(0).getDate();
      var target = Math.round((prev ? prev.s.rev : cur.s.rev) * 1.02 / 5000) * 5000;
      var inM = cur.l, prevTo = prev ? prev.to || [] : [];
      /* growth by service and by region: this month so far against the same days last month */
      var w4 = all.filter(function (o) { return o.off <= 0 && o.off > -28; }), w8 = all.filter(function (o) { return o.off <= -28 && o.off > -56; });
      function grow(keyFn) { var a = {}, b = {}; w4.forEach(function (o) { var x = keyFn(o); a[x] = (a[x] || 0) + o.sell; }); w8.forEach(function (o) { var x = keyFn(o); b[x] = (b[x] || 0) + o.sell; }); return Object.keys(a).map(function (x) { return { n: x, rev: a[x], d: b[x] ? (a[x] - b[x]) / b[x] * 100 : 0 }; }).sort(function (p, q) { return q.rev - p.rev; }); }
      /* customers: last 90 days margin, top 10 and concentration */
      var c90 = {}; all.forEach(function (o) { if (o.off > 0 || o.off < -90) return; var r = c90[o.cust] = c90[o.cust] || { rev: 0, m: 0, n: 0, r21: 0, b84: 0 }; r.rev += o.sell; r.m += o.sell - o.cost; r.n++; });
      all.forEach(function (o) { var r = c90[o.cust]; if (!r) return; if (o.off <= 0 && o.off > -21) r.r21++; else if (o.off <= -21 && o.off > -105) r.b84++; });
      var cl = Object.keys(c90).map(function (id) { var r = c90[id]; r.id = id; r.c = CS.cust(id); r.pace = r.b84 / 4; r.drop = r.pace ? (r.r21 - r.pace) / r.pace * 100 : 0; return r; }).filter(function (r) { return r.c; }).sort(function (p, q) { return q.m - p.m; });
      var totM = cl.reduce(function (a, r) { return a + r.m; }, 0), top3 = cl.slice(0, 3).reduce(function (a, r) { return a + r.m; }, 0), top10 = cl.slice(0, 10).reduce(function (a, r) { return a + r.m; }, 0);
      var churn = cl.filter(function (r) { return r.pace >= 3 && r.drop < -15; }).sort(function (p, q) { return p.drop - q.drop; });
      var fresh = CS.S.leads.filter(function (l) { return l.stage === 'won' && l.last != null && l.last >= -30; });
      /* cash */
      var unpaid = CS.S.invoices.filter(function (i) { return i.status !== 'paid'; }), owed = unpaid.reduce(function (a, i) { return a + i.amount; }, 0), overdue = unpaid.filter(function (i) { return i.due < 0; }).reduce(function (a, i) { return a + i.amount; }, 0);
      var deb = {}; unpaid.forEach(function (i) { var d = deb[i.cust] = deb[i.cust] || { owed: 0, over: 0, worst: 0 }; d.owed += i.amount; if (i.due < 0) { d.over += i.amount; d.worst = Math.max(d.worst, -i.due); } });
      var dAll = Object.keys(deb).map(function (id) { var d = deb[id]; d.c = CS.cust(id); return d; }).sort(function (p, q) { return q.owed - p.owed; }), debtors = dAll.slice(0, 5), late = dAll.filter(function (d) { return d.over; }).length, risky = dAll.filter(function (d) { return d.c && d.c.limit && d.owed > d.c.limit; });
      /* partners */
      var sups = CS.S.suppliers.filter(function (s) { return s.jobs; }), jobsN = sups.reduce(function (a, s) { return a + s.jobs; }, 0);
      var onTime = Math.round(sups.reduce(function (a, s) { return a + s.onTime * s.jobs; }, 0) / (jobsN || 1) * 10) / 10;
      var worst = sups.slice().sort(function (p, q) { return p.onTime - q.onTime; }).slice(0, 3);
      var fails = sups.reduce(function (a, s) { return a + Math.round(s.jobs * (100 - s.onTime) / 100 / 4); }, 0);
      /* margin by service: this month against the three months before */
      var past = all.filter(function (o) { return o.off < -(dom - 1) && o.off >= -(dom - 1) - 91; }), svcM = {};
      function addM(l, key) { l.forEach(function (o) { var g = SVCG[o.svc] || 'Other', r = svcM[g] = svcM[g] || { a: { rev: 0, m: 0 }, b: { rev: 0, m: 0 } }; r[key].rev += o.sell; r[key].m += o.sell - o.cost; }); }
      addM(inM, 'a'); addM(past, 'b');
      var slip = Object.keys(svcM).map(function (g) { var r = svcM[g]; return { g: g, now: pct(r.a.m, r.a.rev), was: pct(r.b.m, r.b.rev) }; }).filter(function (x) { return x.now && x.was; }).sort(function (p, q) { return (p.now - p.was) - (q.now - q.was); })[0];
      var quotes = CS.S.quotes.filter(function (q) { return q.status === 'sent'; }), big = quotes.filter(function (q) { return q.sell >= 1500; });
      var won = CS.S.quotes.filter(function (q) { return q.status === 'won'; }).length, lost = CS.S.quotes.filter(function (q) { return q.status === 'lost'; }).length;
      var pipe = CS.S.leads.filter(function (l) { return l.stage !== 'won'; }).reduce(function (a, l) { return a + (l.value || 0); }, 0);
      /* rolling 30 days against the 30 before, so the numbers read the same on the 1st as on the 28th */
      function inR(o, a2, b2) { return o.off >= a2 && o.off <= b2; }
      var r30 = sum(all.filter(function (o) { return inR(o, -29, 0); })), p30 = sum(all.filter(function (o) { return inR(o, -59, -30); }));
      var paid30 = all.filter(function (o) { if (o.pay !== 'paid' || o.payDays == null) return false; var d = Math.min(-1, o.off + o.payDays); return d >= -30 && d <= -1; }).reduce(function (a2, o) { return a2 + o.sell; }, 0);
      function wd(a2, b2) { var n = 0; for (var o = a2; o <= b2; o++) { var w = CS.dayDate(o).getDay(); if (w && w !== 6) n++; } return n; }
      var past30 = sum(all.filter(function (o) { return inR(o, -29, -1); })), rate = past30.rev / Math.max(1, wd(-29, -1));
      var lastDay = new Date(CS.dayDate(0).getFullYear(), CS.dayDate(0).getMonth() + 1, 0).getDate() - CS.dayDate(0).getDate();
      var monthEst = f.est;   /* the same figure as Nicola's Money and Trends (V3.forecast) */
      return { r30: r30, p30: p30, paid30: paid30, monthEst: monthEst, f: f, cur: cur, prev: prev, target: target, svc: grow(function (o) { return SVCG[o.svc] || 'Other'; }), reg: grow(region), cl: cl, totM: totM, top3: top3, top10: top10, churn: churn, fresh: fresh,
        paid: window.ECOPAIDIN(), late: late, risky: risky, owed: owed, overdue: overdue, debtors: debtors, onTime: onTime, worst: worst, fails: fails, slip: slip, quotes: quotes, big: big, win: CS.quoteMonth().rate, pipe: pipe, team: window.ECOPROFIT.figures('month') };
    }
    var GAPS = [['GU22', 'Woking', 3], ['CT1', 'Canterbury', 2], ['EX2', 'Exeter', 1]];
    function exceptions(F) {
      var out = [];
      if (F.slip && F.slip.now < F.slip.was - 0.3) out.push({ ic: 'trending-up', t: F.slip.g + ' margin down to ' + F.slip.now + '%, from ' + F.slip.was + '% over the last three months', act: 'data-act="go" data-v="trends"' });
      var w = F.worst[0]; if (w) out.push({ ic: 'truck', t: w.name + ' on time only ' + w.onTime + '% of the time' + (w.id === 's16' ? ', and blocked: their insurance ran out' : ''), act: 'data-act="openSup" data-id="' + w.id + '"' });
      var c = F.churn[0]; if (c) out.push({ ic: 'users', t: c.c.name + ' gone quiet: ' + c.r21 + ' orders in 3 weeks against their usual ' + Math.round(c.pace) + ' (' + Math.round(c.drop) + '%)', act: 'data-act="openCust" data-id="' + c.id + '"' });
      var risk = F.risky[0]; if (risk) out.push({ ic: 'lock', t: risk.c.name + ' over their limit: ' + money(risk.owed) + ' on ' + money(risk.c.limit) + ', oldest ' + risk.worst + ' days late', act: 'data-act="go" data-v="credit"' });
      out.push({ ic: 'map-pin', t: GAPS[0][2] + ' enquiries this month from ' + GAPS[0][0] + ' (' + GAPS[0][1] + ') with no partner there', act: 'data-act="mdGap"' });
      return out;
    }

    /* ---------- For Ben's review ---------- */
    function R() {
      if (!CS.S.reviews) {
        var now = Date.now();
        CS.S.reviews = [
          { id: 'rv1', kind: 'Big quote to sign off', from: 'tyler', at: now - 25 * 60000, title: 'Brightwell Construction tender, Fulwood', why: 'They want fixed rates for nine months: grab lorries, Type 1 and scalpings delivered, across two phases. Bigger than anything I sign off.', nums: [['Value', '£40,020'], ['Margin', '21%'], ['Partners', 'Northway, Mersey Valley']], detail: [['Customer', 'Brightwell Construction, new account'], ['Site', 'Fulwood, two phases'], ['What they asked for', 'Fixed rates for nine months from January'], ['Phase 1, January to April', '2 grab loads and 1 load of Type 1 a week, 17 weeks'], ['Phase 2, May to September', '1 grab load and 2 loads of scalpings a week, 22 weeks'], ['Rates quoted', 'Grab £360, Type 1 £340, scalpings £320 a load, + VAT'], ['Total', '£40,020 + VAT over nine months'], ['Partners', 'Northway Grab and Haulage, Mersey Valley Skips']], ref: ['go', 'quotes'], st: 'waiting', notes: [] },
          { id: 'rv2', kind: 'Discount request', from: 'sam', at: now - 52 * 60000, title: 'Corley Roofing want 8% off 4 grab loads of soil', why: 'Lewis says a competitor quoted lower. He orders most weeks.', nums: [['Price', '£1,700 to £1,564'], ['Profit', '£320 to £184'], ['Margin', '19% to 12%']], detail: [['Customer', 'Corley Roofing, Lewis Corley'], ['Site', 'Kings Heath'], ['What they want', '4 grab loads of soil, 8% off'], ['Price', '£1,700 + VAT now, £1,564 + VAT with the discount'], ['Partner cost', '£1,380, the same either way'], ['Profit', '£320 now, £184 with the discount. £136 less on this job'], ['Margin', '19% now, 12% with the discount. Our floor is 15%']], ref: ['openCust', 'c8'], st: 'waiting', notes: [] },
          { id: 'rv3', kind: 'New partner to approve', from: 'ellie', at: now - 95 * 60000, title: 'Heathmoor Skips, Woking', why: 'Covers GU22, where we have nobody. I checked their carrier licence on the Environment Agency register and their insurance certificate.', nums: [['Reviews', '4.8 from 38'], ['8 yard', '£255'], ['Covers', 'GU21 to GU24']], detail: [['Partner', 'Heathmoor Skips, Woking'], ['Covers', 'GU21 to GU24, where we have nobody'], ['Carrier licence', 'CBDU512884, upper tier. Checked on the Environment Agency register by Ellie'], ['Insurance', 'Public liability £5m to Sep 2027. Certificate checked by Ellie'], ['Permit', 'Their transfer station permit, on file'], ['8 yard skip', '£255']], ref: ['go', 'compliance'], st: 'waiting', notes: [] },
          { id: 'rv4', kind: 'Credit limit rise', from: 'nicola', at: now - 140 * 60000, title: 'Ledsham Developments: £90,000 to £120,000', why: 'Kippax phase 3 starts in January. Paid on time for 11 months.', cust: 'c6', nums: [['Owed now', '£57,530'], ['Paid on time', '11 of 11 months'], ['Margin a year', '£96k']], detail: [['Customer', 'Ledsham Developments, Nathan Ledsham'], ['Credit limit', '£90,000 now, £120,000 asked for'], ['Why', 'Kippax phase 3 starts in January'], ['Paying', 'On time 11 months out of 11'], ['Asked by', 'Nicola, finance']], ref: ['go', 'credit'], st: 'waiting', notes: [] }
        ];
      }
      CS.S.reviews = CS.S.reviews.filter(function (r) { return !(r.ref && r.ref[0] === 'openJob') && r.id !== 'rv5'; });   /* For review is the four things the team sent up (Jack's walkthrough 7 Dec, B1) */
      /* the owed figure on a credit card is read live, so it matches Cash and Credit control */
      CS.S.reviews.forEach(function (r) { if (!r.cust || r.st !== 'waiting') return; var ow = CS.S.invoices.filter(function (i) { return i.cust === r.cust && i.status !== 'paid'; }).reduce(function (a, i) { return a + i.amount; }, 0); r.nums.forEach(function (n) { if (n[0] === 'Owed now') n[1] = money(ow); }); });
      return CS.S.reviews;
    }
    function ago(t) { var m = Math.round((Date.now() - t) / 60000), hr = Math.round(m / 60); return m < 60 ? m + ' min ago' : m < 1440 ? hr + (hr === 1 ? ' hour ago' : ' hours ago') : 'yesterday'; }
    function rvCard(r, full) {
      var done = r.st !== 'waiting';
      return '<div class="rv' + (done ? ' done' : '') + '" data-rv="' + r.id + '"><div class="rv-h"><span class="tag">' + h(r.kind) + '</span><small>From ' + h(NAMES[r.from] || r.from) + ' · ' + ago(r.at) + '</small>' + (done ? '<span class="tag ' + (r.st === 'approved' ? 'ok' : 'bad') + '">' + (r.st === 'approved' ? 'Approved' : 'Declined') + '</span>' : '') + '</div>' +
        '<b class="rv-t">' + h(r.title) + '</b><p class="rv-w">' + h(r.why) + '</p><div class="rv-n">' + r.nums.map(function (n) { return '<span><small>' + h(n[0]) + '</small><b>' + h(n[1]) + '</b></span>'; }).join('') + '</div>' +
        (r.notes.length ? '<div class="rv-c">' + r.notes.map(function (n) { return '<p><b>' + h(NAMES[n[0]] || n[0]) + ':</b> ' + h(n[1]) + '</p>'; }).join('') + '</div>' : '') +
        (!done && isMD() ? '<div class="rv-b"><button class="btn sm ok" data-act="rvDo" data-id="' + r.id + '" data-v="approved">' + ic('check') + 'Approve</button><button class="btn sm" data-act="rvDo" data-id="' + r.id + '" data-v="declined">' + ic('x') + 'Decline</button><button class="btn sm" data-act="rvNote" data-id="' + r.id + '">' + ic('message') + 'Comment</button><button class="btn sm ghost" data-act="rvSee" data-id="' + r.id + '">See it</button></div>'
          : !done ? '<small class="rv-wait">' + ic(r.seen ? 'eye' : 'clock') + (r.seen ? 'Seen by Ben ' + ('0' + new Date(r.seen).getHours()).slice(-2) + ':' + ('0' + new Date(r.seen).getMinutes()).slice(-2) + ', not answered yet' : 'Waiting for Ben') + '</small>' : '') + '</div>';
    }
    A.rvDo = function (el) {
      var r = R().filter(function (x) { return x.id === el.dataset.id; })[0]; if (!r) return;
      var note = (document.getElementById('rvTxt') || {}).value; if (note) r.notes.push(['ben', note.trim()]);
      r.st = el.dataset.v; r.by = 'ben'; r.ans = Date.now(); log(r, r.st === 'approved' ? 'Approved' : 'Declined');
      CS.save(); try { A.close(); } catch (e) {} UI.render();
      toast((r.st === 'approved' ? 'Approved. ' : 'Declined. ') + h(NAMES[r.from]) + ' has been told, and it\'s logged.', r.st === 'approved' ? 'check' : 'x');
    };
    A.rvNote = function (el) {
      var r = R().filter(function (x) { return x.id === el.dataset.id; })[0]; if (!r) return;
      document.getElementById('layer').innerHTML = '<div class="scrim" data-act="close"></div><div class="modal" role="dialog" aria-label="Comment"><div class="mhd"><h2>' + ic('message') + h(r.title) + '</h2><button class="iconbtn" data-act="close" aria-label="Close">' + ic('x') + '</button></div><div class="mbd"><div class="field"><label for="rvTxt">Your comment to ' + h(NAMES[r.from]) + '</label><textarea id="rvTxt" rows="4" placeholder="Go to 5%, not 8%, and only if they book the four loads this week"></textarea></div></div>' +
        '<div class="mft"><button class="btn" data-act="rvSend" data-id="' + r.id + '">' + ic('send') + 'Send comment</button><button class="btn" data-act="rvDo" data-id="' + r.id + '" data-v="declined">Decline</button><button class="btn pri" data-act="rvDo" data-id="' + r.id + '" data-v="approved">' + ic('check') + 'Approve with comment</button></div></div>';
      setTimeout(function () { var t = document.getElementById('rvTxt'); if (t) t.focus(); }, 40);
    };
    A.rvSend = function (el) { var r = R().filter(function (x) { return x.id === el.dataset.id; })[0], t = (document.getElementById('rvTxt') || {}).value || ''; if (!r || !t.trim()) { toast('Write the comment first', 'alert'); return; } r.notes.push(['ben', t.trim()]); log(r, 'Commented'); CS.save(); A.close(); UI.render(); toast(h(NAMES[r.from]) + ' has your comment.', 'message'); };
    /* See it opens the whole story in a pop-up, so Ben decides without leaving For review (Master Chat 7 Dec) */
    A.rvOpen = function (el) { var r = R().filter(function (x) { return x.id === el.dataset.id; })[0]; if (!r) return; try { A.close(); } catch (e) {} if (r.ref[0] === 'go') A.go({ dataset: { v: r.ref[1] } }); else A[r.ref[0]]({ dataset: { id: r.ref[1] } }); };
    function kv(rows) { rows = rows.filter(function (x) { return x && x[1] != null && x[1] !== ''; }); return rows.length ? '<dl class="kv rv-kv">' + rows.map(function (x) { return '<dt>' + h(x[0]) + '</dt><dd>' + h(x[1]) + '</dd>'; }).join('') + '</dl>' : ''; }
    function rvContext(r) {
      var k = r.ref[0], id = r.ref[1], o = '';
      if (r.detail) return kv(r.detail);
      var T2 = CS.S.team2 || {}, W = r.wc && (T2.wc || []).filter(function (x) { return x.id === r.wc; })[0], NS = r.ns && (T2.newSups || []).filter(function (x) { return x.id === r.ns; })[0];
      if (W) { var wc = CS.cust(W.cust); o = kv([[wc ? 'Customer' : 'Prospect', wc ? wc.name : (W.pros || '') + ', the whole business report to win their work'], ['Contact', wc && wc.contact + ', ' + (wc.email || wc.phone)], ['Period', W.per === 'Pick dates' && W.from ? W.from.split('-').reverse().join('/') + ' to ' + W.to.split('-').reverse().join('/') : W.per], ['Sites', wc && wc.sites.map(function (x) { return x.name; }).join(', ')], ['Why they want it', W.why]]); }
      else if (NS) { var ns = NS; o = kv([['Partner', ns.name], ['Contact', [ns.contact, ns.phone].filter(Boolean).join(', ')], ['Areas', (ns.areas || []).join ? ns.areas.join(', ') : ns.areas], ['Carrier licence', ns.cbdu], ['Services', (ns.svcs || []).join(', ')], ['Documents', (ns.docs || []).map(function (d) { return d.n || d; }).join(', ')]]); }
      else if (k === 'openJob') { var j = CS.job(id); if (j) o = kv([['Order', j.id + ', ' + CS.jobDesc(j)], ['Customer', CS.cust(j.cust).name], ['Site', CS.jobSite(j).name + ', ' + CS.jobSite(j).pc], ['Partner', CS.sup(j.sup).name], ['Day', CS.fmtDay(j.day)], ['Price', money(j.sell) + ' + VAT'], ['Cost', money(j.cost)]]); }
      else if (k === 'openCust') { var c = CS.cust(id); if (c) { var ow = CS.S.invoices.filter(function (i) { return i.cust === c.id && i.status !== 'paid'; }).reduce(function (a, i) { return a + i.amount; }, 0), n30 = window.ECOV3 ? window.ECOV3.all().filter(function (x) { return x.cust === c.id && x.off <= 0 && x.off > -30; }) : [];
        o = kv([['Customer', c.name + ', ' + c.type], ['Contact', c.contact + ', ' + c.phone], ['Terms', c.terms], ['Credit limit', c.limit ? money(c.limit) : 'Card on order'], ['Owed now', money(ow)], ['Last 30 days', n30.length + ' orders, ' + money(n30.reduce(function (a, x) { return a + x.sell; }, 0))]]); } }
      else if (k === 'openSup') { var su = CS.sup(id); if (su) o = kv([['Partner', su.name + ', ' + su.base], ['Contact', su.contact + ', ' + su.phone], ['Services', su.services.map(function (v) { return CS.svc(v).short; }).join(', ')], ['On time', su.onTime + '%'], ['Transfer notes back', su.wtn + '%'], ['Carrier licence', su.cbdu]]); }
      else if (k === 'go' && id === 'credit') { var inv = (r.nums.filter(function (n) { return n[0] === 'Invoice'; })[0] || [])[1], iv = inv && CS.S.invoices.filter(function (i) { return i.id === inv; })[0]; if (iv) o = kv([['Invoice', iv.id], ['Customer', CS.cust(iv.cust).name], ['Amount', money(iv.amount)], ['Status', iv.status === 'paid' ? 'Paid' : 'Not paid yet']]); }
      return o;
    }
    A.rvSee = function (el) {
      var r = R().filter(function (x) { return x.id === el.dataset.id; })[0]; if (!r) return;
      var done = r.st !== 'waiting', ctx = rvContext(r);
      document.getElementById('layer').innerHTML = '<div class="scrim" data-act="close"></div><div class="modal rv-see" role="dialog" aria-label="' + h(r.title) + '"><div class="mhd"><h2>' + ic('eye') + h(r.title) + '</h2><button class="iconbtn" data-act="close" aria-label="Close">' + ic('x') + '</button></div><div class="mbd">' +
        '<div class="rv-h"><span class="tag">' + h(r.kind) + '</span><small>From ' + h(NAMES[r.from] || r.from) + ' · ' + ago(r.at) + '</small>' + (done ? '<span class="tag ' + (r.st === 'approved' ? 'ok' : 'bad') + '">' + (r.st === 'approved' ? 'Approved' : 'Declined') + '</span>' : '') + '</div>' +
        '<p class="rv-w"><b>' + h(NAMES[r.from] || r.from) + ' says:</b> ' + h(r.why) + '</p><div class="rv-n">' + r.nums.map(function (n) { return '<span><small>' + h(n[0]) + '</small><b>' + h(n[1]) + '</b></span>'; }).join('') + '</div>' +
        (ctx ? '<h3 class="rv-sh">The detail</h3>' + ctx : '') +
        (r.notes.length ? '<h3 class="rv-sh">Comments</h3><div class="rv-c">' + r.notes.map(function (n) { return '<p><b>' + h(NAMES[n[0]] || n[0]) + ':</b> ' + h(n[1]) + '</p>'; }).join('') + '</div>' : '') +
        (!done && isMD() ? '<div class="field" style="margin-top:12px"><label for="rvTxt">Comment to ' + h(NAMES[r.from] || r.from) + ' (optional)</label><textarea id="rvTxt" rows="2"></textarea></div>' : '') + '</div>' +
        '<div class="mft"><button class="btn ghost" data-act="rvOpen" data-id="' + r.id + '">' + ic('arrow-right') + 'Open the page</button><span class="sp"></span>' +
        (!done && isMD() ? '<button class="btn" data-act="rvDo" data-id="' + r.id + '" data-v="declined">' + ic('x') + 'Decline</button><button class="btn pri" data-act="rvDo" data-id="' + r.id + '" data-v="approved">' + ic('check') + 'Approve</button>' : '<button class="btn pri" data-act="close">Close</button>') + '</div></div>';
    };
    function log(r, what) { (CS.S.reviewLog = CS.S.reviewLog || []).unshift({ at: Date.now(), who: window.ECOSTAFF.as(), what: what, title: r.title }); }
    /* Send to Ben for review, from an order, a quote, a partner or a customer */
    function sendBtn(kind, ref, title) { return '<button class="btn" data-act="rvAsk" data-k="' + h(kind) + '" data-ref="' + h(ref.join('|')) + '" data-t="' + h(title) + '">' + ic('send') + (isMD() ? 'Add to my review list' : 'Send to Ben for review') + '</button>'; }
    function addToDrawer(btn) { var f = document.querySelector('#layer .drawer .dft, #layer .drawer .foot, #layer .drawer footer'); var d = document.querySelector('#layer .drawer'); if (!d || d.querySelector('[data-act="rvAsk"]')) return; if (f) f.insertAdjacentHTML('afterbegin', btn); else { var b = d.querySelector('.dbd'); if (b) b.insertAdjacentHTML('beforeend', '<div class="rv-send">' + btn + '</div>'); } }
    /* no Send to Ben on a skip or grab order: Ben oversees, he doesn't book (run-through 7 Dec, item 23) */
    [['openQuote', 'Quote', function (id) { var q = CS.S.quotes.filter(function (x) { return x.id === id; })[0]; return q ? [['go', 'quotes'], q.id + ', ' + q.desc] : null; }],
     ['openSup', 'Partner', function (id) { var s = CS.sup(id); return s ? [['openSup', id], s.name] : null; }],
     ['openCust', 'Customer', function (id) { var c = CS.cust(id); return c ? [['openCust', id], c.name] : null; }]].forEach(function (x) {
      var f = A[x[0]]; if (!f) return;
      A[x[0]] = function (el) { var out = f.apply(this, arguments); try { var r = x[2](el.dataset.id); if (r && !isMD()) addToDrawer(sendBtn(x[1], r[0], r[1])); } catch (e) {}   /* Ben never sends to himself (Jack, 7 Dec) */ return out; };
    });
    A.rvAsk = function (el) {
      var KINDS = ['Sign off', 'Discount request', 'New partner to approve', 'Credit limit rise', 'Refund or credit', 'Complaint', 'Something else'];
      ui.rvPend = { kind: el.dataset.k, ref: el.dataset.ref.split('|'), title: el.dataset.t, pick: el.dataset.k === 'Partner' ? 'New partner to approve' : el.dataset.k === 'Customer' ? 'Credit limit rise' : 'Sign off' };
      document.getElementById('layer').innerHTML = '<div class="scrim" data-act="close"></div><div class="modal" role="dialog" aria-label="Send to Ben for review"><div class="mhd"><h2>' + ic('send') + 'Send to Ben for review</h2><button class="iconbtn" data-act="close" aria-label="Close">' + ic('x') + '</button></div><div class="mbd">' +
        '<p style="margin:0 0 10px;font-size:13.5px"><b>' + h(el.dataset.t) + '</b></p><div class="field"><label>What it is</label><div class="chips">' + KINDS.map(function (x) { return '<button class="pk' + (x === ui.rvPend.pick ? ' on' : '') + '" data-act="rvKind" data-v="' + h(x) + '">' + h(x) + '</button>'; }).join('') + '</div></div>' +
        '<div class="field"><label for="rvWhy">Why, in a line</label><input id="rvWhy" placeholder="Customer wants 5% off for a 3 month booking"></div><small class="muted">Ben gets a short card with this and the numbers, on his phone too. You get his answer back.</small></div>' +
        '<div class="mft"><button class="btn" data-act="close">Cancel</button><button class="btn pri" data-act="rvGo">' + ic('send') + 'Send to Ben</button></div></div>';
    };
    A.rvKind = function (el) { ui.rvPend.pick = el.dataset.v; [].forEach.call(document.querySelectorAll('[data-act="rvKind"]'), function (b) { b.classList.toggle('on', b === el); }); };
    A.rvGo = function () {
      var p = ui.rvPend, why = (document.getElementById('rvWhy') || {}).value || ''; if (!p) return; if (!why.trim()) { toast('Say why in a line', 'alert'); return; }
      var from = isMD() ? 'tyler' : window.ECOSTAFF.as(), nums = [];
      if (p.ref[0] === 'openJob') { var j = CS.job(p.ref[1]); if (j) nums = [['Price', money(j.sell)], ['Margin', pct(j.sell - j.cost, j.sell) + '%'], ['Partner', CS.sup(j.sup).name]]; }
      if (p.ref[0] === 'openCust') { var c = CS.cust(p.ref[1]), ow = CS.S.invoices.filter(function (i) { return i.cust === c.id && i.status !== 'paid'; }).reduce(function (a, i) { return a + i.amount; }, 0); nums = [['Limit', c.limit ? money(c.limit) : 'Card'], ['Owed now', money(ow)]]; }
      if (p.ref[0] === 'openSup') { var s = CS.sup(p.ref[1]); nums = [['On time', s.onTime + '%'], ['Jobs', s.jobs]]; }
      var r = { id: 'rv' + Date.now().toString(36), kind: p.pick, from: from, at: Date.now(), title: p.title, why: why.trim(), nums: nums.length ? nums : [['From', p.kind]], ref: p.ref, st: 'waiting', notes: [] };
      R().unshift(r); log(r, 'Sent to Ben'); CS.save(); A.close(); UI.render();
      toast('Sent to Ben. It\'s on his review list and his phone. You\'ll get his answer here.', 'send');
    };

    /* the review page: Ben sees what's waiting for him, staff see what they've sent and the answers */
    (function () {
      var L = UI.VIEWS; if (L.some(function (x) { return x.k === 'review'; })) return;
      L.splice(1, 0, { k: 'review', g: 'Work', n: 'For review', ic: 'check', sub: 'Things the team has sent up for a yes or no' });
      window.ECONAV.arrange();
    })();
    UI.V.review = function () {
      var all = R(), me = window.ECOSTAFF.as(), mine = isMD() ? all : all.filter(function (r) { return r.from === me; });
      var w = mine.filter(function (r) { return r.st === 'waiting'; }), d = mine.filter(function (r) { return r.st !== 'waiting'; });
      return '<div class="pf-hd"><div><h2>' + ic('check') + (isMD() ? 'For your review' : 'Sent to Ben') + '</h2><small>' + (isMD() ? 'Anything the team wants a yes or no on: big quotes, discounts, new partners, credit limits, refunds, complaints. Approve, decline or comment. They get the answer straight back, and it\'s all kept.' : 'What you\'ve sent Ben, and his answers.') + '</small></div></div>' +
        '<div class="rv-grid">' + (w.length ? w.map(function (r) { return rvCard(r); }).join('') : '<div class="card empty">' + ic('circle-check') + 'Nothing waiting.</div>') + '</div>' +
        (d.length ? '<div class="pf-sub" style="margin:16px 0 8px">' + ic('list') + 'Answered</div><div class="rv-grid">' + d.map(function (r) { return rvCard(r); }).join('') + '</div>' : '');
    };

    /* ---------- the control room ---------- */
    var home = UI.V.home;
    UI.V.home = function () {
      if (!isMD()) return home.apply(this, arguments);
      var F = figures(), cur = F.cur, prev = F.prev, dr = prev ? cur.s.rev - prev.st.rev : 0, mp = pct(cur.s.margin, cur.s.rev), pmp = prev ? pct(prev.st.margin, prev.st.rev) : 0;
      var hr = new Date().getHours(), greet = hr < 12 ? 'Good morning' : hr < 18 ? 'Good afternoon' : 'Good evening', now = CS.dayDate(0), waiting = R().filter(function (r) { return r.st === 'waiting'; });
      var toT = Math.min(100, Math.round(F.f.est / F.target * 100)), soFar = Math.min(100, Math.round(cur.s.rev / F.target * 100));
      function card(t, icn, body, act, cls) { return '<section class="card md-c ' + (cls || '') + '"><div class="md-ch"><h3>' + ic(icn) + h(t) + '</h3>' + (act ? '<button class="md-l" ' + act[0] + '>' + h(act[1]) + ic('chevron-right') + '</button>' : '') + '</div>' + body + '</section>'; }
      function row(a, b, c, cls, act) { return '<div class="md-r' + (cls ? ' ' + cls : '') + '"' + (act ? ' ' + act + ' role="button" tabindex="0"' : '') + '><span>' + a + '</span><b>' + b + '</b>' + (c != null ? '<em>' + c + '</em>' : '') + '</div>'; }
      var ex = exceptions(F);
      var d30 = F.r30.rev - F.p30.rev, dp = F.p30.rev ? Math.round(d30 / F.p30.rev * 1000) / 10 : 0, m30 = pct(F.r30.m, F.r30.rev), pm30 = pct(F.p30.m, F.p30.rev);
      var toT2 = Math.min(100, Math.round(F.monthEst / F.target * 100)), soFar2 = Math.min(100, Math.round(cur.s.rev / F.target * 100));
      var money1 = '<section class="md-hero"><div class="md-hl"><small class="md-k">Last 30 days</small><b class="md-big">' + money(F.r30.rev) + '</b><span class="md-d ' + (d30 >= 0 ? 'up' : 'down') + '">' + (d30 >= 0 ? '&#9650; ' : '&#9660; ') + money(Math.abs(d30)) + ' (' + Math.abs(dp) + '%) on the 30 days before</span>' +
        '<div class="md-tg"><div class="md-bar"><i class="so" style="width:' + soFar2 + '%"></i><i class="fc" style="width:' + toT2 + '%"></i></div><small>' + h(cur.long) + ': ' + money(cur.s.rev) + ' so far · month end at the current pace <b>' + money(F.monthEst) + '</b> against a target of ' + money(F.target) + ' (' + toT2 + '%)</small></div></div>' +
        '<div class="md-hs"><div><small>Gross profit, 30 days</small><b>' + money(F.r30.m) + '</b><em>' + m30 + '% · ' + (m30 >= pm30 ? '&#9650; ' : '&#9660; ') + Math.abs(Math.round((m30 - pm30) * 10) / 10) + ' pts</em></div>' +
        '<div><small>Money in, 30 days</small><b>' + money(F.paid30) + '</b><em>' + money(F.owed) + ' owed</em></div><div><small>Overdue</small><b class="' + (F.overdue ? 'warn' : '') + '">' + money(F.overdue) + '</b><em>' + F.late + ' customer' + (F.late === 1 ? '' : 's') + ' late</em></div>' +
        '<div><small>For your review</small><b>' + waiting.length + '</b><em><button class="md-ln" data-act="go" data-v="review">Open the list</button></em></div></div></section>';
      var exc = '<section class="card md-ex"><div class="md-ch"><h3>' + ic('alert') + 'Exceptions only</h3><small>Everything else is on track</small></div>' + ex.map(function (e) { return '<div class="md-e">' + ic(e.ic) + '<span>' + h(e.t) + '</span><button class="md-l" ' + e.act + '>See why' + ic('chevron-right') + '</button></div>'; }).join('') + '</section>';
      var rv = card('For your review', 'check', waiting.slice(0, 3).map(function (r) { return '<div class="md-rv" data-act="rvSee" data-id="' + r.id + '" role="button" tabindex="0"><span class="tag">' + h(r.kind) + '</span><b>' + h(r.title) + '</b><small>From ' + h(NAMES[r.from]) + ' · ' + h(r.nums.map(function (n) { return n[0] + ' ' + n[1]; }).slice(0, 2).join(' · ')) + '</small></div>'; }).join('') || '<div class="empty">Nothing waiting</div>', ['data-act="go" data-v="review"', waiting.length + ' waiting']);
      var cash = card('Cash', 'pound', row('Money in this month', money(F.paid)) + row('Owed to you', money(F.owed)) + row('Overdue', money(F.overdue), null, F.overdue ? 'bad' : '') + '<div class="md-sub">Biggest debtors</div>' + F.debtors.map(function (d) { return row(h(d.c.name), money(d.owed), d.over ? money(d.over) + ' late' : 'not due', d.over ? 'bad' : '', 'data-act="openCust" data-id="' + d.c.id + '"'); }).join(''), ['data-act="go" data-v="credit"', 'Credit control']);
      var cust = card('Customers', 'users', '<div class="md-pill">Top 10 = <b>' + Math.round(F.top10 / (F.totM || 1) * 100) + '%</b> of gross profit over 90 days · top 3 = <b>' + Math.round(F.top3 / (F.totM || 1) * 100) + '%</b> · ' + F.cl.length + ' customers ordered</div>' + F.cl.slice(0, 10).map(function (r, i) { return row((i + 1) + '. ' + h(r.c.name), k(r.m), r.n + ' orders', '', 'data-act="openCust" data-id="' + r.id + '"'); }).join('') +
        (F.churn.length ? '<div class="md-sub">Ordering less than usual</div>' + F.churn.slice(0, 2).map(function (r) { return row(h(r.c.name), Math.round(r.drop) + '%', r.r21 + ' orders in 3 weeks, usually ' + Math.round(r.pace), 'bad', 'data-act="openCust" data-id="' + r.id + '"'); }).join('') : '') +
        '<div class="md-sub">New in the last 30 days</div>' + (F.fresh.length ? F.fresh.map(function (l) { return row(h(l.company), 'New', h(l.area)); }).join('') : row('None yet', '')), ['data-act="go" data-v="customers"', 'All customers']);
      var part = card('Partners', 'truck', row('Network on time', F.onTime + '%') + row('Failures this month', F.fails, null, F.fails > 5 ? 'bad' : '') + '<div class="md-sub">Worst three</div>' + F.worst.map(function (s) { return row(h(s.name), s.onTime + '%', 'on time', s.onTime < 80 ? 'bad' : '', 'data-act="openSup" data-id="' + s.id + '"'); }).join('') +
        '<div class="md-sub">No partner yet</div>' + GAPS.map(function (g) { return row(g[0] + ', ' + g[1], g[2] + ' enquir' + (g[2] === 1 ? 'y' : 'ies'), '<button class="md-ln" data-act="mdGap" data-v="' + g[0] + '">Find one</button>'); }).join(''), ['data-act="go" data-v="suppliers"', 'Partners']);
      var growth = card('Growth', 'trending-up', '<div class="md-sub" style="margin-top:0">By service, last 4 weeks against the 4 before</div>' + F.svc.map(function (x) { return row(h(x.n), k(x.rev), arrow(x.d)); }).join('') + '<div class="md-sub">By region, same weeks</div>' + F.reg.map(function (x) { return row(h(x.n), k(x.rev), arrow(x.d)); }).join(''), ['data-act="go" data-v="trends"', 'Trends']);
      var team = card('Team', 'target', F.team.list.map(function (r, i) { return row((i === 0 ? '&#9733; ' : '') + h(r.p.n), money(r.profit), 'profit, ' + r.orders + ' orders', r.profit < 0 ? 'bad' : ''); }).join(''), ['data-act="go" data-v="profit"', 'Profit per person']);
      var sales = card('Sales', 'file-text', row('Pipeline', money(F.pipe) + ' a month', CS.S.leads.filter(function (l) { return l.stage !== 'won'; }).length + ' leads') + row('Quote win rate', F.win + '%') + row('Quotes waiting', F.quotes.length, money(F.quotes.reduce(function (a, q) { return a + q.sell; }, 0))) + '<div class="md-sub">Big quotes waiting</div>' + F.big.map(function (q) { var c = q.cust ? CS.cust(q.cust) : null; return row(h(q.id + (c ? ', ' + c.name : '')), money(q.sell), h(q.desc)); }).join(''), ['data-act="go" data-v="sales"', 'Sales']);
      return '<div class="md-head"><div><small class="xh2-date">' + h(now.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' })) + '</small><h2 id="greet">' + greet + ', Ben</h2><span class="md-sub2">The whole business on one screen. Only what needs you is in red.</span></div><div class="md-acts"><button class="btn hide-sm" data-act="phone" id="mdPhone">' + ic('phone') + 'On your phone</button><button class="btn" data-act="mdBrief">' + ic('mail') + 'Monday brief</button><button class="btn" data-act="stSwitch">' + ic('users') + 'What the team sees</button></div></div>' +
        (window.ECOCOVER.strip ? window.ECOCOVER.strip(false) : '') + money1 + '<div class="md-top">' + exc + rv + '</div><div class="md-grid">' + cash + cust + part + growth + team + sales + '</div>';
    };
    A.mdGap = function (el) { var pc = (el && el.dataset && el.dataset.v) || 'GU22'; ui.wf = null; ui.find = { pc: pc, svc: 'skip', size: 8, sort: 'best' }; A.go({ dataset: { v: 'find' } }); };
    A.mdBrief = function () {
      var F = figures(), prev7 = V3.all().filter(function (o) { return o.off < 0 && o.off >= -7; }), s = sum(prev7), best = F.cl[0], w = F.worst[0];
      var lines = ['Last week: ' + money(s.rev) + ' from ' + s.n + ' orders, ' + pct(s.m, s.rev) + '% margin.', 'Cash: ' + money(F.overdue) + ' overdue across ' + F.debtors.filter(function (d) { return d.over; }).length + ' customers. Biggest: ' + (F.debtors[0] ? F.debtors[0].c.name + ', ' + money(F.debtors[0].owed) : 'none') + '.', 'Best customer: ' + (best ? best.c.name + ', ' + k(best.m) + ' margin in 90 days' : 'none') + '. Watch: ' + (F.churn[0] ? F.churn[0].c.name + ', ordering less' : 'nobody slipping') + '.', 'Partners: ' + F.onTime + '% on time. ' + (w ? w.name + ' is the weakest at ' + w.onTime + '%.' : ''), 'This week: ' + R().filter(function (r) { return r.st === 'waiting'; }).length + ' things for your review, and a forecast of ' + money(F.f.est) + ' for ' + F.cur.long + '.'];
      document.getElementById('layer').innerHTML = '<div class="scrim" data-act="close"></div><div class="modal wide" role="dialog" aria-label="Monday brief"><div class="mhd"><h2>' + ic('mail') + 'Monday brief</h2><button class="iconbtn" data-act="close" aria-label="Close">' + ic('x') + '</button></div><div class="mbd"><div class="md-mail"><small>From: Eco-Cycle · To: Ben · Every Monday, 7am</small><b>Last week in five lines</b><ol>' + lines.map(function (l) { return '<li>' + h(l) + '</li>'; }).join('') + '</ol><small>Open the control room for the detail.</small></div><small class="muted">Goes by email every Monday at the time Ben picks.</small></div><div class="mft"><button class="btn pri" data-act="close">Done</button></div></div>';
    };

    /* ---------- Connected systems ---------- */
    var SYS = [
      ['Salesforce', 'Your order system now', 'Keep what\'s worth keeping. We connect to it through its API, if your Salesforce edition and partner allow it, and either bring the data across (customers, sites, orders, prices) or run alongside it while you decide.', ['Bring the data across', 'Run alongside']],
      ['Xero or Sage', 'Your accounts', 'Invoices, credit notes and payments go across as they happen, so the books and the system always agree.', ['Connect']],
      ['Microsoft 365 or Google', 'Email and calendars', 'Each person\'s inbox and calendar linked with their own sign-in. Emails land in the one inbox; meetings show on their day.', ['Connect']],
      ['WhatsApp Business', 'Your business number', 'Customers and partners on WhatsApp, in the same inbox. Needs your number approved by Meta, which we do with you.', ['Connect']]
    ];
    var conn = UI.V.connections;
    if (conn) UI.V.connections = function () {
      return '<section class="card cs-card"><div class="md-ch"><h3>' + ic('link') + 'Your systems</h3><small>Keep what\'s worth keeping. We plug into it, or take over from it.</small></div><div class="cs-grid">' + SYS.map(function (s, i) {
        return '<div class="cs-s"><b>' + h(s[0]) + '</b><small>' + h(s[1]) + '</small><p>' + h(s[2]) + '</p><span class="tag">Not connected</span><div class="cs-b">' + s[3].map(function (b) { return '<button class="btn sm' + (b === s[3][0] ? ' pri' : '') + '" data-act="csGo" data-i="' + i + '" data-v="' + h(b) + '">' + h(b) + '</button>'; }).join('') + '</div></div>';
      }).join('') + '</div></section>' + conn.apply(this, arguments);
    };
    A.csGo = function (el) {
      var s = SYS[+el.dataset.i], sf = s[0] === 'Salesforce';
      var steps = sf ? (el.dataset.v === 'Run alongside' ? ['We check your Salesforce allows API access (edition and partner settings).', 'Orders and customers stay in step both ways while you run both.', 'You decide later what to keep, nothing is switched off.'] : ['We check your Salesforce allows API access (edition and partner settings).', 'Customers, sites, orders and prices are read across, you check a sample first.', 'Your history shows here from day one. Salesforce can stay on as long as you like.']) : ['You sign in with your own account.', 'You pick what it can see.', 'We test it with you before anything goes live.'];
      document.getElementById('layer').innerHTML = '<div class="scrim" data-act="close"></div><div class="modal" role="dialog" aria-label="' + h(s[0]) + '"><div class="mhd"><h2>' + ic('link') + h(s[0]) + ': ' + h(el.dataset.v.toLowerCase()) + '</h2><button class="iconbtn" data-act="close" aria-label="Close">' + ic('x') + '</button></div><div class="mbd"><ol class="cs-ol">' + steps.map(function (x) { return '<li>' + h(x) + '</li>'; }).join('') + '</ol><small class="muted">Done with you during the build.</small></div><div class="mft"><button class="btn pri" data-act="close">Got it</button></div></div>';
    };

    /* presenter guide */
    function addRuns(tries) {
      var G = window.ECOG; if (!(G && G.RUN)) { if ((tries || 0) < 60) setTimeout(function () { addRuns((tries || 0) + 1); }, 100); return; }
      G.RUN.mdHome = function () { try { A.close(); } catch (e) {} window.ECOSTAFF.set('ben', true); A.go({ dataset: { v: 'home' } }); };
      G.RUN.mdReview = function () { try { A.close(); } catch (e) {} window.ECOSTAFF.set('ben', true); A.go({ dataset: { v: 'review' } }); };
      G.RUN.mdBrief = function () { G.RUN.mdHome(); setTimeout(A.mdBrief, 100); };
      G.RUN.mdSystems = function () { try { A.close(); } catch (e) {} window.ECOSTAFF.set('ben', true); A.go({ dataset: { v: 'connections' } }); };
      G.RUN.mdTeamSees = function () { try { A.close(); } catch (e) {} window.ECOSTAFF.set('tyler', true); A.go({ dataset: { v: 'home' } }); };
      G.RUN.mdTylerSends = function () { G.RUN.mdTeamSees(); A.openCust({ dataset: { id: 'c6' } }); setTimeout(function () { var b = document.querySelector('#layer [data-act="rvAsk"]'); if (b) b.click(); var w = document.getElementById('rvWhy'); if (w) w.value = 'Ledsham want 45 day terms, not 30, for Kippax phase 3'; }, 150); };
      var dy = G.RUN.ecoDay; if (dy && !dy.__md) { G.RUN.ecoDay = function () { window.ECOSTAFF.set('ben', true); return dy.apply(this, arguments); }; G.RUN.ecoDay.__md = true; }
      G.acts = Object.keys(G.RUN);
    }
    addRuns(0);
    window.ECOMD = { figures: figures, exceptions: exceptions, reviews: R };
    if (ui.view === 'home') UI.render();
  }
  start(0);
})();
