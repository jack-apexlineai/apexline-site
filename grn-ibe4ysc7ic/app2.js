/* GRN Personal HQ, part 2: shared helpers, Money (wealth, household, cash flow, focus sheet), Today and Calendar extras. */
(function () {
'use strict';
var G = window.GRN, D = G.D, esc = G.esc, $ = G.$, $$ = G.$$, money = G.money;
D.rec = D.rec || [];

/* ---------- records: one owner-only table, typed by kind ---------- */
function R(kind, parent) { return D.rec.filter(function (r) { return r.kind === kind && (parent === undefined || r.parent === parent); }); }
function byId(id) { return D.rec.filter(function (r) { return r.id === id; })[0]; }
function saveRec(kind, data, o) {
  o = o || {};
  var body = { kind: kind, data: data, day: o.day === undefined ? null : o.day, parent: o.parent || null };
  if (o.id) return G.patch('records?id=eq.' + o.id, { data: data, day: body.day, parent: body.parent }).then(function (r) { var i = D.rec.findIndex(function (x) { return x.id === o.id; }); if (i >= 0) D.rec[i] = r[0]; return r[0]; });
  return G.post('records', body).then(function (r) { D.rec.push(r[0]); return r[0]; });
}
function delRec(id) {
  return G.del('records?id=eq.' + id).then(function () {
    var gone = [id], grew = true;
    while (grew) { grew = false; D.rec.forEach(function (r) { if (r.parent && gone.indexOf(r.parent) >= 0 && gone.indexOf(r.id) < 0) { gone.push(r.id); grew = true; } }); }
    D.rec = D.rec.filter(function (r) { return gone.indexOf(r.id) < 0; });
  });
}
function pref(key) { var r = R('pref').filter(function (x) { return x.data.key === key; })[0]; return r ? r.data.v : null; }
function setPref(key, v) { var r = R('pref').filter(function (x) { return x.data.key === key; })[0]; return saveRec('pref', { key: key, v: v }, { id: r && r.id }); }
G.layout = function () { return pref('today_layout'); };
G.saveLayout = function (cols) { return setPref('today_layout', { l: cols.l, r: cols.r }).catch(G.fail); };

/* ---------- forms ---------- */
function num(v) { if (v === '' || v == null) return null; var n = +String(v).replace(/[£,\s%]/g, ''); return isNaN(n) ? NaN : n; }
function field(f, v) {
  var id = 'f_' + f.k, val = v == null ? (f.def == null ? '' : f.def) : v, ph = f.ph ? ' placeholder="' + esc(f.ph) + '"' : '';
  var inp;
  if (f.t === 'textarea') inp = '<textarea class="ta" id="' + id + '"' + ph + ' style="min-height:' + (f.h || 90) + 'px">' + esc(val) + '</textarea>';
  else if (f.t === 'select') inp = '<select class="sel" id="' + id + '">' + f.o.map(function (o) { return '<option value="' + esc(o) + '"' + (String(o) === String(val) ? ' selected' : '') + '>' + esc(f.lab && f.lab[o] || o) + '</option>'; }).join('') + '</select>';
  else if (f.t === 'check') inp = '<label class="chip" style="width:max-content"><input type="checkbox" id="' + id + '"' + (val ? ' checked' : '') + '> ' + esc(f.cl || 'Yes') + '</label>';
  else if (f.t === 'area') return '<label class="fl"><span>' + esc(f.l) + '</span>' + G.areaPicker(val || 'Personal') + '</label>';
  else inp = '<input class="in" id="' + id + '" type="' + (f.t === 'date' ? 'date' : 'text') + '"' + (f.t === 'money' || f.t === 'number' ? ' inputmode="decimal"' : '') + ph + ' value="' + esc(val) + '"' + (f.max ? ' maxlength="' + f.max + '"' : '') + '>';
  return '<label class="fl"><span>' + esc(f.l) + (f.t === 'money' ? ' (£)' : '') + '</span>' + inp + '</label>';
}
function formHtml(spec, d) {
  d = d || {}; var out = '', row = [];
  spec.forEach(function (f) {
    var h = field(f, d[f.k]);
    if (f.half) { row.push(h); if (row.length === 2) { out += '<div class="row2">' + row.join('') + '</div>'; row = []; } }
    else { if (row.length) { out += '<div class="row2">' + row.join('') + '</div>'; row = []; } out += h; }
  });
  if (row.length) out += '<div class="row2">' + row.join('') + '<div></div></div>';
  return out;
}
function formRead(spec, root) {
  var o = {};
  for (var i = 0; i < spec.length; i++) {
    var f = spec[i], el = $('#f_' + f.k, root), v;
    if (f.t === 'area') v = G.pickedArea(root);
    else if (f.t === 'check') v = el.checked;
    else if (f.t === 'money' || f.t === 'number') { v = num(el.value); if (v !== null && isNaN(v)) { G.toast('Check ' + f.l.toLowerCase()); return null; } if (v !== null && f.min != null && v < f.min) { G.toast(f.l + ' cannot be below ' + f.min); return null; } if (v !== null && f.maxv != null && v > f.maxv) { G.toast(f.l + ' cannot be above ' + f.maxv); return null; } }
    else v = el.value.trim();
    if (f.req && (v === '' || v === null)) { G.toast(f.l + ' is needed'); return null; }
    o[f.k] = v === '' ? null : v;
  }
  return o;
}
// One drawer for add and edit of any record kind.
function editRec(kind, title, spec, r, o) {
  o = o || {};
  G.openDrawer('<h3>' + esc(r ? 'Edit ' + title : 'New ' + title) + '</h3>' + (o.intro || '') + formHtml(spec, r ? r.data : o.def) +
    '<div class="btns"><button class="btn" id="erGo">Save</button>' + (r ? '<button class="btn bad" id="erDel">Delete</button>' : '') + '</div>', function (dr) {
    G.wireAreas(dr);
    $('#erGo', dr).addEventListener('click', function () {
      var d = formRead(spec, dr); if (!d) return;
      if (o.check) { var m = o.check(d); if (m) return G.toast(m); }
      var data = Object.assign({}, r ? r.data : {}, d);
      if (o.before) data = o.before(data, r) || data;
      var btn = this; btn.disabled = true;
      saveRec(kind, data, { id: r && r.id, day: o.day ? o.day(data) : (r ? r.day : null), parent: o.parent || (r && r.parent) })
        .then(function (row) { return o.after ? o.after(row, r) : null; })
        .then(function () { G.closeDrawer(); G.toast('Saved'); G.render(); }).catch(function (e) { btn.disabled = false; G.fail(e); });
    });
    var dl = $('#erDel', dr);
    if (dl) dl.addEventListener('click', function () { if (!confirm('Delete this ' + title + '?')) return; delRec(r.id).then(function () { return o.afterDel ? o.afterDel(r) : null; }).then(function () { G.closeDrawer(); G.toast('Deleted'); G.render(); }).catch(G.fail); });
    if (o.wire) o.wire(dr);
  });
}

/* ---------- small display helpers ---------- */
function asOf(r) { var d = r.data.as_of || (r.updated_at || '').slice(0, 10); return d ? '<span class="asof">as of ' + G.dname(d, { day: 'numeric', month: 'short', year: 'numeric' }) + (r.data.source ? ' · ' + esc(r.data.source) : '') + '</span>' : ''; }
function short(d) { return d ? G.dname(d, { day: 'numeric', month: 'short' }) : ''; }
function tabs(id, list, cur) { return '<div class="seg tabs" id="' + id + '">' + list.map(function (t) { return '<button data-tab="' + t[0] + '" class="' + (t[0] === cur ? 'on' : '') + '">' + t[1] + '</button>'; }).join('') + '</div>'; }
function wireTabs(pg, state, key) { $$('[data-tab]', pg).forEach(function (b) { b.addEventListener('click', function () { state[key] = b.dataset.tab; G.render(); }); }); }
function connecting(title, body, need) { return '<div class="box conn"><div class="box-h"><h2>' + esc(title) + '</h2><div class="r"><span class="chip">Connecting</span></div></div><p>' + body + '</p>' + (need ? '<p class="need">Waiting on: ' + esc(need) + '</p>' : '') + '</div>'; }
function empty(msg, btnId, btnText) { return '<div class="empty">' + msg + (btnId ? '<br><br><button class="btn" id="' + btnId + '">' + btnText + '</button>' : '') + '</div>'; }
function kpi(label, val, sub, hi, href) { return (href ? '<a class="kpi' + (hi ? ' hi' : '') + '" href="' + href + '" style="text-decoration:none;color:inherit">' : '<div class="kpi' + (hi ? ' hi' : '') + '">') + '<small>' + label + '</small><b>' + val + '</b><em>' + (sub || '&nbsp;') + '</em>' + (href ? '</a>' : '</div>'); }
// Line chart: points [{x:'YYYY-MM-DD', y:number}], money or plain.
function lineChart(pts, o) {
  o = o || {}; if (pts.length < 2) return '<div class="empty sm">' + (o.emptyMsg || 'The graph appears after two or more updates.') + '</div>';
  var W = o.w || 600, H = o.h || 160, P = o.w && o.w < 400 ? 18 : 28, xs = pts.map(function (p) { return new Date(p.x + 'T12:00:00Z').getTime(); }), ys = pts.map(function (p) { return p.y; });
  var x0 = Math.min.apply(null, xs), x1 = Math.max.apply(null, xs), y0 = Math.min.apply(null, ys), y1 = Math.max.apply(null, ys);
  if (o.zero && y0 > 0) y0 = 0; if (y1 === y0) { y1 += 1; y0 -= 1; }
  var X = function (v) { return P + (x1 === x0 ? (W - 2 * P) / 2 : (v - x0) / (x1 - x0) * (W - 2 * P)); }, Y = function (v) { return H - P + 6 - (v - y0) / (y1 - y0) * (H - 2 * P); };
  var d = pts.map(function (p, i) { return (i ? 'L' : 'M') + X(xs[i]).toFixed(1) + ' ' + Y(p.y).toFixed(1); }).join(' ');
  var fmt = o.money ? function (v) { return money(v); } : function (v) { return (Math.round(v * 10) / 10) + (o.unit || ''); };
  var tgt = o.target != null ? '<line x1="' + P + '" x2="' + (W - P) + '" y1="' + Y(Math.min(Math.max(o.target, y0), y1)) + '" y2="' + Y(Math.min(Math.max(o.target, y0), y1)) + '" class="tgt"/>' : '';
  return '<svg class="chart" viewBox="0 0 ' + W + ' ' + H + '" preserveAspectRatio="none" role="img">' + tgt + '<path d="' + d + ' L' + X(xs[xs.length - 1]) + ' ' + (H - P + 6) + ' L' + X(xs[0]) + ' ' + (H - P + 6) + 'Z" class="area"/><path d="' + d + '" class="ln"/>' +
    pts.map(function (p, i) { return '<circle cx="' + X(xs[i]) + '" cy="' + Y(p.y) + '" r="3"><title>' + short(p.x) + ': ' + fmt(p.y) + '</title></circle>'; }).join('') +
    '<text x="' + P + '" y="14" class="lb">' + fmt(y1) + '</text><text x="' + P + '" y="' + (H - 4) + '" class="lb">' + fmt(y0) + '</text><text x="' + (W - P) + '" y="' + (H - 4) + '" class="lb" text-anchor="end">' + (G.diffDays(pts[0].x, pts[pts.length - 1].x) > 180 ? G.dname(pts[pts.length - 1].x, { month: 'short', year: 'numeric' }) : short(pts[pts.length - 1].x)) + '</text></svg>';
}
function hbars(rows, o) { // rows [{l, v, s?}]
  o = o || {}; var mx = Math.max.apply(null, rows.map(function (r) { return r.v; }).concat([1]));
  return '<div class="hbars">' + rows.map(function (r) { return '<div class="hb"><span class="l">' + esc(r.l) + '</span><span class="b"><i style="width:' + (r.v / mx * 100) + '%"></i></span><span class="v">' + (o.money === false ? r.v : money(r.v)) + (r.s ? ' <em>' + r.s + '</em>' : '') + '</span></div>'; }).join('') + '</div>';
}
function download(name, text, type) { var a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type: type || 'text/plain' })); a.download = name; document.body.appendChild(a); a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 500); }

/* ---------- frequencies ---------- */
var FREQ = ['Monthly', 'Weekly', 'Quarterly', 'Yearly'];
function perMonth(amount, freq) { amount = +amount || 0; return freq === 'Weekly' ? amount * 52 / 12 : freq === 'Quarterly' ? amount / 3 : freq === 'Yearly' ? amount / 12 : amount; }
// Next due date for a bill or cash flow line, on or after 'from'.
function nextDue(d, from) {
  var f = d.freq || 'Monthly';
  if (f === 'Once') return d.date && d.date >= from ? d.date : null;
  if (f === 'Weekly') { var base = d.date || from; var k = G.diffDays(base, from); var add = ((7 - (k % 7)) % 7); return k <= 0 ? base : G.addDays(from, add); }
  if (f === 'Monthly') { var dd = +d.due_day || +(d.date || '').slice(8) || 1; for (var m = 0; m < 3; m++) { var y = +from.slice(0, 4), mo = +from.slice(5, 7) - 1 + m; var dt = new Date(Date.UTC(y, mo, 1)); var last = new Date(Date.UTC(dt.getUTCFullYear(), dt.getUTCMonth() + 1, 0)).getUTCDate(); var c = dt.toISOString().slice(0, 8) + String(Math.min(dd, last)).padStart(2, '0'); if (c >= from) return c; } return null; }
  var step = f === 'Quarterly' ? 3 : 12, start = d.date || d.due_date; if (!start) return null;
  var c2 = start; for (var i = 0; i < 400 && c2 < from; i++) { var y2 = +c2.slice(0, 4), m2 = +c2.slice(5, 7) - 1 + step; var dt2 = new Date(Date.UTC(y2, m2, 1)); var last2 = new Date(Date.UTC(dt2.getUTCFullYear(), dt2.getUTCMonth() + 1, 0)).getUTCDate(); c2 = dt2.toISOString().slice(0, 8) + String(Math.min(+start.slice(8), last2)).padStart(2, '0'); }
  return c2;
}
function dueBetween(d, from, to) { var out = [], c = from; for (var i = 0; i < 60; i++) { var n = nextDue(d, c); if (!n || n > to) break; out.push(n); c = G.addDays(n, 1); } return out; }
G.nextDue = nextDue; G.dueBetween = dueBetween;

/* ================= WEALTH AND NET WORTH (6) ================= */
var ASSET_T = ['Property', 'Land', 'Business', 'Savings', 'Investments', 'Pension', 'Vehicle', 'Cash', 'Other'];
var DEBT_T = ['Mortgage', 'Loan', 'Finance', 'Credit card', 'Other'];
var assetSpec = [{ k: 'name', l: 'Name', req: true, max: 80, ph: 'e.g. The house' }, { k: 'type', l: 'Type', t: 'select', o: ASSET_T, half: 1 }, { k: 'value', l: 'Value now', t: 'money', req: true, min: 0, half: 1 },
  { k: 'as_of', l: 'Valued on', t: 'date', half: 1 }, { k: 'source', l: 'Valued by', ph: 'e.g. Zoopla, consultant, own figure', half: 1 },
  { k: 'bought', l: 'Bought for', t: 'money', min: 0, half: 1 }, { k: 'invested', l: 'Invested since', t: 'money', min: 0, half: 1 },
  { k: 'liquid', l: 'Can be cash within a month', t: 'check', cl: 'Liquid' }, { k: 'notes', l: 'Notes', t: 'textarea', h: 60 }];
var debtSpec = [{ k: 'name', l: 'Name', req: true, max: 80, ph: 'e.g. House mortgage' }, { k: 'type', l: 'Type', t: 'select', o: DEBT_T, half: 1 }, { k: 'balance', l: 'Owed now', t: 'money', req: true, min: 0, half: 1 },
  { k: 'rate', l: 'Interest rate %', t: 'number', min: 0, maxv: 100, half: 1 }, { k: 'monthly', l: 'Monthly payment', t: 'money', min: 0, half: 1 },
  { k: 'as_of', l: 'Balance on', t: 'date', half: 1 }, { k: 'ends', l: 'Ends', t: 'date', half: 1 }, { k: 'notes', l: 'Notes', t: 'textarea', h: 60 }];
function worth() {
  var a = R('asset'), d = R('debt');
  var ta = a.reduce(function (s, r) { return s + (+r.data.value || 0); }, 0), td = d.reduce(function (s, r) { return s + (+r.data.balance || 0); }, 0);
  var liq = a.filter(function (r) { return r.data.liquid || r.data.type === 'Cash' || r.data.type === 'Savings'; }).reduce(function (s, r) { return s + (+r.data.value || 0); }, 0);
  var pots = D.pots.reduce(function (s, p) { return s + +p.balance; }, 0);
  return { assets: ta, debts: td, net: ta - td, liquid: liq, pots: pots, n: a.length + d.length };
}
G.worth = worth;
// One snapshot a day for the trend, written whenever a value changes.
function snapshot() {
  var w = worth(), t = G.today(), ex = R('nw_snap').filter(function (r) { return r.day === t; })[0];
  return saveRec('nw_snap', { assets: w.assets, debts: w.debts, net: w.net, liquid: w.liquid }, { id: ex && ex.id, day: t });
}
var wealthState = {};
function pWealth(pg) {
  var w = worth(), a = R('asset'), d = R('debt');
  G.head('Everything you own and owe', 'Net worth');
  var snaps = R('nw_snap').slice().sort(function (x, y) { return x.day < y.day ? -1 : 1; });
  var first = snaps[0], ch = first && snaps.length > 1 ? w.net - first.data.net : null;
  var grp = function (list, types, valKey, kindName) {
    return types.map(function (t) { var l = list.filter(function (r) { return r.data.type === t; }); if (!l.length) return ''; return '<div class="grp"><h4>' + t + ' <span>' + money(l.reduce(function (s, r) { return s + (+r.data[valKey] || 0); }, 0)) + '</span></h4><ul class="lines">' + l.map(function (r) { return '<li data-' + kindName + '="' + r.id + '" class="clk"><span class="grow"><b>' + esc(r.data.name) + '</b><br>' + asOf(r) + (r.data.bought ? '<span class="asof"> · bought for ' + money(r.data.bought) + (r.data.invested ? ', ' + money(r.data.invested) + ' invested' : '') + '</span>' : '') + (r.data.rate ? '<span class="asof"> · ' + r.data.rate + '%' + (r.data.monthly ? ', ' + money(r.data.monthly) + ' a month' : '') + '</span>' : '') + '</span><b class="num">' + money(r.data[valKey]) + '</b></li>'; }).join('') + '</ul></div>'; }).join('');
  };
  pg.innerHTML = '<div class="kpis">' + kpi('Net worth', w.n ? money(w.net) : '·', ch != null ? (ch >= 0 ? '+' : '') + money(ch) + ' since ' + short(first.day) : w.n ? 'from ' + w.n + ' item' + (w.n === 1 ? '' : 's') : 'add assets and debts', 1) + kpi('Assets', money(w.assets), a.length + ' item' + (a.length === 1 ? '' : 's')) + kpi('Liabilities', money(w.debts), d.length + ' item' + (d.length === 1 ? '' : 's')) + kpi('Liquid', money(w.liquid + w.pots), 'cash, savings and pots') + '</div>' +
    '<div class="dash"><div class="col"><div class="box"><div class="box-h"><h2>Assets</h2><div class="r"><button class="btn sm" id="addAsset">+ Asset</button></div></div>' + (a.length ? grp(a, ASSET_T, 'value', 'asset') : empty('Add the house, the land, Noble, savings, pensions and vehicles. Each one keeps the date it was valued.')) + '</div>' +
    '<div class="box"><div class="box-h"><h2>Liabilities</h2><div class="r"><button class="btn sm" id="addDebt">+ Liability</button></div></div>' + (d.length ? grp(d, DEBT_T, 'balance', 'debt') : empty('Add mortgages, loans, finance and credit cards.')) + '</div></div>' +
    '<div class="col"><div class="box"><div class="box-h"><h2>Net worth trend</h2></div>' + lineChart(snaps.map(function (s) { return { x: s.day, y: s.data.net }; }), { money: true, emptyMsg: 'The trend starts from your first update. Each day you change a value adds a point.' }) + '</div>' +
    '<div class="box"><div class="box-h"><h2>Property equity</h2></div>' + equityHtml(a, d) + '</div>' +
    '<p class="note">Values are what you enter, with the date and who valued them. Savings pots count as liquid. Nothing here is a live bank feed.</p></div></div>';
  var after = function () { return snapshot(); };
  $('#addAsset').addEventListener('click', function () { editRec('asset', 'asset', assetSpec, null, { def: { type: 'Property', as_of: G.today() }, after: after, afterDel: after }); });
  $('#addDebt').addEventListener('click', function () { editRec('debt', 'liability', debtSpec, null, { def: { type: 'Mortgage', as_of: G.today() }, after: after, afterDel: after }); });
  $$('[data-asset]', pg).forEach(function (el) { el.addEventListener('click', function () { editRec('asset', 'asset', assetSpec, byId(el.dataset.asset), { after: after, afterDel: after }); }); });
  $$('[data-debt]', pg).forEach(function (el) { el.addEventListener('click', function () { editRec('debt', 'liability', debtSpec, byId(el.dataset.debt), { after: after, afterDel: after }); }); });
}
function equityHtml(a, d) {
  var props = a.filter(function (r) { return r.data.type === 'Property' || r.data.type === 'Land'; });
  if (!props.length) return '<div class="empty sm">Add a property to see its equity.</div>';
  var morts = d.filter(function (r) { return r.data.type === 'Mortgage'; }), mt = morts.reduce(function (s, r) { return s + (+r.data.balance || 0); }, 0), pv = props.reduce(function (s, r) { return s + (+r.data.value || 0); }, 0);
  return '<ul class="lines"><li><span class="grow">Property and land</span><b>' + money(pv) + '</b></li><li><span class="grow">Mortgages</span><b>' + money(mt) + '</b></li><li><span class="grow"><b>Equity</b></span><b class="goodc">' + money(pv - mt) + '</b></li>' + (pv ? '<li><span class="grow">Loan to value</span><b>' + Math.round(mt / pv * 100) + '%</b></li>' : '') + '</ul>';
}
G.page('wealth', 'Net worth', '<path d="M3 21h18M5 21V10l7-5 7 5v11M9 21v-6h6v6"/>', pWealth, 'Money');

/* ================= HOUSEHOLD FINANCES (7) ================= */
var BILL_C = ['Mortgage', 'Council tax', 'Utilities', 'Insurance', 'Phone and internet', 'Subscriptions', 'Car', 'Childcare and school', 'Other'];
var billSpec = [{ k: 'name', l: 'Name', req: true, max: 80, ph: 'e.g. Council tax' }, { k: 'cat', l: 'Type', t: 'select', o: BILL_C, half: 1 }, { k: 'amount', l: 'Amount', t: 'money', req: true, min: 0, half: 1 },
  { k: 'freq', l: 'How often', t: 'select', o: FREQ, half: 1 }, { k: 'due_day', l: 'Day of month it leaves', t: 'number', min: 1, maxv: 31, half: 1 },
  { k: 'date', l: 'Next date (weekly, quarterly, yearly)', t: 'date', half: 1 }, { k: 'method', l: 'Paid by', t: 'select', o: ['Direct debit', 'Standing order', 'Card', 'Manual'], half: 1 },
  { k: 'renewal', l: 'Renewal or contract end', t: 'date', half: 1 }, { k: 'provider', l: 'Provider', half: 1 }, { k: 'notes', l: 'Notes', t: 'textarea', h: 60 }];
var incSpec = [{ k: 'name', l: 'Income', req: true, max: 80, ph: 'e.g. Salary from Noble' }, { k: 'amount', l: 'Amount after tax', t: 'money', req: true, min: 0, half: 1 }, { k: 'freq', l: 'How often', t: 'select', o: FREQ, half: 1 }, { k: 'due_day', l: 'Day of month it arrives', t: 'number', min: 1, maxv: 31, half: 1 }, { k: 'date', l: 'Next date (weekly, quarterly, yearly)', t: 'date', half: 1 }];
var SPEND_C = ['Groceries', 'Eating out', 'Fuel and car', 'Bills', 'Shopping', 'Travel', 'Health and fitness', 'Entertainment', 'Home', 'Family', 'Cash', 'Transfers', 'Income', 'Other'];
var RULES = [[/tesco|sainsbury|asda|aldi|lidl|waitrose|m&s food|marks & spencer|co-op|morrisons|iceland|ocado/i, 'Groceries'], [/shell|\bbp\b|esso|texaco|petrol|fuel|jet |dvla|halfords|kwik fit|parking|ringgo|congestion|dart charge/i, 'Fuel and car'],
  [/deliveroo|uber eats|just eat|restaurant|cafe|coffee|costa|starbucks|pret|mcdonald|nando|greggs|pub|bar |kfc|burger/i, 'Eating out'], [/amazon|ebay|argos|currys|john lewis|next |primark|zara|asos/i, 'Shopping'],
  [/netflix|spotify|sky |disney|apple\.com|itunes|youtube|prime video|cinema|ticketmaster/i, 'Entertainment'], [/gym|puregym|david lloyd|nuffield|pharmacy|boots|superdrug|dentist|physio/i, 'Health and fitness'],
  [/trainline|tfl|british airways|easyjet|ryanair|jet2|hotel|airbnb|booking\.com|uber(?! eats)|bolt|taxi/i, 'Travel'], [/council|thames water|water|octopus|british gas|edf|e\.on|eon|ovo|electric|insurance|aviva|admiral|direct line|vodafone|\bee\b|o2|three|bt group|virgin media|tv licen/i, 'Bills'],
  [/b&q|wickes|screwfix|toolstation|ikea|dunelm|homebase/i, 'Home'], [/atm|cash withdrawal|cashpoint/i, 'Cash'], [/transfer|to savings|faster payment to|standing order/i, 'Transfers']];
function guessCat(desc, amount) {
  if (amount > 0) return 'Income';
  var rules = R('cat_rule'); for (var i = 0; i < rules.length; i++) if (desc.toLowerCase().indexOf(rules[i].data.match) >= 0) return rules[i].data.cat;
  for (var j = 0; j < RULES.length; j++) if (RULES[j][0].test(desc)) return RULES[j][1];
  return 'Other';
}
function hh() {
  var bills = R('bill'), inc = R('income');
  var out = bills.reduce(function (s, r) { return s + perMonth(r.data.amount, r.data.freq); }, 0), inn = inc.reduce(function (s, r) { return s + perMonth(r.data.amount, r.data.freq); }, 0);
  return { bills: bills, inc: inc, out: out, inn: inn, disp: inn - out };
}
G.hh = hh;
function rising(b) { var h = b.data.history || []; if (!h.length) return null; var prev = +h[h.length - 1].amount; return +b.data.amount > prev ? { from: prev, to: +b.data.amount } : null; }
// Spending flagged as unusual: over 3 times the usual for its category (last 90 days) and over £50.
function unusual(txns) {
  var by = {}; txns.forEach(function (t) { if (t.data.amount < 0) (by[t.data.cat] = by[t.data.cat] || []).push(-t.data.amount); });
  var med = {}; Object.keys(by).forEach(function (c) { var a = by[c].slice().sort(function (x, y) { return x - y; }); med[c] = a[Math.floor(a.length / 2)]; });
  return txns.filter(function (t) { var v = -t.data.amount; return v > 50 && by[t.data.cat] && by[t.data.cat].length >= 4 && v > 3 * med[t.data.cat]; });
}
G.unusual = unusual;
var hhState = { tab: 'bills' };
function pHouse(pg) {
  var h = hh(), t = G.today();
  G.head('Bills, income and where the money goes', 'Household');
  var tx = R('txn').filter(function (r) { return r.day >= G.addDays(t, -90); });
  var monthTx = tx.filter(function (r) { return r.day >= G.addDays(t, -30) && r.data.amount < 0 && r.data.cat !== 'Transfers'; });
  var spent = monthTx.reduce(function (s, r) { return s - r.data.amount; }, 0);
  var up = h.bills.filter(rising);
  pg.innerHTML = '<div class="kpis">' + kpi('Bills a month', money(h.out), (h.bills.length === 1 ? '1 bill or direct debit' : h.bills.length + ' bills and direct debits'), 1) + kpi('Income a month', h.inc.length ? money(h.inn) : '·', h.inc.length ? 'after tax' : '<button class="linkb" id="addInc2">Add income</button>') + kpi('Left after bills', h.inc.length ? money(h.disp) : '·', h.inc.length ? 'disposable each month' : 'needs your income') + kpi('Spent, last 30 days', tx.length ? money(spent) : '·', tx.length ? 'from your statements' : 'upload a statement') + '</div>' +
    tabs('hhTabs', [['bills', 'Bills and income'], ['spend', 'Spending'], ['upload', 'Upload a statement']], hhState.tab) + '<div id="hhBody" style="margin-top:16px"></div>';
  wireTabs(pg, hhState, 'tab');
  var body = $('#hhBody');
  if ($('#addInc2')) $('#addInc2').addEventListener('click', function () { editRec('income', 'income', incSpec, null, { def: { freq: 'Monthly' }, check: billCheck }); });
  if (hhState.tab === 'bills') {
    var sorted = h.bills.slice().sort(function (a, b) { return (nextDue(a.data, t) || '9') < (nextDue(b.data, t) || '9') ? -1 : 1; });
    body.innerHTML = '<div class="dash"><div class="col"><div class="box"><div class="box-h"><h2>Bills and direct debits <span>' + money(h.out) + ' a month</span></h2><div class="r"><button class="btn sm" id="addBill">+ Bill</button></div></div>' +
      (sorted.length ? '<ul class="lines">' + sorted.map(function (b) { var n = nextDue(b.data, t), ri = rising(b), ren = b.data.renewal && G.diffDays(t, b.data.renewal) <= 45 && b.data.renewal >= t; return '<li class="clk" data-bill="' + b.id + '"><span class="grow"><b>' + esc(b.data.name) + '</b> ' + G.tag('Money') + (ri ? ' <span class="chip badc">Up from ' + money(ri.from, ri.from % 1) + '</span>' : '') + (ren ? ' <span class="chip warnc">Renews ' + short(b.data.renewal) + '</span>' : '') + '<br><span class="asof">' + esc(b.data.cat) + ' · ' + esc(b.data.freq) + (n ? ' · next ' + short(n) : '') + (b.data.method ? ' · ' + esc(b.data.method) : '') + '</span></span><b class="num">' + money(b.data.amount, b.data.amount % 1) + '</b></li>'; }).join('') + '</ul>' : empty('Add the mortgage, council tax, utilities, insurance and subscriptions. Due dates show on your calendar and Today.')) + '</div></div>' +
      '<div class="col"><div class="box"><div class="box-h"><h2>Income</h2><div class="r"><button class="btn sm ghost" id="addInc">+ Income</button></div></div>' + (h.inc.length ? '<ul class="lines">' + h.inc.map(function (r) { return '<li class="clk" data-inc="' + r.id + '"><span class="grow"><b>' + esc(r.data.name) + '</b><br><span class="asof">' + esc(r.data.freq) + '</span></span><b class="num">' + money(r.data.amount) + '</b></li>'; }).join('') + '</ul>' : '<div class="empty sm">Add your income so it can work out what is left each month.</div>') + '</div>' +
      '<div class="box"><div class="box-h"><h2>By type <span>a month</span></h2></div>' + (h.bills.length ? hbars(BILL_C.map(function (c) { return { l: c, v: h.bills.filter(function (b) { return b.data.cat === c; }).reduce(function (s, b) { return s + perMonth(b.data.amount, b.data.freq); }, 0) }; }).filter(function (x) { return x.v > 0; })) : '<div class="empty sm">Nothing yet.</div>') + '</div>' +
      (up.length ? '<div class="box"><div class="box-h"><h2>Rising costs</h2></div><ul class="lines">' + up.map(function (b) { var ri = rising(b); return '<li><span class="grow">' + esc(b.data.name) + '</span><span class="badc">' + money(ri.from, 1) + ' to ' + money(ri.to, 1) + '</span></li>'; }).join('') + '</ul></div>' : '') + '</div></div>';
    var billAfter = { before: function (data, old) { if (old && +old.data.amount !== +data.amount) { data.history = (old.data.history || []).concat([{ d: G.today(), amount: +old.data.amount }]); } return data; } };
    $('#addBill').addEventListener('click', function () { editRec('bill', 'bill', billSpec, null, Object.assign({ def: { cat: 'Utilities', freq: 'Monthly', method: 'Direct debit' }, check: billCheck }, billAfter)); });
    $$('[data-bill]', body).forEach(function (el) { el.addEventListener('click', function () { editRec('bill', 'bill', billSpec, byId(el.dataset.bill), Object.assign({ check: billCheck }, billAfter)); }); });
    $('#addInc').addEventListener('click', function () { editRec('income', 'income', incSpec, null, { def: { freq: 'Monthly' }, check: billCheck }); });
    $$('[data-inc]', body).forEach(function (el) { el.addEventListener('click', function () { editRec('income', 'income', incSpec, byId(el.dataset.inc), { check: billCheck }); }); });
  } else if (hhState.tab === 'spend') {
    var cats = {}; monthTx.forEach(function (r) { cats[r.data.cat] = (cats[r.data.cat] || 0) - r.data.amount; });
    var odd = unusual(tx);
    body.innerHTML = '<div class="dash"><div class="col"><div class="box"><div class="box-h"><h2>Last 30 days by category</h2></div>' + (monthTx.length ? hbars(Object.keys(cats).map(function (c) { return { l: c, v: cats[c] }; }).sort(function (a, b) { return b.v - a.v; })) : '<div class="empty sm">Upload a statement to see where the money goes.</div>') + '</div>' +
      '<div class="box"><div class="box-h"><h2>Recent spending</h2><span class="note">Tap a category to change it. It remembers for next time.</span></div>' + (tx.length ? '<ul class="lines">' + tx.slice(0, 60).map(function (r) { return '<li><span class="grow"><b>' + esc(r.data.desc) + '</b><br><span class="asof">' + short(r.day) + '</span></span><select class="sel mini" data-tcat="' + r.id + '">' + SPEND_C.map(function (c) { return '<option' + (c === r.data.cat ? ' selected' : '') + '>' + c + '</option>'; }).join('') + '</select><b class="num ' + (r.data.amount > 0 ? 'goodc' : '') + '">' + money(Math.abs(r.data.amount), 1) + '</b></li>'; }).join('') + '</ul>' : '<div class="empty sm">No statements uploaded yet.</div>') + '</div></div>' +
      '<div class="col"><div class="box"><div class="box-h"><h2>Unusual spending <span>last 90 days</span></h2></div>' + (odd.length ? '<ul class="lines">' + odd.map(function (r) { return '<li><span class="grow">' + esc(r.data.desc) + '<br><span class="asof">' + short(r.day) + ' · ' + esc(r.data.cat) + '</span></span><b class="badc">' + money(-r.data.amount, 1) + '</b></li>'; }).join('') + '</ul>' : '<div class="empty sm">Nothing unusual. Big one-offs, over three times your normal for that category, show here.</div>') + '</div></div></div>';
    $$('[data-tcat]', body).forEach(function (s) { s.addEventListener('change', function () { var r = byId(s.dataset.tcat), d = Object.assign({}, r.data, { cat: s.value }); saveRec('txn', d, { id: r.id, day: r.day }).then(function () { var m = r.data.desc.toLowerCase().replace(/[0-9*#].*$/, '').trim().slice(0, 24); if (m.length >= 4) { var ex = R('cat_rule').filter(function (x) { return x.data.match === m; })[0]; return saveRec('cat_rule', { match: m, cat: s.value }, { id: ex && ex.id }); } }).then(function () { G.toast('Category saved'); }).catch(G.fail); }); });
  } else {
    body.innerHTML = '<div class="dash"><div class="col"><div class="box"><div class="box-h"><h2>Upload a bank statement</h2></div><p class="note" style="margin-bottom:12px">Download a CSV from your bank app for the last week or month and drop it here. Nothing is sent anywhere: it is read on this device and saved to your HQ. Duplicates are skipped, so overlapping weeks are fine.</p><input type="file" id="csvIn" accept=".csv,text/csv"><div id="csvOut" style="margin-top:14px"></div></div></div>' +
      '<div class="col"><div class="box"><div class="box-h"><h2>How it reads them</h2></div><ol class="steps"><li>Finds the date, description and amount columns (or money in and money out).</li><li>Sorts each line into a category. Change any on the Spending tab and it learns.</li><li>Flags anything unusual and feeds Trends and your monthly review.</li></ol></div></div></div>';
    $('#csvIn').addEventListener('change', function () { var f = this.files[0]; if (!f) return; var rd = new FileReader(); rd.onload = function () { importCsv(String(rd.result), $('#csvOut')); }; rd.readAsText(f); });
  }
}
function billCheck(d) { if (d.freq === 'Monthly' && !d.due_day) return 'Add the day of the month'; if (d.freq !== 'Monthly' && !d.date) return 'Add the next date it leaves'; return null; }
function parseCsv(text) {
  var rows = [], row = [], cur = '', q = false;
  for (var i = 0; i < text.length; i++) { var c = text[i]; if (q) { if (c === '"') { if (text[i + 1] === '"') { cur += '"'; i++; } else q = false; } else cur += c; } else if (c === '"') q = true; else if (c === ',') { row.push(cur); cur = ''; } else if (c === '\n' || c === '\r') { if (c === '\r' && text[i + 1] === '\n') i++; row.push(cur); if (row.some(function (x) { return x.trim(); })) rows.push(row); row = []; cur = ''; } else cur += c; }
  if (cur || row.length) { row.push(cur); if (row.some(function (x) { return x.trim(); })) rows.push(row); }
  return rows;
}
var MON = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12 };
function parseDate(s) {
  s = String(s || '').trim(); var m;
  if ((m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/))) return m[1] + '-' + m[2].padStart(2, '0') + '-' + m[3].padStart(2, '0');
  if ((m = s.match(/^(\d{1,2})[\/.-](\d{1,2})[\/.-](\d{2,4})/))) { var y = m[3].length === 2 ? '20' + m[3] : m[3]; return y + '-' + m[2].padStart(2, '0') + '-' + m[1].padStart(2, '0'); }
  if ((m = s.match(/^(\d{1,2})[\s-]([A-Za-z]{3})[A-Za-z]*[\s-](\d{2,4})/))) { var mo = MON[m[2].toLowerCase()]; if (mo) return (m[3].length === 2 ? '20' + m[3] : m[3]) + '-' + String(mo).padStart(2, '0') + '-' + m[1].padStart(2, '0'); }
  return null;
}
function importCsv(text, out) {
  var rows = parseCsv(text); if (rows.length < 2) { out.innerHTML = '<div class="empty sm">That file looks empty.</div>'; return; }
  var hi = rows.findIndex(function (r) { return r.some(function (c) { return /date/i.test(c); }); }); if (hi < 0) hi = 0;
  var hd = rows[hi].map(function (c) { return c.trim().toLowerCase(); });
  var col = function (re) { return hd.findIndex(function (c) { return re.test(c); }); };
  var cD = col(/date/), cDesc = col(/desc|details|narrative|memo|payee|name|transaction|reference/), cAmt = col(/^amount|^value|amount \(/), cOut = col(/paid out|debit|money out|withdraw/), cIn = col(/paid in|credit|money in|deposit/);
  if (cD < 0 || cDesc < 0 || (cAmt < 0 && cOut < 0)) { out.innerHTML = '<div class="empty sm">Could not find the date, description and amount columns. Send the file to Jack and he will add your bank.</div>'; return; }
  var have = {}; R('txn').forEach(function (r) { have[r.data.h] = 1; });
  var add = [], skipped = 0, bad = 0;
  rows.slice(hi + 1).forEach(function (r) {
    var d = parseDate(r[cD]), desc = (r[cDesc] || '').trim(); if (!d || !desc) { bad++; return; }
    var amt = cAmt >= 0 ? num(r[cAmt]) : ((num(r[cIn]) || 0) - Math.abs(num(r[cOut]) || 0));
    if (amt === null || isNaN(amt) || amt === 0) { bad++; return; }
    var h = d + '|' + desc.toLowerCase() + '|' + amt.toFixed(2); if (have[h]) { skipped++; return; } have[h] = 1;
    add.push({ kind: 'txn', day: d, data: { desc: desc.slice(0, 140), amount: Math.round(amt * 100) / 100, cat: guessCat(desc, amt), h: h } });
  });
  if (!add.length) { out.innerHTML = '<div class="empty sm">Nothing new in that file' + (skipped ? ' (' + skipped + ' already in)' : '') + '.</div>'; return; }
  out.innerHTML = '<div class="empty sm">Saving ' + add.length + ' lines...</div>';
  var chunks = []; for (var i = 0; i < add.length; i += 200) chunks.push(add.slice(i, i + 200));
  chunks.reduce(function (p, c) { return p.then(function () { return G.post('records', c).then(function (rs) { D.rec = D.rec.concat(rs); }); }); }, Promise.resolve())
    .then(function () { out.innerHTML = '<div class="act"><span class="grow"><b>' + add.length + ' lines added</b>' + (skipped ? ', ' + skipped + ' already in' : '') + (bad ? ', ' + bad + ' skipped (no date or amount)' : '') + '.</span><button class="btn sm" id="toSpend">See spending</button></div>'; $('#toSpend').addEventListener('click', function () { hhState.tab = 'spend'; G.render(); }); G.toast('Statement saved'); })
    .catch(G.fail);
}
G.page('household', 'Household', '<path d="M4 11l8-7 8 7v9H4zM9 20v-5h6v5"/>', pHouse, 'Money');

/* ================= SAVINGS EXTRAS (8): projected date and what-if ================= */
G.potExtra = function (p, c) {
  var mine = D.entries.filter(function (e) { return e.pot_id === p.id; }), wks = {};
  mine.forEach(function (e) { wks[e.week_start] = (wks[e.week_start] || 0) + +e.amount; });
  var recent = Object.keys(wks).sort().slice(-4), avg = recent.length ? recent.reduce(function (s, k) { return s + wks[k]; }, 0) / recent.length : 0;
  var proj = c.done ? 'Target hit' : avg > 0 ? 'At your recent ' + money(avg) + ' a week: ' + G.dname(G.addDays(G.monday(G.today()), Math.ceil(c.left / avg) * 7), { day: 'numeric', month: 'short', year: 'numeric' }) : 'Projected date shows after your first weekly entry';
  return '<div class="proj"><span>' + proj + '</span><button class="linkb" data-whatif="' + p.id + '">What if...</button></div>';
};
G.potWire = function (pg) {
  $$('[data-whatif]', pg).forEach(function (b) { b.addEventListener('click', function () {
    var p = D.pots.filter(function (x) { return x.id === b.dataset.whatif; })[0], c = G.potCalc(p);
    G.openDrawer('<h3>What if: ' + esc(p.name) + '</h3><p class="note" style="margin-bottom:14px">' + money(c.left) + ' to go. Try a weekly amount or a lump sum.</p><div class="row2"><label class="fl"><span>Each week (£)</span><input class="in" id="wiW" inputmode="decimal" value="' + Math.ceil(c.pace) + '"></label><label class="fl"><span>Lump sum now (£)</span><input class="in" id="wiL" inputmode="decimal" value="0"></label></div><div class="wk" id="wiOut"></div>', function (dr) {
      var calc = function () { var w = num($('#wiW', dr).value) || 0, l = num($('#wiL', dr).value) || 0, left = Math.max(0, c.left - l); var o = $('#wiOut', dr);
        if (left <= 0) { o.innerHTML = '<small>Result</small><b>Target hit today</b>'; return; }
        if (w <= 0) { o.innerHTML = '<small>Result</small><b>Never</b><p>Add a weekly amount.</p>'; return; }
        var weeks = Math.ceil(left / w), end = G.addDays(G.monday(G.today()), weeks * 7), ok = end <= p.deadline;
        o.innerHTML = '<small>You would hit ' + money(p.target) + ' on</small><b>' + G.dname(end, { day: 'numeric', month: 'long', year: 'numeric' }) + '</b><p class="' + (ok ? 'goodc' : 'badc') + '">' + (ok ? 'Before your deadline of ' + short(p.deadline) + '.' : 'After your deadline of ' + short(p.deadline) + ' by ' + Math.ceil(G.diffDays(p.deadline, end) / 7) + ' weeks.') + '</p>'; };
      $('#wiW', dr).addEventListener('input', calc); $('#wiL', dr).addEventListener('input', calc); calc();
    });
  }); });
};

/* ================= FOCUS SHEET AND CASH FLOW (10, 11) ================= */
var cfSpec = [{ k: 'name', l: 'What', req: true, max: 80, ph: 'e.g. Noble dividend' }, { k: 'dir', l: 'Money', t: 'select', o: ['Out', 'In'], half: 1 }, { k: 'amount', l: 'Amount', t: 'money', req: true, min: 0, half: 1 },
  { k: 'freq', l: 'How often', t: 'select', o: ['Monthly', 'Weekly', 'Quarterly', 'Yearly', 'Once'], half: 1 }, { k: 'due_day', l: 'Day of month (monthly)', t: 'number', min: 1, maxv: 31, half: 1 },
  { k: 'date', l: 'Date (once) or first date', t: 'date', half: 1 }, { k: 'until', l: 'Stops after', t: 'date', half: 1 }];
// Daily balance for a year from the opening balance, using cash flow lines plus household bills and income.
function forecast(days) {
  var op = R('cf_open')[0]; if (!op) return null;
  var t = G.today(), end = G.addDays(t, days), bal = +op.data.amount, ev = {};
  var addLine = function (d, sign, amount, name) { dueBetween(d, t, end).forEach(function (x) { if (d.until && x > d.until) return; (ev[x] = ev[x] || []).push({ v: sign * amount, n: name }); }); };
  R('cf_line').forEach(function (r) { addLine(r.data, r.data.dir === 'In' ? 1 : -1, +r.data.amount, r.data.name); });
  if (pref('cf_use_household') !== false) { R('bill').forEach(function (r) { addLine(r.data, -1, +r.data.amount, r.data.name); }); R('income').forEach(function (r) { if (r.data.due_day || r.data.date) addLine(r.data, 1, +r.data.amount, r.data.name); }); }
  var pts = [], low = { v: bal, d: t };
  for (var i = 0; i <= days; i++) { var d = G.addDays(t, i); (ev[d] || []).forEach(function (e) { bal += e.v; }); pts.push({ x: d, y: Math.round(bal) }); if (bal < low.v) low = { v: bal, d: d }; }
  var at = function (n) { return pts[Math.min(n, pts.length - 1)].y; };
  return { open: +op.data.amount, as_of: op.data.as_of, pts: pts, low: low, d30: at(30), d90: at(90), d180: at(182), d365: at(365), ev: ev };
}
G.forecast = forecast; G.pref = pref; G.setPref = setPref;
var focusState = { tab: 'focus' };
function pFocus(pg) {
  var t = G.today(), mon = G.monday(t);
  G.head('Your weekly focus and the cash ahead', 'Focus and cash flow');
  pg.innerHTML = tabs('fTabs', [['focus', 'Focus sheet'], ['cash', 'Cash flow forecast']], focusState.tab) + '<div id="fBody" style="margin-top:16px"></div>';
  wireTabs(pg, focusState, 'tab');
  var body = $('#fBody');
  // 23 Dec: honest about Drive. Nothing syncs with Drive yet; his focus sheet and cash flow forecast open from his own Drive.
  var drive = '<div class="box"><div class="box-h"><h2>In your Google Drive</h2></div><p class="note" style="margin-bottom:10px">Your focus sheet and cash flow forecast live in your own Google Drive. Add the links in Settings and they open from here and from Today.</p>' + (G.on('links') && G.driveBtn ? '<div class="drv-row" style="margin:0">' + G.driveBtn('focus') + G.driveBtn('cashflow') + '</div>' : '') + '</div>';
  if (focusState.tab === 'focus') {
    var fw = R('focus').filter(function (r) { return r.day === mon; })[0], fd = fw ? fw.data : {}, p90 = R('plan90')[0], pd = p90 ? p90.data : {};
    var prev = R('focus').filter(function (r) { return r.day < mon; }).sort(function (a, b) { return a.day < b.day ? 1 : -1; }).slice(0, 4);
    body.innerHTML = '<div class="dash"><div class="col"><div class="box"><div class="box-h"><h2>This week <span>w/c ' + short(mon) + '</span></h2></div>' +
      [1, 2, 3].map(function (i) { return '<label class="fl"><span>Business goal ' + i + '</span><input class="in" id="fg' + i + '" maxlength="160" value="' + esc((fd.goals || [])[i - 1] || '') + '"></label>'; }).join('') +
      '<label class="fl"><span>Learnings</span><textarea class="ta" id="fL" style="min-height:70px">' + esc(fd.learnings || '') + '</textarea></label><label class="fl"><span>Reading</span><input class="in" id="fR" maxlength="200" value="' + esc(fd.reading || '') + '"></label><button class="btn" id="fSave">Save this week</button></div>' +
      (prev.length ? '<div class="box"><div class="box-h"><h2>Past weeks</h2></div>' + prev.map(function (r) { return '<div class="nt"><b>w/c ' + short(r.day) + '</b><p>' + (r.data.goals || []).filter(Boolean).map(esc).join(' · ') + '</p></div>'; }).join('') + '</div>' : '') + '</div>' +
      '<div class="col"><div class="box"><div class="box-h"><h2>90-day plan</h2>' + (p90 ? '<div class="r"><span class="asof">updated ' + short(p90.updated_at.slice(0, 10)) + '</span></div>' : '') + '</div><textarea class="ta" id="p90" style="min-height:160px" placeholder="Where the business needs to be in 90 days, and the steps to get there">' + esc(pd.text || '') + '</textarea><button class="btn" id="p90Save" style="margin-top:10px">Save plan</button></div>' +
      '<div class="box"><div class="box-h"><h2>Default diary</h2></div><p class="note" style="margin-bottom:10px">Your fixed weekly blocks, from Settings.</p><ul class="lines">' + D.routines.filter(function (r) { return r.active; }).map(function (r) { return '<li><span class="grow">' + esc(r.title) + '</span><span class="asof">' + (r.days.length === 7 ? 'Every day' : r.days.map(function (d) { return ['', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'][d]; }).join(', ')) + ' ' + r.start_time.slice(0, 5) + '</span></li>'; }).join('') + '</ul><a class="linkb" href="#settings">Change in Settings</a></div>' + drive + '</div></div>';
    $('#fSave').addEventListener('click', function () { var d = { goals: [1, 2, 3].map(function (i) { return $('#fg' + i).value.trim(); }), learnings: $('#fL').value.trim(), reading: $('#fR').value.trim() }; saveRec('focus', d, { id: fw && fw.id, day: mon }).then(function () { G.toast('Saved'); G.render(); }).catch(G.fail); });
    $('#p90Save').addEventListener('click', function () { saveRec('plan90', { text: $('#p90').value.trim() }, { id: p90 && p90.id }).then(function () { G.toast('Plan saved'); G.render(); }).catch(G.fail); });
  } else {
    var f = forecast(365), op = R('cf_open')[0], thr = (pref('alerts') || {}).low_cash || 5000, lines = R('cf_line');
    body.innerHTML = (f ? '<div class="kpis">' + kpi('In 30 days', money(f.d30), 'projected balance', 1) + kpi('In 90 days', money(f.d90), '') + kpi('In 6 months', money(f.d180), '') + kpi('In 12 months', money(f.d365), '') + '</div>' : '') +
      '<div class="dash"><div class="col"><div class="box"><div class="box-h"><h2>Forecast <span>12 months</span></h2></div>' + (f ? (f.low.v < thr ? '<div class="alert bad">Low cash: ' + money(f.low.v) + ' on ' + G.dname(f.low.d, { day: 'numeric', month: 'short', year: 'numeric' }) + ', below your ' + money(thr) + ' warning line.</div>' : '<div class="alert ok">Lowest point ' + money(f.low.v) + ' on ' + short(f.low.d) + '. Above your ' + money(thr) + ' warning line.</div>') + lineChart(f.pts.filter(function (p, i) { return i % 7 === 0 || i === f.pts.length - 1; }), { money: true, target: thr, h: 190 }) : '<div class="empty">Set your opening balance to start the forecast.</div>') + '</div>' +
      '<div class="box"><div class="box-h"><h2>Money in and out</h2><div class="r"><button class="btn sm" id="cfAdd">+ Line</button></div></div>' + (lines.length ? '<ul class="lines">' + lines.map(function (r) { return '<li class="clk" data-cf="' + r.id + '"><span class="grow"><b>' + esc(r.data.name) + '</b><br><span class="asof">' + esc(r.data.freq) + (r.data.date ? ' from ' + short(r.data.date) : '') + (r.data.until ? ' until ' + short(r.data.until) : '') + '</span></span><b class="num ' + (r.data.dir === 'In' ? 'goodc' : '') + '">' + (r.data.dir === 'In' ? '+' : '-') + money(r.data.amount) + '</b></li>'; }).join('') + '</ul>' : '<div class="empty sm">Add the big ones: dividends, tax bills, the new workshop, school fees. Household bills and income are included automatically.</div>') + '</div></div>' +
      '<div class="col"><div class="box"><div class="box-h"><h2>Opening balance</h2></div><div class="row2"><label class="fl"><span>Cash today (£)</span><input class="in" id="cfO" inputmode="decimal" value="' + (op ? op.data.amount : '') + '"></label><label class="fl"><span>As of</span><input class="in" type="date" id="cfD" value="' + (op ? op.data.as_of : G.today()) + '"></label></div><label class="chip" style="width:max-content;margin-bottom:12px"><input type="checkbox" id="cfHH"' + (pref('cf_use_household') !== false ? ' checked' : '') + '> Include household bills and income</label><br><button class="btn" id="cfOSave">Save</button><p class="note" style="margin-top:10px">Personal cash only. Company cash stays in each business.</p></div>' +
      '<div class="box"><div class="box-h"><h2>Next 30 days</h2></div>' + (f ? (function () { var l = []; Object.keys(f.ev).sort().forEach(function (d) { if (d <= G.addDays(G.today(), 30)) f.ev[d].forEach(function (e) { l.push('<li><span class="grow">' + esc(e.n) + '<br><span class="asof">' + short(d) + '</span></span><b class="num ' + (e.v > 0 ? 'goodc' : '') + '">' + (e.v > 0 ? '+' : '-') + money(Math.abs(e.v)) + '</b></li>'); }); }); return l.length ? '<ul class="lines">' + l.join('') + '</ul>' : '<div class="empty sm">Nothing due.</div>'; })() : '<div class="empty sm">Set the opening balance first.</div>') + '</div>' + drive + '</div></div>';
    $('#cfOSave').addEventListener('click', function () { var v = num($('#cfO').value); if (v === null || isNaN(v)) return G.toast('Type the cash you have today'); saveRec('cf_open', { amount: v, as_of: $('#cfD').value || G.today() }, { id: op && op.id }).then(function () { return setPref('cf_use_household', $('#cfHH').checked); }).then(function () { G.toast('Saved'); G.render(); }).catch(G.fail); });
    $('#cfAdd').addEventListener('click', function () { editRec('cf_line', 'cash flow line', cfSpec, null, { def: { dir: 'Out', freq: 'Monthly' }, check: cfCheck }); });
    $$('[data-cf]', body).forEach(function (el) { el.addEventListener('click', function () { editRec('cf_line', 'cash flow line', cfSpec, byId(el.dataset.cf), { check: cfCheck }); }); });
  }
}
function cfCheck(d) { if (d.freq === 'Monthly' && !d.due_day && !d.date) return 'Add the day of the month'; if (d.freq !== 'Monthly' && !d.date) return 'Add the date'; return null; }
G.page('focus', 'Focus and cash flow', '<path d="M3 17l5-5 4 4 8-8M14 8h6v6"/>', pFocus, 'Money');

/* ---------- shared for part 3 ---------- */
Object.assign(G, { R: R, byId: byId, saveRec: saveRec, delRec: delRec, editRec: editRec, formHtml: formHtml, formRead: formRead, num: num, kpi: kpi, empty: empty, connecting: connecting, tabs: tabs, wireTabs: wireTabs, lineChart: lineChart, hbars: hbars, download: download, short: short, asOf: asOf, perMonth: perMonth });
})();
