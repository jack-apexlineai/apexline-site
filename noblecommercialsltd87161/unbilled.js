/* Work not billed yet (Jack, 8 Dec: the 2 to 8 Dec audit found about £16k of work done and not on an invoice).
   One list on Money, big and bold, of every bit of work that has not reached an invoice, each with its £ at the customer's
   rate and one tap to put it right:
     - time a technician logged on Other or Workshop maintenance with a reg in the note and no job: Make this a job
     - clinic time at a site with no customer picked: Link clinic site (Settings); a past clinic week not billed: Review it
     - jobs done (or waiting at QC) with no invoice: Add to invoice (raises it, then opens it) or Open job
     - jobs invoiced for fewer hours than were clocked or written up (labour jobs only, fixed prices are left out): Open job
   It reads what is there and changes nothing by itself. It never raises an invoice: only the button does, one job at a time.
   "Already billed elsewhere" puts a line away with who and when (Danielle billing by hand in Xero), and Put it back undoes it.
   A count on the Money menu says how many are waiting. Owner or See money only.
   Loaded before office3.js; money.js shows it as the View "Work not billed yet". */
(function () {
  var $ = WS.$, esc = WS.esc, O = WS.O;
  var FKEY = String(WS.KEY).split(':')[0] + ':unbilledFrom';
  var STATUS = { other: 'Other', maint: 'Workshop maintenance', assist: 'Assisting another tech', parts: 'Waiting on parts' };
  var showCleared = false;

  function r2(n) { return Math.round((+n || 0) * 100) / 100; }
  function ms(s) { return s ? WS.parse(s).getTime() : NaN; }
  function hm(s) { return String(s || '').slice(11, 16); }
  function fitters() { return ((WS.state.settings || {}).fitters) || []; }
  function me() { var u = WS.me && WS.me(); return (u && (((u.first || '') + ' ' + (u.last || '')).trim() || u.name)) || 'Office'; }
  function canSee() {
    var u = WS.me && WS.me();
    if (u) return !!(u.owner || (u.perms || {}).money);
    return !WS.can || WS.can('money');
  }
  /* the list put away lives in settings: only who can save settings (the owner, or Users and access) gets the tick and Put it back,
     like every other settings save; anyone else would see it undone at the next sync (8 Dec) */
  function setOk() { return !(window.NB && NB.canWrite) || !!NB.canWrite('settings', '_'); }
  /* each put-away is its own settings field, 'ubc:<key>' (review 8 Dec): reading never makes one, and a device with an older copy
     only sends the field it changed, so it can never wipe someone else's ticks */
  var UBC = 'ubc:';
  function cleared() { var s = WS.state.settings || {}, out = {}; Object.keys(s).forEach(function (k) { if (k.indexOf(UBC) === 0 && s[k]) out[k.slice(UBC.length)] = s[k]; }); return out; }
  function setCleared(k, v) { var s = WS.state.settings; if (!s) return; if (v) s[UBC + k] = v; else delete s[UBC + k]; }
  function rate(opId) { var rc = opId ? WS.rateFor(opId) : {}; var r = +rc.rate || +((WS.state.settings || {}).labourRate) || 0; return r * (1 - (+rc.discount || 0) / 100); }
  function fromDay() {
    var v = ''; try { v = localStorage.getItem(FKEY) || ''; } catch (e) { }
    return /^\d{4}-\d\d-\d\d$/.test(v) && v <= WS.day(0) ? v : WS.day(-14);
  }
  function clockHrs(j) {
    var now = Date.now();
    return r2((j.clockOns || []).reduce(function (s, c) { var a = ms(c.start), b = c.end ? ms(c.end) : now; return b > a ? s + (b - a) / 3600000 : s; }, 0));
  }
  function typedHrs(j) { return r2((j.work || []).reduce(function (s, w) { return s + (parseFloat(w.labour) || 0); }, 0)); }
  function regOf(j) { var v = j && WS.vehicle(j.vehicleId); return v ? v.reg : ''; }
  function opName(id) { var o = id && WS.operator(id); return o ? o.name : ''; }
  function live(i) { return i && !i.void && !i.cancelled && !i.deleted; }

  /* ---------------- what is not billed ---------------- */
  WS.unbilledItems = function () {
    var from = fromDay(), T = WS.day(0), out = [], now = Date.now(), jobs = WS.state.jobs || [];
    var invById = {}; (WS.state.invoices || []).forEach(function (i) { invById[i.id] = i; });
    var clocks = {};
    jobs.forEach(function (j) { if (j.clinic) return; (j.clockOns || []).forEach(function (c) { if (c.fitterId && c.start) (clocks[c.fitterId] = clocks[c.fitterId] || []).push([ms(c.start), c.end ? ms(c.end) : now]); }); });

    /* 1. day status time with a reg and no job */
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
          out.push({ key: 'st|' + f.id + '|' + p.start, kind: 'status', date: e.date, reg: v.reg, cust: opName(v.operatorId), hours: h, value: r2(h * rate(v.operatorId)),
            what: f.name + ' on ' + STATUS[p.k] + ' ' + hm(p.start) + ' to ' + hm(p.end) + (p.note ? ': "' + String(p.note).slice(0, 80) + '"' : ''),
            note: near ? near.no + ' is on this reg (' + WS.dateShort(near.date) + '): check it is not on there' : '',
            make: WS.canMakeJob(f.id, p) ? [f.id, e.date, p.start] : null, job: near ? near.id : '' });
        });
      });
    });

    /* 2. clinic time: a site with no customer, or a past week not billed */
    if (WS.clinicDrafts) WS.clinicDrafts().forEach(function (d) {
      if (!(d.hours > 0) || d.to < from) return;
      if (d.op && d.current) return;   // this week: billed from Clinic when the week ends
      out.push({ key: 'cl|' + d.id, kind: d.op ? 'clinic' : 'clinicnolink', date: d.week, reg: '', cust: d.op ? d.op.name : '', hours: d.hours,
        value: r2(d.hours * (d.op ? rate(d.op.id) : rate(''))),
        what: 'Clinic at ' + d.site + ', week of ' + WS.dateShort(d.week) + ': ' + d.lines.length + ' technician day' + (d.lines.length === 1 ? '' : 's'),
        note: d.op ? '' : 'No customer picked for this site, so it is not billed', draft: d.id, site: d.site });
    });

    jobs.forEach(function (j) {
      if (j.status === 'cancelled' || j.clinic) return;
      var inv = j.invoiceId ? invById[j.invoiceId] : null;
      /* 3. done or at QC with no invoice */
      if ((j.status === 'done' || j.status === 'qc') && !j.invoiceId) {
        if ((j.date || '') < from && !(j.qc && String(j.qc.at || '').slice(0, 10) >= from)) return;
        var q = WS.quoteJob(j), h = clockHrs(j), val = q.net > 0 ? q.net : r2(Math.max(h, typedHrs(j)) * rate(j.operatorId));
        if (!(val > 0) && !(h > 0)) return;
        out.push({ key: 'job|' + j.id, kind: j.status === 'qc' ? 'qc' : 'done', date: j.date, reg: regOf(j), cust: opName(j.operatorId), hours: h, value: r2(val),
          what: j.no + ' ' + (j.type || '') + (j.status === 'qc' ? ': waiting for Pass QC' : ': done, no invoice'), job: j.id, bill: j.status === 'done' });
        return;
      }
      /* 4. invoiced for fewer hours than were worked (labour jobs: a fixed price covers its own time) */
      if (!live(inv) || String(inv.date || '').slice(0, 10) < from) return;
      var fixed = 0, hourLines = 0;
      (inv.priceLines || []).forEach(function (l) {
        if (l.sundries || /^sundries$/i.test(l.name || '')) return;
        var p = l.priceId && WS.priceItem ? WS.priceItem(l.priceId) : null;
        if (p && /hour/i.test(p.unit || '')) hourLines += +l.qty || 0; else fixed++;
      });
      if (fixed) return;
      var billed = r2((+inv.hours || 0) + (+inv.outHours || 0) + hourLines), worked = Math.max(clockHrs(j), typedHrs(j)), gap = r2(worked - billed);
      if (!(gap >= 0.5)) return;
      out.push({ key: 'under|' + j.id, kind: 'under', date: String(inv.date).slice(0, 10), reg: regOf(j), cust: opName(j.operatorId), hours: gap, value: r2(gap * (+inv.rate || rate(j.operatorId))),
        what: j.no + ' billed ' + WS.hrs(billed) + ' on ' + inv.no + ', ' + WS.hrs(worked) + ' ' + (typedHrs(j) > clockHrs(j) ? 'written up' : 'clocked'), job: j.id });
    });

    var cl = cleared();
    out.forEach(function (x) { x.cleared = cl[x.key] || null; });
    return out.sort(function (a, b) { return b.value - a.value || String(a.date).localeCompare(String(b.date)); });
  };

  var memo = { at: 0, n: 0 };
  /* the count is worked out at most every 5 seconds, and again after any save on this device */
  var save0 = WS.save;
  if (save0) WS.save = function () { memo.at = 0; return save0.apply(this, arguments); };
  WS.unbilledCount = function () {
    if (Date.now() - memo.at < 5000) return memo.n;
    var n = 0; try { n = WS.unbilledItems().filter(function (x) { return !x.cleared; }).length; } catch (e) { n = 0; }
    memo = { at: Date.now(), n: n };
    return n;
  };
  var nc0 = O.navCountData;
  O.navCountData = function () {
    var c = nc0 ? nc0.apply(this, arguments) : {};
    if (canSee()) { var n = WS.unbilledCount(); if (n) c.money = (c.money || 0) + n; }
    return c;
  };

  /* ---------------- the screen ---------------- */
  var KIND = {
    status: ['Time on a status with a reg', 'warn'], clinicnolink: ['Clinic site not linked', 'bad'], clinic: ['Clinic week not billed', 'warn'],
    done: ['Done, no invoice', 'bad'], qc: ['Waiting for Pass QC', 'warn'], under: ['Billed under the hours', 'warn']
  };
  function btns(x) {
    var b = [];
    if (x.make) b.push('<button class="btn sm" type="button" data-ubmake="' + esc(x.make.join('|')) + '">Make this a job</button>');
    if (x.kind === 'clinicnolink') b.push('<button class="btn sm" type="button" data-ublink="1">Link clinic site</button>');
    if (x.kind === 'clinic' && O.clinicReview) b.push('<button class="btn sm" type="button" data-ubclinic="' + esc(x.draft) + '">Review and bill</button>');
    if (x.bill) b.push('<button class="btn sm" type="button" data-ubbill="' + esc(x.job) + '">Add to invoice</button>');
    if (x.job) b.push('<button class="btn sm alt" type="button" data-ubjob="' + esc(x.job) + '">Open job</button>');
    return b.join(' ');
  }
  function row(x) {
    var k = KIND[x.kind] || ['', ''];
    return '<div class="ub-row' + (x.cleared ? ' ub-done' : '') + '" data-ubkey="' + esc(x.key) + '">' +
      '<div class="ub-main"><div class="ub-top"><span class="ub-val">' + WS.money(x.value) + '</span>' + O.pill(k[0], k[1]) +
      (x.reg ? ' <span class="reg">' + esc(x.reg) + '</span>' : '') + (x.cust ? ' <b class="ub-cust">' + esc(x.cust) + '</b>' : '') + '</div>' +
      '<div class="ub-what">' + esc(x.what) + '</div>' +
      '<div class="muted sm">' + esc(WS.dateShort(x.date)) + (x.hours > 0 ? ' · ' + esc(WS.hrs(x.hours)) : '') + (x.note ? ' · <b style="color:var(--warn)">' + esc(x.note) + '</b>' : '') + '</div>' +
      (x.cleared ? '<div class="ub-by">Already billed elsewhere: ' + esc(x.cleared.by) + ', ' + esc(WS.dateShort(String(x.cleared.at).slice(0, 10))) + ' ' + esc(hm(x.cleared.at)) + '</div>' : '') +
      '</div><div class="ub-act">' + (x.cleared ? (setOk() ? '<button class="btn sm alt" type="button" data-ubback="' + esc(x.key) + '">Put it back</button>' : '')
        : btns(x) + (setOk() ? '<label class="ub-tick"><input type="checkbox" data-ubclear="' + esc(x.key) + '"> Already billed elsewhere</label>' : '')) + '</div></div>';
  }

  O.unbilledScreen = function () {
    if (!canSee()) return '<div class="card">' + O.empty('Nothing here for you.') + '</div>';
    var all = WS.unbilledItems(), open = all.filter(function (x) { return !x.cleared; }), done = all.filter(function (x) { return x.cleared; });
    var tot = r2(open.reduce(function (s, x) { return s + x.value; }, 0));
    memo = { at: Date.now(), n: open.length };   // the Money count matches the list just drawn
    return '<div class="card ub-head" id="ubHead"><div class="ub-big">' + (open.length ? WS.money0(tot) + ' of work not billed yet' : 'All work is billed') + '</div>' +
      '<div class="ub-sub">' + (open.length ? open.length + ' item' + (open.length === 1 ? '' : 's') + ', biggest first. Nothing here is billed until you press a button.' : 'Nothing found since ' + WS.dateShort(fromDay()) + '.') + '</div>' +
      '<div class="ub-from"><label>Since <input class="in" type="date" id="ubFrom" value="' + esc(fromDay()) + '" max="' + esc(WS.day(0)) + '"></label>' +
      (done.length ? '<button class="btn sm alt" type="button" id="ubShow">' + (showCleared ? 'Hide' : 'Show') + ' ' + done.length + ' billed elsewhere</button>' : '') + '</div></div>' +
      '<div class="card" id="ubList">' + (open.length ? open.map(row).join('') : O.empty('Nothing waiting to be billed.')) + '</div>' +
      (showCleared && done.length ? '<div class="card" id="ubDone"><h2 style="margin:0 0 6px">Billed elsewhere</h2>' + done.map(row).join('') + '</div>' : '');
  };

  O.wireUnbilled = function () {
    var back = function () { memo.at = 0; if (O.screen === 'money') O.render(); };
    var f = $('ubFrom');
    if (f) f.onchange = function () { if (/^\d{4}-\d\d-\d\d$/.test(this.value)) { try { localStorage.setItem(FKEY, this.value); } catch (e) { } back(); } };
    var sh = $('ubShow'); if (sh) sh.onclick = function () { showCleared = !showCleared; O.render(); };
    document.querySelectorAll('[data-ubmake]').forEach(function (b) { b.onclick = function () { var p = b.dataset.ubmake.split('|'); WS.makeJobForm(p[0], p[1], p[2], back); }; });
    document.querySelectorAll('[data-ublink]').forEach(function (b) {
      b.onclick = function () { O.go('settings'); setTimeout(function () { var el = $('ciLink'); if (el) el.scrollIntoView({ block: 'start' }); }, 60); };
    });
    document.querySelectorAll('[data-ubclinic]').forEach(function (b) { b.onclick = function () { O.clinicReview(b.dataset.ubclinic); }; });
    document.querySelectorAll('[data-ubbill]').forEach(function (b) {
      b.onclick = function () {
        var j = WS.job(b.dataset.ubbill);
        if (!j || j.invoiceId) { WS.toast('That job has an invoice already.', ''); back(); return; }
        // review 8 Dec: raising an invoice (and sending it to Xero) is never one tap
        var q = WS.quoteJob(j), xs = !!(WS.XERO_LINK && WS.xeroOk && WS.xeroOk() && WS.state.settings.xero && WS.state.settings.xero.autoSend);
        if (!confirm('Raise invoice for ' + WS.money(q.total || 0) + (xs ? ' and send to Xero?' : '?') + '\n\n' + j.no + (regOf(j) ? ', ' + regOf(j) : '') + (opName(j.operatorId) ? ', ' + opName(j.operatorId) : ''))) return;
        O.createInvoice(j); memo.at = 0;
      };
    });
    document.querySelectorAll('[data-ubjob]').forEach(function (b) { b.onclick = function () { O.jobCard(b.dataset.ubjob); }; });
    document.querySelectorAll('[data-ubclear]').forEach(function (c) {
      c.onchange = function () {
        if (!this.checked) return;
        if (!setOk()) { this.checked = false; WS.toast('Only the owner, or someone with Users and access, can put work away as billed elsewhere.', 'bad'); return; }
        var k = this.dataset.ubkey || this.dataset.ubclear, x = WS.unbilledItems().filter(function (i) { return i.key === k; })[0];
        if (!x || !confirm('Put this away as already billed elsewhere?\n\n' + WS.money(x.value) + ': ' + x.what + '\n\nIt comes off this list with your name. Put it back undoes it.')) { this.checked = false; return; }
        setCleared(k, { by: me(), at: WS.nowStamp(), value: x.value, what: String(x.what).slice(0, 160) });
        WS.save(); WS.toast('Put away: billed elsewhere.', 'ok'); back();
      };
    });
    document.querySelectorAll('[data-ubback]').forEach(function (b) {
      b.onclick = function () { if (!setOk()) { WS.toast('Only the owner, or someone with Users and access, can put work back.', 'bad'); return; } setCleared(b.dataset.ubback, null); WS.save(); WS.toast('Back on the list.', 'ok'); back(); };
    });
  };

  var css = document.createElement('style');
  css.textContent = '.ub-head{border-left:6px solid var(--bad)}.ub-big{font-size:26px;font-weight:800;color:var(--ink);line-height:1.2}' +
    '.ub-sub{font-size:16px;font-weight:700;margin-top:4px}.ub-from{display:flex;gap:10px;align-items:center;flex-wrap:wrap;margin-top:10px;font-size:15px}' +
    '.ub-row{display:flex;gap:12px;align-items:center;flex-wrap:wrap;padding:12px 0;border-top:1px solid var(--line)}.ub-row:first-child{border-top:0}' +
    '.ub-main{flex:1 1 320px;min-width:0}.ub-top{display:flex;gap:8px;align-items:center;flex-wrap:wrap}.ub-val{font-size:20px;font-weight:800;color:var(--ink)}' +
    '.ub-cust{font-size:15px}.ub-what{font-size:16px;font-weight:700;margin:4px 0 2px}.ub-act{display:flex;gap:8px;align-items:center;flex-wrap:wrap}' +
    '.ub-tick{display:flex;gap:6px;align-items:center;font-size:14px;cursor:pointer}.ub-done{opacity:.7}.ub-by{font-size:14px;font-weight:700;margin-top:4px}' +
    '.mbar-ub{display:flex;align-items:center;gap:12px;flex-wrap:wrap;border-left:6px solid var(--bad)}.mbar-ub b{font-size:20px;font-weight:800}';
  document.head.appendChild(css);
})();
