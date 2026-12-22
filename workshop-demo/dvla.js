/* DVLA lookup, live: type a reg (Book in, New vehicle, or Check with the DVLA on a vehicle) and the workshop's own
   dvla function asks the DVLA Vehicle Enquiry Service. The key stays on the server. Each answer is kept for 24 hours,
   on the server and on this device, so looking the same reg up again is instant and free.
   The DVLA holds tax, make, colour, year, fuel, weight and Euro status. Lorry annual tests (MOT) and their history
   come from the DVSA instead: see dvsa.js. */
(function () {
  var esc = WS.esc, O = WS.O, $ = WS.$;
  var TTL = 24 * 3600 * 1000, KEY = 'wsDemo:dvla:';
  var MAKES = { 'DAF TRUCKS': 'DAF', 'MERCEDES-BENZ': 'Mercedes-Benz', 'MAN': 'MAN', 'VOLVO': 'Volvo', 'SCANIA': 'Scania', 'IVECO': 'Iveco',
    'RENAULT TRUCKS': 'Renault Trucks', 'RENAULT': 'Renault', 'FORD': 'Ford', 'ISUZU': 'Isuzu', 'ISUZU TRUCKS': 'Isuzu', 'VAUXHALL': 'Vauxhall',
    'VOLKSWAGEN': 'Volkswagen', 'DENNIS EAGLE': 'Dennis Eagle', 'DENNIS': 'Dennis', 'FUSO': 'Fuso', 'MITSUBISHI FUSO': 'Fuso' };
  function title(s) { return String(s || '').toLowerCase().replace(/(^|[\s-])([a-z])/g, function (m, a, b) { return a + b.toUpperCase(); }); }
  function makeName(s) { var u = String(s || '').toUpperCase().trim(); return MAKES[u] || title(u); }
  function key(reg) { return String(reg || '').toUpperCase().replace(/[^A-Z0-9]/g, ''); }
  function cached(reg) {
    try { var c = JSON.parse(localStorage.getItem(KEY + key(reg)) || 'null'); return c && Date.now() - c.at < TTL ? c.res : null; } catch (e) { return null; }
  }
  var last = {};   // this session's latest answer per reg, including "not answering" (never kept on the device)
  function keep(reg, res) {
    if (res) last[key(reg)] = { at: Date.now(), res: res };
    if (!res || !(res.ok || res.code === 'not_found')) return;   // only real answers are kept, never "the DVLA was down"
    try { localStorage.setItem(KEY + key(reg), JSON.stringify({ at: Date.now(), res: res })); } catch (e) { }
  }

  /* ask the DVLA (through the workshop's own function); always resolves, never throws */
  WS.dvlaLookup = function (reg, fresh) {
    var k = key(reg);
    if (!/^[A-Z0-9]{2,8}$/.test(k)) { var bad = { ok: false, code: 'bad_reg', reason: 'That does not look like a registration. Check it and try again.' }; keep(k, bad); return Promise.resolve(bad); }
    var c = !fresh && cached(k);
    if (c) return Promise.resolve(c);
    if (!window.NB || !NB.sb) {   // DEMO: sample answers, never a real call
      var demo = window.DEMO_LOOKUP ? DEMO_LOOKUP.dvla(k) : Promise.resolve({ ok: false, code: 'not_set_up', reason: 'Not switched on in this demo.' });
      return demo.then(function (res) { keep(k, res); return res; });
    }
    if (navigator.onLine === false) { var off = { ok: false, code: 'offline', reason: 'No signal: the DVLA check needs signal. You can still book it in by hand.' }; keep(k, off); return Promise.resolve(off); }
    return NB.sb.functions.invoke('dvla', { body: { reg: k, fresh: !!fresh } }).then(function (r) {
      var d = r && r.data;
      if (!d && r && r.error && r.error.context && r.error.context.json) return r.error.context.json().catch(function () { return null; });
      return d;
    }).then(function (d) {
      var res = d && typeof d === 'object' ? d : { ok: false, code: 'down', reason: 'The DVLA lookup is not answering right now. Try again in a minute.' };
      if (res.ok) res.vehicle = res.vehicle || {};
      keep(k, res);
      return res;
    }).catch(function () {
      var down = { ok: false, code: 'down', reason: 'The DVLA lookup is not answering right now. Try again in a minute: you can still book it in by hand.' };
      keep(k, down);
      return down;
    });
  };

  /* what a DVLA answer adds to a vehicle record */
  WS.dvlaFields = function (dv) {
    if (!dv) return {};
    var f = {};
    if (dv.make) f.make = makeName(dv.make);
    if (dv.colour) f.colour = title(dv.colour);
    if (dv.fuelType) f.fuel = title(dv.fuelType);
    if (dv.yearOfManufacture) f.year = +dv.yearOfManufacture;
    if (dv.monthOfFirstRegistration) f.firstReg = dv.monthOfFirstRegistration + '-01';
    if (dv.revenueWeight) f.weightKg = +dv.revenueWeight;
    if (dv.motExpiryDate) f.annualTest = dv.motExpiryDate;
    if (dv.euroStatus) f.euroStatus = dv.euroStatus;
    if (dv.taxDueDate) f.taxDue = dv.taxDueDate;
    if (dv.taxStatus) f.taxStatus = dv.taxStatus;
    return f;
  };

  /* the lookup result: what this system has on the vehicle, plus the DVLA answer when there is one */
  var look0 = WS.regLookup;
  WS.regLookup = function (input) {
    var r = look0(input);
    if (!r) return r;
    var d = cached(r.reg), l = last[key(r.reg)];
    if (!d && l && Date.now() - l.at < 10 * 60 * 1000) d = l.res;
    if (d) {
      r.dvla = d;
      if (d.ok && !r.inFleet) {
        var f = WS.dvlaFields(d.vehicle);
        r.make = f.make || r.make; r.model = r.model || ''; r.year = f.year || r.year; r.weight = f.weightKg || r.weight;
        r.colour = f.colour || ''; r.fuel = f.fuel || '';
      }
    }
    return r;
  };

  function dv(d) {   // dates from the DVLA come as 2027-01-01
    return d ? WS.dateUK(String(d).slice(0, 10)) : '';
  }
  WS.dvlaHtml = function (res, v) {
    if (!res) return '';
    var row = function (k, val, cls) { return val ? '<div class="rl-k">' + esc(k) + '</div><div class="rl-v' + (cls ? ' ' + cls : '') + '">' + val + '</div>' : ''; };
    if (!res.ok) {
      var msg = res.code === 'not_found' ? 'The DVLA has no vehicle with that registration. Trailers are not registered with the DVLA, and a fleet number is not a registration.'
        : (res.reason || 'The DVLA lookup is not answering right now.');
      return '<div class="rl-dvla ' + (res.code === 'not_found' || res.code === 'bad_reg' ? 'warn' : 'bad') + '">' + esc(msg) + '</div>';
    }
    var x = res.vehicle || {}, T = WS.day(0);
    var tax = x.taxStatus ? esc(x.taxStatus) + (x.taxDueDate ? (x.taxStatus === 'Taxed' ? ' until ' : ', due ') + esc(dv(x.taxDueDate)) : '') : '';
    var taxCls = x.taxStatus && x.taxStatus !== 'Taxed' ? 'bad' : x.taxDueDate && x.taxDueDate < WS.isoAdd(T, 30) ? 'warn' : '';
    var mot = x.motExpiryDate ? (x.motStatus ? esc(x.motStatus) + ', ' : '') + 'expires ' + esc(dv(x.motExpiryDate))
      : x.motStatus && /no details/i.test(x.motStatus) ? '<span class="muted">Not held by the DVLA: see the DVSA below.</span>'
      : x.motStatus ? esc(x.motStatus) : '';
    var motCls = x.motExpiryDate && x.motExpiryDate < T ? 'bad' : x.motExpiryDate && x.motExpiryDate < WS.isoAdd(T, 30) ? 'warn' : '';
    var when = res.checkedAt ? new Date(res.checkedAt) : null;
    var mismatch = v && x.motExpiryDate && v.annualTest && v.annualTest !== x.motExpiryDate
      ? '<div class="rl-dvla warn">Your record says the annual test is due ' + esc(WS.dateUK(v.annualTest)) + '; the DVLA says ' + esc(dv(x.motExpiryDate)) + '.</div>' : '';
    return '<div class="rl-l">' + (res.sample ? 'Sample vehicle in the demo fleet' : 'From the DVLA') + (!res.sample && when ? '<span class="muted sm"> · checked ' + esc(when.toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })) + '</span>' : '') + '</div>' +
      '<div class="rl-g">' +
      row('Make', esc(makeName(x.make))) + row('Colour', esc(title(x.colour))) +
      row('Year made', esc(x.yearOfManufacture || '')) + row('First registered', x.monthOfFirstRegistration ? esc(WS.parse(x.monthOfFirstRegistration + '-01').toLocaleDateString('en-GB', { month: 'short', year: 'numeric' })) : '') +
      row('Fuel', esc(title(x.fuelType))) + row('Gross weight', x.revenueWeight ? (+x.revenueWeight).toLocaleString('en-GB') + ' kg' : '') +
      row('Euro status', esc(x.euroStatus || '')) + row('Road tax', tax, taxCls) + row('MOT', mot, motCls) +
      (x.markedForExport ? row('Export', 'Marked for export', 'warn') : '') +
      '</div>' + mismatch;
  };
  var MOTNOTE = '';   // the MOT part comes from the DVSA (dvsa.js)

  var html0 = WS.regLookupHtml;
  WS.regLookupHtml = function (r) {
    var base = html0(r);
    if (!r.dvla) return base;
    if (!r.inFleet && r.dvla.ok) {
      var f = WS.dvlaFields(r.dvla.vehicle);
      base = '<div class="reglook" data-reg="' + esc(r.reg) + '"><div class="rl-h"><span class="rl-plate">' + esc(r.reg) + '</span>' +
        '<div style="min-width:0"><b>' + esc([f.make, f.year].filter(Boolean).join(', ')) + '</b><div class="muted sm">Not in your fleet yet. Add it below: the DVLA details go with it.</div></div>' +
        '<span class="pill ok rl-src">DVLA</span></div></div>';
    }
    return base.replace(/<\/div>$/, WS.dvlaHtml(r.dvla, r.vehicle) + MOTNOTE + '</div>');
  };

  /* ---------------- New vehicle: a Look up button next to the registration ---------------- */
  var add0 = O.addVehicle;
  O.addVehicle = function (opId) {
    var r = add0.apply(this, arguments);
    var reg = $('nReg');
    if (!reg || $('nLook')) return r;
    O._dvlaFill = null;
    reg.insertAdjacentHTML('afterend', '<button type="button" class="btn alt sm" id="nLook" style="margin-top:6px">Look up with the DVLA</button>');
    reg.closest('.row').insertAdjacentHTML('afterend', '<div id="nLookRes" class="muted sm" style="margin:-4px 0 10px"></div>');
    var go = function () {
      var k = key(reg.value);
      if (!k) { reg.focus(); return; }
      $('nLookRes').innerHTML = 'Checking ' + esc(k) + ' with the DVLA...';
      WS.dvlaLookup(k).then(function (res) {
        var box = $('nLookRes'); if (!box) return;
        if (!res.ok) { box.innerHTML = WS.dvlaHtml(res); O._dvlaFill = null; return; }
        var f = WS.dvlaFields(res.vehicle);
        O._dvlaFill = { reg: k, fields: f };
        if (f.make && !$('nMake').value) $('nMake').value = f.make;
        if (WS.newVehLooked) WS.newVehLooked({ make: f.make, model: $('nModel') ? $('nModel').value : '', weightKg: f.weightKg });   // a van (22 Dec)
        if (f.annualTest && $('nTest')) $('nTest').value = f.annualTest;
        box.innerHTML = '<div class="reglook">' + WS.dvlaHtml(res) + '</div>';
      });
    };
    $('nLook').onclick = go;
    reg.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); go(); } });
    return r;
  };

  /* ---------------- the vehicle file: Check with the DVLA ---------------- */
  var vf0 = O.vehicleFile;
  O.vehicleFile = function (id) {
    var r = vf0.apply(this, arguments);
    var v = WS.vehicle(id), mb = document.querySelector('.modal .mb');
    if (!v || !mb || $('dvlaCard')) return r;
    var snap = v.dvla;
    mb.insertAdjacentHTML('afterbegin', '<div class="card tight" id="dvlaCard" style="margin:0 0 14px"><div class="inline" style="gap:10px;flex-wrap:wrap">' +
      '<h3 style="margin:0">DVLA</h3><span class="muted sm" id="dvlaWhen">' + (snap && snap.checkedAt ? 'Last checked ' + esc(new Date(snap.checkedAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })) : 'Road tax, make, weight and Euro status, live from the DVLA') + '</span>' +
      '<button type="button" class="btn alt sm" id="dvlaGo" style="margin-left:auto">Check with the DVLA</button></div><div id="dvlaRes"></div></div>');
    $('dvlaGo').onclick = function () {
      var b = this; b.disabled = true; b.textContent = 'Checking...';
      WS.dvlaLookup(v.reg, true).then(function (res) {
        b.disabled = false; b.textContent = 'Check again';
        var box = $('dvlaRes'); if (!box) return;
        box.innerHTML = '<div class="reglook" style="margin-top:10px">' + WS.dvlaHtml(res, v) + MOTNOTE + '</div>' +
          (res.ok ? '<button type="button" class="btn sm" id="dvlaSave" style="margin-top:8px">' + (O.vehicleDvlaTake ? 'Use the DVLA details' : 'Save the DVLA details on ' + esc(v.reg)) + '</button>' +
            '<div class="hint" style="margin-top:4px">' + (O.vehicleDvlaTake ? 'Shows where the DVLA differs, to take. The DVLA never gives the model or type: change those with Edit details at the top.' : 'Fills in what is missing (make, colour, fuel, year, weight) and keeps the road tax and Euro status. Your own model and dates stay.') + '</div>' : '');
        if (res.ok && O.vehicleDvlaTake) { $('dvlaSave').onclick = function () { O.vehicleDvlaTake(v.id, res); }; return; }   // 18 Dec (vehedit.js)
        if (res.ok) $('dvlaSave').onclick = function () {
          var f = WS.dvlaFields(res.vehicle), cur = WS.vehicle(v.id); if (!cur) return;
          ['make', 'colour', 'fuel', 'year', 'firstReg', 'weightKg'].forEach(function (k) { if (f[k] && !cur[k]) cur[k] = f[k]; });
          if (f.annualTest && !cur.annualTest) cur.annualTest = f.annualTest;
          cur.dvla = { checkedAt: res.checkedAt || new Date().toISOString(), taxStatus: f.taxStatus || '', taxDue: f.taxDue || '', euroStatus: f.euroStatus || '',
            motStatus: (res.vehicle || {}).motStatus || '', motExpiry: f.annualTest || '' };
          WS.save();
          WS.toast(v.reg + ': DVLA details saved.', 'ok');
          this.disabled = true; this.textContent = 'Saved';
        };
      });
    };
    return r;
  };
})();
