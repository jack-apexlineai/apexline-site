/* Control room (George's videos, 3 Dec: "ideally I want to get rid of these boards... live data of what's actually in the
   workshop, what's in the MOT workshop and collections... everything that's actually in the yard and how long it's been in
   the yard, longer than like five days goes in red... flick between the workshop, the MOT, the collections and a total
   overview"). Type the reg when the key comes over the counter: it says what the vehicle is booked for, takes it into the
   yard and gives the key a number. Four boards to flick between: Workshop, MOT, Ready to collect and the Whole yard. A
   ready vehicle has Email or call for collection (Email them, Call, WhatsApp or other), then Collected takes it off the boards.
   Kept on the job under `yard`: { in, by, no, told, toldHow, toldBy, tried, out, outBy }. The MOT test site and time are
   kept on the job under `motTest`: { site, when }. Nothing else on a job is changed here. */
(function () {
  var $ = WS.$, esc = WS.esc, O = WS.O, S = O.SCREENS, W = O.WIRE;
  var MOT = { 'MOT inspection': 1, 'MOT prep': 1, 'MOT QC': 1, 'MOT': 1 };
  var AWAY = { 'Roadside callout': 1, 'Breakdown': 1, 'Collection / delivery': 1, 'Vehicle swap': 1 };   // never comes through the yard
  var RED = 5;   // days in the yard before a row goes red

  var css = document.createElement('style');
  css.textContent =
    '.cr-in{display:flex;gap:10px;align-items:center;flex-wrap:wrap}' +
    '.cr-in .in{flex:1 1 260px;min-width:0;font-size:22px;font-weight:700;letter-spacing:.05em;text-transform:uppercase;padding:14px 16px}' +
    '.cr-in .in::placeholder{text-transform:none;letter-spacing:0;font-weight:500}' +
    '.cr-found{display:grid;gap:8px}.cr-found:not(:empty){margin-top:10px}' +
    '.cr-hit{display:flex;gap:12px;align-items:center;flex-wrap:wrap;padding:12px 14px;border:1px solid var(--line);border-radius:12px;background:var(--card)}' +
    '.cr-hit .cr-w{flex:1 1 240px;min-width:0}.cr-hit .cr-w .reg{font-weight:800;font-size:17px;letter-spacing:.02em}' +
    '.cr-hit .cr-b{display:flex;gap:8px;flex-wrap:wrap}' +
    '.cr-key{display:inline-flex;min-width:36px;height:36px;align-items:center;justify-content:center;border-radius:9px;background:var(--brand-l);color:var(--brand-ink);font-weight:800;font-size:16px;border:0;cursor:pointer;padding:0 8px;font-family:inherit}' +
    '.cr-key.none{background:var(--soft);color:var(--muted);font-size:13px;font-weight:600}' +
    '.cr-last{display:flex;gap:14px;align-items:center;margin-top:10px;padding:12px 14px;border-radius:12px;background:var(--ok-l);border:1px solid var(--ok)}' +
    '.cr-last .n{font-size:38px;font-weight:800;line-height:1;color:var(--ok)}.cr-last .x{margin-left:auto}' +
    '.cr-tabs{display:flex;flex-wrap:wrap;gap:8px;margin:14px 0 12px}' +
    '.cr-tabs .btn{font-size:15px;padding:10px 16px}' +
    '.cr-tabs .btn .cr-n{display:inline-block;min-width:22px;margin-left:8px;padding:1px 7px;border-radius:999px;background:rgba(127,127,127,.18);font-size:13px;font-weight:700;text-align:center}' +
    '.cr-tbl td{vertical-align:top}.cr-tbl td.cr-act{text-align:right;white-space:nowrap}.cr-tbl td.cr-act .btn{margin:0 0 4px 6px}' +
    '.cr-tbl tr.cr-red td{background:var(--bad-l)}.cr-days{white-space:nowrap}.cr-days.red{color:var(--bad);font-weight:800}' +
    '.cr-tick{color:var(--ok);font-weight:800}.cr-no{color:var(--muted)}' +
    '.cr-sum{display:flex;gap:10px;flex-wrap:wrap;align-items:center;margin:0 0 10px;font-size:14px}' +
    '.cr-sug{margin-top:14px;border-top:1px solid var(--line);padding-top:12px}.cr-sug summary{cursor:pointer;font-weight:600;font-size:14px}' +
    '.cr-ck{display:flex;gap:10px;align-items:flex-start;padding:10px 12px;border:1px solid var(--line);border-radius:10px;margin:0 0 8px;cursor:pointer}' +
    '.cr-ck input{width:20px;height:20px;margin-top:2px;flex:0 0 auto}' +
    '.cr-call{font-size:18px;padding:14px 18px;margin:0 8px 8px 0}' +
    '.cr-site{background:none;border:1px dashed var(--in-line);border-radius:8px;padding:3px 8px;font:inherit;font-size:13px;color:inherit;cursor:pointer;text-align:left}.cr-off .btn{margin:0 6px 4px 0}' +
    'body.cr-big nav.side{display:none}body.cr-big .phead .sub{display:none}' +
    'body.cr-big #view{font-size:17px}body.cr-big .cr-tbl td,body.cr-big .cr-tbl th{font-size:17px;padding:14px 14px}' +
    'body.cr-big .cr-tabs .btn{font-size:19px;padding:14px 22px}body.cr-big .cr-key{min-width:44px;height:44px;font-size:20px}';
  document.head.appendChild(css);

  /* ---------------- what is where ---------------- */
  function norm(s) { return String(s || '').toUpperCase().replace(/[^A-Z0-9]/g, ''); }
  function who() { var m = WS.me && WS.me(); return m && m.first ? m.first : 'Office'; }
  function cut(s, n) { s = String(s || '').replace(/\s+/g, ' ').trim(); return s.length > n ? s.slice(0, n - 1).trim() + '…' : s; }
  function here(j) { return !!(j && j.yard && j.yard.in && !j.yard.out && j.status !== 'cancelled'); }
  /* the MOT test day (15 Dec: "when the actual test date is due, it follows that... the 17th, 18th, 19th, 20th... and if we
     haven't got a test slot or it's to be confirmed, keep it at the top in red"). The date picked in the test box
     (motTest.date), else read from what was typed: 18.12.2026, 11.12 8:00am, 17/12, Fri 4 Dec, 17th Dec. With no year, the
     year nearest the booked day. TBC, nothing, or nothing that reads as a date: no test slot yet. */
  var MONS = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12 };
  function p2(n) { return (n < 10 ? '0' : '') + n; }
  function realDay(y, m, d) { var x = new Date(y, m - 1, d); return x.getFullYear() === y && x.getMonth() === m - 1 && x.getDate() === d; }
  WS.motTestDay = function (j) {
    var t = (j && j.motTest) || {}, s = String(t.when || ''), base = String((j && j.date) || WS.day(0)).slice(0, 10), x, re;
    if (/^\d{4}-\d\d-\d\d$/.test(t.date || '')) return t.date;
    var tries = [];
    re = /(\d{1,2})\s*[.\/-]\s*(\d{1,2})(?:\s*[.\/-]\s*(\d{2,4}))?/g;
    while ((x = re.exec(s))) tries.push([+x[1], +x[2], x[3] ? +x[3] : 0]);
    re = /(\d{1,2})(?:st|nd|rd|th)?\s+(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?(?:\s+(\d{2,4}))?/ig;
    while ((x = re.exec(s))) tries.push([+x[1], MONS[x[2].slice(0, 3).toLowerCase()], x[3] ? +x[3] : 0]);
    for (var k = 0; k < tries.length; k++) {
      var d = tries[k][0], m = tries[k][1], y = tries[k][2];
      if (!(d >= 1 && d <= 31 && m >= 1 && m <= 12)) continue;
      if (y && y < 100) y += 2000;
      if (!y) {   // the year that puts it nearest the booked day
        var by = +base.slice(0, 4), best = null;
        [by - 1, by, by + 1].forEach(function (yy) { if (!realDay(yy, m, d)) return; var diff = Math.abs(WS.daysBetween(base, yy + '-' + p2(m) + '-' + p2(d))); if (!best || diff < best[1]) best = [yy, diff]; });
        if (!best) continue; y = best[0];
      }
      if (y >= 2000 && y < 2100 && realDay(y, m, d)) return y + '-' + p2(m) + '-' + p2(d);
    }
    return '';
  };
  /* the time typed (8:00am, 13:30, 9am), minutes after midnight, for the order within a day; none: the end of the day */
  function motMins(j) {
    var s = String(((j && j.motTest) || {}).when || ''), x = /(\d{1,2}):(\d{2})\s*(am|pm)?/i.exec(s) || /\b(\d{1,2})\s*(am|pm)\b/i.exec(s);
    if (!x) return 24 * 60;
    var h = +x[1], mi = x[3] !== undefined && /:/.test(x[0]) ? +x[2] : (/:/.test(x[0]) ? +x[2] : 0), ap = (x[3] || (/:/.test(x[0]) ? '' : x[2]) || '').toLowerCase();
    if (ap === 'pm' && h < 12) h += 12; if (ap === 'am' && h === 12) h = 0;
    return h * 60 + mi;
  }
  function dayWord(d) { return d ? ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][WS.parse(d).getDay()] + ' ' + (+d.slice(8, 10)) + ' ' + ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][+d.slice(5, 7) - 1] : ''; }

  /* a vehicle in the yard with no job (George, 3 Dec: "I've got some rental lorries, so I need to know whether they're in the
     yard... put the reg and put either parking or Noble rental"). Kept on the vehicle under `yard`, the same shape as a
     job's: { in, by, no, why: 'Parking' or 'Noble rental', note, out, outBy }. It shows on the Whole yard board only, with
     no red after 5 days (a rental sat in the yard is normal), and is one row with any job checked in for it later. */
  var PARK = ['Parking', 'Noble rental'];
  function vHere(v) { return !!(v && v.yard && v.yard.in && !v.yard.out); }
  function parked(u) { var v = WS.vehicle(u); return vHere(v) ? v : null; }
  function yardLog(v, what) { v.yardLog = (v.yardLog || []).concat([{ at: WS.nowStamp(), by: who(), what: what }]).slice(-50); }
  function isMot(j) { return !!MOT[j.type]; }
  function finished(j) { return j.status === 'done'; }
  function started(j) {
    return (j.clockOns || []).length > 0 || (j.work || []).length > 0 ||
      ['in_progress', 'waiting_parts', 'waiting_auth', 'qc'].indexOf(j.status) >= 0;
  }
  function veh(j) { return j.vehicleId ? WS.vehicle(j.vehicleId) : null; }
  function opOf(j) { var v = veh(j); return WS.operator(j.operatorId || (v && v.operatorId)); }
  function regOf(j) { var v = veh(j); return v ? (v.reg || v.fleetNo || '') : ''; }
  function unit(j) { return j.vehicleId || ('job:' + j.id); }   // a job with no vehicle is its own row
  function unitJobs(u) { return WS.state.jobs.filter(function (j) { return unit(j) === u; }); }
  function hereJobs(u) { return unitJobs(u).filter(here); }
  function daysOf(stamp) { return Math.max(0, WS.daysBetween(String(stamp).slice(0, 10), WS.day(0))); }
  function daysIn(j) { return daysOf(j.yard.in); }
  function firstIn(jobs) { return jobs.map(function (j) { return j.yard.in; }).sort()[0]; }
  function keyOf(u) { var n = 0; hereJobs(u).forEach(function (j) { if (!n && j.yard.no) n = +j.yard.no; }); var pv = !n && parked(u); if (pv && pv.yard.no) n = +pv.yard.no; return n; }
  function keysUsed() {
    var m = {};
    WS.state.jobs.forEach(function (j) { if (here(j) && j.yard.no) m[+j.yard.no] = unit(j); });
    (WS.state.vehicles || []).forEach(function (v) { if (vHere(v) && v.yard.no) m[+v.yard.no] = v.id; });
    return m;
  }
  function gIn(g) { var t = g.jobs.length ? firstIn(g.jobs) : ''; if (g.park && (!t || g.park.yard.in < t)) t = g.park.yard.in; return t; }
  function nextKey() { var m = keysUsed(), n = 1; while (m[n]) n++; return n; }
  /* what Check in offers for a vehicle: open work that is not in the yard, and a finished job that never went through here */
  function candidates(u) {
    return unitJobs(u).filter(function (j) {
      if (here(j) || j.status === 'cancelled' || AWAY[j.type]) return false;
      if (finished(j)) return !j.yard && !!j.date && j.date >= WS.day(-14);
      return true;
    }).sort(function (a, b) { return String(a.date || '9').localeCompare(String(b.date || '9')); });
  }
  function preTick(j) { return !finished(j) && (started(j) || (!!j.date && j.date <= WS.day(1))); }
  function groups(list) {
    var by = {}, out = [];
    list.forEach(function (j) { var u = unit(j); if (!by[u]) { by[u] = { u: u, jobs: [] }; out.push(by[u]); } by[u].jobs.push(j); });
    return out;
  }
  function lists() {
    var jobs = WS.state.jobs, L = { shop: [], mot: [], coll: [], yard: [], sug: [], left: [] }, T = WS.day(0);
    var hereAll = jobs.filter(here);
    L.shop = hereAll.filter(function (j) { return !isMot(j) && !finished(j); });
    L.mot = jobs.filter(function (j) {
      if (!isMot(j) || finished(j) || j.status === 'cancelled') return false;
      if (here(j)) return true;
      return !(j.yard && j.yard.out) && !!j.date && j.date <= WS.day(14) && j.date >= WS.day(-7);
    });
    /* George's team, 3 Dec: "how do we get rid of them if they have already been signed off on Truckfile". MOT jobs dated more
       than a week ago that never came through the yard sit apart, folded away, each with Done already. */
    L.motOld = jobs.filter(function (j) {
      return isMot(j) && !finished(j) && j.status !== 'cancelled' && !here(j) && !(j.yard && j.yard.out) && !!j.date && j.date < WS.day(-7);
    }).sort(function (a, b) { return String(a.date).localeCompare(String(b.date)); });
    L.yard = groups(hereAll);
    (WS.state.vehicles || []).forEach(function (v) {   // parked with no job: joins the vehicle's row, or is a row of its own
      if (!vHere(v) || WS.isSold(v)) return;
      var g = L.yard.filter(function (x) { return x.u === v.id; })[0];
      if (g) g.park = v; else L.yard.push({ u: v.id, jobs: [], park: v });
    });
    L.coll = L.yard.filter(function (g) { return g.jobs.length && g.jobs.every(finished); });
    L.sug = jobs.filter(function (j) { return !j.yard && !isMot(j) && !AWAY[j.type] && !!j.vehicleId && !finished(j) && j.status !== 'cancelled' && j.status !== 'hold' && started(j); });
    L.left = groups(jobs.filter(function (j) { return j.yard && j.yard.out && String(j.yard.out).slice(0, 10) === T; }));
    (WS.state.vehicles || []).forEach(function (v) {
      if (!(v.yard && v.yard.out && String(v.yard.out).slice(0, 10) === T)) return;
      if (!L.left.some(function (x) { return x.u === v.id; })) L.left.push({ u: v.id, jobs: [], park: v });
    });
    return L;
  }
  O.crLists = lists;

  /* ---------------- small pieces of a row ---------------- */
  function keyBtn(u) {
    var n = keyOf(u);
    return '<button type="button" class="cr-key' + (n ? '' : ' none') + '" data-cr="key" data-id="' + esc(u) + '" title="Change the key number" aria-label="Key number ' + (n || 'not set') + ', change it">' + (n || 'Set') + '</button>';
  }
  function vehCell(j) {
    var o = opOf(j);
    var vv = veh(j);
    return '<span class="reg">' + (vv && vv.reg ? WS.fleetLead(vv) : '') + esc(regOf(j) || 'No vehicle') + (vv && vv.reg ? WS.fleetTag(vv) : '') + '</span><div class="muted sm">' + esc(o ? o.name : 'Internal') + '</div>';
  }
  function reported(j) {
    var l = String(j.notes || '').split('\n')[0].replace(/^From Truckfile:\s*/i, '').replace(/\s*\([^()]*\)\s*$/, '');
    return cut(l, 90);
  }
  function inFor(j) { var r = reported(j); return '<b>' + esc(j.type || 'Job') + '</b>' + (r ? '<div class="muted sm">' + esc(r) + '</div>' : ''); }
  function found(j) {
    var w = (j.work || [])[(j.work || []).length - 1];
    if (!w) return '<span class="cr-no">Nothing written up yet</span>';
    return esc(cut([w.concern, w.cause].filter(Boolean).join(': '), 110));
  }
  function tech(j) {
    var ids = [];
    (j.clockOns || []).forEach(function (c) { if (c.fitterId && ids.indexOf(c.fitterId) < 0) ids.push(c.fitterId); });
    if (!ids.length && j.fitterId) ids.push(j.fitterId);
    return ids.map(function (id) { var f = WS.fitter(id); return f ? f.name : ''; }).filter(Boolean).join(', ');
  }
  function statusPill(j) {
    var s = j.status, lab = s === 'qc' ? 'Finished, needs QC' : s === 'hold' ? 'On hold' : s === 'booked' && !started(j) ? 'Waiting to start' : WS.statusLabel(s);
    var cls = s === 'hold' ? 'warn' : WS.statusCls(s);
    return '<span class="pill ' + cls + '">' + esc(lab) + '</span>';
  }
  function daysPlain(stamp) { var n = daysOf(stamp); return '<span class="cr-days">' + (n === 0 ? 'Today' : n + (n === 1 ? ' day' : ' days')) + '</span>'; }   // parked: never red
  function parkCell(v) { var o = WS.operator(v.operatorId); return '<span class="reg">' + (v.reg ? WS.fleetLead(v) : '') + esc(v.reg || v.fleetNo || '') + (v.reg ? WS.fleetTag(v) : '') + '</span><div class="muted sm">' + esc(o ? o.name : '') + '</div>'; }
  function daysHtml(stamp) {
    var n = daysOf(stamp);
    return '<span class="cr-days' + (n > RED ? ' red' : '') + '">' + (n === 0 ? 'Today' : n + (n === 1 ? ' day' : ' days')) + '</span>';
  }
  function tick(yes, no) { return yes ? '<span class="cr-tick">✓</span>' : '<span class="cr-no">' + esc(no) + '</span>'; }
  function inv(j) { return j.invoiceId ? WS.invoice(j.invoiceId) : null; }
  function btn(act, id, label, cls) { return '<button type="button" class="btn sm ' + (cls == null ? 'alt' : cls) + '" data-cr="' + act + '" data-id="' + esc(id) + '">' + esc(label) + '</button>'; }
  function wrap(head, rows) { return '<div class="tablewrap"><table class="tbl cr-tbl"><thead><tr>' + head.map(function (h) { return '<th' + (h[1] ? ' class="' + h[1] + '"' : '') + '>' + esc(h[0]) + '</th>'; }).join('') + '</tr></thead><tbody>' + rows.join('') + '</tbody></table></div>'; }
  function byKey(a, b) { return (keyOf(unit(a)) || 999) - (keyOf(unit(b)) || 999) || String(a.yard.in).localeCompare(String(b.yard.in)); }

  /* ---------------- the four boards ---------------- */
  function shopHtml(L) {
    var out = '';
    if (!L.shop.length) out += O.empty('Nothing is in the yard for workshop work. Type a reg above when a key comes in.');
    else out += wrap([['Key'], ['Vehicle'], ['In for'], ['Fault found', 'hide-sm'], ['Status'], ['Technician', 'hide-sm'], ['In the yard']],
      L.shop.slice().sort(byKey).map(function (j) {
        return '<tr class="click' + (daysIn(j) > RED ? ' cr-red' : '') + '" data-cr="job" data-id="' + esc(j.id) + '"><td>' + keyBtn(unit(j)) + '</td><td>' + vehCell(j) + '</td><td>' + inFor(j) + '</td>' +
          '<td class="hide-sm">' + found(j) + '</td><td>' + statusPill(j) + (j.status === 'qc' ? '<div style="margin-top:6px">' + btn('qc', j.id, 'QC sign off', '') + '</div>' : '') + '</td>' +
          '<td class="hide-sm">' + esc(tech(j) || 'Nobody yet') + '</td><td>' + daysHtml(j.yard.in) + '<div class="cr-off">' + btn('job', j.id, 'Open job') + btn('out', unit(j), 'Take off') + '</div></td></tr>';
      }));
    if (L.sug.length) out += '<details class="cr-sug" id="crSug"' + (O.crSugOpen ? ' open' : '') + '><summary>' + L.sug.length + (L.sug.length === 1 ? ' job is' : ' jobs are') + ' being worked on but ' + (L.sug.length === 1 ? 'has' : 'have') + ' not been checked in</summary>' +
      '<div class="hint" style="margin:8px 0">If the vehicle is in the yard, tap It is here and give its key a number.</div>' +
      wrap([['Vehicle'], ['In for'], ['Status'], ['Technician', 'hide-sm'], ['']], L.sug.slice(0, 60).map(function (j) {
        return '<tr><td>' + vehCell(j) + '</td><td>' + inFor(j) + '</td><td>' + statusPill(j) + '</td><td class="hide-sm">' + esc(tech(j) || 'Nobody yet') + '</td><td class="cr-act">' + btn('in', unit(j) + '|' + j.id, 'It is here', '') + '</td></tr>';
      })) + '</details>';
    return out;
  }
  function motOldHtml(L) {
    if (!L.motOld.length) return '';
    return '<details class="cr-sug" id="crMotOld"' + (O.crMotOldOpen ? ' open' : '') + '><summary>' + L.motOld.length + ' older MOT job' + (L.motOld.length === 1 ? '' : 's') + ', never checked in (from before ' + esc(WS.dateUK(WS.day(-7))) + ')</summary>' +
      '<div class="hint" style="margin:8px 0">Done already (signed off on Truckfile, or tested elsewhere): Done already closes it with a note, nothing to invoice, and it comes off every board and count. Undo is under Not coming in on the vehicle calendar.</div>' +
      '<div style="margin:0 0 8px">' + btn('motalldone', '', 'All of these were done already', '') + '</div>' +
      wrap([['Vehicle'], ['MOT job'], ['Booked'], ['Status'], ['']], L.motOld.map(function (j) {
        return '<tr><td>' + vehCell(j) + '</td><td>' + inFor(j) + '</td><td>' + esc(WS.dateUK(j.date)) + '</td><td>' + statusPill(j) + '</td><td class="cr-act">' + btn('motdone', j.id, 'Done already') + (j.vehicleId ? btn('in', unit(j) + '|' + j.id, 'Check in', '') : '') + '</td></tr>';
      })) + '</details>';
  }
  /* Done already: closed the same way as Not coming in (status cancelled, with who, when and why), so Undo works */
  function motDone(list, why) {
    var by = who(), now = WS.nowStamp();
    list.forEach(function (j) {
      if (!j || finished(j) || j.status === 'cancelled') return;
      j.cancelled = { reason: why, at: now, by: by, date: j.date || '', fitterId: j.fitterId || '', bay: j.bay || '', status: j.status };
      j.status = 'cancelled'; j.date = ''; j.bay = '';
      WS.audit(j, by, 'MOT done already, taken off the Control room (' + why + ')');
    });
  }
  function motHtml(L) {
    if (!L.mot.length) return O.empty('No MOT work is booked or in the yard.') + motOldHtml(L);
    var old = function (a, b) { return (here(b) - here(a)) || String(a.date || '9').localeCompare(String(b.date || '9')); };
    var none = L.mot.filter(function (j) { return !WS.motTestDay(j); }).sort(old);
    var dated = L.mot.filter(function (j) { return !!WS.motTestDay(j); }).sort(function (a, b) { return WS.motTestDay(a).localeCompare(WS.motTestDay(b)) || (motMins(a) - motMins(b)) || old(a, b); });
    var grp = function (txt, red) { return '<tr class="cr-grp"><td colspan="7" style="font-size:15px;font-weight:800;padding:10px 12px;' + (red ? 'color:#b42318;background:#fde8e7;border-top:3px solid #d92d20' : 'color:#111827;background:#f3f4f6') + '">' + esc(txt) + '</td></tr>'; };
    var row = function (j, noSlot) {
      var t = j.motTest || {}, h = here(j), td = WS.motTestDay(j);
      return '<tr class="click' + (h && daysIn(j) > RED ? ' cr-red' : '') + (noSlot ? ' cr-noslot' : '') + '"' + (noSlot ? ' style="background:#fdecec"' : '') + ' data-cr="job" data-id="' + esc(j.id) + '"><td>' + (h ? keyBtn(unit(j)) : '') + '</td><td>' + vehCell(j) + '</td><td>' + inFor(j) + '</td>' +
        '<td>' + esc(j.date ? WS.dateUK(j.date) : 'No date') + '</td>' +
        '<td>' + (td ? '<div class="cr-tday" style="font-size:16px;font-weight:800">' + esc(dayWord(td)) + '</div>' : '') + (t.site || t.when ? '<button type="button" class="cr-site" data-cr="site" data-id="' + esc(j.id) + '" title="Change the test site and time">' + esc([t.site, t.when].filter(Boolean).join(', ')) + '</button>' :
          '<button type="button" class="lnk sm" data-cr="site" data-id="' + esc(j.id) + '">+ Add test site</button>') + (noSlot ? '<div style="color:#b42318;font-weight:800;font-size:13px;margin-top:4px">No test slot' + (/\btbc\b/i.test((t.site || '') + ' ' + (t.when || '')) ? ' (TBC)' : '') + '</div>' : '') + '</td>' +
        '<td>' + statusPill(j) + (j.status === 'qc' ? '<div style="margin-top:6px">' + btn('qc', j.id, 'QC sign off', '') + '</div>' : '') + '</td>' +
        '<td>' + (h ? daysHtml(j.yard.in) + '<div class="cr-off">' + btn('job', j.id, 'Open job') + btn('out', unit(j), 'Take off') + '</div>' : (j.vehicleId ? btn('in', unit(j) + '|' + j.id, 'Check in', '') : '<span class="cr-no">Not here yet</span>') + '<div class="cr-off">' + btn('job', j.id, 'Open job') + btn('motdone', j.id, 'Done already') + '</div>') + '</td></tr>';
    };
    var rows = (none.length ? [grp('No test slot yet, or TBC (' + none.length + '): book or confirm these', true)].concat(none.map(function (j) { return row(j, true); })) : [])
      .concat(dated.length ? [grp('By test date', false)].concat(dated.map(function (j) { return row(j, false); })) : []);
    return wrap([['Key'], ['Vehicle'], ['MOT job'], ['Booked'], ['Test day and site'], ['Status'], ['In the yard']], rows) + motOldHtml(L);
  }
  function toldHtml(jobs) {
    var t = null, tried = 0;
    jobs.forEach(function (j) { if (j.yard.told && (!t || j.yard.told > t.told)) t = j.yard; tried = Math.max(tried, +j.yard.tried || 0); });
    if (t) return '<span class="cr-tick">✓</span> ' + esc(WS.whenUK(t.told)) + '<div class="muted sm">' + esc(t.toldHow || '') + (t.toldBy ? ', ' + esc(t.toldBy) : '') + '</div>';
    return '<span class="cr-no">Not told yet</span>' + (tried ? '<div class="muted sm">Called ' + tried + (tried === 1 ? ' time' : ' times') + ', no answer</div>' : '');
  }
  function leftHtml(L) {
    if (!L.left.length) return '';
    return '<div class="cr-sug"><div style="font-weight:600;font-size:14px;margin-bottom:8px">Left today</div>' + wrap([['Vehicle'], ['Job'], ['Left at'], ['']], L.left.map(function (g) {
      var j = g.jobs[0];
      if (!j) return '<tr><td>' + parkCell(g.park) + '</td><td>' + esc(g.park.yard.why || 'Parking') + '</td><td>' + esc(WS.timeUK(g.park.yard.out)) + '</td><td class="cr-act">' + btn('back', g.u, 'Put it back') + '</td></tr>';
      return '<tr><td>' + vehCell(j) + '</td><td>' + esc(g.jobs.map(function (x) { return x.type; }).join(', ')) + '</td><td>' + esc(WS.timeUK(j.yard.out)) + '</td><td class="cr-act">' + btn('back', g.u, 'Put it back') + '</td></tr>';
    })) + '</div>';
  }
  function collHtml(L) {
    var out = '';
    if (!L.coll.length) out += O.empty('Nothing is waiting to be collected. A vehicle comes here when its job is QC signed off.');
    else out += wrap([['Key'], ['Vehicle'], ['Job'], ['Invoiced'], ['Paid'], ['Customer told'], ['In the yard'], ['']], L.coll.slice().sort(function (a, b) { return String(firstIn(a.jobs)).localeCompare(String(firstIn(b.jobs))); }).map(function (g) {
      var j = g.jobs[0], invd = g.jobs.every(function (x) { return !!x.invoiceId; }), paid = invd && g.jobs.every(function (x) { var i = inv(x); return !!(i && i.paid); });
      return '<tr class="click' + (daysOf(firstIn(g.jobs)) > RED ? ' cr-red' : '') + '" data-cr="job" data-id="' + esc(j.id) + '"><td>' + keyBtn(g.u) + '</td><td>' + vehCell(j) + '</td>' +
        '<td>' + esc(g.jobs.map(function (x) { return x.type + ' ' + x.no; }).join(', ')) + '</td><td>' + tick(invd, 'Not yet') + '</td><td>' + tick(paid, 'Not yet') + '</td>' +
        '<td>' + toldHtml(g.jobs) + '</td><td>' + daysHtml(firstIn(g.jobs)) + '</td>' +
        '<td class="cr-act">' + btn('tell', g.u, 'Email or call for collection', '') + btn('out', g.u, 'Collected') + '</td></tr>';
    }));
    return out + leftHtml(L);
  }
  function whereOf(g) {
    if (!g.jobs.length) return [(g.park && g.park.yard.why) || 'Parking', ''];
    if (g.jobs.every(finished)) return ['Ready to collect', 'ok'];
    var open = g.jobs.filter(function (j) { return !finished(j); }), m = open.some(isMot), s = open.some(function (j) { return !isMot(j); });
    return [m && s ? 'Workshop and MOT' : m ? 'MOT' : 'Workshop', m && !s ? 'warn' : 'go'];
  }
  function yardHtml(L) {
    var out = '';
    if (!L.yard.length) return O.empty('The yard is empty on the system. Type a reg above when a key comes in.') + leftHtml(L);
    var late = L.yard.filter(function (g) { return g.jobs.length && daysOf(firstIn(g.jobs)) > RED; }).length;
    out += '<div class="cr-sum"><b>' + L.yard.length + (L.yard.length === 1 ? ' vehicle' : ' vehicles') + ' in the yard</b>' +
      (late ? '<span class="pill bad">' + late + ' here longer than ' + RED + ' days</span>' : '<span class="pill ok">None here longer than ' + RED + ' days</span>') + '</div>';
    out += wrap([['Key'], ['Vehicle'], ['In for'], ['Where'], ['Came in', 'hide-sm'], ['In the yard'], ['']], L.yard.slice().sort(function (a, b) { return String(gIn(a)).localeCompare(String(gIn(b))); }).map(function (g) {
      var j = g.jobs[0], w = whereOf(g), f = gIn(g), pk = g.park;
      if (!j) return '<tr class="cr-park" data-crpark="' + esc(g.u) + '"><td>' + keyBtn(g.u) + '</td><td>' + parkCell(pk) + '</td>' +
        '<td><b>' + esc(pk.yard.why || 'Parking') + '</b>' + (pk.yard.note ? '<div class="muted sm">' + esc(pk.yard.note) + '</div>' : '') + '</td><td><span class="pill">' + esc(w[0]) + '</span></td>' +
        '<td class="hide-sm">' + esc(WS.whenUK(f)) + '</td><td>' + daysPlain(f) + '</td><td class="cr-act">' + btn('out', g.u, 'Take off') + '</td></tr>';
      return '<tr class="click' + (daysOf(firstIn(g.jobs)) > RED ? ' cr-red' : '') + '" data-cr="job" data-id="' + esc(j.id) + '"><td>' + keyBtn(g.u) + '</td><td>' + vehCell(j) + '</td>' +
        '<td>' + esc(g.jobs.map(function (x) { return x.type; }).join(', ')) + (pk ? '<div class="muted sm">and ' + esc(pk.yard.why || 'Parking') + '</div>' : '') + '</td><td><span class="pill ' + w[1] + '">' + esc(w[0]) + '</span></td>' +
        '<td class="hide-sm">' + esc(WS.whenUK(f)) + '</td><td>' + daysHtml(f) + '</td><td class="cr-act">' + btn('out', g.u, g.jobs.every(finished) ? 'Collected' : 'Left the yard') + '</td></tr>';
    }));
    return out + leftHtml(L);
  }
  var TABS = [['shop', 'Workshop', shopHtml], ['mot', 'MOT', motHtml], ['coll', 'Ready to collect', collHtml], ['yard', 'Whole yard', yardHtml]];
  function tabNow() { for (var i = 0; i < TABS.length; i++) if (TABS[i][0] === O.crTab) return TABS[i]; return TABS[0]; }
  function tabsHtml(L) {
    var t = tabNow();
    return TABS.map(function (x) {
      var on = x[0] === t[0];
      return '<button type="button" role="tab" aria-selected="' + on + '" class="btn' + (on ? '' : ' alt') + '" data-cr="tab" data-id="' + x[0] + '">' + esc(x[1]) + '<span class="cr-n">' + L[x[0]].length + '</span></button>';
    }).join('');
  }

  /* ---------------- the reg box ---------------- */
  function matches() {
    var q = norm(O.crQ);
    if (q.length < 2) return [];
    return WS.liveVehicles().filter(function (v) { return norm(v.reg).indexOf(q) >= 0 || (v.fleetNo && norm(v.fleetNo).indexOf(q) >= 0); })
      .sort(function (a, b) {
        var ra = norm(a.reg), rb = norm(b.reg);
        return ((rb === q) - (ra === q)) || ((rb.indexOf(q) === 0) - (ra.indexOf(q) === 0)) || ra.localeCompare(rb);
      }).slice(0, 6);
  }
  function jobLine(j) { return esc(j.type || 'Job') + (j.date ? ', ' + esc(WS.dateUK(j.date)) : '') + (reported(j) ? ': ' + esc(reported(j)) : ''); }
  function hitHtml(v) {
    var u = v.id, hj = hereJobs(u), cand = candidates(u), o = WS.operator(v.operatorId), more = cand.filter(function (j) { return !finished(j); });
    var line, b = '';
    if (hj.length) {
      var n = keyOf(u), ready = hj.every(finished);
      line = '<b>In the yard</b>' + (n ? ', key ' + n : '') + ', ' + daysHtml(firstIn(hj)) + (ready ? ' · <span class="cr-tick">ready to collect</span>' : '') +
        hj.map(function (j) { return '<div class="muted sm">' + esc(j.type) + ': ' + esc(j.status === 'qc' ? 'finished, needs QC' : finished(j) ? 'done' : WS.statusLabel(j.status).toLowerCase()) + (tech(j) ? ' (' + esc(tech(j)) + ')' : '') + '</div>'; }).join('');
      var qc = hj.filter(function (j) { return j.status === 'qc'; })[0];
      if (ready) b += btn('tell', u, 'Email or call for collection', '') + btn('out', u, 'Collected');
      if (qc) b += btn('qc', qc.id, 'QC sign off', '');
      if (more.length) b += btn('in', u, 'Check in more work');
      b += btn('job', hj[0].id, 'Open the job');
      if (!ready) b += btn('out', u, 'Left the yard');
    } else if (parked(u)) {
      var pk = parked(u), pn = keyOf(u);
      line = '<b>In the yard: ' + esc(pk.yard.why || 'Parking') + '</b>' + (pn ? ', key ' + pn : '') + ', ' + daysPlain(pk.yard.in) + (pk.yard.note ? '<div class="muted sm">' + esc(pk.yard.note) + '</div>' : '');
      if (cand.length) b += btn('in', u, 'Check in for work', '');
      b += btn('out', u, 'Take off');
    } else if (cand.length) {
      line = '<b>Booked for</b>' + cand.slice(0, 3).map(function (j) { return '<div class="muted sm">' + jobLine(j) + '</div>'; }).join('') + (cand.length > 3 ? '<div class="muted sm">and ' + (cand.length - 3) + ' more</div>' : '');
      b = btn('in', u, 'Check in', '') + btn('park', u, 'In the yard with no job');
    } else {
      line = '<b>Nothing is booked for it</b>';
      b = btn('book', u, 'Book it in', '') + btn('park', u, 'Put it in the yard with no job', '');
    }
    return '<div class="cr-hit" data-crhit="' + esc(u) + '"><div class="cr-w"><span class="reg">' + esc(v.reg || v.fleetNo || '') + '</span> <span class="muted sm">' + esc(o ? o.name : '') + '</span><div style="margin-top:4px;font-size:13.5px">' + line + '</div></div><div class="cr-b">' + b + '</div></div>';
  }
  function foundHtml() {
    var q = norm(O.crQ), m = matches();
    if (m.length) return m.map(hitHtml).join('');
    if (q.length >= 4) return '<div class="cr-hit"><div class="cr-w"><b>No vehicle on the system with ' + esc(q) + '</b><div class="muted sm">Check the reg, or add it as a new vehicle and then book it in.</div></div><div class="cr-b">' + btn('add', q, 'Add ' + q + ' as a new vehicle', '') + '</div></div>';
    return '';
  }
  function lastHtml() {
    var l = O.crLast;
    if (!l) return '';
    return '<div class="cr-last" id="crLastBox"><div class="n">' + esc(l.no) + '</div><div><b>' + esc(l.reg) + ' is checked in.</b> Put key number ' + esc(l.no) + ' on it.<div class="muted sm">' + esc(l.what) + '</div></div>' +
      (l.u ? '<button type="button" class="btn sm alt" data-cr="mistake" data-id="' + esc(l.u) + '">Checked in by mistake</button> ' : '') +
      '<button type="button" class="btn sm alt x" data-cr="lastx" data-id="">OK</button></div>';
  }

  /* ---------------- the screen ---------------- */
  S.control = function () {
    var L = lists(), t = tabNow();
    return O.head('Control room', 'Type the reg when a key comes in. Flick between the boards to see what is here and what is ready.',
      '<button type="button" class="btn alt" data-cr="big" data-id="">' + (document.body.classList.contains('cr-big') ? 'Leave big screen' : 'Big screen') + '</button>') +
      '<div class="card tight"><div class="cr-in"><input class="in" id="crReg" type="search" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="Type the reg" aria-label="Registration" value="' + esc(O.crQ || '') + '">' +
      '<button type="button" class="btn alt" data-cr="clear" data-id="">Clear</button></div>' +
      '<div id="crLast">' + lastHtml() + '</div><div class="cr-found" id="crFound">' + foundHtml() + '</div></div>' +
      '<div class="cr-tabs" id="crTabs" role="tablist" aria-label="Board">' + tabsHtml(L) + '</div>' +
      '<div class="card tight" id="crList">' + t[2](L) + '</div>';
  };
  /* repaint everything but the reg box, so a change from another screen never takes the box away from whoever is typing */
  function refresh() {
    if (O.screen !== 'control' || !$('crList')) return;
    var L = lists(), d = $('crSug');
    if (d) O.crSugOpen = d.open;
    $('crTabs').innerHTML = tabsHtml(L);
    $('crList').innerHTML = tabNow()[2](L);
    $('crFound').innerHTML = foundHtml();
    $('crLast').innerHTML = lastHtml();
  }
  O.crRefresh = refresh;
  W.control = function () {
    var q = $('crReg');
    if (!q) return;
    q.oninput = function () { O.crQ = q.value; $('crFound').innerHTML = foundHtml(); };
    q.onkeydown = function (e) {
      if (e.key !== 'Enter') return;
      var first = document.querySelector('#crFound .cr-hit .cr-b .btn');
      e.stopPropagation();   // Enter here is ours: nothing else on the page acts on it
      if (first) { e.preventDefault(); first.click(); }
    };
  };
  if (WS.onChange) WS.onChange(function () { if (O.screen === 'control' && !document.querySelector('.mask')) refresh(); });

  /* ---------------- actions ---------------- */
  function done(msg) { WS.save(); O.closeModal(); if (O.screen === 'control') O.render(); if (msg) WS.toast(msg, 'ok'); }
  function unitReg(u) { var j = unitJobs(u)[0], v = WS.vehicle(u); return v ? (v.reg || v.fleetNo || '') : j ? (regOf(j) || j.no) : ''; }

  function checkIn(u, pickId) {
    var v = WS.vehicle(u), reg = unitReg(u), hj = hereJobs(u), cand = candidates(u);
    if (!cand.length) {
      if (hj.length) { WS.toast(reg + ' is already in the yard on key ' + (keyOf(u) || 'no number') + '.', 'ok'); return; }
      O.modal('Check in ' + reg, '<div class="hint">Nothing is booked for ' + esc(reg) + '. Book it in first, then come back here and check it in.</div>', v ? 'Book it in' : '', function () { book(u); });
      return;
    }
    var any = cand.some(function (j) { return pickId ? j.id === pickId : preTick(j); });
    var n0 = keyOf(u) || nextKey();
    /* George's team, 3 Dec: "we have typed a vehicle in to put it in a key, however it's taken straight to ready for collection".
       A finished job is never ticked for them: when all it has is finished work, they say what it is here for. */
    var allDone = !pickId && cand.every(finished);
    O.modal('Check in ' + reg,
      (hj.length ? '<div class="note" style="margin-bottom:12px">Already in the yard on key ' + esc(keyOf(u) || 'no number') + ' for ' + esc(hj.map(function (j) { return j.type; }).join(', ')) + '.</div>' : '') +
      (allDone ? '<div class="flagbox" style="margin-bottom:12px"><b>Nothing open on ' + esc(reg) + '.</b> Its work here is finished. If the customer is collecting it, tick it below. ' +
        'New work: Book it in. Just parked: In the yard with no job.</div>' : '') +
      '<div class="lb" style="margin-bottom:8px;font-weight:600">What is it here for?</div>' +
      cand.map(function (j, i) {
        var on = pickId ? j.id === pickId : any ? preTick(j) : (i === 0 && !finished(j));
        return '<label class="cr-ck"><input type="checkbox" data-crc="' + esc(j.id) + '"' + (on ? ' checked' : '') + '><span><b>' + esc(j.type || 'Job') + '</b> ' + esc(j.no || '') +
          '<div class="muted sm">' + esc(finished(j) ? 'Finished, waiting to be collected' : j.date ? 'Booked for ' + WS.dateUK(j.date) : 'No date yet') + (reported(j) ? ' · ' + esc(reported(j)) : '') + '</div></span></label>';
      }).join('') +
      '<label class="f" style="margin-top:12px"><span class="lb">Key number</span><input class="in" id="crNo" type="number" inputmode="numeric" min="1" max="999" step="1" value="' + n0 + '" style="max-width:140px;font-size:20px;font-weight:700"></label>' +
      '<div class="hint">The next free number is filled in. Change it if the key has a different tag.</div>',
      'Take the key', function (mask) {
        var ids = [];
        mask.querySelectorAll('[data-crc]').forEach(function (c) { if (c.checked) ids.push(c.dataset.crc); });
        if (!ids.length) { WS.toast('Tick what it is here for.', 'bad'); return; }
        var n = keyNumber($('crNo').value, u);
        if (!n) return;
        var now = WS.nowStamp(), by = who(), types = [];
        hereJobs(u).forEach(function (j) { j.yard.no = n; });   // one key, one number, for everything it is in for
        ids.forEach(function (id) {
          var j = WS.job(id);
          if (!j || here(j)) return;
          j.yard = { in: now, by: by, no: n };
          WS.audit(j, by, 'Checked in to the yard, key ' + n);
          types.push(j.type);
        });
        if (!types.length) { done(); return; }
        var picked = ids.map(function (id) { return WS.job(id); }).filter(Boolean);
        O.crLast = { reg: reg, no: n, what: 'In for ' + types.join(', '), u: u };
        O.crQ = '';
        O.crTab = picked.every(finished) ? 'coll' : picked.some(function (j) { return !isMot(j) && !finished(j); }) ? 'shop' : 'mot';
        done(reg + ' is checked in, key ' + n + '.');
      }, '', allDone ? '<button class="btn alt" id="crToBook" style="margin-right:auto">New work: book it in</button>' + (typeof parkIt === 'function' ? '<button class="btn alt" id="crToPark">Just parked</button>' : '') : '');
    if ($('crToBook')) $('crToBook').onclick = function () { book(u); };
    if ($('crToPark')) $('crToPark').onclick = function () { O.closeModal(); parkIt(u); };
  }
  O.crCheckIn = checkIn;
  /* a whole number from 1 to 999 that no other vehicle in the yard is using; says why not and gives 0 if it will not do */
  function keyNumber(raw, u) {
    var n = parseInt(raw, 10);
    if (!(n >= 1 && n <= 999) || String(n) !== String(raw).trim()) { WS.toast('Give the key a whole number from 1 to 999.', 'bad'); return 0; }
    var used = keysUsed();
    if (used[n] && used[n] !== u) { WS.toast('Key ' + n + ' is already on ' + (unitReg(used[n]) || 'another vehicle') + '. Pick another number.', 'bad'); return 0; }
    return n;
  }
  function changeKey(u) {
    var reg = unitReg(u), n0 = keyOf(u) || nextKey();
    if (!hereJobs(u).length && !parked(u)) return;
    O.modal('Key number for ' + reg, '<label class="f"><span class="lb">Key number</span><input class="in" id="crNo2" type="number" inputmode="numeric" min="1" max="999" step="1" value="' + n0 + '" style="max-width:140px;font-size:20px;font-weight:700"></label>',
      'Save', function () {
        var n = keyNumber($('crNo2').value, u);
        if (!n) return;
        hereJobs(u).forEach(function (j) { if (+j.yard.no !== n) { j.yard.no = n; WS.audit(j, who(), 'Key number changed to ' + n); } });
        var pk = parked(u); if (pk && +pk.yard.no !== n) { pk.yard.no = n; yardLog(pk, 'Key number changed to ' + n); }
        done('Key ' + n + ' is on ' + reg + '.');
      });
  }
  function book(u) {
    var v = WS.vehicle(u);
    if (!v) return;
    O.closeModal();
    O.bookinDraft = { op: v.operatorId, veh: v.id, type: 'Repair', est: WS.stdTime ? WS.stdTime('Repair') : 0 };
    O.go('bookin');
  }
  function markTold(u, how) {
    var now = WS.nowStamp(), by = who();
    hereJobs(u).forEach(function (j) { j.yard.told = now; j.yard.toldHow = how; j.yard.toldBy = by; WS.audit(j, by, 'Customer told it is ready (' + how + ')'); });
  }
  function readyText(u, o) {
    return 'Hi ' + (String(o.contact || '').split(' ')[0] || 'there') + ',\n\n' + unitReg(u) + ' is ready for collection.\n\nThanks,\n' + (WS.shortName ? WS.shortName(WS.state.settings.name) : WS.state.settings.name || '');
  }
  /* Tell them it is ready. George, 4 Dec (55839): "we'd like it so we could either type a phone number in or an email address
     in, or there'd be a drop down of our customers so we can select it, and it can send a message or an email". The job's
     customer comes up first; pick another customer, or type a number or email. Call rings it; Message them opens the ready
     message in your own email or WhatsApp. A number or email typed for a customer with none can be kept on their record. */
  function tell(u) {
    var hj = hereJobs(u), reg = unitReg(u);
    if (!hj.length) return;
    var o0 = opOf(hj[0]) || {}, ops = (WS.state.operators || []).filter(function (x) { return x && x.name && !x.deleted; })
      .sort(function (a, b) { return String(a.name).localeCompare(String(b.name)); });
    function phoneOf(o) { return String((o && (o.phone || o.mobile)) || '').trim(); }
    O.modal('Tell ' + (o0.contact || o0.name || 'them') + ' ' + reg + ' is ready',
      '<label class="f"><span class="lb">Who to tell</span><input class="in" id="crWho" list="crOps" autocomplete="off" value="' + esc(o0.name || '') + '" placeholder="Pick a customer, or leave blank and type a number or email"></label>' +
      '<datalist id="crOps">' + ops.map(function (x) { return '<option value="' + esc(x.name) + '">' + esc(x.contact || '') + '</option>'; }).join('') + '</datalist>' +
      '<div class="row"><label class="f"><span class="lb">Phone</span><input class="in" id="crPh" type="tel" value="' + esc(phoneOf(o0)) + '" placeholder="Type a number"></label>' +
      '<label class="f"><span class="lb">Email</span><input class="in" id="crEm" type="email" value="' + esc(String(o0.email || '').trim()) + '" placeholder="Type an email"></label></div>' +
      '<label class="inline" id="crKeepL" style="gap:8px;margin:2px 0 10px;display:none"><input type="checkbox" id="crKeep" checked> <span id="crKeepT"></span></label>' +
      '<div class="inline" style="gap:8px;flex-wrap:wrap"><a class="btn cr-call" id="crEmail" href="#">Email them</a><a class="btn cr-call" id="crCall" href="#">Call</a>' +
      '<button type="button" class="btn alt" id="crMsg">WhatsApp or other</button>' +
      '<button type="button" class="btn alt" id="crNoAns">No answer</button></div>' +
      '<div class="hint" id="crHint" style="margin-top:12px">Once they know, tap I have told them. It ticks the board so nobody rings twice.</div>',
      'I have told them', function () { var who = label(); keep(); markTold(u, how); done(who + ' told ' + reg + ' is ready.'); });
    var how = 'by phone';   // Email them sets 'by email' for the tick, which stays theirs to make
    function picked() { var n = $('crWho').value.trim().toLowerCase(); return n ? ops.filter(function (x) { return String(x.name).toLowerCase() === n; })[0] || null : null; }
    function label() { var o = picked(); return o ? (o.contact || o.name) : ($('crPh').value.trim() || $('crEm').value.trim() || 'They have been'); }
    function paint() {
      var o = picked(), ph = $('crPh').value.trim(), em = $('crEm').value.trim(), miss = [];
      if (o && ph && !phoneOf(o)) miss.push('number'); if (o && em && !String(o.email || '').trim()) miss.push('email');
      $('crKeepL').style.display = miss.length ? '' : 'none';
      $('crKeepT').textContent = miss.length ? 'Keep this ' + miss.join(' and ') + ' on ' + o.name : '';
      var c = $('crCall'); c.textContent = ph ? 'Call ' + ph : 'Call'; c.classList.toggle('dis', !ph);
      c.href = ph ? 'tel:' + ph.replace(/[^0-9+]/g, '') : '#';
      var e = $('crEmail'), eok = /^[^@\s,;]+@[^@\s,;]+\.[^@\s,;]+$/.test(em);
      e.textContent = eok ? 'Email ' + em : 'Email them'; e.classList.toggle('dis', !eok);
    }
    function keep() {
      var o = picked(); if (!o || !$('crKeep').checked || $('crKeepL').style.display === 'none') return;
      var ph = $('crPh').value.trim(), em = $('crEm').value.trim();
      if (ph && !phoneOf(o)) o.phone = ph;
      if (em && !String(o.email || '').trim() && /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(em)) o.email = em;
    }
    // the number and email in the boxes always belong to who is named: pick a customer and theirs fill in; change the name to
    // someone not on the list and the last customer's details come out (anything typed by hand stays)
    var filled = o0.name ? o0 : null;
    $('crWho').oninput = $('crWho').onchange = function () {
      var o = picked();
      if (o) { $('crPh').value = phoneOf(o); $('crEm').value = String(o.email || '').trim(); filled = o; }
      else if (filled) {
        if ($('crPh').value.trim() === phoneOf(filled)) $('crPh').value = '';
        if ($('crEm').value.trim() === String(filled.email || '').trim()) $('crEm').value = '';
        filled = null;
      }
      paint();
    };
    $('crPh').oninput = $('crEm').oninput = paint;
    paint();
    $('crCall').onclick = function (e) { if (!$('crPh').value.trim()) { e.preventDefault(); WS.toast('Type a phone number, or pick a customer who has one.', 'bad'); } };
    /* George, 4 Dec call: "a button that said email or call for collection". Email them: one tap opens the collection email,
       already written, in your own email to send. Opening it is noted on the job; Customer told is only ticked when they tap
       I have told them, as an email that was opened may never have been sent. */
    $('crEmail').onclick = function (e) {
      var o = picked() || {}, em = $('crEm').value.trim();
      if (!/^[^@\s,;]+@[^@\s,;]+\.[^@\s,;]+$/.test(em)) { e.preventDefault(); WS.toast('Type an email address, or pick a customer who has one.', 'bad'); return; }
      keep();
      var to = { name: o.name || '', contact: o.contact || '', email: em }, by = who();
      this.href = (WS.mailto || function (t, s, b) { return 'mailto:' + t + '?subject=' + encodeURIComponent(s) + '&body=' + encodeURIComponent(b); })(em, reg + ' is ready for collection', readyText(u, to));
      hereJobs(u).forEach(function (j) { WS.audit(j, by, 'Collection email opened to ' + em + ' (not ticked as told yet)'); });
      how = 'by email';
      WS.save();
      var h = $('crHint'); if (h) h.innerHTML = '<b>The email is open in your email. Press send there,</b> then tap I have told them to tick the board.';
      WS.toast('The collection email is open in your email. Press send there, then tap I have told them.', 'ok');
    };
    $('crNoAns').onclick = function () {
      var by = who();
      hereJobs(u).forEach(function (j) { j.yard.tried = (+j.yard.tried || 0) + 1; WS.audit(j, by, 'Called the customer to say it is ready, no answer'); });
      done('Noted: no answer.');
    };
    $('crMsg').onclick = function () {
      var o = picked() || {}, ph = $('crPh').value.trim(), em = $('crEm').value.trim();
      if (!ph && !em) { WS.toast('Type a phone number or an email, or pick a customer.', 'bad'); return; }
      keep();
      var to = { name: o.name || '', contact: o.contact || '', email: em, phone: ph, mobile: ph }, who = label();   // read before the box closes
      O.closeModal();
      if (O.sendYourself) {
        O.sendYourself(to, reg + ' is ready', readyText(u, to), function (how) {
          markTold(u, how); WS.save();
          setTimeout(function () { if (O.screen === 'control' && !document.querySelector('.mask')) O.render(); }, 150);
        }, 'Tell ' + (to.contact || to.name || ph || em) + ' it is ready');
        return;
      }
      if (WS.notify) WS.notify([to.contact, to.name, ph, em].filter(Boolean).join(', '), WS.channels ? WS.channels() : '', 'Vehicle ready', reg + ' is ready for collection.', 'ready');
      markTold(u, 'message sent');
      done(who + ' told ' + reg + ' is ready.');
    };
  }
  function leave(u) {
    var hj = hereJobs(u), reg = unitReg(u), pv = parked(u);
    if (!hj.length && pv) return leavePark(u, pv);
    if (!hj.length) return;
    var open = hj.filter(function (j) { return !finished(j); }), noInv = hj.filter(function (j) { return finished(j) && !j.invoiceId; });
    O.modal(open.length ? reg + ' has left the yard?' : reg + ' collected?',
      '<div style="font-size:15px">' + esc(reg) + ' comes off the boards' + (keyOf(u) ? ' and key ' + keyOf(u) + ' is free again' : '') + '.</div>' +
      (open.length ? '<div class="flagbox">Work is still open on it: ' + esc(open.map(function (j) { return j.type + ' (' + WS.statusLabel(j.status).toLowerCase() + ')'; }).join(', ')) + '. The job stays open; only the yard is changed.</div>' : '') +
      (noInv.length ? '<div class="hint" style="margin-top:10px">Not invoiced yet: ' + esc(noInv.map(function (j) { return j.no; }).join(', ')) + '.</div>' : '') +
      '<div class="hint" style="margin-top:10px">Tapped it by mistake? It sits under Left today with a Put it back button. Checked in by mistake takes it off as if it never came in; the job is not touched.</div>',
      open.length ? 'It has left the yard' : 'Collected', function () {
        var now = WS.nowStamp(), by = who();
        hereJobs(u).forEach(function (j) { j.yard.out = now; j.yard.outBy = by; WS.audit(j, by, finished(j) ? 'Collected, left the yard' : 'Left the yard'); });
        if (pv) { pv.yard.out = now; pv.yard.outBy = by; yardLog(pv, 'Left the yard'); }
        if (O.crLast && O.crLast.reg === reg) O.crLast = null;
        done(reg + ' is off the boards.');
      }, '', '<button class="btn alt" data-crmis="1" style="margin-right:auto">Checked in by mistake</button>');
    var mb = document.querySelector('.modal [data-crmis]');
    if (mb) mb.onclick = function () { mistake(u); };
  }
  /* George, 3 Dec: "I've put this vehicle in but I no longer need it on here... I need a delete button". Checked in by
     mistake: the yard entry comes off (key freed), as if it never came in; the job itself is not changed. */
  function mistake(u) {
    var hj = hereJobs(u), reg = unitReg(u), by = who(), pv = parked(u);
    if (!hj.length && !pv) { O.closeModal(); if (O.screen === 'control') O.render(); return; }
    hj.forEach(function (j) { var k = j.yard && j.yard.no; delete j.yard; WS.audit(j, by, 'Checked in by mistake: taken off the yard board' + (k ? ', key ' + k + ' free' : '')); });
    if (pv && !hj.length) { yardLog(pv, 'Put in the yard by mistake (' + (pv.yard.why || 'Parking') + '): taken off'); delete pv.yard; }
    if (O.crLast && O.crLast.reg === reg) O.crLast = null;
    done(reg + ' is off the boards, as if it never came in.');
  }
  /* Put it in the yard with no job: Parking or Noble rental, a note, and a key number if it has one */
  function parkIt(u) {
    var v = WS.vehicle(u), reg = unitReg(u);
    if (!v) return;
    if (vHere(v)) { WS.toast(reg + ' is in the yard already.', ''); return; }
    var n0 = keyOf(u) || nextKey();
    O.modal('Put ' + reg + ' in the yard with no job',
      '<div class="hint" style="margin-bottom:10px">It shows on the Whole yard board with how long it has been here. No job is made.</div>' +
      '<div class="lb" style="margin-bottom:6px">Why is it here</div>' +
      PARK.map(function (w, i) { return '<label class="cr-ck"><input type="radio" name="crWhy" value="' + esc(w) + '"' + (i === 0 ? ' checked' : '') + '><span><b>' + esc(w) + '</b></span></label>'; }).join('') +
      '<label class="f" style="margin-top:6px"><span class="lb">Note (optional)</span><input class="in" id="crPNote" maxlength="80" placeholder="Like: back on Monday, or the driver collects at 4"></label>' +
      '<label class="f"><span class="lb">Key number (leave it blank if there is no key)</span><input class="in" id="crPNo" type="number" inputmode="numeric" min="1" max="999" step="1" value="' + n0 + '" style="max-width:140px;font-size:22px;font-weight:800"></label>',
      'Put it in the yard', function () {
        var why = (document.querySelector('input[name="crWhy"]:checked') || {}).value || PARK[0], raw = $('crPNo').value.trim(), n = 0;
        if (raw) { n = keyNumber(raw, u); if (!n) return; }
        var note = $('crPNote').value.trim().slice(0, 80);
        v.yard = { in: WS.nowStamp(), by: who(), no: n || '', why: why, note: note };
        yardLog(v, 'Put in the yard with no job: ' + why + (note ? ' (' + note + ')' : '') + (n ? ', key ' + n : ''));
        O.crTab = 'yard';
        O.crLast = { reg: reg, no: n || 'P', what: why + (note ? ': ' + note : ''), u: u };
        done(reg + ' is in the yard (' + why + ')' + (n ? ', key ' + n : '') + '.');
      });
  }
  function leavePark(u, pv) {
    var reg = unitReg(u);
    O.modal(reg + ' has left the yard?',
      '<div style="font-size:15px">' + esc(reg) + ' (' + esc(pv.yard.why || 'Parking') + ') comes off the Whole yard board' + (keyOf(u) ? ' and key ' + keyOf(u) + ' is free again' : '') + '.</div>' +
      '<div class="hint" style="margin-top:10px">Tapped it by mistake? It sits under Left today with a Put it back button. Put in by mistake takes it off as if it never came in.</div>',
      'It has left the yard', function () {
        pv.yard.out = WS.nowStamp(); pv.yard.outBy = who(); yardLog(pv, 'Left the yard');
        if (O.crLast && O.crLast.reg === reg) O.crLast = null;
        done(reg + ' is off the boards.');
      }, '', '<button class="btn alt" data-crmis="1" style="margin-right:auto">Put in by mistake</button>');
    var mb = document.querySelector('.modal [data-crmis]');
    if (mb) mb.onclick = function () { mistake(u); };
  }
  function putBack(u) {
    var T = WS.day(0), by = who(), used = keysUsed(), n = 0;
    var back = unitJobs(u).filter(function (j) { return j.yard && j.yard.out && String(j.yard.out).slice(0, 10) === T && j.status !== 'cancelled'; });
    var pv = WS.vehicle(u);
    if (pv && pv.yard && pv.yard.out && String(pv.yard.out).slice(0, 10) === T) {   // a parked vehicle taken off today
      var pn = +pv.yard.no || 0;
      if (pn && used[pn] && used[pn] !== u) pn = keyOf(u) || nextKey();
      delete pv.yard.out; delete pv.yard.outBy; if (pn) pv.yard.no = pn; yardLog(pv, 'Put back in the yard' + (pn ? ', key ' + pn : ''));
      if (!back.length) { done(unitReg(u) + ' is back in the yard' + (pn ? ', key ' + pn : '') + '.'); return; }
    }
    if (!back.length) return;
    n = +back[0].yard.no || 0;
    if (!n || (used[n] && used[n] !== u)) n = keyOf(u) || nextKey();   // its old number has gone to another key since
    back.forEach(function (j) { delete j.yard.out; delete j.yard.outBy; j.yard.no = n; WS.audit(j, by, 'Put back in the yard, key ' + n); });
    done(unitReg(u) + ' is back in the yard, key ' + n + '.');
  }
  function motSite(id) {
    var j = WS.job(id);
    if (!j) return;
    var t = j.motTest || {}, seen = {}, sites = [];
    WS.state.jobs.forEach(function (x) { var s = x.motTest && String(x.motTest.site || '').trim(); if (s && !seen[s.toLowerCase()]) { seen[s.toLowerCase()] = 1; sites.push(s); } });
    O.modal('MOT test for ' + (regOf(j) || j.no),
      '<label class="f"><span class="lb">Test site</span><input class="in" id="crSite" maxlength="60" list="crSites" autocomplete="off" placeholder="Where it is going for its test" value="' + esc(t.site || '') + '"></label>' +
      '<datalist id="crSites">' + sites.sort().map(function (s) { return '<option value="' + esc(s) + '">'; }).join('') + '</datalist>' +
      '<label class="f"><span class="lb">Test date</span><input class="in" type="date" id="crDate" value="' + esc(WS.motTestDay(j) || '') + '" style="max-width:220px;font-size:16px;font-weight:700"></label>' +
      '<label class="f"><span class="lb">Time or note (optional)</span><input class="in" id="crWhen" maxlength="40" autocomplete="off" placeholder="Like: 8:00am" value="' + esc(t.when || '') + '"></label>' +
      '<div class="hint">No date yet, or to be confirmed: leave the date empty. It shows at the top of MOT in red until it has one.</div>',
      'Save', function () {
        var site = $('crSite').value.trim(), when = $('crWhen').value.trim(), date = /^\d{4}-\d\d-\d\d$/.test($('crDate').value) ? $('crDate').value : '';
        if (site !== (t.site || '') || when !== (t.when || '') || date !== (t.date || '')) {
          j.motTest = { site: site, when: when };
          if (date) j.motTest.date = date;
          WS.audit(j, who(), 'MOT test: ' + ([site, date ? dayWord(date) : '', when].filter(Boolean).join(', ') || 'site and time cleared'));
        }
        done();
      });
  }
  function big(on) {
    document.body.classList.toggle('cr-big', on);
    try {
      var d = document.documentElement;
      if (on && d.requestFullscreen && !document.fullscreenElement) d.requestFullscreen().catch(function () { });
      if (!on && document.fullscreenElement && document.exitFullscreen) document.exitFullscreen().catch(function () { });
    } catch (e) { }
  }

  /* one listener for everything on the screen, so a repaint never leaves a dead button */
  document.addEventListener('click', function (e) {
    if (O.screen !== 'control') return;
    var view = $('view');
    if (!view || !view.contains(e.target)) return;
    var el = e.target.closest('[data-cr]');
    if (!el) return;
    var a = el.dataset.cr, id = el.dataset.id || '';
    if (a !== 'job') e.stopPropagation();
    if (a === 'tab') { O.crTab = id; refresh(); }
    else if (a === 'clear') { O.crQ = ''; O.crLast = null; if ($('crReg')) { $('crReg').value = ''; $('crReg').focus(); } refresh(); }
    else if (a === 'lastx') { O.crLast = null; refresh(); }
    else if (a === 'big') { big(!document.body.classList.contains('cr-big')); O.render(); }
    else if (a === 'in') { var p = id.split('|'); checkIn(p[0], p[1] || ''); }
    else if (a === 'key') changeKey(id);
    else if (a === 'tell') tell(id);
    else if (a === 'out') leave(id);
    else if (a === 'motdone') { O.crMotOldOpen = !!document.querySelector('#crMotOld[open]'); var mj = WS.job(id); if (mj && confirm((regOf(mj) || mj.no) + ' ' + mj.type + ': done already?\nIt is closed with a note (nothing to invoice) and comes off every board and count. Undo is under Not coming in on the vehicle calendar.')) { motDone([mj], 'done already, signed off on Truckfile or tested elsewhere'); done((regOf(mj) || mj.no) + ' MOT taken off: done already.'); } }
    else if (a === 'motalldone') { var ol = lists().motOld; if (ol.length && confirm('Take all ' + ol.length + ' older MOT jobs off as done already?\n' + ol.slice(0, 12).map(function (x) { return (regOf(x) || x.no) + ', ' + WS.dateUK(x.date); }).join('\n') + (ol.length > 12 ? '\nand ' + (ol.length - 12) + ' more' : ''))) { motDone(ol, 'done already, signed off on Truckfile'); done(ol.length + ' older MOT jobs taken off: done already.'); } }
    else if (a === 'park') parkIt(id);
    else if (a === 'mistake') { if (confirm('Take ' + unitReg(id) + ' off the boards, as if it never came in?')) mistake(id); }
    else if (a === 'back') putBack(id);
    else if (a === 'site') motSite(id);
    else if (a === 'book') book(id);
    else if (a === 'add') { O.go('vehicles'); if (O.addVehicleAsk) O.addVehicleAsk(id); }
    else if (a === 'qc') { var j = WS.job(id); if (j && j.status === 'qc' && O.qcPass) O.qcPass(j); else O.render(); }
    else if (a === 'job') { if (WS.job(id)) O.jobCard(id); }
  });

  /* leaving the Control room always leaves big screen */
  var go0 = O.go;
  O.go = WS.go = function (s) { if (s !== 'control' && document.body.classList.contains('cr-big')) big(false); return go0.apply(this, arguments); };

  /* in the menu straight under Home, with the number of vehicles ready that nobody has rung about yet */
  var at = O.NAV.map(function (n) { return n.id; }).indexOf('home');
  O.NAV.splice(at >= 0 ? at + 1 : 0, 0, { id: 'control', name: 'Control room', icon: '⌂' });
  var n0 = O.navCountData;
  O.navCountData = function () {
    var c = n0 ? n0.apply(this, arguments) : {};
    c.control = lists().coll.filter(function (g) { return !g.jobs.some(function (j) { return j.yard.told; }); }).length;
    return c;
  };
})();
