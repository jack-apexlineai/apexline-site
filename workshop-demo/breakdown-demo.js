/* Demo only: the sample breakdown call out drives itself along, so the office map moves the way it does on a real day.
   Every 20 seconds the technician moves a little closer, until he is nearly there. Nothing like this is in the real system. */
(function () {
  if (!WS.O || !WS.bdStage) return;
  setInterval(function () {
    (WS.state.jobs || []).forEach(function (j) {
      if (!j.bdDemo || WS.bdStage(j) !== 'onway' || !j.breakdown || !j.bdSeen) return;
      var p = { lat: j.breakdown.lat, lng: j.breakdown.lng }, s = j.bdSeen, left = WS.bdMiles(s, p);
      if (left == null || left < 0.25) return;
      var d = new Date(), pt = { lat: Math.round((s.lat + (p.lat - s.lat) * 0.12) * 1e5) / 1e5, lng: Math.round((s.lng + (p.lng - s.lng) * 0.12 + Math.sin(d.getTime() / 9e4) * 0.0004) * 1e5) / 1e5, acc: 12,
        at: WS.stampOf(d).slice(0, -2) + String(d.getSeconds()).padStart(2, '0') };
      j.bdTrail = (j.bdTrail || []).concat([pt]).slice(-300); j.bdSeen = pt;
      WS.save();
    });
  }, 20000);
})();
