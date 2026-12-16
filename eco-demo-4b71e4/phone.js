/* Eco-Cycle phone view. Same data as the office, so approving here updates the office screen straight away. */
(function () {
  var CS = window.CS, h = CS.esc, money = CS.money, ic = window.ic;
  var params = new URLSearchParams(location.search);
  var ASKONLY = !document.getElementById('ptabs');   /* loaded in the office: answers only, nothing drawn */
  if (params.get('embed') && !ASKONLY) document.body.classList.add('embed');
  var S = ASKONLY ? CS.S : CS.load();
  var ui = { tab: /^(home|team|jobs|money|report|approve)$/.test(params.get('tab') || '') ? params.get('tab') : 'home', thread: null, done: {}, reading: {}, per: ssGet('eco-pper') === 'week' ? 'week' : 'month', chat: chatLoad(), pend: false };
  function ssGet(k) { try { return sessionStorage.getItem(k); } catch (e) { return null; } }
  function ssSet(k, v) { try { sessionStorage.setItem(k, v); } catch (e) {} }
  function chatLoad() { try { var c = JSON.parse(ssGet('eco-pchat') || 'null'); return Array.isArray(c) ? c.filter(function (m) { return m && m.who !== 'wait'; }) : []; } catch (e) { return []; } }

  function $(s) { return document.querySelector(s); }
  function needsYou(t) { return CS.needsYou(t); }
  function sorted() { return S.threads.slice().sort(function (a, b) { return (a.done ? 1 : 0) - (b.done ? 1 : 0) || b.last - a.last; }); }
  function chIcon(ch) { return ch === 'wa' ? 'whatsapp' : (ch === 'email' ? 'mail' : (ch === 'portal' ? 'link' : 'world')); }
  function av(name, type) { var pal = type === 'supplier' ? ['#3F3F46', '#52525B'] : type === 'lead' ? ['#7A3FF2', '#6D28D9'] : ['#E5007E', '#C7672A', '#D9853A']; var n = 0; for (var i = 0; i < name.length; i++) n += name.charCodeAt(i); return '<span class="av" style="--c:' + pal[n % pal.length] + '">' + h(CS.initials(name)) + '</span>'; }
  function toast(t, i) { var b = $('#toasts'), el = document.createElement('div'); el.className = 'toast'; el.innerHTML = ic(i || 'circle-check') + '<span>' + t + '</span>'; b.appendChild(el); setTimeout(function () { el.style.transition = 'opacity .4s'; el.style.opacity = 0; setTimeout(function () { el.remove(); }, 400); }, 3200); }
  function greeting() { var hr = new Date().getHours(); return hr < 12 ? 'Morning' : (hr < 18 ? 'Afternoon' : 'Evening'); }

  function render() {
    S = CS.S;
    document.documentElement.setAttribute('data-theme', S.settings.theme);
    $('#plogo').src = S.settings.theme === 'dark' ? 'brand/eco-logo-inverted.svg' : 'brand/eco-logo.svg';
    $('#pthemeBtn').innerHTML = ic(S.settings.theme === 'dark' ? 'sun' : 'moon');
    $('#plive').className = 'livepill' + (S.settings.live ? '' : ' off'); $('#plive').innerHTML = '<i></i>' + (S.settings.live ? 'Live' : 'Paused');
    var st = CS.stats();
    $('#paskBtn').innerHTML = ic('sparkles') + '<span>Ask</span>';
    /* Ben's phone is for reporting and viewing: no approving, booking or chasing from here (Jack's walkthrough 7 Dec, B15) */
    var tabs = [['home', 'Home', 'home'], ['report', 'Report', 'trending-up'], ['team', 'Team', 'users'], ['approve', 'Approvals', 'check'], ['jobs', 'Jobs', 'truck']];
    $('#ptabs').innerHTML = tabs.map(function (t) { return '<button data-act="tab" data-v="' + t[0] + '" class="' + (ui.tab === t[0] && !ui.thread ? 'on' : '') + '">' + ic(t[2]) + t[1] + (t[0] === 'approve' && apWaiting().length ? '<i class="pbadge">' + apWaiting().length + '</i>' : '') + '</button>'; }).join('');
    var ae = document.activeElement, aeId = ae && ae.id;
    $('#pview').innerHTML = ui.thread ? threadView(CS.thread(ui.thread)) : (V[ui.tab] || V.home)();
    if (aeId && document.getElementById(aeId)) document.getElementById(aeId).focus();
  }


  function PV3() { try { if (window.parent && window.parent !== window && window.parent.ECOV3) return window.parent.ECOV3; } catch (e) {} return window.ECOV3; }
  var V = {};
  /* gross profit this month: the same figure as Ben's Home and the report below, once the order history is loaded */
  function monthGp() { var f = null; try { f = PV3() && PV3().forecast && PV3().forecast(); } catch (e) { f = null; } return f ? { margin: f.cur.s.margin } : S.months[S.months.length - 1]; }
  /* today's jobs: done of all, on the way, not confirmed (the office's live board when it is there) */
  function jobNums() {
    try { var B = (window.parent && window.parent !== window && window.parent.ECOBOARD) || window.ECOBOARD, d = B && B.data(); if (d && d.n && d.n.all) return { all: d.n.all, done: d.n.done || 0, way: d.n.way || 0, wait: d.n.wait || 0 }; } catch (e) {}
    var T = S.jobs.filter(function (j) { return j.status !== 'cancelled' && (j.day === 0 || j.exDay === 0 || j.colDay === 0); });
    return { all: T.length, done: T.filter(function (j) { return j.status === 'done' || (j.day === 0 && j.status === 'onhire'); }).length, way: 0, wait: T.filter(function (j) { return j.status === 'booked'; }).length };
  }
  /* Ben's own Needs you today, the same list as the computer (kept by the office in the shared data) */
  function benNeeds() { var L = (CS.S.needs && CS.S.needs.ben) || []; return L.filter(function (x) { return x && x.id; }); }
  /* Home (Jack, 16 Dec): clean dashboards to read at a glance, then what needs him today */
  V.home = function () {
    var st = CS.stats(), mtd = monthGp(), jn = jobNums(), pc = jn.all ? Math.round(jn.done / jn.all * 100) : 0, T = (S.cover && S.cover.team) || [], tin = teamIn().length;
    var w = apWaiting(), N = benNeeds(), open = N.filter(function (x) { return x.st !== 'sent'; });
    var k = function (v) { return '£' + (Math.abs(v) >= 1000 ? (v / 1000).toFixed(1) + 'k' : Math.round(v)); };
    return '<div class="phello"><h2>' + greeting() + ', Ben</h2><p>Your business at a glance.</p></div>' +
      '<button class="pd-hero" data-act="tab" data-v="report"><small>Gross profit this month</small><b>' + k(mtd.margin) + '</b><span>Tap for the weekly report</span></button>' +
      '<div class="pd-grid"><button class="pd-t" data-act="tab" data-v="jobs"><small>Jobs today</small><b>' + jn.done + ' of ' + jn.all + '</b><i class="pbar"><em style="width:' + pc + '%"></em></i><span>' + (jn.wait ? jn.wait + ' not confirmed' : 'On track') + '</span></button>' +
      '<button class="pd-t" data-act="tab" data-v="team"><small>Team</small>' + (T.length ? '<b>' + tin + ' of ' + T.length + ' in</b><i class="pbar"><em style="width:' + Math.round(tin / T.length * 100) + '%"></em></i>' : '<b>Who\'s in</b>') + '<span>And what each person brings in</span></button>' +
      '<button class="pd-t" data-act="tab" data-v="money"><small>Owed to you</small><b>' + k(st.owed) + '</b><i class="pbar red"><em style="width:' + (st.owed ? Math.min(100, Math.round(st.overdue / st.owed * 100)) : 0) + '%"></em></i><span>' + k(st.overdue) + ' overdue</span></button>' +
      '<button class="pd-t" data-act="tab" data-v="approve"><small>Waiting for your OK</small><b>' + w.length + '</b><i class="pbar' + (w.length ? ' red' : '') + '"><em style="width:' + (w.length ? 100 : 0) + '%"></em></i><span>' + (w.length ? 'From ' + h(w.map(function (r) { return WHO[r.from] || r.from; }).filter(function (n, i, a) { return a.indexOf(n) === i; }).join(', ')) : 'Nothing waiting') + '</span></button></div>' +
      '<div class="psec">' + ic('bell') + 'Needs you today</div>' +
      (w.length || open.length ? '' : '<div class="acard"><span class="muted" style="font-size:14px">' + ic('circle-check') + ' Nothing needs you. The team has the day.</span></div>') +
      w.map(function (r) { return '<button class="acard pd-n" data-act="apOpen" data-id="' + r.id + '"><span class="pap-h"><span class="tag">' + h(r.kind) + '</span><small>From ' + h(WHO[r.from] || r.from) + '</small></span><b>' + h(r.title) + '</b><span class="pap-w">' + h(r.why) + '</span></button>'; }).join('') +
      (open.length ? '<div class="acard pd-q"><div class="pd-qh"><b>' + open.length + ' drafted for you</b><button class="btn pri" data-act="pdAll">' + ic('bolt') + 'Do it all now</button></div>' + open.map(function (x) { return '<div class="pd-qi"><span><b>' + h(x.to) + '</b><small>' + h(x.what) + '</small><small class="pd-at">Goes out at ' + h(x.at || '') + '</small></span><button class="btn" data-act="pdOne" data-id="' + h(x.id) + '">' + ic('send') + 'Send</button></div>'; }).join('') + '</div>' : '');
  };
  V.inbox = function () {
    return '<div class="plist">' + sorted().map(function (t) {
      var p = CS.party(t.party), last = CS.lastReal(t) || t.msgs[t.msgs.length - 1];
      return '<button class="it' + (t.unread && !t.done ? ' unread' : '') + (t.done ? ' done' : '') + '" data-act="open" data-id="' + t.id + '"><span class="av" style="--c:' + (t.party.type === 'supplier' ? '#3F3F46' : t.party.type === 'lead' ? '#7A3FF2' : '#E5007E') + '">' + h(CS.initials(p.name)) + '<span class="ch ' + t.ch + '">' + ic(chIcon(t.ch)) + '</span></span><span class="bd"><span class="l1"><b>' + h(p.name) + '</b><time>' + CS.ago(t.last) + '</time></span><span class="l2">' + h(p.sub) + '</span><span class="l3">' + h((last.dir === 'out' ? 'You: ' : '') + last.text) + '</span></span></button>';
    }).join('') + '</div>';
  };
  /* ---------- the team: who's in and what each person brings in, the same figures as the office's Team page ---------- */
  function teamIn() { var T = (S.cover && S.cover.team) || []; return T.filter(function (p) { return p.st !== 'out'; }); }
  V.team = function () {
    var T = (S.cover && S.cover.team) || [], snap = (function () { try { var W = window.parent; if (W && W !== window && W.ECOPROFIT && W.ECOPROFIT.snap) { W.ECOPROFIT.snap(); return W.CS.S.teamSnap; } } catch (e) {} return S.teamSnap; })(), ST = { in: 'In', out: 'Out', call: 'In', break: 'On break', lunch: 'Lunch' }, BRK = { ellie: 'lunch', sam: 'break' }, stOf = function (p) { return p.st === 'out' ? 'out' : (p.brk || BRK[p.id] || 'in'); }, pf = {};
    var rows = snap && snap.list ? snap.list : []; rows.forEach(function (r) { if (r.id) pf[r.id === 'nicola' ? 'jess' : r.id] = r.profit; });
    return '<div class="phello"><h2>Your team</h2><p>' + (T.length ? teamIn().length + ' of ' + T.length + ' in today.' : 'Who\'s in today.') + '</p></div>' +
      (T.length ? '<div class="plist">' + T.map(function (p) { return '<div class="pjob"><span class="av" style="--c:' + h(p.c || '#E5007E') + '">' + h(CS.initials(p.n)) + '</span><span class="bd"><b>' + h(p.n) + '</b><small>' + h(p.r) + (pf[p.id] != null ? ' \u00b7 ' + money(pf[p.id]) + ' profit this month' : '') + '</small></span><span class="tag ' + (stOf(p) === 'out' ? '' : stOf(p) === 'in' ? 'ok' : 'amber') + '">' + h(ST[stOf(p)] || 'In') + '</span></div>'; }).join('') + '</div>' : '') +
      (rows.length ? '<div class="psec">' + ic('trending-up') + 'Profit per person, ' + h(String(snap.label || 'this month').toLowerCase()) + '</div><div class="plist">' + rows.map(function (r, i) { return '<div class="pjob"><span class="bd"><b>' + (i + 1) + '. ' + h(r.n) + '</b><small>' + r.orders + ' orders · ' + money(r.rev) + ' revenue · ' + r.wkOrders + ' this week</small></span><span class="tag ' + (r.profit >= 0 ? 'ok' : 'bad') + '">' + money(r.profit) + '</span></div>'; }).join('') + '</div><small class="muted" style="font-size:11.5px;padding:0 4px">After their wage and an equal share of rent, software, phones, broadband and insurance.</small>' : '');
  };
  function jobsToday(dflt) { try { var B = (window.parent && window.parent !== window && window.parent.ECOBOARD) || window.ECOBOARD; var d = B && B.data(); if (d && d.n && d.n.all != null) return d.n.all; } catch (e) {} return dflt; }
  V.jobs = function () {
    var waiting = S.jobs.filter(function (j) { return j.status === 'booked'; });
    /* today and tomorrow only: what happens on the job those days, a delivery, a swap or a collection, with that day's date (Jack, 8 Dec) */
    function soonOf(j) { var d = j.day === 0 || j.day === 1 ? ['Delivery', j.day] : j.exDay === 0 || j.exDay === 1 ? ['Exchange', j.exDay] : j.colDay === 0 || j.colDay === 1 ? ['Collection', j.colDay] : null; return d && j.status !== 'done' && j.status !== 'cancelled' ? d : null; }
    var soon = S.jobs.filter(function (j) { return soonOf(j) && j.status !== 'booked'; }).sort(function (a, b) { return soonOf(a)[1] - soonOf(b)[1]; });
    function row(j, chase) { var c = CS.cust(j.cust), s = CS.jobSite(j), sd = !chase && soonOf(j); return '<div class="pjob"><span class="bd"><b>' + j.id + ', ' + h(CS.jobDesc(j)) + '</b><small>' + h(c.name) + ', ' + h(s.pc) + ' · ' + (sd ? sd[0] + ' ' + (sd[1] === 0 ? 'today' : 'tomorrow') : CS.fmtDay(j.day)) + ' · ' + h(CS.sup(j.sup).name) + '</small></span>' + (chase ? '<span class="tag amber">' + ic('bell') + 'Being chased</span>' : '<span class="tag ok">' + money(j.sell - j.cost) + '</span>') + '</div>'; }
    var jn = jobNums();
    var left = Math.max(0, jn.all - jn.done), pc = jn.all ? Math.round(jn.done / jn.all * 100) : 0, track = jn.wait === 0;
    var top = '<div class="acard pjn"><small>Today\'s jobs</small><b>' + jn.done + ' of ' + jn.all + ' done</b><i class="pbar"><em style="width:' + pc + '%"></em></i><span>' + left + ' left' + (jn.way ? ', ' + jn.way + ' on the way now' : '') + '. ' + (track ? '<b class="ok">On track.</b>' : '<b class="no">' + jn.wait + ' not confirmed by the supplier yet, being chased.</b>') + '</span></div>';
    return top + '<div class="psec">' + ic('clock') + 'Waiting on suppliers</div><div class="plist">' + (waiting.map(function (j) { return row(j, true); }).join('') || '<div class="empty">' + ic('circle-check') + 'All confirmed.</div>') + '</div>' +
      '<div class="psec">' + ic('truck') + 'Today and tomorrow</div><div class="plist">' + (soon.map(function (j) { return row(j); }).join('') || '<div class="empty">Nothing booked.</div>') + '</div>';
  };
  /* ---------- Approvals (Jack, 16 Dec): staff send Ben anything that needs his OK instead of ringing him. Each one says what it is
     about and which order or customer, with the full context. Approve, Decline or Add note. Opening one tells the sender
     "Seen by Ben"; the answer tells them the outcome. The same list as For review in the office. ---------- */
  var WHO = { tyler: 'Tyler', sam: 'Sam', ellie: 'Ellie', nicola: 'Nicola', jess: 'Nicola', ben: 'Ben' };
  function AP() {
    if (!CS.S.reviews) {
      var now = Date.now();
      CS.S.reviews = [
        { id: 'rv1', kind: 'Big quote to sign off', from: 'tyler', at: now - 25 * 60000, title: 'Brightwell Construction tender, Fulwood', why: 'They want fixed rates for nine months: grab lorries, Type 1 and scalpings delivered, across two phases. Bigger than anything I sign off.', nums: [['Value', '\u00a340,020'], ['Margin', '21%']], detail: [['Customer', 'Brightwell Construction, new account'], ['Site', 'Fulwood, two phases'], ['Total', '\u00a340,020 + VAT over nine months']], ref: ['go', 'quotes'], st: 'waiting', notes: [] },
        { id: 'rv2', kind: 'Discount request', from: 'sam', at: now - 52 * 60000, title: 'Corley Roofing want 8% off 4 grab loads of soil', why: 'Lewis says a competitor quoted lower. He orders most weeks.', nums: [['Price', '\u00a31,700 to \u00a31,564'], ['Margin', '19% to 12%']], detail: [['Customer', 'Corley Roofing, Lewis Corley'], ['Site', 'Kings Heath'], ['Margin', '19% now, 12% with the discount. Our floor is 15%']], ref: ['openCust', 'c8'], st: 'waiting', notes: [] },
        { id: 'rv3', kind: 'New partner to approve', from: 'ellie', at: now - 95 * 60000, title: 'Heathmoor Skips, Woking', why: 'Covers GU22, where we have nobody. I checked their carrier licence and their insurance certificate.', nums: [['8 yard', '\u00a3255'], ['Covers', 'GU21 to GU24']], detail: [['Partner', 'Heathmoor Skips, Woking'], ['Insurance', 'Public liability \u00a35m to Sep 2027']], ref: ['go', 'compliance'], st: 'waiting', notes: [] },
        { id: 'rv4', kind: 'Credit limit rise', from: 'nicola', at: now - 140 * 60000, title: 'Ledsham Developments: \u00a390,000 to \u00a3120,000', why: 'Kippax phase 3 starts in January. Paid on time for 11 months.', cust: 'c6', nums: [['Paid on time', '11 of 11 months']], detail: [['Customer', 'Ledsham Developments, Nathan Ledsham'], ['Credit limit', '\u00a390,000 now, \u00a3120,000 asked for']], ref: ['go', 'credit'], st: 'waiting', notes: [] }
      ];
      CS.save();
    }
    return CS.S.reviews;
  }
  function apWaiting() { return AP().filter(function (r) { return r.st === 'waiting'; }); }
  function apGet(id) { return AP().filter(function (r) { return r.id === id; })[0]; }
  function hmOf(t) { var d = new Date(t); return ('0' + d.getHours()).slice(-2) + ':' + ('0' + d.getMinutes()).slice(-2); }
  function agoP(t) { var m = Math.max(1, Math.round((Date.now() - t) / 60000)), hr = Math.round(m / 60); return m < 60 ? m + ' min ago' : hr + (hr === 1 ? ' hour ago' : ' hours ago'); }
  /* what the sender sees on their own screen */
  function apSees(r) { var n = WHO[r.from] || r.from; return r.st === 'approved' ? n + ' sees: Approved by Ben ' + hmOf(r.ans || Date.now()) : r.st === 'declined' ? n + ' sees: Declined by Ben ' + hmOf(r.ans || Date.now()) : r.seen ? n + ' sees: Seen by Ben ' + hmOf(r.seen) : n + ' sees: Sent, not seen yet'; }
  function apCard(r) {
    var done = r.st !== 'waiting';
    return '<div class="acard pap' + (done ? ' done' : '') + '" data-ap="' + r.id + '"><button class="pap-open" data-act="apOpen" data-id="' + r.id + '"><span class="pap-h"><span class="tag">' + h(r.kind) + '</span><small>From ' + h(WHO[r.from] || r.from) + ' \u00b7 ' + agoP(r.at) + '</small></span>' +
      '<b>' + h(r.title) + '</b><span class="pap-w">' + h(r.why) + '</span><span class="pap-n">' + r.nums.map(function (n) { return '<span><small>' + h(n[0]) + '</small><b>' + h(n[1]) + '</b></span>'; }).join('') + '</span></button>' +
      (r.notes.length ? '<div class="pap-c">' + r.notes.map(function (n) { return '<p><b>' + h(WHO[n[0]] || n[0]) + ':</b> ' + h(n[1]) + '</p>'; }).join('') + '</div>' : '') +
      (done ? '' : '<div class="pap-b"><button class="btn pri" data-act="apDo" data-id="' + r.id + '" data-v="approved">' + ic('check') + 'Approve</button><button class="btn" data-act="apDo" data-id="' + r.id + '" data-v="declined">' + ic('x') + 'Decline</button><button class="btn" data-act="apNote" data-id="' + r.id + '">' + ic('message') + 'Add note</button></div>') +
      '<small class="pap-s ' + (done ? (r.st === 'approved' ? 'ok' : 'no') : r.seen ? 'seen' : '') + '">' + ic(done ? (r.st === 'approved' ? 'circle-check' : 'x') : r.seen ? 'eye' : 'clock') + h(apSees(r)) + '</small></div>';
  }
  V.approve = function () {
    var L = AP(), w = L.filter(function (r) { return r.st === 'waiting'; }), d = L.filter(function (r) { return r.st !== 'waiting'; });
    return '<div class="phello"><h2>Approvals</h2><p>' + (w.length ? w.length + ' waiting for your OK. The team sends them here instead of ringing you.' : 'Nothing waiting. The team sends anything that needs your OK here.') + '</p></div>' +
      w.map(apCard).join('') + (d.length ? '<div class="psec">' + ic('check') + 'Answered</div>' + d.map(apCard).join('') : '');
  };
  V.money = function () {
    var st = CS.stats(), mtd = monthGp();
    var late = S.invoices.filter(function (i) { return i.status !== 'paid' && i.due < 0; });
    return '<div class="ptiles" style="grid-template-columns:1fr 1fr"><div class="ptile hero"><small>Margin this month</small><b>' + money(mtd.margin) + '</b></div><div class="ptile"><small>Owed to you</small><b>' + money(st.owed) + '</b></div></div>' +
      '<div class="psec">' + ic('alert') + 'Late payers</div><div class="plist">' + (late.map(function (i) { var c = CS.cust(i.cust); return '<div class="pjob"><span class="bd"><b>' + h(c.name) + ', ' + money(i.amount, true) + '</b><small>' + i.id + ' · ' + (-i.due) + ' days late' + (i.reminded ? ' · reminded' : '') + '</small></span><span class="tag">Nicola has it</span></div>'; }).join('') || '<div class="empty">' + ic('circle-check') + 'Nobody is late.</div>') + '</div>';
  };
  /* ---------- the weekly report ----------
     The same sums as Ben's Home in the office (x-md.js figures, v3.js forecast), so the phone and the office always agree.
     desk.js and v3.js are loaded in phone.html for this: desk.js sets prices the way the office does, v3.js holds every past order. */
  function gbp(n) { var v = Math.round(n); return (v < 0 ? '-£' : '£') + Math.abs(v).toLocaleString('en-GB'); }
  function gbpK(n) { return Math.abs(n) >= 1000 ? '£' + (Math.round(n / 100) / 10).toLocaleString('en-GB') + 'k' : gbp(n); }
  function pctOf(a, b) { return b ? Math.round(a / b * 1000) / 10 : 0; }
  function sumOf(l) { return l.reduce(function (a, o) { a.rev += o.sell; a.m += o.sell - o.cost; a.n++; return a; }, { rev: 0, m: 0, n: 0 }); }
  function figs() {
    var V3 = PV3(); if (!(V3 && V3.forecast && V3.all)) return null;
    var D = CS.S, f = V3.forecast(), cur = f.cur, prev = f.prev, all = V3.all();
    var target = Math.round((prev ? prev.s.rev : cur.s.rev) * 1.02 / 5000) * 5000;
    /* customers: gross profit over the last 90 days, best first */
    var c90 = {}; all.forEach(function (o) { if (o.off > 0 || o.off < -90) return; var r = c90[o.cust] = c90[o.cust] || { rev: 0, m: 0, n: 0 }; r.rev += o.sell; r.m += o.sell - o.cost; r.n++; });
    var cl = Object.keys(c90).map(function (id) { var r = c90[id]; r.id = id; r.c = CS.cust(id); return r; }).filter(function (r) { return r.c; }).sort(function (p, q) { return q.m - p.m; });
    /* money owed and overdue, by customer */
    var unpaid = D.invoices.filter(function (i) { return i.status !== 'paid'; }), owed = unpaid.reduce(function (a, i) { return a + i.amount; }, 0), overdue = unpaid.filter(function (i) { return i.due < 0; }).reduce(function (a, i) { return a + i.amount; }, 0);
    var deb = {}; unpaid.forEach(function (i) { var d = deb[i.cust] = deb[i.cust] || { owed: 0, over: 0, worst: 0, id: i.cust }; d.owed += i.amount; if (i.due < 0) { d.over += i.amount; d.worst = Math.max(d.worst, -i.due); } });
    var dAll = Object.keys(deb).map(function (id) { var d = deb[id]; d.c = CS.cust(id); return d; }).sort(function (p, q) { return q.owed - p.owed; });
    var lateL = dAll.filter(function (d) { return d.over && d.c; }).sort(function (p, q) { return q.over - p.over; });
    /* last week: the 7 days before today, the same as Ben's Monday brief */
    var wk = sumOf(all.filter(function (o) { return o.off < 0 && o.off >= -7; }));
    var quotes = D.quotes.filter(function (q) { return q.status === 'sent'; });
    return { f: f, cur: cur, prev: prev, target: target, cl: cl, owed: owed, overdue: overdue, late: dAll.filter(function (d) { return d.over; }).length, lateL: lateL, wk: wk,
      quotes: quotes, qVal: quotes.reduce(function (a, q) { return a + q.sell; }, 0), win: CS.quoteMonth ? CS.quoteMonth().rate : 0 };
  }
  /* UK clock, and Krabi next to it (Jack 15 Dec). Krabi is UK time plus 7 hours in winter, plus 6 when the UK is on summer time */
  function two(n) { return ('0' + n).slice(-2); }
  function clocks() {
    var now = new Date(), uk = now.getHours(), mi = now.getMinutes(), add = 7;
    try { var d = CS.dayDate(0); d.setHours(12, 0, 0, 0); var z = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/London', timeZoneName: 'short' }).formatToParts(d).filter(function (x) { return x.type === 'timeZoneName'; })[0]; if (z && /BST|\+1/.test(z.value)) add = 6; } catch (e) {}
    return 'Krabi ' + two((uk + add) % 24) + ':' + two(mi) + ', UK ' + two(uk) + ':' + two(mi);
  }
  function dLabel(off) { return CS.dayDate(off).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' }); }
  V.report = function () {
    var F = figs();
    if (!F) return '<div class="acard"><div class="empty">' + ic('clock') + 'The report is on its way. Pull down to refresh.</div></div>';
    var wk = ui.per === 'week', mon = F.cur.long, rev = wk ? F.wk.rev : F.cur.s.rev, gp = wk ? F.wk.m : F.cur.s.margin, n = wk ? F.wk.n : F.cur.s.n;
    function tile(key, label, big, sub, extra) { return '<section class="prc" data-part="' + key + '"><small>' + label + '</small><b>' + big + '</b>' + (sub ? '<p>' + sub + '</p>' : '') + (extra || '') + '</section>'; }
    /* a bar under each number, so the report reads at a glance (Jack, 16 Dec) */
    function bar(pc, cls, cap) { pc = Math.max(0, Math.min(100, Math.round(pc || 0))); return '<i class="pbar' + (cls ? ' ' + cls : '') + '"><em style="width:' + pc + '%"></em></i>' + (cap ? '<span class="pbar-c">' + cap + '</span>' : ''); }
    function row(a, b, c) { return '<div class="prr"><span>' + a + '</span><b>' + b + '</b>' + (c ? '<em>' + c + '</em>' : '') + '</div>'; }
    return '<div class="prep-hd"><small>' + ic('trending-up') + '</small><b>Weekly report</b></div>' +
      '<div class="pseg" role="group" aria-label="Revenue period"><button data-act="pper" data-v="month" class="' + (wk ? '' : 'on') + '" aria-pressed="' + !wk + '">' + h(mon) + ' so far</button><button data-act="pper" data-v="week" class="' + (wk ? 'on' : '') + '" aria-pressed="' + wk + '">Last week</button></div>' +
      '<div class="prgrid">' +
      tile('rev', 'Revenue, ' + (wk ? 'last week' : h(mon) + ' so far'), gbp(rev), wk ? n + ' orders, ' + dLabel(-7) + ' to ' + dLabel(-1) + '.' : n + ' orders. Month end at this pace <b>' + gbp(F.f.est) + '</b>, target ' + gbp(F.target) + '.', wk ? '' : bar(F.target ? rev / F.target * 100 : 0, '', Math.round(F.target ? rev / F.target * 100 : 0) + '% of target so far')) +
      tile('gp', 'Gross profit', gbp(gp) + ' <i>' + pctOf(gp, rev) + '%</i>', wk ? 'Last week, on ' + gbp(rev) + ' of sales.' : h(mon) + ' so far, on ' + gbp(rev) + ' of sales.', bar(pctOf(gp, rev), '', pctOf(gp, rev) + 'p kept from every pound of sales')) +
      tile('jobs', 'Jobs booked this month', String(F.cur.s.n), F.cur.sf.n ? 'Plus ' + F.cur.sf.n + ' booked for later in ' + h(mon) + '.' : 'So far in ' + h(mon) + '.') +
      tile('quotes', 'Quotes', F.quotes.length + ' waiting', gbp(F.qVal) + ' of work out. ' + F.win + '% won this month.', bar(F.win, '', '')) +
      '</div>' +
      tile('overdue', 'Overdue', '<span class="' + (F.overdue ? 'bad' : '') + '">' + gbp(F.overdue) + '</span>', F.late + ' customer' + (F.late === 1 ? '' : 's') + ' late. ' + gbp(F.owed) + ' owed in all.',
        bar(F.owed ? F.overdue / F.owed * 100 : 0, 'red', Math.round(F.owed ? F.overdue / F.owed * 100 : 0) + '% of what you are owed is late') + '<div class="prl">' + F.lateL.slice(0, 3).map(function (d) { return row(h(d.c.name), gbp(d.over), d.worst + ' days late'); }).join('') + '</div>' + (F.late ? '<button class="btn sm" data-act="tab" data-v="money">' + ic('mail') + 'Late payers</button>' : '')) +
      tile('cust', 'Top customers', '', 'Gross profit over the last 90 days.', '<div class="prl">' + F.cl.slice(0, 5).map(function (r, i) { return row((i + 1) + '. ' + h(r.c.name), gbpK(r.m), r.n + ' orders'); }).join('') + '</div>');
  };

  /* ---------- Ask: a chat sheet. "Message the team" goes to everyone in the office's Team messages (x-team.js, CS.S.team2) ---------- */
  var TEAM = [['tyler', 'Tyler'], ['sam', 'Sam'], ['ellie', 'Ellie'], ['nicola', 'Nicola']];
  /* the same starting messages as x-team.js, for when the phone is opened before the office has set them up */
  function teamSeed() {
    var n = Date.now(), M = 60000;
    return {
      msgs: [
        { id: 'm1', from: 'ben', to: 'tyler', at: n - 20 * 60 * M, txt: 'Good work getting Ledsham\'s Kippax phase sorted this week.', seen: { tyler: 1 } },
        { id: 'm2', from: 'tyler', to: 'nicola', at: n - 70 * M, job: 'ECO-29030', txt: 'A fridge and two tyres came back in the Ledsham skip. Can you add them to their invoice?', seen: { nicola: 1 } },
        { id: 'm3', from: 'nicola', to: 'tyler', at: n - 64 * M, job: 'ECO-29030', txt: 'Done, on their next invoice with the PO.', seen: { tyler: 1 } },
        { id: 'm4', from: 'ellie', to: 'tyler', at: n - 42 * M, cust: 'c1', txt: 'Whitlow\'s QS wants every November transfer note for Callands. Are they all in?', seen: {} },
        { id: 'm5', from: 'ellie', to: 'all', at: n - 25 * M, txt: 'Heads up, Mersey Valley are a lorry short this afternoon. Anything urgent in WA, give me a shout.', seen: {} },
        { id: 'm6', from: 'sam', to: 'tyler', at: n - 18 * M, job: 'ECO-29048', txt: 'Northway rang about ECO-29048. Is Thursday morning still right for Whitlow\'s grab?', seen: {} }
      ],
      newSups: [], wtn: {}, tpl: {}, wc: [], dismissed: {}, askEvery: 'off'
    };
  }
  function team2() { if (!CS.S.team2) CS.S.team2 = teamSeed(); if (!CS.S.team2.msgs) CS.S.team2.msgs = []; return CS.S.team2; }
  function andList(l) { return l.length < 2 ? l.join('') : l.slice(0, -1).join(', ') + ' and ' + l[l.length - 1]; }
  function onlineLine() {
    var tm = CS.S.cover && CS.S.cover.team; if (!tm) return '';
    var on = [], call = [], out = [];
    TEAM.forEach(function (p) { var t = tm.filter(function (x) { return x.id === (p[0] === 'nicola' ? 'jess' : p[0]); })[0], st = t ? t.st : 'in'; (st === 'in' ? on : st === 'call' ? call : out).push(p[1]); });
    var s = [];
    if (!call.length && !out.length) return 'Everyone is online and had a ping.';
    if (on.length) s.push(andList(on) + ' had a ping.');
    if (call.length) s.push(andList(call) + (call.length === 1 ? ' is' : ' are') + ' on a call and will see it after.');
    if (out.length) s.push(andList(out) + (out.length === 1 ? ' is' : ' are') + ' out. It is waiting for them.');
    return s.join(' ');
  }
  function sendTeam(txt) {
    txt = txt.replace(/^["'“‘]+|["'”’]+$/g, '').trim();
    txt = txt.charAt(0).toUpperCase() + txt.slice(1);
    team2().msgs.push({ id: 'm' + Date.now().toString(36), from: 'ben', to: 'all', at: Date.now(), txt: txt, seen: {} });
    CS.save();
    return { t: 'Sent to the whole team: ' + andList(TEAM.map(function (p) { return p[1]; })) + '. ' + onlineLine(), sent: txt };
  }
  /* ---------- Ask about a customer, a partner, a job, transfer notes or what to chase (run-through 7 Dec, item 35) ---------- */
  function rxEsc(x) { return x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }
  var GENERIC = /\b(ltd|limited|plc|group|construction|groundworks|homes|services|builders|contractors|developments|civils|and|the|skips?|grab|haulage|waste|management|uk)\b/g;
  function findIn(list, lo) {
    var best = null, bl = 0;
    list.forEach(function (x) {
      var n = String(x.name || '').toLowerCase(), core = n.replace(GENERIC, ' ').replace(/\s+/g, ' ').trim();
      [n, core, core.split(' ')[0]].forEach(function (k) { if (k && k.length >= 4 && k.length > bl && new RegExp('\\b' + rxEsc(k) + '\\b').test(lo)) { best = x; bl = k.length; } });
    });
    return best;
  }
  function mins(n) { return n >= 90 ? (Math.round(n / 30) / 2) + ' hours' : n + ' minutes'; }
  function V3all() { try { return PV3() && PV3().all ? PV3().all() : []; } catch (e) { return []; } }
  function custSpend(c) {
    var y = CS.dayDate(0).getFullYear(), all = V3all().filter(function (o) { return o.cust === c.id && o.off <= 0 && CS.dayDate(o.off).getFullYear() === y; });
    var s = sumOf(all), owed = 0, over = 0;
    CS.S.invoices.forEach(function (i) { if (i.cust === c.id && i.status !== 'paid') { owed += i.amount; if (i.due < 0) over += i.amount; } });
    var live = CS.S.jobs.filter(function (j) { return j.cust === c.id && j.status !== 'done'; }).length;
    if (!s.n) return { t: c.name + ' hasn\'t ordered yet this year.' };
    return { t: c.name + ' has spent ' + gbp(s.rev) + ' + VAT with you this year, ' + s.n + ' order' + (s.n === 1 ? '' : 's') + ', ' + gbp(s.m) + ' gross profit (' + pctOf(s.m, s.rev) + '%).',
      rows: [['Owed now', gbp(owed) + (over ? ', ' + gbp(over) + ' overdue' : ', nothing overdue')], ['Live jobs', String(live)], ['Contact', c.contact + (c.terms ? ', ' + c.terms : '')]] };
  }
  function supRank(lo) {
    var L = CS.S.suppliers.filter(function (s) { return s.resp != null && s.jobs; });
    var su = findIn(L, lo);
    if (su) return { t: su.name + ' confirm in ' + mins(su.resp) + ' on average, on time ' + su.onTime + '% of jobs, transfer notes back ' + su.wtn + '% of the time.', rows: [['Jobs with them', String(su.jobs)], ['Contact', su.contact + ', ' + (su.pref === 'wa' ? 'WhatsApp' : 'email')]] };
    var fast = /fast|quick|best|reliable/.test(lo) && !/slow|worst|late/.test(lo);
    L.sort(function (a, b) { return fast ? a.resp - b.resp : b.resp - a.resp; });
    var top = L[0], other = L[L.length - 1];
    return { t: top.name + ' ' + (fast ? 'is the fastest to confirm' : 'is the slowest to confirm') + ': ' + mins(top.resp) + ' on average, on time ' + top.onTime + '% of jobs. ' + (fast ? 'Slowest' : 'Fastest') + ' is ' + other.name + ', ' + mins(other.resp) + '.',
      rows: L.slice(0, 3).map(function (s) { return [s.name, mins(s.resp) + ', ' + s.onTime + '% on time']; }) };
  }
  function jobStatus(id) {
    var j = CS.job(id);
    if (j) {
      var c = CS.cust(j.cust) || {}, su = CS.sup(j.sup) || {}, site = CS.jobSite(j), inv = CS.S.invoices.filter(function (i) { return i.jobs && i.jobs.indexOf(id) >= 0; })[0];
      var st = { booked: 'Sent to ' + su.name + ', waiting for them to confirm. It\'s being chased', confirmed: su.name + ' confirmed it for ' + CS.fmtDay(j.day), onhire: 'On site with the customer since ' + CS.fmtDay(j.day), exchange: 'Exchange booked for ' + CS.fmtDay(j.exDay != null ? j.exDay : j.day), collection: 'Collection booked for ' + CS.fmtDay(j.colDay != null ? j.colDay : j.day), done: 'Done' }[j.status] || ('Booked for ' + CS.fmtDay(j.day));
      var wtn = j.wtn === 'received' ? 'Filed' : j.wtn === 'missing' || j.wtn === 'chased' ? 'Not back yet' + (j.wtn === 'chased' ? ', chased' : '') : j.status === 'done' ? 'On its way' : 'After the job';
      return { t: id + ', ' + CS.jobDesc(j) + ' for ' + c.name + ' at ' + (site.name || site.pc) + '. ' + st + '.',
        rows: [['Partner', su.name + (su.contact ? ', ' + su.contact : '')], ['Day', CS.fmtDay(j.day)], ['Transfer note', wtn], ['Invoice', inv ? inv.id + ', ' + (inv.status === 'paid' ? 'paid' : inv.due < 0 ? (-inv.due) + ' days late' : 'sent') : (c.terms && /account/i.test(c.terms) ? 'Goes after the job' : 'Not raised yet')]].concat(j.po ? [['PO', j.po]] : []), go: ['jobs', 'Open jobs'] };
    }
    var o = V3all().filter(function (x) { return x.id === id; })[0];
    if (!o) return { t: 'I can\'t find ' + id + '. Check the number, or ask "where is" with the customer\'s name.' };
    var oc = CS.cust(o.cust) || {}, os = CS.sup(o.sup) || {};
    return { t: id + ' for ' + oc.name + ' was ' + (o.off < 0 ? 'done on ' + CS.dayDate(o.off).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : 'booked for ' + CS.fmtDay(o.off)) + ' with ' + os.name + ', ' + gbp(o.sell) + ' + VAT.', rows: o.inv ? [['Invoice', o.inv + ', ' + (o.pay === 'paid' ? 'paid' : 'not paid yet')]] : [] };
  }
  function missingNotes() {
    var T = null; try { T = (window.parent && window.parent !== window && window.parent.ECOTEAM) || window.ECOTEAM; } catch (e) { T = window.ECOTEAM || null; }
    if (T && T.missing) {
      var L = T.missing(), g = {};
      L.forEach(function (m) { (g[m[1]] = g[m[1]] || []).push(m); });
      if (!L.length) return { t: 'None. Every transfer note is back and filed.' };
      return { t: L.length + ' job' + (L.length === 1 ? ' is' : 's are') + ' missing a transfer note, from ' + Object.keys(g).length + ' partner' + (Object.keys(g).length === 1 ? '' : 's') + ':',
        rows: Object.keys(g).map(function (k) { var su = CS.sup(k) || {}, w = (T.T && T.T().wtn || {})[k] || {}; return [su.name, g[k].map(function (m) { return m[0]; }).join(', ') + (w.st === 'asked' ? ', asked' : '')]; }) };
    }
    var J = CS.S.jobs.filter(function (j) { return j.wtn === 'missing' || j.wtn === 'chased'; });
    if (!J.length) return { t: 'None. Every transfer note is back and filed.' };
    return { t: J.length + ' job' + (J.length === 1 ? ' is' : 's are') + ' missing a transfer note:', rows: J.slice(0, 5).map(function (j) { return [j.id, (CS.sup(j.sup) || {}).name + ', ' + CS.fmtDay(j.day)]; }) };
  }
  function chaseToday() {
    var F = figs(), rows = [], n = 0;
    var sup = CS.S.jobs.filter(function (j) { return j.status === 'booked'; });
    if (sup.length) { n += sup.length; rows.push(['Partners to confirm, ' + sup.length, sup.map(function (j) { return j.id + ' ' + (CS.sup(j.sup) || {}).name; }).join(', ')]); }
    var q = CS.S.quotes.filter(function (x) { return x.status === 'sent' && x.day <= -3; });
    if (q.length) { n += q.length; rows.push(['Quotes gone quiet, ' + q.length, q.map(function (x) { var c = x.cust ? CS.cust(x.cust) : null; return x.id + (c ? ' ' + c.name : ''); }).join(', ')]); }
    var mn = missingNotes(), mc = /^(\d+) job/.exec(mn.t); if (mc) { n += +mc[1]; rows.push(['Transfer notes, ' + mc[1], mn.rows.map(function (r) { return r[0]; }).join(', ')]); }
    if (F && F.lateL.length) { n += F.lateL.length; rows.push(['Late payers, ' + F.lateL.length, F.lateL.map(function (d) { return d.c.name + ' ' + gbp(d.over); }).join(', ') + '. Nicola has them']); }
    if (!n) return { t: 'Nothing to chase today. Everything is confirmed, back and paid.' };
    return { t: n + ' thing' + (n === 1 ? '' : 's') + ' to chase today:', rows: rows };
  }
  var HELP = 'I can message the whole team for you. Type "message the team" and what you want to say. Or ask about any customer, partner or job number, missing transfer notes, what to chase, jobs today, what is overdue, revenue, gross profit, quotes and top customers.';
  function answer(q) {
    var lo = q.toLowerCase().trim(), tm = /^\s*(?:please\s+)?(?:message|tell)\s+(?:the\s+team|all\s+the\s+team|my\s+team|everyone|everybody)\b[\s:;,.\-]*([\s\S]*)$/i.exec(q);
    if (ui.pend && !tm) { ui.pend = false; if (/^(cancel|stop|no|never ?mind)\b/.test(lo)) return { t: 'OK, nothing sent.' }; return sendTeam(q); }
    if (tm) { if (!tm[1].trim()) { ui.pend = true; return { t: 'What do you want to say to the team? Type it and it goes to everyone, or type cancel.' }; } ui.pend = false; return sendTeam(tm[1]); }
    var st = CS.stats(), F = null;
    function fig() { return F || (F = figs()); }
    var jid = /\beco[\s-]*(\d{5})\b/.exec(lo) || (/\b(job|order|where)\b/.test(lo) && /\b(\d{5})\b/.exec(lo));
    if (jid) return jobStatus('ECO-' + jid[1]);
    if (/transfer note|\bwtns?\b|waste note|duty of care|paperwork/.test(lo)) return missingNotes();
    if (/\bchase|chasing|follow up|following up/.test(lo)) return chaseToday();
    if (/supplier|partner|haulier|confirm/.test(lo) || (findIn(CS.S.suppliers, lo) && !findIn(CS.S.customers, lo))) return supRank(lo);
    var cu = findIn(CS.S.customers, lo);
    if (cu && !/top customers|best customers|biggest customers/.test(lo)) return custSpend(cu);
    if (/overdue|owe|late pay|unpaid|debt|who.*late/.test(lo)) {
      if (!fig()) return { t: HELP };
      return { t: F.overdue ? gbp(F.overdue) + ' is overdue across ' + F.late + ' customer' + (F.late === 1 ? '' : 's') + '. Most overdue:' : 'Nothing overdue. Everyone has paid on time.', rows: F.lateL.slice(0, 3).map(function (d) { return [d.c.name, gbp(d.over) + ', ' + d.worst + ' days']; }), go: F.overdue ? ['money', 'Open late payers'] : null };
    }
    if (/job|deliver|collect|exchange|skip|lorr|on today|today|tomorrow/.test(lo) && /today|tomorrow|on now|this morning|this afternoon/.test(lo)) {
      var dd = /tomorrow/.test(lo) ? 1 : 0, J = CS.S.jobs;
      var del = J.filter(function (j) { return j.day === dd; }).length, ex = J.filter(function (j) { return j.exDay === dd; }).length, col = J.filter(function (j) { return j.colDay === dd; }).length, tot = dd ? st.tomorrow : jobsToday(st.today);
      var wait = J.filter(function (j) { return j.status === 'booked'; }).length;
      return { t: tot + ' job' + (tot === 1 ? '' : 's') + (dd ? ' tomorrow' : ' today, deliveries, swaps and collections across the team') + (dd ? ': ' + del + ' deliver' + (del === 1 ? 'y' : 'ies') + ', ' + ex + ' exchange' + (ex === 1 ? '' : 's') + ' and ' + col + ' collection' + (col === 1 ? '' : 's') : '') + '.' + (wait ? ' ' + wait + ' still waiting on the partner to confirm, being chased.' : ''), go: ['jobs', 'Open jobs'] };
    }
    if (/quote/.test(lo)) { if (!fig()) return { t: HELP }; return { t: F.quotes.length + ' quote' + (F.quotes.length === 1 ? '' : 's') + ' waiting, ' + gbp(F.qVal) + ' of work. ' + F.win + '% won this month.', rows: F.quotes.slice(0, 3).map(function (x) { var c = x.cust ? CS.cust(x.cust) : null; return [x.id + (c ? ', ' + c.name : ''), gbp(x.sell)]; }), go: ['report', 'Open the report'] }; }
    if (/week/.test(lo) && /revenue|sales|turnover|takings|profit|margin|\bgp\b|made|make|do|how|money|last/.test(lo)) { if (!fig()) return { t: HELP }; return { t: 'Last week: ' + gbp(F.wk.rev) + ' from ' + F.wk.n + ' orders, ' + gbp(F.wk.m) + ' gross profit (' + pctOf(F.wk.m, F.wk.rev) + '%).', go: ['report', 'Open the report'] }; }
    if (/profit|margin|\bgp\b/.test(lo)) { if (!fig()) return { t: HELP }; return { t: 'Gross profit ' + gbp(F.cur.s.margin) + ' so far in ' + F.cur.long + ', ' + pctOf(F.cur.s.margin, F.cur.s.rev) + '% of ' + gbp(F.cur.s.rev) + ' sales.', go: ['report', 'Open the report'] }; }
    if (/revenue|sales|turnover|takings|forecast|month|december|january|how.*(doing|going|look)|made|make/.test(lo)) { if (!fig()) return { t: HELP }; return { t: F.cur.long + ' so far: ' + gbp(F.cur.s.rev) + ' from ' + F.cur.s.n + ' orders. Month end at this pace ' + gbp(F.f.est) + ', target ' + gbp(F.target) + '.', go: ['report', 'Open the report'] }; }
    if (/customer|client|best|biggest/.test(lo)) { if (!fig()) return { t: HELP }; return { t: 'Top customers by gross profit over the last 90 days:', rows: F.cl.slice(0, 3).map(function (r) { return [r.c.name, gbpK(r.m) + ', ' + r.n + ' orders']; }), go: ['report', 'Open the report'] }; }
    if (/need|waiting|inbox|approve|review|messages/.test(lo)) { var rv = (CS.S.reviews || []).filter(function (r) { return r.st === 'waiting'; }).length; return { t: st.needs ? st.needs + ' message' + (st.needs === 1 ? '' : 's') + ' with the team, each with a reply written.' + (rv ? ' ' + rv + ' thing' + (rv === 1 ? '' : 's') + ' from the team for your review.' : '') : 'Nothing needs you. Inbox clear.' + (rv ? ' ' + rv + ' thing' + (rv === 1 ? '' : 's') + ' from the team for your review.' : '') }; }
    if (/owed|cash|money in/.test(lo)) { if (!fig()) return { t: HELP }; return { t: gbp(F.owed) + ' owed to you, ' + gbp(F.overdue) + ' of it overdue.', go: ['money', 'Open money'] }; }
    if (/^(hi|hello|hey|morning|afternoon|evening|good (morning|afternoon|evening))\b/.test(lo)) return { t: greeting() + ', Ben. ' + HELP };
    return { t: 'I can\'t answer that one yet. ' + HELP };
  }
  function chatSave() { ui.chat = ui.chat.slice(-40); ssSet('eco-pchat', JSON.stringify(ui.chat)); }
  function chatHtml() {
    var first = { who: 'bot', t: 'Hi Ben. Type "message the team" and your message, and everyone gets it. Or ask me anything about a customer, a partner, a job, transfer notes or what to chase.' };
    return [first].concat(ui.chat).map(function (m) {
      if (m.who === 'me') return '<div class="pcm me"><p>' + h(m.t) + '</p></div>';
      if (m.who === 'wait') return '<div class="pcm bot wait" aria-label="Writing"><p><i></i><i></i><i></i></p></div>';
      return '<div class="pcm bot' + (m.sent ? ' sent' : '') + '"><p>' + (m.sent ? ic('circle-check') : '') + h(m.t) + '</p>' + (m.sent ? '<blockquote>' + h(m.sent) + '</blockquote>' : '') +
        (m.rows && m.rows.length ? '<div class="pcr">' + m.rows.map(function (r) { return '<span' + (String(r[0]).length + String(r[1]).length > 34 ? ' class="st"' : '') + '><b>' + h(r[0]) + '</b><em>' + h(r[1]) + '</em></span>'; }).join('') + '</div>' : '') +
        (m.go ? '<button class="btn sm" data-act="pchatGo" data-v="' + h(m.go[0]) + '">' + h(m.go[1]) + ic('arrow-right') + '</button>' : '') + '</div>';
    }).join('');
  }
  function chatDraw() { var b = document.getElementById('pchatMsgs'); if (!b) return; b.innerHTML = chatHtml(); var q = b.querySelectorAll('.pcm.me'), l = q[q.length - 1]; b.scrollTop = l ? Math.min(b.scrollHeight, l.offsetTop - b.offsetTop - 8) : b.scrollHeight; }   /* the question at the top, so the whole answer shows under it */
  var SUGG = [['Message the team', 'Message the team: '], ['What to chase', 'What do we need to chase today?'], ['Missing notes', 'Which jobs are missing transfer notes?'], ['Slowest partner', 'Which supplier is slowest to confirm?'], ['How\'s the month?', 'How\'s the month going?'], ['What\'s overdue?', 'What\'s overdue?']];
  function threadView(t) {
    if (!t) { ui.thread = null; return V.home(); }
    var p = CS.party(t.party);
    var msgs = t.msgs.map(function (m) { return '<div class="bub ' + (m.dir === 'out' ? 'out' : 'in') + '">' + (t.subject && m === t.msgs[0] ? '<span class="subj">' + h(t.subject) + '</span>' : '') + (m.voice ? '<span class="vtr">' + ic('microphone') + 'Voice note, written out</span>' : '') + h(m.text) + (m.att && m.att.length ? '<div class="att">' + m.att.map(function (a) { return '<button data-act="noop">' + ic(a.t === 'wtn' ? 'certificate' : 'paperclip') + h(a.n) + '</button>'; }).join('') + '</div>' : '') + '<div class="meta">' + CS.clock(m.at) + '</div></div>'; }).join('');
    var o = '<div class="pth"><div class="pback"><button class="iconbtn" data-act="back" aria-label="Back">' + ic('chevron-left') + '</button>' + av(p.name, t.party.type) + '<span><b>' + h(p.name) + '</b><small>' + h(p.sub) + ' · ' + CS.chName(t.ch) + '</small></span></div><div class="msgs">' + msgs + '</div>';
    var d = ui.done[t.id];
    if (d) return o + '<div class="pdone"><h3>' + ic('circle-check') + 'Done</h3>' + d.map(function (s, i) { return '<div class="st" style="animation-delay:' + (i * 0.25) + 's">' + ic('check') + '<span>' + h(s) + '</span></div>'; }).join('') + '<button class="btn pri" data-act="nextOne" style="margin-top:6px">' + ic('arrow-right') + 'Next one</button></div></div>';
    if (t.done) return o + '<div class="acard"><b>Done</b><span class="muted" style="font-size:13px">Nothing waiting here.</span></div></div>';
    if (ui.reading[t.id]) return o + '<div class="acard"><div class="reading" style="padding:4px"><div class="rl"><span class="dot"></span>Reading it, checking rates, writing your reply</div><div class="skel" style="width:80%"></div><div class="skel" style="width:60%"></div></div></div></div>';
    return o + '<div class="acard"><span class="muted" style="font-size:13px">The team handles this from the office. Viewing only.</span></div></div>';
  }

  function open(id) {
    var t = CS.thread(id); ui.thread = id; delete ui.done[id];
    if (t.fresh && !t.done) { ui.reading[id] = true; t.fresh = false; t.unread = false; CS.save(); setTimeout(function () { delete ui.reading[id]; render(); }, 1100); }
    else if (t.unread) { t.unread = false; CS.save(); }
    render(); window.scrollTo(0, 0);
  }
  var A = {
    tab: function (el) { ui.tab = el.dataset.v; ui.thread = null; render(); window.scrollTo(0, 0); },
    open: function (el) { open(el.dataset.id); },
    back: function () { ui.thread = null; render(); },
    nextOne: function () { var n = sorted().filter(needsYou)[0]; if (n) open(n.id); else { ui.thread = null; ui.tab = 'home'; render(); toast('All clear', 'circle-check'); } },
    ptheme: function () { S.settings.theme = S.settings.theme === 'dark' ? 'light' : 'dark'; CS.commit(); },
    noop: function () { toast('Attachment stored on the job', 'paperclip'); },
    closeL: function () { document.getElementById('layer').innerHTML = ''; },
    apOpen: function (el) {
      var r = apGet(el.dataset.id); if (!r) return;
      if (r.st === 'waiting' && !r.seen) { r.seen = Date.now(); CS.save(); render(); }
      var done = r.st !== 'waiting';
      document.getElementById('layer').innerHTML = '<div class="scrim" data-act="closeL"></div><div class="psheet pap-sh" role="dialog" aria-label="' + h(r.title) + '"><div class="psh-hd"><span class="psh-ic">' + ic('check') + '</span><span class="psh-t"><b>' + h(r.kind) + '</b><small>From ' + h(WHO[r.from] || r.from) + ' \u00b7 ' + agoP(r.at) + '</small></span><button class="iconbtn" data-act="closeL" aria-label="Close">' + ic('x') + '</button></div>' +
        '<div class="pap-bd"><b class="pap-t">' + h(r.title) + '</b><p>' + h(r.why) + '</p><dl>' + (r.detail || []).map(function (x) { return '<dt>' + h(x[0]) + '</dt><dd>' + h(x[1]) + '</dd>'; }).join('') + '</dl>' +
        (r.notes.length ? r.notes.map(function (n) { return '<p class="pap-nt"><b>' + h(WHO[n[0]] || n[0]) + ':</b> ' + h(n[1]) + '</p>'; }).join('') : '') +
        '<small class="pap-s ' + (done ? (r.st === 'approved' ? 'ok' : 'no') : 'seen') + '">' + ic(done ? 'circle-check' : 'eye') + h(apSees(r)) + '</small></div>' +
        (done ? '' : '<div class="pap-b sh"><button class="btn pri" data-act="apDo" data-id="' + r.id + '" data-v="approved">' + ic('check') + 'Approve</button><button class="btn" data-act="apDo" data-id="' + r.id + '" data-v="declined">' + ic('x') + 'Decline</button><button class="btn" data-act="apNote" data-id="' + r.id + '">' + ic('message') + 'Add note</button></div>') + '</div>';
    },
    apDo: function (el) {
      var r = apGet(el.dataset.id); if (!r || r.st !== 'waiting') return;
      r.st = el.dataset.v === 'declined' ? 'declined' : 'approved'; r.by = 'ben'; r.ans = Date.now(); if (!r.seen) r.seen = r.ans;
      r.log = r.log || []; r.log.push({ at: r.ans, who: 'ben', what: r.st === 'approved' ? 'Approved' : 'Declined', src: 'phone' });
      A.closeL(); CS.commit(); render();
      toast((r.st === 'approved' ? 'Approved. ' : 'Declined. ') + h(WHO[r.from] || r.from) + ' has been told, and it\'s logged.', r.st === 'approved' ? 'check' : 'x');
    },
    apNote: function (el) {
      var r = apGet(el.dataset.id); if (!r) return; if (!r.seen) { r.seen = Date.now(); CS.save(); }
      document.getElementById('layer').innerHTML = '<div class="scrim" data-act="closeL"></div><div class="psheet pap-sh note" role="dialog" aria-label="Add a note"><div class="psh-hd"><span class="psh-ic">' + ic('message') + '</span><span class="psh-t"><b>Add a note for ' + h(WHO[r.from] || r.from) + '</b><small>' + h(r.title) + '</small></span><button class="iconbtn" data-act="closeL" aria-label="Close">' + ic('x') + '</button></div>' +
        '<div class="pap-bd"><textarea id="apTxt" rows="4" placeholder="For example: OK at 10%, not 8%" aria-label="Your note"></textarea></div><div class="pap-b sh"><button class="btn pri" data-act="apNoteGo" data-id="' + r.id + '">' + ic('send') + 'Send note</button></div></div>';
      setTimeout(function () { var t = document.getElementById('apTxt'); if (t) t.focus(); }, 60);
    },
    apNoteGo: function (el) {
      var r = apGet(el.dataset.id), t = String((document.getElementById('apTxt') || {}).value || '').trim(); if (!r) return; if (!t) { toast('Write the note first', 'alert'); return; }
      r.notes.push(['ben', t]); A.closeL(); CS.commit(); render(); toast('Note sent to ' + h(WHO[r.from] || r.from) + '. It stays waiting for your answer.', 'send');
    },
    pdOne: function (el) { var x = benNeeds().filter(function (y) { return y.id === el.dataset.id; })[0]; if (!x || x.st === 'sent') return; x.st = 'sent'; x.sentAt = hmOf(Date.now()); CS.commit(); render(); toast('Sent to ' + h(String(x.to).split(' ')[0]) + ' at ' + x.sentAt + '.', 'send'); },
    pdAll: function () { var L = benNeeds().filter(function (y) { return y.st !== 'sent'; }); if (!L.length) return; L.forEach(function (x) { x.st = 'sent'; x.sentAt = hmOf(Date.now()); x.doneBy = 1; }); CS.commit(); render(); toast('All ' + L.length + ' done, most important first.', 'circle-check'); },
    apPush: function () { var p = document.getElementById('ppush'); if (p) p.remove(); ui.tab = 'approve'; ui.thread = null; render(); window.scrollTo(0, 0); },
    pper: function (el) { ui.per = el.dataset.v === 'week' ? 'week' : 'month'; ssSet('eco-pper', ui.per); render(); },
    pask: function () {
      ui.pend = false;
      document.getElementById('layer').innerHTML = '<div class="scrim" data-act="closeL"></div><div class="psheet" role="dialog" aria-label="Ask Eco-Cycle"><div class="psh-hd"><span class="psh-ic">' + ic('sparkles') + '</span><span class="psh-t"><b>Ask Eco-Cycle</b><small>Message the team, or ask about the business</small></span><button class="iconbtn" data-act="closeL" aria-label="Close">' + ic('x') + '</button></div>' +
        '<div class="psh-msgs" id="pchatMsgs"></div><div class="psh-sg">' + SUGG.map(function (x, i) { return '<button class="pk sm" data-act="pchatSugg" data-i="' + i + '">' + h(x[0]) + '</button>'; }).join('') + '</div>' +
        '<div class="psh-in"><input id="pchatIn" placeholder="Ask anything" autocomplete="off" enterkeyhint="send" aria-label="Type a message or a question"><button class="btn pri" data-act="pchatSend" aria-label="Send">' + ic('send') + '</button></div></div>';
      chatDraw(); setTimeout(function () { var i = document.getElementById('pchatIn'); if (i) i.focus(); }, 60);
    },
    pchatSugg: function (el) { var x = SUGG[+el.dataset.i], i = document.getElementById('pchatIn'); if (!x || !i) return; if (/: $/.test(x[1])) { i.value = x[1]; i.focus(); i.setSelectionRange(i.value.length, i.value.length); return; } i.value = x[1]; A.pchatSend(); },
    pchatSend: function () {
      var i = document.getElementById('pchatIn'), q = (i && i.value || '').trim(); if (!q) { if (i) i.focus(); return; }
      i.value = ''; ui.chat.push({ who: 'me', t: q });
      var a = answer(q); a.who = 'bot';
      ui.chat.push({ who: 'wait' }); chatSave(); chatDraw();
      setTimeout(function () { ui.chat = ui.chat.filter(function (m) { return m.who !== 'wait'; }); ui.chat.push(a); chatSave(); chatDraw(); }, 450);
      i.focus();
    },
    pchatGo: function (el) { A.closeL(); ui.tab = el.dataset.v; ui.thread = null; render(); window.scrollTo(0, 0); },
  };
  window.ECOASK = { answer: function (q) { S = CS.S; return answer(q); } };
  if (ASKONLY) return;
  document.addEventListener('click', function (e) { var el = e.target.closest('[data-act]'); if (!el) return; var a = el.getAttribute('data-act'); if (A[a]) { e.preventDefault(); A[a](el); } });
  document.addEventListener('input', function (e) { var el = e.target; if (el.dataset.draft != null) { var t = CS.thread(el.dataset.id); t.edits = t.edits || {}; t.edits[el.dataset.draft] = el.value; CS.save(); } });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') A.closeL(); if (e.key === 'Enter' && e.target.id === 'pchatIn') { e.preventDefault(); A.pchatSend(); } });
  CS.on(function () { var ae = document.activeElement; if (ae && ae.tagName === 'TEXTAREA') return; render(); });
  setInterval(function () { var ck = document.getElementById('pclk'); if (ck) { var t = clocks(); if (ck.textContent !== t) ck.textContent = t; } }, 1000);
  setInterval(function () { var got = CS.tick({ runLive: !params.get('embed') }); if (got.length) { got.forEach(function (t) { toast('New ' + CS.chName(t.ch) + ' from ' + h(CS.party(t.party).name), chIcon(t.ch)); }); render(); } }, 1000);
  render();
  /* the push Ben gets on his phone when someone needs his OK */
  setTimeout(function () {
    var w = apWaiting()[0]; if (!w || ui.tab === 'approve' || document.getElementById('ppush') || /[?&]push=0/.test(location.search)) return;
    var el = document.createElement('button'); el.id = 'ppush'; el.className = 'ppush'; el.setAttribute('data-act', 'apPush');
    el.innerHTML = '<span class="ppush-i">' + ic('bell') + '</span><span><b>' + h(WHO[w.from] || w.from) + ' needs your OK</b><small>' + h(w.kind) + ': ' + h(w.title) + '</small></span>';
    document.body.appendChild(el); setTimeout(function () { if (el.parentNode) el.remove(); }, 9000);
  }, 1800);
})();
