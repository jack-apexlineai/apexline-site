/* Breakdown and call out (George, video 6 Dec 2026 14:38): "a breakdown slash call out section... it will pretty much
   generate a job as if we was booking it in... breakdown location, customer, contact number, driver's contact number...
   it actually generates a map... once we hit that send button, it goes as a high priority to the technician on call...
   I've accepted the job, I'm in transit... a live map so we can see the technician on the way... I have arrived at scene...
   what we found, upload photos, does it need recovery... once the job's complete it sends us the job card so we can invoice".

   One file for both apps. What is kept on the job (no new collection):
     j.type 'Breakdown', priority 'high', source 'Breakdown'
     j.breakdown  what the office typed: where (text, the point on the map, how it was found), the miles, the contacts, the fault
     j.bdSteps    the technician's steps, each { at, by }: accepted, onway, arrived, told (the customer told), done; gps 'on' or 'denied'
     j.bdSite     at the scene: found, recovery 'yes' or 'no', recoveryNote, photos (the photo queue marks)
     j.bdTrail    where the iPad was while On my way: [{ lat, lng, acc, at }], only while that job is On my way
     j.bdSeen     the newest of those, sent every 45 seconds while On my way (the office shows how long ago)
     j.bdOfficePhotos  photos the office put on the call out (29 Dec, George: "a tab so we can upload photos, whether that be
                  from the office or the technician... the plate number, the chassis number, the parts he needs... so then my
                  parts department can pick that straight up"): [{ id, q or path, at, by, label }]. The technician's own stay in
                  j.bdSite.photos, each with a label too. Both show in Photos on the office job, on the iPad and on Parts and stock.
   Office and iPad write different keys, so two people on one job never overwrite each other (live.js sends only the keys
   that changed). Travel time (On my way to Arrived) and on site time (Arrived to Job done) go on the invoice at Pass QC.
   Maps: points from postcodes.io (free, no key); the office map is Leaflet with OpenStreetMap tiles. Nothing is sent to the
   customer by itself: the iPad opens a text or WhatsApp with the words written, and the technician presses send. */
(function () {
  var $ = WS.$, esc = WS.esc;
  var TYPE = 'Breakdown', ROAD = 1.3, TRAIL_MAX = 600, PING_MS = 45000;
  var PC_API = 'https://api.postcodes.io';
  var LEAF_JS = 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.js', LEAF_CSS = 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.css';
  WS.BD_TYPE = TYPE;
  WS.isBreakdown = function (j) { return !!j && (j.type === TYPE || !!j.breakdown); };
  /* GOP taken (George, 8 Dec: a guarantee of payment on a call out, "e.g. £350"): kept on the job as
     j.bdGop = { amount, ref, by, at }, written by the office only; null when taken off. The iPad shows GOP taken, never the amount. */
  WS.BD_GOP = 350;
  WS.bdGop = function (j) { var g = j && j.bdGop; return g && g.at && +g.amount > 0 ? g : null; };
  WS.bdGopWhen = function (at) { return at ? WS.dateShort(String(at).slice(0, 10)) + ' ' + String(at).slice(11, 16) : ''; };

  /* ---------------------------------------------------------------- shared */
  function r2(n) { return Math.round((+n || 0) * 100) / 100; }
  function r1(n) { return Math.round((+n || 0) * 10) / 10; }
  function stampNow() { var d = new Date(); return WS.stampOf(d).slice(0, -2) + String(d.getSeconds()).padStart(2, '0'); }
  function ms(s) { var t = s ? new Date(s).getTime() : NaN; return isNaN(t) ? 0 : t; }
  function hm(s) { return s ? String(s).slice(11, 16) : ''; }
  function steps(j) { return (j && j.bdSteps) || {}; }
  function site(j) { return (j && j.bdSite) || {}; }
  function info(j) { return (j && j.breakdown) || {}; }
  function closed(j) { return !j || j.status === 'cancelled' || j.status === 'hold'; }
  WS.bdStage = function (j) {
    var s = steps(j);
    if (j && j.status === 'cancelled') return 'cancelled';
    if (s.done || (j && (j.status === 'qc' || j.status === 'done'))) return 'done';
    if (s.arrived) return 'arrived';
    if (s.onway) return 'onway';
    if (s.accepted) return 'accepted';
    return 'sent';
  };
  var STAGE = { sent: 'Sent, not accepted yet', accepted: 'Accepted', onway: 'On the way', arrived: 'At the scene', done: 'Job done', cancelled: 'Cancelled' };
  var STAGE_CLS = { sent: 'bad', accepted: 'warn', onway: 'go', arrived: 'go', done: 'ok', cancelled: '' };
  WS.bdStageLabel = function (j) { return STAGE[WS.bdStage(j)]; };
  WS.bdOpen = function (j) { return WS.isBreakdown(j) && !closed(j) && WS.bdStage(j) !== 'done'; };
  /* travel and on site hours from the step stamps; null when the step has not happened. so far = up to now */
  WS.bdTimes = function (j, soFar) {
    var s = steps(j), now = Date.now(), out = { travel: null, site: null };
    if (s.onway) { var a = ms(s.onway.at), b = s.arrived ? ms(s.arrived.at) : soFar ? now : 0; if (a && b > a) out.travel = (b - a) / 3600000; else if (s.arrived || soFar) out.travel = 0; }
    if (s.arrived) { var c = ms(s.arrived.at), d = s.done ? ms(s.done.at) : soFar ? now : 0; if (c && d > c) out.site = (d - c) / 3600000; else if (s.done || soFar) out.site = 0; }
    return out;
  };
  function ago(t) {
    var m = Math.max(0, Math.round((Date.now() - ms(t)) / 60000));
    if (m < 1) return 'just now';
    if (m < 60) return m + (m === 1 ? ' minute ago' : ' minutes ago');
    var h = Math.floor(m / 60), r = m % 60;
    return h + (h === 1 ? ' hour' : ' hours') + (r ? ' ' + r + (r === 1 ? ' minute' : ' minutes') : '') + ' ago';
  }
  WS.bdAgo = ago;
  /* miles in a straight line between two points */
  WS.bdMiles = function (a, b) {
    if (!a || !b || a.lat == null || b.lat == null) return null;
    var R = 3958.8, rad = Math.PI / 180, dLa = (b.lat - a.lat) * rad, dLo = (b.lng - a.lng) * rad;
    var x = Math.sin(dLa / 2) * Math.sin(dLa / 2) + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLo / 2) * Math.sin(dLo / 2);
    return R * 2 * Math.atan2(Math.sqrt(x), Math.sqrt(1 - x));
  };
  WS.bdRoad = function (mi) { return mi == null ? null : mi * ROAD; };   // roads are about a third longer than the straight line
  /* how far the iPad went along its trail */
  WS.bdTrailMiles = function (j) {
    var t = (j && j.bdTrail) || [], m = 0;
    for (var i = 1; i < t.length; i++) m += WS.bdMiles(t[i - 1], t[i]) || 0;
    return m;
  };
  function point(j) { var b = info(j); return b.lat != null && b.lng != null ? { lat: +b.lat, lng: +b.lng } : null; }
  /* Open in Maps: Apple Maps on the iPad, Google Maps anywhere; the address as typed when there is no point */
  WS.bdMapLinks = function (j) {
    var p = point(j), b = info(j), q = encodeURIComponent(b.loc || b.place || '');
    return {
      apple: p ? 'https://maps.apple.com/?daddr=' + p.lat + ',' + p.lng + '&dirflg=d' : 'https://maps.apple.com/?daddr=' + q + '&dirflg=d',
      google: p ? 'https://www.google.com/maps/dir/?api=1&destination=' + p.lat + ',' + p.lng + '&travelmode=driving' : 'https://www.google.com/maps/dir/?api=1&destination=' + q + '&travelmode=driving',
      view: p ? 'https://www.google.com/maps/search/?api=1&query=' + p.lat + ',' + p.lng : 'https://www.google.com/maps/search/?api=1&query=' + q
    };
  };
  function telHref(n) { var d = String(n || '').replace(/[^\d+]/g, ''); return d ? 'tel:' + d : ''; }
  /* a UK number for WhatsApp: 07700 900123 is 447700900123 */
  WS.bdIntl = function (n) {
    var d = String(n || '').replace(/[^\d+]/g, '');
    if (!d) return '';
    if (d.indexOf('+') === 0) return d.slice(1);
    if (d.indexOf('00') === 0) return d.slice(2);
    if (d.indexOf('0') === 0) return '44' + d.slice(1);
    return d;
  };
  function shortBiz() { return WS.shortName ? WS.shortName((WS.state.settings || {}).name || '') : ((WS.state.settings || {}).name || 'the workshop'); }
  /* what the technician sends when he gets there; he presses send himself */
  WS.bdArrivedText = function (j, techName) {
    var b = info(j), v = WS.vehicle(j.vehicleId) || {}, who = String(b.cName || b.dName || '').split(' ')[0];
    return 'Hi' + (who ? ' ' + who : '') + ', it\'s ' + String(techName || 'the technician').split(' ')[0] + ' from ' + shortBiz() + '. I have arrived at ' +
      (v.reg || 'the vehicle') + (b.place || b.loc ? ' (' + (b.place || b.loc) + ')' : '') + ' at ' + hm(stampNow()) + ' and I am starting on it now. I will let you know what I find.';
  };

  /* ---------------------------------------------------------------- finding the place */
  var PC_RE = /\b([A-Z]{1,2}\d[A-Z\d]?)\s*(\d[A-Z]{2})\b/i, OUT_RE = /^\s*([A-Z]{1,2}\d[A-Z\d]?)\s*$/i;
  var LL_RE = /(-?\d{1,2}\.\d{3,})\s*[,\s]\s*(-?\d{1,3}\.\d{3,})/, W3W_RE = /(^|\s|\/\/\/)[a-z]+\.[a-z]+\.[a-z]+(\s|$)/i;
  function getJson(url) {
    if (!window.fetch) return Promise.reject(new Error('no fetch'));
    var ctl = window.AbortController ? new AbortController() : null, t = ctl ? setTimeout(function () { ctl.abort(); }, 9000) : null;
    return fetch(url, ctl ? { signal: ctl.signal } : {}).then(function (r) { if (t) clearTimeout(t); return r.json().then(function (d) { return { status: r.status, data: d }; }); },
      function (e) { if (t) clearTimeout(t); throw e; });
  }
  function areaOf(r) { return [r.admin_ward, r.admin_district].filter(function (x, i, a) { return x && a.indexOf(x) === i; }).join(', '); }
  /* the text typed for where it is: a postcode, a postcode area, a place name, a map point or link. Resolves with
     { ok, lat, lng, place, postcode, how } or { ok: false, why } */
  WS.bdFind = function (text) {
    var s = String(text || '').trim();
    if (!s) return Promise.resolve({ ok: false, why: 'Type where it is first.' });
    var ll = LL_RE.exec(s);
    if (ll && Math.abs(+ll[1]) <= 90 && Math.abs(+ll[2]) <= 180) return Promise.resolve({ ok: true, lat: +ll[1], lng: +ll[2], place: 'Map point ' + (+ll[1]).toFixed(5) + ', ' + (+ll[2]).toFixed(5), how: 'point' });
    var pc = PC_RE.exec(s);
    if (pc) {
      var code = (pc[1] + ' ' + pc[2]).toUpperCase();
      return getJson(PC_API + '/postcodes/' + encodeURIComponent(code)).then(function (r) {
        var x = r.data && r.data.result;
        if (!x || x.latitude == null) return { ok: false, why: code + ' was not found. Check it, or tap the map where it is.' };
        return { ok: true, lat: x.latitude, lng: x.longitude, postcode: x.postcode, place: x.postcode + (areaOf(x) ? ', ' + areaOf(x) : ''), how: 'postcode' };
      }, function () { return { ok: false, why: 'The map lookup is not answering (no signal?). Tap the map where it is, or send it with the address as typed.' }; });
    }
    if (W3W_RE.test(s) && s.split(/\s+/).length <= 2) return Promise.resolve({ ok: false, why: 'what3words addresses need their paid service. Type the postcode or the road and town, or tap the map where it is.' });
    var oc = OUT_RE.exec(s);
    if (oc) return getJson(PC_API + '/outcodes/' + encodeURIComponent(oc[1].toUpperCase())).then(function (r) {
      var x = r.data && r.data.result;
      if (!x || x.latitude == null) return { ok: false, why: oc[1].toUpperCase() + ' was not found. Type the full postcode, or tap the map where it is.' };
      return { ok: true, lat: x.latitude, lng: x.longitude, postcode: x.outcode, place: x.outcode + ' area' + ((x.admin_district || [])[0] ? ', ' + x.admin_district[0] : '') + ' (rough: move the pin)', how: 'area' };
    }, function () { return { ok: false, why: 'The map lookup is not answering (no signal?). Tap the map where it is, or send it with the address as typed.' }; });
    // a road, junction or town: try the place names, the last words first ("M25 junction 14, Poyle" is Poyle)
    var parts = s.split(/[,;\n]/).map(function (x) { return x.trim(); }).filter(Boolean), tries = parts.slice().reverse();
    if (parts.length > 1) tries.push(s);
    var i = 0;
    function next() {
      if (i >= tries.length) return Promise.resolve({ ok: false, why: 'Not found on the map. Add the postcode or the town, or tap the map where it is.' });
      var q = tries[i++].replace(/[^A-Za-z0-9 '\-]/g, ' ').replace(/\s+/g, ' ').trim();
      if (q.length < 3) return next();
      return getJson(PC_API + '/places?limit=1&q=' + encodeURIComponent(q)).then(function (r) {
        var x = r.data && r.data.result && r.data.result[0];
        if (!x || x.latitude == null) return next();
        return { ok: true, lat: x.latitude, lng: x.longitude, place: x.name_1 + (x.county_unitary || x.district_borough ? ', ' + (x.county_unitary || x.district_borough) : '') + ' (the town: move the pin to the spot)', how: 'place' };
      }, function () { return { ok: false, why: 'The map lookup is not answering (no signal?). Tap the map where it is, or send it with the address as typed.' }; });
    }
    return next();
  };
  /* the nearest postcode to a pin dropped on the map */
  WS.bdNearest = function (lat, lng) {
    return getJson(PC_API + '/postcodes?limit=1&radius=2000&lat=' + lat + '&lon=' + lng).then(function (r) {
      var x = r.data && r.data.result && r.data.result[0];
      return x ? { postcode: x.postcode, place: 'Pin near ' + x.postcode + (areaOf(x) ? ', ' + areaOf(x) : '') } : null;
    }, function () { return null; });
  };
  /* the workshop, from the address in Settings (its postcode), kept on this device */
  var base = null;
  WS.bdBase = function () {
    if (!WS.state || !WS.state.settings) return Promise.resolve(null);
    var fx = (WS.state.settings || {}).bdBase;   // a spot set by hand (the demo's made up workshop)
    if (fx && fx.lat != null) { base = { postcode: '', lat: +fx.lat, lng: +fx.lng, place: 'Workshop' }; return Promise.resolve(base); }
    var addr = String((WS.state.settings || {}).address || ''), pc = PC_RE.exec(addr), code = pc ? (pc[1] + ' ' + pc[2]).toUpperCase() : '';
    if (!code) return Promise.resolve(null);
    if (base && base.postcode === code) return Promise.resolve(base);
    try { var c = JSON.parse(localStorage.getItem('noble:bdBase') || 'null'); if (c && c.postcode === code) { base = c; return Promise.resolve(c); } } catch (e) { }
    return WS.bdFind(code).then(function (r) {
      if (!r.ok) return null;
      base = { postcode: code, lat: r.lat, lng: r.lng, place: 'Workshop, ' + code };
      try { localStorage.setItem('noble:bdBase', JSON.stringify(base)); } catch (e) { }
      return base;
    });
  };
  WS.bdBaseNow = function () { return base; };

  /* ---------------------------------------------------------------- the map (Leaflet and OpenStreetMap) */
  var leafP = null;
  WS.bdLeaflet = function () {
    if (window.L && window.L.map) return Promise.resolve(window.L);
    if (leafP) return leafP;
    leafP = new Promise(function (ok, bad) {
      if (!document.querySelector('link[data-bdleaf]')) { var l = document.createElement('link'); l.rel = 'stylesheet'; l.href = LEAF_CSS; l.setAttribute('data-bdleaf', '1'); document.head.appendChild(l); }
      var s = document.createElement('script'), t = setTimeout(function () { bad(new Error('slow')); }, 12000);
      s.src = LEAF_JS; s.async = true;
      s.onload = function () { clearTimeout(t); if (window.L && window.L.map) ok(window.L); else bad(new Error('no L')); };
      s.onerror = function () { clearTimeout(t); bad(new Error('blocked')); };
      document.head.appendChild(s);
    });
    leafP.then(null, function () { leafP = null; });   // no signal now: the next map tries again
    return leafP;
  };
  /* a map in el. Returns { set(opts), map } or null when the map could not load (the box then says so, with a link) */
  WS.bdMap = function (el, onTap) {
    var h = { map: null, layers: [], ready: false, want: null, el: el };
    h.set = function (o) {
      h.want = o;
      if (!h.ready) return;
      var L = window.L, m = h.map;
      h.layers.forEach(function (x) { m.removeLayer(x); }); h.layers = [];
      var pts = [];
      function add(x) { x.addTo(m); h.layers.push(x); }
      if (o.base) { add(L.circleMarker([o.base.lat, o.base.lng], { radius: 7, color: '#1F2A37', weight: 2, fillColor: '#ffffff', fillOpacity: 1 }).bindTooltip('Workshop')); pts.push([o.base.lat, o.base.lng]); }
      if (o.trail && o.trail.length > 1) add(L.polyline(o.trail.map(function (p) { return [p.lat, p.lng]; }), { color: '#2563EB', weight: 4, opacity: 0.75 }));
      if (o.point) { add(L.circleMarker([o.point.lat, o.point.lng], { radius: 10, color: '#ffffff', weight: 3, fillColor: '#C0352A', fillOpacity: 1 }).bindTooltip('Breakdown', { permanent: false })); pts.push([o.point.lat, o.point.lng]); }
      if (o.tech) { add(L.circleMarker([o.tech.lat, o.tech.lng], { radius: 9, color: '#ffffff', weight: 3, fillColor: '#2563EB', fillOpacity: 1 }).bindTooltip(o.techLabel || 'Technician', { permanent: true, direction: 'top', offset: [0, -8] })); pts.push([o.tech.lat, o.tech.lng]); }
      if (o.fit !== false) {
        if (pts.length > 1) m.fitBounds(pts, { padding: [36, 36], maxZoom: 15 });
        else if (pts.length === 1) m.setView(pts[0], o.point ? 14 : 10);
        else m.setView([51.5, -0.5], 9);
      }
    };
    WS.bdLeaflet().then(function (L) {
      if (!el.isConnected) return;
      el.innerHTML = '';
      h.map = L.map(el, { scrollWheelZoom: false, attributionControl: true });
      L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '&copy; OpenStreetMap contributors' }).addTo(h.map);
      if (onTap) h.map.on('click', function (e) { onTap(e.latlng.lat, e.latlng.lng); });
      h.ready = true; el.setAttribute('data-bdready', '1');
      if (h.want) h.set(h.want); else h.map.setView([51.5, -0.5], 9);
      setTimeout(function () { if (h.map) h.map.invalidateSize(); }, 60);
    }, function () {
      if (!el.isConnected) return;
      el.setAttribute('data-bdready', '0');
      el.innerHTML = '<div class="bd-nomap">The map could not load here (no signal, or the map site is blocked). Use the Google Maps link instead.</div>';
    });
    return h;
  };

  /* ---------------------------------------------------------------- the invoice at Pass QC */
  function callout() {
    return (WS.state.prices || []).filter(function (p) { return p && /breakdown/i.test(p.section || '') && /call ?out/i.test(p.name || '') && p.price != null; })[0] || null;
  }
  function mileagePrice() {
    return (WS.state.prices || []).filter(function (p) { return p && /mileage/i.test(p.name || '') && /mile/i.test(p.unit || '') && p.price != null; })[0] || null;
  }
  /* travel and on site, each a labour line. When the call out on the price list includes the first hour ("Call out inc
     1st hour") that hour comes off the on site time first, so it is not charged twice. The office can change any of it. */
  WS.bdLabourLines = function (j) {
    if (!WS.isBreakdown(j)) return [];
    var t = WS.bdTimes(j, false), s = steps(j), b = info(j), st = site(j), out = [];
    if (t.travel == null && t.site == null) {   // Arrived at scene never tapped: the time clocked on the job, so it is not lost
      var ck = r2(WS.hoursTaken ? WS.hoursTaken(j, false) : 0);
      if (ck > 0) out.push({ key: 'bd:clock', desc: 'Breakdown call out' + (b.place || b.loc ? ' at ' + (b.place || b.loc).replace(/\s*\(.*\)$/, '') : ''), hours: ck, on: true, wu: true,
        note: 'Arrived at scene was not tapped, so travel and on site are not split: this is all the time clocked on the job' });
      return out;
    }
    var co = callout(), first = co && /(1st|first) hour/i.test(co.name || '') ? 1 : 0;
    var travel = r2(t.travel || 0), onsite = r2(t.site || 0), offSite = Math.min(first, onsite), offTravel = Math.min(first - offSite, travel);
    if (t.travel != null) out.push({ key: 'bd:travel', desc: 'Travel to the breakdown' + (b.place || b.loc ? ' at ' + (b.place || b.loc).replace(/\s*\(.*\)$/, '') : '') + ', ' + hm(s.onway.at) + ' to ' + hm(s.arrived ? s.arrived.at : ''),
      hours: r2(travel - offTravel), on: true, wu: true, note: 'On my way ' + hm(s.onway.at) + ', Arrived at scene ' + hm(s.arrived ? s.arrived.at : '') + ': ' + WS.dur(travel) + (offTravel ? ', less ' + WS.dur(offTravel) + ' in the call out charge' : '') });
    if (t.site != null) {
      var fd = String(st.found || '').replace(/\s+/g, ' ').trim();
      out.push({ key: 'bd:site', desc: 'On site at the breakdown' + (fd ? ': ' + fd : '') + (st.recovery === 'yes' ? '. Needs recovery' + (st.recoveryNote ? ': ' + String(st.recoveryNote).replace(/\s+/g, ' ').trim() : '') : ''),
        hours: r2(onsite - offSite), on: true, wu: true, note: 'Arrived ' + hm(s.arrived.at) + ', Job done ' + hm(s.done ? s.done.at : '') + ': ' + WS.dur(onsite) + (offSite ? ', less ' + WS.dur(offSite) + ' in the call out charge (' + co.name + ')' : '') });
    }
    return out;
  };
  function installBilling() {
    var dl0 = WS.defectLines;
    if (dl0 && !dl0.bd) { WS.defectLines = function (j) { var o = dl0.apply(this, arguments); return WS.isBreakdown(j) ? WS.bdLabourLines(j).concat(o) : o; }; WS.defectLines.bd = 1; }
    var sd0 = WS.serviceDefaults;
    if (sd0 && !sd0.bd) {
      WS.serviceDefaults = function (j) {
        var o = sd0.apply(this, arguments);
        if (!WS.isBreakdown(j)) return o;
        var co = callout();
        if (co && !o.some(function (x) { return x.priceId === co.id; })) o.unshift({ priceId: co.id, qty: 1 });
        var mp = mileagePrice(), rm = WS.bdRoad(info(j).miles);
        if (mp && rm && !o.some(function (x) { return x.priceId === mp.id; })) o.push({ priceId: mp.id, qty: Math.round(rm * 2), off: true });   // there and back, ticked only if they charge it
        return o;
      };
      WS.serviceDefaults.bd = 1;
    }
    var O = WS.O;
    if (O && O.qcPass && !O.qcPass.bd) {
      var qp0 = O.qcPass;
      O.qcPass = function (j) {
        var r = qp0.apply(this, arguments);
        if (WS.isBreakdown(j)) {
          var sv = $('bqSvc'), t = WS.bdTimes(j, false), mp = mileagePrice(), rm = WS.bdRoad(info(j).miles);
          var bits = ['Travel ' + (t.travel == null ? 'not recorded' : WS.dur(t.travel)) + ', on site ' + (t.site == null ? 'not recorded' : WS.dur(t.site)) + ', from the technician\'s steps on the iPad.'];
          if (!callout()) bits.push('There is no call out charge on the price list: add one under Breakdown service, or add the charge with Add another service.');
          if (mp && rm) bits.push('Mileage there and back, about ' + Math.round(rm * 2) + ' miles by road (an estimate), is on the list unticked: tick it to charge it.');
          if (sv && sv.parentNode) sv.parentNode.insertAdjacentHTML('afterend', '<div class="note" id="bqBdNote" style="margin:8px 0"><b>Breakdown.</b> ' + esc(bits.join(' ')) + '</div>');
        }
        return r;
      };
      O.qcPass.bd = 1;
    }
  }

  /* ---------------------------------------------------------------- photos at the scene */
  function photoHtml(p) {
    if (!p) return '';
    if (p.path || p.q) return WS.storePhotoHtml ? WS.storePhotoHtml({ photos: [p] }) : '';
    if (p.data) return '<img class="thumb" src="' + esc(p.data) + '" alt="breakdown photo">';
    return '';
  }
  WS.bdPhotosHtml = function (j) { return (site(j).photos || []).map(photoHtml).join(''); };
  /* what a photo is of, so the parts department can pick it straight up */
  WS.BD_PH_LABELS = ['Number plate', 'Chassis number', 'Part needed', 'Damage', 'Other'];
  function phOk(p) { return !!(p && (p.path || p.q || p.data)); }
  /* every photo on the call out, the technician's and the office's, oldest first: [{ p, from: 'tech' | 'office', i }] */
  WS.bdAllPhotos = function (j) {
    var a = (site(j).photos || []).map(function (p, i) { return { p: p, from: 'tech', i: i }; }).filter(function (x) { return phOk(x.p); });
    var b = ((j && j.bdOfficePhotos) || []).map(function (p, i) { return { p: p, from: 'office', i: i }; }).filter(function (x) { return phOk(x.p); });
    return a.concat(b).sort(function (x, y) { return String(x.p.at || '').localeCompare(String(y.p.at || '')); });
  };
  function bigImg(p) {
    var st = ' style="width:100%;height:100%;object-fit:cover;display:block"';
    if (p.data) return '<img class="bd-phimg" src="' + esc(p.data) + '" alt="breakdown photo"' + st + '>';
    if (WS.photoTag) return WS.photoTag(p, 'bd-phimg', 'breakdown photo', st);
    return '';
  }
  /* one photo, its label and who put it on; edit: the label is a box to pick (the office on its own, the iPad on the technician's) */
  WS.bdPhotoCell = function (x, edit) {
    var p = x.p, key = x.from + ':' + x.i;
    var lab = edit ? '<select class="in bd-phlab" data-bdlab="' + esc(key) + '" aria-label="What this photo is of"><option value="">What is it?</option>' +
        WS.BD_PH_LABELS.map(function (l) { return '<option' + (p.label === l ? ' selected' : '') + '>' + esc(l) + '</option>'; }).join('') + '</select>'
      : '<div class="bd-phl">' + esc(p.label || 'Photo') + '</div>';
    return '<div class="bd-ph" data-bdph="' + esc(key) + '"><div class="bd-phbox">' + bigImg(p) + '</div>' + lab +
      '<div class="muted sm bd-phby">' + esc((x.from === 'office' ? 'Office' : 'Technician') + (p.by ? ', ' + String(p.by).split(' ')[0] : '') + (p.at ? ', ' + WS.dateShort(String(p.at).slice(0, 10)) + ' ' + String(p.at).slice(11, 16) : '')) + '</div></div>';
  };
  if (!document.getElementById('bdPhCss')) {
    var phc = document.createElement('style'); phc.id = 'bdPhCss';
    phc.textContent = '.bd-photos{margin-top:12px;border-top:1px solid var(--line);padding-top:10px}.bd-phh{display:flex;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:8px}' +
      '.bd-phh h3{margin:0;font-size:16px}.bd-phgrid{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:10px}' +
      '.bd-ph{min-width:0}.bd-phbox{aspect-ratio:4/3;border-radius:10px;overflow:hidden;border:1px solid var(--line);background:var(--soft);cursor:zoom-in}' +
      '.bd-phl{font-weight:800;font-size:13.5px;margin-top:4px}.bd-phlab{margin-top:4px;padding:6px 8px;font-size:13px;min-height:0}.bd-phby{font-size:11.5px;margin-top:2px}' +
      '.bd-phadd{display:inline-flex;align-items:center;gap:6px;cursor:pointer}.bd-pdcard .bd-phgrid{grid-template-columns:repeat(auto-fill,minmax(130px,1fr))}' +
      '.bd-pdrow{padding:10px 0;border-top:1px solid var(--line)}.bd-pdrow:first-of-type{border-top:0}.bd-pdh{display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:8px}';
    document.head.appendChild(phc);
  }
  /* a big look at one photo: tap it */
  function zoomWire(root) {
    (root || document).querySelectorAll('.bd-phbox img').forEach(function (im) {
      if (im._bdz) return; im._bdz = 1;
      im.addEventListener('click', function () { if (!im.src || /^data:,?$/.test(im.src)) return; var z = document.createElement('div'); z.className = 'pzoom'; z.style.cssText = 'position:fixed;inset:0;z-index:200;background:rgba(0,0,0,.85);display:grid;place-items:center;cursor:zoom-out'; z.innerHTML = '<img src="' + im.src + '" alt="" style="max-width:96vw;max-height:94vh;object-fit:contain">'; z.onclick = function () { z.remove(); }; document.body.appendChild(z); });
    });
  }
  WS.bdZoomWire = zoomWire;

  /* ================================================================ OFFICE ================================================================ */
  var O = WS.O;
  if (O && O.SCREENS) office(O);
  function office(O) {
    var S = O.SCREENS, W = O.WIRE;
    function who() { var u = WS.me && WS.me(); return u ? ((u.first || '') + ' ' + (u.last || '')).trim() || 'Office' : 'Office'; }
    function monday(d) { var x = WS.parse(d || WS.day(0)), k = (x.getDay() + 6) % 7; x.setDate(x.getDate() - k); return WS.iso(x); }
    WS.bdMonday = monday;
    /* on call this week: kept on the technician (the office can change technicians; Settings needs Manage users) */
    WS.bdOnCall = function () { var m = monday(); return (WS.state.settings.fitters || []).filter(function (f) { return f.onCallWeek === m; })[0] || null; };
    function techs() { return WS.loginFitters ? WS.loginFitters() : (WS.state.settings.fitters || []); }
    function liveList() { return (WS.state.jobs || []).filter(function (j) { return WS.bdOpen(j) || (WS.isBreakdown(j) && j.status === 'qc'); })
      .sort(function (a, b) { return String(b.createdAt || '').localeCompare(String(a.createdAt || '')); }); }

    /* where the technician is, in words */
    WS.bdSeenText = function (j) {
      var s = steps(j), seen = j.bdSeen, f = WS.fitter(j.fitterId), nm = f ? f.name.split(' ')[0] : 'The technician';
      if (WS.bdStage(j) !== 'onway') return '';
      if (s.gps === 'denied') return nm + ' did not allow the location on the iPad, so he cannot be shown on the map.';
      if (!seen || !seen.at) return 'Waiting for the first location from ' + nm + '\'s iPad.';
      var mins = (Date.now() - ms(seen.at)) / 60000, p = point(j), away = p ? WS.bdRoad(WS.bdMiles(seen, p)) : null;
      return nm + ' last seen ' + ago(seen.at) + (away != null ? ', about ' + r1(away) + ' miles away by road' : '') + '.' +
        (mins > 3 ? ' The iPad may be closed or out of signal.' : '');
    };
    function stepRow(label, st, extra) {
      return '<div class="bd-step' + (st ? ' on' : '') + '"><span class="bd-dot"></span><span class="bd-sl">' + esc(label) + '</span><span class="bd-st">' + (st ? esc(hm(st.at)) + (st.by ? ' <span class="muted sm">' + esc(String(st.by).split(' ')[0]) + '</span>' : '') : '<span class="muted">-</span>') + (extra || '') + '</span></div>';
    }
    /* the travel and times, as words the office can send the customer */
    WS.bdTravelText = function (j) {
      var s = steps(j), t = WS.bdTimes(j, false), v = WS.vehicle(j.vehicleId) || {}, f = WS.fitter(j.fitterId), tm = WS.bdTrailMiles(j);
      if (!s.onway) return '';
      return (v.reg ? v.reg + ': ' : '') + 'our technician' + (f ? ' ' + f.name.split(' ')[0] : '') + ' set off at ' + hm(s.onway.at) +
        (s.arrived ? ' and arrived at ' + hm(s.arrived.at) + ', ' + WS.dur(t.travel) + ' on the road' + (tm > 0.5 ? ' (about ' + r1(tm) + ' miles, tracked on his iPad)' : '') + '.' : ', and is on his way.') +
        (s.done ? ' He was on site ' + WS.dur(t.site) + ', finishing at ' + hm(s.done.at) + '.' : '');
    };
    function infoHtml(j) {
      var b = info(j), s = steps(j), st = site(j), f = WS.fitter(j.fitterId), t = WS.bdTimes(j, true), stage = WS.bdStage(j), L = WS.bdMapLinks(j);
      var miles = b.miles != null ? r1(b.miles) + ' miles from the workshop in a straight line, about ' + r1(WS.bdRoad(b.miles)) + ' by road' : '';
      return '<div class="bd-head"><span class="bd-tag">Breakdown</span><span class="pill ' + STAGE_CLS[stage] + '" id="bdStage">' + esc(STAGE[stage]) + '</span>' +
        '<span class="muted sm">' + (f ? 'Sent to ' + esc(f.name) : 'No technician') + (s.sent ? ' at ' + esc(hm(s.sent.at)) : '') + '</span></div>' +
        '<div class="bd-grid">' +
        '<div><div class="muted sm">Where</div><div class="b">' + esc(b.loc || 'Not given') + '</div>' + (b.place && b.place !== b.loc ? '<div class="muted sm">' + esc(b.place) + '</div>' : '') +
          (miles ? '<div class="muted sm">' + esc(miles) + '</div>' : '') +
          '<div class="inline" style="gap:8px;margin-top:6px"><a class="btn alt sm" target="_blank" rel="noopener" href="' + esc(L.view) + '">Google Maps</a></div></div>' +
        '<div><div class="muted sm">Customer contact</div><div>' + esc(b.cName || '-') + (b.cPhone ? ' <a href="' + esc(telHref(b.cPhone)) + '">' + esc(b.cPhone) + '</a>' : '') + '</div>' +
          '<div class="muted sm" style="margin-top:6px">Driver</div><div>' + esc(b.dName || '-') + (b.dPhone ? ' <a href="' + esc(telHref(b.dPhone)) + '">' + esc(b.dPhone) + '</a>' : '') + '</div></div>' +
        '</div>' +
        (b.fault ? '<div class="muted sm" style="margin-top:8px">What is wrong</div><div class="bd-fault">' + esc(b.fault) + '</div>' : '') +
        '<div class="bd-steps">' + stepRow('Sent', s.sent) + stepRow('Accepted', s.accepted) + stepRow('On my way', s.onway) +
          stepRow('Arrived at scene', s.arrived, s.told ? ' <span class="muted sm">customer told by ' + esc(s.told.via === 'whatsapp' ? 'WhatsApp' : 'text') + ' ' + esc(hm(s.told.at)) + '</span>' : '') + stepRow('Job done', s.done) + '</div>' +
        '<div class="bd-times"><div><span class="muted sm">Travel</span><b id="bdTravel">' + (t.travel == null ? '-' : esc(WS.dur(t.travel)) + (stage === 'onway' ? ' so far' : '')) + '</b></div>' +
          '<div><span class="muted sm">On site</span><b id="bdSite">' + (t.site == null ? '-' : esc(WS.dur(t.site)) + (stage === 'arrived' ? ' so far' : '')) + '</b></div>' +
          '<div><span class="muted sm">Both billable at Pass QC</span></div></div>' +
        (stage === 'onway' ? '<div class="bd-seen" id="bdSeen">' + esc(WS.bdSeenText(j)) + '</div>' : '') +
        (s.onway ? '<div class="inline" style="gap:8px;margin-top:8px;flex-wrap:wrap"><button type="button" class="btn alt sm" id="bdCopyTravel">Copy the travel times for the customer</button></div>' : '') +
        (st.found || st.recovery ? '<div class="bd-found"><div class="muted sm">What was found</div><div style="white-space:pre-wrap">' + esc(st.found || '-') + '</div>' +
          (st.recovery ? '<div style="margin-top:6px"><b>Needs recovery: ' + (st.recovery === 'yes' ? 'Yes' : 'No') + '</b>' + (st.recoveryNote ? ', ' + esc(st.recoveryNote) : '') + '</div>' : '') +
          '</div>' : '');
    }
    /* Photos on the call out (29 Dec): every photo, the technician's and the office's, each with what it is; the office adds its own */
    function photosHtml(j) {
      var all = WS.bdAllPhotos(j);
      return '<div class="bd-photos" id="bdPhotosBox" data-n="' + all.length + '"><div class="bd-phh"><h3>Photos' + (all.length ? ' (' + all.length + ')' : '') + '</h3>' +
        '<label class="btn alt sm bd-phadd">+ Add photos<input type="file" accept="image/*" multiple id="bdOfficePh" hidden></label>' +
        '<span class="muted sm">Plate, chassis number, the parts needed: the parts desk sees them on Parts and stock.</span></div>' +
        (all.length ? '<div class="bd-phgrid">' + all.map(function (x) { return WS.bdPhotoCell(x, x.from === 'office'); }).join('') + '</div>'
          : '<div class="muted sm" id="bdPhNone">No photos yet. The technician adds them on the iPad at the scene, or add them here.</div>') + '</div>';
    }
    function phSig(j) { return WS.bdAllPhotos(j).map(function (x) { return x.from + x.i + (x.p.path || x.p.q || '') + (x.p.label || ''); }).join('|'); }
    function paintPhotos(j, force) {
      var box = $('bdPh'); if (!box) return;
      var a = document.activeElement;
      if (!force && a && a.closest && a.closest('#bdPh')) return;   // never under someone picking a label
      var sig = phSig(j); if (!force && box.dataset.sig === sig) return;
      box.dataset.sig = sig; box.innerHTML = photosHtml(j); wirePhotos(j.id);
      if (WS.fillStorePhotos) WS.fillStorePhotos(box);
      zoomWire(box);
    }
    function wirePhotos(id) {
      var inp = $('bdOfficePh');
      if (inp) inp.onchange = function () {
        var files = [].slice.call(inp.files || []); if (!files.length) return;
        var left = files.length;
        files.forEach(function (file) {
          (WS.readPhoto || function (f, cb) { cb(''); })(file, function (url) {
            if (!url) { WS.toast('That photo could not be read. Try another.', 'bad'); if (!--left) inp.value = ''; return; }
            var put = function (mark) {
              var jj = WS.job(id); if (!jj) return;
              var m = typeof mark === 'string' ? { data: mark } : Object.assign({}, mark);
              m.id = m.id || m.q || ('bp' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6));
              m.at = m.at || stampNow(); m.by = m.by || who(); m.label = m.label || '';
              jj.bdOfficePhotos = (jj.bdOfficePhotos || []).concat([m]);
              WS.audit(jj, who(), 'Breakdown: photo added by the office');
              WS.save();
              paintPhotos(jj, true);
              if (!--left) { inp.value = ''; WS.toast(files.length === 1 ? 'Photo added. Say what it is under it.' : files.length + ' photos added. Say what each one is under it.', 'ok'); }
            };
            if (window.NB && WS.keepPhoto) WS.keepPhoto(id, url, who(), put);
            else put(url);
          });
        });
      };
      document.querySelectorAll('#bdPh [data-bdlab]').forEach(function (sel) {
        sel.onchange = function () {
          var k = sel.dataset.bdlab.split(':'), jj = WS.job(id); if (!jj || k[0] !== 'office') return;
          var list = (jj.bdOfficePhotos || []).slice(), i = +k[1]; if (!list[i]) return;
          list[i] = Object.assign({}, list[i], { label: sel.value });
          jj.bdOfficePhotos = list;
          WS.audit(jj, who(), 'Breakdown: photo marked ' + (sel.value || 'not said'));
          WS.save();
          sel.blur(); paintPhotos(jj, true);
        };
      });
    }
    /* GOP taken, on the job: the button, or the amount with who and when; Change and Take off, each with a line in the history */
    function gopNum(x) { var n = Math.round(parseFloat(String(x == null ? '' : x).replace(/[£,\s]/g, '')) * 100) / 100; return n > 0 && n <= 100000 ? n : 0; }
    function gopHtml(j, edit) {
      var g = WS.bdGop(j);
      if (edit) return '<div class="bd-gop"><b>GOP taken</b><span class="bd-gopin"><label>£ <input class="in" id="bdGopEAmt" type="number" min="1" step="0.01" inputmode="decimal" value="' + esc(g ? g.amount : WS.BD_GOP) + '" aria-label="GOP amount in pounds"></label>' +
        '<label>Ref <input class="in" id="bdGopERef" maxlength="60" autocomplete="off" placeholder="Optional" value="' + esc(g ? g.ref || '' : '') + '" aria-label="GOP reference"></label></span>' +
        '<button type="button" class="btn sm" id="bdGopSave">Save</button><button type="button" class="btn alt sm" id="bdGopCancel">Cancel</button>' +
        (g ? '<button type="button" class="btn alt sm" id="bdGopOff" style="color:var(--bad)">Take it off</button>' : '') + '</div>';
      if (g) return '<div class="bd-gop on" id="bdGopNow"><span class="pill ok">GOP taken</span><b>' + esc(WS.money(g.amount)) + '</b>' + (g.ref ? '<span>Ref ' + esc(g.ref) + '</span>' : '') +
        '<span class="muted sm">by ' + esc(g.by || 'Office') + ', ' + esc(WS.bdGopWhen(g.at)) + '</span><button type="button" class="btn alt sm" id="bdGopEdit">Change</button></div>';
      return '<div class="bd-gop" id="bdGopNow"><button type="button" class="btn sm" id="bdGopEdit">GOP taken</button><span class="muted sm">No guarantee of payment recorded yet. Took one? Tap GOP taken and put in the amount.</span></div>';
    }
    function wireGop(id) {
      var box = $('bdGop'); if (!box) return;
      var e = $('bdGopEdit');
      if (e) e.onclick = function () { var j = WS.job(id); if (!j) return; box.innerHTML = gopHtml(j, true); wireGop(id); var a = $('bdGopEAmt'); if (a) { a.focus(); a.select(); } };
      var c = $('bdGopCancel'); if (c) c.onclick = function () { var j = WS.job(id); box.innerHTML = gopHtml(j, false); wireGop(id); };
      var sv = $('bdGopSave');
      if (sv) sv.onclick = function () {
        var j = WS.job(id); if (!j) return;
        var amt = gopNum($('bdGopEAmt').value), ref = String($('bdGopERef').value || '').trim().slice(0, 60), g = WS.bdGop(j);
        if (!amt) { WS.toast('Type the GOP amount in pounds.', 'bad'); $('bdGopEAmt').focus(); return; }
        if (g && g.amount === amt && (g.ref || '') === ref) { box.innerHTML = gopHtml(j, false); wireGop(id); return; }
        j.bdGop = { amount: amt, ref: ref, by: who(), at: stampNow() };
        WS.audit(j, who(), g ? 'GOP changed from ' + WS.money(g.amount) + ' to ' + WS.money(amt) + (ref ? ', ref ' + ref : '') : 'GOP taken: ' + WS.money(amt) + (ref ? ', ref ' + ref : ''));
        WS.save();
        box.innerHTML = gopHtml(j, false); wireGop(id);
        WS.toast('GOP taken: ' + WS.money(amt) + '. Saved on ' + (j.no || 'the job') + '.', 'ok');
      };
      var off = $('bdGopOff');
      if (off) off.onclick = function () {
        var j = WS.job(id), g = WS.bdGop(j); if (!j || !g) return;
        if (!window.confirm('Take the GOP of ' + WS.money(g.amount) + ' off ' + (j.no || 'this job') + '?')) return;
        j.bdGop = null;
        WS.audit(j, who(), 'GOP taken off (was ' + WS.money(g.amount) + ')');
        WS.save();
        box.innerHTML = gopHtml(j, false); wireGop(id);
      };
    }
    /* the map on the job: workshop, breakdown, the technician and the way he came */
    function mapOpts(j) {
      var f = WS.fitter(j.fitterId), stage = WS.bdStage(j), seen = stage === 'onway' && j.bdSeen && j.bdSeen.lat != null ? j.bdSeen : null;
      return { base: WS.bdBaseNow(), point: point(j), trail: j.bdTrail || [], tech: seen, techLabel: (f ? f.name.split(' ')[0] : 'Technician') + (seen ? ', ' + ago(seen.at) : '') };
    }
    var panelT = null, panelMap = null, panelJob = null;
    function paintPanel() {
      var box = $('bdPanel'), j = box && WS.job(box.dataset.job);
      if (!box || !j) { clearInterval(panelT); panelT = null; panelMap = null; return; }
      var inf = $('bdInfo'); if (inf) { inf.innerHTML = infoHtml(j); wireInfo(j); if (WS.fillStorePhotos) WS.fillStorePhotos(inf); }
      paintPhotos(j, false);
      var gb = $('bdGop'); if (gb && !$('bdGopEAmt')) { var h = gopHtml(j, false); if (gb.innerHTML !== h) { gb.innerHTML = h; wireGop(j.id); } }   // never while it is being typed in
      if (panelMap) panelMap.set(Object.assign(mapOpts(j), { fit: false }));
    }
    function wireInfo(j) {
      var c = $('bdCopyTravel');
      if (c) c.onclick = function () {
        var txt = WS.bdTravelText(WS.job(j.id) || j);
        var done = function () { WS.toast('Copied: ' + txt, 'ok'); };
        if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(txt).then(done, function () { window.prompt('Copy this for the customer:', txt); });
        else window.prompt('Copy this for the customer:', txt);
      };
    }
    /* Parts and stock (29 Dec, George: "so then my parts department can pick that straight up"): every open call out with
       photos, newest first, under Waiting on parts. Put in at start up, after the parts desk has put its list in. */
    function partsPhotosHtml() {
      var list = WS.state.jobs.filter(function (j) { return WS.isBreakdown(j) && j.status !== 'done' && j.status !== 'cancelled' && WS.bdAllPhotos(j).length; })
        .map(function (j) { var a = WS.bdAllPhotos(j); return { j: j, a: a, last: String((a[a.length - 1].p || {}).at || '') }; })
        .sort(function (x, y) { return y.last.localeCompare(x.last); });
      if (!list.length) return '';
      return '<div class="card bd-pdcard" id="bdPartsPh"><div class="ch"><h2>Breakdown photos</h2><div class="sp">' + O.chip(list.length + ' call out' + (list.length > 1 ? 's' : ''), 'go') + '</div></div>' +
        '<div class="muted sm" style="margin-bottom:8px">From the technician at the scene and the office: the plate, the chassis number, the parts it needs.</div>' +
        list.map(function (x) {
          var j = x.j, v = WS.vehicle(j.vehicleId), o = WS.operator(j.operatorId || (v && v.operatorId)), f = WS.fitter(j.fitterId);
          return '<div class="bd-pdrow" data-bdpd="' + esc(j.id) + '"><div class="bd-pdh"><span class="reg">' + esc(v ? v.reg || v.fleetNo || '' : j.no || '') + '</span>' +
            '<b>' + esc(j.no || '') + '</b><span class="muted sm">' + esc((o ? o.name : '') + (f ? ' · ' + f.name : '')) + '</span>' +
            '<span class="pill ' + esc(STAGE_CLS[WS.bdStage(j)] || '') + '">' + esc(STAGE[WS.bdStage(j)] || '') + '</span>' +
            '<button type="button" class="btn alt sm" data-bdpdjob="' + esc(j.id) + '" style="margin-left:auto">Job</button></div>' +
            '<div class="bd-phgrid">' + x.a.map(function (y) { return WS.bdPhotoCell(y, false); }).join('') + '</div></div>';
        }).join('') + '</div>';
    }
    var boot1 = O.boot;
    if (boot1 && !boot1._bdph) {
      O.boot = function () {
        var s1 = O.SCREENS.stock, w1 = O.WIRE.stock;
        if (s1 && !s1._bdph) {
          O.SCREENS.stock = function () { var h = s1.apply(this, arguments), card = partsPhotosHtml(), at = h.indexOf('<div class="grid g4"'); return !card ? h : at > 0 ? h.slice(0, at) + card + h.slice(at) : card + h; };
          O.SCREENS.stock._bdph = true;
          O.WIRE.stock = function () {
            var r = w1 ? w1.apply(this, arguments) : undefined;
            var pc = $('bdPartsPh'), pw = $('pwDesk');   // under Waiting on parts, whichever order the screen was put together in
            if (pc && pw && pw.parentNode && !(pw.compareDocumentPosition(pc) & 4)) pw.parentNode.insertBefore(pc, pw.nextSibling);
            document.querySelectorAll('[data-bdpdjob]').forEach(function (b) { b.onclick = function () { O.jobCard(b.dataset.bdpdjob); }; });
            if (WS.fillStorePhotos) WS.fillStorePhotos($('bdPartsPh'));
            zoomWire($('bdPartsPh'));
            return r;
          };
        }
        return boot1.apply(this, arguments);
      };
      O.boot._bdph = true;
    }
    function dressJob(id) {
      var j = WS.job(id), m = document.querySelector('.mask .modal .mb');
      if (!j || !m || !WS.isBreakdown(j) || $('bdPanel')) return;
      m.insertAdjacentHTML('afterbegin', '<div class="bd-panel" id="bdPanel" data-job="' + esc(j.id) + '"><div id="bdInfo">' + infoHtml(j) + '</div><div id="bdPh"></div><div id="bdGop">' + gopHtml(j, false) + '</div><div class="bd-map" id="bdJobMap"></div></div>');
      wireInfo(j); wireGop(j.id); paintPhotos(j, true);
      if (WS.fillStorePhotos) WS.fillStorePhotos($('bdInfo'));
      panelJob = j.id;
      panelMap = WS.bdMap($('bdJobMap'));
      panelMap.set(mapOpts(j));
      WS.bdBase().then(function () { var jj = WS.job(panelJob); if (panelMap && jj && $('bdPanel')) panelMap.set(mapOpts(jj)); });
      clearInterval(panelT); panelT = setInterval(paintPanel, 5000);
    }

    /* ---------------- the screen: live call outs, then a new one ---------------- */
    O.bdDraft = O.bdDraft || {};
    function liveRow(j) {
      var v = WS.vehicle(j.vehicleId) || {}, o = WS.operator(j.operatorId) || {}, f = WS.fitter(j.fitterId), b = info(j), stage = WS.bdStage(j);
      return '<div class="bd-live" data-bdopen="' + esc(j.id) + '" data-job="' + esc(j.id) + '">' +
        '<div class="inline" style="gap:8px;flex-wrap:wrap"><span class="rg b">' + esc(v.reg || j.no) + '</span><span class="pill ' + STAGE_CLS[stage] + '">' + esc(STAGE[stage]) + '</span>' +
        '<span class="muted sm">' + esc(j.no) + (o.name ? ' · ' + esc(o.name) : '') + '</span>' + (WS.bdGop(j) ? '<span class="pill ok">GOP ' + esc(WS.money(WS.bdGop(j).amount)) + '</span>' : '') + '</div>' +
        '<div class="muted sm" style="margin-top:4px">' + esc(b.place || b.loc || '') + (f ? ' · ' + esc(f.name) : '') + '</div>' +
        (stage === 'onway' ? '<div class="sm" style="margin-top:4px">' + esc(WS.bdSeenText(j)) + '</div>' : '') + '</div>';
    }
    function liveHtml() {
      var l = liveList();
      return l.length ? l.map(liveRow).join('') : '<div class="empty">No call outs on now.</div>';
    }
    S.breakdown = function () {
      var d = O.bdDraft, oc = WS.bdOnCall(), fits = techs();
      var fit = d.fit != null ? d.fit : oc ? oc.id : '';
      return O.head('Breakdown / call out', 'A lorry broken down on the road: it goes straight to the technician on call as urgent') +
        '<div class="card bd-livecard"><div class="ch"><h2>On now</h2></div><div id="bdLiveList">' + liveHtml() + '</div></div>' +
        '<div class="card" style="max-width:820px">' +
        '<h2 style="margin-bottom:10px">New call out</h2>' +
        '<label class="f"><span class="lb">Registration</span><div class="inline" style="gap:8px;flex-wrap:nowrap"><input class="in rl-in" id="bdReg" placeholder="Type a reg, e.g. LN68 ZHV" autocomplete="off" spellcheck="false" value="' + esc(d.reg || '') + '">' +
          '<button class="btn" id="bdLook" type="button">Look up</button></div></label>' +
        '<div id="bdLookRes"></div>' +
        '<div class="row"><label class="f"><span class="lb">Customer</span><input class="in" id="bdOpQ" placeholder="Type to find" autocomplete="off" style="margin-bottom:6px"><select class="in" id="bdOp"><option value="">Pick the customer</option>' +
          O.opts(WS.pickOps(d.op).slice().sort(function (a, b) { return String(a.name).localeCompare(String(b.name)); }), d.op, 'id', 'name') + '</select></label>' +
          '<label class="f"><span class="lb">Vehicle</span><select class="in" id="bdVeh"><option value="">Pick the customer first</option></select></label>' +
          '<label class="f"><span class="lb">Mileage <span class="muted sm">(if the driver knows it)</span></span><input class="in" id="bdOdo" type="number" min="0" step="1" inputmode="numeric" value="' + esc(d.odo || '') + '"></label></div>' +
        '<label class="f"><span class="lb">Where is it</span><div class="inline" style="gap:8px;flex-wrap:nowrap"><input class="in" id="bdLoc" autocomplete="off" placeholder="Postcode, or road and town, e.g. M25 junction 14, TW6 2GA" value="' + esc(d.loc || '') + '">' +
          '<button class="btn" id="bdFind" type="button">Find on the map</button></div></label>' +
        '<div id="bdLocRes" class="hint" style="margin:-4px 0 8px">' + (d.pt ? esc(d.pt.place || '') : 'A postcode is best. No postcode? Type the road and town, or tap the map where it is.') + '</div>' +
        '<div class="bd-map bd-formmap" id="bdMap"></div>' +
        '<div id="bdMiles" class="b" style="margin:8px 0 12px"></div>' +
        '<div class="row"><label class="f"><span class="lb">Customer contact name</span><input class="in" id="bdCName" autocomplete="off" value="' + esc(d.cName || '') + '"></label>' +
          '<label class="f"><span class="lb">Customer contact number</span><input class="in" id="bdCPhone" type="tel" autocomplete="off" value="' + esc(d.cPhone || '') + '"></label></div>' +
        '<div class="row"><label class="f"><span class="lb">Driver\'s name</span><input class="in" id="bdDName" autocomplete="off" value="' + esc(d.dName || '') + '"></label>' +
          '<label class="f"><span class="lb">Driver\'s number</span><input class="in" id="bdDPhone" type="tel" autocomplete="off" value="' + esc(d.dPhone || '') + '"></label></div>' +
        '<label class="f"><span class="lb">What is wrong</span><textarea class="in" id="bdFault" placeholder="What the driver says: no power, air leak, warning lights, flat tyre">' + esc(d.fault || '') + '</textarea></label>' +
        '<div class="bd-gop bd-gopf"><label class="bd-gopon"><input type="checkbox" id="bdGopOn"' + (d.gopOn ? ' checked' : '') + '> GOP taken (guarantee of payment)</label>' +
          '<span class="bd-gopin" id="bdGopIn"' + (d.gopOn ? '' : ' style="display:none"') + '><label>£ <input class="in" id="bdGopAmt" type="number" min="1" step="0.01" inputmode="decimal" value="' + esc(d.gopAmt != null ? d.gopAmt : WS.BD_GOP) + '" aria-label="GOP amount in pounds"></label>' +
          '<label>Ref <input class="in" id="bdGopRef" maxlength="60" autocomplete="off" placeholder="Optional" value="' + esc(d.gopRef || '') + '" aria-label="GOP reference"></label></span></div>' +
        '<div class="row"><label class="f"><span class="lb">Technician</span><select class="in" id="bdFit"><option value="">Pick the technician</option>' +
          fits.map(function (f) { return '<option value="' + esc(f.id) + '"' + (f.id === fit ? ' selected' : '') + '>' + esc(f.name + (oc && oc.id === f.id ? ' (on call this week)' : '')) + '</option>'; }).join('') + '</select></label>' +
          '<div class="f"><span class="lb">On call this week</span><div class="inline" style="gap:8px;flex-wrap:nowrap"><select class="in" id="bdOnCall"><option value="">Nobody set</option>' +
          fits.map(function (f) { return '<option value="' + esc(f.id) + '"' + (oc && oc.id === f.id ? ' selected' : '') + '>' + esc(f.name) + '</option>'; }).join('') + '</select>' +
          '<button class="btn alt" id="bdOnCallSave" type="button">Save</button></div></div></div>' +
        '<div class="hint" style="margin:-2px 0 12px">Send makes the job card, red and urgent, at the top of the technician\'s iPad. He accepts it, taps On my way, then Arrived at scene.</div>' +
        '<div id="bdNear"></div><div class="inline" style="margin-top:6px"><button class="btn lg danger" id="bdSend">Send to the technician</button><button class="btn alt" id="bdClear">Clear</button></div>' +
        '</div>';
    };
    W.breakdown = function () {
      var d = O.bdDraft, op = $('bdOp'), veh = $('bdVeh'), formMap = null;
      document.querySelectorAll('[data-bdopen]').forEach(function (r) { r.onclick = function () { O.jobCard(r.dataset.bdopen); }; });
      function keep(id, k) { var e = $(id); if (e) e.oninput = function () { d[k] = this.value; }; }
      keep('bdOdo', 'odo'); keep('bdCName', 'cName'); keep('bdCPhone', 'cPhone'); keep('bdDName', 'dName'); keep('bdDPhone', 'dPhone'); keep('bdFault', 'fault');
      keep('bdGopAmt', 'gopAmt'); keep('bdGopRef', 'gopRef');
      $('bdGopOn').onchange = function () { d.gopOn = this.checked; $('bdGopIn').style.display = this.checked ? '' : 'none'; if (this.checked) $('bdGopAmt').focus(); };
      $('bdFit').onchange = function () { d.fit = this.value; };
      var opAll = WS.pickOps(op.value).slice().sort(function (a, b) { return String(a.name).localeCompare(String(b.name)); });
      $('bdOpQ').oninput = function () {
        var q = this.value.toLowerCase().replace(/[^a-z0-9]/g, ''), cur = op.value;
        var hits = opAll.filter(function (o) { return !q || String(o.name || '').toLowerCase().replace(/[^a-z0-9]/g, '').indexOf(q) >= 0; });
        op.innerHTML = '<option value="">' + (q ? (hits.length ? hits.length + ' found' : 'None found') : 'Pick the customer') + '</option>' +
          hits.map(function (o) { return '<option value="' + esc(o.id) + '"' + (o.id === cur ? ' selected' : '') + '>' + esc(o.name) + '</option>'; }).join('');
        if (q && hits.length === 1 && cur !== hits[0].id) { op.value = hits[0].id; op.onchange(); }
      };
      function fillVeh() {
        var list = op.value ? WS.vehiclesOf(op.value) : [], reg = WS.normReg ? WS.normReg(d.reg || '') : d.reg || '';
        var newReg = reg && !list.some(function (v) { return WS.normReg ? WS.normReg(v.reg) === reg : v.reg === reg; }) && !(WS.regLookup && (WS.regLookup(reg) || {}).inFleet);
        veh.innerHTML = !op.value ? '<option value="">Pick the customer first</option>' : '<option value="">Pick a vehicle</option>' +
          list.map(function (v) { return '<option value="' + esc(v.id) + '"' + (d.veh === v.id ? ' selected' : '') + '>' + esc(v.reg + (WS.fleetNo && WS.fleetNo(v) ? ' · ' + WS.fleetNo(v) : '') + ' · ' + (v.make || '') + ' ' + (v.model || '')) + '</option>'; }).join('') +
          (newReg ? '<option value="__new"' + (d.veh === '__new' ? ' selected' : '') + '>+ Add ' + esc(reg) + ' to their fleet</option>' : '');
      }
      op.onchange = function () {
        d.op = op.value; if (d.veh !== '__new') d.veh = '';
        var o = WS.operator(op.value);
        if (o) {   // the customer's own contact, unless one was typed
          if (!$('bdCName').value && o.contact) { $('bdCName').value = o.contact; d.cName = o.contact; }
          if (!$('bdCPhone').value && o.phone) { $('bdCPhone').value = o.phone; d.cPhone = o.phone; }
        }
        fillVeh();
      };
      veh.onchange = function () { d.veh = veh.value; };
      fillVeh();
      /* the reg: the lorry and its customer fill themselves (the DVLA check as Book in does) */
      var regIn = $('bdReg');
      function showLook(r) {
        var box = $('bdLookRes'); if (!box) return;
        r = WS.regLookup(r.reg) || r;
        box.innerHTML = WS.regLookupHtml ? WS.regLookupHtml(r) : '';
        if (r.inFleet) { op.value = r.vehicle.operatorId; d.op = op.value; d.veh = r.vehicle.id; op.onchange(); d.veh = r.vehicle.id; fillVeh(); veh.value = r.vehicle.id; }
        else { d.veh = op.value ? '__new' : ''; fillVeh(); if (!op.value) box.insertAdjacentHTML('beforeend', '<div class="hint" style="margin:6px 0 10px">' + esc(r.reg) + ' is not on a customer\'s fleet yet: pick the customer below and it is added to their fleet when you send.</div>');
          else if (WS.regTypeWarnHtml) box.insertAdjacentHTML('beforeend', WS.regTypeWarnHtml(r.dvla && r.dvla.ok ? r.dvla.vehicle : null, op.value, r.reg)); }
      }
      function doLook() {
        var r = WS.regLookup && WS.regLookup(regIn.value);
        if (!r) { WS.toast('Type a registration first.', 'bad'); regIn.focus(); return; }
        regIn.value = r.reg; d.reg = r.reg;
        $('bdLookRes').innerHTML = '<div class="reglook rl-wait"><span class="rl-spin"></span>Checking ' + esc(r.reg) + '...</div>';
        $('bdLook').disabled = true;
        (WS.vehicleChecks ? WS.vehicleChecks(r.reg) : WS.dvlaLookup ? WS.dvlaLookup(r.reg) : Promise.resolve()).then(function () {
          var b = $('bdLook'); if (!b) return; b.disabled = false;
          d.looked = r.reg; showLook(WS.regLookup(r.reg) || r);
        });
      }
      $('bdLook').onclick = doLook;
      regIn.onkeydown = function (e) { if (e.key === 'Enter') { e.preventDefault(); doLook(); } };
      regIn.oninput = function () { d.reg = this.value; };
      if (d.looked && WS.regLookup && d.looked === d.reg) { var again = WS.regLookup(d.reg); if (again) showLook(again); }

      /* where it is: the point, the map, the miles */
      function paintMiles() {
        var b = WS.bdBaseNow(), el = $('bdMiles'); if (!el) return;
        if (!d.pt) { el.textContent = ''; return; }
        var mi = b ? WS.bdMiles(b, d.pt) : null;
        el.textContent = mi == null ? '' : r1(mi) + ' miles from the workshop in a straight line, about ' + r1(WS.bdRoad(mi)) + ' miles by road (an estimate).';
      }
      function setPt(p, msg) {
        d.pt = p;
        $('bdLocRes').textContent = msg || (p ? p.place || '' : '');
        if (formMap) formMap.set({ base: WS.bdBaseNow(), point: p });
        paintMiles();
      }
      formMap = WS.bdMap($('bdMap'), function (lat, lng) {
        var p = { lat: Math.round(lat * 1e5) / 1e5, lng: Math.round(lng * 1e5) / 1e5, place: 'Pin dropped on the map', how: 'pin' };
        setPt(p, 'Pin dropped on the map. Finding the nearest postcode...');
        WS.bdNearest(p.lat, p.lng).then(function (n) { if (d.pt !== p) return; if (n) { p.place = n.place; p.postcode = n.postcode; } setPt(p, (n ? n.place : 'Pin dropped on the map') + '. Tap again to move it.'); });
      });
      formMap.set({ base: WS.bdBaseNow(), point: d.pt || null });
      WS.bdBase().then(function () { if (formMap && $('bdMap')) { formMap.set({ base: WS.bdBaseNow(), point: d.pt || null }); paintMiles(); } });
      var loc = $('bdLoc'), find = $('bdFind');
      loc.oninput = function () { d.loc = this.value; };
      function doFind() {
        var txt = loc.value.trim();
        if (!txt) { WS.toast('Type where it is first: a postcode is best.', 'bad'); loc.focus(); return; }
        find.disabled = true; $('bdLocRes').textContent = 'Finding it...';
        WS.bdFind(txt).then(function (r) {
          var b = $('bdFind'); if (!b) return; b.disabled = false;
          if (!r.ok) { setPt(null, r.why); return; }
          setPt({ lat: r.lat, lng: r.lng, place: r.place, postcode: r.postcode || '', how: r.how }, r.place + (r.how === 'place' || r.how === 'area' ? '' : '. Not quite right? Tap the map to move the pin.'));
        });
      }
      find.onclick = doFind;
      loc.onkeydown = function (e) { if (e.key === 'Enter') { e.preventDefault(); doFind(); } };
      paintMiles();

      /* on call this week: Save, kept on the technician */
      $('bdOnCallSave').onclick = function () {
        var id = $('bdOnCall').value, m = monday(), f = WS.fitter(id), n = 0;
        (WS.state.settings.fitters || []).forEach(function (x) { if (x.onCallWeek === m && x.id !== id) { delete x.onCallWeek; n++; } });
        if (f && f.onCallWeek !== m) { f.onCallWeek = m; n++; }
        if (!n) { WS.toast('Nothing changed.', ''); return; }
        WS.save();
        WS.toast(f ? f.name + ' is on call this week (from ' + WS.dateShort(m) + ').' : 'Nobody is on call this week.', 'ok');
        d.fit = null; O.render();
      };
      $('bdClear').onclick = function () { O.bdDraft = {}; O.render(); };
      $('bdSend').onclick = function () { send(); };
    };
    function send(opt) {
      opt = opt || {};
      var d = O.bdDraft, opId = $('bdOp').value, vId = $('bdVeh').value, fit = $('bdFit').value, reg = WS.normReg ? WS.normReg($('bdReg').value) : $('bdReg').value.trim().toUpperCase();
      var loc = $('bdLoc').value.trim(), cPh = $('bdCPhone').value.trim(), dPh = $('bdDPhone').value.trim();
      if (!opId) { WS.toast('Pick the customer.', 'bad'); return; }
      if (!vId && !reg) { WS.toast('Type the reg or pick the vehicle.', 'bad'); return; }
      if (!loc && !d.pt) { WS.toast('Say where it is: a postcode is best.', 'bad'); $('bdLoc').focus(); return; }
      if (!cPh && !dPh) { WS.toast('Put in a number for the driver or the customer, so the technician can call.', 'bad'); return; }
      if (!fit) { WS.toast('Pick the technician.', 'bad'); return; }
      var gopOn = $('bdGopOn').checked, gopAmt = gopNum($('bdGopAmt').value);
      if (gopOn && !gopAmt) { WS.toast('Type the GOP amount, or untick GOP taken.', 'bad'); $('bdGopAmt').focus(); return; }
      if (!d.pt && !opt.again && !confirm('It is not on the map yet. Send it anyway? The technician gets the address as typed, and there are no miles.')) return;
      var v = vId && vId !== '__new' ? WS.vehicle(vId) : null;
      if (!v && reg) v = WS.state.vehicles.filter(function (x) { return (WS.normReg ? WS.normReg(x.reg) : x.reg) === reg && x.operatorId === opId; })[0] || null;
      if (!v) {   // a lorry new to us: on the customer's fleet now, with what the DVLA said
        var r = WS.regLookup ? WS.regLookup(reg) : null;
        if (r && r.inFleet && r.vehicle.operatorId !== opId && !confirm(reg + ' is on ' + ((WS.operator(r.vehicle.operatorId) || {}).name || 'another customer') + '\'s fleet. Send it as theirs instead?')) return;
        if (r && r.inFleet) { v = r.vehicle; opId = v.operatorId; }
        else {
          // a reg one character off one already on a fleet: asked once, "Did you mean" (regnear.js)
          if (WS.regNearAsk && WS.regNearAsk({ reg: reg, opId: opId, dv: r && r.dvla && r.dvla.ok ? r.dvla.vehicle : null, box: $('bdNear'), go: function (c) {
            if (c.v) {
              $('bdReg').value = c.v.reg; d.reg = c.v.reg;
              if ([].some.call($('bdOp').options, function (x) { return x.value === c.v.operatorId; })) { $('bdOp').value = c.v.operatorId; d.op = c.v.operatorId; }
            }
            send({ again: true });
          } })) return;
          v = { id: WS.uid('v'), reg: reg, vin: '', make: r && r.dvla && r.dvla.ok ? r.make : '', model: '', year: r && r.year || '', type: '', operatorId: opId, odometer: 0, pmiWeeks: 6, lastPmi: '', nextPmi: '', annualTest: '',
            brakeTest: '', tacho: '', loler: '', vor: false, notes: 'Added on a breakdown call out: fill in the make, model and dates on Vehicles.', docs: [] };
          if (r && r.dvla && r.dvla.ok && WS.dvlaFields) Object.assign(v, WS.dvlaFields(r.dvla.vehicle));
          WS.state.vehicles.push(v);
        }
      }
      var f = WS.fitter(fit), at = stampNow(), base0 = WS.bdBaseNow(), mi = d.pt && base0 ? WS.bdMiles(base0, d.pt) : null;
      var sd = (WS.state.settings || {}).standardTimes || {}, est = sd[TYPE] != null ? +sd[TYPE] : sd['Roadside callout'] != null ? +sd['Roadside callout'] : 2.5;
      var odo = parseInt($('bdOdo').value, 10);
      var j = {
        id: WS.uid('j'), no: 'JC' + WS.nextNo(WS.state.jobs, 1000), vehicleId: v.id, operatorId: opId,
        type: TYPE, date: WS.day(0), bay: '', fitterId: fit, estHours: est, order: -1, priority: 'high', source: 'Breakdown', status: 'booked',
        tasks: [], notes: 'Breakdown: ' + ($('bdFault').value.trim() || 'see the call out') + (loc ? '. At ' + loc : ''), orderNo: '', parts: [], clockOns: [], photos: [],
        inspection: null, defects: [], qc: null, invoiceId: '', createdAt: WS.nowStamp(),
        breakdown: { loc: loc || (d.pt && d.pt.place) || '', lat: d.pt ? d.pt.lat : null, lng: d.pt ? d.pt.lng : null, place: d.pt ? d.pt.place || '' : '', postcode: d.pt ? d.pt.postcode || '' : '', how: d.pt ? d.pt.how || '' : '',
          miles: mi == null ? null : Math.round(mi * 10) / 10, cName: $('bdCName').value.trim(), cPhone: cPh, dName: $('bdDName').value.trim(), dPhone: dPh, fault: $('bdFault').value.trim() },
        bdSteps: { sent: { at: at, by: who() } },
        audit: [{ at: WS.nowStamp(), who: who(), what: 'Breakdown call out sent to ' + (f ? f.name : 'the technician') + ', urgent' }]
      };
      if (odo > 0) { j.odometer = odo; if (v && !(+v.odometer >= odo)) v.odometer = odo; }
      if (gopOn) { j.bdGop = { amount: gopAmt, ref: $('bdGopRef').value.trim().slice(0, 60), by: who(), at: at }; j.audit.push({ at: WS.nowStamp(), who: who(), what: 'GOP taken: ' + WS.money(gopAmt) + (j.bdGop.ref ? ', ref ' + j.bdGop.ref : '') }); }
      WS.state.jobs.push(j);
      WS.save();
      O.bdDraft = {};
      WS.toast(j.no + ' sent to ' + (f ? f.name : 'the technician') + ' as urgent. It is at the top of their iPad.', 'ok');
      O.render();
      setTimeout(function () { O.jobCard(j.id); }, 50);
    }

    /* ---------------- red everywhere it shows, and a line at the top of the board and the Live view ---------------- */
    function decorate() {
      if (['board', 'live', 'planner', 'home', 'control', 'stages'].indexOf(O.screen) < 0) return;
      var view = $('view'); if (!view) return;
      view.querySelectorAll('[data-job]').forEach(function (el) {
        var j = WS.job(el.dataset.job); if (!WS.isBreakdown(j) || j.status === 'done') return;
        el.classList.add('bdcard');
        if (!el.querySelector('.bd-tag')) { var t = document.createElement('span'); t.className = 'bd-tag bd-tagsm'; t.textContent = 'Breakdown'; el.insertBefore(t, el.firstChild); }
      });
      if ((O.screen === 'board' || O.screen === 'live') && !$('bdStrip')) {
        var open = liveList().filter(WS.bdOpen);
        if (!open.length) return;
        var strip = document.createElement('div'); strip.id = 'bdStrip'; strip.className = 'bd-strip';
        strip.innerHTML = open.map(function (j) {
          var v = WS.vehicle(j.vehicleId) || {}, f = WS.fitter(j.fitterId);
          return '<button type="button" class="bd-stripi" data-bdopen="' + esc(j.id) + '"><span class="bd-tag">Breakdown</span><b>' + esc(v.reg || j.no) + '</b> ' +
            esc(STAGE[WS.bdStage(j)] + (f ? ', ' + f.name.split(' ')[0] : '')) + (WS.bdStage(j) === 'onway' && j.bdSeen ? '<span class="muted sm"> last seen ' + esc(ago(j.bdSeen.at)) + '</span>' : '') + '</button>';
        }).join('');
        var ph = view.querySelector('.phead');
        if (ph && ph.nextSibling) view.insertBefore(strip, ph.nextSibling); else view.insertBefore(strip, view.firstChild);
        strip.querySelectorAll('[data-bdopen]').forEach(function (b) { b.onclick = function () { O.jobCard(b.dataset.bdopen); }; });
      }
    }
    /* the office hears each step from the iPad */
    var heard = null;
    function listen() {
      if (!WS.state) return;
      var now = {};
      (WS.state.jobs || []).forEach(function (j) { if (WS.isBreakdown(j)) now[j.id] = WS.bdStage(j); });
      if (heard) Object.keys(now).forEach(function (id) {
        var was = heard[id], is = now[id]; if (!was || was === is) return;
        var j = WS.job(id), v = WS.vehicle(j.vehicleId) || {}, f = WS.fitter(j.fitterId), nm = f ? f.name.split(' ')[0] : 'The technician';
        var msg = { accepted: nm + ' has accepted the breakdown on ' + (v.reg || j.no) + '.', onway: nm + ' is on his way to ' + (v.reg || j.no) + '.',
          arrived: nm + ' has arrived at the scene: ' + (v.reg || j.no) + '.', done: (v.reg || j.no) + ': breakdown job done, back for Pass QC.' }[is];
        if (msg) WS.toast(msg, is === 'arrived' || is === 'done' ? 'ok' : '');
      });
      heard = now;
      if (O.screen === 'breakdown' && $('bdLiveList')) { $('bdLiveList').innerHTML = liveHtml(); document.querySelectorAll('[data-bdopen]').forEach(function (r) { r.onclick = function () { O.jobCard(r.dataset.bdopen); }; }); }
      if ($('bdPanel')) paintPanel();
    }
    function install() {
      if (!O.NAV.some(function (n) { return n.id === 'breakdown'; })) {
        var at = -1; O.NAV.forEach(function (n, k) { if (n.id === 'bookin') at = k; });
        O.NAV.splice(at >= 0 ? at + 1 : O.NAV.length, 0, { id: 'breakdown', name: 'Breakdown / call out', icon: '⚠' });
      }
      var jc0 = O.jobCard;
      if (jc0) O.jobCard = function (id) { var r = jc0.apply(this, arguments); try { dressJob(id); } catch (e) { console.warn('breakdown', e); } return r; };
      var r0 = O.render;
      O.render = WS.rerender = function () { var r = r0.apply(this, arguments); try { decorate(); } catch (e) { console.warn('breakdown', e); } return r; };
      installBilling();
      WS.onChange(listen);
      setTimeout(function () { if (WS.state) { listen(); WS.bdBase(); } }, 0);   // after the boot has the data (the demo loads it in the boot)
      setInterval(function () { if (WS.state && O.screen === 'breakdown' && $('bdLiveList')) listen(); }, 20000);
    }
    var boot0 = O.boot;
    O.boot = function () { install(); return boot0.apply(this, arguments); };
  }

  /* ================================================================ iPAD ================================================================ */
  if (!(O && O.SCREENS)) fitterSide();
  function fitterSide() {
    function FA() { return WS.FA || {}; }
    function me() { return FA().me ? FA().me() : null; }
    function mine(j) { var m = me(); return !!m && !!j && j.fitterId === m.id; }
    WS.bdMine = function () { return ((WS.state && WS.state.jobs) || []).filter(function (j) { return mine(j) && WS.bdOpen(j); }); };

    /* My day: the call outs first, red */
    WS.bdFitterTop = function () {
      var l = WS.bdMine(); if (!l.length) return '';
      return l.map(function (j) {
        var v = WS.vehicle(j.vehicleId) || {}, o = WS.operator(j.operatorId) || {}, b = info(j), stage = WS.bdStage(j);
        return '<div class="fjob bdfjob" data-job="' + esc(j.id) + '"><div class="bd-fhead"><span>' + (stage === 'sent' ? 'NEW BREAKDOWN' : 'BREAKDOWN') + '</span><span>' + esc(STAGE[stage]) + '</span></div>' +
          '<div class="r1"><span class="rg">' + esc(v.reg || j.no) + '</span><span class="chip bad">urgent</span></div>' +
          '<div class="mk">' + esc(b.place || b.loc || '') + (o.name ? ' · ' + esc(o.name) : '') + '</div>' +
          (b.fault ? '<div class="muted sm" style="margin-top:4px">' + esc(b.fault) + '</div>' : '') +
          '<div class="muted sm" style="margin-top:6px">Tap to open' + (stage === 'sent' ? ' and accept it' : '') + '</div></div>';
      }).join('');
    };
    function btnLink(href, label, cls, extra) { return href ? '<a class="btn ' + (cls || 'alt') + '" href="' + esc(href) + '"' + (extra || '') + '>' + esc(label) + '</a>' : ''; }
    /* the breakdown card at the top of the job */
    WS.bdFitterCard = function (j) {
      if (!WS.isBreakdown(j)) return '';
      var b = info(j), s = steps(j), st = site(j), stage = WS.bdStage(j), L = WS.bdMapLinks(j), t = WS.bdTimes(j, true), m = me();
      var notMine = m && j.fitterId !== m.id, shut = closed(j) || stage === 'done';
      var html = '<div class="card bd-fcard" id="bdCard"><div class="bd-fhead"><span>BREAKDOWN</span><span id="bdFStage">' + esc(STAGE[stage]) + '</span></div>' +
        '<div class="b" style="font-size:17px">' + esc(b.loc || b.place || 'Where: ask the office') + '</div>' +
        (b.place && b.place !== b.loc ? '<div class="muted sm">' + esc(b.place) + '</div>' : '') +
        (b.miles != null ? '<div class="muted sm">About ' + esc(String(r1(WS.bdRoad(b.miles)))) + ' miles from the workshop by road</div>' : '') +
        (b.fault ? '<div class="infor" style="margin-top:8px"><b>What is wrong:</b> ' + esc(b.fault) + '</div>' : '') +
        (WS.bdGop(j) ? '<div style="margin-top:8px" id="bdFGop"><span class="pill ok">GOP taken</span> <span class="muted sm">The office has a guarantee of payment for this call out.</span></div>' : '') +
        '<div class="bd-fbtns">' + btnLink(L.apple, 'Open in Maps', '', ' target="_blank" rel="noopener" id="bdApple"') + btnLink(L.google, 'Google Maps', 'alt', ' target="_blank" rel="noopener" id="bdGoogle"') +
          (b.dPhone ? btnLink(telHref(b.dPhone), 'Call driver' + (b.dName ? ' (' + b.dName.split(' ')[0] + ')' : ''), 'alt', ' id="bdCallD"') : '') +
          (b.cPhone ? btnLink(telHref(b.cPhone), 'Call customer' + (b.cName ? ' (' + b.cName.split(' ')[0] + ')' : ''), 'alt', ' id="bdCallC"') : '') + '</div>';
      var fromOffice = WS.bdAllPhotos(j).filter(function (x) { return x.from === 'office'; });
      if (fromOffice.length) html += '<div id="bdFromOffice" style="margin-top:10px"><div class="b" style="margin-bottom:6px">Photos from the office</div><div class="bd-phgrid">' +
        fromOffice.map(function (x) { return WS.bdPhotoCell(x, false); }).join('') + '</div></div>';
      if (notMine) return html + '<div class="hint">This call out is ' + esc(((WS.fitter(j.fitterId) || {}).name || 'another technician')) + '\'s.</div></div>';
      if (shut) return html + '<div class="hint" style="margin-top:10px">' + (stage === 'done' ? 'Done and sent to the office.' : 'The office has stopped this call out.') +
        (t.travel != null ? ' Travel ' + esc(WS.dur(t.travel)) + '.' : '') + (t.site != null ? ' On site ' + esc(WS.dur(t.site)) + '.' : '') + '</div></div>';
      html += '<div class="bd-fsteps">';
      if (stage === 'sent') html += '<button type="button" class="btn lg block danger" id="bdAccept">Accept the job</button>';
      else if (stage === 'accepted') html += '<div class="hint" style="margin-bottom:8px">Accepted at ' + esc(hm(s.accepted.at)) + '. When you set off, tap On my way: it starts your clock on this job and shows the office where you are until you arrive. Only on this job, only until Arrived.</div>' +
        '<button type="button" class="btn lg block" id="bdOnway">On my way</button>';
      else if (stage === 'onway') html += '<div class="hint" style="margin-bottom:8px">On your way since ' + esc(hm(s.onway.at)) + ', <span id="bdTravelNow">' + esc(WS.dur(t.travel || 0)) + '</span> so far.</div>' +
        '<div class="bd-gps" id="bdGps">' + gpsText(j) + '</div>' +
        '<button type="button" class="btn lg block" id="bdArrive">Arrived at scene</button>';
      else if (stage === 'arrived') {
        var ph = b.cPhone || b.dPhone, msg = WS.bdArrivedText(j, m ? m.name : ''), smsTo = String(ph || '').replace(/[^\d+]/g, '');
        html += '<div class="hint">Arrived at ' + esc(hm(s.arrived.at)) + '. Travel ' + esc(WS.dur(t.travel || 0)) + '. On site <span id="bdSiteNow">' + esc(WS.dur(t.site || 0)) + '</span> so far.</div>' +
          (ph ? '<div class="bd-tell"><div class="b" style="margin-bottom:6px">Tell the ' + (b.cPhone ? 'customer' : 'driver') + ' you are there' + (s.told ? ' <span class="pill ok">sent ' + esc(hm(s.told.at)) + '</span>' : '') + '</div>' +
            '<div class="muted sm" style="margin-bottom:8px">Opens a message with the words written. You press send.</div>' +
            '<div class="bd-fbtns">' + btnLink('sms:' + smsTo + '&body=' + encodeURIComponent(msg), 'Text them', '', ' id="bdTellSms" data-bdtell="text"') +
            btnLink('https://wa.me/' + WS.bdIntl(ph) + '?text=' + encodeURIComponent(msg), 'WhatsApp them', 'alt', ' id="bdTellWa" target="_blank" rel="noopener" data-bdtell="whatsapp"') + '</div></div>' : '') +
          '<label class="f" style="margin-top:12px"><span class="lb">What did you find</span><textarea class="in" id="bdFound" placeholder="What was wrong with it">' + esc(foundDraft(j) != null ? foundDraft(j) : (st.found || '')) + '</textarea></label>' +
          '<div class="b" style="margin:10px 0 2px">Photos</div><div class="muted sm" style="margin-bottom:6px">The number plate, the chassis number, the parts it needs: say what each one is, the parts desk sees them straight away.</div>' +
            '<div class="bd-phgrid" id="bdPhotos">' + WS.bdAllPhotos(j).filter(function (x) { return x.from === 'tech'; }).map(function (x) { return WS.bdPhotoCell(x, true); }).join('') +
            '<label class="addph" style="aspect-ratio:4/3;width:auto;height:auto">Take<br>photo<input type="file" accept="image/*" capture="environment" id="bdPhoto" hidden></label>' +
            '<label class="addph" style="aspect-ratio:4/3;width:auto;height:auto">From<br>photos<input type="file" accept="image/*" multiple id="bdPhotoLib" hidden></label></div>' +
          '<div class="b" style="margin:12px 0 6px">Does it need recovery?</div>' +
          '<div class="seg bd-rec" role="group" aria-label="Needs recovery"><button type="button" id="bdRecY"' + (st.recovery === 'yes' ? ' class="on"' : '') + '>Yes</button><button type="button" id="bdRecN"' + (st.recovery === 'no' ? ' class="on"' : '') + '>No</button></div>' +
          (st.recovery === 'yes' ? '<label class="f" style="margin-top:8px"><span class="lb">Recovery notes</span><textarea class="in" id="bdRecNote" placeholder="Where to, what is needed (suspended tow, low loader)">' + esc(st.recoveryNote || '') + '</textarea></label>' : '') +
          '<div class="hint" style="margin-top:10px">Parts and the write up go on the job below as normal. Then Job done at the bottom sends it all to the office.</div>';
      }
      return html + '</div></div>';
    };
    function gpsText(j) {
      var s = steps(j), seen = j.bdSeen;
      if (s.gps === 'denied') return '<b>Location is off for this app.</b> The office cannot see you on the map. To turn it on: iPad Settings, Privacy, Location Services, Safari Websites, While Using.';
      if (!navigator.geolocation) return 'This iPad cannot share its location. The office sees your times only.';
      return 'Showing the office where you are' + (seen && seen.at ? ', last sent ' + esc(hm(seen.at)) + (NBon() ? '' : ' (no signal: it goes when there is)') : ', finding you...') + '. Keep this app open on the screen if you can.';
    }
    function NBon() { return !(window.NB && NB.online === false) && navigator.onLine !== false; }
    var FKEY = 'noble:bdfound:';
    function foundDraft(j) { try { var x = localStorage.getItem(FKEY + j.id); return x != null && x !== (site(j).found || '') ? x : null; } catch (e) { return null; } }
    function setFound(id, v) { try { if (v == null) localStorage.removeItem(FKEY + id); else localStorage.setItem(FKEY + id, v); } catch (e) { } }
    function saveSite(j, fn, what) {
      j.bdSite = Object.assign({}, j.bdSite || {}); fn(j.bdSite);
      if (what) WS.audit(j, me().name, what);
      WS.save();
    }
    function step(j, k, what) {
      j.bdSteps = Object.assign({}, j.bdSteps || {});
      if (j.bdSteps[k]) return false;
      j.bdSteps[k] = { at: stampNow(), by: me().name };
      WS.audit(j, me().name, what);
      return true;
    }
    WS.bdFitterWire = function (j) {
      if (!WS.isBreakdown(j) || !mine(j)) return;
      var go = function (id, fn) { var e = $(id); if (e) e.onclick = function () { if (busy()) return; fn(); }; };
      go('bdAccept', function () {
        if (!step(j, 'accepted', 'Breakdown accepted')) return;
        unAlarm(j.id);
        WS.save(); WS.toast('Accepted. The office can see it. Tap On my way when you set off.', 'ok'); FA().render();
      });
      go('bdOnway', function () {
        if (!step(j, 'onway', 'Breakdown: on my way')) return;
        if (FA().clockOn && !(j.clockOns || []).some(function (c) { return c.fitterId === me().id && !c.end; })) FA().clockOn(j, true);   // saves and redraws; On my way is its own step, so no 5 minute question (review 9 Dec: a No there left the step unsaved)
        else { WS.save(); FA().render(); }
        track.now();
      });
      go('bdArrive', function () {
        if (!step(j, 'arrived', 'Breakdown: arrived at scene')) return;
        track.stop();
        WS.save(); WS.toast('Arrived at ' + hm(j.bdSteps.arrived.at) + '. Let them know you are there.', 'ok'); FA().render();
      });
      document.querySelectorAll('[data-bdtell]').forEach(function (a) {
        a.addEventListener('click', function () {   // the link opens Messages or WhatsApp; this only notes that it was opened
          j.bdSteps = Object.assign({}, j.bdSteps || {});
          j.bdSteps.told = { at: stampNow(), by: me().name, via: a.dataset.bdtell };
          WS.audit(j, me().name, 'Breakdown: opened a ' + (a.dataset.bdtell === 'whatsapp' ? 'WhatsApp' : 'text') + ' to say we are there');
          if (FA().quiet) FA().quiet(); WS.save();
        });
      });
      var fd = $('bdFound');
      if (fd) {
        fd.oninput = function () { setFound(j.id, this.value); };
        fd.onchange = function () { var v = this.value; if (v === (site(j).found || '')) { setFound(j.id, null); return; } if (FA().quiet) FA().quiet(); saveSite(j, function (x) { x.found = v; }, 'Breakdown: what was found updated'); setFound(j.id, null); };
        if (foundDraft(j) != null) fd.onchange();   // typed before a reload: saved now
      }
      var rn = $('bdRecNote');
      if (rn) rn.onchange = function () { var v = this.value; if (FA().quiet) FA().quiet(); saveSite(j, function (x) { x.recoveryNote = v; }, 'Breakdown: recovery notes updated'); };
      go('bdRecY', function () { keepFound(j); saveSite(j, function (x) { x.recovery = 'yes'; }, 'Breakdown: needs recovery'); FA().render(); });
      go('bdRecN', function () { keepFound(j); saveSite(j, function (x) { x.recovery = 'no'; }, 'Breakdown: no recovery needed'); FA().render(); });
      /* Take photo (the camera) or From photos (the library, several at once, 29 Dec): one after another, each kept on the iPad
         first and up to the store by itself when there is signal */
      var addFiles = function (inp) {
        var files = [].slice.call(inp.files || []); if (!files.length) return;
        keepFound(j);
        var n = files.length, done = 0;
        var next = function () {
          var file = files.shift(); if (!file) { inp.value = ''; if (n > 1) WS.toast(done + ' photo' + (done === 1 ? '' : 's') + ' added. Say what each one is under it.', 'ok'); return; }
          one(file, function (ok) { if (ok) done++; next(); });
        };
        next();
      };
      var one = function (file, cb) {
        (FA().readPhoto || WS.readPhoto)(file, function (url) {
          if (!url) { WS.toast('That photo could not be read. Try again.', 'bad'); cb(false); return; }
          var add = function (mark) { var jj = WS.job(j.id) || j; saveSite(jj, function (x) { x.photos = (x.photos || []).concat([mark]); }, 'Breakdown: added a photo'); FA().render(); if (WS.photoQ && mark.q) WS.photoQ.flush(); cb(true); };
          if (WS.photoQ) WS.photoQ.add(j.id, url, me().name).then(add, function () { WS.toast('The photo could not be kept on this iPad. Try again.', 'bad'); cb(false); });
          else add({ data: url, at: WS.nowStamp(), by: me().name });
        });
      };
      var ph = $('bdPhoto'), phl = $('bdPhotoLib');
      if (ph) ph.onchange = function () { addFiles(ph); };
      if (phl) phl.onchange = function () { addFiles(phl); };
      document.querySelectorAll('#bdPhotos [data-bdlab]').forEach(function (sel) {
        sel.onchange = function () {
          var k = sel.dataset.bdlab.split(':'), i = +k[1], jj = WS.job(j.id) || j; if (k[0] !== 'tech') return;
          keepFound(jj);
          saveSite(jj, function (x) { var l = (x.photos || []).slice(); if (!l[i]) return; l[i] = Object.assign({}, l[i], { label: sel.value }); x.photos = l; }, 'Breakdown: photo marked ' + (sel.value || 'not said'));
          FA().render();
        };
      });
      if (WS.fillStorePhotos) WS.fillStorePhotos($('bdCard'));
      zoomWire($('bdCard'));
    }
    function keepFound(j) { var fd = $('bdFound'); if (fd && fd.value !== (site(j).found || '')) { var v = fd.value; j.bdSite = Object.assign({}, j.bdSite || {}); j.bdSite.found = v; setFound(j.id, null); } }
    var lastTap = 0;
    function busy() { var n = Date.now(); if (n - lastTap < 1000) return true; lastTap = n; return false; }
    /* Job done on a breakdown: what was found and recovery first; Arrived first unless he says so */
    WS.bdBeforeDone = function (j) {
      if (!WS.isBreakdown(j) || !mine(j)) return true;
      keepFound(j);
      var s = steps(j), st = site(j);
      if (!s.arrived && !confirm('You have not tapped Arrived at scene. Finish it anyway? The travel and on site times will be missing from the invoice.')) return false;
      if (s.arrived && !String(st.found || '').trim()) { WS.toast('Say what you found first, in the breakdown box at the top.', 'bad'); var f = $('bdFound'); if (f) f.focus(); return false; }
      if (s.arrived && !st.recovery) { WS.toast('Does it need recovery? Tap Yes or No at the top first.', 'bad'); return false; }
      return true;
    };
    WS.bdOnDone = function (j, at) {
      if (!WS.isBreakdown(j)) return;
      j.bdSteps = Object.assign({}, j.bdSteps || {});
      if (!j.bdSteps.done) j.bdSteps.done = { at: at || stampNow(), by: me() ? me().name : '' };
      track.stop();
    };

    /* ---------------- where the iPad is, only while a job of his is On my way ---------------- */
    var track = (function () {
      var timer = null, inFlight = false;
      /* never for ever: tracking stops 12 hours after he tapped On my way, or once that day is over, whichever comes first, so
         a job left On my way does not keep sending where the iPad is */
      function fresh(j) { var at = (steps(j).onway || {}).at, t = ms(at); return !!t && Date.now() - t < 12 * 3600000 && String(at).slice(0, 10) === WS.day(0); }
      function job() { return WS.bdMine().filter(function (j) { return WS.bdStage(j) === 'onway' && !j.bdDemo && fresh(j); })[0] || null; }   // the demo's sample drives itself
      function ping() {
        var j = job();
        if (!j) { stop(); return; }
        if (!navigator.geolocation || inFlight) return;
        inFlight = true;
        navigator.geolocation.getCurrentPosition(function (p) {
          inFlight = false;
          var jj = WS.job(j.id);
          if (!jj || WS.bdStage(jj) !== 'onway' || !mine(jj)) return;   // arrived while it was looking: nothing kept
          var pt = { lat: Math.round(p.coords.latitude * 1e5) / 1e5, lng: Math.round(p.coords.longitude * 1e5) / 1e5, acc: Math.round(p.coords.accuracy || 0), at: stampNow() };
          var tr = (jj.bdTrail || []).slice(), last = tr[tr.length - 1];
          // a new point on the trail when he has moved 30 metres or two minutes have gone by; the newest one always
          if (!last || (WS.bdMiles(last, pt) || 0) > 0.019 || ms(pt.at) - ms(last.at) > 120000) { tr.push(pt); if (tr.length > TRAIL_MAX) tr = [tr[0]].concat(tr.slice(-(TRAIL_MAX - 1))); jj.bdTrail = tr; }
          jj.bdSeen = pt;
          if (steps(jj).gps !== 'on') { jj.bdSteps = Object.assign({}, jj.bdSteps || {}); jj.bdSteps.gps = 'on'; }
          if (FA().quiet) FA().quiet();
          WS.save();
          var g = $('bdGps'); if (g) g.innerHTML = gpsText(jj);
        }, function (e) {
          inFlight = false;
          var jj = WS.job(j.id);
          if (e && e.code === 1 && jj && steps(jj).gps !== 'denied') { jj.bdSteps = Object.assign({}, jj.bdSteps || {}); jj.bdSteps.gps = 'denied'; WS.save(); stop(); FA().render(); }
        }, { enableHighAccuracy: true, timeout: 20000, maximumAge: 5000 });
      }
      function start() { if (!timer) timer = setInterval(ping, PING_MS); }
      function stop() { if (timer) { clearInterval(timer); timer = null; } }
      function check() { var j = job(); if (j && steps(j).gps !== 'denied') { if (!timer) { start(); ping(); } } else stop(); }
      return { now: function () { stop(); var j = job(); if (j) { start(); ping(); } }, stop: stop, check: check, ping: ping, job: job, on: function () { return !!timer; } };
    })();
    WS.bdTrack = track;
    document.addEventListener('visibilitychange', function () { if (!document.hidden) { track.check(); if (track && WS.bdMine().some(function (j) { return WS.bdStage(j) === 'onway'; })) track.ping(); } });

    /* ---------------- a new call out: a sound and a buzz where the iPad allows ---------------- */
    var actx = null, alarmed = {}, beepT = null, firstSeen = {};
    function unlock() {
      try { var C = window.AudioContext || window.webkitAudioContext; if (!C) return; if (!actx) actx = new C(); if (actx.state === 'suspended') actx.resume(); } catch (e) { }
    }
    ['touchend', 'pointerdown', 'keydown'].forEach(function (ev) { document.addEventListener(ev, unlock, { passive: true }); });
    function beep() {
      WS.bdBeeps = (WS.bdBeeps || 0) + 1;
      try {
        if (navigator.vibrate) navigator.vibrate([400, 150, 400, 150, 400]);
        if (!actx || actx.state !== 'running') return;
        var t0 = actx.currentTime;
        [0, 0.35, 0.7].forEach(function (d) {
          var o = actx.createOscillator(), g = actx.createGain();
          o.type = 'square'; o.frequency.value = 880; g.gain.value = 0.0001;
          o.connect(g); g.connect(actx.destination);
          g.gain.exponentialRampToValueAtTime(0.25, t0 + d + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t0 + d + 0.28);
          o.start(t0 + d); o.stop(t0 + d + 0.3);
        });
      } catch (e) { }
    }
    function unAlarm(id) { alarmed[id] = Date.now() + 1e12; }
    function alarm() {
      if (!me() || !WS.state) return;
      var waiting = WS.bdMine().filter(function (j) { return WS.bdStage(j) === 'sent'; }), now = Date.now(), any = false, fresh = false;
      waiting.forEach(function (j) {
        if (!firstSeen[j.id]) { firstSeen[j.id] = now; fresh = true; }
        if (now - firstSeen[j.id] > 600000) return;   // ten minutes of it is enough: it stays red at the top
        if (!alarmed[j.id] || now - alarmed[j.id] >= 30000) { alarmed[j.id] = now; any = true; }
      });
      if (any) beep();
      if (fresh) WS.toast('New breakdown call out. It is at the top of My day.', 'bad');
    }
    WS.onChange(function () { alarm(); track.check(); });
    setInterval(function () { alarm(); track.check(); }, 10000);
    setTimeout(function () { alarm(); track.check(); }, 1500);
  }
})();
