/* Daily sign-off of the hours (George, 3 Dec 15:17, video 55789: "there also needs to be like a section where we can sign this
   off day by day. So once we're happy with our hours and we've checked and there's no flaws, then we go bang, send it, because
   we're gonna be doing our wages from this").
   - Timesheets has a Signed off row under the week: each day shows Sign off, Signed (who and when) or Changed after sign-off.
   - Sign off opens the day for everyone: each technician's on site, on jobs and paid hours, and anything to look at first
     (still clocked on, no clock off, a very long day, an hour or more with nothing clocked, no hours and no time off on a
     weekday). Signing records who and when, and a copy of every technician's figures for that day.
   - A signed day is locked: Mend a day, or mending one of that day's job clock ons, asks for the owner's PIN and a reason,
     and the change goes on the sign-off's own log. Anything that still changes the day's figures (however it got there) shows
     as Changed after sign-off against the copy, so it is signed again before pay goes.
   - Fitter pay says how many days of the period are signed, and Send to the accountant asks first when some are not.
   Who may sign: the owner and anyone with Pay. Kept in signoffs, one record a day. */
(function () {
  var $ = WS.$, esc = WS.esc, O = WS.O, W = O.WIRE;
  function who() { var u = WS.me && WS.me(); return (u && (u.first ? u.first + (u.last ? ' ' + u.last : '') : u.name)) || 'Office'; }
  function r2(n) { return Math.round((+n || 0) * 100) / 100; }
  function techs() { return (WS.state.settings.fitters || []).filter(function (f) { return !f.inactive && (f.role || '') !== 'Driver' && !f.ownerUnpaid; }); }

  /* who signs off: the owner, and anyone the owner has given Pay (Danielle, 3 Dec 20:48: "Lilly signs them off then they come to
     me and George") */
  WS.canSignOff = function () {
    var u = WS.me && WS.me(); if (!u) return false;
    return !!(u.owner || (u.perms && u.perms.pay));
  };
  WS.signoff = function (d) { return (WS.state.signoffs || []).filter(function (s) { return s.date === d && !s.undone; })[0] || null; };

  /* each technician's figures for a day: what is signed, and what it is compared against afterwards */
  WS.dayFigures = function (d) {
    var out = {};
    techs().forEach(function (f) {
      var sp = WS.daySplit ? WS.daySplit(f, d) : { onSite: 0, lunch: 0 }, j = WS.jobTimeOn ? WS.jobTimeOn(f.id, d).total : 0;
      var g = WS.payDayOf && WS.payRulesOf && WS.payRulesOf(f) ? WS.payDayOf(f, d) : null;
      var off = WS.timeOff ? WS.timeOff(f.id, d) : null;
      if (!sp.onSite && !j && !off) return;
      /* signed hours are the pay function's hours (audit C10), not the lunch they happened to tap; pv marks the way it was worked out */
      out[f.id] = { onSite: r2(sp.onSite), jobs: r2(j), paid: g ? g.paid : WS.dayPaidHours ? WS.dayPaidHours(f, d) : r2(Math.max(sp.onSite - (sp.lunch || 0), j)), pv: 2, off: off ? off.kind + (off.hours ? ' ' + off.hours + 'h' : '') : '' };
    });
    return out;
  };
  /* what changed since it was signed: [{ f, was, now }] */
  WS.signoffDrift = function (d) {
    var s = WS.signoff(d); if (!s) return [];
    var now = WS.dayFigures(d), was = s.snap || {}, ids = {}, out = [];
    Object.keys(now).concat(Object.keys(was)).forEach(function (k) { ids[k] = 1; });
    Object.keys(ids).forEach(function (id) {
      var a = was[id] || {}, b = now[id] || {};
      var samePay = (a.pv || 1) === (b.pv || 1);   // signed before the 4 Dec pay fix: the paid hours were worked out the old way, not a change to the day
      if (Math.abs((a.onSite || 0) - (b.onSite || 0)) >= 0.01 || Math.abs((a.jobs || 0) - (b.jobs || 0)) >= 0.01 || (samePay && Math.abs((a.paid || 0) - (b.paid || 0)) >= 0.01) || (a.off || '') !== (b.off || ''))
        out.push({ f: WS.fitter(id) || { id: id, name: id }, was: a, now: b });
    });
    return out;
  };
  /* anything to look at before signing */
  WS.dayChecks = function (d) {
    var out = [], T = WS.day(0), wd = WS.parse(d).getDay(), anyone = false, figs = WS.dayFigures(d);
    Object.keys(figs).forEach(function (id) { if (figs[id].onSite || figs[id].jobs) anyone = true; });
    techs().forEach(function (f) {
      var e = WS.dayEntry ? WS.dayEntry(f, d) : null, sp = WS.daySplit ? WS.daySplit(f, d) : { onSite: 0 }, first = f.name;
      var open = (WS.state.jobs || []).filter(function (j) { return (j.clockOns || []).some(function (c) { return c.fitterId === f.id && !c.end && String(c.start).slice(0, 10) === d; }); });
      if (open.length) out.push({ f: f, what: 'still clocked on to ' + open.map(function (j) { return (WS.vehicle(j.vehicleId) || {}).reg || j.no; }).join(', ') });
      if (e && e.on && !e.off && d < T) out.push({ f: f, what: 'no clock off' });
      if (sp.onSite > 12) out.push({ f: f, what: 'on site ' + WS.hrs(sp.onSite) + ', a very long day' });
      if (WS.techDayBlocks && e && e.on) {
        var gap = WS.techDayBlocks(f.id, d).list.filter(function (b) { return b.k === 'gap'; }).reduce(function (s, b) { return s + (b.to - b.from) / 3600000; }, 0);
        if (gap >= 1) out.push({ f: f, what: WS.hrs(gap) + ' on site with nothing clocked' });
      }
      if (anyone && wd !== 0 && wd !== 6 && !figs[f.id] && d <= T) out.push({ f: f, what: 'no hours and no time off put in' });
    });
    return out;
  };

  O.signOffDay = function (d) {
    var s = WS.signoff(d), figs = WS.dayFigures(d), checks = WS.dayChecks(d), drift = WS.signoffDrift(d), ids = Object.keys(figs);
    var can = WS.canSignOff();
    var body =
      (s ? '<div class="' + (drift.length ? 'flagbox' : 'note') + '" id="soState" style="margin-bottom:10px"><b>' + (drift.length ? 'Changed after sign-off.' : 'Signed off') + '</b> ' +
        (drift.length ? 'Signed by ' + esc(s.by) + ' ' + esc(WS.whenUK(s.at)) + ', and ' + drift.length + ' technician' + (drift.length === 1 ? '\'s' : 's\'') + ' hours have changed since: ' + esc(drift.map(function (x) { return x.f.name; }).join(', ')) + '. Sign it again once checked.'
          : 'by ' + esc(s.by) + ', ' + esc(WS.whenUK(s.at)) + '.') + '</div>' : '') +
      (checks.length ? '<div class="flagbox" id="soChecks" style="margin-bottom:10px"><b>Look at these first:</b><ul style="margin:6px 0 0 18px;padding:0">' + checks.map(function (c) {
        return '<li><a href="#" data-sotd="' + esc(c.f.id) + '">' + esc(c.f.name) + '</a>: ' + esc(c.what) + '</li>'; }).join('') + '</ul></div>' : '<div class="muted sm" id="soChecks" style="margin-bottom:10px">Nothing to look at: nobody still clocked on, no missing clock offs, no long gaps.</div>') +
      (ids.length ? '<div class="tablewrap"><table class="tbl" id="soTbl"><thead><tr><th>Technician</th><th class="num">On site</th><th class="num">On jobs</th><th class="num">Paid hours</th><th>Time off</th></tr></thead><tbody>' + ids.map(function (id) {
        var f = WS.fitter(id), x = figs[id];
        return '<tr class="click" data-sotd="' + esc(id) + '"><td>' + esc(f.name) + '</td><td class="num mono">' + WS.hrs(x.onSite) + '</td><td class="num mono">' + WS.hrs(x.jobs) + '</td><td class="num mono b">' + WS.hrs(x.paid) + '</td><td>' + esc(x.off) + '</td></tr>';
      }).join('') + '</tbody></table></div>' : '<div class="muted">No hours on ' + esc(WS.dayName(d)) + '.</div>') +
      '<div class="hint" style="margin-top:10px">Tap a name to see the whole day. Signing off locks the day: changing it afterwards needs the owner\'s PIN and a reason.</div>' +
      (s && s.log && s.log.length ? '<div class="mt-log" style="margin-top:8px">' + s.log.slice(-6).map(function (l) { return '<div>' + esc(WS.whenUK(l.at)) + ' ' + esc(l.by) + ': ' + esc(l.what) + (l.why ? ' (' + esc(l.why) + ')' : '') + '</div>'; }).join('') + '</div>' : '');
    var label = can && (!s || drift.length) ? 'Sign off ' + WS.dow3(d) + ' ' + String(WS.dateShort(d)).replace(/^0/, '') : null;
    O.modal('Hours for ' + WS.dayLong(d), body, label, function () {
      if (checks.length && !window.confirm(checks.length + ' thing' + (checks.length === 1 ? '' : 's') + ' to look at on this day. Sign it off anyway?')) return;
      var rec = s || { id: 'so_' + d, date: d };
      rec.by = who(); rec.at = WS.nowStamp(); rec.snap = WS.dayFigures(d); delete rec.undone;
      rec.log = (rec.log || []).concat([{ at: rec.at, by: rec.by, what: s ? 'Signed off again' : 'Signed off' }]).slice(-30);
      if (!s) WS.state.signoffs = (WS.state.signoffs || []).concat([rec]);
      WS.save(); O.closeModal(); if (O.render) O.render();
      WS.toast(WS.dayName(d) + ' signed off.', 'ok');
    }, 'wide');
    document.querySelectorAll('[data-sotd]').forEach(function (a) { a.onclick = function (ev) { ev.preventDefault(); O.closeModal(); if (O.techDay) O.techDay(a.dataset.sotd, d); }; });
  };

  /* a signed day: the owner's PIN and a reason before it is changed, and the change on the sign-off's log */
  WS.signedGate = function (d, what, go) {
    var s = WS.signoff(d); if (!s) { go(); return; }
    var u = WS.me && WS.me();
    if (!u || !u.owner) { WS.toast(WS.dayName(d) + ' is signed off. Only the owner can change it, with their PIN.', 'bad'); return; }
    O.modal(WS.dayName(d) + ' is signed off',
      '<div class="hint" style="margin-bottom:10px">Signed by ' + esc(s.by) + ', ' + esc(WS.whenUK(s.at)) + '. To change it, put your PIN and say why. It is logged, and the day shows Changed after sign-off until it is signed again.</div>' +
      '<label class="f"><span class="lb">Your PIN</span><input class="in" id="sgPin" type="password" inputmode="numeric" autocomplete="off" maxlength="8"></label>' +
      '<label class="f"><span class="lb">Why</span><input class="in" id="sgWhy" maxlength="140" placeholder="Like: Will forgot to clock off, left at 16:30"></label>',
      'Change it', function () {
        var pin = $('sgPin').value.trim(), why = $('sgWhy').value.trim();
        if (!/^\d{4,8}$/.test(pin)) { WS.toast('Put your PIN.', 'bad'); return; }
        if (why.length < 3) { WS.toast('Say why it is being changed.', 'bad'); return; }
        var call = window.NB && NB.sb ? NB.sb.rpc('verify_my_pin', { p_pin: pin }) : Promise.resolve({ data: { ok: true } });
        call.then(function (r) {
          var dd = r && r.data;
          if (!dd || !dd.ok) { WS.toast((dd && dd.reason) || 'That PIN did not work.', 'bad'); return; }
          s.log = (s.log || []).concat([{ at: WS.nowStamp(), by: who(), what: 'Opened to change: ' + what, why: why }]).slice(-30);
          WS.save(); O.closeModal(); go();
        }, function () { WS.toast('No signal. Try again in a minute.', 'bad'); });
      });
  };
  var md0 = WS.mendDay;
  if (md0) WS.mendDay = function (fid, date) { var a = arguments, self = this; WS.signedGate(date || WS.day(0), 'Mend a day for ' + ((WS.fitter(fid) || {}).name || ''), function () { md0.apply(self, a); }); };
  var mc0 = WS.mendClock;
  if (mc0) WS.mendClock = function (jobId, idx) {
    var a = arguments, self = this, j = WS.job(jobId), c = j && idx >= 0 ? (j.clockOns || [])[idx] : null;
    if (!c) { mc0.apply(self, a); return; }
    WS.signedGate(String(c.start).slice(0, 10), 'a clock on for ' + (j.no || ''), function () { mc0.apply(self, a); });
  };

  /* Timesheets: the Signed off row under the week */
  var w0 = W.timesheets;
  W.timesheets = function () {
    var r = w0 ? w0.apply(this, arguments) : null;
    try {
      var p = WS.payroll(O.tsWeek), tb = document.querySelector('.wkgrid tbody'); if (!tb || $('soRow')) return r;
      var T = WS.day(0), signed = 0;
      var cells = p.days.map(function (d) {
        if (d > T) return '<td></td>';
        var s = WS.signoff(d), drift = s ? WS.signoffDrift(d) : [];
        if (s) signed++;
        return '<td class="num" data-soday="' + d + '" style="cursor:pointer">' + (s ? (drift.length ? '<span class="pill warn" title="Signed by ' + esc(s.by) + '">Changed</span>' : '<span class="pill ok" title="Signed by ' + esc(s.by) + ', ' + esc(WS.whenUK(s.at)) + '">Signed</span>')
          : '<button type="button" class="btn alt sm">Sign off</button>') + '</td>';
      }).join('');
      tb.insertAdjacentHTML('beforeend', '<tr id="soRow"><td class="b">Signed off<div class="muted sm">' + signed + ' of ' + p.days.filter(function (d) { return d <= T; }).length + ' days</div></td>' + cells + '<td></td><td></td><td></td><td></td></tr>');
      document.querySelectorAll('[data-soday]').forEach(function (td) { td.onclick = function () { O.signOffDay(td.dataset.soday); }; });
    } catch (e) { console.warn('signoff', e); }
    return r;
  };

  /* Fitter pay: how many days of the period are signed, and Send asks first when some are not */
  WS.periodSignoffs = function (from, to) {
    var T = WS.day(0), days = [], open = [];
    for (var d = from; d <= to && d <= T; d = WS.iso(new Date(WS.parse(d).getTime() + 864e5))) days.push(d);
    days.forEach(function (d) { var s = WS.signoff(d), figs = WS.dayFigures(d), any = Object.keys(figs).length; if (any && (!s || WS.signoffDrift(d).length)) open.push(d); });
    return { days: days, open: open };
  };
  var fp0 = W.fitterpay;
  W.fitterpay = function () {
    var r = fp0 ? fp0.apply(this, arguments) : null;
    try {
      var pp = WS.payPeriod(O.payMode), ps = WS.periodSignoffs(pp[0], pp[1]), per = $('fpPer');
      if (per && !$('fpSigned')) per.insertAdjacentHTML('afterend', ' <span id="fpSigned" class="pill ' + (ps.open.length ? 'warn' : 'ok') + '" style="margin-left:6px">' +
        (ps.open.length ? ps.open.length + ' day' + (ps.open.length === 1 ? '' : 's') + ' not signed off' : 'Every day signed off') + '</span>');
      var send = $('fpSend');
      if (send) { var go0 = send.onclick; send.onclick = function () {
        var q = WS.periodSignoffs(pp[0], pp[1]);
        if (q.open.length && !window.confirm(q.open.length + ' day' + (q.open.length === 1 ? ' has' : 's have') + ' hours not signed off yet (' + q.open.map(function (d) { return WS.dow3(d) + ' ' + String(WS.dateShort(d)).replace(/^0/, ''); }).join(', ') + '). Sign them off on Timesheets first.\n\nSend anyway?')) return;
        if (go0) go0.apply(this, arguments);
      }; }
    } catch (e) { console.warn('signoff', e); }
    return r;
  };
  if (O.screen === 'timesheets' || O.screen === 'fitterpay') O.render();
})();
