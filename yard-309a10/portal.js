/* Kestrel Skips customer portal: what a customer sees. Their sites, what is on hire, orders, reports, waste and carbon, and their paperwork.
   Every booking, collection or swap is a request: it lands in the Kestrel Skips office inbox and a person confirms it.
   Nothing here is really sent anywhere: it is all saved in this browser. */
(function () {
  var CS = window.CS, h = CS.esc, money = CS.money, ic = window.ic, YC = window.DSGYC;
  var params = new URLSearchParams(location.search);
  var embed = !!params.get('embed');
  if (embed) document.body.classList.add('embed');
  var S = CS.load();
  var cid = params.get('c') || 'c1'; if (!CS.cust(cid)) cid = 'c1';
  var qid = params.get('q');
  var VIEWS = ['home', 'book', 'hire', 'orders', 'docs', 'green', 'report'];
  var view = 'home', rsite = 'all';
  function readHash(hs) {
    var v = String(hs || '').replace('#', ''), m = /^report-(\w+)$/.exec(v);
    if (m) { rsite = m[1]; return 'report'; }
    if (v === 'documents') v = 'docs';
    if (v === 'report') { rsite = 'all'; return 'report'; }
    return VIEWS.indexOf(v) < 0 ? 'home' : v;
  }
  view = readHash(location.hash || params.get('v') || '');
  var docTab = 'wtn', docQ = '', ordF = 'all', ordQ = '', B = null, SH = null, ddOpen = false, drill = null;

  var DOWL = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  var DOW = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  var MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  var MONL = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  var ST = { booked: ['Booked, confirming', 'amber'], confirmed: ['Confirmed', 'brand'], onhire: ['On site', 'ok'], exchange: ['Swap booked', 'mail'], collection: ['Collection booked', 'web'], done: ['Completed', ''] };
  var SIZES = (YC && YC.SIZES ? YC.SIZES.slice() : [4, 6, 8, 12, 14, 16]).filter(function (z) { return z < 20; });
  /* RoRos: only for a yard that hires them (a brand that has none turns the word RoRo into skip, so none are offered) */
  var RORO = (window.DSGBRAND && DSGBRAND.swap && DSGBRAND.swap('RoRo') !== 'RoRo') ? [] : [20, 40];
  var PR = (YC && YC.PRICES) || { skip: { 4: 230, 6: 280, 8: 320, 12: 395, 14: 430, 16: 460 }, roro: { 20: { price: 450, incl: 2 }, 40: { price: 595, incl: 3 } }, overRate: 75, grab: 380, muck: 360 };
  /* waste streams: name, share kept out of landfill (%), and whether it counts as heavy (soil like) for the carbon factors */
  var STREAM = {
    mixed: ['Mixed construction waste', 84, 0], soil: ['Soil and stones', 98, 1], hardcore: ['Hardcore and rubble', 99, 1], concrete: ['Concrete', 100, 1],
    wood: ['Wood', 96, 0], plaster: ['Plasterboard', 92, 0], green: ['Green waste', 100, 0], metal: ['Mixed metals', 100, 0]
  };
  var DENS = { mixed: 0.19, soil: 0.62, hardcore: 0.55, concrete: 0.6, wood: 0.12, plaster: 0.2, green: 0.1, metal: 0.25 };

  function $(s) { return document.querySelector(s); }
  function toast(t, i) { var b = $('#toasts'), el = document.createElement('div'); el.className = 'toast'; el.innerHTML = ic(i || 'circle-check') + '<span>' + t + '</span>'; b.appendChild(el); setTimeout(function () { el.style.transition = 'opacity .4s'; el.style.opacity = 0; setTimeout(function () { el.remove(); }, 400); }, 3600); }
  function cap(s) { s = String(s); return s.charAt(0).toUpperCase() + s.slice(1); }
  function low(s) { return /^(Today|Tomorrow|Yesterday)$/.test(s) ? s.toLowerCase() : s; }
  function dLong(off) { var d = CS.dayDate(off); return DOWL[d.getDay()] + ' ' + d.getDate() + ' ' + MON[d.getMonth()]; }
  function dNum(off) { var d = CS.dayDate(off); return d.getDate() + ' ' + MON[d.getMonth()] + ' ' + d.getFullYear(); }
  function fDay(off) { if (off > -60 && off < 60) return CS.fmtDay(off); return dNum(off); }
  function clean(s, n) { return String(s || '').replace(/\s+/g, ' ').trim().replace(/[.,;:\s]+$/, '').slice(0, n || 140); }
  function r1(n) { return Math.round(n * 10) / 10; }
  function r2(n) { return Math.round(n * 100) / 100; }
  function hh(s) { var n = 0; s = String(s); for (var i = 0; i < s.length; i++) n = (n * 31 + s.charCodeAt(i)) >>> 0; return n; }
  function poTxt(po) { return /^po/i.test(po) ? po : 'PO ' + po; }
  function plural(n, w) { return n + ' ' + w + (n === 1 ? '' : 's'); }
  function swapTxt(s) { var B2 = window.DSGBRAND; return B2 && B2.swap ? B2.swap(String(s)) : String(s); }
  function mapPc(pc) { var B2 = window.DSGBRAND; return B2 && B2.mapPc ? B2.mapPc(pc) : pc; }
  function cust() { return CS.cust(cid); }
  function byNew(a, b) { return b.day - a.day || (a.id < b.id ? 1 : -1); }
  function onSite(j) { return j.status === 'onhire' || j.status === 'exchange' || j.status === 'collection'; }
  function coming(j) { return j.status === 'booked' || j.status === 'confirmed'; }
  function isRoro(j) { return j.svc === 'skip' && (j.size || 0) >= 20; }
  function canCollect(j) { return j.svc === 'skip'; }   /* skips and RoRos come back; grab, wait and load and muckaway are delivered only */
  function siteLine(j) { var s = CS.jobSite(j); return s.name + (s.pc ? ', ' + s.pc : ''); }
  function siteShort(i) { var s = cust().sites[i]; return s ? s.name.split(',')[0] : 'Site'; }
  function whenTxt(j) {
    if (j.status === 'exchange') return 'Swap ' + low(CS.fmtDay(j.exDay));
    if (j.status === 'collection') return 'Collection ' + low(CS.fmtDay(j.colDay));
    if (j.status === 'onhire' || j.status === 'done') return 'Delivered ' + low(fDay(j.day));
    return 'Due ' + low(CS.fmtDay(j.day));
  }
  function daysOn(j) { return Math.max(0, -j.day); }
  function hireTxt(j) { var d = daysOn(j); return d ? plural(d, 'day') + ' on hire' : 'Delivered today'; }

  /* ---------- the customer's past orders: a year of finished jobs with their notes and weights, built the same way every day ---------- */
  var HC = {};
  function wkday(off) { var d = CS.dayDate(off).getDay(); return d === 0 ? off - 2 : d === 6 ? off - 1 : off; }
  function hist() {
    var key = cid + '|' + S.seededDay + '|' + cust().sites.length; if (HC[key]) return HC[key];
    var c = cust(), out = [], span = [395, 190, 280, 330];
    c.sites.forEach(function (s, si) {
      if (s.added) return;
      for (var k = 0; k < 40; k++) {
        var sd = cid + ':' + si + ':' + k, off = wkday(-(19 + Math.floor(k * (11 + si * 3)) + (hh(sd) % 6)));
        if (-off > span[si % span.length]) break;
        var r = hh(sd + 'x') % 100, svc, size = null, qty = 1, st;
        if (r < 54) { svc = 'skip'; size = [6, 8, 8, 8, 12, 12, 14, 16, 4][hh(sd + 'z') % 9]; st = ['mixed', 'mixed', 'mixed', 'wood', 'plaster', 'metal', 'mixed', 'green', 'hardcore'][hh(sd + 's') % 9]; if (st === 'hardcore') size = Math.min(size, 6); }
        else if (r < 66 && RORO.length) { svc = 'skip'; size = r < 62 ? 20 : 40; st = ['mixed', 'wood', 'metal', 'mixed'][hh(sd + 's') % 4]; }
        else if (r < 86) { svc = 'grab'; qty = 1 + hh(sd + 'q') % 2; st = ['soil', 'hardcore', 'soil', 'concrete'][hh(sd + 's') % 4]; }
        else { svc = 'muck'; qty = 1 + hh(sd + 'q') % 3; st = 'soil'; }
        var t = svc === 'skip' ? r2(size * DENS[st] * (0.85 + (hh(sd + 'w') % 40) / 100)) : r2(qty * (13.5 + (hh(sd + 'w') % 30) / 10));
        var base = svc === 'skip' ? (size >= 20 ? PR.roro[size].price : (PR.skip[size] || PR.skip[8])) : (svc === 'grab' ? PR.grab : PR.muck) * qty;
        var over = svc === 'skip' && size >= 20 ? Math.max(0, r2(t - PR.roro[size].incl)) : 0;   /* RoRos only carry a weight allowance: skips are all-in */
        out.push({ cust: cid, site: si, svc: svc, size: size, qty: qty, st: st, t: t, base: base, over: over, sell: r2(base + over * PR.overRate), status: 'done', day: off,
          colDay: svc === 'skip' ? Math.min(-1, off + 4 + hh(sd + 'c') % 10) : null, wtn: 'received', po: String(450000 + hh(sd + 'p') % 9000), hist: true });
      }
    });
    out.sort(function (a, b) { return a.day - b.day; }).forEach(function (j, i) { j.id = 'DSG-0' + (620 + i); });
    HC[key] = out; return out;
  }
  /* jobs the office has booked in the yard system for this customer (new bookings, collections and exchanges), shown here as orders */
  var YT = { deliver: 'Delivery', exchange: 'Exchange', collect: 'Collection', wait: 'Wait and load' };
  function yjobs() {
    var y = CS.S.yard, c = cust(); if (!y || !y.jobs) return [];
    return y.jobs.filter(function (x) { return x.cust === cid && x.isNew; }).map(function (x) {
      var si = -1; c.sites.forEach(function (s, i) { if (si < 0 && x.site && s.pc === x.site.pc && s.name === x.site.name) si = i; });
      var skip = x.type !== 'grab' && x.type !== 'muck', size = x.size ? x.size + ' yard ' + (x.size >= 20 ? 'RoRo' : 'skip') : '';
      return { id: x.id, cust: cid, site: si >= 0 ? si : null, siteName: x.site && x.site.name, pc: x.site && x.site.pc, svc: skip ? 'skip' : x.type, size: x.size, qty: x.loads || 1, sell: x.price || 0,
        status: x.status === 'done' ? 'done' : 'confirmed', day: x.day, wtn: x.wtn ? 'received' : null, po: x.po || null, yard: true, kind: x.type,
        what: skip ? (x.type === 'deliver' ? size : YT[x.type] + ', ' + size) : null, noAgain: x.type === 'exchange' || x.type === 'collect' || x.type === 'wait' };
    });
  }
  function jd(j) { return j.what || CS.jobDesc(j); }
  function jobs() { return CS.S.jobs.filter(function (j) { return j.cust === cid; }).concat(yjobs()); }
  function allJobs() { return jobs().concat(hist()); }
  function findJob(id) { return CS.job(id) || yjobs().filter(function (j) { return j.id === id; })[0] || hist().filter(function (j) { return j.id === id; })[0] || null; }
  function poOf(j) { return j.po || (j.yard ? '' : String(450000 + hh(j.id) % 9000)); }
  function streamOf(j) { return j.st || j.stream || (j.svc === 'skip' ? 'mixed' : 'soil'); }
  function recOf(j) { if (j.hist) return STREAM[streamOf(j)][1]; var su = CS.sup(j.sup); return (su && su.recov) || STREAM[streamOf(j)][1]; }
  function tonnesOf(j) { return j.hist ? j.t : CS.tonnes(j); }
  function isLoad(j) { return j.wtn === 'received' && tonnesOf(j) > 0; }
  /* carbon saved: every tonne kept out of landfill avoids the landfill factor less the recycling factor (UK 2026 conversion factors, an estimate) */
  function co2Saved(j) { var t = tonnesOf(j), rec = recOf(j) / 100, heavy = STREAM[streamOf(j)][2]; return t * rec * ((heavy ? 19.55 : 4.65) - 1.01); }
  function againOf(j) { return { site: j.site, svc: j.svc, size: j.size, loads: j.svc === 'skip' ? 1 : (j.qty || 1) }; }
  function itemLabel(it) {
    if (it.svc === 'skip') return it.size >= 20 ? it.size + ' yard RoRo' : it.size + ' yard skip';
    if (it.svc === 'grab') return 'grab hire, ' + plural(it.loads || 1, 'load');
    if (it.svc === 'muck') return 'muckaway, ' + plural(it.loads || 1, 'load');
    return it.svc;
  }
  function lastAt(si) { var L = allJobs().filter(function (j) { return j.site === si && j.svc !== 'other' && !j.noAgain; }).sort(byNew); return L.filter(function (j) { return j.day <= 0; })[0] || L[0] || null; }

  /* ---------- requests: one thread for the customer's own list, one message in the yard office inbox ---------- */
  function reqs() { return CS.S.threads.filter(function (t) { return t.portalReq && !t.done && t.party && t.party.type === 'customer' && t.party.id === cid; }).reverse(); }
  function ymsg(q) { var y = CS.S.yard; if (!y || !q || !q.ym) return null; return (y.inbox || []).filter(function (m) { return m.id === q.ym; })[0] || null; }
  function reqOk(t) { var m = ymsg(t.portalReq); return !!(m && (m.booked || m.done)); }
  function jobReq(j) { if (j.hist) return null; return reqs().filter(function (t) { return (t.portalReq.jobs || []).indexOf(j.id) >= 0; })[0] || null; }
  function waiting() { return reqs(); }
  /* once the office has booked it, the day and time the office booked (it can differ from the day asked for) */
  function reqWhen(t) {
    var q = t.portalReq, m = ymsg(q), y = CS.S.yard;
    if (m && m.booked && m.job && y) { var id = String(m.job).split(',')[0].trim(), j = (y.jobs || []).filter(function (x) { return x.id === id; })[0]; if (j) return dLong(j.day) + ', ' + (j.win && j.win[0] >= 720 ? 'PM' : 'AM'); }
    return whenLbl(q);
  }
  function whenLbl(q) { return q.day + (q.time ? ', ' + (q.time === 'pm' ? 'PM' : 'AM') : ''); }
  function reqTag(t) { return reqOk(t) ? '<span class="tag ok">' + ic('check') + 'Booked by Kestrel</span>' : '<span class="tag amber">' + ic('clock') + 'Requested, Kestrel will confirm</span>'; }
  function stTag(j) {
    var t = jobReq(j);
    if (t) { var k = t.portalReq.kind === 'swap' ? 'Swap' : 'Collection'; return reqOk(t) ? '<span class="tag brand">' + k + ' booked</span>' : '<span class="tag amber">' + ic('clock') + k + ' requested</span>'; }
    var st = ST[j.status] || [cap(j.status), '']; return '<span class="tag ' + st[1] + '">' + st[0] + '</span>';
  }
  function plainSt(j) {
    var t = jobReq(j);
    if (t) return (t.portalReq.kind === 'swap' ? 'Swap ' : 'Collection ') + (reqOk(t) ? 'booked, ' : 'requested, ') + reqWhen(t);
    if (j.status === 'collection') return 'Collection ' + low(CS.fmtDay(j.colDay));
    if (j.status === 'exchange') return 'Swap ' + low(CS.fmtDay(j.exDay));
    return (ST[j.status] || [cap(j.status)])[0];
  }
  function yard() { try { return YC ? YC.ensure(CS.S, CS) : CS.S.yard; } catch (e) { return CS.S.yard || null; } }
  function sendReq(o) {
    var c = cust(), site = c.sites[o.site], siteTxt = site.name + ', ' + site.pc, when = dLong(o.day) + ', ' + (o.time === 'pm' ? 'PM' : 'AM');
    var po = clean(o.po, 30), note = clean(o.note, 160), lines = o.items.map(function (it) { return cap(itemLabel(it)) + (it.job ? ' (' + it.job + ')' : ''); });
    var head = o.kind === 'close' ? 'Close the site, collect everything' : o.kind === 'collect' ? 'Collection' : o.kind === 'swap' ? 'Swap' : 'Booking';
    var text = head + ' requested on the customer portal. ' + (o.kind === 'close' ? lines.length + ' to collect: ' + lines.join(', ') : lines.join(', ')) + '. ' + siteTxt + '. ' + when + '.' + (po ? ' ' + poTxt(po) + '.' : '') + (note ? ' Note from ' + c.first + ': ' + note + '.' : '');
    var single = o.items.length === 1 && o.items[0].job && (o.kind === 'collect' || o.kind === 'swap');
    var t = CS.incoming({ party: { type: 'customer', id: cid }, ch: 'portal', subject: 'Portal ' + head.toLowerCase() + ' request', text: text, scn: single ? { kind: o.kind === 'swap' ? 'exchange' : 'collect', job: o.items[0].job, day: o.day } : (o.kind === 'book' ? null : { kind: 'none' }) });
    var it0 = o.items[0], y = yard(), mid = null;
    if (y) {
      mid = 'p' + Date.now().toString(36) + (hh(text) % 1000);
      var type = o.kind === 'book' ? (it0.svc === 'skip' ? 'deliver' : it0.svc) : o.kind === 'swap' ? 'exchange' : 'collect';
      y.inbox = y.inbox || [];
      y.inbox.push({ id: mid, kind: 'book', ch: 'portal', portal: true, cust: cid, site: o.site, svc: it0.svc === 'skip' ? (it0.size >= 20 ? 'roro' : 'skip') : it0.svc, type: type, size: it0.size || null, loads: it0.svc === 'skip' ? null : (it0.loads || 1),
        day: o.day, time: o.time, note: (po ? poTxt(po) + '. ' : '') + note, po: po || null, subject: 'Customer portal: ' + head.toLowerCase(), text: text, at: Date.now(), unread: true,
        items: o.items.length > 1 ? o.items.map(function (x) { return { job: x.job || null, size: x.size, svc: x.svc }; }) : null });
      y.v = (y.v || 0) + 1;
    }
    t.portalReq = { kind: o.kind, what: o.kind === 'close' ? 'Close the site: ' + plural(lines.length, 'collection') : o.kind === 'collect' ? 'Collect the ' + itemLabel(it0) : o.kind === 'swap' ? 'Swap the ' + itemLabel(it0) : cap(itemLabel(it0)),
      lines: lines, site: siteTxt, siteIdx: o.site, day: dLong(o.day), dayOff: o.day, time: o.time, po: po, jobs: o.items.map(function (x) { return x.job; }).filter(Boolean), item: o.kind === 'book' ? it0 : null, quote: false, price: o.price != null ? o.price : null, ym: mid, at: Date.now() };
    CS.commit('portal');
    return t;
  }

  /* ---------- filters: sites and period, shared by Orders, Waste and carbon and the reports ---------- */
  var FKEY = 'ks3-portal-f-' + cid, F = { sites: null, per: 'all', from: '', to: '' };
  try { var f0 = JSON.parse(localStorage.getItem(FKEY) || 'null'); if (f0) { F.sites = Array.isArray(f0.sites) ? f0.sites : null; F.per = f0.per || 'all'; F.from = f0.from || ''; F.to = f0.to || ''; } } catch (e) {}
  function saveF() { try { localStorage.setItem(FKEY, JSON.stringify(F)); } catch (e) {} }
  var PER = [['all', 'All time'], ['year', 'Last year'], ['6m', '6 months'], ['month', 'This month so far'], ['pick', 'Pick dates']];
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function isoOff(iso) { var m = /^(\d{4})-(\d\d)-(\d\d)$/.exec(iso || ''); if (!m) return null; return Math.round((new Date(+m[1], +m[2] - 1, +m[3]) - CS.dayDate(0)) / 864e5); }
  function offIso(off) { var d = CS.dayDate(off); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function range() {
    var now = CS.dayDate(0);
    if (F.per === 'year') return [-365, 1e9, 'Last 12 months'];
    if (F.per === '6m') return [Math.round((new Date(now.getFullYear(), now.getMonth() - 6, now.getDate()) - now) / 864e5), 1e9, 'Last 6 months'];
    if (F.per === 'month') return [1 - now.getDate(), 0, MONL[now.getMonth()] + ' so far'];
    if (F.per === 'pick') {
      var a = isoOff(F.from), b = isoOff(F.to), x;
      if (a != null && b != null && a > b) { x = a; a = b; b = x; }
      return [a == null ? -1e9 : a, b == null ? 1e9 : b, (a == null ? 'Start' : dNum(a)) + ' to ' + (b == null ? 'today' : dNum(b))];
    }
    return [-1e9, 1e9, 'All time'];
  }
  function siteOk(i) { return !F.sites || F.sites.indexOf(i) >= 0; }
  function inF(j, noSite) { var r = range(); return j.day >= r[0] && j.day <= r[1] && (noSite || siteOk(j.site)); }
  function sitesLbl() {
    var c = cust(), n = c.sites.length, sel = F.sites;
    if (!sel || sel.length >= n) return 'All sites';
    if (!sel.length) return 'No sites';
    if (sel.length === 1) return siteShort(sel[0]);
    return sel.length + ' of ' + n + ' sites';
  }
  function siteDrop() {
    var c = cust();
    return '<div class="cp-dd' + (ddOpen ? ' open' : '') + '" id="cpDd"><button class="cp-ddb" data-act="ddT" aria-expanded="' + ddOpen + '">' + ic('map-pin') + '<span>' + h(sitesLbl()) + '</span>' + ic('chevron-down') + '</button>' +
      (ddOpen ? '<div class="cp-ddp" role="group" aria-label="Sites"><div class="cp-ddq"><button data-act="ddAll">' + ic('checks') + 'Select all</button><button data-act="ddNone">' + ic('x') + 'Select none</button></div>' +
        c.sites.map(function (s, i) { return '<label class="cp-ddi" data-act="ddS" data-i="' + i + '"><input type="checkbox" tabindex="-1"' + (siteOk(i) ? ' checked' : '') + '><span><b>' + h(s.name) + '</b><small>' + h(s.pc) + '</small></span></label>'; }).join('') +
        '<button class="btn pri" data-act="ddT">Done</button></div>' : '') + '</div>';
  }
  function fbar(noSites) {
    return '<div class="cp-fbar cp-noprint">' + (noSites ? '' : siteDrop()) +
      '<label class="cp-per">' + ic('calendar') + '<select id="fPer" data-bind="per" aria-label="Period">' + PER.map(function (p) { return '<option value="' + p[0] + '"' + (F.per === p[0] ? ' selected' : '') + '>' + p[1] + '</option>'; }).join('') + '</select>' + ic('chevron-down') + '</label>' +
      (F.per === 'pick' ? '<label class="cp-date"><span>From</span><input type="date" id="fFrom" data-bind="from" value="' + h(F.from) + '" max="' + offIso(0) + '"></label><label class="cp-date"><span>To</span><input type="date" id="fTo" data-bind="to" value="' + h(F.to) + '" max="' + offIso(0) + '"></label>' : '') + '</div>';
  }

  /* ---------- totals for a list of orders ---------- */
  function sInfo(k) { var y = YC && YC.STREAMS && YC.STREAMS[k]; return { n: STREAM[k] ? STREAM[k][0] : k, ewc: y ? y.ewc : '17 09 04' }; }
  function agg(list) {
    var loads = list.filter(isLoad), r = { list: list, loads: loads, t: 0, d: 0, co2: 0, streams: {}, spend: 0 };
    loads.forEach(function (j) { var t = tonnesOf(j), rec = recOf(j) / 100, k = streamOf(j), s = r.streams[k] = r.streams[k] || { k: k, t: 0, d: 0, n: 0 }; r.t += t; r.d += t * rec; r.co2 += co2Saved(j); s.t += t; s.d += t * rec; s.n++; });
    list.forEach(function (j) { if (j.status !== 'booked') r.spend += j.sell || 0; });
    r.pct = r.t ? Math.round(r.d / r.t * 100) : null; return r;
  }
  function monthsOf(list) {
    var r = range(), now = CS.dayDate(0), L = list.filter(isLoad);
    var first = r[0] > -1e8 ? CS.dayDate(r[0]) : CS.dayDate(L.reduce(function (a, j) { return Math.min(a, j.day); }, 0));
    var last = r[1] < 1e8 ? CS.dayDate(Math.min(r[1], 0)) : now, out = [];
    var d = new Date(first.getFullYear(), first.getMonth(), 1), end = new Date(last.getFullYear(), last.getMonth(), 1);
    while (d <= end && out.length < 40) { out.push({ y: d.getFullYear(), m: d.getMonth(), key: d.getFullYear() + '-' + d.getMonth(), t: 0, d: 0, co2: 0, n: 0 }); d = new Date(d.getFullYear(), d.getMonth() + 1, 1); }
    if (out.length > 13) out = out.slice(-13);
    L.forEach(function (j) { var dd = CS.dayDate(j.day); out.forEach(function (o) { if (o.y === dd.getFullYear() && o.m === dd.getMonth()) { var t = tonnesOf(j); o.t += t; o.d += t * recOf(j) / 100; o.co2 += co2Saved(j); o.n++; } }); });
    out.forEach(function (o) { o.p = o.t ? Math.round(o.d / o.t * 100) : null; o.cq = o.co2 / 1000; });
    return out;
  }
  function co2Txt(kg) { return kg >= 1000 ? r1(kg / 1000) + ' t' : Math.round(kg) + ' kg'; }
  function mLbl(o, n) { return MON[o.m] + (o.m === 0 && n > 6 ? ' ' + String(o.y).slice(2) : ''); }
  function vbars(ms, key, fmt, cls, noDrill) {
    var mx = Math.max.apply(null, ms.map(function (o) { return o[key]; }).concat([0.0001]));
    return '<div class="cp-vb ' + (cls || '') + (ms.length > 7 ? ' many' : '') + '">' + ms.map(function (o) {
      var v = o[key], tag = noDrill ? 'div' : 'button';
      return '<' + tag + ' class="cp-vbc"' + (noDrill ? '' : ' data-act="drill" data-k="m" data-v="' + o.key + '"' + (o.n ? '' : ' disabled') + ' aria-label="' + MONL[o.m] + ' ' + o.y + ', ' + (v ? fmt(v) : 'none') + '"') + '><span class="v">' + (v ? fmt(v) : '') + '</span><span class="b"><i style="height:' + (v ? Math.max(4, Math.round(v / mx * 100)) : 0) + '%"></i></span><small>' + mLbl(o, ms.length) + '</small></' + tag + '>';
    }).join('') + '</div>';
  }
  function pline(ms) {
    var pts = ms.filter(function (o) { return o.p != null; }); if (!pts.length) return '<div class="cp-none">No loads in this period.</div>';
    var lo = Math.max(0, Math.min(80, Math.floor((Math.min.apply(null, pts.map(function (o) { return o.p; })) - 4) / 10) * 10)), W = 600, H = 190, n = ms.length;
    function X(i) { return n === 1 ? W / 2 : 24 + i * (W - 48) / (n - 1); }
    function Yp(p) { return 26 + (100 - p) / (100 - lo) * (H - 46); }
    var path = [], dots = '';
    ms.forEach(function (o, i) { if (o.p == null) return; path.push((path.length ? 'L' : 'M') + X(i).toFixed(1) + ' ' + Yp(o.p).toFixed(1)); dots += '<g data-act="drill" data-k="m" data-v="' + o.key + '" class="pt"><circle cx="' + X(i).toFixed(1) + '" cy="' + Yp(o.p).toFixed(1) + '" r="13" fill="transparent"/><circle cx="' + X(i).toFixed(1) + '" cy="' + Yp(o.p).toFixed(1) + '" r="5"/><text x="' + X(i).toFixed(1) + '" y="' + (Yp(o.p) - 11).toFixed(1) + '" text-anchor="middle">' + o.p + '%</text></g>'; });
    var grid = [lo, Math.round((lo + 100) / 2), 100].map(function (g) { return '<line x1="0" x2="' + W + '" y1="' + Yp(g) + '" y2="' + Yp(g) + '"/><text class="ax" x="2" y="' + (Yp(g) - 3) + '">' + g + '%</text>'; }).join('');
    return '<div class="cp-line"><svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Recycling rate by month"><g class="gr">' + grid + '</g><path d="' + path.join(' ') + '"/>' + dots + '</svg><div class="cp-lx' + (n > 7 ? ' many' : '') + '">' + ms.map(function (o) { return '<span>' + mLbl(o, n) + '</span>'; }).join('') + '</div></div>';
  }
  function streamBars(r, noDrill) {
    var L = Object.keys(r.streams).map(function (k) { return r.streams[k]; }).sort(function (a, b) { return b.t - a.t; }), mx = L.length ? L[0].t : 1;
    return L.map(function (s) {
      var tag = noDrill ? 'div' : 'button', p = Math.round(s.d / s.t * 100);
      return '<' + tag + ' class="cp-sb"' + (noDrill ? '' : ' data-act="drill" data-k="s" data-v="' + s.k + '"') + '><span class="l"><b>' + h(sInfo(s.k).n) + '</b><small>' + plural(s.n, 'load') + ' · ' + p + '% recycled</small></span><span class="t"><i style="width:' + Math.max(3, Math.round(s.t / mx * 100)) + '%"><em style="width:' + p + '%"></em></i></span><span class="n">' + r1(s.t) + ' t</span>' + (noDrill ? '' : ic('chevron-right', 'go')) + '</' + tag + '>';
    }).join('') || '<div class="cp-none">No loads in this period.</div>';
  }
  function drillList() {
    if (!drill) return [];
    var list = allJobs().filter(function (j) { return inF(j) && isLoad(j); });
    if (drill.k === 's') return list.filter(function (j) { return streamOf(j) === drill.v; });
    return list.filter(function (j) { var d = CS.dayDate(j.day); return d.getFullYear() + '-' + d.getMonth() === drill.v; });
  }
  function openDrill(k, v) {
    drill = { k: k, v: v };
    var L = drillList().sort(byNew), r = agg(L), title;
    if (k === 's') title = sInfo(v).n; else { var p = v.split('-'); title = MONL[+p[1]] + ' ' + p[0]; }
    $('#layer').innerHTML = '<div class="scrim" data-act="closeL"></div><div class="modal cpsh cpdrill" role="dialog" aria-label="' + h(title) + '"><div class="mhd"><h2>' + ic(k === 's' ? 'stack' : 'calendar') + h(title) + '</h2><button class="iconbtn" data-act="closeL" aria-label="Close">' + ic('x') + '</button></div>' +
      '<div class="mbd"><div class="cp-dk"><div><small>Loads</small><b>' + L.length + '</b></div><div><small>Tonnes</small><b>' + r1(r.t) + '</b></div><div><small>Recycled</small><b>' + (r.pct == null ? 'n/a' : r.pct + '%') + '</b></div><div><small>Carbon saved</small><b>' + co2Txt(r.co2) + '</b></div></div>' +
      '<div class="cp-card cp-dl">' + (L.map(function (j) { return '<button class="cp-row" data-act="wtn" data-id="' + j.id + '"><span class="rico">' + ic('certificate') + '</span><span class="bd"><b>' + j.id + ' · ' + h(jd(j)) + '</b><small>' + h(fDay(j.day)) + ' · ' + h(siteShort(j.site)) + ' · ' + h(sInfo(streamOf(j)).n) + '</small></span><span class="cp-dn"><b>' + r2(tonnesOf(j)) + ' t</b><small>' + recOf(j) + '% recycled</small></span></button>'; }).join('') || '<div class="cp-none">No loads.</div>') + '</div>' +
      '<p class="cp-note">Tap a load to see its waste transfer note.</p></div></div>';
  }

  /* ---------- page frame ---------- */
  function chrome() {
    S = CS.S;
    var theme = params.get('theme') || S.settings.theme;
    document.documentElement.setAttribute('data-theme', theme);
    $('#callBtn').innerHTML = ic('phone') + '<span>01632 960 555</span>';
  }
  function nav() {
    var on = function (k) { return view === k ? 'on' : ''; };
    var items = [['home', 'home', 'Home', 'Home'], ['hire', 'skip', 'On hire', 'On hire'], ['orders', 'list', 'Orders', 'Orders'], ['green', 'leaf', 'Waste and carbon', 'Carbon'], ['report', 'chart', 'Reports', 'Reports'], ['docs', 'file-text', 'Documents', 'Docs']];
    $('#cpnav').innerHTML = items.map(function (x) { return '<button data-act="go" data-v="' + x[0] + '" class="' + on(x[0]) + '">' + ic(x[1] === 'chart' ? 'trending-up' : x[1]) + '<span class="lg">' + x[2] + '</span><span class="sm">' + x[3] + '</span></button>'; }).join('');
    $('#bookTop').innerHTML = ic('plus') + 'Book a job';
    var tabs = [['home', 'home', 'Home'], ['hire', 'skip', 'On hire'], ['book', 'plus', 'Book'], ['orders', 'list', 'Orders'], ['green', 'leaf', 'Carbon'], ['docs', 'file-text', 'Docs']];
    $('#ptabs').innerHTML = tabs.map(function (x) { return '<button data-act="' + (x[0] === 'book' ? 'book' : 'go') + '" data-v="' + x[0] + '" class="' + on(x[0]) + (x[0] === 'book' ? ' main' : '') + '">' + ic(x[1]) + x[2] + '</button>'; }).join('');
  }
  function foot() {
    return '<p class="cp-demo cp-noprint">Requests go to the Kestrel Skips office and a person confirms each one.' + (embed ? '' : ' <a class="link" href="index.html#customers">Back to the office</a>') + '</p>';
  }
  function hashOf(v) { return v === 'home' ? '' : v === 'report' ? '#report-' + rsite : '#' + v; }
  function go(v, keepScroll) {
    view = v; ddOpen = false; if (v === 'book' && !B) B = newB();
    try { history.replaceState(null, '', location.pathname + location.search + hashOf(v)); } catch (e) {}
    render(); if (!keepScroll) window.scrollTo(0, 0);
  }
  function render() {
    chrome();
    document.body.classList.add('cp');
    var ae = document.activeElement, fid = ae && ae.id && $('#cview').contains(ae) ? ae.id : null, ss = null;
    if (fid) { try { ss = ae.selectionStart; } catch (e) {} }
    nav();
    var V = { book: vBook, hire: vHire, orders: vOrders, docs: vDocs, green: vGreen, report: vReport }[view] || vHome;
    $('#cview').innerHTML = V() + foot();
    if (fid) { var el = document.getElementById(fid); if (el) { el.focus(); try { if (ss != null) el.setSelectionRange(ss, ss); } catch (e2) {} } }
  }

  /* ---------- home ---------- */
  function reqRow(t) {
    var q = t.portalReq;
    return '<div class="cp-row"><span class="rico">' + ic(reqOk(t) ? 'circle-check' : 'clock') + '</span><span class="bd"><b>' + h(q.what) + '</b><small>' + h(q.site) + ' · ' + h(reqWhen(t)) + (q.po ? ' · ' + h(poTxt(q.po)) : '') + '</small>' +
      (q.lines && q.lines.length > 1 ? '<small>' + h(q.lines.join(', ')) + '</small>' : '') + '</span>' + reqTag(t) + '</div>';
  }
  function waitBlock() { var w = waiting(); return w.length ? '<div class="cp-sec">' + ic('clock') + 'Your requests</div><div class="cp-card cp-wait">' + w.map(reqRow).join('') + '</div>' : ''; }
  function hireBtns(j) {
    if (j.status !== 'onhire' || !canCollect(j) || jobReq(j)) return '';
    return '<div class="cp-sjb"><button class="btn pri" data-act="collect" data-id="' + j.id + '">' + ic('truck') + 'Book collection</button><button class="btn" data-act="swap" data-id="' + j.id + '">' + ic('exchange') + 'Swap it</button></div>';
  }
  function siteJob(j) {
    var t = jobReq(j), sub = t ? (t.portalReq.kind === 'swap' ? 'Swap ' : 'Collection ') + reqWhen(t) : whenTxt(j);
    if (onSite(j) && canCollect(j) && !t && daysOn(j) > 0) sub += ' · ' + hireTxt(j);
    return '<div class="cp-sj"><div class="cp-sjt"><span class="bd"><b>' + h(jd(j)) + '</b><small>' + h(sub) + ' · ' + j.id + '</small></span>' + stTag(j) + '</div>' + hireBtns(j) + '</div>';
  }
  function collectable(si) { return jobs().filter(function (j) { return j.site === si && j.status === 'onhire' && canCollect(j) && !jobReq(j); }); }
  function againBtn(j, cls, lbl) { return j ? '<button class="btn ' + (cls || '') + '" data-act="again" data-id="' + j.id + '">' + ic('refresh') + h(lbl || 'Book again') + '</button>' : ''; }
  function siteCard(s, i, js) {
    var live = js.filter(function (j) { return j.site === i && j.status !== 'done'; }).sort(function (a, b) { return (onSite(b) ? 1 : 0) - (onSite(a) ? 1 : 0) || a.day - b.day; });
    var n = live.filter(onSite).length, last = lastAt(i), col = collectable(i);
    return '<div class="cp-card"><div class="hd"><span class="pin">' + ic('map-pin') + '</span><span class="bd"><b>' + h(s.name) + '</b><small>' + h(s.pc) + ' · ' + (n ? n + ' on site now' : 'Nothing on site') + '</small></span></div>' +
      (live.map(siteJob).join('') || '<div class="cp-none">Nothing on this site right now.</div>') +
      '<div class="ft cp-ft">' + (last ? againBtn(last, 'pri cp-big', 'Book again: ' + itemLabel(againOf(last))) : '<button class="btn pri cp-big" data-act="book" data-site="' + i + '">' + ic('plus') + 'Book a job here</button>') +
      '<div class="cp-ft2">' + (last ? '<button class="btn" data-act="book" data-site="' + i + '">' + ic('plus') + 'Something else</button>' : '') +
      (col.length ? '<button class="btn" data-act="close" data-site="' + i + '">' + ic('archive') + 'Close this site</button>' : '') +
      '<button class="btn" data-act="rep" data-site="' + i + '">' + ic('trending-up') + 'Site report</button></div></div></div>';
  }
  function orderRow(j, again) {
    return '<div class="cp-or"><button class="cp-row" data-act="conf" data-id="' + j.id + '"><span class="rico">' + ic(CS.svc(j.svc).icon || 'truck') + '</span><span class="bd"><b>' + h(jd(j)) + '</b><small>' + j.id + ' · ' + h(siteShort(j.site)) + ' · ' + h(whenTxt(j)) + (again === 'po' && poOf(j) ? ' · ' + h(poTxt(poOf(j))) : '') + '</small></span>' + stTag(j) + ic('chevron-right', 'go') + '</button>' +
      (again && !j.noAgain ? '<button class="btn cp-ag" data-act="again" data-id="' + j.id + '" aria-label="Book again: ' + h(itemLabel(againOf(j))) + '">' + ic('refresh') + '<span>Book again</span></button>' : '') + '</div>';
  }
  function vHome() {
    var c = cust(), js = jobs(), now = CS.dayDate(0);
    var on = js.filter(onSite), month = allJobs().filter(function (j) { var d = CS.dayDate(j.day); return d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear(); });
    var unpaid = S.invoices.filter(function (i) { return i.cust === cid && i.status !== 'paid'; }), owed = unpaid.reduce(function (a, i) { return a + i.amount; }, 0);
    var all = allJobs(), wtns = all.filter(function (j) { return j.wtn === 'received'; }), r = agg(all);
    var recent = all.slice().sort(byNew).slice(0, 4);
    return '<div class="cp-hero"><div class="bd"><h1>Hello ' + h(c.first) + '</h1><p>' + h(c.name) + '. Your sites, orders and paperwork in one place.</p></div><button class="btn pri" data-act="book">' + ic('plus') + 'Book a job</button></div>' +
      waitBlock() +
      '<div class="cp-stats">' +
      '<button class="cp-stat" data-act="go" data-v="hire"><small>' + ic('skip') + 'On hire now</small><b>' + on.length + '</b><span>' + (on.length === 1 ? 'on your sites' : 'on your sites') + '</span></button>' +
      '<button class="cp-stat" data-act="ordF" data-f="all"><small>' + ic('calendar') + 'Orders this month</small><b>' + month.length + '</b><span>' + MONL[now.getMonth()] + ' ' + now.getFullYear() + '</span></button>' +
      '<button class="cp-stat" data-act="docTab" data-tab="inv"><small>' + ic('receipt') + 'Invoices to pay</small><b>' + unpaid.length + '</b><span>' + (unpaid.length ? money(owed, true) + ' + VAT' : 'All paid up') + '</span></button>' +
      '<button class="cp-stat" data-act="go" data-v="green"><small>' + ic('leaf') + 'Kept out of landfill</small><b>' + (r.pct == null ? 'n/a' : r.pct + '%') + '</b><span>' + Math.round(r.t) + ' t moved, ' + wtns.length + ' notes</span></button>' +
      '</div>' +
      '<div class="cp-sec">' + ic('map-pin') + 'Your sites</div><div class="cp-sites' + (c.sites.length === 1 ? ' solo' : '') + '">' + c.sites.map(function (s, i) { return siteCard(s, i, js); }).join('') + '</div>' +
      '<div class="cp-sec">' + ic('list') + 'Latest orders<span class="sp"></span><a class="link" data-act="go" data-v="orders">All orders</a></div><div class="cp-card">' + (recent.map(function (j) { return orderRow(j, true); }).join('') || '<div class="cp-none">No orders yet.</div>') + '</div>';
  }

  /* ---------- on hire: what is on each site now ---------- */
  function vHire() {
    var c = cust(), js = jobs(), on = js.filter(onSite);
    var body = c.sites.map(function (s, i) {
      var L = js.filter(function (j) { return j.site === i && onSite(j); }).sort(function (a, b) { return a.day - b.day; });
      var up = js.filter(function (j) { return j.site === i && coming(j); }).sort(function (a, b) { return a.day - b.day; });
      if (!L.length && !up.length) return '';
      var col = collectable(i);
      return '<div class="cp-card"><div class="hd"><span class="pin">' + ic('map-pin') + '</span><span class="bd"><b>' + h(s.name) + '</b><small>' + h(s.pc) + ' · ' + (L.length ? L.length + ' on site now' : 'Nothing on site yet') + '</small></span>' +
        (col.length ? '<button class="btn cp-hb" data-act="close" data-site="' + i + '">' + ic('archive') + '<span>Close this site</span></button>' : '') + '</div>' +
        L.map(function (j) {
          var t = jobReq(j), d = daysOn(j);
          return '<div class="cp-hi"><span class="cp-dy' + (d > 14 ? ' long' : '') + '"><b>' + d + '</b><small>' + (d === 1 ? 'day' : 'days') + '</small></span><span class="bd"><b>' + h(jd(j)) + '</b><small>' + j.id + ' · Delivered ' + h(low(fDay(j.day))) +
            (t ? ' · ' + (t.portalReq.kind === 'swap' ? 'Swap ' : 'Collection ') + h(reqWhen(t)) : j.status === 'collection' ? ' · Collection ' + h(low(CS.fmtDay(j.colDay))) : j.status === 'exchange' ? ' · Swap ' + h(low(CS.fmtDay(j.exDay))) : '') + '</small></span>' +
            '<span class="cp-ha">' + (j.status === 'onhire' && canCollect(j) && !t ? '<button class="btn pri" data-act="collect" data-id="' + j.id + '">' + ic('truck') + 'Book collection</button>' : stTag(j)) + '</span></div>';
        }).join('') +
        (up.length ? '<div class="cp-hsub">Coming up</div>' + up.map(function (j) {
          return '<div class="cp-hi up"><span class="cp-dy"><b>' + ic('calendar') + '</b></span><span class="bd"><b>' + h(jd(j)) + '</b><small>' + j.id + ' · ' + h(whenTxt(j)) + (canCollect(j) ? '' : ' · Delivered only, nothing to collect') + '</small></span><span class="cp-ha">' + stTag(j) + '</span></div>';
        }).join('') : '') + '</div>';
    }).join('');
    return '<div class="cp-h"><div class="bd"><h1>On hire now</h1><p>' + on.length + ' on your sites. Book a collection, or close a site in one go. Grab, wait and load and muckaway are delivered only.</p></div></div>' +
      (body || '<div class="cp-card"><div class="cp-none">Nothing on hire right now.</div></div>');
  }

  /* ---------- orders ---------- */
  function ordHay(j) {
    var s = CS.jobSite(j), x = j.id + ' ' + swapTxt(j.id) + ' ' + poOf(j) + ' ' + s.name + ' ' + swapTxt(s.name) + ' ' + s.pc + ' ' + mapPc(s.pc) + ' ' + jd(j) + ' ' + CS.svc(j.svc).name + ' ' + (isRoro(j) ? 'roro ro-ro' : '') + ' ' + sInfo(streamOf(j)).n;
    return x.toLowerCase();
  }
  function ordList() {
    var q = ordQ.toLowerCase().replace(/\s+/g, ' ').trim(), qs = q.replace(/[\s-]+/g, '');
    var js = allJobs().filter(function (j) { return inF(j); }).sort(byNew);
    var list = js.filter(function (j) { return ordF === 'all' || (ordF === 'site' && onSite(j)) || (ordF === 'coming' && coming(j)) || (ordF === 'done' && j.status === 'done'); });
    if (q) list = list.filter(function (j) { var hy = ordHay(j); return hy.indexOf(q) >= 0 || hy.replace(/[\s-]+/g, '').indexOf(qs) >= 0; });
    var more = list.length > 60 ? list.length - 60 : 0;
    return (list.slice(0, 60).map(function (j) { return orderRow(j, 'po'); }).join('') || '<div class="cp-none">' + (q ? 'Nothing matches that search.' : 'No orders for these sites and dates.') + '</div>') +
      (more ? '<div class="cp-none">' + more + ' older orders. Narrow the dates to see them.</div>' : '');
  }
  function vOrders() {
    var js = allJobs().filter(function (j) { return inF(j); });
    var F2 = [['all', 'All', js.length], ['site', 'On site', js.filter(onSite).length], ['coming', 'Coming up', js.filter(coming).length], ['done', 'Completed', js.filter(function (j) { return j.status === 'done'; }).length]];
    if (!F2.some(function (f) { return f[0] === ordF && f[2]; })) ordF = 'all';
    return '<div class="cp-h"><div class="bd"><h1>Your orders</h1><p>Everything booked with Kestrel Skips, live and past. Tap one to see it, or book it again.</p></div></div>' +
      waitBlock() +
      '<label class="cp-search cp-osearch">' + ic('search') + '<input id="ordQ" data-bind="ordQ" type="search" autocomplete="off" placeholder="Order number, PO, postcode or service" aria-label="Search orders" value="' + h(ordQ) + '"></label>' +
      fbar() +
      '<div class="cp-seg">' + F2.filter(function (f) { return f[0] === 'all' || f[2]; }).map(function (f) { return '<button data-act="ordF" data-f="' + f[0] + '" class="' + (ordF === f[0] ? 'on' : '') + '">' + f[1] + ' ' + f[2] + '</button>'; }).join('') + '</div>' +
      '<div class="cp-card" id="ordList">' + ordList() + '</div>';
  }

  /* ---------- waste and carbon: a dashboard from the transfer notes ---------- */
  function vGreen() {
    var c = cust(), list = allJobs().filter(function (j) { return inF(j); }), r = agg(list), ms = monthsOf(list);
    var notes = list.filter(function (j) { return j.wtn && (onSite(j) || j.status === 'done'); }), have = notes.filter(function (j) { return j.wtn === 'received'; }).length;
    var sites = c.sites.map(function (s, i) { var x = agg(list.filter(function (j) { return j.site === i; })); return { i: i, n: s.name, t: x.t, loads: x.loads.length, p: x.pct, co2: x.co2 }; }).filter(function (x) { return siteOk(x.i); });
    return '<div class="cp-hero"><div class="bd"><h1>Waste and carbon</h1><p>' + h(c.name) + '. ' + h(sitesLbl()) + ', ' + h(range()[2].toLowerCase()) + '. Tap a month or a waste stream to see the loads behind it.</p></div>' +
      '<div class="cp-hbtns"><button class="btn" data-act="greenCsv">' + ic('download') + 'Download CSV</button><button class="btn pri" data-act="rep" data-site="all">' + ic('printer') + 'Report for all sites</button></div></div>' +
      fbar() +
      '<div class="cp-kp">' +
      '<div class="cp-k hero"><small>' + ic('leaf') + 'Kept out of landfill</small><b>' + (r.pct == null ? 'n/a' : r.pct + '%') + '</b><span>' + r1(r.d) + ' of ' + r1(r.t) + ' tonnes</span></div>' +
      '<div class="cp-k"><small>' + ic('truck') + 'Waste moved</small><b>' + r1(r.t) + ' t</b><span>' + plural(r.loads.length, 'load') + '</span></div>' +
      '<div class="cp-k"><small>' + ic('sparkles') + 'Carbon saved</small><b>' + co2Txt(r.co2) + '</b><span>CO2e, against landfill</span></div>' +
      '<div class="cp-k"><small>' + ic('certificate') + 'Transfer notes</small><b>' + have + '</b><span>' + (have < notes.length ? (notes.length - have) + ' more on the way' : 'every load covered') + '</span></div></div>' +
      (r.loads.length ? '<div class="cp-g2">' +
        '<div class="cp-card cp-ch"><div class="hd"><span class="bd"><b>' + ic('stack') + 'Tonnes by month</b><small>Tap a month for its loads</small></span></div>' + vbars(ms, 't', function (v) { return r1(v) + ''; }) + '</div>' +
        '<div class="cp-card cp-ch"><div class="hd"><span class="bd"><b>' + ic('trending-up') + 'Recycling rate</b><small>% kept out of landfill each month</small></span></div>' + pline(ms) + '</div>' +
        '<div class="cp-card cp-ch"><div class="hd"><span class="bd"><b>' + ic('leaf') + 'Waste streams</b><small>Tonnes, and the share recycled</small></span></div><div class="cp-sbs">' + streamBars(r) + '</div></div>' +
        '<div class="cp-card cp-ch"><div class="hd"><span class="bd"><b>' + ic('sparkles') + 'Carbon saved</b><small>Tonnes of CO2e each month</small></span></div>' + vbars(ms, 'cq', function (v) { return v >= 10 ? Math.round(v) + '' : v >= 1 ? r1(v) + '' : r2(v) + ''; }, 'co2') + '</div>' +
        '</div>' +
        '<div class="cp-card"><div class="hd"><span class="bd"><b>' + ic('map-pin') + 'By site</b></span></div>' + sites.map(function (x) {
          return '<button class="cp-row" data-act="rep" data-site="' + x.i + '"><span class="rico">' + ic('map-pin') + '</span><span class="bd"><b>' + h(x.n) + '</b><small>' + r1(x.t) + ' t · ' + plural(x.loads, 'load') + ' · ' + co2Txt(x.co2) + ' CO2e saved</small></span>' + (x.p == null ? '<span class="tag">No loads</span>' : '<span class="tag ' + (x.p >= 90 ? 'ok' : 'amber') + '">' + x.p + '% recycled</span>') + ic('chevron-right', 'go') + '</button>';
        }).join('') + '</div>'
        : '<div class="cp-card"><div class="cp-none">No loads for these sites and dates. Try All time or All sites.</div></div>') +
      '<p class="cp-note">Tonnes come off the weighbridge ticket for each load. Recycling is the transfer station\'s own reported rate for each waste stream. Carbon saved is an estimate from the UK government\'s 2026 conversion factors, comparing recycling with landfill.</p>';
  }

  /* ---------- reports: one site, or all of them, ready to print or save as a PDF ---------- */
  function vReport() {
    var c = cust(), all = rsite === 'all' || !c.sites[+rsite], si = all ? null : +rsite;
    var list = allJobs().filter(function (j) { return inF(j, !all) && (all || j.site === si); }).sort(byNew), r = agg(list), ms = monthsOf(list);
    var onNow = jobs().filter(function (j) { return onSite(j) && (all ? siteOk(j.site) : j.site === si); }).sort(function (a, b) { return a.day - b.day; });
    var site = all ? null : c.sites[si], made = CS.dayDate(0);
    var chips = '<div class="cp-rchips cp-noprint"><button class="' + (all ? 'on' : '') + '" data-act="rep" data-site="all">All sites</button>' + c.sites.map(function (s, i) { return '<button class="' + (si === i ? 'on' : '') + '" data-act="rep" data-site="' + i + '">' + h(s.name.split(',')[0]) + '</button>'; }).join('') + '</div>';
    var stRows = Object.keys(r.streams).map(function (k) { return r.streams[k]; }).sort(function (a, b) { return b.t - a.t; });
    return '<div class="cp-h cp-noprint"><div class="bd"><h1>' + (all ? 'Report for all sites' : 'Site report') + '</h1><p>Orders, what is on hire, tonnes, recycling, carbon, transfer notes and spend. Download it as a PDF to send on.</p></div>' +
      '<button class="btn pri cp-big" data-act="print">' + ic('download') + 'Download report</button></div>' + chips + fbar(!all) +
      '<article class="cp-rep" id="cpRep">' +
      '<header class="cp-rh"><img src="brand/kestrel-logo.svg" alt="Kestrel Skips"><div><h2>' + (all ? 'All sites report' : 'Site report') + '</h2><p><b>' + h(c.name) + '</b><br>' + (all ? h(sitesLbl()) + (F.sites && F.sites.length < c.sites.length ? ': ' + h(F.sites.map(siteShort).join(', ')) : '') : h(site.name + ', ' + site.pc)) + '<br>' + h(range()[2]) + ' · Made ' + h(dNum(0)) + '</p></div></header>' +
      '<div class="cp-rk">' +
      '<div><small>Orders</small><b>' + list.length + '</b></div><div><small>On hire now</small><b>' + onNow.length + '</b></div><div><small>Tonnes moved</small><b>' + r1(r.t) + '</b></div>' +
      '<div><small>Recycled</small><b>' + (r.pct == null ? 'n/a' : r.pct + '%') + '</b></div><div><small>Carbon saved</small><b>' + co2Txt(r.co2) + '</b></div><div><small>Spend</small><b>' + money(r.spend) + '</b><em>+ VAT</em></div></div>' +
      '<section><h3>On hire now</h3>' + (onNow.length ? '<div class="tw"><table class="t cp-rt"><thead><tr><th>Order</th><th>What</th>' + (all ? '<th>Site</th>' : '') + '<th>Delivered</th><th>Status</th><th class="r">Days on hire</th></tr></thead><tbody>' +
        onNow.map(function (j) { return '<tr><td>' + j.id + '</td><td>' + h(jd(j)) + '</td>' + (all ? '<td>' + h(siteShort(j.site)) + '</td>' : '') + '<td>' + h(dNum(j.day)) + '</td><td>' + h(plainSt(j)) + '</td><td class="r">' + daysOn(j) + '</td></tr>'; }).join('') + '</tbody></table></div>' : '<p class="cp-rnone">Nothing on hire.</p>') + '</section>' +
      (r.loads.length ? '<section class="cp-rsplit"><div><h3>Tonnes by month</h3>' + vbars(ms, 't', function (v) { return r1(v) + ''; }, 'rep', true) + '</div><div><h3>Waste streams</h3><table class="t cp-rt"><thead><tr><th>Stream</th><th class="r">Loads</th><th class="r">Tonnes</th><th class="r">Recycled</th></tr></thead><tbody>' +
        stRows.map(function (s) { return '<tr><td>' + h(sInfo(s.k).n) + '</td><td class="r">' + s.n + '</td><td class="r">' + r1(s.t) + '</td><td class="r">' + Math.round(s.d / s.t * 100) + '%</td></tr>'; }).join('') + '</tbody></table></div></section>' : '') +
      '<section><h3>Orders</h3>' + (list.length ? '<div class="tw"><table class="t cp-rt"><thead><tr><th>Date</th><th>Order</th><th>What</th>' + (all ? '<th>Site</th>' : '') + '<th>PO</th><th>Status</th><th class="r">Net</th></tr></thead><tbody>' +
        list.map(function (j) { var st = ST[j.status] || [cap(j.status)]; return '<tr><td>' + h(dNum(j.day)) + '</td><td>' + j.id + '</td><td>' + h(jd(j)) + '</td>' + (all ? '<td>' + h(siteShort(j.site)) + '</td>' : '') + '<td>' + h(poOf(j)) + '</td><td>' + h(st[0]) + '</td><td class="r">' + money(j.sell || 0) + '</td></tr>'; }).join('') +
        '<tr class="tot"><td colspan="' + (all ? 6 : 5) + '"><b>Total spend</b></td><td class="r"><b>' + money(r.spend) + '</b></td></tr></tbody></table></div>' : '<p class="cp-rnone">No orders in this period.</p>') + '</section>' +
      '<section><h3>Waste transfer notes</h3>' + (r.loads.length ? '<div class="tw"><table class="t cp-rt"><thead><tr><th>Note</th><th>Date</th><th>Order</th>' + (all ? '<th>Site</th>' : '') + '<th>Waste</th><th>EWC</th><th class="r">Tonnes</th><th class="r">Recycled</th></tr></thead><tbody>' +
        r.loads.slice().sort(byNew).map(function (j) { var si2 = sInfo(streamOf(j)); return '<tr><td>WTN-' + j.id.replace(/\D/g, '') + '</td><td>' + h(dNum(j.day)) + '</td><td>' + j.id + '</td>' + (all ? '<td>' + h(siteShort(j.site)) + '</td>' : '') + '<td>' + h(si2.n) + '</td><td>' + h(si2.ewc) + '</td><td class="r">' + r2(tonnesOf(j)) + '</td><td class="r">' + recOf(j) + '%</td></tr>'; }).join('') + '</tbody></table></div>' : '<p class="cp-rnone">No transfer notes in this period.</p>') + '</section>' +
      '<footer class="cp-rf">Kestrel Skips Ltd · Registered waste carrier CBDU123456 · Tonnes from the weighbridge ticket for each load. Carbon saved is an estimate from the UK government\'s 2026 conversion factors. Prices exclude VAT.</footer>' +
      '</article>';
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
    var js = allJobs().sort(byNew);
    if (tab === 'wtn') return js.filter(function (j) { return j.wtn === 'received'; }).map(function (j) {
      return { act: 'wtn', id: j.id, icon: 'certificate', t: j.id + ' · ' + jd(j), s: siteLine(j) + ' · ' + CS.fmtDay(j.day), tag: '<span class="tag ok">On file</span>', hay: j.id + ' ' + jd(j) + ' ' + siteLine(j) };
    });
    if (tab === 'conf') return js.filter(function (j) { return j.status !== 'booked'; }).map(function (j) {
      return { act: 'conf', id: j.id, icon: 'file-text', t: j.id + ' · ' + jd(j), s: siteLine(j) + ' · ' + whenTxt(j), tag: stTag(j), hay: j.id + ' ' + jd(j) + ' ' + siteLine(j) };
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
  var DT = [['wtn', 'Waste transfer notes'], ['conf', 'Order confirmations'], ['inv', 'Invoices'], ['stmt', 'Statements']];
  function docList() {
    var q = docQ.toLowerCase().replace(/\s+/g, ' ').trim(), all = docItems(docTab);
    var list = all.filter(function (d) { return !q || d.hay.toLowerCase().indexOf(q) >= 0 || d.hay.toLowerCase().replace(/\s+/g, '').indexOf(q.replace(/\s+/g, '')) >= 0; });
    return list.map(function (d) {
      return '<button class="cp-row" data-act="' + d.act + '" data-id="' + d.id + '"><span class="rico">' + ic(d.icon) + '</span><span class="bd"><b>' + h(d.t) + '</b><small>' + h(d.s) + '</small></span>' + d.tag + ic('chevron-right', 'go') + '</button>';
    }).join('') || '<div class="cp-none">' + (all.length ? 'Nothing matches that search.' : 'None on file yet.') + '</div>';
  }
  function vDocs() {
    return '<div class="cp-h"><div class="bd"><h1>Your documents</h1><p>Waste transfer notes, order confirmations, invoices and a statement for each month.</p></div></div>' +
      '<div class="cp-tools"><div class="cp-tabs">' + DT.map(function (t) { return '<button data-act="docTab" data-tab="' + t[0] + '" class="' + (docTab === t[0] ? 'on' : '') + '"><span>' + t[1] + '</span><i>' + docItems(t[0]).length + '</i></button>'; }).join('') + '</div>' +
      '<label class="cp-search">' + ic('search') + '<input id="docQ" data-bind="docQ" type="search" autocomplete="off" placeholder="Search order number, site or postcode" aria-label="Search documents" value="' + h(docQ) + '"></label></div>' +
      '<div class="cp-card" id="docList">' + docList() + '</div>';
  }
  function docModal(title, body) {
    $('#layer').innerHTML = '<div class="scrim" data-act="closeL"></div><div class="modal cpdoc" role="dialog" aria-label="' + h(title) + '"><div class="mhd"><h2>' + h(title) + '</h2><button class="iconbtn" data-act="closeL" aria-label="Close">' + ic('x') + '</button></div><div class="mbd"><div class="doc">' + body + '</div></div></div>';
  }
  function docHead(title, sub) { return '<div class="dochd"><img src="brand/kestrel-logo.svg" alt="Kestrel Skips"><div><h4>' + title + '</h4><span>' + sub + ' · Sample document for the demo</span></div></div>'; }
  function bx(k, v) { return '<div class="bx"><small>' + k + '</small>' + v + '</div>'; }
  var D = {
    wtn: function (id) {
      var j = findJob(id); if (!j) return;
      var si = sInfo(streamOf(j)), c = CS.cust(cid), s = CS.jobSite(j), heavy = STREAM[streamOf(j)] && STREAM[streamOf(j)][2];
      var tip = YC && YC.TIPS ? (heavy && j.svc !== 'skip' ? YC.TIPS.soil : YC.TIPS.yard) : { n: 'Kestrel Skips transfer station', permit: 'EPR/DS4821WK' };
      docModal('Waste transfer note ' + j.id, docHead('Waste Transfer Note', 'WTN-' + j.id.replace(/\D/g, '') + ' · ' + dNum(j.day)) + '<div class="dg">' +
        bx('Waste', h(si.n) + '<br>EWC ' + h(si.ewc) + '<br>Container: ' + h(jd(j))) + bx('Site', h(s.name) + '<br>' + h(s.pc)) +
        bx('Transferor (producer)', h(c.name) + '<br>PO ' + h(poOf(j))) + bx('Carrier', 'Kestrel Skips Ltd<br>CBDU123456') +
        bx('Taken to', h(tip.n) + '<br>Permit ' + h(tip.permit)) + bx('Weight', '<span class="big">' + r2(tonnesOf(j)) + ' t</span><br>' + recOf(j) + '% recycled') + '</div>');
    },
    conf: function (id) {
      var j = findJob(id); if (!j) return;
      var c = CS.cust(cid), s = CS.jobSite(j), wait = j.status === 'booked', st = ST[j.status] || [cap(j.status)];
      docModal((wait ? 'Order ' : 'Order confirmation ') + j.id, docHead(wait ? 'Order, waiting to be confirmed' : 'Order confirmation', 'Order ' + j.id) + '<div class="dg">' +
        bx('Customer', h(c.name) + '<br>' + h(c.contact)) + bx('Site', h(s.name) + '<br>' + h(s.pc)) +
        bx('What', '<span class="big">' + h(jd(j)) + '</span>') + bx(j.status === 'onhire' || j.status === 'done' || j.status === 'exchange' || j.status === 'collection' ? 'Delivered' : 'Delivery day', dNum(j.day) + (j.eta && coming(j) ? '<br>Window ' + h(j.eta) : '')) +
        bx('Price', j.kind === 'collect' ? 'Included in the hire' : '<span class="big">' + money(j.sell, true) + '</span> + VAT' + (j.over ? '<br>Includes ' + j.over + ' t over the RoRo allowance' : '')) + bx('PO', h(poOf(j))) + bx('Status', h(st[0]) + (j.status === 'exchange' ? '<br>Swap ' + dNum(j.exDay) : j.status === 'collection' ? '<br>Collection ' + dNum(j.colDay) : '')) + '</div>' +
        '<p class="dn">' + (wait ? 'Kestrel Skips is confirming this order. You will get a confirmation once it is booked.' : 'Kestrel Skips Ltd, registered waste carrier CBDU123456.' + (j.wtn ? ' The waste transfer note is filed under Documents once it is in.' : '')) + '</p>' +
        '<div class="cp-dact">' + (j.wtn === 'received' ? '<button class="btn" data-act="wtn" data-id="' + j.id + '">' + ic('certificate') + 'Transfer note</button>' : '') + (j.svc !== 'other' && !j.noAgain ? '<button class="btn pri" data-act="again" data-id="' + j.id + '">' + ic('refresh') + 'Book again</button>' : '') + '</div>');
    },
    inv: function (id) {
      var i = CS.inv(id), c = CS.cust(cid); if (!i) return;
      var ij = invJobs(i);
      var rows = ij.length ? ij.map(function (j) { return '<tr><td>' + h(jd(j)) + '<small>' + j.id + ' · ' + h(siteLine(j)) + '</small></td><td class="r">' + money(j.sell, true) + '</td></tr>'; }).join('')
        : '<tr><td>Services on account<small>See your statement for the month</small></td><td class="r">' + money(i.amount, true) + '</td></tr>';
      docModal('Invoice ' + i.id, docHead('Invoice ' + i.id, 'Sent ' + dNum(i.issued)) + '<div class="dg" style="margin-bottom:12px">' + bx('To', h(c.name) + '<br>' + h(c.contact)) +
        bx(i.status === 'paid' ? 'Paid' : 'Due', i.status === 'paid' ? dNum(i.paidDay != null ? i.paidDay : 0) : dNum(i.due) + (i.due < 0 ? '<br>' + (-i.due) + ' days over' : '')) + '</div>' +
        '<table class="dt"><tr><th>Item</th><th class="r">Net</th></tr>' + rows +
        '<tr><td>Net</td><td class="r">' + money(i.amount, true) + '</td></tr><tr><td>VAT at 20%</td><td class="r">' + money(gross(i.amount) - i.amount, true) + '</td></tr>' +
        '<tr class="tot"><td><b>Total</b></td><td class="r"><b>' + money(gross(i.amount), true) + '</b></td></tr></table>' +
        '<p class="dn">' + (i.status === 'paid' ? 'Paid, thank you.' : 'Terms: ' + h(c.terms) + '.') + '</p>');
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


  /* ---------- book a job: one short screen. Site, what, day, AM or PM, PO if they want, send ---------- */
  function newB(site) { return { site: site != null ? site : null, addr: '', pc: '', svc: null, size: 8, loads: 1, day: null, time: 'am', po: '', note: '', sent: null }; }
  function bItem() { return B.svc === 'skip' ? { svc: 'skip', size: B.size, loads: 1 } : B.svc ? { svc: B.svc, loads: B.loads } : null; }
  /* the price: from Kestrel's own price list, the same one the office books from */
  function rate(site, it) {
    if (site == null || site === 'new' || !it) return null;
    var y = CS.S.yard, J0 = { type: it.svc === 'skip' ? 'deliver' : it.svc, size: it.svc === 'skip' ? it.size : null, loads: it.svc === 'skip' ? null : (it.loads || 1) };
    try { if (YC && YC.priceFor) return YC.priceFor(y || null, J0); } catch (e) {}
    return null;
  }
  function fixPc(p) { p = String(p || '').toUpperCase().replace(/[^A-Z0-9]/g, ''); return p.length > 3 ? p.slice(0, -3) + ' ' + p.slice(-3) : p; }
  /* bank holidays: New Year's Day, Christmas Day and Boxing Day, moved to the next weekday when they fall at a weekend */
  function hols(y) {
    var out = [], L = [new Date(y, 0, 1), new Date(y, 11, 25), new Date(y, 11, 26)];
    L.forEach(function (d) { var x = new Date(d); while (x.getDay() === 0 || x.getDay() === 6 || out.indexOf(x.toDateString()) >= 0) x.setDate(x.getDate() + 1); out.push(x.toDateString()); });
    return out;
  }
  function isHol(off) { var d = CS.dayDate(off); return hols(d.getFullYear()).indexOf(d.toDateString()) >= 0; }
  function workDays(n) { var out = [], off = 0; while (out.length < n && off < 40) { off++; var w = CS.dayDate(off).getDay(); if (w !== 0 && w !== 6 && !isHol(off)) out.push(off); } return out; }
  function dayPick(sel, act) {
    var L = workDays(5), other = sel != null && L.indexOf(sel) < 0;
    return '<div class="cp-days">' + L.map(function (off) {
      var d = CS.dayDate(off);
      return '<button class="cp-opt' + (sel === off ? ' on' : '') + '" data-act="' + act + '" data-k="day" data-v="' + off + '"><b>' + (off === 1 ? 'Tomorrow' : DOWL[d.getDay()]) + '</b><small>' + d.getDate() + ' ' + MON[d.getMonth()] + '</small></button>';
    }).join('') + '<label class="cp-opt cp-pick' + (other ? ' on' : '') + '">' + ic('calendar') + '<span><b>' + (other ? h(DOW[CS.dayDate(sel).getDay()] + ' ' + CS.dayDate(sel).getDate() + ' ' + MON[CS.dayDate(sel).getMonth()]) : 'Pick a date') + '</b><small>Later on</small></span><input type="date" data-pick="' + act + '" min="' + offIso(1) + '" value="' + (other ? offIso(sel) : '') + '" aria-label="Pick a date"></label></div>';
  }
  function timePick(sel, act) {
    return '<div class="cp-ampm">' + [['am', 'AM', 'Morning, 8 to 12'], ['pm', 'PM', 'Afternoon, 12 to 4']].map(function (t) { return '<button class="cp-opt' + (sel === t[0] ? ' on' : '') + '" data-act="' + act + '" data-k="time" data-v="' + t[0] + '"><b>' + t[1] + '</b><small>' + t[2] + '</small></button>'; }).join('') + '</div>';
  }
  function vBook() {
    if (!B) B = newB();
    var c = cust();
    if (B.sent) {
      var q = B.sent;
      return '<div class="cp-wiz"><div class="cp-done"><span class="big">' + ic('check') + '</span><h2>Requested</h2>' +
        '<p>Kestrel Skips will confirm it. It shows under Your requests until they do.</p>' +
        '<div class="what">' + h(q.what) + '<br>' + h(q.site) + '<br>' + h(whenLbl(q)) + (q.po ? '<br>' + h(poTxt(q.po)) : '') + (q.price != null ? '<br>' + money(q.price) + ' + VAT, from the price list' : '') + '</div>' +
        '<div class="btns"><button class="btn pri" data-act="go" data-v="home">' + ic('home') + 'Back to home</button><button class="btn" data-act="bkAgain">' + ic('plus') + 'Book another</button></div></div></div>';
    }
    var it = bItem(), r = rate(B.site, it), ready = B.site != null && it && B.day != null && (B.site !== 'new' || (clean(B.addr).length > 3 && fixPc(B.pc).length > 5));
    var opt = function (k, v, lbl, sub) { var on = k === 'skip' ? B.svc === 'skip' && B.size === v : B.svc === k; return '<button class="cp-opt' + (on ? ' on' : '') + '" data-act="bk" data-k="' + k + '" data-v="' + v + '"><b>' + lbl + '</b>' + (sub ? '<small>' + sub + '</small>' : '') + '</button>'; };
    return '<div class="cp-wiz"><div class="cp-h"><div class="bd"><h1>Book a job</h1><p>Pick the site, what you need and the day. Kestrel Skips confirms it.</p></div></div>' +
      '<div class="cp-q"><span class="n">1</span>Which site?</div><div class="cp-opts">' + c.sites.map(function (s, i) {
        return '<button class="cp-opt rowy' + (B.site === i ? ' on' : '') + '" data-act="bk" data-k="site" data-v="' + i + '"><span class="pin">' + ic('map-pin') + '</span><span class="bd"><b>' + h(s.name) + '</b><small>' + h(s.pc) + '</small></span></button>';
      }).join('') + '<button class="cp-opt rowy' + (B.site === 'new' ? ' on' : '') + '" data-act="bk" data-k="site" data-v="new"><span class="pin">' + ic('plus') + '</span><span class="bd"><b>A new site</b><small>Add the address</small></span></button></div>' +
      (B.site === 'new' ? '<div class="cp-form cp-f2"><div class="field"><label for="bkAddr">Site address</label><input id="bkAddr" data-bind="addr" autocomplete="off" placeholder="12 Mill Lane, Duston" value="' + h(B.addr) + '"></div><div class="field"><label for="bkPc">Postcode</label><input id="bkPc" data-bind="pc" autocomplete="off" placeholder="NN5 6AB" value="' + h(B.pc) + '"></div></div>' : '') +
      '<div class="cp-q"><span class="n">2</span>What do you need?<small>Skips are all-in: the weight is in the price.</small></div>' +
      '<div class="cp-grp">' + ic('skip') + 'Skips</div><div class="cp-opts six">' + SIZES.map(function (z) { return opt('skip', z, z + ' yard'); }).join('') + '</div>' +
      (RORO.length ? '<div class="cp-grp">' + ic('truck') + 'RoRos</div><div class="cp-opts">' + RORO.map(function (z) { return opt('skip', z, z + ' yard RoRo', PR.roro[z].incl + ' tonnes included'); }).join('') + '</div>' : '') +
      '<div class="cp-grp">' + ic('backhoe') + 'Grab and muckaway</div><div class="cp-opts">' + opt('grab', 1, 'Grab hire', 'Soil and rubble by the load. Mixed waste by the tonne') + opt('muck', 1, 'Muckaway', 'By the load') + '</div>' +
      (B.svc === 'grab' || B.svc === 'muck' ? '<div class="cp-loads"><span>How many loads?</span><span class="cp-stepper"><button data-act="bkLoads" data-d="-1" aria-label="One load fewer">-</button><span>' + plural(B.loads, 'load') + '</span><button data-act="bkLoads" data-d="1" aria-label="One load more">+</button></span></div>' : '') +
      '<div class="cp-q"><span class="n">3</span>Which day?</div>' + dayPick(B.day, 'bk') + timePick(B.time, 'bk') +
      '<div class="cp-form cp-f2"><div class="field"><label for="bkPo">PO number (optional)</label><input id="bkPo" data-bind="po" autocomplete="off" placeholder="451120" value="' + h(B.po) + '"></div>' +
      '<div class="field"><label for="bkNote">Note for the driver (optional)</label><input id="bkNote" data-bind="note" autocomplete="off" placeholder="Gate code, where it goes" value="' + h(B.note) + '"></div></div>' +
      '<div class="cp-sum"><dl><dt>Site</dt><dd>' + (B.site == null ? '<span class="muted">Pick a site</span>' : B.site === 'new' ? h(clean(B.addr, 60) || 'New site') + ' ' + h(fixPc(B.pc)) : h(siteShort(B.site))) + '</dd><dt>What</dt><dd>' + (it ? h(cap(itemLabel(it))) : '<span class="muted">Pick what you need</span>') + '</dd><dt>When</dt><dd>' + (B.day != null ? h(dLong(B.day)) + ', ' + (B.time === 'pm' ? 'PM' : 'AM') : '<span class="muted">Pick a day</span>') + '</dd>' +
      (r != null ? '<dt>Price</dt><dd>' + money(r) + ' <small class="muted">+ VAT, from the price list</small></dd>' : '') + '</dl>' +
      '<div class="act"><button class="btn pri" data-act="bkSend"' + (ready ? '' : ' aria-disabled="true"') + '>' + ic('send') + 'Send request</button><p>Kestrel Skips confirms every request' + (r == null && it ? ' and the price' : '') + '.</p></div></div></div>';
  }
  function sendBooking() {
    var it = bItem();
    if (B.site == null) { toast('Pick a site first.', 'map-pin'); return; }
    if (!it) { toast('Pick what you need.', 'skip'); return; }
    if (B.day == null) { toast('Pick a day.', 'calendar'); return; }
    var c = cust(), site = B.site;
    if (site === 'new') {
      if (clean(B.addr).length < 4) { toast('Add the site address.', 'map-pin'); return; }
      if (!/^[A-Z]{1,2}\d[A-Z\d]?\d[A-Z]{2}$/.test(fixPc(B.pc).replace(' ', ''))) { toast('Add the full site postcode.', 'map-pin'); return; }
      c.sites.push({ name: clean(B.addr, 80), pc: fixPc(B.pc), added: true }); site = c.sites.length - 1;
    }
    var r = rate(site, it), t = sendReq({ kind: 'book', site: site, items: [it], day: B.day, time: B.time, po: B.po, note: B.note, price: r });
    B.sent = t.portalReq; CS.commit('portal'); window.scrollTo(0, 0);
  }

  /* ---------- quick sheets: book again, book a collection, swap, close a site ---------- */
  function openSheet(o) { SH = o; SH.time = SH.time || 'am'; SH.po = SH.po || ''; drawSheet(); }
  function drawSheet() {
    if (!SH) return;
    var c = cust(), s = c.sites[SH.site], title, top = '', btn;
    if (SH.mode === 'again') {
      title = 'Book again';
      var r = rate(SH.site, SH.it);
      top = '<div class="cp-shw"><span class="rico">' + ic(SH.it.svc === 'skip' ? 'skip' : 'truck') + '</span><span class="bd"><b>' + h(cap(itemLabel(SH.it))) + '</b><small>' + h(s.name + ', ' + s.pc) + (r != null ? ' · ' + money(r) + ' + VAT, from the price list' : '') + '</small></span></div>' +
        (SH.it.svc !== 'skip' ? '<div class="cp-loads"><span>How many loads?</span><span class="cp-stepper"><button data-act="shLoads" data-d="-1" aria-label="One load fewer">-</button><span>' + plural(SH.it.loads || 1, 'load') + '</span><button data-act="shLoads" data-d="1" aria-label="One load more">+</button></span></div>' : '');
      btn = 'Send request';
    } else if (SH.mode === 'close') {
      var L = jobs().filter(function (j) { return j.site === SH.site && onSite(j) && canCollect(j); }), n = Object.keys(SH.pick).filter(function (k) { return SH.pick[k]; }).length, live = L.filter(function (j) { return j.status === 'onhire' && !jobReq(j); });
      title = 'Close this site';
      top = '<p class="cp-shp">' + h(s.name + ', ' + s.pc) + '. Everything ticked is collected on the day you pick.</p>' +
        (live.length > 1 ? '<div class="cp-shq"><button data-act="shAll">' + ic('checks') + 'Tick all</button><button data-act="shNone">' + ic('x') + 'Untick all</button></div>' : '') +
        '<div class="cp-card cp-shl">' + L.map(function (j) {
          var ok = j.status === 'onhire' && !jobReq(j);
          return ok ? '<label class="cp-ck" data-act="shPick" data-id="' + j.id + '"><input type="checkbox" tabindex="-1"' + (SH.pick[j.id] ? ' checked' : '') + '><span class="bd"><b>' + h(jd(j)) + '</b><small>' + j.id + ' · ' + hireTxt(j) + '</small></span></label>'
            : '<div class="cp-ck off"><span class="bd"><b>' + h(jd(j)) + '</b><small>' + j.id + '</small></span>' + stTag(j) + '</div>';
        }).join('') + '</div>';
      btn = n ? 'Request ' + plural(n, 'collection') : 'Tick what to collect';
    } else {
      var j = findJob(SH.job), sw = SH.mode === 'swap';
      title = sw ? 'Swap it' : 'Book a collection';
      top = '<div class="cp-shw"><span class="rico">' + ic(sw ? 'exchange' : 'truck') + '</span><span class="bd"><b>' + h(jd(j)) + '</b><small>' + h(s.name + ', ' + s.pc) + ' · ' + j.id + ' · ' + hireTxt(j) + '</small></span></div>' +
        (sw ? '<p class="cp-shp">We take the full one and leave an empty one the same size.</p>' : '');
      btn = sw ? 'Request the swap' : 'Request the collection';
    }
    var dis = SH.day == null || (SH.mode === 'close' && !Object.keys(SH.pick).some(function (k) { return SH.pick[k]; }));
    $('#layer').innerHTML = '<div class="scrim" data-act="closeL"></div><div class="modal cpsh" role="dialog" aria-label="' + h(title) + '"><div class="mhd"><h2>' + h(title) + '</h2><button class="iconbtn" data-act="closeL" aria-label="Close">' + ic('x') + '</button></div><div class="mbd">' + top +
      '<div class="cp-q">Which day?</div>' + dayPick(SH.day, 'sh') + timePick(SH.time, 'sh') +
      '<div class="field cp-shpo"><label for="shPo">PO number (optional)</label><input id="shPo" data-bind="shPo" autocomplete="off" placeholder="451120" value="' + h(SH.po) + '"></div></div>' +
      '<div class="mft"><button class="btn pri lg cp-shgo" data-act="shSend"' + (dis ? ' aria-disabled="true"' : '') + '>' + ic('send') + h(btn) + '</button></div></div>';
  }
  function sendSheet() {
    if (!SH) return;
    if (SH.day == null) { toast('Pick a day first.', 'calendar'); return; }
    var o = { site: SH.site, day: SH.day, time: SH.time, po: SH.po }, msg;
    if (SH.mode === 'again') { o.kind = 'book'; o.items = [SH.it]; o.price = rate(SH.site, SH.it); msg = cap(itemLabel(SH.it)) + ' requested for ' + dLong(SH.day) + '. Kestrel Skips will confirm.'; }
    else if (SH.mode === 'close') {
      var ids = Object.keys(SH.pick).filter(function (k) { return SH.pick[k]; }); if (!ids.length) { toast('Tick what to collect.', 'archive'); return; }
      o.kind = 'close'; o.items = ids.map(function (id) { var j = findJob(id); return { svc: 'skip', size: j.size, job: id }; });
      msg = plural(ids.length, 'collection') + ' requested for ' + dLong(SH.day) + '. Kestrel Skips will confirm.';
    } else { var j = findJob(SH.job); o.kind = SH.mode; o.items = [{ svc: 'skip', size: j.size, job: j.id }]; msg = (SH.mode === 'swap' ? 'Swap' : 'Collection') + ' requested for ' + dLong(SH.day) + '. Kestrel Skips will confirm.'; }
    sendReq(o); SH = null; $('#layer').innerHTML = ''; render(); toast(msg, 'circle-check');
  }

  /* a quote sent from the office, opened from the link in the WhatsApp or email */
  function renderQuote() {
    chrome();
    var q = CS.quote(qid);
    if (!q) { $('#cview').innerHTML = '<div class="phello"><h2>Quote not found</h2><p>Give us a ring on 01632 960 555 and we\'ll sort it.</p></div>'; return; }
    var p = CS.party(q.cust ? { type: 'customer', id: q.cust } : { type: 'lead', id: q.lead });
    var held = new Date(); held.setDate(held.getDate() + 14);
    $('#cview').innerHTML = '<div class="phello"><h2>Hi ' + h(p.first) + '</h2><p>Here\'s your price from Kestrel Skips. One tap and it\'s booked.</p></div>' +
      '<div class="acard pquote"><small class="muted">Quote ' + h(q.id) + '</small><b class="pqi">' + h(q.desc) + '</b>' + (q.when ? '<span class="muted">' + h(q.when) + (q.pc ? ' · ' + h(q.pc) : '') + '</span>' : '') +
      '<div class="pqp">' + money(q.sell) + '<small> + VAT</small></div>' +
      '<ul class="pqinc"><li>' + ic('check') + 'Delivery and collection</li><li>' + ic('check') + 'Waste transfer note, sent to you</li>' + (q.permit ? '<li>' + ic('check') + 'Council permit sorted</li>' : '') + '<li>' + ic('check') + 'Registered carrier CBDU123456</li></ul>' +
      '<small class="muted">Price held until ' + held.toLocaleDateString('en-GB', { day: 'numeric', month: 'long' }) + '</small>' +
      (q.accepted ? '<div class="note" style="background:var(--ok-l);margin-top:12px">' + ic('circle-check') + '<span><b>Accepted, thank you.</b> We\'ll confirm the delivery window on WhatsApp shortly.</span></div>' :
        '<div class="btns" style="margin-top:14px;grid-template-columns:1fr"><button class="btn pri" data-act="acceptQ" style="height:48px;font-size:15px">' + ic('check') + 'Accept and book it</button><a class="btn" href="tel:03301225711">' + ic('phone') + 'Ring us about it</a></div>') + '</div>' +
      '<p class="muted" style="text-align:center;font-size:11.5px;margin:10px 0 0">One number for everything. Same person, every time.<br>Demo with sample data.</p>';
  }
  function acceptQuote() {
    var q = CS.quote(qid); if (!q || q.accepted) return;
    q.accepted = true; q.status = 'won';
    var p = q.cust ? { type: 'customer', id: q.cust } : { type: 'lead', id: q.lead };
    CS.incoming({ party: p, ch: 'portal', subject: 'Quote ' + q.id + ' accepted', text: 'Accepted quote ' + q.id + ': ' + (q.item || q.desc) + ' at ' + (q.pc || '') + ' ' + (q.when || '').toLowerCase() + ', ' + money(q.sell) + ' + VAT. Please book it.' });
    CS.commit('portal'); renderQuote(); toast('Accepted. Kestrel Skips will confirm the window on WhatsApp.', 'circle-check');
  }

  var A = {
    go: function (el) { if (el.dataset.v === 'report') rsite = 'all'; go(el.dataset.v); },
    book: function (el) { B = newB(el.dataset.site != null ? +el.dataset.site : null); go('book'); },
    rep: function (el) { rsite = el.dataset.site; A.closeL(); go('report'); },
    print: function () { ddOpen = false; render(); setTimeout(function () { window.print(); }, 60); },
    ordF: function (el) { ordF = el.dataset.f; go('orders', view === 'orders'); },
    docTab: function (el) { docTab = el.dataset.tab; docQ = ''; go('docs', view === 'docs'); },
    ddT: function () { ddOpen = !ddOpen; render(); },
    ddAll: function () { F.sites = null; saveF(); render(); },
    ddNone: function () { F.sites = []; saveF(); render(); },
    ddS: function (el) {
      var i = +el.dataset.i, n = cust().sites.length, cur = F.sites ? F.sites.slice() : cust().sites.map(function (s, k) { return k; });
      var at = cur.indexOf(i); if (at >= 0) cur.splice(at, 1); else cur.push(i);
      cur.sort(); F.sites = cur.length === n ? null : cur; saveF(); render();
    },
    drill: function (el) { openDrill(el.dataset.k, el.dataset.v); },
    greenCsv: function () {
      var c = cust(), L = allJobs().filter(function (j) { return inF(j) && isLoad(j); }).sort(byNew), r = agg(L), rows = [['Date', 'Order', 'PO', 'Site', 'What', 'Waste', 'EWC', 'Tonnes', 'Recycled %', 'Carbon saved kg CO2e']];
      L.forEach(function (j) { var si = sInfo(streamOf(j)); rows.push([dNum(j.day), swapTxt(j.id), poOf(j), swapTxt(siteLine(j)), jd(j), si.n, si.ewc, r2(tonnesOf(j)), recOf(j), Math.round(co2Saved(j))]); });
      rows.push([]); rows.push(['Total', '', '', '', '', '', '', r1(r.t), r.pct == null ? '' : r.pct, Math.round(r.co2)]);
      var csv = rows.map(function (x) { return x.map(function (v) { v = String(v == null ? '' : v); return /[",\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; }).join(','); }).join('\n');
      try { var a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' })); a.download = c.name.replace(/[^A-Za-z0-9]+/g, '-') + '-waste-and-carbon.csv'; document.body.appendChild(a); a.click(); setTimeout(function () { a.remove(); }, 500); } catch (e) {}
      toast('Your waste and carbon figures are downloading.', 'download');
    },
    again: function (el) { var j = findJob(el.dataset.id); if (!j) return; openSheet({ mode: 'again', site: j.site, it: againOf(j), day: null }); },
    collect: function (el) { var j = findJob(el.dataset.id); if (!j) return; openSheet({ mode: 'collect', site: j.site, job: j.id, day: null }); },
    swap: function (el) { var j = findJob(el.dataset.id); if (!j) return; openSheet({ mode: 'swap', site: j.site, job: j.id, day: null }); },
    close: function (el) { var si = +el.dataset.site, pick = {}; collectable(si).forEach(function (j) { pick[j.id] = true; }); openSheet({ mode: 'close', site: si, pick: pick, day: null }); },
    sh: function (el) { if (!SH) return; var k = el.dataset.k; SH[k] = k === 'day' ? +el.dataset.v : el.dataset.v; drawSheet(); },
    shLoads: function (el) { if (!SH || !SH.it) return; SH.it.loads = Math.max(1, Math.min(8, (SH.it.loads || 1) + (+el.dataset.d))); drawSheet(); },
    shPick: function (el) { if (!SH) return; var id = el.dataset.id; SH.pick[id] = !SH.pick[id]; drawSheet(); },
    shAll: function () { if (!SH) return; collectable(SH.site).forEach(function (j) { SH.pick[j.id] = true; }); drawSheet(); },
    shNone: function () { if (!SH) return; SH.pick = {}; drawSheet(); },
    shSend: function () { sendSheet(); },
    wtn: function (el) { D.wtn(el.dataset.id); },
    conf: function (el) { D.conf(el.dataset.id); },
    inv: function (el) { D.inv(el.dataset.id); },
    stmt: function (el) { D.stmt(el.dataset.id); },
    bk: function (el) {
      var k = el.dataset.k, v = el.dataset.v;
      if (k === 'site') { B.site = v === 'new' ? 'new' : +v; render(); if (v === 'new') { var a = $('#bkAddr'); if (a) a.focus(); } return; }
      if (k === 'skip') { B.svc = 'skip'; B.size = +v; }
      else if (k === 'grab' || k === 'muck') { B.svc = k; }
      else if (k === 'day') B.day = +v;
      else if (k === 'time') B.time = v;
      render();
    },
    bkLoads: function (el) { B.loads = Math.max(1, Math.min(8, B.loads + (+el.dataset.d))); render(); },
    bkSend: function () { sendBooking(); },
    bkAgain: function () { B = newB(); go('book'); },
    acceptQ: function () { acceptQuote(); },
    closeL: function () { $('#layer').innerHTML = ''; SH = null; drill = null; }
  };
  document.addEventListener('click', function (e) {
    if (ddOpen && !e.target.closest('#cpDd')) { ddOpen = false; if (!e.target.closest('[data-act]')) { render(); return; } }
    var el = e.target.closest('[data-act]'); if (!el) return; var a = el.getAttribute('data-act');
    if (A[a]) { e.preventDefault(); A[a](el); }
  });
  function bind(e) {
    var el = e.target, k = el && el.getAttribute && el.getAttribute('data-bind');
    if (el && el.getAttribute && el.getAttribute('data-pick') && e.type === 'change') {
      var off = isoOff(el.value), who = el.getAttribute('data-pick');
      if (off == null || off < 1) return;
      var wd = CS.dayDate(off).getDay(); if (wd === 0 || wd === 6 || isHol(off)) { toast('Kestrel Skips works Monday to Friday. Pick a weekday.', 'calendar'); el.value = ''; return; }
      if (who === 'sh' && SH) { SH.day = off; drawSheet(); } else if (who === 'bk' && B) { B.day = off; render(); }
      return;
    }
    if (!k) return;
    if (k === 'docQ') { docQ = el.value; var l = $('#docList'); if (l) l.innerHTML = docList(); }
    else if (k === 'ordQ') { ordQ = el.value; var l2 = $('#ordList'); if (l2) l2.innerHTML = ordList(); }
    else if (k === 'per') { if (e.type !== 'change') return; F.per = el.value; if (F.per === 'pick' && !F.from) { F.from = offIso(-90); F.to = offIso(0); } saveF(); render(); }
    else if (k === 'from' || k === 'to') { if (e.type !== 'change') return; F[k] = el.value; saveF(); render(); }
    else if (k === 'shPo') { if (SH) SH.po = el.value; }
    else if (B) { B[k] = el.value; if (e.type === 'change' && (k === 'addr' || k === 'pc')) render(); }
  }
  document.addEventListener('input', bind);
  document.addEventListener('change', bind);
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') { if (ddOpen) { ddOpen = false; render(); } A.closeL(); }
  });
  window.addEventListener('hashchange', function () { if (qid) return; var v = readHash(location.hash); if (v !== view || v === 'report') { A.closeL(); go(v); } });
  CS.on(function () { if (!$('#layer').innerHTML) { if (qid) renderQuote(); else render(); } });
  if (qid) renderQuote(); else render();
})();
