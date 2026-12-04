/* Quick order (Jack, 1 Dec): order processing is the core, so an order takes about 5 seconds.
   One screen. Type a few letters of the customer, contact, phone or postcode, Enter. Their last order is ready to repeat with
   the site, partner (best on price, rating and cover), next working day and time already filled. Enter places it.
   Usual services are one-tap chips. What they want is service first (Skip, Grab lorry, Aggregates, RoRo), then that service's
   own options (Jack, 4 Dec): size and waste type, material, loads and full or half, tonnes, loads or bags.
   A new customer is name, postcode, phone and a service. A postcode typed into the search goes into Site postcode, never the name.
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
    /* what they want: the service first, then its own options */
    var MATS = ['Mixed general', 'Soil and stones', 'Concrete and rubble', 'Green waste', 'Wood', 'Plasterboard', 'Metal'], HEAVY = /soil|concrete|rubble/i;
    var GRABMATS = ['Soil and stones', 'Concrete and rubble', 'Mixed general', 'Green waste'];
    var SKIPS = [4, 6, 8, 10, 12, 14, 16], ROROS = [20, 30, 35, 40];
    var KINDS = [['skip', 'Skip', 'skip'], ['grab', 'Grab lorry', 'backhoe'], ['agg', 'Aggregates', 'stack'], ['roro', 'RoRo', 'truck']];
    var UNITS = [['tonnes', 'Tonnes'], ['loose', 'Loads (20t)'], ['bags', 'Bulk bags']];
    function kindOf(it) { if (!it) return ''; if (it.svc === 'skip') return it.size >= 20 ? 'roro' : 'skip'; if (it.svc === 'grab') return 'grab'; if (it.svc === 'aggregates') return 'agg'; return it.svc; }
    /* the waste stream goes on the order and the transfer note; one not given yet is the service's usual */
    function withMat(it) {
      if (!it) return it;
      if (it.svc === 'skip' && MATS.indexOf(it.mat) < 0) it.mat = 'Mixed general';
      if (it.svc === 'grab' && GRABMATS.indexOf(it.mat) < 0) it.mat = 'Soil and stones';
      return it;
    }
    function freshItem(k, old) {
      var mat = old && old.mat;
      if (k === 'skip') return withMat({ svc: 'skip', size: 8, qty: 1, mat: mat });
      if (k === 'roro') return withMat({ svc: 'skip', size: 40, qty: 1, mat: mat });
      if (k === 'grab') return withMat({ svc: 'grab', qty: 1, mat: mat });
      if (k === 'agg') return { svc: 'aggregates', prod: 't1', aform: 'loose', qty: 1 };
      return null;
    }
    function maxQty(it) { return it.svc === 'aggregates' && it.aform === 'tonnes' ? 999 : 99; }
    /* a postcode or a phone number typed where the name would go */
    function pcLike(t) {
      var s = String(t || '').toUpperCase().replace(/\s+/g, '');
      if (/^[A-Z]{1,2}\d[A-Z\d]?\d[A-Z]{2}$/.test(s)) return s.slice(0, -3) + ' ' + s.slice(-3);
      if (/^[A-Z]{1,2}\d[A-Z\d]?$/.test(s)) return s;
      return '';
    }
    function phoneLike(t) { var s = String(t || '').trim(); return /^(\+44|0)[\d\s]{8,}$/.test(s) ? s : ''; }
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
      if (d.mat && /skip|grab|muck/.test(d.svc)) it.mat = d.mat;
      if (d.svc === 'grab' && d.half) it.half = true;
      if (d.svc === 'aggregates' && d.prod === 'other') it.pname = String(d.pname || '').trim();
      return it;
    }
    function itemKey(it) { return [it.svc, it.size || '', it.prod || '', it.aform || '', it.pname || '', it.mat || '', it.half ? 'h' : '', it.qty || 1].join('|'); }
    function itemTxt(it) {
      var t = CS.itemText(itemOf(it)).replace(/^(an|a|one) /i, '');
      if (it.mat && /skip|grab/.test(it.svc)) t += ', ' + it.mat.toLowerCase();
      return t.charAt(0).toUpperCase() + t.slice(1);
    }
    function pcOf() { if (!Q) return ''; if (Q.cust === 'new') return Q.pc || ''; var c = CS.cust(Q.cust); return c && c.sites[Q.site] ? c.sites[Q.site].pc : ''; }
    function calc() {
      if (!Q || !Q.item) return null;
      if (Q.item.svc === 'aggregates' && Q.item.prod === 'other' && !String(Q.item.pname || '').trim()) return null;
      var pc = String(pcOf() || '').trim(); if (pc.replace(/\s/g, '').length < 5) return { pc: pc, ranked: [], pick: null };
      var ranked = CS.lookup(pc, itemOf(Q.item)), pick = ranked.filter(function (r) { return r.sup.id === Q.sup; })[0] || ranked[0] || null;
      return { pc: pc, ranked: ranked, pick: pick, sell: pick ? pick.sell : 0, cost: pick ? pick.cost : 0, margin: pick ? pick.sell - pick.cost : 0 };
    }

    /* ---------- the customer's history: last order and usual services ---------- */
    function history(cid) {
      var mine = CS.S.jobs.filter(function (j) { return j.cust === cid && j.svc; }).sort(function (a, b) { return (b.bookedAt || 0) - (a.bookedAt || 0) || b.day - a.day; });
      var last = mine[0] || null, seen = {}, use = [];
      V3.all().filter(function (o) { return o.cust === cid && o.svc; }).forEach(function (o) {
        var it = { svc: o.svc, size: o.size, qty: o.qty || 1 }; if (o.svc === 'aggregates') { it.prod = o.prod || 't1'; it.aform = o.aform || 'loose'; } withMat(it);
        var k = itemKey(it); if (!seen[k]) { seen[k] = { it: it, n: 0, site: o.site || 0 }; use.push(seen[k]); } seen[k].n++;
      });
      mine.forEach(function (j) { var it = withMat(jobItem(j)), k = itemKey(it); if (!seen[k]) { seen[k] = { it: it, n: 0, site: j.site || 0 }; use.push(seen[k]); } seen[k].n += 3; });
      use.sort(function (a, b) { return b.n - a.n; });
      return { last: last, usual: use.slice(0, 4) };
    }
    function jobItem(j) { var it = { svc: j.svc, qty: j.qty || 1 }; ['size', 'prod', 'aform', 'weeks', 'panels', 'hours', 'm3', 'mix', 'ctype', 'pump', 'mat', 'half', 'pname'].forEach(function (k) { if (j[k] != null) it[k] = j[k]; }); return it; }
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
      wire($('#qoB'));
      if (pre && pre.cust && CS.cust(pre.cust)) pickCust(pre.cust, 0); else draw();
      window.ECOSW.start(); Q.armed = !(pre && pre.cust);
      inp.focus(); setTimeout(function () { var i = $('#qoQ'); if (i && Q && !Q.cust && document.activeElement !== i) i.focus(); }, 30);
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
      if (H.last) { Q.item = withMat(jobItem(H.last)); Q.site = H.last.site != null && c.sites[H.last.site] ? H.last.site : site; Q.time = H.last.eta || 'Any time'; Q.repeat = true; }
      else if (H.usual.length) { Q.item = H.usual[0].it; Q.site = site; Q.repeat = false; }
      else { Q.item = null; Q.site = site; Q.repeat = false; }
      if (site && c.sites[site]) Q.site = site;
      Q.day = nextDay(); draw();
      setTimeout(function () { var x = $('#qoQ'); if (x) x.focus(); }, 0);
    }
    /* a new customer from what was typed: a name, or a postcode (it goes in Site postcode, never the name), or a phone number */
    function newCust() {
      var t = Q.text.trim(), pc = pcLike(t), ph = pc ? '' : phoneLike(t);
      Q.cust = 'new'; Q.name = pc || ph ? '' : t; Q.pc = pc || ''; Q.phone = ph || ''; Q.text = ''; Q.hits = []; Q.item = null; Q.repeat = false; Q.day = nextDay(); Q.time = 'Any time'; Q.sup = null;
      var i = $('#qoQ'); if (i) { i.value = ''; i.placeholder = 'Change customer: type another name'; }
      draw(); var p = $(Q.name ? '#qoPc' : '#qoName'); if (p) p.focus();
    }
    function newRow(t, on) {
      var pc = pcLike(t), ph = pc ? '' : phoneLike(t);
      var b = pc ? 'New customer at ' + h(pc) : ph ? 'New customer on ' + h(ph) : 'New customer: ' + h(t);
      var sm = pc ? 'The postcode goes in as the site. Next, their name' : ph ? 'Next, their name and the site postcode' : 'Name, postcode, phone and what they want';
      return '<button type="button" class="qo-hit qo-new' + (on ? ' on' : '') + '" data-act="qoNew">' + ic('plus') + '<b>' + b + '</b><small>' + sm + '</small>' + (on ? '<kbd>Enter</kbd>' : '') + '</button>';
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
        var nw = Q.text.trim().length >= 2 ? newRow(Q.text.trim(), Q.hi >= Q.hits.length) : '';
        var recent = !Q.text.trim() ? '<div class="qo-rec"><small>Recent customers</small><div class="chips">' + recentCust().map(function (c) { return '<button type="button" class="pk" data-act="qoPick" data-id="' + c.id + '" data-site="0">' + h(c.name) + '</button>'; }).join('') + '</div></div>' : '';
        b.innerHTML = '<div class="qo-hits">' + list + nw + '</div>' + recent;
        f.innerHTML = '<button class="btn" data-act="qoFull">' + ic('file-text') + 'Full order form</button><span class="sp"></span><button class="btn" data-act="close">Cancel</button><button class="btn pri lg" disabled>Place order</button>';
        return;
      }
      var c = Q.cust === 'new' ? null : CS.cust(Q.cust), H = Q.hist || { usual: [] };
      var head = c ? '<div class="qo-who"><div><b>' + h(c.name) + '</b><small>' + h(c.contact) + ' · ' + h(c.phone) + ' · ' + h(c.terms) + '</small></div>' +
          (c.sites.length ? '<div class="chips">' + c.sites.map(function (s, i) { return pk('qoSite', i, Q.site === i, h(s.name) + ' <i>' + h(s.pc) + '</i>'); }).join('') + '</div>' : '') + '</div>'
        : '<div class="qo-who qo-nw"><div class="qo-f' + (!Q.name.trim() && Q.pc ? ' need' : '') + '"><label for="qoName">Customer name</label><input id="qoName" value="' + h(Q.name) + '" placeholder="Who is it for? Name or company" autocomplete="off"></div><div class="qo-f"><label for="qoPc">Site postcode</label><input id="qoPc" value="' + h(Q.pc) + '" placeholder="For example L37 2EF" autocomplete="off"></div><div class="qo-f"><label for="qoPh">Phone</label><input id="qoPh" value="' + h(Q.phone) + '" inputmode="tel" placeholder="07..." autocomplete="off"></div></div>';
      var last = H.last, rep = '';
      if (last) {
        var ls = CS.jobSite(last), on = Q.repeat;
        rep = '<button type="button" class="qo-rep' + (on ? ' on' : '') + '" data-act="qoRepeat">' + ic('refresh') + '<span><small>Repeat last order</small><b>' + h(itemTxt(withMat(jobItem(last)))) + '</b><em>' + h(ls.name) + ', ' + h(ls.pc) + ' · last one ' + (last.day > 0 ? 'booked for ' : '') + h(/^(Today|Tomorrow)$/.test(CS.fmtDay(last.day)) ? CS.fmtDay(last.day).toLowerCase() : CS.fmtDay(last.day)) + ' with ' + h((CS.sup(last.sup) || {}).name || '') + '</em></span>' + (on ? '<kbd>Enter places it</kbd>' : '') + '</button>';
      }
      var chips = c ? H.usual.map(function (u) { return u.it; }).filter(function (it, i, a) { return a.map(itemKey).indexOf(itemKey(it)) === i; }) : [];
      var usual = chips.length ? '<div class="qo-sec"><small>Their usual</small><div class="chips">' + chips.map(function (it) { return pk('qoItem', itemKey(it), !Q.repeat && Q.item && itemKey(Q.item) === itemKey(it), h(itemTxt(it)), ' data-it="' + h(JSON.stringify(it)) + '"'); }).join('') + '</div></div>' : '';
      var when = '<div class="qo-sec qo-when"><div><small>Day</small><div class="chips">' + dayChips().map(function (d) { return pk('qoDay', d, Q.day === d, dayLbl(d)); }).join('') + '</div></div>' +
        '<div><small>Time on site</small><div class="chips">' + TIMES.concat(TIMES.indexOf(Q.time) < 0 ? [Q.time] : []).map(function (t) { return pk('qoTime', t, Q.time === t, h(t)); }).join('') + '</div></div></div>';
      b.innerHTML = head + '<div class="qo-grid"><div>' + rep + usual + whatHtml() + when + '</div><div class="qo-r">' + rightHtml() + '</div></div>';
      f.innerHTML = footHtml();
    }
    /* What they want: Skip, Grab lorry, Aggregates or RoRo, then that service's own options */
    function orow(lbl, inner, cls) { return '<div class="qo-o' + (cls ? ' ' + cls : '') + '"><label>' + lbl + '</label><div class="chips">' + inner + '</div></div>'; }
    function numBox(lbl) {
      var it = Q.item;
      return '<span class="qo-num"><button type="button" class="pk" data-act="qoNum" data-v="-1" aria-label="One less"' + ((it.qty || 1) <= 1 ? ' disabled' : '') + '>&minus;</button><input id="qoN" inputmode="numeric" autocomplete="off" value="' + h(it.qty || 1) + '" aria-label="' + h(lbl) + '"><button type="button" class="pk" data-act="qoNum" data-v="1" aria-label="One more">+</button></span>';
    }
    function whatHtml() {
      var it = Q.item, k = kindOf(it), list = KINDS.slice();
      if (it && !KINDS.some(function (x) { return x[0] === k; })) { var sv = CS.svc(it.svc); list.push([k, sv.short, sv.icon]); }
      var tabs = '<div class="qo-svcs" role="group" aria-label="Service">' + list.map(function (x) {
        return '<button type="button" class="qo-svc' + (k === x[0] ? ' on' : '') + '" data-act="qoSvc" data-v="' + x[0] + '" aria-pressed="' + (k === x[0]) + '">' + ic(x[2]) + '<span>' + h(x[1]) + '</span></button>';
      }).join('') + '</div>';
      var o = '';
      if (k === 'skip' || k === 'roro') {
        o = orow('Size', (k === 'skip' ? SKIPS : ROROS).map(function (z) { return pk('qoSize', z, it.size === z, z + ' yard'); }).join('')) +
          orow(k === 'skip' ? 'Waste type' : 'Material', MATS.map(function (m) { return pk('qoMat', m, it.mat === m, h(m)); }).join(''));
        if (k === 'skip' && it.size > 8 && HEAVY.test(it.mat || '')) o += '<div class="note xwheavy qo-heavy" role="alert">' + ic('alert') + '<span><b>Too heavy to lift.</b> A ' + it.size + ' yard skip full of ' + h(it.mat.toLowerCase()) + ' is over the lorry\'s lifting weight. Suggest an 8 yard or smaller, or a grab.</span></div>';
      } else if (k === 'grab') {
        o = orow('Material', GRABMATS.map(function (m) { return pk('qoMat', m, it.mat === m, h(m)); }).join('')) +
          '<div class="qo-o qo-o2"><div><label for="qoN">How many loads</label>' + numBox('How many loads') + '</div><div><label>Load</label><div class="chips">' + pk('qoHalf', '0', !it.half, 'Full load') + pk('qoHalf', '1', !!it.half, 'Half load') + '</div></div></div>';
      } else if (k === 'agg') {
        var other = it.prod === 'other';
        o = orow('Material', Object.keys(CS.AGG).map(function (p) { return pk('qoProd', p, it.prod === p, h(CS.AGG[p][0])); }).join('') + pk('qoProd', 'other', other, ic('pencil') + 'Something else')) +
          (other ? '<div class="qo-o qo-oth"><input id="qoAgg" list="qoAggL" value="' + h(it.pname || '') + '" placeholder="Type it, for example 10mm limestone" autocomplete="off" aria-label="Type the material"><datalist id="qoAggL">' + Object.keys(CS.AGG).map(function (p) { return '<option value="' + h(CS.AGG[p][0]) + '">'; }).join('') + '</datalist></div>' : '') +
          '<div class="qo-o qo-o2"><div><label for="qoN">Quantity</label>' + numBox('Quantity') + '</div><div><label>In</label><div class="chips">' + UNITS.map(function (u) { return pk('qoUnit', u[0], (it.aform || 'loose') === u[0], u[1]); }).join('') + '</div></div></div>';
      } else if (it && /muck/.test(it.svc)) {
        o = '<div class="qo-o"><label for="qoN">How many loads</label>' + numBox('How many loads') + '</div>';
      } else if (it) o = '<p class="qo-hint">' + h(itemTxt(it)) + '. Change it on the full order form.</p>';
      return '<div class="qo-sec qo-what"><small>What they want</small>' + tabs + (it ? '<div class="qo-opts">' + o + '</div>' : '<p class="qo-hint">Pick the service and its options open up.</p>') + '</div>';
    }
    function unitWord(it, n) {
      if (it.svc === 'aggregates') return it.aform === 'tonnes' ? (n > 1 ? 'tonnes' : 'tonne') : it.aform === 'bags' ? (n > 1 ? 'bulk bags' : 'bulk bag') : (n > 1 ? 'loads' : 'load');
      if (/grab|muck/.test(it.svc)) return (it.half ? 'half ' : '') + (n > 1 ? 'loads' : 'load');
      return n > 1 ? 'skips' : 'skip';
    }
    function rightHtml() {
      var r = calc(), c = Q.cust === 'new' ? null : CS.cust(Q.cust), stop = c && c.stop, it = Q.item;
      var needName = !c && !Q.name.trim() ? '<div class="note qo-need">' + ic('user') + '<span>Put the customer\'s name in' + (Q.pc ? ' (the postcode is in)' : '') + '.</span></div>' : '';
      if (stop) return '<div class="xwstop">' + ic('lock') + '<span><b>On stop. Speak to the accounts team.</b><small>Prices are hidden while this customer is on stop.</small></span></div>';
      if (!it) return needName + '<div class="note">' + ic('list') + '<span>Pick what they want and the best partner and price show here.</span></div>';
      if (it.svc === 'aggregates' && it.prod === 'other' && !String(it.pname || '').trim()) return needName + '<div class="note">' + ic('pencil') + '<span>Type the material and the price shows here.</span></div>';
      if (!r || !r.pc || r.pc.replace(/\s/g, '').length < 5) return needName + '<div class="note">' + ic('map-pin') + '<span>Put the site postcode in and the best partner and price show here.</span></div>';
      if (!r.pick) return needName + '<div class="note">' + ic('alert') + '<span>No partner on file covers ' + h(CS.outward(r.pc)) + ' for ' + h(itemTxt(it).toLowerCase()) + ' yet.</span></div><button type="button" class="btn pri qo-find" data-act="qoFind">' + ic('search') + 'Find a partner for ' + h(CS.outward(r.pc)) + '</button>';
      var cr = c ? CS.credit(c.id, r.sell) : null, n = Number(it.qty) || 1;
      var each = n > 1 ? '<p class="qo-each">' + n + ' ' + unitWord(it, n) + ' at ' + money(r.sell / n) + ' each</p>' : '';
      return needName + '<div class="qo-sup"><small>Partner</small>' + r.ranked.slice(0, 3).map(function (x, i) {
          return '<button type="button" class="qo-p' + (x.sup.id === r.pick.sup.id ? ' on' : '') + '" data-act="qoSup" data-v="' + x.sup.id + '"><b>' + h(x.sup.name) + (i === 0 ? ' <span class="tag ok">Best pick</span>' : '') + '</b><small>' + x.sup.onTime + '% on time · ' + (x.sup.rating ? x.sup.rating + ' stars · ' : '') + 'cost ' + money(x.cost) + '</small></button>';
        }).join('') + '</div>' +
        '<div class="qo-money"><div><small>Price</small><b>' + money(r.sell) + '</b></div><div><small>Partner</small><b>' + money(r.cost) + '</b></div><div class="m"><small>Margin</small><b>' + money(r.margin) + ' <i>' + String(CS.pct(r.margin, r.sell)).replace(/%$/, '') + '%</i></b></div></div>' + each +
        (it.prod === 'other' ? '<p class="qo-each">' + h(it.pname) + ' is priced at the Type 1 rate. Check it with ' + h(r.pick.sup.name) + ' before it goes.</p>' : '') +
        (cr && cr.hold ? '<div class="note" style="background:var(--bad-l)">' + ic('alert') + '<span><b>' + h(c.name) + ' are on hold.</b> ' + h(cr.why) + ' You can still place it, it is your call.</span></div>' : '') +
        '<p class="qo-auto">' + ic('sparkles') + '<span>Enter books ' + h(CS.itemText(itemOf(it))) + ' with ' + h(r.pick.sup.name) + ', raises the invoice and sends ' + h(c ? c.first : 'the customer') + ' the confirmation' + (c ? ' to ' + h(c.email) : '') + '. ' + (payOf(c) === 'account' ? 'On their account.' : 'With a pay by card link.') + '</span></p>';
    }
    function ready() {
      if (!Q || !Q.cust) return false;
      var r = calc(), c = Q.cust === 'new' ? null : CS.cust(Q.cust);
      return !!(r && r.pick && !(c && c.stop) && Q.day != null && (c || Q.name.trim()));
    }
    function footHtml() {
      return '<button class="btn" data-act="qoFull">' + ic('file-text') + 'Full order form</button><span class="sp"></span><button class="btn" data-act="close">Cancel</button><button class="btn pri lg" id="qoGo" data-act="qoPlace"' + (ready() ? '' : ' disabled') + '>' + ic('send') + 'Place order <kbd>Enter</kbd></button>';
    }
    /* price, partner and the button follow a typed number or postcode without redrawing the box being typed in */
    function paintRight() { var r = document.querySelector('#qoB .qo-r'), f = $('#qoF'); if (r) r.innerHTML = rightHtml(); if (f) f.innerHTML = footHtml(); var nm = document.getElementById('qoName'); if (nm && nm.parentNode) nm.parentNode.classList.toggle('need', !Q.name.trim() && !!Q.pc); setTimeout(persist, 0); }
    function setQty(v) { var it = Q.item; if (!it) return; it.qty = Math.max(1, Math.min(maxQty(it), Math.round(Number(v)) || 1)); }
    /* typing in the boxes inside the order: one listener for them all */
    function wire(B) {
      if (!B || B.__qo) return; B.__qo = true;
      B.addEventListener('input', function (e) {
        var el = e.target, id = el.id; if (!Q) return; arm();
        if (id === 'qoName') { Q.name = el.value; paintRight(); }
        else if (id === 'qoPh') { Q.phone = el.value; persist(); }
        else if (id === 'qoPc') { Q.pc = el.value.toUpperCase(); Q.sup = null; paintRight(); }
        else if (id === 'qoN' && Q.item) { var d = el.value.replace(/[^\d]/g, ''); if (d !== el.value) el.value = d; if (d) { setQty(d); Q.repeat = false; Q.sup = null; paintRight(); var mn = document.querySelector('#qoB [data-act="qoNum"][data-v="-1"]'); if (mn) mn.disabled = Q.item.qty <= 1; } }
        else if (id === 'qoAgg' && Q.item) {
          var v = el.value, hit = Object.keys(CS.AGG).filter(function (p) { return CS.AGG[p][0].toLowerCase() === v.trim().toLowerCase(); })[0];
          Q.repeat = false; Q.sup = null;
          if (hit) { Q.item.prod = hit; delete Q.item.pname; draw(); refocus(); return; }
          Q.item.pname = v; paintRight();
        }
      });
      B.addEventListener('change', function (e) {
        var el = e.target; if (!Q) return;
        if (el.id === 'qoN' && Q.item) el.value = Q.item.qty || 1;
        /* a postcode typed in the name box moves to Site postcode */
        if (el.id === 'qoName' && !Q.pc && pcLike(el.value)) { Q.pc = pcLike(el.value); Q.name = ''; Q.sup = null; draw(); setTimeout(function () { var n = $('#qoName'); if (n) n.focus(); }, 0); }
      });
      B.addEventListener('keydown', function (e) {
        if (e.key !== 'Enter' || !Q || !/^qo(Name|Pc|Ph|N|Agg)$/.test(e.target.id)) return;
        e.preventDefault();
        if (e.target.id === 'qoName' && !Q.pc && pcLike(e.target.value)) { Q.pc = pcLike(e.target.value); Q.name = ''; Q.sup = null; draw(); setTimeout(function () { var n = $('#qoName'); if (n) n.focus(); }, 0); return; }
        place();
      });
    }
    /* redraw without losing the caret in the field being typed in */
    function redrawKeep(id) { var el = document.getElementById(id), pos = el ? el.selectionStart : null; draw(); var n = document.getElementById(id); if (n) { n.focus(); try { n.setSelectionRange(pos, pos); } catch (e) {} } }
    function recentCust() {
      var seen = {}, out = [];
      CS.S.jobs.slice().sort(function (a, b) { return (b.bookedAt || 0) - (a.bookedAt || 0) || b.day - a.day; }).forEach(function (j) { var c = CS.cust(j.cust); if (c && !seen[c.id] && out.length < 5) { seen[c.id] = 1; out.push(c); } });
      return out;
    }
    /* the cursor goes back at once (a key pressed straight after a tap must not get lost) */
    function refocus() { var i = Q && Q.cust === 'new' ? null : $('#qoQ'); if (Q && Q.item && Q.item.prod === 'other' && !String(Q.item.pname || '').trim()) i = $('#qoAgg') || i; if (i) i.focus(); }

    /* ---------- placing: the same engine as the full form ---------- */
    function place() {
      if (!Q || !Q.cust) return;
      var r = calc(), c = Q.cust === 'new' ? null : CS.cust(Q.cust);
      function go(sel) { var x = $(sel); if (x) { x.focus(); x.classList.remove('qo-flash'); void x.offsetWidth; x.classList.add('qo-flash'); } }
      if (c && c.stop) return;
      if (!c && !Q.name.trim()) { go('#qoName'); return; }
      if (!c && String(Q.pc || '').replace(/\s/g, '').length < 5) { go('#qoPc'); return; }
      if (!Q.item) { go('#qoB .qo-svc'); return; }
      if (Q.item.prod === 'other' && !String(Q.item.pname || '').trim()) { go('#qoAgg'); return; }
      if (!r || !r.pick || Q.day == null) return;
      var it = Q.item, pre = { svc: it.svc, size: it.size || 8, qty: it.qty || '', day: Q.day, time: Q.time, sup: r.pick.sup.id, pay: payOf(c) };
      ['prod', 'aform', 'mix', 'ctype', 'pump', 'mat', 'half', 'pname'].forEach(function (k) { if (it[k] != null && it[k] !== false) pre[k] = it[k]; });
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
    A.qoRepeat = function () { if (!Q || !Q.hist || !Q.hist.last) return; var l = Q.hist.last, c = CS.cust(Q.cust); Q.item = withMat(jobItem(l)); Q.repeat = true; Q.time = l.eta || Q.time; if (c && c.sites[l.site]) Q.site = l.site; Q.sup = null; draw(); refocus(); };
    A.qoItem = function (el) { try { Q.item = withMat(JSON.parse(el.dataset.it)); } catch (e) { return; } Q.repeat = false; Q.sup = null; draw(); refocus(); };
    /* the service first; switching keeps the waste type where it still fits */
    function edit(fn) { if (!Q || !Q.cust) return; arm(); fn(Q.item); Q.repeat = false; Q.sup = null; draw(); refocus(); }
    A.qoSvc = function (el) { var k = el.dataset.v; edit(function (it) { if (kindOf(it) !== k) Q.item = freshItem(k, it) || it; }); };
    A.qoSize = function (el) { edit(function (it) { it.size = Number(el.dataset.v); }); };
    A.qoMat = function (el) { edit(function (it) { it.mat = el.dataset.v; }); };
    A.qoHalf = function (el) { edit(function (it) { if (el.dataset.v === '1') it.half = true; else delete it.half; }); };
    A.qoProd = function (el) { edit(function (it) { it.prod = el.dataset.v; if (it.prod !== 'other') delete it.pname; }); if (el.dataset.v === 'other') { var x = $('#qoAgg'); if (x) x.focus(); } };
    A.qoUnit = function (el) { edit(function (it) { var to = el.dataset.v, from = it.aform || 'loose', n = it.qty || 1; if (to === from) return; it.aform = to; it.qty = to === 'tonnes' ? (from === 'loose' ? n * 20 : 10) : to === 'loose' ? (from === 'tonnes' ? Math.max(1, Math.ceil(n / 20)) : 1) : 1; }); };
    A.qoNum = function (el) { edit(function (it) { setQty((it.qty || 1) + Number(el.dataset.v)); }); };
    A.qoDay = function (el) { Q.day = Number(el.dataset.v); draw(); refocus(); };
    A.qoTime = function (el) { Q.time = el.dataset.v; draw(); refocus(); };
    A.qoSup = function (el) { Q.sup = el.dataset.v; draw(); refocus(); };
    A.qoPlace = function () { place(); };
    /* nobody covers the postcode: straight to Find a supplier for that postcode and service */
    A.qoFind = function () {
      if (!Q || !Q.item) return; var it = Q.item, pc = pcOf();
      try { A.close(); } catch (e) {} Q = null; persist();
      UI.ui.wf = null; UI.ui.find = { pc: CS.outward(pc), svc: it.svc, size: it.size || 8, sort: 'best' }; A.go({ dataset: { v: 'find' } });
    };
    A.qoFull = function () {
      var q = Q, pre = null;
      if (q && q.cust && q.cust !== 'new') { var c = CS.cust(q.cust); pre = { cust: c.id, site: q.site, cname: c.contact, cphone: c.phone, day: q.day, time: q.time, pay: payOf(c) }; if (q.item) { pre.svc = q.item.svc; pre.size = q.item.size || 8; pre.qty = q.item.qty || ''; ['prod', 'aform', 'mat', 'half', 'pname'].forEach(function (k) { if (q.item[k] != null && q.item[k] !== false) pre[k] = q.item[k]; }); } }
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
    window.ECOQUICK = { open: open, matches: matches, history: history, pcLike: pcLike, state: function () { return Q; } };
  }
  start(0);
})();
