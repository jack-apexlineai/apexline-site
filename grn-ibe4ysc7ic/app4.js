/* GRN Personal HQ, part 4 (18 Dec 2026, George's feedback of 17 Dec):
   19:00 | Reset & Reload (nightly tick sheet with history), Next day diary, Mindset, and the short news box on Today.
   Everything saves to the records and ticks tables he already has. Nothing here shows money. */
(function () {
'use strict';
var G = window.GRN, D = G.D, esc = G.esc, $ = G.$, $$ = G.$$, R = G.R, byId = G.byId, saveRec = G.saveRec;
var WD = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
function uid(p) { return p + Date.now().toString(36) + Math.random().toString(36).slice(2, 6); }
function shortDay(d) { return G.dname(d, { weekday: 'short', day: 'numeric', month: 'short' }); }
function setTick(kind, ref, day, on) {
  var k = kind + '|' + ref + '|' + day + '|done';
  var p = on ? G.upsert('ticks?on_conflict=kind,ref,day,key', { kind: kind, ref: ref, day: day, key: 'done' }) : G.del('ticks?kind=eq.' + kind + '&ref=eq.' + encodeURIComponent(ref) + '&day=eq.' + day + '&key=eq.done');
  if (on) D.ticks[k] = 1; else delete D.ticks[k];
  return p.catch(function (e) { if (on) delete D.ticks[k]; else D.ticks[k] = 1; throw e; });
}

/* ================= 19:00 | RESET & RELOAD ================= */
// George's list, in his order, from his WhatsApp of 17 Dec. He can rename, reorder, add and remove.
var RESET_ITEMS = ['Complete Next day diary', 'Set Alarms', 'Update Todo list', 'Answer ALL unread WhatsApp messages', 'Read Reflect', 'Review goals', 'Meal prep', 'Supplements', 'Gym bag packed', 'Work clothes ready', 'Take crohn\'s medication', 'Meditation'];
var RT = {}; // night -> { itemId: 1 }, a full year of history
// A night runs to 04:00, so ticking at 00:30 still counts for the evening before.
function night() { return G.L(new Date(Date.now() - 4 * 3600000)).day; }
function cfg() { return R('reset_cfg').sort(function (a, b) { return a.created_at < b.created_at ? -1 : 1; })[0]; }
function itemsFor(n) { var c = cfg(); return c ? c.data.items.filter(function (i) { return i.from <= n && (!i.to || i.to > n); }) : []; }
function startNight() { var c = cfg(); return c ? c.data.items.reduce(function (m, i) { return i.from < m ? i.from : m; }, '9999') : night(); }
function nightStat(n) { var its = itemsFor(n), done = its.filter(function (i) { return RT[n] && RT[n][i.id]; }).length; return { total: its.length, done: done, full: its.length > 0 && done === its.length }; }
function rangeStat(a, b) {
  var tn = night(), s0 = startNight(), o = { nights: 0, full: 0, missed: 0, ticks: 0, total: 0 };
  for (var d = a < s0 ? s0 : a; d <= b && d <= tn; d = G.addDays(d, 1)) {
    var st = nightStat(d);
    if (d === tn && !st.full) continue; // tonight counts once it is all ticked
    o.nights++; o.ticks += st.done; o.total += st.total; if (st.full) o.full++; if (!st.done) o.missed++;
  }
  o.pct = o.total ? Math.round(o.ticks / o.total * 100) : null;
  return o;
}
function streak() { var n = night(), c = 0, d = nightStat(n).full ? n : G.addDays(n, -1), s0 = startNight(); while (d >= s0 && nightStat(d).full) { c++; d = G.addDays(d, -1); } return c; }
function loadReset() {
  if (!G.on('reset')) return Promise.resolve();
  var seed = cfg() ? Promise.resolve() : saveRec('reset_cfg', { items: RESET_ITEMS.map(function (t, i) { return { id: 'r' + (i + 1), t: t, from: night() }; }) }).catch(function (e) { console.error(e); });
  return seed.then(function () { return G.get('ticks?kind=eq.reset&day=gte.' + G.addDays(night(), -400)); }).then(function (rows) { RT = {}; rows.forEach(function (t) { (RT[t.day] = RT[t.day] || {})[t.ref] = 1; }); }).catch(function (e) { console.error(e); });
}
G.onLoad.push(loadReset);
// 31 Dec (Stats): nights all done in a date range, from the year of history loaded above.
G.resetRange = rangeStat;
function toggleReset(n, id) {
  var on = !(RT[n] && RT[n][id]);
  (RT[n] = RT[n] || {})[id] = on ? 1 : 0; if (!on) delete RT[n][id];
  return setTick('reset', id, n, on).catch(function (e) { if (on) delete RT[n][id]; else RT[n][id] = 1; G.fail(e); G.render(); });
}
var rState = { month: null };
function checklist(n, attr) {
  return itemsFor(n).map(function (i) { var on = RT[n] && RT[n][i.id]; return '<button class="rs-item' + (on ? ' on' : '') + '" ' + attr + '="' + esc(i.id) + '" aria-pressed="' + (on ? 'true' : 'false') + '"><i aria-hidden="true"></i><span>' + esc(i.t) + '</span></button>'; }).join('');
}
function pReset(pg) {
  var n = night(), st = nightStat(n), wkA = G.monday(n), wk = rangeStat(wkA, G.addDays(wkA, 6));
  var mo = rState.month || n.slice(0, 7), mA = mo + '-01', mB = G.addDays(G.addDays(mA, 32).slice(0, 7) + '-01', -1), ms = rangeStat(mA, mB), sk = streak(), s0 = startNight();
  G.head(st.full ? 'All done tonight. Reload complete.' : 'Tick it off as you go. A new night starts at 4am.', '19:00 | Reset &amp; Reload');
  // most missed this month
  var miss = {}, cnt = 0;
  for (var d = mA < s0 ? s0 : mA; d <= mB && d < n; d = G.addDays(d, 1)) { cnt++; itemsFor(d).forEach(function (i) { if (!(RT[d] && RT[d][i.id])) miss[i.t] = (miss[i.t] || 0) + 1; }); }
  var top = Object.keys(miss).sort(function (a, b) { return miss[b] - miss[a]; }).slice(0, 3);
  var weekRow = WD.map(function (w, i) {
    var d = G.addDays(wkA, i), s = nightStat(d), cls = d > n || d < s0 ? 'fut' : s.full ? 'full' : d === n ? 'now' : s.done ? 'part' : 'miss';
    return '<div class="rs-wd ' + cls + '"><small>' + w + '</small><b>' + (d > n || d < s0 ? '·' : s.done + '/' + s.total) + '</b></div>';
  }).join('');
  var first = new Date(mA + 'T12:00:00Z'), pad = (first.getUTCDay() + 6) % 7, cells = '';
  for (var p = 0; p < pad; p++) cells += '<span class="rs-c"></span>';
  for (var dd = mA; dd <= mB; dd = G.addDays(dd, 1)) {
    var s2 = nightStat(dd), c2 = dd > n || dd < s0 ? 'fut' : s2.full ? 'full' : dd === n ? 'now' : s2.done ? 'part' : 'miss';
    cells += '<button class="rs-c ' + c2 + '" data-rn="' + dd + '"' + (c2 === 'fut' ? ' disabled' : '') + ' aria-label="' + shortDay(dd) + ': ' + (c2 === 'fut' ? 'not counted' : s2.done + ' of ' + s2.total) + '">' + +dd.slice(8) + '</button>';
  }
  pg.innerHTML = '<div class="kpis k4">' +
    G.kpi('Tonight', st.done + '<span> / ' + st.total + '</span>', st.full ? 'all done' : (st.total - st.done) + ' to go', st.full) +
    G.kpi('Streak', sk + '<span> night' + (sk === 1 ? '' : 's') + '</span>', 'all 12 ticked in a row'.replace('12', st.total)) +
    G.kpi('This week', wk.pct == null ? '·' : wk.pct + '<span>%</span>', wk.nights ? wk.full + ' of ' + wk.nights + ' nights complete' : 'starts tonight') +
    G.kpi(G.dname(mA, { month: 'long' }), ms.pct == null ? '·' : ms.pct + '<span>%</span>', ms.nights ? ms.full + ' of ' + ms.nights + ' nights complete' : 'nothing counted yet') + '</div>' +
    '<div class="dash"><div class="col"><div class="box' + (st.full ? ' rs-done' : '') + '"><div class="box-h"><h2>Tonight <span>' + shortDay(n) + '</span></h2><div class="r"><button class="btn ghost sm" id="rsEdit">Edit list</button></div></div>' +
    (st.full ? '<p class="rs-banner">Reset and reloaded. Tomorrow is ready.</p>' : '') +
    '<div class="rs-list">' + checklist(n, 'data-rs') + '</div></div></div>' +
    '<div class="col"><div class="box"><div class="box-h"><h2>This week</h2></div><div class="rs-week">' + weekRow + '</div></div>' +
    '<div class="box"><div class="box-h"><h2>' + G.dname(mA, { month: 'long', year: 'numeric' }) + '</h2><div class="r"><button class="btn ghost sm" id="rsPrev" aria-label="Month before">‹</button><button class="btn ghost sm" id="rsNext" aria-label="Month after"' + (mo >= n.slice(0, 7) ? ' disabled' : '') + '>›</button></div></div>' +
    '<div class="rs-cal"><div class="rs-h">' + WD.map(function (w) { return '<span>' + w.slice(0, 1) + '</span>'; }).join('') + '</div><div class="rs-g">' + cells + '</div></div>' +
    '<div class="rs-key"><span class="full">All done</span><span class="part">Part done</span><span class="miss">Missed</span></div>' +
    (cnt && top.length ? '<p class="note" style="margin-top:12px">Most missed: ' + top.map(function (t) { return '<b>' + esc(t) + '</b> ' + miss[t] + ' of ' + cnt; }).join(' · ') + '</p>' : '') +
    '<p class="note" style="margin-top:8px">Tap a night to see or fix it.</p></div></div></div>';
  $$('[data-rs]', pg).forEach(function (b) { b.addEventListener('click', function () { toggleReset(n, b.dataset.rs).then(function () { var was = st.full; G.render(); if (!was && nightStat(n).full) G.toast('All done. Reset and reloaded.'); }); }); });
  $('#rsPrev').addEventListener('click', function () { var d = new Date(mA + 'T12:00:00Z'); d.setUTCMonth(d.getUTCMonth() - 1); rState.month = d.toISOString().slice(0, 7); G.render(); });
  $('#rsNext').addEventListener('click', function () { var d = new Date(mA + 'T12:00:00Z'); d.setUTCMonth(d.getUTCMonth() + 1); rState.month = d.toISOString().slice(0, 7); G.render(); });
  $$('[data-rn]', pg).forEach(function (b) { b.addEventListener('click', function () { nightDrawer(b.dataset.rn); }); });
  $('#rsEdit').addEventListener('click', editReset);
}
function nightDrawer(n) {
  var draw = function (dr) {
    var s = nightStat(n);
    dr.innerHTML = '<h3>' + G.dname(n) + '</h3><p class="note" style="margin-bottom:12px">' + s.done + ' of ' + s.total + ' ticked. Tap to change it if you forgot.</p><div class="rs-list">' + checklist(n, 'data-rd') + '</div><div class="btns"><button class="btn" id="rdOk">Done</button></div>';
    $$('[data-rd]', dr).forEach(function (b) { b.addEventListener('click', function () { toggleReset(n, b.dataset.rd).then(function () { draw(dr); }); }); });
    $('#rdOk', dr).addEventListener('click', function () { G.closeDrawer(); G.render(); });
  };
  G.openDrawer('', draw);
}
function editReset() {
  var c = cfg(); if (!c) return;
  var n = night(), live = c.data.items.filter(function (i) { return !i.to; });
  var row = function (i) { return '<div class="rs-er" data-id="' + esc(i.id || '') + '"><input class="in" maxlength="80" value="' + esc(i.t) + '" aria-label="Item"><button class="btn ghost sm" data-up aria-label="Move up">↑</button><button class="btn ghost sm" data-dn aria-label="Move down">↓</button><button class="btn ghost sm" data-x aria-label="Remove">✕</button></div>'; };
  G.openDrawer('<h3>Edit your 19:00 list</h3><p class="note" style="margin-bottom:12px">Rename, reorder, add or remove. Past nights keep the list they had, so your history stays true.</p><div id="rsRows">' + live.map(row).join('') + '</div><div class="btns"><button class="btn ghost sm" id="rsAdd">+ Add an item</button></div><div class="btns"><button class="btn" id="rsSave">Save</button></div>', function (dr) {
    var wire = function (el) {
      $('[data-up]', el).addEventListener('click', function () { if (el.previousElementSibling) el.parentNode.insertBefore(el, el.previousElementSibling); });
      $('[data-dn]', el).addEventListener('click', function () { if (el.nextElementSibling) el.parentNode.insertBefore(el.nextElementSibling, el); });
      $('[data-x]', el).addEventListener('click', function () { el.remove(); });
    };
    $$('.rs-er', dr).forEach(wire);
    $('#rsAdd', dr).addEventListener('click', function () { var w = document.createElement('div'); w.innerHTML = row({ t: '' }); var el = w.firstChild; $('#rsRows', dr).appendChild(el); wire(el); $('input', el).focus(); });
    $('#rsSave', dr).addEventListener('click', function () {
      var rows = $$('.rs-er', dr).map(function (el) { return { id: el.dataset.id, t: $('input', el).value.trim() }; }).filter(function (r) { return r.t; });
      if (!rows.length) return G.toast('Keep at least one item');
      var keep = rows.map(function (r) { var old = r.id && c.data.items.filter(function (i) { return i.id === r.id; })[0]; return old ? Object.assign({}, old, { t: r.t }) : { id: uid('r'), t: r.t, from: n }; });
      var ids = keep.map(function (i) { return i.id; });
      var gone = c.data.items.filter(function (i) { return ids.indexOf(i.id) < 0; }).map(function (i) { return i.to ? i : Object.assign({}, i, { to: n }); }).filter(function (i) { return i.from < i.to; });
      saveRec('reset_cfg', { items: keep.concat(gone) }, { id: c.id }).then(function () { G.closeDrawer(); G.toast('Saved'); G.render(); }).catch(G.fail);
    });
  });
}
G.page('reset', '19:00 | Reset & Reload', '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2M8 3.5l-2-2M16 3.5l2-2"/>', pReset, '');
G.boxes.push({ key: 'reset', need: 'reset', col: 'l', html: function () {
  var n = night(), s = nightStat(n), last = nightStat(G.addDays(n, -1)), hm = G.nowHm(), eve = hm >= '17:00' || hm < '04:00';
  return '<div class="box-h"><h2>19:00 | Reset &amp; Reload</h2><div class="r"><a class="btn ghost sm" href="#reset">Open</a></div></div>' +
    (eve ? '<a class="rs-mini" href="#reset"><b class="num">' + s.done + ' / ' + s.total + '</b><span>' + (s.full ? 'All done tonight' : 'ticked tonight') + '</span></a><div class="bar"><i style="width:' + (s.total ? s.done / s.total * 100 : 0) + '%"></i></div>'
      : '<a class="rs-mini" href="#reset"><b class="num">' + last.done + ' / ' + last.total + '</b><span>' + (last.full ? 'last night, all done' : 'last night') + '</span></a><p class="note">Starts at 19:00. ' + streak() + ' night streak.</p>');
} });

/* ================= NEXT DAY DIARY ================= */
// The layout from George's own example (17 Dec). Offered as a starting point, never saved until he taps it.
var DIARY_EXAMPLE = { anchors: [
  { at: '04:00', t: 'Wake up', items: ['Shower', 'Coffee', 'Supplements', 'Pray'] }, { at: '05:00', t: 'Leave house' }, { at: '05:30', t: 'Arrive at Noble workshop' },
  { at: '12:30', t: 'Lunch' }, { at: '15:00', t: 'Leave Noble workshop' }, { at: '16:00', t: 'Travel home' }, { at: '17:00', t: 'Gym' }], priority: '', list: [] };
var dState = { tab: null, edit: false };
function diaryFor(d) { return R('diary').filter(function (r) { return r.day === d; }).sort(function (a, b) { return a.created_at < b.created_at ? -1 : 1; })[0]; }
function withIds(x) {
  return { anchors: (x.anchors || []).map(function (a) { return { id: a.id || uid('a'), at: a.at, t: a.t, items: (a.items || []).map(function (it) { return typeof it === 'string' ? { id: uid('i'), t: it } : { id: it.id || uid('i'), t: it.t }; }) }; }),
    priority: x.priority || '', list: (x.list || []).map(function (it) { if (typeof it === 'string') return { id: uid('l'), t: it }; var o = { id: it.id || uid('l'), t: it.t }; if (it.o) o.o = it.o; if (it.from) o.from = it.from; if (it.moved) o.moved = it.moved; return o; }), notes: x.notes || '' };
}
function ticked(day, id) { return !!D.ticks['diary|' + id + '|' + day + '|done']; }
function calFor(day) { return G.blocksFor(day).filter(function (b) { return b.kind === 'event'; }); }
function diaryCount(day, x) { var ids = []; x.anchors.forEach(function (a) { ids.push(a.id); a.items.forEach(function (i) { ids.push(i.id); }); }); if (x.priority) ids.push('hp'); x.list.forEach(function (i) { if (!i.moved) ids.push(i.id); }); return { total: ids.length, done: ids.filter(function (id) { return ticked(day, id); }).length }; }
function tickBtn(day, id, label, cls) { var on = ticked(day, id); return '<button class="dy-t' + (cls ? ' ' + cls : '') + (on ? ' on' : '') + '" data-dt="' + esc(id) + '" aria-pressed="' + (on ? 'true' : 'false') + '"><i aria-hidden="true"></i><span>' + label + '</span></button>'; }
function hourView(day, x) {
  var ev = calFor(day), rows = [];
  x.anchors.forEach(function (a) { rows.push({ at: a.at, h: '<div class="dy-a">' + tickBtn(day, a.id, '<b>' + esc(a.t) + '</b>') + (a.items.length ? '<div class="dy-sub">' + a.items.map(function (i) { return tickBtn(day, i.id, esc(i.t), 'sm'); }).join('') + '</div>' : '') + '</div>' }); });
  ev.forEach(function (b) { rows.push({ at: b.start, h: '<div class="dy-ev" style="--c:' + (G.AC[b.area] || G.AC.Other) + '"><b>' + esc(b.title) + '</b><small>' + b.start + ' to ' + b.end + ' · from your calendar</small></div>' }); });
  rows.sort(function (a, b) { return a.at < b.at ? -1 : a.at > b.at ? 1 : 0; });
  var h0 = Math.min(4, rows.length ? +rows[0].at.slice(0, 2) : 4), h1 = Math.max(20, rows.length ? +rows[rows.length - 1].at.slice(0, 2) : 20), out = '', now = day === G.today() ? +G.nowHm().slice(0, 2) : -1;
  for (var h = h0; h <= h1; h++) {
    var hh = (h < 10 ? '0' : '') + h, here = rows.filter(function (r) { return r.at.slice(0, 2) === hh; });
    out += '<div class="dy-hr' + (here.length ? '' : ' empty') + (h === now ? ' now' : '') + '"><span class="dy-hl num">' + hh + ':00</span><div class="dy-hc">' + here.map(function (r) { var off = r.at.slice(3) !== '00'; return '<div class="dy-row' + (off ? '' : ' oh') + '">' + (off ? '<span class="dy-at num">' + r.at + '</span>' : '') + r.h + '</div>'; }).join('') + '</div></div>';
  }
  return '<div class="dy-hours">' + out + '</div>';
}
function diaryEdit(day, x) {
  var aRow = function (a) { return '<div class="dy-er" data-id="' + esc(a.id || '') + '"><input class="in dy-tm" type="time" value="' + esc(a.at || '') + '" aria-label="Time"><input class="in" maxlength="80" value="' + esc(a.t || '') + '" placeholder="What happens" aria-label="What happens"><button class="btn ghost sm" data-x aria-label="Remove">✕</button><input class="in dy-its" maxlength="200" value="' + esc((a.items || []).map(function (i) { return i.t; }).join(', ')) + '" placeholder="Things to tick off, with commas (optional)" aria-label="Things to tick off"></div>'; };
  return '<div class="dy-edit"><div class="box"><div class="box-h"><h2>High priority job</h2></div><input class="in dy-hp" id="dyHp" maxlength="140" placeholder="The first job when you get in, e.g. Send out all invoices" value="' + esc(x.priority) + '"></div>' +
    '<div class="box"><div class="box-h"><h2>The day, by time</h2><div class="r"><button class="btn ghost sm" id="dyAddA">+ Add a time</button></div></div><div id="dyRows">' + x.anchors.map(aRow).join('') + '</div><p class="note" style="margin-top:8px">Sorted by time when you save. Calendar meetings are added for you.</p></div>' +
    '<div class="box"><div class="box-h"><h2>Today\'s list</h2></div><textarea class="ta" id="dyList" style="min-height:110px" placeholder="One per line, e.g.&#10;Credit control meeting&#10;Workshop prep">' + esc(x.list.map(function (i) { return i.t; }).join('\n')) + '</textarea></div>' +
    '<div class="btns"><button class="btn" id="dySave">Save the diary</button><button class="btn ghost" id="dyTpl">Save as my usual day</button><button class="btn ghost" id="dyCancel">Cancel</button></div></div>' +
    '<template id="dyRowT">' + aRow({ at: '', t: '', items: [] }) + '</template>';
}
function readEdit(pg, old) {
  var byOld = {}; old.anchors.forEach(function (a) { byOld[a.id] = a; });
  var anchors = [];
  $$('#dyRows .dy-er', pg).forEach(function (el) {
    var ins = $$('input', el), at = ins[0].value, t = ins[1].value.trim(), its = ins[2].value.split(',').map(function (s) { return s.trim(); }).filter(Boolean);
    if (!t) return; var o = byOld[el.dataset.id], oi = o ? o.items : [];
    anchors.push({ id: o ? o.id : uid('a'), at: at || '00:00', t: t, items: its.map(function (s) { var m = oi.filter(function (i) { return i.t === s; })[0]; return { id: m ? m.id : uid('i'), t: s }; }) });
  });
  anchors.sort(function (a, b) { return a.at < b.at ? -1 : a.at > b.at ? 1 : 0; });
  var list = $('#dyList', pg).value.split('\n').map(function (s) { return s.trim(); }).filter(Boolean).map(function (s) { var m = old.list.filter(function (i) { return i.t === s; })[0]; return m ? Object.assign({}, m, { t: s }) : { id: uid('l'), t: s }; });
  return { anchors: anchors, priority: $('#dyHp', pg).value.trim(), list: list, notes: old.notes || '' };
}
/* Carry over (1 Jan, George: "if there's anything that does not get completed ... I can transfer onto tomorrow or it
   automatically transfers what's not been ticked to tomorrow"). Nothing is deleted: an item that goes forward stays on its own day
   greyed out as "Moved to Sat" (moved = that day) and is not counted; the copy on the new day carries o = the id it first had and
   from = the day it came from. An item is never added twice to the same day (same o, or the same words already on that list).
   Days are London days (G.today). Automatic carry-over is behind the 'diarycarry' flag and George switches it on or off with the "Move undone to tomorrow" switch, under Today's list and in Settings (pref diary_carry, default on). */
function lkey(i) { return i.o || i.id; }
function lnorm(t) { return String(t || '').trim().toLowerCase().replace(/\s+/g, ' '); }
function leftOver(day, x) { return x.list.filter(function (i) { return !i.moved && !ticked(day, i.id); }); }
var carrying = null;
function carryOver(fromDay, toDay) {
  if (carrying) return carrying;
  // Read both days fresh, so another phone or a second tap cannot add the same thing twice.
  carrying = G.get('records?kind=eq.diary&day=in.(' + fromDay + ',' + toDay + ')&order=created_at').then(function (rows) {
    rows.forEach(function (r) { var i = D.rec.findIndex(function (x) { return x.id === r.id; }); if (i >= 0) D.rec[i] = r; else D.rec.push(r); });
    var src = diaryFor(fromDay); if (!src) return 0;
    var sx = withIds(src.data), go = leftOver(fromDay, sx); if (!go.length) return 0;
    var dst = diaryFor(toDay), dx = dst ? withIds(dst.data) : { anchors: [], priority: '', list: [], notes: '' };
    var haveK = {}, haveT = {}; dx.list.forEach(function (i) { haveK[lkey(i)] = 1; haveT[lnorm(i.t)] = 1; });
    var add = go.filter(function (i) { var k = lkey(i), w = lnorm(i.t), fresh = !haveK[k] && !haveT[w]; haveK[k] = 1; haveT[w] = 1; return fresh; })
      .map(function (i) { return { id: uid('l'), t: i.t, o: lkey(i), from: fromDay }; });
    var ids = {}; go.forEach(function (i) { ids[i.id] = 1; });
    var markSrc = function () { return saveRec('diary', Object.assign({}, src.data, sx, { list: sx.list.map(function (i) { return ids[i.id] ? Object.assign({}, i, { moved: toDay }) : i; }) }), { id: src.id, day: fromDay }); };
    var put = add.length ? saveRec('diary', Object.assign({}, dst ? dst.data : {}, dx, { list: dx.list.concat(add) }), { id: dst && dst.id, day: toDay }) : Promise.resolve();
    return put.then(markSrc).then(function () { return go.length; });
  });
  return carrying.then(function (n) { carrying = null; return n; }, function (e) { carrying = null; throw e; });
}
function autoOn() { return G.on('diarycarry') && G.pref('diary_carry') !== false && !(G.isViewer && G.isViewer()); }
// The last day before today that has a diary (within the 14 days of ticks loaded), carried into today.
function autoCarry() {
  if (!autoOn()) return Promise.resolve(0);
  var t = G.today(), from = G.addDays(t, -14);
  var last = R('diary').filter(function (r) { return r.day && r.day < t && r.day >= from; }).sort(function (a, b) { return a.day < b.day ? 1 : -1; })[0];
  if (!last) return Promise.resolve(0);
  return carryOver(last.day, t).then(function (n) {
    if (n) { G.toast(n + ' unticked from ' + G.dname(last.day, { weekday: 'short', day: 'numeric' }) + ' carried over to today'); if (G.route() === 'diary' || G.route() === 'today') G.render(); }
    return n;
  }).catch(function (e) { console.error(e); return 0; });
}
G.onLoad.push(function () { setTimeout(autoCarry, 600); return Promise.resolve(); });
// Left open over midnight: the new day starts without a reload.
var carryDay = null;
setInterval(function () {
  if (!G.D.settings || ($('#app') && $('#app').hidden)) return;
  var t = G.today();
  if (carryDay && carryDay !== t) { G.loadTicks().then(autoCarry).then(function () { if (G.route() === 'diary') G.render(); }); }
  carryDay = t;
}, 30000);
// One switch, two places (under Today's list and Settings). Both read and write pref diary_carry.
function carrySwitch() {
  var on = autoOn();
  return '<div class="csw' + (on ? ' on' : '') + '"><button type="button" class="csw-b" data-carrysw role="switch" aria-checked="' + on + '" aria-label="Move undone to tomorrow">' +
    '<span class="csw-t"><b>Move undone to tomorrow</b><small>' + (on ? 'At midnight, anything not ticked on Today\'s list moves to tomorrow.' : 'Off. Anything not ticked stays on its day.') + '</small></span>' +
    '<span class="csw-k"><i></i><em>' + (on ? 'On' : 'Off') + '</em></span></button></div>';
}
function carrySwitchWire(root) {
  $$('[data-carrysw]', root).forEach(function (b) { b.addEventListener('click', function () {
    if (b.disabled) return; var on = !autoOn(); b.disabled = true;
    G.setPref('diary_carry', on).then(function () { G.toast(on ? 'Move undone to tomorrow is on' : 'Move undone to tomorrow is off'); G.render(); if (on) autoCarry(); }).catch(function (e) { b.disabled = false; G.fail(e); });
  }); });
}
G.diaryCarry = { carrySwitch: carrySwitch, carryOver: carryOver, autoCarry: autoCarry, leftOver: function (d) { var r = diaryFor(d); return r ? leftOver(d, withIds(r.data)) : []; } };
function pDiary(pg) {
  var t = G.today(), tm = G.addDays(t, 1);
  if (!dState.tab) dState.tab = G.nowHm() < '12:00' ? 'today' : 'tomorrow';
  var day = dState.tab === 'today' ? t : tm, rec = diaryFor(day), x = rec ? withIds(rec.data) : null, ev = calFor(day), tpl = G.pref('diary_tpl');
  G.head(dState.tab === 'today' ? 'Last night\'s plan for today. Tick it off as you go.' : 'Fill it in tonight. It becomes Today\'s plan at midnight.', 'Next day diary');
  var tabs = G.tabs('dyTabs', [['today', 'Today, ' + G.dname(t, { weekday: 'short', day: 'numeric' })], ['tomorrow', 'Tomorrow, ' + G.dname(tm, { weekday: 'short', day: 'numeric' })]], dState.tab);
  var body;
  if (dState.edit) body = diaryEdit(day, x || withIds(dState.start || { anchors: [], list: [] }));
  else if (!x) body = '<div class="box"><div class="empty">' + (dState.tab === 'today' ? 'No diary was filled in for today.' : 'Tomorrow is not planned yet.') + (ev.length ? '<br>' + ev.length + ' meeting' + (ev.length === 1 ? '' : 's') + ' in your calendar will be added for you.' : '') +
    '<div class="btns" style="justify-content:center;margin-top:14px"><button class="btn" id="dyFromTpl">Start from ' + (tpl ? 'my usual day' : 'the usual day') + '</button>' + (dState.tab === 'tomorrow' && diaryFor(t) ? '<button class="btn ghost" id="dyCopy">Copy today\'s</button>' : '') + '<button class="btn ghost" id="dyBlank">Start blank</button></div></div></div>';
  else {
    var c = diaryCount(day, x), left = leftOver(day, x);
    body = '<div class="kpis k3">' + G.kpi('Ticked', c.done + '<span> / ' + c.total + '</span>', c.done === c.total && c.total ? 'all done' : 'tap to tick off', c.done === c.total && c.total) + G.kpi('First up', x.anchors.length ? x.anchors[0].at : '·', x.anchors.length ? esc(x.anchors[0].t) : 'no times yet') + G.kpi('Meetings', ev.length, ev.length ? 'from your calendar' : 'none in the calendar') + '</div>' +
      '<div class="dash"><div class="col">' + (x.priority ? '<div class="box dy-hpb"><div class="box-h"><h2>High priority job</h2></div>' + tickBtn(day, 'hp', esc(x.priority), 'big') + '</div>' : '') +
      '<div class="box"><div class="box-h"><h2>Hour by hour</h2><div class="r"><button class="btn ghost sm" id="dyEdit">Edit</button></div></div>' + (x.anchors.length || !tpl ? '' : '<div class="dy-notime"><span>No times yet.</span><button class="btn sm" id="dyTplIn">Start from my usual day</button></div>') + hourView(day, x) + '</div></div>' +
      '<div class="col"><div class="box"><div class="box-h"><h2>Today\'s list <span>' + x.list.filter(function (i) { return !i.moved; }).length + '</span></h2>' + (day === t && left.length ? '<div class="r"><button class="btn ghost sm" id="dyCarry">Move ' + left.length + ' unticked to tomorrow</button></div>' : '') + '</div>' +
      (x.list.length ? '<div class="dy-list">' + x.list.map(function (i) { return i.moved ? '<div class="dy-mv"><span>' + esc(i.t) + '</span><small>Moved to ' + esc(G.dname(i.moved, { weekday: 'short', day: 'numeric' })) + '</small></div>' : tickBtn(day, i.id, esc(i.t) + (i.from ? '<small class="dy-from">from ' + esc(G.dname(i.from, { weekday: 'short', day: 'numeric' })) + '</small>' : '')); }).join('') + '</div>' : '<div class="empty sm">Nothing on the list.</div>') +
      '<div class="goal dy-qa"><input class="in" id="dyQa" maxlength="200" placeholder="Add to the list" aria-label="Add to the list" enterkeyhint="done" autocomplete="off"><button class="btn" id="dyQaGo">Add</button></div></div>' +
      (G.on('diarycarry') && !(G.isViewer && G.isViewer()) ? '<div class="dy-auto">' + carrySwitch() + '</div>' : '') +
      '<p class="note">Not 100%, but this is your default for the day. Apple Calendar meetings will show here too once it is linked.</p></div></div>';
  }
  var dvb = G.on('links') && G.driveBtn ? G.driveBtn('diary') : '';
  pg.innerHTML = tabs + (dvb ? '<div class="drv-row" style="margin:12px 0 0">' + dvb + '</div>' : '') + '<div style="margin-top:16px">' + body + '</div>';
  $$('[data-tab]', pg).forEach(function (b) { b.addEventListener('click', function () { dState.tab = b.dataset.tab; dState.edit = false; dState.start = null; G.render(); }); });
  var go = function (start) { dState.edit = true; dState.start = start; G.render(); };
  if ($('#dyFromTpl')) $('#dyFromTpl').addEventListener('click', function () { go(tpl || DIARY_EXAMPLE); });
  if ($('#dyBlank')) $('#dyBlank').addEventListener('click', function () { go({ anchors: [], list: [] }); });
  if ($('#dyCopy')) $('#dyCopy').addEventListener('click', function () { var s = withIds(diaryFor(t).data); go({ anchors: s.anchors.map(function (a) { return { at: a.at, t: a.t, items: a.items.map(function (i) { return i.t; }) }; }), priority: s.priority, list: s.list.map(function (i) { return i.t; }) }); });
  if ($('#dyEdit')) $('#dyEdit').addEventListener('click', function () { go(null); });
  // 29 Dec (George): add to the list straight from the card, no Edit and scroll. Saves the same diary record; his ticks stay put.
  if ($('#dyQa') && rec) {
    var qaIn = $('#dyQa'), qaGo = $('#dyQaGo');
    var qaAdd = function () {
      var v = qaIn.value.trim(); if (!v) return qaIn.focus();
      if (qaGo.disabled) return; qaGo.disabled = true;
      var cur = withIds(rec.data), nd = Object.assign({}, rec.data, cur, { list: cur.list.concat([{ id: uid('l'), t: v }]) });
      saveRec('diary', nd, { id: rec.id, day: day }).then(function () { dState.qa = true; G.toast('Added to the list'); G.render(); }).catch(function (e) { qaGo.disabled = false; G.fail(e); });
    };
    qaGo.addEventListener('click', qaAdd);
    qaIn.addEventListener('keydown', function (e) { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); qaAdd(); } });
    if (dState.qa) { dState.qa = false; try { qaIn.focus({ preventScroll: true }); } catch (e) { qaIn.focus(); } var qr = qaIn.getBoundingClientRect(); if (qr.top < 110 || qr.bottom > innerHeight - 20) qaIn.scrollIntoView({ block: 'center' }); }
  }
  if ($('#dyCarry')) $('#dyCarry').addEventListener('click', function () {
    var b = this; if (b.disabled) return; b.disabled = true; b.textContent = 'Moving...';
    carryOver(t, tm).then(function (n) { G.toast(n ? n + ' moved to tomorrow, ' + G.dname(tm, { weekday: 'short', day: 'numeric' }) : 'Nothing left to move'); G.render(); }).catch(function (e) { b.disabled = false; G.fail(e); G.render(); });
  });
  carrySwitchWire(pg);
  if ($('#dyTplIn') && rec) $('#dyTplIn').addEventListener('click', function () {
    var cur = withIds(rec.data), tp = withIds(tpl), b = this; b.disabled = true;
    saveRec('diary', Object.assign({}, rec.data, cur, { anchors: tp.anchors, priority: cur.priority || tp.priority }), { id: rec.id, day: day }).then(function () { G.toast('Your usual day is in. The list stays as it was.'); G.render(); }).catch(function (e) { b.disabled = false; G.fail(e); });
  });
  $$('[data-dt]', pg).forEach(function (b) { b.addEventListener('click', function () { var id = b.dataset.dt; setTick('diary', id, day, !ticked(day, id)).then(G.render).catch(G.fail); G.render(); }); });
  if (dState.edit) {
    var old = x || withIds(dState.start || { anchors: [], list: [] });
    var wireRow = function (el) { $('[data-x]', el).addEventListener('click', function () { el.remove(); }); };
    $$('#dyRows .dy-er', pg).forEach(wireRow);
    $('#dyAddA').addEventListener('click', function () { var el = $('#dyRowT').content.firstElementChild.cloneNode(true); $('#dyRows').appendChild(el); wireRow(el); $('input', el).focus(); });
    $('#dyCancel').addEventListener('click', function () { dState.edit = false; dState.start = null; G.render(); });
    $('#dySave').addEventListener('click', function () {
      var nx = readEdit(pg, old); if (!nx.anchors.length && !nx.priority && !nx.list.length) return G.toast('Add at least one thing');
      saveRec('diary', nx, { id: rec && rec.id, day: day }).then(function () { dState.edit = false; dState.start = null; G.toast('Diary saved'); G.render(); }).catch(G.fail);
    });
    $('#dyTpl').addEventListener('click', function () {
      var nx = readEdit(pg, old); if (!nx.anchors.length) return G.toast('Add some times first');
      G.setPref('diary_tpl', { anchors: nx.anchors.map(function (a) { return { at: a.at, t: a.t, items: a.items.map(function (i) { return i.t; }) }; }), priority: '', list: [] }).then(function () { G.toast('Saved as your usual day'); }).catch(G.fail);
    });
  }
}
G.page('diary', 'Next day diary', '<rect x="4" y="3" width="16" height="18" rx="2"/><path d="M8 8h8M8 12h8M8 16h5M16 1v4M8 1v4"/>', pDiary, '');
G.boxes.push({ key: 'diary', need: 'diary', col: 'l', html: function () {
  var t = G.today(), rec = diaryFor(t);
  if (!rec) return '<div class="box-h"><h2>Today\'s plan</h2><div class="r"><a class="btn ghost sm" href="#diary">Diary</a></div></div><p class="note">No diary for today. Fill in tomorrow\'s tonight and it shows here.</p>';
  var x = withIds(rec.data), c = diaryCount(t, x), hm = G.nowHm(), nx = x.anchors.filter(function (a) { return a.at >= hm && !ticked(t, a.id); })[0];
  return '<div class="box-h"><h2>Today\'s plan <span>' + c.done + ' / ' + c.total + '</span></h2><div class="r"><a class="btn ghost sm" href="#diary">Open</a></div></div>' +
    (x.priority ? '<div class="dy-today-hp"><small>High priority job</small>' + tickBtn(t, 'hp', esc(x.priority), 'big') + '</div>' : '') +
    (nx ? '<p class="note" style="margin-top:8px">Next: <b>' + nx.at + '</b> ' + esc(nx.t) + '</p>' : '') +
    (x.list.length ? '<div class="dy-list" style="margin-top:8px">' + x.list.map(function (i) { return tickBtn(t, i.id, esc(i.t)); }).join('') + '</div>' : '');
}, wire: function (box) {
  var t = G.today();
  $$('[data-dt]', box).forEach(function (b) { b.addEventListener('click', function () { var id = b.dataset.dt; setTick('diary', id, t, !ticked(t, id)).then(G.render).catch(G.fail); G.render(); }); });
} });

/* ================= MINDSET ================= */
var MOTTO = 'Be better than yesterday.';
var STATEMENT = 'I am disciplined, positive, and driven. I take care of my health, grow my businesses, support my family, and make the most of every day. I focus on progress, not perfection. Small actions repeated daily create extraordinary results.';
var MORNING = [['m1', 'What am I grateful for today?'], ['m2', 'What is the most important thing I need to achieve today?'], ['m3', 'How do I want to show up today?']];
var SHOW_UP = ['Calm', 'Positive', 'Professional', 'Disciplined', 'Patient'];
var CHALLENGE = ['This is temporary.', 'Every problem has a solution.', 'Difficult times build stronger people.', 'I control my attitude and my actions.'];
var EVENING = [['e1', 'What went well today?'], ['e2', 'What could I improve tomorrow?']];
var E3 = 'Did I move closer to my goals today?';
var E4 = 'Did I act like the person I\'m trying to become today?'; // added 20 Dec (George)
function ynp(key, q, v) { return '<div class="fl ms-q"><span>' + esc(q) + '</span><div class="btns" role="group" aria-label="' + esc(q) + '">' + ['Yes', 'Partly', 'No'].map(function (x) { return '<button class="opt2' + (v === x ? ' on' : '') + '" data-' + key + '="' + x + '" aria-pressed="' + (v === x ? 'true' : 'false') + '">' + x + '</button>'; }).join('') + '</div></div>'; }
var WEEKLY = [['w1', 'What am I proud of this week?'], ['w2', 'What lessons did I learn?'], ['w3', 'What will I improve next week?']];
var FINISH = 'I cannot change last week. I can control next week. Tomorrow is a fresh start.';
function msFor(kind, d) { return R(kind).filter(function (r) { return r.day === d; }).sort(function (a, b) { return a.created_at < b.created_at ? -1 : 1; })[0]; }
function sundayOf(d) { return G.addDays(G.monday(d), 6); }
function qBox(id, q, v, h) { return '<label class="fl ms-q"><span>' + esc(q) + '</span><textarea class="ta" id="' + id + '" style="min-height:' + (h || 64) + 'px">' + esc(v || '') + '</textarea></label>'; }
function pMindset(pg) {
  var t = G.today(), r = msFor('mindset', t), d = r ? r.data : {}, sun = sundayOf(t), wr = msFor('mindset_wk', sun), w = wr ? wr.data : {}, isSun = G.dow(t) === 7;
  G.head('Your mindset plan', 'Mindset');
  var past = R('mindset').filter(function (x) { return x.day < t; }).sort(function (a, b) { return a.day < b.day ? 1 : -1; }).slice(0, 14);
  pg.innerHTML = '<div class="ms-motto"><small>Motto</small><b>' + esc(MOTTO) + '</b></div><p class="quote ms-st">' + esc(STATEMENT) + '</p>' +
    '<div class="dash"><div class="col">' +
    '<div class="box' + (d.m1 || d.m2 || d.m3 ? ' ms-saved' : '') + '"><div class="box-h"><h2>Morning mindset <span>2 minutes</span></h2>' + (d.m_at ? '<div class="r"><span class="chip real">Done</span></div>' : '') + '</div>' +
    qBox('msM1', '1. ' + MORNING[0][1], d.m1) + qBox('msM2', '2. ' + MORNING[1][1], d.m2) +
    '<label class="fl ms-q"><span>3. ' + esc(MORNING[2][1]) + '</span><input class="in" id="msM3" maxlength="120" value="' + esc(d.m3 || '') + '" placeholder="Tap a word or write your own"></label><div class="btns ms-words">' + SHOW_UP.map(function (x) { return '<button class="opt2' + ((d.m3 || '').indexOf(x) >= 0 ? ' on' : '') + '" data-sw="' + x + '">' + x + '</button>'; }).join('') + '</div>' +
    '<div class="btns"><button class="btn" id="msMs">Save morning</button></div></div>' +
    '<div class="box ms-ch"><div class="box-h"><h2>When challenges come</h2></div><p class="note" style="margin-bottom:8px">Remind yourself:</p><ul class="ms-list">' + CHALLENGE.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul></div></div>' +
    '<div class="col"><div class="box"><div class="box-h"><h2>Evening reflection <span>5 minutes</span></h2>' + (d.e_at ? '<div class="r"><span class="chip real">Done</span></div>' : '') + '</div>' +
    qBox('msE1', '1. ' + EVENING[0][1], d.e1) + qBox('msE2', '2. ' + EVENING[1][1], d.e2) +
    ynp('e3', '3. ' + E3, d.e3) + ynp('e4', '4. ' + E4, d.e4) +
    '<div class="btns"><button class="btn" id="msEs">Save evening</button></div><p class="note" style="margin-top:8px">Your evening answers also show in your Journal.</p></div>' +
    '<div class="box' + (isSun ? ' ms-sun' : '') + '"><div class="box-h"><h2>Weekly mindset reset <span>Sunday ' + G.dname(sun, { day: 'numeric', month: 'short' }) + '</span></h2>' + (w.at ? '<div class="r"><span class="chip real">Done</span></div>' : '') + '</div>' +
    WEEKLY.map(function (q, i) { return qBox('msW' + (i + 1), q[1], w[q[0]]); }).join('') + '<p class="ms-fin">' + esc(FINISH) + '</p><div class="btns"><button class="btn' + (isSun ? '' : ' ghost') + '" id="msWs">Save the week</button></div></div>' +
    '<div class="box"><div class="box-h"><h2>Past days</h2></div>' + (past.length ? past.map(function (x) { var a = x.data; return '<div class="nt clk" data-ms="' + x.id + '"><b>' + shortDay(x.day) + '</b><p>' + [a.m2 ? 'Focus: ' + esc(a.m2) : '', a.m3 ? 'Showed up: ' + esc(a.m3) : '', a.e3 ? 'Closer to goals: ' + esc(a.e3) : '', a.e4 ? 'Acted like who I am becoming: ' + esc(a.e4) : ''].filter(Boolean).join(' · ') + '</p></div>'; }).join('') : '<div class="empty sm">Your answers build up here day by day.</div>') + '</div></div></div>';
  $$('[data-sw]', pg).forEach(function (b) { b.addEventListener('click', function () { var inp = $('#msM3'), cur = inp.value.split(',').map(function (s) { return s.trim(); }).filter(Boolean), x = b.dataset.sw, i = cur.indexOf(x); if (i >= 0) cur.splice(i, 1); else cur.push(x); inp.value = cur.join(', '); b.classList.toggle('on', i < 0); }); });
  ['e3', 'e4'].forEach(function (k) { $$('[data-' + k + ']', pg).forEach(function (b) { b.addEventListener('click', function () { $$('[data-' + k + ']', pg).forEach(function (o) { o.classList.toggle('on', o === b); o.setAttribute('aria-pressed', o === b ? 'true' : 'false'); }); }); }); });
  var save = function (patch, msg) { var cur = msFor('mindset', t); return saveRec('mindset', Object.assign({}, cur ? cur.data : {}, patch), { id: cur && cur.id, day: t }).then(function () { G.toast(msg); G.render(); }).catch(G.fail); };
  $('#msMs').addEventListener('click', function () { var p = { m1: $('#msM1').value.trim(), m2: $('#msM2').value.trim(), m3: $('#msM3').value.trim() }; if (!p.m1 && !p.m2 && !p.m3) return G.toast('Answer at least one'); p.m_at = new Date().toISOString(); save(p, 'Morning saved. Go and win the day.'); });
  $('#msEs').addEventListener('click', function () { var on = $('[data-e3].on', pg), on4 = $('[data-e4].on', pg), p = { e1: $('#msE1').value.trim(), e2: $('#msE2').value.trim(), e3: on ? on.dataset.e3 : null, e4: on4 ? on4.dataset.e4 : null }; if (!p.e1 && !p.e2 && !p.e3 && !p.e4) return G.toast('Answer at least one'); p.e_at = new Date().toISOString(); save(p, 'Evening saved'); });
  $('#msWs').addEventListener('click', function () { var p = { w1: $('#msW1').value.trim(), w2: $('#msW2').value.trim(), w3: $('#msW3').value.trim() }; if (!p.w1 && !p.w2 && !p.w3) return G.toast('Answer at least one'); p.at = new Date().toISOString(); var cur = msFor('mindset_wk', sun); saveRec('mindset_wk', Object.assign({}, cur ? cur.data : {}, p), { id: cur && cur.id, day: sun }).then(function () { G.toast('Week saved. Tomorrow is a fresh start.'); G.render(); }).catch(G.fail); });
  $$('[data-ms]', pg).forEach(function (el) { el.addEventListener('click', function () { var x = byId(el.dataset.ms), a = x.data, qa = function (q, v) { return v ? '<p class="note" style="margin-top:10px">' + esc(q) + '</p><p>' + esc(v) + '</p>' : ''; };
    G.openDrawer('<h3>' + G.dname(x.day) + '</h3>' + qa(MORNING[0][1], a.m1) + qa(MORNING[1][1], a.m2) + qa(MORNING[2][1], a.m3) + qa(EVENING[0][1], a.e1) + qa(EVENING[1][1], a.e2) + qa(E3, a.e3) + qa(E4, a.e4) + '<div class="btns"><button class="btn" id="msOk">Close</button></div>', function (dr) { $('#msOk', dr).addEventListener('click', G.closeDrawer); }); }); });
}
G.page('mindset', 'Mindset', '<path d="M12 3a6 6 0 0 0-6 6c0 2.5 1.5 4 2.5 5.5.6.9.5 2.5.5 3.5h6c0-1-.1-2.6.5-3.5C16.5 13 18 11.5 18 9a6 6 0 0 0-6-6zM10 21h4"/>', pMindset, '', 'today');
G.boxes.push({ key: 'mindset', need: 'mindset', col: 'r', html: function () {
  var t = G.today(), r = msFor('mindset', t), d = r ? r.data : {}, eve = G.nowHm() >= '17:00';
  return '<div class="box-h"><h2>Mindset</h2><div class="r"><a class="btn ghost sm" href="#mindset">Open</a></div></div><p class="ms-mini">' + esc(MOTTO) + '</p>' +
    '<div class="ms-chips"><a class="chip' + (d.m_at ? ' real' : '') + '" href="#mindset">Morning ' + (d.m_at ? 'done' : 'to do') + '</a><a class="chip' + (d.e_at ? ' real' : eve ? ' warnc' : '') + '" href="#mindset">Evening ' + (d.e_at ? 'done' : 'to do') + '</a></div>';
} });
G.mindsetEvenings = function () { return G.on('mindset') ? R('mindset').filter(function (r) { return r.data.e1 || r.data.e2 || r.data.e3 || r.data.e4; }) : []; };

/* ================= NEWS ON TODAY ================= */
var NEWS = { data: null, at: 0 };
function topNews(items) {
  var seen = {}, out = [];
  items.slice().sort(function (a, b) { return (b.at || '') < (a.at || '') ? -1 : 1; }).forEach(function (i) { if (out.length < 5 && !seen[i.topic]) { seen[i.topic] = 1; out.push(i); } });
  return out;
}
function newsRows() {
  if (!NEWS.data) return '<li class="empty sm">Loading the headlines...</li>';
  var l = topNews(NEWS.data.items || []);
  return l.length ? l.map(function (i) { return '<li><span class="grow"><a href="' + esc(i.link) + '" target="_blank" rel="noopener">' + esc(i.t) + '</a><br><span class="asof">' + esc(i.topic) + ' · ' + esc(i.src) + '</span></span></li>'; }).join('') : '<li class="empty sm">No headlines right now.</li>';
}
// 'newsbox' is the short box George asked for on 17 Dec; the full News page is its own flag ('news').
G.boxes.push({ key: 'news', need: 'newsbox', col: 'r', html: function () {
  return '<div class="box-h"><h2>Latest news <span>top 5</span></h2>' + (G.on('news') ? '<div class="r"><a class="btn ghost sm" href="#news">All news</a></div>' : '') + '</div><ul class="lines news" id="tdNews">' + newsRows() + '</ul>';
}, wire: function (box) {
  if (NEWS.data && Date.now() - NEWS.at < 30 * 60000) return;
  G.fn('hq-feed', { action: 'news' }).then(function (d) { NEWS.data = d; NEWS.at = Date.now(); var ul = $('#tdNews'); if (ul) ul.innerHTML = newsRows(); }).catch(function () { var ul = $('#tdNews'); if (ul) ul.innerHTML = '<li class="empty sm">The news is not loading right now.</li>'; });
} });

/* ================= APPLE CALENDAR (Settings) ================= */
// One way now: a private feed his iPhone subscribes to. The two-way link sits behind 'caldav' until it is tested on iCloud.
function icLoad(fresh) {
  var b = $('#icBox'); if (!b) return;
  G.fn('hq-ical', { action: 'feed-list' }).then(function (j) {
    var fs = j.feeds || [];
    b.innerHTML = '<p class="note" style="margin-bottom:12px">See your HQ blocks in the Calendar app on your iPhone. Change them here and your iPhone shows it within about 15 minutes. Your iCloud password is never needed for this.</p>' +
      (fresh ? '<div class="ic-new"><p><b>Your calendar link is ready.</b> Open this page on your iPhone and tap the button, or copy the link.</p><div class="btns"><a class="btn" id="icSub" href="' + esc(fresh.webcal) + '">Add to my iPhone calendar</a><button class="btn ghost" id="icCopy">Copy link</button></div>' +
        '<ol class="steps" style="margin-top:12px"><li>Tap <b>Add to my iPhone calendar</b>.</li><li>Tap <b>Subscribe</b>, then <b>Add</b>.</li><li>Pick a colour if you like, then <b>Done</b>. GRN HQ now shows in your Calendar app.</li></ol><p class="note">The link is shown once. Keep it private: anyone with it can see your blocks.</p></div>' : '') +
      (fs.length ? '<ul class="lines">' + fs.map(function (f) { return '<li><span class="grow"><b>' + esc(f.name || 'iPhone') + '</b><br><span class="note">Made ' + G.dname(G.L(new Date(f.created_at)).day, { day: 'numeric', month: 'short' }) + (f.last_used_at ? ' · last checked ' + G.dname(G.L(new Date(f.last_used_at)).day, { day: 'numeric', month: 'short' }) + ' ' + G.L(new Date(f.last_used_at)).hm : ' · not used yet') + '</span></span><button class="btn sm ghost" data-icoff="' + f.id + '">Switch off</button></li>'; }).join('') + '</ul>' : '') +
      (fresh ? '' : '<div class="btns" style="margin-top:10px"><button class="btn" id="icNew">' + (fs.length ? 'Make another link' : 'Show HQ on my iPhone calendar') + '</button></div>');
    if ($('#icNew')) $('#icNew').addEventListener('click', function () { this.disabled = true; G.fn('hq-ical', { action: 'feed-create', name: 'iPhone' }).then(function (r) { icLoad(r); }).catch(G.fail); });
    if ($('#icCopy')) $('#icCopy').addEventListener('click', function () { var u = fresh.webcal; (navigator.clipboard ? navigator.clipboard.writeText(u) : Promise.reject()).then(function () { G.toast('Link copied'); }).catch(function () { prompt('Copy this link', u); }); });
    $$('[data-icoff]', b).forEach(function (x) { x.addEventListener('click', function () { if (!confirm('Switch this calendar link off? GRN HQ will stop updating on that phone.')) return; G.fn('hq-ical', { action: 'feed-revoke', id: x.dataset.icoff }).then(function () { G.toast('Switched off'); icLoad(); }).catch(G.fail); }); });
  }).catch(function () { b.innerHTML = '<div class="empty sm">Not loading right now. Try again in a minute.</div>'; });
}

/* Two-way link (flag 'caldav'), in safe start: his Apple events come in read only; HQ blocks go only to a calendar the
   link makes called "GRN HQ"; HQ never changes or deletes his own Apple events; no check removes more than 5 events. */
var CD = { found: null, st: null };
var CD_AREAS = ['Personal', 'Workshop', 'LEG', 'Other'];
function cdCals(list, cur) {
  return '<div class="cd-cals">' + list.filter(function (c) { return c.name !== 'GRN HQ'; }).map(function (c) { var m = cur ? cur.filter(function (x) { return x.url === c.url; })[0] || {} : null, on = m ? !!m.on : true, area = m ? m.area || 'Personal' : 'Personal';
    return '<div class="cd-cal" data-url="' + esc(c.url) + '"><label class="chip"><input type="checkbox" data-on' + (on ? ' checked' : '') + '> <b>' + esc(c.name) + '</b></label><select class="sel mini" data-area aria-label="Area for ' + esc(c.name) + '">' + CD_AREAS.map(function (a) { return '<option' + (a === area ? ' selected' : '') + '>' + a + '</option>'; }).join('') + '</select></div>'; }).join('') + '</div>';
}
function cdRead(root) { return { calendars: $$('.cd-cal', root).map(function (el) { return { url: el.dataset.url, on: $('[data-on]', el).checked, area: $('[data-area]', el).value }; }) }; }
function cdTime(iso) { if (!iso) return 'not yet'; var l = G.L(new Date(iso)); return (l.day === G.today() ? '' : G.dname(l.day, { day: 'numeric', month: 'short' }) + ' ') + l.hm; }
G.cdStatusLine = function (st) { return 'Linked · last synced ' + cdTime(st.last_ok) + ' · ' + (st['in'] || 0) + ' event' + (st['in'] === 1 ? '' : 's') + ' in · ' + (st.out || 0) + ' out'; };
function cdDraw() {
  var b = $('#cdBox'); if (!b) return; var st = CD.st;
  if (!st) { b.innerHTML = '<div class="empty sm">Loading...</div>'; return; }
  if (st.linked) {
    b.innerHTML = '<p class="cd-ok" id="cdLine"><b>' + esc(G.cdStatusLine(st)) + '</b></p>' + (st.last_error ? '<p class="note warnc" style="margin-bottom:8px">' + esc(/^Stopped/.test(st.last_error) ? st.last_error + ' Jack has been told.' : 'Last check had a problem: ' + st.last_error) + '</p>' : '') +
      '<p class="note" style="margin-bottom:10px">Your Apple events show in HQ to look at; change them in Apple Calendar. Blocks you make in HQ go into a calendar called <b>GRN HQ</b> on your iPhone. HQ never changes or deletes your own Apple events.</p>' +
      cdCals(st.calendars, st.calendars) + '<div class="btns" style="margin-top:10px"><button class="btn sm" id="cdSave">Save</button><button class="btn ghost sm" id="cdNow">Check now</button><button class="btn bad sm" id="cdOff" style="margin-left:auto">Unlink</button></div>';
    $('#cdSave').addEventListener('click', function () { G.fn('hq-caldav', Object.assign({ action: 'save' }, cdRead(b))).then(function () { G.toast('Saved'); cdLoad(); }).catch(G.fail); });
    $('#cdNow').addEventListener('click', function () { this.disabled = true; G.fn('hq-caldav', { action: 'sync' }).then(function (r) { G.toast(r.error ? r.error : 'Checked with Apple'); return G.loadEvents(); }).then(cdLoad).catch(G.fail); });
    $('#cdOff').addEventListener('click', function () { if (!confirm('Unlink Apple Calendar? HQ keeps the events it has, and nothing is deleted in Apple.')) return; G.fn('hq-caldav', { action: 'unlink' }).then(function () { G.toast('Unlinked'); CD.found = null; cdLoad(); }).catch(G.fail); });
    return;
  }
  b.innerHTML = '<p class="note" style="margin-bottom:10px">See your Apple Calendar events in HQ, and send HQ blocks to your iPhone. You need an app-specific password from Apple (your normal Apple password never goes in here).</p>' +
    '<ol class="steps"><li>Go to <b>account.apple.com</b> and sign in.</li><li>Tap <b>Sign-In and Security</b>, then <b>App-Specific Passwords</b>.</li><li>Tap <b>+</b>, call it <b>GRN HQ</b>, and copy the password Apple shows (like abcd-efgh-ijkl-mnop).</li><li>Type your Apple ID email and paste the password below.</li></ol>' +
    (st.secure_store ? '' : '<p class="note warnc" style="margin:8px 0">Almost ready: Jack is switching on the secure store for the password. You can check your details now.</p>') +
    '<div class="row2"><label class="fl"><span>Apple ID email</span><input class="in" id="cdE" type="email" autocomplete="username" value="' + esc(CD.email || '') + '"></label><label class="fl"><span>App-specific password</span><input class="in" id="cdP" type="password" autocomplete="off" placeholder="abcd-efgh-ijkl-mnop"></label></div>' +
    (CD.found ? '<p class="note" style="margin:6px 0 8px">Tick the calendars to show in HQ and pick an area for each. HQ makes its own calendar called <b>GRN HQ</b> for blocks you make here, and never changes or deletes your own events.</p>' + cdCals(CD.found, null) : '') +
    '<div class="btns" style="margin-top:10px">' + (CD.found ? '<button class="btn" id="cdLink"' + (st.secure_store ? '' : ' disabled') + '>Link Apple Calendar</button>' : '<button class="btn" id="cdTest">Check my details</button>') + '</div><p class="note badc" id="cdErr" role="alert" style="margin-top:8px"></p>';
  var creds = function () { return { email: $('#cdE').value.trim(), password: $('#cdP').value.replace(/\s/g, '') || CD.pw || '' }; };
  var err = function (e) { var m = e && e.message ? e.message : 'Something went wrong. Try again.'; $('#cdErr').textContent = m; };
  if ($('#cdTest')) $('#cdTest').addEventListener('click', function () { var c = creds(), btn = this; $('#cdErr').textContent = ''; if (!c.email || c.password.replace(/-/g, '').length < 16) return err({ message: 'Type your Apple ID email and the app-specific password (it looks like abcd-efgh-ijkl-mnop).' }); btn.disabled = true; G.fn('hq-caldav', Object.assign({ action: 'test' }, c)).then(function (r) { CD.found = r.calendars; CD.email = c.email; CD.pw = c.password; cdDraw(); }).catch(function (e) { btn.disabled = false; err(e); }); });
  if ($('#cdLink')) $('#cdLink').addEventListener('click', function () { var c = creds(), btn = this; $('#cdErr').textContent = ''; btn.disabled = true; btn.textContent = 'Linking...'; G.fn('hq-caldav', Object.assign({ action: 'link' }, c, cdRead(b))).then(function () { CD.pw = null; G.toast('Linked. Your Apple events are coming in.'); return G.loadEvents(); }).then(cdLoad).catch(function (e) { btn.disabled = false; btn.textContent = 'Link Apple Calendar'; err(e); }); });
}
function cdLoad() { G.fn('hq-caldav', { action: 'status' }).then(function (st) { CD.st = st; cdDraw(); }).catch(function () { var b = $('#cdBox'); if (b) b.innerHTML = '<div class="empty sm">Not loading right now.</div>'; }); }
G.caldavBox = function () { return '<h3 class="cd-h">Link both ways</h3><div id="cdBox"><div class="empty sm">Loading...</div></div>'; };
G.caldavWire = function () { cdLoad(); };
// Each time HQ opens, check Apple (the server allows it at most once a minute), then show anything new.
G.onLoad.push(function () {
  if (!G.on('caldav')) return Promise.resolve();
  G.fn('hq-caldav', { action: 'sync', auto: true }).then(function (r) { if (r && (r.pulled || r.updated || r.removed)) return G.loadEvents().then(G.render); }).catch(function () {});
  return Promise.resolve();
});
var _se = G.settingsExtra, _sw = G.settingsWire;
G.settingsExtra = function () {
  var h = _se ? _se() : '';
  if (G.on('diarycarry') && G.on('diary')) h = '<div class="box" id="setCarry"><div class="box-h"><h2>Next day diary</h2></div>' + carrySwitch() + '<p class="note" style="margin-top:10px">The same switch sits under Today\'s list. The Move button there works either way.</p></div>' + h;
  if (G.on('ical') || G.on('caldav')) h = '<div class="box"><div class="box-h"><h2>Apple Calendar</h2></div>' + (G.on('ical') ? '<div id="icBox"><div class="empty sm">Loading...</div></div>' : '') + (G.on('caldav') && G.caldavBox ? G.caldavBox() : '') + '</div>' + h;
  return h;
};
G.settingsWire = function (pg) { if (_sw) _sw(pg); carrySwitchWire(pg); if (G.on('ical')) icLoad(); if (G.on('caldav') && G.caldavWire) G.caldavWire(pg); };
})();
