/* Money not invoiced (8 Dec audit: a week's work found done and never invoiced; 11 Dec: made a live screen).
   Home shows "£X of work not invoiced yet. See breakdown?" to the owner and whoever can see money (never a technician), hidden
   at £0. The breakdown has one section per leak, one row each: job, reg, customer, technician, date, hours, £, why it is
   flagged and the one thing the office does to clear it. Tap a row to open the job, or the technician's day.
   The total counts only these (each bit of time once, never in two sections):
     a. Clinic time at a site with no customer linked, or linked and past its week with no clinic invoice (this week is
        billed when the week ends). The customer's rate when linked, else the default rate.
     b. Jobs done and priced with no invoice raised.
     c. Hours typed in a write-up above the hours clocked on that line (the bill uses the clocked hours), and job time
        clocked on no line by a technician whose rectified lines bill nothing.
     d. Extra work approved by nobody: an approval still Sent on a finished job, for more hours than the job bills.
     e. Work held where it cannot bill: a job with no fitter (work written up, time clocked), or a cancelled job with work
        done and clocked.
   To check, listed with no £ in the total: time on a day status (Other, Workshop maintenance) with a reg in the note, a
   clinic site whose customer is only a guess, clinic before clinic billing starts, invoices showing DELETED or VOIDED in
   Xero that a job still points at, invoices for fewer hours than worked, cancelled jobs with time clocked, done at £0, and
   approvals never answered.
   It reads what is there and changes nothing by itself: no billing, no job and no setting moves unless a button is pressed.
   "Done in Xero" takes a row off with who and when (work invoiced by hand in Xero); Undo puts it back; both stay on the
   list of what was done, so nothing is lost. Kept in settings, one field a row ('ubc:<key>'), so two people never wipe
   each other's. Owner or See money only, and the button only for who can save settings.
   Loaded before office3.js; money.js shows it as the View "Money not invoiced". */
(function () {
  var $ = WS.$, esc = WS.esc, O = WS.O;
  var FKEY = String(WS.KEY).split(':')[0] + ':unbilledFrom';
  var STATUS = { other: 'Other', maint: 'Workshop maintenance', assist: 'Assisting another tech', parts: 'Waiting on parts' };
  var showDone = false, showInt = false;

  function r2(n) { return Math.round((+n || 0) * 100) / 100; }
  function ms(s) { return s ? WS.parse(s).getTime() : NaN; }
  function hm(s) { return String(s || '').slice(11, 16); }
  function day(s) { return String(s || '').slice(0, 10); }
  function low(s) { return String(s || '').trim().toLowerCase(); }
  function line1(s) { return String(s || '').replace(/\s+/g, ' ').trim(); }
  function fitters() { return ((WS.state.settings || {}).fitters) || []; }
  function me() { var u = WS.me && WS.me(); return (u && (((u.first || '') + ' ' + (u.last || '')).trim() || u.name)) || 'Office'; }
  function canSee() {
    var u = WS.me && WS.me();
    if (u) return !!(u.owner || (u.perms || {}).money) && !((u.perms || {}).fitterOnly || (u.perms || {}).driverOnly || (u.perms || {}).screenOnly || u.role === 'Fitter' || u.role === 'Driver' || u.role === 'Screen');
    return !WS.can || WS.can('money');
  }
  WS.unbilledCanSee = canSee;
  /* only who can save settings (the owner, or Users and access) gets Done in Xero and Undo, like every other settings save */
  function setOk() { return !(window.NB && NB.canWrite) || !!NB.canWrite('settings', '_'); }
  var UBC = 'ubc:';
  /* a row's record: { by, at, what, log: [{ act: 'done' | 'undo', by, at }] }; from before 11 Dec: { by, at, value, what } */
  function recs() { var s = WS.state.settings || {}, out = {}; Object.keys(s).forEach(function (k) { if (k.indexOf(UBC) === 0 && s[k] && typeof s[k] === 'object') out[k.slice(UBC.length)] = s[k]; }); return out; }
  function logOf(r) { return r && Array.isArray(r.log) && r.log.length ? r.log : r && r.by ? [{ act: 'done', by: r.by, at: r.at }] : []; }
  function lastAct(r) { var l = logOf(r); return l.length ? l[l.length - 1].act : ''; }
  function isDone(r) { var a = lastAct(r); return a === 'done' || a === 'internal'; }   // internal (22 Dec): off the list too, never billed
  function isInternal(r) { return lastAct(r) === 'internal'; }
  /* from: the record the row shows now (its own, or an older one for its whole clinic week), so Undo keeps what went before */
  function mark(k, act, what, from, extra) {
    var s = WS.state.settings; if (!s) return;
    var r = s[UBC + k] || from || null, log = logOf(r).slice(-19), now = WS.nowStamp();
    var e = { act: act, by: me(), at: now }; if (extra && extra.reason) { e.reason = extra.reason; if (extra.note) e.note = extra.note; }
    log.push(e);
    var keep = {}; ['reason', 'note', 'hours', 'hoursBy', 'date', 'job', 'jobNo'].forEach(function (f) { if (extra && extra[f] != null) keep[f] = extra[f]; else if (r && r[f] != null && act !== 'internal') keep[f] = r[f]; });
    s[UBC + k] = Object.assign({ by: me(), at: now, what: String(what || (r && r.what) || '').slice(0, 160), log: log }, keep);
  }
  function rate(opId) { var rc = opId ? WS.rateFor(opId) : {}; var r = +rc.rate || +((WS.state.settings || {}).labourRate) || 0; return r * (1 - (+rc.discount || 0) / 100); }
  function fromDay() {
    var v = ''; try { v = localStorage.getItem(FKEY) || ''; } catch (e) { }
    return /^\d{4}-\d\d-\d\d$/.test(v) && v <= WS.day(0) ? v : WS.day(-14);
  }
  function clockSpans(j, fid) {
    var now = Date.now();
    return (j.clockOns || []).filter(function (c) { return c && c.start && (!fid || c.fitterId === fid); }).map(function (c) { return [ms(c.start), c.end ? ms(c.end) : now, c]; });
  }
  function hoursOf(sp) { return r2(sp.reduce(function (s, x) { return x[1] > x[0] ? s + (x[1] - x[0]) / 3600000 : s; }, 0)); }
  function clockHrs(j) { return hoursOf(clockSpans(j)); }
  function lastClock(j) { var d = ''; (j.clockOns || []).forEach(function (c) { if (!c) return; var x = day(c.end || c.start); if (x > d) d = x; }); return d; }
  function typedHrs(j) { return r2((j.work || []).reduce(function (s, w) { return s + (WS.workDeclined && WS.workDeclined(w) ? 0 : parseFloat(w.labour) || 0); }, 0)); }   // declined extra work is never charged
  function regOf(j) { var v = j && WS.vehicle(j.vehicleId); return v ? v.reg : ''; }
  function opName(id) { var o = id && WS.operator(id); return o ? o.name : ''; }
  function fname(fid) { var f = fid && WS.fitter(fid); return f ? f.name : ''; }
  function techsOf(j) {
    var n = [], add = function (x) { if (x && n.indexOf(x) < 0) n.push(x); };
    add(fname(j.fitterId)); (j.clockOns || []).forEach(function (c) { if (c) add(fname(c.fitterId)); });
    return n.join(', ');
  }
  function live(i) { return i && !i.void && !i.cancelled && !i.deleted; }
  function xeroGone(i) { return /^(DELETED|VOIDED)$/i.test(String(i && i.xeroStatus || '')); }
  /* the fitter a name on the sheet means: the whole name, or the first name when only one fitter has it */
  function fitterByName(n) {
    var k = low(n); if (!k) return null;
    var all = fitters(), x = all.filter(function (f) { return low(f.name) === k; })[0]; if (x) return x;
    var first = all.filter(function (f) { return low(f.name).split(/\s+/)[0] === k.split(/\s+/)[0]; });
    return first.length === 1 ? first[0] : null;
  }
  /* hours typed in a write-up, the way Pass QC reads them (billing.js): the fix first, then the note */
  function typedOn(x) {
    var a = WS.noteTime(x.fix), b = WS.noteTime(x.note);
    return a.h && (a.sure || !b.sure) ? a.h : b.h ? b.h : a.h;
  }
  /* the hours a Pass QC already saved on the job bills for this sheet line (0 when not passed at QC) */
  function billedOn(j, x) {
    var b = j.billing; if (!b || !(b.labour || []).length) return 0;
    var item = low(x.item); if (!item) return 0;
    return r2((b.labour || []).filter(function (l) { return low(l.desc).indexOf(item) === 0; }).reduce(function (s, l) { return s + (+l.hours || 0); }, 0));
  }
  function finished(j) { return j.status === 'done' || j.status === 'qc' || !!j.invoiceId; }
  function doneDay(j) { var q = j.qc && day(j.qc.at); return q && q > (j.date || '') ? q : (j.date || ''); }
  function hasDoneTask(j) { return (j.tasks || []).some(function (t) { return t && t.done; }); }
  function running(j) { return (j.clockOns || []).some(function (c) { return c && c.start && !c.end; }); }
  function endedHrs(j) { return hoursOf(clockSpans(j).filter(function (x) { return !!x[2].end; })); }
  /* a service on the job (an inspection, MOT, PMI, call out): the time clocked on the job is inside its price, so only the
     defect lines' own hours are charged. With no service, Pass QC charges the clocked time on a Workshop labour line */
  function serviceJob(j) {
    if (j.billing) return (j.billing.services || []).length > 0;
    var n = 0; try { n = WS.serviceDefaults ? WS.serviceDefaults(j).length : 0; } catch (e) { n = 0; }
    return n > 0 || /pmi|safety|mot|inspection|call ?out|breakdown|roadside/i.test(j.type || '');
  }
  function guessOps(site) {
    var w = String(site || '').trim().split(/\s+/), first = low(w[0]), two = low(w.slice(0, 2).join(' '));
    if (!first) return [];
    return (WS.state.operators || []).filter(function (o) {
      if (!o || !o.name) return false;
      var n = String(o.name).replace(/\b(ltd|limited|plc|llp)\b\.?/gi, '').trim(), parts = n.split(/\s+/).filter(Boolean);
      var ini = parts.map(function (p) { return p.charAt(0); }).join('').toLowerCase();
      return (first.length >= 2 && ini === first) || (w.length >= 2 && low(parts.slice(0, 2).join(' ')) === two);
    });
  }

  var SECT = [
    ['clinic', 'Clinic time not invoiced'],
    ['ready', 'Done and priced, no invoice raised'],
    ['writeup', 'Hours written up that the bill leaves out'],
    ['approval', 'Extra work sent for approval, never answered'],
    ['held', 'Work held where it cannot bill'],
    ['check', 'To check (not in the total)']
  ];
  WS.UB_SECTIONS = SECT;

  /* ---------------- what is not invoiced ---------------- */
  WS.unbilledItems = function () {
    var from = fromDay(), T = WS.day(0), out = [], jobs = WS.state.jobs || [];
    var invById = {}; (WS.state.invoices || []).forEach(function (i) { invById[i.id] = i; });
    var R = recs(), apBy = {};
    (WS.state.approvals || []).forEach(function (a) { if (a && a.jobId && low(a.status) === 'sent') (apBy[a.jobId] = apBy[a.jobId] || []).push(a); });
    function add(x) {
      x.value = x.sec === 'check' ? 0 : r2(x.value);
      x.hours = r2(x.hours);
      var r = R[x.key] || null;
      if (!r && x.alt && R[x.alt] && (!R[x.alt].at || x.date <= day(R[x.alt].at))) r = R[x.alt];   // a whole clinic week put away before 11 Dec: the days it knew of
      x.rec = r; x.cleared = isDone(r) ? r : null;
      out.push(x);
    }

    /* a. clinic */
    var unlinked = {};
    if (WS.clinicDrafts) WS.clinicDrafts().forEach(function (d) {
      if (d.op && d.current) return;   // this week: billed from Clinic when the week ends
      d.lines.forEach(function (l) {
        if (!(l.hours > 0) || l.date < from || l.date > T) return;
        if (!d.op) unlinked[low(d.site)] = d.site;
        add({ key: 'cln|' + l.key, alt: 'cl|' + d.id, sec: 'clinic', date: l.date, reg: '', cust: d.op ? d.op.name : '', techs: l.name, fid: l.fid, hours: l.hours,
          value: l.hours * (l.tr && WS.clinicTravelRate ? WS.clinicTravelRate() : rate(d.op ? d.op.id : '')), site: d.site,
          what: (l.tr ? (l.tr === 'to' ? 'Travel to the clinic at ' : 'Travel back from the clinic at ') : 'Clinic at ') + d.site + ': ' + (l.spans || []).join(', '),
          why: d.op ? 'Clinic week ended with no clinic invoice' + (l.already ? ' (part is on ' + l.alreadyOn + ')' : '') : 'The site is not linked to a customer, so it never reaches a clinic invoice',
          todo: d.op ? 'Clinic invoices: review the week and raise it.' : 'Link the site to its customer (add the customer if they are not on the system), then raise the week from Clinic invoices.',
          draft: d.op ? d.id : '', link: !d.op });
      });
    });
    Object.keys(unlinked).forEach(function (k) {
      var g = guessOps(unlinked[k]); if (!g.length) return;
      add({ key: 'guess|' + k, sec: 'check', date: T, reg: '', cust: g.map(function (o) { return o.name; }).join(' or '), techs: '', hours: 0, value: 0, site: unlinked[k],
        what: 'Clinic site "' + unlinked[k] + '"', why: 'The customer is only a guess from the name: ' + g.map(function (o) { return o.name; }).join(' or '),
        todo: 'Confirm which customer it is, then link the site.', link: true });
    });
    /* clinic before clinic billing starts, inside the dates shown */
    var go = WS.clinicFrom ? WS.clinicFrom() : '';
    if (go && go > from && WS.clinicLog) WS.clinicLog(from, WS.isoAdd(go, -1)).rows.forEach(function (r) {
      add({ key: 'clpre|' + r.key, sec: 'check', date: r.date, reg: '', cust: WS.clinicCustomer(r.site) ? WS.clinicCustomer(r.site).name : '', techs: r.name, fid: r.fid, hours: r.hours, value: 0, site: r.site,
        what: 'Clinic at ' + r.site + ': ' + r.spans.join(', '), why: 'Before clinic billing starts (' + WS.dateShort(go) + '), so no clinic invoice picks it up',
        todo: 'If it should be billed, set "Bill clinic work from" earlier in Settings, then raise it from Clinic invoices.' });
    });

    /* day status time with a reg and no job: to check (the reg is read from a note) */
    var clocks = {}, now = Date.now();
    jobs.forEach(function (j) { if (j.clinic) return; (j.clockOns || []).forEach(function (c) { if (c.fitterId && c.start) (clocks[c.fitterId] = clocks[c.fitterId] || []).push([ms(c.start), c.end ? ms(c.end) : now]); }); });
    fitters().forEach(function (f) {
      (f.dayLog || []).forEach(function (e) {
        if (!e || !e.date || e.date < from || e.date > T) return;
        (e.st || []).forEach(function (p) {
          if (!p || !STATUS[p.k] || !p.start || !p.end) return;
          var v = WS.regInNote(p.note); if (!v) return;
          if (WS.madeJobOf && WS.madeJobOf(f.id, p)) return;
          var a = ms(p.start), b = ms(p.end), busy = 0; if (!(b > a)) return;
          (clocks[f.id] || []).forEach(function (c) { var x = Math.max(a, c[0]), y = Math.min(b, c[1]); if (y > x) busy += y - x; });
          var h = r2(Math.max(0, b - a - busy) / 3600000); if (!(h >= 0.05)) return;
          var near = jobs.filter(function (j) { return j.vehicleId === v.id && j.status !== 'cancelled' && j.date && Math.abs(WS.daysBetween(j.date, e.date)) <= 3; })[0];
          add({ key: 'st|' + f.id + '|' + p.start, sec: 'check', date: e.date, reg: v.reg, cust: opName(v.operatorId), techs: f.name, fid: f.id, hours: h, value: 0,
            what: STATUS[p.k] + ' ' + hm(p.start) + ' to ' + hm(p.end) + (p.note ? ': "' + String(p.note).slice(0, 80) + '"' : ''),
            why: 'A reg in the note and no job clock then' + (near ? '. ' + near.no + ' is on this reg (' + WS.dateShort(near.date) + '): check the time is not on there' : ''),
            todo: 'Open the day and press Make this a job, or add the hours to the job.', make: WS.canMakeJob(f.id, p) ? [f.id, e.date, p.start] : null, job: near ? near.id : '' });
        });
      });
    });

    jobs.forEach(function (j) {
      if (!j || j.clinic) return;
      if (j.internal && j.internal.at) return;   // internal, not billed (22 Dec): its hours are internal hours, never on the list
      var inv = j.invoiceId ? invById[j.invoiceId] : null, reg = regOf(j), cust = opName(j.operatorId), rt = rate(j.operatorId);
      var base = { reg: reg, cust: cust, job: j.id, jobNo: j.no };
      function row(x) { add(Object.assign({}, base, x)); }

      /* Xero says the invoice is gone, the job still points at it */
      if (inv && xeroGone(inv) && day(inv.date) >= from) {
        row({ key: 'xdel|' + inv.id, sec: 'check', date: day(inv.date), techs: techsOf(j), hours: +inv.hours || 0, value: 0,
          what: j.no + ' ' + (j.type || ''), why: inv.no + ' (' + WS.money(+inv.net || 0) + ' before VAT) shows ' + String(inv.xeroStatus).toUpperCase() + ' in Xero and the job still points at it',
          todo: 'Check Xero: if it was not raised again by hand, raise it again.' });
      }

      if (j.status === 'cancelled') {
        var ch = endedHrs(j), lc = lastClock(j), why0 = j.cancelled && j.cancelled.reason ? ' (cancelled: "' + line1(j.cancelled.reason).slice(0, 60) + '")' : '';
        if (!(ch >= 0.01) || lc < from || inv) return;
        var dn = hasDoneTask(j);
        row({ key: 'cx|' + j.id, sec: dn ? 'held' : 'check', date: lc, techs: techsOf(j), hours: ch, value: ch * rt,
          what: j.no + ' ' + (j.type || '') + ' (cancelled)',
          why: (dn ? 'Cancelled, but work on it was done and clocked' : 'Cancelled with time clocked on it') + why0,
          todo: dn ? 'Reopen the job, Pass QC and invoice the work done.' : 'Bill it only if work was done: reopen the job, Pass QC and invoice.' });
        return;
      }

      /* e. no fitter: written up and clocked, held off every board so it never reaches QC */
      if (!j.fitterId && !finished(j) && !running(j) && hasDoneTask(j)) {
        var nh = clockHrs(j), nl = lastClock(j);
        if (nh >= 0.01 && nl >= from) {
          row({ key: 'nf|' + j.id, sec: 'held', date: nl, techs: techsOf(j), hours: nh, value: nh * rt,
            what: j.no + ' ' + (j.type || '') + ' (' + WS.statusLabel(j.status) + ', no fitter)',
            why: 'Work written up and clocked, but no fitter is set, so the job never reaches QC',
            todo: 'Set the fitter, move the job on and Pass QC.' });
          return;
        }
      }

      /* b. done and priced, no invoice */
      if (j.status === 'done' && !j.invoiceId && doneDay(j) >= from) {
        var q = WS.quoteJob(j);
        if (q.net > 0) row({ key: 'job|' + j.id, sec: 'ready', date: doneDay(j), techs: techsOf(j), hours: +q.hours || 0, value: q.net,
          what: j.no + ' ' + (j.type || ''), why: 'Done and priced: labour ' + WS.money(+q.labour || 0) + (q.fixedNet ? ', services ' + WS.money(q.fixedNet) : '') + (q.partsNet ? ', parts ' + WS.money(q.partsNet) : '') + '. No invoice raised',
          todo: 'Raise the invoice.', bill: true });
        else if (clockHrs(j) > 0 || (j.billing && (j.billing.services || []).length)) row({ key: 'zero|' + j.id, sec: 'check', date: doneDay(j), techs: techsOf(j), hours: clockHrs(j), value: 0,
          what: j.no + ' ' + (j.type || ''), why: 'Done, priced at ' + WS.money(0), todo: 'Open billing, price the work, then invoice.' });
      }

      /* d. an approval never answered on a finished job */
      var sentA = apBy[j.id] || [];
      var inD = false;
      if (sentA.length && finished(j) && (!inv || live(inv)) && doneDay(j) >= from) {
        var billedH = inv ? r2((+inv.hours || 0) + (+inv.outHours || 0)) : r2(+WS.quoteJob(j).hours || 0);
        var est = r2(sentA.reduce(function (t, a) { return t + (+a.estHours || 0); }, 0)), extra = r2(est - billedH), a0 = sentA[0];
        inD = extra >= 0.05;
        row({ key: 'ap|' + sentA.map(function (a) { return a.id; }).join('+'), sec: inD ? 'approval' : 'check', date: doneDay(j), techs: techsOf(j), hours: Math.max(0, extra), value: Math.max(0, extra) * rt,
          what: j.no + ': ' + sentA.map(function (a) { return '"' + line1(a.title).slice(0, 80) + '"'; }).join(', ') + ' for ' + WS.hrs(est),
          why: 'Sent ' + WS.dateShort(day(a0.sentAt || a0.raisedAt)) + ' and never answered. The job ' + (inv ? 'was invoiced for ' : 'bills ') + WS.hrs(billedH) + ' of labour',
          todo: inD ? 'Chase the answer, mark it Approved, then bill the ' + WS.hrs(est) + ' approved.' : 'Chase the answer and mark it on the approval.' });
      }

      /* c. write-up hours above the clocked hours on the line, and clocked time on no line where the lines bill nothing.
         Only what the bill does not already carry: on a job with no service the clocked time is charged (Workshop labour), so
         a write-up counts only past the time clocked; once Pass QC is saved, never past the labour hours it holds */
      if (!inD && !j.invoiceId && WS.sheetLines && (lastClock(j) || j.date || '') >= from) {
        var act = lastClock(j) || j.date || '', svc = serviceJob(j), cand = [], typedBy = {}, zeroBy = {}, workH = 0;
        WS.sheetLines(j).filter(function (x) { return x.kind === 'D' && x.done; }).forEach(function (x) {
          var typed = typedOn(x), clk = +x.clocked || 0, billed = Math.max(clk, billedOn(j, x)), gap = r2(typed - billed);
          workH += Math.max(typed, clk);
          var f = fitterByName(x.by) || (x.task ? (j.clockOns || []).filter(function (c) { return c && c.task === x.task; }).map(function (c) { return WS.fitter(c.fitterId); })[0] : null);
          var fid = f ? f.id : '';
          if (gap >= 0.05) {
            typedBy[fid] = r2((typedBy[fid] || 0) + gap);
            cand.push({ key: 'wu|' + j.id + '|' + x.key, fid: fid, techs: f ? f.name : x.by || '', hours: gap,
              what: j.no + ' ' + x.item + (x.fix ? ': ' + line1(x.fix).slice(0, 60) : ''),
              why: 'Written up as ' + WS.hrs(typed) + ', clocked ' + WS.hrs(clk) + ' on the line: the bill uses the clocked time',
              todo: 'At Pass QC put the written up hours on this line.' });
          } else if (!(typed > 0) && !(billed > 0) && fid) zeroBy[fid] = (zeroBy[fid] || 0) + 1;
        });
        var genBy = {};
        clockSpans(j).forEach(function (s) { if (s[2].task || !s[2].end || !(s[1] > s[0])) return; var k = s[2].fitterId || ''; genBy[k] = r2((genBy[k] || 0) + (s[1] - s[0]) / 3600000); });
        if (svc) Object.keys(zeroBy).forEach(function (fid) {
          var gen = genBy[fid] || 0, left = r2(gen - (typedBy[fid] || 0));
          if (!(left >= 0.05)) return;
          cand.push({ key: 'wg|' + j.id + '|' + fid, fid: fid, techs: fname(fid), hours: left,
            what: j.no + ': ' + fname(fid) + ' clocked ' + WS.hrs(gen) + ' on the job, on no line',
            why: 'Rectified ' + zeroBy[fid] + ' line' + (zeroBy[fid] === 1 ? '' : 's') + ' with no hours, so they bill nothing and the clocked time is on no line',
            todo: 'Ask ' + (fname(fid).split(/\s+/)[0] || 'the technician') + ' how the time splits over the lines, then put those hours on them at Pass QC.' });
        });
        /* what the bill already carries comes off, the biggest lines first */
        var cover = 0;
        if (j.billing) {
          var genAll = 0; Object.keys(genBy).forEach(function (k) { genAll += genBy[k]; });
          var billedL = r2((j.billing.labour || []).reduce(function (t, l) { return t + (+l.hours || 0); }, 0)), sumC = r2(cand.reduce(function (t, c) { return t + c.hours; }, 0));
          cover = Math.max(0, r2(sumC - Math.max(0, r2(workH + (svc ? genAll : 0) - billedL))));
        }
        cand.sort(function (a, b) { return b.hours - a.hours; });
        if (!svc && !j.billing) {   // the clocked time on the job is charged: each technician's write-up counts past his own clocked time
          var offBy = {}; Object.keys(genBy).forEach(function (k) { offBy[k] = genBy[k]; });
          cand.forEach(function (c) { var o = Math.min(c.hours, offBy[c.fid] || 0); offBy[c.fid] = r2((offBy[c.fid] || 0) - o); c.hours = r2(c.hours - o); });
        }
        cand.forEach(function (c) { var o = Math.min(c.hours, cover); cover = r2(cover - o); c.hours = r2(c.hours - o); });
        cand.forEach(function (c) {
          if (!(c.hours >= 0.05)) return;
          row({ key: c.key, sec: 'writeup', date: act, techs: c.techs, fid: c.fid, hours: c.hours, value: c.hours * rt, what: c.what, why: c.why, todo: c.todo });
        });
      }

      /* invoiced for fewer hours than worked (labour only jobs): to check */
      if (!live(inv) || xeroGone(inv) || day(inv.date) < from) return;
      var fixed = 0, hourLines = 0;
      (inv.priceLines || []).forEach(function (l) {
        if (l.sundries || l.note || /^sundries$/i.test(l.name || '')) return;
        var p = l.priceId && WS.priceItem ? WS.priceItem(l.priceId) : null;
        if (p && /hour/i.test(p.unit || '')) hourLines += +l.qty || 0; else fixed++;
      });
      if (fixed) return;
      var billed = r2((+inv.hours || 0) + (+inv.outHours || 0) + hourLines), worked = Math.max(clockHrs(j), typedHrs(j)), gap = r2(worked - billed);
      if (!(gap >= 0.5)) return;
      row({ key: 'under|' + j.id, sec: 'check', date: day(inv.date), techs: techsOf(j), hours: gap, value: 0,
        what: j.no + ' billed ' + WS.hrs(billed) + ' on ' + inv.no, why: WS.hrs(worked) + ' ' + (typedHrs(j) > clockHrs(j) ? 'written up' : 'clocked') + ', ' + WS.hrs(gap) + ' more than invoiced',
        todo: 'Check the job: if the time was customer work, raise a further invoice.' });
    });

    var order = {}; SECT.forEach(function (s, i) { order[s[0]] = i; });
    return out.sort(function (a, b) { return order[a.sec] - order[b.sec] || b.value - a.value || b.hours - a.hours || String(a.date).localeCompare(String(b.date)); });
  };

  /* the headline: the money in sections a to e, not done in Xero */
  WS.unbilledTotal = function (items) {
    var open = (items || WS.unbilledItems()).filter(function (x) { return !x.cleared && x.sec !== 'check'; });
    return { total: r2(open.reduce(function (s, x) { return s + x.value; }, 0)), n: open.length, hours: r2(open.reduce(function (s, x) { return s + x.hours; }, 0)) };
  };

  var memo = { at: 0, n: 0, total: 0 };
  /* worked out at most every 5 seconds, and again after any save on this device */
  var save0 = WS.save;
  if (save0) WS.save = function () { memo.at = 0; return save0.apply(this, arguments); };
  function sums() {
    if (Date.now() - memo.at < 5000) return memo;
    var t = { n: 0, total: 0 }; try { t = WS.unbilledTotal(); } catch (e) { t = { n: 0, total: 0 }; }
    memo = { at: Date.now(), n: t.n, total: t.total };
    return memo;
  }
  WS.unbilledCount = function () { return sums().n; };
  var nc0 = O.navCountData;
  O.navCountData = function () {
    var c = nc0 ? nc0.apply(this, arguments) : {};
    if (canSee()) { var n = WS.unbilledCount(); if (n) c.money = (c.money || 0) + n; }
    return c;
  };

  /* ---------------- home: the prompt ---------------- */
  O.unbilledPrompt = function () {
    if (!canSee()) return '';
    var t = sums();
    if (!(t.total >= 0.5)) return '';
    return '<div class="card ub-home" id="ubHome" role="button" tabindex="0" data-ubhome="1"><div class="ub-hbig">' + esc(WS.money0(t.total)) + ' of work not invoiced yet.</div>' +
      '<button class="btn" type="button" id="ubHomeGo" data-ubhome="1">See breakdown</button></div>';
  };
  var S = O.SCREENS, W = O.WIRE;
  if (S && S.home) {
    var home0 = S.home;
    S.home = function () { var h = home0.apply(this, arguments), p = ''; try { p = O.unbilledPrompt(); } catch (e) { p = ''; } return p + h; };
  }
  if (W && W.home) {
    var whome0 = W.home;
    W.home = function () {
      var r = whome0.apply(this, arguments);
      var el = $('ubHome');
      if (el) {
        var go = function () { memo.at = 0; O.go('unbilled'); window.scrollTo(0, 0); };
        el.onclick = go; el.onkeydown = function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go(); } };
      }
      return r;
    };
  }

  /* ---------------- the breakdown ---------------- */
  function btns(x) {
    var b = [];
    if (x.make) b.push('<button class="btn sm" type="button" data-ubmake="' + esc(x.make.join('|')) + '">Make this a job</button>');
    if (x.link) b.push('<button class="btn sm" type="button" data-ublink="1">Link clinic site</button>');
    if (x.draft && O.clinicReview) b.push('<button class="btn sm" type="button" data-ubclinic="' + esc(x.draft) + '">Review and bill</button>');
    if (x.bill) b.push('<button class="btn sm" type="button" data-ubbill="' + esc(x.job) + '">Raise invoice</button>');
    return b.join(' ');
  }
  function histText(r) {
    return logOf(r).map(function (l) { return (l.act === 'done' ? 'Done in Xero' : l.act === 'internal' ? 'Internal, not billed (' + (l.reason || '') + (l.note ? ': ' + l.note : '') + ')' : 'Undone') + ': ' + l.by + ', ' + WS.dateShort(day(l.at)) + ' ' + hm(l.at); }).join(' · ');
  }
  function row(x) {
    var chk = x.sec === 'check', opens = x.job ? 'job' : x.fid ? 'day' : '';
    return '<div class="ub-row' + (x.cleared ? ' ub-done' : '') + (opens ? ' ub-tap' : '') + '" data-ubkey="' + esc(x.key) + '"' +
      (opens === 'job' ? ' data-ubopen="' + esc(x.job) + '"' : opens === 'day' ? ' data-ubday="' + esc(x.fid + '|' + x.date) + '"' : '') + (opens ? ' role="button" tabindex="0"' : '') + '>' +
      '<div class="ub-main"><div class="ub-top">' + (chk ? '<span class="ub-val ub-nov">' + (x.hours > 0 ? esc(WS.hrs(x.hours)) : 'Check') + '</span>' : '<span class="ub-val">' + WS.money(x.value) + '</span>') +
      (x.jobNo ? ' <b class="ub-no">' + esc(x.jobNo) + '</b>' : '') + (x.reg ? ' <span class="reg">' + esc(x.reg) + '</span>' : '') + (x.cust ? ' <b class="ub-cust">' + esc(x.cust) + '</b>' : '') + '</div>' +
      '<div class="ub-what">' + esc(x.what) + '</div>' +
      '<div class="ub-meta">' + esc(WS.dateShort(x.date)) + (x.techs ? ' · ' + esc(x.techs) : '') + (!chk && x.hours > 0 ? ' · ' + esc(WS.hrs(x.hours)) : '') + '</div>' +
      '<div class="ub-why"><b>Why:</b> ' + esc(x.why) + '</div>' +
      '<div class="ub-todo"><b>Office:</b> ' + esc(x.todo) + '</div>' +
      (x.rec && logOf(x.rec).length ? '<div class="ub-by">' + esc(histText(x.rec)) + '</div>' : '') +
      '</div><div class="ub-act">' + (x.cleared ? (setOk() ? '<button class="btn sm alt" type="button" data-ubback="' + esc(x.key) + '">Undo</button>' : '')
        : btns(x) + (setOk() ? '<button class="btn sm ok" type="button" data-ubclear="' + esc(x.key) + '">Done in Xero</button> <button class="btn sm alt" type="button" data-ubint="' + esc(x.key) + '">Internal, not billable</button>' : '')) + '</div></div>';
  }

  /* Internal, not billable (22 Dec, George: "some of these we don't want to send to Xero ... like shunting in the yard ... the
     guys still get paid for it obviously, but it doesn't take it through as an invoice. It just goes as unprofitable hours").
     A reason (yard shunting, workshop maintenance, plant maintenance, or other with a note), kept like Done in Xero with who
     and when; a job's row also marks the job internal (j.internal), so it leaves the bill lists and can never be invoiced or
     go to Xero. Pay is untouched. Undo puts it back. Business, Per technician shows the hours and (the owner) what they cost. */
  WS.UB_REASONS = ['Yard shunting', 'Workshop maintenance', 'Plant maintenance', 'Other'];
  function hoursByOf(x) {
    var j = x.job && WS.job(x.job), by = {};
    if (j) (j.clockOns || []).forEach(function (c) { if (c && c.fitterId && c.start && c.end) { var h = (ms(c.end) - ms(c.start)) / 3600000; if (h > 0) by[c.fitterId] = r2((by[c.fitterId] || 0) + h); } });
    if (!Object.keys(by).length && x.fid && x.hours > 0) by[x.fid] = r2(x.hours);
    return by;
  }
  O.ubInternal = function (k, done) {
    if (!setOk()) { WS.toast('Only the owner, or someone with Users and access, can mark work internal.', 'bad'); return; }
    var x = WS.unbilledItems().filter(function (i) { return i.key === k; })[0]; if (!x) { if (done) done(); return; }
    var hb = hoursByOf(x), hs = r2(Object.keys(hb).reduce(function (a, f) { return a + hb[f]; }, 0)) || x.hours || 0;
    O.modal('Internal, not billable',
      '<div class="note" style="font-size:16px;margin-bottom:12px"><b>' + esc((x.jobNo ? x.jobNo + ' ' : '') + x.what) + '</b><div class="muted sm" style="margin-top:4px">' + esc(WS.hrs(hs)) + (x.techs ? ', ' + esc(x.techs) : '') +
      '. It comes off this list and is never invoiced or sent to Xero. The technicians are paid for it as usual; Business, Per technician shows it as internal hours.</div></div>' +
      '<div class="lb" style="font-size:16px;font-weight:800;margin-bottom:6px">Why</div>' + WS.UB_REASONS.map(function (r, i) {
        return '<label style="display:flex;gap:10px;align-items:center;padding:10px;border:2px solid var(--line);border-radius:10px;margin-bottom:8px;cursor:pointer;font-size:16px"><input type="radio" name="ubiWhy" value="' + esc(r) + '"' + (i ? '' : ' checked') + '> ' + esc(r) + '</label>';
      }).join('') +
      '<label class="f"><span class="lb">Note (needed for Other)</span><input class="in" id="ubiNote" maxlength="120" placeholder="Like: moving lorries for the yard"></label>',
      'Mark internal', function (mask) {
        var why = (mask.querySelector('input[name="ubiWhy"]:checked') || {}).value || '', note = ($('ubiNote').value || '').trim();
        if (!why) { WS.toast('Pick why.', 'bad'); return false; }
        if (why === 'Other' && !note) { WS.toast('Say what it was in the note.', 'bad'); $('ubiNote').focus(); return false; }
        var x2 = WS.unbilledItems().filter(function (i) { return i.key === k; })[0];
        if (!x2 || x2.cleared) { WS.toast('That row has just changed on another device.', 'bad'); O.closeModal(); if (done) done(); return false; }
        var j = x2.job && WS.job(x2.job);
        mark(k, 'internal', (x2.jobNo && x2.what.indexOf(x2.jobNo) !== 0 ? x2.jobNo + ' ' : '') + x2.what, x2.rec, { reason: why, note: note, hours: hs, hoursBy: hb, date: x2.date, job: j ? j.id : null, jobNo: x2.jobNo || null });
        if (j) { j.internal = { reason: why, note: note, by: me(), at: WS.nowStamp(), key: k }; WS.audit(j, me(), 'Internal, not billed: ' + why + (note ? ' (' + note + ')' : '')); }
        WS.save(); O.closeModal(); WS.toast('Internal, not billed: off the list. Undo puts it back.', 'ok'); if (done) done();
        return false;
      });
  };
  /* internal hours in the dates: the list (from the records, as marked) and the hours by technician; jobs booked internal too */
  WS.unbilledInternal = function (from, to) {
    var R = recs(), list = [], by = {}, seenJ = {};
    Object.keys(R).forEach(function (k) {
      var r = R[k]; if (!isInternal(r)) return;
      var dt = r.date || day(r.at); if (dt < from || dt > to) return;
      list.push({ key: k, rec: r, what: r.what, reason: r.reason || '', note: r.note || '', hours: +r.hours || 0, jobNo: r.jobNo || '', date: dt });
      if (r.job) seenJ[r.job] = 1;
      Object.keys(r.hoursBy || {}).forEach(function (f) { by[f] = r2((by[f] || 0) + (+r.hoursBy[f] || 0)); });
    });
    (WS.state.jobs || []).forEach(function (j) {
      if (!j || !j.internal || !j.internal.at || seenJ[j.id]) return;
      (j.clockOns || []).forEach(function (c) { var dt = day(c.start); if (!c || !c.fitterId || !c.end || dt < from || dt > to) return; var h = (ms(c.end) - ms(c.start)) / 3600000; if (h > 0) by[c.fitterId] = r2((by[c.fitterId] || 0) + h); });
    });
    return { list: list.sort(function (a, b) { return b.date.localeCompare(a.date); }), by: by };
  };
  O.unbilledScreen = function () {
    if (!canSee()) return '<div class="card">' + O.empty('Nothing here for you.') + '</div>';
    var all = WS.unbilledItems(), t = WS.unbilledTotal(all), done = all.filter(function (x) { return x.cleared && !isInternal(x.rec); }), ints = WS.unbilledInternal(fromDay(), WS.day(0)).list;
    memo = { at: Date.now(), n: t.n, total: t.total };   // the Money count and Home match the list just drawn
    var html = '<div class="card ub-head" id="ubHead"><div class="ub-big">' + (t.total > 0 ? WS.money0(t.total) + ' of work not invoiced yet' : 'All work is invoiced') + '</div>' +
      '<div class="ub-sub">' + (t.n ? t.n + ' item' + (t.n === 1 ? '' : 's') + ', ' + WS.hrs(t.hours) + ' behind it. Nothing here is billed until you press a button.' : 'Nothing found since ' + WS.dateShort(fromDay()) + '.') + '</div>' +
      '<div class="ub-from"><label>Since <input class="in" type="date" id="ubFrom" value="' + esc(fromDay()) + '" max="' + esc(WS.day(0)) + '"></label>' +
      (done.length ? '<button class="btn sm alt" type="button" id="ubShow">' + (showDone ? 'Hide' : 'Show') + ' ' + done.length + ' done in Xero</button>' : '') +
      (ints.length ? ' <button class="btn sm alt" type="button" id="ubShowInt">' + (showInt ? 'Hide' : 'Show') + ' ' + ints.length + ' internal, not billed (' + esc(WS.hrs(r2(ints.reduce(function (a, x) { return a + (x.hours || 0); }, 0)))) + ')</button>' : '') + '</div></div>';
    SECT.forEach(function (s) {
      var rows = all.filter(function (x) { return x.sec === s[0] && !x.cleared; });
      if (!rows.length) return;
      var sum = r2(rows.reduce(function (a, x) { return a + x.value; }, 0)), hrs = r2(rows.reduce(function (a, x) { return a + x.hours; }, 0));
      html += '<div class="card ub-sec" data-ubsec="' + s[0] + '"><div class="ub-sh"><h2>' + esc(s[1]) + '</h2><span class="ub-st">' +
        (s[0] === 'check' ? rows.length + ' to look at, no £ in the total' : WS.money(sum) + (hrs > 0 ? ' · ' + esc(WS.hrs(hrs)) : '')) + '</span></div>' + rows.map(row).join('') + '</div>';
    });
    if (showDone && done.length) html += '<div class="card ub-sec" id="ubDone"><div class="ub-sh"><h2>Done in Xero</h2></div>' + done.map(row).join('') + '</div>';
    if (showInt && ints.length) html += '<div class="card ub-sec" id="ubInt"><div class="ub-sh"><h2>Internal, not billed</h2><span class="ub-st">' + esc(WS.hrs(r2(ints.reduce(function (a, x) { return a + (x.hours || 0); }, 0)))) + ' of unprofitable hours, paid as usual, never sent to Xero</span></div>' +
      ints.map(function (x) {
        return '<div class="ub-row ub-done" data-ubikey="' + esc(x.key) + '"><div class="ub-main"><div class="ub-top"><span class="ub-val ub-nov">' + esc(WS.hrs(x.hours || 0)) + '</span>' + (x.jobNo ? ' <b class="ub-no">' + esc(x.jobNo) + '</b>' : '') + ' <b>' + esc(x.reason) + '</b></div>' +
          '<div class="ub-what">' + esc(x.what) + (x.note ? ' · ' + esc(x.note) : '') + '</div><div class="ub-by">' + esc(histText(x.rec)) + '</div></div>' +
          '<div class="ub-act">' + (setOk() ? '<button class="btn sm alt" type="button" data-ubback="' + esc(x.key) + '">Undo</button>' : '') + '</div></div>';
      }).join('') + '</div>';
    return html;
  };

  O.wireUnbilled = function () {
    var back = function () { memo.at = 0; if (O.screen === 'money') O.render(); };
    var f = $('ubFrom');
    if (f) f.onchange = function () { if (/^\d{4}-\d\d-\d\d$/.test(this.value)) { try { localStorage.setItem(FKEY, this.value); } catch (e) { } back(); } };
    var sh = $('ubShow'); if (sh) sh.onclick = function () { showDone = !showDone; O.render(); };
    var si = $('ubShowInt'); if (si) si.onclick = function () { showInt = !showInt; O.render(); };
    document.querySelectorAll('[data-ubint]').forEach(function (b) { b.onclick = function (e) { stop(e); O.ubInternal(b.dataset.ubint, back); }; });
    var stop = function (e) { if (e) e.stopPropagation(); };
    document.querySelectorAll('.ub-row button, .ub-row input, .ub-row a').forEach(function (b) { b.addEventListener('click', stop); b.addEventListener('keydown', stop); });
    document.querySelectorAll('.ub-tap').forEach(function (r) {
      var open = function () {
        if (r.dataset.ubopen) O.jobCard(r.dataset.ubopen);
        else if (r.dataset.ubday && O.techDay) { var p = r.dataset.ubday.split('|'); O.techDay(p[0], p[1]); }
      };
      r.onclick = open; r.onkeydown = function (e) { if (e.target === r && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); open(); } };
    });
    document.querySelectorAll('[data-ubmake]').forEach(function (b) { b.onclick = function (e) { stop(e); var p = b.dataset.ubmake.split('|'); WS.makeJobForm(p[0], p[1], p[2], back); }; });
    document.querySelectorAll('[data-ublink]').forEach(function (b) {
      b.onclick = function (e) { stop(e); O.go('settings'); setTimeout(function () { var el = $('ciLink'); if (el) el.scrollIntoView({ block: 'start' }); }, 60); };
    });
    document.querySelectorAll('[data-ubclinic]').forEach(function (b) { b.onclick = function (e) { stop(e); O.clinicReview(b.dataset.ubclinic); }; });
    document.querySelectorAll('[data-ubbill]').forEach(function (b) {
      b.onclick = function (e) {
        stop(e);
        var j = WS.job(b.dataset.ubbill);
        if (!j || j.invoiceId) { WS.toast('That job has an invoice already.', ''); back(); return; }
        // raising an invoice (and sending it to Xero) is never one tap
        var q = WS.quoteJob(j), xs = !!(WS.XERO_LINK && WS.xeroOk && WS.xeroOk() && WS.state.settings.xero && WS.state.settings.xero.autoSend);
        if (!confirm('Raise invoice for ' + WS.money(q.total || 0) + (xs ? ' and send to Xero?' : '?') + '\n\n' + j.no + (regOf(j) ? ', ' + regOf(j) : '') + (opName(j.operatorId) ? ', ' + opName(j.operatorId) : ''))) return;
        O.createInvoice(j); memo.at = 0;
      };
    });
    document.querySelectorAll('[data-ubclear]').forEach(function (b) {
      b.onclick = function (e) {
        stop(e);
        if (!setOk()) { WS.toast('Only the owner, or someone with Users and access, can mark work done in Xero.', 'bad'); return; }
        var k = b.dataset.ubclear, x = WS.unbilledItems().filter(function (i) { return i.key === k; })[0];
        if (!x) { back(); return; }
        if (!confirm('Done in Xero?\n\n' + (x.sec === 'check' ? '' : WS.money(x.value) + ': ') + x.what + '\n\nIt comes off the list with your name and the time. Undo puts it back.')) return;
        mark(k, 'done', (x.jobNo && x.what.indexOf(x.jobNo) !== 0 ? x.jobNo + ' ' : '') + x.what, x.rec);
        WS.save(); WS.toast('Done in Xero: off the list.', 'ok'); back();
      };
    });
    document.querySelectorAll('[data-ubback]').forEach(function (b) {
      b.onclick = function (e) {
        stop(e);
        if (!setOk()) { WS.toast('Only the owner, or someone with Users and access, can undo this.', 'bad'); return; }
        var k = b.dataset.ubback, x = WS.unbilledItems().filter(function (i) { return i.key === k; })[0], r0 = recs()[k];
        if (r0 && isInternal(r0) && r0.job) { var jj = WS.job(r0.job); if (jj && jj.internal && jj.internal.key === k) { jj.internal = null; WS.audit(jj, me(), 'Back to billable (was internal, not billed: ' + (r0.reason || '') + ')'); } }
        mark(k, 'undo', '', (x && x.rec) || r0); WS.save(); WS.toast('Back on the list.', 'ok'); back();
      };
    });
  };

  /* Book in: Internal, not billed up front (yard shunting, our own lorries), so the job never lands on Money not invoiced and
     is never invoiced; the job card says so, with Make it billable */
  function install() {
    var S0 = O.SCREENS, W0 = O.WIRE, sb0 = S0 && S0.bookin, wb0 = W0 && W0.bookin;
    if (sb0 && !sb0._int) {
      S0.bookin = function () {
        var h = sb0.apply(this, arguments), d = O.bookinDraft || {};
        var box = '<div class="f" id="bIntBox" style="margin:4px 0 12px"><label class="inline" style="gap:10px;font-size:16px;font-weight:700"><input type="checkbox" id="bInt"' + (d.internal ? ' checked' : '') + ' style="width:20px;height:20px"> Internal, not billed (our own work: never invoiced, still paid)</label>' +
          '<select class="in" id="bIntWhy" style="max-width:300px;margin-top:6px"' + (d.internal ? '' : ' hidden') + '>' + WS.UB_REASONS.filter(function (r) { return r !== 'Other'; }).map(function (r) { return '<option' + (d.internalWhy === r ? ' selected' : '') + '>' + esc(r) + '</option>'; }).join('') + '<option' + (d.internalWhy === 'Other' ? ' selected' : '') + '>Other</option></select></div>';
        var at = h.indexOf('<label class="f"><span class="lb">Notes for the fitter</span>');
        return at < 0 ? h : h.slice(0, at) + box + h.slice(at);
      };
      S0.bookin._int = true;
    }
    if (W0 && !(wb0 && wb0._int)) {
      W0.bookin = function () {
        var r = wb0 ? wb0.apply(this, arguments) : null, cb = $('bInt'), sel = $('bIntWhy'), go = $('bGo');
        if (cb) cb.onchange = function () { O.bookinDraft = O.bookinDraft || {}; O.bookinDraft.internal = cb.checked; if (sel) sel.hidden = !cb.checked; };
        if (sel) sel.onchange = function () { O.bookinDraft = O.bookinDraft || {}; O.bookinDraft.internalWhy = sel.value; };
        var g0 = go && go.onclick;
        if (go && g0) go.onclick = function () {
          var on = cb && cb.checked, why = sel ? sel.value : 'Other', n0 = WS.state.jobs.length;
          var res = g0.apply(this, arguments);
          if (on && WS.state.jobs.length > n0) {
            var j = WS.state.jobs[WS.state.jobs.length - 1];
            j.internal = { reason: why, note: '', by: me(), at: WS.nowStamp(), booked: true };
            WS.audit(j, me(), 'Booked as internal, not billed: ' + why);
            WS.save();
          }
          return res;
        };
        return r;
      };
      W0.bookin._int = true;
    }
    var jc0 = O.jobCard;
    if (jc0 && !jc0._int) {
      O.jobCard = function (id) {
        var r = jc0.apply(this, arguments), j = WS.job(id), mb = document.querySelector('.modal .mb');
        if (!j || !mb || $('jIntBox') || !(j.internal && j.internal.at)) return r;
        var i = j.internal;
        mb.insertAdjacentHTML('afterbegin', '<div class="flagbox" id="jIntBox" style="margin-bottom:12px;font-size:17px"><b style="font-size:19px">Internal, not billed</b>: ' + esc(i.reason || '') + (i.note ? ', ' + esc(i.note) : '') +
          '<div class="muted sm" style="margin-top:4px">Never invoiced or sent to Xero; paid as usual. ' + esc(i.by || '') + ', ' + esc(String(i.at || '').slice(0, 16).replace('T', ' ')) + '.</div>' +
          (setOk() ? '<button type="button" class="btn alt sm" id="jIntOff" style="margin-top:8px">Make it billable</button>' : '') + '</div>');
        if ($('jIntOff')) $('jIntOff').onclick = function () {
          if (!confirm('Make ' + j.no + ' billable again?\\n\\nIt goes back on Money not invoiced and can be invoiced.')) return;
          var k = j.internal && j.internal.key;
          j.internal = null; WS.audit(j, me(), 'Made billable again (was internal, not billed)');
          if (k && recs()[k] && isInternal(recs()[k])) mark(k, 'undo', '', recs()[k]);
          WS.save(); O.closeModal(); O.render(); O.jobCard(j.id); WS.toast(j.no + ' is billable again.', 'ok');
        };
        return r;
      };
      O.jobCard._int = true;
    }
  }
  var boot0 = O.boot;
  O.boot = function () { install(); return boot0.apply(this, arguments); };

  var css = document.createElement('style');
  css.textContent = '.ub-head{border-left:6px solid var(--bad)}.ub-big{font-size:28px;font-weight:800;color:var(--ink);line-height:1.2}' +
    '.ub-sub{font-size:17px;font-weight:700;margin-top:4px}.ub-from{display:flex;gap:10px;align-items:center;flex-wrap:wrap;margin-top:10px;font-size:16px}' +
    '.ub-sh{display:flex;justify-content:space-between;align-items:baseline;gap:10px;flex-wrap:wrap;margin-bottom:4px}.ub-sh h2{margin:0;font-size:21px;font-weight:800}.ub-st{font-size:19px;font-weight:800}' +
    '.ub-sec[data-ubsec="check"]{border-left:6px solid var(--warn)}' +
    '.ub-row{display:flex;gap:12px;align-items:center;flex-wrap:wrap;padding:12px 0;border-top:1px solid var(--line)}.ub-tap{cursor:pointer}.ub-tap:hover{background:rgba(0,0,0,.025)}' +
    '.ub-main{flex:1 1 360px;min-width:0}.ub-top{display:flex;gap:8px;align-items:center;flex-wrap:wrap}.ub-val{font-size:22px;font-weight:800;color:var(--ink)}.ub-nov{color:var(--warn)}' +
    '.ub-no{font-size:17px}.ub-cust{font-size:16px}.ub-what{font-size:17px;font-weight:700;margin:4px 0 2px}.ub-meta{font-size:15px;font-weight:700;color:var(--muted)}' +
    '.ub-why,.ub-todo{font-size:16px;margin-top:3px}.ub-todo b{color:var(--ink)}.ub-act{display:flex;gap:8px;align-items:center;flex-wrap:wrap}' +
    '.ub-done{opacity:.75}.ub-by{font-size:15px;font-weight:800;margin-top:4px}' +
    '.ub-home{display:flex;align-items:center;gap:14px;flex-wrap:wrap;border-left:6px solid var(--bad);cursor:pointer;margin-bottom:16px}.ub-hbig{font-size:24px;font-weight:800;color:var(--ink);flex:1 1 280px}';
  document.head.appendChild(css);
})();
