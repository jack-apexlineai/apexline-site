/* Shared state, theme, toasts and formatting for the workshop demo.
   Everything lives in this browser. Nothing is sent anywhere. */

var WS = window.WS || {};
WS.KEY = 'wsDemo:state';
WS.SEED_V = 42;

/* ---------- state ---------- */
WS.state = null;
WS._subs = [];
WS._rev = 0;

WS.load = function () {
  var raw = null;
  try { raw = localStorage.getItem(WS.KEY); } catch (e) { }
  if (raw) {
    try {
      var s = JSON.parse(raw);
      // reseed when the demo data shape changes, or when the seed is from another day
      if (s && s.v === WS.SEED_V && s.seedDay === WS.day(0)) {
        WS.state = s; WS._rev = s.rev || 0;
        if (WS.ensureUsers(s)) WS.persist();
        return WS.state;
      }
    } catch (e) { }
  }
  return WS.reset(true);
};

WS.reset = function (quiet) {
  var s = WS.seed();
  s.v = WS.SEED_V;
  s.seedDay = WS.day(0);
  s.rev = (WS._rev || 0) + 1;
  WS.ensureUsers(s);
  WS.state = s;
  WS._rev = s.rev;
  WS.persist();
  if (!quiet) WS.toast('Demo reset to the sample data.', 'ok');
  return s;
};

WS.persist = function () {
  try { localStorage.setItem(WS.KEY, JSON.stringify(WS.state)); } catch (e) {
    WS.toast('This browser is out of storage space. Try Reset demo.', 'bad');
  }
};

/* call after any change: bumps the revision so the other app picks it up */
WS.save = function () {
  WS.ensureUsers(WS.state);
  WS.state.rev = (WS.state.rev || 0) + 1;
  WS._rev = WS.state.rev;
  WS.persist();
  WS._subs.forEach(function (fn) { try { fn(); } catch (e) { console.error(e); } });
};

WS.onChange = function (fn) { WS._subs.push(fn); };

/* another tab (the fitter phone, say) changed something */
WS._pull = function () {
  var raw = null;
  try { raw = localStorage.getItem(WS.KEY); } catch (e) { return; }
  if (!raw) return;
  var s;
  try { s = JSON.parse(raw); } catch (e) { return; }
  if (!s || s.rev === WS._rev) return;
  WS.state = s;
  WS._rev = s.rev;
  WS._subs.forEach(function (fn) { try { fn(); } catch (e) { console.error(e); } });
};

WS.watch = function () {
  window.addEventListener('storage', function (e) { if (e.key === WS.KEY) WS._pull(); });
  setInterval(WS._pull, 2500);
};

/* ---------- lookups ---------- */
function find(list, id) { for (var i = 0; i < (list || []).length; i++) if (list[i].id === id) return list[i]; return null; }
WS.vehicle = function (id) { return find(WS.state.vehicles, id); };
WS.operator = function (id) { return find(WS.state.operators, id); };
WS.supplier = function (id) { return find(WS.state.suppliers, id); };
WS.fitter = function (id) { return find(WS.state.settings.fitters, id); };
WS.driver = function (id) { return find(WS.state.drivers, id); };
WS.job = function (id) { return find(WS.state.jobs, id); };
WS.invoice = function (id) { return find(WS.state.invoices, id); };
WS.quote = function (id) { return find(WS.state.quotes, id); };
WS.approval = function (id) { return find(WS.state.approvals, id); };
/* extra work raised on the iPad is tied to its authorisation (w.aprId, 11 Dec): the customer's answer, from the approval itself */
WS.workApr = function (w) { return w && w.aprId && WS.state && WS.state.approvals ? WS.approval(w.aprId) || null : null; };
WS.workDeclined = function (w) { var a = WS.workApr(w); return !!a && a.status === 'Declined'; };
WS.check = function (id) { return find(WS.state.checks, id); };
WS.stockItem = function (id) { return find(WS.state.stock, id); };
WS.stockByName = function (nm) { return WS.state.stock.filter(function (s) { return s.name === nm; })[0] || null; };
WS.jobsOn = function (day) { return WS.state.jobs.filter(function (j) { return j.date === day; }); };
/* Sold / no longer ours (18 Dec, the office: "it's been sold, we don't look after that anymore ... take this whole vehicle off
   this system"): v.sold = { at, by, date, note }. Never deleted: its jobs, sheets and invoices stay for the records. It comes
   off every working list (vehicles, due dates, reminders, the calendar, the iPads, the customer's portal) and shows under
   Vehicles, Sold / removed, with Put it back (sold.js). */
WS.isSold = function (v) { return !!(v && v.sold && v.sold.at); };
WS.liveVehicles = function () { return (WS.state.vehicles || []).filter(function (v) { return v && !WS.isSold(v); }); };
WS.vehiclesOf = function (opId, withSold) { return WS.state.vehicles.filter(function (v) { return v.operatorId === opId && (withSold || !WS.isSold(v)); }); };

WS.STATUS = {
  booked: { label: 'Booked in', cls: '' },
  in_bay: { label: 'In bay', cls: 'go' },
  in_progress: { label: 'In progress', cls: 'go' },
  waiting_parts: { label: 'Waiting on parts', cls: 'warn' },
  waiting_auth: { label: 'Waiting on authorisation', cls: 'warn' },
  qc: { label: 'QC', cls: 'warn' },
  done: { label: 'Done', cls: 'ok' }
};
WS.statusLabel = function (s) { return (WS.STATUS[s] || { label: s }).label; };
WS.statusCls = function (s) { return (WS.STATUS[s] || { cls: '' }).cls; };
WS.OPEN_STATUSES = ['booked', 'in_bay', 'in_progress', 'waiting_parts', 'waiting_auth', 'qc'];

/* a job nobody has touched yet, so it is safe to move off a fitter's day */
WS.notStarted = function (j) {
  return !(j.clockOns || []).length && (j.status === 'booked' || j.status === 'in_bay');
};

/* ---------- time and money ---------- */
/* the time clocked while a fitter was on one defect of a job (a clock on stretch carries the defect's task id) */
WS.taskHours = function (job, taskId) {
  var t = 0, now = Date.now();
  (job && job.clockOns || []).forEach(function (c) {
    if (!taskId || c.task !== taskId) return;
    var s = new Date(c.start).getTime(), e = c.end ? new Date(c.end).getTime() : now;
    if (e > s) t += (e - s) / 3600000;
  });
  return t;
};
/* a job's hours: the time really clocked. Every screen a technician or pay looks at uses this (6 Dec review). */
WS.hoursTaken = function (job, upToNow) {
  var t = 0, now = Date.now();
  (job && job.clockOns || []).forEach(function (c) {
    var s = new Date(c.start).getTime();
    var e = c.end ? new Date(c.end).getTime() : (upToNow === false ? s : now);
    if (e > s) t += (e - s) / 3600000;
  });
  return t;
};
WS.hoursOn = function (job, upToNow) { return WS.hoursTaken(job, upToNow); };
/* finished early (a workshop asked: "Done in 15 minutes, book time is 1 hour. Complete the hour?"). The answer is kept on
   the job (j.finishEarly = { ans: 'yes' or 'no', book, taken, by, at }), never as a frozen figure on a clock. Billing only
   (the quote, Pass QC, the invoice, the job card's billed line) uses WS.hoursBilled: with a yes it is the book time or the
   time really on the job, whichever is more, worked out each time it is billed, so later rectification or another
   technician's minutes are billed once and a clock mended longer counts. Pay, Timesheets, My hours, the day screen, the
   sign-off and efficiency use the real time. */
WS.feBook = function (job) { var fe = job && job.finishEarly; return +(job && job.estHours) > 0 ? +job.estHours : fe && +fe.book > 0 ? +fe.book : 0; };
/* Amend the time counted on a job (18 Dec: a 5 hour book time job done in 3, the office amends it to 5 and the job card and
   the technician's time card say 5).
   j.timeAdj = { fitterId: { h, was, by, at, why } }: the hours counted for that technician on the job, set in the office
   (timeadj.js). His clocks stay exactly as clocked, so his day, idle time, Live view and pay (clock on to clock off) never
   count the same hours twice when he started his next job after 3. The bill (WS.hoursBilled: the job card, Pass QC, the
   invoice), his Sold on Timesheets, efficiency and profit per technician use the counted hours. Only the office writes
   timeAdj; the iPad never sends it, so an iPad syncing late never undoes it. An amendment for a technician with no clock on
   the job any more counts for nothing. */
WS.clockedBy = function (job, fid, upToNow) {
  var t = 0, now = Date.now();
  (job && job.clockOns || []).forEach(function (c) {
    if (!c || c.fitterId !== fid || !c.start) return;
    var s = new Date(c.start).getTime(), e = c.end ? new Date(c.end).getTime() : (upToNow === false ? s : now);
    if (e > s) t += (e - s) / 3600000;
  });
  return t;
};
WS.timeAdjOf = function (job, fid) {
  var a = job && job.timeAdj && job.timeAdj[fid];
  if (!a || !(+a.h > 0)) return null;
  return (job.clockOns || []).some(function (c) { return c && c.fitterId === fid && c.start; }) ? a : null;
};
WS.hasTimeAdj = function (job) { return !!(job && job.timeAdj && Object.keys(job.timeAdj).some(function (f) { return WS.timeAdjOf(job, f); })); };
WS.hoursCounted = function (job, upToNow) {
  var t = WS.hoursTaken(job, upToNow);
  if (!WS.hasTimeAdj(job)) return t;
  Object.keys(job.timeAdj).forEach(function (fid) { var a = WS.timeAdjOf(job, fid); if (a) t += +a.h - WS.clockedBy(job, fid, upToNow); });
  return Math.max(0, t);
};
/* a clock's share of what is counted for its technician on the job: 1 unless the office amended his time */
WS.creditScale = function (job, fid) {
  var a = WS.timeAdjOf(job, fid); if (!a) return 1;
  var c = WS.clockedBy(job, fid, false); return c > 0 ? +a.h / c : 1;
};
/* Pay amended on a job (19 Dec: the owner and the office can amend a technician's pay to anything). One record per job
   and technician in payAdj, its own collection of pay data: only the owner and people with See money or pay can read or
   change it (and on a live system the database says the same), so a fitter, the Workshop Hub and the portal never
   get it. { id, jobId, fitterId, h (hours paid for that job), was (clocked then), by, at, why, off, log }. Off by default:
   with no record, or one put back (off), pay is as clocked. The clocks are never changed. Fitter pay adds the difference (the
   hours paid less the hours clocked on that job) as its own line at the basic hourly rate, spread over the days the job was
   clocked (fitterpay.js); profit per technician and the pay spreadsheet follow. Time at work, on jobs and efficiency stay as
   clocked. */
WS.payAdjId = function (jobId, fid) { return String(jobId) + '__' + String(fid); };
WS.payAdjRec = function (jobId, fid) { var id = WS.payAdjId(jobId, fid); return ((WS.state && WS.state.payAdj) || []).filter(function (x) { return x && x.id === id; })[0] || null; };
WS.payAdjOf = function (job, fid) {
  var r = job && WS.payAdjRec(job.id, fid);
  if (!r || r.off || r.h === '' || r.h == null || !(+r.h >= 0)) return null;
  return (job.clockOns || []).some(function (c) { return c && c.fitterId === fid && c.start && c.end; }) ? r : null;
};
/* the paid difference for one technician, by day, in the dates: { byDay: { date: hours }, total, jobs: [{ job, delta, h, clocked }] } */
WS.payAdjDays = function (fid, from, to) {
  var out = { byDay: {}, total: 0, jobs: [] };
  ((WS.state && WS.state.payAdj) || []).forEach(function (r) {
    if (!r || r.fitterId !== fid || r.off) return;
    var j = WS.job && WS.job(r.jobId); if (!j || !WS.payAdjOf(j, fid)) return;
    var per = {}, tot = 0;
    (j.clockOns || []).forEach(function (c) {
      if (!c || c.fitterId !== fid || !c.start || !c.end) return;
      if (WS.clockNoPay && WS.clockNoPay(j, c)) return;   // taken off pay by the office (already in another day)
      var h = (new Date(c.end).getTime() - new Date(c.start).getTime()) / 3600000; if (!(h > 0)) return;
      var d = String(c.start).slice(0, 10); per[d] = (per[d] || 0) + h; tot += h;
    });
    if (!(tot > 0)) return;
    var delta = +r.h - tot, inR = 0;
    Object.keys(per).forEach(function (d) { if (d >= from && d <= to) { var x = delta * per[d] / tot; out.byDay[d] = (out.byDay[d] || 0) + x; inR += x; } });
    if (Math.abs(inR) >= 0.0001) { out.jobs.push({ job: j, delta: inR, h: +r.h, clocked: tot }); out.total += inR; }
  });
  out.total = Math.round(out.total * 100) / 100;
  return out;
};
WS.hoursBilled = function (job, upToNow) {
  var t = WS.hoursCounted(job, upToNow), fe = job && job.finishEarly;   // the time counted (an office amendment), else as clocked
  return fe && fe.ans === 'yes' ? Math.max(t, WS.feBook(job)) : t;
};
/* One way to show a length of time on screen: hours and minutes, "1h 30m", "1h 36m", "6m", "2h".
   Decimal hours only where money is worked out or in exports, labelled "hours (decimal)". */
WS.dur = function (hours) {
  var m = Math.max(0, Math.round((+hours || 0) * 60));
  var h = Math.floor(m / 60), r = m % 60;
  if (!h) return r + 'm';
  return r ? h + 'h ' + r + 'm' : h + 'h';
};
WS.hhmm = WS.dur;
WS.hrs = WS.dur;
/* decimal hours, for money lines and exports only */
WS.hrsDec = function (hours) { return String(Math.round((+hours || 0) * 100) / 100); };
WS.hms = function (ms) {
  var s = Math.max(0, Math.floor(ms / 1000));
  return String(Math.floor(s / 3600)).padStart(2, '0') + ':' + String(Math.floor(s / 60) % 60).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0');
};
WS.money = function (n) {
  var v = Math.round((n || 0) * 100) / 100;
  return (v < 0 ? '-£' : '£') + Math.abs(v).toLocaleString('en-GB', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
};
/* ---------- money to the penny, the way Xero works it (10 Dec 2026) ----------
   Xero works each invoice line as Quantity x UnitAmount to 2 places, the VAT on each line to 2 places, then adds the lines
   up ("Rounding in Xero", developer.xero.com). A half penny goes up, away from nought (Xero's own example: 2.165 is 2.17).
   Worked in whole numbers, not floating point: 0.58 hours x 97.75 is 56.695, which floating point holds as 56.69499999 and
   rounds to 56.69; Xero makes it 56.70. The xero function (logic.ts lineAmt, invLines) is the same rule, line for line,
   and Workshop/tests/xero-lines checks the two agree. */
WS.lineAmt = function (q, u) {
  q = +q || 0; u = +u || 0;
  var a = Math.round(Math.abs(q) * 1e4), b = Math.round(Math.abs(u) * 1e4), n = a * b;   // q x u x 10^8, a whole number
  var f = Math.floor(n / 1e6), rem = n - f * 1e6, p = f + (rem * 2 >= 1e6 ? 1 : 0);   // whole pennies, a half penny up
  return ((q < 0) !== (u < 0) && p ? -p : p) / 100;
};
WS.lineVat = function (amount, vatPct) { return WS.lineAmt(amount, (+vatPct || 0) / 100); };
/* every line an invoice (or a job's figures) goes to Xero with, in Xero's order: labour as hours x the hourly rate (never one
   line for the lot), price list, contract discount, parts. Each { desc (Xero's words), name, qty, unit, amount, kind,
   code (price list), partNo, hours }. The screen, the printout, the CSV and Xero all come from this. */
WS.invLines = function (inv) {
  var out = [], h2 = function (n) { return WS.lineAmt(n, 1); }, q4 = function (n) { return Math.round((+n || 0) * 1e4) / 1e4; };
  function push(l) { l.amount = WS.lineAmt(l.qty, l.unit); out.push(l); }
  var rate = h2(inv.rate), LD = String(inv.labourDesc || '').replace(/\s+/g, ' ').trim().slice(0, 3000) || 'Workshop labour';
  function lab(name, q, u, x) { if (q > 0 && u > 0 && WS.lineAmt(q, u)) push(Object.assign({ desc: name + ', ' + q + ' hours', name: name, qty: q, unit: u, hours: q, kind: 'labour' }, x || {})); }
  function per(amt, q) { return q > 0 && +amt > 0 ? h2(+amt / q) : 0; }   // no rate kept on it (old records): the amount over the hours, as logic.ts
  if ((inv.labourLines || []).length) inv.labourLines.forEach(function (l) { var q = h2(l.hours); lab(String(l.desc || 'Labour'), q, h2(+l.rate || rate) || per(l.amount, q), { ooh: !!l.ooh }); });
  else if (+inv.labour) {
    var H = h2(inv.hours), outH = h2(inv.outHours), up = h2(h2(inv.outRate) - rate);
    lab(LD, H, rate || per(inv.labour, H), { main: true });
    if (outH > 0 && up > 0) lab('Out of hours, ' + WS.money(inv.outRate) + ' an hour instead of ' + WS.money(rate) + ' (the difference)', outH, up, { ooh: true });
  }
  (inv.priceLines || []).forEach(function (l) { push({ desc: String(l.name), name: String(l.name), qty: q4(+l.qty || 1), unit: h2(+l.price || 0), kind: 'price', code: l.xeroCode || '', priceId: l.priceId || '' }); });
  if (+inv.discount) push({ desc: 'Contract discount', name: 'Contract discount', qty: 1, unit: -h2(inv.discount), kind: 'discount' });
  var mk = WS.rateFor ? +(WS.rateFor(inv.operatorId) || {}).markup || 0 : 0;
  (inv.parts || []).forEach(function (p) {
    push({ desc: 'Parts: ' + p.name + (p.partNo ? ' ' + p.partNo : ''), name: String(p.name), partNo: p.partNo || '', qty: q4(+p.qty || 1),
      unit: h2(p.sell != null && p.sell !== '' ? +p.sell : (+p.cost || 0) * (1 + mk / 100)), kind: 'parts' });
  });
  return out;
};
/* net, VAT and total exactly as Xero makes them from those lines (VAT per line, then added up) */
WS.invTotals = function (lines, vatPct) {
  var v = vatPct != null ? vatPct : +((WS.state && WS.state.settings) || {}).vat || 0;
  var pn = 0, pv = 0;
  (lines || []).forEach(function (l) { pn += Math.round(l.amount * 100); pv += Math.round(WS.lineVat(l.amount, v) * 100); });
  return { net: pn / 100, vat: pv / 100, total: (pn + pv) / 100 };
};
/* a job's figures with the VAT and total the Xero way, from the very lines its invoice will carry (O.createInvoice) */
WS.quoteVat = function (job, q) {
  if (!q) return q;
  var shape = { operatorId: job && job.operatorId, rate: q.rate, hours: q.hours, labour: q.labour, outHours: q.outHours, outRate: q.outRate, discount: q.discount,
    labourLines: q.billed ? q.labourLines : null, labourDesc: 'Workshop labour',
    priceLines: q.billed ? q.priceLines : [], parts: q.billed ? q.parts : ((job && job.parts) || []).concat(q.workParts || []) };
  var t = WS.invTotals(WS.invLines(shape));
  if (Math.round(t.net * 100) !== Math.round((+q.net || 0) * 100)) return q;   // never here (the lines are the figures); if so, as it was
  return Object.assign({}, q, { vat: t.vat, total: t.total });
};
WS.money0 = function (n) {
  var v = Math.round(n || 0);
  return (v < 0 ? '-£' : '£') + Math.abs(v).toLocaleString('en-GB');
};
WS.dateUK = function (d) {
  if (!d) return '';
  var x = WS.parse(d);
  return String(x.getDate()).padStart(2, '0') + ' ' + ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][x.getMonth()] + ' ' + x.getFullYear();
};
WS.dateShort = function (d) {
  if (!d) return '';
  var x = WS.parse(d);
  return String(x.getDate()).padStart(2, '0') + ' ' + ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][x.getMonth()];
};
WS.timeUK = function (t) {
  if (!t) return '';
  var x = new Date(t);
  return String(x.getHours()).padStart(2, '0') + ':' + String(x.getMinutes()).padStart(2, '0');
};
WS.whenUK = function (t) { return t ? WS.dateShort(t.slice(0, 10)) + ' ' + WS.timeUK(t) : ''; };
WS.clockHM = function (h) {
  var m = Math.round(h * 60);
  return String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0');
};
WS.dayName = function (d) {
  var x = WS.parse(d), n = WS.daysBetween(WS.day(0), d);
  if (n === 0) return 'Today';
  if (n === 1) return 'Tomorrow';
  if (n === -1) return 'Yesterday';
  return ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'][x.getDay()] + ' ' + WS.dateShort(d);
};
/* "Tuesday 17 Nov 2026" */
WS.dayLong = function (d) {
  return ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'][WS.parse(d).getDay()] + ' ' + WS.dateUK(d).replace(/^0/, '');
};
WS.dow3 = function (d) { return ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][WS.parse(d).getDay()]; };
WS.nowStamp = function () { return WS.stampOf(new Date()); };
WS.nowHours = function () { var d = new Date(); return d.getHours() + d.getMinutes() / 60; };

/* ---------- the day planner ---------- */
WS.stdTime = function (type) {
  var s = WS.state.settings.standardTimes || {};
  return s[type] != null ? s[type] : 1.5;
};

/* every job planned to a fitter on a day, in running order, with a planned clock */
/* a job from another day a technician is on now: his clock is running on it, or it is his and in progress.
   It joins today, marked, whatever day it was booked for. */
WS.isoAdd = function (iso, days) { var d = WS.parse(iso); d.setDate(d.getDate() + days); return WS.iso(d); };   // also in booking.js (the same)
WS.carriedTo = function (j, fitterId, day) {
  if (!j || !day || j.date === day || day !== WS.day(0)) return false;
  /* one card per job: under whoever is clocked on to it (the owner first, if he is), else under the owner while in progress */
  var on = (j.clockOns || []).filter(function (c) { return !c.end; }).map(function (c) { return c.fitterId; });
  if (on.length) return (on.indexOf(j.fitterId) >= 0 ? j.fitterId : on[0]) === fitterId;
  if (j.fitterId !== fitterId || j.status !== 'in_progress') return false;
  if (j.date && j.date > day) return false;   // booked for a later day: it stays there (only a running clock brings it on)
  /* not every old job left In progress lands on today: only one booked or clocked in the last 14 days */
  var last = j.date || '';
  (j.clockOns || []).forEach(function (c) { var d = String(c.end || c.start || '').slice(0, 10); if (d > last) last = d; });
  return last >= WS.isoAdd(day, -14);
};
/* is this job on today's screens only because it is carried over? */
WS.carriedNow = function (j) {
  var T = WS.day(0);
  return !!(j && j.date && j.date !== T && (WS.state.settings.fitters || []).some(function (f) { return WS.carriedTo(j, f.id, T); }));
};
/* a carried-over job the office gives to someone else or takes off (planner, board, job page, clear the day) becomes today's
   job, so it stays on today's screens instead of going back to the day it was first booked. Its end date moves with it. */
WS.toToday = function (j, by) {
  var T = WS.day(0); if (!j || !j.date || j.date === T) return false;
  var was = j.date, n = WS.daysBetween(was, T);
  if (j.dateTo) { j.dateTo = WS.isoAdd(j.dateTo, n); if (j.dateTo < T) j.dateTo = T; }
  j.date = T;
  if (WS.audit) WS.audit(j, by || 'Office', 'Moved from ' + WS.dow3(was) + ' ' + String(WS.dateShort(was)).replace(/^0/, '') + ' to today');
  return true;
};
WS.carriedChip = function (j, day) {
  if (!j || !j.date || !day || j.date === day) return '';
  var w = WS.dow3(j.date) + ' ' + String(WS.dateShort(j.date)).replace(/^0/, '');
  return '<span class="chip warn" data-carried="' + j.date + '" style="font-weight:800;white-space:normal;max-width:100%">' + (j.date < day ? 'Carried over from ' + w : 'Booked for ' + w + ', started early') + '</span>';
};
WS.dayPlan = function (fitterId, day) {
  var list = WS.state.jobs.filter(function (j) {
    return (j.date === day && j.fitterId === fitterId) || WS.carriedTo(j, fitterId, day);
  }).sort(function (a, b) {
    var ca = a.date !== day ? 0 : 1, cb = b.date !== day ? 0 : 1;   // what he is on from another day comes first
    if (ca !== cb) return ca - cb;
    if ((a.order || 0) !== (b.order || 0)) return (a.order || 0) - (b.order || 0);
    return a.no.localeCompare(b.no);
  });
  var start = WS.state.settings.dayStart || 7.5;
  var t = start;
  list.forEach(function (j) {
    j._planStart = t;
    t += (j.estHours || WS.stdTime(j.type));
    // half an hour off at midday, taken once the clock passes 12:30
    if (j._planStart < 12.5 && t > 12.5) t += 0.5;
    j._planEnd = t;
  });
  return list;
};

WS.plannedHours = function (fitterId, day) {
  return WS.state.jobs.filter(function (j) { return j.date === day && j.fitterId === fitterId; })
    .reduce(function (s, j) { return s + (j.estHours || WS.stdTime(j.type)); }, 0);
};

WS.unplanned = function (day) {
  return WS.state.jobs.filter(function (j) { return j.date === day && !j.fitterId && j.status !== 'done'; });
};

/* how a job is running against its estimate */
WS.jobProgress = function (j) {
  var est = j.estHours || WS.stdTime(j.type);
  var actual = WS.hoursOn(j);
  var running = (j.clockOns || []).some(function (c) { return !c.end; });
  var pct = est > 0 ? Math.min(140, Math.round(actual / est * 100)) : 0;
  var state;
  if (j.status === 'done' || j.status === 'qc') state = actual > est * 1.1 ? 'over' : 'ok';
  else if (!actual) state = 'none';
  else if (actual > est) state = 'over';
  else if (actual > est * 0.85) state = 'close';
  else state = 'ok';
  return { est: est, actual: actual, pct: pct, running: running, state: state, over: Math.max(0, actual - est) };
};
WS.progressCls = function (st) {
  return st === 'over' ? 'bad' : st === 'close' ? 'warn' : st === 'ok' ? 'ok' : '';
};

/* ---------- how each fitter actually performs ----------
   Worked out from finished jobs: what the standard time said against what was
   really clocked. No guessing, just the shop's own history. */
WS.MIN_SAMPLES = 3;

WS.fitterStats = function () {
  var byFitter = {}, shop = {};
  WS.state.jobs.forEach(function (j) {
    if (j.status !== 'done' || !j.fitterId || !j.estHours) return;
    var act = WS.hoursTaken(j);   // really clocked
    if (act <= 0) return;
    byFitter[j.fitterId] = byFitter[j.fitterId] || {};
    var f = byFitter[j.fitterId][j.type] = byFitter[j.fitterId][j.type] || { n: 0, act: 0, std: 0 };
    f.n++; f.act += act; f.std += j.estHours;
    var sh = shop[j.type] = shop[j.type] || { n: 0, act: 0, std: 0 };
    sh.n++; sh.act += act; sh.std += j.estHours;
  });
  function finish(o) {
    Object.keys(o).forEach(function (k) {
      var s = o[k];
      s.ratio = s.std ? s.act / s.std : 1;
      s.avg = s.n ? s.act / s.n : 0;
    });
  }
  Object.keys(byFitter).forEach(function (id) { finish(byFitter[id]); });
  finish(shop);
  return { byFitter: byFitter, shop: shop };
};

/* a fitter's record on one job type, with enough detail to explain itself */
WS.record = function (fitterId, type, stats) {
  stats = stats || WS.fitterStats();
  var mine = (stats.byFitter[fitterId] || {})[type];
  var shop = stats.shop[type];
  var known = !!(mine && mine.n >= WS.MIN_SAMPLES);
  var ratio = known ? mine.ratio : (shop ? shop.ratio : 1);
  var vsShop = known && shop && shop.ratio ? Math.round((shop.ratio - mine.ratio) / shop.ratio * 100) : 0;
  return {
    known: known, n: mine ? mine.n : 0, ratio: ratio, avg: mine ? mine.avg : 0,
    vsShop: vsShop, shopRatio: shop ? shop.ratio : 1
  };
};

/* ---------- rate cards ---------- */
WS.rateFor = function (operatorId) {
  var S = WS.state.settings, o = WS.operator(operatorId) || {};
  return {
    rate: o.labourRate != null ? o.labourRate : S.labourRate,
    markup: o.markup != null ? o.markup : S.markup,
    discount: o.discount || 0,
    terms: o.terms != null && o.terms !== '' ? +o.terms : 30
  };
};

/* ---------- compliance ---------- */
WS.DUE_KINDS = [
  { key: 'nextPmi', label: 'PMI' },
  { key: 'annualTest', label: 'Annual test' },
  { key: 'brakeTest', label: 'Laden brake test' },
  { key: 'tacho', label: 'Tacho calibration' },
  { key: 'loler', label: 'LOLER' },
  { key: 'serviceDue', label: 'Service' }   // a job on repeat, like an engine service once a year (18 Dec, vehedit.js)
];
WS.dueState = function (dateStr) {
  if (!dateStr) return null;
  var n = WS.daysBetween(WS.day(0), dateStr);
  if (n < 0) return { days: n, cls: 'bad', label: Math.abs(n) + ' days overdue', short: Math.abs(n) + 'd over' };
  if (n <= 14) return { days: n, cls: 'warn', label: n === 0 ? 'Due today' : 'Due in ' + n + ' days', short: n === 0 ? 'today' : n + 'd' };
  return { days: n, cls: '', label: 'Due in ' + n + ' days', short: n + 'd' };
};
/* No longer a customer: o.oldCustomer = { at, by }. Their vehicles, jobs, invoices
   and history are all kept; they are left out of the booking pickers, the Customers list (unless Show old customers is on),
   reminders, the calendar's due items and the Compliance planner. Back as a customer undoes it. */
WS.isOldOp = function (o) { o = typeof o === 'string' ? WS.operator(o) : o; return !!(o && o.oldCustomer); };
WS.isOldVeh = function (v) { return !!(v && (WS.isSold(v) || (v.operatorId && WS.isOldOp(v.operatorId)))); };   // sold counts the same: nothing due to chase
WS.pickOps = function (keep) { return (WS.state.operators || []).filter(function (o) { return !o.oldCustomer || (keep && o.id === keep); }); };
WS.dueItems = function (withinDays) {
  var out = [];
  WS.state.vehicles.forEach(function (v) {
    if (WS.isOldVeh(v)) return;   // no longer a customer: nothing due to chase
    WS.DUE_KINDS.forEach(function (k) {
      var d = v[k.key];
      if (!d) return;
      var st = WS.dueState(d);
      if (withinDays != null && st.days > withinDays) return;
      out.push({ vehicle: v, kind: k.label, key: k.key, date: d, st: st });
    });
  });
  out.sort(function (a, b) { return a.st.days - b.st.days; });
  return out;
};

/* ---------- Earned Recognition style KPIs ---------- */
WS.erStats = function () {
  var S = WS.state, T = WS.day(0);
  var pmis = S.jobs.filter(function (j) { return j.type === 'PMI' && j.status === 'done' && WS.daysBetween(j.date, T) <= 90; });
  // a vehicle whose safety inspection has run past its due date was not done on time
  var withPmi = S.vehicles.filter(function (v) { return !!v.nextPmi && !WS.isSold(v); });
  var late = withPmi.filter(function (v) { return WS.daysBetween(T, v.nextPmi) < 0; }).length;
  var pmiOnTime = withPmi.length ? Math.round((withPmi.length - late) / withPmi.length * 100) : 100;
  var defects = pmis.reduce(function (s, j) { return s + (j.defects || []).length; }, 0);
  var perPmi = pmis.length ? Math.round(defects / pmis.length * 100) / 100 : 0;
  var mots = S.jobs.filter(function (j) { return (j.type === 'MOT prep' || j.type === 'MOT') && j.status === 'done'; });
  var motFirst = mots.length ? 100 - Math.min(20, mots.length * 2) : 100;
  var drivers = S.drivers.length;
  var todayChecks = S.checks.filter(function (c) { return c.date === T; }).length;
  var checkRate = drivers ? Math.round(todayChecks / drivers * 100) : 0;
  var overdue = WS.dueItems(-1).length;
  return {
    pmiOnTime: pmiOnTime, defectsPerPmi: perPmi, motFirstTime: motFirst,
    driverChecks: checkRate, overdue: overdue, pmiCount: pmis.length,
    checksToday: todayChecks, driverCount: drivers
  };
};

/* ---------- audit ---------- */
WS.audit = function (job, who, what) {
  job.audit = job.audit || [];
  job.audit.push({ at: WS.nowStamp(), who: who, what: what });
  // a part just taken off the shelf for this job: its stock history line says which job (WS.stockMove)
  var o = WS._mvOpen, m = o && o.s && o.s[o.id];
  if (m && job && !m.ji) { m.j = job.no || ''; m.ji = job.id; if (who && (!m.by || m.by === 'Office')) m.by = who; WS._mvOpen = null; }
};

/* ---------- team and permissions ----------
   Everyone who can sign in. Fitters are linked to their fitter record, whose PIN the
   fitter app checks. The office signs in as one of the office users (startup.js);
   until then WS.ME is the owner, a.morgan. */
WS.ROLES = ['Director', 'Office', 'Accounts', 'Fitter', 'Driver', 'Screen', 'Workshop Hub'];   // Workshop Hub: the planner and board for the team, no money (hub.js)
WS.PERMS = [
  ['money', 'See money and invoices'], ['xero', 'Send to Xero'], ['quotes', 'Approve quotes'],
  ['prices', 'Edit prices and labour rates'], ['bookin', 'Book in jobs'], ['efficiency', 'See efficiency'],
  ['users', 'Manage users'], ['fitterOnly', 'Fitter app only'], ['driverOnly', 'Driver app only'], ['screenOnly', 'Live view screen only'], ['hubOnly', 'Workshop Hub only (planner, board, calendar; no money)']
];
WS.rolePerms = function (role) {
  var on = {
    Director: ['money', 'xero', 'quotes', 'prices', 'bookin', 'efficiency', 'users'],
    Office: ['quotes', 'bookin'],
    Accounts: ['money', 'xero'],
    Fitter: ['fitterOnly'],
    Driver: ['driverOnly'],
    Screen: ['screenOnly'],
    'Workshop Hub': ['hubOnly']
  }[role] || [];
  var o = {};
  WS.PERMS.forEach(function (p) { o[p[0]] = on.indexOf(p[0]) >= 0; });
  return o;
};
WS.username = function (first, last, users, skipId) {
  var base = (String(first || '').trim().charAt(0) + '.' + String(last || '').trim()).toLowerCase().replace(/[^a-z0-9.]/g, '');
  if (base === '.') return '';
  var u = base, n = 2;
  while ((users || []).some(function (x) { return x.username === u && x.id !== skipId && x.status !== 'removed'; })) u = base + n++;
  return u;
};
WS.ME = 'a.morgan';
WS.ensureUsers = function (s) {
  if (!s || !s.settings) return false;
  var changed = false, seedAt = WS.at ? WS.at(WS.day(-21), 9, 0) : '';
  if (!s.users) {
    changed = true;
    s.users = [
      { id: 'u1', first: 'Alex', last: 'Morgan', username: 'a.morgan', role: 'Director', title: 'Owner', owner: true, signIn: 'pin', pin: '1234', status: 'active', perms: WS.rolePerms('Director'), addedBy: '', addedAt: seedAt },
      { id: 'u2', first: 'Office', last: 'Admin', username: 'office', role: 'Office', title: 'Office and accounts', shared: true, signIn: 'pin', pin: '1234', status: 'active',
        perms: (function () { var p = WS.rolePerms('Office'); p.money = p.xero = p.efficiency = true; return p; })(), addedBy: 'a.morgan', addedAt: seedAt }
    ];
  }
  if (!s.users.some(function (u) { return u.username === 'screen'; })) {   // a wall screen that shows only the Live view
    changed = true;
    s.users.push({ id: 'u_screen', first: 'Wall', last: 'Screen', username: 'screen', role: 'Screen', title: 'Workshop wall screen', signIn: 'pin', pin: '1234', status: 'active', perms: WS.rolePerms('Screen'), addedBy: 'a.morgan', addedAt: seedAt });
  }
  s.settings.fitters.forEach(function (f) {
    if (s.users.some(function (u) { return u.fitterId === f.id; })) return;
    changed = true;
    var parts = String(f.name).trim().split(/\s+/), first = parts[0] || '', last = parts.slice(1).join(' ') || first;
    s.users.push({
      id: 'u' + f.id, first: first, last: last, username: WS.username(first, last, s.users), role: 'Fitter', title: f.role || 'Fitter',
      signIn: 'pin', status: 'active', perms: WS.rolePerms('Fitter'), fitterId: f.id, addedBy: 'a.morgan', addedAt: seedAt
    });
  });
  return changed;
};
WS.userOf = function (fitterId) {
  return ((WS.state && WS.state.users) || []).filter(function (u) { return u.fitterId === fitterId; })[0] || null;
};
/* who can sign into the fitter app: active users with the Fitter role */
WS.loginFitters = function () {
  return WS.state.settings.fitters.filter(function (f) {
    var u = WS.userOf(f.id);
    return !u || (u.status === 'active' && u.role === 'Fitter');
  });
};

/* ---------- the standard job card format ----------
   One layout for every piece of work on a job card, typed or spoken, so the office,
   the invoice and the DVSA record always read the same way. See Workshop/JOB_CARD_FORMAT.md. */
WS.LOCATIONS = ['Nearside front (NSF)', 'Offside front (OSF)', 'Nearside rear (NSR)', 'Offside rear (OSR)', 'Front', 'Rear', 'Cab', 'Chassis',
  'Engine', 'Gearbox', 'Exhaust', 'Electrics', 'Body', 'Multiple'];
WS.URGENCY = [['VOR', 'VOR, off the road'], ['Urgent', 'Urgent, today'], ['Routine', 'Routine, book it in'], ['Advisory', 'Advisory, monitor, next PMI']];
WS.WORK_FIELDS = [
  ['concern', 'Concern'], ['location', 'Location'], ['cause', 'Cause or finding'], ['fix', 'Fix'],
  ['parts', 'Parts'], ['labour', 'Labour'], ['urgency', 'Urgency'], ['photos', 'Photos']
];
WS.urgencyLabel = function (u) {
  var x = WS.URGENCY.filter(function (r) { return r[0] === u; })[0];
  return x ? x[1] : u;
};
/* how a part is counted (2 Dec: "another box there, like unit of measurement, whether that be metres, quantity"): each unless
   the fitter says otherwise. The quantity as it reads: "2", "2.5 m", "1 pair", "3 boxes". */
WS.PART_UNITS = [['', 'each'], ['m', 'metres'], ['L', 'litres'], ['kg', 'kilos'], ['pair', 'pairs'], ['set', 'sets'], ['box', 'boxes'], ['roll', 'rolls']];
WS.partUnitName = function (u) { var x = WS.PART_UNITS.filter(function (r) { return r[0] === u; })[0]; return x && u ? x[1] : ''; };
WS.partQty = function (p) {
  var q = String(p && p.qty != null ? p.qty : '').trim(), u = (p && p.unit) || '';
  if (!q || !u) return q;
  if (u === 'm' || u === 'L' || u === 'kg') return q + ' ' + u;
  return q + ' ' + (parseFloat(q) === 1 ? u : WS.partUnitName(u) || u);
};
/* the value of one field as text, or '' when it was not given */
WS.workText = function (e, k) {
  if (k === 'parts') return (e.parts || []).filter(function (p) { return p.partNo || p.desc; }).map(function (p) {
    return [p.partNo, p.desc].filter(Boolean).join(', ') + (p.qty ? ' x ' + WS.partQty(p) : '');
  }).join('; ');
  if (k === 'labour') return e.labour ? WS.dur(parseFloat(e.labour)) + ' estimated' : '';
  if (k === 'urgency') return e.urgency ? WS.urgencyLabel(e.urgency) : '';
  if (k === 'photos') return (e.photos || []).length ? e.photos.length + ' attached' : '';
  return e[k] || '';
};
WS.workHtml = function (e) {
  var esc = WS.esc;
  var cls = e.urgency === 'VOR' ? 'bad' : e.urgency === 'Urgent' ? 'warn' : e.urgency === 'Advisory' ? '' : 'go';
  var ap = WS.workApr ? WS.workApr(e) : null, ans = !ap ? '' : ap.status === 'Declined'
    ? '<div class="flagbox" style="margin:0 0 8px;font-size:17px;font-weight:800;background:#fde8e7;border:2px solid #d92d20;color:#b42318">DECLINED by the customer' + (ap.decidedBy ? ' (' + esc(ap.decidedBy) + ')' : '') + ': not to be done, never charged.</div>'
    : ap.status === 'Approved' ? '<div class="note" style="margin:0 0 8px;font-size:16px;font-weight:800">Approved by the customer' + (ap.decidedBy ? ' (' + esc(ap.decidedBy) + ')' : '') + '. Charged once.</div>'
    : '<div class="note" style="margin:0 0 8px;font-size:16px;font-weight:800">Waiting for the customer\'s OK.</div>';
  return '<div class="wentry' + (ap && ap.status === 'Declined' ? ' wdeclined' : '') + '">' + ans +
    '<div class="wtop"><b>' + esc(e.concern || 'Work') + '</b>' + (e.urgency ? '<span class="pill ' + cls + '">' + esc(e.urgency) + '</span>' : '') + '</div>' +
    '<div class="wgrid">' + WS.WORK_FIELDS.map(function (f) {
      var t = WS.workText(e, f[0]);
      return '<div class="wk">' + esc(f[1]) + '</div><div class="wv' + (t ? '' : ' none') + '">' + esc(t || 'Not given') + '</div>';
    }).join('') + '<div class="wk">Odometer</div><div class="wv' + (e.odometer ? '' : ' none') + '">' + esc(e.odometer ? Number(e.odometer).toLocaleString('en-GB') : 'Not given') + '</div>' +
    (e.extraWhy ? '<div class="wk">Why it took longer</div><div class="wv wwhy">' + esc(e.extraWhy) + '</div>' : '') + '</div>' +
    ((e.photos || []).length ? '<div class="thumbs" style="margin-top:8px">' + e.photos.map(function (p) { return WS.photoTag ? WS.photoTag(p, 'thumb', 'work photo') : '<img class="thumb" src="' + p + '" alt="work photo">'; }).join('') + '</div>' : '') +
    '<div class="wby">' + esc((e.source === 'voice' ? 'Voice job card preview, approved' : e.source === 'portal' ? 'Reported on the customer portal' : 'Typed') + ' by ' + (e.by || '') + ' · ' + WS.whenUK(e.at)) + (e.status ? ' · ' + esc(e.status) : '') +
      (e.editedAt ? ' · changed ' + esc(WS.whenUK(e.editedAt)) + (e.editedBy && e.editedBy !== e.by ? ' by ' + esc(e.editedBy) : '') : '') + '</div>' +
    '</div>';
};
/* the header fills itself from the job, never spoken (the odometer can be) */
WS.jobHeader = function (j, fitterName) {
  var v = WS.vehicle(j.vehicleId) || {}, o = WS.operator(j.operatorId) || {};
  var opened = j.createdAt ? WS.whenUK(j.createdAt) : WS.dateUK(j.date);
  return [
    ['Job number', j.no],
    ['Opened', opened],
    ['Operator', o.name || 'Internal'],
    ['Reg or fleet no', v.reg || ''],
    ['Make, model, type', [v.make, v.model].filter(Boolean).join(' ') + (v.type ? ', ' + v.type : '')],
    ['Odometer', j.odometer ? Number(j.odometer).toLocaleString('en-GB') : ''],
    ['Job type', j.type],
    ['Fitter', fitterName || ((WS.fitter(j.fitterId) || {}).name) || '']
  ];
};
WS.jobHeaderHtml = function (j, fitterName) {
  return '<div class="jhead">' + WS.jobHeader(j, fitterName).map(function (r) {
    return '<div><span>' + WS.esc(r[0]) + '</span><b' + (r[1] ? '' : ' class="none"') + '>' + WS.esc(r[1] || 'Not read yet') + '</b></div>';
  }).join('') + '</div>';
};

/* ---------- invoice maths ---------- */
WS.quoteJob = function (job) {
  var S = WS.state.settings, rc = WS.rateFor(job.operatorId);
  var hours = Math.round(WS.hoursBilled(job) * 100) / 100;   // with a finish early yes: at least the book time
  var labour = WS.lineAmt(hours, WS.lineAmt(rc.rate, 1));   // hours x the rate to the penny, as Xero works the line (10 Dec)
  var partsNet = 0;
  // a part's own sell price when it has one (from stock, or changed on the job), otherwise cost plus the customer's markup
  (job.parts || []).forEach(function (p) { var each = p.sell != null && p.sell !== '' && +p.sell > 0 ? +p.sell : WS.lineAmt((+p.cost || 0) * (1 + rc.markup / 100), 1); partsNet += WS.lineAmt(+p.qty || 1, WS.lineAmt(each, 1)); });
  partsNet = Math.round(partsNet * 100) / 100;
  var gross = Math.round((labour + partsNet) * 100) / 100;
  var discount = WS.lineAmt(gross, (+rc.discount || 0) / 100);
  var net = Math.round((gross - discount) * 100) / 100;
  var vat = Math.round(net * S.vat) / 100;
  var cost = Math.round(((job.parts || []).reduce(function (s, p) { return s + p.cost * p.qty; }, 0) + hours * 24) * 100) / 100;
  return WS.quoteVat(job, {
    hours: hours, rate: rc.rate, labour: labour, partsNet: partsNet,
    discount: discount, discountPct: rc.discount, net: net, vat: vat,
    total: Math.round((net + vat) * 100) / 100, cost: cost,
    margin: net > 0 ? Math.round((net - cost) / net * 1000) / 10 : 0
  });   // the VAT the Xero way, line by line (10 Dec)
};
WS.quoteTotals = function (q) {
  var S = WS.state.settings;
  var net = (q.lines || []).reduce(function (s, l) { return s + l.qty * l.unit; }, 0);
  net = Math.round(net * 100) / 100;
  var vat = Math.round(net * S.vat) / 100;
  return { net: net, vat: vat, total: Math.round((net + vat) * 100) / 100 };
};
/* a part on an authorisation: its own price when typed, No charge, or cost plus the customer's markup */
WS.approvalPartEach = function (p, rc) {
  if (p.noCharge) return 0;
  if (p.sell != null && p.sell !== '' && +p.sell > 0) return +p.sell;
  return Math.round((+p.cost || 0) * (1 + rc.markup / 100) * 100) / 100;
};
WS.approvalTotals = function (a) {
  if (a.frozen && a.frozen.lines) return a.frozen;   // the figures it was sent with (quotepdf.js): a later rate change does not move them
  var S = WS.state.settings, rc = WS.rateFor(a.operatorId);
  var labour = Math.round((a.estHours || 0) * rc.rate * 100) / 100;
  var lines = (a.parts || []).map(function (p) { var e = WS.approvalPartEach(p, rc); return { name: p.name, partNo: p.partNo || '', qty: +p.qty || 1, each: e, total: Math.round(e * (+p.qty || 1) * 100) / 100, noCharge: !!p.noCharge }; });
  var parts = Math.round(lines.reduce(function (s, l) { return s + l.total; }, 0) * 100) / 100;
  var net = Math.round((labour + parts) * 100) / 100;
  var vat = Math.round(net * S.vat) / 100;
  return { labour: labour, parts: parts, net: net, vat: vat, total: Math.round((net + vat) * 100) / 100, rate: rc.rate, lines: lines };
};

/* ---------- payroll ---------- */
/* Monday to Sunday, weekOffset 0 is this week */
WS.weekStart = function (offset) {
  var d = WS.today();
  var dow = (d.getDay() + 6) % 7;
  d.setDate(d.getDate() - dow + (offset || 0) * 7);
  return WS.iso(d);
};
/* a technician's time on jobs on a day, counted on the day the work was done (the clock's start), the same rule as Fitter pay,
   Efficiency and the reports. Timesheets and the technician's own My hours on the iPad both use this, so they match to the
   minute. Before 3 Dec Timesheets counted a clock on the day the JOB was booked for, so a job booked for
   30 Nov and worked today showed under 30 Nov. Returns the day's total (rounded as Timesheets rounds a day) and each job. */
/* "Don't count this in pay" (8 Dec, review): kept on the technician's record, f.noPay[jobId|start], a field the office owns
   like the clock off note, never inside the job's clock ons, so an iPad sending that job's clocks again can not take it away
   and pay never comes back by itself. A clock moved in the office takes it along (mendtimes.js). */
WS.npKey = function (j, c) { var t = new Date(c && c.start).getTime(); return String(j && j.id) + '|' + (isNaN(t) ? String(c && c.start) : t); };
WS.clockNoPay = function (j, c) {
  if (!j || !c) return null;
  var f = ((WS.state.settings && WS.state.settings.fitters) || []).filter(function (x) { return x && x.id === c.fitterId; })[0];
  var m = f && f.noPay && typeof f.noPay === 'object' ? f.noPay : null;
  return (m && m[WS.npKey(j, c)]) || null;
};
WS.jobTimeOn = function (fitterId, day) {
  var by = {}, list = [], tot = 0, now = Date.now();
  (WS.state.jobs || []).forEach(function (j) {
    (j.clockOns || []).forEach(function (c) {
      if (c.fitterId !== fitterId || !c.start || String(c.start).slice(0, 10) !== day) return;
      if (WS.clockNoPay(j, c)) return;   // the office took it off this day's pay (already in another day, 8 Dec): it stays on the job card
      var s = new Date(c.start).getTime(), e = c.end ? new Date(c.end).getTime() : now;
      if (!(e > s)) return;
      var x = (e - s) / 3600000; tot += x;
      if (!by[j.id]) { by[j.id] = { job: j, h: 0, assist: 0, running: false }; list.push(by[j.id]); }
      by[j.id].h += x; if (c.assist) by[j.id].assist += x; if (!c.end) by[j.id].running = true;
    });
  });
  // the real time on jobs; actual is the same number (kept for the screens that read it)
  return { total: Math.round(tot * 100) / 100, actual: Math.round(tot * 100) / 100, jobs: list };
};
WS.payroll = function (weekOffset) {
  var S = WS.state, start = WS.weekStart(weekOffset);
  var days = [];
  for (var i = 0; i < 7; i++) days.push(WS.day(WS.daysBetween(WS.day(0), start) + i));
  var ot = S.settings.overtimeAfter || 8, otx = S.settings.overtimeRate || 1.5;
  var rows = S.settings.fitters.map(function (f) {
    var jobDays = days.map(function (d) { return WS.jobTimeOn(f.id, d).total; });   // on the day the work was done
    /* each day is the paid day, the same number as Fitter pay (4 Dec call: a technician's Timesheets showed 1h 46m of job clocks
       for a whole day at work, and a technician's day added by hand showed nothing); the job clocks where pay is not loaded */
    var perDay = WS.dayPaidHours ? days.map(function (d) { return WS.dayPaidHours(f, d); }) : jobDays;
    var normal = 0, over = 0;
    perDay.forEach(function (h) { if (f.noOvertime) { normal += h; return; } normal += Math.min(h, ot); over += Math.max(0, h - ot); });   // no overtime: all normal
    normal = Math.round(normal * 100) / 100;
    over = Math.round(over * 100) / 100;
    var cost = Math.round((normal * f.costRate + over * f.costRate * otx) * 100) / 100;
    var sold = 0;
    S.jobs.forEach(function (j) {
      (j.clockOns || []).forEach(function (c) {
        if (c.fitterId !== f.id || !c.end || days.indexOf(String(c.start).slice(0, 10)) < 0) return;
        sold += (new Date(c.end) - new Date(c.start)) / 3600000 * WS.creditScale(j, f.id);   // the time counted on the job (an office amendment)
      });
    });
    var rc = S.settings.labourRate;
    return {
      fitter: f, days: perDay, total: Math.round((normal + over) * 100) / 100,
      jobDays: jobDays, jobTotal: Math.round(jobDays.reduce(function (t, h) { return t + h; }, 0) * 100) / 100,
      normal: normal, over: over, cost: cost,
      value: Math.round(sold * rc * 100) / 100,
      util: normal + over > 0 ? Math.round(sold / (normal + over) * 1000) / 10 : 0
    };
  });
  return { start: start, days: days, rows: rows, ot: ot, otx: otx };
};

/* ---------- stock ---------- */
WS.lowStock = function () {
  // a minimum of 0 means none set (a part loaded with no reorder level is never shown as low), so it is never low
  return WS.state.stock.filter(function (s) { return +s.min > 0 && (+s.qty || 0) + (+s.onOrder || 0) <= +s.min; });
};
WS.takeStock = function (name, qty) {
  var s = WS.stockByName(name);
  if (!s) return false;
  WS.stockOut(s, qty);
  return true;
};
/* off the shelf count. It may go below 0 (audit C18: it stopped at 0, or skipped, so a wrong count hid every later use);
   below 0 is flagged on Parts and stock for a count. Counts keep decimals (2.5 litres). */
WS.stockOut = function (s, qty, info) { WS.stockMove(s, -(+qty || 0), Object.assign({ k: 'job' }, info || {})); return s.qty < 0; };
WS.negStock = function () { return (WS.state.stock || []).filter(function (s) { return +s.qty < 0; }); };
/* a part taken off a job goes back on the shelf it came from (audit C19). Typed parts that never came from stock do not. */
WS.stockBack = function (p, info) {
  if (!p) return null;
  var s = p.stockId ? WS.stockItem(p.stockId) : null;
  if (!s && !p.noCost && p.partNo) s = (WS.state.stock || []).filter(function (x) { return x.partNo && String(x.partNo).toLowerCase() === String(p.partNo).toLowerCase(); })[0] || null;
  if (!s) return null;
  WS.stockMove(s, +p.qty || 0, Object.assign({ k: 'back' }, info || {}));
  return s;
};

/* ---------- stock history ----------
   Every change to a shelf count is one line, kept on the part itself as its own field (mv_ and an id): out to a job, back
   from a job, booked in, back to the supplier, a stock check, put right by hand. Each line has when, who, how many (+ or -),
   what kind, and the job, supplier, note number and reason it belongs to. Lines are never changed or taken away.
   Two devices changing the same part at once: the database keeps both lines (each is its own field), but the count is the
   one written last. So the count is written with mvN and mvSum, the number of lines and what they add up to at that moment.
   A device that finds more lines than mvN adds the lines the count does not have yet (WS.stockFix), so 5, take 1 here and
   1 there, is 3 everywhere and never 4. A count changed with no line (an older app) is left as it is.
   Each part keeps its newest WS.MOVE_KEEP lines (a part on most jobs would pass 1MB in a few years). The oldest are dropped
   and added to mvOldN and mvOldSum, so mvN and mvSum still count every line ever written. Only a drop writes mvOldN and
   mvOldSum, so a device saving a move at the same moment never puts them back, and both moves still count. */
function stockR2(n) { return Math.round((+n || 0) * 100) / 100; }
WS.MOVE_KINDS = { job: 'Out to a job', back: 'Back from a job', 'in': 'Booked in', injob: 'Booked in straight onto a job',
  ret: 'Back to the supplier', count: 'Stock check', adj: 'Put right by hand' };
WS.stockWho = function () {
  try { var u = WS.me && WS.me(); if (u && (u.first || u.name)) return u.first ? u.first + (u.last ? ' ' + u.last : '') : u.name; } catch (e) { }
  try {
    if (window.NB && NB.me) {
      var f = NB.me.fitter_id && WS.fitter ? WS.fitter(NB.me.fitter_id) : null; if (f && f.name) return f.name;
      var us = (WS.state.users || []).filter(function (x) { return x.id === NB.me.user_id; })[0];
      if (us && (us.first || us.name)) return us.first ? us.first + (us.last ? ' ' + us.last : '') : us.name;
      if (NB.me.username) return NB.me.username;
    }
  } catch (e) { }
  return 'Office';
};
WS.stockMoves = function (s) {
  var out = [];
  Object.keys(s || {}).forEach(function (k) { var m = s[k]; if (k.slice(0, 3) === 'mv_' && m && typeof m === 'object') out.push(Object.assign({ id: k, stockId: s.id }, m)); });
  return out.sort(function (a, b) { return String(b.at).localeCompare(String(a.at)) || (b.id < a.id ? -1 : b.id > a.id ? 1 : 0); });
};
/* lines the count does not have yet (another device's, written at the same moment): put them into the count */
WS.stockFix = function (s) {
  if (!s) return false;
  var n = +s.mvOldN || 0, sum = +s.mvOldSum || 0;   // lines dropped from the history still count
  Object.keys(s).forEach(function (k) { var m = s[k]; if (k.slice(0, 3) === 'mv_' && m && typeof m === 'object') { n++; sum += +m.d || 0; } });
  sum = stockR2(sum);
  var hn = +s.mvN || 0, hs = stockR2(s.mvSum);
  if (n === hn && sum === hs) return false;
  if (n > hn) s.qty = stockR2((+s.qty || 0) + sum - hs);
  s.mvN = n; s.mvSum = sum;
  return true;
};
var stockFixing = false;
WS.stockFixAll = function () {
  if (stockFixing || !WS.state || !WS.state.stock) return 0;
  var n = 0;
  WS.state.stock.forEach(function (s) { if (WS.stockFix(s)) n++; });
  if (n) { stockFixing = true; try { WS.save(); } finally { stockFixing = false; } }
  return n;
};
WS.onChange(function () { WS.stockFixAll(); });
/* the one way a shelf count changes: d is + or - how many; info is { k: kind, j: job number, ji: job id, sup: supplier,
   sid: supplier id, ref: note or invoice number, why: reason, note, cnt: counted, sys: the system said, ck: stock check id } */
var stockT = 0;
WS.stockMove = function (s, d, info) {
  if (!s) return null;
  WS.stockFix(s);
  info = info || {}; d = stockR2(d);
  stockT = Math.max(Date.now(), stockT + 1);   // never the same twice on this device, so newest and oldest are always clear
  var id = 'mv_' + stockT.toString(36) + Math.random().toString(36).slice(2, 7);
  var m = { at: WS.nowStamp(), by: info.by || WS.stockWho(), k: info.k || 'adj', d: d };
  ['j', 'ji', 'sup', 'sid', 'ref', 'why', 'note', 'cnt', 'sys', 'ck'].forEach(function (k) {
    var v = info[k]; if (v == null || v === '') return;
    m[k] = typeof v === 'string' ? v.slice(0, 200) : v;
  });
  s[id] = m;
  s.qty = stockR2((+s.qty || 0) + d);
  s.mvN = (+s.mvN || 0) + 1; s.mvSum = stockR2((+s.mvSum || 0) + d);
  WS.stockTrim(s);
  // taken for a job from a screen that says which job straight after (WS.audit on that job): the line gets the job.
  // Only a move out to a job or back from one: a delivery line for the shelf must never pick up the next line's job
  if (!m.ji && (m.k === 'job' || m.k === 'back')) { WS._mvOpen = { s: s, id: id }; setTimeout(function () { if (WS._mvOpen && WS._mvOpen.id === id) WS._mvOpen = null; }, 0); }
  return m;
};
/* keep the newest WS.MOVE_KEEP lines on a part; the oldest go, their count and total kept in mvOldN and mvOldSum */
WS.MOVE_KEEP = 200;
WS.stockTrim = function (s) {
  var ms = WS.stockMoves(s);
  if (ms.length <= WS.MOVE_KEEP) return 0;
  var gone = ms.slice(WS.MOVE_KEEP), sum = 0;
  gone.forEach(function (m) { sum += +m.d || 0; if (m.k === 'count' && String(m.at) > String(s.mvLastCount || '')) s.mvLastCount = m.at; delete s[m.id]; });   // the last stock check date stays for the reminder
  s.mvOldN = (+s.mvOldN || 0) + gone.length; s.mvOldSum = stockR2((+s.mvOldSum || 0) + sum);
  return gone.length;
};
WS.stockValue = function () {
  return WS.state.stock.reduce(function (t, s) { return t + s.qty * s.cost; }, 0);
};
/* flag a part that was fitted to this vehicle and is still inside its warranty */
WS.warrantyFlag = function (vehicleId, partName) {
  var item = WS.stockByName(partName);
  if (!item || !item.warranty) return null;
  var hit = null;
  WS.state.jobs.forEach(function (j) {
    if (j.vehicleId !== vehicleId || j.status !== 'done') return;
    (j.parts || []).forEach(function (p) {
      if (p.name !== partName) return;
      var months = -WS.daysBetween(WS.day(0), j.date) / 30.4;
      if (months <= item.warranty) hit = { job: j, monthsAgo: Math.round(months * 10) / 10, warranty: item.warranty };
    });
  });
  return hit;
};

/* ---------- notifications out ---------- */
WS.notify = function (to, channel, subject, body, kind) {
  WS.state.notifications = WS.state.notifications || [];
  WS.state.notifications.unshift({
    id: 'n' + Date.now(), at: WS.nowStamp(), to: to, channel: channel,
    subject: subject, body: body, kind: kind || 'message'
  });
  if (WS.state.notifications.length > 120) WS.state.notifications.length = 120;
};
WS.channels = function () {
  var n = WS.state.settings.notify || {}, out = [];
  if (n.whatsapp) out.push('WhatsApp');
  if (n.sms) out.push('SMS');
  if (n.email) out.push('email');
  return out.length ? out.join(' and ') : 'email';
};

/* ---------- Xero (simulated) ---------- */
WS.xeroOk = function () { var x = WS.state.settings.xero || {}; return !!(x.connected && x.key); };
WS.xeroKeyLooksRight = function (k) { return /^[A-Za-z0-9._-]{24,}$/.test(String(k || '').trim()); };
WS.xeroPush = function (list) {
  var x = WS.state.settings.xero, n = 0;
  list.forEach(function (inv) {
    if (inv.xeroExported) return;
    inv.xeroExported = WS.nowStamp();
    inv.xeroId = 'XI-' + (90000 + Math.floor(Math.random() * 9000));
    n++;
  });
  x.lastSync = WS.nowStamp();
  return n;
};

/* ---------- toasts ---------- */
/* which red messages also get the big box (review 8 Dec): real failures and refusals of a save only. An ordinary prompt to
   fill something in ("Pick the job type.", "Type the reg.", "Say what the job is.") stays the normal small message. A
   no-signal or still-waiting message shows big once in 10 minutes, not at every drop. */
WS._bigSeen = {};
WS.bigWorthy = function (msg) {
  var m = String(msg || '').trim();
  if (!m) return false;
  var refuse = /not saved|nothing was saved|could not|couldn'?t|would not|wouldn'?t|refused|not allowed|needs (the owner|manage|book|users)|only the owner|failed|error|future|after now|before \w+ clocked on|was not|did not|didn'?t|can ?not|already|finished|on it now|taken|off the calendar|not clocked off|signal|waiting to send|kept on this device|sends again|sends when/i;
  var prompt = /^(pick|type|say|put|tick|choose|fill|write|enter|add|give|select|set)\b/i.test(m) || /^[^.]{0,60}?: (pick|type|say|put|tick|choose)\b/i.test(m);
  if (prompt && !refuse.test(m)) return false;
  if (/signal|waiting to send|kept on this device|sends again|sends when|still waiting/i.test(m)) {
    var k = m.toLowerCase().replace(/\d+/g, '#'), now = Date.now();
    if (WS._bigSeen[k] && now - WS._bigSeen[k] < 10 * 60000) return false;
    WS._bigSeen[k] = now;
  }
  return true;
};
WS.toast = function (msg, kind) {
  var wrap = document.querySelector('.toasts');
  if (!wrap) { wrap = document.createElement('div'); wrap.className = 'toasts'; document.body.appendChild(wrap); }
  var t = document.createElement('div');
  t.className = 'toast ' + (kind || '');
  t.innerHTML = '<div></div><button class="x" aria-label="Close">&times;</button>';
  t.firstChild.textContent = msg;
  t.querySelector('.x').onclick = function () { t.remove(); };
  wrap.appendChild(t);
  // no more than three at once, the oldest goes first
  while (wrap.children.length > 3) wrap.removeChild(wrap.firstChild);
  setTimeout(function () { t.remove(); }, 4000);
  if (kind === 'bad' && !WS._bigSkip && WS.bigMsg && WS.bigWorthy(msg)) { try { WS.bigMsg(msg); } catch (e) { console.warn('bigMsg', e); } }
};
/* Anything refused or not saved is never only a small message (8 Dec, after an office clock off never
   reached the server and nobody saw why): a big red box in the middle of the screen, on top of everything, says what did not save
   and why (the message itself says what to do), and stays until OK is pressed. One at a time: a newer one replaces it.
   Saves that worked keep the normal green message. */
WS.bigMsg = function (msg, title) {
  var old = document.getElementById('wsBig'); if (old) old.remove();
  var held = /kept on this device|sends again|sends when|still waiting/i.test(String(msg));
  var d = document.createElement('div');
  d.id = 'wsBig'; d.setAttribute('role', 'alert'); d.setAttribute('data-wsbig', '1');
  d.style.cssText = 'position:fixed;inset:0;z-index:100001;background:rgba(0,0,0,.5);display:flex;align-items:center;justify-content:center;padding:16px';
  d.innerHTML = '<div style="background:#c0262d;color:#fff;max-width:600px;width:100%;padding:26px 24px;border-radius:16px;text-align:center;box-shadow:0 12px 40px rgba(0,0,0,.4)">' +
    '<div style="font-size:28px;font-weight:900;line-height:1.2;margin-bottom:12px" data-wsbigt></div>' +
    '<div style="font-size:20px;font-weight:700;line-height:1.4" data-wsbigb></div>' +
    '<button type="button" data-wsbigok style="margin-top:20px;background:#fff;color:#111;border:0;border-radius:10px;font-size:20px;font-weight:800;padding:12px 34px;cursor:pointer">OK</button></div>';
  d.querySelector('[data-wsbigt]').textContent = title || (held ? 'Not saved yet' : 'Not saved');
  d.querySelector('[data-wsbigb]').textContent = String(msg || '');
  document.body.appendChild(d);
  var ok = d.querySelector('[data-wsbigok]');
  ok.onclick = function () { d.remove(); };
  try { ok.focus(); } catch (e) { }
  return d;
};

/* ---------- theme and brand ---------- */
/* wsDemo:theme holds dark, light or auto (match the device).
   WS.theme() always answers with what is on screen now: dark or light. */
WS.LOOK_KEYS = ['wsDemo:theme', 'wsDemo:textSize', 'wsDemo:density', 'wsDemo:menuStyle'];
WS._mq = window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null;
WS.themePref = function () {
  var p = 'light';
  try { p = localStorage.getItem('wsDemo:theme') || 'light'; } catch (e) { }
  return p === 'dark' || p === 'auto' ? p : 'light';
};
WS._paintTheme = function () {
  var p = WS.themePref();
  var t = p === 'auto' ? (WS._mq && !WS._mq.matches ? 'light' : 'dark') : p;
  document.documentElement.setAttribute('data-theme', t);
  var tc = document.querySelector('meta[name="theme-color"]');
  if (tc) tc.setAttribute('content', t === 'dark' ? '#0A101C' : '#F3F5F9');
  document.querySelectorAll('.themetog').forEach(WS._paintToggle);
  return t;
};
WS.theme = function (set) {
  if (set) {
    try { localStorage.setItem('wsDemo:theme', set); } catch (e) { }
    return WS._paintTheme();
  }
  return document.documentElement.getAttribute('data-theme') || 'light';
};
WS.look = function (key, val) {
  var k = 'wsDemo:' + key, d = { textSize: 'standard', density: 'comfortable', menuStyle: 'wheel' }[key];
  if (val) { try { localStorage.setItem(k, val); } catch (e) { } WS._paintLook(); return val; }
  var v = null;
  try { v = localStorage.getItem(k); } catch (e) { }
  return v || d;
};
WS._paintLook = function () {
  var h = document.documentElement;
  h.setAttribute('data-text', WS.look('textSize'));
  h.setAttribute('data-density', WS.look('density'));
  h.setAttribute('data-menu', WS.look('menuStyle'));
};
/* inside the office's phone frame the demo bar goes, so it looks like the real app */
WS.inDock = /[?&]dock=1/.test(location.search) && window.parent !== window;
if (WS.inDock) document.documentElement.classList.add('indock');
WS.initTheme = function () {
  WS._paintTheme();
  WS._paintLook();
  if (!WS._lookSync) {
    WS._lookSync = true;
    // the office and the phone frame share one browser, so a theme change shows in both
    window.addEventListener('storage', function (e) {
      if (e.key === 'wsDemo:theme' || e.key === null) WS._paintTheme();
      if (e.key === 'wsDemo:textSize' || e.key === 'wsDemo:density' || e.key === 'wsDemo:menuStyle') WS._paintLook();
    });
  }
  if (WS._mq && !WS._mqOn) {
    WS._mqOn = true;
    var f = function () { if (WS.themePref() === 'auto') WS._paintTheme(); };
    if (WS._mq.addEventListener) WS._mq.addEventListener('change', f); else if (WS._mq.addListener) WS._mq.addListener(f);
  }
};
/* Reset demo also puts the screen back: layout, menu, theme, text size and density */
WS.resetLooks = function () {
  WS.LOOK_KEYS.concat(['wsDemo:homeLayout', 'wsDemo:navLayout', 'wsDemo:navShut', 'wsDemo:homeHint'])
    .forEach(function (k) { try { localStorage.removeItem(k); } catch (e) { } });
};
var SUN = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="4.2"/><path d="M12 2.5v2.2M12 19.3v2.2M4.6 4.6l1.6 1.6M17.8 17.8l1.6 1.6M2.5 12h2.2M19.3 12h2.2M4.6 19.4l1.6-1.6M17.8 6.2l1.6-1.6"/></svg>';
var MOON = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20.5 14.2A8.5 8.5 0 1 1 9.8 3.5a6.8 6.8 0 0 0 10.7 10.7z"/></svg>';
WS._paintToggle = function (b) {
  var dark = WS.theme() === 'dark';
  b.innerHTML = dark ? SUN : MOON;
  b.setAttribute('aria-label', dark ? 'Switch to light mode' : 'Switch to dark mode');
  b.title = dark ? 'Light mode' : 'Dark mode';
};
WS.themeToggle = function (id) {
  var b = WS.el('button', 'themetog');
  b.type = 'button';
  if (id) b.id = id;
  WS._paintToggle(b);
  b.onclick = function () { WS.theme(WS.theme() === 'dark' ? 'light' : 'dark'); };
  return b;
};
/* the workshop's own colour drives every accent in every app. It also works out a readable
   version of the colour for text on the dark and on the light theme, and a glow for the start-up. */
WS.DEFAULT_BRAND = '#6D7882';
function hexRgb(c) {
  var m = /^#?([0-9a-f]{6})$/i.exec(String(c || '').trim());
  if (!m) return null;
  var n = parseInt(m[1], 16);
  return [n >> 16 & 255, n >> 8 & 255, n & 255];
}
function rgbHex(c) { return '#' + c.map(function (v) { return ('0' + Math.round(v).toString(16)).slice(-2); }).join('').toUpperCase(); }
function lumOf(c) {
  var a = c.map(function (v) { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); });
  return 0.2126 * a[0] + 0.7152 * a[1] + 0.0722 * a[2];
}
WS.contrast = function (a, b) {
  var A = lumOf(a), B = lumOf(b);
  return (Math.max(A, B) + 0.05) / (Math.min(A, B) + 0.05);
};
function towards(c, to, bg, need) {
  for (var k = 0; k <= 1.0001; k += 0.04) {
    var m = c.map(function (v, i) { return v + (to[i] - v) * k; });
    if (WS.contrast(m, bg) >= need) return m;
  }
  return to;
}
WS.shortName = function (n) { return String(n || '').replace(/\s+(Ltd|Limited|LLP|PLC)\.?$/i, ''); };
WS.applyBrand = function () {
  var S = (WS.state && WS.state.settings) || {};
  var rgb = hexRgb(S.brand) || hexRgb(WS.DEFAULT_BRAND);
  var R = rgb[0], G = rgb[1], B = rgb[2], hex = rgbHex(rgb);
  var root = document.documentElement.style;
  root.setProperty('--brand', hex);
  root.setProperty('--brand-l', 'rgba(' + R + ',' + G + ',' + B + ',.10)');
  root.setProperty('--brand-m', 'rgba(' + R + ',' + G + ',' + B + ',.28)');
  root.setProperty('--brand-xl', 'rgba(' + R + ',' + G + ',' + B + ',.09)');
  root.setProperty('--brand-ink-d', rgbHex(towards(rgb, [255, 255, 255], [16, 24, 40], 6.5)));
  root.setProperty('--brand-ink-l', rgbHex(towards(rgb, [0, 0, 0], [243, 245, 249], 4.8)));
  // solid fills (buttons, selected tabs, badges): a grey brand reads as disabled on the dark
  // theme, so a low colour brand fills with its light steel version and dark text instead
  var mx = Math.max(R, G, B), mn = Math.min(R, G, B), sat = mx ? (mx - mn) / mx : 0;
  var inkD = towards(rgb, [255, 255, 255], [16, 24, 40], 6.5);
  var fillD = sat < 0.3 ? inkD : rgb;
  root.setProperty('--brand-fill-d', rgbHex(fillD));
  root.setProperty('--brand-on-d', WS.contrast(fillD, [255, 255, 255]) < 3.2 ? '#0B1220' : '#FFFFFF');
  var fillL = WS.contrast(rgb, [255, 255, 255]) < 4.6 ? towards(rgb, [0, 0, 0], [255, 255, 255], 4.6) : rgb;
  root.setProperty('--brand-fill-l', rgbHex(fillL));
  root.setProperty('--brand-on-l', '#FFFFFF');
  var tc = document.querySelector('meta[name="theme-color"]');
  if (tc && WS.theme() === 'dark') tc.setAttribute('content', '#0A101C');
  // the short code, the tab title and the tab icon follow the workshop
  var code = String(S.initials || '').slice(0, 3);
  if (code) document.querySelectorAll('.logo').forEach(function (l) { if (!l.children.length) l.textContent = code; });
  var short = WS.shortName(S.name);
  if (short && document.title.indexOf(' · ') > 0) document.title = short + document.title.slice(document.title.indexOf(' · '));
  var ic = document.querySelector('link[rel="icon"]');
  if (ic && code) {
    var fs = code.length > 2 ? 21 : 27;
    ic.href = 'data:image/svg+xml,' + encodeURIComponent("<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 64 64'><rect width='64' height='64' rx='14' fill='" + hex +
      "'/><text x='32' y='" + (code.length > 2 ? 40 : 42) + "' font-family='Inter,Arial,sans-serif' font-size='" + fs + "' font-weight='700' fill='white' text-anchor='middle'>" + WS.esc(code) + "</text></svg>");
  }
};
/* true when the logo already spells out the display name, so a heading under it can say something else */
WS.logoShowsName = function () {
  var S = (WS.state && WS.state.settings) || {};
  return !!S.logo && !!S.logoName && WS.shortName(S.logoName) === WS.shortName(S.name);
};
/* the workshop's logo: their image when there is one, otherwise the short code in a brand square.
   stacked: the narrow version for the sidebar. */
WS.logoHtml = function (cls, stacked) {
  var S = (WS.state && WS.state.settings) || {};
  var src = stacked ? (S.logoStack || S.logo) : S.logo;
  if (src) return '<img class="brandimg ' + (cls || '') + (S.logoMono ? ' mono' : '') + '" src="' + WS.esc(src) + '" alt="' + WS.esc(S.name || '') + '" draggable="false">';
  return '<div class="logo ' + (cls || '') + '">' + WS.esc(S.initials || 'WS') + '</div>';
};

/* ---------- helpers ---------- */
WS.el = function (tag, cls, text) {
  var e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text != null) e.textContent = text;
  return e;
};
WS.esc = function (s) {
  return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
    return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
  });
};
WS.$ = function (id) { return document.getElementById(id); };
WS.download = function (filename, text, mime) {
  var blob = new Blob([text], { type: mime || 'text/csv;charset=utf-8' });
  var a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 400);
};
WS.csvCell = function (v) {
  var s = String(v == null ? '' : v);
  return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
};
WS.csv = function (rows) {
  return rows.map(function (r) { return r.map(WS.csvCell).join(','); }).join('\r\n');
};
WS.uid = function (p) { return (p || 'x') + Date.now().toString(36) + Math.floor(Math.random() * 999).toString(36); };

/* shrink a camera photo so a few of them do not fill the browser's storage */
WS.readPhoto = function (file, cb) {
  if (!file) return cb('');
  var fr = new FileReader();
  fr.onload = function () {
    var img = new Image();
    img.onload = function () {
      var max = 720, w = img.width, h = img.height;
      if (w > h && w > max) { h = Math.round(h * max / w); w = max; }
      else if (h >= w && h > max) { w = Math.round(w * max / h); h = max; }
      var c = document.createElement('canvas');
      c.width = w; c.height = h;
      c.getContext('2d').drawImage(img, 0, 0, w, h);
      cb(c.toDataURL('image/jpeg', .62));
    };
    img.onerror = function () { cb(''); };
    img.src = fr.result;
  };
  fr.onerror = function () { cb(''); };
  fr.readAsDataURL(file);
};

/* voice notes, where the browser supports it. Beats carrying a headset about. */
WS.speechOk = function () { return !!(window.SpeechRecognition || window.webkitSpeechRecognition); };
WS.listen = function (onText, onEnd) {
  var C = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!C) { if (onEnd) onEnd('Speech input is not available in this browser.'); return null; }
  var rec = new C();
  rec.lang = 'en-GB'; rec.interimResults = true; rec.continuous = false;
  rec.onresult = function (e) {
    var s = '';
    for (var i = e.resultIndex; i < e.results.length; i++) s += e.results[i][0].transcript;
    onText(s, e.results[e.results.length - 1].isFinal);
  };
  rec.onerror = function (e) { if (onEnd) onEnd(e.error === 'not-allowed' ? 'Microphone access was blocked.' : 'Could not hear that.'); };
  rec.onend = function () { if (onEnd) onEnd(''); };
  try { rec.start(); } catch (e) { if (onEnd) onEnd('Could not start the microphone.'); }
  return rec;
};

/* ---------- demo banner ---------- */
WS.banner = function (extraHtml) {
  var b = WS.el('div', 'dbar');
  // left: the demo only controls in their own small group. right: the app's own controls, then the theme
  b.innerHTML = '<span class="dgrp" role="group" aria-label="Demo controls"><span class="dlab"><span class="dot"></span>Demo</span>' +
    '<span class="dbtns" id="wsDemoBtns"><button id="wsReset" type="button">Reset<span class="xl"> demo</span></button></span></span>' +
    '<span class="desc">sample data, nothing here is real</span>' +
    '<span class="sp">' + (extraHtml || '') + '</span>';
  document.body.insertBefore(b, document.body.firstChild);
  var rb = WS.$('wsReset');
  b.querySelector('.sp').appendChild(WS.themeToggle('wsTheme'));
  rb.onclick = function () {
    if (!confirm('Reset the demo back to the sample data? Anything you changed will go.')) return;
    WS.reset();
    WS.resetLooks();
    location.reload();
  };
  return b;
};

/* the next number after the highest one already used (JC1001, PO-1001), so nothing is skipped or reused */
WS.nextNo = function (list, floor) {
  var hi = floor || 0;
  (list || []).forEach(function (x) { var m = String(x.no || '').match(/(\d+)\s*$/); if (m) hi = Math.max(hi, +m[1]); });
  return hi + 1;
};

/* the customer's own number for a vehicle (their fleet number), when it is not just the reg again. Shown small beside the reg. */
WS.fleetNo = function (v) {
  var f = v && String(v.fleetNo || '').trim();
  return f && f.replace(/\s/g, '').toUpperCase() !== String(v.reg || '').replace(/\s/g, '').toUpperCase() ? f : '';
};
/* on a C number trailer their own number goes first and the C number after it; a real reg keeps the reg first */
/* Settings, "Show their own number first": 'cnumber' (the standard) on a C number trailer only; 'all' on every vehicle with one; 'off' */
WS.ownFirstMode = function () { var m = ((WS.state && WS.state.settings) || {}).ownNumberFirst; return m === 'all' || m === 'off' ? m : 'cnumber'; };
WS.fleetFirst = function (v) {
  if (!WS.fleetNo(v)) return false;
  var m = WS.ownFirstMode();
  return m === 'all' ? true : m === 'off' ? false : /^C\d{4,}$/i.test(String(v.reg || '').replace(/\s/g, ''));
};
  /* more than one photo on a defect: the first stays on the job; every other one goes to the file store and the job keeps
   only where it is. The demo has no file store, so here they are kept in memory for the visit. */
WS.DEF_PHOTOS_MAX = 100000;   // 4 Dec: no limit (a customer asked)
var dpCache = {};
WS.storePhotoUrl = function (path) {
  if (/^data:image\//.test(path || '')) return Promise.resolve(path);
  var c = dpCache[path]; if (c && Date.now() - c.at < 240000) return Promise.resolve(c.url);
  if (!(window.NB && NB.sb && NB.sb.storage)) return Promise.resolve('');
  return NB.sb.storage.from('job-docs').createSignedUrl(path, 300).then(function (r) {
    var u = r && r.data && (r.data.signedUrl || r.data.signedURL) || ''; if (u) dpCache[path] = { url: u, at: Date.now() }; return u;
  }, function () { return ''; });
};
WS.fillStorePhotos = function (root) {
  if (WS.fillStoreVideos) WS.fillStoreVideos(root);
  ((root || document).querySelectorAll('img[data-dpx]:not([data-dpok])') || []).forEach(function (im) {
    im.setAttribute('data-dpok', '1');
  WS.storePhotoUrl(im.dataset.dpx).then(function (u) { if (u) { im.src = u; im.style.cursor = 'zoom-in'; im.onclick = function () { window.open(u, '_blank'); }; } else im.alt = 'photo (needs signal)'; });
  });
};
WS.storePhotoHtml = function (d, rmKey) { return (d.photos || []).map(function (p) { return '<img class="thumb" data-dpx="' + WS.esc(p.path) + '" alt="defect photo">'; }).join('') + (d.videos || []).map(function (p, n) { return WS.storeVideoHtml(p, rmKey, n); }).join(''); };
/* RECTIFICATION PHOTOS (8 Dec, a customer: "add a photo of the rectification, what was done"). On the Rectification box
   on the iPad and in the office, beside the defect photos. As many as needed, kept like defect photos (j.rectPhotos);
   the demo has no file store, so here each one is kept with the job for the visit.
   Shown big with the write up on the office job card and Pass QC, and on the inspection report as Rectification photo. */
WS.rectPhotoList = function (j) { return ((j && j.rectPhotos) || []).filter(function (p) { return p && (p.path || p.q); }); };
WS.rectPhotoBtn = function (j, capture) {
  var n = WS.rectPhotoList(j).length;
  return '<label class="btn alt sm rectph-add">' + (n ? '+ Add another rectification photo' : 'Add rectification photo') +
    '<input type="file" accept="image/*"' + (capture ? ' capture="environment"' : '') + ' data-rectph="' + WS.esc(j.id) + '" hidden></label>';
};
/* o.big: the office size; o.add: the Add button after the photos (o.capture: the iPad's camera) */
WS.rectPhotosHtml = function (j, o) {
  o = o || {};
  var ph = WS.rectPhotoList(j);
  if (!ph.length && !o.add) return '';
  var w = o.big ? 220 : 130, h = o.big ? 165 : 98;
  var st = 'width:' + w + 'px;height:' + h + 'px;object-fit:cover;border-radius:10px;border:1px solid var(--line,#ddd);display:block';
  return '<div class="rectph" style="margin-top:10px">' +
    (ph.length ? '<div class="rectph-h" style="font-weight:800;font-size:' + (o.big ? '17px' : '15px') + ';margin-bottom:6px">Rectification photo' + (ph.length > 1 ? 's (' + ph.length + ')' : '') + '</div>' : '') +
    '<div style="display:flex;flex-wrap:wrap;gap:8px;align-items:center">' +
    ph.map(function (p) {
      if (p.path) return '<img class="rph" data-dpx="' + WS.esc(p.path) + '" alt="Rectification photo" style="' + st + '">';
      return '<span class="pqw" style="display:inline-flex;flex-direction:column;align-items:center;gap:2px"><img class="rph" data-dpq="' + WS.esc(p.q) + '" alt="Rectification photo waiting to upload" style="' + st + '"><small class="muted" style="font-size:10px">Waiting to upload</small></span>';
    }).join('') +
    (o.add ? WS.rectPhotoBtn(j, o.capture) : '') + '</div></div>';
};
/* a photo picked: shrunk, then to the store and the job keeps where it is. by: a name or a function for one */
WS.rectPhotoAdd = function (j, file, by, done) {
  WS.readPhoto(file, function (url) {
    if (!url) { WS.toast('That photo could not be read. Try again.', 'bad'); return; }
    var who = typeof by === 'function' ? by() : by || '';
    WS.putStorePhoto(j.id, url).then(function (r) {
      var jj = WS.job(j.id) || j, m = { path: r.path, at: WS.nowStamp(), by: who };
      jj.rectPhotos = (jj.rectPhotos || []).concat([m]);
      WS.audit(jj, who || 'Office', 'Rectification photo added');
      WS.save();
      if (done) done(jj, m);
    }, function () { WS.toast('No signal just now. Take this photo again when there is signal.', 'bad'); });
  });
};
WS.wireRectPhotos = function (root, by, done) {
  ((root || document).querySelectorAll('input[data-rectph]') || []).forEach(function (inp) {
    inp.onchange = function () {
      var j = WS.job(inp.dataset.rectph), f = inp.files && inp.files[0];
      if (!j || !f) return;
      WS.rectPhotoAdd(j, f, by, done);
      try { inp.value = ''; } catch (e) { }
    };
  });
};
/* a photo as a data URL to the store: resolves with { path } */
WS.putStorePhoto = function (jobId, dataUrl) {
  if (!(window.NB && NB.sb && NB.sb.storage)) return Promise.resolve({ path: dataUrl });   // the demo has no file store: the photo itself, so it is still there after a reload
  if (navigator && navigator.onLine === false) return Promise.reject(new Error('signal'));
  var b = atob(String(dataUrl).split(',')[1] || ''), a = new Uint8Array(b.length); for (var i = 0; i < b.length; i++) a[i] = b.charCodeAt(i);
  var blob = new Blob([a], { type: 'image/jpeg' });
  var path = 'jobs/' + String(jobId).replace(/[^A-Za-z0-9._-]+/g, '-') + '/photos/p' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6) + '.jpg';
  return NB.sb.storage.from('job-docs').upload(path, blob, { contentType: 'image/jpeg', upsert: false }).then(function (r) {
    if (r && r.error) throw new Error(r.error.message || 'upload'); dpCache[path] = { url: URL.createObjectURL(blob), at: Date.now() }; return { path: path };
  });
};
WS.JOB_PHOTO_LIMIT = 700000;   // a job keeps its photos small, like the live system
/* VIDEOS on defects and advisories, like the live system (4 Dec): clips of up to 60 seconds. The demo has no file store, so a
   clip is kept in this browser's own database and plays on this device; the job keeps only { path: 'idb:<id>', kind, dur }. */
WS.VIDEO_MAX_SECS = 60;
WS.VIDEO_MAX_BYTES = 50 * 1024 * 1024;
WS.VIDEO_STOP_BYTES = 45 * 1024 * 1024;   // the recorder stops itself here and keeps what it has (6 Dec, like live)
WS.VIDEO_META_MS = 5000;
(function () {
  function vlen(n) { n = +n; if (!isFinite(n) || n < 0) return ''; n = Math.round(n); return Math.floor(n / 60) + ':' + ('0' + (n % 60)).slice(-2); }
  function vext(type) { type = String(type || ''); return /quicktime/.test(type) ? 'mov' : /webm/.test(type) ? 'webm' : 'mp4'; }
  WS.videoSize = function (n) { n = +n || 0; return n >= 1048576 ? (n / 1048576).toFixed(1) + 'MB' : Math.max(1, Math.round(n / 1024)) + 'KB'; };
  function vlenTxt(p) { return p.dur > 0 ? ' (' + vlen(p.dur) + ')' : p.dur === null ? ' (length not known)' : ''; }
  WS.videoType = function (type, name) {   // the three kinds the live store takes, like live
    type = String(type || '').toLowerCase().split(';')[0].trim(); name = String(name || '').toLowerCase();
    if (type === 'video/mp4' || type === 'video/x-m4v' || (!type && /\.(mp4|m4v)$/.test(name))) return 'video/mp4';
    if (type === 'video/quicktime' || (!type && /\.mov$/.test(name))) return 'video/quicktime';
    if (type === 'video/webm' || (!type && /\.webm$/.test(name))) return 'video/webm';
    return '';
  };
  WS.videoLen = vlen;
  if (typeof document !== 'undefined' && !document.getElementById('vclipCss')) {
    var vcss = document.createElement('style'); vcss.id = 'vclipCss';
    vcss.textContent = '.vclip{display:inline-flex;flex-direction:column;align-items:flex-start;gap:2px;vertical-align:top}' +
      '.vclip video{width:180px;height:120px;border-radius:10px;background:#000;border:1px solid var(--line,#ccc);object-fit:contain}' +
      '.vclip .vprint{display:none}.vclip small{font-size:10px}' +
      '@media print{.vclip video,.vclip small,.vclip .vwait,.vclip .vrm{display:none!important}.vclip .vprint{display:inline!important;font-size:12px}}';
    (document.head || document.documentElement).appendChild(vcss);
  }
  function vdb(mode, fn) {
    return new Promise(function (res, rej) {
      var r = indexedDB.open('workshop-demo-videos', 1);
      r.onupgradeneeded = function () { if (!r.result.objectStoreNames.contains('v')) r.result.createObjectStore('v', { keyPath: 'id' }); };
      r.onerror = function () { rej(r.error); };
      r.onsuccess = function () { var db = r.result, t = db.transaction('v', mode), out, rq = fn(t.objectStore('v')); if (rq) rq.onsuccess = function () { out = rq.result; };
        t.oncomplete = function () { db.close(); res(out); }; t.onerror = t.onabort = function () { db.close(); rej(t.error); }; };
    });
  }
  var urls = {};
  WS.demoVideoAdd = function (blob, meta, by) {
    var type = WS.videoType(blob && blob.type); if (!type) return Promise.reject(new Error('This kind of video cannot be added.'));
    if (blob.size > WS.VIDEO_MAX_BYTES) return Promise.reject(new Error('That video is ' + WS.videoSize(blob.size) + ', too big to send.'));
    if (blob.type !== type) blob = new Blob([blob], { type: type });
    var d0 = meta && meta.dur, dur = isFinite(d0) && d0 > 0 ? Math.round(d0) : null;
    var id = 'dv' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
    return vdb('readwrite', function (st) { return st.put({ id: id, blob: blob }); }).then(function () {
      return { path: 'idb:' + id, kind: 'video', dur: dur, size: blob.size, type: blob.type, at: WS.nowStamp ? WS.nowStamp() : new Date().toISOString(), by: by || '' };
    });
  };
  function vurl(path) {
    var id = String(path).replace(/^idb:/, ''); if (urls[id]) return Promise.resolve(urls[id]);
    return vdb('readonly', function (st) { return st.get(id); }).then(function (e) { if (e && e.blob) urls[id] = URL.createObjectURL(e.blob); return urls[id] || ''; }, function () { return ''; });
  }
  WS.storeVideoHtml = function (p, rmKey, idx) {
    var len = vlenTxt(p), rm = rmKey ? '<button type="button" class="btn alt sm vrm" data-dvrm="' + WS.esc(rmKey) + '" data-dvid="' + WS.esc(p.path || '') + '">Remove video</button>' : '';
    return p.path ? '<span class="vclip"><video data-dvx="' + WS.esc(p.path) + '" controls playsinline preload="metadata" aria-label="defect video"></video>' +
      '<small class="muted">Video' + len + '</small><span class="vprint">Video attached' + len + '</span>' + rm + '</span>' : '';
  };
  /* a video taken off: let go of it in this browser too */
  WS.demoVideoDrop = function (path) { var id = String(path || '').replace(/^idb:/, ''); if (urls[id]) { try { URL.revokeObjectURL(urls[id]); } catch (e) { } delete urls[id]; } return vdb('readwrite', function (st) { return st['delete'](id); }).catch(function () { }); };
  WS.fillStoreVideos = function (root) {
    ((root || document).querySelectorAll('video[data-dvx]:not([data-dpok])') || []).forEach(function (v) {
      v.setAttribute('data-dpok', '1');
      vurl(v.dataset.dvx).then(function (u) {
        if (u) { v.src = u; return; }
        var sm = v.parentNode && v.parentNode.querySelector('small'); if (sm) sm.textContent = 'Video (on the iPad that took it)';
      });
    });
  };
  WS.canRecordVideo = function () { return !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia && window.MediaRecorder); };
  WS.videoBtnHtml = function (key, d) {
    var lab = (d && (d.videos || []).length) ? '+ Add another video' : 'Add video';
    return WS.canRecordVideo() ? '<button type="button" class="btn alt sm" data-dvd="' + WS.esc(key) + '">' + lab + '</button>'
      : '<label class="btn alt sm">' + lab + '<input type="file" accept="video/*" capture="environment" data-dvf="' + WS.esc(key) + '" hidden></label>';
  };
  WS.videoFromFile = function (file, done) {
    if (!file) return;
    if (!/^video\//.test(file.type || '') && !/\.(mov|mp4|m4v|webm|3gp|3gpp|3g2|avi|mkv|wmv)$/i.test(file.name || '')) { WS.toast('That is not a video. Pick or record a video.', 'bad'); return; }
    var type = WS.videoType(file.type, file.name);
    if (!type) { WS.toast('This kind of video cannot be added. Record it in the app or with the iPad camera.', 'bad'); return; }
    if (file.size > WS.VIDEO_MAX_BYTES) { WS.toast('That video is ' + Math.round(file.size / 1048576) + 'MB, too big to send. Keep it to ' + WS.VIDEO_MAX_SECS + ' seconds and record it again.', 'bad'); return; }
    var blob = file.type === type ? file : new Blob([file], { type: type });
    /* its length: the player is put on the page (hidden, muted, inline) because an iPad only reads a video's length then. A
       length that never comes, or cannot be read, is "not known": the video is still taken on its size (6 Dec) */
    var v = document.createElement('video'), u = URL.createObjectURL(blob), fin = false, seek = false, tmo = null;
    v.muted = true; v.preload = 'metadata'; v.setAttribute('playsinline', ''); v.setAttribute('muted', ''); v.setAttribute('aria-hidden', 'true'); v.className = 'vmeta';
    v.style.cssText = 'position:fixed;left:0;top:0;width:2px;height:2px;opacity:0;pointer-events:none';
    var go = function (dur) {
      if (fin) return; fin = true; clearTimeout(tmo);
      v.onloadedmetadata = v.ondurationchange = v.onerror = null; v.removeAttribute('src'); try { v.load(); } catch (e) { } if (v.parentNode) v.parentNode.removeChild(v); URL.revokeObjectURL(u);
      var known = isFinite(dur) && dur > 0;
      if (known && dur > WS.VIDEO_MAX_SECS + 2) { WS.toast('That video is ' + vlen(dur) + ' long. Keep it to ' + WS.VIDEO_MAX_SECS + ' seconds: record a shorter one.', 'bad'); return; }
      done(blob, { dur: known ? dur : null });
    };
    var look = function () {
      var d = v.duration;
      if (isFinite(d) && d > 0) go(d);
      else if (d === Infinity && !seek) { seek = true; try { v.currentTime = 1e101; } catch (e) { } }   // a recorded webm says Infinity until it is read to the end
    };
    v.onloadedmetadata = look; v.ondurationchange = look;
    v.onerror = function () { go(NaN); };   // a format this browser cannot read: the size limit still holds
    tmo = setTimeout(function () { go(NaN); }, WS.VIDEO_META_MS);
    (document.body || document.documentElement).appendChild(v);
    v.src = u;
  };
  WS.recordVideo = function (done) {
    if (document.querySelector('.vrec')) return;   // already open: a second tap does nothing
    var max = WS.VIDEO_MAX_SECS, ov = document.createElement('div'), stream = null, rec = null, chunks = [], bytes = 0, t0 = 0, tm = null, blob = null, dur = 0, mime = '', why = '', prev = '', saving = false;
    ov.className = 'vrec';
    ov.style.cssText = 'position:fixed;inset:0;z-index:9999;background:#000;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:12px;padding:16px;color:#fff';
    ov.innerHTML = '<video id="vrLive" autoplay muted playsinline style="max-width:100%;max-height:62vh;border-radius:12px;background:#111"></video>' +
      '<div id="vrMsg" style="font-size:16px;font-weight:700;text-align:center">Starting the camera</div>' +
      '<div class="inline" style="gap:10px;flex-wrap:wrap;justify-content:center">' +
      '<button type="button" class="btn" id="vrGo" disabled>Start recording</button><button type="button" class="btn" id="vrStop" hidden>Stop</button>' +
      '<button type="button" class="btn" id="vrUse" hidden>Use this video</button><button type="button" class="btn alt" id="vrAgain" hidden>Record again</button>' +
      '<label class="btn alt" id="vrPick" hidden>Use the iPad camera instead<input type="file" accept="video/*" capture="environment" id="vrFile" hidden></label>' +
      '<button type="button" class="btn alt" id="vrX">Cancel</button></div>';
    document.body.appendChild(ov);
    var $v = function (id) { return ov.querySelector('#' + id); }, live = $v('vrLive'), msg = $v('vrMsg');
    function show(ids) { ['vrGo', 'vrStop', 'vrUse', 'vrAgain'].forEach(function (id) { $v(id).hidden = ids.indexOf(id) < 0; }); }
    function unprev() { live.removeAttribute('src'); if (prev) { try { URL.revokeObjectURL(prev); } catch (e) { } prev = ''; } }   // off the player first, then let go
    function end() { clearInterval(tm); if (rec && rec.state === 'recording') { rec.onstop = null; try { rec.stop(); } catch (e) { } } unprev(); if (stream) stream.getTracks().forEach(function (t) { t.stop(); }); ov.remove(); }
    function fallback(why) { msg.textContent = why + ' Use the iPad camera instead (' + max + ' seconds at most).'; show([]); $v('vrPick').hidden = false; }
    $v('vrX').onclick = end;
    $v('vrFile').onchange = function () { var f = this.files && this.files[0]; if (!f) return; end(); WS.videoFromFile(f, function (bl, m) { return done(bl, m, true); }); };
    var want = { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 720 }, frameRate: { ideal: 30, max: 30 } };
    navigator.mediaDevices.getUserMedia({ video: want, audio: true })
      .catch(function () { return navigator.mediaDevices.getUserMedia({ video: want }); })   // no microphone: video only
      .then(function (st) {
        stream = st; live.srcObject = st; msg.textContent = 'Point it at the problem, then Start recording. It stops by itself at ' + max + ' seconds.';
        $v('vrGo').disabled = false; show(['vrGo']);
      }, function () { fallback('The camera would not start in the app.'); });
    function stopFor(w) { if (rec && rec.state === 'recording') { why = w; rec.stop(); } }
    $v('vrGo').onclick = function () {
      // H.264 mp4 first (plays everywhere, the office laptops included), webm where that is all the browser makes
      rec = null; mime = '';
      WS.VIDEO_MIMES.forEach(function (m) {
        if (rec || !(MediaRecorder.isTypeSupported && MediaRecorder.isTypeSupported(m))) return;
        try { rec = new MediaRecorder(stream, { mimeType: m, videoBitsPerSecond: WS.VIDEO_BPS, audioBitsPerSecond: 64000 }); mime = m; } catch (e) { rec = null; }
      });
      if (!rec) { fallback('This iPad cannot record in the app.'); return; }
      chunks = []; bytes = 0; blob = null; why = '';
      rec.ondataavailable = function (e) {   // a piece every second, counted as it comes
        if (!e.data || !e.data.size) return;
        chunks.push(e.data); bytes += e.data.size;
        if (bytes >= WS.VIDEO_STOP_BYTES) stopFor('size');
      };
      rec.onstop = function () {
        clearInterval(tm); dur = Math.min(max, (Date.now() - t0) / 1000);
        var type = WS.videoType(rec.mimeType || mime) || WS.videoType(mime);
        if (!type) { fallback('This kind of video cannot be added.'); return; }
        blob = new Blob(chunks, { type: type }); chunks = [];
        if (!blob.size) { msg.textContent = 'Nothing was recorded. Try again.'; show(['vrGo']); return; }
        // the last check (a browser that hands the clip over in one piece is never stopped at 45MB): over the store's limit is refused
        if (blob.size > WS.VIDEO_MAX_BYTES) { msg.textContent = 'That clip is ' + WS.videoSize(blob.size) + ', too big to send. Record again and keep it shorter.'; blob = null; show(['vrAgain']); return; }
        live.srcObject = null; live.muted = false; live.controls = true; unprev(); prev = URL.createObjectURL(blob); live.src = prev;
        var secs = Math.round(dur);
        // its length, size and kind, so a real iPad can be checked (6 Dec)
        msg.textContent = 'Video, ' + vlen(dur) + ', ' + WS.videoSize(blob.size) + ', ' + vext(type) + '. ' + (why === 'size' ? 'Stopped at ' + secs + ' seconds, that is as big as a video can be. ' : why === 'time' ? 'Stopped at ' + max + ' seconds, that is as long as a video can be. ' : '') + 'Use it, or record again.';
        $v('vrUse').textContent = 'Use this video'; show(['vrUse', 'vrAgain']);
      };
      t0 = Date.now(); rec.start(1000); show(['vrStop']); msg.textContent = 'Recording 0:00 of ' + vlen(max);
      tm = setInterval(function () { var s = (Date.now() - t0) / 1000; msg.textContent = 'Recording ' + vlen(Math.min(s, max)) + ' of ' + vlen(max); if (s >= max) stopFor('time'); }, 250);
    };
    $v('vrStop').onclick = function () { stopFor(''); };
    $v('vrAgain').onclick = function () { unprev(); live.controls = false; live.muted = true; live.srcObject = stream; blob = null; msg.textContent = 'Ready. Start recording when you are.'; show(['vrGo']); };
    /* Use: the recorder stays open until the clip is safely kept on the iPad; if that fails (storage full) the clip is still
       here with Try again (6 Dec) */
    $v('vrUse').onclick = function () {
      var b = blob, d = dur; if (!b || saving) return;
      saving = true; show([]); msg.textContent = 'Keeping the video on this iPad...';
      Promise.resolve().then(function () { return done(b, { dur: d }); }).then(function () { saving = false; blob = null; end(); }, function (err) {
        saving = false; msg.textContent = 'The video could not be kept on this iPad' + (err && err.message ? ' (' + err.message + ')' : '') + '. It is still here: Try again, or record again.';
        $v('vrUse').textContent = 'Try again'; show(['vrUse', 'vrAgain']);
      });
    };
  };
  WS.VIDEO_BPS = 1500000;
  WS.VIDEO_MIMES = ['video/mp4;codecs=avc1.42E01E,mp4a.40.2', 'video/mp4;codecs=avc1', 'video/mp4', 'video/webm;codecs=vp8,opus', 'video/webm'];
})();
/* time off (a holiday planner, and so booking knows who is off that day).
   Kept on the technician: f.timeOff = [{ id, kind: Holiday | Sick | Other, from, to, hours (blank: the whole day), note, by, at }]. */
WS.TIME_OFF_KINDS = ['Holiday', 'Sick', 'Other'];
WS.dayHoursOf = function (f) { return +(f && f.dayHours) || +((WS.state.settings || {}).dayHours) || 8; };
WS.timeOff = function (fid, d) {
  var f = WS.fitter && WS.fitter(fid); if (!f || !d) return null;
  return (f.timeOff || []).filter(function (e) { return !e.removed && e.from <= d && d <= (e.to || e.from); })[0] || null;
};
WS.offHours = function (fid, d) {
  var e = WS.timeOff(fid, d); if (!e) return 0;
  var wd = WS.parse ? WS.parse(d).getDay() : 1; if (wd === 0 || wd === 6) return 0;
  var full = WS.dayHoursOf(WS.fitter(fid));
  return +e.hours > 0 ? Math.min(full, +e.hours) : full;
};
WS.capOn = function (f, d) { return Math.max(0, WS.dayHoursOf(f) - WS.offHours(f.id, d)); };
WS.offLabel = function (e) { return e ? e.kind + (+e.hours > 0 ? ' ' + e.hours + 'h' : '') : ''; };
WS.regText = function (v) { if (!v) return ''; var f = WS.fleetNo(v); return f ? (WS.fleetFirst(v) ? f + ' · ' + (v.reg || '') : (v.reg || '') + ' · ' + f) : (v.reg || v.fleetNo || ''); };
WS.fleetLead = function (v) { return WS.fleetFirst(v) ? '<span class="fno">' + WS.esc(WS.fleetNo(v)) + ' · </span>' : ''; };
WS.fleetTag = function (v) { var f = WS.fleetNo(v); return f && !WS.fleetFirst(v) ? '<span class="fno"> · ' + WS.esc(f) + '</span>' : ''; };
if (!document.getElementById('fnoCss')) { var fnoCss = document.createElement('style'); fnoCss.id = 'fnoCss'; fnoCss.textContent = '.fno{font:inherit;color:inherit;white-space:nowrap}'; document.head.appendChild(fnoCss); }

/* the parts a job is waiting for (partsdesk.js on the office, the iPad's Waiting on parts): j.partsWait */
WS.partsWaiting = function (j) { return (j && j.partsWait || []).filter(function (p) { return p.status !== 'arrived'; }); };

/* add a part a job is waiting for; the job goes to Waiting on parts */
WS.addPartsWait = function (j, part, by) {
  var name = String(part.name || '').trim().slice(0, 120);
  if (!j || !name) return null;
  var e = { id: 'pw' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5), name: name, partNo: String(part.partNo || '').trim().slice(0, 60), qty: Math.max(1, parseFloat(part.qty) || 1),
    note: String(part.note || '').trim().slice(0, 300), by: by || 'Office', at: WS.nowStamp(), status: 'waiting' };
  j.partsWait = (j.partsWait || []).concat([e]);
  if (j.status !== 'done' && j.status !== 'cancelled' && j.status !== 'qc') j.status = 'waiting_parts';
  WS.audit(j, e.by, 'Waiting on parts: ' + e.qty + ' x ' + e.name + (e.partNo ? ' (' + e.partNo + ')' : '') + (e.note ? '. ' + e.note : ''));
  return e;
};


window.WS = WS;
