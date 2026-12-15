/* Ben's day (Jack, 1 Dec). His calendar (Google, Microsoft 365 or Apple, shown connected in the demo) and his tasks on one
   timeline. Tasks he adds himself, plus tasks the system makes: late invoices to chase, a partner not confirmed, big quotes
   waiting on him, skips past their hire. "Suggest a plan" fits the tasks into the gaps round his meetings by priority and
   deadline. He can drag any task to move it. When he's out of office (Team cover), the plan starts after he's back.
   Sample meetings and tasks. Nothing is read from or written to a real calendar in the demo. */
(function () {
  function start(tries) {
    var UI = window.ECOUI, CS = window.CS;
    if (!(UI && UI.V && UI.A && CS && CS.S && window.ECOBOARD && window.ECOCOVER)) { if ((tries || 0) < 160) setTimeout(function () { start((tries || 0) + 1); }, 50); return; }
    var A = UI.A, ui = UI.ui, ic = window.ic || function () { return ''; };
    function h(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
    function money(n) { return '£' + Math.round(n).toLocaleString('en-GB'); }
    function toast(t, i) { var b = document.getElementById('toasts'); if (!b) return; var el = document.createElement('div'); el.className = 'toast'; el.innerHTML = ic(i || 'circle-check') + '<span>' + t + '</span>'; b.appendChild(el); setTimeout(function () { el.remove(); }, 4000); }
    function mm(s) { var a = String(s).split(':'); return (+a[0]) * 60 + (+a[1] || 0); }
    function hm(m) { m = Math.round(m); return ('0' + Math.floor(m / 60)).slice(-2) + ':' + ('0' + (m % 60)).slice(-2); }
    function nowM() { var d = new Date(); return d.getHours() * 60 + d.getMinutes(); }
    var DAY0 = 8 * 60, DAY1 = 18 * 60, PX = 2, PR = { high: 0, med: 1, low: 2 }, PRN = { high: 'High', med: 'Medium', low: 'Low' };

    /* ---------- state ---------- */
    function who() { return window.ECOSTAFF ? window.ECOSTAFF.as() : 'ben'; }
    /* everyone has their own day: Tyler's and Nicola's meetings and tasks (Jack, 6 Dec) */
    var OWN = {
      tyler: { meet: [['Team huddle', '09:00', '09:20', 'Office'], ['Site visit: Ledsham Developments, Kippax phase 3', '11:00', '12:00', 'Kippax'], ['Call: Marsh Lane Builders, January plan', '14:00', '14:30', 'Phone']],
        tasks: [['Ring Seaforth Scaffolding, gone quiet since October', 15, 'high', '12:00'], ['Send Whitlow the December site schedule', 30, 'med', ''], ['Follow up the Brentmoor Homes quote', 15, 'med', '15:00'], ['Update Ledsham\'s PO list for January', 20, 'low', '']] },
      nicola: { meet: [['Team huddle', '09:00', '09:20', 'Office'], ['Accountant: month end', '15:30', '16:00', 'Office']],
        tasks: [['Pay run to Xero Payroll', 30, 'high', '16:00'], ['Match the bank', 15, 'high', '11:00'], ['Statements to account customers', 20, 'med', ''], ['Credit check: Brayfield Groundworks', 20, 'low', '']] }
    };
    function D() {
      var w = who(), by = CS.S.dayBy = CS.S.dayBy || {}, s = w === 'ben' ? CS.S.bday : by[w];
      if (w !== 'ben' && (!s || s.key !== CS.S.seededDay)) {
        var o = OWN[w] || OWN.tyler;
        s = by[w] = { key: CS.S.seededDay, cal: { google: false, ms: true, apple: false }, plan: null, done: {}, moved: {}, edit: {},
          meet: o.meet.map(function (m, i) { return { id: 'm' + (i + 1), t: m[0], a: m[1], b: m[2], src: 'ms', where: m[3] }; }),
          tasks: o.tasks.map(function (t, i) { return { id: 'k' + (i + 1), t: t[0], min: t[1], pr: t[2], due: t[3] }; }) };
      }
      if (w !== 'ben') return s;
      if (!s || s.key !== CS.S.seededDay) {
        s = CS.S.bday = { key: CS.S.seededDay, cal: { google: true, ms: false, apple: false }, plan: null, done: {}, moved: {},
          meet: [
            { id: 'm1', t: 'Team huddle', a: '09:00', b: '09:20', src: 'google', where: 'Office' },
            { id: 'm2', t: 'Partner meeting: Northway Grab and Haulage', a: '11:00', b: '12:00', src: 'google', where: 'Wigan depot' },
            { id: 'm3', t: 'Call: Ledsham Developments, Kippax phase 3', a: '13:30', b: '14:00', src: 'google', where: 'Teams' },
            { id: 'm4', t: 'Accountant: month end', a: '15:30', b: '16:00', src: 'google', where: 'Office' }
          ],
          tasks: [
            { id: 'k1', t: 'Sign off the Brightwell tender rates', min: 45, pr: 'high', due: '16:00' },
            { id: 'k2', t: 'Call Steve Hale back about the credit hold', min: 15, pr: 'high', due: '12:00' },
            { id: 'k3', t: 'Approve Tyler\'s RoRo quote for Callands', min: 10, pr: 'med', due: '15:00' },
            { id: 'k4', t: 'Look at Brookvale\'s price rise', min: 20, pr: 'med', due: '' },
            { id: 'k5', t: 'Read the office admin CVs', min: 30, pr: 'low', due: '' }
          ] };
      }
      return s;
    }
    /* tasks the system raises from what's happening today */
    function sysTasks() {
      var out = [], B = window.ECOBOARD.data();
      B.moves.filter(function (x) { return x.st === 0; }).slice(0, 1).forEach(function (x) { out.push({ id: 'sp-' + x.j.id, t: CS.sup(x.j.sup).name + ' hasn\'t confirmed ' + x.j.id + ' (' + window.ECOV2.x.eta(x.j) + ')', min: 10, pr: 'high', due: '11:30', sys: 'Partner not confirmed', act: ['openJob', x.j.id] }); });
      CS.S.invoices.filter(function (i) { return i.status !== 'paid' && i.due < -14; }).slice(0, 1).forEach(function (i) { out.push({ id: 'si-' + i.id, t: 'Chase ' + i.id + ', ' + CS.cust(i.cust).name + ', ' + money(i.amount) + ', ' + (-i.due) + ' days late', min: 10, pr: 'high', due: '12:00', sys: 'Late invoice', act: ['go', 'credit'] }); });
      CS.S.quotes.filter(function (q) { return q.status === 'sent' && q.sell >= 1500; }).slice(0, 1).forEach(function (q) { var c = q.cust ? CS.cust(q.cust) : null; out.push({ id: 'sq-' + q.id, t: 'Big quote waiting on you: ' + q.id + (c ? ', ' + c.name : '') + ', ' + money(q.sell), min: 10, pr: 'med', due: '', sys: 'Big quote', act: ['go', 'quotes'] }); });
      B.os.filter(function (x) { return x.due; }).slice(0, 1).forEach(function (x) { out.push({ id: 'ss-' + x.j.id, t: 'Book the collection: ' + CS.jobDesc(x.j) + ', ' + CS.cust(x.j.cust).name + ', day ' + x.on + ' of ' + x.period, min: 5, pr: 'med', due: '', sys: 'Skip past its hire', act: ['openJob', x.j.id] }); });
      return out;
    }
    function sysFor() { var w = who(), L = sysTasks(), R2 = window.ECOROLES; if (w === 'nicola') return L.filter(function (t) { return /^si-/.test(t.id); }); if (w === 'tyler') return L.filter(function (t) { var m = /^s[ps]-(.+)$/.exec(t.id); return !!m && (!R2 || R2.jobMine(CS.job(m[1]))); }); return L.filter(function (t) { return /^sq-/.test(t.id); }); }
    function allTasks() { var d = D(), E = d.edit || {}; return d.tasks.concat(sysFor()).filter(function (t) { return !d.done[t.id]; }).map(function (t) { return E[t.id] ? Object.assign({}, t, E[t.id]) : t; }); }
    function outBlock() {
      var c = window.ECOCOVER.state(), ben = c.team.filter(function (p) { return p.id === 'ben'; })[0];
      if (!ben || ben.st !== 'out') return null;
      var until = /^\d\d?:\d\d$/.test(ben.until || '') ? mm(ben.until) : DAY1;
      return { a: Math.max(DAY0, Math.min(nowM(), until)), b: until, why: ben.why || 'Out of office', until: ben.until || 'later' };
    }
    /* ---------- the planner: fill the gaps round the meetings, most important and soonest due first ---------- */
    function plan() {
      var d = D(), start = Math.max(DAY0, Math.ceil(nowM() / 5) * 5), ob = outBlock();
      var busy = d.meet.map(function (m) { return [mm(m.a), mm(m.b)]; });
      if (ob) { busy.push([ob.a, ob.b]); start = Math.max(start, ob.b); }
      busy.sort(function (x, y) { return x[0] - y[0]; });
      var tasks = allTasks().slice().sort(function (x, y) { return PR[x.pr] - PR[y.pr] || (x.due ? mm(x.due) : 9999) - (y.due ? mm(y.due) : 9999) || x.min - y.min; });
      var placed = [], later = [];
      function free(a, b) { return busy.every(function (z) { return b <= z[0] || a >= z[1]; }) && placed.every(function (p) { return b + 5 <= p.a || a >= p.gapB; }); }
      tasks.forEach(function (t) {
        var at = null;
        for (var m = start; m + t.min <= DAY1; m += 5) { if (free(m, m + t.min)) { at = m; break; } }
        if (at == null) later.push(t.id); else placed.push({ id: t.id, a: at, b: at + t.min, gapB: at + t.min + 5 });
      });
      d.plan = { at: Date.now(), slots: placed, later: later }; d.moved = {};
      CS.save();
      return d.plan;
    }
    function slotOf(id) { var d = D(); if (d.moved[id] != null) { var t = allTasks().filter(function (x) { return x.id === id; })[0]; return t ? { a: d.moved[id], b: d.moved[id] + t.min } : null; } var p = d.plan && d.plan.slots.filter(function (s) { return s.id === id; })[0]; return p || null; }

    /* ---------- the page ---------- */
    (function () {
      var L = UI.VIEWS; if (L.some(function (x) { return x.k === 'day'; })) return;
      var at = -1; L.forEach(function (x, i) { if (x.k === 'chasing') at = i; });
      L.splice(at < 0 ? 2 : at + 1, 0, { k: 'day', g: 'Work', n: 'My day', ic: 'calendar', sub: 'Your calendar and your tasks on one timeline' });
      if (window.ECONAV) window.ECONAV.arrange();
    })();
    function y(m) { return Math.round((m - DAY0) * PX); }
    UI.V.day = function () {
      var d = D(), tasks = allTasks(), ob = outBlock(), n = nowM(), byId = {}; tasks.forEach(function (t) { byId[t.id] = t; });
      var planned = tasks.filter(function (t) { return slotOf(t.id); }), unplanned = tasks.filter(function (t) { return !slotOf(t.id); });
      var endM = Math.max.apply(null, planned.map(function (t) { return slotOf(t.id).b; }).concat(d.meet.map(function (m) { return mm(m.b); })));
      var fresh = ui.dyFresh; ui.dyFresh = false;
      var grid = ''; for (var hr = 8; hr <= 18; hr++) grid += '<div class="dy-hr" style="top:' + y(hr * 60) + 'px"><span>' + ('0' + hr).slice(-2) + ':00</span></div>';
      var slots = ''; for (var m = DAY0; m < DAY1; m += 15) slots += '<div class="dy-slot" data-m="' + m + '" style="top:' + y(m) + 'px;height:' + Math.round(15 * PX) + 'px"></div>';
      var meets = d.meet.map(function (x) { var a = mm(x.a), b = mm(x.b); return '<div class="dy-b meet' + (b <= n ? ' past' : '') + (b - a < 25 ? ' short' : '') + '" style="top:' + y(a) + 'px;height:' + Math.max(18, y(b) - y(a)) + 'px"><b>' + h(x.t) + '</b><small>' + x.a + ' to ' + x.b + ' · ' + h(x.where) + '</small></div>'; }).join('');
      var outB = ob ? '<div class="dy-b out" style="top:' + y(ob.a) + 'px;height:' + Math.max(18, y(ob.b) - y(ob.a)) + 'px"><b>' + ic('logout') + 'Out: ' + h(ob.why) + '</b><small>Until ' + h(ob.until) + '. Urgent things come by text</small></div>' : '';
      var tb = planned.map(function (t, i) { var s = slotOf(t.id); return '<div class="dy-b task p-' + t.pr + (t.sys ? ' sys' : '') + (fresh ? ' pl-new' : '') + (s.b - s.a < 25 ? ' short' : '') + '" draggable="true" data-task="' + t.id + '" style="top:' + y(s.a) + 'px;height:' + Math.max(18, y(s.b) - y(s.a)) + 'px;animation-delay:' + (i * 0.09).toFixed(2) + 's"><b>' + h(t.t) + '</b><small>' + hm(s.a) + ' to ' + hm(s.b) + (t.due ? ' · due ' + t.due : '') + '</small></div>'; }).join('');
      var nowL = n >= DAY0 && n <= DAY1 ? '<div class="dy-now" style="top:' + y(n) + 'px"><span>' + hm(n) + '</span></div>' : '';
      function tRow(t) { var s = slotOf(t.id); return '<div class="dy-t p-' + t.pr + '" draggable="true" data-dtask="' + t.id + '"><button class="dy-ck" data-act="dyDone" data-id="' + t.id + '" aria-label="Done: ' + h(t.t) + '"></button><span class="dy-tb" role="button" tabindex="0" data-act="dyOpen" data-id="' + t.id + '" title="Open to change it, or drag it onto the day"><b>' + h(t.t) + '</b><small>' + t.min + ' min · ' + PRN[t.pr] + (t.due ? ' · due ' + t.due : '') + (s ? ' · ' + hm(s.a) : '') + '</small>' + (t.notes ? '<small class="dy-nt">' + ic('pencil') + h(t.notes) + '</small>' : '') + (t.sys ? '<em>' + ic('sparkles') + 'From the system: ' + h(t.sys) + '</em>' : '') + '</span>' + (t.act ? '<button class="btn sm" data-act="' + t.act[0] + '" ' + (t.act[0] === 'go' ? 'data-v' : 'data-id') + '="' + h(t.act[1]) + '">Open</button>' : '') + '</div>'; }
      var sum = d.plan ? '<div class="dy-sum">' + ic('sparkles') + '<span><b>Your day: ' + d.meet.length + ' meeting' + (d.meet.length === 1 ? '' : 's') + ', ' + planned.length + ' task' + (planned.length === 1 ? '' : 's') + ', done by ' + hm(endM) + '.</b>' + (unplanned.length ? ' ' + unplanned.length + ' won\'t fit today and ' + (unplanned.length === 1 ? 'is' : 'are') + ' moved to tomorrow.' : ' Everything fits.') + (ob ? ' Planned from ' + h(ob.until) + ', when you\'re back.' : '') + ' Drag any task to move it.</span></div>' : '';
      var cal = [['google', 'Google Calendar'], ['ms', 'Outlook / Microsoft 365'], ['apple', 'Apple iCloud']].map(function (c) { var on = d.cal[c[0]]; return '<button class="dy-cal' + (on ? ' on' : '') + '" data-act="dyCal" data-v="' + c[0] + '">' + (on ? ic('check') : ic('link')) + '<span>' + c[1] + '<small>' + (on ? 'Connected' : 'Connect') + '</small></span></button>'; }).join('');
      return '<div class="dy-hd"><div><small class="dy-date">' + h(CS.dayDate(0).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' })) + '</small><h2>This is your day, ' + h(window.ECOSTAFF ? window.ECOSTAFF.first() : 'Ben') + '</h2></div><div class="dy-acts"><button class="btn" data-act="dyAdd">' + ic('plus') + 'Add a task</button><button class="btn pri lg" data-act="dyPlan">' + ic('sparkles') + 'Suggest a plan</button></div></div>' +
        (ob ? '<div class="dy-oo">' + ic('mobile') + '<span>You\'re out (' + h(ob.why) + ') until ' + h(ob.until) + '. Your plan starts when you\'re back, and anything urgent comes to your phone.</span></div>' : '') + sum +
        '<div class="dy-grid"><section class="card dy-tl"><p class="dy-calnote">' + ic('calendar') + 'Links to your Google Calendar, Microsoft Outlook or Apple iCloud calendar. Meetings show here, and the plan goes back to it. Drag a task to move it.</p><div class="dy-cals">' + cal + '</div><div class="dy-scroll" data-keep="dyScroll"><div class="dy-day" style="height:' + y(DAY1) + 'px">' + grid + slots + meets + outB + tb + nowL + '</div></div></section>' +
        '<section class="card dy-list"><div class="hd"><h2>' + ic('list') + (d.plan ? 'Not fitted yet' : 'To fit in today') + '</h2><span class="tag">' + unplanned.length + '</span></div>' + (unplanned.length ? unplanned.map(tRow).join('') : '<div class="empty">' + ic('circle-check') + 'Everything has a slot.</div>') +
        (planned.length ? '<div class="hd sub"><h2>' + ic('calendar') + 'Planned</h2><span class="tag ok">' + planned.length + '</span></div>' + planned.slice().sort(function (a, b) { return slotOf(a.id).a - slotOf(b.id).a; }).map(tRow).join('') : '') + '</section></div>';
    };
    A.dyPlan = function () { plan(); ui.dyFresh = true; UI.render(); var p = D().plan; toast('Planned ' + p.slots.length + ' tasks round your meetings', 'sparkles'); };
    A.dyDone = function (el) { D().done[el.dataset.id] = true; CS.save(); UI.render(); toast('Done', 'check'); };
    A.dyCal = function (el) {
      var d = D(), k = el.dataset.v; if (d.cal[k]) { toast('Already connected. Your meetings come straight in.', 'check'); return; }
      el.innerHTML = '<span class="wf-spin sm"></span><span>Connecting</span>';
      setTimeout(function () { d.cal[k] = true; CS.save(); UI.render(); toast({ ms: 'Outlook', apple: 'Apple iCloud', google: 'Google' }[k] + ' calendar connected. Meetings appear on your day.', 'calendar'); }, 900);
    };
    A.dyAdd = function () {
      document.getElementById('layer').innerHTML = '<div class="scrim" data-act="close"></div><div class="modal" role="dialog" aria-label="Add a task"><div class="mhd"><h2>' + ic('plus') + 'Add a task</h2><button class="iconbtn" data-act="close" aria-label="Close">' + ic('x') + '</button></div><div class="mbd">' +
        '<div class="field"><label for="dyT">What</label><input id="dyT" placeholder="Ring Kate at Thornfield about January"></div>' +
        '<div class="field"><label>Time it needs</label><div class="chips">' + [10, 15, 30, 45, 60, 90].map(function (m, i) { return '<button class="pk' + (i === 2 ? ' on' : '') + '" data-act="dyMin" data-v="' + m + '">' + m + ' min</button>'; }).join('') + '</div></div>' +
        '<div class="field"><label>Priority</label><div class="chips">' + ['high', 'med', 'low'].map(function (p, i) { return '<button class="pk' + (i === 1 ? ' on' : '') + '" data-act="dyPr" data-v="' + p + '">' + PRN[p] + '</button>'; }).join('') + '</div></div>' +
        '<div class="field"><label for="dyDue">Deadline today (optional)</label><input id="dyDue" type="time" style="max-width:160px"></div>' +
        '</div><div class="mft"><button class="btn" data-act="close">Cancel</button><button class="btn pri" data-act="dySave">' + ic('check') + 'Add it</button></div></div>';
      ui.dyMin = 30; ui.dyPr = 'med'; setTimeout(function () { var i = document.getElementById('dyT'); if (i) i.focus(); }, 40);
    };
    A.dyMin = function (el) { ui.dyMin = +el.dataset.v; [].forEach.call(document.querySelectorAll('[data-act="dyMin"]'), function (b) { b.classList.toggle('on', b === el); }); };
    A.dyPr = function (el) { ui.dyPr = el.dataset.v; [].forEach.call(document.querySelectorAll('[data-act="dyPr"]'), function (b) { b.classList.toggle('on', b === el); }); };
    A.dySave = function () {
      var t = (document.getElementById('dyT').value || '').trim(), due = document.getElementById('dyDue').value || ''; if (!t) { toast('Say what the task is', 'alert'); return; }
      D().tasks.push({ id: 'k' + Date.now().toString(36), t: t, min: ui.dyMin || 30, pr: ui.dyPr || 'med', due: due });
      CS.save(); A.close(); UI.render(); toast('Added. Press Suggest a plan to fit it in.', 'check');
    };
    /* drag a task to a new time */
    var dragId = null;
    document.addEventListener('dragstart', function (e) { var b = e.target.closest && e.target.closest('.dy-b.task'); if (!b) return; dragId = b.dataset.task; try { e.dataTransfer.setData('text/plain', dragId); e.dataTransfer.effectAllowed = 'move'; } catch (er) {} b.classList.add('dragging'); });
    document.addEventListener('dragend', function () { dragId = null; [].forEach.call(document.querySelectorAll('.dy-slot.over,.dy-b.dragging'), function (x) { x.classList.remove('over'); x.classList.remove('dragging'); }); });
    document.addEventListener('dragover', function (e) { var s = e.target.closest && e.target.closest('.dy-day'); if (!s || !dragId) return; e.preventDefault(); });
    document.addEventListener('drop', function (e) {
      var day = e.target.closest && e.target.closest('.dy-day'); if (!day || !dragId) return; e.preventDefault();
      var r = day.getBoundingClientRect(), m = DAY0 + Math.round((e.clientY - r.top) / PX / 15) * 15;
      moveTo(dragId, m); dragId = null;
    });
    function moveTo(id, m) {
      var d = D(), t = allTasks().filter(function (x) { return x.id === id; })[0]; if (!t) return false;
      m = Math.max(DAY0, Math.min(DAY1 - t.min, m));
      var clash = d.meet.filter(function (x) { return m < mm(x.b) && m + t.min > mm(x.a); })[0];
      if (clash) { toast('That clashes with ' + h(clash.t) + '. Drop it in a gap.', 'alert'); return false; }
      d.moved[id] = m; CS.save(); UI.render(); toast(h(t.t) + ' moved to ' + hm(m), 'calendar'); return true;
    }
    if (window.MutationObserver) new MutationObserver(function () { if (ui.view !== 'day') return; var sc = document.querySelector('.dy-scroll'); if (sc && !sc.dataset.set) { sc.dataset.set = '1'; if (!sc.scrollTop) sc.scrollTop = Math.max(0, y(nowM() - 75)); } }).observe(document.getElementById('view'), { childList: true });
    /* a task opens: change anything, add notes, change the time it needs, or put it at a time */
    A.dyOpen = function (el) {
      var t = allTasks().filter(function (x) { return x.id === el.dataset.id; })[0]; if (!t) return; var s = slotOf(t.id);
      ui.dyEd = { id: t.id, min: t.min, pr: t.pr };
      document.getElementById('layer').innerHTML = '<div class="scrim" data-act="close"></div><div class="modal" role="dialog" aria-label="Task"><div class="mhd"><h2>' + ic('list') + 'Task</h2><button class="iconbtn" data-act="close" aria-label="Close">' + ic('x') + '</button></div><div class="mbd">' +
        '<div class="field"><label for="dyT">What</label><input id="dyT" value="' + h(t.t) + '"></div>' +
        '<div class="field"><label for="dyN">Notes</label><textarea id="dyN" rows="3" placeholder="Anything to remember">' + h(t.notes || '') + '</textarea></div>' +
        '<div class="field"><label>Time it needs</label><div class="chips">' + [10, 15, 30, 45, 60, 90].map(function (m) { return '<button class="pk' + (m === t.min ? ' on' : '') + '" data-act="dyMin" data-v="' + m + '">' + m + ' min</button>'; }).join('') + '<input id="dyMx" inputmode="numeric" class="dy-mx" placeholder="Other" value="' + ([10, 15, 30, 45, 60, 90].indexOf(t.min) < 0 ? t.min : '') + '" aria-label="Minutes"></div></div>' +
        '<div class="field"><label>Priority</label><div class="chips">' + ['high', 'med', 'low'].map(function (p) { return '<button class="pk' + (p === t.pr ? ' on' : '') + '" data-act="dyPr" data-v="' + p + '">' + PRN[p] + '</button>'; }).join('') + '</div></div>' +
        '<div class="row" style="gap:12px;flex-wrap:wrap"><div class="field"><label for="dyDue">Deadline</label><input id="dyDue" type="time" value="' + h(t.due || '') + '" style="max-width:150px"></div><div class="field"><label for="dyAt">Put it at</label><input id="dyAt" type="time" value="' + (s ? hm(s.a) : '') + '" style="max-width:150px"></div></div>' +
        (t.sys ? '<small class="muted">' + ic('sparkles') + 'Raised by the system: ' + h(t.sys) + '</small>' : '') +
        '</div><div class="mft"><button class="btn" data-act="dyDone" data-id="' + t.id + '">' + ic('check') + 'Done</button><span class="sp"></span><button class="btn" data-act="close">Cancel</button><button class="btn pri" data-act="dyEdSave">' + ic('check') + 'Save</button></div></div>';
      ui.dyMin = t.min; ui.dyPr = t.pr;
    };
    A.dyEdSave = function () {
      var e = ui.dyEd; if (!e) return; var d = D(), t0 = d.tasks.filter(function (x) { return x.id === e.id; })[0];
      var t = (document.getElementById('dyT').value || '').trim(), notes = (document.getElementById('dyN').value || '').trim(), mx = parseInt(document.getElementById('dyMx').value, 10), due = document.getElementById('dyDue').value || '', at = document.getElementById('dyAt').value || '';
      if (!t) { toast('Say what the task is', 'alert'); return; }
      var ch = { t: t, notes: notes, min: mx > 0 ? Math.min(480, mx) : (ui.dyMin || e.min), pr: ui.dyPr || e.pr, due: due };
      if (t0) Object.assign(t0, ch); else { d.edit = d.edit || {}; d.edit[e.id] = ch; }
      ui.dyEd = null; CS.save(); A.close();
      if (at) { if (!moveTo(e.id, mm(at))) UI.render(); } else UI.render();
      toast('Saved', 'check');
    };
    document.addEventListener('click', function (e) { var b = e.target.closest && e.target.closest('.dy-b.task'); if (!b || e.target.closest('button')) return; A.dyOpen({ dataset: { id: b.dataset.task } }); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Enter' && e.target.dataset && e.target.dataset.act === 'dyOpen') { e.preventDefault(); A.dyOpen(e.target); } });
    /* drag a task from the list onto the day */
    var listDrag = null;
    document.addEventListener('dragstart', function (e) { var r = e.target.closest && e.target.closest('.dy-t[data-dtask]'); if (!r) return; listDrag = r.dataset.dtask; try { e.dataTransfer.setData('text/plain', listDrag); e.dataTransfer.effectAllowed = 'move'; } catch (er) {} r.classList.add('dragging'); });
    document.addEventListener('dragend', function () { listDrag = null; [].forEach.call(document.querySelectorAll('.dy-t.dragging'), function (x) { x.classList.remove('dragging'); }); });
    document.addEventListener('dragover', function (e) { if (listDrag && e.target.closest && e.target.closest('.dy-day')) e.preventDefault(); });
    document.addEventListener('drop', function (e) { var day = e.target.closest && e.target.closest('.dy-day'); if (!day || !listDrag) return; e.preventDefault(); var r = day.getBoundingClientRect(), m = DAY0 + Math.round((e.clientY - r.top) / PX / 15) * 15, id = listDrag; listDrag = null; moveTo(id, m); });
    window.ECODAY = { state: D, plan: plan, tasks: allTasks, slotOf: slotOf, moveTo: moveTo };
    function addRuns(tries) {
      var G = window.ECOG; if (!(G && G.RUN)) { if ((tries || 0) < 60) setTimeout(function () { addRuns((tries || 0) + 1); }, 100); return; }
      G.RUN.ecoDay = function () { try { A.close(); } catch (e) {} var d = D(); d.plan = null; d.moved = {}; CS.save(); A.go({ dataset: { v: 'day' } }); };
      G.RUN.ecoDayPlan = function () { G.RUN.ecoDay(); setTimeout(A.dyPlan, 200); };
      G.acts = Object.keys(G.RUN);
    }
    addRuns(0);
    setInterval(function () { if (ui.view === 'day' && !document.getElementById('layer').innerHTML && !dragId) { var l = document.querySelector('.dy-now'); if (l) { var n = nowM(); l.style.top = y(n) + 'px'; l.querySelector('span').textContent = hm(n); } } }, 30000);
  }
  start(0);
})();
