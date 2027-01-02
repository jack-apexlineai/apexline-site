/* GRN Personal HQ: the PA section (31 Dec 2026, George: "On this delegate section, can I change that to PA? ... link to the vault, so
   Danielle can upload all documents, insurances, etc... it actually pulls through her section here with the tasks that she's got to get
   done... a section with her daily to-do's very similar to this").
   Four tabs on the PA page:
   - Her day: her daily to-do list, records kind 'pa_todo' { t, done, done_at, by: 'george' | 'pa' } with day = the London date.
     Unfinished items from earlier days wait under "Not finished from before" until moved to today; nothing is lost overnight.
   - Her tasks: the open items of her project group (his "Danielle todo list"), the same ptask records as on Projects. Ticking here
     ticks the real item; adding here adds to that group.
   - Delegated: George sees his full delegated list as before. Danielle sees only what is delegated to her name.
   - Documents: upload straight into the Vault. Files go under vault/pa/... and the record is a normal 'doc' with by 'pa', so they show
     in George's Vault too (marked PA). Danielle sees only these, never the rest of his Vault.
   Which name and group: George picks them (Set up, saved as pref 'pa'). Danielle's own login gets them from hq-auth whoami.
   No new table: records kinds only. Her login and its database lock are in view.js, app.js and tools/golive_pa.sql.
   2 Jan (George, pk 58454): tabs are Day, Tasks, Delegated, Documents. On Tasks a star picks up to three tasks as today's tasks; they show
   at the top of Day. The star is the same today pick as on Projects (data.today and today_at), which pa_guard already lets Danielle change. */
(function () {
'use strict';
var G = window.GRN, $ = G.$, $$ = G.$$, esc = G.esc, R = G.R, byId = G.byId, saveRec = G.saveRec, delRec = G.delRec, short = G.short;
var DOC_C = ['Insurance', 'Contract', 'Vehicle', 'Property', 'Statement', 'Tax', 'Personal', 'Other'];
var st = { tab: 'day', day: null };
function isPA() { return !!(G.isPA && G.isPA()); }
G.paCfg = function () {
  if (isPA()) return { name: (G.viewer && G.viewer.name) || 'PA', group: (G.viewer && G.viewer.pa_group) || null };
  var p = (G.pref && G.pref('pa')) || {}, name = p.name || 'Danielle', gs = G.proj ? G.proj.groups() : R('project');
  var g = p.group && byId(p.group) ? p.group : null;
  if (!g) { var hit = gs.filter(function (x) { return (x.data.name || '').toLowerCase().indexOf(name.toLowerCase()) >= 0; })[0]; g = hit ? hit.id : null; }
  return { name: name, group: g };
};
function mineDeleg(name) { var n = (name || '').toLowerCase(); return R('deleg').filter(function (r) { return n && String(r.data.who || '').toLowerCase().indexOf(n) >= 0; }); }
function openTasks(gid) { return gid ? R('ptask', gid).filter(function (x) { return x.data.st !== 'Done'; }).sort(function (a, b) { return (a.data.sort || 0) - (b.data.sort || 0) || (a.created_at < b.created_at ? -1 : 1); }) : []; }
function doneTasks(gid) { return gid ? R('ptask', gid).filter(function (x) { return x.data.st === 'Done'; }).sort(function (a, b) { return (a.data.done_at || '') < (b.data.done_at || '') ? 1 : -1; }) : []; }
function todos(day) { return R('pa_todo').filter(function (r) { return r.day === day; }).sort(function (a, b) { return (a.data.done ? 1 : 0) - (b.data.done ? 1 : 0) || (a.created_at < b.created_at ? -1 : 1); }); }
function carried(t) { return R('pa_todo').filter(function (r) { return r.day < t && !r.data.done; }).sort(function (a, b) { return a.day < b.day ? -1 : 1; }); }
function paDocs() { return R('doc').filter(function (r) { return r.data.by === 'pa'; }).sort(function (a, b) { return a.created_at < b.created_at ? 1 : -1; }); }
var CK = '<svg viewBox="0 0 24 24"><path d="M5 12l5 5 9-10"/></svg>';
var THREE = 3;
function viewOnly() { return !!(G.isViewer && G.isViewer()) && !isPA(); }
// Today's three: tasks on her list starred for today (open first, then the ones ticked off today), in the order they were starred.
function starred(gid) { var t = G.today(); return gid ? R('ptask', gid).filter(function (x) { return x.data.today === t; }).sort(function (a, b) { return ((a.data.st === 'Done') - (b.data.st === 'Done')) || ((a.data.today_at || '') < (b.data.today_at || '') ? -1 : 1); }) : []; }
function starBtn(it) {
  var d = it.data, on = d.today === G.today();
  if (d.st === 'Done' || viewOnly()) return '';
  return '<button class="ptoday pa-star' + (on ? ' on' : '') + '" data-pastar="' + it.id + '" aria-pressed="' + on + '" title="' + (on ? 'Take it off today' : 'One of today\'s three') + '" aria-label="' + (on ? 'Take ' + esc(d.t) + ' off today' : 'Star ' + esc(d.t) + ' for today') + '">' + (on ? '★' : '☆') + '<span>Today</span></button>';
}
function taskRow(it, opt) {
  var d = it.data, done = d.st === 'Done', t = G.today(), late = d.date && d.date < t && !done;
  return '<div class="pit' + (done ? ' done' : '') + (opt && opt.three ? ' pa-three-row' : '') + '"><button class="pck" data-patask="' + it.id + '" aria-label="' + (done ? 'Not done: ' : 'Done: ') + esc(d.t) + '">' + CK + '</button><div class="pmain">' +
    (isPA() || !G.on('jobcards') ? '<span class="pt pa-t">' + esc(d.t) + '</span>' : '<a class="pt pa-t" href="#projects/job/' + it.id + '">' + esc(d.t) + '</a>') +
    '<div class="pmeta">' + (d.pri ? '<span class="pchip pri-' + d.pri.toLowerCase() + '">' + esc(d.pri) + '</span>' : '') + (done ? '<span class="pchip st-done">Done' + (d.done_at ? ' ' + short(d.done_at) : '') + '</span>' : d.st ? '<span class="pchip">' + esc(d.st) + '</span>' : '') + (d.date ? '<span class="pdate' + (late ? ' late' : '') + '">' + short(d.date) + '</span>' : '') + '</div></div>' + starBtn(it) + '</div>';
}
function threeBox(cfg) {
  if (!cfg.group) return '';
  var l = starred(cfg.group), dn = l.filter(function (x) { return x.data.st === 'Done'; }).length;
  return '<div class="box pa-three"><div class="box-h"><h2>Today\'s three <span>★</span></h2><div class="r"><span class="ptcount' + (l.length && dn === l.length ? ' full' : '') + '">' + (l.length ? dn + ' of ' + l.length + ' done' : 'None picked') + '</span></div></div>' +
    (l.length ? l.map(function (it) { return taskRow(it, { three: 1 }); }).join('') : '<div class="empty sm">Star up to three tasks on <button class="linkb" data-pago="tasks">Tasks</button> and they show here as today\'s tasks.</div>') + '</div>';
}

function dayTab(cfg) {
  var t = G.today(), day = st.day || t, tom = G.addDays(t, 1), l = todos(day), dn = l.filter(function (r) { return r.data.done; }).length, old = day === t ? carried(t) : [];
  var row = function (r, opt) {
    var d = r.data;
    return '<div class="pit pa-row' + (d.done ? ' done' : '') + '"><button class="pck" data-patick="' + r.id + '" aria-label="' + (d.done ? 'Not done: ' : 'Done: ') + esc(d.t) + '">' + CK + '</button>' +
      '<div class="pmain"><span class="pt pa-t">' + esc(d.t) + '</span><div class="pmeta">' + (opt && opt.old ? '<span class="pdate late">From ' + short(r.day) + '</span>' : '') + (d.by === 'george' && isPA() ? '<span class="chip">From George</span>' : d.by === 'pa' && !isPA() ? '<span class="chip">Added by ' + esc(cfg.name) + '</span>' : '') + '</div></div>' +
      (opt && opt.old ? '<button class="btn ghost sm" data-pamove="' + r.id + '">Move to today</button>' : d.done ? '' : day === t ? '<button class="btn ghost sm pa-tom" data-patom="' + r.id + '" title="Move to tomorrow">Tomorrow</button>' : '') +
      '<button class="pa-x" data-padel="' + r.id + '" aria-label="Remove ' + esc(d.t) + '">×</button></div>';
  };
  return (day === t ? threeBox(cfg) : '') + '<div class="seg pa-days">' + [[t, 'Today'], [tom, 'Tomorrow']].map(function (x) { return '<button data-paday="' + x[0] + '" class="' + (x[0] === day ? 'on' : '') + '">' + x[1] + ' <small>' + G.dname(x[0], { weekday: 'short', day: 'numeric', month: 'short' }) + '</small></button>'; }).join('') + '</div>' +
    (old.length ? '<div class="box pa-old"><div class="box-h"><h2>Not finished from before <span>' + old.length + '</span></h2><div class="r"><button class="btn sm" data-pamoveall>Move all to today</button></div></div>' + old.map(function (r) { return row(r, { old: 1 }); }).join('') + '</div>' : '') +
    '<div class="box"><div class="box-h"><h2>' + (day === t ? (isPA() ? 'Today' : esc(cfg.name) + '\'s day') : 'Tomorrow') + '</h2><div class="r"><span class="ptcount' + (l.length && dn === l.length ? ' full' : '') + '" data-pacount>' + (l.length ? dn + ' of ' + l.length + ' done' : 'Nothing yet') + '</span></div></div>' +
    (l.length ? l.map(function (r) { return row(r); }).join('') : '<div class="empty sm">' + (day === t ? 'Nothing on ' + esc(cfg.name) + '\'s day yet. Add the first job below.' : 'Plan tomorrow here.') + '</div>') +
    '<form class="padd pa-add" data-paadd><input class="in" maxlength="160" placeholder="+ Add to ' + (day === t ? 'today' : 'tomorrow') + '" aria-label="Add a to-do"><button class="btn">Add</button></form></div>';
}
function tasksTab(cfg) {
  var gs = G.proj ? G.proj.groups() : R('project'), g = cfg.group ? byId(cfg.group) : null;
  if (!g) return '<div class="box"><div class="empty">' + (isPA() ? 'George has not linked your task list yet.' : 'Which project group holds ' + esc(cfg.name) + '\'s tasks? Pick it in <button class="linkb" data-paset>Set up</button>.') + '</div></div>';
  var o = openTasks(g.id), dn = doneTasks(g.id).slice(0, 8), t = G.today(), ns = starred(g.id).length;
  var row = function (it) { return taskRow(it); };
  return '<div class="box"><div class="box-h"><h2>' + esc(g.data.name) + ' <span>' + o.length + ' to do</span></h2><div class="r">' + (viewOnly() ? '' : '<span class="ptcount' + (ns >= THREE ? ' full' : '') + '" data-pathree>★ ' + ns + ' of ' + THREE + ' for today</span>') + (isPA() ? '' : '<a class="btn ghost sm" href="#projects">On Projects</a>') + '</div></div>' +
    (o.length ? o.map(row).join('') : '<div class="empty sm">All done. Nothing open on this list.</div>') +
    '<form class="padd pa-add" data-pataskadd><input class="in" maxlength="140" placeholder="+ Add a task to ' + esc(g.data.name) + '" aria-label="Add a task"><button class="btn">Add</button></form></div>' +
    (dn.length ? '<div class="box"><div class="box-h"><h2>Done recently</h2></div>' + dn.map(row).join('') + '</div>' : '');
}
function delegTab(cfg) {
  if (!isPA()) return '<div id="paDel"></div>';
  var t = G.today(), l = mineDeleg(cfg.name).sort(function (a, b) { return (a.data.status === 'Done') - (b.data.status === 'Done') || ((a.data.due || '9') < (b.data.due || '9') ? -1 : 1); });
  return '<div class="box"><div class="box-h"><h2>Given to you by George</h2></div>' + (l.length ? '<ul class="lines">' + l.map(function (r) { var d = r.data, late = d.due && d.due < t && d.status !== 'Done';
    return '<li><span class="grow"><b>' + esc(d.task) + '</b><br><span class="asof' + (late ? ' badc' : '') + '">' + (d.due ? 'By ' + short(d.due) : '') + '</span>' + (d.notes ? '<br><span class="asof">' + esc(d.notes) + '</span>' : '') + '</span>' + (d.status === 'Done' ? '<span class="chip real">Done</span>' : '<button class="btn sm" data-padeldone="' + r.id + '">Done</button>') + '</li>'; }).join('') + '</ul>' : '<div class="empty sm">Nothing delegated to you right now.</div>') + '</div>';
}
function docsTab(cfg) {
  var docs = paDocs(), t = G.today();
  return '<div class="dash"><div class="col"><div class="box"><div class="box-h"><h2>Add a document</h2></div>' +
    '<label class="fl"><span>Document</span><input class="in" id="paDt" maxlength="120" placeholder="e.g. Fleet insurance 2027"></label>' +
    '<div class="row2"><label class="fl"><span>Type</span><select class="sel" id="paDc">' + DOC_C.map(function (c) { return '<option>' + c + '</option>'; }).join('') + '</select></label><label class="fl"><span>Renewal or expiry</span><input class="in" type="date" id="paDr"></label></div>' +
    '<label class="fl"><span>File (PDF or photo, up to 25 MB)</span><input type="file" id="paDf" accept=".pdf,image/*,.doc,.docx,.xls,.xlsx"></label><button class="btn pa-up" id="paDup">Save to the Vault</button>' +
    '<p class="note" style="margin-top:10px">' + (isPA() ? 'It goes straight into George\'s Vault. You see the documents you add here.' : 'Saved into your Vault, marked PA. ' + esc(cfg.name) + ' sees only these, never the rest of your Vault.') + '</p></div></div>' +
    '<div class="col"><div class="box"><div class="box-h"><h2>PA documents <span>' + docs.length + '</span></h2></div>' + (docs.length ? '<ul class="lines">' + docs.map(function (r) { var d = r.data, soon = d.renewal && d.renewal >= t && G.diffDays(t, d.renewal) <= 60, old = d.renewal && d.renewal < t;
      return '<li><span class="grow"><b>' + esc(d.title) + '</b> <span class="chip">' + esc(d.cat || 'Other') + '</span>' + (soon ? ' <span class="chip warnc">Renews ' + short(d.renewal) + '</span>' : old ? ' <span class="chip badc">Expired ' + short(d.renewal) + '</span>' : '') + '<br><span class="asof">Added ' + short(r.created_at.slice(0, 10)) + (d.by_name ? ' by ' + esc(d.by_name) : '') + '</span></span>' + (d.path ? '<button class="btn ghost sm" data-paopen="' + r.id + '">Open</button>' : '') + '</li>'; }).join('') + '</ul>' : '<div class="empty sm">No documents yet.</div>') + '</div></div></div>';
}
// Her own login (31 Dec): one PA login, pages exactly ['pa'], made and removed here. The private link plus a 6 number code, like the
// coach's view-only login, but she can work in her section. The database lock is tools/golive_pa.sql.
function paLogin() { return G.fn('hq-auth', { action: 'viewer-list' }).then(function (j) { return (j.viewers || []).filter(function (v) { return v.pages.length === 1 && v.pages[0] === 'pa'; })[0] || null; }); }
function loginBox(dr, cfg) {
  var box = $('#paLog', dr); if (!box) return;
  paLogin().then(function (v) {
    var ago = function (iso) { if (!iso) return 'Not opened yet'; var d = G.L(new Date(iso)); return 'Last opened ' + (d.day === G.today() ? 'today ' + d.hm : short(d.day) + ' ' + d.hm); };
    box.innerHTML = v ? '<p><b>' + esc(v.name) + '</b> has her own login. <span class="asof">' + ago(v.last_seen) + (v.locked ? ' · locked, wrong codes' : '') + '</span></p><div class="btns"><button class="btn ghost sm" data-palnew>New link and code</button><button class="btn ghost sm bad" data-paloff>Remove her login</button></div>'
      : '<p class="note" style="margin-bottom:10px">Give ' + esc(cfg.name) + ' her own login. She sees only this PA section: her day, her tasks, what you delegate to her and the PA documents. Never your money, journal, health, other projects or the rest of your Vault.</p><button class="btn sm" data-palmake' + (cfg.group ? '' : ' disabled') + '>Give ' + esc(cfg.name) + ' her own login</button>' + (cfg.group ? '' : '<p class="note">Pick her task list first.</p>');
    var mk = $('[data-palmake]', box); if (mk) mk.addEventListener('click', function () { mk.disabled = true; G.fn('hq-auth', { action: 'viewer-create', name: cfg.name, pages: ['pa'], pa_group: cfg.group }).then(function (r) { G.viewShowSecret(cfg.name, r, true); }).catch(function (e) { mk.disabled = false; G.fail(e); }); });
    var nw = $('[data-palnew]', box); if (nw) nw.addEventListener('click', function () { if (!confirm('Make a new link and code for ' + v.name + '? Her old link stops working straight away.')) return; G.fn('hq-auth', { action: 'viewer-reset', id: v.id }).then(function (r) { G.viewShowSecret(v.name, r, true); }).catch(G.fail); });
    var off = $('[data-paloff]', box); if (off) off.addEventListener('click', function () { if (!confirm('Remove ' + v.name + '\'s login? She is signed out straight away. Her to-dos and documents stay.')) return; G.fn('hq-auth', { action: 'viewer-delete', id: v.id }).then(function () { G.toast('Removed. Her link no longer works.'); loginBox(dr, cfg); }).catch(G.fail); });
  }).catch(function (e) { box.innerHTML = '<div class="empty sm">Could not load: ' + esc(e.message) + '</div>'; });
}
function setupDrawer() {
  var cfg = G.paCfg(), gs = G.proj ? G.proj.groups() : R('project'), logins = G.on('viewer') && G.on('palogin');   // 'palogin' stays off until tools/golive_pa.sql is run and the new hq-auth is deployed
  G.openDrawer('<h3>Set up the PA section</h3><label class="fl"><span>Your PA\'s name</span><input class="in" id="paN" maxlength="60" value="' + esc(cfg.name) + '"></label>' +
    '<label class="fl"><span>Her task list on Projects</span><select class="sel" id="paG"><option value="">Pick a group</option>' + gs.map(function (g) { return '<option value="' + g.id + '"' + (g.id === cfg.group ? ' selected' : '') + '>' + esc(g.data.name) + '</option>'; }).join('') + '</select></label>' +
    '<p class="note" style="margin-bottom:12px">Delegated items show for her when the Who box has her name.</p><div class="btns"><button class="btn" id="paSave">Save</button></div>' +
    (logins ? '<h3 style="margin-top:22px">Her own login</h3><div id="paLog"><div class="empty sm">Loading...</div></div>' : ''), function (dr) {
    $('#paSave', dr).addEventListener('click', function () {
      var n = $('#paN', dr).value.trim() || 'Danielle', g = $('#paG', dr).value || null;
      G.setPref('pa', { name: n, group: g })
        .then(function () { return logins ? paLogin().then(function (v) { return v ? G.fn('hq-auth', { action: 'viewer-update', id: v.id, name: n, pages: ['pa'], pa_group: g }) : null; }) : null; })
        .then(function () { G.closeDrawer(); G.toast('Saved'); G.render(); }).catch(G.fail);
    });
    if (logins) loginBox(dr, cfg);
  });
}
G.paPage = function (pg, legacy) {
  var cfg = G.paCfg(), t = G.today(), pa = isPA();
  if (st.day && st.day < t) st.day = null;
  var nDay = todos(t).filter(function (r) { return !r.data.done; }).length + carried(t).length, nTask = openTasks(cfg.group).length, nDel = pa ? mineDeleg(cfg.name).filter(function (r) { return r.data.status !== 'Done'; }).length : R('deleg').filter(function (r) { return r.data.status !== 'Done'; }).length;
  var tabs = [['day', 'Day', nDay], ['tasks', 'Tasks', nTask], ['deleg', 'Delegated', nDel], ['docs', 'Documents', paDocs().length]];
  G.head(pa ? 'Signed in as ' + esc(cfg.name) + ' · ' + G.dname(t) : esc(cfg.name) + '\'s day, tasks and documents', pa ? 'PA · ' + esc(cfg.name) : 'PA');
  pg.innerHTML = (pa ? '<div class="vw-top pa-top"><span class="chip real">PA</span><span class="note">You see your own section of George\'s HQ.</span><button class="linkb" data-vw="out">Sign out</button></div>' : '') +
    '<div class="pa-bar"><div class="seg pa-tabs">' + tabs.map(function (x) { return '<button data-patab="' + x[0] + '" class="' + (x[0] === st.tab ? 'on' : '') + '">' + x[1] + (x[2] ? ' <b class="pa-n">' + x[2] + '</b>' : '') + '</button>'; }).join('') + '</div>' + (pa ? '' : '<button class="btn ghost sm" data-paset>Set up</button>') + '</div>' +
    '<div id="paBody">' + (st.tab === 'tasks' ? tasksTab(cfg) : st.tab === 'deleg' ? delegTab(cfg) : st.tab === 'docs' ? docsTab(cfg) : dayTab(cfg)) + '</div>';
  if (st.tab === 'deleg' && !pa && legacy) { legacy($('#paDel', pg)); G.head(esc(cfg.name) + '\'s day, tasks and documents', 'PA'); }
  var out = $('[data-vw="out"]', pg); if (out) out.addEventListener('click', function () { G.lock(); });
  $$('[data-patab]', pg).forEach(function (b) { b.addEventListener('click', function () { st.tab = b.dataset.patab; G.render(); }); });
  $$('[data-pago]', pg).forEach(function (b) { b.addEventListener('click', function () { st.tab = b.dataset.pago; G.render(); }); });
  $$('[data-paset]', pg).forEach(function (b) { b.addEventListener('click', setupDrawer); });
  $$('[data-paday]', pg).forEach(function (b) { b.addEventListener('click', function () { st.day = b.dataset.paday === t ? null : b.dataset.paday; G.render(); }); });
  var keep = function (p) { return p.then(function () { G.render(); }).catch(G.fail); };
  var f = $('[data-paadd]', pg); if (f) f.addEventListener('submit', function (e) { e.preventDefault(); var i = $('input', f), v = i.value.trim(); if (!v) return; i.value = ''; keep(saveRec('pa_todo', { t: v, done: false, by: pa ? 'pa' : 'george' }, { day: st.day || t })).then(function () { var n = $('[data-paadd] input'); if (n) n.focus(); }); });
  $$('[data-patick]', pg).forEach(function (b) { b.addEventListener('click', function () { var r = byId(b.dataset.patick), on = !r.data.done; b.disabled = true; keep(saveRec('pa_todo', Object.assign({}, r.data, { done: on, done_at: on ? new Date().toISOString() : null }), { id: r.id, day: r.day })); }); });
  $$('[data-patom]', pg).forEach(function (b) { b.addEventListener('click', function () { var r = byId(b.dataset.patom); keep(saveRec('pa_todo', r.data, { id: r.id, day: G.addDays(t, 1) })); G.toast('Moved to tomorrow'); }); });
  $$('[data-pamove]', pg).forEach(function (b) { b.addEventListener('click', function () { var r = byId(b.dataset.pamove); keep(saveRec('pa_todo', Object.assign({}, r.data, { from: r.data.from || r.day }), { id: r.id, day: t })); }); });
  var all = $('[data-pamoveall]', pg); if (all) all.addEventListener('click', function () { all.disabled = true; keep(Promise.all(carried(t).map(function (r) { return saveRec('pa_todo', Object.assign({}, r.data, { from: r.data.from || r.day }), { id: r.id, day: t }); }))); });
  $$('[data-padel]', pg).forEach(function (b) { b.addEventListener('click', function () { var r = byId(b.dataset.padel); if (!confirm('Remove "' + r.data.t + '"?')) return; keep(delRec(r.id)); }); });
  $$('[data-pastar]', pg).forEach(function (b) { b.addEventListener('click', function () {
    var it = byId(b.dataset.pastar); if (!it || b.disabled) return; var on = it.data.today !== t;
    if (on && starred(it.parent).filter(function (x) { return x.data.st !== 'Done'; }).length >= THREE) return G.toast('Three picked for today already. Take one off first.');
    b.disabled = true;
    saveRec('ptask', Object.assign({}, it.data, { today: on ? t : null, today_at: on ? new Date().toISOString() : null }), { id: it.id, parent: it.parent, day: it.day })
      .then(function () { var n = starred(it.parent).length; G.toast(on ? 'Today\'s three: ' + n + ' of ' + THREE : 'Off today'); G.render(); }).catch(function (e) { b.disabled = false; G.fail(e); });
  }); });
  $$('[data-patask]', pg).forEach(function (b) { b.addEventListener('click', function () { var it = byId(b.dataset.patask), was = it.data.st === 'Done'; b.disabled = true; keep(saveRec('ptask', Object.assign({}, it.data, { st: was ? null : 'Done', done_at: was ? null : t }), { id: it.id, parent: it.parent, day: it.day })); }); });
  var tf = $('[data-pataskadd]', pg); if (tf) tf.addEventListener('submit', function (e) { e.preventDefault(); var i = $('input', tf), v = i.value.trim(); if (!v) return; i.value = ''; keep(saveRec('ptask', { t: v, pri: null, st: null, date: null, sort: R('ptask', cfg.group).length, by: pa ? 'pa' : undefined }, { parent: cfg.group })); });
  $$('[data-padeldone]', pg).forEach(function (b) { b.addEventListener('click', function () { var r = byId(b.dataset.padeldone); b.disabled = true; keep(saveRec('deleg', Object.assign({}, r.data, { status: 'Done', done: t }), { id: r.id })); }); });
  var up = $('#paDup', pg); if (up) up.addEventListener('click', function () {
    var title = $('#paDt', pg).value.trim(), file = $('#paDf', pg).files[0];
    if (!title) return G.toast('Give the document a name');
    if (file && file.size > 25 * 1024 * 1024) return G.toast('That file is over 25 MB');
    up.disabled = true; up.textContent = 'Saving...';
    var path = file ? 'pa/' + crypto.randomUUID() + '/' + file.name.replace(/[^A-Za-z0-9._-]+/g, '_').slice(-80) : null;
    var d = { title: title, cat: $('#paDc', pg).value, renewal: $('#paDr', pg).value || null, notes: '', by: 'pa', by_name: pa ? cfg.name : 'George' };
    (file ? G.storage('POST', 'object/vault/' + path, file, file.type || 'application/octet-stream') : Promise.resolve())
      .then(function () { return saveRec('doc', Object.assign(d, file ? { path: path, name: file.name, size: file.size, mime: file.type } : {})); })
      .then(function () { G.toast('Saved to the Vault'); G.render(); }).catch(function (e) { up.disabled = false; up.textContent = 'Save to the Vault'; G.fail(e); });
  });
  $$('[data-paopen]', pg).forEach(function (b) { b.addEventListener('click', function () { var r = byId(b.dataset.paopen), w = window.open('', '_blank'); G.storage('POST', 'object/sign/vault/' + r.data.path, JSON.stringify({ expiresIn: 120 }), 'application/json').then(function (res) { return res.json(); }).then(function (j) { var u = G.fileUrl ? G.fileUrl(j.signedURL) : G.SB + '/storage/v1' + j.signedURL; if (w) w.location = u; else location.href = u; }).catch(function (e) { if (w) w.close(); G.fail(e); }); }); });
};
})();
