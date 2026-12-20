/* Noble live: the workshop's own database (Supabase, London) behind the same screens.
   - Sign in: username or first name + 4 digit PIN, checked on the server. A starting PIN has to be
     changed on the first sign in.
   - Everything the screens hold is kept on this device (IndexedDB) so the app opens with no signal.
   - Every change goes into a queue on the device first, then to the database as soon as there is
     signal ("3 waiting to send"). Each change keeps the time it was done on the device.
   - Changes from everyone else arrive live (realtime), with a pull every 30 seconds as a backstop.
   - Only the parts that changed are sent, so two people working on the same job keep both edits.
   - The database decides who sees what (money, pay, users): this file never decides that. */
(function () {
  'use strict';
  var WS = window.WS;
  var NB = window.NB = {};
  NB.URL = 'https://gqndktkpasendasoeiqc.supabase.co';
  NB.KEY = 'sb_publishable_ELTVLRtrOaDfnoNx0QTbMQ_3-Rnh9mB';
  NB.VERSION = '1.0';
  /* Which version this device is running, in words (6 Dec: Aaron Hunt's iPad sat on live.js v26 for a day and nobody could
     see it). live: the number on live.js in the page (live.js?v=31 is v31). sw: the newest copy of the app the service
     worker keeps on this device (noble-live-v130). Both go in every automatic report and in Settings > Devices and versions. */
  NB.CODE = { live: 0, sw: '' };
  (function () {
    var s = (document.currentScript && document.currentScript.src) || '';
    if (!/live\.js\?v=\d+/.test(s)) { var all = document.getElementsByTagName('script'); for (var i = 0; i < all.length; i++) if (/live\.js\?v=\d+/.test(all[i].src || '')) s = all[i].src; }
    var m = /live\.js\?v=(\d+)/.exec(s); NB.CODE.live = m ? +m[1] : 0;
    try {
      if (window.caches && caches.keys) caches.keys().then(function (ks) {
        var n = 0; ks.forEach(function (k) { var x = /^noble-live-v(\d+)$/.exec(k); if (x && +x[1] > n) n = +x[1]; });
        if (n) NB.CODE.sw = 'noble-live-v' + n;
      }).catch(function () { });
    } catch (e) { }
  })();
  NB.verText = function () { return 'v' + (NB.CODE.live || '?') + (NB.CODE.sw ? ', ' + NB.CODE.sw : ''); };

  /* collections kept one record per item; everything else is kept whole under its own name */
  var PER = ['operators', 'suppliers', 'vehicles', 'drivers', 'jobs', 'invoices', 'quotes', 'approvals', 'stock',
    'pos', 'bills', 'checks', 'campaigns', 'library', 'notifications', 'users', 'followUps', 'paySent',
    'prices', 'customer_prices', 'chases', 'forms', 'bookings', 'templates', 'pinRequests', 'overrides', 'xero_owed', 'xero_sales', 'devices', 'signoffs', 'purchases', 'xero_bills',
    'taskBoards', 'tasks', 'taskSeen', 'payAdj'];   // xero_bills: supplier bills read from Xero (server only); payAdj: pay amended on a job (19 Dec)
  var NEWEST_FIRST = { notifications: 1, paySent: 1, chases: 1, overrides: 1 };
  var SKIP = { v: 1, rev: 1, seedDay: 1, seededAt: 1, template: 1, walkaround: 1 };
  var MONEY_SETTINGS = ['bank', 'xero', 'overheads', 'cashflow', 'overheadsSuggest'];   // overheads: the rows on Business, Overheads; cashflow: the Cash flow screen; overheadsSuggest: rows from their sheet waiting for a Save. See money only
  var PAY_FIELDS = ['payType', 'payRate', 'costRate', 'otRate', 'holidayRate', 'sickPay'];
  var USER_SECRET = ['pin', 'secret', 'startPin'];

  /* the office and the fitter app keep their own sign in and their own copy on the device,
     so George can have both open on one laptop */
  function makeClient(kind) {
    NB.sb = window.supabase.createClient(NB.URL, NB.KEY, {
      auth: { persistSession: true, autoRefreshToken: true, storageKey: 'noble:auth:' + kind, detectSessionInUrl: false },
      realtime: { params: { eventsPerSecond: 20 } }
    });
  }

  /* ---------------------------------------------------------------- device store (IndexedDB) */
  var dbp = null;
  function idb() {
    if (dbp) return dbp;
    dbp = new Promise(function (ok, bad) {
      var r = indexedDB.open('noble-live-' + (NB.kind || 'office'), 1);
      r.onupgradeneeded = function () { r.result.createObjectStore('kv'); };
      r.onsuccess = function () { ok(r.result); };
      r.onerror = function () { bad(r.error); };
    });
    return dbp;
  }
  function kget(k) {
    return idb().then(function (db) {
      return new Promise(function (ok) {
        var q = db.transaction('kv').objectStore('kv').get(k);
        q.onsuccess = function () { ok(q.result); }; q.onerror = function () { ok(undefined); };
      });
    }).catch(function () { return undefined; });
  }
  function kset(k, v) {
    return idb().then(function (db) {
      return new Promise(function (ok) {
        var t = db.transaction('kv', 'readwrite'); t.objectStore('kv').put(v, k);
        t.oncomplete = function () { ok(true); }; t.onerror = function () { ok(false); };
      });
    }).catch(function () { return false; });
  }
  function kdel(k) {
    return idb().then(function (db) {
      return new Promise(function (ok) {
        var t = db.transaction('kv', 'readwrite'); t.objectStore('kv').delete(k);
        t.oncomplete = function () { ok(true); }; t.onerror = function () { ok(false); };
      });
    }).catch(function () { return false; });
  }
  /* several keys in one write: all of them are kept or none are, so a closed app never leaves half */
  function kput(o) {
    return idb().then(function (db) {
      return new Promise(function (ok) {
        var t = db.transaction('kv', 'readwrite'), st = t.objectStore('kv');
        Object.keys(o).forEach(function (k) { st.put(o[k], k); });
        t.oncomplete = function () { ok(true); }; t.onerror = t.onabort = function () { ok(false); };
      });
    }).catch(function () { return false; });
  }

  /* ---------------------------------------------------------------- state <-> records */
  function isObj(x) { return x && typeof x === 'object' && !Array.isArray(x); }
  function clone(x) { return x == null ? x : JSON.parse(JSON.stringify(x)); }
  /* a record written out with its keys in one fixed order. The database hands records back with their keys in its own
     order and the screens keep theirs, so comparing the two as written made every record a device had received look
     changed: it was sent back on every save, and every other device then sent it back again (3 Dec, the save storm). */
  function canonRep(k, v) {
    if (!v || typeof v !== 'object' || Array.isArray(v)) return v;
    var o = {}; Object.keys(v).sort().forEach(function (x) { o[x] = v[x]; }); return o;
  }
  function canon(x) { return JSON.stringify(x, canonRep); }
  NB.canon = canon;
  /* merge3 start: two devices saving the same job at the same moment (10 Dec, two iPads on one job). The same rules run
     in the database (app.merge3, Workshop/sql/noble_merge3.sql): b is what this device last had, m what it has now, t what
     the other side has. A list of things with ids (write ups, tasks, clocks, the history) keeps the other side's new ones
     and this device's new ones; the sheet merges item by item; the notes keep both sides' lines. Undefined = not there. */
  var M3_KEYS = { work: 1, tasks: 1, clockOns: 1, audit: 1, fitterNotes: 1, inspection: 1, parts: 1, helpers: 1, defects: 1, motSteps: 1 };
  /* 20 Dec: a field bigger than this goes as before, with no base (one job's write ups are 5.6 MB): the save never doubles in
     size or runs long on the server. Same limit in the database (noble_merge3.sql) */
  var M3_MAX = 300000;
  var M3_WHOLE = { parts: 1, defects: 1, partsRemoved: 1, photos: 1, videos: 1 };   // lists with no ids that never merge by position
  function m3base(old, k) { var v = old[k] === undefined ? null : old[k]; return canon(v).length > M3_MAX ? undefined : v; }
  NB.m3base = m3base;
  function m3eq(a, b) { return a === undefined || b === undefined ? a === b : canon(a) === canon(b); }
  function m3obj(x) { return !!x && typeof x === 'object' && !Array.isArray(x); }
  function m3mode(k, all) {
    /* clocks: per technician (20 Dec review: a clock matched on its start made a duplicate when the office mended a start while
       the iPad clocked off). Each technician's clocks come from the side that changed them; both changed: this save, as before */
    if (k === 'clockOns' && all.every(m3obj)) return 'fitter';
    if (all.every(function (e) { return m3obj(e) && (typeof e.id === 'string' || typeof e.id === 'number'); })) return 'id';
    if ((k === 'clockOns' || k === 'audit') && all.every(m3obj)) return k;
    if (k === 'motSteps' && all.every(function (e) { return m3obj(e) && (typeof e.step === 'string' || typeof e.step === 'number'); })) return 'step';   // MOT step sheets: one per step (20 Dec)
    if ((k === 'helpers' || k === 'photos' || k === 'videos') && all.every(function (e) { return e === null || typeof e !== 'object'; })) return 'v';   // plain ids: a set
    return null;
  }
  /* clocks and history lines have no id: matched on who and the minute, the 2nd one the same minute is a 2nd one (review 10 Dec) */
  function m3keys(arr, mode) {
    var n = {};
    return arr.map(function (x) { var k = m3key(x, mode); if (mode !== 'clockOns' && mode !== 'audit') return k; n[k] = (n[k] || 0) + 1; return k + '#' + (n[k] - 1); });
  }
  function m3key(x, mode) {
    if (mode === 'id') return 'i' + x.id;
    if (mode === 'v') return 'v' + canon(x);
    if (mode === 'step') return 's' + x.step;
    var s = function (v) { return v == null ? '' : String(v); };
    if (mode === 'clockOns') return s(x.fitterId) + '|' + s(x.start);
    return s(x.at) + '|' + s(x.who) + '|' + s(x.what);
  }
  function m3lines(b, m, t) {
    if (m === b || m === t) return t;
    if (t === b) return m;
    var bl = b.split('\n'), tl = t.split('\n');
    var add = m.split('\n').filter(function (l) { var i = bl.indexOf(l); if (i >= 0) { bl.splice(i, 1); return false; } return /[^ \t\r\n]/.test(l) && tl.indexOf(l) < 0; });
    if (!add.length) return t;
    var e = t.length; while (e > 0 && ' \t\r\n'.indexOf(t.charAt(e - 1)) >= 0) e--;
    return t.slice(0, e) + (e ? '\n' : '') + add.join('\n');
  }
  function merge3(b, m, t, k) {
    if (m3eq(m, b)) return t;
    if (m3eq(t, b) || m3eq(m, t)) return m;
    if (m3obj(m) && m3obj(t)) {
      var B = m3obj(b) ? b : {}, out = {}, ks = [];
      [B, m, t].forEach(function (o) { Object.keys(o).forEach(function (x) { if (ks.indexOf(x) < 0) ks.push(x); }); });
      ks.forEach(function (x) { var r = merge3(B[x], m[x], t[x], x); if (r !== undefined) out[x] = r; });
      return out;
    }
    if (Array.isArray(m) && Array.isArray(t)) {
      var A = Array.isArray(b) ? b : [], mode = m3mode(k, A.concat(m, t));
      /* no way to match the entries: by position only inside a sheet (fixed sections, items, readings); a parts or defects list
         goes whole from this save, as before, so two different lines are never blended into one (20 Dec review) */
      if (!mode) return !M3_WHOLE[k] && A.length === m.length && m.length === t.length ? m.map(function (x, i) { return merge3(A[i], x, t[i], k); }) : m;
      if (mode === 'fitter') {
        var fk = function (x) { return x.fitterId == null ? '' : String(x.fitterId); }, by = function (arr, f) { return canon(arr.filter(function (x) { return fk(x) === f; })); }, pickF = {};
        A.concat(t, m).forEach(function (x) { var f = fk(x); if (f in pickF) return; var bf = by(A, f), mf = by(m, f), tf = by(t, f); pickF[f] = mf === bf ? 't' : tf === bf ? 'm' : 'm'; });
        var outF = [], doneF = {};   // each technician's clocks where they first sit in the other side's list, new ones after
        t.concat(m).forEach(function (x) { var f = fk(x); if (doneF[f]) return; doneF[f] = 1; (pickF[f] === 't' ? t : m).forEach(function (y) { if (fk(y) === f) outF.push(y); }); });
        return outF;
      }
      var bm = {}, mm = {}, seen = {}, res = [], ak = m3keys(A, mode), mk = m3keys(m, mode), tk = m3keys(t, mode);
      A.forEach(function (x, i) { bm[ak[i]] = x; });
      m.forEach(function (x, i) { mm[mk[i]] = x; });
      t.forEach(function (x, i) {
        var id = tk[i]; if (seen[id]) return; seen[id] = 1;
        if (!(id in mm)) { if (id in bm && m3eq(bm[id], x)) return; res.push(x); return; }   // taken off here: gone, unless the other side changed it
        res.push(merge3(bm[id], mm[id], x, ''));
      });
      m.forEach(function (y, i) { var id = mk[i]; if (seen[id]) return; seen[id] = 1; if (!(id in bm) || !m3eq(bm[id], y)) res.push(y); });
      return res;
    }
    if (typeof m === 'string' && typeof t === 'string' && k === 'fitterNotes') return m3lines(typeof b === 'string' ? b : '', m, t);
    return m;
  }
  NB.merge3 = merge3;
  /* merge3 end */
  function omit(o, keys) { var r = {}; Object.keys(o || {}).forEach(function (k) { if (keys.indexOf(k) < 0) r[k] = o[k]; }); return r; }
  function pick(o, keys) { var r = {}; keys.forEach(function (k) { if (o && o[k] !== undefined) r[k] = o[k]; }); return r; }

  /* fields starting with _ are worked out on the screen (plan times and so on) and never stored, except _seq */
  function clean(d) {
    if (!isObj(d)) return d;
    var r = {};
    Object.keys(d).forEach(function (k) { if (k.charAt(0) !== '_' || k === '_seq' || k === '_v') r[k] = d[k]; });
    return r;
  }
  /* what this sign in may change: the same rule the database applies, so nothing is queued that would be refused */
  var MONEY_C = ['invoices', 'bills', 'settings_money', 'prices', 'customer_prices', 'credit', 'chases', 'debts', 'purchases'];
  var PAY_C = ['dayClocks', 'payAdj'];   // payAdj: pay amended on a job, the owner and See money or pay only (the database says the same, noble_pay_adj.sql)
  var OWNER_PAY = ['fitter_pay', 'payExtras', 'paySent'];   // money about people: the owner only (the database says the same)
  var TASK_C = ['taskBoards', 'tasks', 'taskSeen'];
  var FITTER_C = ['jobs', 'approvals', 'checks', 'vehicles', 'stock', 'notifications', 'followUps', 'pos', 'quotes'];
  function myUser() { return WS.state && NB.me ? (WS.state.users || []).filter(function (u) { return u.id === NB.me.user_id; })[0] : null; }
  NB.canWrite = function (c, id) {
    var u = myUser(); if (!u) return false;
    var p = u.perms || {}, own = !!u.owner;
    if (c === 'overrides' || c === 'xero_owed' || c === 'xero_sales' || c === 'xero_bills') return false;
    if (c === 'app_version') return false;   // the minimum version: only Jack raises it, on the server
    if (id === '_' && PER.indexOf(c) >= 0) return false;   // a list is never saved as one record   // only the server writes the override log and what it reads from Xero
    /* team tasks: the office team only (never a technician, driver or the wall screen); what you have read is yours alone.
       Who is on which board the database decides (noble_team_tasks.sql) */
    if (TASK_C.indexOf(c) >= 0) return !(u.role === 'Fitter' || u.role === 'Driver' || u.role === 'Screen' || u.role === 'Workshop Hub' || p.fitterOnly || p.driverOnly || p.screenOnly || p.hubOnly) && (c !== 'taskSeen' || id === u.id);
    if (MONEY_C.indexOf(c) >= 0) return own || !!p.money;
    if (OWNER_PAY.indexOf(c) >= 0) return own;
    if (PAY_C.indexOf(c) >= 0) return own || !!p.pay || !!p.money;
    if (c === 'users' || c === 'settings') return own || !!p.users;
    if (u.role === 'Fitter' || u.role === 'Driver' || p.fitterOnly) return FITTER_C.indexOf(c) >= 0 || (c === 'fitters' && id === u.fitterId);
    return true;
  };
  NB.isOwner = function () { var u = myUser(); return !!(u && u.owner); };
  /* pay rates, pay sent and pay extras are the owner's alone: anyone else's device keeps none of it, even from before */
  NB.payPurge = function () {
    if (!WS.state || !NB.me || NB.isOwner()) return false;
    var hit = false;
    ((WS.state.settings || {}).fitters || []).forEach(function (f) {
      PAY_FIELDS.forEach(function (k) { if (k in f) { delete f[k]; hit = true; } });
    });
    if ((WS.state.paySent || []).length) { WS.state.paySent = []; hit = true; }
    if (Object.keys(WS.state.payExtras || {}).length) { WS.state.payExtras = {}; hit = true; }
    /* pay amended on jobs (19 Dec): See money or pay only; anyone else's device keeps none of it */
    var pu = myUser(), pp = (pu && pu.perms) || {};
    if (!(pp.money || pp.pay) && ((WS.state.payAdj || []).length || NB.base.payAdj)) { WS.state.payAdj = []; delete NB.base.payAdj; hit = true; }
    OWNER_PAY.forEach(function (c) { if (NB.base[c]) { delete NB.base[c]; hit = true; } });
    for (var i = NB.outbox.length - 1; i >= 0; i--) if (OWNER_PAY.indexOf(NB.outbox[i].coll) >= 0) { NB.outbox.splice(i, 1); hit = true; }
    if (hit) rebuildPending();
    return hit;
  };
  /* the state as the database stores it: { coll: { id: data } } */
  function split(s) {
    var out = {};
    function put(c, id, d) { (out[c] = out[c] || {})[id] = clean(d); }
    Object.keys(s).forEach(function (k) {
      if (SKIP[k]) return;
      var v = s[k];
      if (k === 'settings') {
        var set = v || {};
        put('settings', '_', omit(set, ['fitters'].concat(MONEY_SETTINGS)));
        var m = pick(set, MONEY_SETTINGS);
        if (Object.keys(m).length) put('settings_money', '_', m);
        out.fitters = out.fitters || {};
        (set.fitters || []).forEach(function (f) {
          put('fitters', f.id, omit(f, PAY_FIELDS.concat(['pin'])));
          var p = pick(f, PAY_FIELDS);
          if (Object.keys(p).length) put('fitter_pay', f.id, p);
        });
        return;
      }
      if (PER.indexOf(k) >= 0 && Array.isArray(v)) {
        out[k] = out[k] || {};
        v.forEach(function (it) {
          if (!it || it.id == null) return;
          put(k, String(it.id), k === 'users' ? omit(it, USER_SECRET) : it);
        });
        return;
      }
      put(k, '_', isObj(v) ? v : { _v: v });
    });
    return out;
  }

  function sortList(c, arr) {
    var dir = NEWEST_FIRST[c] ? -1 : 1;
    return arr.sort(function (a, b) {
      var x = a._seq || 0, y = b._seq || 0;
      if (x !== y) return (x - y) * dir;
      return String(a.id) < String(b.id) ? -dir : String(a.id) > String(b.id) ? dir : 0;
    });
  }

  /* build the screens' state from the database's records */
  function join(map) {
    var s = { v: WS.SEED_V, seedDay: WS.day(0), rev: 1 };
    var set = clone((map.settings || {})._ || {});
    Object.assign(set, clone((map.settings_money || {})._ || {}));
    var pay = map.fitter_pay || {};
    set.fitters = sortList('fitters', Object.keys(map.fitters || {}).map(function (id) {
      return Object.assign(clone(map.fitters[id]), clone(pay[id] || {}));
    }));
    s.settings = withDefaults(set);
    /* a list is never a record called _ (left by a device on an older version that kept the list as one object) */
    PER.forEach(function (c) { s[c] = sortList(c, Object.keys(map[c] || {}).filter(function (id) { return id !== '_'; }).map(function (id) { return clone(map[c][id]); })); });
    Object.keys(map).forEach(function (c) {
      if (c === 'settings' || c === 'settings_money' || c === 'fitters' || c === 'fitter_pay' || PER.indexOf(c) >= 0) return;
      var d = (map[c] || {})._;
      if (d === undefined) return;
      s[c] = isObj(d) && Object.keys(d).length === 1 && '_v' in d ? clone(d._v) : clone(d);
    });
    if (!s.payExtras) s.payExtras = {};
    if (!s.dayClocks) s.dayClocks = [];
    if (!s.reminders) s.reminders = {};
    s.template = s.settings.inspectionTemplate || WS.INSPECTION_TEMPLATE;
    s.walkaround = WS.WALKAROUND;
    return s;
  }

  /* saved settings over the defaults; job types added later still show */
  function withDefaults(set) {
    var d = NB.defaultSettings(), out = Object.assign(d, set);
    out.standardTimes = Object.assign({}, NB.defaultSettings().standardTimes, set.standardTimes || {});
    return out;
  }
  /* settings every screen expects, before the office has filled them in */
  NB.defaultSettings = function () {
    return {
      name: 'Noble Commercial Truck Services Ltd', initials: 'NCT', brand: '#C03028',
      logo: 'brand/noble-badge.png', logoStack: 'brand/noble-badge.png', logoMono: false,
      logoName: 'Noble Commercial Truck Services Ltd',
      address: 'Unit 2, Horton Depot, Stanwell Road, Colnbrook, Slough SL3 9PE',
      phone: '', email: 'george@noblecommercials.com', web: 'noblecommercials.com',
      vatNo: '', companyNo: '', opLicence: '',
      labourRate: 97.5, labourRateOut: 103.5, markup: 20, vat: 20, dayStart: 7, dayHours: 8,
      bays: ['Bay 1', 'Bay 2', 'Bay 3', 'Bay 4', 'MOT lane'],
      fitters: [], standardTimes: { 'PMI': 1.5, 'Service': 2, 'Repair': 2, 'Defect': 1, 'MOT prep': 2, 'LOLER': 1, 'Tyres': 0.75,
        'Roadside callout': 2.5, 'Collection / delivery': 1, 'Vehicle swap': 0.75, 'Workshop duties': 1,
        'MOT inspection': 2, 'MOT QC': 0.5, 'MOT': 4.5, 'Engine service': 1.5, 'Y service': 1 },
      xero: { connected: false, key: '', tenant: '', tenantName: '', salesAccount: '200', partsAccount: '310', taxType: 'OUTPUT2', autoSend: false, lastSync: '' },
      notify: { sms: false, email: true, whatsapp: false, fromName: 'Noble Commercial Truck Services' },
      erTargets: { pmiOnTime: 95, defectsPerPmi: 2.5, motFirstTime: 90, driverChecks: 95 },
      overtimeAfter: 8, overtimeRate: 1.25, paymentTerms: 30
    };
  };

  /* ---------------------------------------------------------------- the queue */
  NB.base = {};      // { coll: { id: json } } what the database has, as far as this device knows
  NB.ver = {};       // { 'coll|id': microseconds } the newest server copy seen, older copies are ignored
  /* server time to whole microseconds, so two saves in the same millisecond still order */
  function us(t) {
    var m = String(t || '').match(/^(.*?)(?:\.(\d+))?(Z|[+-]\d\d(?::?\d\d)?)?$/);
    if (!m) return 0;
    var tz = !m[3] || m[3] === 'Z' ? 'Z' : m[3].length === 3 ? m[3] + ':00' : m[3].replace(/^([+-]\d\d)(\d\d)$/, '$1:$2');
    var base = Date.parse(m[1].replace(' ', 'T') + tz);
    if (isNaN(base)) return 0;
    var frac = ((m[2] || '') + '000000').slice(0, 6);
    return base * 1000 + (+frac);
  }
  NB.outbox = [];    // [{ coll, id, op, data, at }]
  NB.me = null;      // { user_id, username, fitter_id, role }
  NB.online = navigator.onLine;
  /* a request to the database that failed: the full screen "Update needed" goes at once and stays away until the database
     answers again (review 6 Dec: navigator.onLine can say true for minutes after the signal has gone) */
  NB.netFailAt = 0; NB.reachedAt = 0;
  NB.netFail = function () { NB.netFailAt = Date.now(); try { if (NB.upd && NB.upd.mustScreen) NB.upd.mustScreen(false); } catch (e) { } };
  var pending = {};  // coll|id -> outbox entry

  function rebuildPending() { pending = {}; NB.outbox.forEach(function (o) { pending[o.coll + '|' + o.id] = o; }); }
  /* one waiting change per record; a change already on its way is never edited, the next one queues behind it */
  function enqueue(op) {
    var k = op.coll + '|' + op.id, cur = pending[k];
    if (cur && !cur.sent && cur.op !== 'delete' && op.op === 'merge') {
      /* what this device had before the first waiting change is the base: a later one's base already holds the earlier change.
         A field already waiting without a base stays without one (saved as before) */
      if (cur.op === 'merge' && op.base) Object.keys(op.base).forEach(function (k) {
        if (cur.base && k in cur.base) return;
        if (cur.data && k in cur.data) return;
        (cur.base = cur.base || {})[k] = op.base[k];
      });
      cur.data = Object.assign(cur.data || {}, op.data); cur.at = op.at; return;
    }
    if (cur && !cur.sent) {
      if (cur.op === 'put' && op.op === 'merge') { cur.data = Object.assign(cur.data || {}, op.data); cur.at = op.at; return; }
      NB.outbox.splice(NB.outbox.indexOf(cur), 1);
    }
    op.q = (cur && cur.q) || Date.now();   // when this record first started waiting to send (Settings > Devices, the red "not reaching the office")
    NB.outbox.push(op); pending[k] = op;
  }

  /* A list kept on this device in the wrong shape is built again from the database's copy on this device (5 Dec, Aaron's
     iPad: a device that was on an older version when "devices" and "signoffs" became lists kept a single record where the
     list should be. After its update every Save threw in the compare below, so nothing it changed was queued or sent, and
     nothing told anyone). The compare then runs as normal and sends what that device still holds unsent. */
  NB.fixLists = function () {
    var s = WS.state, hit = false;
    if (!s) return false;
    PER.forEach(function (c) {
      if (s[c] == null || Array.isArray(s[c])) return;
      var b = NB.base[c] || {}, arr = [];
      Object.keys(b).forEach(function (id) {
        if (id === '_' || typeof b[id] !== 'string') return;
        try { var d = JSON.parse(b[id]); if (isObj(d)) { if (d.id == null) d.id = id; arr.push(d); } } catch (e) { }
      });
      s[c] = sortList(c, arr); hit = true;
      console.warn('list put right', c, arr.length);
    });
    return hit;
  };
  /* compare the screens' state with what the database has, queue the difference */
  /* Every record that can be sent is sent (6 Dec, Jack: "even if something's live or on an old version, it all saves to the
     server"). Before, one fault anywhere in the compare (Aaron's iPad: one list in the wrong shape) stopped every record,
     so nothing at all was queued. Now each collection and each record is compared on its own: a record whose difference
     cannot be worked out is sent whole (merged over the database's copy), and only a record that cannot be written out at
     all is left, reported, and shown on the red bar. The queue is kept and sent before the first fault is passed on. */
  function splitSafe(s, errs) {
    try { return split(s); } catch (e0) { }
    var out = {};
    Object.keys(s).forEach(function (k) {
      if (SKIP[k]) return;
      var one = {}; one[k] = s[k];
      try { var part = split(one); Object.keys(part).forEach(function (c) { out[c] = Object.assign(out[c] || {}, part[c]); }); return; } catch (e1) { }
      if (PER.indexOf(k) >= 0 && Array.isArray(s[k])) {
        out[k] = out[k] || {};
        s[k].forEach(function (it) { try { if (it && it.id != null) { canon(it); out[k][String(it.id)] = clean(k === 'users' ? omit(it, USER_SECRET) : it); } } catch (e2) { errs.push({ c: k, id: it && it.id, e: e2 }); } });
      } else errs.push({ c: k, id: '', e: new Error('could not write out ' + k) });
    });
    return out;
  }
  NB.diff = function () {
    if (!WS.state || !NB.me) return 0;
    var errs = [];
    try { NB.fixLists(); } catch (e) { errs.push({ c: 'lists', id: '', e: e }); }
    var now = new Date().toISOString(), n = 0, seq = Date.now();
    PER.forEach(function (c) { if (Array.isArray(WS.state[c])) WS.state[c].forEach(function (it, i) { if (it && it._seq == null) it._seq = seq + i / 1000; }); });
    var cur = splitSafe(WS.state, errs);
    /* a list that is not a list is never read as empty (review 6 Dec): nothing in it is deleted and no single "_" record is
       sent for it. Missing (an older device's copy from before the list existed): no deletes. Any other shape: a fault too. */
    var noDel = {};
    PER.forEach(function (c) {
      var v = WS.state[c];
      if (Array.isArray(v)) return;
      delete cur[c]; noDel[c] = 1;
      if (v != null) errs.push({ c: c, id: '', e: new Error(c + ' is not a list') });
    });
    // the technicians list lives inside settings: a fault in settings, or a technicians list that is not a list, is a fault
    // for the technicians too (before, it was read as "no technicians" and only the 2 record net stopped every one going)
    var fl = WS.state.settings && WS.state.settings.fitters;
    if (!Array.isArray(fl) || errs.some(function (x) { return x.c === 'settings'; })) {
      noDel.fitters = noDel.fitter_pay = 1;
      if (!Array.isArray(fl)) { delete cur.fitters; delete cur.fitter_pay; if (fl != null) errs.push({ c: 'fitters', id: '', e: new Error('technicians is not a list') }); }
    }
    Object.keys(cur).forEach(function (c) {
      var b = NB.base[c] = NB.base[c] || {};
      Object.keys(cur[c]).forEach(function (id) {
        var d = cur[c][id], j;
        try { j = canon(d); } catch (e) { errs.push({ c: c, id: id, e: e }); return; }   // cannot be written out: nothing to send
        if (b[id] === j) return;
        if (!NB.canWrite(c, id)) return;   // not theirs to change: the screen copy stays, nothing is sent
        if (b[id] === undefined) enqueue({ coll: c, id: id, op: 'put', data: d, at: now });
        else {
          var patch = null;
          try {
            var old = JSON.parse(b[id]); patch = {};
            Object.keys(d).forEach(function (k) { if (canon(d[k]) !== canon(old[k])) patch[k] = clone(d[k]); });   // a copy: the queue never shares lists with the screens (review 10 Dec)
            Object.keys(old).forEach(function (k) { if (!(k in d)) patch[k] = null; });
          } catch (e) { patch = JSON.parse(j); errs.push({ c: c, id: id, e: e, whole: true }); }   // the difference cannot be worked out: the whole record goes
          // nothing in it has changed: nothing is sent (an empty change still rewrote the record on the server)
          if (!Object.keys(patch).length) { b[id] = j; return; }
          var base = null;   // a job: what this device last had for the fields that merge field by field (merge3, 10 Dec)
          if (c === 'jobs' && old) Object.keys(patch).forEach(function (k) { var v; if (M3_KEYS[k] && (v = m3base(old, k)) !== undefined) (base = base || {})[k] = v; });
          enqueue(base ? { coll: c, id: id, op: 'merge', data: patch, at: now, base: base } : { coll: c, id: id, op: 'merge', data: patch, at: now });
        }
        b[id] = j; n++;
      });
    });
    Object.keys(NB.base).forEach(function (c) {
      if (PER.indexOf(c) < 0 && c !== 'fitters') return;   // whole records are never removed this way
      if (noDel[c] || (!cur[c] && errs.some(function (x) { return x.c === c; }))) return;   // a list that could not be read is never taken as empty
      var have = cur[c] || {};
      // safety net: a list that has gone from several records to none on this screen is a fault here, not the office
      // deleting everything, so nothing is deleted from the server
      if (!Object.keys(have).length && Object.keys(NB.base[c]).length > 2) { console.warn('not deleting every ' + c); return; }
      Object.keys(NB.base[c]).forEach(function (id) {
        // a key with nothing in it was left by a row that arrived without its data: tidy it up, never delete the record
        if (NB.base[c][id] === undefined || NB.base[c][id] === null) { delete NB.base[c][id]; return; }
        if (errs.some(function (x) { return x.c === c && String(x.id) === String(id); })) return;   // could not be read: never deleted
        if (have[id] === undefined && NB.canWrite(c, id)) { enqueue({ coll: c, id: id, op: 'delete', at: now }); delete NB.base[c][id]; n++; }
      });
    });
    if (n) { saveQueue(); paintQueue(); NB.flush(); }
    var hard = errs.filter(function (x) { return !x.whole; });
    if (errs.length) console.warn('compare', errs.map(function (x) { return x.c + ' ' + x.id + (x.whole ? ' sent whole' : '') + ': ' + String(x.e && x.e.message || x.e); }).join('; '));
    if (hard.length) {
      // the rest has been queued and is sending; the fault still goes to the person (the red bar) and to Jack
      var err = hard[0].e instanceof Error ? hard[0].e : new Error(String(hard[0].e));
      err.__nbQueued = n; err.__nbPart = true;
      err.message = String(err.message) + ' (' + hard[0].c + (hard[0].id ? ' ' + hard[0].id : '') + '; ' + n + ' other changes queued)';
      throw err;
    }
    return n;
  };

  /* The database's copy (base) is kept with a number (gen) the moment it changes; the screens' copy (state) is kept a moment
     later with the number it had then. On opening, a screens' copy with an older number is never compared and sent: the
     screens are built again from the database's copy plus the waiting queue (audit B4, and the 5 Dec soak: an iPad closed
     half a second after a reply sent its older screen values back over the office's newer work). The only things ever sent
     are changes a person made on this device. */
  var saveT = null, baseGen = 0, stateGen = -1;
  function keepBase(extra) {
    /* kept for a reload: the database's copy on the device stays at the number the screens' copy was kept with, so the
       opening compare still runs (review 6 Dec: a send answering inside the 3 seconds bumped the number and a change only
       on the screen was never compared). The waiting queue is still written (saveQueue writes it first). */
    if (NB.reloading) return Promise.resolve(false);
    baseGen++;
    var o = { base: NB.base, ver: NB.ver, gen: baseGen };
    if (extra) Object.keys(extra).forEach(function (k) { o[k] = extra[k]; });
    return kput(o);
  }
  /* the waiting queue first, in a small write of its own that lands at once; then the database's copy, which can be large and
     takes longer (a person's change is never lost to an app closed a moment after Save) */
  function saveQueue() { kput({ outbox: NB.outbox }); return keepBase(); }
  function keepState() {
    clearTimeout(saveT); saveT = null;
    if (!WS.state || !NB.me) return Promise.resolve(false);
    stateGen = baseGen;
    return kput({ state: WS.state, stateGen: baseGen, me: NB.me });
  }
  function saveState() { clearTimeout(saveT); saveT = setTimeout(keepState, 400); }
  // iOS freezes a page that is put away with its timers still waiting: the screens' copy is kept the moment it goes
  function keepNow() { try { if (NB.queueMyClocks) NB.queueMyClocks(); } catch (e) { } if (saveT || stateGen !== baseGen) keepState(); }
  window.addEventListener('pagehide', keepNow);
  document.addEventListener('visibilitychange', function () { if (document.hidden) keepNow(); });

  var flushing = false, flushAgain = false, flushAt = 0, flushGen = 0, heldShown = 0, solo = 0, soloFails = 0, flushP = null;
  /* the database said no because this sign in may not change it (row level security), or a job with work is never deleted */
  NB.isRefusal = function (err) { return /row-level security|\brls\b|never deleted|not allowed|permission denied|cannot give|only the owner can|has been deleted/i.test(String(err || '')); };
  /* a fault that clears by itself (the database full or read only, a timeout, a restart): the change waits on this device for
     as long as it takes. Anything else that fails the same way 5 times is a mistake that will never save: it is taken off the
     queue, the screen gets the database's copy back, and Jack is told (audit B7: one such change sat "1 waiting" for ever) */
  /* widened 5 Dec: out of memory or resources, temporary faults, "try again", internal server errors and any 5xx are held too;
     only a change that can never save is parked */
  NB.isPassing = function (err) { var t = String(err && (err.message || err.code || err.status) ? [err.message, err.code, err.status != null && err.status !== '' ? 'status ' + err.status : '', err.details, err.hint].filter(Boolean).join(' ') : err || '');
    return /read.?only|disk|space|full|timeout|timed out|connection|could not|deadlock|too many|restart|shutting|unavailable|recovery|lock|fetch|network|memory|resource|temporar|try again|internal|(status|http|code|error)\s*:?\s*5\d\d\b|5xx/i.test(t); };   // a 5xx status only, never any number like varchar(500)
  NB.HOLD_TRIES = 5;
  NB.BIG = 200000;   // a change bigger than this goes on its own, so one big record never takes a whole batch past the time limit (audit B6)
  var refusedAt = {};
  /* Nothing a person changed is ever thrown away. A change that cannot be saved comes off the queue, so the changes behind it
     still send, and is kept on this device under 'parked' with what it was and why (the newest 200). NB.parked() reads them. */
  var parkQ = Promise.resolve();
  function park(op, err) {
    var p = { coll: op.coll, id: op.id, op: op.op, data: op.data, error: String(err || ''), at: op.at || '', parked: new Date().toISOString(), by: NB.me ? NB.me.username : '' };
    parkQ = parkQ.then(function () { return kget('parked'); }).then(function (l) { return kset('parked', (l || []).concat([p]).slice(-200)); });
    return p;
  }
  NB.parked = function () { return parkQ.then(function () { return kget('parked'); }).then(function (l) { return l || []; }); };
  /* a change that can never save takes nobody's clock with it: the clock fields go again on their own, once */
  function clockAlone(op) {
    if (op.clk || op.op === 'delete' || !op.data) return;
    var f = op.coll === 'jobs' ? NB.CLOCK_JOB : op.coll === 'fitters' ? NB.CLOCK_FIT : null;
    if (!f) return;
    var d = {};
    f.forEach(function (k) { if (op.data[k] !== undefined) d[k] = op.data[k]; });
    if (!Object.keys(d).length || Object.keys(d).length === Object.keys(op.data).length) return;
    var o = { coll: op.coll, id: op.id, op: 'merge', data: d, at: op.at || new Date().toISOString(), clk: true };
    var k = op.coll + '|' + op.id;
    if (pending[k] && pending[k] !== op) return;
    NB.outbox.push(o); pending[k] = o; o.q = Date.now();
  }
  function refused(op, err) {
    park(op, err);
    // the database's own copy back on this device, so the screen never shows a change that is not saved (audit B8)
    if (op.op !== 'put' || NB.base[op.coll] && NB.base[op.coll][op.id] !== undefined) fetchRow(op.coll, op.id);
    var k = op.coll;
    if (refusedAt[k] && Date.now() - refusedAt[k] < 60000) return;
    refusedAt[k] = Date.now();
    console.warn('refused', op.coll, op.id, err);
    var why = /has been deleted/i.test(String(err)) ? 'someone has deleted it' : /never deleted/i.test(String(err)) ? 'a job with work on it is never deleted'
      : NB.isRefusal(err) ? 'your sign in is not allowed to change that' : 'the system would not take it. Jack has been told';
    WS.toast('A change to ' + (NB.LABEL[op.coll] || op.coll) + ' was not saved: ' + why + '.', 'bad');
  }
  /* the database has this record with this text in it (a photo's path) and nothing for it is still waiting to send */
  NB.serverHas = function (c, id, text) { return !pending[c + '|' + id] && !!NB.base[c] && typeof NB.base[c][id] === 'string' && NB.base[c][id].indexOf(text) >= 0; };
  NB.LABEL = { jobs: 'a job', fitters: 'a technician', users: 'a user', operators: 'a customer', vehicles: 'a vehicle', settings: 'the settings', stock: 'a part', invoices: 'an invoice', prices: 'a price', tasks: 'a team task', taskBoards: 'a team tasks board' };
  NB.flush = function () {
    if (NB.signingOut) return Promise.resolve();   // signed out: without the sign in the database refuses it (sign out waits for the queue first)
    if (!NB.me || !NB.outbox.length) { paintQueue(); return Promise.resolve(); }
    if (flushing) {
      /* a send that never came back (an iPad's Wi-Fi dropped mid-send, or it slept: 4 Dec, Ryan's clock on sat on his iPad for
         25 minutes and the wall screen showed him idle) is started again after 20 seconds by the next try, as Refresh does;
         sending the same change twice changes nothing on the server */
      if (Date.now() - flushAt > NB.STUCK_MS) { flushGen++; NB.outbox.forEach(function (o) { delete o.sent; delete o.fl; }); }
      else { flushAgain = true; return Promise.resolve(); }
    }
    flushing = true; flushAt = Date.now();
    var gen = ++flushGen;   // a send restarted by Refresh: the old one's late answer does not touch the new one's state
    var held = 0;
    // anything this sign in may not change is dropped, not sent to be refused (only once the users are loaded: before that
    // every change looked not allowed, and a queue put back after signing in again was thrown away)
    if (!WS.state || !(WS.state.users || []).length) { flushing = false; paintQueue(); return Promise.resolve(); }
    NB.outbox = NB.outbox.filter(function (o) { var keep = o.op === 'delete' || NB.canWrite(o.coll, o.id); if (!keep) park(o, 'not allowed for this sign in'); return keep; });
    rebuildPending();
    if (!NB.outbox.length) { flushing = false; saveQueue(); paintQueue(); return Promise.resolve(); }
    var batch = [], bytes = 0;
    for (var bi = 0; bi < NB.outbox.length && batch.length < (solo > 0 ? 1 : 40); bi++) {
      var sz = NB.outbox[bi].op === 'delete' ? 0 : JSON.stringify(NB.outbox[bi].data || {}).length + (NB.outbox[bi].base ? JSON.stringify(NB.outbox[bi].base).length : 0);   // the base goes too
      if (batch.length && (sz > NB.BIG || bytes + sz > NB.BIG)) break;   // a big change goes on its own
      batch.push(NB.outbox[bi]); bytes += sz;
    }
    /* each change is marked with the send that carries it. A send started again after 20 seconds leaves the old one's late
       answer with nothing to do: before (4 Dec, 68addb2a, JC16005), the old send failing late marked changes that were on
       their way in the new send as not sent, the next edit (Aiden's rectification) was added to one of them, and when the
       new send came back the change was taken off the queue with that edit never sent. */
    batch.forEach(function (o) { o.sent = true; o.fl = gen; });
    var payload = batch.map(function (o) { var x = { coll: o.coll, id: o.id, op: o.op, data: o.data, at: o.at }; if (o.base && o.op === 'merge') x.base = o.base; return x; });
    return flushP = NB.sb.rpc('apply_changes', { changes: payload }).then(function (r) {
      if (r.error) throw r.error;
      NB.online = true; NB.reachedAt = Date.now();
      var changed = false;
      (r.data || []).forEach(function (res, i) {
        var op = batch[i];
        if (op.fl !== gen) return;   // started again in a newer send (or waiting again): that send's answer settles it
        /* Only a real refusal (not allowed to change it) takes a change off the queue. Anything else (the database read
           only or full, a fault) keeps it on this device to send again: 3 Dec 11:09, a full disk turned the database read
           only and those saves were dropped as if refused. */
        if (!res.ok && !NB.isRefusal(res.error)) {
          op.tries = (op.tries || 0) + 1;
          if (NB.isPassing(res.error) || op.tries < NB.HOLD_TRIES) {
            delete op.sent; delete op.fl; held++;
            if (!heldShown) { heldShown = 1; console.warn('held', op.coll, op.id, res.error); WS.toast('The system could not save just now. Your change is kept on this device and sends again by itself.', 'bad'); }
            return;
          }
          // parked on the device (refused, below) and the change itself goes to Jack, cut to 4,000 characters
          if (WS.reportError) WS.reportError('Sync', new Error('Parked on the device after ' + op.tries + ' tries, ' + op.coll + ' ' + op.id + ': ' + String(res.error)), { coll: op.coll, id: op.id, op: op.op, tries: op.tries, parked: true, data: JSON.stringify(op.data || {}).slice(0, 4000) });
        }
        var at = NB.outbox.indexOf(op);
        if (at >= 0) NB.outbox.splice(at, 1);
        if (pending[op.coll + '|' + op.id] === op) delete pending[op.coll + '|' + op.id];
        // the database's copy after this change (it may hold someone else's edits to other fields)
        if (res.ok && res.updated_at && applyRow({ coll: op.coll, id: op.id, data: res.data || {}, deleted: op.op === 'delete', updated_at: res.updated_at })) changed = true;
        if (!res.ok) { clockAlone(op); refused(op, res.error); }
      });
      saveQueue();
      if (changed) notifyScreens();
      if (solo > 0) solo--;
      soloFails = 0;
    }).catch(function (e) {
      batch.forEach(function (o) { if (o.fl === gen) { delete o.sent; delete o.fl; } });
      if (gen !== flushGen) return;
      var msg = String((e && e.message) || e || '');
      if (e && /JWT|token|auth|permission denied for function/i.test(msg)) NB.sb.auth.refreshSession().catch(function () { });   // a send with no sign in on it is refused that way
      /* the database answered with an error for the whole send (audit B6, B7): that is not "No signal". The changes wait on
         this device and go one at a time next, so one that cannot be saved never holds up the rest */
      if (e && e.message && !/fetch|network|load failed|abort|offline|JWT|token/i.test(msg)) {
        NB.online = true; held = batch.length;
        if (batch.length > 1) { solo = NB.outbox.length; soloFails = 0; held = 0; }   // straight on, one at a time
        if (/not signed in/i.test(msg)) { if (!heldShown) { heldShown = 1; WS.toast('Your sign in is not active, so changes are kept on this device. Ask the office to switch it back on.', 'bad'); } return; }
        if (!heldShown) { heldShown = 1; console.warn('send failed', msg); WS.toast('The system could not save just now. Your change is kept on this device and sends again by itself.', 'bad'); }
        if (batch.length === 1) {
          // on its own and still failing: it goes to the back, so the changes behind it still send
          var b0 = batch[0], bx = NB.outbox.indexOf(b0);
          if (bx >= 0 && NB.outbox.length > 1) { NB.outbox.splice(bx, 1); NB.outbox.push(b0); saveQueue(); }
          if (solo > 0) solo--;
          // the rest go straight on; once every change waiting has failed on its own this round, wait for the next try
          if (++soloFails < NB.outbox.length) held = 0; else soloFails = 0;
          if (WS.reportError) WS.reportError('Sync', new Error(msg), { coll: b0.coll, id: b0.id, bytes: JSON.stringify(b0.data || {}).length });
        }
        return;
      }
      NB.online = false; NB.netFail();
    }).then(function () {
      if (gen !== flushGen) return;
      flushing = false; paintQueue();
      // changes held back by a fault wait for the next try (30 seconds, signal back, Refresh): no tight loop
      if (NB.online && !held && (flushAgain || NB.outbox.length)) { flushAgain = false; setTimeout(NB.flush, 50); }
      if (!held && !solo) heldShown = 0;
    });
  };
  /* Refresh (George, 3 Dec 11:24: "a refresh button... the boys are saying there's a bit of lag between the office and them"):
     sends anything waiting, then fetches everything newer. A send that has been hanging for over 20 seconds is started again;
     sending the same change twice changes nothing on the server. */
  /* A technician's clocks must reach the office (4 Dec, 55815 and 55821: Ryan's iPad showed him 41 minutes into MK22YEX and
     said Live, but the start never reached the database, so the wall screen showed him idle). Every catch-up, a technician's
     device reads back from the database its own clocks on today's jobs and its own day, and sends again whatever the
     database does not have. A newer copy from the office (a mended clock) is never sent over: the catch-up brings it in. */
  /* 6 Dec: Aaron's clock started on Saturday and paused on Sunday was outside "today" on the old version, so the read back
     never sent it. Now every pass covers today and yesterday, and a wider pass (the last 7 days) runs on opening and every
     10 minutes, so a clock from an earlier day that never reached the database is sent when the device next has signal. */
  NB.CLOCK_BACK = 1; NB.CLOCK_WIDE = 7; NB.CLOCK_WIDE_MS = 600000;
  function clockDays(d, back) {
    var out = [d];
    for (var i = 1; i <= (back == null ? NB.CLOCK_BACK : back); i++) out.push(WS.day ? WS.day(-i) : '');
    return out;
  }
  NB.myClockKey = function (list, fid, d, back) {
    var days = clockDays(d, back);
    return (list || []).filter(function (c) { return c && c.fitterId === fid && (!c.end || days.indexOf(String(c.start).slice(0, 10)) >= 0 || days.indexOf(String(c.end).slice(0, 10)) >= 0); })
      .map(function (c) { return String(c.start) + '>' + String(c.end || ''); }).sort().join(',');
  };
  NB.myDayKey = function (log, d, back) {
    // today, and yesterday too: a callout clocked on before midnight is clocked off on today's date (audit B13)
    return clockDays(d, back).reverse().map(function (dd) {
      var e = (log || []).filter(function (x) { return x && x.date === dd; })[0];
      return e ? [e.on || '', e.off || '', (e.st || []).map(function (t) { return String(t.k) + String(t.start) + '>' + String(t.end || ''); }).join(','), (e.away || []).length].join('|') : '';
    }).join('#').replace(/^#+$/, '');
  };
  var checking = false, wideAt = 0;
  NB.checkMyClocks = function (wide) {
    if (NB.kind !== 'fitter' || checking || !NB.me || !NB.me.fitter_id || !WS.state || !NB.online || !NB.sb) return Promise.resolve(0);
    var fid = NB.me.fitter_id, d = WS.day(0), now = new Date().toISOString();
    if (wide !== true && Date.now() - wideAt > NB.CLOCK_WIDE_MS) wide = true;   // on opening, and every 10 minutes
    var back = wide === true ? NB.CLOCK_WIDE : NB.CLOCK_BACK;
    if (back === NB.CLOCK_WIDE) wideAt = Date.now();
    var jobs = (WS.state.jobs || []).filter(function (j) { return NB.myClockKey(j.clockOns, fid, d, back); });
    var f = ((WS.state.settings || {}).fitters || []).filter(function (x) { return x.id === fid; })[0];
    var want = jobs.map(function (j) { return { coll: 'jobs', id: String(j.id), key: NB.myClockKey(j.clockOns, fid, d, back), rec: j }; });
    if (f && NB.myDayKey(f.dayLog, d, back)) want.push({ coll: 'fitters', id: fid, key: NB.myDayKey(f.dayLog, d, back), rec: f });
    if (!want.length) return Promise.resolve(0);
    checking = true;
    var sent = 0;
    /* one small read per record (the clock fields only). Left one per record on purpose (review 6 Dec): a technician has a
       handful of jobs with a clock in 7 days, so the 10 minute pass is a few tiny reads; one .in('id', ...) read per
       collection would need the test server taught .in first. Batch it if a technician ever has dozens. */
    return Promise.all(want.map(function (w) {
      if (pending[w.coll + '|' + w.id]) return null;   // already waiting to send: the send does it
      return NB.sb.from('records').select('coll,id,deleted,updated_at,clockOns:data->clockOns,dayLog:data->dayLog').eq('coll', w.coll).eq('id', w.id).then(function (r) {   // the clocks only, never a job's photos
        if (r.error) return;
        var row = (r.data || []).filter(function (x) { return x.coll === w.coll && String(x.id) === w.id; })[0];
        if (!row || row.deleted) return;
        var rd = row.data || row;   // the test server sends the whole record
        var k = w.coll + '|' + w.id;
        if (NB.ver[k] && us(row.updated_at) > NB.ver[k]) return;   // the database has a newer copy than this device: the catch-up brings it in first
        if (pending[k]) return;
        var have = w.coll === 'jobs' ? NB.myClockKey(rd.clockOns, fid, d, back) : NB.myDayKey(rd.dayLog, d, back);
        if (have === w.key) return;
        var patch = w.coll === 'jobs' ? { clockOns: clone(w.rec.clockOns || []), status: w.rec.status } : { dayLog: clone(w.rec.dayLog || []) };
        if (w.coll === 'jobs' && w.rec.fitterId) patch.fitterId = w.rec.fitterId;
        if (w.coll === 'jobs' && w.rec.audit) patch.audit = clone(w.rec.audit);
        console.warn('clock not on the server, sending again', k, have, w.key);
        enqueue({ coll: w.coll, id: w.id, op: 'merge', data: patch, at: now });
        sent++;
      }).catch(function () { });
    })).then(function () {
      checking = false;
      if (sent) { saveQueue(); paintQueue(); NB.flush(); }
      return sent;
    }, function () { checking = false; return 0; });
  };
  NB.STUCK_MS = 20000;
  NB.refresh = function () {
    var btn = document.getElementById('nbRef');
    if (btn) { if (btn.disabled) return Promise.resolve(); btn.disabled = true; btn.textContent = 'Refreshing'; }
    if (flushing && Date.now() - flushAt > NB.STUCK_MS) { flushing = false; flushGen++; NB.outbox.forEach(function (o) { delete o.sent; delete o.fl; }); }
    function done() {
      if (btn) { btn.disabled = false; btn.textContent = 'Refresh'; }
      var n = NB.outbox.length;
      WS.toast(!NB.online ? 'No signal. Everything is saved on this device and sends when signal is back.' : n ? n + ' still waiting to send. It keeps trying.' : 'Up to date, ' + NB.hhmm(Date.now()) + '.', NB.online && !n ? 'ok' : 'bad');
    }
    return Promise.resolve(NB.flush()).then(function () { return NB.pull(); }).then(done, done);
  };

  /* ---------------------------------------------------------------- pulling */
  NB.since = null;
  function applyRow(row) {
    // the live feed leaves a row's data out once the record is over 1MB (photos on a job card). A row with no data is
    // never read as an empty record: that took the job off every screen and the next save then deleted it (JC15995, 2 Dec)
    if (!row.deleted && (row.data === undefined || row.data === null)) return false;
    if (NB.reloading) return false;   // the screens' copy has been kept for a reload: nothing more comes in until it opens again
    var c = row.coll, id = row.id, j = canon(row.data), k = c + '|' + id, t = us(row.updated_at);
    if (NB.ver[k] && t && t < NB.ver[k]) return false;   // an older copy arriving late
    if (t) NB.ver[k] = t;
    var b = NB.base[c] = NB.base[c] || {};
    if (!row.deleted && b[id] === j && !pending[k]) return false;
    if (row.deleted) { if (b[id] === undefined) return false; delete b[id]; }
    else b[id] = j;
    var data = clone(row.data), p = pending[c + '|' + id];
    if (p && p.op === 'delete') return false;
    /* an earlier change to this record is on its way and not answered yet: its new work is not in this copy, so a merge now
       would take it off the screen until the answer (20 Dec review). This device's change shows over the copy, as before, and
       the answer to the earlier change brings the merge */
    var inFlight = p && NB.outbox.some(function (o) { return o !== p && o.sent && o.coll === c && String(o.id) === String(id); });
    if (p && p.data && p.op === 'merge' && p.base && !inFlight) {
      /* someone else's change came in while this device's change waits or is on its way: both kept on the screen, so the
         next save does not take theirs off (10 Dec, two iPads on one job) */
      var srv = data, rebased = false;
      data = Object.assign({}, srv, p.data);
      Object.keys(p.base).forEach(function (k) {
        if (!(k in p.data)) return;
        try {
          /* copies: the waiting change shares lists with the screens, and the screens are filled in place (review 10 Dec) */
          var r = merge3(p.base[k] === null ? undefined : clone(p.base[k]), p.data[k] === null ? undefined : clone(p.data[k]), clone(srv[k]), k);
          if (r === undefined) delete data[k]; else data[k] = r;
          if (!p.sent) {   // not on its way yet: it now goes from the copy that came in, so what is taken off next is taken off
            p.base[k] = srv[k] === undefined ? null : clone(srv[k]);
            p.data[k] = r === undefined ? null : clone(r);
            rebased = true;
          }
        } catch (e) { }
      });
      if (rebased) saveQueue();   // the rebased change is kept on the device now, not at the next save
    } else if (p && p.data) data = Object.assign(p.op === 'put' ? {} : data, p.data);
    putInState(c, id, row.deleted ? null : data);
    return true;
  }
  /* the screens hold on to records (an open job card), so a newer copy is written into the same object */
  /* ...and the objects inside it too (an open inspection sheet, its sections and items, the brake figures), so a screen
     holding on to any part of it keeps writing to the live copy. Replacing them lost what a fitter typed next on an open
     sheet whenever the office touched the same job. */
  function sameKind(a, b) { return !!a && !!b && typeof a === 'object' && typeof b === 'object' && Array.isArray(a) === Array.isArray(b); }
  function mergeIn(t, d) {
    if (Array.isArray(t)) {
      for (var i = 0; i < d.length; i++) { if (i < t.length && sameKind(t[i], d[i])) mergeIn(t[i], d[i]); else t[i] = d[i]; }
      t.length = d.length;
      return t;
    }
    Object.keys(t).forEach(function (k) { if (!(k in d)) delete t[k]; });
    Object.keys(d).forEach(function (k) { if (sameKind(t[k], d[k])) mergeIn(t[k], d[k]); else t[k] = d[k]; });
    return t;
  }
  function refill(obj, data) {
    Object.keys(obj).forEach(function (k) { if ((k.charAt(0) !== '_' || k === '_seq') && !(k in data)) delete obj[k]; });
    Object.keys(data).forEach(function (k) { if (sameKind(obj[k], data[k])) mergeIn(obj[k], data[k]); else obj[k] = data[k]; });
    return obj;
  }
  function putInState(c, id, data) {
    var s = WS.state;
    if (c === 'settings' || c === 'settings_money') {
      var keep = s.settings.fitters;
      if (c === 'settings') {
        var money = pick(s.settings, MONEY_SETTINGS);
        var nd = Object.assign(withDefaults(data || {}), money);
        delete nd.fitters;   // the fitters list is its own records: never merged over (that emptied it in place)
        refill(s.settings, nd);
      } else Object.assign(s.settings, data || {});
      s.settings.fitters = keep;
      if (s.settings.inspectionTemplate) s.template = s.settings.inspectionTemplate;
      return;
    }
    if (c === 'fitters' || c === 'fitter_pay') {
      if (s.settings.fitters == null) s.settings.fitters = [];
      if (!Array.isArray(s.settings.fitters)) return;   // never throw on a list in the wrong shape (5 Dec)
      var list = s.settings.fitters, f = list.filter(function (x) { return x.id === id; })[0];
      if (!data) { if (c === 'fitters' && f) list.splice(list.indexOf(f), 1); return; }
      if (!f) { if (c === 'fitter_pay') return; f = { id: id }; list.push(f); }
      if (c === 'fitters') { var payPart = pick(f, PAY_FIELDS); refill(f, Object.assign({}, data, payPart)); }
      else Object.assign(f, data);
      sortList('fitters', list);
      return;
    }
    if (PER.indexOf(c) >= 0) {
      if (id === '_') return;   // a list's stray single record (an older device's save): never a second copy in the list
      if (s[c] == null) s[c] = [];
      if (!Array.isArray(s[c])) { NB.fixLists(); if (!Array.isArray(s[c])) { console.error('not a list', c); return; } }   // 5 Dec: "arr.push is not a function" on a devices row
      var arr = s[c], at = -1;
      for (var i = 0; i < arr.length; i++) if (String(arr[i].id) === id) { at = i; break; }
      if (!data) { if (at >= 0) arr.splice(at, 1); return; }
      if (at >= 0) refill(arr[at], data); else { arr.push(data); sortList(c, arr); }
      return;
    }
    s[c] = data == null ? undefined : (isObj(data) && Object.keys(data).length === 1 && '_v' in data ? data._v : data);
  }

  /* every page starts after the last row of the one before (updated_at, then coll, then id), never at a count: a row saved
     while the first load was paging moved every later row along by one, and one was skipped (audit B12) */
  NB.PAGE = 1000;
  function fetchAll(since) {
    var rows = [], size = NB.PAGE;
    function q(s) { return '"' + String(s).replace(/(["\\])/g, '\\$1') + '"'; }
    function page(last) {
      var r0 = NB.sb.from('records').select('coll,id,data,deleted,updated_at').order('updated_at', { ascending: true }).order('coll').order('id').limit(size);
      if (since) r0 = r0.gt('updated_at', since); else r0 = r0.eq('deleted', false);
      if (last) { var u = q(last.updated_at), c = q(last.coll), i = q(last.id); r0 = r0.or('updated_at.gt.' + u + ',and(updated_at.eq.' + u + ',coll.gt.' + c + '),and(updated_at.eq.' + u + ',coll.eq.' + c + ',id.gt.' + i + ')'); }
      return r0.then(function (r) {
        if (r.error) throw r.error;
        var got = r.data || [];
        rows = rows.concat(got);
        return got.length === size ? page(got[got.length - 1]) : rows;
      });
    }
    return page(null);
  }

  var notifyT = null;
  function notifyScreens() {
    clearTimeout(notifyT);
    notifyT = setTimeout(function () {
      WS.state.rev = (WS.state.rev || 0) + 1; WS._rev = WS.state.rev;
      saveState();
      WS._subs.forEach(function (fn) { try { fn(); } catch (e) { console.error(e); } });
    }, 120);
  }

  /* The catch-up asks only for what is newer than the newest record this device has already seen. It used to ask for
     everything changed since the device first signed in, every 30 seconds (2 Dec: megabytes each time once a job had
     photos on it). The marker only moves on once a record has been held for NB.SINCE_LAG: a save that was still being
     written when a catch-up ran carries an earlier time than the newest one seen, and a later catch-up must still pick
     it up. Anything fetched twice in that window is skipped by applyRow. A catch-up that fails moves nothing. */
  NB.SINCE_LAG = 150000;   // ms, longer than the longest write the database allows (120 seconds)
  var marks = [];           // [{ at: this device's clock when seen, u: the newest server time seen then, in microseconds }]
  function tick() { return window.performance && performance.now ? performance.now() : Date.now(); }
  function stamp(u) {       // microseconds to the server's own format, 2026-12-02T10:45:06.018369+00:00
    var ms = Math.floor(u / 1000);
    return new Date(ms).toISOString().slice(0, 23) + String(u - ms * 1000).padStart(3, '0') + '+00:00';
  }
  function moveSince(rows) {
    var newest = 0, now = tick(), ok = 0;
    rows.forEach(function (r) { var u = us(r.updated_at); if (u > newest) newest = u; });
    if (newest && (!marks.length || newest > marks[marks.length - 1].u)) marks.push({ at: now, u: newest });
    while (marks.length && now - marks[0].at >= NB.SINCE_LAG) ok = marks.shift().u;
    if (ok && ok > us(NB.since)) { NB.since = stamp(ok); kset('since', NB.since); }
  }
  NB.pull = function () {
    if (!NB.me) return Promise.resolve();
    return fetchAll(NB.since).then(function (rows) {
      NB.online = true;
      var changed = false;
      rows.forEach(function (r) { if (applyRow(r)) changed = true; });
      moveSince(rows);
      NB.lastSync = Date.now();
      if (changed) { keepBase(); notifyScreens(); }
      paintQueue();
    }).catch(function () { NB.online = false; NB.netFail(); paintQueue(); });
  };

  /* rows a screen read straight from the database (team tasks: the tasks on a board this sign in has just been put on) */
  NB.takeRows = function (rows) {
    var changed = false;
    (rows || []).forEach(function (r) { if (r && r.coll && r.id != null && applyRow(r)) changed = true; });
    if (changed) { keepBase(); notifyScreens(); }
    return changed;
  };
  /* a record this sign in can no longer see (taken off a team tasks board): it leaves this device, and nothing is sent, so it is
     never deleted on the server. Anything of it still waiting to send would be refused, so it goes too */
  NB.forget = function (c, id) {
    id = String(id);
    var k = c + '|' + id, p = pending[k];
    if (p) { var i = NB.outbox.indexOf(p); if (i >= 0) NB.outbox.splice(i, 1); delete pending[k]; }
    if (NB.base[c]) delete NB.base[c][id];
    delete NB.ver[k];
    if (WS.state) putInState(c, id, null);
    saveQueue(); paintQueue(); notifyScreens();
  };

  /* one record read straight from the database, for a row the live feed sent without its data */
  var fetching = {};
  function fetchRow(c, id) {
    var k = c + '|' + id;
    if (fetching[k]) { fetching[k] = 2; return; }
    fetching[k] = 1;
    NB.sb.from('records').select('coll,id,data,deleted,updated_at').eq('coll', c).eq('id', id).then(function (r) {
      var again = fetching[k] === 2; delete fetching[k];
      if (r.error) throw r.error;
      var row = (r.data || []).filter(function (x) { return x.coll === c && String(x.id) === String(id); })[0];
      if (row && applyRow(row)) { keepBase(); notifyScreens(); }
      if (again) fetchRow(c, id);
    }).catch(function () { delete fetching[k]; });
  }

  /* The live feed. If it drops (the database restarting, 3 Dec 11:09 to 11:14, or a long spell with no signal) it is joined
     again after a few seconds, and on joining again everything missed is fetched straight away, not on the next 30 second
     catch-up. NB.liveUp says whether the feed is joined. */
  var everJoined = false, rejoinT = null;
  NB.REJOIN_MS = 5000;
  function subscribe() {
    var ch = NB.sb.channel('records-live')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'records' }, function (p) {
        var r = p.new && p.new.coll ? p.new : null;
        if (!r) return;
        NB.lastSync = Date.now();
        if (!r.deleted && (r.data === undefined || r.data === null)) { fetchRow(r.coll, r.id); return; }   // too big for the live feed: read it straight from the database
        if (applyRow(r)) { keepBase({ since: NB.since }); notifyScreens(); }
        paintQueue();
      });
    NB.channel = ch;
    ch.subscribe(function (status) {
      if (ch !== NB.channel) return;   // an old feed being closed
      if (status === 'SUBSCRIBED') {
        NB.liveUp = true;
        if (NB.upd && NB.upd.minCheck) NB.upd.minCheck(true);   // every time the live feed joins: is this version still allowed
        if (everJoined) { NB.pull(); NB.flush(); }
        everJoined = true;
      } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT' || status === 'CLOSED') {
        NB.liveUp = false;
        if (NB.signingOut || NB.reloading) return;
        clearTimeout(rejoinT);
        rejoinT = setTimeout(function () {
          if (ch !== NB.channel) return;
          NB.channel = null;
          try { var rm = NB.sb.removeChannel(ch); if (rm && rm.catch) rm.catch(function () { }); } catch (e) { }
          subscribe(); NB.pull();
        }, NB.REJOIN_MS);
      }
    });
  }

  /* ---------------------------------------------------------------- the screens' storage, pointed here */
  WS.KEY = 'noble:state';
  WS.load = function () { return WS.state; };
  WS.persist = function () { saveState(); };
  WS.reset = function () { WS.toast('This is the live system: there is no reset.', 'bad'); return WS.state; };
  WS.watch = function () { };
  var save0 = WS.save;
  /* Clocks first (6 Dec, Jack: "it all saves to the server everything that is necessary for this system to work"). Before
     anything else in a save runs, a technician's own clock on, clock off, pause and day status are compared with the
     database's copy on this device and put on the queue, each in a try of its own: a fault later in the save, in the
     screens or in the full compare can never stop them. Only those few fields go, so nothing else rides on them. */
  NB.CLOCK_JOB = ['clockOns', 'status', 'fitterId'];
  NB.CLOCK_FIT = ['dayLog'];
  NB.queueMyClocks = function () {
    var n = 0;
    if (!WS.state || !NB.me || !NB.me.fitter_id) return 0;
    var fid = NB.me.fitter_id, now = new Date().toISOString();
    function one(c, rec, fields) {
      try {
        if (!rec || rec.id == null) return;
        var id = String(rec.id), b = NB.base[c] && NB.base[c][id];
        if (typeof b !== 'string' || !NB.canWrite(c, id)) return;   // a record the database has never had goes whole with the compare
        var old = JSON.parse(b), patch = {}, base = null;
        fields.forEach(function (k) {
          var v = rec[k] === undefined ? null : JSON.parse(JSON.stringify(rec[k])), bv;
          if (canon(v) !== canon(old[k] === undefined ? null : old[k])) {
            /* a job's clocks carry what this device last had, so two iPads clocking on one job both keep theirs (merge3, 20 Dec) */
            if (c === 'jobs' && M3_KEYS[k] && (bv = m3base(old, k)) !== undefined) (base = base || {})[k] = bv;
            patch[k] = v; old[k] = v;
          }
        });
        if (!Object.keys(patch).length) return;
        enqueue(base ? { coll: c, id: id, op: 'merge', data: patch, at: now, base: base } : { coll: c, id: id, op: 'merge', data: patch, at: now });
        NB.base[c][id] = canon(old);   // the database's copy on this device now counts those fields as sent
        n++;
      } catch (e) { console.warn('clock check', c, rec && rec.id, e); }
    }
    try {
      (WS.state.jobs || []).forEach(function (j) {
        if (j && (j.clockOns || []).some(function (x) { return x && x.fitterId === fid; })) one('jobs', j, NB.CLOCK_JOB);
      });
    } catch (e) { console.warn('clock check jobs', e); }
    try { one('fitters', ((WS.state.settings || {}).fitters || []).filter(function (x) { return x && x.id === fid; })[0], NB.CLOCK_FIT); } catch (e) { }
    if (n) { try { saveQueue(); paintQueue(); NB.flush(); } catch (e) { } }
    return n;
  };
  WS.save = function () {
    var clk = 0, ok = false, err = null;
    try { clk = NB.queueMyClocks(); } catch (e) { }
    try { NB.payPurge(); } catch (e) { err = err || e; }   // a new fitter added by the office carries no pay rate on their device
    /* each step on its own: a fault in the screens' part of the save (revision, screens' copy, redraw) never stops the
       compare, and a fault in the compare still queues every other record (NB.diff). A save that threw (Aaron's iPad, 5 and
       6 Dec) is told to the person on the screen at once, not only to Jack, unless everything it changed is on its way. */
    try { save0(); } catch (e) { err = err || e; }   // bumps the revision, keeps users in step, tells the screens
    try { NB.diff(); ok = true; } catch (e) { NB.saveFailed(e); err = e; }
    if (ok) NB.saveOk();
    if (err) {
      if (ok || err.__nbQueued || clk) err.__nbQueued = err.__nbQueued || clk || 1;   // the change itself is on its way to the office
      if (!ok) err.__nbPart = true;   // but something on this device is not
      throw err;
    }
  };
  /* a mistake in a screen's code before it reached Save (a button that throws half way) never leaves a clock or a change on
     the screen unsent: the guard runs the clocks and the compare once (below) */
  NB.rescue = function () {
    var n = 0;
    try { n += NB.queueMyClocks(); } catch (e) { }
    try { n += NB.diff(); } catch (e) { n += e && e.__nbQueued || 0; }
    return n;
  };
  WS.ensureUsers = function () { return false; };
  /* who can sign into the fitter app: anyone active with a fitter record */
  WS.loginFitters = function () {
    return WS.state.settings.fitters.filter(function (f) {
      var u = WS.userOf(f.id);
      return u && u.status === 'active';
    });
  };

  var toast0 = WS.toast;
  WS.toast = function (msg, kind) {
    if (!NB.online && /office (can )?see|office sees|sent to the office|office has/i.test(String(msg)))
      msg = String(msg).replace(/\s*The office (can see it live|sees it)[^.]*\./i, '') + ' Saved on this phone: it reaches the office as soon as there is signal.';
    var r = toast0.call(WS, msg, kind);
    if (kind === 'bad' && !WS._bigSkip && (!WS.bigWorthy || WS.bigWorthy(msg))) { try { WS.bigMsg(msg); } catch (e) { console.warn('bigMsg', e); } }
    return r;
  };
  /* Anything refused or not saved is never only a small message (8 Dec, after the office clocked Aaron off and it never
     saved, and nobody saw why): a big red box in the middle of the screen, on top of everything, says what did not save
     and why (the message itself says what to do), and stays until OK is pressed. One at a time: a newer one replaces it.
     Saves that worked keep the normal green message. */
  WS.bigMsg = function (msg, title) {
    var old = document.getElementById('wsBig'); if (old) old.remove();
    var held = /kept on this device|sends again|sends when|still waiting/i.test(String(msg));
    var d = document.createElement('div');
    d.id = 'wsBig'; d.setAttribute('role', 'alert'); d.setAttribute('data-wsbig', '1');
    d.style.cssText = 'position:fixed;inset:0;z-index:100001;background:rgba(0,0,0,.5);display:flex;align-items:center;justify-content:center;padding:16px';
    d.innerHTML = '<div style="background:#c0262d;color:#fff;max-width:600px;width:100%;padding:26px 24px;border-radius:16px;text-align:center;box-shadow:0 12px 40px rgba(0,0,0,.4)">' +
      '<div style="font-size:28px;font-weight:900;line-height:1.2;margin-bottom:12px" data-wsbigt></div>' +
      '<div style="font-size:20px;font-weight:700;line-height:1.4" data-wsbigb></div>' +
      '<button type="button" data-wsbigok style="margin-top:20px;background:#fff;color:#111;border:0;border-radius:10px;font-size:20px;font-weight:800;padding:12px 34px;cursor:pointer">OK</button></div>';
    d.querySelector('[data-wsbigt]').textContent = title || (held ? 'Not saved yet' : 'Not saved');
    d.querySelector('[data-wsbigb]').textContent = String(msg || '');
    document.body.appendChild(d);
    var ok = d.querySelector('[data-wsbigok]');
    ok.onclick = function () { d.remove(); };
    try { ok.focus(); } catch (e) { }
    return d;
  };

  /* the bar along the top: no demo controls, the queue count instead */
  WS.banner = function (extraHtml) {
    var b = WS.el('div', 'dbar live');
    b.innerHTML = '<span class="dgrp"><span class="dlab nb-q" id="nbQ"><span class="dot"></span><span id="nbQt">Live</span></span>' +
      '<button type="button" class="nb-ref" id="nbRef" title="Send anything waiting and get the latest from everyone">Refresh</button></span>' +
      '<span class="sp">' + (extraHtml || '') + '</span>';
    document.body.insertBefore(b, document.body.firstChild);
    b.querySelector('.sp').appendChild(WS.themeToggle('wsTheme'));
    b.querySelector('#nbRef').onclick = function () { NB.refresh(); };
    paintQueue();
    return b;
  };
  function paintQueue() {
    var el = document.getElementById('nbQ'), t = document.getElementById('nbQt');
    if (!el || !t) return;
    var n = NB.outbox.length;
    el.classList.toggle('off', !NB.online);
    el.classList.toggle('wait', !!n);
    t.textContent = n ? n + ' waiting to send' + (NB.online ? '' : ', no signal') : NB.online ? 'Live' + (NB.lastSync ? ', updated ' + NB.hhmm(NB.lastSync) : '') : 'No signal, saved on this device';
    el.title = n ? 'Saved on this device. It sends as soon as there is signal.' : NB.online ? 'Everything is saved' : 'You can keep working. Changes send when signal comes back.';
    try { showFix(); } catch (e) { console.error('red bar', e); }   // paintQueue runs inside the send: never let the bar stop it
  }
  NB.paintQueue = paintQueue;

  /* ---------------------------------------------------------------- not reaching the office (6 Dec, Jack: "make sure shit like
     this doesn't happen again"). Aaron Hunt's iPad failed every save for a day and said nothing to him. Now, the moment a save
     fails on this device, or a change has been waiting more than 3 minutes while the database is answering (so it is not a
     signal problem), a red bar across the top says so plainly, with one tap that keeps everything and opens the app again.
     No signal is not this: the queue chip already says "no signal" and the changes wait on the device as they should. */
  var H = NB.health = { failAt: 0, failN: 0, err: '', told: 0, upSince: 0 };
  NB.STUCK_SEND_MS = 3 * 60000;
  NB.saveFailed = function (e) { H.failAt = Date.now(); H.failN++; H.err = String((e && e.message) || e || '').slice(0, 200); showFix(); };
  NB.saveOk = function () { if (H.failAt) { H.failAt = 0; H.failN = 0; H.err = ''; showFix(); } };
  /* the oldest change still waiting to send: when it first started waiting (ms), 0 for none */
  NB.oldestWait = function () {
    var o = 0;
    (NB.outbox || []).forEach(function (x) { var t = x.q || Date.parse(x.at || '') || 0; if (t && (!o || t < o)) o = t; });
    return o;
  };
  /* '' all well, 'save' a save failed on this device, 'send' changes are held while the database answers */
  /* the 3 minutes only count while there is signal and the database answers: a device back from an hour with no signal is
     not "stuck" while its queue goes */
  /* time asleep is not time waiting (11 Dec, reports 139 and 140: a technician's iPhone said "1 changes waiting 12 minutes" and
     "9 minutes while the database answers" the second it woke; the change reached the database 13 seconds and 1 second
     later). A locked iPhone or an app put away is frozen by iOS, timers and all, so the minutes count only while the page is
     awake and showing: woken, or back on screen, the 3 minutes start again and the queue gets its chance to send first. */
  H.awakeAt = Date.now();
  function awake() { var t = Date.now(); if (t - H.awakeAt > 45000 && H.upSince) H.upSince = t; H.awakeAt = t; }   // a gap in the 10 second tick: the page was frozen
  setInterval(awake, 10000);
  document.addEventListener('visibilitychange', function () { if (!document.hidden) { H.awakeAt = Date.now(); if (H.upSince) H.upSince = Date.now(); } });
  window.addEventListener('pageshow', function () { H.awakeAt = Date.now(); if (H.upSince) H.upSince = Date.now(); });
  function upNow() { awake(); if (NB.online && navigator.onLine && !document.hidden) { if (!H.upSince) H.upSince = Date.now(); } else H.upSince = 0; return H.upSince; }
  NB.stuck = function () {
    if (H.failAt) return 'save';
    var o = NB.oldestWait(), up = upNow();
    return o && up && Date.now() - Math.max(o, up) > NB.STUCK_SEND_MS ? 'send' : '';
  };
  function fixTried() { try { var t = +localStorage.getItem('noble:fixAt') || 0; return t && Date.now() - t < 15 * 60000; } catch (e) { return false; } }
  function showFix() {
    if (!document.body) return;
    var why = NB.me ? NB.stuck() : '', b = document.getElementById('nbFix');
    if (!why || NB.reloading) {
      if (b) { b.remove(); document.body.style.paddingTop = ''; }
      return;
    }
    var again = fixTried(), where = NB.kind === 'fitter' ? 'this iPad' : 'this computer';
    var head = again ? 'Your changes are still not reaching the office.' : 'Your changes are not reaching the office.';
    var sub = again ? 'Everything is kept on ' + where + ' and Jack has been told. Tap to try again.' : 'Tap here to fix. Everything is kept on ' + where + '.';
    if (!b) {
      b = document.createElement('button'); b.type = 'button'; b.id = 'nbFix'; b.setAttribute('role', 'alert');
      b.style.cssText = 'position:fixed;left:0;right:0;top:0;z-index:9999;display:block;width:100%;border:0;margin:0;background:#b91c1c;color:#fff;text-align:center;' +
        'padding:calc(10px + env(safe-area-inset-top)) 16px 10px;font:700 15px/1.3 system-ui,-apple-system,sans-serif;cursor:pointer;box-shadow:0 6px 18px rgba(0,0,0,.25)';
      b.onclick = function () {
        var risky = !!document.querySelector('.mask, .vmodal:not([hidden])') || (NB.upd && NB.upd.dirty && NB.upd.dirty());
        if (risky && !window.confirm('Anything typed in the box that is open now is lost. Everything you have saved is kept. Fix it now?')) return;
        try { localStorage.setItem('noble:fixAt', String(Date.now())); } catch (e) { }
        NB.keepAndReload('fix');
      };
      document.body.appendChild(b);
    }
    var html = '<span style="display:block">' + head + '</span><span style="display:block;font-weight:500;font-size:13px;margin-top:2px">' + sub + '</span>';
    if (b.innerHTML !== html) b.innerHTML = html;
    document.body.style.paddingTop = b.offsetHeight + 'px';
    if (H.told !== why) {
      H.told = why;
      var o = NB.oldestWait();
      if (WS.reportError) WS.reportError('Not reaching the office', new Error(why === 'save' ? 'a save failed: ' + H.err : (NB.outbox || []).length + ' changes waiting ' + Math.round((Date.now() - o) / 60000) + ' minutes while the database answers'),
        { stuck: why, waiting: (NB.outbox || []).length, first: (NB.outbox || [])[0] ? NB.outbox[0].coll + ' ' + NB.outbox[0].id : '' });
    }
  }
  NB.showFix = showFix;
  setInterval(showFix, 20000);

  /* Open the app again keeping everything: the waiting queue and the screens' copy are written to the device first, the live
     feed is stopped so nothing changes in between, and the next open compares the screens' copy once (as the first open after
     an older version does, a460de1), so a change that was only on the screens still reaches the queue. Used by the update
     (every kind) and by the red bar. */
  NB.keepAndReload = function (why) {
    if (NB.reloading) return;
    // anything only on the screen is compared and queued first, while the device copy can still move on
    if (NB.me && WS.state) { try { NB.rescue(); } catch (e) { } }
    NB.reloading = true;
    try { if (NB.channel) { var ch = NB.channel; NB.channel = null; var rm = NB.sb.removeChannel(ch); if (rm && rm.catch) rm.catch(function () { }); } } catch (e) { }
    try { localStorage.setItem('noble:keepScreens', JSON.stringify({ at: Date.now(), why: why || '' })); } catch (e) { }
    if (WS.fitterKeepPlace) try { WS.fitterKeepPlace(); } catch (e) { }
    var done = false, go = function () { if (done) return; done = true; location.reload(); };
    Promise.all([kput({ outbox: NB.outbox }), keepState()]).then(go, go);
    setTimeout(go, 3000);   // a device store that never answers still opens again
  };
  /* the minimum version, read straight from the database (records app_version/_, raised by Jack only) */
  NB.readMin = function () {
    if (!NB.sb || !NB.me) return Promise.resolve(null);
    return Promise.resolve(NB.sb.from('records').select('coll,id,data,deleted').eq('coll', 'app_version').eq('id', '_')).then(function (r) {
      if (!r || r.error) { NB.netFail(); return null; }
      NB.reachedAt = Date.now();   // the database answered (the full screen update needs this, review 6 Dec)
      var row = (r.data || []).filter(function (x) { return x.coll === 'app_version' && String(x.id) === '_' && !x.deleted; })[0];
      // no row, or the row taken away: no minimum (review 6 Dec: a device that had read a minimum kept it for ever, and a
      // row removed by hand never reaches a device on the live feed, so its copy of the old minimum goes here too)
      if (row && row.data) return row.data;
      if (WS.state && WS.state.app_version) WS.state.app_version = undefined;
      if (NB.base && NB.base.app_version) delete NB.base.app_version;
      return {};
    }).catch(function () { NB.netFail(); return null; });
  };
  /* the time on the workshop's clock: data.js already puts the device on UK wall clock time */
  NB.hhmm = function (ms) { var d = new Date(ms); return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0'); };

  /* ---------------------------------------------------------------- sign in */
  function esc(s) { return WS.esc(s); }
  function $(id) { return document.getElementById(id); }

  /* A technician's own sign in link (Jack, 3 Dec): fitter?me=<username>&n=<first name>. It opens on "Morning, Gavin" and
     asks only for the PIN, no name box to get wrong. Kept on the device, and the home screen icon keeps the link.
     It does not stop someone picking up the wrong iPad: only a PIN nobody else knows does that. */
  function myLink() {
    var q = null; try { q = new URLSearchParams(location.search); } catch (e) { }
    var u = q ? String(q.get('me') || '').trim().toLowerCase() : '', n = q ? String(q.get('n') || '').trim() : '';
    if (u && /^[a-z0-9._-]{1,40}$/.test(u)) {
      n = n.replace(/[^A-Za-z '\-]/g, '').slice(0, 30) || u;
      try { localStorage.setItem('noble:myLink', JSON.stringify({ u: u, n: n })); } catch (e) { }
      try {   // Add to Home Screen keeps this person's link
        var mf = document.querySelector('link[rel="manifest"]');
        if (mf && window.fetch) fetch(mf.href).then(function (r) { return r.json(); }).then(function (m) {
          m.start_url = location.href; m.scope = new URL('./', location.href).href;
          mf.href = 'data:application/manifest+json,' + encodeURIComponent(JSON.stringify(m));
        }).catch(function () { });
      } catch (e) { }
      return { u: u, n: n };
    }
    try { var s0 = JSON.parse(localStorage.getItem('noble:myLink') || 'null'); if (s0 && s0.u) return s0; } catch (e) { }
    return null;
  }
  NB.myLink = myLink;
  function hello() {
    var h = 9; try { h = +new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/London', hour: 'numeric', hour12: false }).format(new Date()); } catch (e) { h = new Date().getHours(); }
    return h < 12 ? 'Morning' : h < 17 ? 'Afternoon' : 'Evening';
  }
  function loginScreen(kind, done) {
    var last = '', mine = kind === 'fitter' ? myLink() : null;
    try { last = localStorage.getItem('noble:lastLogin:' + kind) || ''; } catch (e) { }
    if (mine) last = mine.u;
    var wrap = document.createElement('div');
    wrap.className = 'signin nb-login' + (kind === 'fitter' ? ' nb-fit' : '');
    wrap.innerHTML =
      '<form class="si-card" id="nbForm" autocomplete="off" novalidate>' +
      '<div class="si-logo"><img class="si-img" src="brand/noble-badge.png" alt="Noble Commercial Truck Services"></div>' +
      '<div class="si-cap">' + (kind === 'fitter' ? 'Fitter app' : 'Workshop system') + '</div>' +
      (mine ? '<div class="si-hello" id="nbHello">' + esc(hello() + ', ' + mine.n) + '</div><input type="hidden" id="nbUser" value="' + esc(mine.u) + '">'
        : '<label class="f"><span class="lb">Your name or username</span><input class="in" id="nbUser" autocapitalize="none" autocorrect="off" spellcheck="false" value="' + esc(last) + '"></label>') +
      '<label class="f"><span class="lb">' + (mine ? 'Your PIN' : 'PIN') + '</span><input class="in" id="nbPin" type="password" inputmode="numeric" maxlength="4" autocomplete="off"></label>' +
      '<div class="si-err" id="nbErr" role="alert"></div>' +
      '<button class="btn block lg" id="nbGo" type="submit">Sign in</button>' +
      '<div class="si-hint"><button type="button" class="lnk" id="nbForgot">Forgot your PIN?</button></div>' +
      (mine ? '<div class="si-hint"><button type="button" class="lnk" id="nbNotMe">Not ' + esc(mine.n) + '? Tap here</button></div>' : '') +
      '</form>';
    document.body.appendChild(wrap);
    var user = $('nbUser'), pin = $('nbPin'), err = $('nbErr'), go = $('nbGo'), busy = false;
    if ($('nbNotMe')) $('nbNotMe').onclick = function () {   // someone else's link on this device: back to the name box
      try { localStorage.removeItem('noble:myLink'); localStorage.removeItem('noble:lastLogin:' + kind); } catch (e) { }
      try { history.replaceState(null, '', location.pathname); } catch (e) { }
      wrap.remove(); loginScreen(kind, done);
    };
    setTimeout(function () { (user.value ? pin : user).focus(); }, 60);
    pin.addEventListener('input', function () {
      pin.value = pin.value.replace(/\D/g, '').slice(0, 4); err.textContent = '';
      if (pin.value.length === 4) attempt();
    });
    $('nbForm').addEventListener('submit', function (e) { e.preventDefault(); attempt(); });
    $('nbForgot').onclick = function () {
      var un = user.value.trim();
      if (!un) { err.textContent = 'Put your name in first, then press Forgot your PIN.'; user.focus(); return; }
      if (!navigator.onLine) { err.textContent = 'You need signal for this. Or ask the office for a new PIN.'; return; }
      $('nbForgot').disabled = true;
      fetch(NB.URL + '/functions/v1/staff-login', { method: 'POST', headers: { 'Content-Type': 'application/json', apikey: NB.KEY }, body: JSON.stringify({ action: 'forgot', username: un }) })
        .then(function (r) { return r.json(); }).catch(function () { return {}; }).then(function () {
          err.textContent = '';
          $('nbForgot').parentNode.innerHTML = '<b>Done.</b> The office has been told. They will give you a new PIN to sign in with, then you pick your own.';
        });
    };
    function attempt() {
      if (busy) return;
      var un = user.value.trim(), p = pin.value;
      if (!un) { err.textContent = 'Put in your name.'; user.focus(); return; }
      if (p.length !== 4) { err.textContent = 'Your PIN is 4 numbers.'; pin.focus(); return; }
      if (!navigator.onLine) { err.textContent = 'You need signal to sign in the first time on this phone.'; return; }
      busy = true; go.disabled = true; go.textContent = 'Signing in...';
      // no signal, a slow network or a server hiccup gives a plain message, never "Failed to fetch" or a spinner for ever
      var ctl = window.AbortController ? new AbortController() : null, tmr = setTimeout(function () { if (ctl) ctl.abort(); }, 20000);
      fetch(NB.URL + '/functions/v1/staff-login', {
        method: 'POST', headers: { 'Content-Type': 'application/json', apikey: NB.KEY },
        body: JSON.stringify({ username: un, pin: p }), signal: ctl ? ctl.signal : undefined
      }).then(function (r) {
        clearTimeout(tmr);
        return r.json().catch(function () { throw new Error('Sign in is not working right now. Try again in a minute.'); });
      }, function (e) {
        clearTimeout(tmr);
        throw new Error(e && e.name === 'AbortError' ? 'No answer from the system. Check your signal and try again.' : 'No signal. Check your signal and try again.');
      }).then(function (r) {
        if (!r.ok) throw new Error(r.reason || 'That PIN is not right.');
        return NB.sb.auth.verifyOtp({ token_hash: r.token_hash, type: 'magiclink' }).then(function (v) {
          if (v.error) throw new Error('Sign in is not working right now. Try again in a minute.');
          try { localStorage.setItem('noble:lastLogin:' + kind, un); } catch (e) { }
          return r;
        });
      }).then(function (r) {
        var me = { user_id: r.user_id, username: r.username, fitter_id: r.fitter_id || '', role: r.role || '' };
        if (kind === 'office' && (me.role === 'Fitter' || me.role === 'Driver')) {
          NB.sb.auth.signOut({ scope: 'local' });
          throw new Error('Fitters sign in on the fitter app on their phone.');
        }
        if (kind === 'fitter' && !me.fitter_id) {
          NB.sb.auth.signOut({ scope: 'local' });
          throw new Error('You are not set up on the fitter app. Ask the office.');
        }
        if (r.must_change) return choosePin(wrap, kind, me);
        return me;
      }).then(function (me) {
        wrap.remove(); done(me);
      }).catch(function (e) {
        busy = false; go.disabled = false; go.textContent = 'Sign in';
        pin.value = ''; err.textContent = e.message || 'That did not work.'; pin.focus();
      });
    }
  }

  function choosePin(wrap, kind, me) {
    return new Promise(function (ok) {
      var f = wrap.querySelector('form');
      f.innerHTML =
        '<div class="si-logo"><img class="si-img" src="brand/noble-badge.png" alt=""></div>' +
        '<h1 class="si-h">Choose your own PIN</h1>' +
        '<div class="si-note">The PIN you were given was only to get you started. Pick 4 numbers that only you know.</div>' +
        '<label class="f"><span class="lb">New PIN</span><input class="in" id="nbN1" type="password" inputmode="numeric" maxlength="4" autocomplete="new-password"></label>' +
        '<label class="f"><span class="lb">Type it again</span><input class="in" id="nbN2" type="password" inputmode="numeric" maxlength="4" autocomplete="new-password"></label>' +
        '<div class="si-err" id="nbErr2" role="alert"></div>' +
        '<button class="btn block lg" id="nbSave" type="submit">Save my PIN and sign in</button>';
      var a = $('nbN1'), b = $('nbN2'), e2 = $('nbErr2'), busy = false;
      [a, b].forEach(function (x) { x.addEventListener('input', function () { x.value = x.value.replace(/\D/g, '').slice(0, 4); e2.textContent = ''; if (x === a && a.value.length === 4) b.focus(); }); });
      setTimeout(function () { a.focus(); }, 60);
      f.onsubmit = function (ev) {
        ev.preventDefault();
        if (busy) return;
        if (a.value.length !== 4) { e2.textContent = 'Your PIN is 4 numbers.'; a.focus(); return; }
        if (a.value !== b.value) { e2.textContent = 'Those two do not match. Try again.'; a.value = b.value = ''; a.focus(); return; }
        busy = true;
        NB.sb.rpc('set_my_pin', { p_new: a.value }).then(function (r) {
          busy = false;
          if (r.error) { e2.textContent = 'That did not save. Try again.'; return; }
          if (!r.data || !r.data.ok) { e2.textContent = (r.data && r.data.reason) || 'Pick another PIN.'; a.value = b.value = ''; a.focus(); return; }
          WS.toast('Your new PIN is saved.', 'ok');
          ok(me);
        });
      };
    });
  }

  /* Sign out sends everything first (14 Dec, reports 137, 141, 142, 143: Clock off for the day, then Sign out. The clock off
     was still on its way, so the queue looked "not reached the office (no signal)"; OK signed out, the send already going
     finished and the next part (the job's history line, or more) went with no sign in, was refused, and the sign out then
     deleted the queue). Now a send on its way is waited for and the queue sent again until it is empty, or there is no
     signal; only what really could not go is asked about. Once signed out nothing more is sent. */
  NB.sendAll = function (rounds) {
    rounds = rounds == null ? 6 : rounds;
    var idle = function () {
      return flushing && flushP ? Promise.race([Promise.resolve(flushP).catch(function () { }), new Promise(function (r) { setTimeout(r, NB.SENDALL_WAIT || 12000); })]) : Promise.resolve();
    };
    return idle().then(function () {
      if (!NB.outbox.length || rounds <= 0 || NB.signingOut) return NB.outbox.length;
      return Promise.resolve(NB.flush()).then(idle).then(function () {
        if (!NB.outbox.length || !NB.online) return NB.outbox.length;
        return new Promise(function (r) { setTimeout(r, 300); }).then(function () { return NB.sendAll(rounds - 1); });
      });
    });
  };
  NB.signOut = function () {
    if (NB.signingOut || signOutBusy) return;
    var go = function () {
      NB.signingOut = true;   // from here nothing is sent: the sign in is about to go
      NB.sb.auth.signOut({ scope: 'local' }).catch(function () { }).then(function () {
        return Promise.all([kdel('state'), kdel('base'), kdel('outbox'), kdel('since'), kdel('me'), kdel('ver'), kdel('gen'), kdel('stateGen')]);
      }).then(function () { try { sessionStorage.clear(); } catch (e) { } location.reload(); });
    };
    try { if (NB.rescue) NB.rescue(); } catch (e) { }   // anything still only on the screen goes in the queue first
    if (NB.outbox.length || flushing) {
      signOutBusy = true;
      try { WS.toast('Sending your changes to the office before signing out...', ''); } catch (e) { }
      NB.sendAll().then(function (left) {
        signOutBusy = false;
        if (left && !confirm(left + ' change' + (left === 1 ? ' has' : 's have') + ' not reached the office yet (no signal). If you sign out now ' + (left === 1 ? 'it is' : 'they are') + ' lost. Sign out anyway?')) return;
        go();
      }, function () { signOutBusy = false; });
      return;
    }
    go();
  };
  var signOutBusy = false;

  /* ---------------------------------------------------------------- start */
  /* the app's files, one after another. A file that does not come is tried again at the same address (4 more tries);
     after that nothing later runs: the "could not reach" screen shows and tries again by itself (5 Dec: a missing ui.js
     on George's office left every later file running without WS.O) */
  var LOAD_WAITS = [400, 1000, 2000, 4000], AUTO_MAX = 3, AUTO_KEY = 'noble:autoRetry';
  function autoUsed() { try { return +sessionStorage.getItem(AUTO_KEY) || 0; } catch (e) { return 0; } }
  function autoCount(n) { try { if (n) sessionStorage.setItem(AUTO_KEY, String(n)); else sessionStorage.removeItem(AUTO_KEY); } catch (e) { } }
  var failReported = false;
  function cantStart(what, file, retry) {
    if (!failReported) { failReported = true; WS.reportError('Loading', what + ' ' + file, { file: file, tries: LOAD_WAITS.length + 1, online: navigator.onLine }); }
    var d = loadingScreen(''), timer = null, gone = false;
    d.innerHTML = '<img src="brand/noble-badge.png" alt=""><div>Could not reach the workshop system. Check the signal and try again.</div><button class="btn" type="button">Try again</button>';
    function again(auto) {
      if (gone) return; gone = true;
      clearTimeout(timer); window.removeEventListener('online', onLine);
      if (auto) autoCount(autoUsed() + 1);
      loadingScreen('Loading...');
      retry();
    }
    function onLine() { setTimeout(function () { again(true); }, 1500); }
    d.querySelector('button').onclick = function () { again(false); };
    if (autoUsed() < AUTO_MAX) { timer = setTimeout(function () { again(true); }, 15000); window.addEventListener('online', onLine); }
  }
  function loadScripts(list, done) {
    var i = 0;
    (function next() {
      if (i >= list.length) { done(); return; }
      var src = list[i], tries = 0;
      (function one() {
        var s = document.createElement('script');
        s.src = src;
        s.onload = function () { i++; next(); };
        s.onerror = function () {
          s.remove();
          if (tries < LOAD_WAITS.length) { setTimeout(one, LOAD_WAITS[tries++]); return; }
          console.error('could not load', src);
          cantStart('could not load', src, function () { tries = 0; one(); });
        };
        document.body.appendChild(s);
      })();
    })();
  }
  /* the list has run, but did the app start? (office: WS.O and O.boot; iPad: fitter.js's own functions) */
  function started(kind) { return kind === 'office' ? !!(WS.O && typeof WS.O.boot === 'function') : typeof WS.fitterBusy === 'function'; }

  function loadingScreen(msg) {
    var d = $('nbLoading');
    if (!d) { d = document.createElement('div'); d.id = 'nbLoading'; d.className = 'nb-loading'; document.body.appendChild(d); }
    d.innerHTML = '<img src="brand/noble-badge.png" alt=""><div>' + esc(msg) + '</div>';
    return d;
  }

  /* kind: 'office' or 'fitter'; scripts: the app's own files, loaded once the data is here */
  NB.start = function (kind, scripts) {
    NB.kind = kind;
    makeClient(kind);
    WS.initTheme();
    window.addEventListener('online', function () { NB.online = true; paintQueue(); NB.flush(); NB.pull(); });
    window.addEventListener('offline', function () { NB.online = false; paintQueue(); });
    Promise.all([kget('state'), kget('base'), kget('outbox'), kget('since'), kget('me'), NB.sb.auth.getSession().catch(function () { return { data: {} }; }), kget('ver'), kget('gen'), kget('stateGen')])
      .then(function (r) {
        var cached = r[0], session = r[5] && r[5].data && r[5].data.session;
        NB.ver = r[6] || {}; baseGen = r[7] || 0;
        NB.base = r[1] || {}; NB.outbox = r[2] || []; NB.since = r[3] || null; NB.me = r[4] || null;
        // a copy kept by an older version is in the database's key order: put it in the fixed order once
        Object.keys(NB.base).forEach(function (c) { var b = NB.base[c]; if (b && typeof b === 'object') Object.keys(b).forEach(function (id) { if (typeof b[id] === 'string') { try { b[id] = canon(JSON.parse(b[id])); } catch (e) { } } }); });
        NB.outbox.forEach(function (o) { delete o.sent; delete o.fl; });
        rebuildPending();
        var okKind = NB.me && (kind === 'office' ? NB.me.role !== 'Fitter' && NB.me.role !== 'Driver' : !!NB.me.fitter_id);
        if (cached && NB.me && okKind && (session || !navigator.onLine)) {
          // open straight away from this device, then catch up. A screens' copy kept before the latest database copy, or
          // with changes still waiting, is built again from the database copy and the waiting queue, never compared and sent
          var fresh = r[7] && r[8] === r[7] && !NB.outbox.length, haveBase = Object.keys(NB.base).some(function (c) { return NB.base[c] && Object.keys(NB.base[c]).length; });
          /* opened again by keepAndReload (an update or the red bar): the screens' copy was kept at the same moment as the
             database's copy (same number), so it is compared once and anything only on the screens reaches the queue */
          var kept = null; try { kept = JSON.parse(localStorage.getItem('noble:keepScreens') || 'null'); localStorage.removeItem('noble:keepScreens'); } catch (e) { }
          kept = kept && Date.now() - (+kept.at || 0) < 3600000 && r[7] != null && r[8] === r[7] && haveBase;
          if (!fresh && !haveBase && session) return firstLoad(false);
          if (kept) {
            WS.state = cached; stateGen = baseGen; NB.fixLists();
            try { NB.diff(); } catch (e) { console.error('kept compare', e); NB.saveFailed(e); }
            saveQueue(); keepState();
          }
          else if (fresh || !haveBase) { WS.state = cached; stateGen = baseGen; }
          else if (r[7] == null) {
            /* kept by a version before this one (no numbers to say which copy is newer): opened as that version opened it,
               with the lists put right and one compare, so changes only on the screens' copy reach the queue (5 Dec, Aaron's
               iPad: every Save threw in the compare, so what he did was kept on the screens' copy and never queued). From
               here on the numbers decide. */
            WS.state = cached; NB.fixLists();
            try { NB.diff(); } catch (e) { console.error('first compare', e); }
            saveQueue(); keepState();
          }
          else {
            var rows = [];
            Object.keys(NB.base).forEach(function (c) { var b = NB.base[c] || {}; Object.keys(b).forEach(function (id) { if (typeof b[id] === 'string') { try { rows.push({ coll: c, id: id, data: JSON.parse(b[id]) }); } catch (e) { } } }); });
            WS.state = screensOf(rows);
            keepState();
          }
          WS._rev = WS.state.rev || 0;
          WS.state.settings.standardTimes = Object.assign({}, NB.defaultSettings().standardTimes, WS.state.settings.standardTimes || {});
          return open(false);
        }
        if (session && NB.me && okKind) return firstLoad(false);
        // someone else's data on this device, or never signed in here, or the sign in ran out. Changes still waiting to send
        // are never thrown away: they go back on the queue when the same person signs in, and are sent before anything is
        // loaded (audit B1: an iPad whose sign in ran out with no signal lost the night's clock offs and notes). Someone else
        // signing in keeps them on the device for that person.
        var was = NB.me, waiting = NB.outbox.slice();
        var keep = was && waiting.length ? kset('outbox:' + was.user_id, waiting) : null;
        var clear = Promise.resolve(keep).then(function () { return Promise.all([kdel('state'), kdel('base'), kdel('outbox'), kdel('since'), kdel('me'), kdel('gen'), kdel('stateGen')]); });
        return clear.then(function () {
          NB.base = {}; NB.outbox.length = 0; NB.since = null; rebuildPending();
          return NB.sb.auth.signOut({ scope: 'local' }).catch(function () { });
        }).then(function () {
          loginScreen(kind, function (me) {
            NB.me = me; kset('me', me);
            kget('outbox:' + me.user_id).then(function (box) {
              if (!box || !box.length) return firstLoad(true);
              box.forEach(function (o) { delete o.sent; delete o.fl; });
              NB.outbox = box; rebuildPending(); saveQueue();
              kdel('outbox:' + me.user_id);
              // the first load lays them over the database's copy, and they send as soon as the app is open
              return firstLoad(true);
            }, function () { return firstLoad(true); });
          });
        });
      });

    /* the screens from the database's copy plus the changes still waiting to send (audit B1, B4) */
    function screensOf(rows) {
      var map = {};
      rows.forEach(function (row) {
        var p = pending[row.coll + '|' + row.id];
        if (p && p.op === 'delete') return;
        var d = row.data;
        if (p && p.data) {
          d = Object.assign(p.op === 'put' ? {} : clone(row.data), p.data);
          Object.keys(p.data).forEach(function (k) { if (p.data[k] === null) delete d[k]; });   // a field the change takes off
          /* a waiting job change with a base: the database's copy may hold another iPad's work in the same field, so both show (20 Dec) */
          if (p.op === 'merge' && p.base) Object.keys(p.base).forEach(function (k) {
            if (!(k in p.data)) return;
            try {
              var r = merge3(p.base[k] === null ? undefined : clone(p.base[k]), p.data[k] === null ? undefined : clone(p.data[k]), clone(row.data[k]), k);
              if (r === undefined) delete d[k]; else d[k] = r;
            } catch (e) { }
          });
        }
        (map[row.coll] = map[row.coll] || {})[row.id] = d;
      });
      // a new record still waiting to send is on the screens too
      NB.outbox.forEach(function (o) { if (o.op === 'put' && o.data && !((map[o.coll] || {})[o.id])) (map[o.coll] = map[o.coll] || {})[o.id] = clone(o.data); });
      return join(map);
    }

    function firstLoad(fresh) {
      var ld = loadingScreen('Getting your workshop ready...');
      return fetchAll(null).then(function (rows) {
        var newestU = 0;
        NB.base = {};
        NB.ver = {};
        rows.forEach(function (row) {
          NB.ver[row.coll + '|' + row.id] = us(row.updated_at);
          (NB.base[row.coll] = NB.base[row.coll] || {})[row.id] = canon(row.data);
          var ru = us(row.updated_at); if (ru > newestU) newestU = ru;
        });
        // a save still being written during this first load is picked up by the catch-ups that follow
        marks = [];
        if (newestU) { NB.since = stamp(newestU - NB.SINCE_LAG * 1000); marks.push({ at: tick(), u: newestU }); }
        WS.state = screensOf(rows);
        WS._rev = WS.state.rev;
        baseGen++; stateGen = baseGen;
        kput({ base: NB.base, ver: NB.ver, gen: baseGen, since: NB.since, state: WS.state, stateGen: baseGen });
        ld.remove();
        open(fresh);
      }).catch(function (e) {
        console.error(e);
        ld.innerHTML = '<img src="brand/noble-badge.png" alt=""><div>Could not reach the workshop system. Check the signal and try again.</div><button class="btn" onclick="location.reload()">Try again</button>';
      });
    }

    function open(fresh) {
      NB.fresh = fresh;
      if (NB.fixLists()) keepState();   // a list in the wrong shape from an older version (5 Dec)
      if (NB.payPurge()) { saveQueue(); keepState(); }
      WS.ME = NB.me.username;
      try { sessionStorage.setItem('noble:who', NB.me.username); } catch (e) { }
      if (kind === 'fitter') { try { localStorage.setItem('noble:fitter', NB.me.fitter_id); } catch (e) { } }
      loadScripts(scripts, function () {
        if (!started(kind)) { cantStart('app did not start after loading', kind, function () { location.reload(); }); return; }
        var nb = $('nbLoading'); if (nb) nb.remove();
        autoCount(0);
        // the page itself could not fetch live.js on an earlier open: tell Jack now that it can
        try { var lf = localStorage.getItem('noble:loadFail'); if (lf) { localStorage.removeItem('noble:loadFail'); lf = JSON.parse(lf); WS.reportError('Loading', 'could not load ' + lf.file + ' on an earlier open', lf); } } catch (e) { }
        if (NB.afterLoad) NB.afterLoad();
        subscribe();
        NB.flush();
        if (!fresh) NB.pull();
        setInterval(function () { NB.pull().then(function () { return NB.checkMyClocks(); }); NB.flush(); }, 30000);
        document.addEventListener('visibilitychange', function () { if (!document.hidden) { NB.pull().then(function () { return NB.checkMyClocks(); }); NB.flush(); } });
        NB.sb.auth.onAuthStateChange(function (ev) {
          if (ev === 'SIGNED_OUT' && !NB.signingOut) { /* session gone on the server: keep working, ask to sign in when signal is back */ }
        });
      });
    }
  };

  /* anyone signed in changes their own PIN, after typing the one they have now */
  NB.changePin = function () {
    var wrap = document.createElement('div');
    wrap.className = 'signin nb-login';
    wrap.innerHTML = '<form class="si-card" autocomplete="off">' +
      '<h1 class="si-h">Change my PIN</h1>' +
      '<label class="f"><span class="lb">The PIN you have now</span><input class="in" id="cpOld" type="password" inputmode="numeric" maxlength="4" autocomplete="current-password"></label>' +
      '<label class="f"><span class="lb">New PIN</span><input class="in" id="cpN1" type="password" inputmode="numeric" maxlength="4" autocomplete="new-password"></label>' +
      '<label class="f"><span class="lb">New PIN again</span><input class="in" id="cpN2" type="password" inputmode="numeric" maxlength="4" autocomplete="new-password"></label>' +
      '<div class="si-err" id="cpErr" role="alert"></div>' +
      '<button class="btn block lg" type="submit">Save my new PIN</button>' +
      '<button class="btn alt block" type="button" id="cpX" style="margin-top:8px">Cancel</button>' +
      '<div class="si-hint">Forgotten the one you have now? Sign out, put your name in and press Forgot your PIN.</div></form>';
    document.body.appendChild(wrap);
    var f = wrap.querySelector('form'), e2 = $('cpErr');
    ['cpOld', 'cpN1', 'cpN2'].forEach(function (id) { $(id).addEventListener('input', function () { this.value = this.value.replace(/\D/g, '').slice(0, 4); e2.textContent = ''; }); });
    setTimeout(function () { $('cpOld').focus(); }, 60);
    $('cpX').onclick = function () { wrap.remove(); };
    f.onsubmit = function (ev) {
      ev.preventDefault();
      var o = $('cpOld').value, a = $('cpN1').value, b = $('cpN2').value;
      if (o.length !== 4 || a.length !== 4) { e2.textContent = 'PINs are 4 numbers.'; return; }
      if (a !== b) { e2.textContent = 'The two new PINs do not match.'; $('cpN1').value = $('cpN2').value = ''; $('cpN1').focus(); return; }
      if (!navigator.onLine) { e2.textContent = 'You need signal to change your PIN.'; return; }
      var sb = f.querySelector('[type=submit]');
      if (sb.disabled) return;   // a double tap sends it once
      sb.disabled = true;
      NB.sb.rpc('change_my_pin', { p_old: o, p_new: a }).then(function (r) {
        var d = r && r.data;
        if (d && d.ok) { wrap.remove(); WS.toast('Your new PIN is saved. Use it next time you sign in.', 'ok'); return; }
        sb.disabled = false;
        e2.textContent = (d && d.reason) || (r && r.error ? 'No signal. Check your signal and try again.' : 'That did not save. Try again.');
      }, function () { sb.disabled = false; e2.textContent = 'No signal. Check your signal and try again.'; });
    };
  };

  /* admin helpers the Team screen uses */
  NB.startPin = function (userId) { return NB.sb.rpc('set_start_pin', { p_user_id: userId }).then(function (r) { if (r.error) throw r.error; return r.data; }); };
  NB.loginStatus = function () { return NB.sb.rpc('staff_login_status').then(function (r) { return r.data || []; }); };
  NB.unlock = function (userId) { return NB.sb.rpc('unlock_user', { p_user_id: userId }).then(function (r) { if (r.error) throw r.error; return r.data; }); };
  NB.ask = function (kind, body, screen, context) {
    var ctx = Object.assign({ live: NB.CODE.live, sw: NB.CODE.sw }, context || {});   // which version sent it, on every report
    return NB.sb.from('support_requests').insert({ kind: kind, body: body, screen: screen || '', context: ctx, user_id: NB.me && NB.me.user_id });
  };

  /* ---------------------------------------------------------------- the save guard (4 Dec, Jack: "I'm a bit fed up with
     chasing the simple fixes like saves"). Anything that goes wrong while someone presses a button is never silent:
     - a plain message: "That didn't save. Jack has been told." (or, when the save went through and only the screen did not
       redraw, "Saved, but the screen did not refresh");
     - the box stays open with what they typed (the error stops the button before it closes anything);
     - the error, the screen, the button and the box go to Jack: the assistant's report (saved in support_requests, emailed
       to Jack and put on his HQ list), straight into support_requests if that fails, and kept on the device until there is
       signal. The same error is sent once an hour per device, so a loop cannot flood his inbox.
     One place, every form and every button, office and iPad. */
  var errSent = {}, reportN = 0, lastBtn = null, saveN = 0, saveTry = 0;
  var save1 = WS.save;
  // counted once the save has gone through: a save that threw is never "Saved" (6 Dec, the red bar said not reaching the office
  // while this said "Saved, but the screen did not refresh")
  WS.save = function () { saveTry++; var r = save1.apply(this, arguments); saveN++; return r; };   // saveTry: a save was started (it may throw)
  document.addEventListener('click', function (e) {
    var b = e.target && e.target.closest && e.target.closest('button, [role=button], a, label.btn, input[type=checkbox], select');
    if (b) { var lb = lastBtn = { el: b, at: Date.now(), saves: saveN, tries: saveTry, live: true }; setTimeout(function () { lb.live = false; }, 0); }   // live: still inside the press itself
  }, true);
  function btnText(b) { return b ? String(b.getAttribute('aria-label') || b.textContent || b.title || b.id || '').replace(/\s+/g, ' ').trim().slice(0, 60) : ''; }
  function boxTitle() { var h = document.querySelector('.mask .modal .mh h2, .modal .mh h2, .sheet h2'); return h ? h.textContent.trim().slice(0, 80) : ''; }
  function errQ(fn) { var q = []; try { q = JSON.parse(localStorage.getItem('nb-errq') || '[]'); } catch (e) { } if (fn) { q = fn(q) || q; try { localStorage.setItem('nb-errq', JSON.stringify(q.slice(-20))); } catch (e) { } } return q; }
  function sendErr(r) {
    if (!NB.sb || !NB.me || !navigator.onLine) return Promise.reject(new Error('offline'));
    return NB.sb.functions.invoke('assistant', { body: { action: 'report', kind: 'problem', text: r.text, screen: r.screen, context: r.ctx } })
      .then(function (x) { if (x.error || !x.data || !x.data.ok) throw x.error || new Error('report'); })
      .catch(function () { return NB.ask('problem', r.text, r.screen, r.ctx).then(function (x) { if (x && x.error) throw x.error; }); });
  }
  NB.flushErrors = function () {
    var q = errQ(); if (!q.length || !navigator.onLine) return;
    errQ(function () { return []; });
    q.forEach(function (r) { sendErr(r).catch(function () { errQ(function (l) { l.push(r); return l; }); }); });
  };
  window.addEventListener('online', function () { setTimeout(NB.flushErrors, 2000); });
  WS.reportError = function (what, err, extra) {
    var msg = String((err && err.message) || err || 'error').slice(0, 300);
    var screen = (WS.O && WS.O.screen) || NB.kind || '';
    var key = what + '|' + screen + '|' + msg, now = Date.now();
    if (errSent[key] && now - errSent[key] < 3600000) return false;
    if (++reportN > 5) return false;   // at most 5 automatic reports from one page load; the first always goes
    errSent[key] = now;
    var ctx = Object.assign({ auto: true, what: what, error: msg, stack: String((err && err.stack) || '').slice(0, 1500), app: NB.kind || '',
      box: boxTitle(), url: location.pathname + location.hash, ua: String(navigator.userAgent).slice(0, 160), at: new Date().toISOString(),
      ver: 'v' + (NB.CODE.live || '?'), live: NB.CODE.live, sw: NB.CODE.sw }, extra || {});
    /* the version first, so an old device shows at a glance in the report list (6 Dec: Aaron's reports were v26 for a day) */
    var r = { text: 'Automatic report: [' + NB.verText() + '] ' + what + ' went wrong' + (screen ? ' on ' + screen : '') + (ctx.box ? ' (' + ctx.box + ')' : '') + '. ' + msg, screen: screen, ctx: ctx };
    try { console.error('[save guard]', r.text, err); } catch (e) { }
    sendErr(r).catch(function () { errQ(function (l) { l.push(r); return l; }); });
    return true;
  };
  /* the rescue compare after an error: at most once every 5 seconds, and one more at the next quiet moment after a burst
     (review 6 Dec: a screen throwing in a loop ran a full compare on every error) */
  NB.RESCUE_MS = 5000;
  var rescueAt = 0, rescueT = null;
  function rescueSoon() {
    var wait = rescueAt + NB.RESCUE_MS - Date.now();
    if (wait <= 0) { clearTimeout(rescueT); rescueT = null; rescueAt = Date.now(); return NB.rescue(); }
    if (!rescueT) rescueT = setTimeout(rescueNow, wait);
    return -1;   // a compare is on its way within 5 seconds (and at once if the app is put away): the change is on its way
  }
  function rescueNow() {
    clearTimeout(rescueT); rescueT = null; rescueAt = Date.now();
    try { if (NB.me && WS.state) NB.rescue(); } catch (e) { }
  }
  NB.rescuePending = function () { return !!rescueT; };
  // an app put away or closed in the 5 seconds runs the waiting compare first (review 6 Dec)
  window.addEventListener('pagehide', function () { if (rescueT) rescueNow(); });
  document.addEventListener('visibilitychange', function () { if (document.hidden && rescueT) rescueNow(); });
  function guardHit(err) {
    if (err && err.__nbGuarded) return;
    var queued = !!(err && err.__nbQueued), part = !!(err && err.__nbPart);
    if (!queued && NB.me && WS.state) { try { var rn = rescueSoon(); queued = rn > 0 || rn < 0; } catch (e) { } }
    var b = lastBtn && Date.now() - lastBtn.at < 2000 ? lastBtn : null, label = b ? btnText(b.el) : '';
    /* "That didn't save" only when a save was started after the press and did not go through, or the press itself threw
       (9 Dec: a page error from elsewhere, a moment later, told the office a Pass QC that had saved did not) */
    var okBtn = !!(b && b.el.matches && b.el.matches('[data-ok], .btn:not(.alt)'));
    var saving = !!(b && ((saveTry > b.tries && saveN === b.saves) ||   // a save started and did not go through
      (b.live && (okBtn || /save|add|update|done|book|mend|send|next|confirm|create|apply|move|set|keep|record|sign|pay|remove|delete/i.test(label)))));   // or a Save press failed before saving
    if (b) {
      var saved = saveN > b.saves || queued;
      WS.toast(saved && part ? 'Your change is on its way to the office, but something else on this device is not. Jack has been told.' : saved ? 'Saved, but the screen did not refresh. Jack has been told.' : saving ? 'That didn\'t save. Jack has been told.' : 'That didn\'t work. Jack has been told.', saved ? '' : 'bad');
    }
    WS.reportError(b ? (saving ? 'Save' : 'Button') + ' "' + label + '"' : 'Page', err, { saved: !!(b && saveN > b.saves), queued: queued });
  }
  /* only our own code is ours to report (9 Dec, reports 136 and 138: Safari's own video controls threw "Can't find variable:
     EmptyRanges" inside the browser, with no frame from our scripts): an error counts when it was thrown in one of our
     files (this site's address in its file name or its stack). Anything else, and EmptyRanges always, goes to the console only. */
  NB.ourError = function (msg, file, err) {
    var o = location.origin, mine = function (s) { s = String(s || ''); return !!s && (o && o !== 'null' ? s.indexOf(o) >= 0 : /\.(js|html)\b/.test(s)); };
    if (/EmptyRanges/.test(String(msg || '') + ' ' + String(err && err.message || ''))) return false;
    return mine(file) || !!(err && mine(err.stack));
  };
  window.addEventListener('error', function (e) {
    // harmless browser noise has no error object: a ResizeObserver loop, or a cross-origin "Script error." (review 4 Dec)
    if (!e.error && /ResizeObserver|^Script error/.test(String(e.message || ''))) return;
    if (!NB.ourError(e.message, e.filename, e.error)) { try { console.warn('[save guard] not ours, not reported:', e.message, e.filename || '', e.error && e.error.stack || ''); } catch (x) { } return; }
    try { guardHit(e.error || e.message); } catch (x) { }
  });
  window.addEventListener('unhandledrejection', function (e) {
    var r = e.reason;   // only mistakes in the code: a dropped signal is handled where it happens
    if (!(r instanceof TypeError || r instanceof ReferenceError || r instanceof RangeError || r instanceof SyntaxError) || /fetch|network|load failed|abort/i.test(String(r && r.message))) return;
    if (!NB.ourError(r && r.message, '', r)) { try { console.warn('[save guard] not ours, not reported:', r && r.message, r && r.stack || ''); } catch (x) { } return; }
    try { guardHit(r); } catch (x) { }
  });
  setTimeout(function () { NB.flushErrors(); }, 15000);
})();
/* starting PINs live on the server only */
WS.setStartPin = function (rec) { if (rec) { delete rec.pin; delete rec.startPin; } };

/* A new version reaches every device by itself (2 Dec: phones left open all day never picked up the day's fixes, so the
   workshop asked again for things that were already live). Every few minutes, and whenever the app comes back to the
   front, it reads its own page again and compares the list of files with the list it is running. A different list seen
   twice, a minute apart, means a new version: a button says so, and the app reloads by itself the next time nobody is in
   the middle of anything (nothing being typed, no box open, nothing waiting to send, a fitter back on My jobs).
   It never reloads twice inside ten minutes, so a slow roll out cannot make it loop. Signed in stays signed in. */
(function () {
  var NB = window.NB; if (!NB) return;
  var RX = /[\w.-]+\.(?:js|css)\?v=\d+/g;
  function sig(html) {
    var u = {}; (String(html || '').match(RX) || []).forEach(function (x) { u[x] = 1; });
    var k = Object.keys(u).sort();
    return k.length >= 5 ? k.join('|') : '';
  }
  var U = NB.upd = { loaded: '', seen: '', seenAt: 0, ready: false, readyAt: 0, GAP: 60000, EVERY: 180000, IDLE: 45000, HOLD: 600000, LATE: 1800000, KEY: 'noble:updAt', act: Date.now(), sig: sig };
  /* on the iPad only a PIN half typed or a spoken card loses anything on an update; being inside a job or a sheet does not */
  function fitterRisky() { return !!(window.WS && (WS.fitterRisky ? WS.fitterRisky() : WS.fitterBusy && WS.fitterBusy())); }
  function load() { if (!U.loaded) U.loaded = sig(document.documentElement.outerHTML); return U.loaded; }
  /* a form on the screen that someone has started filling in (a reg typed on Book in, say) and touched in the last 15 minutes */
  function dirty() {
    if (Date.now() - (U.typed || 0) > 900000) return false;
    var els = document.querySelectorAll('#view input, #view textarea, #view select, #fview input, #fview textarea, #fview select');
    for (var i = 0; i < els.length; i++) {
      var e = els[i];
      if (e.disabled || e.type === 'hidden' || e.type === 'search') continue;
      if (e.tagName === 'SELECT') { for (var k = 0; k < e.options.length; k++) if (e.options[k].selected !== e.options[k].defaultSelected) return true; }
      else if (e.type === 'checkbox' || e.type === 'radio') { if (e.checked !== e.defaultChecked) return true; }
      else if (e.value !== e.defaultValue) return true;
    }
    return false;
  }
  function busy() {
    var a = document.activeElement;
    var typing = !!a && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName) && !a.disabled && !/^(checkbox|radio|button|submit)$/.test(a.type || '');
    return typing || dirty() || !!document.querySelector('.mask, .vmodal:not([hidden])') || !!(NB.outbox && NB.outbox.length) ||
      !!(window.WS && WS.O && WS.O.dragging) || !!(window.WS && WS.fitterBusy && WS.fitterBusy()) || !navigator.onLine;
  }
  U.busy = busy;
  U.dirty = dirty;
  /* Tapping the button in the middle of something would throw away whatever was half done (Jack, 3 Dec: "if a technician's
     on a job and he updates it, will it crash out of the job?"). So the button only shows when nothing would be lost: not
     inside a job on the fitter app, not with a form half filled in, a box open, something still waiting to send, a drag
     under way, or no signal. A cursor resting in an empty box does not hide it, so a screen left on one page can still be
     brought up to date. */
  function unsafe() {
    return dirty() || !!document.querySelector('.mask, .vmodal:not([hidden])') || !!(NB.outbox && NB.outbox.length) ||
      !!(window.WS && WS.O && WS.O.dragging) || fitterRisky() || !navigator.onLine;
  }
  U.unsafe = unsafe;
  /* inside a job on the fitter app the button stays hidden, so a plain line says a new version is waiting and how to get it
     (George, 3 Dec: a fix went live while a technician was inside the job that needed it) */
  /* the update waits for something on the screen (a box half typed, a box open, something still sending): say so plainly */
  function inJobOnly() { return unsafe() && navigator.onLine; }
  function hint() {
    var h = document.getElementById('nbUpdHint');
    if (!U.ready || !inJobOnly()) { if (h) h.style.display = 'none'; return; }
    if (!h) {
      h = document.createElement('div'); h.id = 'nbUpdHint'; h.setAttribute('role', 'status');
      h.textContent = 'Update ready. It shows here once you finish what you are typing.';
      h.style.cssText = 'position:fixed;left:50%;transform:translateX(-50%);top:calc(10px + env(safe-area-inset-top));z-index:9998;background:#0f766e;color:#fff;border-radius:999px;padding:8px 16px;font:600 13px/1.3 system-ui,-apple-system,sans-serif;box-shadow:0 6px 18px rgba(0,0,0,.2);pointer-events:none;max-width:calc(100vw - 24px);text-align:center';
      document.body.appendChild(h);
    }
    h.style.display = '';
  }
  U.hint = hint;
  U.showBar = function () {
    if (!U.ready) return;
    if (!document.getElementById('nbUpd')) bar();
    var el = document.getElementById('nbUpd');
    if (el) el.style.display = unsafe() ? 'none' : '';
    hint();
  };
  function held() { try { return Date.now() - (+localStorage.getItem(U.KEY) || 0) < U.HOLD; } catch (e) { return false; } }
  function go() {
    try { localStorage.setItem(U.KEY, String(Date.now())); } catch (e) { }
    if (window.WS && WS.fitterKeepPlace) WS.fitterKeepPlace();   // the iPad opens the same job or sheet again
    // the queue and the screens' copy are written first and compared once on opening, so nothing is lost (6 Dec)
    if (NB.keepAndReload && NB.me) NB.keepAndReload('update'); else location.reload();
  }
  U.reload = go;
  function bar() {
    if (document.getElementById('nbUpd')) return;
    var b = document.createElement('button');
    b.id = 'nbUpd'; b.type = 'button'; b.textContent = NB.kind === 'fitter' ? 'Update ready. Takes 5 seconds, your clock keeps running. Tap to update.' : 'New version ready. Tap to update.';
    b.style.cssText = 'position:fixed;left:50%;transform:translateX(-50%);top:calc(10px + env(safe-area-inset-top));z-index:9998;background:#0f766e;color:#fff;border:0;border-radius:999px;padding:11px 18px;font:700 14px/1.2 inherit;box-shadow:0 10px 30px rgba(0,0,0,.35);cursor:pointer;max-width:92vw;white-space:nowrap';
    b.onclick = function () {
      if (unsafe()) { U.showBar(); return; }   // something started since it was drawn: not now
      // asked for by hand: send anything waiting first, then reload
      var p = NB.outbox && NB.outbox.length && NB.flush ? Promise.resolve(NB.flush()).catch(function () { }) : Promise.resolve();
      if (window.WS && WS.fitterKeepPlace) WS.fitterKeepPlace();
      p.then(function () { setTimeout(U.reload, NB.outbox && NB.outbox.length ? 1500 : 0); });
    };
    document.body.appendChild(b);
    b.style.display = unsafe() ? 'none' : '';
    hint();
  }
  /* reload by itself only when nobody is in the middle of anything */
  /* By itself: when nobody is in the middle of anything. Coming back to the front, or once a version has waited 30 minutes,
     being inside a job or a sheet no longer holds it back (only typing, a box open, something unsent or no signal does). */
  U.tryApply = function (cameBack) {
    if (!U.ready || held()) return false;
    var late = U.readyAt && Date.now() - U.readyAt > U.LATE, a = document.activeElement;
    var typing = !!a && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName) && !a.disabled && !/^(checkbox|radio|button|submit)$/.test(a.type || '');
    if ((cameBack || late) ? (unsafe() || typing) : busy()) return false;
    if (!cameBack && Date.now() - U.act < U.IDLE) return false;
    if (window.WS && WS.fitterKeepPlace) WS.fitterKeepPlace();
    U.reload(); return true;
  };
  U.check = function () {
    if (U.ready || !navigator.onLine || !load()) return Promise.resolve(false);
    return fetch(location.pathname + '?upd=' + Date.now(), { cache: 'no-store', credentials: 'same-origin' })
      .then(function (r) { return r.ok ? r.text() : ''; })
      .then(function (t) {
        var s = sig(t);
        if (!s) return false;
        if (s === U.loaded) { U.seen = ''; return false; }
        if (U.seen !== s) { U.seen = s; U.seenAt = Date.now(); return false; }   // seen once: look again before believing it
        if (Date.now() - U.seenAt < U.GAP) return false;
        U.ready = true; U.readyAt = Date.now(); bar();
        return true;
      }).catch(function () { return false; });
  };
  ['pointerdown', 'keydown', 'input'].forEach(function (ev) { document.addEventListener(ev, function () { U.act = Date.now(); if (U.ready) { clearTimeout(U.barT); U.barT = setTimeout(U.showBar, 300); } }, true); });
  ['online', 'offline'].forEach(function (ev) { window.addEventListener(ev, function () { U.showBar(); }); });
  ['input', 'change'].forEach(function (ev) { document.addEventListener(ev, function () { U.typed = Date.now(); }, true); });
  document.addEventListener('visibilitychange', function () {
    if (document.visibilityState !== 'visible') return;
    if (U.ready) { U.showBar(); U.tryApply(true); return; }
    U.check(true);   // back to the front: look now, not on the next 3 minute round
  });
  window.addEventListener('online', function () { U.check(); });
  function tick() { if (U.ready) { U.showBar(); U.tryApply(false); } else U.check(); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', load); else load();
  U.timer = setInterval(tick, 20000);   // cheap: it only fetches every EVERY, the rest is the idle check
  var lastFetch = 0, check0 = U.check;
  U.check = function (force) {
    if (!force && Date.now() - lastFetch < (U.seen ? U.GAP : U.EVERY)) return Promise.resolve(false);
    lastFetch = Date.now();
    return check0();
  };

  /* ------------------------------------------------ A device can never sit on an old version for long (6 Dec, Aaron Hunt's
     iPad ran live.js v26 for a day after v27 went up, so every save failed and nobody could see it).
     1. A minimum version Jack can raise on the server (records app_version/_ { min_live }), read on opening, every time the
        live feed joins, every 3 minutes, and as it changes. A device below it updates at the first safe moment: being inside
        a job or something still waiting to send no longer holds it back, because the queue and the screens' copy are kept
        and compared again on opening (keepAndReload). It never goes mid PIN, mid voice card, mid video, mid photo, while a
        box is being typed in, or with no signal.
     2. If it has not updated after 30 minutes of the screen being on, a full screen "Update needed" covers the app and
        cannot be closed: one tap updates, nothing is lost. It still waits for a PIN, a voice card or a video to finish.
     3. Without a minimum: a new version that has waited two hours goes at the first safe moment in the same way.
     It only forces when the site itself has the newer live.js (so a minimum set before the push can never make a loop), and
     never twice inside ten minutes. */
  U.MUST = 30 * 60000; U.STALE = 2 * 3600000; U.CALM = 10000; U.REACH = 2 * 60000; U.min = 0; U.minAt = 0; U.mustVis = 0; U.siteLive = 0; U.siteAt = 0; U.lastTick = Date.now();
  function liveOf(html) { var m = /live\.js\?v=(\d+)/.exec(String(html || '')); return m ? +m[1] : 0; }
  U.liveOf = liveOf;
  function minNow() { var a = window.WS && WS.state && WS.state.app_version; return Math.max(+(a && a.min_live) || 0, U.min || 0); }
  U.minNow = minNow;
  /* signal AND the database answered in the last 2 minutes (the catch-up every 30 seconds, the live feed, the minimum read).
     navigator.onLine says true on Wi-Fi with no internet behind it, so it is never enough on its own (review 6 Dec) */
  function reachable() {
    if (!navigator.onLine || NB.online === false) return false;
    var t = Math.max(+NB.lastSync || 0, +NB.reachedAt || 0);
    if ((+NB.netFailAt || 0) > t) return false;   // the latest request failed: not until the database answers again
    return !!t && Date.now() - t < U.REACH;
  }
  U.reachable = reachable;
  /* below the minimum, and the site has something at or above it to update to */
  U.below = function () { var m = minNow(); return !!m && NB.CODE && NB.CODE.live > 0 && NB.CODE.live < m; };
  U.can = function () { return U.below() && U.siteLive >= minNow(); };
  U.minCheck = function (force) {
    if (!force && Date.now() - U.minAt < U.EVERY) return Promise.resolve(minNow());
    U.minAt = Date.now();
    return (NB.readMin ? NB.readMin() : Promise.resolve(null)).then(function (d) {
      if (d) U.min = +d.min_live || 0;   // {} (no row, or deleted) is no minimum; null (not read) keeps the last
      if (!U.below() || Date.now() - U.siteAt < U.GAP) return minNow();
      return U.site().then(function () { return minNow(); });
    }).then(function (m) { U.mustTick(); return m; });
  };
  /* what live.js the site serves now (the same page fetch the Update button uses) */
  U.site = function () {
    U.siteAt = Date.now();
    return fetch(location.pathname + '?upd=' + Date.now(), { cache: 'no-store', credentials: 'same-origin' })
      .then(function (r) { return r.ok ? r.text() : ''; })
      .then(function (t) { var v = sig(t) ? liveOf(t) : 0; if (v) U.siteLive = v; return U.siteLive; })
      .catch(function () { return U.siteLive; });
  };
  /* a video being recorded, or the camera open for one */
  var recN = 0;
  try {
    if (window.MediaRecorder && MediaRecorder.prototype && MediaRecorder.prototype.start) {
      var st0 = MediaRecorder.prototype.start;
      MediaRecorder.prototype.start = function () {
        var r = st0.apply(this, arguments), me = this, done = false;
        recN++;
        var end = function () { if (done) return; done = true; recN = Math.max(0, recN - 1); };
        try { me.addEventListener('stop', end); me.addEventListener('error', end); } catch (e) { }
        return r;
      };
    }
  } catch (e) { }
  function recording() {
    if (recN > 0) return true;
    if (window.WS && WS.recBusy && WS.recBusy()) return true;
    var v = document.querySelectorAll('video');
    for (var i = 0; i < v.length; i++) if (v[i].srcObject && v[i].srcObject.active) return true;
    return false;
  }
  U.recording = recording;
  /* the camera or photo library open for a photo: the page is away until it comes back with the picture */
  document.addEventListener('click', function (e) { var t = e.target; if (t && t.tagName === 'INPUT' && t.type === 'file') U.picking = Date.now(); }, true);
  document.addEventListener('change', function (e) { var t = e.target; if (t && t.tagName === 'INPUT' && t.type === 'file') U.picking = 0; }, true);
  function picking() { return !!U.picking && Date.now() - U.picking < 180000; }
  function typingNow() {
    var a = document.activeElement;
    return !!a && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName) && !a.disabled && !/^(checkbox|radio|button|submit|file)$/.test(a.type || '');
  }
  /* never: mid PIN, mid voice card, a video, a photo being taken */
  function never() { return fitterRisky() || recording() || picking(); }
  U.never = never;
  /* the first safe moment: none of the above, nothing being typed, no box open, not dragging, signal, and 10 seconds untouched */
  U.mustBlocked = function () {
    return never() || typingNow() || dirty() || !!document.querySelector('.mask, .vmodal:not([hidden])') ||
      !!(window.WS && WS.O && WS.O.dragging) || !reachable() || Date.now() - U.act < U.CALM;
  };
  function boxOpen() { return !!document.querySelector('.mask, .vmodal:not([hidden])') || dirty(); }
  U.boxOpen = boxOpen;
  function mustScreen(show) {
    var m = document.getElementById('nbMust');
    if (!show) { if (m) m.remove(); return; }
    /* never with no signal or no answer from the database (review 6 Dec: it showed with the button greyed out and nothing
       the person could do); it goes the moment the signal does, and comes back when the signal is back */
    if (!reachable()) { if (m) m.remove(); return; }
    var where = NB.kind === 'fitter' ? 'This iPad' : 'This computer';
    var risky = boxOpen();
    var html = '<div style="max-width:420px;width:100%;background:#fff;color:#0f172a;border-radius:18px;padding:26px 22px;box-shadow:0 20px 60px rgba(0,0,0,.4);text-align:center">' +
      '<div style="font:800 22px/1.25 system-ui,-apple-system,sans-serif;margin-bottom:8px">Update needed</div>' +
      '<div style="font:500 15px/1.45 system-ui,-apple-system,sans-serif;color:#334155;margin-bottom:18px">' + where + ' is on an old version (v' + (NB.CODE.live || '?') + '). ' +
      (risky ? 'It takes 5 seconds. Everything you have saved is kept and your clock keeps running. Anything typed in the box that is open now is lost.'
        : 'It takes 5 seconds. Nothing you have done is lost and your clock keeps running.') + '</div>' +
      '<button type="button" id="nbMustGo" style="display:block;width:100%;min-height:54px;border:0;border-radius:14px;background:#0f766e;color:#fff;font:800 17px/1.2 system-ui,-apple-system,sans-serif;cursor:pointer">Tap to update</button></div>';
    if (!m) {
      m = document.createElement('div'); m.id = 'nbMust'; m.setAttribute('role', 'alertdialog'); m.setAttribute('aria-modal', 'true'); m.setAttribute('aria-label', 'Update needed');
      m.style.cssText = 'position:fixed;top:0;left:0;right:0;bottom:0;z-index:10000;background:rgba(15,23,42,.88);display:flex;align-items:center;justify-content:center;padding:20px;' +
        'padding-top:calc(20px + env(safe-area-inset-top));padding-bottom:calc(20px + env(safe-area-inset-bottom))';
      // it cannot be closed: taps around the card, Escape and the back gesture do nothing
      m.addEventListener('click', function (e) {
        e.stopPropagation();
        if (!e.target || e.target.id !== 'nbMustGo') return;
        if (!reachable()) { mustScreen(false); return; }
        // the same check as the red bar (review 6 Dec): a box open or a form part filled in is said out loud first
        if (boxOpen() && !window.confirm('Anything typed in the box that is open now is lost. Everything you have saved is kept. Update now?')) return;
        try { localStorage.setItem(U.KEY, String(Date.now())); } catch (x) { }
        if (NB.keepAndReload && NB.me) NB.keepAndReload('must'); else location.reload();
      });
      document.addEventListener('keydown', function (e) { if (document.getElementById('nbMust') && e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); } }, true);
      document.body.appendChild(m);
    }
    if (!m.firstChild || m.getAttribute('data-risky') !== String(risky)) { m.innerHTML = html; m.setAttribute('data-risky', String(risky)); }
  }
  U.mustScreen = mustScreen;
  U.mustTick = function () {
    var now = Date.now(), dt = Math.max(0, Math.min(now - U.lastTick, 30000));   // a locked iPad's frozen timers never count
    U.lastTick = now;
    if (!U.below()) { mustScreen(false); return false; }
    if (!reachable()) { mustScreen(false); return false; }   // no signal, or the database not answering: never the full screen
    // only time on screen with the database answering counts (review 6 Dec: it could pop up the moment signal came back)
    if (document.visibilityState === 'visible') U.mustVis += dt;
    if (!U.can()) { if (Date.now() - U.siteAt > U.GAP) U.site(); return false; }
    // past 30 minutes on screen: the full screen, unless a PIN, a voice card, a video or a photo is under way, or someone is typing
    if (U.mustVis >= U.MUST) { if (!never() && !(typingNow() && Date.now() - U.act < 60000)) mustScreen(true); }
    if (held() || U.mustBlocked()) return false;
    if (NB.reloading) return true;
    U.reload(); return true;
  };
  /* without a minimum: a version waiting two hours goes at the first safe moment too */
  U.staleTick = function () {
    if (!U.ready || !U.readyAt || Date.now() - U.readyAt < U.STALE || held() || U.mustBlocked()) return false;
    U.reload(); return true;
  };
  setInterval(function () { U.minCheck(false); if (!U.mustTick()) U.staleTick(); }, 20000);
  window.addEventListener('offline', function () { mustScreen(false); });
  document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'visible') { U.lastTick = Date.now(); U.minCheck(true); } });
})();
