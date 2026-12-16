/* The back office on autopilot (Ben's voice note, 9 Dec: "reduce man hours in the office").
   - Supplier inbox: one address (suppliers@eco-cyclewaste.co.uk) for every partner's price list and invoice.
   - Price lists are read into prices by postcode area and skip size, old against new, and Ben accepts them.
     Accepted prices go straight into the partner's price list, so every quote and order uses them.
   - Partner invoices are read line by line and matched to the order each line belongs to: the agreed price,
     the ticket weight against the allowance, and anything extra. Clean ones go to Xero as bills in one tap.
   - Customer invoices raise themselves when a job is complete, and statements go out on the 1st, with a pause switch.
   - Ben's Home leads with the office hours this saved this week. */
(function () {
  function start(tries) {
    var UI = window.ECOUI, CS = window.CS;
    if (!(UI && UI.V && UI.A && UI.VIEWS && CS && CS.S && window.ECONAV && window.ECOSTAFF && window.ECOROLES && window.ECOV3 && window.ECOV3.all)) { if ((tries || 0) < 300) setTimeout(function () { start((tries || 0) + 1); }, 50); return; }
    if (window.ECOSUPIN) return;
    var A = UI.A, ui = UI.ui, ic = window.ic || function () { return ''; };
    var ADDR = 'suppliers@eco-cyclewaste.co.uk';
    function h(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
    function money(n, p) { return (n < 0 ? '-' : '') + '£' + Math.abs(Number(n)).toLocaleString('en-GB', { minimumFractionDigits: p ? 2 : 0, maximumFractionDigits: p ? 2 : 0 }); }
    function toast(t, i) { var b = document.getElementById('toasts'); if (!b) return; var el = document.createElement('div'); el.className = 'toast'; el.innerHTML = ic(i || 'circle-check') + '<span>' + t + '</span>'; b.appendChild(el); setTimeout(function () { el.remove(); }, 5200); }
    function layer(title, body, foot, icon, cls) { document.getElementById('layer').innerHTML = '<div class="scrim" data-act="close"></div><div class="modal wide si-modal' + (cls ? ' ' + cls : '') + '" role="dialog" aria-label="' + h(title) + '"><div class="mhd"><h2>' + ic(icon || 'mail') + h(title) + '</h2><button class="iconbtn" data-act="close" aria-label="Close">' + ic('x') + '</button></div><div class="mbd">' + body + '</div><div class="mft">' + foot + '</div></div>'; }
    function shut() { try { A.close(); } catch (e) { var l = document.getElementById('layer'); if (l) l.innerHTML = ''; } }
    function dShort(off) { return CS.dayDate(off).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' }); }
    function hm() { var d = new Date(); return ('0' + d.getHours()).slice(-2) + ':' + ('0' + d.getMinutes()).slice(-2); }
    function ago(mins) { var d = new Date(Date.now() - mins * 60000); return ('0' + d.getHours()).slice(-2) + ':' + ('0' + d.getMinutes()).slice(-2); }
    function r1(n) { return Math.round(n * 10) / 10; }
    function me() { return window.ECOSTAFF.as(); }

    /* ---------- the partners' prices, as the system holds them ---------- */
    function skipPrice(su, area, size) { var b = (su.rates.skip || {})[size], z = su.zr && su.zr[area]; if (b == null) return null; return z && z[size] != null ? b + z[size] : b; }
    function setArea(su, r) { su.zr = su.zr || {}; su.zr[r.area] = su.zr[r.area] || {}; su.zr[r.area][r.size] = r.nw - su.rates.skip[r.size]; }
    var ALLOW = { 2: 0.6, 4: 1.2, 6: 1.8, 8: 2.5, 10: 3, 12: 3.5, 14: 4, 16: 4.5, 20: 6, 30: 7.5, 35: 8, 40: 9 };   /* tonnes included in the price, by skip size */
    var OVER_T = 55;   /* per tonne over the allowance */

    /* a price list, read: every area and size the partner prices, with the changes picked out */
    function priceList(supId, changes, sizes) {
      var su = CS.sup(supId), rows = [], same = 0;
      su.areas.forEach(function (a) {
        sizes.forEach(function (z) {
          var old = skipPrice(su, a, z); if (old == null) return;
          var d = changes[a + ':' + z];
          if (d) rows.push({ area: a, size: z, old: old, nw: old + d, ok: null }); else same++;
        });
      });
      return { rows: rows, same: same, eff: 'today' };
    }
    /* a partner's invoice for last week's work, read line by line and matched to the orders */
    function invoice(supId, ref, from, to, n, quirks) {
      var su = CS.sup(supId), L = window.ECOV3.all().filter(function (o) { return o.sup === supId && o.src === 'h' && o.off >= from && o.off <= to && o.status !== 'cancelled'; }).slice(0, n);
      if (!L.length) L = CS.S.jobs.filter(function (j) { return j.sup === supId; }).slice(0, n);
      var lines = L.map(function (o, i) {
        var q = (quirks || {})[i] || {}, t = r1(CS.tonnes(o) || 0), al = o.svc === 'skip' ? (ALLOW[o.size] || 3) : /grab|muck/.test(o.svc) ? 16 * (o.qty || 1) : Math.max(t, 0);
        var tk = q.t != null ? r1(al + q.t) : t, overT = Math.max(0, r1(tk - al));
        var billed = o.cost + (q.p || 0) + (overT ? Math.round(overT * OVER_T) : 0);
        return { po: o.id, day: o.off != null ? o.off : o.day, what: CS.jobDesc(o), agreed: o.cost, billed: billed, p: q.p || 0, t: tk, al: al, overT: overT, ex: q.ex || null };
      });
      return { ref: ref, lines: lines, due: 30 };
    }
    function invTotals(x) { var net = 0; x.lines.forEach(function (l) { net += l.billed + (l.ex ? l.ex[1] : 0); }); return { net: net, vat: Math.round(net * 20) / 100 }; }
    function flags(l) {
      var f = [];
      if (l.p) f.push(['price', money(l.p) + ' over the agreed ' + money(l.agreed)]);
      if (l.overT) f.push(['weight', 'Ticket ' + l.t + 't against ' + l.al + 't included, ' + money(Math.round(l.overT * OVER_T)) + ' overweight']);
      if (l.dup) f.push(['dup', 'Already billed on ' + h(l.dup) + ', paid once']);
      if (l.ex && !l.exd) f.push(['extra', h(l.ex[0]) + ', ' + money(l.ex[1]) + ', not on the order']);
      return f;
    }
    function invFlags(x) { return x.lines.reduce(function (a, l) { return a + flags(l).length; }, 0); }

    /* ---------- the inbox ---------- */
    var QUEUE = [
      function () { return { from: 's11', kind: 'price', subj: 'New price list', file: 'Dockrell-Skips-prices-Dec-2026.pdf', ft: 'PDF', body: 'Hi, our new prices attached, in from today. Any questions give me a ring. Thanks, Carl', pl: priceList('s11', { 'L:8': 10, 'L:12': 30, 'CH:6': -5, 'WA:16': 10 }, [4, 6, 8, 10, 12, 14, 16]) }; },
      function () { return { from: 's9', kind: 'inv', subj: 'Invoice TB-8841', file: 'Tamebridge-TB-8841.pdf', ft: 'PDF', body: 'Please find our invoice attached for last week. Regards, Accounts', inv: invoice('s9', 'TB-8841', -12, -6, 5, {}) }; },
      function () { return { from: 's10', kind: 'inv', subj: 'Invoice EC-30217', file: 'Edgecroft-EC-30217.csv', ft: 'CSV', body: 'Invoice attached as usual. Cheers, Shaun', inv: invoice('s10', 'EC-30217', -13, -6, 4, { 1: { t: 0.8 } }) }; }
    ];
    function seed() {
      var M = [
        { id: 'm1', from: 's1', kind: 'price', subj: 'New prices, in from today', file: 'Mersey-Valley-price-list-Dec-2026.csv', ft: 'CSV', day: 0, at: ago(168), body: 'Morning, new price list attached, in from today. Most stay the same, a few go up with the tip fees. Sarah', pl: priceList('s1', { 'WA:8': 10, 'WA:12': 15, 'L:6': 10, 'L:8': 15, 'PR:16': 10, 'WN:14': 10, 'CH:8': -6 }, [4, 6, 8, 10, 12, 14, 16]) },
        { id: 'm2', from: 's7', kind: 'inv', subj: 'Invoice RL-88519', file: 'Riverlight-RL-88519.pdf', ft: 'PDF', day: 0, at: ago(80), body: 'Invoice for the last two weeks attached. Thanks, Ray', inv: invoice('s7', 'RL-88519', -14, -5, 6, { 3: { ex: ['2 x mattresses', 30] } }) },
        { id: 'm3', from: 's14', kind: 'inv', subj: 'Invoice AS-20417', file: 'Aireside-AS-20417.pdf', ft: 'PDF', day: 0, at: ago(55), body: 'Please see attached. Kind regards, Aireside accounts', inv: invoice('s14', 'AS-20417', -12, -5, 7, {}) },
        { id: 'm4', from: 's15', kind: 'inv', subj: 'Invoice CG-1182', file: 'Calderway-CG-1182.pdf', ft: 'PDF', day: -1, at: '16:22', body: 'Attached. Ta, Dean', inv: invoice('s15', 'CG-1182', -13, -6, 4, { 0: { t: 0.9 }, 2: { p: 20 } }) },
        { id: 'm5', from: 's13', kind: 'price', subj: 'Price update for Stoke and Crewe', file: 'Brookvale-prices-Dec-2026.pdf', ft: 'PDF', day: -1, at: '11:47', body: 'Hi, updated prices attached for ST and CW, in from today. Gav', pl: priceList('s13', { 'ST:8': 10, 'ST:12': 10, 'CW:8': 10 }, [4, 6, 8, 10, 12, 14, 16]), st: 'done', by: 'Ben', doneAt: 'Mon 14:02' },
        { id: 'm6', from: 's3', kind: 'inv', subj: 'Invoice YW-6620', file: 'Yarebank-YW-6620.pdf', ft: 'PDF', day: -1, at: '10:31', body: 'Invoice attached, thank you', inv: invoice('s3', 'YW-6620', -14, -7, 5, {}), st: 'xero', by: 'Nicola', doneAt: 'Mon 10:40' }
      ];
      /* Jack, 16 Dec: "on the way" emails from suppliers land in the same inbox, are matched to the job and pushed to its account manager */
      var tj = CS.S.jobs.filter(function (j) { return j.day === 0 && j.status === 'confirmed' && /^(c1|c6|c10)$/.test(j.cust); })[0], sj = CS.S.jobs.filter(function (j) { return j.day === 0 && j.status === 'confirmed' && !/^(c1|c6|c10)$/.test(j.cust) && (!tj || j.id !== tj.id); })[0];
      if (tj) M.unshift({ id: 'm7', from: tj.sup, kind: 'otw', subj: 'On the way: ' + tj.id, file: '', ft: 'email', day: 0, at: ago(12), body: 'Morning, driver has just left the yard for ' + tj.id + ', ' + CS.jobSite(tj).pc + '. ' + (CS.sup(tj.sup) || {}).contact, job: tj.id, am: 'tyler' });
      if (sj) M.push({ id: 'm8', from: sj.sup, kind: 'otw', subj: 'On the way: ' + sj.id, file: '', ft: 'email', day: 0, at: ago(95), body: 'Driver on the way for ' + sj.id + '. ' + (CS.sup(sj.sup) || {}).contact, job: sj.id, am: 'sam', st: 'done', by: 'Sam', doneAt: 'today ' + ago(90) });
      M.forEach(function (m) { if (!m.st) m.st = 'new'; if (m.kind === 'price' && m.st === 'done') { m.pl.eff = 'Mon 7 Dec'; m.pl.rows.forEach(function (r) { r.ok = true; setArea(CS.sup(m.from), r); }); } });
      return { mails: M, q: 0, xero: [
        { sup: 'Yarebank Waste', ref: 'YW-6620', day: -1, due: 29, amt: 0, from: 'm6' },
        { sup: 'Northway Grab and Haulage', ref: 'NW-1175', day: -3, due: 27, amt: 2184 },
        { sup: 'Mersey Valley Skips', ref: 'MV-2290', day: -4, due: 26, amt: 1716 },
        { sup: 'Redgate Skip and Grab', ref: 'RG-4471', day: -6, due: 24, amt: 1482 }
      ], wk: { pl: 2, lines: 61, inv: 38, rep: 212 } };
    }
    function SI() {
      var s = CS.S.supin;
      if (s && s.mails && !cleaned) { cleaned = true; s.mails.forEach(function (m) { if (m.reading) m.reading = false; }); }
      if (!s || !s.mails) { s = CS.S.supin = seed(); var y = s.mails.filter(function (m) { return m.id === 'm6'; })[0]; if (y) { var t = invTotals(y.inv); s.xero[0].amt = Math.round((t.net + t.vat) * 100) / 100; } CS.save(); }
      return s;
    }
    var cleaned = false;
    function RU() { var s = SI(); if (!s.rules) { s.rules = { xero: true, price: true, pct: 5, otw: false }; CS.save(); } return s.rules; }
    function pctOf(r) { return Math.abs(r.nw - r.old) / r.old * 100; }
    /* a price list or invoice sent from the partner portal, or a photo of one that came in the post */
    function fromPartner(supId, kind, name, q, dl) {
      var su = CS.sup(supId), S0 = SI(), n = S0.mails.length + 1, T = (su.name.match(/\b[A-Z]/g) || ['X', 'X']).slice(0, 2).join('');
      if (kind === 'price') {
        var A0 = su.areas.slice(0, 4), ch = {}, D = dl || [10, 5, -5, 20];
        A0.forEach(function (a, i) { ch[a + ':' + [8, 6, 12, 8][i]] = D[i]; });
        return { from: supId, kind: 'price', subj: 'New price list', file: name || su.name.replace(/[^A-Za-z]+/g, '-') + '-prices.pdf', ft: 'PDF', body: 'New prices attached, in from today. ' + su.contact, pl: priceList(supId, ch, [4, 6, 8, 10, 12, 14, 16]) };
      }
      var ref = T + '-' + (40210 + n);
      return { from: supId, kind: 'inv', subj: 'Invoice ' + ref, file: name || ref + '.pdf', ft: 'PDF', body: 'Invoice attached. ' + su.contact, inv: invoice(supId, ref, -12, 0, 4, q || {}) };
    }
    function mail(id) { return SI().mails.filter(function (m) { return m.id === id; })[0]; }
    function status(m) {
      if (m.reading) return '<span class="tag si-rd">' + ic('sparkles') + 'Reading it</span>';
      if (m.kind === 'otw') return m.st === 'done' ? '<span class="tag ok">' + ic('check') + 'On the way, customer texted' + (m.by === 'Autopilot' ? ' by itself' : ' by ' + h(m.by || '')) + '</span>' : '<span class="tag bad">' + ic('truck') + 'With ' + h(AMN[m.am] || 'the account manager') + ' to mark on the way</span>';
      if (m.kind === 'price') {
        if (m.st === 'done') return m.pl.rows.some(function (r) { return r.ok; }) ? '<span class="tag ok">' + ic('check') + (m.by === 'Autopilot' ? 'Prices filed by themselves' : 'Prices updated') + '</span>' : '<span class="tag">' + ic('check') + 'Kept the old prices</span>';
        var n = m.pl.rows.filter(function (r) { return r.ok == null; }).length;
        return '<span class="tag bad si-act">' + n + ' price' + (n === 1 ? '' : 's') + ' changed, check them</span>';
      }
      if (m.st === 'xero') return '<span class="tag ok">' + ic('check') + (m.by === 'Autopilot' ? 'In Xero, by itself' : 'In Xero') + '</span>';
      if (m.st === 'queried') return '<span class="tag bad">' + ic('send') + 'Queried with them</span>';
      var f = invFlags(m.inv);
      return f ? '<span class="tag bad">' + ic('alert') + f + ' to look at</span>' : '<span class="tag ok si-clean">' + ic('circle-check') + 'Matched, ready for Xero</span>';
    }
    var AMN = { tyler: 'Tyler', sam: 'Sam', ben: 'Ben', ellie: 'Ellie' };
    function otwJob(m) { return CS.job(m.job); }
    function need(m) { if (m.reading) return false; if (m.kind === 'otw') return m.st !== 'done'; if (m.kind === 'price') return m.st !== 'done'; return m.st === 'queried' || (m.st === 'new' && invFlags(m.inv) > 0); }
    function what(m) {
      if (m.kind === 'otw') { var oj = otwJob(m), oc = oj && CS.cust(oj.cust); return 'Matched to ' + h(m.job) + (oc ? ', ' + h(oc.name) : '') + '. Sent to ' + h(AMN[m.am] || 'the account manager') + '\'s screen'; }
      if (m.kind === 'price') return 'Price list, ' + (m.pl.rows.length + m.pl.same) + ' prices read';
      var t = invTotals(m.inv); return 'Invoice ' + h(m.inv.ref) + ', ' + m.inv.lines.length + ' lines, ' + money(t.net + t.vat, true);
    }
    function waiting() { return SI().mails.filter(function (m) { return !m.reading && m.kind !== 'otw' && (m.kind === 'price' ? m.st !== 'done' : (m.st === 'new')); }); }

    var at = UI.VIEWS.map(function (v) { return v.k; }).indexOf('purchasing');
    UI.VIEWS.splice(at < 0 ? UI.VIEWS.length : at + 1, 0,
      { k: 'supin', g: 'Money', n: 'Supplier inbox', ic: 'mail', sub: 'Price lists and invoices from every partner, read and matched for you' },
      { k: 'autobill', g: 'Money', n: 'Invoices and statements', ic: 'receipt', sub: 'Invoices raise themselves when a job is done, statements go out on the 1st' });
    window.ECONAV.arrange();

    function rulesBar() {
      var R = RU();
      function sw(k, on, b, s) { return '<button class="si-rule' + (on ? ' on' : '') + '" data-act="siRule" data-k="' + k + '" aria-pressed="' + on + '"><span class="rl-tg"></span><span><b>' + b + '</b><small>' + s + '</small></span></button>'; }
      return '<section class="si-rules"><span class="si-rh">' + ic('sparkles') + '<b>With nobody touching it</b></span>' +
        sw('xero', R.xero, 'Clean invoices go to Xero by themselves', 'Only invoices with a line to look at wait for you') +
        sw('price', R.price, 'Small price changes go in by themselves', 'Within <span class="seg si-pct">' + [3, 5, 10].map(function (v) { return '<span role="button" tabindex="0" data-act="siRule" data-k="pct" data-v="' + v + '" class="' + (R.pct === v ? 'on' : '') + '">' + v + '%</span>'; }).join('') + '</span>, bigger ones wait for you') +
        sw('otw', !!R.otw, 'On the way emails mark the job and text the customer', R.otw ? 'By themselves, the moment the supplier emails' : 'Off: the account manager marks it by hand') +
        '<small class="si-who">' + ic('lock') + 'Invoices and statements come to Ben and Nicola only. Account managers and office staff never see them, only on the way messages for their own jobs.</small></section>';
    }
    function hero() {
      var w = waiting(), S0 = SI(), cl = S0.mails.filter(function (m) { return m.kind === 'inv' && m.st === 'new' && !m.reading && !invFlags(m.inv); }).length;
      return '<section class="si-hero"><div class="si-hl"><small>' + ic('mail') + 'One address for every partner</small><b class="si-addr">' + ADDR + '</b><span>Price lists and invoices land here. Each one is read the moment it arrives: prices by postcode and skip size, invoices line by line against the orders.</span></div>' +
        '<div class="si-hk"><div><b>' + w.length + '</b><span>waiting for you</span></div><div><b>' + cl + '</b><span>clean invoice' + (cl === 1 ? '' : 's') + ', one tap to Xero</span></div><div><b>' + S0.mails.filter(function (m) { return m.st === 'xero' || m.st === 'done'; }).length + '</b><span>done this week</span></div></div>' +
        '<div class="si-drop" id="siDrop"><button class="btn pri si-recv" data-act="siRecv">' + ic('mail') + 'Receive an email</button><button class="btn si-post" data-act="siPost">' + ic('eye') + 'Photo of a posted invoice</button><button class="btn si-post" data-act="siOtwRecv">' + ic('truck') + 'On the way email</button><small>or drop a price list or invoice here (PDF, CSV, Excel or a photo)</small></div></section>' + rulesBar();
    }
    UI.V.supin = function () {
      var tab = ui.siTab || 'in', S0 = SI();
      var L = S0.mails.slice().sort(function (a, b) { return (b.reading ? 1 : 0) - (a.reading ? 1 : 0) || b.day - a.day || (b.at < a.at ? -1 : 1); });
      var rows = L.map(function (m) {
        var su = CS.sup(m.from) || {};
        return '<button class="si-row' + (m.reading ? ' si-new' : need(m) ? ' si-need' : ' si-good') + (m.st === 'new' || (m.kind === 'price' && m.st !== 'done') ? ' si-open' : '') + '" data-act="siOpen" data-id="' + m.id + '"' + (m.reading ? ' disabled' : '') + '>' +
          '<span class="si-ico ' + (m.kind === 'price' ? 'p' : 'i') + '">' + ic(m.kind === 'price' ? 'list' : m.kind === 'otw' ? 'truck' : 'receipt') + '</span>' +
          '<span class="si-bd"><b>' + h(su.name) + '</b><span class="si-sj">' + h(m.subj) + '</span><small>' + (m.file ? ic('file-text') + h(m.file) + ' · ' : '') + (m.reading ? 'Reading the ' + m.ft + '...' : what(m)) + '</small></span>' +
          '<span class="si-rt"><small>' + (m.day === 0 ? 'Today' : dShort(m.day)) + ' ' + h(m.at) + '</small>' + status(m) + '</span></button>';
      }).join('');
      var tabs = '<div class="seg si-tabs" role="tablist">' + [['in', 'Inbox (' + S0.mails.length + ')'], ['xero', 'Xero, bills to pay (' + S0.xero.length + ')']].map(function (x) { return '<button data-act="siTab" data-v="' + x[0] + '" class="' + (tab === x[0] ? 'on' : '') + '">' + x[1] + '</button>'; }).join('') + '</div>';
      return hero() + '<section class="card si-card"><div class="hd">' + tabs + '<span class="sp"></span>' + (tab === 'in' ? '<button class="btn pri" data-act="siDoAll"' + (doable().n ? '' : ' disabled') + '>' + ic('bolt') + 'Do all actions</button>' : '') + '</div>' +
        (tab === 'in' ? '<div class="si-list">' + rows + '</div>' : xeroView()) + '</section>';
    };
    function xeroView() {
      var X = SI().xero, tot = X.reduce(function (a, x) { return a + x.amt; }, 0);
      return '<div class="si-xero"><div class="si-xh"><span class="si-xl">xero</span><b>Bills to pay</b><span class="muted">Awaiting payment, ' + money(tot, true) + '</span></div>' +
        '<div class="tw"><table class="t"><thead><tr><th>From</th><th>Reference</th><th class="hide-sm">Date</th><th>Due</th><th class="r">Amount</th><th>Status</th></tr></thead><tbody>' +
        X.map(function (x) { return '<tr' + (x.now ? ' class="si-just"' : '') + '><td><b>' + h(x.sup) + '</b></td><td>' + h(x.ref) + '</td><td class="hide-sm">' + dShort(x.day) + '</td><td>' + dShort(x.due) + '</td><td class="r num"><b>' + money(x.amt, true) + '</b></td><td><span class="tag">' + (x.now ? 'Just now, ' : '') + 'Awaiting payment</span></td></tr>'; }).join('') +
        '</tbody></table></div><p class="muted si-xp">Each bill is coded to 5000 Cost of sales, partner work, with the invoice PDF attached and the order numbers in the reference.</p></div>';
    }
    A.siTab = function (el) { ui.siTab = el.dataset.v; UI.render(); };
    /* Do all actions (Jack, 16 Dec): clean invoices to Xero, price lists accepted, on the way emails marked. Only what needs a decision is left. */
    function doable() {
      var M = SI().mails.filter(function (m) { return !m.reading; });
      var inv = M.filter(function (m) { return m.kind === 'inv' && m.st === 'new' && !invFlags(m.inv); }), pl = M.filter(function (m) { return m.kind === 'price' && m.st !== 'done'; }), ow = M.filter(function (m) { return m.kind === 'otw' && m.st !== 'done'; });
      return { inv: inv, pl: pl, ow: ow, n: inv.length + pl.length + ow.length };
    }
    A.siDoAll = function () {
      var d = doable(); if (!d.n) return;
      d.inv.forEach(function (m) { toXero(m); });
      d.pl.forEach(function (m) { m.pl.rows.forEach(function (r) { if (r.ok == null) r.ok = true; }); applyPrices(m); });
      d.ow.forEach(function (m) { otwDo(m, { ben: 'Ben', nicola: 'Nicola' }[me()] || 'Ben'); });
      CS.commit(); UI.render();
      var left = SI().mails.filter(need).length, bits = [];
      if (d.inv.length) bits.push(d.inv.length + ' clean invoice' + (d.inv.length === 1 ? '' : 's') + ' to Xero');
      if (d.pl.length) bits.push(d.pl.length + ' price list' + (d.pl.length === 1 ? '' : 's') + ' accepted');
      if (d.ow.length) bits.push(d.ow.length + ' job' + (d.ow.length === 1 ? '' : 's') + ' marked on the way and the customer texted');
      toast('<b>All done: ' + bits.join(', ') + '.</b> ' + (left ? left + ' left that need' + (left === 1 ? 's' : '') + ' a decision.' : 'Nothing left.'), 'circle-check');
    };
    /* an on the way email: the job is marked on the way and the customer is texted. The supplier is never named to the customer. */
    function otwText(j) { var c = CS.cust(j.cust) || {}, s = CS.jobSite(j); return 'Hi ' + (c.first || 'there') + ', the driver is on the way to ' + ((s.name && s.name !== s.pc ? s.name + ', ' : '') + s.pc) + ' with your ' + CS.lcDesc(CS.jobDesc(j)) + '. Ref ' + j.id + '. Eco-Cycle Waste Management'; }
    function otwDo(m, by) {
      var j = otwJob(m); m.st = 'done'; m.by = by; m.doneAt = 'today ' + hm(); if (!j) return;
      j.liveSt = 'On the way'; j.liveStWas = j.status; CS.jobLog(j, 'On the way, from the supplier\'s email. Customer texted' + (by === 'Autopilot' ? ' by itself' : ' by ' + by));
      try { var th = CS.threadFor({ type: 'customer', id: j.cust }, 'wa'); CS.addMsg(th, 'out', otwText(j), { by: by }); th.done = true; th.unread = false; } catch (e) {}
      CS.feed(j.id + ' on the way, ' + (CS.cust(j.cust) || {}).name + ' texted', 'truck');
    }
    function otwList(am) { return SI().mails.filter(function (m) { return m.kind === 'otw' && (!am || m.am === am); }); }
    function openOtw(m) {
      var j = otwJob(m), c = j ? CS.cust(j.cust) : {}, done = m.st === 'done';
      layer((CS.sup(m.from) || {}).name + ', on the way', head(m) + '<div class="si-sum"><b>Matched to ' + h(m.job) + '</b>' + (j ? ', ' + h(CS.jobDesc(j)) + ' for ' + h(c.name) + ', ' + h(window.ECOV2.x.eta(j)) : '') + '. Sent to ' + h(AMN[m.am] || 'the account manager') + '\'s screen.</div>' +
        (j ? '<p class="muted" style="margin:10px 0 4px">The text to ' + h(c.first || c.contact) + '</p><div class="note">' + ic('message') + '<span>' + h(otwText(j)) + '</span></div>' : '') +
        (done ? '<div class="note nk-ok">' + ic('circle-check') + '<span><b>Job marked on the way and ' + h(c.first || 'the customer') + ' texted' + (m.by === 'Autopilot' ? ' by itself' : ' by ' + h(m.by || '')) + ', ' + h(m.doneAt || '') + '.</b></span></div>' : ''),
        '<button class="btn" data-act="close">Close</button><span class="sp"></span>' + (done ? '' : '<button class="btn pri si-big" data-act="siOtwGo" data-id="' + m.id + '">' + ic('truck') + 'Mark on the way and text ' + h(c.first || 'the customer') + '</button>'), 'truck');
    }
    A.siOtwGo = function (el) {
      var m = mail(el.dataset.id); if (!m || m.st === 'done') return; otwDo(m, AMN[me()] || { nicola: 'Nicola' }[me()] || 'Ben'); CS.commit(); shut(); UI.render();
      var j = otwJob(m), c = j ? CS.cust(j.cust) : {}; toast('<b>' + h(m.job) + ' marked on the way.</b> ' + h(c.first || 'The customer') + ' texted: the driver is on the way.', 'truck');
    };
    A.siOtwRecv = function () {
      var j = CS.S.jobs.filter(function (x) { return x.day === 0 && x.status === 'confirmed' && x.liveSt !== 'On the way' && !otwList().some(function (m) { return m.job === x.id; }); })[0]; if (!j) { toast('Every job today already has its on the way email.', 'truck'); return; }
      var c = CS.cust(j.cust) || {}, am = /^(c1|c6|c10|c11|c12)$/.test(j.cust) ? 'tyler' : (c.owner === 'sam' ? 'sam' : 'tyler');
      receive(null, { mail: { from: j.sup, kind: 'otw', subj: 'On the way: ' + j.id, file: '', ft: 'email', body: 'Driver has just left the yard for ' + j.id + ', ' + CS.jobSite(j).pc + '. ' + ((CS.sup(j.sup) || {}).contact || ''), job: j.id, am: am } });
    };

    /* a new email lands: it shows as being read, then what was found */
    function receive(name, o) {
      o = o || {};
      var S0 = SI(), m;
      if (o.mail) m = o.mail; else { m = QUEUE[S0.q % QUEUE.length](); S0.q++; }
      if (!o.mail && S0.q > QUEUE.length) { m = QUEUE[1 + (S0.q % 2)](); m.inv.ref = m.inv.ref.replace(/\d+$/, function (d) { return String(+d + S0.q); }); m.subj = 'Invoice ' + m.inv.ref; m.file = m.file.replace(/[A-Z]{2}-\d+/, m.inv.ref); }
      if (name) { m.file = name; m.ft = /\.csv$/i.test(name) ? 'CSV' : /\.xlsx?$/i.test(name) ? 'Excel' : /\.(jpe?g|png|heic)$/i.test(name) ? 'photo' : 'PDF'; }
      if (o.via) m.via = o.via;
      m.id = 'm' + Date.now().toString(36); m.day = 0; m.at = hm(); m.st = 'new'; m.reading = true;
      if (m.kind === 'inv') m.inv.lines.forEach(function (l) { S0.mails.some(function (o) { var hit = o.kind === 'inv' && o.from === m.from && o.inv.lines.some(function (x) { return x.po === l.po; }); if (hit) l.dup = o.inv.ref; return hit; }); if (l.dup) l.billed = l.agreed; });
      S0.mails.unshift(m); CS.save(); ui.siTab = 'in';
      if (o.quiet) UI.render(); else if (UI.ui.view !== 'supin') A.go({ dataset: { v: 'supin' } }); else UI.render();
      if (!o.quiet) toast((m.via === 'portal' ? 'Uploaded on the partner portal by ' : m.via === 'post' ? 'Photo of a posted letter from ' : 'New email to ' + ADDR + ' from ') + h(CS.sup(m.from).name) + '. Reading the ' + m.ft + '.', m.via === 'post' ? 'eye' : 'mail');
      var mid = m.id;
      setTimeout(function () {
        m = mail(mid) || m; m.reading = false;
        var su = CS.sup(m.from).name, R = RU(), msg;
        if (m.kind === 'otw') {
          if (R.otw) { otwDo(m, 'Autopilot'); CS.commit(); msg = '<b>' + h(su) + ' say the driver is on the way for ' + h(m.job) + '.</b> Job marked on the way and the customer texted, by itself.'; }
          else { CS.save(); msg = '<b>' + h(su) + ' say the driver is on the way for ' + h(m.job) + '.</b> Matched to the job and sent to ' + h(AMN[m.am] || 'the account manager') + '\'s screen to mark.'; }
          toast(msg, 'truck'); UI.render(); if (o.done) try { o.done(m); } catch (e) {} return;
        }
        if (m.kind === 'price') {
          var auto = 0, wait = 0;
          if (R.price) m.pl.rows.forEach(function (r) { if (r.ok == null && pctOf(r) <= R.pct) { r.ok = true; r.auto = true; auto++; } });
          wait = m.pl.rows.filter(function (r) { return r.ok == null; }).length;
          if (auto && !wait) { applyPrices(m, 'Autopilot'); msg = '<b>' + h(su) + '\'s price list read and filed.</b> ' + auto + ' new price' + (auto === 1 ? '' : 's') + ' in the postcode prices by themselves, all within ' + R.pct + '%.'; }
          else if (auto) { CS.save(); msg = '<b>' + h(su) + '\'s price list read.</b> ' + auto + ' change' + (auto === 1 ? '' : 's') + ' within ' + R.pct + '% went in by themselves. ' + wait + ' bigger one' + (wait === 1 ? ' waits' : 's wait') + ' for you.'; }
          else { CS.save(); msg = '<b>' + h(su) + '\'s price list read.</b> ' + m.pl.rows.length + ' prices changed, ' + m.pl.same + ' the same. Check them and accept.'; }
          toast(msg, 'sparkles');
        } else {
          var f = invFlags(m.inv);
          if (!f && R.xero) { var t = toXero(m, 'Autopilot'); CS.commit(); msg = '<b>' + h(su) + ' ' + h(m.inv.ref) + ' matched to ' + m.inv.lines.length + ' orders and sent to Xero by itself</b>, ' + money(t.net + t.vat, true) + '. Tickets and transfer notes filed to the customers\' portals.'; }
          else { CS.save(); msg = '<b>' + h(su) + ' ' + h(m.inv.ref) + ' matched to ' + m.inv.lines.length + ' orders.</b> ' + (f ? f + ' line' + (f === 1 ? '' : 's') + ' to look at.' : 'All clean, ready for Xero.'); }
          toast(msg, f ? 'alert' : 'circle-check');
        }
        UI.render(); if (o.done) try { o.done(m); } catch (e) {}
      }, o.fast ? 1600 : 2600);
      return m;
    }
    A.siRecv = function () { receive(null); };
    A.siPost = function () { var P0 = ['s3', 's9', 's14'], s0 = P0[(SI().posted = (SI().posted || 0) + 1) % P0.length]; receive('Photo of posted invoice.jpg', { mail: fromPartner(CS.sup(s0) ? s0 : 's3', 'inv'), via: 'post' }); };
    A.siRule = function (el) { var R = RU(), k = el.dataset.k; if (k === 'pct') R.pct = +el.dataset.v; else R[k] = !R[k]; if (k === 'otw' && R.otw) otwList().forEach(function (m) { if (m.st !== 'done') otwDo(m, 'Autopilot'); }); CS.save(); UI.render(); toast(k === 'otw' ? (R.otw ? 'On the way emails mark the job and text the customer by themselves.' : 'On the way emails go to the account manager to mark by hand.') : k === 'xero' ? (R.xero ? 'Clean invoices go to Xero by themselves.' : 'Clean invoices wait for one tap.') : k === 'price' ? (R.price ? 'Price changes within ' + R.pct + '% go in by themselves.' : 'Every price change waits for you.') : 'Changes within ' + R.pct + '% go in by themselves.', 'settings'); };
    document.addEventListener('dragover', function (e) { var d = e.target && e.target.closest && e.target.closest('#siDrop'); if (d || UI.ui.view === 'supin') e.preventDefault(); if (d) d.classList.add('on'); });
    document.addEventListener('dragleave', function (e) { var d = e.target && e.target.closest && e.target.closest('#siDrop'); if (d) d.classList.remove('on'); });
    document.addEventListener('drop', function (e) { var d = e.target && e.target.closest && e.target.closest('#siDrop'); if (!d && UI.ui.view !== 'supin') return; e.preventDefault(); if (d) d.classList.remove('on'); var f = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0]; receive(f ? f.name : null); });

    /* ---------- open one ---------- */
    A.siOpen = function (el) { var m = mail(el.dataset.id); if (!m || m.reading) return; if (m.kind === 'price') openPrice(m); else if (m.kind === 'otw') openOtw(m); else openInv(m); };
    function head(m) { var su = CS.sup(m.from) || {}; return '<div class="si-mh"><div><b>' + h(su.name) + '</b> <span class="muted">to ' + ADDR + ' · ' + (m.day === 0 ? 'today' : dShort(m.day)) + ' ' + h(m.at) + '</span><p>' + h(m.body) + '</p></div><span class="si-file">' + ic('file-text') + '<span><b>' + h(m.file) + '</b><small>' + m.ft + ', read by Eco-Cycle AI</small></span></span></div>'; }
    function openPrice(m) {
      var su = CS.sup(m.from), P = m.pl, done = m.st === 'done', open = P.rows.filter(function (r) { return r.ok == null; }).length;
      var body = head(m) + '<div class="si-sum"><b>' + (P.rows.length + P.same) + ' prices read</b> for ' + h(su.areas.join(', ')) + ' by skip size. <b class="si-up">' + P.rows.length + ' changed</b>, ' + P.same + ' the same. New prices ' + (P.eff === 'today' ? 'in from today' : 'from ' + h(P.eff)) + '.</div>' +
        '<div class="tw"><table class="t si-pt"><thead><tr><th>Postcode area</th><th>Skip</th><th class="r">Now</th><th class="r">New</th><th class="r">Change</th><th></th></tr></thead><tbody>' +
        P.rows.map(function (r, i) { var d = r.nw - r.old; return '<tr class="' + (r.ok === true ? 'si-ok' : r.ok === false ? 'si-no' : '') + '"><td><b>' + h(r.area) + '</b></td><td>' + r.size + ' yard</td><td class="r num">' + money(r.old) + '</td><td class="r num"><b>' + money(r.nw) + '</b></td><td class="r"><span class="si-d ' + (d > 0 ? 'up' : 'dn') + '">' + (d > 0 ? '+' : '') + money(d) + '</span></td><td class="r">' +
          (done || r.ok != null ? '<span class="tag ' + (r.ok === false ? '' : 'ok') + '">' + (r.ok === false ? 'Kept old price' : r.auto ? 'In by itself, ' + (Math.round(pctOf(r) * 10) / 10) + '%' : 'Accepted') + '</span>' : '<button class="btn sm" data-act="siPrRow" data-id="' + m.id + '" data-i="' + i + '" data-v="0">Keep old</button><button class="btn sm pri" data-act="siPrRow" data-id="' + m.id + '" data-i="' + i + '" data-v="1">' + ic('check') + 'Accept</button>') + '</td></tr>'; }).join('') +
        '</tbody></table></div>' + (done ? '<div class="note nk-ok">' + ic('circle-check') + '<span><b>Prices updated' + (m.by ? ' by ' + h(m.by) : '') + (m.doneAt ? ', ' + h(m.doneAt) : '') + '.</b> Every new quote and order with ' + h(su.name) + ' uses them.</span></div>' + cheapest(m) + guBox() : '');
      layer(su.name + ', price list', body, '<button class="btn" data-act="close">Close</button><span class="sp"></span>' + (done ? '' : '<button class="btn pri si-big" data-act="siPrAll" data-id="' + m.id + '">' + ic('check') + (open === P.rows.length ? 'Accept all ' + open + ' changes' : 'Accept the other ' + open) + '</button>'), 'list');
    }
    /* the postcode prices after the change: who is cheapest now for the first price that moved */
    function cheapest(m) {
      var r = (m.pl.rows.filter(function (x) { return x.ok; })[0]); if (!r) return '';
      var L = CS.lookup(r.area + '1 1AA', { svc: 'skip', size: r.size, qty: 1 }).filter(function (x) { return x.sup.rates && x.sup.rates.skip; }).sort(function (a, b) { return a.cost - b.cost; }).slice(0, 4);
      if (L.length < 2) return '';
      return '<div class="si-cheap"><b>' + ic('map-pin') + r.size + ' yard skips in ' + h(r.area) + ' now, cheapest first</b>' + L.map(function (x, i) { return '<span class="' + (x.sup.id === m.from ? 'me' : '') + '">' + (i === 0 ? '<em>Best price</em>' : '') + h(x.sup.name) + '<b>' + money(x.cost) + '</b></span>'; }).join('') + '<small>The quote screen picks from this list for every ' + h(r.area) + ' postcode.</small></div>';
    }
    /* Ben, 8 Dec: "it would take everyone's prices that would service the GU1 postcode, and say these are your suppliers,
       their prices, here's the one we'd like you to choose". Any postcode can be typed; GU has its own partners on file here. */
    var GUP = [['Wey Valley Skips', 265, 96], ['Hogsback Waste', 249, 81], ['Merrow Skip Hire', 279, 98], ['Downsway Haulage', 295, 92]];
    function guList(pc) {
      var out = String(pc || '').toUpperCase().replace(/[^A-Z0-9 ]/g, '').trim().split(' ')[0];
      if (!out) return { out: '', L: [] };
      if (/^GU\d/.test(out)) return { out: out, L: GUP.map(function (x) { return { name: x[0], cost: x[1], on: x[2] }; }) };
      var L = CS.lookup(out + ' 1AA', { svc: 'skip', size: 8, qty: 1 }).filter(function (x) { return x.sup.rates && x.sup.rates.skip; }).map(function (x) { return { name: x.sup.name, cost: x.cost, on: x.sup.onTime }; });
      return { out: out, L: L };
    }
    function guRes(pc) {
      var g = guList(pc), L = g.L.slice().sort(function (a, b) { return a.cost - b.cost; });
      if (!g.out) return '<p class="muted">Type a postcode.</p>';
      if (!L.length) return '<p class="muted">No partner on file covers ' + h(g.out) + ' yet.</p>';
      var good = L.filter(function (x) { return x.on >= 90; }), pick = good[0] || L[0], low = L[0];
      var why = pick === low ? 'Cheapest for ' + h(g.out) + ', and ' + pick.on + '% on time.' : money(pick.cost - low.cost) + ' more than the cheapest, but ' + pick.on + '% on time against ' + low.on + '%.';
      return '<div class="si-gul">' + L.map(function (x) { return '<div class="si-gur' + (x === pick ? ' pick' : '') + '"><b>' + h(x.name) + (x === pick ? ' <span class="tag ok">Our pick</span>' : '') + '</b><span>' + x.on + '% on time</span><b class="num">' + money(x.cost) + '</b></div>'; }).join('') + '</div>' +
        '<p class="si-guw">' + ic('circle-check') + '<span><b>Our pick: ' + h(pick.name) + '.</b> ' + why + '</span></p>';
    }
    function guBox() {
      return '<div class="si-gu" id="siGu"><div class="si-guh"><b>' + ic('map-pin') + 'Who covers GU1: your partners, their prices, our pick</b><label>Postcode <input id="siGuPc" value="GU1" autocomplete="off" aria-label="Postcode"></label></div>' +
        '<small class="muted">8 yard skip, partner price + VAT, from the price lists on file.</small><div id="siGuR">' + guRes('GU1') + '</div></div>';
    }
    document.addEventListener('input', function (e) { if (e.target && e.target.id === 'siGuPc') { var r = document.getElementById('siGuR'); if (r) r.innerHTML = guRes(e.target.value); } });
    function applyPrices(m, by) {
      var su = CS.sup(m.from); su.zr = su.zr || {};
      m.pl.rows.forEach(function (r) { if (r.ok) setArea(su, r); });
      var n = m.pl.rows.filter(function (r) { return r.ok; }).length;
      m.st = 'done'; m.by = by || { ben: 'Ben', nicola: 'Nicola', tyler: 'Tyler' }[me()] || 'Ben'; m.doneAt = 'today ' + hm();
      SI().wk.pl++;
      CS.feed(su.name + ' price list: ' + n + ' new price' + (n === 1 ? '' : 's') + ' in the price list', 'list'); CS.commit();
      return n;
    }
    A.siPrRow = function (el) {
      var m = mail(el.dataset.id); if (!m) return; var r = m.pl.rows[+el.dataset.i]; if (!r) return; r.ok = el.dataset.v === '1';
      if (m.pl.rows.every(function (x) { return x.ok != null; })) { var n = applyPrices(m); openPrice(m); UI.render(); toast('<b>' + h(CS.sup(m.from).name) + '\'s prices updated.</b> ' + n + ' new price' + (n === 1 ? '' : 's') + ' in use for quotes and orders.', 'check'); return; }
      CS.save(); openPrice(m);
    };
    A.siPrAll = function (el) {
      var m = mail(el.dataset.id); if (!m) return; m.pl.rows.forEach(function (r) { if (r.ok == null) r.ok = true; });
      var n = applyPrices(m), su = CS.sup(m.from), r0 = m.pl.rows.filter(function (r) { return r.ok; })[0];
      openPrice(m); UI.render();   /* stays open and ends on the postcode check */
      setTimeout(function () { var g = document.getElementById('siGu'); if (g) g.scrollIntoView({ block: 'center', behavior: 'smooth' }); }, 250);
      toast('<b>' + h(su.name) + '\'s prices updated.</b> ' + n + ' new price' + (n === 1 ? '' : 's') + (r0 ? ', so ' + (r0.size === 8 ? 'an ' : 'a ') + r0.size + ' yard skip in ' + r0.area + ' now costs ' + money(r0.nw) : '') + '. Every quote and order uses them.', 'check');
    };

    function openInv(m) {
      var su = CS.sup(m.from), X = m.inv, t = invTotals(X), f = invFlags(X), done = m.st === 'xero', q = m.st === 'queried';
      var body = head(m) + '<div class="si-sum"><b>' + X.lines.length + ' lines, each matched to its order.</b> Checked against the agreed price, the weight on the ticket against what the price includes, and anything extra. ' + (f ? '<b class="si-bad">' + f + ' to look at.</b>' : '<b class="si-good">All clean.</b>') + '</div>' +
        '<div class="tw"><table class="t si-it"><thead><tr><th>Their line</th><th>Our order</th><th class="r">Agreed</th><th class="r">Billed</th><th class="r hide-sm">Ticket</th><th>Check</th></tr></thead><tbody>' +
        X.lines.map(function (l) {
          var fl = flags(l);
          return '<tr class="' + (fl.length ? 'si-fl' : '') + '"><td>' + h(l.what) + '<small>' + dShort(l.day) + '</small></td><td><b>' + h(l.po) + '</b></td><td class="r num">' + money(l.agreed) + '</td><td class="r num"><b>' + money(l.billed + (l.ex ? l.ex[1] : 0)) + '</b></td><td class="r hide-sm">' + l.t + 't<small>' + l.al + 't included</small></td><td>' +
            (fl.length ? fl.map(function (x) { return '<span class="si-flag">' + ic('alert') + x[1] + '</span>'; }).join('') : l.exd ? '' : '<span class="si-okc">' + ic('circle-check') + 'Matches</span>') + (l.exd ? '<span class="si-okc">' + ic('circle-check') + h(EXD[l.exd](l, su)) + '</span>' : '') + '</td></tr>' +
            (l.ex && !l.exd && !done ? '<tr class="si-exr"><td colspan="6"><b>' + h(l.ex[0]) + ', ' + money(l.ex[1]) + ', not on the order.</b> What do you want to do?<span class="si-exb">' +
              [['proof', 'Ask supplier for proof, then recharge', 'eye'], ['recharge', 'Recharge the customer', 'check'], ['dismiss', 'Dismiss', 'x'], ['later', 'Deal with later', 'clock']].map(function (b, bi) { return '<button class="btn sm' + (bi === 0 ? ' pri' : '') + '" data-act="siEx" data-id="' + m.id + '" data-po="' + h(l.po) + '" data-v="' + b[0] + '">' + ic(b[2]) + b[1] + '</button>'; }).join('') + '</span></td></tr>' : '');
        }).join('') +
        '<tr class="si-tot"><td colspan="3">Net ' + money(t.net, true) + ' + VAT ' + money(t.vat, true) + '</td><td class="r num"><b>' + money(t.net + t.vat, true) + '</b></td><td class="hide-sm"></td><td></td></tr></tbody></table></div>' +
        (done ? '<div class="note nk-ok">' + ic('circle-check') + '<span><b>In Xero as a bill' + (m.by ? ', sent by ' + h(m.by) : '') + (m.doneAt ? ' ' + h(m.doneAt) : '') + '.</b> Due ' + dShort(X.due) + '.' + (m.split && m.split.length ? ' Tickets and transfer notes filed to ' + h(m.split.slice(0, 3).join(', ')) + (m.split.length > 3 ? ' and ' + (m.split.length - 3) + ' more' : '') + '\'s portal' + (m.split.length > 1 ? 's' : '') + '.' : '') + '</span></div>' : '') +
        (q ? '<div class="note">' + ic('send') + '<span><b>Queried with ' + h(su.name) + '.</b> ' + h(m.qtext || '') + '</span></div>' : '');
      var foot = '<button class="btn" data-act="close">Close</button><span class="sp"></span>';
      if (!done) foot += (f && !q ? '<button class="btn" data-act="siQuery" data-id="' + m.id + '">' + ic('send') + 'Query the ' + (f === 1 ? 'line' : f + ' lines') + ' with ' + h(su.name.split(' ')[0]) + '</button>' : '') +
        '<button class="btn pri si-big" data-act="siXero" data-id="' + m.id + '">' + ic('send') + (f && !q ? 'Approve anyway' : f ? 'Approve, query sorted' : 'Approve to Xero') + '</button>';
      layer(su.name + ', invoice ' + X.ref, body, foot, 'receipt');
    }
    /* an extra on an invoice line (Jack, 16 Dec): the choice is made on the line, and it leaves a note on the job */
    function exUp(l) { return Math.ceil(l.ex[1] * 1.25 / 5) * 5; }
    var EXD = {
      proof: function (l, su) { return 'Asked ' + (su.contact || 'the supplier') + ' for photos. The customer is recharged ' + money(exUp(l)) + ' when they arrive'; },
      recharge: function (l) { return 'Recharged to the customer, ' + money(exUp(l)) + ' on their invoice'; },
      dismiss: function () { return 'Extra dismissed, paid as billed'; },
      later: function () { return 'Left for later. Note on the job: invoice the customer separately'; }
    };
    A.siEx = function (el) {
      var m = mail(el.dataset.id); if (!m) return; var l = m.inv.lines.filter(function (x) { return x.po === el.dataset.po; })[0], v = el.dataset.v; if (!l || !l.ex || !EXD[v]) return;
      var su = CS.sup(m.from) || {}, o = window.ECOV3.find ? window.ECOV3.find(l.po) : null, j = CS.job(l.po), cu = CS.cust((j || o || {}).cust) || {}, S0 = SI(), who = { ben: 'Ben', nicola: 'Nicola' }[me()] || 'Ben';
      l.exd = v;
      var note = v === 'proof' ? 'Extra on ' + m.inv.ref + ': ' + l.ex[0] + ', ' + money(l.ex[1]) + '. ' + who + ' asked ' + su.name + ' for photos, then recharge the customer ' + money(exUp(l))
        : v === 'recharge' ? 'Extra on ' + m.inv.ref + ': ' + l.ex[0] + '. Recharged to the customer, ' + money(exUp(l)) + ' (' + who + ')'
        : v === 'dismiss' ? 'Extra on ' + m.inv.ref + ': ' + l.ex[0] + ', ' + money(l.ex[1]) + '. Dismissed by ' + who + ', paid as billed'
        : 'Invoice the customer separately: ' + l.ex[0] + ', ' + money(l.ex[1]) + ' on ' + m.inv.ref + ' (' + who + ')';
      S0.jobNotes = S0.jobNotes || {}; (S0.jobNotes[l.po] = S0.jobNotes[l.po] || []).push(note); if (j) CS.jobLog(j, note);
      if (v === 'proof') { try { var th = CS.threadFor({ type: 'supplier', id: m.from }, 'email'); CS.addMsg(th, 'out', 'Hi ' + (su.contact || '') + ', on ' + m.inv.ref + ' there is ' + l.ex[0] + ' (' + money(l.ex[1]) + ') against ' + l.po + ' that was not on the order. Can you send the photos so we can pass it on? Thanks, ' + who, { by: who }); th.done = true; th.unread = false; } catch (e) {} }
      if (v === 'recharge') { if (j) { j.sell += exUp(l); var iv = CS.S.invoices.filter(function (y) { return (y.jobs || []).indexOf(j.id) >= 0; })[0]; if (iv) iv.amount += exUp(l); } S0.recharged = (S0.recharged || 0) + exUp(l); }
      CS.feed(l.po + ': ' + EXD[v](l, su), 'receipt'); CS.commit(); openInv(m); UI.render();
      toast('<b>' + h(EXD[v](l, su)) + '.</b> ' + (cu.name ? h(cu.name) + ', ' : '') + h(l.po) + '. Note left on the job.', v === 'later' ? 'clock' : 'check');
    };
    function toXero(m, by) {
      var su = CS.sup(m.from), t = invTotals(m.inv), S0 = SI();
      m.st = 'xero'; m.by = by || { ben: 'Ben', nicola: 'Nicola', tyler: 'Tyler' }[me()] || 'Ben'; m.doneAt = 'today ' + hm();
      m.split = []; m.inv.lines.forEach(function (l) { var o = window.ECOV3.find ? window.ECOV3.find(l.po) : null, j = o || CS.job(l.po), c = j && CS.cust(j.cust); if (c && m.split.indexOf(c.name) < 0) m.split.push(c.name); });
      S0.xero.forEach(function (x) { x.now = false; });
      S0.xero.unshift({ sup: su.name, ref: m.inv.ref, day: 0, due: m.inv.due, amt: Math.round((t.net + t.vat) * 100) / 100, now: true });
      S0.wk.lines += m.inv.lines.length;
      CS.feed(su.name + ' ' + m.inv.ref + ' matched and sent to Xero as a bill, ' + money(t.net + t.vat, true), 'receipt');
      return t;
    }
    A.siXero = function (el) { var m = mail(el.dataset.id); if (!m) return; var t = toXero(m); CS.commit(); shut(); UI.render(); toast('<b>' + h(CS.sup(m.from).name) + ' ' + h(m.inv.ref) + ' is in Xero</b> as a bill to pay, ' + money(t.net + t.vat, true) + ', with the PDF attached.', 'send'); };
    A.siCleanAll = function () {
      var L = SI().mails.filter(function (m) { return m.kind === 'inv' && m.st === 'new' && !m.reading && !invFlags(m.inv); }); if (!L.length) return;
      var sum = 0; L.forEach(function (m) { var t = toXero(m); sum += t.net + t.vat; }); CS.commit(); UI.render();
      toast('<b>' + L.length + ' clean invoice' + (L.length === 1 ? '' : 's') + ' in Xero</b> as bills to pay, ' + money(sum, true) + '. Nobody typed a thing.', 'send');
    };
    A.siQuery = function (el) {
      var m = mail(el.dataset.id); if (!m) return; var su = CS.sup(m.from), fl = [];
      m.inv.lines.forEach(function (l) { flags(l).forEach(function (x) { fl.push(l.po + ': ' + x[1].replace(/<[^>]+>/g, '')); }); });
      var txt = 'Hi ' + su.contact + ', thanks for ' + m.inv.ref + '. Before we pay it, can you look at ' + (fl.length === 1 ? 'this line' : 'these lines') + ':\n' + fl.map(function (x) { return '- ' + x; }).join('\n') + '\nIf there is a ticket or a photo for it, send it over and we will sort it straight away. Thanks, ' + ({ ben: 'Ben', nicola: 'Nicola' }[me()] || 'Ben');
      ui.siQ = { id: m.id, txt: txt };
      layer('Query ' + m.inv.ref + ' with ' + su.name, '<p class="muted" style="margin-top:0">Written for you from the lines that did not match. Change anything you like.</p><textarea id="siQTxt" class="si-q" rows="8">' + h(txt) + '</textarea>',
        '<button class="btn" data-act="siOpen" data-id="' + m.id + '">Back</button><span class="sp"></span><button class="btn pri" data-act="siQueryGo" data-id="' + m.id + '">' + ic('send') + 'Send to ' + h(su.contact) + '</button>', 'send');
    };
    A.siQueryGo = function (el) {
      var m = mail(el.dataset.id); if (!m) return; var ta = document.getElementById('siQTxt'), su = CS.sup(m.from);
      m.st = 'queried'; m.qtext = 'Emailed ' + su.contact + ' at ' + hm() + '. The clean lines wait with it until they reply.'; m.qbody = ta ? ta.value : '';
      CS.feed('Queried ' + m.inv.ref + ' with ' + su.name, 'send'); CS.commit(); shut(); UI.render();
      toast('Query sent to ' + h(su.contact) + ' at ' + h(su.name) + '. Their reply comes back to this inbox.', 'send');
    };

    /* ---------- invoices and statements, on their own ---------- */
    function AB() { var s = CS.S.autobill; if (!s) { s = CS.S.autobill = { on: true, inv: true, stmt: true, log: [] }; CS.save(); } return s; }
    var base = {};
    function rebase() { base = {}; CS.S.jobs.forEach(function (j) { if (j.status === 'done') base[j.id] = 1; }); }
    rebase();
    var rs0 = CS.reset; CS.reset = function () { busy = true; try { return rs0.apply(this, arguments); } finally { busy = false; rebase(); } };
    function invoiced(j) { return CS.S.invoices.some(function (i) { return (i.jobs || []).indexOf(j.id) >= 0; }); }
    var busy = false, cm0 = CS.commit;
    CS.commit = function () {
      var r = cm0.apply(this, arguments);
      if (busy) return r;
      try {
        var B = AB(), L = CS.S.jobs.filter(function (j) { return j.status === 'done' && !base[j.id] && !invoiced(j) && j.sell > 0; });
        if (!(B.on && B.inv)) { L.forEach(function (j) { base[j.id] = 1; }); return r; }
        if (!L.length) return r;
        busy = true;
        L.forEach(function (j) {
          base[j.id] = 1; delete j.invLater;
          var c = CS.cust(j.cust) || {}, id = CS.nextId('inv', 'INV-'), cash = c.limit === 0;
          CS.S.invoices.unshift({ id: id, cust: j.cust, amount: j.sell, issued: 0, due: cash ? 0 : 30, status: cash ? 'paid' : 'unpaid', jobs: [j.id], auto: true });
          CS.jobLog(j, 'Invoiced on ' + id + ', raised and emailed by itself');
          B.log.unshift({ id: id, job: j.id, cust: j.cust, amt: j.sell, at: hm() });
          CS.feed(id + ' raised by itself for ' + j.id + ' and emailed to ' + (c.contact || c.name), 'receipt');
          setTimeout(function () { toast('<b>' + id + ' raised by itself</b> for ' + h(j.id) + (me() === 'tyler' ? '' : ', ' + money(j.sell) + ' + VAT') + ', and emailed to ' + h(c.contact || c.name) + '. Nobody touched it.', 'receipt'); }, 700);
        });
        cm0.call(CS);
      } catch (e) {} finally { busy = false; }
      return r;
    };
    function lastRun() { return CS.S.customers.filter(function (c) { return !/card/i.test(c.terms || '') && CS.aged && CS.aged(c.id).total > 0; }).length; }
    function nextFirst() { var d = CS.dayDate(0); return new Date(d.getFullYear(), d.getMonth() + 1, 1); }
    function stmtList() {
      var by = {}; CS.S.invoices.forEach(function (i) { if (i.status === 'paid') return; var b = by[i.cust] = by[i.cust] || { cust: i.cust, bal: 0, n: 0, over: 0 }; b.bal += i.amount; b.n++; if (i.due < 0) b.over += i.amount; });
      return Object.keys(by).map(function (k) { return by[k]; }).filter(function (b) { return CS.cust(b.cust); }).sort(function (a, b) { return b.bal - a.bal; });
    }
    function sw(key, on, label, small, big) { return '<label class="si-sw' + (big ? ' big' : '') + '"><input type="checkbox" data-absw="' + key + '"' + (on ? ' checked' : '') + '><span class="rl-tg"></span><span><b>' + label + '</b><small>' + small + '</small></span></label>'; }
    UI.V.autobill = function () {
      var B = AB(), st = stmtList(), nf = nextFirst(), tot = st.reduce(function (a, b) { return a + b.bal; }, 0);
      var auto = CS.S.invoices.filter(function (i) { return i.auto; }), wk = SI().wk.inv + auto.length;
      var waitJ = CS.S.jobs.filter(function (j) { return j.status !== 'done' && j.status !== 'cancelled' && j.day <= 0 && (j.svc === 'skip' || j.svc === 'grab') && (j.status === 'onhire' || j.status === 'collection' || j.status === 'exchange'); }).slice(0, 4);
      var log = B.log.slice(0, 6).map(function (x) { var c = CS.cust(x.cust) || {}; return '<div class="si-lg"><span class="si-lgi">' + ic('receipt') + '</span><span><b>' + h(x.id) + '</b> for ' + h(x.job) + ', ' + h(c.name) + '<small>Raised and emailed by itself at ' + h(x.at) + '</small></span><b class="num">' + money(x.amt) + '</b></div>'; }).join('');
      return '<section class="si-ab-top ' + (B.on ? 'on' : 'off') + '">' + sw('on', B.on, B.on ? 'Billing runs itself' : 'Billing is paused', B.on ? 'Invoices and statements go out with nobody touching them. Pause it any time, for a day or a month end.' : 'Nothing goes out by itself until you switch it back on. Finished jobs wait in Money for you.', true) + '</section>' +
        '<div class="si-ab">' +
        '<section class="card si-abc"><div class="hd"><h2>' + ic('receipt') + 'Invoice every job when it is done</h2></div><div class="bd">' + sw('inv', B.inv, 'Raise and email the invoice', 'The moment the partner marks the job collected. Card customers are charged on the card on file.') +
        '<div class="si-big3"><div><b>' + wk + '</b><span>raised by themselves this week</span></div><div><b>0</b><span>typed by hand</span></div></div>' +
        (log ? '<h3 class="si-h3">Just now</h3>' + log : '') +
        (waitJ.length ? '<h3 class="si-h3">See it happen: mark one collected</h3>' + waitJ.map(function (j) { var c = CS.cust(j.cust) || {}; return '<div class="si-lg"><span class="si-lgi w">' + ic('skip') + '</span><span><b>' + h(j.id) + ', ' + h(CS.jobDesc(j)) + '</b><small>' + h(c.name) + '</small></span><button class="btn sm" data-act="siCollect" data-id="' + h(j.id) + '">' + ic('check') + 'Collected</button></div>'; }).join('') : '') +
        '</div></section>' +
        '<section class="card si-abc"><div class="hd"><h2>' + ic('file-text') + 'Statements on the 1st</h2></div><div class="bd">' + sw('stmt', B.stmt, 'Send every account a statement', 'By email at 07:00 on the 1st, with every open invoice and a pay now link.') +
        '<div class="si-big3"><div><b>' + nf.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' }) + '</b><span>next run, 07:00</span></div><div><b>' + st.length + '</b><span>statements, ' + money(tot) + ' open</span></div></div>' +
        '<div class="si-lg"><span class="si-lgi">' + ic('check') + '</span><span><b>Tue 1 Dec, 07:00</b><small>' + lastRun() + ' statements sent by themselves, 0 bounced</small></span></div>' +
        st.slice(0, 4).map(function (b) { var c = CS.cust(b.cust); return '<div class="si-lg"><span class="si-lgi w">' + ic('users') + '</span><span><b>' + h(c.name) + '</b><small>' + b.n + ' open invoice' + (b.n === 1 ? '' : 's') + (b.over ? ', ' + money(b.over) + ' overdue' : '') + '</small></span><button class="btn sm" data-act="siStmt" data-id="' + h(b.cust) + '">' + ic('eye') + 'Preview</button></div>'; }).join('') +
        '</div></section></div>';
    };
    document.addEventListener('change', function (e) {
      var k = e.target && e.target.getAttribute && e.target.getAttribute('data-absw'); if (!k) return;
      var B = AB(); B[k] = !!e.target.checked; CS.save(); UI.render();
      var on = B[k], T = { on: on ? 'Billing runs itself again.' : 'Billing paused. Nothing goes out by itself until you switch it back on.', inv: on ? 'Invoices raise themselves when a job is done.' : 'Finished jobs wait in Money for you to invoice.', stmt: on ? 'Statements go out on the 1st by themselves.' : 'Statements wait for you on the 1st.' };
      toast(T[k], on ? 'check' : 'clock');
    });
    A.siCollect = function (el) {
      var j = CS.job(el.dataset.id); if (!j) return; j.status = 'done'; j.colDay = null; CS.jobLog(j, 'Collected, marked by the partner'); CS.commit(); UI.render();
      var B = AB(); if (!(B.on && B.inv)) toast(h(j.id) + ' collected. Billing is paused, so it waits in Money for an invoice.', 'clock');
    };
    A.siStmt = function (el) {
      var c = CS.cust(el.dataset.id); if (!c) return; var L = CS.S.invoices.filter(function (i) { return i.cust === c.id && i.status !== 'paid'; }), bal = L.reduce(function (a, i) { return a + i.amount; }, 0);
      layer('Statement, ' + c.name, '<div class="si-st"><div class="si-sth"><b>Eco-Cycle Waste Management</b><span>Statement for ' + h(c.name) + ', ' + nextFirst().toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' }) + '</span></div>' +
        '<div class="tw"><table class="t"><thead><tr><th>Invoice</th><th>Date</th><th>Due</th><th class="r">Amount</th></tr></thead><tbody>' + L.map(function (i) { return '<tr><td>' + h(i.id) + '</td><td>' + dShort(i.issued) + '</td><td>' + (i.due < 0 ? '<span class="tag bad">' + (-i.due) + ' days over</span>' : dShort(i.due)) + '</td><td class="r num">' + money(i.amount, true) + '</td></tr>'; }).join('') +
        '<tr><td colspan="3">VAT at 20%</td><td class="r num">' + money(Math.round(bal * 20) / 100, true) + '</td></tr><tr class="si-tot"><td colspan="3"><b>Balance to pay</b></td><td class="r num"><b>' + money(Math.round(bal * 120) / 100, true) + '</b></td></tr></tbody></table></div><p class="muted">Emailed to ' + h(c.contact) + ' with a pay now link. Paid invoices drop off by themselves when the bank is matched.</p></div>',
        '<span class="sp"></span><button class="btn" data-act="close">Close</button>', 'file-text');
    };

    /* ---------- Ben's Home: the office hours this saved ---------- */
    function hours() {
      var S0 = SI(), auto = CS.S.invoices.filter(function (i) { return i.auto; }).length, bills = S0.xero.length + 6;
      var L = [['Price lists read into the price list', S0.wk.pl, 90, 'list'], ['Partner invoice lines matched to orders', S0.wk.lines, 4, 'receipt'], ['Partner bills keyed into Xero', bills, 10, 'send'], ['Customer invoices raised and emailed', S0.wk.inv + auto, 6, 'file-text']];
      var mins = L.reduce(function (a, x) { return a + x[1] * x[2]; }, 0);
      return { L: L, hrs: Math.round(mins / 60) };
    }
    function hoursCard() {
      var H0 = hours(), mx = Math.max.apply(null, H0.L.map(function (x) { return x[1] * x[2]; }));
      return '<section class="si-hrs" data-act="go" data-v="supin" role="button" tabindex="0"><div class="si-hrl"><small>' + ic('sparkles') + 'The back office this week, done for you</small><b>' + H0.hrs + ' hours</b><span>of back office work nobody had to do: price lists, partner invoices, Xero and billing. ' + r1(H0.hrs / 7.5) + ' working days back, on top of Autopilot.</span></div>' +
        '<div class="si-hrb">' + H0.L.map(function (x) { var m = x[1] * x[2]; return '<div class="si-hb"><span>' + ic(x[3]) + h(x[0]) + '</span><i><em style="width:' + Math.max(4, Math.round(m / mx * 100)) + '%"></em></i><b>' + x[1] + '</b></div>'; }).join('') + '</div></section>';
    }
    var home0 = UI.V.home;
    UI.V.home = function () { var out = home0.apply(this, arguments); if (me() !== 'ben') return out; var k = out.indexOf('<section class="card ap-today'); return k > 0 ? out.slice(0, k) + hoursCard() + out.slice(k) : hoursCard() + out; };

    window.ECOSUPIN = { otw: otwList, otwGo: function (id) { A.siOtwGo({ dataset: { id: id } }); }, need: need, si: SI, hours: hours, receive: receive, ab: AB, rules: RU, rebase: rebase, fromPartner: fromPartner, toXero: toXero, flags: invFlags };
    try { UI.render(); } catch (e) {}
  }
  start(0);
})();
