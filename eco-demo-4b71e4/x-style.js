/* Templates and writing style (Jack, 12 Dec): each person answers 20 to 30 everyday situations in their own words, like an open
   chat ("Customer just said...", "Supplier just said..."). The system learns how they write from those answers: how they open,
   how they sign off, how long, how formal, the phrases they use, saying sorry first when it has gone wrong. Every message the
   system writes for them (Autopilot replies, chasers, reminders, the hands-free runs, the standard templates) then reads like them.
   Tyler's are filled in. Nicola's and Ben's are offered on Home until they do theirs. Settings, Templates and writing style. */
(function () {
  function start(tries) {
    var UI = window.ECOUI, CS = window.CS;
    if (!(UI && UI.V && UI.A && UI.VIEWS && CS && CS.S && window.ECOSTAFF && window.ECONAV && UI.V.home)) { if ((tries || 0) < 300) setTimeout(function () { start((tries || 0) + 1); }, 60); return; }
    if (window.ECOSTYLE) return;
    var A = UI.A, ui = UI.ui, ic = window.ic;
    function h(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
    function me() { return window.ECOSTAFF.as(); }
    function toast(t, i) { var b = document.getElementById('toasts'); if (!b) return; var el = document.createElement('div'); el.className = 'toast'; el.innerHTML = ic(i || 'circle-check') + '<span>' + t + '</span>'; b.appendChild(el); setTimeout(function () { el.remove(); }, 4600); }
    var NAME = { tyler: 'Tyler', nicola: 'Nicola', ben: 'Ben' };

    /* ---------- the situations, written like an open chat ---------- */
    function S(id, who, ctx, said) { return { id: id, who: who, ctx: ctx, said: said }; }
    var SCN = {
      tyler: [
        S('t1', 'Customer', 'Craig Whitlow, a regular groundworker, on WhatsApp', 'can you swap the 8 yarder at Sankey Valley tomorrow? its full to the brim'),
        S('t2', 'Customer', 'A new builder, first time asking, by email', 'What size skip do I need for a kitchen strip out?'),
        S('t3', 'Customer', 'Lisa, on WhatsApp, 10:25', 'Where\'s the skip? It was meant to be here by 10'),
        S('t4', 'Supplier', 'Sarah at Mersey Valley Skips, on WhatsApp', 'Can\'t do Thursday for Birkdale, driver off. Friday AM ok?'),
        S('t5', 'Customer', 'Rosie, the QS on the Callands job, by email', 'Can you send all the transfer notes for November for Callands please?'),
        S('t6', 'Customer', 'Mark, on WhatsApp, not happy', 'Second time your driver has blocked the neighbour\'s drive'),
        S('t7', 'You need to', 'Dean at Calderway still has not sent the transfer note for ECO-28807. It is 8 days late', 'Message Dean'),
        S('t8', 'You need to', 'You sent Hannah a price for a 12 yarder 4 days ago. No reply', 'Follow Hannah up'),
        S('t9', 'You need to', 'Paul at Ashdown used to order every week. Nothing for 6 weeks', 'Check in with Paul'),
        S('t10', 'Customer', 'Neil, on WhatsApp', 'Can we get the skip collected Friday, job\'s finished'),
        S('t11', 'Supplier', 'Sarah at Mersey Valley, by email', 'Delivered ECO-29043, on the drive as asked'),
        S('t12', 'Customer', 'A builder in Leeds, on WhatsApp', 'Can you do a grab load of muck away in Leeds this week?'),
        S('t13', 'Customer', 'Sophie, by email', 'Can the skip go on the road? No room on the drive'),
        S('t14', 'Supplier', 'Martin at Yarebank, by email', 'Heads up, we\'re not covering CH postcodes from January'),
        S('t15', 'Customer', 'Rob, after you sent him the details', 'Yes go ahead and book it for Monday'),
        S('t16', 'Customer', 'Jo, on WhatsApp', 'Can you put a lock on the skip? People keep dumping in it'),
        S('t17', 'You need to', 'Kev has not confirmed the purchase order for tomorrow 8am. It went 2 hours ago', 'Chase Kev'),
        S('t18', 'Customer', 'Steve, on the phone then WhatsApp', 'The skip was overweight? Nobody told us there was a limit'),
        S('t19', 'Colleague', 'Ellie, on the office chat', 'Customer on the phone wants to know when the grab\'s coming at Garforth'),
        S('t20', 'Customer', 'Claire, by email', 'Can you send the invoices to our accounts team instead of me?'),
        S('t21', 'Supplier', 'Dean at Northway, on WhatsApp', 'What time does the site open for the swap?'),
        S('t22', 'Customer', 'Gav, on WhatsApp', 'All done here, can you collect?'),
        S('t23', 'Customer', 'Lee, on WhatsApp', 'You\'ve sent a 6 yarder, we ordered an 8'),
        S('t24', 'Customer', 'Sam, a new enquiry by email', 'Do you do welfare units?')
      ],
      nicola: [
        S('n1', 'Customer', 'Thornfield Homes accounts, by email', 'Payment for INV-52206 goes out on Friday\'s run'),
        S('n2', 'Customer', 'A site manager, by email', 'We don\'t recognise INV-52219, what is it for?'),
        S('n3', 'Customer', 'Ashdown Fit-Out, by email', 'Can you send us a statement? Our year end is Friday'),
        S('n4', 'Supplier', 'Paula at Tamebridge, by email', 'Please find attached our November statement'),
        S('n5', 'You need to', 'Riverlight agreed a credit for the overweight on RL-88412 eight days ago. Nothing has come', 'Chase the credit note'),
        S('n6', 'You need to', 'Whitlow Groundworks are 19 days over and over their limit', 'Tell them the account goes on stop'),
        S('n7', 'Customer', 'A card customer, by text', 'My card got declined, can I pay another way?'),
        S('n8', 'Customer', 'Prescott and Rowe, by email', 'Your invoice needs our PO number on it or it won\'t get paid'),
        S('n9', 'Supplier', 'Ray at Riverlight, by email', 'You\'ve short paid us £35 on RL-88412'),
        S('n10', 'Customer', 'Ashdown Fit-Out, by email', 'We\'ve lost INV-52204, can you resend it?'),
        S('n11', 'You need to', 'INV-52210 is 19 days overdue. Two reminders have gone', 'Send the final reminder'),
        S('n12', 'Customer', 'A new account customer, by email', 'What are your payment terms?'),
        S('n13', 'Supplier', 'Nina at Aireside, by email', 'Can you pay us weekly instead of monthly?'),
        S('n14', 'Customer', 'Craig Whitlow, on WhatsApp', 'Paid that one this morning'),
        S('n15', 'You need to', 'A payment of £2,328 came in with no reference', 'Ask the customer what it is for'),
        S('n16', 'Customer', 'A customer\'s accounts team, by email', 'Can you set us up for remittances by email?'),
        S('n17', 'Supplier', 'Shaun at Edgecroft, by email', 'Where\'s our money for November?'),
        S('n18', 'You need to', 'Four partners have not sent their November statements', 'Ask for them'),
        S('n19', 'Customer', 'A customer, by email', 'Can we have 60 day terms?'),
        S('n20', 'Customer', 'A customer, by email', 'Please remove the overweight charge, nobody told us'),
        S('n21', 'Colleague', 'Tyler, on the office chat', 'Is Whitlow ok to book on account?'),
        S('n22', 'Supplier', 'Kev at Greystone, by email', 'We need your VAT number for our records')
      ],
      ben: [
        S('b1', 'Customer', 'Craig Whitlow, your biggest account, by phone then WhatsApp', 'Can you do better on price if we give you all of Callands phase 3?'),
        S('b2', 'Supplier', 'Martin at Yarebank, by email', 'We\'re putting 8 yarders up £12 from January'),
        S('b3', 'Colleague', 'Tyler, on the office chat', 'Can I give Mark a free swap after the drive complaint?'),
        S('b4', 'Customer', 'A national contractor, by email', 'We\'d like a credit account, about £20k a month'),
        S('b5', 'Colleague', 'Nicola, on the office chat', 'Whitlow are over their limit, stop them or not?'),
        S('b6', 'Supplier', 'A new partner in Leeds, by email', 'We\'d love to work with you, can we send our rates?'),
        S('b7', 'Customer', 'A customer, by email', 'Your driver was brilliant today, thanks'),
        S('b8', 'You need to', 'Your accountant wants the November figures by Friday', 'Reply to the accountant'),
        S('b9', 'Colleague', 'Sam, on the office chat', 'I\'ve got a lead in Bristol, do we cover it?'),
        S('b10', 'Customer', 'A customer who left 3 months ago, by email', 'We\'re thinking of coming back, what can you do?'),
        S('b11', 'Supplier', 'A partner, by email', 'We\'ve been taken over, new bank details attached'),
        S('b12', 'Colleague', 'Tyler, on the office chat', 'Edgecroft were late again, do we keep using them?'),
        S('b13', 'Customer', 'A housebuilder, by email', 'Can you quote for all our sites in the North West?'),
        S('b14', 'You need to', 'A partner has been late confirming 4 times this month', 'Message the partner\'s owner'),
        S('b15', 'Customer', 'A complaint that reached you directly', 'I\'ve been let down twice now, I want to speak to the owner'),
        S('b16', 'Colleague', 'Nicola, on the office chat', 'Partner payment run is ready, can you approve?'),
        S('b17', 'Customer', 'A customer, on LinkedIn', 'Saw your post about recycling rates, can you send ours?'),
        S('b18', 'Supplier', 'A partner, by phone then email', 'Can we have your work in Wirral as well?'),
        S('b19', 'Colleague', 'The team, on the office chat', 'Christmas hours, what are we doing?'),
        S('b20', 'Customer', 'A customer, by email', 'Can you send us your insurance and licences?')
      ]
    };
    /* Tyler's own answers, in his words (sample). The others fill theirs in when they first sign in. */
    var TY = {
      t1: 'Morning Craig, no worries, I\'ll get it swapped first thing tomorrow. I\'ll text you when the lorry\'s on its way.\nCheers, Tyler',
      t2: 'Hiya Dan, for a kitchen strip out an 8 yarder is usually bang on. If there\'s a lot of plasterboard let me know, it has to go separate. Want me to book one in?\nCheers, Tyler',
      t3: 'Hiya Lisa, sorry about that. Just spoke to the driver, he\'s 20 mins out. I\'ll keep an eye on it for you.\nCheers, Tyler',
      t4: 'Morning Sarah, no worries. Let me check with the customer and I\'ll come back to you within the hour.\nCheers, Tyler',
      t5: 'Hiya Rosie, no problem, all 14 WTNs for Callands are attached. They\'re on your portal too if you need them again.\nCheers, Tyler',
      t6: 'Hi Mark, I\'m really sorry, that\'s not good enough. I\'ve spoken to the haulier and it won\'t happen again. I\'ll ring you in 10 to sort it properly.\nTyler',
      t7: 'Morning Dean, still need the WTN for ECO-28807 please, the customer\'s chasing me for it. Can you get it over today?\nCheers, Tyler',
      t8: 'Hiya Hannah, just checking you got the price for the 12 yarder? Happy to get it booked in for you.\nCheers, Tyler',
      t9: 'Hiya Paul, haven\'t heard from you in a bit, hope all\'s good. Anything coming up I can help with?\nCheers, Tyler',
      t10: 'Morning Neil, sorted, it\'s booked for collection Friday. I\'ll send the WTN over once it\'s tipped.\nCheers, Tyler',
      t11: 'Cheers Sarah, appreciate it.\nTyler',
      t12: 'Hiya, yes we can. Is it just soil or is there rubble in it too? I\'ll get you a price in 10 mins.\nCheers, Tyler',
      t13: 'Hiya Sophie, yes we can, it just needs a council permit. I\'ll sort it, takes about 2 days. Is the 14th still ok to drop?\nCheers, Tyler',
      t14: 'Thanks for the heads up Martin, I\'ll move the CH jobs over.\nCheers, Tyler',
      t15: 'Morning Rob, sorted, booked for Monday. I\'ll send the confirmation over now.\nCheers, Tyler',
      t16: 'Hiya Jo, we can\'t lock it but we can swap it for an enclosed one. Want me to sort that?\nCheers, Tyler',
      t17: 'Hi Kev, can you confirm ECO-29063 for tomorrow 8am please? Need to let the customer know.\nCheers, Tyler',
      t18: 'Hi Steve, sorry, I should\'ve flagged it. The 8 yarder includes 2 tonnes and this one came in at 2.6. I\'ll send the ticket over so you can see it.\nCheers, Tyler',
      t19: 'Tell him 1 to 3, Dean\'s confirmed. I\'ll text him as well.',
      t20: 'Hiya Claire, no problem, I\'ve updated it so invoices go to accounts from now on.\nCheers, Tyler',
      t21: 'Morning Dean, site\'s open from 7:30, ask for Craig at the gate.\nCheers, Tyler',
      t22: 'Cheers Gav, collection\'s booked for tomorrow. Thanks for the work.\nTyler',
      t23: 'Hi Lee, sorry about that, our mistake. I\'ve got an 8 yarder coming to swap it this afternoon, no charge.\nCheers, Tyler',
      t24: 'Hiya Sam, yes we do. How many on site and how long for? I\'ll get you a price today.\nCheers, Tyler'
    };
    function ST() {
      var s = CS.S.style;
      if (!s) { s = CS.S.style = { tyler: { a: {}, at: Date.now() - 5 * 86400000 }, nicola: { a: {} }, ben: { a: {} } }; for (var k in TY) s.tyler.a[k] = TY[k]; }
      return s;
    }
    function answers(p) { var a = ST()[p].a, L = []; SCN[p].forEach(function (x) { if (a[x.id] && a[x.id].trim()) L.push(a[x.id].trim()); }); return L; }

    /* ---------- learning how someone writes, from their own answers ---------- */
    var GREETS = ['Morning', 'Afternoon', 'Hiya', 'Hi', 'Hello', 'Hey', 'Dear', 'Evening', 'Cheers', 'Thanks'];
    var PHR = ['no worries', 'no problem', 'sorted', 'bang on', 'spot on', 'happy to', 'appreciate it', 'mate', 'asap', 'ta', 'lovely', 'shout if', 'let me know', 'kind regards', 'many thanks', 'please find'];
    var DEF = {
      tyler: { greet: ['Hi'], sign: 'Thanks, Tyler', words: 40, casual: false, excl: 0, phr: [], sorry: false },
      nicola: { greet: ['Hi'], sign: 'Kind regards,\nNicola', words: 45, casual: false, excl: 0, phr: [], sorry: false },
      ben: { greet: ['Hi'], sign: 'Thanks,\nBen', words: 40, casual: false, excl: 0, phr: [], sorry: false }
    };
    var LCACHE = {};
    function learn(p) {
      var L = answers(p), key = L.join('|');
      if (LCACHE[p] && LCACHE[p].key === key) return LCACHE[p].v;
      var v = JSON.parse(JSON.stringify(DEF[p])); v.n = L.length; v.learned = L.length >= 5;
      if (v.learned) {
        var gc = {}, sc = {}, words = 0, ex = 0, con = 0, pc = {}, sor = 0, sorF = 0, named = 0;
        L.forEach(function (t) {
          var first = t.split(/\s+/)[0].replace(/[^A-Za-z]/g, ''), g = GREETS.filter(function (x) { return x.toLowerCase() === first.toLowerCase(); })[0];
          if (g && g !== 'Cheers' && g !== 'Thanks') { gc[g] = (gc[g] || 0) + 1; if (/^\w+\s+[A-Z][a-z]+[,\s]/.test(t)) named++; }
          var lines = t.split('\n').map(function (x) { return x.trim(); }).filter(Boolean), last = lines[lines.length - 1];
          var m = /(cheers|thanks|many thanks|kind regards|regards|best|ta)\s*,?\s*([A-Z][a-z]+)?\.?$/i.exec(last);
          if (m && lines.length > 1) { var sg = m[1].charAt(0).toUpperCase() + m[1].slice(1).toLowerCase(); sc[sg] = (sc[sg] || 0) + 1; }
          var body = lines.length > 1 && m ? lines.slice(0, -1).join(' ') : t;
          words += body.split(/\s+/).filter(Boolean).length; if (/!/.test(t)) ex++; if (/\b\w+'(ll|s|t|re|m|ve|d)\b/i.test(t)) con++;
          var lo = t.toLowerCase(); PHR.forEach(function (x) { if (new RegExp('\\b' + x + '\\b').test(lo)) pc[x] = (pc[x] || 0) + 1; });
          if (/\bsorry\b/i.test(t)) { sor++; if (t.toLowerCase().indexOf('sorry') < 60) sorF++; }
        });
        var gs = Object.keys(gc).sort(function (a, b) { return gc[b] - gc[a]; }); if (gs.length) v.greet = gs.slice(0, 2);
        var ss = Object.keys(sc).sort(function (a, b) { return sc[b] - sc[a]; }); if (ss.length) v.sign = ss[0] + ', ' + NAME[p];
        v.words = Math.round(words / L.length); v.excl = ex / L.length; v.casual = con / L.length > 0.4 || v.words < 30; v.named = named / L.length > 0.5;
        v.phr = Object.keys(pc).filter(function (x) { return pc[x] >= 2 && v.sign.toLowerCase().indexOf(x) < 0; }).sort(function (a, b) { return pc[b] - pc[a]; }).slice(0, 3);
        v.sorry = sor >= 2 && sorF / sor > 0.6;
        v.gc = gc; v.sc = sc;
      }
      LCACHE[p] = { key: key, v: v };
      return v;
    }
    function chips(p) {
      var v = learn(p), o = [];
      if (!v.learned) return o;
      o.push('Opens with "' + v.greet.join('" or "') + '"' + (v.named ? ' and their first name' : ''));
      o.push('Signs off "' + v.sign.replace('\n', ' ') + '"');
      o.push((v.words < 30 ? 'Short' : v.words < 50 ? 'Medium length' : 'Longer') + ': about ' + v.words + ' words');
      if (v.phr.length) o.push('Says "' + v.phr.join('", "') + '"');
      o.push(v.casual ? 'Friendly, not formal: I\'ll, it\'s, we\'ve' : 'Polite and formal');
      o.push(v.excl < 0.1 ? 'No exclamation marks' : 'Uses exclamation marks');
      if (v.sorry) o.push('Says sorry first when something has gone wrong');
      return o;
    }

    /* ---------- writing as them ---------- */
    function hour() { return new Date().getHours(); }
    function greetFor(v, first) {
      var g = v.greet[0] || 'Hi';
      if (g === 'Morning' && hour() >= 12) g = v.greet[1] && v.greet[1] !== 'Morning' ? v.greet[1] : 'Afternoon';
      if (g === 'Afternoon' && hour() < 12) g = 'Morning';
      if (g === 'Dear') return 'Dear ' + (first || 'all') + ',';
      return g + (first ? ' ' + first : '') + ',';
    }
    /* each message: casual words (c) and formal words (f); {x} filled from the values passed in */
    var INT = {
      wtnChase: { c: 'still need the WTN{s} for {ids} please, the customer\'s chasing me for {them}. Can you get {them} over today?', f: 'Please could you send the waste transfer note{s} for {ids}? Our customer has asked for {them} and {they} {are} now late.' },
      poChase: { c: 'can you confirm {ids} for {when} please? Need to let the customer know.', f: 'Please could you confirm purchase order{s} {ids} for {when}? We need to let our customer know.' },
      etaAsk: { c: 'what time are you looking at for {id} at {site} today? Customer\'s asked.', f: 'Please could you let us know an arrival time for {id} at {site} today? Our customer has asked.' },
      etaTell: { c: 'the {desc} is due {eta} today, I\'ll text you when it\'s 30 mins out.', f: 'Your {desc} is due {eta} today. We will text you when the driver is 30 minutes away.' },
      quoteChase: { c: 'just checking you got the price for the {desc}? Happy to get it booked in for you.', f: 'I wanted to check you received our quote for the {desc}. We would be happy to book it in whenever suits you.' },
      quiet: { c: 'haven\'t heard from you in a bit, hope all\'s good. Anything coming up I can help with?', f: 'We have not heard from you for a little while and hope all is well. Is there anything coming up we can help with?' },
      wtnSend: { c: 'no problem, the WTN{s} for {site} {are} attached. {They}\'re on your portal too if you need {them} again.', f: 'Please find attached the waste transfer note{s} for {site}. {They} are also available on your customer portal.' },
      collect: { c: 'sorted, it\'s booked for collection {day}. I\'ll send the WTN over once it\'s tipped.', f: 'Your collection is booked for {day}. We will send the waste transfer note once it has been tipped.' },
      bookAsk: { c: 'yes can do, {a} {desc} at {site} {day}{price}. Want me to book it in?', f: 'We can deliver {a} {desc} to {site} {day}{price}. Would you like us to go ahead and book it?' },
      booked: { c: 'sorted, booked for {day}. Your ref is {id}, I\'ll text you when it\'s on the way.', f: 'Your {desc} is booked for {day}, reference {id}. We will text you when the driver is on the way.' },
      moveOk: { c: 'no worries, {day} {eta} is fine, I\'ll let the customer know.', f: 'Thank you, {day} {eta} is fine. We will let our customer know.' },
      moved: { c: 'quick heads up, the {desc} is now coming {day} {eta}. Shout if that\'s a problem.', f: 'Please note your {desc} will now arrive {day}, {eta}. Please let us know if this causes any difficulty.' },
      quoteSend: { c: 'thanks for getting in touch. Price for the {desc} is attached, I can get {it} out as soon as {day}. Want me to book {it} in?', f: 'Thank you for your enquiry. Please find attached our price for the {desc}. We can deliver as soon as {day}.' },
      complaint: { c: 'I\'m really sorry, that\'s not good enough. I\'m looking into it now and I\'ll ring you within the hour.', f: 'I am very sorry to hear this. I am looking into it now and will call you within the hour.' },
      remind1: { c: 'quick nudge on {inv} for {amt}, due {due}. Copy attached with a pay link. If it\'s already gone, ignore this.', f: 'A reminder that {inv} for {amt} was due on {due}. A copy is attached with a link to pay online. If payment has already been made, please disregard this email.' },
      remind2: { c: 'chasing {inv} for {amt} again, it\'s now {late} days over. Can you let me know when it\'s going out?', f: '{inv} for {amt} is now {late} days overdue. Please could you confirm when payment will be made?' },
      final: { c: '{inv} for {amt} is now {late} days over and we\'ve not heard back. If it isn\'t paid by {stop}, the account goes on stop. Give me a ring if there\'s a problem.', f: '{inv} for {amt} is now {late} days overdue. If payment is not received by {stop}, we will need to place the account on stop. Please call me if there is a problem.' },
      promise: { c: 'thanks for letting me know. I\'ll look out for it on {day}.', f: 'Thank you for confirming. We will look out for payment on {day}.' },
      stmtReq: { c: 'can you send over your November statement when you get a sec? Want to make sure we\'ve got everything.', f: 'Please could you send us your statement for November so we can reconcile our accounts?' },
      missingInv: { c: 'thanks for the statement. {ref} is on it but we\'ve never had the invoice, can you send a copy?', f: 'Thank you for your statement. {ref} appears on it but we have not received the invoice. Please could you send a copy?' },
      creditChase: { c: 'still waiting on the credit for the overweight on {ref}, can you send it over?', f: 'We are still awaiting the credit note agreed for the overweight charge on {ref}. Please could you send it?' },
      resend: { c: 'no problem, {inv} is attached, with a pay link if that\'s easier.', f: 'Please find {inv} attached, with a link to pay online if that is easier.' },
      stmtSend: { c: 'your statement is attached. {n} open, {amt} in total, with a pay link for anything due.', f: 'Please find your statement attached: {n} open invoice{s} totalling {amt}. A link to pay online is included.' },
      thanks: { c: 'thanks for that, all sorted.', f: 'Thank you, that is all in order.' }
    };
    function fill(s, x) { return s.replace(/\{(\w+)\}/g, function (m, k) { return x[k] != null ? x[k] : ''; }); }
    function plural(x) { var n = x.n || 1; x.s = n > 1 ? 's' : ''; x.them = n > 1 ? 'them' : 'it'; x.they = n > 1 ? 'they' : 'it'; x.They = n > 1 ? 'They' : 'It'; x.are = n > 1 ? 'are' : 'is'; x.it = x.it || 'it'; return x; }
    function say(p, k, x, opt) {
      opt = opt || {}; x = plural(Object.assign({}, x || {}));
      var v = opt.plain ? { greet: ['Dear'], sign: 'Kind regards,\nEco-Cycle', casual: false, phr: [] } : learn(p), t = INT[k]; if (!t) return '';
      var core = v.casual ? t.c : t.f;
      if (v.casual && /^no worries, /.test(core) && v.phr.indexOf('no worries') < 0) core = core.replace(/^no worries, /, v.phr.indexOf('no problem') >= 0 ? 'no problem, ' : '');
      if (!v.casual) core = core.replace(/^(no worries|no problem|sorted), /i, '');
      if (!x.a) x.a = /^(8|11|18|80)\b|^[aeiou]/i.test(String(x.desc || '')) ? 'an' : 'a';
      var body = fill(core, x), g = greetFor(v, x.first), sg = v.sign;
      if (k === 'complaint' && v.casual && !opt.plain) { g = 'Hi' + (x.first ? ' ' + x.first : '') + ','; if (v.sorry) sg = NAME[p]; }
      function lo(b) { return /^I[ ']/.test(b) ? b : b.charAt(0).toLowerCase() + b.slice(1); }
      function up(b) { return b.charAt(0).toUpperCase() + b.slice(1); }
      if (opt.short) return g + ' ' + lo(body) + ' ' + sg.replace('\n', ' ');
      return v.casual ? g + ' ' + lo(body) + '\n' + sg : g + '\n\n' + up(body) + '\n\n' + sg;
    }

    /* ---------- the page: Templates and writing style ---------- */
    UI.VIEWS.push({ k: 'style', g: 'Work', n: 'Templates and writing style', ic: 'pencil', hide: true, sub: 'How you write, so every message the system sends reads like you' });
    var TRY = {
      tyler: [['wtnChase', 'A partner is late with two transfer notes', { first: 'Nina', ids: 'ECO-28755 and ECO-28768', n: 2 }], ['quoteChase', 'A quote has had no reply for 5 days', { first: 'Ricky', desc: '8 yard skip in Bootle' }], ['moved', 'The partner moved a delivery, tell the customer', { first: 'Craig', desc: '8 yard skip', day: 'Friday', eta: '8 to 10' }], ['complaint', 'A customer is upset', { first: 'Mark' }]],
      nicola: [['remind2', 'An invoice is 12 days over', { first: 'Rachel', inv: 'INV-52204', amt: '£14,808.00', late: 12 }], ['stmtReq', 'A partner has not sent their statement', { first: 'Paula' }], ['creditChase', 'A credit note has not come', { first: 'Ray', ref: 'RL-88412' }], ['promise', 'A customer says payment is on its way', { first: 'Liam', day: 'Friday' }]],
      ben: [['quiet', 'A big account has gone quiet', { first: 'Paul' }], ['complaint', 'A complaint reached you directly', { first: 'Mark' }], ['thanks', 'A partner sorted something for you', { first: 'Sarah' }], ['quoteChase', 'A big quote has had no reply', { first: 'Hannah', desc: 'North West sites package' }]]
    };
    var TPL = {
      tyler: [['booked', 'Booking confirmation', { first: 'Craig', desc: '8 yard skip', day: 'Friday', id: 'ECO-29074' }], ['etaTell', 'On the way, with the time', { first: 'Neil', desc: '12 yard skip', eta: 'PM (12 to 4)' }], ['wtnChase', 'Transfer note chaser', { first: 'Dean', ids: 'ECO-28807', n: 1 }], ['poChase', 'Purchase order chaser', { first: 'Martin', ids: 'ECO-29063', when: 'tomorrow PM (12 to 4)' }], ['quoteChase', 'Quote follow-up', { first: 'Hannah', desc: '12 yard skip' }], ['wtnSend', 'Transfer notes to a customer', { first: 'Rosie', site: 'Callands', n: 3 }]],
      nicola: [['remind1', 'First reminder', { first: 'Liam', inv: 'INV-52208', amt: '£11,520.00', due: '11 Dec' }], ['remind2', 'Second reminder', { first: 'Liam', inv: 'INV-52208', amt: '£11,520.00', late: 9 }], ['final', 'Final reminder', { first: 'Liam', inv: 'INV-52208', amt: '£11,520.00', late: 16, stop: 'Friday' }], ['stmtSend', 'Statement email', { first: 'Rachel', n: 3, amt: '£23,560.00' }], ['stmtReq', 'Partner statement request', { first: 'Paula' }], ['creditChase', 'Credit note chaser', { first: 'Ray', ref: 'RL-88412' }]],
      ben: [['quiet', 'Checking in with an account', { first: 'Paul' }], ['thanks', 'Thanks to a partner', { first: 'Sarah' }]]
    };
    function who() { var m = me(); return m === 'ben' ? (ui.stP || 'tyler') : m; }
    UI.V.style = function () {
      var p = who(), L = SCN[p], a = ST()[p].a, n = answers(p).length, ch = chips(p), v = learn(p), tri = ui.stTry == null ? 0 : ui.stTry, T = TRY[p][tri] || TRY[p][0];
      var tabs = me() === 'ben' ? '<div class="sy-tabs">' + ['tyler', 'nicola', 'ben'].map(function (x) { var k = answers(x).length; return '<button data-act="syWho" data-v="' + x + '" class="' + (x === p ? 'on' : '') + '">' + NAME[x] + ' <small>' + k + ' of ' + SCN[x].length + '</small></button>'; }).join('') + '</div>' : '';
      return '<section class="sy-hero"><div><small>' + ic('pencil') + 'Settings, templates and writing style</small><h1>' + (p === me() ? 'How you write' : 'How ' + NAME[p] + ' writes') + '</h1><p>Answer everyday situations the way you would in a real chat. The system learns how you write from your answers, and every message it writes for you (replies, chasers, reminders, confirmations) reads like you, not like a robot.</p></div>' +
        '<div class="sy-prog"><b>' + n + ' of ' + L.length + '</b><span>answered</span><i style="--w:' + Math.round(n / L.length * 100) + '%"></i></div></section>' + tabs +
        '<div class="sy-grid"><div class="sy-left">' +
        '<section class="card sy-learn"><div class="hd"><h2>' + ic('sparkles') + 'What it has learned' + (p !== me() ? ' from ' + NAME[p] : '') + '</h2>' + (v.learned ? '<span class="tag ok">From ' + n + ' answers</span>' : '<span class="tag amber">Needs 5 answers</span>') + '</div>' +
        (v.learned ? '<ul class="sy-chips">' + ch.map(function (c) { return '<li>' + ic('check') + h(c) + '</li>'; }).join('') + '</ul>' : '<p class="muted">Answer 5 or more and it starts writing like ' + (p === me() ? 'you' : NAME[p]) + '. Until then it writes plainly and politely.</p>') + '</section>' +
        '<section class="card sy-try"><div class="hd"><h2>' + ic('message') + 'Try it on something new</h2></div><div class="sy-tryb"><div class="seg sy-seg">' + TRY[p].map(function (x, i) { return '<button data-act="syTry" data-i="' + i + '" class="' + (i === tri ? 'on' : '') + '">' + h(x[1]) + '</button>'; }).join('') + '</div>' +
        '<div class="sy-cmp"><div><small>A plain system message</small><pre>' + h(say(p, T[0], T[2], { plain: true })) + '</pre></div><div class="me"><small>' + ic('sparkles') + 'Written as ' + NAME[p] + '</small><pre>' + h(say(p, T[0], T[2])) + '</pre></div></div></div></section>' +
        '<section class="card sy-tpl"><div class="hd"><h2>' + ic('file-text') + 'Templates, now in ' + (p === me() ? 'your' : NAME[p] + '\'s') + ' words</h2></div><div class="sy-tplb">' + TPL[p].map(function (x) { return '<details><summary>' + h(x[1]) + '</summary><pre>' + h(say(p, x[0], x[2])) + '</pre></details>'; }).join('') + '</div><p class="muted sy-note">Change an answer and these change with it. Complaints never send by themselves, whoever writes them.</p></section>' +
        '</div><section class="sy-chat" aria-label="Situations">' + L.map(function (x, i) {
          var ans = dr(p, x.id) != null ? dr(p, x.id) : (a[x.id] || '');
          return '<div class="sy-q"><div class="sy-ctx"><span class="tag ' + (x.who === 'Customer' ? 'brand' : x.who === 'Supplier' ? 'web' : x.who === 'Colleague' ? 'mail' : 'amber') + '">' + (i + 1) + '. ' + h(x.who === 'You need to' ? 'You need to' : x.who + ' just said') + '</span><small>' + h(x.ctx) + '</small></div>' +
            '<div class="sy-in">' + h(x.said) + '</div><label class="sy-out"><span class="vh">' + h(NAME[p]) + '\'s reply</span><textarea data-sy="' + x.id + '" rows="' + Math.max(2, ans.split('\n').reduce(function (n, l) { return n + Math.max(1, Math.ceil(l.length / 46)); }, 0)) + '" placeholder="Reply as you would, in your own words">' + h(ans) + '</textarea></label></div>';
        }).join('') + '</section></div>' + saveBar();
    };
    /* one Save button under the whole page (Jack, 16 Dec). It turns green only once saved, with a tick and Saved under it. */
    function dr(p, id) { var d = ui.syD && ui.syD[p]; return d && d[id] != null ? d[id] : null; }
    function dirty() { var d = ui.syD || {}; return Object.keys(d).some(function (p) { return Object.keys(d[p]).length; }); }
    function saveBar() { var ok = !!ui.sySaved && !dirty(); return '<div class="sy-save' + (ok ? ' ok' : '') + '" id="sySaveBar"><button class="btn pri" data-act="sySave" id="sySave">' + ic(ok ? 'check' : 'download') + 'Save</button><small id="sySaved">' + (ok ? ic('check') + 'Saved' : '') + '</small></div>'; }
    A.sySave = function () {
      var d = ui.syD || {}, S0 = ST(); Object.keys(d).forEach(function (p) { Object.keys(d[p]).forEach(function (id) { S0[p].a[id] = d[p][id]; }); });
      ui.syD = {}; ui.sySaved = true; CS.save(); var y = window.scrollY; UI.render(); window.scrollTo(0, y);
    };
    A.syWho = function (el) { ui.stP = el.dataset.v; ui.stTry = 0; UI.render(); };
    A.syTry = function (el) { ui.stTry = +el.dataset.i; UI.render(); };
    A.syGo = function () { try { A.close(); } catch (e) {} A.go({ dataset: { v: 'style' } }); };
    A.syLater = function () { ST()[me()].later = true; CS.save(); UI.render(); toast('It is in Settings, Templates and writing style, whenever you are ready.', 'pencil'); };
    document.addEventListener('input', function (e) {
      var t = e.target; if (!t || !t.dataset || !t.dataset.sy) return;
      var p = who(); ui.syD = ui.syD || {}; (ui.syD[p] = ui.syD[p] || {})[t.dataset.sy] = t.value; ui.sySaved = false;
      var bar = document.getElementById('sySaveBar'), sm = document.getElementById('sySaved'), bt = document.getElementById('sySave');
      if (bar) bar.classList.remove('ok'); if (sm) sm.innerHTML = ''; if (bt) bt.innerHTML = ic('download') + 'Save';
    });

    /* Settings: the row that opens it */
    var set0 = A.settings;
    if (set0) A.settings = function () {
      var out = set0.apply(this, arguments);
      try {
        var bd = document.querySelector('#layer .modal .mbd');
        if (bd && !document.getElementById('sySetRow')) {
          var n = answers(me()).length, row = document.createElement('div'); row.className = 'rowline'; row.id = 'sySetRow';
          row.innerHTML = '<div class="bd"><b>Templates and writing style</b><small>' + (n >= 5 ? 'Every message it writes for you reads like you. ' + n + ' answers so far.' : 'Answer a few everyday situations and every message it writes for you reads like you.') + '</small></div><button class="btn sm" data-act="syGo">' + ic('pencil') + (n >= 5 ? 'Open' : 'Start') + '</button>';
          bd.insertBefore(row, bd.firstChild);
        }
      } catch (e) {}
      return out;
    };
    /* Home: offered on first login until it is done */
    var home0 = UI.V.home;
    UI.V.home = function () {
      var out = home0.apply(this, arguments), p = me(), s = ST()[p];
      if (answers(p).length >= 5 || s.later) return out;
      var card = '<section class="sy-offer"><span class="sy-oi">' + ic('pencil') + '</span><div><b>Teach it how you write, ' + h(NAME[p]) + '</b><span>' + SCN[p].length + ' everyday situations, answered in your own words. About 10 minutes. After that every reply, chaser and reminder it writes for you sounds like you.</span></div><button class="btn pri" data-act="syGo">Start</button><button class="btn" data-act="syLater">Later</button></section>';
      var i = out.indexOf('</section>'); return i < 0 ? card + out : out.slice(0, i + 10) + card + out.slice(i + 10);
    };

    window.ECOSTYLE = { say: say, learn: learn, chips: chips, answers: answers, SCN: SCN };
    try { UI.render(); } catch (e) {}
  }
  start(0);
})();
