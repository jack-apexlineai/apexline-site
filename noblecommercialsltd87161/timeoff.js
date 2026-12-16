/* Holidays and time off (George, 3 Dec 13:30: "tomorrow Gavin and Will are on holiday, we need to be able to put them on holiday
   in here, because we want to use this as a holiday planner as well, and also that will allow us to know that when we're booking
   in work we don't have those technicians available on that day").
   Add from Timesheets or the Day planner: who, Holiday / Sick / Other, from and to, all day or so many hours, a note. Kept on the
   technician (f.timeOff, see forms.js). Jobs already planned on him on those days are listed so they can be moved. The Holidays
   list shows who is off when, with Change and Take off. Nothing about pay here: holiday pay is worked out on Fitter pay. */
(function () {
  var $ = WS.$, esc = WS.esc, O = WS.O, S = O.SCREENS, W = O.WIRE;
  function who() { var u = WS.me && WS.me(); return (u && (u.first ? u.first + (u.last ? ' ' + u.last : '') : u.name)) || 'Office'; }
  function techs() { return (WS.state.settings.fitters || []).filter(function (f) { return !f.inactive && f.role !== 'Driver'; }); }
  function span(e) { return e.to && e.to !== e.from ? WS.dayName(e.from) + ' to ' + WS.dayName(e.to) : WS.dayName(e.from); }
  function plannedOn(fid, from, to) {
    return WS.state.jobs.filter(function (j) { return j.fitterId === fid && j.date >= from && j.date <= to && j.status !== 'done' && j.status !== 'cancelled'; })
      .sort(function (a, b) { return String(a.date).localeCompare(String(b.date)); });
  }

  /* add, or change one already there */
  O.timeOff = function (fid, date, entryId) {
    var f0 = fid ? WS.fitter(fid) : null, e0 = f0 && entryId ? (f0.timeOff || []).filter(function (x) { return x.id === entryId; })[0] : null;
    var d0 = e0 ? e0.from : date || WS.day(1);
    O.modal(e0 ? 'Change time off' : 'Time off',
      '<div class="row"><label class="f"><span class="lb">Who</span><select class="in" id="toWho"' + (e0 ? ' disabled' : '') + '><option value="">Pick a technician</option>' +
        techs().map(function (f) { return '<option value="' + esc(f.id) + '"' + (f.id === fid ? ' selected' : '') + '>' + esc(f.name) + '</option>'; }).join('') + '</select></label>' +
      '<label class="f"><span class="lb">What</span><select class="in" id="toKind">' + WS.TIME_OFF_KINDS.map(function (k) { return '<option' + (e0 && e0.kind === k ? ' selected' : '') + '>' + k + '</option>'; }).join('') + '</select></label></div>' +
      '<div class="row"><label class="f"><span class="lb">From</span><input class="in" id="toFrom" type="date" value="' + esc(d0) + '"></label>' +
      '<label class="f"><span class="lb">To (same day if one day)</span><input class="in" id="toTo" type="date" value="' + esc(e0 ? e0.to || e0.from : d0) + '"></label>' +
      '<label class="f" style="max-width:150px"><span class="lb">Hours (blank: all day)</span><input class="in" id="toHrs" type="number" min="0.5" max="12" step="0.5" value="' + esc(e0 && e0.hours ? e0.hours : '') + '" placeholder="All day"></label></div>' +
      '<label class="f"><span class="lb">Note (optional)</span><input class="in" id="toNote" maxlength="120" value="' + esc(e0 ? e0.note || '' : '') + '" placeholder="Like booked in October"></label>',
      e0 ? 'Save' : 'Put them off', function () {
        var f = WS.fitter(e0 ? fid : $('toWho').value), from = $('toFrom').value, to = $('toTo').value || from, hrs = parseFloat($('toHrs').value);
        if (!f) { WS.toast('Pick who is off.', 'bad'); return; }
        if (!from) { WS.toast('Pick the day.', 'bad'); return; }
        if (to < from) { WS.toast('The last day is before the first.', 'bad'); return; }
        var clash = (f.timeOff || []).filter(function (x) { return !x.removed && (!e0 || x.id !== e0.id) && x.from <= to && from <= (x.to || x.from); })[0];
        if (clash) { WS.toast(f.name.split(' ')[0] + ' is already off ' + span(clash) + ' (' + clash.kind + '). Change that one instead.', 'bad'); return; }
        /* a holiday over a bank holiday not already booked: say it comes off the allowance (4 Dec call) */
        if ($('toKind').value === 'Holiday' && WS.bankHolAsk) {
          var nb = WS.bankHolsIn(from, to).filter(function (x) { return !(e0 && e0.kind === 'Holiday' && !e0.removed && e0.from <= x.date && x.date <= (e0.to || e0.from)); });
          if (nb.length && !WS.bankHolAsk(f, nb[0].date, nb[nb.length - 1].date, f.name.split(' ')[0])) return;
        }
        if (hrs > WS.dayHoursOf(f)) {   // 4 Dec save sweep: more than their day was cut down to the day without a word, so what was typed was not what was kept
          WS.toast(f.name.split(' ')[0] + "'s day is " + WS.dayHoursOf(f) + ' hours. Put that or less, or leave Hours blank for all day.', 'bad'); return;
        }
        var e = e0 || { id: 'to' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5), by: who(), at: WS.nowStamp() };
        e.kind = $('toKind').value; e.from = from; e.to = to; e.note = $('toNote').value.trim().slice(0, 120);
        if (hrs > 0) e.hours = Math.round(hrs * 2) / 2; else delete e.hours;
        if (!e0) f.timeOff = (f.timeOff || []).concat([e]); else { e.changedBy = who(); e.changedAt = WS.nowStamp(); }
        WS.save(); O.closeModal();
        var jobs = plannedOn(f.id, from, to), first = f.name.split(' ')[0];
        WS.toast(first + ' is ' + (e.kind === 'Holiday' ? 'on holiday' : e.kind === 'Sick' ? 'off sick' : e.kind === 'College' ? 'at college' : 'off') + ' ' + span(e) + '.', 'ok');
        if (jobs.length) {
          O.modal('Jobs already on ' + first,
            '<div class="hint" style="margin-bottom:10px">These are planned on ' + esc(first) + ' while ' + (e.kind === 'Holiday' ? 'he is on holiday' : 'he is off') + '. They stay on him until you move them.</div>' +
            '<div class="tablewrap"><table class="tbl"><tbody>' + jobs.map(function (j) { var v = WS.vehicle(j.vehicleId);
              return '<tr class="click" data-tojob="' + esc(j.id) + '"><td>' + esc(WS.dayName(j.date)) + '</td><td><span class="reg">' + esc(v ? v.reg : j.no) + '</span> <span class="muted sm">' + esc(j.type) + '</span></td></tr>'; }).join('') +
            '</tbody></table></div>', 'Open the Day planner', function () { O.closeModal(); O.planDay = WS.daysBetween(WS.day(0), jobs[0].date); if (O.planOpenDay) O.planOpenDay(jobs[0].date); O.go('planner'); });
          document.querySelectorAll('[data-tojob]').forEach(function (r) { r.onclick = function () { O.jobCard(r.dataset.tojob); }; });
        } else if (O.render) O.render();
      });
  };

  /* who is off when: from a week ago on */
  O.timeOffList = function () {
    var since = WS.isoAdd(WS.day(0), -7), all = [];
    (WS.state.settings.fitters || []).forEach(function (f) { (f.timeOff || []).forEach(function (e) { if (!e.removed && (e.to || e.from) >= since) all.push({ f: f, e: e }); }); });
    all.sort(function (a, b) { return String(a.e.from).localeCompare(String(b.e.from)); });
    O.modal('Holidays and time off',
      (all.length ? '<div class="tablewrap"><table class="tbl"><thead><tr><th>Who</th><th>When</th><th>What</th><th></th></tr></thead><tbody>' + all.map(function (x) {
        return '<tr><td>' + esc(x.f.name) + '</td><td>' + esc(span(x.e)) + '</td><td>' + esc(WS.offLabel(x.e)) + (x.e.note ? '<div class="muted sm">' + esc(x.e.note) + '</div>' : '') + '</td>' +
          '<td class="num" style="white-space:nowrap"><button class="btn alt sm" data-toch="' + esc(x.f.id + '|' + x.e.id) + '">Change</button> <button class="btn alt sm" data-torm="' + esc(x.f.id + '|' + x.e.id) + '">Take off</button></td></tr>';
      }).join('') + '</tbody></table></div>' : '<div class="muted">Nobody is booked off.</div>'),
      '+ Time off', function () { O.timeOff(); }, 'wide');
    function find(k) { var p = k.split('|'), f = WS.fitter(p[0]); return { f: f, e: f && (f.timeOff || []).filter(function (x) { return x.id === p[1]; })[0] }; }
    document.querySelectorAll('[data-toch]').forEach(function (b) { b.onclick = function () { var x = find(b.dataset.toch); if (x.e) O.timeOff(x.f.id, null, x.e.id); }; });
    document.querySelectorAll('[data-torm]').forEach(function (b) {
      b.onclick = function () {
        var x = find(b.dataset.torm); if (!x.e || !window.confirm('Take ' + x.f.name.split(' ')[0] + '\'s ' + x.e.kind.toLowerCase() + ' (' + span(x.e) + ') off?')) return;
        x.e.removed = { at: WS.nowStamp(), by: who() }; WS.save(); WS.toast('Taken off. ' + x.f.name.split(' ')[0] + ' is back on those days.', 'ok'); O.timeOffList(); if (O.render && O.screen !== 'home') O.render();
      };
    });
  };

  /* the buttons: Timesheets and the Day planner */
  function addButtons(where) {
    var ph = document.querySelector('.phead'); if (!ph || $('toAdd')) return;
    var sp = ph.querySelector('.sp'); if (!sp) { sp = document.createElement('div'); sp.className = 'sp'; ph.appendChild(sp); }
    sp.insertAdjacentHTML('afterbegin', '<button class="btn alt sm" id="toAdd">+ Time off</button><button class="btn alt sm" id="toList">Holidays</button>');
    $('toAdd').onclick = function () { O.timeOff(null, where === 'planner' ? WS.day(O.planDay || 0) : WS.day(1)); };
    $('toList').onclick = function () { O.timeOffList(); };
  }
  ['timesheets', 'planner'].forEach(function (k) {
    var w0 = W[k];
    W[k] = function () { var r = w0 ? w0.apply(this, arguments) : null; try { addButtons(k); } catch (e) { console.warn('timeoff', e); } return r; };
  });
  if (O.screen === 'timesheets' || O.screen === 'planner') O.render();
})();
