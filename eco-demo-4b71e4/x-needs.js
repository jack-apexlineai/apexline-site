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
      function add(k, c, to, what, text, ch, link, o) { o = o || {}; L.push({ k: k, co: c, to: to, what: what, text: text, ch: ch || 'email', link: link || null, pr: o.pr || 3, carry: !!o.carry, did: o.did || '', lab: o.lab || '', act: o.act || '', sum: o.sum || '', note: o.note || '', after: o.after || '', wname: o.wname || '' }); }
      var sg = SIGN[p];
      if (p === 'tyler') {
        /* Ben, 15 Dec: about 95% of the work is on account from customers they already have, mostly direct orders.
           So Tyler's morning is last night's messages, each matched to the account, the site and the usual price,
           the partner picked from the price list and the reply written. One new site needs a price. One regular has gone quiet. */
        var c11 = cust('c11'), c12 = cust('c12');
        var tm = function (c) { return String(c.name || '').split(' ')[0].replace(/\.$/, ''); };
        var bill = function (c) { return BILL(c); };
        var pk = function (pc, it) { try { var r = CS.lookup(pc, it)[0]; return r ? r.sup.name : 'the partner'; } catch (e) { return 'the partner'; } };
        var pw = function (n) { return String(n); };
        var sk8 = { svc: 'skip', size: 8, qty: 1 }, sk6 = { svc: 'skip', size: 6, qty: 1 };
        var pA = pk('WA5 9TS', sk8), pB = pk('LS25 1AB', sk8), pC = pk('L23 0RQ', sk8), pD = pk('PR9 7QD', sk8), pE = pk('L37 2EF', { svc: 'grab', qty: 1 }), pF = pk('PR8 1RX', sk6);
        var each = 0; try { var lk = CS.lookup('PR9 7QD', sk8)[0]; each = lk ? Math.round(lk.sell) : 0; } catch (e) {} if (!each) each = 275;
        add('book', c1.name, c1.contact, '"Can you swap the 8 yard at Callands tomorrow? It\'s full again."', 'Hi ' + first(c1.contact) + ',\n\nNo problem. The swap at Callands phase 2 is booked for 8am tomorrow.\n\n' + sg, 'wa', thr('t1') && { t: 'thread', id: 't1' },
          { pr: 1, lab: 'Exchange', act: 'book', sum: first(c1.contact) + ' at ' + c1.name + ' wants an exchange at Callands phase 2', note: 'Matched: ' + tm(c1) + '\'s account, Callands phase 2, usual price. Partner: ' + pA + '.', did: 'Swap booked at Callands phase 2 for 8am tomorrow, ' + pw(pA) + ' told, ' + first(c1.contact) + ' told. ' + bill(c1) });
        add('reply', c2.name, c2.contact, '"What time is the skip coming on Thursday?"', 'Hi ' + first(c2.contact) + ',\n\nYarebank will be with you on Thursday between 8 and 10. The driver calls 30 minutes out.\n\n' + sg, 'email', job('ECO-29045') && { t: 'job', id: 'ECO-29045' },
          { pr: 1, lab: 'ETA question', act: 'reply', sum: first(c2.contact) + ' at ' + c2.name + ' asks what time Thursday\'s skip arrives', note: 'Answered from the order: Yarebank, Thursday, 8 to 10.', did: 'Reply sent to ' + first(c2.contact) + ': Thursday, 8 to 10' });
        add('book', c11.name, c11.contact, '"Can you collect at Crosby yard? Site\'s finished."', 'Hi ' + first(c11.contact) + ',\n\nCollection at Crosby yard is booked for tomorrow. Thanks for the work on this one.\n\n' + sg, 'wa', null,
          { pr: 2, lab: 'Collection', act: 'book', sum: first(c11.contact) + ' at ' + c11.name + ' wants a collection, site finished', note: 'Matched: ' + tm(c11) + '\'s account, Crosby yard, usual price. Partner: ' + pC + '.', did: 'Collection booked at Crosby yard for tomorrow, ' + pw(pC) + ' told, ' + first(c11.contact) + ' told. ' + bill(c11) });
        add('book', c6.name, c6.contact, '"Same again at Plot 4 please, another 8 yard."', 'Hi ' + first(c6.contact) + ',\n\nSame again is booked: an 8 yard skip at Plot 4, Garforth, tomorrow.\n\n' + sg, 'email', null,
          { pr: 2, lab: 'Repeat order', act: 'book', sum: first(c6.contact) + ' at ' + tm(c6) + ' wants a new 8 yard delivery at Plot 4', note: 'Matched: ' + tm(c6) + '\'s account, Plot 4, Garforth, usual price. Partner: ' + pB + '.', did: '8 yard skip booked at Plot 4, Garforth for tomorrow, ' + pw(pB) + ' told, ' + first(c6.contact) + ' told. ' + bill(c6) });
        add('reply', c12.name, c12.contact, '"We need 10 skips for a new site, Moss Lane in Churchtown."', 'Hi ' + first(c12.contact) + ',\n\nIt\'s \u00a3' + each + ' per skip for the new site. Want them in ASAP, tomorrow, or on a set date?\n\n' + sg, 'wa', null,
          { pr: 2, lab: 'New site quote', act: 'price', wname: first(c12.contact), sum: first(c12.contact) + ' at ' + c12.name + ' wants 10 new skips for a new site', note: 'New site, so a new price: from the PR9 price list. Partner: ' + pD + '.',
            after: '10 skips booked at Moss Lane, Churchtown for tomorrow, ' + pw(pD) + ' told, ' + first(c12.contact) + ' told. ' + bill(c12), did: 'Price sent to ' + first(c12.contact) });
        add('book', c4.name, c4.contact, '"Swap the 6 yard at Marine Drive on Thursday please."', 'Hi ' + first(c4.contact) + ',\n\nThe swap at Marine Drive is booked for Thursday morning.\n\n' + sg, 'wa', null,
          { pr: 2, lab: 'Exchange', act: 'book', sum: first(c4.contact) + ' at ' + c4.name + ' wants an exchange at Marine Drive', note: 'Matched: ' + first(c4.contact) + '\'s account, Marine Drive, usual price. Partner: ' + pF + '.', did: 'Swap booked at Marine Drive for Thursday, ' + pw(pF) + ' told, ' + first(c4.contact) + ' told. ' + bill(c4) });
        add('book', c7.name, c7.contact, '"Same again please, the grab lorry at Formby, Monday 7am."', 'Hi ' + first(c7.contact) + ',\n\nThe grab lorry is booked for Formby, Monday at 7am.\n\n' + sg, 'email', null,
          { pr: 3, lab: 'Repeat order', act: 'book', sum: first(c7.contact) + ' at ' + c7.name + ' wants the grab lorry again, Monday 7am', note: 'Matched: ' + tm(c7) + '\'s account, Formby dunes site, usual price. Partner: ' + pE + '.', did: 'Grab lorry booked at Formby dunes site for Monday 7am, ' + pw(pE) + ' told, ' + first(c7.contact) + ' told. ' + bill(c7) });
        add('reply', c5.name, c5.contact, '"Is Friday still OK for the 6 yard?"', 'Hi ' + first(c5.contact) + ',\n\nYes, Friday is booked for the 6 yard at Surrey Quays Road. The permit is sorted on our side.\n\n' + sg, 'wa', thr('t5') && { t: 'thread', id: 't5' },
          { pr: 3, carry: true, lab: 'Confirmation', act: 'reply', sum: first(c5.contact) + ' at ' + c5.name + ' asks if Friday is still on', note: 'Checked against the order: Friday, 6 yard, permit in place.', did: 'Confirmation sent to ' + first(c5.contact) + ', Friday 6 yard' });
        add('chase', c8.name, c8.contact, 'No order in 6 weeks. Used to order every fortnight.', 'Hi ' + first(c8.contact) + ',\n\nIt\'s been a few weeks. Anything coming up at Kings Heath, or a new job we can help with?\n\n' + sg, 'email', null,
          { pr: 3, carry: true, lab: 'Gone quiet', act: 'reply', note: 'Spotted from the order history.', did: 'Check-in sent to ' + first(c8.contact) });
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
    function Q(p) { if (!CS.S.needs) CS.S.needs = {}; var L = CS.S.needs[p]; if (!L || (L.length && L[0].pr == null) || (p === 'tyler' && L.length && !L.some(function (x) { return x.lab; }))) { CS.S.needs[p] = build(p); CS.save(); } return CS.S.needs[p]; }
    /* how each customer pays for a booking, in plain words: card customers are invoiced now, account customers
       go on their statement (weekly for the ones that asked for it, monthly for the rest) */
    var WEEKLY = { c1: 1 };
    function BILL(c) {
      if (c.terms === 'Card on order') return 'Invoiced now, with a pay by card link.';
      var d = new Date(), short = String(c.name || '').split(' ')[0];
      if (WEEKLY[c.id]) { var f = new Date(d); f.setDate(d.getDate() + ((5 - d.getDay() + 7) % 7 || 7)); return 'Added to ' + short + '\'s account, on ' + f.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'short' }) + '\'s statement.'; }
      var e = new Date(d.getFullYear(), d.getMonth() + 1, 0); return 'Added to ' + short + '\'s account, on the ' + e.getDate() + ' ' + e.toLocaleDateString('en-GB', { month: 'short' }) + ' statement.';
    }
    var BTN = { book: 'Confirm price and book', price: 'Send price and wait for booking' };
    function btnTxt(x) { return BTN[x.act] || 'Send as is'; }
    function waiting(p) { return Q(p).some(function (x) { return x.st === 'waiting'; }); }
    var PR = { 1: 'Urgent', 2: 'High', 3: 'Normal' };
    /* Do it all now: the run for each person, kept in the data so a reload carries on and Start fresh clears it */
    function R(p) { return CS.S.needsRun && CS.S.needsRun[p]; }
    function working(p) { var r = R(p); return !!(r && r.on); }
    function nextUp(p) { var L = Q(p); for (var i = 0; i < L.length; i++) if (L[i].st !== 'sent' && L[i].st !== 'waiting') return L[i]; return null; }
    function find(id) { var L = Q(me()); for (var i = 0; i < L.length; i++) if (L[i].id === id) return L[i]; return null; }
    function stat(x) { var p = me(), nx = working(p) && nextUp(p);
      if (nx && nx.id === x.id) return '<span class="nd-st work"><span class="nd-spin"></span>Working on it</span>';
      if (x.st === 'waiting') return '<span class="nd-st plan">' + ic('clock') + 'Waiting for ' + h(x.wname || first(x.to)) + '</span>';
      if (x.st === 'sent' && x.doneBy) return '<span class="nd-st sent">' + ic('check') + 'Done ' + h(x.sentAt || '') + '</span>';
      if (x.st === 'sent' && (x.act === 'book' || x.act === 'price')) return '<span class="nd-st sent">' + ic('check') + 'Booked ' + h(x.sentAt || '') + '</span>';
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
      var M = L.filter(function (x) { return x.sum; });
      if (M.length) html += '<section class="card nd-sum"><div class="hd"><h2>' + ic('mail') + M.length + ' messages received overnight</h2></div><ul>' + M.map(function (x) {
        return '<li class="' + x.st + '"><button data-act="ndOpen" data-id="' + h(x.id) + '"><span>' + h(x.sum) + '</span>' + (x.st === 'sent' ? '<em class="ok">' + ic('check') + (x.act === 'book' || x.act === 'price' ? 'Booked' : 'Answered') + '</em>' : x.st === 'waiting' ? '<em>' + ic('clock') + 'Waiting for ' + h(x.wname) + '</em>' : '') + '</button></li>';
      }).join('') + '</ul></section>';
      html += '<div class="nd-k">' + ORDER.map(function (k) { var n = L.filter(function (x) { return x.k === k; }).length; return '<div class="nd-kc' + (n ? '' : ' none') + '">' + ic(KIND[k][1]) + '<b>' + (n || 'None') + '</b><span>' + KIND[k][0].toLowerCase() + (n ? '' : ' today') + '</span></div>'; }).join('') + '</div>';
      html += '<section class="card nd-g"><div class="hd"><h2>' + ic('list') + 'Your list today, most important first</h2><span class="tag">' + L.length + '</span></div><ul class="nd-list">' + L.map(function (x, i) {
        return '<li class="nd-i ' + x.st + '" data-id="' + h(x.id) + '"><button class="nd-open" data-act="ndOpen" data-id="' + h(x.id) + '"><span class="nd-tags"><i class="nd-n">' + (i + 1) + '</i><i class="nd-pr p' + x.pr + '">' + PR[x.pr] + '</i>' + (x.lab ? '<i class="nd-lab">' + h(x.lab) + '</i>' : '') + (x.carry ? '<i class="nd-co">Carried over from yesterday</i>' : '') + '</span>' +
          '<b>' + h(x.to) + (x.co && x.co !== x.to ? ' <small>' + h(x.co) + '</small>' : '') + '</b><span>' + h(x.what) + '</span>' +
          (x.note && x.st !== 'sent' ? '<small class="nd-note">' + h(x.note) + '</small>' : '') +
          ((x.st === 'sent' && (x.doneBy || x.act)) || x.st === 'waiting' ? '<span class="nd-did">' + ic(x.st === 'waiting' ? 'clock' : 'check') + h(x.did) + '</span>' : '') + '<em>' + KIND[x.k][2].charAt(0).toUpperCase() + KIND[x.k][2].slice(1) + ', ' + chan(x.ch) + '</em></button>' +
          '<label class="nd-time"><span>Goes out</span><input type="time" data-act="ndNoop" data-id="' + h(x.id) + '" value="' + h(x.at) + '"' + (x.st === 'sent' ? ' disabled' : '') + ' aria-label="Time it goes out"></label>' +
          stat(x) + (x.st === 'sent' || x.st === 'waiting' ? '' : '<button class="btn sm' + (x.act === 'book' || x.act === 'price' ? ' pri' : '') + '" data-act="ndSend" data-id="' + h(x.id) + '">' + ic(x.act === 'book' ? 'check' : 'send') + btnTxt(x) + '</button>') + '</li>';
      }).join('') + '</ul></section>';
      pill();
      return html;
    };
    function redraw() { if (ui.view === 'needs') UI.render(); }
    function sendOne(x) { x.st = 'sent'; x.sentAt = hm(new Date()); }
    var replyT = {};
    function owner(x) { return String(x.id).replace(/\d+$/, ''); }
    function askPrice(x) { x.st = 'waiting'; x.sentAt = hm(new Date()); x.waitTill = Date.now() + 3500; armReply(x); }
    function armReply(x) {
      if (replyT[x.id]) return;
      replyT[x.id] = setTimeout(function () {
        replyT[x.id] = null; var p = owner(x), L = CS.S.needs && CS.S.needs[p]; if (!L) return;
        var y = L.filter(function (z) { return z.id === x.id; })[0]; if (!y || y.st !== 'waiting') return;
        y.st = 'sent'; y.sentAt = hm(new Date()); y.did = y.wname + ': "Tomorrow please". ' + y.after; if (working(p)) y.doneBy = 1;
        CS.save(); redraw(); pill();
        toast('<b>' + h(y.wname) + ' replied: "Tomorrow please".</b> Booked by itself.', 'check');
        if (working(p) && !nextUp(p)) finish(p);
      }, Math.max(300, (x.waitTill || 0) - Date.now()));
    }
    function doItem(x, auto) {
      if (x.act === 'price') { askPrice(x); if (auto) x.doneBy = 0; return 'wait'; }
      sendOne(x); if (auto) x.doneBy = 1; return 'done';
    }
    function finish(p) {
      var r = R(p); if (!r || !r.on) return;
      if (waiting(p)) return;
      r.on = false; r.end = true; CS.save(); redraw(); pill();
      toast('<b>' + NAME[p] + '\'s list is done.</b> ' + Q(p).length + ' of ' + Q(p).length + ', most important first.', 'circle-check');
    }
    A.ndNoop = function () {};
    A.ndSend = function (el) {
      var x = find(el.dataset.id); if (!x || x.st === 'sent' || x.st === 'waiting') return; var r = doItem(x, false); CS.save(); try { A.close(); } catch (e) {} redraw();
      if (r === 'wait') toast('<b>Price sent to ' + h(x.wname) + '.</b> It books itself when she answers.', 'send');
      else if (x.act === 'book') toast('<b>Booked.</b> ' + h(x.did), 'check');
      else toast('<b>Sent to ' + h(first(x.to)) + '.</b> ' + KIND[x.k][2].charAt(0).toUpperCase() + KIND[x.k][2].slice(1) + ' gone, as it was.', 'send');
    };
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
      if (x) doItem(x, true);
      var more = !!nextUp(p);
      CS.save(); redraw(); pill();
      if (more) sched(p); else finish(p);
    }
    A.ndNow = function () {
      var p = me(), n = Q(p).filter(function (x) { return x.st !== 'sent' && x.st !== 'waiting'; }).length; if (!n || working(p)) return;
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
        '<div class="mbd"><p class="nd-mw">' + h(x.what) + ' <em>' + chan(x.ch) + '</em></p>' + (x.note ? '<p class="nd-mn">' + h(x.note) + '</p>' : '') + '<textarea class="nd-tx" id="ndTx" rows="7" aria-label="The message">' + h(x.text) + '</textarea>' +
        '<label class="nd-time big"><span>Goes out at</span><input type="time" id="ndAt" data-id="' + h(x.id) + '" value="' + h(x.at) + '"' + (x.st === 'sent' ? ' disabled' : '') + '></label>' + stat(x) + '</div>' +
        '<div class="mft">' + link + (x.st === 'sent' || x.st === 'waiting' ? '' : '<button class="btn pri" data-act="ndSend" data-id="' + h(x.id) + '">' + ic(x.act === 'book' ? 'check' : 'send') + btnTxt(x) + '</button>') + '</div></div>';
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
    ['ben', 'tyler', 'nicola'].forEach(function (p) { if (working(p)) { sched(p); follow(); } ((CS.S.needs || {})[p] || []).forEach(function (x) { if (x.st === 'waiting') armReply(x); }); });
    pill();
    if (ui.view === 'needs') UI.render();
  }
  start(0);
})();
