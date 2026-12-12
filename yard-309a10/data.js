/* Kestrel Skips demo: sample data only. Every supplier, customer and lead here is made up for the demo.
   Dates are relative to today so the demo always looks live. Phone numbers use the 07700 900 range Ofcom keeps for drama. */
(function () {
    var SERVICES = {
    skip:       { name: 'Skip hire',         short: 'Skip',        icon: 'skip',     unit: 'skip',       markup: 0.33, ewc: '17 09 04', waste: 'Mixed construction and demolition waste' },
    grab:       { name: 'Grab hire',         short: 'Grab',        icon: 'truck',    unit: 'load',       markup: 0.24, ewc: '17 05 04', waste: 'Soil and stones' },
    muck:       { name: 'Muck away',         short: 'Muck away',   icon: 'truck',    unit: 'load',       markup: 0.22, ewc: '17 05 04', waste: 'Soil and stones' },
    welfare:    { name: 'Welfare unit',      short: 'Welfare',     icon: 'home',     unit: 'week',       markup: 0.34 },
    container:  { name: 'Storage container', short: 'Container',   icon: 'archive',  unit: 'week',       markup: 0.35 },
    toilet:     { name: 'Site toilet',       short: 'Toilet',      icon: 'droplet',  unit: 'week',       markup: 0.40 },
    fencing:    { name: 'Heras fencing',     short: 'Fencing',     icon: 'fence',    unit: 'panel/week', markup: 0.35 },
    sweeper:    { name: 'Road sweeper',      short: 'Sweeper',     icon: 'brush',    unit: 'hour',       markup: 0.25 },
    concrete:   { name: 'Readymix concrete', short: 'Concrete',    icon: 'truck',    unit: 'm3',         markup: 0.16 },
    aggregates: { name: 'Aggregates',        short: 'Aggregates',  icon: 'stack',    unit: 'load',       markup: 0.20 },
    plant:      { name: 'Plant hire',        short: 'Plant',       icon: 'backhoe',  unit: 'week',       markup: 0.28 }
  };

  var LOCAL_SKIP = { 4: 210, 6: 250, 8: 290, 10: 330, 12: 365, 14: 395, 16: 425, 20: 520, 40: 690 };
  var SUPPLIERS = [
    { id: 's1', recov: 94, hireDays: 14, weekRate: 25, name: 'Hollin Vale Skips', contact: 'Sarah', phone: '07700 900141', base: 'Addlestone', services: ['skip'],
      areas: ['KT', 'TW', 'GU'], rates: { skip: LOCAL_SKIP },
      resp: 14, onTime: 97, wtn: 99, jobs: 61, cbdu: 'CBDU418027', licExp: 640, preferred: true },
    { id: 's13', pref: 'email', recov: 88, hireDays: 28, weekRate: 25, name: 'Ringway Skip Hire', contact: 'Gav', phone: '07700 900162', base: 'Guildford', services: ['skip'],
      areas: ['GU', 'RH'],
      rates: { skip: { 4: 145, 6: 172, 8: 195, 10: 232, 12: 255, 14: 280, 16: 305, 20: 410, 40: 545 } },
      resp: 35, onTime: 91, wtn: 84, jobs: 38, cbdu: 'CBDU377415', licExp: 38 },
    { id: 's3', pref: 'email', recov: 86, hireDays: 28, weekRate: 25, name: 'Brentlane Waste', contact: 'Martin', phone: '07700 900118', base: 'Farnham', services: ['skip'],
      areas: ['GU', 'RG'],
      rates: { skip: { 4: 155, 6: 185, 8: 210, 10: 245, 12: 270, 14: 295, 16: 320, 20: 430, 40: 575 } },
      resp: 41, onTime: 88, wtn: 81, jobs: 44, cbdu: 'CBDU402891', licExp: 410 },
    { id: 's2', recov: 97, hireDays: 14, weekRate: 25, name: 'Westreach Grab and Haulage', contact: 'Dean', phone: '07700 900127', base: 'Chertsey', services: ['grab', 'muck', 'aggregates'],
      areas: ['KT', 'GU', 'TW'], rates: { grab: 275, muck: 320, aggregates: 360 },
      resp: 22, onTime: 95, wtn: 96, jobs: 52, cbdu: 'CBDU355960', licExp: 820, preferred: true },
    { id: 's4', recov: 91, hireDays: 14, weekRate: 25, name: 'Ashdale Skips', contact: 'Jo', phone: '07700 900133', base: 'Dorking', services: ['skip'],
      areas: ['RH', 'KT'], rates: { skip: { 4: 160, 6: 190, 8: 220, 10: 255, 12: 280, 14: 305, 16: 330 } },
      resp: 30, onTime: 96, wtn: 93, jobs: 27, cbdu: 'CBDU384120', licExp: 430 },
    { id: 's5', pref: 'email', recov: 96, hireDays: 14, weekRate: 25, name: 'Kingsmere Haulage', contact: 'Phil', phone: '07700 900149', base: 'Camberley', services: ['muck'],
      areas: ['GU', 'RG'], rates: { muck: 360 },
      resp: 26, onTime: 93, wtn: 91, jobs: 19, cbdu: 'CBDU372204', licExp: 610 },
    { id: 's6', recov: 97, hireDays: 14, weekRate: 25, name: 'Hollowfield Grab Hire', contact: 'Rachel', phone: '07700 900156', base: 'Leatherhead', services: ['grab', 'muck'],
      areas: ['KT', 'RH'], rates: { grab: 285, muck: 340 },
      resp: 19, onTime: 98, wtn: 95, jobs: 23, cbdu: 'CBDU391044', licExp: 515 },
    { id: 's12', pref: 'email', recov: 95, hireDays: 14, weekRate: 25, name: 'Stoneharbour Muckaway', contact: 'Kev', phone: '07700 900171', base: 'Staines', services: ['muck'],
      areas: ['TW', 'KT'], rates: { muck: 350 },
      resp: 48, onTime: 90, wtn: 88, jobs: 11, cbdu: 'CBDU366981', licExp: 340 },
    { id: 's7', recov: 92, hireDays: 28, weekRate: 25, name: 'Docklight Skips', contact: 'Ray', phone: '07700 900184', base: 'Barking', services: ['skip'],
      areas: ['E', 'N', 'SE', 'IG', 'RM', 'EC'], rates: { skip: { 4: 240, 6: 280, 8: 320, 10: 360, 12: 395, 14: 430, 16: 460 } },
      resp: 18, onTime: 94, wtn: 95, jobs: 22, cbdu: 'CBDU288140', licExp: 290 },
    { id: 's8', recov: 95, hireDays: 14, weekRate: 25, name: 'Larkbridge Grab Hire', contact: 'Dev', phone: '07700 900190', base: 'Croydon', services: ['grab', 'muck'],
      areas: ['SW', 'W', 'SE', 'CR', 'KT', 'E'], rates: { grab: 330, muck: 395 },
      resp: 33, onTime: 92, wtn: 90, jobs: 9, cbdu: 'CBDU301877', licExp: 700 },
    { id: 's9', recov: 90, hireDays: 14, weekRate: 25, name: 'Brindlecross Skips', contact: 'Paula', phone: '07700 900115', base: 'Walsall', services: ['skip', 'grab', 'muck'],
      areas: ['B', 'WS', 'WV', 'DY', 'CV'], rates: { skip: { 4: 175, 6: 210, 8: 255, 10: 290, 12: 320, 14: 350, 16: 380 }, grab: 300, muck: 345 },
      resp: 24, onTime: 93, wtn: 92, jobs: 14, cbdu: 'CBDU366502', licExp: 455 },
    { id: 's10', recov: 93, hireDays: 28, weekRate: 25, name: 'Moorvale Grab and Skip', contact: 'Shaun', phone: '07700 900122', base: 'Oldham', services: ['skip', 'grab', 'muck'],
      areas: ['M', 'SK', 'OL', 'BL', 'WN'], rates: { skip: { 4: 170, 6: 205, 8: 245, 10: 280, 12: 310, 14: 340, 16: 370 }, grab: 290, muck: 340 },
      resp: 21, onTime: 95, wtn: 94, jobs: 12, cbdu: 'CBDU349918', licExp: 980 },
    { id: 's11', pref: 'email', recov: 89, hireDays: 14, weekRate: 25, name: 'Quayline Skips', contact: 'Carl', phone: '07700 900137', base: 'Bootle', services: ['skip'],
      areas: ['L', 'CH', 'WA', 'PR'], rates: { skip: { 4: 165, 6: 198, 8: 235, 10: 270, 12: 300, 14: 330, 16: 360 } },
      resp: 52, onTime: 89, wtn: 86, jobs: 8, cbdu: 'CBDU412360', licExp: 21 },
    /* Surrey, so a GU22 quote has two suppliers to choose between. Made-up names like the rest. */
    { id: 's14', recov: 93, hireDays: 14, weekRate: 25, name: 'Heathwey Skips', contact: 'Nina', phone: '07700 900141', base: 'Woking', services: ['skip'],
      areas: ['GU', 'KT', 'TW'], rates: { skip: { 4: 195, 6: 235, 8: 275, 10: 315, 12: 350, 14: 385, 16: 415 } },
      resp: 16, onTime: 97, wtn: 96, jobs: 12, cbdu: 'CBDU377214', licExp: 510 },
    { id: 's15', recov: 90, hireDays: 14, weekRate: 25, name: 'Chobmere Grab and Skip', contact: 'Dean', phone: '07700 900152', base: 'Chobham', services: ['skip', 'grab', 'muck'],
      areas: ['GU', 'RG', 'SL'], rates: { skip: { 4: 185, 6: 222, 8: 260, 10: 298, 12: 335, 14: 368, 16: 398 }, grab: 315, muck: 370 },
      resp: 41, onTime: 90, wtn: 88, jobs: 7, cbdu: 'CBDU390566', licExp: 365 },
    /* two that are not good: slow to confirm, often late, dear. They show in red and amber so the good ones stand out */
    { id: 's16', pref: 'email', recov: 70, hireDays: 14, weekRate: 35, name: 'Kingsway Skip and Grab', contact: 'Terry', phone: '07700 900196', base: 'Woking', services: ['skip', 'grab'],
      areas: ['GU', 'KT'], rates: { skip: { 4: 185, 6: 220, 8: 250, 10: 290, 12: 320, 14: 350, 16: 380, 20: 495, 40: 640 }, grab: 340 },
      resp: 240, onTime: 32, wtn: 41, jobs: 6, cbdu: 'CBDU412688', licExp: 120 },
    { id: 's17', pref: 'email', recov: 84, hireDays: 14, weekRate: 30, name: 'Fieldway Waste Services', contact: 'Mick', phone: '07700 900203', base: 'Aldershot', services: ['skip', 'muck'],
      areas: ['GU'], rates: { skip: { 4: 200, 6: 235, 8: 265, 10: 300, 12: 330, 14: 360, 16: 390, 20: 500, 40: 650 }, muck: 395 },
      resp: 95, onTime: 78, wtn: 76, jobs: 14, cbdu: 'CBDU397215', licExp: 260 }
  ];

  var CUSTOMERS = [
    { id: 'c1', limit: 25000, swapDays: 9, name: 'Dunmore Groundworks', contact: 'Dan Dunmore', first: 'Dan', phone: '07700 900211', email: 'dan@dunmore-groundworks.co.uk', type: 'Groundworks', terms: '30 day account', owner: 'dave',
      sites: [{ name: 'Abbotsbury Lane plots, Knaphill', pc: 'GU21 2RX' }, { name: 'Ferncroft Road plots, West Byfleet', pc: 'KT14 6EX' }] },
    { id: 'c2', limit: 20000, swapDays: 7, name: 'Pellow Homes', contact: 'Kerry Pellow', first: 'Kerry', phone: '07700 900224', email: 'kerry@pellowhomes.co.uk', type: 'Developer', terms: '30 day account', owner: 'dave',
      sites: [{ name: 'Corbel Way site, Horsell', pc: 'GU21 4XR' }, { name: 'Brookwood plots', pc: 'GU24 0RT' }] },
    { id: 'c3', limit: 10000, stop: true, name: 'Ashby and Venn Civils', contact: 'Mark Venn', first: 'Mark', phone: '07700 900236', email: 'mark@ashbyvenn.co.uk', type: 'Civils', terms: '30 day account', owner: 'dave',
      sites: [{ name: 'Byfleet Road compound', pc: 'KT14 7QZ' }] },
    { id: 'c4', limit: 0, name: 'R. Tolhurst Builders', contact: 'Rob Tolhurst', first: 'Rob', phone: '07700 900245', email: 'rob@tolhurstbuilders.co.uk', type: 'General builder', terms: 'Card on order', owner: 'dave',
      sites: [{ name: 'Marlow Parade, Woking', pc: 'GU22 7HT' }, { name: 'Elmcroft Avenue extension, Horsell', pc: 'GU21 4JX' }] },
    { id: 'c5', limit: 12500, name: 'Calder Fit-Out', contact: 'Sian Calder', first: 'Sian', phone: '07700 900252', email: 'sian@calderfitout.co.uk', type: 'Fit-out', terms: '30 day account', owner: 'dave',
      sites: [{ name: 'Westgate Road, Weybridge', pc: 'KT13 8RS' }] },
    { id: 'c6', limit: 30000, name: 'Hexley Developments', contact: 'Lee Hexley', first: 'Lee', phone: '07700 900263', email: 'lee@hexleydev.co.uk', type: 'Regional developer', terms: '30 day account', owner: 'dave',
      sites: [{ name: 'Plot 4, Chobham', pc: 'GU24 8TJ' }, { name: 'Lightwater phase 2', pc: 'GU18 5QW' }] },
    { id: 'c7', limit: 20000, name: 'Marram Landscapes', contact: 'Gemma Shaw', first: 'Gemma', phone: '07700 900271', email: 'gemma@marramlandscapes.co.uk', type: 'Landscaping', terms: '30 day account', owner: 'sam',
      sites: [{ name: 'Canal wharf site, Sheerwater', pc: 'GU21 5QB' }] },
    { id: 'c8', limit: 5000, name: 'Gravelyn Roofing', contact: 'Paul Greaves', first: 'Paul', phone: '07700 900283', email: 'paul@gravelynroofing.co.uk', type: 'Roofing', terms: '30 day account', owner: 'sam',
      sites: [{ name: 'Pyrford job', pc: 'GU22 8QN' }] },
    { id: 'c9', limit: 0, name: 'Tidmoor Construction', contact: 'Tom Ellis', first: 'Tom', phone: '07700 900294', email: 'tom@tidmoorconstruction.co.uk', type: 'General builder', terms: 'Card on order', owner: 'sam',
      sites: [{ name: 'Ottershaw refurb', pc: 'KT16 0SD' }] },
    { id: 'c10', limit: 7500, name: 'Kilner Builders', contact: 'Andy Kilner', first: 'Andy', phone: '07700 900298', email: 'andy@kilnerbuilders.co.uk', type: 'General builder', terms: '30 day account', owner: 'sam',
      sites: [{ name: 'Addlestone terrace', pc: 'KT15 1EX' }] },
    /* local trade and one-off customers the yard's own lorries serve */
    { id: 'c11', limit: 7500, name: 'Nethercott Joinery', contact: 'Nathan Hale', first: 'Nathan', phone: '07700 900311', email: 'nathan@nethercottjoinery.co.uk', type: 'Joinery', terms: '30 day account', owner: 'dave',
      sites: [{ name: 'Nursery Lane workshop, Goldsworth Park', pc: 'GU21 3NN' }, { name: 'Bircham Road job, Camberley', pc: 'GU15 3HN' }] },
    { id: 'c12', limit: 15000, name: 'Fairholme Renovations', contact: 'Priya Mistry', first: 'Priya', phone: '07700 900322', email: 'priya@fairholmerenovations.co.uk', type: 'Renovation', terms: '30 day account', owner: 'dave',
      sites: [{ name: 'High Street barn, Ripley', pc: 'GU23 6AR' }, { name: 'Market Place shop, Guildford', pc: 'GU1 3JT' }] },
    { id: 'c13', limit: 0, name: 'Norbridge Lettings', contact: 'Owen Price', first: 'Owen', phone: '07700 900333', email: 'owen@norbridgelettings.co.uk', type: 'Landlord', terms: 'Card on order', owner: 'sam',
      sites: [{ name: 'Gayton Road flats, Maybury', pc: 'GU22 8LT' }, { name: 'Larch Road house, Bisley', pc: 'GU24 9QA' }] },
    { id: 'c14', limit: 40000, name: 'Fernlow Developments', contact: 'Ruth Farrow', first: 'Ruth', phone: '07700 900344', email: 'ruth@fernlowdevelopments.co.uk', type: 'Developer', terms: '30 day account', owner: 'dave',
      sites: [{ name: 'Packet Boat plots, New Haw', pc: 'KT15 3JP' }, { name: 'Old depot strip-out, Chertsey', pc: 'KT16 9PH' }, { name: 'Chapel Lane plots, Bagshot', pc: 'GU19 5AA' }] }
  ];

  function job(id, cust, site, svc, size, qty, sup, cost, sell, status, day, wtn, extra) {
    var j = { id: id, cust: cust, site: site, svc: svc, size: size, qty: qty || 1, sup: sup, cost: cost, sell: sell, status: status, day: day,
      wtn: wtn, log: [], owner: 'dave' };
    if (extra) for (var k in extra) j[k] = extra[k];
    return j;
  }
  var JOBS = [
    job('DSG-1026', 'c8', 0, 'skip', 6, 1, 's9', 210, 280, 'onhire', -17, 'received', { permit: true }),
    job('DSG-1028', 'c10', 0, 'skip', 8, 1, 's11', 235, 310, 'onhire', -11, 'received'),
    job('DSG-1030', 'c6', 0, 'skip', 12, 1, 's3', 270, 355, 'done', -12, 'received'),
    job('DSG-1031', 'c6', 0, 'skip', 8, 1, 's3', 210, 280, 'done', -9, 'received'),
    job('DSG-1032', 'c6', 0, 'grab', null, 1, 's2', 275, 340, 'done', -7, 'received'),
    job('DSG-1033', 'c6', 0, 'skip', 12, 1, 's3', 270, 355, 'exchange', -3, 'received', { exDay: 1 }),
    job('DSG-1034', 'c6', 1, 'skip', 16, 1, 's3', 305, 405, 'onhire', -10, 'received'),
    job('DSG-1035', 'c6', 0, 'muck', null, 1, 's2', 320, 390, 'done', -5, 'received'),
    job('DSG-1036', 'c5', 0, 'skip', 8, 1, 's7', 320, 425, 'done', -6, 'received', { t: 4.1, permit: true }),
    job('DSG-1037', 'c3', 0, 'skip', 20, 1, 's13', 410, 545, 'onhire', -4, 'missing'),
    job('DSG-1038', 'c4', 0, 'skip', 6, 1, 's1', 180, 240, 'collection', -2, 'received', { colDay: 1 }),
    job('DSG-1039', 'c2', 0, 'skip', 8, 1, 's3', 210, 280, 'onhire', -6, 'missing'),
    job('DSG-1040', 'c7', 0, 'skip', 6, 1, 's1', 180, 240, 'onhire', -14, 'received'),
    job('DSG-1041', 'c1', 0, 'skip', 8, 1, 's1', 205, 275, 'onhire', -5, 'received'),
    job('DSG-1042', 'c8', 0, 'skip', 8, 1, 's9', 255, 340, 'confirmed', 1, 'pending'),
    job('DSG-1043', 'c4', 1, 'skip', 12, 1, 's1', 265, 350, 'confirmed', 0, 'pending'),
    job('DSG-1044', 'c9', 0, 'skip', 8, 1, 's10', 245, 325, 'onhire', 0, 'received', { permit: true }),
    job('DSG-1045', 'c2', 1, 'skip', 8, 1, 's3', 210, 280, 'booked', 2, 'pending', { bookedMins: 190 }),
    job('DSG-1046', 'c3', 0, 'grab', null, 1, 's6', 285, 350, 'confirmed', 1, 'pending'),
    job('DSG-1047', 'c10', 0, 'skip', 8, 1, 's11', 235, 310, 'booked', 1, 'pending', { bookedMins: 52, permit: true }),
    job('DSG-1048', 'c1', 1, 'grab', null, 1, 's2', 275, 340, 'booked', 3, 'pending', { bookedMins: 95 }),
    /* a full day today and the next working day, so the live jobs sheet looks like a real Monday */
    job('DSG-1022', 'c1', 1, 'skip', 6, 1, 's1', 180, 240, 'collection', -9, 'received', { colDay: 0, eta: '3 to 5' }),
    job('DSG-1024', 'c2', 1, 'skip', 8, 1, 's3', 210, 280, 'exchange', -6, 'received', { exDay: 0, eta: '3 to 5' }),
    job('DSG-1049', 'c1', 0, 'skip', 8, 1, 's1', 205, 275, 'onhire', 0, 'pending', { eta: '7 to 8:30', note: 'Drop by the site cabin' }),
    job('DSG-1050', 'c2', 0, 'grab', null, 1, 's2', 275, 340, 'confirmed', 0, 'pending', { eta: '2 to 4' }),
    job('DSG-1051', 'c6', 1, 'skip', 12, 1, 's3', 270, 355, 'confirmed', 0, 'pending', { eta: '2 to 4', note: 'Gate code 2580' }),
    job('DSG-1052', 'c3', 0, 'skip', 16, 1, 's13', 305, 405, 'confirmed', 0, 'pending', { eta: '10 to 12' }),
    job('DSG-1053', 'c5', 0, 'skip', 8, 1, 's7', 320, 425, 'confirmed', 0, 'pending', { eta: '12 to 2', permit: true }),
    job('DSG-1054', 'c7', 0, 'grab', null, 1, 's2', 275, 340, 'confirmed', 0, 'pending', { eta: '1 to 3' }),
    job('DSG-1023', 'c3', 0, 'skip', 12, 1, 's13', 255, 340, 'collection', -8, 'received', { colDay: 1, eta: '8 to 10' }),
    job('DSG-1055', 'c4', 0, 'skip', 8, 1, 's1', 205, 275, 'confirmed', 1, 'pending', { eta: '7 to 8:30' }),
    job('DSG-1056', 'c6', 0, 'muck', null, 2, 's2', 640, 780, 'confirmed', 1, 'pending', { eta: '8 to 10' }),
    job('DSG-1057', 'c1', 0, 'skip', 8, 1, 's1', 205, 275, 'confirmed', 1, 'pending', { eta: '9 to 11' }),
    job('DSG-1058', 'c9', 0, 'skip', 6, 1, 's10', 215, 285, 'confirmed', 1, 'pending', { eta: '12 to 2', permit: true })
  ];
  JOBS.forEach(function (j) { if (j.cust === 'c7' || j.cust === 'c8' || j.cust === 'c9' || j.cust === 'c10') j.owner = 'sam'; });

  var QUOTES = [
    { id: 'Q-2218', cust: 'c3', desc: '20 yard RoRo, Byfleet Road', sell: 545, cost: 410, status: 'won', day: -6, job: 'DSG-1037', owner: 'dave' },
    { id: 'Q-2221', cust: 'c8', desc: 'Muck away, 4 loads, Pyrford', sell: 1700, cost: 1380, status: 'sent', day: -3, owner: 'sam' },
    { id: 'Q-2223', lead: 'l2', desc: '2 x 8 yard skips, monthly account', sell: 560, cost: 410, status: 'lost', day: -5, owner: 'sam', lostWhy: 'Went with their usual firm' },
    { id: 'Q-2224', cust: 'c6', desc: '16 yard skips, Chobham, 4 swaps', sell: 1475, cost: 1093, status: 'lost', day: -7, owner: 'dave', lostWhy: 'Job put back to the spring' },
    { id: 'Q-2225', cust: 'c5', desc: '16 yard skip, Westgate Road, Weybridge', sell: 610, cost: 460, status: 'lost', day: -8, owner: 'dave', lostWhy: 'Price, went direct' },
    { id: 'Q-2226', lead: 'l5', desc: 'Grab hire, 2 loads, Weybridge', sell: 690, cost: 550, status: 'lost', day: -9, owner: 'sam', lostWhy: 'Price' },
    { id: 'Q-2227', cust: 'c9', desc: '8 yard skip, Ottershaw', sell: 325, cost: 245, status: 'won', day: -1, job: 'DSG-1044', owner: 'sam' },
    { id: 'Q-2228', cust: 'c7', desc: '2 x 6 yard skips, Sheerwater wharf', sell: 480, cost: 360, status: 'sent', day: -4, owner: 'sam' },
    { id: 'Q-2229', cust: 'c2', desc: '8 yard skip, Brookwood', sell: 280, cost: 210, status: 'won', day: -1, job: 'DSG-1045', owner: 'dave' },
    { id: 'Q-2232', cust: 'c2', desc: '3 x 8 yard skips, Brookwood, December', sell: 840, cost: 630, status: 'sent', day: -1, owner: 'dave', sup: 's3' },
    { id: 'Q-2230', cust: 'c10', desc: '8 yard skip, Addlestone', sell: 310, cost: 235, status: 'won', day: 0, job: 'DSG-1047', owner: 'sam' }
  ];

  var INVOICES = [
    { id: 'INV-2201', cust: 'c6', amount: 635, issued: -20, due: 10, status: 'paid', paidDay: -4, jobs: ['DSG-1030', 'DSG-1031'] },
    { id: 'INV-2203', cust: 'c5', amount: 425, issued: -6, due: 24, status: 'unpaid', jobs: ['DSG-1036'] },
    { id: 'INV-2204', cust: 'c3', amount: 11700, issued: -42, due: -12, status: 'unpaid', jobs: [] },
    { id: 'INV-2205', cust: 'c4', amount: 1825, issued: -15, due: -15, status: 'paid', paidDay: -15, jobs: [] },
    { id: 'INV-2206', cust: 'c6', amount: 1940, issued: -14, due: 16, status: 'unpaid', jobs: ['DSG-1032', 'DSG-1035', 'DSG-1034'] },
    { id: 'INV-2207', cust: 'c2', amount: 6420, issued: -25, due: 5, status: 'unpaid', jobs: [] },
    { id: 'INV-2208', cust: 'c7', amount: 4800, issued: -35, due: -5, status: 'unpaid', jobs: [] },
    { id: 'INV-2209', cust: 'c1', amount: 9875, issued: -10, due: 20, status: 'unpaid', jobs: [] },
    { id: 'INV-2210', cust: 'c8', amount: 3200, issued: -49, due: -19, status: 'unpaid', jobs: [] },
    { id: 'INV-2211', cust: 'c9', amount: 325, issued: 0, due: 0, status: 'unpaid', jobs: ['DSG-1044'] },
    /* older debt, so the aged columns at 30, 60 and 90 days all have something in them */
    { id: 'INV-2188', cust: 'c3', amount: 3200, issued: -127, due: -97, status: 'unpaid', jobs: [] },
    { id: 'INV-2193', cust: 'c8', amount: 2050, issued: -96, due: -66, status: 'unpaid', jobs: [] },
    { id: 'INV-2196', cust: 'c3', amount: 5900, issued: -74, due: -44, status: 'unpaid', jobs: [] },
    { id: 'INV-2212', cust: 'c11', amount: 2600, issued: -38, due: -8, status: 'unpaid', jobs: [] },
    { id: 'INV-2213', cust: 'c14', amount: 17300, issued: -12, due: 18, status: 'unpaid', jobs: [] },
    { id: 'INV-2214', cust: 'c12', amount: 4450, issued: -33, due: -3, status: 'unpaid', jobs: [] },
    /* paid in the last few days: cash collected this week */
    { id: 'INV-2197', cust: 'c4', amount: 1825, issued: -20, due: -2, status: 'paid', paidDay: -3, jobs: [] },
    { id: 'INV-2199', cust: 'c1', amount: 7250, issued: -31, due: -1, status: 'paid', paidDay: -1, jobs: [] },
    { id: 'INV-2200', cust: 'c2', amount: 11400, issued: -29, due: 1, status: 'paid', paidDay: -2, jobs: [] },
    { id: 'INV-2202', cust: 'c14', amount: 14800, issued: -33, due: -3, status: 'paid', paidDay: 0, jobs: [] },
    { id: 'INV-2195', cust: 'c12', amount: 3700, issued: -34, due: -4, status: 'paid', paidDay: -5, jobs: [] }
  ];

  var BILLS = [
    { id: 'DL-88412', sup: 's7', job: 'DSG-1036', expected: 320, billed: 355, status: 'query', note: 'Overweight, 4.1 tonnes. Recharge Calder Fit-Out?' },
    { id: 'SS-2291', sup: 's1', job: 'DSG-1041', expected: 205, billed: 205, status: 'matched' },
    { id: 'FR-1180', sup: 's2', job: 'DSG-1035', expected: 320, billed: 320, status: 'matched' },
    { id: 'BW-7734', sup: 's3', job: 'DSG-1031', expected: 210, billed: 210, status: 'matched' },
    { id: 'RM-0417', sup: 's13', job: 'DSG-1037', expected: 410, billed: 410, status: 'matched' }
  ];

  var LEADS = [
    { id: 'l1', company: 'Price and Rowe Builders', contact: 'Hannah Price', area: 'Sheerwater GU21', type: 'General builder', source: 'Website', stage: 'new', value: 1800, next: 0, nextWhat: 'Send quote for a 12 yard skip', last: 0, lastWhat: 'Website enquiry' },
    { id: 'l2', company: 'Brayfield Groundworks', contact: 'Craig Brayfield', area: 'Woking GU21', type: 'Groundworks', source: 'LinkedIn', stage: 'contacted', value: 2400, next: 3, nextWhat: 'Ring about their next site', last: -5, lastWhat: 'Lost Q-2223, went with their usual firm' },
    { id: 'l3', company: 'Fennick Homes', contact: 'Laura Fennick', area: 'Guildford GU2', type: 'Developer', source: 'Cold call', stage: 'contacted', value: 4200, next: -2, nextWhat: 'Call back about 3 sites', last: -5, lastWhat: 'Call, asked for price list' },
    { id: 'l4', company: 'Mardle Civils', contact: 'Ian Mardle', area: 'Camberley GU15', type: 'Civils', source: 'Referral', stage: 'trial', value: 3100, next: 2, nextWhat: 'Check first job went well', last: -1, lastWhat: 'First job booked' },
    { id: 'l5', company: 'Quillan Roofing', contact: 'Ben Quillan', area: 'Weybridge KT13', type: 'Roofing', source: 'Website', stage: 'contacted', value: 900, next: 5, nextWhat: 'Check in after the price', last: -9, lastWhat: 'Lost Q-2226 on price' },
    { id: 'l6', company: 'Pennant Fit-Out', contact: 'Zoe Pennant', area: 'Ripley GU23', type: 'Fit-out', source: 'LinkedIn', stage: 'contacted', value: 1500, next: 1, nextWhat: 'Send intro pack', last: -3, lastWhat: 'LinkedIn chat' },
    { id: 'l7', company: 'Tarrant and Lowe Landscapes', contact: 'Matt Lowe', area: 'Chertsey KT16', type: 'Landscaping', source: 'Cold call', stage: 'new', value: 700, next: 0, nextWhat: 'First call', last: null, lastWhat: '' },
    { id: 'l8', company: 'Kellow Developments', contact: 'Nick Kellow', area: 'Addlestone KT15', type: 'Developer', source: 'Referral', stage: 'won', value: 3800, next: 5, nextWhat: 'Account review', last: -6, lastWhat: 'Account opened' },
    { id: 'l9', company: 'Oakmere Builders', contact: 'Steve Oakes', area: 'Knaphill GU21', type: 'General builder', source: 'Cold call', stage: 'contacted', value: 1100, next: 0, nextWhat: 'Call back after 2pm', last: -1, lastWhat: 'Call, busy' },
    { id: 'l10', company: 'Rendle Groundworks', contact: 'Gary Rendle', area: 'Byfleet KT14', type: 'Groundworks', source: 'LinkedIn', stage: 'new', value: 2600, next: 1, nextWhat: 'Connect and message', last: null, lastWhat: '' },
    { id: 'l11', company: 'Brentmoor Homes', contact: 'Claire Brent', area: 'Farnham GU9', type: 'Developer', source: 'Website', stage: 'quoted', value: 3300, next: 1, nextWhat: 'Chase quote', last: -2, lastWhat: 'Quote sent' },
    { id: 'l12', company: 'Sallow Roofing', contact: 'Dean Sallow', area: 'Egham TW20', type: 'Roofing', source: 'Cold call', stage: 'won', value: 800, next: 7, nextWhat: 'Monthly check in', last: -9, lastWhat: 'First order' }
  ];

  function m(dir, text, mins, extra) { var o = { dir: dir, text: text, mins: mins }; if (extra) for (var k in extra) o[k] = extra[k]; return o; }
  var THREADS = [];   /* the yard demo's inbox lives in yard-core.js: two messages only */
  var THREADS_UNUSED = [
    { id: 't1', party: { type: 'customer', id: 'c1' }, ch: 'wa', unread: true, scn: { kind: 'exchange', job: 'DSG-1041' },
      msgs: [m('out', 'Morning Dan, Hollin Vale are dropping the 8 yarder at Abbotsbury Lane before 10. Cheers, Dave', 7210, { by: 'Dave' }),
             m('in', 'Morning Dave, can you swap the 8 yarder at Abbotsbury Lane tomorrow? its full to the brim', 18)] },
    { id: 't2', party: { type: 'supplier', id: 's1' }, ch: 'email', unread: true, subject: 'Delivered DSG-1043 Horsell', scn: { kind: 'wtn', job: 'DSG-1043' },
      msgs: [m('in', 'Hi Dave,\n\n12 yard dropped at the Elmcroft Avenue extension, Horsell at 08:40, on the drive as asked. Waste transfer note attached.\n\nThanks, Sarah\nHollin Vale Skips', 26, { att: [{ n: 'WTN-DSG-1043.pdf', t: 'wtn' }, { n: 'delivered-heacham.jpg', t: 'photo' }] })] },
    { id: 't3', party: { type: 'lead', id: 'l1' }, ch: 'web', unread: true, subject: 'Get a quote, demoskipandgrab.co.uk', scn: { kind: 'parse', owner: 'dave' },
      form: { 'Your name': 'Hannah Price', Company: 'Price and Rowe Builders', Email: 'hannah@priceandrowe.co.uk', Phone: '07700 900302', 'Site postcode': 'GU21 0RT', 'Service needed': 'Skip Hire', 'Came from': 'Google Ads, skip hire Woking' },
      msgs: [m('in', 'Looking for a 12 yard skip for a 6 week job starting 1st December. What\'s the cost, please?', 3)] },
    { id: 't4', party: { type: 'supplier', id: 's3' }, ch: 'wa', unread: true, scn: { kind: 'reschedule', job: 'DSG-1045' },
      msgs: [m('out', 'Hi Martin, 8yd builders skip for Pellow Homes, Brookwood plots GU24 0RT, {WDN:2} AM please. On the drive. Ref DSG-1045. Thanks, Dave (Kestrel Skips)', 190, { by: 'Dave' }),
             m('in', 'Dave cant do {WDN:2} for Pellow GU24 now, driver off. {WDN:3} first thing ok?', 41)] },
    { id: 't5', party: { type: 'customer', id: 'c5' }, ch: 'wa', unread: true, scn: { kind: 'parse' },
      msgs: [m('in', 'Hi Dave price for a 6 yard skip KT13 8RS this Friday please, will have to go on the road outside', 52)] },
    { id: 't6', party: { type: 'customer', id: 'c2' }, ch: 'email', unread: false, subject: 'Remittance advice INV-2207', scn: { kind: 'paid', inv: 'INV-2207' },
      msgs: [m('in', 'Hello,\n\nPlease find attached remittance for INV-2207, £1,284.00 paid by BACS today.\n\nKind regards\nAccounts, Pellow Homes', 70, { att: [{ n: 'Remittance-INV-2207.pdf', t: 'doc' }] })] },
    { id: 't7', party: { type: 'supplier', id: 's2' }, ch: 'wa', unread: false, scn: { kind: 'confirm', job: 'DSG-1048' },
      msgs: [m('out', 'Hi Dean, grab lorry for Dunmore Groundworks, Ferncroft Road plots, West Byfleet KT14 6EX, {WDN:3} 8am please. Ref DSG-1048. Thanks, Dave (Kestrel Skips)', 95, { by: 'Dave' }),
             m('in', 'Grab booked {WDN:3} 8am for Dunmore at Ferncroft Rd West Byfleet, driver will ring 30 min before', 85)] },
    { id: 't8', party: { type: 'customer', id: 'c6' }, ch: 'email', unread: true, subject: 'WTNs for Plot 4 Chobham', scn: { kind: 'pack', site: 0 },
      msgs: [m('in', 'Hi Dave,\n\nThe client\'s QS wants every waste transfer note for Plot 4 for the last month before they sign off the valuation. Can you send them over today?\n\nCheers, Lee', 110)] },
    { id: 't9', party: { type: 'customer', id: 'c8' }, ch: 'wa', unread: false, scn: { kind: 'parse', owner: 'sam' },
      msgs: [m('in', 'how much for muck away GU22 8QN, 3 loads Monday', 150)] },
    { id: 't10', party: { type: 'supplier', id: 's7' }, ch: 'email', unread: false, subject: 'Invoice DL-88412 for DSG-1036', scn: { kind: 'bill', bill: 'DL-88412' },
      msgs: [m('in', 'Invoice attached for the E14 8 yard (your ref DSG-1036). Includes £35.00 overweight, came in at 4.1t.\n\nRay, Docklight Skips', 180, { att: [{ n: 'DL-88412.pdf', t: 'doc' }, { n: 'weighbridge-ticket.jpg', t: 'photo' }] })] },
    { id: 't11', party: { type: 'customer', id: 'c9' }, ch: 'wa', unread: false, scn: { kind: 'none', job: 'DSG-1044' },
      msgs: [m('out', 'Hi Tom, Moorvale are dropping your 8 yarder at Ottershaw this morning. Cheers, {BDE} (Kestrel Skips)', 300, { by: '{BDE}' }),
             m('in', 'cheers mate skips arrived', 220)] },
    { id: 't14', party: { type: 'customer', id: 'c3' }, ch: 'wa', unread: true, scn: { kind: 'parse' },
      msgs: [m('in', 'Dave need another 20 yard roro at Byfleet Road {WDN:2} please', 64)] },
    { id: 't15', party: { type: 'customer', id: 'c6' }, ch: 'wa', unread: true, scn: { kind: 'parse' },
      msgs: [m('in', 'Hi mate, need a grab at Chobham for tomorrow please if possible. Soil and clay. Ideally morning', 12)] },
    { id: 't12', party: { type: 'customer', id: 'c4' }, ch: 'wa', unread: false, done: true,
      msgs: [m('in', 'Can you collect the 6 yarder at Marlow Parade tomorrow Dave', 1500),
             m('out', 'No problem Rob, booked with Hollin Vale for tomorrow. Cheers, Dave', 1490, { by: 'Dave' })] },
    { id: 't13', party: { type: 'supplier', id: 's13' }, ch: 'wa', unread: false, done: true,
      msgs: [m('out', 'Hi Gav, still need the WTN for DSG-1037 Byfleet Road please. Cheers, Dave (Kestrel Skips)', 1440, { by: 'Auto chase' })] }
  ];

  var LIVE = [];
  var LIVE_UNUSED = [
    { at: 9, party: { type: 'customer', id: 'c2' }, ch: 'wa', text: 'Need an 8 yarder at the Corbel Way site Tuesday please, on the drive as usual' },
    { at: 26, party: { type: 'customer', id: 'c4' }, ch: 'wa', voice: 9, text: 'Dave it\'s Rob. Can you get us a grab lorry to the Horsell job {WDN:2} morning, load of muck to go. Cheers' },
    { at: 46, party: { type: 'newlead', company: 'Blake Extensions', contact: 'Jordan Blake', area: 'Chobham GU24' }, ch: 'web', subject: 'Get a quote, demoskipandgrab.co.uk',
      form: { 'Your name': 'Jordan Blake', Company: 'Blake Extensions', Email: 'jordan@blakeextensions.co.uk', Phone: '07700 900318', 'Site postcode': 'GU22 5BW', 'Service needed': 'Grab Hire', 'Came from': 'demoskipandgrab.co.uk, Grab hire page' },
      text: 'Need a grab lorry Thursday morning to clear the footings dig. About 2 loads of soil, easy access off the road.' },
    { at: 68, party: { type: 'supplier', id: 's11' }, ch: 'wa', text: 'Yes 8yd for Kilner KT15 confirmed {WDN:1} AM', scn: { kind: 'confirm', job: 'DSG-1047' } },
    { at: 98, party: { type: 'customer', id: 'c7' }, ch: 'email', subject: 'Grab for the Sheerwater site', text: 'Hi Dave,\n\nCan we get a grab lorry to take clean soil from the Sheerwater site GU21 on Monday? How much would that be?\n\nThanks, Gemma' }
  ];

  /* Extras the suppliers billed, or that built up, and nobody has recharged yet. */
  var LEAKS = [
    { id: 'L1', type: 'Overweight', job: 'DSG-1036', cost: 35, recharge: 45, bill: 'DL-88412', note: 'Came in at 4.1 tonnes. On Docklight\'s bill, not on the customer invoice.' },
    { id: 'L2', type: 'Permit', job: 'DSG-1036', cost: 62, recharge: 85, note: 'Council permit paid through Docklight. Not on the customer invoice.' },
    { id: 'L3', type: 'Waiting time', job: 'DSG-1032', cost: 30, recharge: 40, note: 'Grab kept waiting 35 minutes at Plot 4. First 15 are free.' },
    { id: 'L4', type: 'Wasted journey', job: 'DSG-1031', cost: 60, recharge: 75, note: 'Skip blocked in by a van, driver turned away.' },
    { id: 'L5', type: 'Extra hire', job: 'DSG-1026', cost: 50, recharge: 60, note: 'On site past the 14 days included. Brindlecross charge by the week after that.' }
  ];
  var PERMITS = [
    { job: 'DSG-1026', council: 'Birmingham City Council', to: 4, status: 'valid' },
    { job: 'DSG-1044', council: 'Manchester City Council', to: 10, status: 'valid' },
    { job: 'DSG-1047', council: 'Liverpool City Council', to: null, status: 'applied' }
  ];
  var RATECHANGE = { sup: 's3', svc: 'skip', up: 12, fromDay: 8, quotes: ['Q-2232'], status: 'new' };

  var MONTHS = [
    { m: 'Aug', rev: 6200, margin: 1420 }, { m: 'Sep', rev: 18900, margin: 4610 }, { m: 'Oct', rev: 31400, margin: 7930 }, { m: 'Nov', rev: 27800, margin: 7140, mtd: true }
  ];
  var WEEKS = [1120, 1580, 1420, 2210, 2640, 2390, 3080, 3420];

  window.SEED = function () {
    return JSON.parse(JSON.stringify({
      services: SERVICES, suppliers: SUPPLIERS, customers: CUSTOMERS, jobs: JOBS, quotes: QUOTES, invoices: INVOICES, bills: BILLS,
      leads: LEADS, threads: THREADS, live: LIVE, leaks: LEAKS, permits: PERMITS, rateChange: RATECHANGE, months: MONTHS, weeks: WEEKS,
      sam: { calls: [14, 17, 12, 11, 10], callTarget: 100, emails: 38, linkedin: 22, quotes: 7, accounts: 2 },
      counters: { job: 1059, quote: 2233, inv: 2215, thread: 100, lead: 100 },
      saved: { mins: 186, actions: 31 },
      settings: { theme: 'light', live: true, tone: 'friendly', autoChase: true, chaseMins: 30, wtnDays: 2, outOfHours: true, briefing: true },
      liveIdx: 0, events: [], feed: []
    }));
  };
})();
