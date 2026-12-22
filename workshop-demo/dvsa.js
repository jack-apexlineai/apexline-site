/* DVSA MOT history, live (cars, vans, HGVs and trailers): the workshop's own dvsa function holds the DVSA keys and
   asks the MOT history API. Each answer is kept 24 hours on the server and on this device.
   - Book in and New vehicle: the annual test (MOT) expiry and the last test show next to the DVLA details.
   - The vehicle file: every test, newest first, with date, result, odometer, failures and advisories.
   - The DVSA expiry fills the vehicle's annual test date when it is missing or older, with a note that it came
     from the DVSA, so the vehicle calendar and the reminders use the real date. */
(function () {
  var esc = WS.esc, O = WS.O, $ = WS.$;
  var TTL = 24 * 3600 * 1000, KEY = 'wsDemo:dvsa:';
  function key(reg) { return String(reg || '').toUpperCase().replace(/[^A-Z0-9]/g, ''); }
  function cached(reg) {
    try { var c = JSON.parse(localStorage.getItem(KEY + key(reg)) || 'null'); return c && Date.now() - c.at < TTL ? c.res : null; } catch (e) { return null; }
  }
  var last = {};
  function keep(reg, res) {
    if (res) last[key(reg)] = { at: Date.now(), res: res };
    if (!res || !(res.ok || res.code === 'not_found')) return;
    try { localStorage.setItem(KEY + key(reg), JSON.stringify({ at: Date.now(), res: res })); } catch (e) {
      // a long history can fill the browser's space: drop the oldest kept answers and try once more
      try { Object.keys(localStorage).filter(function (k) { return k.indexOf(KEY) === 0; }).slice(0, 50).forEach(function (k) { localStorage.removeItem(k); });
        localStorage.setItem(KEY + key(reg), JSON.stringify({ at: Date.now(), res: res })); } catch (e2) { }
    }
  }
  function known(reg) { var c = cached(reg), l = last[key(reg)]; return c || (l && Date.now() - l.at < 10 * 60 * 1000 ? l.res : null); }

  /* always resolves, never throws */
  WS.dvsaLookup = function (reg, fresh) {
    var k = key(reg);
    if (!/^[A-Z0-9]{2,8}$/.test(k)) { var bad = { ok: false, code: 'bad_reg', reason: 'That does not look like a registration or trailer number.' }; keep(k, bad); return Promise.resolve(bad); }
    var c = !fresh && cached(k);
    if (c) return Promise.resolve(c);
    if (!window.NB || !NB.sb) {   // DEMO: sample answers, never a real call
      var demo = window.DEMO_LOOKUP ? DEMO_LOOKUP.dvsa(k) : Promise.resolve({ ok: false, code: 'not_set_up', reason: 'Not switched on in this demo.' });
      return demo.then(function (res) { keep(k, res); return res; });
    }
    if (navigator.onLine === false) { var off = { ok: false, code: 'offline', reason: 'No signal: the MOT history needs signal.' }; keep(k, off); return Promise.resolve(off); }
    return NB.sb.functions.invoke('dvsa', { body: { reg: k, fresh: !!fresh } }).then(function (r) {
      var d = r && r.data;
      if (!d && r && r.error && r.error.context && r.error.context.json) return r.error.context.json().catch(function () { return null; });
      return d;
    }).then(function (d) {
      var res = d && typeof d === 'object' ? d : { ok: false, code: 'down', reason: 'The DVSA MOT history is not answering right now. Try again in a minute.' };
      if (res.ok) { res.tests = res.tests || []; res.vehicle = res.vehicle || {}; }
      keep(k, res);
      return res;
    }).catch(function () {
      var down = { ok: false, code: 'down', reason: 'The DVSA MOT history is not answering right now. Try again in a minute.' };
      keep(k, down);
      return down;
    });
  };
  /* both checks at once: Book in and New vehicle */
  WS.vehicleChecks = function (reg, fresh) {
    return Promise.all([WS.dvlaLookup ? WS.dvlaLookup(reg, fresh) : null, WS.dvsaLookup(reg, fresh)]);
  };

  /* the DVSA expiry goes on the vehicle when it is missing or older than the DVSA's; returns true if it changed */
  WS.applyDvsa = function (v, res) {
    if (!v || !res || !res.ok || !res.expiry) return false;
    if (v.annualTest && v.annualTest >= res.expiry) return false;
    var was = v.annualTest || '';
    v.annualTest = res.expiry;
    v.annualTestSource = 'DVSA';
    v.annualTestNote = 'From the DVSA MOT history, checked ' + WS.dateUK(String(res.checkedAt || WS.day(0)).slice(0, 10)) + (was ? ' (was ' + WS.dateUK(was) + ')' : '');
    return true;
  };
  WS.dvsaFields = function (res) {
    if (!res || !res.ok) return {};
    var f = {};
    if (res.expiry) { f.annualTest = res.expiry; f.annualTestSource = 'DVSA'; f.annualTestNote = 'From the DVSA MOT history, checked ' + WS.dateUK(String(res.checkedAt || WS.day(0)).slice(0, 10)); }
    if (res.vehicle && res.vehicle.model) f.model = String(res.vehicle.model);
    return f;
  };

  /* ---------------- how it looks ---------------- */
  var RES = { PASSED: ['Pass', 'ok'], FAILED: ['Fail', 'bad'], PRS: ['Pass after repair at test', 'warn'], ABANDONED: ['Abandoned', 'bad'], ABORTED: ['Aborted', 'bad'] };
  var DEF = { ADVISORY: 'Advisory', MINOR: 'Minor', MAJOR: 'Major', DANGEROUS: 'Dangerous', FAIL: 'Fail', PRS: 'Repaired at test', 'USER ENTERED': 'Note' };
  function day(d) { return d ? WS.dateUK(String(d).slice(0, 10)) : ''; }
  function km(t) { return t.odometer !== '' && t.odometer != null ? (+t.odometer).toLocaleString('en-GB') + ' ' + String(t.unit || '').toLowerCase().replace('mi', 'miles') : ''; }
  function expiryRow(res, v) {
    var T = WS.day(0), e = res.expiry;
    if (!e) return '<div class="rl-k">Annual test</div><div class="rl-v"><span class="muted">No test on record yet</span></div>';
    var cls = e < T ? 'bad' : e < WS.isoAdd(T, 30) ? 'warn' : '';
    var mm = v && v.annualTest && v.annualTest > e ? ' <span class="muted sm">(your record says ' + esc(WS.dateUK(v.annualTest)) + ')</span>' : '';
    var first = !(res.tests || []).length;   // never tested: the date is when the first test is due
    return '<div class="rl-k">Annual test</div><div class="rl-v ' + cls + '">' + (first ? (e < T ? 'First test was due ' : 'First test due ') : e < T ? 'Expired ' : 'Expires ') + esc(day(e)) + '</div>' + (mm ? '<div class="rl-k"></div><div class="rl-v">' + mm + '</div>' : '');
  }
  function testHtml(t, full) {
    var r = RES[t.result] || [t.result || 'Test', ''];
    var defs = (t.defects || []);
    var bad = defs.filter(function (d) { return /MAJOR|DANGEROUS|FAIL/.test(d.type) || d.dangerous; }), adv = defs.filter(function (d) { return d.type === 'ADVISORY'; });
    var line = '<div class="mh-top"><b>' + esc(day(t.date)) + '</b>' + O.pill(r[0], r[1]) + '<span class="muted sm">' + esc([km(t), t.testNumber ? 'test ' + t.testNumber : ''].filter(Boolean).join(' · ')) + '</span></div>';
    if (!full) return line + (defs.length ? '<div class="muted sm">' + (bad.length ? bad.length + ' failure' + (bad.length === 1 ? '' : 's') + ', ' : '') + adv.length + ' advisor' + (adv.length === 1 ? 'y' : 'ies') + '</div>' : '');
    return '<div class="mh-test">' + line + (defs.length ? '<ul class="mh-defs">' + defs.map(function (d) {
      var cls = d.dangerous || d.type === 'DANGEROUS' ? 'bad' : /MAJOR|FAIL/.test(d.type) ? 'bad' : d.type === 'ADVISORY' ? 'warn' : '';
      return '<li><span class="mh-t ' + cls + '">' + esc(DEF[d.type] || d.type) + (d.dangerous && d.type !== 'DANGEROUS' ? ', dangerous' : '') + '</span>' + esc(d.text) + '</li>';
    }).join('') + '</ul>' : '') + '</div>';
  }
  /* the short version: Book in and New vehicle */
  WS.motShortHtml = function (res, v) {
    if (!res) return '';
    if (!res.ok) return '<div class="rl-l">MOT · DVSA</div><div class="rl-dvla ' + (res.code === 'not_found' || res.code === 'bad_reg' || res.code === 'demo' ? 'warn' : 'bad') + '">' +
      esc(res.code === 'not_found' ? 'The DVSA has no MOT record for that registration. A new vehicle has none until its first test.' : (res.reason || 'The DVSA MOT history is not answering right now.')) + '</div>';
    var t0 = (res.tests || [])[0];
    return '<div class="rl-l">MOT · DVSA</div><div class="rl-g">' + expiryRow(res, v) + '</div>' +
      (t0 ? '<div class="mh-last"><span class="muted sm">Last test</span>' + testHtml(t0, false) + '</div>' : '') +
      ((res.tests || []).length > 1 ? '<div class="muted sm" style="margin-top:4px">' + res.tests.length + ' tests on record: the full history is on the vehicle file.</div>' : '');
  };
  /* the full history: the vehicle file */
  WS.motFullHtml = function (res, v) {
    if (!res.ok) return WS.motShortHtml(res, v);
    var tests = res.tests || [];
    return '<div class="rl-g" style="margin-top:8px">' + expiryRow(res, v) +
      (res.vehicle.hasOutstandingRecall === 'Yes' || res.vehicle.hasOutstandingRecall === true ? '<div class="rl-k">Recall</div><div class="rl-v warn">Outstanding safety recall</div>' : '') + '</div>' +
      (v && v.annualTestSource === 'DVSA' ? '<div class="hint" style="margin:6px 0">The annual test date on this vehicle came from the DVSA. ' + esc(v.annualTestNote || '') + '</div>' : '') +
      (tests.length ? '<div class="mh-list">' + tests.map(function (t) { return testHtml(t, true); }).join('') + '</div>' : '<div class="muted sm" style="margin-top:6px">No tests on record yet.</div>');
  };

  /* ---------------- the lookup result: add the DVSA answer ---------------- */
  var look0 = WS.regLookup;
  WS.regLookup = function (input) {
    var r = look0(input);
    if (!r) return r;
    var d = known(r.reg);
    if (d) {
      r.dvsa = d;
      if (d.ok && !r.inFleet && d.vehicle && d.vehicle.model && !r.model) r.model = String(d.vehicle.model);
    }
    return r;
  };
  var html0 = WS.regLookupHtml;
  WS.regLookupHtml = function (r) {
    var base = html0(r);
    if (!r.dvsa) return base;
    return base.replace(/<\/div>$/, WS.motShortHtml(r.dvsa, r.vehicle) + '</div>');
  };

  /* ---------------- New vehicle: Look up asks the DVSA too ---------------- */
  var add0 = O.addVehicle;
  O.addVehicle = function (opId) {
    var r = add0.apply(this, arguments);
    var b = $('nLook'), reg = $('nReg');
    if (!b || !reg) return r;
    O._dvsaFill = null;
    b.textContent = 'Look up with the DVLA and DVSA';
    if (!$('nMot')) $('nLookRes').insertAdjacentHTML('afterend', '<div id="nMot" class="muted sm" style="margin:-4px 0 10px"></div>');
    var go = function () {
      var k = key(reg.value); if (!k) return;
      $('nMot').innerHTML = 'Checking the MOT history...';
      WS.dvsaLookup(k).then(function (res) {
        var box = $('nMot'); if (!box) return;
        box.innerHTML = '<div class="reglook">' + WS.motShortHtml(res) + '</div>';
        if (!res.ok) { O._dvsaFill = null; return; }
        var f = WS.dvsaFields(res);
        O._dvsaFill = { reg: k, fields: f };
        if (f.annualTest && $('nTest')) $('nTest').value = f.annualTest;   // the DVSA date beats the DVLA one
        if (f.model && $('nModel') && !$('nModel').value) $('nModel').value = f.model;
        if (WS.newVehLooked) WS.newVehLooked({ make: $('nMake') ? $('nMake').value : '', model: f.model || ($('nModel') ? $('nModel').value : ''), weightKg: O._dvlaFill && O._dvlaFill.fields ? O._dvlaFill.fields.weightKg : 0 });   // a van (22 Dec)
      });
    };
    b.addEventListener('click', go);
    reg.addEventListener('keydown', function (e) { if (e.key === 'Enter') go(); });
    return r;
  };

  /* ---------------- the vehicle file: MOT history, loaded as it opens ---------------- */
  var vf0 = O.vehicleFile;
  O.vehicleFile = function (id) {
    var r = vf0.apply(this, arguments);
    var v = WS.vehicle(id), mb = document.querySelector('.modal .mb');
    if (!v || !mb || $('motCard')) return r;
    var html = '<div class="card tight" id="motCard" style="margin:0 0 14px"><div class="inline" style="gap:10px;flex-wrap:wrap">' +
      '<h3 style="margin:0">MOT history</h3><span class="muted sm">From the DVSA</span>' +
      '<button type="button" class="btn alt sm" id="motGo" style="margin-left:auto">Check again</button></div><div id="motRes" class="muted sm" style="margin-top:6px">' +
      'Loading the MOT history...' + '</div></div>';
    var dc = $('dvlaCard');
    if (dc) dc.insertAdjacentHTML('afterend', html); else mb.insertAdjacentHTML('afterbegin', html);
    function load(fresh) {
      WS.dvsaLookup(v.reg, fresh).then(function (res) {
        var box = $('motRes'); if (!box) return;
        var cur = WS.vehicle(v.id);
        if (cur && WS.applyDvsa(cur, res)) {
          WS.save();
          WS.toast(cur.reg + ': annual test date set to ' + WS.dateUK(cur.annualTest) + ' from the DVSA.', 'ok');
        }
        box.className = ''; box.innerHTML = WS.motFullHtml(res, cur || v);
      });
    }
    $('motGo').onclick = function () { $('motRes').innerHTML = 'Checking...'; load(true); };
    load(false);
    return r;
  };

})();
