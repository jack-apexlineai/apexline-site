/* Usability pass (Jack, 1 Dec): "the 25 grand comes from how easy it is to use and to train people". No new features.
   - Your first 2 minutes: four steps for each login (Ben, Tyler, Nicola) the first time they sign in. Skippable, never shown again.
   - Every empty screen says what to do next in one line.
   - Fewer clicks: Enter opens the first search result (and the search finds phone numbers), tap your own name in Who's in to say
     you're out, take a waiting message straight from Home, Remind a late customer from Ben's debtors or Tyler's customers.
   - How do I...? in Ask Eco-Cycle: the 20 questions staff ask most, each with the steps and a Show me.
   - Undo on anything that sends or changes something, plain-English errors, a half-done order survives a reload.
   - Keys for power users: O new order, K find, / ask, ? help and keys, H home, I inbox, R review, C team cover, A Autopilot. */
(function () {
  function start(tries) {
    var UI = window.ECOUI, CS = window.CS;
    if (!(UI && UI.A && UI.V && CS && CS.S && window.ECOSTAFF && window.ECOCOVER && window.ECOG && window.ECOG.RUN)) { if ((tries || 0) < 200) setTimeout(function () { start((tries || 0) + 1); }, 60); return; }
    var A = UI.A, ui = UI.ui, ic = window.ic || function () { return ''; };
    function h(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
    function money(n) { return '£' + Math.round(n).toLocaleString('en-GB'); }
    function $(s) { return document.querySelector(s); }
    function me() { return window.ECOSTAFF.as(); }
    var COVER_ID = { ben: 'ben', tyler: 'tyler', nicola: 'jess' };
    function lsGet(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
    function lsSet(k, v) { try { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch (e) {} }

    /* ---------- undo: anything that sends or changes something can be taken back for a few seconds ---------- */
    var SNAP = {}, sn = 0;
    function toast(t, i, undo) {
      var b = document.getElementById('toasts'); if (!b) return;
      var el = document.createElement('div'); el.className = 'toast'; el.innerHTML = ic(i || 'circle-check') + '<span>' + t + '</span>' + (undo ? '<button class="tlink" data-act="ezUndo" data-id="' + undo + '">Undo</button>' : '');
      b.appendChild(el); setTimeout(function () { el.remove(); }, undo ? 8000 : 4200);
    }
    function snap() { sn++; var id = 's' + sn; SNAP[id] = JSON.stringify(CS.S); var ks = Object.keys(SNAP); if (ks.length > 6) delete SNAP[ks[0]]; return id; }
    A.ezUndo = function (el) {
      var s = SNAP[el.dataset.id]; if (!s) return;
      var o = JSON.parse(s); Object.keys(CS.S).forEach(function (k) { delete CS.S[k]; }); Object.keys(o).forEach(function (k) { CS.S[k] = o[k]; });
      delete SNAP[el.dataset.id]; CS.save(); try { A.close(); } catch (e) {} UI.render();
      var t = el.closest('.toast'); if (t) t.remove();
      toast('Undone. Nothing was sent.', 'refresh');
    };
    /* wrap the actions that send or change something, so their toast gets an Undo */
    var UNDOABLE = { markPaid: 'Marked paid', remind: 'Reminder sent', finSend: 'Chase sent', rvDo: 'Answer sent', cvTake: 'Taken', xcGo: 'Order cancelled', apApprove: 'Approved' };
    Object.keys(UNDOABLE).forEach(function (k) {
      var f = A[k]; if (!f || f.__ez) return;
      A[k] = function () { var id = snap(), out = f.apply(this, arguments); setTimeout(function () { toast(UNDOABLE[k] + '. Changed your mind?', 'refresh', id); }, 50); return out; };
      A[k].__ez = true;
    });

    /* ---------- friendly errors ---------- */
    var lastErr = 0;
    window.addEventListener('error', function () { if (Date.now() - lastErr < 8000) return; lastErr = Date.now(); toast('That didn\'t work. Nothing is lost. Try again, or press ? for help.', 'alert'); });

    /* ---------- fewer clicks ---------- */
    function enter(e) {
      if (e.key === 'Enter' && e.target && e.target.id === 'q') { var r = document.querySelector('#sres button'); if (r) { e.preventDefault(); r.click(); var i = $('#q'); if (i) { i.value = ''; i.blur(); } var bx = $('#sres'); if (bx) bx.hidden = true; } }
    }
    document.addEventListener('keydown', enter);
    document.addEventListener('input', function (e) {
      if (e.target && e.target.id === 'q') setTimeout(function () { var bx = $('#sres'); if (bx && !bx.hidden && !bx.querySelector('button') && e.target.value.trim()) bx.innerHTML = '<div class="ez-none">Nothing found. Try a name, phone number, postcode or order number.</div>'; else if (bx && e.target.value.trim() && bx.querySelector('button')) { var f = bx.querySelector('button'); f.classList.add('ez-first'); } }, 0);
    });
    /* tap your own name in Who's in to say you're out; take a waiting message from Home */
    A.ezMe = function () {
      var p = window.ECOCOVER.state().team.filter(function (x) { return x.id === COVER_ID[me()]; })[0]; if (!p) return;
      var ben = me() === 'ben';
      document.getElementById('layer').innerHTML = '<div class="scrim" data-act="close"></div><div class="modal ez-out" role="dialog" aria-label="Going out"><div class="mhd"><h2>' + (p.st === 'out' ? 'Welcome back' : ben ? 'Out of office?' : 'Going out?') + '</h2><button class="iconbtn" data-act="close" aria-label="Close">' + ic('x') + '</button></div><div class="mbd">' +
        (p.st === 'out' ? '<p>You\'re marked out' + (p.until ? ' until ' + h(p.until) : '') + '.</p><button class="btn pri lg" data-act="ezBack">' + ic('check') + 'I\'m back</button>'
          : '<p class="ez-q">When are you back? One tap and you\'re out.</p><div class="ez-times">' + ['12:00', '14:00', '15:00', '17:00', 'Tomorrow'].map(function (t) { return '<button class="btn" data-act="ezOut" data-v="' + t + '">' + t + '</button>'; }).join('') + '</div>' +
            '<p class="muted ez-s">' + (ben ? 'Your email stays put. Your phone only hears what matters.' : 'Your customers\' messages go to Pick up first for whoever is in.') + '</p>') + '</div></div>';
    };
    A.ezOut = function (el) { var id = snap(); A.close(); window.ECOCOVER.setOut(COVER_ID[me()], el.dataset.v, '', true); toast((me() === 'ben' ? 'Out of office until ' : 'You\'re out until ') + h(el.dataset.v) + '.', 'logout', id); };
    A.ezBack = function () { A.close(); window.ECOCOVER.setBack(COVER_ID[me()]); };
    A.ezTake = function (el) {
      var id = snap(), C = window.ECOCOVER, mine = COVER_ID[me()];
      if (C.take(el.dataset.id, mine)) toast('Yours. Everyone else sees it\'s taken.', 'lock', id);
      var q = C.state().queue.filter(function (x) { return x.id === el.dataset.id; })[0];
      if (q) { A.go({ dataset: { v: 'inbox' } }); if (A.openThread) A.openThread({ dataset: { id: q.tid } }); }
    };
    /* Remind a late customer in one tap */
    A.ezRemind = function (el) {
      var cid = el.dataset.id, c = CS.cust(cid), late = CS.S.invoices.filter(function (i) { return i.cust === cid && i.status !== 'paid' && i.due < 0; });
      if (!late.length) { toast(h(c.name) + ' have nothing late.', 'check'); return; }
      var id = snap(); late.forEach(function (i) { CS.remind(i.id); }); CS.commit(); UI.render();
      toast('Reminder sent to ' + h(c.first) + ' at ' + h(c.name) + ', with ' + (late.length > 1 ? 'the invoices' : late[0].id) + ' attached.', 'mail', id);
    };

    /* ---------- the post-render pass: Who's in, Remind, empty states, the search box ---------- */
    var EMPTY = {
      inbox: ['All caught up. New messages land here already read and answered.', null],
      orders: ['Nothing booked. Press New order, or O, to book one.', ['newOrder', 'New order']],
      history: ['No orders match. Clear the search, or press New order.', ['newOrder', 'New order']],
      quotes: ['No quotes yet. Press Quote at the top to price one.', null],
      chasing: ['Nothing is waiting on anyone. Chases go out by themselves.', null],
      review: ['Nothing waiting. Anything the team needs a yes on lands here.', null],
      cover: ['Messages for anyone who\'s out land here, for whoever is in.', null],
      suppliers: ['No partners match. Try Find a supplier.', ['go:find', 'Find a supplier']],
      customers: ['No customers match. Clear the search.', null]
    };
    function enhance() {
      var v = document.getElementById('view'); if (!v) return;
      var team = window.ECOCOVER.state().team, mine = COVER_ID[me()];
      [].forEach.call(document.querySelectorAll('.cv-strip:not(.full)'), function (s) {
        if (s.__ez) return; s.__ez = true;
        [].forEach.call(s.querySelectorAll('.cv-who'), function (w, i) {
          var p = team[i]; if (!p || p.id !== mine) return;
          w.setAttribute('data-act', 'ezMe'); w.setAttribute('role', 'button'); w.setAttribute('tabindex', '0'); w.classList.add('ez-me'); w.title = 'Going out? Tap here';
          var sm = w.querySelector('small'); if (sm && p.st === 'in') sm.textContent = 'In · tap if you go out';
        });
        var q = window.ECOCOVER.state().queue.filter(function (x) { return !x.by; }).sort(function (a, b) { return a.at - b.at; })[0];
        if (q && !s.querySelector('[data-act="ezTake"]')) {
          var t = CS.thread(q.tid), nm = t && CS.party(t.party) ? CS.party(t.party).name : 'a customer';
          var b = document.createElement('button'); b.className = 'btn sm pri ez-take'; b.setAttribute('data-act', 'ezTake'); b.setAttribute('data-id', q.id);
          b.innerHTML = ic('check') + 'Take ' + h(nm.split(' ')[0]) + '\'s'; var go = s.querySelector('.cv-go'); s.insertBefore(b, go || null);
        }
      });
      /* Remind straight from Ben's biggest debtors */
      [].forEach.call(document.querySelectorAll('.md-c'), function (cd) {
        var hd = cd.querySelector('h2, h3'); if (!hd || !/Cash/.test(hd.textContent) || cd.__ez) return; cd.__ez = true;
        [].forEach.call(cd.querySelectorAll('[data-act="openCust"][data-id]'), function (r) {
          if (!/late/.test(r.textContent)) return;
          var b = document.createElement('button'); b.className = 'btn sm ez-rem'; b.setAttribute('data-act', 'ezRemind'); b.setAttribute('data-id', r.getAttribute('data-id')); b.textContent = 'Remind'; (r.querySelector('em') || r).appendChild(b);
        });
      });
      /* every empty screen says what to do next */
      [].forEach.call(v.querySelectorAll('.empty'), function (e) {
        if (e.querySelector('.ez-next') || e.querySelector('button') || (ui.view === 'chasing' && me() === 'tyler')) return;
        var m = EMPTY[ui.view]; var sp = document.createElement('span'); sp.className = 'ez-next';
        sp.innerHTML = m ? h(m[0]) + (m[1] ? ' <button class="btn sm" data-act="' + (m[1][0].indexOf('go:') === 0 ? 'go" data-v="' + m[1][0].slice(3) : m[1][0]) + '">' + h(m[1][1]) + '</button>' : '') : 'Nothing here yet. Press ? for How do I.';
        e.appendChild(sp);
      });
      if (CO) hl();
      var qi = $('#q'); if (qi && !qi.__ez) { qi.__ez = true; qi.placeholder = 'Find a customer, order, phone or postcode'; qi.setAttribute('aria-keyshortcuts', 'k'); }
    }
    var pend = false;
    function soon() { if (pend) return; pend = true; setTimeout(function () { pend = false; try { enhance(); } catch (e) {} }, 0); }
    if (window.MutationObserver) new MutationObserver(soon).observe(document.getElementById('view'), { childList: true, subtree: false });
    soon();

    /* ---------- keys for power users ---------- */
    var KEYS = [['O', 'New order'], ['K', 'Find a customer, order or postcode'], ['/', 'Ask Eco-Cycle'], ['?', 'How do I, and these keys'], ['H', 'Home'], ['I', 'Inbox'], ['R', 'For your review'], ['C', 'Team cover'], ['A', 'Autopilot (Ben)'], ['Esc', 'Close whatever is open']];
    document.addEventListener('keydown', function (e) {
      var tag = (e.target.tagName || '').toLowerCase();
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); var i0 = $('#q'); if (i0) i0.focus(); return; }
      if (e.key === 'Escape' && document.body.classList.contains('sk-on') && !document.querySelector('#layer .modal')) { panelOff(); return; }
      if (tag === 'input' || tag === 'textarea' || tag === 'select' || e.metaKey || e.ctrlKey || e.altKey) return;
      if (document.querySelector('#layer .modal') && e.key !== '?') return;
      var k = e.key;
      if (k === 'k' || k === 'K') { e.preventDefault(); var i = $('#q'); if (i) i.focus(); }
      else if (k === '?') { e.preventDefault(); A.ezHelp(); }
      else if (k === 'h') A.go({ dataset: { v: 'home' } });
      else if (k === 'i') A.go({ dataset: { v: 'inbox' } });
      else if (k === 'r') A.go({ dataset: { v: 'review' } });
      else if (k === 'c') A.go({ dataset: { v: 'cover' } });
      else if (k === 'a' && me() === 'ben') A.go({ dataset: { v: 'autopilot' } });
    });

    /* ---------- the coach: first 2 minutes, and Show me ---------- */
    var FIRST = {
      ben: [['.md-hero', 'This is the business on one screen. Anything in red needs you. The rest is on track.'],
        ['.ap-home', 'Autopilot answers the routine messages. This is what it did today.'],
        ['.cv-strip', 'Going away? Tap your name here and pick when you\'re back. Your phone only hears what matters.'],
        ['#view [data-act="newOrder"] || .navcta', 'An order to put in? Press O or this button. Three letters, Enter, Enter.']],
      tyler: [['#view [data-act="newOrder"] || .navcta', 'New order: press O or this button. Type three letters of the customer, Enter, Enter. That\'s it.'],
        ['.fin-pf', 'Your customers are here first. Tap one to see everything about them.'],
        ['#nav [data-v="inbox"]', 'Messages arrive already read, with the reply written. Check it and send.'],
        ['.cv-strip', 'Going out? Tap your name and pick when you\'re back. Your work gets picked up.']],
      nicola: [['.fin-hero', 'Money in, what\'s owed and what\'s late, at the top.'],
        ['.fin-ch', 'Chases are written for you, firmer the later it is. Read one, then Send.'],
        ['.fin-c .fin-acts', 'Need Ben\'s yes on a credit limit, a write-off or a refund? One button sends it to him.'],
        ['#q', 'Looking for someone? Type a name, phone number or postcode here, then Enter.']]
    };
    var CO = null;
    function coach(steps, title, done) {
      endCoach();
      CO = { steps: steps, i: 0, title: title, done: done };
      var el = document.createElement('div'); el.id = 'ezCoach'; el.className = 'ez-coach'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', title);
      document.body.appendChild(el); paint();
    }
    function paint() {
      var el = document.getElementById('ezCoach'); if (!el || !CO) return;
      var st = CO.steps[CO.i]; if (st[2]) { try { st[2](); } catch (e) {} }
      [].forEach.call(document.querySelectorAll('.ez-hl'), function (x) { x.classList.remove('ez-hl'); });
      setTimeout(function () { var t = hl(); if (t) { try { t.scrollIntoView({ block: 'center', behavior: 'smooth' }); } catch (e) {} } }, st[2] ? 250 : 0);
      var last = CO.i === CO.steps.length - 1;
      el.innerHTML = '<div class="ez-ch"><small>' + h(CO.title) + ' · ' + (CO.i + 1) + ' of ' + CO.steps.length + '</small><button class="iconbtn" data-act="ezSkip" aria-label="Skip">' + ic('x') + '</button></div><p>' + h(st[1]) + '</p>' +
        '<div class="ez-cb"><span class="ez-dots">' + CO.steps.map(function (x, i) { return '<i class="' + (i === CO.i ? 'on' : '') + '"></i>'; }).join('') + '</span><button class="btn sm" data-act="ezSkip">Skip</button><button class="btn sm pri" data-act="ezNext">' + (last ? 'Got it' : 'Next') + '</button></div>';
    }
    /* point at the current step's thing; again after any re-render */
    function hl() { if (!CO) return null; var t = pick(CO.steps[CO.i][0]); if (t && !t.classList.contains('ez-hl')) { [].forEach.call(document.querySelectorAll('.ez-hl'), function (x) { x.classList.remove('ez-hl'); }); t.classList.add('ez-hl'); } return t; }
    /* the first of the choices that is actually on screen */
    function pick(sel) { if (!sel) return null; var L = sel.split('||'); for (var i = 0; i < L.length; i++) { var all = document.querySelectorAll(L[i].trim()); for (var j = 0; j < all.length; j++) { var r = all[j].getBoundingClientRect(); if (r.width > 0 && r.left >= 0 && r.right <= window.innerWidth + 1) return all[j]; } } return null; }
    function endCoach() { var el = document.getElementById('ezCoach'); if (el) el.remove(); [].forEach.call(document.querySelectorAll('.ez-hl'), function (x) { x.classList.remove('ez-hl'); }); var d = CO && CO.done; CO = null; if (d) d(); }
    A.ezNext = function () { if (!CO) return; if (CO.i >= CO.steps.length - 1) { endCoach(); toast('That\'s it. Press ? any time for How do I.', 'sparkles'); return; } CO.i++; paint(); };
    A.ezSkip = function () { endCoach(); };
    function firstRun(force) {
      var r = me(); if (!FIRST[r]) return;
      if (!force && lsGet('eco-first-' + r)) return;
      lsSet('eco-first-' + r, '1');
      if (ui.view !== 'home') A.go({ dataset: { v: 'home' } });
      setTimeout(function () { coach(FIRST[r], 'Your first 2 minutes'); }, 300);
    }
    /* after a real sign-in, when the start-up has finished; never while the presenter guide is driving */
    var guided = /[?&]guide=1/.test(location.search) || window.name === 'ecodemo4b' || !!window.opener || (function () { try { return !!sessionStorage.getItem('eco-walk-on'); } catch (e) { return false; } })();
    try { var gbc = new BroadcastChannel('eco-4b-guide'); gbc.addEventListener('message', function (e) { var m = e.data || {}; if (m.type === 'ping' || m.type === 'run') { guided = true; if (m.type === 'run' && !/^(easyFirst|ezStarterOrder|ezHelp)$/.test(m.act) && CO) endCoach(); } }); } catch (e) {}
    /* Jack, 4 Dec 2026: no first-login tips on sign-in. He walks Ben through the demo himself, in his own order. firstRun(true) still works from How do I...? if ever wanted. */

    /* ---------- How do I...? ---------- */
    function go(v) { return function () { try { A.close(); } catch (e) {} A.go({ dataset: { v: v } }); }; }
    var HOW = [
      ['order', 'Place an order', ['Press New order, or O.', 'Type three letters of the customer, their phone or postcode. Enter.', 'Their last order is ready. Enter books it, tells the partner and the customer, and raises the invoice.'], [['#view [data-act="newOrder"] || .navcta', 'Press New order, or O on the keyboard.', go('home')]]],
      ['repeat', 'Repeat a customer\'s last order', ['New order, type the customer, Enter.', 'Repeat last order is already picked. Enter.'], [['#view [data-act="newOrder"] || .navcta', 'New order, type the customer, Enter, Enter.', go('home')]]],
      ['newcust', 'Add a new customer', ['New order, type their name.', 'Pick New customer, put the postcode and phone in, tap what they want, Enter.'], [['#view [data-act="newOrder"] || .navcta', 'New order, type a name that isn\'t there, then Enter.', go('home')]]],
      ['find', 'Find a customer, order or postcode', ['Type in the box at the top, or press K.', 'Enter opens the first match.'], [['#q', 'Type here, or press K. Enter opens the first match.', go('home')]]],
      ['change', 'Change or cancel an order', ['Find the order (K, then its number).', 'Open it. Change or Cancel are at the bottom. Partner and customer are told.'], [['#q', 'Find the order here, then open it.', go('home')]]],
      ['move', 'Move an order to another day', ['Orders, Week planner tab.', 'Drag the card to the new day. Confirm. Undo is there for a few seconds.'], [['#nav [data-v="orders"]', 'Orders, then the Week planner tab. Drag a card.', go('orders')]]],
      ['quote', 'Send a quote', ['Press Quote at the top.', 'Put the phone number and postcode in. The price, partner and margin show. Send.'], [['#nav .navtop', 'Quote is next to New order.', go('home')]]],
      ['reply', 'Answer a message', ['Inbox. Each message is already read with a reply written.', 'Check it, change anything, Send.'], [['#nav [data-v="inbox"]', 'Inbox. The reply is already written. Check it and send.', go('inbox')]]],
      ['chase', 'Chase a late payment', ['Tap Remind next to a late customer (Home or Chasing).', 'The invoice goes with it. Undo is there if you change your mind.'], [['#nav [data-v="chasing"]', 'Chasing lists everyone late. Tap Remind.', go('chasing')]], 'staff'],   /* Ben has no Chasing (Jack, 7 Dec, B6) */
      ['paid', 'Mark an invoice paid', ['Find the invoice (K, then its number) or open Money.', 'Tap Mark paid.'], [['#nav [data-v="money"]', 'Money lists every invoice. Mark paid is on each one.', go('money')]]],
      ['take', 'Take a message for someone who\'s out', ['Home: tap Take on the Who\'s in bar.', 'Or Team cover, Pick up first, I\'ll take it. Nobody answers it twice.'], [['.cv-strip', 'Waiting messages show here. Tap Take.', go('home')]]],
      ['out', 'Say I\'m out', ['Home: tap your name in Who\'s in.', 'Tap when you\'re back. That\'s it.'], [['.cv-strip', 'Tap your own name, then the time you\'re back.', go('home')]]],
      ['partner', 'Add a new partner', ['Find a supplier, search the area.', 'Add to network sends them the sign-up link.'], [['#nav [data-v="find"]', 'Find a supplier, then Add to network.', go('find')]]],
      ['cover', 'Find a partner where we have nobody', ['Find a supplier, put the postcode in.', 'It ranks local firms by reviews. Email for a quote, or Add to network.'], [['#nav [data-v="find"]', 'Put the postcode in here.', go('find')]]],
      ['bill', 'Check a partner\'s bill', ['Bill check, upload or read the statement.', 'Lines that don\'t match the job are red. Draft the query.'], [['#nav [data-v="bills"]', 'Bill check. Red lines don\'t match the job.', go('bills')]], 'nostaff'],
      ['yes', 'Get Ben\'s yes on something', ['Open the order, customer or partner.', 'Send to Ben for review, say why in a line. You get his answer back.'], [['#nav [data-v="review"]', 'What you\'ve sent and Ben\'s answers are here.', go('review')]], 'staff'],
      ['who', 'Find out who booked or moved an order', ['Press /, type "who moved" and the order number.', 'It answers from the order\'s history.'], [['#nav .navtop', 'Press / to ask. Try: who moved ECO-29061?', go('home')]]],
      ['wtn', 'Get a waste transfer note', ['Open the order. Transfer notes are filed against it.', 'Duty of care lists any that are missing.'], [['#nav [data-v="paperwork"]', 'Duty of care has every transfer note.', go('paperwork')]]],
      ['auto', 'Change what Autopilot may do', ['Autopilot, What Autopilot may do.', 'Per type of message: Off, Create draft, Tap to approve, Automated, or Auto-send under an amount you set.'], [['#nav [data-v="autopilot"]', 'Autopilot. The rules are on the right.', go('autopilot')]], 'ben'],
      ['ping', 'Change how my phone is told', ['Settings, Alerts to your phone.', 'Text, WhatsApp or Telegram.'], [['.side .me', 'Settings is the cog next to your name.', go('home')]], 'ben']
    ];
    function howFor() { var r = me(); return HOW.filter(function (x) { return !x[4] || (x[4] === 'ben' ? r === 'ben' : x[4] === 'staff' ? r !== 'ben' : x[4] === 'nostaff' ? r !== 'tyler' : true); }); }
    function howHtml(sel) {
      var L = howFor();
      return '<div class="ez-how" id="ezHow"><h3>' + ic('message') + 'How do I...?</h3><div class="ez-hq">' + L.map(function (x) { return '<button class="pk sm' + (x[0] === sel ? ' on' : '') + '" data-act="ezHow" data-v="' + x[0] + '">' + h(x[1]) + '</button>'; }).join('') + '</div>' +
        (sel ? (function () { var x = HOW.filter(function (y) { return y[0] === sel; })[0]; return '<div class="ez-ha"><b>' + h(x[1]) + '</b><ol>' + x[2].map(function (s) { return '<li>' + h(s) + '</li>'; }).join('') + '</ol><button class="btn sm pri" data-act="ezShow" data-v="' + x[0] + '">' + ic('play') + 'Show me</button></div>'; })() : '') + '</div>';
    }
    /* How do I sits in the assistant panel, under its greeting, which now uses the right name */
    function inPanel(keys) {
      var box = document.getElementById('skMsgs'); if (!box) return null;
      var g = box.querySelector('.sk-b.bot p'); if (g && /^Hi Ben\./.test(g.textContent) && me() !== 'ben') g.textContent = g.textContent.replace('Hi Ben.', 'Hi ' + window.ECOSTAFF.first() + '.');
      var w = document.getElementById('ezHow');
      if (!w) { var d = document.createElement('div'); d.className = 'sk-b bot ez-howb'; d.innerHTML = howHtml(null); box.appendChild(d); w = document.getElementById('ezHow'); }
      if (keys && !box.querySelector('.ez-keys')) w.insertAdjacentHTML('afterend', '<div class="ez-keys"><h3>' + ic('bolt') + 'Keys</h3><div>' + KEYS.map(function (x) { return '<span><kbd>' + h(x[0]) + '</kbd>' + h(x[1]) + '</span>'; }).join('') + '</div></div>');
      return w;
    }
    function panelOff() { var p = document.getElementById('skPanel'); if (p) p.hidden = true; document.body.classList.remove('sk-on'); }
    var ask0 = A.ask;
    A.ask = function () { var out = ask0.apply(this, arguments); setTimeout(function () { inPanel(false); }, 0); return out; };
    A.ezHow = function (el) { var x = document.getElementById('ezHow'); if (x) { x.outerHTML = howHtml(el.dataset.v); var n = document.getElementById('ezHow'); if (n) n.scrollIntoView({ block: 'nearest' }); } };
    A.ezShow = function (el) { var x = HOW.filter(function (y) { return y[0] === el.dataset.v; })[0]; try { A.close(); } catch (e) {} panelOff(); coach(x[3], 'Show me'); };
    A.ezHelp = function () { A.ask(); setTimeout(function () { var w = inPanel(true); if (w) w.scrollIntoView({ block: 'start' }); }, 30); };

    /* ---------- the guide: built so your team needs no training ---------- */
    var G = window.ECOG;
    G.RUN.easyFirst = function () { try { A.close(); } catch (e) {} if (A.apPhoneClose) A.apPhoneClose(); if (A.cvPhoneClose) A.cvPhoneClose(); window.ECOSTAFF.set('tyler', true); lsSet('eco-first-tyler', null); A.go({ dataset: { v: 'home' } }); firstRun(true); };
    G.RUN.ezStarterOrder = function () {
      endCoach(); try { A.close(); } catch (e) {} if (me() !== 'tyler') window.ECOSTAFF.set('tyler', true); A.go({ dataset: { v: 'home' } });
      A.newOrder(); var txt = 'whit', i = 0;
      function one() { var inp = $('#qoQ'); if (!inp) return; if (i < txt.length) { inp.value += txt.charAt(i++); inp.dispatchEvent(new Event('input', { bubbles: true })); setTimeout(one, 180); return; }
        setTimeout(function () { inp.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })); setTimeout(function () { var x = $('#qoQ'); if (x) x.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })); }, 900); }, 350); }
      setTimeout(one, 400);
    };
    G.RUN.ezHelp = function () { endCoach(); try { A.close(); } catch (e) {} A.ezHelp(); };
    G.RUN.ezHelpClose = function () { panelOff(); };
    G.acts = Object.keys(G.RUN);

    window.ECOEASY = { coach: coach, firstRun: firstRun, how: HOW, howFor: howFor, keys: KEYS, first: FIRST, enhance: enhance };
  }
  start(0);
})();
