/* DEMO: the lookup screens. A reg in the sample fleet answers from the sample fleet. Any other reg is looked up for
   real at the DVLA, through ApexLine's own rate limited lookup (never a client's system), so a prospect can type their
   own reg and see their own vehicle. Nothing is ever invented: past the demo's daily limit, or if the DVLA is down, it
   says so. MOT history comes from the DVSA on a live system; in the demo it shows for sample fleet vehicles only. */
(function () {
  var esc = WS.esc;
  function key(reg) { return String(reg || '').toUpperCase().replace(/[^A-Z0-9]/g, ''); }
  function hash(s) { var h = 2166136261; for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
  function mine(k) { return WS.state.vehicles.filter(function (v) { return key(v.reg) === k; })[0] || null; }
  function wait(v) { return new Promise(function (ok) { setTimeout(function () { ok(v); }, 500); }); }
  var TRAILER = /^[A-Z]\d{6}$/;
  var MAKES = [['DAF', 'CF 26t'], ['SCANIA', 'P280'], ['VOLVO', 'FE 26t'], ['MERCEDES-BENZ', 'AROCS 2633'], ['MAN', 'TGS 26.320'], ['IVECO', 'EUROCARGO']];
  var COLOURS = ['WHITE', 'BLUE', 'RED', 'GREEN', 'YELLOW', 'SILVER'];
  function plateYear(k) { var m = /^[A-Z]{2}(\d{2})[A-Z]{3}$/.exec(k); if (!m) return 0; var n = +m[1]; return n === 0 || n === 50 ? 0 : n < 50 ? 2000 + n : 1950 + n; }

  /* the real DVLA answer, through ApexLine's demo lookup (20 a day per visitor, a daily cap for the whole demo) */
  var PROXY = 'https://iyxsehwyvriujaixnwow.supabase.co/functions/v1/demo-dvla';
  function realDvla(k) {
    var ctl = window.AbortController ? new AbortController() : null, t = setTimeout(function () { if (ctl) ctl.abort(); }, 12000);
    return fetch(PROXY, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ reg: k }), signal: ctl ? ctl.signal : undefined })
      .then(function (r) { return r.json(); })
      .then(function (d) {
        clearTimeout(t);
        if (d && d.ok && d.vehicle) return d;
        if (d && (d.code === 'not_found' || d.code === 'bad_reg')) return d;
        return { ok: false, code: 'limit', reason: (d && d.code === 'limit' && d.reason) || 'Lookup limit reached on the demo, or the DVLA is not answering. On your own system there is no limit.' };
      }, function () { clearTimeout(t); return { ok: false, code: 'limit', reason: 'The lookup is not answering right now. Try again in a minute.' }; });
  }
  window.DEMO_LOOKUP = {
    dvla: function (k) {
      if (!mine(k)) return realDvla(k);   // a real vehicle: the real DVLA
      var v = mine(k), h = hash(k), mk = MAKES[h % MAKES.length], yr = (v && v.year) || plateYear(k) || 2017 + (h % 6);
      var T = WS.parse(WS.day(0));
      return wait({ ok: true, reg: k, sample: true, checkedAt: new Date().toISOString(), vehicle: {
        registrationNumber: k, make: v ? String(v.make || mk[0]).toUpperCase() : mk[0], colour: COLOURS[(h >>> 5) % COLOURS.length],
        yearOfManufacture: yr, monthOfFirstRegistration: yr + '-' + String(1 + (h % 12)).padStart(2, '0'), fuelType: 'DIESEL',
        taxStatus: h % 9 === 0 ? 'Untaxed' : 'Taxed', taxDueDate: WS.day(20 + (h % 300)), motStatus: 'No details held by DVLA',
        euroStatus: yr >= 2014 ? 'EURO VI' : 'EURO V', revenueWeight: [18000, 26000, 32000][h % 3] } });
    },
    dvsa: function (k) {
      if (!mine(k)) return wait({ ok: false, code: 'demo', reg: k, reason: 'MOT history appears here on your live system.' });
      var v = mine(k), h = hash(k), yr = (v && v.year) || plateYear(k) || 2017 + (h % 6);
      var expiry = (v && v.annualTest) || WS.day(40 + (h % 200));
      var e = WS.parse(expiry), tests = [], odo = Math.max(1, new Date().getFullYear() - yr) * (52000 + (h % 20000));
      var ADV = ['Nearside front tyre worn close to legal limit (5.2.3)', 'Exhaust has a minor leak of gases (6.1.2)', 'Brake disc worn, pitted or scored, but not seriously weakened (1.1.14)',
        'Windscreen: stone chip in zone B, within prescribed limits (23.1)', 'Oil leak, but not excessive (8.4.1)'];
      var FAIL = ['Headlamp aim too high (32.4)', 'Service brake imbalance across an axle (1.2.1)', 'Side guard insecure (12.1)'];
      for (var i = 0; i < 4; i++) {
        var d = new Date(e.getFullYear() - 1 - i, e.getMonth(), Math.max(1, e.getDate() - 10 - ((h >>> i) % 12)));
        if (d.getFullYear() <= yr) break;
        var km = Math.max(1000, Math.round((odo - i * (odo / (i + 3))) / 100) * 100);
        if ((h >>> (i * 3)) % 6 === 0) {
          tests.push({ date: WS.iso(new Date(d.getTime() + 864e5)), at: WS.iso(new Date(d.getTime() + 864e5)), result: 'PASSED', expiry: WS.iso(new Date(e.getFullYear() - i, e.getMonth(), e.getDate())), odometer: km + 40, unit: 'KM', testNumber: String(4000000000 + (h % 99999999) + i * 3 + 2), defects: [] });
          tests.push({ date: WS.iso(d), at: WS.iso(d), result: 'FAILED', expiry: '', odometer: km, unit: 'KM', testNumber: String(4000000000 + (h % 99999999) + i * 3 + 1),
            defects: [{ type: 'MAJOR', text: FAIL[(h >>> i) % FAIL.length], dangerous: false }, { type: 'ADVISORY', text: ADV[(h >>> (i + 2)) % ADV.length], dangerous: false }] });
        } else {
          tests.push({ date: WS.iso(d), at: WS.iso(d), result: 'PASSED', expiry: WS.iso(new Date(e.getFullYear() - i, e.getMonth(), e.getDate())), odometer: km, unit: 'KM', testNumber: String(4000000000 + (h % 99999999) + i * 3),
            defects: (h >>> (i + 1)) % 3 === 0 ? [{ type: 'ADVISORY', text: ADV[(h >>> (i + 4)) % ADV.length], dangerous: false }] : [] });
        }
      }
      tests.sort(function (a, b) { return a.at < b.at ? 1 : -1; });
      return wait({ ok: true, reg: k, sample: true, checkedAt: new Date().toISOString(), expiry: tests.length ? expiry : (TRAILER.test(k) ? WS.day(60) : expiry), tests: tests,
        vehicle: { make: v ? String(v.make || '').toUpperCase() : '', model: v ? String(v.model || '').toUpperCase() : '', hasOutstandingRecall: 'No' } });
    }
  };

  /* the lookup starts from what the fleet already has (no invented details); DVLA and DVSA answers are added on top */
  WS.regLookup = function (input) {
    var reg = WS.normReg(input);
    if (reg.length < 2) return null;
    var v = mine(key(reg));
    if (!v) return { reg: reg, inFleet: false, vehicle: null, make: '', model: '', year: '', weight: 0, operator: null, nextPmi: '' };
    return { reg: v.reg, inFleet: true, vehicle: v, make: v.make || '', model: v.model || '', year: v.year || '', colour: v.colour || '',
      fuel: v.fuel || '', weight: v.weightKg || 0, testDue: v.annualTest || '', operator: WS.operator(v.operatorId), nextPmi: v.nextPmi || '' };
  };
  WS.regLookupHtml = function (r) {
    var row = function (k, val) { return val ? '<div class="rl-k">' + esc(k) + '</div><div class="rl-v">' + esc(val) + '</div>' : ''; };
    if (!r.inFleet) return '<div class="reglook" data-reg="' + esc(r.reg) + '"><div class="rl-h"><span class="rl-plate">' + esc(r.reg) + '</span>' +
      '<div style="min-width:0"><b>Not in your fleet yet</b><div class="muted sm">Add it below, then put its model and inspection dates in on Vehicles.</div></div></div></div>';
    return '<div class="reglook" data-reg="' + esc(r.reg) + '"><div class="rl-h"><span class="rl-plate">' + esc(r.reg) + '</span>' +
      '<div style="min-width:0"><b>' + esc((r.make + ' ' + r.model).trim()) + '</b><div class="muted sm">Already in your fleet' + (r.operator ? ', ' + esc(r.operator.name) : '') + '</div></div></div>' +
      '<div class="rl-g">' + row('Annual test', r.testDue ? WS.dateUK(r.testDue) : '') + row('Next PMI', r.nextPmi ? WS.dateUK(r.nextPmi) : '') + '</div></div>';
  };

  /* job numbers carry on from the highest one used */
  if (!WS.nextNo) WS.nextNo = function (list, floor) {
    var hi = floor || 0;
    (list || []).forEach(function (x) { var m = String(x.no || '').match(/(\d+)\s*$/); if (m) hi = Math.max(hi, +m[1]); });
    return hi + 1;
  };

})();
