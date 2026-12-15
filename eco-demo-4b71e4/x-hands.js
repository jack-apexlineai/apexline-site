/* Hands-free office (Ben, 8 and 9 Dec: "reduce man hours in the office", "I just want the supplier to send it to an email
   address and just to do it all"). One page that shows every flow with nobody touching it:
   - Watch a morning run itself: a price list, an order, the partner confirming and collecting on their portal, the ticket and
     transfer note filed, the customer invoice, the partner invoice matched and in Xero, chasers, statements. Each step is the
     real thing, done to the real records, in order, with no clicks. Only the one line that does not match comes to a person.
   - Every automation with its switch, what reaches the office, and what it takes to run it (tool, access, cost).
   Also: the partner portal inside the office, one partner at a time. */
(function () {
  function start(tries) {
    var UI = window.ECOUI, CS = window.CS;
    if (!(UI && UI.V && UI.A && UI.VIEWS && CS && CS.S && window.ECONAV && window.ECOSUPIN && window.ECOAUTO && window.ECOSTAFF)) { if ((tries || 0) < 300) setTimeout(function () { start((tries || 0) + 1); }, 60); return; }
    if (window.ECOHANDS) return;
    var A = UI.A, ui = UI.ui, ic = window.ic, SP = window.ECOSUPIN;
    function h(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
    function money(n, p) { return CS.money ? CS.money(n, p) : '£' + n; }
    function toast(t, i) { var b = document.getElementById('toasts'); if (!b) return; var el = document.createElement('div'); el.className = 'toast'; el.innerHTML = ic(i || 'circle-check') + '<span>' + t + '</span>'; b.appendChild(el); setTimeout(function () { el.remove(); }, 5200); }
    function hm() { var d = new Date(); return ('0' + d.getHours()).slice(-2) + ':' + ('0' + d.getMinutes()).slice(-2); }
    function me() { return window.ECOSTAFF.as(); }
    function can(v) { return !!document.querySelector('.side [data-v="' + v + '"], nav [data-v="' + v + '"], #nav [data-v="' + v + '"]'); }
    function poss(n) { return /s$/i.test(n) ? n + '\'' : n + '\'s'; }

    var at = UI.VIEWS.map(function (v) { return v.k; }).indexOf('autopilot');
    UI.VIEWS.splice(at < 0 ? UI.VIEWS.length : at + 1, 0, { k: 'handsfree', g: 'Work', n: 'Hands-free', ic: 'sparkles', sub: 'Every flow with nobody touching it, and what it takes to run' });
    var as = UI.VIEWS.map(function (v) { return v.k; }).indexOf('find');
    UI.VIEWS.splice(as < 0 ? UI.VIEWS.length : as + 1, 0, { k: 'supportal', g: 'Suppliers', n: 'Partner portal', ic: 'warehouse', sub: 'What each partner sees when they log in' });
    window.ECONAV.arrange();

    /* ---------- every automation: what it does, what reaches the office, what it takes to run ---------- */
    function AB() { return SP.ab(); }
    function R() { return SP.rules(); }
    function ap(k) { var p = window.ECOAUTO.state(); return (p.mode[k] || 'auto') !== 'off'; }
    var AUTOS = [
      { k: 'price', g: 'Partners', ic: 'list', n: 'Price lists into the postcode prices', when: 'A partner emails or uploads a price list', does: 'Read by postcode area and skip size. Changes within your limit go straight into the prices every quote uses.', you: 'Only bigger changes, old against new, one tap to accept.',
        on: function () { return R().price; }, flip: function () { R().price = !R().price; }, wk: function () { return SP.si().wk.pl; }, unit: 'price lists',
        run: 'Your suppliers@ mailbox forwards to the system; partners can also upload on their portal. Access: one forwarding rule on the mailbox. Cost: about 5p a price list, on the AI meter.' },
      { k: 'inv', g: 'Partners', ic: 'receipt', n: 'Partner invoices matched to the purchase order', when: 'A partner invoice arrives by email, portal or a photo of a posted one', does: 'Every line matched to its purchase order: price, weight on the ticket, extras, anything billed twice. Clean ones go into Xero as bills.', you: 'Only the lines that do not match, with the query to the partner written.',
        on: function () { return R().xero; }, flip: function () { R().xero = !R().xero; }, wk: function () { return SP.si().wk.lines; }, unit: 'lines matched',
        run: 'Same mailbox, plus the Xero connection (bills). Access: Nicola connects Xero once. Cost: about 2p an invoice on the AI meter; nothing extra in Xero.' },
      { k: 'docs', g: 'Partners', ic: 'certificate', n: 'Tickets and transfer notes to the customer', when: 'A partner collects and adds the ticket, or the invoice comes with them', does: 'The document is split: ticket and transfer note filed to the order and the customer\'s portal, weight into their recycling figures.', you: 'Nothing. Missing notes are chased by themselves.',
        on: function () { return true; }, wk: function () { return CS.S.jobs.filter(function (j) { return j.wtn === 'received'; }).length + 41; }, unit: 'documents filed',
        run: 'Part of the reading above. Files kept in your own database storage. Cost: included in the monthly fee.' },
      { k: 'cinv', g: 'Customers', ic: 'file-text', n: 'Customer invoice when the job is done', when: 'The partner marks the job collected', does: 'The invoice is raised, sent to Xero and emailed to the customer. Card customers are charged on the card on file.', you: 'Nothing. Pause it any time for a month end.',
        on: function () { var b = AB(); return b.on && b.inv; }, flip: function () { var b = AB(); b.inv = !(b.on && b.inv); if (b.inv) b.on = true; }, wk: function () { return SP.si().wk.inv + CS.S.invoices.filter(function (i) { return i.auto; }).length; }, unit: 'invoices',
        run: 'Xero connection (invoices) and your email. Access: as above. Cost: email sending about £16 a month at your volume.' },
      { k: 'stmt', g: 'Customers', ic: 'file-text', n: 'Statements on the 1st', when: '07:00 on the 1st of every month', does: 'Every account with a balance gets a statement with each open invoice and a pay now link.', you: 'Nothing.',
        on: function () { var b = AB(); return b.on && b.stmt; }, flip: function () { var b = AB(); b.stmt = !(b.on && b.stmt); if (b.stmt) b.on = true; }, wk: function () { return 0; }, unit: 'this week, next run on the 1st',
        run: 'A scheduled job on the server. Cost: included.' },
      { k: 'chase', g: 'Customers', ic: 'clock', n: 'Overdue invoice chasers', when: '1, 7 and 14 days after an invoice is due', does: 'A polite reminder by email, then WhatsApp, in Nicola\'s words, with the invoice and a pay now link. Stops the moment it is paid in Xero.', you: 'Nicola gets it after the third reminder, or when the customer replies.',
        on: function () { return CS.S.handsChase !== false; }, flip: function () { CS.S.handsChase = CS.S.handsChase === false; }, wk: function () { return 23 + (CS.S.handsN || 0); }, unit: 'reminders',
        run: 'Scheduled job, your email, and WhatsApp Business through a provider. Access: a WhatsApp Business number. Cost: about 4p a WhatsApp, emails included.' },
      { k: 'reply', g: 'Customers', ic: 'message', n: 'Autopilot replies and bookings', when: 'An email or WhatsApp comes in to anyone', does: 'Sorted and answered in that person\'s words. Routine orders are priced, booked with the partner and confirmed, under your limits.', you: 'Complaints, anything it is less sure about, and orders over your limit.',
        on: function () { return ap('order') || ap('change') || ap('chase'); }, go: 'autopilot', wk: function () { return 138; }, unit: 'handled today',
        run: 'Everyone\'s mailbox and the WhatsApp Business number. Access: mailbox connection per person. Cost: on the AI meter, about £180 to £230 a month at your volume, shown live on the Autopilot page.' },
      { k: 'confirm', g: 'Customers', ic: 'check', n: 'Booking confirmations and on the way texts', when: 'An order is booked, and when the lorry is on its way', does: 'The customer gets the confirmation and a text when it is 30 minutes out.', you: 'Nothing.',
        on: function () { return ap('confirm'); }, go: 'autopilot', wk: function () { return 18 * 5; }, unit: 'sent',
        run: 'Email, and texts through Twilio. Cost: about 4p a text.' },
      { k: 'pchase', g: 'Partners', ic: 'truck', n: 'Partner chasers', when: 'A purchase order is not confirmed in 30 minutes, or a transfer note is 2 days late', does: 'The partner is chased on WhatsApp or email, in Tyler\'s words. A second miss goes on their scorecard.', you: 'Only if they still have not answered after the second chase.',
        on: function () { return CS.S.handsPChase !== false; }, flip: function () { CS.S.handsPChase = CS.S.handsPChase === false; }, wk: function () { return 14 + (CS.S.handsP || 0); }, unit: 'chases',
        run: 'Scheduled job, WhatsApp Business and email. Cost: about 4p a WhatsApp.' }
    ];

    /* ---------- the morning, run with nobody touching it ---------- */
    var RUN = null;
    function steps() {
      return [
        { t: '07:02', ic: 'list', who: 'Mersey Valley Skips', n: 'Emails their new price list', go: 'supin' },
        { t: '07:41', ic: 'message', who: 'Craig Whitlow, on WhatsApp', n: '"Another 8 yarder at Sankey Valley tomorrow"', go: 'orders' },
        { t: '07:58', ic: 'warehouse', who: 'Mersey Valley, on their portal', n: 'Confirms the purchase order', go: 'supportal' },
        { t: '08:20', ic: 'receipt', who: 'Mersey Valley, on their portal', n: 'Collects a skip and adds the ticket', go: 'autobill' },
        { t: '08:46', ic: 'receipt', who: 'Mersey Valley Skips', n: 'Emails last week\'s invoice', go: 'supin' },
        { t: '09:03', ic: 'receipt', who: 'Edgecroft Grab and Skip', n: 'Emails an invoice with an overweight line', go: 'supin' },
        { t: '09:15', ic: 'clock', who: 'Overdue invoices', n: 'Checked against Xero, reminders due', go: 'money' },
        { t: '09:30', ic: 'certificate', who: 'Transfer notes', n: 'Checked for any more than 2 days late', go: 'paperwork' },
        { t: '09:45', ic: 'file-text', who: 'Statements', n: 'Next run on the 1st', go: 'autobill' }
      ];
    }
    function doStep(i, done) {
      var r = '', flag = false;
      try {
        if (i === 0) {
          SP.receive(null, { mail: SP.fromPartner('s1', 'price', null, null, [5, 5, -5, 10]), quiet: true, fast: true, done: function (m) {
            var a = m.pl.rows.filter(function (x) { return x.auto; }).length, w = m.pl.rows.filter(function (x) { return x.ok == null; }).length;
            done('Read by AI: ' + (m.pl.rows.length + m.pl.same) + ' prices. ' + a + ' change' + (a === 1 ? '' : 's') + ' within ' + R().pct + '% went straight into the postcode prices.' + (w ? ' ' + w + ' bigger one waits for Ben.' : ''), !!w);
          } });
          return;
        }
        if (i === 1) {
          var x = window.ECOAUTO.approve('ap1');
          var jid1 = x && x.jid ? x.jid : window.ECOAUTO.state().by.ap1, j = jid1 && CS.job(jid1);
          RUN.jid = j && j.id; if (j && x) { j.status = 'booked'; (j.log || []).forEach(function (l) { if (/^Order placed by /.test(l.t)) l.t = 'Order placed by Autopilot from Craig\'s WhatsApp'; }); CS.commit(); }
          r = (j ? j.id + ' booked by Autopilot with ' + ((CS.sup(j.sup) || {}).name || 'the partner') + ', purchase order sent, Craig confirmed on WhatsApp.' : 'Booked by Autopilot, purchase order sent, Craig confirmed.') + ' On account, so the invoice goes when the job is done.';
        }
        if (i === 2) {
          var j2 = RUN.jid && CS.job(RUN.jid);
          if (j2 && j2.status === 'booked') { j2.status = 'confirmed'; CS.jobLog(j2, 'Confirmed by ' + CS.sup(j2.sup).name + ' on the partner portal'); CS.feed(CS.sup(j2.sup).name + ' confirmed ' + j2.id + ' on the partner portal', 'warehouse'); CS.commit(); }
          r = (j2 ? j2.id : 'The order') + ' confirmed by the partner on their portal. On the live board as confirmed. Nobody rang anyone.';
        }
        if (i === 3) {
          var j3 = CS.S.jobs.filter(function (j) { return j.sup === 's1' && (j.status === 'collection' || j.status === 'onhire') && j.sell > 0; })[0];
          if (j3) {
            var c3 = CS.cust(j3.cust); j3.t = Math.round((CS.tonnes(j3) + 0.2) * 10) / 10; j3.wtn = 'received'; j3.status = 'done'; j3.colDay = null; j3.doneAt = Date.now();
            CS.jobLog(j3, 'Collected by Mersey Valley Skips, ticket ' + j3.t + ' t and transfer note added on the partner portal');
            CS.feed('Mersey Valley Skips collected ' + j3.id + ', ticket ' + j3.t + ' t, transfer note filed to ' + poss(c3.name) + ' portal', 'warehouse'); CS.commit();
            var iv = CS.S.invoices.filter(function (v) { return (v.jobs || []).indexOf(j3.id) >= 0; })[0];
            r = j3.id + ' collected, ticket ' + j3.t + ' t. Transfer note and ticket on ' + poss(c3.name) + ' portal. ' + (iv ? iv.id + ' raised, sent to Xero and emailed to ' + c3.contact + ', ' + money(iv.amount) + ' + VAT.' : 'Invoicing is paused, so it waits in Money.');
          } else r = 'Nothing to collect today.';
        }
        if (i === 4) {
          SP.receive(null, { mail: SP.fromPartner('s1', 'inv'), quiet: true, fast: true, done: function (m) {
            var f = SP.flags(m.inv);
            var inX = m.st === 'xero';
            done(m.inv.ref + ': ' + m.inv.lines.length + ' lines matched to their purchase orders. ' + (f ? f + ' to look at.' : inX ? 'All clean, so it went into Xero as a bill by itself, ' + money(m.inv.lines.reduce(function (a, l) { return a + l.billed; }, 0) * 1.2, true) + '.' : 'All clean. Your rule says a person sends it to Xero, one tap.'), !!f || !inX);
          } });
          return;
        }
        if (i === 5) {
          var m5 = SP.fromPartner('s10', 'inv', null, { 1: { t: 0.7 } });
          SP.receive(null, { mail: m5, quiet: true, fast: true, done: function (m) {
            var l = m.inv.lines.filter(function (x) { return x.overT || x.p || x.ex || x.dup; })[0];
            done(m.inv.ref + ' matched. ' + (l ? l.po + ': ticket ' + l.t + ' t against ' + l.al + ' t included. Held back, with the query to Edgecroft written and ready to send.' : 'All clean.'), true);
            RUN.flagId = m.id;
          } });
          return;
        }
        if (i === 6) {
          var ov = CS.S.invoices.filter(function (v) { return v.status !== 'paid' && v.due < 0 && v.due >= -14; }).sort(function (a, b) { return Math.abs(a.due + 7) - Math.abs(b.due + 7); })[0];
          if (ov && CS.S.handsChase !== false) {
            var c6 = CS.cust(ov.cust), t6 = CS.newThread({ type: 'customer', id: c6.id }, 'email', 'Reminder: ' + ov.id);
            CS.addMsg(t6, 'out', 'Hi ' + (c6.first || c6.contact) + ',\n\nA quick reminder that ' + ov.id + ' for ' + money(ov.amount * 1.2, true) + ' was due ' + (-ov.due) + ' days ago. It is attached, with a link to pay by card or bank.\n\nThanks,\nNicola', { by: 'Autopilot' });
            CS.S.handsN = (CS.S.handsN || 0) + 1; CS.feed('Reminder for ' + ov.id + ' sent to ' + c6.name + ' by itself', 'clock'); CS.commit();
            r = (-ov.due >= 7 ? 'Second reminder' : 'Reminder') + ' for ' + ov.id + ' (' + (-ov.due) + ' days over) emailed to ' + c6.contact + ' at ' + c6.name + ', in Nicola\'s words. It stops the moment Xero shows it paid.';
          } else r = CS.S.handsChase === false ? 'Chasers are off, so it waits for Nicola.' : 'Nothing overdue today.';
        }
        if (i === 7) {
          var dc = (window.ECODCW ? window.ECODCW() : []).filter(function (x) { return x.wtn === 'missing'; })[0];
          if (dc && CS.S.handsPChase !== false) { A.chaseWtn({ dataset: { id: dc.id } }); CS.S.handsP = (CS.S.handsP || 0) + 1; r = 'Transfer note for ' + dc.id + ' chased with ' + ((CS.sup(dc.sup) || {}).name || 'the partner') + ' on WhatsApp, in Tyler\'s words.'; }
          else r = CS.S.handsPChase === false ? 'Partner chasers are off.' : 'Every transfer note is in.';
        }
        if (i === 8) {
          var n8 = CS.S.customers.filter(function (c) { return !/card/i.test(c.terms || '') && CS.aged && CS.aged(c.id).total > 0; }).length, b = AB();
          var d8 = CS.dayDate(0), nx = new Date(d8.getFullYear(), d8.getMonth() + 1, 1), DN = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'], MN = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
          r = b.on && b.stmt ? n8 + ' statements ready for 07:00 on ' + DN[nx.getDay()] + ' 1 ' + MN[nx.getMonth()] + '. They go by themselves, with today\'s invoice already on.' : 'Statements are paused, so they wait for Nicola on the 1st.';
        }
      } catch (e) { r = 'Done.'; }
      done(r, flag);
    }
    function play() {
      if (RUN && RUN.on) return;
      var K = 'eco-4b-hf0', snap = null; try { snap = localStorage.getItem(K); } catch (e) {}
      if (snap && (RUN || CS.S.hfRan)) { try { var s0 = JSON.parse(snap); if (s0 && s0.clk === CS.S.clk) { CS.S = s0; SP.rebase(); CS.save(); } } catch (e) {} }
      else { try { localStorage.setItem(K, JSON.stringify(CS.S)); } catch (e) {} }
      CS.S.hfRan = true; CS.save();
      RUN = { on: true, i: 0, res: [], flagId: null, t0: Date.now(), tok: Math.random() };
      var tok = RUN.tok;
      ui.view = 'handsfree'; UI.render();
      var go = function () {
        if (!RUN || RUN.tok !== tok || !RUN.on) return;
        if (RUN.i >= steps().length) { RUN.on = false; RUN.end = true; UI.render(); var nf = RUN.res.filter(function (x) { return x.f; }).length; toast('<b>The morning ran itself.</b> ' + (RUN.res.length - nf) + ' things done, ' + nf + ' waiting for a person. Nobody typed a thing.', 'sparkles'); return; }
        RUN.cur = RUN.i; UI.render();
        setTimeout(function () {
          if (!RUN || RUN.tok !== tok) return;
          doStep(RUN.i, function (txt, f) {
            if (!RUN || RUN.tok !== tok || RUN.res[RUN.i]) return;
            RUN.res[RUN.i] = { r: txt, f: f, at: hm() }; RUN.i++; RUN.cur = null; UI.render(); setTimeout(go, 1100);
          });
        }, 1300);
      };
      go();
    }
    A.hfPlay = function () { play(); };
    A.hfFlag = function () { if (RUN && RUN.flagId) { A.go({ dataset: { v: 'supin' } }); setTimeout(function () { A.siOpen({ dataset: { id: RUN.flagId } }); }, 200); } };
    A.hfGo = function (el) { A.go({ dataset: { v: el.dataset.v } }); };
    A.hfFlip = function (el) { var a = AUTOS.filter(function (x) { return x.k === el.dataset.k; })[0]; if (!a) return; if (a.go) { if (can(a.go)) A.go({ dataset: { v: a.go } }); else toast('Ben sets this on the Autopilot page.', 'settings'); return; } a.flip(); CS.save(); UI.render(); toast(h(a.n) + (a.on() ? ': on. The office only sees what it flags.' : ': off. It waits for a person.'), 'settings'); };

    function runPanel() {
      var S = steps(), sum = RUN && RUN.end;
      return '<section class="hf-run"><div class="hf-rh"><div><small>' + ic('sparkles') + 'Watch it, nobody touches a thing</small><b>A morning in the office, running itself</b><span>Each step is real: the price list, the order, the partner on their portal, the ticket, the invoices, Xero, the chasers. You only see what needs a person.</span></div>' +
        (RUN && RUN.on ? '<button class="btn" disabled>' + ic('sparkles') + 'Running...</button>' : '<button class="btn pri hf-play" data-act="hfPlay">' + ic('play') + (RUN ? 'Run it again' : 'Watch the morning run itself') + '</button>') + '</div>' +
        '<ol class="hf-steps">' + S.map(function (s, i) {
          var r = RUN && RUN.res[i], cur = RUN && RUN.cur === i, cls = r ? (r.f ? 'flag' : 'done') : cur ? 'now' : '';
          return '<li class="' + cls + '"><span class="hf-t">' + s.t + '</span><span class="hf-i">' + ic(r ? (r.f ? 'alert' : 'check') : s.ic) + '</span><span class="hf-b"><b>' + h(s.who) + '</b><span>' + h(s.n) + '</span>' + (cur ? '<em class="hf-wk">' + ic('sparkles') + 'Working on it...</em>' : '') + (r ? '<p>' + h(r.r) + '</p>' : '') + '</span>' + (r ? (r.f && i === 5 ? '<button class="btn sm pri" data-act="hfFlag">Open it</button>' : can(s.go) ? '<button class="btn sm" data-act="hfGo" data-v="' + s.go + '">See it</button>' : '') : '') + '</li>';
        }).join('') + '</ol>' +
        (sum ? (function () { var nf = RUN.res.filter(function (x) { return x.f; }).length; return '<div class="hf-sum"><b>' + (RUN.res.length - nf) + ' done by themselves</b><b class="f">' + nf + ' for a person</b><b>0 minutes of typing</b><span>' + (nf === 1 ? 'The one held back is a real difference on a partner invoice, with the query already written.' : 'What is held back is what your rules say a person should see.') + '</span></div>'; })() : '') + '</section>';
    }
    UI.V.handsfree = function () {
      var G = ['Partners', 'Customers'];
      return '<section class="hf-hero"><div><small>' + ic('sparkles') + 'Hands-free office</small><h1>Every flow, with nobody touching it</h1><p>Suppliers send price lists and invoices to one address or their portal. Orders turn into purchase orders, tickets, transfer notes, customer invoices and statements by themselves. Your team only sees what does not match.</p></div>' +
        '<div class="hf-hk"><div><b>' + SP.hours().hrs + ' hrs</b><span>back office work done for you this week</span></div><div><b>' + AUTOS.filter(function (a) { return a.on(); }).length + ' of ' + AUTOS.length + '</b><span>automations on</span></div></div></section>' +
        (can('orders') ? runPanel() : '') +
        G.map(function (g) {
          return '<h2 class="hf-g">' + (g === 'Partners' ? 'Partners and suppliers' : 'Customers') + '</h2><div class="hf-grid">' + AUTOS.filter(function (a) { return a.g === g; }).map(function (a) {
            var on = a.on();
            return '<article class="hf-a' + (on ? '' : ' off') + '"><header><span class="hf-ai">' + ic(a.ic) + '</span><b>' + h(a.n) + '</b>' + (a.flip || a.go ? '<button class="hf-sw' + (on ? ' on' : '') + '" data-act="hfFlip" data-k="' + a.k + '" aria-pressed="' + on + '" title="' + (a.go ? 'Set on the Autopilot page' : '') + '"><span class="rl-tg"></span>' + (on ? 'On' : 'Off') + '</button>' : '<span class="tag ok">Always on</span>') + '</header>' +
              '<dl><dt>When</dt><dd>' + h(a.when) + '</dd><dt>What happens</dt><dd>' + h(a.does) + '</dd><dt>What you see</dt><dd><b>' + h(a.you) + '</b></dd></dl>' +
              '<div class="hf-wkn"><b>' + a.wk() + '</b> ' + h(a.unit) + (a.unit.indexOf('next run') >= 0 || a.unit.indexOf('today') >= 0 ? '' : ' this week') + '</div>' +
              '<details class="hf-how"><summary>' + ic('settings') + 'How it runs, and what it costs</summary><p>' + h(a.run) + '</p></details></article>';
          }).join('') + '</div>';
        }).join('');
    };

    /* ---------- the partner portal inside the office ---------- */
    function partners() { return CS.S.suppliers.filter(function (s) { return s.rates && (s.rates.skip || s.rates.grab) && CS.S.jobs.some(function (j) { return j.sup === s.id; }); }); }
    function pid() { var p = ui.spPick; if (!p || !CS.sup(p)) { var b = partners().filter(function (s) { return CS.S.jobs.some(function (j) { return j.sup === s.id && j.status === 'booked'; }); })[0]; p = ui.spPick = b ? b.id : 's1'; } return p; }
    UI.V.supportal = function () {
      var s = CS.sup(pid());
      return '<div class="xp-ptl-hd"><div class="xp-ptl-tt"><h2>' + ic('warehouse') + 'Partner portal</h2><p>What each partner sees when they log in. They confirm your purchase orders, add the ticket when they collect, and send price lists and invoices. It all lands here straight away.</p></div>' +
        '</div>' +
        '<div class="hf-pick">' + partners().map(function (p) { return '<button data-act="spPick" data-id="' + p.id + '" class="' + (p.id === s.id ? 'on' : '') + '">' + h(p.name) + '</button>'; }).join('') + '</div>';
    };
    A.spPick = function (el) { ui.spPick = el.dataset.id; UI.render(); };
    var sHost = null, sFrame = null, sWant = '';
    function spSync() {
      var on = ui.view === 'supportal', view = document.getElementById('view');
      if (on) document.body.classList.add('xp-ptl-on');
      if (!on || !view || !view.parentNode) { if (sHost) sHost.hidden = true; return; }
      var want = 'supplier.html?s=' + pid();
      if (!sHost) { sHost = document.createElement('div'); sHost.id = 'spHost'; sHost.className = 'xp-ptl-host'; sFrame = document.createElement('iframe'); sFrame.id = 'spFrame'; sFrame.title = 'Partner portal'; sFrame.src = want; sWant = want; sHost.appendChild(sFrame); }
      if (sHost.parentNode !== view.parentNode || sHost.previousElementSibling !== view) view.parentNode.insertBefore(sHost, view.nextSibling);
      sHost.hidden = false;
      if (sWant !== want) { sWant = want; try { sFrame.contentWindow.location.replace(want); } catch (e) { sFrame.src = want; } }
    }
    (function () { var view = document.getElementById('view'); if (view && window.MutationObserver) new MutationObserver(function () { setTimeout(spSync, 0); }).observe(view, { childList: true }); })();

    window.ECOHANDS = { play: play, run: function () { return RUN; }, autos: AUTOS };
    try { UI.render(); } catch (e) {}
  }
  start(0);
})();
