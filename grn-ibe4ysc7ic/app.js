/* GRN Personal HQ. George's own system on his own database. All times are London time. */
(function () {
'use strict';
var SB = 'https://ygmsaurgraxbnpirbpyd.supabase.co';
var KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InlnbXNhdXJncmF4Ym5waXJicHlkIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTczMjg5NzEsImV4cCI6MjExMjkwNDk3MX0.2wZbjotPEoMpVF2tBEDwtwq58YJBESefq8msKDWWpNM';
var TZ = 'Europe/London';
var LOCK_AFTER = 10 * 60000;
var AREAS = ['Workshop', 'LEG', 'Personal', 'Family', 'Money', 'Other'];
var AC = { Workshop: '255,69,58', LEG: '255,214,10', Personal: '48,209,88', Family: '10,132,255', Money: '191,90,242', Other: '152,152,157' };
var GRN = window.GRN = { boxes: [], kpis: [], views: {}, onLoad: [], bootLines: [], tops: [] };
var H0 = 4, H1 = 23; // calendar shows 04:00 to 23:00

var QUOTES = [
  ['Well done is better than well said.', 'Benjamin Franklin'],
  ['We are what we repeatedly do. Excellence, then, is not an act, but a habit.', 'Will Durant'],
  ['The best time to plant a tree was twenty years ago. The second best time is now.', 'Proverb'],
  ['Luck is what happens when preparation meets opportunity.', 'Seneca'],
  ['You have power over your mind, not outside events. Realise this, and you will find strength.', 'Marcus Aurelius'],
  ['Whether you think you can, or you think you cannot, you are right.', 'Henry Ford'],
  ['Opportunity is missed by most people because it is dressed in overalls and looks like work.', 'Thomas Edison'],
  ['If you are going through hell, keep going.', 'Winston Churchill'],
  ['A goal without a plan is just a wish.', 'Antoine de Saint-Exupery'],
  ['The secret of getting ahead is getting started.', 'Mark Twain'],
  ['Do not wait to strike till the iron is hot, but make it hot by striking.', 'W. B. Yeats'],
  ['Rule number one: never lose money. Rule number two: never forget rule number one.', 'Warren Buffett'],
  ['Price is what you pay. Value is what you get.', 'Warren Buffett'],
  ['Discipline is choosing between what you want now and what you want most.', 'Abraham Lincoln (attributed)'],
  ['He who has a why to live can bear almost any how.', 'Friedrich Nietzsche'],
  ['The impediment to action advances action. What stands in the way becomes the way.', 'Marcus Aurelius'],
  ['It is not that we have a short time to live, but that we waste a lot of it.', 'Seneca'],
  ['First say to yourself what you would be; and then do what you have to do.', 'Epictetus'],
  ['An investment in knowledge pays the best interest.', 'Benjamin Franklin'],
  ['Quality is never an accident. It is always the result of intelligent effort.', 'John Ruskin'],
  ['The man who moves a mountain begins by carrying away small stones.', 'Confucius'],
  ['Success is not final, failure is not fatal: it is the courage to continue that counts.', 'Winston Churchill (attributed)'],
  ['Plans are nothing; planning is everything.', 'Dwight D. Eisenhower'],
  ['What gets measured gets managed.', 'Business saying'],
  ['The way to get started is to quit talking and begin doing.', 'Walt Disney'],
  ['Do what you can, with what you have, where you are.', 'Theodore Roosevelt'],
  ['A man who dares to waste one hour of time has not discovered the value of life.', 'Charles Darwin'],
  ['Small deeds done are better than great deeds planned.', 'Peter Marshall'],
  ['Hard work beats talent when talent does not work hard.', 'Tim Notke'],
  ['If you do not build your dream, someone will hire you to help build theirs.', 'Tony Gaskins'],
  ['The harder I work, the luckier I get.', 'Samuel Goldwyn'],
  ['Wealth consists not in having great possessions, but in having few wants.', 'Epictetus'],
  ['Begin at once to live, and count each separate day as a separate life.', 'Seneca'],
  ['Waste no more time arguing what a good man should be. Be one.', 'Marcus Aurelius'],
  ['Either you run the day, or the day runs you.', 'Jim Rohn'],
  ['Discipline is the bridge between goals and accomplishment.', 'Jim Rohn'],
  ['Formal education will make you a living; self-education will make you a fortune.', 'Jim Rohn'],
  ['Beware of little expenses. A small leak will sink a great ship.', 'Benjamin Franklin'],
  ['Great things are done by a series of small things brought together.', 'Vincent van Gogh'],
  ['Energy and persistence conquer all things.', 'Benjamin Franklin'],
  ['The best way to predict the future is to create it.', 'Peter Drucker (attributed)'],
  ['Efficiency is doing things right; effectiveness is doing the right things.', 'Peter Drucker']
];

/* ---------- small helpers ---------- */
function $(s, r) { return (r || document).querySelector(s); }
function $$(s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); }
function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
var FMT = new Intl.DateTimeFormat('en-GB', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23', weekday: 'short' });
function L(d) { var o = {}; FMT.formatToParts(d).forEach(function (p) { o[p.type] = p.value; }); return { day: o.year + '-' + o.month + '-' + o.day, hm: o.hour + ':' + o.minute, wd: o.weekday, h: +o.hour, mi: +o.minute }; }
function fromL(day, hm) { var g = new Date(day + 'T' + hm + ':00Z'); var b = L(g); var back = new Date(b.day + 'T' + b.hm + ':00Z'); return new Date(g.getTime() - (back.getTime() - g.getTime())); }
function addDays(day, n) { var d = new Date(day + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); }
function dow(day) { return (new Date(day + 'T12:00:00Z').getUTCDay() + 6) % 7 + 1; }
function monday(day) { return addDays(day, 1 - dow(day)); }
function diffDays(a, b) { return Math.round((new Date(b + 'T12:00:00Z') - new Date(a + 'T12:00:00Z')) / 86400000); }
function today() { return L(new Date()).day; }
function nowHm() { return L(new Date()).hm; }
function dname(day, o) { return new Date(day + 'T12:00:00Z').toLocaleDateString('en-GB', Object.assign({ timeZone: 'UTC' }, o || { weekday: 'long', day: 'numeric', month: 'long' })); }
function toMin(hm) { var p = hm.split(':'); return +p[0] * 60 + +p[1]; }
function toHm(m) { m = Math.max(0, Math.min(1439, Math.round(m))); return String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0'); }
function money(n, dp) { n = Number(n || 0); return (n < 0 ? '-£' : '£') + Math.abs(n).toLocaleString('en-GB', { minimumFractionDigits: dp ? 2 : 0, maximumFractionDigits: dp ? 2 : 0 }); }
function dur(m) { return m >= 60 ? (Math.floor(m / 60) + 'h' + (m % 60 ? ' ' + (m % 60) + 'm' : '')) : m + 'm'; }
function quoteOfDay() { var d = today(); var n = Math.floor(new Date(d + 'T12:00:00Z').getTime() / 86400000); return QUOTES[n % QUOTES.length]; }
function tag(area) { return '<span class="tchip" style="--c:' + (AC[area] || AC.Other) + '">' + esc(area) + '</span>'; }
var toastT;
function toast(msg) { var t = $('#toast'); t.textContent = msg; t.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(function () { t.classList.remove('on'); }, 2600); }
var b64u = {
  to: function (b) { var s = ''; new Uint8Array(b).forEach(function (x) { s += String.fromCharCode(x); }); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); },
  from: function (s) { s = s.replace(/-/g, '+').replace(/_/g, '/'); while (s.length % 4) s += '='; var r = atob(s), a = new Uint8Array(r.length); for (var i = 0; i < r.length; i++) a[i] = r.charCodeAt(i); return a.buffer; }
};

/* ---------- session and data access ---------- */
var S = null;
try { S = JSON.parse(sessionStorage.getItem('grn.s')); } catch (e) { S = null; }
function setS(s) { S = s; if (s) sessionStorage.setItem('grn.s', JSON.stringify(s)); else sessionStorage.removeItem('grn.s'); }
// View-only logins (23 Dec, George's coach). The session's own email says who it is: owner@... is George, viewer-...@ is a view-only login.
// The database is the real lock (tools/golive_viewer.sql); this keeps George's tools off a viewer's screen and stops any write before it is sent.
var VKEY = 'grn.view';
function jwtEmail(t) { try { return JSON.parse(new TextDecoder().decode(b64u.from(String(t).split('.')[1]))).email || ''; } catch (e) { return ''; } }
function isViewer() { return ON('viewer') && !!S && /^viewer-/.test(jwtEmail(S.access_token)); }
// 31 Dec: the PA login (Danielle) is a viewer whose pages are exactly ['pa']: it opens only the PA page and may save her own items there.
// The database decides what she may write (tools/golive_pa.sql); here only records and her vault/pa/ files get past the view-only stop.
function isPA() { return isViewer() && !!GRN.viewer && (GRN.viewer.pages || []).length === 1 && GRN.viewer.pages[0] === 'pa'; }
function viewLink() { try { var v = JSON.parse(localStorage.getItem(VKEY)); return v && v.id && v.key ? v : null; } catch (e) { return null; } }
// Opening a view link (fresh, or in a tab where the HQ is already open) signs this tab out and asks for the code.
function takeViewLink() {
  var m = /^#view=([0-9a-f-]{36})\.([A-Za-z0-9_-]{20,})$/.exec(location.hash);
  if (!m || !ON('viewer')) return false;
  localStorage.setItem(VKEY, JSON.stringify({ id: m[1], key: m[2] }));
  history.replaceState(null, '', location.pathname + location.search);
  return true;
}
if (takeViewLink()) setS(null);
window.addEventListener('hashchange', function (e) { if (takeViewLink()) { e.stopImmediatePropagation(); if (S) lock(); else showSignin(); } }, true);
function refresh() {
  if (!S) return Promise.resolve(false);
  return fetch(SB + '/auth/v1/token?grant_type=refresh_token', { method: 'POST', headers: { apikey: KEY, 'content-type': 'application/json' }, body: JSON.stringify({ refresh_token: S.refresh_token }) })
    .then(function (r) { if (!r.ok) { setS(null); return false; } return r.json().then(function (j) { setS({ access_token: j.access_token, refresh_token: j.refresh_token, expires_at: j.expires_at }); return true; }); })
    .catch(function () { return false; });
}
function token() { if (!S) return Promise.resolve(null); if (S.expires_at * 1000 - Date.now() < 60000) return refresh().then(function () { return S && S.access_token; }); return Promise.resolve(S.access_token); }
function api(path, opt) {
  opt = opt || {};
  if (isViewer() && (opt.method || 'GET') !== 'GET' && !(isPA() && /^records(\?|$)/.test(path))) return Promise.reject(new Error('View only. Only George can change things here.'));
  return token().then(function (t) {
    if (!t) { lock(); throw new Error('Signed out'); }
    var go = function (tok) {
      var h = { apikey: KEY, Authorization: 'Bearer ' + tok, 'content-type': 'application/json' };
      if (opt.prefer) h.Prefer = opt.prefer;
      return fetch(SB + '/rest/v1/' + path, { method: opt.method || 'GET', headers: h, body: opt.body ? JSON.stringify(opt.body) : undefined });
    };
    return go(t).then(function (r) {
      if (r.status === 401) return refresh().then(function (ok) { if (!ok) { lock(); throw new Error('Signed out'); } return go(S.access_token); });
      return r;
    });
  }).then(function (r) {
    return r.text().then(function (txt) {
      if (!r.ok) { var m = 'Could not save'; try { m = JSON.parse(txt).message || m; } catch (e) {} throw new Error(m); }
      return txt ? JSON.parse(txt) : null;
    });
  });
}
function get(p) { return api(p); }
function post(p, b) { return api(p, { method: 'POST', body: b, prefer: 'return=representation' }); }
function upsert(p, b) { return api(p, { method: 'POST', body: b, prefer: 'return=representation,resolution=merge-duplicates' }); }
function patch(p, b) { return api(p, { method: 'PATCH', body: b, prefer: 'return=representation' }); }
function del(p) { return api(p, { method: 'DELETE' }); }
function fn(name, body) {
  return token().then(function (t) {
    return fetch(SB + '/functions/v1/' + name, { method: 'POST', headers: { apikey: KEY, Authorization: 'Bearer ' + (t || KEY), 'content-type': 'application/json' }, body: JSON.stringify(body || {}) });
  }).then(function (r) {
    return r.json().catch(function () { return {}; }).then(function (j) { if (!r.ok) { var e = new Error(j.error || 'Something went wrong. Try again.'); e.status = r.status; throw e; } return j; });
  });
}
function fail(e) { if (!S) return; console.error(e); toast(e && e.message && e.message.length < 90 ? e.message : 'Could not save. Check your signal and try again.'); }
var enc = encodeURIComponent;

/* ---------- the data ---------- */
var D = { rec: [], settings: null, routines: [], events: [], tasks: [], ticks: {}, days: {}, pots: [], entries: [], notes: [], wx: null, evRange: null };
function loadEvents(fromDay, toDay) {
  var a = fromL(fromDay, '00:00').toISOString(), b = fromL(toDay, '00:00').toISOString();
  return get('events?start_at=lt.' + enc(b) + '&end_at=gt.' + enc(a) + '&order=start_at').then(function (rows) {
    var keep = D.events.filter(function (e) { return e.end_at <= a || e.start_at >= b; });
    D.events = keep.concat(rows);
    D.evRange = D.evRange ? [fromDay < D.evRange[0] ? fromDay : D.evRange[0], toDay > D.evRange[1] ? toDay : D.evRange[1]] : [fromDay, toDay];
    refreshRepeats();
  });
}
function ensureEvents(fromDay, toDay) {
  if (D.evRange && fromDay >= D.evRange[0] && toDay <= D.evRange[1]) return Promise.resolve();
  return loadEvents(fromDay, toDay);
}
function loadTicks() {
  return get('ticks?day=gte.' + addDays(today(), -14)).then(function (rows) { D.ticks = {}; rows.forEach(function (t) { D.ticks[t.kind + '|' + t.ref + '|' + t.day + '|' + t.key] = 1; }); });
}
function loadPots() {
  return Promise.all([get('pots?archived=eq.false&order=sort,created_at'), get('pot_entries?order=week_start.desc,created_at.desc&limit=500')]).then(function (r) { D.pots = r[0]; D.entries = r[1]; });
}
function loadTasks() { return get('tasks?status=eq.open&order=created_at').then(function (r) { D.tasks = r; }); }
function loadNotes() { return get('notes?order=created_at.desc&limit=30').then(function (r) { D.notes = r; }); }
function loadDays() { return get('days?day=gte.' + addDays(today(), -14)).then(function (r) { D.days = {}; r.forEach(function (d) { D.days[d.day] = d; }); }); }
function loadWx() { if (!ON('weather')) { D.wx = null; return Promise.resolve(); } return fn('hq-weather', {}).then(function (w) { D.wx = w; }).catch(function () { D.wx = null; }); }
function loadAll() {
  var t = today();
  D.evRange = null; D.events = [];
  if (isViewer()) return loadViewer();
  return Promise.all([
    get('settings?id=eq.1').then(function (r) { D.settings = r[0]; }),
    get('routines?order=sort,start_time').then(function (r) { D.routines = r; }),
    loadEvents(addDays(monday(t), -7), addDays(monday(t), 21)),
    loadTasks(), loadTicks(), loadDays(), loadPots(), loadNotes(), loadWx(), loadRecords()
  ]).then(function () { refreshRepeats(); return Promise.all(GRN.onLoad.map(function (f) { return f(); })); });
}
// A viewer loads only what it may read; George's start-up jobs (seeding, Apple sync) never run for it.
function loadViewer() {
  D.settings = null; D.routines = []; D.tasks = []; D.notes = []; D.ticks = {}; D.days = {}; D.wx = null; D.pots = []; D.entries = []; D.rec = [];
  return fn('hq-auth', { action: 'whoami' }).then(function (w) {
    if (!w || w.role !== 'viewer') throw new Error('Not a view-only login');
    GRN.viewer = { name: w.name || '', pages: w.pages || [], links: w.links || {}, pa_group: w.pa_group || null };
    var p = GRN.viewer.pages, has = function (k) { return p.indexOf(k) >= 0; };
    return Promise.all([loadRecords(), has('goals') ? loadDays() : null, has('pots') ? loadPots() : null]);
  }).catch(function (e) { GRN.viewMsg = e && e.status === 401 ? e.message : ''; throw e; });
}
/* ---------- repeating blocks (30 Dec, George: "put something to reoccur at the same day every month... check the breakdown
   vans at the same day every month") ----------
   One record of kind 'repeat' per repeating block (no new column): data { title, area, notes, hm 'HH:MM', minutes,
   every 'week' | 'month' | 'year', start 'YYYY-MM-DD', until 'YYYY-MM-DD' or null, done { day: stamp }, skip { day: 1 } }.
   Each date shows as its own block (id 'rp_<record>_<day>', rep: the record id). Monthly keeps the day of the month it
   started on and falls back to the last day of a shorter month (the 31st is the 30th in April, the 28th or 29th in
   February); yearly the same date (29 February is the 28th in other years). Done and Skip are for one date only. */
var REP_EVERY = { week: 'Every week', month: 'Every month, same day', year: 'Every year' };
function daysInMonth(y, m) { return new Date(Date.UTC(y, m, 0)).getUTCDate(); }   // m 1-12
function repDays(d, from, to) {
  var out = [], st = d.start; if (!st || !REP_EVERY[d.every]) return out;
  var stop = d.until && d.until < to ? d.until : to, y = +st.slice(0, 4), m = +st.slice(5, 7), dom = +st.slice(8, 10);
  if (d.every === 'week') {
    var k = st; if (k < from) { var gap = Math.floor((new Date(from + 'T12:00:00Z') - new Date(st + 'T12:00:00Z')) / 864e5); k = addDays(st, Math.floor(gap / 7) * 7); }
    for (; k <= stop; k = addDays(k, 7)) if (k >= from && k >= st) out.push(k);
    return out;
  }
  for (var i = 0; i < 1200; i++) {
    var yy = y, mm = m;
    if (d.every === 'month') { mm = m + i; yy = y + Math.floor((mm - 1) / 12); mm = ((mm - 1) % 12) + 1; }
    else yy = y + i;
    var day = yy + '-' + String(mm).padStart(2, '0') + '-' + String(Math.min(dom, daysInMonth(yy, mm))).padStart(2, '0');
    if (day > stop) break;
    if (day >= from && day >= st) out.push(day);
  }
  return out;
}
function repOcc(r, day) {
  var d = r.data || {}, s = fromL(day, d.hm || '09:00');
  return { id: 'rp_' + r.id + '_' + day, rep: r.id, rday: day, title: d.title || 'Repeat', area: d.area || 'Other', notes: d.notes || null,
    start_at: s.toISOString(), end_at: new Date(s.getTime() + (+d.minutes || 30) * 60000).toISOString(), done: !!(d.done && d.done[day]), source: 'repeat' };
}
// every repeat date from..to (for the year view's busy days and the Today card): [{ day, r }]
function repeatsBetween(from, to) {
  var out = [];
  (D.rec || []).forEach(function (r) { if (r.kind !== 'repeat') return; var d = r.data || {}; repDays(d, from, to).forEach(function (day) { if (!(d.skip && d.skip[day])) out.push({ day: day, r: r }); }); });
  return out;
}
/* the repeats go into the events list as their own blocks, from 13 months back to 25 months ahead (and anything loaded) */
function refreshRepeats(wantFrom, wantTo) {
  D.events = D.events.filter(function (e) { return !e.rep; });
  var t = today(), from = addDays(t, -400), to = addDays(t, 760), w = D.repWin;
  if (D.evRange) { if (D.evRange[0] < from) from = D.evRange[0]; if (D.evRange[1] > to) to = D.evRange[1]; }
  if (w) { if (w[0] < from) from = w[0]; if (w[1] > to) to = w[1]; }
  if (wantFrom && wantFrom < from) from = wantFrom; if (wantTo && wantTo > to) to = wantTo;
  D.repWin = [from, to];
  repeatsBetween(from, to).forEach(function (x) { D.events.push(repOcc(x.r, x.day)); });
}
function repRec(id) { return (D.rec || []).filter(function (r) { return r.id === id; })[0]; }
function saveRepeat(id, data) {
  var p = id ? patch('records?id=eq.' + id, { data: data }).then(function (r) { var i = D.rec.findIndex(function (x) { return x.id === id; }); if (i >= 0) D.rec[i] = r[0]; return r[0]; })
    : post('records', { kind: 'repeat', data: data, day: data.start, parent: null }).then(function (r) { D.rec.push(r[0]); return r[0]; });
  return p.then(function (r) { refreshRepeats(); return r; });
}
function repeatSel(id, cur) {
  return '<select class="sel" id="' + id + '"><option value="">Does not repeat</option>' + Object.keys(REP_EVERY).map(function (k) { return '<option value="' + k + '"' + (cur === k ? ' selected' : '') + '>' + REP_EVERY[k] + '</option>'; }).join('') + '</select>';
}
function repeatHint(every, day) {
  if (every === 'month') { var n = +day.slice(8, 10); return 'On the ' + n + (n % 10 === 1 && n !== 11 ? 'st' : n % 10 === 2 && n !== 12 ? 'nd' : n % 10 === 3 && n !== 13 ? 'rd' : 'th') + ' of every month' + (n > 28 ? ', or the last day of a shorter month' : '') + '.'; }
  if (every === 'week') return 'Every ' + dname(day, { weekday: 'long' }) + '.';
  if (every === 'year') return 'Every year on ' + dname(day, { day: 'numeric', month: 'long' }) + '.';
  return '';
}
function wireRepeatHint(dr, selId, dayId, hintId) {
  var f = function () { var h = $('#' + hintId, dr); if (h) h.textContent = repeatHint($('#' + selId, dr).value, $('#' + dayId, dr).value || today()); };
  $('#' + selId, dr).addEventListener('change', f); $('#' + dayId, dr).addEventListener('change', f); f();
}
/* one date of a repeating block: change them all, tick this one done, skip this one, stop repeating, or delete them all */
function repeatDrawer(ev) {
  var r = repRec(ev.rep); if (!r) return;
  var d = r.data || {}, day = ev.rday;
  openDrawer('<h3>' + esc(d.title) + '</h3><p class="note" style="margin-bottom:10px"><b>Repeats:</b> ' + esc(REP_EVERY[d.every] || '') + ', since ' + esc(dname(d.start)) + (d.until ? ', until ' + esc(dname(d.until)) : '') + '. This one: ' + esc(dname(day)) + '.</p>' +
    '<div class="btns" style="margin-bottom:14px"><button class="btn" id="rpDone">' + (ev.done ? 'Not done' : 'Mark this one done') + '</button><button class="btn ghost" id="rpSkip">Skip this one</button></div>' +
    '<h4 style="margin:6px 0">Change every one</h4>' + eventForm({ title: d.title, area: d.area, notes: d.notes, start_at: fromL(d.start, d.hm || '09:00').toISOString(), end_at: new Date(fromL(d.start, d.hm || '09:00').getTime() + (+d.minutes || 30) * 60000).toISOString() }) +
    '<label class="fl"><span>Repeat</span>' + repeatSel('evR', d.every) + '</label><p class="hint" id="evRH"></p>' +
    '<div class="btns"><button class="btn" id="rpSave">Save every one</button><button class="btn ghost" id="rpStop">Stop repeating after this one</button><button class="btn bad" id="rpDel">Delete every one</button></div>', function (dr) {
    wireAreas(dr); wireRepeatHint(dr, 'evR', 'evD', 'evRH');
    var lbl = $('#evD', dr).closest('label'); if (lbl) lbl.querySelector('span').textContent = 'Starts';
    $('#rpDone', dr).addEventListener('click', function () { var dd = Object.assign({}, d), done = Object.assign({}, d.done || {}); if (done[day]) delete done[day]; else done[day] = new Date().toISOString(); dd.done = done; saveRepeat(r.id, dd).then(function () { closeDrawer(); toast(done[day] ? 'Done for ' + dname(day, { day: 'numeric', month: 'short' }) : 'Not done'); render(); }).catch(fail); });
    $('#rpSkip', dr).addEventListener('click', function () { var dd = Object.assign({}, d), sk = Object.assign({}, d.skip || {}); sk[day] = 1; dd.skip = sk; saveRepeat(r.id, dd).then(function () { closeDrawer(); toast('Skipped ' + dname(day, { day: 'numeric', month: 'short' }) + '. The rest stay.'); render(); }).catch(fail); });
    $('#rpSave', dr).addEventListener('click', function () {
      var b = readEvent(dr); if (!b) return; var ev2 = $('#evR', dr).value;
      var dd = Object.assign({}, d, { title: b.title, area: b.area, notes: b.notes, hm: L(new Date(b.start_at)).hm, minutes: Math.round((new Date(b.end_at) - new Date(b.start_at)) / 60000), start: L(new Date(b.start_at)).day });
      if (!ev2) {   // no longer repeating: one block on the day shown, the repeat goes
        if (!confirm('Stop it repeating? It stays as one block on ' + dname(day) + ' and the others go.')) return;
        var s1 = fromL(day, dd.hm);
        return post('events', { title: dd.title, area: dd.area, notes: dd.notes, start_at: s1.toISOString(), end_at: new Date(s1.getTime() + dd.minutes * 60000).toISOString(), source: 'app', done: !!(d.done && d.done[day]) })
          .then(function (rr) { D.events.push(rr[0]); return del('records?id=eq.' + r.id); }).then(function () { D.rec = D.rec.filter(function (x) { return x.id !== r.id; }); refreshRepeats(); closeDrawer(); toast('One block now, not repeating'); render(); }).catch(fail);
      }
      dd.every = ev2;
      saveRepeat(r.id, dd).then(function () { closeDrawer(); toast('Saved for every one'); render(); }).catch(fail);
    });
    $('#rpStop', dr).addEventListener('click', function () { if (!confirm('Stop repeating after ' + dname(day) + '? This one and the ones before it stay.')) return; saveRepeat(r.id, Object.assign({}, d, { until: day })).then(function () { closeDrawer(); toast('No more after ' + dname(day, { day: 'numeric', month: 'short' })); render(); }).catch(fail); });
    $('#rpDel', dr).addEventListener('click', function () { if (!confirm('Delete every one of these, past and future?')) return; del('records?id=eq.' + r.id).then(function () { D.rec = D.rec.filter(function (x) { return x.id !== r.id; }); refreshRepeats(); closeDrawer(); toast('Deleted'); render(); }).catch(fail); });
  });
}
function loadRecords() {
  return Promise.all([get('records?kind=not.in.(txn,health_log)&order=created_at'), get('records?kind=in.(txn,health_log)&day=gte.' + addDays(today(), -400) + '&order=day.desc,created_at.desc')])
    .then(function (r) { D.rec = r[0].concat(r[1]); });
}

/* ---------- day blocks: fixed routines plus his own blocks ---------- */
function blocksFor(day) {
  var d = dow(day), out = [];
  D.routines.forEach(function (r) {
    if (!r.active || r.days.indexOf(d) < 0) return;
    var items = r.items || [], ticked = items.filter(function (it) { return D.ticks['routine|' + r.id + '|' + day + '|' + it]; }).length;
    var done = items.length ? ticked === items.length : !!D.ticks['routine|' + r.id + '|' + day + '|_done'];
    out.push({ kind: 'routine', id: r.id, r: r, title: r.title, area: r.area, start: r.start_time.slice(0, 5), end: r.end_time.slice(0, 5), items: items, ticked: ticked, done: done });
  });
  D.events.forEach(function (e) {
    if (e.all_day) return; // all-day ones show as chips, see allDayFor
    var s = L(new Date(e.start_at)), en = L(new Date(e.end_at));
    if (s.day !== day) return;
    out.push({ kind: 'event', id: e.id, e: e, title: e.title, area: e.area, start: s.hm, end: en.day === day ? en.hm : '23:59', done: e.done });
  });
  return out.sort(function (a, b) { return a.start < b.start ? -1 : a.start > b.start ? 1 : 0; });
}
function nextBlock(day, list) {
  var n = nowHm();
  for (var i = 0; i < list.length; i++) if (!list[i].done && list[i].end > n) return list[i];
  return null;
}
// All-day events (from Apple Calendar) on a day: shown as chips above the day, never as a block.
function allDayFor(day) { return D.events.filter(function (e) { if (!e.all_day) return false; var a = L(new Date(e.start_at)).day, b = L(new Date(new Date(e.end_at).getTime() - 1)).day; return a <= day && day <= b; }); }
function allDayChips(day) { var l = allDayFor(day); return l.length ? '<div class="ad-chips">' + l.map(function (e) { return '<button class="ad-chip" data-adev="' + e.id + '" style="--c:' + (AC[e.area] || AC.Other) + '">' + esc(e.title) + '</button>'; }).join('') + '</div>' : ''; }
function wireAllDay(root) { $$('[data-adev]', root).forEach(function (b) { b.addEventListener('click', function (ev) { ev.stopPropagation(); editEvent(D.events.filter(function (x) { return x.id === b.dataset.adev; })[0]); }); }); }
function tickKey(ref, day, key) { return 'routine|' + ref + '|' + day + '|' + key; }
function toggleTick(ref, day, key) {
  var k = tickKey(ref, day, key);
  var on = !!D.ticks[k];
  if (on) delete D.ticks[k]; else D.ticks[k] = 1;
  var p = on ? del('ticks?kind=eq.routine&ref=eq.' + ref + '&day=eq.' + day + '&key=eq.' + enc(key)) : upsert('ticks?on_conflict=kind,ref,day,key', { kind: 'routine', ref: ref, day: day, key: key });
  return p.catch(function (e) { if (on) D.ticks[k] = 1; else delete D.ticks[k]; fail(e); render(); });
}

/* ---------- savings pots maths ---------- */
function potCalc(p) {
  var t = today(), wk = monday(t), dl = p.deadline, start = p.start_date;
  var target = +p.target, bal = +p.balance, sb = p.start_balance == null ? bal : +p.start_balance;
  var totalWeeks = Math.max(1, Math.ceil((diffDays(monday(start), dl) + 1) / 7));
  var pace = Math.max(0, (target - sb) / totalWeeks);
  var mine = D.entries.filter(function (e) { return e.pot_id === p.id; });
  var thisWk = mine.filter(function (e) { return e.week_start === wk; }).reduce(function (s, e) { return s + +e.amount; }, 0);
  var hasThis = mine.some(function (e) { return e.week_start === wk; });
  var weeksDone = Math.max(0, Math.floor(diffDays(monday(start), wk) / 7));
  var expected = Math.min(target, sb + pace * weeksDone);
  var before = bal - thisWk;
  var short = expected - before;
  var weeksLeft = Math.max(1, Math.ceil((diffDays(wk, dl) + 1) / 7));
  var num = short > 0.5 ? pace + short / Math.min(4, weeksLeft) : pace;
  num = Math.ceil(Math.min(num, Math.max(0, target - before)));
  return { pace: pace, monthly: pace * 52 / 12, num: num, short: short > 0.5 ? short : 0, ahead: short < -0.5 ? -short : 0, weeksLeft: weeksLeft, pct: Math.max(0, Math.min(1, bal / target)), left: Math.max(0, target - bal), hasThis: hasThis, thisWk: thisWk, done: bal >= target, passed: t > dl, history: mine.slice(0, 8) };
}
function weekTotal() {
  return D.pots.reduce(function (s, p) { var c = potCalc(p); return s + (c.done || c.passed ? 0 : Math.max(0, c.num - c.thisWk)); }, 0);
}

/* ---------- passkeys (Face ID / Touch ID) ---------- */
function pkSupported() { return !!(window.PublicKeyCredential && navigator.credentials); }
function pkLogin() {
  return fn('hq-auth', { action: 'pk-login-options' }).then(function (o) {
    var op = o.options;
    return navigator.credentials.get({ publicKey: { challenge: b64u.from(op.challenge), rpId: op.rpId, timeout: op.timeout, userVerification: op.userVerification, allowCredentials: [] } }).then(function (c) {
      var r = c.response;
      return fn('hq-auth', { action: 'pk-login', challenge_id: o.challenge_id, credential: { id: c.id, rawId: b64u.to(c.rawId), type: c.type, clientExtensionResults: c.getClientExtensionResults ? c.getClientExtensionResults() : {}, authenticatorAttachment: c.authenticatorAttachment || undefined, response: { clientDataJSON: b64u.to(r.clientDataJSON), authenticatorData: b64u.to(r.authenticatorData), signature: b64u.to(r.signature), userHandle: r.userHandle ? b64u.to(r.userHandle) : undefined } } });
    });
  }).then(function (j) { return j.session; });
}
function deviceName() { var u = navigator.userAgent; return /iPhone/.test(u) ? 'iPhone' : /iPad/.test(u) ? 'iPad' : /Macintosh/.test(u) ? 'Mac' : /Android/.test(u) ? 'Android phone' : 'This device'; }
function pkRegister() {
  return fn('hq-auth', { action: 'pk-reg-options' }).then(function (o) {
    var op = o.options;
    var pk = Object.assign({}, op, { challenge: b64u.from(op.challenge), user: Object.assign({}, op.user, { id: b64u.from(op.user.id) }), excludeCredentials: (op.excludeCredentials || []).map(function (c) { return Object.assign({}, c, { id: b64u.from(c.id) }); }) });
    delete pk.hints;
    return navigator.credentials.create({ publicKey: pk }).then(function (c) {
      var r = c.response;
      return fn('hq-auth', { action: 'pk-reg', challenge_id: o.challenge_id, name: deviceName(), credential: { id: c.id, rawId: b64u.to(c.rawId), type: c.type, clientExtensionResults: c.getClientExtensionResults ? c.getClientExtensionResults() : {}, authenticatorAttachment: c.authenticatorAttachment || undefined, response: { clientDataJSON: b64u.to(r.clientDataJSON), attestationObject: b64u.to(r.attestationObject), transports: r.getTransports ? r.getTransports() : [] } } });
    });
  });
}

/* ---------- sign in ---------- */
var faceIcon = '<svg viewBox="0 0 24 24"><path d="M4 8V6a2 2 0 0 1 2-2h2M16 4h2a2 2 0 0 1 2 2v2M20 16v2a2 2 0 0 1-2 2h-2M8 20H6a2 2 0 0 1-2-2v-2M9 9v1M15 9v1M12 9v4h-1M9.5 16a4 4 0 0 0 5 0"/></svg>';
function siExtra() { $('#siExtra').innerHTML = ''; }
function pinCells(id) {
  return '<label class="si-pin"><input id="' + id + '" type="password" inputmode="numeric" pattern="[0-9]*" maxlength="6" autocomplete="off" aria-label="PIN"><div class="si-cells">' + '<i></i><i></i><i></i><i></i><i></i><i></i></div></label>';
}
function wirePin(id, done) {
  var inp = $('#' + id), cells = $$('i', inp.parentNode);
  var paint = function () { var n = inp.value.length; cells.forEach(function (c, i) { c.classList.toggle('on', i < n); c.classList.toggle('cur', i === Math.min(n, 5)); }); };
  inp.addEventListener('input', function () { inp.value = inp.value.replace(/\D/g, '').slice(0, 6); paint(); if (inp.value.length === 6) done(inp.value); });
  paint();
  return inp;
}
function shake(msg) { var c = $('#siCard'); $('#siErr') && ($('#siErr').textContent = msg || ''); c.classList.remove('shake'); void c.offsetWidth; c.classList.add('shake'); }
function signedIn(sess) { setS(sess); $('#signin').classList.add('ok'); setTimeout(function () { $('#signin').hidden = true; $('#signin').classList.remove('ok'); if (isViewer()) openDirect(); else bootIn(); }, 280); }
function showSignin() {
  $('#app').hidden = true; $('#micFab').hidden = true; $('#boot').hidden = true;
  $('#signin').hidden = false;
  $('#siBody').innerHTML = '<div class="empty">One moment...</div>';
  if (D.settings) $('#siMotto').textContent = D.settings.motto;
  siExtra();
  document.body.classList.remove('viewonly');
  if (ON('viewer') && viewLink()) return renderViewer();
  fn('hq-auth', { action: 'status' }).then(function (st) { if (!st.ready) renderSetup(); else renderUnlock(st); })
    .catch(function () { renderUnlock({ ready: true, passkeys: 0 }); });
}
function renderUnlock(st) {
  var face = st.passkeys > 0 && pkSupported();
  $('#siBody').innerHTML =
    (face ? '<button class="si-face" id="siFace">' + faceIcon + 'Unlock with Face ID</button><div class="si-or">or your PIN</div>' : '<span class="si-lb">Your PIN</span>') +
    pinCells('siPin') + '<div class="si-err" id="siErr">' + (st.locked ? 'Locked for a few minutes after too many tries.' : '') + '</div>' +
    '<div class="si-hint">Forgotten your PIN? Message Jack and he will reset it.</div>';
  var busy = false;
  var inp = wirePin('siPin', function (pin) {
    if (busy) return; busy = true;
    fn('hq-auth', { action: 'pin', pin: pin }).then(function (j) { signedIn(j.session); })
      .catch(function (e) { busy = false; inp.value = ''; inp.dispatchEvent(new Event('input')); shake(e.message); });
  });
  if (face) {
    var go = function () {
      $('#siErr').textContent = '';
      pkLogin().then(signedIn).catch(function (e) { if (e && e.name === 'NotAllowedError') return; if (e && e.status) shake(e.message); });
    };
    $('#siFace').addEventListener('click', go);
    setTimeout(go, 250); // opens straight away when the app opens; the button is there if the phone wants a tap first
  } else setTimeout(function () { inp.focus(); }, 200);
}
function renderViewer() {
  var v = viewLink(), msg = GRN.viewMsg || ''; GRN.viewMsg = '';
  $('#siBody').innerHTML = '<p class="si-hello">George\'s HQ</p><span class="si-lb">The 6 number code George gave you</span>' + pinCells('siPin') +
    '<div class="si-err" id="siErr">' + esc(msg) + '</div><div class="si-hint">Lost the code? Ask George for a new one.</div>' +
    '<button class="linkb si-alt" id="siNotV" style="margin-top:14px">Are you George? Sign in with your PIN</button>';
  var busy = false;
  var inp = wirePin('siPin', function (code) {
    if (busy) return; busy = true;
    fn('hq-auth', { action: 'viewer-login', id: v.id, key: v.key, code: code }).then(function (j) { signedIn(j.session); })
      .catch(function (e) { busy = false; inp.value = ''; inp.dispatchEvent(new Event('input')); shake(e.message); });
  });
  $('#siNotV').addEventListener('click', function () { localStorage.removeItem(VKEY); showSignin(); });
  setTimeout(function () { inp.focus(); }, 200);
}
function renderSetup() {
  $('#siBody').innerHTML = '<p class="si-hello">Welcome, George</p>' +
    '<span class="si-lb">Setup code</span><input class="si-in" id="suCode" autocomplete="off" autocapitalize="characters" placeholder="e.g. GRN-XXXX-XXXX">' +
    '<span class="si-lb">Choose a 6 digit PIN</span><input class="si-in" id="suPin" type="password" inputmode="numeric" maxlength="6" autocomplete="new-password">' +
    '<span class="si-lb">Type it again</span><input class="si-in" id="suPin2" type="password" inputmode="numeric" maxlength="6" autocomplete="new-password">' +
    '<div class="si-err" id="siErr"></div><button class="si-go" id="suGo">Open my HQ</button>' +
    '<div class="si-hint">Next you can turn on Face ID, so you rarely need the PIN.</div>';
  $('#suGo').addEventListener('click', function () {
    var code = $('#suCode').value.trim(), a = $('#suPin').value, b = $('#suPin2').value;
    if (!/^\d{6}$/.test(a)) return shake('Your PIN needs to be 6 numbers.');
    if (a !== b) return shake('The two PINs do not match.');
    if (/^(\d)\1{5}$/.test(a) || a === '123456' || a === '654321') return shake('Pick a PIN that is harder to guess.');
    $('#suGo').disabled = true;
    fn('hq-auth', { action: 'setup', code: code, pin: a }).then(function (j) { sessionStorage.setItem('grn.offerFace', '1'); signedIn(j.session); })
      .catch(function (e) { $('#suGo').disabled = false; shake(e.message); });
  });
}
function lock() {
  if (S) { var t = S.access_token; fetch(SB + '/auth/v1/logout?scope=local', { method: 'POST', headers: { apikey: KEY, Authorization: 'Bearer ' + t } }).catch(function () {}); }
  setS(null); GRN.viewer = null;
  showSignin();
}
var hiddenAt = 0;
document.addEventListener('visibilitychange', function () {
  if (document.hidden) hiddenAt = Date.now();
  else if (S && hiddenAt && Date.now() - hiddenAt > LOCK_AFTER) lock();
});

/* ---------- load-in ---------- */
function greet() { var h = L(new Date()).h; return h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening'; }
var bootReady = true, bootWant = false;
function bootIn() {
  bootReady = false; bootWant = false; $('#btGo').textContent = 'Open my HQ';
  $('#boot').hidden = false;
  $('#btHello').innerHTML = greet() + ', <span class="nm">George</span>';
  $('#btClock').textContent = dname(today(), { weekday: 'short', day: 'numeric', month: 'short' }) + ' · ' + nowHm();
  $('#btLines').innerHTML = '<li class="bt-line"><span class="bt-ix">01</span><span>Loading your day...</span><i class="bt-dot"></i></li>'; $('#btQuote').innerHTML = '';
  var prog = $('#btProg'); prog.style.transition = 'none'; prog.style.transform = 'scaleX(0)';
  loadAll().then(function () {
    bootReady = true; if (bootWant) return openApp();
    var t = today(), bl = blocksFor(t), nx = nextBlock(t, bl), w = D.wx, wk = weekTotal(), q = quoteOfDay();
    var mins = D.tasks.reduce(function (s, x) { return s + x.minutes; }, 0);
    var lines = [
      ['ok', nx ? 'Next up: <span class="bt-n">' + esc(nx.title) + '</span> at ' + nx.start + '. ' + bl.length + ' blocks today.' : (bl.length ? 'All ' + bl.length + ' blocks done for today.' : 'Nothing planned yet. Add your day in the calendar.')]
    ];
    GRN.bootLines.forEach(function (f) { try { var l = f(t); if (l) lines.push(l); } catch (e) { console.error(e); } });
    if (ON('weather')) lines.push(w && w.now ? [w.tone === 'warn' ? 'warn' : 'ok', '<span class="bt-n">' + w.now.temp + '°</span> ' + esc(w.now.text.toLowerCase()) + ' at the workshop, high ' + w.today.hi + '°. ' + esc(String(w.line).replace('Dry all day', 'Dry in working hours'))] : ['warn', 'Weather is not loading right now.']);
    lines.push([D.tasks.length ? 'warn' : 'ok', D.tasks.length ? '<span class="bt-n">' + D.tasks.length + '</span> action' + (D.tasks.length === 1 ? '' : 's') + ' to fit in, about ' + dur(mins) + '.' : 'Nothing waiting to fit in.']);
    if (ON('pots') && D.pots.length) { var pd = potsDue(); lines.push([pd ? 'warn' : 'ok', pd ? 'Savings: <span class="bt-n">' + pd + '</span> pot' + (pd === 1 ? '' : 's') + ' to top up this week.' : 'Savings are on track this week.']); }
    lines = lines.slice(0, 6);
    $('#btQuote').innerHTML = esc(q[0]) + '<small>' + esc(q[1]) + '</small>';
    $('#btLines').innerHTML = lines.map(function (l, i) { return '<li class="bt-line" data-s="' + l[0] + '"><span class="bt-ix">0' + (i + 1) + '</span><span>' + l[1] + '</span><i class="bt-dot"></i></li>'; }).join('');
    requestAnimationFrame(function () { prog.style.transition = 'transform 7s linear'; prog.style.transform = 'scaleX(1)'; });
    bootT = setTimeout(openApp, 7000);
  }).catch(function (e) { bootReady = true; fail(e); bootT = setTimeout(openApp, 1500); });
}
var bootT;
function openApp() {
  if (!bootReady) { bootWant = true; $('#btGo').textContent = 'Opening...'; return; }
  clearTimeout(bootT);
  if (!S) return;
  $('#boot').hidden = true; appOn(false);
  requestAnimationFrame(function () { $('#app').classList.add('show'); });
  if (!location.hash) history.replaceState(null, '', '#today');
  render();
  if (sessionStorage.getItem('grn.offerFace') && pkSupported()) { sessionStorage.removeItem('grn.offerFace'); offerFace(); }
}
$('#btGo').addEventListener('click', openApp);
$('#boot').addEventListener('click', function (e) { if (e.target.closest('.bt-line')) openApp(); });

/* ---------- shell ---------- */
var PG = {}, NAV = [], GROUPS = ['', 'Money', 'Work', 'Life', 'Insight', 'System'];
function ON(k) { return !window.GRN_ON || window.GRN_ON.indexOf(k) >= 0; }
// after: put this page straight after another one in the menus (George, 27 Dec: Mindset under Today).
function page(key, title, icon, f, group, after) { if (!ON(key)) return; if (!PG[key]) { var at = after ? NAV.indexOf(after) : -1; if (at >= 0) NAV.splice(at + 1, 0, key); else NAV.push(key); } PG[key] = { t: title, i: icon, f: f, g: group || '' }; }
page('today', 'Today', '<path d="M3 12h4l3-8 4 16 3-8h4"/>', pToday, '');
page('calendar', 'Calendar', '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>', pCal, '');
page('dump', 'Brain dump', '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/>', pDump, '');
page('pots', 'Savings', '<path d="M5 10a7 6 0 0 1 14 0v4a7 6 0 0 1-14 0zM12 4V2M9 12h6"/>', pPots, 'Money');
page('business', 'Business', '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>', pBiz, 'Work');
page('settings', 'Settings', '<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M4.9 19.1L7 17M17 7l2.1-2.1"/>', pSet, 'System');
function viewOk(k) { if (isPA()) return k === 'delegate'; return k === 'today' || (GRN.viewPages ? GRN.viewPages().indexOf(k) >= 0 : false); }
// His own menu order (27 Dec, Jack: "fully customizable ... drag and drop"). Saved in his account as the 'nav_order'
// pref: a list of [section, group]. Groups keep their fixed order and headings; a section can sit in any group.
// Sections missing from the saved list (new ones) keep their default group and go at the end of it.
function navList() {
  var sv = GRN.pref ? GRN.pref('nav_order') : null, mine = [], seen = {}, res = [];
  if (sv && sv.length) sv.forEach(function (x) { if (x && PG[x[0]] && !seen[x[0]] && GROUPS.indexOf(x[1]) >= 0) { seen[x[0]] = 1; mine.push({ k: x[0], g: x[1] }); } });
  var rest = NAV.filter(function (k) { return !seen[k]; }).map(function (k) { return { k: k, g: PG[k].g }; });
  GROUPS.forEach(function (g) { mine.concat(rest).forEach(function (x) { if (x.g === g) res.push(x); }); });
  return res;
}
function navDefault() { var o = []; GROUPS.forEach(function (g) { NAV.forEach(function (k) { if (PG[k].g === g) o.push({ k: k, g: g }); }); }); return o; }
function navShown() { var l = navList(); return isViewer() ? l.filter(function (x) { return viewOk(x.k); }) : l; }
function navKeys() { return navShown().map(function (x) { return x.k; }); }
function route() { var h = (location.hash || '#today').slice(1).split('/')[0]; if (isViewer() && !viewOk(h)) return isPA() ? 'delegate' : 'today'; return PG[h] ? h : 'today'; }
function shell(r) {
  var bd = { calendar: D.tasks.length || '', reviews: GRN.alertCount ? GRN.alertCount() || '' : '' };
  var shown = navShown();
  $('#nav').innerHTML = GROUPS.map(function (g) {
    var ks = shown.filter(function (x) { return x.g === g; }).map(function (x) { return x.k; }); if (!ks.length) return '';
    return (g ? '<div class="nav-g">' + g + '</div>' : '') + ks.map(function (k) { var p = PG[k]; return '<a class="nav' + (k === r ? ' on' : '') + '" href="#' + k + '"><svg viewBox="0 0 24 24">' + p.i + '</svg>' + p.t + (bd[k] ? '<span class="bdg">' + bd[k] + '</span>' : '') + '</a>'; }).join('');
  }).join('') + (isViewer() || !GRN.menuBox ? '' : '<a class="nav-arr" href="#settings/menu">Change the menu order</a>');
  $('#mnav').innerHTML = shown.map(function (x) { var k = x.k; return '<a class="' + (k === r ? 'on' : '') + '" href="#' + k + '">' + PG[k].t + '</a>'; }).join('');
  var on = $('#mnav a.on'); if (on && on.scrollIntoView) on.scrollIntoView({ block: 'nearest', inline: 'center' });
  var w = D.wx; $('#sideWx').textContent = w && w.now ? w.now.temp + '° ' + w.now.text + ', ' + w.place : '';
}
function tickClock() { $('#clk').textContent = nowHm(); $('#clkD').textContent = dname(today(), { weekday: 'short', day: 'numeric', month: 'short' }) + ' · London'; }
setInterval(function () { if (!$('#app').hidden) { tickClock(); if (route() === 'today') { var el = $('#dpList'); if (el && el.dataset.at !== nowHm().slice(0, 4)) render(); } } }, 20000);
function head(small, title) { $('#phSmall').textContent = small; $('#phTitle').innerHTML = title; }
function render() {
  if ($('#app').hidden) return;
  var r = route(); shell(r); tickClock();
  var pg = $('#page'); pg.className = 'page';
  PG[r].f(pg);
  void pg.offsetWidth; pg.classList.add('settled');
}
window.addEventListener('hashchange', function () { closeDrawer(); render(); window.scrollTo(0, 0); });

/* ---------- drawer ---------- */
function openDrawer(html, wire) {
  $('#drawer').classList.remove('lp-open');
  $('#drawer').innerHTML = '<button class="x" data-x>×</button>' + html;
  $('#drawer').hidden = false; $('#drawerBg').hidden = false;
  $('#drawer [data-x]').addEventListener('click', closeDrawer);
  if (wire) wire($('#drawer'));
}
function closeDrawer() { $('#drawer').classList.remove('lp-open'); $('#drawer').hidden = true; $('#drawerBg').hidden = true; $('#drawer').innerHTML = ''; }
$('#drawerBg').addEventListener('click', closeDrawer);
function areaPicker(cur) { return '<div class="areas" data-areas>' + AREAS.map(function (a) { return '<button type="button" data-a="' + a + '" style="--c:' + AC[a] + '" class="' + (a === cur ? 'on' : '') + '">' + a + '</button>'; }).join('') + '</div>'; }
function wireAreas(root) { $$('[data-areas] button', root).forEach(function (b) { b.addEventListener('click', function () { $$('button', b.parentNode).forEach(function (x) { x.classList.toggle('on', x === b); }); }); }); }
function pickedArea(root) { var b = $('[data-areas] button.on', root); return b ? b.dataset.a : 'Personal'; }

/* ---------- TODAY ---------- */
// Move for an hour: since 29 Dec any number of these can be on for the day, saved as 'Gym, Sauna'. A day saved before then holds one word, which reads the same way.
var MOVES = ['Gym', 'Swim', 'Sauna', 'Walk'];
function moveList(v) { return String(v || '').split(',').map(function (s) { return s.trim(); }).filter(Boolean); }
GRN.moveList = moveList;
var moveSeq = 0;
var arrange = false;
function pToday(pg) {
  if (isViewer() && GRN.viewToday) return GRN.viewToday(pg);
  var t = today(), bl = blocksFor(t), nx = nextBlock(t, bl), w = D.wx, dd = D.days[t] || {}, q = quoteOfDay(), mv = moveList(dd.move_kind);
  head(dname(t), greet() + ', <em>George</em>');
  var morning = bl.filter(function (b) { return b.kind === 'routine'; })[0];
  var wk = weekTotal(), mins = D.tasks.reduce(function (s, x) { return s + x.minutes; }, 0);
  var doneN = bl.filter(function (b) { return b.done; }).length;
  var kp = '<a class="kpi hi" href="#calendar" data-caltoday style="text-decoration:none;color:inherit"><small>Next up</small><b style="font-size:24px">' + (nx ? esc(nx.title) : 'All done') + '</b><em>' + (nx ? nx.start + ' to ' + nx.end : 'Nothing left on today') + '</em></a>' +
    '<a class="kpi" href="#calendar" data-caltoday style="text-decoration:none;color:inherit"><small>Today</small><b>' + doneN + '<span> / ' + bl.length + '</span></b><em>blocks ticked off</em></a>' +
    (ON('pots') ? '<a class="kpi" href="#pots" style="text-decoration:none;color:inherit"><small>Savings this week</small><b>' + (D.pots.length ? potsDue() + '<span> / ' + D.pots.length + '</span>' : '·') + '</b><em>' + (D.pots.length ? (potsDue() ? 'pots to top up' : 'on track, nothing due') : 'Set up your pots') + '</em></a>' : '') +
    '<a class="kpi" href="#calendar" style="text-decoration:none;color:inherit"><small>To fit in</small><b>' + D.tasks.length + '</b><em>' + (D.tasks.length ? 'about ' + dur(mins) + ' of actions' : 'nothing waiting') + '</em></a>' +
    GRN.kpis.map(function (f) { try { return f(); } catch (e) { console.error(e); return ''; } }).join('');
  var kn = (kp.match(/class="kpi[ "]/g) || []).length;
  var B = {
    goal: { col: 'l', h: '<div class="box-h"><h2>Goal for the day</h2></div><div class="goal"><input class="in" id="goalIn" maxlength="200" placeholder="The one thing that makes today a win" value="' + esc(dd.goal || '') + '"><button class="btn" id="goalSave">Save</button></div>' },
    plan: { col: 'l', h: '<div class="box-h"><h2>Day plan <span>' + bl.length + ' blocks</span></h2><div class="r"><a class="btn ghost sm" href="#calendar">Calendar</a></div></div>' + allDayChips(t) + '<div class="dp-list" id="dpList" data-at="' + nowHm().slice(0, 4) + '">' + (bl.length ? bl.map(function (b) { return dpRow(b, t, nx); }).join('') : '<div class="empty">Nothing planned yet. Open the calendar to add blocks.</div>') + '</div>' },
    weather: !ON('weather') ? null : { col: 'r', h: '<div class="box-h"><h2>Weather <span>' + esc(w ? w.place : 'Colnbrook SL3 9PE') + '</span></h2></div>' + wxBox(w) },
    move: { col: 'r', h: '<div class="box-h"><h2>Move for an hour</h2>' + (mv.length ? '<div class="r"><span class="chip real">Done</span></div>' : '') + '</div><div class="moves">' + MOVES.map(function (k) { var on = mv.indexOf(k) >= 0; return '<button data-move="' + k + '" class="' + (on ? 'on' : '') + '" aria-pressed="' + on + '">' + k + '</button>'; }).join('') + '</div><p class="note" style="margin-top:10px">Any of these counts. Tap as many as you did. Tap again to undo.</p>' }
    // 2 Jan (George): the quote of the day sits at the top of Home, under One Day At A Time (GRN.tops in app5.js), not down here.
  };
  Object.keys(B).forEach(function (k) { if (!B[k]) delete B[k]; });
  GRN.boxes.forEach(function (b) { if (b.need && !ON(b.need)) return; try { B[b.key] = { col: b.col, h: b.html(), wire: b.wire }; } catch (e) { console.error(e); } });
  var lay = GRN.layout ? GRN.layout() : null;
  var cols = { l: [], r: [] };
  if (lay) ['l', 'r'].forEach(function (c) { (lay[c] || []).forEach(function (k) { if (B[k] && cols.l.indexOf(k) < 0 && cols.r.indexOf(k) < 0) cols[c].push(k); }); });
  var def = ['briefing', 'diary', 'goal', 'plan', 'reset', 'payments', 'alerts', 'weather', 'news', 'mindset', 'move', 'networth', 'habits'];
  def.concat(Object.keys(B)).forEach(function (k) { if (B[k] && cols.l.indexOf(k) < 0 && cols.r.indexOf(k) < 0) cols[B[k].col].push(k); });
  var boxHtml = function (k, c, i, n) {
    var ctl = arrange ? '<div class="arr"><button data-mv="' + k + '" data-d="-1"' + (i === 0 ? ' disabled' : '') + '>↑</button><button data-mv="' + k + '" data-d="1"' + (i === n - 1 ? ' disabled' : '') + '>↓</button><button data-sw="' + k + '">' + (c === 'l' ? '→' : '←') + '</button></div>' : '';
    return '<div class="box' + (arrange ? ' arranging' : '') + '" data-box="' + k + '">' + ctl + B[k].h + '</div>';
  };
  var tops = GRN.tops.filter(function (x) { return !x.need || ON(x.need); }).map(function (x) { try { return x.html(); } catch (e) { console.error(e); return ''; } }).join('');
  pg.innerHTML = tops + '<div class="kpis k' + kn + '">' + kp + '</div><div class="today-tools"><button class="linkb" id="arrBtn">' + (arrange ? 'Done arranging' : 'Arrange') + '</button></div><div class="dash"><div class="col">' + cols.l.map(function (k, i) { return boxHtml(k, 'l', i, cols.l.length); }).join('') + '</div><div class="col">' + cols.r.map(function (k, i) { return boxHtml(k, 'r', i, cols.r.length); }).join('') + '</div></div>';
  $('#arrBtn').addEventListener('click', function () { arrange = !arrange; render(); });
  $$('[data-mv]', pg).forEach(function (b) { b.addEventListener('click', function () { var c = cols.l.indexOf(b.dataset.mv) >= 0 ? 'l' : 'r', a = cols[c], i = a.indexOf(b.dataset.mv), j = i + +b.dataset.d; if (j < 0 || j >= a.length) return; a.splice(j, 0, a.splice(i, 1)[0]); GRN.saveLayout(cols).then(render); }); });
  $$('[data-sw]', pg).forEach(function (b) { b.addEventListener('click', function () { var k = b.dataset.sw, c = cols.l.indexOf(k) >= 0 ? 'l' : 'r', o = c === 'l' ? 'r' : 'l'; cols[c].splice(cols[c].indexOf(k), 1); cols[o].unshift(k); GRN.saveLayout(cols).then(render); }); });
  if ($('#goalSave')) $('#goalSave').addEventListener('click', function () {
    var v = $('#goalIn').value.trim(); var btn = this; btn.disabled = true;
    upsert('days?on_conflict=day', { day: t, goal: v || null }).then(function (r) { D.days[t] = r[0]; toast('Goal saved'); if (morning && v && morning.items.indexOf('Goal for the day') >= 0 && !D.ticks[tickKey(morning.id, t, 'Goal for the day')]) toggleTick(morning.id, t, 'Goal for the day').then(render); })
      .catch(fail).then(function () { btn.disabled = false; });
  });
  if ($('#goalIn')) $('#goalIn').addEventListener('keydown', function (e) { if (e.key === 'Enter') $('#goalSave').click(); });
  $$('[data-move]', pg).forEach(function (b) {
    b.addEventListener('click', function () {
      var k = b.dataset.move, cur = moveList((D.days[t] || {}).move_kind), was = cur.indexOf(k) >= 0;
      var nx = was ? cur.filter(function (x) { return x !== k; }) : cur.concat([k]);
      nx.sort(function (a, c) { var i = MOVES.indexOf(a), j = MOVES.indexOf(c); return (i < 0 ? 99 : i) - (j < 0 ? 99 : j); });
      b.classList.toggle('on', !was); b.setAttribute('aria-pressed', !was);
      // Held on the page straight away, so two quick taps both count; only the newest save's answer is used.
      var row = { day: t, move_kind: nx.length ? nx.join(', ') : null, move_minutes: nx.length ? 60 : null }, seq = ++moveSeq;
      D.days[t] = Object.assign({}, D.days[t] || {}, row);
      upsert('days?on_conflict=day', row).then(function (r) { if (seq !== moveSeq) return; D.days[t] = r[0]; render(); toast(was ? k + ' removed' : k + ' logged'); }).catch(function (e) { if (seq === moveSeq) loadDays().then(render, render); fail(e); });
    });
  });
  wireDayPlan(pg, t); wireAllDay(pg);
  GRN.tops.forEach(function (x) { if (x.wire && (!x.need || ON(x.need))) try { x.wire(pg); } catch (e) { console.error(e); } });
  Object.keys(B).forEach(function (k) { if (B[k].wire && $('[data-box="' + k + '"]', pg)) try { B[k].wire($('[data-box="' + k + '"]', pg)); } catch (e) { console.error(e); } });
}
function wxBox(w) {
  if (!w || !w.now) return '<div class="empty">Weather is not loading right now.</div>';
  return '<div class="wx"><div class="t">' + w.now.temp + '°</div><div class="d"><b>' + esc(w.now.text) + '</b><br>High ' + w.today.hi + '°, low ' + w.today.lo + '° · rain ' + w.today.rain + '% · wind ' + w.today.wind + ' mph</div>' +
    '<div class="ln' + (w.tone === 'warn' ? ' warn' : '') + '">' + esc(String(w.line).replace('Dry all day', 'Dry in working hours')) + '</div></div>' + wxWeek(w);
}
// The next 7 days, one small tile each (18 Dec, George's ask). Shows only once the weather service sends days.
function wxWeek(w) {
  if (!w.days || !w.days.length) return '';
  var t = today();
  return '<div class="wx7" role="list" aria-label="Next 7 days">' + w.days.slice(0, 7).map(function (d) {
    return '<div class="wxd' + (d.rain >= 60 ? ' wet' : '') + '" role="listitem"><b>' + (d.d === t ? 'Today' : dname(d.d, { weekday: 'short' })) + '</b><span class="tx">' + esc(d.text) + '</span><span class="hl num">' + d.hi + '° <i>' + d.lo + '°</i></span><span class="rn">' + d.rain + '% rain</span></div>';
  }).join('') + '</div>';
}
function dpRow(b, day, nx) {
  var isNext = nx && nx.kind === b.kind && nx.id === b.id;
  var sub = b.kind === 'routine' ? (b.items.length ? '<span class="progress">' + b.ticked + ' of ' + b.items.length + ' done</span>' : '') + ' <span class="chip">Fixed</span>' : '';
  var items = b.kind === 'routine' && b.items.length && (isNext || (b.ticked > 0 && !b.done)) ? '<div class="rt-items ex">' + b.items.map(function (it) { var on = D.ticks[tickKey(b.id, day, it)]; return '<button class="rt-item' + (on ? ' on' : '') + '" data-ri="' + esc(it) + '" data-rid="' + b.id + '"><i></i>' + esc(it) + '</button>'; }).join('') + '</div>' : '';
  return '<div class="dpr' + (b.done ? ' done' : '') + (isNext ? ' next' : '') + (b.kind === 'routine' ? ' fixed' : '') + '" data-k="' + b.kind + '" data-id="' + b.id + '">' +
    '<div class="tm num">' + b.start + '</div><div><div class="tt">' + esc(b.title) + '</div><div class="mt">' + (isNext ? '<span class="nx">Next</span>' : '') + tag(b.area) + sub + '</div></div>' +
    '<button class="tick" data-tick aria-label="Done"><svg viewBox="0 0 24 24"><path d="M5 12l5 5 9-11"/></svg></button>' + items + '</div>';
}
function wireDayPlan(pg, day) {
  $$('.dpr [data-tick]', pg).forEach(function (bt) {
    bt.addEventListener('click', function () {
      var row = bt.closest('.dpr'), id = row.dataset.id, k = row.dataset.k;
      if (k === 'event') {
        var e = D.events.filter(function (x) { return x.id === id; })[0]; var v = !e.done; e.done = v; render();
        if (e.rep) {   // one date of a repeating block: ticked on its own, the others stay
          var rr = repRec(e.rep); if (!rr) return; var dd = Object.assign({}, rr.data), dn = Object.assign({}, dd.done || {}); if (v) dn[e.rday] = new Date().toISOString(); else delete dn[e.rday]; dd.done = dn;
          saveRepeat(rr.id, dd).then(render).catch(function (er) { fail(er); refreshRepeats(); render(); });
          return;
        }
        patch('events?id=eq.' + id, { done: v }).catch(function (er) { e.done = !v; fail(er); render(); });
      } else {
        var r = D.routines.filter(function (x) { return x.id === id; })[0], items = r.items || [];
        if (!items.length) { toggleTick(id, day, '_done').then(render); render(); return; }
        var all = items.every(function (it) { return D.ticks[tickKey(id, day, it)]; });
        Promise.all(items.filter(function (it) { return !!D.ticks[tickKey(id, day, it)] === all; }).map(function (it) { return toggleTick(id, day, it); })).then(render);
        render();
      }
    });
  });
  $$('[data-ri]', pg).forEach(function (b) { b.addEventListener('click', function () { toggleTick(b.dataset.rid, day, b.dataset.ri); render(); }); });
  $$('.dpr', pg).forEach(function (row) {
    row.addEventListener('click', function (e) {
      if (e.target.closest('[data-tick],[data-ri]')) return;
      if (row.dataset.k === 'event') editEvent(D.events.filter(function (x) { return x.id === row.dataset.id; })[0]);
      else routineDrawer(row.dataset.id, day);
    });
  });
}
function routineDrawer(id, day) {
  var r = D.routines.filter(function (x) { return x.id === id; })[0];
  var draw = function () {
    openDrawer('<h3>' + esc(r.title) + '</h3><p class="note" style="margin-bottom:14px">' + dname(day) + ', ' + r.start_time.slice(0, 5) + ' to ' + r.end_time.slice(0, 5) + '. Fixed every ' + daysText(r.days) + '.</p>' +
      (r.items.length ? '<div class="rt-items">' + r.items.map(function (it) { var on = D.ticks[tickKey(r.id, day, it)]; return '<button class="rt-item' + (on ? ' on' : '') + '" data-ri="' + esc(it) + '"><i></i>' + esc(it) + '</button>'; }).join('') + '</div>' : '<p class="note">No checklist on this block. Tick it off on Today.</p>') +
      '<p class="note" style="margin-top:16px">Change the time or the list in <a class="linkb" href="#settings">Settings</a>.</p>', function (dr) {
      $$('[data-ri]', dr).forEach(function (b) { b.addEventListener('click', function () { toggleTick(r.id, day, b.dataset.ri); b.classList.toggle('on'); render(); }); });
    });
  };
  draw();
}
function daysText(ds) { if (ds.length === 7) return 'day'; var n = ['', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']; if (ds.join() === '1,2,3,4,5') return 'weekday'; return ds.map(function (d) { return n[d]; }).join(', '); }

/* ---------- CALENDAR ---------- */
var cal = { view: null, day: null };
function calDays() { if (!cal.day) cal.day = today(); if (!cal.view) cal.view = window.innerWidth < 760 ? 'day' : 'week'; if (cal.view === 'day') return [cal.day]; var m = monday(cal.day), out = []; for (var i = 0; i < 7; i++) out.push(addDays(m, i)); return out; }
// George, 22 Dec: "a tab that says today, weekly and month... click the today and I can see just today".
function calTabs(attr) {
  var t = today();
  return '<div class="seg calv" role="tablist" aria-label="Calendar view">' + [['day', 'Today'], ['week', 'Week'], ['month', 'Month'], ['year', 'Year']].map(function (v) {
    var on = v[0] === 'day' ? cal.view === 'day' && cal.day === t : cal.view === v[0];
    return '<button type="button" role="tab" data-' + attr + '="' + v[0] + '" aria-selected="' + on + '" class="' + (on ? 'on' : '') + '">' + v[1] + '</button>';
  }).join('') + '</div>';
}
function calNow(view) { return view === 'day' ? '' : '<button class="btn ghost sm" data-nav="0">' + ({ week: 'This week', month: 'This month', year: 'This year' }[view] || 'Today') + '</button>'; }
function pCal(pg) {
  if (!cal.view) calDays();
  if (GRN.views[cal.view]) { if (!cal.day) cal.day = today(); return GRN.views[cal.view](pg); }
  var days = calDays(), t = today();
  head(cal.view === 'week' ? 'Week of ' + dname(days[0], { day: 'numeric', month: 'long' }) : dname(days[0]), 'Calendar');
  pg.innerHTML = '<div class="empty">Loading...</div>';
  ensureEvents(days[0], addDays(days[days.length - 1], 1)).then(function () { drawCal(pg, days, t); }).catch(fail);
}
function lanes(list) {
  var cols = [];
  list.forEach(function (b) { var s = toMin(b.start), placed = false; for (var i = 0; i < cols.length; i++) { if (cols[i] <= s) { b.lane = i; cols[i] = toMin(b.end); placed = true; break; } } if (!placed) { b.lane = cols.length; cols.push(toMin(b.end)); } });
  list.forEach(function (b) { var s = toMin(b.start), e = toMin(b.end); b.lanes = Math.max.apply(null, list.filter(function (o) { return toMin(o.start) < e && toMin(o.end) > s; }).map(function (o) { return o.lane + 1; })); });
}
function drawCal(pg, days, t) {
  var ph = 52, hrs = H1 - H0;
  var hdr = '<div class="cal-hd corner"></div>' + days.map(function (d) { return '<div class="cal-hd' + (d === t ? ' today' : '') + '"><small>' + dname(d, { weekday: 'short' }) + '</small><b>' + Number(d.slice(8)) + '</b>' + allDayChips(d) + '</div>'; }).join('');
  var times = '<div class="cal-times" style="height:' + hrs * ph + 'px">' + Array.from({ length: hrs }, function (_, i) { return '<span style="top:' + i * ph + 'px">' + String(H0 + i).padStart(2, '0') + ':00</span>'; }).join('') + '</div>';
  var cols = days.map(function (d) {
    var bl = blocksFor(d).filter(function (b) { return toMin(b.end) > H0 * 60; }); lanes(bl);
    var inner = bl.map(function (b) {
      var s = Math.max(toMin(b.start), H0 * 60), e = Math.min(Math.max(toMin(b.end), s + 15), H1 * 60);
      var top = (s - H0 * 60) / 60 * ph, h = Math.max(20, (e - s) / 60 * ph - 2), w = 100 / b.lanes;
      var short = h < 40;
      return '<div class="blk' + (b.kind === 'routine' ? ' fixed' : '') + (b.done ? ' done' : '') + (short ? ' short' : '') + '" style="--c:' + (AC[b.area] || AC.Other) + ';top:' + top + 'px;height:' + h + 'px;left:calc(' + (b.lane * w) + '% + 3px);right:auto;width:calc(' + w + '% - 6px)"' +
        (b.kind === 'event' ? ' data-drag="event" data-id="' + b.id + '" data-min="' + ((new Date(b.e.end_at) - new Date(b.e.start_at)) / 60000) + '"' : ' data-rt="' + b.id + '"') + '>' +
        '<b>' + (b.kind === 'routine' ? '<span class="lk">FIXED</span>' : '') + esc(b.title) + '</b>' + (short ? '' : '<small>' + b.start + ' to ' + b.end + '</small>') + '</div>';
    }).join('');
    var now = d === t ? (function () { var m = toMin(nowHm()); return m > H0 * 60 && m < H1 * 60 ? '<div class="nowline" style="top:' + ((m - H0 * 60) / 60 * ph) + 'px"></div>' : ''; })() : '';
    return '<div class="cal-day' + (d === t ? ' today' : '') + '" data-day="' + d + '" style="height:' + hrs * ph + 'px;--ph:' + ph + 'px">' + inner + now + '</div>';
  }).join('');
  var mins = D.tasks.reduce(function (s, x) { return s + x.minutes; }, 0);
  pg.innerHTML = '<div class="cal-tools">' + calTabs('view') + '<button class="icob" data-nav="-1" aria-label="Back">‹</button>' + calNow(cal.view) + '<button class="icob" data-nav="1" aria-label="Forward">›</button>' +
    '<span class="lab">' + (cal.view === 'week' ? dname(days[0], { day: 'numeric', month: 'short' }) + ' to ' + dname(days[6], { day: 'numeric', month: 'short' }) : dname(days[0], { weekday: 'long', day: 'numeric', month: 'short' })) + '</span>' +
    '<button class="btn sm" id="calNew" style="margin-left:auto">+ Block</button></div>' +
    '<div class="cal-wrap"><div class="cal" id="calBox"><div class="cal-in" style="--n:' + days.length + ';--ph:' + ph + 'px">' + hdr + times + cols + '</div></div>' +
    '<div class="box"><div class="box-h"><h2>To fit in <span>' + D.tasks.length + (D.tasks.length ? ' · ' + dur(mins) : '') + '</span></h2></div>' +
    '<form class="qadd" id="qadd"><input id="qaT" maxlength="120" placeholder="Add something to fit in" autocomplete="off"><div class="row" id="qaM">' + [15, 30, 60, 90].map(function (m) { return '<button type="button" class="opt' + (m === 30 ? ' on' : '') + '" data-m="' + m + '">' + dur(m) + '</button>'; }).join('') + '</div>' + areaPicker('Personal') + '<button class="btn go">Add</button></form>' +
    '<div class="tray" id="tray">' + (D.tasks.length ? D.tasks.map(function (x) { return '<div class="blk" data-drag="task" data-id="' + x.id + '" data-min="' + x.minutes + '" style="--c:' + (AC[x.area] || AC.Other) + '"><b>' + esc(x.title) + '</b><small><span>' + dur(x.minutes) + ' · ' + esc(x.area) + '</span><span><button class="trayx" data-done="' + x.id + '" title="Done" aria-label="Done: ' + esc(x.title) + '">✓</button></span></small><span class="tgo"><button type="button" data-place="' + x.id + '">Add to calendar</button>' + (GRN.toProject ? '<button type="button" data-tproj="' + x.id + '">Put in a project</button>' : '') + '</span></div>'; }).join('') : '<div class="empty">Nothing waiting. Brain dumps land here.</div>') + '</div>' +
    '<p class="hint">Needs a time? Tap Add to calendar, or drag it onto a day. Just a note? Tap Put in a project and it leaves this list.</p></div></div>';
  var box = $('#calBox'); var first = Math.max(0, (toMin(nowHm()) - H0 * 60 - 90) / 60 * ph); if (days.indexOf(t) < 0) first = (8 - H0) * ph; box.scrollTop = first;
  $$('[data-nav]', pg).forEach(function (b) { b.addEventListener('click', function () { var n = +b.dataset.nav; cal.day = n === 0 ? today() : addDays(cal.day, n * (cal.view === 'week' ? 7 : 1)); render(); }); });
  $$('[data-view]', pg).forEach(function (b) { b.addEventListener('click', function () { cal.view = b.dataset.view; if (cal.view === 'day') cal.day = today(); render(); }); });
  $('#calNew').addEventListener('click', function () { var m = Math.ceil(toMin(nowHm()) / 30) * 30; newEvent(days.indexOf(t) >= 0 ? t : days[0], toHm(Math.max(m, 8 * 60))); });
  $$('#qaM [data-m]', pg).forEach(function (b) { b.addEventListener('click', function () { $$('#qaM .opt', pg).forEach(function (x) { x.classList.toggle('on', x === b); }); }); });
  wireAreas($('#qadd'));
  $('#qadd').addEventListener('submit', function (e) {
    e.preventDefault(); var title = $('#qaT').value.trim(); if (!title) return;
    var m = +$('#qaM .opt.on').dataset.m, a = pickedArea($('#qadd'));
    post('tasks', { title: title, minutes: m, area: a }).then(function (r) { D.tasks.push(r[0]); toast('Added to To fit in'); render(); }).catch(fail);
  });
  $$('[data-done]', pg).forEach(function (b) { b.addEventListener('click', function (e) { e.stopPropagation(); var id = b.dataset.done; patch('tasks?id=eq.' + id, { status: 'done', done_at: new Date().toISOString() }).then(function () { D.tasks = D.tasks.filter(function (x) { return x.id !== id; }); toast('Done'); render(); }).catch(fail); }); });
  $$('[data-place]', pg).forEach(function (b) { b.addEventListener('click', function (e) { e.stopPropagation(); placeTask(D.tasks.filter(function (x) { return x.id === b.dataset.place; })[0]); }); });
  $$('.cal-day', pg).forEach(function (c) {
    c.addEventListener('click', function (e) {
      if (e.target !== c || dragJustEnded) return;
      var y = e.clientY - c.getBoundingClientRect().top; var m = Math.floor((H0 * 60 + y / ph * 60) / 30) * 30;
      newEvent(c.dataset.day, toHm(m));
    });
  });
  $$('[data-rt]', pg).forEach(function (b) { b.addEventListener('click', function () { routineDrawer(b.dataset.rt, b.closest('.cal-day').dataset.day); }); });
  $$('[data-drag]', pg).forEach(function (b) { b.addEventListener('pointerdown', dragStart); }); wireAllDay(pg);
}

/* drag and drop with mouse or finger */
var drag = null, dragJustEnded = false;
function dragStart(e) {
  if (e.button && e.button !== 0) return;
  if (e.target.closest('button')) return;
  var el = e.currentTarget, r = el.getBoundingClientRect();
  if (el.dataset.drag === 'event') { var ev0 = D.events.filter(function (x) { return x.id === el.dataset.id; })[0]; if (ev0 && (ev0.rrule || ev0.external || ev0.rep)) { editEvent(ev0); return; } }
  drag = { el: el, kind: el.dataset.drag, id: el.dataset.id, min: +el.dataset.min, x: e.clientX, y: e.clientY, dy: el.dataset.drag === 'event' ? e.clientY - r.top : 10, w: Math.min(r.width, 200), on: false };
  document.addEventListener('pointermove', dragMove);
  document.addEventListener('pointerup', dragEnd);
  document.addEventListener('pointercancel', dragCancel);
}
function colAt(x, y) { var el = document.elementFromPoint(x, y); return el && el.closest('.cal-day'); }
function dragMove(e) {
  if (!drag) return;
  if (!drag.on) {
    if (Math.abs(e.clientX - drag.x) + Math.abs(e.clientY - drag.y) < 7) return;
    drag.on = true;
    var g = drag.el.cloneNode(true); g.classList.add('ghost', 'drag'); g.style.width = drag.w + 'px'; g.style.height = Math.max(26, drag.min / 60 * 52) + 'px'; g.style.top = '0'; document.body.appendChild(g); drag.g = g;
    drag.el.style.opacity = '.35';
  }
  e.preventDefault();
  drag.g.style.transform = 'translate(' + (e.clientX - 16) + 'px,' + (e.clientY - drag.dy) + 'px)';
  $$('.cal-day.over').forEach(function (c) { c.classList.remove('over'); });
  drag.g.style.display = 'none'; var c = colAt(e.clientX, e.clientY); drag.g.style.display = '';
  if (c) c.classList.add('over');
}
function dragCancel() { if (drag && drag.g) drag.g.remove(); if (drag) drag.el.style.opacity = ''; drag = null; cleanDrag(); }
function cleanDrag() { document.removeEventListener('pointermove', dragMove); document.removeEventListener('pointerup', dragEnd); document.removeEventListener('pointercancel', dragCancel); $$('.cal-day.over').forEach(function (c) { c.classList.remove('over'); }); }
function dragEnd(e) {
  var d = drag; drag = null; cleanDrag();
  if (!d) return;
  if (!d.on) { // a tap, not a drag
    if (d.kind === 'event') editEvent(D.events.filter(function (x) { return x.id === d.id; })[0]);
    else placeTask(D.tasks.filter(function (x) { return x.id === d.id; })[0]);
    return;
  }
  dragJustEnded = true; setTimeout(function () { dragJustEnded = false; }, 50);
  d.g.style.display = 'none'; var c = colAt(e.clientX, e.clientY); d.g.remove(); d.el.style.opacity = '';
  if (!c) return;
  var y = e.clientY - d.dy - c.getBoundingClientRect().top;
  var m = Math.round((H0 * 60 + y / 52 * 60) / 15) * 15; m = Math.max(H0 * 60, Math.min(H1 * 60 - 15, m));
  var day = c.dataset.day, s = fromL(day, toHm(m)), en = new Date(s.getTime() + d.min * 60000);
  if (d.kind === 'event') {
    var ev = D.events.filter(function (x) { return x.id === d.id; })[0], old = [ev.start_at, ev.end_at];
    ev.start_at = s.toISOString(); ev.end_at = en.toISOString(); render();
    patch('events?id=eq.' + ev.id, { start_at: ev.start_at, end_at: ev.end_at }).then(function () { toast('Moved to ' + dname(day, { weekday: 'short' }) + ' ' + toHm(m)); })
      .catch(function (er) { ev.start_at = old[0]; ev.end_at = old[1]; fail(er); render(); });
  } else scheduleTask(D.tasks.filter(function (x) { return x.id === d.id; })[0], s, en);
}
function scheduleTask(task, s, en) {
  return post('events', { title: task.title, area: task.area, start_at: s.toISOString(), end_at: en.toISOString(), source: 'app', task_id: task.id }).then(function (r) {
    D.events.push(r[0]); D.tasks = D.tasks.filter(function (x) { return x.id !== task.id; });
    return patch('tasks?id=eq.' + task.id, { status: 'placed' });
  }).then(function () { toast('In the calendar: ' + L(s).hm); render(); }).catch(fail);
}
function placeTask(task) {
  if (!task) return;
  var d0 = today(), m = Math.ceil(toMin(nowHm()) / 15) * 15 + 15;
  openDrawer('<h3>' + esc(task.title) + '</h3>' +
    '<div class="row2"><label class="fl"><span>Day</span><input class="in" type="date" id="ptD" value="' + d0 + '"></label><label class="fl"><span>Start</span><input class="in" type="time" step="900" id="ptS" value="' + toHm(Math.min(m, 22 * 60)) + '"></label></div>' +
    '<label class="fl"><span>How long</span>' + durSel('ptM', task.minutes) + '</label>' +
    '<label class="fl"><span>Repeat</span>' + repeatSel('ptR', /^monthly\b/i.test(task.title || '') ? 'month' : /^weekly\b/i.test(task.title || '') ? 'week' : /^(yearly|annual)\b/i.test(task.title || '') ? 'year' : '') + '</label><p class="hint" id="ptRH"></p>' +
    '<div class="btns"><button class="btn" id="ptGo">Put in calendar</button>' + (GRN.toProject ? '<button class="btn ghost" data-tproj="' + task.id + '">Put in a project</button>' : '') + '<button class="btn ghost" id="ptDone">Mark done</button><button class="btn bad" id="ptDel">Delete</button></div>', function (dr) {
    wireRepeatHint(dr, 'ptR', 'ptD', 'ptRH');
    $('#ptGo', dr).addEventListener('click', function () {
      var s = fromL($('#ptD', dr).value, $('#ptS', dr).value); var mm = +$('#ptM', dr).value; task.minutes = mm; var every = $('#ptR', dr).value;
      if (every) {   // a repeating block: the repeat record, and the action leaves To fit in
        var btn = this; btn.disabled = true;
        return makeRepeat({ title: task.title, area: task.area, notes: null, start_at: s.toISOString(), end_at: new Date(s.getTime() + mm * 60000).toISOString() }, every)
          .then(function () { return patch('tasks?id=eq.' + task.id, { status: 'placed' }); })
          .then(function () { D.tasks = D.tasks.filter(function (x) { return x.id !== task.id; }); closeDrawer(); toast('In the calendar. ' + repeatHint(every, L(s).day)); render(); })
          .catch(function (e) { btn.disabled = false; fail(e); });
      }
      closeDrawer(); scheduleTask(task, s, new Date(s.getTime() + mm * 60000));
    });
    $('#ptDone', dr).addEventListener('click', function () { patch('tasks?id=eq.' + task.id, { status: 'done', done_at: new Date().toISOString() }).then(function () { D.tasks = D.tasks.filter(function (x) { return x.id !== task.id; }); closeDrawer(); toast('Done'); render(); }).catch(fail); });
    $('#ptDel', dr).addEventListener('click', function () { if (!confirm('Delete this action?')) return; del('tasks?id=eq.' + task.id).then(function () { D.tasks = D.tasks.filter(function (x) { return x.id !== task.id; }); closeDrawer(); toast('Deleted'); render(); }).catch(fail); });
  });
}
function durSel(id, cur) { var opts = [15, 30, 45, 60, 90, 120, 180, 240]; if (opts.indexOf(cur) < 0) opts.push(cur); opts.sort(function (a, b) { return a - b; }); return '<select class="sel" id="' + id + '">' + opts.map(function (m) { return '<option value="' + m + '"' + (m === cur ? ' selected' : '') + '>' + dur(m) + '</option>'; }).join('') + '</select>'; }
function eventForm(ev) {
  var s = L(new Date(ev.start_at)), m = Math.round((new Date(ev.end_at) - new Date(ev.start_at)) / 60000);
  return '<label class="fl"><span>What</span><input class="in" id="evT" maxlength="120" value="' + esc(ev.title) + '"></label>' +
    '<div class="row2"><label class="fl"><span>Day</span><input class="in" type="date" id="evD" value="' + s.day + '"></label><label class="fl"><span>Start</span><input class="in" type="time" step="900" id="evS" value="' + s.hm + '"></label></div>' +
    '<label class="fl"><span>How long</span>' + durSel('evM', m) + '</label>' +
    '<label class="fl"><span>Area</span>' + areaPicker(ev.area) + '</label>' +
    '<label class="fl"><span>Notes</span><textarea class="ta" id="evN" style="min-height:80px">' + esc(ev.notes || '') + '</textarea></label>';
}
/* a block made repeating from New block or Edit block: the repeat record (from that day on); done: then */
function makeRepeat(b, every) {
  var s = L(new Date(b.start_at));
  return saveRepeat(null, { title: b.title, area: b.area, notes: b.notes, hm: s.hm, minutes: Math.round((new Date(b.end_at) - new Date(b.start_at)) / 60000), every: every, start: s.day, until: null, done: {}, skip: {} });
}
function readEvent(dr) {
  var title = $('#evT', dr).value.trim(); if (!title) { toast('Give it a name'); return null; }
  var s = fromL($('#evD', dr).value, $('#evS', dr).value);
  return { title: title, area: pickedArea(dr), start_at: s.toISOString(), end_at: new Date(s.getTime() + +$('#evM', dr).value * 60000).toISOString(), notes: $('#evN', dr).value.trim() || null };
}
function newEvent(day, hm) {
  var s = fromL(day, hm);
  openDrawer('<h3>New block</h3>' + eventForm({ title: '', area: 'Personal', start_at: s.toISOString(), end_at: new Date(s.getTime() + 3600000).toISOString() }) +
    '<label class="fl"><span>Repeat</span>' + repeatSel('evR', '') + '</label><p class="hint" id="evRH"></p><div class="btns"><button class="btn" id="evGo">Save</button></div>', function (dr) {
    wireAreas(dr); wireRepeatHint(dr, 'evR', 'evD', 'evRH'); $('#evT', dr).focus();
    $('#evGo', dr).addEventListener('click', function () { var b = readEvent(dr); if (!b) return; var btn = this; btn.disabled = true;
      var every = $('#evR', dr).value;
      if (every) return makeRepeat(b, every).then(function () { closeDrawer(); toast('Saved. ' + repeatHint(every, L(new Date(b.start_at)).day)); render(); }).catch(function (e) { btn.disabled = false; fail(e); });
      post('events', b).then(function (r) { D.events.push(r[0]); closeDrawer(); toast('Saved'); render(); }).catch(function (e) { btn.disabled = false; fail(e); }); });
  });
}
function editEvent(ev) {
  if (!ev) return;
  if (ev.rep) return repeatDrawer(ev);
  // Events from Apple Calendar are read only in HQ (safe start): they are changed in Apple Calendar.
  if (ev.rrule || ev.all_day || ev.external) {
    var a = L(new Date(ev.start_at)), b = L(new Date(new Date(ev.end_at).getTime() - (ev.all_day ? 1 : 0)));
    return openDrawer('<h3>' + esc(ev.title) + '</h3><p class="note" style="margin-bottom:10px">' + (ev.all_day ? 'All day, ' + dname(a.day) + (b.day !== a.day ? ' to ' + dname(b.day) : '') : dname(a.day) + ', ' + a.hm + ' to ' + b.hm) + '</p>' + (ev.notes ? '<p style="white-space:pre-wrap;margin-bottom:10px">' + esc(ev.notes) + '</p>' : '') +
      '<p class="note" style="margin-bottom:14px">' + (ev.rrule ? 'This repeats in Apple Calendar.' : ev.all_day ? 'This is an all-day event from Apple Calendar.' : 'This came from your Apple Calendar.') + ' Change or delete it there and HQ updates when you next open it.</p><div class="btns"><button class="btn ghost" id="evDone">' + (ev.done ? 'Not done' : 'Mark done') + '</button><button class="btn" id="evOk">Close</button></div>', function (dr) {
      $('#evOk', dr).addEventListener('click', closeDrawer);
      $('#evDone', dr).addEventListener('click', function () { patch('events?id=eq.' + ev.id, { done: !ev.done }).then(function (r) { Object.assign(ev, r[0]); closeDrawer(); render(); }).catch(fail); });
    });
  }
  openDrawer('<h3>Edit block</h3>' + eventForm(ev) + '<label class="fl"><span>Repeat</span>' + repeatSel('evR', '') + '</label><p class="hint" id="evRH"></p><div class="btns"><button class="btn" id="evGo">Save</button><button class="btn ghost" id="evDone">' + (ev.done ? 'Not done' : 'Mark done') + '</button>' + (ev.task_id ? '<button class="btn ghost" id="evBack">Back to To fit in</button>' : '') + '<button class="btn bad" id="evDel">Delete</button></div>', function (dr) {
    wireAreas(dr); wireRepeatHint(dr, 'evR', 'evD', 'evRH');
    $('#evGo', dr).addEventListener('click', function () { var b = readEvent(dr); if (!b) return; var btn = this; btn.disabled = true;
      var every = $('#evR', dr).value;
      if (every) {   // this block becomes a repeating one from its day on: the repeat record in its place
        return makeRepeat(Object.assign(b, { notes: b.notes }), every).then(function () { return del('events?id=eq.' + ev.id); })
          .then(function () { D.events = D.events.filter(function (x) { return x.id !== ev.id; }); closeDrawer(); toast('Saved. ' + repeatHint(every, L(new Date(b.start_at)).day)); render(); })
          .catch(function (e) { btn.disabled = false; fail(e); });
      }
      patch('events?id=eq.' + ev.id, b).then(function (r) { Object.assign(ev, r[0]); closeDrawer(); toast('Saved'); render(); }).catch(function (e) { btn.disabled = false; fail(e); }); });
    $('#evDone', dr).addEventListener('click', function () { patch('events?id=eq.' + ev.id, { done: !ev.done }).then(function (r) { Object.assign(ev, r[0]); closeDrawer(); render(); }).catch(fail); });
    $('#evDel', dr).addEventListener('click', function () { if (!confirm('Delete this block?')) return; del('events?id=eq.' + ev.id).then(function () { D.events = D.events.filter(function (x) { return x.id !== ev.id; }); closeDrawer(); toast('Deleted'); render(); }).catch(fail); });
    var bk = $('#evBack', dr);
    if (bk) bk.addEventListener('click', function () {
      patch('tasks?id=eq.' + ev.task_id, { status: 'open' }).then(function (r) { return del('events?id=eq.' + ev.id).then(function () { D.events = D.events.filter(function (x) { return x.id !== ev.id; }); if (r[0]) D.tasks.push(r[0]); closeDrawer(); toast('Back in To fit in'); render(); }); }).catch(fail);
    });
  });
}

/* ---------- BRAIN DUMP ---------- */
var SR = window.SpeechRecognition || window.webkitSpeechRecognition, rec = null, recOn = false, dumpDraft = '', usedMic = false;
function pDump(pg) {
  head('Talk or type. It becomes actions.', 'Brain dump');
  pg.innerHTML = '<div class="dash"><div class="col"><div class="box"><div class="dump"><div><button class="mic' + (recOn ? ' rec' : '') + '" id="mic" aria-label="Record"><svg viewBox="0 0 24 24"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/></svg></button><div class="mic-l" id="micL">' + (SR ? (recOn ? 'Listening... tap to stop' : 'Tap to talk') : 'Use the mic on your keyboard') + '</div></div>' +
    '<div><textarea class="ta" id="dumpT" placeholder="Say or type everything on your mind. Say &quot;put these in my calendar&quot; to place them straight in.">' + esc(dumpDraft) + '</textarea>' +
    '<div class="btns" style="margin-top:10px"><button class="btn" id="dumpGo">Turn into actions</button><button class="btn ghost" id="dumpClr">Clear</button></div><div id="dumpOut"></div></div></div></div>' +
    '<div class="box"><div class="box-h"><h2>Notes <span>every note is kept</span></h2></div><div id="notes">' + notesHtml() + '</div></div></div>' +
    '<div class="col"><div class="box"><div class="box-h"><h2>How it works</h2></div><ol class="steps"><li>Talk or type everything on your mind.</li><li>Tap <b>Turn into actions</b>. Each thing becomes an action with a time estimate.</li><li>They go to <b>To fit in</b> on the calendar. Tap <b>Add to calendar</b> for the ones that need a time, or <b>Put in a project</b> for the ones that are just notes.</li><li>Say <b>"put these in my calendar"</b> and they go straight into the next free slots, 08:00 to 18:00.</li><li>On your iPhone, the <b>Key idea</b> shortcut does the same from the Home Screen or "Hey Siri". Set it up in Settings.</li></ol></div></div></div>';
  var ta = $('#dumpT');
  ta.addEventListener('input', function () { dumpDraft = ta.value; });
  $('#mic').addEventListener('click', toggleMic);
  $('#dumpClr').addEventListener('click', function () { dumpDraft = ''; ta.value = ''; });
  $('#dumpGo').addEventListener('click', function () {
    var text = ta.value.trim(); if (!text) return toast('Nothing to save yet');
    if (recOn) toggleMic();
    var btn = this; btn.disabled = true; btn.textContent = 'Working it out...';
    post('notes', { body: text, source: usedMic ? 'mac' : 'typed' }).then(function (r) {
      D.notes.unshift(r[0]); dumpDraft = ''; usedMic = false;
      return fn('hq-notes', { action: 'process', note_id: r[0].id }).then(function (res) {
        return Promise.all([loadTasks(), loadNotes(), D.evRange ? loadEvents(D.evRange[0], D.evRange[1]) : null]).then(function () { return res; });
      });
    }).then(function (res) {
      render();
      var out = $('#dumpOut'); var items = res.actions || [];
      out.innerHTML = '<div class="acts">' + (items.length ? items.map(function (a) { return '<div class="act">' + tag(a.area) + '<span class="grow">' + esc(a.title) + '</span><span class="chip">' + dur(a.minutes) + '</span><span class="chip ' + (a.placed ? 'gold' : '') + '">' + (a.placed ? 'In calendar ' + dname(L(new Date(a.placed)).day, { weekday: 'short' }) + ' ' + L(new Date(a.placed)).hm : 'To fit in') + '</span></div>'; }).join('') : '<div class="empty">Saved as a note. No actions found in it.</div>') + '</div>';
      toast(items.length ? items.length + ' action' + (items.length === 1 ? '' : 's') + ' made' : 'Note saved');
    }).catch(function (e) { fail(e); btn.disabled = false; btn.textContent = 'Turn into actions'; });
  });
}
function notesHtml() {
  if (!D.notes.length) return '<div class="empty">Your notes will show here.</div>';
  return D.notes.map(function (n) {
    var d = L(new Date(n.created_at)), acts = n.actions && n.actions.items || [];
    return '<div class="nt"><p>' + esc(n.body) + '</p><div class="mt"><span class="chip">' + dname(d.day, { weekday: 'short', day: 'numeric', month: 'short' }) + ' ' + d.hm + '</span><span class="chip">' + ({ phone: 'iPhone', mac: 'Mic', typed: 'Typed' }[n.source] || n.source) + '</span>' + (n.processed ? '<span class="chip gold">' + acts.length + ' action' + (acts.length === 1 ? '' : 's') + '</span>' : '') + (function () { var ob = GRN.onBoard && GRN.onBoard(n.id), g = ob && GRN.byId(ob.parent); return g ? '<a class="chip real" href="#projects">On the board: ' + esc(g.data.name) + '</a>' : ''; })() + '<button class="linkb" data-mkproj="' + n.id + '">Add to a workspace</button></div></div>';
  }).join('');
}
function toggleMic() {
  if (!SR) { $('#dumpT') && $('#dumpT').focus(); return; }
  if (recOn) { recOn = false; try { rec.stop(); } catch (e) {} paintMic(); return; }
  rec = new SR(); rec.lang = 'en-GB'; rec.continuous = true; rec.interimResults = true;
  var base = ($('#dumpT') ? $('#dumpT').value : dumpDraft).replace(/\s+$/, '');
  rec.onresult = function (e) {
    var fin = '', tmp = '';
    for (var i = 0; i < e.results.length; i++) { if (e.results[i].isFinal) fin += e.results[i][0].transcript; else tmp += e.results[i][0].transcript; }
    dumpDraft = (base ? base + ' ' : '') + fin + (tmp ? ' ' + tmp : ''); usedMic = true;
    var ta = $('#dumpT'); if (ta) ta.value = dumpDraft;
  };
  rec.onerror = function (e) { if (e.error === 'not-allowed') toast('Allow the microphone to use voice'); };
  rec.onend = function () { if (recOn) { try { rec.start(); } catch (e) { recOn = false; paintMic(); } } };
  try { rec.start(); recOn = true; } catch (e) { toast('Microphone not available'); }
  paintMic();
}
function paintMic() { var m = $('#mic'); if (m) m.classList.toggle('rec', recOn); var l = $('#micL'); if (l) l.textContent = recOn ? 'Listening... tap to stop' : 'Tap to talk'; }
$('#micFab').addEventListener('click', function () { if (route() !== 'dump') { location.hash = '#dump'; setTimeout(function () { if (!recOn) toggleMic(); }, 120); } else toggleMic(); });

/* ---------- SAVINGS POTS ---------- */
function pPots(pg) {
  var wk = weekTotal();
  head('One tap a week keeps you on track', 'Savings');
  pg.innerHTML = '<div class="kpis"><div class="kpi hi"><small>This week</small><b>' + money(wk) + '</b><em>' + (wk > 0 ? 'to put in across your pots' : 'nothing due') + '</em></div>' +
    '<div class="kpi"><small>Saved so far</small><b>' + money(D.pots.reduce(function (s, p) { return s + +p.balance; }, 0)) + '</b><em>across ' + D.pots.length + ' pot' + (D.pots.length === 1 ? '' : 's') + '</em></div>' +
    '<div class="kpi"><small>Still to save</small><b>' + money(D.pots.reduce(function (s, p) { return s + potCalc(p).left; }, 0)) + '</b><em>to hit every target</em></div>' +
    '<div class="kpi"><small>Pots</small><b>' + D.pots.length + '</b><em><button class="linkb" id="potAdd2">Add a pot</button></em></div></div>' +
    (D.pots.length ? '<div class="pots">' + D.pots.map(potCard).join('') + '</div>' : '<div class="box"><div class="empty">No pots yet. Add one with its balance, target and deadline.<br><br><button class="btn" id="potAdd">Add a pot</button></div></div>') +
    '<p class="note" style="margin-top:16px">No bank feed, as you asked. Each week it asks how much you put in. If you fall behind, the shortfall is spread over the next 4 weeks so the deadline holds.</p>';
  if (GRN.potWire) GRN.potWire(pg);
  [$('#potAdd'), $('#potAdd2')].forEach(function (b) { if (b) b.addEventListener('click', function () { potForm(null); }); });
  $$('[data-pot-edit]', pg).forEach(function (b) { b.addEventListener('click', function () { potForm(D.pots.filter(function (p) { return p.id === b.dataset.potEdit; })[0]); }); });
  $$('[data-pot-save]', pg).forEach(function (b) {
    var id = b.dataset.potSave, inp = $('#amt-' + id);
    var go = function () {
      var v = inp.value.replace(/[£,\s]/g, ''); if (v === '' || isNaN(+v)) return toast('Type an amount, 0 is fine');
      b.disabled = true;
      post('pot_entries', { pot_id: id, week_start: monday(today()), amount: Math.round(+v * 100) / 100 }).then(function () { return loadPots(); }).then(function () { toast('Saved'); render(); }).catch(function (e) { b.disabled = false; fail(e); });
    };
    b.addEventListener('click', go); inp.addEventListener('keydown', function (e) { if (e.key === 'Enter') go(); });
  });
  $$('[data-pot-more]', pg).forEach(function (b) { b.addEventListener('click', function () { var c = b.closest('.wk'); c.classList.remove('done'); $('.ask', c).hidden = false; b.hidden = true; $('input', c).focus(); }); });
  $$('[data-pot-undo]', pg).forEach(function (b) { b.addEventListener('click', function () { if (!confirm('Remove this week\'s last entry?')) return; del('pot_entries?id=eq.' + b.dataset.potUndo).then(loadPots).then(function () { toast('Removed'); render(); }).catch(fail); }); });
}
function potCard(p) {
  var c = potCalc(p), wk = monday(today());
  var last = c.history.filter(function (e) { return e.week_start === wk; })[0];
  var wkBox;
  if (c.done) wkBox = '<div class="wk done"><small>Target hit</small><b>' + money(p.balance) + '</b><p>Well done. Raise the target or start a new pot.</p></div>';
  else if (c.hasThis) wkBox = '<div class="wk done"><small>Done this week</small><b>' + money(c.thisWk, c.thisWk % 1) + ' in</b><p>' + (c.thisWk < c.num ? money(c.num - c.thisWk) + ' more this week keeps you on pace.' : c.short ? 'Still ' + money(c.short) + ' behind plan. It is spread over the next weeks.' : 'On track for this week.') + '</p><div class="btns" style="margin-top:10px"><button class="btn ghost sm" data-pot-more>Add more</button>' + (last ? '<button class="btn ghost sm" data-pot-undo="' + last.id + '">Undo last</button>' : '') + '</div><div class="ask" hidden><input class="in" id="amt-' + p.id + '" inputmode="decimal" placeholder="£"><button class="btn" data-pot-save="' + p.id + '">Save</button></div></div>';
  else wkBox = '<div class="wk"><small>This week\'s number</small><b>' + money(c.num) + '</b><p>' + (c.passed ? 'The deadline has passed. Edit the pot to set a new one.' : c.short ? 'You are ' + money(c.short) + ' behind, so this week includes a quarter of it.' : c.ahead ? 'You are ' + money(c.ahead) + ' ahead. Keep the pace.' : 'Keeps you on pace for ' + dname(p.deadline, { day: 'numeric', month: 'short', year: 'numeric' }) + '.') + '</p>' +
    '<div class="ask"><input class="in" id="amt-' + p.id + '" inputmode="decimal" placeholder="How much did you put in?"><button class="btn" data-pot-save="' + p.id + '">Save</button></div></div>';
  return '<div class="box pot"><div class="box-h"><h2>' + esc(p.name) + '</h2><div class="r"><button class="btn ghost sm" data-pot-edit="' + p.id + '">Edit</button></div></div>' +
    '<div class="big">' + money(p.balance) + '<span> of ' + money(p.target) + '</span></div>' +
    '<div class="sub"><span>' + Math.round(c.pct * 100) + '% · ' + money(c.left) + ' to go</span><span>by ' + dname(p.deadline, { day: 'numeric', month: 'short', year: 'numeric' }) + '</span></div>' +
    '<div class="bar"><i style="width:' + (c.pct * 100) + '%"></i></div>' + (GRN.potExtra ? GRN.potExtra(p, c) : '') +
    '<div class="sub"><span>Pace ' + money(c.pace) + ' a week · ' + money(c.monthly) + ' a month</span><span>' + c.weeksLeft + ' weeks left</span></div>' + wkBox +
    (c.history.length ? '<div class="hist">Last entries: ' + c.history.slice(0, 6).map(function (e) { return '<span>w/c ' + dname(e.week_start, { day: 'numeric', month: 'short' }) + ': ' + money(e.amount, +e.amount % 1) + '</span>'; }).join('') + '</div>' : '') + '</div>';
}
// Money stays on the Savings page only: everywhere else says how many pots need a top-up, never the amount.
function potsDue() { return D.pots.filter(function (p) { var c = potCalc(p); return !c.done && !c.passed && c.num - c.thisWk > 0; }).length; }
function eom() { var t = today(); var d = new Date(t.slice(0, 7) + '-01T12:00:00Z'); d.setUTCMonth(d.getUTCMonth() + 1); d.setUTCDate(0); return d.toISOString().slice(0, 10); }
function eoy() { return today().slice(0, 4) + '-12-31'; }
function potForm(p) {
  var isNew = !p; p = p || { name: '', balance: '', target: '', deadline: eoy() };
  openDrawer('<h3>' + (isNew ? 'New pot' : 'Edit pot') + '</h3>' +
    '<label class="fl"><span>Name</span><input class="in" id="pfN" maxlength="60" value="' + esc(p.name) + '" placeholder="e.g. Emergency"></label>' +
    '<div class="row2"><label class="fl"><span>In it now (£)</span><input class="in" id="pfB" inputmode="decimal" value="' + esc(p.balance) + '"></label><label class="fl"><span>Target (£)</span><input class="in" id="pfT" inputmode="decimal" value="' + esc(p.target) + '"></label></div>' +
    '<label class="fl"><span>Deadline</span><input class="in" type="date" id="pfD" value="' + esc(p.deadline) + '"></label>' +
    '<div class="btns" style="margin:-4px 0 16px"><button class="btn ghost sm" type="button" data-dl="' + eom() + '">End of this month</button><button class="btn ghost sm" type="button" data-dl="' + eoy() + '">End of this year</button></div>' +
    (isNew ? '' : '<p class="note" style="margin-bottom:14px">Changing "In it now" corrects the balance. Weekly entries keep adding on top.</p>') +
    '<div class="btns"><button class="btn" id="pfGo">Save</button>' + (isNew ? '' : '<button class="btn bad" id="pfDel">Remove pot</button>') + '</div>', function (dr) {
    $$('[data-dl]', dr).forEach(function (b) { b.addEventListener('click', function () { $('#pfD', dr).value = b.dataset.dl; }); });
    $('#pfGo', dr).addEventListener('click', function () {
      var n = $('#pfN', dr).value.trim(), b = +String($('#pfB', dr).value || '0').replace(/[£,\s]/g, ''), t = +String($('#pfT', dr).value).replace(/[£,\s]/g, ''), d = $('#pfD', dr).value;
      if (!n) return toast('Give the pot a name'); if (isNaN(b) || b < 0) return toast('Check the amount in it now'); if (!(t > 0)) return toast('Set a target above £0'); if (!d || d <= today()) return toast('Pick a deadline after today');
      var body = { name: n, balance: b, target: t, deadline: d };
      var pr = isNew ? post('pots', Object.assign(body, { start_date: today(), sort: D.pots.length })) : patch('pots?id=eq.' + p.id, body);
      var btn = this; btn.disabled = true;
      pr.then(loadPots).then(function () { closeDrawer(); toast('Saved'); render(); }).catch(function (e) { btn.disabled = false; fail(e); });
    });
    var dl = $('#pfDel', dr);
    if (dl) dl.addEventListener('click', function () { if (!confirm('Remove the ' + p.name + ' pot? Its history is kept.')) return; patch('pots?id=eq.' + p.id, { archived: true }).then(loadPots).then(function () { closeDrawer(); toast('Removed'); render(); }).catch(fail); });
  });
}

/* ---------- BUSINESS ---------- */
function pBiz(pg) {
  if (GRN.bizPage) return GRN.bizPage(pg); // 31 Dec: his own monthly figures (biz.js)
  head('Read-only totals from each business', 'Business overview');
  var card = function (name, c, body, state) { return '<div class="box"><div class="box-h"><h2>' + name + '</h2><div class="r"><span class="chip">' + state + '</span></div></div><div class="tg" style="--c:' + c + '"><span class="tchip">' + name + '</span></div><p>' + body + '</p></div>'; };
  pg.innerHTML = '<div class="biz">' +
    card('Noble', AC.Workshop, 'Weekly and monthly turnover and profit from your workshop system, read-only. Totals only: no customers or jobs are copied here.', 'Connecting next') +
    card('LEG', AC.LEG, 'Skip and waste totals from the WasteLine yard system, read-only, once LEG is using it day to day.', 'When LEG is live') +
    card('Truck rental', AC.Other, 'Turnover and profit from Xero, read-only, through the same Xero link the workshop uses.', 'Via Xero') +
    '</div><p class="note" style="margin-top:16px">Each business stays in its own system. This page only ever reads totals, and nothing here can change them.</p>';
}

/* ---------- SETTINGS ---------- */
function pSet(pg) {
  head('Your HQ, your way', 'Settings');
  pg.innerHTML = '<div class="set"><div class="col">' +
    '<div class="box"><div class="box-h"><h2>Face ID and Touch ID</h2></div><div id="pkList"><div class="empty">Loading...</div></div>' + (pkSupported() ? '<div class="btns" style="margin-top:12px"><button class="btn" id="pkAdd">Turn on for this ' + esc(deviceName()) + '</button></div>' : '<p class="note">This browser cannot use Face ID or Touch ID. Use the PIN.</p>') + '<p class="note" style="margin-top:10px">Set it up once on each device: Face ID on the iPhone, Touch ID on the Mac. The PIN always works as a backup.</p></div>' +
    '<div class="box"><div class="box-h"><h2>Change PIN</h2></div><div class="row3"><label class="fl"><span>Current</span><input class="in" id="cpO" type="password" inputmode="numeric" maxlength="6"></label><label class="fl"><span>New</span><input class="in" id="cpN" type="password" inputmode="numeric" maxlength="6"></label><label class="fl"><span>New again</span><input class="in" id="cpN2" type="password" inputmode="numeric" maxlength="6"></label></div><button class="btn" id="cpGo">Change PIN</button></div>' +
    '<div class="box"><div class="box-h"><h2>iPhone shortcut: Key idea</h2></div><div id="scBox"><div class="empty">Loading...</div></div></div>' +
    '</div><div class="col">' + (GRN.menuBox ? GRN.menuBox() : '') +
    '<div class="box"><div class="box-h"><h2>Fixed blocks</h2><div class="r"><button class="btn ghost sm" id="rtAdd">Add a block</button></div></div>' + D.routines.map(routineEditor).join('') + '</div>' +
    (!ON('weather') ? '' : '<div class="box"><div class="box-h"><h2>Weather location</h2></div><label class="fl"><span>Place</span><input class="in" id="wxP" value="' + esc(D.settings.place) + '"></label><div class="row2"><label class="fl"><span>Latitude</span><input class="in" id="wxLa" inputmode="decimal" value="' + esc(D.settings.lat) + '"></label><label class="fl"><span>Longitude</span><input class="in" id="wxLo" inputmode="decimal" value="' + esc(D.settings.lon) + '"></label></div><button class="btn" id="wxGo">Save</button></div>') +
    (GRN.settingsExtra ? GRN.settingsExtra() : '') +
    '<div class="box"><div class="box-h"><h2>Lock</h2></div><p class="note" style="margin-bottom:12px">Your HQ locks itself after 10 minutes away.</p><button class="btn ghost" id="soGo">Lock now</button></div>' +
    '</div></div>';
  loadPk(); loadSc(); if (GRN.settingsWire) GRN.settingsWire(pg); if (GRN.menuWire) GRN.menuWire(pg);
  var pa = $('#pkAdd');
  if (pa) pa.addEventListener('click', function () { pa.disabled = true; pkRegister().then(function () { toast('Face ID is on for this device'); loadPk(); }).catch(function (e) { if (!(e && e.name === 'NotAllowedError')) fail(e); }).then(function () { pa.disabled = false; }); });
  $('#cpGo').addEventListener('click', function () {
    var o = $('#cpO').value, n = $('#cpN').value, n2 = $('#cpN2').value;
    if (!/^\d{6}$/.test(n)) return toast('New PIN needs 6 numbers'); if (n !== n2) return toast('The new PINs do not match');
    fn('hq-auth', { action: 'pin-change', old: o, pin: n }).then(function () { toast('PIN changed'); $('#cpO').value = $('#cpN').value = $('#cpN2').value = ''; }).catch(fail);
  });
  if ($('#wxGo')) $('#wxGo').addEventListener('click', function () {
    var la = +$('#wxLa').value, lo = +$('#wxLo').value; if (!(la > 49 && la < 61 && lo > -9 && lo < 3)) return toast('Check the latitude and longitude');
    patch('settings?id=eq.1', { place: $('#wxP').value.trim() || 'Workshop', lat: la, lon: lo }).then(function (r) { D.settings = r[0]; toast('Saved'); }).catch(fail);
  });
  $('#soGo').addEventListener('click', lock);
  $('#rtAdd').addEventListener('click', function () { post('routines', { title: 'New block', area: 'Personal', days: [1, 2, 3, 4, 5], start_time: '12:00', end_time: '13:00', items: [], sort: D.routines.length + 1 }).then(function (r) { D.routines.push(r[0]); render(); toast('Added. Set it up below.'); }).catch(fail); });
  $$('[data-rte]', pg).forEach(wireRoutineEditor);
}
function routineEditor(r) {
  return '<div class="rt-edit" data-rte="' + r.id + '"><div class="row2"><label class="fl"><span>Name</span><input class="in" data-f="title" value="' + esc(r.title) + '"></label><label class="fl"><span>Area</span><select class="sel" data-f="area">' + AREAS.map(function (a) { return '<option' + (a === r.area ? ' selected' : '') + '>' + a + '</option>'; }).join('') + '</select></label></div>' +
    '<div class="row2"><label class="fl"><span>Start</span><input class="in" type="time" step="300" data-f="start" value="' + r.start_time.slice(0, 5) + '"></label><label class="fl"><span>End</span><input class="in" type="time" step="300" data-f="end" value="' + r.end_time.slice(0, 5) + '"></label></div>' +
    '<label class="fl"><span>Days</span><div class="days7">' + ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map(function (d, i) { return '<button type="button" data-d="' + (i + 1) + '" class="' + (r.days.indexOf(i + 1) >= 0 ? 'on' : '') + '">' + d + '</button>'; }).join('') + '</div></label>' +
    '<label class="fl"><span>Checklist, one per line</span><textarea class="ta" data-f="items" style="min-height:90px">' + esc((r.items || []).join('\n')) + '</textarea></label>' +
    '<div class="btns"><button class="btn sm" data-save>Save</button><label class="chip"><input type="checkbox" data-f="active"' + (r.active ? ' checked' : '') + '> On</label><button class="btn bad sm" data-del style="margin-left:auto">Delete</button></div></div>';
}
function wireRoutineEditor(box) {
  var id = box.dataset.rte;
  $$('[data-d]', box).forEach(function (b) { b.addEventListener('click', function () { b.classList.toggle('on'); }); });
  $('[data-save]', box).addEventListener('click', function () {
    var f = function (k) { return $('[data-f="' + k + '"]', box); };
    var days = $$('[data-d].on', box).map(function (b) { return +b.dataset.d; });
    var s = f('start').value, e = f('end').value;
    if (!f('title').value.trim()) return toast('Give the block a name'); if (!days.length) return toast('Pick at least one day'); if (!s || !e || e <= s) return toast('The end needs to be after the start');
    patch('routines?id=eq.' + id, { title: f('title').value.trim(), area: f('area').value, start_time: s, end_time: e, days: days, items: f('items').value.split('\n').map(function (x) { return x.trim(); }).filter(Boolean), active: f('active').checked })
      .then(function (r) { D.routines = D.routines.map(function (x) { return x.id === id ? r[0] : x; }); toast('Saved'); }).catch(fail);
  });
  $('[data-del]', box).addEventListener('click', function () { if (!confirm('Delete this fixed block?')) return; del('routines?id=eq.' + id).then(function () { D.routines = D.routines.filter(function (x) { return x.id !== id; }); render(); toast('Deleted'); }).catch(fail); });
}
function loadPk() {
  fn('hq-auth', { action: 'pk-list' }).then(function (j) {
    var b = $('#pkList'); if (!b) return;
    b.innerHTML = j.passkeys.length ? '<ul class="lines">' + j.passkeys.map(function (p) { return '<li><span class="grow"><b>' + esc(p.name) + '</b><br><span class="note">Added ' + dname(L(new Date(p.created_at)).day, { day: 'numeric', month: 'short' }) + (p.last_used_at ? ' · last used ' + dname(L(new Date(p.last_used_at)).day, { day: 'numeric', month: 'short' }) : '') + '</span></span><button class="btn bad sm" data-pkdel="' + p.id + '">Remove</button></li>'; }).join('') + '</ul>' : '<div class="empty">Not set up on any device yet.</div>';
    $$('[data-pkdel]', b).forEach(function (x) { x.addEventListener('click', function () { if (!confirm('Remove Face ID or Touch ID for this device?')) return; fn('hq-auth', { action: 'pk-delete', id: x.dataset.pkdel }).then(function () { toast('Removed'); loadPk(); }).catch(fail); }); });
  }).catch(fail);
}
function loadSc(newToken) {
  fn('hq-notes', { action: 'token-list' }).then(function (j) {
    var b = $('#scBox'); if (!b) return;
    var url = SB + '/functions/v1/hq-notes';
    b.innerHTML = (newToken ? '<p class="note" style="margin-bottom:8px">Your shortcut key. It shows once, so set the shortcut up now:</p><div class="code">' + esc(newToken) + '</div>' +
      '<ol class="steps" style="margin-top:12px"><li>Open <b>Shortcuts</b>, tap <b>+</b>, name it <b>Key idea</b>.</li><li>Add <b>Dictate Text</b> (English UK, stop after pause).</li><li>Add <b>Get Contents of URL</b>: URL <span class="code" style="display:inline;padding:2px 6px">' + esc(url) + '</span>, Method POST, Request Body JSON with <b>token</b> = the key above and <b>text</b> = Dictated Text.</li><li>Add <b>Speak Text</b> with Contents of URL, so Siri tells you it is saved.</li><li>Share, <b>Add to Home Screen</b>. "Hey Siri, key idea" runs it too.</li></ol>' : '') +
      (j.tokens.length ? '<ul class="lines">' + j.tokens.map(function (t) { return '<li><span class="grow"><b>' + esc(t.name) + '</b><br><span class="note">' + (t.last_used_at ? 'Last used ' + dname(L(new Date(t.last_used_at)).day, { day: 'numeric', month: 'short' }) : 'Not used yet') + '</span></span><button class="btn bad sm" data-scdel="' + t.id + '">Disconnect</button></li>'; }).join('') + '</ul>' : (newToken ? '' : '<p class="note">Say an idea into your iPhone and it lands here as actions. Jack can set it up with you in 5 minutes.</p>')) +
      '<div class="btns" style="margin-top:12px"><button class="btn ghost" id="scNew">Connect an iPhone</button></div>';
    $('#scNew').addEventListener('click', function () { fn('hq-notes', { action: 'token-create', name: 'iPhone' }).then(function (r) { loadSc(r.token); }).catch(fail); });
    $$('[data-scdel]', b).forEach(function (x) { x.addEventListener('click', function () { if (!confirm('Disconnect this shortcut? It will stop working.')) return; fn('hq-notes', { action: 'token-revoke', id: x.dataset.scdel }).then(function () { toast('Disconnected'); loadSc(); }).catch(fail); }); });
  }).catch(fail);
}
function offerFace() {
  openDrawer('<h3>Turn on Face ID?</h3><p class="note" style="font-size:14px;margin-bottom:16px">Next time, your HQ opens with Face ID on the iPhone or Touch ID on the Mac. Your PIN still works as a backup.</p><div class="btns"><button class="btn" id="ofGo">Turn on</button><button class="btn ghost" data-x2>Not now</button></div>', function (dr) {
    $('[data-x2]', dr).addEventListener('click', closeDrawer);
    $('#ofGo', dr).addEventListener('click', function () { pkRegister().then(function () { closeDrawer(); toast('Face ID is on'); }).catch(function (e) { if (!(e && e.name === 'NotAllowedError')) fail(e); }); });
  });
}

/* ---------- start ---------- */
Object.assign(GRN, { calTabs: calTabs, calNow: calNow, sections: function () { return navList().map(function (x) { return { k: x.k, t: PG[x.k].t, i: PG[x.k].i, g: x.g }; }); }, navDefault: function () { return navDefault().map(function (x) { return { k: x.k, t: PG[x.k].t, i: PG[x.k].i, g: x.g }; }); }, GROUPS: GROUPS, route: route, on: ON, D: D, get: get, post: post, upsert: upsert, patch: patch, del: del, fn: fn, token: token, SB: SB, KEY: KEY, esc: esc, $: $, $$: $$, L: L, fromL: fromL, addDays: addDays, today: today, nowHm: nowHm, dname: dname, monday: monday, dow: dow, diffDays: diffDays, toMin: toMin, toHm: toHm, money: money, dur: dur, tag: tag, toast: toast, fail: fail, openDrawer: openDrawer, closeDrawer: closeDrawer, areaPicker: areaPicker, wireAreas: wireAreas, pickedArea: pickedArea, head: head, render: render, page: page, AREAS: AREAS, AC: AC, potCalc: potCalc, weekTotal: weekTotal, potsDue: potsDue, wxWeek: wxWeek, loadEvents: function () { var t = today(); D.evRange = null; D.events = []; return loadEvents(addDays(monday(t), -7), addDays(monday(t), 21)); }, allDayFor: allDayFor, wireAllDay: wireAllDay, blocksFor: blocksFor, cal: cal, loadRecords: loadRecords, repeatsBetween: repeatsBetween, refreshRepeats: refreshRepeats, editEvent: editEvent, newEvent: newEvent, loadTasks: loadTasks, loadTicks: loadTicks, loadNotes: loadNotes, loadPots: loadPots, deviceName: deviceName, lock: lock, isViewer: isViewer, isPA: isPA, quoteOfDay: quoteOfDay });
function appOn(show) { $('#app').hidden = false; $('#micFab').hidden = isViewer(); document.body.classList.toggle('viewonly', isViewer()); if (show) $('#app').classList.add('show'); }
function openDirect() { loadAll().then(function () { appOn(true); if (!location.hash) history.replaceState(null, '', '#today'); render(); }).catch(function () { lock(); }); }
function start() {
  if (S) openDirect();
  else showSignin();
}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else setTimeout(start, 0);
window.__grn = { D: D, render: render };
})();
