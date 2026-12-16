/* Jack's hidden step menu, for running the call from this window alone (one screen, no guide).
   Open it: press the ` key (or §), or click the logo top left three times quickly.
   ] = next step, [ = step back (not while typing in a box). Each step sends the same action the guide sends,
   so it behaves exactly as the guide's Next button. Start fresh needs two taps so a slip can't wipe the run. */
(function () {
  /* the run (Jack, 15 Dec, final): only what Ben asked for on 8 Dec, in his words, grouped by login (Ben, then Tyler,
     then Nicola) so nobody is switched back and forth. Each step is labelled with the menu path on screen and one cue line.
     Step shape: [id, label, action, extra buttons, block, login tag, cue, number shown]. ] walks the run in this order. */
  var STEPS = [
    ['open', 'Open: his asks A to G (no share)', 'home', [['Show what he asked for', 'xmAsks']], 'Open', '', 'Read his asks back in his words. Still the list? Then share.', '1'],
    ['neworder', 'New order (pink button): one screen', 'xmOrder', null, 'Ben', 'BEN', 'You said "just one screen": PO to the supplier, invoice to the customer.', '2'],
    ['supin', 'Money > Supplier inbox: price list, then partner invoice', 'rnSupIn', null, 'Ben', 'BEN', 'You said "email it to an email address and it just does it all".', '3'],
    ['partnerportal', 'Suppliers > Partner portal: Confirm', 'rnPartner', [['Calderway, transfer notes', 'rnPartnerDocs']], 'Ben', 'BEN', 'You said "if it matches the PO, it just processes it". Tickets come in here.', '4'],
    ['partnerdocs', 'Calderway: transfer notes, one file', 'rnPartnerDocs', null, 'Ben', 'BEN', 'You said matched and processed. One file: split, matched to the PO, filed.', '4b'],
    ['custportal', 'Customers > Customer portal: waste and carbon', 'xmPortal', null, 'Ben', 'BEN', 'You said "how much you diverted from landfill". Weights, tickets, WTNs to download.', '5'],
    ['benpack', 'Work > Hands-free: overnight report', 'rnBen', null, 'Ben', 'BEN', 'You said efficiency. This is built overnight while you slept.', '6'],
    ['rules', 'Work > Autopilot: what it may do', 'apSettings', null, 'Ben', 'BEN', 'You said automate it. You decide what it may do, per type of message.', '7'],
    ['thailand', 'Ben\'s phone', 'apPhone', null, 'Ben', 'BEN', 'You said efficiency. Krabi time next to UK time: this is your phone.', '8'],
    ['ordersmsg', 'Work > Hands-free: Orders by message', 'rnOrders', null, 'Tyler', 'TYLER', 'You said direct orders, no quote. Fully automatic, then Watch an order come in.', '9'],
    ['tylerneeds', 'Work > Needs you today', 'ndTyler', null, 'Tyler', 'TYLER', 'You said 95% is on account. Last night\'s orders, matched and ready. Do it all now.', '10'],
    ['nicolaneeds', 'Work > Needs you today', 'ndNicola', null, 'Nicola', 'NICOLA', 'You said automate away from finance. Overdue first. Do it all now.', '11'],
    ['purch', 'Money > Purchasing: Partner invoices', 'xmPurch', null, 'Nicola', 'NICOLA', 'You said "push the orders and invoices into Xero". Checked against the job, then in.', '12'],
    ['his', 'His questions (stop sharing)', 'home', null, 'Close', '', 'Stop sharing. If this ran tomorrow, what changes for you? Then silence.', '13'],
    ['start', 'The price (stop sharing)', 'home', null, 'Close', '', 'Say the number, then stop talking.', '14'],
    ['style', 'How each person writes', 'rnStyle', null, 'If he asks'],
    ['home', 'Home screen: today at a glance', 'mdHome', [['For your review', 'mdReview'], ['Monday brief', 'mdBrief']], 'If he asks'],
    ['benneeds', 'Ben: Needs you today', 'ndBen', null, 'If he asks'],
    ['benmorning', 'The office runs itself', 'rnBenMorning', null, 'If he asks'],
    ['tylerrun', 'Tyler\'s day, worked through', 'rnTyler', null, 'If he asks'],
    ['nicolahf', 'Nicola\'s finance, worked through', 'rnNicola', null, 'If he asks'],
    ['money', 'Invoiced, chased, paid', 'creditctl', [['Held on credit', 'credit'], ['Chasing list', 'chasing'], ['Bill check', 'bills']], 'If he asks'],
    ['holly', 'Holly\'s email', 'holly', [['Make Holly answer now', 'hollyBook']], 'If he asks'],
    ['bundle', 'A whole site in one WhatsApp', 'ecoBundle', null, 'If he asks'],
    ['profitrun', 'Profit per person', 'ecoProfit', null, 'If he asks'],
    ['tylerout', 'Tyler\'s out', 'coverTylerStep', [['A customer messages Tyler', 'coverCraig'], ['Nobody picks up', 'coverEscalate']], 'If he asks'],
    ['benout', 'Ben\'s out', 'coverBenStep', [['\u00a340k tender comes in', 'coverTender'], ['Tyler\'s back', 'coverBack']], 'If he asks'],
    ['aiuse', 'AI usage, billed at cost', 'apMeter', null, 'If he asks'],
    ['partners', 'Nobody covers it', 'ecoNoCover', [['Search now', 'ecoWebFind']], 'If he asks'],
    ['notraining', 'How to, no training', 'htDemo', [['How to, supplier inbox', 'htSupin']], 'If he asks']
  ];
  var RUNLEN = 15;   /* ] stops at the price; the rest are picked from the menu */
  /* steps with no guide action of their own: done here, the same way the guide actions do it */
  function el(q) { return document.querySelector(q); }
  function later(fn, ms) { setTimeout(fn, ms); }
  var LOCAL = {
    /* step 1: Ben's own asks from 8 Dec, as a card on his login (off until turned on here) */
    xmAsks: function () { if (window.ECOASKS) window.ECOASKS.toggle(); },
    /* step 2, his own example: a direct order, no quote. Ledsham, an 8 yard skip, partner £200, customer £300, invoice sent now.
       Typed in like a person, so it is the real New order screen doing the work. */
    xmOrder: function () {
      var G = window.ECOG && window.ECOG.RUN; if (!G || !G.ecoQuick) return;
      G.ecoQuick();
      var txt = 'led', i = 0;
      function inp(id, v) { var x = el('#' + id); if (!x) return; x.value = v; x.dispatchEvent(new Event('input', { bubbles: true })); }
      function click(act, has) { var L = document.querySelectorAll('#layer [data-act="' + act + '"]'); for (var k = 0; k < L.length; k++) if (!has || L[k].textContent.indexOf(has) >= 0) { L[k].click(); return true; } return false; }
      function typeOne() {
        var q = el('#qoQ'); if (!q) return;
        if (i < txt.length) { q.value += txt.charAt(i++); q.dispatchEvent(new Event('input', { bubbles: true })); later(typeOne, 170); return; }
        later(function () {
          var q2 = el('#qoQ'); if (q2) q2.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
          later(function () {
            click('qoSvc', 'Skip');   /* the service button: an 8 yard skip is the first size */
            later(function () {
              inp('qoCost', '200'); later(function () { inp('qoSell', '300'); later(function () { click('qoPay', 'Invoice now'); var p = el('#qoPo3'); if (p) p.scrollIntoView({ block: 'center' }); }, 300); }, 300);
            }, 700);
          }, 900);
        }, 350);
      }
      later(typeOne, 450);
    },
    /* step 5: the customer portal, on the waste and carbon page (where it went, diverted from landfill, tickets and notes) */
    xmPortal: function () {
      send('portal'); var n = 0;
      (function hop() {
        var f = el('iframe[src*="portal.html"]');
        try { var w = f && f.contentWindow; if (w && w.document.readyState === 'complete' && w.document.querySelector('.cp-hero, .cp-h, .cp-stat')) { w.location.hash = 'green'; return; } } catch (e) {}
        if (++n < 25) later(hop, 300);
      })();
    },
    xmPurch: function () {
      var U = window.ECOUI; if (!U || !window.ECOSTAFF) return;
      try { U.A.close(); } catch (e) {}
      window.ECOSTAFF.set('nicola', true); U.ui.puTab = 'partners'; U.A.go({ dataset: { v: 'purchasing' } }); window.scrollTo(0, 0);
    }
  };
  var KEY = 'eco-4b-menu-i', bc = null;
  try { bc = new BroadcastChannel('eco-4b-guide'); } catch (e) {}
  function cur() { var n = parseInt(localStorage.getItem(KEY), 10); return isNaN(n) ? -1 : n; }
  function setCur(n) { try { localStorage.setItem(KEY, String(n)); } catch (e) {} }
  function send(act) {
    if (LOCAL[act]) { LOCAL[act](); return; }
    /* the same message the guide sends: presenter.js and every listener on the channel pick it up */
    if (bc) { try { bc.postMessage({ type: 'run', act: act }); return; } catch (e) {} }
    if (window.ECOG) window.ECOG.run(act);
  }
  function go(n) { if (n < 0 || n >= STEPS.length) return; setCur(n); send(STEPS[n][2]); paint(); try { window.dispatchEvent(new CustomEvent('eco-step', { detail: { id: STEPS[n][0] } })); } catch (e) {} }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }

  var css = document.createElement('style');
  css.textContent =
    '#xmenu{position:fixed;left:12px;bottom:12px;z-index:99999;width:340px;max-height:calc(100vh - 24px);overflow:auto;background:#141b2d;color:#fff;border-radius:12px;box-shadow:0 12px 40px rgba(0,0,0,.35);font:13px/1.3 system-ui,-apple-system,sans-serif;padding:8px;display:none}' +
    '#xmenu.on{display:block}#xmenu .xm-h{display:flex;gap:6px;align-items:center;padding:2px 2px 8px}#xmenu .xm-h b{flex:1;font-size:12px;opacity:.7;font-weight:600}' +
    '#xmenu button{font:inherit;color:inherit;background:none;border:0;cursor:pointer;text-align:left}' +
    '#xmenu .xm-s{display:flex;width:100%;gap:8px;padding:6px 8px;border-radius:8px}#xmenu .xm-s:hover{background:rgba(255,255,255,.08)}' +
    '#xmenu .xm-s i{font-style:normal;opacity:.55;min-width:22px}#xmenu .xm-s span{flex:1}#xmenu .xm-s em{display:block;font-style:normal;font-size:11.5px;opacity:.62;margin-top:2px}#xmenu .xm-t{display:inline-block;font-size:9.5px;font-weight:800;letter-spacing:.05em;border-radius:4px;padding:1px 5px;margin-right:6px;vertical-align:1px}#xmenu .xm-t.w{background:#f2b705;color:#1a1300}#xmenu .xm-t.c{background:#2b8a83;color:#fff}#xmenu .xm-t.bw{background:#e8590c;color:#fff}#xmenu .xm-s.cur{background:#3b5bdb}' +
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
        return (i && s[4] !== STEPS[i - 1][4] ? '<div class="xm-d">' + esc(s[4]) + '</div>' : '') + '<button class="xm-s' + (i === c ? ' cur' : '') + '" data-xi="' + i + '"><i>' + esc(s[7] || (i - RUNLEN + 1)) + '</i><span>' + (s[5] ? '<b class="xm-t ' + (s[5] === 'BEN' ? 'w' : s[5] === 'TYLER' ? 'c' : 'bw') + '">' + esc(s[5]) + '</b>' : '') + esc(s[1]) + (s[6] ? '<em>' + esc(s[6]) + '</em>' : '') + '</span></button>' +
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
      armed = 0; setCur(-1); send('reset'); paint(); try { window.dispatchEvent(new CustomEvent('eco-fresh')); } catch (e) {}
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
