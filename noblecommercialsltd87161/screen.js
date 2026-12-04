/* A wall screen login (George, 4 Dec, through Jack: "having the login that only has access to the live view, so you can keep
   that up on his screen").
   Settings > Team > Add a person, role Screen (it ticks "Live view screen only"), and a starting PIN as for anyone. Sign in once
   on the screen's browser: it opens straight on Live view in Full view, edge to edge, with no menu, no top bar and no other
   screen, and it cannot change anything (nothing it does is ever sent). It stays signed in all day: the sign in renews by
   itself, the live feed rejoins after a network drop, the page reloads itself onto a new version when one goes out, and the
   timers keep ticking. Sign out is the small link in the bottom corner, or the office can suspend the login in Team. */
(function () {
  var O = WS.O; if (!O) return;
  WS.isScreen = function (u) { u = u || (WS.me && WS.me()); return !!(u && (u.role === 'Screen' || (u.perms && u.perms.screenOnly))); };
  var css = document.createElement('style');
  css.textContent =
    'body.screen-only>*:not(.shell):not(.toasts):not(#scrOut){display:none !important}' +
    'body.screen-only nav.side,body.screen-only .topbar,body.screen-only #fvBtn,body.screen-only .burger{display:none !important}' +
    'body.screen-only #view{pointer-events:none;user-select:none}' +
    'body.screen-only main{max-width:none !important;margin:0 !important;padding:10px 12px 34px !important}' +
    '#scrOut{position:fixed;left:10px;bottom:8px;z-index:50;font-size:11px;opacity:.35;background:none;border:0;color:var(--muted);cursor:pointer;padding:4px}' +
    '#scrOut:hover{opacity:1;text-decoration:underline}';
  document.head.appendChild(css);
  var on = false;
  function enter() {
    if (on) return; on = true;
    document.body.classList.add('screen-only');
    if (!document.getElementById('scrOut')) {
      var b = document.createElement('button'); b.id = 'scrOut'; b.type = 'button'; b.textContent = 'Sign out of this screen';
      b.onclick = function () { if (window.confirm('Sign this screen out of the Live view?')) { if (window.NB && NB.signOut) NB.signOut(); else if (O.signOut) O.signOut(); } };
      document.body.appendChild(b);
    }
    if (O.fullView) O.fullView(true);
    if (O.screen !== 'live') go0('live');
  }
  // the only screen it ever shows
  var go0 = O.go;
  O.go = WS.go = function (s) { if (WS.isScreen()) { enter(); s = 'live'; } return go0.call(this, s); };
  var r0 = O.render;
  O.render = function () {
    if (WS.isScreen()) { enter(); if (O.screen !== 'live') { O.screen = 'live'; } if (!document.body.classList.contains('fv-wide') && O.fullView) document.body.classList.add('fv-wide'); }
    return r0.apply(this, arguments);
  };
  // it never sends anything: a wall screen only looks
  if (window.NB && NB.canWrite) { var cw0 = NB.canWrite; NB.canWrite = function () { return WS.isScreen() ? false : cw0.apply(this, arguments); }; }
  if (WS.isScreen()) { enter(); if (O.render) O.render(); }
})();
