/* GRN Personal HQ demo layer.
   Answers every call the app makes to its database, functions and file store, inside the browser, from sample data.
   Nothing here reaches George's project. Loaded only by the demo page (grn-demo), never by his live page.
   Sample data lives in this browser only. View-only logins (23 Dec) follow tools/golive_viewer.sql. Add ?reset=1 to the address to start again. PIN: 151226. */
(function () {
'use strict';
var SB = 'https://ygmsaurgraxbnpirbpyd.supabase.co';
var STORE = 'grn.demo.v9', PIN = '151226';
var realFetch = window.fetch.bind(window);
var FILES = {};

/* ---------- London time ---------- */
function ukDay(d) { return new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/London' }).format(d || new Date()); }
function ukLocal(d) { var p = {}; new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/London', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(d).forEach(function (x) { p[x.type] = x.value; }); return p.year + '-' + p.month + '-' + p.day + 'T' + p.hour + ':' + p.minute; }
function fromUK(day, hm) { var g = new Date(day + 'T' + hm + ':00Z'); var back = new Date(ukLocal(g) + ':00Z'); return new Date(g.getTime() - (back.getTime() - g.getTime())); }
function addDays(day, n) { var d = new Date(day + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); }
function monday(day) { var d = new Date(day + 'T12:00:00Z'); return addDays(day, -((d.getUTCDay() + 6) % 7)); }
function nowIso() { return new Date().toISOString(); }
function uuid() { return crypto.randomUUID(); }

/* ---------- sample data ---------- */
function seed() {
  var t = ukDay(), m = monday(t), db = { v: 7, auth: { pin: PIN }, settings: [], routines: [], events: [], tasks: [], notes: [], ticks: [], days: [], pots: [], pot_entries: [], records: [] };
  var at = function (dd) { return fromUK(dd, '09:00').toISOString(); };
  db.settings.push({ id: 1, name: 'George', place: 'Colnbrook SL3 9PE', lat: 51.4846, lon: -0.5233, motto: 'One life, one system, total vision.', updated_at: nowIso() });
  [['Morning routine', 'Personal', [1, 2, 3, 4, 5, 6, 7], '04:00', '05:00', ['Supplements', '1 litre of water', 'Shower', 'Coffee', 'Gratitude list', 'Prayers', 'Goal for the day']],
   ['Evening routine', 'Personal', [1, 2, 3, 4, 5, 6, 7], '19:00', '20:00', ['Next-day diary', 'Alarms set to match the diary', 'Unread WhatsApps', 'Reflect', 'Review goals', 'Meal prep', 'Gym bag', 'Work clothes ready', 'Medication', 'Meditation']],
   ['Credit control', 'Workshop', [2], '09:00', '11:00', []], ['Accounts', 'Workshop', [3], '09:00', '11:00', []]].forEach(function (r, i) {
    db.routines.push({ id: uuid(), title: r[0], area: r[1], days: r[2], start_time: r[3] + ':00', end_time: r[4] + ':00', items: r[5], fixed: true, active: true, sort: i + 1, created_at: nowIso(), updated_at: nowIso() });
  });
  var ev = function (day, s, e, title, area) { db.events.push({ id: uuid(), title: title, area: area, start_at: fromUK(day, s).toISOString(), end_at: fromUK(day, e).toISOString(), notes: null, done: day < t, source: 'app', task_id: null, created_at: nowIso(), updated_at: nowIso() }); };
  ev(m, '08:00', '09:00', 'Weekly ops meeting', 'LEG'); ev(addDays(m, 1), '13:00', '14:00', 'Lunch with the accountant', 'Money');
  ev(t, '12:30', '13:30', 'Gym', 'Personal'); ev(t, '15:00', '16:00', 'Viewing: 5 acre smallholding (sample)', 'Personal');
  ev(addDays(t, 1), '10:00', '11:30', 'Site visit: new unit (sample)', 'Workshop'); ev(addDays(t, 2), '18:30', '21:00', 'Family dinner', 'Family');
  ev(addDays(t, 3), '11:00', '12:00', 'Pension review', 'Money');
  /* 18 Dec: what the Apple link brings in, as samples: an all-day event and a monthly bill that repeats */
  db.events.push({ id: uuid(), title: 'Christmas Eve (sample, all day)', area: 'Personal', start_at: fromUK(addDays(t, 1), '00:00').toISOString(), end_at: fromUK(addDays(t, 2), '00:00').toISOString(), notes: null, done: false, source: 'apple', task_id: null, all_day: true, external: true, ical_uid: 'demo-ad', created_at: nowIso(), updated_at: nowIso() });
  db.events.push({ id: uuid(), title: 'Dentist (from Apple, sample)', area: 'Personal', start_at: fromUK(addDays(t, 1), '14:00').toISOString(), end_at: fromUK(addDays(t, 1), '15:00').toISOString(), notes: null, done: false, source: 'apple', task_id: null, external: true, ical_uid: 'demo-dent', href: 'x', created_at: nowIso(), updated_at: nowIso() });
  db.events.push({ id: uuid(), title: 'Insurance payment (sample)', area: 'Other', start_at: fromUK(addDays(t, 2), '09:00').toISOString(), end_at: fromUK(addDays(t, 2), '09:30').toISOString(), notes: 'Repeats every month', done: false, source: 'apple', task_id: null, rrule: 'FREQ=MONTHLY', external: true, ical_uid: 'demo-bill', recur_id: 'x', created_at: nowIso(), updated_at: nowIso() }); ev(addDays(t, 6), '09:30', '10:30', 'Skip permit renewal call', 'LEG');
  [['Call the insurance broker about the van cover', 'Personal', 20], ['Order brake pads for workshop stock', 'Workshop', 15], ['Chase the skip permit renewal', 'LEG', 30]].forEach(function (x, i) { db.tasks.push({ id: uuid(), title: x[0], area: x[1], minutes: x[2], notes: null, status: 'open', note_id: null, created_at: new Date(Date.now() - (i + 1) * 3600000).toISOString(), updated_at: nowIso(), done_at: null }); });
  db.notes.push({ id: uuid(), body: 'Call the insurance broker about the van cover. Order brake pads for workshop stock. Chase the skip permit renewal.', source: 'typed', processed: true, actions: { by: 'simple', items: [] }, created_at: new Date(Date.now() - 3600000).toISOString() });
  db.days.push({ day: t, goal: 'Agree the lease terms on the new unit', move_kind: null, move_minutes: null, updated_at: nowIso() });
  ['Supplements', '1 litre of water', 'Shower'].forEach(function (k) { db.ticks.push({ kind: 'routine', ref: db.routines[0].id, day: t, key: k, created_at: nowIso() }); });
  var pot = function (name, target, months, start, perWeek, weeks) {
    var id = uuid(); db.pots.push({ id: id, name: name, balance: start + perWeek * weeks, target: target, deadline: addDays(t, months * 30), start_date: addDays(m, -7 * weeks), start_balance: start, sort: db.pots.length, archived: false, created_at: nowIso(), updated_at: nowIso() });
    for (var w = weeks; w >= 1; w--) db.pot_entries.push({ id: uuid(), pot_id: id, week_start: addDays(m, -7 * w), amount: perWeek, created_at: nowIso() });
  };
  pot('House deposit', 60000, 14, 15000, 600, 6); pot('Holiday', 6000, 6, 1200, 150, 6); pot('Tax pot', 25000, 2, 9000, 900, 6);
  var rec = function (kind, data, day, parent) { var r = { id: uuid(), kind: kind, parent: parent || null, day: day || null, data: data, created_at: nowIso(), updated_at: nowIso() }; db.records.push(r); return r; };
  rec('pref', { key: 'seeded_projects', v: true });
  /* wealth */
  rec('asset', { name: 'The house', type: 'Property', value: 875000, as_of: addDays(t, -20), source: 'Zoopla estimate', bought: 520000, liquid: false });
  rec('asset', { name: 'Savings account', type: 'Savings', value: 42000, as_of: t, source: 'Bank app', liquid: true });
  rec('asset', { name: 'Pension', type: 'Pension', value: 160000, as_of: addDays(t, -45), source: 'Annual statement', liquid: false });
  rec('asset', { name: 'Car', type: 'Vehicle', value: 55000, as_of: addDays(t, -60), source: 'Own figure', bought: 78000, liquid: false });
  rec('debt', { name: 'House mortgage', type: 'Mortgage', balance: 310000, rate: 4.4, monthly: 1850, as_of: addDays(t, -20), source: 'Lender statement' });
  rec('debt', { name: 'Car finance', type: 'Finance', balance: 22000, rate: 6.9, monthly: 690, as_of: addDays(t, -20), source: 'Finance statement' });
  [-150, -120, -90, -60, -30].forEach(function (d, i) { rec('nw_snap', { assets: 1080000 + i * 9000, debts: 345000 - i * 3000, net: 735000 + i * 12000, liquid: 30000 + i * 2500 }, addDays(t, d)); });
  /* household */
  rec('bill', { name: 'Mortgage', cat: 'Mortgage', amount: 1850, freq: 'Monthly', due_day: 1, method: 'Direct debit', provider: 'Sample lender' });
  rec('bill', { name: 'Council tax', cat: 'Council tax', amount: 312, freq: 'Monthly', due_day: 1, method: 'Direct debit' });
  rec('bill', { name: 'Gas and electric', cat: 'Utilities', amount: 265, freq: 'Monthly', due_day: +t.slice(8) + 2 > 28 ? 2 : +t.slice(8) + 2, method: 'Direct debit', history: [{ d: addDays(t, -40), amount: 210 }] });
  rec('bill', { name: 'Car insurance', cat: 'Insurance', amount: 95, freq: 'Monthly', due_day: 12, method: 'Direct debit', renewal: addDays(t, 5) });
  rec('bill', { name: 'Broadband and phones', cat: 'Phone and internet', amount: 85, freq: 'Monthly', due_day: 20, method: 'Direct debit' });
  rec('bill', { name: 'Gym membership', cat: 'Subscriptions', amount: 120, freq: 'Monthly', due_day: +t.slice(8) > 28 ? 28 : +t.slice(8), method: 'Card' });
  rec('income', { name: 'Salary', amount: 9000, freq: 'Monthly', due_day: 28 });
  rec('income', { name: 'Dividends', amount: 12000, freq: 'Quarterly', date: addDays(t, 40) });
  var tx = [['TESCO STORES 2231', -84.2, 'Groceries'], ['SHELL COLNBROOK', -96, 'Fuel and car'], ['NANDOS HEATHROW', -46.5, 'Eating out'], ['AMAZON MARKETPLACE', -62.99, 'Shopping'], ['WAITROSE', -121.4, 'Groceries'], ['BP STANWELL', -88, 'Fuel and car'], ['NETFLIX', -17.99, 'Entertainment'], ['BOOTS', -23.5, 'Health and fitness'], ['DISHOOM', -138, 'Eating out'], ['B&Q', -214, 'Home']];
  for (var i = 0; i < 40; i++) { var x = tx[i % tx.length], dd = addDays(t, -i * 1.5 | 0); rec('txn', { desc: x[0], amount: Math.round(x[1] * (0.8 + (i % 5) / 10) * 100) / 100, cat: x[2], h: 'demo' + i }, dd); }
  rec('txn', { desc: 'BRITISH AIRWAYS', amount: -1460, cat: 'Travel', h: 'demo-big' }, addDays(t, -2));
  rec('txn', { desc: 'SALARY', amount: 9000, cat: 'Income', h: 'demo-sal' }, addDays(t, -18));
  /* focus and cash flow */
  rec('focus', { goals: ['Sign 2 new fleet accounts', 'Agree the lease on the new unit', 'Gym 5 times'], learnings: 'Book the hard calls first thing.', reading: 'The Psychology of Money' }, m);
  rec('plan90', { text: 'Open the second unit, hire 2 fitters, fill the tax pot.' });
  /* 26 Dec: Focus sheet tab (sample goals, three weeks in, nothing of George's) */
  var fs = rec('fs_goals', { personal: 'Keep the gym and family time while the business grows (sample)', b1: 'Cash and margin: tighter credit control and fewer overheads (sample)', b2: 'Team: clear roles and a weekly huddle (sample)', b3: 'Capacity: more vehicles through the workshop each week (sample)', learn: 'Read three business books and act on one idea from each (sample)', start: addDays(m, -14), coach: 'Coach' });
  [[-14, 1, ['Y', 'Y', 'A', 'N', 'Y']], [-7, 2, ['Y', 'A', 'Y', 'Y', 'A']]].forEach(function (w) {
    var k = ['personal', 'b1', 'b2', 'b3', 'learn'], acts = ['Gym four mornings (sample)', 'Chase the top five overdue accounts (sample)', 'Write up who owns what (sample)', 'Book in two extra jobs a day (sample)', 'Finish chapter three (sample)'], rows = {};
    k.forEach(function (x, i) { rows[x] = { a: acts[i], t: i === 1 ? '2 hrs' : '', w: i === 1 ? 'Mon am' : '', g: w[2][i], c: '' }; });
    rec('fs_week', { week: w[1], set: fs.id, learning: 'Sample: do the hard call first (sample)', rows: rows, prep: { progress: 'On track with two of the three business goals (sample)', ach: 'Paid every supplier on time (sample)', chal: 'Two fitters off sick (sample)', focus: 'Credit control (sample)', help: 'Look over the new process (sample)', hours: 52, on: 10, bal: '70:30', mot: 8, lrn: 7, val: 9, biz: 'Busy and moving the right way (sample)' } }, addDays(m, w[0]));
  });
  rec('cf_open', { amount: 38000, as_of: t });
  rec('cf_line', { name: 'Tax bill', dir: 'Out', amount: 18000, freq: 'Once', date: addDays(t, 45) });
  rec('cf_line', { name: 'Dividend', dir: 'In', amount: 12000, freq: 'Quarterly', date: addDays(t, 40) });
  /* projects and ventures */
  var P = ['New workshop', 'Home improvements and developments', 'Steak and jazz', 'Property', 'New ventures', 'Personal development', 'Financial planning'].map(function (n, i) { return rec('project', { name: n, status: 'Active', sort: i, objective: i === 0 ? 'A second unit near Heathrow, running by summer.' : '' }); });
  rec('pentry', { type: 'Cost', title: 'Unit viewing (sample)', amount: 1200, body: 'Rent asked is fair for the area. Needs a 3 phase supply.' }, null, P[0].id);
  rec('pentry', { type: 'Decision', title: 'Go for 2 ramps, not 3', body: 'Space is tight; add the third in year 2.' }, null, P[0].id);
  rec('pentry', { type: 'Note', title: 'Kitchen quote', body: 'Two quotes in, third due next week.' }, null, P[1].id);
  rec('pentry', { type: 'Link', title: 'Jazz club ideas', url: 'https://example.com', body: 'Look and feel for the bar.' }, null, P[2].id);
  /* 18 Dec: project items, 19:00 Reset & Reload history, today's diary, mindset days (all sample) */
  [[0, 'Sign the unit lease (sample)', 'Critical', 'Working on it', 2], [0, 'Get 3 phase supply quotes (sample)', 'High', null, 6], [0, 'Measure up for the ramps (sample)', 'Medium', 'Done', -2], [1, 'Pick the kitchen worktops (sample)', 'High', 'Stuck', -1], [1, 'Book the decorator (sample)', 'Low', null, 12], [3, 'Second viewing at the smallholding (sample)', 'Medium', 'Working on it', 4]].forEach(function (x, i) {
    rec('ptask', { t: x[1], pri: x[2], st: x[3], date: addDays(t, x[4]), sort: i, done_at: x[3] === 'Done' ? addDays(t, -2) : null }, null, P[x[0]].id);
  });
  /* job cards: one open home job, one done last month (sample, no real names) */
  rec('ptask', { t: 'Rear extension elevation (sample)', pri: 'High', st: 'Working on it', date: addDays(t, 14), sort: 9, steps: [{ id: 's1', t: 'Get the drawings signed off', done: true }, { id: 's2', t: 'Book the groundworks', done: false }], materials: [{ id: 'm1', t: 'Bifold doors, 4 m', done: false }, { id: 'm2', t: 'Steels', done: true }], people: [{ id: 'p1', name: 'The architect (sample)', phone: '07000 000000', note: 'Elevation drawings' }], refs: [{ id: 'r1', t: 'https://example.com/bifold-guide' }], photos: [] }, null, P[1].id);
  rec('ptask', { t: 'New garden fence (sample)', pri: 'Medium', st: 'Done', done_at: addDays(t, -25), sort: 10, steps: [{ id: 's1', t: 'Posts in', done: true }, { id: 's2', t: 'Panels on', done: true }], photos: [{ path: 'sample/fence-now.svg', kind: 'now', at: addDays(t, -40) + 'T10:00:00Z', size: 1000 }, { path: 'sample/fence-posts.svg', kind: 'progress', day: addDays(t, -34), phase: null, at: addDays(t, -34) + 'T10:00:00Z', size: 1000 }, { path: 'sample/fence-panels.svg', kind: 'progress', day: addDays(t, -30), phase: null, at: addDays(t, -30) + 'T10:00:00Z', size: 1000 }, { path: 'sample/fence-done.svg', kind: 'progress', day: addDays(t, -25), phase: null, at: addDays(t, -25) + 'T10:00:00Z', size: 1000 }] }, null, P[1].id);
  /* 19 Dec: a phased home job laid out like his voice note (sample text, no photos of his) */
  rec('ptask', { t: 'Garage renovation (sample)', pri: 'High', st: 'Working on it', date: addDays(t, 60), sort: 11, materials: [{ id: 'm1', t: 'LED batten lights x 6', done: true }, { id: 'm2', t: 'New up and over door', done: false }, { id: 'm3', t: 'Ready mix concrete for the base', done: false }], steps: [{ id: 's1', t: 'Clear out the garage', done: true }, { id: 's2', t: 'Book the electrician', done: false }], phases: [{ id: 'f1', t: 'Put the base down', items: [{ id: 'i1', t: 'Dig out and level', done: true }, { id: 'i2', t: 'Shutter and pour the concrete', done: true }] }, { id: 'f2', t: 'Knock the wall through', items: [{ id: 'i3', t: 'Lintel in', done: true }, { id: 'i4', t: 'Make good the brickwork', done: false }] }, { id: 'f3', t: 'Lights and electrics in', items: [{ id: 'i5', t: 'First fix wiring', done: false }, { id: 'i6', t: 'Fit the lights', done: false }] }], photos: [{ path: 'sample/garage-now.svg', kind: 'now', at: addDays(t, -30) + 'T10:00:00Z', size: 1000 }, { path: 'sample/garage-goal.svg', kind: 'goal', at: addDays(t, -30) + 'T10:00:00Z', size: 1000 }, { path: 'sample/garage-dug.svg', kind: 'progress', day: addDays(t, -21), phase: 'f1', at: addDays(t, -21) + 'T10:00:00Z', size: 1000 }, { path: 'sample/garage-base.svg', kind: 'progress', day: addDays(t, -14), phase: 'f1', at: addDays(t, -14) + 'T10:00:00Z', size: 1000 }, { path: 'sample/garage-wall.svg', kind: 'progress', day: addDays(t, -4), phase: 'f2', at: addDays(t, -4) + 'T10:00:00Z', size: 1000 }] }, null, P[1].id);
  var RS = ['Complete Next day diary', 'Set Alarms', 'Update Todo list', 'Answer ALL unread WhatsApp messages', 'Read Reflect', 'Review goals', 'Meal prep', 'Supplements', 'Gym bag packed', 'Work clothes ready', 'Take crohn\'s medication', 'Meditation'];
  rec('reset_cfg', { items: RS.map(function (x, i) { return { id: 'r' + (i + 1), t: x, from: addDays(t, -24) }; }) });
  for (var nn = 24; nn >= 1; nn--) { var nd = addDays(t, -nn), got = nn === 10 ? 0 : nn % 7 === 3 ? 8 : 12; for (var k = 1; k <= got; k++) db.ticks.push({ kind: 'reset', ref: 'r' + k, day: nd, key: 'done', created_at: nowIso() }); }
  rec('diary', { anchors: [{ id: 'a1', at: '04:00', t: 'Wake up', items: [{ id: 'i1', t: 'Shower' }, { id: 'i2', t: 'Coffee' }, { id: 'i3', t: 'Supplements' }, { id: 'i4', t: 'Pray' }] }, { id: 'a2', at: '05:00', t: 'Leave house', items: [] }, { id: 'a3', at: '05:30', t: 'Arrive at the workshop', items: [] }, { id: 'a4', at: '12:30', t: 'Lunch', items: [] }, { id: 'a5', at: '15:00', t: 'Leave the workshop', items: [] }, { id: 'a6', at: '16:00', t: 'Travel home', items: [] }, { id: 'a7', at: '17:00', t: 'Gym', items: [] }],
    priority: 'Send out all invoices (sample)', list: [{ id: 'l1', t: 'Text the supplier about the parts order (sample)' }, { id: 'l2', t: 'Credit control meeting' }, { id: 'l3', t: 'Workshop prep' }], notes: '' }, t);
  ['a1', 'i1', 'i2', 'i3'].forEach(function (k) { db.ticks.push({ kind: 'diary', ref: k, day: t, key: 'done', created_at: nowIso() }); });
  rec('mindset', { m1: 'My family and my health (sample)', m2: 'Get the lease signed (sample)', m3: 'Calm, Disciplined', m_at: nowIso(), e1: 'Good morning in the workshop (sample)', e2: 'Start the paperwork earlier (sample)', e3: 'Yes', e_at: nowIso() }, addDays(t, -1));
  rec('mindset', { m1: 'The team (sample)', m2: 'Clear the invoices (sample)', m3: 'Professional', m_at: nowIso(), e1: 'Invoices out on time (sample)', e2: 'Less time on the phone (sample)', e3: 'Partly', e_at: nowIso() }, addDays(t, -2));
  rec('venture', { name: 'Steak and jazz bar', stage: 'Numbers', cost: 250000, profit: 60000, months: 9, risks: '', next: '' });
  rec('venture', { name: 'Truck rental expansion', stage: 'Researching', cost: 90000, profit: 40000, months: 4, risks: 'Utilisation in winter', next: 'Price 5 more units', next_date: addDays(t, 10) });
  rec('venture', { name: 'Container storage', stage: 'Idea', cost: 30000, profit: 0, months: 3, risks: '', next: 'Find a yard corner' });
  /* property */
  rec('listing', { title: '5 acre smallholding, Cranleigh (sample)', url: 'https://example.com', type: 'Smallholding', deal: 'Buy', price: 1150000, size: '5 acres', location: 'Cranleigh', status: 'Viewing booked', history: [{ d: addDays(t, -30), price: 1250000 }] });
  rec('listing', { title: 'Workshop unit, 6,000 sq ft (sample)', url: 'https://example.com', type: 'Workshop or unit', deal: 'Rent', price: 48000, size: '6,000 sq ft', location: 'Heathrow', status: 'Saved' });
  rec('listing', { title: 'Paddock and barn (sample)', url: 'https://example.com', type: 'Land', deal: 'Buy', price: 425000, size: '3 acres', location: 'Ewhurst', status: 'Saved' });
  /* growth */
  rec('goal', { title: 'Fill the tax and house pots', horizon: 'Year', due: addDays(t, 300), area: 'Money', progress: 40, measure: 'Pot balances' });
  rec('goal', { title: 'Second workshop open', horizon: 'Year', due: addDays(t, 200), area: 'Workshop', progress: 25, measure: 'Doors open' });
  rec('goal', { title: 'Down to 92 kg', horizon: 'Quarter', due: addDays(t, 80), area: 'Personal', progress: 55, measure: 'Weekly weigh-in' });
  rec('goal', { title: 'Two date nights a month', horizon: 'Month', due: addDays(t, 20), area: 'Family', progress: 50, measure: 'Calendar' });
  rec('milestone', { title: 'Lease signed on the new unit', date: addDays(t, 30), done: false });
  rec('milestone', { title: 'Tax pot halfway', date: addDays(t, -10), done: true });
  var H = ['Gym or swim', 'Read 20 pages', 'No phone after 21:00', '3 litres of water'].map(function (n) { return rec('habit', { name: n }); });
  for (var d = 1; d <= 14; d++) H.forEach(function (h, j) { if ((d + j) % 3) rec('habit_tick', { h: h.id }, addDays(t, -d)); });
  // 28 Dec: plans written like a real one, with headings and lines to tick, so the full page and ticks show in the demo.
  var P1 = 'MY 12-MONTH PLAN\n\nA year of steady growth, a calmer diary and more time at home.\n\n💰 Money\n* Clear the van finance.\n* Tax pot full by January.\n* Build savings to six months of costs.\n\n📈 Business\n* Second workshop open and profitable.\n* Hire a workshop manager.\n* Every job priced from the HQ.\n\n❤️ Family\n* Two date nights a month.\n* A week away in the summer, phone off.\n\n🧠 Me\n* Down to 92 kg.\n* Read 12 books.';
  var P5 = 'MY 5-YEAR PLAN\n\nThree businesses running without me day to day.\n\n🏡 Property\n☐ Second unit bought outright.\n☐ Property portfolio of 5.\n\n📈 Business\n☐ A holiday let by the coast.\n☐ A manager in every business.\n\n────────\n\nWhy it matters\n\nSo the family gets my best hours, not what is left over.';
  [['1', P1, { 'clear the van finance.': true, 'tax pot full by january.': true, 'two date nights a month.': true, 'read 12 books.': true }, 40], ['3', 'Second unit bought outright. Three businesses running without me day to day.', null, 20], ['5', P5, { 'second unit bought outright.': true }, 15], ['10', 'Financially free. Time with the family first.', null, null]].forEach(function (x) { var d = { h: x[0], text: x[1] }; if (x[2]) d.ticks = x[2]; if (x[3] != null) d.score = x[3]; rec('lifeplan', d); });
  rec('decision', { title: 'Second unit: rent before buying', date: addDays(t, -12), review: addDays(t, 80), options: 'Buy a unit, rent a unit, extend the current one', risks: 'Rent rises', chosen: 'Rent for 3 years, keep cash for fit-out', outcome: '', lessons: '' });
  [-2, -1, 0].forEach(function (k) { var d0 = new Date(t.slice(0, 8) + '01T12:00:00Z'); d0.setUTCMonth(d0.getUTCMonth() + k); rec('scorecard', { s: { Health: 6 + (k + 2) % 3, Family: 7, Wealth: 7 + (k === 0 ? 1 : 0), Business: 8, Mindset: 6, Fun: 5 + (k + 2) % 2 }, notes: '' }, d0.toISOString().slice(0, 10)); });
  rec('pref', { key: 'score_targets', v: { Health: 9, Fun: 7 } });
  rec('book', { title: 'The Psychology of Money', author: 'Morgan Housel', status: 'Reading' });
  rec('book', { title: 'Can\'t Hurt Me', author: 'David Goggins', status: 'Read', finished: addDays(t, -40), takeaway: 'You are only at 40 percent.' });
  rec('book', { title: 'The E-Myth Revisited', author: 'Michael Gerber', status: 'Want to read' });
  /* 20 Dec: daily goals with ticks, social media numbers typed in, and one brain dump note saved the old way (all sample) */
  var DG = [rec('goal', { title: '10,000 steps (sample)', horizon: 'Day', area: 'Personal', progress: 0 }), rec('goal', { title: 'Read 20 pages (sample)', horizon: 'Day', area: 'Personal', progress: 0 })];
  for (var gd = 1; gd <= 6; gd++) DG.forEach(function (g, j) { if ((gd + j) % 2) rec('goal_tick', { g: g.id }, addDays(t, -gd)); });
  rec('goal', { title: 'Finish the garage (sample)', horizon: 'Week', due: addDays(t, 5), area: 'Personal', progress: 100, measure: 'Doors on' });
  [['Instagram', 1180, 9400, 34], ['Facebook', 2350, 5200, 12], ['TikTok', 640, 21000, 61]].forEach(function (x) { for (var w = 4; w >= 0; w--) rec('social_stat', { p: x[0], followers: x[1] + (4 - w) * x[3], views: Math.round(x[2] * (1 + (4 - w) * 0.09)) }, addDays(t, -w * 7)); });
  rec('pentry', { type: 'Note', title: 'Voice note ' + addDays(t, -2), body: 'Price up a second ramp for the workshop (sample)' }, null, P[0].id);
  /* journal and health */
  rec('journal', { text: 'Good day. The new unit looks right; need to push on the lease terms.' }, addDays(t, -1));
  rec('journal', { text: 'Long day at the yard. Gym after. Sleep earlier this week.' }, addDays(t, -3));
  // 28 Dec: three weeks of daily basics so the water and protein graphs have a shape.
  for (var hb = 1; hb <= 21; hb++) if (hb % 5) rec('health_day', { water: [2, 2.5, 3, 1.5, 3.5, 2.5][hb % 6], protein: [150, 180, 120, 200, 165, 140][hb % 6], meds: true, supps: hb % 3 > 0 }, addDays(t, -hb));
  rec('health_day', { water: 1.5, protein: 90, meds: true, supps: true }, t);
  for (var h = 30; h >= 1; h--) rec('health_log', { weight: Math.round((98 - (30 - h) * 0.12) * 10) / 10, steps: 6000 + (h * 523) % 7000, sleep_hrs: 6 + (h % 4) / 2, resting_hr: 58 + h % 6, from: 'Sample' }, addDays(t, -h));
  /* 27 Dec: the last week as if sent by the HQ Health Shortcut (sample numbers), for the Apple Health overview */
  db.records.forEach(function (r) { if (r.kind === 'health_log' && r.day >= addDays(t, -6)) { r.data.from = 'Apple Health'; r.data.active_kcal = 380 + (r.data.steps % 9) * 41; if (r.data.steps % 3) { r.data.workouts = 1; r.data.workout_mins = 30 + (r.data.steps % 4) * 10; } } });
  rec('health_log', { weight: 94.4, steps: 4210, active_kcal: 265, resting_hr: 59, sleep_hrs: 7.25, workouts: 1, workout_mins: 45, from: 'Apple Health' }, t);
  rec('checkup', { name: 'Dentist', due: addDays(t, 9), every: 6 });
  rec('checkup', { name: 'Blood test', due: addDays(t, 60), every: 12 });
  /* delegation and reviews */
  rec('deleg', { task: 'Quote for the unit fit-out', who: 'Office manager (sample)', due: addDays(t, 1), chase: t, status: 'Open', notes: '' });
  rec('deleg', { task: 'Book the van service', who: 'PA (sample)', due: addDays(t, -1), chase: addDays(t, -2), status: 'Open', notes: '' });
  rec('deleg', { task: 'Renew the trade waste contract', who: 'Yard manager (sample)', due: addDays(t, 12), chase: addDays(t, 8), status: 'Open', notes: '' });
  paSeed(db);
  rec('review', { type: 'weekly', went: 'Two new fleet enquiries.', improve: 'Gym only 3 times.', focus: 'Lease terms on the new unit.' }, addDays(m, -7));
  return db;
}

// The PA section (31 Dec): her task group on Projects, something delegated to her, her day and a PA document. Added to older demo copies once.
function paSeed(db) {
  var t = ukDay(), rec = function (kind, data, day, parent) { var r = { id: uuid(), kind: kind, parent: parent || null, day: day || null, data: data, created_at: nowIso(), updated_at: nowIso() }; db.records.push(r); return r; };
  var n = db.records.filter(function (r) { return r.kind === 'project'; }).length;
  var g = rec('project', { name: 'Danielle todo list', status: 'Active', sort: n });
  [['Renew the fleet insurance (sample)', 'High', addDays(t, 5)], ['Book training for the techs (sample)', 'Medium', addDays(t, 2)], ['Chase the MOT certificates (sample)', null, null], ['Order new uniforms (sample)', 'Low', addDays(t, 14)]].forEach(function (x, i) { rec('ptask', { t: x[0], pri: x[1], st: null, date: x[2], sort: i }, null, g.id); });
  rec('deleg', { task: 'Send the van keys to the bodyshop (sample)', who: 'Danielle', due: addDays(t, 1), chase: t, status: 'Open', notes: '' });
  rec('pa_todo', { t: 'Post the HMRC letter (sample)', done: true, by: 'pa' }, t);
  rec('pa_todo', { t: 'Ring the tyre supplier (sample)', done: false, by: 'george' }, t);
  rec('pa_todo', { t: 'File last week\'s invoices (sample)', done: false, by: 'pa' }, addDays(t, -1));
  rec('doc', { title: 'Fleet insurance 2026 (sample)', cat: 'Insurance', renewal: addDays(t, 40), by: 'pa', by_name: 'Danielle' });
  db.pa1 = true;
}
var db;
function save() { try { localStorage.setItem(STORE, JSON.stringify(db)); } catch (e) { console.warn('demo save', e); } }
function load() {
  // Older demo copies are dead weight: drop them so this one has the room (browsers allow about 5 MB).
  try { Object.keys(localStorage).forEach(function (k) { if (/^grn\.demo\.v\d+$/.test(k) && k !== STORE) localStorage.removeItem(k); }); } catch (e) {}
  if (/[?&]reset=1/.test(location.search)) { localStorage.removeItem(STORE); localStorage.removeItem('grn.view'); sessionStorage.removeItem('grn.s'); history.replaceState(null, '', location.pathname + location.search.replace(/[?&]reset=1/, '').replace(/^&/, '?') + location.hash); }
  try { db = JSON.parse(localStorage.getItem(STORE)); } catch (e) { db = null; }
  if (!db || db.v !== 7) { db = seed(); save(); }
  if (!db.pa1) { paSeed(db); save(); }
}
load();

/* ---------- a small PostgREST in the browser ---------- */
var DEF = {
  events: { area: 'Personal', notes: null, done: false, source: 'app', task_id: null },
  notes: { source: 'typed', processed: false, actions: null },
  pots: { balance: 0, target: null, deadline: null, start_balance: null, sort: 0, archived: false },
  records: { parent: null, day: null, data: {} },
  routines: { area: 'Personal', days: [1, 2, 3, 4, 5, 6, 7], items: [], fixed: true, active: true, sort: 0 },
  tasks: { area: 'Personal', minutes: 30, notes: null, status: 'open', note_id: null, done_at: null },
  days: { goal: null, move_kind: null, move_minutes: null }, ticks: {}, pot_entries: {}, settings: {}
};
var NOID = { days: 1, ticks: 1, settings: 1 };
function cmp(a, b) { if (typeof a === 'number' && typeof b === 'number') return a - b; a = a == null ? '' : String(a); b = b == null ? '' : String(b); return a < b ? -1 : a > b ? 1 : 0; }
function val(row, k) { var v = row[k]; return typeof v === 'number' ? v : v; }
function test(row, k, expr) {
  var neg = false; if (expr.indexOf('not.') === 0) { neg = true; expr = expr.slice(4); }
  var i = expr.indexOf('.'), op = expr.slice(0, i), v = expr.slice(i + 1), x = val(row, k), r;
  var num = function (s) { return typeof x === 'number' && s !== '' && !isNaN(+s) ? +s : s; };
  if (op === 'eq') r = String(x) === v; else if (op === 'neq') r = String(x) !== v;
  else if (op === 'lt') r = cmp(x, num(v)) < 0; else if (op === 'lte') r = cmp(x, num(v)) <= 0;
  else if (op === 'gt') r = cmp(x, num(v)) > 0; else if (op === 'gte') r = cmp(x, num(v)) >= 0;
  else if (op === 'in') r = v.replace(/^\(|\)$/g, '').split(',').indexOf(String(x)) >= 0;
  else if (op === 'is') r = v === 'null' ? x == null : String(x) === v;
  else r = true;
  return neg ? !r : r;
}
function parse(path) {
  var q = path.indexOf('?'), table = q < 0 ? path : path.slice(0, q), qs = q < 0 ? '' : path.slice(q + 1), f = [], o = {};
  qs.split('&').filter(Boolean).forEach(function (p) { var e = p.indexOf('='), k = decodeURIComponent(p.slice(0, e)), v = decodeURIComponent(p.slice(e + 1)); if (k === 'order' || k === 'limit' || k === 'select' || k === 'on_conflict') o[k] = v; else f.push([k, v]); });
  return { table: table, f: f, o: o };
}
function rows(p) {
  var list = (db[p.table] || []).filter(function (r) { return p.f.every(function (x) { return test(r, x[0], x[1]); }); });
  if (p.o.order) { var ks = p.o.order.split(',').map(function (s) { var a = s.split('.'); return [a[0], a[1] === 'desc' ? -1 : 1]; }); list = list.slice().sort(function (a, b) { for (var i = 0; i < ks.length; i++) { var c = cmp(a[ks[i][0]], b[ks[i][0]]) * ks[i][1]; if (c) return c; } return 0; }); }
  if (p.o.limit) list = list.slice(0, +p.o.limit);
  return list;
}
function clone(x) { return JSON.parse(JSON.stringify(x)); }
function norm(table, r) { if (table === 'routines') ['start_time', 'end_time'].forEach(function (k) { if (r[k] && /^\d\d:\d\d$/.test(r[k])) r[k] += ':00'; }); return r; }
function rest(method, path, body, prefer, who) {
  var p = parse(path), T = p.table;
  if (!db[T]) return [404, { message: 'Not in the demo' }];
  if (who && who !== OWNER) {
    var v = viewerOf(who);
    if (v && isPa(v)) return paRest(v, method, p, body);
    if (method === 'GET') return [200, clone(v ? rows(p).filter(function (r) { return viewerRow(v, T, r); }) : [])];
    if (method === 'POST') return [403, { code: '42501', message: 'new row violates row-level security policy for table "' + T + '"' }];
    return [200, []];
  }
  if (method === 'GET') { var out = rows(p); if (p.o.select && p.o.select !== '*') { var cols = p.o.select.split(','); out = out.map(function (r) { var o = {}; cols.forEach(function (c) { o[c] = r[c]; }); return o; }); } return [200, clone(out)]; }
  if (method === 'POST') {
    var list = Array.isArray(body) ? body : [body], made = [], merge = /merge-duplicates/.test(prefer || ''), keys = p.o.on_conflict ? p.o.on_conflict.split(',') : ['id'];
    list.forEach(function (b) {
      var ex = merge ? db[T].filter(function (r) { return keys.every(function (k) { return String(r[k]) === String(b[k]); }); })[0] : null;
      if (ex) { Object.assign(ex, clone(b), { updated_at: nowIso() }); norm(T, ex); made.push(ex); return; }
      var r = Object.assign({}, clone(DEF[T] || {}), NOID[T] ? {} : { id: uuid() }, { created_at: nowIso(), updated_at: nowIso() }, clone(b));
      if (T === 'pots' && !r.start_date) r.start_date = ukDay();
      norm(T, r); db[T].push(r); made.push(r);
    });
    save(); return [201, clone(made)];
  }
  if (method === 'PATCH') { var hit = rows(p); hit.forEach(function (r) { Object.assign(r, clone(body), { updated_at: nowIso() }); norm(T, r); }); save(); return [200, clone(hit)]; }
  if (method === 'DELETE') { var gone = rows(p); db[T] = db[T].filter(function (r) { return gone.indexOf(r) < 0; }); save(); return [200, null]; }
  return [405, { message: 'method' }];
}

/* ---------- the functions ---------- */
// Demo sessions carry the email like the real ones, so the page can tell George from a view-only login (23 Dec).
var OWNER = 'owner@grn-hq.apexlineai.com';
function b64e(x) { return btoa(unescape(encodeURIComponent(x))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); }
function session(email) { var t = 'eyJhbGciOiJub25lIn0.' + b64e(JSON.stringify({ email: email || OWNER, role: 'authenticated' })) + '.demo'; return { access_token: t, refresh_token: t, expires_at: Math.floor(Date.now() / 1000) + 7 * 86400 }; }
function callerOf(tok) {
  tok = String(tok || '').replace(/^Bearer\s+/i, '');
  if (tok === 'demo') return OWNER;
  try { return JSON.parse(decodeURIComponent(escape(atob(tok.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))))).email || ''; } catch (e) { return ''; }
}
function viewerOf(email) { var m = /^viewer-(.+)@/.exec(email || ''); if (!m) return null; return (db.viewers || []).filter(function (v) { return v.id === m[1] && v.used; })[0] || null; }
// The same rules as tools/golive_viewer.sql: a viewer reads only what George ticked, and can write nothing.
var VK = { project: 'projects', ptask: 'projects', goal: 'goals', goal_tick: 'goals', milestone: 'goals', fs_goals: 'goals', fs_week: 'goals', deleg: 'delegate', habit: 'growth', habit_tick: 'growth', lifeplan: 'growth', decision: 'growth', scorecard: 'growth', book: 'growth', social_stat: 'social' };
function viewerRow(v, T, r) {
  var can = function (k) { return v.pages.indexOf(k) >= 0; };
  if (T === 'records') return !!VK[r.kind] && can(VK[r.kind]);
  if (T === 'days') return can('goals');
  if (T === 'pots' || T === 'pot_entries') return can('pots');
  return false;
}
/* The PA login (31 Dec), the same rules as tools/golive_pa.sql: pages exactly ['pa']; reads pa_todo, her group and its tasks, delegs with
   her name, PA docs; adds pa_todo, tasks into her group, PA docs under pa/; changes those (still hers after), and her delegs; deletes
   pa_todo only. Nothing in any other table. */
function isPa(v) { return v.pages.length === 1 && v.pages[0] === 'pa'; }
function paRow(v, r, w) {
  var n = (v.name || '').toLowerCase(), d = r.data || {};
  if (r.kind === 'pa_todo') return true;
  if (r.kind === 'ptask') return !!r.parent && r.parent === v.pa_group;
  if (r.kind === 'project') return !w && r.id === v.pa_group;
  if (r.kind === 'deleg') return !w && n.length >= 2 && String(d.who || '').toLowerCase().indexOf(n) >= 0;
  if (r.kind === 'doc') return d.by === 'pa' && (d.path == null || (/^pa\//.test(d.path) && d.path.indexOf('..') < 0));
  return false;
}
// The pa_guard trigger in tools/golive_pa.sql: kind, parent and id never change; on a task only the tick, the today pick and her note;
// on a deleg only status, done, done_by and her note; on a PA doc only title, type, renewal and notes; her to-dos freely.
var PA_KEEP = { ptask: ['st', 'done_at', 'today', 'today_at', 'pa_note'], deleg: ['status', 'done', 'done_by', 'pa_note'], doc: ['title', 'cat', 'renewal', 'notes'] };
function paGuard(o, n) {
  if (n.kind !== o.kind || (n.parent || null) !== (o.parent || null) || n.id !== o.id) return false;
  if (o.kind === 'pa_todo') return true;
  var keep = PA_KEEP[o.kind] || [], strip = function (d) { var c = {}; Object.keys(d || {}).forEach(function (k) { if (keep.indexOf(k) < 0 && d[k] !== undefined) c[k] = d[k]; }); return JSON.stringify(Object.keys(c).sort().map(function (k) { return [k, c[k]]; })); };
  if ((n.day || null) !== (o.day || null) || strip(n.data) !== strip(o.data)) return false;
  if (o.kind === 'ptask' && (n.data || {}).st !== (o.data || {}).st && (n.data || {}).st != null && n.data.st !== 'Done') return false;
  return true;
}
function paRest(v, method, p, body) {
  var T = p.table, deny = [403, { code: '42501', message: 'new row violates row-level security policy for table "' + T + '"' }];
  if (T !== 'records') return method === 'GET' ? [200, []] : method === 'POST' ? deny : [200, []];
  var mine = rows(p).filter(function (r) { return paRow(v, r, false); });
  if (method === 'GET') return [200, clone(mine)];
  if (method === 'POST') { var list = Array.isArray(body) ? body : [body]; if (!list.every(function (b) { return paRow(v, { id: null, kind: b.kind, parent: b.parent || null, data: b.data || {} }, true); })) return deny; return rest(method, 'records', body, '', OWNER); }
  if (method === 'PATCH') {
    var can = mine.filter(function (r) { return paRow(v, r, true) || r.kind === 'deleg'; });
    var bad = can.some(function (r) { var nr = Object.assign({}, r, clone(body)); return !(paRow(v, nr, true) || (nr.kind === 'deleg' && paRow(v, nr, false))) || !paGuard(r, nr); });
    if (bad) return deny;
    can.forEach(function (r) { Object.assign(r, clone(body), { updated_at: nowIso() }); }); save(); return [200, clone(can)];
  }
  if (method === 'DELETE') { var gone = mine.filter(function (r) { return r.kind === 'pa_todo'; }); db.records = db.records.filter(function (r) { return gone.indexOf(r) < 0; }); save(); return [200, null]; }
  return [405, {}];
}
function busy(from, to) {
  var out = db.events.filter(function (e) { return e.start_at < to.toISOString() && e.end_at > from.toISOString(); }).map(function (e) { return { s: +new Date(e.start_at), e: +new Date(e.end_at) }; });
  for (var d = new Date(from.getTime()); d < to; d = new Date(d.getTime() + 86400000)) { var day = ukDay(d), dow = ((new Date(day + 'T12:00:00Z').getUTCDay() + 6) % 7) + 1; db.routines.forEach(function (r) { if (r.active && r.days.indexOf(dow) >= 0) out.push({ s: +fromUK(day, r.start_time.slice(0, 5)), e: +fromUK(day, r.end_time.slice(0, 5)) }); }); }
  return out;
}
function freeSlot(minutes, taken) {
  var now = Date.now(), q = 15 * 60000, t = Math.ceil((now + 5 * 60000) / q) * q, end = now + 7 * 86400000, b = taken.concat(busy(new Date(now), new Date(end)));
  while (t < end) { var hm = ukLocal(new Date(t)).slice(11), e = t + minutes * 60000, eh = ukLocal(new Date(e)).slice(11); if (hm >= '08:00' && eh <= '18:00' && eh > hm && !b.some(function (x) { return x.s < e && x.e > t; })) return { s: t, e: e }; t += q; }
  return null;
}
function processNote(id) {
  var n = db.notes.filter(function (x) { return x.id === id; })[0]; if (!n) return { by: 'simple', actions: [] };
  var text = n.body, re = /\b(put|drop|add|stick)\b[^.]{0,30}\b(calendar|diary)\b/i, place = re.test(text);
  var parts = text.replace(/\b(put|drop|add|stick)\b[^.]{0,30}\b(calendar|diary)\b[^.]*\.?/ig, '').split(/(?:[.!?\n;]+|\band then\b|\balso\b)/i).map(function (s) { return s.trim(); }).filter(function (s) { return s.split(/\s+/).length >= 2; });
  var area = function (s) { return /\b(workshop|noble|lorr|truck|hgv|mot|fitter|trailer|ramp|parts)/i.test(s) ? 'Workshop' : /\b(skip|leg|waste|yard|grab)/i.test(s) ? 'LEG' : 'Personal'; };
  var placed = [], made = [];
  parts.slice(0, 12).forEach(function (s) {
    var task = rest('POST', 'tasks', { title: (s[0].toUpperCase() + s.slice(1)).slice(0, 60), minutes: 30, area: area(s), note_id: n.id })[1][0];
    var slot = place ? freeSlot(30, placed) : null;
    if (slot) { placed.push(slot); rest('POST', 'events', { title: task.title, area: task.area, start_at: new Date(slot.s).toISOString(), end_at: new Date(slot.e).toISOString(), source: 'voice', task_id: task.id }); rest('PATCH', 'tasks?id=eq.' + task.id, { status: 'placed' }); }
    made.push({ id: task.id, title: task.title, minutes: task.minutes, area: task.area, placed: slot ? new Date(slot.s).toISOString() : null });
  });
  n.processed = true; n.actions = { by: 'simple', items: made }; save();
  return { by: 'simple', actions: made };
}
var NEWS = [['Economy', 'Sample headline: UK growth figures out this week'], ['Rates', 'Sample headline: what the next rate decision could mean for mortgages'], ['Property', 'Sample headline: rural land prices hold steady'], ['Tech and AI', 'Sample headline: AI tools small firms are using'], ['Tax', 'Sample headline: self assessment deadline reminders'], ['Surrey', 'Sample headline: roadworks planned near Cranleigh'], ['Heathrow area', 'Sample headline: freight volumes at Heathrow']];
function newKey() { var a = new Uint8Array(24); crypto.getRandomValues(a); return b64e(String.fromCharCode.apply(null, a)).slice(0, 32); }
function newCode() { var a = new Uint32Array(1), c; do { crypto.getRandomValues(a); c = String(a[0] % 1000000); while (c.length < 6) c = '0' + c; } while (/^(\d)\1{5}$/.test(c)); return c; }
var VPAGES = ['projects', 'goals', 'delegate', 'growth', 'pots', 'social', 'pa'];
function vPages(p) { var l = Array.isArray(p) ? p.filter(function (x, i) { return VPAGES.indexOf(x) >= 0 && p.indexOf(x) === i; }) : []; return l.indexOf('pa') >= 0 ? ['pa'] : l; }
function vGroup(g) { return typeof g === 'string' && /^[0-9a-f-]{36}$/.test(g) ? g : null; }
function viewerAuth(b, who) {
  db.viewers = db.viewers || [];
  if (b.action === 'viewer-login') {
    var v = db.viewers.filter(function (x) { return x.id === b.id; })[0], bad = 'That link or code is not right. Ask George for a new one.';
    if (!v || v.key !== b.key) return [401, { error: bad }];
    if (v.locked_until && v.locked_until > Date.now()) return [429, { error: 'Too many wrong codes. Try again in a few minutes.' }];
    if (b.code !== v.code) { v.fails = (v.fails || 0) + 1; if (v.fails >= 5) v.locked_until = Date.now() + 15 * 60000; save(); return [401, { error: v.fails >= 5 ? 'Too many wrong codes. Locked for 15 minutes.' : 'That code is not right.' }]; }
    v.used = true; v.fails = 0; v.locked_until = null; v.last_seen = nowIso(); save();
    return [200, { session: session('viewer-' + v.id + '@grn-hq.apexlineai.com') }];
  }
  if (b.action === 'whoami') {
    if (who === OWNER) return [200, { role: 'owner' }];
    var me = viewerOf(who); if (!me) return [401, { error: 'George has switched this view off.' }];
    me.last_seen = nowIso(); save();
    var lp = db.records.filter(function (r) { return r.kind === 'pref' && r.data && r.data.key === 'drive_links'; })[0], L = (lp && lp.data.v) || {};
    if (isPa(me)) return [200, { role: 'viewer', name: me.name, pages: ['pa'], pa_group: me.pa_group || null, links: {} }];
    return [200, { role: 'viewer', name: me.name, pages: vPages(me.pages), links: { focus: L.focus || null, cashflow: L.cashflow || null } }];
  }
  if (who !== OWNER) return [401, { error: 'Sign in first.' }];
  var find = function () { return db.viewers.filter(function (x) { return x.id === b.id; })[0]; };
  var nm = function (n) { return typeof n === 'string' && n.trim() ? n.trim().slice(0, 60) : 'Coach'; };
  if (b.action === 'viewer-list') return [200, { viewers: db.viewers.map(function (v) { return { id: v.id, name: v.name, pages: vPages(v.pages), pa_group: v.pa_group || null, created_at: v.created_at, last_seen: v.last_seen || null, locked: !!(v.locked_until && v.locked_until > Date.now()), used: !!v.used }; }) }];
  if (b.action === 'viewer-create') {
    var pg = vPages(b.pages), pa = pg.length === 1 && pg[0] === 'pa', same = db.viewers.filter(function (v) { return isPa(v) === pa; }).length;
    if (pa && same >= 1) return [409, { error: 'There is a PA login already. Give it a new link and code instead.' }];
    if (!pa && same >= 3) return [409, { error: 'You have 3 view-only logins already. Remove one first.' }];
    var nv = { id: uuid(), name: nm(b.name), pages: pg, pa_group: pa ? vGroup(b.pa_group) : null, key: newKey(), code: newCode(), created_at: nowIso(), used: false, fails: 0 };
    db.viewers.push(nv); save(); return [200, { id: nv.id, key: nv.key, code: nv.code }];
  }
  if (b.action === 'viewer-update') { var u = find(); if (!u) return [404, { error: 'Not found.' }]; u.name = nm(b.name); u.pages = vPages(b.pages); u.pa_group = isPa(u) ? vGroup(b.pa_group) : null; save(); return [200, { ok: true }]; }
  if (b.action === 'viewer-reset') { var r = find(); if (!r) return [404, { error: 'Not found.' }]; r.key = newKey(); r.code = newCode(); r.used = false; r.fails = 0; r.locked_until = null; save(); return [200, { id: r.id, key: r.key, code: r.code }]; }
  if (b.action === 'viewer-delete') { db.viewers = db.viewers.filter(function (x) { return x.id !== b.id; }); save(); return [200, { ok: true }]; }
  return null;
}
function fnCall(name, b, who) {
  if (name === 'hq-auth' && /^(viewer-|whoami$)/.test(b.action || '')) { var va = viewerAuth(b, who); if (va) return va; }
  if (who && who !== OWNER && name !== 'hq-weather' && name !== 'hq-feed' && !(name === 'hq-auth' && /^(status|pin)$/.test(b.action || ''))) return [401, { error: 'Sign in first.' }];
  if (name === 'hq-auth') {
    if (b.action === 'status') return [200, { ready: true, passkeys: 0, locked: false }];
    if (b.action === 'pin') return b.pin === db.auth.pin ? [200, { session: session() }] : [401, { error: 'Wrong PIN. The demo PIN is ' + PIN + '.' }];
    if (b.action === 'pin-change') { if (b.old !== db.auth.pin) return [401, { error: 'Current PIN is not right.' }]; db.auth.pin = b.pin; save(); return [200, { ok: true }]; }
    if (b.action === 'pk-list') return [200, { passkeys: [] }];
    return [400, { error: 'Face ID is not part of the demo.' }];
  }
  if (name === 'hq-notes') {
    if (b.action === 'process') return [200, processNote(String(b.note_id))];
    if (b.action === 'token-list') return [200, { tokens: [] }];
    return [400, { error: 'The iPhone shortcut is not part of the demo.' }];
  }
  if (name === 'hq-weather') return [200, { source: 'Sample', place: 'Colnbrook SL3 9PE', now: { temp: 7, text: 'Cloudy', wind: 9 }, today: { hi: 9, lo: 4, rain: 20, wind: 14, text: 'Cloudy' }, hours: [], days: [['Cloudy', 9, 4, 20], ['Light rain', 8, 5, 70], ['Partly cloudy', 10, 6, 30], ['Sunny', 11, 3, 5], ['Light showers', 9, 5, 55], ['Overcast', 8, 4, 25], ['Clear', 7, 1, 5]].map(function (x, i) { return { d: addDays(ukDay(), i), text: x[0], hi: x[1], lo: x[2], rain: x[3], wind: 10 + i }; }), line: 'Dry in working hours. Light wind.', tone: 'ok', at: nowIso() }];
  if (name === 'hq-feed') {
    if (b.action === 'news') return [200, { items: NEWS.map(function (x, i) { return { topic: x[0], t: x[1], src: 'Demo', link: '#', at: new Date(Date.now() - i * 3600000).toISOString() }; }), failed: [], fetched_at: nowIso() }];
    return [200, { ok: true, db_ms: 1, at: nowIso() }];
  }
  if (name === 'hq-caldav') {
    var cd = db.caldav = db.caldav || { linked: false, calendars: [], push_cal: null, log: [] };
    var CALS = [{ url: 'https://caldav.example.invalid/home/', name: 'Home', color: '#1BADF8', write: true }, { url: 'https://caldav.example.invalid/work/', name: 'Work', color: '#CC73E1', write: true }, { url: 'https://caldav.example.invalid/family/', name: 'Family (shared)', color: '#63DA38', write: false }];
    if (b.action === 'status') return [200, { linked: cd.linked, email: cd.email || null, calendars: cd.calendars, push_cal: cd.push_cal, safe: true, last_ok: cd.last_ok || null, last_error: null, waiting: 0, 'in': cd.linked ? db.events.filter(function (e) { return e.external; }).length : 0, out: 0, log: cd.log, secure_store: true }];
    if (b.action === 'test' || b.action === 'link') {
      if (!/@/.test(b.email || '') || String(b.password || '').replace(/-/g, '').length < 16) return [400, { error: 'Type your Apple ID email and the app-specific password (it looks like abcd-efgh-ijkl-mnop).' }];
      if (b.password !== 'abcd-efgh-ijkl-mnop') return [401, { error: "Apple didn't accept that. Check the app-specific password (it looks like abcd-efgh-ijkl-mnop) and your Apple ID email." }];
      if (b.action === 'test') return [200, { calendars: CALS }];
      cd.linked = true; cd.email = b.email; cd.push_cal = 'https://caldav.example.invalid/grn-hq/';
      cd.calendars = CALS.map(function (c) { var n = (b.calendars || []).filter(function (x) { return x.url === c.url; })[0] || {}; return Object.assign({}, c, { on: !!n.on, area: n.area || 'Personal' }); }).concat([{ url: cd.push_cal, name: 'GRN HQ', write: true, on: true, area: 'Personal' }]);
      cd.last_ok = nowIso(); cd.log = [{ dir: 'run', action: 'link', title: null }]; save();
      return [200, { ok: true, first: { pulled: 0 } }];
    }
    if (b.action === 'save') { cd.calendars = cd.calendars.map(function (c) { var n = (b.calendars || []).filter(function (x) { return x.url === c.url; })[0]; return n ? Object.assign({}, c, { on: !!n.on, area: n.area }) : c; }); save(); return [200, { ok: true }]; }
    if (b.action === 'sync') { if (!cd.linked) return [200, { skipped: 'not linked' }]; cd.last_ok = nowIso(); save(); return [200, { pulled: 0, updated: 0 }]; }
    if (b.action === 'unlink') { cd.linked = false; cd.calendars = []; save(); return [200, { ok: true }]; }
  }
  if (name === 'hq-ical') {
    db.feeds = db.feeds || [];
    if (b.action === 'feed-list') return [200, { feeds: db.feeds.filter(function (f) { return !f.revoked; }) }];
    if (b.action === 'feed-create') { db.feeds.push({ id: uuid(), name: b.name || 'iPhone', created_at: nowIso(), last_used_at: null }); save(); return [200, { url: 'https://example.invalid/grn-hq-demo.ics', webcal: 'webcal://example.invalid/grn-hq-demo.ics' }]; }
    if (b.action === 'feed-revoke') { db.feeds.forEach(function (f) { if (f.id === b.id) f.revoked = true; }); save(); return [200, { ok: true }]; }
  }
  return [404, { error: 'Not in the demo' }];
}

/* ---------- route every call to the database to the demo ---------- */
function reply(st, body) { return Promise.resolve(new Response(body == null ? '' : JSON.stringify(body), { status: st === 204 ? 200 : st, headers: { 'content-type': 'application/json' } })); }
window.fetch = function (input, init) {
  var url = typeof input === 'string' ? input : input.url;
  if (url.indexOf(SB) !== 0) return realFetch(input, init);
  init = init || {};
  var method = (init.method || 'GET').toUpperCase(), path = url.slice(SB.length), h = init.headers || {}, prefer = h.Prefer || h.prefer || '';
  var body = null; if (typeof init.body === 'string') { try { body = JSON.parse(init.body); } catch (e) { body = init.body; } }
  return new Promise(function (res) { setTimeout(res, 120); }).then(function () {
    var who = callerOf(h.Authorization || h.authorization);
    if (path.indexOf('/rest/v1/') === 0) { var r = rest(method, path.slice(9), body, prefer, who || 'anon'); return reply(r[0], r[1]); }
    if (path.indexOf('/functions/v1/') === 0) { var f = fnCall(path.slice(14).split('?')[0], body || {}, who); return reply(f[0], f[1]); }
    if (path.indexOf('/auth/v1/token') === 0) { var re = callerOf(body && body.refresh_token); if (re && re !== OWNER && !viewerOf(re)) return reply(400, { error: 'invalid_grant' }); return reply(200, session(re || OWNER)); }
    var sv = /^\/storage\/v1\/object\/(sign\/)?vault\/(.*)$/.exec(path), svw = viewerOf(who);
    if (sv && who !== OWNER && !(svw && isPa(svw) && method === 'POST' && /^pa\//.test(sv[2]) && sv[2].indexOf('..') < 0)) return reply(403, { message: 'new row violates row-level security policy' });
    if (path.indexOf('/storage/v1/object/sign/vault/') === 0) return reply(200, { signedURL: '/demo-file/' + path.slice(30) });
    if (path.indexOf('/storage/v1/object/vault/') === 0) { var k = path.slice(25); if (method === 'DELETE') { delete FILES[k]; return reply(200, {}); } FILES[k] = init.body; return reply(200, { Key: 'vault/' + k }); }
    return reply(404, { message: 'Not in the demo' });
  });
};
/* vault files open from memory in the demo */
document.addEventListener('DOMContentLoaded', function () {
  if (window.GRN) window.GRN.fileUrl = function (signed) { var k = signed.replace(/^\/demo-file\//, ''); if (k.indexOf('sample/') === 0) return 'samples/' + k.slice(7); return FILES[k] ? URL.createObjectURL(FILES[k]) : 'data:text/plain,This sample document has no file in the demo.'; };
});
/* Face ID needs the real address, so the demo signs in with the PIN only */
try { Object.defineProperty(window, 'PublicKeyCredential', { value: undefined, configurable: true }); } catch (e) {}
})();
