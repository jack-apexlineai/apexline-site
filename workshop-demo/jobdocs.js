/* Documents on a job: brake test report, MOT certificate, inspection sheet. In the demo the files are kept in this browser
   tab only (the real system keeps them in the workshop's own private file store).
   The file goes to the workshop's own private file store (bucket job-docs, staff only); the job keeps only what it is:
   j.docs = [{ id, kind, name, path, size, type, at, by, removed? }]. Opening one asks the store for a link that lasts five
   minutes. Taking one off marks it removed (who and when); the file itself is never deleted. The vehicle file lists every
   document from that vehicle's jobs. PDF or photo, up to 10MB. Needs signal: with none, it says so and nothing changes. */
(function () {
  var $ = WS.$, esc = WS.esc, O = WS.O;
  WS.DOC_KINDS = ['Brake test report', 'MOT certificate', 'Inspection sheet', 'Tacho', 'Quote', 'Other'];
  WS.DOC_MAX = 10 * 1024 * 1024;
  var BUCKET = 'job-docs';
  function who() { var u = WS.me && WS.me(); return (u && (u.first ? u.first + (u.last ? ' ' + u.last : '') : u.name)) || 'Office'; }
  var mem = {};   // the demo's stand-in for the file store
  function store() {
    if (window.NB && NB.sb && NB.sb.storage) return NB.sb.storage.from(BUCKET);
    return { upload: function (path, file) { mem[path] = file; return Promise.resolve({ data: { path: path }, error: null }); },
      createSignedUrl: function (path) { return Promise.resolve(mem[path] ? { data: { signedUrl: URL.createObjectURL(mem[path]) } } : { data: null }); } };
  }
  function okType(f) { return /^application\/pdf$|^image\/(jpeg|png|heic|heif|webp)$/i.test(f.type || '') || /\.(pdf|jpe?g|png|heic|heif|webp)$/i.test(f.name || ''); }
  function safe(n) { return String(n || 'document').replace(/[^A-Za-z0-9._-]+/g, '-').replace(/^-+|-+$/g, '').slice(-80) || 'document'; }
  function size(b) { return b >= 1048576 ? (Math.round(b / 104857.6) / 10) + 'MB' : Math.max(1, Math.round(b / 1024)) + 'KB'; }

  /* a document's file name as people want it (16 Dec, the office: a brake test attached to a customer's email went as
     "dmxg1qkr2wm66-1010_001.pdf"): the reg, what it is and its date, like "DA71SNJ Brake test report 09-12-2026.pdf". New files
     are kept under that name (in their own folder), so opening one shows it too; Download saves any of them, old ones
     included, under it. */
  WS.docFileName = function (d, reg) {
    var dt = String((d && (d.date || d.at)) || WS.day(0)).slice(0, 10), ext = (/\.([a-z0-9]{2,5})$/i.exec(String((d && (d.name || d.path)) || '')) || [])[1] || 'pdf';
    var r = String(reg || '').replace(/[^A-Za-z0-9]/g, '').toUpperCase();
    return ((r ? r + ' ' : '') + ((d && d.kind) || 'Document') + ' ' + dt.slice(8, 10) + '-' + dt.slice(5, 7) + '-' + dt.slice(0, 4)).replace(/[\\/:*?"<>|]+/g, ' ').replace(/\s+/g, ' ').trim() + '.' + ext.toLowerCase();
  };
  WS.downloadDoc = function (d, reg) {
    if (d && !d.path && d.url) { window.open(d.url, '_blank', 'noopener'); return Promise.resolve(d.url); }
    var st = store(); if (!st || !d || !d.path) { WS.toast('Documents need signal. Try again in a minute.', 'bad'); return Promise.resolve(null); }
    var name = WS.docFileName(d, reg), win = window.open('', '_blank');
    return st.createSignedUrl(d.path, 300, { download: name }).then(function (r) {
      var url = r && r.data && (r.data.signedUrl || r.data.signedURL);
      if (!url) throw new Error('no link');
      if (win) win.location.href = url; else window.location.href = url;
      WS.toast('Saved as ' + name + '.', 'ok');
      return url;
    }).catch(function () { if (win) win.close(); WS.toast('That document would not download. Check the signal and try again.', 'bad'); return null; });
  };
  function regOfJob(j) { var v = j && WS.vehicle(j.vehicleId); return v ? v.reg || v.fleetNo || '' : ''; }
  WS.jobDocs = function (j) { return (j && j.docs || []).filter(function (d) { return !d.removed; }); };

  /* add a document to a job: the file to the store first, then the line on the job */
  WS.addJobDoc = function (j, file, kind) {
    if (!j || !file) return Promise.reject(new Error('Pick a file.'));
    if (!okType(file)) return Promise.reject(new Error('That is not a PDF or a photo.'));
    if (file.size > WS.DOC_MAX) return Promise.reject(new Error('That file is ' + size(file.size) + '. The most is 10MB.'));
    var st = store(); if (!st) return Promise.reject(new Error('Documents need signal. Try again in a minute.'));
    var id = 'd' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
    var path = 'jobs/' + safe(j.id) + '/' + id + '/' + safe(WS.docFileName({ kind: WS.DOC_KINDS.indexOf(kind) >= 0 ? kind : 'Other', name: file.name, at: WS.nowStamp() }, regOfJob(j)));
    return st.upload(path, file, { contentType: file.type || 'application/octet-stream', upsert: false }).then(function (r) {
      if (r && r.error) throw new Error(/mime|type/i.test(r.error.message || '') ? 'That is not a PDF or a photo.' : /size|large/i.test(r.error.message || '') ? 'That file is too big. The most is 10MB.' : 'It did not upload. Check the signal and try again.');
      var d = { id: id, kind: WS.DOC_KINDS.indexOf(kind) >= 0 ? kind : 'Other', name: String(file.name || 'document').slice(0, 120), path: path, size: file.size, type: file.type || '', at: WS.nowStamp(), by: who() };
      j.docs = (j.docs || []).concat([d]);
      WS.audit(j, d.by, d.kind + ' added: ' + d.name);
      WS.save();
      return d;
    }, function () { throw new Error('It did not upload. Check the signal and try again.'); });
  };
  WS.openJobDoc = function (d) {
    var st = store(); if (!st) { WS.toast('Documents need signal. Try again in a minute.', 'bad'); return Promise.resolve(null); }
    var win = window.open('', '_blank');   // opened on the tap, so the browser does not block it
    return st.createSignedUrl(d.path, 300).then(function (r) {
      var url = r && r.data && (r.data.signedUrl || r.data.signedURL);
      if (!url) throw new Error('no link');
      if (win) win.location.href = url; else window.location.href = url;
      return url;
    }).catch(function () { if (win) win.close(); WS.toast('That document would not open. Check the signal and try again.', 'bad'); return null; });
  };

  /* A document straight onto a vehicle, no job needed (a workshop's ask: "type the reg in... documents and timelines, I can
     add a document here and then I can browse it... that is really important": an outside MOT certificate, a brake test
     printout). Same private file store as job documents, filed under the vehicle; the vehicle keeps only what it is:
     v.docs = [{ id, kind, name, date, path, size, type, at, by, removed? }]. It needs signal: with none it says so and
     nothing is saved, never half. */
  function online() { return !(window.NB && NB.online === false) && !(typeof navigator !== 'undefined' && navigator.onLine === false); }
  WS.vehicleDocs = function (v) { return (v && v.docs || []).filter(function (d) { return d && !d.removed; }); };
  WS.addVehicleDoc = function (v, file, kind, date) {
    if (!v || !file) return Promise.reject(new Error('Pick a file.'));
    if (!okType(file)) return Promise.reject(new Error('That is not a PDF or a photo.'));
    if (file.size > WS.DOC_MAX) return Promise.reject(new Error('That file is ' + size(file.size) + '. The most is 10MB.'));
    var st = store();
    if (!st || !online()) return Promise.reject(new Error('Adding a document needs signal. Nothing has been saved. Try again when there is signal.'));
    var id = 'd' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
    var path = 'jobs/_vehicles/' + safe(v.id) + '/' + id + '/' + safe(WS.docFileName({ kind: WS.DOC_KINDS.indexOf(kind) >= 0 ? kind : 'Other', name: file.name, date: date }, v.reg || v.fleetNo));
    return st.upload(path, file, { contentType: file.type || 'application/octet-stream', upsert: false }).then(function (r) {
      if (r && r.error) throw new Error(/mime|type/i.test(r.error.message || '') ? 'That is not a PDF or a photo.' : /size|large/i.test(r.error.message || '') ? 'That file is too big. The most is 10MB.' : 'It did not upload. Check the signal and try again. Nothing has been saved.');
      var d = { id: id, kind: WS.DOC_KINDS.indexOf(kind) >= 0 ? kind : 'Other', name: String(file.name || 'document').slice(0, 120), date: /^\d{4}-\d{2}-\d{2}$/.test(date || '') ? date : WS.day(0), path: path, size: file.size, type: file.type || '', at: WS.nowStamp(), by: who() };
      v.docs = (v.docs || []).concat([d]);
      WS.save();
      return d;
    }, function () { throw new Error('It did not upload. Check the signal and try again. Nothing has been saved.'); });
  };
  WS.openAnyDoc = function (d) {
    if (d && d.path) return WS.openJobDoc(d);
    if (d && d.url) { window.open(d.url, '_blank', 'noopener'); return Promise.resolve(d.url); }
    WS.toast('That document has no file to open.', 'bad'); return Promise.resolve(null);
  };
  function addVehBox(v, done) {
    O.modal('Add a document to ' + (v.reg || v.fleetNo || 'this vehicle'),
      '<label class="f"><span class="lb">What is it</span><select class="in" id="vdKind">' + WS.DOC_KINDS.map(function (k) { return '<option>' + esc(k) + '</option>'; }).join('') + '</select></label>' +
      '<label class="f"><span class="lb">Date on the document</span><input class="in" id="vdDate" type="date" value="' + esc(WS.day(0)) + '"></label>' +
      '<label class="f"><span class="lb">The file (PDF or photo, up to 10MB)</span><input class="in" id="vdFile" type="file" accept="application/pdf,image/*"></label>' +
      '<div class="hint">It goes into this vehicle\'s document history, no job needed, in the workshop\'s own file store. Only signed in staff can open it. It needs signal.</div>',
      'Add it', function () {
        var f = $('vdFile').files && $('vdFile').files[0], btn = document.querySelector('.modal [data-ok]');
        if (!f) { WS.toast('Pick the file first.', 'bad'); return; }
        if (!$('vdDate').value) { WS.toast('Put the date that is on the document.', 'bad'); return; }
        if (btn) { btn.disabled = true; btn.textContent = 'Adding'; }
        WS.addVehicleDoc(v, f, $('vdKind').value, $('vdDate').value).then(function (d) {
          O.closeModal(); WS.toast(d.kind + ' added to ' + (v.reg || 'the vehicle') + '.', 'ok'); if (done) done();
        }, function (e) {
          if (btn) { btn.disabled = false; btn.textContent = 'Add it'; }
          WS.toast(e.message, 'bad');
        });
      });
  }

  function addBox(j, done) {
    O.modal('Add a document to ' + j.no,
      '<label class="f"><span class="lb">What is it</span><select class="in" id="jdKind">' + WS.DOC_KINDS.map(function (k) { return '<option>' + esc(k) + '</option>'; }).join('') + '</select></label>' +
      '<label class="f"><span class="lb">The file (PDF or photo, up to 10MB)</span><input class="in" id="jdFile" type="file" accept="application/pdf,image/*"></label>' +
      '<div class="hint">It is kept with the job and on the vehicle file, in the workshop\'s own file store. Only signed in staff can open it.</div>',
      'Add it', function () {
        var f = $('jdFile').files && $('jdFile').files[0], btn = document.querySelector('.modal [data-ok]');
        if (!f) { WS.toast('Pick the file first.', 'bad'); return; }
        if (btn) { btn.disabled = true; btn.textContent = 'Adding'; }
        WS.addJobDoc(j, f, $('jdKind').value).then(function (d) {
          O.closeModal(); WS.toast(d.kind + ' added to ' + j.no + '.', 'ok'); if (done) done();
        }, function (e) {
          if (btn) { btn.disabled = false; btn.textContent = 'Add it'; }
          WS.toast(e.message, 'bad');
        });
      });
  }
  function docsHtml(list, withRemove) {
    return list.length ? '<div class="tablewrap"><table class="tbl"><tbody>' + list.map(function (d) {
      return '<tr><td><b>' + esc(d.kind) + '</b><div class="muted sm">' + esc(d.name) + ' · ' + esc(size(d.size || 0)) + '</div></td>' +
        '<td class="hide-sm muted sm">' + esc(d.by) + '<br>' + esc(WS.whenUK ? WS.whenUK(d.at) : d.at) + (d.jobNo ? '<br>' + esc(d.jobNo) : '') + '</td>' +
        '<td class="num" style="white-space:nowrap"><button class="btn alt sm" data-jdopen="' + esc((d.jobId ? d.jobId + '|' : '') + d.id) + '">Open</button>' +
        ' <button class="btn sm" data-jddl="' + esc((d.jobId ? d.jobId + '|' : '') + d.id) + '">Download</button>' +
        (withRemove ? ' <button class="btn alt sm" data-jdrm="' + esc(d.id) + '">Take off</button>' : '') + '</td></tr>';
    }).join('') + '</tbody></table></div>' : '<div class="muted sm">No documents yet.</div>';
  }
  function findDoc(key, fallbackJob) {
    var p = key.split('|'), j = p.length > 1 ? WS.job(p[0]) : fallbackJob, id = p[p.length - 1];
    return j && (j.docs || []).filter(function (d) { return d.id === id; })[0];
  }

  function install() {
    var jc0 = O.jobCard;
    if (jc0) O.jobCard = function (id) {
      var r = jc0.apply(this, arguments);
      try {
        var j = WS.job(id), mb = document.querySelector('.modal .mb'); if (!j || !mb || $('jDocs')) return r;
        var list = WS.jobDocs(j), at = mb.querySelector('#jParts');
        var html = '<div id="jDocs"><h3 style="margin:16px 0 8px">Documents' + (list.length ? ' (' + list.length + ')' : '') + '</h3>' + docsHtml(list, j.status !== 'done') +
          '<div style="margin-top:10px"><button class="btn alt sm" id="jDocAdd">+ Add a document</button> <span class="muted sm">Brake test report, MOT certificate, inspection sheet</span></div></div>';
        var h3 = at ? at.previousElementSibling : null;
        if (h3 && h3.tagName === 'H3') h3.insertAdjacentHTML('beforebegin', html); else mb.insertAdjacentHTML('beforeend', html);
        $('jDocAdd').onclick = function () { O.closeModal(); addBox(j, function () { O.jobCard(j.id); }); };
        mb.querySelectorAll('[data-jdopen]').forEach(function (b) { b.onclick = function () { var d = findDoc(b.dataset.jdopen, j); if (d) WS.openJobDoc(d); }; });
        mb.querySelectorAll('[data-jddl]').forEach(function (b) { b.onclick = function () { var d = findDoc(b.dataset.jddl, j); if (d) WS.downloadDoc(d, regOfJob(j)); }; });
        mb.querySelectorAll('[data-jdrm]').forEach(function (b) {
          b.onclick = function () {
            var d = findDoc(b.dataset.jdrm, j); if (!d || !window.confirm('Take ' + d.kind + ' (' + d.name + ') off this job? The file is kept.')) return;
            d.removed = { at: WS.nowStamp(), by: who() }; WS.audit(j, who(), d.kind + ' taken off: ' + d.name);
            WS.save(); O.closeModal(); O.jobCard(j.id);
          };
        });
      } catch (e) { console.warn('jobdocs', e); }
      return r;
    };
    // the vehicle file: every document from this vehicle's jobs
    var vf0 = O.vehicleFile;
    if (vf0) O.vehicleFile = function (vid) {
      var r = vf0.apply(this, arguments);
      try {
        var mb = document.querySelector('.modal .mb'); if (!mb || $('vDocs')) return r;
        var list = [];
        WS.state.jobs.forEach(function (j) { if (j.vehicleId === vid) WS.jobDocs(j).forEach(function (d) { list.push(Object.assign({ jobId: j.id, jobNo: j.no }, d)); }); });
        list.sort(function (a, b) { return String(b.at).localeCompare(String(a.at)); });
        var h = [].filter.call(mb.querySelectorAll('h3'), function (x) { return /Documents on file/.test(x.textContent); })[0];
        var v = WS.vehicle(vid) || {}, own = WS.vehicleDocs(v).slice().sort(function (a, b) { return String(b.date || b.at).localeCompare(String(a.date || a.at)); });
        var ownHtml = '<div id="vOwnDocs"><h3 style="margin:18px 0 8px">Documents on file' + (own.length ? ' (' + own.length + ')' : '') + '</h3>' +
          (own.length ? '<div class="tablewrap"><table class="tbl"><tbody>' + own.map(function (d) {
            return '<tr><td><b>' + esc(d.kind || 'Document') + '</b><div class="muted sm">' + esc(d.name || '') + (d.size ? ' · ' + esc(size(d.size)) : '') + '</div></td>' +
              '<td class="hide-sm muted sm">' + (d.date ? 'dated ' + esc(WS.dateUK(d.date)) + '<br>' : '') + esc(d.by || '') + (d.at ? ' ' + esc(WS.whenUK ? WS.whenUK(d.at) : d.at) : '') + '</td>' +
              '<td class="num" style="white-space:nowrap">' + (d.path || d.url ? '<button class="btn alt sm" data-vdopen="' + esc(d.id || '') + '">Open</button> ' + (d.path ? '<button class="btn sm" data-vddl="' + esc(d.id || '') + '">Download</button> ' : '') : '') +
              (d.id ? '<button class="btn alt sm" data-vdrm="' + esc(d.id) + '">Take off</button>' : '') + '</td></tr>';
          }).join('') + '</tbody></table></div>' : '<div class="muted sm">No documents on this vehicle yet.</div>') +
          '<div style="margin-top:10px"><button class="btn alt sm" id="vDocAdd">+ Add a document</button> <span class="muted sm">MOT certificate, brake test printout, anything for this vehicle</span></div></div>';
        var html = ownHtml + '<div id="vDocs"><h3 style="margin:18px 0 8px">Documents from its jobs' + (list.length ? ' (' + list.length + ')' : '') + '</h3>' + docsHtml(list, false) + '</div>';
        if (h) {
          var old = h.nextElementSibling; if (old && old.classList.contains('tablewrap')) old.remove();
          h.insertAdjacentHTML('beforebegin', html); h.remove();
        } else mb.insertAdjacentHTML('beforeend', html);
        mb.querySelectorAll('#vDocs [data-jdopen]').forEach(function (b) { b.onclick = function () { var d = findDoc(b.dataset.jdopen); if (d) WS.openJobDoc(d); }; });
        var vd = function (id) { return (v.docs || []).filter(function (d) { return d.id === id; })[0]; };
        mb.querySelectorAll('[data-vdopen]').forEach(function (b) { b.onclick = function () { var d = vd(b.dataset.vdopen); if (d) WS.openAnyDoc(d); }; });
        mb.querySelectorAll('[data-vddl]').forEach(function (b) { b.onclick = function () { var d = vd(b.dataset.vddl); if (d) WS.downloadDoc(d, v.reg || v.fleetNo); }; });
        mb.querySelectorAll('#vDocs [data-jddl]').forEach(function (b) { b.onclick = function () { var d = findDoc(b.dataset.jddl); if (d) WS.downloadDoc(d, v.reg || v.fleetNo); }; });
        mb.querySelectorAll('[data-vdrm]').forEach(function (b) {
          b.onclick = function () {
            var d = vd(b.dataset.vdrm); if (!d || !window.confirm('Take ' + (d.kind || 'this document') + ' (' + d.name + ') off ' + (v.reg || 'this vehicle') + '? The file is kept.')) return;
            d.removed = { at: WS.nowStamp(), by: who() }; WS.save(); O.closeModal(); O.vehicleFile(vid);
          };
        });
        if ($('vDocAdd')) $('vDocAdd').onclick = function () { O.closeModal(); addVehBox(v, function () { O.vehicleFile(vid); }); };
      } catch (e) { console.warn('jobdocs', e); }
      return r;
    };
  }
  // loaded after office3.js, which has already started the app: hook in now
  install();
})();
