/* Put on hold, Rebook and Not coming in (1 Dec): a vehicle that is not coming in comes off the calendar.
   - Put on hold: a reason (off the road, customer not bringing it in, waiting on parts, other). status 'hold', the date and
     bay cleared (so it is off the Week, Month and day calendars, Today, the board, the planner and the fitter app, and out
     of every count and free hours), and j.held keeps the reason, who, when and the date it had.
   - Rebook: a new date (and fitter or bay), status back to Booked. From the job card or from the On hold strip.
   - Not coming in: status 'cancelled', off every calendar and count, j.cancelled keeps the reason; Undo puts it back.
   All on the job's own record, each step in its audit log. The On hold and Not coming in lists sit at the top of the
   vehicle calendar (Week and Month). Installed as the app starts. */
(function () {
  var $ = WS.$, esc = WS.esc, O = WS.O, S = O.SCREENS, W = O.WIRE;
  WS.STATUS.hold = { label: 'On hold', cls: 'warn' };
  WS.STATUS.cancelled = { label: 'Not coming in', cls: '' };
  WS.parked = function (j) { return !!j && (j.status === 'hold' || j.status === 'cancelled'); };
  var REASONS = ['Off the road (VOR)', 'Customer not bringing it in', 'Waiting on parts', 'Other'];
  /* Not coming in also has "Booked twice by mistake" (8 Dec ask: a duplicate job card). It is a Not coming in like any other:
     status cancelled, so it is off every calendar, count, report and the profit figures. */
  var GONE_REASONS = ['Booked twice by mistake'].concat(REASONS);
  WS.GONE_REASONS = GONE_REASONS;
  WS.HOLD_REASONS = REASONS;
  function who() { var u = WS.me && WS.me(); return (u && (u.first || u.username)) || 'Office'; }
  function reg(j) { var v = WS.vehicle(j.vehicleId); return v ? v.reg : j.type; }
  function held() { return WS.state.jobs.filter(function (j) { return j.status === 'hold'; }); }
  function gone() { return WS.state.jobs.filter(function (j) { return j.status === 'cancelled'; }); }
  function done(msg) { WS.save(); if (O.closeModal) O.closeModal(); O.render(); WS.toast(msg, 'ok'); }

  /* a small box over everything (the job card stays where it is underneath) */
  function sheet(title, html, okLabel, onOk) {
    var box = WS.el('div', 'paypin');
    box.innerHTML = '<div class="paypin-c" role="dialog" aria-modal="true" aria-label="' + esc(title) + '" style="max-width:400px">' +
      '<div class="b" style="font-size:16px;margin-bottom:10px">' + esc(title) + '</div>' + html +
      '<div class="inline" style="gap:8px;justify-content:flex-end;margin-top:12px"><button class="btn alt" type="button" data-shno>Cancel</button><button class="btn" type="button" data-shok>' + esc(okLabel) + '</button></div></div>';
    document.body.appendChild(box);
    var close = function () { box.remove(); };
    box.querySelector('[data-shno]').onclick = close;
    box.onclick = function (e) { if (e.target === box) close(); };
    box.querySelector('[data-shok]').onclick = function () { if (onOk(box) !== false) close(); };
    return box;
  }
  /* blank: the picker starts on "Pick a reason", so a quick click cannot record the wrong one (Not coming in, 8 Dec review) */
  function reasonHtml(pre, list, blank) {
    return '<label class="f"><span class="lb">Why</span><select class="in" id="' + pre + 'Why">' + (blank ? '<option value="">Pick a reason</option>' : '') + (list || REASONS).map(function (r) { return '<option>' + esc(r) + '</option>'; }).join('') + '</select></label>' +
      '<label class="f"><span class="lb">Note <span class="muted sm">(optional)</span></span><input class="in" id="' + pre + 'Note" maxlength="200" placeholder="Like: rang on Monday, back in January"></label>';
  }
  function reasonOf() { var w = $('hWhy').value, n = $('hNote').value.trim(); return w + (n ? ': ' + n : ''); }

  O.jobHold = function (j) {
    sheet('Put ' + reg(j) + ' on hold', '<div class="muted sm" style="margin-bottom:10px">It comes off the calendar and the counts, and waits in On hold at the top of the vehicle calendar until you rebook it.</div>' + reasonHtml('h'), 'Put on hold', function () {
      var why = reasonOf();
      j.held = { reason: why, at: WS.nowStamp(), by: who(), date: j.date, fitterId: j.fitterId || '', bay: j.bay || '', status: j.status };
      j.status = 'hold'; j.date = ''; j.bay = '';
      WS.audit(j, who(), 'Put on hold (' + why + '), was booked for ' + (j.held.date ? WS.dateShort(j.held.date) : 'no date'));
      done(reg(j) + ' is on hold. It is off the calendar.');
    });
  };
  O.jobRebook = function (j) {
    var was = (j.held && j.held.date) || j.date || WS.day(0), today = WS.day(0);
    var fit = j.fitterId || (j.held && j.held.fitterId) || '', bay = (j.held && j.held.bay) || j.bay || '';
    sheet('Rebook ' + reg(j), '<label class="f"><span class="lb">New date</span><input class="in" type="date" id="rbDate" value="' + esc(was < today ? today : was) + '"></label>' +
      '<label class="f"><span class="lb">Fitter</span><select class="in" id="rbFit"><option value="">Leave it to be planned</option>' + O.opts(WS.state.settings.fitters, fit, 'id', 'name') + '</select></label>' +
      (WS.bayOptions ? '<label class="f"><span class="lb">Bay</span><select class="in" id="rbBay"><option value="">No bay yet</option>' + O.opts(WS.bayOptions(), bay) + '</select></label>' : ''), 'Rebook', function () {
      var d = $('rbDate').value;
      if (!d) { WS.toast('Pick a date.', 'bad'); return false; }
      var shut = WS.isClosed && WS.isClosed(d);
      if (shut && !confirm(WS.dayLong(d) + ': ' + shut + '. Book it anyway?')) return false;
      var from = j.status === 'hold' ? 'on hold' : j.date ? WS.dateShort(j.date) : 'no date';
      j.date = d; j.fitterId = $('rbFit').value; j.bay = $('rbBay') ? $('rbBay').value : j.bay;
      j.order = j.fitterId ? WS.dayPlan(j.fitterId, d).length : 99;
      j.status = j.bay ? 'in_bay' : 'booked';
      delete j.held;
      WS.audit(j, who(), 'Rebooked for ' + WS.dateShort(d) + ' (was ' + from + ')');
      done(reg(j) + ' rebooked for ' + WS.dayLabel(d) + '.');
    });
  };
  O.jobNotComing = function (j) {
    sheet(reg(j) + ': not coming in', '<div class="muted sm" style="margin-bottom:10px">The job is cancelled and comes off every calendar and count. It stays under Not coming in at the top of the vehicle calendar, where Undo puts it back.</div>' + reasonHtml('h', GONE_REASONS, true), 'Not coming in', function () {
      if (!$('hWhy').value) { WS.toast('Pick a reason first.', 'bad'); $('hWhy').focus(); return false; }
      var why = reasonOf();
      j.cancelled = { reason: why, at: WS.nowStamp(), by: who(), date: j.date || (j.held && j.held.date) || '', fitterId: j.fitterId || '', bay: j.bay || (j.held && j.held.bay) || '', status: j.status === 'hold' ? ((j.held && j.held.status) || 'booked') : j.status };
      j.status = 'cancelled'; j.date = ''; j.bay = ''; delete j.held;
      WS.audit(j, who(), 'Not coming in (' + why + ')');
      done(reg(j) + ' marked not coming in.');
    });
  };
  O.jobUndoCancel = function (j) {
    var c = j.cancelled || {};
    if (!confirm('Put ' + reg(j) + ' back on the calendar' + (c.date ? ' for ' + WS.dayLabel(c.date) : '') + '?')) return;
    j.date = c.date || WS.day(0); j.bay = c.bay || ''; j.fitterId = c.fitterId || j.fitterId || '';
    j.status = c.status && c.status !== 'cancelled' && c.status !== 'hold' ? c.status : 'booked';
    delete j.cancelled;
    WS.audit(j, who(), 'Undo not coming in: back for ' + WS.dateShort(j.date));
    done(reg(j) + ' is back for ' + WS.dayLabel(j.date) + '.');
  };

  /* the On hold and Not coming in lists, at the top of the vehicle calendar */
  function strip() {
    var h = held(), c = gone();
    if (!h.length && !c.length) return '';
    function row(j, kind) {
      var o = WS.operator(j.operatorId), x = kind === 'h' ? j.held || {} : j.cancelled || {};
      return '<div class="hold-r"><div class="m"><b>' + esc(reg(j)) + '</b> <span class="muted sm">' + esc(j.no + ' · ' + j.type + (o ? ' · ' + o.name : '')) + '</span>' +
        '<div class="muted sm">' + esc(x.reason || '') + (x.date ? ' · was ' + esc(WS.dateShort(x.date)) : '') + ' · ' + esc(x.by || '') + '</div></div>' +
        (kind === 'h' ? '<button type="button" class="btn sm" data-hrb="' + j.id + '">Rebook</button><button type="button" class="btn alt sm" data-hnc="' + j.id + '">Not coming in</button>'
          : '<button type="button" class="btn alt sm" data-hun="' + j.id + '">Undo</button>') + '<button type="button" class="btn alt sm" data-hjc="' + j.id + '">Job card</button></div>';
    }
    return '<div class="hold-strip">' +
      (h.length ? '<details class="card tight"' + (O.holdOpen ? ' open' : '') + ' id="hsHold"><summary><b>On hold (' + h.length + ')</b> <span class="muted sm">off the calendar until rebooked</span></summary>' + h.map(function (j) { return row(j, 'h'); }).join('') + '</details>' : '') +
      (c.length ? '<details class="card tight" id="hsGone"><summary><b>Not coming in (' + c.length + ')</b> <span class="muted sm">cancelled, Undo puts one back</span></summary>' + c.map(function (j) { return row(j, 'c'); }).join('') + '</details>' : '') +
      '</div>';
  }
  function wireStrip() {
    var d = $('hsHold'); if (d) d.ontoggle = function () { O.holdOpen = d.open; };
    document.querySelectorAll('[data-hrb]').forEach(function (b) { b.onclick = function () { O.jobRebook(WS.job(b.dataset.hrb)); }; });
    document.querySelectorAll('[data-hnc]').forEach(function (b) { b.onclick = function () { O.jobNotComing(WS.job(b.dataset.hnc)); }; });
    document.querySelectorAll('[data-hun]').forEach(function (b) { b.onclick = function () { O.jobUndoCancel(WS.job(b.dataset.hun)); }; });
    document.querySelectorAll('[data-hjc]').forEach(function (b) { b.onclick = function () { O.jobCard(b.dataset.hjc); }; });
  }

  function install() {
    var vs0 = S.vcal, vw0 = W.vcal;
    if (vs0) S.vcal = function () {
      var h = vs0.apply(this, arguments), s = strip();
      if (!s) return h;
      var at = h.indexOf('<div class="vprompts">');
      return at > 0 ? h.slice(0, at) + s + h.slice(at) : s + h;
    };
    if (vw0) W.vcal = function () { var r = vw0.apply(this, arguments); wireStrip(); return r; };

    /* the job card footer */
    var jc0 = O.jobCard;
    O.jobCard = function (id) {
      var r = jc0.apply(this, arguments), j = WS.job(id), mf = document.querySelector('.modal .mf');
      if (!j || !mf || j.status === 'done' || j.status === 'qc') return r;
      var on = (j.clockOns || []).filter(function (c) { return !c.end; })[0];
      if (on) {   // a fitter is clocked on to it: say why there is no Hold, Rebook or Not coming in
        var fo = WS.fitter(on.fitterId), mbx = document.querySelector('.modal .mb');
        if (mbx) mbx.insertAdjacentHTML('afterbegin', '<div class="hint" style="margin-bottom:10px">' + WS.esc(fo ? fo.name : 'A fitter') + ' is clocked on to this job. Put on hold, Rebook and Not coming in are here once they stop the clock.</div>');
        return r;
      }
      var btns = '';
      if (j.status === 'cancelled') btns = '<button class="btn alt" id="jUndoNc">Undo not coming in</button>';
      else {
        if (j.status !== 'hold') btns += '<button class="btn alt" id="jHold">Put on hold</button>';
        btns += '<button class="btn alt" id="jRebook">Rebook</button><button class="btn alt" id="jNotComing">Not coming in</button>';
      }
      mf.insertAdjacentHTML('afterbegin', btns);
      var x = j.held || j.cancelled, mb = document.querySelector('.modal .mb');
      if (x && mb) mb.insertAdjacentHTML('afterbegin', '<div class="flagbox" style="margin-bottom:12px"><b>' + (j.status === 'hold' ? 'On hold' : 'Not coming in') + ':</b> ' + esc(x.reason || '') +
        (x.date ? ' (was booked for ' + esc(WS.dateShort(x.date)) + ')' : '') + ' · ' + esc(x.by || '') + '</div>');
      if ($('jHold')) $('jHold').onclick = function () { O.jobHold(j); };
      if ($('jRebook')) $('jRebook').onclick = function () { O.jobRebook(j); };
      if ($('jNotComing')) $('jNotComing').onclick = function () { O.jobNotComing(j); };
      if ($('jUndoNc')) $('jUndoNc').onclick = function () { O.jobUndoCancel(j); };
      return r;
    };
  }
  var boot0 = O.boot;
  O.boot = function () { install(); return boot0.apply(this, arguments); };
})();
