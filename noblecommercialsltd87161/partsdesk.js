/* The parts desk (George, 3 Dec 12:36 and 12:38: "if we click on waiting parts, we'd want a list of the lorries that are in a
   queue waiting parts, and what exactly parts it is, so the partsman can come in, right, bang, that one needs a drag link";
   "we need a stock sort of management... what we have got in stock, what's on order, what vehicles are waiting on parts").
   Every part a job is waiting for is kept on the job as j.partsWait: [{ id, name, partNo, qty, note, by, at, status:
   'waiting' | 'ordered' | 'arrived', supplier, due, orderedBy, orderedAt, arrivedBy, arrivedAt }].
   Setting a job to Waiting on parts asks which part (the iPad in fitter.js, the office here). The Parts and stock screen opens
   with Waiting on parts at the top: Ordered (who from, due when), then Arrived, which puts the job back on the technician's
   list once nothing else is outstanding on it, and tells the office and the technician. Nothing is deleted. */
(function () {
  var $ = WS.$, esc = WS.esc, O = WS.O, S = O.SCREENS, W = O.WIRE;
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
      '<label class="f"><span class="lb">Anything else (optional)</span><input class="in" id="pwNote" placeholder="Like ordered from Harris DAF this morning"></label>',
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
          '<button class="btn alt sm" data-pwjob="' + esc(j.id) + '">Job</button></td></tr>';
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
          var html = '<div id="jPw" class="note" style="margin:12px 0"><b>Parts for this job:</b> ' + j.partsWait.map(function (e) {
            return esc(e.qty + ' x ' + e.name) + ' (' + (e.status === 'arrived' ? 'arrived' : e.status === 'ordered' ? 'ordered' + (e.supplier ? ' from ' + e.supplier : '') + (e.due ? ', due ' + WS.dayName(e.due) : '') : 'waiting') + ')';
          }).join(', ') + '</div>';
          if (parts) parts.insertAdjacentHTML('beforebegin', html); else mb.insertAdjacentHTML('afterbegin', html);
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
