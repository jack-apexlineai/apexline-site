/* Vehicle details by hand, and the DVLA's details when they differ (18 Dec, Lily, SN75 WLF: "it's pulling it up as if it's a
   CF65 ... on the gov website it comes up completely different. How can I change it? ... There's not a button for me to edit
   it"). The model and type came from the Truckfile import; the DVLA never gives a model, so a DVLA check never changed it.
   On the vehicle file, at the top: Edit details (make, model, type, class, year, first registered, colour, fuel, VIN,
   weight, Euro status), and a repeating job (18 Dec, Lily: an engine service "needs to be on repeat once a year"): every
   so many months, next due, kept as the Service due date (store.js DUE_KINDS) so it is on the vehicle calendar, the due
   dates and the Compliance planner like an inspection. Each change goes in the vehicle's history with what it was.
   After a DVLA check, Use the DVLA details lists each field where the DVLA differs from what is kept, ticked, to take. */
(function () {
  var $ = WS.$, esc = WS.esc, O = WS.O; if (!O) return;
  var F = [['make', 'Make'], ['model', 'Model'], ['type', 'Type'], ['class', 'Class'], ['year', 'Year'], ['firstReg', 'First registered'], ['colour', 'Colour'], ['fuel', 'Fuel'], ['vin', 'VIN (chassis number)'], ['weightKg', 'Weight (kg)'], ['euroStatus', 'Euro status']];
  var DV = [['make', 'Make'], ['colour', 'Colour'], ['fuel', 'Fuel'], ['year', 'Year'], ['firstReg', 'First registered'], ['weightKg', 'Weight (kg)'], ['euroStatus', 'Euro status']];
  function who() { var u = WS.me && WS.me(); return (u && (u.first ? u.first + (u.last ? ' ' + u.last : '') : u.name || u.username)) || 'Office'; }
  function can() { return WS.can ? WS.can('bookin') || WS.can('users') || (WS.me && WS.me() && WS.me().owner) : true; }
  function same(a, b) { return String(a == null ? '' : a).trim().toUpperCase() === String(b == null ? '' : b).trim().toUpperCase(); }
  function show(k, v) { if (v == null || v === '') return 'nothing'; if (k === 'firstReg' && /^\d{4}-\d\d/.test(v)) return WS.dateUK ? WS.dateUK(String(v).slice(0, 10)) : v; return String(v); }
  function list(key) { var o = {}; (WS.state.vehicles || []).forEach(function (v) { if (v && v[key]) o[v[key]] = 1; }); return Object.keys(o).sort(); }
  WS.serviceEvery = function (v) { return v && +v.serviceEvery > 0 ? +v.serviceEvery : 12; };
  /* the next one, so many months on (store.js compNextDue keeps the day of the month, the 31st goes to the month's last day) */
  var nd0 = WS.compNextDue;
  if (nd0) WS.compNextDue = function (v, key, doneOn) {
    if (key !== 'serviceDue') return nd0.apply(this, arguments);
    if (!/^\d{4}-\d\d-\d\d$/.test(doneOn || '')) return '';
    var d = WS.parse(doneOn), day = d.getDate(); d.setDate(1); d.setMonth(d.getMonth() + WS.serviceEvery(v));
    d.setDate(Math.min(day, new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate()));
    return WS.iso(d);
  };
  if (WS.COMP_NEXT && !WS.COMP_NEXT.serviceDue) WS.COMP_NEXT.serviceDue = { months: 12, why: 'the service interval' };

  O.vehicleEdit = function (id) {
    var v = WS.vehicle(id); if (!v) return;
    if (!can()) { WS.toast('Changing a vehicle needs Book in jobs. Ask the office.', 'bad'); return; }
    var dl = function (k) { return '<datalist id="ve_' + k + '">' + list(k).slice(0, 200).map(function (x) { return '<option value="' + esc(x) + '">'; }).join('') + '</datalist>'; };
    var inp = function (k, lab, extra) {
      var val = k === 'firstReg' ? String(v[k] || '').slice(0, 10) : v[k] == null ? '' : v[k];
      return '<label class="f"><span class="lb" style="font-weight:800">' + esc(lab) + '</span><input class="in" data-ve="' + k + '" value="' + esc(val) + '"' + (extra || '') + ' style="font-size:16px"></label>';
    };
    var every = +v.serviceEvery > 0 ? +v.serviceEvery : 0;
    var body = '<div class="hint" style="margin-bottom:10px;font-size:15px">Put the details right by hand. Each change goes in ' + esc(v.reg) + '\'s history with what it was. The DVLA never gives the model or type.</div>' +
      '<div class="row">' + inp('make', 'Make') + inp('model', 'Model') + '</div>' +
      '<div class="row">' + inp('type', 'Type', ' list="ve_type"') + inp('class', 'Class', ' list="ve_class"') + '</div>' +
      '<div class="row">' + inp('year', 'Year', ' inputmode="numeric" maxlength="4"') + inp('firstReg', 'First registered', ' type="date"') + inp('colour', 'Colour') + '</div>' +
      '<div class="row">' + inp('fuel', 'Fuel') + inp('weightKg', 'Weight (kg)', ' inputmode="numeric"') + inp('euroStatus', 'Euro status') + '</div>' +
      inp('vin', 'VIN (chassis number)', ' style="text-transform:uppercase"') + dl('type') + dl('class') +
      '<h3 style="margin:16px 0 6px">A job on repeat</h3><div class="hint" style="margin-bottom:6px">Like an engine service once a year. It goes on the vehicle calendar, the due dates and the Compliance planner as Service. Inspections keep their own weeks.</div>' +
      '<div class="row"><label class="f"><span class="lb" style="font-weight:800">Service every</span><select class="in" id="veEvery" style="font-size:16px"><option value="0">Not on repeat</option>' +
      [1, 2, 3, 4, 6, 12, 18, 24].map(function (n) { return '<option value="' + n + '"' + (n === every ? ' selected' : '') + '>' + (n === 12 ? '12 months (once a year)' : n === 24 ? '24 months (every 2 years)' : n + ' month' + (n === 1 ? '' : 's')) + '</option>'; }).join('') + '</select></label>' +
      '<label class="f"><span class="lb" style="font-weight:800">Next service due</span><input class="in" type="date" id="veNext" value="' + esc(v.serviceDue || '') + '" style="font-size:16px"></label>' +
      '<label class="f"><span class="lb" style="font-weight:800">Job type</span><input class="in" id="veSType" value="' + esc(v.serviceType || 'Service') + '" maxlength="40" style="font-size:16px"></label></div>';
    O.modal('Edit details: ' + v.reg, body, 'Save', function (mask) {
      var cur = WS.vehicle(id); if (!cur) return;
      var nv = {}, bits = [];
      mask.querySelectorAll('[data-ve]').forEach(function (x) { nv[x.dataset.ve] = x.value.trim(); });
      if (nv.vin) nv.vin = nv.vin.toUpperCase();
      if (nv.year && !/^(19|20)\d\d$/.test(nv.year)) { WS.toast('Year: 4 numbers, like 2025.', 'bad'); return false; }
      if (nv.weightKg && !/^\d{3,6}$/.test(nv.weightKg)) { WS.toast('Weight: in kg, numbers only, like 18000.', 'bad'); return false; }
      var ev = +$('veEvery').value || 0, nx = $('veNext').value, st = $('veSType').value.trim() || 'Service';
      if (ev && !/^\d{4}-\d\d-\d\d$/.test(nx)) { WS.toast('Put in when the next service is due.', 'bad'); return false; }
      F.forEach(function (f) {
        var k = f[0], was = cur[k], to = nv[k];
        if (k === 'year' || k === 'weightKg') to = to === '' ? '' : +to;
        if (k === 'firstReg' && to && was && String(was).slice(0, 10) === to) return;
        if (same(was, to)) return;
        bits.push(f[1] + ' ' + show(k, was) + ' to ' + show(k, to));
        if (to === '' || to == null) delete cur[k]; else cur[k] = to;
      });
      var wasEv = +cur.serviceEvery > 0 ? +cur.serviceEvery : 0;
      if (ev !== wasEv || (ev && (nx !== (cur.serviceDue || '') || st !== (cur.serviceType || 'Service')))) {
        if (ev) {
          bits.push(st + ' on repeat every ' + ev + ' month' + (ev === 1 ? '' : 's') + ', next due ' + WS.dateUK(nx) + (wasEv ? ' (was every ' + wasEv + ' months, due ' + (cur.serviceDue ? WS.dateUK(cur.serviceDue) : 'nothing') + ')' : ''));
          cur.serviceEvery = ev; cur.serviceDue = nx; cur.serviceType = st;
          if (cur.compSkip && cur.compSkip.serviceDue && cur.compSkip.serviceDue.date !== nx) delete cur.compSkip.serviceDue;
        } else {
          bits.push((cur.serviceType || 'Service') + ' taken off repeat (was every ' + wasEv + ' months)');
          cur.serviceEvery = 0; cur.serviceDue = ''; if (cur.compSkip) delete cur.compSkip.serviceDue;
        }
      }
      if (!bits.length) { WS.toast('Nothing changed.', ''); return false; }
      WS.audit(cur, who(), 'Details changed in the office: ' + bits.join('; '));
      WS.save(); O.closeModal(); O.render(); O.vehicleFile(id);
      WS.toast(cur.reg + ' saved.', 'ok');
      return true;
    }, 'wide');
  };

  /* after a DVLA check: each field where the DVLA differs, ticked, to take */
  O.vehicleDvlaTake = function (id, res) {
    var v = WS.vehicle(id); if (!v || !res || !res.ok) return;
    var f = WS.dvlaFields(res.vehicle), rows = DV.filter(function (d) { var k = d[0]; return f[k] != null && f[k] !== '' && !(k === 'firstReg' && String(v[k] || '').slice(0, 7) === String(f[k]).slice(0, 7)) && !same(v[k], f[k]); });
    var body = '<div class="hint" style="margin-bottom:10px;font-size:15px">' + (rows.length ? 'Where the DVLA differs from what ' + esc(v.reg) + ' has. Ticked ones are taken.' : 'Everything the DVLA holds already matches.') +
      ' The DVLA never gives the model or type: change those with Edit details.</div>' +
      (rows.length ? '<div class="tablewrap"><table class="tbl" id="dvTake"><thead><tr><th></th><th>Detail</th><th>Kept now</th><th>The DVLA says</th></tr></thead><tbody>' + rows.map(function (d) {
        return '<tr><td><input type="checkbox" data-dvt="' + d[0] + '" checked style="width:20px;height:20px"></td><td class="b">' + esc(d[1]) + '</td><td>' + esc(show(d[0], v[d[0]])) + '</td><td class="b">' + esc(show(d[0], f[d[0]])) + '</td></tr>';
      }).join('') + '</tbody></table></div>' : '');
    O.modal('Use the DVLA details: ' + v.reg, body, rows.length ? 'Use the ticked ones' : '', function (mask) {
      var cur = WS.vehicle(id); if (!cur) return;
      var bits = [];
      mask.querySelectorAll('[data-dvt]').forEach(function (x) { if (!x.checked) return; var k = x.dataset.dvt; bits.push(k + ' ' + show(k, cur[k]) + ' to ' + show(k, f[k])); cur[k] = f[k]; });
      cur.dvla = { checkedAt: res.checkedAt || new Date().toISOString(), taxStatus: f.taxStatus || '', taxDue: f.taxDue || '', euroStatus: f.euroStatus || '', motStatus: (res.vehicle || {}).motStatus || '', motExpiry: f.annualTest || '' };
      if (f.annualTest && !cur.annualTest) cur.annualTest = f.annualTest;
      if (bits.length) WS.audit(cur, who(), 'Taken from the DVLA: ' + bits.join('; '));
      WS.save(); O.closeModal(); O.render(); O.vehicleFile(id);
      WS.toast(bits.length ? cur.reg + ': ' + bits.length + ' detail' + (bits.length === 1 ? '' : 's') + ' taken from the DVLA.' : cur.reg + ': DVLA check kept, nothing changed.', 'ok');
      return true;
    }, 'wide');
  };

  /* the vehicle file: Edit details at the top */
  var vf0 = O.vehicleFile;
  if (vf0 && !vf0._ve) {
    O.vehicleFile = function (id) {
      var r = vf0.apply(this, arguments), v = WS.vehicle(id), mb = document.querySelector('.modal .mb');
      if (!v || !mb || $('veEdit') || !can() || (WS.isSold && WS.isSold(v))) return r;
      mb.insertAdjacentHTML('afterbegin', '<div class="inline" style="gap:10px;margin-bottom:12px;flex-wrap:wrap"><button class="btn" id="veEdit" style="font-size:16px">Edit details</button>' +
        '<span class="muted sm">Make, model, type and the rest' + (+v.serviceEvery > 0 ? '. ' + esc(v.serviceType || 'Service') + ' every ' + v.serviceEvery + ' months, next ' + esc(WS.dateUK(v.serviceDue)) : '') + '</span></div>');
      $('veEdit').onclick = function () { O.vehicleEdit(id); };
      return r;
    };
    O.vehicleFile._ve = true;
  }
})();
