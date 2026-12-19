/* Amend the time counted on a job, in the office (18 Dec, George: a 5 hour job done in 3, the office amends it to the 5 hour
   book time, and the job card and his time card say 5). On the job card, under Clock ons: Time counted on this job, a line
   for each technician with time on it: clocked, counted, and Amend (Book time in one tap, or any hours and minutes, with why).
   Back to the clocked time takes it off. The clocks are never changed (store.js, WS.hoursCounted): his day and pay stay as
   clocked, so a 5 hours counted while he was on his next job never counts twice. Kept on the job (j.timeAdj, and every change
   in j.timeAdjLog and the job history: who, when, from what to what, why). Not while he is still clocked on to it. A job
   already invoiced: allowed, the invoice is never changed, and it says so. Passed QC and not invoiced: the bill was set at
   Pass QC and is not changed, and it says so. Owner, Manage users or Book in jobs (WS.canMendTimes). Office only. */
(function () {
  var $ = WS.$, esc = WS.esc, O = WS.O;
  function who() { var u = WS.me && WS.me(); return (u && (u.first ? u.first + (u.last ? ' ' + u.last : '') : u.name || u.username)) || 'Office'; }
  function can() { return WS.canMendTimes ? WS.canMendTimes() : true; }
  function r4(n) { return Math.round((+n || 0) * 10000) / 10000; }
  function fname(id) { var f = WS.fitter(id); return f ? f.name : 'A technician'; }
  function techs(j) { var out = []; (j.clockOns || []).forEach(function (c) { if (c && c.fitterId && c.start && out.indexOf(c.fitterId) < 0) out.push(c.fitterId); }); return out; }
  function running(j, fid) { return (j.clockOns || []).some(function (c) { return c && c.fitterId === fid && c.start && !c.end; }); }
  function bookOf(j) { return +j.estHours > 0 ? +j.estHours : (WS.stdTime ? +WS.stdTime(j.type) || 0 : 0); }
  function invOf(j) { return j.invoiceId && WS.invoice ? WS.invoice(j.invoiceId) : null; }
  /* what the change does not touch, said before and after the save */
  function billNote(j) {
    var i = invOf(j);
    if (i) return i.no + ' was raised already. It is not changed by this: the invoice stays as it is. If the customer should be billed the new time, change the invoice.';
    if (j.billing && j.status === 'done') return 'This job has passed QC: its bill was set at Pass QC and is not changed by this.';
    return '';
  }
  function stamp(at) { return String(at || '').slice(0, 16).replace('T', ' '); }

  /* Pay amended on a job (19 Dec, Jack: "Fitter pay should be amendable to anything by Danielle and George"): the owner and See
     money only (pay data, store.js payAdj). Off by default: paid as clocked. Any hours up or down, Pay the counted time in one
     tap, Back to paid as clocked. Each change kept on the record's log and the job history: who, when, from, to, why. */
  function canPay() { var u = WS.me && WS.me(); return !!(u && (u.owner || (u.perms && (u.perms.money || u.perms.pay)))) && !(WS.isHub && WS.isHub()); }
  WS.canPayAdj = canPay;
  O.payAdjust = function (jobId, fid) {
    var j = WS.job(jobId); if (!j) return;
    if (!canPay()) { WS.toast('Pay is for the owner and See money only.', 'bad'); return; }
    if (running(j, fid)) { WS.toast(fname(fid) + ' is still clocked on to ' + (j.no || 'this job') + '. Amend his pay once he has clocked off.', 'bad'); return; }
    if (!(j.clockOns || []).some(function (c) { return c && c.fitterId === fid && c.start && c.end; })) { WS.toast(fname(fid) + ' has no time on this job to pay.', 'bad'); return; }
    var cl = WS.clockedBy(j, fid, false), a = WS.payAdjOf(j, fid), cur = a ? +a.h : cl, ta = WS.timeAdjOf(j, fid);
    var hh = Math.floor(Math.round(cur * 60) / 60), mm = Math.round(cur * 60) % 60;
    var body = '<div class="note" style="font-size:16px;margin-bottom:12px"><b>' + esc(fname(fid)) + '</b> clocked <b>' + WS.hrs(cl) + '</b> on ' + esc(j.no || 'this job') + '.' +
      (ta ? ' Counted on the job: <b>' + WS.hrs(ta.h) + '</b>.' : '') + ' Fitter pay pays the hours put here for this job, up or down, on the days it was clocked. His clock times stay as clocked.</div>' +
      '<div class="inline" style="gap:10px;flex-wrap:wrap;margin-bottom:12px">' + (ta ? '<button type="button" class="btn" id="paCounted" style="font-size:16px">Pay the counted time, ' + WS.hrs(ta.h) + '</button>' : '') +
      '<button type="button" class="btn alt" id="paClocked" style="font-size:16px">Pay the clocked time, ' + WS.hrs(cl) + '</button></div>' +
      '<div class="inline" style="gap:10px;flex-wrap:wrap"><label class="f" style="margin:0;max-width:130px"><span class="lb" style="font-size:16px;font-weight:800">Hours</span><input class="in" type="number" id="paH" min="0" max="99" step="1" inputmode="numeric" value="' + hh + '" style="font-size:18px;font-weight:800"></label>' +
      '<label class="f" style="margin:0;max-width:130px"><span class="lb" style="font-size:16px;font-weight:800">Minutes</span><input class="in" type="number" id="paM" min="0" max="59" step="1" inputmode="numeric" value="' + mm + '" style="font-size:18px;font-weight:800"></label></div>' +
      '<label class="f" style="margin-top:12px"><span class="lb">Why (kept with it)</span><input class="in" id="paWhy" maxlength="120" value="' + esc(a && a.why || '') + '" placeholder="Like: paid the book time"></label>';
    O.modal('Pay on this job: ' + fname(fid) + ' on ' + (j.no || 'the job'), body, 'Save', function () { return save(); }, '',
      (a ? '<button class="btn alt" id="paOff" style="margin-right:auto">Back to paid as clocked</button>' : '') + '<button class="btn alt" id="paBack">Back</button>');
    var put = function (h) { var m = Math.round(h * 60); $('paH').value = Math.floor(m / 60); $('paM').value = m % 60; };
    if ($('paCounted')) $('paCounted').onclick = function () { put(ta.h); if (!$('paWhy').value) $('paWhy').value = 'Paid the counted time'; };
    $('paClocked').onclick = function () { put(cl); };
    $('paBack').onclick = function () { O.jobCard(j.id); };
    if ($('paOff')) $('paOff').onclick = function () { set(null, ''); };
    function save() {
      var hs = String($('paH').value).trim(), ms = String($('paM').value).trim();
      if (!/^\d{1,2}$/.test(hs || '0') || !/^\d{1,2}$/.test(ms || '0') || +(ms || 0) > 59) { WS.toast('Whole hours, and minutes 0 to 59.', 'bad'); return false; }
      var t = r4(+(hs || 0) + (+(ms || 0)) / 60);
      if (t > 24 && !window.confirm(WS.hrs(t) + ' paid to ' + fname(fid) + ' for one job. That is right?')) return false;
      if (t === 0 && !window.confirm('Pay ' + fname(fid) + ' nothing for ' + (j.no || 'this job') + '? Fitter pay takes the ' + WS.hrs(cl) + ' he clocked off his pay.')) return false;
      set(t, $('paWhy').value.trim());
      return false;
    }
    function set(t, why) {
      var jj = WS.job(jobId); if (!jj) return;
      if (running(jj, fid)) { WS.toast(fname(fid) + ' has just clocked on to it again. Amend his pay once he has clocked off.', 'bad'); O.jobCard(jj.id); return; }
      var r0 = WS.payAdjRec(jj.id, fid), a0 = WS.payAdjOf(jj, fid), c0 = WS.clockedBy(jj, fid, false), from = a0 ? +a0.h : c0, to = t == null ? c0 : t;
      if (t != null && !a0 && Math.round(to * 60) === Math.round(c0 * 60)) { WS.toast('That is the time he clocked, so his pay is that already. Nothing changed.', ''); return; }
      if (Math.round(to * 60) === Math.round(from * 60) && (t != null) === !!a0) { WS.toast('Nothing changed.', ''); return; }
      var by = who(), at = WS.nowStamp(), list = WS.state.payAdj = WS.state.payAdj || [];
      var entry = { from: r4(from), to: r4(to), clocked: r4(c0), by: by, at: at, why: why || '' };
      var off = t == null || (Math.round(t * 60) === Math.round(c0 * 60));
      if (!r0) { r0 = { id: WS.payAdjId(jj.id, fid), jobId: jj.id, fitterId: fid, log: [] }; list.push(r0); }
      Object.assign(r0, { h: off ? '' : t, was: r4(c0), by: by, at: at, why: why || '', off: off, log: (r0.log || []).concat([entry]).slice(-50) });
      WS.audit(jj, by, 'Pay for ' + fname(fid) + ' on this job changed from ' + WS.hrs(from) + ' to ' + WS.hrs(to) + (off ? ' (back to paid as clocked)' : '') + ', clocked ' + WS.hrs(c0) + (why ? '. Why: ' + why : ''));
      WS.save();
      WS.toast(fname(fid) + ': paid ' + WS.hrs(to) + ' for ' + (jj.no || 'the job') + '. Fitter pay follows.', 'ok');
      O.jobCard(jj.id);
    }
  };
  WS.timeAdjHtml = function (j) {
    var ts = techs(j); if (!ts.length) return '';
    var note = WS.hasTimeAdj(j) ? billNote(j) : '';
    return '<h3 style="margin:18px 0 8px">Time counted on this job</h3>' +
      '<div class="hint" style="margin-bottom:6px">What the bill, Sold and efficiency use. The clock times above stay as clocked, so his day and pay do not change.</div>' +
      '<div class="tablewrap"><table class="tbl" id="taTbl"><thead><tr><th>Technician</th><th class="num">Clocked</th><th class="num">Counted</th><th></th>' + (canPay() ? '<th class="num">Paid</th><th></th>' : '') + '</tr></thead><tbody>' +
      ts.map(function (fid) {
        var a = WS.timeAdjOf(j, fid), cl = WS.clockedBy(j, fid);
        return '<tr data-tarow="' + esc(fid) + '"><td>' + esc(fname(fid)) + (a ? '<div class="muted sm">Amended by ' + esc(a.by || 'the office') + ', ' + esc(stamp(a.at)) + (a.why ? ': ' + esc(a.why) : '') + '</div>' : '') + '</td>' +
          '<td class="num mono">' + WS.hrs(cl) + (running(j, fid) ? '<div class="muted sm">still on it</div>' : '') + '</td>' +
          '<td class="num mono" style="font-size:18px;font-weight:800' + (a ? ';color:var(--ok)' : '') + '">' + WS.hrs(a ? a.h : cl) + '</td>' +
          '<td class="num">' + (can() ? '<button type="button" class="btn alt sm" data-taed="' + esc(fid) + '">' + (a ? 'Change' : 'Amend') + '</button>' : '') + '</td>' +
          (canPay() ? (function () { var pa = WS.payAdjOf(j, fid); return '<td class="num mono" data-papaid="' + esc(fid) + '" style="font-size:18px;font-weight:800' + (pa ? ';color:var(--ok)' : '') + '">' + WS.hrs(pa ? pa.h : cl) +
            '<div class="muted sm" style="font-weight:400">' + (pa ? 'amended by ' + esc(pa.by || 'the office') + (pa.why ? ': ' + esc(pa.why) : '') : 'as clocked') + '</div></td>' +
            '<td class="num">' + (running(j, fid) ? '' : '<button type="button" class="btn alt sm" data-paed="' + esc(fid) + '">Amend pay</button>') + '</td>'; })() : '') + '</tr>';
      }).join('') + '</tbody></table></div>' +
      (note ? '<div class="flagbox" id="taFlag" style="margin-top:8px">' + esc(note) + '</div>' : '');
  };
  O.timeAdjust = function (jobId, fid) {
    var j = WS.job(jobId); if (!j) return;
    if (!can()) { WS.toast('Amending times needs Manage users or Book in jobs. Ask George.', 'bad'); return; }
    if (running(j, fid)) { WS.toast(fname(fid) + ' is still clocked on to ' + (j.no || 'this job') + '. Amend it once he has clocked off.', 'bad'); return; }
    var cl = WS.clockedBy(j, fid, false), a = WS.timeAdjOf(j, fid), cur = a ? +a.h : cl, book = bookOf(j), note = billNote(j);
    var hh = Math.floor(Math.round(cur * 60) / 60), mm = Math.round(cur * 60) % 60;
    var body = '<div class="note" style="font-size:16px;margin-bottom:12px"><b>' + esc(fname(fid)) + '</b> clocked <b>' + WS.hrs(cl) + '</b> on ' + esc(j.no || 'this job') + '.' +
      (book > 0 ? ' Book time <b>' + WS.hrs(book) + '</b>.' : '') + ' The time counted goes on the job card, the bill, his Sold and efficiency. His clock times, his day and his pay stay as clocked.</div>' +
      (note ? '<div class="flagbox" style="margin-bottom:12px">' + esc(note) + '</div>' : '') +
      (book > 0 ? '<button type="button" class="btn" id="taBook" style="font-size:16px;margin-bottom:12px">Count the book time, ' + WS.hrs(book) + '</button>' : '') +
      '<div class="inline" style="gap:10px;flex-wrap:wrap"><label class="f" style="margin:0;max-width:130px"><span class="lb" style="font-size:16px;font-weight:800">Hours</span><input class="in" type="number" id="taH" min="0" max="99" step="1" inputmode="numeric" value="' + hh + '" style="font-size:18px;font-weight:800"></label>' +
      '<label class="f" style="margin:0;max-width:130px"><span class="lb" style="font-size:16px;font-weight:800">Minutes</span><input class="in" type="number" id="taM" min="0" max="59" step="1" inputmode="numeric" value="' + mm + '" style="font-size:18px;font-weight:800"></label></div>' +
      '<label class="f" style="margin-top:12px"><span class="lb">Why (goes in the job history)</span><input class="in" id="taWhy" maxlength="120" value="' + esc(a && a.why || '') + '" placeholder="Like: book time, done quicker"></label>';
    O.modal('Time counted: ' + fname(fid) + ' on ' + (j.no || 'the job'), body, 'Save', function () { return save(); }, '',
      (a ? '<button class="btn alt" id="taOff" style="margin-right:auto">Back to the clocked time</button>' : '') + '<button class="btn alt" id="taBack">Back</button>');
    if ($('taBook')) $('taBook').onclick = function () { var m = Math.round(book * 60); $('taH').value = Math.floor(m / 60); $('taM').value = m % 60; if (!$('taWhy').value) $('taWhy').value = 'Book time'; };
    $('taBack').onclick = function () { O.jobCard(j.id); };
    if ($('taOff')) $('taOff').onclick = function () { set(null, ''); };
    function save() {
      var hs = String($('taH').value).trim(), ms = String($('taM').value).trim();
      var h = hs === '' ? 0 : +hs, m = ms === '' ? 0 : +ms;
      if (!/^\d{1,2}$/.test(hs || '0') || !/^\d{1,2}$/.test(ms || '0') || m > 59) { WS.toast('Whole hours, and minutes 0 to 59.', 'bad'); return false; }
      var t = r4(h + m / 60);
      if (!(t > 0)) { WS.toast('Put in the time to count, more than 0.', 'bad'); return false; }
      if (t > 24 && !window.confirm(WS.hrs(t) + ' counted for ' + fname(fid) + ' on one job. That is right?')) return false;
      set(t, $('taWhy').value.trim());
      return false;
    }
    function set(t, why) {
      var jj = WS.job(jobId); if (!jj) return;
      if (running(jj, fid)) { WS.toast(fname(fid) + ' has just clocked on to it again. Amend it once he has clocked off.', 'bad'); O.jobCard(jj.id); return; }
      var a0 = WS.timeAdjOf(jj, fid), c0 = WS.clockedBy(jj, fid, false), from = a0 ? +a0.h : c0, to = t == null ? c0 : t;
      if (t != null && Math.round(to * 60) === Math.round(c0 * 60) && !a0) { WS.toast('That is the time he clocked. Nothing changed.', ''); return; }
      if (Math.round(to * 60) === Math.round(from * 60) && (t != null) === !!a0) { WS.toast('Nothing changed.', ''); return; }
      var by = who(), at = WS.nowStamp(), adj = Object.assign({}, jj.timeAdj || {});
      if (t == null || Math.round(t * 60) === Math.round(c0 * 60)) delete adj[fid];
      else adj[fid] = { h: t, was: r4(c0), by: by, at: at, why: why || '' };
      jj.timeAdj = adj;
      var line = 'Time counted for ' + fname(fid) + ' changed from ' + WS.hrs(from) + ' to ' + WS.hrs(to) + (adj[fid] ? '' : ' (back to the clocked time)') + ', clocked ' + WS.hrs(c0) + (why ? '. Why: ' + why : '');
      jj.timeAdjLog = (jj.timeAdjLog || []).concat([{ fitterId: fid, from: r4(from), to: r4(to), clocked: r4(c0), by: by, at: at, why: why || '' }]).slice(-50);
      WS.audit(jj, by, line);
      WS.save();
      var nt = billNote(jj);
      WS.toast(fname(fid) + ': ' + WS.hrs(to) + ' counted on ' + (jj.no || 'the job') + '.' + (nt ? ' ' + nt : ''), nt ? 'warn' : 'ok');
      O.jobCard(jj.id);
    }
  };
  /* the job card: after Clock ons (and Add a missed clock on) */
  function dress(id) {
    var j = WS.job(id), mb = document.querySelector('.modal .mb'); if (!j || !mb || $('taTbl')) return;
    var html = WS.timeAdjHtml(j); if (!html) return;
    var add = $('mtAdd'), h = [].filter.call(mb.querySelectorAll('h3'), function (x) { return x.textContent.trim() === 'Clock ons'; })[0];
    var after = add ? add.parentElement : h && h.nextElementSibling;
    if (after) after.insertAdjacentHTML('afterend', html); else mb.insertAdjacentHTML('beforeend', html);
    mb.querySelectorAll('[data-taed]').forEach(function (b) { b.onclick = function () { O.timeAdjust(id, b.dataset.taed); }; });
    mb.querySelectorAll('[data-paed]').forEach(function (b) { b.onclick = function () { O.payAdjust(id, b.dataset.paed); }; });
  }
  function install() {
    var jc0 = O.jobCard;
    if (jc0 && !jc0._ta) { O.jobCard = function (id) { var r = jc0.apply(this, arguments); try { dress(id); } catch (e) { console.warn('timeadj', e); } return r; }; O.jobCard._ta = true; }
  }
  install();   // loaded last, after the app has booted: every other screen that adds to the job card is already in
})();
