/* GRN Personal HQ: Business, month by month (31 Dec 2026, George: "a business section here where I input data for Noble Commercials,
   Noble Truck Rental and London Environmental, and I input data every month... simple turnover, outgoings, profit and current debt for
   each company").
   One record of kind 'bizmonth' per company per month (no new table): data { co, month 'YYYY-MM', turnover, outgoings, profit, debt,
   profit_auto }. Profit fills itself in as turnover minus outgoings unless he types his own figure. Money: never shown to a view-only
   login or his PA (the database policies only ever let them read the kinds they are given, and bizmonth is not one of them). */
(function () {
'use strict';
var G = window.GRN, $ = G.$, $$ = G.$$, esc = G.esc, R = G.R, money = G.money, saveRec = G.saveRec;
var COS = [{ k: 'noble', n: 'Noble Commercials', c: '#E5484D' }, { k: 'truck', n: 'Noble Truck Rental', c: '#5B8DEF' }, { k: 'leg', n: 'London Environmental', c: '#E2B34A' }];
var F = [['turnover', 'Turnover'], ['outgoings', 'Outgoings'], ['profit', 'Profit'], ['debt', 'Current debt']];
var st = { month: null };
function thisMonth() { return G.today().slice(0, 7); }
function addM(m, by) { var y = +m.slice(0, 4), n = +m.slice(5, 7) - 1 + by; y += Math.floor(n / 12); n = ((n % 12) + 12) % 12; return y + '-' + String(n + 1).padStart(2, '0'); }
function mName(m, short) { return G.dname(m + '-01', short ? { month: 'short', year: '2-digit' } : { month: 'long', year: 'numeric' }); }
function rec(co, m) { return R('bizmonth').filter(function (r) { return r.data.co === co && r.data.month === m; })[0] || null; }
function has(v) { return v !== null && v !== undefined && v !== ''; }
// "12,500", "£12.5k", "-3000" all work. Blank is "not in yet", never zero.
function num(s) {
  s = String(s == null ? '' : s).trim().replace(/[£,\s]/g, ''); if (!s) return null;
  var k = /k$/i.test(s); if (k) s = s.slice(0, -1);
  if (!/^-?\d+(\.\d+)?$/.test(s)) return NaN;
  var v = parseFloat(s) * (k ? 1000 : 1); return Math.round(v * 100) / 100;
}
function profitOf(d) { return has(d.profit) ? +d.profit : null; }
G.bizMonths = function () { var ms = {}; R('bizmonth').forEach(function (r) { ms[r.data.month] = 1; }); return Object.keys(ms).sort(); };
G.bizProfitPoints = function () { return G.bizMonths().map(function (m) { var s = 0, any = false; COS.forEach(function (c) { var r = rec(c.k, m), p = r ? profitOf(r.data) : null; if (p !== null) { s += p; any = true; } }); return any ? { x: m + '-01', y: s } : null; }).filter(Boolean); };

function card(c, m) {
  var r = rec(c.k, m), d = r ? r.data : {}, prev = rec(c.k, addM(m, -1));
  var inp = function (f) {
    var v = has(d[f[0]]) ? d[f[0]] : '', auto = f[0] === 'profit' && d.profit_auto;
    return '<label class="fl bz-f"><span>' + f[1] + (auto ? ' <em class="bz-auto">worked out</em>' : '') + '</span><div class="bz-in"><b>£</b><input class="in" inputmode="decimal" autocomplete="off" data-bz="' + f[0] + '" value="' + (auto ? '' : esc(String(v))) + '"' +
      (f[0] === 'profit' ? ' placeholder="' + (auto ? esc(String(v)) : 'Auto') + '"' : '') + ' aria-label="' + esc(c.n) + ' ' + f[1].toLowerCase() + '"></div></label>';
  };
  var was = prev ? '<p class="note bz-was">' + mName(addM(m, -1), 1) + ': ' + F.filter(function (f) { return has(prev.data[f[0]]); }).map(function (f) { return f[1].replace('Current ', '').toLowerCase() + ' ' + money(prev.data[f[0]]); }).join(' · ') + '</p>' : '';
  return '<div class="box bz-card" style="--c:' + c.c + '" data-bzco="' + c.k + '"><div class="box-h"><h2>' + esc(c.n) + '</h2><div class="r">' + (r ? '<span class="chip real">In</span>' : '<span class="chip">Not in yet</span>') + '</div></div>' +
    '<div class="bz-grid">' + F.map(inp).join('') + '</div>' + was +
    '<button class="btn bz-save" data-bzsave="' + c.k + '">' + (r ? 'Update ' : 'Save ') + esc(c.n) + '</button></div>';
}
function history(c) {
  var l = R('bizmonth').filter(function (r) { return r.data.co === c.k; }).sort(function (a, b) { return a.data.month < b.data.month ? 1 : -1; });
  if (!l.length) return '<div class="box bz-hist" style="--c:' + c.c + '"><div class="box-h"><h2>' + esc(c.n) + '</h2></div><div class="empty sm">No months in yet.</div></div>';
  var pts = l.slice().reverse().filter(function (r) { return profitOf(r.data) !== null; }).map(function (r) { return { x: r.data.month + '-01', y: profitOf(r.data) }; });
  var cell = function (r, i, f) {
    var v = r.data[f], p = l[i + 1] ? l[i + 1].data[f] : null;
    if (!has(v)) return '<td class="num mute">-</td>';
    var arrow = has(p) && +v !== +p ? (+v > +p ? '<i class="bz-up' + (f === 'outgoings' || f === 'debt' ? ' bad' : '') + '">▲</i>' : '<i class="bz-dn' + (f === 'outgoings' || f === 'debt' ? ' good' : '') + '">▼</i>') : '';
    return '<td class="num' + (f === 'profit' && +v < 0 ? ' neg' : '') + '">' + money(v) + arrow + '</td>';
  };
  return '<div class="box bz-hist" style="--c:' + c.c + '" data-bzhist="' + c.k + '"><div class="box-h"><h2>' + esc(c.n) + ' <span>' + l.length + ' month' + (l.length === 1 ? '' : 's') + '</span></h2></div>' +
    '<div class="bz-chart"><small>Profit</small>' + G.lineChart(pts, { money: true, h: 120, emptyMsg: 'The profit line shows once two months are in.' }) + '</div>' +
    '<div class="bz-tw"><table class="tbl bz-tbl"><thead><tr><th>Month</th>' + F.map(function (f) { return '<th class="num">' + f[1].replace('Current ', '') + '</th>'; }).join('') + '</tr></thead><tbody>' +
    l.map(function (r, i) { return '<tr data-bzrow="' + r.data.month + '"><td><button class="linkb" data-bzgo="' + r.data.month + '">' + mName(r.data.month, 1) + '</button></td>' + F.map(function (f) { return cell(r, i, f[0]); }).join('') + '</tr>'; }).join('') + '</tbody></table></div></div>';
}
G.bizPage = function (pg) {
  var m = st.month || thisMonth(), now = thisMonth();
  G.head('Your three companies, month by month', 'Business');
  var tot = function (f) { var s = 0, any = false; COS.forEach(function (c) { var r = rec(c.k, m); if (r && has(r.data[f])) { s += +r.data[f]; any = true; } }); return any ? money(s) : '-'; };
  var inN = COS.filter(function (c) { return rec(c.k, m); }).length;
  pg.innerHTML = '<div class="bz-mbar"><button class="btn ghost sm" data-bzm="-1" aria-label="Month before">‹</button><b id="bzMonth">' + mName(m) + '</b><button class="btn ghost sm" data-bzm="1" aria-label="Month after"' + (m >= now ? ' disabled' : '') + '>›</button>' +
    (m !== now ? '<button class="linkb" data-bzm="0">Back to this month</button>' : '') + '<span class="note">' + inN + ' of 3 in</span></div>' +
    '<div class="kpis">' + G.kpi('Turnover', tot('turnover'), 'all three, ' + mName(m, 1), 1) + G.kpi('Outgoings', tot('outgoings'), 'all three') + G.kpi('Profit', tot('profit'), 'all three') + G.kpi('Current debt', tot('debt'), 'all three') + '</div>' +
    '<div class="bz-cards">' + COS.map(function (c) { return card(c, m); }).join('') + '</div>' +
    '<h3 class="bz-h">Month by month</h3><div class="bz-hists">' + COS.map(history).join('') + '</div>' +
    '<p class="note" style="margin-top:12px">Only you see these figures. Leave profit blank and it is worked out as turnover minus outgoings.</p>';
  $$('[data-bzm]', pg).forEach(function (b) { b.addEventListener('click', function () { var by = +b.dataset.bzm; st.month = by ? addM(m, by) : null; if (st.month && st.month > now) st.month = null; G.render(); }); });
  $$('[data-bzgo]', pg).forEach(function (b) { b.addEventListener('click', function () { st.month = b.dataset.bzgo; G.render(); window.scrollTo(0, 0); }); });
  $$('[data-bzsave]', pg).forEach(function (b) { b.addEventListener('click', function () {
    var co = b.dataset.bzsave, box = b.closest('[data-bzco]'), c = COS.filter(function (x) { return x.k === co; })[0], d = { co: co, month: m }, bad = null;
    F.forEach(function (f) { var v = num($('[data-bz="' + f[0] + '"]', box).value); if (v !== v) bad = f[1]; d[f[0]] = v; });
    if (bad) return G.toast(bad + ' needs to be a number, like 12500');
    d.profit_auto = d.profit === null && d.turnover !== null && d.outgoings !== null;
    if (d.profit_auto) d.profit = Math.round((d.turnover - d.outgoings) * 100) / 100;
    if (F.every(function (f) { return d[f[0]] === null; })) return G.toast('Type at least one figure first');
    var r = rec(co, m); b.disabled = true;
    saveRec('bizmonth', d, r ? { id: r.id } : {}).then(function () { G.toast(c.n + ', ' + mName(m) + ': saved'); G.render(); }).catch(function (e) { b.disabled = false; G.fail(e); });
  }); });
  $$('[data-bzco] input', pg).forEach(function (i) { i.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); $('[data-bzsave]', i.closest('[data-bzco]')).click(); } }); });
};
})();
