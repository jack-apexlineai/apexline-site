/* Quick order (Jack, 1 Dec): order processing is the core, so an order takes about 5 seconds.
   One screen. Type a few letters of the customer, contact, phone or postcode, Enter. Their last order is ready to repeat with
   the site, partner (best on price, rating and cover), next working day and time already filled. Enter places it.
   Usual services are one-tap chips. A new customer is name, postcode, phone and a service.
   Placing goes through the same order engine as the full form, so the partner is booked, the customer gets the confirmation
   and the invoice, and the stopwatch shows the time. The full form is one click away. */
(function () {
  function start(tries) {
    var UI = window.ECOUI, CS = window.CS, V2 = window.ECOV2, V3 = window.ECOV3;
    if (!(UI && UI.A && UI.A.newOrder && UI.A.ordPlace && CS && CS.S && V2 && V2.x && V2.x.order && V3 && V3.all && window.ECOSW && window.ECOG && window.ECOG.RUN)) { if ((tries || 0) < 200) setTimeout(function () { start((tries || 0) + 1); }, 60); return; }
    var A = UI.A, ic = window.ic || function () { return ''; };
    function h(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
    function money(n) { var v = Math.round(n); return (v < 0 ? '-£' : '£') + Math.abs(v).toLocaleString('en-GB'); }
    function $(s) { return document.querySelector(s); }
    var TIMES = ['Any time', '7 to 8:30', '8 to 12', '12 to 4'];
    var NEWSVC = [
      { svc: 'skip', size: 8, qty: 1 }, { svc: 'skip', size: 12, qty: 1 }, { svc: 'grab', qty: 1 }, { svc: 'muck', qty: 1 },
      { svc: 'aggregates', prod: 't1', aform: 'loose', qty: 1 }, { svc: 'skip', size: 40, qty: 1 }];
    var Q = null;   /* the quick order on screen */

    /* ---------- the item, the price and the partner ---------- */
    function itemOf(d) {
      var it = { svc: d.svc, qty: 1 }, n = Number(d.qty) || 1;
      if (d.svc === 'skip') it.size = Number(d.size) || 8;
      if (/grab|muck|aggregates/.test(d.svc)) it.qty = n;
      if (/welfare|container|toilet|plant/.test(d.svc)) it.weeks = Number(d.weeks) || n;
      if (d.svc === 'fencing') { it.panels = Number(d.panels) || n; it.weeks = 4; }
      if (d.svc === 'sweeper') it.hours = Number(d.hours) || n;
      if (d.svc === 'concrete') { it.m3 = Number(d.m3) || n; it.mix = d.mix || 'C25'; it.ctype = d.ctype || 'readymix'; it.pump = !!d.pump; }
      if (d.svc === 'aggregates') { it.prod = d.prod || 't1'; it.aform = d.aform || 'loose'; }
      if (d.svc === 'container') it.ft = 20;
      return it;
    }
    function itemKey(it) { return it.svc + '|' + (it.size || '') + '|' + (it.prod || '') + '|' + (it.qty || 1); }
    function itemTxt(it) { var t = CS.itemText(itemOf(it)).replace(/^(an|a|one) /i, ''); return t.charAt(0).toUpperCase() + t.slice(1); }
    function pcOf() { if (!Q) return ''; if (Q.cust === 'new') return Q.pc || ''; var c = CS.cust(Q.cust); return c && c.sites[Q.site] ? c.sites[Q.site].pc : ''; }
    function calc() {
      if (!Q || !Q.item) return null;
      var pc = String(pcOf() || '').trim(); if (pc.replace(/\s/g, '').length < 5) return { pc: pc, ranked: [], pick: null };
      var ranked = CS.lookup(pc, itemOf(Q.item)), pick = ranked.filter(function (r) { return r.sup.id === Q.sup; })[0] || ranked[0] || null;
      return { pc: pc, ranked: ranked, pick: pick, sell: pick ? pick.sell : 0, cost: pick ? pick.cost : 0, margin: pick ? pick.sell - pick.cost : 0 };
    }

    /* ---------- the customer's history: last order and usual services ---------- */
    function history(cid) {
      var mine = CS.S.jobs.filter(function (j) { return j.cust === cid && j.svc; }).sort(function (a, b) { return (b.bookedAt || 0) - (a.bookedAt || 0) || b.day - a.day; });
      var last = mine[0] || null, seen = {}, use = [];
      V3.all().filter(function (o) { return o.cust === cid && o.svc; }).forEach(function (o) {
        var it = { svc: o.svc, size: o.size, qty: o.qty || 1 }; if (o.svc === 'aggregates') { it.prod = 't1'; it.aform = 'loose'; }
        var k = itemKey(it); if (!seen[k]) { seen[k] = { it: it, n: 0, site: o.site || 0 }; use.push(seen[k]); } seen[k].n++;
      });
      mine.forEach(function (j) { var it = jobItem(j), k = itemKey(it); if (!seen[k]) { seen[k] = { it: it, n: 0, site: j.site || 0 }; use.push(seen[k]); } seen[k].n += 3; });
      use.sort(function (a, b) { return b.n - a.n; });
      return { last: last, usual: use.slice(0, 4) };
    }
    function jobItem(j) { var it = { svc: j.svc, qty: j.qty || 1 }; ['size', 'prod', 'aform', 'weeks', 'panels', 'hours', 'm3', 'mix', 'ctype', 'pump', 'mat'].forEach(function (k) { if (j[k] != null) it[k] = j[k]; }); return it; }
    function nextDay() { return CS.wd(1); }
    function dayChips() { var out = [0, CS.wd(1), CS.wd(2), CS.wd(3)]; return out.filter(function (d, i) { return out.indexOf(d) === i; }); }
    function dayLbl(d) { return d === 0 ? 'Today' : d === 1 ? 'Tomorrow' : CS.fmtDay(d); }
    function payOf(c) { return c && /card/i.test(c.terms || '') ? 'link' : 'account'; }

    /* ---------- search ---------- */
    function norm(s) { return String(s || '').toLowerCase().replace(/\s+/g, ''); }
    function matches(text) {
      var t = norm(text); if (!t) return [];
      var mine = window.ECOSTAFF && window.ECOSTAFF.as && window.ECOSTAFF.as();
      return CS.S.customers.filter(function (c) {
        if (norm(c.name).indexOf(t) >= 0 || norm(c.contact).indexOf(t) >= 0 || norm(c.phone).indexOf(t) >= 0) return true;
        return c.sites.some(function (s) { return norm(s.pc).indexOf(t) === 0 || norm(s.name).indexOf(t) >= 0; });
      }).map(function (c) {
        var site = 0; c.sites.forEach(function (s, i) { if (norm(s.pc).indexOf(t) === 0 || norm(s.name).indexOf(t) >= 0) site = i; });
        var score = norm(c.name).indexOf(t) === 0 ? 0 : norm(c.contact).indexOf(t) === 0 ? 1 : 2;
        if (mine && c.owner === mine) score -= 0.5;
        return { c: c, site: site, score: score };
      }).sort(function (a, b) { return a.score - b.score || a.c.name.localeCompare(b.c.name); }).slice(0, 6);
    }

    /* ---------- drawing ---------- */
    function open(pre) {
      Q = { text: '', hits: [], hi: 0, cust: '', site: 0, item: null, day: nextDay(), time: 'Any time', sup: null, repeat: false, pc: '', phone: '', name: '' };
      document.getElementById('layer').innerHTML = '<div class="scrim" data-act="close"></div><div class="modal wide qo" role="dialog" aria-label="New order"><div class="mhd"><h2>New order</h2><span class="qo-kbd">Type, Enter, Enter</span><button class="iconbtn" data-act="close" aria-label="Close">' + ic('x') + '</button></div>' +
        '<div class="mbd"><div class="qo-s">' + ic('search') + '<input id="qoQ" autocomplete="off" spellcheck="false" placeholder="Customer, contact, phone or postcode" aria-label="Find the customer"></div><div id="qoB"></div></div>' +
        '<div class="mft" id="qoF"></div></div>';
      var inp = $('#qoQ');
      inp.addEventListener('input', function () { arm(); Q.text = inp.value; if (Q.cust && Q.text) { Q.cust = ''; Q.item = null; } Q.hits = matches(Q.text); Q.hi = 0; draw(); });
      inp.addEventListener('keydown', key);
      if (pre && pre.cust && CS.cust(pre.cust)) pickCust(pre.cust, 0); else draw();
      window.ECOSW.start(); Q.armed = !(pre && pre.cust);
      setTimeout(function () { var i = $('#qoQ'); if (i) i.focus(); }, 30);
    }
    /* the clock starts at the first key or tap, so talking over an open screen never counts */
    function arm() { if (Q && Q.armed) { Q.armed = false; window.ECOSW.start(); } }
    function key(e) {
      if (!Q) return;
      if (e.key === 'ArrowDown' && Q.hits.length) { e.preventDefault(); Q.hi = Math.min(Q.hits.length, Q.hi + 1); draw(); return; }
      if (e.key === 'ArrowUp' && Q.hits.length) { e.preventDefault(); Q.hi = Math.max(0, Q.hi - 1); draw(); return; }
      if (e.key !== 'Enter') return;
      e.preventDefault();
      if (!Q.cust && Q.text.trim()) {
        if (Q.hi < Q.hits.length) pickCust(Q.hits[Q.hi].c.id, Q.hits[Q.hi].site);
        else if (Q.text.trim().length >= 2) newCust();
        return;
      }
      if (Q.cust) place();
    }
    function pickCust(id, site) {
      var c = CS.cust(id), H = history(id); Q.cust = id; Q.text = ''; Q.hits = []; Q.hi = 0; Q.hist = H; Q.sup = null;
      var i = $('#qoQ'); if (i) { i.value = ''; i.placeholder = 'Change customer: type another name'; }
      if (H.last) { Q.item = jobItem(H.last); Q.site = H.last.site != null && c.sites[H.last.site] ? H.last.site : site; Q.time = H.last.eta || 'Any time'; Q.repeat = true; }
      else if (H.usual.length) { Q.item = H.usual[0].it; Q.site = site; Q.repeat = false; }
      else { Q.item = NEWSVC[0]; Q.site = site; Q.repeat = false; }
      if (site && c.sites[site]) Q.site = site;
      Q.day = nextDay(); draw();
      setTimeout(function () { var x = $('#qoQ'); if (x) x.focus(); }, 0);
    }
    function newCust() {
      Q.cust = 'new'; Q.name = Q.text.trim(); Q.text = ''; Q.hits = []; Q.item = NEWSVC[0]; Q.repeat = false; Q.day = nextDay(); Q.time = 'Any time';
      var i = $('#qoQ'); if (i) { i.value = ''; i.placeholder = 'Change customer: type another name'; }
      draw(); setTimeout(function () { var p = $('#qoPc'); if (p) p.focus(); }, 0);
    }
    function pk(act, v, on, label, x) { return '<button type="button" class="pk' + (on ? ' on' : '') + '" data-act="' + act + '" data-v="' + h(v) + '"' + (x || '') + '>' + label + '</button>'; }
    /* a half-done order survives a reload */
    function persist() { try { if (Q) sessionStorage.setItem('eco-qo', JSON.stringify({ at: Date.now(), q: Q })); else sessionStorage.removeItem('eco-qo'); } catch (e) {} }
    function draw() {
      var b = $('#qoB'), f = $('#qoF'); if (!b || !Q) { persist(); return; }
      setTimeout(persist, 0);
      if (!Q.cust) {
        var list = Q.hits.map(function (x, i) {
          var c = x.c, s = c.sites[x.site] || c.sites[0];
          return '<button type="button" class="qo-hit' + (i === Q.hi ? ' on' : '') + '" data-act="qoPick" data-id="' + c.id + '" data-site="' + x.site + '"><b>' + h(c.name) + '</b><small>' + h(c.contact) + ' · ' + h(s.name) + ', ' + h(s.pc) + '</small>' + (i === Q.hi ? '<kbd>Enter</kbd>' : '') + '</button>';
        }).join('');
        var nw = Q.text.trim().length >= 2 ? '<button type="button" class="qo-hit qo-new' + (Q.hi >= Q.hits.length ? ' on' : '') + '" data-act="qoNew">' + ic('plus') + '<b>New customer: ' + h(Q.text.trim()) + '</b><small>Name, postcode, phone and what they want</small>' + (Q.hi >= Q.hits.length ? '<kbd>Enter</kbd>' : '') + '</button>' : '';
        var recent = !Q.text.trim() ? '<div class="qo-rec"><small>Recent customers</small><div class="chips">' + recentCust().map(function (c) { return '<button type="button" class="pk" data-act="qoPick" data-id="' + c.id + '" data-site="0">' + h(c.name) + '</button>'; }).join('') + '</div></div>' : '';
        b.innerHTML = '<div class="qo-hits">' + list + nw + '</div>' + recent;
        f.innerHTML = '<button class="btn" data-act="qoFull">' + ic('file-text') + 'Full order form</button><span class="sp"></span><button class="btn" data-act="close">Cancel</button><button class="btn pri lg" disabled>Place order</button>';
        return;
      }
      var r = calc(), c = Q.cust === 'new' ? null : CS.cust(Q.cust), H = Q.hist || { usual: [] }, stop = c && c.stop;
      var head = c ? '<div class="qo-who"><div><b>' + h(c.name) + '</b><small>' + h(c.contact) + ' · ' + h(c.phone) + ' · ' + h(c.terms) + '</small></div>' +
          (c.sites.length ? '<div class="chips">' + c.sites.map(function (s, i) { return pk('qoSite', i, Q.site === i, h(s.name) + ' <i>' + h(s.pc) + '</i>'); }).join('') + '</div>' : '') + '</div>'
        : '<div class="qo-who qo-nw"><div class="qo-f"><label for="qoName">Customer</label><input id="qoName" value="' + h(Q.name) + '" autocomplete="off"></div><div class="qo-f"><label for="qoPc">Site postcode</label><input id="qoPc" value="' + h(Q.pc) + '" placeholder="For example L37 2EF" autocomplete="off"></div><div class="qo-f"><label for="qoPh">Phone</label><input id="qoPh" value="' + h(Q.phone) + '" inputmode="tel" placeholder="07..." autocomplete="off"></div></div>';
      var last = H.last, rep = '';
      if (last) {
        var ls = CS.jobSite(last), on = Q.repeat;
        rep = '<button type="button" class="qo-rep' + (on ? ' on' : '') + '" data-act="qoRepeat">' + ic('refresh') + '<span><small>Repeat last order</small><b>' + h(itemTxt(jobItem(last))) + '</b><em>' + h(ls.name) + ', ' + h(ls.pc) + ' · last one ' + (last.day > 0 ? 'booked for ' : '') + h(/^(Today|Tomorrow)$/.test(CS.fmtDay(last.day)) ? CS.fmtDay(last.day).toLowerCase() : CS.fmtDay(last.day)) + ' with ' + h((CS.sup(last.sup) || {}).name || '') + '</em></span>' + (on ? '<kbd>Enter places it</kbd>' : '') + '</button>';
      }
      var chips = (c ? H.usual.map(function (u) { return u.it; }) : NEWSVC).filter(function (it, i, a) { return a.map(itemKey).indexOf(itemKey(it)) === i; });
      var usual = '<div class="qo-sec"><small>' + (c ? 'Their usual' : 'What they want') + '</small><div class="chips">' + chips.map(function (it) { return pk('qoItem', itemKey(it), !Q.repeat && Q.item && itemKey(Q.item) === itemKey(it), h(itemTxt(it)), ' data-it="' + h(JSON.stringify(it)) + '"'); }).join('') + '</div></div>';
      var when = '<div class="qo-sec qo-when"><div><small>Day</small><div class="chips">' + dayChips().map(function (d) { return pk('qoDay', d, Q.day === d, dayLbl(d)); }).join('') + '</div></div>' +
        '<div><small>Time on site</small><div class="chips">' + TIMES.concat(TIMES.indexOf(Q.time) < 0 ? [Q.time] : []).map(function (t) { return pk('qoTime', t, Q.time === t, h(t)); }).join('') + '</div></div></div>';
      var right;
      if (stop) right = '<div class="xwstop">' + ic('lock') + '<span><b>On stop. Speak to the accounts team.</b><small>Prices are hidden while this customer is on stop.</small></span></div>';
      else if (!r || !r.pc || r.pc.replace(/\s/g, '').length < 5) right = '<div class="note">' + ic('map-pin') + '<span>Put the site postcode in and the best partner and price show here.</span></div>';
      else if (!r.pick) right = '<div class="note">' + ic('alert') + '<span>No partner on file covers ' + h(CS.outward(r.pc)) + ' for this yet. Use Search for suppliers, or the full order form.</span></div>';
      else {
        var cr = c ? CS.credit(c.id, r.sell) : null;
        right = '<div class="qo-sup"><small>Partner</small>' + r.ranked.slice(0, 3).map(function (x, i) {
          return '<button type="button" class="qo-p' + (x.sup.id === r.pick.sup.id ? ' on' : '') + '" data-act="qoSup" data-v="' + x.sup.id + '"><b>' + h(x.sup.name) + (i === 0 ? ' <span class="tag ok">Best pick</span>' : '') + '</b><small>' + x.sup.onTime + '% on time · ' + (x.sup.rating ? x.sup.rating + ' stars · ' : '') + 'cost ' + money(x.cost) + '</small></button>';
        }).join('') + '</div>' +
          '<div class="qo-money"><div><small>Price</small><b>' + money(r.sell) + '</b></div><div><small>Partner</small><b>' + money(r.cost) + '</b></div><div class="m"><small>Margin</small><b>' + money(r.margin) + ' <i>' + String(CS.pct(r.margin, r.sell)).replace(/%$/, '') + '%</i></b></div></div>' +
          (cr && cr.hold ? '<div class="note" style="background:var(--bad-l)">' + ic('alert') + '<span><b>' + h(c.name) + ' are on hold.</b> ' + h(cr.why) + ' You can still place it, it is your call.</span></div>' : '') +
          '<p class="qo-auto">' + ic('sparkles') + '<span>Enter books ' + h(r.pick.sup.name) + ', raises the invoice and sends ' + h(c ? c.first : 'the customer') + ' the confirmation' + (c ? ' to ' + h(c.email) : '') + '. ' + (payOf(c) === 'account' ? 'On their account.' : 'With a pay by card link.') + '</span></p>';
      }
      b.innerHTML = head + '<div class="qo-grid"><div>' + rep + usual + when + '</div><div class="qo-r">' + right + '</div></div>';
      var ready = r && r.pick && !stop && Q.day != null && (c || (Q.name.trim() && r.pc));
      f.innerHTML = '<button class="btn" data-act="qoFull">' + ic('file-text') + 'Full order form</button><span class="sp"></span><button class="btn" data-act="close">Cancel</button><button class="btn pri lg" id="qoGo" data-act="qoPlace"' + (ready ? '' : ' disabled') + '>' + ic('send') + 'Place order <kbd>Enter</kbd></button>';
      if (!c) ['qoName', 'qoPc', 'qoPh'].forEach(function (id) {
        var el = document.getElementById(id); if (!el || el.__qo) return; el.__qo = true;
        el.addEventListener('input', function () { if (id === 'qoName') Q.name = el.value; if (id === 'qoPh') Q.phone = el.value; if (id === 'qoPc') { Q.pc = el.value.toUpperCase(); Q.sup = null; redrawKeep(id); } });
        el.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); place(); } });
      });
    }
    /* redraw without losing the caret in the field being typed in */
    function redrawKeep(id) { var el = document.getElementById(id), pos = el ? el.selectionStart : null; draw(); var n = document.getElementById(id); if (n) { n.focus(); try { n.setSelectionRange(pos, pos); } catch (e) {} } }
    function recentCust() {
      var seen = {}, out = [];
      CS.S.jobs.slice().sort(function (a, b) { return (b.bookedAt || 0) - (a.bookedAt || 0) || b.day - a.day; }).forEach(function (j) { var c = CS.cust(j.cust); if (c && !seen[c.id] && out.length < 5) { seen[c.id] = 1; out.push(c); } });
      return out;
    }
    function refocus() { setTimeout(function () { var i = Q && Q.cust === 'new' ? null : $('#qoQ'); if (i) i.focus(); }, 0); }

    /* ---------- placing: the same engine as the full form ---------- */
    function place() {
      if (!Q || !Q.cust) return;
      var r = calc(), c = Q.cust === 'new' ? null : CS.cust(Q.cust);
      if (c && c.stop) return;
      if (!r || !r.pick) { var p = $('#qoPc'); if (p) p.focus(); return; }
      if (!c && !Q.name.trim()) { var n = $('#qoName'); if (n) n.focus(); return; }
      var it = Q.item, pre = { svc: it.svc, size: it.size || 8, qty: it.qty || '', day: Q.day, time: Q.time, sup: r.pick.sup.id, pay: payOf(c) };
      ['prod', 'aform', 'mix', 'ctype', 'pump', 'mat'].forEach(function (k) { if (it[k] != null) pre[k] = it[k]; });
      if (it.weeks) pre.qty = it.weeks; if (it.panels) pre.qty = it.panels; if (it.hours) pre.qty = it.hours; if (it.m3) pre.qty = it.m3;
      if (c) { pre.cust = c.id; pre.site = Q.site; pre.cname = c.contact; pre.cphone = c.phone; }
      else { pre.cust = 'new'; pre.site = 'other'; pre.pc = r.pc.toUpperCase(); pre.newName = Q.name.trim(); pre.cname = Q.name.trim(); pre.cphone = Q.phone; pre.pay = 'link'; }
      Q = null; persist();
      window.ECOSW.hold = true;
      try { V2.x.order(pre); } finally { window.ECOSW.hold = false; }
      A.ordPlace();
    }

    /* ---------- actions ---------- */
    var full = A.newOrder;
    A.newOrderFull = function (el) { Q = null; persist(); return full.apply(this, arguments); };
    A.newOrder = function (el) { try { if (A.closeSide) A.closeSide(); } catch (e) {} open(el && el.dataset ? { cust: el.dataset.cust } : null); };
    A.qoPick = function (el) { arm(); pickCust(el.dataset.id, Number(el.dataset.site) || 0); };
    A.qoNew = function () { if (Q && !Q.text.trim()) return; newCust(); };
    A.qoSite = function (el) { Q.site = Number(el.dataset.v); Q.sup = null; draw(); refocus(); };
    A.qoRepeat = function () { if (!Q || !Q.hist || !Q.hist.last) return; var l = Q.hist.last, c = CS.cust(Q.cust); Q.item = jobItem(l); Q.repeat = true; Q.time = l.eta || Q.time; if (c && c.sites[l.site]) Q.site = l.site; Q.sup = null; draw(); refocus(); };
    A.qoItem = function (el) { try { Q.item = JSON.parse(el.dataset.it); } catch (e) { return; } Q.repeat = false; Q.sup = null; draw(); refocus(); };
    A.qoDay = function (el) { Q.day = Number(el.dataset.v); draw(); refocus(); };
    A.qoTime = function (el) { Q.time = el.dataset.v; draw(); refocus(); };
    A.qoSup = function (el) { Q.sup = el.dataset.v; draw(); refocus(); };
    A.qoPlace = function () { place(); };
    A.qoFull = function () {
      var q = Q, pre = null;
      if (q && q.cust && q.cust !== 'new') { var c = CS.cust(q.cust); pre = { cust: c.id, site: q.site, cname: c.contact, cphone: c.phone, day: q.day, time: q.time, pay: payOf(c) }; if (q.item) { pre.svc = q.item.svc; pre.size = q.item.size || 8; pre.qty = q.item.qty || ''; } }
      Q = null; persist();
      if (pre) { window.ECOSW.hold = true; try { V2.x.order(pre); } finally { window.ECOSW.hold = false; } } else full();
    };
    var close0 = A.close; if (close0) A.close = function () { Q = null; persist(); return close0.apply(this, arguments); };
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && Q) { Q = null; persist(); } });
    try { var sv = JSON.parse(sessionStorage.getItem('eco-qo') || 'null'); if (sv && sv.q && Date.now() - sv.at < 15 * 60000 && !document.querySelector('#layer .modal')) setTimeout(function () { open(); var keep = Q; Object.keys(sv.q).forEach(function (k) { keep[k] = sv.q[k]; }); keep.armed = false; var i = $('#qoQ'); if (i) i.value = keep.text || ''; draw(); }, 900); } catch (e) {}

    /* the guide: the full form fill stays for the phone order, plus the 5 second order */
    var G = window.ECOG;
    G.RUN.ecoOrderFill = function () {
      try { A.close(); } catch (e) {} A.newOrderFull();
      setTimeout(function () {
        var c = document.getElementById('ordCust'); if (c) { c.value = 'c6'; c.dispatchEvent(new Event('change', { bubbles: true })); }
        setTimeout(function () { var b = document.querySelector('#layer [data-act="ordSvc"][data-v="aggregates"]'); if (b) b.click(); }, 120);
      }, 120);
    };
    function asBen() { if (window.ECOSTAFF && window.ECOSTAFF.as() !== 'ben') window.ECOSTAFF.set('ben', true); }
    G.RUN.ecoQuick = function () { try { A.close(); } catch (e) {} asBen(); A.newOrder(); };
    /* types like a person: a few letters, Enter for the customer, Enter to place */
    G.RUN.ecoQuickGo = function (who) {
      try { A.close(); } catch (e) {} asBen(); A.newOrder();
      var txt = typeof who === 'string' && who ? who : 'led', i = 0;
      function typeOne() {
        var inp = $('#qoQ'); if (!inp) return;
        if (i < txt.length) { inp.value += txt.charAt(i++); inp.dispatchEvent(new Event('input', { bubbles: true })); setTimeout(typeOne, 180); return; }
        setTimeout(function () { inp.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })); setTimeout(function () { var x = $('#qoQ'); if (x) x.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })); }, 900); }, 350);
      }
      setTimeout(typeOne, 400);
    };
    G.acts = Object.keys(G.RUN);
    window.ECOQUICK = { open: open, matches: matches, history: history, state: function () { return Q; } };
  }
  start(0);
})();
