/* Find a job from every screen (29 Dec, the owner: "rather than me having to go onto calendar, find a job, literally just go,
   bosh"). A magnifier in the top bar, beside Home, opens Find a job (office2.js O.findJob), as does the F key when nobody is
   typing in a box and no other box is open (/ is already the assistant, W and Cmd or Ctrl and K the menu wheel). Office only:
   the fitter app and the wall screen have no Find a job here. */
(function () {
  var O = WS.O; if (!O) return;
  var ICON = '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="11" cy="11" r="6.5"/><path d="m20 20-4.2-4.2"/></svg>';
  function add() {
    var home = document.getElementById('wsHome');
    if (!home || document.getElementById('wsFind') || !O.findJob) return;
    var b = document.createElement('button');
    b.id = 'wsFind'; b.type = 'button'; b.className = 'ibtn'; b.title = 'Find a job (press F)'; b.setAttribute('aria-label', 'Find a job');
    b.innerHTML = ICON;
    b.onclick = function () { document.body.classList.remove('navopen'); if (O.closeWheel) O.closeWheel(true); O.findJob(); };
    home.parentNode.insertBefore(b, home);
  }
  var b0 = WS.banner;
  if (b0 && !b0._qf) { WS.banner = function () { var r = b0.apply(this, arguments); try { add(); } catch (e) { } return r; }; WS.banner._qf = true; }
  add();
  document.addEventListener('keydown', function (e) {
    if (!O.findJob || !document.getElementById('wsHome')) return;   // the office is open, signed in
    var t = e.target, typing = t && (/^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName) || t.isContentEditable);
    var k = (e.key || '').toLowerCase();
    if (k !== 'f' || e.metaKey || e.ctrlKey || e.altKey || typing) return;
    if (document.querySelector('.mask, .pmask, .lock, #wsAskP') || (O.wheelOpen && O.wheelOpen())) return;   // another box, the assistant or the wheel is open: leave it
    e.preventDefault();
    O.findJob();
  });
})();
