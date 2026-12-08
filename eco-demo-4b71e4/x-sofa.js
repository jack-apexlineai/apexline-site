/* A partner's email about extras in a skip, waiting in Tyler's inbox when the day starts (run-through 7 Dec, item 13).
   Tyler taps "Yes, same PO" or "Send to Nicola". Either way Nicola gets it in Additional charges, ready to raise. */
(function () {
  function start(tries) {
    var UI = window.ECOUI, CS = window.CS, SK = window.ECOSK;
    if (!(UI && UI.A && UI.ui && CS && CS.S && SK && SK.after && window.ECOSTAFF && window.ECONICOLA)) { if ((tries || 0) < 200) setTimeout(function () { start((tries || 0) + 1); }, 50); return; }
    var A = UI.A, ui = UI.ui, ic = window.ic;
    var JOB = 'ECO-29032', PO = '455379', SUP = 's15', EACH = 50, SELL = 70, QTY = 2;
    function h(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
    function money(n) { return '£' + Math.round(n).toLocaleString('en-GB'); }
    function toast(t, i) { var b = document.getElementById('toasts'); if (!b) return; var el = document.createElement('div'); el.className = 'toast'; el.innerHTML = ic(i || 'circle-check') + '<span>' + t + '</span>'; b.appendChild(el); setTimeout(function () { el.remove(); }, 4800); }
    function me() { return window.ECOSTAFF.as(); }
    function thread() { return CS.S.threads.filter(function (t) { return t.sofa; })[0] || null; }
    function seed() {
      var j = CS.job(JOB), su = CS.sup(SUP); if (!j || !su) return null;
      if (!j.po) j.po = PO;
      var t = thread(); if (t) return t;
      t = CS.newThread({ type: 'supplier', id: SUP }, su.pref === 'wa' ? 'wa' : 'email', 'Extras on ' + JOB + ', PO ' + j.po);
      t.sofa = 1; t.owner = 'tyler';
      CS.addMsg(t, 'in', 'Hi Tyler,\n\nSkip came back with 2 sofas in it, sofas charged at ' + money(EACH) + ' + VAT. Shall we add them to the invoice under the same PO?\n\nThat\'s ' + JOB + ', PO ' + j.po + '.\n\nThanks, ' + su.contact);
      t.unread = true; t.done = false; t.last = Date.now() - 22 * 60000;
      if (t.msgs[0]) t.msgs[0].at = t.last;
      CS.save();
      return t;
    }
    function sofaLine() {
      if (!CS.S.addch) { try { window.ECONICOLA.acCard(); } catch (e) {} }
      CS.S.addch = CS.S.addch || [];
      var a = CS.S.addch.filter(function (x) { return x.id === 'aSofa'; })[0]; if (a) return a;
      var su = CS.sup(SUP) || {};
      a = { id: 'aSofa', job: JOB, lines: [{ n: 'Sofa', q: QTY, each: SELL, cost: EACH, unit: '' }], from: su.name || 'the partner', st: 'open', typed: false, addTo: null,
        say: JOB + ' came back with 2 sofas, supplier charges ' + money(EACH) + ' + VAT each, ready to raise' };
      CS.S.addch.unshift(a); CS.save();
      return a;
    }
    function card(t) {
      var j = CS.job(JOB) || {}, c = CS.cust(j.cust) || {};
      if (t.sofaSt) return '<div class="gx-line ok">' + ic('circle-check') + '<span><b>' + (t.sofaSt === 'po' ? 'Added under PO ' + h(j.po) + '.' : 'Sent to Nicola.') + '</b> Nicola has it in Additional charges, ready to raise for ' + h(c.name) + '.</span></div>';
      return '<div class="gx-h"><span class="gx-sp">' + ic('sparkles') + '</span><b>2 sofas came back in ' + h(JOB) + '</b><span class="tag amber">Extra charge</span></div>' +
        '<ul class="gx-facts"><li>' + ic('receipt') + '<span>' + h(c.name) + ', PO ' + h(j.po) + '. The partner charges ' + money(EACH) + ' + VAT a sofa, ' + money(EACH * QTY) + ' + VAT in all.</span></li></ul>' +
        '<div class="gx-b"><button class="btn pri" data-act="sofaGo" data-v="po">' + ic('check') + 'Yes, same PO</button><button class="btn" data-act="sofaGo" data-v="nicola">' + ic('send') + 'Send to Nicola</button><small>Nicola raises it. It goes on their invoice, one line per sofa.</small></div>';
    }
    function paint() {
      var t = thread(), old = document.getElementById('sfCard');
      if (!t || ui.view !== 'inbox' || ui.sel !== t.id) { if (old) old.remove(); return; }
      var comp = document.querySelector('#view .compose'); if (!comp) return;
      if (old) old.remove();
      var d = document.createElement('div'); d.id = 'sfCard'; d.className = 'gx'; d.innerHTML = card(t);
      comp.parentNode.insertBefore(d, comp);
    }
    A.sofaGo = function (el) {
      var t = thread(); if (!t || t.sofaSt) return; var v = el.dataset.v === 'po' ? 'po' : 'nicola';
      var j = CS.job(JOB), c = CS.cust(j.cust) || {}, su = CS.sup(SUP) || {};
      var inv = CS.S.invoices.filter(function (i) { return i.status !== 'paid' && i.jobs && i.jobs.indexOf(JOB) >= 0; })[0];
      var a = sofaLine();
      if (a.st === 'open') { a.typed = v === 'nicola'; a.addTo = v === 'po' && inv ? inv.id : null;
        a.say = JOB + ' came back with 2 sofas, supplier charges ' + money(EACH) + ' + VAT each' + (v === 'po' ? '. Tyler: add it under the same PO, ' + (j.po || PO) : '. From Tyler'); }
      t.sofaSt = v; t.done = true; t.unread = false;
      CS.addMsg(t, 'out', 'Thanks ' + (su.contact || '') + ', yes please, add them under the same PO. Cheers, ' + CS.sig(), { by: CS.sig() });
      CS.jobLog(j, '2 sofas came back in the skip, ' + money(EACH) + ' + VAT each from ' + (su.name || 'the partner') + '. Passed to Nicola to raise');
      CS.feed('2 sofas on ' + JOB + ' passed to Nicola to raise', 'receipt');
      CS.commit(); UI.render();
      toast('Sent to Nicola. She has it in Additional charges, ready to raise for ' + h(c.name) + '.', 'receipt');
    };
    var sa = SK.after; SK.after = function () { sa.apply(this, arguments); try { paint(); } catch (e) {} };
    seed(); sofaLine(); UI.render();
    window.ECOSOFA = { thread: thread, seed: seed };
  }
  start(0);
})();
