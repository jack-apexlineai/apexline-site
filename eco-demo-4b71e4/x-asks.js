/* What you asked for, 8 Dec (Jack, 15 Dec): Ben's own asks from the first call, in his words, as a slim card on Ben's login.
   Off until Jack turns it on from the step menu at step 1. Each ask ticks green as the run reaches the step that shows it,
   ending on 7 of 7. Kept in this browser, so a reload keeps it; Start fresh turns it off and clears the ticks.
   No prices on it, ever. */
(function () {
  var KEY = 'eco-4b-asks';
  var ASKS = [
    ['A', '"Just one screen" for the order: PO to the supplier, invoice to the customer'],
    ['B', '"Push the orders and invoices into Xero"'],
    ['C', 'Suppliers send invoices and tickets: "if it matches the PO, it just processes it"'],
    ['D', 'Suppliers\' price lists, "matched against postcodes across the country"'],
    ['E', '"Email it to an email address and it just does it all"'],
    ['F', 'Customer portal: weights, "how much you diverted from landfill", tickets and WTNs to download'],
    ['G', '"Efficiency and removing roles"']
  ];
  /* which step of the run shows which ask */
  var TICK = { neworder: ['A'], supin: ['D', 'E', 'B'], partnerportal: ['C'], partnerdocs: ['C'], custportal: ['F'], benpack: ['G'] };
  function get() { try { var s = JSON.parse(localStorage.getItem(KEY) || 'null'); if (s && s.d) return s; } catch (e) {} return { on: 0, d: {}, min: 0 }; }
  function put(s) { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch (e) {} paint(); }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  var css = document.createElement('style');
  css.textContent =
    '#xasks{position:fixed;left:12px;bottom:12px;z-index:40;width:212px;background:#fff;color:#1d1a2b;border:1px solid #e3e1ec;border-radius:14px;box-shadow:0 10px 30px rgba(20,16,40,.18);font:12.5px/1.3 inherit;font-family:inherit;display:none}' +
    '#xasks.on{display:block}#xasks .xa-h{all:unset;box-sizing:border-box;display:flex;width:100%;align-items:center;gap:6px;padding:9px 11px;cursor:pointer;border-bottom:1px solid #eeecf4}' +
    '#xasks .xa-h b{flex:1;font-size:12.5px}#xasks .xa-h span{font-weight:800;font-size:12px;color:#6b6488;white-space:nowrap}#xasks.all .xa-h span{color:#2b8a3e}' +
    '#xasks ol{list-style:none;margin:0;padding:6px 8px 8px}#xasks li{display:flex;gap:7px;padding:4px 3px;color:#4a4560;border-radius:7px}' +
    '#xasks li i{flex:none;width:14px;height:14px;margin-top:1px;border-radius:50%;border:2px solid #cfcbe0;box-sizing:border-box}' +
    '#xasks li.d{color:#1f6f35;background:#ebf7ee}#xasks li.d i{border:0;background:#2b8a3e;position:relative}#xasks li.d i::after{content:"";position:absolute;left:4px;top:1.5px;width:4px;height:7px;border:solid #fff;border-width:0 2px 2px 0;transform:rotate(45deg)}' +
    '#xasks li.new{animation:xaflash 1.4s ease}@keyframes xaflash{0%{background:#c8f0d2}100%{background:#ebf7ee}}' +
    '#xasks.min ol{display:none}#xasks.min .xa-h{border:0}' +
    '@media (max-width:760px){#xasks{width:auto;right:auto;max-width:calc(100vw - 100px)}}';
  document.head.appendChild(css);
  var box = document.createElement('div'); box.id = 'xasks'; box.setAttribute('role', 'complementary'); box.setAttribute('aria-label', 'What you asked for');
  document.body.appendChild(box);
  var fresh = {};
  function who() { return window.ECOSTAFF && window.ECOSTAFF.as ? window.ECOSTAFF.as() : ''; }
  var last = '';
  function paint() {
    var s = get(), n = ASKS.filter(function (a) { return s.d[a[0]]; }).length, show = !!s.on && who() === 'ben';
    var phone = window.innerWidth < 760, min = s.min == null ? phone : !!s.min;
    var html = '<button class="xa-h" data-xa-min="1" aria-expanded="' + !min + '"><b>What you asked for, 8 Dec</b><span>' + n + ' of 7</span></button><ol>' +
      ASKS.map(function (a) { return '<li class="' + (s.d[a[0]] ? 'd' : '') + (fresh[a[0]] ? ' new' : '') + '"><i></i><span>' + esc(a[1]) + '</span></li>'; }).join('') + '</ol>';
    var sig = html + show + min + n;
    if (sig !== last) { box.innerHTML = html; last = sig; }
    box.classList.toggle('on', show); box.classList.toggle('min', min); box.classList.toggle('all', n === 7);
    fresh = {};
  }
  box.addEventListener('click', function (e) { if (e.target.closest('[data-xa-min]')) { var s = get(); var phone = window.innerWidth < 760; s.min = !(s.min == null ? phone : s.min); put(s); } });
  window.addEventListener('eco-step', function (e) {
    var ids = TICK[e.detail && e.detail.id]; if (!ids) return; var s = get(), ch = 0;
    ids.forEach(function (k) { if (!s.d[k]) { s.d[k] = 1; fresh[k] = 1; ch = 1; } });
    if (ch) put(s);
  });
  window.addEventListener('eco-fresh', function () { put({ on: 0, d: {}, min: null }); });
  /* the login can change under it (the run switches people), so it checks itself */
  setInterval(paint, 600);
  paint();
  window.ECOASKS = {
    toggle: function () { var s = get(); s.on = s.on ? 0 : 1; if (s.on) s.min = null; put(s); return !!s.on; },
    state: get, asks: ASKS, tick: TICK
  };
})();
