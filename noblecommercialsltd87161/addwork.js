/* Add work straight to a job, no authority needed (George's video, 3 Dec: "I just want to tell him to change the tyre
   and repair a curtain strap... it's asking for authority rather than just putting it straight on the job").
   Extra work found keeps Send it for authorisation, and now also has Add to the job, no authority needed. The work goes on
   the job as a line in the technician's Defects to fix (what it is, the time, what you can see), the time is added to the
   job's standard time and any part goes on the job, the same as approved work; nothing goes to the customer. */
(function () {
  var $ = WS.$, esc = WS.esc, O = WS.O;
  function who() { var u = WS.me && WS.me(); return (u && (u.first || u.name)) || 'Office'; }
  WS.addWorkDirect = function (j, title, detail, hours, part, qty) {
    title = String(title || '').trim().slice(0, 120);
    if (!j || !title) return false;
    hours = Math.round((parseFloat(hours) || 0) * 100) / 100;
    j.tasks = j.tasks || [];
    var t = { id: 'w' + Date.now().toString(36), text: title + (hours > 0 ? ' (' + WS.dur(hours) + ')' : ''), desc: title, hours: hours, bd: true, done: false, added: who() };
    detail = String(detail || '').trim().slice(0, 500); if (detail) t.detail = detail;
    j.tasks.push(t);
    if (hours > 0) j.estHours = Math.round(((+j.estHours || 0) + hours) * 100) / 100;
    if (part) { j.parts = j.parts || []; j.parts.push({ name: part.name, qty: qty || 1, cost: part.cost }); }
    WS.audit(j, who(), 'Work added to the job in the office, no authority needed: ' + title + (hours > 0 ? ', ' + WS.dur(hours) : '') + (part ? ', ' + (qty || 1) + ' x ' + part.name : '') + (detail ? '. ' + detail : ''));
    return t;
  };
  function install() {
    var rx0 = O.raiseExtra;
    if (rx0) O.raiseExtra = function (j, by) {
      var r = rx0.apply(this, arguments);
      var mf = document.querySelector('.modal .mf'), ok = mf && mf.querySelector('[data-ok]');
      if (!mf || !ok || $('xDirect')) return r;
      ok.insertAdjacentHTML('beforebegin', '<button class="btn alt" id="xDirect">Add to the job, no authority needed</button>');
      var hint = document.querySelector('.modal .mb .hint');
      if (hint) hint.insertAdjacentHTML('beforeend', ' <b>No authority needed</b> (you are telling the technician to do it): Add to the job puts it straight on his job instead.');
      $('xDirect').onclick = function () {
        var title = $('xTitle').value.trim();
        if (!title) { WS.toast('Say what the work is, like: change the nearside rear tyre.', 'bad'); $('xTitle').focus(); return; }
        var sp = WS.stockItem && WS.stockItem($('xPart').value), qty = (parseFloat($('xQty').value) > 0 ? parseFloat($('xQty').value) : 1);
        WS.addWorkDirect(j, title, $('xDetail').value, $('xHours').value, sp, qty);
        WS.save();
        var f = WS.fitter(j.fitterId), v = WS.vehicle(j.vehicleId);
        O.closeModal();
        WS.toast(title + ' is on ' + ((v && v.reg) || 'the job') + (f ? ' for ' + f.name.split(' ')[0] : '') + '. No authority asked.', 'ok');
        O.jobCard(j.id);
      };
      return r;
    };
  }
  var boot0 = O.boot;
  O.boot = function () { install(); return boot0.apply(this, arguments); };
})();
