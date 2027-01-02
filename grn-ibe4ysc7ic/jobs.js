/* GRN Personal HQ: job cards and Achievements (flag 'jobcards'), from George's voice note of 18 Dec.
   Any Projects item opens as a job card: before and after photos, next steps, materials to order, people to speak to,
   references and notes. It stays open until he marks it complete; nothing closes it by date.
   Completed jobs show in Achievements by year and month, before and after side by side.
   Photos are private: his own storage, owner only, shrunk on the phone before upload.
   19 Dec (his garage voice note): at the top "Now" and "The goal" side by side (one photo each, the goal is a target
   picture, not the after photo), then what to order and what to do, then numbered phases he can tick and reorder.
   Cards with no phases or goal picture still show as before.
   19 Dec (his garden photos, "follow projects through"): a progress timeline. Dated progress photos, each one
   optionally tagged to a phase, line up oldest to newest under the phases. Tap one for a full screen story you can
   swipe through: Now, the progress photos, then the finished result. Achievements shows the same journey.
   2 Jan (George, pk 58450): some projects need no photos. A button by Edit: "+ Add photos" on a project with none
   (the photo parts stay out of the way until he taps it), "Hide photos" when they show, "Show photos (N)" when he has hidden them.
   Saved on the project as photos_on. A project that already has photos shows them unless he hides them; hiding never deletes one. */
(function () {
'use strict';
var G = window.GRN, esc = G.esc, $ = G.$, $$ = G.$$, R = G.R, byId = G.byId, saveRec = G.saveRec;
var MAX_RAW = 20 * 1024 * 1024, EDGE = 1600;
function uid(p) { return p + Date.now().toString(36) + Math.random().toString(36).slice(2, 6); }
function short(d) { return G.dname(d, { day: 'numeric', month: 'short' }); }

/* ---------- photos ---------- */
var urls = {};
function photoUrl(path) {
  var c = urls[path]; if (c && c.at > Date.now() - 45 * 60000) return Promise.resolve(c.u);
  return G.storage('POST', 'object/sign/vault/' + path, JSON.stringify({ expiresIn: 3600 }), 'application/json').then(function (r) { return r.json(); })
    .then(function (j) { var u = G.fileUrl ? G.fileUrl(j.signedURL) : G.SB + '/storage/v1' + j.signedURL; urls[path] = { u: u, at: Date.now() }; return u; });
}
// Phone photos are large: shrink to 1600px JPEG before upload so it is quick on 4G and small in storage.
function shrink(file) {
  return new Promise(function (ok) {
    if (!/^image\//.test(file.type) || /gif|svg/.test(file.type)) return ok(file);
    var img = new Image(), u = URL.createObjectURL(file);
    img.onload = function () {
      var k = Math.min(1, EDGE / Math.max(img.naturalWidth, img.naturalHeight)), c = document.createElement('canvas');
      c.width = Math.max(1, Math.round(img.naturalWidth * k)); c.height = Math.max(1, Math.round(img.naturalHeight * k));
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(u);
      c.toBlob(function (b) { ok(b && b.size < file.size ? b : file); }, 'image/jpeg', 0.82);
    };
    img.onerror = function () { URL.revokeObjectURL(u); ok(file); };
    img.src = u;
  });
}
// 27 Dec: shared with the saved property listings (same private storage, same shrink before upload).
G.photoKit = { url: photoUrl, shrink: shrink, fill: function (root) { fillPhotos(root); }, uid: uid, MAX: MAX_RAW };
G.dropPhotos = function (items) {
  var paths = []; items.forEach(function (it) { (it.data.photos || []).forEach(function (p) { paths.push(p.path); }); });
  return Promise.all(paths.map(function (p) { return G.storage('DELETE', 'object/vault/' + p).catch(function () {}); }));
};
function fillPhotos(root) {
  var miss = function (im) { var s = document.createElement('span'); s.className = 'ach-none'; s.textContent = 'Photo not loading'; im.replaceWith(s); };
  $$('img[data-ph]', root).forEach(function (im) { im.onerror = function () { miss(im); }; photoUrl(im.dataset.ph).then(function (u) { if (im.hasAttribute('data-trim')) trimInto(im, u); else im.src = u; }).catch(function () { miss(im); }); });
}
// 29 Dec (George, Retaining wall build): a screenshot saved as The goal carries plain black or white bars round the picture,
// so the box showed a black band. Now and The goal fill their box like the photo tiles; any plain bar at the edges is cut off
// for the box only. His file is never changed, and tapping still opens the whole photo.
var trims = {};
function trimInto(im, u) {
  var k = im.dataset.ph; if (trims[k]) { im.src = trims[k]; return; }
  var src = new Image(); src.crossOrigin = 'anonymous';
  src.onload = function () {
    try {
      var W = src.naturalWidth, H = src.naturalHeight, k1 = Math.min(1, 160 / Math.max(W, H)), w = Math.max(1, Math.round(W * k1)), h = Math.max(1, Math.round(H * k1));
      var c = document.createElement('canvas'); c.width = w; c.height = h; var x = c.getContext('2d'); x.drawImage(src, 0, 0, w, h);
      var d = x.getImageData(0, 0, w, h).data;
      // a line is a plain bar when most of it is near pure black or white (a screenshot's clock and battery sit in the bar), never sky or grass
      var plain = function (a0, n, step) {
        var bk = 0, wh = 0, i, j, lo, hi;
        for (i = 0; i < n; i++) { j = (a0 + i * step) * 4; lo = Math.min(d[j], d[j + 1], d[j + 2]); hi = Math.max(d[j], d[j + 1], d[j + 2]); if (hi < 22) bk++; else if (lo > 236) wh++; }
        return Math.max(bk, wh) >= n * 0.85;
      };
      var t = 0, b = h - 1, l = 0, r = w - 1;
      while (t < b && plain(t * w, w, 1)) t++;
      while (b > t && plain(b * w, w, 1)) b--;
      while (l < r && plain(t * w + l, b - t + 1, w)) l++;
      while (r > l && plain(t * w + r, b - t + 1, w)) r--;
      var cw = r - l + 1, ch = b - t + 1;
      if (cw < w * 0.3 || ch < h * 0.3 || (cw > w * 0.94 && ch > h * 0.94)) { im.src = u; return; }
      var pad = 1, sx = (l + pad) / k1, sy = (t + pad) / k1, sw = Math.max(1, (cw - 2 * pad) / k1), sh = Math.max(1, (ch - 2 * pad) / k1);
      var o = document.createElement('canvas'), m = Math.min(1, 1400 / Math.max(sw, sh)); o.width = Math.round(sw * m); o.height = Math.round(sh * m);
      o.getContext('2d').drawImage(src, sx, sy, sw, sh, 0, 0, o.width, o.height);
      o.toBlob(function (bl) { if (!bl) { im.src = u; return; } trims[k] = URL.createObjectURL(bl); im.dataset.trimmed = '1'; im.src = trims[k]; }, 'image/jpeg', 0.9);
    } catch (e) { im.src = u; }
  };
  src.onerror = function () { im.src = u; };
  src.src = u;
}

/* ---------- the job card ---------- */
function save(it, patch, msg) {
  var d = Object.assign({}, it.data, patch);
  return saveRec('ptask', d, { id: it.id, parent: it.parent }).then(function () { if (msg) G.toast(msg); G.render(); }).catch(G.fail);
}
function tickList(it, key, label, empty, ph) {
  var l = it.data[key] || [], done = l.filter(function (x) { return x.done; }).length;
  return '<div class="box jc-box"><div class="box-h"><h2>' + label + (l.length ? ' <span>' + done + ' / ' + l.length + '</span>' : '') + '</h2></div>' +
    (l.length ? '<div class="jc-list">' + l.map(function (x) { return '<div class="jc-row"><button class="dy-t' + (x.done ? ' on' : '') + '" data-jt="' + key + '|' + x.id + '" aria-pressed="' + (x.done ? 'true' : 'false') + '"><i aria-hidden="true"></i><span>' + linkify(x.t) + '</span></button><button class="btn ghost sm" data-jx="' + key + '|' + x.id + '" aria-label="Remove ' + esc(x.t) + '">✕</button></div>'; }).join('') + '</div>' : '<p class="note">' + empty + '</p>') +
    '<form class="padd" data-ja="' + key + '"><input class="in" maxlength="160" placeholder="' + ph + '" aria-label="' + ph + '"><button class="btn sm">Add</button></form></div>';
}
function linkify(t) { return esc(t).replace(/(https?:\/\/[^\s<]+)/g, '<a href="$1" target="_blank" rel="noopener">$1</a>'); }
function photoBox(it, kind, label, hint) {
  var ps = (it.data.photos || []).filter(function (p) { return p.kind === kind; });
  return '<div class="box jc-box"><div class="box-h"><h2>' + label + ' <span>' + ps.length + '</span></h2></div>' +
    (ps.length ? '<div class="jc-photos">' + ps.map(function (p) { return '<button class="jc-ph" data-pv="' + esc(p.path) + '" aria-label="Open photo"><img data-ph="' + esc(p.path) + '" alt="' + label + ' photo"><small>' + short(p.at.slice(0, 10)) + '</small></button>'; }).join('') + '</div>' : '<p class="note">' + hint + '</p>') +
    '<label class="btn ghost jc-up"><input type="file" accept="image/*" multiple data-up="' + kind + '" hidden>+ Add ' + label.toLowerCase() + ' photo</label></div>';
}
/* ---------- Now and The goal ---------- */
function heroSlot(it, kind, label, hint) {
  var p = (it.data.photos || []).filter(function (q) { return q.kind === kind; }).pop();
  var pick = function (cls, inner) { return '<label class="' + cls + '"><input type="file" accept="image/*" data-one="' + kind + '" hidden>' + inner + '</label>'; };
  return '<div class="jc-hs" data-hero="' + kind + '"><b class="jc-hl">' + label + '</b>' +
    (p ? '<button class="jc-hp jc-hfull" data-pv="' + esc(p.path) + '" aria-label="Open ' + label + ' photo"><img class="jc-him" data-ph="' + esc(p.path) + '" data-trim alt="' + label + '"></button>' + pick('btn ghost sm jc-hch', 'Change')
       : pick('jc-hp jc-hempty', '<span>+ ' + hint + '</span>')) + '</div>';
}
function hero(it) {
  return '<div class="jc-hero">' + heroSlot(it, 'now', 'Now', 'Photo of how it looks today') + heroSlot(it, 'goal', 'The goal', 'Picture of how you want it finished') + '</div>';
}

/* ---------- Phases ---------- */
// A phase with items is done when every item is ticked; a phase with no items is ticked as a whole.
function pDone(p) { var l = p.items || []; return l.length ? l.every(function (x) { return x.done; }) : !!p.done; }
function phaseStats(d) {
  var ps = d.phases || [], tot = 0, dn = 0, cur = -1;
  ps.forEach(function (p, i) {
    var l = p.items || [];
    if (l.length) { tot += l.length; dn += l.filter(function (x) { return x.done; }).length; } else { tot += 1; if (p.done) dn += 1; }
    if (cur < 0 && !pDone(p)) cur = i;
  });
  return { n: ps.length, done: ps.filter(pDone).length, pct: tot ? Math.round(dn * 100 / tot) : 0, cur: cur };
}
G.jobPhaseStats = phaseStats;
function bar(pct, cls) { return '<div class="jc-bar' + (cls ? ' ' + cls : '') + '" role="progressbar" aria-valuenow="' + pct + '" aria-valuemin="0" aria-valuemax="100"><i style="width:' + pct + '%"></i></div>'; }
function phasesBox(it) {
  var ps = it.data.phases || [], s = phaseStats(it.data);
  return '<div class="box jc-box jc-phases"><div class="box-h"><h2>Phases' + (ps.length ? ' <span>' + s.done + ' / ' + s.n + ' done</span>' : '') + '</h2></div>' +
    (ps.length ? '<div class="jc-all">' + bar(s.pct) + '<b id="jPct">' + s.pct + '%</b><span>overall</span></div>' +
      (s.cur < 0 ? '<p class="rs-banner">Every phase done. Tap Mark complete when you are happy with it.</p>' : '')
      : '<p class="note">Break the job into phases, in the order you will do them. Each phase gets its own list to tick off.</p>') +
    ps.map(function (p, i) {
      var l = p.items || [], dn = l.filter(function (x) { return x.done; }).length, ok = pDone(p), n = i + 1;
      return '<div class="jc-pz' + (ok ? ' done' : '') + (i === s.cur ? ' cur' : '') + '" data-phase="' + p.id + '">' +
        '<div class="jc-pz-h"><button class="jc-pz-tick' + (ok ? ' on' : '') + '" data-pk="' + p.id + '" aria-pressed="' + ok + '" aria-label="Phase ' + n + ' ' + (ok ? 'done, tap to undo' : 'tap when done') + '"><i aria-hidden="true"></i></button>' +
        '<div class="grow"><small>Phase ' + n + (ok ? ' · done' : i === s.cur ? ' · now' : '') + '</small><b>' + esc(p.t) + '</b></div>' +
        '<button class="btn ghost sm jc-mv" data-pu="' + p.id + '" aria-label="Move phase ' + n + ' up"' + (i ? '' : ' disabled') + '>↑</button>' +
        '<button class="btn ghost sm jc-mv" data-pd="' + p.id + '" aria-label="Move phase ' + n + ' down"' + (i < ps.length - 1 ? '' : ' disabled') + '>↓</button>' +
        '<button class="btn ghost sm" data-pe="' + p.id + '" aria-label="Rename or remove phase ' + n + '">Edit</button></div>' +
        (l.length ? bar(Math.round(dn * 100 / l.length), 'sm') + '<div class="jc-list">' + l.map(function (x) { return '<div class="jc-row"><button class="dy-t' + (x.done ? ' on' : '') + '" data-pi="' + p.id + '|' + x.id + '" aria-pressed="' + (x.done ? 'true' : 'false') + '"><i aria-hidden="true"></i><span>' + linkify(x.t) + '</span></button><button class="btn ghost sm" data-pix="' + p.id + '|' + x.id + '" aria-label="Remove ' + esc(x.t) + '">✕</button></div>'; }).join('') + '</div>' : '') +
        (function () { var pl = progList(it.data), k = -1, c = 0; pl.forEach(function (q, j) { if (q.phase === p.id) { c++; if (k < 0) k = j; } });
          return c ? '<button class="btn ghost sm jc-pzph" data-story="' + (storyOffset(it) + k) + '">See ' + c + ' photo' + (c === 1 ? '' : 's') + '</button>' : ''; })() +
        '<form class="padd" data-pa="' + p.id + '"><input class="in" maxlength="160" placeholder="Add to phase ' + n + '" aria-label="Add to phase ' + n + '"><button class="btn sm">Add</button></form></div>';
    }).join('') +
    '<form class="padd" id="jPhA"><input class="in" maxlength="80" placeholder="Name the next phase" aria-label="New phase"><button class="btn sm">Add phase</button></form></div>';
}
// Every phase change reads the latest record first, so two quick taps never undo each other.
function setPhases(it, fn, msg) {
  var cur = byId(it.id), ps = (cur.data.phases || []).map(function (p) { return Object.assign({}, p, { items: (p.items || []).slice() }); });
  return save(cur, { phases: fn(ps) }, msg);
}
function wirePhases(pg, it) {
  var find = function (ps, id) { for (var i = 0; i < ps.length; i++) if (ps[i].id === id) return i; return -1; };
  $('#jPhA').addEventListener('submit', function (e) { e.preventDefault(); var v = $('input', this).value.trim(); if (!v) return;
    setPhases(it, function (ps) { return ps.concat([{ id: uid('f'), t: v, items: [] }]); }, 'Phase added').then(function () { var n = $('#jPhA input'); if (n) n.focus(); }); });
  $$('[data-pa]', pg).forEach(function (f) { f.addEventListener('submit', function (e) { e.preventDefault(); var v = $('input', f).value.trim(), pid = f.dataset.pa; if (!v) return;
    setPhases(it, function (ps) { var i = find(ps, pid); if (i >= 0) ps[i].items.push({ id: uid('i'), t: v, done: false }); return ps; }).then(function () { var n = $('[data-pa="' + pid + '"] input'); if (n) n.focus(); }); }); });
  $$('[data-pi]', pg).forEach(function (b) { b.addEventListener('click', function () { var k = b.dataset.pi.split('|');
    setPhases(it, function (ps) { var i = find(ps, k[0]); if (i >= 0) ps[i].items = ps[i].items.map(function (x) { return x.id === k[1] ? Object.assign({}, x, { done: !x.done }) : x; }); return ps; }); }); });
  $$('[data-pix]', pg).forEach(function (b) { b.addEventListener('click', function () { var k = b.dataset.pix.split('|');
    setPhases(it, function (ps) { var i = find(ps, k[0]); if (i >= 0) ps[i].items = ps[i].items.filter(function (x) { return x.id !== k[1]; }); return ps; }); }); });
  $$('[data-pk]', pg).forEach(function (b) { b.addEventListener('click', function () { var pid = b.dataset.pk;
    setPhases(it, function (ps) { var i = find(ps, pid); if (i < 0) return ps; var p = ps[i], to = !pDone(p);
      if (p.items.length) p.items = p.items.map(function (x) { return Object.assign({}, x, { done: to }); }); p.done = to; return ps; }, null); }); });
  var move = function (pid, by) { setPhases(it, function (ps) { var i = find(ps, pid), j = i + by; if (i < 0 || j < 0 || j >= ps.length) return ps; var t = ps[i]; ps[i] = ps[j]; ps[j] = t; return ps; }); };
  $$('[data-pu]', pg).forEach(function (b) { b.addEventListener('click', function () { move(b.dataset.pu, -1); }); });
  $$('[data-pd]', pg).forEach(function (b) { b.addEventListener('click', function () { move(b.dataset.pd, 1); }); });
  $$('[data-pe]', pg).forEach(function (b) { b.addEventListener('click', function () {
    var pid = b.dataset.pe, ps = byId(it.id).data.phases || [], i = find(ps, pid); if (i < 0) return; var p = ps[i];
    G.openDrawer('<h2 style="margin:0 0 12px">Phase ' + (i + 1) + '</h2><label class="fl"><span>Name</span><input class="in" id="pzN" maxlength="80" value="' + esc(p.t) + '"></label>' +
      '<div class="btns"><button class="btn" id="pzS">Save</button><button class="btn bad" id="pzD">Remove phase</button></div>' +
      ((p.items || []).length ? '<p class="note">Removing it also removes its ' + p.items.length + ' item' + (p.items.length === 1 ? '' : 's') + '.</p>' : ''), function (dr) {
      $('#pzS', dr).addEventListener('click', function () { var v = $('#pzN', dr).value.trim(); if (!v) return G.toast('Give the phase a name');
        setPhases(it, function (all) { var k = find(all, pid); if (k >= 0) all[k].t = v; return all; }, 'Saved').then(G.closeDrawer); });
      $('#pzD', dr).addEventListener('click', function () { if (!confirm('Remove phase ' + (i + 1) + ', ' + p.t + '?')) return;
        setPhases(it, function (all) { return all.filter(function (x) { return x.id !== pid; }); }, 'Phase removed').then(G.closeDrawer); });
    });
  }); });
}

/* ---------- Progress timeline ---------- */
// Progress photos carry the day they were taken (he can back-date old ones) and, if he picks one, a phase id.
function pday(p) { return p.day || p.at.slice(0, 10); }
function progList(d) { return (d.photos || []).filter(function (p) { return p.kind === 'progress'; }).sort(function (a, b) { var x = pday(a) + a.at, y = pday(b) + b.at; return x < y ? -1 : x > y ? 1 : 0; }); }
function phaseLabel(d, pid) { var ps = d.phases || []; for (var i = 0; i < ps.length; i++) if (ps[i].id === pid) return 'Phase ' + (i + 1) + ' · ' + ps[i].t; return ''; }
function phaseSelect(d, id, sel) {
  var ps = d.phases || []; if (!ps.length) return '';
  return '<label class="fl"><span>Phase</span><select class="sel" id="' + id + '"><option value="">No phase</option>' + ps.map(function (p, i) { return '<option value="' + esc(p.id) + '"' + (p.id === sel ? ' selected' : '') + '>Phase ' + (i + 1) + ' · ' + esc(p.t) + '</option>'; }).join('') + '</select></label>';
}
function progBox(it) {
  var d = it.data, l = progList(d), off = storyOffset(it), st = phaseStats(d), cur = st.cur >= 0 ? (d.phases || [])[st.cur].id : '';
  return '<div class="box jc-box jc-prog"><div class="box-h"><h2>Progress <span>' + l.length + '</span></h2>' + (l.length ? '<button class="btn ghost sm" id="jStory">▶ Watch it come together</button>' : '') + '</div>' +
    (l.length ? '<div class="jc-strip">' + l.map(function (p, i) { var ph = phaseLabel(d, p.phase);
      return '<button class="jc-st" data-story="' + (off + i) + '" aria-label="Progress photo ' + (i + 1) + ', ' + short(pday(p)) + '"><span><img data-ph="' + esc(p.path) + '" alt=""><i>' + (i + 1) + '</i></span><small>' + short(pday(p)) + '</small>' + (ph ? '<em>' + esc(ph) + '</em>' : '') + '</button>'; }).join('') + '</div>'
      : '<p class="note">Add a photo every time it moves on. They line up oldest to newest, so you can watch the job go from start to finish.</p>') +
    '<div class="jc-padd"><label class="fl"><span>Day taken</span><input type="date" class="in" id="jPgD" value="' + G.today() + '" max="' + G.today() + '"></label>' + phaseSelect(d, 'jPgP', cur) +
    '<label class="btn jc-up"><input type="file" accept="image/*" multiple data-prog hidden>+ Add progress photos</label></div></div>';
}
// The story: Now, then every progress photo oldest first, then the after photos. A finished job with no after
// photo ends on its last progress photo, labelled Finished.
function starts(it) { var ph = it.data.photos || [], now = ph.filter(function (q) { return q.kind === 'now'; }).pop(); return now ? [now] : ph.filter(function (q) { return q.kind === 'before'; }); }
function storyOffset(it) { return starts(it).length; }
function slides(it) {
  var d = it.data, ph = d.photos || [], s = [];
  starts(it).forEach(function (p) { s.push(p.kind === 'now' ? { p: p, lab: 'Now', sub: 'How it looked at the start' } : { p: p, lab: 'Before', sub: short(p.at.slice(0, 10)) }); });
  progList(d).forEach(function (p) { s.push({ p: p, lab: G.dname(pday(p), { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' }), sub: phaseLabel(d, p.phase), prog: true }); });
  var aft = ph.filter(function (q) { return q.kind === 'after'; });
  aft.forEach(function (p) { s.push({ p: p, lab: 'Finished', sub: short(p.at.slice(0, 10)) }); });
  if (!aft.length && d.st === 'Done' && s.length > 1 && s[s.length - 1].prog) { var z = s[s.length - 1]; z.sub = z.lab + (z.sub ? ' · ' + z.sub : ''); z.lab = 'Finished'; }
  return s;
}
// 27 Dec: the same full screen viewer shows a saved property listing's photos (custom slides, title from the listing).
G.jobStory = function (it, at, custom) {
  var s = custom || slides(it); if (!s.length) return;
  var i = Math.max(0, Math.min(at || 0, s.length - 1)), old = $('#jcStory'); if (old) old.remove();
  var el = document.createElement('div'); el.id = 'jcStory'; el.className = 'jc-story'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-label', 'Project story');
  var many = s.length > 20;
  el.innerHTML = '<div class="jc-sbar">' + (many ? '<i class="all"><u></u></i>' : s.map(function () { return '<i></i>'; }).join('')) + '</div>' +
    '<div class="jc-stop"><b>' + esc(it.data.t || it.data.title || '') + '</b><button class="jc-sx" aria-label="Close">×</button></div>' +
    '<div class="jc-sview"><img alt=""><span class="ach-none" hidden>Photo not loading</span><button class="jc-snav prev" aria-label="Previous photo">‹</button><button class="jc-snav next" aria-label="Next photo">›</button></div>' +
    '<div class="jc-scap"><b></b><span></span><small></small><button class="btn ghost sm" data-sedit hidden>Change day or phase</button><button class="btn bad sm" data-sdel hidden>Delete photo</button></div>';
  document.body.appendChild(el);
  var img = $('img', el), miss = $('.jc-sview .ach-none', el), prevFocus = document.activeElement;
  var show = function (n) {
    i = Math.max(0, Math.min(n, s.length - 1)); var c = s[i];
    if (many) $('.jc-sbar u', el).style.width = Math.round((i + 1) * 100 / s.length) + '%'; else $$('.jc-sbar i', el).forEach(function (b, k) { b.className = k <= i ? 'on' : ''; });
    $('.jc-scap b', el).textContent = c.lab; $('.jc-scap span', el).textContent = c.sub || ''; $('.jc-scap small', el).textContent = (i + 1) + ' of ' + s.length;
    $('.prev', el).disabled = i === 0; $('.next', el).disabled = i === s.length - 1; $('[data-sedit]', el).hidden = !c.prog; $('[data-sdel]', el).hidden = !c.del;
    img.hidden = false; miss.hidden = true; img.removeAttribute('src'); img.alt = c.lab;
    photoUrl(c.p.path).then(function (u) { if (s[i] === c) img.src = u; }).catch(function () { img.hidden = true; miss.hidden = false; });
    [i - 1, i + 1].forEach(function (k) { if (s[k]) photoUrl(s[k].p.path).then(function (u) { new Image().src = u; }).catch(function () {}); });
  };
  img.onerror = function () { img.hidden = true; miss.hidden = false; };
  var app = $('#app'), done = false;
  var close = function () { if (done) return; done = true; document.removeEventListener('keydown', key); window.removeEventListener('popstate', close); window.removeEventListener('hashchange', close);
    el.remove(); document.documentElement.classList.remove('jc-lock'); if (app) app.inert = false; if (prevFocus && prevFocus.focus) prevFocus.focus(); };
  var shut = function () { if (history.state && history.state.jcStory) history.back(); else close(); };
  history.pushState({ jcStory: 1 }, '', location.href);
  window.addEventListener('popstate', close); window.addEventListener('hashchange', close);
  document.documentElement.classList.add('jc-lock'); if (app) app.inert = true;
  var key = function (e) { if (e.key === 'Escape') shut(); else if (e.key === 'ArrowRight') show(i + 1); else if (e.key === 'ArrowLeft') show(i - 1); };
  document.addEventListener('keydown', key);
  $('.jc-sx', el).addEventListener('click', shut);
  $('.prev', el).addEventListener('click', function () { show(i - 1); });
  $('.next', el).addEventListener('click', function () { show(i + 1); });
  var x0 = null, y0 = null, v = $('.jc-sview', el);
  v.addEventListener('touchstart', function (e) { if (e.touches.length > 1) { x0 = null; return; } var t = e.touches[0]; x0 = t.clientX; y0 = t.clientY; }, { passive: true });
  v.addEventListener('touchend', function (e) { if (x0 === null) return; var t = e.changedTouches[0], dx = t.clientX - x0, dy = t.clientY - y0; x0 = null;
    if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy)) show(i + (dx < 0 ? 1 : -1)); else if (dy > 90 && Math.abs(dy) > Math.abs(dx)) shut(); });
  $('[data-sedit]', el).addEventListener('click', function () { var p = s[i].p; shut(); progEdit(byId(it.id), p.path); });
  $('[data-sdel]', el).addEventListener('click', function () { var c = s[i]; if (c.del && confirm('Delete this photo?')) { shut(); c.del(c.p.path); } });
  show(i); $('.jc-sx', el).focus();
};
function okDay(v) { return /^\d{4}-\d{2}-\d{2}$/.test(v) ? (v > G.today() ? G.today() : v) : null; }
function progEdit(it, path) {
  var d = it.data, p = (d.photos || []).filter(function (q) { return q.path === path; })[0]; if (!p) return;
  G.openDrawer('<h3>Progress photo</h3><img class="jc-big-ph" data-ph="' + esc(path) + '" alt="Progress photo">' +
    '<label class="fl"><span>Day taken</span><input type="date" class="in" id="pgD" value="' + esc(pday(p)) + '" max="' + G.today() + '"></label>' + phaseSelect(d, 'pgP', p.phase || '') +
    '<div class="btns"><button class="btn" id="pgS">Save</button><button class="btn bad" id="pgX">Delete photo</button></div>', function (dr) {
    fillPhotos(dr);
    $('#pgS', dr).addEventListener('click', function () { var day = okDay($('#pgD', dr).value); if (!day) return G.toast('Pick the day it was taken');
      var cur = byId(it.id), sel = $('#pgP', dr);
      save(cur, { photos: (cur.data.photos || []).map(function (q) { return q.path === path ? Object.assign({}, q, { day: day, phase: sel && sel.value || null }) : q; }) }, 'Saved').then(G.closeDrawer); });
    $('#pgX', dr).addEventListener('click', function () { if (!confirm('Delete this progress photo?')) return; var cur = byId(it.id);
      G.storage('DELETE', 'object/vault/' + path).catch(function () {}).then(function () { return save(cur, { photos: (cur.data.photos || []).filter(function (q) { return q.path !== path; }) }, 'Photo deleted'); }).then(G.closeDrawer); });
  });
}

/* ---------- uploads ---------- */
// one = a single photo for that slot (Now, The goal): the new one replaces the old, and the old file goes after the save.
function upload(it, files, kind, one, extra) {
  if (!files.length) return;
  if (files.some(function (f) { return f.size > MAX_RAW; })) return G.toast('A photo is over 20 MB. Try a smaller one.');
  if (one) files = files.slice(0, 1);
  G.toast('Saving ' + files.length + ' photo' + (files.length === 1 ? '' : 's') + '...');
  var added = [];
  var keep = function (msg) {
    var cur = byId(it.id), all = cur.data.photos || [], old = one ? all.filter(function (p) { return p.kind === kind; }) : [];
    // Adding a photo means photos are wanted here, so the photo parts stay even if he later deletes every one.
    return save(cur, { photos: all.filter(function (p) { return old.indexOf(p) < 0; }).concat(added), photos_on: added.length ? true : cur.data.photos_on }, msg).then(function () {
      return Promise.all(old.map(function (p) { return G.storage('DELETE', 'object/vault/' + p.path).catch(function () {}); }));
    });
  };
  files.reduce(function (pr, f) { return pr.then(function () { return shrink(f).then(function (b) { var path = 'jobs/' + it.id + '/' + uid('') + '.jpg'; return G.storage('POST', 'object/vault/' + path, b, b.type || 'image/jpeg').then(function () { added.push(Object.assign({ path: path, kind: kind, at: new Date().toISOString(), size: b.size }, extra || {})); }); }); }); }, Promise.resolve())
    .then(function () { return keep(added.length + ' photo' + (added.length === 1 ? '' : 's') + ' saved'); })
    .catch(function (e) { if (added.length) keep(); G.fail(e); });
}

// Photos on a project: his own choice if he made one, otherwise on when it already has photos.
function photosShown(d) { return d.photos_on === true || (d.photos_on !== false && (d.photos || []).length > 0); }
G.jobPhotosShown = photosShown;
G.jobPage = function (pg, it) {
  var d = it.data, g = byId(it.parent), done = d.st === 'Done', P = G.proj, people = d.people || [], refs = d.refs || [];
  var ps = photosShown(d), nPh = (d.photos || []).length;
  G.head(done ? 'Done ' + short(d.done_at || G.today()) + '. In your Achievements.' : 'Stays open until you mark it complete', esc(d.t));
  pg.innerHTML = '<div class="btns" style="margin-bottom:12px"><a class="btn ghost sm" href="#projects">‹ Board</a><button class="btn ghost sm" id="jEdit">Edit</button>' + (G.delegBtn ? G.delegBtn(it, 'sm') : '') +
    (G.isViewer && G.isViewer() ? '' : '<button class="btn ghost sm jc-phbtn" id="jPh" aria-pressed="' + ps + '">' + (ps ? 'Hide photos' : nPh ? 'Show photos (' + nPh + ')' : '+ Add photos') + '</button>') + '</div>' +
    '<div class="jc-meta">' + (g ? '<span class="pg" style="--c:' + P.gColor(g, P.groups().indexOf(g)) + '">' + esc(g.data.name) + '</span>' : '') + (d.pri ? '<span class="pchip pri-' + d.pri.toLowerCase() + '">' + esc(d.pri) + '</span>' : '') + '<span class="pchip st-' + String(d.st || 'none').toLowerCase().replace(/[^a-z]/g, '') + '">' + esc(d.st || 'Open') + '</span>' + (d.date ? '<span class="pdate">' + short(d.date) + '</span>' : '') + (G.delegChip ? G.delegChip(it) : '') + '</div>' +
    (ps ? hero(it) : '') +
    // George, 31 Dec: To do and Phases on top, then Progress, then To order, then Before and the rest.
    '<div class="dash"><div class="col">' +
    tickList(it, 'steps', 'To do', 'The jobs to get done.', 'Add a job to do') + '</div>' +
    '<div class="col">' + phasesBox(it) + '</div></div>' +
    (ps ? progBox(it) : '') +
    tickList(it, 'materials', 'To order', 'Anything to buy. Tick each one once it is ordered.', 'Add something to order') +
    '<div class="dash"><div class="col">' + (ps ? photoBox(it, 'before', 'Before', 'Photos of the work before it starts.') : '') +
    '<div class="box jc-box"><div class="box-h"><h2>People to speak to' + (people.length ? ' <span>' + people.length + '</span>' : '') + '</h2></div>' +
    (people.length ? '<ul class="lines">' + people.map(function (p) { return '<li><span class="grow"><b>' + esc(p.name) + '</b>' + (p.note ? '<br><span class="asof">' + esc(p.note) + '</span>' : '') + '</span>' + (p.phone ? '<a class="btn sm ghost" href="tel:' + esc(p.phone.replace(/[^\d+]/g, '')) + '">Call ' + esc(p.phone) + '</a>' : '') + '<button class="btn ghost sm" data-jp="' + p.id + '" aria-label="Remove ' + esc(p.name) + '">✕</button></li>'; }).join('') + '</ul>' : '<p class="note">Builders, suppliers, anyone you need to speak to.</p>') +
    '<form class="jc-pform" id="jPf"><input class="in" id="jPn" maxlength="60" placeholder="Name" aria-label="Name"><input class="in" id="jPp" maxlength="24" inputmode="tel" placeholder="Number" aria-label="Number"><input class="in" id="jPo" maxlength="80" placeholder="What about (optional)" aria-label="What about"><button class="btn sm">Add</button></form></div></div>' +
    '<div class="col"><div class="box jc-box"><div class="box-h"><h2>References and notes</h2></div>' + (refs.length ? '<div class="jc-list">' + refs.map(function (x) { return '<div class="jc-row"><span class="jc-ref">' + linkify(x.t) + '</span><button class="btn ghost sm" data-jr="' + x.id + '" aria-label="Remove">✕</button></div>'; }).join('') + '</div>' : '') +
    '<form class="padd" id="jRf"><input class="in" maxlength="300" placeholder="Paste a link, a reference or a note" aria-label="Reference"><button class="btn sm">Add</button></form>' +
    '<label class="fl" style="margin-top:10px"><span>Notes</span><textarea class="ta" id="jN" style="min-height:80px">' + esc(d.notes || '') + '</textarea></label><button class="btn ghost sm" id="jNs">Save notes</button></div>' +
    (ps ? photoBox(it, 'after', 'After', 'Add a photo once it is done.') : '') + '</div></div>' +
    '<div class="jc-done">' + (done ? '<button class="btn ghost" id="jOpen">Reopen this job</button>' : '<button class="btn jc-big" id="jDone">Mark complete</button><p class="note">It stays open until you tap this. Then it goes into your Achievements.</p>') + '</div>';
  fillPhotos(pg);
  $('#jEdit').addEventListener('click', function () { P.itemDrawer(it); });
  if ($('#jPh')) $('#jPh').addEventListener('click', function () { var b = this; if (b.disabled) return; b.disabled = true; save(byId(it.id) || it, { photos_on: !ps }, ps ? 'Photos hidden on this project. Nothing deleted.' : 'Photos on for this project'); });
  $$('[data-jt]', pg).forEach(function (b) { b.addEventListener('click', function () { var k = b.dataset.jt.split('|'), l = (it.data[k[0]] || []).map(function (x) { return x.id === k[1] ? Object.assign({}, x, { done: !x.done }) : x; }), p = {}; p[k[0]] = l; save(it, p); }); });
  $$('[data-jx]', pg).forEach(function (b) { b.addEventListener('click', function () { var k = b.dataset.jx.split('|'), p = {}; p[k[0]] = (it.data[k[0]] || []).filter(function (x) { return x.id !== k[1]; }); save(it, p); }); });
  $$('[data-ja]', pg).forEach(function (f) { f.addEventListener('submit', function (e) { e.preventDefault(); var v = $('input', f).value.trim(), k = f.dataset.ja; if (!v) return; var p = {}; p[k] = (it.data[k] || []).concat([{ id: uid(k[0]), t: v, done: false }]); save(it, p).then(function () { var n = $('[data-ja="' + k + '"] input'); if (n) n.focus(); }); }); });
  $('#jPf').addEventListener('submit', function (e) { e.preventDefault(); var n = $('#jPn').value.trim(); if (!n) return G.toast('Add a name'); save(it, { people: people.concat([{ id: uid('p'), name: n, phone: $('#jPp').value.trim(), note: $('#jPo').value.trim() }]) }, 'Added'); });
  $$('[data-jp]', pg).forEach(function (b) { b.addEventListener('click', function () { save(it, { people: people.filter(function (p) { return p.id !== b.dataset.jp; }) }); }); });
  $('#jRf').addEventListener('submit', function (e) { e.preventDefault(); var v = $('input', this).value.trim(); if (!v) return; save(it, { refs: refs.concat([{ id: uid('r'), t: v }]) }); });
  $$('[data-jr]', pg).forEach(function (b) { b.addEventListener('click', function () { save(it, { refs: refs.filter(function (x) { return x.id !== b.dataset.jr; }) }); }); });
  $('#jNs').addEventListener('click', function () { save(it, { notes: $('#jN').value.trim() || null }, 'Notes saved'); });
  if ($('#jDone')) $('#jDone').addEventListener('click', function () { save(it, { st: 'Done', done_at: G.today() }, 'Well done. It is in your Achievements.'); });
  if ($('#jOpen')) $('#jOpen').addEventListener('click', function () { save(it, { st: 'Working on it', done_at: null }, 'Open again'); });
  $$('input[data-up]', pg).forEach(function (inp) { inp.addEventListener('change', function () { upload(it, Array.prototype.slice.call(inp.files || []), inp.dataset.up, false); }); });
  $$('input[data-one]', pg).forEach(function (inp) { inp.addEventListener('change', function () { upload(it, Array.prototype.slice.call(inp.files || []), inp.dataset.one, true); }); });
  wirePhases(pg, it);
  $$('input[data-prog]', pg).forEach(function (inp) { inp.addEventListener('change', function () {
    var day = $('#jPgD').value, sel = $('#jPgP');
    upload(it, Array.prototype.slice.call(inp.files || []), 'progress', false, { day: okDay(day) || G.today(), phase: sel && sel.value || null }); }); });
  $$('[data-story]', pg).forEach(function (b) { b.addEventListener('click', function () { G.jobStory(byId(it.id), +b.dataset.story); }); });
  if ($('#jStory')) $('#jStory').addEventListener('click', function () { G.jobStory(byId(it.id), 0); });
  // 28 Dec (George, sleeper steps): a photo opened in the side panel, cropped. It now opens full screen, centred and scaled to fit,
  // in the same viewer as the project story. Now and The goal swipe between each other; other photos between their own kind.
  $$('[data-pv]', pg).forEach(function (b) { b.addEventListener('click', function () {
    var path = b.dataset.pv, cur = byId(it.id), ph = cur.data.photos || [], me = ph.filter(function (p) { return p.path === path; })[0]; if (!me) return;
    var drop = function (pth) { var c2 = byId(it.id); G.storage('DELETE','object/vault/' + pth).catch(function () {}).then(function () { return save(c2, { photos: (c2.data.photos || []).filter(function (p) { return p.path !== pth; }) }, 'Photo deleted'); }); };
    var heroK = { now: 'Now', goal: 'The goal' }, list;
    if (heroK[me.kind]) list = ['now', 'goal'].map(function (k) { return ph.filter(function (p) { return p.kind === k; }).pop(); }).filter(Boolean).map(function (p) { return { p: p, lab: heroK[p.kind], sub: p.kind === 'now' ? 'How it looks today' : 'How you want it finished', del: drop }; });
    else list = ph.filter(function (p) { return p.kind === me.kind; }).map(function (p) { return { p: p, lab: me.kind === 'after' ? 'After' : 'Before', sub: short(p.at.slice(0, 10)), del: drop }; });
    var at = 0; list.forEach(function (x, k) { if (x.p.path === path) at = k; });
    G.jobStory(cur, at, list);
  }); });
};
// A little progress on each board row: photos and steps.
G.jobMeta = function (d) {
  if (!G.on('jobcards')) return '';
  var ph = (d.photos || []).length, st = d.steps || [], m = [];
  if ((d.phases || []).length) { var s = phaseStats(d); m.push(s.cur < 0 ? 'All ' + s.n + ' phases done' : 'Phase ' + (s.cur + 1) + ' of ' + s.n + ' · ' + s.pct + '%'); }
  if (st.length) m.push(st.filter(function (x) { return x.done; }).length + '/' + st.length + ' steps');
  if (ph) m.push(ph + ' photo' + (ph === 1 ? '' : 's'));
  return m.length ? '<span class="pdate">' + m.join(' · ') + '</span>' : '';
};

/* ---------- Achievements ---------- */
var aState = { year: null };
G.achievements = function (body) {
  var all = R('ptask').filter(function (x) { return x.data.st === 'Done'; }).map(function (x) { return { it: x, day: x.data.done_at || x.updated_at.slice(0, 10) }; });
  var years = all.map(function (x) { return x.day.slice(0, 4); }).concat([G.today().slice(0, 4)]).filter(function (v, i, a) { return a.indexOf(v) === i; }).sort().reverse();
  var y = aState.year && years.indexOf(aState.year) >= 0 ? aState.year : years[0], list = all.filter(function (x) { return x.day.slice(0, 4) === y; }).sort(function (a, b) { return a.day < b.day ? 1 : -1; });
  var months = {}; list.forEach(function (x) { var m = x.day.slice(0, 7); (months[m] = months[m] || []).push(x); });
  // No before photo? The "Now" photo is how it looked before, so it stands in.
  // No after photo? The last progress photo is the finished result.
  var pic = function (it, kind) { var f = function (k) { return (it.data.photos || []).filter(function (q) { return q.kind === k; })[0]; }, pl = progList(it.data), p = f(kind) || (kind === 'before' ? f('now') : pl[pl.length - 1]); return p ? '<img data-ph="' + esc(p.path) + '" alt="' + kind + '">' : '<span class="ach-none">No ' + kind + ' photo</span>'; };
  var journey = function (it) { var pl = progList(it.data), hasAfter = (it.data.photos || []).some(function (q) { return q.kind === 'after'; }), mid = hasAfter ? pl : pl.slice(0, -1);
    return mid.length ? '<div class="ach-jr" aria-label="' + mid.length + ' progress photo' + (mid.length === 1 ? '' : 's') + '">' + mid.slice(0, 8).map(function (p) { return '<span><img data-ph="' + esc(p.path) + '" alt=""></span>'; }).join('') + (mid.length > 8 ? '<span class="more">+' + (mid.length - 8) + '</span>' : '') + '</div>' : ''; };
  body.innerHTML = '<div class="ach-top"><div class="ach-count"><b class="num">' + list.length + '</b><span>' + y + ': job' + (list.length === 1 ? '' : 's') + ' done</span></div>' +
    (years.length > 1 ? '<select class="sel" id="achY" aria-label="Year">' + years.map(function (v) { return '<option' + (v === y ? ' selected' : '') + '>' + v + '</option>'; }).join('') + '</select>' : '') + '</div>' +
    (list.length ? Object.keys(months).sort().reverse().map(function (m) { return '<h3 class="ach-m">' + G.dname(m + '-01', { month: 'long', year: 'numeric' }) + ' <span>' + months[m].length + '</span></h3><div class="ach-grid">' + months[m].map(function (x) { var it = x.it, g = byId(it.parent);
      var n = slides(it).length;
      return '<div class="ach-card"><a class="ach-link" href="#projects/job/' + it.id + '"><div class="ach-pics"><div><small>Before</small>' + pic(it, 'before') + '</div><div><small>After</small>' + pic(it, 'after') + '</div></div>' + journey(it) + '<b>' + esc(it.data.t) + '</b><span class="asof">' + (g ? esc(g.data.name) + ' · ' : '') + 'done ' + short(x.day) + '</span></a>' +
        (n > 1 ? '<button class="btn ghost sm ach-play" data-story="' + it.id + '">▶ Watch the journey · ' + n + ' photos</button>' : '') + '</div>'; }).join('') + '</div>'; }).join('')
      : '<div class="box"><div class="empty">Nothing marked complete in ' + y + ' yet. Finish a job and tap Mark complete: it lands here with its before and after photos.</div></div>');
  fillPhotos(body);
  $$('[data-story]', body).forEach(function (b) { b.addEventListener('click', function () { G.jobStory(byId(b.dataset.story), 0); }); });
  if ($('#achY')) $('#achY').addEventListener('change', function () { aState.year = this.value; G.render(); });
};
})();
