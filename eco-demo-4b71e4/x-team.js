/* Team pieces from Jack's screen by screen notes (6 Dec). Loaded after x-roles.js.
   - Team messages: staff message each other about a job or a customer; whoever is online gets a ping.
   - Tyler's Orders: jobs go orange when the partner hasn't confirmed in time, the customer hasn't been told, or a collection runs past the partner's own promise. Dismiss when sorted by phone.
   - Tyler adds a supplier with their documents, then asks Ben to approve. He can never make it final.
   - Duty of care: what's expiring at the top, a new note layout to check, missing transfer notes asked for by email, the reply's zip read and filed to each job.
   - Waste and carbon: Tyler requests a customer's report with a reason, Ben approves, Tyler sends it.
   Sample data. Nobody is really messaged in the demo. */
(function () {
  function start(tries) {
    var UI = window.ECOUI, CS = window.CS;
    if (!(UI && UI.V && UI.A && CS && CS.S && window.ECOROLES && window.ECOMD && window.ECOCOVER && window.ECOV3 && window.ECOSTAFF)) { if ((tries || 0) < 240) setTimeout(function () { start((tries || 0) + 1); }, 60); return; }
    if (window.ECOCHAT) return;
    var A = UI.A, ui = UI.ui, RL = window.ECOROLES, V3 = window.ECOV3, ic = window.ic || function () { return ''; };
    function h(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
    function toast(t, i) { var b = document.getElementById('toasts'); if (!b) return; var el = document.createElement('div'); el.className = 'toast'; el.innerHTML = ic(i || 'circle-check') + '<span>' + t + '</span>'; b.appendChild(el); setTimeout(function () { el.remove(); }, 4800); }
    function layer(title, body, foot, icon, cls) { document.getElementById('layer').innerHTML = '<div class="scrim" data-act="close"></div><div class="modal' + (cls ? ' ' + cls : '') + '" role="dialog" aria-label="' + h(title) + '"><div class="mhd"><h2>' + ic(icon || 'alert') + h(title) + '</h2><button class="iconbtn" data-act="close" aria-label="Close">' + ic('x') + '</button></div><div class="mbd">' + body + '</div>' + (foot ? '<div class="mft">' + foot + '</div>' : '') + '</div>'; }
    function me() { return window.ECOSTAFF.as(); }
    function T() { var s = CS.S.team2; if (!s) { s = CS.S.team2 = seed(); CS.save(); } return s; }
    function dShort(off) { return CS.dayDate(off).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' }); }
    function hhmm(t) { var d = new Date(t); return ('0' + d.getHours()).slice(-2) + ':' + ('0' + d.getMinutes()).slice(-2); }
    function ago(t) { var m = Math.round((Date.now() - t) / 60000); return m < 1 ? 'just now' : m < 60 ? m + ' min ago' : m < 1440 ? Math.round(m / 60) + ' h ago' : 'yesterday'; }

    /* ---------- who is who ---------- */
    var PEOPLE = [['ben', 'Ben', 'Managing Director'], ['tyler', 'Tyler', 'Account manager'], ['sam', 'Sam', 'Account manager'], ['ellie', 'Ellie', 'Office admin'], ['nicola', 'Nicola', 'Finance']];
    function nm(id) { var p = PEOPLE.filter(function (x) { return x[0] === id; })[0]; return p ? p[1] : id === 'all' ? 'Everyone' : id; }
    function status(id) {
      var team = (window.ECOCOVER.state().team || []), t = team.filter(function (x) { return x.id === (id === 'nicola' ? 'jess' : id); })[0];
      var st = t ? t.st : 'in'; return st === 'in' ? ['on', 'Online'] : st === 'call' ? ['call', 'On a call'] : ['off', 'Out'];
    }

    function seed() {
      var n = Date.now(), M = 60000;
      return {
        msgs: [
          { id: 'm1', from: 'ben', to: 'tyler', at: n - 20 * 60 * M, txt: 'Good work getting Ledsham\'s Kippax phase sorted this week.', seen: { tyler: 1 } },
          { id: 'm2', from: 'tyler', to: 'nicola', at: n - 70 * M, job: 'ECO-29030', txt: 'A fridge and two tyres came back in the Ledsham skip. Can you add them to their invoice?', seen: { nicola: 1 } },
          { id: 'm3', from: 'nicola', to: 'tyler', at: n - 64 * M, job: 'ECO-29030', txt: 'Done, on their next invoice with the PO.', seen: { tyler: 1 } },
          { id: 'm4', from: 'ellie', to: 'tyler', at: n - 42 * M, cust: 'c1', txt: 'Whitlow\'s QS wants every November transfer note for Callands. Are they all in?', seen: {} },
          { id: 'm5', from: 'ellie', to: 'all', at: n - 25 * M, txt: 'Heads up, Mersey Valley are a lorry short this afternoon. Anything urgent in WA, give me a shout.', seen: {} },
          { id: 'm6', from: 'sam', to: 'tyler', at: n - 18 * M, job: 'ECO-29048', txt: 'Northway rang about ECO-29048. Is Thursday morning still right for Whitlow\'s grab?', seen: {} }
        ],
        newSups: [], wtn: {}, tpl: {}, wc: [], dismissed: {}, askEvery: 'off'
      };
    }
    function conv(id) { var m = me(); return T().msgs.filter(function (x) { return id === 'all' ? x.to === 'all' : (x.from === m && x.to === id) || (x.from === id && x.to === m); }); }
    function unread(id) { var m = me(); return conv(id).filter(function (x) { return x.from !== m && !(x.seen || {})[m]; }).length; }
    function unreadAll() { return PEOPLE.filter(function (p) { return p[0] !== me(); }).map(function (p) { return unread(p[0]); }).reduce(function (a, b) { return a + b; }, 0) + unread('all'); }
    function others() { return PEOPLE.filter(function (p) { return p[0] !== me(); }); }
    function aboutTag(x) {
      if (x.job) return '<button class="tc-ab" data-act="openJob" data-id="' + h(x.job) + '">' + ic('truck') + h(x.job) + '</button>';
      if (x.cust) { var c = CS.cust(x.cust); return c ? '<button class="tc-ab" data-act="openCust" data-id="' + h(x.cust) + '">' + ic('user') + h(c.name) + '</button>' : ''; }
      return '';
    }

    /* the top bar button, with the unread count */
    function badge() {
      var top = document.querySelector('header.top'); if (!top) return;
      var b = document.getElementById('rlChatBtn');
      if (!b) { var a = document.getElementById('asstBtn'); if (!a) return; a.insertAdjacentHTML('beforebegin', '<button class="btn tcbtn" id="rlChatBtn" data-act="tcOpen" title="Team messages" aria-label="Team messages">' + ic('users') + '<span class="hide-sm">Team</span><span class="cnt"></span></button>'); b = document.getElementById('rlChatBtn'); }
      var n = unreadAll(), c = b.querySelector('.cnt'); c.textContent = n ? String(n) : ''; c.style.display = n ? '' : 'none';
    }

    function card(full) {
      var m = me(), list = others().concat([['all', 'Everyone', 'The whole team']]).map(function (p) { var c = conv(p[0]); return { p: p, last: c[c.length - 1], un: unread(p[0]) }; })
        .filter(function (x) { return x.last; }).sort(function (a, b) { return b.last.at - a.last.at; }).slice(0, full ? 5 : 3);
      var who = full ? '<div class="tc-on">' + others().map(function (p) { var s = status(p[0]); return '<button class="tc-p" data-act="tcOpen" data-v="' + p[0] + '"><i class="tc-dot ' + s[0] + '"></i><b>' + h(p[1]) + '</b><small>' + h(s[1]) + '</small></button>'; }).join('') + '</div>' : '';
      return '<section class="card tc-card"><div class="hd"><h2>' + ic('message') + 'Team messages</h2><button class="btn sm" data-act="tcOpen">' + ic('send') + 'Message the team</button></div>' + who +
        (list.length ? list.map(function (x) {
          return '<button class="tc-row" data-act="tcOpen" data-v="' + x.p[0] + '"><span class="tc-av">' + h(x.p[1].charAt(0)) + '</span><span class="tc-rb"><b>' + h(x.p[1]) + (x.un ? ' <i class="tag brand">' + x.un + ' new</i>' : '') + '</b><small>' + h((x.last.from === m ? 'You: ' : x.p[0] === 'all' ? nm(x.last.from) + ': ' : '') + x.last.txt) + '</small></span><small class="muted">' + ago(x.last.at) + '</small></button>';
        }).join('') : '<p class="muted">No messages yet.</p>') + '</section>';
    }

    function paneHtml() {
      var id = ui.tcWho, c = conv(id), m = me(), s = id === 'all' ? ['on', others().filter(function (p) { return status(p[0])[0] === 'on'; }).length + ' online'] : status(id);
      var opts = '<option value="">Not about anything in particular</option>' + aboutOpts();
      return '<div class="tc-ph"><b>' + h(nm(id)) + '</b><small><i class="tc-dot ' + s[0] + '"></i>' + h(s[1]) + '</small></div><div class="tc-msgs" id="tcMsgs">' +
        (c.length ? c.map(function (x) { return '<div class="tc-m ' + (x.from === m ? 'out' : 'in') + '"><small>' + h(x.from === m ? 'You' : nm(x.from)) + ' · ' + hhmm(x.at) + '</small><p>' + h(x.txt) + '</p>' + aboutTag(x) + '</div>'; }).join('') : '<p class="muted" style="margin:auto">Say hello to ' + h(nm(id)) + '.</p>') + '</div>' +
        '<div class="tc-cmp"><select id="tcAbout" aria-label="What it is about">' + opts + '</select><div class="row"><textarea id="tcTxt" rows="2" placeholder="Message ' + h(nm(id)) + '"></textarea><button class="btn pri" data-act="tcSend">' + ic('send') + 'Send</button></div></div>';
    }
    function aboutOpts() {
      var r = me(), jobs = CS.S.jobs.filter(function (j) { return j.day >= -3 && (r !== 'tyler' || RL.jobMine(j)); }).slice(0, 14);
      var cs = (r === 'tyler' ? RL.myCust() : CS.S.customers.map(function (c) { return c.id; })).map(CS.cust).filter(Boolean);
      return '<optgroup label="A job">' + jobs.map(function (j) { return '<option value="j:' + j.id + '"' + (ui.tcAbout === j.id ? ' selected' : '') + '>' + h(j.id + ', ' + CS.cust(j.cust).name + ', ' + CS.jobDesc(j)) + '</option>'; }).join('') + '</optgroup>' +
        '<optgroup label="A customer">' + cs.map(function (c) { return '<option value="c:' + c.id + '">' + h(c.name) + '</option>'; }).join('') + '</optgroup>';
    }
    function markSeen(id) { var m = me(), ch = false; conv(id).forEach(function (x) { x.seen = x.seen || {}; if (x.from !== m && !x.seen[m]) { x.seen[m] = 1; ch = true; } }); if (ch) CS.save(); }
    function drawChat() {
      var L = document.querySelector('#layer .tc-modal'); if (!L) return;
      markSeen(ui.tcWho);
      L.querySelector('.tc-list').innerHTML = others().concat([['all', 'Everyone', 'The whole team']]).map(function (p) {
        var s = p[0] === 'all' ? ['on', ''] : status(p[0]), u = unread(p[0]);
        return '<button class="tc-p' + (ui.tcWho === p[0] ? ' on' : '') + '" data-act="tcWho" data-v="' + p[0] + '">' + (p[0] === 'all' ? ic('users') : '<i class="tc-dot ' + s[0] + '"></i>') + '<b>' + h(p[1]) + '</b><small>' + h(p[0] === 'all' ? 'The whole team' : s[1]) + '</small>' + (u ? '<i class="tag brand">' + u + '</i>' : '') + '</button>';
      }).join('');
      L.querySelector('.tc-pane').innerHTML = paneHtml();
      var ms = document.getElementById('tcMsgs'); if (ms) ms.scrollTop = ms.scrollHeight;
      badge();
    }
    A.tcOpen = function (el) {
      var d = (el && el.dataset) || {};
      ui.tcAbout = d.job || '';
      var first = others().map(function (p) { return p[0]; }).concat(['all']).filter(function (id) { return unread(id); })[0];
      ui.tcWho = d.v || (d.job ? (me() === 'tyler' ? 'nicola' : 'tyler') : first || ui.tcWho || (me() === 'tyler' ? 'sam' : 'tyler'));
      layer('Team messages', '<div class="tc-wrap"><div class="tc-list"></div><div class="tc-pane"></div></div><small class="muted">Inside the system, so every message stays with the job or customer it is about. Works alongside Teams if you use it.</small>', '', 'message', 'tc-modal wide');
      drawChat();
      setTimeout(function () { var t = document.getElementById('tcTxt'); if (t) t.focus(); }, 60);
    };
    A.tcWho = function (el) { ui.tcWho = el.dataset.v; drawChat(); var t = document.getElementById('tcTxt'); if (t) t.focus(); };
    A.tcSend = function () {
      var t = document.getElementById('tcTxt'), txt = (t && t.value || '').trim(); if (!txt) { toast('Write the message first.', 'alert'); if (t) t.focus(); return; }
      var ab = (document.getElementById('tcAbout') || {}).value || '', to = ui.tcWho, msg = { id: 'm' + Date.now().toString(36), from: me(), to: to, at: Date.now(), txt: txt, seen: {} };
      if (ab.indexOf('j:') === 0) msg.job = ab.slice(2); else if (ab.indexOf('c:') === 0) msg.cust = ab.slice(2);
      T().msgs.push(msg); CS.save(); ui.tcAbout = ''; drawChat();
      if (to === 'all') { var on = others().filter(function (p) { return status(p[0])[0] === 'on'; }).length; toast('Sent to everyone. ' + on + ' online have had a ping.', 'bell'); return; }
      var s = status(to);
      toast(s[0] === 'on' ? h(nm(to)) + ' is online and has had a ping.' : s[0] === 'call' ? h(nm(to)) + ' is on a call. It pings when they are off.' : h(nm(to)) + ' is out. It is waiting for them when they are back.', s[0] === 'on' ? 'bell' : 'clock');
      if (s[0] === 'on') setTimeout(function () {
        T().msgs.push({ id: 'm' + Date.now().toString(36), from: to, to: me(), at: Date.now(), txt: msg.job ? 'Seen it, I\'ll sort ' + msg.job + '.' : 'Got it, thanks.', job: msg.job, cust: msg.cust, seen: {} });
        CS.save(); if (document.querySelector('#layer .tc-modal') && ui.tcWho === to) drawChat(); else { badge(); toast(h(nm(to)) + ' replied.', 'message'); }
      }, 4500);
    };
    document.addEventListener('keydown', function (e) { if (e.key === 'Enter' && !e.shiftKey && e.target && e.target.id === 'tcTxt') { e.preventDefault(); A.tcSend(); } });
    /* on every order drawer: message the team about this job */
    var oj0 = A.openJob;
    A.openJob = function (el) {
      var out = oj0.apply(this, arguments);
      try { var id = el.dataset.id, d = document.querySelector('#layer .drawer'); if (d && !d.querySelector('[data-act="tcOpen"]')) { var b = '<button class="btn" data-act="tcOpen" data-job="' + h(id) + '">' + ic('message') + 'Message the team about this</button>', f = d.querySelector('.dft'); if (f) f.insertAdjacentHTML('afterbegin', b); else { var bd = d.querySelector('.dbd'); if (bd) bd.insertAdjacentHTML('beforeend', '<div class="rv-send">' + b + '</div>'); } } } catch (e) {}
      return out;
    };

    /* ---------- Tyler's Orders: what needs chasing, in orange ---------- */
    var UNTOLD = ['ECO-29061'], COLASK = { 'ECO-29022': -6 };
    function workDays(fromOff) { var n = 0; for (var o = fromOff + 1; o <= 0; o++) { var d = CS.dayDate(o).getDay(); if (d !== 0 && d !== 6) n++; } return n; }
    function flags() {
      var set = CS.S.settings || {}, lim = set.chaseMins || 30, out = [], dis = T().dismissed;
      CS.S.jobs.forEach(function (j) {
        if (!RL.jobMine(j) || dis[j.id] || (CS.S.seedJobs || []).indexOf(j.id) >= 0) return;   /* only jobs booked today, nothing pre-loaded (Jack, 7 Dec) */
        var su = CS.sup(j.sup), c = CS.cust(j.cust);
        if (j.status === 'booked' && (j.bookedMins || 0) >= lim) out.push({ j: j, t: su.name + ' hasn\'t confirmed ' + j.id, s: 'Sent ' + j.bookedMins + ' minutes ago, over your ' + lim + ' minute limit. ' + c.name + ', ' + CS.jobDesc(j) + ', ' + dShort(j.day) + '.', k: 'sup' });
        if (UNTOLD.indexOf(j.id) >= 0 && j.status === 'confirmed') out.push({ j: j, t: c.first + ' not told ' + j.id + ' is confirmed', s: su.name + ' confirmed it. ' + c.name + ' hasn\'t had the message yet, ' + CS.jobDesc(j) + ', ' + dShort(j.day) + '.', k: 'cust' });
        if (j.status === 'collection' && COLASK[j.id] != null) { var w = workDays(COLASK[j.id]); out.push({ j: j, t: 'Collection on ' + j.id + ': ' + w + ' working days', s: 'It has been ' + w + ' working days since this collection was booked (' + su.name + ' says ' + (j.eta || '3 to 5') + '). Has it been done? Call or email ' + su.contact + '.', k: 'col' }); }
      });
      return out;
    }
    function flagCard() {
      var F = flags();
      return '<section class="card tf-card"><div class="hd"><h2>' + ic('clock') + 'Your jobs to chase</h2><span class="muted">' + (F.length ? (ui.tfShown != null && ui.tfShown !== F.length ? F.length + ' to chase, ' + ui.tfShown + ' of them on this week' : F.length + ' in orange on the calendar') : 'All green') + '</span></div>' +
        (F.length ? F.map(function (f) {
          var su = CS.sup(f.j.sup);
          return '<div class="tf-r"><span class="tag amber">' + ic(f.k === 'cust' ? 'message' : f.k === 'col' ? 'truck' : 'clock') + '</span><span class="tf-b"><b>' + h(f.t) + '</b><small>' + h(f.s) + '</small></span><span class="tf-a">' +
            (f.k === 'cust' ? '<button class="btn sm" data-act="tfTell" data-id="' + f.j.id + '">' + ic('whatsapp') + 'Tell ' + h(CS.cust(f.j.cust).first) + '</button>' : '<button class="btn sm" data-act="tfRing" data-id="' + f.j.id + '">' + ic('phone') + 'Call ' + h(su.contact) + '</button><button class="btn sm" data-act="tfMail" data-id="' + f.j.id + '" data-k="' + f.k + '">' + ic('mail') + 'Email</button>') +
            '<button class="btn sm ghost" data-act="tfDis" data-id="' + f.j.id + '" title="Sorted it by phone">Dismiss</button></span></div>';
        }).join('') : '<p class="muted">' + ic('circle-check') + 'Every partner has confirmed and every customer has been told.</p>') + '</section>';
    }
    A.tfDis = function (el) { T().dismissed[el.dataset.id] = { at: Date.now(), who: me() }; var jj = CS.job(el.dataset.id); if (jj && jj.log) CS.jobLog(jj, 'Dismissed by ' + window.ECOSTAFF.first() + ': sorted by phone'); CS.save(); UI.render(); toast(h(el.dataset.id) + ' back to green. Logged as sorted by phone.', 'check'); };
    A.tfRing = function (el) { var j = CS.job(el.dataset.id), su = CS.sup(j.sup); layer('Call ' + su.contact, '<div class="rl-ring"><b class="rl-num">' + h(su.phone || su.office || '') + '</b><span>' + h(su.contact) + ', ' + h(su.name) + '</span><small>' + h(j.id + ', ' + CS.jobDesc(j) + ', ' + CS.cust(j.cust).name) + '</small></div><small class="muted">Rings from your phone or the office phone in the live system. When it\'s sorted, press Dismiss.</small>', '<button class="btn" data-act="close">Close</button><button class="btn pri" data-act="tfDis" data-id="' + j.id + '">' + ic('check') + 'Sorted, dismiss it</button>', 'phone'); };
    A.tfMail = function (el) {
      var j = CS.job(el.dataset.id), su = CS.sup(j.sup), c = CS.cust(j.cust), s = CS.jobSite(j);
      var body = el.dataset.k === 'col' ? 'Hi ' + su.contact + ',\n\nCan you confirm the collection on ' + j.id + ' at ' + s.name + ', ' + s.pc + ' has been done? It was booked ' + workDays(COLASK[j.id] || -4) + ' working days ago.\n\nThanks,\nTyler, Eco-Cycle' : 'Hi ' + su.contact + ',\n\nCan you confirm ' + j.id + ', ' + CS.jobDesc(j) + ' at ' + s.name + ', ' + s.pc + ' for ' + dShort(j.day) + '?\n\nThanks,\nTyler, Eco-Cycle';
      ui.tfMail = j.id;
      layer('Email ' + su.name, '<div class="field"><label for="tfTxt">To ' + h(su.contact) + ', ' + h(su.name) + '</label><textarea id="tfTxt" rows="8">' + h(body) + '</textarea></div><small class="muted">Their reply lands in your inbox against ' + h(j.id) + '.</small>', '<button class="btn" data-act="close">Cancel</button><button class="btn pri" data-act="tfMailGo">' + ic('send') + 'Send</button>', 'mail');
    };
    A.tfMailGo = function () { var j = CS.job(ui.tfMail); A.close(); if (j.log) CS.jobLog(j, 'Partner emailed by ' + window.ECOSTAFF.first()); CS.save(); toast('Sent to ' + h(CS.sup(j.sup).name) + '. It stays orange until they answer, or you dismiss it.', 'send'); };
    A.tfTell = function (el) {
      var j = CS.job(el.dataset.id), c = CS.cust(j.cust), s = CS.jobSite(j);
      A.msgParty({ dataset: { type: 'customer', id: c.id, ch: 'wa' } });
      var txt = 'Hi ' + c.first + ', ' + j.id + ' is confirmed: ' + CS.jobDesc(j) + ' at ' + s.name + ', ' + dShort(j.day) + '. Tyler, Eco-Cycle';
      setTimeout(function () { var b = document.getElementById('compose'); if (b) { b.value = txt; b.dispatchEvent(new Event('input', { bubbles: true })); b.focus(); } }, 120);
      T().dismissed[j.id] = { at: Date.now(), who: me(), why: 'told' }; CS.save();
    };
    var ord0 = UI.V.orders;
    UI.V.orders = function () {
      if (me() === 'tyler' && !ui.tyWeek) { ui.tyWeek = 1; ui.diary = ui.diary || { mode: 'month', off: 0, q: '', cust: '', sup: '', svc: '', status: '', paid: '', more: 1 }; ui.diary.mode = 'week'; ui.diary.off = 0; ui.diary.from = null; }
      var out = ord0.apply(this, arguments); if (me() !== 'tyler') return out;
      out = out.replace(/<p class="dsum">[\s\S]*?<\/p>/, '');
      if (ui.tyAll !== true) try {
        var mc = RL.myCust(), mine = {}; V3.all().forEach(function (o) { if (mc.indexOf(o.cust) >= 0) mine[o.id] = 1; }); CS.S.jobs.forEach(function (j) { if (RL.jobMine(j)) mine[j.id] = 1; });
        var tp = document.createElement('template'); tp.innerHTML = out;
        [].forEach.call(tp.content.querySelectorAll('.wcol'), function (col) {
          [].forEach.call(col.querySelectorAll('.ocard'), function (c) { if (!mine[c.getAttribute('data-id')]) c.remove(); });
          var n = col.querySelectorAll('.ocard').length, sm = col.querySelector('.wh small'); if (sm) sm.textContent = n ? n + ' order' + (n === 1 ? '' : 's') : 'None';
        });
        out = tp.innerHTML;
      } catch (e) {}
      var shown = 0; flags().forEach(function (f) { var parts = out.split('data-id="' + f.j.id + '"'); if (parts.length > 1 && /ocard/.test(parts[0].slice(-200))) shown++; out = parts.join('data-id="' + f.j.id + '" data-or="1"'); });
      ui.tfShown = shown;   /* the card says how many orange cards are on the calendar you are looking at */
      return flagCard() + out;
    };

    /* ---------- suppliers: Tyler adds one with documents, Ben approves ---------- */
    var add0 = A.addSup;
    if (add0) A.addSup = function () {
      var out = add0.apply(this, arguments);
      if (me() !== 'ben') try {
        var mb = document.querySelector('#layer .modal .mbd'), sv = document.getElementById('nsSave');
        if (mb && !document.getElementById('nsDocs')) mb.insertAdjacentHTML('beforeend', '<div class="sec" id="nsDocs"><h3>Their documents</h3></div><div class="grid g2"><div class="field"><label for="nsPermit">Environmental permit number</label><input id="nsPermit" placeholder="EPR/..." autocomplete="off"></div><div class="field"><label for="nsIns">Insurance renews</label><input id="nsIns" type="date"></div></div>' +
          '<div class="ts-docs">' + [['lic', 'Waste carrier licence'], ['ins', 'Insurance certificate'], ['permit', 'Permit'], ['form', 'Their signed account form']].map(function (d) { return '<label class="ts-doc" for="nsDoc_' + d[0] + '"><input type="file" id="nsDoc_' + d[0] + '" data-doc="' + d[1] + '">' + ic('paperclip') + '<span>' + d[1] + '</span><small>Add the file</small></label>'; }).join('') + '</div>' +
          '<p class="note" style="margin-top:10px">' + ic('shield-check') + '<span>Ben approves every new supplier and their papers. Until he does, they can\'t be booked.</span></p>');
        if (sv) { sv.innerHTML = ic('send') + 'Request approval from Ben'; sv.setAttribute('data-act', 'tsAsk'); }
      } catch (e) {}
      return out;
    };
    document.addEventListener('change', function (e) { var t = e.target; if (t && t.dataset && t.dataset.doc && t.files && t.files[0]) { var l = t.closest('.ts-doc'); if (l) { l.classList.add('on'); l.querySelector('small').textContent = t.files[0].name; } } });
    A.tsAsk = function () {
      function v(id) { return String((document.getElementById(id) || {}).value || '').trim(); }
      var n = v('nsName'); if (!n) { toast('Put the company name in.', 'alert'); var f = document.getElementById('nsName'); if (f) f.focus(); return; }
      var svcs = [].map.call(document.querySelectorAll('#nsSvc .pk.on'), function (x) { return x.textContent; });
      var docs = [].filter.call(document.querySelectorAll('[data-doc]'), function (x) { return x.files && x.files[0]; }).map(function (x) { return x.dataset.doc; });
      var areas = v('nsAreas') || '', cb = v('nsCbdu');
      var ns = { id: 'ns' + Date.now().toString(36), name: n, contact: v('nsContact'), svcs: svcs, areas: areas, cbdu: cb, permit: v('nsPermit'), ins: v('nsIns'), docs: docs, by: me(), at: Date.now(), st: 'waiting' };
      T().newSups.unshift(ns);
      var r = { id: 'rv' + Date.now().toString(36), kind: 'New partner to approve', from: me(), at: Date.now(), title: n + (v('nsBase') ? ', ' + v('nsBase') : ''), why: 'Added by ' + window.ECOSTAFF.first() + ' with their papers. ' + (docs.length ? docs.join(', ') + ' attached.' : 'Documents to follow.'), nums: [['Services', svcs.join(', ') || 'To follow'], ['Covers', areas], ['Carrier licence', cb || 'To follow']], ref: ['go', 'suppliers'], st: 'waiting', notes: [], ns: ns.id };
      window.ECOMD.reviews().unshift(r); CS.save(); A.close(); UI.render();
      toast(h(n) + ' sent to Ben to approve. Not bookable until he does.', 'send');
    };
    function nsCard() {
      var L = T().newSups.filter(function (x) { return me() === 'ben' || x.by === me(); }); if (!L.length) return '';
      return '<section class="card ts-card"><div class="hd"><h2>' + ic('warehouse') + 'New suppliers</h2><span class="muted">Ben approves every one</span></div>' + L.map(function (x) {
        return '<div class="rl-sb"><span class="tag ' + (x.st === 'approved' ? 'ok' : x.st === 'declined' ? 'bad' : 'amber') + '">' + (x.st === 'approved' ? 'Approved by Ben' : x.st === 'declined' ? 'Declined' : 'Waiting for Ben') + '</span><span><b>' + h(x.name) + '</b><small>' + h([x.svcs.join(', '), x.areas && x.areas !== 'to follow' ? x.areas : ''].filter(Boolean).join(' · ') + (!x.svcs.length && (!x.areas || x.areas === 'to follow') ? 'Services and areas to follow' : '') + (x.docs.length ? ' · ' + x.docs.length + ' document' + (x.docs.length === 1 ? '' : 's') : '')) + '</small>' + (x.st === 'approved' ? '<small>Prices go in next, then they can be booked.</small>' : '') + '</span></div>';
      }).join('') + '</section>';
    }
    var sup0 = UI.V.suppliers;
    /* Tyler's suppliers: the partners on his own customers' work, plus anyone new he asked Ben to approve (Master Chat 7 Dec) */
    function mySups() { var mc = RL.myCust(), o = {}; V3.all().forEach(function (x) { if (x.off > -120 && (mc.indexOf(x.cust) >= 0 || (x.job && RL.jobMine(x.job)))) o[x.sup] = 1; }); CS.S.jobs.forEach(function (j) { if (RL.jobMine(j)) o[j.sup] = 1; }); return o; }
    function tySups(html) {
      var mine = mySups(), t = document.createElement('template'); t.innerHTML = html;
      [].forEach.call(t.content.querySelectorAll('.xp-grid > [data-act="openSup"], tr[data-act="openSup"], .xp-best > [data-act="openSup"]'), function (e) { if (!mine[e.dataset.id]) e.remove(); });
      [].forEach.call(t.content.querySelectorAll('[data-act="openSup"]'), function (e) { if (!mine[e.dataset.id]) e.remove(); });
      [].forEach.call(t.content.querySelectorAll('.card.alert, .note'), function (e) { var ids = [].map.call(e.querySelectorAll('[data-id]'), function (x) { return x.dataset.id; }).filter(function (x) { return /^s\d+$/.test(x); }); if (ids.length && !ids.some(function (x) { return mine[x]; })) e.remove(); });
      return t.innerHTML;
    }
    if (sup0) UI.V.suppliers = function () { var out = sup0.apply(this, arguments); return me() === 'nicola' ? out : me() === 'tyler' ? nsCard() + '<div class="rl-ibar"><small class="muted">' + ic('truck') + 'The partners on your customers\' work, and anyone new Ben has approved for you.</small></div>' + tySups(out) : nsCard() + out; };
    var rvDo0 = A.rvDo;
    A.rvDo = function (el) {
      var r = window.ECOMD.reviews().filter(function (x) { return x.id === el.dataset.id; })[0];
      if (r && r.ns) T().newSups.forEach(function (x) { if (x.id === r.ns) x.st = el.dataset.v; });
      if (r && r.wc) T().wc.forEach(function (x) { if (x.id === r.wc) { x.st = el.dataset.v; x.ans = Date.now(); } });
      return rvDo0.apply(this, arguments);
    };

    /* ---------- duty of care ---------- */
    /* five of Tyler's loads whose notes are not back after 7 days: three from Calderway (a layout we have not seen yet), two from Aireside */
    var MISS0 = null, TIMES = ['07:42', '13:15', '09:05', '08:20', '11:50'];
    function MISSL() {
      if (MISS0) return MISS0; var mc = RL.myCust(), out = [];
      [['s15', 3], ['s14', 2]].forEach(function (w) {
        V3.all().filter(function (o) { return o.src === 'h' && o.sup === w[0] && o.off <= -8 && o.off >= -21 && /^(skip|grab|muck)$/.test(o.svc); })
          .sort(function (a, b) { return b.off - a.off; }).slice(0, w[1]).forEach(function (o) { out.push([o.id, w[0], TIMES[out.length], CS.jobSite(o).name.split(',')[0]]); });
      });
      return (MISS0 = out);
    }
    var HASTPL = ['s1', 's2', 's14', 's7', 's3', 's10'];
    function ord(id) { return V3.all().filter(function (o) { return o.id === id; })[0]; }
    function mySups() {
      var mc = RL.myCust(), s = {}; V3.all().forEach(function (o) { if (o.off >= -90 && o.off <= 3 && mc.indexOf(o.cust) >= 0) s[o.sup] = 1; }); return Object.keys(s);
    }
    function expiring() {
      var ids = me() === 'tyler' ? mySups() : CS.S.suppliers.map(function (s) { return s.id; }), out = [];
      ids.forEach(function (id) { var s = CS.sup(id); if (s && s.licExp != null && s.licExp <= 60) out.push({ s: s, what: 'Waste carrier licence', d: s.licExp }); });
      if (ids.indexOf('s14') >= 0) out.push({ s: CS.sup('s14'), what: 'Insurance certificate', d: 26 });
      return out.sort(function (a, b) { return a.d - b.d; });
    }
    function missing() {
      var W = T().wtn; return MISSL().filter(function (m) { var o = ord(m[0]); return o && (me() !== 'tyler' || RL.myCust().indexOf(o.cust) >= 0) && !(W[m[1]] && W[m[1]].st === 'filed'); });
    }
    function bySup(L) { var g = {}; L.forEach(function (m) { (g[m[1]] = g[m[1]] || []).push(m); }); return g; }
    function permitsCard() {
      var C = CS.COMP, ids = me() === 'tyler' ? mySups() : CS.S.suppliers.map(function (s) { return s.id; });
      var L = ids.map(function (id) { return CS.sup(id); }).filter(function (s) { return s && s.wtn != null; }).map(function (s) { return { s: s, d: C && C.doc ? C.doc(s.id, 'permit') : null }; });
      return '<section class="card dc-card dc-permits"><div class="hd"><h2>' + ic('shield-check') + 'Permits</h2><span class="muted">' + (me() === 'tyler' ? 'Your suppliers\' tip sites' : 'Every supplier\'s tip site') + '</span></div>' +
        (L.length ? '<div class="dc-pg">' + L.map(function (x) { var d = x.d;
          return '<div class="dc-r"><span class="tag ' + (d ? 'ok' : 'bad') + '">' + (d ? 'In date' : 'Missing') + '</span><span><b>' + h(x.s.name) + '</b><small>' + (d ? h((d.kind === 'Exemption' ? 'Exemption ' : 'Environmental permit ') + d.no) + ' · ' + h(d.site || x.s.base + ' waste transfer station') + ' · ' + (d.exp == null ? 'no end date' : 'runs to ' + C.dateOf(d.exp)) : 'No permit on file. Ask them for it before booking.') + '</small></span><button class="btn sm" data-act="cpSup" data-id="' + x.s.id + '">' + ic('eye') + 'See it</button></div>'; }).join('') + '</div>' : '<div class="empty">' + ic('circle-check') + 'No tip sites yet.</div>') + '</section>';
    }
    function dcTop() {
      var E = expiring(), W = T().wtn, G = bySup(missing()), newLay = Object.keys(W).filter(function (k) { return W[k].st === 'replied' && HASTPL.indexOf(k) < 0 && !T().tpl[k]; });
      var lay = newLay.map(function (k) { var s = CS.sup(k); return '<div class="dc-new"><span class="tag amber">' + ic('sparkles') + 'New layout</span><span><b>' + h(s.name) + '\'s transfer notes are a layout we haven\'t seen</b><small>Check one note once, so every note after is read right. Their ' + W[k].n + ' notes are waiting on it.</small></span><button class="btn pri sm" data-act="dcTpl" data-id="' + k + '">' + ic('certificate') + 'Set up their template</button></div>'; }).join('');
      var exp = '<section class="card dc-card"><div class="hd"><h2>' + ic('alert') + 'Running out soon</h2><span class="muted">' + (me() === 'tyler' ? 'Your suppliers' : 'Every supplier') + '</span></div>' + (E.length ? E.map(function (x) {
        var asked = (T().docAsk || {})[x.s.id + x.what];
        return '<div class="dc-r"><span class="tag ' + (x.d <= 30 ? 'bad' : 'amber') + '">' + x.d + ' days</span><span><b>' + h(x.s.name) + ': ' + h(x.what) + '</b><small>Runs out ' + h(dShort(x.d)) + '. Not bookable from that day without the new one.</small></span>' + (asked ? '<span class="tag ok">' + ic('check') + 'Asked</span>' : '<button class="btn sm" data-act="dcAskDoc" data-id="' + x.s.id + '" data-w="' + h(x.what) + '">' + ic('mail') + 'Ask for the new one</button>') + '</div>';
      }).join('') : '<p class="muted">' + ic('circle-check') + 'Nothing runs out in the next 60 days.</p>') + '</section>';
      var keys = Object.keys(G), filed = Object.keys(W).filter(function (k) { return W[k].st === 'filed'; });
      var miss = '<section class="card dc-card"><div class="hd"><h2>' + ic('certificate') + 'Waste transfer notes not back after 7 days</h2><span class="tag ' + (missing().length ? 'amber' : 'ok') + '">' + missing().length + ' missing</span></div>' +
        (keys.length ? keys.map(function (k) {
          var s = CS.sup(k), L = G[k], w = W[k] || {}, sites = L.map(function (m) { return m[3]; }).filter(function (x, i, a) { return a.indexOf(x) === i; });
          return '<div class="dc-g"><div class="dc-gh"><b>' + h(s.name) + '</b><small>' + L.length + ' note' + (L.length === 1 ? '' : 's') + ' not back: ' + h(sites.join(', ')) + '</small></div>' +
            '<ul class="dc-l">' + L.map(function (m) { var o = ord(m[0]); return '<li>' + h(m[0]) + ' · ' + h(dShort(o.off)) + ' · ' + h(CS.cust(o.cust).name) + ', ' + h(m[3]) + '</li>'; }).join('') + '</ul>' +
            (w.st === 'asked' ? '<p class="dc-st">' + ic('clock') + 'Asked ' + h(s.contact) + ' by email at ' + hhmm(w.at) + '. Their reply is read the moment it lands.</p>' :
              w.st === 'replied' ? '<p class="dc-st">' + ic('paperclip') + h(s.contact) + ' replied with ' + h(w.file) + ', ' + w.n + ' notes inside. ' + (HASTPL.indexOf(k) < 0 && !T().tpl[k] ? 'Set up their template at the top, then they file.' : 'Filing now...') + '</p>' :
                '<button class="btn sm" data-act="dcAsk" data-id="' + k + '">' + ic('mail') + 'Ask ' + h(s.name) + ' for them</button>') + '</div>';
        }).join('') : '<p class="muted">' + ic('circle-check') + 'Every transfer note is back.</p>') +
        filed.map(function (k) { var w = W[k]; return '<div class="dc-f"><span class="tag ok">' + ic('check') + 'Filed</span><span><b>' + h(CS.sup(k).name) + ': ' + w.n + ' notes from ' + h(w.file) + '</b>' + w.rows.map(function (r) { return '<small>' + h(r) + '</small>'; }).join('') + '</span></div>'; }).join('') +
        '<div class="dc-auto"><span>Ask suppliers for missing notes by themselves</span><div class="seg">' + [['off', 'Off'], ['week', 'Every Monday'], ['month', 'Monthly']].map(function (x) { return '<button data-act="dcEvery" data-v="' + x[0] + '" class="' + (T().askEvery === x[0] ? 'on' : '') + '">' + x[1] + '</button>'; }).join('') + '</div></div></section>';
      return lay + '<div class="rl-two dc-two">' + exp + miss + '</div>';
    }
    A.dcEvery = function (el) { T().askEvery = el.dataset.v; CS.save(); UI.render(); toast(el.dataset.v === 'off' ? 'You ask when you want to.' : 'Suppliers with missing notes get asked ' + (el.dataset.v === 'week' ? 'every Monday at 8am.' : 'on the 1st of the month.'), 'clock'); };
    A.dcAskDoc = function (el) { var s = CS.sup(el.dataset.id); T().docAsk = T().docAsk || {}; T().docAsk[s.id + el.dataset.w] = Date.now(); CS.save(); UI.render(); toast('Asked ' + h(s.contact) + ' at ' + h(s.name) + ' for the new ' + h(el.dataset.w.toLowerCase()) + '. It is filed when it lands, and Ben approves it.', 'send'); };
    A.dcAsk = function (el) {
      var k = el.dataset.id, s = CS.sup(k), L = bySup(missing())[k] || [], sites = L.map(function (m) { return m[3]; }).filter(function (x, i, a) { return a.indexOf(x) === i; });
      ui.dcAsk = k;
      var body = 'Hi ' + s.contact + ',\n\nCan you send over the waste transfer notes for ' + sites.join(' and ') + ' for the last two weeks? We\'re missing these:\n\n' + L.map(function (m) { var o = ord(m[0]); return m[0] + ', ' + dShort(o.off) + ', ' + CS.jobDesc(o) + ', ' + m[3]; }).join('\n') + '\n\nA zip or separate PDFs is fine.\n\nThanks,\n' + window.ECOSTAFF.first() + ', Eco-Cycle';
      layer('Ask ' + s.name + ' for their notes', '<div class="field"><label for="dcTxt">To ' + h(s.contact) + ', ' + h(s.name) + '</label><textarea id="dcTxt" rows="11">' + h(body) + '</textarea></div><small class="muted">When they reply, the PDFs or zip are opened, read and filed to each job by ticket time, date, PO and customer.</small>', '<button class="btn" data-act="close">Cancel</button><button class="btn pri" data-act="dcSend">' + ic('send') + 'Send</button>', 'mail');
    };
    A.dcSend = function () {
      var k = ui.dcAsk, s = CS.sup(k), L = bySup(missing())[k] || [];
      T().wtn[k] = { st: 'asked', at: Date.now(), n: L.length }; CS.save(); A.close(); UI.render();
      toast('Sent to ' + h(s.contact) + ' at ' + h(s.name) + '.', 'send');
      setTimeout(function () {
        var w = T().wtn[k]; if (!w || w.st !== 'asked') return;
        w.st = 'replied'; w.file = s.name.split(' ')[0] + '_transfer_notes.zip'; CS.save();
        toast(h(s.contact) + ' at ' + h(s.name) + ' replied with ' + h(w.file) + '. Opening it.', 'paperclip');
        if (HASTPL.indexOf(k) >= 0 || T().tpl[k]) setTimeout(function () { file(k); }, 1600);
        if (ui.view === 'paperwork') UI.render();
      }, 5000);
    };
    function file(k) {
      var w = T().wtn[k], L = MISSL().filter(function (m) { return m[1] === k; }); if (!w) return;
      w.rows = L.map(function (m) { var o = ord(m[0]); return m[0] + ': ticket ' + dShort(o.off) + ' ' + m[2] + ', ' + CS.cust(o.cust).name + ', ' + m[3] + ', ' + CS.jobDesc(o); });
      w.st = 'filed'; w.n = L.length; CS.save();
      toast('Unzipped ' + L.length + ' notes from ' + h(CS.sup(k).name) + ' and filed each one to its job.', 'certificate');
      if (ui.view === 'paperwork') UI.render();
    }
    A.dcTpl = function (el) {
      var k = el.dataset.id, s = CS.sup(k), m = MISSL().filter(function (x) { return x[1] === k; })[0], o = ord(m[0]);
      ui.dcTpl = k;
      var F = [['Ticket number', 'MWS-' + (40210 + parseInt(m[0].slice(-3), 10)), 'top right'], ['Date and time', dShort(o.off) + ' ' + m[2], 'top right, under the number'], ['Customer', CS.cust(o.cust).name, 'box 2, producer'], ['Site and postcode', m[3] + ', ' + CS.jobSite(o).pc, 'box 2, address'], ['Waste description', 'Mixed construction and demolition', 'box 3'], ['EWC code', '17 09 04', 'box 3, right'], ['Weight', '3.2 t', 'handwritten, bottom of box 3'], ['Our job number', m[0], 'their "your ref" box']];
      layer(s.name + ', set up their template', '<p style="margin:0 0 10px;font-size:13.5px">This is the first note in their layout. Check what was read from each box. It\'s saved as ' + h(s.name) + '\'s template and used on every note after.</p><div class="tw"><table class="t"><thead><tr><th>Field</th><th>Read as</th><th class="hide-sm">Where on their note</th></tr></thead><tbody>' +
        F.map(function (f, i) { return '<tr><td>' + h(f[0]) + '</td><td><input class="dc-in" value="' + h(f[1]) + '" aria-label="' + h(f[0]) + '"></td><td class="hide-sm muted">' + h(f[2]) + (i === 6 ? ' <span class="tag amber">Check</span>' : '') + '</td></tr>'; }).join('') + '</tbody></table></div><small class="muted">Read from their PDF. A person checks it once.</small>',
        '<button class="btn" data-act="close">Later</button><button class="btn pri" data-act="dcTplOk">' + ic('check') + 'Looks right, save and file their notes</button>', 'certificate', 'wide');
    };
    A.dcTplOk = function () { var k = ui.dcTpl; T().tpl[k] = Date.now(); CS.save(); A.close(); toast('Template saved for ' + h(CS.sup(k).name) + '.', 'check'); setTimeout(function () { file(k); }, 900); UI.render(); };
    var pap0 = UI.V.paperwork;
    UI.V.paperwork = function () {
      var r = me(); if (r === 'nicola') return pap0.apply(this, arguments);
      if (r !== 'tyler') { var all = pap0.apply(this, arguments), nm = missing().length;   /* one missing count for the whole page: not back after 7 days */
        all = all.replace(/(Transfer notes missing<\/small><b[^>]*>)\d+(<\/b><span class="d">)[^<]*/, '$1' + nm + '$2not back after 7 days');
        try { var tb = document.createElement('template'); tb.innerHTML = all; [].forEach.call(tb.content.querySelectorAll('.card'), function (c) { var h2 = c.querySelector('h2'); if (h2 && /file themselves|not back after/.test(h2.textContent)) c.remove(); }); all = tb.innerHTML; } catch (e) {}
        return dcTop() + permitsCard() + all; }
      var S = CS.S, J = S.jobs, out;
      S.jobs = J.filter(RL.jobMine);
      try { out = pap0.apply(this, arguments); } finally { var add = S.jobs.filter(function (j) { return J.indexOf(j) < 0; }); S.jobs = J.concat(add); }
      try { var t = document.createElement('template'); t.innerHTML = out; [].forEach.call(t.content.querySelectorAll('.card'), function (c) { var h2 = c.querySelector('h2'); if (h2 && /file themselves|not back after/.test(h2.textContent)) c.remove(); });
        var k0 = t.content.querySelector('.kpis'); if (k0) k0.remove();
        var names = mySups().map(function (id) { return (CS.sup(id) || {}).name; });
        [].forEach.call(t.content.querySelectorAll('.card'), function (c) { var h2 = c.querySelector('h2'); if (!h2 || !/Supplier licences/.test(h2.textContent)) return; [].forEach.call(c.querySelectorAll('.rowline'), function (r) { var b = r.querySelector('b'); if (b && names.indexOf(b.textContent) < 0) r.remove(); }); }); out = t.innerHTML; } catch (e) {}
      return '<div class="rl-ibar"><small class="muted">' + ic('shield-check') + 'Your jobs and your suppliers. Ben approves anything new.</small></div>' + dcTop() + permitsCard() + out;
    };

    /* ---------- waste and carbon: Tyler requests, Ben approves, Tyler sends (run-through 7 Dec: items 14 and 22) ---------- */
    var WCP = ['This month so far', 'Last 6 months', 'Last year', 'All time', 'Pick dates'];
    function wcWho(x) { if (x.cust) { var c = CS.cust(x.cust); return c ? c.name : 'Customer'; } return (x.pros || 'New prospect') + ' (whole business)'; }
    function wcPer(x) { return x.per === 'Pick dates' && x.from ? fmtD(x.from) + ' to ' + fmtD(x.to) : x.per; }
    function fmtD(v) { var d = new Date(v + 'T12:00:00'); return isNaN(d) ? v : d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }); }
    function wcCard() {
      var L = T().wc.filter(function (x) { return x.by === me(); });
      return '<section class="card wc-card"><div class="hd"><h2>' + ic('leaf') + 'Waste and carbon reports for your customers</h2><button class="btn pri sm" data-act="wcAsk">' + ic('plus') + 'Request report</button></div>' +
        (L.length ? L.map(function (x) {
          return '<div class="rl-sb"><span class="tag ' + (x.st === 'approved' ? 'ok' : x.st === 'declined' ? 'bad' : 'amber') + '">' + (x.st === 'approved' ? (x.sent ? 'Sent' : 'Approved') : x.st === 'declined' ? 'Declined' : 'With Ben') + '</span><span><b>' + h(wcWho(x)) + ', ' + h(wcPer(x)) + '</b><small>' + h(x.why) + '</small></span>' +
            (x.st === 'approved' ? '<span class="row" style="gap:6px"><button class="btn sm" data-act="wcPdf" data-id="' + x.id + '">' + ic('download') + 'PDF</button>' + (x.sent ? '' : '<button class="btn sm pri" data-act="wcSend" data-id="' + x.id + '">' + ic('send') + 'Send now</button>') + '</span>' : '') + '</div>';
        }).join('') : '<p class="muted">When a customer asks for their waste and carbon figures, or a prospect wants to see how you report, request it here with the reason. Ben approves, then you send it.</p>') + '</section>';
    }
    A.wcAsk = function (el) {
      var pre = el && el.dataset && el.dataset.id, cs = RL.myCust().map(CS.cust).filter(Boolean);
      if (pre && cs.every(function (c) { return c.id !== pre; }) && CS.cust(pre)) cs.unshift(CS.cust(pre));
      layer('Request a waste and carbon report', '<div class="field"><label for="wcC">Who it is for</label><select id="wcC"><option value="new">New prospect: the whole business, to win new work</option>' + cs.map(function (c) { return '<option value="' + c.id + '"' + (c.id === pre ? ' selected' : '') + '>' + h(c.name) + '</option>'; }).join('') + '</select></div>' +
        '<div class="field" id="wcProsF"><label for="wcPros">Prospect\'s company</label><input id="wcPros" placeholder="Brightwell Construction" autocomplete="off"></div>' +
        '<div class="field"><label for="wcP">Period</label><select id="wcP">' + WCP.map(function (p) { return '<option>' + p + '</option>'; }).join('') + '</select></div>' +
        '<div class="grid g2" id="wcDates" hidden><div class="field"><label for="wcFrom">From</label><input id="wcFrom" type="date"></div><div class="field"><label for="wcTo">To</label><input id="wcTo" type="date"></div></div>' +
        '<div class="field"><label for="wcW">Reason</label><input id="wcW" placeholder="Main contractor wants their waste and carbon figures for a tender"></div>',
        '<button class="btn" data-act="close">Cancel</button><button class="btn pri" data-act="wcGo">' + ic('send') + 'Send to Ben</button>', 'leaf');
      function sync() { var c = document.getElementById('wcC'), p = document.getElementById('wcP'); if (!c || !p) return; document.getElementById('wcProsF').hidden = c.value !== 'new'; document.getElementById('wcDates').hidden = p.value !== 'Pick dates'; }
      ['wcC', 'wcP'].forEach(function (id) { var e = document.getElementById(id); if (e) e.addEventListener('change', sync); });
      var d0 = CS.dayDate(0), iso = function (d) { return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); };
      var fr = document.getElementById('wcFrom'), to = document.getElementById('wcTo'); if (fr) fr.value = iso(new Date(d0.getFullYear(), d0.getMonth() - 2, 1)); if (to) to.value = iso(d0);
      sync(); setTimeout(function () { var i = document.getElementById(pre ? 'wcW' : 'wcC'); if (i) i.focus(); }, 50);
    };
    A.wcGo = function () {
      function v(id) { return String((document.getElementById(id) || {}).value || '').trim(); }
      var cid = v('wcC'), c = cid === 'new' ? null : CS.cust(cid), pros = v('wcPros'), per = v('wcP') || WCP[0], why = v('wcW'), from = v('wcFrom'), to = v('wcTo');
      if (!c && !pros) { toast('Put the prospect\'s company in.', 'alert'); var pi = document.getElementById('wcPros'); if (pi) pi.focus(); return; }
      if (per === 'Pick dates' && (!from || !to || from > to)) { toast('Pick a from date before the to date.', 'alert'); return; }
      if (!why) { toast('Say why they want it, so Ben knows.', 'alert'); var i = document.getElementById('wcW'); if (i) i.focus(); return; }
      var x = { id: 'wc' + Date.now().toString(36), cust: c ? c.id : null, pros: c ? null : pros, per: per, from: per === 'Pick dates' ? from : null, to: per === 'Pick dates' ? to : null, why: why, by: me(), at: Date.now(), st: 'waiting' };
      T().wc.unshift(x);
      window.ECOMD.reviews().unshift({ id: 'rv' + Date.now().toString(36), kind: 'Waste and carbon report', from: me(), at: Date.now(), title: wcWho(x) + ', ' + wcPer(x), why: why, nums: [[c ? 'Customer' : 'Prospect', c ? c.name : pros], ['Period', wcPer(x)], ['Goes to', c ? c.contact : 'The prospect']], ref: ['go', 'reports'], st: 'waiting', notes: [], wc: x.id });
      CS.save(); A.close(); UI.render(); toast('Sent to Ben. It\'s in his For review now. You\'ll get the PDF when he approves.', 'send');
    };
    A.wcPdf = function (el) { var x = T().wc.filter(function (y) { return y.id === el.dataset.id; })[0]; if (!x) return; if (x.cust) A.custGreen({ dataset: { id: x.cust } }); else { var go = A.go; go({ dataset: { v: 'reports' } }); toast('The whole-business report, ' + h(wcPer(x)) + ', ready to send to ' + h(x.pros) + '.', 'leaf'); } };
    A.wcSend = function (el) { var x = T().wc.filter(function (y) { return y.id === el.dataset.id; })[0]; if (!x) return; var c = x.cust && CS.cust(x.cust); x.sent = Date.now(); CS.feed((c ? c.name : x.pros) + ': waste and carbon report, ' + wcPer(x) + ', emailed' + (c ? ' to ' + c.contact : ''), 'leaf'); CS.save(); UI.render(); toast('Emailed to ' + h(c ? c.contact + ' at ' + c.name : x.pros) + ' with the PDF attached.', 'send'); };
    var rep0 = UI.V.reports;
    if (rep0) UI.V.reports = function () {
      var out = rep0.apply(this, arguments); if (me() !== 'tyler') return out;
      /* Tyler only requests: no send all, no monthly auto-send, no send from the report itself (Master Chat 7 Dec) */
      out = out.replace(/<span class="muted"[^>]*>Monthly reports go out on the 1st<\/span>/, '').replace(/<button class="switch[^"]*" data-act="toggle" data-k="autoReports"[^>]*><\/button>/, '').replace(/<button class="btn sm pri" data-act="sendAllReports">[\s\S]*?<\/button>/, '');
      return wcCard() + out;
    };
    /* Tyler's Report and Email buttons open the request, so it always reaches Ben (run-through 7 Dec, item 22) */
    ['sendReport', 'sendAllReports'].forEach(function (k) { var f = A[k]; if (f) A[k] = function (el) { if (me() === 'tyler') { A.wcAsk(k === 'sendReport' ? el : null); return; } return f.apply(this, arguments); }; });
    var sr0 = A.siteReport;
    if (sr0) A.siteReport = function (el) { var out = sr0.apply(this, arguments); if (me() === 'tyler') { var b = document.querySelector('#layer [data-act="sendReport"]'); if (b) { b.setAttribute('data-act', 'wcAsk'); b.innerHTML = ic('send') + 'Request it from Ben'; } } return out; };

    /* Ben's profit per person now lives at the top of Team */
    var go0 = A.go;
    A.go = function (el) { var v = el && el.dataset && el.dataset.v; if (me() === 'ben' && v === 'profit') return go0.call(this, { dataset: { v: 'team' } }); if (me() === 'ben' && v === 'cover') { var out = go0.call(this, { dataset: { v: 'team' } }); setTimeout(function () { var c = document.getElementById('rlCover'); if (c) c.scrollIntoView({ block: 'start' }); }, 80); return out; } return go0.apply(this, arguments); };

    /* Needs a look on Tyler's Home: notes still missing from his suppliers */
    function missingAll() { var W = T().wtn; return MISSL().filter(function (m) { return !(W[m[1]] && W[m[1]].st === 'filed'); }); }
    window.ECOTEAM = { flags: flags, missing: missing, missingAll: missingAll, expiring: expiring, T: T };
    window.ECOCHAT = { card: card, open: A.tcOpen, unread: unreadAll, badge: badge };
    var r0 = UI.render;
    UI.render = function () { var out = r0.apply(this, arguments); try { badge(); } catch (e) {} return out; };
    var set0 = window.ECOSTAFF.set;
    window.ECOSTAFF.set = function () { var out = set0.apply(this, arguments); try { badge(); } catch (e) {} return out; };
    badge(); UI.render();
  }
  start(0);
})();
