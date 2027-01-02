/* GRN Personal HQ: view-only logins (23 Dec, George's coach).
   George makes one in Settings: a private link plus a 6 number code. The person sees the pages George ticks and can change nothing.
   The real lock is in the database (tools/golive_viewer.sql, SELECT-only policies); this file keeps the screen honest:
   no save buttons, no edit boxes, and every write refused before it leaves the phone.
   Behind the 'viewer' flag: off until Jack runs the SQL and deploys hq-auth. */
(function () {
'use strict';
var G = window.GRN, $ = G.$, $$ = G.$$, esc = G.esc, R = G.R, short = G.short;

// [scope, label, what it shows, page it opens, ticked by default]
var CHOICES = [
  ['projects', 'Projects', 'Your project boards and the items on them', 'projects', true],
  ['goals', 'Goals', 'Goals, milestones and your goal for the day', 'growth', true],
  ['delegate', 'PA', 'Who has what, and by when', 'delegate', false],
  ['growth', 'Habits and plans', 'Habits, life plan, decisions, scorecard and books', 'growth', false],
  ['pots', 'Savings pots', 'Pot balances and targets. This shows money.', 'pots', false],
  ['social', 'Social media numbers', 'The followers and views you type in', 'social', false]
];
var NEVER = 'Never shown, whatever you tick: Vault, Journal, Health, Mindset, Next day diary, Brain dump and voice notes, Calendar, net worth, bills and Settings.';
function focusView() { return G.on('focussheet') && G.on('focusview'); }
function offered() { return CHOICES.filter(function (c) { return G.on(c[3]); }); }
function descOf(c) { return c[0] === 'goals' && focusView() ? c[2] + ', and your Focus sheet' : c[2]; }
function labelOf(k) { if (k === 'pa') return 'PA section only'; var c = CHOICES.filter(function (x) { return x[0] === k; })[0]; return c ? c[1] : k; }

/* ---------- what the signed-in viewer may open ---------- */
function has(k) { return !!(G.viewer && (G.viewer.pages || []).indexOf(k) >= 0); }
G.viewHas = has;
G.viewPages = function () {
  if (G.isPA && G.isPA()) return ['delegate'];   // 31 Dec: Danielle's PA login sees the PA page only
  var out = ['today'];
  CHOICES.forEach(function (c) { if (has(c[0]) && G.on(c[3]) && out.indexOf(c[3]) < 0) out.push(c[3]); });
  // 26 Dec: his Focus sheet comes with Goals, read only, once tools/golive_focus_view.sql is run and 'focusview' is on.
  if (has('goals') && focusView()) out.push('focussheet');
  return out;
};

/* ---------- the coach's dashboard (Today for a viewer) ---------- */
function driveBox() {
  var L = (G.viewer && G.viewer.links) || {};
  // 2 Jan (George): Cash flow forecast is not coming through for now (G.driveOff), so the coach sees no button for it, and no Drive card when it would be empty.
  var off = G.driveOff || [], showF = !G.on('focussheet'), showC = off.indexOf('cashflow') < 0;
  if (!showF && !showC) return '';
  var b = function (u, t) { return u ? '<a class="btn sm drv" href="' + esc(u) + '" target="_blank" rel="noopener">' + t + ' <span aria-hidden="true">↗</span></a>' : '<span class="chip">' + t + ': not added yet</span>'; };
  return '<div class="box" data-vbox="drive"><div class="box-h"><h2>Google Drive</h2></div><div class="drv-row" style="margin:0">' + (showF ? b(L.focus, 'Focus sheet') : '') + (showC ? b(L.cashflow, 'Cash flow forecast') : '') +
    '</div><p class="note" style="margin-top:10px">These open in Google Drive. Drive asks you to sign in if George has shared the file with you.</p></div>';
}
function goalsBox() {
  var t = G.today(), dd = G.D.days[t] || {}, gs = R('goal'), HOR = ['Week', 'Month', 'Quarter', 'Year'];
  var rows = HOR.map(function (h) {
    var l = gs.filter(function (g) { return (g.data.horizon || 'Year') === h; });
    return l.length ? '<div class="vw-h">' + (h === 'Year' ? 'This year' : 'This ' + h.toLowerCase()) + '</div>' + l.map(function (g) { var d = g.data, late = d.due && d.due < t && (d.progress || 0) < 100;
      return '<div class="goalrow"><div class="gt"><b>' + esc(d.title) + '</b>' + (late ? '<span class="chip badc">Missed ' + short(d.due) + '</span>' : d.due ? '<span class="asof">by ' + short(d.due) + '</span>' : '') + '</div><div class="bar"><i style="width:' + (d.progress || 0) + '%"></i></div><span class="pc">' + (d.progress || 0) + '%</span></div>'; }).join('') : '';
  }).join('');
  var ms = R('milestone').filter(function (m) { return !m.data.done; }).sort(function (a, b) { return (a.data.date || '9') < (b.data.date || '9') ? -1 : 1; }).slice(0, 3);
  return '<div class="box" data-vbox="goals"><div class="box-h"><h2>Goals</h2><div class="r"><a class="btn ghost sm" href="#growth">Open</a></div></div>' +
    '<div class="vw-day"><small>Goal for today</small><b>' + (dd.goal ? esc(dd.goal) : '<span class="mute">Not set yet</span>') + '</b></div>' +
    (rows || '<div class="empty sm">No goals yet.</div>') +
    (ms.length ? '<div class="vw-h">Next milestones</div><ul class="lines">' + ms.map(function (m) { return '<li><span class="grow">' + esc(m.data.title) + '</span><span class="asof">' + (m.data.date ? short(m.data.date) : '') + '</span></li>'; }).join('') + '</ul>' : '') + '</div>';
}
function projectsBox() {
  var t = G.today(), gs = G.proj ? G.proj.groups() : R('project'), open = R('ptask').filter(function (x) { return x.data.st !== 'Done'; });
  var rank = { Critical: 0, High: 1 };
  var top = open.filter(function (x) { return x.data.pri === 'Critical' || x.data.pri === 'High'; }).sort(function (a, b) { return rank[a.data.pri] - rank[b.data.pri] || ((a.data.date || '9') < (b.data.date || '9') ? -1 : 1); }).slice(0, 6);
  var name = function (id) { var g = gs.filter(function (x) { return x.id === id; })[0]; return g ? g.data.name : ''; };
  var groupRows = gs.filter(function (g) { return g.data.status !== 'Archived'; }).map(function (g) {
    var mine = open.filter(function (x) { return x.parent === g.id; }), late = mine.filter(function (x) { return x.data.date && x.data.date < t; }).length;
    return '<li><span class="grow">' + esc(g.data.name) + '</span>' + (late ? '<span class="chip badc">' + late + ' late</span>' : '') + '<b class="num">' + mine.length + '</b></li>';
  }).join('');
  return '<div class="box" data-vbox="projects"><div class="box-h"><h2>Projects <span>' + open.length + ' open items</span></h2><div class="r"><a class="btn ghost sm" href="#projects">Open</a></div></div>' +
    (top.length ? '<div class="vw-h">Top priority</div><ul class="lines">' + top.map(function (x) { var d = x.data, late = d.date && d.date < t; return '<li><span class="grow"><b>' + esc(d.t) + '</b><br><span class="asof">' + esc(name(x.parent)) + ' · ' + esc(d.pri) + '</span></span><span class="asof' + (late ? ' badc' : '') + '">' + (d.date ? (late ? 'was due ' : '') + short(d.date) : '') + '</span></li>'; }).join('') + '</ul>' : '') +
    (groupRows ? '<div class="vw-h">Open items by project</div><ul class="lines">' + groupRows + '</ul>' : '<div class="empty sm">No projects yet.</div>') + '</div>';
}
function delegBox() {
  var t = G.today(), l = R('deleg').filter(function (d) { return d.data.status !== 'Done'; }).sort(function (a, b) { return (a.data.due || '9') < (b.data.due || '9') ? -1 : 1; }).slice(0, 8);
  return '<div class="box" data-vbox="delegate"><div class="box-h"><h2>PA <span>' + l.length + ' open</span></h2><div class="r"><a class="btn ghost sm" href="#delegate">Open</a></div></div>' +
    (l.length ? '<ul class="lines">' + l.map(function (r) { var d = r.data, late = d.due && d.due < t; return '<li><span class="grow"><b>' + esc(d.task) + '</b><br><span class="asof">With ' + esc(d.who || '') + '</span></span><span class="asof' + (late ? ' badc' : '') + '">' + (d.due ? (late ? 'was due ' : 'by ') + short(d.due) : '') + '</span></li>'; }).join('') + '</ul>' : '<div class="empty sm">Nothing delegated right now.</div>') + '</div>';
}
function potsBox() {
  var P = G.D.pots || [];
  return '<div class="box" data-vbox="pots"><div class="box-h"><h2>Savings pots</h2><div class="r"><a class="btn ghost sm" href="#pots">Open</a></div></div>' +
    (P.length ? P.map(function (p) { var c = G.potCalc(p); return '<div class="goalrow"><div class="gt"><b>' + esc(p.name) + '</b><span class="asof">' + G.money(p.balance) + ' of ' + G.money(p.target) + '</span></div><div class="bar"><i style="width:' + Math.round(c.pct * 100) + '%"></i></div><span class="pc">' + Math.round(c.pct * 100) + '%</span></div>'; }).join('') : '<div class="empty sm">No pots yet.</div>') + '</div>';
}
G.viewToday = function (pg) {
  var v = G.viewer || { name: '', pages: [] }, t = G.today();
  G.head('View only · ' + G.dname(t), 'George\'s HQ');
  var L = [driveBox()], Rr = [];
  if (has('goals')) L.push(goalsBox());
  if (has('projects') && G.on('projects')) (has('goals') ? Rr : L).push(projectsBox());
  if (has('delegate') && G.on('delegate')) Rr.push(delegBox());
  if (has('pots') && G.on('pots')) Rr.push(potsBox());
  pg.innerHTML = '<div class="vw-top"><span class="chip real">View only</span><span class="note">Signed in as ' + esc(v.name || 'a view-only login') + '. You can look round; nothing here can be changed.</span><button class="linkb" data-vw="out">Sign out</button></div>' +
    '<div class="dash"><div class="col">' + L.join('') + '</div><div class="col">' + Rr.join('') + '</div></div>';
  $('[data-vw="out"]', pg).addEventListener('click', function () { G.lock(); });
};

/* ---------- keep every page read-only for a viewer ---------- */
var KEEP = '[data-lpo],[data-fsw],[data-tab],[data-x],[data-vw],[data-nav],[data-cn],[data-view],[data-cv],[data-pit],.pt';
function pass(root) {
  if (!root || !G.isViewer() || (G.isPA && G.isPA())) return;
  $$('button', root).forEach(function (b) {
    if (b.matches(KEEP) || b.closest('.seg')) return;
    if (b.classList.contains('btn')) b.style.display = 'none'; else b.disabled = true;
  });
  $$('input, select, textarea', root).forEach(function (el) {
    if (el.type === 'search' || /Q$/.test(el.id) || /^search/i.test(el.placeholder || '')) return;
    if (el.tagName === 'SELECT' || /^(checkbox|radio|range|date|time|file|color)$/.test(el.type)) el.disabled = true; else el.readOnly = true;
    // An empty "add something" box on a page is just an invitation to type: a viewer does not need it.
    if (root.id !== 'drawer' && el.readOnly && !el.value) { var w = el.closest('label.fl'); (w || el).style.display = 'none'; }
  });
  $$('[draggable="true"]', root).forEach(function (el) { el.setAttribute('draggable', 'false'); });
  $$('.pgrip', root).forEach(function (el) { el.style.display = 'none'; });
  if (root.id === 'drawer' && !root.hidden && root.children.length && !$('.vw-ro', root)) {
    var x = $('[data-x]', root); var n = document.createElement('p'); n.className = 'note vw-ro'; n.textContent = 'View only. Only George can change this.';
    if (x && x.nextSibling) root.insertBefore(n, x.nextSibling); else root.appendChild(n);
  }
}
G.viewOnlyPass = pass;
G.viewShowSecret = function (name, r, pa) { showSecret(name, r, pa); };
G.viewLinkFor = linkFor;
var queued = false;
function watch(id) {
  var el = document.getElementById(id); if (!el || !window.MutationObserver) return;
  new MutationObserver(function () { if (!G.isViewer() || queued) return; queued = true; Promise.resolve().then(function () { queued = false; pass($('#page')); pass($('#drawer')); }); }).observe(el, { childList: true, subtree: true });
}
watch('page'); watch('drawer');
// A viewer gets only the Goals tab of Growth unless George ticked Habits and plans, and only the Goals tab if he ticked just that.
G.viewTabs = function (list) {
  if (!G.isViewer()) return list;
  return list.filter(function (t) { return t[0] === 'goals' ? has('goals') : has('growth'); });
};

/* ---------- George's side: Settings > View-only logins ---------- */
function linkFor(id, key) { return location.origin + location.pathname + '#view=' + id + '.' + key; }
function ago(iso) { if (!iso) return 'Not opened yet'; var d = G.L(new Date(iso)); return 'Last opened ' + (d.day === G.today() ? 'today ' + d.hm : short(d.day) + ' ' + d.hm); }
function loadList() {
  var box = $('#vwList'); if (!box) return;
  G.fn('hq-auth', { action: 'viewer-list' }).then(function (j) {
    var l = j.viewers || [];
    box.innerHTML = l.length ? l.map(function (v) {
      return '<div class="vw-row" data-vid="' + v.id + '"><div class="grow"><b>' + esc(v.name) + '</b>' + (v.locked ? ' <span class="chip badc">Locked, wrong codes</span>' : '') + '<br><span class="asof">' + ago(v.last_seen) + '</span>' +
        '<div class="vw-chips">' + ['Dashboard'].concat(v.pages.map(labelOf)).map(function (p) { return '<span class="chip">' + esc(p) + '</span>'; }).join('') + '</div></div>' +
        '<div class="btns">' + (v.pages.indexOf('pa') >= 0 ? '' : '<button class="btn ghost sm" data-vwe="' + v.id + '">Change</button>') + '<button class="btn ghost sm" data-vwr="' + v.id + '">New link and code</button><button class="btn ghost sm bad" data-vwd="' + v.id + '">Remove</button></div></div>';
    }).join('') : '<div class="empty sm">None yet. Make one for your coach and send him the link.</div>';
    $$('[data-vwe]', box).forEach(function (b) { b.addEventListener('click', function () { editDrawer(l.filter(function (v) { return v.id === b.dataset.vwe; })[0]); }); });
    $$('[data-vwr]', box).forEach(function (b) { b.addEventListener('click', function () {
      var v = l.filter(function (x) { return x.id === b.dataset.vwr; })[0];
      if (!confirm('Make a new link and code for ' + v.name + '? The old link stops working straight away.')) return;
      G.fn('hq-auth', { action: 'viewer-reset', id: v.id }).then(function (r) { showSecret(v.name, r); loadList(); }).catch(G.fail);
    }); });
    $$('[data-vwd]', box).forEach(function (b) { b.addEventListener('click', function () {
      var v = l.filter(function (x) { return x.id === b.dataset.vwd; })[0];
      if (!confirm('Remove ' + v.name + '? Their link stops working straight away.')) return;
      G.fn('hq-auth', { action: 'viewer-delete', id: v.id }).then(function () { G.toast('Removed. That link no longer works.'); loadList(); }).catch(G.fail);
    }); });
  }).catch(function (e) { box.innerHTML = '<div class="empty sm">Could not load: ' + esc(e.message) + '</div>'; });
}
function editDrawer(v) {
  var cur = v ? v.pages : CHOICES.filter(function (c) { return c[4]; }).map(function (c) { return c[0]; });
  G.openDrawer('<h3>' + (v ? 'Change ' + esc(v.name) : 'New view-only login') + '</h3><p class="note" style="margin-bottom:12px">They see your dashboard and the pages you tick. They can look but never change anything.</p>' +
    '<label class="fl"><span>Who is it for</span><input class="in" id="vwN" maxlength="60" placeholder="e.g. Coach" value="' + esc(v ? v.name : 'Coach') + '"></label>' +
    '<div class="vw-pick"><label class="vw-opt on"><input type="checkbox" checked disabled><span><b>Dashboard</b><small>' + (!G.on('focussheet') ? 'Your Google Drive buttons for the focus sheet and cash flow forecast' : 'Your Google Drive button for the cash flow forecast') + ', with a summary of the pages you tick</small></span></label>' +
    offered().map(function (c) { var on = cur.indexOf(c[0]) >= 0; return '<label class="vw-opt' + (on ? ' on' : '') + '"><input type="checkbox" data-vp="' + c[0] + '"' + (on ? ' checked' : '') + '><span><b>' + c[1] + '</b><small>' + descOf(c) + '</small></span></label>'; }).join('') + '</div>' +
    '<p class="note" style="margin:10px 0 14px">' + NEVER + '</p><div class="btns"><button class="btn" id="vwGo">' + (v ? 'Save' : 'Make the login') + '</button></div>', function (dr) {
    $$('[data-vp]', dr).forEach(function (c) { c.addEventListener('change', function () { c.closest('.vw-opt').classList.toggle('on', c.checked); }); });
    $('#vwGo', dr).addEventListener('click', function () {
      var name = $('#vwN', dr).value.trim(); if (!name) return G.toast('Add a name');
      var pages = $$('[data-vp]', dr).filter(function (c) { return c.checked; }).map(function (c) { return c.dataset.vp; });
      var btn = this; btn.disabled = true;
      G.fn('hq-auth', v ? { action: 'viewer-update', id: v.id, name: name, pages: pages } : { action: 'viewer-create', name: name, pages: pages }).then(function (r) {
        if (v) { G.closeDrawer(); G.toast('Saved. ' + name + ' sees the change next time the page loads.'); } else showSecret(name, r);
        loadList();
      }).catch(function (e) { btn.disabled = false; G.fail(e); });
    });
  });
}
function showSecret(name, r, pa) {
  var link = linkFor(r.id, r.key);
  G.openDrawer('<h3>Send this to ' + esc(name) + '</h3><p class="note" style="margin-bottom:12px">Shown once. Lost it? Tap New link and code.</p>' +
    '<label class="fl"><span>1. Send the link (email or WhatsApp)</span><input class="in" id="vwL" readonly value="' + esc(link) + '"></label><button class="btn ghost sm" id="vwC">Copy the link</button>' +
    '<div class="vw-code"><small>2. Tell them this code separately, by phone or a text</small><b id="vwK">' + esc(r.code.slice(0, 3) + ' ' + r.code.slice(3)) + '</b></div>' +
    (pa ? '<p class="note">3. She opens the link, types the code, and sees only her PA section: her day, her tasks, what you delegate to her and the PA documents. Nothing else of yours. Remove her any time on the PA page, Set up.' : '<p class="note">3. They open the link, type the code, and see your HQ. They can look but not change anything. Remove them any time in Settings.') + '</p><div class="btns" style="margin-top:14px"><button class="btn" id="vwDone">Done</button></div>', function (dr) {
    $('#vwC', dr).addEventListener('click', function () { var i = $('#vwL', dr); i.select(); (navigator.clipboard ? navigator.clipboard.writeText(link) : Promise.reject()).then(function () { G.toast('Link copied'); }).catch(function () { try { document.execCommand('copy'); G.toast('Link copied'); } catch (e) { G.toast('Press and hold the link to copy it'); } }); });
    $('#vwDone', dr).addEventListener('click', G.closeDrawer);
  });
}
var _se = G.settingsExtra, _sw = G.settingsWire;
G.settingsExtra = function () {
  return (G.on('viewer') && !G.isViewer() ? '<div class="box" id="setView"><div class="box-h"><h2>View-only logins</h2><div class="r"><button class="btn ghost sm" id="vwAdd">+ Make one</button></div></div><p class="note" style="margin-bottom:10px">For your coach, or anyone you choose. They see the pages you tick and cannot change anything. Remove them here any time.</p><div id="vwList"><div class="empty sm">Loading...</div></div></div>' : '') + (_se ? _se() : '');
};
G.settingsWire = function (pg) {
  if (_sw) _sw(pg);
  if ($('#setView', pg)) { loadList(); $('#vwAdd', pg).addEventListener('click', function () { editDrawer(null); }); }
};
})();
