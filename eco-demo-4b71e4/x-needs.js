/* Needs you today: the human check on the automation, one per person (Jack, 15 Dec).
   When Ben, Tyler or Nicola sign in, everything queued for them today is here: replies drafted, bookings ready,
   statements ready, chases due. Each one opens, the time it goes out can be changed, Send as is sends it now,
   Send all as planned lets the lot go at their times. Tyler's queue never shows money (Jack's rule: no money on staff screens).
   Built from the data the first time it is opened and kept, so a reload shows the same queue. Start fresh rebuilds it. */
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
      function add(k, c, to, what, text, ch, link) { L.push({ k: k, co: c, to: to, what: what, text: text, ch: ch || 'email', link: link || null }); }
      var sg = SIGN[p];
      if (p === 'tyler') {
        add('reply', c1.name, c1.contact, 'Skip exchange on his site tomorrow', 'Hi ' + first(c1.contact) + ',\n\nThe exchange is booked for tomorrow morning. The driver will call 30 minutes out.\n\n' + sg, 'wa', thr('t1') && { t: 'thread', id: 't1' });
        add('reply', c5.name, c5.contact, '6 yard skip, SE16, Friday', 'Hi ' + first(c5.contact) + ',\n\nFriday is fine for the 6 yard skip at SE16 7LL. The permit is sorted on our side. Shall I book it in?\n\n' + sg, 'wa', thr('t5') && { t: 'thread', id: 't5' });
        add('reply', c2.name, c2.contact, 'New drop time for the 8 yard skip', 'Hi ' + first(c2.contact) + ',\n\nYarebank can now drop the 8 yard skip on Thursday morning. Does that still work for the site?\n\n' + sg, 'email', job('ECO-29045') && { t: 'job', id: 'ECO-29045' });
        add('book', c7.name, c7.contact, 'Grab lorry, Formby site, Monday 7am', 'Booking ready to go: grab lorry, Formby site, Monday 7am. Partner booked, ' + first(c7.contact) + ' told, invoice raised as soon as it goes.', 'email');
        add('book', c4.name, c4.contact, '8 yard skip, Tuesday', 'Booking ready to go: 8 yard skip, Tuesday, the usual site. Partner booked and ' + first(c4.contact) + ' told when it goes.', 'wa');
        add('chase', sup('s3').name, 'Martin', 'Confirm ECO-29045', 'Hi Martin,\n\nCan you confirm ECO-29045, the 8 yard skip for Thornfield Homes on Thursday?\n\n' + sg, 'wa', job('ECO-29045') && { t: 'job', id: 'ECO-29045' });
        add('chase', c8.name, c8.contact, 'Quote sent last week, no answer', 'Hi ' + first(c8.contact) + ',\n\nJust checking the quote for the roofing strip-out reached you. Happy to hold the date if you want it.\n\n' + sg, 'email');
      } else if (p === 'nicola') {
        var owe = S.customers.map(function (c) { var a = CS.aged(c.id); return { c: c, t: (a.total || 0) * 1.2 }; }).filter(function (x) { return x.t > 0; }).sort(function (a, b) { return b.t - a.t; }).slice(0, 3);
        owe.forEach(function (x) { add('stmt', x.c.name, x.c.contact, 'December statement, ' + money(x.t) + ' open', 'Hi ' + first(x.c.contact) + ',\n\nYour December statement is attached: ' + money(x.t) + ' open on the account. Any questions, just reply to this email.\n\n' + sg, 'email'); });
        var late = S.invoices.filter(function (v) { return v.status !== 'paid' && v.due < 0; }).sort(function (a, b) { return a.due - b.due; }).slice(0, 3);
        late.forEach(function (v) { var c = cust(v.cust), d = -v.due; add('chase', c.name, c.contact, v.id + ', ' + money(v.amount * 1.2) + ', ' + d + ' day' + (d === 1 ? '' : 's') + ' late', 'Hi ' + first(c.contact) + ',\n\n' + v.id + ' for ' + money(v.amount * 1.2) + ' was due ' + d + ' day' + (d === 1 ? '' : 's') + ' ago. Could you let me know when it will be paid?\n\n' + sg, 'email'); });
        add('reply', c2.name, c2.contact, 'Remittance for INV-52207', 'Hi ' + first(c2.contact) + ',\n\nThank you. INV-52207 is marked as paid.\n\n' + sg, 'email', thr('t6') && { t: 'thread', id: 't6' });
      } else {
        add('reply', 'Hannah Prescott', 'Hannah Prescott', 'Quote request from the website', 'Hi Hannah,\n\nThanks for the request. A price and the earliest date are below, and I can hold it for you until Friday.\n\n' + sg, 'email', thr('t3') && { t: 'thread', id: 't3' });
        add('reply', c6.name, c6.contact, 'Rates for next year', 'Hi ' + first(c6.contact) + ',\n\nThanks for the volumes. I will send the new rates over by Friday so you have them before the year starts.\n\n' + sg, 'email');
        add('book', c6.name, c6.contact, '4 x 40 yard RoRos, over your sign-off limit', 'Booking ready to go: 4 x 40 yard RoRos for ' + c6.name + ', next week. It is over the sign-off limit, so it waits for your OK.', 'email');
      }
      var t = new Date(); t.setSeconds(0, 0); t.setMinutes(t.getMinutes() < 30 ? 30 : 60);
      L.forEach(function (x, i) { var d = new Date(t.getTime() + i * 20 * 60000); if (d.getHours() >= 18) d = new Date(t.getFullYear(), t.getMonth(), t.getDate(), 17, 30); x.id = p + i; x.at = hm(d); x.st = 'queued'; });
      L.sort(function (a, b) { return ORDER.indexOf(a.k) - ORDER.indexOf(b.k); });
      return L;
    }
    function Q(p) { if (!CS.S.needs) CS.S.needs = {}; if (!CS.S.needs[p]) { CS.S.needs[p] = build(p); CS.save(); } return CS.S.needs[p]; }
    function find(id) { var L = Q(me()); for (var i = 0; i < L.length; i++) if (L[i].id === id) return L[i]; return null; }
    function stat(x) { return x.st === 'sent' ? '<span class="nd-st sent">' + ic('check') + 'Sent ' + h(x.sentAt || '') + '</span>' : x.st === 'planned' ? '<span class="nd-st plan">' + ic('clock') + 'Goes at ' + h(x.at) + '</span>' : '<span class="nd-st">Waiting for you</span>'; }
    function chan(c) { return c === 'wa' ? 'WhatsApp' : 'Email'; }

    UI.V.needs = function () {
      var p = me(), L = Q(p), left = L.filter(function (x) { return x.st === 'queued'; }).length;
      var html = '<section class="nd-hero"><div><small>' + ic('sparkles') + 'Queued overnight for ' + NAME[p] + '</small><h1>Needs you today, ' + NAME[p] + '</h1><p>Everything the system has ready for you today. Open any one, change the time it goes out, send it now, or let the lot go as planned.</p></div>' +
        '<div class="nd-cta">' + (left ? '<button class="btn pri" data-act="ndAll">' + ic('check') + 'Send all as planned</button>' : '<span class="nd-ok">' + ic('circle-check') + 'All checked. Nothing waiting.</span>') + '</div></section>';
      html += '<div class="nd-k">' + ORDER.map(function (k) { var n = L.filter(function (x) { return x.k === k; }).length; return '<div class="nd-kc' + (n ? '' : ' none') + '">' + ic(KIND[k][1]) + '<b>' + (n || 'None') + '</b><span>' + KIND[k][0].toLowerCase() + (n ? '' : ' today') + '</span></div>'; }).join('') + '</div>';
      ORDER.forEach(function (k) {
        var G = L.filter(function (x) { return x.k === k; }); if (!G.length) return;
        html += '<section class="card nd-g"><div class="hd"><h2>' + ic(KIND[k][1]) + KIND[k][0] + '</h2><span class="tag">' + G.length + '</span></div><ul class="nd-list">' + G.map(function (x) {
          return '<li class="nd-i ' + x.st + '" data-id="' + h(x.id) + '"><button class="nd-open" data-act="ndOpen" data-id="' + h(x.id) + '"><b>' + h(x.to) + (x.co && x.co !== x.to ? ' <small>' + h(x.co) + '</small>' : '') + '</b><span>' + h(x.what) + '</span><em>' + chan(x.ch) + '</em></button>' +
            '<label class="nd-time"><span>Goes out</span><input type="time" data-act="ndNoop" data-id="' + h(x.id) + '" value="' + h(x.at) + '"' + (x.st === 'sent' ? ' disabled' : '') + ' aria-label="Time it goes out"></label>' +
            stat(x) + (x.st === 'sent' ? '' : '<button class="btn sm" data-act="ndSend" data-id="' + h(x.id) + '">' + ic('send') + 'Send as is</button>') + '</li>';
        }).join('') + '</ul></section>';
      });
      return html;
    };
    function redraw() { if (ui.view === 'needs') UI.render(); }
    function sendOne(x) { x.st = 'sent'; x.sentAt = hm(new Date()); }
    A.ndNoop = function () {};
    A.ndSend = function (el) { var x = find(el.dataset.id); if (!x) return; sendOne(x); CS.save(); try { A.close(); } catch (e) {} redraw(); toast('<b>Sent to ' + h(first(x.to)) + '.</b> ' + KIND[x.k][2].charAt(0).toUpperCase() + KIND[x.k][2].slice(1) + ' gone, as it was.', 'send'); };
    A.ndAll = function () { var L = Q(me()), n = 0; L.forEach(function (x) { if (x.st === 'queued') { x.st = 'planned'; n++; } }); CS.save(); redraw(); toast('<b>' + n + ' going out as planned.</b> Each one at its time. Change any time until it goes.', 'clock'); };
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
    window.ECONEEDS = { queue: Q, build: build };
    if (ui.view === 'needs') UI.render();
  }
  start(0);
})();
