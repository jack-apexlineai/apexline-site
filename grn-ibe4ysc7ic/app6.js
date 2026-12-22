/* GRN Personal HQ, part 6 (23 Dec 2026, George's videos of 22 Dec):
   1. Delegate straight from Projects: a Delegate button on any item, and Pick from Projects on the Delegated page.
   2. Today: the Next up and Today tiles open today's calendar (Savings and To fit in already open their pages).
   3. To fit in: every item has two plain choices, Add to calendar or Put in a project. A note put in a project
      leaves the list (the action is kept as 'placed', the same as one put in the calendar).
   The calendar's Today, Week, Month and Year tabs live in app.js (calTabs). */
(function () {
'use strict';
var G = window.GRN, esc = G.esc, $ = G.$, $$ = G.$$, R = G.R, byId = G.byId, saveRec = G.saveRec, editRec = G.editRec, short = G.short;

/* ---------- pick a workspace (used by To fit in) ---------- */
function groups() { return G.proj ? G.proj.groups() : []; }
function workspaceDrawer(o) {
  var gs = groups();
  G.openDrawer('<h3>' + esc(o.title) + '</h3><p class="note" style="margin-bottom:12px">' + esc(o.preview) + '</p>' +
    '<label class="fl"><span>Project</span><select class="sel" id="wsP">' + gs.map(function (g) { return '<option value="' + g.id + '">' + esc(g.data.name) + '</option>'; }).join('') + '<option value="">A new project...</option></select></label>' +
    '<label class="fl" id="wsNl"' + (gs.length ? ' hidden' : '') + '><span>Name of the new project</span><input class="in" id="wsN" maxlength="80"></label>' +
    '<div class="btns"><button class="btn" id="wsGo">' + esc(o.go || 'Put it there') + '</button></div>', function (dr) {
    var sel = $('#wsP', dr);
    sel.addEventListener('change', function () { $('#wsNl', dr).hidden = !!sel.value; if (!sel.value) $('#wsN', dr).focus(); });
    $('#wsGo', dr).addEventListener('click', function () {
      var pid = sel.value, nm = $('#wsN', dr).value.trim(), btn = this;
      if (!pid && !nm) return G.toast('Pick a project or name a new one');
      btn.disabled = true;
      (pid ? Promise.resolve(byId(pid)) : saveRec('project', { name: nm, status: 'Active', sort: groups().length }))
        .then(function (p) { return o.done(p); })
        .catch(function (e) { btn.disabled = false; G.fail(e); });
    });
  });
}
G.workspaceDrawer = workspaceDrawer;

/* ---------- To fit in: Put in a project ---------- */
if (G.on('projects')) {
  G.toProject = function (task) {
    workspaceDrawer({ title: 'Put this in a project', preview: task.title, go: 'Put it in the project', done: function (p) {
      return saveRec('ptask', { t: task.title.slice(0, 140), notes: task.title.length > 140 ? task.title : null, pri: null, st: null, date: null, sort: R('ptask', p.id).length, from_task: task.id }, { parent: p.id })
        .then(function () { return G.patch('tasks?id=eq.' + task.id, { status: 'placed' }); })
        .then(function () { G.D.tasks = G.D.tasks.filter(function (x) { return x.id !== task.id; }); G.closeDrawer(); G.toast('Moved to ' + p.data.name + ' on your Projects board'); G.render(); });
    } });
  };
  document.addEventListener('click', function (e) {
    var b = e.target.closest('[data-tproj]'); if (!b) return;
    e.stopPropagation();
    var t = G.D.tasks.filter(function (x) { return x.id === b.dataset.tproj; })[0]; if (t) G.toProject(t);
  });
}

/* ---------- Today: Next up and Today open today's calendar ---------- */
document.addEventListener('click', function (e) { if (e.target.closest('[data-caltoday]')) { G.cal.view = 'day'; G.cal.day = G.today(); } }, true);

/* ---------- Delegate from Projects ---------- */
var DELEG = G.on('delegate') && G.on('projects');
function openDeleg(it) { return R('deleg').filter(function (r) { return r.data.item === it.id && r.data.status !== 'Done'; }).sort(function (a, b) { return a.created_at < b.created_at ? 1 : -1; })[0] || null; }
function groupName(it) { var g = byId(it.parent); return g ? g.data.name : ''; }
function delegItem(it) {
  var ex = openDeleg(it);
  if (ex) return editRec('deleg', 'delegated task', G.delSpec, ex);
  var t = G.today(), gn = groupName(it);
  editRec('deleg', 'delegated task', G.delSpec, null, {
    intro: '<p class="note" style="margin-bottom:12px">From <b>' + esc(gn || 'Projects') + '</b>. It stays on your board with who has it.</p>',
    def: { task: it.data.t, status: 'Open', due: G.addDays(t, 2), chase: G.addDays(t, 1) },
    before: function (d) { d.item = it.id; d.from = gn; return d; }
  });
}
G.delegItem = delegItem;
if (DELEG) {
  G.delegChip = function (it) {
    var r = openDeleg(it); if (!r) return '';
    var late = r.data.due && r.data.due < G.today();
    return '<span class="pchip deleg' + (late ? ' late' : '') + '" title="Delegated">With ' + esc(r.data.who) + (r.data.due ? ', by ' + short(r.data.due) : '') + '</span>';
  };
  G.delegBtn = function (it, size) { var r = openDeleg(it); return '<button class="btn ghost' + (size ? ' ' + size : '') + '" data-delit="' + it.id + '">' + (r ? 'Delegated to ' + esc(r.data.who) : 'Delegate') + '</button>'; };
  G.delegFrom = function (d) { return d.item && byId(d.item) ? ' · from ' + esc(groupName(byId(d.item)) || 'Projects') : ''; };
  G.delegPickBtn = function () { return '<button class="btn ghost sm" id="dlPick">Pick from Projects</button>'; };
  document.addEventListener('click', function (e) {
    var b = e.target.closest('[data-delit]');
    if (b) { var it = byId(b.dataset.delit); if (it) delegItem(it); return; }
    if (e.target.closest('#dlPick')) pickDrawer();
  });
}
function pickDrawer() {
  var gs = groups(), open = R('ptask').filter(function (x) { return x.data.st !== 'Done'; });
  var list = function (q) {
    q = (q || '').toLowerCase();
    var html = gs.map(function (g) {
      var its = open.filter(function (x) { return x.parent === g.id && (!q || x.data.t.toLowerCase().indexOf(q) >= 0); }).sort(function (a, b) { return (a.data.sort || 0) - (b.data.sort || 0); });
      return its.length ? '<div class="dpk-g"><h4>' + esc(g.data.name) + '</h4>' + its.map(function (x) { var r = openDeleg(x); return '<button type="button" class="dpk-i" data-dpk="' + x.id + '"><span>' + esc(x.data.t) + '</span>' + (r ? '<small>With ' + esc(r.data.who) + '</small>' : '') + '</button>'; }).join('') + '</div>' : '';
    }).join('');
    return html || '<div class="empty sm">' + (open.length ? 'Nothing matches.' : 'No open items on your Projects board yet.') + '</div>';
  };
  G.openDrawer('<h3>Pick from Projects</h3><p class="note" style="margin-bottom:10px">Tap the item to hand over. It stays on your board with who has it.</p><input class="in" id="dpkQ" placeholder="Search your items" autocomplete="off" style="margin-bottom:10px"><div id="dpkL" class="dpk">' + list('') + '</div>', function (dr) {
    var wire = function () { $$('[data-dpk]', dr).forEach(function (b) { b.addEventListener('click', function () { delegItem(byId(b.dataset.dpk)); }); }); };
    $('#dpkQ', dr).addEventListener('input', function () { $('#dpkL', dr).innerHTML = list(this.value); wire(); });
    wire();
  });
}
})();
