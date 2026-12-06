/* Three sites edition (6 Dec): the sample data for one workshop business with three sites.
   Loaded straight after data.js on every page, so the office, the technician app and the portal all build the same
   sample. It takes the seed data.js makes (the first four technicians and their day are the first site) and adds:
   the site names, twenty more technicians (eight a site), a bay list for each site, the body shop job types, customers
   and vehicles for the two other sites, today's jobs for everyone, and each technician's day (in, lunch, waiting on
   parts, on site with no job). Everything is made up. Times are worked back from the clock, the same way data.js does,
   so the picture reads the same whenever it is opened. */
(function () {
  WS.SITES = ['Hull', 'Dumfries', 'Newcastle'];
  /* the technician shown on the phone in the video: Josh at Hull, between jobs (his MOT prep done a few minutes ago), a
     repair to start that needs a marker lamp from the shelf and a brake chamber that is out of stock, then a PMI */
  WS.DEMO_TECH = 'f8';
  WS.LOGO_MASK = true;   // their blue logo as one light colour on the dark start-up

  WS.JOB_TASKS['Accident repair'] = ['Photograph and assess the damage', 'Strip the damaged panels', 'Straighten and repair', 'Fit new panels and parts', 'Road test and hand back'];
  WS.JOB_TASKS['Trailer repair'] = ['Confirm the reported fault', 'Strip and inspect', 'Carry out the repair', 'Brake and light check', 'Clean down and hand back'];
  WS.JOB_TASKS['Body and paint'] = ['Mask and prepare', 'Prime', 'Top coat', 'Bake and remove masking', 'Polish and inspect'];

  /* the site a technician works at, and the site a job belongs to: its technician's site, or the site it was booked
     into while nobody has it yet (the first site when it has none) */
  WS.siteOfFitter = function (f) { return (f && f.site) || WS.SITES[0]; };
  WS.jobSite = function (j) {
    var f = j && j.fitterId && WS.fitter ? WS.fitter(j.fitterId) : null;
    return f ? WS.siteOfFitter(f) : ((j && j.site) || WS.SITES[0]);
  };

  var TEAM = [
    /* Hull: f1 to f4 come from data.js */
    ['f5', 'Craig Hodgson', 'Hull', 'Body repair technician', ['Accident repair', 'Body and paint', 'Trailer repair']],
    ['f6', 'Tom Bayliss', 'Hull', 'Paint sprayer', ['Body and paint', 'Accident repair']],
    ['f7', 'Ryan Speight', 'Hull', 'Trailer technician', ['Trailer repair', 'MOT prep', 'PMI', 'Tyres']],
    ['f8', 'Josh Kemp', 'Hull', 'HGV technician', ['PMI', 'MOT prep', 'Repair', 'Service']],
    ['f9', 'Callum Reid', 'Dumfries', 'Workshop foreman', ['PMI', 'MOT prep', 'Repair', 'Service', 'Trailer repair']],
    ['f10', 'Ewan McAllister', 'Dumfries', 'Body repair technician', ['Accident repair', 'Body and paint']],
    ['f11', 'Jamie Kerr', 'Dumfries', 'HGV technician', ['PMI', 'Repair', 'Service', 'Tyres']],
    ['f12', 'Stuart Laidlaw', 'Dumfries', 'Trailer technician', ['Trailer repair', 'MOT prep', 'PMI']],
    ['f13', 'Fraser Beattie', 'Dumfries', 'Paint sprayer', ['Body and paint', 'Accident repair']],
    ['f14', 'Kyle Johnstone', 'Dumfries', 'HGV technician', ['PMI', 'Service', 'Defect', 'Repair']],
    ['f15', 'Gordon Maxwell', 'Dumfries', 'Body repair technician', ['Accident repair', 'Trailer repair']],
    ['f16', 'Liam Carruthers', 'Dumfries', 'Apprentice technician', ['Service', 'Tyres', 'Defect']],
    ['f17', 'Paul Robson', 'Newcastle', 'Workshop foreman', ['PMI', 'MOT prep', 'Repair', 'Service', 'Trailer repair']],
    ['f18', 'Gary Charlton', 'Newcastle', 'Body repair technician', ['Accident repair', 'Body and paint']],
    ['f19', 'Darren Milburn', 'Newcastle', 'HGV technician', ['PMI', 'Repair', 'Service', 'Tyres']],
    ['f20', 'Neil Nesbitt', 'Newcastle', 'Trailer technician', ['Trailer repair', 'MOT prep', 'PMI']],
    ['f21', 'Shaun Tait', 'Newcastle', 'Paint sprayer', ['Body and paint', 'Accident repair']],
    ['f22', 'Michael Dodds', 'Newcastle', 'HGV technician', ['PMI', 'Service', 'Repair', 'MOT prep']],
    ['f23', 'Anthony Hall', 'Newcastle', 'Body repair technician', ['Accident repair', 'Trailer repair']],
    ['f24', 'Ben Storey', 'Newcastle', 'Apprentice technician', ['Service', 'Tyres', 'Defect']]
  ];
  var RATE = {
    'Workshop foreman': [26, 'day', 180], 'Body repair technician': [24, 'hour', 21.5], 'Paint sprayer': [24, 'hour', 21],
    'Trailer technician': [23, 'hour', 20], 'HGV technician': [23, 'hour', 20.5], 'Apprentice technician': [14, 'hour', 16]
  };

  var BAYS = {
    Hull: ['Body shop 1', 'Body shop 2', 'Paint booth', 'Trailer bay'],
    Dumfries: ['Dumfries bay 1', 'Dumfries bay 2', 'Dumfries bay 3', 'Dumfries body shop 1', 'Dumfries body shop 2', 'Dumfries paint booth', 'Dumfries trailer bay'],
    Newcastle: ['Newcastle bay 1', 'Newcastle bay 2', 'Newcastle bay 3', 'Newcastle body shop 1', 'Newcastle body shop 2', 'Newcastle paint booth', 'Newcastle trailer bay']
  };

  /* customers of the two other sites: made up, like everything else here */
  var CUSTOMERS = [
    ['o30', 'Nithsdale Haulage', 'Alan Bell', 'Haulage', 'Dumfries'],
    ['o31', 'Solway Livestock Transport', 'Morag Irving', 'Livestock haulage', 'Dumfries'],
    ['o32', 'Galloway Timber Haulage', 'Rab Paterson', 'Timber haulage', 'Dumfries'],
    ['o33', 'Annandale Distribution', 'Lynn Graham', 'Distribution', 'Dumfries'],
    ['o34', 'Lochside Dairies', 'Iain Wallace', 'Chilled distribution', 'Dumfries'],
    ['o35', 'Tyne Valley Freight', 'Keith Armstrong', 'Haulage', 'Newcastle'],
    ['o36', 'Wearside Distribution', 'Donna Ridley', 'Distribution', 'Newcastle'],
    ['o37', 'Quayside Logistics', 'Steve Purvis', 'Haulage', 'Newcastle'],
    ['o38', 'Northumbria Bulk Haulage', 'Karen Elliott', 'Bulk haulage', 'Newcastle'],
    ['o39', 'Derwent Chilled Transport', 'Mark Foster', 'Chilled distribution', 'Newcastle']
  ];
  var KINDS = [
    ['Tractor unit 44t', [['DAF', 'XF 480 FTG'], ['Scania', 'R 450 Highline'], ['Volvo', 'FH 500'], ['Mercedes', 'Actros 2545']], 8],
    ['Curtainsider trailer', [['SDC', 'Tri axle'], ['Montracon', 'Tri axle']], 10],
    ['Rigid box 18t', [['DAF', 'LF 290'], ['Mercedes', 'Atego 1824']], 10],
    ['Box trailer', [['Cartwright', 'Tri axle'], ['Don-Bur', 'Tri axle']], 10],
    ['Tractor unit 44t', [['Volvo', 'FH 460'], ['MAN', 'TGX 26.470'], ['DAF', 'XG 480']], 8],
    ['Fridge trailer', [['Gray and Adams', 'Tri axle'], ['Schmitz', 'SKO 24']], 10]
  ];
  var AREAS = { Dumfries: ['SF', 'SG', 'SH', 'SJ', 'SK', 'SL', 'SA', 'SD'], Newcastle: ['NK', 'NL', 'NJ', 'NG', 'NA', 'NU', 'ND', 'NH'] };

  var seed0 = WS.seed;
  WS.seed = function () {
    var s = seed0.apply(this, arguments);
    var S = s.settings, T = WS.day(0);
    var r = WS.rng(20261206);
    var pick = function (a) { return a[Math.floor(r() * a.length)]; };
    var int = function (lo, hi) { return lo + Math.floor(r() * (hi - lo + 1)); };

    /* the clock, the same way data.js works today's times back from now */
    function floorMs() {
      var now = new Date(), floor = new Date(); floor.setHours(7, 30, 0, 0);
      if (floor > now) floor = new Date(now.getTime() - 10 * 3600000);
      return floor.getTime();
    }
    function ago(mins) {
      var now = Date.now(), d = now - mins * 60000, fl = floorMs();
      if (d < fl) d = fl;
      if (d > now) d = now;
      return WS.stampOf(new Date(d));
    }
    function inAt(k) { return WS.stampOf(new Date(Math.min(Date.now(), floorMs() - k * 60000))); }   // through the gate a few minutes before the shift

    /* ---------- the business ---------- */
    S.name = 'Martin Williams (Hull) Ltd';
    S.initials = 'MW';
    S.brand = '#2E4B9A';
    S.logoName = S.name;
    /* their own logo from their website (Jack approved, 6 Dec): the wide one, and the MW mark for small places */
    S.logo = 'brand/mw-logo.png';
    S.logoStack = 'brand/mw-mark.png';
    S.address = 'Hull, East Yorkshire';
    if (S.notify) S.notify.fromName = 'Martin Williams';
    S.sites = WS.SITES.slice();
    S.standardTimes['Accident repair'] = 6;
    S.standardTimes['Trailer repair'] = 2;
    S.standardTimes['Body and paint'] = 3;

    /* ---------- the team ---------- */
    S.fitters.forEach(function (f) { f.site = 'Hull'; });
    TEAM.forEach(function (t, i) {
      var rate = RATE[t[3]];
      S.fitters.push({ id: t[0], name: t[1], pin: String(5105 + i * 101), site: t[2], role: t[3], costRate: rate[0], payType: rate[1], payRate: rate[2], dayHours: 8, skills: t[4] });
    });
    S.baySite = {};
    S.bays.forEach(function (b) { S.baySite[b] = 'Hull'; });
    WS.SITES.forEach(function (site) { BAYS[site].forEach(function (b) { S.bays.push(b); S.baySite[b] = site; }); });
    function fit(id) { return S.fitters.filter(function (f) { return f.id === id; })[0]; }

    /* ---------- customers and vehicles of the two other sites ---------- */
    var used = {};
    s.vehicles.forEach(function (v) { used[v.reg] = 1; });
    var letters = 'ABCDEFGHJKLMNOPRSTUVWXY', vn = s.vehicles.length, fleet = { Dumfries: [], Newcastle: [] };
    function reg(site, yr) {
      for (var i = 0; i < 60; i++) {
        var x = pick(AREAS[site]) + String(yr) + ' ' + letters[int(0, 22)] + letters[int(0, 22)] + letters[int(0, 22)];
        if (!used[x]) { used[x] = 1; return x; }
      }
      return AREAS[site][0] + String(yr) + ' AAA';
    }
    CUSTOMERS.forEach(function (c, ci) {
      s.operators.push({ id: c[0], name: c[1], contact: c[2], phone: '01632 960' + String(200 + ci), email: c[2].split(' ')[0].toLowerCase() + '@' + c[1].toLowerCase().replace(/[^a-z]/g, '') + '.example.co.uk',
        trade: c[3], portalPin: String(7100 + ci), terms: 30, labourRate: 78, discount: 0, markup: 25, creditLimit: 6000, site: c[4] });
      for (var k = 0; k < 4; k++) {
        var kind = KINDS[(ci + k * 2) % KINDS.length], mk = pick(kind[1]), yr = int(18, 24), trailer = /trailer/i.test(kind[0]);
        var since = int(2, kind[2] * 7 - 3);
        vn++;
        var v = {
          id: 'v' + vn, reg: trailer ? 'C' + int(100000, 999999) : reg(c[4], yr), vin: 'WS' + String(int(100000, 999999)) + 'X' + String(int(10000, 99999)),
          make: mk[0], model: mk[1], year: 2000 + yr, type: kind[0], operatorId: c[0], odometer: trailer ? 0 : int(80, 720) * 1000,
          pmiWeeks: kind[2], lastPmi: WS.day(-since), nextPmi: WS.day(-since + kind[2] * 7),
          annualTest: WS.day(int(16, 330)), brakeTest: WS.day(int(10, 170)), tacho: trailer ? '' : WS.day(int(40, 700)), loler: '', vor: false, notes: '',
          docs: [{ name: 'V5C registration document', at: WS.day(-int(200, 900)) }, { name: 'Plating certificate', at: WS.day(-int(100, 700)) }, { name: 'Insurance schedule', at: WS.day(-int(10, 300)) }]
        };
        s.vehicles.push(v);
        fleet[c[4]].push(v);
      }
    });

    /* ---------- today's jobs ---------- */
    var jn = 0;
    s.jobs.forEach(function (j) { var n = +String(j.id).replace(/\D/g, ''); if (n > jn) jn = n; });
    function job(o) {
      jn++;
      var v = o.vehicle, f = o.fitterId ? fit(o.fitterId) : null;
      var j = {
        id: 'j' + jn, no: 'JC' + jn, vehicleId: v ? v.id : '', operatorId: v ? v.operatorId : '',
        type: o.type, date: T, bay: o.bay || '', fitterId: o.fitterId || '', site: f ? f.site : (o.site || WS.SITES[0]),
        estHours: o.est != null ? o.est : (S.standardTimes[o.type] || 1.5), order: o.order != null ? o.order : 99,
        priority: o.priority || 'normal', source: o.source || 'Office', status: o.status,
        tasks: (WS.JOB_TASKS[o.type] || []).map(function (t, i) { return { id: 't' + i, text: t, done: o.status === 'done' }; }),
        notes: o.notes || '', parts: o.parts || [], clockOns: o.clockOns || [], photos: [], inspection: null, defects: [],
        qc: o.qc || null, invoiceId: '', createdAt: WS.at(T, 7, 30), audit: [{ at: WS.at(T, 7, 30), who: 'Office', what: 'Job card created' }]
      };
      s.jobs.push(j);
      return j;
    }
    /* one technician's day in a line each: [type, vehicle, hours allowed, what is happening, minutes]
       'run' = on it now, clocked on that many minutes ago. 'done' = finished, [started, took] minutes. 'next' = booked. */
    function day(fid, bay, list) {
      var f = fit(fid);
      list.forEach(function (x, i) {
        var o = { vehicle: x[1], type: x[0], est: x[2], fitterId: fid, bay: bay, order: i, status: 'booked', notes: x[5] || '' };
        if (x[3] === 'run') {
          o.status = 'in_progress';
          o.clockOns = [{ fitterId: fid, start: ago(x[4]), end: '' }];
        } else if (x[3] === 'done') {
          o.status = 'done';
          o.clockOns = [{ fitterId: fid, start: ago(x[4][0]), end: ago(Math.max(0, x[4][0] - x[4][1])) }];
          o.qc = { by: 'Office', at: ago(Math.max(0, x[4][0] - x[4][1] - 10)), note: 'Checked.' };
        } else if (x[3] === 'parts') {
          o.status = 'waiting_parts';
        }
        var j = job(o);
        if (o.clockOns) j.audit.push({ at: o.clockOns[0].start, who: f.name, what: 'Clocked on' });
        if (o.status === 'done') j.audit.push({ at: o.clockOns[0].end, who: f.name, what: 'Job marked done, sent to QC' });
      });
    }
    var H = s.vehicles, D = fleet.Dumfries, N = fleet.Newcastle;

    /* Hull, the four more technicians (the first four have their day from data.js) */
    day('f5', 'Body shop 1', [['Accident repair', H[1], 6, 'run', 170, 'Nearside cab corner and step, insurance job.'], ['Accident repair', H[2], 2, 'next']]);
    day('f6', 'Paint booth', [['Body and paint', H[4], 3, 'run', 95], ['Body and paint', H[5], 2.5, 'next']]);
    day('f7', 'Trailer bay', [['Trailer repair', H[28], 1.5, 'done', [175, 80]], ['Trailer repair', H[23], 2, 'run', 60, 'Rear door frame bent, lights out on the offside.'], ['MOT prep', H[22], 2, 'next']]);
    day('f8', 'Body shop 2', [['MOT prep', H[12], 2, 'done', [118, 106]], ['Repair', H[7], 2, 'next', 'Offside marker lamps out and an air leak at a rear brake chamber. Driver waiting in the canteen.'], ['PMI', H[15], 1.5, 'next']]);
    /* what Josh's repair is in for, as the office booked it: shows as "In for" on his phone */
    s.jobs.filter(function (j) { return j.fitterId === 'f8' && j.type === 'Repair' && j.date === T; }).forEach(function (j) {
      j.tasks = [
        { id: 'dA', text: 'Offside marker lamps out (30m)', desc: 'Offside marker lamps out', hours: 0.5, bd: true, done: false },
        { id: 'dB', text: 'Air leak at the offside rear brake chamber (1h 30m)', desc: 'Air leak at the offside rear brake chamber', hours: 1.5, bd: true, done: false }
      ].concat(j.tasks);
    });

    /* Dumfries */
    day('f9', 'Dumfries bay 1', [['PMI', D[0], 1.5, 'done', [140, 85]], ['PMI', D[4], 1.5, 'run', 35], ['MOT prep', D[8], 2, 'next']]);
    day('f10', 'Dumfries body shop 1', [['Accident repair', D[1], 8, 'run', 180, 'Curtain side rail and three pillars after a side swipe.']]);
    day('f11', 'Dumfries bay 2', [['Repair', D[12], 3.5, 'run', 182, 'Clutch actuator and air leak at the gearbox.'], ['Service', D[16], 2, 'next']]);
    day('f12', 'Dumfries trailer bay', [['Trailer repair', D[5], 2, 'run', 150, 'Landing leg seized and bent cross member.'], ['Trailer repair', D[9], 2, 'next'], ['PMI', D[13], 1.5, 'next']]);
    day('f13', 'Dumfries paint booth', [['Body and paint', D[2], 4, 'run', 120], ['Body and paint', D[6], 2, 'next']]);
    day('f14', 'Dumfries bay 3', [['Service', D[10], 2, 'done', [185, 115]], ['Defect', D[14], 1, 'next'], ['PMI', D[18], 1.5, 'next']]);
    day('f15', 'Dumfries body shop 2', [['Accident repair', D[17], 5, 'run', 160, 'Rear underrun bar and light clusters.'], ['Accident repair', D[3], 1.5, 'next']]);
    day('f16', 'Dumfries bay 3', [['Service', D[7], 2, 'run', 35], ['Tyres', D[11], 0.75, 'next']]);

    /* Newcastle */
    day('f17', 'Newcastle bay 1', [['PMI', N[0], 1.5, 'done', [160, 80]], ['MOT prep', N[4], 2, 'run', 55], ['PMI', N[8], 1.5, 'next']]);
    day('f18', 'Newcastle body shop 1', [['Accident repair', N[1], 6, 'run', 175, 'Front panel, bumper and nearside headlamp after a yard knock.'], ['Accident repair', N[5], 2, 'next']]);
    day('f19', 'Newcastle bay 2', [['Service', N[12], 2, 'done', [165, 110]], ['PMI', N[16], 1.5, 'run', 30], ['Repair', N[2], 2, 'next']]);
    day('f20', 'Newcastle trailer bay', [['Trailer repair', N[9], 4, 'run', 140, 'Floor section and two cross members.'], ['Trailer repair', N[13], 1.5, 'next']]);
    day('f21', 'Newcastle paint booth', [['Body and paint', N[6], 3, 'run', 100], ['Body and paint', N[10], 2.5, 'next']]);
    day('f23', 'Newcastle body shop 2', [['Accident repair', N[17], 4, 'run', 90, 'Offside side guards and rear wing.'], ['Trailer repair', N[3], 2, 'next']]);
    day('f24', 'Newcastle bay 3', [['Service', N[14], 2, 'run', 35], ['Tyres', N[18], 0.75, 'next']]);

    /* phoned in this morning and not on anyone's day yet, one at each of the other sites */
    job({ vehicle: D[15], type: 'Trailer repair', site: 'Dumfries', status: 'booked', est: 2, notes: 'Curtain torn and two buckles missing. Driver is bringing it in after lunch.' });
    job({ vehicle: N[7], type: 'Accident repair', site: 'Newcastle', status: 'booked', est: 3, priority: 'high', notes: 'Low bridge strike on the roof corner. Insurer wants photographs and an estimate today.' });

    /* ---------- everyone's day: in at the gate, and where they are when not on a job ---------- */
    var OUT = { f22: 1 };                       // on holiday today
    S.fitters.forEach(function (f, i) {
      if (OUT[f.id]) {
        f.timeOff = [{ id: 'to_' + f.id, from: T, to: T, kind: 'Holiday', hours: 0, by: 'Office', at: WS.at(WS.day(-14), 10, 0) }];
        return;
      }
      var on = inAt(4 + (i * 7) % 17), e = { date: T, on: on, off: '', st: [] };
      if (f.id === 'f3') e.st.push({ k: 'maint', start: ago(60), end: ago(25), note: '' });   // on site with no job since then
      if (f.id === 'f4') e.st.push({ k: 'parts', start: ago(125), end: '', note: '' });
      if (f.id === 'f14') e.st.push({ k: 'lunch', start: ago(14), end: '', note: '' });
      f.dayLog = [e];
      if (!s.dayClocks.some(function (c) { return c.fitterId === f.id && c.date === T; })) s.dayClocks.push({ fitterId: f.id, date: T, start: on, end: '' });
    });

    return s;
  };
})();
