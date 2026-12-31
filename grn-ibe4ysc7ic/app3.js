/* GRN Personal HQ, part 3: projects, ventures, property, social, growth, journal, health, delegation, vault, news, reviews and alerts, trends; Today, Calendar and Settings extras. */
(function () {
'use strict';
var G = window.GRN, D = G.D, esc = G.esc, $ = G.$, $$ = G.$$, money = G.money, R = G.R, byId = G.byId, saveRec = G.saveRec, delRec = G.delRec, editRec = G.editRec, kpi = G.kpi, empty = G.empty, short = G.short, num = G.num;
var PROJECTS = ['New workshop', 'Home improvements and developments', 'Steak and jazz', 'Property', 'New ventures', 'Personal development', 'Financial planning'];
// The workspaces George named on the call: names only, made once on first sign in.
G.onLoad.push(function () {
  if (R('project').length || G.pref('seeded_projects')) return Promise.resolve();
  return G.post('records', PROJECTS.map(function (n, i) { return { kind: 'project', data: { name: n, status: 'Active', sort: i } }; })).then(function (rs) { D.rec = D.rec.concat(rs); return G.setPref('seeded_projects', true); }).catch(function (e) { console.error(e); });
});

/* ================= PROJECTS AND VENTURES (5, 14) ================= */
var projSpec = [{ k: 'name', l: 'Name', req: true, max: 80 }, { k: 'objective', l: 'Objective', t: 'textarea', h: 70, ph: 'What does done look like?' }, { k: 'status', l: 'Status', t: 'select', o: ['Active', 'On hold', 'Done'] }];
var entSpec = [{ k: 'type', l: 'Type', t: 'select', o: ['Note', 'Link', 'Decision', 'Document', 'Cost', 'Location'], half: 1 }, { k: 'title', l: 'Title', req: true, max: 120, half: 1 }, { k: 'url', l: 'Link (optional)', ph: 'https://' }, { k: 'amount', l: 'Cost (optional)', t: 'money', min: 0 }, { k: 'body', l: 'Details', t: 'textarea', h: 110 }];
var STAGES = ['Idea', 'Researching', 'Numbers', 'Go', 'Parked'];
var ventSpec = [{ k: 'name', l: 'Venture', req: true, max: 80 }, { k: 'stage', l: 'Stage', t: 'select', o: STAGES, half: 1 }, { k: 'cost', l: 'Cost to start', t: 'money', min: 0, half: 1 }, { k: 'profit', l: 'Profit a year once running', t: 'money', half: 1 }, { k: 'months', l: 'Months to get running', t: 'number', min: 0, maxv: 120, half: 1 }, { k: 'risks', l: 'Risks', t: 'textarea', h: 70 }, { k: 'next', l: 'Next step', max: 160, half: 1 }, { k: 'next_date', l: 'By', t: 'date', half: 1 }];
var projState = { tab: 'work' };
// Money stays off Projects unless the ventures drop is switched on.
function entSpecNow() { return G.on('ventures') ? entSpec : entSpec.filter(function (f) { return f.k !== 'amount'; }).map(function (f) { return f.k === 'type' ? Object.assign({}, f, { o: f.o.filter(function (o) { return o !== 'Cost'; }) }) : f; }); }
function mdFor(p) {
  var ents = R('pentry', p.id).sort(function (a, b) { return a.created_at < b.created_at ? -1 : 1; });
  var md = '# ' + p.data.name + '\n\nExported from GRN Personal HQ on ' + G.today() + '\n\n**Status:** ' + (p.data.status || 'Active') + '\n\n## Objective\n\n' + (p.data.objective || 'Not set yet.') + '\n';
  var its = R('ptask', p.id);
  if (its.length) md += '\n## Items\n' + its.map(function (x) { var d = x.data; return '\n- ' + (d.st === 'Done' ? '[x] ' : '[ ] ') + d.t + [d.pri, d.st, d.date].filter(Boolean).map(function (v) { return ' (' + v + ')'; }).join(''); }).join('') + '\n';
  ['Decision', 'Note', 'Cost', 'Link', 'Document', 'Location'].forEach(function (t) {
    var l = ents.filter(function (e) { return e.data.type === t; }); if (!l.length) return;
    md += '\n## ' + t + (t === 'Cost' ? 's' : 's') + '\n';
    l.forEach(function (e) { md += '\n### ' + e.data.title + ' (' + e.created_at.slice(0, 10) + ')\n' + (e.data.amount ? '\nCost: £' + e.data.amount + '\n' : '') + (e.data.url ? '\n' + e.data.url + '\n' : '') + (e.data.body ? '\n' + e.data.body + '\n' : ''); });
  });
  var notes = D.notes.filter(function (n) { return (n.body || '').toLowerCase().indexOf(p.data.name.toLowerCase()) >= 0; });
  if (notes.length) md += '\n## Voice notes that mention it\n' + notes.map(function (n) { return '\n- ' + n.created_at.slice(0, 10) + ': ' + n.body.replace(/\n/g, ' '); }).join('');
  return md + '\n';
}
/* Board like his Monday.com (18 Dec): named groups he adds, renames and reorders; items with priority, status and date;
   HIGH PRIORITY across every group at the top and COMPLETED at the bottom. A group is a workspace, so its file and the ChatGPT export stay. */
var PRI = ['Critical', 'High', 'Medium', 'Low'], STS = ['Working on it', 'Stuck', 'Done'];
var GRIP = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="9" cy="6" r="1.6"/><circle cx="15" cy="6" r="1.6"/><circle cx="9" cy="12" r="1.6"/><circle cx="15" cy="12" r="1.6"/><circle cx="9" cy="18" r="1.6"/><circle cx="15" cy="18" r="1.6"/></svg>';
var MONDAY_GROUPS = ['Noble Commercials', 'Business Development', 'Jeff Gosling - Business Coaching', 'New Contracts', 'Personal', 'Brain dump', 'Things to buy', 'Social Media', 'Branding', 'London Environmental Group', 'Noble Truck Rental', 'ROSE COTTAGE', 'Tool box Talk', 'Workshop maintenance and upgrades'];
var GCOL = ['#E2B34A', '#3FA56B', '#C9772E', '#5B8DEF', '#A06CD5', '#D9534F', '#2BB3A3', '#E07AB0', '#8FA33A', '#F0C419', '#6C7AE0', '#D98B5F'];
var pCol = (function () { try { return JSON.parse(localStorage.getItem('grn.pcol') || '{}'); } catch (e) { return {}; } })();
if (pCol._done === undefined) pCol._done = 1;
function setCol(k, v) { pCol[k] = v ? 1 : 0; try { localStorage.setItem('grn.pcol', JSON.stringify(pCol)); } catch (e) {} }
function groups() { return R('project').sort(function (a, b) { return (a.data.sort || 0) - (b.data.sort || 0) || (a.created_at < b.created_at ? -1 : 1); }); }
function gColor(g, i) { return g.data.color || GCOL[i % GCOL.length]; }
function priRank(p) { var i = PRI.indexOf(p); return i < 0 ? 9 : i; }
/* Sort by priority (George, 27 Dec: "press the button to put them all in line to critical, high, low"). One button per group:
   Critical, High, Medium, then anything with no priority, Low last. Items with the same priority keep the order they were in.
   It saves the new order, so it stays after a reload and on his phone. Undo puts back the order from before the sort; it is offered
   only until his next change on the board (a drag, a tick, a new item, a priority or status), then the button is Sort again. */
var SORTR = { Critical: 0, High: 1, Medium: 2, Low: 4 }, lastSort = null;
function sortRank(p) { return SORTR[p] === undefined ? 3 : SORTR[p]; }
function openIn(gid) { return R('ptask', gid).filter(function (x) { return x.data.st !== 'Done'; }).sort(function (a, b) { return (a.data.sort || 0) - (b.data.sort || 0) || (a.created_at < b.created_at ? -1 : 1); }); }
function saveIds(gid, ids) { var jobs = []; ids.forEach(function (id, j) { var it = byId(id); if (it && it.data.sort !== j) jobs.push(saveRec('ptask', Object.assign({}, it.data, { sort: j }), { id: it.id, parent: gid, day: it.day })); }); return Promise.all(jobs); }
function sortGroup(gid) {
  var its = openIn(gid), before = its.map(function (x) { return x.id; });
  var after = its.map(function (x, i) { return { x: x, i: i }; }).sort(function (a, b) { return sortRank(a.x.data.pri) - sortRank(b.x.data.pri) || a.i - b.i; }).map(function (o) { return o.x.id; });
  if (after.join() === before.join()) { lastSort = null; G.toast('Already in priority order'); return G.render(); }
  return saveIds(gid, after).then(function () { lastSort = { g: gid, ids: before }; G.toast('Sorted: Critical and High at the top, Low at the bottom'); G.render(); }).catch(function (e) { G.fail(e); G.render(); });
}
function unsortGroup(gid) {
  var ls = lastSort; lastSort = null; if (!ls || ls.g !== gid) return G.render();
  var now = openIn(gid).map(function (x) { return x.id; }), ids = ls.ids.filter(function (id) { return now.indexOf(id) >= 0; }).concat(now.filter(function (id) { return ls.ids.indexOf(id) < 0; }));
  return saveIds(gid, ids).then(function () { G.toast('Order put back'); G.render(); }).catch(function (e) { G.fail(e); G.render(); });
}
function sortBtn(g, n) {
  if (n < 2) return '';
  if (lastSort && lastSort.g === g.id) return '<button class="btn ghost sm psort" data-gunsort="' + g.id + '" aria-label="Undo the sort on ' + esc(g.data.name) + '"><span>Undo<span class="psx"> sort</span></span></button>';
  return '<button class="btn ghost sm psort" data-gsort="' + g.id + '" title="Critical, High, then the rest, Low last" aria-label="Sort ' + esc(g.data.name) + ' by priority"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 6h16M4 12h11M4 18h6"/></svg><span>Sort<span class="psx"> by priority</span></span></button>';
}
function itemRow(it, opt) {
  var d = it.data, t = G.today(), late = d.date && d.date < t && d.st !== 'Done', g = opt.g ? byId(it.parent) : null;
  var sel = function (k, list, v, lbl) { return '<select class="pchip ' + k + '-' + String(v || 'none').toLowerCase().replace(/[^a-z]+/g, '') + '" data-pset="' + k + '" data-pid="' + it.id + '" aria-label="' + lbl + '"><option value="">' + lbl + '</option>' + list.map(function (o) { return '<option' + (o === v ? ' selected' : '') + '>' + o + '</option>'; }).join('') + '</select>'; };
  var tdy = d.today === t, star = d.st === 'Done' || (G.isViewer && G.isViewer()) ? '' : '<button class="ptoday' + (tdy ? ' on' : '') + '" data-ptoday="' + it.id + '" aria-pressed="' + tdy + '" title="' + (tdy ? 'Take it off Today' : 'Do it today') + '" aria-label="' + (tdy ? 'Take ' + esc(d.t) + ' off Today' : 'Put ' + esc(d.t) + ' on Today') + '">' + (tdy ? '★' : '☆') + '<span>Today</span></button>';
  return '<div class="pit' + (d.st === 'Done' ? ' done' : '') + (tdy && !opt.today ? ' istoday' : '') + '"' + (opt.drag ? ' data-dit="' + it.id + '"' : '') + '>' + (opt.drag ? '<button class="pgrip" data-grip="it" aria-label="Move ' + esc(d.t) + '. Drag, or use the up and down arrow keys" title="Hold and drag to move">' + GRIP + '</button>' : '') + '<button class="pck" data-pdone="' + it.id + '" aria-pressed="' + (d.st === 'Done' ? 'true' : 'false') + '" aria-label="' + (d.st === 'Done' ? 'Mark not done: ' : 'Mark done: ') + esc(d.t) + '"><svg viewBox="0 0 24 24"><path d="M5 12l5 5 9-11"/></svg></button>' +
    '<div class="pmain"><button class="pt" data-pit="' + it.id + '">' + esc(d.t) + '</button><div class="pmeta">' + (g ? '<span class="pg" style="--c:' + gColor(g, groups().indexOf(g)) + '">' + esc(g.data.name) + '</span>' : '') +
    sel('pri', PRI, d.pri, 'Priority') + (d.st === 'Done' ? '<span class="pchip st-done">Done' + (d.done_at ? ' ' + short(d.done_at) : '') + '</span>' : sel('st', STS, d.st, 'Status')) +
    '<span class="pdate' + (late ? ' late' : '') + '">' + (d.date ? short(d.date) : '') + '</span>' + (G.jobMeta ? G.jobMeta(d) : '') + (G.delegChip ? G.delegChip(it) : '') + '</div></div>' + star + '</div>';
}
/* TODAY (31 Dec, George: "a section that says today, so from all of these I can click three and then three go in the top, of the
   three tasks to get done today"). Tap Today on any task and it shows at the top as well; it stays in its own group and priority,
   nothing is moved or copied. The pick is the task's own field data.today = that London date, so tomorrow TODAY starts empty and
   yesterday's unfinished picks are just tasks again (nothing lost). Ticked done here ticks the real task. Three is the aim: a
   fourth is allowed, with a nudge. */
var TODAY_AIM = 3;
function todayList(all) {
  var t = G.today();
  var open = all.filter(function (x) { return x.data.today === t && x.data.st !== 'Done'; }), done = all.filter(function (x) { return x.data.today === t && x.data.st === 'Done'; });
  var by = function (a, b) { return priRank(a.data.pri) - priRank(b.data.pri) || ((a.data.today_at || '') < (b.data.today_at || '') ? -1 : 1); };
  return { open: open.sort(by), done: done.sort(by) };
}
function todaySec(all, sec) {
  var l = todayList(all), n = l.open.length + l.done.length, over = n > TODAY_AIM;
  var chip = '<span class="ptcount' + (over ? ' over' : n === TODAY_AIM ? ' full' : '') + '" data-ptcount>' + (n ? (l.done.length ? l.done.length + ' of ' + n + ' done' : n + ' for today') : 'Pick ' + TODAY_AIM) + '</span>';
  return sec('_today', 'TODAY', '#E2B34A', l.open.concat(l.done), '<div class="pgx">' + chip + '</div>', { g: 1, today: 1, none: 'Tap <b>☆ Today</b> on any task below to put it here. Three is a good day.' }) +
    (over ? '<p class="note ptover">That is ' + n + ' for today. You said three: worth moving one to tomorrow?</p>' : '');
}
function board(body) {
  var gs = groups(), all = R('ptask'), open = all.filter(function (x) { return x.data.st !== 'Done'; });
  var hi = open.filter(function (x) { return x.data.pri === 'Critical' || x.data.pri === 'High'; }).sort(function (a, b) { return priRank(a.data.pri) - priRank(b.data.pri) || ((a.data.date || '9') < (b.data.date || '9') ? -1 : 1); });
  var done = all.filter(function (x) { return x.data.st === 'Done'; }).sort(function (a, b) { return (a.data.done_at || '') < (b.data.done_at || '') ? 1 : -1; });
  var have = gs.map(function (g) { return g.data.name.toLowerCase(); }), missing = MONDAY_GROUPS.filter(function (n) { return have.indexOf(n.toLowerCase()) < 0; });
  var sec = function (key, title, col, items, extra, opt) {
    var shut = pCol[key];
    return '<section class="pgrp" style="--c:' + col + '"' + (opt && opt.add ? ' data-dg="' + opt.add + '"' : '') + '><div class="pgh">' + (opt && opt.add ? '<button class="pgrip" data-grip="g" aria-label="Move the group ' + opt.name + '. Drag, or use the up and down arrow keys" title="Hold and drag to move">' + GRIP + '</button>' : '') + '<button class="pgt" data-pcol="' + key + '" aria-expanded="' + (shut ? 'false' : 'true') + '"><span class="car">' + (shut ? '›' : '⌄') + '</span><b>' + title + '</b><small>' + items.length + ' item' + (items.length === 1 ? '' : 's') + '</small></button>' + (extra || '') + '</div>' +
      (shut ? '' : '<div class="pits"' + (opt && opt.add ? ' data-dl="' + opt.add + '"' : '') + '>' + items.map(function (it) { return itemRow(it, opt || {}); }).join('') + (opt && opt.add ? '<form class="padd" data-padd="' + opt.add + '"><input class="in" maxlength="140" placeholder="+ Add item" aria-label="Add an item to ' + opt.name + '"><button class="btn sm">Add</button></form>' : '') + (!items.length && !(opt && opt.add) ? '<div class="empty sm">' + (opt && opt.none) + '</div>' : '') + '</div>') + '</section>';
  };
  body.innerHTML = '<div class="btns" style="margin-bottom:14px"><button class="btn sm" id="pgAdd">+ New group</button>' + (missing.length ? '<button class="btn ghost sm" id="pgMon">Add my Monday groups (' + missing.length + ')</button>' : '') + '<button class="btn ghost sm" id="pExp">Export all for ChatGPT</button></div>' +
    (gs.length && !(G.isViewer && G.isViewer()) ? '<p class="note ptip">Hold the dots <span class="ptipg">' + GRIP + '</span> beside an item and drag it where you want it. Sort puts a group in order: Critical, High, the rest, Low last.</p>' : '') +
    todaySec(all, sec) +
    sec('_hi', 'HIGH PRIORITY', '#E5484D', hi, '', { g: 1, none: 'Nothing Critical or High right now. Set an item\'s priority and it shows here.' }) +
    gs.map(function (g, i) {
      var its = open.filter(function (x) { return x.parent === g.id; }).sort(function (a, b) { return (a.data.sort || 0) - (b.data.sort || 0) || (a.created_at < b.created_at ? -1 : 1); });
      return sec(g.id, esc(g.data.name), gColor(g, i), its, '<div class="pgx">' + sortBtn(g, its.length) + '<button class="btn ghost sm" data-gup="' + g.id + '"' + (i === 0 ? ' disabled' : '') + ' aria-label="Move ' + esc(g.data.name) + ' up">↑</button><button class="btn ghost sm" data-gdn="' + g.id + '"' + (i === gs.length - 1 ? ' disabled' : '') + ' aria-label="Move ' + esc(g.data.name) + ' down">↓</button><button class="btn ghost sm" data-gmenu="' + g.id + '" aria-label="More for ' + esc(g.data.name) + '">⋯</button></div>', { add: g.id, name: esc(g.data.name), drag: 1 });
    }).join('') +
    sec('_done', 'COMPLETED', '#3FA56B', done, '', { g: 1, none: 'Tick an item and it moves here.' }) +
    (gs.length ? '' : '<div class="box">' + empty('No groups yet. Add your own, or tap Add my Monday groups.') + '</div>');
  $('#pgAdd').addEventListener('click', function () { groupDrawer(null); });
  if ($('#pgMon')) $('#pgMon').addEventListener('click', function () { var b = gs.length; G.post('records', missing.map(function (n, i) { return { kind: 'project', data: { name: n, status: 'Active', sort: b + i } }; })).then(function (rs) { D.rec = D.rec.concat(rs); G.toast(rs.length + ' groups added. Nothing inside them yet.'); G.render(); }).catch(G.fail); });
  $('#pExp').addEventListener('click', function () { var t = G.today(); gs.forEach(function (p, i) { setTimeout(function () { G.download(p.data.name.replace(/[^a-z0-9]+/gi, '_') + '.md', mdFor(p), 'text/markdown'); }, i * 400); }); Promise.all(gs.map(function (p) { return saveRec('project', Object.assign({}, p.data, { exported: t }), { id: p.id }); })).then(function () { G.toast(gs.length + ' files exported'); G.render(); }).catch(G.fail); });
  $$('[data-pcol]', body).forEach(function (b) { b.addEventListener('click', function () { setCol(b.dataset.pcol, !pCol[b.dataset.pcol]); G.render(); }); });
  var move = function (id, by) { var l = groups(), i = l.findIndex(function (g) { return g.id === id; }), j = i + by; if (j < 0 || j >= l.length) return; var t2 = l[i]; l[i] = l[j]; l[j] = t2; Promise.all(l.map(function (g, k) { return (g.data.sort === k ? null : saveRec('project', Object.assign({}, g.data, { sort: k }), { id: g.id })); }).filter(Boolean)).then(G.render).catch(G.fail); };
  $$('[data-gup]', body).forEach(function (b) { b.addEventListener('click', function () { move(b.dataset.gup, -1); }); });
  $$('[data-gdn]', body).forEach(function (b) { b.addEventListener('click', function () { move(b.dataset.gdn, 1); }); });
  $$('[data-gsort]', body).forEach(function (b) { b.addEventListener('click', function () { b.disabled = true; sortGroup(b.dataset.gsort); }); });
  $$('[data-gunsort]', body).forEach(function (b) { b.addEventListener('click', function () { b.disabled = true; unsortGroup(b.dataset.gunsort); }); });
  $$('[data-gmenu]', body).forEach(function (b) { b.addEventListener('click', function () { groupDrawer(byId(b.dataset.gmenu)); }); });
  $$('[data-padd]', body).forEach(function (f) { f.addEventListener('submit', function (e) { e.preventDefault(); lastSort = null; var inp = $('input', f), v = inp.value.trim(); if (!v) return; var n = R('ptask', f.dataset.padd).length; saveRec('ptask', { t: v, pri: null, st: null, date: null, sort: n }, { parent: f.dataset.padd }).then(function () { G.render(); var again = $('[data-padd="' + f.dataset.padd + '"] input'); if (again) again.focus(); }).catch(G.fail); }); });
  $$('[data-pset]', body).forEach(function (s) { s.addEventListener('change', function () { lastSort = null; var it = byId(s.dataset.pid), p = {}; p[s.dataset.pset] = s.value || null; if (p.st === 'Done') p.done_at = G.today(); saveRec('ptask', Object.assign({}, it.data, p), { id: it.id, parent: it.parent }).then(function () { if (p.st === 'Done') G.toast('Moved to Completed'); G.render(); }).catch(G.fail); }); });
  $$('[data-ptoday]', body).forEach(function (b) { b.addEventListener('click', function (e) {
    e.stopPropagation(); var it = byId(b.dataset.ptoday); if (!it) return; var t = G.today(), on = it.data.today !== t; b.disabled = true;
    var n = todayList(R('ptask')).open.length + todayList(R('ptask')).done.length + (on ? 1 : 0);
    saveRec('ptask', Object.assign({}, it.data, { today: on ? t : null, today_at: on ? new Date().toISOString() : null }), { id: it.id, parent: it.parent, day: it.day })
      .then(function () { G.toast(on ? (n > TODAY_AIM ? 'On Today. That makes ' + n + ': you said three' : 'On Today (' + n + ' of ' + TODAY_AIM + ')') : 'Off Today'); G.render(); }).catch(function (er) { b.disabled = false; G.fail(er); });
  }); });
  $$('[data-pdone]', body).forEach(function (b) { b.addEventListener('click', function () { lastSort = null; var it = byId(b.dataset.pdone), was = it.data.st === 'Done'; saveRec('ptask', Object.assign({}, it.data, { st: was ? null : 'Done', done_at: was ? null : G.today() }), { id: it.id, parent: it.parent }).then(function () { G.toast(was ? 'Back in ' + byId(it.parent).data.name : 'Moved to Completed'); G.render(); }).catch(G.fail); }); });
  $$('[data-pit]', body).forEach(function (b) { b.addEventListener('click', function () { if (G.on('jobcards')) location.hash = '#projects/job/' + b.dataset.pit; else itemDrawer(byId(b.dataset.pit)); }); });
  dragWire(body);
}
/* Drag and drop on the board (George, 20 Dec: "grab hold of it and move it to where I want it to fit in").
   Hold the dotted handle on a group or an item and move it. Items can go into another group, even a closed one.
   On a phone the page scrolls by itself near the top and bottom edge. Keyboard: focus a handle, arrow up or down. */
function saveOrder(body) {
  var jobs = []; lastSort = null;
  $$('[data-dg]', body).forEach(function (sec, k) {
    var g = byId(sec.dataset.dg); if (g && g.data.sort !== k) jobs.push(saveRec('project', Object.assign({}, g.data, { sort: k }), { id: g.id }));
    var list = $('[data-dl]', sec), ids = list ? $$('[data-dit]', list).map(function (el) { return el.dataset.dit; }) : [];
    // A closed group: anything dropped on it goes on the end, after what is already there.
    if (!list) { var moved = sec._drop || []; ids = R('ptask', g.id).filter(function (x) { return x.data.st !== 'Done' && moved.indexOf(x.id) < 0; }).sort(function (a, b) { return (a.data.sort || 0) - (b.data.sort || 0) || (a.created_at < b.created_at ? -1 : 1); }).map(function (x) { return x.id; }).concat(moved); }
    ids.forEach(function (id, j) { var it = byId(id); if (it && (it.data.sort !== j || it.parent !== g.id)) jobs.push(saveRec('ptask', Object.assign({}, it.data, { sort: j }), { id: it.id, parent: g.id, day: it.day })); });
  });
  return Promise.all(jobs);
}
function dragWire(body) {
  var st = null, raf = 0;
  var edge = function () { if (!st) return; var y = st.y, h = window.innerHeight, v = y < 90 ? -Math.ceil((90 - y) / 6) : y > h - 90 ? Math.ceil((y - (h - 90)) / 6) : 0; if (v) { window.scrollBy(0, v); place(); } raf = requestAnimationFrame(edge); };
  var place = function () {
    if (!st) return;
    var under = document.elementFromPoint(st.x, st.y); if (!under) return;
    $$('.pgrp.dropon', body).forEach(function (s2) { s2.classList.remove('dropon'); });
    if (st.kind === 'g') {
      var sec = under.closest('[data-dg]'); if (!sec || sec === st.el || !body.contains(sec)) return;
      var r = sec.getBoundingClientRect(); if (st.y < r.top + r.height / 2) sec.parentNode.insertBefore(st.el, sec); else sec.parentNode.insertBefore(st.el, sec.nextSibling);
      return;
    }
    var row = under.closest('[data-dit]'), gsec = under.closest('[data-dg]');
    if (row && row !== st.el && body.contains(row) && row.closest('[data-dl]')) { var rr = row.getBoundingClientRect(); row.parentNode.insertBefore(st.el, st.y < rr.top + rr.height / 2 ? row : row.nextSibling); st.into = null; return; }
    if (!gsec || !body.contains(gsec)) return;
    var list = $('[data-dl]', gsec);
    if (list) { if (st.el.parentNode !== list) list.insertBefore(st.el, $('.padd', list)); st.into = null; }
    else { gsec.classList.add('dropon'); st.into = gsec; }
  };
  var end = function (ok) {
    if (!st) return; var s0 = st; st = null; cancelAnimationFrame(raf);
    document.documentElement.classList.remove('pdragging'); s0.el.classList.remove('dragging');
    $$('.pgrp.dropon', body).forEach(function (s2) { s2.classList.remove('dropon'); });
    if (!ok) return G.render();
    if (s0.kind === 'it' && s0.into) { s0.into._drop = [s0.el.dataset.dit]; s0.el.remove(); }
    saveOrder(body).then(function (r) { if (r.length) G.toast('Moved'); G.render(); }).catch(function (e) { G.fail(e); G.render(); });
  };
  // The move and the let-go are followed on the whole window, so the drag keeps up even when the finger or mouse
  // runs ahead of the handle.
  var onMove = function (e) {
    if (!st || e.pointerId !== st.id) return; st.x = e.clientX; st.y = e.clientY;
    if (!st.moved) { if (Math.abs(st.x - st.sx) + Math.abs(st.y - st.sy) < 6) return; st.moved = true; st.el.classList.add('dragging'); if (st.kind === 'g') document.documentElement.classList.add('pdragging'); raf = requestAnimationFrame(edge); }
    e.preventDefault(); place();
  };
  var unhook = function () { window.removeEventListener('pointermove', onMove); window.removeEventListener('pointerup', onUp); window.removeEventListener('pointercancel', onCancel); };
  var onUp = function (e) { if (!st || e.pointerId !== st.id) return; unhook(); if (st.moved) end(true); else st = null; };
  var onCancel = function () { unhook(); if (st) { if (st.moved) end(false); else st = null; } };
  $$('[data-grip]', body).forEach(function (h) {
    var el = h.dataset.grip === 'g' ? h.closest('[data-dg]') : h.closest('[data-dit]');
    h.addEventListener('pointerdown', function (e) {
      if (e.button > 0 || st) return; e.preventDefault();
      st = { kind: h.dataset.grip, el: el, x: e.clientX, y: e.clientY, id: e.pointerId, moved: false, sx: e.clientX, sy: e.clientY };
      window.addEventListener('pointermove', onMove, { passive: false }); window.addEventListener('pointerup', onUp); window.addEventListener('pointercancel', onCancel);
    });
    h.addEventListener('keydown', function (e) {
      if (e.key !== 'ArrowUp' && e.key !== 'ArrowDown') return; e.preventDefault();
      var up = e.key === 'ArrowUp', sel = h.dataset.grip === 'g' ? '[data-dg]' : '[data-dit]', sibs = $$(sel, el.parentNode), i = sibs.indexOf(el), to = sibs[i + (up ? -1 : 1)];
      if (!to) return;
      el.parentNode.insertBefore(el, up ? to : to.nextSibling);
      var key = h.dataset.grip === 'g' ? el.dataset.dg : el.dataset.dit;
      saveOrder(body).then(function () { G.render(); var again = $((h.dataset.grip === 'g' ? '[data-dg="' : '[data-dit="') + key + '"] [data-grip]'); if (again) again.focus(); }).catch(G.fail);
    });
  });
}
function groupDrawer(g) {
  G.openDrawer('<h3>' + (g ? 'Group' : 'New group') + '</h3><label class="fl"><span>Name</span><input class="in" id="gN" maxlength="60" value="' + esc(g ? g.data.name : '') + '"></label><div class="btns"><button class="btn" id="gS">Save</button>' + (g ? '<a class="btn ghost" href="#projects/' + g.id + '" id="gF">Open its file</a><button class="btn bad" id="gD">Delete</button>' : '') + '</div>', function (dr) {
    $('#gN', dr).focus();
    $('#gS', dr).addEventListener('click', function () { var v = $('#gN', dr).value.trim(); if (!v) return G.toast('Give it a name'); saveRec('project', Object.assign({ status: 'Active', sort: R('project').length }, g ? g.data : {}, { name: v }), { id: g && g.id }).then(function () { G.closeDrawer(); G.toast('Saved'); G.render(); }).catch(G.fail); });
    if (g) { $('#gF', dr).addEventListener('click', G.closeDrawer); $('#gD', dr).addEventListener('click', function () { var n = R('ptask', g.id).length; if (!confirm('Delete ' + g.data.name + (n ? ' and its ' + n + ' item' + (n === 1 ? '' : 's') : '') + '? This cannot be undone.')) return; (G.dropPhotos ? G.dropPhotos(R('ptask', g.id)) : Promise.resolve()).then(function () { return delRec(g.id); }).then(function () { G.closeDrawer(); G.toast('Deleted'); G.render(); }).catch(G.fail); }); }
  });
}
function itemDrawer(it) {
  var d = it.data, opt = function (list, v, none) { return '<option value="">' + none + '</option>' + list.map(function (o) { return '<option' + (o === v ? ' selected' : '') + '>' + o + '</option>'; }).join(''); };
  G.openDrawer('<h3>Item</h3><label class="fl"><span>Item</span><input class="in" id="iT" maxlength="140" value="' + esc(d.t) + '"></label>' +
    '<div class="row2"><label class="fl"><span>Priority</span><select class="sel" id="iP">' + opt(PRI, d.pri, 'Not set') + '</select></label><label class="fl"><span>Status</span><select class="sel" id="iS">' + opt(STS, d.st, 'Not started') + '</select></label></div>' +
    '<div class="row2"><label class="fl"><span>Date</span><input class="in" type="date" id="iD" value="' + esc(d.date || '') + '"></label><label class="fl"><span>Group</span><select class="sel" id="iG">' + groups().map(function (g) { return '<option value="' + g.id + '"' + (g.id === it.parent ? ' selected' : '') + '>' + esc(g.data.name) + '</option>'; }).join('') + '</select></label></div>' +
    '<label class="fl"><span>Notes</span><textarea class="ta" id="iN" style="min-height:80px">' + esc(d.notes || '') + '</textarea></label><div class="btns"><button class="btn" id="iSv">Save</button>' + (G.delegBtn ? G.delegBtn(it) : '') + '<button class="btn bad" id="iDl">Delete</button></div>', function (dr) {
    $('#iSv', dr).addEventListener('click', function () {
      var t = $('#iT', dr).value.trim(); if (!t) return G.toast('The item needs a name');
      var st = $('#iS', dr).value || null, nd = Object.assign({}, d, { t: t, pri: $('#iP', dr).value || null, st: st, date: $('#iD', dr).value || null, notes: $('#iN', dr).value.trim() || null });
      nd.done_at = st === 'Done' ? (d.done_at || G.today()) : null;
      saveRec('ptask', nd, { id: it.id, parent: $('#iG', dr).value }).then(function () { G.closeDrawer(); G.toast('Saved'); G.render(); }).catch(G.fail);
    });
    $('#iDl', dr).addEventListener('click', function () { if (!confirm('Delete this item?' + ((it.data.photos || []).length ? ' Its photos are removed too.' : ''))) return; (G.dropPhotos ? G.dropPhotos([it]) : Promise.resolve()).then(function () { return delRec(it.id); }).then(function () { G.closeDrawer(); G.render(); }).catch(G.fail); });
  });
}
function pProjects(pg) {
  var parts = location.hash.split('/'), sub = (parts[1] || '');
  if (sub === 'job' && G.on('jobcards') && G.jobPage) { var j = byId(parts[2]); if (j) return G.jobPage(pg, j); }
  if (sub) { var p = byId(sub); if (p) return projectPage(pg, p); }
  var vent = G.on('ventures'), ach = G.on('jobcards') && G.achievements;
  if ((!vent && projState.tab === 'vent') || (!ach && projState.tab === 'ach')) projState.tab = 'work';
  var tl = [['work', 'Board']].concat(ach ? [['ach', 'Achievements']] : [], vent ? [['vent', 'Ventures']] : []);
  G.head('Groups, priorities and what is done', 'Projects');
  pg.innerHTML = (tl.length > 1 ? G.tabs('pTabs', tl, projState.tab) : '') + '<div id="pBody" style="margin-top:' + (tl.length > 1 ? 16 : 0) + 'px"></div>';
  if (tl.length > 1) G.wireTabs(pg, projState, 'tab');
  var body = $('#pBody');
  if (projState.tab === 'work') return board(body);
  if (projState.tab === 'ach') return G.achievements(body);
  {
    var vs = R('venture');
    body.innerHTML = '<div class="btns" style="margin-bottom:14px"><button class="btn sm" id="vAdd">+ Venture</button><span class="note">' + (G.on('ai') ? 'AI challenges the numbers and flags gaps.' : 'Gaps in the numbers are flagged.') + '</span></div><div class="kan">' + STAGES.map(function (st) { var l = vs.filter(function (v) { return (v.data.stage || 'Idea') === st; }); return '<div class="kcol"><h4>' + st + ' <span>' + l.length + '</span></h4>' + l.map(function (v) { var d = v.data, pay = d.cost && d.profit > 0 ? Math.round(d.cost / d.profit * 12) : null, flags = []; if (!d.risks) flags.push('No risks written'); if (!d.next) flags.push('No next step'); if (pay && pay > 36) flags.push('Pays back in ' + pay + ' months'); if (d.cost && !d.profit) flags.push('No profit figure'); return '<div class="vcard" data-v="' + v.id + '"><b>' + esc(d.name) + '</b><div class="asof">' + (d.cost ? 'Cost ' + money(d.cost) : 'Cost not set') + (d.profit ? ' · ' + money(d.profit) + ' a year' : '') + (pay ? ' · payback ' + pay + ' mo' : '') + '</div>' + (d.next ? '<div class="nx2">Next: ' + esc(d.next) + (d.next_date ? ' by ' + short(d.next_date) : '') + '</div>' : '') + flags.map(function (f) { return '<span class="chip warnc">' + f + '</span>'; }).join(' ') + '</div>'; }).join('') + '</div>'; }).join('') + '</div>';
    $('#vAdd').addEventListener('click', function () { editRec('venture', 'venture', ventSpec, null, { def: { stage: 'Idea' } }); });
    $$('[data-v]', body).forEach(function (el) { el.addEventListener('click', function () { editRec('venture', 'venture', ventSpec, byId(el.dataset.v)); }); });
  }
}
function projectPage(pg, p) {
  var ents = R('pentry', p.id).sort(function (a, b) { return a.created_at < b.created_at ? 1 : -1; });
  G.head('Group file', esc(p.data.name));
  pg.innerHTML = '<div class="btns" style="margin-bottom:14px"><a class="btn ghost sm" href="#projects">‹ Board</a><button class="btn sm" id="eAdd">+ Add</button><button class="btn ghost sm" id="pEdit">Edit</button><button class="btn ghost sm" id="pMd">Export for ChatGPT</button></div>' +
    '<div class="dash"><div class="col"><div class="box"><div class="box-h"><h2>Everything gathered <span>' + ents.length + '</span></h2></div>' + (ents.length ? ents.map(function (e) { return '<div class="nt clk" data-e="' + e.id + '"><div class="mt" style="margin:0 0 6px"><span class="chip gold">' + esc(e.data.type) + '</span><b>' + esc(e.data.title) + '</b>' + (e.data.amount && G.on('ventures') ? '<span class="chip">' + money(e.data.amount) + '</span>' : '') + '<span class="asof">' + short(e.created_at.slice(0, 10)) + '</span></div>' + (e.data.url ? '<a class="linkb" href="' + esc(/^https?:\/\//.test(e.data.url) ? e.data.url : 'https://' + e.data.url) + '" target="_blank" rel="noopener">' + esc(e.data.url).slice(0, 70) + '</a>' : '') + (e.data.body ? '<p>' + esc(e.data.body) + '</p>' : '') + '</div>'; }).join('') : empty('Add notes, links, decisions, costs and locations as you look into it.')) + '</div></div>' +
    '<div class="col"><div class="box"><div class="box-h"><h2>Objective</h2><div class="r"><span class="chip">' + esc(p.data.status || 'Active') + '</span></div></div><p class="quote" style="font-size:16px">' + (p.data.objective ? esc(p.data.objective) : 'Not set yet.') + '</p></div>' +
    (G.on('ventures') ? '<div class="box"><div class="box-h"><h2>Costs so far</h2></div><div class="big num" style="font-size:30px;font-weight:800">' + money(ents.reduce(function (s, e) { return s + (+e.data.amount || 0); }, 0)) + '</div></div>' : '') + '</div></div>';
  $('#eAdd').addEventListener('click', function () { editRec('pentry', 'item', entSpecNow(), null, { parent: p.id, def: { type: 'Note' } }); });
  $('#pEdit').addEventListener('click', function () { editRec('project', 'workspace', projSpec, p, { afterDel: function () { history.replaceState(null, '', '#projects'); } }); });
  $('#pMd').addEventListener('click', function () { G.download(p.data.name.replace(/[^a-z0-9]+/gi, '_') + '.md', mdFor(p), 'text/markdown'); saveRec('project', Object.assign({}, p.data, { exported: G.today() }), { id: p.id }).catch(G.fail); });
  $$('[data-e]', pg).forEach(function (el) { el.addEventListener('click', function (ev) { if (ev.target.closest('a')) return; editRec('pentry', 'item', entSpecNow(), byId(el.dataset.e)); }); });
}
G.proj = { groups: function () { return groups(); }, gColor: gColor, itemDrawer: function (it) { itemDrawer(it); }, PRI: PRI, STS: STS };
G.page('projects', 'Projects', '<path d="M3 7h6l2 2h10v10H3z"/>', pProjects, 'Work');

/* ================= PROPERTY (15) ================= */
var LIST_T = ['Smallholding', 'Workshop or unit', 'Land', 'House', 'Commercial', 'Other'];
var listSpec = [{ k: 'title', l: 'Listing', req: true, max: 140, ph: 'e.g. 5 acre smallholding, Cranleigh' }, { k: 'url', l: 'Link', ph: 'Rightmove or Zoopla link' }, { k: 'type', l: 'Type', t: 'select', o: LIST_T, half: 1 }, { k: 'deal', l: 'Buy or rent', t: 'select', o: ['Buy', 'Rent'], half: 1 },
  { k: 'price', l: 'Price (or rent a year)', t: 'money', req: true, min: 0, half: 1 }, { k: 'size', l: 'Size', ph: 'e.g. 5 acres, 3,000 sq ft', half: 1 }, { k: 'location', l: 'Location', half: 1 }, { k: 'status', l: 'Status', t: 'select', o: ['Saved', 'Viewing booked', 'Offer made', 'Passed'], half: 1 }, { k: 'notes', l: 'Notes', t: 'textarea', h: 80 }];
var propState = { tab: 'saved', cmp: [] };
/* Photos on a saved listing (George, 27 Dec: "on the property section, could I also be able to add a photo, please").
   One or more photos per listing, from the phone camera or library or the laptop. Shrunk to 1600px before upload, kept in his
   own private storage (vault/listings/<listing>/...), the list of photos saved on the listing itself, so they show after a reload
   and on his other devices. The first photo is the card's cover; tap it for the full screen viewer. Remove from the open listing. */
var LPH_MAX = 12;
function lphOwner() { return !(G.isViewer && G.isViewer()) && !!G.photoKit; }
function lphShow(r, at) { var d = r.data, ph = d.photos || []; if (!ph.length || !G.jobStory) return; G.jobStory(r, at || 0, ph.map(function (p, i) { return { p: p, lab: d.title, sub: 'Added ' + short(String(p.at || '').slice(0, 10)) }; })); }
function lphUpload(id, files) {
  var K = G.photoKit; files = [].slice.call(files || []);
  if (!files.length || !K) return Promise.resolve();
  if (files.some(function (f) { return f.size > K.MAX; })) { G.toast('A photo is over 20 MB. Try a smaller one.'); return Promise.resolve(); }
  var have = ((byId(id) || {}).data || {}).photos || [];
  if (have.length + files.length > LPH_MAX) { G.toast('Up to ' + LPH_MAX + ' photos a listing. Remove one first.'); return Promise.resolve(); }
  G.toast('Saving ' + files.length + ' photo' + (files.length === 1 ? '' : 's') + '...');
  var added = [];
  var keep = function () { var cur = byId(id); if (!cur || !added.length) return Promise.resolve(); return saveRec('listing', Object.assign({}, cur.data, { photos: (cur.data.photos || []).concat(added) }), { id: cur.id, day: cur.day, parent: cur.parent }); };
  return files.reduce(function (pr, f) { return pr.then(function () { return K.shrink(f).then(function (b) { var path = 'listings/' + id + '/' + K.uid('') + '.jpg'; return G.storage('POST', 'object/vault/' + path, b, b.type || 'image/jpeg').then(function () { added.push({ path: path, at: new Date().toISOString(), size: b.size }); }); }); }); }, Promise.resolve())
    .then(function () { return keep().then(function () { G.toast(added.length + ' photo' + (added.length === 1 ? '' : 's') + ' saved'); }); })
    .catch(function (e) { return keep().then(function () { G.fail(e); }); });
}
function lphRemove(id, path) {
  var cur = byId(id); if (!cur) return Promise.resolve();
  return saveRec('listing', Object.assign({}, cur.data, { photos: (cur.data.photos || []).filter(function (p) { return p.path !== path; }) }), { id: cur.id, day: cur.day, parent: cur.parent })
    .then(function () { return G.storage('DELETE', 'object/vault/' + path).catch(function () {}); }).then(function () { G.toast('Photo removed'); });
}
// The photo part of the listing drawer. An existing listing saves photos straight away; a new one keeps them until Save.
function lphWire(dr, r, pend) {
  var box = document.createElement('div'); box.className = 'lph'; var btns = $$('.btns', dr).pop(); btns.parentNode.insertBefore(box, btns);
  var paint = function () {
    var cur = r && byId(r.id), ph = cur ? (cur.data.photos || []) : [], n = ph.length + pend.length;
    box.innerHTML = '<div class="lph-h"><b>Photos</b><small>' + (n ? n : 'None yet') + '</small></div><div class="lph-grid">' +
      ph.map(function (p, i) { return '<div class="lph-it"><button type="button" class="lph-v" data-lv="' + i + '" aria-label="View photo ' + (i + 1) + '"><img data-ph="' + esc(p.path) + '" alt=""></button>' + (lphOwner() ? '<button type="button" class="lph-x" data-lx="' + esc(p.path) + '" aria-label="Remove photo ' + (i + 1) + '">×</button>' : '') + '</div>'; }).join('') +
      pend.map(function (f, i) { return '<div class="lph-it pend"><span class="lph-v"><img data-pend="' + i + '" alt=""></span><button type="button" class="lph-x" data-px="' + i + '" aria-label="Take off new photo ' + (i + 1) + '">×</button></div>'; }).join('') +
      (lphOwner() ? '<label class="lph-add"><input type="file" accept="image/*" multiple hidden><span>+</span><small>Add photo</small></label>' : '') + '</div>' +
      (lphOwner() ? '<p class="note">From your phone camera or photos, or your laptop.' + (r ? '' : ' They save with the listing.') + '</p>' : '');
    if (G.photoKit) G.photoKit.fill(box);
    $$('img[data-pend]', box).forEach(function (im) { var u = URL.createObjectURL(pend[+im.dataset.pend]); im.onload = function () { URL.revokeObjectURL(u); }; im.src = u; });
    $$('[data-lv]', box).forEach(function (b) { b.addEventListener('click', function () { lphShow(byId(r.id), +b.dataset.lv); }); });
    $$('[data-lx]', box).forEach(function (b) { b.addEventListener('click', function () { if (!confirm('Remove this photo?')) return; b.disabled = true; lphRemove(r.id, b.dataset.lx).then(paint).catch(function (e) { G.fail(e); paint(); }); }); });
    $$('[data-px]', box).forEach(function (b) { b.addEventListener('click', function () { pend.splice(+b.dataset.px, 1); paint(); }); });
    var inp = $('.lph-add input', box);
    if (inp) inp.addEventListener('change', function () { var fs = [].slice.call(inp.files || []); inp.value = '';
      if (!r) { if (pend.length + fs.length > LPH_MAX) return G.toast('Up to ' + LPH_MAX + ' photos a listing.'); [].push.apply(pend, fs); return paint(); }
      lphUpload(r.id, fs).then(paint); });
  };
  paint();
}
function pProperty(pg) {
  G.head('Saved listings, comparisons and what you can afford', 'Property');
  pg.innerHTML = G.tabs('prTabs', [['saved', 'Saved'], ['compare', 'Compare'], ['afford', 'Affordability']].concat(G.on('propfeed') ? [['feed', 'Alerts feed']] : []), propState.tab) + '<div id="prBody" style="margin-top:16px"></div>';
  G.wireTabs(pg, propState, 'tab');
  var body = $('#prBody'), ls = R('listing');
  if (propState.tab === 'saved') {
    body.innerHTML = '<div class="btns" style="margin-bottom:14px"><button class="btn sm" id="lAdd">+ Save a listing</button><span class="note">Tick up to 3 to compare.</span></div>' + (ls.length ? '<div class="grid3">' + ls.map(function (r) { var d = r.data, h = d.history || [], drop = h.length && +h[h.length - 1].price > +d.price ? +h[h.length - 1].price - +d.price : 0; var ph = d.photos || []; return '<div class="box card clk' + (ph.length ? ' lph-card' : '') + '" data-l="' + r.id + '">' + (ph.length ? '<button type="button" class="lph-cover" data-lcov="' + r.id + '" aria-label="See the photos of ' + esc(d.title) + '"><img data-ph="' + esc(ph[0].path) + '" alt="">' + (ph.length > 1 ? '<span>' + ph.length + ' photos</span>' : '') + '</button>' : '') + '<div class="box-h"><h2 style="text-transform:none;letter-spacing:0;font-size:15px">' + esc(d.title) + '</h2></div><div class="num" style="font-size:24px;font-weight:800">' + money(d.price) + (d.deal === 'Rent' ? '<span class="mute" style="font-size:13px"> a year</span>' : '') + '</div><p class="asof">' + esc([d.type, d.size, d.location].filter(Boolean).join(' · ')) + '</p><div class="mt" style="margin-top:8px;display:flex;gap:6px;flex-wrap:wrap"><span class="chip">' + esc(d.status || 'Saved') + '</span>' + (drop ? '<span class="chip goodc">Price down ' + money(drop) + '</span>' : '') + '<label class="chip"><input type="checkbox" data-cmp="' + r.id + '"' + (propState.cmp.indexOf(r.id) >= 0 ? ' checked' : '') + '> Compare</label>' + (d.url ? '<a class="chip gold" target="_blank" rel="noopener" href="' + esc(/^https?:\/\//.test(d.url) ? d.url : 'https://' + d.url) + '">Open</a>' : '') + (lphOwner() ? '<label class="chip lph-chip"><input type="file" accept="image/*" multiple hidden data-lup="' + r.id + '">+ Photo</label>' : '') + '</div></div>'; }).join('') + '</div>' : empty('Save listings you like from Rightmove and Zoopla. Change the price later and it tracks the drop.'));
    $('#lAdd').addEventListener('click', function () { var pend = []; editRec('listing', 'listing', listSpec, null, { def: { type: 'Smallholding', deal: 'Buy', status: 'Saved' }, wire: function (dr) { lphWire(dr, null, pend); }, after: function (row) { return pend.length ? lphUpload(row.id, pend) : null; } }); });
    $$('[data-l]', body).forEach(function (el) { el.addEventListener('click', function (e) { if (e.target.closest('a,label,input,.lph-cover')) return; var r0 = byId(el.dataset.l);
      editRec('listing', 'listing', listSpec, r0, { wire: function (dr) { lphWire(dr, r0, []); },
        // Photos may have been added or removed while the drawer was open: Save keeps what is there now.
        before: function (d, old) { var now = byId(old.id) || old; d.photos = now.data.photos || []; if (old && +old.data.price !== +d.price) d.history = (old.data.history || []).concat([{ d: G.today(), price: +old.data.price }]); return d; },
        afterDel: function () { var now = byId(r0.id) || r0; return G.dropPhotos ? G.dropPhotos([now]).catch(function () {}) : null; } }); }); });
    if (G.photoKit) G.photoKit.fill(body);
    $$('[data-lcov]', body).forEach(function (b) { b.addEventListener('click', function () { lphShow(byId(b.dataset.lcov), 0); }); });
    $$('[data-lup]', body).forEach(function (inp) { inp.addEventListener('change', function () { var fs = [].slice.call(inp.files || []); inp.value = ''; lphUpload(inp.dataset.lup, fs).then(function () { G.render(); }); }); });
    $$('[data-cmp]', body).forEach(function (c) { c.addEventListener('change', function () { var id = c.dataset.cmp; propState.cmp = propState.cmp.filter(function (x) { return x !== id; }); if (c.checked) { if (propState.cmp.length >= 3) { c.checked = false; return G.toast('Compare up to 3'); } propState.cmp.push(id); } }); });
  } else if (propState.tab === 'compare') {
    var sel = propState.cmp.map(byId).filter(Boolean);
    var rows = (sel.some(function (r) { return (r.data.photos || []).length; }) ? [['Photo', function (d) { var p = (d.photos || [])[0]; return p ? '<img class="lph-cmp" data-ph="' + esc(p.path) + '" alt="">' : '<span class="mute">No photo</span>'; }]] : []).concat([['Price', function (d) { return money(d.price); }], ['Type', function (d) { return esc(d.type); }], ['Buy or rent', function (d) { return esc(d.deal); }], ['Size', function (d) { return esc(d.size || ''); }], ['Location', function (d) { return esc(d.location || ''); }], ['Status', function (d) { return esc(d.status || ''); }], ['Monthly cost', function (d) { return d.deal === 'Rent' ? money(d.price / 12) : money(mortgage(d.price * 0.75, (G.pref('aff') || {}).rate || 5.5, 25)) + ' <span class="asof">at 25% down</span>'; }], ['Notes', function (d) { return esc(d.notes || ''); }]]);
    body.innerHTML = sel.length >= 2 ? '<div class="box" style="overflow:auto"><table class="tbl"><tr><th></th>' + sel.map(function (r) { return '<th>' + esc(r.data.title) + '</th>'; }).join('') + '</tr>' + rows.map(function (rw) { return '<tr><td class="mute">' + rw[0] + '</td>' + sel.map(function (r) { return '<td>' + rw[1](r.data) + '</td>'; }).join('') + '</tr>'; }).join('') + '</table></div>' : empty('Tick 2 or 3 listings on the Saved tab to compare them side by side.');
    if (G.photoKit) G.photoKit.fill(body);
  } else if (propState.tab === 'afford') {
    var a = G.pref('aff') || { price: '', deposit: 25, rate: 5.5, term: 25 };
    body.innerHTML = '<div class="dash"><div class="col"><div class="box"><div class="box-h"><h2>What it costs a month</h2></div><div class="row2"><label class="fl"><span>Price (£)</span><input class="in" id="afP" inputmode="decimal" value="' + esc(a.price) + '"></label><label class="fl"><span>Deposit %</span><input class="in" id="afD" inputmode="decimal" value="' + esc(a.deposit) + '"></label></div><div class="row2"><label class="fl"><span>Interest rate %</span><input class="in" id="afR" inputmode="decimal" value="' + esc(a.rate) + '"></label><label class="fl"><span>Years</span><input class="in" id="afT" inputmode="decimal" value="' + esc(a.term) + '"></label></div><button class="btn ghost sm" id="afSave">Keep these settings</button><div class="wk" id="afOut" style="margin-top:14px"></div></div></div>' +
      '<div class="col"><div class="box"><div class="box-h"><h2>Against your numbers</h2></div><div id="afMine"></div><p class="note" style="margin-top:10px">A guide only, not mortgage advice. Stamp duty and fees are not included.</p></div></div></div>';
    var calc = function () { var p = num($('#afP').value) || 0, dp = num($('#afD').value) || 0, r = num($('#afR').value) || 0, t = num($('#afT').value) || 25, loan = p * (1 - dp / 100), m = mortgage(loan, r, t), h = G.hh(), w = G.worth();
      $('#afOut').innerHTML = p ? '<small>Monthly repayment</small><b>' + money(m) + '</b><p>Deposit ' + money(p - loan) + ', borrowing ' + money(loan) + ' over ' + t + ' years at ' + r + '%.</p>' : '<small>Monthly repayment</small><b>·</b><p>Type a price.</p>';
      $('#afMine').innerHTML = '<ul class="lines"><li><span class="grow">Deposit needed</span><b>' + money(p - loan) + '</b></li>' +
        (G.on('wealth') ? '<li><span class="grow">Liquid now (cash, savings, pots)</span><b>' + money(w.liquid + w.pots) + '</b></li>' : G.on('pots') ? '<li><span class="grow">In your savings pots</span><b>' + money(w.pots) + '</b></li>' : '') +
        (!G.on('household') ? '' : '<li><span class="grow">Left after bills each month</span><b>' + (h.inc.length ? money(h.disp) : '·') + '</b></li><li><span class="grow">Left after this repayment</span><b class="' + (h.inc.length && h.disp - m < 0 ? 'badc' : '') + '">' + (h.inc.length ? money(h.disp - m) : 'add income on Household') + '</b></li>') + '</ul>'; };
    ['afP', 'afD', 'afR', 'afT'].forEach(function (id) { $('#' + id).addEventListener('input', calc); }); calc();
    $('#afSave').addEventListener('click', function () { G.setPref('aff', { price: $('#afP').value, deposit: num($('#afD').value), rate: num($('#afR').value), term: num($('#afT').value) }).then(function () { G.toast('Saved'); }).catch(G.fail); });
  } else if (G.on('propfeed')) {
    body.innerHTML = G.connecting('Zoopla and Rightmove alerts', 'Alerts on your filters (smallholdings near Cranleigh, workshops and units around Heathrow) land in a private inbox. Each one is read, checked against your filters, and added here with why it fits, or dropped. Daily at the latest.', 'Jack\'s yes for the inbox and the two alert accounts, George\'s filters, and the AI key') +
      '<div class="box"><div class="box-h"><h2>Your filters</h2></div><p class="note">Set these with Jack when the feed goes live: area, type, buy or rent, size, price and how much leeway.</p></div>';
  }
}
function mortgage(loan, rate, years) { var r = rate / 100 / 12, n = years * 12; if (!loan || !n) return 0; return r ? loan * r / (1 - Math.pow(1 + r, -n)) : loan / n; }
G.page('property', 'Property', '<path d="M3 11l9-7 9 7M5 10v10h14V10M10 20v-5h4v5"/>', pProperty, 'Work');

/* ================= SOCIAL (12): moved to app5.js on 20 Dec, numbers typed in by George ================= */

/* ================= GROWTH: goals, habits, life plan, decisions, scorecard, books (16, 19, 20, 26) ================= */
// 20 Dec (George): Daily, Weekly, Monthly, Quarterly, then Year, then Milestones. Stored values stay as they were.
var HOR = ['Day', 'Week', 'Month', 'Quarter', 'Year'], HLAB = { Day: 'Daily', Week: 'Weekly', Month: 'Monthly', Quarter: 'Quarterly', Year: 'Year' };
/* How long a goals card has left (30 Dec, George: "a timer at the bottom... right, you've only got four days to get this done").
   Goals do not reset by themselves (their progress stays until he changes it); only daily goals start fresh each day. So this
   counts down to the end of the calendar period the card is named for, on London dates: the week ends on Sunday (Monday to
   Sunday, as the calendar), the month on its last day, the quarter on 31 Mar, 30 Jun, 30 Sep or 31 Dec, the year on 31 Dec.
   Whole days from today's London date, so the clocks changing never moves it. Under 3 days it turns amber, the last day red. */
function periodEnd(h, t) {
  var y = +t.slice(0, 4), m = +t.slice(5, 7), last = function (yy, mm) { return yy + '-' + String(mm).padStart(2, '0') + '-' + String(new Date(Date.UTC(yy, mm, 0)).getUTCDate()).padStart(2, '0'); };
  if (h === 'Week') return G.addDays(G.monday(t), 6);
  if (h === 'Month') return last(y, m);
  if (h === 'Quarter') return last(y, Math.ceil(m / 3) * 3);
  if (h === 'Year') return y + '-12-31';
  return '';
}
G.periodEnd = periodEnd;
function periodLeft(h, t) {
  var end = periodEnd(h, t); if (!end) return '';
  var n = G.diffDays(t, end), when = G.dname(end, { weekday: 'short', day: 'numeric', month: 'short' });
  var cls = n === 0 ? ' now' : n <= 2 ? ' soon' : '';
  var txt = n === 0 ? '<b>Ends today</b>, ' + esc(when) : n === 1 ? '<b>1 day left</b>, ends tomorrow, ' + esc(when) : '<b>' + n + ' days left</b>, ends ' + esc(when);
  var what = { Week: 'this week', Month: 'this month', Quarter: 'this quarter', Year: 'this year' }[h];
  return '<div class="plft' + cls + '" data-plft="' + h + '" title="The end of ' + what + ' (London time). Goals do not reset by themselves.">' + txt + '</div>';
}
G.periodLeft = periodLeft;
var goalSpec = [{ k: 'title', l: 'Goal', req: true, max: 140 }, { k: 'horizon', l: 'Timeframe', t: 'select', o: HOR, lab: HLAB, half: 1 }, { k: 'due', l: 'By', t: 'date', half: 1 }, { k: 'area', l: 'Area', t: 'area' }, { k: 'progress', l: 'Progress %', t: 'number', min: 0, maxv: 100, half: 1 }, { k: 'measure', l: 'How you will know', max: 140, half: 1 }];
var decSpec = [{ k: 'title', l: 'Decision', req: true, max: 140 }, { k: 'date', l: 'Date', t: 'date', half: 1 }, { k: 'review', l: 'Review on', t: 'date', half: 1 }, { k: 'options', l: 'Options considered', t: 'textarea', h: 70 }, { k: 'risks', l: 'Risks', t: 'textarea', h: 60 }, { k: 'chosen', l: 'What you chose and why', t: 'textarea', h: 70 }, { k: 'outcome', l: 'Outcome', t: 'textarea', h: 60 }, { k: 'lessons', l: 'Lessons', t: 'textarea', h: 60 }];
var BLAB = { Reading: 'Current book', Read: 'Book read', 'Want to read': 'Want to read' };
var bookSpec = [{ k: 'title', l: 'Book', req: true, max: 120 }, { k: 'author', l: 'Author', max: 80, half: 1 }, { k: 'status', l: 'Status', t: 'select', o: ['Reading', 'Read', 'Want to read'], lab: BLAB, half: 1 }, { k: 'finished', l: 'Finished on', t: 'date', half: 1 }, { k: 'takeaway', l: 'Best takeaway', t: 'textarea', h: 60 }];
var mileSpec = [{ k: 'title', l: 'Milestone', req: true, max: 140 }, { k: 'date', l: 'Target date', t: 'date', half: 1 }, { k: 'done', l: 'Done', t: 'check', cl: 'Done', half: 1 }];
var SC = ['Health', 'Family', 'Wealth', 'Business', 'Mindset', 'Fun'];
var grState = { tab: 'goals' };
function habitDone(h, day) { return R('habit_tick').some(function (t) { return t.data.h === h.id && t.day === day; }); }
function streak(h) { var d = G.today(), n = 0; if (!habitDone(h, d)) d = G.addDays(d, -1); while (habitDone(h, d) && n < 999) { n++; d = G.addDays(d, -1); } return n; }
function toggleHabit(h, day) { var ex = R('habit_tick').filter(function (t) { return t.data.h === h.id && t.day === day; })[0]; return (ex ? delRec(ex.id) : saveRec('habit_tick', { h: h.id }, { day: day })); }
G.habitDone = habitDone; G.toggleHabit = toggleHabit;
function goalsAvg() { var g = R('goal').filter(function (x) { return x.data.horizon !== 'Day'; }).filter(function (x) { return (x.data.progress || 0) < 100 || !x.data.due || x.data.due >= G.today(); }); return g.length ? Math.round(g.reduce(function (s, x) { return s + (+x.data.progress || 0); }, 0) / g.length) : null; }
G.goalsAvg = goalsAvg;
/* Life plan full page (28 Dec, George: "click onto it and it brings up the whole one year sort of like A4 so I can read it and maybe even like tick it as I'm going down", and score how close he is as a percentage).
   Ticks and the score live in the same lifeplan record as his words (data.ticks, data.score). A tick never changes his text. */
// 30 Dec (George): a 1 month and a 6 month plan as well, shortest first. Each plan is its own lifeplan record keyed by h, so his
// 1, 3, 5 and 10 year plans are untouched and no database change is needed.
var LPH = [['1m', '1 month'], ['6m', '6 months'], ['1', '1 year'], ['3', '3 years'], ['5', '5 years'], ['10', '10 years']];
var LP_BOX = /^\s*(?:[*\-•▪◦·]|☐|☑|☒|✅|✔️?|✓|\[[ xX]?\])\s+/;
var LP_DONE = /^\s*(?:☑|☒|✅|✔️?|✓|\[[xX]\])\s+/;
function lpPlan(h) { return R('lifeplan').filter(function (r) { return r.data.h === h; })[0]; }
// Splits a plan into lines: titles, headings, paragraphs, rules and lines he can tick (any line that starts with *, -, a bullet or a box).
function lpLines(text) {
  var seen = {};
  return String(text || '').split('\n').map(function (raw) {
    var s = raw.replace(/\s+$/, ''), m = s.match(LP_BOX), tr = s.trim();
    if (m && s.slice(m[0].length).trim()) {
      var b = s.slice(m[0].length).trim(), k = b.replace(/\s+/g, ' ').toLowerCase();
      seen[k] = (seen[k] || 0) + 1;
      return { t: 'item', text: b, key: seen[k] > 1 ? k + ' #' + seen[k] : k, pre: LP_DONE.test(s) };
    }
    if (!tr) return { t: 'gap' };
    if (/^[\u2500-\u257F_=*~\-]{3,}$/.test(tr) || /^[\u2E3A\u2E3B\u2014\u2015]+$/.test(tr)) return { t: 'rule' };
    if (tr.length <= 60 && /[A-Z]/.test(tr) && tr === tr.toUpperCase()) return { t: 'title', text: tr };
    if (tr.length <= 48 && !/[.,;:!?]$/.test(tr)) return { t: 'head', text: tr };
    return { t: 'para', text: tr };
  });
}
function lpItems(lines) { return lines.filter(function (l) { return l.t === 'item'; }); }
function lpOn(r, it) { var tk = (r && r.data.ticks) || {}; return tk[it.key] != null ? !!tk[it.key] : it.pre; }
function lpCount(r) { var its = r ? lpItems(lpLines(r.data.text)) : []; return { n: its.length, done: its.filter(function (it) { return lpOn(r, it); }).length }; }
function lpScore(r) { var v = r && r.data.score; return v == null || v === '' || isNaN(+v) ? null : Math.max(0, Math.min(100, Math.round(+v))); }
var LP_TICK = '<svg viewBox="0 0 24 24"><path d="M5 12l5 5 9-11"/></svg>';
function lpHtml(lines, r, preview) {
  return lines.map(function (l) {
    if (l.t === 'gap') return '';
    if (l.t === 'rule') return '<hr class="lp-rule">';
    if (l.t === 'title') return '<h2 class="lp-t">' + esc(l.text) + '</h2>';
    if (l.t === 'head') return '<h4 class="lp-h">' + esc(l.text) + '</h4>';
    if (l.t === 'para') return '<p class="lp-p">' + esc(l.text) + '</p>';
    var on = lpOn(r, l);
    if (preview) return '<div class="lp-i' + (on ? ' on' : '') + '"><span class="lp-bx">' + (on ? LP_TICK : '') + '</span><span class="lp-tx">' + esc(l.text) + '</span></div>';
    return '<button type="button" class="lp-i' + (on ? ' on' : '') + '" data-lpk="' + esc(l.key) + '" aria-pressed="' + on + '"><span class="lp-bx">' + LP_TICK + '</span><span class="lp-tx">' + esc(l.text) + '</span></button>';
  }).join('');
}
function lpCard(x) {
  var r = lpPlan(x[0]), c = lpCount(r), sc = lpScore(r), has = r && r.data.text;
  return '<div class="box lp-card" data-lph="' + x[0] + '"><div class="box-h"><h2>' + x[1] + '</h2>' + (r ? '<div class="r"><span class="asof">updated ' + short(r.updated_at.slice(0, 10)) + '</span></div>' : '') + '</div>' +
    '<div class="lp-prev clk" role="button" tabindex="0" data-lpo="' + x[0] + '" aria-label="Open your ' + x[1] + ' plan full page">' + (has ? lpHtml(lpLines(r.data.text).slice(0, 18), r, true) : '<p class="lp-ph">Where you, your family, your money and the businesses are in ' + x[1] + '. Tap to write it.</p>') + '</div>' +
    '<div class="lp-foot">' + (c.n ? '<span class="chip' + (c.done === c.n ? ' real' : '') + '" data-lpc>' + c.done + ' of ' + c.n + ' ticked</span>' : '') +
    '<div class="lp-sc" title="How close you are"><div class="bar"><i style="width:' + (sc || 0) + '%"></i></div><span class="pc" data-lps>' + (sc == null ? 'No score' : sc + '%') + '</span></div>' +
    '<button class="btn sm" data-lpo="' + x[0] + '">' + (has ? 'Open full page' : 'Write it') + '</button></div></div>';
}
var lpQ = Promise.resolve();
// One save at a time, each built on the latest saved copy, so quick ticks never undo each other.
function lpPut(h, change) {
  var p = lpQ.then(function () { var cur = lpPlan(h); if (!cur) return null; return saveRec('lifeplan', Object.assign({}, cur.data, change(cur.data)), { id: cur.id }); });
  lpQ = p.catch(function () {});
  return p;
}
function lpOpen(h) {
  var x = LPH.filter(function (y) { return y[0] === h; })[0]; if (!x) return;
  var ro = !!(G.isViewer && G.isViewer()), editing = !lpPlan(h) || !lpPlan(h).data.text;
  if (ro) editing = false;
  G.openDrawer('<div class="lp-sheet" id="lpSheet" data-h="' + h + '"></div>', function (dr) {
    dr.classList.add('lp-open');
    var sheet = $('#lpSheet', dr), x0 = $('[data-x]', dr);
    // The close button checks for unsaved words first.
    var xn = x0.cloneNode(true); x0.parentNode.replaceChild(xn, x0);
    xn.addEventListener('click', function () { var ta = $('#lpT', dr), r = lpPlan(h); if (ta && ta.value.trim() !== ((r && r.data.text) || '').trim() && !confirm('Close without saving your changes?')) return; G.closeDrawer(); G.render(); });
    var saved = function (msg) { var el = $('#lpSaved', sheet); if (el) { el.textContent = msg; el.classList.add('on'); clearTimeout(el._t); el._t = setTimeout(function () { el.classList.remove('on'); }, 1600); } };
    var draw = function () {
      var r = lpPlan(h), lines = r ? lpLines(r.data.text) : [], c = lpCount(r), sc = lpScore(r);
      sheet.innerHTML = '<div class="lp-bar"><div class="lp-ttl"><span class="lp-k">Life plan</span><h3>' + x[1] + '</h3></div><span class="lp-saved" id="lpSaved"></span>' + (!ro && !editing ? '<button class="btn sm ghost" id="lpEdit">Edit</button>' : '') + '</div>' +
        '<div class="lp-paper">' + (editing
          ? '<textarea class="ta lp-ta" id="lpT" placeholder="Where you, your family, your money and the businesses are in ' + x[1] + '">' + esc(r ? r.data.text : '') + '</textarea><p class="note lp-tip">Start a line with * or ☐ and you can tick it off as you go.</p><div class="btns"><button class="btn" id="lpSave">Save</button>' + (r && r.data.text ? '<button class="btn ghost" id="lpCancel">Cancel</button>' : '') + '</div>'
          : '<div class="lp-score"><div class="lp-sh"><span>How close are you to your ' + x[1] + ' plan?</span><b id="lpPct">' + (sc == null ? 'No score yet' : sc + '%') + '</b></div><input class="lp-rng" type="range" min="0" max="100" step="5" id="lpRng" value="' + (sc || 0) + '" aria-label="How close you are, as a percentage"><p class="lp-note" id="lpCnt">' + (c.n ? 'You have ticked ' + c.done + ' of ' + c.n + ' lines (' + Math.round(c.done / c.n * 100) + '%).' : 'Start a line with * or ☐ in your plan and you can tick it off here.') + '</p></div>' +
            '<div class="lp-doc">' + lpHtml(lines, r, false) + '</div>') + '</div>';
      var ed = $('#lpEdit', sheet); if (ed) ed.addEventListener('click', function () { editing = true; draw(); $('#lpT', sheet).focus(); });
      var cn = $('#lpCancel', sheet); if (cn) cn.addEventListener('click', function () { editing = false; draw(); });
      var sv = $('#lpSave', sheet);
      if (sv) sv.addEventListener('click', function () {
        var cur = lpPlan(h), text = $('#lpT', sheet).value.trim(), keep = {}, old = (cur && cur.data.ticks) || {};
        lpItems(lpLines(text)).forEach(function (it) { if (old[it.key] != null) keep[it.key] = old[it.key]; });
        sv.disabled = true;
        lpQ.then(function () { var c2 = lpPlan(h); return saveRec('lifeplan', Object.assign({}, c2 ? c2.data : {}, { h: h, text: text, ticks: keep }), { id: c2 && c2.id }); })
          .then(function () { editing = !text; G.toast('Saved'); draw(); G.render(); }).catch(function (e) { sv.disabled = false; G.fail(e); });
      });
      var rg = $('#lpRng', sheet);
      if (rg) {
        rg.addEventListener('input', function () { $('#lpPct', sheet).textContent = rg.value + '%'; });
        rg.addEventListener('change', function () { if (ro) return; var v = +rg.value; lpPut(h, function () { return { score: v }; }).then(function () { saved('Score saved'); G.render(); }).catch(function (e) { G.fail(e); draw(); }); });
      }
      $$('[data-lpk]', sheet).forEach(function (b) {
        b.addEventListener('click', function () {
          if (ro) return;
          var k = b.dataset.lpk, on = b.getAttribute('aria-pressed') !== 'true';
          b.setAttribute('aria-pressed', String(on)); b.classList.toggle('on', on);
          var n = $$('[data-lpk]', sheet), d = n.filter(function (z) { return z.getAttribute('aria-pressed') === 'true'; }).length;
          $('#lpCnt', sheet).textContent = 'You have ticked ' + d + ' of ' + n.length + ' lines (' + Math.round(d / n.length * 100) + '%).';
          lpPut(h, function (dt) { var t2 = Object.assign({}, dt.ticks || {}); t2[k] = on; return { ticks: t2 }; }).then(function () { saved('Saved'); G.render(); }).catch(function (e) { G.fail(e); draw(); });
        });
      });
    };
    draw();
  });
}
function pGrowth(pg) {
  G.head('Goals, habits, the long plan and how you decide', 'Growth');
  var gTabs = [['goals', 'Goals'], ['habits', 'Habits'], ['plan', 'Life plan'], ['dec', 'Decisions'], ['score', 'Scorecard'], ['books', 'Books']];
  if (G.viewTabs) { gTabs = G.viewTabs(gTabs); if (gTabs.length && !gTabs.some(function (x) { return x[0] === grState.tab; })) grState.tab = gTabs[0][0]; }
  pg.innerHTML = G.tabs('gTabs', gTabs, grState.tab) + '<div id="gBody" style="margin-top:16px"></div>';
  G.wireTabs(pg, grState, 'tab');
  var body = $('#gBody'), t = G.today();
  if (grState.tab === 'goals') {
    var gs = R('goal'), ms = R('milestone').sort(function (a, b) { return (a.data.date || '9') < (b.data.date || '9') ? -1 : 1; });
    // Daily goals carry a tick for today, kept per day, so each morning starts fresh.
    var dTick = function (g, d) { return R('goal_tick').filter(function (x) { return x.data.g === g.id && x.day === d; })[0]; };
    var wk7 = function (g) { var n = 0; for (var k = 0; k < 7; k++) if (dTick(g, G.addDays(t, -k))) n++; return n; };
    var gRow = function (g, h) { var d = g.data, late = h !== 'Day' && d.due && d.due < t && (d.progress || 0) < 100;
      if (h === 'Day') { var on = !!dTick(g, t); return '<div class="goalrow gday' + (on ? ' on' : '') + '"><button class="pck" data-gtick="' + g.id + '" aria-pressed="' + on + '" aria-label="' + (on ? 'Not done today: ' : 'Done today: ') + esc(d.title) + '"><svg viewBox="0 0 24 24"><path d="M5 12l5 5 9-11"/></svg></button><div class="gt clk" data-g="' + g.id + '"><b>' + esc(d.title) + '</b>' + G.tag(d.area || 'Personal') + '</div><span class="pc">' + wk7(g) + '/7</span></div>'; }
      return '<div class="goalrow clk" data-g="' + g.id + '"><div class="gt"><b>' + esc(d.title) + '</b>' + G.tag(d.area || 'Personal') + (late ? '<span class="chip badc">Missed ' + short(d.due) + '</span>' : d.due ? '<span class="asof">by ' + short(d.due) + '</span>' : '') + '</div><div class="bar"><i style="width:' + (d.progress || 0) + '%"></i></div><span class="pc">' + (d.progress || 0) + '%</span></div>'; };
    var hBox = function (h) { var l = gs.filter(function (g) { return (g.data.horizon || 'Year') === h; }); return '<div class="box" data-hor="' + h + '"><div class="box-h"><h2>' + HLAB[h] + (h === 'Day' ? ' <span>tick each day</span>' : '') + '</h2><div class="r"><button class="btn sm ghost" data-gadd="' + h + '">+ Goal</button></div></div>' + (l.length ? l.map(function (g) { return gRow(g, h); }).join('') : '<div class="empty sm">No ' + HLAB[h].toLowerCase() + ' goals yet.' + (h === 'Day' ? ' Add the things you want to hit every day, then tick them off.' : '') + '</div>') + periodLeft(h, t) + '</div>'; };
    var mBox = '<div class="box" data-hor="Milestones"><div class="box-h"><h2>Milestones</h2><div class="r"><button class="btn sm ghost" id="mAdd">+ Milestone</button></div></div>' + (ms.length ? '<ul class="lines">' + ms.map(function (m) { return '<li class="clk" data-m="' + m.id + '"><span class="grow' + (m.data.done ? ' mute' : '') + '">' + (m.data.done ? '✓ ' : '') + esc(m.data.title) + '</span><span class="asof">' + short(m.data.date) + '</span></li>'; }).join('') + '</ul>' : '<div class="empty sm">Big markers on the way: first £100k saved, new workshop open.</div>') + '</div>';
    body.innerHTML = '<div class="goalgrid">' + HOR.map(hBox).join('') + mBox + '</div>';
    $$('[data-gtick]', body).forEach(function (b) { b.addEventListener('click', function () { var g = byId(b.dataset.gtick), ex = dTick(g, t); b.disabled = true; (ex ? delRec(ex.id) : saveRec('goal_tick', { g: g.id }, { day: t })).then(function () { if (!ex) G.toast('Done for today'); G.render(); }).catch(G.fail); }); });
    $$('[data-gadd]', body).forEach(function (b) { b.addEventListener('click', function () { editRec('goal', 'goal', goalSpec, null, { def: { horizon: b.dataset.gadd, progress: 0, area: 'Personal' } }); }); });
    $$('[data-g]', body).forEach(function (el) { el.addEventListener('click', function () { editRec('goal', 'goal', goalSpec, byId(el.dataset.g)); }); });
    $('#mAdd').addEventListener('click', function () { editRec('milestone', 'milestone', mileSpec, null); });
    $$('[data-m]', body).forEach(function (el) { el.addEventListener('click', function () { editRec('milestone', 'milestone', mileSpec, byId(el.dataset.m)); }); });
  } else if (grState.tab === 'habits') {
    var hs = R('habit').filter(function (h) { return !h.data.archived; }), days = []; for (var i = 6; i >= 0; i--) days.push(G.addDays(t, -i));
    body.innerHTML = '<div class="box"><div class="box-h"><h2>Habits <span>last 7 days</span></h2><div class="r"><button class="btn sm ghost" id="hAdd">+ Habit</button></div></div>' + (hs.length ? '<table class="tbl habits"><tr><th></th>' + days.map(function (d) { return '<th>' + G.dname(d, { weekday: 'narrow' }) + '<br><span class="asof">' + +d.slice(8) + '</span></th>'; }).join('') + '<th>Streak</th></tr>' + hs.map(function (h) { return '<tr><td class="clk" data-h="' + h.id + '"><b>' + esc(h.data.name) + '</b></td>' + days.map(function (d) { return '<td><button class="hcell' + (habitDone(h, d) ? ' on' : '') + '" data-ht="' + h.id + '" data-d="' + d + '" aria-label="' + esc(h.data.name) + ' ' + d + '"></button></td>'; }).join('') + '<td class="num"><b>' + streak(h) + '</b></td></tr>'; }).join('') + '</table>' : empty('Add the daily habits you want to keep: reading, no phone after 9, cold shower.')) + '</div>';
    $('#hAdd').addEventListener('click', function () { editRec('habit', 'habit', [{ k: 'name', l: 'Habit', req: true, max: 60 }], null); });
    $$('[data-h]', body).forEach(function (el) { el.addEventListener('click', function () { editRec('habit', 'habit', [{ k: 'name', l: 'Habit', req: true, max: 60 }, { k: 'archived', l: 'Stop tracking', t: 'check', cl: 'Archived' }], byId(el.dataset.h)); }); });
    $$('[data-ht]', body).forEach(function (b) { b.addEventListener('click', function () { b.disabled = true; toggleHabit(byId(b.dataset.ht), b.dataset.d).then(G.render).catch(G.fail); }); });
  } else if (grState.tab === 'plan') {
    body.innerHTML = '<div class="grid2">' + LPH.map(lpCard).join('') + '</div>';
    $$('[data-lpo]', body).forEach(function (el) { var go = function () { lpOpen(el.dataset.lpo); }; el.addEventListener('click', go); el.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go(); } }); });
  } else if (grState.tab === 'dec') {
    var ds = R('decision').sort(function (a, b) { return (a.data.date || '') < (b.data.date || '') ? 1 : -1; });
    body.innerHTML = '<div class="btns" style="margin-bottom:14px"><button class="btn sm" id="dAdd">+ Decision</button><span class="note">Write it down when you decide. Review it later and keep the lesson.</span></div>' + (ds.length ? '<div class="grid2">' + ds.map(function (r) { var d = r.data, due = d.review && d.review <= t && !d.outcome; return '<div class="box card clk" data-dc="' + r.id + '"><div class="box-h"><h2 style="text-transform:none;letter-spacing:0;font-size:15px">' + esc(d.title) + '</h2><div class="r">' + (due ? '<span class="chip warnc">Review due</span>' : d.outcome ? '<span class="chip real">Reviewed</span>' : '') + '</div></div><p class="asof">' + (d.date ? short(d.date) : '') + '</p>' + (d.chosen ? '<p class="note" style="margin-top:6px">' + esc(d.chosen).slice(0, 180) + '</p>' : '') + (d.lessons ? '<p class="note goodc" style="margin-top:6px">Lesson: ' + esc(d.lessons).slice(0, 140) + '</p>' : '') + '</div>'; }).join('') + '</div>' : empty('No decisions logged yet.'));
    $('#dAdd').addEventListener('click', function () { editRec('decision', 'decision', decSpec, null, { def: { date: t } }); });
    $$('[data-dc]', body).forEach(function (el) { el.addEventListener('click', function () { editRec('decision', 'decision', decSpec, byId(el.dataset.dc)); }); });
  } else if (grState.tab === 'score') {
    var m1 = t.slice(0, 8) + '01', cur = R('scorecard').filter(function (r) { return r.day === m1; })[0], tg = G.pref('score_targets') || {};
    var past = R('scorecard').sort(function (a, b) { return a.day < b.day ? 1 : -1; }).slice(0, 6);
    body.innerHTML = '<div class="dash"><div class="col"><div class="box"><div class="box-h"><h2>' + G.dname(m1, { month: 'long', year: 'numeric' }) + '</h2><span class="note">Score yourself 1 to 10. Targets on the right.</span></div>' + SC.map(function (c) { var v = cur && cur.data.s ? cur.data.s[c] : ''; return '<div class="scrow"><span>' + c + '</span><input class="in" type="range" min="1" max="10" step="1" id="sc_' + c + '" value="' + (v || 5) + '"><b id="sv_' + c + '">' + (v || '·') + '</b><input class="in tgt" inputmode="numeric" id="st_' + c + '" value="' + (tg[c] || '') + '" placeholder="target"></div>'; }).join('') + '<label class="fl" style="margin-top:10px"><span>Notes</span><textarea class="ta" id="scN" style="min-height:70px">' + esc(cur ? cur.data.notes || '' : '') + '</textarea></label><button class="btn" id="scSave">Save scorecard</button></div></div>' +
      '<div class="col"><div class="box"><div class="box-h"><h2>Last 6 months</h2></div>' + (past.length ? '<table class="tbl"><tr><th></th>' + past.map(function (r) { return '<th>' + G.dname(r.day, { month: 'short' }) + '</th>'; }).join('') + '<th>Target</th></tr>' + SC.map(function (c) { return '<tr><td class="mute">' + c + '</td>' + past.map(function (r) { var v = r.data.s && r.data.s[c]; return '<td class="num ' + (tg[c] && v < tg[c] ? 'badc' : v ? 'goodc' : '') + '">' + (v || '·') + '</td>'; }).join('') + '<td class="num">' + (tg[c] || '·') + '</td></tr>'; }).join('') + '</table>' : '<div class="empty sm">Your first month shows here once saved.</div>') + '</div></div></div>';
    SC.forEach(function (c) { $('#sc_' + c).addEventListener('input', function () { $('#sv_' + c).textContent = this.value; }); });
    $('#scSave').addEventListener('click', function () { var s = {}, tgt = {}; SC.forEach(function (c) { s[c] = +$('#sc_' + c).value; var tv = num($('#st_' + c).value); if (tv) tgt[c] = Math.max(1, Math.min(10, tv)); }); Promise.all([saveRec('scorecard', { s: s, notes: $('#scN').value.trim() }, { id: cur && cur.id, day: m1 }), G.setPref('score_targets', tgt)]).then(function () { G.toast('Scorecard saved'); G.render(); }).catch(G.fail); });
  } else {
    var bs = R('book'), bk = function (b) { return '<li class="clk" data-b="' + b.id + '"><span class="grow"><b>' + esc(b.data.title) + '</b>' + (b.data.author ? ' <span class="mute">' + esc(b.data.author) + '</span>' : '') + (b.data.takeaway ? '<br><span class="asof">' + esc(b.data.takeaway).slice(0, 120) + '</span>' : '') + '</span>' + (b.data.status === 'Read' ? (b.data.finished ? '<span class="asof">' + short(b.data.finished) + '</span>' : '') : b.data.status === 'Reading' || !b.data.status ? '<button class="btn sm ghost" data-bfin="' + b.id + '">Finished it</button>' : '') + '</li>'; };
    var of = function (st) { return bs.filter(function (b) { return (b.data.status || 'Reading') === st; }); };
    var cur = of('Reading'), done = of('Read').sort(function (a, b) { return (a.data.finished || '') < (b.data.finished || '') ? 1 : -1; }), want = of('Want to read');
    // 20 Dec (George): Current books and Books read, each with its own add button.
    body.innerHTML = '<div class="dash"><div class="col"><div class="box" data-books="cur"><div class="box-h"><h2>Current books <span>' + cur.length + '</span></h2><div class="r"><button class="btn sm ghost" data-badd="Reading">+ Current book</button></div></div>' + (cur.length ? '<ul class="lines">' + cur.map(bk).join('') + '</ul>' : '<div class="empty sm">What are you reading now?</div>') + '</div>' +
      (want.length ? '<div class="box"><div class="box-h"><h2>Want to read <span>' + want.length + '</span></h2></div><ul class="lines">' + want.map(bk).join('') + '</ul></div>' : '') + '</div>' +
      '<div class="col"><div class="box" data-books="read"><div class="box-h"><h2>Books read <span>' + done.length + '</span></h2><div class="r"><button class="btn sm ghost" data-badd="Read">+ Book read</button></div></div>' + (done.length ? '<ul class="lines">' + done.map(bk).join('') + '</ul>' : '<div class="empty sm">Books you finish land here, with the one thing you took from each.</div>') + '</div></div></div>';
    $$('[data-badd]', body).forEach(function (b) { b.addEventListener('click', function () { editRec('book', 'book', bookSpec, null, { def: b.dataset.badd === 'Read' ? { status: 'Read', finished: t } : { status: 'Reading' } }); }); });
    $$('[data-bfin]', body).forEach(function (b) { b.addEventListener('click', function (e) { e.stopPropagation(); var r = byId(b.dataset.bfin); b.disabled = true; saveRec('book', Object.assign({}, r.data, { status: 'Read', finished: r.data.finished || t }), { id: r.id }).then(function () { G.toast('Moved to Books read'); G.render(); }).catch(G.fail); }); });
    $$('[data-b]', body).forEach(function (el) { el.addEventListener('click', function () { editRec('book', 'book', bookSpec, byId(el.dataset.b)); }); });
  }
}
G.page('growth', 'Growth', '<path d="M12 21V9M12 9c0-4 3-6 7-6 0 4-3 6-7 6zM12 13c0-3-2-5-6-5 0 3 2 5 6 5z"/>', pGrowth, 'Life');

/* ================= JOURNAL (2, private diary) ================= */
var jState = { q: '' };
function pJournal(pg) {
  var t = G.today(), cur = R('journal').filter(function (r) { return r.day === t; })[0];
  G.head('Private. Only you can open it.', 'Journal');
  var q = jState.q.toLowerCase(), all = R('journal').sort(function (a, b) { return a.day < b.day ? 1 : -1; });
  var hits = q ? all.filter(function (r) { return (r.data.text || '').toLowerCase().indexOf(q) >= 0; }) : all.slice(0, 20);
  var nhits = q ? D.notes.filter(function (n) { return n.body.toLowerCase().indexOf(q) >= 0; }) : [];
  pg.innerHTML = '<div class="dash"><div class="col"><div class="box"><div class="box-h"><h2>' + G.dname(t) + '</h2>' + (cur ? '<div class="r"><span class="asof">saved ' + G.L(new Date(cur.updated_at)).hm + '</span></div>' : '') + '</div><textarea class="ta" id="jT" style="min-height:220px" placeholder="How today went, what you are thinking, what you are grateful for">' + esc(cur ? cur.data.text : '') + '</textarea><div class="btns" style="margin-top:10px"><button class="btn" id="jSave">Save</button></div></div></div>' +
    '<div class="col"><div class="box"><div class="box-h"><h2>Search</h2></div><input class="in" id="jQ" placeholder="Search your journal and voice notes" value="' + esc(jState.q) + '"></div><div class="box"><div class="box-h"><h2>' + (q ? hits.length + nhits.length + ' found' : 'Past entries') + '</h2></div>' +
    (hits.length || nhits.length ? hits.map(function (r) { return '<div class="nt clk" data-j="' + r.id + '"><b>' + G.dname(r.day, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' }) + '</b><p>' + esc((r.data.text || '').slice(0, 220)) + (r.data.text.length > 220 ? '...' : '') + '</p></div>'; }).join('') + nhits.map(function (n) { return '<div class="nt"><b>Voice note, ' + short(n.created_at.slice(0, 10)) + '</b><p>' + esc(n.body.slice(0, 220)) + '</p></div>'; }).join('') : '<div class="empty sm">' + (q ? 'Nothing matches.' : 'Your entries show here.') + '</div>') + '</div>' + reflections(q) + '</div></div>';
  $('#jSave').addEventListener('click', function () { var v = $('#jT').value.trim(); if (!v) return G.toast('Write something first'); saveRec('journal', { text: v }, { id: cur && cur.id, day: t }).then(function () { G.toast('Saved'); G.render(); }).catch(G.fail); });
  var qT; $('#jQ').addEventListener('input', function () { var v = this.value; clearTimeout(qT); qT = setTimeout(function () { jState.q = v; G.render(); var el = $('#jQ'); el.focus(); el.setSelectionRange(v.length, v.length); }, 250); });
  $$('[data-j]', pg).forEach(function (el) { el.addEventListener('click', function () { var r = byId(el.dataset.j); G.openDrawer('<h3>' + G.dname(r.day) + '</h3><textarea class="ta" id="jE" style="min-height:260px">' + esc(r.data.text) + '</textarea><div class="btns"><button class="btn" id="jEs">Save</button><button class="btn bad" id="jEd">Delete</button></div>', function (dr) { $('#jEs', dr).addEventListener('click', function () { saveRec('journal', { text: $('#jE', dr).value.trim() }, { id: r.id, day: r.day }).then(function () { G.closeDrawer(); G.toast('Saved'); G.render(); }).catch(G.fail); }); $('#jEd', dr).addEventListener('click', function () { if (!confirm('Delete this entry?')) return; delRec(r.id).then(function () { G.closeDrawer(); G.render(); }).catch(G.fail); }); }); }); });
}
// Evening answers from the Mindset page, so his reflections sit with his journal (18 Dec).
function reflections(q) {
  var l = (G.mindsetEvenings ? G.mindsetEvenings() : []).filter(function (r) { var a = r.data; return !q || [a.e1, a.e2].join(' ').toLowerCase().indexOf(q) >= 0; }).sort(function (a, b) { return a.day < b.day ? 1 : -1; }).slice(0, 14);
  if (!l.length) return '';
  return '<div class="box"><div class="box-h"><h2>Evening reflections <span>from Mindset</span></h2><div class="r"><a class="btn ghost sm" href="#mindset">Mindset</a></div></div>' + l.map(function (r) { var a = r.data; return '<div class="nt"><b>' + G.dname(r.day, { weekday: 'short', day: 'numeric', month: 'short' }) + (a.e3 ? ' <span class="chip' + (a.e3 === 'Yes' ? ' real' : '') + '">Closer to goals: ' + esc(a.e3) + '</span>' : '') + (a.e4 ? ' <span class="chip' + (a.e4 === 'Yes' ? ' real' : '') + '">Acted like who I am becoming: ' + esc(a.e4) + '</span>' : '') + '</b>' + (a.e1 ? '<p><span class="asof">Went well:</span> ' + esc(a.e1) + '</p>' : '') + (a.e2 ? '<p><span class="asof">Improve tomorrow:</span> ' + esc(a.e2) + '</p>' : '') + '</div>'; }).join('') + '</div>';
}
G.page('journal', 'Journal', '<path d="M5 4h11a3 3 0 0 1 3 3v13H8a3 3 0 0 1-3-3zM9 8h6M9 12h6"/>', pJournal, 'Life');

/* ================= HEALTH (27) ================= */
var hState = { tab: 'apple' };
var logSpec = [{ k: 'weight', l: 'Weight (kg)', t: 'number', min: 20, maxv: 300, half: 1 }, { k: 'body_fat', l: 'Body fat %', t: 'number', min: 1, maxv: 70, half: 1 }, { k: 'waist', l: 'Waist (cm)', t: 'number', min: 30, maxv: 250, half: 1 }, { k: 'chest', l: 'Chest (cm)', t: 'number', min: 30, maxv: 250, half: 1 }, { k: 'arms', l: 'Arms (cm)', t: 'number', min: 10, maxv: 100, half: 1 }, { k: 'steps', l: 'Steps', t: 'number', min: 0, maxv: 200000, half: 1 }, { k: 'sleep_hrs', l: 'Sleep (hours)', t: 'number', min: 0, maxv: 24, half: 1 }, { k: 'resting_hr', l: 'Resting heart rate', t: 'number', min: 20, maxv: 220, half: 1 }];
var ckSpec = [{ k: 'name', l: 'Check-up or reminder', req: true, max: 80, ph: 'e.g. Dentist, blood test, eye test' }, { k: 'due', l: 'Next due', t: 'date', req: true, half: 1 }, { k: 'every', l: 'Repeat every (months)', t: 'number', min: 0, maxv: 60, half: 1 }];
function healthLogs() { return R('health_log').sort(function (a, b) { return a.day < b.day ? -1 : 1; }); }
/* Apple Health overview (27 Dec, George: "an overview page where it tells you your resting heart rate, how many steps you've done, what activities you've done").
   Reads the health_log rows his HQ Health Shortcut sends through hq-feed (from 'Apple Health'). Read only: nothing is saved from here. */
function ahNum(v) { return Math.round(v).toLocaleString('en-GB'); }
function ahHrs(v) { var m = Math.round(v * 60); return Math.floor(m / 60) + 'h ' + (m % 60 ? (m % 60) + 'm' : ''); }
var AH = [
  { k: 'steps', l: 'Steps', f: function (x) { return ahNum(x.steps); }, w: ' steps' },
  { k: 'resting_hr', l: 'Resting heart rate', f: function (x) { return Math.round(x.resting_hr) + '<span> bpm</span>'; }, t: function (x) { return Math.round(x.resting_hr) + ' bpm'; } },
  { k: 'active_kcal', l: 'Active energy', f: function (x) { return ahNum(x.active_kcal) + '<span> kcal</span>'; }, t: function (x) { return ahNum(x.active_kcal) + ' kcal'; } },
  { k: 'weight', l: 'Weight', f: function (x) { return (Math.round(x.weight * 10) / 10) + '<span> kg</span>'; }, t: function (x) { return (Math.round(x.weight * 10) / 10) + ' kg'; } },
  // 29 Dec: his iPhone's Shortcuts has no Find Workouts action, so the Shortcut sends Exercise minutes (the green ring) only; the count is gone.
  { k: 'workout_mins', l: 'Exercise', f: function (x) { return ahNum(x.workout_mins) + '<span> min</span>'; }, t: function (x) { return ahNum(x.workout_mins) + ' min exercise'; } },
  { k: 'sleep_hrs', l: 'Sleep', f: function (x) { return ahHrs(x.sleep_hrs).trim(); }, t: function (x) { return ahHrs(x.sleep_hrs).trim() + ' sleep'; } }
];
function ahHas(x, m) { return x[m.k] != null || (m.also && x[m.also] != null); }
function ahText(x, m) { return m.t ? m.t(x) : m.f(x) + m.w; }
/* Health graphs (28 Dec, George: "throw some graphs in, so when we're scrolling down can compare the days, steps throughout the week, bit like what it does on your iPhone, but all under one roof").
   One chart per measure, days side by side, Week (Mon to Sun) or Month, arrows to go back. Reads every health_log row (Apple Health and anything he logs himself)
   plus water and protein from his daily basics. Read only. */
var ahView = { span: 'week', back: 0 };
var AHC = [
  { k: 'steps', l: 'Steps', u: ' steps', ty: 'bar', fmt: function (v) { return ahNum(v); }, none: 'Comes from your HQ Health Shortcut.' },
  { k: 'active_kcal', l: 'Active energy', u: ' kcal', ty: 'bar', fmt: function (v) { return ahNum(v); }, none: 'Comes from your HQ Health Shortcut.' },
  { k: 'resting_hr', l: 'Resting heart rate', u: ' bpm', ty: 'dot', fmt: function (v) { return Math.round(v); }, none: 'Comes from your HQ Health Shortcut.' },
  { k: 'weight', l: 'Weight', u: ' kg', ty: 'dot', fmt: function (v) { return Math.round(v * 10) / 10; }, none: 'Tap + Log to add your weight, or let your Shortcut send it.', log: true },
  { k: 'workout_mins', l: 'Exercise', u: ' min', ty: 'bar', fmt: function (v) { return ahNum(v); }, none: 'Exercise minutes come from your new HQ Health Shortcut. Once it is on your phone, each day\'s minutes show here.' },
  { k: 'sleep_hrs', l: 'Sleep', u: '', ty: 'bar', fmt: function (v) { return ahHrs(v).trim(); }, none: 'Sleep is not sent by your Shortcut yet. Once it is, each night\'s sleep shows here.' },
  { k: 'water', l: 'Water', u: ' L', ty: 'bar', fmt: function (v) { return Math.round(v * 10) / 10; }, none: 'Tap + 0.5 L in Today\'s basics and it shows here.' },
  { k: 'protein', l: 'Protein', u: ' g', ty: 'bar', fmt: function (v) { return ahNum(v); }, none: 'Tap + 30 g in Today\'s basics and it shows here.' }
];
// Like the iPhone: the last 7 or 30 days ending today, so the days line up side by side whatever day of the week it is. Arrows step back a whole period.
function ahRange() {
  var n = ahView.span === 'week' ? 7 : 30, d1 = G.addDays(G.today(), -n * ahView.back), d0 = G.addDays(d1, -(n - 1));
  var days = []; for (var d = d0; d <= d1; d = G.addDays(d, 1)) days.push(d);
  return { d0: d0, d1: d1, days: days };
}
function ahRangeLabel(rg) { return G.dname(rg.d0, { day: 'numeric', month: 'short' }) + ' to ' + G.dname(rg.d1, { day: 'numeric', month: 'short' }); }
function ahChart(m, rg, byDay, t, tgt) {
  var vals = rg.days.map(function (d) { var y = byDay[d]; return y && y[m.k] != null && y[m.k] !== '' && !isNaN(+y[m.k]) ? +y[m.k] : null; }), have = vals.filter(function (v) { return v != null; });
  var avg = have.length ? have.reduce(function (a, b) { return a + b; }, 0) / have.length : null;
  var W = 320, H = 130, pad = 6, n = rg.days.length, cw = W / n, bw = Math.max(3, Math.min(26, cw * 0.62));
  var lo = 0, hi = have.length ? Math.max.apply(null, have) : 1;
  if (m.ty === 'dot' && have.length) { var pts = have.concat(tgt != null ? [tgt] : []), mn = Math.min.apply(null, pts), mx = Math.max.apply(null, pts), sp = Math.max(mx - mn, m.k === 'weight' ? 2 : 6); lo = mn - sp * 0.35; hi = mx + sp * 0.35; }
  if (hi <= lo) hi = lo + 1;
  var Y = function (v) { return pad + (H - pad * 2) * (1 - (v - lo) / (hi - lo)); };
  var X = function (i) { return cw * i + cw / 2; };
  var marks = '', line = '';
  vals.forEach(function (v, i) {
    var d = rg.days[i], cls = (d === t ? ' now' : '') + (d > t ? ' fut' : '');
    if (m.ty === 'bar') marks += v != null && v > 0 ? '<rect class="ahc-b' + cls + '" x="' + (X(i) - bw / 2).toFixed(1) + '" y="' + Y(v).toFixed(1) + '" width="' + bw.toFixed(1) + '" height="' + Math.max(1, H - pad - Y(v)).toFixed(1) + '" rx="' + Math.min(4, bw / 3).toFixed(1) + '"/>' : '<rect class="ahc-nil' + cls + '" x="' + (X(i) - bw / 2).toFixed(1) + '" y="' + (H - pad - 2) + '" width="' + bw.toFixed(1) + '" height="2" rx="1"/>';
    else if (v != null) { marks += '<circle class="ahc-d' + cls + '" cx="' + X(i).toFixed(1) + '" cy="' + Y(v).toFixed(1) + '" r="' + (n > 10 ? 3 : 4.5) + '"/>'; line += (line ? ' L' : 'M') + X(i).toFixed(1) + ' ' + Y(v).toFixed(1); }
  });
  var guide = avg != null && m.ty === 'bar' ? '<line class="ahc-avg" x1="0" x2="' + W + '" y1="' + Y(avg).toFixed(1) + '" y2="' + Y(avg).toFixed(1) + '"/>' : '';
  if (tgt != null && m.ty === 'dot' && have.length) guide += '<line class="ahc-tgt" x1="0" x2="' + W + '" y1="' + Y(tgt).toFixed(1) + '" y2="' + Y(tgt).toFixed(1) + '"/>';
  var hits = rg.days.map(function (d, i) { return '<rect class="ahc-hit" data-ahi="' + i + '" x="' + (cw * i).toFixed(1) + '" y="0" width="' + cw.toFixed(1) + '" height="' + H + '"/>'; }).join('');
  var labs = rg.days.map(function (d, i) { var show = n <= 7 || (n - 1 - i) % 7 === 0; return show ? '<span style="left:' + (X(i) / W * 100).toFixed(2) + '%"' + (d === t ? ' class="now"' : '') + '>' + (n <= 7 ? G.dname(d, { weekday: 'short' }).slice(0, 3) : +d.slice(8)) + '</span>' : ''; }).join('');
  var tips = rg.days.map(function (d, i) { var v = vals[i]; return G.dname(d, { weekday: 'short', day: 'numeric', month: 'short' }) + ': ' + (v == null ? (d > t ? 'still to come' : 'nothing yet') : m.fmt(v) + m.u); });
  var sub = avg == null ? 'Nothing in these ' + rg.days.length + ' days, ' + ahRangeLabel(rg) : (have.length > 1 ? 'Daily average, ' : '') + ahRangeLabel(rg) + (tgt != null && m.ty === 'dot' ? ', target ' + m.fmt(tgt) + m.u : '');
  return '<div class="box ahc" data-ahc="' + m.k + '" data-tips="' + esc(JSON.stringify(tips)) + '">' + (m.log ? '<button class="btn sm ghost ahc-act" id="lAdd2">+ Log</button>' : '') + '<div class="ahc-h"><small>' + m.l + '</small><b class="ahc-v">' + (avg == null ? '<span class="ah-no">None yet</span>' : m.fmt(avg) + '<span>' + m.u + '</span>') + '</b><em class="ahc-s">' + sub + '</em></div>' +
    '<div class="ahc-plot"><svg viewBox="0 0 ' + W + ' ' + H + '" preserveAspectRatio="none" role="img" aria-label="' + esc(m.l + ', ' + ahRangeLabel(rg)) + '">' + guide + (line ? '<path class="ahc-l" d="' + line + '"/>' : '') + marks + hits + '</svg><div class="ahc-x">' + labs + '</div></div></div>';
}
function ahCharts(rows, tg) {
  var t = G.today(), rg = ahRange(), byDay = {}, ever = {};
  rows.forEach(function (r) { var o = byDay[r.day] = byDay[r.day] || {}; Object.keys(r.data || {}).forEach(function (k) { var v = r.data[k]; if (v != null && v !== '' && typeof v !== 'object') { o[k] = v; ever[k] = 1; } }); });
  var cards = AHC.map(function (m) {
    var never = !ever[m.k];
    if (never) return '<div class="box ahc ahc-off" data-ahc="' + m.k + '">' + (m.log ? '<button class="btn sm ghost ahc-act" id="lAdd2">+ Log</button>' : '') + '<div class="ahc-h"><small>' + m.l + '</small><b class="ahc-v"><span class="ah-no">Not sent yet</span></b><em class="ahc-s">' + m.none + '</em></div><div class="ahc-plot"><div class="ahc-ghost"></div></div></div>';
    return ahChart(m, rg, byDay, t, m.k === 'weight' && tg && tg.weight ? +tg.weight : null);
  });
  return '<div class="ahc-top" id="ahCharts"><h3 class="ah-h">' + (ahView.back ? 'Earlier ' : 'Last ') + rg.days.length + ' days</h3><div class="ahc-nav">' + G.tabs('ahSpan', [['week', '7 days'], ['month', '30 days']], ahView.span) +
    '<button class="btn sm ghost" id="ahPrev" aria-label="Earlier">&#8249;</button><span class="ahc-rg" id="ahRg">' + ahRangeLabel(rg) + '</span><button class="btn sm ghost" id="ahNext" aria-label="Later"' + (ahView.back ? '' : ' disabled') + '>&#8250;</button></div></div>' +
    '<div class="ahc-grid">' + cards.join('') + '</div>';
}
function ahWire(body) {
  $$('#ahSpan [data-tab]', body).forEach(function (b) { b.addEventListener('click', function () { ahView.span = b.dataset.tab; ahView.back = 0; G.render(); }); });
  var pv = $('#ahPrev', body), nx = $('#ahNext', body);
  if (pv) pv.addEventListener('click', function () { ahView.back++; G.render(); });
  if (nx) nx.addEventListener('click', function () { if (ahView.back) { ahView.back--; G.render(); } });
  // Hover (mouse) or tap a day to read its number, like the iPhone.
  $$('.ahc[data-tips]', body).forEach(function (c) {
    var tips = JSON.parse(c.dataset.tips), s = $('.ahc-s', c), s0 = s.innerHTML;
    var show = function (i) { s.textContent = tips[i]; c.classList.add('pick'); $$('.ahc-hit', c).forEach(function (h) { h.classList.toggle('on', +h.dataset.ahi === i); }); };
    var hide = function () { s.innerHTML = s0; c.classList.remove('pick'); $$('.ahc-hit.on', c).forEach(function (h) { h.classList.remove('on'); }); };
    $$('.ahc-hit', c).forEach(function (h) { h.addEventListener('pointerenter', function (e) { if (e.pointerType === 'mouse') show(+h.dataset.ahi); }); h.addEventListener('click', function () { show(+h.dataset.ahi); }); });
    c.addEventListener('pointerleave', function (e) { if (e.pointerType === 'mouse') hide(); });
  });
}
// Today's basics: the old Today tab, cut down to one strip (water, protein, medication, supplements). Targets open from a button.
function hBasics(d, tg) {
  var it = function (lab, val, btns, ok) { return '<div class="hb' + (ok ? ' ok' : '') + '"><small>' + lab + '</small><b>' + val + '</b><span class="hb-b">' + btns + '</span></div>'; };
  return '<div class="box hb-box" id="hBasics"><div class="box-h"><h2>Today\'s basics</h2><div class="r"><button class="btn sm ghost" id="tEdit">Targets</button></div></div><div class="hb-row">' +
    it('Water', (d.water || 0) + '<span> / ' + tg.water + ' L</span>', '<button class="linkb" id="w5">+ 0.5 L</button><button class="linkb" id="wm">undo</button>', (d.water || 0) >= tg.water) +
    it('Protein', (d.protein || 0) + '<span> / ' + tg.protein + ' g</span>', '<button class="linkb" id="p30">+ 30 g</button><button class="linkb" id="pm">undo</button>', (d.protein || 0) >= tg.protein) +
    it('Medication', d.meds ? 'Taken' : 'Not yet', '<button class="linkb" id="md">' + (d.meds ? 'Undo' : 'Mark taken') + '</button>', d.meds) +
    it('Supplements', d.supps ? 'Taken' : 'Not yet', '<button class="linkb" id="sp">' + (d.supps ? 'Undo' : 'Mark taken') + '</button>', d.supps) + '</div></div>';
}
// Apple Health today: status, the six tiles, and the 7 day list and Shortcut list for lower down.
function appleTop(logs) {
  var t = G.today(), ap = logs.filter(function (r) { return r.data && r.data.from === 'Apple Health'; });
  if (!ap.length) return { ap: ap, html: G.connecting('Apple Health', 'A Shortcut on your iPhone sends today\'s steps, active energy, resting heart rate and weight here each time it runs. Your health data stays in your own HQ and is never sent anywhere else.', 'The first send from the HQ Health Shortcut on your iPhone') + '<p class="note">It uses the same device key as the Key idea shortcut, made in Settings.</p>' };
  var stamp = function (r) { return r.updated_at || r.created_at || ''; };
  var newest = ap.slice().sort(function (a, b) { return stamp(a) < stamp(b) ? 1 : -1; })[0], at = stamp(newest) ? G.L(new Date(stamp(newest))) : null;
  var latest = ap[ap.length - 1], x = latest.data, isToday = latest.day === t;
  var sent = AH.filter(function (m) { return ap.some(function (r) { return ahHas(r.data, m); }); }), missing = AH.filter(function (m) { return sent.indexOf(m) < 0; });
  var gap = at ? G.diffDays(at.day, t) : 0;
  var when = at ? (at.day === t ? 'today at ' + at.hm : at.day === G.addDays(t, -1) ? 'yesterday at ' + at.hm : G.dname(at.day, { weekday: 'short', day: 'numeric', month: 'short' }) + ' at ' + at.hm) : '';
  var dayLab = isToday ? 'Today' : G.dname(latest.day, { weekday: 'short', day: 'numeric', month: 'short' });
  var days = []; for (var i = 0; i < 7; i++) days.push(G.addDays(t, -i));
  var byDay = {}; ap.forEach(function (r) { byDay[r.day] = r.data; });
  var wk = days.map(function (d) { return byDay[d]; }).filter(Boolean);
  var avg = function (k) { var v = wk.filter(function (y) { return y[k] != null; }).map(function (y) { return +y[k]; }); return v.length ? v.reduce(function (a, b) { return a + b; }, 0) / v.length : null; };
  var sub = function (m) {
    if (!ahHas(x, m)) return ap.some(function (r) { return ahHas(r.data, m); }) ? 'Nothing for ' + (isToday ? 'today' : 'this day') + ' yet' : 'Your Shortcut does not send this yet';
    if (m.k === 'weight') { var w0 = logs.filter(function (r) { return r.data.weight != null && r.day <= G.addDays(latest.day, -7); }).slice(-1)[0]; if (!w0) return 'Latest from Apple Health'; var dw = Math.round((x.weight - w0.data.weight) * 10) / 10; return dw ? Math.abs(dw) + ' kg ' + (dw > 0 ? 'up' : 'down') + ' on a week ago' : 'Same as a week ago'; }
    var a = avg(m.k); return a != null && wk.length > 1 ? '7 day average ' + (m.k === 'sleep_hrs' ? ahHrs(a).trim() : ahNum(a)) : '&nbsp;';
  };
  var maxSteps = Math.max.apply(null, days.map(function (d) { return byDay[d] && byDay[d].steps != null ? +byDay[d].steps : 0; }).concat([1]));
  return { ap: ap,
    html: '<div class="box ah-top"><div class="box-h"><h2>Apple Health</h2><div class="r"><span class="chip ' + (gap > 2 ? 'warnc' : 'real') + '" id="ahState">' + (gap > 2 ? 'No new data for ' + gap + ' days' : 'Connected') + '</span></div></div>' +
      '<p class="ah-meta">Last received <b id="ahWhen">' + esc(when) + '</b> from your HQ Health Shortcut. The numbers for a day keep updating each time it runs.' + (gap > 2 ? ' Open WhatsApp with your phone unlocked and it will send again.' : '') + '</p></div>' +
      '<h3 class="ah-h">' + esc(dayLab) + '</h3>' +
      '<div class="kpis ah-k" id="ahKpis">' + AH.map(function (m) { var has = ahHas(x, m); return kpi(m.l, has ? m.f(x) : '<span class="ah-no">' + (sent.indexOf(m) >= 0 ? 'None yet' : 'Not sent yet') + '</span>', sub(m)); }).join('') + '</div>',
    days: '<div class="box"><div class="box-h"><h2>Day by day <span>last 7 days</span></h2></div><ul class="lines ah-days" id="ahDays">' + days.map(function (d) { var y = byDay[d]; return '<li><span class="ah-d"><b>' + G.dname(d, { weekday: 'short' }) + '</b> ' + G.dname(d, { day: 'numeric', month: 'short' }) + '</span><span class="ah-v">' + (y ? sent.filter(function (m) { return ahHas(y, m); }).map(function (m) { return '<span>' + ahText(y, m) + '</span>'; }).join('') + (y.steps != null ? '<i class="ah-bar"><i style="width:' + Math.round(+y.steps / maxSteps * 100) + '%"></i></i>' : '') : '<span class="ah-nil">Nothing sent</span>') + '</span></li>'; }).join('') + '</ul></div>',
    sent: '<div class="box"><div class="box-h"><h2>What your Shortcut sends</h2></div><ul class="lines" id="ahSent">' + AH.map(function (m) { var ok = sent.indexOf(m) >= 0; return '<li><span class="grow">' + m.l + '</span><span class="chip' + (ok ? ' real' : '') + '">' + (ok ? 'Sent' : 'Not sent yet') + '</span></li>'; }).join('') + '</ul>' +
      (missing.length ? '<p class="note">' + missing.map(function (m) { return m.l; }).join(' and ') + (missing.length > 1 ? ' are' : ' is') + ' not in your Shortcut yet.</p>' : '') + '</div>' };
}
/* Health page (28 Dec, George: "make the health section go right to the front, then it'd be reminders. And then the body section, I reckon we could get that in with the
   Apple Health. That could be a graph ... less tabs. And then today ... put that under one of them, or try and shorten it down").
   Two tabs: Health (Apple Health today, today's basics, the graphs, last 7 days, body log) and Reminders. */
function pHealth(pg) {
  var t = G.today(), hd = R('health_day').filter(function (r) { return r.day === t; })[0], d = hd ? hd.data : {}, tg = G.pref('health_targets') || { water: 3, protein: 180 };
  if (hState.tab !== 'remind') hState.tab = 'apple';
  G.head('Body, daily basics and reminders. No diagnoses.', 'Health');
  pg.innerHTML = G.tabs('hTabs', [['apple', 'Health'], ['remind', 'Reminders']], hState.tab) + '<div id="hBody" style="margin-top:16px"></div>';
  G.wireTabs(pg, hState, 'tab');
  var body = $('#hBody'), logs = healthLogs(), last = logs.filter(function (r) { return r.data.weight; }).slice(-1)[0];
  var save = function (patch) { var nd = Object.assign({}, d, patch); return saveRec('health_day', nd, { id: hd && hd.id, day: t }).then(function () { G.render(); }).catch(G.fail); };
  if (hState.tab === 'remind') {
    var cs = R('checkup').sort(function (a, b) { return a.data.due < b.data.due ? -1 : 1; });
    body.innerHTML = '<div class="box"><div class="box-h"><h2>Check-ups and reminders</h2><div class="r"><button class="btn sm" id="cAdd">+ Reminder</button></div></div>' + (cs.length ? '<ul class="lines">' + cs.map(function (c) { var late = c.data.due < t, soon = !late && G.diffDays(t, c.data.due) <= 14; return '<li><span class="grow clk" data-ck="' + c.id + '"><b>' + esc(c.data.name) + '</b><br><span class="asof">' + (c.data.every ? 'every ' + c.data.every + ' months' : 'one-off') + '</span></span><span class="chip ' + (late ? 'badc' : soon ? 'warnc' : '') + '">' + (late ? 'Overdue ' : 'Due ') + short(c.data.due) + '</span><button class="btn sm ghost" data-ckd="' + c.id + '">Done</button></li>'; }).join('') + '</ul>' : empty('Add the dentist, blood tests, eye tests and anything else you need reminding of.')) + '</div>';
    $('#cAdd').addEventListener('click', function () { editRec('checkup', 'reminder', ckSpec, null, { def: { every: 6 } }); });
    $$('[data-ck]', body).forEach(function (el) { el.addEventListener('click', function () { editRec('checkup', 'reminder', ckSpec, byId(el.dataset.ck)); }); });
    $$('[data-ckd]', body).forEach(function (b) { b.addEventListener('click', function () { var c = byId(b.dataset.ckd), d2 = Object.assign({}, c.data, { last: t }); if (c.data.every) { var dt = new Date(t + 'T12:00:00Z'); dt.setUTCMonth(dt.getUTCMonth() + +c.data.every); d2.due = dt.toISOString().slice(0, 10); saveRec('checkup', d2, { id: c.id }).then(function () { G.toast('Next one ' + short(d2.due)); G.render(); }).catch(G.fail); } else delRec(c.id).then(function () { G.toast('Done'); G.render(); }).catch(G.fail); }); });
    return;
  }
  var top = appleTop(logs);
  var rows = logs.concat(R('health_day').map(function (r) { return { day: r.day, data: { water: r.data.water, protein: r.data.protein } }; }));
  var logBox = '<div class="box" id="hLog"><div class="box-h"><h2>Body log <span>weight and measurements</span></h2><div class="r"><button class="btn sm ghost" id="lAdd3">+ Log</button></div></div>' + (logs.length ? '<ul class="lines" id="hLogL">' + logs.slice().reverse().slice(0, 60).map(function (r, k) { var x = r.data; return '<li class="clk" data-hl="' + r.id + '"' + (k >= 10 ? ' hidden' : '') + '><span class="grow"><b>' + G.dname(r.day, { weekday: 'short', day: 'numeric', month: 'short' }) + '</b><br><span class="asof">' + ['weight:kg', 'body_fat:% fat', 'waist:cm waist', 'chest:cm chest', 'arms:cm arms', 'steps: steps', 'sleep_hrs:h sleep', 'resting_hr: bpm'].map(function (k) { var p = k.split(':'); return x[p[0]] != null ? x[p[0]] + p[1] : null; }).filter(Boolean).join(' · ') + (x.from ? ' · ' + esc(x.from) : '') + '</span></span></li>'; }).join('') + '</ul>' + (logs.length > 10 ? '<button class="linkb" id="hLogMore">Show all ' + Math.min(logs.length, 60) + '</button>' : '') : '<div class="empty sm">Nothing logged yet. Tap + Log for your weight, waist and the rest.</div>') + '</div>';
  body.innerHTML = top.html + hBasics(d, tg) + ahCharts(rows, tg) +
    '<div class="dash ah-low"><div class="col">' + (top.days || '') + (top.sent || '') + '</div><div class="col">' + logBox + '</div></div>';
  var step = function (k, by) { var v = Math.max(0, Math.round(((d[k] || 0) + by) * 10) / 10); var p = {}; p[k] = v; save(p); };
  $('#w5').addEventListener('click', function () { step('water', 0.5); }); $('#wm').addEventListener('click', function () { step('water', -0.5); });
  $('#p30').addEventListener('click', function () { step('protein', 30); }); $('#pm').addEventListener('click', function () { step('protein', -30); });
  $('#md').addEventListener('click', function () { save({ meds: !d.meds }); }); $('#sp').addEventListener('click', function () { save({ supps: !d.supps }); });
  $('#tEdit').addEventListener('click', function () {
    G.openDrawer('<h3>Daily targets</h3><div class="row2"><label class="fl"><span>Water (litres)</span><input class="in" id="tW" inputmode="decimal" value="' + tg.water + '"></label><label class="fl"><span>Protein (g)</span><input class="in" id="tP" inputmode="numeric" value="' + tg.protein + '"></label></div><div class="row2"><label class="fl"><span>Target weight (kg)</span><input class="in" id="tKg" inputmode="decimal" value="' + (tg.weight || '') + '"></label><div></div></div>' +
      (last ? '<p class="note">Latest weight ' + last.data.weight + ' kg, ' + short(last.day) + (tg.weight ? ', ' + Math.abs(Math.round((last.data.weight - tg.weight) * 10) / 10) + ' kg ' + (last.data.weight > tg.weight ? 'to go' : 'under target') : '') + '.</p>' : '') +
      '<div class="btns"><button class="btn" id="tSave">Save targets</button></div>', function (dr) {
      $('#tSave', dr).addEventListener('click', function () { var w = num($('#tW', dr).value), p = num($('#tP', dr).value), kg = num($('#tKg', dr).value); if (!(w > 0) || !(p > 0)) return G.toast('Check the targets'); G.setPref('health_targets', { water: w, protein: p, weight: kg > 0 ? kg : null }).then(function () { G.closeDrawer(); G.toast('Saved'); G.render(); }).catch(G.fail); });
    });
  });
  var openLog = function (r) { editRec('health_log', 'log', [{ k: 'day', l: 'Day', t: 'date', req: true }].concat(logSpec), r, { def: { day: G.today() }, day: function (d2) { return d2.day; }, check: function (d2) { return d2.day > G.today() ? 'That day is in the future' : null; } }); };
  var logToday = function () { var ex = logs.filter(function (r) { return r.day === t; })[0]; openLog(ex ? Object.assign({}, ex, { data: Object.assign({ day: ex.day }, ex.data) }) : null); };
  ['#lAdd2', '#lAdd3'].forEach(function (s) { var b = $(s, body); if (b) b.addEventListener('click', logToday); });
  $$('[data-hl]', body).forEach(function (el) { el.addEventListener('click', function () { var r = byId(el.dataset.hl); openLog(Object.assign({}, r, { data: Object.assign({ day: r.day }, r.data) })); }); });
  var more = $('#hLogMore', body); if (more) more.addEventListener('click', function () { $$('#hLogL li[hidden]', body).forEach(function (li) { li.hidden = false; }); more.remove(); });
  ahWire(body);
}
G.page('health', 'Health', '<path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z"/>', pHealth, 'Life');

/* ================= DELEGATION (21) ================= */
var delSpec = G.delSpec = [{ k: 'task', l: 'What', req: true, max: 160 }, { k: 'who', l: 'Who', req: true, max: 60, half: 1 }, { k: 'due', l: 'By when', t: 'date', req: true, half: 1 }, { k: 'chase', l: 'Chase on', t: 'date', half: 1 }, { k: 'status', l: 'Status', t: 'select', o: ['Open', 'Done'], half: 1 }, { k: 'notes', l: 'Notes', t: 'textarea', h: 70 }];
// 31 Dec: the PA page (pa.js) wraps this list as its Delegated tab.
function pDelegate(pg) { if (G.paPage && !(G.isViewer() && !G.isPA())) return G.paPage(pg, pDelegList); return pDelegList(pg); }   // a coach's view-only login keeps the plain list
function pDelegList(pg) {
  var t = G.today(), all = R('deleg'), open = all.filter(function (r) { return r.data.status !== 'Done'; });
  var chase = open.filter(function (r) { return r.data.chase && r.data.chase <= t; }), late = open.filter(function (r) { return r.data.due < t; });
  G.head('Who is doing what, by when', 'PA');
  var row = function (r) { var d = r.data; return '<li><span class="grow clk" data-dl="' + r.id + '"><b>' + esc(d.task) + '</b><br><span class="asof">' + esc(d.who) + ' · by ' + short(d.due) + (G.delegFrom ? G.delegFrom(d) : '') + (d.chase ? ' · chase ' + short(d.chase) : '') + ((d.log || []).length ? ' · chased ' + d.log.length + 'x' : '') + '</span></span>' + (d.status === 'Done' ? '<span class="chip real">Done</span>' : '<button class="btn sm ghost" data-chased="' + r.id + '">Chased</button><button class="btn sm" data-ddone="' + r.id + '">Done</button>') + '</li>'; };
  pg.innerHTML = '<div class="kpis">' + kpi('Open', open.length, 'delegated tasks', 1) + kpi('Chase today', chase.length, chase.length ? 'tap Chased once done' : 'nothing to chase') + kpi('Overdue', late.length, late.length ? 'past their date' : 'all on time') + kpi('Done', all.length - open.length, 'all time') + '</div>' +
    '<div class="btns" style="margin-bottom:14px"><button class="btn sm" id="dlAdd">+ Delegate something</button>' + (G.delegPickBtn ? G.delegPickBtn() : '') + '</div>' +
    (all.length ? [['Chase today', chase], ['Overdue', late.filter(function (r) { return chase.indexOf(r) < 0; })], ['Open', open.filter(function (r) { return chase.indexOf(r) < 0 && late.indexOf(r) < 0; })], ['Done recently', all.filter(function (r) { return r.data.status === 'Done'; }).slice(-10)]].map(function (g) { return g[1].length ? '<div class="box" style="margin-bottom:14px"><div class="box-h"><h2>' + g[0] + ' <span>' + g[1].length + '</span></h2></div><ul class="lines">' + g[1].map(row).join('') + '</ul></div>' : ''; }).join('') : '<div class="box">' + empty('Log anything you hand to Danielle, the team or a supplier, with a date to chase.') + '</div>');
  $('#dlAdd').addEventListener('click', function () { editRec('deleg', 'delegated task', delSpec, null, { def: { status: 'Open', due: G.addDays(t, 2), chase: G.addDays(t, 1) } }); });
  $$('[data-dl]', pg).forEach(function (el) { el.addEventListener('click', function () { editRec('deleg', 'delegated task', delSpec, byId(el.dataset.dl)); }); });
  $$('[data-chased]', pg).forEach(function (b) { b.addEventListener('click', function () { var r = byId(b.dataset.chased), d = Object.assign({}, r.data, { log: (r.data.log || []).concat([t]), chase: G.addDays(t, 2) }); saveRec('deleg', d, { id: r.id }).then(function () { G.toast('Chased. Next chase ' + short(d.chase)); G.render(); }).catch(G.fail); }); });
  $$('[data-ddone]', pg).forEach(function (b) { b.addEventListener('click', function () { var r = byId(b.dataset.ddone); saveRec('deleg', Object.assign({}, r.data, { status: 'Done', done: t }), { id: r.id }).then(function () { G.toast('Done'); G.render(); }).catch(G.fail); }); });
}
/* 31 Dec, George: "On this delegate section, can I change that to PA?" The page key stays 'delegate' (menu order and links keep working). */
G.page('delegate', 'PA', '<circle cx="9" cy="8" r="3"/><path d="M3 20c0-3 3-5 6-5s6 2 6 5M16 11l2 2 4-4"/>', pDelegate, 'Life');

/* ================= DOCUMENT VAULT (22) ================= */
var DOC_C = ['Property', 'Insurance', 'Contract', 'Statement', 'Vehicle', 'Tax', 'Personal', 'Other'];
var docSpec = [{ k: 'title', l: 'Document', req: true, max: 120 }, { k: 'cat', l: 'Type', t: 'select', o: DOC_C, half: 1 }, { k: 'renewal', l: 'Renewal or expiry', t: 'date', half: 1 }, { k: 'notes', l: 'Notes', t: 'textarea', h: 60 }];
G.storage = function (m, p, b, t) { return storage(m, p, b, t); };
function storage(method, path, body, type) { if (G.isViewer && G.isViewer() && !(G.isPA && G.isPA() && method === 'POST' && /^object\/(sign\/)?vault\/pa\//.test(path) && path.indexOf('..') < 0)) return Promise.reject(new Error('View only')); return G.token().then(function (tk) { return fetch(G.SB + '/storage/v1/' + path, { method: method, headers: Object.assign({ apikey: G.KEY, Authorization: 'Bearer ' + tk }, type ? { 'content-type': type } : {}), body: body }); }).then(function (r) { if (!r.ok) return r.text().then(function (t) { throw new Error('Upload failed: ' + t.slice(0, 80)); }); return r; }); }
var vState = { cat: 'All' };
function pVault(pg) {
  var t = G.today(), docs = R('doc').sort(function (a, b) { return a.created_at < b.created_at ? 1 : -1; });
  var due = docs.filter(function (r) { return r.data.renewal && r.data.renewal >= t && G.diffDays(t, r.data.renewal) <= 60; }), past = docs.filter(function (r) { return r.data.renewal && r.data.renewal < t; });
  var list = vState.cat === 'All' ? docs : docs.filter(function (r) { return r.data.cat === vState.cat; });
  G.head('Private documents, with renewal reminders', 'Vault');
  pg.innerHTML = '<div class="kpis">' + kpi('Documents', docs.length, 'stored privately', 1) + kpi('Renewing soon', due.length, 'in the next 60 days') + kpi('Expired', past.length, past.length ? 'check these' : 'none') + kpi('Types', DOC_C.filter(function (c) { return docs.some(function (r) { return r.data.cat === c; }); }).length, '') + '</div>' +
    '<div class="dash"><div class="col"><div class="box"><div class="box-h"><h2>Add a document</h2></div>' + G.formHtml(docSpec, { cat: 'Insurance' }) + '<label class="fl"><span>File (PDF or photo, up to 25 MB)</span><input type="file" id="vF" accept=".pdf,image/*,.doc,.docx,.xls,.xlsx"></label><button class="btn" id="vUp">Save to vault</button></div></div>' +
    '<div class="col"><div class="box"><div class="box-h"><h2>Documents</h2><div class="r"><select class="sel mini" id="vCat">' + ['All'].concat(DOC_C).map(function (c) { return '<option' + (c === vState.cat ? ' selected' : '') + '>' + c + '</option>'; }).join('') + '</select></div></div>' + (list.length ? '<ul class="lines">' + list.map(function (r) { var d = r.data, soon = d.renewal && d.renewal >= t && G.diffDays(t, d.renewal) <= 60, old = d.renewal && d.renewal < t; return '<li><span class="grow"><b>' + esc(d.title) + '</b> <span class="chip">' + esc(d.cat) + '</span>' + (d.by === 'pa' ? ' <span class="chip real">PA</span>' : '') + (soon ? ' <span class="chip warnc">Renews ' + short(d.renewal) + '</span>' : old ? ' <span class="chip badc">Expired ' + short(d.renewal) + '</span>' : '') + '<br><span class="asof">' + (d.name ? esc(d.name) + ' · ' + Math.round((d.size || 0) / 1024) + ' KB · ' : '') + 'added ' + short(r.created_at.slice(0, 10)) + '</span></span>' + (d.path ? '<button class="btn sm ghost" data-vopen="' + r.id + '">Open</button>' : '') + '<button class="btn sm ghost" data-vdel="' + r.id + '">Delete</button></li>'; }).join('') + '</ul>' : '<div class="empty sm">Nothing here yet.</div>') + '</div></div></div>';
  G.wireAreas(pg);
  $('#vCat').addEventListener('change', function () { vState.cat = this.value; G.render(); });
  $('#vUp').addEventListener('click', function () {
    var d = G.formRead(docSpec, pg); if (!d) return; var f = $('#vF').files[0], btn = this;
    if (f && f.size > 25 * 1024 * 1024) return G.toast('That file is over 25 MB');
    btn.disabled = true; btn.textContent = 'Saving...';
    var path = f ? crypto.randomUUID() + '/' + f.name.replace(/[^A-Za-z0-9._-]+/g, '_').slice(-80) : null;
    (f ? storage('POST', 'object/vault/' + path, f, f.type || 'application/octet-stream') : Promise.resolve())
      .then(function () { return saveRec('doc', Object.assign(d, f ? { path: path, name: f.name, size: f.size, mime: f.type } : {})); })
      .then(function () { G.toast('Saved to vault'); G.render(); }).catch(function (e) { btn.disabled = false; btn.textContent = 'Save to vault'; G.fail(e); });
  });
  $$('[data-vopen]', pg).forEach(function (b) { b.addEventListener('click', function () { var r = byId(b.dataset.vopen), w = window.open('', '_blank'); storage('POST', 'object/sign/vault/' + r.data.path, JSON.stringify({ expiresIn: 120 }), 'application/json').then(function (res) { return res.json(); }).then(function (j) { var u = G.fileUrl ? G.fileUrl(j.signedURL) : G.SB + '/storage/v1' + j.signedURL; if (w) w.location = u; else location.href = u; }).catch(function (e) { if (w) w.close(); G.fail(e); }); }); });
  $$('[data-vdel]', pg).forEach(function (b) { b.addEventListener('click', function () { var r = byId(b.dataset.vdel); if (!confirm('Delete ' + r.data.title + '? The file is removed for good.')) return; (r.data.path ? storage('DELETE', 'object/vault/' + r.data.path) : Promise.resolve()).then(function () { return delRec(r.id); }).then(function () { G.toast('Deleted'); G.render(); }).catch(G.fail); }); });
}
G.page('vault', 'Vault', '<rect x="4" y="5" width="16" height="15" rx="2"/><circle cx="12" cy="12.5" r="3"/><path d="M12 9.5V8M8 20v1M16 20v1"/>', pVault, 'Life');

/* ================= NEWS (18) ================= */
var nState = { topic: 'All', data: null, at: 0 };
function pNews(pg) {
  G.head('UK economy, rates, property, AI, tax and local', 'News');
  var draw = function () {
    var d = nState.data; if (!d) { pg.innerHTML = '<div class="empty">Loading the news...</div>'; return; }
    var topics = ['All', 'Economy', 'Rates', 'Property', 'Tech and AI', 'Tax', 'Surrey', 'Heathrow area'];
    var items = d.items.filter(function (i) { return nState.topic === 'All' || i.topic === nState.topic; }).sort(function (a, b) { return (b.at || '') < (a.at || '') ? -1 : 1; });
    pg.innerHTML = '<div class="btns" style="margin-bottom:14px">' + topics.map(function (t) { return '<button class="opt2' + (t === nState.topic ? ' on' : '') + '" data-nt="' + t + '">' + t + '</button>'; }).join('') + '</div><div class="box">' + (items.length ? '<ul class="lines news">' + items.slice(0, 60).map(function (i) { return '<li><span class="grow"><a href="' + esc(i.link) + '" target="_blank" rel="noopener">' + esc(i.t) + '</a><br><span class="asof">' + esc(i.src) + ' · ' + esc(i.topic) + (i.at ? ' · ' + G.dname(G.L(new Date(i.at)).day, { day: 'numeric', month: 'short' }) + ' ' + G.L(new Date(i.at)).hm : '') + '</span></span></li>'; }).join('') + '</ul>' : '<div class="empty sm">No stories right now' + (nState.topic === 'Property' ? ': the property source is not answering. A second source is on the list.' : '.') + '</div>') + '</div><p class="note" style="margin-top:10px">Headlines and links from public feeds, updated hourly. Fetched ' + G.L(new Date(d.fetched_at)).hm + '.</p>';
    $$('[data-nt]', pg).forEach(function (b) { b.addEventListener('click', function () { nState.topic = b.dataset.nt; draw(); }); });
  };
  draw();
  if (!nState.data || Date.now() - nState.at > 30 * 60000) G.fn('hq-feed', { action: 'news' }).then(function (d) { nState.data = d; nState.at = Date.now(); if (location.hash.indexOf('#news') === 0) draw(); }).catch(function () { pg.innerHTML = '<div class="empty">The news is not loading right now.</div>'; });
}
G.page('news', 'News', '<path d="M4 5h13v14H6a2 2 0 0 1-2-2zM17 9h3v8a2 2 0 0 1-2 2M7 9h7M7 13h7M7 16h4"/>', pNews, 'Insight');

/* ================= ALERTS (24) ================= */
var ADEF = { low_cash: 5000, renew_days: 30, stale_days: 7, savings: true, bills: true, spend: true, deleg: true, goals: true };
function alertCfg() { return Object.assign({}, ADEF, G.pref('alerts') || {}); }
function alerts() {
  var c = alertCfg(), t = G.today(), out = [];
  var f = G.on('focus') ? G.forecast(90) : null; if (f && f.low.v < c.low_cash) out.push({ lv: 'bad', t: 'Low cash: ' + money(f.low.v) + ' by ' + short(f.low.d), go: '#focus' });
  if (c.savings && G.on('pots')) D.pots.forEach(function (p) { var pc = G.potCalc(p); if (pc.short > 0 && !pc.done) out.push({ lv: 'warn', t: p.name + ' is behind plan', go: '#pots' }); });
  if (G.on('household')) R('bill').forEach(function (b) { if (b.data.renewal && b.data.renewal >= t && G.diffDays(t, b.data.renewal) <= c.renew_days) out.push({ lv: 'warn', t: b.data.name + ' renews ' + short(b.data.renewal), go: '#household' }); if (c.bills && (b.data.history || []).length && +b.data.amount > +b.data.history[b.data.history.length - 1].amount) out.push({ lv: 'warn', t: b.data.name + ' went up to ' + money(b.data.amount, 1), go: '#household' }); });
  if (G.on('vault')) R('doc').forEach(function (d) { if (d.data.renewal && d.data.renewal >= t && G.diffDays(t, d.data.renewal) <= c.renew_days) out.push({ lv: 'warn', t: d.data.title + ' renews ' + short(d.data.renewal), go: '#vault' }); });
  if (G.on('health')) R('checkup').forEach(function (k) { if (k.data.due <= G.addDays(t, 7)) out.push({ lv: k.data.due < t ? 'bad' : 'warn', t: k.data.name + (k.data.due < t ? ' overdue' : ' due ' + short(k.data.due)), go: '#health' }); });
  if (c.deleg && G.on('delegate')) R('deleg').forEach(function (r) { if (r.data.status === 'Done') return; if (r.data.due < t) out.push({ lv: 'bad', t: r.data.who + ' is late: ' + r.data.task, go: '#delegate' }); else if (r.data.chase && r.data.chase <= t) out.push({ lv: 'warn', t: 'Chase ' + r.data.who + ': ' + r.data.task, go: '#delegate' }); });
  if (c.goals && G.on('growth')) R('goal').forEach(function (g) { if (g.data.due && g.data.due < t && (g.data.progress || 0) < 100) out.push({ lv: 'warn', t: 'Missed target: ' + g.data.title, go: '#growth' }); });
  var stale = D.tasks.filter(function (x) { return G.diffDays(x.created_at.slice(0, 10), t) >= c.stale_days; }); if (stale.length) out.push({ lv: 'warn', t: stale.length + ' action' + (stale.length === 1 ? '' : 's') + ' waiting over ' + c.stale_days + ' days', go: '#calendar' });
  if (c.spend && G.on('household')) G.unusual(R('txn').filter(function (r) { return r.day >= G.addDays(t, -7); })).forEach(function (r) { out.push({ lv: 'warn', t: 'Unusual spend: ' + money(-r.data.amount, 1) + ' at ' + r.data.desc.slice(0, 30), go: '#household' }); });
  return out.sort(function (a, b) { return a.lv === b.lv ? 0 : a.lv === 'bad' ? -1 : 1; });
}
G.alerts = alerts; G.alertCount = function () { try { return alerts().length; } catch (e) { return 0; } };
function alertList(list, max) { return list.length ? '<ul class="lines">' + list.slice(0, max || 99).map(function (a) { return '<li><span class="dot ' + a.lv + '"></span><a class="grow" href="' + a.go + '" style="color:inherit;text-decoration:none">' + esc(a.t) + '</a></li>'; }).join('') + '</ul>' : '<div class="empty sm">All clear.</div>'; }

/* ================= REVIEWS (23) ================= */
var rvState = { tab: 'alerts' };
function pReviews(pg) {
  var t = G.today(), al = alerts(), c = alertCfg();
  G.head('Alerts you set, and daily, weekly and monthly reviews', 'Reviews and alerts');
  pg.innerHTML = G.tabs('rTabs', [['alerts', 'Alerts (' + al.length + ')'], ['daily', 'Daily'], ['weekly', 'Weekly'], ['monthly', 'Monthly board meeting']], rvState.tab) + '<div id="rBody" style="margin-top:16px"></div>';
  G.wireTabs(pg, rvState, 'tab');
  var body = $('#rBody');
  if (rvState.tab === 'alerts') {
    body.innerHTML = '<div class="dash"><div class="col"><div class="box"><div class="box-h"><h2>Now</h2></div>' + alertList(al) + '</div></div><div class="col"><div class="box"><div class="box-h"><h2>Your thresholds</h2></div><div class="row2">' + (G.on('focus') ? '<label class="fl"><span>Low cash warning (£)</span><input class="in" id="aLC" inputmode="decimal" value="' + c.low_cash + '"></label>' : '<input type="hidden" id="aLC" value="' + c.low_cash + '">') + '<label class="fl"><span>Renewals, days ahead</span><input class="in" id="aRD" inputmode="numeric" value="' + c.renew_days + '"></label></div><div class="row2"><label class="fl"><span>Actions waiting, days</span><input class="in" id="aSD" inputmode="numeric" value="' + c.stale_days + '"></label><div></div></div>' + [['savings', 'Savings shortfalls', 'pots'], ['bills', 'Rising bills', 'household'], ['spend', 'Unusual spending', 'household'], ['deleg', 'Late and chase delegations', 'delegate'], ['goals', 'Missed targets', 'growth']].filter(function (x) { return G.on(x[2]); }).map(function (x) { return '<label class="chip" style="margin:0 6px 8px 0"><input type="checkbox" data-ac="' + x[0] + '"' + (c[x[0]] ? ' checked' : '') + '> ' + x[1] + '</label>'; }).join('') + '<br><button class="btn" id="aSave" style="margin-top:8px">Save thresholds</button>' + (G.on('property') ? '<p class="note" style="margin-top:10px">Matching properties join once the property feed is connected.</p>' : '') + '</div></div></div>';
    $('#aSave').addEventListener('click', function () { var v = { low_cash: num($('#aLC').value), renew_days: num($('#aRD').value), stale_days: num($('#aSD').value) }; if (!(v.low_cash >= 0) || !(v.renew_days > 0) || !(v.stale_days > 0)) return G.toast('Check the numbers'); $$('[data-ac]', body).forEach(function (x) { v[x.dataset.ac] = x.checked; }); G.setPref('alerts', v).then(function () { G.toast('Saved'); G.render(); }).catch(G.fail); });
    return;
  }
  var type = rvState.tab, key = type === 'daily' ? t : type === 'weekly' ? G.monday(t) : t.slice(0, 8) + '01';
  var cur = R('review').filter(function (r) { return r.data.type === type && r.day === key; })[0], d = cur ? cur.data : {};
  var facts = [], from = type === 'daily' ? t : type === 'weekly' ? G.monday(t) : key;
  if (type === 'daily') { var bl = G.blocksFor(t); facts.push(bl.filter(function (b) { return b.done; }).length + ' of ' + bl.length + ' blocks done'); var g = (D.days[t] || {}).goal; if (g) facts.push('Goal: ' + g); var tm = G.blocksFor(G.addDays(t, 1))[0]; if (tm) facts.push('Tomorrow starts: ' + tm.title + ' at ' + tm.start); }
  var hs = R('habit').filter(function (h) { return !h.data.archived; }), span = G.diffDays(from, t) + 1, hp = hs.length ? Math.round(R('habit_tick').filter(function (x) { return x.day >= from; }).length / (hs.length * span) * 100) : null;
  if (hp != null) facts.push('Habits: ' + hp + '% kept');
  var saved = D.entries.filter(function (e) { return e.week_start >= G.monday(from); }).reduce(function (s, e) { return s + +e.amount; }, 0); if (D.pots.length) facts.push('Savings: ' + D.entries.filter(function (e) { return e.week_start >= G.monday(from); }).length + ' top-ups logged');
  var sp = R('txn').filter(function (r) { return r.day >= from && r.data.amount < 0 && r.data.cat !== 'Transfers'; }).reduce(function (s, r) { return s - r.data.amount; }, 0); if (G.on('household') && R('txn').length) facts.push('Spent: ' + money(sp));
  var snaps = R('nw_snap').filter(function (s) { return s.day >= from; }).sort(function (a, b) { return a.day < b.day ? -1 : 1; }); if (G.on('wealth') && snaps.length > 1) facts.push('Net worth moved ' + money(snaps[snaps.length - 1].data.net - snaps[0].data.net));
  var dl = R('deleg').filter(function (r) { return r.data.status === 'Done' && r.data.done >= from; }).length; if (dl) facts.push(dl + ' delegated tasks finished');
  var ga = goalsAvg(); if (ga != null) facts.push('Goals average ' + ga + '%');
  var fields = type === 'monthly' ? [['wins', 'Wins'], ['numbers', 'The numbers, in your words'], ['problems', 'Problems'], ['decisions', 'Decisions to make'], ['p1', 'Priority 1 next month'], ['p2', 'Priority 2'], ['p3', 'Priority 3']] : type === 'weekly' ? [['went', 'What went well'], ['improve', 'What to improve'], ['focus', 'Focus for next week']] : [['went', 'What went well'], ['improve', 'What to do better'], ['grateful', 'Grateful for']];
  body.innerHTML = '<div class="dash"><div class="col"><div class="box"><div class="box-h"><h2>' + (type === 'monthly' ? G.dname(key, { month: 'long', year: 'numeric' }) : type === 'weekly' ? 'Week of ' + short(key) : G.dname(t)) + '</h2></div>' + fields.map(function (f) { return '<label class="fl"><span>' + f[1] + '</span><textarea class="ta" id="rv_' + f[0] + '" style="min-height:' + (f[0].length === 2 ? 44 : 70) + 'px">' + esc(d[f[0]] || '') + '</textarea></label>'; }).join('') + '<button class="btn" id="rvSave">Save review</button></div></div>' +
    '<div class="col"><div class="box"><div class="box-h"><h2>From your HQ</h2></div>' + (facts.length ? '<ul class="lines">' + facts.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul>' : '<div class="empty sm">Fills in as you use the HQ.</div>') + '</div>' + G.connecting('AI review', 'A written review of your ' + type + ' numbers with what to change, and a challenge on your priorities.', 'The AI key') + '</div></div>';
  $('#rvSave').addEventListener('click', function () { var nd = { type: type }; fields.forEach(function (f) { nd[f[0]] = $('#rv_' + f[0]).value.trim(); }); saveRec('review', nd, { id: cur && cur.id, day: key }).then(function () { G.toast('Review saved'); G.render(); }).catch(G.fail); });
}
G.page('reviews', 'Reviews and alerts', '<path d="M6 8a6 6 0 0 1 12 0c0 7 3 8 3 8H3s3-1 3-8M10 20a2 2 0 0 0 4 0"/>', pReviews, 'Insight');

/* ================= TRENDS (13) ================= */
var tState = { range: 6 };
function pTrends(pg) {
  var t = G.today(), from = G.addDays(t, -Math.round(tState.range * 30.4));
  G.head('Your numbers over time', 'Trends');
  var nw = R('nw_snap').filter(function (s) { return s.day >= from; }).sort(function (a, b) { return a.day < b.day ? -1 : 1; }).map(function (s) { return { x: s.day, y: s.data.net }; });
  var ent = D.entries.slice().sort(function (a, b) { return a.week_start < b.week_start ? -1 : 1; }), cum = 0, sv = []; ent.forEach(function (e) { cum += +e.amount; if (e.week_start >= from) { var l = sv[sv.length - 1]; if (l && l.x === e.week_start) l.y = cum; else sv.push({ x: e.week_start, y: cum }); } });
  var months = {}; R('txn').forEach(function (r) { if (r.day >= from && r.data.amount < 0 && r.data.cat !== 'Transfers') { var m = r.day.slice(0, 7); months[m] = (months[m] || 0) - r.data.amount; } });
  var w = R('health_log').filter(function (r) { return r.day >= from && r.data.weight; }).sort(function (a, b) { return a.day < b.day ? -1 : 1; }).map(function (r) { return { x: r.day, y: +r.data.weight }; });
  var hs = R('habit').filter(function (h) { return !h.data.archived; }), hw = [], hfirst = hs.length ? G.monday(hs.map(function (h) { return h.created_at.slice(0, 10); }).sort()[0]) : t; if (hs.length) for (var i = Math.min(tState.range * 4, 26); i >= 0; i--) { var ws = G.addDays(G.monday(t), -7 * i); if (ws < from || ws < hfirst) continue; var n = R('habit_tick').filter(function (x) { return x.day >= ws && x.day < G.addDays(ws, 7); }).length; hw.push({ x: ws, y: Math.round(n / (hs.length * 7) * 100) }); }
  var box = function (title, inner) { return '<div class="box"><div class="box-h"><h2>' + title + '</h2></div>' + inner + '</div>'; };
  pg.innerHTML = '<div class="seg" style="margin-bottom:16px">' + [[3, 'Quarter'], [6, '6 months'], [12, 'Year']].map(function (r) { return '<button data-rg="' + r[0] + '" class="' + (r[0] === tState.range ? 'on' : '') + '">' + r[1] + '</button>'; }).join('') + '</div><div class="grid2">' +
    (G.on('wealth') ? box('Net worth', G.lineChart(nw, { money: true })) : '') + (G.on('wealth') ? box('Saved into pots', G.lineChart(sv, { money: true, zero: true, emptyMsg: 'Shows after two weekly savings entries.' })) : '') +
    (!G.on('household') ? '' : box('Spending by month', Object.keys(months).length ? G.hbars(Object.keys(months).sort().map(function (m) { return { l: G.dname(m + '-01', { month: 'short', year: '2-digit' }), v: Math.round(months[m]) }; })) : '<div class="empty sm">Upload statements on Household.</div>')) +
    (!G.on('health') ? '' : box('Weight', G.lineChart(w, { unit: ' kg', target: (G.pref('health_targets') || {}).weight || null }))) + (!G.on('growth') ? '' : box('Habits kept, by week', G.lineChart(hw.filter(function (p) { return p.y > 0 || hw.length; }), { unit: '%', zero: true, emptyMsg: 'Add habits on Growth.' }))) +
    (!G.on('business') || !G.bizProfitPoints ? '' : box('Business profit by month, all three', G.lineChart(G.bizProfitPoints(), { money: true, emptyMsg: 'Shows once two months are in on Business.' }))) + '</div>';
  $$('[data-rg]', pg).forEach(function (b) { b.addEventListener('click', function () { tState.range = +b.dataset.rg; G.render(); }); });
}
G.page('trends', 'Trends', '<path d="M3 3v18h18M7 15l4-4 3 3 6-7"/>', pTrends, 'Insight');

/* ================= TODAY: command centre extras (1, 17) ================= */
G.kpis.push(function () { if (!G.on('wealth')) return ''; var w = G.worth(); return kpi('Net worth', w.n ? money(w.net) : '·', w.n ? 'liquid ' + money(w.liquid + w.pots) : 'add assets and debts', 0, '#wealth'); });
G.kpis.push(function () { if (!G.on('focus')) return ''; var f = G.forecast(30); return kpi('Cash in 30 days', f ? money(f.d30) : '·', f ? 'lowest ' + money(f.low.v) : 'set your opening balance', 0, '#focus'); });
G.kpis.push(function () { if (!G.on('growth')) return ''; var a = goalsAvg(); return kpi('Goals', a == null ? '·' : a + '%', a == null ? 'set your goals' : 'average progress', 0, '#growth'); });
G.kpis.push(function () { if (!G.on('reviews')) return ''; var n = alerts().length; return kpi('Alerts', n, n ? 'need a look' : 'all clear', n > 0, '#reviews'); });
G.boxes.push({ key: 'briefing', col: 'l', html: function () {
  var t = G.today(), l = [], bl = G.blocksFor(t), al = G.on('reviews') ? alerts() : [], w = D.wx;
  if (w && w.now) l.push(w.line);
  var ev = bl.filter(function (b) { return b.kind === 'event'; }); l.push(ev.length ? ev.length + ' appointment' + (ev.length === 1 ? '' : 's') + ' today, first at ' + ev[0].start + '.' : 'No appointments today beyond your fixed blocks.');
  var pay = []; if (G.on('household')) R('bill').forEach(function (b) { if (G.dueBetween(b.data, t, t).length) pay.push(b.data.name); }); if (pay.length) l.push('Leaving today: ' + pay.join(', ') + '.');
  if (D.tasks.length) l.push(D.tasks.length + ' action' + (D.tasks.length === 1 ? '' : 's') + ' to fit in.');
  if (al.length) l.push(al.length + ' alert' + (al.length === 1 ? '' : 's') + ': ' + al[0].t + '.');
  var pd = G.on('pots') ? G.potsDue() : 0; if (pd) l.push(pd + ' savings pot' + (pd === 1 ? '' : 's') + ' to top up this week.');
  return '<div class="box-h"><h2>Daily briefing</h2></div><ul class="brief">' + l.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul>';
} });
G.boxes.push({ key: 'alerts', need: 'reviews', col: 'r', html: function () { var a = alerts(); return '<div class="box-h"><h2>Alerts <span>' + a.length + '</span></h2><div class="r"><a class="btn ghost sm" href="#reviews">All</a></div></div>' + alertList(a, 5); } });
G.boxes.push({ key: 'payments', need: 'household', col: 'l', html: function () {
  var t = G.today(), end = G.addDays(t, 7), l = [];
  R('bill').forEach(function (b) { G.dueBetween(b.data, t, end).forEach(function (d) { l.push({ d: d, n: b.data.name, v: -b.data.amount }); }); });
  R('cf_line').forEach(function (r) { G.dueBetween(r.data, t, end).forEach(function (d) { if (!r.data.until || d <= r.data.until) l.push({ d: d, n: r.data.name, v: (r.data.dir === 'In' ? 1 : -1) * r.data.amount }); }); });
  R('deleg').forEach(function (r) { if (r.data.status !== 'Done' && r.data.due >= t && r.data.due <= end) l.push({ d: r.data.due, n: r.data.who + ': ' + r.data.task, v: null }); });
  l.sort(function (a, b) { return a.d < b.d ? -1 : 1; });
  return '<div class="box-h"><h2>Next 7 days <span>payments and deadlines</span></h2></div>' + (l.length ? '<ul class="lines">' + l.slice(0, 8).map(function (x) { return '<li><span class="asof" style="width:64px">' + G.dname(x.d, { weekday: 'short', day: 'numeric' }) + '</span><span class="grow">' + esc(x.n) + '</span>' + (x.v != null ? '<b class="num ' + (x.v > 0 ? 'goodc' : '') + '">' + (x.v > 0 ? '+' : '') + money(Math.abs(x.v), Math.abs(x.v) % 1) + '</b>' : '<span class="chip">Due</span>') + '</li>'; }).join('') + '</ul>' : '<div class="empty sm">Nothing due. Bills from Household' + (G.on('delegate') ? ' and delegated deadlines' : '') + ' show here.</div>');
} });
G.boxes.push({ key: 'habits', need: 'growth', col: 'r', html: function () {
  var hs = R('habit').filter(function (h) { return !h.data.archived; }), t = G.today();
  return '<div class="box-h"><h2>Habits today</h2><div class="r"><a class="btn ghost sm" href="#growth">All</a></div></div>' + (hs.length ? '<div class="rt-items">' + hs.map(function (h) { return '<button class="rt-item' + (G.habitDone(h, t) ? ' on' : '') + '" data-th="' + h.id + '"><i></i>' + esc(h.data.name) + '</button>'; }).join('') + '</div>' : '<div class="empty sm">Add habits on Growth.</div>');
}, wire: function (box) { $$('[data-th]', box).forEach(function (b) { b.addEventListener('click', function () { b.disabled = true; G.toggleHabit(byId(b.dataset.th), G.today()).then(G.render).catch(G.fail); }); }); } });

/* Welcome screen lines after sign-in: money leaving and anything urgent */
G.bootLines.push(function (t) {
  if (!G.on('household')) return null;
  var tod = [], wk = [];
  R('bill').forEach(function (b) { G.dueBetween(b.data, t, t).length ? tod.push(b) : G.dueBetween(b.data, G.addDays(t, 1), G.addDays(t, 7)).forEach(function (d) { wk.push({ b: b, d: d }); }); });
  if (tod.length) return ['warn', 'Leaving today: ' + tod.map(function (b) { return esc(b.data.name) + ' <span class="bt-n">' + money(b.data.amount) + '</span>'; }).join(', ') + '.'];
  wk.sort(function (a, b) { return a.d < b.d ? -1 : 1; });
  return wk.length ? ['ok', 'Next payment: ' + esc(wk[0].b.data.name) + ' <span class="bt-n">' + money(wk[0].b.data.amount) + '</span> on ' + G.dname(wk[0].d, { weekday: 'long' }) + (wk.length > 1 ? ', ' + (wk.length - 1) + ' more this week.' : '.') ] : ['ok', 'No bills leaving this week.'];
});
G.bootLines.push(function (t) {
  var u = [];
  if (G.on('reviews')) alerts().filter(function (a) { return a.lv === 'bad'; }).forEach(function (a) { u.push(a.t); });
  if (G.on('delegate')) R('deleg').forEach(function (r) { if (r.data.status !== 'Done' && r.data.due <= G.addDays(t, 1)) u.push(r.data.who + (r.data.due < t ? ' is late: ' : ' due tomorrow: ') + r.data.task); });
  if (G.on('household')) R('bill').forEach(function (b) { if (b.data.renewal && b.data.renewal >= t && G.diffDays(t, b.data.renewal) <= 7) u.push(b.data.name + ' renews ' + G.dname(b.data.renewal, { weekday: 'short', day: 'numeric', month: 'short' })); });
  return u.length ? ['warn', 'Urgent: ' + esc(u[0]) + (u.length > 1 ? ' (and ' + (u.length - 1) + ' more)' : '') + '.'] : null;
});

/* ================= CALENDAR: month and year (2) ================= */
function calBar(pg, label) {
  return '<div class="cal-tools">' + G.calTabs('cv') + '<button class="icob" data-cn="-1" aria-label="Back">‹</button>' + G.calNow(G.cal.view).replace('data-nav=', 'data-cn=') + '<button class="icob" data-cn="1" aria-label="Forward">›</button><span class="lab">' + label + '</span></div>';
}
function wireCalBar(pg, step) {
  $$('[data-cv]', pg).forEach(function (b) { b.addEventListener('click', function () { G.cal.view = b.dataset.cv; if (G.cal.view === 'day') G.cal.day = G.today(); G.render(); }); });
  $$('[data-cn]', pg).forEach(function (b) { b.addEventListener('click', function () { var n = +b.dataset.cn; G.cal.day = n === 0 ? G.today() : step(G.cal.day, n); G.render(); }); });
}
function addMonths(day, n) { var d = new Date(day.slice(0, 8) + '01T12:00:00Z'); d.setUTCMonth(d.getUTCMonth() + n); return d.toISOString().slice(0, 10); }
function dayMoney(day) { var l = []; R('bill').forEach(function (b) { if (G.dueBetween(b.data, day, day).length) l.push(b.data.name); }); R('deleg').forEach(function (r) { if (r.data.status !== 'Done' && r.data.due === day) l.push(r.data.who + ' due'); }); return l; }
G.views.month = function (pg) {
  var m1 = G.cal.day.slice(0, 8) + '01', start = G.monday(m1), t = G.today(), last = addMonths(m1, 1);
  G.head(G.dname(m1, { month: 'long', year: 'numeric' }), 'Calendar');
  pg.innerHTML = '<div class="empty">Loading...</div>';
  var end = G.addDays(start, 42);
  return Promise.resolve().then(function () { return G.D.evRange && start >= G.D.evRange[0] && end <= G.D.evRange[1] ? null : G.get('events?start_at=lt.' + encodeURIComponent(G.fromL(end, '00:00').toISOString()) + '&end_at=gt.' + encodeURIComponent(G.fromL(start, '00:00').toISOString()) + '&order=start_at'); }).then(function (rows) {
    if (rows) { var ids = {}; D.events.forEach(function (e) { ids[e.id] = 1; }); rows.forEach(function (e) { if (!ids[e.id]) D.events.push(e); }); }
    if (G.refreshRepeats && (!D.repWin || start < D.repWin[0] || end > D.repWin[1])) G.refreshRepeats(start, end);   // repeating blocks this far out (30 Dec)
    var cells = ''; for (var i = 0; i < 42; i++) { var d = G.addDays(start, i), ev = D.events.filter(function (e) { return G.L(new Date(e.start_at)).day === d; }), mo = dayMoney(d);
      cells += '<button class="mcell' + (d.slice(0, 7) !== m1.slice(0, 7) ? ' out' : '') + (d === t ? ' today' : '') + '" data-md="' + d + '"><span class="dn">' + +d.slice(8) + '</span>' + ev.slice(0, 3).map(function (e) { return '<span class="mev" style="--c:' + (G.AC[e.area] || G.AC.Other) + '">' + G.L(new Date(e.start_at)).hm + ' ' + esc(e.title) + '</span>'; }).join('') + (ev.length > 3 ? '<span class="more">+' + (ev.length - 3) + ' more</span>' : '') + mo.slice(0, 2).map(function (x) { return '<span class="mev" style="--c:' + G.AC.Money + '">£ ' + esc(x) + '</span>'; }).join('') + '</button>'; }
    pg.innerHTML = calBar(pg, G.dname(m1, { month: 'long', year: 'numeric' })) + '<div class="month"><div class="mhd">' + ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map(function (x) { return '<span>' + x + '</span>'; }).join('') + '</div><div class="mgrid">' + cells + '</div></div><p class="hint">Purple £ lines are bills leaving' + (G.on('delegate') ? ' and delegated deadlines' : '') + '. Tap a day to open it.</p>';
    wireCalBar(pg, addMonths);
    $$('[data-md]', pg).forEach(function (b) { b.addEventListener('click', function () { G.cal.day = b.dataset.md; G.cal.view = 'day'; G.render(); }); });
  }).catch(G.fail);
};
G.views.year = function (pg) {
  var y = G.cal.day.slice(0, 4), t = G.today();
  G.head(y, 'Calendar');
  pg.innerHTML = '<div class="empty">Loading...</div>';
  G.get('events?select=start_at&start_at=gte.' + y + '-01-01T00:00:00Z&start_at=lt.' + (+y + 1) + '-01-01T00:00:00Z').then(function (rows) {
    var busy = {}; rows.forEach(function (e) { var d = G.L(new Date(e.start_at)).day; busy[d] = (busy[d] || 0) + 1; });
    if (G.repeatsBetween) G.repeatsBetween(y + '-01-01', y + '-12-31').forEach(function (x) { busy[x.day] = (busy[x.day] || 0) + 1; });   // repeating blocks count too (30 Dec)
    var months = ''; for (var m = 0; m < 12; m++) { var m1 = y + '-' + String(m + 1).padStart(2, '0') + '-01', s = G.monday(m1), cells = ''; for (var i = 0; i < 42; i++) { var d = G.addDays(s, i); var inM = d.slice(0, 7) === m1.slice(0, 7); cells += '<button class="ycell' + (inM ? '' : ' out') + (d === t ? ' today' : '') + (inM && busy[d] ? ' b' + Math.min(3, busy[d]) : '') + (inM && d >= t && dayMoney(d).length ? ' money' : '') + '" data-yd="' + d + '"' + (inM ? '' : ' tabindex="-1"') + '>' + (inM ? +d.slice(8) : '') + '</button>'; }
      months += '<div class="ymonth"><h4 data-ym="' + m1 + '">' + G.dname(m1, { month: 'long' }) + '</h4><div class="ygrid">' + cells + '</div></div>'; }
    pg.innerHTML = calBar(pg, y) + '<div class="year">' + months + '</div><p class="hint">Brighter days are busier. A purple corner means money leaves that day.</p>';
    wireCalBar(pg, function (d, n) { return (+d.slice(0, 4) + n) + d.slice(4); });
    $$('[data-yd]', pg).forEach(function (b) { b.addEventListener('click', function () { if (b.classList.contains('out')) return; G.cal.day = b.dataset.yd; G.cal.view = 'day'; G.render(); }); });
    $$('[data-ym]', pg).forEach(function (h) { h.addEventListener('click', function () { G.cal.day = h.dataset.ym; G.cal.view = 'month'; G.render(); }); });
  }).catch(G.fail);
};

/* ================= BRAIN DUMP: put a note on the Projects board (3, 4) =================
   20 Dec (George): "says it's added... Projects has nothing in there". It used to save into the group's file,
   which the board does not show. Now the note becomes an item in the chosen group, at the bottom, with the
   whole note kept in the item's notes. Notes added the old way are moved onto the board once (below). */
function noteItem(body) {
  var s = String(body || '').trim(), first = s.split(/\n/)[0].trim(), t = first.length > 140 ? first.slice(0, 137).replace(/\s+\S*$/, '') + '...' : first;
  return { t: t || 'Note', notes: t === s ? null : s };
}
G.noteItem = noteItem;
G.onBoard = function (noteId) { return R('ptask').filter(function (x) { return x.data.from_note === noteId; })[0] || null; };
document.addEventListener('click', function (e) {
  var b = e.target.closest('[data-mkproj]'); if (!b) return;
  var n = D.notes.filter(function (x) { return x.id === b.dataset.mkproj; })[0]; if (!n) return;
  var ps = groups(), was = G.onBoard(n.id);
  G.openDrawer('<h3>Add this note to a workspace</h3><p class="note" style="margin-bottom:12px">' + esc(n.body.slice(0, 200)) + '</p>' + (was && byId(was.parent) ? '<p class="note goodc" style="margin-bottom:12px">Already on your board in ' + esc(byId(was.parent).data.name) + '.</p>' : '') + '<label class="fl"><span>Workspace</span><select class="sel" id="mkP">' + ps.map(function (p) { return '<option value="' + p.id + '">' + esc(p.data.name) + '</option>'; }).join('') + '<option value="">A new workspace...</option></select></label><label class="fl" id="mkNl"' + (ps.length ? ' hidden' : '') + '><span>New workspace name</span><input class="in" id="mkN" maxlength="80"></label><button class="btn" id="mkGo">Add to the board</button>', function (dr) {
    var sel = $('#mkP', dr);
    sel.addEventListener('change', function () { $('#mkNl', dr).hidden = !!sel.value; if (!sel.value) $('#mkN', dr).focus(); });
    $('#mkGo', dr).addEventListener('click', function () { var pid = sel.value, nm = $('#mkN', dr).value.trim(), go = this;
      if (!pid && !nm) return G.toast('Pick a workspace or name a new one');
      go.disabled = true;
      (pid ? Promise.resolve(byId(pid)) : saveRec('project', { name: nm, status: 'Active', sort: groups().length }))
        .then(function (p) { var it = noteItem(n.body); return saveRec('ptask', { t: it.t, notes: it.notes, pri: null, st: null, date: null, sort: R('ptask', p.id).length, from_note: n.id }, { parent: p.id }).then(function () { return p; }); })
        .then(function (p) { G.closeDrawer(); G.toast('Added to ' + p.data.name + ' on your Projects board'); G.render(); }).catch(function (er) { go.disabled = false; G.fail(er); }); });
  });
});
// Notes added before 20 Dec sit in the group's file as "Voice note YYYY-MM-DD". Put each on the board once.
// The file entry stays where it is (marked on_board), so nothing is lost and it never runs twice.
G.onLoad.push(function () {
  var old = R('pentry').filter(function (e) { return e.data && e.data.type === 'Note' && !e.data.on_board && /^Voice note \d{4}-\d{2}-\d{2}$/.test(e.data.title || '') && e.parent && byId(e.parent) && byId(e.parent).kind === 'project'; })
    .sort(function (a, b) { return a.created_at < b.created_at ? -1 : 1; });
  if (!old.length) return Promise.resolve();
  return old.reduce(function (p, e) { return p.then(function () {
    var it = noteItem(e.data.body);
    var src = D.notes.filter(function (n) { return String(n.body || '').trim() === String(e.data.body || '').trim(); })[0];
    return saveRec('ptask', { t: it.t, notes: it.notes, pri: null, st: null, date: null, sort: R('ptask', e.parent).length, from_entry: e.id, from_note: src ? src.id : null }, { parent: e.parent })
      .then(function (row) { return saveRec('pentry', Object.assign({}, e.data, { on_board: row.id }), { id: e.id, parent: e.parent, day: e.day }); });
  }); }, Promise.resolve()).catch(function (er) { console.error(er); });
});

/* ================= SETTINGS: export, backups, uptime (25) ================= */
G.settingsExtra = function () {
  return '<div class="box"><div class="box-h"><h2>Your data</h2></div><p class="note" style="margin-bottom:12px">Download everything in your HQ as one file, any time.' + (G.on('vault') ? ' Documents in the vault download from the Vault page.' : '') + '</p><button class="btn ghost" id="expAll">Download all my data</button></div>' +
    (!G.on('backup') ? '' : '<div class="box"><div class="box-h"><h2>Backups</h2><div class="r"><span class="chip real">On</span></div></div><ul class="lines"><li><span class="grow">A full copy of your HQ is taken every night. Each nightly copy is kept 30 days. Your own jobs, notes and entries never close or disappear by themselves.</span></li>' + (G.on('drive') ? '<li><span class="grow">A copy also goes to your own Google Drive</span></li>' : '') + '</ul><p class="note" style="margin-top:10px">Nothing is sent outside your HQ without asking you first.</p></div>');
};
G.settingsWire = function (pg) {
  var b = $('#expAll', pg); if (!b) return;
  b.addEventListener('click', function () {
    b.disabled = true; b.textContent = 'Preparing...';
    var tabs = ['settings', 'routines', 'events', 'tasks', 'notes', 'days', 'ticks', 'pots', 'pot_entries', 'records'];
    Promise.all(tabs.map(function (tb) { return G.get(tb + '?limit=100000'); })).then(function (rs) { var o = { exported_at: new Date().toISOString(), from: 'GRN Personal HQ' }; tabs.forEach(function (tb, i) { o[tb] = rs[i]; }); G.download('GRN_HQ_export_' + G.today() + '.json', JSON.stringify(o, null, 1), 'application/json'); G.toast('Downloaded'); })
      .catch(G.fail).then(function () { b.disabled = false; b.textContent = 'Download all my data'; });
  });
};
})();
