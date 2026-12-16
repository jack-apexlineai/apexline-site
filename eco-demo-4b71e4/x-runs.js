/* Hands-free, for whoever is signed in (Jack, 12 Dec). Open Hands-free and it runs for that person:
   1. Every open item across their inbox and their team's.
   2. Every message and chat from the last 7 days, new, opened or read, to find what nobody has done yet.
   3. It works through them on screen, each one done to the real records, in that person's own words (writing style).
   Tyler: customers and partners (transfer notes, purchase orders, arrival times, quotes, quiet customers, orders by message).
   Nicola: finance (payments, promises to pay, statements in and out, credit notes, partner invoices, accounts going on stop).
   Ben: the owner. No chasing. His overnight pack: yesterday, cash forecast, margins by customer, partner and area, exceptions,
   trends, debtors, with every number opening to the records underneath.
   Also: orders taken by message (a reply after a random 1 to 12 minutes, the customer confirms, then one tap or fully
   automatic) and the AI plan badge. Sample business data; every step changes the real records in this system. */
(function () {
  function start(tries) {
    var UI = window.ECOUI, CS = window.CS;
    if (!(UI && UI.V && UI.V.handsfree && UI.A && CS && CS.S && window.ECOSTYLE && window.ECOHANDS && window.ECOSUPIN && window.ECOV3 && window.ECOV2 && window.ECOSW && window.ECOSTAFF && UI.A.ordPlace)) { if ((tries || 0) < 300) setTimeout(function () { start((tries || 0) + 1); }, 60); return; }
    if (window.ECORUNS) return;
    var A = UI.A, ui = UI.ui, ic = window.ic, SY = window.ECOSTYLE, SP = window.ECOSUPIN, V2 = window.ECOV2;
    function h(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
    function money(n, p) { return CS.money(n, p); }
    function me() { return window.ECOSTAFF.as(); }
    function can(v) { return !!document.querySelector('.side [data-v="' + v + '"], nav [data-v="' + v + '"], #nav [data-v="' + v + '"]'); }
    function toast(t, i) { var b = document.getElementById('toasts'); if (!b) return; var el = document.createElement('div'); el.className = 'toast'; el.innerHTML = ic(i || 'circle-check') + '<span>' + t + '</span>'; b.appendChild(el); setTimeout(function () { el.remove(); }, 5200); }
    function tm(ts) { var d = new Date(ts); return ('0' + d.getHours()).slice(-2) + ':' + ('0' + d.getMinutes()).slice(-2); }
    var DOW = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'], MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    function dn(off) { var d = CS.dayDate(off); return off === 0 ? 'today' : off === -1 ? 'yesterday' : DOW[d.getDay()] + ' ' + d.getDate() + ' ' + MON[d.getMonth()]; }
    function dayWord(off) { return off === 0 ? 'today' : off === 1 ? 'tomorrow' : DOW[CS.dayDate(off).getDay()].replace('Mon', 'Monday').replace('Tue', 'Tuesday').replace('Wed', 'Wednesday').replace('Thu', 'Thursday').replace('Fri', 'Friday'); }
    function nextDow(w) { for (var d = 1; d < 9; d++) if (CS.dayDate(d).getDay() === w) return d; return CS.wd(2); }
    function first(n) { return String(n || '').split(' ')[0]; }
    function R() { if (!CS.S.runs) CS.S.runs = { last: {}, gap: true, n: 0 }; return CS.S.runs; }
    function say(k, x, p) { return SY.say(p || (me() === 'ben' ? 'ben' : me()), k, x); }
    function out(party, ch, text, by, subj, at) { var t = subj ? CS.newThread(party, ch, subj) : CS.threadFor(party, ch); var m = CS.addMsg(t, 'out', text, { by: by || 'Autopilot' }); if (at) { m.at = at; } t.done = true; return { t: t, m: m }; }
    /* a message from the last week, timed on the business day it came in */
    function past(days, hh, mm) { var now = new Date(), t0 = new Date(now.getTime()); t0.setHours(hh, mm || 0, 0, 0); return t0.getTime() - days * 86400000; }
    function seedIn(party, ch, text, days, hh, mm, extra) {
      var t = { id: 't' + (CS.S.counters.thread++), party: party, ch: ch, msgs: [], unread: !!(extra && extra.unopened), done: false, last: Date.now(), wk: 1 };
      if (extra && extra.subject) t.subject = extra.subject; if (extra && extra.owner) t.owner = extra.owner;
      var m = CS.addMsg(t, 'in', text, extra && extra.att ? { att: extra.att } : null); m.at = past(days, hh, mm); t.last = m.at;
      if (extra && extra.prev) { var p0 = { dir: 'out', text: extra.prev, at: m.at - 3600000 * 3, by: extra.prevBy || 'Tyler' }; t.msgs.unshift(p0); }
      CS.S.threads.push(t); return t;
    }

    /* ---------- orders by message: reply after a random 1 to 12 minutes, the customer confirms, one tap or by itself ---------- */
    function bookMode() { var p = CS.S.ap && CS.S.ap.mode; return p && (p.order === 'auto' || p.order === 'full') ? 'auto' : 'tap'; }
    function setMode(m) { if (!CS.S.ap) return; CS.S.ap.mode.order = m; CS.save(); }
    var MOC = [['c2', 1, 8, 'Hi Tyler, can we get another 8 yarder at Hellesdon {day}? Same as last time'], ['c10', 0, 6, 'morning, need a 6 yard skip at crosby terrace {day} please'], ['c6', 1, 12, 'Hi mate, need a 12 yarder at Kippax for {day} please'], ['c7', 0, 8, 'Can we get an 8 yard skip at Formby {day}?']];
    function msgOrder(k, done) {
      var r = R(), o = MOC[(r.n++) % MOC.length], c = CS.cust(o[0]), site = c.sites[o[1]] || c.sites[0], day = nextDow(5), dw = dayWord(day);
      var gap = r.gap === false ? 0 : 1 + Math.floor(Math.random() * 12), cg = 2 + Math.floor(Math.random() * 3), now = Date.now(), t0 = now - (gap + cg + 1) * 60000;
      var t = { id: 't' + (CS.S.counters.thread++), party: { type: 'customer', id: c.id }, ch: 'wa', msgs: [], unread: false, done: true, last: now, owner: 'tyler', mo: 1 };
      CS.S.threads.push(t);
      var m1 = CS.addMsg(t, 'in', o[3].replace('{day}', dw)); m1.at = t0;
      var rep = SY.say('tyler', 'bookAsk', { first: c.first, a: o[2] === 8 ? 'an' : 'a', desc: o[2] + ' yard skip', site: String(site.name).split(',')[0], day: dw, price: c.terms && /account/i.test(c.terms) ? ', at your account price' : '' });
      var m2 = CS.addMsg(t, 'out', rep, { by: 'Autopilot, in Tyler\'s words' }); m2.at = t0 + gap * 60000;
      var m3 = CS.addMsg(t, 'in', 'yes please book it'); m3.at = m2.at + cg * 60000;
      var pre = { cust: c.id, site: c.sites.indexOf(site), cname: c.contact, cphone: c.phone, svc: 'skip', size: o[2], qty: '', day: day, time: '8 to 12', pay: /account/i.test(c.terms || '') ? 'account' : 'link' };
      var P = { tid: t.id, pre: pre, cust: c.id, desc: o[2] + ' yard skip', day: day, gap: gap, at: [m1.at, m2.at, m3.at], k: k };
      CS.feed('Order by WhatsApp from ' + c.name + ': replied in ' + gap + ' min, customer confirmed', 'message');
      if (bookMode() === 'auto') { var jid = place(P); P.jid = jid; CS.commit(); done(P); }
      else { r.pend = r.pend || []; r.pend.push(P); CS.commit(); done(P); }
    }
    function place(P) {
      var n0 = CS.S.jobs.length, jid = null;
      window.ECOSW.hold = true;
      try { V2.x.order(P.pre); A.ordPlace(); } catch (e) {} finally { window.ECOSW.hold = false; }
      try { A.close(); } catch (e) {}
      if (CS.S.jobs.length > n0) jid = CS.S.jobs[CS.S.jobs.length - 1].id;
      var j = jid && CS.job(jid), t = CS.thread(P.tid);
      if (j) { (j.log || []).forEach(function (l) { if (/^Order placed by /.test(l.t)) l.t = 'Order placed by WhatsApp, confirmed by the customer' + (P.tapBy ? ', booked with one tap by ' + P.tapBy : ', booked by itself'); }); }
      if (t) { var c = CS.cust(P.cust); var m = CS.addMsg(t, 'out', SY.say('tyler', 'booked', { first: c.first, desc: P.desc, day: dayWord(P.day), id: jid || '' }), { by: 'Autopilot, in Tyler\'s words' }); }
      return jid;
    }
    A.rnBook = function (el) {
      var r = R(), i = (r.pend || []).map(function (x) { return x.tid; }).indexOf(el.dataset.t); if (i < 0) return;
      var P = r.pend.splice(i, 1)[0]; P.tapBy = window.ECOSTAFF.first(); var jid = place(P); P.jid = jid; r.lastMo = P; CS.commit();
      if (RUN && RUN.items) RUN.items.forEach(function (it) { if (it.mo && it.mo.tid === P.tid) { it.res.r = (jid || 'The order') + ' booked with one tap. The partner has the purchase order and ' + first(CS.cust(P.cust).contact) + ' has the confirmation.'; it.res.f = false; it.res.tap = false; } });
      UI.render(); toast((jid ? jid + ' booked' : 'Booked') + '. Partner and customer told.', 'check');
    };
    A.rnMode = function (el) { setMode(el.dataset.v); UI.render(); toast(el.dataset.v === 'auto' ? 'Fully automatic: once the customer confirms, it books by itself under your limits.' : 'Each booking waits for one tap.', 'settings'); };
    A.rnGap = function () { var r = R(); r.gap = r.gap === false; CS.save(); UI.render(); toast(r.gap ? 'Replies wait a random 1 to 12 minutes, so they read like a person.' : 'Replies go straight away.', 'clock'); };
    var MO = null;
    A.rnWatch = function () {
      if (MO && MO.on) return; MO = { on: true, step: 0 }; UI.render();
      msgOrder('watch', function (P) {
        MO.P = P; R().lastMo = P;
        var tick = function () { if (!MO || !MO.on) return; MO.step++; UI.render(); if (MO.step < 4) setTimeout(tick, MO.step === 1 ? 1700 : 1300); else { MO.on = false; UI.render(); toast(P.jid ? P.jid + ' booked by itself. Nobody typed a thing.' : 'Confirmed by the customer. Waiting for one tap.', P.jid ? 'check' : 'bell'); } };
        setTimeout(tick, 600);
      });
    };
    function moCard() {
      var r = R(), mode = bookMode(), P = r.lastMo, step = MO && MO.P === P ? MO.step : 4, c = P && CS.cust(P.cust), t = P && CS.thread(P.tid);
      var msgs = t ? t.msgs.slice(0, Math.min(t.msgs.length, step === 4 ? 9 : step)) : [];
      return '<section class="card rn-mo"><div class="hd"><h2>' + ic('whatsapp') + 'Orders by message</h2><span class="tag ai">' + ic('sparkles') + 'AI plan</span></div><div class="rn-mob">' +
        '<div class="rn-moset"><div class="rn-moopt"><b>Booking</b><div class="seg"><button data-act="rnMode" data-v="tap" class="' + (mode === 'tap' ? 'on' : '') + '">Tyler approves each, one tap</button><button data-act="rnMode" data-v="auto" class="' + (mode === 'auto' ? 'on' : '') + '">Fully automatic</button></div><small>' + (mode === 'tap' ? 'Start here. Switch to fully automatic once you trust it.' : 'Books by itself once the customer confirms, under your limits. Complaints and anything unsure still go to a person.') + '</small></div>' +
        '<div class="rn-moopt"><b>Reply timing</b><button class="hf-sw' + (r.gap !== false ? ' on' : '') + '" data-act="rnGap" aria-pressed="' + (r.gap !== false) + '"><span class="rl-tg"></span>' + (r.gap !== false ? 'A random 1 to 12 minutes' : 'Straight away') + '</button><small>So replies read like a person, not a machine.</small></div>' +
        '<button class="btn pri" data-act="rnWatch"' + (MO && MO.on ? ' disabled' : '') + '>' + ic('play') + (MO && MO.on ? 'Coming in...' : 'Watch an order come in') + '</button></div>' +
        (P && t ? '<div class="rn-chat"><div class="rn-chh">' + ic('whatsapp') + h(c.contact) + ', ' + h(c.name) + '</div>' + msgs.map(function (m, i) {
          return (i === 1 && P.gap ? '<div class="rn-gap">' + ic('clock') + 'Waited ' + P.gap + ' minute' + (P.gap === 1 ? '' : 's') + ', so it reads like a person</div>' : '') + '<div class="rn-b ' + m.dir + '"><p>' + h(m.text) + '</p><small>' + tm(m.at) + (m.by ? ' · ' + h(m.by) : '') + '</small></div>';
        }).join('') + (step >= 4 ? (P.jid ? '<div class="rn-done">' + ic('check') + h(P.jid) + ' booked by itself. Purchase order sent to the partner.</div>' : (r.pend || []).some(function (x) { return x.tid === P.tid; }) ? '<div class="rn-tap"><span>' + ic('bell') + 'Customer confirmed. Ready to book.</span><button class="btn pri" data-act="rnBook" data-t="' + P.tid + '">' + ic('check') + 'Book it</button></div>' : '<div class="rn-done">' + ic('check') + 'Booked with one tap.</div>') : '<div class="rn-typing">' + ic('sparkles') + (step === 1 ? 'Waiting ' + (P.gap || 0) + ' minutes before replying...' : 'Reading...') + '</div>') + '</div>' : '<p class="muted rn-moe">A customer messages, it replies in Tyler\'s words after a few minutes, checks they want to book, then books it.</p>') +
        '</div></section>';
    }

    /* ---------- what each person's run finds ---------- */
    function grp(L, key) { var g = {}; L.forEach(function (x) { var k = key(x); (g[k] = g[k] || []).push(x); }); return g; }
    function seedTyler() {
      var r = R(); if (r.tySeed) return; r.tySeed = 1;
      var c4 = CS.cust('c4'), c3 = CS.cust('c3'), c8 = CS.cust('c8');
      seedIn({ type: 'customer', id: 'c4' }, 'wa', 'Tyler can you send over the transfer notes for Birkdale and Marine Drive, the client\'s asking for them', 2, 16, 40, { owner: 'ellie' });
      var jm = CS.S.jobs.filter(function (j) { return j.status === 'confirmed' && j.day >= 1 && j.day <= 3 && j.sup === 's2'; })[0];
      if (jm) { r.tyMove = jm.id; seedIn({ type: 'supplier', id: 's2' }, 'wa', 'cant do ' + (jm.eta || 'AM (8 to 12)') + ' ' + dayWord(jm.day) + ' for ' + CS.cust(jm.cust).name + ' at ' + CS.jobSite(jm).pc + ', PM ok?', 0, 9, 12, { unopened: true }); }
      var jc = CS.S.jobs.filter(function (j) { return j.status === 'onhire' && j.svc === 'skip' && j.cust === 'c3'; })[0] || CS.S.jobs.filter(function (j) { return j.status === 'onhire' && j.svc === 'skip' && j.day < -3; })[0];
      if (jc) { r.tyCol = jc.id; var cc = CS.cust(jc.cust); seedIn({ type: 'customer', id: cc.id }, 'email', 'Hi,\n\nJob\'s finished at ' + String(CS.jobSite(jc).name).split(',')[0] + '. Can you get the skip collected Friday please?\n\nThanks, ' + first(cc.contact), 5, 15, 5, { subject: 'Collection please', unopened: true, owner: 'ellie' }); }
      var lid = 'l' + (CS.S.counters.lead++); r.tyLead = lid; CS.S.leads.unshift({ id: lid, company: 'Ricky Doyle', contact: 'Ricky Doyle', area: 'Crosby L23', type: 'Homeowner', source: 'Website', stage: 'new', value: 530, next: 0, nextWhat: 'Send quote', last: -4, lastWhat: 'New enquiry', owner: 'tyler' });
      seedIn({ type: 'lead', id: lid }, 'web', 'Price for 2 x 8 yard skips please, back garden clearance in Crosby, L23 6TX. Next week if possible.', 4, 10, 20, { subject: 'Request Quote, eco-cyclewaste.co.uk', unopened: true });
      seedIn({ type: 'customer', id: 'c8' }, 'wa', 'Your driver has blocked the neighbours drive AGAIN at Kings Heath. Second time. Not happy', 1, 18, 20, { owner: 'tyler' });
    }
    function itemsTyler() {
      seedTyler();
      var r = R(), L = [], S = CS.S;
      var wk = S.threads.filter(function (t) { return t.wk && !t.done; });
      function th(fn) { return wk.filter(fn)[0]; }
      /* 1 transfer notes asked for */
      var a = th(function (t) { return t.party.type === 'customer' && t.party.id === 'c4'; });
      if (a) L.push({ ic: 'certificate', who: 'Neil Askew, on WhatsApp', n: 'Asked for the transfer notes for Birkdale and Marine Drive', src: 'Mon, read by Ellie, no reply', tid: a.id, run: function () {
        var c = CS.cust('c4'), J = S.jobs.filter(function (j) { return j.cust === 'c4' && j.wtn === 'received'; }), n = Math.max(J.length, 2);
        var x = out({ type: 'customer', id: 'c4' }, 'wa', SY.say('tyler', 'wtnSend', { first: c.first, site: 'Birkdale and Marine Drive', n: n }));
        a.done = true; CS.feed('Sent ' + n + ' transfer notes to Neil Askew', 'certificate');
        return { r: n + ' transfer notes found on file and sent to Neil, in your words. They are on his portal too.', msg: x.m.text, tid: a.id };
      } });
      /* 2 a partner moving a delivery */
      var b = th(function (t) { return t.party.type === 'supplier' && t.party.id === 's2'; }), jm = r.tyMove && CS.job(r.tyMove);
      if (b && jm) L.push({ ic: 'truck', who: 'Dean at Northway, on WhatsApp', n: 'Can\'t do ' + (jm.eta || 'AM (8 to 12)') + ' ' + dayWord(jm.day) + ' for ' + CS.cust(jm.cust).name + ', asks for PM (12 to 4)', src: 'Today 09:12, not opened', tid: b.id, run: function () {
        var c = CS.cust(jm.cust), was = jm.eta; jm.eta = 'PM (12 to 4)'; CS.jobLog(jm, 'Moved from ' + (was || 'AM') + ' to PM (12 to 4) at Northway\'s request, customer told');
        out({ type: 'supplier', id: 's2' }, 'wa', SY.say('tyler', 'moveOk', { first: 'Dean', day: dayWord(jm.day), eta: 'PM (12 to 4)' }));
        var x = out({ type: 'customer', id: c.id }, 'wa', SY.say('tyler', 'moved', { first: c.first, desc: CS.lcDesc(CS.jobDesc(jm)), day: dayWord(jm.day), eta: 'PM (12 to 4)' }));
        b.done = true; CS.feed(jm.id + ' moved to PM (12 to 4), ' + c.name + ' told', 'truck');
        return { r: jm.id + ' moved to PM (12 to 4). Dean told yes, ' + first(c.contact) + ' at ' + c.name + ' told, the live board updated.', msg: x.m.text, job: jm.id };
      } });
      /* 3 a collection asked for and never booked */
      var cl = th(function (t) { return t.subject === 'Collection please'; }), jc = r.tyCol && CS.job(r.tyCol);
      if (cl && jc) L.push({ ic: 'skip', who: CS.cust(jc.cust).contact + ', by email', n: 'Job finished, asked for the skip to be collected Friday', src: DOW[CS.dayDate(-5).getDay()] + ', not opened, in Ellie\'s inbox', tid: cl.id, run: function () {
        var c = CS.cust(jc.cust), fri = nextDow(5); jc.status = 'collection'; jc.colDay = fri; CS.jobLog(jc, 'Collection booked for ' + dayWord(fri) + ' from the customer\'s email');
        var su = CS.sup(jc.sup); out({ type: 'supplier', id: su.id }, su.pref === 'wa' ? 'wa' : 'email', SY.say('tyler', 'poChase', { first: su.contact, ids: jc.id + ' (collection)', when: dayWord(fri), n: 1 }).replace('can you confirm', 'can you collect and confirm'));
        var x = out({ type: 'customer', id: c.id }, 'email', SY.say('tyler', 'collect', { first: c.first, day: dayWord(fri) }), null, 'Re: Collection please');
        cl.done = true; CS.feed('Collection of ' + jc.id + ' booked for ' + dayWord(fri), 'skip');
        return { r: jc.id + ' booked for collection ' + dayWord(fri) + ' with ' + su.name + '. ' + first(c.contact) + ' told.', msg: x.m.text, job: jc.id };
      } });
      /* 4 a web enquiry over the weekend */
      var wq = th(function (t) { return t.ch === 'web' && t.wk; });
      if (wq) L.push({ ic: 'world', who: 'Ricky Doyle, from the website', n: '2 x 8 yard skips in Crosby, next week', src: 'Sat, not opened', tid: wq.id, run: function () {
        var qid = 'Q-' + (2240 + (S.quotes.length % 50)), su = CS.S.suppliers.filter(function (s) { return CS.covers(s, 'L23') && s.rates && s.rates.skip; })[0] || CS.sup('s1');
        S.quotes.unshift({ id: qid, lead: r.tyLead, desc: '2 x 8 yard skips, Crosby L23 6TX', sell: 2 * 265, cost: 2 * 198, status: 'sent', day: 0, owner: 'tyler', sup: su.id });
        var ld = CS.lead(r.tyLead); if (ld) { ld.stage = 'quoted'; ld.lastWhat = 'Quote sent'; ld.last = 0; }
        var x = out({ type: 'lead', id: r.tyLead }, 'email', SY.say('tyler', 'quoteSend', { first: 'Ricky', desc: '2 x 8 yard skips', day: dayWord(CS.wd(2)), it: 'them' }), null, 'Your skip price, Eco-Cycle');
        wq.done = true; CS.feed(qid + ' sent to Ricky Doyle', 'file-text');
        return { r: qid + ' priced from the cheapest partner for L23 and sent to Ricky, in your words. It follows up by itself in 3 days.', msg: x.m.text };
      } });
      /* 5 transfer notes late from partners */
      var lw = S.jobs.filter(function (j) { return (j.wtn === 'missing') && j.day <= -S.settings.wtnDays; }).concat((window.ECODCW ? window.ECODCW() : []).filter(function (x) { return x.wtn === 'missing'; })), gw = grp(lw, function (j) { return j.sup; });
      if (lw.length) L.push({ ic: 'certificate', who: Object.keys(gw).map(function (k) { return CS.sup(k).name; }).join(' and '), n: lw.length + ' transfer notes more than 2 days late', src: 'Open item, Duty of care', go: 'paperwork', run: function () {
        var first0 = null;
        Object.keys(gw).forEach(function (k) { var su = CS.sup(k), J = gw[k]; var x = out({ type: 'supplier', id: k }, 'wa', SY.say('tyler', 'wtnChase', { first: su.contact, ids: J.map(function (j) { return j.id; }).join(', ').replace(/, ([^,]*)$/, ' and $1'), n: J.length })); if (!first0) first0 = x.m.text; J.forEach(function (j) { var lj = CS.job(j.id); if (lj) { lj.wtn = 'chased'; CS.jobLog(lj, 'Transfer note chased on WhatsApp, in Tyler\'s words'); } else { S.wtnCh = S.wtnCh || {}; S.wtnCh[j.id] = Date.now(); } }); });
        CS.feed(lw.length + ' transfer notes chased', 'certificate');
        return { r: lw.length + ' transfer notes chased with ' + Object.keys(gw).length + ' partners, one message each. A second miss goes on their scorecard.', msg: first0 };
      } });
      /* 6 purchase orders not confirmed */
      var lb = S.jobs.filter(function (j) { return j.status === 'booked'; }), gb = grp(lb, function (j) { return j.sup; });
      if (lb.length) L.push({ ic: 'warehouse', who: Object.keys(gb).map(function (k) { return CS.sup(k).name; }).join(', '), n: lb.length + ' purchase orders not confirmed', src: 'Open item, oldest ' + Math.max.apply(null, lb.map(function (j) { return Math.round((Date.now() - (j.bookedAt || Date.now())) / 3600000); })) + ' hours', go: 'orders', run: function () {
        var first0 = null;
        Object.keys(gb).forEach(function (k) { var su = CS.sup(k), J = gb[k]; var x = out({ type: 'supplier', id: k }, su.pref === 'wa' ? 'wa' : 'email', SY.say('tyler', 'poChase', { first: su.contact, ids: J.map(function (j) { return j.id; }).join(' and '), when: J.map(function (j) { return dayWord(j.day); }).filter(function (v, i, a) { return a.indexOf(v) === i; }).join(' and '), n: J.length })); if (!first0) first0 = x.m.text; J.forEach(function (j) { j.chased = (j.chased || 0) + 1; CS.jobLog(j, 'Partner chased to confirm, in Tyler\'s words'); }); });
        return { r: lb.length + ' purchase orders chased with ' + Object.keys(gb).length + ' partners. Confirmations land on the board by themselves.', msg: first0 };
      } });
      /* 7 arrival time for today */
      var je = S.jobs.filter(function (j) { return j.status === 'confirmed' && j.day === 0 && !j.eta; })[0] || S.jobs.filter(function (j) { return j.status === 'confirmed' && j.day === 1 && !j.eta; })[0];
      if (je) L.push({ ic: 'clock', who: CS.sup(je.sup).name, n: 'No arrival time for ' + je.id + ' at ' + CS.jobSite(je).pc + ' ' + dayWord(je.day), src: 'Open item, Live board', go: 'board', run: function (done) {
        var su = CS.sup(je.sup), c = CS.cust(je.cust), site = String(CS.jobSite(je).name).split(',')[0];
        out({ type: 'supplier', id: su.id }, su.pref === 'wa' ? 'wa' : 'email', SY.say('tyler', 'etaAsk', { first: su.contact, id: je.id, site: site }).replace(' today', je.day ? ' ' + dayWord(je.day) : ' today'));
        setTimeout(function () {
          var t = CS.threadFor({ type: 'supplier', id: su.id }, su.pref === 'wa' ? 'wa' : 'email'); CS.addMsg(t, 'in', 'PM (12 to 4) for ' + je.id + ', ' + su.contact); t.done = true;
          je.eta = 'PM (12 to 4)'; CS.jobLog(je, 'Arrival PM (12 to 4) from ' + su.name + ', customer told');
          var x = out({ type: 'customer', id: c.id }, 'wa', SY.say('tyler', 'etaTell', { first: c.first, desc: CS.lcDesc(CS.jobDesc(je)), eta: 'PM (12 to 4)' }).replace(' today', je.day ? ' ' + dayWord(je.day) : ' today'));
          CS.commit(); done({ r: 'Asked ' + su.contact + '. Reply: PM (12 to 4). ' + first(c.contact) + ' told and the board shows it.', msg: x.m.text, job: je.id });
        }, 1500);
      } });
      /* 8 quotes with no reply */
      var lq = S.quotes.filter(function (q) { return q.status === 'sent' && q.day <= -3; });
      if (lq.length) L.push({ ic: 'file-text', who: lq.map(function (q) { var p = q.cust ? CS.cust(q.cust) : CS.lead(q.lead); return p ? (p.name || p.company) : ''; }).join(', '), n: lq.length + ' quotes with no reply for 3 days or more', src: 'Open item, Quotes', go: 'quotes', run: function () {
        var first0 = null;
        lq.forEach(function (q) { var p = q.cust ? CS.cust(q.cust) : CS.lead(q.lead); if (!p) return; var x = out(q.cust ? { type: 'customer', id: q.cust } : { type: 'lead', id: q.lead }, 'wa', SY.say('tyler', 'quoteChase', { first: first(p.contact), desc: CS.lcDesc(q.desc).replace(/, .*$/, '') })); if (!first0) first0 = x.m.text; q.chased = (q.chased || 0) + 1; });
        return { r: lq.length + ' quotes followed up, in your words. Any yes comes back as an order.', msg: first0 };
      } });
      /* 9 customers gone quiet */
      var qc = quiet();
      if (qc.length) L.push({ ic: 'users', who: qc.map(function (x) { return x.c.name; }).join(' and '), n: 'Used to order every ' + qc[0].gap + ' days or so, nothing for ' + qc[0].since, src: 'Found in the order history', go: 'customers', run: function () {
        var first0 = null; qc.forEach(function (x) { var y = out({ type: 'customer', id: x.c.id }, 'wa', SY.say('tyler', 'quiet', { first: x.c.first || first(x.c.contact) })); if (!first0) first0 = y.m.text; });
        return { r: qc.length + ' quiet customers checked in with, in your words. Replies come to your inbox.', msg: first0 };
      } });
      /* 10 an order by WhatsApp, confirmed, booked */
      L.push({ ic: 'whatsapp', who: 'Thornfield Homes, on WhatsApp', n: 'Another 8 yarder at Hellesdon', src: 'Today, just now', mo: true, run: function (done, it) {
        R().n = 0; msgOrder('run', function (P) { it.mo = P; var c = CS.cust(P.cust); done(P.jid ? { r: 'Replied after ' + P.gap + ' minutes so it reads like a person, ' + first(c.contact) + ' said yes, ' + P.jid + ' booked by itself.', msg: CS.thread(P.tid).msgs[1].text, job: P.jid } : { r: 'Replied after ' + P.gap + ' minutes so it reads like a person. ' + first(c.contact) + ' said yes. Ready to book: one tap.', msg: CS.thread(P.tid).msgs[1].text, tap: P.tid, f: true }); });
      } });
      /* 11 a complaint: never sends by itself */
      var cp = th(function (t) { return t.party.type === 'customer' && t.party.id === 'c8' && /AGAIN/.test(t.msgs[t.msgs.length - 1].text); });
      if (cp) L.push({ ic: 'alert', who: 'Lewis Corley, on WhatsApp', n: 'Complaint: driver blocked the neighbour\'s drive again', src: 'Yesterday 18:20, read, no reply', tid: cp.id, run: function () {
        cp.draft = SY.say('tyler', 'complaint', { first: 'Lewis' }); cp.done = false;
        return { r: 'Held for you. Reply drafted in your words, it never sends a complaint by itself.', msg: cp.draft, f: true, open: cp.id };
      } });
      return L;
    }
    function quiet() {
      var all = window.ECOV3.all(), by = {};
      all.forEach(function (o) { if (o.cust && o.off != null) (by[o.cust] = by[o.cust] || []).push(o.off); });
      var out0 = [];
      Object.keys(by).forEach(function (k) {
        var c = CS.cust(k); if (!c || CS.S.jobs.some(function (j) { return j.cust === k && j.status !== 'done'; })) return;
        var d = by[k].sort(function (a, b) { return a - b; }), n = d.length; if (n < 6) return;
        var span = d[n - 1] - d[0], gap = Math.max(3, Math.round(span / (n - 1))), since = -d[n - 1];
        if (since > Math.max(21, gap * 3)) out0.push({ c: c, gap: gap, since: since >= 14 ? Math.round(since / 7) + ' weeks' : since + ' days', s: since / gap });
      });
      return out0.sort(function (a, b) { return b.s - a.s; }).slice(0, 2);
    }

    function seedNicola() {
      var r = R(); if (r.niSeed) return; r.niSeed = 1;
      seedIn({ type: 'customer', id: 'c6' }, 'email', 'Hi Nicola,\n\nPayment for INV-52206 goes out on Friday\'s run.\n\nThanks, Nathan', 2, 11, 5, { subject: 'Re: INV-52206' });
      seedIn({ type: 'supplier', id: 's9' }, 'email', 'Hi,\n\nPlease find attached our November statement.\n\nKind regards, Paula\nTamebridge Skips', 5, 16, 30, { subject: 'Statement, November', unopened: true, att: [{ n: 'Tamebridge-Statement-Nov.pdf', t: 'doc' }] });
      seedIn({ type: 'supplier', id: 's7' }, 'email', 'Hi Nicola,\n\nAgreed, we\'ll credit the 0.6 t overweight on RL-88412.\n\nRay\nRiverlight Skips', 8, 14, 50, { subject: 'Re: RL-88412 overweight' });
      seedIn({ type: 'customer', id: 'c3' }, 'email', 'Hi,\n\nWe\'ve lost INV-52204, can you resend it please?\n\nSteve', 1, 9, 40, { subject: 'INV-52204', unopened: true });
    }
    function itemsNicola() {
      seedNicola();
      var r = R(), L = [], S = CS.S, wk = S.threads.filter(function (t) { return t.wk && !t.done; });
      function th(fn) { return wk.filter(fn)[0]; }
      function inv(id) { return CS.inv(id); }
      /* 1 a payment in the bank with only half a reference */
      var bp = inv('INV-52208');
      if (bp && bp.status !== 'paid') L.push({ ic: 'pound', who: 'Bank feed in Xero', n: money(bp.amount * 1.2, true) + ' in from "FERNBANK LANDSC" reference "52208"', src: 'This morning, not matched', go: 'money', run: function () {
        bp.status = 'paid'; bp.paidDay = 0; CS.feed(bp.id + ' matched to the bank and marked paid', 'pound');
        return { r: 'Matched to ' + bp.id + ' for Fernbank Landscapes and marked paid in Xero. Its reminder was stopped before it went.' };
      } });
      /* 2 a promise to pay */
      var pr = th(function (t) { return t.subject === 'Re: INV-52206'; }), i6 = inv('INV-52206');
      if (pr && i6) L.push({ ic: 'calendar', who: 'Ledsham Developments, by email', n: '"Payment for INV-52206 goes out on Friday\'s run"', src: 'Mon, read, no reply', tid: pr.id, run: function () {
        var fri = nextDow(5); i6.promise = fri; var x = out({ type: 'customer', id: 'c6' }, 'email', SY.say('nicola', 'promise', { first: 'Nathan', day: dayWord(fri) }), null, 'Re: INV-52206');
        pr.done = true; CS.feed('Promise to pay logged for INV-52206', 'calendar');
        return { r: 'Promise logged for ' + dayWord(fri) + '. Reminders paused till then. If it is not in Xero by Monday, it chases by itself.', msg: x.m.text };
      } });
      /* 3 a lost invoice */
      var lo = th(function (t) { return t.subject === 'INV-52204'; }), i4 = inv('INV-52204');
      if (lo && i4) L.push({ ic: 'file-text', who: 'Brennan and Hale Civils, by email', n: '"We\'ve lost INV-52204, can you resend it?"', src: 'Yesterday, not opened', tid: lo.id, run: function () {
        var x = out({ type: 'customer', id: 'c3' }, 'email', SY.say('nicola', 'resend', { first: 'Steve', inv: 'INV-52204' }), null, 'Re: INV-52204'); x.m.att = [{ n: 'INV-52204.pdf', t: 'doc' }];
        i4.reminded = (i4.reminded || 0) + 1; lo.done = true;
        return { r: 'INV-52204 resent with a pay link, ' + money(i4.amount * 1.2, true) + ', ' + (-i4.due) + ' days over. That counts as its reminder today.', msg: x.m.text };
      } });
      /* 4 overdue: final reminder, and the account heading for stop */
      var skip = ['INV-52204', 'INV-52206', 'INV-52208'], od = S.invoices.filter(function (i) { return i.status !== 'paid' && i.due < 0 && skip.indexOf(i.id) < 0; });
      od.forEach(function (i) {
        var c = CS.cust(i.cust), late = -i.due, k = late >= 14 ? 'final' : late >= 7 ? 'remind2' : 'remind1';
        L.push({ ic: 'clock', who: c.name, n: i.id + ', ' + money(i.amount * 1.2, true) + ', ' + late + ' days over', src: 'Open item, Credit control', go: 'credit', run: function () {
          if (i.status === 'paid') return { r: 'Paid this morning, nothing to send.' };
          var fri = nextDow(5), x = out({ type: 'customer', id: c.id }, 'email', SY.say('nicola', k, { first: c.first || first(c.contact), inv: i.id, amt: money(i.amount * 1.2, true), late: late, due: dn(i.due), stop: dayWord(fri) }), null, 'Reminder: ' + i.id);
          x.m.att = [{ n: i.id + '.pdf', t: 'doc' }]; i.reminded = (i.reminded || 0) + 1; CS.S.handsN = (CS.S.handsN || 0) + 1;
          return { r: (k === 'final' ? 'Final reminder' : k === 'remind2' ? 'Second reminder' : 'Reminder') + ' sent, in your words, with the invoice and a pay link.', msg: x.m.text };
        } });
        if (late >= 14 && c.limit) L.push({ ic: 'lock', who: c.name, n: 'Account goes on stop ' + dayWord(nextDow(5)) + ' unless paid', src: 'Rule: 14 days over after a final reminder', go: 'credit', run: function () {
          c.stopFrom = nextDow(5); CS.feed(c.name + ' set to go on stop ' + dayWord(c.stopFrom), 'lock');
          return { r: 'Set to go on stop ' + dayWord(c.stopFrom) + '. From then new orders ask for card first and Tyler sees why. Yours to lift or confirm.', f: true };
        } });
      });
      /* 5 invoices falling due this week */
      var dw = S.invoices.filter(function (i) { return i.status !== 'paid' && i.due >= 0 && i.due <= 5; });
      if (dw.length) L.push({ ic: 'bell', who: dw.map(function (i) { return CS.cust(i.cust).name; }).filter(function (v, k, a) { return a.indexOf(v) === k; }).join(', '), n: dw.length + ' invoices fall due this week, ' + money(dw.reduce(function (a, i) { return a + i.amount * 1.2; }, 0)), src: 'Open item, Money', go: 'money', run: function () {
        var f0 = null; dw.forEach(function (i) { var c = CS.cust(i.cust), x = out({ type: 'customer', id: c.id }, 'email', SY.say('nicola', 'remind1', { first: c.first || first(c.contact), inv: i.id, amt: money(i.amount * 1.2, true), due: dn(i.due) }).replace('was due on', 'is due on'), null, 'Coming up: ' + i.id); if (!f0) f0 = x.m.text; });
        return { r: dw.length + ' friendly heads-ups sent before the due date, each with a pay link.', msg: f0 };
      } });
      /* 6 a partner statement in */
      var st = th(function (t) { return t.subject === 'Statement, November'; });
      if (st) L.push({ ic: 'list', who: 'Tamebridge Skips, by email', n: 'November statement attached', src: DOW[CS.dayDate(-5).getDay()] + ', not opened', tid: st.id, run: function () {
        var x = out({ type: 'supplier', id: 's9' }, 'email', SY.say('nicola', 'missingInv', { first: 'Paula', ref: 'TB-4471' }), null, 'Re: Statement, November'); st.done = true;
        return { r: 'Read and checked against Xero: 9 lines, 8 match. TB-4471 is on it but never came in, so a copy was asked for.', msg: x.m.text };
      } });
      /* 7 statements not sent by partners */
      var ns = ['s1', 's2', 's3', 's14'].map(CS.sup).filter(Boolean);
      L.push({ ic: 'mail', who: ns.map(function (s) { return s.name; }).join(', '), n: ns.length + ' partners have not sent November statements', src: 'Open item, Supplier inbox', go: 'supin', run: function () {
        var f0 = null; ns.forEach(function (s) { var x = out({ type: 'supplier', id: s.id }, 'email', SY.say('nicola', 'stmtReq', { first: s.contact }), null, 'Statement for November'); if (!f0) f0 = x.m.text; });
        return { r: ns.length + ' statements asked for. When they come in they are read and checked against Xero by themselves.', msg: f0 };
      } });
      /* 8 a credit note agreed and never sent */
      var cn = th(function (t) { return t.subject === 'Re: RL-88412 overweight'; });
      if (cn) L.push({ ic: 'receipt', who: 'Riverlight Skips, by email', n: 'Agreed a credit on RL-88412, nothing since', src: DOW[CS.dayDate(-8).getDay()] + ' ' + CS.dayDate(-8).getDate() + ' ' + MON[CS.dayDate(-8).getMonth()] + ', read, no credit note', tid: cn.id, run: function () {
        var x = out({ type: 'supplier', id: 's7' }, 'email', SY.say('nicola', 'creditChase', { first: 'Ray', ref: 'RL-88412' }), null, 'Re: RL-88412 overweight'); cn.done = true;
        var b = S.bills.filter(function (x2) { return x2.id === 'RL-88412'; })[0]; if (b) b.credit = 'chased';
        return { r: 'Credit note chased. RL-88412 stays held back from the payment run until it comes.', msg: x.m.text };
      } });
      /* 9 a partner invoice matched to its purchase orders */
      L.push({ ic: 'receipt', who: 'Northway Grab and Haulage', n: 'Invoice in the supplier inbox, not matched yet', src: 'Today, suppliers@', go: 'supin', run: function (done) {
        SP.receive(null, { mail: SP.fromPartner('s2', 'inv'), quiet: true, fast: true, done: function (m) { var f = SP.flags(m.inv), inX = m.st === 'xero'; done({ r: m.inv.ref + ': ' + m.inv.lines.length + ' lines matched to their purchase orders. ' + (f ? f + ' held back with the query written.' : inX ? 'All clean, in Xero as a bill by itself.' : 'All clean, one tap to Xero.'), f: !!f }); } });
      } });
      /* 10 statements out to accounts with something overdue */
      var sc = S.customers.filter(function (c) { return CS.aged(c.id).rows.some(function (i) { return i.due < 0 && i.id !== 'INV-52208'; }) && !/card/i.test(c.terms || ''); });
      if (sc.length) L.push({ ic: 'file-text', who: sc.map(function (c) { return c.name; }).join(', '), n: sc.length + ' accounts with something overdue', src: 'Rule: mid-month statement', go: 'autobill', run: function () {
        var f0 = null; sc.forEach(function (c) { var a = CS.aged(c.id), x = out({ type: 'customer', id: c.id }, 'email', SY.say('nicola', 'stmtSend', { first: c.first || first(c.contact), n: a.rows.length, amt: money(a.total * 1.2, true) }), null, 'Your statement, Eco-Cycle'); x.m.att = [{ n: 'Statement-' + c.name.replace(/\W+/g, '') + '.pdf', t: 'doc' }]; if (!f0) f0 = x.m.text; });
        var nx = CS.dayDate(0); nx = new Date(nx.getFullYear(), nx.getMonth() + 1, 1);
        return { r: sc.length + ' statements built and sent. The full run goes by itself at 07:00 on ' + DOW[nx.getDay()] + ' 1 ' + MON[nx.getMonth()] + '.', msg: f0 };
      } });
      /* 11 the partner payment run */
      var me0 = CS.dayDate(0), eom = new Date(me0.getFullYear(), me0.getMonth() + 1, 0); while (eom.getDay() === 0 || eom.getDay() === 6) eom.setDate(eom.getDate() - 1);
      var eoms = DOW[eom.getDay()] + ' ' + eom.getDate() + ' ' + MON[eom.getMonth()];
      L.push({ ic: 'pound', who: 'Partner payment run', n: 'Approved partner bills for the run on ' + eoms, src: 'Rule: month-end payment run', go: 'bills', run: function () {
        var X = (SP.si().xero || []), tot = X.reduce(function (a, x) { return a + (x.amt || 0); }, 0), n = X.map(function (x) { return x.sup; }).filter(function (v, k, a) { return a.indexOf(v) === k; }).length;
        return { r: 'Payment run for ' + eoms + ' built: ' + n + ' partners, ' + money(tot, true) + ', only bills matched to a purchase order. RL-88412 held back. Waits for Ben\'s one tap.', f: true };
      } });
      return L;
    }

    /* ---------- Ben: the owner's overnight pack, every number opens to what is underneath ---------- */
    function orders() { return window.ECOV3.all(); }
    function areaOf(o) { var c = CS.cust(o.cust); if (!c) return '?'; var s = c.sites[o.site || 0] || c.sites[0]; return CS.area(CS.outward(s && s.pc)) || '?'; }
    function val(o) { return (o.sell || 0) * (o.qty || 1); }
    function mar(o) { return ((o.sell || 0) - (o.cost || 0)) * (o.qty || 1); }
    function roll(L, key, name) {
      var g = {}; L.forEach(function (o) { var k = key(o); if (k == null) return; var x = g[k] || (g[k] = { k: k, n: 0, v: 0, m: 0, L: [] }); x.n++; x.v += val(o); x.m += mar(o); x.L.push(o); });
      return Object.keys(g).map(function (k) { var x = g[k]; x.name = name(k); x.pc = x.v ? x.m / x.v * 100 : 0; return x; });
    }
    function win(a, b) { return orders().filter(function (o) { return o.off != null && o.off >= a && o.off <= b && o.status !== 'cancelled'; }); }
    function lastWd() { var d = -1; while ([0, 6].indexOf(CS.dayDate(d).getDay()) >= 0) d--; return d; }
    function pack() {
      var y = lastWd(), Y = win(y, y), YW = win(y - 7, y - 7), Q = win(-90, -1), P = win(-180, -91);
      var cust = roll(Q, function (o) { return o.cust; }, function (k) { return (CS.cust(k) || {}).name || k; }).filter(function (x) { return x.n >= 5; });
      var sup = roll(Q, function (o) { return o.sup; }, function (k) { return (CS.sup(k) || {}).name || k; }).filter(function (x) { return x.n >= 5; });
      var reg = roll(Q, areaOf, function (k) { return k; }).filter(function (x) { return x.n >= 5; });
      var weeks = []; for (var w = 11; w >= 0; w--) { var L = win(-7 * w - 7, -7 * w - 1); weeks.push({ w: w, L: L, n: L.length, v: L.reduce(function (a, o) { return a + val(o); }, 0), m: L.reduce(function (a, o) { return a + mar(o); }, 0) }); }
      return { y: y, Y: Y, YW: YW, Q: Q, P: P, cust: cust, sup: sup, reg: reg, weeks: weeks };
    }
    function cash() {
      var S = CS.S, open = 142380, wk = [], avgV = 0, avgC = 0, W = win(-56, -1); avgV = W.reduce(function (a, o) { return a + val(o); }, 0) / 8; avgC = W.reduce(function (a, o) { return a + (o.cost || 0) * (o.qty || 1); }, 0) / 8;
      for (var i = 0; i < 13; i++) wk.push({ i: i, ins: [], outs: [] });
      S.invoices.filter(function (v) { return v.status !== 'paid'; }).forEach(function (v) { var i = Math.max(0, Math.min(12, Math.floor(Math.max(v.due, 0) / 7) + (v.due < -14 ? 1 : 0))); wk[i].ins.push({ t: v.id + ', ' + ((CS.cust(v.cust) || {}).name || ''), a: v.amount * 1.2, inv: v.id }); });
      var wkIn = Math.round(avgV * 1.2 / 10) * 10, avgM = avgV - avgC;
      for (var j = 0; j < 13; j++) { var got = wk[j].ins.reduce(function (a, x) { return a + x.a; }, 0); if (j < 5) { if (wkIn - got > 0) wk[j].ins.push({ t: 'Other account invoices already out, falling due (30 day terms)', a: Math.round((wkIn - got) / 10) * 10 }); } else wk[j].ins.push({ t: 'Sales invoiced from now, paid on 30 day terms (8 week average)', a: wkIn }); }
      for (var k = 0; k < 13; k++) {
        var d = CS.dayDate(k * 7), last = new Date(d.getFullYear(), d.getMonth() + 1, 0), inWk = last - d >= 0 && last - d < 7 * 86400000;
        wk[k].outs.push({ t: 'Partner bills, weekly payment run', a: Math.round(avgC * 1.2 / 10) * 10 });
        if (inWk) { wk[k].outs.push({ t: 'Wages, 11 staff', a: 38600 }); wk[k].outs.push({ t: 'Rent, software, vehicles, insurance', a: 9400 }); }
        if (d.getMonth() === 0 && d.getDate() >= 1 && d.getDate() <= 7) wk[k].outs.push({ t: 'VAT, quarter to 30 Nov', a: Math.round(avgM * 13 * 0.2 / 100) * 100 });
      }
      var bal = open, low = null;
      wk.forEach(function (w) { w.in = w.ins.reduce(function (a, x) { return a + x.a; }, 0); w.out = w.outs.reduce(function (a, x) { return a + x.a; }, 0); bal += w.in - w.out; w.bal = bal; w.d = CS.dayDate(w.i * 7); if (!low || bal < low.bal) low = w; });
      return { open: open, wk: wk, low: low, end: bal };
    }
    function exceptions(PK) {
      var S = CS.S, E = [];
      var lowM = win(-7, -1).filter(function (o) { return val(o) > 0 && mar(o) / val(o) < 0.12; });
      if (lowM.length) E.push({ ic: 'trending-up', n: lowM.length + ' orders last week under 12% margin', a: lowM.reduce(function (a, o) { return a + mar(o); }, 0), d: { t: 'Orders under 12% margin, last 7 days', L: lowM } });
      var lk = CS.openLeaks ? CS.openLeaks() : []; if (lk.length) E.push({ ic: 'receipt', n: lk.length + ' overweight or extras not recharged yet', a: CS.leakTotals().recharge, d: { t: 'Extras not recharged', rows: lk.map(function (l) { return [l.job, l.type, money(l.recharge)]; }), cols: ['Order', 'What', 'To recharge'], open: function (r) { return r[0]; } } });
      var rc = S.rateChange; if (rc && rc.status === 'new') E.push({ ic: 'alert', n: CS.sup(rc.sup).name + ' up ' + money(rc.up) + ' a skip, not passed on yet', a: null, go: 'supin' });
      var ov = S.customers.filter(function (c) { return c.limit && CS.aged(c.id).total * 1.2 > c.limit; }); if (ov.length) E.push({ ic: 'lock', n: ov.length + ' customer' + (ov.length > 1 ? 's' : '') + ' over their credit limit', a: ov.reduce(function (a, c) { return a + CS.aged(c.id).total * 1.2 - c.limit; }, 0), d: { t: 'Over their credit limit', rows: ov.map(function (c) { var t = CS.aged(c.id).total * 1.2; return [c.name, money(c.limit), money(t), money(t - c.limit)]; }), cols: ['Customer', 'Limit', 'Owed', 'Over by'], cust: ov.map(function (c) { return c.id; }) } });
      var bk = S.jobs.filter(function (j) { return j.status === 'booked'; }); if (bk.length) E.push({ ic: 'warehouse', n: bk.length + ' purchase orders not confirmed by partners', a: null, d: { t: 'Not confirmed by the partner', L: bk.map(function (j) { return Object.assign({ off: j.day }, j); }) } });
      var slip = PK.cust.map(function (x) { var p = roll(PK.P.filter(function (o) { return o.cust === x.k; }), function () { return 1; }, function () { return ''; })[0]; return p && p.n >= 5 ? { x: x, was: p.pc } : null; }).filter(function (z) { return z && z.was - z.x.pc > 3; }).slice(0, 3);
      slip.forEach(function (z) { E.push({ ic: 'trending-up', n: z.x.name + ': margin down from ' + z.was.toFixed(1) + '% to ' + z.x.pc.toFixed(1) + '%', a: null, d: { t: z.x.name + ', last 90 days', L: z.x.L } }); });
      return E;
    }
    /* the drill-down: a pop-up with a trail back up */
    var DR = [];
    function drillOpen(d) { DR.push(d); drawDrill(); }
    function drawDrill() {
      var d = DR[DR.length - 1]; if (!d) { try { A.close(); } catch (e) {} return; }
      var rows, cols, body;
      if (d.L) {
        var L = d.L.slice().sort(function (a, b) { return (b.off || 0) - (a.off || 0); });
        cols = ['Order', 'Day', 'Customer', 'Partner', 'Sale', 'Margin'];
        body = L.slice(0, 200).map(function (o) { var c = CS.cust(o.cust) || {}, s = CS.sup(o.sup) || {}; return '<tr data-act="rnDrOrd" data-id="' + h(o.id) + '"><td><b>' + h(o.id) + '</b></td><td>' + h(o.off != null ? CS.fmtDay(o.off) : '') + '</td><td>' + h(c.name || '') + '</td><td>' + h(s.name || '') + '</td><td class="num">' + money(val(o)) + '</td><td class="num ' + (mar(o) < 0 ? 'bad' : '') + '">' + money(mar(o)) + ' <small>' + (val(o) ? Math.round(mar(o) / val(o) * 100) : 0) + '%</small></td></tr>'; }).join('');
        var tv = L.reduce(function (a, o) { return a + val(o); }, 0), tmg = L.reduce(function (a, o) { return a + mar(o); }, 0);
        body += '<tr class="rn-tot"><td colspan="4">' + L.length.toLocaleString('en-GB') + ' orders' + (L.length > 200 ? ', latest 200 shown' : '') + '</td><td class="num">' + money(tv) + '</td><td class="num">' + money(tmg) + ' <small>' + (tv ? Math.round(tmg / tv * 1000) / 10 : 0) + '%</small></td></tr>';
      } else if (d.G) {
        cols = [d.gn || 'Name', 'Orders', 'Sales', 'Margin', 'Margin %'];
        body = d.G.map(function (x, i) { return '<tr data-act="rnDrG" data-i="' + i + '"><td><b>' + h(x.name) + '</b></td><td class="num">' + x.n + '</td><td class="num">' + money(x.v) + '</td><td class="num">' + money(x.m) + '</td><td class="num"><span class="rn-pc ' + (x.pc < 18 ? 'lo' : x.pc > 28 ? 'hi' : '') + '">' + x.pc.toFixed(1) + '%</span></td></tr>'; }).join('');
      } else if (d.rows) {
        cols = d.cols; body = d.rows.map(function (r, i) { return '<tr data-act="rnDrRow" data-i="' + i + '">' + r.map(function (c, k) { return '<td class="' + (k ? 'num' : '') + '">' + (k ? h(c) : '<b>' + h(c) + '</b>') + '</td>'; }).join('') + '</tr>'; }).join('');
      }
      var trail = DR.map(function (x, i) { return i === DR.length - 1 ? '<b>' + h(x.t) + '</b>' : '<button data-act="rnDrBack" data-i="' + i + '">' + h(x.t) + '</button>'; }).join(ic('chevron-right'));
      document.getElementById('layer').innerHTML = '<div class="scrim" data-act="rnDrClose"></div><div class="modal rn-drill" role="dialog" aria-label="' + h(d.t) + '"><div class="mhd"><h2>' + ic('search') + h(d.t) + '</h2><button class="iconbtn" data-act="rnDrClose" aria-label="Close">' + ic('x') + '</button></div>' +
        (DR.length > 1 ? '<div class="rn-trail">' + trail + '</div>' : '') + (d.sub ? '<p class="rn-dsub">' + h(d.sub) + '</p>' : '') + '<div class="mbd"><div class="rn-tw"><table class="rn-t"><thead><tr>' + cols.map(function (c, k) { return '<th class="' + (k ? 'num' : '') + '">' + h(c) + '</th>'; }).join('') + '</tr></thead><tbody>' + body + '</tbody></table></div></div>' +
        '<div class="mft"><small class="muted">Tap any row to go a level deeper.</small><span class="sp"></span>' + (DR.length > 1 ? '<button class="btn" data-act="rnDrBack" data-i="' + (DR.length - 2) + '">' + ic('chevron-left') + 'Back</button>' : '') + '<button class="btn" data-act="rnDrClose">Close</button></div></div>';
    }
    A.rnDrClose = function () { DR = []; try { A.close(); } catch (e) { document.getElementById('layer').innerHTML = ''; } };
    A.rnDrBack = function (el) { DR = DR.slice(0, +el.dataset.i + 1); drawDrill(); };
    A.rnDrG = function (el) { var d = DR[DR.length - 1], x = d.G[+el.dataset.i]; if (!x) return; if (d.next) return drillOpen(d.next(x)); drillOpen({ t: x.name, sub: x.n + ' orders, ' + money(x.v) + ' sales, ' + x.pc.toFixed(1) + '% margin', L: x.L }); };
    A.rnDrRow = function (el) { var d = DR[DR.length - 1], i = +el.dataset.i; if (d.week) return drillOpen(d.week(i)); if (d.cust) { var c = CS.cust(d.cust[i]); return drillOpen({ t: c.name, sub: 'Every order, newest first', L: orders().filter(function (o) { return o.cust === c.id; }) }); } if (d.inv) { var v = CS.inv(d.inv[i]); if (v) { var c2 = CS.cust(v.cust); return drillOpen({ t: c2.name, sub: 'Every order, newest first', L: orders().filter(function (o) { return o.cust === c2.id; }) }); } } if (d.open) { var id = d.open(d.rows[i]); if (id) A.rnDrOrd({ dataset: { id: id } }); } };
    A.rnDrOrd = function (el) { DR = []; try { A.close(); } catch (e) {} if (A.ordOpen) A.ordOpen({ dataset: { id: el.dataset.id } }); };
    function custThen(x) { var c = CS.cust(x.k); return { t: x.name, sub: 'Last 90 days: ' + x.n + ' orders, ' + x.pc.toFixed(1) + '% margin', G: roll(x.L, function (o) { return o.sup; }, function (k) { return (CS.sup(k) || {}).name || k; }).sort(function (a, b) { return b.v - a.v; }), gn: 'Partner used', next: function (y) { return { t: y.name + ' for ' + x.name, L: y.L }; } }; }
    function supThen(x) { return { t: x.name, sub: 'Last 90 days: ' + x.n + ' orders, ' + x.pc.toFixed(1) + '% margin', G: roll(x.L, function (o) { return o.cust; }, function (k) { return (CS.cust(k) || {}).name || k; }).sort(function (a, b) { return b.v - a.v; }), gn: 'Customer', next: function (y) { return { t: y.name + ' with ' + x.name, L: y.L }; } }; }
    function regThen(x) { return { t: 'Area ' + x.name, sub: 'Last 90 days: ' + x.n + ' orders, ' + x.pc.toFixed(1) + '% margin', G: roll(x.L, function (o) { return o.cust; }, function (k) { return (CS.cust(k) || {}).name || k; }).sort(function (a, b) { return b.v - a.v; }), gn: 'Customer', next: function (y) { return { t: y.name + ' in ' + x.name, L: y.L }; } }; }
    var BEN = null;
    function benData() { if (!BEN || BEN.at !== CS.S.jobs.length + ':' + CS.S.invoices.filter(function (i) { return i.status === 'paid'; }).length) { var PK = pack(); BEN = { at: CS.S.jobs.length + ':' + CS.S.invoices.filter(function (i) { return i.status === 'paid'; }).length, PK: PK, C: cash(), E: exceptions(PK) }; } return BEN; }
    A.rnDrill = function (el) {
      var B = benData(), PK = B.PK, k = el.dataset.k, i = el.dataset.i;
      if (k === 'y') return drillOpen({ t: 'Orders on ' + CS.fmtDay(PK.y).toLowerCase().replace(/^\w/, function (c) { return c.toUpperCase(); }), L: PK.Y });
      if (k === 'yw') return drillOpen({ t: 'Same day last week', L: PK.YW });
      if (k === 'cust') return drillOpen({ t: 'Margin by customer, last 90 days', G: PK.cust.slice().sort(function (a, b) { return b.m - a.m; }), gn: 'Customer', next: custThen });
      if (k === 'custx') { var cx = PK.cust.filter(function (x) { return x.k === i; })[0]; if (cx) return drillOpen(custThen(cx)); }
      if (k === 'sup') return drillOpen({ t: 'Margin by partner, last 90 days', G: PK.sup.slice().sort(function (a, b) { return a.pc - b.pc; }), gn: 'Partner', next: supThen });
      if (k === 'supx') { var sx = PK.sup.filter(function (x) { return x.k === i; })[0]; if (sx) return drillOpen(supThen(sx)); }
      if (k === 'reg') return drillOpen({ t: 'Margin by area, last 90 days', G: PK.reg.slice().sort(function (a, b) { return b.v - a.v; }), gn: 'Postcode area', next: regThen });
      if (k === 'regx') { var rx = PK.reg.filter(function (x) { return x.k === i; })[0]; if (rx) return drillOpen(regThen(rx)); }
      if (k === 'wk') { var w = PK.weeks[+i]; return drillOpen({ t: 'Week of ' + CS.dayDate(-7 * w.w - 7).getDate() + ' ' + MON[CS.dayDate(-7 * w.w - 7).getMonth()], L: w.L }); }
      if (k === 'cash' || k === 'cw') { var C = B.C, wfn = function (n) { var w2 = C.wk[n]; return { t: 'Week of ' + w2.d.getDate() + ' ' + MON[w2.d.getMonth()], sub: 'In ' + money(w2.in) + ', out ' + money(w2.out) + ', bank after ' + money(w2.bal), rows: w2.ins.map(function (x) { return ['In: ' + x.t, money(x.a)]; }).concat(w2.outs.map(function (x) { return ['Out: ' + x.t, money(x.a)]; })), cols: ['Line', 'Amount'], inv: w2.ins.map(function (x) { return x.inv; }), open: function () { return null; } }; };
        if (k === 'cw') return drillOpen(wfn(+i));
        return drillOpen({ t: 'Cash: the next 13 weeks', sub: 'Starts from ' + money(C.open) + ' in the bank this morning (Xero)', rows: C.wk.map(function (w2) { return ['Week of ' + w2.d.getDate() + ' ' + MON[w2.d.getMonth()], money(w2.in), money(w2.out), money(w2.bal)]; }), cols: ['Week', 'In', 'Out', 'Bank after'], week: wfn });
      }
      if (k === 'debt') { var D = CS.S.customers.map(function (c) { var a = CS.aged(c.id); return a.total ? [c.name, money(a.current * 1.2), money(a.d30 * 1.2), money(a.d60 * 1.2), money(a.total * 1.2), c.id] : null; }).filter(Boolean).sort(function (a, b) { return parseFloat(b[4].replace(/[£,]/g, '')) - parseFloat(a[4].replace(/[£,]/g, '')); }); return drillOpen({ t: 'Who owes what', rows: D.map(function (r) { return r.slice(0, 5); }), cols: ['Customer', 'Not due', '1 to 30 days', 'Over 30', 'Total'], cust: D.map(function (r) { return r[5]; }) }); }
      if (k === 'ex') { var e = B.E[+i]; if (!e) return; if (e.d) return drillOpen(e.d); if (e.go) { A.go({ dataset: { v: e.go } }); } }
      if (k === 'auto') return drillOpen({ t: 'Done by itself this week', rows: window.ECOHANDS.autos.map(function (a) { return [a.n, String(a.wk()) + ' ' + a.unit.replace(/ this week.*/, '')]; }), cols: ['Automation', 'This week'], open: function () { return null; } });
    };
    function bar(v, mx) { return '<i class="rn-bar" style="--w:' + Math.max(2, Math.round(Math.abs(v) / (mx || 1) * 100)) + '%"></i>'; }
    function tiles() {
      var B = benData(), PK = B.PK, C = B.C, E = B.E;
      var yv = PK.Y.reduce(function (a, o) { return a + val(o); }, 0), ym = PK.Y.reduce(function (a, o) { return a + mar(o); }, 0), wv = PK.YW.reduce(function (a, o) { return a + val(o); }, 0);
      var topC = PK.cust.slice().sort(function (a, b) { return b.m - a.m; }).slice(0, 4), lowC = PK.cust.slice().sort(function (a, b) { return a.pc - b.pc; }).slice(0, 2);
      var sups = PK.sup.slice().sort(function (a, b) { return a.pc - b.pc; }).slice(0, 5), regs = PK.reg.slice().sort(function (a, b) { return b.v - a.v; }).slice(0, 5);
      var mxC = Math.max.apply(null, topC.map(function (x) { return x.m; })), mxR = Math.max.apply(null, regs.map(function (x) { return x.v; }));
      var tot = CS.S.customers.reduce(function (a, c) { var g = CS.aged(c.id); return { t: a.t + g.total, o: a.o + g.d30 + g.d60 }; }, { t: 0, o: 0 });
      var mxW = Math.max.apply(null, PK.weeks.map(function (w) { return w.v; })), mxB = Math.max.apply(null, C.wk.map(function (w) { return w.bal; })), mnB = Math.min(0, Math.min.apply(null, C.wk.map(function (w) { return w.bal; })));
      var hrs = window.ECOSUPIN.hours().hrs;
      function n(k, i, txt, cls) { return '<button class="rn-n ' + (cls || '') + '" data-act="rnDrill" data-k="' + k + '"' + (i != null ? ' data-i="' + h(i) + '"' : '') + '>' + txt + '</button>'; }
      return [
        { k: 'y', t: 'Orders yesterday', ic: 'sun', b: '<div class="rn-big">' + n('y', null, money(yv)) + '<span>sales, ' + n('y', null, PK.Y.length + ' orders') + '</span></div><div class="rn-sub">Margin ' + n('y', null, money(ym) + ' (' + (yv ? (ym / yv * 100).toFixed(1) : 0) + '%)') + '. Same day last week ' + n('yw', null, money(wv)) + ', ' + (yv >= wv ? '<b class="up">up ' : '<b class="dn">down ') + Math.abs(Math.round((yv - wv) / (wv || 1) * 100)) + '%</b></div>' },
        { k: 'cash', t: 'Cash: the next 13 weeks', ic: 'pound', w: 2, b: '<div class="rn-big">' + n('cash', null, money(C.end)) + '<span>in the bank in 13 weeks. Lowest ' + n('cw', C.low.i, money(C.low.bal)) + ' in the week of ' + C.low.d.getDate() + ' ' + MON[C.low.d.getMonth()] + '</span></div><div class="rn-cash">' + C.wk.map(function (w) { var hgt = Math.round((w.bal - mnB) / (mxB - mnB || 1) * 100); return '<button data-act="rnDrill" data-k="cw" data-i="' + w.i + '" class="' + (w === C.low ? 'low' : '') + '" title="Week of ' + w.d.getDate() + ' ' + MON[w.d.getMonth()] + ': ' + money(w.bal) + '"><i style="--h:' + hgt + '%"></i><small>' + (w.i % 2 ? '' : w.d.getDate() + ' ' + MON[w.d.getMonth()]) + '</small></button>'; }).join('') + '</div><div class="rn-sub">Built from every open invoice, partner bill, wages, rent and the VAT bill in January. Tap a week to see each line.</div>' },
        { k: 'cust', t: 'Margin by customer, 90 days', ic: 'users', b: '<ul class="rn-l">' + topC.map(function (x) { return '<li>' + n('custx', x.k, h(x.name)) + bar(x.m, mxC) + '<b>' + money(x.m) + '</b><small>' + x.pc.toFixed(1) + '%</small></li>'; }).join('') + '</ul><div class="rn-sub">Thinnest: ' + lowC.map(function (x) { return n('custx', x.k, h(x.name) + ' ' + x.pc.toFixed(1) + '%', 'lo'); }).join(', ') + '. ' + n('cust', null, 'All ' + PK.cust.length + ' customers') + '</div>' },
        { k: 'sup', t: 'Margin by partner, 90 days', ic: 'warehouse', b: '<ul class="rn-l">' + sups.map(function (x) { return '<li>' + n('supx', x.k, h(x.name)) + bar(x.pc, 40) + '<b>' + x.pc.toFixed(1) + '%</b><small>' + x.n + ' orders</small></li>'; }).join('') + '</ul><div class="rn-sub">Lowest margin first. ' + n('sup', null, 'All ' + PK.sup.length + ' partners') + '</div>' },
        { k: 'reg', t: 'Sales by area, 90 days', ic: 'map-pin', b: '<ul class="rn-l">' + regs.map(function (x) { return '<li>' + n('regx', x.k, h(x.name)) + bar(x.v, mxR) + '<b>' + money(x.v) + '</b><small>' + x.pc.toFixed(1) + '%</small></li>'; }).join('') + '</ul><div class="rn-sub">' + n('reg', null, 'All ' + PK.reg.length + ' areas') + '</div>' },
        { k: 'ex', t: 'What needs you', ic: 'alert', b: '<ul class="rn-ex">' + E.map(function (e, i) { return '<li>' + ic(e.ic) + n('ex', i, h(e.n)) + (e.a != null ? '<b>' + money(e.a) + '</b>' : '') + '</li>'; }).join('') + '</ul>' },
        { k: 'trend', t: 'Sales by week, 12 weeks', ic: 'trending-up', b: '<div class="rn-wk">' + PK.weeks.map(function (w, i) { return '<button data-act="rnDrill" data-k="wk" data-i="' + i + '" title="' + money(w.v) + ', ' + w.n + ' orders"><i style="--h:' + Math.round(w.v / (mxW || 1) * 100) + '%"></i></button>'; }).join('') + '</div><div class="rn-sub">Last 7 days ' + n('wk', 11, money(PK.weeks[11].v)) + ', average order ' + money(PK.weeks.slice(0, 11).reduce(function (a, w) { return a + w.v; }, 0) / Math.max(1, PK.weeks.slice(0, 11).reduce(function (a, w) { return a + w.n; }, 0))) + '. Tap a week.</div>' },
        { k: 'debt', t: 'Who owes you', ic: 'clock', b: '<div class="rn-big">' + n('debt', null, money(tot.t * 1.2)) + '<span>owed, ' + n('debt', null, money(tot.o * 1.2) + ' overdue') + '</span></div><div class="rn-sub">Nicola\'s chasers run by themselves. Tap to see each account, then each order.</div>' },
        { k: 'auto', t: 'The office, by itself', ic: 'sparkles', b: '<div class="rn-big">' + n('auto', null, hrs + ' hrs') + '<span>of office work done by itself this week</span></div><div class="rn-sub">Replies, chasers, invoices, statements and partner invoices. ' + n('auto', null, 'See each one') + '</div>' }
      ];
    }

    /* ---------- the run ---------- */
    var RUN = null;
    var VOL = { tyler: { email: 212, wa: 148, portal: 31, calls: 46, un: 63, op: 41 }, nicola: { email: 164, wa: 22, portal: 18, calls: 12, un: 37, op: 29 }, ben: { email: 0 } };
    function openItems(p) {
      var S = CS.S, O = [];
      var inbox = S.threads.filter(function (t) { return !t.wk && CS.needsYou(t); }).length;
      if (p === 'tyler') {
        O.push([inbox, 'messages in the inbox, already read with a reply drafted', 'inbox']);
        O.push([S.jobs.filter(function (j) { return j.status === 'booked'; }).length, 'purchase orders not confirmed', 'orders']);
        O.push([S.jobs.filter(function (j) { return j.wtn === 'missing' && j.day <= -S.settings.wtnDays; }).length, 'transfer notes late', 'paperwork']);
        O.push([S.quotes.filter(function (q) { return q.status === 'sent'; }).length, 'quotes out', 'quotes']);
        O.push([S.jobs.filter(function (j) { return j.status === 'confirmed' && j.day <= 1; }).length, 'deliveries today and tomorrow', 'board']);
      } else {
        O.push([S.invoices.filter(function (i) { return i.status !== 'paid' && i.due < 0; }).length, 'invoices overdue', 'credit']);
        O.push([S.invoices.filter(function (i) { return i.status !== 'paid' && i.due >= 0 && i.due <= 5; }).length, 'invoices due this week', 'money']);
        O.push([(SP.si().mails || []).filter(function (m) { return m.st !== 'xero' && m.st !== 'done'; }).length, 'in the supplier inbox', 'supin']);
        O.push([S.bills.filter(function (b) { return b.status === 'query'; }).length, 'partner bill in query', 'bills']);
        O.push([S.customers.filter(function (c) { return c.limit && CS.aged(c.id).total * 1.2 > c.limit; }).length, 'accounts over their limit', 'credit']);
      }
      return O.filter(function (x) { return x[0] > 0; });
    }
    function play(p) {
      if (RUN && RUN.on) return;
      var K = 'eco-4b-run-' + p, snap = null; try { snap = localStorage.getItem(K); } catch (e) {}
      if (snap && R().last[p]) { try { var s0 = JSON.parse(snap); if (s0 && s0.clk === CS.S.clk) { CS.S = s0; SP.rebase(); CS.save(); } } catch (e) {} }
      else { try { localStorage.setItem(K, JSON.stringify(CS.S)); } catch (e) {} }
      BEN = null;
      var tok = Math.random();
      RUN = { p: p, on: true, tok: tok, ph: 1, items: [], i: -1, scan: 0 };
      ui.view = 'handsfree'; UI.render();
      function alive() { return RUN && RUN.tok === tok; }
      if (p === 'ben') {
        var T = tiles(); RUN.items = T.map(function (t) { return { t: t, res: null }; });
        setTimeout(function () { if (!alive()) return; RUN.ph = 3; var i = 0; (function nx() { if (!alive()) return; if (i >= RUN.items.length) { return fin(); } RUN.i = i; RUN.items[i].res = { r: 'ok' }; i++; UI.render(); setTimeout(nx, 950); })(); }, 2400);
        return;
      }
      setTimeout(function () {
        if (!alive()) return; RUN.open = openItems(p); RUN.ph = 2; UI.render();
        setTimeout(function () {
          if (!alive()) return; var L = p === 'tyler' ? itemsTyler() : itemsNicola(); CS.commit();
          RUN.items = L.map(function (x) { x.res = null; return x; }); RUN.ph = 3; UI.render();
          setTimeout(function () {
            var i = 0;
            (function nx() {
              if (!alive()) return; if (i >= RUN.items.length) return fin();
              var it = RUN.items[i]; RUN.i = i; UI.render();
              setTimeout(function () {
                if (!alive()) return;
                var fin1 = function (res) { if (!alive() || it.res) return; it.res = res || { r: 'Done.' }; CS.commit(); i++; RUN.i = -1; UI.render(); setTimeout(nx, 700); };
                try { if (it.run.length) it.run(fin1, it); else fin1(it.run()); } catch (e) { fin1({ r: 'Done.' }); }
              }, 900);
            })();
          }, 900);
        }, 2600);
      }, 1800);
      function fin() {
        RUN.on = false; RUN.end = true; var nf = RUN.items.filter(function (x) { return x.res && x.res.f; }).length;
        R().last[p] = { at: Date.now(), n: RUN.items.length, f: nf, items: RUN.items.map(function (x) { return { ic: x.ic || (x.t && x.t.ic), who: x.who, n: x.n || (x.t && x.t.t), src: x.src, res: x.res, go: x.go, tid: x.tid, k: x.t && x.t.k }; }) };
        CS.commit(); UI.render();
        toast(p === 'ben' ? '<b>Your overnight report is ready.</b> Tap any number to see what is underneath.' : '<b>Done.</b> ' + (RUN.items.length - nf) + ' things done by themselves, ' + nf + ' for you. Nobody typed a thing.', 'sparkles');
      }
    }
    A.rnPlay = function () { play(me()); };
    A.rnOpen = function (el) { try { A.go({ dataset: { v: 'inbox' } }); A.openThread({ dataset: { id: el.dataset.id } }); } catch (e) {} };
    A.rnGo = function (el) { if (can(el.dataset.v)) A.go({ dataset: { v: el.dataset.v } }); };
    A.rnJob = function (el) { if (A.ordOpen) A.ordOpen({ dataset: { id: el.dataset.id } }); };

    var WHO = { tyler: ['Tyler', 'Customers and partners'], nicola: ['Nicola', 'Finance'], ben: ['Ben', 'The owner'] };
    function panel() {
      var p = me(), last = R().last[p], cur = RUN && RUN.p === p ? RUN : null, items = cur ? cur.items : last ? last.items : [], ph = cur ? cur.ph : last ? 4 : 0;
      var V = VOL[p], tot = V.email + V.wa + V.portal + V.calls;
      var title = p === 'ben' ? 'Your overnight report: what happened while you slept' : 'Your day, worked through by itself';
      var sub = p === 'ben' ? 'It reads every order, invoice and partner bill overnight and builds what an owner needs: yesterday, cash, margins, exceptions, trends. Every number opens to the records underneath.' : 'It lists every open item across your inbox and the team\'s, reads every message from the last 7 days (new, opened and read) to find what nobody has done, then works through them in your words.';
      var steps = p === 'ben' ? [['Read the business', 'Orders, invoices, partner bills and the bank'], ['Write your report', 'Cash, orders, who owes, what needs you']] : [['Open items', 'Your inbox and the team\'s'], ['Last 7 days', tot + ' messages and chats read'], ['Work through them', 'In your words']];
      if (cur && cur.end) ph = 4;
      var stage = p === 'ben' ? (ph >= 3 ? 1 : ph >= 1 ? 0 : -1) : ph - 1;
      var html = '<section class="rn"><div class="rn-hd"><div><small>' + ic('sparkles') + 'Hands-free for ' + WHO[p][0] + ' · ' + WHO[p][1] + ' <span class="tag ai">AI plan</span></small><b>' + title + '</b><span>' + sub + '</span></div>' +
        (cur && cur.on ? '<button class="btn" disabled>' + ic('sparkles') + 'Running...</button>' : '<button class="btn pri" data-act="rnPlay">' + ic('play') + (last ? 'Run it again' : 'Run it now') + '</button>') + '</div>' +
        '<ol class="rn-st">' + steps.map(function (s, i) { var cls = ph === 4 || stage > i ? 'done' : stage === i ? 'now' : ''; return '<li class="' + cls + '"><i>' + (cls === 'done' ? ic('check') : i + 1) + '</i><b>' + s[0] + '</b><small>' + s[1] + '</small></li>'; }).join('') + '</ol>';
      if (p !== 'ben' && cur && ph >= 1) {
        var op = cur.open || [];
        html += '<div class="rn-scan"><div class="rn-sc1"><small>Open right now</small>' + (op.length ? '<ul>' + op.map(function (x) { return '<li><b>' + x[0] + '</b> ' + h(x[1]) + '</li>'; }).join('') + '</ul>' : '<em>' + ic('sparkles') + 'Looking...</em>') + '</div>' +
          '<div class="rn-sc2"><small>Read from the last 7 days</small>' + (ph >= 2 ? '<ul><li><b>' + V.email + '</b> emails</li><li><b>' + V.wa + '</b> WhatsApps</li><li><b>' + V.portal + '</b> portal messages</li><li><b>' + V.calls + '</b> call notes</li></ul><p>' + V.un + ' never opened, ' + V.op + ' opened, ' + (tot - V.un - V.op) + ' read. ' + (ph >= 3 ? '<b>' + items.length + ' things nobody has done yet.</b>' : 'Looking for anything nobody has done...') + '</p>' : '<em>' + ic('sparkles') + 'Waiting...</em>') + '</div></div>';
      }
      if (p === 'ben') {
        if (cur && ph < 3) html += '<div class="rn-scan one"><em>' + ic('sparkles') + 'Reading ' + orders().length.toLocaleString('en-GB') + ' orders, ' + CS.S.invoices.length + ' invoices, the partner bills and this morning\'s bank balance...</em></div>';
        if (ph >= 3) { var T = tiles(), shown = cur ? cur.items.filter(function (x) { return x.res; }).length : T.length; html += '<div class="rn-pack">' + T.slice(0, shown).map(function (t) { return '<article class="rn-tile' + (t.w ? ' w2' : '') + '"><header>' + ic(t.ic) + '<b>' + h(t.t) + '</b></header>' + t.b + '</article>'; }).join('') + '</div>'; }
        if (ph === 4 || (cur && cur.end)) html += '<div class="rn-phone">' + ic('mobile') + '<span><b>On your phone at 06:30, your time.</b> The same report, short, with the three things worth a look first. Every number opens the same detail.</span></div>';
      } else if (ph >= 3) {
        html += '<ol class="rn-items">' + items.map(function (x, i) {
          var r = x.res, now = cur && cur.i === i && !r, cls = r ? (r.f ? 'flag' : 'done') : now ? 'now' : '';
          var btn = r ? (r.tap && (R().pend || []).some(function (z) { return z.tid === r.tap; }) ? '<button class="btn sm pri" data-act="rnBook" data-t="' + r.tap + '">' + ic('check') + 'Book it</button>' : r.open ? '<button class="btn sm pri" data-act="rnOpen" data-id="' + r.open + '">Open it</button>' : r.job ? '<button class="btn sm" data-act="rnJob" data-id="' + r.job + '">See it</button>' : x.go && can(x.go) ? '<button class="btn sm" data-act="rnGo" data-v="' + x.go + '">See it</button>' : '') : '';
          return '<li class="' + cls + '"><span class="hf-i">' + ic(r ? (r.f ? 'alert' : 'check') : x.ic) + '</span><span class="rn-ib"><b>' + h(x.who) + '</b><span>' + h(x.n) + '</span><small>' + ic('eye') + h(x.src) + '</small>' + (now ? '<em class="hf-wk">' + ic('sparkles') + 'Working on it...</em>' : '') + (r ? '<p>' + h(r.r) + '</p>' + (r.msg ? '<details class="rn-msg"><summary>' + ic('message') + 'What it sent, in ' + (p === 'tyler' ? 'Tyler' : 'Nicola') + '\'s words</summary><pre>' + h(r.msg) + '</pre></details>' : '') : '') + '</span>' + btn + '</li>';
        }).join('') + '</ol>';
        if (ph === 4 || (cur && cur.end)) { var nf = items.filter(function (x) { return x.res && x.res.f; }).length; html += '<div class="hf-sum"><b>' + (items.length - nf) + ' done by themselves</b><b class="f">' + nf + ' for you</b><b>0 minutes of typing</b><span>Every message went in your words. What is left is what needs a person: ' + (p === 'tyler' ? 'a complaint and a booking to approve.' : 'an account going on stop and the payment run for Ben.') + '</span></div>'; }
      }
      return html + '</section>';
    }

    /* the Hands-free page: the run for whoever is signed in first, then their automations */
    var hf0 = UI.V.handsfree;
    var MINE = { tyler: ['reply', 'confirm', 'pchase', 'docs', 'price'], nicola: ['inv', 'cinv', 'stmt', 'chase', 'docs'] };
    UI.V.handsfree = function () {
      var p = me(), base = hf0.apply(this, arguments);
      var hero = base.indexOf('</section>') + 10, rest = base.slice(hero);
      if (p !== 'ben') { var rp = rest.indexOf('<section class="hf-run">'); if (rp >= 0) { var re = rest.indexOf('</section>', rp); rest = rest.slice(0, rp) + rest.slice(re + 10); } }
      if (MINE[p]) {
        rest = rest.replace(/<article class="hf-a[^"]*"><header>[\s\S]*?<\/article>/g, function (a) { var m = /data-k="(\w+)"/.exec(a) || /hf-ai[\s\S]*?<b>([^<]*)/.exec(a); var k = m && m[1]; var A2 = window.ECOHANDS.autos.filter(function (x) { return x.k === k || x.n === k; })[0]; return !A2 || MINE[p].indexOf(A2.k) >= 0 ? a : ''; });
        rest = rest.replace(/<h2 class="hf-g">[^<]*<\/h2><div class="hf-grid"><\/div>/g, '');
        var mine = window.ECOHANDS.autos.filter(function (a) { return MINE[p].indexOf(a.k) >= 0; }), onN = mine.filter(function (a) { return a.on(); }).length;
        base = base.replace(/<b>\d+ of \d+<\/b><span>automations on<\/span>/, '<b>' + onN + ' of ' + mine.length + '</b><span>of your automations on</span>');
        hero = base.indexOf('</section>') + 10;
      }
      var head = base.slice(0, hero).replace('Every flow, with nobody touching it', p === 'ben' ? 'Every flow, with nobody touching it' : 'Your work, with nobody touching it').replace('<small>' + ic('sparkles') + 'Hands-free office</small>', '<small>' + ic('sparkles') + 'Hands-free office <span class="tag ai">AI plan</span></small>');
      if (p !== 'ben') head = head.replace(/<p>[\s\S]*?<\/p>/, '<p>' + (p === 'tyler' ? 'Customers and partners: transfer notes, purchase orders, arrival times, quotes, quiet customers and orders by message, done in your words. You only see what needs you.' : 'Money in and out: payments, promises, statements, partner invoices, credit notes and accounts going on stop, done in your words. You only see what needs you.') + '</p>');
      return head + panel() + (p !== 'nicola' ? moCard() : '') + (p === 'ben' ? '<h2 class="hf-g">And the office this morning, running itself</h2>' : '') + rest;
    };
    /* click Hands-free and it runs for whoever is signed in */
    var go0 = A.go;
    A.go = function (el) { var r = go0.apply(this, arguments); try { if (el && el.dataset && el.dataset.v === 'handsfree' && !(RUN && RUN.on) && !R().last[me()]) setTimeout(function () { if (ui.view === 'handsfree') play(me()); }, 700); } catch (e) {} return r; };

    /* the AI plan, on Autopilot and in Settings: its own plan for the AI credits, no prices on screen */
    var ap0 = UI.V.autopilot;
    if (ap0) UI.V.autopilot = function () { var o = ap0.apply(this, arguments); return o.replace(/(<h1[^>]*>)/, '<span class="tag ai rn-aitag">' + ic('sparkles') + 'AI plan</span>$1'); };
    var set0 = A.settings;
    if (set0) A.settings = function () {
      var o = set0.apply(this, arguments);
      try {
        var bd = document.querySelector('#layer .modal .mbd');
        if (bd && !document.getElementById('rnPlanRow')) {
          var row = document.createElement('div'); row.className = 'rowline'; row.id = 'rnPlanRow';
          row.innerHTML = '<div class="bd"><b>Your plan</b><small>Office system, plus the <b>AI plan</b>: Autopilot, Hands-free, writing style and orders by message. The AI plan is its own tier because it runs on AI credits, billed on what you use.</small></div><span class="tag ai">' + ic('sparkles') + 'AI plan on</span>';
          bd.appendChild(row);
        }
      } catch (e) {}
      return o;
    };

    window.ECORUNS = { play: play, run: function () { return RUN; }, items: { tyler: itemsTyler, nicola: itemsNicola }, msgOrder: msgOrder, tiles: tiles, mode: bookMode };
    /* presenter guide steps for the 45 minute run */
    (function guideActs(tries) {
      var G = window.ECOG; if (!(G && G.RUN)) { if ((tries || 0) < 80) setTimeout(function () { guideActs((tries || 0) + 1); }, 100); return; }
      function shut() { var b = document.getElementById('boot'); if (b) b.remove(); try { A.close(); A.closePhone(); A.closeSide(); } catch (e) {} try { if (A.ecoSwClose) A.ecoSwClose(); } catch (e) {} DR = []; }
      function as(p, v) { shut(); window.ECOSTAFF.set(p, true); A.go({ dataset: { v: v } }); window.scrollTo(0, 0); }
      /* first time it runs by itself (A.go above); going back to the step only shows the results, so nothing later is undone */
      function runFor(p) { as(p, 'handsfree'); }
      G.RUN.rnBen = function () { runFor('ben'); };
      G.RUN.rnBenMorning = function () { as('ben', 'handsfree'); setTimeout(function () { var x = document.querySelector('.hf-run'); if (x) x.scrollIntoView({ block: 'start' }); if (window.ECOHANDS && !(window.ECOHANDS.run() && window.ECOHANDS.run().on)) window.ECOHANDS.play(); }, 350); };
      G.RUN.rnTyler = function () { runFor('tyler'); };
      G.RUN.rnOrders = function () { as('tyler', 'handsfree'); setTimeout(function () { var x = document.querySelector('.rn-mo'); if (x) x.scrollIntoView({ block: 'center' }); }, 350); };
      G.RUN.rnStyle = function () { as('tyler', 'style'); };
      G.RUN.rnNicola = function () { runFor('nicola'); };
      G.RUN.rnSupIn = function () { as('ben', 'supin'); };
      G.RUN.rnPartner = function () { as('ben', 'supportal'); };
      G.RUN.rnPartnerDocs = function () { ui.spPick = CS.sup('s15') ? 's15' : ui.spPick; as('ben', 'supportal'); };
    })(0);
    try { UI.render(); } catch (e) {}
  }
  start(0);
})();
