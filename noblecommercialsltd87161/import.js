/* Settings > Import from a spreadsheet. The workshop's side of the shared import (apx-import.js):
   what can come in (people, drivers, vehicles, customers, parts), how each row is checked against
   what is already here, and how it is saved. Same three steps as every ApexLine system. */
(function () {
  var $ = WS.$, esc = WS.esc, O = WS.O, S = O.SCREENS, W = O.WIRE;
  if (!window.APXI) return;

  /* make-a-copy links to a Google Sheets version of each template. Empty means the button is hidden.
     Fill these in only once Jack has made the sheets and agreed to share them. */
  var GOOGLE_TEMPLATES = { people: '', drivers: '', vehicles: '', customers: '', parts: '' };

  function st() { return WS.state; }
  function liveUsers() { return (st().users || []).filter(function (u) { return u.status !== 'removed'; }); }
  function ukDate(n) { var x = WS.parse(WS.day(n)); return String(x.getDate()).padStart(2, '0') + '/' + String(x.getMonth() + 1).padStart(2, '0') + '/' + x.getFullYear(); }
  function opByName(name) { var n = String(name || '').trim().toLowerCase(); return st().operators.filter(function (o) { return o.name.toLowerCase() === n; })[0]; }
  function newOperator(name, v) {
    v = v || {};
    var s = st();
    var o = { id: WS.newId('o'), name: name, contact: v.contact || '', phone: v.phone || '', email: v.email || '', trade: '',
      portalPin: String(7000 + s.operators.length + 1), terms: +v.terms || 30, labourRate: +v.labourRate || s.settings.labourRate || 75,
      discount: 0, markup: s.settings.markup || 20, creditLimit: '' };   // no credit limit until the office sets one
    s.operators.push(o);
    return o;
  }
  function num(x) { return +String(x == null ? '' : x).replace(/[^\d.\-]/g, '') || 0; }

  var KINDS = {
    /* ---------------- people: everyone at the workshop who signs in ---------------- */
    people: {
      label: 'People', one: 'person', many: 'people', file: 'people', people: true,
      what: 'One row for each person who needs to sign in: the office, accounts and every fitter.',
      fields: [
        { key: 'first', label: 'First name', req: true, eg: 'Sam', syn: ['first', 'forename', 'given name', 'christian name', 'name', 'full name', 'employee', 'employee name', 'staff name'] },
        { key: 'last', label: 'Surname', req: true, eg: 'Carter', syn: ['last name', 'lastname', 'family name', 'second name', 'surname'] },
        { key: 'position', label: 'Position', req: true, eg: 'Fitter', hint: 'Director, Office, Accounts or Fitter', syn: ['role', 'job', 'job title', 'title', 'job role', 'department'] },
        { key: 'username', label: 'Username', eg: '', hint: 'Leave blank and one is made for them', syn: ['user', 'user name', 'login', 'log in', 'sign in'] },
        { key: 'pin', label: 'Starting PIN', eg: '', hint: '4 numbers, or leave blank', syn: ['pin', 'pin number', 'pin code', 'passcode', 'code', 'start pin'] },
        { key: 'mobile', label: 'Mobile', eg: '07700 900123', syn: ['phone', 'mobile number', 'tel', 'telephone', 'contact number', 'mob'] },
        { key: 'language', label: 'Language', eg: 'English', hint: 'The language they would rather read', syn: ['lang', 'first language', 'speaks', 'preferred language'] }
      ],
      positions: [
        { name: 'Director', syn: ['owner', 'managing director', 'md', 'partner', 'proprietor'] },
        { name: 'Office', syn: ['office', 'admin', 'administrator', 'receptionist', 'reception', 'service advisor', 'service adviser', 'workshop controller', 'workshop manager', 'manager', 'office manager', 'parts', 'parts advisor', 'bookings', 'planner'] },
        { name: 'Accounts', syn: ['accounts', 'accountant', 'bookkeeper', 'book keeper', 'finance', 'payroll', 'credit control'] },
        { name: 'Fitter', syn: ['fitter', 'technician', 'hgv technician', 'mechanic', 'hgv mechanic', 'apprentice', 'apprentice technician', 'engineer', 'mot tester', 'tester', 'auto electrician', 'tyre fitter', 'welder', 'fabricator'] },
        { name: 'Driver', syn: ['driver', 'hgv driver', 'lorry driver'], refuse: 'drivers go in with the Drivers template, because each driver belongs to a customer and a vehicle.' }
      ],
      handNote: 'Office and accounts sign in with their username and starting PIN. Fitters tap their name in the fitter app. Everyone has to choose their own PIN straight away.',
      existing: function () { return liveUsers(); },
      commit: function (items) {
        var s = st(), fitters = 0;
        items.forEach(function (p) {
          var u = {
            id: WS.newId('u'), first: p.first, last: p.last, username: p.username, role: p.position,
            title: p.position === 'Fitter' ? (fitterTitle(p.title) || 'HGV technician') : (p.title && p.title.toLowerCase() !== p.position.toLowerCase() ? p.title : p.position),
            signIn: 'pin', status: 'active', perms: WS.rolePerms(p.position), addedBy: WS.ME, addedAt: WS.nowStamp(), imported: true
          };
          if (p.mobile) u.mobile = p.mobile;
          if (p.language) u.lang = p.language;
          if (p.position === 'Fitter') {
            var f = { id: WS.newId('f'), name: p.first + ' ' + p.last, role: u.title, costRate: 22, payType: 'hour',
              dayHours: s.settings.dayHours || 8, skills: Object.keys(s.settings.standardTimes || {}) };
            WS.setStartPin(f, p.pin);
            s.settings.fitters.push(f);
            u.fitterId = f.id;
            fitters++;
          } else WS.setStartPin(u, p.pin);
          s.users.push(u);
        });
        WS.save();
        return fitters ? fitters + (fitters === 1 ? ' fitter is' : ' fitters are') + ' on the fitter app sign in now.' : '';
      },
      sample: function () {
        var known = (st().settings.fitters[0] || {}).name || 'Dave Mitchell', kp = known.split(' ');
        return [['Forename', 'Last name', 'Job title', 'PIN', 'Mobile number', 'Language'],
          ['Marta', 'Kowalska', 'HGV technician', '', '07700 900141', 'Polish'],
          ['Dean', 'Whitlock', 'Apprentice', '', '07700 900152', ''],
          ['Priya', 'Nair', 'Accounts', '4827', '', ''],
          ['José', 'Almeida', 'Fitter', '42', '7700900163', 'Portuguese'],
          ['Tom', '', 'Fitter', '', '', ''],
          [kp[0], kp.slice(1).join(' '), 'Fitter', '', '', ''],
          ['Sandra', 'Pike', 'Cleaner', '', '', ''],
          ['Hannah', 'Brooks', 'Service advisor', '', '07700 900174', '']];
      },
      addOne: function () { O.go('settings'); setTimeout(function () { if (O.addUser) O.addUser(); }, 60); },
      addOneLabel: 'Add one person by hand',
      see: function () { O.go('settings'); setTimeout(function () { var t = $('team'); if (t && t.scrollIntoView) t.scrollIntoView(); }, 60); },
      seeLabel: 'See the team'
    },

    /* ---------------- drivers: customers' drivers, for the walkaround check app ---------------- */
    drivers: {
      label: 'Drivers', one: 'driver', many: 'drivers', file: 'drivers', pins: true, show: 3,
      what: 'One row for each customer driver who does the daily walkaround check on the driver app.',
      fields: [
        { key: 'name', label: 'Driver name', req: true, eg: 'Sam Carter', syn: ['driver', 'name', 'full name', 'driver s name'] },
        { key: 'operator', label: 'Customer', req: true, eg: 'Westfield Recycling Ltd', hint: 'The business they drive for', syn: ['customer', 'operator', 'company', 'employer', 'account', 'client'] },
        { key: 'reg', label: 'Vehicle registration', eg: 'ZM20 WRL', hint: 'Their usual lorry, if they have one', syn: ['reg', 'registration', 'vehicle', 'vrm', 'lorry', 'usual vehicle', 'vehicle reg'] },
        { key: 'pin', label: 'Starting PIN', eg: '', hint: '4 numbers, or leave blank', syn: ['pin', 'pin number', 'pin code', 'passcode', 'code'] },
        { key: 'mobile', label: 'Mobile', eg: '07700 900123', syn: ['phone', 'mobile number', 'tel', 'telephone', 'contact number'] }
      ],
      handPos: 'Customer',
      handNote: 'Drivers tap their name in the driver app, put in the starting PIN, then have to choose their own PIN straight away.',
      hand: function (v, pin) { return { name: v.name, position: v.operator, username: '', pin: pin }; },
      check: function (v, c) {
        var key = v.name.toLowerCase().replace(/\s+/g, ' ') + '|' + v.operator.toLowerCase();
        if (c.seen[key]) { c.note('is the same driver as row ' + c.seen[key] + '.', 'skip'); return; }
        c.seen[key] = c.res.n;
        var op = opByName(v.operator);
        if (op && st().drivers.some(function (d) { return d.operatorId === op.id && d.name.toLowerCase() === v.name.toLowerCase(); })) {
          c.note(v.name + ' is already a driver for ' + op.name + ', so this row is left alone.', 'dup'); return;
        }
        if (!op) { c.res.flags = { newOp: true }; c.note(v.operator + ' is not a customer yet, so they are added as one.'); }
        if (v.reg) {
          v.reg = v.reg.toUpperCase().replace(/\s+/g, ' ');
          var veh = st().vehicles.filter(function (x) { return x.reg.replace(/\s/g, '') === v.reg.replace(/\s/g, ''); })[0];
          if (!veh) { c.note('we do not have ' + v.reg + ' on file, so no lorry is set for them. Import the vehicles first, or set it after.'); v.reg = ''; }
        }
      },
      commit: function (items) {
        var s = st(), newOps = 0;
        items.forEach(function (it) {
          var v = it.v, op = opByName(v.operator);
          if (!op) { op = newOperator(v.operator); newOps++; }
          var veh = v.reg ? s.vehicles.filter(function (x) { return x.reg.replace(/\s/g, '') === v.reg.replace(/\s/g, ''); })[0] : null;
          var d = { id: WS.newId('d'), name: v.name, operatorId: op.id, vehicleId: veh ? veh.id : '', imported: true };
          if (v.mobile) d.mobile = v.mobile;
          WS.setStartPin(d, it.pin);
          s.drivers.push(d);
        });
        WS.save();
        return newOps ? newOps + ' new customer' + (newOps > 1 ? 's were' : ' was') + ' added to match.' : '';
      },
      sample: function () {
        var op = st().operators[0] || { name: 'Westfield Recycling Ltd' }, d0 = st().drivers[0] || { name: 'Steve Bellamy', operatorId: (st().operators[0] || {}).id };
        var veh = st().vehicles.filter(function (x) { return x.operatorId === op.id; })[0] || { reg: 'ZM20 WRL' };
        return [['Driver', 'Company', 'Usual vehicle', 'PIN'],
          ['Carl Jennings', op.name, veh.reg, ''],
          ['Agnieszka Wójcik', op.name, '', '5173'],
          ['Leon Barrett', 'Westfield Recycling Ltd', 'ZZ99 ZZZ', ''],
          ['', op.name, '', ''],
          [d0.name, (WS.operator(d0.operatorId) || op).name, '', '']];
      },
      see: function () { window.open('driver.html', '_blank', 'noopener'); },
      seeLabel: 'Open the driver app'
    },

    /* ---------------- vehicles ---------------- */
    vehicles: {
      label: 'Vehicles', one: 'vehicle', many: 'vehicles', file: 'vehicles', canUpdate: true, show: 4,
      what: 'One row for each lorry or trailer you look after.',
      fields: [
        { key: 'reg', label: 'Registration', req: true, eg: 'ZM20 WRL', syn: ['reg', 'registration', 'vrm', 'reg no', 'vehicle reg', 'fleet no', 'trailer id', 'vehicle'] },
        { key: 'operator', label: 'Customer', req: true, eg: 'Westfield Recycling Ltd', syn: ['customer', 'operator', 'owner', 'company', 'account', 'client'] },
        { key: 'make', label: 'Make', eg: 'DAF', syn: ['make', 'manufacturer'] },
        { key: 'model', label: 'Model', eg: 'CF 450 8x4', syn: ['model'] },
        { key: 'type', label: 'Vehicle type', eg: 'Hook loader 32t', syn: ['type', 'vehicle type', 'body', 'body type', 'category'] },
        { key: 'odometer', label: 'Odometer', eg: '312400', syn: ['odometer', 'mileage', 'km', 'odometer km', 'miles'] },
        { key: 'pmiWeeks', label: 'PMI every (weeks)', eg: '6', syn: ['pmi weeks', 'pmi interval', 'inspection interval', 'interval'] },
        { key: 'nextPmi', label: 'Next PMI', eg: '14/12/2026', hint: 'Day, month, year', syn: ['next pmi', 'pmi due', 'next inspection', 'next safety inspection'] },
        { key: 'annualTest', label: 'Annual test due', eg: '03/06/2027', syn: ['mot', 'mot due', 'annual test', 'test due', 'annual test due'] },
        { key: 'loler', label: 'LOLER due', eg: '', syn: ['loler', 'loler due'] },
        { key: 'vin', label: 'VIN', eg: '', syn: ['vin', 'chassis', 'chassis no'] }
      ],
      check: function (v, c) {
        v.reg = v.reg.toUpperCase().replace(/\s+/g, ' ');
        var key = v.reg.replace(/\s/g, '');
        if (c.seen[key]) { c.note('has the same registration as row ' + c.seen[key] + ' (' + v.reg + ').', 'skip'); return; }
        c.seen[key] = c.res.n;
        [['nextPmi', 'next PMI'], ['annualTest', 'annual test'], ['loler', 'LOLER']].forEach(function (d) {
          var p = APXI.parseDate(v[d[0]]);
          if (!p.ok) { c.note('we could not read the ' + d[1] + ' date "' + v[d[0]] + '", so it is left blank. Use day/month/year.'); v[d[0]] = ''; }
          else v[d[0]] = p.v;
        });
        if (st().vehicles.some(function (x) { return x.reg.replace(/\s/g, '') === key; })) { c.note(v.reg + ' is already on file.', 'update'); return; }
        if (!opByName(v.operator)) c.res.flags = { newOp: true };
      },
      commit: function (items, info) {
        var s = st(), newOps = 0;
        items.forEach(function (it) {
          var v = it.v, key = v.reg.replace(/\s/g, '');
          var ex = s.vehicles.filter(function (y) { return y.reg.replace(/\s/g, '') === key; })[0];
          if (ex) {
            ['nextPmi', 'annualTest', 'loler'].forEach(function (k) { if (v[k]) ex[k] = v[k]; });
            if (num(v.odometer)) ex.odometer = num(v.odometer);
            return;
          }
          var op = opByName(v.operator);
          if (!op) { op = newOperator(v.operator); newOps++; }
          s.vehicles.push({
            id: WS.newId('v'), reg: v.reg, vin: v.vin || '', make: v.make || '', model: v.model || '',
            year: new Date().getFullYear(), type: v.type || 'Rigid', operatorId: op.id,
            odometer: num(v.odometer), pmiWeeks: +v.pmiWeeks || 6,
            lastPmi: '', nextPmi: v.nextPmi || '', annualTest: v.annualTest || '', brakeTest: '', tacho: '', loler: v.loler || '',
            vor: false, notes: 'Imported from ' + info.file, docs: []
          });
        });
        WS.save();
        return newOps ? newOps + ' new customer' + (newOps > 1 ? 's were' : ' was') + ' added to match.' : '';
      },
      sample: function () {
        var known = (st().vehicles[0] || {}).reg || 'ZA19 ABC';
        return [['Reg', 'Make', 'Model', 'Body type', 'Customer', 'Mileage', 'PMI interval', 'Next inspection', 'MOT due', 'LOLER due'],
          ['ZM20 WRL', 'DAF', 'CF 450 8x4', 'Hook loader 32t', 'Westfield Recycling Ltd', '312400', '6', ukDate(9), ukDate(140), ukDate(60)],
          ['ZM21 WRK', 'Volvo', 'FM 460 8x4', 'Hook loader 32t', 'Westfield Recycling Ltd', '208150', '6', ukDate(16), ukDate(201), ukDate(95)],
          ['ZN19 WRS', 'Scania', 'P 280 B6x2', 'Skip loader 26t', 'Westfield Recycling Ltd', '401900', '6', ukDate(-4), ukDate(77), ukDate(30)],
          ['ZN22 WRT', 'MAN', 'TGS 35.440', 'Tipper 32t', 'Westfield Recycling Ltd', '96000', '8', ukDate(30), 'next spring', ''],
          ['', 'DAF', 'LF 260', 'Skip loader 18t', 'Westfield Recycling Ltd', '150000', '6', ukDate(20), ukDate(180), ukDate(120)],
          [known, 'DAF', 'LF 260', 'Skip loader 18t', 'Westfield Recycling Ltd', '388000', '6', ukDate(12), ukDate(90), ukDate(45)],
          ['C482915', 'Wilcox', 'Alloy 58yd', 'Tipping trailer', 'Westfield Recycling Ltd', '', '10', ukDate(41), ukDate(250), '']];
      },
      see: function () { O.go('vehicles'); }, seeLabel: 'See the vehicles'
    },

    /* ---------------- customers ---------------- */
    customers: {
      label: 'Customers', one: 'customer', many: 'customers', file: 'customers', canUpdate: true, show: 4,
      what: 'One row for each operator you bill, with the person you deal with there.',
      fields: [
        { key: 'name', label: 'Business name', req: true, eg: 'Westfield Recycling Ltd', syn: ['name', 'business', 'business name', 'customer', 'company', 'operator', 'account name'] },
        { key: 'contact', label: 'Contact', eg: 'Mark Jessop', syn: ['contact', 'contact name', 'person', 'transport manager'] },
        { key: 'phone', label: 'Phone', eg: '01632 960 711', syn: ['phone', 'tel', 'telephone', 'mobile'] },
        { key: 'email', label: 'Email', eg: 'mark@westfieldrecycling.example', syn: ['email', 'e-mail', 'email address'] },
        { key: 'labourRate', label: 'Labour rate', eg: '74', syn: ['labour rate', 'rate', 'hourly rate'] },
        { key: 'terms', label: 'Payment terms (days)', eg: '30', syn: ['terms', 'payment terms', 'days'] }
      ],
      check: function (v, c) {
        var key = v.name.toLowerCase();
        if (c.seen[key]) { c.note('is the same business as row ' + c.seen[key] + '.', 'skip'); return; }
        c.seen[key] = c.res.n;
        if (v.email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v.email)) { c.note('"' + v.email + '" does not look like an email address, so it is left blank.'); v.email = ''; }
        if (opByName(v.name)) c.note(v.name + ' is already a customer.', 'update');
      },
      commit: function (items) {
        items.forEach(function (it) {
          var v = it.v, o = opByName(v.name);
          if (o) {
            ['contact', 'phone', 'email'].forEach(function (k) { if (v[k]) o[k] = v[k]; });
            if (num(v.labourRate)) o.labourRate = num(v.labourRate);
            if (num(v.terms)) o.terms = num(v.terms);
            return;
          }
          newOperator(v.name, { contact: v.contact, phone: v.phone, email: v.email, terms: num(v.terms), labourRate: num(v.labourRate) });
        });
        WS.save();
        return '';
      },
      sample: function () {
        var known = (st().operators[0] || {}).name || 'Thameside Skips Ltd';
        return [['Company', 'Contact name', 'Telephone', 'Email', 'Hourly rate', 'Payment terms'],
          ['Westfield Recycling Ltd', 'Mark Jessop', '01632 960 711', 'mark@westfieldrecycling.example', '74', '30'],
          ['Canal Side Couriers', 'Ruth Evans', '01632 960 733', 'ruth@canalside.example', '78', '14'],
          ['', 'Unknown', '', '', '', ''],
          [known, 'New contact', '01632 960 744', '', '', ''],
          ['Hilltop Tippers', 'Gav Moss', '01632 960 755', 'gav at hilltoptippers', '76', '30']];
      },
      see: function () { O.go(S.customers ? 'customers' : 'vehicles'); }, seeLabel: 'See the customers'
    },

    /* ---------------- parts ---------------- */
    parts: {
      label: 'Parts and stock', one: 'part', many: 'parts', file: 'parts', canUpdate: true, show: 4,
      what: 'One row for each part on the shelf.',
      fields: [
        { key: 'name', label: 'Part name', req: true, eg: 'Brake lining kit', syn: ['name', 'part', 'part name', 'description'] },
        { key: 'partNo', label: 'Part number', eg: 'BRK-6001', syn: ['part no', 'part number', 'sku', 'code'] },
        { key: 'qty', label: 'Quantity', eg: '4', syn: ['qty', 'quantity', 'stock', 'in stock'] },
        { key: 'cost', label: 'Cost each', eg: '118.00', syn: ['cost', 'price', 'unit cost', 'cost each'] },
        { key: 'bin', label: 'Bin', eg: 'B4', syn: ['bin', 'location', 'shelf'] },
        { key: 'min', label: 'Minimum', eg: '2', syn: ['min', 'minimum', 'reorder level'] },
        { key: 'supplier', label: 'Supplier', eg: 'Truck Parts Direct', syn: ['supplier', 'vendor', 'supplied by'] }
      ],
      check: function (v, c) {
        var key = (v.partNo || v.name).toLowerCase();
        if (c.seen[key]) { c.note('is the same part as row ' + c.seen[key] + '.', 'skip'); return; }
        c.seen[key] = c.res.n;
        if (v.partNo && st().stock.some(function (x) { return x.partNo === v.partNo; })) c.note(v.partNo + ' is already in stock. Updating adds this quantity to what you have.', 'update');
      },
      commit: function (items) {
        var s = st();
        items.forEach(function (it) {
          var v = it.v, ex = v.partNo ? s.stock.filter(function (x) { return x.partNo === v.partNo; })[0] : null;
          // every change to a count is a line in the part's stock history (WS.stockMove), a spreadsheet load too
          var why = { k: 'in', why: 'Loaded from a spreadsheet' };
          if (ex) { if (WS.stockMove) WS.stockMove(ex, num(v.qty), why); else ex.qty += num(v.qty); return; }
          var np = { id: WS.newId('p'), name: v.name, partNo: v.partNo || '', bin: v.bin || '', qty: WS.stockMove ? 0 : num(v.qty), min: num(v.min) || 1,
            // the supplier named on the row, matched by name; none named or no match: blank (it used to give every part the second supplier on the list)
            cost: num(v.cost), warranty: 12, supplierId: (function (n) { n = String(n || '').trim().toLowerCase(); var h = n && (s.suppliers || []).filter(function (x) { return String(x.name || '').trim().toLowerCase() === n; })[0]; return h ? h.id : ''; })(v.supplier), onOrder: 0 };
          s.stock.push(np);
          if (WS.stockMove && num(v.qty)) WS.stockMove(np, num(v.qty), why);
        });
        WS.save();
        return '';
      },
      sample: function () {
        var known = (st().stock[0] || {}).partNo || 'BRK-0001';
        return [['Description', 'Part no', 'Qty', 'Unit cost', 'Location', 'Reorder level'],
          ['Brake lining kit', 'BRK-6001', '4', '118.00', 'B4', '2'],
          ['Slack adjuster', 'BRK-6040', '2', '86.50', 'B4', '1'],
          ['Mirror glass, wide angle', 'CAB-7102', '6', '22.00', 'C3', '2'],
          ['', '', '3', '9.99', '', ''],
          ['Topping up one you already stock', known, '5', '', '', ''],
          ['Trailer lamp cluster', 'ELE-8210', '5', '31.00', 'C2', '2']];
      },
      see: function () { O.go('stock'); }, seeLabel: 'See the stock'
    }
  };
  /* a fitter's job title as typed, tidied: "apprentice" becomes "Apprentice" */
  function fitterTitle(t) { t = String(t || '').trim(); return !t || /^fitter$/i.test(t) ? '' : t.charAt(0).toUpperCase() + t.slice(1); }

  APXI.setup({
    rootId: 'apxiRoot', kinds: KINDS, order: ['people', 'drivers', 'vehicles', 'customers', 'parts'].filter(function (k) { return k !== 'drivers' || WS.DRIVER_CHECKS !== false; }), kind: 'people',
    google: GOOGLE_TEMPLATES, printTitle: 'Sign in details',
    note: 'The file is read on this computer. Nothing is saved until you press Add.',
    toast: function (msg, tone) { WS.toast(msg, tone === 'bad' ? 'bad' : 'ok'); }
  });
  O.importKinds = KINDS;

  /* ---------------- the screen, and the way in from Settings ---------------- */
  S.importer = function () {
    return O.head('Import from a spreadsheet', 'Bring your people, ' + (WS.DRIVER_CHECKS === false ? '' : 'drivers, ') + 'vehicles, customers and parts in. Download the template, fill it in, upload it.',
      '<button type="button" class="btn alt sm" data-go="settings">Back to Settings</button>') +
      '<div class="apxi" id="apxiRoot">' + APXI.html() + '</div>';
  };
  W.importer = function () { };
  O.openImport = function (kind) {
    /* a finished import is cleared when they come back, so the starting PINs are not left on screen */
    if (APXI.st.result) APXI.setKind(APXI.st.kind);
    if (kind && KINDS[kind] && APXI.st.kind !== kind) APXI.setKind(kind);
    O.go('importer');
  };
  O.importCard = function () {
    return '<div class="card imp-card" id="importCard"><div class="ch"><h2>Import from a spreadsheet</h2></div>' +
      '<div class="hint" style="margin-bottom:12px">Bring it in from a spreadsheet instead of typing it. Download the template, fill it in, upload it. You check everything before it is added.</div>' +
      '<div class="inline">' + ['people', 'drivers', 'vehicles', 'customers', 'parts'].filter(function (k) { return k !== 'drivers' || WS.DRIVER_CHECKS !== false; }).map(function (k) {
        return '<button type="button" class="btn alt" data-import="' + k + '">' + esc(KINDS[k].label) + '</button>';
      }).join('') + '</div></div>';
  };
  O.wireImportCard = function () {
    document.querySelectorAll('[data-import]').forEach(function (b) { b.onclick = function () { O.openImport(b.dataset.import); }; });
  };
})();
