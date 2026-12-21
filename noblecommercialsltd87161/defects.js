/* Defects on a booking (George, 1 Dec): each defect the customer reports is its own line with its own time,
   like "headlight out 0.25, marker light out 0.25, wheel bearing 2". The total fills "How long should it take"
   (still editable). Each defect goes on the job as its own task line, so the office job card and the fitter app
   show it with a tick box, and it saves with the job like any task (no new table).
   A defect task is { id: 'd...', text: 'headlight out (15m)', desc, hours, bd: true, done }.
   On Book in (under the job type) and on the office job card (Edit defects). Installed as the app starts. */
(function () {
  var $ = WS.$, esc = WS.esc, O = WS.O, S = O.SCREENS, W = O.WIRE;
  function r2(n) { return Math.round((+n || 0) * 100) / 100; }
  function label(d) { return String(d.desc || '').trim() + (+d.hours > 0 ? ' (' + WS.dur(+d.hours) + ')' : ''); }
  function total(list) { return r2(list.reduce(function (s, d) { return s + (+d.hours || 0); }, 0)); }
  WS.bookedDefects = function (j) { return (j && j.tasks || []).filter(function (t) { return t.bd && !t.sd; }); };   // sd: found on the sheet (fitter.js)
  function clean(list) {
    return list.map(function (d) { return { desc: String(d.desc || '').trim().slice(0, 200), hours: Math.max(0, r2(d.hours)) }; })
      .filter(function (d) { return d.desc; });
  }
  /* the editor: rows of description and hours, + Add defect, the total */
  function editor(pre, list) {
    return '<div class="dfx" id="' + pre + 'Dfx"><div class="lb" style="margin-bottom:6px">Defects <span class="muted sm">(each one with its own time)</span></div>' +
      '<div id="' + pre + 'DfxRows">' + rows(pre, list) + '</div>' +
      '<div class="inline" style="gap:10px;margin-top:6px;flex-wrap:wrap"><button type="button" class="btn alt sm" id="' + pre + 'DfxAdd">+ Add defect</button>' +
      (pre === 'bk' ? '<button type="button" class="btn alt sm" id="bkSvxAdd">+ Add service</button>' : '') +
      '<span class="muted sm" id="' + pre + 'DfxTot"></span></div>' +
      (pre === 'bk' ? '<div id="bkSvx" style="margin-top:10px" hidden><div class="lb" style="margin-bottom:6px">Services <span class="muted sm">(at their price list price, not on time)</span></div><div id="bkSvxRows"></div></div>' : '') +
      '</div>';
  }
  function rows(pre, list) {
    return list.map(function (d, i) {
      return '<div class="dfx-r"><input class="in" data-dfd="' + i + '" placeholder="Like headlight out" value="' + esc(d.desc || '') + '" aria-label="Defect ' + (i + 1) + '">' +
        '<input class="in" data-dfh="' + i + '" type="number" step="0.25" min="0" placeholder="Hours" value="' + (d.hours === '' || d.hours == null ? '' : d.hours) + '" aria-label="Hours for defect ' + (i + 1) + '">' +
        '<button type="button" class="btn alt sm" data-dfx="' + i + '" aria-label="Remove defect ' + (i + 1) + '">Remove</button></div>';
    }).join('');
  }
  /* wire an editor; onTotal(hours) runs whenever the times change */
  function wire(pre, list, onChange) {
    var box = $(pre + 'DfxRows');
    function paintTot() {
      var t = total(clean(list)), n = clean(list).length;
      $(pre + 'DfxTot').textContent = n ? n + ' defect' + (n > 1 ? 's' : '') + ', ' + WS.dur(t) + ' in all' : '';
      if (onChange) onChange(t, n);
    }
    function redraw(focusLast) {
      box.innerHTML = rows(pre, list);
      box.querySelectorAll('[data-dfd]').forEach(function (el) { el.oninput = function () { list[+el.dataset.dfd].desc = el.value; paintTot(); }; });
      box.querySelectorAll('[data-dfh]').forEach(function (el) { el.oninput = function () { list[+el.dataset.dfh].hours = el.value; paintTot(); }; });
      box.querySelectorAll('[data-dfx]').forEach(function (el) { el.onclick = function () { list.splice(+el.dataset.dfx, 1); redraw(); paintTot(); }; });
      if (focusLast) { var ins = box.querySelectorAll('[data-dfd]'); if (ins.length) ins[ins.length - 1].focus(); }
    }
    $(pre + 'DfxAdd').onclick = function () { list.push({ desc: '', hours: '' }); redraw(true); };
    box.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' && e.target.dataset && (e.target.dataset.dfd != null || e.target.dataset.dfh != null)) { e.preventDefault(); list.push({ desc: '', hours: '' }); redraw(true); }
    });
    redraw(); paintTot();
  }
  /* services on Book in (George, 2 Dec): pick from the price list (a steam clean, a brake test, MOT prep), not a defect on time.
     Each one goes on the job as a price list line at this customer's price (Pass QC ticks it for the invoice) and as a task
     line, so the fitter sees it with a tick box. */
  function svcItems() { return (WS.state.prices || []).filter(function (p) { return p.price != null && !/labour rates/i.test(p.section || ''); }); }
  function svcOpts(sel) {
    var secs = [], seen = {};
    svcItems().forEach(function (p) { if (!seen[p.section]) { seen[p.section] = 1; secs.push(p.section); } });
    return '<option value="">Pick a service</option>' + secs.map(function (s) {
      return '<optgroup label="' + esc(s) + '">' + svcItems().filter(function (p) { return p.section === s; }).map(function (p) {
        return '<option value="' + esc(p.id) + '"' + (p.id === sel ? ' selected' : '') + '>' + esc(p.name) + '</option>'; }).join('') + '</optgroup>';
    }).join('');
  }
  function svcName(p) { return p.section + ': ' + p.name; }
  function svcQty(p) {   // per axle: the vehicle's axles when it is picked; else one
    if (!p || !/axle/i.test(p.unit || '')) return 1;
    var v = WS.vehicle && O.bookinDraft && O.bookinDraft.veh ? WS.vehicle(O.bookinDraft.veh) : null;
    return v && WS.expectedAxles ? WS.expectedAxles(v) : 1;
  }
  function cleanSvc(list) {
    return list.map(function (s) { var p = WS.priceItem ? WS.priceItem(s.priceId) : null; return p ? { priceId: p.id, qty: +s.qty > 0 ? r2(s.qty) : 1, p: p } : null; }).filter(Boolean);
  }
  function wireSvc(list) {
    var box = $('bkSvxRows'), wrap = $('bkSvx'); if (!box) return;
    function redraw(focusLast) {
      wrap.hidden = !list.length;
      box.innerHTML = list.map(function (s, i) {
        var p = WS.priceItem ? WS.priceItem(s.priceId) : null;
        return '<div class="dfx-r"><select class="in" data-svp="' + i + '" aria-label="Service ' + (i + 1) + '">' + svcOpts(s.priceId) + '</select>' +
          '<input class="in" data-svq="' + i + '" type="number" step="0.25" min="0.25" value="' + esc(String(s.qty || 1)) + '" aria-label="How many' + (p && p.unit && p.unit !== 'each' ? ' (' + esc(p.unit) + 's)' : '') + '" title="' + (p && p.unit && p.unit !== 'each' ? 'Per ' + esc(p.unit) : 'How many') + '">' +
          '<button type="button" class="btn alt sm" data-svx="' + i + '" aria-label="Remove service ' + (i + 1) + '">Remove</button></div>';
      }).join('');
      box.querySelectorAll('[data-svp]').forEach(function (el) { el.onchange = function () { var s = list[+el.dataset.svp]; s.priceId = el.value; s.qty = svcQty(WS.priceItem(el.value)); redraw(); }; });
      box.querySelectorAll('[data-svq]').forEach(function (el) { el.oninput = function () { list[+el.dataset.svq].qty = el.value; }; });
      box.querySelectorAll('[data-svx]').forEach(function (el) { el.onclick = function () { list.splice(+el.dataset.svx, 1); redraw(); }; });
      if (focusLast) { var ss = box.querySelectorAll('[data-svp]'); if (ss.length) ss[ss.length - 1].focus(); }
    }
    $('bkSvxAdd').onclick = function () {
      if (!svcItems().length) { WS.toast('No services on the price list yet. Add them in Settings, Price list.', 'bad'); return; }
      list.push({ priceId: '', qty: 1 }); redraw(true);
    };
    redraw();
  }
  function applySvc(j, picked) {
    var stamp = Date.now().toString(36);
    j.priceLines = j.priceLines || [];
    var tasks = [];
    picked.forEach(function (s, i) {
      var pr = WS.priceFor ? WS.priceFor(s.priceId, j.operatorId) : { price: +s.p.price, own: false };
      j.priceLines.push({ id: (WS.uid ? WS.uid('pl') : 'pl' + stamp + i), priceId: s.priceId, name: svcName(s.p), qty: s.qty, price: r2(pr.price), own: !!pr.own, listPrice: pr.price });
      tasks.push({ id: 's' + stamp + i, text: s.p.name + (s.qty !== 1 ? ' x ' + s.qty : ''), svc: s.priceId, done: false });
    });
    j.tasks = (j.tasks || []).concat(tasks);
  }

  /* put the defects on a job as task lines; ticks already given are kept */
  function apply(j, list) {
    var keep = {}; WS.bookedDefects(j).forEach(function (t) { keep[String(t.desc).toLowerCase()] = t; });
    var others = (j.tasks || []).filter(function (t) { return !t.bd || t.sd; });
    var stamp = Date.now().toString(36);
    j.tasks = clean(list).map(function (d, i) {
      var was = keep[d.desc.toLowerCase()];
      var t = { id: was ? was.id : 'd' + stamp + i, text: label(d), desc: d.desc, hours: d.hours, bd: true, done: !!(was && was.done) };
      if (was) ['fix', 'doneBy', 'doneAt'].forEach(function (k) { if (was[k]) t[k] = was[k]; });
      return t;
    }).concat(others);
  }

  function install() {
    /* ---------------- Book in ---------------- */
    var sb0 = S.bookin, wb0 = W.bookin;
    S.bookin = function () {
      var h = sb0.apply(this, arguments);
      return h.replace('<label class="f"><span class="lb">Notes for the fitter</span>', editor('bk', []) + '<label class="f"><span class="lb">Notes for the fitter</span>');
    };
    W.bookin = function () {
      var r = wb0 ? wb0.apply(this, arguments) : null;
      if (!$('bkDfx')) return r;
      var d = O.bookinDraft = O.bookinDraft || {};
      var list = d.defects = d.defects || [{ desc: '', hours: '' }];
      var est = $('bEst');
      wire('bk', list, function (t, n) { if (n && t > 0 && est) { est.value = t; d.est = t; } });
      var svcs = d.services = d.services || [];
      wireSvc(svcs);
      var go = $('bGo'), go0 = go && go.onclick;
      if (go0) go.onclick = function () {
        var picked = clean(list), sPicked = cleanSvc(svcs), before = WS.state.jobs.length;
        var wq = sPicked.filter(function (x) { return x.p && WS.unitQty && WS.unitQty(x.p.unit).whole && Math.round(+x.qty) !== +x.qty; })[0];   // 21 Dec: never a 0.5 brake test
        if (wq) { WS.toast(wq.p.name + ' is counted in whole ' + (/axle/i.test(wq.p.unit || '') ? 'axles' : 'numbers') + ', not ' + wq.qty + '. Change How many under Services.', 'bad'); return; }
        var res = go0.apply(this, arguments);
        if ((picked.length || sPicked.length) && WS.state.jobs.length > before) {
          var j = WS.state.jobs[WS.state.jobs.length - 1], who = (WS.me && WS.me() ? WS.me().first : 'Office');
          if (picked.length) {
            apply(j, picked);
            WS.audit(j, who, picked.length + ' defect' + (picked.length > 1 ? 's' : '') + ' booked: ' + picked.map(label).join(', '));
          }
          if (sPicked.length) {
            applySvc(j, sPicked);
            WS.audit(j, who, sPicked.length + ' service' + (sPicked.length > 1 ? 's' : '') + ' booked: ' + sPicked.map(function (s) { return svcName(s.p) + (s.qty !== 1 ? ' x ' + s.qty : ''); }).join(', '));
          }
          WS.save();
          svcs.length = 0;
        }
        return res;
      };
      return r;
    };

    /* ---------------- the office job card: Edit defects ---------------- */
    var jc0 = O.jobCard;
    O.jobCard = function (id) {
      var r = jc0.apply(this, arguments), j = WS.job(id);
      if (!j || j.status === 'done') return r;
      var head = Array.prototype.filter.call(document.querySelectorAll('.modal h3'), function (h) { return h.textContent === 'Tasks'; })[0];
      if (!head) return r;
      head.insertAdjacentHTML('beforeend', ' <button type="button" class="btn alt sm" id="jDfxEdit" style="margin-left:8px">' + (WS.bookedDefects(j).length ? 'Edit defects' : '+ Add defects') + '</button>');
      $('jDfxEdit').onclick = function () {
        if ($('jcDfx')) return;
        var list = WS.bookedDefects(j).map(function (t) { return { desc: t.desc, hours: t.hours }; });
        if (!list.length) list.push({ desc: '', hours: '' });
        head.nextElementSibling.insertAdjacentHTML('afterend', '<div class="card tight" id="jcDfxBox" style="padding:12px 14px;margin-top:8px">' + editor('jc', list) +
          '<div class="inline" style="gap:8px;margin-top:10px"><button type="button" class="btn sm" id="jcDfxSave">Save defects</button><button type="button" class="btn alt sm" id="jcDfxNo">Cancel</button>' +
          '<span class="muted sm">The total becomes the standard time.</span></div></div>');
        wire('jc', list);
        $('jcDfxNo').onclick = function () { $('jcDfxBox').remove(); };
        $('jcDfxSave').onclick = function () {
          var picked = clean(list);
          apply(j, picked);
          if (picked.length && total(picked) > 0) { j.estHours = total(picked); if ($('jEst')) $('jEst').value = j.estHours; }
          WS.audit(j, (WS.me && WS.me() ? WS.me().first : 'Office'), picked.length ? 'Defects set: ' + picked.map(label).join(', ') : 'Defects removed');
          WS.save();
          WS.toast(picked.length ? picked.length + ' defect' + (picked.length > 1 ? 's' : '') + ' saved on ' + j.no + '.' : 'Defects removed from ' + j.no + '.', 'ok');
          O.jobCard(j.id);
        };
      };
      return r;
    };
  }
  var boot0 = O.boot;
  O.boot = function () { install(); return boot0.apply(this, arguments); };
})();
