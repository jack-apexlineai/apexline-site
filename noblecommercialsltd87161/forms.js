/* Noble's own sheets as the fitter app's forms, from the sheets George sent on 30 Nov 2026
   (HGV SMI, trailer SMI, MOT HGV, MOT trailer, MOT QC, pre MOT, engine service, Y service).
   The wording is his. Where his PDF only showed the first part of a sheet, the rest is the DVSA
   Guide to Maintaining Roadworthiness list and is marked std: true, until he sends the full sheet.
   Every item is answered Serviceable, Defect (non serviceable), Advisory or N/A, like his sheets. */
var WS = window.WS || {};
(function () {
  function sec(id, name, items, std) { return { id: id, name: name, items: items, std: !!std }; }
  var STD = {};
  (WS.INSPECTION_TEMPLATE || []).forEach(function (s) { STD[s.id] = s; });
  function std(id) { var s = STD[id]; return s ? sec(s.id, s.name, s.items.slice(), true) : null; }

  var CAB_IM = ['Any outstanding safety recalls? (add any parts on order in the note)', 'OBD: check for diagnostic trouble codes (DTC)',
    'IM1/2: Ministry/legal plates/number plates', 'IM33: Speed limiter plate, condition, details, set speed',
    'IM26: Last tachograph date (as on the inspection header) is within 2 years of this inspection',
    'IM3: Seat belts operation, condition, driver\'s seat belt warning device and safety inhibitor',
    'IM17: Cab floor and steps', 'IM18: Driver\'s seat condition and security',
    'IM22: Mirrors, operation (heating, adjustment), close proximity mirror and indirect vision devices, location, security. External (MOT conformity)',
    'IM23: View to front and windows', 'IM25: Windscreen wipers and washers, function, adjustment, check and top up washer fluid',
    'IM26: Tachograph/speedometer operation and seals (including digital tachograph printer)',
    'IM27: Audible warning devices, horn, reverse alarm, handbrake alarm and warning devices, sentinel reversing aid',
    'IM28: Driving controls, warning lamps (incl ADAS)', 'IM30: Steering: check operation and play'];
  CAB_IM.splice(6, 0, 'IM15: Cab security, mountings and tilt mechanism', 'IM16: Cab doors, hinges and catches');
  var CAB_TM = CAB_IM.map(function (x) { return x.replace(/^IM/, 'TM'); });

  /* every other check numbered to the DVSA HGV inspection manual (MOT inspection manual: HGVs, last updated 19 Feb 2026,
     which covers lorries and trailers: the same IM numbers). Two numbers where an item spans two IM sections.
     A workshop check that is not an MOT item says so. */
  var HGV_IM = [
    sec('chassis', 'Chassis and body', ['IM41: Chassis members and cross members', 'IM43: Engine and transmission mountings', 'IM19: Body security and mountings, containers and crane support legs',
      'IM20: Condition of body', 'IM9: Sideguards, rear under run and bumper bars', 'IM14: Spray suppression, wings and wheel arches', 'IM62: Markings, plates and reflective markings',
      'IM45: Fuel tank, cap and lines', 'IM42: Battery security and condition', 'IM11: Trailer coupling and fifth wheel', 'IM12: Trailer air line and electrical connections',
      'IM13/19: Landing legs and support legs', 'IM19: Skip or hook gear rams, pins and hoses', 'IM44: Hydraulic oil level and leaks', 'IM57: Transmission, prop shafts and couplings']),
    sec('brakes', 'Brakes', ['IM38: Service brake operation', 'IM37: Service brake pedal', 'IM36: Parking brake operation (hand lever, mechanical and electronic)', 'IM39: Hand operated brake control valves',
      'IM34: Air build up time, pressure and vacuum warning', 'IM59: Air system leaks', 'IM59: Brake pipes, hoses and couplings', 'IM59: Brake chambers and slack adjusters',
      'IM38: ABS and EBS warning operation', 'IM59: Brake linings, pads and discs', 'IM59: Load sensing valve', 'IM58: Additional braking devices (retarder, exhaust brake)']),
    sec('steer', 'Steering and suspension', ['IM30: Steering play and operation', 'IM54: Steering linkage and joints', 'IM54: Power steering system and fluid',
      'IM48: Springs, leaves and hangers', 'IM48: Air bags, valves and lines', 'IM48: Shock absorbers', 'IM48: Anti roll bar and links',
      'IM48/53: Axles, U bolts and mountings', 'IM53: King pins and wheel bearings']),
    sec('wheels', 'Wheels and tyres', ['IM8: Tyre condition and damage', 'IM8: Tread depth', 'IM7: Size and type of tyres', 'Tyre pressures (workshop check)',
      'IM6: Wheel and rim condition', 'IM6: Wheel nut security and indicators', 'IM6: Wheel re torque recorded', 'IM10: Spare wheel carrier']),
    sec('lights', 'Lights and electrics', ['IM63: Headlamps', 'IM67: Aim of headlamps', 'IM63: Side and rear lamps', 'IM66: Indicators and repeaters', 'IM63: Stop lamps',
      'IM66: Hazard warning', 'IM63: Fog lamps', 'IM63/27: Reversing lamp and alarm', 'IM63: Number plate lamp', 'IM62: Reflectors and marker lamps', 'IM42: Wiring, looms and connections']),
    sec('exhaust', 'Exhaust and emissions', ['IM46: Exhaust system condition and leaks', 'IM5: Excessive smoke (exhaust emissions)', 'IM5: AdBlue system and level',
      'IM5: DPF warning and regeneration', 'IM44: Engine oil leaks', 'Coolant leaks and level (workshop check)'])
  ];
  var HGV_TM = HGV_IM.map(function (x) { return sec(x.id, x.name, x.items.map(function (i) { return i.replace(/^IM/, 'TM'); })); });

  var TRAILER_STD = [
    sec('tbrakes', 'Trailer brakes', ['IM59: Brake system components, pipes and hoses', 'IM59: Brake chambers, slack adjusters and actuators',
      'IM59: Brake linings, drums and discs', 'IM12: Parking brake and emergency brake', 'IM38: EBS and ABS operation and warning', 'IM59: Air leaks', 'IM12: Coupling heads and seals'], true),
    sec('taxles', 'Trailer axles', ['IM53: Axles, stub axles and wheel bearings', 'IM48: Suspension mountings, U bolts and bushes'], true),
    sec('twheels', 'Trailer wheels and tyres', ['IM8: Tyre condition and tread depth', 'IM7: Size and type of tyres', 'Tyre pressures (workshop check)', 'IM6: Wheel nut security and indicators'], true),
    sec('tlights', 'Trailer lights and electrics', ['IM63/66: Rear lamps, stop lamps and indicators', 'IM63: Side marker and end outline lamps',
      'IM62: Reflectors and rear markings', 'IM42: Electrical connections and suzies'], true)
  ];

  WS.FORMS = [
    { id: 'hgv_smi', name: 'HGV safety inspection (SMI)', kind: 'pmi', types: ['PMI'], trailer: false, brake: true, retorque: true,
      sections: [sec('cab', 'Cab interior', CAB_IM)].concat(HGV_IM) },
    { id: 'trailer_smi', name: 'Trailer safety inspection', kind: 'pmi', types: ['PMI'], trailer: true, brake: true, retorque: true,
      sections: [
        sec('ground', 'Vehicle general at ground level', ['1: Manufacture plate, legal plate', '2/13: Landing legs', '3/10: Spare wheel and carrier',
          '4/14: Wings, mudguards, spray suppression', '5/9: Number plate holder', '6/11: Coupling, king pin, rubbing plate',
          '7/11: Coupling, draw bar, auto coupler', '8/6: Road wheels, studs, nuts, hubs, hubometer']),
        sec('body', 'Trailer body', ['11/19: Security of body', '12/20: Condition of body', '13/9: Side guards, rear under run devices and bumper bars']),
        sec('chassis', 'Trailer chassis and frame', ['14/41: Chassis']),
        sec('susp', 'Trailer suspension', ['15/48: Springs, pins, bushes', '16/48: Suspension units, leaf/coil springs, air bags',
          '17/48: Torsion bars, radius arms, balance beams, bushes', '18/48: Attachment of suspension units', '19/48: Shock absorbers', '20/48: Lift axle']),
        /* from here down: their own trailer sheet, item for item (Lily's video, 2 Dec) */
        sec('running', 'Trailer running gear', ['21: Axles, hub bearings', '22: Steering linkage']),
        sec('tbrakes', 'Brakes', ['23/59: Mechanical linkage, backplates', '24/59: Camshafts, bushes, slack adjusters, callipers', '25/59: Wheel units, actuators',
          '26/59: ABS/EBS anti lock', '27/59: Air tanks, valves, load sensing valve', '28/59: Brake air pipes, hoses, leaks', '29/39: Park brake control', '31/59: Disc brakes, callipers']),
        sec('under', 'Under vehicle', ['32/42: Electrical wiring, junction box', '33/62: Rear reflective markers', '34/63: Obligatory side lamps, front outline markers',
          '35/63: Tail, number plate, outline markers', '36/62: Obligatory rear and side reflectors', '37/66: Indicators including hazard flashers',
          '38/63: Stop lamps, fog lamps, reverse lamps and bleepers']),
        sec('coupled', 'Trailer coupled to tractor unit', ['39/12: Park, service, secondary brake line connections']),
        sec('adjust', 'Check and adjust', ['40: Adjust brakes', '41: Hydraulic oils', '42: Re torque wheel nuts']),
        sec('lube', 'Lubrication', ['43: Landing legs', '44: Brake camshaft, slack adjusters, clevis pins, load sensing linkage', '45: Park brake, ratchets and cables',
          '46: Stub axle, king pins, steering joints (where applicable)', '47: Door, body hinges, twist locks', '48: Curtain runners, poles and ratchets',
          '49: Tipper pivots, bushes etc', '50: Tail lift pins, bushes, hinges, locks etc']),
        sec('ttyres', 'Tyres', ['IM7: Tyre size, each axle', 'IM7: Tyre type correct', 'IM8: Tyre condition',
          'Tyre pressures when it came in and when it left (workshop check)', 'Tyre age under 10 years, date codes read (workshop check)'])
      ] },
    { id: 'mot_hgv', name: 'MOT and HGV safety inspection', kind: 'mot', types: ['MOT inspection'], trailer: false, brake: true, retorque: false,
      sections: [sec('cab', 'Cab interior', CAB_TM)].concat(HGV_TM) },
    { id: 'mot_trailer', name: 'MOT and trailer safety inspection', kind: 'mot', types: ['MOT inspection'], trailer: true, brake: true, retorque: false,
      sections: [
        sec('legal', 'Legal', ['1/2: Ministry plate position detail']),
        sec('bodywork', 'Bodywork', ['TM9: General bodywork', 'TM9: Side guards/rear bumper (check MOT conformity)']),
        sec('general', 'General', ['TM5: Paintwork/logos', 'TM5: Number plate holder', 'TM6: Road wheels and hubs, wheel studs and nuts',
          'TM10: Spare wheel and carrier', 'TM11/12: Trailer coupling and rubbing plate, wear and security',
          'TM14: Wings and spray suppression, mud guards and stays',
          'TM19/20: Body bearers, straps, side boards, doors and hinges, locking devices, tipper bodies, ram and hinges (if applicable)',
          'CS8: Condition of entrance/grab handles', 'TM42: Electrical wiring, equipment and switches', 'TM62: Rear marking and reflectors',
          'TM63: Lamps (including outline markers)', '22/63: Rear lamps (position lights, fog lamps, stop/tail lamps, number plate lamp)', 'TM69: ABS lamp'])
      ].concat(TRAILER_STD) },
    { id: 'pre_mot', name: 'Pre MOT', kind: 'check', types: ['MOT prep'], brake: false, retorque: false,
      sections: [sec('steps', 'Pre MOT steps', ['Brake test carried out', 'Headlight alignment', 'Steam clean', 'Tyre check'])] },
    { id: 'mot_qc', name: 'MOT quality check', kind: 'check', types: ['MOT QC'], brake: false, retorque: false,
      note: 'Shift supervisor signs off once every item is done and before the vehicle is presented for MOT.',
      sections: [sec('qc', 'Checks', ['VTG6 plate displayed', 'Tyre data checked', 'RPC and ADS certificate (if required), advise if not received for MOT',
        'Seats and seat belts', 'Mirrors and glass', 'Tachograph dates and paper', 'RSL plaque', 'Operation of all lights', 'Headlamp aim, loaded',
        'Fuel cap and tank', 'Fuel tanker: check for leaks when loaded', 'All body bolts rechecked', 'All brake pipes checked for rubbing and security',
        'Rechecked for air leaks', 'All electrical cables checked for security and wires', 'Road wheel hubs and tyres', 'Side guard and under run bars',
        'Spray suppression, wheel arches', 'Bumpers, sharp edges'])] },
    { id: 'engine_service', name: 'Engine service', kind: 'service', types: ['Service', 'Engine service'], brake: false, retorque: false,
      sections: [sec('svc', 'Maintenance: engine service', ['Engine oil flush/additive', 'Engine oil change', 'Engine oil filter change', 'Antifreeze test',
        'Gearbox level check', 'Axle level check', 'Fuel filter change', 'Fuel/water separator filter change', 'Air filter remove and clean',
        'Screen wash check/adjust', 'SCR system/AdBlue filter', 'Air dryer cartridge', 'Pollen filter change', 'Other'])] },
    { id: 'y_service', name: 'Y service', kind: 'service', types: ['Y service'], brake: false, retorque: false,
      sections: [sec('y', 'Y service', ['Replace diff oil', 'Replace gearbox oil'])] }
  ];

  WS.form = function (id) { return WS.FORMS.filter(function (f) { return f.id === id; })[0] || null; };
  /* how many axles a vehicle has, from its type, class or weight (a 32t rigid is an 8x4, four axles; 24 to 28t a six
     wheeler, three; a trailer three unless it says two). Used to start the inspection sheet and to price the service. */
  WS.expectedAxles = WS.expectedAxles || function (v) {
    if (!v) return 2;
    var t = String(v.type || '') + ' ' + String(v.class || '') + ' ' + String(v.model || ''), m = /(\d+(?:\.\d+)?)\s*t\b/i.exec(t), w = m ? +m[1] : (+v.weightKg ? +v.weightKg / 1000 : 0);
    if (/\b8x[24]\b|4 axle/i.test(t)) return 4;
    if (/\b6x[24]\b|3 axle|tri[- ]?axle/i.test(t)) return 3;
    if (WS.isTrailer && WS.isTrailer(v)) return /2 axle|tandem/i.test(t) ? 2 : /single axle|1 axle/i.test(t) ? 1 : 3;
    if (/tractor/i.test(t) || w > 36) return 3;   // an artic tractor unit (a 44t is the train weight): usually a 6x2
    if (w >= 30) return 4;
    if (w >= 23) return 3;
    return 2;
  };
  WS.axleLayoutFor = WS.axleLayoutFor || function (v) {
    if (WS.isTrailer && WS.isTrailer(v)) { var n = WS.expectedAxles(v), out = []; for (var i = 0; i < n; i++) out.push('single'); return out; }
    return { 4: ['steer', 'steer', 'twin', 'twin'], 3: ['steer', 'twin', 'twin'] }[WS.expectedAxles(v)] || ['steer', 'twin'];
  };
  /* the customer's own number for a vehicle (their fleet number, like 78856X on a C number trailer), when it is not just the
     reg again (George's video, 3 Dec: "we could put their special number, not just a C number"). Shown small beside the reg. */
  WS.fleetNo = function (v) {
    var f = v && String(v.fleetNo || '').trim();
    return f && f.replace(/\s/g, '').toUpperCase() !== String(v.reg || '').replace(/\s/g, '').toUpperCase() ? f : '';
  };
  /* shown in the same size and weight as the reg (Lily, 3 Dec 12:42: "I need them ideally as that number... and then the C number
     next to it, because that's how it is on Truckfile") */
  /* on a C number trailer their own number goes first and the C number after it, the way the Truckfile planner shows them
     (3 Dec 13:56: "their number first and then the C number next to it... not with the C number first"). A vehicle with a
     real reg keeps the reg first and their number after it. */
  /* Settings > Vehicles, "Show their own number first" (3 Dec 13:56 and 55771): 'cnumber' (the standard) puts their number first
     on a C number trailer only; 'all' on every vehicle that has its own number; 'off' always the reg first. */
  WS.ownFirstMode = function () { var m = ((WS.state && WS.state.settings) || {}).ownNumberFirst; return m === 'all' || m === 'off' ? m : 'cnumber'; };
  WS.fleetFirst = function (v) {
    if (!WS.fleetNo(v)) return false;
    var m = WS.ownFirstMode();
    return m === 'all' ? true : m === 'off' ? false : /^C\d{4,}$/i.test(String(v.reg || '').replace(/\s/g, ''));
  };
  /* the same as plain text, for PDFs, messages and lists: "68046XC · C576248" or "LN67 AED · 74" */
  WS.regText = function (v) { if (!v) return ''; var f = WS.fleetNo(v); return f ? (WS.fleetFirst(v) ? f + ' · ' + (v.reg || '') : (v.reg || '') + ' · ' + f) : (v.reg || v.fleetNo || ''); };
  WS.fleetLead = function (v) { return WS.fleetFirst(v) ? '<span class="fno">' + WS.esc(WS.fleetNo(v)) + ' · </span>' : ''; };
  WS.fleetTag = function (v) { var f = WS.fleetNo(v); return f && !WS.fleetFirst(v) ? '<span class="fno"> · ' + WS.esc(f) + '</span>' : ''; };
  if (!document.getElementById('fnoCss')) { var fc = document.createElement('style'); fc.id = 'fnoCss'; fc.textContent = '.fno{font:inherit;color:inherit;white-space:nowrap}'; document.head.appendChild(fc); }
  /* the parts a job is waiting for (partsdesk.js on the office, the iPad's Waiting on parts): j.partsWait */
  WS.partsWaiting = function (j) { return (j && j.partsWait || []).filter(function (p) { return p.status !== 'arrived'; }); };

  /* add a part a job is waiting for; the job goes to Waiting on parts */
  WS.addPartsWait = function (j, part, by) {
    var name = String(part.name || '').trim().slice(0, 120);
    if (!j || !name) return null;
    var e = { id: 'pw' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5), name: name, partNo: String(part.partNo || '').trim().slice(0, 60), qty: Math.max(1, parseFloat(part.qty) || 1),
      note: String(part.note || '').trim().slice(0, 300), by: by || 'Office', at: WS.nowStamp(), status: 'waiting' };
    j.partsWait = (j.partsWait || []).concat([e]);
    if (j.status !== 'done' && j.status !== 'cancelled' && j.status !== 'qc') j.status = 'waiting_parts';
    WS.audit(j, e.by, 'Waiting on parts: ' + e.qty + ' x ' + e.name + (e.partNo ? ' (' + e.partNo + ')' : '') + (e.note ? '. ' + e.note : ''));
    return e;
  };

  /* time off (George, 3 Dec 13:30: "if we need to add a holiday... we want to use this as a holiday planner as well, and also
     that will allow us to know that when we're booking in work we don't have those technicians available on that day").
     Kept on the technician: f.timeOff = [{ id, kind: Holiday | Sick | Other, from, to, hours (blank: the whole day), note, by, at }]. */
  WS.TIME_OFF_KINDS = ['Holiday', 'Sick', 'Other'];
  WS.dayHoursOf = function (f) { return +(f && f.dayHours) || +((WS.state.settings || {}).dayHours) || 8; };
  WS.timeOff = function (fid, d) {
    var f = WS.fitter && WS.fitter(fid); if (!f || !d) return null;
    return (f.timeOff || []).filter(function (e) { return !e.removed && e.from <= d && d <= (e.to || e.from); })[0] || null;
  };
  WS.offHours = function (fid, d) {
    var e = WS.timeOff(fid, d); if (!e) return 0;
    var wd = WS.parse ? WS.parse(d).getDay() : 1; if (wd === 0 || wd === 6) return 0;
    var full = WS.dayHoursOf(WS.fitter(fid));
    return +e.hours > 0 ? Math.min(full, +e.hours) : full;
  };
  WS.capOn = function (f, d) { return Math.max(0, WS.dayHoursOf(f) - WS.offHours(f.id, d)); };
  WS.offLabel = function (e) { return e ? e.kind + (+e.hours > 0 ? ' ' + e.hours + 'h' : '') : ''; };
  /* more than one photo on a defect (08:00, 4 Dec): the first stays on the job as before (it works with no signal); every
     other photo goes to Noble's own file store (job-docs, staff only) and the job keeps only where it is: d.photos =
     [{ path, at, by }]. They are shown with a link from the store that lasts five minutes. */
  WS.DEF_PHOTOS_MAX = 100000;   // 4 Dec: no limit (Lily)
  var dpCache = {};
  WS.storePhotoUrl = function (path) {
    var c = dpCache[path]; if (c && Date.now() - c.at < 240000) return Promise.resolve(c.url);
    if (!(window.NB && NB.sb && NB.sb.storage)) return Promise.resolve('');
    return NB.sb.storage.from('job-docs').createSignedUrl(path, 300).then(function (r) {
      var u = r && r.data && (r.data.signedUrl || r.data.signedURL) || ''; if (u) dpCache[path] = { url: u, at: Date.now() }; return u;
    }, function () { return ''; });
  };
  WS.fillStorePhotos = function (root) {
    WS.fillStoreVideos(root);
    ((root || document).querySelectorAll('img[data-dpx]:not([data-dpok])') || []).forEach(function (im) {
      im.setAttribute('data-dpok', '1');
      WS.storePhotoUrl(im.dataset.dpx).then(function (u) { if (u) { im.src = u; im.style.cursor = 'zoom-in'; im.onclick = function () { window.open(u, '_blank'); }; } else im.alt = 'photo (needs signal)'; });
    });
    // a photo still waiting on the iPad: this device shows it from its queue; any other device says it is on its way
    ((root || document).querySelectorAll('img[data-dpq]:not([data-dpok])') || []).forEach(function (im) {
      im.setAttribute('data-dpok', '1');
      WS.photoQ.src(im.dataset.dpq).then(function (u) {
        if (u) { im.src = u; return; }
        var s = document.createElement('span'); s.className = 'thumb pqwait'; s.textContent = 'Photo on its way from the iPad';
        s.style.cssText = 'display:inline-flex;align-items:center;justify-content:center;text-align:center;font-size:11px;padding:4px;border:1px dashed var(--line,#ccc);color:var(--muted,#777)';
        if (im.parentNode) im.parentNode.replaceChild(s, im);
      });
    });
  };
  /* a picture kept in a record (22 Dec, white screens on the iPads: pictures out of the records): an old one inline (a data:
     link), one in the file store ({ path }) or one still on this iPad waiting to go up ({ q }). One tag for all three; a stored
     one is filled in by itself on any screen (below). */
  WS.photoTag = function (p, cls, alt, extra) {
    cls = cls || 'thumb'; alt = WS.esc(alt || 'photo'); extra = extra || '';
    if (typeof p === 'string') return p ? '<img class="' + cls + '" src="' + WS.esc(p) + '" alt="' + alt + '"' + extra + '>' : '';
    if (p && p.path) return '<img class="' + cls + '" data-dpx="' + WS.esc(p.path) + '" alt="' + alt + '"' + extra + '>';
    if (p && p.q) return '<img class="' + cls + '" data-dpq="' + WS.esc(p.q) + '" alt="' + alt + ' (waiting to upload)"' + extra + '>';
    return '';
  };
  /* a photo taken now: kept on this device and up to the file store by itself (the record keeps only { q } then { path }),
     never inside the record. With no file store (the demo) it stays as it was. done(mark) */
  WS.keepPhoto = function (jobId, url, by, done, hold) {
    if (!(window.NB && WS.photoQ && jobId)) { done(url); return; }
    WS.photoQ.add(jobId, url, by || '', { hold: !!hold }).then(function (m) { done(m); if (!hold) WS.photoQ.flush(); },
      function () { WS.toast('That photo could not be kept on this device. Try again.', 'bad'); });
  };
  if (window.MutationObserver) {   // any screen that draws a stored picture: filled in a moment later
    var fsT = null;
    new MutationObserver(function () {
      if (fsT || !WS.fillStorePhotos) return;
      fsT = setTimeout(function () { fsT = null; if (document.querySelector('img[data-dpx]:not([data-dpok]),img[data-dpq]:not([data-dpok])')) WS.fillStorePhotos(document); }, 80);
    }).observe(document.documentElement, { childList: true, subtree: true });
  }
  WS.storePhotoHtml = function (d, rmKey) {
    var ph = d.photos || [];
    return ph.concat(d.videos || []).map(function (p, n) {
      if (p && p.kind === 'video') return WS.storeVideoHtml(p, rmKey, n - ph.length);
      if (p && p.path) return '<img class="thumb" data-dpx="' + WS.esc(p.path) + '" alt="defect photo">';
      if (p && p.q) return '<span class="pqw" style="display:inline-flex;flex-direction:column;align-items:center;gap:2px"><img class="thumb" data-dpq="' + WS.esc(p.q) + '" alt="photo waiting to upload"><small class="muted" style="font-size:10px">Waiting to upload</small></span>';
      return '';
    }).join('');
  };
  /* RECTIFICATION PHOTOS (Danielle 56368, 8 Dec: "add a photo of the rectification, what was done"). On the Rectification box
     on the iPad and in the office, beside the defect photos. As many as needed, through the same photo queue as defect
     photos: the job keeps only { q, at, by } and then where it is in the file store (j.rectPhotos), never the photo itself.
     Shown big with the write up on the office job card and Pass QC, and on the inspection report as Rectification photo. */
  WS.rectPhotoList = function (j) { return ((j && j.rectPhotos) || []).filter(function (p) { return p && (p.path || p.q); }); };
  WS.rectPhotoBtn = function (j, capture) {
    var n = WS.rectPhotoList(j).length;
    return '<label class="btn alt sm rectph-add">' + (n ? '+ Add another rectification photo' : 'Add rectification photo') +
      '<input type="file" accept="image/*"' + (capture ? ' capture="environment"' : '') + ' data-rectph="' + WS.esc(j.id) + '" hidden></label>';
  };
  /* o.big: the office size; o.add: the Add button after the photos (o.capture: the iPad's camera) */
  WS.rectPhotosHtml = function (j, o) {
    o = o || {};
    var ph = WS.rectPhotoList(j);
    if (!ph.length && !o.add) return '';
    var w = o.big ? 220 : 130, h = o.big ? 165 : 98;
    var st = 'width:' + w + 'px;height:' + h + 'px;object-fit:cover;border-radius:10px;border:1px solid var(--line,#ddd);display:block';
    return '<div class="rectph" style="margin-top:10px">' +
      (ph.length ? '<div class="rectph-h" style="font-weight:800;font-size:' + (o.big ? '17px' : '15px') + ';margin-bottom:6px">Rectification photo' + (ph.length > 1 ? 's (' + ph.length + ')' : '') + '</div>' : '') +
      '<div style="display:flex;flex-wrap:wrap;gap:8px;align-items:center">' +
      ph.map(function (p) {
        if (p.path) return '<img class="rph" data-dpx="' + WS.esc(p.path) + '" alt="Rectification photo" style="' + st + '">';
        return '<span class="pqw" style="display:inline-flex;flex-direction:column;align-items:center;gap:2px"><img class="rph" data-dpq="' + WS.esc(p.q) + '" alt="Rectification photo waiting to upload" style="' + st + '"><small class="muted" style="font-size:10px">Waiting to upload</small></span>';
      }).join('') +
      (o.add ? WS.rectPhotoBtn(j, o.capture) : '') + '</div></div>';
  };
  /* a photo picked: shrunk, kept on this device, the mark on the job, then up to the store. by: a name or a function for one */
  WS.rectPhotoAdd = function (j, file, by, done) {
    WS.readPhoto(file, function (url) {
      if (!url) { WS.toast('That photo could not be read. Try again.', 'bad'); return; }
      var who = typeof by === 'function' ? by() : by || '';
      WS.photoQ.add(j.id, url, who).then(function (m) {
        var jj = WS.job(j.id) || j;
        jj.rectPhotos = (jj.rectPhotos || []).concat([m]);
        WS.audit(jj, who || 'Office', 'Rectification photo added');
        WS.save();
        if (done) done(jj, m);
        WS.photoQ.flush().then(function () {
          WS.photoQ.src(m.q);
          if (!m.path) WS.toast('Rectification photo saved on this device. It uploads by itself when there is signal.', 'ok');
        });
      }, function () { WS.toast('That photo could not be kept on this device. Try again.', 'bad'); });
    });
  };
  WS.wireRectPhotos = function (root, by, done) {
    ((root || document).querySelectorAll('input[data-rectph]') || []).forEach(function (inp) {
      inp.onchange = function () {
        var j = WS.job(inp.dataset.rectph), f = inp.files && inp.files[0];
        if (!j || !f) return;
        WS.rectPhotoAdd(j, f, by, done);
        try { inp.value = ''; } catch (e) { }
      };
    });
  };
  /* VIDEOS on defects and advisories (Lily 55915, 4 Dec: "we need to be able to add videos as well as photos to show the office
     what's wrong with the truck"). Clips of up to 60 seconds, kept on the iPad in the same queue as photos and uploaded by
     themselves to jobs/<job>/videos/. The job keeps only a mark { q or path, kind: 'video', dur, size, at, by } in d.videos.
     dur is null when the length could not be read (6 Dec). On screen the office plays them; on paper and the PDF they are
     "Video attached (0:24)" with a link that plays it. */
  WS.VIDEO_MAX_SECS = 60;
  WS.VIDEO_MAX_BYTES = 50 * 1024 * 1024;   // the job-docs bucket's file limit for videos
  WS.VIDEO_STOP_BYTES = 45 * 1024 * 1024;  // the in-app recorder stops itself here and keeps what it has (6 Dec)
  WS.VIDEO_LINK_SECS = 7 * 24 * 3600;      // a printed or PDF link plays for 7 days
  WS.VIDEO_META_MS = 5000;                 // how long a picked video has to say how long it is
  var dvCache = {};
  function vlen(n) { n = +n; if (!isFinite(n) || n < 0) return ''; n = Math.round(n); return Math.floor(n / 60) + ':' + ('0' + (n % 60)).slice(-2); }
  function vext(type) { type = String(type || ''); return /quicktime/.test(type) ? 'mov' : /webm/.test(type) ? 'webm' : 'mp4'; }
  function vlenTxt(p) { return p.dur > 0 ? ' (' + vlen(p.dur) + ')' : p.dur === null ? ' (length not known)' : ''; }
  /* the three kinds the store takes (6 Dec): every video is one of them or is not added at all, so nothing sits in the queue
     that the store will refuse for ever. An iPad .m4v is an mp4. */
  WS.videoType = function (type, name) {
    type = String(type || '').toLowerCase().split(';')[0].trim(); name = String(name || '').toLowerCase();
    if (type === 'video/mp4' || type === 'video/x-m4v' || (!type && /\.(mp4|m4v)$/.test(name))) return 'video/mp4';
    if (type === 'video/quicktime' || (!type && /\.mov$/.test(name))) return 'video/quicktime';
    if (type === 'video/webm' || (!type && /\.webm$/.test(name))) return 'video/webm';
    return '';
  };
  if (typeof document !== 'undefined' && !document.getElementById('vclipCss')) {
    var vcss = document.createElement('style'); vcss.id = 'vclipCss';
    vcss.textContent = '.vclip{display:inline-flex;flex-direction:column;align-items:flex-start;gap:2px;vertical-align:top}' +
      '.vclip video{width:180px;height:120px;border-radius:10px;background:#000;border:1px solid var(--line,#ccc);object-fit:contain}' +
      '.vclip .vprint{display:none}.vclip small{font-size:10px;max-width:180px}' +
      '@media print{.vclip video,.vclip small,.vclip .vwait,.vclip .vrm{display:none!important}.vclip .vprint{display:inline!important;font-size:12px}}';
    (document.head || document.documentElement).appendChild(vcss);
  }
  WS.storeVideoHtml = function (p, rmKey, idx) {
    var len = vlenTxt(p);
    var rm = rmKey ? '<button type="button" class="btn alt sm vrm" data-dvrm="' + WS.esc(rmKey) + '" data-dvid="' + WS.esc(p.q || p.path || '') + '">Remove video</button>' : '';
    if (p.path) return '<span class="vclip"><video data-dvx="' + WS.esc(p.path) + '" controls playsinline preload="metadata" aria-label="defect video"></video>' +
      '<small class="muted">Video' + len + '</small><a class="vprint" data-dvl="' + WS.esc(p.path) + '" target="_blank" rel="noopener">Video attached' + len + '</a>' + rm + '</span>';
    if (p.q) { var wt = WS.videoWaitText(p.q);
      return '<span class="vclip"><video data-dvq="' + WS.esc(p.q) + '" controls playsinline preload="metadata" aria-label="video waiting to upload"></video>' +
        '<small class="muted">Video' + len + ', waiting to upload' + (wt ? ': ' + WS.esc(wt) : '') + '</small><span class="vprint">Video attached' + len + ', still uploading from the iPad</span>' + rm + '</span>'; }
    return '';
  };
  WS.storeVideoUrl = function (path, secs) {
    secs = secs || 3600;
    var k = path + '|' + secs, c = dvCache[k]; if (c && Date.now() - c.at < secs * 500) return Promise.resolve(c.url);
    if (!(window.NB && NB.sb && NB.sb.storage)) return Promise.resolve('');
    return NB.sb.storage.from('job-docs').createSignedUrl(path, secs).then(function (r) {
      var u = r && r.data && (r.data.signedUrl || r.data.signedURL) || '';
      if (u) { var old = dvCache[k]; if (old && old.url !== u && /^blob:/.test(old.url)) try { URL.revokeObjectURL(old.url); } catch (e) { }   // a replaced link is let go
        dvCache[k] = { url: u, at: Date.now() }; }
      return u;
    }, function () { return ''; });
  };
  WS.videoCacheSize = function () { return Object.keys(dvCache).length; };
  /* a video's path from the job it is on (its queue entry has gone: it is in the store) */
  function vPathOf(q) {
    var out = '';
    (function walk(o) { if (out || !o || typeof o !== 'object') return; if (Array.isArray(o)) { o.forEach(walk); return; }
      if (o.q === q && o.path) { out = o.path; return; } Object.keys(o).forEach(function (k) { if (o[k] && typeof o[k] === 'object') walk(o[k]); }); })(WS.state && WS.state.jobs);
    return out;
  }
  function vPlay(v, path) {   // a player switched to the store's link
    v.removeAttribute('data-dvq'); v.setAttribute('data-dvx', path); v.setAttribute('data-dpok', '1');
    return WS.storeVideoUrl(path).then(function (u) { if (u) v.src = u; else { var sm = v.parentNode && v.parentNode.querySelector('small'); if (sm) sm.textContent = 'Video (needs signal to play)'; } });
  }
  WS.fillStoreVideos = function (root) {
    root = root || document;
    (root.querySelectorAll('video[data-dvx]:not([data-dpok])') || []).forEach(function (v) {
      v.setAttribute('data-dpok', '1');
      WS.storeVideoUrl(v.dataset.dvx).then(function (u) { if (u) v.src = u; else { var sm = v.parentNode && v.parentNode.querySelector('small'); if (sm) sm.textContent = 'Video (needs signal to play)'; } });
    });
    (root.querySelectorAll('a[data-dvl]:not([data-dpok])') || []).forEach(function (a) {
      a.setAttribute('data-dpok', '1');
      WS.storeVideoUrl(a.dataset.dvl, WS.VIDEO_LINK_SECS).then(function (u) { if (u) { a.href = u; if (!/play/.test(a.textContent)) a.textContent += ', tap to play (link works for 7 days)'; } });
    });
    (root.querySelectorAll('video[data-dvq]:not([data-dpok])') || []).forEach(function (v) {
      v.setAttribute('data-dpok', '1');
      WS.photoQ.src(v.dataset.dvq).then(function (u) {
        if (u) { v.src = u; return; }
        var p = vPathOf(v.dataset.dvq); if (p) return vPlay(v, p);   // already in the store: this iPad plays it from there too
        var s = document.createElement('span'); s.className = 'thumb pqwait vwait'; s.textContent = 'Video on its way from the iPad';
        s.style.cssText = 'display:inline-flex;align-items:center;justify-content:center;text-align:center;font-size:11px;padding:4px;width:180px;height:60px;border:1px dashed var(--line,#ccc);color:var(--muted,#777)';
        if (v.parentNode) v.parentNode.replaceChild(s, v);
      });
    });
  };
  /* a video Blob to the store at its path (a retry lands on the same file). Afterwards it plays from the store's link, so the
     clip is not held in memory (6 Dec) */
  WS.putStoreVideo = function (jobId, blob, path, type) {
    if (!(window.NB && NB.sb && NB.sb.storage) || (navigator && navigator.onLine === false)) return Promise.reject(new Error('signal'));
    type = type || blob.type || 'video/mp4';
    return NB.sb.storage.from('job-docs').upload(path, blob, { contentType: type, upsert: false }).then(function (r) {
      if (r && r.error && !/exist|duplicate|409/i.test((r.error.message || '') + ' ' + (r.error.statusCode || r.error.status || ''))) throw new Error(r.error.message || 'upload');
      return { path: path };
    });
  };
  WS.videoLen = vlen;
  WS.videoExt = vext;
  WS.videoSize = function (n) { n = +n || 0; return n >= 1048576 ? (n / 1048576).toFixed(1) + 'MB' : Math.max(1, Math.round(n / 1024)) + 'KB'; };

  /* recording on the iPad: the app's own recorder where the browser has one (rear camera, asks for 1280x720 at up to 30 frames,
     1.5 Mbps video and 64 kbps sound, so 60 seconds is about 12MB; H.264 mp4 where the browser makes it, which iPad Safari does).
     It stops by itself at 60 seconds, or near the size limit, and KEEPS what it recorded (6 Dec: a full minute is never thrown
     away). Else, or if the camera will not start, the iPad's own camera, checked for kind, length and size before it is kept. */
  WS.canRecordVideo = function () { return !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia && window.MediaRecorder); };
  WS.videoBtnHtml = function (key, d) {
    var lab = (d && (d.videos || []).length) ? '+ Add another video' : 'Add video';
    return WS.canRecordVideo() ? '<button type="button" class="btn alt sm" data-dvd="' + WS.esc(key) + '">' + lab + '</button>'
      : '<label class="btn alt sm">' + lab + '<input type="file" accept="video/*" capture="environment" data-dvf="' + WS.esc(key) + '" hidden></label>';
  };
  WS.videoFromFile = function (file, done) {
    if (!file) return;
    if (!/^video\//.test(file.type || '') && !/\.(mov|mp4|m4v|webm|3gp|3gpp|3g2|avi|mkv|wmv)$/i.test(file.name || '')) { WS.toast('That is not a video. Pick or record a video.', 'bad'); return; }
    var type = WS.videoType(file.type, file.name);
    if (!type) { WS.toast('This kind of video cannot be added. Record it in the app or with the iPad camera.', 'bad'); return; }
    if (file.size > WS.VIDEO_MAX_BYTES) { WS.toast('That video is ' + Math.round(file.size / 1048576) + 'MB, too big to send. Keep it to ' + WS.VIDEO_MAX_SECS + ' seconds and record it again.', 'bad'); return; }
    var blob = file.type === type ? file : new Blob([file], { type: type });
    /* its length: the player is put on the page (hidden, muted, inline) because an iPad only reads a video's length then. A
       length that never comes, or cannot be read, is "not known": the video is still taken on its size (6 Dec) */
    var v = document.createElement('video'), u = URL.createObjectURL(blob), fin = false, seek = false, tmo = null;
    v.muted = true; v.preload = 'metadata'; v.setAttribute('playsinline', ''); v.setAttribute('muted', ''); v.setAttribute('aria-hidden', 'true'); v.className = 'vmeta';
    v.style.cssText = 'position:fixed;left:0;top:0;width:2px;height:2px;opacity:0;pointer-events:none';
    var go = function (dur) {
      if (fin) return; fin = true; clearTimeout(tmo);
      v.onloadedmetadata = v.ondurationchange = v.onerror = null; v.removeAttribute('src'); try { v.load(); } catch (e) { } if (v.parentNode) v.parentNode.removeChild(v); URL.revokeObjectURL(u);
      var known = isFinite(dur) && dur > 0;
      if (known && dur > WS.VIDEO_MAX_SECS + 2) { WS.toast('That video is ' + vlen(dur) + ' long. Keep it to ' + WS.VIDEO_MAX_SECS + ' seconds: record a shorter one.', 'bad'); return; }
      done(blob, { dur: known ? dur : null });
    };
    var look = function () {
      var d = v.duration;
      if (isFinite(d) && d > 0) go(d);
      else if (d === Infinity && !seek) { seek = true; try { v.currentTime = 1e101; } catch (e) { } }   // a recorded webm says Infinity until it is read to the end
    };
    v.onloadedmetadata = look; v.ondurationchange = look;
    v.onerror = function () { go(NaN); };   // a format this browser cannot read: the size limit still holds
    tmo = setTimeout(function () { go(NaN); }, WS.VIDEO_META_MS);
    (document.body || document.documentElement).appendChild(v);
    v.src = u;
  };
  WS.recordVideo = function (done) {
    if (document.querySelector('.vrec')) return;   // already open: a second tap does nothing
    var max = WS.VIDEO_MAX_SECS, ov = document.createElement('div'), stream = null, rec = null, chunks = [], bytes = 0, t0 = 0, tm = null, blob = null, dur = 0, mime = '', why = '', prev = '', saving = false;
    ov.className = 'vrec';
    ov.style.cssText = 'position:fixed;inset:0;z-index:9999;background:#000;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:12px;padding:16px;color:#fff';
    ov.innerHTML = '<video id="vrLive" autoplay muted playsinline style="max-width:100%;max-height:62vh;border-radius:12px;background:#111"></video>' +
      '<div id="vrMsg" style="font-size:16px;font-weight:700;text-align:center">Starting the camera</div>' +
      '<div class="inline" style="gap:10px;flex-wrap:wrap;justify-content:center">' +
      '<button type="button" class="btn" id="vrGo" disabled>Start recording</button><button type="button" class="btn" id="vrStop" hidden>Stop</button>' +
      '<button type="button" class="btn" id="vrUse" hidden>Use this video</button><button type="button" class="btn alt" id="vrAgain" hidden>Record again</button>' +
      '<label class="btn alt" id="vrPick" hidden>Use the iPad camera instead<input type="file" accept="video/*" capture="environment" id="vrFile" hidden></label>' +
      '<button type="button" class="btn alt" id="vrX">Cancel</button></div>';
    document.body.appendChild(ov);
    var $v = function (id) { return ov.querySelector('#' + id); }, live = $v('vrLive'), msg = $v('vrMsg');
    function show(ids) { ['vrGo', 'vrStop', 'vrUse', 'vrAgain'].forEach(function (id) { $v(id).hidden = ids.indexOf(id) < 0; }); }
    function unprev() { live.removeAttribute('src'); if (prev) { try { URL.revokeObjectURL(prev); } catch (e) { } prev = ''; } }   // off the player first, then let go
    function end() { clearInterval(tm); if (rec && rec.state === 'recording') { rec.onstop = null; try { rec.stop(); } catch (e) { } } unprev(); if (stream) stream.getTracks().forEach(function (t) { t.stop(); }); ov.remove(); }
    function fallback(why) { msg.textContent = why + ' Use the iPad camera instead (' + max + ' seconds at most).'; show([]); $v('vrPick').hidden = false; }
    $v('vrX').onclick = end;
    $v('vrFile').onchange = function () { var f = this.files && this.files[0]; if (!f) return; end(); WS.videoFromFile(f, function (bl, m) { return done(bl, m, true); }); };
    var want = { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 720 }, frameRate: { ideal: 30, max: 30 } };
    navigator.mediaDevices.getUserMedia({ video: want, audio: true })
      .catch(function () { return navigator.mediaDevices.getUserMedia({ video: want }); })   // no microphone: video only
      .then(function (st) {
        stream = st; live.srcObject = st; msg.textContent = 'Point it at the problem, then Start recording. It stops by itself at ' + max + ' seconds.';
        $v('vrGo').disabled = false; show(['vrGo']);
      }, function () { fallback('The camera would not start in the app.'); });
    function stopFor(w) { if (rec && rec.state === 'recording') { why = w; rec.stop(); } }
    $v('vrGo').onclick = function () {
      // H.264 mp4 first (plays everywhere, the office laptops included), webm where that is all the browser makes
      rec = null; mime = '';
      WS.VIDEO_MIMES.forEach(function (m) {
        if (rec || !(MediaRecorder.isTypeSupported && MediaRecorder.isTypeSupported(m))) return;
        try { rec = new MediaRecorder(stream, { mimeType: m, videoBitsPerSecond: WS.VIDEO_BPS, audioBitsPerSecond: 64000 }); mime = m; } catch (e) { rec = null; }
      });
      if (!rec) { fallback('This iPad cannot record in the app.'); return; }
      chunks = []; bytes = 0; blob = null; why = '';
      rec.ondataavailable = function (e) {   // a piece every second, counted as it comes
        if (!e.data || !e.data.size) return;
        chunks.push(e.data); bytes += e.data.size;
        if (bytes >= WS.VIDEO_STOP_BYTES) stopFor('size');
      };
      rec.onstop = function () {
        clearInterval(tm); dur = Math.min(max, (Date.now() - t0) / 1000);
        var type = WS.videoType(rec.mimeType || mime) || WS.videoType(mime);
        if (!type) { fallback('This kind of video cannot be added.'); return; }
        blob = new Blob(chunks, { type: type }); chunks = [];
        if (!blob.size) { msg.textContent = 'Nothing was recorded. Try again.'; show(['vrGo']); return; }
        // the last check (a browser that hands the clip over in one piece is never stopped at 45MB): over the store's limit is refused
        if (blob.size > WS.VIDEO_MAX_BYTES) { msg.textContent = 'That clip is ' + WS.videoSize(blob.size) + ', too big to send. Record again and keep it shorter.'; blob = null; show(['vrAgain']); return; }
        live.srcObject = null; live.muted = false; live.controls = true; unprev(); prev = URL.createObjectURL(blob); live.src = prev;
        var secs = Math.round(dur);
        // its length, size and kind, so a real iPad can be checked (6 Dec)
        msg.textContent = 'Video, ' + vlen(dur) + ', ' + WS.videoSize(blob.size) + ', ' + vext(type) + '. ' + (why === 'size' ? 'Stopped at ' + secs + ' seconds, that is as big as a video can be. ' : why === 'time' ? 'Stopped at ' + max + ' seconds, that is as long as a video can be. ' : '') + 'Use it, or record again.';
        $v('vrUse').textContent = 'Use this video'; show(['vrUse', 'vrAgain']);
      };
      t0 = Date.now(); rec.start(1000); show(['vrStop']); msg.textContent = 'Recording 0:00 of ' + vlen(max);
      tm = setInterval(function () { var s = (Date.now() - t0) / 1000; msg.textContent = 'Recording ' + vlen(Math.min(s, max)) + ' of ' + vlen(max); if (s >= max) stopFor('time'); }, 250);
    };
    $v('vrStop').onclick = function () { stopFor(''); };
    $v('vrAgain').onclick = function () { unprev(); live.controls = false; live.muted = true; live.srcObject = stream; blob = null; msg.textContent = 'Ready. Start recording when you are.'; show(['vrGo']); };
    /* Use: the recorder stays open until the clip is safely kept on the iPad; if that fails (storage full) the clip is still
       here with Try again (6 Dec) */
    $v('vrUse').onclick = function () {
      var b = blob, d = dur; if (!b || saving) return;
      saving = true; show([]); msg.textContent = 'Keeping the video on this iPad...';
      Promise.resolve().then(function () { return done(b, { dur: d }); }).then(function () { saving = false; blob = null; end(); }, function (err) {
        saving = false; msg.textContent = 'The video could not be kept on this iPad' + (err && err.message ? ' (' + err.message + ')' : '') + '. It is still here: Try again, or record again.';
        $v('vrUse').textContent = 'Try again'; show(['vrUse', 'vrAgain']);
      });
    };
  };
  WS.VIDEO_BPS = 1500000;
  WS.VIDEO_MIMES = ['video/mp4;codecs=avc1.42E01E,mp4a.40.2', 'video/mp4;codecs=avc1', 'video/mp4', 'video/webm;codecs=vp8,opus', 'video/webm'];
  /* a photo as a data URL to the store: resolves with { path }. A path can be given, so a retry lands on the same file */
  WS.putStorePhoto = function (jobId, dataUrl, path0) {
    if (!(window.NB && NB.sb && NB.sb.storage) || (navigator && navigator.onLine === false)) return Promise.reject(new Error('signal'));
    var b = atob(String(dataUrl).split(',')[1] || ''), a = new Uint8Array(b.length); for (var i = 0; i < b.length; i++) a[i] = b.charCodeAt(i);
    var blob = new Blob([a], { type: 'image/jpeg' });
    var path = path0 || 'jobs/' + String(jobId).replace(/[^A-Za-z0-9._-]+/g, '-') + '/photos/p' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6) + '.jpg';
    return NB.sb.storage.from('job-docs').upload(path, blob, { contentType: 'image/jpeg', upsert: false }).then(function (r) {
      // already there: an earlier try went up but the job was not told before the signal went. Same file, so it counts
      if (r && r.error && !(path0 && /exist|duplicate|409/i.test((r.error.message || '') + ' ' + (r.error.statusCode || r.error.status || '')))) throw new Error(r.error.message || 'upload');
      dpCache[path] = { url: URL.createObjectURL(blob), at: Date.now() }; return { path: path };
    });
  };

  /* EVERY defect and advisory photo waits in a queue on this device until it is in the file store (Lily 55881, 4 Dec: "we
     need it to come off so we can add as many photos as we want"). The job gets { q, at, by } at once, so it is never half
     saved and never grows; the photo itself is kept on the iPad (its own database, so a reload or a flat battery keeps it)
     and shows "Waiting to upload". It goes up by itself when there is signal (straight away, when signal comes back, every
     20 seconds and on every start), then the job gets its path. A photo is only taken off the iPad once the job has its
     path. Photos already on jobs from before keep working as they are. */
  var PQ_DB = 'noble-photo-queue', pqMem = {}, pqBack = 0;
  WS.PQ_BACK = [3000, 10000, 30000];
  function pqOpen() {
    return new Promise(function (res, rej) {
      var r = indexedDB.open(PQ_DB, 1);
      r.onupgradeneeded = function () { if (!r.result.objectStoreNames.contains('p')) r.result.createObjectStore('p', { keyPath: 'q' }); };
      r.onsuccess = function () { res(r.result); }; r.onerror = function () { rej(r.error); };
    });
  }
  function pqDo(mode, fn) {
    return pqOpen().then(function (db) {
      return new Promise(function (res, rej) {
        var t = db.transaction('p', mode), out, rq = fn(t.objectStore('p'));
        if (rq) rq.onsuccess = function () { out = rq.result; };
        t.oncomplete = function () { db.close(); res(out); };
        t.onerror = t.onabort = function () { db.close(); rej(t.error || new Error('queue')); };
      });
    });
  }
  function pqMarks(o, q, out) {   // every { q } in the job: the sheet, finished MOT steps and the defect copies on the job
    if (!o || typeof o !== 'object') return out;
    if (Array.isArray(o)) { o.forEach(function (x) { pqMarks(x, q, out); }); return out; }
    if (o.q === q && !o.path && ('at' in o || 'by' in o)) out.push(o);
    Object.keys(o).forEach(function (k) { var v = o[k]; if (v && typeof v === 'object') pqMarks(v, q, out); });
    return out;
  }
  var flushing = null, pqNext = null, pqTimer = null, pqSoon = null, vRun = null, vUrl = {}, vSaving = 0;
  /* VIDEOS in the queue (6 Dec):
     - a refused video (too big for the bucket, a type it does not take, no bucket) is tried again after 1, 2, 4 ... minutes, at
       most every 30, never every 20 second round. The wait is kept in this device's storage beside the queue (not in the queue
       entry, so the video itself is not written again), so a reload or an update does not send them all again on start.
     - photos go first every round; video uploads run on their own, so a photo never waits behind a slow video.
     - once a video is in the store its entry keeps no video, only where it went, until the database has the path.
     - a video whose job has gone from this device (deleted) for a day is dropped. Photos wait for their job as before. */
  var VW_KEY = 'noble-video-wait', vWait = {};
  try { vWait = JSON.parse(localStorage.getItem(VW_KEY) || '{}') || {}; } catch (e) { vWait = {}; }
  function vwSave() { try { localStorage.setItem(VW_KEY, JSON.stringify(vWait)); } catch (e) { } }
  function vwDrop(q) { if (vWait[q]) { delete vWait[q]; vwSave(); } }
  function vFree(q) { if (vUrl[q]) { try { URL.revokeObjectURL(vUrl[q]); } catch (e) { } delete vUrl[q]; } }
  WS.VIDEO_RETRY_MS = 60000; WS.VIDEO_RETRY_MAX = 30 * 60000; WS.VIDEO_ORPHAN_MS = 24 * 3600000;
  function vwWhy(m) {
    m = String(m || '');
    return /size|exceed|too large|payload/i.test(m) ? 'too big for the store' : /mime|type/i.test(m) ? 'the store does not take this kind of video'
      : /bucket/i.test(m) ? 'the store is not set up for videos yet' : /row-level|policy|denied|unauthori|forbidden|40[13]/i.test(m) ? 'the store would not take it from this login' : 'the store said no';
  }
  WS.videoWaitText = function (q) {
    var w = vWait[q]; if (!w || !w.until) return '';
    var d = new Date(w.until); return 'the store refused it (' + vwWhy(w.why) + '), trying again at ' + ('0' + d.getHours()).slice(-2) + ':' + ('0' + d.getMinutes()).slice(-2);
  };
  function vwShow(q) {
    document.querySelectorAll('video[data-dvq="' + q + '"]').forEach(function (v) {
      var sm = v.parentNode && v.parentNode.querySelector('small'), wt = WS.videoWaitText(q);
      if (sm) sm.textContent = sm.textContent.replace(/, waiting to upload.*$/, '') + ', waiting to upload' + (wt ? ': ' + wt : '');
    });
  }
  function isVid(e) { return !!(e && (e.kind === 'video' || e.blob)); }
  function pqReady() { return !!(window.NB && NB.sb && NB.sb.storage) && !(navigator && navigator.onLine === false) && !!(WS.state && WS.state.jobs); }
  function pqDel(q, keepLink) { if (!keepLink) vFree(q); vwDrop(q); return pqDo('readwrite', function (s) { return s['delete'](q); }); }
  var vDropped = {};   // videos taken off by hand: an upload already going is not written back
  /* one queue entry: to the store, the job gets where it is */
  function pqOne(e, r) {
    var vid = isVid(e), j = WS.job ? WS.job(e.jobId) : null;
    if (!j) {
      /* the job is not on this device (not here yet, or deleted). A photo waits for it. A video whose job has been gone a day
         goes to the store at its own path anyway and is then cleared: nothing is thrown away, and the bytes leave the iPad */
      if (!vid || !WS.state.jobs.length) return;
      var w0 = vWait[e.q] || (vWait[e.q] = {});
      if (!w0.orphan) { w0.orphan = Date.now(); vwSave(); return; }
      if (Date.now() - w0.orphan <= WS.VIDEO_ORPHAN_MS) return;
    } else if (vid && vWait[e.q] && vWait[e.q].orphan) { delete vWait[e.q].orphan; if (!vWait[e.q].until) delete vWait[e.q]; vwSave(); }   // it came back
    var marks = j ? pqMarks(j, e.q, []) : [];
    if (e.hold && !e.up && !marks.length) {   // its form is not saved yet: it waits (a day at most)
      if (Date.now() - e.hold > 864e5) return pqDel(e.q);
      return;
    }
    var jp = 'jobs/' + String(e.jobId).replace(/[^A-Za-z0-9._-]+/g, '-');
    var path = vid ? jp + '/videos/' + e.q + '.' + vext(e.type) : jp + '/photos/' + e.q + '.jpg';
    var upShown = function (p) {   // in the store: "Waiting to upload" comes off the photo or video; a video plays from the store
      document.querySelectorAll('img[data-dpq="' + e.q + '"]').forEach(function (im) {
        var w = im.parentNode; if (w && w.className === 'pqw') { var sm = w.querySelector('small'); if (sm) sm.remove(); }
      });
      if (!vid) return;
      var vs = [].slice.call(document.querySelectorAll('video[data-dvq="' + e.q + '"]'));
      vs.forEach(function (v) { var sm = v.parentNode && v.parentNode.querySelector('small'); if (sm) sm.textContent = sm.textContent.replace(/, waiting to upload.*$/, ''); });
      if (!p) { if (!vs.length) vFree(e.q); return; }
      Promise.all(vs.map(function (v) { return vPlay(v, p); })).then(function () { vFree(e.q); }, function () { vFree(e.q); });
    };
    var gone = function (p) { return pqDel(e.q, true).then(function () { r.done++; upShown(p); }); };   // the tile switches to the store first, then the local link goes
    /* in the store already: it stays on this device until the database has the job with the path on it (audit B10:
       it was taken off as soon as the job was saved here, and a save that then failed left the job pointing at nothing) */
    if (e.up) {
      if (marks.length) { marks.forEach(function (m) { m.path = e.up; }); WS.save(); return; }   // the path went missing: put it back
      if (!j) return gone(e.up);   // its job has gone (a video, after a day): it is in the store, nothing to wait for
      if (window.NB && NB.serverHas && !NB.serverHas('jobs', String(e.jobId), e.up)) { r.recheck = true; return; }   // still on its way
      return gone(e.up);
    }
    if (vid && vWait[e.q] && vWait[e.q].until && Date.now() < vWait[e.q].until) return;   // a refused video waits its turn
    if (vid && !e.blob) return pqDel(e.q);   // nothing left to send
    // no mark left on the job (the job already has its path, or the defect was taken off): it still goes to the
    // store, so a photo is never lost, and the job is not touched
    return (vid ? WS.putStoreVideo(e.jobId, e.blob, path, e.type) : WS.putStorePhoto(e.jobId, e.dataUrl, path)).then(function (res) {
      /* taken off while it was going up: not written back. The file stays in the store (the logins have no delete rights there) */
      if (vid && vDropped[e.q]) { vwDrop(e.q); return; }
      if (vid) vwDrop(e.q);
      if (!marks.length) return gone(res.path);
      marks.forEach(function (m) { m.path = res.path; }); WS.save();
      e.up = res.path;
      if (vid) { delete e.blob; e.size = 0; }   // the video is in the store: the entry keeps only where it went
      return pqDo('readwrite', function (s) { return s.put(e); }).then(function () {
        r.done++; upShown(res.path);
        if (window.NB && NB.serverHas && NB.serverHas('jobs', String(e.jobId), e.up)) return pqDel(e.q);
        r.recheck = true;
      });
    }, function (err) {   // no signal or the store said no: it stays queued for the next try
      if (vid && err && !(err instanceof TypeError) && err.message !== 'signal') {   // the store said no (no signal or a dropped line is just the next round)
        var n = ((vWait[e.q] || {}).n || 0) + 1;
        vWait[e.q] = { n: n, until: Date.now() + Math.min(WS.VIDEO_RETRY_MAX, WS.VIDEO_RETRY_MS * Math.pow(2, n - 1)), why: String(err && err.message || err || '') };
        vwSave(); vwShow(e.q);
      }
    });
  }
  function pqAfter(r, photos) {
    // uploaded, the job's save still on its way: look again shortly rather than at the 20 second round
    // backing off (5 Dec): 3, 10 then 30 seconds, then only the normal 20 second round, so a job whose save is parked or
    // stuck is not looked at every 3 seconds all day; a round with nothing left to check, or a new photo, starts it again
    if (r.recheck) { if (pqBack < WS.PQ_BACK.length) { clearTimeout(pqSoon); pqSoon = setTimeout(WS.photoQ.flush, WS.PQ_BACK[pqBack++]); } }
    else if (photos) pqBack = 0;
    if (WS.photoQ.onChange) WS.photoQ.onChange();
  }
  /* the video uploads: one at a time, on their own, so the photo rounds never wait for them */
  function videoRun() {
    if (vRun) return vRun;
    var r = { done: 0, recheck: false };
    vRun = WS.photoQ.all().then(function (list) {
      return list.filter(function (e) { return isVid(e) && !e.up; }).reduce(function (p, e0) {
        return p.then(function () {   // read again just before it goes: taken off or sent in the meantime, it is left alone
          if (!pqReady() || vDropped[e0.q]) return null;
          return pqDo('readonly', function (s) { return s.get(e0.q); }).then(function (e) { return e && !e.up && !vDropped[e.q] ? pqOne(e, r) : null; });
        });
      }, Promise.resolve());
    }).then(function () { vRun = null; pqAfter(r, false); return r.done; }, function () { vRun = null; return 0; });
    return vRun;
  }
  WS.photoQ = {
    videoWait: function () { return vWait; },
    videoBusy: function () { return !!vRun; },
    /* keep the photo on this device first; resolves with the mark for the job only once it is safely stored */
    /* opt.hold (22 Dec): a photo on a form not saved yet (a write up). It waits on this device until its mark is on the job,
       then goes up; a form never saved leaves it for a day, then it is let go */
    add: function (jobId, dataUrl, by, opt) {
      pqBack = 0;
      var q = 'pq' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
      var e = { q: q, jobId: jobId, dataUrl: dataUrl, at: WS.nowStamp ? WS.nowStamp() : new Date().toISOString(), by: by || '' };
      if (opt && opt.hold) e.hold = Date.now();
      pqMem[q] = dataUrl;
      return pqDo('readwrite', function (s) { return s.put(e); }).then(function () { return { q: q, at: e.at, by: e.by }; });
    },
    /* a video clip (a Blob): kept on this device first, like a photo; the mark says it is a video. Only the three kinds the
       store takes go in (6 Dec). It is not held in memory: it is read back from this device's database when it is played. */
    addVideo: function (jobId, blob, by, meta) {
      var type = WS.videoType(blob && blob.type);
      if (!type) return Promise.reject(new Error('This kind of video cannot be added.'));
      if (blob.size > WS.VIDEO_MAX_BYTES) return Promise.reject(new Error('That video is ' + WS.videoSize(blob.size) + ', too big to send.'));
      if (blob.type !== type) blob = new Blob([blob], { type: type });
      var d = meta && meta.dur, dur = isFinite(d) && d > 0 ? Math.round(d) : null;
      var q = 'pv' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
      var e = { q: q, jobId: jobId, blob: blob, type: type, kind: 'video', dur: dur, size: blob.size, at: WS.nowStamp ? WS.nowStamp() : new Date().toISOString(), by: by || '' };
      vSaving++;
      return pqDo('readwrite', function (s) { return s.put(e); }).then(function () {
        vSaving--; return { q: q, kind: 'video', dur: dur, size: blob.size, type: type, at: e.at, by: e.by };
      }, function (err) { vSaving--; throw err; });
    },
    /* a video being written to this iPad's database: an update must not reload now */
    saving: function () { return vSaving > 0; },
    /* a video taken off before it went: it is not sent at all */
    /* (its tile goes on the redraw, then its link is let go) */
    drop: function (q) { vDropped[q] = true; setTimeout(function () { vFree(q); }, 0); return pqDel(q, true).then(function () { if (WS.photoQ.onChange) WS.photoQ.onChange(); }, function () { }); },
    all: function () { return pqDo('readonly', function (s) { return s.getAll(); }).then(function (l) { return l || []; }, function () { return []; }); },
    local: function (q) { return pqMem[q] || ''; },   // the photo itself, while this device still has it in memory
    src: function (q) {
      if (pqMem[q]) return Promise.resolve(pqMem[q]);
      if (vUrl[q]) return Promise.resolve(vUrl[q]);
      return pqDo('readonly', function (s) { return s.get(q); }).then(function (e) {
        if (!e) return '';
        if (e.blob) { vUrl[q] = URL.createObjectURL(e.blob); return vUrl[q]; }   // a video, from this device's database
        if (e.dataUrl) { pqMem[q] = e.dataUrl; return e.dataUrl; }
        return '';
      }, function () { return ''; });
    },
    videoUrls: function () { return Object.keys(vUrl).length; },
    /* photos still waiting to go up. One already in the store stays on the device until the database has its path, but it
       is not waiting any more */
    count: function () { return WS.photoQ.all().then(function (l) { return l.filter(function (e) { return !e.up; }).length; }); },
    flush: function () {
      if (flushing) return pqNext || (pqNext = flushing.then(function () { pqNext = null; return WS.photoQ.flush(); }));   // a photo added mid round goes up straight after
      if (!pqReady()) return Promise.resolve(0);
      var r = { done: 0, recheck: false };
      // photos first, every round (and the quick checks on videos already in the store); the video uploads run on their own
      var f = flushing = WS.photoQ.all().then(function (list) {
        return list.filter(function (e) { return !(isVid(e) && !e.up); }).reduce(function (p, e) {
          return p.then(function () { return pqOne(e, r); });
        }, Promise.resolve()).then(function () { if (list.some(function (e) { return isVid(e) && !e.up; })) videoRun(); return r.done; });
      }).then(function (n) { flushing = null; pqAfter(r, true); return n; }, function () { flushing = null; return 0; });
      return f;   // done when the photos are: a video upload goes on by itself (6 Dec)
    },
    /* the photos, then any video upload (started now or already going): for "is it in the store yet?" after adding a video */
    flushAll: function () {
      return WS.photoQ.flush().then(function (n) { var v = vRun || (pqReady() ? videoRun() : null); return v ? v.then(function (m) { return n + m; }) : n; });
    }
  };
  if (typeof window !== 'undefined' && window.indexedDB && !pqTimer) {
    window.addEventListener('online', function () { setTimeout(WS.photoQ.flush, 1500); });
    pqTimer = setInterval(function () { WS.photoQ.flush(); }, 20000);
    setTimeout(WS.photoQ.flush, 4000);
  }
  WS.JOB_PHOTO_LIMIT = 700000;   // a job record stays well under the 1MB the live feed carries (2 Dec): photos stop at 700KB a job
  WS.isTrailer = function (v) {
    if (!v) return false;
    if (/trailer/i.test(v.class || '') || /trailer/i.test(v.type || '')) return true;
    // no type or class set, but the reg is a trailer number (one letter and six numbers, like C640549): a trailer (3 Dec)
    return !v.type && !v.class && /^[A-Z]\d{6}$/.test(String(v.reg || '').toUpperCase().replace(/\s/g, ''));
  };
  /* the sheet for a job: the one picked on the job card, else by job type and whether it is a trailer */
  /* MOT as ONE job in three steps (George's video, 3 Dec): 1 Pre MOT checks (steam clean, headlight alignment, loaded brake
     test, tyres), 2 the full MOT inspection with its defects, 3 final checks before it goes to the MOT. Each step is its own
     sheet on the same job; the next step opens when the one before is signed off (fitter.js). Finished steps are kept in
     j.motSteps; the step being done is j.inspection; j.motStep is 1, 2 or 3. The old three job types still work as before. */
  WS.MOT_STEPS = [{ n: 1, name: 'Pre MOT checks', form: 'pre_mot' }, { n: 2, name: 'MOT inspection', form: 'mot' }, { n: 3, name: 'Final checks before the MOT', form: 'mot_qc' }];
  WS.isMotJob = function (j) { return !!j && j.type === 'MOT'; };
  /* 8 Dec (George's critical task: "MOT job need to go under one umbrella"): a new MOT booking is ONE job card, type MOT.
     The three old types (MOT prep, MOT inspection, MOT QC) are never offered for a new booking; a job that already is one
     keeps its type (keep) and works as before. */
  WS.MOT_OLD = ['MOT prep', 'MOT inspection', 'MOT QC'];
  WS.bookTypes = function (list, keep) {
    var out = [];
    (list || []).forEach(function (t) {
      if (WS.MOT_OLD.indexOf(t) >= 0 && t !== keep) { if (out.indexOf('MOT') < 0 && (list || []).indexOf('MOT') < 0) out.push('MOT'); return; }
      if (out.indexOf(t) < 0) out.push(t);
    });
    if (out.indexOf('MOT') < 0) out.push('MOT');
    return out;
  };
  /* the time on an MOT job split by step: clock time up to step 1's sign off is step 1, then up to step 2's is step 2, the rest step 3 */
  function stampMs(s) { var t = s ? new Date(s).getTime() : NaN; return isNaN(t) ? null : t; }
  WS.motStepTimes = function (j) {
    if (!WS.isMotJob(j)) return null;
    var end = {};
    (j.motSteps || []).forEach(function (x) { var i = x && x.inspection, at = i && (i.lockedAt || (i.sign && i.sign.inspector && i.sign.inspector.at)); var t = stampMs(at); if (t != null) end[x.step] = t; });
    var b = [-Infinity, end[1] != null ? end[1] : Infinity, end[2] != null ? end[2] : Infinity, Infinity], mins = [0, 0, 0, 0], now = Date.now();
    if (b[2] < b[1]) b[2] = b[1];
    (j.clockOns || []).forEach(function (c) {
      var s = stampMs(c && c.start), e = c && c.end ? stampMs(c.end) : now;
      if (s == null || e == null || !(e > s)) return;
      for (var n = 1; n <= 3; n++) { var lo = Math.max(s, b[n - 1]), hi = Math.min(e, b[n]); if (hi > lo) mins[n] += (hi - lo) / 60000; }
    });
    return WS.MOT_STEPS.map(function (st) { return { n: st.n, name: st.name, hours: mins[st.n] / 60 }; });
  };
  WS.motTimesText = function (j) {
    var t = WS.motStepTimes(j); if (!t) return '';
    return t.map(function (x) { return x.n + '. ' + x.name + ' ' + WS.hhmm(x.hours); }).join(' · ');
  };
  /* the chip on a job: an MOT job says which step it is on */
  WS.jobChip = function (j) {
    if (!WS.isMotJob(j)) return j ? j.type : '';
    var done = (j.motSteps || []).length, n = WS.motStepOf(j), fin = done >= 3 || (n === 3 && j.inspection && j.inspection.lockedAt);
    return fin ? 'MOT, all 3 steps done' : 'MOT, step ' + n + ' of 3';
  };
  /* the step an MOT job is on: as recorded, else from the sheet it already has (a job switched to MOT part way) */
  WS.motStepOf = function (j) {
    var n = +(j && j.motStep);
    if (n >= 1 && n <= 3) return n;
    var f = j && j.inspection && j.inspection.formId;
    return f === 'mot_qc' ? 3 : /^mot_/.test(f || '') ? 2 : 1;
  };
  WS.motStepForm = function (j, n) {
    if (n === 1) return WS.form('pre_mot');
    if (n === 3) return WS.form('mot_qc');
    return WS.form(WS.isTrailer(WS.vehicle ? WS.vehicle(j.vehicleId) : null) ? 'mot_trailer' : 'mot_hgv');
  };
  /* An MOT booked as MOT prep or MOT inspection before 8 Dec (Lily 56392, JC16036): the MOT QC job can no longer be booked,
     so Start the QC makes it one MOT job. Its sheet is that step; Step 3: Final checks (the MOT QC sheet) opens on the same
     job when that sheet is completed and locked, straight away if it already is (the same rule as a new MOT job, so the
     control room still signs the locked sheet). Not when an MOT QC job is already booked for the lorry (WS.motOldQc). */
  WS.motOld = function (j) { return !!j && (j.type === 'MOT prep' || j.type === 'MOT inspection') && !j.invoiceId && !/^(done|cancelled)$/.test(j.status || ''); };
  WS.motOldQc = function (j) { return (WS.state.jobs || []).filter(function (x) { return x.id !== j.id && x.vehicleId === j.vehicleId && x.type === 'MOT QC' && !x.invoiceId && !/^(done|cancelled)$/.test(x.status || ''); })[0] || null; };
  WS.motMakeOne = function (j, who) {
    if (!WS.motOld(j) || WS.motOldQc(j)) return 0;
    var was = j.type, i = j.inspection, n = was === 'MOT prep' ? 1 : 2;
    j.type = 'MOT';
    if (i && i.formId) n = WS.motStepOf(j);
    if (i && i.lockedAt && n < 3) {   // that step is locked already: it is done, the next one opens now
      j.motSteps = (j.motSteps || []).filter(function (x) { return x.step !== n; }).concat([{ step: n, inspection: i }]);
      delete j.inspection; n++;
      if (j.status === 'qc') j.status = 'in_progress';
    }
    j.motStep = n;
    WS.audit(j, who || 'Office', 'Start the QC: made one MOT job (was ' + was + '). Step ' + n + ' open: ' + WS.MOT_STEPS[n - 1].name);
    WS.save();
    return n;
  };
  WS.motOldText = function (j) {
    var i = j.inspection, lk = i && i.lockedAt;
    return j.type === 'MOT prep' ? 'Press Start the QC and this becomes one MOT job. The MOT inspection is then step 2 and Step 3: Final checks (the MOT QC sheet) comes after it, on the same job.'
      : lk ? 'Press Start the QC and Step 3: Final checks (the MOT QC sheet) opens on the technician\'s iPad now, on this job.'
      : 'Press Start the QC and this becomes one MOT job. Step 3: Final checks (the MOT QC sheet) opens on the technician\'s iPad, on this job, as soon as the inspection sheet is completed and locked.';
  };
  WS.formFor = function (j) {
    if (!j) return null;
    if (WS.isMotJob(j)) return j.inspection && j.inspection.formId && WS.form(j.inspection.formId) ? WS.form(j.inspection.formId) : WS.motStepForm(j, WS.motStepOf(j));
    if (j.formId) return WS.form(j.formId);
    var pick = (WS.state && WS.state.settings && WS.state.settings.jobForms || {})[j.type];   // Settings > Job types
    if (pick === 'none') return null;
    if (pick && WS.form(pick)) return WS.form(pick);
    var tr = WS.isTrailer(WS.vehicle ? WS.vehicle(j.vehicleId) : null);
    var list = WS.FORMS.filter(function (f) { return f.types.indexOf(j.type) >= 0; });
    return list.filter(function (f) { return f.trailer === undefined || f.trailer === tr; })[0] || list[0] || null;
  };

  /* his job types next to the standard ones */
  if (WS.JOB_TASKS) {
    WS.JOB_TASKS['MOT inspection'] = WS.JOB_TASKS['MOT inspection'] || ['MOT and safety inspection to the sheet', 'Brake test', 'Rectify defects', 'Sign off'];
    WS.JOB_TASKS['MOT QC'] = WS.JOB_TASKS['MOT QC'] || ['Quality check every item', 'Supervisor sign off', 'Present for MOT'];
    WS.JOB_TASKS['MOT'] = WS.JOB_TASKS['MOT'] || [];   // the three steps are the process: no separate checks
    WS.JOB_TASKS['Engine service'] = WS.JOB_TASKS['Engine service'] || ['Engine service to the sheet', 'Road test'];
    WS.JOB_TASKS['Y service'] = WS.JOB_TASKS['Y service'] || ['Replace diff oil', 'Replace gearbox oil', 'Road test'];
  }
  /* the sheets the workshop has edited in Settings replace these, in the office and on the phones */
  WS.syncForms = function () { var f = WS.state && WS.state.settings && WS.state.settings.forms; if (f && f.length) WS.FORMS = f; };
  WS.syncForms();
  if (WS.onChange) WS.onChange(WS.syncForms);
  window.WS = WS;
})();
/* Pre MOT is its steps only (Lily, 4 Dec, 55856: "take off all of this information ... we just want it to have them four on
   there"): no tacho calibration and no tyre, pressure and pad readings, on the iPad or on the report. Kept on the sheet if
   already typed, just not shown. */
/* tyre size and tyre date boxes (4 Dec call, item 16: "tyre size and tyre date boxes on the inspection paperwork", which sheets
   still to say). Off on every sheet until the workshop ticks "Tyre size and date boxes" on that sheet in Settings, Inspection and
   service sheets. Kept per tyre on each axle as a.tsize / a.tdate = { ns: [], os: [] }, the same layout as the tread. The date is
   the 4 figure DOT code on the sidewall, week then year (2419: week 24 of 2019). A sheet that already has any keeps showing them. */
WS.tyreInfoOn = function (i) {
  if (!i) return false;
  var f = WS.form && WS.form(i.formId);
  if (f && f.tyreInfo === true) return true;
  return (i.axles || []).some(function (a) { return ['tsize', 'tdate'].some(function (k) { return a[k] && ['ns', 'os'].some(function (s) { return (a[k][s] || []).some(function (x) { return x !== '' && x != null; }); }); }); });
};
/* a DOT date code: '' (none), or { week, year, age (whole years at the sheet date), bad: 10 years or more } ; null when it is not one */
WS.tyreDate = function (raw, at) {
  var t = String(raw == null ? '' : raw).replace(/\s/g, '');
  if (t === '') return '';
  if (!/^\d{4}$/.test(t)) return null;
  var wk = +t.slice(0, 2), yr = 2000 + +t.slice(2);
  if (wk < 1 || wk > 53) return null;
  var d = at ? new Date(String(at).slice(0, 10) + 'T12:00:00') : new Date(), made = new Date(yr, 0, 1 + (wk - 1) * 7);
  if (made > d) return null;
  var age = Math.floor((d - made) / (365.25 * 86400000));
  return { week: wk, year: yr, age: age, bad: age >= 10, warn: age >= 6 && age < 10 };
};
WS.leanSheet = function (i) { return !!i && (i.formId === 'pre_mot' || /^pre mot( checks)?$/i.test(String(i.formName || '').trim())); };

/* what a sheet has besides its checks (23 Dec, a technician's sheet on an engine service: "the tyre depths and stuff, that's
   irrelevant"). Per sheet in Settings, Sheets: Tyre depths, pressures and brake pads (f.tyres) and Tacho calibration
   (f.tacho). Not set on the sheet: an engine or Y service (kind service) has neither, every other sheet has both, as
   before. A sheet keeps what it had when it was started (i.parts). A sheet started before this shows them as it did when it
   is signed or anything is already in them; an open one with nothing in them follows its sheet. The Pre MOT sheet never
   has them. */
WS.formParts = function (f) { var svc = !!f && f.kind === 'service'; return { tyres: f && f.tyres != null ? !!f.tyres : !svc, tacho: f && f.tacho != null ? !!f.tacho : !svc }; };
WS.sheetHas = function (i, part) {
  if (!i || (WS.leanSheet && WS.leanSheet(i))) return false;
  if (i.parts && typeof i.parts[part] === 'boolean') return i.parts[part];
  var sg = i.sign || {};
  if (i.lockedAt || (sg.inspector && sg.inspector.sig) || (sg.declare && sg.declare.sig)) return true;
  var full = function (x) { if (x == null || x === '' || x === false) return false; if (Array.isArray(x)) return x.some(full); if (typeof x === 'object') return Object.keys(x).some(function (k) { return full(x[k]); }); return true; };
  var h = i.header || {};
  if (part === 'tyres' && (i.padsNA || i.axleNAReason || (i.axles || []).some(function (a) { return a && Object.keys(a).some(function (k) { return k !== 't' && full(a[k]); }); }))) return true;
  if (part === 'tacho' && (h.tachoCal || h.tachoNext || h.tachoNA)) return true;
  var f = WS.form ? WS.form(i.formId) : null;
  return WS.formParts(f || (i.kind === 'service' ? { kind: 'service' } : null))[part];
};
