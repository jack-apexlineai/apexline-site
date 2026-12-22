/* Pictures out of the records (22 Dec, white screens on the iPads, pk 57703). Photos kept inside the job records (write up
   photos, defect and item photos, brake printouts: about 15MB) are held twice by every device and gone over on every save.
   Owner only, in Settings, run by hand (after hours is best: the iPads are in use in the day):
   - Check: what would move, from how many jobs, how much. Nothing changes.
   - Move: one job at a time. Each photo goes to the file store (bucket job-docs, under the job), is opened back and its
     size checked, and only then does the job keep where it is ({ path }) instead of the photo. A photo that does not go
     up or does not open back stays as it was. The job's history says what moved. The job is sent and checked on the
     server before the next one starts. Nothing is deleted; the database keeps every earlier copy of the job.
   - Jobs someone is clocked on to, or changed in the last 2 hours, are left for next time.
   - Signatures (optional, ticked by hand): each one is saved again small (the ink at most 300 x 75, about 3KB), the same
     look; they stay inside the sheet. */
(function () {
  if (!window.NB || !window.WS || !WS.O) return;
  var $ = WS.$, esc = WS.esc, O = WS.O;
  var BUCKET = 'job-docs', RECENT = 2 * 3600000;
  var run = null;   // { stop, done, jobs, photos, sigs, bytes, failed, why }
  function owner() { return WS.isOwner ? WS.isOwner() : !!(WS.me && WS.me() && WS.me().owner); }
  function who() { var u = WS.me && WS.me(); return u ? ((u.first || '') + ' ' + (u.last || '')).trim() || u.username : 'Office'; }
  function isPic(v) { return typeof v === 'string' && /^data:image\/(jpeg|jpg|png|webp);base64,/.test(v); }
  function kb(n) { return n >= 1048576 ? (Math.round(n / 104857.6) / 10) + 'MB' : Math.max(1, Math.round(n / 1024)) + 'KB'; }

  /* every picture inside a job: photos (in a photos list, or a single photo) and, if asked, signatures */
  function finds(j, sigs) {
    var out = [];
    (function walk(o, path, parent, key) {
      if (o && typeof o === 'object') {
        if (Array.isArray(o)) o.forEach(function (x, i) { walk(x, path + '[' + i + ']', o, i); });
        else Object.keys(o).forEach(function (k) { if (k !== 'rectPhotos') walk(o[k], path + '.' + k, o, k); });
        return;
      }
      if (!isPic(o)) return;
      if (/\.photos\[\d+\]$/.test(path) || /\.photo$/.test(path)) out.push({ kind: 'photo', where: path, parent: parent, key: key, bytes: o.length });
      else if (sigs && /\.sig$/.test(path) && o.length > 9000) out.push({ kind: 'sig', where: path, parent: parent, key: key, bytes: o.length });
    })(j, '', null, null);
    return out;
  }
  function busy(j) {
    if ((j.clockOns || []).some(function (c) { return c && !c.end; })) return true;
    var last = (j.audit || []).slice(-1)[0], t = last && Date.parse(String(last.at).slice(0, 19));
    return !!(t && Date.now() - t < RECENT);
  }
  WS.picMoveCheck = function (sigs) {
    var r = { jobs: 0, photos: 0, photoBytes: 0, sigs: 0, sigBytes: 0, busy: 0, busyPhotos: 0 };
    (WS.state.jobs || []).forEach(function (j) {
      if (!j || j.deleted) return;
      var f = finds(j, sigs); if (!f.length) return;
      var ph = f.filter(function (x) { return x.kind === 'photo'; }), sg = f.filter(function (x) { return x.kind === 'sig'; });
      if (busy(j)) { r.busy++; r.busyPhotos += ph.length; return; }
      r.jobs++; r.photos += ph.length; r.sigs += sg.length;
      ph.forEach(function (x) { r.photoBytes += x.bytes; }); sg.forEach(function (x) { r.sigBytes += x.bytes; });
    });
    return r;
  };

  /* one photo: up to the store under a name from its own bytes (the same photo twice is one file), opened back, size checked */
  function blobOf(u) {
    var m = /^data:([^;]+);base64,(.*)$/.exec(u), bin = atob(m[2]), a = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) a[i] = bin.charCodeAt(i);
    return new Blob([a], { type: m[1] });
  }
  function hashOf(u) {
    return crypto.subtle.digest('SHA-256', new TextEncoder().encode(u)).then(function (b) {
      return Array.prototype.map.call(new Uint8Array(b).slice(0, 10), function (x) { return ('0' + x.toString(16)).slice(-2); }).join('');
    });
  }
  function putOne(jobId, u) {
    var b = blobOf(u), ext = /png/.test(b.type) ? 'png' : /webp/.test(b.type) ? 'webp' : 'jpg', st = NB.sb.storage.from(BUCKET);
    return hashOf(u).then(function (h) {
      var path = 'jobs/' + String(jobId).replace(/[^A-Za-z0-9._-]+/g, '-') + '/photos/mv-' + h + '.' + ext;
      return Promise.resolve(st.upload(path, b, { contentType: b.type, upsert: false })).then(function (r) {
        if (r && r.error && !/exist/i.test(String(r.error.message || r.error))) throw new Error(String(r.error.message || r.error));
        return st.createSignedUrl(path, 120);
      }).then(function (r) {
        var link = r && r.data && (r.data.signedUrl || r.data.signedURL); if (!link) throw new Error('it did not open back');
        return fetch(link);
      }).then(function (res) { if (!res.ok) throw new Error('it did not open back (' + res.status + ')'); return res.blob(); })
        .then(function (got) { if (got.size !== b.size) throw new Error('it came back a different size'); return path; });
    });
  }
  /* a signature saved again small: the ink at most 300 x 75 on white (as new ones are, fitter.js sigData) */
  function smallSig(u) {
    return new Promise(function (ok) {
      var im = new Image();
      im.onload = function () {
        try {
          var c = document.createElement('canvas'); c.width = im.naturalWidth; c.height = im.naturalHeight;
          var g = c.getContext('2d'); g.drawImage(im, 0, 0);
          var w = c.width, h = c.height, d = g.getImageData(0, 0, w, h).data, x0 = w, y0 = h, x1 = -1, y1 = -1;
          for (var y = 0; y < h; y++) for (var x = 0; x < w; x++) { var p = (y * w + x) * 4; if (d[p + 3] > 16 && (d[p] < 200 || d[p + 1] < 200 || d[p + 2] < 200)) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; } }
          if (x1 < 0) return ok('');
          var pad = 6; x0 = Math.max(0, x0 - pad); y0 = Math.max(0, y0 - pad); x1 = Math.min(w - 1, x1 + pad); y1 = Math.min(h - 1, y1 + pad);
          var cw = x1 - x0 + 1, ch = y1 - y0 + 1, k = Math.min(1, 300 / cw, 75 / ch), o = document.createElement('canvas');
          o.width = Math.max(1, Math.round(cw * k)); o.height = Math.max(1, Math.round(ch * k));
          var og = o.getContext('2d'); og.fillStyle = '#fff'; og.fillRect(0, 0, o.width, o.height); og.drawImage(c, x0, y0, cw, ch, 0, 0, o.width, o.height);
          var s = o.toDataURL('image/jpeg', 0.7);
          ok(s.length < u.length ? s : '');
        } catch (e) { ok(''); }
      };
      im.onerror = function () { ok(''); };
      im.src = u;
    });
  }
  /* sent and on the server (the database's copy on this device has the new path), up to 30 seconds */
  function landed(jobId, text) {
    var t0 = Date.now();
    return new Promise(function (ok) {
      (function look() {
        if (NB.serverHas('jobs', String(jobId), text)) return ok(true);
        if (Date.now() - t0 > 30000) return ok(false);
        Promise.resolve(NB.flush && NB.flush()).then(function () { setTimeout(look, 600); }, function () { setTimeout(look, 600); });
      })();
    });
  }
  function oneJob(j, sigs) {
    var f = finds(j, sigs), moved = 0, small = 0, saved = 0, failed = 0, firstPath = '', at = WS.nowStamp();
    return f.reduce(function (p, x) {
      return p.then(function () {
        if (run && run.stop) return;
        if (!isPic(x.parent[x.key])) return;   // changed meanwhile
        var was = x.parent[x.key];
        if (x.kind === 'sig') return smallSig(was).then(function (s) { if (s && x.parent[x.key] === was) { x.parent[x.key] = s; small++; saved += was.length - s.length; } });
        return putOne(j.id, was).then(function (path) {
          if (x.parent[x.key] !== was) return;   // changed on screen meanwhile: left as it is
          x.parent[x.key] = { path: path, at: at, by: 'Moved to the file store' };
          moved++; saved += was.length; if (!firstPath) firstPath = path;
        }, function (e) { failed++; if (run) run.why = String((e && e.message) || e || ''); });
      });
    }, Promise.resolve()).then(function () {
      if (!moved && !small) return { moved: 0, small: 0, saved: 0, failed: failed, ok: true };
      WS.audit(j, who(), 'Pictures out of the record: ' + (moved ? moved + ' photo' + (moved > 1 ? 's' : '') + ' moved to the file store' : '') +
        (moved && small ? ', ' : '') + (small ? small + ' signature' + (small > 1 ? 's' : '') + ' saved small' : '') + ' (' + kb(saved) + ' less to carry)' + (failed ? '. ' + failed + ' left as they were' : ''));
      WS.save();
      return landed(j.id, firstPath || 'Pictures out of the record').then(function (ok) { return { moved: moved, small: small, saved: saved, failed: failed, ok: ok }; });
    });
  }
  WS.picMoveRun = function (sigs, onStep) {
    if (run && !run.done) return Promise.resolve(run);
    run = { stop: false, done: false, jobs: 0, photos: 0, sigs: 0, bytes: 0, failed: 0, why: '', left: 0 };
    var list = (WS.state.jobs || []).filter(function (j) { return j && !j.deleted && !busy(j) && finds(j, sigs).length; });
    run.left = list.length;
    return list.reduce(function (p, j) {
      return p.then(function () {
        if (run.stop) return;
        return oneJob(j, sigs).then(function (r) {
          run.left--; run.failed += r.failed;
          if (r.moved || r.small) { run.jobs++; run.photos += r.moved; run.sigs += r.small; run.bytes += r.saved; }
          if (!r.ok) { run.stop = true; run.why = 'A job did not reach the server in time (' + (WS.job(j.id) || {}).no + '). Stopped there: check the signal, then run it again.'; }
          if (onStep) onStep(run);
          return new Promise(function (ok) { setTimeout(ok, 250); });   // the database a moment between jobs
        });
      });
    }, Promise.resolve()).then(function () { run.done = true; if (onStep) onStep(run); return run; });
  };
  WS.picMoveStop = function () { if (run) run.stop = true; };

  /* ---------------- Settings: the owner's card ---------------- */
  function card() {
    if (!owner()) return '';
    var sigs = !!(WS.$('pmSigs') && WS.$('pmSigs').checked), r = WS.picMoveCheck(sigs);
    var uk = new Date(new Date().toLocaleString('en-US', { timeZone: 'Europe/London' })), day = uk.getDay() >= 1 && uk.getDay() <= 6 && uk.getHours() >= 7 && uk.getHours() < 18;
    var status = run ? (run.done || run.stop ? '<div class="note" id="pmDone" style="margin-top:10px;font-size:15px">' + (run.stop && run.why ? esc(run.why) + ' ' : '') + 'Done: ' + run.jobs + ' job' + (run.jobs === 1 ? '' : 's') + ', ' + run.photos + ' photo' + (run.photos === 1 ? '' : 's') + ' moved' + (run.sigs ? ', ' + run.sigs + ' signatures saved small' : '') + ', ' + kb(run.bytes) + ' less on every device.' + (run.failed ? ' ' + run.failed + ' left as they were (' + esc(run.why || 'see the job history') + ').' : '') + '</div>'
      : '<div class="note" id="pmRun" style="margin-top:10px;font-size:15px">Moving: ' + run.jobs + ' job' + (run.jobs === 1 ? '' : 's') + ' done, ' + run.left + ' to go, ' + kb(run.bytes) + ' so far. <button class="btn alt sm" id="pmStop">Stop after this job</button></div>') : '';
    return '<div class="card" id="pmCard"><div class="ch"><h2>Pictures inside the records</h2></div>' +
      '<div class="hint" style="margin-bottom:10px">Older photos are kept inside the jobs themselves, so every iPad and computer carries all of them. Moving them to the file store makes the system lighter on every device (the white screens on the older iPads). The photos look and print the same. Nothing is deleted.</div>' +
      '<div id="pmCheck" style="font-size:16px;margin-bottom:10px"><b>' + r.photos + ' photo' + (r.photos === 1 ? '' : 's') + '</b> (' + kb(r.photoBytes) + ') in <b>' + r.jobs + ' job' + (r.jobs === 1 ? '' : 's') + '</b> can move' +
        (sigs ? ', and <b>' + r.sigs + ' signature' + (r.sigs === 1 ? '' : 's') + '</b> (' + kb(r.sigBytes) + ') can be saved small' : '') + '.' +
        (r.busy ? ' <span class="muted">' + r.busy + ' job' + (r.busy === 1 ? ' is' : 's are') + ' in use now (clocked on, or changed in the last 2 hours): left for next time.</span>' : '') + '</div>' +
      '<label class="inline" style="gap:8px;margin-bottom:10px"><input type="checkbox" id="pmSigs"' + (sigs ? ' checked' : '') + '> Also save the signatures small (same look, they stay in the sheet)</label>' +
      (day ? '<div class="flagbox" style="margin-bottom:10px">Best after hours: the iPads are in use in the day.</div>' : '') +
      '<button class="btn" id="pmGo"' + (run && !run.done && !run.stop ? ' disabled' : '') + (r.photos || (sigs && r.sigs) ? '' : ' disabled') + '>Move them to the file store</button>' + status + '</div>';
  }
  var se0 = O.SCREENS.settings, sw0 = O.WIRE.settings;
  if (se0) O.SCREENS.settings = function () { return se0.apply(this, arguments) + card(); };
  O.WIRE.settings = function () {
    var r = sw0 ? sw0.apply(this, arguments) : null;
    if (!$('pmCard')) return r;
    var redraw = function () { var c = $('pmCard'); if (!c) return; c.outerHTML = card(); wire(); };   // card() reads the tick before it is replaced
    function wire() {
      if ($('pmSigs')) $('pmSigs').onchange = redraw;
      if ($('pmStop')) $('pmStop').onclick = function () { WS.picMoveStop(); this.disabled = true; this.textContent = 'Stopping after this job'; };
      if ($('pmGo')) $('pmGo').onclick = function () {
        var sigs = !!($('pmSigs') && $('pmSigs').checked), c = WS.picMoveCheck(sigs);
        if (!confirm('Move ' + c.photos + ' photo' + (c.photos === 1 ? '' : 's') + ' from ' + c.jobs + ' job' + (c.jobs === 1 ? '' : 's') + ' to the file store' + (sigs ? ' and save ' + c.sigs + ' signatures small' : '') + '? One job at a time; each photo is checked before its job changes. You can stop it at any time.')) return;
        WS.picMoveRun(sigs, function () { redraw(); }).then(function (rr) { redraw(); WS.toast('Pictures: ' + rr.photos + ' moved' + (rr.sigs ? ', ' + rr.sigs + ' signatures small' : '') + ', ' + kb(rr.bytes) + ' less on every device.', rr.stop && rr.why ? 'bad' : 'ok'); });
        redraw();
      };
    }
    wire();
    return r;
  };
})();
