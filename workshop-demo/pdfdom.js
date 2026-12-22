/* A box on screen (an inspection report as it opens in the office) as a real PDF file, laid out as it shows and prints:
   the same order, side by side where it sits side by side, the same bold, colours, coloured pills and boxes, tables,
   signatures and photos (a workshop office: "when we hit the send button, it would send straight away from the system").
   WS.pdfFromEl(el, { title, name, foot }) -> Promise of { bytes, b64, pages, name }.
   Made here in the browser with a small PDF writer (A4, Helvetica, no outside code); photos are fetched again as files so
   the page can draw them on any browser, Safari included. Buttons and anything that does not print are left off. */
(function () {
  var WS = window.WS = window.WS || {};
  var PW = 595.28, PH = 841.89, M = 36, CW = PW - 2 * M, TOP = 40, BOT = 46;
  /* Helvetica and Helvetica-Bold widths (Adobe metrics, 1/1000 em) for the printable ASCII */
  var W_REG = [278,278,355,556,556,889,667,191,333,333,389,584,278,333,278,278,556,556,556,556,556,556,556,556,556,556,278,278,584,584,584,556,1015,667,667,722,722,667,611,778,722,278,500,667,556,833,722,778,667,778,722,667,611,722,667,944,667,667,611,278,278,278,469,556,333,556,556,500,556,556,278,556,556,222,222,500,222,833,556,556,556,556,333,500,278,556,500,722,500,500,500,334,260,334,584];
  var W_BOLD = [278,333,474,556,556,889,722,238,333,333,389,584,278,333,278,278,556,556,556,556,556,556,556,556,556,556,333,333,584,584,584,611,975,722,722,722,722,667,611,778,722,278,556,722,611,833,722,778,667,778,722,667,611,722,667,944,667,667,611,333,278,333,584,556,333,556,611,556,611,556,333,611,611,278,278,556,278,889,611,611,611,611,389,556,333,611,556,778,556,556,500,389,280,389,584];
  var SKIP_TAG = { BUTTON: 1, SCRIPT: 1, STYLE: 1, SVG: 1, svg: 1, CANVAS: 1, VIDEO: 1, AUDIO: 1, IFRAME: 1, TEMPLATE: 1, NOSCRIPT: 1 };
  var SKIP_CLS = /(^|\s)(mkhint|custnote|hbtools|upops|askp|noprint|no-print|mf)(\s|$)/;

  /* ---------------- text ---------------- */
  function ansi(s) {   // WinAnsi: pound sign and accents kept; ticks and arrows as words a PDF font can show
    return String(s == null ? '' : s).replace(/[\u2018\u2019\u02bc]/g, "'").replace(/[\u201c\u201d]/g, '"').replace(/[\u2013\u2014\u2212]/g, '-')
      .replace(/[\u2713\u2714\u2705]/g, 'OK').replace(/[\u2717\u2718\u274c\u2715\u2716]/g, 'X').replace(/\u2022/g, '\u0095').replace(/\u2026/g, '...')
      .replace(/[\u2192\u279c\u27a1]/g, '->').replace(/[\u2190]/g, '<-').replace(/\u00a0/g, ' ').replace(/[\u200b-\u200d\ufe0f]/g, '')
      .replace(/[^\x20-\x7e\x95\xa1-\xff]/g, '');
  }
  function cw(c, bold) { var a = bold ? W_BOLD : W_REG; return c >= 32 && c <= 126 ? a[c - 32] : c === 0x95 ? 350 : c === 0xb7 ? 278 : 556; }
  function tw(s, size, bold) { var w = 0; for (var i = 0; i < s.length; i++) w += cw(s.charCodeAt(i), bold); return w * size / 1000; }
  function pdfStr(s) {
    var o = '';
    for (var i = 0; i < s.length; i++) {
      var ch = s[i], c = s.charCodeAt(i);
      if (ch === '(' || ch === ')' || ch === '\\') o += '\\' + ch;
      else if (c > 126) o += '\\' + ('00' + c.toString(8)).slice(-3);
      else o += ch;
    }
    return '(' + o + ')';
  }
  function rgbOf(c) {   // 'rgb(1, 2, 3)' / 'rgba(1, 2, 3, 0.5)' -> [r, g, b, a] (0 to 1); a background with alpha over white
    var m = /rgba?\(([^)]+)\)/.exec(c || ''); if (!m) return null;
    var p = m[1].split(/[ ,/]+/).filter(Boolean).map(parseFloat), a = p.length > 3 ? p[3] : 1;
    return [p[0] / 255, p[1] / 255, p[2] / 255, a];
  }
  function onWhite(c) { return [0, 1, 2].map(function (k) { return c[k] * c[3] + (1 - c[3]); }); }
  function fill(c) { return c.map(function (x) { return (Math.round(x * 1000) / 1000).toString(); }).join(' '); }
  function isPaint(c) { if (!c || c[3] < 0.04) return false; var w = onWhite(c); return !(w[0] > 0.985 && w[1] > 0.985 && w[2] > 0.985); }

  /* ---------------- what is on the page ---------------- */
  function cs(el) { return getComputedStyle(el); }
  function shown(el) {
    if (SKIP_TAG[el.tagName] || SKIP_CLS.test(typeof el.className === 'string' ? el.className : '')) return false;
    if (el.tagName === 'INPUT' && /^(button|submit|file|hidden|checkbox|radio)$/i.test(el.type)) return false;
    var s = cs(el);
    if (s.display === 'none' || s.visibility === 'hidden' || +s.opacity === 0) return false;
    return el.getClientRects().length > 0;
  }
  function isBlock(el) { var d = cs(el).display; return !/^inline/.test(d) && d !== 'contents' && d !== 'none'; }
  function rowFlex(el) { if (!el || el.nodeType !== 1) return false; var s = cs(el); return /flex/.test(s.display) && /^row/.test(s.flexDirection || 'row'); }
  function hasBlockKids(el) {
    for (var c = el.firstElementChild; c; c = c.nextElementSibling) {
      if (!shown(c)) continue;
      if (c.tagName === 'IMG' || c.tagName === 'TABLE' || isBlock(c) || hasBlockKids(c)) return true;
    }
    return false;
  }

  /* inline runs: words with their look; '\n' where a block or <br> breaks the line */
  function runsOf(el, S) {
    var out = [];
    function walk(n, st) {
      if (n.nodeType === 3) {
        var t = n.nodeValue.replace(/\s+/g, ' ');
        if (st.upper) t = t.toUpperCase();
        if (t) out.push({ t: t, b: st.b, c: st.c, z: st.z, bg: st.bg, del: st.del });
        return;
      }
      if (n.nodeType !== 1 || !shown(n)) return;
      if (n.tagName === 'BR') { out.push({ nl: 1 }); return; }
      if (n.tagName === 'IMG') { out.push({ img: n }); return; }
      if (/^(INPUT|TEXTAREA|SELECT)$/.test(n.tagName)) {
        var v = n.tagName === 'SELECT' ? ((n.options[n.selectedIndex] || {}).text || '') : n.value;
        if (v) out.push({ t: ' ' + v + ' ', b: st.b, c: st.c, z: st.z, bg: null });
        return;
      }
      var s = cs(n), inRow = rowFlex(n.parentNode), blk = isBlock(n) && !inRow;   // side by side in a flex row: on one line
      if (inRow && out.length && !out[out.length - 1].nl) out.push({ t: ' ', b: st.b, c: st.c, z: st.z, bg: null });
      var bg = rgbOf(s.backgroundColor), ns = {
        b: +s.fontWeight >= 600 || s.fontWeight === 'bold', c: onWhite(rgbOf(s.color) || [0, 0, 0, 1]), z: Math.max(6.2, parseFloat(s.fontSize) * S),
        bg: !blk && isPaint(bg) ? onWhite(bg) : st.bg && !blk ? st.bg : null, del: /line-through/.test(s.textDecorationLine || s.textDecoration) || st.del,
        upper: s.textTransform === 'uppercase'
      };
      if (blk && out.length) out.push({ nl: 1 });
      for (var c = n.firstChild; c; c = c.nextSibling) walk(c, ns);
      if (blk) out.push({ nl: 1 });
      else if (inRow) out.push({ t: ' ', b: st.b, c: st.c, z: st.z, bg: null });
    }
    var s0 = cs(el);
    var st0 = { b: +s0.fontWeight >= 600, c: onWhite(rgbOf(s0.color) || [0, 0, 0, 1]), z: Math.max(6.2, parseFloat(s0.fontSize) * S), bg: null, del: false, upper: s0.textTransform === 'uppercase' };
    for (var c = el.firstChild; c; c = c.nextSibling) walk(c, st0);
    return { runs: out, base: st0 };
  }
  /* lay runs into lines of width w: [{ h, items: [{ x, t, b, c, z, bg, del } | { x, img, w, h }] }] */
  function linesOf(R, w, IM, align, S) {
    var lines = [], cur = null;
    function nl() { if (cur && cur.items.length) lines.push(cur); cur = { items: [], w: 0, h: 0 }; }
    nl();
    R.runs.forEach(function (r) {
      if (r.nl) { nl(); return; }
      if (r.img) {
        var im = IM.get(r.img); if (!im) return;
        var iw = Math.min(w, (im.cw || im.pw) * S), ih = im.ph * iw / im.pw;
        if (cur.w && cur.w + iw > w) nl();
        cur.items.push({ x: cur.w, img: im, w: iw, h: ih }); cur.w += iw + 4; cur.h = Math.max(cur.h, ih + 2);
        return;
      }
      var t = ansi(r.t), parts = t.split(/( )/);
      parts.forEach(function (p) {
        if (!p) return;
        if (p === ' ') { if (cur.w) { cur.w += tw(' ', r.z, r.b); cur.sp = true; } return; }
        var pw = tw(p, r.z, r.b);
        if (cur.w && cur.w + pw > w) { nl(); }
        while (pw > w && p.length > 8) {   // one word wider than the column (a long reference): cut it
          var k = p.length; while (k > 1 && tw(p.slice(0, k), r.z, r.b) > w - cur.w) k--;
          cur.items.push({ x: cur.w, t: p.slice(0, k), b: r.b, c: r.c, z: r.z, bg: r.bg, del: r.del }); cur.h = Math.max(cur.h, r.z * 1.32);
          nl(); p = p.slice(k); pw = tw(p, r.z, r.b);
        }
        var last = cur.items[cur.items.length - 1];
        if (last && !last.img && last.b === r.b && last.z === r.z && last.c === r.c && last.bg === r.bg && last.del === r.del && last.x + tw(last.t, r.z, r.b) + (cur.sp ? tw(' ', r.z, r.b) : 0) >= cur.w - 0.01) {
          last.t += (cur.sp ? ' ' : '') + p;
        } else cur.items.push({ x: cur.w, t: p, b: r.b, c: r.c, z: r.z, bg: r.bg, del: r.del });
        cur.sp = false; cur.w += pw; cur.h = Math.max(cur.h, r.z * 1.32);
      });
    });
    nl();
    if (align === 'right' || align === 'center') lines.forEach(function (l) {
      var used = l.items.reduce(function (m, it) { return Math.max(m, it.x + (it.img ? it.w : tw(it.t, it.z, it.b))); }, 0), dx = align === 'right' ? w - used : (w - used) / 2;
      if (dx > 0) l.items.forEach(function (it) { it.x += dx; });
    });
    return lines;
  }
  function oneLine(el) {
    var s = cs(el), r = el.getBoundingClientRect(), lh = parseFloat(s.lineHeight) || parseFloat(s.fontSize) * 1.3;
    var inner = r.height - parseFloat(s.paddingTop) - parseFloat(s.paddingBottom) - (parseFloat(s.borderTopWidth) || 0) - (parseFloat(s.borderBottomWidth) || 0);
    return inner > 0 && inner < lh * 1.6 && !el.querySelector('br');
  }
  /* a line that runs past its box (Helvetica is a touch wider than the screen font): made a little smaller to fit */
  function fit(lines, avail) {
    if (lines.length !== 1 || !(avail > 0)) return lines;
    var l = lines[0], used = l.items.reduce(function (m, it) { return Math.max(m, it.x + (it.img ? it.w : tw(it.t, it.z, it.b))); }, 0);
    if (used <= avail) return lines;
    var k = Math.max(0.72, avail / used);
    l.items.forEach(function (it) { it.x *= k; if (!it.img) it.z *= k; }); l.h *= Math.max(k, 0.9);
    return lines;
  }
  function drawLine(P, l, x, y) {
    var base = y + l.h * 0.78;
    l.items.forEach(function (it) {
      if (it.img) { P.img(it.img, x + it.x, y + (l.h - it.h) / 2, it.w, it.h); return; }
      var w = tw(it.t, it.z, it.b);
      if (it.bg) P.rect(x + it.x - 2, y + l.h * 0.08, w + 4, l.h * 0.86, it.bg);
      P.text(it.t, x + it.x, base, it.z, it.b, it.c);
      if (it.del) P.line(x + it.x, base - it.z * 0.3, x + it.x + w, base - it.z * 0.3, it.c, 0.6);
    });
  }

  /* ---------------- blocks: a list of pieces, each with a height, that flow down the pages ---------------- */
  function Layout(root, IM) {
    var R0 = root.getBoundingClientRect(), S = Math.min(CW / Math.max(1, R0.width), 0.75);
    function X(r) { return (r.left - R0.left) * S; }
    function boxLook(el) {
      var s = cs(el), bg = rgbOf(s.backgroundColor), bc = rgbOf(s.borderTopColor), bw = parseFloat(s.borderTopWidth) || 0, lw = parseFloat(s.borderLeftWidth) || 0;
      return { bg: isPaint(bg) ? onWhite(bg) : null, bc: bw > 0 && bc && bc[3] > 0.05 && s.borderTopStyle !== 'none' ? onWhite(bc) : null, bw: bw * S,
        lc: lw > 0 && rgbOf(s.borderLeftColor) && s.borderLeftStyle !== 'none' ? onWhite(rgbOf(s.borderLeftColor)) : null, lw: lw * S,
        pt: parseFloat(s.paddingTop) * S, pb: parseFloat(s.paddingBottom) * S, pl: parseFloat(s.paddingLeft) * S, pr: parseFloat(s.paddingRight) * S };
    }
    function para(el, x, w) {
      var b = boxLook(el), R = runsOf(el, S), one = oneLine(el), av = Math.max(10, w - b.pl - b.pr - b.lw - (b.bc ? 2 * b.bw : 0));
      var lines = linesOf(R, one ? 1e5 : av, IM, one ? 'left' : cs(el).textAlign, S);
      if (one) lines = fit(lines, av);
      if (!lines.length && !b.bg && !b.bc) return [];
      var out = lines.map(function (l) { return { h: l.h, draw: function (P, y) { drawLine(P, l, x + b.pl + b.lw, y); } }; });
      return deco(out, b, x, w);
    }
    function deco(out, b, x, w) {   // a box with a colour or a border: band behind each piece, edges at the ends
      if (!b.bg && !b.bc && !b.lc) return out;
      var top = { h: b.pt, gap: false, draw: function () { } }, bot = { h: b.pb, draw: function () { } };
      var all = [top].concat(out, [bot]);
      all.forEach(function (p, i) {
        var d0 = p.draw;
        p.draw = function (P, y) {
          if (b.bg) P.rect(x, y, w, p.h, b.bg);
          if (b.bc) { P.line(x, y, x, y + p.h, b.bc, b.bw); P.line(x + w, y, x + w, y + p.h, b.bc, b.bw); if (i === 0) P.line(x, y, x + w, y, b.bc, b.bw); if (i === all.length - 1) P.line(x, y + p.h, x + w, y + p.h, b.bc, b.bw); }
          else if (b.lc) P.rect(x, y, Math.max(1, b.lw), p.h, b.lc);
          d0(P, y);
        };
        p.keep = true;
      });
      return all;
    }
    function table(el, x, w) {
      var rows = [].slice.call(el.rows).filter(shown), out = [];
      rows.forEach(function (tr) {
        var cells = [].slice.call(tr.cells).filter(shown); if (!cells.length) return;
        var trb = rgbOf(cs(tr).backgroundColor), lay = cells.map(function (td) {
          var r = td.getBoundingClientRect(), b = boxLook(td), cx = X(r), cwid = r.width * S;
          var one = oneLine(td), lines = linesOf(runsOf(td, S), one ? 1e5 : Math.max(8, cwid - b.pl - b.pr), IM, one ? 'left' : cs(td).textAlign, S);
          if (one) lines = fit(lines, Math.max(8, cwid - b.pl - b.pr));
          var h = lines.reduce(function (s, l) { return s + l.h; }, 0) + b.pt + b.pb;
          var bb = cs(td), lineC = rgbOf(bb.borderBottomColor), lineW = parseFloat(bb.borderBottomWidth) || 0;
          return { x: cx, w: cwid, b: b, lines: lines, h: h, bl: lineW > 0 && lineC && lineC[3] > 0.05 && bb.borderBottomStyle !== 'none' ? onWhite(lineC) : null, blw: lineW * S };
        });
        var h = Math.max.apply(null, lay.map(function (c) { return c.h; })), rx = Math.min.apply(null, lay.map(function (c) { return c.x; }));
        var rw = Math.max.apply(null, lay.map(function (c) { return c.x + c.w; })) - rx;
        out.push({ h: h, draw: function (P, y) {
          if (isPaint(trb)) P.rect(rx, y, rw, h, onWhite(trb));
          lay.forEach(function (c) {
            if (c.b.bg) P.rect(c.x, y, c.w, h, c.b.bg);
            var yy = y + c.b.pt; c.lines.forEach(function (l) { drawLine(P, l, c.x + c.b.pl, yy); yy += l.h; });
            if (c.bl) P.line(c.x, y + h, c.x + c.w, y + h, c.bl, Math.max(0.4, c.blw));
          });
        } });
      });
      return deco(out, boxLook(el), x, w);
    }
    function image(el, x) {
      var im = IM.get(el); if (!im) return [];
      var r = el.getBoundingClientRect(), w = Math.min(CW, r.width * S), h = r.height * S;
      if (!w || !h) { w = Math.min(CW, im.pw * 0.5); h = im.ph * w / im.pw; }
      return [{ h: h, draw: function (P, y) { P.img(im, X(r), y, w, h); } }];
    }
    /* children in rows as they sit on screen: one alone flows on; several side by side go in their columns together */
    function block(el, x, w) {
      if (el.tagName === 'IMG') return image(el, x);
      if (el.tagName === 'TABLE') return table(el, x, w);
      if (!hasBlockKids(el)) return para(el, x, w);
      var b = boxLook(el), kids = [], loose = [];
      for (var n = el.firstChild; n; n = n.nextSibling) {
        if (n.nodeType === 3 && n.nodeValue.trim()) loose.push(n);
        if (n.nodeType === 1 && shown(n)) kids.push(n);
      }
      if (loose.length) return para(el, x, w);   // words loose beside boxes (a heading with its count): one run of text
      var rows = [];
      kids.forEach(function (k) {
        var r = k.getBoundingClientRect(), last = rows[rows.length - 1];
        if (last && r.top < last.bottom - 2 && r.left >= last.right - 2) { last.items.push({ el: k, r: r }); last.bottom = Math.max(last.bottom, r.bottom); last.right = r.right; }
        else rows.push({ items: [{ el: k, r: r }], top: r.top, bottom: r.bottom, right: r.right });
      });
      var out = [], prev = el.getBoundingClientRect().top + parseFloat(cs(el).paddingTop) + parseFloat(cs(el).borderTopWidth || 0);
      rows.forEach(function (row) {
        var gap = (row.top - prev) * S; if (gap > 0.5) out.push({ h: Math.min(gap, 24), gap: true, draw: function () { } });
        prev = row.bottom;
        if (row.items.length === 1) { var it = row.items[0]; out = out.concat(block(it.el, X(it.r), it.r.width * S)); return; }
        var cols = row.items.map(function (it) { return { x: X(it.r), parts: block(it.el, X(it.r), it.r.width * S) }; });
        cols.forEach(function (c) { c.h = c.parts.reduce(function (s, p) { return s + p.h; }, 0); });
        var h = Math.max.apply(null, cols.map(function (c) { return c.h; }));
        out.push({ h: h, draw: function (P, y) { cols.forEach(function (c) { var yy = y; c.parts.forEach(function (p) { p.draw(P, yy); yy += p.h; }); }); } });
      });
      return deco(out, b, x, w);
    }
    return block(root, 0, R0.width * S);
  }

  /* ---------------- photos and signatures as JPEG ---------------- */
  function loadImg(src) {
    return new Promise(function (ok, no) { var im = new Image(); im.onload = function () { ok(im); }; im.onerror = no; im.src = src; });
  }
  function jpegOf(el) {
    var src = el.currentSrc || el.getAttribute('src') || '';
    if (!src) return Promise.resolve(null);
    var get = /^data:|^blob:/.test(src) ? loadImg(src) : fetch(src).then(function (r) { if (!r.ok) throw new Error('img'); return r.blob(); })
      .then(function (b) { var u = URL.createObjectURL(b); return loadImg(u).then(function (im) { setTimeout(function () { URL.revokeObjectURL(u); }, 5000); return im; }); });
    return get.then(function (im) {
      var nw = im.naturalWidth || im.width, nh = im.naturalHeight || im.height; if (!nw || !nh) return null;
      var k = Math.min(1, 1100 / Math.max(nw, nh)), cv = document.createElement('canvas');
      cv.width = Math.max(1, Math.round(nw * k)); cv.height = Math.max(1, Math.round(nh * k));
      var g = cv.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, cv.width, cv.height); g.drawImage(im, 0, 0, cv.width, cv.height);
      var d = cv.toDataURL('image/jpeg', 0.8), bin = atob(d.split(',')[1]), bytes = new Uint8Array(bin.length);
      for (var i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
      var r = el.getBoundingClientRect();
      return { bytes: bytes, pw: cv.width, ph: cv.height, cw: r.width, ch: r.height };
    }).catch(function () { return null; });
  }

  /* ---------------- the PDF file ---------------- */
  function Pages() {
    var pages = [], imgs = [], cur;
    var P = {
      add: function () { cur = []; pages.push(cur); },
      text: function (t, x, base, z, b, c) { if (t) cur.push('BT /' + (b ? 'F2' : 'F1') + ' ' + z.toFixed(2) + ' Tf ' + fill(c) + ' rg ' + (M + x).toFixed(2) + ' ' + (PH - base).toFixed(2) + ' Td ' + pdfStr(t) + ' Tj ET'); },
      rect: function (x, y, w, h, c) { cur.push('q ' + fill(c) + ' rg ' + (M + x).toFixed(2) + ' ' + (PH - y - h).toFixed(2) + ' ' + w.toFixed(2) + ' ' + h.toFixed(2) + ' re f Q'); },
      line: function (x1, y1, x2, y2, c, w) { cur.push('q ' + fill(c) + ' RG ' + Math.max(0.3, w).toFixed(2) + ' w ' + (M + x1).toFixed(2) + ' ' + (PH - y1).toFixed(2) + ' m ' + (M + x2).toFixed(2) + ' ' + (PH - y2).toFixed(2) + ' l S Q'); },
      img: function (im, x, y, w, h) { var k = imgs.indexOf(im); if (k < 0) { imgs.push(im); k = imgs.length - 1; } cur.push('q ' + w.toFixed(2) + ' 0 0 ' + h.toFixed(2) + ' ' + (M + x).toFixed(2) + ' ' + (PH - y - h).toFixed(2) + ' cm /Im' + k + ' Do Q'); },
      raw: function (s) { cur.push(s); },
      pages: pages, imgs: imgs
    };
    return P;
  }
  function file(P, title) {
    var chunks = [], len = 0, offs = [];
    function put(x) { if (typeof x === 'string') { var u = new Uint8Array(x.length); for (var i = 0; i < x.length; i++) u[i] = x.charCodeAt(i) & 0xff; x = u; } chunks.push(x); len += x.length; }
    var n = P.pages.length, firstImg = 6 + 2 * n, objN = firstImg + P.imgs.length;
    function obj(i, body) { offs[i] = len; put(i + ' 0 obj\n'); if (typeof body === 'function') body(); else put(body); put('\nendobj\n'); }
    put('%PDF-1.4\n%\xe2\xe3\xcf\xd3\n');
    var kids = [], xo = P.imgs.map(function (im, k) { return '/Im' + k + ' ' + (firstImg + k) + ' 0 R'; }).join(' ');
    for (var i = 0; i < n; i++) kids.push((6 + 2 * i) + ' 0 R');
    obj(1, '<< /Type /Catalog /Pages 2 0 R >>');
    obj(2, '<< /Type /Pages /Kids [' + kids.join(' ') + '] /Count ' + n + ' >>');
    obj(3, '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>');
    obj(4, '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>');
    obj(5, '<< /Title ' + pdfStr(ansi(title || 'Report')) + ' /Producer (Workshop system) >>');
    P.pages.forEach(function (ops, i) {
      var s = ops.join('\n');
      obj(6 + 2 * i, '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ' + PW + ' ' + PH + '] /Resources << /Font << /F1 3 0 R /F2 4 0 R >>' + (xo ? ' /XObject << ' + xo + ' >>' : '') + ' >> /Contents ' + (7 + 2 * i) + ' 0 R >>');
      obj(7 + 2 * i, '<< /Length ' + s.length + ' >>\nstream\n' + s + '\nendstream');
    });
    P.imgs.forEach(function (im, k) {
      obj(firstImg + k, function () { put('<< /Type /XObject /Subtype /Image /Width ' + im.pw + ' /Height ' + im.ph + ' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ' + im.bytes.length + ' >>\nstream\n'); put(im.bytes); put('\nendstream'); });
    });
    var xref = len;
    put('xref\n0 ' + objN + '\n0000000000 65535 f \n');
    for (var j = 1; j < objN; j++) put(String(offs[j]).padStart(10, '0') + ' 00000 n \n');
    put('trailer\n<< /Size ' + objN + ' /Root 1 0 R /Info 5 0 R >>\nstartxref\n' + xref + '\n%%EOF\n');
    var out = new Uint8Array(len), at = 0; chunks.forEach(function (c) { out.set(c, at); at += c.length; });
    return out;
  }
  function b64(bytes) { var s = ''; for (var i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000)); return btoa(s); }
  WS.pdfB64 = b64;

  WS.pdfFromEl = function (el, opts) {
    opts = opts || {};
    var imgs = [].slice.call(el.querySelectorAll('img')).filter(shown), IM = new Map();
    return Promise.all(imgs.map(function (im) { return jpegOf(im).then(function (j) { if (j) IM.set(im, j); }); })).then(function () {
      var pieces = Layout(el, IM), P = Pages(), y = 0, head = opts.title ? ansi(opts.title) : '';
      function page() {
        P.add(); y = TOP;
        if (head) { P.text(head, 0, y + 12, 13, true, [0.07, 0.09, 0.15]); y += 20; P.line(0, y, CW, y, [0.07, 0.09, 0.15], 1.2); y += 10; }
      }
      page();
      pieces.forEach(function (p) {
        if (y + p.h > PH - BOT && y > TOP + 40) { if (p.gap) return; page(); }
        if (p.gap && y <= TOP + 40) return;
        p.draw(P, y); y += p.h;
      });
      var n = P.pages.length, foot = ansi(opts.foot || '');
      P.pages.forEach(function (ops, i) {
        var t = 'Page ' + (i + 1) + ' of ' + n, s = 'BT /F1 7.5 Tf 0.42 0.45 0.5 rg ';
        ops.push(s + M.toFixed(2) + ' 22 Td ' + pdfStr(foot) + ' Tj ET');
        ops.push(s + (PW - M - tw(t, 7.5, false)).toFixed(2) + ' 22 Td ' + pdfStr(t) + ' Tj ET');
      });
      var bytes = file(P, opts.title);
      return { bytes: bytes, b64: b64(bytes), pages: n, name: opts.name || 'report.pdf' };
    });
  };
})();
