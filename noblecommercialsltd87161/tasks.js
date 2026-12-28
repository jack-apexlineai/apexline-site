/* Team tasks (asked for on 6 Dec: "a live to-do planner... a mirror image of this would be great in the system so I can eliminate
   this system and there's one platform so we can all keep each other updated and talk to one another throughout the course
   of the day"). Today > Team tasks, for the office team only: never technicians, drivers or the wall screen.
   - Boards, each with its own members. Only members see a board and its tasks; the owner sees every board. The database
     says the same (its own rules), so a board is never sent to a sign in that is not on it.
   - Sub headings (groups) inside a board. A task has a title, an owner, a status, a priority, a due date (or the days to do
     it by), notes, a thread of updates (who said what, when, with @ to name someone) and a link to a job, vehicle or customer.
   - Drag a task to put it in order, or into another sub heading (George, 28 Dec: "drag the list to where we want it in order of
     priority"). With a mouse, anywhere on the row that is not a box or a button; on a phone or tablet, by the dots (the rest
     of the row scrolls). Arrow up and down on the dots move it by keyboard. The order is saved on the task, so everyone on
     the board sees the same order on every device. A done task keeps its place.
   - Filters: all, mine, overdue, by owner, by status, hide done, and a search.
   - New for you: an update, a status change or a task given to you by someone else since you last opened it, on a task you
     own, made, wrote on or are named in. Counted on the menu and on the task, with a small "new" note in the app. No email,
     no push notifications.
   - Home: My tasks today (overdue, due today and critical), for whoever is signed in.
   - Import from Monday.com: the board export (Excel or CSV), with a preview, the columns and people matched, onto a new or
     existing board. A second import of the same file adds nothing twice.
   Records: taskBoards (one per board), tasks (one per task; each update is a field of its own, so two people writing at
   once both keep theirs) and taskSeen (one per person: when they last opened each task). Same file in workshop-demo,
   where it starts with made up sample boards. */
(function () {
  var O = WS.O; if (!O || !O.SCREENS) return;
  var $ = WS.$, esc = WS.esc, S = O.SCREENS, W = O.WIRE;
  var LIVE = !!(window.NB && NB.start);
  var T = WS.teamTasks = {};

  var STATUS = [{ k: 'todo', n: 'Not started', c: '#7D8799' }, { k: 'working', n: 'Working on it', c: '#E9930C' },
    { k: 'stuck', n: 'Stuck', c: '#D83A52' }, { k: 'done', n: 'Done', c: '#00A35F' }];
  var PRIO = [{ k: '', n: 'No priority', c: '' }, { k: 'critical', n: 'Critical', c: '#2B2F3E' }, { k: 'high', n: 'High', c: '#6B2FD6' },
    { k: 'medium', n: 'Medium', c: '#4F5BD5' }, { k: 'low', n: 'Low', c: '#4A90E2' }];
  var GCOL = ['#4A90E2', '#00A35F', '#E9930C', '#D83A52', '#9B51E0', '#0F8B8D', '#E05A9B', '#6D7882'];
  T.STATUS = STATUS; T.PRIO = PRIO;
  function sOf(k) { return STATUS.filter(function (s) { return s.k === k; })[0] || STATUS[0]; }
  function pOf(k) { return PRIO.filter(function (p) { return p.k === (k || ''); })[0] || PRIO[0]; }

  /* ids that never repeat, even several made in the same millisecond (WS.uid can: two sub headings got one id in a test) */
  var uidN = 0;
  function newId(p) { return (p || 'x') + Date.now().toString(36) + (++uidN).toString(36) + Math.floor(Math.random() * 46656).toString(36); }

  /* ---------------------------------------------------------------- who */
  function stamp() { return WS.stampSec ? WS.stampSec() : WS.nowStamp(); }
  function me() { return (WS.me && WS.me()) || null; }
  function myId() { var u = me(); return u ? u.id : ''; }
  function officeOk(u) {
    var p = (u && u.perms) || {};
    return !!u && u.role !== 'Fitter' && u.role !== 'Driver' && u.role !== 'Screen' && !p.fitterOnly && !p.driverOnly && !p.screenOnly;
  }
  function canUse() {
    var u = me(); if (!u) return false;
    return u.status !== 'suspended' && u.status !== 'removed' && officeOk(u) && (!LIVE || !NB.canWrite || NB.canWrite('tasks', 'x'));
  }
  T.canUse = canUse;
  function isOwner() { var u = me(); return !!(u && u.owner); }
  function users() { return WS.state.users || []; }
  function people() { return users().filter(function (u) { return u.status === 'active' && officeOk(u); }); }
  function user(id) { return users().filter(function (u) { return u.id === id; })[0] || null; }
  function nameOf(id) { var u = user(id); return u ? ((u.first || '') + (u.last && !u.shared ? ' ' + u.last : '')).trim() || u.username : ''; }
  function firstOf(id) { var u = user(id); return u ? (u.first || u.username || '') : ''; }
  function inits(id) { var u = user(id); return u ? (((u.first || '').charAt(0) + (u.last || '').charAt(0)).toUpperCase() || '?') : '?'; }

  /* ---------------------------------------------------------------- records */
  function boardsAll() { if (!Array.isArray(WS.state.taskBoards)) WS.state.taskBoards = []; return WS.state.taskBoards; }
  function tasksAll() { if (!Array.isArray(WS.state.tasks)) WS.state.tasks = []; return WS.state.tasks; }
  function member(b, uid) { return !!b && (b.members || []).indexOf(uid) >= 0; }
  function canSeeBoard(b) { return !!b && (isOwner() || member(b, myId())); }
  function boards() { return boardsAll().filter(canSeeBoard); }
  function board(id) { return boards().filter(function (b) { return b.id === id; })[0] || null; }
  function task(id) { return tasksAll().filter(function (t) { return t && t.id === id; })[0] || null; }
  function byOrder(a, b) { return ((+a.order || 0) - (+b.order || 0)) || (String(a.createdAt || '') < String(b.createdAt || '') ? -1 : 1); }
  function tasksOf(bid) { return tasksAll().filter(function (t) { return t && t.boardId === bid; }).sort(byOrder); }
  function groupsOf(b) { return (b && Array.isArray(b.groups)) ? b.groups : []; }
  function myTasksAll() { var ok = {}; boards().forEach(function (b) { ok[b.id] = 1; }); return tasksAll().filter(function (t) { return t && ok[t.boardId]; }); }
  T.boards = boards; T.task = task; T.tasksOf = tasksOf;

  /* the updates on a task: each is its own field, up_<id>, so two people writing at the same time both keep theirs */
  function ups(t) {
    return Object.keys(t || {}).filter(function (k) { return k.indexOf('up_') === 0 && t[k] && typeof t[k] === 'object'; })
      .map(function (k) { return t[k]; })
      .sort(function (a, b) { return a.at < b.at ? -1 : a.at > b.at ? 1 : ((+a.t || 0) - (+b.t || 0)) || (String(a.id) < String(b.id) ? -1 : 1); });
  }
  function addUp(t, text, kind, mentions) {
    var id = newId('u');
    t['up_' + id] = { id: id, by: myId(), at: stamp(), t: Date.now(), text: String(text || ''), kind: kind || 'msg', mentions: mentions || [] };
    return t['up_' + id];
  }
  T.ups = ups;

  /* ---------------------------------------------------------------- new for you */
  function seenRec(make) {
    var uid = myId(); if (!uid) return null;
    if (!Array.isArray(WS.state.taskSeen)) WS.state.taskSeen = [];
    var r = WS.state.taskSeen.filter(function (x) { return x && x.id === uid; })[0];
    if (!r && make) { r = { id: uid }; WS.state.taskSeen.push(r); }
    return r || null;
  }
  function involved(t, uid) {
    if (t.owner === uid || t.createdBy === uid) return true;
    return ups(t).some(function (u) { return u.by === uid || (u.mentions || []).indexOf(uid) >= 0; });
  }
  function news(t, uid) {
    uid = uid || myId();
    if (!t || !uid || !involved(t, uid)) return [];
    var r = seenRec(false), mark = (r && r[t.id]) || '';
    return ups(t).filter(function (u) { return u.by && u.by !== uid && u.kind !== 'import' && String(u.at) > mark; });
  }
  T.news = news;
  function unreadCount() { return canUse() ? myTasksAll().filter(function (t) { return news(t).length; }).length : 0; }
  T.unreadCount = unreadCount;
  function boardUnread(bid) { return tasksOf(bid).filter(function (t) { return news(t).length; }).length; }
  /* opened: everything on it so far is seen (written only when there was something new, so opening never makes a save) */
  function markSeen(t, quiet) {
    if (!t || !news(t).length) return false;
    var r = seenRec(true), last = ups(t).reduce(function (m, u) { return String(u.at) > m ? String(u.at) : m; }, ''), now = stamp();
    r[t.id] = last > now ? last : now;
    if (!quiet) WS.save();
    return true;
  }

  /* ---------------------------------------------------------------- screen state, kept on this device */
  var PREF = String(WS.KEY || 'ws').split(':')[0] + ':tt';   // this site's own storage name (WS.KEY), then :tt
  O.tt = (function () { var d = { board: '', view: 'all', owner: '', status: '', hideDone: false, q: '', shut: {} }; try { var s = JSON.parse(localStorage.getItem(PREF) || 'null'); if (s) Object.keys(d).forEach(function (k) { if (s[k] != null && k !== 'q') d[k] = s[k]; }); } catch (e) { } return d; })();
  function keepPref() { try { var c = {}; Object.keys(O.tt).forEach(function (k) { if (k !== 'q') c[k] = O.tt[k]; }); localStorage.setItem(PREF, JSON.stringify(c)); } catch (e) { } }
  function curBoard() {
    var bs = boards(), b = board(O.tt.board);
    if (!b && bs.length) { b = bs[0]; O.tt.board = b.id; }
    return b;
  }

  /* ---------------------------------------------------------------- the menu, the badge, Home */
  if (O.NAV && canUse() && !O.NAV.some(function (n) { return n.id === 'teamtasks'; })) {
    var at = -1; O.NAV.forEach(function (n, k) { if (n.id === 'board' || n.id === 'stages') at = k; });   // under Workshop board and Job stages
    O.NAV.splice(at >= 0 ? at + 1 : O.NAV.length, 0, { id: 'teamtasks', name: 'Team tasks', icon: '≣' });
    // the menu is drawn as the app opens, before this file loads: drawn again with Team tasks in it
    var ni = $('navItems');
    if (ni && ni.children.length && O.buildNav && !O.navEditing) { O.buildNav(); document.querySelectorAll('nav.side button.nv').forEach(function (b) { b.classList.toggle('on', b.dataset.screen === O.screen); }); }
  }
  var go0 = O.go;
  O.go = function (s) {
    if (s === 'teamtasks' && !canUse()) { WS.toast('Team tasks are for the office team.', 'bad'); s = 'home'; }
    return go0.call(O, s);
  };
  var nc0 = O.navCountData;
  O.navCountData = function () { var c = nc0 ? nc0.apply(this, arguments) : {}; c.teamtasks = unreadCount(); return c; };
  function paintBadge() {
    var n = unreadCount();
    document.querySelectorAll('nav.side button.nv[data-screen="teamtasks"] .cnt').forEach(function (el) { el.textContent = n || ''; el.hidden = !n; });
  }
  T.paintBadge = paintBadge;

  if (O.HOME_BLOCKS && !O.HOME_BLOCKS.some(function (b) { return b.id === 'mytasks'; })) {
    var hi = -1; O.HOME_BLOCKS.forEach(function (b, k) { if (b.id === 'needs') hi = k; });
    O.HOME_BLOCKS.splice(hi >= 0 ? hi : O.HOME_BLOCKS.length, 0, { id: 'mytasks', name: 'My tasks today', size: 'wide' });
  }
  function isLate(t) { return !!t.due && t.status !== 'done' && t.due < WS.day(0); }
  function myToday() {
    var T0 = WS.day(0), uid = myId();
    return myTasksAll().filter(function (t) { return t.owner === uid && t.status !== 'done' && ((t.due && t.due <= T0) || t.priority === 'critical'); })
      .sort(function (a, b) { var la = isLate(a) ? 0 : a.priority === 'critical' ? 1 : 2, lb = isLate(b) ? 0 : b.priority === 'critical' ? 1 : 2; return la - lb || (String(a.due || 'z') < String(b.due || 'z') ? -1 : 1); });
  }
  T.myToday = myToday;
  function todayCard() {
    var list = myToday(), nNew = unreadCount();
    return '<div class="card" id="ttToday"><div class="ch"><h2>My tasks today</h2><div class="sp">' +
      (nNew ? '<button class="btn sm" data-go="teamtasks">' + nNew + ' new for you</button>' : '') +
      '<button class="btn alt sm" data-go="teamtasks">Team tasks</button></div></div>' +
      (list.length ? '<ul class="feed">' + list.slice(0, 8).map(function (t) {
        var b = board(t.boardId), late = isLate(t), cls = late ? 'bad' : t.priority === 'critical' ? 'warn' : 'go';
        return '<li style="cursor:pointer" data-ttopen="' + esc(t.id) + '"><div class="ic ' + cls + '">' + (late ? '!' : t.priority === 'critical' ? '!' : '✓') + '</div>' +
          '<div style="min-width:0"><div class="t">' + esc(t.title) + '</div><div class="s">' + esc(b ? b.name : '') + ' · ' + esc(sOf(t.status).n) +
          (t.priority ? ' · ' + esc(pOf(t.priority).n) : '') + (t.due ? ' · ' + esc(dueText(t)) : '') + '</div></div><div class="w">Open</div></li>';
      }).join('') + '</ul>' + (list.length > 8 ? '<div class="hint" style="margin-top:8px">And ' + (list.length - 8) + ' more on Team tasks.</div>' : '')
        : '<div class="muted sm" style="padding:6px 0">Nothing due today for you. Late, due today and critical tasks show here.</div>') + '</div>';
  }
  var hv0 = O.homeView;
  if (hv0) O.homeView = function (title, sub, right, blocks) { if (blocks && canUse()) blocks.mytasks = todayCard(); return hv0.apply(this, arguments); };
  var wh0 = O.wireHome;
  if (wh0) O.wireHome = function () {
    var r = wh0.apply(this, arguments);
    document.querySelectorAll('[data-ttopen]').forEach(function (li) { li.onclick = function () { T.open(li.dataset.ttopen); }; });
    return r;
  };

  /* ---------------------------------------------------------------- small bits */
  var GRIP = (O.ICON && O.ICON.grip) || '⋮⋮';
  var BUBBLE = '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12a8 8 0 0 1-11.6 7.1L4 20.5l1.4-4.6A8 8 0 1 1 21 12z"/></svg>';
  function dueText(t) {
    if (!t.due) return '';
    var n = WS.daysBetween(WS.day(0), t.due);
    if (t.status === 'done') return WS.dateShort(t.due);
    if (n < 0) return WS.dateShort(t.due) + ', ' + (-n) + (n === -1 ? ' day' : ' days') + ' late';
    if (n === 0) return 'Today';
    if (n === 1) return 'Tomorrow';
    if (n < 7) return 'In ' + n + ' days';
    return WS.dateShort(t.due);
  }
  T.dueText = dueText;
  function whenText(at) {
    if (!at) return '';
    var d = String(at).slice(0, 10), tm = String(at).slice(11, 16);
    return (d === WS.day(0) ? 'Today' : d === WS.day(-1) ? 'Yesterday' : WS.dateShort(d)) + ' ' + tm;
  }
  function reEsc(s) { return String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }
  function linkLabel(l) {
    if (!l) return '';
    if (l.k === 'job') { var j = WS.job && WS.job(l.id); if (j) { var v = WS.vehicle && WS.vehicle(j.vehicleId); return (j.no || 'Job') + (v && v.reg ? ' ' + v.reg : ''); } }
    if (l.k === 'vehicle') { var vv = WS.vehicle && WS.vehicle(l.id); if (vv) return vv.reg || vv.fleetNo || 'Vehicle'; }
    if (l.k === 'customer') { var o = WS.operator && WS.operator(l.id); if (o) return o.name; }
    return l.t || 'Not on the system now';
  }
  function openLink(l) {
    if (!l) return;
    if (l.k === 'job' && WS.job(l.id)) { O.closeModal(); O.jobCard(l.id); return; }
    if (l.k === 'vehicle' && WS.vehicle(l.id)) { O.closeModal(); O.vehicleFile(l.id); return; }
    if (l.k === 'customer' && WS.operator(l.id)) { O.closeModal(); O.go('customers'); O.customerId = l.id; O.render(); window.scrollTo(0, 0); return; }
    WS.toast('That ' + (l.k || 'record') + ' is not on the system now.', 'bad');
  }
  T.openLink = openLink;
  function textHtml(text, b) {
    var h = esc(text);
    (b ? b.members || [] : []).forEach(function (id) {
      var f = firstOf(id); if (!f) return;
      h = h.replace(new RegExp('@' + reEsc(esc(f)) + '\\b', 'gi'), function (m) { return '<b class="tt-at">' + m + '</b>'; });
    });
    return h.replace(/\n/g, '<br>');
  }
  function mentionsIn(text, b) {
    return (b ? b.members || [] : []).filter(function (id) { var f = firstOf(id); return f && new RegExp('@' + reEsc(f) + '\\b', 'i').test(text); });
  }
  T.mentionsIn = mentionsIn;
  function selOpts(list, cur) { return list.map(function (x) { return '<option value="' + esc(x.k) + '"' + (x.k === (cur || '') ? ' selected' : '') + '>' + esc(x.n) + '</option>'; }).join(''); }
  function ownerOpts(b, cur) {
    var ids = (b.members || []).slice();
    if (cur && ids.indexOf(cur) < 0) ids.push(cur);
    return '<option value=""' + (cur ? '' : ' selected') + '>Nobody yet</option>' + ids.map(function (id) { return '<option value="' + esc(id) + '"' + (id === cur ? ' selected' : '') + '>' + esc(nameOf(id) || 'Someone no longer here') + '</option>'; }).join('');
  }

  /* ---------------------------------------------------------------- changes */
  var SYS = {
    status: function (v) { return 'changed the status to ' + sOf(v).n; },
    priority: function (v) { return v ? 'set the priority to ' + pOf(v).n : 'took the priority off'; },
    owner: function (v) { return v ? 'gave this to ' + (nameOf(v) || 'someone') : 'took the owner off'; },
    due: function (v) { return v ? 'set it due ' + WS.dateShort(v) : 'took the due date off'; }
  };
  /* one field changed from a list or the task box: kept, with a line in the updates for the ones that matter */
  function setField(t, k, v, quiet) {
    if ((t[k] || '') === (v || '')) return false;
    t[k] = v;
    t.changedBy = myId(); t.changedAt = stamp();
    if (SYS[k]) addUp(t, SYS[k](v), 'sys');
    if (!quiet) WS.save();
    return true;
  }
  T.setField = function (id, k, v) { var t = task(id); return t ? setField(t, k, v) : false; };
  function nextOrder(bid, gid) { return tasksOf(bid).filter(function (t) { return t.groupId === gid; }).reduce(function (m, t) { return Math.max(m, +t.order || 0); }, 0) + 1; }
  function addTask(b, gid, title) {
    title = String(title || '').trim(); if (!title) return null;
    var t = { id: newId('tk'), boardId: b.id, groupId: gid, title: title.slice(0, 300), owner: '', status: 'todo', priority: '', due: '', notes: '',
      order: nextOrder(b.id, gid), createdBy: myId(), createdAt: stamp() };
    addUp(t, 'added this task', 'sys');
    tasksAll().push(t);
    WS.save();
    return t;
  }
  T.addTask = function (bid, gid, title) { var b = board(bid); return b ? addTask(b, gid, title) : null; };
  function removeTask(t) { var l = tasksAll(), i = l.indexOf(t); if (i >= 0) l.splice(i, 1); }
  /* a post in the thread: saved on its own, straight away */
  function post(t, text, quiet) {
    text = String(text || '').trim(); if (!text) return null;
    var b = board(t.boardId);
    var u = addUp(t, text.slice(0, 4000), 'msg', mentionsIn(text, b));
    var r = seenRec(true); r[t.id] = u.at;
    if (!quiet) WS.save();
    return u;
  }
  T.post = function (id, text) { var t = task(id); return t ? post(t, text) : null; };

  /* ---------------------------------------------------------------- the screen */
  function passes(t) {
    var f = O.tt, uid = myId();
    if (f.view === 'mine' && t.owner !== uid) return false;
    if (f.view === 'overdue' && !isLate(t)) return false;
    if (f.owner === '-' && t.owner) return false;
    if (f.owner && f.owner !== '-' && t.owner !== f.owner) return false;
    if (f.status && t.status !== f.status) return false;
    if (f.hideDone && t.status === 'done') return false;
    if (f.q) { var q = String(f.q).toLowerCase(); if ((String(t.title) + ' ' + String(t.notes || '') + ' ' + linkLabel(t.link)).toLowerCase().indexOf(q) < 0) return false; }
    return true;
  }
  function filtered() { var f = O.tt; return f.view !== 'all' || f.owner || f.status || f.hideDone || f.q; }
  function avatars(ids) {
    return '<span class="tt-avs">' + (ids || []).slice(0, 8).map(function (id) { return '<span class="tt-av" title="' + esc(nameOf(id)) + '">' + esc(inits(id)) + '</span>'; }).join('') + '</span>';
  }
  function rowHtml(t, b) {
    var st = sOf(t.status), pr = pOf(t.priority), nNew = news(t).length, msgs = ups(t).filter(function (u) { return u.kind === 'msg'; }), nUp = msgs.length, last = msgs[nUp - 1];
    return '<div class="tt-row' + (t.status === 'done' ? ' done' : '') + (nNew ? ' unread' : '') + '" data-tt="' + esc(t.id) + '" style="--sc:' + st.c + '">' +
      '<button type="button" class="tt-grip" aria-label="Drag ' + esc(t.title) + ' to move it, or arrow up and down" title="Drag to set the order">' + GRIP + '</button>' +
      '<div class="tt-tcell"><button type="button" class="tt-title" data-tto="' + esc(t.id) + '"><span class="tt-tx">' + esc(t.title) + '</span>' +
      (nNew ? '<span class="tt-new" title="New for you">' + nNew + ' new</span>' : '') +
      (t.link ? '<span class="tt-link">' + esc(linkLabel(t.link)) + '</span>' : '') +
      (last ? '<span class="tt-last"><b>' + esc(last.by === myId() ? 'You' : firstOf(last.by) || 'Someone') + '</b> ' + esc(String(last.text).replace(/\s+/g, ' ').slice(0, 110)) + ' <span class="muted">' + esc(whenText(last.at)) + '</span></span>' : '') + '</button>' +
      '<button type="button" class="tt-upb" data-ttup="' + esc(t.id) + '" title="Write an update or a note back">' + BUBBLE + (nUp ? nUp : '') + '<span class="tt-upl">' + (nUp ? '' : 'Update') + '</span></button></div>' +
      '<select class="tt-sel tt-own" data-ttown="' + esc(t.id) + '" aria-label="Owner">' + ownerOpts(b, t.owner) + '</select>' +
      '<select class="tt-sel tt-pill" data-ttst="' + esc(t.id) + '" aria-label="Status" style="background:' + st.c + '">' + selOpts(STATUS, t.status) + '</select>' +
      '<select class="tt-sel tt-pill' + (pr.k ? '' : ' none') + '" data-ttpr="' + esc(t.id) + '" aria-label="Priority"' + (pr.c ? ' style="background:' + pr.c + '"' : '') + '>' + selOpts(PRIO, t.priority) + '</select>' +
      '<button type="button" class="tt-due' + (isLate(t) ? ' late' : t.due === WS.day(0) && t.status !== 'done' ? ' today' : '') + '" data-tto="' + esc(t.id) + '">' + (esc(dueText(t)) || '<span class="muted">No date</span>') + '</button>' +
      '</div>';
  }
  function emptyState() {
    return '<div class="card tt-empty"><div class="tt-emptyic">≣</div><h2>Make your first board</h2>' +
      '<p class="hint">A board is a list your team shares through the day: who is doing what, by when, and the chat about it. ' +
      'Make one for each team, for example <b>Workshop and parts</b> for four of you, or one just for two people. Only the people on a board see it.</p>' +
      '<div class="tt-emptyb"><button class="btn" id="ttFirst">Make your first board</button><button class="btn alt" id="ttImport2">Bring boards across from Monday.com</button></div></div>';
  }
  S.teamtasks = function () {
    if (!canUse()) return O.head('Team tasks', '') + O.empty('Team tasks are for the office team.');
    var right = '<button class="btn alt" id="ttImport">Import from Monday.com</button><button class="btn" id="ttNewBoard">New board</button>';
    var bs = boards();
    if (!bs.length) return O.head('Team tasks', 'Lists the team shares through the day', right) + emptyState();
    var b = curBoard(), f = O.tt, all = tasksOf(b.id), gs = groupsOf(b), uid = myId();
    var tabs = '<div class="tt-tabs" role="tablist">' + bs.map(function (x) {
      var n = boardUnread(x.id);
      return '<button type="button" role="tab" class="tt-tab' + (x.id === b.id ? ' on' : '') + '" data-ttb="' + esc(x.id) + '" aria-selected="' + (x.id === b.id) + '">' + esc(x.name) +
        (n ? '<span class="tt-badge">' + n + '</span>' : '') + '</button>';
    }).join('') + '</div>';
    var owners = (b.members || []).slice(); all.forEach(function (t) { if (t.owner && owners.indexOf(t.owner) < 0) owners.push(t.owner); });
    var head = '<div class="tt-bhead"><div style="min-width:0"><h2 id="ttBoardName">' + esc(b.name) + '</h2><div class="tt-mem">' + avatars(b.members) +
      '<span class="muted sm">' + esc((b.members || []).map(nameOf).filter(Boolean).join(', ') || 'Nobody') + '</span></div>' +
      (!member(b, uid) ? '<div class="hint">You see this board because you are the owner. You are not on it.</div>' : '') + '</div>' +
      '<div class="tt-bact"><button class="btn alt sm" id="ttAddGroup">Add a sub heading</button><button class="btn alt sm" id="ttBoardSet">Board settings</button></div></div>';
    var bar = '<div class="tt-bar"><div class="seg tt-seg">' + [['all', 'All tasks'], ['mine', 'Mine'], ['overdue', 'Overdue']].map(function (v) {
      return '<button type="button" data-ttf="' + v[0] + '" class="' + (f.view === v[0] ? 'on' : '') + '">' + v[1] + '</button>';
    }).join('') + '</div>' +
      '<select class="in tt-fsel" id="ttOwner" aria-label="Owner"><option value="">Anyone</option><option value="-"' + (f.owner === '-' ? ' selected' : '') + '>Nobody yet</option>' +
      owners.map(function (id) { return '<option value="' + esc(id) + '"' + (f.owner === id ? ' selected' : '') + '>' + esc(nameOf(id) || 'Someone no longer here') + '</option>'; }).join('') + '</select>' +
      '<select class="in tt-fsel" id="ttStatus" aria-label="Status"><option value="">Any status</option>' + STATUS.map(function (s) { return '<option value="' + s.k + '"' + (f.status === s.k ? ' selected' : '') + '>' + esc(s.n) + '</option>'; }).join('') + '</select>' +
      '<label class="tt-chk"><input type="checkbox" id="ttHideDone"' + (f.hideDone ? ' checked' : '') + '> Hide done</label>' +
      '<input class="in tt-q" id="ttQ" type="search" placeholder="Search this board" value="' + esc(f.q || '') + '" aria-label="Search this board">' +
      (filtered() ? '<button type="button" class="btn alt sm" id="ttClear">Clear filters</button>' : '') + '</div>' +
      '<div class="tt-hint">' + GRIP + ' <span class="tt-hm">Drag a task up or down</span><span class="tt-ht">Hold the dots and drag a task up or down</span> to put the list in your order of priority. Everyone on this board sees the same order.</div>';
    var body = gs.map(function (g, gi) {
      var list = all.filter(function (t) { return t.groupId === g.id; }), shown = list.filter(passes), shut = !!f.shut[g.id];
      return '<section class="tt-group" data-ttg="' + esc(g.id) + '" style="--gc:' + esc(g.color || GCOL[gi % GCOL.length]) + '">' +
        '<div class="tt-gh"><button type="button" class="tt-gtog" data-ttgt="' + esc(g.id) + '" aria-expanded="' + !shut + '" aria-label="' + (shut ? 'Open ' : 'Fold ') + esc(g.name) + '">' + (shut ? '▸' : '▾') + '</button>' +
        '<b class="tt-gn">' + esc(g.name) + '</b><span class="muted sm">' + (filtered() ? shown.length + ' of ' : '') + list.length + (list.length === 1 ? ' task' : ' tasks') + '</span>' +
        '<span class="tt-gact"><button type="button" class="lnk sm" data-ttgr="' + esc(g.id) + '">Rename</button><button type="button" class="lnk sm" data-ttgd="' + esc(g.id) + '">Delete</button></span></div>' +
        (shut ? '' : '<div class="tt-hrow" aria-hidden="true"><span></span><span>Task</span><span>Owner</span><span>Status</span><span>Priority</span><span>Due</span></div>' +
          '<div class="tt-rows" data-ttz="' + esc(g.id) + '">' + shown.map(function (t) { return rowHtml(t, b); }).join('') +
          (shown.length ? '' : '<div class="ndrop tt-drop">' + (list.length ? 'Nothing here matches the filters' : 'No tasks yet. Add one below, or drag one here') + '</div>') + '</div>' +
          '<div class="tt-add"><input class="in" data-ttadd="' + esc(g.id) + '" placeholder="+ Add a task to ' + esc(g.name) + ', then press Enter" aria-label="Add a task to ' + esc(g.name) + '" maxlength="300"></div>') +
        '</section>';
    }).join('') || '<div class="card">' + O.empty('This board has no sub headings yet. Add one to start adding tasks.') + '</div>';
    return O.head('Team tasks', 'Lists the team shares through the day: who is doing what, by when, and the chat about it', right) + tabs + '<div class="card tt-board">' + head + bar + body + '</div>';
  };

  W.teamtasks = function () {
    if (!canUse()) return;
    var on = function (id, fn) { var e = $(id); if (e) e.onclick = fn; };
    on('ttImport', function () { T.importOpen(); });
    on('ttImport2', function () { T.importOpen(); });
    on('ttNewBoard', function () { boardForm(null); });
    on('ttFirst', function () { boardForm(null); });
    var b = curBoard(); if (!b) return;
    on('ttBoardSet', function () { boardForm(b); });
    on('ttAddGroup', function () { groupForm(b, null); });
    on('ttClear', function () { O.tt.view = 'all'; O.tt.owner = ''; O.tt.status = ''; O.tt.hideDone = false; O.tt.q = ''; keepPref(); O.render(); });
    document.querySelectorAll('[data-ttb]').forEach(function (x) { x.onclick = function () { O.tt.board = x.dataset.ttb; keepPref(); O.render(); }; });
    document.querySelectorAll('[data-ttf]').forEach(function (x) { x.onclick = function () { O.tt.view = x.dataset.ttf; keepPref(); O.render(); }; });
    var ow = $('ttOwner'); if (ow) ow.onchange = function () { O.tt.owner = ow.value; keepPref(); O.render(); };
    var st = $('ttStatus'); if (st) st.onchange = function () { O.tt.status = st.value; keepPref(); O.render(); };
    var hd = $('ttHideDone'); if (hd) hd.onchange = function () { O.tt.hideDone = hd.checked; keepPref(); O.render(); };
    var q = $('ttQ');
    if (q) q.oninput = function () { O.tt.q = q.value; clearTimeout(O._ttQT); O._ttQT = setTimeout(function () { O.render(); var x = $('ttQ'); if (x) { x.focus(); try { x.setSelectionRange(x.value.length, x.value.length); } catch (e) { } } }, 250); };
    document.querySelectorAll('[data-tto]').forEach(function (x) { x.onclick = function () { T.open(x.dataset.tto); }; });
    document.querySelectorAll('[data-ttup]').forEach(function (x) { x.onclick = function () { T.open(x.dataset.ttup, { write: true }); }; });
    document.querySelectorAll('[data-ttst]').forEach(function (x) { x.onchange = function () { var t = task(x.dataset.ttst); if (!t) return; var was = t.status; setField(t, 'status', x.value); O.render(); if (x.value === 'done' && was !== 'done') doneNote(t); }; });
    document.querySelectorAll('[data-ttpr]').forEach(function (x) { x.onchange = function () { var t = task(x.dataset.ttpr); if (t) setField(t, 'priority', x.value); O.render(); }; });
    document.querySelectorAll('[data-ttown]').forEach(function (x) { x.onchange = function () { var t = task(x.dataset.ttown); if (t) setField(t, 'owner', x.value); O.render(); }; });
    document.querySelectorAll('[data-ttgt]').forEach(function (x) { x.onclick = function () { var g = x.dataset.ttgt; if (O.tt.shut[g]) delete O.tt.shut[g]; else O.tt.shut[g] = 1; keepPref(); O.render(); }; });
    document.querySelectorAll('[data-ttgr]').forEach(function (x) { x.onclick = function () { groupForm(b, x.dataset.ttgr); }; });
    document.querySelectorAll('[data-ttgd]').forEach(function (x) { x.onclick = function () { deleteGroup(b, x.dataset.ttgd); }; });
    document.querySelectorAll('[data-ttadd]').forEach(function (x) {
      x.onkeydown = function (e) {
        if (e.key !== 'Enter') return;
        e.preventDefault();
        var gid = x.dataset.ttadd, t = addTask(b, gid, x.value);
        if (!t) return;
        O.render();
        var again = document.querySelector('[data-ttadd="' + gid + '"]'); if (again) again.focus();
      };
    });
    /* drag a task by its handle: up and down, or into another sub heading */
    var root = document.querySelector('.tt-board');
    if (root && O.sortable) O.sortable({
      root: root, item: '.tt-row', handle: '.tt-grip', zone: '.tt-rows', scroller: null,
      onDrop: function (el) { dropped(el); lastDrop = Date.now(); }
    });
    if (root && !root._ttRowDrag) { root._ttRowDrag = true; rowDrag(root); }
  };
  /* with a mouse, the whole row drags (not only the dots): press on the row and move a few pixels. A plain click still opens
     the task. Boxes, buttons and the Update button keep their own click. The drag itself is the same one the dots start. */
  var lastDrop = 0;
  function rowDrag(root) {
    var arm = null;
    root.addEventListener('pointerdown', function (e) {
      if (e.pointerType === 'touch' || e.button !== 0 || O.dragging) return;
      var row = e.target.closest && e.target.closest('.tt-row');
      if (!row || !root.contains(row) || e.target.closest('select,input,textarea,a,.tt-grip,.tt-upb,.tt-due')) return;
      arm = { row: row, x: e.clientX, y: e.clientY, id: e.pointerId, type: e.pointerType };
    });
    document.addEventListener('pointermove', function (e) {
      if (!arm || e.pointerId !== arm.id) return;
      if (Math.abs(e.clientX - arm.x) + Math.abs(e.clientY - arm.y) < 6) return;
      var a = arm; arm = null;
      var grip = a.row.querySelector('.tt-grip');
      if (!grip || !document.body.contains(grip)) return;
      grip.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true, clientX: a.x, clientY: a.y, pointerId: a.id, pointerType: a.type, button: 0, buttons: 1, isPrimary: true }));
      document.dispatchEvent(new PointerEvent('pointermove', { bubbles: true, cancelable: true, clientX: e.clientX, clientY: e.clientY, pointerId: a.id, pointerType: a.type, buttons: 1, isPrimary: true }));
    });
    document.addEventListener('pointerup', function () { arm = null; });
    document.addEventListener('pointercancel', function () { arm = null; });
    // the click that ends a drag must not open the task
    root.addEventListener('click', function (e) { if (Date.now() - lastDrop < 400) { e.stopPropagation(); e.preventDefault(); } }, true);
    // keyboard: arrow up and down on the dots
    root.addEventListener('keydown', function (e) {
      var g = e.target.closest && e.target.closest('.tt-grip');
      if (!g || (e.key !== 'ArrowUp' && e.key !== 'ArrowDown')) return;
      var row = g.closest('.tt-row'), sib = e.key === 'ArrowUp' ? row.previousElementSibling : row.nextElementSibling;
      e.preventDefault();
      if (!sib || !sib.classList.contains('tt-row')) return;
      if (e.key === 'ArrowUp') row.parentNode.insertBefore(row, sib); else row.parentNode.insertBefore(sib, row);
      var id = row.dataset.tt;
      dropped(row);
      var again = document.querySelector('.tt-row[data-tt="' + id + '"] .tt-grip'); if (again) again.focus();
    });
  }
  function dropped(el) {
    var t = task(el.dataset.tt), zone = el.parentNode;
    if (!t || !zone || !zone.dataset) { O.render(); return; }
    var gid = zone.dataset.ttz, prev = el.previousElementSibling, next = el.nextElementSibling;
    var pt = prev && prev.dataset && prev.dataset.tt ? task(prev.dataset.tt) : null, nt = next && next.dataset && next.dataset.tt ? task(next.dataset.tt) : null;
    var order = pt && nt ? ((+pt.order || 0) + (+nt.order || 0)) / 2 : pt ? (+pt.order || 0) + 1 : nt ? (+nt.order || 0) - 1 : 1;
    if (gid === t.groupId && order === t.order) { O.render(); return; }
    var moved = gid !== t.groupId;
    t.groupId = gid; t.order = order; t.changedBy = myId(); t.changedAt = stamp();
    if (moved) { var g = groupsOf(board(t.boardId)).filter(function (x) { return x.id === gid; })[0]; addUp(t, 'moved it to ' + (g ? g.name : 'another sub heading'), 'sys'); }
    WS.save(); O.render();
  }
  T.dropped = dropped;

  /* ---------------------------------------------------------------- boards and sub headings */
  function boardForm(b) {
    var isNew = !b, uid = myId(), mem = b ? (b.members || []).slice() : [uid];
    var canDel = !!b && (isOwner() || b.createdBy === uid);
    var list = people(); (mem || []).forEach(function (id) { if (!list.some(function (u) { return u.id === id; }) && user(id)) list.push(user(id)); });
    var body = '<label class="f"><span class="lb">Board name</span><input class="in" id="ttbName" maxlength="80" value="' + esc(b ? b.name : '') + '" placeholder="For example Workshop and parts"></label>' +
      '<div class="f"><span class="lb">Who is on it (only they see it' + (isOwner() ? '' : ', and the owner') + ')</span><div class="tt-pick" id="ttbMem">' +
      list.map(function (u) {
        var mine = u.id === uid, lock = mine && !isOwner();
        return '<label class="tt-pk"><input type="checkbox" value="' + esc(u.id) + '"' + (mem.indexOf(u.id) >= 0 ? ' checked' : '') + (lock ? ' disabled' : '') + '> ' + esc(nameOf(u.id)) +
          (u.title ? ' <span class="muted sm">' + esc(u.title) + '</span>' : '') + (lock ? ' <span class="muted sm">(you stay on it: ask someone on the board to take you off)</span>' : '') + '</label>';
      }).join('') + '</div></div>' +
      (isNew ? '<label class="f"><span class="lb">Sub headings, one on each line</span><textarea class="in" id="ttbGroups" rows="3">To do\nWaiting on someone</textarea></label>' : '');
    O.modal(isNew ? 'New board' : 'Board settings', body, isNew ? 'Make the board' : 'Save', function () {
      var name = String($('ttbName').value || '').trim();
      if (!name) { WS.toast('Give the board a name.', 'bad'); $('ttbName').focus(); return; }
      var ids = [].map.call(document.querySelectorAll('#ttbMem input:checked'), function (x) { return x.value; });
      if (!isOwner() && ids.indexOf(uid) < 0) ids.push(uid);
      if (!ids.length) { WS.toast('Tick at least one person.', 'bad'); return; }
      if (isNew) {
        var gs = String($('ttbGroups').value || '').split(/\n/).map(function (s) { return s.trim(); }).filter(Boolean).slice(0, 30);
        if (!gs.length) gs = ['To do'];
        var nb = { id: newId('tb'), name: name.slice(0, 80), members: ids, groups: gs.map(function (g, i) { return { id: newId('tg'), name: g.slice(0, 60), color: GCOL[i % GCOL.length] }; }), createdBy: uid, createdAt: stamp() };
        boardsAll().push(nb);
        O.tt.board = nb.id; keepPref();
        WS.save(); O.closeModal(); O.render();
        WS.toast('Board made: ' + nb.name + '. Only the people on it see it.', 'ok');
        return;
      }
      var cur = boardsAll().filter(function (x) { return x.id === b.id; })[0]; if (!cur) { O.closeModal(); O.render(); return; }
      var off = (cur.members || []).filter(function (id) { return ids.indexOf(id) < 0; });
      cur.name = name.slice(0, 80); cur.members = ids; cur.changedBy = uid; cur.changedAt = stamp();
      WS.save(); O.closeModal(); O.render();
      WS.toast('Board saved.' + (off.length ? ' ' + off.map(nameOf).join(', ') + (off.length === 1 ? ' no longer sees it.' : ' no longer see it.') : ''), 'ok');
    }, '', canDel ? '<button class="btn alt" id="ttbDel" style="margin-right:auto;color:var(--bad)">Delete board</button>' : '');
    var del = $('ttbDel');
    if (del) del.onclick = function () {
      var n = tasksOf(b.id).length;
      if (!window.confirm('Delete the board ' + b.name + (n ? ' and its ' + n + (n === 1 ? ' task' : ' tasks') : '') + '? Everyone on it loses it.')) return;
      tasksOf(b.id).forEach(removeTask);
      var l = boardsAll(), i = l.indexOf(b); if (i >= 0) l.splice(i, 1);
      O.tt.board = ''; keepPref();
      WS.save(); O.closeModal(); O.render();
      WS.toast('Board deleted.', 'ok');
    };
    setTimeout(function () { var n = $('ttbName'); if (n && isNew) n.focus(); }, 30);
  }
  T.boardForm = boardForm;
  function groupForm(b, gid) {
    var g = gid ? groupsOf(b).filter(function (x) { return x.id === gid; })[0] : null;
    O.modal(g ? 'Rename the sub heading' : 'Add a sub heading', '<label class="f"><span class="lb">Name</span><input class="in" id="ttgName" maxlength="60" value="' + esc(g ? g.name : '') + '" placeholder="For example Parts or Accounts"></label>', 'Save', function () {
      var name = String($('ttgName').value || '').trim();
      if (!name) { WS.toast('Give it a name.', 'bad'); return; }
      if (!Array.isArray(b.groups)) b.groups = [];
      if (g) g.name = name; else b.groups.push({ id: newId('tg'), name: name, color: GCOL[b.groups.length % GCOL.length] });
      WS.save(); O.closeModal(); O.render();
    });
    setTimeout(function () { var n = $('ttgName'); if (n) n.focus(); }, 30);
  }
  function deleteGroup(b, gid) {
    var g = groupsOf(b).filter(function (x) { return x.id === gid; })[0]; if (!g) return;
    var list = tasksOf(b.id).filter(function (t) { return t.groupId === gid; });
    if (!window.confirm(list.length ? 'Delete ' + g.name + ' and its ' + list.length + (list.length === 1 ? ' task?' : ' tasks?') : 'Delete ' + g.name + '?')) return;
    list.forEach(removeTask);
    b.groups.splice(b.groups.indexOf(g), 1);
    WS.save(); O.render();
  }

  /* ---------------------------------------------------------------- one task */
  var openId = '', linkPick = null;
  function modalOpen() { return !!document.querySelector('.tt-modal') && openId; }
  T.open = function (id, opt) {
    var t = task(id);
    if (!t || !board(t.boardId)) { WS.toast('That task is not on a board you are on.', 'bad'); return; }
    if (O.screen !== 'teamtasks') { O.tt.board = t.boardId; keepPref(); O.go('teamtasks'); }
    else if (O.tt.board !== t.boardId) { O.tt.board = t.boardId; keepPref(); O.render(); }
    var b = board(t.boardId), gs = groupsOf(b);
    var others = boards().filter(function (x) { return x.id !== b.id && (isOwner() || member(x, myId())); });
    linkPick = t.link ? JSON.parse(JSON.stringify(t.link)) : null;
    var body = '<div class="tt-mgrid"><div class="tt-mform">' +
      '<label class="f"><span class="lb">Task</span><input class="in" id="ttmTitle" maxlength="300" value="' + esc(t.title) + '"></label>' +
      '<div class="tt-two"><label class="f"><span class="lb">Owner</span><select class="in" id="ttmOwner">' + ownerOpts(b, t.owner) + '</select></label>' +
      '<label class="f"><span class="lb">Status</span><select class="in" id="ttmStatus">' + selOpts(STATUS, t.status) + '</select></label></div>' +
      '<div class="tt-two"><label class="f"><span class="lb">Priority</span><select class="in" id="ttmPrio">' + selOpts(PRIO, t.priority) + '</select></label>' +
      '<label class="f"><span class="lb">Due</span><input class="in" type="date" id="ttmDue" value="' + esc(t.due || '') + '"></label></div>' +
      '<label class="f"><span class="lb">Or the days to do it by</span><input class="in" type="number" min="0" max="365" step="1" inputmode="numeric" id="ttmDays" placeholder="For example 3" style="max-width:140px"></label>' +
      '<div class="tt-two"><label class="f"><span class="lb">Sub heading</span><select class="in" id="ttmGroup">' + gs.map(function (g) { return '<option value="' + esc(g.id) + '"' + (g.id === t.groupId ? ' selected' : '') + '>' + esc(g.name) + '</option>'; }).join('') + '</select></label>' +
      (others.length ? '<label class="f"><span class="lb">Board</span><select class="in" id="ttmBoard"><option value="' + esc(b.id) + '" selected>' + esc(b.name) + '</option>' + others.map(function (x) { return '<option value="' + esc(x.id) + '">Move to ' + esc(x.name) + '</option>'; }).join('') + '</select></label>' : '') + '</div>' +
      '<div class="f"><span class="lb">Link to a job, vehicle or customer</span><div id="ttmLinkNow"></div>' +
      '<input class="in" id="ttmLinkQ" placeholder="Type a job number, reg or customer name" autocomplete="off"><div class="tt-lres" id="ttmLinkR"></div></div>' +
      '<label class="f"><span class="lb">Notes</span><textarea class="in" id="ttmNotes" rows="3" maxlength="4000">' + esc(t.notes || '') + '</textarea></label>' +
      '<div class="hint">Added by ' + esc(nameOf(t.createdBy) || 'someone') + ' ' + esc(whenText(t.createdAt)) + (t.changedAt ? '. Last changed by ' + esc(nameOf(t.changedBy) || 'someone') + ' ' + esc(whenText(t.changedAt)) : '') + '.</div>' +
      '</div><div class="tt-mthread"><div class="lb tt-thh">Updates and notes back</div><div class="tt-thread" id="ttmThread"></div>' +
      '<div class="tt-compose"><label class="lb" for="ttmMsg">' + esc(writeLabel(t)) + '</label><textarea class="in" id="ttmMsg" rows="2" maxlength="4000" placeholder="Write an update or a note back. Everyone on the board sees it with your name and the time. Type @ to name someone."></textarea><div class="tt-atl" id="ttmAt"></div>' +
      '<button class="btn" id="ttmPost" type="button">Post update</button></div></div></div>';
    O.modal(t.title || 'Task', body, 'Save', function () { saveModal(t.id); }, 'wide tt-modal', '<button class="btn alt" id="ttmDel" style="margin-right:auto;color:var(--bad)">Delete task</button>');
    openId = t.id;
    paintLink(); paintThread(true);
    if (opt && opt.write) setTimeout(function () { var m = $('ttmMsg'); if (m) { try { m.scrollIntoView({ block: 'center' }); } catch (e) { } m.focus(); } }, 60);
    if (markSeen(t)) paintBadge();
    var days = $('ttmDays');
    days.oninput = function () { var n = parseInt(days.value, 10); if (n >= 0 && n <= 365) $('ttmDue').value = WS.day(n); };
    var lq = $('ttmLinkQ');
    lq.oninput = function () { paintLinkResults(lq.value); };
    var msg = $('ttmMsg');
    msg.oninput = function () { atList(msg, b); };
    msg.onkeydown = function (e) { if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) { e.preventDefault(); $('ttmPost').click(); } };
    $('ttmPost').onclick = function () {
      var cur = task(openId); if (!cur) return;
      if (!String(msg.value || '').trim()) { WS.toast('Write the update first.', 'bad'); msg.focus(); return; }
      post(cur, msg.value); msg.value = ''; $('ttmAt').innerHTML = '';
      paintThread(true); paintBadge();
    };
    $('ttmDel').onclick = function () {
      var cur = task(openId); if (!cur) { O.closeModal(); return; }
      if (!window.confirm('Delete the task ' + cur.title + '? Its updates go with it.')) return;
      removeTask(cur); openId = ''; WS.save(); O.closeModal(); O.render();
      WS.toast('Task deleted.', 'ok');
    };
  };
  function paintLink() {
    var el = $('ttmLinkNow'); if (!el) return;
    el.innerHTML = linkPick ? '<span class="tt-lchip"><button type="button" class="lnk" id="ttmLinkGo">' + esc(linkPick.k.charAt(0).toUpperCase() + linkPick.k.slice(1)) + ': ' + esc(linkLabel(linkPick)) + '</button>' +
      '<button type="button" class="x" id="ttmLinkX" aria-label="Take the link off">&times;</button></span>' : '';
    var go = $('ttmLinkGo'); if (go) go.onclick = function () { openLink(linkPick); };
    var x = $('ttmLinkX'); if (x) x.onclick = function () { linkPick = null; linkTouched = true; paintLink(); };
  }
  var linkTouched = false;
  function paintLinkResults(q) {
    var el = $('ttmLinkR'); if (!el) return;
    q = String(q || '').trim().toLowerCase();
    if (q.length < 2) { el.innerHTML = ''; return; }
    var nq = q.replace(/\s+/g, ''), out = [];
    (WS.state.jobs || []).forEach(function (j) {
      if (out.length >= 6) return;
      var v = WS.vehicle(j.vehicleId), reg = v && v.reg ? String(v.reg) : '';
      if (String(j.no || '').toLowerCase().indexOf(q) >= 0 || (reg && reg.toLowerCase().replace(/\s+/g, '').indexOf(nq) >= 0 && j.status !== 'done'))
        out.push({ k: 'job', id: j.id, t: (j.no || 'Job') + (reg ? ' ' + reg : '') + (j.type ? ', ' + j.type : '') });
    });
    WS.liveVehicles().forEach(function (v) { if (out.length < 10 && String(v.reg || '').toLowerCase().replace(/\s+/g, '').indexOf(nq) >= 0) out.push({ k: 'vehicle', id: v.id, t: v.reg + (v.make ? ', ' + v.make + ' ' + (v.model || '') : '') }); });
    (WS.state.operators || []).forEach(function (o) { if (out.length < 14 && String(o.name || '').toLowerCase().indexOf(q) >= 0) out.push({ k: 'customer', id: o.id, t: o.name }); });
    el.innerHTML = out.length ? out.map(function (r, i) { return '<button type="button" class="tt-lr" data-ttl="' + i + '"><span class="chip">' + esc(r.k) + '</span> ' + esc(r.t) + '</button>'; }).join('') : '<div class="muted sm">Nothing on the system matches that.</div>';
    el.querySelectorAll('[data-ttl]').forEach(function (bt) {
      bt.onclick = function () { var r = out[+bt.dataset.ttl]; linkPick = { k: r.k, id: r.id, t: r.t }; linkTouched = true; $('ttmLinkQ').value = ''; el.innerHTML = ''; paintLink(); };
    });
  }
  /* @ and the start of a name: the people on the board to pick from */
  function atList(ta, b) {
    var el = $('ttmAt'); if (!el) return;
    var before = ta.value.slice(0, ta.selectionStart == null ? ta.value.length : ta.selectionStart), m = /(^|\s)@([A-Za-z'\-]*)$/.exec(before);
    if (!m) { el.innerHTML = ''; return; }
    var part = m[2].toLowerCase(), list = (b.members || []).filter(function (id) { return firstOf(id).toLowerCase().indexOf(part) === 0; });
    el.innerHTML = list.map(function (id) { return '<button type="button" class="tt-atb" data-tta="' + esc(id) + '">@' + esc(nameOf(id)) + '</button>'; }).join('');
    el.querySelectorAll('[data-tta]').forEach(function (bt) {
      bt.onmousedown = function (e) { e.preventDefault(); };
      bt.onclick = function () {
        var f = firstOf(bt.dataset.tta), pos = before.length - m[2].length - 1;
        ta.value = ta.value.slice(0, pos) + '@' + f + ' ' + ta.value.slice(before.length);
        var c = pos + f.length + 2; ta.focus(); try { ta.setSelectionRange(c, c); } catch (e) { }
        el.innerHTML = '';
      };
    });
  }
  function paintThread(scroll) {
    var el = $('ttmThread'), t = task(openId); if (!el || !t) return;
    var b = board(t.boardId), uid = myId(), l = ups(t);
    el.innerHTML = l.length ? l.map(function (u) {
      if (u.kind !== 'msg') return '<div class="tt-sys"><b>' + esc(u.by === uid ? 'You' : firstOf(u.by) || 'Someone') + '</b> ' + esc(u.text) + ' <span>' + esc(whenText(u.at)) + '</span></div>';
      return '<div class="tt-msg' + (u.by === uid ? ' me' : '') + '"><span class="tt-av">' + esc(inits(u.by)) + '</span><div class="tt-mb"><div class="tt-mh"><b>' + esc(nameOf(u.by) || 'Someone') + '</b> <span class="muted sm">' + esc(whenText(u.at)) + '</span></div>' +
        '<div class="tt-mt">' + textHtml(u.text, b) + '</div></div></div>';
    }).join('') : '<div class="muted sm">No updates yet. Write the first one below.</div>';
    if (scroll) el.scrollTop = el.scrollHeight;
  }
  /* Save writes only the boxes changed since the box opened, so a status someone else changed meanwhile is never put back */
  function saveModal(id) {
    var t = task(id); if (!t) { WS.toast('That task has been deleted.', 'bad'); O.closeModal(); O.render(); return; }
    var title = String($('ttmTitle').value || '').trim();
    if (!title) { WS.toast('Give the task a name.', 'bad'); $('ttmTitle').focus(); return; }
    var n = 0, touched = function (el) { return el && O.touched(el); }, wasDone0 = t.status === 'done';
    if (touched($('ttmTitle')) && title !== t.title) { t.title = title.slice(0, 300); n++; }
    [['ttmOwner', 'owner'], ['ttmStatus', 'status'], ['ttmPrio', 'priority'], ['ttmDue', 'due']].forEach(function (x) { var el = $(x[0]); if (touched(el) && setField(t, x[1], el.value, true)) n++; });
    if (touched($('ttmNotes')) && $('ttmNotes').value !== (t.notes || '')) { t.notes = $('ttmNotes').value.slice(0, 4000); addUp(t, 'changed the notes', 'sys'); n++; }
    /* an update typed but not posted: Save posts it, so a note back is never lost to the wrong button (8 Dec ask) */
    var left = $('ttmMsg'), leftTx = left ? String(left.value || '').trim() : '';
    if (leftTx) { post(t, leftTx, true); left.value = ''; n++; }
    if (linkTouched) { t.link = linkPick || null; if (!t.link) delete t.link; n++; }
    var g = $('ttmGroup');
    if (touched(g) && g.value !== t.groupId) { t.groupId = g.value; t.order = nextOrder(t.boardId, g.value); var gg = groupsOf(board(t.boardId)).filter(function (x) { return x.id === g.value; })[0]; addUp(t, 'moved it to ' + (gg ? gg.name : 'another sub heading'), 'sys'); n++; }
    var bs = $('ttmBoard');
    if (bs && bs.value !== t.boardId) {
      var nb = board(bs.value);
      if (nb) {
        var ng = groupsOf(nb)[0];
        if (!ng) { nb.groups = nb.groups || []; ng = { id: newId('tg'), name: 'To do', color: GCOL[0] }; nb.groups.push(ng); }
        if (t.owner && !member(nb, t.owner)) { nb.members = (nb.members || []).concat([t.owner]); }
        t.boardId = nb.id; t.groupId = ng.id; t.order = nextOrder(nb.id, ng.id);
        addUp(t, 'moved it to the board ' + nb.name, 'sys'); n++;
        O.tt.board = nb.id; keepPref();
      }
    }
    if (n) { t.changedBy = myId(); t.changedAt = stamp(); }
    O.closeModal(); openId = ''; linkTouched = false;
    if (n) { WS.save(); WS.toast(leftTx ? 'Saved, with your update.' : 'Saved.', 'ok'); } else WS.toast('Nothing changed.', '');
    O.render();
    if (!wasDone0 && t.status === 'done' && !leftTx) doneNote(t);
  }
  /* who the note goes back to: whoever set the task, when that is someone else */
  function setter(t) { return t && t.createdBy && t.createdBy !== myId() && user(t.createdBy) ? t.createdBy : ''; }
  function writeLabel(t) { var s = setter(t); return s ? 'Write an update or a note back to ' + firstOf(s) : 'Write an update'; }
  /* ticked done on a task someone else set: a box to write them a note back, never in the way (Skip closes it) */
  function doneNote(t) {
    var s = setter(t); if (!s || !canUse()) return;
    O.modal('Done. A note back to ' + firstOf(s) + '?', '<div class="hint" style="margin-bottom:8px">' + esc(t.title) + '</div>' +
      '<textarea class="in" id="ttDoneMsg" rows="3" maxlength="4000" placeholder="For example what you did, who you spoke to, anything ' + esc(firstOf(s)) + ' needs to know. Leave it empty to skip."></textarea>',
      'Post note', function () {
        var m = $('ttDoneMsg'), tx = m ? String(m.value || '').trim() : '', cur = task(t.id);
        if (!tx) { O.closeModal(); return; }
        if (!cur) { WS.toast('That task has been deleted.', 'bad'); O.closeModal(); return; }
        post(cur, tx); O.closeModal(); O.render(); WS.toast('Note sent back to ' + firstOf(s) + '.', 'ok');
      }, 'tt-done');
    setTimeout(function () { var m = $('ttDoneMsg'); if (m) m.focus(); }, 40);
  }
  T.doneNote = function (id) { var t = task(id); if (t) doneNote(t); };

  /* ---------------------------------------------------------------- news arriving: redraw, badge, a small note */
  var pinged = null;
  function pingCheck() {
    if (!canUse()) return;
    var uid = myId(), cur = {}, fresh = [];
    myTasksAll().forEach(function (t) {
      news(t, uid).forEach(function (u) { var k = t.id + '|' + u.id; cur[k] = 1; if (pinged && !pinged[k] && t.id !== openId) fresh.push({ t: t, u: u }); });
    });
    if (pinged === null) { pinged = cur; return; }
    Object.keys(cur).forEach(function (k) { pinged[k] = 1; });
    if (fresh.length) ping(fresh);
  }
  T.pingCheck = pingCheck;
  function ping(list) {
    var f = list[list.length - 1], old = $('ttPing'); if (old) old.remove();
    var d = document.createElement('div');
    d.id = 'ttPing'; d.className = 'tt-ping'; d.setAttribute('role', 'status');
    var who = firstOf(f.u.by) || 'Someone', said = f.u.kind === 'msg' ? ': ' + String(f.u.text).slice(0, 90) : ' ' + f.u.text;
    d.innerHTML = '<span class="tt-pnew">New</span><div class="tt-ptx"><b>' + esc(who) + '</b> on <b>' + esc(f.t.title) + '</b>' + esc(said) +
      (list.length > 1 ? ' <span class="muted">and ' + (list.length - 1) + ' more</span>' : '') + '</div>' +
      '<button type="button" class="btn sm" id="ttPingGo">Open</button><button type="button" class="x" id="ttPingX" aria-label="Close">&times;</button>';
    document.body.appendChild(d);
    var tid = f.t.id;
    $('ttPingGo').onclick = function () { d.remove(); T.open(tid); };
    $('ttPingX').onclick = function () { d.remove(); };
    clearTimeout(T._pingT); T._pingT = setTimeout(function () { if (d.parentNode) d.remove(); }, 15000);
  }
  // what is already here when the app opens is the starting point: only what arrives after it pops up
  try { pingCheck(); } catch (e) { }
  /* what the board shows, in one string: the screen is drawn again only when that changes (a technician's clock arriving
     every few seconds never closes a list someone has open) */
  function sig() {
    var r = seenRec(false);
    return boardsAll().map(function (b) { return [b.id, b.name, (b.members || []).join(' '), groupsOf(b).map(function (g) { return g.id + ' ' + g.name; }).join(' ')].join(','); }).join('|') + '#' +
      tasksAll().map(function (t) { return t ? [t.id, t.title, t.owner, t.status, t.priority, t.due, t.groupId, t.boardId, t.order, ups(t).length, t.link ? t.link.id : ''].join(',') : ''; }).join('|') + '#' + (r ? JSON.stringify(r) : '');
  }
  var lastSig = '', threadN = -1, redrawT = null;
  function redraw() {
    clearTimeout(redrawT); redrawT = null;
    if (O.screen !== 'teamtasks') return;
    var ae = document.activeElement;
    // someone has a list open or is typing: wait for them
    if (O.dragging || document.querySelector('.mask') || (ae && /^(INPUT|TEXTAREA|SELECT)$/.test(ae.tagName) && ae.closest && ae.closest('#view'))) { redrawT = setTimeout(redraw, 1500); return; }
    O.render();
  }
  WS.onChange(function () {
    if (!canUse()) return;
    if (openId) {
      var t = task(openId);
      if (!t || !document.querySelector('.tt-modal')) { openId = ''; threadN = -1; }
      else { var n = ups(t).length; if (n !== threadN) { threadN = n; paintThread(false); } markSeen(t); }
    }
    pingCheck();
    paintBadge();
    var s2 = sig();
    if (s2 === lastSig) return;
    lastSig = s2;
    if (O.screen === 'teamtasks') redraw();
  });
  var render0 = O.render;
  O.render = function () { if (O.screen === 'teamtasks') { clearTimeout(redrawT); redrawT = null; try { lastSig = sig(); } catch (e) { } } return render0.apply(this, arguments); };

  /* ---------------------------------------------------------------- live: boards this sign in has just been put on, or taken off */
  function haveKey() { return String(WS.KEY || 'ws').split(':')[0] + ':ttHave:' + myId(); }
  function have() { try { return JSON.parse(localStorage.getItem(haveKey()) || '{}') || {}; } catch (e) { return {}; } }
  function keepHave(h) { try { localStorage.setItem(haveKey(), JSON.stringify(h)); } catch (e) { } }
  var joining = {}, accessAt = 0;
  function onServer(c, id) { return !!(NB.base[c] && NB.base[c][id] !== undefined) && !(NB.outbox || []).some(function (o) { return o.coll === c && String(o.id) === String(id); }); }
  function forgetBoard(bid) {
    tasksAll().filter(function (t) { return t.boardId === bid; }).forEach(function (t) { NB.forget('tasks', t.id); });
    NB.forget('taskBoards', bid);
    var h = have(); delete h[bid]; keepHave(h);
  }
  T.sync = function (force) {
    if (!LIVE || !NB.sb || !NB.me || !NB.takeRows || !canUse() || NB.online === false) return Promise.resolve();
    var h = have(), jobs = [];
    /* a board that reached this device after its tasks were written (put on it while the app was shut): its tasks, once */
    boards().forEach(function (b) {
      if (h[b.id] || joining[b.id] || !onServer('taskBoards', b.id)) return;
      joining[b.id] = 1;
      var got = [];
      var page = function (from) {   // 1,000 rows a read at most: read on until a short page
        return NB.sb.from('records').select('coll,id,data,deleted,updated_at').eq('coll', 'tasks').eq('data->>boardId', b.id).order('id').range(from, from + 999).then(function (r) {
          if (r.error) throw r.error;
          got = got.concat(r.data || []);
          return (r.data || []).length === 1000 ? page(from + 1000) : got;
        });
      };
      jobs.push(page(0).then(function (rows) {
        delete joining[b.id];
        NB.takeRows(rows.filter(function (x) { return x.coll === 'tasks'; }));
        var h2 = have(); h2[b.id] = 1; keepHave(h2);
      }, function () { delete joining[b.id]; }));
    });
    /* taken off a board (or a task moved to a board this person is not on): it leaves this device. Never deleted anywhere */
    if (!isOwner() && (force || Date.now() - accessAt > 120000)) {
      accessAt = Date.now();
      jobs.push(Promise.all([NB.sb.from('records').select('coll,id,deleted').eq('coll', 'taskBoards'), NB.sb.from('records').select('coll,id,deleted').eq('coll', 'tasks')]).then(function (rs) {
        if (rs[0].error || rs[1].error) return;
        var fullB = (rs[0].data || []).length < 1000, fullT = (rs[1].data || []).length < 1000;   // a list cut short at 1,000 never lets anything go
        var okB = {}, okT = {};
        (rs[0].data || []).forEach(function (x) { if (x.coll === 'taskBoards' && !x.deleted) okB[x.id] = 1; });
        (rs[1].data || []).forEach(function (x) { if (x.coll === 'tasks' && !x.deleted) okT[x.id] = 1; });
        if (fullB) boardsAll().slice().forEach(function (b) { if (!okB[b.id] && onServer('taskBoards', b.id)) forgetBoard(b.id); });
        if (fullT) tasksAll().slice().forEach(function (t) { if (t && !okT[t.id] && onServer('tasks', t.id)) NB.forget('tasks', t.id); });
      }, function () { }));
    }
    return Promise.all(jobs);
  };
  if (LIVE) {
    setTimeout(function () { T.sync(true); }, 2500);
    setInterval(function () { T.sync(false); }, 30000);
    WS.onChange(function () { if (canUse() && boards().some(function (b) { return !have()[b.id] && !joining[b.id]; })) T.sync(false); });
  }
  var syncGo0 = O.go;
  O.go = function (s) { var r = syncGo0.apply(this, arguments); if (s === 'teamtasks' && LIVE) T.sync(Date.now() - accessAt > 20000); return r; };

  /* ---------------------------------------------------------------- import from Monday.com */
  var ALIAS = {
    name: ['name', 'item', 'item name', 'task', 'task name', 'title', 'to do', 'todo'],
    person: ['person', 'people', 'owner', 'owners', 'assignee', 'assigned to', 'assigned', 'responsible', 'who', 'person in charge'],
    status: ['status', 'progress', 'state', 'stage'],
    priority: ['priority', 'urgency', 'importance', 'prio'],
    date: ['date', 'due date', 'due', 'deadline', 'timeline', 'due by', 'end date', 'finish by', 'target date'],
    notes: ['text', 'notes', 'note', 'description', 'details', 'comments', 'comment', 'long text', 'update', 'updates'],
    group: ['group', 'group title', 'section', 'sub heading', 'subheading'],
    itemid: ['item id', 'item id auto generated', 'id', 'pulse id']
  };
  var FIELD_NAMES = { name: 'Task name', person: 'Owner', status: 'Status', priority: 'Priority', date: 'Due date', notes: 'Notes', group: 'Sub heading', itemid: 'Monday item number', extra: 'Add to the notes', skip: 'Leave out' };
  function norm(s) { return String(s == null ? '' : s).toLowerCase().replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim(); }
  T.norm = norm;
  function guess(h) {
    var n = norm(h); if (!n) return 'skip';
    var k, f = '';
    for (k in ALIAS) if (ALIAS[k].indexOf(n) >= 0) { f = k; break; }
    if (!f) for (k in ALIAS) if (ALIAS[k].some(function (a) { return a.length > 3 && (n.indexOf(a + ' ') === 0 || n.slice(-a.length - 1) === ' ' + a); })) { f = k; break; }
    if (/^(creation log|last updated|created|created at|subitems|files?|item link)$/.test(n)) return 'skip';
    return f || 'extra';
  }
  T.guess = guess;
  function headerRow(cells) {
    var c = norm(cells[0]), filled = cells.filter(function (x) { return String(x).trim(); }).length;
    return ['name', 'item', 'item name', 'task', 'task name', 'title'].indexOf(c) >= 0 && (filled >= 2 || c === 'name');
  }
  function mDate(s) {
    s = String(s || '').trim(); if (!s) return '';
    var parts = s.split(/\s+-\s+|\s+to\s+/); s = parts[parts.length - 1].trim();   // a timeline: its end
    var m, MON = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, sept: 9, oct: 10, nov: 11, dec: 12 };
    var p2 = function (n) { return String(n).length < 2 ? '0' + n : String(n); };
    /* a real day only (31 Feb is not), and nothing else after the date but a time */
    var day = function (y, mo, d) { y = +y; mo = +mo; d = +d; var x = new Date(y, mo - 1, d); return y > 1999 && y < 2100 && x.getFullYear() === y && x.getMonth() === mo - 1 && x.getDate() === d ? y + '-' + p2(mo) + '-' + p2(d) : ''; };
    var mon = function (w) { w = String(w).toLowerCase(); return MON[w.slice(0, 4)] || MON[w.slice(0, 3)] || 0; };
    var END = '(?:[ T]\\d{1,2}:\\d{2}.*)?$';
    if ((m = new RegExp('^(\\d{4})-(\\d{1,2})-(\\d{1,2})' + END).exec(s))) return day(m[1], m[2], m[3]);
    if ((m = new RegExp('^(\\d{1,2})[\\/.\\-](\\d{1,2})[\\/.\\-](\\d{2}|\\d{4})' + END).exec(s))) return day(m[3].length === 2 ? '20' + m[3] : m[3], m[2], m[1]);
    if ((m = /^([A-Za-z]{3,9})\.?\s+(\d{1,2})(?:st|nd|rd|th)?,?\s+(\d{4})$/.exec(s)) && mon(m[1])) return day(m[3], mon(m[1]), m[2]);
    if ((m = /^(\d{1,2})(?:st|nd|rd|th)?\s+([A-Za-z]{3,9})\.?,?\s+(\d{4})$/.exec(s)) && mon(m[2])) return day(m[3], mon(m[2]), m[1]);
    return '';
  }
  T.mDate = mDate;
  function mStatus(s) {
    var n = norm(s); if (!n) return { k: 'todo', ok: true };
    if (/^(done|complete|completed|finished|closed|sent|paid|resolved)\b/.test(n)) return { k: 'done', ok: true };
    if (/(working|progress|doing|started|underway|under way|ongoing|in hand)/.test(n)) return { k: 'working', ok: true };
    if (/(stuck|blocked|on hold|waiting|hold|problem)/.test(n)) return { k: 'stuck', ok: true };
    if (/^(not started|to do|todo|new|open|planned|not yet)\b/.test(n)) return { k: 'todo', ok: true };
    return { k: 'todo', ok: false };
  }
  function mPrio(s) {
    var n = norm(s); if (!n) return { k: '', ok: true };
    if (/(critical|urgent|asap|top)/.test(n)) return { k: 'critical', ok: true };
    if (/^high/.test(n)) return { k: 'high', ok: true };
    if (/^(medium|normal|mid)/.test(n)) return { k: 'medium', ok: true };
    if (/^low/.test(n)) return { k: 'low', ok: true };
    return { k: '', ok: false };
  }
  T.mStatus = mStatus; T.mPrio = mPrio;
  /* a name from the file to someone in the team: full name, username, or a first name only one person has */
  function matchPerson(name) {
    var n = norm(name); if (!n) return '';
    var ps = people(), hit = ps.filter(function (u) { return norm((u.first || '') + ' ' + (u.last || '')) === n || norm(u.username) === n; });
    if (hit.length === 1) return hit[0].id;
    var f = n.split(' ')[0];
    hit = ps.filter(function (u) { return norm(u.first) === f || (f.length >= 3 && norm(u.first).indexOf(f) === 0 && n.indexOf(' ') < 0); });
    return hit.length === 1 ? hit[0].id : '';
  }
  T.matchPerson = matchPerson;
  function splitPeople(s) { return String(s || '').split(/\s*(?:,|;|&|\band\b|\/)\s*/i).map(function (x) { return x.trim(); }).filter(Boolean); }
  function boardNameFromFile(fn) { return String(fn || '').replace(/\.[a-z0-9]+$/i, '').replace(/[_ ]\d{6,}$/, '').replace(/_/g, ' ').replace(/\s+/g, ' ').trim() || 'Imported board'; }

  /* the file's rows to { title, groups: [{ name, items }] } with the headings given (map: heading index to a field) */
  T.parseMonday = function (rows, fileName, cmap) {
    var clean = (rows || []).map(function (r) { return (r || []).map(function (c) { return String(c == null ? '' : c).replace(/ /g, ' ').trim(); }); })
      .filter(function (r) { return r.some(Boolean); });
    var hdrAt = []; clean.forEach(function (r, i) { if (headerRow(r)) hdrAt.push(i); });
    if (!hdrAt.length && clean.length) hdrAt.push(0);   // a plain sheet: the first row is the headings
    var first = hdrAt.length ? hdrAt[0] : 0, pre = clean.slice(0, first).filter(function (r) { return r.filter(Boolean).length === 1; }).map(function (r) { return r.filter(Boolean)[0]; });
    var title = pre.length >= 2 ? pre[0] : '', headers = hdrAt.length ? clean[hdrAt[0]] : [];
    var map = cmap || headers.map(guess), groups = [], gByName = {}, cur = null, last = null, sub = false, subHdr = [], notes = [];
    function groupNamed(n) { n = n || 'Tasks'; var k = norm(n); if (!gByName[k]) { gByName[k] = { name: n, items: [] }; groups.push(gByName[k]); } return gByName[k]; }
    for (var i = first; i < clean.length; i++) {
      var r = clean[i], filled = r.filter(Boolean);
      if (hdrAt.indexOf(i) >= 0) {
        sub = false;
        var gn = i > 0 && clean[i - 1].filter(Boolean).length === 1 && hdrAt.indexOf(i - 1) < 0 ? clean[i - 1].filter(Boolean)[0] : (i === first ? pre[pre.length - 1] : '');
        if (i === first && pre.length >= 2) gn = pre[pre.length - 1];
        if (i === first && pre.length === 1) gn = pre[0];
        cur = groupNamed(gn || (cur ? cur.name : 'Tasks'));
        continue;
      }
      if (hdrAt.indexOf(i + 1) >= 0 && filled.length === 1) continue;   // the name of the next sub heading
      if (norm(r[0]) === 'subitems') { sub = true; subHdr = r; continue; }
      if (sub && !r[0] && last) {
        var sname = r[1] || filled[0], extra = [];
        for (var si = 2; si < r.length; si++) if (r[si] && subHdr[si]) extra.push(subHdr[si] + ' ' + r[si]);
        last.subs.push(sname + (extra.length ? ' (' + extra.join(', ') + ')' : ''));
        continue;
      }
      sub = false;
      var it = { name: '', person: '', status: '', priority: '', date: '', notes: [], group: '', itemid: '', subs: [] };
      map.forEach(function (f, ci) {
        var v = r[ci] || ''; if (!v || f === 'skip') return;
        if (f === 'extra') it.notes.push((headers[ci] || 'Column ' + (ci + 1)) + ': ' + v);
        else if (f === 'notes') it.notes.push(v);
        else if (it[f] === '' || f === 'name') it[f] = it[f] ? it[f] + ' ' + v : v;
      });
      if (!it.name) { if (filled.length) notes.push('Row ' + (i + 1) + ' has no task name: left out.'); continue; }
      var g = it.group ? groupNamed(it.group) : (cur || groupNamed('Tasks'));
      g.items.push(it); last = it;
    }
    return { title: title, fileBoard: title || boardNameFromFile(fileName), headers: headers, map: map, groups: groups.filter(function (g) { return g.items.length; }), skipped: notes };
  };
  function importKey(fileBoard, gname, it, seen) {
    if (it.itemid) return 'monday:id:' + norm(it.itemid);
    var k = 'monday:' + norm(fileBoard) + '|' + norm(gname) + '|' + norm(it.name);
    seen[k] = (seen[k] || 0) + 1;
    return seen[k] > 1 ? k + '#' + seen[k] : k;
  }
  /* what would happen: new tasks, ones already here, people matched or not */
  T.planImport = function (parsed, opts) {
    opts = opts || {};
    var have = {}; tasksAll().forEach(function (t) { if (t && t.importKey) have[t.importKey] = t; });
    var seen = {}, names = {}, out = { add: [], dup: 0, people: {} };
    parsed.groups.forEach(function (g) {
      g.items.forEach(function (it) {
        var key = importKey(parsed.fileBoard, g.name, it, seen);
        splitPeople(it.person).forEach(function (p) { names[p] = 1; });
        if (have[key]) { out.dup++; return; }
        out.add.push({ g: g.name, it: it, key: key });
      });
    });
    Object.keys(names).forEach(function (n) { out.people[n] = Object.prototype.hasOwnProperty.call(opts.people || {}, n) ? opts.people[n] : matchPerson(n); });
    return out;
  };
  T.applyImport = function (parsed, opts) {
    opts = opts || {};
    var plan = T.planImport(parsed, opts), uid = myId(), now = stamp();
    var b = opts.boardId ? board(opts.boardId) : null, made = false;
    if (!b) {
      var nm = String(opts.boardName || parsed.fileBoard).trim().slice(0, 80) || 'Imported board';
      b = boardsAll().filter(function (x) { return canSeeBoard(x) && norm(x.name) === norm(nm); })[0] || null;
      if (!b) { b = { id: newId('tb'), name: nm, members: isOwner() && opts.leaveMeOff ? [] : [uid], groups: [], createdBy: uid, createdAt: now }; boardsAll().push(b); made = true; }
    }
    if (!Array.isArray(b.members)) b.members = [];
    if (!isOwner() && b.members.indexOf(uid) < 0) b.members.push(uid);
    if (!Array.isArray(b.groups)) b.groups = [];
    var added = 0, newPeople = [];
    plan.add.forEach(function (a) {
      var g = b.groups.filter(function (x) { return norm(x.name) === norm(a.g); })[0];
      if (!g) { g = { id: newId('tg'), name: String(a.g).slice(0, 60), color: GCOL[b.groups.length % GCOL.length] }; b.groups.push(g); }
      var it = a.it, ps = splitPeople(it.person), owner = '', notes = it.notes.slice();
      ps.forEach(function (p) { var id = plan.people[p]; if (id && !owner) owner = id; });
      var others = ps.filter(function (p) { return !plan.people[p] || plan.people[p] !== owner; });
      if (others.length) notes.push((owner ? 'Also on it in Monday.com: ' : 'Owner in Monday.com: ') + others.join(', '));
      var st = mStatus(it.status), pr = mPrio(it.priority), due = mDate(it.date);
      if (!st.ok) notes.push('Status in Monday.com: ' + it.status);
      if (!pr.ok) notes.push('Priority in Monday.com: ' + it.priority);
      if (it.date && !due) notes.push('Date in Monday.com: ' + it.date);
      if (it.subs.length) notes.push('Subitems: ' + it.subs.join('; '));
      if (owner && b.members.indexOf(owner) < 0) { b.members.push(owner); newPeople.push(owner); }
      var t = { id: newId('tk'), boardId: b.id, groupId: g.id, title: String(it.name).slice(0, 300), owner: owner, status: st.k, priority: pr.k, due: due,
        notes: notes.join('\n').slice(0, 4000), order: nextOrder(b.id, g.id), createdBy: uid, createdAt: now, importKey: a.key };
      addUp(t, 'brought this across from Monday.com', 'import');
      tasksAll().push(t); added++;
    });
    if (added || made) WS.save();
    return { board: b, added: added, dup: plan.dup, made: made, newPeople: newPeople };
  };

  var imp = null;
  function readFile(file) {
    if (window.APXI && APXI.readFile) return APXI.readFile(file);
    return new Promise(function (ok, no) {
      if (!/\.(csv|txt|tsv)$/i.test(file.name || '')) { no(new Error('Save it as CSV (Export, then CSV) and try again.')); return; }
      var fr = new FileReader();
      fr.onload = function () { ok({ name: file.name, rows: csvRows(String(fr.result || '')) }); };
      fr.onerror = function () { no(new Error('That file could not be read.')); };
      fr.readAsText(file);
    });
  }
  function csvRows(text) {
    text = text.replace(/^﻿/, '');
    var first = text.split(/\r?\n/)[0] || '', delim = [',', ';', '\t'].map(function (c) { return { c: c, n: first.split(c).length }; }).sort(function (a, b) { return b.n - a.n; })[0].c;
    var rows = [], row = [], cell = '', q = false;
    for (var i = 0; i < text.length; i++) {
      var ch = text.charAt(i);
      if (q) { if (ch === '"') { if (text.charAt(i + 1) === '"') { cell += '"'; i++; } else q = false; } else cell += ch; }
      else if (ch === '"' && cell === '') q = true;
      else if (ch === delim) { row.push(cell); cell = ''; }
      else if (ch === '\n' || ch === '\r') { if (ch === '\r' && text.charAt(i + 1) === '\n') i++; row.push(cell); rows.push(row); row = []; cell = ''; }
      else cell += ch;
    }
    if (cell !== '' || row.length) { row.push(cell); rows.push(row); }
    return rows;
  }
  T.csvRows = csvRows;
  T.importOpen = function () {
    if (!canUse()) return;
    imp = null;
    O.modal('Import from Monday.com',
      '<div class="hint" style="margin-bottom:12px">On Monday.com open the board, then the three dots at the top, <b>Export board to Excel</b> (a CSV works too). Put that file in here. ' +
      'You see what comes across before anything is added, and bringing the same file in again adds nothing twice.</div>' +
      '<label class="btn alt" style="display:inline-block;cursor:pointer">Choose the file<input type="file" id="ttiFile" accept=".csv,.xlsx,.xls,.txt,.tsv,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" hidden></label>' +
      '<div id="ttiBody" style="margin-top:14px"></div>', 'Bring them in', function () { doImport(); }, 'wide tt-imp');
    var go = document.querySelector('.tt-imp [data-ok]'); if (go) go.disabled = true;
    $('ttiFile').onchange = function () {
      var f = this.files && this.files[0]; if (!f) return;
      readFile(f).then(function (r) {
        imp = { name: f.name, rows: r.rows || [], map: null, people: {}, target: '', boardName: '' };
        var p = T.parseMonday(imp.rows, f.name);
        imp.map = p.map.slice(); imp.boardName = p.fileBoard;
        var ex = boards().filter(function (b) { return norm(b.name) === norm(p.fileBoard); })[0];
        imp.target = ex ? ex.id : '';
        paintImport();
      }, function (e) { $('ttiBody').innerHTML = '<div class="pill bad">' + esc((e && e.message) || 'That file could not be read.') + '</div>'; });
    };
  };
  function paintImport() {
    var el = $('ttiBody'); if (!el || !imp) return;
    var p = T.parseMonday(imp.rows, imp.name, imp.map), plan = T.planImport(p, { people: imp.people });
    var go = document.querySelector('.tt-imp [data-ok]');
    var nItems = p.groups.reduce(function (s, g) { return s + g.items.length; }, 0);
    if (!p.headers.length || !nItems) { el.innerHTML = '<div class="pill bad">No tasks found in that file. It needs a row of headings (Name, Person, Status...) and a task on each row.</div>'; if (go) go.disabled = true; return; }
    var hasName = p.map.indexOf('name') >= 0;
    var tgt = '<div class="tt-two"><label class="f"><span class="lb">Into</span><select class="in" id="ttiTarget"><option value="">A new board</option>' +
      boards().map(function (b) { return '<option value="' + esc(b.id) + '"' + (b.id === imp.target ? ' selected' : '') + '>The board ' + esc(b.name) + '</option>'; }).join('') + '</select></label>' +
      (imp.target ? '<span></span>' : '<label class="f"><span class="lb">New board name</span><input class="in" id="ttiName" maxlength="80" value="' + esc(imp.boardName) + '"></label>') + '</div>';
    var cols = '<details class="tt-det"' + (hasName ? '' : ' open') + '><summary>Columns: how each one comes across</summary><div class="tt-cmap">' + p.headers.map(function (h, i) {
      return '<label class="tt-cm"><span>' + esc(h || 'Column ' + (i + 1)) + '</span><select class="in" data-tticol="' + i + '">' +
        Object.keys(FIELD_NAMES).map(function (k) { return '<option value="' + k + '"' + (p.map[i] === k ? ' selected' : '') + '>' + esc(FIELD_NAMES[k]) + '</option>'; }).join('') + '</select></label>';
    }).join('') + '</div></details>';
    var pn = Object.keys(plan.people);
    var ppl = pn.length ? '<div class="f"><span class="lb">People in the file</span><div class="tt-cmap">' + pn.map(function (n, i) {
      return '<label class="tt-cm"><span>' + esc(n) + '</span><select class="in" data-ttiper="' + i + '"><option value="">Nobody (kept in the notes)</option>' +
        people().map(function (u) { return '<option value="' + esc(u.id) + '"' + (plan.people[n] === u.id ? ' selected' : '') + '>' + esc(nameOf(u.id)) + '</option>'; }).join('') + '</select></label>';
    }).join('') + '</div><div class="hint">Anyone given a task is put on the board, so they can see it.</div></div>' : '';
    var sample = plan.add.slice(0, 8).map(function (a) {
      var ps = splitPeople(a.it.person).map(function (x) { return plan.people[x] ? nameOf(plan.people[x]) : x; }).join(', ');
      var d = mDate(a.it.date);
      return '<tr><td>' + esc(a.g) + '</td><td><b>' + esc(a.it.name) + '</b></td><td>' + esc(ps) + '</td><td>' + esc(sOf(mStatus(a.it.status).k).n) + '</td><td>' + esc(pOf(mPrio(a.it.priority).k).k ? pOf(mPrio(a.it.priority).k).n : '') + '</td><td>' + esc(d ? WS.dateShort(d) : '') + '</td></tr>';
    }).join('');
    el.innerHTML = '<div class="tt-isum"><b id="ttiCount">' + plan.add.length + (plan.add.length === 1 ? ' task' : ' tasks') + ' to bring in</b>' +
      ' in ' + p.groups.length + (p.groups.length === 1 ? ' sub heading' : ' sub headings') + (plan.dup ? '. <span id="ttiDup">' + plan.dup + ' already here, left as they are</span>' : '') + '.' +
      (p.skipped.length ? ' <span class="muted">' + esc(p.skipped.length + (p.skipped.length === 1 ? ' row' : ' rows') + ' with no task name left out.') + '</span>' : '') + '</div>' +
      tgt + (hasName ? '' : '<div class="pill bad" style="margin-bottom:10px">Pick which column is the Task name.</div>') + cols + ppl +
      (sample ? '<div class="tablewrap" style="margin-top:8px"><table class="tbl"><thead><tr><th>Sub heading</th><th>Task</th><th>Owner</th><th>Status</th><th>Priority</th><th>Due</th></tr></thead><tbody>' + sample + '</tbody></table></div>' +
        (plan.add.length > 8 ? '<div class="hint" style="margin-top:6px">And ' + (plan.add.length - 8) + ' more.</div>' : '') : '');
    if (go) go.disabled = !hasName || !plan.add.length;
    var t = $('ttiTarget'); if (t) t.onchange = function () { imp.target = t.value; paintImport(); };
    var nm = $('ttiName'); if (nm) nm.oninput = function () { imp.boardName = nm.value; };
    el.querySelectorAll('[data-tticol]').forEach(function (s) { s.onchange = function () { imp.map[+s.dataset.tticol] = s.value; paintImport(); }; });
    el.querySelectorAll('[data-ttiper]').forEach(function (s) { s.onchange = function () { imp.people[pn[+s.dataset.ttiper]] = s.value; paintImport(); }; });
  }
  function doImport() {
    if (!imp) return;
    var p = T.parseMonday(imp.rows, imp.name, imp.map);
    if (p.map.indexOf('name') < 0) { WS.toast('Pick which column is the Task name.', 'bad'); return; }
    var r = T.applyImport(p, { boardId: imp.target, boardName: imp.boardName, people: imp.people });
    O.closeModal();
    O.tt.board = r.board.id; keepPref();
    if (O.screen !== 'teamtasks') O.go('teamtasks'); else O.render();
    WS.toast(r.added ? r.added + (r.added === 1 ? ' task' : ' tasks') + ' brought in to ' + r.board.name + (r.dup ? '. ' + r.dup + ' already here were left as they are.' : '.') +
      (r.newPeople.length ? ' ' + r.newPeople.map(firstOf).join(', ') + ' put on the board.' : '') : 'Nothing new: every task in that file is already here.', r.added ? 'ok' : '');
  }

  /* ---------------------------------------------------------------- the look */
  var css = document.createElement('style');
  css.textContent =
    '.tt-tabs{display:flex;gap:6px;flex-wrap:wrap;margin:0 0 12px}' +
    '.tt-tab{border:1.5px solid var(--line);background:var(--card);color:var(--ink);border-radius:10px;padding:8px 13px;font-weight:650;font-size:13.5px;cursor:pointer;display:inline-flex;align-items:center;gap:7px}' +
    '.tt-tab.on{background:var(--brand-fill);border-color:var(--brand-fill);color:var(--brand-on)}' +
    '.tt-badge,.tt-new{background:#D83A52;color:#fff;border-radius:999px;font-size:11px;font-weight:800;padding:1px 7px;line-height:1.5}' +
    '.tt-board{padding:16px 16px 6px}' +
    '.tt-bhead{display:flex;gap:12px;align-items:flex-start;justify-content:space-between;flex-wrap:wrap;margin-bottom:12px}' +
    '.tt-bhead h2{margin:0 0 4px;font-size:19px}.tt-bact{display:flex;gap:8px;flex-wrap:wrap}' +
    '.tt-mem{display:flex;align-items:center;gap:8px;flex-wrap:wrap}.tt-avs{display:inline-flex}' +
    '.tt-av{width:26px;height:26px;border-radius:50%;background:var(--brand-fill);color:var(--brand-on);display:inline-grid;place-items:center;font-size:10.5px;font-weight:800;border:2px solid var(--card);margin-right:-6px;flex:0 0 26px}' +
    '.tt-avs .tt-av:last-child{margin-right:0}' +
    '.tt-bar{display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin-bottom:14px}.tt-bar .in{width:auto;padding:7px 10px;font-size:13.5px;min-height:0}' +
    '.tt-seg button{padding:7px 12px}.tt-q{min-width:180px;flex:1 1 180px}.tt-chk{display:inline-flex;gap:6px;align-items:center;font-size:13.5px;color:var(--ink)}' +
    '.tt-group{border-left:4px solid var(--gc);padding-left:10px;margin:0 0 18px}' +
    '.tt-gh{display:flex;align-items:center;gap:8px;margin-bottom:6px}.tt-gn{color:var(--gc);font-size:15.5px}' +
    '.tt-gtog{background:none;border:0;color:var(--gc);font-size:14px;cursor:pointer;padding:2px 4px}' +
    '.tt-gact{margin-left:auto;display:flex;gap:10px}.tt-gact .lnk{background:none;border:0;color:var(--muted);cursor:pointer;font-size:12.5px;padding:2px}' +
    '.tt-hrow,.tt-row{display:grid;grid-template-columns:24px minmax(180px,1fr) 150px 132px 118px 128px;gap:6px;align-items:center}' +
    '.tt-hrow{font-size:11.5px;font-weight:700;color:var(--muted);padding:0 0 4px;text-transform:uppercase;letter-spacing:.03em}' +
    '.tt-row{background:var(--soft);border:1px solid var(--line);border-left:4px solid var(--sc);border-radius:9px;padding:5px 6px;margin-bottom:5px}' +
    '.tt-row.done .tt-tx{text-decoration:line-through;color:var(--muted)}.tt-row.unread{box-shadow:inset 3px 0 0 #D83A52}' +
    '.tt-grip{background:none;border:0;color:var(--muted);cursor:grab;padding:4px 2px;touch-action:none;display:grid;place-items:center;border-radius:6px;align-self:stretch}' +
    '.tt-grip:hover{color:var(--ink);background:var(--line)}.tt-grip:focus-visible{outline:2px solid var(--brand);outline-offset:1px}' +
    '@media(hover:hover) and (pointer:fine){.tt-row{cursor:grab}.tt-row:hover{border-color:var(--brand-m)}}' +
    '@media(pointer:coarse){.tt-grip{min-height:44px;font-size:18px}}' +
    '.tt-hint{font-size:12.5px;color:var(--muted);margin:-6px 0 12px}.tt-ht{display:none}@media(pointer:coarse){.tt-hm{display:none}.tt-ht{display:inline}}' +
    '.tt-title{all:unset;cursor:pointer;display:flex;gap:7px;align-items:center;flex-wrap:wrap;min-width:0;font-size:14px;font-weight:600;color:var(--ink);padding:4px 2px}' +
    '.tt-title:focus-visible,.tt-due:focus-visible{outline:2px solid var(--brand);outline-offset:2px;border-radius:6px}' +
    '.tt-tx{overflow-wrap:anywhere}.tt-link{font-size:11px;font-weight:700;background:var(--brand-l);color:var(--brand-ink);border-radius:6px;padding:1px 6px}' +
    '.tt-ups{display:inline-flex;gap:3px;align-items:center;font-size:12px;color:var(--muted);font-weight:600}' +
    '.tt-tcell{display:flex;gap:6px;align-items:center;min-width:0}.tt-tcell .tt-title{flex:1 1 auto}' +
    '.tt-last{flex:1 1 100%;font-size:12.5px;font-weight:500;color:var(--muted);overflow-wrap:anywhere}.tt-last b{color:var(--ink);font-weight:650}' +
    '.tt-upb{flex:0 0 auto;display:inline-flex;gap:4px;align-items:center;border:1px solid var(--line);background:var(--card);color:var(--brand-ink);border-radius:8px;padding:5px 8px;font:inherit;font-size:12.5px;font-weight:700;cursor:pointer}' +
    '.tt-upb:hover{border-color:var(--brand-m)}.tt-upb:focus-visible{outline:2px solid var(--brand);outline-offset:2px}' +
    '.tt-sel{border:1px solid var(--line);border-radius:8px;background:var(--card);color:var(--ink);font:inherit;font-size:13px;padding:6px 6px;width:100%;min-width:0;cursor:pointer}' +
    '.tt-pill{color:#fff;border-color:transparent;font-weight:700;text-align:center;text-align-last:center}.tt-pill.none{background:var(--card);color:var(--muted);border-color:var(--line);font-weight:600}' +
    '.tt-pill option{background:var(--card);color:var(--ink)}' +
    '.tt-due{all:unset;cursor:pointer;font-size:13px;color:var(--ink);padding:4px 4px;text-align:center}.tt-due.late{color:var(--bad);font-weight:700}.tt-due.today{color:var(--warn);font-weight:700}' +
    '.tt-rows{min-height:12px}.tt-drop{border:1.5px dashed var(--line);border-radius:9px;padding:10px;text-align:center;font-size:12.5px;color:var(--muted);margin-bottom:5px}' +
    '.tt-add .in{padding:8px 10px;font-size:13.5px;min-height:0;background:transparent;border-style:dashed}' +
    '.tt-row.sorting{opacity:.35}.sortghost.tt-row{box-shadow:0 10px 30px rgba(0,0,0,.25)}' +
    '.tt-empty{text-align:center;padding:34px 20px}.tt-emptyic{font-size:34px;color:var(--brand-ink);margin-bottom:6px}.tt-empty .hint{max-width:560px;margin:8px auto 16px}' +
    '.tt-emptyb{display:flex;gap:10px;justify-content:center;flex-wrap:wrap}' +
    '.tt-pick{display:grid;gap:6px;max-height:280px;overflow:auto;border:1px solid var(--line);border-radius:10px;padding:10px}.tt-pk{display:flex;gap:8px;align-items:center;font-size:14px;color:var(--ink)}' +
    '.tt-mgrid{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:18px}.tt-two{display:grid;grid-template-columns:1fr 1fr;gap:10px}' +
    '.tt-mthread{display:flex;flex-direction:column;min-height:0}.tt-thh{margin-bottom:6px}' +
    '.tt-thread{flex:1 1 auto;max-height:420px;min-height:160px;overflow:auto;border:1px solid var(--line);border-radius:10px;padding:10px;background:var(--soft);display:flex;flex-direction:column;gap:8px}' +
    '.tt-msg{display:flex;gap:8px;align-items:flex-start}.tt-msg .tt-av{margin:0}.tt-mb{background:var(--card);border:1px solid var(--line);border-radius:10px;padding:7px 10px;min-width:0;flex:1 1 auto}' +
    '.tt-msg.me .tt-mb{border-color:var(--brand-m)}.tt-mh{font-size:12.5px}.tt-mt{font-size:14px;margin-top:2px;overflow-wrap:anywhere}.tt-at{color:var(--brand-ink)}' +
    '.tt-sys{font-size:12px;color:var(--muted);text-align:center}.tt-sys span{opacity:.8}' +
    '.tt-compose{margin-top:8px;display:grid;gap:6px}.tt-compose .in{min-height:60px}.tt-atl{display:flex;gap:6px;flex-wrap:wrap}' +
    '.tt-atb,.tt-lr{border:1px solid var(--line);background:var(--card);color:var(--ink);border-radius:8px;padding:5px 9px;font:inherit;font-size:13px;cursor:pointer;text-align:left}' +
    '.tt-lres{display:grid;gap:4px;margin-top:6px}.tt-lchip{display:inline-flex;gap:6px;align-items:center;background:var(--brand-l);border-radius:8px;padding:3px 8px;margin-bottom:6px}' +
    '.tt-lchip .lnk{background:none;border:0;color:var(--brand-ink);font-weight:700;cursor:pointer;font:inherit;font-size:13px}.tt-lchip .x{background:none;border:0;color:var(--muted);font-size:18px;cursor:pointer;line-height:1}' +
    '.tt-ping{position:fixed;right:16px;top:58px;z-index:60;max-width:min(420px,calc(100vw - 32px));background:var(--card);border:1px solid var(--line);border-left:4px solid #D83A52;border-radius:12px;box-shadow:0 12px 36px rgba(0,0,0,.22);padding:11px 12px;display:flex;gap:10px;align-items:center;animation:ttIn .2s ease-out}' +
    '.tt-ping .x{background:none;border:0;color:var(--muted);font-size:20px;cursor:pointer;line-height:1}.tt-ptx{font-size:13.5px;flex:1 1 auto;min-width:0;overflow-wrap:anywhere}' +
    '.tt-pnew{background:#D83A52;color:#fff;font-size:10.5px;font-weight:800;border-radius:6px;padding:2px 6px;text-transform:uppercase}' +
    '@keyframes ttIn{from{transform:translateY(-10px);opacity:0}to{transform:none;opacity:1}}' +
    'html[data-theme="dark"] .tt-pill:not(.none){box-shadow:inset 0 0 0 1px rgba(255,255,255,.2)}' +
    '.tt-isum{margin-bottom:10px;font-size:14px}.tt-det{margin:6px 0 12px}.tt-det summary{cursor:pointer;font-weight:650;font-size:13.5px;margin-bottom:8px}' +
    '.tt-cmap{display:grid;grid-template-columns:repeat(auto-fill,minmax(230px,1fr));gap:8px}.tt-cm{display:grid;gap:3px;font-size:12.5px;color:var(--muted)}.tt-cm .in{padding:7px 9px;font-size:13.5px}' +
    '@media(max-width:860px){.tt-mgrid{grid-template-columns:1fr}.tt-thread{max-height:300px}}' +
    '@media(max-width:760px){.tt-hrow{display:none}.tt-row{grid-template-columns:24px 1fr 1fr;grid-template-areas:"g t t" "g o o" "g s p" "g d d"}' +
    '.tt-row .tt-grip{grid-area:g}.tt-row .tt-tcell{grid-area:t}.tt-row .tt-own{grid-area:o}.tt-row [data-ttst]{grid-area:s}.tt-row [data-ttpr]{grid-area:p}.tt-row .tt-due{grid-area:d;text-align:left}' +
    '.tt-two{grid-template-columns:1fr}.tt-q{min-width:0}}' +
    '@media print{.tt-ping{display:none}}';
  document.head.appendChild(css);

  /* ---------------------------------------------------------------- the demo: made up sample boards */
  if (!LIVE && WS.state && !WS.state.ttDemo) (function () {
    var us = users(), owner = us.filter(function (u) { return u.owner; })[0];
    if (!owner) return;
    var add = [{ id: 'u_demo_sp', first: 'Sam', last: 'Price', title: 'Service manager' }, { id: 'u_demo_jl', first: 'Jo', last: 'Lane', title: 'Accounts' }, { id: 'u_demo_rk', first: 'Rob', last: 'Keane', title: 'Parts' }];
    add.forEach(function (a) {
      if (us.some(function (u) { return u.id === a.id; })) return;
      us.push({ id: a.id, first: a.first, last: a.last, username: (a.first.charAt(0) + '.' + a.last).toLowerCase(), role: 'Office', title: a.title, signIn: 'pin', pin: '1234', status: 'active',
        perms: WS.rolePerms ? WS.rolePerms('Office') : {}, addedBy: owner.username, addedAt: WS.at ? WS.at(WS.day(-21), 9, 0) : '' });
    });
    var D = function (n) { return WS.day(n); }, at = function (n, h, m) { return WS.at ? WS.at(WS.day(n), h, m) : WS.day(n) + 'T09:00:00'; };
    var o = owner.id, sp = 'u_demo_sp', jl = 'u_demo_jl', rk = 'u_demo_rk';
    var b1 = { id: 'tb_demo_wp', name: 'Workshop and parts', members: [o, sp, jl, rk], createdBy: o, createdAt: at(-6, 8, 10),
      groups: [{ id: 'tg_demo_1', name: 'This week', color: GCOL[0] }, { id: 'tg_demo_2', name: 'Parts to chase', color: GCOL[2] }, { id: 'tg_demo_3', name: 'Done lately', color: GCOL[1] }] };
    var b2 = { id: 'tb_demo_ac', name: 'Accounts', members: [o, jl], createdBy: o, createdAt: at(-6, 8, 20),
      groups: [{ id: 'tg_demo_4', name: 'To do', color: GCOL[4] }] };
    var n = 0, mk = function (b, g, title, ow, st, pr, due, notes, upd) {
      var t = { id: 'tk_demo_' + (++n), boardId: b.id, groupId: g, title: title, owner: ow, status: st, priority: pr, due: due, notes: notes || '', order: n, createdBy: o, createdAt: at(-5, 8, 30) };
      (upd || []).forEach(function (u, i) { t['up_d' + n + '_' + i] = { id: 'd' + n + '_' + i, by: u[0], at: u[1], text: u[2], kind: u[3] || 'msg', mentions: u[4] || [] }; });
      return t;
    };
    WS.state.taskBoards = [b1, b2];
    WS.state.tasks = [
      mk(b1, 'tg_demo_1', 'Call the brake roller engineer about the annual calibration', sp, 'working', 'high', D(1), '', [[o, at(-1, 9, 5), 'gave this to Sam Price', 'sys'], [sp, at(0, 8, 40), 'Booked for Thursday morning, they need the lane clear from 8.']]),
      mk(b1, 'tg_demo_1', 'Speak with the customer about their reference and maintenance plan', sp, 'todo', 'critical', D(0), 'They want a price for 12 months of PMIs.', [[o, at(0, 7, 55), '@Sam can you get this done today please, they are waiting on us.', 'msg', [sp]]]),
      mk(b1, 'tg_demo_1', 'Order a new air line reel for bay 2', rk, 'stuck', 'medium', D(-2), '', [[rk, at(-1, 15, 20), 'Supplier has none in stock until next week. Trying another one.']]),
      mk(b1, 'tg_demo_2', 'Chase the clutch kit for the tipper', rk, 'working', 'high', D(0), '', []),
      mk(b1, 'tg_demo_2', 'Return the wrong brake pads and get a credit', rk, 'todo', 'low', D(3), '', []),
      mk(b1, 'tg_demo_3', 'Tidy the parts racking and label the bins', rk, 'done', 'low', D(-3), '', [[rk, at(-3, 16, 0), 'changed the status to Done', 'sys']]),
      mk(b2, 'tg_demo_4', 'Send the accounts to the accountant', jl, 'working', 'high', D(2), '', [[jl, at(0, 9, 10), 'Working on it now, bank statements are in.']]),
      mk(b2, 'tg_demo_4', 'Review the business terms', o, 'todo', 'medium', D(0), '', []),
      mk(b2, 'tg_demo_4', 'Review the credit application', jl, 'todo', 'critical', D(1), 'Needs two trade references.', [[o, at(-1, 17, 30), 'gave this to Jo Lane', 'sys']])
    ];
    WS.state.taskSeen = [];
    WS.state.ttDemo = 1;
    WS.persist();
    pinged = null; pingCheck();
  })();
})();
