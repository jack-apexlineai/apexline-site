/* Billing at QC (2 Dec): a safety inspection, MOT prep, brake test and the like are SERVICES at their
   price list price (the customer's own price where they have one), not hours. Only the work on defects is charged on time,
   one labour line per defect at the customer's hourly rate. Every part used goes on with a sell price, the ones typed on the
   job card too. A sundries line goes on every invoice when Settings has a figure.
   At Pass QC the office ticks the services sold (ticked for them from the job type and the vehicle's axles), checks the hours
   on each defect and the price on each part, and passes it. That is kept on the job (j.billing) and the invoice is built from
   it, line by line, and goes to Xero the same way. Time clocked on the service itself is still kept, for efficiency.
   Loaded after office2.js and before office3.js. */
(function () {
  var $ = WS.$, esc = WS.esc, O = WS.O;
  function r2(n) { return Math.round((+n || 0) * 100) / 100; }
  function veh(j) { return WS.vehicle(j.vehicleId) || {}; }
  function prices() { return WS.state.prices || []; }
  /* the price list helpers (the live system has them in its price list module) */
  if (!WS.priceItem) WS.priceItem = function (id) { return prices().filter(function (p) { return p.id === id; })[0] || null; };
  if (!WS.priceFor) WS.priceFor = function (pid, opId) {
    var own = (WS.state.customer_prices || []).filter(function (c) { return c.priceId === pid && c.operatorId === opId; })[0], p = WS.priceItem(pid);
    return own ? { price: +own.price, own: true, item: p } : { price: p ? +p.price : 0, own: false, item: p };
  };
  if (!WS.xeroCodeFor) WS.xeroCodeFor = function (l) { var p = l && l.priceId ? WS.priceItem(l.priceId) : null; return (l && l.xeroCode) || (p && p.xeroCode) || ''; };
  if (!WS.isTrailer) WS.isTrailer = function (v) { return !!v && (/trailer/i.test(v.class || '') || /trailer/i.test(v.type || '')); };


  /* how many axles a vehicle has, from its type, class or weight (a 32t rigid is an 8x4, four axles; 24 to 28t a six
     wheeler, three; a trailer three unless it says two). Used to start the inspection sheet and to price the service. */
  WS.expectedAxles = function (v) {
    if (!v) return 2;
    var t = String(v.type || '') + ' ' + String(v.class || '') + ' ' + String(v.model || ''), m = /(\d+(?:\.\d+)?)\s*t\b/i.exec(t), w = m ? +m[1] : (+v.weightKg ? +v.weightKg / 1000 : 0);
    if (/\b8x[24]\b|4 axle/i.test(t)) return 4;
    if (/\b6x[24]\b|3 axle|tri[- ]?axle/i.test(t)) return 3;
    if (WS.isTrailer && WS.isTrailer(v)) return /2 axle|tandem/i.test(t) ? 2 : /single axle|1 axle/i.test(t) ? 1 : 3;
    if (/tractor/i.test(t) || w > 36) return 3;   // an artic tractor unit (a 44t is the train weight): usually a 6x2
    if (w >= 30) return 4;
    if (w >= 23) return 3;
    return 2;
  };
  WS.axleLayoutFor = function (v) {
    if (WS.isTrailer && WS.isTrailer(v)) { var n = WS.expectedAxles(v), out = []; for (var i = 0; i < n; i++) out.push('single'); return out; }
    return { 4: ['steer', 'steer', 'twin', 'twin'], 3: ['steer', 'twin', 'twin'] }[WS.expectedAxles(v)] || ['steer', 'twin'];
  };
  /* how many axles: the inspection sheet (counted there), then the vehicle's remembered layout, then its type */
  WS.axleCount = function (j) {
    var i = j.inspection, v = veh(j), n = (i && i.axles && i.axles.length) || (v.axleLayout && v.axleLayout.length) || WS.expectedAxles(v);
    return Math.max(1, Math.min(6, n));
  };
  /* the sheet's axles against what the vehicle should have: a 32t on a 2 axle sheet is a 2 axle price by mistake */
  function axleWarning(j) {
    var i = j.inspection, v = veh(j), n = i && i.axles && i.axles.length, want = WS.expectedAxles(v);
    if (!n || n === want) return '';
    return '<div class="flagbox" id="bqAxleWarn" style="margin:8px 0">The inspection sheet has <b>' + n + ' axle' + (n === 1 ? '' : 's') + '</b>, but ' + esc(v.reg || 'this vehicle') +
      ' (' + esc(String(v.type || v.class || 'vehicle')) + ') usually has <b>' + want + '</b>. The service is priced on ' + n + ': check the vehicle before you pass it.</div>';
  }
  function findPrice(section, re) { return prices().filter(function (p) { return p.section === section && p.price != null && re.test(p.name); })[0] || null; }
  /* the services a job is ticked for at QC: from its type and the vehicle */
  WS.serviceDefaults = function (j) {
    var v = veh(j), out = [], ax = WS.axleCount(j), tr = WS.isTrailer(v), psv = /psv|bus|coach/i.test(String(v.class || '') + ' ' + String(v.type || ''));
    var t = String(j.type || '').toLowerCase();
    function add(p, qty) { if (p && !out.some(function (x) { return x.priceId === p.id; })) out.push({ priceId: p.id, qty: qty || 1 }); }
    if (/pmi|safety/.test(t)) {
      add(tr ? findPrice('Safety inspection', /trailer/i) : psv ? findPrice('Safety inspection', /psv/i) : findPrice('Safety inspection', new RegExp('^' + Math.min(4, Math.max(2, ax)) + ' axle', 'i')));
      var i = j.inspection;
      if (i && i.brake && ((i.brake.service !== '' && i.brake.service != null) || i.brake.photo)) { var bt = findPrice('Other services', /brake test/i); add(bt, bt && /axle/i.test(bt.unit || '') ? ax : 1); }
    } else if (/mot/.test(t)) {
      add(tr ? findPrice('MOT inspection', ax >= 3 ? /trailer 3/i : /trailer 2/i) : findPrice('MOT inspection', /2, 3, 4 axle/i));
      /* Settings, Invoices: an MOT job (one job card) can also carry the MOT test fee by axle and the lane fee (8 Dec, off by default) */
      if (WS.isMotJob && WS.isMotJob(j) && WS.state.settings.motTestFees) {
        add(tr ? findPrice('MOT test fee', ax >= 3 ? /trailer 3/i : /trailer 2/i) : findPrice('MOT test fee', new RegExp('^' + Math.min(4, Math.max(2, ax)) + ' axle', 'i')));
        add(findPrice('MOT test fee', /lane/i));
      }
    } else if (/callout|call out|breakdown|roadside/.test(t)) add(findPrice('Breakdown service', /call out/i));
    // services booked in, or added on the job card from the price list, at the price on the job
    (j.priceLines || []).forEach(function (l) {
      if (!l || !l.priceId || !WS.priceItem(l.priceId)) return;
      var have = out.filter(function (x) { return x.priceId === l.priceId; })[0];
      if (have) { if (have.price == null && l.price != null) have.price = +l.price; return; }
      out.push({ priceId: l.priceId, qty: +l.qty || 1, price: l.price == null ? null : +l.price });
    });
    return out;
  };
  function stockMatch(p) {
    var no = String(p.partNo || '').trim().toLowerCase(), nm = String(p.desc || p.name || '').trim().toLowerCase();
    return (WS.state.stock || []).filter(function (s) { return no && String(s.partNo || '').toLowerCase() === no; })[0] ||
      (WS.state.stock || []).filter(function (s) { return nm && String(s.name || '').toLowerCase() === nm; })[0] || null;
  }
  /* what the technician wrote they did (a customer, 4 Dec: "basic labour line on invoice, and nothing from the write up from the
     technician"). Each labour line is the defect or job item, then what was done, then hours x rate. The write up comes from
     the defect's own Done note, the work written up on the job card, or the Rectification notes. "Rectified (on the sheet)"
     is not a write up. Where there is none, the line stays as it was. */
  function oneLine(s) { return String(s || '').replace(/\s+/g, ' ').trim(); }
  function realFix(f) { f = oneLine(f); return f && !/^rectified \(on the sheet\)$/i.test(f) ? f : ''; }
  /* the technician's clock card notes for this job (8 Dec: "I only know that through his clock card"): a status on this
     job, or a note naming its reg on a day it was worked. Each with the first name and the date. */
  function regKey(s) { return String(s || '').toUpperCase().replace(/[^A-Z0-9]/g, ''); }
  WS.clockNotes = function (j) {
    var v = WS.vehicle(j.vehicleId) || {}, rk = regKey(v.reg), days = {}, out = [], seen = {};
    if (j.date) days[j.date] = 1;
    (j.clockOns || []).forEach(function (c) { if (c && c.start) days[String(c.start).slice(0, 10)] = 1; });
    ((WS.state.settings || {}).fitters || []).forEach(function (f) {
      (f.dayLog || []).forEach(function (e) {
        (e && e.st || []).forEach(function (s) {
          var n = oneLine(s && s.note), nk = regKey(n), k = n.toLowerCase();
          if (!n || nk === rk || seen[k]) return;   // nothing written, or only the reg (Assisting)
          /* s.job is the job he was paused FROM, so a note there can be about anything (review 8 Dec): only the job he was
             assisting on, or a note naming this job's reg on a day it was worked */
          if (!(s.aj === j.id || (rk.length >= 4 && nk.indexOf(rk) >= 0 && days[e.date]))) return;
          seen[k] = 1;
          out.push({ text: n, by: String(f.name || '').split(' ')[0], date: e.date, at: s.start || e.date });
        });
      });
    });
    return out.sort(function (a, b) { return String(a.at).localeCompare(String(b.at)); });
  };
  function clockText(j) { return WS.clockNotes(j).map(function (c) { return c.by + ' ' + WS.dateShort(c.date) + ': ' + c.text; }); }
  /* before: the rule as it was when invoices already raised were built (no clock card notes), so they never change */
  WS.jobWriteUp = function (j, before) {
    var out = [], seen = {};
    function add(s) { s = oneLine(s).replace(/[.\s]+$/, ''); var k = s.toLowerCase(); if (s && !seen[k]) { seen[k] = 1; out.push(s); } }
    (j.tasks || []).forEach(function (t) { if (t.bd && realFix(t.fix)) add((t.desc || String(t.text || '').replace(/\s*\(\d+m\)\s*$/, '')) + ': ' + realFix(t.fix)); });
    (j.work || []).forEach(function (w) { var f = oneLine(w.fix); if (f && !WS.workDeclined(w)) add([oneLine(w.concern), f].filter(Boolean).join(': ')); });
    add(j.fitterNotes);
    if (!out.length && !before) { var c = clockText(j).join('. '); if (c) out.push(c.length > 300 ? c.slice(0, 297).replace(/\s+\S*$/, '') + '...' : c); }   // nothing written up: the clock card notes, kept short
    var all = out.join('. ');
    return all.length > 4000 ? all.slice(0, 3990).replace(/\s+\S*$/, '') + ' (more on the job card)' : all;   // was cut at 1500 with no word (10 Dec)
  };
  /* the one labour line on an invoice not passed at QC: Workshop labour, then the write up */
  WS.labourDesc = function (j, before) { var w = j ? WS.jobWriteUp(j, before) : ''; return 'Workshop labour' + (w ? ': ' + w : ''); };
  /* passed at QC before the technician wrote it up (8 Dec): a new invoice's bare Workshop labour line carries the write up
     now. Only when the invoice is raised: an invoice already raised keeps its own words. */
  WS.writeUpLabour = function (j, lines) {
    return (lines || []).map(function (l) { return /^workshop labour$/i.test(oneLine(l.desc)) && WS.jobWriteUp(j) ? Object.assign({}, l, { desc: WS.labourDesc(j) }) : l; });
  };
  /* the Rectification the technician wrote on the iPad, with who and when: kept on the job from 8 Dec, before that the
     last Rectification updated on the job's history */
  WS.techWriteUp = function (j) {
    if (!j) return null;
    var d = [], who = [], at = '';
    (j.tasks || []).forEach(function (t) { if (t.bd && realFix(t.fix)) { d.push((t.desc || String(t.text || '').replace(/\s*\(\d+m\)\s*$/, '')) + ': ' + realFix(t.fix)); if (t.doneBy && who.indexOf(t.doneBy) < 0) who.push(t.doneBy); if (t.doneAt > at) at = t.doneAt; } });
    (j.work || []).forEach(function (w) { var f = oneLine(w.fix); if (f && !WS.workDeclined(w)) d.push([oneLine(w.concern), f].filter(Boolean).join(': ')); });
    var sdOn = {}; (j.tasks || []).forEach(function (t) { if (t.sd) sdOn[String(t.item).toLowerCase()] = 1; });   // a sheet defect already on the tasks: once
    (j.defects || []).forEach(function (x) { var f = realFix(x.fix); if (f && !sdOn[String(x.item).toLowerCase()]) { d.push((x.item || 'Defect') + ': ' + f); if (x.rectBy && who.indexOf(x.rectBy) < 0) who.push(x.rectBy); } });
    d = d.filter(function (x, i) { return d.indexOf(x) === i; });
    if (d.length) return { text: d.join('\n'), by: who.join(', '), at: at, src: 'defects' };
    var t = String(j.fitterNotes || '').trim();
    if (t) {
      var by = j.fitterNotesBy || '', at2 = j.fitterNotesAt || '';
      if (!by && !at2) (j.audit || []).forEach(function (a) { if (a && a.what === 'Rectification updated') { by = a.who || ''; at2 = a.at || ''; } });
      return { text: t, by: by, at: at2, src: 'notes' };
    }
    var c = clockText(j);
    return c.length ? { text: c.join('\n'), by: '', at: '', src: 'clock' } : null;
  };
  /* big at the top of the job card and Pass QC; one clipped line in a list, the whole text on hover */
  WS.techWriteUpHtml = function (j, small) {
    var w = WS.techWriteUp(j), rp = !small && WS.rectPhotosHtml ? WS.rectPhotosHtml(j, { big: true }) : '';
    if (!w && rp) return '<div class="card tight techwu" id="jTech" style="margin-bottom:14px;border-left:5px solid var(--ok)"><h3 style="margin:0 0 6px;font-size:19px;font-weight:800">What the technician did</h3>' +
      '<div class="muted sm">Nothing written up yet.</div>' + rp + '</div>';
    if (!w) return '';
    var who = [w.by, w.at ? WS.whenUK(w.at) : ''].filter(Boolean).join(', ');
    if (small) return '<div class="muted sm techwu" title="' + esc(w.text) + '" style="max-width:340px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">Technician: ' + esc(oneLine(w.text.replace(/\n/g, '. '))) + '</div>';
    return '<div class="card tight techwu" id="jTech" style="margin-bottom:14px;border-left:5px solid var(--ok)">' +
      '<h3 style="margin:0 0 6px;font-size:19px;font-weight:800">What the technician did</h3>' +
      '<div id="' + (w.src === 'notes' ? 'jRect' : 'jTechText') + '" style="white-space:pre-wrap;font-size:18px;font-weight:700;line-height:1.4;color:var(--ink)">' + esc(w.text) + '</div>' +
      (who ? '<div class="muted sm" id="jRectBy" style="margin-top:6px">' + esc(who) + '</div>' : '') +
      (w.src === 'clock' ? '<div class="muted sm" style="margin-top:6px">From the clock card: nothing written up on the job.</div>' : '') + rp + '</div>';
  };
  /* everything the technician recorded on the inspection sheet (a customer, 8 Dec: "nothing on there to say that he replaced the
     tacho paper... and the coolant he topped up"): every defect, rectified or not, and every advisory with a note, in the
     technician's own words, with any time typed in the note ("Replaced 0.25", "15 mins", "0.5h"). Each goes on the
     invoice as its own line under the inspection: charged on time when it has time, else at 0 so it still shows. */
  /* third review, 8 Dec: hours from a note are NEVER put in or charged by themselves. They are only a suggestion at Pass QC,
     "From the note: 0.25h?" with a one-tap "Use 0.25h"; the line starts at its clocked task time, else 0 (listed at £0).
     What is suggested: a decimal in brackets, "(.25)" or "(.25" ending a line; one decimal ending a line right next to a
     technician's name ("Replaced <first name> 0.25"); a unit (1.5h, 15 mins) as the last thing on the line, never after after, again,
     in, every, within, cost, £, worn, to or imbalance. Never on a line with a measurement or money word (worn, cost, £,
     pads, tyre, tread, depth, imbalance, left, right, booked, x, mm, psi, litres, %, torque, M12, reading, pressure).
     At most 8 hours on one line. Returns { h, sure }: sure is a name or brackets. */
  var MEASURE = /(?:\bworn\b|\bcost|£|\bpads?\b|\btyres?\b|\btires?\b|\btread\b|\bdepth\b|\bimbalance\b|\bleft\b|\bright\b|\bbooked\b|\bx\b|\bmm\b|\bpsi\b|\blitres?\b|%|\btorque\b|\bM\d+\b|\breading\b|\bpressure\b)/i;
  var NOT_TIME = /(?:\b(?:after|again|in|every|within|cost|worn|to|imbalance)|£)\s*$/i;
  function teamNames() {
    var out = [];
    ((WS.state && WS.state.settings && WS.state.settings.fitters) || []).forEach(function (f) {
      var n = String((f && f.name) || '').trim(); if (!n) return;
      out.push(n); var fn = n.split(/\s+/)[0]; if (fn.length >= 3) out.push(fn);
    });
    return out.map(function (n) { return n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); });
  }
  WS.noteTime = function (s) {
    s = String(s || '');
    var ok = function (h) { return h > 0 && h <= 8 ? r2(h) : 0; }, m, t = 0, re, unit = 0, named = 0;
    s.split(/\n/).forEach(function (ln) { if (MEASURE.test(ln)) return; var r = /\((\d?\.\d{1,2})\s*(?:\)|$)/g, q; while ((q = r.exec(ln))) t += +q[1]; });
    if (ok(t)) return { h: ok(t), sure: true };
    var nm = teamNames(), NM = nm.length ? '(?:' + nm.join('|') + ')' : '';
    s.split(/\n/).forEach(function (ln) {
      ln = ln.replace(/[\s.]+$/, '');
      if (MEASURE.test(ln)) return;
      if (!named && NM) {
        var x = new RegExp('(?:^|\\s)' + NM + '\\s+(\\d?\\.\\d{1,2})$', 'i').exec(ln) || new RegExp('(?:^|[^\\d.\\w])(\\d?\\.\\d{1,2})\\s+' + NM + '$', 'i').exec(ln);
        if (x) named = ok(+x[1]);
      }
      if (!unit) {
        var u = /(?:^|[^\d.\w£])(\d{1,3}(?:\.\d{1,2})?|\.\d{1,2})\s*(h|hr|hrs|hour|hours|min|mins|minute|minutes)$/i.exec(ln);
        if (u && !NOT_TIME.test(ln.slice(0, u.index + 1))) unit = ok(/^m/i.test(u[2]) ? +u[1] / 60 : +u[1]);
      }
    });
    if (named) return { h: named, sure: true };
    return { h: unit, sure: false };
  };
  WS.noteHours = function (s) { return WS.noteTime(s).h; };
  var PART_RE = /replac|top(?:ped)?\s*up|topped|fitted|renew|refill|changed|new\s/i;
  function noteT(fix, note) { var a = WS.noteTime(fix), b = WS.noteTime(note); return a.h && (a.sure || !b.sure) ? a : b.h ? b : a; }
  function cleanFix(f) { return realFix(String(f || '').replace(/^\s*rectified \(on the sheet\)\s*/i, '')); }
  WS.sheetLines = function (j) {
    var out = [], sdT = {};
    (j.tasks || []).forEach(function (t) { if (t && t.sd) { var k = String(t.item || '').toLowerCase(); (sdT[k] = sdT[k] || []).push(t); } });   // a sheet defect that is a task too: one line
    var sheets = (j.motSteps || []).map(function (x) { return x && x.inspection; }).concat([j.inspection]).filter(function (i, n, a) { return i && i.sections && a.indexOf(i) === n; });
    var usedT = {}, seenD = {};   // review 8 Dec: the same defect on an MOT step and the job's sheet is one line, its clocked time once
    sheets.forEach(function (sh, n) {
      sh.sections.forEach(function (sc, si) {
        (sc.items || []).forEach(function (it, ii) {
          if (!it) return;
          if (it.state === 'D') {
            [it].concat(it.more || []).forEach(function (d, k) {
              var t = (sdT[String(it.name || '').toLowerCase()] || [])[k] || null, fix = cleanFix(d.fix) || (t ? cleanFix(t.fix) : ''), note = oneLine(d.note), done = !!(d.rectBy && d.rectAt) || !!(t && t.done);
              var dk = String(it.name || '').toLowerCase() + '|' + note.toLowerCase();
              if ((t && usedT[t.id]) || seenD[dk]) return;
              if (t) usedT[t.id] = 1; seenD[dk] = 1;
              var clocked = t && WS.taskHours ? r2(WS.taskHours(j, t.id)) : 0, nt = noteT(fix, note);
              out.push({ key: t ? 'task:' + t.id : 'sheet:' + n + ':' + si + ':' + ii + ':' + k, task: t ? t.id : '', clocked: clocked, kind: 'D', item: it.name, note: note, fix: fix, done: done, by: d.rectBy || '',
                hours: clocked > 0 ? clocked : 0, noteH: clocked > 0 ? 0 : nt.h, noteSure: nt.sure, part: PART_RE.test(fix + ' ' + note),
                desc: it.name + (note ? ' (' + note + ')' : '') + (done ? ': ' + (fix || 'rectified') : ': defect found, not rectified') });
            });
          } else if (it.state === 'A' && oneLine(it.note)) {
            var nt = oneLine(it.note), ak = 'a|' + String(it.name || '').toLowerCase() + '|' + nt.toLowerCase();
            if (seenD[ak]) return; seenD[ak] = 1;
            var at = WS.noteTime(nt);
            out.push({ key: 'adv:' + n + ':' + si + ':' + ii, kind: 'A', item: it.name, note: nt, fix: '', done: PART_RE.test(nt), by: '',
              hours: 0, noteH: at.h, noteSure: at.sure, part: PART_RE.test(nt), desc: it.name + ' (advisory): ' + nt });
          }
        });
      });
    });
    if (!sheets.length) (j.defects || []).forEach(function (d, k) {   // no sheet on the job: the defects kept on it
      if (sdT[String(d.item || '').toLowerCase()]) return;
      var fix = realFix(d.fix), note = oneLine(d.note), done = !!(d.rectBy && d.rectAt), nt = noteT(fix, note);
      out.push({ key: 'sheet:' + k, kind: 'D', item: d.item || 'Defect', note: note, fix: fix, done: done, by: d.rectBy || '', hours: 0, noteH: nt.h, noteSure: nt.sure, part: PART_RE.test(fix + ' ' + note),
        desc: (d.item || 'Defect') + (note ? ' (' + note + ')' : '') + (done ? ': ' + (fix || 'rectified') : ': defect found, not rectified') });
    });
    return out;
  };
  /* big on the job card and Pass QC: what is on the sheet, so nothing is missed */
  WS.sheetWorkHtml = function (j) {
    var sl = WS.sheetLines(j);
    if (!sl.length) return '';
    return '<div class="card tight" id="jSheetWork" style="margin-bottom:14px;border-left:5px solid var(--warn,#d97706)">' +
      '<h3 style="margin:0 0 6px;font-size:19px;font-weight:800">On the inspection sheet (' + sl.length + ')</h3>' +
      sl.map(function (x) {
        return '<div class="sw-l" data-sw="' + esc(x.key) + '" style="font-size:17px;font-weight:700;line-height:1.4;margin:4px 0">' +
          '<span style="font-weight:800">' + (x.kind === 'A' ? 'Advisory' : x.done ? 'Defect, rectified' : 'Defect, NOT rectified') + ':</span> ' + esc(x.desc) +
          (x.hours || x.noteH ? ' <span class="muted" style="font-weight:700">(' + esc(WS.hrsDec(x.hours || x.noteH)) + 'h' + (x.hours ? '' : ' in the note') + ')</span>' : '') + '</div>';
      }).join('') + '<div class="muted sm" style="margin-top:6px">Each one goes on the invoice as its own line under the inspection.</div></div>';
  };
  /* an invoice not passed at QC: the clocked time is the labour, and each sheet line is listed under it at 0 */
  WS.sheetNoteLines = function (j) {
    return WS.sheetLines(j).map(function (x) { return { name: x.desc + (x.hours ? ', ' + WS.hrsDec(x.hours) + 'h (in the labour above)' : ''), qty: 1, price: 0, note: true }; });
  };
  /* passed at QC before 8 Dec (no notes kept on the billing): what the technician recorded that is on no line yet goes on at 0
     when the invoice is raised, so nothing he wrote is missed. An invoice already raised never changes. */
  WS.qcMissed = function (j, q) {
    var b = j && j.billing; if (!b || b.notes) return [];
    var have = (q.labourLines || []).map(function (l) { return oneLine(l.desc); }).concat((q.priceLines || []).map(function (l) { return oneLine(l.name); })).join(' | ').toLowerCase();
    /* review 8 Dec: a booked defect or job card line was on the Pass QC form then. On no invoice line at all means the office
       unticked it: it stays off. Charged (its defect is on a line) with the write-up missing: the write-up goes on at 0 */
    return WS.defectLines(j).filter(function (d) {
      if (d.keep) return true;
      if (!d.wu) return false;
      var t = oneLine(d.desc), b0 = oneLine(d.base || (t.indexOf(': ') > 0 ? t.slice(0, t.indexOf(': ')) : t)).toLowerCase();
      return !!b0 && have.indexOf(b0) >= 0;
    }).filter(function (d) {
      var t = oneLine(d.desc), k = /^(sheet|adv):/.test(d.key) ? oneLine(d.base) : d.key === 'notes' ? t.replace(/^Technician: /, '') : (t.indexOf(': ') > 0 ? t.slice(t.indexOf(': ') + 2) : t);
      return k && (have.indexOf(k.toLowerCase()) < 0 || (d.sn && have.indexOf(oneLine(d.sn).slice(0, 30).toLowerCase()) < 0));
    }).map(function (d) { return { name: oneLine(d.desc), qty: 1, price: 0, note: true }; });
  };
  /* each defect, with its hours: booked defects, work written up on the job card, and defects off the inspection sheet */
  WS.defectLines = function (j) {
    var out = [], sl = WS.sheetLines(j), onSheet = {};
    sl.forEach(function (x) { if (x.task) onSheet[x.task] = 1; });
    (j.tasks || []).forEach(function (t) {
      if (!t.bd || onSheet[t.id]) return;
      var clocked = WS.taskHours ? Math.round(WS.taskHours(j, t.id) * 100) / 100 : 0, base = t.desc || String(t.text || '').replace(/\s*\(\d+m\)\s*$/, '');
      if (t.sd) { out.push({ key: 'task:' + t.id, desc: base + (t.fix ? ': ' + t.fix : ''), hours: clocked, on: clocked > 0 || !!t.done, sheet: true, base: base, wu: !!realFix(t.fix),
        note: 'found on the inspection sheet, clocked ' + (clocked > 0 ? WS.dur(clocked) : 'nothing') + ' on it' }); return; }
      out.push({ key: 'task:' + t.id, desc: base + (t.fix ? ': ' + t.fix : ''), hours: clocked > 0 ? clocked : +t.hours || 0, on: true, base: base, wu: !!realFix(t.fix),
        note: 'booked ' + (+t.hours > 0 ? WS.dur(+t.hours) : 'no time') + ', clocked ' + (clocked > 0 ? WS.dur(clocked) : 'nothing') + ' on it' });
    });
    (j.work || []).forEach(function (w) { if (WS.workDeclined(w)) return;   // the customer said no: never charged
      out.push({ key: 'work:' + w.id, desc: [w.concern, w.fix].filter(Boolean).join(': ') || 'Work on the job card', hours: parseFloat(w.labour) || 0, on: true, wu: !!oneLine(w.fix), note: w.extraWhy ? 'took longer: ' + w.extraWhy : '' }); });
    /* off the inspection sheet (8 Dec): every defect and every advisory with a note, on by default. With no time it still goes
       on the invoice, at 0 (keep), so it shows there and in Xero */
    sl.forEach(function (x) {
      out.push({ key: x.key, desc: x.desc, hours: x.hours, noteH: x.noteH || 0, noteSure: !!x.noteSure, on: true, sheet: true, keep: true, wu: true, work: x.kind === 'D' && !!x.done, part: x.part, base: x.item, sn: x.note,
        note: (x.kind === 'A' ? 'advisory on the sheet' : x.done ? 'defect on the sheet, rectified' + (x.by ? ' by ' + x.by : '') : 'defect on the sheet, not rectified') + (x.clocked > 0 ? ', clocked ' + WS.dur(x.clocked) + ' on it' : x.hours ? ', time typed on the sheet' : x.noteH ? ', the note has a time: not charged unless you tap Use' : ', no time typed: listed at 0') });
    });
    var rn = (oneLine(j.fitterNotes) || clockText(j).join('. ').slice(0, 300)).replace(/[.\s]+$/, ''), bare = out.filter(function (l) { return !l.wu && l.on; });   // a line that will be charged
    if (rn && !out.some(function (l) { return oneLine(l.desc).toLowerCase().indexOf(rn.toLowerCase()) >= 0; })) {
      if (bare.length) { var l0 = bare[0]; l0.desc = (l0.base || String(l0.desc).replace(/:\s*rectified \(on the sheet\)$/i, '')) + ': ' + rn; l0.wu = true; }
      else out.push({ key: 'notes', desc: 'Technician: ' + rn, hours: 0, on: true, keep: true, wu: true, note: 'what the technician wrote up: listed at 0 unless you put hours on it' });   // never dropped (8 Dec)
    }
    return out;
  };
  /* every part used: from stock (cost known, sell at the markup), and the ones typed on the job card (priced from stock if it has them) */
  WS.partLines = function (j) {
    var mk = WS.rateFor(j.operatorId).markup || 0;
    var out = (j.parts || []).map(function (p, k) { var c = p.noCost || p.cost === '' || p.cost == null || !(+p.cost > 0) ? '' : +p.cost;
      return { key: 'part:' + k, name: p.name, partNo: p.partNo || '', qty: +p.qty || 1, cost: c, sell: p.sell != null && p.sell !== '' ? +p.sell : c === '' ? '' : r2(c * (1 + mk / 100)), on: true }; });
    (j.work || []).forEach(function (w) {
      // extra work the customer said yes to: its part is already in the job's parts (added by the yes), so it is counted once
      var ap = WS.workApr(w), onJob = ap && ap.status === 'Approved' ? +w.aprParts || 0 : 0;
      if (ap && ap.status === 'Declined') return;   // the customer said no: none of it is charged
      (w.parts || []).forEach(function (p, k) {
        if (!p || !(p.desc || p.partNo)) return;
        var s = stockMatch(p), ak = k < onJob && ap.parts ? ap.parts[k] : null;
        // still the part they approved (a write up changed after the yes to another part is billed off the write up)
        if (ak && [p.desc, p.partNo, s && s.name].some(function (x) { return x && String(x).trim().toLowerCase() === String(ak.name || '').trim().toLowerCase(); })) return;
        out.push({ key: 'work:' + w.id + ':' + k, name: (p.desc || p.partNo) + (WS.partUnitName(p.unit) ? ' (' + WS.partUnitName(p.unit) + ')' : ''), partNo: p.partNo || '', qty: parseFloat(p.qty) || 1, cost: s ? +s.cost : '', sell: s ? (+s.sell > 0 ? r2(+s.sell) : r2(s.cost * (1 + mk / 100))) : '', on: true });
      });
    });
    return out;
  };
  WS.sundries = function () { var v = parseFloat((WS.state.settings || {}).sundries); return v > 0 ? r2(v) : 0; };

  /* the invoice figures from what was ticked at QC */
  var q0 = WS.quoteJob;
  /* not passed at QC: the parts written on work lines are on the invoice too (audit C13: INV-1001 missed Pads 199722), at the
     shelf's sell price, or cost plus the customer's markup */
  function withWorkParts(job, q) {
    if (!q || !job || !(job.work || []).length || !WS.partLines) return q;
    var wp = WS.partLines(job).filter(function (p) { return /^work:/.test(p.key); }).map(function (p) { var c = p.cost === '' ? 0 : +p.cost; return { name: p.name, partNo: p.partNo || '', qty: p.qty, cost: c, noCost: p.cost === '', sell: p.sell === '' ? 0 : +p.sell, unpriced: p.sell === '', fromWork: true }; });
    if (!wp.length) return q;
    var add = r2(wp.reduce(function (s, p) { return s + WS.lineAmt(+p.qty || 1, r2(p.sell)); }, 0)), S = WS.state.settings;
    var gross = r2((q.net || 0) + (q.discount || 0) + add), discount = WS.lineAmt(gross, (+q.discountPct || 0) / 100), net = r2(gross - discount), vat = Math.round(net * S.vat) / 100;
    var cost = r2((q.cost || 0) + wp.reduce(function (s, p) { return s + p.cost * p.qty; }, 0));
    return Object.assign({}, q, { workParts: wp, partsNet: r2((q.partsNet || 0) + add), discount: discount, net: net, vat: vat, total: r2(net + vat), cost: cost, margin: net > 0 ? Math.round((net - cost) / net * 1000) / 10 : 0 });
  }
  WS.quoteJob = function (job) {
    var b = job && job.billing;
    if (!b) return withWorkParts(job, q0.apply(this, arguments));
    var S = WS.state.settings, rc = WS.rateFor(job.operatorId);
    var labourLines = (b.labour || []).map(function (l) { return { desc: l.desc, hours: r2(l.hours), rate: r2(l.rate), amount: WS.lineAmt(r2(l.hours), r2(l.rate)) }; });   // to the penny, as Xero (10 Dec)
    var labour = r2(labourLines.reduce(function (s, l) { return s + l.amount; }, 0)), hours = r2(labourLines.reduce(function (s, l) { return s + l.hours; }, 0));
    var priceLines = (b.services || []).map(function (x) { var l = { priceId: x.priceId, name: x.name, qty: +x.qty || 1, price: r2(x.price) }; var c = WS.xeroCodeFor ? WS.xeroCodeFor(l) : ''; if (c) l.xeroCode = c; return l; });
    (b.notes || []).forEach(function (n) { if (n && oneLine(n.desc)) priceLines.push({ name: oneLine(n.desc), qty: 1, price: 0, note: true }); });   // sheet work with no time: at 0, under the inspection
    if (+b.sundries > 0) priceLines.push({ name: 'Sundries', qty: 1, price: r2(b.sundries), sundries: true });
    var fixedNet = r2(priceLines.reduce(function (s, l) { return s + WS.lineAmt(l.qty, l.price); }, 0));
    var parts = (b.parts || []).map(function (p) { return { name: p.name, partNo: p.partNo || '', qty: +p.qty || 1, cost: p.cost === '' || p.cost == null ? 0 : r2(p.cost), noCost: p.cost === '' || p.cost == null, sell: r2(p.sell) }; });
    var partsNet = r2(parts.reduce(function (s, p) { return s + WS.lineAmt(p.qty, p.sell); }, 0));
    var gross = r2(labour + fixedNet + partsNet), discount = WS.lineAmt(gross, (+rc.discount || 0) / 100), net = r2(gross - discount), vat = Math.round(net * S.vat) / 100;
    var cost = r2(parts.reduce(function (s, p) { return s + p.cost * p.qty; }, 0));
    var bq = { billed: true, hours: hours, rate: rc.rate, labour: labour, labourLines: labourLines, partsNet: partsNet, parts: parts, fixedNet: fixedNet, priceLines: priceLines,
      labourCovered: false, discount: discount, discountPct: rc.discount || 0, net: net, vat: vat, total: r2(net + vat), cost: cost, margin: net > 0 ? Math.round((net - cost) / net * 1000) / 10 : 0 };
    return WS.oohApply ? WS.oohApply(job, bq) : bq;   // the out of hours rate, as on an invoice not passed at QC (audit C17)
  };
  /* the VAT and total the Xero way, line by line, from the lines the invoice will carry (10 Dec) */
  var qLines = WS.quoteJob;
  WS.quoteJob = function (job) { var q = qLines.apply(this, arguments); return WS.quoteVat ? WS.quoteVat(job, q) : q; };

  /* how a price list unit is counted (audit C15, review 4 Dec): hours in quarters; litres, miles, metres and kilos in any
     amount above 0; each, per axle and anything else in whole numbers (0.25 of a per axle brake test is refused) */
  WS.unitQty = function (unit) {
    var u = String(unit || '').toLowerCase();
    if (/hour|\bhr/.test(u)) return { whole: false, min: '0.25', step: '0.25' };
    if (/litre|liter|\bltr|\bmile|metre|meter|\bkg|kilo/.test(u)) return { whole: false, min: '0.01', step: 'any' };
    return { whole: true, min: '1', step: '1' };
  };
  /* ---------------- Pass QC: tick the services, check the hours and the prices ---------------- */
  function priceOf(pid, j) { var pr = WS.priceFor ? WS.priceFor(pid, j.operatorId) : { price: (WS.priceItem && WS.priceItem(pid) || {}).price || 0 }; return pr; }
  function svcRow(j, pid, qty, on, price) {
    var p = WS.priceItem ? WS.priceItem(pid) : null; if (!p) return '';
    var pr = priceOf(pid, j);
    if (price != null && !isNaN(+price)) pr = { price: +price, own: pr.own && +price === +pr.price };
    return '<tr data-svc="' + esc(pid) + '"><td><label class="inline" style="gap:8px"><input type="checkbox" class="bqOn"' + (on ? ' checked' : '') + '> ' + esc(p.section + ': ' + p.name) + '</label>' +
      (pr.own ? '<div class="muted sm">their own price</div>' : '') + '</td>' +
      '<td class="num"><input class="in bqQty" type="number" min="' + WS.unitQty(p.unit).min + '" step="' + WS.unitQty(p.unit).step + '" value="' + qty + '" style="width:70px" aria-label="How many"></td>' +
      '<td class="num"><input class="in bqPrice" type="number" min="0" step="0.01" value="' + r2(pr.price) + '" style="width:96px" aria-label="Price each"></td>' +
      '<td class="num bqAmt"></td></tr>';
  }
  function qcBody(j) {
    var rc = WS.rateFor(j.operatorId), sv = WS.serviceDefaults(j), dl = WS.defectLines(j), pl = WS.partLines(j), sund = WS.sundries();
    var noSvc = !sv.length, clocked = r2(WS.hoursBilled ? WS.hoursBilled(j, false) : WS.hoursOn(j, false));   // a finish early yes: at least the book time
    // a job with no service and nothing written up as a defect: the time clocked is the labour, as before
    /* the write-up's own line (notes) is not work: with nothing else, the clocked time is the labour and carries the write-up */
    /* review 8 Dec: sheet lines are listed, not the work. With no service and no booked defect or job card work, the clocked
       time is still billed: the Workshop labour line carries what is not already on a sheet line with its own time */
    if (noSvc && !dl.some(function (d) { return d.on && d.key !== 'notes' && !d.keep; })) {
      var onSheet = r2(dl.reduce(function (a, d) { return a + (d.keep && d.on ? +d.hours || 0 : 0); }, 0)), rest = r2(Math.max(0, clocked - onSheet));
      if (rest > 0 || !dl.some(function (d) { return d.key !== 'notes'; })) dl = dl.filter(function (d) { return d.key !== 'notes'; }), dl.unshift({ key: 'clock', desc: WS.labourDesc(j), hours: rest, on: true, note: (WS.hasTimeAdj && WS.hasTimeAdj(j) ? 'counted on the job (time amended in the office, clocked ' + WS.hrsDec(WS.hoursTaken(j, false)) + 'h) ' : 'clocked on the job ') + WS.hrsDec(clocked) + 'h' + (onSheet ? ', less ' + WS.hrsDec(onSheet) + 'h on the sheet lines' : '') });
    }
    // no service on the job and one defect with no hours: the time clocked on the job is the time on that defect
    var onNoHrs = dl.filter(function (d) { return d.on && !d.hours && d.key !== 'notes' && !d.keep; });
    /* review 8 Dec: a defect rectified on the sheet is work too, so with it on there is no knowing which line the clocked time is
       for: the 0 hours question asks */
    if (noSvc && dl.filter(function (d) { return d.on && d.key !== 'notes' && (!d.keep || d.work); }).length === 1 && onNoHrs.length === 1 && clocked > 0) onNoHrs[0].hours = clocked;
    var me0 = WS.me && WS.me() ? (WS.me().first + ' ' + WS.me().last) : '';
    var opts = prices().filter(function (p) { return p.price != null && !/labour rates/i.test(p.section); })
      .map(function (p) { return '<option value="' + esc(p.id) + '">' + esc(p.section + ': ' + p.name) + '</option>'; }).join('');
    var pf = dl.filter(function (d) { return d.part; });
    return (WS.sheetWorkHtml ? WS.sheetWorkHtml(j) : '') + WS.techWriteUpHtml(j) + '<div class="hint">Tick what was sold. Services go at their price, only defect work goes on time, and every part needs a sell price. The invoice is built from this, line by line.</div>' +
      (j.finishEarly && j.finishEarly.ans === 'yes' ? '<div class="hint" data-billed>Finished early, yes at Job done: the time on it is billed at least the book time, ' + esc(WS.dur(WS.feBook(j))) + ' (time really on the job ' + esc(WS.dur(WS.hoursTaken(j, false))) + ').</div>' : '') +
      axleWarning(j) +
      '<h3 class="bq-h">Services</h3><div class="tablewrap"><table class="tbl fitsm bq-t" id="bqSvc"><thead><tr><th>Service</th><th class="num">Qty</th><th class="num">Price each £</th><th class="num">Amount</th></tr></thead><tbody>' +
      sv.map(function (x) { return svcRow(j, x.priceId, x.qty, !x.off, x.price); }).join('') + '</tbody></table></div>' +
      '<div class="inline" style="gap:8px;margin:6px 0 4px;flex-wrap:wrap"><select class="in" id="bqAdd" style="max-width:340px"><option value="">Add another service</option>' + opts + '</select></div>' +
      (sv.length ? '<div class="muted sm">Ticked from the job type (' + esc(j.type || '') + '), the services booked on the job and the vehicle: ' + WS.axleCount(j) + ' axle' + (WS.axleCount(j) === 1 ? '' : 's') + (WS.isTrailer(veh(j)) ? ', trailer' : '') + '. Time clocked on the service is not charged.</div>' : '') +
      '<h3 class="bq-h">Labour on defects</h3><div class="tablewrap"><table class="tbl fitsm bq-t" id="bqLab"><thead><tr><th>Work</th><th class="num">Hours</th><th class="num">Rate</th><th class="num">Amount</th></tr></thead><tbody>' +
      (dl.length ? dl.map(function (d) {
        return '<tr data-lab="' + esc(d.key) + '"' + (d.keep ? ' data-keep="1"' : '') + '><td><label class="inline" style="gap:8px;align-items:flex-start"><input type="checkbox" class="bqOn"' + (d.on ? ' checked' : '') + '><input class="in bqDesc" value="' + esc(d.desc) + '" aria-label="What was done"></label>' + (d.note ? '<div class="muted sm bqNote">' + esc(d.note) + '</div>' : '') +
          (d.noteH ? '<div class="bqFromNote" style="display:flex;gap:10px;align-items:center;flex-wrap:wrap;margin-top:6px"><span style="font-size:18px;font-weight:800;color:var(--warn,#b45309)">From the note: ' + esc(WS.hrsDec(d.noteH)) + 'h?</span>' +
            '<button type="button" class="btn sm" data-usenote="' + esc(String(d.noteH)) + '">Use ' + esc(WS.hrsDec(d.noteH)) + 'h</button></div>' : '') + '</td>' +
          '<td class="num"><input class="in bqHrs" type="number" min="0" step="0.05" value="' + (d.hours || '') + '" placeholder="0" style="width:76px" aria-label="Hours"></td>' +
          '<td class="num">' + WS.money(rc.rate) + '</td><td class="num bqAmt"></td></tr>';
      }).join('') : '<tr><td colspan="4" class="muted">No defects on this job.</td></tr>') + '</tbody></table></div>' +
      (pf.length ? '<div class="flagbox" id="bqPartFlag" style="margin:10px 0;font-size:17px;font-weight:700"><div style="font-weight:800;font-size:18px">Part used? Price it from stock</div>' +
        pf.map(function (d) { return '<div style="margin-top:4px">' + esc(d.desc) + '</div>'; }).join('') +
        '<button type="button" class="btn sm" id="bqAddPart" style="margin-top:8px">Add a part</button></div>' : '') +
      '<div class="muted sm">At ' + esc(WS.operator(j.operatorId) ? WS.operator(j.operatorId).name + '\'s' : 'the') + ' rate of ' + WS.money(rc.rate) + ' an hour. Clocked on the job: ' + WS.hrsDec(clocked) + ' hours (kept for efficiency).</div>' +
      '<h3 class="bq-h">Parts</h3><div class="tablewrap"><table class="tbl fitsm bq-t" id="bqParts"><thead><tr><th>Part</th><th class="num">Qty</th><th class="num">Cost each £</th><th class="num">Sell each £</th><th class="num">Amount</th></tr></thead><tbody>' +
      (pl.length ? pl.map(function (p) {
        return '<tr data-part="' + esc(p.key) + '"><td><label class="inline" style="gap:8px"><input type="checkbox" class="bqOn"' + (p.on ? ' checked' : '') + '> ' + esc(p.name) + (p.partNo ? ' <span class="muted">' + esc(p.partNo) + '</span>' : '') + '</label></td>' +
          '<td class="num"><input class="in bqQty" type="number" min="0.01" step="any" value="' + p.qty + '" style="width:66px" aria-label="How many"></td>' +
          '<td class="num"><input class="in bqCost" type="number" min="0" step="0.01" value="' + (p.cost === '' ? '' : p.cost) + '" placeholder="not known" style="width:90px" aria-label="Cost each"></td>' +
          '<td class="num"><input class="in bqSell" type="number" min="0" step="0.01" value="' + (p.sell === '' ? '' : p.sell) + '" placeholder="needed" style="width:90px" aria-label="Sell each"></td>' +
          '<td class="num bqAmt"></td></tr>';
      }).join('') : '<tr><td colspan="5" class="muted">No parts used.</td></tr>') + '</tbody></table></div>' +
      (sund ? '<label class="inline" style="gap:8px;margin-top:10px"><input type="checkbox" id="bqSund"' + ((WS.operator(j.operatorId) || {}).noSundries ? '' : ' checked') + '> Sundries, ' + WS.money(sund) +
        ((WS.operator(j.operatorId) || {}).noSundries ? ' <span class="muted sm">(off for this customer)</span>' : '') + '</label>' : '<div class="muted sm" style="margin-top:8px">No sundries line: set the figure in Settings, Invoices.</div>') +
      '<div class="money" id="bqTot" style="margin-top:12px"></div>' +
      '<div class="row" style="margin-top:10px"><label class="f"><span class="lb">Who is signing it off</span><input class="in" id="qBy" value="' + esc(me0) + '"></label>' +
      '<label class="f"><span class="lb">Note</span><input class="in" id="qNote" placeholder="Checked and road tested"></label></div>';
  }
  /* what the form says now */
  function readForm(j) {
    var rc = WS.rateFor(j.operatorId), out = { services: [], labour: [], parts: [], sundries: 0, bad: '', zero: [], notes: [], big: [], wholes: [] };
    document.querySelectorAll('#bqSvc tr[data-svc]').forEach(function (tr) {
      var on = tr.querySelector('.bqOn').checked, qty = parseFloat(tr.querySelector('.bqQty').value), price = parseFloat(tr.querySelector('.bqPrice').value), p = WS.priceItem(tr.dataset.svc);
      var amt = on && qty > 0 && price >= 0 ? WS.lineAmt(qty, r2(price)) : 0; tr.querySelector('.bqAmt').textContent = on ? WS.money(amt) : '-';
      if (!on) return;
      if (!(qty > 0) || !(price >= 0) || isNaN(price)) { out.bad = out.bad || 'Check the quantity and price on ' + p.name + '.'; return; }
      tr.querySelector('.bqQty').classList.remove('brlow');
      /* 21 Dec (a job booked with a 0.5 brake test could not be signed off, and nobody could find where the 0.5 was): every such row is named,
         where it is (Services, at the top, Qty), its box outlined; a brake test says how many axles the vehicle has */
      if (WS.unitQty(p.unit).whole && Math.round(qty) !== qty) {
        var ax = /axle/i.test(p.unit || ''), n = ax && WS.axleCount ? WS.axleCount(j) : 0;
        tr.querySelector('.bqQty').classList.add('brlow');
        out.wholes.push({ id: p.id, axle: ax, n: n });
        out.bad = (out.bad ? out.bad + ' ' : 'In Services, at the top of this box: ') + p.name + ', Qty says ' + qty + '. ' + (ax ? 'It is charged per axle: put the number of axles' + (n ? ' (this vehicle has ' + n + ')' : '') + '.' : 'Put a whole number, like 1.');
        return;
      }   // audit C15: 0.25 of a per axle brake test
      out.services.push({ priceId: p.id, name: p.section + ': ' + p.name, qty: qty, price: r2(price) });
    });
    document.querySelectorAll('#bqLab tr[data-lab]').forEach(function (tr) {
      var on = tr.querySelector('.bqOn').checked, h = parseFloat(tr.querySelector('.bqHrs').value) || 0, d = tr.querySelector('.bqDesc').value.trim();
      tr.querySelector('.bqAmt').textContent = on && h > 0 ? WS.money(WS.lineAmt(r2(h), r2(rc.rate))) : '-';
      if (on && !(h > 0) && tr.dataset.keep === '1') { tr.querySelector('.bqAmt').textContent = WS.money(0) + ', listed'; tr.querySelector('.bqHrs').classList.remove('brlow'); out.notes.push({ desc: d || 'Inspection sheet item' }); return; }
      tr.querySelector('.bqHrs').classList.toggle('brlow', on && !(h > 0));
      if (on && !(h > 0)) out.zero.push(d || 'Defect work');
      if (!on || !(h > 0)) return;
      if (h > 24) { var dn = String(d || 'Defect work').split(':')[0]; out.big.push((dn.length > 60 ? dn.slice(0, 57) + '...' : dn) + ', ' + r2(h) + ' hours'); }   // a big job: asked on Pass it, not refused (10 Dec)
      out.labour.push({ desc: d || 'Defect work', hours: r2(h), rate: r2(rc.rate) });
    });
    document.querySelectorAll('#bqParts tr[data-part]').forEach(function (tr) {
      var on = tr.querySelector('.bqOn').checked, nm = tr.querySelector('label').textContent.trim(), qty = parseFloat(tr.querySelector('.bqQty').value);
      var cRaw = tr.querySelector('.bqCost').value.trim(), sRaw = tr.querySelector('.bqSell').value.trim(), sell = parseFloat(sRaw), cost = cRaw === '' ? '' : parseFloat(cRaw);
      tr.querySelector('.bqAmt').textContent = on && qty > 0 && sell >= 0 ? WS.money(WS.lineAmt(qty, r2(sell))) : '-';
      tr.querySelector('.bqSell').classList.toggle('brlow', on && sRaw === '');
      if (!on) return;
      if (sRaw === '' || isNaN(sell) || sell < 0) { out.bad = out.bad || 'Put a sell price on ' + nm + ' (0 if there is no charge).'; return; }
      if (!(qty > 0) || (cost !== '' && (isNaN(cost) || cost < 0))) { out.bad = out.bad || 'Check the quantity and cost on ' + nm + '.'; return; }
      var row = tr.dataset.part, src = pl0[row] || {};
      out.parts.push({ name: src.name || nm, partNo: src.partNo || '', qty: qty, cost: cost === '' ? '' : r2(cost), sell: r2(sell) });
    });
    if ($('bqSund') && $('bqSund').checked) out.sundries = WS.sundries();
    return out;
  }
  var pl0 = {};
  function paintTotal(j) {
    var f = readForm(j), b = Object.assign({}, f), q = WS.quoteJob({ operatorId: j.operatorId, clockOns: j.clockOns, billing: b });
    $('bqTot').innerHTML = '<div><span>Services' + (f.sundries ? ' and sundries' : '') + '</span><b>' + WS.money(q.fixedNet) + '</b></div><div><span>Labour on defects, ' + WS.hrsDec(q.hours) + ' hours</span><b>' + WS.money(q.labour) + '</b></div>' +
      (q.outHours ? '<div id="bqOoh"><span>Out of hours, ' + WS.hrsDec(q.outHours) + ' hours at the difference</span><b>' + WS.money(r2(q.labourLines[q.labourLines.length - 1].amount)) + '</b></div>' : '') +
      '<div><span>Parts</span><b>' + WS.money(q.partsNet) + '</b></div>' + (q.discount ? '<div><span>Contract discount</span><b>-' + WS.money(q.discount) + '</b></div>' : '') +
      '<div class="g"><span>Invoice, with VAT</span><span>' + WS.money(q.total) + '</span></div>' + (f.bad ? '<div class="flagbox" id="bqBad" style="margin-top:8px;font-size:16px">' + esc(f.bad) +
        (f.wholes.length ? '<div style="margin-top:8px;display:flex;gap:8px;flex-wrap:wrap"><button type="button" class="btn sm" data-bqshow="1">Show me</button>' +
          f.wholes.filter(function (w) { return w.axle && w.n; }).map(function (w) { return '<button type="button" class="btn alt sm" data-bqaxle="' + esc(w.id) + '" data-n="' + w.n + '">Put ' + w.n + ' axles on ' + esc((WS.priceItem(w.id) || {}).name || 'it') + '</button>'; }).join('') + '</div>' : '') + '</div>' : '');
    wireBad(j);
    return f;
  }
  /* the wrong Qty box: scrolled to and picked; a brake test can take the vehicle's axles in one tap */
  function showBad() { var x = document.querySelector('#bqSvc .bqQty.brlow'); if (x) { x.scrollIntoView({ block: 'center' }); x.focus(); x.select && x.select(); } }
  function wireBad(j) {
    document.querySelectorAll('[data-bqshow]').forEach(function (b) { b.onclick = showBad; });
    document.querySelectorAll('[data-bqaxle]').forEach(function (b) { b.onclick = function () { var tr = document.querySelector('#bqSvc tr[data-svc="' + b.dataset.bqaxle + '"]'); if (!tr) return; tr.querySelector('.bqQty').value = b.dataset.n; paintTotal(j); }; });
  }
  O.qcPass = function (j) {
    pl0 = {}; WS.partLines(j).forEach(function (p) { pl0[p.key] = p; });
    O.modal('Pass QC on ' + j.no, qcBody(j), 'Pass it', function () {
      var f = paintTotal(j);
      if (f.bad) { WS.toast(f.bad, 'bad'); if (f.wholes.length) showBad(); return false; }
      if (f.big.length && !confirm('Over 24 hours on: ' + f.big.join('; ') + '. That is right?')) return false;
      if (f.zero.length && !confirm(f.zero.join(', ') + (f.zero.length > 1 ? ' have' : ' has') + ' 0 hours. Charge nothing for ' + (f.zero.length > 1 ? 'them' : 'it') + '?')) return false;
      // defect work charged and no part at all (audit C17: none of the first 20 invoices had a part line)
      var fixes = f.labour.filter(function (l) { return !/^Workshop labour/.test(l.desc); });
      if (fixes.length && !f.parts.length && !confirm('No parts on this invoice, with ' + fixes.length + ' defect' + (fixes.length > 1 ? 's' : '') + ' charged (' + fixes.map(function (l) { return l.desc; }).join('; ').slice(0, 160) + ').\n\nPass it with no parts?')) return false;
      if (!f.services.length && !f.labour.length && !f.parts.length && !f.sundries && !f.notes.length) { WS.toast('Nothing is ticked to charge. Tick a service, some labour or a part.', 'bad'); return false; }
      if (!f.services.length && !f.labour.length && !f.parts.length && f.sundries && !confirm('Only sundries are ticked. Is that right?')) return false;
      // review 8 Dec: only lines at £0 ticked: passing it leaves nothing to invoice
      var q0f = WS.quoteJob({ operatorId: j.operatorId, clockOns: j.clockOns, billing: Object.assign({}, f) });
      if (!(q0f.net > 0) && !confirm('Everything ticked comes to ' + WS.money(0) + '. Pass QC with nothing charged?\n\nThere will be no invoice to raise for this job.')) return false;
      j.billing = { services: f.services, labour: f.labour, parts: f.parts, sundries: f.sundries, notes: f.notes, by: $('qBy').value || 'Office', at: WS.nowStamp() };
      j.qc = { by: $('qBy').value || 'Office', at: WS.nowStamp(), note: $('qNote').value };
      j.status = 'done';
      WS.audit(j, j.qc.by, 'QC signed off');
      var qq = WS.quoteJob(j);
      WS.audit(j, j.qc.by, 'Charged: ' + [f.services.map(function (s) { return s.name; }).join(', '), f.labour.length ? f.labour.length + ' defect line' + (f.labour.length > 1 ? 's' : '') : '', f.parts.length ? f.parts.length + ' part' + (f.parts.length > 1 ? 's' : '') : '', f.sundries ? 'sundries' : ''].filter(Boolean).join(', ') + ', ' + WS.money(qq.total) + ' with VAT');
      var vv = WS.vehicle(j.vehicleId), oo = WS.operator(j.operatorId);
      var readyTx = vv ? vv.reg + ' has passed ' + (j.type === 'PMI' ? 'its safety inspection' : 'its ' + String(j.type || 'work').toLowerCase()) + ' and is ready for collection.' : '';
      WS.save(); O.closeModal(); O.render();
      if (vv && oo && window.NB && O.sendYourself) {
        WS.toast('QC passed.', 'ok');
        O.sendYourself(oo, vv.reg + ' is ready', 'Hi ' + (String(oo.contact || '').split(' ')[0] || 'there') + ',\n\n' + readyTx + '\n\nThanks,\n' + WS.shortName(WS.state.settings.name), null, 'Tell ' + (oo.contact || oo.name) + ' it is ready');
        return;
      }
      if (vv && oo && WS.notify) WS.notify(oo.contact + ', ' + oo.name, WS.channels(), 'Vehicle ready', readyTx, 'ready');
      WS.toast('QC passed.', 'ok');
    }, 'wide');
    var m = document.querySelector('.modal');
    if (m) {
      m.addEventListener('input', function () { paintTotal(j); });
      m.addEventListener('change', function () { paintTotal(j); });
    }
    // third review, 8 Dec: a note's time is charged only with this one tap
    document.querySelectorAll('[data-usenote]').forEach(function (b) {
      b.onclick = function () {
        var tr = b.closest('tr'), h = tr && tr.querySelector('.bqHrs'), on = tr && tr.querySelector('.bqOn'); if (!h) return;
        var was = parseFloat(h.value) || 0, add = (parseFloat(b.dataset.usenote) || 0) - was;
        h.value = b.dataset.usenote; if (on) on.checked = true;
        /* no service: the Workshop labour line is the clocked time less the sheet lines' time, so the time used here comes off
           it and the clocked time is still billed once */
        var ck = document.querySelector('#bqLab tr[data-lab="clock"] .bqHrs');
        if (ck && add > 0) ck.value = String(r2(Math.max(0, (parseFloat(ck.value) || 0) - add)));
        b.disabled = true;
        h.dispatchEvent(new Event('input', { bubbles: true }));
      };
    });
    if ($('bqAddPart')) $('bqAddPart').onclick = function () { O.closeModal(); O.addPart(j, function () { O.qcPass(j); }); };
    $('bqAdd').onchange = function () {
      var id = this.value; this.value = ''; if (!id) return;
      if (document.querySelector('#bqSvc tr[data-svc="' + id + '"]')) { WS.toast('That one is already on the list.', ''); return; }
      var p = WS.priceItem(id);
      $('bqSvc').querySelector('tbody').insertAdjacentHTML('beforeend', svcRow(j, id, p && /axle/i.test(p.unit || '') ? WS.axleCount(j) : 1, true));
      paintTotal(j);
    };
    paintTotal(j);
    if (WS.fillStorePhotos) WS.fillStorePhotos(document.querySelector('.mask'));   // the rectification photos with the write up (8 Dec)
  };



  /* ---------------- add a part: type to find it (stock and the price list), or type one that is not in stock ---------------- */
  WS.partSearch = function (q, withPrices) {
    var words = String(q || '').toLowerCase().split(/\s+/).filter(Boolean); if (!words.length) return [];
    var hit = function (txt) { txt = txt.toLowerCase(); return words.every(function (w) { return txt.indexOf(w) >= 0; }); };
    var out = (WS.state.stock || []).filter(function (s) { return hit((s.name || '') + ' ' + (s.partNo || '') + ' ' + (s.supplier || '')); })
      .map(function (s) { return { kind: 'stock', id: s.id, name: s.name, partNo: s.partNo || '', cost: +s.cost || 0, sell: +s.sell > 0 ? +s.sell : 0, qty: +s.qty || 0, bin: s.bin || '', min: s.min }; });
    if (withPrices) (WS.state.prices || []).filter(function (p) { return p.price != null && /other services/i.test(p.section || '') && !/hour/i.test(p.unit || '') && hit(p.name); })
      .forEach(function (p) { out.push({ kind: 'price', id: p.id, name: p.name, partNo: '', sell: +p.price, unit: p.unit || 'each' }); });
    return out.slice(0, 12);
  };
  O.addPart = function (j, after) {
    var mk = WS.rateFor(j.operatorId).markup || 0, picked = null;
    O.modal('Add a part to ' + j.no,
      '<label class="f"><span class="lb">Find a part</span><input class="in" id="apFind" placeholder="Type a name or part number, like bulb or filter" autocomplete="off"></label>' +
      '<div id="apList" class="aplist" role="listbox" aria-label="Parts found"></div>' +
      '<div class="hint" id="apPicked" style="margin:6px 0 10px">Pick one from the list, or fill in a part that is not in stock below.</div>' +
      '<div class="row"><label class="f"><span class="lb">Part name</span><input class="in" id="apName"></label>' +
      '<label class="f"><span class="lb">Part number</span><input class="in" id="apNo"></label></div>' +
      '<div class="row"><label class="f"><span class="lb">How many</span><input class="in" id="apQty" type="number" min="0.01" step="any" value="1"></label>' +
      '<label class="f"><span class="lb">Cost each £</span><input class="in" id="apCost" type="number" min="0" step="0.01" placeholder="What it cost us"></label>' +
      '<label class="f"><span class="lb">Sell each £</span><input class="in" id="apSell" type="number" min="0" step="0.01" placeholder="Blank: cost plus ' + mk + '%"></label></div>' +
      '<div id="apFlag"></div>',
      'Add it', function () {
        var name = $('apName').value.trim(), qty = parseFloat($('apQty').value), cRaw = String($('apCost').value).trim(), sRaw = String($('apSell').value).trim();
        if (!name) { WS.toast('Find a part, or type its name.', 'bad'); return; }
        if (!(qty > 0)) { WS.toast('How many is more than 0.', 'bad'); return; }
        if ((cRaw !== '' && !(parseFloat(cRaw) >= 0)) || (sRaw !== '' && !(parseFloat(sRaw) >= 0))) { WS.toast('Cost and sell are amounts in pounds.', 'bad'); return; }
        var cost = cRaw === '' ? '' : Math.round(parseFloat(cRaw) * 100) / 100;
        var sell = sRaw !== '' ? Math.round(parseFloat(sRaw) * 100) / 100 : cost !== '' && cost > 0 ? Math.round(cost * (1 + mk / 100) * 100) / 100 : '';
        var part = { name: name, partNo: $('apNo').value.trim(), qty: qty, cost: cost === '' ? 0 : cost };
        if (cost === '' || (cost === 0 && sell === '')) part.noCost = true;
        if (sell !== '') part.sell = sell;
        // off the shelf count when the count has some; a count at 0 or below (wrong today) is left as it is, the part still goes on
        var none = false;   // the count goes below 0 if it has to, and is flagged for a count (audit C18)
        if (picked && picked.kind === 'stock') { var s = WS.stockItem(picked.id); if (s) { part.stockId = s.id; none = WS.stockOut(s, qty); } }
        j.parts = j.parts || []; j.parts.push(part);
        WS.audit(j, 'Office', 'Added ' + qty + ' x ' + name + (sell !== '' ? ' at ' + WS.money(sell) + ' each' : ''));
        WS.save(); O.closeModal();
        WS.toast(name + ' added' + (picked && picked.kind === 'stock' ? (none ? ' and taken out of stock. Stock now shows below 0: it is flagged on Parts and stock for a count.' : ' and taken out of stock.') : '.'), 'ok');
        if (after) after();
      });
    var list = [];
    function paint() {
      list = WS.partSearch($('apFind').value, true);
      $('apList').innerHTML = list.length ? list.map(function (r, i) {
        return '<button type="button" class="apitem" role="option" data-api="' + i + '"><b>' + esc(r.name) + '</b>' + (r.partNo ? ' <span class="muted">' + esc(r.partNo) + '</span>' : '') +
          '<span class="muted sm">' + (r.kind === 'stock' ? esc((r.qty > 0 ? r.qty + ' in stock' : 'none in stock') + (r.bin ? ', bin ' + r.bin : '') + ', cost ' + WS.money(r.cost) + (r.sell > 0 ? ', sell ' + WS.money(r.sell) : '')) : esc('price list, ' + WS.money(r.sell) + (r.unit !== 'each' ? ' a ' + r.unit : ''))) + '</span></button>';
      }).join('') : String($('apFind').value).trim() ? '<div class="muted sm" style="padding:6px 2px">Nothing in stock or on the price list called that. Fill it in below as a new part.</div>' : '';
      document.querySelectorAll('[data-api]').forEach(function (b) {
        b.onclick = function () {
          var r = list[+b.dataset.api]; picked = r;
          $('apName').value = r.name; $('apNo').value = r.partNo || '';
          $('apCost').value = r.kind === 'stock' ? r.cost : ''; $('apSell').value = r.sell > 0 ? r.sell : '';
          $('apPicked').innerHTML = 'Picked: <b>' + esc(r.name) + '</b>' + (r.kind === 'stock' ? ', from stock' : ', from the price list') +
            (r.sell > 0 ? '. It goes on the job at <b>' + WS.money(r.sell) + '</b> each.' : r.kind === 'stock' ? '. No sell price: cost plus ' + mk + '%.' : '.');
          var flag = $('apFlag'); flag.innerHTML = '';
          if (r.kind === 'stock') {
            if (r.qty <= 0) flag.innerHTML = '<div class="flagbox">Stock shows none of these' + (r.qty < 0 ? ' (the count says ' + r.qty + ')' : '') + '. You can still add it to the job; the count is left as it is.</div>';
            else if (r.qty <= r.min) flag.innerHTML = '<div class="flagbox">Only ' + r.qty + ' left, minimum is ' + r.min + '.</div>';
            var wf = WS.warrantyFlag ? WS.warrantyFlag(j.vehicleId, r.name) : null;
            if (wf) flag.innerHTML += '<div class="note" style="margin-top:8px"><b>Warranty check.</b> One of these was fitted to this vehicle ' + wf.monthsAgo + ' months ago on ' + esc(wf.job.no) + ', inside the ' + wf.warranty + ' month warranty. Claim it before you charge for it.</div>';
          }
          $('apQty').focus();
        };
      });
    }
    $('apFind').oninput = paint;
    $('apName').oninput = function () { if (picked && this.value !== picked.name) { picked = null; $('apPicked').textContent = 'A part that is not in stock.'; } };
    setTimeout(function () { var f = $('apFind'); if (f) f.focus(); }, 50);
  };

  function install() {
    var jc0 = O.jobCard;
    if (jc0) O.jobCard = function (id) {
      var r = jc0.apply(this, arguments), j = WS.job(id), b = $('jQc');
      if (b && j) b.onclick = function () { O.closeModal(); O.qcPass(j); };
      return r;
    };
  }
  var boot0 = O.boot;
  O.boot = function () { install(); return boot0.apply(this, arguments); };
})();
