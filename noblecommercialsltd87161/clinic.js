/* Clinic invoices (George, group video 56056, Sun 6 Dec: "when the boys clock on to clinic ... for each site that we go to
   ... start generating an invoice that gets sent at the end of each week ... review it, and then send it ... account the
   clinic as billable hours not unefficient").
   Clinic time comes from the fitter app (the Clinic day status and its site, daystatus.js). For each technician, day and
   site, the hours to bill are the clinic time with an end, less any time they were clocked on a job then (that is billed
   on the job), and never time made into a job with Make this a job (billed on that job). A clinic entry with no end is
   held, with a note, until the day is mended, like pay.
   Each clinic site is billed to a customer, picked once on the list below and kept on the customer (o.clinicSites). One
   draft a week (Monday to Sunday) for each site, so two sites of one customer are two invoices.
   Money, Invoices out: "Clinic invoices to review". Review opens the week: a line a day for each technician with the
   hours, at the customer's rate card labour rate (the price list's 2 hour clinic service, 195.50 each, is the same
   97.75 an hour). Every line can be changed, left off, or added to. Raise invoice makes a job card (type Clinic, ready
   to bill, its lines in j.billing as at Pass QC) and raises it with Create invoice, so the numbering, the credit check,
   Xero and the rest are the same as any invoice. Nothing is raised or sent until someone presses it.
   "Billed already" takes a week off the list without an invoice (for weeks invoiced by hand before this). It is kept by
   site and week, so changing who a site is billed to never brings a week back.
   Never billed twice (review, 7 Dec): a clinic invoice keeps the hours it took for each technician, day and site
   (j.clinic.hours) and each clinic entry it took (j.clinic.covers, fitterId|date|site|start). A draft is what is left:
   the hours worked less the hours already on clinic invoices, so an afternoon at the same site, or a day mended after
   it was raised, comes onto a new draft. Raise invoice reads the server again first, and two clinic invoices holding
   the same time show a warning on the list.
   Clinic starts on its go live day (WS.clinicFrom): no drafts, and no change to efficiency or profit, before it.
   Efficiency, profit per fitter and per technician count clinic hours as sold hours (WS.clinicByFitterDay), leaving out
   weeks Billed already and sites with no customer picked yet.
   Loaded before office3.js (which boots the app). Office only. */
(function () {
  var $ = WS.$, esc = WS.esc, O = WS.O;
  function r2(n) { return Math.round((+n || 0) * 100) / 100; }
  function ms(s) { return s ? WS.parse(s).getTime() : NaN; }
  function hm(s) { return String(s || '').slice(11, 16); }
  function key(s) { return String(s || '').trim().toLowerCase(); }
  function monday(d) { var x = WS.parse(d), dow = (x.getDay() + 6) % 7; return WS.isoAdd(d, -dow); }
  function dshort(d) { return ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][WS.parse(d).getDay()] + ' ' + WS.dateShort(d); }
  function who() { var u = WS.me && WS.me(); return (u && (u.first || u.name)) || 'Office'; }
  function fitters() { return ((WS.state.settings || {}).fitters) || []; }
  var NO_SITE = 'Clinic, no site given';
  var FROM = '2026-12-07';   // go live: clinic time before this is left as it was (Settings can hold clinicFrom)
  WS.clinicMonday = monday;
  /* travel to and from a clinic (16 Dec, George, group video: Aaron to SQS Croydon, Danielle typing "Travel to Clinic" 1 hour
     and "Travel from Clinic" 2 hours at 40.00 by hand): the iPad keeps travel apart (a clinic line with tr to or from) and
     the invoice bills it on its own lines at the travel rate (Settings, Clinic sites; 40.00 an hour unless set), not the
     labour rate. Parts used at a clinic (pk 57209): kept on the iPad (fitter.js, e.cparts) and listed on the week's invoice. */
  WS.clinicTravelRate = function () { var v = +((WS.state.settings || {}).travelRate); return v > 0 ? v : 40; };
  function trWord(tr) { return tr === 'to' ? 'Travel to the clinic' : tr === 'from' ? 'Travel back from the clinic' : ''; }
  WS.clinicTrWord = trWord;
  WS.clinicFrom = function () { var v = String((WS.state.settings || {}).clinicFrom || ''); return /^\d{4}-\d\d-\d\d$/.test(v) ? v : FROM; };

  /* a name typed on the iPad ("GS Yard clinic") the office has said is one of the listed sites (settings.clinicAlias, 8 Dec) */
  WS.clinicSiteOf = function (name) {
    var n = String(name || '').trim(); if (!n) return NO_SITE;
    var al = (WS.state.settings || {}).clinicAlias || {}, to = al[key(n)];
    return to ? String(to) : n;
  };
  /* the customer a clinic site is billed to */
  WS.clinicCustomer = function (site) {
    site = WS.clinicSiteOf(site);
    var k = key(site); if (!k) return null;
    return (WS.state.operators || []).filter(function (o) { return (o.clinicSites || []).some(function (s) { return key(s) === k; }); })[0] || null;
  };
  function clinicJobs() { return (WS.state.jobs || []).filter(function (j) { return j && j.clinic && j.status !== 'cancelled'; }); }
  /* the clinic job holding a clinic entry, or null. k: fitterId|date|site|start (site in lower case) */
  WS.clinicJobOf = function (k) { return clinicJobs().filter(function (j) { return (j.clinic.covers || []).indexOf(k) >= 0; })[0] || null; };
  /* the hours already on clinic invoices, by technician, day and site (fitterId|date|site): { hours, jobs } */
  function raised() {
    var out = {};
    clinicJobs().forEach(function (j) {
      (j.clinic.hours || []).forEach(function (h) {
        if (!h || !h.fitterId || !h.date) return;
        var k = h.fitterId + '|' + h.date + '|' + key(WS.clinicSiteOf(j.clinic.site)) + (h.tr ? '|' + h.tr : ''), x = out[k] || (out[k] = { hours: 0, jobs: [] });
        x.hours = r2(x.hours + (+h.hours || 0)); if (x.jobs.indexOf(j) < 0) x.jobs.push(j);
      });
    });
    return out;
  }
  WS.clinicRaised = raised;

  /* the clinic time in the dates: rows (technician, day, site, hours to bill) and held (entries with no end) */
  WS.clinicLog = function (from, to) {
    var rows = {}, held = [], now = Date.now(), T = WS.day(0), clocks = {};
    (WS.state.jobs || []).forEach(function (j) {
      if (j.clinic) return;
      (j.clockOns || []).forEach(function (c) { if (c.fitterId && c.start) (clocks[c.fitterId] = clocks[c.fitterId] || []).push([ms(c.start), c.end ? ms(c.end) : now]); });
    });
    fitters().forEach(function (f) {
      (f.dayLog || []).forEach(function (e) {
        if (!e || !e.date || e.date < from || e.date > to) return;
        (e.st || []).forEach(function (p) {
          if (!p || p.k !== 'clinic' || !p.start) return;
          var site = WS.clinicSiteOf(p.note);
          if (WS.madeJobOf && WS.madeJobOf(f.id, p)) return;   // made into a job: that job bills it
          if (!p.end) { held.push({ fid: f.id, name: f.name, date: e.date, site: site, start: p.start, running: e.date === T && !e.off }); return; }
          var a = ms(p.start), b = ms(p.end); if (!(b > a)) return;
          var busy = 0;
          (clocks[f.id] || []).forEach(function (c) { var x = Math.max(a, c[0]), y = Math.min(b, c[1]); if (y > x) busy += y - x; });
          var h = Math.max(0, b - a - busy) / 3600000; if (!(h > 0)) return;
          var tr = p.tr === 'to' || p.tr === 'from' ? p.tr : '', k = f.id + '|' + e.date + '|' + key(site) + (tr ? '|' + tr : '');
          var r = rows[k] || (rows[k] = { key: k, fid: f.id, name: f.name, date: e.date, site: site, raw: 0, spans: [], starts: [], tr: tr });
          r.raw += h; r.starts.push(p.start);
          r.spans.push(hm(p.start) + ' to ' + hm(p.end) + (busy > 0 ? ', less ' + WS.hrs(busy / 3600000) + ' on a job' : ''));
        });
      });
    });
    var list = Object.keys(rows).map(function (k) { var r = rows[k]; r.hours = r2(r.raw); return r; }).filter(function (r) { return r.hours > 0; });
    var TO = { to: 0, '': 1, from: 2 };
    list.sort(function (a, b) { return a.date.localeCompare(b.date) || String(a.name).localeCompare(String(b.name)) || TO[a.tr || ''] - TO[b.tr || '']; });
    return { rows: list, held: held, parts: partsIn(from, to) };
  };

  /* parts used at clinics in the dates, from the iPads (e.cparts), less those already on a clinic invoice */
  function billedParts() { var out = {}; clinicJobs().forEach(function (j) { (j.clinic.partIds || []).forEach(function (id) { out[id] = j; }); }); return out; }
  WS.clinicPartBilled = function (id) { return billedParts()[id] || null; };
  function partsIn(from, to) {
    var on = billedParts(), out = [];
    fitters().forEach(function (f) {
      (f.dayLog || []).forEach(function (e) {
        if (!e || !e.date || e.date < from || e.date > to) return;
        (e.cparts || []).forEach(function (p) { if (p && p.id && p.name && !on[p.id]) out.push(Object.assign({}, p, { fid: f.id, fname: f.name, date: e.date, site: WS.clinicSiteOf(p.site) })); });
      });
    });
    return out;
  }
  WS.clinicParts = partsIn;
  /* a part's price each on a clinic invoice: its own sell price, else cost plus the customer's markup; '' when neither is known */
  function partEach(p, opId) {
    if (+p.sell > 0) return r2(p.sell);
    if (p.cost === '' || p.cost == null || !(+p.cost > 0)) return '';
    var rc = WS.rateFor(opId); return WS.lineAmt((+p.cost || 0) * (1 + (+rc.markup || 0) / 100), 1);
  }
  /* a week Billed already: by site and week, whichever customer it was kept on */
  function skipped(week, site) { return (WS.state.operators || []).some(function (o) { return (o.clinicSkip || []).some(function (s) { return s && s.week === week && key(s.site) === key(site); }); }); }
  WS.clinicSkipped = skipped;
  /* the weeks to review: the last nine weeks and this one (never before go live), a draft for each site with time not yet
     on an invoice */
  WS.clinicDrafts = function () {
    var T = WS.day(0), from = WS.isoAdd(monday(T), -63), go = WS.clinicFrom(), by = {}, rz = raised();
    if (go > from) from = go;
    var log = WS.clinicLog(from, T);
    function g(week, site) {
      var id = week + '|' + key(site);
      return by[id] || (by[id] = { id: id, week: week, to: WS.isoAdd(week, 6), site: site, op: WS.clinicCustomer(site), lines: [], held: [], parts: [] });
    }
    log.rows.forEach(function (r) {
      var x = rz[r.key], left = x ? r2(r.hours - x.hours) : r.hours;
      if (!(left >= 0.01)) return;
      var l = Object.assign({}, r, { hours: left });
      if (x) { l.already = x.hours; l.alreadyOn = x.jobs.map(function (j) { return j.no; }).join(', '); }
      g(monday(r.date), r.site).lines.push(l);
    });
    log.held.forEach(function (h) { g(monday(h.date), h.site).held.push(h); });
    (log.parts || []).forEach(function (p) { g(monday(p.date), p.site).parts.push(p); });
    return Object.keys(by).map(function (k) { return by[k]; }).filter(function (d) { return !skipped(d.week, d.site); }).map(function (d) {
      d.hours = r2(d.lines.reduce(function (s, l) { return s + l.hours; }, 0));
      d.rate = d.op ? +WS.rateFor(d.op.id).rate || 0 : 0;
      d.current = d.to >= T;
      return d;
    }).sort(function (a, b) { return a.week.localeCompare(b.week) || key(a.site).localeCompare(key(b.site)); });
  };

  /* what clinic time sold, a technician and a day at a time, for efficiency and profit: hours worked (from the app),
     hours sold (the invoice's hours once raised, at its rate against the customer's rate; before that the hours worked)
     and the money (after the invoice's discount; before it is raised, the hours at the customer's rate, less their discount).
     Left out: days before go live, weeks Billed already and sites with no customer picked yet. */
  WS.clinicByFitterDay = function (from, to) {
    var out = {}, S = WS.state.settings || {}, go = WS.clinicFrom();
    if (go > from) from = go;
    if (from > to) return out;
    var log = WS.clinicLog(from, to), rz = raised();
    function cell(fid, d) { var f = out[fid] || (out[fid] = {}); return f[d] || (f[d] = { worked: 0, soldH: 0, money: 0, notInv: 0 }); }
    function factor(j) {
      var inv = j.invoiceId && WS.invoice && WS.invoice(j.invoiceId), q = inv || WS.quoteJob(j);
      var gross = (+q.labour || 0) + (+q.fixedNet || 0) + (+q.partsNet || 0);
      return { k: gross > 0 ? (gross - (+q.discount || 0)) / gross : 1, invoiced: !!inv };
    }
    log.rows.forEach(function (r) {
      var x = rz[r.key], o = WS.clinicCustomer(r.site);
      if (!x && (!o || skipped(monday(r.date), r.site))) return;   // not billed here (yet): left as it was before clinic
      var c = cell(r.fid, r.date); c.worked += r.raw;
      var left = x ? r2(r.hours - x.hours) : r.hours;
      if (!(left >= 0.01) || !o || skipped(monday(r.date), r.site)) return;
      var rc = WS.rateFor(o.id), rt = r.tr ? WS.clinicTravelRate() : (+rc.rate || 0), m = left * rt * (1 - (+rc.discount || 0) / 100);
      c.soldH += r.tr && +rc.rate > 0 ? left * rt / rc.rate : left; c.money += m; c.notInv += m;
    });
    /* raised: from the job's own lines, for the days in the dates */
    clinicJobs().forEach(function (j) {
      var lines = ((j.billing || {}).labour || []).filter(function (l) { return l.fitterId && l.date >= from && l.date <= to; });
      if (!lines.length) return;
      var fk = factor(j), base = +WS.rateFor(j.operatorId).rate || +S.labourRate || 0;
      lines.forEach(function (l) {
        var c = cell(l.fitterId, l.date), amt = r2((+l.hours || 0) * (+l.rate || 0));
        c.soldH += base > 0 ? amt * fk.k / base : 0;
        c.money += amt * fk.k;
        if (!fk.invoiced) c.notInv += amt * fk.k;
      });
    });
    return out;
  };
  WS.clinicByFitter = function (from, to) {
    var d = WS.clinicByFitterDay(from, to), out = {};
    Object.keys(d).forEach(function (fid) {
      var t = out[fid] = { worked: 0, soldH: 0, money: 0, notInv: 0 };
      Object.keys(d[fid]).forEach(function (day) { var c = d[fid][day]; t.worked += c.worked; t.soldH += c.soldH; t.money += c.money; t.notInv += c.notInv; });
    });
    return out;
  };

  /* clinic time already on a clinic invoice is not made into a job as well (it would be billed twice) */
  function onClinicInv(fid, p) {
    if (!p || p.k !== 'clinic' || !p.start) return null;
    var f = WS.fitter(fid), e = f && (f.dayLog || []).filter(function (x) { return (x.st || []).indexOf(p) >= 0; })[0];
    if (!e) return null;
    /* a typed name linked to a site counts as that site (review 8 Dec); the name as typed is checked too, so a link changed or
       removed after invoicing never lets that time be made a job again */
    var tq = p.tr === 'to' || p.tr === 'from' ? '|' + p.tr : '';
    var k = fid + '|' + e.date + '|' + key(WS.clinicSiteOf(p.note)) + tq, kr = fid + '|' + e.date + '|' + key(String(p.note || '').trim() || NO_SITE) + tq;
    return WS.clinicJobOf(k + '|' + p.start) || WS.clinicJobOf(k) || WS.clinicJobOf(kr + '|' + p.start) || WS.clinicJobOf(kr);   // the entry; a whole day on an older clinic invoice
  }
  var cmj0 = WS.canMakeJob, jfe0 = WS.jobFromEntry;
  if (cmj0) WS.canMakeJob = function (fid, p) { return onClinicInv(fid, p) ? false : cmj0.apply(this, arguments); };
  if (jfe0) WS.jobFromEntry = function (o) {
    var p = o && WS.entryOf && WS.entryOf(o.fitterId, o.date, o.start), cj = onClinicInv(o && o.fitterId, p);
    if (cj) return { err: 'That clinic time is already on the clinic invoice ' + cj.no + '.', job: cj, already: true };
    return jfe0.apply(this, arguments);
  };

  /* ---------------- the list on Money, Invoices out ---------------- */
  var cur = [];
  function canBill() { return !!(window.NB && NB.isOwner && NB.isOwner()) || !WS.can || WS.can('money'); }
  function opOptions(sel) {
    return '<option value="">Pick the customer</option>' + WS.pickOps(sel).slice().sort(function (a, b) { return String(a.name).localeCompare(String(b.name)); })
      .map(function (o) { return '<option value="' + esc(o.id) + '"' + (o.id === sel ? ' selected' : '') + '>' + esc(o.name) + '</option>'; }).join('');
  }
  function weekText(d) { return dshort(d.week) + ' to ' + dshort(d.to); }
  function heldText(h) {
    return h.name + ', ' + dshort(h.date) + ': at ' + h.site + ' from ' + hm(h.start) + (h.running ? ', still going' : ', no end put in. Mend the day in Timesheets and it comes onto a clinic invoice to review');
  }
  /* clinic time on two clinic invoices, or more hours on clinic invoices than were worked (the time was changed after) */
  WS.clinicClashes = function () {
    var out = [], seen = {}, js = clinicJobs();
    js.forEach(function (j) {
      (j.clinic.covers || []).forEach(function (k) {
        var o = seen[k];
        if (o && o !== j) { var p = k.split('|'), f = WS.fitter(p[0]); out.push((f ? f.name : 'A technician') + ', ' + dshort(p[1]) + ' at ' + j.clinic.site + ': on ' + o.no + ' and ' + j.no); }
        else seen[k] = j;
      });
    });
    if (js.length) {
      var rz = raised(), worked = {};
      WS.clinicLog(WS.clinicFrom() || '0000-00-00', WS.day(0)).rows.forEach(function (r) { worked[r.key] = r.hours; });
      Object.keys(rz).forEach(function (k) {
        if (rz[k].hours - (worked[k] || 0) < 0.01) return;
        var p = k.split('|'), f = WS.fitter(p[0]);
        out.push((f ? f.name : 'A technician') + ', ' + dshort(p[1]) + ' at ' + rz[k].jobs[0].clinic.site + ': ' + WS.hrs(rz[k].hours) + ' on ' + rz[k].jobs.map(function (j) { return j.no; }).join(' and ') + ', ' + WS.hrs(worked[k] || 0) + ' worked');
      });
    }
    return out.filter(function (x, i) { return out.indexOf(x) === i; });
  };
  function clashCard() {
    var c = WS.clinicClashes(); if (!c.length) return '';
    return '<div class="flagbox" id="ciClash" style="margin-bottom:10px"><b>Check these clinic invoices:</b> the same clinic time is on more than one, or more than was worked. Tell Jack and we will put it right.<br>' + c.slice(0, 12).map(esc).join('<br>') + '</div>';
  }
  function listCard() {
    if (!canBill()) return '';
    cur = WS.clinicDrafts();
    var clash = clashCard();
    if (!cur.length) return clash ? '<div class="card" id="ciCard"><div class="ch"><h2>Clinic invoices</h2></div>' + clash + '</div>' : '';
    return '<div class="card" id="ciCard"><div class="ch"><h2>Clinic invoices to review</h2></div>' + clash +
      '<div class="hint" style="margin-bottom:10px">Clinic time from the fitter app, one invoice a week for each site. Review it, change any line, then raise it like any other invoice. Nothing is raised or sent until you press Raise invoice.</div>' +
      '<div class="hint" style="margin-bottom:10px;font-weight:700">A clinic invoice already raised: open it in the invoice list below and press Change this invoice.</div>' +
      '<div class="tablewrap"><table class="tbl fitsm"><thead><tr><th class="hide-sm">Week</th><th>Site</th><th class="num hide-sm">Hours</th><th class="num hide-sm">Value</th><th></th></tr></thead><tbody>' +
      cur.map(function (d, i) {
        var techs = {}; d.lines.forEach(function (l) { techs[l.name] = 1; });
        var pick = '<div class="inline" style="gap:6px;margin-top:6px;flex-wrap:wrap' + (d.op ? ';display:none' : '') + '" id="ciPick' + i + '"><select class="in" data-cisel="' + i + '" aria-label="Who ' + esc(d.site) + ' is billed to" style="width:100%;max-width:240px">' + opOptions(d.op ? d.op.id : '') + '</select>' +
          '<button class="btn sm" data-ciset="' + i + '">Save</button></div>';
        var wk = esc(weekText(d)) + (d.current ? '<div class="muted sm">This week so far</div>' : '');
        return '<tr data-cirow="' + i + '"><td class="hide-sm">' + wk + '</td>' +
          '<td><b>' + esc(d.site) + '</b><div class="only-sm sm">' + wk + (d.hours ? '<div class="b">' + WS.hrs(d.hours) + '</div>' : '') + '</div>' +
          (d.op ? '<div class="sm">Billed to ' + esc(d.op.name) + ' <button class="btn alt sm" data-cichg="' + i + '">Change</button></div>' : '<div class="sm warn">Who is this site billed to?</div>') + pick +
          (Object.keys(techs).length ? '<div class="muted sm">' + esc(Object.keys(techs).join(', ')) + '</div>' : '') +
          (d.held.length ? '<div class="muted sm" data-ciheld="' + i + '">' + d.held.length + ' still open, not on it yet</div>' : '') + '</td>' +
          '<td class="num hide-sm">' + (d.hours ? WS.hrs(d.hours) : '-') + '</td>' +
          '<td class="num hide-sm">' + (d.op && d.hours ? WS.money(WS.lineAmt(r2(d.hours), r2(d.rate))) : '-') + '</td>' +
          '<td class="num"><div class="inline" style="gap:6px;justify-content:flex-end;flex-wrap:wrap"><button class="btn sm" data-cirev="' + i + '"' + (d.lines.length ? '' : ' disabled') + '>Review</button>' +
          '<button class="btn alt sm" data-ciskip="' + i + '">Billed already</button></div></td></tr>';
      }).join('') + '</tbody></table></div></div>';
  }
  function setSite(site, opId) {
    var o = WS.operator(opId); if (!o) return false;
    var was = WS.clinicCustomer(site);
    if (was && was.id === o.id) return false;   // nothing changed: nothing written
    if (was) was.clinicSites = (was.clinicSites || []).filter(function (s) { return key(s) !== key(site); });
    o.clinicSites = (o.clinicSites || []).filter(function (s) { return key(s) !== key(site); }).concat([site]);
    return true;
  }
  function wireList() {
    document.querySelectorAll('[data-cichg]').forEach(function (b) { b.onclick = function () { var p = $('ciPick' + b.dataset.cichg); if (p) p.style.display = ''; b.disabled = true; }; });
    document.querySelectorAll('[data-ciset]').forEach(function (b) {
      b.onclick = function () {
        var d = cur[+b.dataset.ciset], s = document.querySelector('[data-cisel="' + b.dataset.ciset + '"]'), id = s ? s.value : '';
        if (!d) return;
        if (!id) { WS.toast('Pick the customer ' + d.site + ' is billed to.', 'bad'); return; }
        if (!setSite(d.site, id)) { WS.toast('No change: ' + d.site + ' is already billed to ' + WS.operator(id).name + '.', 'ok'); return; }
        WS.save(); O.render();
        WS.toast(d.site + ' is billed to ' + WS.operator(id).name + ' from now on.', 'ok');
      };
    });
    document.querySelectorAll('[data-cirev]').forEach(function (b) { b.onclick = function () { var d = cur[+b.dataset.cirev]; if (d) O.clinicReview(d.id); }; });
    document.querySelectorAll('[data-ciskip]').forEach(function (b) {
      b.onclick = function () {
        var d = cur[+b.dataset.ciskip]; if (!d) return;
        if (!d.op) { WS.toast('Pick who ' + d.site + ' is billed to first.', 'bad'); return; }
        if (!window.confirm('Take ' + d.site + ', ' + weekText(d) + ', off this list? Only if it has been invoiced another way. No invoice is made.')) return;
        d.op.clinicSkip = (d.op.clinicSkip || []).concat([{ week: d.week, site: d.site, at: WS.nowStamp(), by: who() }]).slice(-200);   // read by site and week (skipped)
        WS.save(); O.render();
        WS.toast(d.site + ', ' + weekText(d) + ' taken off the list.', 'ok');
      };
    });
  }

  /* ---------------- review and raise ---------------- */
  function lineRow(l, i, rate) {
    return '<tr data-cil="' + i + '"' + (l.fid ? ' data-cif="' + esc(l.fid) + '" data-cid="' + esc(l.date) + '"' : '') + (l.tr ? ' data-citr="' + esc(l.tr) + '"' : '') + '>' +
      '<td><input type="checkbox" class="ciOn"' + (l.off ? '' : ' checked') + ' aria-label="Bill this line"></td>' +
      '<td>' + (l.date ? esc(dshort(l.date)) + '<div class="muted sm">' + esc(l.name) + '</div>' : '<span class="muted">Added</span>') + '</td>' +
      '<td><input class="in ciDesc" maxlength="200" value="' + esc(l.desc) + '" aria-label="Line">' + (l.spans ? '<div class="muted sm">' + esc(l.spans.join('; ')) + '</div>' : '') + '</td>' +
      '<td class="num"><input class="in ciH" type="number" min="0" step="0.01" inputmode="decimal" value="' + (l.hours === '' ? '' : r2(l.hours)) + '" style="width:80px" aria-label="Hours"></td>' +
      '<td class="num"><input class="in ciR" type="number" min="0" step="0.01" inputmode="decimal" value="' + r2(l.rate != null && l.rate !== '' ? l.rate : rate) + '" style="width:90px" aria-label="Rate an hour"></td>' +
      '<td class="num ciAmt"></td></tr>';
  }
  function readLines(m) {
    var out = [];
    m.querySelectorAll('[data-cil]').forEach(function (tr) {
      out.push({ on: tr.querySelector('.ciOn').checked, desc: tr.querySelector('.ciDesc').value.trim(), hours: parseFloat(tr.querySelector('.ciH').value), rate: parseFloat(tr.querySelector('.ciR').value),
        fitterId: tr.dataset.cif || '', date: tr.dataset.cid || '', travel: tr.dataset.citr || '', tr: tr });
    });
    return out;
  }
  function partRow(p, i) {
    return '<tr data-cip="' + i + '"' + (p.id ? ' data-cipid="' + esc(p.id) + '"' : '') + (p.stockId ? ' data-cips="' + esc(p.stockId) + '"' : '') + ' data-cipc="' + esc(p.cost === '' || p.cost == null ? '' : p.cost) + '" data-cipn="' + esc(p.partNo || '') + '">' +
      '<td><input type="checkbox" class="cipOn"' + (p.off ? '' : ' checked') + ' aria-label="Bill this part"></td>' +
      '<td>' + (p.date ? esc(dshort(p.date)) + '<div class="muted sm">' + esc(p.fname || '') + '</div>' : '<span class="muted">Added</span>') + '</td>' +
      '<td><input class="in cipName" maxlength="160" value="' + esc(p.name || '') + '" aria-label="Part" list="ciStockList"></td>' +
      '<td class="num"><input class="in cipQ" type="number" min="0" step="any" inputmode="decimal" value="' + (p.qty === '' ? '' : (+p.qty || 1)) + '" style="width:70px" aria-label="How many"></td>' +
      '<td class="num"><input class="in cipE" type="number" min="0" step="0.01" inputmode="decimal" value="' + (p.each === '' || p.each == null ? '' : r2(p.each)) + '" style="width:90px" aria-label="Price each"></td>' +
      '<td class="num cipAmt"></td></tr>';
  }
  function partsTable(rows) {
    return '<h3 style="margin:16px 0 4px;font-size:18px">Parts used at this clinic</h3>' +
      '<div class="hint" style="margin-bottom:6px">From the iPads at this site this week, and any you add. A part with no price needs one before it is ticked.</div>' +
      '<div class="tablewrap"><table class="tbl fitsm" id="ciParts"><thead><tr><th></th><th>Day</th><th>Part</th><th class="num">How many</th><th class="num">Each</th><th class="num">Amount</th></tr></thead><tbody>' +
      rows.map(function (p, i) { return partRow(p, i); }).join('') + '</tbody></table></div>' +
      '<datalist id="ciStockList">' + (WS.state.stock || []).slice(0, 400).map(function (s) { return '<option value="' + esc(s.name) + '">'; }).join('') + '</datalist>' +
      '<button class="btn alt sm" id="ciAddPart" style="margin:8px 0">Add a part</button>';
  }
  function readParts(m) {
    var out = [];
    m.querySelectorAll('[data-cip]').forEach(function (tr) {
      out.push({ on: tr.querySelector('.cipOn').checked, name: tr.querySelector('.cipName').value.trim(), qty: parseFloat(tr.querySelector('.cipQ').value), each: parseFloat(tr.querySelector('.cipE').value),
        id: tr.dataset.cipid || '', stockId: tr.dataset.cips || '', cost: tr.dataset.cipc === '' ? '' : +tr.dataset.cipc, partNo: tr.dataset.cipn || '', tr: tr });
    });
    return out;
  }
  function wireParts(m, opId, redraw) {
    $('ciAddPart').onclick = function () {
      var tb = m.querySelector('#ciParts tbody');
      tb.insertAdjacentHTML('beforeend', partRow({ name: '', qty: 1, each: '' }, tb.children.length));
      var nm = tb.lastElementChild.querySelector('.cipName'); if (nm) nm.focus();
      redraw();
    };
    /* a name picked from the shelf: its part number, cost and price come with it */
    m.addEventListener('change', function (ev) {
      var t = ev.target; if (!t.classList || !t.classList.contains('cipName')) return;
      var tr = t.closest('[data-cip]'), s = (WS.state.stock || []).filter(function (x) { return x.name === t.value.trim(); })[0];
      if (!tr || tr.dataset.cipid) return;
      if (!s) { tr.dataset.cips = ''; tr.dataset.cipc = ''; tr.dataset.cipn = ''; return; }
      tr.dataset.cips = s.id; tr.dataset.cipc = +s.cost || 0; tr.dataset.cipn = s.partNo || '';
      var e = tr.querySelector('.cipE'); if (!(parseFloat(e.value) > 0)) { var ea = partEach(s, opId); if (ea !== '') e.value = ea; }
      redraw();
    }, true);
  }
  function badPart(ps) { return ps.filter(function (p) { return p.on && (!p.name || !(p.qty > 0) || !(p.each >= 0) || isNaN(p.each)); })[0]; }
  function partLines(ps) {
    return ps.filter(function (p) { return p.on && p.name && p.qty > 0 && p.each >= 0; }).map(function (p) {
      var x = { name: p.name, partNo: p.partNo || '', qty: p.qty, cost: p.cost === '' ? '' : +p.cost || 0, sell: r2(p.each) };
      if (p.id) x.pid = p.id; if (p.stockId) x.stockId = p.stockId; return x;
    });
  }
  function sums(lines, sund, pct, parts) {
    var S = WS.state.settings || {}, labour = 0, ls = [], pn = 0;
    (parts || []).forEach(function (p) { if (p.on && p.qty > 0 && p.each >= 0) { var a = WS.lineAmt(p.qty, r2(p.each)); pn += a; ls.push({ amount: a }); } });
    pn = r2(pn);
    /* each line to the penny and the VAT line by line, as the invoice and Xero work it (WS.invLines, 10 Dec) */
    lines.forEach(function (l) { if (l.on && l.hours > 0 && l.rate > 0) { var a = WS.lineAmt(r2(l.hours), r2(l.rate)); labour += a; ls.push({ amount: a }); } });
    labour = r2(labour);
    if (sund) ls.push({ amount: r2(sund) });
    var gross = r2(labour + sund + pn), discount = WS.lineAmt(gross, (+pct || 0) / 100), net = r2(gross - discount);
    if (discount) ls.push({ amount: -discount });
    var t = WS.invTotals(ls, +S.vat || 0);
    return { labour: labour, parts: pn, sund: sund, discount: discount, net: net, vat: t.vat, total: r2(net + t.vat) };
  }
  O.clinicReview = function (id) {
    var d = WS.clinicDrafts().filter(function (x) { return x.id === id; })[0];
    if (!d || (!d.lines.length && !d.parts.length)) { WS.toast('That week has nothing left to bill. It may have just been raised on another device.', 'bad'); O.render(); return; }
    if (!d.op) { WS.toast('Pick who ' + d.site + ' is billed to first.', 'bad'); return; }
    var rc = WS.rateFor(d.op.id), sund = WS.sundries ? WS.sundries() : 0, i = 0;
    var lines = d.lines.map(function (l) { var x = { fid: l.fid, name: l.name, date: l.date, hours: l.hours, spans: l.already ? l.spans.concat([WS.hrs(l.already) + ' already on ' + l.alreadyOn]) : l.spans, desc: (l.tr ? trWord(l.tr) + ' at ' : 'Clinic at ') + d.site + ', ' + l.name + ', ' + dshort(l.date) }; if (l.tr) { x.tr = l.tr; x.rate = WS.clinicTravelRate(); } return x; });
    var prows = d.parts.map(function (p) { return Object.assign({}, p, { each: partEach(p, d.op.id) }); });
    var body = '<div class="note" style="margin-bottom:10px">Billed to <b>' + esc(d.op.name) + '</b> at their labour rate, ' + WS.money(rc.rate) + ' an hour' +
      (rc.discount ? ', less their ' + rc.discount + '% discount' : '') + '. Travel at ' + WS.money(WS.clinicTravelRate()) + ' an hour. ' + esc(weekText(d)) + '.</div>' +
      (d.current ? '<div class="flagbox" style="margin-bottom:10px">This week is not over. Raise it now and any clinic time later this week goes on a new one.</div>' : '') +
      (d.held.length ? '<div class="flagbox" id="ciHeld" style="margin-bottom:10px"><b>Not on this invoice yet:</b><br>' + d.held.map(function (h) { return esc(heldText(h)); }).join('<br>') + '</div>' : '') +
      '<div class="tablewrap"><table class="tbl fitsm" id="ciLines"><thead><tr><th></th><th>Day</th><th>Line on the invoice</th><th class="num">Hours</th><th class="num">Rate</th><th class="num">Amount</th></tr></thead><tbody>' +
      lines.map(function (l) { return lineRow(l, i++, rc.rate); }).join('') + '</tbody></table></div>' +
      '<button class="btn alt sm" id="ciAdd" style="margin:8px 0">Add a line</button>' + partsTable(prows) +
      (sund > 0 ? '<label class="inline" style="gap:8px;margin:6px 0"><input type="checkbox" id="ciSund"> Sundries, ' + WS.money(sund) + ' (on every invoice, from Settings)</label>' : '') +
      '<label class="f" style="max-width:260px"><span class="lb">Their order number (if they gave one)</span><input class="in" id="ciOrd" maxlength="60"></label>' +
      '<div id="ciTot" class="note" style="margin-top:10px"></div>';
    var busy = false;
    var m = O.modal('Clinic invoice: ' + d.site, body, 'Raise invoice', function (mask) {
      if (busy) return false;
      var ls = readLines(mask), on = ls.filter(function (l) { return l.on; }), ps = readParts(mask), pOn = ps.filter(function (p) { return p.on; });
      if (!on.length && !pOn.length) { WS.toast('Tick at least one line to bill.', 'bad'); return false; }
      var bad = on.filter(function (l) { return !(l.hours > 0) || !(l.rate > 0); })[0];
      if (bad) { WS.toast('Every ticked line needs hours and a rate above 0. Untick a line to leave it off.', 'bad'); return false; }
      var bp = badPart(ps);
      if (bp) { WS.toast((bp.name || 'A part') + ': every ticked part needs a name, how many and a price each. Untick it to leave it off.', 'bad'); return false; }
      /* read the server first: the time may have gone on an invoice on another device since this opened */
      var okB = mask.querySelector('[data-ok]'); busy = true; if (okB) { okB.disabled = true; okB.textContent = 'Checking...'; }
      var live = !!(window.NB && NB.pull), done = false;
      var pulled = live ? Promise.resolve().then(function () { return NB.pull(); }).then(function () { return NB.online !== false; }, function () { return false; }) : Promise.resolve(true);
      var timer = setTimeout(function () { finish(false); }, WS.clinicPullMs || 15000);   // never stuck on Checking
      pulled.then(function (ok) { finish(ok); });
      function finish(ok) {
        if (done) return; done = true; clearTimeout(timer);
        busy = false; if (okB) { okB.disabled = false; okB.textContent = 'Raise invoice'; }
        if (!document.body.contains(mask)) return;
        if (!ok) { WS.toast('Could not reach the office, try again.', 'bad'); return; }
        raise(mask, on, ps);
      }
      return false;
    }, 'wide');
    function raise(mask, on, ps) {
      /* who the site is billed to may have changed on another device: never raise it to the old customer */
      var now = WS.clinicCustomer(d.site);
      if (!now || now.id !== d.op.id) {
        WS.toast(now ? d.site + ' is now billed to ' + now.name + ', not ' + d.op.name + '. The review is opened again for ' + now.name + '.' : 'Who ' + d.site + ' is billed to has just been taken off on another device. Pick the customer again.', 'bad');
        O.closeModal(); if (now) O.clinicReview(d.id); else O.render();
        return false;
      }
      var fresh = WS.clinicDrafts().filter(function (x) { return x.id === d.id; })[0], rz = raised();
      var gone = d.lines.filter(function (l) {
        var f = fresh && fresh.lines.filter(function (x) { return x.key === l.key; })[0];
        return !f || f.hours < l.hours - 0.005;
      })[0];
      var pGone = d.parts.filter(function (p) { return WS.clinicPartBilled(p.id); })[0];
      if (pGone) { WS.toast(pGone.name + ' has just been put on ' + WS.clinicPartBilled(pGone.id).no + ' on another device. Close this and open it again.', 'bad'); return false; }
      if (gone || skipped(d.week, d.site)) {
        var x = gone && rz[gone.key], jn = x ? x.jobs.map(function (j) { return j.no; }).join(', ') : '';
        WS.toast(gone ? 'Some of this time has just been put on ' + (jn || 'another clinic invoice') + ' on another device. Close this and open it again.' : 'This week has just been marked Billed already on another device. Close this.', 'bad');
        return false;
      }
      var sOn = !!($('ciSund') && $('ciSund').checked) && sund > 0, me = who();
      var covers = [];   // every clinic entry on the draft not already on one: a line left off is not billed later either
      d.lines.forEach(function (l) { (l.starts || []).forEach(function (s) { if (!WS.clinicJobOf(l.key + '|' + s)) covers.push(l.key + '|' + s); }); });
      var labour = on.map(function (l) { var x = { desc: l.desc || ('Clinic at ' + d.site), hours: r2(l.hours), rate: r2(l.rate) }; if (l.fitterId) { x.fitterId = l.fitterId; x.date = l.date; } if (l.travel) x.travel = l.travel; return x; });
      var bparts = partLines(ps), jno = 'JC' + WS.nextNo(WS.state.jobs, 1000), jid = WS.uid('j');
      ps.forEach(function (p, ix) { if (p.on && !p.id && p.stockId && bparts.length) { var s = WS.stockItem(p.stockId); if (s) WS.stockOut(s, p.qty, { j: jno, ji: jid }); } });   // added here from the shelf: off stock now
      var techs = {}; on.forEach(function (l) { if (l.fitterId) techs[l.fitterId] = 1; });
      var tk = Object.keys(techs), last = d.lines.reduce(function (s, l) { return l.date > s ? l.date : s; }, d.week);
      var j = {
        id: jid, no: jno,
        vehicleId: '', operatorId: d.op.id, type: 'Clinic', date: last, bay: '', fitterId: tk.length === 1 ? tk[0] : '',
        estHours: r2(labour.reduce(function (s, l) { return s + l.hours; }, 0)), order: 99, priority: 'normal', source: 'Office', status: 'done',
        tasks: [], notes: 'Clinic at ' + d.site + ', ' + weekText(d) + '.', orderNo: ($('ciOrd').value || '').trim(),
        parts: [], clockOns: [], photos: [], inspection: null, defects: [], qc: { by: me, at: WS.nowStamp(), note: 'Clinic invoice reviewed' }, invoiceId: '', fitterNotes: '',
        clinic: { site: d.site, week: d.week, to: d.to, covers: covers, hours: d.lines.map(function (l) { var h = { fitterId: l.fid, date: l.date, hours: l.hours }; if (l.tr) h.tr = l.tr; return h; }),
          partIds: d.parts.map(function (p) { return p.id; }), partsSeen: d.parts.map(function (p) { return { id: p.id, name: p.name, partNo: p.partNo || '', qty: p.qty, cost: p.cost, sell: p.sell, stockId: p.stockId || '', date: p.date, fid: p.fid }; }) },
        billing: { labour: labour, services: [], parts: bparts, sundries: sOn ? sund : 0 },
        createdAt: WS.nowStamp(),
        audit: [{ at: WS.nowStamp(), who: me, what: 'Clinic invoice for ' + d.site + ', ' + weekText(d) + ': ' + labour.length + ' line' + (labour.length === 1 ? '' : 's') + ', ' + WS.hrs(r2(labour.reduce(function (s, l) { return s + l.hours; }, 0))) +
          (on.length < d.lines.length ? ' (' + (d.lines.length - on.length) + ' left off)' : '') + (bparts.length ? ', ' + bparts.length + ' part' + (bparts.length === 1 ? '' : 's') + ' ' + WS.money(r2(bparts.reduce(function (s, p) { return s + WS.lineAmt(p.qty, p.sell); }, 0))) : '') +
          (d.parts.length > bparts.filter(function (p) { return p.pid; }).length ? ' (' + (d.parts.length - bparts.filter(function (p) { return p.pid; }).length) + ' part' + (d.parts.length - bparts.filter(function (p) { return p.pid; }).length === 1 ? '' : 's') + ' from the iPads left off)' : '') }]
      };
      WS.state.jobs.push(j);
      WS.save();
      O.closeModal();
      O.createInvoice(j);
      if (!j.invoiceId && !document.querySelector('.mask')) WS.toast(j.no + ' is made and waiting in Finished jobs waiting to be billed.', 'ok');   // not over a credit check box
      return true;
    }
    function redraw() {
      var ls = readLines(m), pr = readParts(m), t = sums(ls, $('ciSund') && $('ciSund').checked ? sund : 0, rc.discount, pr);
      pr.forEach(function (p) { var a = p.tr.querySelector('.cipAmt'); a.textContent = p.on && p.qty > 0 && p.each >= 0 ? WS.money(WS.lineAmt(p.qty, r2(p.each))) : '-'; p.tr.style.opacity = p.on ? '' : '0.5'; });
      ls.forEach(function (l) { var a = l.tr.querySelector('.ciAmt'); a.textContent = l.on && l.hours > 0 && l.rate > 0 ? WS.money(WS.lineAmt(r2(l.hours), r2(l.rate))) : '-'; l.tr.style.opacity = l.on ? '' : '0.5'; });
      $('ciTot').innerHTML = 'Labour <b>' + WS.money(t.labour) + '</b>' + (t.parts ? ' · Parts <b>' + WS.money(t.parts) + '</b>' : '') + (t.sund ? ' · Sundries ' + WS.money(t.sund) : '') + (t.discount ? ' · Discount -' + WS.money(t.discount) : '') +
        ' · Net <b>' + WS.money(t.net) + '</b> · VAT ' + WS.money(t.vat) + ' · <b id="ciTotal">Total ' + WS.money(t.total) + '</b>';
    }
    m.addEventListener('input', redraw); m.addEventListener('change', redraw);
    $('ciAdd').onclick = function () {
      var tb = m.querySelector('#ciLines tbody');
      tb.insertAdjacentHTML('beforeend', lineRow({ desc: '', hours: '', name: '' }, tb.children.length, rc.rate));
      var last = tb.lastElementChild.querySelector('.ciDesc'); if (last) last.focus();
      redraw();
    };
    wireParts(m, d.op.id, redraw);
    redraw();
  };

  /* Change a clinic invoice already raised (14 Dec, Danielle, INV-15641: "I need to be able to change this bill ... I think it's
     because I've QC'd it off, it won't let me change it ... the figures on here are going to be showing as incorrect").
     Change this invoice on the invoice opens its lines again: hours, rate, wording, a line taken off or added, a day left off
     at the review put back, sundries, order number. Save changes puts the new figures on the same invoice (same number) and
     its job, with what it was and who changed it in the history. Only while it is not paid, and only while Xero has no live
     copy of it: one in Xero is deleted (a draft) or voided there first, so there are never two different copies, and the
     corrected one then goes with Send to Xero again. The clinic time it took (j.clinic.hours, covers) stays with it, so a
     change here never puts time back on a new draft or bills it twice. */
  function xGone(i) { return /^(DELETED|VOIDED)$/i.test(String(i && i.xeroStatus || '')); }
  WS.clinicEditBlock = function (i) {
    var j = i && WS.job(i.jobId);
    if (!i || !j || !j.clinic) return 'That is not a clinic invoice.';
    if (i.paid) return i.no + ' is paid, so it is not changed here.';
    if (i.void || i.cancelled || i.deleted) return i.no + ' has been cancelled.';
    if (i.xeroId && !xGone(i)) return 'xero';
    return '';
  };
  function xeroFirst(i) {
    var st = String(i.xeroStatus || 'draft').toLowerCase(), draft = /draft/.test(st);
    O.modal('Change ' + i.no,
      '<div class="flagbox" style="font-size:17px;font-weight:800;margin-bottom:10px">' + esc(i.no) + ' is in Xero as ' + (draft ? 'a draft' : esc(st)) + '. ' +
        (draft ? 'Delete that draft in Xero first' : 'Void it in Xero first') + ', so there are never two different copies.</div>' +
      '<div class="hint">Then press Check Xero now. Once it shows as ' + (draft ? 'deleted' : 'voided') + ' here, change the lines and press Send to Xero again on the invoice: the corrected one goes across with the same number.</div>',
      'Check Xero now', function (mask) {
        var b = mask.querySelector('[data-ok]'); if (b) { b.disabled = true; b.textContent = 'Checking Xero...'; }
        var back = function () { if (b) { b.disabled = false; b.textContent = 'Check Xero now'; } };
        Promise.resolve(WS.xeroSyncNow ? WS.xeroSyncNow() : null).then(function () { return window.NB && NB.pull ? NB.pull() : null; }).then(function () {
          var n = WS.invoice(i.id);
          if (n && xGone(n)) { O.closeModal(); O.clinicEdit(n.id); return; }
          back(); WS.toast('Xero still has ' + i.no + ' as ' + String((n || i).xeroStatus || 'a draft').toLowerCase() + '. ' + (draft ? 'Delete' : 'Void') + ' it in Xero, then press Check Xero now.', 'bad');
        }, function () { back(); WS.toast('Could not reach Xero just now. Try again in a minute.', 'bad'); });
        return false;
      });
  }
  O.clinicEdit = function (invId) {
    var i = WS.invoice(invId), j = i && WS.job(i.jobId);
    if (!canBill()) { WS.toast('Only someone with See money can change an invoice.', 'bad'); return; }
    var why = WS.clinicEditBlock(i);
    if (why === 'xero') { xeroFirst(i); return; }
    if (why) { WS.toast(why, 'bad'); return; }
    var op = WS.operator(i.operatorId), rc = WS.rateFor(i.operatorId), sund = WS.sundries ? WS.sundries() : 0, k = 0;
    var b0 = j.billing || {}, had = {};
    var lines = (b0.labour || []).map(function (l) {
      if (l.fitterId) had[l.fitterId + '|' + l.date + '|' + (l.travel || '')] = 1;
      var f = l.fitterId ? WS.fitter(l.fitterId) : null;
      return { fid: l.fitterId || '', date: l.date || '', name: f ? f.name : '', hours: l.hours, rate: l.rate, desc: l.desc, tr: l.travel || '' };
    });
    // a day left off at the review: shown unticked, so it can go back on
    (j.clinic.hours || []).forEach(function (h) {
      if (!h.fitterId || had[h.fitterId + '|' + h.date + '|' + (h.tr || '')]) return;
      var f = WS.fitter(h.fitterId);
      lines.push({ fid: h.fitterId, date: h.date, name: f ? f.name : '', hours: h.hours, rate: h.tr ? WS.clinicTravelRate() : rc.rate, off: true, tr: h.tr || '', desc: (h.tr ? trWord(h.tr) + ' at ' : 'Clinic at ') + j.clinic.site + ', ' + (f ? f.name : '') + ', ' + dshort(h.date) });
    });
    // its parts: the ones billed, and any from the iPads left off at the review (unticked, so they can go back on)
    var pHad = {}, prows = (b0.parts || []).map(function (p) { if (p.pid) pHad[p.pid] = 1; var s = (j.clinic.partsSeen || []).filter(function (x) { return x.id === p.pid; })[0], fz = s && WS.fitter(s.fid); return { id: p.pid || '', name: p.name, partNo: p.partNo || '', qty: p.qty, each: p.sell, cost: p.cost, stockId: p.stockId || '', date: s ? s.date : '', fname: fz ? fz.name : '' }; });
    (j.clinic.partsSeen || []).forEach(function (p) { if (pHad[p.id]) return; var fz = WS.fitter(p.fid); prows.push({ id: p.id, name: p.name, partNo: p.partNo || '', qty: p.qty, each: partEach(p, i.operatorId), cost: p.cost, stockId: p.stockId || '', date: p.date, fname: fz ? fz.name : '', off: true }); });
    var pWas = prows.map(function (p) { return p; });
    var csv = i.xeroExported && !i.xeroId;
    var body = '<div class="note" style="margin-bottom:10px;font-size:16px"><b>' + esc(i.no) + '</b>, billed to <b>' + esc(op ? op.name : '') + '</b>. ' + esc(j.clinic.site) + ', ' + esc(dshort(j.clinic.week) + ' to ' + dshort(j.clinic.to)) + '. Now ' + WS.money(i.net) + ' net, ' + WS.money(i.total) + ' with VAT.</div>' +
      (xGone(i) ? '<div class="flagbox" style="margin-bottom:10px">The copy in Xero was ' + esc(String(i.xeroStatus).toLowerCase()) + '. After Save changes, press Send to Xero again on the invoice and the corrected one goes across.</div>' : '') +
      (csv ? '<div class="flagbox" style="margin-bottom:10px">This went to Xero in a CSV export. Change it in Xero too.</div>' : '') +
      '<div class="tablewrap"><table class="tbl fitsm" id="ciLines"><thead><tr><th></th><th>Day</th><th>Line on the invoice</th><th class="num">Hours</th><th class="num">Rate</th><th class="num">Amount</th></tr></thead><tbody>' +
      lines.map(function (l) { return lineRow(l, k++, rc.rate); }).join('') + '</tbody></table></div>' +
      '<button class="btn alt sm" id="ciAdd" style="margin:8px 0">Add a line</button>' + partsTable(prows) +
      (sund > 0 || b0.sundries ? '<label class="inline" style="gap:8px;margin:6px 0"><input type="checkbox" id="ciSund"' + (b0.sundries ? ' checked' : '') + '> Sundries, ' + WS.money(b0.sundries || sund) + '</label>' : '') +
      '<label class="f" style="max-width:260px"><span class="lb">Their order number (if they gave one)</span><input class="in" id="ciOrd" maxlength="60" value="' + esc(j.orderNo || '') + '"></label>' +
      '<div id="ciTot" class="note" style="margin-top:10px"></div>';
    var sAmt = b0.sundries || sund, busy = false;
    var m = O.modal('Change ' + i.no + ': clinic at ' + j.clinic.site, body, 'Save changes', function (mask) {
      if (busy) return false;
      var ls = readLines(mask), on = ls.filter(function (l) { return l.on; }), ps = readParts(mask), pOn = ps.filter(function (p) { return p.on; });
      if (!on.length && !pOn.length) { WS.toast('Tick at least one line to bill.', 'bad'); return false; }
      var bad = on.filter(function (l) { return !(l.hours > 0) || !(l.rate > 0); })[0];
      if (bad) { WS.toast('Every ticked line needs hours and a rate above 0. Untick a line to leave it off.', 'bad'); return false; }
      var bp = badPart(ps);
      if (bp) { WS.toast((bp.name || 'A part') + ': every ticked part needs a name, how many and a price each. Untick it to leave it off.', 'bad'); return false; }
      // the server first: paid, or sent to Xero, on another device since this opened
      var okB = mask.querySelector('[data-ok]'); busy = true; if (okB) { okB.disabled = true; okB.textContent = 'Checking...'; }
      var live = !!(window.NB && NB.pull), done = false;
      var pulled = live ? Promise.resolve().then(function () { return NB.pull(); }).then(function () { return NB.online !== false; }, function () { return false; }) : Promise.resolve(true);
      var timer = setTimeout(function () { fin(false); }, WS.clinicPullMs || 15000);
      pulled.then(function (ok) { fin(ok); });
      function fin(ok) {
        if (done) return; done = true; clearTimeout(timer);
        busy = false; if (okB) { okB.disabled = false; okB.textContent = 'Save changes'; }
        if (!document.body.contains(mask)) return;
        if (!ok) { WS.toast('Could not reach the office, try again. Nothing was changed.', 'bad'); return; }
        save(on, ps);
      }
      return false;
    }, 'wide');
    function save(on, ps) {
      var n = WS.invoice(i.id), jj = n && WS.job(n.jobId), why2 = WS.clinicEditBlock(n);
      if (why2) { WS.toast(why2 === 'xero' ? n.no + ' has just gone to Xero on another device. Nothing was changed.' : why2 + ' Nothing was changed.', 'bad'); O.closeModal(); O.invoiceView(i.id); return; }
      var me = who(), was = { net: n.net, total: n.total, lines: (jj.billing.labour || []).length + (jj.billing.parts || []).length, hours: r2((jj.billing.labour || []).reduce(function (s, l) { return s + (+l.hours || 0); }, 0)) };
      var labour = on.map(function (l) { var x = { desc: l.desc || ('Clinic at ' + jj.clinic.site), hours: r2(l.hours), rate: r2(l.rate) }; if (l.fitterId) { x.fitterId = l.fitterId; x.date = l.date; } if (l.travel) x.travel = l.travel; return x; });
      var sOn = !!($('ciSund') && $('ciSund').checked) && sAmt > 0, bparts = partLines(ps);
      // a part added here from the shelf comes off stock (one already on the invoice was taken before)
      ps.forEach(function (p, ix) { if (p.on && !p.id && p.stockId && ix >= pWas.length) { var s = WS.stockItem(p.stockId); if (s) WS.stockOut(s, p.qty, { j: jj.no, ji: jj.id }); } });
      jj.billing = Object.assign({}, jj.billing, { labour: labour, parts: bparts, sundries: sOn ? sAmt : 0 });
      jj.orderNo = ($('ciOrd').value || '').trim();
      jj.estHours = r2(labour.reduce(function (s, l) { return s + l.hours; }, 0));
      var q = WS.quoteJob(jj);
      if (!(q.net > 0)) { WS.toast('Nothing to bill on those lines. Nothing was changed.', 'bad'); return; }
      Object.assign(n, {
        hours: q.hours, rate: q.rate, labour: q.labour, partsNet: q.partsNet, discount: q.discount, net: q.net, vat: q.vat, total: q.total, cost: q.cost,
        outHours: q.outHours || 0, outRate: q.outRate || null, parts: q.parts, labourLines: WS.writeUpLabour(jj, q.labourLines), labourDesc: '',
        priceLines: q.priceLines.concat(WS.qcMissed ? WS.qcMissed(jj, q) : []).map(function (l) { var c = WS.xeroCodeFor ? WS.xeroCodeFor(l) : ''; return c ? Object.assign({}, l, { xeroCode: c }) : Object.assign({}, l); }),
        fixedNet: q.fixedNet || 0, orderNo: jj.orderNo, changedAt: WS.nowStamp(), changedBy: me
      });
      var line = n.no + ' changed by ' + me + ' after it was raised: ' + was.lines + ' line' + (was.lines === 1 ? '' : 's') + ', ' + WS.hrs(was.hours) + ', ' + WS.money(was.net) + ' net (' + WS.money(was.total) + ') to ' +
        (labour.length + bparts.length) + ' line' + (labour.length + bparts.length === 1 ? '' : 's') + ', ' + WS.hrs(jj.estHours) + ', ' + WS.money(n.net) + ' net (' + WS.money(n.total) + ')';
      WS.audit(jj, me, line);
      if (WS.audit && n) WS.audit(n, me, line);
      WS.save();
      O.closeModal(); O.render(); O.invoiceView(n.id);
      WS.toast(n.no + ' saved: ' + WS.money(n.total) + (xGone(n) ? '. Now press Send to Xero again.' : '.'), 'ok');
    }
    function redraw() {
      var ls = readLines(m), pr = readParts(m), t = sums(ls, $('ciSund') && $('ciSund').checked ? sAmt : 0, rc.discount, pr);
      pr.forEach(function (p) { var a = p.tr.querySelector('.cipAmt'); a.textContent = p.on && p.qty > 0 && p.each >= 0 ? WS.money(WS.lineAmt(p.qty, r2(p.each))) : '-'; p.tr.style.opacity = p.on ? '' : '0.5'; });
      ls.forEach(function (l) { var a = l.tr.querySelector('.ciAmt'); a.textContent = l.on && l.hours > 0 && l.rate > 0 ? WS.money(WS.lineAmt(r2(l.hours), r2(l.rate))) : '-'; l.tr.style.opacity = l.on ? '' : '0.5'; });
      $('ciTot').innerHTML = 'Labour <b>' + WS.money(t.labour) + '</b>' + (t.parts ? ' · Parts <b>' + WS.money(t.parts) + '</b>' : '') + (t.sund ? ' · Sundries ' + WS.money(t.sund) : '') + (t.discount ? ' · Discount -' + WS.money(t.discount) : '') +
        ' · Net <b>' + WS.money(t.net) + '</b> · VAT ' + WS.money(t.vat) + ' · <b id="ciTotal">Total ' + WS.money(t.total) + '</b>';
    }
    m.addEventListener('input', redraw); m.addEventListener('change', redraw);
    $('ciAdd').onclick = function () {
      var tb = m.querySelector('#ciLines tbody');
      tb.insertAdjacentHTML('beforeend', lineRow({ desc: '', hours: '', name: '' }, tb.children.length, rc.rate));
      var last = tb.lastElementChild.querySelector('.ciDesc'); if (last) last.focus();
      redraw();
    };
    wireParts(m, i.operatorId, redraw);
    redraw();
  };

  /* Settings, Clinic sites: the day clinic billing starts (8 Dec, George: bill 30 Nov to 6 Dec clinic himself). Owner or
     money only. Moving it earlier brings clinic time from that day not on an invoice yet onto the drafts; nothing is sent. */
  function canBill() { var u = WS.me && WS.me(); return !!(u && (u.owner || (u.perms || {}).money)); }
  /* Settings only reach the server for the owner or Manage users (live.js, NB.canWrite; the database says the same): anyone
     else would see Saved and keep it on that PC alone (review 8 Dec), so the controls that save Settings are not shown to them */
  function setOk() { return !(window.NB && NB.canWrite) || !!NB.canWrite('settings', 'main'); }
  function fromBox() {
    var s = WS.state.settings || {}, by = s.clinicFromBy ? '<div class="muted sm">Set by ' + esc(s.clinicFromBy) + '</div>' : '';
    return '<div id="ciFromBox" style="margin-top:12px;padding:12px;border:2px solid var(--line);border-radius:10px">' +
      '<label class="f" style="margin:0"><span class="lb" style="font-size:17px;font-weight:800;color:var(--ink)">Bill clinic work from</span>' +
      '<input class="in" type="date" id="ciFrom" value="' + esc(WS.clinicFrom()) + '" max="' + esc(WS.day(0)) + '" style="max-width:200px;font-size:16px;font-weight:700"></label>' +
      '<div class="muted sm" style="margin-top:6px">Clinic time on and after this day comes onto Clinic invoices to review (Money, Invoices out). Earlier time is left as it was. Nothing is sent or invoiced until you raise it.</div>' + by +
      '<label class="f" style="margin:14px 0 0"><span class="lb" style="font-size:17px;font-weight:800;color:var(--ink)">Travel rate for clinics, an hour</span>' +
      '<input class="in" type="number" min="0.01" step="0.01" inputmode="decimal" id="ciTravel" value="' + r2(WS.clinicTravelRate()) + '" style="max-width:160px;font-size:16px;font-weight:700"></label>' +
      '<div class="muted sm" style="margin-top:6px">Travel to and from a clinic, as the technicians clock it on the iPad, goes on the clinic invoice at this rate, on its own lines.' + (s.travelRateBy ? ' Set by ' + esc(s.travelRateBy) + '.' : '') + '</div></div>';
  }
  function wireFrom() {
    var tv = $('ciTravel');
    if (tv) tv.onchange = function () {
      var v = r2(parseFloat(this.value)), was = WS.clinicTravelRate();
      if (!(v > 0)) { WS.toast('Put a rate above 0.', 'bad'); this.value = was; return; }
      if (v === r2(was)) return;
      WS.state.settings.travelRate = v; WS.state.settings.travelRateBy = who() + ', ' + WS.nowStamp();
      WS.save(); WS.toast('Clinic travel now ' + WS.money(v) + ' an hour on new clinic invoices.', 'ok');
    };
    var x = $('ciFrom'); if (!x) return;
    x.onchange = function () {
      var v = this.value, was = WS.clinicFrom();
      if (!/^\d{4}-\d\d-\d\d$/.test(v) || v > WS.day(0)) { WS.toast('Pick a day, today or before.', 'bad'); this.value = was; return; }
      if (v === was) return;
      if (!confirm('Bill clinic work from ' + dshort(v) + '?\n\nClinic time from that day that is not on an invoice yet comes onto Clinic invoices to review, and efficiency and profit count it as sold hours. Nothing is sent or invoiced until you raise it.')) { this.value = was; return; }
      WS.state.settings.clinicFrom = v; WS.state.settings.clinicFromBy = who() + ', ' + WS.nowStamp();
      WS.save(); WS.toast('Clinic billing now starts from ' + dshort(v) + '. The drafts are on Money, Invoices out.', 'ok');
      O.render();
    };
  }

  /* Settings, Clinic sites: who each site is billed to, picked from the customer list, and names typed on the iPad that are
     one of the sites (8 Dec: no site was linked, so no clinic time was drafting). Owner or money only. */
  function siteHours() {
    var out = {}, log = WS.clinicLog(WS.isoAdd(WS.clinicFrom() < WS.day(-63) ? WS.clinicFrom() : WS.day(-63), 0), WS.day(0));
    log.rows.forEach(function (r) { var k = key(r.site); out[k] = r2((out[k] || 0) + r.hours); });
    return out;
  }
  function typedNames() {
    var sites = {}, al = (WS.state.settings || {}).clinicAlias || {}, seen = {}, out = [], from = WS.day(-63);
    WS.clinicSites().forEach(function (x) { sites[key(x)] = 1; });
    fitters().forEach(function (f) {
      (f.dayLog || []).forEach(function (e) {
        if (!e || !e.date || e.date < from) return;
        (e.st || []).forEach(function (p) {
          var n = p && p.k === 'clinic' ? String(p.note || '').trim() : ''; if (!n || sites[key(n)] || seen[key(n)]) return;
          seen[key(n)] = 1; out.push({ name: n, to: al[key(n)] || '' });
        });
      });
    });
    return out.sort(function (a, b) { return a.name.localeCompare(b.name); });
  }
  function opsSorted() { return (WS.state.operators || []).filter(function (o) { return o && o.name && !o.deleted; }).slice().sort(function (a, b) { return a.name.localeCompare(b.name); }); }
  function linkBox() {
    var hrs = siteHours(), ops = opsSorted(), sites = WS.clinicSites();
    var opOpts = function (sel) { return '<option value="">Not linked yet: nothing bills</option>' + ops.map(function (o) { return '<option value="' + esc(o.id) + '"' + (sel === o.id ? ' selected' : '') + '>' + esc(o.name) + '</option>'; }).join(''); };
    var rows = sites.map(function (x, i) {
      var c = WS.clinicCustomer(x), h = hrs[key(x)] || 0;
      return '<div class="ci-lr' + (c ? '' : ' ci-un') + '" data-cilr="' + i + '"><div class="ci-ln"><b>' + esc(x) + '</b>' + (h ? ' <span class="muted sm">' + esc(WS.hrs(h)) + ' clinic time lately</span>' : '') + '</div>' +
        '<select class="in" data-cilink="' + i + '" aria-label="Customer ' + esc(x) + ' is billed to">' + opOpts(c ? c.id : '') + '</select></div>';
    }).join('');
    var typed = !setOk() ? '' : typedNames().map(function (t, i) {
      return '<div class="ci-lr" data-citr="' + i + '"><div class="ci-ln"><b>' + esc(t.name) + '</b> <span class="muted sm">typed on an iPad</span></div>' +
        '<select class="in" data-cialias="' + esc(t.name) + '" aria-label="Which site ' + esc(t.name) + ' is"><option value="">Not one of the sites</option>' +
        sites.map(function (x) { return '<option' + (key(t.to) === key(x) ? ' selected' : '') + '>' + esc(x) + '</option>'; }).join('') + '</select></div>';
    }).join('');
    var un = sites.filter(function (x) { return !WS.clinicCustomer(x); }).length;
    return '<div id="ciLink" style="margin-top:12px;padding:12px;border:2px solid ' + (un ? 'var(--warn)' : 'var(--line)') + ';border-radius:10px">' +
      '<div style="font-size:17px;font-weight:800;color:var(--ink)">Who each clinic site is billed to</div>' +
      (un ? '<div class="ci-warn">' + un + ' of ' + sites.length + ' sites not linked to a customer. Their clinic time is not billed until you pick one.</div>' : '<div class="muted sm">Every site is linked to a customer.</div>') +
      rows + (typed ? '<div style="font-size:15px;font-weight:800;margin-top:12px">Names typed on the iPad</div><div class="muted sm">Say which site each one is, so its time bills with that site.</div>' + typed : '') + '</div>';
  }
  function wireLink() {
    var sites = WS.clinicSites();
    document.querySelectorAll('[data-cilink]').forEach(function (x) {
      x.onchange = function () {
        var site = sites[+x.dataset.cilink], id = x.value; if (!site) return;
        if (!id) { var was = WS.clinicCustomer(site); if (!was) return; was.clinicSites = (was.clinicSites || []).filter(function (s) { return key(s) !== key(site); }); WS.save(); WS.toast(site + ' is not linked to a customer now.', 'ok'); O.render(); return; }
        if (!setSite(site, id)) return;
        WS.save(); WS.toast(site + ' is billed to ' + WS.operator(id).name + '. Its clinic time drafts on Money, Invoices out.', 'ok'); O.render();
      };
    });
    document.querySelectorAll('[data-cialias]').forEach(function (x) {
      x.onchange = function () {
        var st = WS.state.settings, k = key(x.dataset.cialias); st.clinicAlias = Object.assign({}, st.clinicAlias || {});
        if (x.value) st.clinicAlias[k] = x.value; else delete st.clinicAlias[k];
        WS.save(); WS.toast(x.value ? '"' + x.dataset.cialias + '" now bills as ' + x.value + '.' : '"' + x.dataset.cialias + '" is not one of the sites now.', 'ok'); O.render();
      };
    });
  }

  function install() {
    var S = O.SCREENS, W = O.WIRE;
    var css = document.createElement('style');
    css.textContent = '.ci-lr{display:flex;align-items:center;gap:10px;flex-wrap:wrap;padding:8px 0;border-top:1px solid var(--line)}.ci-ln{flex:1 1 240px;font-size:15px}' +
      '.ci-lr select{max-width:340px;font-size:15px}.ci-un .ci-ln b{color:var(--bad)}.ci-warn{font-size:15px;font-weight:800;color:var(--bad);margin:6px 0}';
    document.head.appendChild(css);
    /* Pass QC builds lines from the job's defects and clocks: on a clinic invoice's job it would put back one empty
       Workshop labour line and lose each technician's day. Its lines are set on the clinic review. */
    var qc0 = O.qcPass;
    if (qc0 && !qc0._clinic) { O.qcPass = function (j) { if (j && j.clinic) { WS.toast(j.no + ' is a clinic invoice: its lines come from the clinic review. To change it, tell Jack and we will put it right.', 'bad'); return; } return qc0.apply(this, arguments); }; O.qcPass._clinic = true; }
    var iv0 = O.invoiceView;
    if (iv0 && !iv0._clinic) {
      O.invoiceView = function (id) {
        var r = iv0.apply(this, arguments), i = WS.invoice(id), j = i && WS.job(i.jobId), mb = document.querySelector('.modal .mb');
        if (!mb || !j || !j.clinic || !canBill() || $('ivClinicEdit')) return r;
        var why = WS.clinicEditBlock(i);
        if (why && why !== 'xero') return r;
        mb.insertAdjacentHTML('afterbegin', '<div class="inline" style="gap:10px;margin-bottom:12px;flex-wrap:wrap"><button class="btn" id="ivClinicEdit" style="font-size:16px">Change this invoice</button>' +
          '<span class="muted sm">' + (why === 'xero' ? 'Its copy in Xero is deleted there first, then the lines can be changed here.' : 'Change the hours, rates or lines. It keeps its number.') + '</span></div>');
        $('ivClinicEdit').onclick = function () { O.closeModal(); O.clinicEdit(i.id); };
        return r;
      };
      O.invoiceView._clinic = true;
    }
    var s0 = S.invoices, w0 = W.invoices;
    if (s0) S.invoices = function () {
      var h = s0.apply(this, arguments), c = listCard();
      if (!c) return h;
      var at = h.indexOf('<div class="card"><div class="ch"><h2>Finished jobs waiting to be billed');
      if (at < 0) at = h.indexOf('<div class="tablewrap"><table class="tbl"><thead><tr><th>Invoice</th>');
      return at < 0 ? h + c : h.slice(0, at) + c + h.slice(at);
    };
    if (w0) W.invoices = function () { var r = w0.apply(this, arguments); wireList(); return r; };
    /* Settings, Clinic sites: say where the customer for each site is picked (after the screen is drawn, whoever wraps it) */
    var ws0 = W.settings;
    if (ws0) W.settings = function () {
      var r = ws0.apply(this, arguments), ta = $('dsClinic');
      if (ta && !$('ciSetHint')) ta.insertAdjacentHTML('beforebegin', '<div class="hint" id="ciSetHint" style="margin-bottom:8px">Who each site is billed to is picked on Money, Invoices out, under Clinic invoices to review.</div>');
      if (ta && canBill() && setOk() && !$('ciFrom')) ta.insertAdjacentHTML('afterend', fromBox());
      if (ta && canBill() && !$('ciLink')) ($('ciFromBox') || ta).insertAdjacentHTML('afterend', linkBox());
      wireFrom(); wireLink();
      return r;
    };
  }
  var boot0 = O.boot;
  O.boot = function () { install(); return boot0.apply(this, arguments); };
})();
