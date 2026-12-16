/* How to, on every main screen (Jack, 14 Dec: "no training is a wow feature in itself, chuck in how-to videos/steps for each section").
   A How to button at the top of each section opens that section's short guides. Show me walks through the real buttons on screen,
   one at a time, using the same pointer as How do I. Each guide has a slot for a one minute screen recording (vid), shown only
   once a recording is added. */
(function () {
  function start(tries) {
    var UI = window.ECOUI, CS = window.CS;
    if (!(UI && UI.A && UI.V && CS && CS.S && window.ECOSTAFF && window.ECOEASY && window.ECOEASY.coach)) { if ((tries || 0) < 200) setTimeout(function () { start((tries || 0) + 1); }, 60); return; }
    var A = UI.A, ui = UI.ui, ic = window.ic || function () { return ''; };
    function h(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
    function me() { return window.ECOSTAFF.as(); }
    function V(a, v) { return '#view [data-act="' + a + '"]' + (v ? '[data-v="' + v + '"]' : ''); }

    /* section: [name, guides]. A guide: { k, t, s: [[where, what to do]], who (optional: ben, staff, notyler), vid: '' } */
    var HT = {
      home: ['Home', [
        { k: 'order', t: 'Place an order in seconds', s: [['[data-act="newOrder"]', 'Press New order, or O on the keyboard.'], ['[data-act="newOrder"]', 'Type three letters of the customer, Enter. Their last order is ready. Enter again books it.']], who: 'notnicola' },
        { k: 'out', t: 'Say you are out', s: [[V('ezMe') + ' || .cv-strip || [data-act="ezMe"] || ' + V('go', 'cover'), 'Tap your own name. Pick when you are back. Your messages go to whoever is in.']], who: 'ben' },
        { k: 'gone', t: 'Win back a customer gone quiet', s: [[V('rlMsg') + ' || ' + V('rlRing'), 'Customers gone quiet are listed with how long since their last order. Message writes the check-in in your words. Ring dials them.']], who: 'tyler' },
        { k: 'chase', t: 'Send today\'s chases', s: [[V('finSend'), 'Each late customer has the chase already written. Send.'], [V('finEdit'), 'Edit first if you want to change a word.']], who: 'nicola' }]],
      inbox: ['Inbox', [
        { k: 'reply', t: 'Answer a message', s: [[V('sel'), 'Tap a message. It is already read, and the reply is written in your words.'], [V('tab', 'needs'), 'Needs you shows only what a person has to look at.']] },
        { k: 'team', t: 'Pass a message to the team', s: [[V('tcOpen'), 'Team: send it to whoever should pick it up.']] }]],
      orders: ['Orders', [
        { k: 'move', t: 'Move an order to another day', s: [[V('sxGo', 'plan'), 'Week planner. Drag the card to the new day, then confirm. Partner and customer are told.']] },
        { k: 'find', t: 'Find an order', s: [['#q || [data-act="search"] || header.top', 'Type the order number, customer, site or postcode. Enter opens the first match.']] }]],
      quotes: ['Quotes', [
        { k: 'chase', t: 'Follow up a quote', s: [[V('chaseQuote') + ' || ' + V('openQuote'), 'Quotes with no answer are listed. Chase sends the follow-up in your words.']] },
        { k: 'book', t: 'Turn a quote into an order', s: [[V('qoFromQuote') + ' || ' + V('openQuote'), 'Place order fills everything in at the quoted price.']] }]],
      handsfree: ['Hands-free', [
        { k: 'run', t: 'Let it work through your day', s: [[V('rnPlay') + ' || #view .rn .btn', 'Press Run. It lists what is open, reads the last 7 days of messages and does everything nobody has done yet.'], ['#view .rn-items || #view .rn-st || #view .rn', 'Each line says what it did. Open one to see what it sent, in your words.']], who: 'notben' },
        { k: 'pack', t: 'Read your overnight report', s: [['#view .rn-pack || #view .rn', 'Built overnight. Tap any number to see the orders under it.']], who: 'ben' },
        { k: 'auto', t: 'Switch booking to fully automatic', s: [[V('rnMode', 'tap'), 'To start with, each order by message waits for one tap.'], [V('rnMode', 'auto'), 'Once you trust it, Fully automatic books it as soon as the customer says yes.']], who: 'tyler' }]],
      supin: ['Supplier inbox', [
        { k: 'xero', t: 'Send clean supplier invoices to Xero', s: [[V('siOpen'), 'Each email is already read. Open one to see every line matched to its purchase order.'], [V('siDoAll'), 'Do all actions: clean invoices go to Xero, price lists are accepted. Only what needs a decision stays here.'], [V('siTab', 'xero'), 'Xero, bills to pay: coded, with the PDF attached.']] },
        { k: 'rule', t: 'Choose how close is close enough', s: [[V('siRule'), 'Pick how far an invoice can be off and still go through by itself.']] }]],
      supportal: ['Partner portal', [
        { k: 'see', t: 'See what a partner sees', s: [[V('spPick'), 'Pick a partner. This is their own login: confirm orders, upload tickets and transfer notes, send prices and invoices.']] }]],
      money: ['Money', [
        { k: 'recharge', t: 'Recharge a partner extra', s: [[V('recharge') + ' || ' + V('rechargeAll'), 'Extras a partner billed that the customer has not been charged. Recharge adds them to the customer\'s invoice.']] },
        { k: 'paid', t: 'Mark an invoice paid', s: [[V('markPaid'), 'Paid. Xero is updated too.'], [V('remind'), 'Or Remind sends the invoice again with a nudge.']] }]],
      credit: ['Credit control', [
        { k: 'stop', t: 'Put an account on stop', s: [[V('stopToggle'), 'Put on stop. Nobody can book for them by accident until it is lifted.']] }]],
      chasing: ['Chasing', [
        { k: 'wtn', t: 'Chase transfer notes', s: [[V('chaseAllWtn') + ' || ' + V('chaseWtn'), 'Chase all sends one message to each partner with every note they owe.'], [V('toggle'), 'Or switch on auto chase and it does it by itself.']] }]],
      customers: ['Customers', [
        { k: 'account', t: 'Open a trade account', s: [[V('newAccount'), 'Name, contact, postcode. It checks them and the account is ready.']] },
        { k: 'link', t: 'See what a customer sees', s: [[V('custLink'), 'Their own portal: book, swap, collect, download their tickets and transfer notes.']] }]],
      autopilot: ['Autopilot', [
        { k: 'rules', t: 'Choose what Autopilot may do', s: [[V('apMode', 'tap'), 'For each type of message: Off, Create draft, Tap to approve, Automated, or Auto-send under an amount you set.'], [V('apConf', '90'), 'Under this sure, it goes to a person.']], who: 'ben' }]],
      style: ['Templates and writing style', [
        { k: 'teach', t: 'Teach it how you write', s: [['#view textarea[data-sy]', 'Read the message, type what you would send back. Five answers is enough to start.'], [V('syTry'), 'Try it on something new: a plain message next to the same one in your words.']] }]],
      purchasing: ['Purchasing', [
        { k: 'xero', t: 'Send checked invoices to Xero', s: [[V('puOpen'), 'Every supplier invoice checked against its order.'], [V('puXeroAll'), 'Send the checked ones to Xero.']] }]],
      bills: ['Bill check', [
        { k: 'stmt', t: 'Check a partner statement', s: [[V('billSample'), 'Read their statement. Lines that do not match what you booked go red, with the query written.']] }]]
    };
    function fits(g) { var r = me(); return !g.who || (g.who === 'ben' ? r === 'ben' : g.who === 'notben' ? r !== 'ben' : g.who === 'notyler' ? r !== 'tyler' : g.who === 'notnicola' ? r !== 'nicola' : r === g.who); }
    function guides(v) { var x = HT[v]; return x ? x[1].filter(fits) : []; }

    /* the button, top right of each section that has guides */
    function place() {
      var vw = document.getElementById('view'); if (!vw) return;
      var old = document.getElementById('htBtn');
      if (!guides(ui.view).length) { if (old) old.remove(); return; }
      if (old && old.parentNode === vw) return; if (old) old.remove();
      var b = document.createElement('div'); b.id = 'htBtn'; b.className = 'ht-row';
      b.innerHTML = '<button class="ht-btn" data-act="htOpen">' + ic('list') + '<span>How to</span></button>';
      vw.insertBefore(b, vw.firstChild);
    }
    /* the app redraws #view in many places, so put the button back whenever it goes */
    var lastV = null;
    new MutationObserver(function () { var b = document.getElementById('htBtn'); if (!b || lastV !== ui.view || b.parentNode !== document.getElementById('view')) { lastV = ui.view; try { place(); } catch (e) {} } })
      .observe(document.getElementById('view') || document.body, { childList: true });

    function panel(v, open) {
      var L = guides(v), sec = HT[v];
      return '<div class="ht-sc" data-act="htClose"></div><aside class="ht-p" role="dialog" aria-label="How to"><div class="ht-hd"><b>' + ic('list') + 'How to: ' + h(sec[0]) + '</b><button class="iconbtn" data-act="htClose" aria-label="Close">' + ic('x') + '</button></div>' +
        '<p class="ht-in">Short and on the real screen. Show me points at each button in turn.</p>' +
        L.map(function (g) {
          return '<section class="ht-g' + (g.k === open ? ' on' : '') + '"><button class="ht-gt" data-act="htPick" data-k="' + g.k + '"><span>' + h(g.t) + '</span><small>' + g.s.length + ' step' + (g.s.length > 1 ? 's' : '') + '</small></button>' +
            (g.k === open ? '<ol>' + g.s.map(function (s) { return '<li>' + h(s[1]) + '</li>'; }).join('') + '</ol>' +
              (g.vid ? '<video class="ht-v" src="' + h(g.vid) + '" controls preload="none"></video>' : '') +
              '<button class="btn pri sm" data-act="htShow" data-k="' + g.k + '">' + ic('play') + 'Show me</button>' : '') + '</section>';
        }).join('') + '</aside>';
    }
    function draw(open) { var w = document.getElementById('htWrap'); if (!w) { w = document.createElement('div'); w.id = 'htWrap'; document.body.appendChild(w); } w.innerHTML = panel(ui.view, open); }
    A.htOpen = function () { var L = guides(ui.view); if (!L.length) return; draw(L[0].k); };
    A.htPick = function (el) { draw(el.dataset.k); };
    A.htClose = function () { var w = document.getElementById('htWrap'); if (w) w.remove(); };
    A.htShow = function (el) {
      var g = guides(ui.view).filter(function (x) { return x.k === el.dataset.k; })[0]; if (!g) return;
      A.htClose(); window.ECOEASY.coach(g.s.map(function (s) { return [s[0], s[1]]; }), g.t);
    };
    window.ECOHOWTO = { sections: HT, guides: guides };

    /* the guide step: no training needed, shown with How to */
    var G = window.ECOG;
    if (G && G.RUN) {
      G.RUN.htDemo = function () { try { A.close(); } catch (e) {} A.htClose(); window.ECOSTAFF.set('tyler', true); A.go({ dataset: { v: 'quotes' } }); window.scrollTo(0, 0); setTimeout(function () { A.htOpen(); }, 300); };
      G.RUN.htSupin = function () { try { A.close(); } catch (e) {} A.htClose(); window.ECOSTAFF.set('nicola', true); A.go({ dataset: { v: 'supin' } }); window.scrollTo(0, 0); setTimeout(function () { A.htOpen(); }, 300); };
    }
    try { place(); } catch (e) {}
  }
  start(0);
})();
