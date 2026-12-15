/* Team cover. Who's in, who's out, and nothing missed while they are.
   - Staff press "I'm out" with a return time. Work messages for their accounts (and new enquiries, if they take them) go into one
     "Pick up first" queue. The system routes the message, nobody's mailbox is forwarded. First to press "I'll take it" owns it.
     A timer shows how long each has waited; past the limit it goes to Ben. When they're back they get a summary.
   - Ben's "Out of office" never reroutes his email. His phone gets a text only for what he says matters, outside quiet hours.
   - Everything is logged: who went out, who took what, what went to Ben.
   Sample data only. Texts and pushes are shown on a phone on screen; nothing is really sent. */
(function () {
  function start(tries) {
    var UI = window.ECOUI, CS = window.CS;
    if (!(UI && UI.V && UI.V.home && UI.A && CS && CS.S && CS.incoming && window.ECOFLOW)) { if ((tries || 0) < 140) setTimeout(function () { start((tries || 0) + 1); }, 50); return; }
    var A = UI.A, ui = UI.ui, ic = window.ic || function () { return ''; };
    function h(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
    function money(n) { return '£' + Math.round(n).toLocaleString('en-GB'); }
    function hm(t) { var d = new Date(t); return ('0' + d.getHours()).slice(-2) + ':' + ('0' + d.getMinutes()).slice(-2); }
    function ago(t) { var s = Math.max(0, Math.floor((Date.now() - t) / 1000)), m = Math.floor(s / 60); return m + ':' + ('0' + (s % 60)).slice(-2); }
    function toast(t, i) { var b = document.getElementById('toasts'); if (!b) return; var el = document.createElement('div'); el.className = 'toast'; el.innerHTML = ic(i || 'circle-check') + '<span>' + t + '</span>'; b.appendChild(el); setTimeout(function () { el.remove(); }, 4200); }

    /* ---------- state, kept with the rest of the demo ---------- */
    var TYLER_ACC = ['c1', 'c6', 'c10'];
    function fresh() {
      return {
        team: [
          { id: 'ben', n: 'Ben Lukey', r: 'Managing Director', c: '#E5007E', st: 'in' },
          { id: 'tyler', n: 'Tyler Sampson', r: 'Account manager', c: '#009EE2', st: 'in', acc: TYLER_ACC, leads: true },
          { id: 'sam', n: CS.bde ? CS.bde() : 'Sam', r: 'Account manager', c: '#7A3FF2', st: 'in' },
          { id: 'ellie', n: 'Ellie Ward', r: 'Office admin', c: '#0E9F6E', st: 'in' },
          { id: 'jess', n: 'Nicola Dexter', r: 'Finance', c: '#2563EB', st: 'call' }
        ],
        me: 'ellie', queue: [], pings: [], log: [], away: {},
        rules: { esc: 15, big: 5000, quietFrom: '21:00', quietTo: '07:00', how: 'sms',
          on: { bigCustomer: true, complaint: true, bigJob: true, noShow: true, leaving: true, urgent: true, escalated: true } }
      };
    }
    /* how Ben hears about it: he picks the channel in his settings (Jack, 1 Dec) */
    var CH = { sms: { n: 'Text (SMS)', app: 'Messages', from: 'Eco-Cycle', cap: 'text message', sent: 'Texted Ben' },
      whatsapp: { n: 'WhatsApp', app: 'WhatsApp', from: 'Eco-Cycle alerts', cap: 'WhatsApp message', sent: 'WhatsApped Ben' },
      telegram: { n: 'Telegram', app: 'Telegram', from: 'Eco-Cycle bot', cap: 'Telegram message', sent: 'Sent Ben a Telegram' },
      push: { n: 'App push', app: 'Eco-Cycle', from: 'Eco-Cycle', cap: 'app notification', sent: 'Pushed to Ben\'s phone' } };
    function ch() { return CH[C().rules.how] || CH.sms; }
    var CHI = { sms: '<svg viewBox="0 0 24 24" fill="#fff"><path d="M4 5h16a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H9l-5 4v-4a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2z"/></svg>',
      whatsapp: '<svg viewBox="0 0 24 24" fill="#fff"><path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2zm5.3 14.1c-.2.6-1.3 1.2-1.8 1.2-.5.1-1 .2-3.3-.7-2.8-1.1-4.5-4-4.7-4.2-.1-.2-1.1-1.5-1.1-2.9s.7-2 1-2.3c.2-.3.5-.3.7-.3h.5c.2 0 .4 0 .6.5l.8 2c.1.2.1.4 0 .5l-.3.5-.4.5c-.1.1-.3.3-.1.6.2.3.8 1.3 1.7 2.1 1.2 1 2.1 1.3 2.4 1.5.3.1.5.1.6-.1l.9-1c.2-.3.4-.2.6-.1l1.9.9c.3.1.5.2.5.3.1.1.1.6-.1 1.2z"/></svg>',
      telegram: '<svg viewBox="0 0 24 24" fill="#fff"><path d="M21.5 3.6 2.9 10.8c-1.3.5-1.2 1.2-.2 1.5l4.7 1.5 1.8 5.6c.2.7.4.9.9.9.4 0 .6-.2.9-.4l2.3-2.2 4.7 3.5c.9.5 1.5.2 1.7-.8l3.1-14.6c.3-1.3-.5-1.9-1.3-1.5zM8.9 13.5l9.6-6c.5-.3.9-.1.5.2l-8 7.2-.3 3.6-1.8-5z"/></svg>',
      push: '' };
    function C() { if (!CS.S.cover || !CS.S.cover.team) CS.S.cover = fresh(); return CS.S.cover; }
    function who(id) { return C().team.filter(function (p) { return p.id === id; })[0]; }
    function first(p) { return String(p.n).split(' ')[0]; }
    function log(whoN, what) { C().log.unshift({ at: Date.now(), who: whoN, what: what }); C().log = C().log.slice(0, 80); }
    function save() { CS.save(); }

    /* ---------- routing: whose is this message, and does Ben need to know ---------- */
    function ownerOf(t) {
      var p = t.party || {};
      if (p.type === 'customer') { var o = C().team.filter(function (x) { return x.acc && x.acc.indexOf(p.id) >= 0; })[0]; return o ? o.id : null; }
      if (p.type === 'lead') { var l = C().team.filter(function (x) { return x.leads; })[0]; return l ? l.id : null; }
      return null;
    }
    var R = [
      ['complaint', 'Complaint', /not happy|unhappy|complain|unacceptable|disgusted|shocking|let us down|let me down|appalling/i],
      ['leaving', 'Customer may leave', /go(ing)? elsewhere|another firm|someone else|take our (business|work)|close (the|our) account|cancel (the|our) account|last chance/i],
      ['urgent', 'Marked urgent', /\burgent\b|\basap\b|emergency|straight away/i],
      ['noShow', 'Partner let a job down', /driver off|can.?t make|cant make|no.?show|didn.?t turn up|not turned up|broken down|won.?t make it/i]
    ];
    function important(t, text) {
      var r = C().rules, out = [], p = t.party || {}, pty = CS.party(p) || {};
      R.forEach(function (x) { if (r.on[x[0]] && x[2].test(text)) { if (x[0] === 'noShow' && p.type !== 'supplier') return; if (x[0] !== 'noShow' && p.type === 'supplier') return; out.push(x[1]); } });
      var m = /£\s?([\d,]+)(k)?/i.exec(text), v = m ? parseFloat(m[1].replace(/,/g, '')) * (m[2] ? 1000 : 1) : 0;
      if (!v && /tender|framework/i.test(text)) v = 40000;
      if (v >= r.big) {
        if ((p.type === 'lead' || p.type === 'newlead') && r.on.bigCustomer) out.push('Big new customer, about ' + money(v));
        else if (r.on.bigJob) out.push('Job over ' + money(r.big) + ', about ' + money(v));
      }
      return out.length ? { why: out.join(', '), name: pty.name || 'Someone', sub: pty.sub || '' } : null;
    }
    function quiet() {
      var r = C().rules, d = new Date(), n = d.getHours() * 60 + d.getMinutes();
      function mm(s) { var a = String(s || '').split(':'); return (+a[0] || 0) * 60 + (+a[1] || 0); }
      var f = mm(r.quietFrom), to = mm(r.quietTo);
      return f > to ? (n >= f || n < to) : (n >= f && n < to);
    }
    function ping(text, kind) {
      var c = C(), ben = who('ben');
      var p = { at: Date.now(), text: text, kind: kind || 'sms', held: quiet() };
      c.pings.unshift(p); c.pings = c.pings.slice(0, 20);
      p.how = C().rules.how; log('System', (p.held ? 'Held for the morning (quiet hours): ' : ch().sent + ': ') + text);
      if (!p.held) phone([p]);
      toast(p.held ? 'Quiet hours: Ben\'s ' + ch().cap + ' is held for the morning' : 'Sent to Ben\'s phone by ' + ch().n, 'mobile');
      return p;
    }
    var inc = CS.incoming;
    CS.incoming = function (o) {
      var t = inc.apply(this, arguments);
      try {
        var c = C(), text = String(o.text || ''), own = ownerOf(t), op = own ? who(own) : null;
        if (op && op.st === 'out' && !c.queue.some(function (q) { return q.tid === t.id && !q.by; })) {
          c.queue.unshift({ id: 'q' + Date.now().toString(36) + c.queue.length, tid: t.id, forId: op.id, at: Date.now(), text: text.slice(0, 140), ch: o.ch });
          t.cover = op.id;
          (c.away[op.id] = c.away[op.id] || []).push(t.id);
          log('System', 'Routed to Pick up first: ' + ((CS.party(t.party) || {}).name || 'a customer') + ' messaged ' + first(op) + ', who is out');
          toast('New in <b>Pick up first</b>: ' + h((CS.party(t.party) || {}).name || '') + ', for ' + h(first(op)), 'users');
        }
        var ben = who('ben'), imp = ben && ben.st === 'out' ? important(t, text) : null;
        if (imp) { var said = String(t.subject || text).replace(/\s+/g, ' ').trim(); ping(imp.why + ': ' + imp.name + (imp.sub ? ', ' + imp.sub : '') + '. "' + said.slice(0, 80) + (said.length > 80 ? '...' : '') + '" Tap to open it in Eco-Cycle.'); }
        save();
        if ((ui.view === 'cover' || ui.view === 'home' || (ui.view === 'team' && document.getElementById('rlCover'))) && !document.getElementById('layer').innerHTML) setTimeout(UI.render, 0);
      } catch (e) { if (window.console) console.error(e); }
      return t;
    };

    /* ---------- actions ---------- */
    function setOut(id, until, why, hush) {
      var p = who(id); if (!p) return;
      p.st = 'out'; p.until = until || ''; p.why = why || ''; p.outAt = Date.now();
      C().away[id] = [];
      log(first(p), (id === 'ben' ? 'Out of office' : 'I\'m out') + (until ? ' until ' + until : '') + (why ? ', ' + why : ''));
      save(); UI.render();
      if (!hush) toast(id === 'ben' ? 'Ben is out. His email stays where it is. His phone gets only what matters.' : h(first(p)) + ' is out' + (until ? ' until ' + h(until) : '') + '. Work for ' + h(first(p)) + ' goes to Pick up first.', id === 'ben' ? 'mobile' : 'users');
    }
    function setBack(id) {
      var p = who(id); if (!p || p.st !== 'out') return;
      var c = C(), mine = c.queue.filter(function (q) { return q.forId === id && q.at >= (p.outAt || 0); });
      p.st = 'in'; p.until = ''; p.why = '';
      log(first(p), 'Back in');
      save(); UI.render();
      if (id !== 'ben') summary(p, mine);
      else toast('Ben is back. Texts stop, everything is on screen as normal.', 'circle-check');
    }
    function summary(p, mine) {
      var by = {}; mine.forEach(function (q) { if (q.by) by[q.by] = (by[q.by] || 0) + 1; });
      var waiting = mine.filter(function (q) { return !q.by; }).length;
      var parts = Object.keys(by).map(function (k) { return first(who(k) || { n: k }) + ' took ' + by[k]; });
      var line = mine.length ? mine.length + ' came in' + (parts.length ? ', ' + parts.join(', ') : '') + (waiting ? '. ' + waiting + ' still waiting for you.' : ', all answered.') : 'Nothing came in.';
      var rows = mine.map(function (q) { var t = CS.thread(q.tid), pty = t ? CS.party(t.party) : {}; var tk = q.by ? who(q.by) : null;
        return '<div class="cv-sum-r"><span><b>' + h(pty.name || '') + '</b><small>' + h(q.text) + '</small></span><span class="tag ' + (tk ? 'ok' : 'amber') + '">' + (tk ? 'Taken by ' + h(first(tk)) + ' at ' + hm(q.byAt) : 'Waiting for you') + '</span></div>'; }).join('');
      document.getElementById('layer').innerHTML = '<div class="scrim" data-act="close"></div><div class="modal cv-sum" role="dialog" aria-label="While you were out"><div class="mhd"><h2>' + ic('circle-check') + 'Welcome back, ' + h(first(p)) + '</h2><button class="iconbtn" data-act="close" aria-label="Close">' + ic('x') + '</button></div>' +
        '<div class="mbd"><p class="cv-sum-l"><b>While you were out:</b> ' + h(line) + '</p>' + rows + '<small class="muted">Every one is in the conversation with who answered and when. Nothing was answered twice.</small></div><div class="mft"><button class="btn pri" data-act="close">Thanks</button></div></div>';
    }
    function take(qid, byId) {
      var c = C(), q = c.queue.filter(function (x) { return x.id === qid; })[0]; if (!q) return false;
      if (q.by) { toast('Already taken by ' + h(first(who(q.by))) + '. Nothing gets answered twice.', 'lock'); UI.render(); return false; }
      var p = who(byId || c.me); q.by = p.id; q.byAt = Date.now();
      var t = CS.thread(q.tid); if (t) { t.takenBy = p.id; t.unread = false; }
      log(first(p), 'Took ' + ((t && CS.party(t.party).name) || 'a message') + ' for ' + first(who(q.forId)));
      save(); UI.render();
      return true;
    }
    function escalate(q, forced) {
      var c = C(); if (q.by || q.esc) return;
      q.esc = Date.now(); if (forced) q.at = Date.now() - c.rules.esc * 60000 - 20000;
      var t = CS.thread(q.tid), nm = t ? CS.party(t.party).name : 'A customer';
      log('System', 'Nobody picked up ' + nm + ' in ' + c.rules.esc + ' minutes. Sent to Ben');
      var ben = who('ben');
      if (ben.st === 'out' && c.rules.on.escalated) ping('Nobody has picked up ' + nm + ' in ' + c.rules.esc + ' minutes: "' + q.text.slice(0, 60) + '..." Tap to open it in Eco-Cycle.');
      else toast('Nobody picked up ' + h(nm) + ' in ' + c.rules.esc + ' minutes. It is now on Ben\'s list.', 'alert');
      save(); UI.render();
    }
    setInterval(function () {
      try {
        var c = C(), lim = c.rules.esc * 60000;
        c.queue.forEach(function (q) { if (!q.by && !q.esc && Date.now() - q.at > lim) escalate(q); });
        [].forEach.call(document.querySelectorAll('[data-since]'), function (el) { var t = +el.getAttribute('data-since'); el.textContent = ago(t); var row = el.closest('.cv-q'); if (row) row.classList.toggle('late', Date.now() - t > lim * 0.6); });
      } catch (e) {}
    }, 1000);

    /* ---------- Ben's phone ---------- */
    function phone(list) {
      var old = document.getElementById('cvPhone'); if (old) old.remove();
      var d = new Date(), tm = hm(d), day = (CS.dayDate ? CS.dayDate(0) : d).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' });
      var el = document.createElement('div'); el.id = 'cvPhone'; el.className = 'cv-phone'; el.setAttribute('role', 'status'); el.setAttribute('aria-label', 'Ben\'s phone');
      var hw = CH[C().rules.how] ? C().rules.how : 'sms', cc = CH[hw];
      el.innerHTML = '<button class="cv-px" data-act="cvPhoneClose" aria-label="Close Ben\'s phone">' + ic('x') + '</button><div class="cv-ph ch-' + hw + '"><div class="cv-notch"></div><div class="cv-lock"><small>' + h(day) + '</small><b>' + tm + '</b></div>' +
        (list.length ? list : [{ at: Date.now(), text: 'No texts today. Ben only hears about what matters.' }]).slice(0, 4).map(function (p, i) {
          return '<div class="cv-note' + (i === 0 ? ' new' : '') + '"><div class="cv-nh"><span class="cv-app">' + (CHI[hw] || 'EC') + '</span><b>' + h(cc.app) + '</b><small>' + (Date.now() - p.at < 60000 ? 'now' : hm(p.at)) + '</small></div>' + (hw === 'push' ? '' : '<em class="cv-from">' + h(cc.from) + '</em>') + '<p>' + h(p.text) + '</p></div>';
        }).join('') + '<div class="cv-cap">Ben\'s phone · ' + cc.cap + '</div></div>';
      document.body.appendChild(el);
      clearTimeout(window.__cvPh); window.__cvPh = setTimeout(function () { var x = document.getElementById('cvPhone'); if (x) x.classList.add('out'); setTimeout(function () { if (x && x.parentNode) x.remove(); }, 400); }, 25000);
    }
    A.cvPhoneClose = function () { var x = document.getElementById('cvPhone'); if (x) x.remove(); };
    A.cvPhoneShow = function () { phone(C().pings.filter(function (p) { return !p.held; })); };

    /* ---------- the who's-in strip ---------- */
    function stTxt(p) { return p.st === 'out' ? (p.id === 'ben' ? 'Out of office' : 'Out') + (p.until ? ' until ' + p.until : '') : p.st === 'call' ? 'On a call' : 'In'; }
    function strip(full) {
      var c = C(), waiting = c.queue.filter(function (q) { return !q.by; }).length;
      return '<div class="cv-strip' + (full ? ' full' : '') + '"><span class="cv-sl">' + ic('users') + 'Who\'s in</span>' + c.team.map(function (p) {
        return '<span class="cv-who s-' + p.st + '"><i class="av sm" style="--c:' + p.c + '">' + h(CS.initials ? CS.initials(p.n) : p.n.slice(0, 2)) + '</i><span><b>' + h(first(p)) + '</b><small>' + h(stTxt(p)) + '</small></span></span>';
      }).join('') + (full ? '' : '<button class="btn sm cv-go" data-act="go" data-v="cover">' + (waiting ? '<b class="cv-n">' + waiting + '</b> to pick up' : 'Team cover') + ic('chevron-right') + '</button>') + '</div>';
    }
    var home = UI.V.home;
    UI.V.home = function () {
      var html = home.apply(this, arguments);
      try { var k = html.indexOf('New order</button></div>', html.indexOf('<div class="xh2-head">')); if (k < 0) return html; k += 'New order</button></div>'.length; return html.slice(0, k) + strip(false) + html.slice(k); }
      catch (e) { return html; }
    };

    /* ---------- the Team cover screen ---------- */
    (function () {
      var L = UI.VIEWS; if (L.some(function (x) { return x.k === 'cover'; })) return;
      var at = -1; L.forEach(function (x, i) { if (x.k === 'board') at = i; });
      L.splice(at < 0 ? 2 : at + 1, 0, { k: 'cover', g: 'Work', n: 'Team cover', ic: 'users', sub: 'Who\'s in, who\'s out, and nothing missed while they are' });
    })();
    function person(p) {
      var isBen = p.id === 'ben', out = p.st === 'out', c = C();
      var n = out ? c.queue.filter(function (q) { return q.forId === p.id && q.at >= (p.outAt || 0); }).length : 0;
      return '<div class="card cv-p s-' + p.st + '"><div class="cv-ph1"><i class="av" style="--c:' + p.c + '">' + h(CS.initials ? CS.initials(p.n) : '') + '</i><span><b>' + h(p.n) + '</b><small>' + h(p.r) + '</small></span><span class="cv-st">' + h(stTxt(p)) + '</span></div>' +
        '<small class="cv-what">' + (isBen ? (out ? 'Email untouched. Texts for what matters only.' : 'Out of office texts him only what matters') : p.acc ? 'Looks after ' + p.acc.map(function (id) { return CS.cust(id).name; }).join(', ') + (p.leads ? ', and new enquiries' : '') : p.r === 'Accounts' ? 'Invoices, statements and payments' : 'Inbox, orders and partners') +
        (out && !isBen ? '<br><b>' + n + '</b> routed to Pick up first so far' : '') + '</small>' +
        '<div class="cv-pb">' + (out ? '<button class="btn sm" data-act="cvBack" data-id="' + p.id + '">' + ic('circle-check') + (isBen ? 'Back in' : 'I\'m back') + '</button>'
          : '<button class="btn sm ' + (isBen ? 'pri' : '') + '" data-act="cvOut" data-id="' + p.id + '">' + ic(isBen ? 'mobile' : 'logout') + (isBen ? 'Out of office' : 'I\'m out') + '</button>') + '</div></div>';
    }
    function qRow(q) {
      var c = C(), t = CS.thread(q.tid), pty = t ? CS.party(t.party) : {}, fo = who(q.forId), tk = q.by ? who(q.by) : null, lim = c.rules.esc * 60000;
      var chI = q.ch === 'wa' ? 'whatsapp' : q.ch === 'email' ? 'mail' : 'world';
      return '<div class="cv-q' + (tk ? ' taken' : '') + (q.esc && !tk ? ' esc' : '') + (!tk && Date.now() - q.at > lim * 0.6 ? ' late' : '') + '" data-q="' + q.id + '">' +
        '<span class="cv-qi">' + ic(chI) + '</span><span class="cv-qb"><b>' + h(pty.name || '') + '<small> · ' + h(pty.sub || '') + '</small></b><span>' + h(q.text) + '</span><small class="cv-for">For ' + h(first(fo)) + ', who is out' + (q.esc && !tk ? ' · <b>Sent to Ben</b>' : '') + '</small></span>' +
        (tk ? '<span class="cv-qr"><span class="tag ok">' + ic('lock') + 'Taken by ' + h(first(tk)) + '</span><small>at ' + hm(q.byAt) + ', after ' + Math.max(1, Math.round((q.byAt - q.at) / 60000)) + ' min</small><button class="btn sm" data-act="cvOpen" data-id="' + h(q.tid) + '">Open</button></span>'
          : '<span class="cv-qr"><span class="cv-t" title="Waiting">' + ic('clock') + '<b data-since="' + q.at + '">' + ago(q.at) + '</b></span><button class="btn sm pri" data-act="cvTake" data-id="' + q.id + '">' + ic('check') + 'I\'ll take it</button></span>') + '</div>';
    }
    function rulesCard() {
      var r = C().rules;
      function tg(k, l) { return '<label class="cv-tg"><input type="checkbox" data-cvr="' + k + '"' + (r.on[k] ? ' checked' : '') + '><span>' + l + '</span></label>'; }
      return '<section class="card cv-rules" id="cvRules"><div class="hd"><h2>' + ic('mobile') + 'Ben\'s phone, when he\'s out</h2><span class="tag">' + h(ch().n) + '</span></div><div class="cv-rb">' +
        '<p class="muted">His email is never moved. While he\'s out, his phone only hears about these:</p>' +
        tg('bigCustomer', 'A big new customer or tender') + tg('bigJob', 'A job over <input class="cv-in" data-cvn="big" inputmode="numeric" value="' + r.big + '" aria-label="Job value in pounds">') + tg('complaint', 'A complaint') +
        tg('noShow', 'A partner failing to turn up') + tg('leaving', 'A customer threatening to leave') + tg('urgent', 'Anything marked urgent') + tg('escalated', 'Nobody picks up in <input class="cv-in sm" data-cvn="esc" inputmode="numeric" value="' + r.esc + '" aria-label="Minutes"> minutes') +
        '<div class="cv-qh"><span>Quiet hours</span><input class="cv-in" data-cvq="quietFrom" value="' + h(r.quietFrom) + '" aria-label="Quiet from"> to <input class="cv-in" data-cvq="quietTo" value="' + h(r.quietTo) + '" aria-label="Quiet to"><small>Anything in quiet hours waits for the morning.</small></div>' +
        '<div class="cv-how"><span class="cv-howl">Send it by</span>' + [['sms', 'Text (SMS)'], ['whatsapp', 'WhatsApp'], ['telegram', 'Telegram']].map(function (x) { return '<button class="pk' + (r.how === x[0] ? ' on' : '') + '" data-act="cvHow" data-v="' + x[0] + '">' + x[1] + '</button>'; }).join('') + '<button class="btn sm" data-act="cvPhoneShow">' + ic('mobile') + 'Show Ben\'s phone</button></div></div></section>';
    }
    UI.V.cover = function () {
      var c = C(), tab = ui.cvTab || 'queue', open = c.queue.filter(function (q) { return !q.by; }).sort(function (a, b) { return a.at - b.at; }), done = c.queue.filter(function (q) { return q.by; });
      var me = who(c.me);
      var tabs = '<div class="seg cv-tabs">' + [['queue', 'Pick up first' + (open.length ? ' (' + open.length + ')' : '')], ['log', 'Who covered what']].map(function (x) { return '<button class="' + (tab === x[0] ? 'on' : '') + '" data-act="cvTab" data-v="' + x[0] + '">' + x[1] + '</button>'; }).join('') + '</div>';
      var body = tab === 'log'
        ? '<section class="card cv-log"><div class="hd"><h2>' + ic('list') + 'Who covered what</h2><span class="muted">Every out, every pick-up, every text to Ben. Kept for the audit.</span></div>' +
          (c.log.length ? c.log.map(function (l) { return '<div class="cv-lr"><b>' + hm(l.at) + '</b><span class="cv-lw">' + h(l.who) + '</span><span>' + h(l.what) + '</span></div>'; }).join('') : '<div class="empty">' + ic('list') + 'Nothing yet today.</div>') + '</section>'
        : '<section class="card cv-queue"><div class="hd"><h2>' + ic('inbox') + 'Pick up first</h2><span class="cv-me">You are <select id="cvMe" aria-label="Who is picking up">' + c.team.filter(function (p) { return p.id !== 'ben' && p.st !== 'out'; }).map(function (p) { return '<option value="' + p.id + '"' + (p.id === c.me ? ' selected' : '') + '>' + h(p.n) + '</option>'; }).join('') + '</select></span></div>' +
          '<p class="cv-qh2">Work messages for anyone who\'s out land here, not in their mailbox. First to press <b>I\'ll take it</b> owns it, everyone else sees who did. Waiting more than ' + c.rules.esc + ' minutes goes to Ben.</p>' +
          (open.length ? open.map(qRow).join('') : '<div class="empty">' + ic('circle-check') + 'Nothing waiting. Everyone\'s covered.</div>') +
          (done.length ? '<div class="cv-sub">Taken</div>' + done.slice(0, 8).map(qRow).join('') : '') + '</section>';
      return '<div class="cv-top">' + strip(true) + '</div>' +
        '<div class="cv-people">' + c.team.map(person).join('') + '</div>' +
        '<div class="cv-grid"><div>' + tabs + body + '</div>' + rulesCard() + '</div>';
    };

    A.cvTab = function (el) { ui.cvTab = el.dataset.v; UI.render(); };
    A.cvOut = function (el) {
      var id = el.dataset.id, p = who(id), isBen = id === 'ben';
      document.getElementById('layer').innerHTML = '<div class="scrim" data-act="close"></div><div class="modal cv-om" role="dialog" aria-label="Going out"><div class="mhd"><h2>' + (isBen ? 'Out of office' : h(first(p)) + ' is going out') + '</h2><button class="iconbtn" data-act="close" aria-label="Close">' + ic('x') + '</button></div><div class="mbd">' +
        '<div class="field"><label>Back at</label><div class="chips">' + ['12:00', '14:00', '15:00', '17:00', 'Tomorrow'].map(function (x, i) { return '<button class="pk' + (i === (isBen ? 2 : 1) ? ' on' : '') + '" data-act="cvUntil" data-v="' + x + '">' + x + '</button>'; }).join('') + '</div></div>' +
        '<div class="field"><label for="cvWhy">Where (optional, only the team sees it)</label><input id="cvWhy" value="' + (isBen ? 'Partner meeting' : 'Site visit') + '"></div>' +
        '<div class="note">' + ic(isBen ? 'mobile' : 'users') + '<span>' + (isBen ? 'Your email stays where it is. Your phone gets a text only for what you said matters, never in quiet hours.' : 'Messages for ' + h(first(p)) + '\'s customers go to Pick up first for whoever is in. Nothing is forwarded from the mailbox.') + '</span></div></div>' +
        '<div class="mft"><button class="btn" data-act="close">Cancel</button><button class="btn pri" data-act="cvOutGo" data-id="' + id + '">' + ic('logout') + (isBen ? 'Turn on out of office' : 'I\'m out') + '</button></div></div>';
      ui.cvUntil = isBen ? '15:00' : '14:00';
    };
    A.cvUntil = function (el) { ui.cvUntil = el.dataset.v; [].forEach.call(document.querySelectorAll('[data-act="cvUntil"]'), function (b) { b.classList.toggle('on', b.dataset.v === ui.cvUntil); }); };
    A.cvOutGo = function (el) {
      var w = document.getElementById('cvWhy'), id = el.dataset.id; A.close(); setOut(id, ui.cvUntil, w ? w.value.trim() : '');
      /* no guide needed: while Tyler is out a customer of his messages him, and while Ben is out a tender comes in (once each, about 12 seconds later) */
      var k = id === 'tyler' ? 0 : id === 'ben' ? 1 : -1, c = C(); c.came = c.came || {};
      if (k >= 0 && !c.came[k]) { c.came[k] = true; save(); setTimeout(function () { if (who(id).st !== 'out') return; CS.incoming(SCRIPT[k]); CS.save(); UI.render(); }, 12000); }
    };
    A.cvBack = function (el) { setBack(el.dataset.id); };
    A.cvTake = function (el) {
      var c = C(), ok = take(el.dataset.id, c.me);
      if (ok) {
        toast('Yours, ' + h(first(who(c.me))) + '. Everyone else sees it\'s taken.', 'lock');
        /* a colleague picks up the next one a moment later, so the board shows two people covering */
        var nx = c.queue.filter(function (q) { return !q.by; }).sort(function (a, b) { return a.at - b.at; })[0];
        if (nx && !ui.cvAuto) { ui.cvAuto = true; setTimeout(function () { ui.cvAuto = false; var other = c.team.filter(function (p) { return p.id !== c.me && p.id !== 'ben' && p.st !== 'out' && p.st !== 'call'; })[0]; if (other && take(nx.id, other.id)) toast(h(first(other)) + ' took ' + h((CS.party(CS.thread(nx.tid).party) || {}).name || 'the next one'), 'users'); }, 4000); }
      }
    };
    A.cvOpen = function (el) { A.go({ dataset: { v: 'inbox' } }); A.openThread({ dataset: { id: el.dataset.id } }); };
    A.cvHow = function (el) { C().rules.how = el.dataset.v; save(); log(first(who('ben')), 'Alerts to his phone by ' + ch().n); UI.render(); if (document.getElementById('cvSetRow')) A.settings(); else toast('Ben\'s alerts now come by ' + h(ch().n), 'mobile'); };
    var set0 = A.settings;
    if (set0) A.settings = function () {
      var out = set0.apply(this, arguments);
      try {
        var isBen = !window.ECOSTAFF || window.ECOSTAFF.as() === 'ben', bd = document.querySelector('#layer .modal .mbd');
        if (isBen && bd && !document.getElementById('cvSetRow')) {
          var r = C().rules, row = document.createElement('div'); row.className = 'rowline'; row.id = 'cvSetRow';
          row.innerHTML = '<div class="bd"><b>Alerts to your phone</b><small>When you\'re out of office: only what matters, never in quiet hours (' + h(r.quietFrom) + ' to ' + h(r.quietTo) + ')</small></div><div class="seg">' +
            [['sms', 'Text'], ['whatsapp', 'WhatsApp'], ['telegram', 'Telegram']].map(function (x) { return '<button data-act="cvHow" data-v="' + x[0] + '" class="' + (r.how === x[0] ? 'on' : '') + '">' + x[1] + '</button>'; }).join('') + '</div>';
          var rows = bd.querySelectorAll('.rowline'); if (rows[1]) bd.insertBefore(row, rows[1]); else bd.appendChild(row);
        }
      } catch (e) {}
      return out;
    };
    document.addEventListener('change', function (e) {
      var t = e.target; if (!t) return;
      if (t.id === 'cvMe') { C().me = t.value; save(); }
      if (t.dataset && t.dataset.cvr) { C().rules.on[t.dataset.cvr] = t.checked; log('Ben', (t.checked ? 'Turned on' : 'Turned off') + ' texts for: ' + t.parentNode.textContent.trim()); save(); }
      if (t.dataset && t.dataset.cvn) { var v = parseInt(String(t.value).replace(/\D/g, ''), 10); if (v > 0) { C().rules[t.dataset.cvn] = v; save(); } }
      if (t.dataset && t.dataset.cvq && /^\d\d?:\d\d$/.test(t.value)) { C().rules[t.dataset.cvq] = t.value; save(); }
    });

    /* ---------- the scripted moment for the presenter guide ---------- */
    var SCRIPT = [
      { party: { type: 'customer', id: 'c1' }, ch: 'wa', text: 'Hi Tyler, can you price 2 x 20 yard RoRos for Callands phase 2 please, start Thursday? Cheers' },
      { party: { type: 'newlead', company: 'Brightwell Construction', contact: 'Andrew Brightwell', area: 'Preston PR2' }, ch: 'email', newThread: true, subject: 'Tender: waste and aggregates, Fulwood development',
        text: 'Hello,\n\nWe are putting out to tender the waste management and aggregates for our Fulwood development, about £40,000 over nine months: muck away, Type 1 and skips across two phases. Can you send your rates by Friday?\n\nAndrew Brightwell, Brightwell Construction' }
    ];
    function addRuns(tries) {
      var G = window.ECOG; if (!(G && G.RUN)) { if ((tries || 0) < 60) setTimeout(function () { addRuns((tries || 0) + 1); }, 100); return; }
      var RN = G.RUN;
      function closeAll() { var b = document.getElementById('boot'); if (b) b.remove(); try { A.close(); A.closePhone(); A.closeSide(); } catch (e) {} A.cvPhoneClose(); if (A.ecoSwClose) A.ecoSwClose(); }
      RN.coverStart = function () { closeAll(); CS.S.cover = fresh(); save(); ui.cvTab = 'queue'; A.go({ dataset: { v: 'cover' } }); };
      RN.coverTylerOut = function () { closeAll(); if (who('tyler').st !== 'out') setOut('tyler', '14:00', 'Site visit'); A.go({ dataset: { v: 'cover' } }); };
      RN.coverBenOut = function () { closeAll(); if (who('ben').st !== 'out') setOut('ben', '15:00', 'Partner meeting'); A.go({ dataset: { v: 'cover' } }); };
      RN.coverIncoming = function () {
        closeAll(); if (who('tyler').st !== 'out') setOut('tyler', '14:00', 'Site visit', true); if (who('ben').st !== 'out') setOut('ben', '15:00', 'Partner meeting', true);
        ui.cvTab = 'queue'; A.go({ dataset: { v: 'cover' } });
        CS.incoming(SCRIPT[0]);
        setTimeout(function () { CS.incoming(SCRIPT[1]); CS.save(); UI.render(); }, 1800);
        CS.save(); UI.render();
      };
      /* the opening, c and d: Tyler is out and someone takes his work, then Ben is out and his phone pings in the channel he chose */
      RN.coverTylerStep = function () { closeAll(); CS.S.cover = fresh(); save(); ui.cvTab = 'queue'; if (window.ECOSTAFF && window.ECOSTAFF.as() !== 'tyler') window.ECOSTAFF.set('tyler', true); A.go({ dataset: { v: 'cover' } }); };
      RN.coverCraig = function () { closeAll(); if (who('tyler').st !== 'out') setOut('tyler', '14:00', 'Site visit', true); ui.cvTab = 'queue'; A.go({ dataset: { v: 'cover' } }); CS.incoming(SCRIPT[0]); CS.save(); UI.render(); };
      RN.coverBenStep = function () { closeAll(); if (window.ECOSTAFF && window.ECOSTAFF.as() !== 'ben') window.ECOSTAFF.set('ben', true); if (who('tyler').st !== 'out') setOut('tyler', '14:00', 'Site visit', true); ui.cvTab = 'queue'; A.go({ dataset: { v: 'cover' } }); setTimeout(function () { var r = document.getElementById('cvRules'); if (r) r.scrollIntoView({ block: 'center' }); }, 120); };
      RN.coverChannel = function (v) { C().rules.how = CH[v] ? v : 'whatsapp'; save(); A.settings(); };
      RN.coverTender = function () { closeAll(); if (who('ben').st !== 'out') setOut('ben', '15:00', 'Partner meeting', true); ui.cvTab = 'queue'; A.go({ dataset: { v: 'cover' } }); CS.incoming(SCRIPT[1]); CS.save(); UI.render(); };
      RN.coverEscalate = function () { closeAll(); A.go({ dataset: { v: 'cover' } }); var q = C().queue.filter(function (x) { return !x.by && !x.esc; }).pop(); if (q) escalate(q, true); };
      RN.coverBack = function () { closeAll(); A.go({ dataset: { v: 'cover' } }); setBack('tyler'); };
      RN.coverLog = function () { closeAll(); ui.cvTab = 'log'; A.go({ dataset: { v: 'cover' } }); };
      RN.coverPhone = function () { A.go({ dataset: { v: 'cover' } }); A.cvPhoneShow(); };
      G.acts = Object.keys(RN);
    }
    addRuns(0);
    window.ECOCOVER = { strip: strip, state: C, fresh: fresh, take: take, setOut: setOut, setBack: setBack, escalate: escalate, important: important, script: SCRIPT };
    if (ui.view === 'home' || ui.view === 'cover' || (ui.view === 'team' && document.getElementById('rlCover'))) UI.render();
  }
  start(0);
})();
