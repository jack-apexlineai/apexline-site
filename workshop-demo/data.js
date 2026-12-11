/* Workshop demo seed data. Everything is made up. Dates are generated relative to
   the real current date, so the board always looks live. The PRNG is seeded, so a
   reset always rebuilds exactly the same demo. */

/* UK clock. The workshop is in the UK, so every time and date the demo shows is UK time
   (Europe/London), whatever the laptop is set to (Jack demos from abroad). The demo works in
   wall clock time throughout, so the clock is moved once, here, before anything else runs:
   on a laptop already on UK time nothing changes. */
(function () {
  var Real = window.Date;
  if (Real.__uk) return;
  function londonMinutes(ms) {
    try {
      var p = {};
      new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/London', hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' })
        .formatToParts(new Real(ms)).forEach(function (x) { p[x.type] = +x.value; });
      var wall = Real.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second);
      return Math.round((wall - Math.floor(ms / 1000) * 1000) / 60000);
    } catch (e) { return null; }
  }
  var now = Real.now(), lon = londonMinutes(now);
  if (lon == null) return;
  var shift = (lon + new Real(now).getTimezoneOffset()) * 60000;
  if (!shift) return;
  var UK = function Date(a, b, c, d, e, f, g) {
    if (!(this instanceof UK)) return new Real(Real.now() + shift).toString();
    var n = arguments.length, x;
    if (n === 0) x = new Real(Real.now() + shift);
    else if (n === 1) x = new Real(a);
    else x = new Real(a, b, c === undefined ? 1 : c, d || 0, e || 0, f || 0, g || 0);
    Object.setPrototypeOf(x, UK.prototype);
    return x;
  };
  UK.prototype = Real.prototype;
  UK.now = function () { return Real.now() + shift; };
  UK.parse = Real.parse;
  UK.UTC = Real.UTC;
  UK.__uk = true;
  UK.__shift = shift;
  window.Date = UK;
})();

var WS = window.WS || {};

WS.rng = function (seed) {
  var a = seed >>> 0;
  return function () {
    a |= 0; a = a + 0x6D2B79F5 | 0;
    var t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
};

WS.today = function () { var d = new Date(); d.setHours(0, 0, 0, 0); return d; };
WS.iso = function (d) {
  return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
};
WS.day = function (n) { var d = WS.today(); d.setDate(d.getDate() + n); return WS.iso(d); };
WS.at = function (dayStr, h, m) { return dayStr + 'T' + String(h).padStart(2, '0') + ':' + String(m || 0).padStart(2, '0') + ':00'; };
WS.parse = function (s) { return new Date(String(s).length <= 10 ? s + 'T00:00:00' : s); };
WS.daysBetween = function (a, b) { return Math.round((WS.parse(b) - WS.parse(a)) / 86400000); };
WS.stampOf = function (d) {
  return WS.iso(d) + 'T' + String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0') + ':00';
};

/* ---------------- inspection template (DVSA Guide to Maintaining Roadworthiness) ---------------- */
/* every check numbered to the DVSA HGV inspection manual (MOT inspection manual: HGVs, Feb 2026: IM numbers, lorries and trailers) */
WS.INSPECTION_TEMPLATE = [
  { id: 'cab', name: 'Cab and inside', items: [
    'IM3: Seat belts and anchorages', 'IM18: Seat condition and security', 'IM30: Steering wheel and column',
    'IM22/23: Mirrors, glass and visibility', 'IM25: Windscreen washers and wipers', 'IM27: Horn',
    'IM28: Driving controls and pedals', 'IM28: Warning lights and gauges', 'IM33: Speed limiter function',
    'IM26: Tachograph seal and calibration date', 'Heater and demister (workshop check)', 'IM15/16/17: Cab security, doors and steps',
    'Fire extinguisher and first aid kit (workshop check)'] },
  { id: 'chassis', name: 'Chassis and body', items: [
    'IM41: Chassis members and cross members', 'IM19: Body security and mountings', 'IM14: Spray suppression',
    'IM62: Markings, plates and reflective markings', 'IM45: Fuel tank, cap and lines', 'IM42: Battery security and condition',
    'IM11: Trailer coupling and fifth wheel', 'IM13/19: Landing legs and support legs', 'IM19: Skip or hook gear rams, pins and hoses',
    'IM44: Hydraulic oil level and leaks'] },
  { id: 'brakes', name: 'Brakes', items: [
    'IM38: Service brake operation', 'IM36: Parking brake operation', 'IM34: Air build up time', 'IM59: Air system leaks',
    'IM59: Brake pipes, hoses and couplings', 'IM59: Brake chambers and slack adjusters', 'IM38: ABS and EBS warning operation',
    'IM59: Brake linings, pads and discs', 'IM59: Load sensing valve'] },
  { id: 'steer', name: 'Steering and suspension', items: [
    'IM30: Steering play and operation', 'IM54: Steering linkage and joints', 'IM54: Power steering system and fluid',
    'IM48: Springs, leaves and hangers', 'IM48: Air bags, valves and lines', 'IM48: Shock absorbers',
    'IM48: Anti roll bar and links', 'IM48/53: Axles, U bolts and mountings', 'IM53: King pins and wheel bearings'] },
  { id: 'wheels', name: 'Wheels and tyres', items: [
    'IM8: Tyre condition and damage', 'IM8: Tread depth', 'Tyre pressures (workshop check)', 'IM6: Wheel and rim condition',
    'IM6: Wheel nut security and indicators', 'IM6: Wheel re torque recorded', 'IM10: Spare wheel carrier'] },
  { id: 'lights', name: 'Lights and electrics', items: [
    'IM63/67: Headlamps and aim', 'IM63: Side and rear lamps', 'IM66: Indicators and repeaters', 'IM63: Stop lamps',
    'IM66: Hazard warning', 'IM63: Fog lamps', 'IM63/27: Reversing lamp and alarm', 'IM63: Number plate lamp',
    'IM62: Reflectors and marker lamps', 'IM42: Wiring, looms and connections'] },
  { id: 'exhaust', name: 'Exhaust and emissions', items: [
    'IM46: Exhaust system condition and leaks', 'IM5: Excessive smoke', 'IM5: AdBlue system and level',
    'IM5: DPF warning and regeneration', 'IM44: Engine oil leaks', 'Coolant leaks and level (workshop check)'] }
];

/* ---------------- driver daily walkaround (DVSA driver defect reporting) ---------------- */
WS.WALKAROUND = [
  { id: 'out', name: 'Outside the cab', items: [
    'Lights and indicators', 'Reflectors and markers', 'Mirrors and glass', 'Wipers and washers',
    'Tyres and wheel fixings', 'Spray suppression', 'Body, doors and shutters', 'Security of load',
    'Number plate', 'Fuel and oil leaks', 'AdBlue level', 'Coupling security'] },
  { id: 'in', name: 'In the cab', items: [
    'Seat belt and seat', 'Steering', 'Horn', 'Brakes and air build up', 'Warning lights',
    'Speedometer and tachograph', 'Heater and demister', 'Height marker correct'] },
  { id: 'gear', name: 'Lifting gear and ancillaries', items: [
    'Rams, pins and hoses', 'Hydraulic oil level', 'Chains, hooks and sheets', 'Safety props and guards',
    'Emergency stop'] }
];

/* ---------------- parts catalogue and stock ---------------- */
WS.PARTS = [
  { name: 'Oil filter', partNo: 'FLT-1184', cost: 14.5, bin: 'A1', warranty: 12 },
  { name: 'Air filter', partNo: 'FLT-2290', cost: 38, bin: 'A1', warranty: 12 },
  { name: 'Fuel filter', partNo: 'FLT-3301', cost: 21, bin: 'A2', warranty: 12 },
  { name: 'Brake pad set', partNo: 'BRK-5540', cost: 96, bin: 'B1', warranty: 24 },
  { name: 'Brake disc', partNo: 'BRK-5612', cost: 128, bin: 'B1', warranty: 24 },
  { name: 'Brake chamber', partNo: 'BRK-5790', cost: 112, bin: 'B2', warranty: 24 },
  { name: 'Brake shoe set', partNo: 'BRK-5833', cost: 142, bin: 'B2', warranty: 24 },
  { name: 'Air dryer cartridge', partNo: 'AIR-6120', cost: 42, bin: 'B3', warranty: 12 },
  { name: 'Drain valve', partNo: 'AIR-6188', cost: 16, bin: 'B3', warranty: 12 },
  { name: 'Wiper blade pair', partNo: 'CAB-7011', cost: 18, bin: 'C1', warranty: 6 },
  { name: 'Side marker lamp', partNo: 'ELE-8042', cost: 12.5, bin: 'C2', warranty: 12 },
  { name: 'Bulb set', partNo: 'ELE-8090', cost: 9.5, bin: 'C2', warranty: 6 },
  { name: 'Indicator lamp', partNo: 'ELE-8121', cost: 24, bin: 'C2', warranty: 12 },
  { name: 'AdBlue 10L', partNo: 'FLU-9010', cost: 11, bin: 'D1', warranty: 0 },
  { name: 'Engine oil 20L', partNo: 'FLU-9044', cost: 84, bin: 'D1', warranty: 0 },
  { name: 'Coolant 5L', partNo: 'FLU-9077', cost: 19, bin: 'D1', warranty: 0 },
  { name: 'Hydraulic hose', partNo: 'HYD-4120', cost: 64, bin: 'E1', warranty: 12 },
  { name: 'Tipping ram seal kit', partNo: 'HYD-4255', cost: 148, bin: 'E1', warranty: 12 },
  { name: 'King pin kit', partNo: 'SUS-3310', cost: 210, bin: 'F1', warranty: 24 },
  { name: 'Shock absorber', partNo: 'SUS-3388', cost: 88, bin: 'F1', warranty: 24 },
  { name: 'Air bag', partNo: 'SUS-3402', cost: 132, bin: 'F2', warranty: 24 },
  { name: 'Tyre 315/80 R22.5', partNo: 'TYR-2215', cost: 268, bin: 'G1', warranty: 0 },
  { name: 'Wheel nut indicators', partNo: 'TYR-2290', cost: 7.5, bin: 'G1', warranty: 0 },
  { name: 'Mudguard', partNo: 'BDY-1140', cost: 46, bin: 'H1', warranty: 12 }
];

WS.JOB_TASKS = {
  'MOT': [],   // the three steps are the process (motforms.js)
  'PMI': ['Safety inspection to DVSA template', 'Brake performance test', 'Record odometer', 'Wheel re torque', 'Raise defects and quote', 'Update maintenance file'],
  'Repair': ['Confirm reported fault', 'Diagnose', 'Carry out repair', 'Road test', 'Clean down and hand back'],
  'Defect': ['Confirm driver defect report', 'Rectify defect', 'Sign off rectification', 'Return to service'],
  'MOT prep': ['Pre test inspection', 'Rectify advisories', 'Brake test and print', 'Headlamp aim', 'Clean and present for test'],
  'LOLER': ['Thorough examination of lifting gear', 'Check rams, pins and hoses', 'Function test under load', 'Issue LOLER report', 'Update examination record'],
  'Service': ['Engine oil and filter', 'Air and fuel filters', 'Grease all points', 'Top up fluids', 'Road test'],
  'Tyres': ['Check tread and pressures', 'Fit replacement tyres', 'Torque wheel nuts', 'Fit re torque indicators'],
  'Roadside callout': ['Travel to vehicle', 'Diagnose at roadside', 'Repair or recover', 'Return to base'],
  'Collection / delivery': ['Collect vehicle from operator', 'Check in and record condition', 'Return vehicle to operator'],
  'Vehicle swap': ['Prepare replacement vehicle', 'Swap over and record condition', 'Hand keys and paperwork'],
  'Workshop duties': ['Workshop tidy and sweep', 'Check tool calibration', 'Stock put away']
};

/* job types that do not need a vehicle on the card */
WS.NON_VEHICLE_TYPES = ['Workshop duties'];

/* ---------------- the seed ---------------- */
WS.seed = function () {
  var r = WS.rng(20261104);
  var pick = function (a) { return a[Math.floor(r() * a.length)]; };
  var int = function (lo, hi) { return lo + Math.floor(r() * (hi - lo + 1)); };
  var T = WS.day(0);

  /* A made-up sample workshop for the demo: name, address, phone, email, VAT, company number, O licence and bank are
     all placeholders, not any real company (phone numbers in the 01632 960 range are reserved for drama, the email
     and web address use example.co.uk). The name is the display name: change it in Settings > The workshop. */
  var settings = {
    name: 'Northgate Commercial Repairs Ltd',
    initials: 'NCR',
    brand: '#C03028',
    logo: '',
    logoStack: '',
    logoMono: false,
    logoName: 'Northgate Commercial Repairs Ltd',
    address: 'Unit 4, Northgate Trade Park, Anytown AB1 2CD',
    bdBase: { lat: 51.3925, lng: -0.1135 },   // the made up workshop's spot on the map, for Breakdown / call out
    phone: '01632 960418',
    email: 'workshop@example.co.uk',
    web: 'example.co.uk',
    vatNo: 'GB 000 0000 00',
    companyNo: '00000000',
    opLicence: 'OK0000000',
    bank: 'Sample Bank 00-00-00 · 00000000',
    labourRate: 78,
    markup: 25,
    vat: 20,
    dayStart: 7.5,
    dayHours: 8,
    bays: ['Bay 1', 'Bay 2', 'Bay 3', 'Bay 4', 'Bay 5 MOT', 'Mobile van'],
    fitters: [
      { id: 'f1', name: 'Dave Mitchell', pin: '1111', sig: "data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 300 110'><g fill='none' stroke='%231B2433' stroke-width='2.6' stroke-linecap='round' stroke-linejoin='round'><path d='M30 76 C30 52 31 34 34 24 C60 19 73 40 67 58 C61 74 44 81 27 74'/><path d='M84 73 C88 58 92 45 96 38 C100 52 102 62 104 67 C108 53 113 43 118 38 C120 52 122 64 125 72'/><path d='M128 66 C136 48 141 71 149 58 C157 45 159 72 169 60 C177 48 179 30 183 26 C187 40 185 62 191 64 C199 66 205 40 207 30 C209 46 207 62 215 64 C223 66 228 52 236 47'/><path d='M141 44 l1 0'/><path d='M38 90 C110 83 190 80 266 71'/></g></svg>", sigAt: WS.at(WS.day(-30), 8, 5), role: 'Workshop foreman', costRate: 26, payType: 'day', payRate: 180, dayHours: 8, skills: ['PMI', 'LOLER', 'MOT prep', 'Repair', 'Service'] },
      { id: 'f2', name: 'Marek Nowak', pin: '2222', role: 'HGV technician', costRate: 23, payType: 'hour', payRate: 20.5, dayHours: 8, skills: ['PMI', 'Repair', 'Service', 'Tyres'] },
      { id: 'f3', name: 'Lee Barnard', pin: '3333', role: 'HGV technician', costRate: 23, payType: 'hour', payRate: 19.75, dayHours: 8, skills: ['PMI', 'Repair', 'Roadside callout', 'Service'] },
      { id: 'f4', name: 'Sam Okafor', pin: '4444', role: 'Apprentice technician', costRate: 14, payType: 'hour', payRate: 16, dayHours: 8, skills: ['Service', 'Tyres', 'Defect'] }
    ],
    /* standard operational times in hours, used to load the day planner */
    standardTimes: {
      'PMI': 1.5, 'Service': 2, 'Repair': 2, 'Defect': 1, 'MOT prep': 2, 'LOLER': 1,
      'Tyres': 0.75, 'Roadside callout': 2.5, 'Collection / delivery': 1,
      'Vehicle swap': 0.75, 'Workshop duties': 1, 'MOT': 4.5
    },
    sundries: 12.5,   // on every invoice (Settings, Rates)
    /* sample overheads for Business, one row per outgoing (made-up figures): the day each comes out, the amount, VAT-able,
       the category */
    overheads: { rows: [
      { id: 'ohd1', name: 'Unit rent', cat: 'Main creditors', freq: 'monthly', day: 1, amount: 2880, vat: true },
      { id: 'ohd2', name: 'Business rates', cat: 'Main creditors', freq: 'monthly', day: 15, amount: 450, vat: false },
      { id: 'ohd3', name: 'Insurance (monthly premium)', cat: 'Main creditors', freq: 'monthly', day: 5, amount: 380, vat: false },
      { id: 'ohd4', name: 'Electric', cat: 'Main creditors', freq: 'monthly', day: 12, amount: 360, vat: true },
      { id: 'ohd5', name: 'Gas', cat: 'Main creditors', freq: 'monthly', day: 12, amount: 120, vat: true },
      { id: 'ohd6', name: 'Water', cat: 'Main creditors', freq: 'monthly', day: 18, amount: 60, vat: false },
      { id: 'ohd7', name: 'Phones and broadband', cat: 'Main creditors', freq: 'monthly', day: 9, amount: 144, vat: true },
      { id: 'ohd8', name: 'Software and subscriptions', cat: 'Main creditors', freq: 'monthly', day: 3, amount: 180, vat: true },
      { id: 'ohd9', name: 'Recovery truck finance', cat: 'Main creditors', freq: 'monthly', day: 20, amount: 520, vat: false },
      { id: 'ohd10', name: 'Ramp and lift hire', cat: 'Main creditors', freq: '4weekly', date: WS.day(-11), amount: 300, vat: true },
      { id: 'ohd11', name: 'Accountant', cat: 'General expenses', freq: 'quarterly', date: WS.day(24), amount: 900, vat: true },
      { id: 'ohd12', name: 'Waste oil and filters collection', cat: 'General expenses', freq: 'monthly', day: 26, amount: 120, vat: true },
      { id: 'ohd13', name: 'Fuel cards', cat: 'Fuel', freq: 'weekly', date: WS.day(-6), amount: 150, vat: true },
      { id: 'ohd14', name: 'Parts (expected each week)', cat: 'Parts', freq: 'weekly', date: WS.day(-7), amount: 3500, vat: true },
      { id: 'ohd15', name: 'Owner drawings', cat: 'Personal drawings', freq: 'weekly', date: WS.day(-3), amount: 1200, vat: false }
    ] },
    xero: {
      connected: false, key: '', tenant: '', tenantName: '',
      salesAccount: '200', partsAccount: '310', taxType: 'OUTPUT2',
      autoSend: true, lastSync: ''
    },
    notify: { sms: true, email: true, whatsapp: true, fromName: 'Northgate Commercial Repairs' },
    erTargets: { pmiOnTime: 95, defectsPerPmi: 2.5, motFirstTime: 90, driverChecks: 95 },
    overtimeAfter: 8,
    overtimeRate: 1.5
  };

  var operators = [
    { id: 'o1', name: 'Thameside Skips Ltd', contact: 'Gary Wills', phone: '020 7946 0321', email: 'gary@thamesideskips.co.uk', trade: 'Skip hire', portalPin: '7001', terms: 30, labourRate: 72, discount: 8, markup: 20, creditLimit: 12000 },
    { id: 'o2', name: 'Hanworth Haulage', contact: 'Priya Shah', phone: '020 7946 0455', email: 'priya@hanworthhaulage.co.uk', trade: 'Haulage', portalPin: '7002', terms: 30, labourRate: 78, discount: 0, markup: 25, creditLimit: 8000 },
    { id: 'o3', name: 'Crane and Access Scaffolding', contact: 'Tom Reilly', phone: '020 7946 0677', email: 'tom@caascaffold.co.uk', trade: 'Scaffolding', portalPin: '7003', terms: 14, labourRate: 78, discount: 0, markup: 25, creditLimit: 5000 },
    { id: 'o4', name: 'Boroughs Waste Services', contact: 'Lisa Hammond', phone: '020 7946 0712', email: 'l.hammond@boroughswaste.gov.uk', trade: 'Council contractor', portalPin: '7004', terms: 45, labourRate: 70, discount: 10, markup: 18, creditLimit: 25000 },
    { id: 'o5', name: 'M4 Aggregates', contact: 'Dean Fletcher', phone: '020 7946 0890', email: 'dean@m4aggregates.co.uk', trade: 'Tipper work', portalPin: '7005', terms: 30, labourRate: 78, discount: 5, markup: 25, creditLimit: 10000 },
    { id: 'o6', name: 'Vale Plant Hire', contact: 'Ciaran Doyle', phone: '020 7946 0944', email: 'ciaran@valeplant.co.uk', trade: 'Plant hire', portalPin: '7006', terms: 30, labourRate: 78, discount: 0, markup: 25, creditLimit: 6000 }
  ];
  /* smaller customers who come and go, so Business has repeat, new, lost and slipping customers to show (invoices only) */
  [['o7', 'Kestrel Removals', 'Anna Price', 'Removals'], ['o8', 'Brookside Tippers', 'Mo Hussain', 'Tipper work'], ['o9', 'Ridgeway Logistics', 'Carl Benn', 'Haulage'],
   ['o10', 'Greenline Grounds', 'Jo Marsh', 'Grounds maintenance'], ['o11', 'Fenwick Fuels', 'Ray Doyle', 'Fuel delivery'], ['o12', 'Oakmere Skips', 'Pete Lowe', 'Skip hire'],
   ['o13', 'Harbour Freight', 'Lena Ford', 'Haulage'], ['o14', 'Swift Hook Loaders', 'Dan Akers', 'Hook loaders'], ['o15', 'Millbrook Demolition', 'Sean Kerr', 'Demolition'],
   ['o16', 'Copse Lane Farms', 'Ruth Allen', 'Agriculture'], ['o17', 'Northfield Recycling', 'Imran Zaki', 'Recycling']].forEach(function (x, i) {
    operators.push({ id: x[0], name: x[1], contact: x[2], phone: '01632 960' + String(110 + i), email: x[2].split(' ')[0].toLowerCase() + '@' + x[1].toLowerCase().replace(/[^a-z]/g, '') + '.example.co.uk',
      trade: x[3], portalPin: String(7007 + i), terms: 30, labourRate: 78, discount: 0, markup: 25, creditLimit: 4000 });
  });

  var suppliers = [
    { id: 's1', name: 'TruckParts Direct', phone: '0121 496 0110', email: 'sales@truckpartsdirect.co.uk', account: 'NOB-4471', lead: 1 },
    { id: 's2', name: 'Croydon Motor Factors', phone: '020 8683 7700', email: 'trade@croydonfactors.co.uk', account: 'CMF-2290', lead: 0 },
    { id: 's3', name: 'DAF Dealer Parts', phone: '020 8561 4000', email: 'parts@dafdealer.co.uk', account: 'D-88120', lead: 2 },
    { id: 's4', name: 'Bandvulc Tyres', phone: '01752 893 600', email: 'orders@bandvulc.co.uk', account: 'BV-7741', lead: 1 }
  ];

  /* ---------------- vehicles ---------------- */
  var specs = [
    { type: 'Skip loader 18t', makes: [['DAF', 'LF 260'], ['Volvo', 'FL 280'], ['MAN', 'TGM 18.250']], loler: true, pmi: 6 },
    { type: 'Skip loader 26t', makes: [['Scania', 'P 280 B6x2'], ['DAF', 'CF 290'], ['Mercedes', 'Antos 2530']], loler: true, pmi: 6 },
    { type: 'Hook loader 32t', makes: [['Volvo', 'FM 460 8x4'], ['Scania', 'G 410 8x4'], ['DAF', 'CF 450 8x4']], loler: true, pmi: 6 },
    { type: 'Tipper 32t', makes: [['MAN', 'TGS 35.440'], ['Mercedes', 'Arocs 3240'], ['Volvo', 'FMX 460']], loler: false, pmi: 8 },
    { type: 'Tractor unit 44t', makes: [['Scania', 'R 450 Highline'], ['DAF', 'XF 480 FTG'], ['Volvo', 'FH 500'], ['Mercedes', 'Actros 2545']], loler: false, pmi: 8 },
    { type: 'Rigid box 18t', makes: [['DAF', 'LF 290'], ['Mercedes', 'Atego 1824']], loler: false, pmi: 10 },
    { type: 'Tipping trailer', makes: [['Wilcox', 'Alloy 58yd'], ['Fruehauf', 'Steel 44yd']], loler: false, pmi: 10 },
    { type: 'Curtainsider trailer', makes: [['SDC', 'Tri axle'], ['Montracon', 'Tri axle']], loler: false, pmi: 10 }
  ];

  var letters = 'ABCDEFGHJKLMNOPRSTUVWXY';
  var areas = ['LV', 'YJ', 'KX', 'BD', 'GH', 'MV', 'RE', 'WP', 'SN', 'FD'];
  var usedRegs = {};
  function reg(year) {
    for (var i = 0; i < 60; i++) {
      var s = pick(areas) + String(year) + ' ' + letters[int(0, 22)] + letters[int(0, 22)] + letters[int(0, 22)];
      if (!usedRegs[s]) { usedRegs[s] = 1; return s; }
    }
    return 'LV21 AAA';
  }

  var vehicles = [], vn = 0;
  var plan = [
    ['o1', 'Skip loader 18t', 3], ['o1', 'Skip loader 26t', 2], ['o1', 'Hook loader 32t', 1],
    ['o2', 'Tractor unit 44t', 4], ['o2', 'Curtainsider trailer', 2],
    ['o3', 'Rigid box 18t', 2], ['o3', 'Skip loader 18t', 1],
    ['o4', 'Hook loader 32t', 3], ['o4', 'Skip loader 26t', 2],
    ['o5', 'Tipper 32t', 4], ['o5', 'Tipping trailer', 2],
    ['o6', 'Tractor unit 44t', 2], ['o6', 'Tipper 32t', 2]
  ];
  plan.forEach(function (p) {
    var spec = specs.filter(function (s) { return s.type === p[1]; })[0];
    for (var i = 0; i < p[2]; i++) {
      vn++;
      var mk = pick(spec.makes);
      var yr = int(17, 24);
      var isTrailer = /trailer/i.test(spec.type);
      var pmiWeeks = spec.pmi;
      var overdue = vn === 4 || vn === 17 || vn === 26;
      var sinceLast = overdue ? pmiWeeks * 7 + int(3, 16) : int(2, pmiWeeks * 7 - 3);
      var lastPmi = WS.day(-sinceLast);
      vehicles.push({
        id: 'v' + vn,
        reg: isTrailer ? 'C' + int(100000, 999999) : reg(yr),
        vin: 'WS' + String(int(100000, 999999)) + 'X' + String(int(10000, 99999)),
        make: mk[0], model: mk[1], year: 2000 + yr,
        type: spec.type,
        operatorId: p[0],
        odometer: isTrailer ? 0 : int(80, 720) * 1000,
        pmiWeeks: pmiWeeks,
        lastPmi: lastPmi,
        nextPmi: WS.day(-sinceLast + pmiWeeks * 7),
        annualTest: WS.day(vn === 7 ? int(-12, -3) : int(16, 330)),
        brakeTest: WS.day(int(10, 170)),
        tacho: isTrailer ? '' : WS.day(vn === 19 ? int(-9, -2) : int(40, 700)),
        loler: spec.loler ? WS.day(int(12, 330)) : '',
        vor: false,
        notes: '',
        docs: [
          { name: 'V5C registration document', at: WS.day(-int(200, 900)) },
          { name: 'Plating certificate', at: WS.day(-int(100, 700)) },
          { name: 'Insurance schedule', at: WS.day(-int(10, 300)) }
        ]
      });
    }
  });
  vehicles[9].vor = true;
  vehicles[9].notes = 'Off road: waiting on a replacement air bag and a brake chamber.';

  /* ---------------- drivers (for the walkaround app) ---------------- */
  var driverNames = [
    ['Steve Bellamy', 'o1'], ['Kev Doran', 'o1'], ['Anita Price', 'o2'], ['Jarek Zielinski', 'o2'],
    ['Mo Rahman', 'o4'], ['Terry Flynn', 'o5'], ['Nicky Adams', 'o5'], ['Paul Osei', 'o6']
  ];
  var drivers = driverNames.map(function (d, i) {
    var mine = vehicles.filter(function (v) { return v.operatorId === d[1] && !/trailer/i.test(v.type); });
    return { id: 'd' + (i + 1), name: d[0], pin: String(2001 + i), operatorId: d[1], vehicleId: (mine[i % Math.max(1, mine.length)] || mine[0] || {}).id || '' };
  });

  /* ---------------- stock ---------------- */
  var stock = WS.PARTS.map(function (p, i) {
    var min = [2, 2, 2, 4, 2, 2, 2, 3, 4, 6, 6, 8, 4, 10, 4, 6, 3, 1, 1, 2, 2, 4, 20, 2][i] || 2;
    var qty = min + int(-2, 8);
    if (i === 5 || i === 20 || i === 12) qty = int(0, 1);
    return {
      id: 'p' + (i + 1), name: p.name, partNo: p.partNo, bin: p.bin,
      qty: Math.max(0, qty), min: min, cost: p.cost, warranty: p.warranty,
      supplierId: /TYR/.test(p.partNo) ? 's4' : /BRK|AIR|SUS/.test(p.partNo) ? 's1' : /HYD|BDY/.test(p.partNo) ? 's3' : 's2',
      onOrder: 0
    };
  });

  /* ---------------- technical library and campaigns ---------------- */
  var library = [
    { id: 'l1', title: 'DAF CF wheel nut torque settings', kind: 'Torque settings', applies: 'DAF', body: 'Front and rear wheel nuts 600 Nm. Re torque between 25 and 50 km after any wheel removal and record it on the job card.' },
    { id: 'l2', title: 'Scania P series PMI schedule', kind: 'Manufacturer schedule', applies: 'Scania', body: 'Safety inspection every 6 weeks for waste and tipper work. Full service every 60,000 km or 12 months, whichever comes first.' },
    { id: 'l3', title: 'DVSA Guide to Maintaining Roadworthiness', kind: 'DVSA guidance', applies: 'All', body: 'Inspection records must be kept for at least 15 months. Brake performance must be assessed at every safety inspection. Records must not be altered after sign off.' },
    { id: 'l4', title: 'Hook loader LOLER thorough examination', kind: 'Procedure', applies: 'Hook loader 32t', body: 'Thorough examination every 12 months, or every 6 months where the equipment lifts people. Record ram, pin, hose and chain condition. Issue a report of thorough examination.' },
    { id: 'l5', title: 'AdBlue and DPF fault finding', kind: 'Fault finding', applies: 'All', body: 'Check AdBlue quality with a refractometer before condemning the SCR system. A failed NOx sensor will log the same fault codes as a dosing failure.' },
    { id: 'l6', title: 'Volvo FM air suspension bleed procedure', kind: 'Procedure', applies: 'Volvo', body: 'Raise on the ECS to maximum, bleed each bag in turn from the nearside rear forward, then reset ride height with the diagnostic tool.' }
  ];

  var campaigns = [
    { id: 'c1', ref: 'R2026-114', title: 'DAF CF steering shaft recall', kind: 'Manufacturer recall', applies: { make: 'DAF' }, detail: 'Inspect the lower steering shaft universal joint for play and replace where movement is felt. Dealer claim applies.', due: WS.day(44), created: WS.day(-12), done: [] },
    { id: 'c2', ref: 'INT-009', title: 'Skip gear hose check', kind: 'Internal campaign', applies: { type: 'Skip loader 18t' }, detail: 'Two hose failures in six weeks. Check all hydraulic hoses for chafing at the chassis rail and fit a sleeve where needed.', due: WS.day(21), created: WS.day(-6), done: [] },
    { id: 'c3', ref: 'SW-2026-3', title: 'Scania EBS software update', kind: 'Software update', applies: { make: 'Scania' }, detail: 'Update EBS to version 3.14 at the next workshop visit. Takes about 40 minutes on the diagnostic tool.', due: WS.day(70), created: WS.day(-20), done: [] }
  ];

  /* ---------------- job builders ---------------- */
  var types = ['PMI', 'Repair', 'Defect', 'MOT prep', 'LOLER', 'Service'];
  var jobs = [], jn = 1000, invoices = [], invn = 4100;

  function std(type) { return settings.standardTimes[type] || 1.5; }

  function newJob(o) {
    jn++;
    var v = o.vehicle;
    var tasks = (WS.JOB_TASKS[o.type] || []).map(function (t, i) { return { id: 't' + i, text: t, done: !!o.tasksDone }; });
    return {
      id: 'j' + jn, no: 'JC' + jn,
      vehicleId: v ? v.id : '', operatorId: o.operatorId || (v ? v.operatorId : ''),
      type: o.type, date: o.date, bay: o.bay || '', fitterId: o.fitterId || '',
      estHours: o.estHours != null ? o.estHours : std(o.type),
      order: o.order != null ? o.order : 99,
      priority: o.priority || 'normal',
      source: o.source || 'Office',
      status: o.status, tasks: tasks, notes: o.notes || '',
      parts: o.parts || [], clockOns: o.clockOns || [], photos: [],
      inspection: o.inspection || null, defects: o.defects || [],
      qc: o.qc || null, invoiceId: '', createdAt: o.createdAt || WS.at(o.date, 7, 30),
      audit: o.audit || [{ at: WS.at(o.date, 7, 30), who: 'Office', what: 'Job card created' }]
    };
  }

  function clockOn(fitterId, date, startH, startM, hours) {
    var s = new Date(WS.at(date, startH, startM));
    var e = new Date(s.getTime() + hours * 3600000);
    return { fitterId: fitterId, start: WS.stampOf(s), end: WS.stampOf(e) };
  }

  function someParts(n) {
    var out = [];
    for (var i = 0; i < n; i++) {
      var p = pick(WS.PARTS);
      out.push({ name: p.name, partNo: p.partNo, qty: int(1, 2), cost: p.cost });
    }
    return out;
  }

  /* today's clock ons are worked back from the real clock, so the board reads
     sensibly whether the demo is opened at 9am or at teatime */
  function ago(mins) {
    var now = new Date(), d = new Date(now.getTime() - mins * 60000);
    var floor = new Date(); floor.setHours(7, 30, 0, 0);
    // opened before the shift starts, or late at night: treat the last ten hours
    // as the working day so the board still reads like a day's work
    if (floor > now) floor = new Date(now.getTime() - 10 * 3600000);
    if (d < floor) d = floor;
    if (d > now) d = now;
    return WS.stampOf(d);
  }
  function clockAgo(fitterId, startMinsAgo, durMins) {
    return { fitterId: fitterId, start: ago(startMinsAgo), end: ago(Math.max(0, startMinsAgo - durMins)) };
  }

  function filledInspection(v, fitter, date, withDefect) {
    var sections = WS.INSPECTION_TEMPLATE.map(function (sec) {
      return {
        id: sec.id, name: sec.name,
        items: sec.items.map(function (nm, i) {
          var state = 'S';
          if (withDefect && sec.id === 'lights' && i === 2) state = 'D';
          if (/spare wheel carrier|fifth wheel/i.test(nm)) state = 'N/A';
          return {
            name: nm, state: state,
            note: state === 'D' ? 'Nearside front indicator intermittent, loose connector at the lamp.' : '',
            photo: '', rectBy: state === 'D' ? fitter.name : '', rectAt: state === 'D' ? date : ''
          };
        })
      };
    });
    var isToday = date === WS.day(0);
    var sgn1 = isToday ? ago(250) : WS.at(date, 15, 20);
    var sgn2 = isToday ? ago(240) : WS.at(date, 15, 35);
    return {
      header: { operator: '', date: date, odometer: v.odometer, inspector: fitter.name },
      sections: sections,
      brake: { method: 'Roller brake test', laden: 'Laden', service: int(52, 68), secondary: int(28, 40), parking: int(19, 28), photo: '', imported: false },
      retorque: { done: true, at: date, km: v.odometer, nm: 600 },
      sign: {
        inspector: { name: fitter.name, at: sgn1, sig: '' },
        declare: { name: 'Dave Mitchell', at: sgn2, sig: '' }
      },
      lockedAt: sgn2
    };
  }

  /* ---------------- history: about ten weeks of finished work ----------------
     Each fitter is deliberately quicker or slower at certain jobs, which is what
     the suggestion engine reads back out. A real shop has months of this. */
  var TENDENCY = {
    f1: { PMI: 0.84, LOLER: 0.88, 'MOT prep': 0.95, Repair: 1.02, Service: 0.96, Defect: 0.95, Tyres: 1.05 },
    f2: { PMI: 0.99, LOLER: 1.08, 'MOT prep': 1.02, Repair: 1.16, Service: 0.88, Defect: 1.0, Tyres: 0.92 },
    f3: { PMI: 1.12, LOLER: 1.0, 'MOT prep': 0.9, Repair: 0.86, Service: 1.0, Defect: 0.9, Tyres: 1.0 },
    f4: { PMI: 1.3, LOLER: 1.25, 'MOT prep': 1.2, Repair: 1.22, Service: 1.12, Defect: 1.1, Tyres: 0.94 }
  };
  function tendency(fitterId, type) {
    var t = TENDENCY[fitterId] || {};
    return t[type] != null ? t[type] : 1;
  }

  for (var hd = -91; hd <= -1; hd++) {   // 13 weeks, so the 12 weeks on Business, Cashflow are all trading weeks
    var dow0 = WS.parse(WS.day(hd)).getDay();
    if (dow0 === 0) continue;
    // a busy, growing shop: about 5 jobs a weekday ten weeks ago, about 7 now (Business shows the trend), mostly
    // repairs and services, so the fitters bill most of the hours they are paid for
    var count0 = dow0 === 6 ? 1 : int(5, 6) + Math.max(0, Math.round((hd + 70) / 70 * 2));
    var fNext = {};   // when each fitter is next free that day, so nobody's clocks overlap
    for (var hi = 0; hi < count0; hi++) {
      var hv = vehicles[int(0, vehicles.length - 1)];
      var hroll = hd < -70 ? r() * 0.5 : r(), htype = hroll < 0.3 ? 'Repair' : hroll < 0.5 ? 'Service' : hroll < 0.75 ? 'PMI' : hroll < 0.85 ? 'MOT prep' : hroll < 0.9 ? 'LOLER' : hroll < 0.95 ? 'Defect' : 'Tyres';
      // the apprentice gets less of the heavy work, the mobile man is mostly out
      var hf = settings.fitters[htype === 'LOLER' || htype === 'MOT prep' ? int(0, 2) : int(0, 3)];
      var hest = htype === 'Repair' ? pick([3, 4, 5, 6, 7]) : htype === 'Service' ? 3 : std(htype);   // repairs run from a few hours to most of a day
      var hours0 = hest * tendency(hf.id, htype) * (0.88 + r() * 0.24);
      hours0 = Math.round(hours0 * 4) / 4;
      if (hours0 < 0.25) hours0 = 0.25;
      var hDefect = r() < .4;
      var hdate = WS.day(hd);
      var hstart = fNext[hf.id] || 8;
      if (hstart + hours0 > 16.5) {   // that fitter's day is full: the least busy one takes it
        hf = settings.fitters.slice(0, 4).sort(function (a, b) { return (fNext[a.id] || 8) - (fNext[b.id] || 8); })[0];
        hstart = fNext[hf.id] || 8;
        if (hstart + hours0 > 16.5) continue;
      }
      fNext[hf.id] = hstart + hours0 + 0.25;
      var hstartM = Math.round((hstart % 1) * 60 / 15) * 15; hstart = Math.floor(hstart);
      var hjob = newJob({
        vehicle: hv, type: htype, date: hdate, bay: settings.bays[int(0, 3)], fitterId: hf.id,
        status: 'done', tasksDone: true, estHours: hest, order: hi,
        parts: htype === 'PMI' || htype === 'Service' ? someParts(int(0, 2)) : someParts(r() < 0.35 ? 1 : 0),
        clockOns: [clockOn(hf.id, hdate, hstart, hstartM, hours0)],
        inspection: htype === 'PMI' ? filledInspection(hv, hf, hdate, hDefect) : null,
        qc: { by: 'Dave Mitchell', at: WS.at(hdate, 16, 10), note: 'Checked and road tested.' },
        audit: [
          { at: WS.at(hdate, 7, 30), who: 'Office', what: 'Job card created' },
          { at: WS.at(hdate, hstart, 0), who: hf.name, what: 'Clocked on' },
          { at: WS.at(hdate, 15, 40), who: hf.name, what: 'Job marked done, sent to QC' },
          { at: WS.at(hdate, 16, 10), who: 'Dave Mitchell', what: 'QC signed off' }
        ]
      });
      if (htype === 'PMI') {
        hjob.inspection.header.operator = (operators.filter(function (o) { return o.id === hv.operatorId; })[0] || {}).name || '';
        if (hDefect) hjob.defects = [{ item: 'Indicators and repeaters', note: 'Nearside front indicator intermittent, loose connector at the lamp.', rectBy: hf.name, rectAt: hdate, photo: '' }];
      }
      jobs.push(hjob);
    }
  }

  /* the nine months before that: invoices only (no job cards, so the demo stays light), so Business shows a year of
     trends. Their own random numbers, so nothing else in the sample data moves. A little busier each month. */
  var ro = WS.rng(20251202), oint = function (lo, hi) { return lo + Math.floor(ro() * (hi - lo + 1)); };
  var OLD_HRS = [1.5, 1.5, 2, 3, 3, 4, 5, 6];
  for (var od = -364; od <= -92; od++) {
    var odate = WS.day(od), odow = WS.parse(odate).getDay();
    if (odow === 0 || odow === 6) continue;
    var ocount = oint(4, 5) + Math.round((od + 364) / 273 * 1.5);
    for (var oi = 0; oi < ocount; oi++) {
      var ov = vehicles[Math.floor(ro() * vehicles.length)], oop = operators.filter(function (o) { return o.id === ov.operatorId; })[0] || {};
      var orate = oop.labourRate || settings.labourRate, omk = oop.markup != null ? oop.markup : settings.markup;
      var ohrs = OLD_HRS[Math.floor(ro() * OLD_HRS.length)], opart = ro() < 0.45 ? WS.PARTS[Math.floor(ro() * WS.PARTS.length)] : null, oqty = opart ? oint(1, 2) : 0;
      var olab = Math.round(ohrs * orate * 100) / 100, opn = opart ? Math.round(opart.cost * oqty * (1 + omk / 100) * 100) / 100 : 0;
      var odisc = Math.round((olab + opn) * (oop.discount || 0)) / 100, onet = Math.round((olab + opn - odisc) * 100) / 100, ovat = Math.round(onet * settings.vat) / 100;
      var opay = oint(10, 32);
      invn++;
      invoices.push({
        id: 'i' + invn, no: 'INV-' + invn, jobId: '', vehicleId: ov.id, operatorId: ov.operatorId,
        date: odate, due: WS.day(od + (oop.terms != null && oop.terms !== '' ? +oop.terms : 30)), hours: ohrs, rate: orate, labour: olab, partsNet: opn, discount: odisc, net: onet, vat: ovat,
        total: Math.round((onet + ovat) * 100) / 100, cost: Math.round(((opart ? opart.cost * oqty : 0) + ohrs * 24) * 100) / 100,
        xeroExported: WS.at(odate, 17, 0), xeroId: 'XI-' + (70000 + invn), paid: WS.at(WS.day(od + opay), 11, 0),
        parts: opart ? [{ name: opart.name, partNo: opart.partNo, qty: oqty, cost: opart.cost }] : []
      });
    }
  }

  /* the smaller customers: which months they had work in (0 is this month, -1 last month and so on) */
  var MORE = {
    o7: [-12, -11, -10, -9, -8, -7, -6, -5, -4, -3, -2, -1, 0], o8: [-12, -10, -9, -8, -6, -5, -4, -3, -2, -1], o9: [-11, -10, -9, -8, -7, -6, -5, -4, -3, -2, -1, 0],
    o10: [-12, -11, -10, -9, -8, -7, -6],              // lost: nothing since
    o11: [-12, -11, -9, -8, -7, -5],                   // lost
    o12: [-3, -2, -1, 0], o13: [-2, -1, 0], o14: [-1, 0],   // new
    o15: [-11, -7, -4, -1], o16: [-10, -5, -2],         // now and then
    o17: [-10, -9, -8, -7, -6, -5, -4, -3]              // a regular who has gone quiet (last work around 8 weeks ago)
  };
  var Tm = WS.parse(T);
  Object.keys(MORE).forEach(function (oid) {
    MORE[oid].forEach(function (k) {
      var visits = oint(1, 2);
      for (var vv = 0; vv < visits; vv++) {
        var dd = new Date(Tm.getFullYear(), Tm.getMonth() + k, oint(2, 26)), ds = WS.iso(dd);
        if (oid === 'o17' && k === -3) ds = WS.day(-58);
        if (ds >= T) ds = WS.day(-1);
        if (ds < WS.day(-370)) continue;
        var dsn = WS.daysBetween(T, ds), mh = OLD_HRS[Math.floor(ro() * OLD_HRS.length)], ml = Math.round(mh * 78 * 100) / 100, mp = ro() < 0.4 ? WS.PARTS[Math.floor(ro() * WS.PARTS.length)] : null;
        var mpn = mp ? Math.round(mp.cost * 1.25 * 100) / 100 : 0, mnet = Math.round((ml + mpn) * 100) / 100, mvat = Math.round(mnet * settings.vat) / 100, mpay = oint(10, 32);
        invn++;
        invoices.push({ id: 'i' + invn, no: 'INV-' + invn, jobId: '', vehicleId: '', operatorId: oid, date: ds, due: WS.day(dsn + 30), hours: mh, rate: 78, labour: ml, partsNet: mpn, discount: 0, net: mnet, vat: mvat,
          total: Math.round((mnet + mvat) * 100) / 100, cost: Math.round(((mp ? mp.cost : 0) + mh * 24) * 100) / 100, xeroExported: WS.at(ds, 17, 0), xeroId: 'XI-' + (70000 + invn),
          paid: dsn + mpay < 0 ? WS.at(WS.day(dsn + mpay), 11, 0) : '', parts: mp ? [{ name: mp.name, partNo: mp.partNo, qty: 1, cost: mp.cost }] : [] });
      }
    });
  });

  /* invoice most of the finished work, and mark the older half as already sent to Xero */
  var done = jobs.filter(function (j) { return j.status === 'done'; });
  done.forEach(function (j, i) {
    if (i % 10 === 9) return;   // a few finished jobs not invoiced yet
    invn++;
    var op = operators.filter(function (o) { return o.id === j.operatorId; })[0] || {};
    var rate = op.labourRate || settings.labourRate;
    var mk = op.markup != null ? op.markup : settings.markup;
    var hrs = j.clockOns.reduce(function (s, c) { return s + (new Date(c.end) - new Date(c.start)) / 3600000; }, 0);
    var labour = Math.round(hrs * rate * 100) / 100;
    var partsNet = j.parts.reduce(function (s, p) { return s + p.cost * p.qty * (1 + mk / 100); }, 0);
    partsNet = Math.round(partsNet * 100) / 100;
    var gross = labour + partsNet;
    var disc = Math.round(gross * (op.discount || 0)) / 100;
    var net = Math.round((gross - disc) * 100) / 100;
    var vat = Math.round(net * settings.vat) / 100;
    // customers pay 10 to 32 days after the invoice, and one in twelve is a slow payer still outstanding
    var payDays = int(10, 32), paid = i % 12 !== 5 && WS.daysBetween(j.date, T) > payDays;
    var inv = {
      id: 'i' + invn, no: 'INV-' + invn, jobId: j.id, vehicleId: j.vehicleId, operatorId: j.operatorId,
      date: j.date, due: WS.day(WS.daysBetween(T, j.date) + (op.terms != null && op.terms !== '' ? +op.terms : 30)),
      hours: Math.round(hrs * 100) / 100, rate: rate,
      labour: labour, partsNet: partsNet, discount: disc, net: net, vat: vat,
      total: Math.round((net + vat) * 100) / 100,
      cost: Math.round((j.parts.reduce(function (s, p) { return s + p.cost * p.qty; }, 0) + hrs * 24) * 100) / 100,
      xeroExported: i < done.length * 0.6 ? WS.at(j.date, 17, 0) : '',
      xeroId: i < done.length * 0.6 ? 'XI-' + (90210 + i) : '',
      paid: paid ? WS.at(WS.day(WS.daysBetween(T, j.date) + payDays), 11, 0) : '',
      parts: j.parts.slice()
    };
    invoices.push(inv);
    j.invoiceId = inv.id;
  });

  /* ---------------- today's board ---------------- */
  var f1 = settings.fitters[0], f2 = settings.fitters[1], f3 = settings.fitters[2],
      f4 = settings.fitters[3];
  var vIn = function (i) { return vehicles[i]; };

  /* Dave: the PMI on YJ18 WRA, clocked on about 1h 45m ago so just over the 1h 30m standard.
     The sheet is filled in (every item serviceable, brake figures, re torque) and waits for the two
     signatures. Next on his list, the PMI on SN17 LEB, booked and not started. Then two more. */
  vIn(6).reg = 'YJ18 WRA';
  vIn(0).reg = 'SN17 LEB';
  var daveSheet = filledInspection(vIn(6), f1, T, false);
  daveSheet.header.operator = (operators.filter(function (o) { return o.id === vIn(6).operatorId; })[0] || {}).name || '';
  daveSheet.brake.service = 61; daveSheet.brake.secondary = 34; daveSheet.brake.parking = 22;
  daveSheet.sign = { inspector: { name: '', at: '', sig: '' }, declare: { name: '', at: '', sig: '' } };
  daveSheet.lockedAt = '';
  // fully filled in for the sales demo: odometer typed, tacho plaque, every tyre and pad, so it signs off in one tap
  daveSheet.header.odometer = (+vIn(6).odometer || 412000) + 1240;
  daveSheet.header.tachoCal = WS.iso(new Date(new Date().getFullYear() - 1, 2, 14)); daveSheet.header.tachoNext = WS.iso(new Date(new Date().getFullYear() + 1, 2, 14));
  daveSheet.axles = [{ t: 'steer', ns: [8.2], os: [8.4], pns: 9, pos: 9.5 }, { t: 'twin', ns: [6.8, 7.1], os: [7.0, 6.6], pns: 8, pos: 8.5 }, { t: 'lift', ns: [7.9], os: [8.1], pns: 7, pos: 7.5 }];   // a 6x2 tractor unit
  jobs.push(newJob({ vehicle: vIn(6), type: 'PMI', date: T, bay: 'Bay 1', fitterId: f1.id, status: 'in_progress',
    estHours: 1.5, order: 0, inspection: daveSheet,
    clockOns: [{ fitterId: f1.id, start: ago(105), end: '' }],
    audit: [{ at: ago(115), who: 'Office', what: 'Job card created' }, { at: ago(105), who: f1.name, what: 'Clocked on' },
      { at: ago(100), who: f1.name, what: 'Started the PMI inspection sheet' }] }));

  jobs.push(newJob({ vehicle: vIn(0), type: 'PMI', date: T, bay: 'Bay 1', fitterId: f1.id, status: 'booked',
    estHours: 1.5, order: 1,
    audit: [{ at: ago(120), who: 'Office', what: 'Job card created' }] }));

  jobs.push(newJob({ vehicle: vIn(11), type: 'Service', date: T, bay: 'Bay 1', fitterId: f1.id, status: 'booked', estHours: 2, order: 2 }));
  jobs.push(newJob({ vehicle: vIn(24), type: 'LOLER', date: T, bay: 'Bay 1', fitterId: f1.id, status: 'booked', estHours: 1, order: 3 }));

  /* Marek: repair waiting on parts, then a PMI and tyres */
  jobs.push(newJob({ vehicle: vIn(13), type: 'Repair', date: T, bay: 'Bay 2', fitterId: f2.id, status: 'waiting_parts',
    estHours: 2, order: 0,
    notes: 'Air leak at the front axle chamber. Chamber ordered from the dealer, due in tomorrow morning.',
    parts: [{ name: 'Brake chamber', partNo: 'BRK-5790', qty: 1, cost: 112 }],
    clockOns: [clockAgo(f2.id, 240, 105)],
    audit: [{ at: ago(250), who: 'Office', what: 'Job card created' },
      { at: ago(240), who: f2.name, what: 'Clocked on' },
      { at: ago(135), who: f2.name, what: 'Reported waiting on parts: brake chamber on order' }] }));

  jobs.push(newJob({ vehicle: vIn(18), type: 'PMI', date: T, bay: 'Bay 2', fitterId: f2.id, status: 'in_progress',
    estHours: 1.5, order: 1,
    clockOns: [{ fitterId: f2.id, start: ago(125), end: '' }],
    audit: [{ at: ago(130), who: 'Office', what: 'Job card created' }, { at: ago(125), who: f2.name, what: 'Clocked on' }] }));

  jobs.push(newJob({ vehicle: vIn(27), type: 'Tyres', date: T, bay: 'Bay 2', fitterId: f2.id, status: 'booked', estHours: 0.75, order: 2 }));

  /* Lee: one finished this morning, LOLER in the bay, then an overdue PMI squeezed in */
  jobs.push(newJob({ vehicle: vIn(10), type: 'Service', date: T, bay: 'Bay 3', fitterId: f3.id, status: 'done',
    estHours: 2, order: 0, tasksDone: true,
    parts: [{ name: 'Oil filter', partNo: 'FLT-1184', qty: 1, cost: 14.5 }, { name: 'Engine oil 20L', partNo: 'FLU-9044', qty: 1, cost: 84 }],
    clockOns: [clockAgo(f3.id, 320, 115)],
    qc: { by: 'Dave Mitchell', at: ago(195), note: 'Checked and road tested.' },
    audit: [{ at: ago(330), who: 'Office', what: 'Job card created' },
      { at: ago(320), who: f3.name, what: 'Clocked on' },
      { at: ago(205), who: f3.name, what: 'Job marked done, sent to QC' },
      { at: ago(195), who: 'Dave Mitchell', what: 'QC signed off' }] }));

  jobs.push(newJob({ vehicle: vIn(21), type: 'LOLER', date: T, bay: 'Bay 3', fitterId: f3.id, status: 'in_bay',
    estHours: 1, order: 1,
    audit: [{ at: ago(200), who: 'Office', what: 'Job card created' }, { at: ago(150), who: 'Office', what: 'Moved to Bay 3' }] }));

  jobs.push(newJob({ vehicle: vIn(3), type: 'PMI', date: T, bay: 'Bay 3', fitterId: f3.id, status: 'booked',
    estHours: 1.5, order: 2, priority: 'high',
    notes: 'PMI is overdue, operator asked us to fit it in today.' }));

  jobs.push(newJob({ vehicle: vIn(16), type: 'MOT prep', date: T, bay: 'Bay 5 MOT', fitterId: f3.id, status: 'booked', estHours: 2, order: 3 }));

  /* Sam: defect waiting on parts, service, workshop duties */
  jobs.push(newJob({ vehicle: vIn(9), type: 'Defect', date: T, bay: 'Bay 4', fitterId: f4.id, status: 'waiting_parts',
    estHours: 1, order: 0,
    notes: 'Driver reported the vehicle dropping on the nearside. Air bag split. VOR until the part lands.',
    parts: [{ name: 'Air bag', partNo: 'SUS-3402', qty: 1, cost: 132 }],
    clockOns: [clockAgo(f4.id, 200, 75)],
    audit: [{ at: ago(215), who: 'Office', what: 'Job card created' },
      { at: ago(200), who: f4.name, what: 'Clocked on' },
      { at: ago(125), who: f4.name, what: 'Reported VOR: air bag split, part on order' }] }));

  jobs.push(newJob({ vehicle: vIn(25), type: 'Service', date: T, bay: 'Bay 4', fitterId: f4.id, status: 'booked', estHours: 2, order: 1 }));
  jobs.push(newJob({ vehicle: null, operatorId: '', type: 'Workshop duties', date: T, bay: '', fitterId: f4.id, status: 'booked', estHours: 1, order: 2 }));

  /* a roadside callout and a collection, phoned in this morning and not on anyone's day yet */
  jobs.push(newJob({ vehicle: vIn(29), type: 'Roadside callout', date: T, bay: 'Mobile van', fitterId: '', status: 'booked',
    estHours: 2.5, priority: 'high',
    notes: 'Broken down on the A23 at Purley. Reported as no air build up.',
    audit: [{ at: ago(85), who: 'Office', what: 'Job card created from a phone call' }] }));

  /* a breakdown call out on its way (6 Dec): Lee accepted it and is driving there, the office sees him on the map */
  (function () {
    var b0 = { lat: 51.3925, lng: -0.1135 }, pt = { lat: 51.3378, lng: -0.1142 }, trail = [], k;
    for (k = 0; k <= 8; k++) {
      var f = k / 12, w = Math.sin(k * 1.3) * 0.0012;
      trail.push({ lat: Math.round((b0.lat + (pt.lat - b0.lat) * f) * 1e5) / 1e5, lng: Math.round((b0.lng + (pt.lng - b0.lng) * f + w) * 1e5) / 1e5, acc: 12, at: ago(18 - k * 2) });
    }
    var bj = newJob({ vehicle: vIn(22), type: 'Breakdown', date: T, bay: '', fitterId: f3.id, status: 'in_progress', estHours: 2.5, order: -1, priority: 'high', source: 'Breakdown',
      notes: 'Breakdown: no air build up, red warning on the dash. At the A23 Brighton Road, Purley',
      clockOns: [{ fitterId: f3.id, start: ago(18), end: '' }],
      audit: [{ at: ago(26), who: 'Office', what: 'Breakdown call out sent to ' + f3.name + ', urgent' }, { at: ago(24), who: f3.name, what: 'Breakdown accepted' },
        { at: ago(18), who: f3.name, what: 'Breakdown: on my way' }] });
    bj.breakdown = { loc: 'A23 Brighton Road, Purley, by the garage', lat: pt.lat, lng: pt.lng, place: 'A23 Brighton Road, Purley', postcode: '', how: 'pin', miles: 3.8,
      cName: 'Jo Fleetdesk', cPhone: '01632 960555', dName: 'Kev', dPhone: '07700 900321', fault: 'No air build up, red warning on the dash. Parked up on the hard shoulder.' };
    bj.bdSteps = { sent: { at: ago(26), by: 'Office' }, accepted: { at: ago(24), by: f3.name }, onway: { at: ago(18), by: f3.name }, gps: 'on' };
    bj.bdTrail = trail; bj.bdSeen = trail[trail.length - 1]; bj.bdDemo = true;
    jobs.push(bj);
  })();

  jobs.push(newJob({ vehicle: vIn(14), type: 'Collection / delivery', date: T, bay: 'Mobile van', fitterId: '', status: 'booked', estHours: 1 }));

  /* unassigned, waiting to be planned */
  jobs.push(newJob({ vehicle: vIn(8), type: 'Repair', date: T, bay: '', fitterId: '', status: 'booked', estHours: 2,
    notes: 'Tipping body creeping down under load. Suspect ram seals.' }));
  jobs.push(newJob({ vehicle: vIn(20), type: 'Defect', date: T, bay: '', fitterId: '', status: 'booked', estHours: 1,
    source: 'Driver check', notes: 'Driver check: offside rear marker lamp out.' }));

  /* ---------------- booked ahead, some already planned to a fitter ---------------- */
  var ahead = [
    [1, 'PMI', 2, f1.id, 0], [1, 'Service', 10, f2.id, 0], [1, 'Repair', 13, f2.id, 1],
    [1, 'MOT prep', 16, '', null], [2, 'PMI', 22, f3.id, 0], [2, 'LOLER', 24, '', null],
    [3, 'PMI', 5, '', null], [3, 'Service', 19, '', null], [4, 'PMI', 28, '', null],
    [6, 'MOT prep', 1, '', null], [7, 'PMI', 12, '', null], [8, 'Service', 23, '', null]
  ];
  ahead.forEach(function (a) {
    jobs.push(newJob({
      vehicle: vehicles[a[2]], type: a[1], date: WS.day(a[0]), bay: '',
      fitterId: a[3], order: a[4] == null ? 99 : a[4], status: 'booked'
    }));
  });

  /* ---------------- driver walkaround checks ---------------- */
  var checks = [];
  function makeCheck(dr, v, dayN, defectItem, severity) {
    var date = WS.day(dayN);
    var sections = WS.WALKAROUND.map(function (sec) {
      return {
        id: sec.id, name: sec.name,
        items: sec.items.map(function (nm) {
          return { name: nm, state: defectItem === nm ? 'D' : 'S', note: defectItem === nm ? severity.note : '', photo: '' };
        })
      };
    });
    return {
      id: 'ck' + (checks.length + 1), driverId: dr.id, vehicleId: v.id, operatorId: v.operatorId,
      date: date, at: dayN === 0 ? ago(int(60, 240)) : WS.at(date, 6, int(10, 55)),
      odometer: v.odometer, sections: sections,
      defects: defectItem ? [{ item: defectItem, note: severity.note, severity: severity.level, photo: '' }] : [],
      nilDefect: !defectItem, jobId: '', seen: dayN < 0,
      location: pick(['Croydon depot', 'Beddington Lane', 'Mitcham yard', 'Purley Way'])
    };
  }
  drivers.forEach(function (dr, i) {
    var v = vehicles.filter(function (x) { return x.id === dr.vehicleId; })[0] || vehicles[i];
    for (var d = -5; d <= -1; d++) {
      if (WS.parse(WS.day(d)).getDay() === 0) continue;
      checks.push(makeCheck(dr, v, d, null, null));
    }
  });
  /* today: most nil defect, two with something found, two not done yet */
  drivers.forEach(function (dr, i) {
    var v = vehicles.filter(function (x) { return x.id === dr.vehicleId; })[0] || vehicles[i];
    if (i === 3 || i === 6) return;   // these two have not checked in yet
    if (i === 2) {
      checks.push(makeCheck(dr, v, 0, 'Lights and indicators', { level: 'Dangerous', note: 'Offside rear marker lamp not working and the lens is cracked.' }));
    } else if (i === 5) {
      checks.push(makeCheck(dr, v, 0, 'Fuel and oil leaks', { level: 'Advisory', note: 'Small oil drip under the gearbox after standing overnight.' }));
    } else {
      checks.push(makeCheck(dr, v, 0, null, null));
    }
  });

  /* ---------------- quotes ---------------- */
  var quotes = [
    { id: 'q1', no: 'QT-2041', operatorId: 'o1', vehicleId: vehicles[2].id, date: WS.day(-3),
      title: 'Skip gear ram reseal and hose replacement',
      lines: [
        { kind: 'Labour', desc: 'Strip, reseal both tipping rams, refit and test', qty: 6, unit: 78 },
        { kind: 'Part', desc: 'Tipping ram seal kit', qty: 2, unit: 185 },
        { kind: 'Part', desc: 'Hydraulic hose', qty: 2, unit: 80 }
      ], status: 'Sent', sentAt: WS.at(WS.day(-3), 14, 10), decidedAt: '' },
    { id: 'q2', no: 'QT-2042', operatorId: 'o5', vehicleId: vehicles[26].id, date: WS.day(-6),
      title: 'Full brake overhaul, drive and trailer axles',
      lines: [
        { kind: 'Labour', desc: 'Brake overhaul, four axles', qty: 9, unit: 74.1 },
        { kind: 'Part', desc: 'Brake shoe set', qty: 4, unit: 177.5 },
        { kind: 'Part', desc: 'Brake chamber', qty: 2, unit: 140 }
      ], status: 'Accepted', sentAt: WS.at(WS.day(-6), 9, 30), decidedAt: WS.at(WS.day(-5), 8, 15) },
    { id: 'q3', no: 'QT-2043', operatorId: 'o3', vehicleId: vehicles[16].id, date: WS.day(-1),
      title: 'Tail lift LOLER rectification',
      lines: [
        { kind: 'Labour', desc: 'Replace worn pivot pins and bushes', qty: 3.5, unit: 78 },
        { kind: 'Part', desc: 'Pin and bush kit', qty: 1, unit: 164 }
      ], status: 'Draft', sentAt: '', decidedAt: '' }
  ];

  /* ---------------- extra work authorisations ---------------- */
  var approvals = [
    { id: 'a1', jobId: '', operatorId: 'o4', vehicleId: vehicles[18].id,
      raisedBy: 'Marek Nowak', raisedAt: ago(165),
      title: 'Nearside front brake discs below limit',
      detail: 'Both nearside front discs are scored past the wear groove and the pads are down to 3 mm. It will not pass a brake test like this.',
      estHours: 2.5, parts: [{ name: 'Brake disc', qty: 2, cost: 128 }, { name: 'Brake pad set', qty: 1, cost: 96 }],
      photos: [], status: 'Sent', sentAt: ago(150), decidedAt: '', decidedBy: '', channel: 'WhatsApp and email' }
  ];

  /* ---------------- purchase orders ---------------- */
  var pos = [
    { id: 'po1', no: 'PO-3310', supplierId: 's3', date: WS.day(-1), status: 'Ordered',
      lines: [{ stockId: 'p6', name: 'Brake chamber', qty: 2, cost: 112 }], expected: WS.day(1), received: '' },
    { id: 'po2', no: 'PO-3311', supplierId: 's1', date: WS.day(-2), status: 'Ordered',
      lines: [{ stockId: 'p21', name: 'Air bag', qty: 2, cost: 132 }], expected: WS.day(0), received: '' },
    { id: 'po3', no: 'PO-3309', supplierId: 's2', date: WS.day(-6), status: 'Received',
      lines: [{ stockId: 'p10', name: 'Wiper blade pair', qty: 6, cost: 18 }, { stockId: 'p12', name: 'Bulb set', qty: 10, cost: 9.5 }],
      expected: WS.day(-5), received: WS.at(WS.day(-5), 10, 20) }
  ];
  stock.filter(function (s) { return s.id === 'p6'; })[0].onOrder = 2;
  stock.filter(function (s) { return s.id === 'p21'; })[0].onOrder = 2;

  /* ---------------- supplier bills, money out ----------------
     What the workshop owes its own suppliers: parts, tyres, oil, test fees and
     subcontract work. A fixed list dated off today, so nothing above changes.
     supplier, their ref, type, what for, raised (days from today), terms (days), net, paid (days from today) */
  var bills = [
    [suppliers[0].name, 'INV-208841', 'Parts', 'Brake chambers, air bags and filters', -41, 30, 1284.60, -13],
    ['Fleet Lubricants Ltd', 'FL-10398', 'Oil and fluids', 'Gear oil, grease and screen wash', -48, 14, 392.10, -36],
    ['Truck & Trailer Parts Ltd', 'TTP-55812', 'Parts', 'Clutch kit and slave cylinder for a hook loader', -34, 30, 942.18, -6],
    ['Liftsafe Examinations', 'LS-5520', 'Subcontract', 'LOLER thorough examinations, 5 skip loaders', -45, 30, 725.00, null],
    [suppliers[3].name, 'T-77120', 'Tyres', '6 drive tyres fitted, 2 casings credited', -27, 30, 2316.00, null],
    ['Fleet Lubricants Ltd', 'FL-10442', 'Oil and fluids', '205 litre drum of 10W-40 and an AdBlue IBC', -22, 14, 868.50, null],
    ['County Test Centre', 'ATF-3391', 'Test fees', 'Annual tests on 4 vehicles, DVSA fee and lane hire', -19, 7, 612.00, -15],
    [suppliers[1].name, 'TF-91873', 'Parts', 'Bulbs, wiper blades, fuses and cable ties', -16, 30, 214.37, null],
    ['Hydraulic Hose Services', 'HHS-4410', 'Subcontract', 'Hook loader ram hoses made up on site', -12, 30, 486.00, null],
    [suppliers[2].name, 'DP-660914', 'Parts', 'EBS modulator and ECU, warranty claim to follow', -9, 30, 1792.40, null],
    ['Tacho Calibration Centre', 'TC-1187', 'Subcontract', 'Two tachograph calibrations, 2 year checks', -7, 14, 340.00, null],
    ['Truck & Trailer Parts Ltd', 'TTP-56107', 'Parts', 'Brake discs and pads, 3 axle sets', -5, 30, 1138.92, null],
    ['Greenway Oil Recovery', 'GOR-2208', 'Waste and disposal', 'Waste oil and used filter collection', -3, 30, 145.00, null],
    [suppliers[3].name, 'T-77341', 'Tyres', 'Puncture call out and 2 steer tyres', -2, 30, 1064.00, null],
    ['County Test Centre', 'ATF-3420', 'Test fees', 'Annual tests on 3 vehicles', -1, 7, 459.00, null]
  ].map(function (b, i) {
    var bvat = Math.round(b[6] * settings.vat) / 100;
    return {
      id: 'b' + (i + 1), supplier: b[0], ref: b[1], type: b[2], detail: b[3],
      date: WS.day(b[4]), due: WS.day(b[4] + b[5]),
      net: b[6], vat: bvat, total: Math.round((b[6] + bvat) * 100) / 100,
      paid: b[7] == null ? '' : WS.at(WS.day(b[7]), 10, 0)
    };
  });

  /* ---------------- notifications sent out ---------------- */
  var notifications = [
    { id: 'n1', at: ago(150), to: 'Lisa Hammond, Boroughs Waste Services', channel: 'WhatsApp and email',
      subject: 'Extra work needs your OK', body: 'We have found something on ' + vehicles[18].reg + ' that needs your authorisation before we carry on. Photos and a price are on your portal.', kind: 'approval' },
    { id: 'n2', at: ago(420), to: 'Gary Wills, Thameside Skips Ltd', channel: 'SMS',
      subject: 'Vehicle ready', body: vehicles[6].reg + ' has passed its safety inspection and is ready for collection.', kind: 'ready' },
    { id: 'n3', at: WS.at(WS.day(-1), 16, 40), to: 'Priya Shah, Hanworth Haulage', channel: 'Email',
      subject: 'PMI due in 14 days', body: 'Three of your vehicles have a safety inspection due in the next two weeks. Reply to book them in.', kind: 'reminder' }
  ];

  /* ---------------- day clocks, for fitter pay ----------------
     Clock in and clock out at the start and end of each day, for the last ten weeks,
     so every pay period has hours in it. On their own random sequence, so nothing
     above changes. A normal day is about 8 hours after a half hour for lunch, some
     days run late, the odd day is off, and Saturdays are mornings. */
  var rc = WS.rng(20261113);
  var cint = function (lo, hi) { return lo + Math.floor(rc() * (hi - lo + 1)); };
  var dayClocks = [];
  var nowMs = Date.now();
  function stampAdd(dayStr, h, m, addMins) {
    return WS.stampOf(new Date(new Date(WS.at(dayStr, h, m)).getTime() + addMins * 60000));
  }
  for (var cdo = -364; cdo <= -92; cdo++) {   // the older months: a normal day for each fitter, so pay and margin are there
    var cdayo = WS.day(cdo), cdowo = WS.parse(cdayo).getDay();
    if (cdowo === 0 || cdowo === 6) continue;
    settings.fitters.slice(0, 4).forEach(function (f) {
      if (ro() < 0.04) return;   // a day off
      var smo = 5 * oint(3, 8);
      dayClocks.push({ fitterId: f.id, date: cdayo, start: WS.at(cdayo, 7, smo), end: stampAdd(cdayo, 7, smo, 510 - 5 * oint(0, 3)) });
    });
  }
  for (var cd = -91; cd <= 0; cd++) {
    var cday = WS.day(cd), cdow = WS.parse(cday).getDay();
    if (cdow === 0) continue;
    settings.fitters.forEach(function (f) {
      var mine = [];
      jobs.forEach(function (j) {
        (j.clockOns || []).forEach(function (c) { if (c.fitterId === f.id && c.start.slice(0, 10) === cday) mine.push(c); });
      });
      var roll = rc(), sm = 5 * cint(3, 8), start, end;
      if (cdow === 6) {
        // Saturday mornings: the mobile fitter most weeks, the foreman every other week
        var sat = (f.id === 'f1' && Math.floor(-cd / 7) % 2 === 0) || mine.length;
        if (!sat) return;
        start = WS.at(cday, 7, sm);
        end = stampAdd(cday, 7, sm, 60 * 4 + 5 * cint(0, 8));
      } else {
        if (!mine.length && roll < 0.04) return;      // a day off
        var late = rc() < (f.id === 'f4' ? 0.08 : 0.22);
        start = WS.at(cday, 7, sm);
        end = stampAdd(cday, 7, sm, late ? 510 + 15 * cint(4, 10) : 510 - 5 * cint(0, 3));
      }
      // the gate clock always covers the job clock ons
      mine.forEach(function (c) {
        if (c.start < start) start = WS.stampOf(new Date(new Date(c.start).getTime() - 10 * 60000));
        if (c.end && c.end > end) end = WS.stampOf(new Date(new Date(c.end).getTime() + 10 * 60000));
      });
      if (cd === 0) {
        if (new Date(start).getTime() > nowMs) return;  // not in yet
        end = '';                                         // still on site
      }
      dayClocks.push({ fitterId: f.id, date: cday, start: start, end: end });
    });
  }

  /* the third working day from today is fully booked, so the portal calendar shows a Full day */
  var fullDay = T, wd = 0;
  while (wd < 3) { fullDay = WS.day(WS.daysBetween(T, fullDay) + 1); var dw = WS.parse(fullDay).getDay(); if (dw !== 0 && dw !== 6) wd++; }
  var lorries = vehicles.filter(function (v) { return !/trailer/i.test(v.type); });
  settings.fitters.forEach(function (f, fi) {
    ['Service', 'Repair', 'MOT prep', 'Service'].forEach(function (t, k) {
      var fv = lorries[(fi * 4 + k * 3 + 5) % lorries.length];
      jobs.push(newJob({ vehicle: fv, type: t, date: fullDay, bay: settings.bays[fi], fitterId: f.id, status: 'booked', estHours: 2, order: k }));
    });
  });

  /* one lorry with its PMI due in 2 days, not booked in and no reminder sent yet,
     so the start-up and the urgent pop up have something real to point at */
  var soonV = vehicles.filter(function (v) {
    return v.operatorId === 'o1' && !/trailer/i.test(v.type) && !jobs.some(function (j) { return j.vehicleId === v.id && j.status !== 'done'; });
  })[0];
  if (soonV) { soonV.nextPmi = WS.day(2); soonV.lastPmi = WS.day(2 - soonV.pmiWeeks * 7); }

  return {
    v: 1,
    settings: settings,
    operators: operators,
    suppliers: suppliers,
    vehicles: vehicles,
    drivers: drivers,
    jobs: jobs,
    invoices: invoices,
    quotes: quotes,
    approvals: approvals,
    stock: stock,
    pos: pos,
    bills: bills,
    prices: [
      { id: 'pr_si2', section: 'Safety inspection', name: '2 axle', price: 150, unit: 'each' }, { id: 'pr_si3', section: 'Safety inspection', name: '3 axle', price: 170, unit: 'each' },
      { id: 'pr_si4', section: 'Safety inspection', name: '4 axle', price: 190, unit: 'each' }, { id: 'pr_sit', section: 'Safety inspection', name: 'Trailer', price: 135, unit: 'each' },
      { id: 'pr_mot', section: 'MOT inspection', name: '2, 3, 4 axle', price: 175, unit: 'each' }, { id: 'pr_mott2', section: 'MOT inspection', name: 'Trailer 2 axle', price: 115, unit: 'each' },
      { id: 'pr_mott3', section: 'MOT inspection', name: 'Trailer 3 axle +', price: 135, unit: 'each' },
      { id: 'pr_call', section: 'Breakdown service', name: 'Call out inc 1st hour', price: 120, unit: 'each' }, { id: 'pr_mile', section: 'Other services', name: 'Mileage', price: 0.6, unit: 'mile' },
      { id: 'pr_bt', section: 'Other services', name: 'Brake test', price: 25, unit: 'axle' }, { id: 'pr_hla', section: 'Other services', name: 'Headlight alignment', price: 35, unit: 'each' },
      { id: 'pr_sc', section: 'Other services', name: 'Steam clean (chassis and cab)', price: 130, unit: 'each' }, { id: 'pr_oil', section: 'Other services', name: 'Engine oil', price: 5.4, unit: 'litre' },
      { id: 'pr_od', section: 'Other services', name: 'Oil disposal', price: 11.5, unit: 'each' }
    ],
    customer_prices: [{ id: 'cp1', priceId: 'pr_si2', operatorId: 'o4', price: 140 }],
    checks: checks,
    campaigns: campaigns,
    library: library,
    notifications: notifications,
    dayClocks: dayClocks,
    payExtras: {},
    paySent: [],
    template: WS.INSPECTION_TEMPLATE,
    walkaround: WS.WALKAROUND,
    seededAt: new Date().toISOString(),
    rev: 1
  };
};

window.WS = WS;

/* Work not billed yet (Money): a few realistic lines so the screen shows what it finds. All made up.
   Other with a reg in the note (time nobody can bill), Workshop maintenance with a reg, clinic at a site with no customer
   picked, and an invoice for fewer hours than were clocked. Done jobs with no invoice are already in the seed. */
(function () {
  var seed0 = WS.seed;
  function at(d, hm) { return d + 'T' + hm + ':00'; }
  WS.seed = function () {
    var s = seed0.apply(this, arguments);
    try {
      var F = s.settings.fitters || [], used = {};
      /* a weekday in the last fortnight when the technician has no day logged and a gap with no job clock, len minutes long */
      function gap(f, d, len) {
        var cl = [];
        s.jobs.forEach(function (j) { (j.clockOns || []).forEach(function (c) { if (c.fitterId === f.id && c.start && String(c.start).slice(0, 10) === d) cl.push([new Date(c.start).getTime(), c.end ? new Date(c.end).getTime() : Date.now()]); }); });
        for (var m = 7 * 60; m + len <= 17 * 60; m += 15) {
          var a = new Date(d + 'T' + String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0') + ':00').getTime(), b = a + len * 60000;
          if (!cl.some(function (c) { return c[0] < b && c[1] > a; })) return m;
        }
        return -1;
      }
      function hhmm(m) { return String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0'); }
      function slot(skip, len) {
        for (var n = 1; n <= 12; n++) {
          var d = WS.day(-n), w = WS.parse(d).getDay(); if (w === 0 || w === 6) continue;
          for (var k = 0; k < F.length; k++) {
            var f = F[(k + skip) % F.length];
            if (used[f.id + d] || (f.dayLog || []).some(function (e) { return e.date === d; })) continue;
            var m = gap(f, d, len); if (m < 0) continue;
            used[f.id + d] = 1; return { f: f, d: d, s: hhmm(m), e: hhmm(m + len) };
          }
        }
        return null;
      }
      var lorry = s.vehicles.filter(function (v) { return !/trailer/i.test(v.type) && v.operatorId; });
      function put(x, st) { x.f.dayLog = (x.f.dayLog || []).concat([{ date: x.d, on: at(x.d, '07:00'), off: at(x.d, '17:00'), st: st }]); }
      var a = slot(0, 165), b = slot(1, 150), c = slot(2, 270);
      if (a && lorry[3]) put(a, [{ k: 'other', start: at(a.d, a.s), end: at(a.d, a.e), note: 'Air leak on ' + lorry[3].reg.toLowerCase() + ', replaced the brake chamber' }]);
      if (b && lorry[7]) put(b, [{ k: 'maint', start: at(b.d, b.s), end: at(b.d, b.e), note: 'Mirror arm and wing ' + lorry[7].reg }]);
      s.settings.clinicSites = ['Hilltop Haulage yard', 'Riverside depot'];
      s.settings.clinicFrom = WS.day(-13);
      if (c) put(c, [{ k: 'clinic', start: at(c.d, c.s), end: at(c.d, c.e), note: 'Riverside depot' }]);
      /* an invoice for fewer hours than were clocked: 1.5h off its labour */
      var since = WS.day(-13), rateOf = function (op) { var o = s.operators.filter(function (x) { return x.id === op; })[0]; return +(o && o.labourRate) || +s.settings.labourRate || 0; };
      var inv = s.invoices.filter(function (i) {
        var j = s.jobs.filter(function (j) { return j.id === i.jobId; })[0];
        if (!j || i.date < since || (i.priceLines || []).length || !(i.hours >= 3)) return false;
        return true;
      }).sort(function (x, y) { return y.date.localeCompare(x.date); })[0];
      if (inv) {
        var r = +inv.rate || rateOf(inv.operatorId), h = Math.round((inv.hours - 1.5) * 100) / 100, r2 = function (n) { return Math.round(n * 100) / 100; };
        inv.hours = h; inv.labour = r2(h * r);
        var op = s.operators.filter(function (x) { return x.id === inv.operatorId; })[0] || {}, gross = r2(inv.labour + (+inv.partsNet || 0)), disc = Math.round(gross * (+op.discount || 0)) / 100;
        inv.discount = disc; inv.net = r2(gross - disc); inv.vat = r2(inv.net * (+s.settings.vat || 20) / 100); inv.total = r2(inv.net + inv.vat);
      }
      /* Money not invoiced (11 Dec): a write-up over the time clocked on its line, extra work sent for approval and never
         answered on a finished job, and work held on a job with no fitter */
      var recent = WS.day(-10), f0 = F[0];
      var qcj = s.jobs.filter(function (j) { return j.status === 'qc' && !j.invoiceId && j.vehicleId && j.operatorId && (j.date || '') >= recent; })[0];
      if (qcj && f0) {
        var ins = qcj.inspection && qcj.inspection.sections ? JSON.parse(JSON.stringify(qcj.inspection)) : { sections: [] };
        if (!ins.sections.length) ins.sections.push({ name: 'Lamps', items: [] });
        ins.sections[0].items = (ins.sections[0].items || []).concat([{ name: 'Marker lamps', state: 'D', note: 'Offside lens cracked', fix: 'Replaced marker lamp and lens 1.5h', rectBy: f0.name, rectAt: at(qcj.date, '15:00') }]);
        qcj.inspection = ins;
      }
      var dj = s.jobs.filter(function (j) { return j.status === 'done' && !j.invoiceId && j.vehicleId && j.operatorId && (j.date || '') >= recent; })[0];
      if (dj) s.approvals.push({ id: 'a_nisample', jobId: dj.id, operatorId: dj.operatorId, vehicleId: dj.vehicleId, raisedBy: 'Office', raisedAt: at(dj.date, '11:00'),
        title: 'Nearside rear spring bush worn, replace', detail: '', estHours: 6, parts: [], photos: [], status: 'Sent', sentAt: at(dj.date, '11:05'), decidedAt: '', decidedBy: '', channel: 'email' });
      var bj = s.jobs.filter(function (j) { return j.status === 'booked' && !j.invoiceId && j.vehicleId && j.operatorId && (j.date || '') >= recent && (j.date || '') <= WS.day(0); })[0];
      var hd = slot(3, 120);
      if (bj && hd) {
        bj.fitterId = '';
        bj.tasks = (bj.tasks || []).concat([{ id: 'ni_t1', text: 'Brakes binding', done: true, fix: 'Freed off and adjusted the brakes', by: hd.f.name }]);
        bj.clockOns = (bj.clockOns || []).concat([{ id: 'ni_c1', fitterId: hd.f.id, start: at(hd.d, hd.s), end: at(hd.d, hd.e) }]);
        put(hd, []);
      }
    } catch (e) { console.warn('unbilled sample', e); }
    return s;
  };
})();
