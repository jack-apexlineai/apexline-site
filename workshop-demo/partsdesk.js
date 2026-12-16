/* The parts desk: every vehicle waiting on parts, with the part it is waiting for, what is on order and from whom.
   Every part a job is waiting for is kept on the job as j.partsWait: [{ id, name, partNo, qty, note, by, at, status:
   'waiting' | 'ordered' | 'arrived', supplier, due, orderedBy, orderedAt, arrivedBy, arrivedAt }].
   Setting a job to Waiting on parts asks which part (the iPad in fitter.js, the office here). The Parts and stock screen opens
   with Waiting on parts at the top: Ordered (who from, due when), then Arrived, which puts the job back on the technician's
   list once nothing else is outstanding on it, and tells the office and the technician. Nothing is deleted. */
(function () {
  var $ = WS.$, esc = WS.esc, O = WS.O, S = O.SCREENS, W = O.WIRE;
  /* how long ago, as the workshop's own app says it (the demo had none, so a named part on the list stopped Parts and stock opening) */
  if (!WS.agoText) WS.agoText = function (t) {
    if (!t) return '';
    var s = Math.max(0, Math.round((Date.now() - new Date(t).getTime()) / 1000));
    if (s < 60) return 'just now';
    var m = Math.floor(s / 60);
    if (m < 60) return m + (m === 1 ? ' minute ago' : ' minutes ago');
    var h = Math.floor(m / 60), r = m % 60;
    if (h < 24) return h + (h === 1 ? ' hour' : ' hours') + (r ? ' ' + r + (r === 1 ? ' minute' : ' minutes') : '') + ' ago';
    var d = Math.floor(h / 24);
    return d + (d === 1 ? ' day ago' : ' days ago');
  };
  function who() { var u = WS.me && WS.me(); return (u && (u.first ? u.first + (u.last ? ' ' + u.last : '') : u.name)) || 'Office'; }
  function uid() { return 'pw' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5); }
  function open(j) { return j && j.status !== 'done' && j.status !== 'cancelled'; }
  /* the job comes off waiting once every part it waits for has arrived */
  function release(j) {
    if (WS.partsWaiting(j).length || j.status !== 'waiting_parts') return false;
    j.status = (j.clockOns || []).length ? 'in_progress' : 'booked';
    return true;
  }

  /* the box that asks which part: type, or pick from stock */
  O.askPartsWait = function (j, done) {
    var v = WS.vehicle(j.vehicleId);
    O.modal('Waiting on parts: ' + (v ? v.reg : j.no),
      '<div class="hint" style="margin-bottom:10px">Which part is it waiting for? It goes on the parts list for the partsman.</div>' +
      '<div class="row"><label class="f"><span class="lb">Part</span><input class="in" id="pwName" list="pwStock" placeholder="Like brake chamber, nearside rear" autocomplete="off"></label>' +
      '<label class="f"><span class="lb">Part number (if known)</span><input class="in" id="pwNo"></label>' +
      '<label class="f" style="max-width:110px"><span class="lb">How many</span><input class="in" id="pwQty" type="number" min="1" step="1" value="1"></label></div>' +
      '<datalist id="pwStock">' + (WS.state.stock || []).slice(0, 600).map(function (s) { return '<option value="' + esc(s.name) + '">' + esc((s.partNo || '') + (s.qty > 0 ? ', ' + s.qty + ' in stock' : '')) + '</option>'; }).join('') + '</datalist>' +
      '<label class="f"><span class="lb">Anything else (optional)</span><input class="in" id="pwNote" placeholder="Like ordered this morning"></label>',
      'Put it on the parts list', function () {
        var name = $('pwName').value.trim();
        if (!name) { WS.toast('Say which part it is waiting for.', 'bad'); $('pwName').focus(); return; }
        var st = (WS.state.stock || []).filter(function (s) { return s.name === name; })[0], no = $('pwNo').value.trim() || (st ? st.partNo || '' : '');
        WS.addPartsWait(j, { name: name, partNo: no, qty: $('pwQty').value, note: $('pwNote').value }, who());
        WS.save(); O.closeModal();
        WS.toast((v ? v.reg : j.no) + ' is waiting on ' + name + '. It is on the parts list.', 'ok');
        if (done) done();
      });
    setTimeout(function () { var n = $('pwName'); if (n) n.focus(); }, 60);
  };

  function ordered(j, e) {
    var sups = WS.state.suppliers || [];
    O.modal('Ordered: ' + e.name,
      '<div class="row"><label class="f"><span class="lb">Who from</span><input class="in" id="poSup" list="poSups" value="' + esc(e.supplier || '') + '" placeholder="Supplier"></label>' +
      '<label class="f"><span class="lb">Due</span><input class="in" id="poDue" type="date" value="' + esc(e.due || WS.day(1)) + '"></label></div>' +
      '<datalist id="poSups">' + sups.map(function (s) { return '<option value="' + esc(s.name) + '">'; }).join('') + '</datalist>',
      'Mark it ordered', function () {
        e.status = 'ordered'; e.supplier = $('poSup').value.trim().slice(0, 80); e.due = $('poDue').value || ''; e.orderedBy = who(); e.orderedAt = WS.nowStamp();
        WS.audit(j, e.orderedBy, 'Ordered ' + e.qty + ' x ' + e.name + (e.supplier ? ' from ' + e.supplier : '') + (e.due ? ', due ' + WS.dateUK(e.due) : ''));
        WS.save(); O.closeModal(); O.render();
        WS.toast(e.name + ' marked ordered' + (e.due ? ', due ' + WS.dayName(e.due) : '') + '.', 'ok');
      });
  }
  function arrived(j, e) {
    var v = WS.vehicle(j.vehicleId), f = WS.fitter(j.fitterId), reg = v ? v.reg : j.no;
    e.status = 'arrived'; e.arrivedBy = who(); e.arrivedAt = WS.nowStamp();
    WS.audit(j, e.arrivedBy, 'Part arrived: ' + e.qty + ' x ' + e.name);
    var back = release(j);
    if (back) WS.audit(j, e.arrivedBy, 'Parts all here: back on ' + (f ? f.name + "'s" : 'the') + ' list');
    if (WS.notify) WS.notify(f ? f.name : 'Workshop', 'in app', 'Parts here for ' + reg, e.qty + ' x ' + e.name + ' has arrived for ' + reg + (back ? '. The job is ready to carry on.' : '.'), 'parts');
    WS.save(); O.render();
    WS.toast(e.name + ' is here for ' + reg + (back ? '. The job is back on ' + (f ? f.name.split(' ')[0] + "'s" : 'the') + ' list.' : '. Still waiting on other parts for it.'), 'ok');
  }

  /* everything waiting, oldest first; a job set to Waiting on parts before this, with no part named, shows too */
  WS.partsQueue = function () {
    var out = [];
    WS.state.jobs.forEach(function (j) {
      if (!open(j)) return;
      var w = WS.partsWaiting(j);
      w.forEach(function (e) { out.push({ j: j, e: e }); });
      if (!w.length && j.status === 'waiting_parts') out.push({ j: j, e: null });
    });
    out.sort(function (a, b) { return String(a.e ? a.e.at : '').localeCompare(String(b.e ? b.e.at : '')); });
    return out;
  };

  /* Take a part off (16 Dec: a part asked for by mistake, ordered wrong or not needed could not be taken off). Remove on the Waiting on parts list and on the job card, for any part asked for, by the office
     or a technician. Nothing is wiped: the part moves from j.partsWait to j.partsRemoved with who, when and why, and the
     job's history says so. A part marked ordered: it says to cancel it with the supplier (no order is made here to undo). A
     part marked arrived: only the line on the parts list goes; the part itself, on the job or the shelf, is left (Return on
     the job card for that). Once nothing else is waited for, the job comes off Waiting on parts. A part asked for is never
     billed, so no invoice or Xero changes. */
  var WHY_RM = [['', 'Pick one'], ['Added by mistake', 'Added by mistake (wrong button)'], ['Not needed', 'Not needed now'], ['Wrong part', 'Wrong part asked for'], ['Already in stock', 'Already had it in stock'], ['Something else', 'Something else (say below)']];
  WS.removePartsWait = function (j, eid, why, by) {
    var list = (j && j.partsWait) || [], k = -1;
    list.forEach(function (x, i) { if (x && x.id === eid) k = i; });
    if (k < 0) return null;
    var e = list[k], gone = Object.assign({}, e, { removedBy: by || 'Office', removedAt: WS.nowStamp(), removedWhy: String(why || '').slice(0, 200) });
    j.partsWait = list.filter(function (x, i) { return i !== k; });
    j.partsRemoved = (j.partsRemoved || []).concat([gone]).slice(-100);
    WS.audit(j, gone.removedBy, 'Taken off the parts list: ' + e.qty + ' x ' + e.name + (e.partNo ? ' (' + e.partNo + ')' : '') +
      (e.status === 'ordered' ? ', it was marked ordered' + (e.supplier ? ' from ' + e.supplier : '') : e.status === 'arrived' ? ', it was marked arrived' : '') + '. ' + gone.removedWhy);
    if (release(j)) { var f = WS.fitter(j.fitterId); WS.audit(j, gone.removedBy, 'Nothing else waiting: back on ' + (f ? f.name + "'s" : 'the') + ' list'); }
    return gone;
  };
  O.removePartsWait = function (j, e, done) {
    var v = WS.vehicle(j.vehicleId), reg = v ? v.reg : j.no;
    var warn = e.status === 'ordered' ? '<div class="flagbox" style="margin-bottom:10px;font-weight:700">It is marked ordered' + (e.supplier ? ' from ' + esc(e.supplier) : '') + '. Cancel it with the supplier too; if it turns up, send it back with Back to a supplier.</div>'
      : e.status === 'arrived' ? '<div class="flagbox" style="margin-bottom:10px;font-weight:700">It is marked arrived. This only takes it off the parts list. If the part went on the job, use Return on the part on the job card.</div>' : '';
    O.modal('Take off ' + reg + ': ' + e.name,
      '<div style="font-size:17px;font-weight:800;margin-bottom:10px">' + esc(e.qty + ' x ' + e.name) + (e.partNo ? ' <span class="muted">' + esc(e.partNo) + '</span>' : '') + '</div>' +
      '<div class="muted sm" style="margin-bottom:10px">Asked for by ' + esc(e.by || '') + ', ' + esc(WS.agoText ? WS.agoText(e.at) : e.at) + '. It comes off the parts list and the job; the job history keeps who took it off and why.</div>' + warn +
      '<label class="f"><span class="lb">Why</span><select class="in" id="pwRmWhy">' + WHY_RM.map(function (o) { return '<option value="' + esc(o[0]) + '">' + esc(o[1]) + '</option>'; }).join('') + '</select></label>' +
      '<label class="f"><span class="lb">Anything else (optional)</span><input class="in" id="pwRmNote" maxlength="150"></label>',
      'Take it off', function () {
        var w = $('pwRmWhy').value, n = $('pwRmNote').value.trim();
        if (!w) { WS.toast('Say why: pick a reason.', 'bad'); return; }
        if (w === 'Something else' && !n) { WS.toast('Say what happened in the box below the reason.', 'bad'); return; }
        var jj = WS.job(j.id), still = jj && (jj.partsWait || []).filter(function (x) { return x.id === e.id; })[0];
        if (!still) { WS.toast(e.name + ' is no longer on ' + reg + ' (changed on another device).', 'bad'); O.closeModal(); O.render(); return; }
        var was = jj.status;
        WS.removePartsWait(jj, e.id, w + (n ? ': ' + n : ''), who());
        WS.save(); O.closeModal(); O.render();
        WS.toast(e.name + ' taken off ' + reg + '.' + (was === 'waiting_parts' && jj.status !== 'waiting_parts' ? ' Nothing else waiting: the job is back on the list.' : ''), 'ok');
        if (done) done();
      });
  };

  function waitedFor(t) { var a = t ? WS.agoText(t) : ''; return a && a !== 'just now' ? ' ' + a.replace(/ ago$/, '') : ''; }

  function deskHtml() {
    var q = WS.partsQueue(), wait = q.filter(function (x) { return !x.e || x.e.status === 'waiting'; }), ord = q.filter(function (x) { return x.e && x.e.status === 'ordered'; });
    function row(x) {
      var j = x.j, e = x.e, v = WS.vehicle(j.vehicleId), o = WS.operator(j.operatorId || (v && v.operatorId)), f = WS.fitter(j.fitterId);
      var overdue = e && e.status === 'ordered' && e.due && e.due < WS.day(0);
      return '<tr data-pwrow="' + esc(j.id) + '"><td><span class="reg">' + (v && WS.fleetLead ? WS.fleetLead(v) : '') + esc(v ? v.reg : j.no) + (v && WS.fleetTag ? WS.fleetTag(v) : '') + '</span>' +
        '<div class="muted sm">' + esc((o ? o.name : '') + (f ? ' · ' + f.name : '')) + '</div></td>' +
        '<td>' + (e ? '<b>' + esc(e.qty + ' x ' + e.name) + '</b>' + (e.partNo ? '<div class="muted sm">' + esc(e.partNo) + '</div>' : '') + (e.note ? '<div class="muted sm">' + esc(e.note) + '</div>' : '')
          : '<span class="muted">Part not named</span><div class="muted sm">' + esc(String(j.notes || '').split('\n').slice(-1)[0] || '') + '</div>') + '</td>' +
        '<td class="hide-sm">' + (e ? esc(e.by) + '<div class="muted sm" data-ago="' + esc(e.at) + '">' + esc(WS.agoText(e.at)) + '</div>' : '') + '</td>' +
        '<td>' + (!e ? O.chip('waiting', 'warn') : e.status === 'ordered' ? O.chip('ordered' + (e.supplier ? ' from ' + e.supplier : ''), overdue ? 'bad' : 'go') + (e.due ? '<div class="muted sm">' + (overdue ? 'was due ' : 'due ') + esc(WS.dayName(e.due)) + '</div>' : '') : O.chip('waiting' + waitedFor(e.at), 'warn')) + '</td>' +
        '<td class="num" style="white-space:nowrap">' +
          (e && e.status === 'waiting' ? '<button class="btn alt sm" data-pword="' + esc(j.id + '|' + e.id) + '">Ordered</button> ' : '') +
          (e ? '<button class="btn sm" data-pwarr="' + esc(j.id + '|' + e.id) + '">Arrived</button> ' : '<button class="btn alt sm" data-pwname="' + esc(j.id) + '">Name the part</button> ') +
          '<button class="btn alt sm" data-pwjob="' + esc(j.id) + '">Job</button>' +
          (e ? ' <button class="btn alt sm" data-pwdel="' + esc(j.id + '|' + e.id) + '" style="color:var(--bad);font-weight:800">Remove</button>' : '') + '</td></tr>';
    }
    return '<div class="card" id="pwDesk"><div class="ch"><h2>Waiting on parts</h2><div class="sp">' +
      (wait.length ? O.chip(wait.length + ' waiting', 'warn') : O.chip('nothing waiting', 'ok')) + (ord.length ? ' ' + O.chip(ord.length + ' on order', 'go') : '') + '</div></div>' +
      (q.length ? '<div class="tablewrap"><table class="tbl"><thead><tr><th>Vehicle</th><th>Part</th><th class="hide-sm">Asked by</th><th>Where it is</th><th></th></tr></thead><tbody>' +
        wait.concat(ord).map(row).join('') + '</tbody></table></div>'
        : '<div class="muted sm" style="padding:6px 2px">No vehicle is waiting on parts. When a technician or the office sets a job to Waiting on parts, it shows here with the part.</div>') +
      '</div>';
  }
  function wireDesk() {
    function find(key) { var p = key.split('|'), j = WS.job(p[0]); return { j: j, e: j && (j.partsWait || []).filter(function (x) { return x.id === p[1]; })[0] }; }
    document.querySelectorAll('[data-pword]').forEach(function (b) { b.onclick = function () { var x = find(b.dataset.pword); if (x.e) ordered(x.j, x.e); }; });
    document.querySelectorAll('[data-pwarr]').forEach(function (b) { b.onclick = function () { var x = find(b.dataset.pwarr); if (x.e) arrived(x.j, x.e); }; });
    document.querySelectorAll('[data-pwname]').forEach(function (b) { b.onclick = function () { var j = WS.job(b.dataset.pwname); if (j) O.askPartsWait(j, function () { O.render(); }); }; });
    document.querySelectorAll('[data-pwjob]').forEach(function (b) { b.onclick = function () { O.jobCard(b.dataset.pwjob); }; });
    document.querySelectorAll('[data-pwdel]').forEach(function (b) { b.onclick = function () { var x = find(b.dataset.pwdel); if (x.e) O.removePartsWait(x.j, x.e); }; });
  }

  function install() {
    // the Parts and stock screen opens with the queue
    var s0 = S.stock, w0 = W.stock;
    if (s0) S.stock = function () {
      var h = s0.apply(this, arguments), at = h.indexOf('<div class="grid g4"');
      return at > 0 ? h.slice(0, at) + deskHtml() + h.slice(at) : deskHtml() + h;
    };
    if (w0) W.stock = function () { var r = w0.apply(this, arguments); wireDesk(); return r; };
    // the job card: what it is waiting for, and Waiting on parts in the bottom row
    var jc0 = O.jobCard;
    if (jc0) O.jobCard = function (id) {
      var r = jc0.apply(this, arguments);
      try {
        var j = WS.job(id), mb = document.querySelector('.modal .mb'), mf = document.querySelector('.modal .mf');
        if (j && mb && (j.partsWait || []).length && !$('jPw')) {
          var parts = mb.querySelector('#jParts');
          var html = '<div id="jPw" class="note" style="margin:12px 0"><b>Parts for this job:</b>' + j.partsWait.map(function (e) {
            return '<div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin-top:6px"><span>' + esc(e.qty + ' x ' + e.name) + ' (' + (e.status === 'arrived' ? 'arrived' : e.status === 'ordered' ? 'ordered' + (e.supplier ? ' from ' + e.supplier : '') + (e.due ? ', due ' + WS.dayName(e.due) : '') : 'waiting') + ')</span>' +
              '<button type="button" class="btn alt sm" data-jpwdel="' + esc(e.id) + '" style="color:var(--bad);font-weight:800">Remove</button></div>';
          }).join('') + '</div>';
          if (parts) parts.insertAdjacentHTML('beforebegin', html); else mb.insertAdjacentHTML('afterbegin', html);
          mb.querySelectorAll('[data-jpwdel]').forEach(function (b) {
            b.onclick = function () { var e = (j.partsWait || []).filter(function (x) { return x.id === b.dataset.jpwdel; })[0]; if (!e) return; O.closeModal(); O.removePartsWait(j, e, function () { O.jobCard(j.id); }); };
          });
        }
        if (j && mf && open(j) && j.status !== 'qc' && !$('jPwBtn')) {
          var ex = $('jExtra');
          var btn = '<button class="btn alt" id="jPwBtn">' + (j.status === 'waiting_parts' ? 'Another part needed' : 'Waiting on parts') + '</button>';
          if (ex) ex.insertAdjacentHTML('beforebegin', btn); else mf.insertAdjacentHTML('afterbegin', btn);
          $('jPwBtn').onclick = function () { O.closeModal(); O.askPartsWait(j, function () { O.jobCard(j.id); }); };
        }
      } catch (e) { console.warn('partsdesk', e); }
      return r;
    };
  }
  // loaded after office3.js, which has already started the app: hook in now and redraw if the parts screen is up
  install();
  if (O.screen === 'stock' && O.render) O.render();
})();

/* Stock desk: returns, stock checks and putting a count right by hand (the parts team's asks, 4 Dec call: "when I get a
   return slip from the supplier, I can take the part out of my system and out of my stock"; a stock check of what is on
   the shelves; a stock adjustment "just in case"; a stock check every six months).
   - A job card: Return on every part. Back on our shelf, or back to the supplier with their return note number, and why.
     The part comes off the job, off what is charged at QC, and off the job's invoice when that has not gone to Xero. An
     invoice already in Xero (or exported for it, or paid) is not changed: it says so and nothing moves.
   - Parts and stock: Stock check (count by bin, see the differences, tick the ones to put right), Back to a supplier (off
     the shelf), Stock history (every line, every part), and how many parts are due a count (every 6 months unless changed).
   - A part's box: its count with Put the count right (the new count and why), and its own history.
   Every change to a count is one history line (store.js, WS.stockMove). */
(function () {
  var O = WS.O; if (!O || !O.SCREENS) return;
  var $ = WS.$, esc = WS.esc, S = O.SCREENS, W = O.WIRE;
  function r2(n) { return Math.round((+n || 0) * 100) / 100; }
  function key(s) { return String(s || '').toLowerCase().replace(/[^a-z0-9]/g, ''); }
  function who() { return WS.stockWho(); }
  function signed(d) { d = r2(d); return (d > 0 ? '+' : '') + d; }
  function opts(list, cur) { return list.map(function (o) { return '<option value="' + esc(o[0]) + '"' + (o[0] === cur ? ' selected' : '') + '>' + esc(o[1]) + '</option>'; }).join(''); }
  function supList(id) {
    return '<datalist id="' + id + '">' + (WS.state.suppliers || []).slice().sort(function (a, b) { return String(a.name).localeCompare(String(b.name)); })
      .map(function (s) { return '<option value="' + esc(s.name) + '">'; }).join('') + '</datalist>';
  }
  function findSupplier(name, make) {
    var k = key(name); if (!k) return null;
    var s = (WS.state.suppliers || []).filter(function (x) { return key(x.name) === k; })[0];
    if (!s && make) { s = { id: 's_' + k.slice(0, 40) + '_' + Date.now().toString(36).slice(-4), name: String(name).trim().slice(0, 80), lead: 1 }; WS.state.suppliers = WS.state.suppliers || []; WS.state.suppliers.push(s); }
    return s || null;
  }
  var WHY_RET = [['', 'Pick one'], ['Wrong part', 'Wrong part'], ['Not needed', 'Not needed'], ['Faulty', 'Faulty'], ['Ordered too many', 'Ordered too many'], ['Something else', 'Something else (say below)']];
  var WHY_ADJ = [['', 'Pick one'], ['Counted the shelf', 'Counted the shelf'], ['Found more', 'Found more'], ['Damaged or thrown away', 'Damaged or thrown away'],
    ['Lost or missing', 'Lost or missing'], ['Used in the workshop, not on a job', 'Used in the workshop, not on a job'], ['Typed in wrong before', 'Typed in wrong before'], ['Something else', 'Something else (say below)']];
  function reason(selId, noteId) {
    var w = $(selId).value, n = $(noteId).value.trim();
    if (!w) return { bad: 'Say why: pick a reason.' };
    if (w === 'Something else' && !n) return { bad: 'Say what happened in the box below the reason.' };
    return { why: w, note: n };
  }
  function partLabel(s) { return s.name + (s.partNo ? ' · ' + s.partNo : ''); }
  function findPart(txt) {
    var t = String(txt || '').trim(), k = key(t), list = WS.state.stock || [];
    if (!k) return null;
    return list.filter(function (s) { return partLabel(s) === t; })[0] || list.filter(function (s) { return s.partNo && key(s.partNo) === k; })[0] ||
      list.filter(function (s) { return key(s.name) === k; })[0] || null;
  }

  /* ---------------- history ---------------- */
  function moveWhat(m) {
    var bits = [];
    if (m.j) bits.push(m.j);
    if (m.sup) bits.push(m.sup);
    if (m.ref) bits.push((m.k === 'ret' ? 'return note ' : m.k === 'in' || m.k === 'injob' ? 'invoice ' : '') + m.ref);
    return bits.join(', ');
  }
  function moveWhy(m) {
    var t = [];
    if (m.k === 'count' || m.k === 'adj') { if (m.cnt != null) t.push('counted ' + r2(m.cnt) + (m.sys != null ? ', system said ' + r2(m.sys) : '')); }
    if (m.why) t.push(m.why);
    if (m.note) t.push(m.note);
    return t.join('. ');
  }
  function histRows(list, withPart) {
    return list.map(function (m) {
      var s = withPart ? WS.stockItem(m.stockId) : null;
      return '<tr data-mv="' + esc(m.id) + '"><td style="white-space:nowrap">' + esc(WS.whenUK(m.at)) + '</td>' +
        (withPart ? '<td style="min-width:130px">' + esc(s ? s.name : '') + (s && s.partNo ? '<div class="muted sm">' + esc(s.partNo) + '</div>' : '') + '</td>' : '') +
        '<td>' + esc(WS.MOVE_KINDS[m.k] || m.k) + '</td>' +
        '<td class="num"><b style="color:' + (m.d < 0 ? 'var(--bad)' : m.d > 0 ? 'var(--ok)' : 'inherit') + '">' + esc(signed(m.d)) + '</b></td>' +
        '<td>' + esc(moveWhat(m)) + '</td><td class="hide-sm">' + esc(m.by || '') + '</td><td class="hide-sm muted sm">' + esc(moveWhy(m)) + '</td></tr>';
    }).join('');
  }
  function histTable(list, withPart) {
    if (!list.length) return '<div class="muted sm" id="shEmpty" style="padding:6px 2px">Nothing yet. Every time this count changes, a line goes here: who, when, how many and why.</div>';
    return '<div class="tablewrap"><table class="tbl" id="shTbl"><thead><tr><th>When</th>' + (withPart ? '<th>Part</th>' : '') + '<th>What</th><th class="num">How many</th><th>Job or supplier</th><th class="hide-sm">Who</th><th class="hide-sm">Why</th></tr></thead><tbody>' +
      histRows(list, withPart) + '</tbody></table></div>';
  }
  function allMoves(sid) {
    var out = [];
    (sid ? [WS.stockItem(sid)] : (WS.state.stock || [])).forEach(function (s) { if (s) out = out.concat(WS.stockMoves(s)); });
    return out.sort(function (a, b) { return String(b.at).localeCompare(String(a.at)) || (b.id < a.id ? -1 : b.id > a.id ? 1 : 0); });
  }
  /* each part keeps its newest WS.MOVE_KEEP lines (store.js): say so where the list stops */
  function oldNote(sid) {
    var gone = sid ? +(WS.stockItem(sid) || {}).mvOldN || 0 : (WS.state.stock || []).filter(function (s) { return +s.mvOldN > 0; }).length;
    if (!gone) return '';
    return '<div class="muted sm" id="shOld" style="margin-top:6px">' + (sid ? 'Older history not kept: ' + gone + ' earlier line' + (gone === 1 ? '' : 's') + '. Each part keeps its newest ' + WS.MOVE_KEEP + ' lines. The count still includes them.'
      : 'Older history not kept for ' + gone + ' part' + (gone === 1 ? '' : 's') + '. Each part keeps its newest ' + WS.MOVE_KEEP + ' lines.') + '</div>';
  }
  O.stockHistory = function (sid) {
    var s = sid ? WS.stockItem(sid) : null;
    O.modal(s ? 'History: ' + s.name : 'Stock history',
      '<div class="row"><label class="f"><span class="lb">Find</span><input class="in" id="shQ" placeholder="Part, job number, supplier or name" autocomplete="off"></label>' +
      '<label class="f" style="max-width:260px"><span class="lb">Show</span><select class="in" id="shK">' + opts([['', 'Everything']].concat(Object.keys(WS.MOVE_KINDS).map(function (k) { return [k, WS.MOVE_KINDS[k]]; })), '') + '</select></label></div>' +
      '<div id="shBody"></div>', null, null, 'wide', '<button class="btn alt" id="shCsv">Download for Excel</button>');
    function list() {
      var q = String($('shQ').value || '').toLowerCase(), k = $('shK').value;
      return allMoves(sid).filter(function (m) {
        if (k && m.k !== k) return false;
        if (!q) return true;
        var p = WS.stockItem(m.stockId) || {};
        return [p.name, p.partNo, m.j, m.sup, m.ref, m.by, m.why, m.note].join(' ').toLowerCase().indexOf(q) >= 0;
      });
    }
    function paint() {
      var l = list();
      $('shBody').innerHTML = histTable(l.slice(0, 300), !sid) + (l.length > 300 ? '<div class="muted sm" style="margin-top:6px">Showing the newest 300 of ' + l.length + '. Download for Excel has them all.</div>' : '') + oldNote(sid);
    }
    $('shQ').oninput = paint; $('shK').onchange = paint; paint();
    $('shCsv').onclick = function () {
      var rows = [['When', 'Part', 'Part number', 'What', 'How many', 'Job', 'Supplier', 'Note or invoice number', 'Who', 'Why']];
      list().forEach(function (m) { var p = WS.stockItem(m.stockId) || {}; rows.push([WS.whenUK(m.at), p.name || '', p.partNo || '', WS.MOVE_KINDS[m.k] || m.k, r2(m.d), m.j || '', m.sup || '', m.ref || '', m.by || '', moveWhy(m)]); });
      WS.download('stock-history-' + WS.day(0) + '.csv', WS.csv(rows));
      WS.toast('Stock history downloaded.', 'ok');
    };
  };

  /* ---------------- put the count right by hand ---------------- */
  O.stockAdjust = function (sid, after) {
    var s = WS.stockItem(sid); if (!s) return;
    WS.stockFix(s);
    O.modal('Put the count right: ' + s.name,
      '<div class="note" style="margin-bottom:12px">The system says <b id="saNow">' + r2(s.qty) + '</b> on the shelf' + (s.bin ? ' (bin ' + esc(s.bin) + ')' : '') + '.</div>' +
      '<div class="row"><label class="f" style="max-width:220px"><span class="lb">How many are on the shelf now</span><input class="in" id="saQty" type="number" step="any" inputmode="decimal" value=""></label>' +
      '<label class="f"><span class="lb">Why</span><select class="in" id="saWhy">' + opts(WHY_ADJ, '') + '</select></label></div>' +
      '<label class="f"><span class="lb">Anything else (optional)</span><input class="in" id="saNote" placeholder="Like two found in the van"></label>' +
      '<div class="hint" id="saSays">It goes in the history with your name, the time and why.</div>',
      'Put it right', function () {
        var raw = String($('saQty').value).trim(), v = parseFloat(raw);
        if (raw === '' || isNaN(v)) { WS.toast('Type how many are on the shelf now.', 'bad'); return; }
        var r = reason('saWhy', 'saNote'); if (r.bad) { WS.toast(r.bad, 'bad'); return; }
        WS.stockFix(s);
        var d = r2(r2(v) - (+s.qty || 0));
        if (!d) { O.closeModal(); WS.toast('The system already says ' + r2(v) + '. Nothing changed.', 'ok'); if (after) after(); return; }
        WS.stockMove(s, d, { k: 'adj', cnt: r2(v), sys: r2(s.qty), why: r.why, note: r.note });
        WS.save(); O.closeModal();
        WS.toast(s.name + ': now ' + r2(s.qty) + ' (' + signed(d) + '). It is in the history.', 'ok');
        if (after) after(); else O.render();
      });
    $('saQty').oninput = function () {
      var v = parseFloat($('saQty').value);
      $('saSays').textContent = isNaN(v) ? 'It goes in the history with your name, the time and why.' : 'From ' + r2(s.qty) + ' to ' + r2(v) + ' (' + signed(v - s.qty) + '). It goes in the history with your name, the time and why.';
    };
    setTimeout(function () { var q = $('saQty'); if (q) q.focus(); }, 60);
  };

  /* ---------------- off the shelf, back to the supplier ---------------- */
  O.returnToSupplier = function (sid) {
    var s0 = sid ? WS.stockItem(sid) : null, sp0 = s0 && WS.supplier ? WS.supplier(s0.supplierId) : null;
    O.modal('Back to a supplier',
      '<div class="hint" style="margin-bottom:10px">A part going back off the shelf, with the supplier\'s return note. It comes off the stock count. (A part on a job: open the job and press Return next to it.)</div>' +
      '<label class="f"><span class="lb">Part</span><input class="in" id="rsPart" list="rsParts" autocomplete="off" placeholder="Type the name or part number" value="' + esc(s0 ? partLabel(s0) : '') + '"></label>' +
      '<datalist id="rsParts">' + (WS.state.stock || []).slice(0, 3000).map(function (s) { return '<option value="' + esc(partLabel(s)) + '">' + esc(r2(s.qty) + ' on the shelf' + (s.bin ? ', bin ' + s.bin : '')) + '</option>'; }).join('') + '</datalist>' +
      '<div class="muted sm" id="rsHave" style="margin:-4px 0 10px"></div>' +
      '<div class="row"><label class="f" style="max-width:140px"><span class="lb">How many</span><input class="in" id="rsQty" type="number" min="0.01" step="any" value="1"></label>' +
      '<label class="f"><span class="lb">Supplier</span><input class="in" id="rsSup" list="rsSups" autocomplete="off" value="' + esc(sp0 ? sp0.name : '') + '"></label>' +
      '<label class="f"><span class="lb">Their return note number</span><input class="in" id="rsRef" placeholder="Off the return slip"></label></div>' + supList('rsSups') +
      '<div class="row"><label class="f"><span class="lb">Why</span><select class="in" id="rsWhy">' + opts(WHY_RET, '') + '</select></label>' +
      '<label class="f"><span class="lb">Anything else (optional)</span><input class="in" id="rsNote"></label></div>',
      'Send it back', function () {
        var s = findPart($('rsPart').value);
        if (!s) { WS.toast('Pick the part from the list (type its name or part number).', 'bad'); return; }
        var n = parseFloat($('rsQty').value); if (!(n > 0)) { WS.toast('How many is more than 0.', 'bad'); return; }
        var supName = $('rsSup').value.trim(); if (!supName) { WS.toast('Which supplier is it going back to?', 'bad'); return; }
        var r = reason('rsWhy', 'rsNote'); if (r.bad) { WS.toast(r.bad, 'bad'); return; }
        WS.stockFix(s);
        if (n > (+s.qty || 0) && !confirm('The system shows ' + r2(s.qty) + ' of ' + s.name + ' on the shelf. Send ' + r2(n) + ' back anyway? The count goes below what it should be and is flagged for a count.')) return;
        var sup = findSupplier(supName, true), ref = $('rsRef').value.trim();
        WS.stockMove(s, -n, { k: 'ret', sup: sup.name, sid: sup.id, ref: ref, why: r.why, note: r.note });
        WS.save(); O.closeModal(); O.render();
        WS.toast(r2(n) + ' x ' + s.name + ' back to ' + sup.name + (ref ? ' (return note ' + ref + ')' : '') + '. ' + r2(s.qty) + ' left on the shelf.', 'ok');
      });
    function have() { var s = findPart($('rsPart').value); $('rsHave').textContent = s ? r2(s.qty) + ' on the shelf' + (s.bin ? ', bin ' + s.bin : '') : ''; if (s && !$('rsSup').value) { var sp = WS.supplier ? WS.supplier(s.supplierId) : null; if (sp) $('rsSup').value = sp.name; } }
    $('rsPart').oninput = $('rsPart').onchange = have; have();
  };

  /* ---------------- a part off a job: back on the shelf or back to the supplier ---------------- */
  function partStock(p) {
    var list = WS.state.stock || [], s = p.stockId ? WS.stockItem(p.stockId) : null;
    if (!s && p.partNo) s = list.filter(function (x) { return x.partNo && key(x.partNo) === key(p.partNo); })[0] || null;
    if (!s) s = list.filter(function (x) { return key(x.name) === key(p.name) && (!p.partNo || !x.partNo); })[0] || null;
    return s;
  }
  /* why this job's invoice cannot be put right here ('' when it can, or there is none) */
  /* raised in the last 10 minutes: raisedAt on the invoice (office3.js), else the job's own note of it, else raised today */
  function raisedLately(inv, j) {
    var at = inv.raisedAt || '';
    if (!at) (j.audit || []).forEach(function (a) { if (String(a.what || '').indexOf('Invoice ' + inv.no + ' raised') === 0) at = a.at; });
    if (!at) return inv.date === WS.day(0);
    var ms = new Date(at).getTime();
    return isNaN(ms) || Date.now() - ms < 11 * 60000;   // stamps drop the seconds: 11 minutes covers a full 10
  }
  /* a job priced at QC charges from its own list (j.billing.parts): the part has to be on it, or the invoice cannot follow */
  function billPart(j, p) {
    return j.billing && j.billing.parts ? j.billing.parts.filter(function (x) { return key(x.name) === key(p.name) && key(x.partNo) === key(p.partNo); })[0] || null : null;
  }
  function billBlock(j, p) {
    if (!j.billing || billPart(j, p)) return '';
    return p.name + ' is not on what this job was priced at at QC (it may have been renamed there), so taking it off would leave ' + (j.invoiceId ? 'the invoice' : 'the price') + ' charging for it. Put it right on the QC pricing first, then do the return. Nothing has been changed: the part stays on this job.';
  }
  function invoiceBlock(j) {
    if (!j.invoiceId) return '';
    var inv = WS.invoice ? WS.invoice(j.invoiceId) : null;
    if (!inv) return 'This job has been invoiced, and your sign in does not see invoices, so the part cannot come off it here. Ask someone who sees money and invoices to do this return.';
    if (inv.xeroId || inv.xeroExported) return 'Invoice ' + inv.no + ' for this job has already gone to Xero, so it is not changed here. Raise a credit note for the customer in Xero. Nothing has been changed: the part stays on this job.';
    // new invoices go to Xero about 5 seconds after they are raised, from whichever device raised them, and this device only
    // hears the Xero number later: with the Xero link on, a new invoice, or one Xero turned away, is left alone
    var xeroOn = !!WS.XERO_LINK || !!(WS.xeroOk && WS.xeroOk());
    if (xeroOn && (inv.xeroError || raisedLately(inv, j))) return 'This invoice is on its way to Xero. Do the return as a credit instead, or try again in 10 minutes. Nothing has been changed: the part stays on this job.';
    if (inv.paid) return 'Invoice ' + inv.no + ' for this job is marked paid, so it is not changed here. Raise a credit note for the customer. Nothing has been changed: the part stays on this job.';
    if (window.NB && NB.canWrite && !NB.canWrite('invoices', inv.id)) return 'Invoice ' + inv.no + ' would change too, and your sign in cannot change invoices. Ask someone who sees money and invoices to do this return.';
    var q = WS.quoteJob(j);
    if (r2(q.total) !== r2(inv.total)) return 'Invoice ' + inv.no + ' (' + WS.money(inv.total) + ') no longer matches this job (' + WS.money(q.total) + '), so it is not changed by itself. Ask ApexLine to look at it. Nothing has been changed: the part stays on this job.';
    return '';
  }
  /* the invoice built again from the job, the same way it was raised (office3.js, O.createInvoice) */
  function putInvoiceRight(inv, j) {
    var q = WS.quoteJob(j);
    ['hours', 'rate', 'labour', 'partsNet', 'discount', 'net', 'vat', 'total', 'cost'].forEach(function (k) { inv[k] = q[k]; });
    inv.outHours = q.outHours || 0; inv.outRate = q.outRate || null;
    inv.parts = q.billed ? q.parts : (j.parts || []).concat(q.workParts || []);
    /* a raised invoice keeps its own words (8 Dec): each labour line keeps the wording it was raised with, write-up and all.
       A return changes parts, never labour, so the lines are the same ones; if they are not, the write-up goes on as when raised. */
    var old = inv.labourLines || [], nl = q.billed ? q.labourLines : null;
    if (nl) nl = old.length === nl.length ? nl.map(function (l, k) { return old[k] && old[k].desc ? Object.assign({}, l, { desc: old[k].desc }) : l; }) : (WS.writeUpLabour ? WS.writeUpLabour(j, nl) : nl);
    inv.labourLines = nl;
    var pl = q.billed ? q.priceLines : (j.priceLines || []), have = pl.map(function (l) { return String(l.name || ''); });   // review 8 Dec: the 0 lines the invoice was raised with stay
    pl = pl.concat((inv.priceLines || []).filter(function (l) { return l && l.note && have.indexOf(String(l.name || '')) < 0; }));
    inv.priceLines = pl.map(function (l) { var c = WS.xeroCodeFor ? WS.xeroCodeFor(l) : ''; return c ? Object.assign({}, l, { xeroCode: c }) : Object.assign({}, l); });
    inv.fixedNet = q.fixedNet || 0;
  }
  O.returnPart = function (j, i) {
    var p = (j.parts || [])[i]; if (!p) return;
    var block = invoiceBlock(j) || billBlock(j, p);
    if (block) { O.modal('Return ' + p.name, '<div class="flagbox" id="rpBlock">' + esc(block) + '</div>'); return; }
    var s = partStock(p), sp = s && WS.supplier ? WS.supplier(s.supplierId) : null, inv = j.invoiceId ? WS.invoice(j.invoiceId) : null;
    O.modal('Return a part from ' + (j.no || 'this job'),
      '<div class="note" style="margin-bottom:12px"><b>' + esc(r2(p.qty) + ' x ' + p.name) + '</b>' + (p.partNo ? ' <span class="muted">' + esc(p.partNo) + '</span>' : '') + ' is on this job.</div>' +
      '<div class="f"><span class="lb">Where is it going?</span><div class="inline" style="gap:10px;flex-wrap:wrap">' +
      '<label class="btn alt" style="gap:8px"><input type="radio" name="rpTo" id="rpShelf" value="shelf" checked> Back on our shelf</label>' +
      '<label class="btn alt" style="gap:8px"><input type="radio" name="rpTo" id="rpSupp" value="supplier"> Back to the supplier</label></div></div>' +
      '<div class="row"><label class="f" style="max-width:140px"><span class="lb">How many</span><input class="in" id="rpQty" type="number" min="0.01" step="any" value="' + r2(p.qty) + '"></label>' +
      '<label class="f"><span class="lb">Why</span><select class="in" id="rpWhy">' + opts(WHY_RET, '') + '</select></label></div>' +
      '<div id="rpSupBox" hidden><div class="row"><label class="f"><span class="lb">Supplier</span><input class="in" id="rpSup" list="rpSups" autocomplete="off" value="' + esc(sp ? sp.name : '') + '"></label>' +
      '<label class="f"><span class="lb">Their return note number</span><input class="in" id="rpRef" placeholder="Off the return slip"></label></div></div>' + supList('rpSups') +
      '<label class="f"><span class="lb">Anything else (optional)</span><input class="in" id="rpNote"></label>' +
      '<div class="note" id="rpSays" style="margin-top:6px"></div>',
      'Return it', function () {
        var n = parseFloat($('rpQty').value), to = $('rpSupp').checked ? 'supplier' : 'shelf';
        if (!(n > 0)) { WS.toast('How many is more than 0.', 'bad'); return; }
        if (n > +p.qty) { WS.toast('There ' + (+p.qty === 1 ? 'is' : 'are') + ' only ' + r2(p.qty) + ' on this job.', 'bad'); return; }
        var r = reason('rpWhy', 'rpNote'); if (r.bad) { WS.toast(r.bad, 'bad'); return; }
        var supName = to === 'supplier' ? $('rpSup').value.trim() : '';
        if (to === 'supplier' && !supName) { WS.toast('Which supplier is it going back to?', 'bad'); return; }
        var b2 = invoiceBlock(j) || billBlock(j, p); if (b2) { O.closeModal(); O.modal('Return ' + p.name, '<div class="flagbox" id="rpBlock">' + esc(b2) + '</div>'); return; }
        var me = who(), was = inv ? inv.total : null, ref = to === 'supplier' ? $('rpRef').value.trim() : '';
        // the job, and what is charged for it at QC
        var at = (j.parts || []).indexOf(p); if (at < 0) { O.closeModal(); WS.toast('That part has already come off this job.', 'bad'); return; }
        if (n >= +p.qty) j.parts.splice(at, 1); else p.qty = r2(p.qty - n);
        var bp = billPart(j, p);
        if (bp) { if (n >= +bp.qty) j.billing.parts.splice(j.billing.parts.indexOf(bp), 1); else bp.qty = r2(bp.qty - n); }
        // the shelf: a part typed on the job that was never on the stock list gets a line, so the history has a home
        if (!s) {
          s = { id: WS.uid('p_'), name: p.name, partNo: p.partNo || '', bin: '', qty: 0, min: 0, cost: +p.cost || 0, warranty: 12, supplierId: sp ? sp.id : '', onOrder: 0, source: 'Returned from a job' };
          WS.state.stock.push(s);
        }
        var info = { j: j.no || '', ji: j.id, why: r.why, note: r.note, by: me }, sup = null;
        WS.stockMove(s, n, Object.assign({ k: 'back' }, info));
        if (to === 'supplier') { sup = findSupplier(supName, true); WS.stockMove(s, -n, Object.assign({ k: 'ret', sup: sup.name, sid: sup.id, ref: ref }, info)); }
        if (inv) putInvoiceRight(inv, j);
        WS.audit(j, me, 'Returned ' + r2(n) + ' x ' + p.name + (sup ? ' to ' + sup.name + (ref ? ' (return note ' + ref + ')' : '') : ' to the shelf') + ': ' + r.why + (r.note ? ', ' + r.note : '') +
          (inv ? '. Invoice ' + inv.no + ' put right: ' + WS.money(was) + ' to ' + WS.money(inv.total) : ''));
        WS.save(); O.closeModal();
        WS.toast(r2(n) + ' x ' + p.name + (sup ? ' back to ' + sup.name : ' back on the shelf') + '. Off ' + (j.no || 'the job') + (inv ? ' and invoice ' + inv.no + ' (now ' + WS.money(inv.total) + ')' : '') + '.', 'ok');
        O.jobCard(j.id);
      });
    function says() {
      var n = parseFloat($('rpQty').value) || 0, sup = $('rpSupp').checked;
      $('rpSupBox').hidden = !sup;
      $('rpSays').textContent = 'It comes off this job' + (inv ? ' and off invoice ' + inv.no + ', which has not gone to Xero yet' : j.billing ? ' and off what is charged for it' : '') + '. ' +
        (sup ? 'It goes back to the supplier: the shelf count stays at ' + r2(s ? s.qty : 0) + '.' : 'It goes back on the shelf: ' + r2(s ? s.qty : 0) + ' becomes ' + r2((s ? +s.qty : 0) + n) + '.');
    }
    $('rpShelf').onchange = $('rpSupp').onchange = $('rpQty').oninput = says; says();
  };

  /* ---------------- stock check ---------------- */
  var DKEY = (WS.KEY || 'ws') + ':stockcheck';
  function draft() { try { var d = JSON.parse(localStorage.getItem(DKEY) || 'null'); if (d && d.lines) return d; } catch (e) { } return { lines: {} }; }
  function keepDraft(d) { try { localStorage.setItem(DKEY, JSON.stringify(d)); } catch (e) { } }
  function dropDraft() { try { localStorage.removeItem(DKEY); } catch (e) { } }
  function bins() { var b = {}; (WS.state.stock || []).forEach(function (s) { b[String(s.bin || '').trim()] = 1; }); return Object.keys(b).sort(function (x, y) { return x === '' ? 1 : y === '' ? -1 : x.localeCompare(y, undefined, { numeric: true }); }); }
  function shelfOrder(a, b) { return String(a.bin || '~').localeCompare(String(b.bin || '~'), undefined, { numeric: true }) || String(a.name).localeCompare(String(b.name)); }
  O.stockCheck = function () {
    var d = draft(), bl = bins();
    O.modal('Stock check',
      '<div class="hint" style="margin-bottom:10px">Count what is on the shelf and type it in. A part left blank was not counted and stays as it is. Your counts are kept on this device as you go. Nothing changes until you press Put these right on the next step.</div>' +
      '<div class="row"><label class="f" style="max-width:240px"><span class="lb">Which bin</span><select class="in" id="scBin">' + opts([['*', 'Every bin']].concat(bl.map(function (b) { return [b, b ? 'Bin ' + b : 'No bin']; })), d.bin || '*') + '</select></label>' +
      '<label class="f"><span class="lb">Find a part</span><input class="in" id="scQ" placeholder="Name or part number" autocomplete="off"></label></div>' +
      '<div class="tablewrap"><table class="tbl" id="scTbl"><thead><tr><th class="hide-sm">Bin</th><th>Part</th><th class="hide-sm">Number</th><th class="num">System says</th><th class="num">Counted</th><th class="num">Difference</th></tr></thead><tbody></tbody></table></div>' +
      '<div class="muted sm" id="scSum" style="margin-top:8px"></div>',
      'See the differences', function () { O.stockCheckReview(); }, 'wide', '<button class="btn alt" id="scClear">Start again</button>');
    function sum() {
      var dd = draft(), ids = Object.keys(dd.lines), diff = ids.filter(function (id) { var l = dd.lines[id]; return r2(l.cnt) !== r2(l.sys); }).length;
      $('scSum').textContent = ids.length ? ids.length + ' counted so far, ' + diff + ' different from the system.' : 'Nothing counted yet.';
    }
    function paint() {
      var b = $('scBin').value, q = key($('scQ').value), dd = draft();
      var list = (WS.state.stock || []).filter(function (s) { return (b === '*' || String(s.bin || '').trim() === b) && (!q || key(s.name + ' ' + (s.partNo || '')).indexOf(q) >= 0); }).sort(shelfOrder);
      document.querySelector('#scTbl tbody').innerHTML = list.length ? list.map(function (s) {
        var l = dd.lines[s.id], dif = l ? r2(l.cnt - l.sys) : null;
        return '<tr data-scrow="' + esc(s.id) + '"><td class="hide-sm">' + esc(s.bin || '') + '</td><td style="min-width:130px">' + esc(s.name) + '</td><td class="hide-sm muted sm">' + esc(s.partNo || '') + '</td>' +
          '<td class="num">' + r2(s.qty) + '</td><td class="num"><input class="in" type="number" step="any" inputmode="decimal" data-sc="' + esc(s.id) + '" value="' + (l ? r2(l.cnt) : '') + '" style="width:72px;text-align:right" aria-label="Counted for ' + esc(s.name) + '"></td>' +
          '<td class="num" data-scd="' + esc(s.id) + '">' + (dif == null ? '' : dif ? '<b style="color:var(--bad)">' + signed(dif) + '</b>' : '<span class="muted">matches</span>') + '</td></tr>';
      }).join('') : '<tr><td colspan="6" class="muted">No parts in this bin.</td></tr>';
      document.querySelectorAll('[data-sc]').forEach(function (inp) {
        inp.oninput = function () {
          var dd2 = draft(), s = WS.stockItem(inp.dataset.sc), v = String(inp.value).trim(), cell = document.querySelector('[data-scd="' + inp.dataset.sc + '"]');
          if (!s) return;
          if (v === '' || isNaN(parseFloat(v))) { delete dd2.lines[s.id]; cell.innerHTML = ''; }
          else { var c = r2(parseFloat(v)); dd2.lines[s.id] = { cnt: c, sys: r2(s.qty), at: WS.nowStamp() }; var dif = r2(c - s.qty); cell.innerHTML = dif ? '<b style="color:var(--bad)">' + signed(dif) + '</b>' : '<span class="muted">matches</span>'; }
          dd2.bin = $('scBin').value; keepDraft(dd2); sum();
        };
      });
      sum();
    }
    $('scBin').onchange = function () { var dd = draft(); dd.bin = $('scBin').value; keepDraft(dd); paint(); };
    $('scQ').oninput = paint;
    $('scClear').onclick = function () { if (!Object.keys(draft().lines).length || confirm('Clear every count typed so far on this device?')) { dropDraft(); paint(); } };
    paint();
  };
  O.stockCheckReview = function () {
    var dd = draft(), rows = Object.keys(dd.lines).map(function (id) { var s = WS.stockItem(id), l = dd.lines[id]; return s ? { s: s, cnt: r2(l.cnt), sys: r2(l.sys), d: r2(l.cnt - l.sys) } : null; }).filter(Boolean);
    if (!rows.length) { WS.toast('Type a count for at least one part.', 'bad'); return; }
    rows.sort(function (a, b) { return shelfOrder(a.s, b.s); });
    var diffs = rows.filter(function (x) { return x.d; }), same = rows.length - diffs.length;
    O.modal('Stock check: the differences',
      '<div class="note" style="margin-bottom:12px">You counted <b>' + rows.length + '</b> part' + (rows.length === 1 ? '' : 's') + '. <b>' + same + '</b> match' + (same === 1 ? 'es' : '') + ' the system' +
      (diffs.length ? ', <b>' + diffs.length + '</b> ' + (diffs.length === 1 ? 'is' : 'are') + ' different. Untick any you want to count again: they are left as they are.' : '. Nothing needs putting right.') + '</div>' +
      (diffs.length ? '<div class="tablewrap"><table class="tbl" id="srTbl"><thead><tr><th>Put right</th><th>Part</th><th class="hide-sm">Bin</th><th class="num">System said</th><th class="num">Counted</th><th class="num">Difference</th><th class="num hide-sm">At cost</th></tr></thead><tbody>' +
        diffs.map(function (x) {
          return '<tr><td><input type="checkbox" data-srok="' + esc(x.s.id) + '" checked aria-label="Put ' + esc(x.s.name) + ' right"></td><td style="min-width:130px">' + esc(x.s.name) + (x.s.partNo ? '<div class="muted sm">' + esc(x.s.partNo) + '</div>' : '') + '</td>' +
            '<td class="hide-sm">' + esc(x.s.bin || '') + '</td><td class="num">' + x.sys + (r2(x.s.qty) !== x.sys ? '<div class="muted sm">now ' + r2(x.s.qty) + '</div>' : '') + '</td><td class="num">' + x.cnt + '</td>' +
            '<td class="num"><b style="color:var(--bad)">' + signed(x.d) + '</b></td><td class="num hide-sm">' + WS.money(r2(x.d * (+x.s.cost || 0))) + '</td></tr>';
        }).join('') + '</tbody></table></div><div class="muted sm" id="srVal" style="margin-top:6px"></div>' : '') +
      (rows.some(function (x) { return r2(x.s.qty) !== x.sys; }) ? '<div class="hint" style="margin-top:8px">A part that was used or booked in while you were counting shows "now": that change is kept on top of your count.</div>' : '') +
      '<label class="f" style="margin-top:12px"><span class="lb">Note for the history (optional)</span><input class="in" id="srNote" placeholder="Like six monthly stock check"></label>',
      'Put these right', function () {
        var note = $('srNote').value.trim(), ck = WS.uid('ck'), put = 0, skipped = 0, val = 0;
        rows.forEach(function (x) {
          var tick = x.d ? document.querySelector('[data-srok="' + x.s.id + '"]') : null;
          if (x.d && tick && !tick.checked) { skipped++; return; }
          WS.stockMove(x.s, x.d, { k: 'count', cnt: x.cnt, sys: x.sys, ck: ck, why: 'Stock check', note: note });
          if (x.d) { put++; val += x.d * (+x.s.cost || 0); }
        });
        var c = Object.assign({}, WS.state.stockChecks && typeof WS.state.stockChecks === 'object' ? WS.state.stockChecks : {});
        c['c_' + ck] = { at: WS.nowStamp(), by: who(), bin: dd.bin && dd.bin !== '*' ? dd.bin : '', counted: rows.length - skipped, same: same, put: put, skipped: skipped, value: r2(val), note: note };
        WS.state.stockChecks = c;
        dropDraft(); WS.save(); O.closeModal(); O.render();
        WS.toast('Stock check saved: ' + (rows.length - skipped) + ' counted, ' + put + ' put right' + (skipped ? ', ' + skipped + ' left to count again' : '') + '.', 'ok');
      }, 'wide', '<button class="btn alt" id="srBack">Keep counting</button>');
    function val() { var v = 0; diffs.forEach(function (x) { var t = document.querySelector('[data-srok="' + x.s.id + '"]'); if (t && t.checked) v += x.d * (+x.s.cost || 0); }); if ($('srVal')) $('srVal').textContent = 'Ticked differences at cost: ' + WS.money(r2(v)) + '.'; }
    document.querySelectorAll('[data-srok]').forEach(function (t) { t.onchange = val; }); val();
    $('srBack').onclick = function () { O.stockCheck(); };
  };

  /* ---------------- when the next stock check is due ---------------- */
  function checks() { var c = WS.state.stockChecks; return c && typeof c === 'object' && !Array.isArray(c) ? c : {}; }
  function every() { var m = parseInt(checks().every, 10); return m > 0 ? m : 6; }   // 6 months unless the parts team changes it on screen
  function addMonths(iso, m) { var d = new Date(iso + 'T12:00:00'); d.setMonth(d.getMonth() + m); return d.toISOString().slice(0, 10); }
  function lastCount(s) { var a = String(s.mvLastCount || ''); Object.keys(s).forEach(function (k) { var m = s[k]; if (k.slice(0, 3) === 'mv_' && m && m.k === 'count' && String(m.at) > a) a = String(m.at); }); return a; }
  WS.stockCheckDue = function () {
    var list = WS.state.stock || [], cut = addMonths(WS.day(0), -every()), due = 0, oldest = '';
    list.forEach(function (s) { var a = lastCount(s).slice(0, 10); if (!a || a <= cut) due++; else if (!oldest || a < oldest) oldest = a; });
    return { n: list.length, due: due, next: oldest ? addMonths(oldest, every()) : '' };
  };
  function deskCard() {
    var d = WS.stockCheckDue(), m = every();
    var line = !d.n ? 'No parts on the stock list yet.' : d.due ? '<b>' + d.due + ' of ' + d.n + ' parts</b> ' + (d.due === 1 ? 'has' : 'have') + ' not been counted in the last ' + m + ' month' + (m === 1 ? '' : 's') + '. A stock check is due.'
      : 'Every part has been counted in the last ' + m + ' month' + (m === 1 ? '' : 's') + '. The next stock check is due by ' + esc(WS.dateUK(d.next)) + '.';
    return '<div class="card" id="sdCard"><div class="ch"><h2>Stock check and returns</h2></div>' +
      '<div class="inline" style="gap:10px;flex-wrap:wrap;margin-bottom:12px"><button class="btn" id="sdCheck">Stock check</button><button class="btn alt" id="sdRet">Back to a supplier</button><button class="btn alt" id="sdHist">Stock history</button></div>' +
      '<div class="' + (d.due ? 'flagbox' : 'note') + '" id="sdDue">' + line + '</div>' +
      '<div class="inline muted sm" style="gap:8px;margin-top:10px;flex-wrap:wrap">Count every part every <input class="in" id="sdEvery" type="number" min="1" max="36" step="1" value="' + m + '" style="width:70px" aria-label="Months between stock checks"> months <button class="btn alt sm" id="sdEverySave">Save</button></div></div>';
  }
  var s0 = S.stock, w0 = W.stock;
  if (s0) S.stock = function () {
    var h = s0.apply(this, arguments), at = h.indexOf('<div class="grid g4"');
    return at > 0 ? h.slice(0, at) + deskCard() + h.slice(at) : deskCard() + h;
  };
  W.stock = function () {
    var r = w0 ? w0.apply(this, arguments) : null;
    if ($('sdCheck')) $('sdCheck').onclick = function () { O.stockCheck(); };
    if ($('sdRet')) $('sdRet').onclick = function () { O.returnToSupplier(); };
    if ($('sdHist')) $('sdHist').onclick = function () { O.stockHistory(); };
    if ($('sdEverySave')) $('sdEverySave').onclick = function () {
      var m = parseInt($('sdEvery').value, 10);
      if (!(m >= 1 && m <= 36)) { WS.toast('Months is a whole number from 1 to 36.', 'bad'); return; }
      if (m === every()) { WS.toast('Nothing changed.', 'ok'); return; }   // a Save with nothing changed writes nothing
      WS.state.stockChecks = Object.assign({}, checks(), { every: m });
      WS.save(); O.render(); WS.toast('A stock check is now due every ' + m + ' month' + (m === 1 ? '' : 's') + '.', 'ok');
    };
    return r;
  };

  /* ---------------- a part's box: the count, Put the count right, and its history ---------------- */
  O.stockEdit = function (id) {
    var s = WS.stockItem(id); if (!s) return;
    WS.stockFix(s);
    var hist = WS.stockMoves(s);
    O.modal(s.name,
      '<div class="note" style="display:flex;align-items:center;gap:14px;flex-wrap:wrap;margin-bottom:12px"><div><div class="muted sm">In stock</div><div id="sNow" style="font-size:26px;font-weight:800">' + r2(s.qty) + '</div></div>' +
      '<button class="btn" id="sAdj">Put the count right</button><button class="btn alt" id="sRetS">Back to the supplier</button></div>' +
      '<div class="row"><label class="f"><span class="lb">Minimum</span><input class="in" id="sMin" type="number" value="' + esc(s.min == null ? 0 : s.min) + '"></label>' +
      '<label class="f"><span class="lb">Cost</span><input class="in" id="sCost" type="number" step="0.01" value="' + esc(s.cost == null ? 0 : s.cost) + '"></label>' +
      '<label class="f"><span class="lb">Sell each</span><input class="in" id="sSell" type="number" step="0.01" min="0" value="' + (+s.sell > 0 ? s.sell : '') + '" placeholder="Blank: cost plus markup"></label></div>' +
      '<div class="row"><label class="f"><span class="lb">Bin</span><input class="in" id="sBin" value="' + esc(s.bin || '') + '"></label>' +
      '<label class="f"><span class="lb">Part number</span><input class="in" id="sNo" value="' + esc(s.partNo || '') + '"></label>' +
      '<label class="f"><span class="lb">Warranty months</span><input class="in" id="sWar" type="number" value="' + esc(s.warranty == null ? 0 : s.warranty) + '"></label></div>' +
      '<div class="hint">The count changes by itself when a part goes on a job, comes back, is booked in or goes back to a supplier. To change it by hand, press Put the count right and say why.</div>' +
      '<h3 style="margin:16px 0 8px">History</h3>' + histTable(hist.slice(0, 10), false) +
      (hist.length > 10 ? '<button class="btn alt sm" id="sHistAll" style="margin-top:8px">See all ' + hist.length + '</button>' : '') + (hist.length <= 10 ? oldNote(s.id) : ''),
      'Save', function () {
        var ch = 0;
        function num(v, int) { var n = int ? parseInt(v, 10) : parseFloat(v); return isNaN(n) ? 0 : n; }
        var mn = num($('sMin').value, true); if ((+s.min || 0) !== mn) { s.min = mn; ch++; }
        var c = num($('sCost').value); if ((+s.cost || 0) !== c) { s.cost = c; ch++; }
        var sv = parseFloat($('sSell').value); sv = sv > 0 ? r2(sv) : 0;
        if ((+s.sell > 0 ? +s.sell : 0) !== sv) { if (sv) s.sell = sv; else delete s.sell; ch++; }
        var b = $('sBin').value; if (String(s.bin || '') !== b) { s.bin = b; ch++; }
        var no = $('sNo').value; if (String(s.partNo || '') !== no) { s.partNo = no; ch++; }
        var w = num($('sWar').value, true); if ((+s.warranty || 0) !== w) { s.warranty = w; ch++; }
        O.closeModal();
        if (!ch) { WS.toast('Nothing changed.', 'ok'); return; }
        WS.save(); O.render();
        WS.toast(s.name + ' updated.', 'ok');
      });
    $('sAdj').onclick = function () { O.stockAdjust(s.id, function () { O.render(); O.stockEdit(s.id); }); };
    $('sRetS').onclick = function () { O.returnToSupplier(s.id); };
    if ($('sHistAll')) $('sHistAll').onclick = function () { O.stockHistory(s.id); };
  };

  /* ---------------- the job card: Return next to every part ---------------- */
  var jc0 = O.jobCard;
  if (jc0) O.jobCard = function (id) {
    var r = jc0.apply(this, arguments);
    try {
      var j = WS.job(id);
      if (j && j.status !== 'cancelled' && !j.deleted && (j.parts || []).length) {
        document.querySelectorAll('.modal #jParts tbody tr').forEach(function (tr, i) {
          if (i >= j.parts.length || tr.querySelector('[data-pret]')) return;
          var td = tr.querySelector('td'); if (!td) return;
          td.insertAdjacentHTML('beforeend', ' <button class="btn alt sm" data-pret="' + i + '" style="margin-left:6px">Return</button>');
        });
        document.querySelectorAll('.modal [data-pret]').forEach(function (b) {
          b.onclick = function () { O.closeModal(); O.returnPart(j, +b.dataset.pret); };
        });
      }
    } catch (e) { console.warn('stock desk', e); }
    return r;
  };
  if (O.screen === 'stock' && O.render) O.render();
})();
