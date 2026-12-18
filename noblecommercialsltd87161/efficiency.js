/* Efficiency per fitter: how productive each fitter is, with no money about people in it (no rates, no wages,
   no pay). For the owner, and for office users with "See efficiency" ticked, so the office can sit down with
   the lads and show them the numbers. For the chosen days:
     at work        = the gate clock (in to out, less lunch), or their job clock ons if those add up to more
     on jobs        = time clocked on to jobs
     productive     = on jobs out of at work
     hours billed   = the labour sold on their jobs (fixed price items count), in hours at that customer's labour rate,
                      split by who clocked the time; from the invoice once there is one, else the job card
     efficiency     = hours billed out of hours on jobs
     against standard = the standard or estimated time for the jobs they finished, out of the time they took
   Shared jobs are split by clocked time. Clinic time (6 Dec) counts as on jobs and as hours billed, not idle: the clinic
   invoice's hours once it is raised, before that the hours at the clinic. Loaded before money.js and office3.js. */
(function () {
  var $ = WS.$, esc = WS.esc, O = WS.O;
  var head = O.head, empty = O.empty, stat = O.stat, pill = O.pill;
  O.effPeriod = O.effPeriod || 'week';
  O.canEfficiency = function () { return !!(WS.can && WS.can('efficiency')) || !!(window.NB && NB.isOwner && NB.isOwner()); };

  function r2(n) { return Math.round((+n || 0) * 100) / 100; }
  function pc(a, b) { return b > 0 ? Math.round(a / b * 100) : null; }
  function periodDates(kind) {
    var T = WS.day(0), d = WS.parse(T), from = T, to = T;
    if (kind === 'week' || kind === 'lastweek') {
      var dow = (d.getDay() + 6) % 7, back = kind === 'lastweek' ? 7 : 0; from = WS.day(-dow - back); to = WS.day(-dow - back + 6);
    } else if (kind === 'month' || kind === 'lastmonth') {
      var m = new Date(d.getFullYear(), d.getMonth() - (kind === 'lastmonth' ? 1 : 0), 1);
      from = WS.iso(m); to = WS.iso(new Date(m.getFullYear(), m.getMonth() + 1, 0));
    } else if (kind === 'yesterday') { from = to = WS.day(-1); }
    else if (kind === 'custom') { from = O.effFrom || T; to = O.effTo || T; if (from > to) { var t0 = from; from = to; to = t0; } }
    return { from: from, to: to };
  }
  function span(c) { var s = new Date(c.start).getTime(), e = c.end ? new Date(c.end).getTime() : Date.now(); return e > s ? (e - s) / 3600000 : 0; }
  /* the labour a job sold, in hours at that customer's labour rate */
  function soldHours(j) {
    var inv = j.invoiceId && WS.invoice && WS.invoice(j.invoiceId), src;
    if (inv) src = { labour: +inv.labour || 0, fixed: +inv.fixedNet || 0, partsNet: +inv.partsNet || 0, discount: +inv.discount || 0 };
    else { var q = WS.quoteJob(j); src = { labour: q.labour || 0, fixed: q.fixedNet || 0, partsNet: q.partsNet || 0, discount: q.discount || 0 }; }
    var gross = src.labour + src.fixed + src.partsNet, k = gross > 0 ? (gross - src.discount) / gross : 1;
    var rate = (WS.rateFor ? WS.rateFor(j.operatorId).rate : 0) || WS.state.settings.labourRate || 0;
    return rate > 0 ? (src.labour + src.fixed) * k / rate : 0;
  }
  function stdOf(j) { return +j.estHours || (WS.stdTime ? WS.stdTime(j.type) : 0) || 0; }

  O.effData = function (kind) {
    var p = periodDates(kind), st = WS.state, F = st.settings.fitters || [], rows = {};
    F.forEach(function (f) { rows[f.id] = { f: f, atWork: 0, onJobs: 0, billed: 0, std: 0, tookOnDone: 0, done: {}, jobs: {} }; });
    st.jobs.forEach(function (j) {
      if (j.clinic) return;   // a clinic invoice's job: its hours come from the clinic time below
      var cl = j.clockOns || [], cs = function (c) { return span(c) * (WS.creditScale ? WS.creditScale(j, c.fitterId) : 1); }, tot = cl.reduce(function (s, c) { return s + cs(c); }, 0), sold = null;   // shared by the time counted (an office amendment)
      var fin = j.status === 'done' || j.status === 'qc';
      if (tot > 0) cl.forEach(function (c) {
        var d = String(c.start).slice(0, 10), r = rows[c.fitterId]; if (!r || d < p.from || d > p.to) return;
        var h = span(c), share = cs(c) / tot;
        if (sold === null) sold = soldHours(j);
        r.billed += sold * share; r.jobs[j.id] = 1;
        if (fin) { r.done[j.id] = 1; r.std += stdOf(j) * share; r.tookOnDone += h; }
      });
      else if (fin && j.fitterId && rows[j.fitterId] && j.date >= p.from && j.date <= p.to) {
        var r = rows[j.fitterId]; r.done[j.id] = 1; r.jobs[j.id] = 1; r.billed += soldHours(j);
      }
    });
    /* at work and on jobs, worked out the same way as Fitter pay (no pay in it) */
    WS.fitterPay(p.from, p.to).rows.forEach(function (x) {
      var r = rows[x.fitter.id]; if (!r) return;
      r.atWork = x.hours; r.onJobs = x.labour;
    });
    /* clinic time is sold time (George, 6 Dec: "account the clinic as billable hours"): on jobs, and hours billed as on the
       clinic invoice once it is raised, else the hours worked there (clinic.js) */
    if (WS.clinicByFitter) {
      var cb = WS.clinicByFitter(p.from, p.to);
      Object.keys(cb).forEach(function (fid) { var r = rows[fid], c = cb[fid]; if (!r) return; r.onJobs += c.worked; r.billed += c.soldH; r.clinicSold = r2(c.soldH); });
    }
    /* the day statuses from the fitter app: lunch (not idle, and not in at work), waiting on parts, workshop maintenance */
    if (WS.daySplit) F.forEach(function (f) {
      var r = rows[f.id]; r.lunch = 0; r.parts = 0; r.maint = 0; r.other = 0; r.clinic = 0;
      for (var d = p.from; d <= p.to; d = WS.isoAdd(d, 1)) { var sp = WS.daySplit(f, d); r.lunch += sp.lunch; r.parts += sp.parts; r.maint += sp.maint; r.other += sp.other; r.clinic += sp.clinic || 0; }
    });
    var list = F.map(function (f) {
      var r = rows[f.id];
      r.billed = r2(r.billed); r.std = r2(r.std); r.tookOnDone = r2(r.tookOnDone);
      r.doneN = Object.keys(r.done).length; r.jobsN = Object.keys(r.jobs).length;
      r.productive = pc(r.onJobs, r.atWork);
      r.efficiency = pc(r.billed, r.onJobs);
      r.vsStd = pc(r.std, r.tookOnDone);
      return r;
    }).filter(function (r) { return r.atWork || r.jobsN || (r.f.role || '') !== 'Driver'; })
      .sort(function (a, b) { return (b.productive == null ? -1 : b.productive) - (a.productive == null ? -1 : a.productive) || b.onJobs - a.onJobs; });
    return { from: p.from, to: p.to, rows: list };
  };

  function pcPill(v, good, ok) { return v == null ? '<span class="muted">-</span>' : pill(v + '%', v >= good ? 'ok' : v >= ok ? 'warn' : 'bad'); }

  O.effScreen = function () {
    if (!O.canEfficiency()) return head('Efficiency', '') + '<div class="card">' + empty('Efficiency is for the owner and people with See efficiency ticked.') + '</div>';
    var kind = O.effPeriod, d = O.effData(kind);
    var t = d.rows.reduce(function (s, r) { s.w += r.atWork; s.j += r.onJobs; s.b += r.billed; s.d += r.doneN; s.st += r.std; s.tk += r.tookOnDone; return s; }, { w: 0, j: 0, b: 0, d: 0, st: 0, tk: 0 });
    var PER = [['today', 'Today'], ['yesterday', 'Yesterday'], ['week', 'This week'], ['lastweek', 'Last week'], ['month', 'This month'], ['lastmonth', 'Last month'], ['custom', 'Pick dates']];
    var tp = pc(t.j, t.w), te = pc(t.b, t.j), ts = pc(t.st, t.tk);
    return head('Efficiency per fitter', 'How productive each fitter is. No pay in it. ' + WS.dateUK(d.from) + (d.to !== d.from ? ' to ' + WS.dateUK(d.to) : ''),
      '<button class="btn alt sm" id="efCsv">Download</button>') +
      '<div class="card tight" style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin-bottom:14px">' +
      PER.map(function (x) { return '<button class="btn ' + (x[0] === kind ? '' : 'alt ') + 'sm" data-efp="' + x[0] + '">' + x[1] + '</button>'; }).join('') +
      (kind === 'custom' ? '<input class="in" type="date" id="efFrom" value="' + esc(d.from) + '" style="width:auto"><input class="in" type="date" id="efTo" value="' + esc(d.to) + '" style="width:auto">' : '') + '</div>' +
      '<div class="grid g4" style="margin-bottom:16px">' +
      stat('Productive', tp == null ? '-' : tp + '%', WS.hrs(t.j) + ' on jobs of ' + WS.hrs(t.w) + ' at work', tp == null ? '' : tp >= 85 ? 'ok' : tp >= 70 ? 'warn' : 'bad') +
      stat('Hours billed', WS.hrs(t.b), 'labour sold on their jobs', 'ok') +
      stat('Efficiency', te == null ? '-' : te + '%', 'hours billed out of hours on jobs', te == null ? '' : te >= 100 ? 'ok' : te >= 85 ? 'warn' : 'bad') +
      stat('Jobs finished', String(t.d), ts == null ? 'no standard times yet' : ts + '% against standard', '') +
      '</div>' +
      '<div class="card"><div class="tablewrap"><table class="tbl" id="efTbl"><thead><tr><th>Fitter</th><th class="num">Jobs finished</th>' +
      '<th class="num hide-sm">At work</th><th class="num">On jobs</th><th class="num">Productive</th>' +
      '<th class="num">Hours billed</th><th class="num">Efficiency</th><th class="num hide-sm">Against standard</th><th class="num hide-sm">Lunch</th><th class="num hide-sm">Waiting parts</th><th class="num hide-sm">Maintenance</th><th class="num hide-sm">Clinic</th></tr></thead><tbody>' +
      (d.rows.length ? d.rows.map(function (r) {
        return '<tr><td class="b">' + esc(r.f.name) + '<div class="muted sm">' + esc(r.f.role || '') + '</div></td>' +
          '<td class="num">' + r.doneN + (r.jobsN > r.doneN ? '<div class="muted sm">' + (r.jobsN - r.doneN) + ' still going</div>' : '') + '</td>' +
          '<td class="num hide-sm">' + (r.atWork ? WS.hrs(r.atWork) : '-') + '</td>' +
          '<td class="num">' + (r.onJobs ? WS.hrs(r.onJobs) : '-') + '</td>' +
          '<td class="num">' + pcPill(r.productive, 85, 70) + '</td>' +
          '<td class="num">' + (r.billed ? WS.hrs(r.billed) : '-') + '</td>' +
          '<td class="num">' + pcPill(r.efficiency, 100, 85) + '</td>' +
          '<td class="num hide-sm">' + (r.vsStd == null ? '<span class="muted">-</span>' : pcPill(r.vsStd, 100, 85) + '<div class="muted sm">' + WS.hrs(r.std) + ' standard, took ' + WS.hrs(r.tookOnDone) + '</div>') + '</td>' +
          '<td class="num hide-sm">' + (r.lunch ? WS.hrs(r.lunch) : '-') + '</td><td class="num hide-sm">' + (r.parts ? WS.hrs(r.parts) : '-') + '</td><td class="num hide-sm">' + (r.maint ? WS.hrs(r.maint) : '-') + '</td><td class="num hide-sm">' + (r.clinic ? WS.hrs(r.clinic) : '-') + '</td></tr>';
      }).join('') : '<tr><td colspan="12">' + empty('No fitters yet.') + '</td></tr>') + '</tbody></table></div>' +
      '<div class="hint" style="margin-top:10px">At work is the gate clock (in to out, less half an hour for lunch on a day over 6 hours), or their job clock ons if those add up to more. ' +
      'Productive is time on jobs out of time at work. Hours billed is the labour sold on their jobs, fixed price items included, in hours at that customer\'s labour rate, taken from the invoice once there is one. ' +
      'Efficiency is sold hours against clocked hours: hours billed out of hours on jobs, so over 100% means they beat the time that was charged. ' +
      '<b data-effsold>A job billed at the book time counts at the book time</b> (finished early and completed to the book time), while on jobs stays the time really clocked. ' +
      'Against standard is the standard or estimated time for the jobs they finished, out of the time they took. Shared jobs are split by clocked time. ' +
      'Lunch, waiting on parts and workshop maintenance and clinic come from the fitter app; lunch is not part of at work, so it never counts as idle. Clinic time is billable: it counts as on jobs and as hours billed.</div></div>';
  };

  O.wireEff = function () {
    if (!O.canEfficiency()) return;
    document.querySelectorAll('[data-efp]').forEach(function (b) { b.onclick = function () { O.effPeriod = b.dataset.efp; O.render(); }; });
    if ($('efFrom')) $('efFrom').onchange = function () { O.effFrom = this.value; O.render(); };
    if ($('efTo')) $('efTo').onchange = function () { O.effTo = this.value; O.render(); };
    $('efCsv').onclick = function () {
      var d = O.effData(O.effPeriod);
      var rows = [['Efficiency per fitter', d.from, d.to], [], ['Fitter', 'Jobs finished', 'At work (hours, decimal)', 'On jobs (hours, decimal)', 'Productive %', 'Hours billed (decimal)', 'Efficiency %', 'Standard hours (decimal)', 'Took on finished jobs (hours, decimal)', 'Against standard %', 'Lunch (hours, decimal)', 'Waiting on parts (hours, decimal)', 'Workshop maintenance (hours, decimal)', 'Clinic (hours, decimal)']];
      d.rows.forEach(function (r) { rows.push([r.f.name, r.doneN, r2(r.atWork), r2(r.onJobs), r.productive == null ? '' : r.productive, r.billed, r.efficiency == null ? '' : r.efficiency, r.std, r.tookOnDone, r.vsStd == null ? '' : r.vsStd, r2(r.lunch), r2(r.parts), r2(r.maint), r2(r.clinic)]); });
      WS.download('efficiency-per-fitter-' + d.from + '-to-' + d.to + '.csv', WS.csv(rows));
    };
  };
})();
