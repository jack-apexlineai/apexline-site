/* Authorisations: the office can ask for authority too, and log the customer's yes or no.
   Same record as a fitter-raised one (fitter.js raiseExtra), same maths (WS.approvalTotals),
   and a yes adds to the job card exactly as the customer portal does (portal_decide). */
(function () {
  var $ = WS.$, esc = WS.esc, O = WS.O;
  var S = O.SCREENS, W = O.WIRE;
  if (!S || !S.approvals) return;
  var origS = S.approvals, origW = W.approvals;
  var HOW = [['phone', 'Phone'], ['email', 'Email'], ['WhatsApp', 'WhatsApp'], ['in person', 'In person']];

  function who() { var u = WS.me && WS.me(); return (u && (u.first || u.name)) || 'Office'; }
  function allowed() { return WS.can ? WS.can('quotes') : true; }

  S.approvals = function () {
    var html = origS();
    var line = '<div class="muted" style="margin:-6px 0 14px">Fitters raise these from their app when they find extra work. You can raise one here too.</div>';
    var i = html.indexOf('<div class="grid g3"');
    return i >= 0 ? html.slice(0, i) + line + html.slice(i) : line + html;
  };

  W.approvals = function () {
    if (origW) origW();
    var ph = document.querySelector('.phead');
    if (ph && allowed() && !$('aAsk')) {
      var sp = ph.querySelector('.sp');
      if (!sp) { sp = document.createElement('div'); sp.className = 'sp'; ph.appendChild(sp); }
      var b = document.createElement('button');
      b.className = 'btn sm'; b.id = 'aAsk'; b.textContent = '+ Ask for authority';
      b.onclick = function () { O.askAuthority(); };
      sp.insertBefore(b, sp.firstChild);
    }
    if (!allowed()) return;
    // a yes or a no the customer gave by phone, email, WhatsApp or in person
    WS.state.approvals.forEach(function (a) {
      if (a.status !== 'Sent' && a.status !== 'Draft') return;
      var anchor = document.querySelector('[data-chase="' + a.id + '"]');
      var row = anchor ? anchor.parentNode : null;
      if (!row || row.querySelector('[data-ayes]')) return;
      var box = document.createElement('div');
      box.style.cssText = 'flex-basis:100%;display:flex;gap:8px;flex-wrap:wrap;margin-top:10px';
      box.innerHTML = '<button class="btn sm" data-ayes="' + esc(a.id) + '">They said yes</button>' +
        '<button class="btn alt sm" data-ano="' + esc(a.id) + '">They said no</button>';
      row.appendChild(box);
    });
    document.querySelectorAll('[data-ayes]').forEach(function (x) { x.onclick = function () { O.logDecision(x.dataset.ayes, true); }; });
    document.querySelectorAll('[data-ano]').forEach(function (x) { x.onclick = function () { O.logDecision(x.dataset.ano, false); }; });
  };

  /* ---------------- ask for authority ---------------- */
  O.askAuthority = function () {
    var st = WS.state;
    var jobs = st.jobs.filter(function (j) { return WS.OPEN_STATUSES.indexOf(j.status) >= 0; })
      .map(function (j) { var v = WS.vehicle(j.vehicleId), o = WS.operator(j.operatorId || (v && v.operatorId)); return { j: j, v: v, o: o }; })
      .filter(function (x) { return x.v && x.j.operatorId; })
      .sort(function (a, b) { return String(a.v ? a.v.reg : '').localeCompare(String(b.v ? b.v.reg : '')); });
    if (!jobs.length) { WS.toast('There are no open job cards to ask on. Book the vehicle in first.', 'bad'); return; }
    var stockOpts = '<option value="">Pick a part</option>' + st.stock.map(function (s) {
      return '<option value="' + esc(s.id) + '">' + esc(s.name + ' · ' + WS.money(s.cost)) + '</option>';
    }).join('') + '<option value="__other">Something else, type it in</option>';

    O.modal('Ask for authority',
      '<div class="hint">Log extra work the customer has to say yes to. It goes in Waiting, the same as one from a fitter, and the job waits until they answer.</div>' +
      '<label class="f" style="margin-top:12px"><span class="lb">Vehicle or job card</span>' +
      '<input class="in" id="qFind" type="search" autocomplete="off" placeholder="Type a reg, job number or customer to narrow it down"></label>' +
      '<label class="f"><select class="in" id="qJob">' + jobs.map(function (x) {
        return '<option value="' + esc(x.j.id) + '">' + esc((x.v ? x.v.reg : '') + ' · ' + x.j.no + ' · ' + (x.o ? x.o.name : '') + ' · ' + WS.statusLabel(x.j.status)) + '</option>';
      }).join('') + '</select></label>' +
      '<label class="f"><span class="lb">What is the work</span><input class="in" id="qTitle" placeholder="Nearside front brake discs below limit"></label>' +
      '<label class="f"><span class="lb">Tell them what you can see</span>' +
      '<textarea class="in" id="qDetail" placeholder="Both discs scored past the wear groove, pads down to 3 mm."></textarea></label>' +
      '<div class="row"><label class="f"><span class="lb">Extra time needed (hours)</span>' +
      '<input class="in" id="qHours" type="number" step="0.25" min="0" value="1"></label>' +
      '<label class="f"><span class="lb">Labour rate</span><input class="in" id="qRate" disabled></label></div>' +
      '<div class="f"><span class="lb">Parts (cost price each, your markup is added)</span><div id="qParts"></div>' +
      '<button type="button" class="btn alt sm" id="qAddPart" style="margin-top:6px">+ Add a part</button></div>' +
      '<div id="qTot" class="money"></div>' +
      '<div class="f" style="margin-top:12px"><span class="lb">How are you asking them</span><div class="inline" id="qHow" style="gap:8px;flex-wrap:wrap">' +
      HOW.map(function (h, i) {
        return '<label style="display:inline-flex;align-items:center;gap:6px;padding:7px 12px;border:1px solid var(--line);border-radius:10px;cursor:pointer;font-size:14px">' +
          '<input type="radio" name="qHow" value="' + esc(h[0]) + '"' + (i === 0 ? ' checked' : '') + '> ' + esc(h[1]) + '</label>';
      }).join('') + '</div></div>',
      'Save to Waiting', save, 'wide');

    var sel = $('qJob');
    $('qFind').oninput = function () {
      var t = this.value.toLowerCase().replace(/\s+/g, ''), first = null;
      Array.prototype.forEach.call(sel.options, function (op) {
        var hit = !t || op.textContent.toLowerCase().replace(/\s+/g, '').indexOf(t) >= 0;
        op.hidden = !hit; op.disabled = !hit;
        if (hit && !first) first = op;
      });
      if (first && (sel.selectedOptions[0] || {}).disabled !== false) sel.value = first.value;
      recalc();
    };
    function job() { return WS.job(sel.value); }
    function addRow() {
      var r = document.createElement('div');
      r.className = 'qpr';
      r.style.cssText = 'display:grid;grid-template-columns:minmax(0,2fr) 70px 100px 32px;gap:6px;margin-bottom:6px;align-items:start';
      r.innerHTML = '<div><select class="in qpS">' + stockOpts + '</select>' +
        '<input class="in qpN" placeholder="Part name" hidden style="margin-top:6px"></div>' +
        '<input class="in qpQ" type="number" min="1" step="1" value="1" aria-label="How many">' +
        '<input class="in qpC" type="number" min="0" step="0.01" placeholder="£ each" aria-label="Cost price each">' +
        '<button type="button" class="btn alt sm qpX" aria-label="Remove part">&times;</button>';
      $('qParts').appendChild(r);
      r.querySelector('.qpS').onchange = function () {
        var s = WS.stockItem(this.value);
        r.querySelector('.qpN').hidden = this.value !== '__other';
        if (s) r.querySelector('.qpC').value = s.cost;
        recalc();
      };
      r.querySelector('.qpQ').oninput = recalc;
      r.querySelector('.qpC').oninput = recalc;
      r.querySelector('.qpN').oninput = recalc;
      r.querySelector('.qpX').onclick = function () { r.remove(); recalc(); };
    }
    function readParts() {
      var out = [];
      document.querySelectorAll('#qParts .qpr').forEach(function (r) {
        var v = r.querySelector('.qpS').value, s = WS.stockItem(v);
        var name = s ? s.name : v === '__other' ? r.querySelector('.qpN').value.trim() : '';
        if (!name) return;
        out.push({ name: name, qty: parseFloat(r.querySelector('.qpQ').value) || 1, cost: parseFloat(r.querySelector('.qpC').value) || 0 });
      });
      return out;
    }
    function draft() {
      var j = job();
      return { operatorId: j ? j.operatorId : '', estHours: parseFloat($('qHours').value) || 0, parts: readParts() };
    }
    function recalc() {
      var d = draft(), t = WS.approvalTotals(d);
      $('qRate').value = WS.money(t.rate) + ' an hour';
      $('qTot').innerHTML =
        '<div><span>Labour ' + WS.hrs(d.estHours) + '</span><b>' + WS.money(t.labour) + '</b></div>' +
        '<div><span>Parts</span><b>' + WS.money(t.parts) + '</b></div>' +
        '<div><span>VAT</span><b>' + WS.money(t.vat) + '</b></div>' +
        '<div class="g"><span>They will be asked to approve</span><span>' + WS.money(t.total) + '</span></div>';
    }
    $('qAddPart').onclick = function () { addRow(); recalc(); };
    sel.onchange = recalc;
    $('qHours').oninput = recalc;
    addRow();
    recalc();
    setTimeout(function () { $('qFind').focus(); }, 60);

    function save() {
      var j = job();
      if (!j) { WS.toast('Pick the job card.', 'bad'); return; }
      var title = $('qTitle').value.trim();
      if (!title) { WS.toast('Say what the work is.', 'bad'); return; }
      var d = draft();
      if (!d.estHours && !d.parts.length) { WS.toast('Put in the hours or a part.', 'bad'); return; }
      var hw = (document.querySelector('input[name="qHow"]:checked') || {}).value || 'phone';
      var v = WS.vehicle(j.vehicleId), o = WS.operator(j.operatorId);
      var by = who();
      var a = {
        id: WS.uid('a'), jobId: j.id, operatorId: j.operatorId, vehicleId: j.vehicleId,
        raisedBy: by, raisedAt: WS.nowStamp(), title: title, detail: $('qDetail').value.trim(),
        estHours: d.estHours, parts: d.parts, photos: [],
        status: 'Sent', sentAt: WS.nowStamp(), decidedAt: '', decidedBy: '', channel: hw
      };
      WS.state.approvals.push(a);
      j.status = 'waiting_auth';
      var t = WS.approvalTotals(a);
      WS.audit(j, by, 'Asked for authority by ' + hw + ': ' + title + ', ' + WS.money(t.total) + ' inc VAT');
      var askTx = 'We have found something on ' + (v ? v.reg : 'your vehicle') + ' that needs your authorisation: ' + title + '. ' + WS.money(t.total) + ' inc VAT.';
      if (!window.NB) WS.notify((o ? o.contact + ', ' + o.name : 'the operator'), hw, 'Extra work needs your OK', askTx, 'approval');
      WS.save();
      O.closeModal();
      O.tab.appr = 'open';
      O.go('approvals');
      if (window.NB && O.sendYourself && (hw === 'email' || hw === 'WhatsApp')) {
        O.sendYourself(o, 'Extra work needs your OK' + (v ? ': ' + v.reg : ''), 'Hi ' + (String((o && o.contact) || '').split(' ')[0] || 'there') + ',\n\n' + askTx +
          ' Can you let us know if we can go ahead?\n\nThanks,\n' + WS.shortName(WS.state.settings.name), null, 'Ask ' + (o ? o.contact || o.name : 'the customer') + ' for their OK');
      }
      WS.toast('In Waiting. When ' + (o ? o.contact || o.name : 'they') + ' answers, press They said yes or They said no.', 'ok');
    }
  };

  /* ---------------- log the customer's answer ---------------- */
  O.logDecision = function (id, yes) {
    var a = WS.approval(id);
    if (!a || (a.status !== 'Sent' && a.status !== 'Draft')) { WS.toast('That has already been answered.', 'bad'); return; }
    var o = WS.operator(a.operatorId), t = WS.approvalTotals(a);
    O.modal(yes ? 'They said yes' : 'They said no',
      '<div class="hint">' + esc(a.title) + ', ' + WS.money(t.total) + ' inc VAT.' +
      (yes ? ' The hours and parts go on the job card and the fitter can carry on.' : ' The fitter puts it back together as it was.') + '</div>' +
      '<label class="f" style="margin-top:12px"><span class="lb">Who said ' + (yes ? 'yes' : 'no') + '</span>' +
      '<input class="in" id="dWho" value="' + esc(o ? o.contact || o.name : '') + '"></label>' +
      '<label class="f"><span class="lb">How did they tell you</span><select class="in" id="dHow">' +
      HOW.concat([['text', 'Text']]).map(function (h) { return '<option value="' + esc(h[0]) + '"' + (h[0] === a.channel ? ' selected' : '') + '>' + esc(h[1]) + '</option>'; }).join('') +
      '</select></label>' +
      '<label class="f"><span class="lb">Note (optional)</span><input class="in" id="dNote" placeholder="' + (yes ? 'Said go ahead, PO to follow' : 'Will get it done elsewhere') + '"></label>',
      yes ? 'Approve' : 'Decline', function () {
        var name = $('dWho').value.trim();
        if (!name) { WS.toast('Say who gave the answer.', 'bad'); return; }
        var how = $('dHow').value, by = who(), j = WS.job(a.jobId), v = WS.vehicle(a.vehicleId);
        a.status = yes ? 'Approved' : 'Declined';
        a.decidedAt = WS.nowStamp();
        a.decidedBy = name;
        a.decidedVia = how;
        a.decideNote = $('dNote').value.trim().slice(0, 500);
        a.loggedBy = by;
        if (j) {
          var running = (j.clockOns || []).some(function (c) { return !c.end; });
          if (yes) {
            j.estHours = Math.round(((j.estHours || 0) + (a.estHours || 0)) * 100) / 100;
            j.parts = j.parts || [];
            // each part goes on the job at the price the customer agreed to
            (a.parts || []).forEach(function (p) { var e = WS.approvalPartEach(p, WS.rateFor(a.operatorId)), jp = { name: p.name, qty: p.qty, cost: p.cost }; if (p.partNo) jp.partNo = p.partNo; if (p.noCharge) jp.sell = 0; else if (e > 0) jp.sell = e; j.parts.push(jp); });
            j.tasks = j.tasks || [];
            j.tasks.push({ id: 't' + Date.now(), text: a.title, done: false });
          }
          if (j.status === 'waiting_auth') j.status = running ? 'in_progress' : 'in_bay';
          WS.audit(j, by, name + ' ' + (yes ? 'approved' : 'declined') + ' the extra work by ' + how + ': ' + a.title + (a.decideNote ? ' (' + a.decideNote + ')' : ''));
        }
        if (!window.NB) WS.notify('Workshop', 'in app', yes ? 'Extra work approved' : 'Extra work declined',
          name + ' ' + (yes ? 'approved' : 'declined') + ' ' + a.title + (v ? ' on ' + v.reg : '') + '.', yes ? 'ready' : 'defect');
        WS.save();
        O.closeModal();
        O.render();
        WS.toast(yes ? 'Approved. It is on the job card and the fitter can carry on.' : 'Declined and logged on the job.', yes ? 'ok' : '');
      });
  };
})();
