/* Separate logins, separate permissions (Jack's screen by screen notes, 6 Dec). Loaded last.
   - Tyler, account manager: his own customers, his own suppliers, ordering and quotes. No money or business figures anywhere.
   - Nicola, finance: the money only. No live board, quotes, ordering or team cover.
   - Ben, the overview: summaries and what needs his approval. He can open anything, and is not prompted with the team's day to day.
   Sample data. Nobody is really messaged or rung in the demo. */
(function () {
  function start(tries) {
    var UI = window.ECOUI, CS = window.CS, V3 = window.ECOV3, V2 = window.ECOV2;
    if (!(UI && UI.V && UI.A && UI.VIEWS && CS && CS.S && V3 && V3.all && V2 && V2.x && window.ECOSTAFF && window.ECOMD && window.ECOFIN && window.ECONAV && window.ECOPROFIT && window.ECONICOLA && window.ECOREPORT && window.ECOAUDIT)) { if ((tries || 0) < 240) setTimeout(function () { start((tries || 0) + 1); }, 60); return; }
    if (window.ECOROLES) return;
    var A = UI.A, ui = UI.ui, X2 = V2.x, ic = window.ic || function () { return ''; };
    function h(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
    function toast(t, i, act) { var b = document.getElementById('toasts'); if (!b) return; var el = document.createElement('div'); el.className = 'toast'; el.innerHTML = ic(i || 'circle-check') + '<span>' + t + '</span>' + (act ? '<button class="tlink" data-act="' + act[0] + '">' + act[1] + '</button>' : ''); b.appendChild(el); setTimeout(function () { el.remove(); }, act ? 9000 : 4200); }
    function me() { return window.ECOSTAFF.as(); }
    /* Jack's tools (start again, live messages, message as a customer) stay hidden from the shared screen. Alt+J, or hold the logo for a second, shows them */
    function jk(on) { document.body.classList.toggle('jk', !!on); try { sessionStorage.setItem('eco-jk', on ? '1' : ''); } catch (e) {} }
    try { jk(sessionStorage.getItem('eco-jk') === '1' || /[?&](pin=0|jk=1)\b/.test(location.search)); } catch (e) {}
    document.addEventListener('keydown', function (e) { if (e.altKey && e.code === 'KeyJ') { e.preventDefault(); jk(!document.body.classList.contains('jk')); } });
    (function () { var tm; function up() { clearTimeout(tm); } document.addEventListener('pointerdown', function (e) { if (e.target.closest && e.target.closest('.logo')) { tm = setTimeout(function () { jk(!document.body.classList.contains('jk')); }, 900); } }); document.addEventListener('pointerup', up); document.addEventListener('pointercancel', up); })();
    window.ECOJK = jk;
    /* whoever is signed in sends it: a message logged as Ben while Tyler or Nicola is signed in goes out under their name */
    if (!CS.addMsg.rl) { var addMsg0 = CS.addMsg; CS.addMsg = function (t, dir, text, o) { if (dir === 'out' && o && o.by === 'Ben' && me() !== 'ben') o = Object.assign({}, o, { by: window.ECOSTAFF.first() }); return addMsg0.call(this, t, dir, text, o); }; CS.addMsg.rl = 1; }
    function dLong(off) { return CS.dayDate(off).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }); }
    function layer(title, body, foot, icon) { document.getElementById('layer').innerHTML = '<div class="scrim" data-act="close"></div><div class="modal" role="dialog" aria-label="' + h(title) + '"><div class="mhd"><h2>' + ic(icon || 'alert') + h(title) + '</h2><button class="iconbtn" data-act="close" aria-label="Close">' + ic('x') + '</button></div><div class="mbd">' + body + '</div>' + (foot ? '<div class="mft">' + foot + '</div>' : '') + '</div>'; }
    function R() { var s = CS.S.roles; if (!s) { s = CS.S.roles = { calls: [], dismissed: {} }; CS.save(); } return s; }

    /* ---------- whose is what ---------- */
    var LEADOWN = { l1: 'tyler', l2: 'sam', l3: 'tyler', l4: 'sam', l5: 'sam', l6: 'ben', l7: 'tyler', l8: 'ben', l9: 'tyler', l10: 'ben', l11: 'ben' };   /* Ben runs a few big ones himself (Jack's walkthrough 7 Dec, B2) */
    function leadOwner(l) { return l.owner || LEADOWN[l.id] || 'tyler'; }
    function myCust() { var a = (window.ECOFIN.myAcc() || []).slice(); CS.S.customers.forEach(function (c) { if (c.owner === 'tyler' && a.indexOf(c.id) < 0) a.push(c.id); }); return a; }
    function custOf(c) { return myCust().indexOf(c.id) >= 0 ? 'tyler' : c.owner || 'ben'; }
    function jobMine(j) {
      if (!j) return false; if (myCust().indexOf(j.cust) >= 0) return true;
      /* Tyler sees only his own: his customers, and what he books today for anyone (Jack, 8 Dec: no Ben-owned Thornfield job on his board) */
      var c = CS.cust(j.cust), t0 = CS.dayDate(0).getTime(), own = !c || !c.owner || c.owner === 'tyler';
      try { return window.ECOAUDIT.hist(j).some(function (e) { return e.what === 'Booked' && e.who === 'tyler' && (own || e.at >= t0); }); } catch (e) { return false; }
    }
    function quoteMine(q) { return q.owner === 'tyler' || (!!q.cust && myCust().indexOf(q.cust) >= 0 && q.owner !== 'sam'); }
    function byTyler(t) { return t.msgs && t.msgs.some(function (m) { return m.dir === 'out' && m.by === 'Tyler'; }); }
    /* Tyler's inbox when the day starts: Holly's email (price and book) and the partner's sofas email. Nothing else (Jack, 7 Dec).
       Messages Jack sends as a customer from his tools show too. */
    function isHolly(t) { var p = t.party || {}; return p.type === 'customer' && p.id === 'c7' && /^Grab for the Formby site/.test(t.subject || ''); }
    function tyThread(t) { return !!(t.sofa || t.jk || isHolly(t)); }
    function hollyIn() {
      if (CS.S.threads.some(isHolly)) return;
      try { var id = V2.holly(), t = CS.thread(id); if (t) { t.unread = true; t.done = false; t.last = Date.now() - 6 * 60000; if (t.msgs[0]) t.msgs[0].at = t.last; CS.save(); } } catch (e) {}
    }
    var incTy = CS.incoming; CS.incoming = function () { var t = incTy.apply(this, arguments); if (t && Date.now() < (ui.jkUntil || 0)) { t.jk = 1; t.owner = 'tyler'; } return t; };
    var tickTy = CS.tick; CS.tick = function () {
      var got = tickTy.apply(this, arguments); if (me() !== 'tyler' || !got.length) return got;
      var seed = seedJobs(); return got.filter(function (t) { return t && (tyThread(t) || (t.scn && t.scn.job && seed.indexOf(t.scn.job) < 0)); });
    };
    var tryTy = A.trySend; if (tryTy) A.trySend = function () { ui.jkUntil = Date.now() + 4000; return tryTy.apply(this, arguments); };
    function nkThread(t) {
      if (t.to === 'accounts') return true;
      var k = ''; try { k = t.done ? '' : CS.analyse(t).kind; } catch (e) {}
      return /^(paid|bill)$/.test(k) || !!(t.scn && (t.scn.bill || t.scn.kind === 'paid' || t.scn.kind === 'bill'));
    }
    function benThread(t) {
      var p = t.party || {};
      if (t.to === 'ben') return true;
      if (p.type === 'customer') { var c = CS.cust(p.id); return !!c && custOf(c) === 'ben' && t.to !== 'sales'; }
      if (t.scn && t.scn.owner === 'ben') return true;
      return p.type === 'supplier' && t.msgs && t.msgs.some(function (m) { return m.dir === 'out' && m.by === 'Ben'; });
    }
    function keepFor(r) { var f = r === 'tyler' ? tyThread : r === 'nicola' ? nkThread : ui.benAll ? null : benThread; return f && function (t) { return f(t) || t.id === ui.sel; }; }   /* the message you have open always shows */
    /* Holly emails the general sales address, so it lands with the account managers */
    var inc0 = CS.incoming;
    CS.incoming = function (L) { var t = inc0.apply(this, arguments); try { if (t && L && L.party && L.party.id === 'c7' && L.ch === 'email') { t.to = 'sales'; CS.save(); } } catch (e) {} return t; };
    CS.S.threads.forEach(function (t) { if (t.party && t.party.id === 'c7' && t.ch === 'email' && !t.to) t.to = 'sales'; });

    /* run a page against only what this login should see, then put everything back */
    function scoped(r, fn, self, args, k) {
      var S = CS.S, keep = keepFor(r), th = S.threads, cu = S.customers, le = S.leads, qu = S.quotes, out;
      if (r === 'tyler') S.quotes = qu.filter(quoteMine);
      if (keep) S.threads = th.filter(keep);
      if (r === 'tyler' && k !== 'quotes' && k !== 'chasing') {
        var mc = myCust().slice(), ml = {};
        if (k === 'inbox') S.threads.forEach(function (t) {   /* every message he can see still finds its customer, lead and job */
          var p = t.party || {}; if (p.type === 'customer' && mc.indexOf(p.id) < 0) mc.push(p.id); if (p.type === 'lead') ml[p.id] = 1;
          var j = t.scn && t.scn.job ? CS.job(t.scn.job) : null; if (j && mc.indexOf(j.cust) < 0) mc.push(j.cust);
        });
        S.customers = cu.filter(function (c) { return mc.indexOf(c.id) >= 0; }); S.leads = le.filter(function (l) { return leadOwner(l) === 'tyler' || ml[l.id]; });
      }
      var f0 = S.threads, c0 = S.customers, l0 = S.leads, q0 = S.quotes;
      CS.quotesAll = qu;
      try { out = fn.apply(self, args); }
      finally {
        CS.quotesAll = null;
        if (S.threads !== th) { f0.forEach(function (t) { if (th.indexOf(t) < 0) th.push(t); }); S.threads = th; }
        if (S.customers !== cu) { c0.forEach(function (c) { if (cu.indexOf(c) < 0) cu.push(c); }); S.customers = cu; }
        if (S.leads !== le) { l0.forEach(function (l) { if (le.indexOf(l) < 0) le.push(l); }); S.leads = le; }
        if (S.quotes !== qu) { q0.forEach(function (q) { if (qu.indexOf(q) < 0) qu.unshift(q); }); S.quotes = qu; }
      }
      return out;
    }

    /* ---------- the menu for each login ---------- */
    var MENU = {
      tyler: ['home', 'needs', 'review', 'inbox', 'sales', 'board', 'orders', 'quotes', 'chasing', 'day', 'handsfree', 'cover', 'suppliers', 'find', 'paperwork', 'reports', 'customers', 'portal'],
      nicola: ['home', 'needs', 'review', 'inbox', 'day', 'money', 'bills', 'purchasing', 'supin', 'autobill', 'handsfree', 'credit', 'customers']
    };
    var UNDER = { style: 'home', history: 'orders', plan: 'orders', jobs: 'board', compliance: 'suppliers', today: 'home', pricebook: 'suppliers' };
    var LOOSE = ['style', 'connections', 'import', 'pricebook', 'today', 'history', 'jobs', 'plan', 'compliance'];
    function allowed(k, r) { var m = MENU[r || me()]; if ((r || me()) === 'ben' && k === 'chasing') return false; if (!m) return true; if (m.indexOf(k) >= 0) return true; return !!UNDER[k] && m.indexOf(UNDER[k]) >= 0; }
    /* Tyler's day starts with orders, quotes and chasing; inbox, sales, live board and review sit lower (run-through 7 Dec, item 9) */
    var TYW = ['needs', 'orders', 'quotes', 'chasing', 'day', 'handsfree', 'inbox', 'sales', 'board', 'review', 'cover'];
    function menu() {
      var r = me(), m = MENU[r];
      ar();
      if (r === 'tyler') {
        var L = UI.VIEWS, slots = [], pick = [];
        L.forEach(function (v, i) { if (TYW.indexOf(v.k) >= 0) { slots.push(i); pick.push(v); } });
        pick.sort(function (a, b) { return TYW.indexOf(a.k) - TYW.indexOf(b.k); });
        slots.forEach(function (i, n) { L[i] = pick[n]; });
      }
      UI.VIEWS.forEach(function (v) {
        if (LOOSE.indexOf(v.k) >= 0) return;
        v.hide = m ? m.indexOf(v.k) < 0 : v.k === 'profit';
        if (v.k === 'cover') { v.n = r === 'tyler' ? 'Team' : 'Team cover'; if (r === 'ben') v.hide = true; }
        if (v.k === 'credit' && r === 'ben') v.hide = true;   /* credit control is Nicola's (run-through 7 Dec, item 21) */
        if (v.k === 'chasing' && r === 'ben') v.hide = true;   /* chasing partners, skips and quotes is Tyler's job, not Ben's (Jack's walkthrough 7 Dec, B6) */
        if (v.k === 'day') v.n = 'My day';
        if (v.k === 'paperwork' || v.k === 'reports') v.g = 'Compliance';
      });
      document.body.classList.toggle('as-ben', r === 'ben');
    }
    var ar = window.ECONAV.arrange; window.ECONAV.arrange = function () { ar.apply(this, arguments); menu(); };
    var set0 = window.ECOSTAFF.set;
    window.ECOSTAFF.set = function (id) { menu(); if (!allowed(ui.view, id)) ui.view = 'home'; var out = set0.apply(this, arguments); menu(); UI.render(); return out; };
    var go0 = A.go;
    A.go = function (el) {
      var v = el && el.dataset && el.dataset.v;
      if (v && !allowed(v)) { if (me() === 'ben') { toast('Chasing is the team\'s job. It runs by itself.', 'bell'); return; } toast(me() === 'nicola' ? 'That isn\'t in Nicola\'s login. Finance only.' : 'That\'s in Ben\'s login.', 'lock'); return; }
      return go0.apply(this, arguments);
    };
    ['newOrder', 'desk'].forEach(function (k) {
      var f = A[k]; if (!f) return;
      A[k] = function () { if (me() === 'nicola') { toast('Ordering isn\'t in Nicola\'s login.', 'lock'); return; } return f.apply(this, arguments); };
    });
    if (window.ECOQ && window.ECOQ.open) { var qo = window.ECOQ.open; window.ECOQ.open = function () { if (me() === 'nicola') return; return qo.apply(this, arguments); }; }
    if (window.MutationObserver) new MutationObserver(function () { if (!allowed(ui.view)) { ui.view = 'home'; UI.render(); } }).observe(document.getElementById('view'), { childList: true });

    /* the Inbox count in the menu counts only what this login sees */
    function myUnread() { var keep = keepFor(me()); return CS.S.threads.filter(function (t) { return (!keep || keep(t)) && t.unread && !t.done; }).length; }
    function fixNav() {
      if (me() === 'ben' && ui.benAll) return;
      var b = document.querySelector('#nav [data-v="inbox"]'); if (!b) return;
      var n = myUnread(), c = b.querySelector('.cnt');
      if (!n) { if (c) c.remove(); return; }
      if (!c) { c = document.createElement('span'); c.className = 'cnt red'; b.appendChild(c); }
      if (c.textContent !== String(n)) c.textContent = String(n);
    }
    if (window.MutationObserver) new MutationObserver(fixNav).observe(document.getElementById('nav'), { childList: true });

    /* ---------- pages, cut to the login ---------- */
    ['inbox', 'sales', 'customers', 'portal', 'reports', 'quotes', 'chasing'].forEach(function (k) {
      var f = UI.V[k]; if (!f) return;
      UI.V[k] = function () {
        var r = me(), self = this, args = arguments;
        if (k === 'sales' && r === 'ben') return benSales(f, self, args);   /* his pipeline first, Switch view to each person or the whole team (Jack's walkthrough 7 Dec, B2) */
        if (k !== 'inbox' && r !== 'tyler') return f.apply(self, args);
        var top = k === 'inbox' && r === 'ben' ? '<div class="rl-ibar"><div class="seg" role="tablist">' + [['mine', 'Mine'], ['all', 'Everyone\'s']].map(function (x) { return '<button data-act="rlInbox" data-v="' + x[0] + '" class="' + ((x[0] === 'all') === !!ui.benAll ? 'on' : '') + '">' + x[1] + '</button>'; }).join('') + '</div><small class="muted">' + (ui.benAll ? 'Every message the team has, as they see it.' : 'Your customers and anything sent to you. The team\'s are under Everyone\'s.') + '</small></div>' :
          k === 'inbox' && r === 'tyler' ? '<div class="rl-ibar"><small class="muted">' + ic('inbox') + 'Your WhatsApp, your email and the sales email.</small></div>' :
          k === 'inbox' && r === 'nicola' ? '<div class="rl-ibar"><small class="muted">' + ic('inbox') + 'The accounts email: payments, remittances and partner bills.</small></div>' :
          r === 'tyler' && k === 'customers' ? '<div class="rl-ibar"><small class="muted">' + ic('users') + 'Your customers only.</small></div>' :
          r === 'tyler' && k === 'sales' ? '<div class="rl-ibar"><small class="muted">' + ic('target') + 'Your deals only.</small></div>' : '';
        return top + scoped(r, f, self, args, k);
      };
    });
    A.rlInbox = function (el) { ui.benAll = el.dataset.v === 'all'; ui.sel = null; UI.render(); };
    var PIPES = [['ben', 'Mine'], ['tyler', 'Tyler'], ['sam', 'Sam'], ['all', 'Whole team']];
    function benSales(f, self, args) {
      var pv = ui.benPipe || 'ben', S = CS.S, le = S.leads, out;
      var bar = '<div class="rl-ibar rl-pv"><span class="rl-pvl">' + ic('users') + 'Switch view</span><div class="seg" role="tablist" aria-label="Whose pipeline">' + PIPES.map(function (x) { var n = le.filter(function (l) { return l.stage !== 'won' && (x[0] === 'all' || leadOwner(l) === x[0]); }).length; return '<button data-act="rlPipe" data-v="' + x[0] + '" class="' + (pv === x[0] ? 'on' : '') + '" aria-pressed="' + (pv === x[0]) + '">' + x[1] + ' <small>' + n + '</small></button>'; }).join('') + '</div>' +
        '<small class="muted">' + (pv === 'ben' ? 'Your own deals. Switch to see each person\'s pipeline, or the whole team.' : pv === 'all' ? 'Every deal the team has, with whose it is under the board.' : 'Exactly what ' + (pv === 'sam' ? 'Sam' : 'Tyler') + ' sees on their pipeline.') + '</small></div>';
      if (pv !== 'all') S.leads = le.filter(function (l) { return leadOwner(l) === pv; });
      var l0 = S.leads;
      try { out = f.apply(self, args); } finally { if (S.leads !== le) { l0.forEach(function (l) { if (le.indexOf(l) < 0) le.unshift(l); }); S.leads = le; } }
      return bar + out + (pv === 'all' ? salesBen() : '');
    }
    A.rlPipe = function (el) { ui.benPipe = el.dataset.v; UI.render(); };

    /* ---------- Tyler never sees cost, margin, gross profit or what is owed: only the price his customer pays (Master Chat 7 Dec) ---------- */
    /* partner prices stay: Tyler books, so he sees and edits the price and the partner cost (run-through 7 Dec, items 1 and 15) */
    var MONEYW = /gross profit|\bmargin\b|\bprofit\b|overdue|\bowed\b|\bowes\b|turnover|\bspend\b|worth a month|this year|their year|order value/i;
    function noMoney(root) {
      if (me() !== 'tyler' || !root) return;
      root.querySelectorAll('table').forEach(function (t) {
        var hs = [].slice.call(t.querySelectorAll('thead th')), drop = []; hs.forEach(function (th, i) { if (MONEYW.test(th.textContent)) drop.push(i); });
        if (!drop.length) return;
        t.querySelectorAll('tr').forEach(function (tr) { var cs = [].slice.call(tr.children); drop.slice().reverse().forEach(function (i) { if (cs[i]) cs[i].remove(); }); });
      });
      root.querySelectorAll('.kpi, .eb-k, .rl-k, .md-k, .xp-k, .pf-k, dl.kv dt, .qs-k, .stat, .xp-stats > span').forEach(function (el) {
        if (!MONEYW.test(el.textContent)) return;
        if (el.tagName === 'DT') { var dd = el.nextElementSibling; if (dd && dd.tagName === 'DD') dd.remove(); el.remove(); return; }
        el.remove();
      });
      /* pop-ups: the customer's credit and late money (Jack's run-through 7 Dec) */
      root.querySelectorAll('.tag').forEach(function (el) { if (/^\d+ days late$/.test(el.textContent.trim())) el.remove(); });
      root.querySelectorAll('[data-act="statement"]').forEach(function (el) { el.remove(); });   /* statements are Nicola's: balance and late money */
      root.querySelectorAll('.sec > h3').forEach(function (h3) {
        var t = h3.textContent.trim(), sec = h3.parentElement; if (!sec || !sec.parentElement) return;
        if (t === 'Credit') { sec.remove(); return; }
      });
      var w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT), n, L = [];
      while ((n = w.nextNode())) L.push(n);
      L.forEach(function (x) {
        var t = x.nodeValue; if (MONEYW.test(t) && /[.!?]\s/.test(t)) { var ss = t.split(/(?<=[.!?])\s+/).filter(function (q) { return !MONEYW.test(q); }); if (ss.join(' ') !== t) { x.nodeValue = t = ss.join(' '); } }
        var t2 = t.replace(/,?\s*-?£[\d,.]+k?\s*(gross profit|margin|profit)(\s*·\s*\d+%)?/gi, '').replace(/\s*·?\s*~?£[\d,]+\/mo\b/g, '').replace(/\s*·?\s*-?\d+% (gross profit|margin)/gi, '');
        if (t2 !== t) x.nodeValue = t2;
        if (/^\s*-?£[\d,.]+k?\s*$/.test(x.nodeValue)) { var e = x.parentElement, lab = e && e.parentElement ? e.parentElement.textContent : ''; if (MONEYW.test(lab)) x.nodeValue = ''; }
        if (/^\s*(average |total |your )?(gross profit|margin|profit)( on won)?\s*$/i.test(x.nodeValue) && x.parentElement) { var pe = x.parentElement; (pe.parentElement && pe.parentElement.children.length <= 3 && pe.parentElement !== root ? pe.parentElement : pe).remove(); return; }
        if (MONEYW.test(x.nodeValue) && x.parentElement && /^(SMALL|SPAN|B|P|I|LI|TD|DD)$/.test(x.parentElement.tagName) && /£/.test(x.parentElement.textContent)) x.parentElement.textContent = '';
      });
    }
    var stm0 = A.statement; if (stm0) A.statement = function () { if (me() === 'tyler') return; return stm0.apply(this, arguments); };
    /* Tyler, a second sweep: no £ figure anywhere except the price and partner cost on an order or a quote (Jack, 7 Dec, said 4 times).
       Allowed: the New order and New quote form, a job's or quote's price box, the order-placed screen, his inbox (Holly's quote, the partner's sofas). */
    var OKP = '.modal.qo, .money, .donecard, .xm-done, [data-price-ok], textarea, input, select, script, style, #xsign, .nd-did';   /* .nd-did: what a booking did, in words, never a figure (Jack 15 Dec: 'Added to Ledsham's account, on the 31 Dec statement') */
    var POUND = /[~-]?£\s?\d[\d,.]*k?(\s*\+\s*VAT)?/;
    var MW2 = /\b(owed|owes|owing|overdue|unpaid|paid|paying late|late pay\w*|pays on|revenue|takings|turnover|credit|statements?|invoices? due|margins?|profit|cash|money in|worth)\b/i;
    function okPlace(el) { if (!el || !el.closest) return true; if (el.closest(OKP)) return true; return ui.view === 'inbox' && !!el.closest('#view'); }
    function tidy(t) { return t.replace(/\(\s*\)/g, '').replace(/\s+([,.])/g, '$1').replace(/(\s·\s*)+$/, '').replace(/^\s*·\s*/, '').replace(/\s{2,}/g, ' '); }
    function tyPounds(root) {
      if (me() !== 'tyler' || !root) return;
      root.querySelectorAll('.sec h3').forEach(function (h3) { if (/^(Rate card|Their prices|Credit|Statement)/.test(h3.textContent.trim())) { var sc = h3.closest('.sec'); if (sc && sc !== root) sc.remove(); } });   /* a partner's price list, a customer's credit */
      var w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT), n, L = [];
      while ((n = w.nextNode())) if ((POUND.test(n.nodeValue) || MW2.test(n.nodeValue)) && !okPlace(n.parentElement)) L.push(n);
      L.forEach(function (x) {
        var el = x.parentElement; if (!el || !el.isConnected) return;
        var t = x.nodeValue, own = el.textContent.trim();
        /* a value on its own (£205), or a value in a label and value pair: take the pair away */
        if (/^[~-]?£\s?\d[\d,.]*k?(\s*\+\s*VAT)?$/.test(own)) {
          var prev = el.previousElementSibling, par = el.parentElement;
          el.remove();
          if (prev && !POUND.test(prev.textContent) && prev.textContent.trim().length < 32) prev.remove();
          if (par && par !== root && !par.textContent.trim()) par.remove();
          return;
        }
        /* middle-dot lists: drop the part with the money */
        var seg = t.split(/\s·\s/); if (seg.length > 1) { var keep = seg.filter(function (s) { return !POUND.test(s) && !MW2.test(s); }); if (keep.length !== seg.length) { t = keep.join(' · '); } }
        /* sentences: drop the ones with money */
        if (POUND.test(t) || MW2.test(t)) { var ss = t.split(/(?<=[.!?])\s+/), k2 = ss.filter(function (s) { return !POUND.test(s) && !MW2.test(s); }); t = k2.join(' '); }
        t = tidy(t);
        if (!t.trim()) { x.nodeValue = ''; var e2 = el; while (e2 && e2 !== root && !e2.textContent.trim() && !e2.querySelector('button, input, svg.ic + *')) { var up = e2.parentElement; e2.remove(); e2 = up; } return; }
        x.nodeValue = (/^\s/.test(x.nodeValue) ? ' ' : '') + t + (/\s$/.test(x.nodeValue) ? ' ' : '');
      });
    }
    function tyCols(root) {
      root.querySelectorAll('table').forEach(function (tb) {
        if (tb.closest(OKP)) return;
        var idx = []; [].forEach.call(tb.querySelectorAll('thead th'), function (th, i) { if (/^(price|cost|sell|margin|value|gross profit|profit|amount|total|balance|owed)$/i.test(th.textContent.trim())) idx.push(i); });
        if (!idx.length) return;
        [].forEach.call(tb.querySelectorAll('tr'), function (tr) { for (var k = idx.length - 1; k >= 0; k--) if (tr.children[idx[k]]) tr.children[idx[k]].remove(); });
      });
      root.querySelectorAll('.card .hd h2').forEach(function (h2) { if (/^Quotes gone quiet/.test(h2.textContent.trim())) { var c = h2.closest('.card'); if (c && c !== root) c.remove(); } });
    }
    function tyClean() { if (me() !== 'tyler') return; ['view', 'layer', 'skPanel', 'sres', 'toasts', 'asstPanel', 'boot'].forEach(function (id) { var el = document.getElementById(id); if (el) { tyCols(el); noMoney(el); tyPounds(el); } }); document.querySelectorAll('.drawer, .modal, .sk-panel, .asst, .pop, .menu-pop').forEach(function (el) { tyPounds(el); }); }
    if (window.MutationObserver) { var tq = 0; new MutationObserver(function () { if (me() !== 'tyler' || tq) return; tq = 1; Promise.resolve().then(function () { try { tyClean(); } catch (e) {} setTimeout(function () { tq = 0; }, 0); }); }).observe(document.body, { childList: true, subtree: true, characterData: true }); }
    window.ECOTYCLEAN = tyClean;
    A.dealConvert = function (el) {
      var l = CS.lead(el.dataset.id); if (!l) return;
      var c = l.cust ? CS.cust(l.cust) : CS.S.customers.filter(function (x) { return x.name === l.company; })[0];
      if (!c) {
        var pc = (String(l.area || '').match(/[A-Z]{1,2}\d[A-Z\d]?(\s*\d[A-Z]{2})?\s*$/i) || [''])[0].trim().toUpperCase();
        c = { id: 'c' + (CS.S.customers.length + 70), limit: 0, name: l.company, contact: l.contact, first: String(l.contact || '').split(' ')[0], phone: l.phone || '', email: l.email || '', type: l.type || 'Builder', terms: 'Card on order', owner: 'tyler', sites: [{ name: String(l.area || 'Main site').replace(pc, '').trim() || 'Main site', pc: pc }] };
        CS.S.customers.push(c);
      }
      c.owner = 'tyler'; l.stage = 'won'; l.cust = c.id; l.next = null; l.last = 0; l.lastWhat = 'Now a customer';
      CS.commit(); UI.render();
      toast(h(l.company) + ' is a customer now. Off the pipeline, on your customers.', 'user-plus');
    };
    function tyCustCard() {
      var rows = myCust().map(function (id) {
        var c = CS.cust(id); if (!c) return null;
        var L = ordersOf(id), last = L[L.length - 1], jobs = CS.S.jobs.filter(function (j) { return j.cust === id; });
        var gone = last ? last.off < -30 : !jobs.length;
        return { c: c, last: last, jobs: jobs, gone: gone };
      }).filter(Boolean).sort(function (a, b) { return (b.gone ? 1 : 0) - (a.gone ? 1 : 0) || a.c.name.localeCompare(b.c.name); });
      var n = rows.filter(function (x) { return x.gone; }).length;
      return '<section class="card rl-cust"><div class="hd"><h2>' + ic('users') + 'Your customers</h2><span class="muted">' + (n ? n + ' to chase' : 'Everyone is ordering') + '</span></div>' + rows.map(function (x) {
        var said = x.last ? 'Last order ' + (x.last.off === 0 ? 'today' : (-x.last.off) + ' days ago') + ': ' + CS.jobDesc(x.last) : x.jobs.length ? 'First order booked: ' + CS.jobDesc(x.jobs[x.jobs.length - 1]) : 'No orders yet';
        return '<div class="rl-cr"><div class="rl-qb"><b>' + h(x.c.name) + '</b><small>' + h(x.c.contact) + ' · ' + h(x.c.phone) + '</small><small>' + h(said) + '</small></div>' +
          (x.gone ? '<span class="tag amber">' + ic('bell') + (x.last ? 'Chase: no order in ' + (-x.last.off) + ' days' : 'Chase: no order yet') + '</span><div class="rl-qa"><button class="btn sm" data-act="rlRing" data-id="' + x.c.id + '">' + ic('phone') + 'Ring</button><button class="btn sm" data-act="rlMsg" data-id="' + x.c.id + '">' + ic('whatsapp') + 'Message</button></div>' : '<span class="tag ok">' + ic('check') + 'Ordering</span>') + '</div>';
      }).join('') + '</section>';
    }
    var salesTy = UI.V.sales; if (salesTy) UI.V.sales = function () { var out = salesTy.apply(this, arguments); return me() === 'tyler' ? out + tyCustCard() : out; };
    if (window.MutationObserver) ['view', 'layer'].forEach(function (id) { var el = document.getElementById(id), q = 0; if (el) new MutationObserver(function () { if (me() !== 'tyler' || q) return; q = 1; Promise.resolve().then(function () { noMoney(el); setTimeout(function () { q = 0; }, 0); }); }).observe(el, { childList: true, subtree: true }); });

    /* ---------- Tyler's Home: his work, no money ---------- */
    function myMoves() { return X2.movesOn(0).filter(function (m) { return jobMine(m.j); }); }
    function ordersOf(id) { return V3.all().filter(function (o) { return o.cust === id && o.off <= 0; }); }
    function usual(list) {
      var n = {}; list.forEach(function (o) { var d = CS.jobDesc(o).replace(/^\d+ x /, ''); n[d] = (n[d] || 0) + 1; });
      var top = Object.keys(n).sort(function (a, b) { return n[b] - n[a]; })[0]; if (!top) return '';
      var months = Math.max(1, Math.round((list[list.length - 1].off - list[0].off) / 30) || 1), per = Math.round(list.length / months);
      return top + (per > 1 ? 's, about ' + per + ' a month' : '');
    }
    function quiet(ids) {
      return ids.map(function (id) { var c = CS.cust(id), L = ordersOf(id); if (!c || !L.length) return null; var last = L[L.length - 1]; return last.off < -30 ? { c: c, last: last, n: L.length, usual: usual(L) } : null; })
        .filter(Boolean).sort(function (a, b) { return b.last.off - a.last.off; });
    }
    function quietCard(ids) {
      var Q = quiet(ids);
      return '<section class="card rl-q"><div class="hd"><h2>' + ic('moon') + 'Customers gone quiet</h2><span class="muted">No order in over 30 days</span></div>' +
        (Q.length ? Q.map(function (x) {
          var called = R().calls.filter(function (k) { return k.cust === x.c.id; })[0];
          return '<div class="rl-qr"><div class="rl-qb"><b>' + h(x.c.name) + '</b><small>' + h(x.c.contact) + ' · ' + h(x.c.phone) + '</small><small>Last order ' + h(dLong(x.last.off)) + ' (' + (-x.last.off) + ' days ago): ' + h(CS.jobDesc(x.last)) + '</small><small>Usually: ' + h(x.usual) + '</small>' +
            (called ? '<small class="rl-done">' + ic('check') + h(called.what) + '</small>' : '') + '</div>' +
            '<div class="rl-qa"><button class="btn sm" data-act="rlRing" data-id="' + x.c.id + '">' + ic('phone') + 'Ring</button><button class="btn sm" data-act="rlMsg" data-id="' + x.c.id + '">' + ic('whatsapp') + 'Message</button></div></div>';
        }).join('') : '<p class="muted" style="margin:6px 0 0">' + ic('circle-check') + 'Everyone has ordered in the last 30 days.</p>') + '</section>';
    }
    A.rlRing = function (el) {
      var c = CS.cust(el.dataset.id); if (!c) return; var x = quiet([c.id])[0];
      ui.rlRing = c.id;
      layer('Ring ' + c.first, '<div class="rl-ring"><b class="rl-num">' + h(c.phone) + '</b><span>' + h(c.contact) + ', ' + h(c.name) + '</span>' + (x ? '<small>Last order ' + h(dLong(x.last.off)) + ': ' + h(CS.jobDesc(x.last)) + '. Usually ' + h(x.usual) + '.</small>' : '') + '</div>' +
        '<div class="field"><label for="rlNote">How did it go?</label><input id="rlNote" placeholder="Between jobs, new site starts in January, ring back then"></div><small class="muted">Rings from your phone or the office phone in the live system. The note goes on ' + h(c.name) + '\'s history.</small>',
        '<button class="btn" data-act="close">Cancel</button><button class="btn pri" data-act="rlRingSave">' + ic('check') + 'Save the call</button>', 'phone');
      setTimeout(function () { var i = document.getElementById('rlNote'); if (i) i.focus(); }, 40);
    };
    A.rlRingSave = function () {
      var c = CS.cust(ui.rlRing); if (!c) return; var note = ((document.getElementById('rlNote') || {}).value || '').trim() || 'Rang, no answer';
      R().calls = R().calls.filter(function (k) { return k.cust !== c.id; }); R().calls.unshift({ cust: c.id, at: Date.now(), who: me(), what: 'Rang today: ' + note });
      CS.feed(c.name + ': ' + window.ECOSTAFF.first() + ' rang. ' + note, 'phone'); CS.save(); A.close(); UI.render(); toast('Saved on ' + h(c.name) + '\'s history.', 'check');
    };
    A.rlMsg = function (el) {
      var c = CS.cust(el.dataset.id); if (!c) return; var x = quiet([c.id])[0], who = window.ECOSTAFF.first();
      var txt = 'Hi ' + c.first + ', it\'s ' + who + ' at Eco-Cycle. Not heard from you since ' + (x ? CS.dayDate(x.last.off).toLocaleDateString('en-GB', { month: 'long' }) : 'a while') + '. Anything coming up we can sort for you?';
      A.msgParty({ dataset: { type: 'customer', id: c.id, ch: 'wa' } });
      setTimeout(function () { var b = document.getElementById('compose'); if (b) { b.value = txt; b.dispatchEvent(new Event('input', { bubbles: true })); b.focus(); } }, 120);
    };

    function tyHome() {
      var keep = tyThread, th = CS.S.threads.filter(keep), need = th.filter(function (t) { return CS.needsYou(t); }).length;
      var qs = CS.S.quotes.filter(function (q) { return q.status === 'sent' && quoteMine(q); }).length;
      var mv = myMoves(), done = mv.filter(function (m) { return X2.track(m.j, 0, m.what)[2] >= 3; }).length, wait = window.ECOTEAM ? window.ECOTEAM.flags().filter(function (f) { return f.k === 'sup'; }).length : mv.filter(function (m) { return m.j.status === 'booked'; }).length;
      var greet = new Date().getHours() < 12 ? 'Good morning' : new Date().getHours() < 18 ? 'Good afternoon' : 'Good evening';
      var unread = th.filter(function (t) { return t.unread && !t.done; }).length, dl = mv.filter(function (m) { return m.what === 'Delivery'; }), dDone = dl.filter(function (m) { return X2.track(m.j, 0, m.what)[2] >= 3; }).length, oth = mv.length - dl.length;
      /* the same counts the Inbox tabs and the calendar show (Master Chat 7 Dec) */
      var line = unread + ' unread, ' + need + ' need' + (need === 1 ? 's' : '') + ' you, ' + qs + ' quote' + (qs === 1 ? '' : 's') + ' waiting. ' + dl.length + ' deliver' + (dl.length === 1 ? 'y' : 'ies') + ' today, ' + dDone + ' done' + (oth ? ', plus ' + oth + (oth === 1 ? ' swap or collection' : ' swaps and collections') : '') + '.';
      var kpi = function (n, t, s, act) { return '<button class="card kpi rl-k" ' + act + '><small>' + t + '</small><b>' + n + '</b><span class="muted">' + s + '</span></button>'; };
      var head = '<div class="rl-head"><div><small class="xh2-date">' + h(CS.dayDate(0).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' })) + '</small><h2 id="greet">' + greet + ', Tyler</h2><p class="rl-line">' + h(line) + '</p></div><button class="btn pri" data-act="newOrder">' + ic('plus') + 'New order</button></div>';
      var kp = '<div class="grid g4 kpis rl-kpis">' + kpi(need, 'Messages need you', 'Every reply already drafted', 'data-act="go" data-v="inbox"') + kpi(qs, 'Quotes waiting', 'Waiting for a yes', 'data-act="go" data-v="quotes"') +
        kpi(done + '<i>/' + mv.length + '</i>', 'Your jobs today', (mv.length - done) + ' still to go', 'data-act="go" data-v="orders"') + kpi(wait, 'Waiting on a partner', wait ? 'Not confirmed in time' : 'All confirmed', 'data-act="go" data-v="orders"') + '</div>';
      return head + kp + '<div class="rl-cols"><div>' + looks() + mineCard() + '</div><div>' + sentCard() + quietCard(myCust()) + (window.ECOCHAT ? window.ECOCHAT.card() : '') + '</div></div>';
    }
    function looks() {
      var L = [];
      if (window.ECOTEAM) window.ECOTEAM.flags().forEach(function (f) { L.push([f.k === 'cust' ? 'message' : f.k === 'col' ? 'truck' : 'clock', 'amber', f.t, f.s, 'openJob', f.j.id]); });
      else myMoves().forEach(function (m) { if (m.j.status === 'booked') L.push(['clock', 'amber', m.j.id + ' waiting on ' + CS.sup(m.j.sup).name + ' to confirm', CS.cust(m.j.cust).name + ', ' + X2.eta(m.j), 'openJob', m.j.id]); });
      (CS.S.addch || []).forEach(function (a) { var j = CS.job(a.job); if (!j || !jobMine(j) || !a.lines) return; var w = window.ECONICOLA && window.ECONICOLA.words ? window.ECONICOLA.words(a) : 'Extra items'; L.push(['receipt', 'brand', w.charAt(0).toUpperCase() + w.slice(1) + ' came back in ' + j.id, a.st === 'sent' ? 'Nicola has invoiced it' : 'Sent to Nicola to raise the invoice', 'openJob', j.id]); });
      return '<section class="card"><div class="hd"><h2>' + ic('alert') + 'Needs a look</h2><span class="muted">Your jobs and customers</span></div>' + (L.length ? L.map(function (x) {
        return '<button class="rl-nl" data-act="' + x[4] + '" data-id="' + h(x[5]) + '"><span class="tag ' + x[1] + '">' + ic(x[0]) + '</span><span><b>' + h(x[2]) + '</b><small>' + h(x[3]) + '</small></span>' + ic('chevron-right') + '</button>';
      }).join('') : '<p class="muted">' + ic('circle-check') + 'Nothing needs a look.</p>') + '</section>';
    }
    function mineCard() {
      var ids = myCust().filter(function (id) { var L = ordersOf(id); return L.length && L[L.length - 1].off >= -30; });
      return '<section class="card"><div class="hd"><h2>' + ic('users') + 'My customers</h2><span class="muted">' + ids.length + ' ordering now</span></div><div class="rl-mc">' + ids.map(function (id) {
        var c = CS.cust(id), all = V3.all().filter(function (o) { return o.cust === id; }), n30 = all.filter(function (o) { return o.off >= -29 && o.off <= 0; }).length,
          next = all.filter(function (o) { return o.off >= 0; }).sort(function (a, b) { return a.off - b.off; })[0];
        return '<button class="rl-mcc" data-act="openCust" data-id="' + id + '"><b>' + h(c.name) + '</b><small>' + h(c.contact) + ' · ' + h(c.phone) + '</small><span>' + n30 + ' orders in the last 30 days</span><span>' + (next ? (next.off === 0 ? 'Today' : next.off === 1 ? 'Tomorrow' : CS.fmtDay(next.off)) + ': ' + h(CS.jobDesc(next)) : 'Nothing booked') + '</span></button>';
      }).join('') + '</div></section>';
    }
    function sentCard() {
      var mine = window.ECOMD.reviews().filter(function (r) { return r.from === 'tyler'; }), w = mine.filter(function (r) { return r.st === 'waiting'; }), d = mine.filter(function (r) { return r.st !== 'waiting'; }).slice(0, 2);
      return '<section class="card"><div class="hd"><h2>' + ic('send') + 'Sent to Ben</h2><button class="btn sm ghost" data-act="go" data-v="review">All</button></div>' +
        (w.length ? w.map(function (r) { return '<div class="rl-sb"><span class="tag ' + (r.seen ? 'ok' : 'amber') + '">' + ic(r.seen ? 'eye' : 'clock') + (r.seen ? 'Seen by Ben' : 'Waiting') + '</span><span><b>' + h(r.title) + '</b><small>' + h(r.kind) + '</small></span><button class="btn sm" data-act="rlNudge" data-id="' + r.id + '">Nudge Ben</button></div>'; }).join('') : '<p class="muted">Nothing waiting on Ben.</p>') +
        d.map(function (r) { return '<div class="rl-sb"><span class="tag ' + (r.st === 'approved' ? 'ok' : 'bad') + '">' + (r.st === 'approved' ? 'Approved' : 'Declined') + '</span><span><b>' + h(r.title) + '</b><small>' + h(r.notes.length ? 'Ben: ' + r.notes[r.notes.length - 1][1] : r.kind) + '</small></span></div>'; }).join('') + '</section>';
    }
    A.rlDc = function () { A.go({ dataset: { v: 'paperwork' } }); };
    A.rlNudge = function (el) { var r = window.ECOMD.reviews().filter(function (x) { return x.id === el.dataset.id; })[0]; if (!r) return; r.nudged = Date.now(); CS.save(); toast('Ben has a nudge on his phone about ' + h(r.title) + '.', 'bell'); };

    var home0 = UI.V.home;
    UI.V.home = function () {
      var r = me();
      if (r === 'tyler') return tyHome();
      var out = home0.apply(this, arguments);
      if (r === 'ben') out += drill() + window.ECOROLES.reportsCard();
      return out;
    };

    /* ---------- Ben: reports at the bottom of his Home ---------- */
    function RP() { var s = CS.S.settings.reports; if (!s) s = CS.S.settings.reports = { daily: true, weekly: true, monthly: false }; return s; }
    var RLIST = [['daily', 'Daily', 'Every working day at 7:00, on your phone'], ['weekly', 'Weekly', 'Monday at 7:00, by email'], ['monthly', 'Monthly', 'The 1st of the month, by email, with the month closed off']];
    function reportsCard() {
      var s = RP();
      return '<section class="card rl-rep"><div class="hd"><h2>' + ic('trending-up') + 'Reports</h2><button class="btn pri" data-act="rlGen">' + ic('sparkles') + 'Generate report</button></div><div class="rl-sw">' + RLIST.map(function (x) {
        return '<label class="rl-swi"><input type="checkbox" data-rlrep="' + x[0] + '"' + (s[x[0]] ? ' checked' : '') + '><span class="rl-tg"></span><span><b>' + x[1] + '</b><small>' + x[2] + '</small></span></label>';
      }).join('') + '</div></section>';
    }
    document.addEventListener('change', function (e) {
      var t = e.target; if (!t || !t.dataset || !t.dataset.rlrep) return;
      RP()[t.dataset.rlrep] = t.checked; CS.save();
      var x = RLIST.filter(function (y) { return y[0] === t.dataset.rlrep; })[0];
      toast(x[1] + ' report ' + (t.checked ? 'on. ' + x[2] + '.' : 'off.'), t.checked ? 'check' : 'x');
    });
    A.rlGen = function () {
      ui.rlPer = ui.rlPer || 'week';
      layer('Generate a report', '<div class="seg rl-per" role="tablist">' + [['today', 'Today'], ['week', 'This week'], ['month', 'This month'], ['last', 'Last month']].map(function (x) { return '<button data-act="rlPer" data-v="' + x[0] + '" class="' + (ui.rlPer === x[0] ? 'on' : '') + '">' + x[1] + '</button>'; }).join('') + '</div>' +
        '<div class="rl-prev">' + window.ECOREPORT.html() + '</div>',
        '<button class="btn" data-act="close">Close</button><button class="btn" data-act="rlPrint">' + ic('download') + 'Download PDF</button><button class="btn pri" data-act="rlMail">' + ic('mail') + 'Email it to me</button>', 'bar-chart');
      var m = document.querySelector('#layer .modal'); if (m) m.classList.add('wide');
    };
    A.rlPer = function (el) { ui.rlPer = el.dataset.v; A.rlGen(); };
    A.rlPrint = function () { toast('PDF saved: Eco-Cycle report, ' + { today: 'today', week: 'this week', month: 'this month', last: 'last month' }[ui.rlPer] + '.', 'download'); };
    A.rlMail = function () { A.close(); toast('Report sent to your email.', 'mail'); };

    /* ---------- chasing: each login chases its own ---------- */
    function bookedByBen(j) { try { var b = window.ECOAUDIT.hist(j).filter(function (e) { return e.what === 'Booked'; })[0]; return !!b && b.who === 'ben'; } catch (e) { return false; } }
    /* the jobs already there when the day starts. Tyler's Chasing only shows jobs booked after that */
    function seedJobs() {
      if (!CS.S.seedJobs) {
        CS.S.seedJobs = CS.S.jobs.map(function (j) { return j.id; });
        var wd = (CS.S.settings || {}).wtnDays || 3;
        CS.save();
      }
      return CS.S.seedJobs;
    }
    seedJobs();
    /* the transfer notes not back after 7 days: the same list as Duty of care, everywhere */
    function dcWtn() {
      var T = window.ECOTEAM; if (!T || !T.missing) return [];
      var ch = CS.S.wtnCh || {};
      return T.missing().map(function (m) { var o = (window.ECOV3 && window.ECOV3.all().filter(function (x) { return x.id === m[0]; })[0]) || {}; return Object.assign({}, o, { id: m[0], sup: m[1], day: o.off, wtn: ch[m[0]] ? 'chased' : 'missing', dc: 1 }); });
    }
    var cw0 = A.chaseWtn, caw0 = A.chaseAllWtn;
    function chaseDc(id) { var o = dcWtn().filter(function (x) { return x.id === id; })[0]; if (!o) return false; CS.S.wtnCh = CS.S.wtnCh || {}; CS.S.wtnCh[id] = Date.now(); CS.feed('Transfer note chased with ' + ((CS.sup(o.sup) || {}).name || 'the partner') + ' for ' + id, 'certificate'); return true; }
    A.chaseWtn = function (el) { if (CS.job(el.dataset.id)) return cw0.apply(this, arguments); if (chaseDc(el.dataset.id)) { CS.commit(); toast('Transfer note chased for ' + el.dataset.id, 'certificate'); UI.render(); } };
    A.chaseAllWtn = function () { var l = CS.chaseLists().wtn, n = 0; l.forEach(function (j) { if (CS.job(j.id)) CS.chaseWtn(j.id); else chaseDc(j.id); n++; }); CS.commit(); toast(n + ' transfer note' + (n === 1 ? '' : 's') + ' chased', 'certificate'); UI.render(); };
    window.ECODCW = dcWtn;
    function syncMonth() { try { var f = window.ECOV3 && window.ECOV3.forecast && window.ECOV3.forecast(), lm = CS.S.months[CS.S.months.length - 1]; if (f && f.cur && f.cur.s && lm && lm.mtd) { lm.rev = Math.round(f.cur.s.rev); lm.margin = Math.round(f.cur.s.margin); } } catch (e) {} }
    var rn0 = UI.render; UI.render = function () { syncMonth(); return rn0.apply(this, arguments); };
    syncMonth();
    var ch0 = CS.chaseLists;
    CS.chaseLists = function () {
      var L = ch0.apply(this, arguments), r = me();
      if (r === 'tyler') {   /* Tyler's Chasing (Jack, 7 Dec): his quotes with no answer, the job he just booked (about 45 minutes waiting), one transfer note, one skip past its hire. Nothing else */
        var seed = seedJobs();
        L.sup = L.sup.filter(function (x) { return seed.indexOf(x.j.id) < 0; }).map(function (x) { var j = x.j; if (!j.tyAged) { j.tyAged = 1; j.bookedAt = (j.bookedAt || Date.now()) - 44 * 60000; CS.save(); } x.mins = Math.round((Date.now() - j.bookedAt) / 60000); return x; });
        L.wtn = dcWtn(); L.pay = []; L.quotes = L.quotes.filter(quoteMine).slice(0, 2);
        L.nudge = L.nudge.filter(function (x) { return x.kind === 'long' && jobMine(x.j); }).slice(0, 1);
      }
      else if (r === 'ben') { L.sup = L.sup.filter(function (x) { return bookedByBen(x.j); }); L.wtn = dcWtn(); L.pay = []; L.quotes = L.quotes.filter(function (q) { return q.owner === 'ben'; }); L.nudge = []; }
      else if (r === 'nicola') { L.sup = []; L.wtn = []; L.quotes = []; L.nudge = []; }
      L.total = L.sup.length + L.wtn.length + L.pay.length + L.quotes.length + L.nudge.length;
      return L;
    };
    var chv = UI.V.chasing;
    if (chv) UI.V.chasing = function () {
      var r = me(), top = r === 'ben' ? '<div class="rl-ibar"><small class="muted">' + ic('bell') + 'Only the jobs you booked yourself. The team chase their own.</small></div>' : r === 'tyler' ? '<div class="rl-ibar"><small class="muted">' + ic('bell') + 'Your jobs and customers.</small></div>' : '';
      return top + chv.apply(this, arguments);
    };

    /* ---------- Ben's Team: profit per person first, then speed and wins, then holidays ---------- */
    var SPEED = { tyler: [8, 5, 6, 8, 14, 24], sam: [10, 7, 7, 9, 11, 21], ellie: [5, 3, 4, 6, 6, 13], ben: [14, 9, 12, 15, 9, 14] };   /* first reply email, WhatsApp; job sent to partner WhatsApp, email; quotes won, sent this month (the same as their Team cards) */
    Object.keys(SPEED).forEach(function (i) { var q = CS.QM && CS.QM[i]; if (q) { SPEED[i][4] = q[0]; SPEED[i][5] = q[1]; } });   /* quotes won and sent come from CS.QM, the same as every other screen */
    function pname(id) { return id === 'sam' ? (CS.bde ? CS.bde() : 'Sam') : { ben: 'Ben Lukey', tyler: 'Tyler Sampson', ellie: 'Ellie Ward', nicola: 'Nicola Dexter', jess: 'Nicola Dexter' }[id] || id; }
    function speedCard() {
      var ids = ['tyler', 'sam', 'ellie', 'ben'], best = function (k) { return Math.min.apply(null, ids.map(function (i) { return SPEED[i][k]; })); };
      var cell = function (v, k, unit) { return '<td class="r' + (v === best(k) ? ' rl-best' : '') + '">' + v + unit + '</td>'; };
      return '<section class="card rl-spd"><div class="hd"><h2>' + ic('clock') + 'Speed to lead and quotes won</h2><span class="muted">This month, from every message and quote</span></div><div class="rl-tw"><table class="rl-t"><thead><tr><th>Who</th><th class="r">First reply, email</th><th class="r">First reply, WhatsApp</th><th class="r">Job to partner, WhatsApp</th><th class="r">Job to partner, email</th><th class="r">Quote win rate</th></tr></thead><tbody>' +
        ids.map(function (i) { var s = SPEED[i], rate = Math.round(s[4] / s[5] * 100); return '<tr><td><b>' + h(pname(i)) + '</b></td>' + cell(s[0], 0, ' min') + cell(s[1], 1, ' min') + cell(s[2], 2, ' min') + cell(s[3], 3, ' min') + '<td class="r"><b>' + rate + '%</b> <small class="muted">' + s[4] + ' of ' + s[5] + '</small></td></tr>'; }).join('') +
        '</tbody></table></div><small class="muted rl-foot">Average minutes from a new enquiry landing to the first reply, and from the order to the partner having it. Quickest in each column in green.</small></section>';
    }
    function HRq() { var H = window.ECONICOLA.hr(); if (!H.req) { H.req = [{ id: 'hq1', who: 'tyler', from: '2027-01-14', to: '2027-01-15', why: 'Moving house', st: 'waiting', at: Date.now() - 3 * 3600000 }]; CS.save(); } return H; }
    function fromIso(s) { var m = /^(\d{4})-(\d\d)-(\d\d)$/.exec(s || ''); return m ? new Date(+m[1], +m[2] - 1, +m[3]) : null; }
    function wd(a, b) { var n = 0, d = new Date(a); while (d <= b) { var w = d.getDay(); if (w && w < 6) n++; d.setDate(d.getDate() + 1); } return n; }
    function rngT(a, b) { var o = { weekday: 'short', day: 'numeric', month: 'short' }; return a.getTime() === b.getTime() ? a.toLocaleDateString('en-GB', o) : a.toLocaleDateString('en-GB', o) + ' to ' + b.toLocaleDateString('en-GB', o); }
    function holLeft(who) { var H = HRq(); var bk = H.booked.filter(function (b) { return b.who === who; }).reduce(function (a, b) { return a + wd(fromIso(b.from), fromIso(b.to)); }, 0); return H.allow - (H.taken[who] || 0) - bk; }
    function holCard(asStaff) {
      var H = HRq(), w = H.req.filter(function (q) { return q.st === 'waiting' && (!asStaff || q.who === asStaff); }), d = H.req.filter(function (q) { return q.st !== 'waiting' && (!asStaff || q.who === asStaff); }).slice(-3).reverse();
      return '<section class="card rl-hol"><div class="hd"><h2>' + ic('calendar') + (asStaff ? 'My holiday' : 'Holiday requests') + '</h2>' + (asStaff ? '<span class="muted">' + holLeft(asStaff) + ' days left this year</span><button class="btn sm" data-act="rlHolAsk">' + ic('plus') + 'Ask for holiday</button>' : '<span class="muted">Approve or decline. Nicola\'s pay run follows.</span>') + '</div>' +
        (w.length ? w.map(function (q) { var a = fromIso(q.from), b = fromIso(q.to), n = wd(a, b);
          return '<div class="rl-sb"><span class="tag ' + (r.seen ? 'ok' : 'amber') + '">' + ic(r.seen ? 'eye' : 'clock') + (r.seen ? 'Seen by Ben' : 'Waiting') + '</span><span><b>' + h(pname(q.who)) + ': ' + h(rngT(a, b)) + ', ' + n + ' day' + (n === 1 ? '' : 's') + '</b><small>' + h(q.why || 'No reason given') + ' · ' + (holLeft(q.who) - n) + ' days left after this</small></span>' +
            (asStaff ? '<small class="muted">With Ben</small>' : '<span class="rl-qa"><button class="btn sm ok" data-act="rlHol" data-id="' + q.id + '" data-v="approved">' + ic('check') + 'Approve</button><button class="btn sm" data-act="rlHol" data-id="' + q.id + '" data-v="declined">' + ic('x') + 'Decline</button></span>') + '</div>';
        }).join('') : '<p class="muted">' + ic('circle-check') + (asStaff ? 'Nothing waiting on Ben.' : 'No holiday waiting for you.') + '</p>') +
        d.map(function (q) { var a = fromIso(q.from), b = fromIso(q.to); return '<div class="rl-sb"><span class="tag ' + (q.st === 'approved' ? 'ok' : 'bad') + '">' + (q.st === 'approved' ? 'Approved' : 'Declined') + '</span><span><b>' + h(pname(q.who)) + ': ' + h(rngT(a, b)) + '</b><small>' + (q.st === 'approved' ? 'Booked, on the pay run' : 'Ben said no') + '</small></span></div>'; }).join('') + '</section>';
    }
    A.rlHol = function (el) {
      var H = HRq(), q = H.req.filter(function (x) { return x.id === el.dataset.id; })[0]; if (!q || q.st !== 'waiting') return;
      q.st = el.dataset.v; q.ans = Date.now();
      if (q.st === 'approved') H.booked.push({ id: 'h' + Date.now().toString(36), who: q.who, from: q.from, to: q.to });
      CS.feed('Holiday ' + q.st + ' for ' + pname(q.who) + ', ' + rngT(fromIso(q.from), fromIso(q.to)), 'calendar'); CS.commit(); UI.render();
      toast((q.st === 'approved' ? 'Approved. ' + h(pname(q.who).split(' ')[0]) + ' has been told and it\'s on Nicola\'s pay run.' : 'Declined. ' + h(pname(q.who).split(' ')[0]) + ' has been told.'), q.st === 'approved' ? 'check' : 'x');
    };
    A.rlHolAsk = function () {
      var t = CS.dayDate(1), iso = function (d) { return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); };
      layer('Ask Ben for holiday', '<div class="nk-dates"><label>From<input type="date" id="rlHf" value="' + iso(t) + '"></label><label>To<input type="date" id="rlHt" value="' + iso(t) + '"></label><label class="nk-why">Reason (optional)<input id="rlHw" placeholder="Family wedding"></label></div><small class="muted">' + holLeft(me()) + ' days left this year. Ben gets it on his Team page and his phone.</small>',
        '<button class="btn" data-act="close">Cancel</button><button class="btn pri" data-act="rlHolGo">' + ic('send') + 'Send to Ben</button>', 'calendar');
    };
    A.rlHolGo = function () {
      var f = (document.getElementById('rlHf') || {}).value, t = (document.getElementById('rlHt') || {}).value, a = fromIso(f), b = fromIso(t);
      if (!a || !b || b < a) { toast('Pick the dates, the first day first', 'alert'); return; }
      var n = wd(a, b); if (!n) { toast('That\'s a weekend. Nothing to book.', 'alert'); return; }
      if (n > holLeft(me())) { toast('That\'s ' + n + ' days and you have ' + holLeft(me()) + ' left.', 'alert'); return; }
      HRq().req.push({ id: 'hq' + Date.now().toString(36), who: me(), from: f, to: t, why: ((document.getElementById('rlHw') || {}).value || '').trim(), st: 'waiting', at: Date.now() });
      CS.commit(); A.close(); UI.render(); toast('Sent to Ben: ' + n + ' day' + (n === 1 ? '' : 's') + '. You\'ll get his answer here.', 'send');
    };
    var team0 = UI.V.team, profit0 = UI.V.profit;
    UI.V.team = function () {
      if (me() !== 'ben') return team0.apply(this, arguments);
      return profit0.apply(this, arguments) + '<div class="rl-stack">' + speedCard() + holCard() + '</div><div class="pf-sub rl-sub">' + ic('users') + 'What each person tracks</div><div class="rl-tc">' + team0.apply(this, arguments) + '</div>';
    };
    /* Tyler's Team page: who's online, messages, his holiday */
    var cov0 = UI.V.cover;
    function tyCover(html) {   /* Tyler: no Ben's phone settings, no one else's out of office, no "You are" picker (Master Chat 7 Dec) */
      var t = document.createElement('template'); t.innerHTML = html;
      [].forEach.call(t.content.querySelectorAll('#cvRules, .cv-me'), function (e) { e.remove(); });
      [].forEach.call(t.content.querySelectorAll('[data-act="cvOut"], [data-act="cvBack"]'), function (e) { if (e.dataset.id !== 'tyler') e.remove(); });
      [].forEach.call(t.content.querySelectorAll('.cv-grid'), function (e) { e.classList.add('rl-one'); });
      return t.innerHTML;
    }
    if (cov0) UI.V.cover = function () {
      var r = me(); if (r === 'ben' || r === 'nicola') return cov0.apply(this, arguments);
      try { var cs = window.ECOCOVER.state(); if (cs && cs.me !== 'tyler') cs.me = 'tyler'; } catch (e) {}
      return '<div class="rl-two">' + (window.ECOCHAT ? window.ECOCHAT.card(true) : '') + holCard('tyler') + '</div><div class="pf-sub rl-sub">' + ic('users') + 'Team cover</div>' + tyCover(cov0.apply(this, arguments));
    };
    /* Ben: one Team section. Profit per person, speed and wins, holidays, then messages and cover (Master Chat 7 Dec) */
    var teamB = UI.V.team;
    UI.V.team = function () {
      var out = teamB.apply(this, arguments); if (me() !== 'ben' || !cov0) return out;
      return out + '<div class="pf-sub rl-sub" id="rlCover">' + ic('users') + 'Who\'s in, messages and cover</div>' + (window.ECOCHAT ? '<div class="rl-two">' + window.ECOCHAT.card(true) + '</div>' : '') + cov0.apply(this, arguments);
    };

    /* ---------- Ben's Sales: everyone's deals ---------- */
    var STG = { new: 'New', contacted: 'Contacted', quoted: 'Quoted', trial: 'First job', won: 'Account opened' }, STO = ['new', 'contacted', 'quoted', 'trial', 'won'];
    function salesBen() {
      var L = CS.S.leads.filter(function (l) { return l.stage !== 'won'; }), sort = ui.rlSort || 'value', dir = ui.rlDir || -1;
      var by = {}; L.forEach(function (l) { var o = leadOwner(l); by[o] = by[o] || { n: 0, v: 0 }; by[o].n++; by[o].v += l.value; });
      var tot = L.reduce(function (a, l) { return a + l.value; }, 0);
      L = L.slice().sort(function (a, b) {
        var x = sort === 'who' ? pname(leadOwner(a)).localeCompare(pname(leadOwner(b))) : sort === 'stage' ? STO.indexOf(a.stage) - STO.indexOf(b.stage) : sort === 'next' ? (a.next == null ? 99 : a.next) - (b.next == null ? 99 : b.next) : a.value - b.value;
        return x * dir || b.value - a.value;
      });
      var th = function (k, t, r) { return '<th class="' + (r ? 'r ' : '') + 'rl-sortable' + (sort === k ? ' on' : '') + '"><button data-act="rlSort" data-v="' + k + '">' + t + (sort === k ? (dir < 0 ? ' &#9660;' : ' &#9650;') : '') + '</button></th>'; };
      return '<section class="card rl-sales"><div class="hd"><h2>' + ic('target') + 'Everyone\'s deals</h2><span class="muted">Pipeline <b>£' + tot.toLocaleString('en-GB') + ' a month</b> across ' + L.length + ' deals</span></div>' +
        '<div class="rl-pp">' + Object.keys(by).sort(function (a, b) { return by[b].v - by[a].v; }).map(function (o) { return '<span><small>' + h(pname(o)) + '</small><b>£' + by[o].v.toLocaleString('en-GB') + '</b><small>' + by[o].n + ' deal' + (by[o].n === 1 ? '' : 's') + '</small></span>'; }).join('') + '</div>' +
        '<div class="rl-tw"><table class="rl-t"><thead><tr><th>Company</th>' + th('who', 'Who') + th('stage', 'Stage') + th('value', 'Worth a month', true) + th('next', 'Next step') + '</tr></thead><tbody>' +
        L.map(function (l) { return '<tr class="rl-click" data-act="openLead" data-id="' + l.id + '"><td><b>' + h(l.company) + '</b><small class="muted"> ' + h(l.area) + '</small></td><td>' + h(pname(leadOwner(l))) + '</td><td><span class="tag">' + h(STG[l.stage] || l.stage) + '</span></td><td class="r">£' + l.value.toLocaleString('en-GB') + '</td><td>' + (l.next != null ? h(l.next <= 0 ? (l.next < 0 ? 'Overdue: ' : 'Today: ') : CS.fmtDay(l.next) + ': ') : '') + h(l.nextWhat || '') + '</td></tr>'; }).join('') +
        '</tbody></table></div></section>';
    }
    A.rlSort = function (el) { var k = el.dataset.v; if (ui.rlSort === k) ui.rlDir = -(ui.rlDir || -1); else { ui.rlSort = k; ui.rlDir = k === 'value' ? -1 : 1; } UI.render(); };

    /* ---------- Ben's Live board: the simple numbers and the map ---------- */
    function skipsOut() {   /* everything still on hire across the network: live jobs on site plus past orders inside their hire period */
      var n = X2.onSite().length; V3.all().forEach(function (o) { if (o.src !== 'h' || o.off > 0) return; var su = CS.sup(o.sup) || {}, per = o.svc === 'skip' ? Math.min(su.hireDays || 14, 14) : o.weeks ? o.weeks * 7 : 0; if (per && o.off > -per && /^(skip|welfare|toilet|container|fencing)$/.test(o.svc)) n++; }); return n;
    }
    /* Tyler's board: his own jobs today, no money anywhere (Master Chat 7 Dec) */
    function tyBoard(out) {
      var D = window.ECOBOARD.data(), N = D.n, i = out.indexOf('<div class="eb-grid">');
      var tabs = out.indexOf('<div class="sx-tabs"') === 0 ? out.slice(0, out.indexOf('</div>') + 6) : '';
      if (i < 0) return out;
      var k = function (n, l, s, cls) { return '<div class="card eb-k' + (cls ? ' ' + cls : '') + '"><b>' + n + '</b><span>' + l + '</span>' + (s ? '<small>' + s + '</small>' : '') + '</div>'; };
      var body = out.slice(i).replace(/<small class="(ok|bad)">[^<]*<\/small>/g, '').replace('Today, across the country', 'Your jobs today').replace('Every job today', 'Your jobs today').replace('Map of today\'s jobs and skips on site', 'Map of your jobs today and your skips on site');
      return tabs + '<div class="eb-kpis rl-bk">' + k(N.all, 'Your jobs today', N.done + ' done · ' + N.way + ' on the way') + k(N.wait, 'Waiting on a partner', N.wait ? 'chase is written' : 'all confirmed', N.wait ? 'warn' : '') +
        k(N.skips, 'Your skips and units out', N.due ? N.due + ' past their hire' : 'none overdue', N.due ? 'bad' : '') + k(N.parts, 'Partners on your jobs', 'today') + '</div>' + bookedToday() + body;
    }
    /* what Tyler booked today, any day it goes out, and whether the partner has confirmed it (Jack, 8 Dec: Holly's booking shows confirmed) */
    function bookedToday() {
      var t0 = CS.dayDate(0).getTime(), L = CS.S.jobs.filter(function (j) { try { return window.ECOAUDIT.hist(j).some(function (e) { return e.what === 'Booked' && e.who === 'tyler' && e.at >= t0; }); } catch (e) { return false; } });
      if (!L.length) return '';
      return '<section class="card rl-bt" style="margin-bottom:16px"><div class="hd"><h2>' + ic('calendar') + 'Booked by you today</h2><span class="muted">' + L.length + '</span></div><div class="bd">' + L.map(function (j) {
        var c = CS.cust(j.cust), su = CS.sup(j.sup) || {}, ok = j.status !== 'booked';
        return '<div class="rowline click" data-act="openJob" data-id="' + j.id + '" role="button" tabindex="0"><div class="bd"><b>' + j.id + ', ' + h(CS.jobDesc(j)) + '</b><small>' + h(c ? c.name : '') + ' · ' + h(CS.fmtDay(j.day)) + ' · ' + h(su.name || '') + '</small></div><span class="tag ' + (ok ? 'ok' : 'amber') + '">' + ic(ok ? 'circle-check' : 'clock') + (ok ? 'Confirmed' : 'Waiting on the partner') + '</span></div>';
      }).join('') + '</div></section>';
    }
    var board0 = UI.V.board;
    UI.V.board = function () {
      var out = board0.apply(this, arguments); if (me() === 'tyler') return tyBoard(out); if (me() !== 'ben') return out;
      var D = window.ECOBOARD.data(), N = D.n, i = out.indexOf('<section class="card eb-mapc">'), j = out.indexOf('<div class="eb-side">');
      var gp = D.moves.filter(function (x) { return x.m.what === 'Delivery'; }).reduce(function (a, x) { return a + (x.j.sell - x.j.cost); }, 0);
      var k = function (n, l, s, cls) { return '<div class="card eb-k' + (cls ? ' ' + cls : '') + '"><b>' + n + '</b><span>' + l + '</span>' + (s ? '<small>' + s + '</small>' : '') + '</div>'; };
      var tabs = out.indexOf('<div class="sx-tabs"') === 0 ? out.slice(0, out.indexOf('</div>') + 6) : '';
      if (i < 0 || j < 0) return out;
      var tm = (window.ECOCOVER && window.ECOCOVER.state ? window.ECOCOVER.state().team : []) || [], tin = tm.filter(function (p) { return p.st !== 'out'; });
      return tabs + '<div class="eb-kpis rl-bk">' + k(skipsOut(), 'Skips and units out', 'on site now') + k(tin.length, 'People working today', tin.map(function (p) { return String(p.n).split(' ')[0]; }).join(', ')) + k(N.parts, 'Partners working today', 'across the country') + k(N.all, 'Live jobs today', N.done + ' done, ' + N.way + ' on the way', 'hero') + '</div>' +
        '<div class="rl-map">' + out.slice(i, j) + '</div>' + benLive(D);
    };

    /* Ben's live jobs today, in ETA order, the same list Tyler works from (Jack's walkthrough 7 Dec, B3) */
    function benLive(D) {
      var X = window.ECOV2 && window.ECOV2.x; if (!X) return '';
      var st = function (m) { return /^PM/.test(X.eta(m.j) || '') ? 12 : 8; };
      var RK = { 'On the way': 0, 'In progress': 0, 'Waiting on supplier': 1, 'Confirmed': 2, 'Complete': 3 }, rk = function (m) { var x = RK[(m.tk || [])[0]]; return x == null ? 2 : x; };   /* what is moving first, then waiting, then booked, done last */
      var L = D.moves.slice().sort(function (a, b) { return rk(a) - rk(b) || st(a) - st(b) || (a.j.id < b.j.id ? -1 : 1); }), show = L.slice(0, 12);
      return '<section class="card rl-live"><div class="hd"><h2>' + ic('truck') + 'Live jobs today <span class="muted">' + L.length + '</span></h2><button class="btn sm" data-act="jobTab" data-v="live">All ' + L.length + ' live jobs' + ic('chevron-right') + '</button></div>' +
        '<div class="rl-tw"><table class="rl-t"><thead><tr><th>ETA</th><th>Job</th><th>Customer and site</th><th>Partner</th><th>Status</th></tr></thead><tbody>' +
        show.map(function (m) { var j = m.j, c = CS.cust(j.cust) || {}, s = CS.jobSite(j) || {}, su = CS.sup(j.sup) || {}, tk = m.tk || ['', '']; var mail = su.pref === 'email' && /On the way/.test(tk[0]);
          return '<tr class="rl-click" data-act="openJob" data-id="' + j.id + '"><td><b>' + h(X.eta(j)) + '</b>' + (mail ? '<small class="muted">from their email</small>' : j.status === 'booked' ? '<small class="muted">asked for</small>' : '') + '</td><td><b>' + h(j.id) + '</b><small class="muted"> ' + h(m.m.what) + '</small></td><td>' + h(c.name) + '<small class="muted"> ' + h(s.name) + ', ' + h(s.pc) + '</small></td><td>' + h(su.name) + '</td><td><span class="tag ' + h(tk[1] || '') + '">' + h(tk[0] || 'Waiting on partner') + '</span></td></tr>'; }).join('') +
        '</tbody></table></div><p class="muted rl-foot">Partners who email "on the way" move the ETA by themselves. The ones who don\'t email, don\'t.</p></section>';
    }

    /* ---------- Ben's Quotes: analysis only. Why quotes are lost, won and lost, the top reason. No chasing, no placing orders (Jack's walkthrough 7 Dec, B5) ---------- */
    function benQuotes(out) {
      var t = document.createElement('template'); t.innerHTML = out; var R0 = t.content;
      [].forEach.call(R0.querySelectorAll('#xqBar, .kpis'), function (e) { e.remove(); });
      [].forEach.call(R0.querySelectorAll('.card'), function (c) { var h2 = c.querySelector('h2'); if (h2 && /gone quiet|Follow-ups/.test(h2.textContent)) c.remove(); });
      [].forEach.call(R0.querySelectorAll('[data-act="newQuote"], [data-act="xqAll"], [data-act="chaseQuote"], [data-act="qoFromQuote"], [data-act="sendQuote"]'), function (e) { e.remove(); });
      [].forEach.call(R0.querySelectorAll('table'), function (tb) {
        var hs = [].slice.call(tb.querySelectorAll('thead th')), drop = []; hs.forEach(function (th, i) { if (/^(Age|Next chase)$/.test(th.textContent.trim()) || (i === hs.length - 1 && !th.textContent.trim())) drop.push(i); });
        tb.querySelectorAll('tr').forEach(function (tr) { var cs = [].slice.call(tr.children); drop.slice().reverse().forEach(function (i) { if (cs[i]) cs[i].remove(); }); });
      });
      var qs = CS.S.quotes, lost = qs.filter(function (q) { return q.status === 'lost'; }), qm = CS.quoteMonth(), why = {};
      lost.forEach(function (q) { var k2 = String(q.lostWhy || 'No reason given').split(',')[0].trim(); why[k2] = (why[k2] || 0) + 1; });
      var W = Object.keys(why).sort(function (a, b) { return why[b] - why[a]; }), tot = lost.length || 1;
      var head = '<div class="grid g4 kpis" style="margin-bottom:16px"><div class="card kpi"><small>Sent this month</small><b>' + qm.sent + '</b><span class="d">' + qm.open + ' still open</span></div><div class="card kpi"><small>Won</small><b>' + qm.won + '</b><span class="d up">' + qm.rate + '% win rate</span></div><div class="card kpi"><small>Lost</small><b>' + qm.lost + '</b><span class="d">' + (qm.sent ? Math.round(qm.lost / qm.sent * 100) : 0) + '% of sent</span></div><div class="card kpi"><small>Top reason lost</small><b style="font-size:20px">' + h(W[0] || 'None yet') + '</b><span class="d">' + (W[0] ? Math.round(why[W[0]] / tot * 100) + '% of lost quotes lately' : '') + '</span></div></div>' +
        (W.length ? '<section class="card rl-why"><div class="hd"><h2>' + ic('target') + 'Why quotes are lost</h2><span class="muted">The reasons given on the latest ' + lost.length + ' lost</span></div><div class="bd">' + W.map(function (k2) { return '<div class="hbar" style="grid-template-columns:170px minmax(0,1fr) 70px"><span>' + h(k2) + '</span><span class="tr"><i style="width:' + Math.round(why[k2] / tot * 100) + '%"></i></span><span class="v">' + why[k2] + ' · ' + Math.round(why[k2] / tot * 100) + '%</span></div>'; }).join('') + '</div></section>' : '');
      return '<div class="rl-ibar"><small class="muted">' + ic('trending-up') + 'How quoting is going: what is won, what is lost and why. The team chases and books from their own logins.</small></div>' + head + t.innerHTML;
    }
    var qv0 = UI.V.quotes;
    UI.V.quotes = function () { var out = qv0.apply(this, arguments); return me() === 'ben' ? benQuotes(out) : out; };
    var oq0 = A.openQuote;
    if (oq0) A.openQuote = function () { var out = oq0.apply(this, arguments); if (me() === 'ben') [].forEach.call(document.querySelectorAll('#layer [data-act="qoFromQuote"], #layer [data-act="chaseQuote"], #layer [data-act="sendQuote"], #layer [data-act="quoteWon"], #layer [data-act="quoteLost"]'), function (e) { e.remove(); }); return out; };

    /* ---------- drill downs: where the profit comes from ---------- */
    var DD = [['cust', 'Customer'], ['sup', 'Partner'], ['svc', 'Service'], ['size', 'Skip size']];
    function drill() {
      var k = ui.rlDD || 'cust', days = ui.rlDDd || 30, rows = {};
      V3.all().forEach(function (o) {
        if (o.off > 0 || o.off <= -days) return;
        var key = k === 'cust' ? o.cust : k === 'sup' ? o.sup : k === 'svc' ? (o.svc === 'skip' && o.size >= 20 ? 'roro' : o.svc) : (o.svc === 'skip' ? o.size : null);
        if (key == null) return; var r = rows[key] = rows[key] || { k: key, n: 0, rev: 0, gp: 0 }; r.n++; r.rev += o.sell; r.gp += o.sell - o.cost;
      });
      var L = Object.keys(rows).map(function (x) { return rows[x]; }).sort(function (a, b) { return b.gp - a.gp; }), mx = Math.max.apply(null, L.map(function (r) { return r.gp; }).concat([1])), tot = L.reduce(function (a, r) { return a + r.gp; }, 0);
      var nm = function (r) { return k === 'cust' ? (CS.cust(r.k) || {}).name : k === 'sup' ? (CS.sup(r.k) || {}).name : k === 'svc' ? (r.k === 'roro' ? 'RoRo' : (CS.svc(r.k) || {}).name || r.k) : r.k + ' yard'; };
      var act = function (r) { return k === 'cust' ? ' data-act="openCust" data-id="' + r.k + '"' : k === 'sup' ? ' data-act="openSup" data-id="' + r.k + '"' : ' data-act="rlDDOpen" data-k="' + k + '" data-id="' + r.k + '"'; };
      return '<section class="card rl-dd" id="rlDD"><div class="hd"><h2>' + ic('trending-up') + 'Where the profit comes from</h2><div class="seg">' + [[7, '7 days'], [30, '30 days'], [90, '90 days']].map(function (x) { return '<button data-act="rlDDd" data-v="' + x[0] + '" class="' + (days === x[0] ? 'on' : '') + '">' + x[1] + '</button>'; }).join('') + '</div></div>' +
        '<div class="rl-ddt"><div class="seg">' + DD.map(function (x) { return '<button data-act="rlDD" data-v="' + x[0] + '" class="' + (k === x[0] ? 'on' : '') + '">By ' + x[1].toLowerCase() + '</button>'; }).join('') + '</div><small class="muted">Gross profit, last ' + days + ' days, biggest first</small></div>' +
        '<div class="rl-tw"><table class="rl-t"><thead><tr><th>' + DD.filter(function (x) { return x[0] === k; })[0][1] + '</th><th class="r">Orders</th><th class="r">Revenue</th><th class="r">Gross profit</th><th class="r">GP %</th><th class="rl-barh">Share of profit</th></tr></thead><tbody>' +
        L.slice(0, 12).map(function (r) { var a = act(r); return '<tr' + (a ? ' class="rl-click"' + a : '') + '><td><b>' + h(nm(r)) + '</b></td><td class="r">' + r.n.toLocaleString('en-GB') + '</td><td class="r">£' + Math.round(r.rev).toLocaleString('en-GB') + '</td><td class="r"><b>£' + Math.round(r.gp).toLocaleString('en-GB') + '</b></td><td class="r">' + (r.rev ? Math.round(r.gp / r.rev * 100) : 0) + '%</td><td><span class="rl-bar"><i style="width:' + Math.max(2, Math.round(r.gp / mx * 100)) + '%"></i></span><small>' + (tot ? Math.round(r.gp / tot * 100) : 0) + '%</small></td></tr>'; }).join('') +
        '</tbody></table></div>' + (L.length > 12 ? '<small class="muted rl-foot">And ' + (L.length - 12) + ' more.</small>' : '') + '</section>';
    }
    A.rlDD = function (el) { ui.rlDD = el.dataset.v; UI.render(); };
    A.rlDDOpen = function (el) {
      var k = el.dataset.k, id = el.dataset.id, days = ui.rlDDd || 30, by = { c: {}, s: {} }, T = { n: 0, rev: 0, gp: 0 };
      V3.all().forEach(function (o) {
        if (o.off > 0 || o.off <= -days) return;
        var key = k === 'svc' ? (o.svc === 'skip' && o.size >= 20 ? 'roro' : o.svc) : (o.svc === 'skip' ? String(o.size) : null);
        if (key !== String(id)) return;
        T.n++; T.rev += o.sell; T.gp += o.sell - o.cost;
        [['c', o.cust], ['s', o.sup]].forEach(function (x) { var r = by[x[0]][x[1]] = by[x[0]][x[1]] || { k: x[1], n: 0, rev: 0, gp: 0 }; r.n++; r.rev += o.sell; r.gp += o.sell - o.cost; });
      });
      var nm = k === 'svc' ? (id === 'roro' ? 'RoRo' : (CS.svc(id) || {}).name || id) : id + ' yard skips';
      var gbp = function (v) { return '£' + Math.round(v).toLocaleString('en-GB'); };
      var tbl = function (o, kind) {
        var L = Object.keys(o).map(function (x) { return o[x]; }).sort(function (a, b) { return b.gp - a.gp; }).slice(0, 6);
        return '<table class="rl-t"><thead><tr><th>' + (kind === 'c' ? 'Customer' : 'Partner') + '</th><th class="r">Orders</th><th class="r">Revenue</th><th class="r">Gross profit</th></tr></thead><tbody>' +
          L.map(function (r) { var nm2 = kind === 'c' ? (CS.cust(r.k) || {}).name : (CS.sup(r.k) || {}).name; return '<tr class="rl-click" data-act="' + (kind === 'c' ? 'openCust' : 'openSup') + '" data-id="' + h(r.k) + '"><td><b>' + h(nm2 || r.k) + '</b></td><td class="r">' + r.n + '</td><td class="r">' + gbp(r.rev) + '</td><td class="r"><b>' + gbp(r.gp) + '</b></td></tr>'; }).join('') + '</tbody></table>';
      };
      document.getElementById('layer').innerHTML = '<div class="scrim" data-act="close"></div><div class="modal wide" role="dialog" aria-label="' + h(nm) + '"><div class="mhd"><h2>' + ic('trending-up') + h(nm) + ', last ' + days + ' days</h2><button class="iconbtn" data-act="close" aria-label="Close">' + ic('x') + '</button></div><div class="mbd">' +
        '<div class="grid g3 kpis" style="margin-bottom:14px"><div class="card kpi"><small>Orders</small><b>' + T.n.toLocaleString('en-GB') + '</b></div><div class="card kpi"><small>Revenue</small><b>' + gbp(T.rev) + '</b></div><div class="card kpi"><small>Gross profit</small><b>' + gbp(T.gp) + '</b><span class="d">' + (T.rev ? Math.round(T.gp / T.rev * 100) : 0) + '% GP</span></div></div>' +
        '<h3 style="margin:6px 0 8px;font-size:14px">Who buys it</h3><div class="rl-tw">' + tbl(by.c, 'c') + '</div>' +
        '<h3 style="margin:16px 0 8px;font-size:14px">Who does the work</h3><div class="rl-tw">' + tbl(by.s, 's') + '</div></div></div>';
    };
    A.rlDDd = function (el) { ui.rlDDd = +el.dataset.v; UI.render(); };
    var tr0 = UI.V.trends;
    if (tr0) UI.V.trends = function () { return drill() + tr0.apply(this, arguments); };

    /* Tyler's start-up lines: his own work only, no money or business totals (Jack's run-through 7 Dec). Same counts as his Home. */
    function tyBoot() {
      var th = CS.S.threads.filter(tyThread), need = th.filter(function (t) { return CS.needsYou(t); }).length;
      var qs = CS.S.quotes.filter(function (q) { return q.status === 'sent' && quoteMine(q); }).length;
      var mv = myMoves(), done = mv.filter(function (m) { return X2.track(m.j, 0, m.what)[2] >= 3; }).length, qn = quiet(myCust()).length;
      return [['inbox', need ? '<b>' + need + '</b> ' + (need === 1 ? 'message needs' : 'messages need') + ' you. Every reply is already written.' : 'Nothing in the inbox needs you.'],
        ['truck', '<b>' + mv.length + '</b> of your ' + (mv.length === 1 ? 'job' : 'jobs') + ' moving today, <b>' + done + '</b> done so far.'],
        ['file-text', qs ? '<b>' + qs + '</b> ' + (qs === 1 ? 'quote' : 'quotes') + ' waiting for a yes.' : 'No quotes waiting on a reply.'],
        ['moon', qn ? '<b>' + qn + '</b> of your customers ' + (qn === 1 ? 'has' : 'have') + ' gone quiet, no order in over 30 days.' : 'All your customers have ordered in the last 30 days.']];
    }
    if (me() === 'tyler') { hollyIn(); seedJobs(); }
    var setTy = window.ECOSTAFF.set; window.ECOSTAFF.set = function (id) { var out = setTy.apply(this, arguments); if (id === 'tyler') { hollyIn(); UI.render(); } return out; };
    function inboxKeep(t) { var r = me(), f = r === 'tyler' ? tyThread : r === 'nicola' ? nkThread : ui.benAll ? null : benThread; return !f || f(t); }
    window.ECOROLES = { inboxKeep: inboxKeep, tyBoot: tyBoot, me: me, myCust: myCust, jobMine: jobMine, tyThread: tyThread, allowed: allowed, quiet: quiet, quietCard: quietCard, reportsCard: reportsCard, leadOwner: leadOwner, custOf: custOf, salesBen: salesBen, menu: menu, drill: drill, speedCard: speedCard, holCard: holCard };
    menu(); UI.render();
  }
  start(0);
})();
