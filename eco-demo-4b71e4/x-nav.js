/* The menu, decluttered (Jack, 1 Dec). Loaded last.
   - Work first (Sales high up), then Suppliers, then Money, then Customers at the bottom.
   - Orders and Order history are one page with two tabs. Live board and Live jobs are one page.
   - Compliance lives inside the Supplier handbook. Bill check sits under Money.
   The old pages still exist underneath, so every link and the presenter guide keep working; they just are not in the menu. */
(function () {
  function start(tries) {
    var UI = window.ECOUI, CS = window.CS;
    var need = ['history', 'board', 'cover', 'compliance', 'team'];
    if (!(UI && UI.VIEWS && UI.V && UI.A && CS && CS.S && need.every(function (k) { return UI.VIEWS.some(function (v) { return v.k === k; }) && UI.V[k]; }))) { if ((tries || 0) < 160) setTimeout(function () { start((tries || 0) + 1); }, 50); return; }
    var A = UI.A, ui = UI.ui, ic = window.ic || function () { return ''; };
    function h(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }

    /* ---------- the menu order ---------- */
    var ORDER = [
      ['home'],
      ['review', 'Work'], ['inbox', 'Work'], ['sales', 'Work'], ['board', 'Work', 'Live board'], ['orders', 'Work'], ['quotes', 'Work'], ['chasing', 'Work'], ['day', 'Work'], ['cover', 'Work'], ['autopilot', 'Work'], ['handsfree', 'Work'],
      ['suppliers', 'Suppliers'], ['find', 'Suppliers'], ['supportal', 'Suppliers'],
      ['money', 'Money'], ['bills', 'Money'], ['purchasing', 'Money'], ['supin', 'Money'], ['autobill', 'Money'], ['credit', 'Money'], ['trends', 'Money'], ['team', 'Money'], ['profit', 'Money'], ['paperwork', 'Money'], ['reports', 'Money'],
      ['customers', 'Customers'], ['portal', 'Customers']
    ];
    var HIDE = { history: 'orders', jobs: 'board', compliance: 'suppliers', today: 'home', pricebook: 'suppliers' };
    function arrange() {
      var L = UI.VIEWS, byK = {}; L.forEach(function (v) { byK[v.k] = v; });
      var out = [];
      ORDER.forEach(function (o) { var v = byK[o[0]]; if (!v) return; if (o[1]) v.g = o[1]; if (o[2]) v.n = o[2]; v.hide = false; out.push(v); delete byK[o[0]]; });
      /* a page this list doesn't know goes in with the rest of its group, never on its own at the bottom (that drew a second WORK heading) */
      Object.keys(byK).forEach(function (k) { var v = byK[k], at = -1; if (HIDE[k]) v.hide = true; out.forEach(function (x, i) { if (v.g && x.g === v.g) at = i; }); if (at >= 0) out.splice(at + 1, 0, v); else out.push(v); });
      L.length = 0; out.forEach(function (v) { L.push(v); });
    }
    arrange();
    window.ECONAV = { arrange: arrange, alias: HIDE };   /* layers that add a page later call arrange() again */

    /* the menu lights up the page you are really on, even on a merged tab */
    function light() {
      var al = HIDE[ui.view]; if (!al) return;
      var b = document.querySelector('#nav [data-v="' + al + '"]'); if (b && !b.classList.contains('on')) b.classList.add('on');
    }
    if (window.MutationObserver) new MutationObserver(light).observe(document.getElementById('nav'), { childList: true });

    /* ---------- tabs across the merged pages ---------- */
    var GROUPS = {
      orders: [['orders', 'Calendar', 'calendar'], ['history', 'List', 'list']],
      history: [['orders', 'Calendar', 'calendar'], ['history', 'List', 'list']],
      board: [['board', 'Board', 'map-pin'], ['jobs:live', 'Live jobs today', 'truck'], ['jobs:skips', 'Skips on site', 'skip']],
      jobs: [['board', 'Board', 'map-pin'], ['jobs:live', 'Live jobs today', 'truck'], ['jobs:skips', 'Skips on site', 'skip']],
      suppliers: [['suppliers', 'Handbook', 'warehouse'], ['compliance', 'Compliance and documents', 'shield-check']],
      compliance: [['suppliers', 'Handbook', 'warehouse'], ['compliance', 'Compliance and documents', 'shield-check']]
    };
    function cur(k) { return k === 'jobs' ? 'jobs:' + (ui.jobTab === 'skips' ? 'skips' : 'live') : k; }
    function bar(k) {
      var g = GROUPS[k], c = cur(k);
      return '<div class="sx-tabs" role="tablist">' + g.map(function (t) { return '<button role="tab" data-act="sxGo" data-v="' + t[0] + '" class="' + (t[0] === c ? 'on' : '') + '" aria-selected="' + (t[0] === c) + '">' + ic(t[2]) + h(t[1]) + '</button>'; }).join('') + '</div>';
    }
    Object.keys(GROUPS).forEach(function (k) {
      var v = UI.V[k]; if (!v || v.__sx) return;
      var w = function () { return bar(k) + v.apply(this, arguments); }; w.__sx = true; UI.V[k] = w;
    });
    A.sxGo = function (el) {
      var p = el.dataset.v.split(':');
      if (p[0] === 'jobs') { A.jobTab({ dataset: { v: p[1] } }); return; }
      A.go({ dataset: { v: p[0] } });
    };
    /* every field on a sales lead changes on click (Jack, 1 Dec) */
    var TYPES = ['General builder', 'Groundworks', 'Developer', 'Civils', 'Roofing', 'Fit-out', 'Landscaping', 'Demolition', 'Facilities'];
    var SOURCES = ['Website', 'Phone', 'WhatsApp', 'Email', 'LinkedIn', 'Referral', 'Cold call', 'Trade show'];
    function iso(off) { var d = CS.dayDate(off || 0); return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }
    function offOf(v) { var m = /^(\d{4})-(\d\d)-(\d\d)$/.exec(v || ''); if (!m) return null; var d = new Date(+m[1], +m[2] - 1, +m[3]); return Math.round((d - CS.dayDate(0)) / 86400000); }
    function sel(k, list, v) { return '<select data-lf="' + k + '">' + list.map(function (x) { return '<option' + (x === v ? ' selected' : '') + '>' + h(x) + '</option>'; }).join('') + (list.indexOf(v) < 0 && v ? '<option selected>' + h(v) + '</option>' : '') + '</select>'; }
    function leadForm(l) {
      return '<div class="lf" data-lead="' + l.id + '"><div class="lf-g">' +
        '<label>Company<input data-lf="company" value="' + h(l.company) + '"></label><label>Contact<input data-lf="contact" value="' + h(l.contact) + '"></label>' +
        '<label>Area<input data-lf="area" value="' + h(l.area) + '"></label><label>Type of work' + sel('type', TYPES, l.type) + '</label>' +
        '<label>Came from' + sel('source', SOURCES, l.source) + '</label><label>Worth a month, £<input data-lf="value" inputmode="numeric" value="' + h(l.value) + '"></label>' +
        '<label>Last contact<input type="date" data-lf="last" value="' + (l.last != null ? iso(l.last) : '') + '"></label><label>What happened<input data-lf="lastWhat" value="' + h(l.lastWhat || '') + '"></label>' +
        '<label>Next step on<input type="date" data-lf="next" value="' + (l.next != null ? iso(l.next) : '') + '"></label><label>Next step<input data-lf="nextWhat" value="' + h(l.nextWhat || '') + '"></label>' +
        '</div><small class="muted">Every field saves as you change it, and goes in the history.</small></div>';
    }
    var ol = A.openLead;
    A.openLead = function (el) {
      ol.apply(this, arguments);
      var l = CS.lead(el.dataset.id), kv = document.querySelector('#layer .drawer .dbd dl.kv'); if (!l || !kv) return;
      kv.outerHTML = leadForm(l);
    };
    document.addEventListener('change', function (e) {
      var t = e.target; if (!t || !t.dataset || !t.dataset.lf) return;
      var box = t.closest('[data-lead]'), l = box && CS.lead(box.dataset.lead); if (!l) return;
      var k = t.dataset.lf, v = t.value;
      if (k === 'value') v = parseInt(String(v).replace(/\D/g, ''), 10) || 0;
      if (k === 'last' || k === 'next') v = offOf(v);
      l[k] = v; CS.feed(l.company + ': ' + k + ' changed', 'pencil'); CS.save();
      var b = document.getElementById('toasts'); if (b) { var el = document.createElement('div'); el.className = 'toast'; el.innerHTML = ic('check') + '<span>Saved</span>'; b.appendChild(el); setTimeout(function () { el.remove(); }, 1800); }
    });

    /* supplier rates edited in place: their rate saves, your price follows the markup */
    document.addEventListener('change', function (e) {
      var t = e.target; if (!t || !t.dataset || !t.dataset.rate) return;
      var p = t.dataset.rate.split('|'), su = CS.sup(p[0]), v = Math.round(parseFloat(String(t.value).replace(/[^\d.]/g, '')) * 100) / 100;
      if (!su || !(v > 0)) { t.value = t.defaultValue; return; }
      var r = su.rates[p[1]];
      if (p[1] === 'skip') r[p[2]] = v; else if (!p[2]) su.rates[p[1]] = v; else r[p[2]] = v;
      CS.feed(su.name + ': ' + (p[1] === 'skip' ? p[2] + ' yard' : CS.svc(p[1]).name) + ' rate changed to £' + v, 'pencil');
      CS.save(); t.defaultValue = String(v);
      var sell = document.querySelector('[data-sellfor="' + t.dataset.rate + '"]'); if (sell) sell.textContent = '£' + Math.round(CS.sell(p[1], v)).toLocaleString('en-GB');
      var b = document.getElementById('toasts'); if (b) { var el = document.createElement('div'); el.className = 'toast'; el.innerHTML = ic('check') + '<span>Saved. New quotes and orders with ' + h(su.name) + ' use it now.</span>'; b.appendChild(el); setTimeout(function () { el.remove(); }, 3500); }
    });
    UI.render();
  }
  start(0);
})();
