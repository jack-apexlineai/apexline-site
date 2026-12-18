/* Kestrel Skips: a made-up sample yard. Fixed for this demo: no address-bar options, so nobody can change the name on screen.
   The data underneath is the sample yard; what is shown on screen is swapped to the sample firm and its patch as it is drawn. */
(function () {
  var KEY = 'ks3-brand';
  function clean(v, max) { return String(v == null ? '' : v).replace(/[^A-Za-z0-9À-ɏ .,&'-]/g, '').replace(/\s+/g, ' ').trim().slice(0, max); }

  var LOGOS = {
    kestrel: { img: 'own', geo: 'nv', role: 'Director', domain: 'kestrelskips.co.uk' }
  };
  var p = { name: 'Mark Ellis', co: 'Kestrel Skips', role: 'Director', colour: '#0B5D44', logo: 'kestrel' };
  try { sessionStorage.removeItem(KEY); } catch (e) {}
  if (!p || !(p.name || p.co || p.colour || p.logo)) { window.DSGBRAND = { on: false }; return; }

  var L = LOGOS[p.logo] || {};
  var co = p.co || '', coBare = co.replace(/\s+(Ltd|Limited|LLP|PLC)\.?$/i, '');
  var coLtd = 'Kestrel Skips Ltd';
  function initialsOf(s) {
    var w = s.replace(/\b(Ltd|Limited|LLP|PLC)\b\.?/gi, '').replace(/[^A-Za-z0-9À-ɏ ]/g, ' ').trim().split(/\s+/).filter(Boolean);
    var i = w.length > 1 ? w.slice(0, 3).map(function (x) { return x.charAt(0); }).join('') : (w[0] || '').slice(0, 2);
    return i.toUpperCase();
  }
  var ini = 'KS';
  var full = p.name || '', first = full.split(' ')[0] || '';
  var last = full.split(' ').slice(1).join(' ');
  var user = first ? (last ? first.charAt(0) + '.' + last.replace(/[^A-Za-z]/g, '') : first.replace(/[^A-Za-z]/g, '')).toLowerCase() : 'd.archer';
  var pIni = full ? (last ? first.charAt(0) + last.charAt(0) : first.slice(0, 2)).toUpperCase() : 'DA';
  var domain = L.domain || (coBare ? coBare.toLowerCase().replace(/&/g, 'and').replace(/[^a-z0-9]/g, '') + '.co.uk' : 'demoskipandgrab.co.uk');

  var B = window.DSGBRAND = {
    on: true, name: full, first: first, user: user, role: p.role || L.role || '', co: co, coLtd: coLtd, initials: ini, personInitials: pIni,
    colour: p.colour, logo: p.logo, geo: L.geo || '', domain: domain,
    query: function () { return ''; }
  };

  /* ---------- colours ---------- */
  function rgb(h) { return [parseInt(h.substr(1, 2), 16), parseInt(h.substr(3, 2), 16), parseInt(h.substr(5, 2), 16)]; }
  function mix(c, w, f) { return '#' + c.map(function (v, i) { return ('0' + Math.round(v + (w[i] - v) * f).toString(16)).slice(-2); }).join('').toUpperCase(); }
  function lum(c) { var a = c.map(function (v) { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }); return 0.2126 * a[0] + 0.7152 * a[1] + 0.0722 * a[2]; }
  var C = p.colour || '#0B5D44', c = rgb(C), K = [0, 0, 0], W = [255, 255, 255];
  var light = lum(c) > 0.32 ? mix(c, K, 0.35) : C;   /* a pale colour is darkened so text on white stays readable */
  var lc = rgb(light), dk = C; var f = 0; while (lum(rgb(dk)) < 0.14 && f < 0.9) { f += 0.05; dk = mix(c, W, f); }
  var dc = rgb(dk), ink2 = mix(dc, W, 0.45);
  function a(cc, o) { return 'rgba(' + cc.join(',') + ',' + o + ')'; }
  B.badge = light; B.badgeDark = dk;
  if (p.colour) {
    var css = ':root:root{--brand:' + light + ';--brand-hi:' + mix(lc, K, 0.2) + ';--brand-ink:' + light + ';--brand-l:' + a(lc, 0.09) + ';--brand-m:' + a(lc, 0.26) + ';--amber:' + light + ';--amber-l:' + a(lc, 0.09) + ';--ai:' + light + ';--ai-l:' + a(lc, 0.07) + ';--bubble-out:' + mix(lc, W, 0.9) + ';--blue:' + light + '}' +
      ':root:root[data-theme="dark"]{--brand:' + dk + ';--brand-hi:' + mix(dc, W, 0.15) + ';--brand-ink:' + ink2 + ';--brand-l:' + a(dc, 0.16) + ';--brand-m:' + a(dc, 0.3) + ';--amber:' + ink2 + ';--amber-l:' + a(dc, 0.14) + ';--ai:' + ink2 + ';--ai-l:' + a(dc, 0.12) + ';--bubble-out:' + mix(dc, [24, 24, 26], 0.7) + '}' +
      '.xs .xs-go{background:' + dk + '}.xs .xs-go:hover{background:' + mix(dc, W, 0.15) + '}';
    var st = document.createElement('style'); st.id = 'dsgBrandCss'; st.textContent = css; (document.head || document.documentElement).appendChild(st);
  }

  /* ---------- logo: their whitelisted image, or an initials badge with the name ---------- */
  function esc(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
  function svgUrl(s) { return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(s); }
  var nm = (coBare || 'Skip and Grab').toUpperCase(), tw = Math.min(900, Math.max(260, nm.length * 44));
  function wordmark(inv) {
    var fill = inv ? dk : light, txt = inv ? '#FFFFFF' : '#1A1A1A';
    return svgUrl('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + (220 + tw) + ' 200" role="img" aria-label="' + esc(coBare) + '">' +
      '<rect x="10" y="20" width="160" height="160" rx="30" fill="' + fill + '"/>' + (inv ? '<rect x="11.5" y="21.5" width="157" height="157" rx="28.5" fill="none" stroke="#fff" stroke-opacity=".28" stroke-width="3"/>' : '') +
      '<text x="90" y="100" dy=".35em" text-anchor="middle" font-family="Arial,Helvetica,sans-serif" font-weight="800" font-size="' + (ini.length > 2 ? 62 : 76) + '" fill="#fff" letter-spacing="1">' + esc(ini) + '</text>' +
      '<text x="200" y="100" dy=".35em" font-family="Arial,Helvetica,sans-serif" font-weight="800" font-size="64" fill="' + txt + '" textLength="' + tw + '" lengthAdjust="spacingAndGlyphs">' + esc(nm) + '</text></svg>');
  }
  var LOGO = L.img === 'own' ? '' : L.img ? 'brand/' + L.img : (co ? wordmark(false) : ''), LOGOI = L.img === 'own' ? '' : L.img ? 'brand/' + L.img : (co ? wordmark(true) : '');   /* own: brand/kestrel-logo.svg and logo-inverted.svg are All Waste's, so nothing to swap */
  var FAV = svgUrl('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="14" fill="' + light + '"/><text x="32" y="32" dy=".35em" text-anchor="middle" font-family="Arial,Helvetica,sans-serif" font-weight="800" font-size="' + (ini.length > 2 ? 22 : 28) + '" fill="#fff">' + esc(ini) + '</text></svg>');
  B.logoSrc = LOGO; B.logoInvSrc = LOGOI;

  /* ---------- words: sample firm and owner -> theirs, and Surrey -> their patch ---------- */
  var R = [];
  function rep(from, to) { R.push([typeof from === 'string' ? new RegExp(from.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'g') : from, to]); }
  if (co) {
    rep(/Demo Skip (&|and) Grab (Ltd|Limited)/g, coLtd); rep(/Skip (&|and) Grab Demo (Ltd|Limited)/g, coLtd);
    rep(/Demo Skip (&|and) Grab/g, coBare); rep(/Skip (&|and) Grab Demo/g, coBare); rep(/Skip & Grab/g, coBare);
    rep(/demoskipandgrab\.co\.uk/g, domain); rep(/\bDSG-(?=\d)/g, ini + '-');
  }
  if (full) {
    rep('Dave Archer', full); rep('d.archer', user); rep(/\bDave\b/g, first);
    if (p.role || L.role) rep('Managing Director', p.role || L.role);
  }
  var GEO = {
    nv: {
      phrases: [
        ['40 yard RoRo', '16 yard skip'], ['20 yard RoRo', '16 yard skip'], ['RoRo prices', 'skip prices'], ['RoRos', 'skips'], ['RoRo', 'skip'], ['hook lorry', 'skip lorry'],
        ['Skip permits in Surrey come from Surrey County Council.', 'Skip permits come from the local council: West Northamptonshire or North Northamptonshire.'],
        ['Lakeside Way, Old Woking GU22 9JR', 'Kestrel Way, Brackmills NN4 7HX'], ['Our transfer station, Old Woking', 'Our transfer station, Brackmills'], ['EPR/DS4821WK', 'EPR/KB4418NT'], ['CBDU123456', 'CBDU381904'],
        ['Wey Valley Soil Recovery, Send', 'Brackmere Soil Recovery, Billing'], ['Wey Valley Soil Recovery', 'Brackmere Soil Recovery'],
        ['Mole Valley Recycling', 'Fenwold Recycling'], ['Byfleet Landscapes', 'Hartsmere Landscapes'], ['Pyrford Plastering', 'Pellbrook Plastering'],
        ['Hook Heath Driveways', 'Stockmoor Driveways'], ['pyrfordplastering', 'pellbrookplastering'], ['byfleetlandscapes', 'hartsmerelandscapes'], ['hookheathdriveways', 'stockmoordriveways'], ['Hook Heath Road', 'Stockley Road'], ['Hook Heath', 'Hunsbury'], ['Linden Road, Send', 'Linden Road, Billing'], ['Send Road, Send', 'Thorney Lane, Billing'],
        ['Woking and Surrey', 'Northampton and Northamptonshire'], ['Surrey County Council', 'West Northamptonshire Council'], ['in and around Woking', 'in and around Northampton'],
        ['Old Woking', 'Brackmills'], ['West Byfleet', 'Hackleton'], ['Goldsworth Park', 'St James'], ['St Johns', 'Far Cotton'], ['New Haw', 'Hunsbury'], ['West End', 'Little Billing'], ['hexley', 'kelbrook'], ['dunmore', 'ashcombe'], ['pellow', 'redgrave'], ['gemma', 'natalie']
      ],
      words: { Woking: 'Northampton', Guildford: 'Wellingborough', Byfleet: 'Daventry', Pyrford: 'Brixworth', Weybridge: 'Rushden', Addlestone: 'Moulton', Chertsey: 'Towcester',
        Knaphill: 'Duston', Horsell: 'Kingsthorpe', Ripley: 'Earls Barton', Camberley: 'Long Buckby', Mayford: 'Weston Favell', Sheerwater: 'Bugbrooke', Chobham: 'Roade', Ottershaw: 'Hardingstone',
        Bisley: 'Kislingbury', Brookwood: 'Grange Park', Lightwater: 'Kettering', Maybury: 'Upton', Bagshot: 'Wootton', Farnham: 'Collingtree', Kingfield: 'Abington', Surrey: 'Northamptonshire', Frimley: 'Spratton', Mick: 'Phil', Gemma: 'Natalie', Hexley: 'Kelbrook', Dunmore: 'Ashcombe', Pellow: 'Redgrave' },
      pc: { GU22: 'NN4', GU21: 'NN5', GU23: 'NN3', GU24: 'NN7', GU18: 'NN15', GU19: 'NN6', GU15: 'NN6', GU1: 'NN8', GU2: 'NN9', GU9: 'NN4', KT14: 'NN11', KT13: 'NN10', KT15: 'NN3', KT16: 'NN12' },
      council: { NN8: 'North Northamptonshire Council', NN9: 'North Northamptonshire Council', NN10: 'North Northamptonshire Council', NN15: 'North Northamptonshire Council', NN3: 'West Northamptonshire Council', NN4: 'West Northamptonshire Council', NN5: 'West Northamptonshire Council', NN6: 'West Northamptonshire Council', NN7: 'West Northamptonshire Council', NN11: 'West Northamptonshire Council', NN12: 'West Northamptonshire Council' },
      yard: { lat: 52.2290, lng: -0.8550 }, soil: { lat: 52.2752, lng: -0.8233 },
      pos: { 'GU21 2RX': [52.2522, -0.9363], 'KT14 6EX': [52.1752, -0.8213], 'GU21 4XR': [52.2612, -0.9063], 'GU24 0RT': [52.2222, -0.9313], 'KT14 7QZ': [52.1702, -0.8063],
        'GU22 7HT': [52.2472, -0.8613], 'GU21 4JX': [52.2572, -0.8963], 'KT13 8RS': [52.2462, -0.7313], 'GU24 8TJ': [52.2142, -0.9213], 'GU18 5QW': [52.2642, -1.0313],
        'GU21 5QB': [52.2652, -0.9163], 'GU22 8QN': [52.2272, -0.8313], 'KT16 0SD': [52.3282, -0.8663], 'KT15 1EX': [52.2822, -0.9013], 'GU21 3NN': [52.2542, -0.9213],
        'GU15 3HN': [52.1732, -0.8613], 'GU23 6AR': [52.2622, -0.8163], 'GU1 3JT': [52.2882, -0.7903], 'GU22 8LT': [52.2442, -0.8513], 'GU24 9QA': [52.2182, -0.9163],
        'KT15 3JP': [52.2872, -0.8913], 'KT16 9PH': [52.3222, -0.8713], 'GU19 5AA': [52.1522, -0.9863], 'GU21 7AA': [52.2502, -0.9013], 'GU22 0EF': [52.2022, -0.8613],
        'GU24 9PS': [52.2272, -0.9413], 'GU23 7JB': [52.2572, -0.8263], 'GU22 7XQ': [52.2502, -0.8563], 'GU2': [52.2492, -0.7833], 'GU9': [52.2022, -0.8593] }
    },
  };
  var G = GEO[B.geo];
  if (G) {
    G.phrases.forEach(function (x) { rep(x[0], x[1]); });
    Object.keys(G.words).forEach(function (k) { rep(new RegExp('\\b' + k + '\\b', 'g'), G.words[k]); });
    rep(/\b(GU|KT)(\d{1,2})\b(?! ?[A-Z]{3}\b)/g, function (m) { return G.pc[m] || m; });
    B.mapPc = function (pc) { var d = String(pc || '').split(' ')[0]; return G.pc[d] ? G.pc[d] + String(pc).slice(d.length) : pc; };
    B.councilFor = function (pc) { var d = B.mapPc(pc).split(' ')[0]; return G.council[d] || 'West Northamptonshire Council'; };
  }
  /* ---------- nothing on screen calls itself a demo, a sample or a test: it reads as Kestrel Skips' own system ---------- */
  function cap1(m, a) { return a.toUpperCase(); }
  [
    ['Demo: fill the whole thing in for me', 'Fill the whole thing in for me'], ['Demo: fill this page in for me', 'Fill this page in for me'], ['Demo: start this form again', 'Start this form again'],
    ['Demo reset to the start', 'Back to the start of the day'], ['Demo tools', 'Tools'], ['Reset the demo', 'Start the day again'], ['Puts all the sample data back', 'Puts everything back to this morning'],
    ['Sample messages arrive while you show it', 'New messages come in through the day'], ['Sends the sample messages again from the start', 'Plays this morning\'s messages again'],
    ['Sample terms for this demo. Kestrel Skips\'s own terms go here.', 'Kestrel Skips terms of hire apply.'], ['Every page filled in with sample answers.', 'Every page filled in.'], ['Filled in with sample answers', 'Filled in for you'],
    ['Fill with a sample', 'Fill it in for me'], ['Use a sample sheet', 'Use their sheet'], ['Use a sample certificate', 'Use their certificate'], ['Use a sample note', 'Use their note'], ['Use a sample photo', 'Use a photo'],
    ['Try the sample: ', 'Try one: '], ['Try the sample:', 'Try one:'], ['Inbox linked (sample)', 'Inbox linked'], ['Sample photo', 'Photo'], ['Sample CSV', 'Template CSV'], ['fuel_card_sample.csv', 'fuel_card_template.csv'],
    ['Send a test WhatsApp as a customer', 'Send a WhatsApp as a customer'], ['Send a test WhatsApp', 'Send a WhatsApp as a customer'], ['Test WhatsApp in the inbox', 'WhatsApp in the inbox'],
    ['sort code 00-00-00, account 00000000 (sample)', 'sort code 20-45-77, account 43918265'], ['GB 000 0000 00 (sample)', 'GB 318 4471 26'], ['All prices are ex VAT and sample figures.', 'All prices are ex VAT.'],
    ['The figures in this demo are samples.', ''], [' · Sample document for the demo', ''], ['Sample document for the demo. ', ''], [', using the sample.', '.']
  ].forEach(function (x) { rep(x[0], x[1]); });
  rep(/ ?\((?:demo|sample)[^)]*\)/gi, '');                                                          /* "(demo, nothing really sent)" */
  rep(/\s*\bDemo(?: only| with sample data)?[,:.]?\s[^.!?]*[.!?]?/g, '');                                /* "Demo, nothing is sent." "Demo: the upload is simulated..." */
  rep(/\s*\b(?:Sample|Demo) (?:figures|data|dates|result|read|answers|of what they uploaded)\b[^.!?]*[.!?]?/g, '');
  rep(/[^.!?>]*\b(?:demo|sample|samples)\b[^.!?]*[.!?]?/gi, '');                                      /* any sentence left that says it */
  rep(/\bIn the live (?:system|build),? (\w)/g, cap1); rep(/\bLive, (\w)/g, cap1);
  function swap(s) { if (!s) return s; for (var i = 0; i < R.length; i++) { R[i][0].lastIndex = 0; if (R[i][0].test(s)) { R[i][0].lastIndex = 0; s = s.replace(R[i][0], R[i][1]); } } return s; }
  B.swap = swap;

  /* the yard data hook, called at the end of yard-core.js: positions and councils for the moved patch */
  B.yardCore = function (YC) {
    if (!G) return;
    YC.YARD.lat = G.yard.lat; YC.YARD.lng = G.yard.lng;
    if (YC.TIPS) { if (YC.TIPS.yard) { YC.TIPS.yard.lat = G.yard.lat; YC.TIPS.yard.lng = G.yard.lng; } if (YC.TIPS.soil) { YC.TIPS.soil.lat = G.soil.lat; YC.TIPS.soil.lng = G.soil.lng; } }
    var old = YC.pos;
    YC.pos = function (pc) { var q2 = G.pos[pc] || G.pos[String(pc || '').split(' ')[0]]; return q2 ? { lat: q2[0], lng: q2[1] } : old(pc); };
    YC.councilFor = B.councilFor;
  };

  /* ---------- apply to the page as it is drawn ---------- */
  var ATTR = ['alt', 'title', 'aria-label', 'placeholder'];
  function fixEl(el) {
    if (el.nodeType !== 1 || keep(el)) return;
    if (el.tagName === 'IMG') {
      var src = el.getAttribute('src') || '';
      if (/brand\/logo-inverted\.svg/.test(src) && LOGOI) el.setAttribute('src', LOGOI);
      else if (/brand\/logo\.svg/.test(src) && LOGO) el.setAttribute('src', LOGO);
    }
    if (el.tagName === 'A') {
      var hr = el.getAttribute('href') || '';
      if (B.query() && /^(driver|portal|phone|join)\.html/.test(hr) && !/[?&](name|co|logo|colour)=/.test(hr)) el.setAttribute('href', hr + (hr.indexOf('?') < 0 ? '?' : '&') + B.query());
    }
    for (var i = 0; i < ATTR.length; i++) { var v = el.getAttribute(ATTR[i]); if (v) { var nv = swap(v); if (nv !== v) el.setAttribute(ATTR[i], nv); } }
    if ((el.tagName === 'INPUT' || el.tagName === 'TEXTAREA') && el !== document.activeElement && el.type !== 'password') {
      if (el.value && el.value === el.defaultValue) { var nv2 = swap(el.value); if (nv2 !== el.value) { el.value = nv2; el.defaultValue = nv2; } }
    }
    if (full && el.classList && el.classList.contains('av') && el.textContent === 'DA') el.textContent = pIni;
  }
  /* anything inside data-nobrand (the guided tour's own words) is left exactly as written */
  function keep(el) { return !!(el && el.closest && el.closest('[data-nobrand]')); }
  function fixText(n) { var v = n.nodeValue; if (!v || v.length < 2) return; if (keep(n.parentNode)) return;
    if (full && v === 'DA' && n.parentNode && n.parentNode.classList && n.parentNode.classList.contains('av')) { n.nodeValue = pIni; return; } var nv = swap(v); if (nv !== v) n.nodeValue = nv; }
  function walk(root) {
    if (root.nodeType === 3) { fixText(root); return; }
    if (root.nodeType !== 1 && root.nodeType !== 9 && root.nodeType !== 11) return;
    if (root.nodeType === 1) { if (root.tagName === 'SCRIPT' || root.tagName === 'STYLE' || keep(root)) return; fixEl(root); }
    var tw2 = document.createTreeWalker(root, 5, null), n;   /* elements and text */
    while ((n = tw2.nextNode())) {
      if (n.nodeType === 3) { var pe = n.parentNode; if (pe && (pe.tagName === 'SCRIPT' || pe.tagName === 'STYLE')) continue; fixText(n); }
      else if (keep(n)) continue;
      else fixEl(n);
    }
  }
  function fixHead() {
    var t = swap(document.title); if (t !== document.title) document.title = t;
    var ic = document.querySelector('link[rel="icon"]'); if (ic && co && ic.getAttribute('href') !== FAV && !L.img) ic.setAttribute('href', FAV);
  }
  B.apply = function (root) { walk(root || document.body); fixHead(); };
  /* values put into form boxes by code (a regular's name from their reg, a drafted email) have no event to watch, so they are checked after each tap and key */
  var sweepT = 0;
  function sweep() { sweepT = 0; var els = document.querySelectorAll('input:not([type]),input[type="text"],input[type="search"],textarea'); for (var i = 0; i < els.length; i++) { var e = els[i]; if (e === document.activeElement || !e.value) continue; var nv = swap(e.value); if (nv !== e.value) e.value = nv; } }
  function later() { if (!sweepT) sweepT = setTimeout(sweep, 30); }
  function start() {
    fixHead(); walk(document.body);
    ['click', 'input', 'change', 'keyup'].forEach(function (ev) { document.addEventListener(ev, later, true); });
    new MutationObserver(function (ms) {
      for (var i = 0; i < ms.length; i++) {
        var m = ms[i];
        if (m.type === 'characterData') fixText(m.target);
        else if (m.type === 'attributes') fixEl(m.target);
        else for (var j = 0; j < m.addedNodes.length; j++) walk(m.addedNodes[j]);
      }
    }).observe(document.body, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ['src', 'href', 'alt', 'title', 'aria-label', 'placeholder'] });
    var tt = document.querySelector('title'); if (tt) new MutationObserver(fixHead).observe(tt, { childList: true, characterData: true, subtree: true });
  }
  if (document.body) start(); else document.addEventListener('DOMContentLoaded', start);
})();
