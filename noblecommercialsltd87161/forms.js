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
  WS.storePhotoHtml = function (d) {
    return (d.photos || []).map(function (p) {
      if (p && p.path) return '<img class="thumb" data-dpx="' + WS.esc(p.path) + '" alt="defect photo">';
      if (p && p.q) return '<span class="pqw" style="display:inline-flex;flex-direction:column;align-items:center;gap:2px"><img class="thumb" data-dpq="' + WS.esc(p.q) + '" alt="photo waiting to upload"><small class="muted" style="font-size:10px">Waiting to upload</small></span>';
      return '';
    }).join('');
  };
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
  var flushing = null, pqNext = null, pqTimer = null, pqSoon = null;
  WS.photoQ = {
    /* keep the photo on this device first; resolves with the mark for the job only once it is safely stored */
    add: function (jobId, dataUrl, by) {
      pqBack = 0;
      var q = 'pq' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
      var e = { q: q, jobId: jobId, dataUrl: dataUrl, at: WS.nowStamp ? WS.nowStamp() : new Date().toISOString(), by: by || '' };
      pqMem[q] = dataUrl;
      return pqDo('readwrite', function (s) { return s.put(e); }).then(function () { return { q: q, at: e.at, by: e.by }; });
    },
    all: function () { return pqDo('readonly', function (s) { return s.getAll(); }).then(function (l) { return l || []; }, function () { return []; }); },
    src: function (q) {
      if (pqMem[q]) return Promise.resolve(pqMem[q]);
      return pqDo('readonly', function (s) { return s.get(q); }).then(function (e) { if (e) pqMem[q] = e.dataUrl; return e ? e.dataUrl : ''; }, function () { return ''; });
    },
    /* photos still waiting to go up. One already in the store stays on the device until the database has its path, but it
       is not waiting any more */
    count: function () { return WS.photoQ.all().then(function (l) { return l.filter(function (e) { return !e.up; }).length; }); },
    flush: function () {
      if (flushing) return pqNext || (pqNext = flushing.then(function () { pqNext = null; return WS.photoQ.flush(); }));   // a photo added mid round goes up straight after
      if (!(window.NB && NB.sb && NB.sb.storage) || (navigator && navigator.onLine === false) || !(WS.state && WS.state.jobs)) return Promise.resolve(0);
      var recheck = false;
      flushing = WS.photoQ.all().then(function (list) {
        var done = 0;
        return list.reduce(function (p, e) {
          return p.then(function () {
            var j = WS.job ? WS.job(e.jobId) : null;
            if (!j) return;   // the job is not on this device yet: next time
            var marks = pqMarks(j, e.q, []);
            var path = 'jobs/' + String(e.jobId).replace(/[^A-Za-z0-9._-]+/g, '-') + '/photos/' + e.q + '.jpg';
            var upShown = function () {   // in the store: "Waiting to upload" comes off the photo
              document.querySelectorAll('img[data-dpq="' + e.q + '"]').forEach(function (im) {
                var w = im.parentNode; if (w && w.className === 'pqw') { var sm = w.querySelector('small'); if (sm) sm.remove(); }
              });
            };
            var gone = function () {
              return pqDo('readwrite', function (s) { return s['delete'](e.q); }).then(function () { done++; upShown(); });
            };
            /* in the store already: it stays on this device until the database has the job with the path on it (audit B10:
               it was taken off as soon as the job was saved here, and a save that then failed left the job pointing at nothing) */
            if (e.up) {
              if (marks.length) { marks.forEach(function (m) { m.path = e.up; }); WS.save(); return; }   // the path went missing: put it back
              if (window.NB && NB.serverHas && !NB.serverHas('jobs', String(e.jobId), e.up)) { recheck = true; return; }   // still on its way
              return gone();
            }
            // no mark left on the job (the job already has its path, or the defect was taken off): it still goes to the
            // store, so a photo is never lost, and the job is not touched
            return WS.putStorePhoto(e.jobId, e.dataUrl, path).then(function (r) {
              if (!marks.length) return gone();
              marks.forEach(function (m) { m.path = r.path; }); WS.save();
              e.up = r.path;
              return pqDo('readwrite', function (s) { return s.put(e); }).then(function () {
                done++; upShown();
                if (window.NB && NB.serverHas && NB.serverHas('jobs', String(e.jobId), e.up)) return pqDo('readwrite', function (s) { return s['delete'](e.q); });
                recheck = true;
              });
            }, function () { /* no signal or the store said no: it stays queued for the next try */ });
          });
        }, Promise.resolve()).then(function () { return done; });
      }).then(function (n) {
        flushing = null;
        // uploaded, the job's save still on its way: look again shortly rather than at the 20 second round
        // backing off (5 Dec): 3, 10 then 30 seconds, then only the normal 20 second round, so a job whose save is parked or
        // stuck is not looked at every 3 seconds all day; a round with nothing left to check, or a new photo, starts it again
        if (recheck) { if (pqBack < WS.PQ_BACK.length) { clearTimeout(pqSoon); pqSoon = setTimeout(WS.photoQ.flush, WS.PQ_BACK[pqBack++]); } }
        else pqBack = 0;
        if (WS.photoQ.onChange) WS.photoQ.onChange(); return n;
      }, function () { flushing = null; return 0; });
      return flushing;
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
