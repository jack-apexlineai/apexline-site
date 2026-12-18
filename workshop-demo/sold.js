/* Sold / no longer ours (18 Dec, the office, a trailer that has been sold: "I don't really want to mark it off the road
   because it's not off the road ... We don't look after that anymore ... take this whole vehicle off this system").
   On the vehicle file: Sold / no longer ours. It asks the day it went and a note, and lists its open jobs and bookings, each
   with Cancel it or Keep it (booked and not started: cancelled unless unticked; work clocked on it: kept unless ticked).
   Then v.sold = { at, by, date, note }: never deleted, so its jobs, sheets and invoices stay for the records, and it comes
   off every working list (WS.isSold, WS.liveVehicles, WS.isOldVeh in store.js). Vehicles, Sold / removed lists them, and
   Put it back on the system undoes it (jobs cancelled when it went stay cancelled; each can be put back from the job).
   Every change is in the vehicle's history (v.soldLog and WS.audit). Office only; loaded last, so it wraps the vehicle file
   after every other screen that adds to it. */
(function () {
  var $ = WS.$, esc = WS.esc, O = WS.O;
  function who() { var u = WS.me && WS.me(); return (u && (u.first ? u.first + (u.last ? ' ' + u.last : '') : u.name || u.username)) || 'Office'; }
  function canSell() { return WS.can ? WS.can('money') || WS.can('bookin') || (WS.me && WS.me() && WS.me().owner) : true; }
  function regOf(v) { return (v && (v.reg || v.fleetNo)) || 'This vehicle'; }
  function clocked(j) { return (j.clockOns || []).some(function (c) { return c && c.start; }); }
  WS.soldOpenJobs = function (v) {
    var open = (WS.OPEN_STATUSES || []).concat(['hold']);
    return (WS.state.jobs || []).filter(function (j) { return j && j.vehicleId === v.id && open.indexOf(j.status) >= 0 && !j.invoiceId; })
      .sort(function (a, b) { return String(a.date || '').localeCompare(String(b.date || '')); });
  };
  function jobLine(j) {
    var f = j.fitterId && WS.fitter(j.fitterId);
    return esc((j.no || 'Job') + ', ' + (j.type || 'job') + (j.date ? ', ' + WS.dateShort(j.date) : '') + ', ' + (WS.statusLabel ? WS.statusLabel(j.status) : j.status) + (f ? ', ' + f.name : ''));
  }
  O.vehicleSold = function (id) {
    var v = WS.vehicle(id); if (!v) return;
    if (!canSell()) { WS.toast('Only the office with Book in or See money can do this.', 'bad'); return; }
    if (WS.isSold(v)) { O.vehicleFile(id); return; }
    var jobs = WS.soldOpenJobs(v), T = WS.day(0);
    var body = '<div class="note" style="font-size:16px;margin-bottom:12px"><b>' + esc(regOf(v)) + '</b> comes off every working list: Vehicles, the calendar, due dates and reminders, the iPads and the customer\'s portal. ' +
      'It is not deleted: its jobs, inspection sheets and invoices stay for the records, and Vehicles, Sold / removed shows it with Put it back.</div>' +
      '<label class="f" style="max-width:220px"><span class="lb" style="font-size:16px;font-weight:800">The day it went</span><input class="in" type="date" id="vsDate" value="' + esc(T) + '" max="' + esc(T) + '" style="font-size:16px;font-weight:700"></label>' +
      '<label class="f"><span class="lb">A note (who to, why), if you like</span><input class="in" id="vsNote" maxlength="160" placeholder="Like: sold by the customer"></label>' +
      (jobs.length ? '<h3 style="margin:14px 0 6px;font-size:18px">Still open on it (' + jobs.length + ')</h3><div class="hint" style="margin-bottom:6px">Ticked: cancelled, and off the calendar and the iPads. Unticked: kept as it is.</div>' +
        jobs.map(function (j, i) {
          var cancel = !clocked(j) && (j.status === 'booked' || j.status === 'hold');
          return '<label class="inline" style="gap:10px;padding:8px 0;border-top:1px solid var(--line);font-size:16px"><input type="checkbox" data-vsjob="' + esc(j.id) + '"' + (cancel ? ' checked' : '') + ' style="width:22px;height:22px"> ' +
            '<span><b>Cancel ' + esc(j.no || 'it') + '</b><span class="muted sm" style="display:block">' + jobLine(j) + (clocked(j) ? '. Work is clocked on it.' : '') + '</span></span></label>';
        }).join('') : '<div class="muted" style="margin-top:8px">Nothing open or booked on it.</div>');
    var busy = false;
    O.modal(regOf(v) + ': sold / no longer ours', body, 'Yes, take it off the system', function (mask) {
      if (busy) return false;
      var date = $('vsDate').value, note = ($('vsNote').value || '').trim();
      if (!/^\d{4}-\d\d-\d\d$/.test(date) || date > T) { WS.toast('Pick the day it went, today or before.', 'bad'); return false; }
      var cut = [].slice.call(mask.querySelectorAll('[data-vsjob]')).filter(function (x) { return x.checked; }).map(function (x) { return x.dataset.vsjob; });
      busy = true;
      var v2 = WS.vehicle(id); if (!v2 || WS.isSold(v2)) { WS.toast(regOf(v) + ' has just been taken off on another computer.', 'bad'); O.closeModal(); O.render(); return false; }
      var by = who(), at = WS.nowStamp(), n = 0;
      cut.forEach(function (jid) {
        var j = WS.job(jid); if (!j || j.status === 'done' || j.status === 'cancelled' || j.invoiceId) return;
        j.cancelled = { reason: 'Vehicle sold', at: at, by: by, date: j.date || (j.held && j.held.date) || '', fitterId: j.fitterId || '', bay: j.bay || (j.held && j.held.bay) || '', status: j.status === 'hold' ? ((j.held && j.held.status) || 'booked') : j.status };
        j.status = 'cancelled'; j.date = ''; j.bay = ''; delete j.held;
        WS.audit(j, by, 'Cancelled: ' + regOf(v2) + ' sold / no longer ours');
        n++;
      });
      v2.sold = { at: at, by: by, date: date, note: note };
      v2.soldLog = (v2.soldLog || []).concat([{ at: at, by: by, what: 'Sold / no longer ours, ' + WS.dateShort(date) + (note ? ' (' + note + ')' : '') + (n ? ', ' + n + ' job' + (n === 1 ? '' : 's') + ' cancelled' : '') }]).slice(-20);
      WS.audit(v2, by, 'Sold / no longer ours, ' + WS.dateShort(date) + (note ? ': ' + note : ''));
      WS.save();
      O.closeModal(); O.render();
      WS.toast(regOf(v2) + ' is off the system (sold ' + WS.dateShort(date) + ')' + (n ? '. ' + n + ' job' + (n === 1 ? '' : 's') + ' cancelled.' : '.') + ' Vehicles, Sold / removed has it.', 'ok');
      return true;
    }, 'wide');
  };
  O.vehicleUnsold = function (id) {
    var v = WS.vehicle(id); if (!v || !WS.isSold(v)) return;
    if (!canSell()) { WS.toast('Only the office with Book in or See money can do this.', 'bad'); return; }
    if (!window.confirm('Put ' + regOf(v) + ' back on the system?\n\nIt goes back on Vehicles, the calendar, due dates, reminders, the iPads and the customer\'s portal. Jobs cancelled when it went stay cancelled.')) return;
    var by = who(), at = WS.nowStamp();
    v.soldLog = (v.soldLog || []).concat([{ at: at, by: by, what: 'Put back on the system (was sold ' + WS.dateShort(v.sold.date || String(v.sold.at).slice(0, 10)) + ')' }]).slice(-20);
    v.sold = null;
    WS.audit(v, by, 'Put back on the system');
    WS.save();
    O.closeModal(); O.render(); O.vehicleFile(id);
    WS.toast(regOf(v) + ' is back on the system.', 'ok');
  };
  /* the vehicle file: Sold / no longer ours, or the big Sold line with Put it back */
  var vf0 = O.vehicleFile;
  if (vf0 && !vf0._sold) {
    O.vehicleFile = function (id) {
      var r = vf0.apply(this, arguments), v = WS.vehicle(id), mb = document.querySelector('.modal .mb');
      if (!v || !mb || $('vSoldBox')) return r;
      if (WS.isSold(v)) {
        var s = v.sold;
        mb.insertAdjacentHTML('afterbegin', '<div class="flagbox" id="vSoldBox" style="margin-bottom:14px;font-size:17px"><b style="font-size:20px">SOLD / NO LONGER OURS</b> since ' + esc(WS.dateShort(s.date || String(s.at).slice(0, 10))) +
          (s.note ? ': ' + esc(s.note) : '') + '<div class="muted sm" style="margin-top:4px">Taken off by ' + esc(s.by || '') + ', ' + esc(String(s.at || '').slice(0, 16).replace('T', ' ')) +
          '. Off every working list; its jobs and invoices are kept.</div>' + (canSell() ? '<button class="btn" id="vSoldUndo" style="margin-top:10px">Put it back on the system</button>' : '') + '</div>');
        if ($('vSoldUndo')) $('vSoldUndo').onclick = function () { O.vehicleUnsold(id); };
        var ok = document.querySelector('.modal [data-ok]'); if (ok) ok.style.display = 'none';   // off the road means nothing for one no longer ours
        var bk = $('vBook'); if (bk) bk.style.display = 'none';
      } else if (canSell()) {
        mb.insertAdjacentHTML('afterbegin', '<div class="inline" id="vSoldBox" style="gap:10px;margin-bottom:12px;flex-wrap:wrap;justify-content:flex-end"><span class="muted sm">Sold, or we no longer look after it?</span>' +
          '<button class="btn alt" id="vSold">Sold / no longer ours</button></div>');
        $('vSold').onclick = function () { O.vehicleSold(id); };
      }
      return r;
    };
    O.vehicleFile._sold = true;
  }
})();
