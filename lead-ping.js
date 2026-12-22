/* Lead ping (20 Dec 2026). Loaded on every page with a booking calendar or the enquiry form.
   1. Keeps the ad tags (utm_*, fbclid, gclid) from the first page the visitor landed on, for this visit.
   2. Passes them into the Calendly calendar, so a booking carries the ad it came from.
   3. When someone books in the calendar, tells our "lead-ping" edge function the booking link. The function fetches the
      details from Calendly itself and pings Jack on Telegram, so nothing typed here is trusted.
   enquire.js reads window.__leadUtm and sends the form to the same function. */
(function(){
  var ENDPOINT = 'https://iyxsehwyvriujaixnwow.supabase.co/functions/v1/lead-ping';
  var KEYS = ['utm_source','utm_medium','utm_campaign','utm_content','utm_term','fbclid','gclid'];
  var utm = {};
  try { utm = JSON.parse(sessionStorage.getItem('al_utm') || '{}') || {}; } catch(e){ utm = {}; }
  var q = new URLSearchParams(location.search), fresh = {}, got = false;
  KEYS.forEach(function(k){ var v = q.get(k); if (v) { fresh[k] = String(v).slice(0, 200); got = true; } });
  if (got) { utm = fresh; try { sessionStorage.setItem('al_utm', JSON.stringify(utm)); } catch(e){} }
  window.__leadUtm = utm;
  window.__leadPingUrl = function(){ return window.__LP_ENDPOINT || ENDPOINT; }; // __LP_ENDPOINT: local test hook only

  /* Ad tags into the calendar (Calendly only takes the five utm_ ones). The page's own utm_campaign stays when the
     visitor came with no tags, so we still know which page they booked from. */
  var cals = document.querySelectorAll('.calendly-inline-widget[data-url]');
  if (Object.keys(utm).length) [].forEach.call(cals, function(el){
    try {
      var u = new URL(el.getAttribute('data-url'));
      KEYS.slice(0, 5).forEach(function(k){ if (utm[k]) u.searchParams.set(k, utm[k]); });
      el.setAttribute('data-url', u.toString());
    } catch(e){}
  });

  var sent = {};
  window.addEventListener('message', function(e){
    if (e.origin !== 'https://calendly.com' || !e.data || e.data.event !== 'calendly.event_scheduled') return;
    var uri = e.data.payload && e.data.payload.invitee && e.data.payload.invitee.uri;
    if (!uri || sent[uri]) return; sent[uri] = 1;
    try {
      fetch(window.__leadPingUrl(), { method: 'POST', keepalive: true, headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ kind: 'booking', invitee_uri: uri, page: location.pathname, utm: utm }) }).catch(function(){});
    } catch(err){}
  });
})();
