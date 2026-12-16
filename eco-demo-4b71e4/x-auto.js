/* Autopilot and the AI usage meter (Jack, 1 Dec). Ben is moving to Thailand with 11 staff in Liverpool: the business runs
   whether he's in Liverpool or not.
   - Autopilot reads every email and WhatsApp that comes in to anyone, sorts it (new order, quote request, change or cancel,
     chase, complaint, partner message, invoice query) and writes the reply in that person's words. Routine work goes end to
     end: priced, partner booked, customer confirmed. Ben sets, per type: Off, Draft only, One-tap approve, or Auto-send
     (under an amount where money is involved). It only acts when it is sure enough; anything else goes to a person.
     Complaints never send themselves.
   - Autopilot today on Ben's control room, the Autopilot page (waiting for one tap, needs a person, handled by itself, the
     rules) and the AI usage meter, billed at cost, in Ben's settings. No model names anywhere.
   - The Thailand moment: Ben's phone with today's summary and the queue, one tap to approve.
   Sample figures. Nothing is really read, sent or booked in the demo. */
(function () {
  function start(tries) {
    var UI = window.ECOUI, CS = window.CS, V2 = window.ECOV2;
    if (!(UI && UI.V && UI.V.home && UI.A && UI.VIEWS && CS && CS.S && V2 && V2.x && window.ECOSTAFF && window.ECOMD && window.ECOSW && window.ECOG && window.ECOG.RUN && window.ECONAV)) { if ((tries || 0) < 200) setTimeout(function () { start((tries || 0) + 1); }, 60); return; }
    var A = UI.A, ui = UI.ui, ic = window.ic || function () { return ''; };
    function h(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
    function money(n) { var v = Math.round(n); return (v < 0 ? '-£' : '£') + Math.abs(v).toLocaleString('en-GB'); }
    function toast(t, i) { var b = document.getElementById('toasts'); if (!b) return; var el = document.createElement('div'); el.className = 'toast'; el.innerHTML = ic(i || 'circle-check') + '<span>' + t + '</span>'; b.appendChild(el); setTimeout(function () { el.remove(); }, 4200); }
    function isBen() { return window.ECOSTAFF.as() === 'ben'; }

    /* ---------- the message types and today's sample counts ---------- */
    var TYPES = [
      { k: 'order', n: 'New order', ic: 'truck', money: true, n0: [0, 35, 6], ex: 'Another 8 yarder at Sankey Valley tomorrow' },
      { k: 'quote', n: 'Quote request', ic: 'file-text', money: true, n0: [0, 25, 3], ex: 'Price for 3 x 12 yard skips in Leeds' },
      { k: 'change', n: 'Change or cancel', ic: 'calendar', money: true, n0: [22, 1, 0], ex: 'Can you move Thursday\'s grab to Friday' },
      { k: 'chase', n: 'Where is it?', ic: 'clock', money: false, n0: [52, 0, 0], ex: 'Where\'s the grab? We\'re waiting' },
      { k: 'complaint', n: 'Complaint', ic: 'alert', money: false, lock: true, n0: [0, 0, 4], ex: 'Second time it\'s turned up late' },
      { k: 'supplier', n: 'Partner message', ic: 'users', money: false, n0: [26, 0, 0], ex: 'Delivered ECO-29061, ticket attached' },
      { k: 'confirm', n: 'Booking confirmation', ic: 'check', money: false, n0: [18, 0, 0], ex: 'Booked: 8 yard skip, Thursday AM (8 to 12), ECO-29070' },
      { k: 'invoice', n: 'Invoice query', ic: 'receipt', money: false, n0: [20, 0, 0], ex: 'Can you resend INV-52203' }
    ];
    /* Jack, 16 Dec: one tap per message type. Off / Create draft / Tap to approve / Automated / Auto-send under an amount Ben sets
       (above it, it waits for approval). The amount only applies to the types that carry money. */
    var MODES = [['off', 'Off'], ['draft', 'Create draft'], ['tap', 'Tap to approve'], ['full', 'Automated'], ['auto', 'Auto-send under']];
    function mLab(x, v, p) { return v === 'auto' ? (x.money ? 'Auto-send under \u00a3' + p.under[x.k] : 'Automated') : (MODES.filter(function (m) { return m[0] === v; })[0] || MODES[0])[1]; }
    var TREND = [48, 52, 55, 58, 61, 63, 65];
    function P() {
      if (!CS.S.ap) CS.S.ap = { conf: 90, mode: { order: 'tap', quote: 'tap', change: 'auto', chase: 'auto', complaint: 'draft', supplier: 'auto', confirm: 'auto', invoice: 'auto' }, under: { order: 600, quote: 1000, change: 1000 }, done: {}, by: {} };
      return CS.S.ap;
    }
    function today() {
      var t = { all: 0, auto: 0, tap: 0, person: 0 };
      TYPES.forEach(function (x) { t.auto += x.n0[0]; t.tap += x.n0[1]; t.person += x.n0[2]; });
      var d = P().done; Object.keys(d).forEach(function (id) { if (d[id] === 'approved') t.tap++; });
      t.all = t.auto + t.tap + t.person; t.pct = Math.round(t.auto / t.all * 100); t.hours = Math.round(t.all * 4 / 60);
      return t;
    }

    /* ---------- the queue ---------- */
    function best(pc, it) { var r = CS.lookup(pc, it); return r[0] || null; }
    function items() {
      var b1 = best('WA5 3AB', { svc: 'skip', size: 8, qty: 1 }), b2 = best('LS9 7DF', { svc: 'skip', size: 12, qty: 1 }), b3 = best('NR13 5BT', { svc: 'grab', qty: 2 });
      return [
        { id: 'ap1', t: 'order', who: 'Craig Whitlow', co: 'Whitlow Groundworks', to: 'Tyler', ch: 'WhatsApp', at: '09:41', conf: 97,
          msg: 'Morning, can I get another 8 yarder at Sankey Valley tomorrow first thing, same as last week. Cheers',
          does: 'Book an 8 yard skip at Sankey Valley plots, WA5 3AB, tomorrow AM (8 to 12)' + (b1 ? ' with ' + b1.sup.name + ', ' + money(b1.sell) + ' (' + money(b1.sell - b1.cost) + ' gross profit)' : '') + '. Tell Craig it\'s booked. On his account, so the invoice goes after the job.',
          reply: 'Morning Craig, yes all booked: 8 yarder at Sankey Valley tomorrow, AM (8 to 12). Cheers, Tyler',
          place: { cust: 'c1', site: 0, svc: 'skip', size: 8, time: 'AM (8 to 12)', pay: 'account' }, val: b1 ? b1.sell : 0 },
        { id: 'ap2', t: 'quote', who: 'Danielle Price', co: 'Price Interiors (new)', to: 'Sam', ch: 'Email', at: '09:33', conf: 92,
          msg: 'Hi, could you price 3 x 12 yard skips for a strip-out at LS9 7DF, middle of January? On site about a week each.',
          does: 'Quote 3 x 12 yard skips at LS9 7DF' + (b2 ? ', ' + money(b2.sell * 3) + ' + VAT, ' + b2.sup.name + ' (' + b2.sup.onTime + '% on time)' : '') + '. Follow up in 2 days if she doesn\'t answer.',
          reply: 'Hi Danielle, thanks for getting in touch. 3 x 12 yard skips at LS9 7DF in mid-January come to ' + (b2 ? money(b2.sell * 3) : 'the price below') + ' + VAT, a week on hire each. Want me to pencil the dates in? Sam, Eco-Cycle', val: b2 ? b2.sell * 3 : 0 },
        { id: 'ap3', t: 'order', who: 'Kate Morrow', co: 'Thornfield Homes', to: 'Ellie', ch: 'Email', at: '09:18', conf: 94,
          msg: 'Hi Ellie, two grab loads at Thorpe End on Thursday morning please. Usual drill.',
          does: 'Book 2 grab loads at Thorpe End site, NR13 5BT, Thursday AM (8 to 12)' + (b3 ? ' with ' + b3.sup.name + ', ' + money(b3.sell) : '') + '. Confirm to Kate.',
          reply: 'Hi Kate, done: 2 grab loads at Thorpe End on Thursday AM (8 to 12). Confirmation attached. Thanks, Ellie',
          place: { cust: 'c2', site: 0, svc: 'grab', qty: 2, time: '8 to 12', pay: 'account', thu: true }, val: b3 ? b3.sell : 0 }
      ];
    }
    var PERSON = [
      { t: 'complaint', who: 'Neil Askew', co: 'N. Askew Builders', to: 'Tyler', at: '09:50', msg: 'That\'s the second time the skip\'s turned up after 10. Not good enough.', why: 'A complaint. Autopilot never sends these by itself. A reply is written for Tyler, with the two late jobs and the partner\'s times.' },
      { t: 'change', who: 'Gary Hughes', co: 'Thornfield Homes', to: 'Ellie', at: '09:26', msg: 'Can you sort the gate at Hellesdon, the driver couldn\'t get in', why: 'Only 61% sure what he wants, under your 90%. Sent to Ellie with what it thinks.' }
    ];
    var AUTO = [
      ['09:52', 'chase', 'Steve Hale', 'Where\'s the grab? We\'re waiting at the compound', 'Told him Northway are 20 minutes out, from their tracker.'],
      ['09:47', 'supplier', 'Mersey Valley Skips', 'Delivered ECO-29061, ticket attached', 'Logged the delivery and the ticket, marked on hire, told Craig.'],
      ['09:39', 'invoice', 'Priya Desai', 'Can you resend INV-52203 please', 'Sent INV-52203 again, with the order confirmation.'],
      ['09:31', 'change', 'Nathan Ledsham', 'Make Thursday\'s Type 1 three loads not two', 'Changed ECO-29060 to 3 loads, partner told, price up by £450, Nathan confirmed.'],
      ['09:22', 'supplier', 'Riverlight Skips', 'Yes ok for ECO-29066 tomorrow AM', 'Marked confirmed by the partner. Customer already has the time.']
    ];
    function tName(k) { return (TYPES.filter(function (x) { return x.k === k; })[0] || {}).n || k; }

    function approve(id) {
      var it = items().filter(function (x) { return x.id === id; })[0]; if (!it || P().done[id]) return null;
      var jid = null;
      if (it.place) {
        var c = CS.cust(it.place.cust), pre = { cust: c.id, site: it.place.site, cname: c.contact, cphone: c.phone, svc: it.place.svc, size: it.place.size || 8, qty: it.place.qty || '', day: it.place.thu ? nextDow(4) : CS.wd(1), time: it.place.time, pay: it.place.pay };
        var n0 = CS.S.jobs.length;
        window.ECOSW.hold = true;
        try { V2.x.order(pre); A.ordPlace(); } finally { window.ECOSW.hold = false; }
        try { A.close(); } catch (e) {}
        if (CS.S.jobs.length > n0) jid = CS.S.jobs[CS.S.jobs.length - 1].id;
      } else {
        CS.feed('Quote sent to ' + it.who + ', ' + it.co.replace(/ \(new\)/, ''), 'file-text');
      }
      P().done[id] = 'approved'; P().by[id] = jid; CS.save();
      return { it: it, jid: jid };
    }
    function nextDow(dow) { for (var d = 1; d < 9; d++) if (CS.dayDate(d).getDay() === dow) return d; return CS.wd(2); }

    /* ---------- the AI usage meter, billed at cost ---------- */
    function meter() {
      var d0 = CS.dayDate(0), y = d0.getFullYear(), m = d0.getMonth(), last = new Date(y, m + 1, 0).getDate(), wdAll = 0, wdGone = 0;
      for (var i = 1; i <= last; i++) { var w = new Date(y, m, i).getDay(); if (w && w !== 6) { wdAll++; if (i < d0.getDate()) wdGone++; } }
      var hr = new Date().getHours() + new Date().getMinutes() / 60, frac = Math.max(0.1, Math.min(1, (hr - 7) / 10));
      var perDay = 12000 / wdAll, msgs = Math.round(perDay * (wdGone + frac)), pm = 0.0166;
      var sort = 0.002, write = pm - sort, so = msgs * pm;
      return { msgs: msgs, month: 12000, so: so, lo: 180, hi: 230, perUser: 18, perMsg: 1.6, users: 11, sortSo: msgs * sort, writeSo: msgs * write, sortM: 12000 * sort, writeM: 12000 * write, mon: d0.toLocaleDateString('en-GB', { month: 'long' }) };
    }
    function meterCard() {
      var M = meter(), pc = Math.round(M.so / M.hi * 100);
      return '<section class="card ap-c" id="apMeter"><div class="hd"><h2>' + ic('trending-up') + 'AI usage, billed at cost</h2><span class="tag">' + h(M.mon) + '</span></div><div class="ap-b">' +
        '<div class="ap-m"><div><small>So far this month</small><b>' + money(M.so) + '</b><em>' + M.msgs.toLocaleString('en-GB') + ' messages</em></div><div><small>Month end, at this pace</small><b>' + money(M.lo) + ' to ' + money(M.hi) + '</b><em>about ' + M.month.toLocaleString('en-GB') + ' messages</em></div><div><small>Per person</small><b>about ' + money(M.perUser) + '</b><em>' + M.users + ' people</em></div><div><small>Per message</small><b>about ' + M.perMsg + 'p</b><em>read, sorted and answered</em></div></div>' +
        '<div class="ap-mbar"><i style="width:' + pc + '%"></i><span style="left:' + Math.round(M.lo / M.hi * 100) + '%"></span></div>' +
        '<div class="ap-ml"><div><span>Sorting</span><small>Reading every message and working out what it is</small><b>' + money(M.sortSo) + '</b><em>about ' + money(M.sortM) + ' a month</em></div>' +
        '<div><span>Writing and analysis</span><small>Replies, prices, chases, summaries and reports</small><b>' + money(M.writeSo) + '</b><em>about ' + money(M.writeM) + ' a month</em></div></div>' +
        '<p class="muted ap-n">You pay what it costs, nothing added. The meter is live, so you always know where the month is heading.</p></div></section>';
    }

    /* ---------- the panels ---------- */
    function trendBars() { return '<div class="ap-tr" aria-label="Handled by Autopilot, last 7 working days">' + TREND.map(function (v, i) { return '<i style="height:' + v + '%" title="' + v + '%"' + (i === TREND.length - 1 ? ' class="now"' : '') + '></i>'; }).join('') + '</div>'; }
    function todayPanel(cls) {
      var t = today();
      return '<section class="card ap-today' + (cls ? ' ' + cls : '') + '"><div class="ap-th"><span class="ap-badge">' + ic('sparkles') + 'Autopilot</span><b>Today: ' + t.all + ' messages. ' + t.auto + ' handled by Autopilot (' + t.pct + '%), ' + t.tap + ' approved with one tap, ' + t.person + ' needed a person. Saved about ' + t.hours + ' hours.</b></div>' +
        '<div class="ap-tb"><div class="ap-nums"><div><b>' + t.auto + '</b><small>handled by itself</small></div><div><b>' + t.tap + '</b><small>one tap</small></div><div><b>' + t.person + '</b><small>a person</small></div></div>' +
        '<div class="ap-trw">' + trendBars() + '<small>' + TREND[0] + '% to ' + TREND[TREND.length - 1] + '% handled, last 7 working days</small></div>' +
        (cls === 'ap-top' ? '' : '<button class="btn sm" data-act="go" data-v="autopilot">' + ic('sparkles') + 'Open Autopilot</button>') + '</div></section>';
    }
    /* Ben can't send in someone's name while they are in. Only when they are off, on cover (run-through 7 Dec, item 30) */
    function isOff(name) { try { var tm = window.ECOCOVER && window.ECOCOVER.state().team, p = (tm || []).filter(function (x) { return String(x.n).split(' ')[0] === name; })[0]; return !!(p && p.st === 'out'); } catch (e) { return false; } }
    function canSend(it) { return !isBen() || isOff(it.to); }
    function itemCard(it, big) {
      var done = P().done[it.id];
      return '<div class="ap-it' + (done ? ' done' : '') + '" data-ap="' + it.id + '"><div class="ap-ih"><span class="tag">' + h(tName(it.t)) + '</span><b>' + h(it.who) + '</b><small>' + h(it.co) + ' · to ' + h(it.to) + ' on ' + h(it.ch) + ' · ' + h(it.at) + '</small><span class="ap-cf">' + it.conf + '% sure</span></div>' +
        (big ? '<p class="ap-msg">"' + h(it.msg) + '"</p>' : '') +
        '<p class="ap-does">' + ic('sparkles') + '<span>' + h(it.does) + '</span></p>' +
        (big ? '<div class="ap-rep"><small>Reply, in ' + h(it.to) + '\'s words</small><p>' + h(it.reply) + '</p></div>' : '') +
        (done ? '<p class="ap-ok">' + ic('check') + 'Approved. ' + (P().by[it.id] ? P().by[it.id] + ' booked, partner told, ' + h(it.who.split(' ')[0]) + ' confirmed.' : 'Sent to ' + h(it.who.split(' ')[0]) + '.') + '</p>'
          : canSend(it) ? '<div class="ap-acts"><button class="btn sm pri" data-act="apApprove" data-id="' + it.id + '">' + ic('check') + 'Approve' + (big ? ' and send' : '') + '</button>' + (big ? '<button class="btn sm" data-act="apToPerson" data-id="' + it.id + '">' + ic('user') + 'Give it to ' + h(it.to) + '</button>' : '') + (isBen() ? '<small class="ap-as">' + h(it.to) + ' is off, so you can send it in their name.</small>' : '') + '</div>'
          : '<div class="ap-acts"><button class="btn sm pri" data-act="apToPerson" data-id="' + it.id + '">' + ic('user') + 'Send to ' + h(it.to) + ' to approve</button><small class="ap-as">It goes out in ' + h(it.to) + '\'s name, so ' + h(it.to) + ' approves it with one tap. You can send it yourself when ' + h(it.to) + ' is off.</small></div>') + '</div>';
    }
    function rulesCard() {
      var p = P();
      return '<section class="card ap-c" id="apRules"><div class="hd"><h2>' + ic('settings') + 'What Autopilot may do</h2><span class="muted">Only Ben can change these</span></div><div class="ap-b"><p class="ap-onnote">' + ic('sparkles') + '<span><b>On:</b> Autopilot handles that type and the office only sees what it flags. <b>Off:</b> every message of that type goes to a person.</span></p>' +
        '<div class="ap-rt">' + TYPES.map(function (x) {
          var md = p.mode[x.k] || 'auto', tot = x.n0[0] + x.n0[1] + x.n0[2], on = md !== 'off';
          return '<div class="ap-rr' + (on ? '' : ' ap-off') + '"><label class="ap-on" title="' + (on ? 'On' : 'Off') + '"><input type="checkbox" data-apon="' + x.k + '"' + (on ? ' checked' : '') + ' aria-label="' + h(x.n) + ' on or off"><span class="rl-tg"></span><b>' + (on ? 'On' : 'Off') + '</b></label><span class="ap-rn">' + ic(x.ic) + '<span><b>' + h(x.n) + '</b><small>' + tot + ' today · "' + h(x.ex) + '"</small></span></span><span class="ap-rm"><span class="seg">' + MODES.filter(function (m) { return x.money || m[0] !== 'full'; }).map(function (m) {
            var off = x.lock && m[0] === 'auto';
            return '<button data-act="apMode" data-k="' + x.k + '" data-v="' + m[0] + '" class="' + (md === m[0] ? 'on' : '') + '"' + (off ? ' disabled title="Complaints never send themselves"' : '') + '>' + (m[0] === 'auto' ? (x.money ? 'Auto-send under' : 'Automated') : m[1]) + '</button>';
          }).join('') + '</span>' + (x.money && md === 'auto' ? '<span class="ap-under">£<input data-apu="' + x.k + '" inputmode="numeric" value="' + p.under[x.k] + '" aria-label="Auto-send under, pounds"></span>' : '') + (x.lock ? '<small class="muted">Never sends by itself</small>' : '') + '</span></div>';
        }).join('') + '</div>' +
        '<div class="ap-conf"><span><b>Only act when it is at least</b><small>Below this, the message goes to a person with what Autopilot thinks.</small></span><span class="seg">' + [80, 90, 95].map(function (v) { return '<button data-act="apConf" data-v="' + v + '" class="' + (p.conf === v ? 'on' : '') + '">' + v + '% sure</button>'; }).join('') + '</span></div>' +
        '<p class="muted ap-n">Every reply is written in the words of the person it was sent to. Every action is logged with what Autopilot read and why it acted.</p></div></section>';
    }
    UI.V.autopilot = function () {
      if (!isBen()) return UI.V.home();
      var its = items(), wait = its.filter(function (x) { return !P().done[x.id]; });
      return '<div class="ap">' + todayPanel('ap-top') +
        '<div class="ap-g"><div class="ap-col"><section class="card ap-c"><div class="hd"><h2>' + ic('check') + 'Waiting for one tap</h2><span class="muted">' + wait.length + ' now</span></div><div class="ap-b">' + its.map(function (x) { return itemCard(x, true); }).join('') + '</div></section>' +
        '<section class="card ap-c"><div class="hd"><h2>' + ic('user') + 'Went to a person</h2></div><div class="ap-b">' + PERSON.map(function (x) { return '<div class="ap-it"><div class="ap-ih"><span class="tag ' + (x.t === 'complaint' ? 'bad' : 'amber') + '">' + h(tName(x.t)) + '</span><b>' + h(x.who) + '</b><small>' + h(x.co) + ' · to ' + h(x.to) + ' · ' + h(x.at) + '</small></div><p class="ap-msg">"' + h(x.msg) + '"</p><p class="ap-does">' + ic('user') + '<span>' + h(x.why) + '</span></p></div>'; }).join('') + '</div></section>' +
        '<section class="card ap-c"><div class="hd"><h2>' + ic('sparkles') + 'Handled by itself</h2><span class="muted">latest</span></div><div class="ap-b">' + AUTO.map(function (x) { return '<div class="ap-lg"><b>' + x[0] + '</b><span class="tag">' + h(tName(x[1])) + '</span><span><b>' + h(x[2]) + '</b>: "' + h(x[3]) + '"<small>' + h(x[4]) + '</small></span></div>'; }).join('') + '</div></section></div>' +
        '<div class="ap-col">' + rulesCard() + meterCard() + '</div></div></div>';
    };
    (function () {
      var L = UI.VIEWS; if (L.some(function (x) { return x.k === 'autopilot'; })) return;
      L.push({ k: 'autopilot', g: 'Work', n: 'Autopilot', ic: 'sparkles', sub: 'Every message read, sorted and answered. What it may do, and the AI usage' });
    })();
    try { window.ECONAV.arrange(); } catch (e) {}
    function hideForStaff() { UI.VIEWS.forEach(function (v) { if (v.k === 'autopilot') v.hide = !isBen(); }); }
    var set0 = window.ECOSTAFF.set; window.ECOSTAFF.set = function (id) { var out = set0.apply(this, arguments); hideForStaff(); if (id !== 'ben' && ui.view === 'autopilot') { ui.view = 'home'; } UI.render(); return out; };
    hideForStaff();

    /* the control room gets Autopilot today, under the money */
    var home0 = UI.V.home;
    UI.V.home = function () {
      var out = home0.apply(this, arguments);
      if (!isBen() || out.indexOf('md-hero') < 0) return out;
      var i = out.indexOf('md-hero'), j = out.indexOf('</section>', i);
      return j < 0 ? out : out.slice(0, j + 10) + todayPanel('ap-home') + out.slice(j + 10);
    };

    /* Settings: the meter for Ben */
    var st0 = A.settings;
    if (st0) A.settings = function () {
      var out = st0.apply(this, arguments);
      try {
        var bd = document.querySelector('#layer .modal .mbd');
        if (isBen() && bd && !document.getElementById('apSetRow')) {
          var M = meter(), row = document.createElement('div'); row.className = 'rowline'; row.id = 'apSetRow';
          row.innerHTML = '<div class="bd"><b>AI usage, billed at cost</b><small>' + money(M.so) + ' so far in ' + h(M.mon) + ' · about ' + money(M.lo) + ' to ' + money(M.hi) + ' by month end · about ' + money(M.perUser) + ' a person, ' + M.perMsg + 'p a message</small></div><button class="btn sm" data-act="apMeterGo">' + ic('trending-up') + 'See usage</button>';
          var rows = bd.querySelectorAll('.rowline'); if (rows[2]) bd.insertBefore(row, rows[2]); else bd.appendChild(row);
        }
      } catch (e) {}
      return out;
    };

    /* ---------- actions ---------- */
    A.apApprove = function (el) {
      var it0 = items().filter(function (x) { return x.id === el.dataset.id; })[0]; if (it0 && !canSend(it0)) return A.apToPerson(el);
      var r = approve(el.dataset.id); if (!r) return;
      UI.render(); if (document.getElementById('apPhone')) phone();
      toast(r.jid ? 'Approved. ' + r.jid + ' booked, partner told, ' + h(r.it.who.split(' ')[0]) + ' has the confirmation.' : 'Approved. The quote has gone to ' + h(r.it.who.split(' ')[0]) + '.', 'check');
    };
    A.apToPerson = function (el) { var it = items().filter(function (x) { return x.id === el.dataset.id; })[0]; P().done[el.dataset.id] = 'person'; CS.save(); UI.render(); if (document.getElementById('apPhone')) phone(); toast('Sent to ' + h(it.to) + ' with the reply written. ' + h(it.to) + ' approves it with one tap.', 'user'); };
    A.apMode = function (el) { var x = TYPES.filter(function (t) { return t.k === el.dataset.k; })[0]; if (x.lock && el.dataset.v === 'auto') return; P().mode[el.dataset.k] = el.dataset.v; CS.save(); UI.render(); toast(h(x.n) + ': ' + h(mLab(x, el.dataset.v, P())) + (x.money && el.dataset.v === 'auto' ? '. Anything above it waits for approval' : '') + '. Logged.', 'settings'); };
    document.addEventListener('change', function (e) {
      var t = e.target, k = t && t.getAttribute && t.getAttribute('data-apon'); if (!k) return;
      var p = P(), x = TYPES.filter(function (y) { return y.k === k; })[0]; p.last = p.last || {};
      if (t.checked) p.mode[k] = p.last[k] && p.last[k] !== 'off' ? p.last[k] : (x.lock ? 'draft' : x.money ? 'tap' : 'auto');
      else { p.last[k] = p.mode[k] || 'auto'; p.mode[k] = 'off'; }
      CS.save(); UI.render();
      toast(h(x.n) + (t.checked ? ': on, ' + h(mLab(x, p.mode[k], p)).toLowerCase() + '. The office only sees what it flags.' : ': off. Every one goes to a person.') + ' Logged.', 'settings');
    });
    A.apConf = function (el) { P().conf = Number(el.dataset.v); CS.save(); UI.render(); };
    A.apMeterGo = function () { try { A.close(); } catch (e) {} A.go({ dataset: { v: 'autopilot' } }); setTimeout(function () { var m = document.getElementById('apMeter'); if (m) m.scrollIntoView({ block: 'center' }); }, 120); };
    document.addEventListener('change', function (e) { var t = e.target; if (t && t.dataset && t.dataset.apu) { var v = Math.max(0, parseInt(String(t.value).replace(/\D/g, ''), 10) || 0); P().under[t.dataset.apu] = v; CS.save(); } });

    /* ---------- the Thailand moment: Ben's phone ---------- */
    function hm(d) { return ('0' + d.getHours()).slice(-2) + ':' + ('0' + d.getMinutes()).slice(-2); }
    function phone() {
      var old = document.getElementById('apPhone'), again = !!old; if (old) old.remove();
      try { if (window.ECOPROFIT && window.ECOPROFIT.snap) window.ECOPROFIT.snap(); } catch (e) {}
      var t = today(), now = new Date(), th = new Date(now.getTime() + 7 * 3600000), its = items(), rv = window.ECOMD.reviews().filter(function (r) { return r.st === 'waiting'; }).length;
      var tab = 'report', ptab = /^(report|team|money)$/.test(P().ptab) ? P().ptab : 'report', waiting = its.filter(function (x) { return !P().done[x.id]; }).length + (rv ? 1 : 0);
      var el = document.createElement('div'); el.id = 'apPhone'; el.className = 'cv-phone ap-phone'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', 'Ben\'s phone, in Thailand');
      el.innerHTML = '<button class="cv-px" data-act="apPhoneClose" aria-label="Close Ben\'s phone">' + ic('x') + '</button><div class="cv-ph ap-ph"><div class="cv-notch"></div>' +
        '<div class="ap-sb"><span>Krabi ' + hm(th) + '</span><span>UK ' + hm(now) + '</span></div>' +
        '<div class="ap-app' + (tab === 'report' ? ' rp' : '') + '" id="apApp">' + (tab === 'report' ? '' : '<div class="ap-ah"><img src="brand/eco-logo.svg" alt="Eco-Cycle"><span class="ap-badge">' + ic('sparkles') + 'Autopilot</span></div>') +
        /* reporting and viewing only: the weekly report, the team, the numbers, and Ask. Nothing to approve or book (Jack's walkthrough 7 Dec, B15) */
        '<div class="ap-tabs" role="tablist">' + [['report', 'Weekly report'], ['team', 'Team'], ['money', 'Numbers']].map(function (x) { return '<button role="tab" class="ap-tab' + (ptab === x[0] ? ' on' : '') + '" aria-selected="' + (ptab === x[0]) + '" data-act="apTab" data-v="' + x[0] + '">' + x[1] + (x[0] === 'auto' && waiting ? ' <i>' + waiting + '</i>' : '') + '</button>'; }).join('') + '</div>' +
        (tab === 'report' ? '<iframe class="ap-if" src="phone.html?embed=1&tab=' + ptab + '" title="Ben\'s phone"></iframe>' : '<div class="ap-ps"><small>Today so far</small><b>' + t.all + ' messages</b><div class="ap-pn"><span><b>' + t.auto + '</b>handled</span><span><b>' + t.tap + '</b>one tap</span><span><b>' + t.person + '</b>a person</span></div><em>' + t.pct + '% handled by Autopilot · saved about ' + t.hours + ' hours</em></div>' +
        '<div class="ap-pq"><small>Waiting for you</small>' + its.map(function (it) {
          var done = P().done[it.id];
          return '<div class="ap-pi' + (done ? ' done' : '') + '"><b>' + h(tName(it.t)) + ': ' + h(it.who) + '</b><span>' + h(it.does.split('. ')[0]) + '</span>' + (done ? '<em>' + ic('check') + (done === 'person' ? 'With ' + h(it.to) : 'Done') + '</em>' : canSend(it) ? '<button class="ap-pb" data-act="apApprove" data-id="' + it.id + '">Approve</button>' : '<button class="ap-pb" data-act="apToPerson" data-id="' + it.id + '">Send to ' + h(it.to) + '</button>') + '</div>';
        }).join('') +
        (rv ? '<div class="ap-pi"><b>For your review</b><span>' + rv + ' from the team: a tender, a discount, a partner, a credit limit</span><button class="ap-pb alt" data-act="apReviewGo">Open</button></div>' : '') + '</div>' +
        '<div class="ap-pf">' + ic('user') + '<span>' + t.person + ' went to the team, including ' + PERSON.filter(function (x) { return x.t === 'complaint'; }).length + ' complaint. Tyler has it.</span></div>') + '</div>' +
        '<div class="cv-cap">Ben\'s phone · the Eco-Cycle app</div></div>';
      if (again) el.style.animation = 'none';
      document.body.appendChild(el);
    }
    A.apTab = function (el) { P().ptab = el.dataset.v; CS.save(); phone(); var a = document.getElementById('apApp'); if (a) a.scrollTop = 0; };
    /* Ben's phone button in the top bar opens his phone: the morning report first, then Autopilot */
    var phone0 = A.phone;
    A.phone = function () { if (isBen() && window.innerWidth >= 900) { try { A.closeSide(); } catch (e) {} if (document.getElementById('apPhone')) { A.apPhoneClose(); return; } P().ptab = 'report'; phone(); return; } return phone0.apply(this, arguments); };
    A.apPhoneClose = function () { var x = document.getElementById('apPhone'); if (x) x.remove(); };
    A.apReviewGo = function () { A.apPhoneClose(); A.go({ dataset: { v: 'review' } }); };

    /* ---------- the guide ---------- */
    var G = window.ECOG;
    function benHome() { try { A.close(); } catch (e) {} if (A.cvPhoneClose) A.cvPhoneClose(); if (!isBen()) window.ECOSTAFF.set('ben', true); }
    G.RUN.apPhone = function () { benHome(); A.go({ dataset: { v: 'home' } }); phone(); };
    G.RUN.apApproveTop = function () { var w = items().filter(function (x) { return !P().done[x.id]; })[0]; if (!w) return; if (!document.getElementById('apPhone')) G.RUN.apPhone(); A.apApprove({ dataset: { id: w.id } }); };
    G.RUN.apSettings = function () { benHome(); A.apPhoneClose(); A.go({ dataset: { v: 'autopilot' } }); setTimeout(function () { var r = document.getElementById('apRules'); if (r) r.scrollIntoView({ block: 'start' }); }, 120); };
    G.RUN.apMeter = function () { benHome(); A.apPhoneClose(); A.apMeterGo(); };
    G.RUN.apPage = function () { benHome(); A.apPhoneClose(); A.go({ dataset: { v: 'autopilot' } }); };
    G.acts = Object.keys(G.RUN);
    /* any other guide step puts Ben's phone away */
    function away(a) { if (a && !/^ap/.test(a)) A.apPhoneClose(); }
    try { var bc = new BroadcastChannel('eco-4b-guide'); bc.addEventListener('message', function (e) { var m = e.data || {}; if (m.type === 'run') away(m.act); }); } catch (e) {}
    var gr = G.run; G.run = function (a) { away(a); return gr.apply(this, arguments); };

    window.ECOAUTO = { today: today, items: items, approve: approve, meter: meter, types: TYPES, state: P, phone: phone };
    if (ui.view === 'home' || ui.view === 'autopilot') UI.render();
  }
  start(0);
})();
