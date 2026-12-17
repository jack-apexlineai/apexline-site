/* Kestrel Skips sample yard: the menu holds the main things only, plus the money found card, the one-roof and Defra lines,
   and the partner page. Every other page still opens from a link, it is just off the menu. Loaded last. */
(function go(n) {
  if (!(window.DSGY4R && window.DSGWASTEIN && window.DSGBRIDGE && window.DSGY3)) { if ((n || 0) < 200) setTimeout(function () { go((n || 0) + 1); }, 50); return; }
  var UI = window.DSGUI, CS = window.CS, YC = window.DSGYC; if (!UI || !UI.VIEWS || !CS || !YC) return;
  var V = UI.V, A = UI.A, h = CS.esc, ic = window.ic;
  function money(n, p) { return CS.money(n, p); }
  function Y() { return YC.ensure(CS.S, CS); }
  function save() { CS.save(); }
  function q(s) { return document.querySelector(s); }
  function toast(t, i) { var b = q('#toasts'); if (!b) return; var el = document.createElement('div'); el.className = 'toast'; el.innerHTML = ic(i || 'circle-check') + '<span>' + t + '</span>'; b.appendChild(el); setTimeout(function () { el.style.opacity = '0'; setTimeout(function () { el.remove(); }, 400); }, 4200); }

  /* ---------- partner page in the menu ---------- */
  if (!UI.VIEWS.some(function (v) { return v.k === 'partner'; })) UI.VIEWS.push({ k: 'partner', g: 'Partner', n: 'Partner', ic: 'users', sub: 'Yards you have sent us, where each one is, and your commission' });
  var KEEP = { home: 1, inbox: 1, bookings: 1, plan: 1, skips: 1, permits: 1, tracking: 1, customers: 1, quotes: 1, credit: 1, cash: 1, prices: 1, wastein: 1, driver: 1, tickets: 1, defra: 1, orders: 1, history: 1, partner: 1 };
  UI.VIEWS.forEach(function (v) { v.hide = !KEEP[v.k]; });
  YC.syncSizes(Y());

  /* Reset the demo: reload after, so every set-up step runs again on the fresh sample data */
  if (A && typeof A.reset === 'function' && !A.reset.ks) { var r0 = A.reset; A.reset = function () { var o = r0.apply(this, arguments); setTimeout(function () { location.reload(); }, 60); return o; }; A.reset.ks = 1; }

  /* ---------- MONEY FOUND on Home: what would have slipped through ---------- */
  function seedFound(y) {
    if (y.ksUnbilled) return y.ksUnbilled;
    return (y.ksUnbilled = [
      { id: 'KS-3088', cust: 'c4', what: '8 yard delivery, done Thursday, signed for, never invoiced', amt: 320 },
      { id: 'KS-3094', cust: 'c6', what: 'Wait and load, 45 minutes over the 30 included', amt: 75 }
    ]);
  }
  function found() {
    var y = Y(), L = [], un = seedFound(y).filter(function (x) { return !x.done; });
    if (un.length) L.push({ k: 'jobs', t: 'Finished jobs not invoiced', d: un.length + ' jobs: ' + un.map(function (x) { return x.id; }).join(', '), amt: un.reduce(function (a, x) { return a + x.amt; }, 0), b: '<button class="btn sm pri" data-act="ksInvUn">' + ic('receipt') + 'Invoice them</button>' });
    var od = (y.onsite || []).filter(function (o) { return !o.booked && !o.rental && -o.since > o.hire; });
    if (od.length) L.push({ k: 'rent', t: 'Overdue skips not charged rental', d: od.length + ' skips past their ' + YC.prices(y).hireDays + ' days, at ' + money(20) + ' a week', amt: od.reduce(function (a, o) { return a + Math.max(1, Math.ceil((-o.since - o.hire) / 7)) * 20; }, 0), b: '<button class="btn sm" data-act="go" data-v="skips">' + ic('skip') + 'See them</button>' });
    var wc = y.wc || {};
    (y.jobs || []).filter(function (j) { return j.perT && j.status === 'done' && wc[j.id] && wc[j.id].status === 'new'; }).forEach(function (j) {
      L.push({ k: 'ton', t: 'Grab tonnage not charged', d: j.id + ', mixed waste grab, ' + YC.custName(CS.S, j.cust), amt: j.price, b: '<button class="btn sm" data-act="ywcRaise" data-id="' + h(j.id) + '">' + ic('receipt') + 'Raise invoice</button>' });
    });
    return L;
  }
  function foundCard() {
    var L = found(), tot = L.reduce(function (a, x) { return a + x.amt; }, 0);
    return '<section class="card ykfound" id="ksFound"><div class="yh-rh"><h3>' + ic('search') + 'Money found</h3><small class="muted">Things that would have slipped through. One tap each</small></div>' +
      (L.length ? '<div class="ykf-tot"><b>' + money(tot) + '</b><span>+ VAT found this week</span></div>' + L.map(function (x) { return '<div class="ykf-r" data-k="' + x.k + '"><span class="bd"><b>' + h(x.t) + ' · ' + money(x.amt) + '</b><small>' + h(x.d) + '</small></span>' + x.b + '</div>'; }).join('')
        : '<p class="muted" style="margin:0">' + ic('circle-check') + ' Nothing slipping through. Every finished job is invoiced, every overdue skip is on rental.</p>') + '</section>';
  }
  A.ksInvUn = function () {
    var y = Y(), s = CS.S, L = seedFound(y).filter(function (x) { return !x.done; }), n = 0;
    L.forEach(function (x) { var id = 'INV-' + String(x.id).replace(/\D/g, ''); if (!s.invoices.some(function (i) { return i.id === id; })) s.invoices.unshift({ id: id, cust: x.cust, amount: x.amt, issued: 0, due: 30, status: 'unpaid', jobs: [], what: x.what }); x.done = true; n += x.amt; });
    y.v++; save(); UI.render(); toast(L.length + ' invoices raised, ' + money(n) + ' + VAT. In your accounts package and on credit control', 'receipt');
  };
  var home0 = V.home;
  V.home = function () {
    var html = home0.apply(this, arguments), box = document.createElement('div'); box.innerHTML = html;
    var t = box.querySelector('[data-tile]'), grid = t && t.parentNode;
    if (grid && grid.parentNode) grid.insertAdjacentHTML('beforebegin', foundCard()); else box.insertAdjacentHTML('beforeend', foundCard());
    return box.innerHTML;
  };

  /* ---------- Tickets and WTNs: one roof, for good ---------- */
  var tk0 = V.tickets;
  V.tickets = function () { return '<div class="ycr ok ykroof" id="ksRoof">' + ic('archive') + '<span><b>Every ticket, transfer note and delivery note, under one roof, for good.</b> Made by themselves from the job, kept permanently, and found in seconds by customer, site, reg or date. Nothing on paper, nothing lost in a cab.</span></div>' + tk0.apply(this, arguments); };

  /* ---------- Defra: the line Barrie can repeat ---------- */
  var df0 = V.defra;
  V.defra = function () { return '<div class="ycr ok ykdefra" id="ksDefra">' + ic('shield-check') + '<span><b>We\'re set up with Defra to send records straight into their system, and pass all 14 of their tests.</b> Every load in and out is ready to go the day digital waste tracking starts.</span></div>' + df0.apply(this, arguments); };

  /* ---------- PARTNER: referred yards, stage, commission ---------- */
  var STAGES = ['Intro made', 'Call booked', 'Shown the system', 'Building', 'Live'];
  function rate(build) { return build > 15000 ? 0.175 : build > 10000 ? 0.15 : 0.10; }
  function seedP(y) {
    if (y.ksPartner) return y.ksPartner;
    return (y.ksPartner = [
      { n: 'Norvale Recycling', town: 'Hull', stage: 4, build: 16000, month: 800, live: 5 },
      { n: 'Fenbridge Skip Hire', town: 'Peterborough', stage: 4, build: 12500, month: 650, live: 3 },
      { n: 'Calder Valley Waste', town: 'Halifax', stage: 3, build: 9500, month: 450, live: 0 },
      { n: 'Marshgate Skips', town: 'Ipswich', stage: 2, build: 11000, month: 550, live: 0 },
      { n: 'Tor Recycling', town: 'Exeter', stage: 1, build: 0, month: 0, live: 0, when: 'Tue' },
      { n: 'Oakmere Waste', town: 'Stoke-on-Trent', stage: 0, build: 0, month: 0, live: 0 }
    ]);
  }
  function calc(r) { var p = r.build ? rate(r.build) : 0, bc = r.build * p, mc = r.month * p, paid = (r.stage === 4 ? bc : 0) + mc * Math.min(12, r.live); return { p: p, bc: bc, mc: mc, paid: paid, left: r.stage === 4 ? Math.max(0, 12 - r.live) : 12 }; }
  function pct(p) { return (Math.round(p * 1000) / 10) + '%'; }
  V.partner = function () {
    var L = seedP(Y()), C = L.map(calc), paid = C.reduce(function (a, c) { return a + c.paid; }, 0), monthNow = L.reduce(function (a, r, i) { return a + (r.stage === 4 && r.live < 12 ? C[i].mc : 0); }, 0);
    var pipe = L.reduce(function (a, r, i) { return a + (r.stage === 3 ? C[i].bc + C[i].mc * 12 : 0); }, 0), live = L.filter(function (r) { return r.stage === 4; }).length;
    return '<div class="ykpis"><div class="card kpi hero"><small>' + ic('pound') + 'Commission paid so far</small><b id="ksPaid">' + money(paid) + '</b><span class="d">from ' + live + ' live yards</span></div>' +
      '<div class="card kpi"><small>' + ic('calendar') + 'Coming in each month</small><b>' + money(monthNow, true) + '</b><span class="d">your share of their monthly, first 12 months</span></div>' +
      '<div class="card kpi"><small>' + ic('trending-up') + 'On its way</small><b>' + money(pipe) + '</b><span class="d">yards being built now, build and 12 months</span></div>' +
      '<div class="card kpi"><small>' + ic('users') + 'Yards sent</small><b>' + L.length + '</b><span class="d">' + live + ' live, ' + (L.length - live) + ' on their way</span></div></div>' +
      '<section class="card ykp-yards"><div class="yh-rh"><h3>' + ic('users') + 'Your yards</h3><small class="muted">Where each one is, and what it has paid you</small></div><div class="tw"><table class="t ytab ykp-t"><thead><tr><th>Yard</th><th>Stage</th><th class="r">Build fee</th><th class="r">Rate</th><th class="r">On the build</th><th class="r">Each month</th><th class="r">Paid to you</th></tr></thead><tbody>' +
      L.map(function (r, i) { var c = C[i]; return '<tr><td><b>' + h(r.n) + '</b><small class="muted">' + h(r.town) + '</small></td><td><span class="ykp-st">' + STAGES.map(function (s0, k) { return '<i class="' + (k <= r.stage ? 'on' : '') + '" title="' + s0 + '"></i>'; }).join('') + '</span><small>' + STAGES[r.stage] + (r.when ? ', ' + h(r.when) : '') + (r.stage === 4 ? ', month ' + r.live + ' of 12' : '') + '</small></td>' +
        '<td class="r num">' + (r.build ? money(r.build) : '<span class="muted">To quote</span>') + '</td><td class="r num">' + (r.build ? pct(c.p) : '') + '</td><td class="r num">' + (r.build ? money(c.bc) + (r.stage === 4 ? '' : '<small class="muted">when live</small>') : '') + '</td><td class="r num">' + (r.month ? money(c.mc, true) : '') + '</td><td class="r num"><b>' + (c.paid ? money(c.paid, true) : '') + '</b></td></tr>'; }).join('') + '</tbody></table></div></section>' +
      '<div class="ykp-two"><section class="card"><div class="yh-rh"><h3>' + ic('pound') + 'How you are paid</h3></div>' +
      '<div class="ykp-tier"><div><b>10%</b><small>Build fee up to ' + money(10000) + '</small></div><div><b>15%</b><small>' + money(10000) + ' to ' + money(15000) + '</small></div><div><b>17.5%</b><small>Over ' + money(15000) + '</small></div></div>' +
      '<p class="muted" style="margin:10px 0 0">The same percentage on their monthly fee for the first 12 months. Paid when the yard pays.</p></section>' +
      '<section class="card" id="ksRefer"><div class="yh-rh"><h3>' + ic('plus') + 'Send a yard</h3><small class="muted">We take it from here and keep you posted</small></div>' +
      '<div class="ykp-f"><input id="ksRefN" placeholder="Yard name" aria-label="Yard name"><input id="ksRefT" placeholder="Town" aria-label="Town"><button class="btn pri" data-act="ksRefer">' + ic('send') + 'Send it over</button></div></section></div>';
  };
  A.ksRefer = function () {
    var n = String((q('#ksRefN') || {}).value || '').trim(), t = String((q('#ksRefT') || {}).value || '').trim();
    if (!n) { toast('Put the yard name in', 'alert'); return; }
    seedP(Y()).push({ n: n, town: t || 'Town to confirm', stage: 0, build: 0, month: 0, live: 0 }); Y().v++; save(); UI.render(); toast(h(n) + ' added. Intro made, we will be in touch with them this week', 'circle-check');
  };

  if (typeof UI.render === 'function') UI.render('menu');
})();
