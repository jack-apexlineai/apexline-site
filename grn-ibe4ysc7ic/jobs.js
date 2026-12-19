/* GRN Personal HQ: job cards and Achievements (flag 'jobcards'), from George's voice note of 18 Dec.
   Any Projects item opens as a job card: before and after photos, next steps, materials to order, people to speak to,
   references and notes. It stays open until he marks it complete; nothing closes it by date.
   Completed jobs show in Achievements by year and month, before and after side by side.
   Photos are private: his own storage, owner only, shrunk on the phone before upload.
   19 Dec (his garage voice note): at the top "Now" and "The goal" side by side (one photo each, the goal is a target
   picture, not the after photo), then what to order and what to do, then numbered phases he can tick and reorder.
   Cards with no phases or goal picture still show as before. */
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
G.dropPhotos = function (items) {
  var paths = []; items.forEach(function (it) { (it.data.photos || []).forEach(function (p) { paths.push(p.path); }); });
  return Promise.all(paths.map(function (p) { return G.storage('DELETE', 'object/vault/' + p).catch(function () {}); }));
};
function fillPhotos(root) {
  var miss = function (im) { var s = document.createElement('span'); s.className = 'ach-none'; s.textContent = 'Photo not loading'; im.replaceWith(s); };
  $$('img[data-ph]', root).forEach(function (im) { im.onerror = function () { miss(im); }; photoUrl(im.dataset.ph).then(function (u) { im.src = u; }).catch(function () { miss(im); }); });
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
    (p ? '<button class="jc-hp" data-pv="' + esc(p.path) + '" aria-label="Open ' + label + ' photo"><img data-ph="' + esc(p.path) + '" alt="' + label + '"></button>' + pick('btn ghost sm jc-hch', 'Change')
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

/* ---------- uploads ---------- */
// one = a single photo for that slot (Now, The goal): the new one replaces the old, and the old file goes after the save.
function upload(it, files, kind, one) {
  if (!files.length) return;
  if (files.some(function (f) { return f.size > MAX_RAW; })) return G.toast('A photo is over 20 MB. Try a smaller one.');
  if (one) files = files.slice(0, 1);
  G.toast('Saving ' + files.length + ' photo' + (files.length === 1 ? '' : 's') + '...');
  var added = [];
  var keep = function (msg) {
    var cur = byId(it.id), all = cur.data.photos || [], old = one ? all.filter(function (p) { return p.kind === kind; }) : [];
    return save(cur, { photos: all.filter(function (p) { return old.indexOf(p) < 0; }).concat(added) }, msg).then(function () {
      return Promise.all(old.map(function (p) { return G.storage('DELETE', 'object/vault/' + p.path).catch(function () {}); }));
    });
  };
  files.reduce(function (pr, f) { return pr.then(function () { return shrink(f).then(function (b) { var path = 'jobs/' + it.id + '/' + uid('') + '.jpg'; return G.storage('POST', 'object/vault/' + path, b, b.type || 'image/jpeg').then(function () { added.push({ path: path, kind: kind, at: new Date().toISOString(), size: b.size }); }); }); }); }, Promise.resolve())
    .then(function () { return keep(added.length + ' photo' + (added.length === 1 ? '' : 's') + ' saved'); })
    .catch(function (e) { if (added.length) keep(); G.fail(e); });
}

G.jobPage = function (pg, it) {
  var d = it.data, g = byId(it.parent), done = d.st === 'Done', P = G.proj, people = d.people || [], refs = d.refs || [];
  G.head(done ? 'Done ' + short(d.done_at || G.today()) + '. In your Achievements.' : 'Stays open until you mark it complete', esc(d.t));
  pg.innerHTML = '<div class="btns" style="margin-bottom:12px"><a class="btn ghost sm" href="#projects">‹ Board</a><button class="btn ghost sm" id="jEdit">Edit</button></div>' +
    '<div class="jc-meta">' + (g ? '<span class="pg" style="--c:' + P.gColor(g, P.groups().indexOf(g)) + '">' + esc(g.data.name) + '</span>' : '') + (d.pri ? '<span class="pchip pri-' + d.pri.toLowerCase() + '">' + esc(d.pri) + '</span>' : '') + '<span class="pchip st-' + String(d.st || 'none').toLowerCase().replace(/[^a-z]/g, '') + '">' + esc(d.st || 'Open') + '</span>' + (d.date ? '<span class="pdate">' + short(d.date) + '</span>' : '') + '</div>' +
    hero(it) +
    '<div class="dash"><div class="col">' +
    tickList(it, 'materials', 'To order', 'Anything to buy. Tick each one once it is ordered.', 'Add something to order') +
    tickList(it, 'steps', 'To do', 'The jobs to get done.', 'Add a job to do') + '</div>' +
    '<div class="col">' + phasesBox(it) + '</div></div>' +
    '<div class="dash"><div class="col">' + photoBox(it, 'before', 'Before', 'Photos of the work before it starts.') +
    '<div class="box jc-box"><div class="box-h"><h2>People to speak to' + (people.length ? ' <span>' + people.length + '</span>' : '') + '</h2></div>' +
    (people.length ? '<ul class="lines">' + people.map(function (p) { return '<li><span class="grow"><b>' + esc(p.name) + '</b>' + (p.note ? '<br><span class="asof">' + esc(p.note) + '</span>' : '') + '</span>' + (p.phone ? '<a class="btn sm ghost" href="tel:' + esc(p.phone.replace(/[^\d+]/g, '')) + '">Call ' + esc(p.phone) + '</a>' : '') + '<button class="btn ghost sm" data-jp="' + p.id + '" aria-label="Remove ' + esc(p.name) + '">✕</button></li>'; }).join('') + '</ul>' : '<p class="note">Builders, suppliers, anyone you need to speak to.</p>') +
    '<form class="jc-pform" id="jPf"><input class="in" id="jPn" maxlength="60" placeholder="Name" aria-label="Name"><input class="in" id="jPp" maxlength="24" inputmode="tel" placeholder="Number" aria-label="Number"><input class="in" id="jPo" maxlength="80" placeholder="What about (optional)" aria-label="What about"><button class="btn sm">Add</button></form></div></div>' +
    '<div class="col"><div class="box jc-box"><div class="box-h"><h2>References and notes</h2></div>' + (refs.length ? '<div class="jc-list">' + refs.map(function (x) { return '<div class="jc-row"><span class="jc-ref">' + linkify(x.t) + '</span><button class="btn ghost sm" data-jr="' + x.id + '" aria-label="Remove">✕</button></div>'; }).join('') + '</div>' : '') +
    '<form class="padd" id="jRf"><input class="in" maxlength="300" placeholder="Paste a link, a reference or a note" aria-label="Reference"><button class="btn sm">Add</button></form>' +
    '<label class="fl" style="margin-top:10px"><span>Notes</span><textarea class="ta" id="jN" style="min-height:80px">' + esc(d.notes || '') + '</textarea></label><button class="btn ghost sm" id="jNs">Save notes</button></div>' +
    photoBox(it, 'after', 'After', 'Add a photo once it is done.') + '</div></div>' +
    '<div class="jc-done">' + (done ? '<button class="btn ghost" id="jOpen">Reopen this job</button>' : '<button class="btn jc-big" id="jDone">Mark complete</button><p class="note">It stays open until you tap this. Then it goes into your Achievements.</p>') + '</div>';
  fillPhotos(pg);
  $('#jEdit').addEventListener('click', function () { P.itemDrawer(it); });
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
  $$('[data-pv]', pg).forEach(function (b) { b.addEventListener('click', function () { var path = b.dataset.pv; photoUrl(path).then(function (u) {
    G.openDrawer('<img class="jc-big-ph" src="' + esc(u) + '" alt="Photo"><div class="btns"><a class="btn ghost" href="' + esc(u) + '" target="_blank" rel="noopener">Open full size</a><button class="btn bad" id="phDel">Delete photo</button></div>', function (dr) {
      $('#phDel', dr).addEventListener('click', function () { if (!confirm('Delete this photo?')) return; var cur = byId(it.id); G.storage('DELETE', 'object/vault/' + path).catch(function () {}).then(function () { return save(cur, { photos: (cur.data.photos || []).filter(function (p) { return p.path !== path; }) }, 'Photo deleted'); }).then(G.closeDrawer); });
    });
  }).catch(G.fail); }); });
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
  var pic = function (it, kind) { var f = function (k) { return (it.data.photos || []).filter(function (q) { return q.kind === k; })[0]; }, p = f(kind) || (kind === 'before' ? f('now') : null); return p ? '<img data-ph="' + esc(p.path) + '" alt="' + kind + '">' : '<span class="ach-none">No ' + kind + ' photo</span>'; };
  body.innerHTML = '<div class="ach-top"><div class="ach-count"><b class="num">' + list.length + '</b><span>' + y + ': job' + (list.length === 1 ? '' : 's') + ' done</span></div>' +
    (years.length > 1 ? '<select class="sel" id="achY" aria-label="Year">' + years.map(function (v) { return '<option' + (v === y ? ' selected' : '') + '>' + v + '</option>'; }).join('') + '</select>' : '') + '</div>' +
    (list.length ? Object.keys(months).sort().reverse().map(function (m) { return '<h3 class="ach-m">' + G.dname(m + '-01', { month: 'long', year: 'numeric' }) + ' <span>' + months[m].length + '</span></h3><div class="ach-grid">' + months[m].map(function (x) { var it = x.it, g = byId(it.parent);
      return '<a class="ach-card" href="#projects/job/' + it.id + '"><div class="ach-pics"><div><small>Before</small>' + pic(it, 'before') + '</div><div><small>After</small>' + pic(it, 'after') + '</div></div><b>' + esc(it.data.t) + '</b><span class="asof">' + (g ? esc(g.data.name) + ' · ' : '') + 'done ' + short(x.day) + '</span></a>'; }).join('') + '</div>'; }).join('')
      : '<div class="box"><div class="empty">Nothing marked complete in ' + y + ' yet. Finish a job and tap Mark complete: it lands here with its before and after photos.</div></div>');
  fillPhotos(body);
  if ($('#achY')) $('#achY').addEventListener('change', function () { aState.year = this.value; G.render(); });
};
})();
