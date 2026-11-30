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
  var CAB_TM = CAB_IM.map(function (x) { return x.replace(/^IM/, 'TM'); });

  var TRAILER_STD = [
    sec('tbrakes', 'Trailer brakes', ['Brake system components, pipes and hoses', 'Brake chambers, slack adjusters and actuators',
      'Brake linings, drums and discs', 'Parking brake', 'EBS and ABS operation and warning', 'Air leaks', 'Coupling heads and seals'], true),
    sec('twheels', 'Trailer wheels and tyres', ['Tyre condition and tread depth', 'Tyre pressures', 'Wheel nut security and indicators'], true),
    sec('tlights', 'Trailer lights and electrics', ['Rear lamps, stop lamps and indicators', 'Side marker and end outline lamps',
      'Reflectors and rear markings', 'Electrical connections and suzies'], true)
  ];

  WS.FORMS = [
    { id: 'hgv_smi', name: 'HGV safety inspection (SMI)', kind: 'pmi', types: ['PMI'], trailer: false, brake: true, retorque: true,
      sections: [sec('cab', 'Cab interior', CAB_IM)].concat(['chassis', 'brakes', 'steer', 'wheels', 'lights', 'exhaust'].map(std).filter(Boolean)) },
    { id: 'trailer_smi', name: 'Trailer safety inspection', kind: 'pmi', types: ['PMI'], trailer: true, brake: true, retorque: true,
      sections: [
        sec('ground', 'Vehicle general at ground level', ['1: Manufacture plate, legal plate', '2/13: Landing legs', '3/10: Spare wheel and carrier',
          '4/14: Wings, mudguards, spray suppression', '5/9: Number plate holder', '6/11: Coupling, king pin, rubbing plate',
          '7/11: Coupling, draw bar, auto coupler', '8/6: Road wheels, studs, nuts, hubs, hubometer']),
        sec('body', 'Trailer body', ['11/19: Security of body', '12/20: Condition of body', '13/9: Side guards, rear under run devices and bumper bars']),
        sec('chassis', 'Trailer chassis and frame', ['14/41: Chassis']),
        sec('susp', 'Trailer suspension', ['15/48: Springs, pins, bushes', '16/48: Suspension units, leaf/coil springs, air bags',
          '17/48: Torsion bars, radius arms, balance beams, bushes', '18/48: Attachment of suspension units'])
      ].concat(TRAILER_STD) },
    { id: 'mot_hgv', name: 'MOT and HGV safety inspection', kind: 'mot', types: ['MOT inspection'], trailer: false, brake: true, retorque: false,
      sections: [sec('cab', 'Cab interior', CAB_TM)].concat(['chassis', 'brakes', 'steer', 'wheels', 'lights', 'exhaust'].map(std).filter(Boolean)) },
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
  WS.isTrailer = function (v) { return !!v && (/trailer/i.test(v.class || '') || /trailer/i.test(v.type || '')); };
  /* the sheet for a job: the one picked on the job card, else by job type and whether it is a trailer */
  WS.formFor = function (j) {
    if (!j) return null;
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
    WS.JOB_TASKS['Engine service'] = WS.JOB_TASKS['Engine service'] || ['Engine service to the sheet', 'Road test'];
    WS.JOB_TASKS['Y service'] = WS.JOB_TASKS['Y service'] || ['Replace diff oil', 'Replace gearbox oil', 'Road test'];
  }
  /* the sheets the workshop has edited in Settings replace these, in the office and on the phones */
  WS.syncForms = function () { var f = WS.state && WS.state.settings && WS.state.settings.forms; if (f && f.length) WS.FORMS = f; };
  WS.syncForms();
  if (WS.onChange) WS.onChange(WS.syncForms);
  window.WS = WS;
})();
