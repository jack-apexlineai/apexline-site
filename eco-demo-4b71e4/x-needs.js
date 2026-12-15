/* Needs you today: the human check on the automation, one per person (Jack, 15 Dec).
   When Ben, Tyler or Nicola sign in, everything queued for them today is here: replies drafted, bookings ready,
   statements ready, chases due. Each one opens, the time it goes out can be changed, Send as is sends it now,
   Send all as planned lets the lot go at their times. Tyler's queue never shows money (Jack's rule: no money on staff screens).
   Built from the data the first time it is opened and kept, so a reload shows the same queue. Start fresh rebuilds it.
   Second pass (Jack, 15 Dec): one list, most important first (money at risk and overdue at the top), with a priority marker
   and a tag on anything carried over from yesterday. Do it all now works through the list in that order in the background
   (normally 5 to 10 minutes; here about 20 seconds) while the system stays usable. Its progress is kept, so a reload carries on. */
(function () {
  function start(tries) {
    var UI = window.ECOUI, CS = window.CS;
    if (!(UI && UI.V && UI.A && UI.VIEWS && CS && CS.S && CS.aged && window.ECOSTAFF && window.ECOG && window.ECOG.RUN && window.ic)) { if ((tries || 0) < 300) setTimeout(function () { start((tries || 0) + 1); }, 60); return; }
    if (window.ECONEEDS) return;
    var A = UI.A, ui = UI.ui, ic = window.ic;
    function h(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
    function money(n) { return CS.money(n); }
    function me() { return window.ECOSTAFF.as(); }
    function first(n) { return String(n || '').split(' ')[0]; }
    function toast(t, i) { var b = document.getElementById('toasts'); if (!b) return; var el = document.createElement('div'); el.className = 'toast'; el.innerHTML = ic(i || 'circle-check') + '<span>' + t + '</span>'; b.appendChild(el); setTimeout(function () { el.remove(); }, 3800); }
    function hm(d) { return ('0' + d.getHours()).slice(-2) + ':' + ('0' + d.getMinutes()).slice(-2); }
    var NAME = { ben: 'Ben', tyler: 'Tyler', nicola: 'Nicola' };
    var SIGN = { ben: 'Thanks,\nBen', tyler: 'Thanks, Tyler', nicola: 'Kind regards,\nNicola' };
    var KIND = {
      reply: ['Replies drafted', 'mail', 'reply'],
      book: ['Bookings ready', 'truck', 'booking'],
      stmt: ['Statements ready', 'file-text', 'statement'],
      chase: ['Chases due', 'bell', 'chase']
    };
    var ORDER = ['reply', 'book', 'stmt', 'chase'];
    function cust(id) { return CS.cust(id) || { name: '', contact: '' }; }
    function sup(id) { return CS.sup(id) || { name: '' }; }
    function thr(id) { return (CS.S.threads || []).some(function (t) { return t.id === id; }) ? id : ''; }
    function job(id) { return CS.S.jobs.some(function (j) { return j.id === id; }) ? id : ''; }

    /* the queue for one person, from the data as it stands */
    function build(p) {
      var S = CS.S, L = [], c1 = cust('c1'), c2 = cust('c2'), c4 = cust('c4'), c5 = cust('c5'), c6 = cust('c6'), c7 = cust('c7'), c8 = cust('c8');
      function add(k, c, to, what, text, ch, link, o) { o = o || {}; L.push({ k: k, co: c, to: to, what: what, text: text, ch: ch || 'email', link: link || null, pr: o.pr || 3, carry: !!o.carry, did: o.did || '' }); }
      var sg = SIGN[p];
      if (p === 'tyler') {
        add('reply', c1.name, c1.contact, 'Skip exchange on his site tomorrow', 'Hi ' + first(c1.contact) + ',\n\nThe exchange is booked for tomorrow morning. The driver will call 30 minutes out.\n\n' + sg, 'wa', thr('t1') && { t: 'thread', id: 't1' }, { pr: 2, did: 'Reply sent to ' + first(c1.contact) + ', exchange confirmed' });
        add('reply', c5.name, c5.contact, '6 yard skip, SE16, Friday', 'Hi ' + first(c5.contact) + ',\n\nFriday is fine for the 6 yard skip at SE16 7LL. The permit is sorted on our side. Shall I book it in?\n\n' + sg, 'wa', thr('t5') && { t: 'thread', id: 't5' }, { pr: 3, carry: true, did: 'Reply sent to ' + first(c5.contact) });
        add('reply', c2.name, c2.contact, 'New drop time for the 8 yard skip', 'Hi ' + first(c2.contact) + ',\n\nYarebank can now drop the 8 yard skip on Thursday morning. Does that still work for the site?\n\n' + sg, 'email', job('ECO-29045') && { t: 'job', id: 'ECO-29045' }, { pr: 2, did: 'Reply sent to ' + first(c2.contact) + ', new drop time' });
        add('book', c7.name, c7.contact, 'Grab lorry, Formby site, Monday 7am', 'Booking ready to go: grab lorry, Formby site, Monday 7am. Partner booked, ' + first(c7.contact) + ' told, invoice raised as soon as it goes.', 'email', null, { pr: 2, did: 'Grab lorry booked, partner told, ' + first(c7.contact) + ' confirmed' });
        add('book', c4.name, c4.contact, '8 yard skip, Tuesday', 'Booking ready to go: 8 yard skip, Tuesday, the usual site. Partner booked and ' + first(c4.contact) + ' told when it goes.', 'wa', null, { pr: 3, did: 'Skip booked, partner told, ' + first(c4.contact) + ' confirmed' });
        add('chase', sup('s3').name, 'Martin', 'Confirm ECO-29045', 'Hi Martin,\n\nCan you confirm ECO-29045, the 8 yard skip for Thornfield Homes on Thursday?\n\n' + sg, 'wa', job('ECO-29045') && { t: 'job', id: 'ECO-29045' }, { pr: 1, did: 'Martin asked to confirm ECO-29045' });
        add('chase', c8.name, c8.contact, 'Quote sent last week, no answer', 'Hi ' + first(c8.contact) + ',\n\nJust checking the quote for the roofing strip-out reached you. Happy to hold the date if you want it.\n\n' + sg, 'email', null, { pr: 3, carry: true, did: 'Follow-up sent to ' + first(c8.contact) });
      } else if (p === 'nicola') {
        var owe = S.customers.map(function (c) { var a = CS.aged(c.id); return { c: c, t: (a.total || 0) * 1.2 }; }).filter(function (x) { return x.t > 0; }).sort(function (a, b) { return b.t - a.t; }).slice(0, 3);
        owe.forEach(function (x) { add('stmt', x.c.name, x.c.contact, 'December statement, ' + money(x.t) + ' open', 'Hi ' + first(x.c.contact) + ',\n\nYour December statement is attached: ' + money(x.t) + ' open on the account. Any questions, just reply to this email.\n\n' + sg, 'email', null, { pr: 2, did: 'Statement sent to ' + first(x.c.contact) }); });
        var late = S.invoices.filter(function (v) { return v.status !== 'paid' && v.due < 0; }).sort(function (a, b) { return a.due - b.due; }).slice(0, 3);
        late.forEach(function (v, i) { var c = cust(v.cust), d = -v.due; add('chase', c.name, c.contact, v.id + ', ' + money(v.amount * 1.2) + ', ' + d + ' day' + (d === 1 ? '' : 's') + ' late', 'Hi ' + first(c.contact) + ',\n\n' + v.id + ' for ' + money(v.amount * 1.2) + ' was due ' + d + ' day' + (d === 1 ? '' : 's') + ' ago. Could you let me know when it will be paid?\n\n' + sg, 'email', null, { pr: 1, carry: i === 0, did: 'Chase sent to ' + first(c.contact) + ' for ' + v.id }); });
        add('reply', c2.name, c2.contact, 'Remittance for INV-52207', 'Hi ' + first(c2.contact) + ',\n\nThank you. INV-52207 is marked as paid.\n\n' + sg, 'email', thr('t6') && { t: 'thread', id: 't6' }, { pr: 3, did: 'Marked paid, ' + first(c2.contact) + ' thanked' });
      } else {
        add('reply', 'Hannah Prescott', 'Hannah Prescott', 'Quote request from the website', 'Hi Hannah,\n\nThanks for the request. A price and the earliest date are below, and I can hold it for you until Friday.\n\n' + sg, 'email', thr('t3') && { t: 'thread', id: 't3' }, { pr: 2, carry: true, did: 'Quote sent to Hannah' });
        add('reply', c6.name, c6.contact, 'Rates for next year', 'Hi ' + first(c6.contact) + ',\n\nThanks for the volumes. I will send the new rates over by Friday so you have them before the year starts.\n\n' + sg, 'email', null, { pr: 3, did: 'Reply sent to ' + first(c6.contact) });
        add('book', c6.name, c6.contact, '4 x 40 yard RoRos, over your sign-off limit', 'Booking ready to go: 4 x 40 yard RoRos for ' + c6.name + ', next week. It is over the sign-off limit, so it waits for your OK.', 'email', null, { pr: 1, did: 'Approved and booked, partner told' });
      }
      L.forEach(function (x, i) { x.id = p + i; x.st = 'queued'; });
      /* most important first: money at risk and overdue, then today's jobs, then the rest; the earliest times go to the top */
      L.sort(function (a, b) { return a.pr - b.pr || ORDER.indexOf(a.k) - ORDER.indexOf(b.k); });
      var t = new Date(); t.setSeconds(0, 0); t.setMinutes(t.getMinutes() < 30 ? 30 : 60);
      L.forEach(function (x, i) { var d = new Date(t.getTime() + i * 20 * 60000); if (d.getHours() >= 18) d = new Date(t.getFullYear(), t.getMonth(), t.getDate(), 17, 30); x.at = hm(d); });
      return L;
    }
    function Q(p) { if (!CS.S.needs) CS.S.needs = {}; var L = CS.S.needs[p]; if (!L || (L.length && L[0].pr == null)) { CS.S.needs[p] = build(p); CS.save(); } return CS.S.needs[p]; }
    var PR = { 1: 'Urgent', 2: 'High', 3: 'Normal' };
    /* Do it all now: the run for each person, kept in the data so a reload carries on and Start fresh clears it */
    function R(p) { return CS.S.needsRun && CS.S.needsRun[p]; }
    function working(p) { var r = R(p); return !!(r && r.on); }
    function nextUp(p) { var L = Q(p); for (var i = 0; i < L.length; i++) if (L[i].st !== 'sent') return L[i]; return null; }
    function find(id) { var L = Q(me()); for (var i = 0; i < L.length; i++) if (L[i].id === id) return L[i]; return null; }
    function stat(x) { var p = me(), nx = working(p) && nextUp(p);
      if (nx && nx.id === x.id) return '<span class="nd-st work"><span class="nd-spin"></span>Working on it</span>';
      if (x.st === 'sent' && x.doneBy) return '<span class="nd-st sent">' + ic('check') + 'Done ' + h(x.sentAt || '') + '</span>';
      return x.st === 'sent' ? '<span class="nd-st sent">' + ic('check') + 'Sent ' + h(x.sentAt || '') + '</span>' : x.st === 'planned' ? '<span class="nd-st plan">' + ic('clock') + 'Goes at ' + h(x.at) + '</span>' : '<span class="nd-st">Waiting for you</span>'; }
    function chan(c) { return c === 'wa' ? 'WhatsApp' : 'Email'; }

    UI.V.needs = function () {
      var p = me(), L = Q(p), left = L.filter(function (x) { return x.st === 'queued'; }).length, open = L.filter(function (x) { return x.st !== 'sent'; }).length;
      var done = L.length - open, r = R(p), cta;
      if (working(p)) cta = '<div class="nd-run" role="status"><span class="nd-spin"></span><b>Working through ' + NAME[p] + '\'s list: ' + done + ' of ' + L.length + ' done</b><small>In the background, most important first. Normally 5 to 10 minutes. Carry on using the system.</small></div>';
      else if (open) cta = (left ? '' : '<span class="nd-ok">' + ic('circle-check') + 'All checked. The rest goes at its time.</span>') + '<div class="nd-btns"><button class="btn pri" data-act="ndNow">' + ic('bolt') + 'Do it all now</button>' + (left ? '<button class="btn" data-act="ndAll">' + ic('clock') + 'Send all as planned</button>' : '') + '</div>';
      else cta = '<span class="nd-ok">' + ic('circle-check') + (r && r.end ? NAME[p] + '\'s list done: ' + done + ' of ' + L.length + ', most important first.' : 'All checked. Nothing waiting.') + '</span>';
      var html = '<section class="nd-hero"><div><small>' + ic('sparkles') + 'Queued overnight for ' + NAME[p] + '</small><h1>Needs you today, ' + NAME[p] + '</h1><p>Everything that needs doing today, including anything not done yesterday, most important first. Set a time on any of them, or press Do it all now and it works through the lot in order.</p></div>' +
        '<div class="nd-cta">' + cta + '</div></section>';
      html += '<div class="nd-k">' + ORDER.map(function (k) { var n = L.filter(function (x) { return x.k === k; }).length; return '<div class="nd-kc' + (n ? '' : ' none') + '">' + ic(KIND[k][1]) + '<b>' + (n || 'None') + '</b><span>' + KIND[k][0].toLowerCase() + (n ? '' : ' today') + '</span></div>'; }).join('') + '</div>';
      html += '<section class="card nd-g"><div class="hd"><h2>' + ic('list') + 'Your list today, most important first</h2><span class="tag">' + L.length + '</span></div><ul class="nd-list">' + L.map(function (x, i) {
        return '<li class="nd-i ' + x.st + '" data-id="' + h(x.id) + '"><button class="nd-open" data-act="ndOpen" data-id="' + h(x.id) + '"><span class="nd-tags"><i class="nd-n">' + (i + 1) + '</i><i class="nd-pr p' + x.pr + '">' + PR[x.pr] + '</i>' + (x.carry ? '<i class="nd-co">Carried over from yesterday</i>' : '') + '</span>' +
          '<b>' + h(x.to) + (x.co && x.co !== x.to ? ' <small>' + h(x.co) + '</small>' : '') + '</b><span>' + h(x.what) + '</span>' +
          (x.st === 'sent' && x.doneBy ? '<span class="nd-did">' + ic('check') + h(x.did) + '</span>' : '') + '<em>' + KIND[x.k][2].charAt(0).toUpperCase() + KIND[x.k][2].slice(1) + ', ' + chan(x.ch) + '</em></button>' +
          '<label class="nd-time"><span>Goes out</span><input type="time" data-act="ndNoop" data-id="' + h(x.id) + '" value="' + h(x.at) + '"' + (x.st === 'sent' ? ' disabled' : '') + ' aria-label="Time it goes out"></label>' +
          stat(x) + (x.st === 'sent' ? '' : '<button class="btn sm" data-act="ndSend" data-id="' + h(x.id) + '">' + ic('send') + 'Send as is</button>') + '</li>';
      }).join('') + '</ul></section>';
      pill();
      return html;
    };
    function redraw() { if (ui.view === 'needs') UI.render(); }
    function sendOne(x) { x.st = 'sent'; x.sentAt = hm(new Date()); }
    A.ndNoop = function () {};
    A.ndSend = function (el) { var x = find(el.dataset.id); if (!x) return; sendOne(x); CS.save(); try { A.close(); } catch (e) {} redraw(); toast('<b>Sent to ' + h(first(x.to)) + '.</b> ' + KIND[x.k][2].charAt(0).toUpperCase() + KIND[x.k][2].slice(1) + ' gone, as it was.', 'send'); };
    A.ndAll = function () { var L = Q(me()), n = 0; L.forEach(function (x) { if (x.st === 'queued') { x.st = 'planned'; n++; } }); CS.save(); redraw(); toast('<b>' + n + ' going out as planned.</b> Each one at its time. Change any time until it goes.', 'clock'); };
    /* Do it all now: one item at a time, in list order, then the next. Here about 20 seconds in all. */
    var timers = {};
    function stepMs(n) { return Math.round(Math.min(6000, Math.max(1800, 20000 / Math.max(1, n)))); }
    function sched(p) { var r = R(p); if (!r || !r.on || timers[p]) return; timers[p] = setTimeout(function () { tick(p); }, r.step); }
    /* the background line follows straight away when the page is left, not only when an item finishes */
    var watch = null;
    function follow() { if (watch) return; watch = setInterval(function () { pill(); if (!['ben', 'tyler', 'nicola'].some(working)) { clearInterval(watch); watch = null; } }, 500); }
    function tick(p) {
      timers[p] = null; var r = R(p); if (!r || !r.on) { pill(); return; }
      var x = nextUp(p);
      if (x) { x.st = 'sent'; x.sentAt = hm(new Date()); x.doneBy = 1; }
      var more = !!nextUp(p);
      if (!more) { r.on = false; r.end = true; }
      CS.save(); redraw(); pill();
      if (more) sched(p);
      else toast('<b>' + NAME[p] + '\'s list is done.</b> ' + Q(p).length + ' of ' + Q(p).length + ', most important first.', 'circle-check');
    }
    A.ndNow = function () {
      var p = me(), n = Q(p).filter(function (x) { return x.st !== 'sent'; }).length; if (!n || working(p)) return;
      if (!CS.S.needsRun) CS.S.needsRun = {};
      CS.S.needsRun[p] = { on: true, step: stepMs(n) }; CS.save(); redraw(); pill(); sched(p); follow();
      toast('<b>Working through ' + NAME[p] + '\'s list.</b> Most important first, in the background. Carry on using the system.', 'zap');
    };
    /* a small line top right while a list is being worked through and that page isn't open */
    function pill() {
      var el = document.getElementById('ndPill'), on = ['ben', 'tyler', 'nicola'].filter(working), here = ui.view === 'needs' ? me() : '';
      on = on.filter(function (p) { return p !== here; });
      if (!on.length) { if (el) el.remove(); return; }
      if (!el) { el = document.createElement('button'); el.id = 'ndPill'; el.setAttribute('data-act', 'ndPillGo'); document.body.appendChild(el); }
      var p = on[0], L = Q(p), d = L.filter(function (x) { return x.st === 'sent'; }).length;
      el.setAttribute('data-p', p); el.innerHTML = '<span class="nd-spin"></span>Working through ' + NAME[p] + '\'s list: ' + d + ' of ' + L.length + ' done';
    }
    A.ndPillGo = function (el) { var p = el.getAttribute('data-p'); if (p) as(p); };
    A.ndOpen = function (el) {
      var x = find(el.dataset.id); if (!x) return;
      var link = x.link ? '<button class="btn" data-act="ndLink" data-id="' + h(x.id) + '">' + ic(x.link.t === 'job' ? 'truck' : 'inbox') + (x.link.t === 'job' ? 'Open the order' : 'Open the conversation') + '</button>' : '';
      document.getElementById('layer').innerHTML = '<div class="scrim" data-act="close"></div><div class="modal nd-m" role="dialog" aria-label="' + h(KIND[x.k][0]) + '"><div class="mhd"><h2>' + ic(KIND[x.k][1]) + h(x.to) + (x.co && x.co !== x.to ? ', ' + h(x.co) : '') + '</h2><button class="x" data-act="close" aria-label="Close">' + ic('x') + '</button></div>' +
        '<div class="mbd"><p class="nd-mw">' + h(x.what) + ' <em>' + chan(x.ch) + '</em></p><textarea class="nd-tx" id="ndTx" rows="7" aria-label="The message">' + h(x.text) + '</textarea>' +
        '<label class="nd-time big"><span>Goes out at</span><input type="time" id="ndAt" data-id="' + h(x.id) + '" value="' + h(x.at) + '"' + (x.st === 'sent' ? ' disabled' : '') + '></label>' + stat(x) + '</div>' +
        '<div class="mft">' + link + (x.st === 'sent' ? '' : '<button class="btn pri" data-act="ndSend" data-id="' + h(x.id) + '">' + ic('send') + 'Send as is</button>') + '</div></div>';
      var tx = document.getElementById('ndTx'); if (tx) tx.addEventListener('change', function () { x.text = tx.value; CS.save(); });
    };
    A.ndLink = function (el) { var x = find(el.dataset.id); if (!x || !x.link) return; try { A.close(); } catch (e) {} if (x.link.t === 'job') A.openJob({ dataset: { id: x.link.id } }); else A.openThread({ dataset: { id: x.link.id } }); };
    /* the time pickers: a change is saved and said back */
    document.addEventListener('change', function (e) {
      var t = e.target; if (!t || t.type !== 'time' || !(t.closest('.nd-i') || t.id === 'ndAt')) return;
      var x = find(t.dataset.id); if (!x || !t.value) return;
      x.at = t.value; if (x.st === 'queued') x.st = 'planned'; CS.save();
      toast('<b>Goes out at ' + h(x.at) + '.</b> ' + h(first(x.to)) + '\'s ' + KIND[x.k][2] + ' waits till then.', 'clock');
      if (t.id !== 'ndAt') redraw(); else { var s = t.parentNode.nextElementSibling; if (s && s.classList.contains('nd-st')) s.outerHTML = stat(x); }
    }, true);

    /* in the menu, at the top of Work, for all three logins */
    if (!UI.VIEWS.some(function (v) { return v.k === 'needs'; })) {
      var at = UI.VIEWS.map(function (v) { return v.k; }).indexOf('review');
      UI.VIEWS.splice(at < 0 ? 1 : at, 0, { k: 'needs', g: 'Work', n: 'Needs you today', ic: 'bell', sub: 'Everything queued for you today: check it, change the time, or let it go' });
    }
    function as(p) { try { A.close(); } catch (e) {} if (me() !== p) window.ECOSTAFF.set(p, true); A.go({ dataset: { v: 'needs' } }); window.scrollTo(0, 0); }
    var G = window.ECOG.RUN;
    G.ndBen = function () { as('ben'); };
    G.ndTyler = function () { as('tyler'); };
    G.ndNicola = function () { as('nicola'); };
    window.ECONEEDS = { queue: Q, build: build, working: working };
    /* a reload part way through carries on where it was */
    ['ben', 'tyler', 'nicola'].forEach(function (p) { if (working(p)) { sched(p); follow(); } });
    pill();
    if (ui.view === 'needs') UI.render();
  }
  start(0);
})();
