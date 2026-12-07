/* Preferred contact on every supplier and customer card: WhatsApp or email, and which person or number.
   Bookings, confirmations and chases go there by themselves (run-through 7 Dec, item 2). Email is the default. */
(function () {
  function start(tries) {
    var UI = window.ECOUI, CS = window.CS;
    if (!(UI && UI.A && UI.A.openSup && UI.A.openCust && CS && CS.S && window.ic)) { if ((tries || 0) < 200) setTimeout(function () { start((tries || 0) + 1); }, 50); return; }
    var A = UI.A, ic = window.ic, last = null;
    function h(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
    function toast(t, i) { var b = document.getElementById('toasts'); if (!b) return; var el = document.createElement('div'); el.className = 'toast'; el.innerHTML = ic(i || 'circle-check') + '<span>' + t + '</span>'; b.appendChild(el); setTimeout(function () { el.style.transition = 'opacity .4s'; el.style.opacity = '0'; setTimeout(function () { el.remove(); }, 400); }, 4200); }
    function get(k, id) { return k === 'sup' ? CS.sup(id) : CS.cust(id); }
    function chOf(x) { return x.pref === 'wa' ? 'wa' : x.pref === 'email' ? 'email' : (x.email ? 'email' : 'wa'); }
    function who(x) { return x.prefWho || (x.first || String(x.contact || '').split(' ')[0] || ''); }
    function to(x) { var ch = chOf(x); return x.prefTo || (ch === 'wa' ? x.phone : x.email) || ''; }
    function line(x) { var ch = chOf(x); return (ch === 'wa' ? 'WhatsApp' : 'Email') + ' to ' + who(x) + (to(x) ? ', ' + to(x) : ''); }
    function row(k, id, edit) {
      var x = get(k, id); if (!x) return '';
      var ch = chOf(x);
      if (!edit) return '<div class="pref-r" id="prefRow"><span class="pref-ic">' + ic(ch === 'wa' ? 'whatsapp' : 'mail') + '</span><span class="pref-t"><small>Preferred contact</small><b>' + h(line(x)) + '</b><em>' + (k === 'sup' ? 'Bookings and chases go here by themselves.' : 'Confirmations and replies go here by themselves.') + '</em></span><button class="btn sm" data-act="prefEdit" data-k="' + k + '" data-id="' + h(id) + '">' + ic('pencil') + 'Change</button></div>';
      return '<div class="pref-r ed" id="prefRow"><div class="pref-f"><small>Preferred contact</small><div class="chips"><button class="pk' + (ch === 'email' ? ' on' : '') + '" data-act="prefCh" data-v="email">' + ic('mail') + 'Email</button><button class="pk' + (ch === 'wa' ? ' on' : '') + '" data-act="prefCh" data-v="wa">' + ic('whatsapp') + 'WhatsApp</button></div>' +
        '<div class="grid g2"><div class="field"><label for="prefWho">Person</label><input id="prefWho" value="' + h(who(x)) + '" autocomplete="off"></div><div class="field"><label for="prefTo">' + (ch === 'wa' ? 'WhatsApp number' : 'Email address') + '</label><input id="prefTo" value="' + h(to(x)) + '" autocomplete="off"></div></div>' +
        '<div class="row" style="gap:8px;justify-content:flex-end"><button class="btn sm" data-act="prefCancel" data-k="' + k + '" data-id="' + h(id) + '">Cancel</button><button class="btn sm pri" data-act="prefSave" data-k="' + k + '" data-id="' + h(id) + '">' + ic('check') + 'Save</button></div></div></div>';
    }
    function put(k, id, edit) {
      var b = document.querySelector('#layer .drawer .dbd'); if (!b) return;
      var old = document.getElementById('prefRow'), html = row(k, id, edit); if (!html) return;
      if (old) old.outerHTML = html; else b.insertAdjacentHTML('afterbegin', html);
    }
    ['openSup', 'openCust'].forEach(function (n) {
      var f = A[n]; A[n] = function (el) { var out = f.apply(this, arguments); var k = n === 'openSup' ? 'sup' : 'cust', id = el && el.dataset && el.dataset.id; if (id) { last = { k: k, id: id, ch: null }; setTimeout(function () { put(k, id, false); }, 0); } return out; };
    });
    A.prefEdit = function (el) { last = { k: el.dataset.k, id: el.dataset.id, ch: null }; put(last.k, last.id, true); var i = document.getElementById('prefTo'); if (i) i.focus(); };
    A.prefCancel = function (el) { put(el.dataset.k, el.dataset.id, false); };
    A.prefCh = function (el) {
      if (!last) return; var x = get(last.k, last.id); if (!x) return; var v = el.dataset.v;
      var w = document.getElementById('prefWho'), wv = w ? w.value : who(x);
      var keep = { pref: x.pref, prefTo: x.prefTo, prefWho: x.prefWho };
      x.pref = v; x.prefTo = null; x.prefWho = wv;
      put(last.k, last.id, true);
      x.pref = keep.pref; x.prefTo = keep.prefTo; x.prefWho = keep.prefWho; last.ch = v;
    };
    A.prefSave = function (el) {
      var k = el.dataset.k, id = el.dataset.id, x = get(k, id); if (!x) return;
      var on = document.querySelector('#prefRow [data-act="prefCh"].on'), ch = on ? on.dataset.v : chOf(x);
      var w = String((document.getElementById('prefWho') || {}).value || '').trim(), t = String((document.getElementById('prefTo') || {}).value || '').trim();
      if (ch === 'email' && t && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(t)) { var i = document.getElementById('prefTo'); if (i) { i.focus(); i.classList.add('qo-flash'); } return; }
      if (ch === 'wa' && t && !/^[+\d][\d\s]{7,}$/.test(t)) { var i2 = document.getElementById('prefTo'); if (i2) { i2.focus(); i2.classList.add('qo-flash'); } return; }
      x.pref = ch; x.prefWho = w || null; x.prefTo = t || null;
      if (ch === 'email' && t && !x.email) x.email = t;
      CS.commit(); put(k, id, false);
      toast('Saved. ' + h(x.name) + ': ' + h(line(x)) + '.', ch === 'wa' ? 'whatsapp' : 'mail');
    };
    window.ECOPREF = { line: line, ch: chOf };
  }
  start(0);
})();
