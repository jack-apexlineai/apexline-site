/* GRN Personal HQ: Focus sheet (26 Dec 2026, George: "put that as its own separate tab, focus sheet,
   then I can just go through it exactly the same as what I would if I was on the spreadsheet").
   Laid out like his spreadsheet: 90 Day Goals on the left, the Weekly Focus Sheet on the right,
   then the part he fills in the evening before his focus session for his coach.
   - 90 day goals: Personal, Business 1, 2, 3, Learnings & readings. "Start new 90 days" keeps the old set.
   - Each week is its own record (kind 'fs_week', day = that Monday), so every week stays as history.
   - Week number counts from the start of the current 90 days.
   Stored in the records table (owner only). His coach's view-only login sees it read only once
   tools/golive_focus_view.sql is run and the 'focusview' flag is on. Behind the 'focussheet' flag. */
(function () {
'use strict';
var G = window.GRN;
if (!G.on('focussheet')) return;
var esc = G.esc, $ = G.$, $$ = G.$$, R = G.R, saveRec = G.saveRec, short = G.short;

var ROWS = [
  ['personal', 'Personal Goal:', 'Personal Goal:'],
  ['b1', 'Business Goal 1:', 'Business Goal 1:'],
  ['b2', 'Business Goal 2:', 'Business Goal 2:'],
  ['b3', 'Business Goal 3:', 'Business Goal 3:'],
  ['learn', 'Learnings & readings:', 'I will read / listen / watch...']
];
var GRADES = [['Y', 'Y', 'Green, done'], ['A', 'A', 'Amber, part done'], ['N', 'N', 'Red, not done']];
var PREP = [
  ['progress', 'Review your Progress towards Quarterly Business and Personal Goals:'],
  ['ach', 'My brightest ACHIEVEMENTS this week have been:'],
  ['chal', 'My main CHALLENGE in the week just past:'],
  ['focus', 'At the moment my greatest FOCUS when working ON my business is:'],
  ['help', '{coach} can HELP me over the following week by...']
];
var NUMS = [
  ['hours', 'No. of hours worked this week', 'num'], ['mot', 'My Motivation Level (out of 10)', 'ten'],
  ['on', 'No of hours worked ON the business', 'num'], ['lrn', 'My Learning (out of 10)', 'ten'],
  ['bal', 'Work : Life Balance (XX:YY)', 'bal'], ['val', 'Value from Retainer (out of 10)', 'ten']
];
var state = { day: null, grades: null, dirty: false };

function dayNum(d) { var p = d.split('-'); return Date.UTC(+p[0], +p[1] - 1, +p[2]) / 864e5; }
function sets() { return R('fs_goals').slice().sort(function (a, b) { return (b.data.start || '') < (a.data.start || '') ? -1 : (b.data.start || '') > (a.data.start || '') ? 1 : (b.created_at || '') < (a.created_at || '') ? -1 : 1; }); }
function current() { return sets()[0] || null; }
function setFor(mon) { return sets().filter(function (s) { return (s.data.start || '') <= mon; })[0] || null; }
function weekRec(mon) { return R('fs_week').filter(function (r) { return r.day === mon; })[0] || null; }
function weekNo(mon, rec) {
  var s = setFor(mon);
  if (s && s.data.start) return Math.floor((dayNum(mon) - dayNum(s.data.start)) / 7) + 1;
  return rec && rec.data.week ? rec.data.week : 1;
}
function coach() { var s = current(); return (s && s.data.coach) || 'your coach'; }
function coachCap() { var c = coach(); return c.charAt(0).toUpperCase() + c.slice(1); }
function earliest() {
  var d = [G.monday(G.today())];
  R('fs_week').forEach(function (r) { if (r.day) d.push(r.day); });
  sets().forEach(function (s) { if (s.data.start) d.push(s.data.start); });
  return d.sort()[0];
}
function selMon() { return state.day || G.monday(G.today()); }
function leaveOk() { return !state.dirty || G.isViewer() || confirm('You have changes on this week that are not saved. Leave without saving?'); }
function go(mon) { if (!leaveOk()) return; state.day = mon === G.monday(G.today()) ? null : mon; state.grades = null; state.dirty = false; G.render(); window.scrollTo(0, 0); }

/* ---------- 90 day goals ---------- */
function goalsBox(s) {
  var d = (s && s.data) || {}, mon = G.monday(G.today());
  var dayN = s && s.data.start ? Math.min(90, Math.max(1, dayNum(G.today()) - dayNum(s.data.start) + 1)) : 0;
  return '<div class="fs-goals"><div class="fs-gh">90 Day Goals</div>' +
    ROWS.map(function (r) { return '<div class="fs-gr"><div class="fs-gl">' + esc(r[1]) + '</div><div class="fs-gt">' + (d[r[0]] ? esc(d[r[0]]) : '<span class="fs-empty">Not set</span>') + '</div></div>'; }).join('') +
    '<div class="fs-gf">' + (s ? '<span>Started ' + G.dname(s.data.start, { day: 'numeric', month: 'short', year: 'numeric' }) + ' · day ' + dayN + ' of 90</span>' : '<span>Set your 90 day goals to start.</span>') +
    '<span class="fs-gb"><button class="btn ghost sm" id="fsGEdit">' + (s ? 'Change' : 'Set goals') + '</button>' + (s ? '<button class="btn ghost sm" id="fsGNew">Start new 90 days</button>' : '') + '</span></div>' +
    (sets().length > 1 ? '<details class="fs-old"><summary>Earlier 90 days (' + (sets().length - 1) + ')</summary>' + sets().slice(1).map(function (o) { return '<div class="fs-oset"><b>From ' + short(o.data.start) + (o.data.ended ? ' to ' + short(o.data.ended) : '') + '</b>' + ROWS.map(function (r) { return o.data[r[0]] ? '<div><span>' + esc(r[1]) + '</span> ' + esc(o.data[r[0]]) + '</div>' : ''; }).join('') + '</div>'; }).join('') + '</details>' : '') +
    '</div>';
}
function goalsDrawer(fresh) {
  var s = current(), d = fresh ? {} : ((s && s.data) || {}), mon = G.monday(G.today());
  G.openDrawer('<h3>' + (fresh ? 'Start new 90 days' : '90 Day Goals') + '</h3>' +
    (fresh ? '<p class="note" style="margin-bottom:12px">Your current 90 day goals are kept under Earlier 90 days, with every week you filled in. The week count starts again at Week 1.</p>' : '') +
    ROWS.map(function (r) { return '<label class="fl"><span>' + esc(r[1].replace(':', '')) + '</span><textarea class="ta" id="fsg_' + r[0] + '" maxlength="400" style="min-height:58px">' + esc(d[r[0]] || '') + '</textarea></label>'; }).join('') +
    '<div class="row2"><label class="fl"><span>Week 1 starts</span><input class="in" type="date" id="fsgS" value="' + esc((fresh ? mon : d.start) || mon) + '"></label>' +
    '<label class="fl"><span>Your coach\'s first name</span><input class="in" id="fsgC" maxlength="40" placeholder="e.g. your coach" value="' + esc((s && s.data.coach) || '') + '"></label></div>' +
    '<div class="btns"><button class="btn" id="fsgGo">' + (fresh ? 'Start the new 90 days' : 'Save goals') + '</button></div>', function (dr) {
    var f = $('textarea', dr); if (f) f.focus();
    $('#fsgGo', dr).addEventListener('click', function () {
      var nd = {}; ROWS.forEach(function (r) { nd[r[0]] = $('#fsg_' + r[0], dr).value.trim(); });
      var st = $('#fsgS', dr).value || mon; nd.start = G.monday(st); nd.coach = $('#fsgC', dr).value.trim().slice(0, 40);
      if (!ROWS.some(function (r) { return nd[r[0]]; })) return G.toast('Type at least one goal');
      var btn = this; btn.disabled = true;
      var p = fresh && s ? saveRec('fs_goals', Object.assign({}, s.data, { ended: G.today() }), { id: s.id }).then(function () { return saveRec('fs_goals', nd); })
        : saveRec('fs_goals', fresh ? nd : Object.assign({}, d, nd), { id: fresh ? null : s && s.id });
      p.then(function () { G.closeDrawer(); G.toast(fresh ? 'New 90 days started' : 'Goals saved'); state.day = null; state.grades = null; G.render(); }).catch(function (e) { btn.disabled = false; G.fail(e); });
    });
  });
}

/* ---------- the weekly sheet ---------- */
function gradeCls(g) { return g === 'Y' ? 'g' : g === 'A' ? 'a' : g === 'N' ? 'r' : ''; }
function weekBox(mon, rec, n) {
  var d = (rec && rec.data) || {}, rows = d.rows || {}, gr = state.grades || {}, prev = R('fs_week').filter(function (r) { return r.day < mon; }).sort(function (a, b) { return a.day < b.day ? 1 : -1; })[0];
  var empty = !rec && !ROWS.some(function (r) { return (rows[r[0]] || {}).a; });
  return '<div class="fs-week"><div class="fs-wh"><span>WEEKLY FOCUS SHEET</span><span class="fs-wn">WEEK <b>' + n + '</b></span></div>' +
    '<div class="fs-learn"><label for="fsL">No1 learning from today\'s session:</label><textarea class="ta" id="fsL" maxlength="500">' + esc(d.learning || '') + '</textarea></div>' +
    '<div class="fs-band">Section immediately below to be completed straight after the focus session + no 1 learning above. Grade your success with R / A / G (red, amber, green)</div>' +
    (empty && prev && !G.isViewer() ? '<div class="fs-copy"><button class="btn ghost sm" id="fsCopyPrev">Copy last week\'s actions</button></div>' : '') +
    '<div class="fs-tbl"><div class="fs-th"><span></span><span>Goal &amp; Agreed Actions:</span><span>Time Req\'d</span><span>When do:</span><span>Achieved? Y / N</span><span>Comments</span></div>' +
    ROWS.map(function (r) {
      var x = rows[r[0]] || {}, g = gr[r[0]] !== undefined ? gr[r[0]] : (x.g || '');
      return '<div class="fs-tr" data-fsrow="' + r[0] + '"><div class="fs-tl">' + esc(r[2]) + '</div>' +
        '<label class="fs-c"><span class="fs-ml">Goal &amp; Agreed Actions</span><textarea class="ta" id="fsA_' + r[0] + '" maxlength="600">' + esc(x.a || '') + '</textarea></label>' +
        '<label class="fs-c"><span class="fs-ml">Time Req\'d</span><input class="in" id="fsT_' + r[0] + '" maxlength="40" value="' + esc(x.t || '') + '"></label>' +
        '<label class="fs-c"><span class="fs-ml">When do</span><input class="in" id="fsW_' + r[0] + '" maxlength="60" value="' + esc(x.w || '') + '"></label>' +
        '<div class="fs-c fs-ach ' + gradeCls(g) + '"><span class="fs-ml">Achieved?</span><div class="fs-gbtns" role="group" aria-label="Achieved">' + GRADES.map(function (o) { return '<button type="button" class="fs-g fs-b' + gradeCls(o[0]) + (g === o[0] ? ' on' : '') + '" data-fsg="' + r[0] + ':' + o[0] + '" title="' + o[2] + '" aria-pressed="' + (g === o[0]) + '">' + o[1] + '</button>'; }).join('') + '</div></div>' +
        '<label class="fs-c"><span class="fs-ml">Comments</span><textarea class="ta" id="fsC_' + r[0] + '" maxlength="600">' + esc(x.c || '') + '</textarea></label></div>';
    }).join('') + '</div></div>';
}
function prepBox(rec) {
  var p = (rec && rec.data && rec.data.prep) || {};
  return '<div class="fs-prep"><div class="fs-band">Section immediately below to be completed &amp; sent to ' + esc(coachCap()) + ' the evening prior to your focus session</div>' +
    PREP.map(function (q) { return '<div class="fs-q"><label class="fs-qh" for="fsP_' + q[0] + '">' + esc(q[1].replace('{coach}', coachCap())) + '</label><textarea class="ta" id="fsP_' + q[0] + '" maxlength="1500">' + esc(p[q[0]] || '') + '</textarea></div>'; }).join('') +
    '<div class="fs-nums">' + NUMS.map(function (q) { return '<label class="fs-n"><span>' + esc(q[1]) + '</span><input class="in" id="fsN_' + q[0] + '" ' + (q[2] === 'bal' ? 'maxlength="7" placeholder="60:40"' : 'inputmode="decimal" maxlength="5"') + ' value="' + esc(p[q[0]] === undefined || p[q[0]] === null ? '' : String(p[q[0]])) + '"></label>'; }).join('') + '</div>' +
    '<div class="fs-q"><label class="fs-qh" for="fsP_biz">Business is.....</label><textarea class="ta" id="fsP_biz" maxlength="1500">' + esc(p.biz || '') + '</textarea></div></div>';
}
function pastList(mon) {
  var ws = R('fs_week').filter(function (r) { return r.day; }).sort(function (a, b) { return a.day < b.day ? 1 : -1; });
  if (!ws.length) return '';
  return '<div class="box"><div class="box-h"><h2>Every week <span>' + ws.length + '</span></h2></div><ul class="lines fs-past">' + ws.map(function (r) {
    var rows = r.data.rows || {};
    return '<li class="clk' + (r.day === mon ? ' on' : '') + '" data-fsday="' + r.day + '"><span class="grow"><b>Week ' + weekNo(r.day, r) + '</b> <span class="asof">w/c ' + short(r.day) + '</span></span><span class="fs-dots">' + ROWS.map(function (x) { var g = (rows[x[0]] || {}).g; return '<i class="fs-dot ' + gradeCls(g) + '" title="' + esc(x[1]) + ' ' + (g || 'not graded') + '"></i>'; }).join('') + '</span></li>';
  }).join('') + '</ul></div>';
}

/* ---------- read, check and save ---------- */
function readForm(pg, rec) {
  var rows = {}, gr = state.grades || {}, old = (rec && rec.data && rec.data.rows) || {};
  ROWS.forEach(function (r) {
    var o = old[r[0]] || {};
    rows[r[0]] = { a: $('#fsA_' + r[0], pg).value.trim(), t: $('#fsT_' + r[0], pg).value.trim(), w: $('#fsW_' + r[0], pg).value.trim(), g: gr[r[0]] !== undefined ? gr[r[0]] : (o.g || ''), c: $('#fsC_' + r[0], pg).value.trim() };
  });
  var prep = {}, bad = null;
  PREP.forEach(function (q) { prep[q[0]] = $('#fsP_' + q[0], pg).value.trim(); });
  prep.biz = $('#fsP_biz', pg).value.trim();
  NUMS.forEach(function (q) {
    var v = $('#fsN_' + q[0], pg).value.trim();
    if (!v) { prep[q[0]] = null; return; }
    if (q[2] === 'bal') { if (!/^\d{1,3}\s*:\s*\d{1,3}$/.test(v)) bad = bad || 'Work : Life Balance should look like 60:40'; prep[q[0]] = v.replace(/\s/g, ''); return; }
    var n = G.num(v);
    if (n === null || isNaN(n) || n < 0) { bad = bad || q[1] + ' should be a number'; return; }
    if (q[2] === 'ten' && n > 10) { bad = bad || q[1] + ' is out of 10'; return; }
    if (q[2] === 'num' && n > 168) { bad = bad || q[1] + ': a week has 168 hours'; return; }
    prep[q[0]] = n;
  });
  return { bad: bad, data: { learning: $('#fsL', pg).value.trim(), rows: rows, prep: prep } };
}
function copyText(rec, mon, n) {
  var d = (rec && rec.data) || {}, p = d.prep || {}, rows = d.rows || {}, out = ['Focus sheet, Week ' + n + ' (w/c ' + G.dname(mon, { day: 'numeric', month: 'short', year: 'numeric' }) + ')', ''];
  PREP.forEach(function (q) { out.push(q[1].replace('{coach}', coachCap())); out.push(p[q[0]] || '-'); out.push(''); });
  NUMS.forEach(function (q) { out.push(q[1] + ': ' + (p[q[0]] === null || p[q[0]] === undefined || p[q[0]] === '' ? '-' : p[q[0]])); });
  out.push(''); out.push('Business is.....'); out.push(p.biz || '-'); out.push('');
  out.push('This week\'s actions:');
  ROWS.forEach(function (r) { var x = rows[r[0]] || {}; if (x.a) out.push(r[2] + ' ' + x.a + (x.g ? ' [' + x.g + ']' : '')); });
  return out.join('\n');
}
function copy(txt) {
  if (navigator.clipboard && navigator.clipboard.writeText) return navigator.clipboard.writeText(txt);
  return new Promise(function (res, rej) { var t = document.createElement('textarea'); t.value = txt; document.body.appendChild(t); t.select(); try { document.execCommand('copy') ? res() : rej(new Error('copy')); } catch (e) { rej(e); } t.remove(); });
}

function pFocusSheet(pg) {
  var mon = selMon(), thisMon = G.monday(G.today()), rec = weekRec(mon), n = weekNo(mon, rec), s = current();
  if (!state.grades) state.grades = {};
  G.head(G.isViewer() ? 'George\'s 90 day goals and weekly focus' : 'Your 90 day goals and weekly focus', 'Focus sheet');
  var canBack = mon > earliest(), canNext = mon < thisMon;
  pg.innerHTML = '<div class="fs-nav"><button class="btn ghost sm fs-arw" data-fsw="prev"' + (canBack ? '' : ' disabled') + ' aria-label="Week before">&#8249;</button>' +
    '<div class="fs-nt"><b>Week ' + n + '</b><span>w/c ' + G.dname(mon, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' }) + (mon === thisMon ? ' · this week' : '') + '</span></div>' +
    '<button class="btn ghost sm fs-arw" data-fsw="next"' + (canNext ? '' : ' disabled') + ' aria-label="Week after">&#8250;</button>' +
    (mon !== thisMon ? '<button class="linkb" data-fsw="now">Back to this week</button>' : '') +
    (rec ? '<span class="asof fs-saved">Saved ' + G.dname(rec.updated_at ? rec.updated_at.slice(0, 10) : mon, { day: 'numeric', month: 'short' }) + '</span>' : '') + '</div>' +
    '<div class="fs-wrap"><div class="fs-left">' + goalsBox(setFor(mon) || s) + pastList(mon) + '</div>' +
    '<div class="fs-right">' + weekBox(mon, rec, n) + prepBox(rec) +
    '<div class="fs-save"><button class="btn" id="fsSave">Save Week ' + n + '</button><button class="btn ghost" id="fsCopy">Copy for ' + esc(coachCap()) + '</button></div></div></div>';

  $$('[data-fsw]', pg).forEach(function (b) { b.addEventListener('click', function () { var w = b.dataset.fsw; go(w === 'now' ? thisMon : G.addDays(mon, w === 'prev' ? -7 : 7)); }); });
  $$('[data-fsday]', pg).forEach(function (el) { el.addEventListener('click', function () { go(el.dataset.fsday); }); });
  if (G.isViewer()) return;
  var ge = $('#fsGEdit', pg), gn = $('#fsGNew', pg);
  if (ge) ge.addEventListener('click', function () { goalsDrawer(false); });
  if (gn) gn.addEventListener('click', function () { goalsDrawer(true); });
  $$('input, textarea', $('.fs-right', pg)).forEach(function (el) { el.addEventListener('input', function () { state.dirty = true; }); });
  $$('[data-fsg]', pg).forEach(function (b) {
    b.addEventListener('click', function () {
      var p = b.dataset.fsg.split(':'), k = p[0], v = p[1], cell = b.closest('.fs-ach'), cur = (state.grades[k] !== undefined ? state.grades[k] : (((rec && rec.data.rows) || {})[k] || {}).g || '');
      state.grades[k] = cur === v ? '' : v; state.dirty = true;
      cell.className = 'fs-c fs-ach ' + gradeCls(state.grades[k]);
      $$('[data-fsg^="' + k + ':"]', cell).forEach(function (o) { var on = o.dataset.fsg === k + ':' + state.grades[k]; o.classList.toggle('on', on); o.setAttribute('aria-pressed', on); });
    });
  });
  var cp = $('#fsCopyPrev', pg);
  if (cp) cp.addEventListener('click', function () {
    var prev = R('fs_week').filter(function (r) { return r.day < mon; }).sort(function (a, b) { return a.day < b.day ? 1 : -1; })[0], pr = (prev && prev.data.rows) || {};
    ROWS.forEach(function (r) { var x = pr[r[0]] || {}; $('#fsA_' + r[0], pg).value = x.a || ''; $('#fsT_' + r[0], pg).value = x.t || ''; $('#fsW_' + r[0], pg).value = x.w || ''; });
    state.dirty = true; cp.parentNode.remove(); G.toast('Last week\'s actions copied in. Grades and comments start empty.');
  });
  $('#fsSave', pg).addEventListener('click', function () {
    var f = readForm(pg, rec); if (f.bad) return G.toast(f.bad);
    var st = setFor(mon), btn = this; f.data.week = n; f.data.set = st ? st.id : null;
    // 31 Dec (Stats, 'the times that's been updated'): count each save of the week.
    f.data.saves = (rec ? (+rec.data.saves || 1) : 0) + 1;
    btn.disabled = true;
    saveRec('fs_week', f.data, { id: rec && rec.id, day: mon }).then(function () { state.grades = null; state.dirty = false; G.toast('Week ' + n + ' saved'); G.render(); }).catch(function (e) { btn.disabled = false; G.fail(e); });
  });
  $('#fsCopy', pg).addEventListener('click', function () {
    var f = readForm(pg, rec); if (f.bad) return G.toast(f.bad);
    copy(copyText({ data: f.data }, mon, n)).then(function () { G.toast('Copied. Paste it into your message to ' + coachCap() + '.'); }, function () { G.toast('Could not copy on this phone'); });
  });
}
// Leaving the page with changes not saved: ask first.
window.addEventListener('beforeunload', function (e) { if (state.dirty && !G.isViewer() && G.route() === 'focussheet') { e.preventDefault(); e.returnValue = ''; } });
window.addEventListener('hashchange', function () { if (G.route() !== 'focussheet') { state.dirty = false; state.grades = null; } });

G.page('focussheet', 'Focus sheet', '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 9h18M9 9v11M13 13h5M13 16h4"/>', pFocusSheet, 'Work');
G.focusSheet = { rows: ROWS, weekNo: weekNo };
})();
