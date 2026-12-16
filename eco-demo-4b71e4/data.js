/* Eco-Cycle demo: sample data only. Every supplier, customer and lead here is made up for the demo.
   Dates are relative to today so the demo always looks live. Phone numbers use the 07700 900 range Ofcom keeps for drama. */
(function () {
  function range(area, a, b) { var o = []; for (var i = a; i <= b; i++) o.push(area + i); return o; }
  var SERVICES = {
    skip:       { name: 'Skip hire',         short: 'Skip',        icon: 'skip',     unit: 'skip',       markup: 0.33, ewc: '17 09 04', waste: 'Mixed construction and demolition waste' },
    grab:       { name: 'Grab hire',         short: 'Grab',        icon: 'truck',    unit: 'load',       markup: 0.24, ewc: '17 05 04', waste: 'Soil and stones' },
    muck:       { name: 'Grab hire',         short: 'Grab',        icon: 'truck',    unit: 'load',       markup: 0.24, ewc: '17 05 04', waste: 'Soil and stones', hide: true },   /* muck away is a grab job: nothing uses this now */
    welfare:    { name: 'Welfare unit',      short: 'Welfare',     icon: 'home',     unit: 'week',       markup: 0.34 },
    container:  { name: 'Storage container', short: 'Container',   icon: 'archive',  unit: 'week',       markup: 0.35 },
    toilet:     { name: 'Site toilet',       short: 'Toilet',      icon: 'droplet',  unit: 'week',       markup: 0.40 },
    fencing:    { name: 'Heras fencing',     short: 'Fencing',     icon: 'fence',    unit: 'panel/week', markup: 0.35, hide: true },
    sweeper:    { name: 'Road sweeper',      short: 'Sweeper',     icon: 'brush',    unit: 'hour',       markup: 0.25, hide: true },
    concrete:   { name: 'Readymix concrete', short: 'Concrete',    icon: 'truck',    unit: 'm3',         markup: 0.16 },
    aggregates: { name: 'Aggregates',        short: 'Aggregates',  icon: 'stack',    unit: 'load',       markup: 0.20 },
    plant:      { name: 'Plant hire',        short: 'Plant',       icon: 'backhoe',  unit: 'week',       markup: 0.28, hide: true }
  };

  /* Eco-Cycle work through partners all over the country. Every partner here is made up. */
  var NW_SKIP = { 2: 112, 4: 150, 6: 180, 8: 205, 10: 240, 12: 265, 14: 290, 16: 315, 20: 265, 30: 295, 35: 308, 40: 320 };
  var SUPPLIERS = [
    { id: 's1', recov: 94, hireDays: 14, weekRate: 25, name: 'Mersey Valley Skips', contact: 'Sarah', phone: '07700 900141', base: 'Warrington', services: ['skip'],
      areas: ['WA', 'L', 'PR', 'WN', 'CH'], rates: { skip: NW_SKIP, roroT: 85 },
      resp: 14, onTime: 97, wtn: 99, jobs: 61, cbdu: 'CBDU418027', licExp: 640, preferred: true },
    { id: 's13', pref: 'email', recov: 88, hireDays: 28, weekRate: 25, name: 'Brookvale Skip Hire', contact: 'Gav', phone: '07700 900162', base: 'Stoke-on-Trent', services: ['skip'],
      areas: ['WA', 'CW', 'ST', 'B', 'WS', 'CV'],
      rates: { skip: { 2: 107, 4: 145, 6: 172, 8: 195, 10: 232, 12: 255, 14: 280, 16: 305, 20: 268, 30: 298, 35: 310, 40: 325 }, roroT: 88 },
      resp: 35, onTime: 91, wtn: 84, jobs: 38, cbdu: 'CBDU377415', licExp: 410 },
    { id: 's3', pref: 'email', recov: 86, hireDays: 28, weekRate: 25, name: 'Yarebank Waste', contact: 'Martin', phone: '07700 900118', base: 'Norwich', services: ['skip'],
      areas: ['NR', 'IP', 'PE'],
      rates: { skip: { 2: 117, 4: 155, 6: 185, 8: 210, 10: 245, 12: 270, 14: 295, 16: 320, 20: 280, 30: 310, 35: 325, 40: 340 }, roroT: 90 },
      resp: 41, onTime: 88, wtn: 81, jobs: 44, cbdu: 'CBDU402891', licExp: 410 },
    { id: 's2', recov: 97, hireDays: 14, weekRate: 25, name: 'Northway Grab and Haulage', contact: 'Dean', phone: '07700 900127', base: 'Wigan', services: ['grab', 'aggregates'],
      areas: ['WA', 'WN', 'L', 'M', 'PR', 'CH', 'LS', 'WF', 'NR', 'PE'], rates: { grab: 275, aggregates: 360 },
      resp: 22, onTime: 95, wtn: 96, jobs: 52, cbdu: 'CBDU355960', licExp: 820, preferred: true },
    { id: 's4', name: 'Cabinline Site Hire', contact: 'Jo', phone: '07700 900133', base: 'Manchester', services: ['welfare', 'container', 'toilet'],
      areas: ['M', 'WA', 'L', 'PR', 'WN', 'LS', 'B', 'NR', 'PE', 'SE', 'E'], rates: { welfare: { week: 145, del: 180 }, container: { week: 28, del: 95 }, toilet: { week: 22, del: 45 }, fencing: { week: 1.4, del: 85 } },
      resp: 30, onTime: 96, wtn: null, jobs: 27, cbdu: 'n/a (no waste)', licExp: null },
    { id: 's5', pref: 'email', name: 'Kestrel Readymix', contact: 'Phil', phone: '07700 900149', base: 'Preston', services: ['concrete', 'aggregates'],
      areas: ['PR', 'L', 'WA', 'WN', 'M', 'CH', 'BL'], rates: { concrete: { m3: 118, part: 60 }, aggregates: 375 },
      resp: 26, onTime: 93, wtn: null, jobs: 19, cbdu: 'n/a (supply only)', licExp: null },
    { id: 's6', pref: 'email', name: 'Haldane Aggregates and Concrete', contact: 'Rachel', phone: '07700 900156', base: 'Wolverhampton', services: ['aggregates', 'concrete'],
      areas: ['B', 'WV', 'WS', 'DY', 'CV', 'ST'], rates: { aggregates: 350, concrete: { m3: 122, part: 65 } },
      resp: 19, onTime: 98, wtn: null, jobs: 23, cbdu: 'n/a (supply only)', licExp: null },
    { id: 's12', pref: 'email', name: 'Greystone Aggregates', contact: 'Kev', phone: '07700 900171', base: 'Buxton', services: ['aggregates'],
      areas: ['L', 'WA', 'M', 'SK', 'LS', 'B', 'NR', 'PE', 'PR', 'WN', 'CH', 'ST'], rates: { aggregates: 340 },
      resp: 48, onTime: 90, wtn: null, jobs: 11, cbdu: 'n/a (supply only)', licExp: null },
    { id: 's7', recov: 92, hireDays: 28, weekRate: 25, name: 'Riverlight Skips', contact: 'Ray', phone: '07700 900184', base: 'Barking', services: ['skip'],
      areas: ['E', 'N', 'SE', 'IG', 'RM', 'EC'], rates: { skip: { 2: 202, 4: 240, 6: 280, 8: 320, 10: 360, 12: 395, 14: 430, 16: 460 } },
      resp: 18, onTime: 94, wtn: 95, jobs: 22, cbdu: 'CBDU288140', licExp: 290 },
    { id: 's8', recov: 95, hireDays: 14, weekRate: 25, name: 'Ashvale Grab Hire', contact: 'Dev', phone: '07700 900190', base: 'Croydon', services: ['grab'],
      areas: ['SW', 'W', 'SE', 'CR', 'KT', 'E'], rates: { grab: 330 },
      resp: 33, onTime: 92, wtn: 90, jobs: 9, cbdu: 'CBDU301877', licExp: 700 },
    { id: 's9', recov: 90, hireDays: 14, weekRate: 25, name: 'Tamebridge Skips', contact: 'Paula', phone: '07700 900115', base: 'Walsall', services: ['skip', 'grab'],
      areas: ['B', 'WS', 'WV', 'DY', 'CV'], rates: { skip: { 2: 137, 4: 175, 6: 210, 8: 255, 10: 290, 12: 320, 14: 350, 16: 380 }, grab: 300 },
      resp: 24, onTime: 93, wtn: 92, jobs: 14, cbdu: 'CBDU366502', licExp: 455 },
    { id: 's10', recov: 93, hireDays: 28, weekRate: 25, name: 'Edgecroft Grab and Skip', contact: 'Shaun', phone: '07700 900122', base: 'Oldham', services: ['skip', 'grab'],
      areas: ['M', 'SK', 'OL', 'BL', 'WN'], rates: { skip: { 2: 132, 4: 170, 6: 205, 8: 245, 10: 280, 12: 310, 14: 340, 16: 370 }, grab: 290 },
      resp: 21, onTime: 95, wtn: 94, jobs: 12, cbdu: 'CBDU349918', licExp: 980 },
    { id: 's11', pref: 'email', recov: 89, hireDays: 14, weekRate: 25, name: 'Dockrell Skips', contact: 'Carl', phone: '07700 900137', base: 'Bootle', services: ['skip'],
      areas: ['L', 'CH', 'WA', 'PR'], rates: { skip: { 2: 127, 4: 165, 6: 198, 8: 235, 10: 270, 12: 300, 14: 330, 16: 360 } },
      resp: 52, onTime: 89, wtn: 86, jobs: 8, cbdu: 'CBDU412360', licExp: 21 },
    /* Yorkshire, so a Leeds quote has two partners to choose between */
    { id: 's14', recov: 93, hireDays: 14, weekRate: 25, name: 'Aireside Skips', contact: 'Nina', phone: '07700 900146', base: 'Leeds', services: ['skip'],
      areas: ['LS', 'WF', 'BD', 'HD', 'HG'], rates: { skip: { 2: 122, 4: 160, 6: 192, 8: 220, 10: 255, 12: 280, 14: 305, 16: 330, 20: 275, 30: 305, 35: 318, 40: 330 }, roroT: 86 },
      resp: 16, onTime: 97, wtn: 96, jobs: 31, cbdu: 'CBDU377214', licExp: 510 },
    { id: 's15', recov: 90, hireDays: 14, weekRate: 25, name: 'Calderway Grab and Skip', contact: 'Dean', phone: '07700 900152', base: 'Wakefield', services: ['skip', 'grab'],
      areas: ['LS', 'WF', 'HD', 'S'], rates: { skip: { 2: 130, 4: 168, 6: 198, 8: 228, 10: 262, 12: 290, 14: 318, 16: 345 }, grab: 295 },
      resp: 41, onTime: 90, wtn: 88, jobs: 7, cbdu: 'CBDU390566', licExp: 365 },
    /* two that are not good: slow to confirm, often late, dear. They show in red and amber so the good ones stand out */
    { id: 's16', pref: 'email', recov: 70, hireDays: 14, weekRate: 35, name: 'Redgate Skip and Grab', contact: 'Terry', phone: '07700 900196', base: 'St Helens', services: ['skip', 'grab'],
      areas: ['WA', 'L', 'WN', 'PR'], rates: { skip: { 2: 147, 4: 185, 6: 220, 8: 250, 10: 290, 12: 320, 14: 350, 16: 380, 20: 262, 30: 292, 35: 305, 40: 320 }, roroT: 85, grab: 340 },
      resp: 240, onTime: 32, wtn: 41, jobs: 6, cbdu: 'CBDU412688', licExp: 120 },
    { id: 's17', pref: 'email', recov: 84, hireDays: 14, weekRate: 30, name: 'Marshside Waste Services', contact: 'Steve', phone: '07700 900203', base: 'Runcorn', services: ['skip', 'grab'],
      areas: ['WA', 'L', 'CH'], rates: { skip: { 2: 162, 4: 200, 6: 235, 8: 265, 10: 300, 12: 330, 14: 360, 16: 390, 20: 272, 30: 302, 35: 316, 40: 330 }, roroT: 88, grab: 395 },
      resp: 95, onTime: 78, wtn: 76, jobs: 14, cbdu: 'CBDU397215', licExp: 260 }
  ];

  var CUSTOMERS = [
    { id: 'c1', limit: 60000, swapDays: 9, name: 'Whitlow Groundworks', contact: 'Craig Whitlow', first: 'Craig', phone: '07700 900211', email: 'craig@whitlowgroundworks.co.uk', type: 'Groundworks', terms: '30 day account', owner: 'ben',
      sites: [{ name: 'Sankey Valley plots, Great Sankey', pc: 'WA5 3AB' }, { name: 'Callands phase 2, Warrington', pc: 'WA5 9TS' }] },
    { id: 'c2', limit: 50000, swapDays: 7, name: 'Thornfield Homes', contact: 'Kate Morrow', first: 'Kate', phone: '07700 900224', email: 'kate@thornfieldhomes.co.uk', type: 'Developer', terms: '30 day account', owner: 'ben',
      sites: [{ name: 'Thorpe End site, Plumstead Road', pc: 'NR13 5BT' }, { name: 'Hellesdon plots', pc: 'NR6 5RF' }] },
    { id: 'c3', limit: 10000, name: 'Brennan and Hale Civils', contact: 'Steve Hale', first: 'Steve', phone: '07700 900236', email: 'steve@brennanhale.co.uk', type: 'Civils', terms: '30 day account', owner: 'ben',
      sites: [{ name: 'Coventry Road compound', pc: 'B26 3QJ' }] },
    { id: 'c4', limit: 0, name: 'N. Askew Builders', contact: 'Neil Askew', first: 'Neil', phone: '07700 900245', email: 'neil@askewbuilders.co.uk', type: 'General builder', terms: 'Card on order', owner: 'ben',
      sites: [{ name: 'Marine Drive, Southport', pc: 'PR8 1RX' }, { name: 'Birkdale extension', pc: 'PR8 4AB' }] },
    { id: 'c5', limit: 30000, name: 'Ashdown Fit-Out', contact: 'Priya Desai', first: 'Priya', phone: '07700 900252', email: 'priya@ashdownfitout.co.uk', type: 'Fit-out', terms: '30 day account', owner: 'ben',
      sites: [{ name: 'Surrey Quays Road', pc: 'SE16 7LL' }] },
    { id: 'c6', limit: 90000, name: 'Ledsham Developments', contact: 'Nathan Ledsham', first: 'Nathan', phone: '07700 900263', email: 'nathan@ledshamdev.co.uk', type: 'Regional developer', terms: '30 day account', owner: 'ben',
      sites: [{ name: 'Plot 4, Garforth', pc: 'LS25 1AB' }, { name: 'Kippax phase 2', pc: 'LS25 7HQ' }] },
    { id: 'c7', limit: 25000, name: 'Fernbank Landscapes', contact: 'Holly Barker', first: 'Holly', phone: '07700 900271', email: 'holly@fernbanklandscapes.co.uk', type: 'Landscaping', terms: '30 day account', owner: 'sam',
      sites: [{ name: 'Formby dunes site', pc: 'L37 2EF' }] },
    { id: 'c8', limit: 8000, name: 'Corley Roofing', contact: 'Lewis Corley', first: 'Lewis', phone: '07700 900283', email: 'lewis@corleyroofing.co.uk', type: 'Roofing', terms: '30 day account', owner: 'sam',
      sites: [{ name: 'Kings Heath job', pc: 'B14 7AB' }] },
    { id: 'c9', limit: 0, name: 'Halden Construction', contact: 'Matt Ellison', first: 'Matt', phone: '07700 900294', email: 'matt@haldenconstruction.co.uk', type: 'General builder', terms: 'Card on order', owner: 'sam',
      sites: [{ name: 'Salford Quays refurb', pc: 'M50 3AZ' }] },
    { id: 'c10', limit: 20000, name: 'Marsh Lane Builders', contact: 'Chris Hughes', first: 'Chris', phone: '07700 900298', email: 'chris@marshlanebuilders.co.uk', type: 'General builder', terms: '30 day account', owner: 'sam',
      sites: [{ name: 'Crosby terrace', pc: 'L23 5SE' }] },
    /* gone quiet: used to order every month, nothing in over 30 days (v3.js QUIETW) */
    { id: 'c11', limit: 15000, name: 'Seaforth Scaffolding', contact: 'Dean Price', first: 'Dean', phone: '07700 900311', email: 'dean@seaforthscaffolding.co.uk', type: 'Scaffolding', terms: '30 day account', owner: 'tyler',
      sites: [{ name: 'Crosby yard', pc: 'L23 0RQ' }] },
    { id: 'c12', limit: 10000, name: 'Ainsdale Driveways', contact: 'Megan Lloyd', first: 'Megan', phone: '07700 900322', email: 'megan@ainsdaledriveways.co.uk', type: 'Driveways', terms: '30 day account', owner: 'tyler',
      sites: [{ name: 'Ainsdale depot', pc: 'PR8 3LT' }] },
    { id: 'c13', limit: 8000, name: 'Birkdale Joinery', contact: 'Rob Kenyon', first: 'Rob', phone: '07700 900333', email: 'rob@birkdalejoinery.co.uk', type: 'Joinery', terms: '30 day account', owner: 'sam',
      sites: [{ name: 'Birkdale workshop', pc: 'PR8 4AB' }] }
  ];
  /* The rest of the book: smaller accounts across the country, so no handful of customers is the whole business (Master Chat 7 Dec). Made up. */
  (function () {
    var P = ['Haddon', 'Kirkby', 'Stretford', 'Pendle', 'Ashby', 'Calder', 'Moorside', 'Weaver', 'Lyme', 'Hale', 'Brindley', 'Oakfield', 'Rowan', 'Fenwick', 'Darley', 'Sutton', 'Wyre', 'Holme', 'Kestle', 'Bramley', 'Thorne', 'Ellis', 'Garside', 'Hartley', 'Iveson', 'Jessop', 'Kemble', 'Lister', 'Marlow', 'Norbury', 'Orrell', 'Pickford', 'Quayle', 'Radley', 'Selby', 'Thwaite', 'Upton', 'Varley', 'Walsh', 'Yates', 'Ainsworth', 'Barlow', 'Croft', 'Dewhurst', 'Eccleston', 'Fairclough', 'Gorton', 'Haworth', 'Ingham', 'Kenyon', 'Lowe', 'Moss', 'Nuttall', 'Pilling', 'Rigby'];
    var T = [['Groundworks', 'Groundworks'], ['Builders', 'General builder'], ['Roofing', 'Roofing'], ['Civils', 'Civils'], ['Landscapes', 'Landscaping'], ['Homes', 'Developer'], ['Plastering', 'Plastering'], ['Drainage', 'Drainage'], ['Demolition', 'Demolition'], ['Interiors', 'Fit-out'], ['Brickwork', 'Brickwork'], ['Construction', 'General builder']];
    var F = ['Adam', 'Beth', 'Carl', 'Dan', 'Emma', 'Gary', 'Helen', 'Ian', 'Jade', 'Kev', 'Liam', 'Mark', 'Nina', 'Owen', 'Paul', 'Rachel', 'Scott', 'Tom', 'Vicky', 'Wayne'];
    var PC = ['WA4 2PQ', 'L9 7AL', 'PR2 3RD', 'WN3 4JT', 'CH2 1BG', 'M14 5TP', 'SK4 3EF', 'OL9 6HN', 'BL3 2DW', 'LS10 1QR', 'WF1 2SY', 'HD2 1PL', 'S8 0RT', 'B12 9QD', 'WS2 8PA', 'CV6 5LE', 'DN4 5HX', 'LE4 6FG', 'NG7 2RD', 'SE15 2NG', 'CR0 3RL', 'KT1 2DJ', 'ST4 2EX', 'DY1 4PQ', 'WV2 4AL', 'L36 9TF', 'PR7 1DS', 'M33 7YA', 'LS28 6AU', 'HU8 9TY'];
    for (var i = 0; i < 55; i++) {
      var n = P[i % P.length], t = T[(i * 7) % T.length], f = F[(i * 3) % F.length], pc = PC[(i * 11) % PC.length], d = (n + t[0]).toLowerCase().replace(/[^a-z]/g, '');
      var card = i % 6 === 5, w = [3, 3, 2, 2, 3, 3, 2, 2, 3, 2, 3][i % 11];
      CUSTOMERS.push({ id: 'c' + (20 + i), limit: card ? 0 : [5000, 8000, 10000, 15000, 20000][i % 5], name: n + ' ' + t[0], contact: f + ' ' + P[(i * 5 + 13) % P.length], first: f, phone: '07700 9004' + ('0' + i).slice(-2), email: f.toLowerCase() + '@' + d + '.co.uk',
        type: t[1], terms: card ? 'Card on order' : '30 day account', owner: i % 3 === 0 ? 'sam' : 'ben', w: [w, i % 4 === 0 ? 3 + (i % 7) : 0],
        sites: [{ name: n + ' ' + ['yard', 'depot', 'site', 'plots'][i % 4] + ', ' + pc.split(' ')[0], pc: pc }] });
    }
    /* one account with a short name people type (run-through 7 Dec, item 6) */
    CUSTOMERS.forEach(function (c) { if (c.id === 'c21') { c.name = 'MDA Construction Services'; c.email = c.first.toLowerCase() + '@mdaconstruction.co.uk'; c.sites[0] = { name: 'MDA yard, Warrington', pc: 'WA4 2PQ' }; } });
  })();

  function job(id, cust, site, svc, size, qty, sup, cost, sell, status, day, wtn, extra) {
    var j = { id: id, cust: cust, site: site, svc: svc, size: size, qty: qty || 1, sup: sup, cost: cost, sell: sell, status: status, day: day,
      wtn: wtn, log: [], owner: 'ben' };
    if (extra) for (var k in extra) j[k] = extra[k];
    return j;
  }
  var JOBS = [
    job('ECO-29026', 'c8', 0, 'skip', 6, 1, 's9', 210, 280, 'onhire', -17, 'received', { permit: true }),
    job('ECO-29028', 'c10', 0, 'skip', 8, 1, 's11', 235, 310, 'onhire', -11, 'received'),
    job('ECO-29030', 'c6', 0, 'skip', 12, 1, 's14', 280, 355, 'done', -12, 'received'),
    job('ECO-29031', 'c6', 0, 'skip', 8, 1, 's14', 220, 280, 'done', -9, 'received'),
    job('ECO-29032', 'c6', 0, 'skip', 12, 1, 's15', 275, 340, 'done', -7, 'received'),   /* the sofa came back in this skip (Nicola's additional charge, PO 455379) */
    job('ECO-29033', 'c6', 0, 'skip', 12, 1, 's14', 280, 355, 'exchange', -3, 'received', { exDay: 1 }),
    job('ECO-29034', 'c6', 1, 'welfare', null, 1, 's4', 905, 1210, 'onhire', -10, null, { weeks: 5 }),
    job('ECO-29035', 'c6', 0, 'grab', null, 1, 's2', 320, 390, 'done', -5, 'received'),
    job('ECO-29036', 'c5', 0, 'skip', 8, 1, 's7', 320, 425, 'done', -6, 'received', { t: 4.1, permit: true }),
    job('ECO-29037', 'c3', 0, 'skip', 20, 1, 's13', 268, 335, 'onhire', -4, 'received'),
    job('ECO-29038', 'c4', 0, 'skip', 6, 1, 's1', 180, 240, 'collection', -2, 'received', { colDay: 1 }),
    job('ECO-29039', 'c2', 0, 'skip', 8, 1, 's3', 210, 280, 'onhire', -6, 'received'),
    job('ECO-29040', 'c7', 0, 'toilet', null, 2, 's4', 309, 432, 'onhire', -14, null, { weeks: 6 }),
    job('ECO-29041', 'c1', 0, 'skip', 8, 1, 's1', 205, 275, 'onhire', -5, 'received'),
    job('ECO-29042', 'c8', 0, 'skip', 8, 1, 's9', 255, 340, 'confirmed', 1, 'pending'),
    job('ECO-29043', 'c4', 1, 'skip', 12, 1, 's1', 265, 350, 'confirmed', 0, 'pending'),
    job('ECO-29044', 'c9', 0, 'skip', 8, 1, 's10', 245, 325, 'onhire', 0, 'received', { permit: true }),
    job('ECO-29045', 'c2', 1, 'skip', 8, 1, 's3', 210, 280, 'booked', 2, 'pending', { bookedMins: 190 }),
    job('ECO-29046', 'c3', 0, 'concrete', null, 1, 's6', 769, 895, 'confirmed', 1, null, { m3: 6, mix: 'C30', ctype: 'readymix' }),
    job('ECO-29047', 'c10', 0, 'skip', 8, 1, 's11', 235, 310, 'booked', 1, 'pending', { bookedMins: 52, permit: true }),
    job('ECO-29048', 'c1', 1, 'grab', null, 1, 's2', 275, 340, 'booked', 3, 'pending', { bookedMins: 95 }),
    /* a full day today and the next working day, so the live jobs sheet looks like a real Monday */
    job('ECO-29022', 'c1', 1, 'skip', 6, 1, 's1', 180, 240, 'collection', -9, 'received', { colDay: 0, eta: '3 to 5' }),
    job('ECO-29024', 'c2', 1, 'skip', 8, 1, 's3', 210, 280, 'exchange', -6, 'received', { exDay: 0, eta: '3 to 5' }),
    job('ECO-29049', 'c1', 0, 'skip', 8, 1, 's1', 205, 275, 'onhire', 0, 'pending', { eta: '7 to 8:30', note: 'Drop by the site cabin' }),
    job('ECO-29050', 'c2', 0, 'grab', null, 1, 's2', 275, 340, 'confirmed', 0, 'pending', { eta: 'PM (12 to 4)' }),
    job('ECO-29051', 'c6', 1, 'skip', 12, 1, 's14', 280, 355, 'confirmed', 0, 'pending', { eta: 'PM (12 to 4)', note: 'Gate code 2580' }),
    job('ECO-29052', 'c3', 0, 'skip', 16, 1, 's13', 305, 405, 'confirmed', 0, 'pending', { eta: 'AM (8 to 12)' }),
    job('ECO-29053', 'c5', 0, 'skip', 8, 1, 's7', 320, 425, 'confirmed', 0, 'pending', { eta: 'PM (12 to 4)', permit: true }),
    job('ECO-29054', 'c7', 0, 'aggregates', null, 1, 's2', 360, 430, 'confirmed', 0, null, { eta: 'PM (12 to 4)' }),
    job('ECO-29023', 'c3', 0, 'skip', 12, 1, 's13', 255, 340, 'collection', -8, 'received', { colDay: 1, eta: 'AM (8 to 12)' }),
    job('ECO-29055', 'c4', 0, 'skip', 8, 1, 's1', 205, 275, 'confirmed', 1, 'pending', { eta: '7 to 8:30' }),
    job('ECO-29056', 'c6', 0, 'grab', null, 2, 's2', 640, 780, 'confirmed', 1, 'pending', { eta: 'AM (8 to 12)' }),
    job('ECO-29057', 'c1', 0, 'toilet', null, 1, 's4', 133, 185, 'confirmed', 1, null, { weeks: 4, eta: 'AM (8 to 12)' }),
    job('ECO-29058', 'c9', 0, 'skip', 6, 1, 's10', 215, 285, 'confirmed', 1, 'pending', { eta: 'PM (12 to 4)', permit: true }),
    /* the rest of today and tomorrow, so the day looks like Eco-Cycle's */
    job('ECO-29059', 'c6', 1, 'grab', null, 2, 's2', 640, 780, 'confirmed', 0, 'pending', { eta: 'AM (8 to 12)' }),
    job('ECO-29060', 'c6', 0, 'aggregates', null, 2, 's2', 720, 900, 'confirmed', 0, null, { eta: 'AM (8 to 12)', prod: 't1', aform: 'loose' }),
    job('ECO-29061', 'c1', 1, 'skip', 12, 1, 's1', 265, 350, 'confirmed', 1, 'pending', { eta: '7 to 8:30' }),   /* booked for today, moved to tomorrow by mistake: the audit story (x-staff.js) */
    job('ECO-29062', 'c1', 0, 'concrete', null, 1, 's5', 743, 860, 'confirmed', 0, null, { eta: 'AM (8 to 12)', m3: 6, mix: 'C30', ctype: 'readymix' }),
    job('ECO-29063', 'c2', 0, 'skip', 8, 1, 's3', 210, 280, 'booked', 0, 'pending', { eta: 'PM (12 to 4)', bookedMins: 140 }),
    job('ECO-29064', 'c5', 0, 'skip', 6, 1, 's7', 280, 375, 'confirmed', 0, 'pending', { eta: 'AM (8 to 12)', permit: true }),
    job('ECO-29065', 'c10', 0, 'aggregates', null, 6, 's2', 342, 425, 'confirmed', 0, null, { eta: 'PM (12 to 4)', prod: 'sharp', aform: 'bags' }),
    job('ECO-29066', 'c8', 0, 'grab', null, 1, 's9', 300, 375, 'confirmed', 0, 'pending', { eta: 'AM (8 to 12)' }),
    job('ECO-29067', 'c9', 0, 'skip', 8, 1, 's10', 245, 325, 'confirmed', 0, 'pending', { eta: 'PM (12 to 4)', permit: true }),
    job('ECO-29068', 'c6', 0, 'skip', 16, 1, 's14', 330, 420, 'confirmed', 1, 'pending', { eta: '7 to 8:30' }),
    job('ECO-29069', 'c2', 1, 'grab', null, 1, 's2', 275, 345, 'confirmed', 1, 'pending', { eta: 'AM (8 to 12)' }),
    job('ECO-29070', 'c4', 1, 'skip', 8, 1, 's1', 205, 275, 'confirmed', 1, 'pending', { eta: 'AM (8 to 12)' }),
    job('ECO-29071', 'c7', 0, 'aggregates', null, 1, 's2', 439, 545, 'confirmed', 1, null, { eta: 'PM (12 to 4)', prod: 'top', aform: 'loose' }),
    job('ECO-29072', 'c1', 0, 'grab', null, 3, 's2', 960, 1200, 'confirmed', 1, 'pending', { eta: 'AM (8 to 12)' }),
    job('ECO-29073', 'c5', 0, 'grab', null, 1, 's8', 330, 410, 'confirmed', 1, 'pending', { eta: '7 to 8:30' })
  ];
  JOBS.forEach(function (j) { if (j.cust === 'c7' || j.cust === 'c8' || j.cust === 'c9' || j.cust === 'c10') j.owner = 'sam'; });

  var QUOTES = [
    { id: 'Q-2218', cust: 'c3', desc: '20 yard RoRo, Coventry Road', sell: 335, cost: 268, status: 'won', day: -6, job: 'ECO-29037', owner: 'ben' },
    { id: 'Q-2221', cust: 'c8', desc: 'Grab lorry, 4 loads of soil, Kings Heath', sell: 1700, cost: 1380, status: 'sent', day: -3, owner: 'sam' },
    { id: 'Q-2223', lead: 'l2', desc: '2 x 8 yard skips, monthly account', sell: 560, cost: 410, status: 'lost', day: -5, owner: 'sam', lostWhy: 'Went with their usual firm' },
    { id: 'Q-2224', cust: 'c6', desc: 'Grab lorry, 6 loads of clay, Plot 4 Garforth', sell: 1650, cost: 1260, status: 'lost', day: -7, owner: 'tyler', lostWhy: 'Job put back to the spring' },
    { id: 'Q-2225', cust: 'c5', desc: '16 yard skip, Surrey Quays Road', sell: 610, cost: 460, status: 'lost', day: -8, owner: 'ben', lostWhy: 'Price, went direct' },
    { id: 'Q-2226', lead: 'l5', desc: 'Grab hire, 2 loads, Stockport', sell: 690, cost: 550, status: 'lost', day: -9, owner: 'sam', lostWhy: 'Price' },
    { id: 'Q-2227', cust: 'c9', desc: '8 yard skip, Salford Quays', sell: 325, cost: 245, status: 'won', day: -1, job: 'ECO-29044', owner: 'sam' },
    { id: 'Q-2228', cust: 'c7', desc: '2 x 6 yard skips, Formby dunes', sell: 480, cost: 360, status: 'sent', day: -4, owner: 'sam' },
    { id: 'Q-2229', cust: 'c2', desc: '8 yard skip, Hellesdon', sell: 280, cost: 210, status: 'won', day: -1, job: 'ECO-29045', owner: 'ben' },
    { id: 'Q-2232', cust: 'c2', desc: '3 x 8 yard skips, Hellesdon, December', sell: 840, cost: 630, status: 'sent', day: -1, owner: 'ben', sup: 's3' },
    { id: 'Q-2230', cust: 'c10', desc: '8 yard skip, Crosby', sell: 310, cost: 235, status: 'won', day: 0, job: 'ECO-29047', owner: 'tyler' },
    { id: 'Q-2231', cust: 'c1', desc: '2 x 12 yard skips, Callands phase 2', sell: 640, cost: 480, status: 'sent', day: -2, owner: 'tyler' }
  ];

  var INVOICES = [
    { id: 'INV-52201', cust: 'c6', amount: 635, issued: -20, due: 10, status: 'paid', paidDay: -4, jobs: ['ECO-29030', 'ECO-29031'] },
    { id: 'INV-52203', cust: 'c5', amount: 425, issued: -6, due: 24, status: 'unpaid', jobs: ['ECO-29036'] },
    { id: 'INV-52204', cust: 'c3', amount: 12340, issued: -42, due: -12, status: 'unpaid', jobs: [] },
    { id: 'INV-52205', cust: 'c4', amount: 2190, issued: -15, due: -15, status: 'paid', paidDay: -15, jobs: [] },
    { id: 'INV-52206', cust: 'c6', amount: 1940, issued: -34, due: -4, status: 'unpaid', jobs: ['ECO-29032', 'ECO-29035', 'ECO-29034'] },
    { id: 'INV-52207', cust: 'c2', amount: 7704, issued: -25, due: 5, status: 'unpaid', jobs: [] },
    { id: 'INV-52208', cust: 'c7', amount: 9600, issued: -35, due: -5, status: 'unpaid', jobs: [] },
    { id: 'INV-52209', cust: 'c1', amount: 11850, issued: -10, due: 20, status: 'unpaid', jobs: [] },
    { id: 'INV-52210', cust: 'c8', amount: 6400, issued: -49, due: -19, status: 'unpaid', jobs: [] },
    { id: 'INV-52211', cust: 'c9', amount: 325, issued: 0, due: 0, status: 'unpaid', jobs: ['ECO-29044'] }
  ];

  /* the rest of the ledger at Eco-Cycle's size: account invoices not yet due, so nobody new goes on hold */
  [['c1', 8450, -26, 4], ['c1', 12300, -18, 12], ['c1', 9870, -9, 21], ['c1', 6240, -3, 27], ['c2', 9350, -22, 8], ['c2', 7980, -14, 16], ['c2', 11420, -5, 25],
   ['c5', 6780, -19, 11], ['c5', 8920, -7, 23], ['c6', 14200, -27, 3], ['c6', 18650, -16, 14], ['c6', 9980, -10, 20], ['c6', 12760, -2, 28], ['c7', 4350, -6, 24],
   ['c10', 5640, -20, 10], ['c10', 7215, -8, 22]].forEach(function (x, i) { INVOICES.push({ id: 'INV-' + (52212 + i), cust: x[0], amount: x[1], issued: x[2], due: x[3], status: 'unpaid', jobs: [] }); });

  var BILLS = [
    { id: 'RL-88412', sup: 's7', job: 'ECO-29036', expected: 320, billed: 355, status: 'query', note: 'Overweight, 4.1 tonnes. Recharge Ashdown Fit-Out?' },
    { id: 'MV-2291', sup: 's1', job: 'ECO-29041', expected: 205, billed: 205, status: 'matched' },
    { id: 'NW-1180', sup: 's2', job: 'ECO-29035', expected: 320, billed: 320, status: 'matched' },
    { id: 'AS-7734', sup: 's14', job: 'ECO-29031', expected: 220, billed: 220, status: 'matched' },
    { id: 'BV-0417', sup: 's13', job: 'ECO-29037', expected: 268, billed: 268, status: 'matched' }
  ];

  var LEADS = [
    { id: 'l1', company: 'Prescott and Rowe Builders', contact: 'Hannah Prescott', area: 'Wigan WN5', type: 'General builder', source: 'Website', stage: 'new', value: 1800, next: 0, nextWhat: 'Send quote for a 12 yard skip', last: 0, lastWhat: 'Website enquiry' },
    { id: 'l2', company: 'Brayfield Groundworks', contact: 'Craig Brayfield', area: 'St Helens WA9', type: 'Groundworks', source: 'LinkedIn', stage: 'contacted', value: 2400, next: 3, nextWhat: 'Ring about their next site', last: -5, lastWhat: 'Lost Q-2223, went with their usual firm' },
    { id: 'l3', company: 'Fennick Homes', contact: 'Laura Fennick', area: 'Chester CH4', type: 'Developer', source: 'Cold call', stage: 'contacted', value: 4200, next: -2, nextWhat: 'Call back about 3 sites', last: -5, lastWhat: 'Call, asked for price list' },
    { id: 'l4', company: 'Mardle Civils', contact: 'Ian Mardle', area: 'Wakefield WF2', type: 'Civils', source: 'Referral', stage: 'trial', value: 3100, next: 2, nextWhat: 'Check first job went well', last: -1, lastWhat: 'First job booked' },
    { id: 'l5', company: 'Quillan Roofing', contact: 'Rhys Quillan', area: 'Stockport SK4', type: 'Roofing', source: 'Website', stage: 'contacted', value: 900, next: 5, nextWhat: 'Check in after the price', last: -9, lastWhat: 'Lost Q-2226 on price' },
    { id: 'l6', company: 'Pennant Fit-Out', contact: 'Zoe Pennant', area: 'London SE1', type: 'Fit-out', source: 'LinkedIn', stage: 'contacted', value: 1500, next: 1, nextWhat: 'Send intro pack', last: -3, lastWhat: 'LinkedIn chat' },
    { id: 'l7', company: 'Tarrant and Lowe Landscapes', contact: 'Matt Lowe', area: 'Ormskirk L39', type: 'Landscaping', source: 'Cold call', stage: 'new', value: 700, next: 0, nextWhat: 'First call', last: null, lastWhat: '' },
    { id: 'l8', company: 'Kelling Developments', contact: 'Nick Kelling', area: 'Norwich NR4', type: 'Developer', source: 'Referral', stage: 'won', value: 3800, next: 5, nextWhat: 'Account review', last: -6, lastWhat: 'Account opened' },
    { id: 'l9', company: 'Oakmere Builders', contact: 'Steve Oakes', area: 'Preston PR2', type: 'General builder', source: 'Cold call', stage: 'contacted', value: 1100, next: 0, nextWhat: 'Call back after 2pm', last: -1, lastWhat: 'Call, busy' },
    { id: 'l10', company: 'Rendle Groundworks', contact: 'Gary Rendle', area: 'Leeds LS11', type: 'Groundworks', source: 'LinkedIn', stage: 'new', value: 2600, next: 1, nextWhat: 'Connect and message', last: null, lastWhat: '' },
    { id: 'l11', company: 'Brentmoor Homes', contact: 'Claire Brent', area: 'Warrington WA4', type: 'Developer', source: 'Website', stage: 'quoted', value: 3300, next: 1, nextWhat: 'Chase quote', last: -2, lastWhat: 'Quote sent' },
    { id: 'l12', company: 'Sallow Roofing', contact: 'Dean Sallow', area: 'Birmingham B30', type: 'Roofing', source: 'Cold call', stage: 'won', value: 800, next: 7, nextWhat: 'Monthly check in', last: -9, lastWhat: 'First order' }
  ];

  function m(dir, text, mins, extra) { var o = { dir: dir, text: text, mins: mins }; if (extra) for (var k in extra) o[k] = extra[k]; return o; }
  var THREADS = [
    { id: 't1', party: { type: 'customer', id: 'c1' }, ch: 'wa', unread: true, scn: { kind: 'exchange', job: 'ECO-29041' },
      msgs: [m('out', 'Morning Craig, Mersey Valley are dropping the 8 yarder at Sankey Valley before 10. Cheers, Tyler', 7210, { by: 'Tyler' }),
             m('in', 'Morning Tyler, can you swap the 8 yarder at Sankey Valley tomorrow? its full to the brim', 18)] },
    { id: 't2', party: { type: 'supplier', id: 's1' }, ch: 'email', unread: true, subject: 'Delivered ECO-29043 Birkdale', scn: { kind: 'wtn', job: 'ECO-29043' },
      msgs: [m('in', 'Hi Ben,\n\n12 yard dropped at the Birkdale extension at 08:40, on the drive as asked. Waste transfer note attached.\n\nThanks, Sarah\nMersey Valley Skips', 26, { att: [{ n: 'WTN-ECO-29043.pdf', t: 'wtn' }, { n: 'delivered-birkdale.jpg', t: 'photo' }] })] },
    { id: 't3', party: { type: 'lead', id: 'l1' }, ch: 'web', unread: true, subject: 'Request Quote, eco-cyclewaste.co.uk', scn: { kind: 'parse', owner: 'ben' },
      form: { 'Full Name': 'Hannah Prescott', 'Company Name': 'Prescott and Rowe Builders', 'Your Email': 'hannah@prescottandrowe.co.uk', Telephone: '07700 900302', 'Your Postcode': 'WN5 8AB', 'Came from': 'eco-cyclewaste.co.uk, Skip Hire page' },
      msgs: [m('in', 'Looking for a 12 yard skip for a 6 week job starting next Monday. What\'s the cost, please?', 3)] },
    { id: 't4', party: { type: 'supplier', id: 's3' }, ch: 'wa', unread: true, scn: { kind: 'reschedule', job: 'ECO-29045' },
      msgs: [m('out', 'Hi Martin, 8yd builders skip for Thornfield Homes, Hellesdon plots NR6 5RF, {WDN:2} AM please. On the drive. Ref ECO-29045. Thanks, Ben (Eco-Cycle)', 190, { by: 'Ben' }),
             m('in', 'Ben cant do {WDN:2} for Thornfield NR6 now, driver off. {WDN:3} first thing ok?', 41)] },
    { id: 't5', party: { type: 'customer', id: 'c5' }, ch: 'wa', unread: true, scn: { kind: 'parse' },
      msgs: [m('in', 'Hi Ben price for a 6 yard skip SE16 7LL this Friday please, will have to go on the road outside', 52)] },
    { id: 't6', party: { type: 'customer', id: 'c2' }, ch: 'email', unread: false, subject: 'Remittance advice INV-52207', scn: { kind: 'paid', inv: 'INV-52207' },
      msgs: [m('in', 'Hello,\n\nPlease find attached remittance for INV-52207, £9,244.80 paid by BACS today.\n\nKind regards\nAccounts, Thornfield Homes', 70, { att: [{ n: 'Remittance-INV-52207.pdf', t: 'doc' }] })] },
    { id: 't7', party: { type: 'supplier', id: 's2' }, ch: 'wa', unread: false, scn: { kind: 'confirm', job: 'ECO-29048' },
      msgs: [m('out', 'Hi Dean, grab lorry for Whitlow Groundworks, Callands phase 2, Warrington WA5 9TS, {WDN:3} 8am please. Ref ECO-29048. Thanks, Tyler (Eco-Cycle)', 95, { by: 'Tyler' }),
             m('in', 'Grab booked {WDN:3} 8am for Whitlow at Callands, Warrington, driver will ring 30 min before', 85)] },
    { id: 't8', party: { type: 'customer', id: 'c6' }, ch: 'email', unread: true, subject: 'WTNs for Plot 4 Garforth', scn: { kind: 'pack', site: 0 },
      msgs: [m('in', 'Hi Tyler,\n\nThe client\'s QS wants every waste transfer note for Plot 4 for the last month before they sign off the valuation. Can you send them over today?\n\nCheers, Nathan', 110)] },
    { id: 't9', party: { type: 'customer', id: 'c8' }, ch: 'wa', unread: false, scn: { kind: 'parse', owner: 'sam' },
      msgs: [m('in', 'how much for muck away B14 7AB, 3 loads Monday', 150)] },
    { id: 't10', party: { type: 'supplier', id: 's7' }, ch: 'email', unread: false, subject: 'Invoice RL-88412 for ECO-29036', scn: { kind: 'bill', bill: 'RL-88412' },
      msgs: [m('in', 'Invoice attached for the SE16 8 yard (your ref ECO-29036). Includes £35.00 overweight, came in at 4.1t.\n\nRay, Riverlight Skips', 180, { att: [{ n: 'RL-88412.pdf', t: 'doc' }, { n: 'weighbridge-ticket.jpg', t: 'photo' }] })] },
    { id: 't11', party: { type: 'customer', id: 'c9' }, ch: 'wa', unread: false, scn: { kind: 'none', job: 'ECO-29044' },
      msgs: [m('out', 'Hi Matt, Edgecroft are dropping your 8 yarder at Salford Quays this morning. Cheers, {BDE} (Eco-Cycle)', 300, { by: '{BDE}' }),
             m('in', 'cheers mate skips arrived', 220)] },
    { id: 't14', party: { type: 'customer', id: 'c3' }, ch: 'wa', unread: true, scn: { kind: 'parse' },
      msgs: [m('in', 'Ben need another 20 yard roro at Coventry Rd {WDN:2} please', 64)] },
    { id: 't15', party: { type: 'customer', id: 'c6' }, ch: 'wa', unread: true, scn: { kind: 'parse' },
      msgs: [m('in', 'Hi mate, need a grab at Garforth for tomorrow please if possible. Soil and clay. Ideally morning', 12)] },
    { id: 't12', party: { type: 'customer', id: 'c4' }, ch: 'wa', unread: false, done: true,
      msgs: [m('in', 'Can you collect the 6 yarder at Marine Drive tomorrow Ben', 1500),
             m('out', 'No problem Neil, booked with Mersey Valley for tomorrow. Cheers, Ben', 1490, { by: 'Ben' })] },
    { id: 't13', party: { type: 'supplier', id: 's13' }, ch: 'wa', unread: false, done: true,
      msgs: [m('out', 'Hi Gav, still need the WTN for ECO-29037 Coventry Road please. Cheers, Ben (Eco-Cycle)', 1440, { by: 'Auto chase' })] }
  ];

  var LIVE = [
    { at: 9, party: { type: 'customer', id: 'c2' }, ch: 'wa', text: 'Need an 8 yarder at the Thorpe End site Tuesday please, on the drive as usual' },
    { at: 26, party: { type: 'customer', id: 'c4' }, ch: 'wa', voice: 9, text: 'Ben it\'s Neil. Can you get us a grab lorry to the Birkdale job {WDN:2} morning, load of muck to go. Cheers' },
    { at: 46, party: { type: 'newlead', company: 'Blake Extensions', contact: 'Jordan Blake', area: 'Southport PR8' }, ch: 'web', subject: 'Request Quote, eco-cyclewaste.co.uk',
      form: { 'Full Name': 'Jordan Blake', 'Company Name': 'Blake Extensions', 'Your Email': 'jordan@blakeextensions.co.uk', Telephone: '07700 900318', 'Your Postcode': 'PR9 0LA', 'Came from': 'eco-cyclewaste.co.uk, Readymix page' },
      text: '6m3 of C25 concrete for footings Thursday morning. No pump needed, chute is fine.' },
    { at: 68, party: { type: 'supplier', id: 's11' }, ch: 'wa', text: 'Yes 8yd for Marsh Lane L23 confirmed {WDN:1} AM', scn: { kind: 'confirm', job: 'ECO-29047' } },
    { at: 98, party: { type: 'customer', id: 'c7' }, ch: 'email', subject: 'Grab for the Formby site', text: 'Hi there,\n\nCan we get a grab lorry to take clean soil from the Formby site L37 on Monday? How much would that be?\n\nThanks, Holly' }
  ];

  /* Extras the suppliers billed, or that built up, and nobody has recharged yet. */
  var LEAKS = [
    { id: 'L1', type: 'Overweight', job: 'ECO-29036', cost: 35, recharge: 45, bill: 'RL-88412', note: 'Came in at 4.1 tonnes. On Riverlight\'s bill, not on the customer invoice.' },
    { id: 'L2', type: 'Permit', job: 'ECO-29036', cost: 62, recharge: 85, note: 'Council permit paid through Riverlight. Not on the customer invoice.' },
    { id: 'L3', type: 'Waiting time', job: 'ECO-29035', cost: 30, recharge: 40, note: 'Grab kept waiting 35 minutes at Plot 4. First 15 are free.' },
    { id: 'L4', type: 'Wasted journey', job: 'ECO-29031', cost: 60, recharge: 75, note: 'Skip blocked in by a parked car, driver turned away.' },
    { id: 'L5', type: 'Extra hire', job: 'ECO-29026', cost: 50, recharge: 60, note: 'On site past the 14 days included. Tamebridge charge by the week after that.' }
  ];
  var PERMITS = [
    { job: 'ECO-29026', council: 'Birmingham City Council', to: 4, status: 'valid' },
    { job: 'ECO-29044', council: 'Salford City Council', to: 10, status: 'valid' },
    { job: 'ECO-29047', council: 'Sefton Council', to: null, status: 'applied' }
  ];
  var RATECHANGE = { sup: 's3', svc: 'skip', up: 12, fromDay: 8, quotes: ['Q-2232'], status: 'new' };

  /* Twelve full months of sample history plus this month so far, worked out from the demo day so it reads right on any date.
     Full-month sales by calendar month (seasonal), margin about 24 per cent. This month = the full month x working days gone, a touch ahead. */
  var FULL = [268000, 291000, 334000, 352000, 368000, 381000, 394000, 362000, 401000, 418000, 426000, 372000];   /* about £400k a month, his own figure for September */
  var MSHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  function wdIn(y, m, upTo) { var n = 0, last = new Date(y, m + 1, 0).getDate(); for (var d = 1; d <= Math.min(upTo || last, last); d++) { var w = new Date(y, m, d).getDay(); if (w && w !== 6) n++; } return n; }
  function months(T) {
    var o = [], y = T.getFullYear(), m = T.getMonth();
    for (var i = 12; i >= 1; i--) { var d = new Date(y, m - i, 1), r = FULL[d.getMonth()]; o.push({ m: MSHORT[d.getMonth()], rev: r, margin: Math.round(r * (0.236 + ((d.getMonth() * 7) % 5) / 400)) }); }
    var pv = new Date(y, m - 1, 1), done = wdIn(y, m, T.getDate() - 1), cur = Math.round(FULL[pv.getMonth()] * 1.0 * Math.max(done, 0.35) / (wdIn(pv.getFullYear(), pv.getMonth()) || 1) / 10) * 10;   /* a touch ahead of last month's pace */
    o.push({ m: MSHORT[m], rev: cur, margin: Math.round(cur * 0.252), mtd: true });
    return o;
  }
  var WEEKS = [1120, 1580, 1420, 2210, 2640, 2390, 3080, 3420];

  /* partners are booked by email unless they asked for WhatsApp; a few did, so the live jobs show a mix (run-through 7 Dec, item 2) */
  SUPPLIERS.forEach(function (su) { if (!su.email) su.email = 'bookings@' + su.name.toLowerCase().replace(/[^a-z]+/g, '') + '.co.uk';   /* same as the handbook's bookings address (v2.js hb) */ });
  SUPPLIERS.forEach(function (su) { if (!su.pref) su.pref = { s11: 1, s14: 1, s8: 1, s10: 1, s9: 1 }[su.id] ? 'wa' : 'email'; });   /* a mix: most by email, a few on WhatsApp */
  window.SEED = function () {
    return JSON.parse(JSON.stringify({
      services: SERVICES, suppliers: SUPPLIERS, customers: CUSTOMERS, jobs: JOBS, quotes: QUOTES, invoices: INVOICES, bills: BILLS,
      leads: LEADS, threads: THREADS, live: LIVE, leaks: LEAKS, permits: PERMITS, rateChange: RATECHANGE, months: months(window.CS && CS.dayDate ? CS.dayDate(0) : new Date()), weeks: WEEKS,
      sam: { calls: [14, 17, 12, 11, 10], callTarget: 100, emails: 38, linkedin: 22, quotes: 7, accounts: 2 },
      counters: { job: 29074, quote: 2233, inv: 52228, thread: 100, lead: 100 },
      saved: { mins: 186, actions: 31 },
      settings: { theme: 'light', live: true, tone: 'friendly', autoChase: true, chaseMins: 60, wtnDays: 2, outOfHours: true, briefing: true },
      liveIdx: 0, events: [], feed: []
    }));
  };
})();
