/* New order in the order of a real phone call (Jack, 6 Dec):
   1 the postcode of the job (the cursor starts there), 2 the full address, 3 the service and its own options,
   4 the price and partner (the quote), with Save as a quote or carry on to book, 5 the customer and the best number for the job,
   6 the day, 7 how they pay, then Place order: all booked.
   Save as a quote logs it in Quotes ("Quote added"): nothing is booked and nothing goes to a partner. A saved quote opens with
   Place order, which carries everything over, so nothing is typed twice.
   The first box also finds a customer you know (name, contact, phone or one of their site postcodes): three letters, Enter,
   and their last order is ready to repeat with the site, partner, next working day and time filled. Enter places it.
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
    function tx(v) { return String(v == null ? '' : v).trim(); }
    var TIMES = ['AM (8 to 12)', 'PM (12 to 4)'];   /* 16 Dec, rule 1: suppliers give AM or PM, never a 2 hour window */
    function amPm(t) { return TIMES.indexOf(t) >= 0 ? t : /^(12|1|2|3|4)\b|PM|afternoon/i.test(String(t || '')) ? TIMES[1] : TIMES[0]; }
    /* what they want: the service first, then its own options */
    var MATS = ['Mixed general', 'Soil and stones', 'Concrete and rubble', 'Green waste', 'Wood', 'Plasterboard', 'Metal'], HEAVY = /soil|concrete|rubble/i;
    var GRABMATS = ['Soil and stones', 'Concrete and rubble', 'Mixed general', 'Green waste'];
    var SKIPS = [2, 4, 6, 8, 10, 12, 14, 16], ROROS = [20, 30, 35, 40];
    var KINDS = [['skip', 'Skip', 'skip'], ['grab', 'Grab lorry', 'backhoe'], ['agg', 'Aggregates', 'stack'], ['roro', 'RoRo', 'truck']];
    var UNITS = [['tonnes', 'Tonnes'], ['loose', 'Loads (20t)'], ['bags', 'Bulk bags']];
    var PAYS = [['card', 'Card now'], ['link', 'Invoice now'], ['account', 'Invoice after the job'], ['weekly', 'Weekly invoice']];
    var WEEKLY = { c1: 1 };   /* customers invoiced once a week (Whitlow) */
    var WHEN = { card: 'booking', link: 'booking', account: 'completion', weekly: 'weekly' };   /* 16 Dec, Jack: now, or on delivery / job done */   /* three choices, short (run-through 7 Dec, item 5) */
    function kindOf(it) { if (!it) return ''; if (it.svc === 'skip') return it.size >= 20 ? 'roro' : 'skip'; if (it.svc === 'grab') return 'grab'; if (it.svc === 'aggregates') return 'agg'; return it.svc; }
    /* the waste stream goes on the order and the transfer note; one not given yet is the service's usual */
    function withMat(it) {
      if (!it || it.matO) return it;   /* Other: the material they typed */
      if (it.svc === 'skip' && MATS.indexOf(it.mat) < 0) it.mat = 'Mixed general';
      if (it.svc === 'grab' && GRABMATS.indexOf(it.mat) < 0) it.mat = 'Soil and stones';
      return it;
    }
    function freshItem(k, old) {
      var mat = old && !old.matO && old.matPick && old.mat;
      if (k === 'skip') return withMat({ svc: 'skip', size: 8, qty: 1, mat: mat });
      if (k === 'roro') return withMat({ svc: 'skip', size: 40, qty: 1, mat: mat });
      if (k === 'grab') return withMat({ svc: 'grab', qty: 1, mat: mat });
      if (k === 'agg') return { svc: 'aggregates', prod: 't1', aform: 'loose', qty: 1 };
      return null;
    }
    function maxQty(it) { return it.svc === 'aggregates' && it.aform === 'tonnes' ? 999 : it.svc === 'skip' ? 20 : 99; }
    /* a postcode or a phone number typed in */
    function pcLike(t) {
      var s = String(t || '').toUpperCase().replace(/\s+/g, '');
      if (/^[A-Z]{1,2}\d[A-Z\d]?\d[A-Z]{2}$/.test(s)) return s.slice(0, -3) + ' ' + s.slice(-3);
      if (/^[A-Z]{1,2}\d[A-Z\d]?$/.test(s)) return s;
      return '';
    }
    function fullPc(t) { var s = String(t || '').toUpperCase().replace(/\s+/g, ''); return /^[A-Z]{1,2}\d[A-Z\d]?\d[A-Z]{2}$/.test(s) ? s.slice(0, -3) + ' ' + s.slice(-3) : ''; }
    function phoneLike(t) { var s = String(t || '').trim(); return /^(\+44|0)[\d\s]{8,}$/.test(s) ? s : ''; }
    var Q = null;   /* the order on screen */
    (function () { if (document.getElementById('qoCss16')) return; var st = document.createElement('style'); st.id = 'qoCss16';
      st.textContent = '#layer .qo .qo-later{display:none!important}.qo-qa{display:flex;flex-wrap:wrap;align-items:center;gap:8px 12px}.qo-qa .btn{flex:0 0 auto}.qo-qa-t{font-size:12.5px;color:var(--mut,#6B6488);flex:1;min-width:180px}.qo-nwe{margin-top:10px}@media (max-width:720px){.qo-qa .btn{align-self:stretch;justify-content:center}}';
      document.head.appendChild(st); })();

    /* ---------- the item, the price and the partner ---------- */
    function itemOf(d) {
      var it = { svc: d.svc, qty: 1 }, n = Number(d.qty) || 1;
      if (d.svc === 'skip') { it.size = Number(d.size) || 8; if (n > 1) it.qty = Math.round(n); }
      if (/grab|muck|aggregates/.test(d.svc)) it.qty = n;
      if (/welfare|container|toilet|plant/.test(d.svc)) it.weeks = Number(d.weeks) || n;
      if (d.svc === 'fencing') { it.panels = Number(d.panels) || n; it.weeks = 4; }
      if (d.svc === 'sweeper') it.hours = Number(d.hours) || n;
      if (d.svc === 'concrete') { it.m3 = Number(d.m3) || n; it.mix = d.mix || 'C25'; it.ctype = d.ctype || 'readymix'; it.pump = !!d.pump; }
      if (d.svc === 'aggregates') { it.prod = d.prod || 't1'; it.aform = d.aform || 'loose'; }
      if (d.svc === 'container') it.ft = 20;
      if (d.mat && /skip|grab|muck/.test(d.svc)) { it.mat = d.mat; if (d.matO) it.matO = true; }
      if (d.svc === 'grab' && d.half) it.half = true;
      if (d.svc === 'aggregates' && d.prod === 'other') it.pname = String(d.pname || '').trim();
      return it;
    }
    function itemKey(it) { return [it.svc, it.size || '', it.prod || '', it.aform || '', it.pname || '', it.mat || '', it.matO ? 'o' : '', it.half ? 'h' : '', it.qty || 1].join('|'); }
    function itemTxt(it) {
      var t = CS.itemText(itemOf(it)).replace(/^(an|a|one) /i, '');
      if (it.mat && /skip|grab/.test(it.svc)) t += ', ' + it.mat.toLowerCase();
      return t.charAt(0).toUpperCase() + t.slice(1);
    }
    function known() { return Q && Q.cust && Q.cust !== 'new' ? CS.cust(Q.cust) : null; }
    /* one of a known customer's own sites, or null when the job is at a new address */
    function onSite() { var c = known(); return c && Q.site !== 'other' && c.sites[Q.site] ? c.sites[Q.site] : null; }
    function pcOf() { if (!Q) return ''; var s = onSite(); return s ? s.pc : (Q.pc || ''); }
    function addrLine() {
      var hs = tx(Q.house), rd = tx(Q.addr), line = hs && rd ? (/^\d+[a-z]?$/i.test(hs) ? hs + ' ' + rd : hs + ', ' + rd) : (hs || rd);
      return [line, tx(Q.town)].filter(Boolean).join(', ');
    }
    function mgTxt(r) { return money(r.margin) + ' <i>' + String(CS.pct(r.margin, r.sell)).replace(/%$/, '') + '%</i>'; }
    function calc() {
      if (!Q || !Q.item) return null;
      if (Q.item.svc === 'aggregates' && Q.item.prod === 'other' && !tx(Q.item.pname)) return null;
      if (Q.item.matO && !tx(Q.item.mat)) return null;
      var pc = tx(pcOf()); if (pc.replace(/\s/g, '').length < 5) return { pc: pc, ranked: [], pick: null };
      var ranked = CS.lookup(pc, itemOf(Q.item)), pick = ranked.filter(function (r) { return r.sup.id === Q.sup; })[0] || ranked[0] || null;
      var own = pick && Q.qsell == null ? ownRate() : null;
      var sell = Q.qsell != null ? Q.qsell : own != null ? own : (pick ? pick.sell : 0), cost = Q.qcost != null ? Q.qcost : (pick ? pick.cost : 0);
      var ro = pick ? CS.roro(pick.sup, itemOf(Q.item)) : null;
      if (ro && Q.ro && Q.roKey === roKey(pick)) { ro = Object.assign({}, ro, Q.ro); ro.made = ro.sell - ro.cost; }
      return { pc: pc, ranked: ranked, pick: pick, sell: sell, cost: cost, margin: pick ? sell - cost : 0, ro: ro, own: own != null };
    }
    function sellWord(r) { return Q.qsell != null ? 'Customer price' : r.own ? 'Their rate' : 'Suggested price'; }
    function ownRate() {
      var c = known(); if (!c || !Q.item) return null;
      var k = itemKey(withMat(JSON.parse(JSON.stringify(Q.item)))), n = Number(Q.item.qty) || 1, s = onSite() ? Q.site : -1;
      var mine = CS.S.jobs.filter(function (j) { return j.cust === c.id && j.svc && j.sell > 0 && itemKey(withMat(jobItem(j))) === k; }).sort(function (a, b) { return (b.bookedAt || 0) - (a.bookedAt || 0) || b.day - a.day; });
      var j = mine.filter(function (x) { return x.site === s; })[0] || mine[0]; if (!j) return null;
      return Math.round(j.sell / (Number(j.qty) || 1) * n);
    }
    /* Ben, 8 Dec: "just one screen": the order to the partner and the invoice to the customer, with the margin, in one line */
    function po3(r) { return ic('file-text') + '<span>PO to partner <b>' + money(r.cost) + '</b>, invoice to customer <b>' + money(r.sell) + '</b>, gross profit <b>' + money(r.sell - r.cost) + '</b></span>'; }
    function roKey(pick) { return (pick ? pick.sup.id : '') + '|' + (Q.item ? Q.item.size + '|' + Q.item.qty : ''); }
    function roGp(r) { return 'Gross profit on this job: <b>' + money(r.margin) + '</b> on the flat rate, plus <b>' + money(r.ro.made) + '</b> made per tonne over ' + r.ro.allow + ' tonnes.'; }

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
    function jobItem(j) { var it = { svc: j.svc, qty: j.qty || 1 }; ['size', 'prod', 'aform', 'weeks', 'panels', 'hours', 'm3', 'mix', 'ctype', 'pump', 'mat', 'matO', 'half', 'pname'].forEach(function (k) { if (j[k] != null) it[k] = j[k]; }); return it; }
    function nextDay() { return CS.wd(1); }
    function dayChips() { var out = [0, CS.wd(1), CS.wd(2), CS.wd(3)]; if (Q && Q.day != null && out.indexOf(Q.day) < 0) out.push(Q.day); return out.filter(function (d, i) { return out.indexOf(d) === i; }); }
    function dayLbl(d) { return d === 0 ? 'Today' : d === 1 ? 'Tomorrow' : CS.fmtDay(d); }
    function payOf(c) { if (c && c.invWhen) return { booking: 'link', completion: 'account', weekly: 'weekly' }[c.invWhen] || 'link'; if (c && WEEKLY[c.id]) return 'weekly'; return c && !/card/i.test(c.terms || '') ? 'account' : 'link'; }
    function me() { return CS.meId(); }

    /* ---------- search: a customer, contact, phone or one of their site postcodes ---------- */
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

    /* ---------- the postcode finds the road (postcodes.io for the place, OpenStreetMap for the road) ---------- */
    var PCC = {};
    function pcKey(v) { return fullPc(v).replace(/\s/g, ''); }
    function addrSt() {
      var k = pcKey(pcOf()), x = k && PCC[k]; if (!x || onSite()) return '';
      if (x.st === 'busy') return '<span class="xwspin" aria-hidden="true"></span>Finding the road...';
      if (x.st === 'ok') return ic('check') + 'Found from the postcode';
      return '<span class="xwpcbad">Address not found. Type it in.</span>';
    }
    function paintAddrSt() { var s = $('#qoAddrSt'); if (s) s.innerHTML = addrSt(); }
    function addrFill(k) {
      var x = PCC[k]; if (!Q || !x || pcKey(pcOf()) !== k || onSite()) return;
      if (x.st === 'ok') {
        if (!tx(Q.addr) || Q.addr === Q.addrAuto) { Q.addr = x.road; Q.addrAuto = x.road; var a = $('#qoAddr'); if (a && a.value !== x.road) a.value = x.road; }
        if (x.town && (!tx(Q.town) || Q.town === Q.townAuto)) { Q.town = x.town; Q.townAuto = x.town; var t = $('#qoTown'); if (t && t.value !== x.town) t.value = x.town; }
        paintQuote();
      }
      paintAddrSt(); persist();
    }
    function getJ(u) {
      var ac = window.AbortController ? new AbortController() : null, tm = setTimeout(function () { if (ac) ac.abort(); }, 7000);
      return fetch(u, ac ? { signal: ac.signal } : undefined).then(function (r) { clearTimeout(tm); if (!r.ok) throw new Error('http ' + r.status); return r.json(); }, function (e) { clearTimeout(tm); throw e; });
    }
    function addrLook() {
      var k = pcKey(pcOf()); if (!k || onSite()) { paintAddrSt(); return; }
      if (PCC[k]) { if (PCC[k].st === 'busy') paintAddrSt(); else addrFill(k); return; }
      var x = PCC[k] = { st: 'busy' }, town0 = ''; paintAddrSt();
      try {
        getJ('https://api.postcodes.io/postcodes/' + encodeURIComponent(k)).then(function (j) {
          var r = j && j.result; if (!r || r.latitude == null || r.longitude == null) throw new Error('no result');
          town0 = r.admin_district || r.parish || '';
          return getJ('https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=' + r.latitude + '&lon=' + r.longitude + '&zoom=17');
        }).then(function (n) {
          var a = (n && n.address) || {}; if (!a.road) throw new Error('no road');
          x.st = 'ok'; x.road = a.road; x.town = a.town || a.village || a.city || town0; addrFill(k);
        }).catch(function () { x.st = 'fail'; addrFill(k); });
      } catch (e) { x.st = 'fail'; addrFill(k); }
    }

    /* ---------- opening ---------- */
    function blank() {
      return { text: '', hits: [], hi: 0, drop: false, cust: '', site: 'other', pc: '', house: '', addr: '', town: '', item: null, sup: null,
        name: '', phone: '', contact: 'same', cname: '', cphone: '', day: nextDay(), time: 'AM (8 to 12)', pay: 'link', repeat: false, mode: 'book', qsell: null, quote: null, kind: 'order', mine: false };
    }
    function open(pre) {
      Q = blank();
      var isQ = !!(pre && pre.kind === 'quote'); if (isQ) { Q.kind = 'quote'; Q.mode = 'quote'; }
      var ttl = isQ ? 'New quote' : 'New order';
      document.getElementById('layer').innerHTML = '<div class="scrim" data-act="close"></div><div class="modal wide qo' + (isQ ? ' qo-isq' : '') + '" role="dialog" aria-label="' + ttl + '"><div class="mhd"><h2>' + ttl + '</h2><button class="iconbtn" data-act="close" aria-label="Close">' + ic('x') + '</button></div>' +
        '<div class="mbd"><div class="qo-st qo-st1"><div class="qo-h"><i>1</i>Postcode of the job</div><div class="qo-s">' + ic('map-pin') + '<input id="qoQ" autocomplete="off" spellcheck="false" autocapitalize="characters" placeholder="Postcode of the job, or a customer you know" aria-label="Postcode of the job, or a customer you know"></div><div id="qoD"></div></div><div id="qoB"></div></div>' +
        '<div class="mft" id="qoF"></div></div>';
      var inp = $('#qoQ');
      inp.addEventListener('input', function () { arm(); typed(inp.value); });
      inp.addEventListener('keydown', key);
      var md = document.querySelector('#layer .modal.qo');
      wire(md);
      if (pre && pre.cust && CS.cust(pre.cust)) { pickCust(pre.cust, 0); Q.mine = true; } else draw();
      /* a quote started from the price book or Ask: the area and the size are already in */
      if (pre && (pre.svc || pre.pc)) {
        if (pre.svc === 'skip') Q.item = withMat({ svc: 'skip', size: Number(pre.size) || 8, qty: 1 });
        else if (pre.svc === 'grab' || pre.svc === 'muck') Q.item = withMat({ svc: 'grab', qty: 1 });
        else if (pre.svc === 'aggregates') Q.item = freshItem('agg');
        if (pre.pc) { inp.value = pre.pc; typed(pre.pc); Q.drop = false; paintDrop(); }
        draw();
      }
      window.ECOSW.start(); Q.armed = !(pre && pre.cust);
      inp.focus();
    }
    /* the clock starts at the first key or tap, so talking over an open screen never counts */
    function arm() { if (Q && Q.armed) { Q.armed = false; window.ECOSW.start(); } }
    /* typing in the first box: a postcode goes straight in as the job's postcode, anything else searches the customers */
    function typed(v) {
      if (!Q) return;
      Q.text = v; Q.drop = !!tx(v);
      var fp = fullPc(v), c = known(), had = fullPc(pcOf());
      /* 16 Dec, Jack: a new site can't know the customer. Only a customer the user picked in this order stays on it */
      if (fp && c && !Q.mine) { Q.cust = ''; Q.hist = null; Q.repeat = false; Q.item = null; Q.site = 'other'; Q.pay = 'link'; Q.time = 'AM (8 to 12)'; c = null; draw(); var i0 = $('#qoQ'); if (i0 && i0.value !== v) i0.value = v; }
      if (fp) {
        if (c) { var at = -1; c.sites.forEach(function (s, i) { if (fullPc(s.pc) === fp) at = i; }); if (at >= 0) { Q.site = at; Q.drop = false; } else { Q.site = 'other'; Q.pc = fp; } }
        else Q.pc = fp;
        Q.sup = null; if (had && had !== fp) Q.qsell = null; Q.qcost = null;   /* a quote with no postcode yet keeps its quoted price */
      } else if (!onSite()) Q.pc = '';
      Q.hits = matches(v);
      var exact = fp ? Q.hits.map(function (x) { return fullPc(x.c.sites[x.site].pc); }).indexOf(fp) : -1;
      Q.hi = fp ? Q.hits.length : 0;   /* 16 Dec: a postcode is a new job unless the user taps a customer listed with it, never assumed */
      if (fp && exact > 0) { var e = Q.hits.splice(exact, 1)[0]; Q.hits.unshift(e); }
            paintDrop(); paintAddr(); paintQuote(); addrLook(); reveal();
    }
    function key(e) {
      if (!Q) return;
      if (e.key === 'ArrowDown' && Q.drop && Q.hits.length) { e.preventDefault(); Q.hi = Math.min(Q.hits.length, Q.hi + 1); paintDrop(); return; }
      if (e.key === 'ArrowUp' && Q.drop && Q.hits.length) { e.preventDefault(); Q.hi = Math.max(0, Q.hi - 1); paintDrop(); return; }
      if (e.key !== 'Enter') return;
      e.preventDefault(); e.stopPropagation();
      var t = tx(Q.text);
      if (Q.drop && t) {
        if (Q.hi < Q.hits.length) { pickCust(Q.hits[Q.hi].c.id, Q.hits[Q.hi].site); Q.mine = e.isTrusted !== false; return; }
        if (fullPc(t)) { pcIn(); return; }
        if (pcLike(t)) { go('#qoQ'); note('Put the full postcode in, all of it, for example L37 4HN.'); return; }
        if (t.length >= 2) { newCust(); return; }
        return;
      }
      enter();
    }
    /* the postcode is in: on to the address */
    function pcIn() {
      Q.drop = false; Q.text = fullPc(Q.text) || Q.text; var i = $('#qoQ'); if (i) i.value = Q.text;
      draw(); addrLook();
      if (!onSite()) go('#qoHouse', true); else enter();
    }
    function pickCust(id, site) {
      var c = CS.cust(id), H = history(id); Q.cust = id; Q.hits = []; Q.hi = 0; Q.hist = H; Q.sup = null; Q.drop = false; Q.qsell = null; Q.qcost = null; Q.mode = Q.kind === 'quote' ? 'quote' : 'book';
      Q.contact = 'same'; Q.cname = ''; Q.cphone = ''; Q.pay = payOf(c); Q.name = ''; Q.phone = '';
      Q.item = null; Q.repeat = false; Q.site = site;   /* 16 Dec, Jack: what they want is picked with the service buttons every time */
      if (site && c.sites[site]) Q.site = site;
      if (!c.sites[Q.site]) Q.site = 0;
      Q.text = c.sites[Q.site] ? c.sites[Q.site].pc : ''; Q.pc = '';
      Q.day = nextDay(); draw();
      var x = $('#qoQ'); if (x) { x.value = Q.text; x.focus(); }
    }
    /* someone the system does not know yet: the name (or phone number) typed in goes on the customer, never the postcode */
    function newCust() {
      var t = tx(Q.text), ph = phoneLike(t), c = known(), s = onSite();
      if (s) { Q.pc = fullPc(s.pc); Q.addr = s.name; }
      Q.cust = 'new'; Q.site = 'other'; Q.hist = null; Q.repeat = false; Q.drop = false; Q.hits = [];
      if (c) { Q.item = Q.item; Q.contact = 'same'; }
      if (ph) Q.phone = ph; else Q.name = t;
      Q.text = Q.pc || ''; Q.pay = 'link';
      var i = $('#qoQ'); if (i) i.value = Q.text;
      draw(); if (!Q.pc) go('#qoQ', true); else enter();
    }
    function pk(act, v, on, label, x) { return '<button type="button" class="pk' + (on ? ' on' : '') + '" data-act="' + act + '" data-v="' + h(v) + '"' + (x || '') + '>' + label + '</button>'; }
    /* a half-done order survives a reload */
    function persist() { try { if (Q) sessionStorage.setItem('eco-qo', JSON.stringify({ at: Date.now(), q: Q })); else sessionStorage.removeItem('eco-qo'); } catch (e) {} }

    /* ---------- drawing ---------- */
    function step(n, title, body, cls, id) { return '<section data-n="' + n + '" class="qo-st' + (cls ? ' ' + cls : '') + '"' + (id ? ' id="' + id + '"' : '') + '><div class="qo-h"><i>' + n + '</i>' + title + '</div>' + body + '</section>'; }
    function paintDrop() {
      var d = $('#qoD'); if (!d || !Q) return;
      var t = tx(Q.text), c = known();
      if (!Q.drop || !t) {
        d.innerHTML = !t && !Q.cust ? '<div class="qo-rec"><small>Or a customer you know</small><div class="chips">' + recentCust().map(function (x) { return '<button type="button" class="pk" data-act="qoPick" data-id="' + x.id + '" data-site="0">' + h(x.name) + '</button>'; }).join('') + '</div></div>' : '';
        return;
      }
      var list = Q.hits.map(function (x, i) {
        var cc = x.c, s = cc.sites[x.site] || cc.sites[0];
        return '<button type="button" class="qo-hit' + (i === Q.hi ? ' on' : '') + '" data-act="qoPick" data-id="' + cc.id + '" data-site="' + x.site + '"><b>' + h(cc.name) + '</b><small>' + h(cc.contact) + ' · ' + h(s.name) + ', ' + h(s.pc) + '</small>' + (i === Q.hi ? '<kbd>Enter</kbd>' : '') + '</button>';
      }).join('');
      var on = Q.hi >= Q.hits.length, fp = fullPc(t), pl = pcLike(t), ph = phoneLike(t), b, sm;
      if (fp) { b = (c ? 'New address for ' + h(c.name) + ' at ' : 'New job at ') + h(fp); sm = c ? 'Next, the full address' : 'Next, the full address, then who\'s the customer'; }
      else if (pl) { b = 'Postcode ' + h(pl) + '...'; sm = 'Put the full postcode in'; }
      else if (ph) { b = 'New customer on ' + h(ph); sm = 'Their number goes on the customer. Next, the postcode of the job'; }
      else { b = 'New customer: ' + h(t); sm = 'Their name goes on the customer. Next, the postcode of the job'; }
      var nw = t.length >= 2 ? '<button type="button" class="qo-hit qo-new' + (on ? ' on' : '') + '" data-act="qoNew">' + ic(fp || pl ? 'map-pin' : 'plus') + '<b>' + b + '</b><small>' + sm + '</small>' + (on && !(pl && !fp) ? '<kbd>Enter</kbd>' : '') + '</button>' : '';
      d.innerHTML = '<div class="qo-hits">' + list + nw + '</div>';
    }
    function draw() {
      var b = $('#qoB'), f = $('#qoF'); if (!b || !Q) { persist(); return; }
      Q.time = amPm(Q.time);
      setTimeout(persist, 0);
      paintDrop();
      var c = known(), H = Q.hist || { usual: [] }, last = H.last, top = '';
      if (Q.quote) {
        var qq = CS.quote(Q.quote);
        top = '<div class="note qo-fromq">' + ic('file-text') + '<span><b>From quote ' + h(Q.quote) + (Q.qsell != null ? ', ' + money(Q.qsell) + ' as quoted.' : '.') + '</b> Everything from the quote is filled in. Check the day and press Place order.' + (qq && Q.qsell == null ? ' The price has changed from the quote (' + money(qq.sell) + ') because the job changed.' : '') + '</span></div>';
      } else if (false && c && last && !c.stop) {
        var ls = CS.jobSite(last), on = Q.repeat;
        top = '<button type="button" class="qo-rep' + (on ? ' on' : '') + '" data-act="qoRepeat">' + ic('refresh') + '<span><small>Repeat last order for ' + h(c.name) + '</small><b>' + h(itemTxt(withMat(jobItem(last)))) + '</b><em>' + h(ls.name) + ', ' + h(ls.pc) + ' · last one ' + (last.day > 0 ? 'booked for ' : '') + h(/^(Today|Tomorrow)$/.test(CS.fmtDay(last.day)) ? CS.fmtDay(last.day).toLowerCase() : CS.fmtDay(last.day)) + ' with ' + h((CS.sup(last.sup) || {}).name || '') + '</em></span>' + (on ? '<kbd>Enter places it</kbd>' : '') + '</button>';
      }
      b.innerHTML = top + '<div class="qo-grid"><div class="qo-l">' + step(2, 'Full address', '<div id="qoAd">' + addrHtml() + '</div>') + whatHtml() + '</div>' +
        '<div class="qo-r">' + step(4, Q.kind === 'quote' ? 'The price' : 'The quote', '<div id="qoQt">' + quoteHtml() + '</div>', 'qo-st4') + custHtml() + whenHtml() + (Q.kind === 'quote' ? '' : payHtml()) + '</div></div>';
      f.innerHTML = footHtml();
      reveal();
    }
    /* 16 Dec, Jack: fewer things at once. A step shows once the one above it is done; nothing is rebuilt, so typing never loses its place */
    function reached() {
      if (!Q) return 7; if (Q.quote) return 7;
      var s = onSite(), n = 1;
      if (s || fullPc(pcOf())) n = 2; else return n;
      if (s || tx(Q.addr) || Q.mode === 'quote') n = 3; else return n;
      if (Q.item) n = 4; else return n;
      var r = calc(); if ((r && r.pick) || Q.mode === 'quote') n = 5; else return n;
      var c = known(); if (c || (tx(Q.name) && tx(Q.phone))) n = 7;
      return n;
    }
    function reveal() {
      var md = document.querySelector('#layer .modal.qo'); if (!md || !Q) return;
      var n = reached(); md.querySelectorAll('section.qo-st[data-n]').forEach(function (x) { x.classList.toggle('qo-later', Number(x.dataset.n) > n); });
      var r = md.querySelector('.qo-r'); if (r) r.classList.toggle('qo-later', n < 4);
    }
    function paintAddr() { var a = $('#qoAd'); if (!a || !Q) return; var keep = document.activeElement && a.contains(document.activeElement) ? document.activeElement.id : ''; if (keep) return; a.innerHTML = addrHtml(); }
    /* 2. the full address: a known customer's own sites, or the house, street and town (found from the postcode) */
    function addrHtml() {
      var c = known(), s = onSite(), pc = fullPc(pcOf());
      var sites = c ? '<div class="chips qo-sites">' + c.sites.map(function (x, i) { return pk('qoSite', i, Q.site === i, h(x.name) + ' <i>' + h(x.pc) + '</i>'); }).join('') + pk('qoSite', 'other', !s, ic('plus') + 'New address') + '</div>' : '';
      if (s) return sites + '<p class="qo-hint qo-adl">' + ic('map-pin') + h(s.name) + ', ' + h(s.pc) + '</p>';
      return sites + '<div class="qo-adr"><div class="qo-f qo-fh"><label for="qoHouse">House or unit</label><input id="qoHouse" value="' + h(Q.house) + '" placeholder="15, or Unit 4" autocomplete="off"></div>' +
        '<div class="qo-f"><label for="qoAddr">Street</label><input id="qoAddr" value="' + h(Q.addr) + '" placeholder="' + (pc ? 'Found from the postcode' : 'Postcode first') + '" autocomplete="off"></div>' +
        '<div class="qo-f"><label for="qoTown">Town</label><input id="qoTown" value="' + h(Q.town) + '" placeholder="' + (pc ? 'Found from the postcode' : '') + '" autocomplete="off"></div></div>' +
        '<div class="qo-adst" id="qoAddrSt" aria-live="polite">' + addrSt() + '</div>';
    }
    /* 3. What they want: Skip, Grab lorry, Aggregates or RoRo, then that service's own options */
    function orow(lbl, inner, cls) { return '<div class="qo-o' + (cls ? ' ' + cls : '') + '"><label>' + lbl + '</label><div class="chips">' + inner + '</div></div>'; }
    function numBox(lbl) {
      var it = Q.item;
      return '<span class="qo-num"><button type="button" class="pk" data-act="qoNum" data-v="-1" aria-label="One less"' + ((it.qty || 1) <= 1 ? ' disabled' : '') + '>&minus;</button><input id="qoN" inputmode="numeric" autocomplete="off" value="' + h(it.qty || 1) + '" aria-label="' + h(lbl) + '"><button type="button" class="pk" data-act="qoNum" data-v="1" aria-label="One more">+</button></span>';
    }
    function whatHtml() {
      var it = Q.item, k = kindOf(it), list = KINDS.slice(), c = known(), H = Q.hist || { usual: [] };
      if (it && !KINDS.some(function (x) { return x[0] === k; })) { var sv = CS.svc(it.svc); list.push([k, sv.short, sv.icon]); }
      var chips = c ? H.usual.map(function (u) { return u.it; }).filter(function (x, i, a) { return a.map(itemKey).indexOf(itemKey(x)) === i; }) : [];
      var usual = '' && chips.length ? '<div class="qo-usual"><small>Their usual</small><div class="chips">' + chips.map(function (x) { return pk('qoItem', itemKey(x), !Q.repeat && Q.item && itemKey(Q.item) === itemKey(x), h(itemTxt(x)), ' data-it="' + h(JSON.stringify(x)) + '"'); }).join('') + '</div></div>' : '';
      var tabs = '<div class="qo-svcs" role="group" aria-label="Service">' + list.map(function (x) {
        return '<button type="button" class="qo-svc' + (k === x[0] ? ' on' : '') + '" data-act="qoSvc" data-v="' + x[0] + '" aria-pressed="' + (k === x[0]) + '">' + ic(x[2]) + '<span>' + h(x[1]) + '</span></button>';
      }).join('') + '</div>';
      var o = '';
      if (k === 'skip' || k === 'roro') {
        o = orow('Size', (k === 'skip' ? SKIPS : ROROS).map(function (z) { return pk('qoSize', z, it.size === z, z + ' yard'); }).join('')) +
          orow(k === 'skip' ? 'Waste type' : 'Material', MATS.map(function (m) { return pk('qoMat', m, !it.matO && it.mat === m, h(m)); }).join('') + otherChip(it)) + otherBox(it) +
          '<div class="qo-o qo-o2"><div><label for="qoN">How many</label>' + numBox('How many') + '</div></div>';
        if (k === 'skip' && it.size > 8 && HEAVY.test(it.mat || '')) o += '<div class="note xwheavy qo-heavy" role="alert">' + ic('alert') + '<span><b>Too heavy to lift.</b> A ' + it.size + ' yard skip full of ' + h(it.mat.toLowerCase()) + ' is over the lorry\'s lifting weight. Suggest an 8 yard or smaller, or a grab.</span></div>';
      } else if (k === 'grab') {
        o = orow('Material', GRABMATS.map(function (m) { return pk('qoMat', m, !it.matO && it.mat === m, h(m)); }).join('') + otherChip(it)) + otherBox(it) +
          '<div class="qo-o qo-o2"><div><label for="qoN">How many loads</label>' + numBox('How many loads') + '</div><div><label>Load</label><div class="chips">' + pk('qoHalf', '0', !it.half, 'Full load') + pk('qoHalf', '1', !!it.half, 'Half load') + '</div></div></div>';
      } else if (k === 'agg') {
        var other = it.prod === 'other';
        o = orow('Material', Object.keys(CS.AGG).map(function (p) { return pk('qoProd', p, it.prod === p, h(CS.AGG[p][0])); }).join('') + pk('qoProd', 'other', other, ic('pencil') + 'Other')) +
          (other ? '<div class="qo-o qo-oth"><input id="qoAgg" list="qoAggL" value="' + h(it.pname || '') + '" placeholder="Type your own, for example 10mm limestone" autocomplete="off" aria-label="Type the material"><datalist id="qoAggL">' + Object.keys(CS.AGG).map(function (p) { return '<option value="' + h(CS.AGG[p][0]) + '">'; }).join('') + '</datalist></div>' : '') +
          '<div class="qo-o qo-o2"><div><label for="qoN">Quantity</label>' + numBox('Quantity') + '</div><div><label>In</label><div class="chips">' + UNITS.map(function (u) { return pk('qoUnit', u[0], (it.aform || 'loose') === u[0], u[1]); }).join('') + '</div></div></div>';
      } else if (it && /muck/.test(it.svc)) {
        o = '<div class="qo-o"><label for="qoN">How many loads</label>' + numBox('How many loads') + '</div>';
      } else if (it) o = '<p class="qo-hint">' + h(itemTxt(it)) + '. Change it on the full order form.</p>';
      return step(3, 'What they want', usual + tabs + (it ? '<div class="qo-opts">' + o + '</div>' : '<p class="qo-hint">Pick the service and its options open up.</p>'), 'qo-what');
    }
    /* every material list ends in Other: they type their own */
    function otherChip(it) { return pk('qoMatO', '1', !!it.matO, ic('pencil') + 'Other'); }
    function otherBox(it) { return it.matO ? '<div class="qo-o qo-oth"><input id="qoMatO" value="' + h(it.mat || '') + '" placeholder="Type your own, for example tyres or old carpet" autocomplete="off" aria-label="Type the material"></div>' : ''; }
    function unitWord(it, n) {
      if (it.svc === 'aggregates') return it.aform === 'tonnes' ? (n > 1 ? 'tonnes' : 'tonne') : it.aform === 'bags' ? (n > 1 ? 'bulk bags' : 'bulk bag') : (n > 1 ? 'loads' : 'load');
      if (/grab|muck/.test(it.svc)) return (it.half ? 'half ' : '') + (n > 1 ? 'loads' : 'load');
      return it.size >= 20 ? (n > 1 ? 'RoRos' : 'RoRo') : (n > 1 ? 'skips' : 'skip');
    }
    /* 4. the quote: partner, price, gross profit, then Save as a quote or carry on to book */
    function quoteHtml() {
      var r = calc(), c = known(), stop = c && c.stop, it = Q.item;
      if (stop) return '<div class="xwstop">' + ic('lock') + '<span><b>On stop. Speak to the accounts team.</b><small>Prices are hidden while this customer is on stop.</small></span></div>';
      if (!it) return '<div class="note">' + ic('list') + '<span>Pick what they want and the best partner and price show here.</span></div>';
      if ((it.svc === 'aggregates' && it.prod === 'other' && !tx(it.pname)) || (it.matO && !tx(it.mat))) return '<div class="note">' + ic('pencil') + '<span>Type the material and the price shows here.</span></div>';
      if (!r || !r.pc || r.pc.replace(/\s/g, '').length < 5) return '<div class="note">' + ic('map-pin') + '<span>Put the postcode of the job in and the best partner and price show here.</span></div>';
      if (!r.pick) return '<div class="note">' + ic('alert') + '<span>No partner on file covers ' + h(CS.outward(r.pc)) + ' for ' + h(itemTxt(it).toLowerCase()) + ' yet.</span></div><button type="button" class="btn pri qo-find" data-act="qoFind">' + ic('search') + 'Find a partner for ' + h(CS.outward(r.pc)) + '</button>';
      var cr = c ? CS.credit(c.id, r.sell) : null, n = Number(it.qty) || 1, ro = r.ro;
      var each = n > 1 ? '<p class="qo-each">' + n + ' ' + unitWord(it, n) + ' at ' + money(r.sell / n) + ' each</p>' : '';
      /* a RoRo: the flat rate includes the tonnage, then a rate per tonne over it, for the customer and the partner */
      var roro = ro ? '<div class="qo-money qo-ro3"><div><small>Tonnes included</small><label class="qo-in"><input id="qoRoT" inputmode="numeric" value="' + ro.allow + '" aria-label="Tonnes included"></label></div><div><small>Per tonne over, + VAT</small><label class="qo-in">£<input id="qoRoS" inputmode="numeric" value="' + Math.round(ro.sell) + '" aria-label="Customer price per tonne over"></label></div><div><small>Partner per tonne, + VAT</small><label class="qo-in">£<input id="qoRoC" inputmode="numeric" value="' + Math.round(ro.cost) + '" aria-label="Partner price per tonne over"></label></div></div>' +
        '<div class="qo-roro"><p class="qo-gp">' + ic('trending-up') + '<span id="qoRoGp">' + roGp(r) + '</span></p></div>' : '';
      return '<div class="qo-sup"><small>Partner</small>' + r.ranked.slice(0, 3).map(function (x, i) {
          return '<button type="button" class="qo-p' + (x.sup.id === r.pick.sup.id ? ' on' : '') + '" data-act="qoSup" data-v="' + x.sup.id + '"><b>' + h(x.sup.name) + (i === 0 ? ' <span class="tag ok">Best pick</span>' : '') + '</b><small>' + x.sup.onTime + '% on time · ' + (x.sup.rating ? x.sup.rating + ' stars · ' : '') + 'rate <span' + (x.sup.id === r.pick.sup.id ? ' class="qoPc"' : '') + '>' + money(x.sup.id === r.pick.sup.id ? r.cost : x.cost) + '</span></small></button>';
        }).join('') + '</div>' + (window.ECOOB && window.ECOOB.heldNote ? window.ECOOB.heldNote(r.ranked.held, true) : '') +
        '<div class="qo-money"><div><small id="qoSellL">' + (ro ? 'Flat rate' : Q.quote ? 'Price as quoted' : sellWord(r)) + ', + VAT</small><label class="qo-in">£<input id="qoSell" inputmode="numeric" value="' + Math.round(r.sell) + '" aria-label="Customer price"></label></div><div><small>' + (ro ? 'Partner flat rate' : 'Partner rate') + ', + VAT</small><label class="qo-in">£<input id="qoCost" inputmode="numeric" value="' + Math.round(r.cost) + '" aria-label="Partner cost"></label></div><div class="m"><small>Margin</small><b id="qoMg">' + mgTxt(r) + '</b></div></div>' + (ro ? '' : '<p class="qo-po3" id="qoPo3">' + po3(r) + '</p>') + each + roro +
        (it.matO && it.svc === 'grab' ? '<p class="qo-each">' + h(it.mat) + ' is priced at the soil and stones rate. Check it with ' + h(r.pick.sup.name) + ' before it goes.</p>' : '') +
        (it.prod === 'other' ? '<p class="qo-each">' + h(it.pname) + ' is priced at the Type 1 rate. Check it with ' + h(r.pick.sup.name) + ' before it goes.</p>' : '') +
        (cr && cr.hold ? '<div class="note" style="background:var(--bad-l)">' + ic('alert') + '<span><b>' + h(c.name) + ' are on hold.</b> ' + h(cr.why) + ' You can still place it, it is your call.</span></div>' : '') +
        (Q.quote || Q.kind === 'quote' ? '' : '<div class="qo-qa"><button type="button" class="btn" id="qoSaveQ" data-act="qoQuote">' + ic('file-text') + 'Raise quote</button><span class="qo-qa-t">Not booking yet? Raise quote logs it in Quotes. Nothing is booked and nothing goes to a partner.</span></div>');
    }
    /* 5. the customer, and the best number for this job */
    function custHtml() {
      var c = known(), body;
      var qn = Q.mode === 'quote' && !c && Q.kind !== 'quote' ? '<div class="note qo-need">' + ic('file-text') + '<span>Who is the quote for? Their name, and a number to follow it up on. Enter saves the quote.</span></div>' : '';
      if (c) body = '<div class="qo-who"><div><b>' + h(c.name) + '</b><small>' + h(c.contact) + ' · ' + h(c.phone) + ' · ' + h(c.terms) + '</small></div><button type="button" class="lnk" data-act="qoNotThem">Not them</button></div>';
      else body = qn + (Q.kind !== 'quote' ? '<div class="qo-whoq"><b>Who\'s the customer?</b><span>Type their name to find them, or</span>' + pk('qoNewC', '1', Q.cust === 'new', ic('plus') + 'New customer') + '</div>' : '') +
        '<div class="qo-nw"><div class="qo-f' + (!tx(Q.name) && (Q.mode === 'quote' || calc() && calc().pick) ? ' need' : '') + '"><label for="qoName">' + (Q.kind !== 'quote' ? (Q.cust === 'new' ? 'New customer\'s name' : 'Customer name') : 'Customer name') + '</label><input id="qoName" value="' + h(Q.name) + '" placeholder="' + (Q.cust === 'new' ? 'Name or company' : 'Who is it for? Name or company') + '" autocomplete="off"><div id="qoND"></div></div>' +
        '<div class="qo-f"><label for="qoPh">Their phone</label><input id="qoPh" value="' + h(Q.phone) + '" inputmode="tel" placeholder="07..." autocomplete="off"></div></div>' +
        (Q.kind !== 'quote' ? '<div class="qo-nw qo-nwe"><div class="qo-f"><label for="qoEm">Their email</label><input id="qoEm" type="email" value="' + h(Q.email || '') + '" placeholder="For the confirmation and the invoice" autocomplete="off"></div></div>' : '');
      var who = c ? c.first : (tx(Q.name) || 'The customer');
      var sc = '<div class="qo-o qo-sc"><label>Best number for this job</label><div class="chips">' + pk('qoCon', 'same', Q.contact !== 'other', h(who) + (c ? ', ' + h(c.phone) : tx(Q.phone) ? ', ' + h(tx(Q.phone)) : '')) + pk('qoCon', 'other', Q.contact === 'other', 'Someone else on site') + '</div></div>' +
        (Q.contact === 'other' ? '<div class="qo-nw qo-nw2"><div class="qo-f"><label for="qoCn">Site contact</label><input id="qoCn" value="' + h(Q.cname) + '" placeholder="Their name" autocomplete="off"></div><div class="qo-f"><label for="qoCp">Their number</label><input id="qoCp" value="' + h(Q.cphone) + '" inputmode="tel" placeholder="07..." autocomplete="off"></div></div>' : '');
      if (Q.kind === 'quote') return step(5, 'Who the quote is for', body, 'qo-st5');
      return step(5, 'Customer and site contact', body + sc, 'qo-st5');
    }
    function whenHtml() {
      return step(6, Q.kind === 'quote' ? 'When they want it' : 'Day and time', '<div class="qo-when"><div class="chips">' + dayChips().map(function (d) { return pk('qoDay', d, Q.day === d, dayLbl(d)); }).join('') + '</div>' +
        '<div class="chips">' + TIMES.map(function (t) { return pk('qoTime', t, Q.time === t, h(t)); }).join('') + '</div></div>');
    }
    function payHtml() {
      var c = known(), list = PAYS;
      if (!list.some(function (p) { return p[0] === Q.pay; })) Q.pay = list[0][0];
      var say = Q.pay === 'weekly' ? 'On their weekly invoice, with the rest of the week\'s jobs.' : Q.pay === 'account' ? 'On their account. The invoice is raised when the job is complete.' : Q.pay === 'link' ? 'The invoice goes to them by email now, with a pay by card link.' : 'Place order opens the card screen. The card is taken, then it books.';
      return step(7, 'Payment', '<div class="chips">' + list.map(function (p) { return pk('qoPay', p[0], Q.pay === p[0], p[1]); }).join('') + '</div><p class="qo-hint">' + say + '</p><div id="qoBk">' + booksHtml() + '</div>');
    }
    /* what Place order does, in one line */
    function booksHtml() {
      var r = calc(), c = known(); if (!r || !r.pick || (c && c.stop) || Q.kind === 'quote') return '';
      var who = c ? c.first : (tx(Q.name) || 'the customer');
      var by = r.pick.sup.pref === 'wa' ? 'on WhatsApp' : 'by email';
      return '<p class="qo-auto qo-books">' + ic('sparkles') + '<span>Place order books ' + h(CS.itemText(itemOf(Q.item))) + ' with ' + h(r.pick.sup.name) + ' ' + by + (Q.pay === 'account' ? ' and emails ' + h(who) + ' the confirmation. The invoice follows after the job.' : Q.pay === 'link' ? ', raises the invoice and emails it to ' + h(who) + '.' : ' once the card is taken.') + '</span></p>';
    }
    /* what is still missing, in the order of the call. For a quote the address and phone can wait. */
    var WORDS = { '#qoQ': 'the postcode of the job', '#qoHouse': 'the address', '#qoAddr': 'the street', '#qoB .qo-svc': 'what they want', '#qoAgg': 'the material', '#qoMatO': 'the material', '#qoName': 'their name', '#qoPh': 'their phone number', '#qoEm': 'their email', '#qoHouseN': 'the house or unit number', '#qoCn': 'the site contact', '#qoCp': 'the site contact\'s number' };
    function nextNeed(mode) {
      if (!Q) return null;
      var c = known(), it = Q.item, r;
      if (tx(pcOf()).replace(/\s/g, '').length < 5 || !fullPc(pcOf())) return ['#qoQ'];
      /* a partner needs the street: a house number on its own is not an address */
      if (mode !== 'quote' && !onSite() && !tx(Q.addr) && !(tx(Q.house) && !/^\d+[a-z]?$/i.test(tx(Q.house)))) return [tx(Q.house) ? '#qoAddr' : '#qoHouse'];
      if (mode !== 'quote' && !onSite() && !tx(Q.house)) return ['#qoHouse', 'the house or unit number'];
      if (!it) return ['#qoB .qo-svc'];
      if (it.prod === 'other' && !tx(it.pname)) return ['#qoAgg'];
      if (it.matO && !tx(it.mat)) return ['#qoMatO'];
      if (c && c.stop) return [null, 'on stop'];
      r = calc(); if (!r || !r.pick) return [null, 'a partner for ' + CS.outward(pcOf())];
      if (!c && !tx(Q.name)) return ['#qoName'];
      if (mode !== 'quote' && !c && !tx(Q.phone)) return ['#qoPh'];
      if (mode !== 'quote' && Q.contact === 'other') { if (!tx(Q.cname)) return ['#qoCn']; if (!tx(Q.cphone)) return ['#qoCp']; }
      if (mode !== 'quote' && !c && !/@/.test(tx(Q.email || ''))) return ['#qoEm'];
      return null;
    }
    function footHtml() {
      if (Q.kind === 'quote') {
        var nq = nextNeed('quote'), cq = known(), sq = cq && cq.stop;
        return '<span class="qo-next' + (nq ? '' : ' ok') + '">' + (sq ? 'On stop' : nq ? 'Next: ' + h(nq[1] || WORDS[nq[0]] || '') : 'Ready to save') + '</span><span class="sp"></span><button class="btn" data-act="close">Cancel</button><button class="btn pri lg" id="qoGo" data-act="qoQuote"' + (nq || sq ? ' disabled' : '') + '>' + ic('file-text') + 'Save quote <kbd>Enter</kbd></button>';
      }
      var n = nextNeed('book'), c = known(), stop = c && c.stop;
      var hint = stop ? 'On stop' : n ? 'Next: ' + h(n[1] || WORDS[n[0]] || '') : 'Ready to book';
      return '<button class="btn" data-act="qoFull">' + ic('file-text') + 'Full order form</button><span class="qo-next' + (n ? '' : ' ok') + '">' + hint + '</span><span class="sp"></span><button class="btn" data-act="close">Cancel</button><button class="btn pri lg" id="qoGo" data-act="qoPlace"' + (n || stop ? ' disabled' : '') + '>' + ic('send') + 'Place order <kbd>Enter</kbd></button>';
    }
    /* price, partner and the buttons follow what is typed without redrawing the box being typed in */
    function paintQuote() {
      if (!Q) return;
      var r = $('#qoQt'), f = $('#qoF'), k = $('#qoBk'); if (r) r.innerHTML = quoteHtml(); if (f) f.innerHTML = footHtml(); if (k) k.innerHTML = booksHtml(); reveal();
      var nm = $('#qoName'); if (nm && nm.parentNode) nm.parentNode.classList.toggle('need', !tx(Q.name) && (Q.mode === 'quote' || !!(calc() && calc().pick)));
      setTimeout(persist, 0);
    }
    function note(t) { var d = $('#qoD'); if (d) d.innerHTML = '<p class="qo-hint qo-bad">' + ic('alert') + t + '</p>'; }
    function setQty(v) { var it = Q.item; if (!it) return; it.qty = Math.max(1, Math.min(maxQty(it), Math.round(Number(v)) || 1)); }
    /* known customers typed into the name box: tap one to use them */
    /* the name box looks up the customer list as you type: pick one and the name, phone and payment fill in (run-through 7 Dec, item 6) */
    function paintND() {
      var d = $('#qoND'); if (!d || !Q) return;
      var t = tx(Q.name).toLowerCase(), seen = {}, m = [];
      if (t.length >= 2) CS.S.customers.forEach(function (c) { var nm = c.name.toLowerCase(), hit = nm.indexOf(t) === 0 ? 0 : nm.split(/\s+/).some(function (w) { return w.indexOf(t) === 0; }) ? 1 : nm.indexOf(t) >= 0 || String(c.contact || '').toLowerCase().indexOf(t) >= 0 ? 2 : -1; if (hit >= 0 && !seen[c.id]) { seen[c.id] = 1; m.push({ c: c, k: hit }); } });
      m.sort(function (a, b) { return a.k - b.k || a.c.name.localeCompare(b.c.name); }); m = m.slice(0, 6);
      d.innerHTML = m.length ? '<div class="qo-ndd" role="listbox" aria-label="Customers">' + m.map(function (x) { return '<button type="button" role="option" data-act="qoUse" data-id="' + x.c.id + '"><b>' + h(x.c.name) + '</b><small>' + h(x.c.contact) + ' · ' + h(x.c.phone) + ' · ' + (/card/i.test(x.c.terms || '') ? 'Card' : 'On account') + '</small></button>'; }).join('') + '</div>' : '';
    }
    /* typing in the boxes inside the order: one listener for them all */
    function wire(B) {
      if (!B || B.__qo) return; B.__qo = true;
      B.addEventListener('input', function (e) {
        var el = e.target, id = el.id; if (!Q || id === 'qoQ') return; arm();
        if (id === 'qoName') { Q.name = el.value; paintND(); paintQuote(); }
        else if (id === 'qoSell' || id === 'qoCost') { var pv = parseInt(String(el.value).replace(/[^\d]/g, ''), 10); if (pv >= 0) { if (id === 'qoSell') { Q.qsell = pv; var sl = $('#qoSellL'); if (sl && !Q.quote && !(Q.item && Q.item.size >= 20)) sl.textContent = 'Customer price, + VAT'; } else Q.qcost = pv; var r2 = calc(), mg = $('#qoMg'), f2 = $('#qoF'), k2 = $('#qoBk'); if (mg && r2) mg.innerHTML = mgTxt(r2); var p3 = $('#qoPo3'); if (p3 && r2) p3.innerHTML = po3(r2); var pc2 = $('#layer .qo-p.on .qoPc'); if (pc2 && r2) pc2.textContent = money(r2.cost); var g2 = $('#qoRoGp'); if (g2 && r2 && r2.ro) g2.innerHTML = roGp(r2); if (f2) f2.innerHTML = footHtml(); if (k2) k2.innerHTML = booksHtml(); setTimeout(persist, 0); } }
        else if (id === 'qoRoT' || id === 'qoRoS' || id === 'qoRoC') { var rv = parseInt(String(el.value).replace(/[^\d]/g, ''), 10); var r3 = calc(); if (rv >= 0 && r3 && r3.ro) { if (Q.roKey !== roKey(r3.pick)) Q.ro = {}; Q.ro = Q.ro || {}; Q.roKey = roKey(r3.pick); Q.ro[{ qoRoT: 'allow', qoRoS: 'sell', qoRoC: 'cost' }[id]] = rv; r3 = calc(); var g3 = $('#qoRoGp'); if (g3) g3.innerHTML = roGp(r3); var f3 = $('#qoF'); if (f3) f3.innerHTML = footHtml(); setTimeout(persist, 0); } }
        else if (id === 'qoPh') { Q.phone = el.value; paintQuote(); }
        else if (id === 'qoEm') { Q.email = el.value; paintQuote(); }
        else if (id === 'qoCn') { Q.cname = el.value; paintQuote(); }
        else if (id === 'qoCp') { Q.cphone = el.value; paintQuote(); }
        else if (id === 'qoHouse') { Q.house = el.value; paintQuote(); }
        else if (id === 'qoAddr') { Q.addr = el.value; paintQuote(); }
        else if (id === 'qoTown') { Q.town = el.value; persist(); }
        else if (id === 'qoMatO' && Q.item) { Q.item.mat = el.value; Q.repeat = false; Q.sup = null; Q.qsell = null; Q.qcost = null; paintQuote(); }
        else if (id === 'qoN' && Q.item) { var d = el.value.replace(/[^\d]/g, ''); if (d !== el.value) el.value = d; if (d) { setQty(d); Q.repeat = false; Q.sup = null; Q.qsell = null; Q.qcost = null; paintQuote(); var mn = document.querySelector('#qoB [data-act="qoNum"][data-v="-1"]'); if (mn) mn.disabled = Q.item.qty <= 1; } }
        else if (id === 'qoAgg' && Q.item) {
          var v = el.value, hit = Object.keys(CS.AGG).filter(function (p) { return CS.AGG[p][0].toLowerCase() === v.trim().toLowerCase(); })[0];
          Q.repeat = false; Q.sup = null; Q.qsell = null; Q.qcost = null;
          if (hit) { Q.item.prod = hit; delete Q.item.pname; draw(); refocus(); return; }
          Q.item.pname = v; paintQuote();
        }
      });
      B.addEventListener('change', function (e) {
        var el = e.target; if (!Q) return;
        if (el.id === 'qoN' && Q.item) el.value = Q.item.qty || 1;
      });
      B.addEventListener('focusin', function (e) {
        if (!Q || !Q.drop || e.target.id === 'qoQ' || (e.target.closest && e.target.closest('#qoD'))) return;
        Q.drop = false; paintDrop();
      });
      B.addEventListener('keydown', function (e) {
        if (e.key !== 'Enter' || !Q || e.target.id === 'qoQ') return;
        if (/^(BUTTON|A|TEXTAREA)$/.test(e.target.tagName)) return;
        e.preventDefault();
        enter();
      });
    }
    /* Enter: on to the next thing the call needs, or save the quote, or place the order */
    function enter() {
      if (!Q) return;
      var n = nextNeed(Q.mode);
      if (n) { if (n[0]) go(n[0]); paintQuote(); return; }
      if (Q.mode === 'quote') saveQuote(); else place();
    }
    function go(sel, quiet) {
      reveal(); var x = $(sel); if (!x) return;
      x.focus({ preventScroll: true }); try { x.scrollIntoView({ block: 'nearest' }); } catch (e) {}
      var md = document.querySelector('#layer .modal.qo'); if (md && md.scrollTop) md.scrollTop = 0;
      if (quiet) return;
      x.classList.remove('qo-flash'); void x.offsetWidth; x.classList.add('qo-flash');
    }
    function recentCust() {
      var seen = {}, out = [];
      CS.S.jobs.slice().sort(function (a, b) { return (b.bookedAt || 0) - (a.bookedAt || 0) || b.day - a.day; }).forEach(function (j) { var c = CS.cust(j.cust); if (c && !seen[c.id] && out.length < 5) { seen[c.id] = 1; out.push(c); } });
      return out;
    }
    /* the cursor goes back at once (a key pressed straight after a tap must not get lost) */
    function refocus() {
      if (!Q) return;
      var NS = { preventScroll: true };
      if (Q.item && Q.item.prod === 'other' && !tx(Q.item.pname)) { var a = $('#qoAgg'); if (a) { a.focus(NS); return; } }
      if (Q.item && Q.item.matO && !tx(Q.item.mat)) { var m = $('#qoMatO'); if (m) { m.focus(NS); return; } }
      if (onSite()) { var i = $('#qoQ'); if (i) i.focus(NS); }
    }
    /* a chip tap redraws the window: the window and its title and buttons stay exactly where they were */
    function steady(fn) {
      var mb = document.querySelector('#layer .modal.qo .mbd'), top = mb ? mb.scrollTop : 0;
      fn();
      var md = document.querySelector('#layer .modal.qo'), mb2 = document.querySelector('#layer .modal.qo .mbd');
      if (md && md.scrollTop) md.scrollTop = 0;
      if (mb2 && mb2.scrollTop !== top) mb2.scrollTop = top;
      var ly = document.getElementById('layer'); if (ly && ly.scrollTop) ly.scrollTop = 0;
    }

    /* ---------- placing: the same engine as the full form ---------- */
    var PRERO = null;   /* the RoRo terms as typed, carried on to the order */
    function place() {
      if (!Q) return;
      Q.mode = 'book';
      var n = nextNeed('book'); if (n) { if (n[0]) go(n[0]); paintQuote(); return; }
      var r = calc(), c = known(), it = Q.item, s = onSite();
      var pre = { svc: it.svc, size: it.size || 8, qty: it.qty || '', day: Q.day, time: Q.time, sup: r.pick.sup.id, pay: Q.pay === 'weekly' ? 'account' : Q.pay }, payW = Q.pay;
      ['prod', 'aform', 'mix', 'ctype', 'pump', 'mat', 'matO', 'half', 'pname'].forEach(function (k) { if (it[k] != null && it[k] !== false) pre[k] = it[k]; });
      if (it.weeks) pre.qty = it.weeks; if (it.panels) pre.qty = it.panels; if (it.hours) pre.qty = it.hours; if (it.m3) pre.qty = it.m3;
      if (Q.qsell != null) pre.sell = Q.qsell; else if (r.own) pre.sell = r.sell;   /* their own rate goes on the order */
      if (Q.qcost != null) pre.cost = Q.qcost;
      if (Q.quote) pre.quote = Q.quote;
      var other = Q.contact === 'other', cn = other ? tx(Q.cname) : (c ? c.contact : tx(Q.name)), cp = other ? tx(Q.cphone) : (c ? c.phone : tx(Q.phone));
      if (!s) { pre.site = 'other'; pre.pc = fullPc(pcOf()); pre.house = tx(Q.house); pre.addr = tx(Q.addr); pre.town = tx(Q.town); }
      if (c) { pre.cust = c.id; if (s) pre.site = Q.site; }
      else { pre.cust = 'new'; pre.newName = tx(Q.name); pre.custContact = tx(Q.name); pre.custPhone = tx(Q.phone); pre.email = tx(Q.email); }
      pre.cname = cn; pre.cphone = cp;
      PRERO = Q.ro && r.ro ? { allow: r.ro.allow, sell: r.ro.sell, cost: r.ro.cost } : null; window.ECOQRO = PRERO;
      Q = null; persist();
      window.ECOSW.hold = true;
      try { V2.x.order(pre); } finally { window.ECOSW.hold = false; setTimeout(function () { window.ECOQRO = null; }, 0); }
      /* note 15: the PO is emailed to the supplier, the confirmation to the customer's stored email */
      var n0 = CS.S.jobs.length; window.ECOQPO = true;
      try { A.ordPlace(); } finally { window.ECOQPO = false; }
      var nj = CS.S.jobs.length > n0 ? CS.S.jobs[CS.S.jobs.length - 1] : null;
      if (nj) {
        nj.invWhen = WHEN[payW] || 'booking'; var nc = CS.cust(nj.cust); if (nc && !nc.invWhen) nc.invWhen = nj.invWhen;
        if (payW === 'weekly') { nj.weekly = true; CS.jobLog(nj, 'On the weekly invoice'); }
        CS.commit();
        if (payW === 'weekly') document.querySelectorAll('#layer .donecard .st span').forEach(function (x) { if (/invoice goes to them after the job/i.test(x.textContent)) x.textContent = 'On ' + ((nc && nc.first) || 'their') + '\'s weekly invoice, with the rest of the week\'s jobs'; });
      }
    }
    /* a won quote: the order that came from it marks it won, and a new caller's lead moves on */
    var op = A.ordPlace;
    A.ordPlace = function () {
      var O = V2.order && V2.order(), qid = O && O.quote, n = CS.S.jobs.length;
      var out = op.apply(this, arguments);
      setTimeout(function () { PRERO = null; window.ECOQRO = null; }, 0);
      if (CS.S.jobs.length > n) { var jr = CS.S.jobs[CS.S.jobs.length - 1]; if (jr && !jr.roro) { var ro = CS.roro(CS.sup(jr.sup), jr); if (ro && PRERO) ro = Object.assign({}, ro, PRERO, { made: PRERO.sell - PRERO.cost }); if (ro) { jr.roro = ro; CS.commit(); } } }
      if (qid && CS.S.jobs.length > n) {
        var j = CS.S.jobs[CS.S.jobs.length - 1], q = CS.quote(qid);
        if (q) {
          q.status = 'won'; q.job = j.id; q.wonDay = 0;
          if (q.lead) { var l = CS.lead(q.lead); if (l) { l.stage = 'trial'; l.last = 0; l.lastWhat = 'Quote ' + qid + ' won, ' + j.id + ' booked'; l.next = null; l.nextWhat = ''; } }
          CS.jobLog(j, 'Booked from quote ' + qid); CS.commit();
        }
        O.quote = null;
      }
      return out;
    };

    /* ---------- Save as a quote: logged in Quotes, nothing booked, nothing sent to a partner ---------- */
    function snapshot(r) {
      var it = JSON.parse(JSON.stringify(Q.item));
      return { cust: known() ? Q.cust : 'new', site: onSite() ? Q.site : 'other', pc: fullPc(pcOf()), house: tx(Q.house), addr: tx(Q.addr), town: tx(Q.town), item: it, sup: r.pick.sup.id,
        name: tx(Q.name), phone: tx(Q.phone), contact: Q.contact, cname: tx(Q.cname), cphone: tx(Q.cphone), time: Q.time, pay: Q.pay };
    }
    function saveQuote() {
      if (!Q) return;
      Q.mode = 'quote';
      var n = nextNeed('quote'); if (n) { if (n[0]) { draw(); go(n[0]); } else paintQuote(); return; }
      var r = calc(), c = known(), it = Q.item, s = onSite(), qid = CS.nextId('quote', 'Q-'), lead = null;
      var where = s ? s.name : (tx(Q.addr) ? tx(Q.addr) + (tx(Q.town) ? ', ' + tx(Q.town) : '') : '') || CS.outward(pcOf());
      if (!c) {
        lead = { id: 'l' + (CS.S.counters.lead++), company: tx(Q.name), contact: tx(Q.name), phone: tx(Q.phone), area: (tx(Q.town) ? tx(Q.town) + ' ' : '') + CS.outward(pcOf()), type: 'General builder', source: 'Phone', stage: 'quoted', value: r.sell, next: 3, nextWhat: 'Follow up ' + qid, last: 0, lastWhat: 'Quote ' + qid + ' given on the phone' };
        CS.S.leads.unshift(lead);
      }
      var q = { id: qid, desc: itemTxt(it) + ', ' + where, sell: r.sell, cost: r.cost, status: 'sent', day: 0, owner: me(), sup: r.pick.sup.id, phone: true, order: snapshot(r) };
      if (r.ro) q.roro = r.ro;
      if (Q.kind === 'quote') q.when = dayLbl(Q.day);
      if (c) q.cust = c.id; else q.lead = lead.id;
      CS.S.quotes.unshift(q);
      var who = c ? c.name : tx(Q.name), n = Number(it.qty) || 1;
      CS.feed('Quote ' + qid + ' added for ' + who + ', ' + money(r.sell), 'file-text'); CS.saved(4); CS.commit();
      Q = null; persist();
      document.getElementById('layer').innerHTML = '<div class="scrim" data-act="close"></div><div class="modal" role="dialog" aria-label="Quote added"><div class="mhd"><h2 class="qo-qh">' + ic('circle-check') + 'Quote added</h2><button class="iconbtn" data-act="close" aria-label="Close">' + ic('x') + '</button></div>' +
        '<div class="mbd"><div class="donecard qo-qdone" style="margin:0"><h3>' + ic('file-text') + h(qid) + ' for ' + h(who) + '</h3>' +
        ['<b>' + h(q.desc) + '</b>, ' + money(r.sell) + ' + VAT' + (r.ro ? ', ' + h(CS.roroWords(r.ro, n)) : '') + ', with ' + h(r.pick.sup.name), 'Logged in Quotes. Nothing is booked and nothing has gone to a partner', 'If there is no answer in 3 days, it asks you to follow it up', 'When they say yes, open the quote and press Place order. Everything carries over'].map(function (x, i) { return '<div class="st" style="animation-delay:' + (i * 0.18) + 's">' + ic('check') + '<span>' + x + '</span></div>'; }).join('') + '</div></div>' +
        '<div class="mft"><button class="btn" data-act="qoOpenQuotes">' + ic('file-text') + 'Open Quotes</button><span class="sp"></span>' + sendBtns(q) + '<button class="btn pri" data-act="close" id="qoQDone">Done</button></div></div>';
      var d = $('#qoQDone'); if (d) d.focus();
      if (UI.ui.view === 'quotes' && UI.render) UI.render();
    }
    /* send the quote to the customer: WhatsApp, or email when there is an address */
    function quoteTo(q) {
      var c = q.cust ? CS.cust(q.cust) : null, l = q.lead ? CS.lead(q.lead) : null;
      return { party: c ? { type: 'customer', id: c.id } : { type: 'lead', id: q.lead }, first: c ? c.first : String((l && l.contact) || 'there').split(' ')[0], phone: c ? c.phone : (l && l.phone) || '', email: c ? c.email : (l && l.email) || '' };
    }
    /* Email it sits next to WhatsApp it on every saved quote; with no address yet, it asks for one (run-through 7 Dec, item 7) */
    function sendBtns(q) {
      var t = quoteTo(q), b = '';
      if (t.phone) b += '<button class="btn" data-act="qoSendQ" data-v="wa" data-id="' + h(q.id) + '">' + ic('whatsapp') + 'WhatsApp it</button>';
      b += '<button class="btn" data-act="qoSendQ" data-v="email" data-id="' + h(q.id) + '">' + ic('mail') + 'Email it</button>';
      return b;
    }
    function quoteWords(q, ch) {
      var t = quoteTo(q), it = q.order && q.order.item, n = (it && Number(it.qty)) || 1;
      var what = q.desc + (q.when ? ', ' + q.when.toLowerCase() : '') + ': ' + money(q.sell) + ' + VAT' + (q.roro ? ', ' + CS.roroWords(q.roro, n) : '') + '.';
      var name = (window.ECOSTAFF && window.ECOSTAFF.first && window.ECOSTAFF.first()) || 'Ben';
      if (ch === 'email') return 'Hi ' + t.first + ',\n\nThanks for the call. Here is your price:\n\n' + what + '\n\nThat includes delivery, collection and the waste transfer note. The price is held for 14 days. Reply to this email or call 03300 248 680 and it is booked.\n\nCheers,\n' + name + '\nEco-Cycle Waste Management';
      return 'Hi ' + t.first + ', thanks for the call. ' + what + ' Delivery, collection and the waste transfer note all in. Price held for 14 days. Reply yes and it is booked. Cheers, ' + name;
    }
    A.qoSendQ = function (el) {
      var q = CS.quote(el.dataset.id); if (!q) return; var ch = el.dataset.v === 'email' ? 'email' : 'wa', t = quoteTo(q);
      if (ch === 'email' && !t.email) {
        var box = $('#qoEm');
        if (!box) { var mb = document.querySelector('#layer .mbd'); if (mb) mb.insertAdjacentHTML('beforeend', '<div class="field qo-emf" style="margin-top:12px"><label for="qoEm">Their email</label><input id="qoEm" type="email" placeholder="name@company.co.uk" autocomplete="off"></div>'); var e2 = $('#qoEm'); if (e2) e2.focus(); return; }
        var em = String(box.value || '').trim(); if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(em)) { box.focus(); box.classList.add('qo-flash'); return; }
        if (q.cust) { var cc = CS.cust(q.cust); if (cc) cc.email = em; } else if (q.lead) { var ll = CS.lead(q.lead); if (ll) ll.email = em; }
        t = quoteTo(q); if (!t.email) t.email = em;
      }
      var th = CS.threadFor(t.party, ch); if (ch === 'email') th.subject = 'Your quote from Eco-Cycle, ' + q.id;
      CS.addMsg(th, 'out', quoteWords(q, ch), { by: (window.ECOSTAFF && window.ECOSTAFF.first && window.ECOSTAFF.first()) || 'Ben' });
      q.sentVia = ch; CS.feed('Quote ' + q.id + ' sent to ' + t.first + (ch === 'email' ? ' by email' : ' on WhatsApp'), 'send'); CS.commit();
      el.disabled = true; el.innerHTML = ic('check') + (ch === 'email' ? 'Emailed' : 'Sent on WhatsApp');
    };
    /* a saved quote back into New order with everything filled in. Older quotes give what their line says. */
    function fromQuote(qid) {
      var q = CS.quote(qid); if (!q) return;
      var o = q.order || guess(q), c = q.cust ? CS.cust(q.cust) : null, l = q.lead ? CS.lead(q.lead) : null;
      open();
      if (c) { Q.cust = c.id; Q.mine = true; Q.hist = history(c.id); Q.pay = payOf(c); } else { Q.cust = 'new'; Q.pay = 'link'; }
      ['site', 'pc', 'house', 'addr', 'town', 'name', 'phone', 'contact', 'cname', 'cphone', 'time', 'pay'].forEach(function (k) { if (o[k] != null && o[k] !== '') Q[k] = o[k]; });
      if (!c) { Q.site = 'other'; if (l) { if (!tx(Q.name)) Q.name = l.company; if (!tx(Q.phone)) Q.phone = l.phone || ''; } }
      if (c && Q.site !== 'other' && !c.sites[Q.site]) Q.site = 0;
      Q.item = o.item ? withMat(JSON.parse(JSON.stringify(o.item))) : null; Q.sup = o.sup || q.sup || null;
      Q.qsell = Q.item ? q.sell : null; Q.qcost = Q.item && q.cost != null ? q.cost : null; Q.quote = q.id; Q.day = nextDay(); Q.repeat = false; Q.armed = false;
      if (q.roro && Q.item) { var pk0 = calc(); if (pk0 && pk0.pick) { Q.ro = { allow: q.roro.allow, sell: q.roro.sell, cost: q.roro.cost }; Q.roKey = roKey(pk0.pick); } }
      Q.text = pcOf(); var i = $('#qoQ'); if (i) i.value = Q.text;
      draw(); addrLook();
      var n = nextNeed('book'); if (n && n[0]) go(n[0], true); else { var g = $('#qoGo'); if (g) g.focus(); }
    }
    function guess(q) {
      var c = q.cust ? CS.cust(q.cust) : null, d = String(q.desc || ''), m, it = null, site = 0;
      if (c) c.sites.forEach(function (s, i) { var w = String(s.name).split(/[ ,]/)[0]; if (w.length > 3 && d.toLowerCase().indexOf(w.toLowerCase()) >= 0) site = i; });
      if ((m = /(\d+) x (\d+) yard skips?/i.exec(d))) it = { svc: 'skip', size: +m[2], qty: +m[1] };
      else if ((m = /(\d+) yard (skip|RoRo)/i.exec(d))) it = { svc: 'skip', size: +m[1], qty: 1 };
      else if ((m = /muck away, (\d+) loads?/i.exec(d))) it = { svc: 'grab', qty: +m[1] };
      else if ((m = /grab hire, (\d+) loads?/i.exec(d))) it = { svc: 'grab', qty: +m[1] };
      return { site: c ? site : 'other', item: it ? withMat(it) : null, sup: q.sup };
    }

    /* ---------- actions ---------- */
    var full = A.newOrder;
    A.newOrderFull = function (el) { Q = null; persist(); return full.apply(this, arguments); };
    A.desk = function () { try { if (A.closeSide) A.closeSide(); } catch (e) {} open({ kind: 'quote' }); };
    if (window.ECOQ) window.ECOQ.open = function (pre) { try { if (A.closeSide) A.closeSide(); } catch (e) {} var p = { kind: 'quote' }; if (pre) Object.keys(pre).forEach(function (k) { p[k] = pre[k]; }); open(p); };
    A.newOrder = function (el) { try { if (A.closeSide) A.closeSide(); } catch (e) {} open(el && el.dataset ? { cust: el.dataset.cust } : null); };
    A.qoPick = function (el) { arm(); pickCust(el.dataset.id, Number(el.dataset.site) || 0); if (Q) Q.mine = true; draw(); };
    A.qoNew = function () {
      if (!Q || !tx(Q.text)) return; var t = tx(Q.text);
      if (fullPc(t)) pcIn(); else if (pcLike(t)) go('#qoQ'); else newCust();
    };
    /* a name typed in step 5 that is already a customer: use them, and keep the job as it is */
    A.qoUse = function (el) {
      var c = CS.cust(el.dataset.id); if (!c || !Q) return; arm();
      var pc = fullPc(pcOf()), at = -1; c.sites.forEach(function (s, i) { if (fullPc(s.pc) === pc) at = i; });
      Q.cust = c.id; Q.mine = true; Q.hist = history(c.id); Q.site = at >= 0 ? at : 'other'; Q.pc = pc; Q.name = ''; Q.phone = ''; Q.pay = payOf(c); Q.sup = null; Q.repeat = false;
      draw(); go('#qoGo', true);
    };
    A.qoNewC = function () { if (!Q) return; arm(); Q.cust = 'new'; Q.hist = null; Q.repeat = false; Q.pay = 'link'; draw(); go('#qoName', true); };
    A.qoNotThem = function () { if (!Q) return; var s = onSite(); if (s) { Q.pc = fullPc(s.pc); Q.addr = s.name; } Q.cust = 'new'; Q.site = 'other'; Q.hist = null; Q.repeat = false; Q.pay = 'link'; draw(); go('#qoName', true); };
    A.qoSite = function (el) {
      if (!Q) return; var v = el.dataset.v, c = known(); Q.sup = null; Q.qsell = null; Q.qcost = null; Q.repeat = false;
      if (v === 'other') { Q.site = 'other'; Q.pc = ''; Q.house = ''; Q.addr = ''; Q.town = ''; Q.text = ''; var i = $('#qoQ'); if (i) i.value = ''; draw(); go('#qoQ', true); return; }
      Q.site = Number(v); Q.text = c && c.sites[Q.site] ? c.sites[Q.site].pc : ''; var x = $('#qoQ'); if (x) x.value = Q.text; draw(); refocus();
    };
    A.qoRepeat = function () { if (!Q || !Q.hist || !Q.hist.last || true) return; var l = Q.hist.last, c = known(); Q.item = withMat(jobItem(l)); Q.repeat = true; Q.time = l.eta || Q.time; if (c && c.sites[l.site]) { Q.site = l.site; Q.text = c.sites[l.site].pc; var i = $('#qoQ'); if (i) i.value = Q.text; } Q.sup = null; Q.qsell = null; Q.qcost = null; draw(); refocus(); };
    A.qoItem = function (el) { try { Q.item = withMat(JSON.parse(el.dataset.it)); } catch (e) { return; } Q.repeat = false; Q.sup = null; Q.qsell = null; Q.qcost = null; draw(); refocus(); };
    /* the service first; switching keeps the waste type where it still fits */
    function edit(fn) { if (!Q) return; arm(); Q.drop = false; fn(Q.item); Q.repeat = false; Q.sup = null; Q.qsell = null; Q.qcost = null; draw(); refocus(); }
    A.qoSvc = function (el) { var k = el.dataset.v; edit(function (it) { if (kindOf(it) !== k) Q.item = freshItem(k, it) || it; }); };
    A.qoSize = function (el) { edit(function (it) { it.size = Number(el.dataset.v); }); };
    A.qoMat = function (el) { edit(function (it) { it.mat = el.dataset.v; it.matPick = true; delete it.matO; }); };
    A.qoMatO = function () { edit(function (it) { if (!it.matO) { it.matO = true; it.mat = ''; } }); var x = $('#qoMatO'); if (x) x.focus(); };
    A.qoHalf = function (el) { edit(function (it) { if (el.dataset.v === '1') it.half = true; else delete it.half; }); };
    A.qoProd = function (el) { edit(function (it) { it.prod = el.dataset.v; if (it.prod !== 'other') delete it.pname; }); if (el.dataset.v === 'other') { var x = $('#qoAgg'); if (x) x.focus(); } };
    A.qoUnit = function (el) { edit(function (it) { var to = el.dataset.v, from = it.aform || 'loose', n = it.qty || 1; if (to === from) return; it.aform = to; it.qty = to === 'tonnes' ? (from === 'loose' ? n * 20 : 10) : to === 'loose' ? (from === 'tonnes' ? Math.max(1, Math.ceil(n / 20)) : 1) : 1; }); };
    A.qoNum = function (el) { edit(function (it) { setQty((it.qty || 1) + Number(el.dataset.v)); }); };
    if (!window.__qoPin) { window.__qoPin = 1; document.addEventListener('scroll', function (e) { var t = e.target; if (t && t.classList && t.classList.contains('modal') && t.classList.contains('qo') && t.scrollTop) t.scrollTop = 0; }, true); }
    A.qoDay = function (el) { if (!Q) return; steady(function () { Q.day = Number(el.dataset.v); draw(); refocus(); }); };
    A.qoTime = function (el) { if (!Q) return; steady(function () { Q.time = el.dataset.v; draw(); refocus(); }); };
    A.qoSup = function (el) { if (!Q) return; steady(function () { Q.sup = el.dataset.v; Q.qcost = null; var q = $('#qoQt'); if (q) q.innerHTML = quoteHtml(); paintQuote(); refocus(); }); };
    A.qoCon = function (el) { if (!Q) return; arm(); steady(function () { Q.contact = el.dataset.v; draw(); if (Q.contact !== 'other') refocus(); }); if (Q.contact === 'other') go('#qoCn', true); };
    A.qoPay = function (el) { if (!Q) return; steady(function () { Q.pay = el.dataset.v; draw(); refocus(); }); };
    A.qoPlace = function () { place(); };
    A.qoQuote = function () { saveQuote(); };
    A.qoBook = function () { if (!Q) return; Q.mode = 'book'; var n = nextNeed('book'); draw(); if (n && n[0]) go(n[0], true); else go('#qoGo', true); };
    A.qoOpenQuotes = function () { try { A.close(); } catch (e) {} A.go({ dataset: { v: 'quotes' } }); };
    A.qoFromQuote = function (el) { try { A.close(); } catch (e) {} fromQuote(el.dataset.id); };
    /* nobody covers the postcode: straight to Find a supplier for that postcode and service */
    A.qoFind = function () {
      if (!Q || !Q.item) return; var it = Q.item, pc = pcOf();
      try { A.close(); } catch (e) {} Q = null; persist();
      UI.ui.wf = null; UI.ui.find = { pc: CS.outward(pc), svc: it.svc, size: it.size || 8, sort: 'best' }; A.go({ dataset: { v: 'find' } });
    };
    A.qoFull = function () {
      var q = Q, pre = null, c = known();
      if (q && (c || q.cust === 'new' || q.pc)) {
        pre = { day: q.day, time: q.time, pay: q.pay };
        if (c) { pre.cust = c.id; pre.cname = c.contact; pre.cphone = c.phone; if (onSite()) pre.site = q.site; }
        else { pre.cust = ''; pre.newName = tx(q.name); pre.cname = tx(q.name); pre.cphone = tx(q.phone); }
        if (!onSite()) { pre.site = 'other'; pre.pc = fullPc(pcOf()) || q.pc; pre.house = tx(q.house); pre.addr = tx(q.addr); pre.town = tx(q.town); }
        if (q.item) { pre.svc = q.item.svc; pre.size = q.item.size || 8; pre.qty = q.item.qty || ''; ['prod', 'aform', 'mat', 'half', 'pname'].forEach(function (k) { if (q.item[k] != null && q.item[k] !== false) pre[k] = q.item[k]; }); }
      }
      Q = null; persist();
      if (pre) { window.ECOSW.hold = true; try { V2.x.order(pre); } finally { window.ECOSW.hold = false; } } else full();
    };
    var close0 = A.close; if (close0) A.close = function () { Q = null; persist(); return close0.apply(this, arguments); };
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && Q) { Q = null; persist(); }
      /* Enter after a tap (the cursor is nowhere) still moves the call on */
      if (e.key === 'Enter' && Q && (document.activeElement === document.body || !document.activeElement) && $('#qoB')) { e.preventDefault(); enter(); }
    });
    try { var sv = JSON.parse(sessionStorage.getItem('eco-qo') || 'null'); if (sv && sv.q && (!sv.q.cust || sv.q.cust === 'new' || sv.q.mine) && Date.now() - sv.at < 15 * 60000 && !document.querySelector('#layer .modal')) setTimeout(function () { open({ kind: sv.q.kind }); var keep = Q; Object.keys(sv.q).forEach(function (k) { keep[k] = sv.q[k]; }); keep.armed = false; keep.drop = false; var i = $('#qoQ'); if (i) i.value = keep.text || ''; draw(); addrLook(); }, 900); } catch (e) {}

    /* 16 Dec: Start fresh, and any run step other than the order, close a half-done order so the next New order opens clean */
    function clean() { try { sessionStorage.removeItem('eco-qo'); } catch (e) {} if (Q && document.querySelector('#layer .modal.qo')) { try { A.close(); } catch (e) {} } Q = null; persist(); }
    window.addEventListener('eco-fresh', clean);
    window.addEventListener('eco-step', function (e) { if (!(e.detail && e.detail.id === 'neworder')) clean(); });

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
        setTimeout(function () { inp.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })); setTimeout(function () { var sk = document.querySelector('#layer [data-act="qoSvc"][data-v="skip"]'); if (sk) sk.click(); setTimeout(function () { var x = $('#qoQ'); if (x) x.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })); }, 500); }, 900);   /* 16 Dec: the service is picked every time */ }, 350);
      }
      setTimeout(typeOne, 400);
    };
    G.acts = Object.keys(G.RUN);
    window.ECOQUICK = { open: open, matches: matches, history: history, pcLike: pcLike, fromQuote: fromQuote, state: function () { return Q; } };
  }
  start(0);
})();
