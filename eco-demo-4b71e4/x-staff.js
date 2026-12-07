/* Staff logins, the week planner and the full order history (Jack, 1 Dec).
   - Sign in as Ben (b.lukey, 1234) or Tyler (t.sampson, 2468), or switch from the name at the bottom of the menu. Tyler sees his
     work and the team's, never the MD-only money pages (Money, Bill check, Trends, Team, Profit per person) or the margin totals.
   - Week planner (a tab on Orders): every job as a card by day, or by time slot on one day. Drag a card to move it: a confirm
     says who will be told, then Moved, with Undo for a few seconds. Past or delivered jobs are locked and need Ben's override.
   - Every booking, move, price change and cancellation is kept: who, when, from what to what, and where it came from (phone,
     email, WhatsApp, portal), with the call recording linked for phone bookings. Each order shows its history.
   - Ask Eco-Cycle "who booked ECO-29061 and who moved it?" and it answers from that history.
   Sample data. Nobody is really told and no call is really recorded in the demo. */
(function () {
  function start(tries) {
    var UI = window.ECOUI, CS = window.CS, V2 = window.ECOV2;
    if (!(UI && UI.V && UI.A && UI.VIEWS && CS && CS.S && V2 && V2.x && window.ECOPROFIT && window.ECOQ && window.ECONAV)) { if ((tries || 0) < 160) setTimeout(function () { start((tries || 0) + 1); }, 50); return; }
    var A = UI.A, ui = UI.ui, X2 = V2.x, ic = window.ic || function () { return ''; };
    function h(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
    function money(n) { return '£' + Math.round(n).toLocaleString('en-GB'); }
    function toast(t, i, act) { var b = document.getElementById('toasts'); if (!b) return null; var el = document.createElement('div'); el.className = 'toast'; el.innerHTML = ic(i || 'circle-check') + '<span>' + t + '</span>' + (act ? '<button class="tlink" data-act="' + act[0] + '">' + act[1] + '</button>' : ''); b.appendChild(el); setTimeout(function () { el.remove(); }, act ? 9000 : 4000); return el; }
    function dLabel(off) { return CS.dayDate(off).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' }); }
    function tm(t) { var d = new Date(t); return ('0' + d.getHours()).slice(-2) + ':' + ('0' + d.getMinutes()).slice(-2); }

    /* ---------- who is signed in ---------- */
    var STAFF = { ben: { n: 'Ben Lukey', r: 'Managing Director', c: '#E5007E', ini: 'BL' }, tyler: { n: 'Tyler Sampson', r: 'Account manager', c: '#009EE2', ini: 'TS' }, nicola: { n: 'Nicola Dexter', r: 'Finance', c: '#2563EB', ini: 'ND' } };
    var HIDE = { ben: [], tyler: ['money', 'bills', 'trends', 'team', 'profit'], nicola: ['sales', 'team', 'profit', 'trends'] }, ALLH = ['money', 'bills', 'trends', 'team', 'profit', 'sales'];
    function hid(id) { return HIDE[id] || HIDE.tyler; }
    var MDONLY = ['money', 'bills', 'trends', 'team', 'profit'];
    function as() { try { var q = new URLSearchParams(location.search).get('as'); if (q && STAFF[q]) sessionStorage.setItem('eco-as', q); var v = sessionStorage.getItem('eco-as'); return STAFF[v] ? v : 'ben'; } catch (e) { return 'ben'; } }
    function apply() {
      var me = as(), p = STAFF[me];
      document.body.classList.toggle('as-staff', me === 'tyler'); document.body.classList.toggle('as-fin', me === 'nicola');
      UI.VIEWS.forEach(function (v) { if (ALLH.indexOf(v.k) >= 0) v.hide = hid(me).indexOf(v.k) >= 0; });
      var box = document.querySelector('.side .me');
      if (box) {
        var av = box.querySelector('.av'), who = box.querySelector('.who'); if (av) { av.textContent = p.ini; av.style.setProperty('--c', p.c); } if (who) who.innerHTML = '<b>' + h(p.n) + '</b><small>' + h(p.r) + '</small>';
        if (who) { who.setAttribute('data-act', 'stSwitch'); who.setAttribute('role', 'button'); who.setAttribute('tabindex', '0'); who.title = 'Switch who is signed in'; who.style.cursor = 'pointer'; }
      }
      var top = document.querySelector('header.top'), chip = document.getElementById('stChip');
      if (true) { if (!chip && top) { chip = document.createElement('button'); chip.id = 'stChip'; chip.className = 'st-chip'; chip.setAttribute('data-act', 'stSwitch'); top.insertBefore(chip, top.querySelector('.demo-badge') || null); } if (chip) chip.innerHTML = ic('user') + '<span class="st-l">Signed in as </span>' + h(p.n.split(' ')[0]) + '<span class="st-l"> · ' + (me === 'nicola' ? 'finance' : me === 'ben' ? 'MD' : 'staff') + ' view</span><b>Switch</b>'; }
    }
    /* every menu group starts folded when someone signs in or switches. They open what they need (run-through 7 Dec, item 34) */
    function shut() { var m = CS.S.settings.navShut = {}; UI.VIEWS.forEach(function (v) { if (v.g) m[v.g] = true; }); ui.navSeen = ui.view; CS.save(); }   /* navSeen: the page open now does not unfold its group again */
    window.ECOSTAFF = {
      as: as, shut: shut, first: function () { return STAFF[as()].n.split(' ')[0]; }, name: function () { return STAFF[as()].n; },
      set: function (id, quiet) { try { sessionStorage.setItem('eco-as', id); } catch (e) {} if (hid(id).indexOf(ui.view) >= 0) ui.view = 'home'; apply(); UI.render(); if (!quiet) toast(id === 'ben' ? 'Signed in as Ben. Everything, including the money pages.' : id === 'nicola' ? 'Signed in as Nicola, finance. The money, chases, bills and the close. No sales pipeline or commission.' : 'Signed in as Tyler, account manager. His customers first, the team\'s under All. No MD-only money.', 'user'); }
    };
    A.stSwitch = function () {
      var cur = as();
      document.getElementById('layer').innerHTML = '<div class="scrim" data-act="close"></div><div class="modal" role="dialog" aria-label="Switch who is signed in"><div class="mhd"><h2>' + ic('users') + 'Switch who is signed in</h2><button class="iconbtn" data-act="close" aria-label="Close">' + ic('x') + '</button></div><div class="mbd st-pick">' +
        [['ben', 'Everything: the control room, money and the team'], ['tyler', 'His customers and orders, the team\'s under All. No MD money'], ['nicola', 'Finance: money in, chases, bills, credit, VAT and the close']].map(function (x) { var p = STAFF[x[0]]; return '<button class="st-opt' + (x[0] === cur ? ' on' : '') + '" data-act="stPick" data-v="' + x[0] + '"><span class="av" style="--c:' + p.c + '">' + p.ini + '</span><span><b>' + h(p.n) + '</b><small>' + h(p.r) + ' · ' + h(x[1]) + '</small></span></button>'; }).join('') + '</div></div>';
    };
    /* switching asks for that person's PIN, the same as signing in (Master Chat 7 Dec) */
    var PINS = { ben: '1234', tyler: '2468', nicola: '1357' };
    function goAs(id) { try { A.close(); } catch (e) {} shut(); window.ECOSTAFF.set(id); A.go({ dataset: { v: 'home' } }); }
    A.stPick = function (el) {
      var id = el.dataset.v; if (id === as()) { try { A.close(); } catch (e) {} return; }
      var p = STAFF[id], first = p.n.split(' ')[0];
      document.getElementById('layer').innerHTML = '<div class="scrim" data-act="close"></div><div class="modal st-pinm" role="dialog" aria-label="' + h(first) + '\'s PIN"><div class="mhd"><h2>' + ic('lock') + 'Sign in as ' + h(first) + '</h2><button class="iconbtn" data-act="close" aria-label="Close">' + ic('x') + '</button></div><div class="mbd">' +
        '<p class="st-pinwho"><span class="av" style="--c:' + p.c + '">' + p.ini + '</span><span><b>' + h(p.n) + '</b><small>' + h(p.r) + '</small></span></p>' +
        '<label class="st-pinl"><span>' + h(first) + '\'s 4 digit PIN</span><input id="stPin" type="password" inputmode="numeric" maxlength="4" autocomplete="off" data-v="' + id + '"></label><div class="st-err" id="stErr" role="alert"></div></div>' +
        '<div class="mft"><button class="btn" data-act="stSwitch">Back</button><button class="btn pri" data-act="stPinGo" data-v="' + id + '">' + ic('lock') + 'Sign in</button></div></div>';
      var inp = document.getElementById('stPin'); if (inp) { inp.focus(); inp.addEventListener('input', function () { inp.value = inp.value.replace(/\D/g, ''); if (inp.value.length === 4) A.stPinGo({ dataset: { v: id } }); }); inp.addEventListener('keydown', function (e) { if (e.key === 'Enter') A.stPinGo({ dataset: { v: id } }); }); }
    };
    A.stPinGo = function (el) {
      var id = el.dataset.v, inp = document.getElementById('stPin'), err = document.getElementById('stErr'); if (!inp) return;
      if (inp.value.length < 4) { if (err) err.textContent = 'Enter the 4 digit PIN.'; inp.focus(); return; }
      if (inp.value !== PINS[id]) { if (err) err.textContent = 'That PIN is not right. Try again.'; inp.value = ''; inp.focus(); return; }
      goAs(id);
    };
    if (window.MutationObserver) new MutationObserver(function () { var me = as(); if (hid(me).indexOf(ui.view) >= 0) { ui.view = 'home'; UI.render(); } }).observe(document.getElementById('view'), { childList: true });
    apply();
    var ar = window.ECONAV.arrange; window.ECONAV.arrange = function () { ar.apply(this, arguments); apply(); };

    /* ---------- the history of every order ---------- */
    var NAMES = { ben: 'Ben', tyler: 'Tyler', sam: 'Sam', ellie: 'Ellie', jess: 'Nicola', nicola: 'Nicola' };
    var SRC = { phone: ['Phone call', 'phone'], email: ['Email', 'mail'], wa: ['WhatsApp', 'whatsapp'], portal: ['Customer portal', 'user'], planner: ['Week planner', 'calendar'], order: ['New order', 'plus'] };
    function at(off, hh, mm) { var d = CS.dayDate(off); d.setHours(hh, mm, 0, 0); return d.getTime(); }
    function hist(j) {
      var A2 = CS.S.audit = CS.S.audit || {};
      if (A2[j.id]) return A2[j.id];
      var k = X2.hash ? X2.hash(j.id) : 7, by = window.ECOPROFIT.bookedBy({ id: j.id, cust: j.cust }), src = ['phone', 'phone', 'wa', 'email', 'wa', 'portal', 'phone'][k % 7];
      var bookOff = Math.min(j.day, 0) - 1 - (k % 3), hh = 8 + (k % 5), mm = (k * 7) % 60, L = [];
      if (j.id === 'ECO-29061') {
        L.push({ at: at(-1, 9, 16), who: 'tyler', what: 'Booked', to: dLabel(0) + ', 7 to 8:30', src: 'phone', call: { at: at(-1, 9, 14), len: '3m 20s', said: ['Craig: Morning Tyler. I need a 12 yarder at Callands phase 2, tomorrow first thing, Tuesday, the groundworkers start at eight.', 'Tyler: No problem. Tuesday, 7 to half 8, on the hardstanding by the cabin.', 'Craig: Spot on. Tuesday, not Wednesday, we\'re pouring on Wednesday.'] } });
        L.push({ at: at(-1, 9, 41), who: 'sys', what: 'Partner confirmed', note: 'Mersey Valley Skips: yes for ' + dLabel(0) + ', 7 to 8:30', src: 'wa' });
        L.push({ at: at(-1, 11, 2), who: 'ellie', what: 'Moved', from: dLabel(0), to: dLabel(1), src: 'planner', note: 'Mersey Valley\'s message at 10:58 asked to move ECO-29055 at Birkdale' });
      } else {
        var bk = { at: at(bookOff, hh, mm), who: by, what: 'Booked', to: dLabel(j.day) + (X2.eta(j) ? ', ' + X2.eta(j) : ''), src: src };
        if (src === 'phone') bk.call = { at: bk.at - 120000, len: (2 + k % 4) + 'm ' + ((k * 13) % 60) + 's', said: [] };
        L.push(bk);
        if (j.status !== 'booked') L.push({ at: bk.at + 1500000, who: 'sys', what: 'Partner confirmed', note: CS.sup(j.sup).name, src: 'wa' });
        if (k % 5 === 0) L.push({ at: bk.at + 3600000, who: 'sam', what: 'Price changed', from: money(j.sell - 15), to: money(j.sell), note: 'Permit added for the road', src: 'order' });
      }
      A2[j.id] = L; return L;
    }
    function log(j, e) { var L = hist(j); e.at = e.at || Date.now(); e.who = e.who || as(); L.push(e); CS.save(); }
    function whoN(w) { return w === 'sys' ? 'System' : NAMES[w] || w; }
    function line(e) {
      var s = SRC[e.src] || ['', 'pencil'];
      var t = e.what === 'Booked' ? whoN(e.who) + ' booked it for ' + e.to : e.what === 'Moved' ? whoN(e.who) + ' moved it from ' + e.from + ' to ' + e.to : e.what === 'Price changed' ? whoN(e.who) + ' changed the price from ' + e.from + ' to ' + e.to : e.what === 'Cancelled' ? whoN(e.who) + ' cancelled it' : e.what === 'Override' ? 'Ben overrode the lock' : whoN(e.who) === 'System' ? e.what : whoN(e.who) + ': ' + e.what;
      return { t: t, s: s };
    }
    function histHtml(j) {
      return '<div class="sec ah"><h3>' + ic('list') + 'Everything that happened to this order</h3>' + hist(j).slice().sort(function (a, b) { return a.at - b.at; }).map(function (e, i) {
        var l = line(e);
        return '<div class="ah-r' + (e.what === 'Moved' ? ' mv' : '') + '"><span class="ah-i">' + ic(l.s[1]) + '</span><span class="ah-b"><b>' + h(l.t) + '</b><small>' + h(dLabel(Math.round((new Date(e.at).setHours(0, 0, 0, 0) - CS.dayDate(0)) / 86400000))) + ', ' + tm(e.at) + (l.s[0] ? ' · from ' + h(l.s[0].toLowerCase()) : '') + (e.note ? ' · ' + h(e.note) : '') + '</small>' +
          (e.call ? '<button class="ah-call" data-act="ahCall" data-j="' + h(j.id) + '" data-i="' + i + '">' + ic('play') + 'Call ' + tm(e.call.at) + ', ' + e.call.len + '</button>' + (e.call.said.length ? '<span class="ah-said" id="ahSaid' + i + '" hidden>' + e.call.said.map(h).join('<br>') + '</span>' : '') : '') + '</span></div>';
      }).join('') + '<small class="muted">Kept for every order: who, when, from what to what, and where it came from.</small></div>';
    }
    var oj = A.openJob;
    A.openJob = function (el) {
      oj.apply(this, arguments);
      var j = CS.job(el.dataset.id), d = document.querySelector('#layer .drawer .dbd'); if (!j || !d || d.querySelector('.ah')) return;
      d.insertAdjacentHTML('beforeend', histHtml(j));
    };
    A.ahCall = function (el) {
      var b = el, i = el.dataset.i, s = document.getElementById('ahSaid' + i);
      if (s) s.hidden = false;
      b.classList.add('playing'); b.innerHTML = ic('pause') + 'Playing the recording';
      setTimeout(function () { if (b.isConnected) { b.classList.remove('playing'); b.innerHTML = ic('play') + 'Played. Transcript below'; } }, 3500);
    };

    /* bookings made in the demo go in the history too */
    var place = A.ordPlace;
    A.ordPlace = function () { var n0 = CS.S.jobs.length, out = place.apply(this, arguments); CS.S.jobs.slice(n0).forEach(function (j) { hist(j).length = 0; log(j, { what: 'Booked', to: dLabel(j.day) + (j.eta ? ', ' + j.eta : ''), src: 'order' }); }); return out; };
    var appr = CS.approve;
    CS.approve = function (tid) { var n0 = CS.S.jobs.length, t = CS.thread(tid), out = appr.apply(this, arguments); CS.S.jobs.slice(n0).forEach(function (j) { hist(j).length = 0; log(j, { what: 'Booked', to: dLabel(j.day), src: t && t.ch === 'email' ? 'email' : t && t.ch === 'portal' ? 'portal' : 'wa' }); }); return out; };
    if (A.xcGo) { var xc = A.xcGo; A.xcGo = function (el) { var id = el && el.dataset && el.dataset.id, j = id && CS.job(id); var out = xc.apply(this, arguments); if (j) log(j, { what: 'Cancelled', src: 'order' }); return out; }; }

    /* ---------- the assistant answers from the history ---------- */
    var ans = window.ECOQ.answer;
    window.ECOQ.answer = function (q) {
      var lo = String(q).toLowerCase(), m = /(eco-?)?(\d{5})/i.exec(q);
      if (m && /who|booked|moved|changed|cancel|history|what happened/.test(lo)) {
        var j = CS.job('ECO-' + m[2]); if (!j) return { t: 'There\'s no order ECO-' + m[2] + '.', rows: [], act: null };
        var L = hist(j).slice().sort(function (a, b) { return a.at - b.at; }), bk = L.filter(function (e) { return e.what === 'Booked'; })[0], mv = L.filter(function (e) { return e.what === 'Moved'; });
        var t = bk ? whoN(bk.who) + ' booked ' + j.id + ' on ' + dLabel(Math.round((new Date(bk.at).setHours(0, 0, 0, 0) - CS.dayDate(0)) / 86400000)) + ' at ' + tm(bk.at) + ' from ' + (SRC[bk.src] || ['a message'])[0].toLowerCase() + (bk.call ? ' (recording linked)' : '') + ' for ' + bk.to + '.' : 'No booking record for ' + j.id + '.';
        if (mv.length) mv.forEach(function (e) { t += ' ' + whoN(e.who) + ' moved it to ' + e.to + ' at ' + tm(e.at) + '.'; }); else t += ' Nobody has moved it.';
        if (j.id === 'ECO-29061') t += ' In the call Craig asked for Tuesday, not Wednesday: they pour on Wednesday. Mersey Valley\'s message at 10:58 was about ECO-29055 at Birkdale, so this one looks moved by mistake.';
        return { t: t, rows: L.map(function (e) { var l = line(e); return [l.t, tm(e.at) + (l.s[0] ? ', ' + l.s[0] : ''), '']; }), act: ['job', j.id, 'Open ' + j.id] };
      }
      return ans.apply(this, arguments);
    };
    var aa = A.askAct; A.askAct = function (el) { if (el.dataset.k === 'job') { A.close(); A.openJob({ dataset: { id: el.dataset.v } }); return; } return aa.apply(this, arguments); };

    /* ---------- the week planner ---------- */
    (function () {
      var L = UI.VIEWS; if (L.some(function (x) { return x.k === 'plan'; })) return;
      L.push({ k: 'plan', g: 'Work', n: 'Week planner', ic: 'calendar', sub: 'Every job by day. Drag one to move it, the partner and the customer are told', hide: true });
      window.ECONAV.alias.plan = 'orders';
    })();
    var WIN = ['7 to 8:30', '8 to 10', '10 to 12', '12 to 2', '1 to 3', '2 to 4', '3 to 5'];
    function week() { var dow = (CS.dayDate(0).getDay() + 6) % 7, o = []; for (var i = 0; i < 6; i++) o.push(i - dow); return o; }
    function locked(m) { var j = m.j; if (m.d < 0) return 'It was on ' + dLabel(m.d) + ', already past'; if (m.what === 'Delivery' && /onhire|done|collection|exchange/.test(j.status)) return 'It has been delivered'; if (m.d === 0 && X2.track(j, 0, m.what)[2] >= 2) return 'The lorry is already on its way'; return ''; }
    function card(m) {
      var j = m.j, c = CS.cust(j.cust), su = CS.sup(j.sup), lk = locked(m), tk = X2.track(j, m.d, m.what), mv = hist(j).some(function (e) { return e.what === 'Moved'; });
      return '<div class="wp-c' + (lk ? ' lk' : '') + (j.id === 'ECO-29061' ? ' flag' : '') + '" draggable="true" data-job="' + h(j.id) + '" data-what="' + h(m.what) + '" data-d="' + m.d + '" tabindex="0">' +
        '<b>' + (lk ? ic('lock') : '') + h(j.id) + '<span class="tag ' + tk[1] + '">' + h(tk[0]) + '</span></b><span>' + h(m.what === 'Delivery' ? CS.jobDesc(j) : m.what + ', ' + CS.jobDesc(j)) + '</span>' +
        '<small>' + h(c.name) + ' · ' + h(CS.jobSite(j).pc) + '</small><small>' + h(su.name) + ' · ' + h(X2.eta(j)) + (mv ? ' · moved' : '') + '</small></div>';
    }
    UI.V.plan = function () {
      var mode = ui.wpMode || 'week', d0 = ui.wpDay == null ? 0 : ui.wpDay;
      var head = '<div class="wp-hd"><div class="seg">' + [['week', 'Week'], ['day', 'Day']].map(function (x) { return '<button class="' + (mode === x[0] ? 'on' : '') + '" data-act="wpMode" data-v="' + x[0] + '">' + x[1] + '</button>'; }).join('') + '</div>' +
        (mode === 'day' ? '<div class="seg">' + week().map(function (o) { return '<button class="' + (o === d0 ? 'on' : '') + '" data-act="wpDay" data-v="' + o + '">' + h(dLabel(o)) + '</button>'; }).join('') + '</div>' : '') +
        '<small class="muted">Drag a job to another ' + (mode === 'week' ? 'day' : 'time') + '. The partner and the customer are told. Past and delivered jobs are locked.</small></div>';
      if (mode === 'week') {
        return head + '<div class="wp-week">' + week().map(function (o) {
          var ms = X2.movesOn(o);
          var past = o < 0 ? window.ECOV3.all().filter(function (x) { return x.off === o && x.src === 'h'; }) : [], n = ms.length + past.length;
          return '<div class="wp-col' + (o === 0 ? ' today' : '') + (o < 0 ? ' past' : '') + '" data-drop="' + o + '"><div class="wp-ch"><b>' + h(dLabel(o)) + '</b><small>' + n + ' job' + (n === 1 ? '' : 's') + '</small></div>' + ms.map(function (m) { return card({ j: m.j, what: m.what, d: o }); }).join('') +
            past.slice(0, 6).map(function (x) { var c = CS.cust(x.cust) || {}; return '<div class="wp-c lk done">' + '<b>' + ic('lock') + h(x.id) + '<span class="tag ok">Done</span></b><span>' + h(CS.jobDesc(x)) + '</span><small>' + h(c.name || '') + ' · ' + h(CS.sup(x.sup).name) + '</small></div>'; }).join('') + (past.length > 6 ? '<small class="wp-more">and ' + (past.length - 6) + ' more done</small>' : '') + '</div>';
        }).join('') + '</div>';
      }
      var ms = X2.movesOn(d0);
      return head + '<div class="wp-day">' + WIN.map(function (w) {
        var here = ms.filter(function (m) { return X2.eta(m.j) === w; });
        return '<div class="wp-row" data-drop="' + d0 + '" data-win="' + h(w) + '"><div class="wp-rh">' + h(w) + '</div><div class="wp-rc">' + here.map(function (m) { return card({ j: m.j, what: m.what, d: d0 }); }).join('') + '</div></div>';
      }).join('') + (ms.filter(function (m) { return WIN.indexOf(X2.eta(m.j)) < 0; }).length ? '<div class="wp-row" data-drop="' + d0 + '"><div class="wp-rh">Any time</div><div class="wp-rc">' + ms.filter(function (m) { return WIN.indexOf(X2.eta(m.j)) < 0; }).map(function (m) { return card({ j: m.j, what: m.what, d: d0 }); }).join('') + '</div></div>' : '') + '</div>';
    };
    A.wpMode = function (el) { ui.wpMode = el.dataset.v; UI.render(); };
    A.wpDay = function (el) { ui.wpDay = +el.dataset.v; UI.render(); };

    /* moving a job: confirm, move, tell both, undo */
    var drag = null, last = null;
    document.addEventListener('dragstart', function (e) { var c = e.target.closest && e.target.closest('.wp-c'); if (!c) return; drag = { id: c.dataset.job, what: c.dataset.what, d: +c.dataset.d }; try { e.dataTransfer.setData('text/plain', drag.id); e.dataTransfer.effectAllowed = 'move'; } catch (er) {} c.classList.add('dragging'); });
    document.addEventListener('dragend', function () { drag = null; [].forEach.call(document.querySelectorAll('.wp-c.dragging,.over'), function (x) { x.classList.remove('dragging'); x.classList.remove('over'); }); });
    document.addEventListener('dragover', function (e) { var t = e.target.closest && e.target.closest('[data-drop]'); if (!t || !drag) return; e.preventDefault(); [].forEach.call(document.querySelectorAll('.over'), function (x) { if (x !== t) x.classList.remove('over'); }); t.classList.add('over'); });
    document.addEventListener('drop', function (e) { var t = e.target.closest && e.target.closest('[data-drop]'); if (!t || !drag) return; e.preventDefault(); var g = drag; drag = null; ask(g.id, g.what, g.d, +t.dataset.drop, t.dataset.win || null); });
    function field(what) { return what === 'Exchange' ? 'exDay' : what === 'Collection' ? 'colDay' : 'day'; }
    function ask(id, what, from, to, win) {
      var j = CS.job(id); if (!j) return false;
      if (to === from && (!win || win === X2.eta(j))) return false;
      var m = { j: j, what: what, d: from }, lk = locked(m);
      var c = CS.cust(j.cust), su = CS.sup(j.sup), sum = j.id + ' (' + CS.jobDesc(j) + ', ' + CS.jobSite(j).pc + ')';
      var fromT = dLabel(from) + (win ? ', ' + X2.eta(j) : ''), toT = dLabel(to) + (win ? ', ' + win : '');
      ui.wpPend = { id: id, what: what, from: from, to: to, win: win, lk: lk };
      document.getElementById('layer').innerHTML = '<div class="scrim" data-act="close"></div><div class="modal" role="dialog" aria-label="Move this job"><div class="mhd"><h2>' + ic(lk ? 'lock' : 'calendar') + (lk ? 'This job is locked' : 'Move this job?') + '</h2><button class="iconbtn" data-act="close" aria-label="Close">' + ic('x') + '</button></div><div class="mbd">' +
        '<p class="wp-q">Move <b>' + h(sum) + '</b> from <b>' + h(fromT) + '</b> to <b>' + h(toT) + '</b>? ' + h(su.name) + ' and ' + h(c.name) + ' will be told.</p>' +
        (lk ? '<div class="note" style="background:var(--amber-l)">' + ic('lock') + '<span><b>' + h(lk) + '.</b> Moving it needs the MD to override. It goes in the history with the reason.</span></div>' +
          (as() === 'ben' ? '' : '<div class="field" style="margin-top:10px"><label for="wpPin">Ben\'s PIN to override</label><input id="wpPin" type="password" inputmode="numeric" maxlength="4" style="max-width:140px"></div>') +
          '<div class="field"><label for="wpWhy">Reason</label><input id="wpWhy" value="Customer asked on the phone"></div>' : '') +
        '</div><div class="mft"><button class="btn" data-act="close">Cancel</button><button class="btn pri" data-act="wpGo">' + ic(lk ? 'lock' : 'check') + (lk ? 'Override and move' : 'Move it') + '</button></div></div>';
      return true;
    }
    A.wpGo = function () {
      var p = ui.wpPend; if (!p) return; var j = CS.job(p.id); if (!j) return;
      if (p.lk) {
        if (as() !== 'ben') { var pin = (document.getElementById('wpPin') || {}).value; if (pin !== '1234') { toast('That isn\'t Ben\'s PIN. Nothing moved.', 'lock'); return; } }
        log(j, { what: 'Override', note: ((document.getElementById('wpWhy') || {}).value || 'No reason given') + (as() !== 'ben' ? ', approved with Ben\'s PIN' : ''), src: 'planner', who: as() === 'ben' ? 'ben' : as() });
      }
      var f = field(p.what), before = { f: f, v: j[f], eta: j.eta };
      j[f] = p.to; if (p.win) j.eta = p.win;
      log(j, { what: 'Moved', from: dLabel(p.from) + (p.win ? ', ' + before.eta : ''), to: dLabel(p.to) + (p.win ? ', ' + p.win : ''), src: 'planner' });
      tell(j, p.to);
      last = { id: j.id, before: before, to: p.to };
      ui.wpPend = null; A.close(); CS.commit(); UI.render();
      toast('Moved. ' + h(CS.sup(j.sup).name) + ' and ' + h(CS.cust(j.cust).first || CS.cust(j.cust).name) + ' have been told.', 'check', ['wpUndo', 'Undo']);
    };
    function tell(j, to) {
      try {
        var su = CS.sup(j.sup), c = CS.cust(j.cust), me = window.ECOSTAFF.first();
        var ts = CS.threadFor({ type: 'supplier', id: su.id }, 'wa'); CS.addMsg(ts, 'out', 'Hi ' + su.contact + ', ' + j.id + ' (' + CS.jobDesc(j) + ', ' + CS.jobSite(j).pc + ') has moved to ' + dLabel(to) + ', ' + X2.eta(j) + '. Can you confirm? Thanks, ' + me + ' (Eco-Cycle)', { by: me }); ts.done = true;
        var tc = CS.threadFor({ type: 'customer', id: c.id }, 'wa'); CS.addMsg(tc, 'out', 'Hi ' + (c.first || '') + ', your ' + CS.jobDesc(j).toLowerCase() + ' at ' + CS.jobSite(j).name + ' is now ' + dLabel(to) + ', ' + X2.eta(j) + '. Any problem just reply. Cheers, ' + me, { by: me }); tc.done = true;
      } catch (e) {}
    }
    A.wpUndo = function () {
      if (!last) return; var j = CS.job(last.id); if (!j) return;
      j[last.before.f] = last.before.v; j.eta = last.before.eta;
      log(j, { what: 'Move undone', note: 'Back to ' + dLabel(last.before.v), src: 'planner' });
      tell(j, last.before.v); last = null; CS.commit(); UI.render(); toast('Undone. It\'s back where it was, and both have been told.', 'check');
    };
    /* the Orders page gets a Week planner tab */
    var G = window.ECONAV;
    ['orders', 'history', 'plan'].forEach(function (k) {
      var v = UI.V[k]; if (!v) return;
      var raw = v.__raw || v;
      var w = function () {
        var html = raw.apply(this, arguments);
        return '<div class="sx-tabs" role="tablist">' + [['orders', 'Calendar', 'calendar'], ['plan', 'Week planner', 'route'], ['history', 'List', 'list']].map(function (t) { return '<button role="tab" data-act="sxGo" data-v="' + t[0] + '" class="' + (ui.view === t[0] ? 'on' : '') + '">' + ic(t[2]) + h(t[1]) + '</button>'; }).join('') + '</div>' + html.replace(/^<div class="sx-tabs"[\s\S]*?<\/div>/, '');
      };
      w.__raw = raw; w.__sx = true; UI.V[k] = w;
    });

    /* presenter guide */
    function addRuns(tries) {
      var GG = window.ECOG; if (!(GG && GG.RUN)) { if ((tries || 0) < 60) setTimeout(function () { addRuns((tries || 0) + 1); }, 100); return; }
      GG.RUN.ecoPlanner = function () { try { A.close(); } catch (e) {} ui.wpMode = 'week'; A.go({ dataset: { v: 'plan' } }); };
      GG.RUN.ecoWhoMoved = function () { try { A.close(); } catch (e) {} A.ask(); setTimeout(function () { var i = document.getElementById('askQ'); if (i) { i.value = 'who booked ECO-29061 and who moved it?'; A.askGo(); } }, 120); };
      GG.RUN.ecoJob29061 = function () { try { A.close(); } catch (e) {} A.go({ dataset: { v: 'plan' } }); A.openJob({ dataset: { id: 'ECO-29061' } }); };
      GG.RUN.ecoAsTyler = function () { try { A.close(); } catch (e) {} window.ECOSTAFF.set('tyler'); A.go({ dataset: { v: 'home' } }); };
      GG.RUN.ecoAsBen = function () { try { A.close(); } catch (e) {} window.ECOSTAFF.set('ben'); A.go({ dataset: { v: 'home' } }); };
      var r0 = GG.RUN.reset; if (r0 && !r0.__st) { GG.RUN.reset = function () { window.ECOSTAFF.set('ben', true); return r0.apply(this, arguments); }; GG.RUN.reset.__st = true; }
      GG.acts = Object.keys(GG.RUN);
    }
    addRuns(0);
    window.ECOAUDIT = { hist: hist, log: log, ask: ask, locked: locked };
    UI.render();
  }
  start(0);
})();
