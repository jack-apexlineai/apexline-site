/* Jack's hidden step menu, for running the call from this window alone (one screen, no guide).
   Open it: press the ` key (or §), or click the logo top left three times quickly.
   ] = next step, [ = step back (not while typing in a box). Each step sends the same action the guide sends,
   so it behaves exactly as the guide's Next button. Start fresh needs two taps so a slip can't wipe the run. */
(function () {
  /* the run (Jack, 15 Dec): Open, then A the control room and his overnight report, B the setup (how each person writes,
     price lists, his rules), C hands-free through each person's Needs you today, D partners and customers. A pause for
     questions after each block, his questions, then the price. After the price, the If he asks screens. */
  var STEPS = [
    ['open', 'Open: his three asks', 'home', null, 'Open'],
    ['home', 'Control room', 'mdHome', [['For your review', 'mdReview'], ['Monday brief', 'mdBrief']], 'A. Your business'],
    ['benpack', 'Overnight report', 'rnBen', [['What needs Ben today', 'ndBen']], 'A. Your business'],
    ['style', 'It learns how each person writes', 'rnStyle', null, 'B. Set up once'],
    ['supin', 'Your price lists', 'rnSupIn', null, 'B. Set up once'],
    ['rules', 'Your rules', 'apSettings', null, 'B. Set up once'],
    ['tylerneeds', 'Tyler: Needs you today', 'ndTyler', null, 'C. Then it runs'],
    ['ordersmsg', 'Bookings by message', 'rnOrders', null, 'C. Then it runs'],
    ['nicolaneeds', 'Nicola: Needs you today', 'ndNicola', null, 'C. Then it runs'],
    ['partnerportal', 'Partner portal', 'rnPartner', [['Calderway, transfer notes', 'rnPartnerDocs']], 'D. Partners and customers'],
    ['custportal', 'Customer portal', 'portal', null, 'D. Partners and customers'],
    ['his', 'His questions (stop sharing)', 'home', null, 'His questions, then the price'],
    ['start', 'The price (stop sharing)', 'home', null, 'His questions, then the price'],
    ['benneeds', 'Ben: Needs you today', 'ndBen', null, 'If he asks'],
    ['benmorning', 'The office runs itself', 'rnBenMorning', null, 'If he asks'],
    ['tylerrun', 'Tyler\'s day, worked through', 'rnTyler', null, 'If he asks'],
    ['nicolahf', 'Nicola\'s finance, worked through', 'rnNicola', null, 'If he asks'],
    ['money', 'Invoiced, chased, paid', 'creditctl', [['Held on credit', 'credit'], ['Chasing list', 'chasing'], ['Bill check', 'bills']], 'If he asks'],
    ['holly', 'Holly\'s email', 'holly', [['Make Holly answer now', 'hollyBook']], 'If he asks'],
    ['bundle', 'A whole site in one WhatsApp', 'ecoBundle', null, 'If he asks'],
    ['profitrun', 'Profit per person', 'ecoProfit', null, 'If he asks'],
    ['tylerout', 'Tyler\'s out', 'coverTylerStep', [['A customer messages Tyler', 'coverCraig'], ['Nobody picks up', 'coverEscalate']], 'If he asks'],
    ['benout', 'Ben\'s out', 'coverBenStep', [['£40k tender comes in', 'coverTender'], ['Tyler\'s back', 'coverBack']], 'If he asks'],
    ['thailand', 'Beach in Thailand', 'apPhone', [['What it may do', 'apSettings'], ['AI usage', 'apMeter']], 'If he asks'],
    ['partners', 'Nobody covers it', 'ecoNoCover', [['Search now', 'ecoWebFind']], 'If he asks'],
    ['notraining', 'How to, no training', 'htDemo', [['How to, supplier inbox', 'htSupin']], 'If he asks']
  ];
  var RUNLEN = 13;   /* ] stops at the price; the rest are picked from the menu */
  var KEY = 'eco-4b-menu-i', bc = null;
  try { bc = new BroadcastChannel('eco-4b-guide'); } catch (e) {}
  function cur() { var n = parseInt(localStorage.getItem(KEY), 10); return isNaN(n) ? -1 : n; }
  function setCur(n) { try { localStorage.setItem(KEY, String(n)); } catch (e) {} }
  function send(act) {
    /* the same message the guide sends: presenter.js and every listener on the channel pick it up */
    if (bc) { try { bc.postMessage({ type: 'run', act: act }); return; } catch (e) {} }
    if (window.ECOG) window.ECOG.run(act);
  }
  function go(n) { if (n < 0 || n >= STEPS.length) return; setCur(n); send(STEPS[n][2]); paint(); }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }

  var css = document.createElement('style');
  css.textContent =
    '#xmenu{position:fixed;left:12px;bottom:12px;z-index:99999;width:300px;max-height:calc(100vh - 24px);overflow:auto;background:#141b2d;color:#fff;border-radius:12px;box-shadow:0 12px 40px rgba(0,0,0,.35);font:13px/1.3 system-ui,-apple-system,sans-serif;padding:8px;display:none}' +
    '#xmenu.on{display:block}#xmenu .xm-h{display:flex;gap:6px;align-items:center;padding:2px 2px 8px}#xmenu .xm-h b{flex:1;font-size:12px;opacity:.7;font-weight:600}' +
    '#xmenu button{font:inherit;color:inherit;background:none;border:0;cursor:pointer;text-align:left}' +
    '#xmenu .xm-s{display:flex;width:100%;gap:8px;padding:6px 8px;border-radius:8px}#xmenu .xm-s:hover{background:rgba(255,255,255,.08)}' +
    '#xmenu .xm-s i{font-style:normal;opacity:.55;min-width:18px}#xmenu .xm-s.cur{background:#3b5bdb}' +
    '#xmenu .xm-x{display:flex;flex-wrap:wrap;gap:4px;padding:2px 8px 6px 34px}#xmenu .xm-x button{background:rgba(255,255,255,.12);border-radius:6px;padding:3px 7px;font-size:12px}' +
    '#xmenu .xm-d{font-size:11px;opacity:.6;text-transform:uppercase;letter-spacing:.06em;padding:8px 8px 3px;margin-top:4px}' +
    '#xmenu .xm-b{background:rgba(255,255,255,.12)!important;border-radius:7px;padding:5px 9px!important;font-size:12px}#xmenu .xm-b.arm{background:#c92a2a!important}';
  document.head.appendChild(css);
  var box = document.createElement('div'); box.id = 'xmenu'; box.setAttribute('aria-hidden', 'true');
  document.body.appendChild(box);
  var armed = 0;
  function paint() {
    var c = cur();
    box.innerHTML = '<div class="xm-h"><b>Jump to</b><button class="xm-b" data-xm="prev">[ Back</button><button class="xm-b" data-xm="next">Next ]</button><button class="xm-b' + (armed ? ' arm' : '') + '" data-xm="fresh">' + (armed ? 'Tap again' : 'Start fresh') + '</button><button class="xm-b" data-xm="shut">×</button></div>' +
      STEPS.map(function (s, i) {
        return (i && s[4] !== STEPS[i - 1][4] ? '<div class="xm-d">' + esc(s[4]) + '</div>' : '') + '<button class="xm-s' + (i === c ? ' cur' : '') + '" data-xi="' + i + '"><i>' + (i + 1) + '</i><span>' + esc(s[1]) + '</span></button>' +
          (i === c && s[3] ? '<div class="xm-x">' + s[3].map(function (x) { return '<button data-xa="' + x[1] + '">' + esc(x[0]) + '</button>'; }).join('') + '</div>' : '');
      }).join('');
  }
  function show(on) { box.classList.toggle('on', on); if (on) { armed = 0; paint(); } }
  box.addEventListener('click', function (e) {
    var t = e.target.closest('button'); if (!t) return;
    var i = t.getAttribute('data-xi'), a = t.getAttribute('data-xa'), m = t.getAttribute('data-xm');
    if (i !== null) { show(false); go(+i); return; }   /* closes; open it again to see that step's extra buttons under it */
    if (a) { send(a); show(false); return; }
    if (m === 'next') { if (cur() + 1 < RUNLEN) go(cur() + 1); }
    else if (m === 'prev') go(Math.max(0, cur() - 1));
    else if (m === 'shut') show(false);
    else if (m === 'fresh') {
      if (!armed) { armed = 1; paint(); setTimeout(function () { if (armed) { armed = 0; paint(); } }, 3000); return; }
      armed = 0; setCur(-1); send('reset'); paint();
    }
  });
  function typing(t) { return t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName)); }
  document.addEventListener('keydown', function (e) {
    if (e.metaKey || e.ctrlKey || e.altKey || typing(e.target)) return;
    if (e.key === '`' || e.key === '§') { e.preventDefault(); show(!box.classList.contains('on')); }
    else if (e.key === ']') { e.preventDefault(); if (cur() + 1 < RUNLEN) go(cur() + 1); }
    else if (e.key === '[') { e.preventDefault(); go(Math.max(0, cur() - 1)); }
  }, true);
  /* three quick clicks on the logo also open it */
  var taps = [];
  document.addEventListener('click', function (e) {
    if (!e.target.closest || !e.target.closest('.logo')) return;
    var now = Date.now(); taps = taps.filter(function (t) { return now - t < 900; }); taps.push(now);
    if (taps.length >= 3) { taps = []; show(true); }
  }, true);
  window.ECOMENU = { run: RUNLEN, steps: STEPS, go: go, show: show, cur: cur };
})();
