/* "Did you mean" (2 Dec, JC15995: a reg one letter out was booked in for a customer instead of the lorry already on their
   fleet; the DVLA knew the wrong reg as a real van, so a new vehicle was made and the job never showed under their lorry).
   Before a NEW vehicle is made from a typed reg (Book in, New vehicle, Breakdown, the iPad + Add a job, Make this a job),
   the customer's own fleet, then the whole fleet, is checked for a reg one character different: one changed, added or
   missing, or two side by side swapped; spaces do not count. It asks once, with "Yes, use that one" and "No, it's a new
   vehicle". When the DVLA says a car or van and the customer's fleet is only lorries and trailers, a soft warning line.
   Never blocks. */
(function () {
  var esc = WS.esc || function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return '&#' + c.charCodeAt(0) + ';'; }); };
  function key(s) { return String(s || '').toUpperCase().replace(/[^A-Z0-9]/g, ''); }
  function norm(s) { return WS.normReg ? WS.normReg(s) : String(s || '').toUpperCase().trim(); }
  /* one character different: changed, added, missing, or two side by side swapped */
  function oneOff(a, b) {
    if (!a || !b || a === b) return false;
    var la = a.length, lb = b.length, i;
    if (Math.abs(la - lb) > 1) return false;
    if (la === lb) {
      var d = [];
      for (i = 0; i < la; i++) if (a[i] !== b[i]) { d.push(i); if (d.length > 2) return false; }
      if (d.length === 1) return true;
      return d.length === 2 && d[1] === d[0] + 1 && a[d[0]] === b[d[1]] && a[d[1]] === b[d[0]];
    }
    var s = la < lb ? a : b, l = la < lb ? b : a;
    i = 0; while (i < s.length && s[i] === l[i]) i++;
    return s.slice(i) === l.slice(i + 1);
  }
  WS.regOneOff = function (a, b) { return oneOff(key(a), key(b)); };
  function fleet() { return (WS.state.vehicles || []).filter(function (v) { return v && v.reg && !v.archived && !(WS.isSold && WS.isSold(v)); }); }
  /* the vehicle the reg was most likely meant to be: the customer's own first, then anyone's; none when the reg is on a fleet */
  WS.regNear = function (reg, opId) {
    var k = key(reg), V = fleet();
    if (k.length < 4 || V.some(function (v) { return key(v.reg) === k; })) return null;
    var hit = function (v) { return oneOff(k, key(v.reg)); };
    return (opId ? V.filter(function (v) { return v.operatorId === opId && hit(v); })[0] : null) || V.filter(hit)[0] || null;
  };
  /* light (car or van) or heavy (lorry, bus, trailer): from a vehicle on the fleet */
  function kindOfV(v) {
    var t = String(v.type || '');
    if (/trailer/i.test(t)) return 'heavy';
    if (/^\s*(LCV|van|car)\b|panel van|\bcar\b/i.test(t)) return 'light';
    if (/HGV|PSV|loader|tractor|tipper|rigid|artic|lorry|tanker|\d+(\.\d+)?\s*t\b/i.test(t)) return 'heavy';
    var w = +v.weightKg; return w > 3500 ? 'heavy' : w > 0 ? 'light' : '';
  }
  /* from the DVLA answer (or the fields taken from it): car, van, heavy, or not known */
  function kindOfDv(dv) {
    var ta = String(dv.typeApproval || '').toUpperCase(), w = +(dv.revenueWeight || dv.weightKg) || 0;
    if (/^M1/.test(ta)) return 'car';
    if (/^N1/.test(ta)) return 'van';
    if (/^(N2|N3|M2|M3|O)/.test(ta)) return 'heavy';
    return w > 3500 ? 'heavy' : w > 0 ? 'van' : '';
  }
  WS.regTypeWarn = function (dv, opId, reg) {
    if (!dv || !opId) return '';
    var k = kindOfDv(dv); if (k !== 'car' && k !== 'van') return '';
    var rk = key(reg), mine = fleet().filter(function (v) { return v.operatorId === opId && key(v.reg) !== rk; }).map(kindOfV).filter(Boolean);
    if (!mine.length || mine.indexOf('light') >= 0) return '';
    var mk = dv.make ? (WS.dvlaFields ? WS.dvlaFields(dv).make || dv.make : dv.make) : '', w = +(dv.revenueWeight || dv.weightKg) || 0;
    var o = WS.operator(opId) || {};
    return 'The DVLA says ' + norm(reg) + ' is a ' + k + (mk || w ? ' (' + [mk, w ? w.toLocaleString('en-GB') + 'kg' : ''].filter(Boolean).join(', ') + ')' : '') +
      ', and ' + (o.name || 'this customer') + ' only has lorries and trailers. Check the reg.';
  };
  WS.regTypeWarnHtml = function (dv, opId, reg) {
    var t = WS.regTypeWarn(dv, opId, reg);
    return t ? '<div class="rn-warn" style="margin:8px 0;padding:8px 12px;border-radius:10px;background:#fff4e5;border:1px solid #f0b35a;color:#7a4b00">' + esc(t) + '</div>' : '';
  };
  /* o: { reg, opId, dv (the DVLA answer, if any), box (where to ask), go(choice) } where choice is { v } or { fresh: true }.
     Returns true when it asked (the caller stops and goes again from go), false when there is nothing to ask. */
  var said = {};
  WS.regNearAsk = function (o) {
    var k = key(o.reg) + '|' + (o.opId || '');
    if (!o.box || said[k]) return false;
    var v = WS.regNear(o.reg, o.opId); if (!v) return false;
    var op = WS.operator(v.operatorId) || {}, what = [v.make, v.model].filter(Boolean).join(' ') || v.type || '';
    o.box.innerHTML = '<div class="rn-ask" style="margin:10px 0;padding:12px 14px;border:2px solid var(--warn,#f0b35a);border-radius:12px;background:var(--soft,#fffaf0)">' +
      '<div><b>Did you mean ' + esc(v.reg) + ' (' + esc([what, op.name].filter(Boolean).join(', ')) + ')?</b></div>' +
      '<div class="muted sm" style="margin-top:2px">' + esc(norm(o.reg)) + ' is not on any fleet, and is one character different.</div>' +
      WS.regTypeWarnHtml(o.dv, o.opId, o.reg) +
      '<div class="inline" style="gap:8px;flex-wrap:wrap;margin-top:10px"><button type="button" class="btn" data-rnyes>Yes, use that one</button>' +
      '<button type="button" class="btn alt" data-rnno>No, it\'s a new vehicle</button></div></div>';
    o.box.querySelector('[data-rnyes]').onclick = function () { o.box.innerHTML = ''; o.go({ v: v }); };
    o.box.querySelector('[data-rnno]').onclick = function () { said[k] = 1; o.box.innerHTML = ''; o.go({ fresh: true }); };
    if (o.box.scrollIntoView) try { o.box.scrollIntoView({ block: 'nearest' }); } catch (x) { }
    return true;
  };
})();
