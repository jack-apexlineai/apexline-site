/* GRN Personal HQ, part 5 (20 Dec 2026, George's asks of 19 and 20 Dec):
   the sober counter on Today, Google Drive buttons for his Default diary and Focus sheet,
   social media numbers he types in himself (no app connections), and the Stats page.
   Everything saves to the records table he already has. Nothing here shows money. */
(function () {
'use strict';
var G = window.GRN, esc = G.esc, $ = G.$, $$ = G.$$, R = G.R, byId = G.byId, saveRec = G.saveRec, delRec = G.delRec, editRec = G.editRec, kpi = G.kpi, short = G.short, num = G.num;
// The demo is shown to other people: the sober counter stays out of it unless the page is in George's exact view (?phase=1).
var DEMO = !!window.__grnRealFetch, SOBER_OK = !DEMO || /[?&]phase=1/.test(location.search);
function soberOn() { return G.on('sober') && SOBER_OK; }
function plural(n, w) { return n + ' ' + w + (n === 1 ? '' : 's'); }

/* ================= SOBER COUNTER ================= */
// "You've been sober for: 3 Months 11 Days or 102 days. One Day At A Time." George picks the start date.
function addMonths(d, n) {
  var y = +d.slice(0, 4), m = +d.slice(5, 7) - 1 + n, day = +d.slice(8, 10);
  var yy = y + Math.floor(m / 12), mm = ((m % 12) + 12) % 12, last = new Date(Date.UTC(yy, mm + 1, 0)).getUTCDate();
  return yy + '-' + String(mm + 1).padStart(2, '0') + '-' + String(Math.min(day, last)).padStart(2, '0');
}
function soberSpan(start, t) {
  var total = G.diffDays(start, t), m = 0;
  while (m < 1200 && addMonths(start, m + 1) <= t) m++;
  return { total: total, months: m, days: G.diffDays(addMonths(start, m), t) };
}
G.soberSpan = soberSpan;
function soberPref() { var p = G.pref('sober'); return p && typeof p === 'object' ? p : null; }
var showNow = false; // private: shown only after a tap, and hidden again on the next visit
function soberHtml() {
  var p = soberPref(), t = G.today();
  if (p && p.off) return '';
  if (!p || !p.start) return '<div class="sob sob-set" data-sob><div class="sob-in"><small>Sober counter</small><p>Set your start date and it counts every day for you. One Day At A Time.</p><div class="btns"><button class="btn sm" data-sobedit>Set my start date</button><button class="btn ghost sm" data-soboff>Not now</button></div></div></div>';
  var s = soberSpan(p.start, t);
  if (p.private && !showNow) return '<div class="sob sob-priv" data-sob><div class="sob-in"><b class="sob-odt">"One Day At A Time"</b><button class="btn ghost sm" data-sobshow aria-label="Show my sober counter">Show</button></div></div>';
  var big = s.months ? plural(s.months, 'Month') + ' ' + plural(s.days, 'Day') : plural(s.total, 'Day');
  return '<div class="sob" data-sob><div class="sob-in"><small class="sob-lead">You\'ve been sober for:</small><b class="sob-big">' + big + '</b>' + (s.months ? '<b class="sob-or">or ' + plural(s.total, 'day') + '</b>' : '') + '<i class="sob-odt">"One Day At A Time"</i>' +
    '<div class="sob-foot"><span>since ' + G.dname(p.start, { day: 'numeric', month: 'short', year: 'numeric' }) + '</span><span>' + (p.private ? '<button class="linkb" data-sobhide>Hide</button> · ' : '') + '<button class="linkb" data-sobedit>Edit</button></span></div></div></div>';
}
function soberDrawer() {
  var p = soberPref() || {}, t = G.today();
  G.openDrawer('<h3>Sober counter</h3><label class="fl"><span>Sober since</span><input class="in" type="date" id="sbD" max="' + t + '" value="' + esc(p.start || '') + '"></label>' +
    '<label class="chip" style="width:max-content;margin-bottom:8px"><input type="checkbox" id="sbP"' + (p.private ? ' checked' : '') + '> Keep it private</label><p class="note" style="margin-bottom:14px">Private: Today shows only "One Day At A Time" until you tap Show. Handy when someone is looking at your screen.</p>' +
    '<div class="btns"><button class="btn" id="sbS">Save</button>' + (p.start ? '<button class="btn bad" id="sbX">Take it off Today</button>' : '') + '</div>', function (dr) {
    $('#sbS', dr).addEventListener('click', function () {
      var d = $('#sbD', dr).value, btn = this;
      if (!/^\d{4}-\d{2}-\d{2}$/.test(d)) return G.toast('Pick the date you went sober');
      if (d > t) return G.toast('That date is in the future');
      btn.disabled = true;
      G.setPref('sober', { start: d, private: $('#sbP', dr).checked }).then(function () { G.closeDrawer(); G.toast('Saved. One Day At A Time.'); G.render(); }).catch(function (e) { btn.disabled = false; G.fail(e); });
    });
    if ($('#sbX', dr)) $('#sbX', dr).addEventListener('click', function () { if (!confirm('Take the sober counter off Today? Your start date is kept, so you can put it back in Settings.')) return; G.setPref('sober', Object.assign({}, soberPref(), { off: true })).then(function () { G.closeDrawer(); G.render(); }).catch(G.fail); });
  });
}
function soberWire(root) {
  $$('[data-sobedit]', root).forEach(function (b) { b.addEventListener('click', soberDrawer); });
  $$('[data-soboff]', root).forEach(function (b) { b.addEventListener('click', function () { G.setPref('sober', { off: true }).then(function () { G.toast('Off. Switch it on any time in Settings.'); G.render(); }).catch(G.fail); }); });
  $$('[data-sobshow]', root).forEach(function (b) { b.addEventListener('click', function () { showNow = true; G.render(); }); });
  $$('[data-sobhide]', root).forEach(function (b) { b.addEventListener('click', function () { showNow = false; G.render(); }); });
}
G.tops.push({ html: function () { return soberOn() ? soberHtml() : ''; }, wire: function (pg) { if (soberOn()) soberWire(pg); } });
// 2 Jan (George, pk 58449): the quote of the day right at the top, just under One Day At A Time.
G.tops.push({ html: function () { var q = G.quoteOfDay ? G.quoteOfDay() : null; return q ? '<div class="box top-quote"><div class="quote">' + esc(q[0]) + '<small>' + esc(q[1]) + '</small></div></div>' : ''; } });
window.addEventListener('hashchange', function () { if (!/^#?(today)?$/.test(location.hash)) showNow = false; });

/* ================= GOOGLE DRIVE BUTTONS: Default diary, Focus sheet, Cash flow forecast ================= */
// 23 Dec: Cash flow forecast added (his coach wants the focus sheet and cash flow forecast on George's own Drive).
var LINKS = [['diary', 'Default diary'], ['focus', 'Focus sheet'], ['cashflow', 'Cash flow forecast']];
// 26 Dec: George runs his focus sheet inside the HQ now (the Focus sheet tab), so its Drive link shows only while that tab is off.
// 2 Jan (George, pk 58449): Default diary (his Next day diary does that job) and Cash flow forecast are not coming through for now,
// so their buttons are gone everywhere. Any link he saved stays in pref drive_links: take a key out of OFF_LINKS to bring its button back.
var OFF_LINKS = G.driveOff = ['diary', 'cashflow'];
function shown() { return LINKS.filter(function (x) { return OFF_LINKS.indexOf(x[0]) < 0 && (x[0] !== 'focus' || !G.on('focussheet')); }); }
function links() { return G.pref('drive_links') || {}; }
function okUrl(v) { try { var u = new URL(v); return u.protocol === 'https:' ? u.href : null; } catch (e) { return null; } }
G.driveBtn = function (k, cls) {
  if (OFF_LINKS.indexOf(k) >= 0) return '';
  var l = LINKS.filter(function (x) { return x[0] === k; })[0], u = links()[k];
  return u ? '<a class="btn ' + (cls || 'ghost') + ' sm drv" data-drv="' + k + '" href="' + esc(u) + '" target="_blank" rel="noopener">' + esc(l[1]) + ' <span aria-hidden="true">↗</span></a>'
    : '<button class="btn ghost sm drv drv-none" data-drvset="' + k + '">' + esc(l[1]) + ': add link</button>';
};
function linkDrawer(only) {
  var cur = links();
  G.openDrawer('<h3>Google Drive links</h3><p class="note" style="margin-bottom:12px">Open the file in Google Drive, tap Share, then Copy link, and paste it here.</p>' +
    shown().filter(function (x) { return !only || x[0] === only; }).map(function (x) { return '<label class="fl"><span>' + x[1] + '</span><input class="in" type="url" inputmode="url" id="dl_' + x[0] + '" placeholder="https://docs.google.com/..." value="' + esc(cur[x[0]] || '') + '"></label>'; }).join('') +
    '<div class="btns"><button class="btn" id="dlS">Save</button></div>', function (dr) {
    var first = $('input', dr); if (first) first.focus();
    $('#dlS', dr).addEventListener('click', function () {
      var nx = Object.assign({}, links()), bad = null;
      $$('input[id^="dl_"]', dr).forEach(function (inp) { var k = inp.id.slice(3), v = inp.value.trim(); if (!v) { delete nx[k]; return; } var u = okUrl(v); if (!u) bad = bad || LINKS.filter(function (x) { return x[0] === k; })[0][1]; else nx[k] = u; });
      if (bad) return G.toast('That ' + bad + ' link does not look right. It should start with https://');
      G.setPref('drive_links', nx).then(function () { G.closeDrawer(); G.toast('Saved'); G.render(); }).catch(G.fail);
    });
  });
}
document.addEventListener('click', function (e) { var b = e.target.closest('[data-drvset]'); if (b) linkDrawer(b.dataset.drvset); });
G.tops.push({ need: 'links', html: function () { return !shown().length ? '' : '<div class="drv-row" aria-label="Google Drive">' + shown().map(function (x) { return G.driveBtn(x[0]); }).join('') + '</div>'; } });

/* ================= SETTINGS CARDS ================= */
var _se = G.settingsExtra, _sw = G.settingsWire;
G.settingsExtra = function () {
  var h = '';
  if (G.on('links') && shown().length) { var l = links(); h += '<div class="box" id="setLinks"><div class="box-h"><h2>Google Drive links</h2><div class="r"><button class="btn ghost sm" id="dlEdit">' + (shown().some(function (x) { return l[x[0]]; }) ? 'Change' : 'Add links') + '</button></div></div><ul class="lines">' + shown().map(function (x) { return '<li><span class="grow">' + x[1] + '</span>' + (l[x[0]] ? '<a class="linkb" href="' + esc(l[x[0]]) + '" target="_blank" rel="noopener">Open ↗</a>' : '<span class="asof">Not added</span>') + '</li>'; }).join('') + '</ul><p class="note" style="margin-top:8px">These show as buttons at the top of Today.</p></div>'; }
  if (soberOn()) { var p = soberPref() || {}, s = p.start ? soberSpan(p.start, G.today()) : null; h += '<div class="box" id="setSober"><div class="box-h"><h2>Sober counter</h2><div class="r"><button class="btn ghost sm" id="sbEdit">' + (p.start ? 'Edit' : 'Set it up') + '</button></div></div>' + (p.start ? '<ul class="lines"><li><span class="grow">Sober since</span><b>' + G.dname(p.start, { day: 'numeric', month: 'short', year: 'numeric' }) + '</b></li><li><span class="grow">On Today</span><span>' + (p.off ? '<button class="linkb" id="sbOn">Put it back</button>' : p.private ? 'Private, tap to show' : 'Showing') + '</span></li></ul>' : '<p class="note">Not set yet.</p>') + '</div>'; }
  return h + (_se ? _se() : '');
};
G.settingsWire = function (pg) {
  if (_sw) _sw(pg);
  if ($('#dlEdit', pg)) $('#dlEdit', pg).addEventListener('click', function () { linkDrawer(null); });
  if ($('#sbEdit', pg)) $('#sbEdit', pg).addEventListener('click', soberDrawer);
  if ($('#sbOn', pg)) $('#sbOn', pg).addEventListener('click', function () { var p = Object.assign({}, soberPref()); delete p.off; G.setPref('sober', p).then(function () { G.toast('Back on Today'); G.render(); }).catch(G.fail); });
};

/* ================= SOCIAL MEDIA NUMBERS (typed in by George) ================= */
var PLAT = ['Instagram', 'Facebook', 'TikTok', 'YouTube', 'LinkedIn', 'X', 'Other'];
var PCOL = { Instagram: '#E07AB0', Facebook: '#5B8DEF', TikTok: '#2BB3A3', YouTube: '#E5484D', LinkedIn: '#6C9FE0', X: '#C9C9C9', Other: '#E2B34A' };
var sState = { metric: 'followers' };
function stats() { return R('social_stat').filter(function (r) { return r.day && r.data && r.data.p; }).sort(function (a, b) { return a.day < b.day ? -1 : a.day > b.day ? 1 : (a.created_at < b.created_at ? -1 : 1); }); }
function byPlat() { var o = {}; stats().forEach(function (r) { (o[r.data.p] = o[r.data.p] || []).push(r); }); return o; }
function latest(list, k) { for (var i = list.length - 1; i >= 0; i--) if (list[i].data[k] != null) return { r: list[i], i: i }; return null; }
function prevOf(list, i, k) { for (var j = i - 1; j >= 0; j--) if (list[j].data[k] != null) return list[j]; return null; }
function socialTotals() {
  var bp = byPlat(), f = 0, v = 0, df = 0, any = false, seen = false;
  Object.keys(bp).forEach(function (p) { var lf = latest(bp[p], 'followers'), lv = latest(bp[p], 'views'); if (lf) { any = true; f += +lf.r.data.followers; var pr = prevOf(bp[p], lf.i, 'followers'); if (pr) { seen = true; df += lf.r.data.followers - pr.data.followers; } } if (lv) { any = true; v += +lv.r.data.views; } });
  return { any: any, followers: f, views: v, change: seen ? df : null, platforms: Object.keys(bp).length };
}
G.socialTotals = socialTotals;
function fmtN(n) { n = +n || 0; return n >= 1e6 ? (Math.round(n / 1e5) / 10) + 'm' : n >= 1e4 ? (Math.round(n / 100) / 10) + 'k' : n.toLocaleString('en-GB'); }
function addDrawer() {
  var bp = byPlat(), used = PLAT.filter(function (p) { return bp[p]; }), rest = PLAT.filter(function (p) { return !bp[p]; }), t = G.today();
  var row = function (p) { return '<div class="soc-row"><b style="--c:' + PCOL[p] + '">' + p + '</b><input class="in" inputmode="numeric" id="sf_' + p + '" placeholder="Followers" aria-label="' + p + ' followers"><input class="in" inputmode="numeric" id="sv_' + p + '" placeholder="Views" aria-label="' + p + ' views"></div>'; };
  G.openDrawer('<h3>Add today\'s numbers</h3><label class="fl"><span>Date</span><input class="in" type="date" id="sDay" max="' + t + '" value="' + t + '"></label><p class="note" style="margin-bottom:10px">Type in what each app shows you. Leave a box empty if you do not have it. Views: use the same number each time, for example the last 30 days.</p>' +
    (used.length ? used.map(row).join('') + (rest.length ? '<details class="soc-more"><summary>Other platforms</summary>' + rest.map(row).join('') + '</details>' : '') : PLAT.map(row).join('')) +
    '<div class="btns" style="margin-top:12px"><button class="btn" id="sGo">Save</button></div>', function (dr) {
    var f0 = $('input[id^="sf_"]', dr); if (f0) f0.focus();
    $('#sGo', dr).addEventListener('click', function () {
      var day = $('#sDay', dr).value, btn = this, rows = [], bad = null;
      if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) return G.toast('Pick a date');
      if (day > G.today()) return G.toast('That date is in the future');
      PLAT.forEach(function (p) { var fv = $('#sf_' + p, dr), vv = $('#sv_' + p, dr); if (!fv) return; var f = num(fv.value.replace(/,/g, '')), v = num(vv.value.replace(/,/g, '')); if ((f !== null && (isNaN(f) || f < 0)) || (v !== null && (isNaN(v) || v < 0))) bad = p; else if (f !== null || v !== null) rows.push({ p: p, followers: f === null ? null : Math.round(f), views: v === null ? null : Math.round(v) }); });
      if (bad) return G.toast('Check the ' + bad + ' numbers');
      if (!rows.length) return G.toast('Type at least one number');
      btn.disabled = true;
      // One entry per platform per day: a second save on the same day updates it.
      Promise.all(rows.map(function (x) { var ex = R('social_stat').filter(function (r) { return r.day === day && r.data.p === x.p; })[0], d = Object.assign({}, ex ? ex.data : {}, { p: x.p }); if (x.followers !== null) d.followers = x.followers; if (x.views !== null) d.views = x.views; return saveRec('social_stat', d, { id: ex && ex.id, day: day }); }))
        .then(function () { G.closeDrawer(); G.toast('Saved ' + rows.length + ' platform' + (rows.length === 1 ? '' : 's')); G.render(); }).catch(function (e) { btn.disabled = false; G.fail(e); });
    });
  });
}
var editSpec = [{ k: 'day', l: 'Date', t: 'date', req: true, half: 1 }, { k: 'p', l: 'Platform', t: 'select', o: PLAT, half: 1 }, { k: 'followers', l: 'Followers', t: 'number', min: 0, maxv: 1e10, half: 1 }, { k: 'views', l: 'Views', t: 'number', min: 0, maxv: 1e12, half: 1 }];
function editOne(r) { editRec('social_stat', 'entry', editSpec, Object.assign({}, r, { data: Object.assign({ day: r.day }, r.data) }), { day: function (d) { return d.day; }, check: function (d) { return d.day > G.today() ? 'That date is in the future' : d.followers == null && d.views == null ? 'Type at least one number' : null; } }); }
function pSocial(pg) {
  G.head('Followers and views, typed in by you', 'Social media');
  var bp = byPlat(), ps = PLAT.filter(function (p) { return bp[p]; }), tot = socialTotals(), m = sState.metric, all = stats();
  pg.innerHTML = '<div class="btns" style="margin-bottom:14px"><button class="btn" id="sAdd">+ Add today\'s numbers</button><span class="note">You type these in from each app. Nothing is pulled from the apps themselves.</span></div>' +
    '<div class="kpis k3">' + kpi('Followers', tot.any ? fmtN(tot.followers) : '·', tot.change == null ? 'all platforms, latest' : (tot.change >= 0 ? '+' : '') + fmtN(tot.change) + ' since the last numbers', 0) + kpi('Views', tot.any ? fmtN(tot.views) : '·', 'all platforms, latest numbers') + kpi('Platforms', ps.length, ps.length ? ps.join(', ') : 'none yet') + '</div>' +
    (ps.length ? '<div class="seg" style="margin:4px 0 14px" id="sMet"><button data-met="followers" class="' + (m === 'followers' ? 'on' : '') + '">Followers</button><button data-met="views" class="' + (m === 'views' ? 'on' : '') + '">Views</button></div><div class="grid2">' + ps.map(function (p) {
      var pts = bp[p].filter(function (r) { return r.data[m] != null; }).map(function (r) { return { x: r.day, y: +r.data[m] }; }), lt = latest(bp[p], m), pr = lt ? prevOf(bp[p], lt.i, m) : null, ch = lt && pr ? lt.r.data[m] - pr.data[m] : null;
      return '<div class="box soc-box" style="--c:' + PCOL[p] + '" data-plat="' + p + '"><div class="box-h"><h2>' + p + ' <span>' + (m === 'followers' ? 'followers' : 'views') + '</span></h2><div class="r"><b class="num">' + (lt ? fmtN(lt.r.data[m]) : '·') + '</b>' + (ch != null ? '<span class="chip ' + (ch >= 0 ? 'real' : 'badc') + '">' + (ch >= 0 ? '+' : '') + fmtN(ch) + '</span>' : '') + '</div></div>' + G.lineChart(pts, { emptyMsg: 'The graph appears after two or more dates.' }) + '</div>';
    }).join('') + '</div>' : '<div class="box"><div class="empty">No numbers yet. Tap Add today\'s numbers and type in your followers and views from each app. Add them again every week or month and the trend lines draw themselves.</div></div>') +
    (all.length ? '<div class="box" style="margin-top:16px"><div class="box-h"><h2>Every entry <span>' + all.length + '</span></h2></div><ul class="lines">' + all.slice().reverse().slice(0, 60).map(function (r) { return '<li class="clk" data-ss="' + r.id + '"><span class="grow"><b>' + esc(r.data.p) + '</b> <span class="asof">' + G.dname(r.day, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' }) + '</span></span><span class="num">' + [r.data.followers != null ? fmtN(r.data.followers) + ' followers' : '', r.data.views != null ? fmtN(r.data.views) + ' views' : ''].filter(Boolean).join(' · ') + '</span></li>'; }).join('') + '</ul></div>' : '');
  $('#sAdd').addEventListener('click', addDrawer);
  $$('[data-met]', pg).forEach(function (b) { b.addEventListener('click', function () { sState.metric = b.dataset.met; G.render(); }); });
  $$('[data-ss]', pg).forEach(function (el) { el.addEventListener('click', function () { editOne(byId(el.dataset.ss)); }); });
}
G.page('social', 'Social media', '<circle cx="6" cy="12" r="2.5"/><circle cx="18" cy="6" r="2.5"/><circle cx="18" cy="18" r="2.5"/><path d="M8.2 11l7.6-4M8.2 13l7.6 4"/>', pSocial, 'Work');

/* ================= STATS (20 Dec; overview 29 Dec; 31 Dec, George: "turn it up a notch ... an overview of everything that's
   on the system, like graph format ... just a bit more being pulled from the system") =================
   Every number comes from what the HQ already holds. Nothing is estimated: a section with no history says so. */
function stMonths(t, n) { var y = +t.slice(0, 4), m = +t.slice(5, 7) - 1, out = []; for (var i = n - 1; i >= 0; i--) { var d = new Date(Date.UTC(y, m - i, 1)); out.push(d.toISOString().slice(0, 7)); } return out; }
function stMonthEnd(m) { var d = new Date(Date.UTC(+m.slice(0, 4), +m.slice(5, 7), 0)); return d.toISOString().slice(0, 10); }
function stMs(m) { return G.dname(m + '-01', { month: 'short' }); }
function stMl(m) { return G.dname(m + '-01', { month: 'short', year: 'numeric' }); }
// Small column chart: [{ s: short label, l: long label, v: number, x: shown text (optional) }]
function stBars(rows, label, o) {
  o = o || {}; var mx = Math.max.apply(null, rows.map(function (r) { return r.v; }).concat([o.max || 1]));
  return '<div class="vbars' + (o.sm ? ' sm' : '') + '" style="--n:' + rows.length + '" role="img" aria-label="' + esc(label + ', ' + rows.map(function (r) { return r.l + ' ' + (r.x != null ? r.x : r.v); }).join(', ')) + '">' + rows.map(function (r) { return '<div class="vb" title="' + esc(r.l + ': ' + (r.x != null ? r.x : r.v)) + '"><b' + (r.v ? '' : ' class="z"') + '>' + (r.x != null ? r.x : r.v) + '</b><span class="bar"><i style="height:' + (r.v / mx * 100) + '%"></i></span><small>' + esc(r.s) + '</small></div>'; }).join('') + '</div>';
}
function stWk(list) { var pm = ''; return list.map(function (ws) { var m = ws.slice(0, 7), s = m !== pm ? G.dname(ws, { day: 'numeric', month: 'short' }).replace(' ', '\u00a0') : String(+ws.slice(8, 10)); pm = m; return s; }); }
function stK(v) { v = Math.round(v); return v >= 1000 ? (Math.round(v / 100) / 10).toString().replace(/\.0$/, '') + 'k' : String(v); }
function stPct(p) { p = Math.max(0, Math.min(100, Math.round(p || 0))); return '<div class="st-pbar" role="img" aria-label="' + p + ' percent"><i style="width:' + p + '%"></i></div>'; }
// A routine tally card: this month big, the last six months as columns.
function stTally(title, href, big, sub, rows, label, empty) {
  return '<div class="box st-tally"><div class="box-h"><h2>' + (href ? '<a class="st-tl" href="' + href + '">' + title + ' <i aria-hidden="true">›</i></a>' : title) + '</h2></div>' +
    '<div class="st-big"><b>' + big + '</b><span>' + sub + '</span></div>' + (rows.some(function (r) { return r.v; }) ? stBars(rows, label, { sm: 1 }) : '<div class="empty sm">' + empty + '</div>') + '</div>';
}
function pStats(pg) {
  var t = G.today(), y = t.slice(0, 4), tm = t.slice(0, 7), tot = socialTotals(), M12 = stMonths(t, 12), M6 = stMonths(t, 6), dayOfM = +t.slice(8, 10);
  G.head('Your numbers, from what is already in your HQ', 'Stats');
  var done = R('ptask').filter(function (x) { return x.data.st === 'Done'; }).map(function (x) { return x.data.done_at || x.updated_at.slice(0, 10); });
  var goalsDone = R('goal').filter(function (g) { return g.data.horizon !== 'Day' && (+g.data.progress || 0) >= 100; }), msDone = R('milestone').filter(function (m) { return m.data.done; });
  var ticks30 = R('goal_tick').filter(function (x) { return x.day > G.addDays(t, -30) && x.day <= t && byId(x.data.g); }).length;
  var booksRead = R('book').filter(function (b) { return b.data.status === 'Read'; });
  var sp = soberOn() ? soberPref() : null, sob = sp && sp.start && !sp.off && !sp.private ? soberSpan(sp.start, t) : null;
  var gAvg = G.goalsAvg ? G.goalsAvg() : null;
  /* savings */
  var pots = G.on('pots') ? (G.D.pots || []) : [], potBal = pots.reduce(function (s, p) { return s + (+p.balance || 0); }, 0), potTgt = pots.reduce(function (s, p) { return s + (+p.target || 0); }, 0);
  /* habits: times kept, by week (last 8) and by month (last 6) */
  var habits = R('habit').filter(function (h) { return !h.data.archived; }), hids = {}; R('habit').forEach(function (h) { hids[h.id] = 1; });
  var hticks = R('habit_tick').filter(function (x) { return x.day && x.day <= t && hids[x.data.h]; });
  var mon0 = G.monday(t), W8 = []; for (var w = 7; w >= 0; w--) W8.push(G.addDays(mon0, -7 * w));
  var wkL = stWk(W8), hWeek = W8.map(function (ws, i) { var we = G.addDays(ws, 6), n = hticks.filter(function (x) { return x.day >= ws && x.day <= we; }).length; return { s: wkL[i], l: 'Week of ' + G.dname(ws, { day: 'numeric', month: 'short' }), v: n }; });
  var hMonth = M6.map(function (m) { return { s: stMs(m), l: stMl(m), v: hticks.filter(function (x) { return x.day.slice(0, 7) === m; }).length }; });
  var hThisM = hMonth[hMonth.length - 1].v, hPossible = habits.length * dayOfM;
  /* routines */
  var rsOn = G.on('reset') && G.resetRange, rsM = rsOn ? M6.map(function (m) { var r = G.resetRange(m + '-01', stMonthEnd(m)); return { s: stMs(m), l: stMl(m), v: r.full, x: r.full, nights: r.nights }; }) : [];
  var rsNow = rsM.length ? rsM[rsM.length - 1] : null;
  var ms = R('mindset'), msBoth = function (r) { return (r.data.m_at ? 1 : 0) + (r.data.e_at ? 1 : 0); };
  var msM = M6.map(function (m) { return { s: stMs(m), l: stMl(m), v: ms.filter(function (r) { return (r.day || '').slice(0, 7) === m; }).reduce(function (s, r) { return s + msBoth(r); }, 0) }; });
  var msThis = ms.filter(function (r) { return (r.day || '').slice(0, 7) === tm; }), msMorn = msThis.filter(function (r) { return r.data.m_at; }).length, msEve = msThis.filter(function (r) { return r.data.e_at; }).length;
  var jr = R('journal').filter(function (r) { return r.day; }), jDays = function (m) { var o = {}; jr.forEach(function (r) { if (r.day.slice(0, 7) === m) o[r.day] = 1; }); return Object.keys(o).length; };
  var jM = M6.map(function (m) { return { s: stMs(m), l: stMl(m), v: jDays(m) }; });
  var fw = R('fs_week').filter(function (r) { return r.day; }), fsSaves = function (r) { return +r.data.saves || 1; };
  var fsM = M6.map(function (m) { return { s: stMs(m), l: stMl(m), v: fw.filter(function (r) { return ((r.updated_at || r.created_at || '').slice(0, 7) || r.day.slice(0, 7)) === m; }).reduce(function (s, r) { return s + fsSaves(r); }, 0) }; });
  var fsTotal = fw.reduce(function (s, r) { return s + fsSaves(r); }, 0) + R('fs_goals').length;
  /* tiles */
  var k = [kpi('Completed tasks', done.length, done.filter(function (d) { return d.slice(0, 4) === y; }).length + ' this year', 1, '#projects'),
    kpi('Goals overall', gAvg == null ? '·' : gAvg + '%', gAvg == null ? 'set your goals' : 'average progress', 0, '#growth'),
    kpi('Goals completed', goalsDone.length + msDone.length, plural(goalsDone.length, 'goal') + ', ' + plural(msDone.length, 'milestone'), 0, '#growth')];
  if (G.on('pots')) k.push(kpi('Saved', pots.length ? G.money(potBal) : '·', pots.length ? (potTgt ? Math.round(potBal / potTgt * 100) + '% of ' + G.money(potTgt) : 'across your pots') : 'no pots yet', 0, '#pots'));
  if (G.on('growth')) k.push(kpi('Habits kept', hThisM, habits.length ? 'this month' + (hPossible ? ', ' + Math.round(hThisM / hPossible * 100) + '%' : '') : 'add habits on Growth', 0, '#growth'));
  k.push(kpi('Followers', tot.any ? fmtN(tot.followers) : '·', tot.any ? 'all platforms' : 'none yet', 0, G.on('social') ? '#social' : null),
    kpi('Total views', tot.any ? fmtN(tot.views) : '·', tot.any ? 'latest, all platforms' : 'add them on Social media', 0, G.on('social') ? '#social' : null),
    kpi('Daily goals ticked', ticks30, 'last 30 days', 0, '#growth'),
    kpi('Books read', booksRead.length, booksRead.filter(function (b) { return (b.data.finished || '').slice(0, 4) === y; }).length + ' this year', 0, '#growth'));
  if (sob) k.push(kpi('Sober', fmtN(sob.total) + '<span> days</span>', 'One Day At A Time', 1, '#today'));
  /* completed tasks by month (the Completed count on Projects) */
  var perM = M12.map(function (m) { return { s: stMs(m), l: stMl(m), v: done.filter(function (d) { return d.slice(0, 7) === m; }).length }; });
  /* goals card */
  var HOR = ['Week', 'Month', 'Quarter', 'Year'], gl = R('goal').filter(function (g) { return g.data.horizon !== 'Day'; });
  var byHor = HOR.map(function (h) { var l = gl.filter(function (g) { return (g.data.horizon || 'Year') === h; }); return l.length ? { h: h, n: l.length, p: Math.round(l.reduce(function (s, g) { return s + (+g.data.progress || 0); }, 0) / l.length) } : null; }).filter(Boolean);
  var recentG = goalsDone.map(function (g) { return { t: g.data.title, d: (g.updated_at || '').slice(0, 10) }; }).concat(msDone.map(function (m) { return { t: m.data.title, d: m.data.date || (m.updated_at || '').slice(0, 10) }; })).sort(function (a, b) { return a.d < b.d ? 1 : -1; }).slice(0, 3);
  /* savings card: each pot, and what went in each week (last 8) */
  var ent = G.D.entries || [], sw = W8.map(function (ws, i) { var v = ent.filter(function (e) { return e.week_start === ws; }).reduce(function (s, e) { return s + (+e.amount || 0); }, 0); return { s: wkL[i], l: 'Week of ' + G.dname(ws, { day: 'numeric', month: 'short' }) + ', ' + G.money(v), v: Math.max(0, v), x: v ? stK(v) : '0' }; });
  /* social graphs: all platforms added up on each date (each platform's latest figure on or before it) */
  var bp = byPlat(), days = Object.keys(stats().reduce(function (o, r) { o[r.day] = 1; return o; }, {})).sort();
  var sumOn = function (k2) { return days.map(function (d) { var s = 0, any = false; Object.keys(bp).forEach(function (p) { var l = bp[p].filter(function (r) { return r.day <= d && r.data[k2] != null; }); if (l.length) { any = true; s += +l[l.length - 1].data[k2]; } }); return any ? { x: d, y: s } : null; }).filter(Boolean); };
  var fPts = sumOn('followers'), vPts = sumOn('views');
  /* health (as before) */
  var logs = R('health_log').sort(function (a, b) { return a.day < b.day ? -1 : 1; }), hd = R('health_day').filter(function (r) { return r.day > G.addDays(t, -60); }).sort(function (a, b) { return a.day < b.day ? -1 : 1; });
  var series = function (rows, key) { return rows.filter(function (r) { return r.data[key] != null && r.data[key] !== ''; }).map(function (r) { return { x: r.day, y: +r.data[key] }; }); };
  var tg = G.pref('health_targets') || {};
  var H = [['Weight', series(logs, 'weight'), { unit: ' kg', target: tg.weight || null }], ['Steps', series(logs, 'steps'), { zero: 1 }], ['Sleep', series(logs, 'sleep_hrs'), { unit: ' h' }], ['Resting heart rate', series(logs, 'resting_hr'), { unit: ' bpm' }], ['Water', series(hd, 'water'), { unit: ' L', zero: 1, target: tg.water || null }], ['Protein', series(hd, 'protein'), { unit: ' g', zero: 1, target: tg.protein || null }]];
  var have = H.filter(function (h) { return h[1].length; }), none = H.filter(function (h) { return !h[1].length; }).map(function (h) { return h[0].toLowerCase(); });
  var moved = Object.keys(G.D.days || {}).filter(function (d) { return d > G.addDays(t, -14) && d <= t && G.D.days[d].move_kind; }).length;
  var open = function (href, txt) { return '<div class="r"><a class="btn ghost sm" href="' + href + '">' + (txt || 'Open') + '</a></div>'; };
  var tallies = [];
  if (rsOn) tallies.push(stTally('Reset &amp; Reload <span>nights done</span>', '#reset', rsNow.v, 'this month, of ' + rsNow.nights + ' night' + (rsNow.nights === 1 ? '' : 's') + ' so far', rsM, 'Nights all done by month', 'Tick off a whole night and it counts here.'));
  if (G.on('mindset')) tallies.push(stTally('Mindset <span>completed</span>', '#mindset', msMorn + msEve, plural(msMorn, 'morning') + ', ' + plural(msEve, 'evening') + ' this month', msM, 'Mindset completions by month', 'Save a morning or evening and it counts here.'));
  if (G.on('journal')) tallies.push(stTally('Journal <span>days</span>', '#journal', jM[jM.length - 1].v, 'day' + (jM[jM.length - 1].v === 1 ? '' : 's') + ' this month', jM, 'Days journalled by month', 'Write a journal entry and it counts here.'));
  if (G.on('focussheet')) tallies.push(stTally('Focus sheet <span>updates</span>', '#focussheet', fsTotal, plural(fw.length, 'week') + ' filled in', fsM, 'Focus sheet saves by month', 'Save a week on your Focus sheet and it counts here.'));
  pg.innerHTML = '<div class="st-page"><div class="kpis st-kpis">' + k.join('') + '</div>' +
    '<div class="st-grid">' +
      '<div class="box st-ach"><div class="box-h"><h2>Completed tasks</h2>' + (G.on('projects') ? open('#projects', 'Projects') : '') + '</div>' + (done.length ? stBars(perM, 'Tasks completed by month') : '<div class="empty sm">Tick a task Done on Projects and it counts here.</div>') + '</div>' +
      '<div class="box st-goals"><div class="box-h"><h2>Goals <span>overall</span></h2>' + open('#growth', 'Growth') + '</div>' +
        (gAvg == null ? '<div class="empty sm">Set goals on Growth and the overall percentage shows here.</div>' : '<div class="st-big"><b>' + gAvg + '%</b><span>average progress across ' + plural(gl.length, 'goal') + '</span></div>' + stPct(gAvg) +
          '<div class="st-hor">' + byHor.map(function (h) { return '<div><small>' + (h.h === 'Year' ? 'This year' : 'This ' + h.h.toLowerCase()) + '</small><b>' + h.p + '%</b>' + stPct(h.p) + '</div>'; }).join('') + '</div>') +
        (recentG.length ? '<ul class="lines st-gdone">' + recentG.map(function (g) { return '<li><span class="grow">✓ ' + esc(g.t) + '</span><span class="asof">' + (g.d ? short(g.d) : '') + '</span></li>'; }).join('') + '</ul>' : '') + '</div>' +
      (G.on('pots') ? '<div class="box st-sav"><div class="box-h"><h2>Savings <span>' + (pots.length ? G.money(potBal) : '') + '</span></h2>' + open('#pots', 'Savings') + '</div>' +
        (pots.length ? (potTgt ? '<p class="note st-of">' + Math.round(potBal / potTgt * 100) + '% of ' + G.money(potTgt) + ' across ' + plural(pots.length, 'pot') + '</p>' + stPct(potBal / potTgt * 100) : '') + '<div class="st-pots">' + pots.slice(0, 5).map(function (p) { var c = G.potCalc(p), pc = Math.round((c.pct || 0) * 100); return '<div class="st-pot"><span class="grow">' + esc(p.name) + '</span><b>' + pc + '%</b>' + stPct(pc) + '</div>'; }).join('') + '</div>' +
          '<div class="vw-h">Put in, last 8 weeks (£)</div>' + (sw.some(function (r) { return r.v; }) ? stBars(sw, 'Saved by week', { sm: 1 }) : '<div class="empty sm">Nothing logged in the last 8 weeks.</div>')
          : '<div class="empty sm">Add a pot on Savings and it shows here.</div>') + '</div>' : '') +
    '</div>' +
    (tallies.length ? '<div class="st-tallies" style="--n:' + tallies.length + '">' + tallies.join('') + '</div>' : '') +
    '<div class="st-grid st-two">' +
      (G.on('growth') ? '<div class="box st-hab"><div class="box-h"><h2>Habits <span>times kept</span></h2>' + open('#growth', 'Growth') + '</div>' +
        (hticks.length ? '<div class="st-habw"><div><div class="vw-h">By week</div>' + stBars(hWeek, 'Habits kept by week', { sm: 1 }) + '</div><div><div class="vw-h">By month</div>' + stBars(hMonth, 'Habits kept by month', { sm: 1 }) + '</div></div>' +
          '<p class="note" style="margin-top:6px">' + plural(habits.length, 'habit') + ' on Growth. This month: kept ' + hThisM + ' of ' + hPossible + ' possible' + (hPossible ? ' (' + Math.round(hThisM / hPossible * 100) + '%)' : '') + '.</p>'
          : '<div class="empty sm">Tick a habit on Growth and it counts here.</div>') + '</div>' : '') +
      '<div class="box st-soc"><div class="box-h"><h2>Social media</h2>' + (G.on('social') ? open('#social') : '') + '</div>' + (tot.any ? '<ul class="lines">' + Object.keys(bp).map(function (p) { var l = bp[p], f = latest(l, 'followers'), v = latest(l, 'views'); return '<li><span class="grow"><b>' + esc(p) + '</b></span><span class="num">' + [f ? fmtN(f.r.data.followers) + ' followers' : '', v ? fmtN(v.r.data.views) + ' views' : ''].filter(Boolean).join(' · ') + '</span></li>'; }).join('') + '</ul>' +
        '<div class="st-socg"><div><small>Followers, all platforms</small>' + G.lineChart(fPts, { w: 280, h: 100, emptyMsg: 'The graph appears after a second day of numbers.' }) + '</div><div><small>Views, all platforms</small>' + G.lineChart(vPts, { w: 280, h: 100, emptyMsg: 'The graph appears after a second day of numbers.' }) + '</div></div>' : '<div class="empty sm">Add your numbers on Social media.</div>') + '</div>' +
    '</div>' +
    '<div class="box st-hbox"><div class="box-h"><h2>Health <span>from your Health page</span></h2><div class="r"><span class="st-moved">Days you moved for an hour <b>' + moved + '</b><span class="asof"> of the last 14</span></span>' + (G.on('health') ? '<a class="btn ghost sm" href="#health">Health</a>' : '') + '</div></div>' +
    (have.length ? '<div class="st-health">' + have.map(function (h) { return '<div class="st-h"><small>' + h[0] + '</small>' + G.lineChart(h[1], Object.assign({ w: 200, h: 100, emptyMsg: 'One entry so far. The graph appears after two.' }, h[2])) + '</div>'; }).join('') + '</div>' : '') +
    (none.length ? '<p class="note" style="margin-top:8px">' + (have.length ? 'No ' : 'Nothing logged yet for ') + none.join(', ') + (have.length ? ' logged yet.' : '.') + ' Log them on the Health page and the graphs fill in.</p>' : '') +
    '</div></div>';
}
G.page('stats', 'Stats', '<path d="M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0zM7 6H4a3 3 0 0 0 3 4M17 6h3a3 3 0 0 1-3 4"/>', pStats, 'Life');
})();
