/* Profit per fitter: the same report as the live workshop system, worked out from the sample data in this browser.
   Loaded after money.js and before office3.js (which boots the office). */
(function () {
  var $ = WS.$, esc = WS.esc, O = WS.O;
  var pill = O.pill, stat = O.stat, head = O.head, empty = O.empty;
  function r2(n) { return Math.round((+n || 0) * 100) / 100; }
  function n(k, one, many) { return k + ' ' + (k === 1 ? one : many); }
  function me() { return (WS.me && WS.me()) || {}; }
  if (!WS.can) WS.can = function (p) { var u = me(); return !!(u.owner || (u.perms && u.perms[p])); };

  /* ============================ profit per fitter ============================
     For each fitter, by the day the work was clocked (today, a week, a month or any dates):
       labour billed = their clocked hours on each job at that job's labour rate (fixed price items count here,
                       the customer's discount comes off), from the invoice once there is one, else from the job card
       parts margin  = parts sold on their jobs less the parts at cost, split by clocked hours like the labour
       pay           = their basic pay off the clock (day or hourly rate, as in Fitter pay), overtime and extras
                       added in Fitter pay; where none was added, hours past the overtime threshold at their overtime rate
       profit        = labour billed + parts margin - pay. Overheads (rent, tools) are not in it.
     Shared jobs are split by clocked hours. A fitter with no pay rate shows "Add pay rate", never a made up number.
     Only people with See money see it. */
  O.profitPeriod = O.profitPeriod || 'week';
  function canSee() { return WS.can('money'); }
  function periodDates(kind) {
    var T = WS.day(0), d = WS.parse(T), from = T, to = T;
    if (kind === 'week' || kind === 'lastweek') {
      var dow = (d.getDay() + 6) % 7; from = WS.day(-dow - (kind === 'lastweek' ? 7 : 0)); to = WS.day(-dow - (kind === 'lastweek' ? 7 : 0) + 6);
    } else if (kind === 'month' || kind === 'lastmonth') {
      var m = new Date(d.getFullYear(), d.getMonth() - (kind === 'lastmonth' ? 1 : 0), 1);
      var e = new Date(m.getFullYear(), m.getMonth() + 1, 0);
      from = WS.iso(m); to = WS.iso(e);
    } else if (kind === 'yesterday') { from = to = WS.day(-1); }
    else if (kind === 'custom') { from = O.profitFrom || T; to = O.profitTo || T; if (from > to) { var t0 = from; from = to; to = t0; } }
    return { from: from, to: to };
  }
  function span(c) { var s = new Date(c.start).getTime(), e = c.end ? new Date(c.end).getTime() : Date.now(); return e > s ? (e - s) / 3600000 : 0; }
  function partsCost(list) { return (list || []).reduce(function (s, p) { return s + (+p.cost || 0) * (+p.qty || 0); }, 0); }
  /* what a job brings in, before it is split between the fitters */
  function jobMoney(j) {
    var inv = j.invoiceId && WS.invoice(j.invoiceId), src;
    if (inv) src = { labour: +inv.labour || 0, fixed: +inv.fixedNet || 0, partsNet: +inv.partsNet || 0, discount: +inv.discount || 0, parts: inv.parts || j.parts };
    else { var q = WS.quoteJob(j); src = { labour: q.labour || 0, fixed: q.fixedNet || 0, partsNet: q.partsNet || 0, discount: q.discount || 0, parts: j.parts }; }
    var gross = src.labour + src.fixed + src.partsNet, k = gross > 0 ? (gross - src.discount) / gross : 1;
    return { labour: (src.labour + src.fixed) * k, parts: src.partsNet * k - partsCost(src.parts), invoiced: !!inv };
  }
  function days(from, to) { var out = []; for (var d = from; d <= to && out.length < 400; d = WS.isoAdd(d, 1)) out.push(d); return out; }
  function hasRate(f) { return +f.payRate > 0 || !!f.ownerUnpaid; }   // the owner on the tools counts at no pay cost

  O.profitData = function (kind) {
    var p = periodDates(kind), st = WS.state, set = st.settings, F = set.fitters, D = days(p.from, p.to);
    var rows = {};
    F.forEach(function (f) { rows[f.id] = { f: f, hours: 0, labour: 0, parts: 0, notInv: 0, jobs: {}, over: 0, basic: 0, ot: 0, extras: 0, entered: false, day: {} }; });
    function dayRow(r, d) { return r.day[d] || (r.day[d] = { labour: 0, parts: 0, pay: 0 }); }
    /* the money, by the day each fitter clocked the work */
    st.jobs.forEach(function (j) {
      if (j.clinic) return;   // a clinic invoice's job: its money comes from the clinic days below
      var cl = j.clockOns || [], tot = cl.reduce(function (s, c) { return s + span(c); }, 0), m = null;
      function add(fid, d, share) {
        var r = rows[fid]; if (!r || share <= 0) return;
        m = m || jobMoney(j);
        var lab = m.labour * share, pts = m.parts * share, dr = dayRow(r, d);
        r.labour += lab; r.parts += pts; dr.labour += lab; dr.parts += pts; r.jobs[j.id] = 1;
        if (!m.invoiced) r.notInv += lab + pts;
      }
      if (tot > 0) cl.forEach(function (c) {
        var d = String(c.start).slice(0, 10); if (d < p.from || d > p.to) return;
        var h = span(c); if (rows[c.fitterId]) rows[c.fitterId].hours += h;
        add(c.fitterId, d, h / tot);
      });
      else if ((j.status === 'done' || j.status === 'qc') && j.fitterId && j.date >= p.from && j.date <= p.to) add(j.fitterId, j.date, 1);
    });
    /* clinic time (6 Dec): billable, by the day it was worked: the clinic invoice's lines once raised, else the hours at the
       customer's rate (not invoiced yet) */
    if (WS.clinicByFitterDay) {
      var cd = WS.clinicByFitterDay(p.from, p.to);
      Object.keys(cd).forEach(function (fid) {
        var r = rows[fid]; if (!r) return;
        Object.keys(cd[fid]).forEach(function (d) { var c = cd[fid][d], dr = dayRow(r, d); r.hours += c.worked; r.labour += c.money; dr.labour += c.money; r.notInv += c.notInv; if (c.money > 0) r.jobs['clinic|' + d] = 1; });
      });
    }
    /* the pay: basic off the clock a day at a time, exactly as Fitter pay works it out */
    var many = D.length > 62;
    (many ? [[p.from, p.to]] : D.map(function (d) { return [d, d]; })).forEach(function (rg) {
      var fp = WS.fitterPay(rg[0], rg[1]);
      fp.rows.forEach(function (x) {
        var r = rows[x.fitter.id]; if (!r || !hasRate(x.fitter)) return;
        var otr = +x.fitter.otRate || x.otRateSuggest;
        // weekend, bank holiday worked, holiday and sick are their own lines on Fitter pay (28 Dec): wages here count them too
        var side = (x.weekendPay || 0) + (x.bankPay || 0) + (x.holidayPay || 0) + (x.sickPay || 0);
        r.basic += x.basic + side; r.over += x.over; r.ot += x.over * otr;
        if (!many) dayRow(r, rg[0]).pay += x.basic + side + x.over * otr;
      });
    });
    /* overtime and extras the office added in Fitter pay, for pay periods inside this one, take the place of the worked out overtime */
    var ex = st.payExtras || {};
    Object.keys(ex).forEach(function (key) {
      var pr = key.split('|'); if (pr.length !== 2 || pr[0] < p.from || pr[1] > p.to) return;
      Object.keys(ex[key] || {}).forEach(function (fid) {
        var x = ex[key][fid], r = rows[fid]; if (!x || !r) return;
        if (!r.entered) { r.entered = true; r.ot = 0; }
        if (!x.none) r.extras += (+x.otHours || 0) * (+x.otRate || 0) + (+x.extra || 0);
      });
    });
    var list = F.map(function (f) {
      var r = rows[f.id];
      r.payMissing = !hasRate(f);
      r.labour = r2(r.labour); r.parts = r2(r.parts); r.notInv = r2(r.notInv);
      r.billed = r2(r.labour + r.parts);
      r.pay = r.payMissing ? null : r2(r.basic + r.ot + r.extras);
      r.profit = r.payMissing ? null : r2(r.billed - r.pay);
      r.jobsN = Object.keys(r.jobs).length;
      Object.keys(r.day).forEach(function (d) { var x = r.day[d]; x.profit = r.payMissing ? null : r2(x.labour + x.parts - x.pay); x.billed = r2(x.labour + x.parts); });
      return r;
    }).filter(function (r) { return r.jobsN || r.hours || !r.payMissing || (r.f.role || '') !== 'Driver'; })
      .sort(function (a, b) { return (b.profit == null ? -1e9 : b.profit) - (a.profit == null ? -1e9 : a.profit) || b.billed - a.billed; });
    return { from: p.from, to: p.to, days: many ? [] : D, rows: list };
  };

  function cell(n) { return n == null ? '' : WS.money(n); }
  O.profitScreen = function () {
    if (!canSee()) return head('Profit per fitter', '') + '<div class="card">' + empty('Profit per fitter is only for people with See money ticked.') + '</div>';
    var kind = O.profitPeriod, d = O.profitData(kind);
    var tot = d.rows.reduce(function (s, r) { s.l += r.labour; s.pt += r.parts; s.u += r.notInv; s.h += r.hours; if (!r.payMissing) { s.p += r.pay; s.pr += r.profit; } return s; }, { l: 0, pt: 0, p: 0, pr: 0, h: 0, u: 0 });
    var PER = [['today', 'Today'], ['yesterday', 'Yesterday'], ['week', 'This week'], ['lastweek', 'Last week'], ['month', 'This month'], ['lastmonth', 'Last month'], ['custom', 'Pick dates']];
    var missing = d.rows.filter(function (r) { return r.payMissing; });
    var grid = d.days.length > 1 ? '<div class="card"><div class="ch"><h2>Day by day</h2><div class="sp muted sm">Profit each day' + (missing.length ? ', or billed where there is no pay rate yet' : '') + '</div></div>' +
      '<div class="tablewrap"><table class="tbl pf-days"><thead><tr><th>Fitter</th>' + d.days.map(function (x) {
        var p = WS.parse(x); return '<th class="num">' + p.toLocaleDateString('en-GB', { weekday: 'short' }) + '<div class="muted sm">' + p.getDate() + '</div></th>';
      }).join('') + '</tr></thead><tbody>' + d.rows.map(function (r) {
        return '<tr><td class="b">' + esc(r.f.name.split(' ')[0]) + '</td>' + d.days.map(function (x) {
          var c = r.day[x];
          if (!c || (!c.billed && !c.pay)) return '<td class="num muted">-</td>';
          var v = r.payMissing ? c.billed : c.profit;
          return '<td class="num" style="' + (r.payMissing ? '' : 'color:' + (v >= 0 ? 'var(--ok)' : 'var(--bad)')) + '">' + WS.money0(v) + '</td>';
        }).join('') + '</tr>';
      }).join('') + '</tbody></table></div></div>' : '';
    return head('Profit per fitter', 'What each fitter brought in, less what they cost. ' + WS.dateUK(d.from) + (d.to !== d.from ? ' to ' + WS.dateUK(d.to) : ''),
      '<button class="btn alt sm" id="pfCsv">Download</button>') +
      '<div class="card tight" style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin-bottom:14px">' +
      PER.map(function (x) { return '<button class="btn ' + (x[0] === kind ? '' : 'alt ') + 'sm" data-pfp="' + x[0] + '">' + x[1] + '</button>'; }).join('') +
      (kind === 'custom' ? '<input class="in" type="date" id="pfFrom" value="' + esc(d.from) + '" style="width:auto"><input class="in" type="date" id="pfTo" value="' + esc(d.to) + '" style="width:auto">' : '') + '</div>' +
      '<div class="grid g4" style="margin-bottom:16px">' +
      stat('Labour billed', WS.money0(tot.l), WS.hrs(tot.h) + ' clocked on jobs', 'ok') +
      stat('Parts margin', WS.money0(tot.pt), 'parts sold less cost', tot.pt >= 0 ? 'ok' : 'bad') +
      stat('Fitter pay', WS.money0(tot.p), missing.length ? n(missing.length, 'fitter', 'fitters') + ' with no rate left out' : 'basic, overtime and extras', missing.length ? 'warn' : '') +
      stat('Profit', WS.money0(tot.pr), 'before overheads' + (missing.length ? ', rated fitters only' : ''), tot.pr >= 0 ? 'ok' : 'bad') +
      '</div>' +
      (missing.length ? '<div class="flagbox" style="margin-bottom:12px">No pay rate yet for ' + missing.map(function (r) { return esc(r.f.name); }).join(', ') +
        ', so their pay and profit are left blank. <button type="button" class="lnk" data-pfrate="1">Add pay rate</button></div>' : '') +
      '<div class="card"><div class="tablewrap"><table class="tbl" id="pfTbl"><thead><tr><th>Fitter</th><th class="num">Jobs</th><th class="num">Hours</th>' +
      '<th class="num">Labour billed</th><th class="num">Parts margin</th><th class="num">Pay</th><th class="num">Profit</th><th class="num hide-sm">Not invoiced yet</th></tr></thead><tbody>' +
      (d.rows.length ? d.rows.map(function (r) {
        return '<tr><td class="b">' + esc(r.f.name) + '<div class="muted sm">' + esc(r.f.role || '') + '</div></td><td class="num">' + r.jobsN + '</td>' +
          '<td class="num">' + WS.hrs(r.hours) + (r.over ? '<div class="muted sm">' + WS.hrs(r.over) + ' over</div>' : '') + '</td>' +
          '<td class="num">' + WS.money(r.labour) + '</td><td class="num">' + WS.money(r.parts) + '</td>' +
          '<td class="num">' + (r.f.ownerUnpaid ? '<span class="muted sm">Owner, not paid</span>' : r.payMissing ? '<button type="button" class="btn alt sm" data-pfrate="' + r.f.id + '">Add pay rate</button>' : WS.money(r.pay) + (r.extras ? '<div class="muted sm">incl. ' + WS.money(r.extras) + ' added</div>' : '')) + '</td>' +
          '<td class="num b"' + (r.payMissing ? '' : ' style="color:' + (r.profit >= 0 ? 'var(--ok)' : 'var(--bad)') + '"') + '>' + (r.payMissing ? '<span class="muted">-</span>' : WS.money(r.profit)) + '</td>' +
          '<td class="num hide-sm">' + (r.notInv ? WS.money(r.notInv) : '-') + '</td></tr>';
      }).join('') : '<tr><td colspan="8">' + empty('No fitters yet.') + '</td></tr>') + '</tbody></table></div>' +
      '<div class="hint" style="margin-top:10px">Labour billed is each fitter\'s clocked hours on a job at that job\'s labour rate (fixed price items count here, less any discount), taken from the invoice once there is one. ' +
      'Parts margin is the parts sold on their jobs less the parts at cost. Shared jobs are split by the time each fitter clocked on. ' +
      'Pay is their basic pay off the clock, as in Fitter pay, plus the overtime and extras added there; where none was added, hours past ' + (WS.state.settings.overtimeAfter || 8) + ' a day are costed at their overtime rate. ' +
      'Rent, tools and other overheads are not taken off.</div></div>' + grid;
  };
  O.wireProfit = function () {
    if (!canSee()) return;
    document.querySelectorAll('[data-pfp]').forEach(function (b) { b.onclick = function () { O.profitPeriod = b.dataset.pfp; O.render(); }; });
    if ($('pfFrom')) $('pfFrom').onchange = function () { O.profitFrom = this.value; O.render(); };
    if ($('pfTo')) $('pfTo').onchange = function () { O.profitTo = this.value; O.render(); };
    document.querySelectorAll('[data-pfrate]').forEach(function (b) {
      b.onclick = function () { if (O.payRatesModal) O.payRatesModal(); else { O.setMoneyView('pay'); O.render(); } };
    });
    $('pfCsv').onclick = function () {
      var d = O.profitData(O.profitPeriod);
      var rows = [['Profit per fitter', d.from, d.to], [], ['Fitter', 'Jobs', 'Hours (decimal)', 'Overtime hours (decimal)', 'Labour billed', 'Parts margin', 'Pay', 'Profit', 'Not invoiced yet']];
      d.rows.forEach(function (r) { rows.push([r.f.name, r.jobsN, r2(r.hours), r2(r.over), r.labour, r.parts, r.f.ownerUnpaid ? 'Owner, not paid' : r.payMissing ? 'No pay rate' : r.pay, r.payMissing ? '' : r.profit, r.notInv]); });
      if (d.days.length > 1) {
        rows.push([], ['Day by day', 'Fitter', 'Labour billed', 'Parts margin', 'Pay', 'Profit']);
        d.days.forEach(function (x) { d.rows.forEach(function (r) { var c = r.day[x]; if (c && (c.billed || c.pay)) rows.push([x, r.f.name, r2(c.labour), r2(c.parts), r.payMissing ? 'No pay rate' : r2(c.pay), r.payMissing ? '' : c.profit]); }); });
      }
      WS.download('profit-per-fitter-' + d.from + '-to-' + d.to + '.csv', WS.csv(rows));
    };
  };
})();
