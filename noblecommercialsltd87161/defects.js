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
  WS.bookedDefects = function (j) { return (j && j.tasks || []).filter(function (t) { return t.bd; }); };
  function clean(list) {
    return list.map(function (d) { return { desc: String(d.desc || '').trim().slice(0, 200), hours: Math.max(0, r2(d.hours)) }; })
      .filter(function (d) { return d.desc; });
  }
  /* the editor: rows of description and hours, + Add defect, the total */
  function editor(pre, list) {
    return '<div class="dfx" id="' + pre + 'Dfx"><div class="lb" style="margin-bottom:6px">Defects <span class="muted sm">(each one with its own time)</span></div>' +
      '<div id="' + pre + 'DfxRows">' + rows(pre, list) + '</div>' +
      '<div class="inline" style="gap:10px;margin-top:6px"><button type="button" class="btn alt sm" id="' + pre + 'DfxAdd">+ Add defect</button>' +
      '<span class="muted sm" id="' + pre + 'DfxTot"></span></div></div>';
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
  /* put the defects on a job as task lines; ticks already given are kept */
  function apply(j, list) {
    var keep = {}; WS.bookedDefects(j).forEach(function (t) { keep[String(t.desc).toLowerCase()] = t; });
    var others = (j.tasks || []).filter(function (t) { return !t.bd; });
    var stamp = Date.now().toString(36);
    j.tasks = clean(list).map(function (d, i) {
      var was = keep[d.desc.toLowerCase()];
      return { id: was ? was.id : 'd' + stamp + i, text: label(d), desc: d.desc, hours: d.hours, bd: true, done: !!(was && was.done) };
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
      var go = $('bGo'), go0 = go && go.onclick;
      if (go0) go.onclick = function () {
        var picked = clean(list), before = WS.state.jobs.length;
        var res = go0.apply(this, arguments);
        if (picked.length && WS.state.jobs.length > before) {
          var j = WS.state.jobs[WS.state.jobs.length - 1];
          apply(j, picked);
          WS.audit(j, (WS.me && WS.me() ? WS.me().first : 'Office'), picked.length + ' defect' + (picked.length > 1 ? 's' : '') + ' booked: ' + picked.map(label).join(', '));
          WS.save();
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
