/* Each technician's own sign in link (Jack, 3 Dec). Settings, Team and permissions: Sign in link on each fitter. The link
   opens the fitter app on "Morning, Gavin" and asks only for his PIN (live.js, myLink), so there is no name box to get
   wrong. Saved to the iPad's home screen it stays his. It does not stop someone picking up the wrong iPad: only a PIN
   nobody else knows does that. */
(function () {
  var esc = WS.esc, O = WS.O;
  WS.signInLink = function (u) {
    var base = location.href.split('#')[0].split('?')[0].replace(/[^/]*$/, '');
    var page = /test-office\.html$/.test(location.pathname) ? 'test-fitter.html' : 'fitter';
    return base + page + '?me=' + encodeURIComponent(String(u.username || '').toLowerCase()) + '&n=' + encodeURIComponent(String(u.first || '').trim());
  };
  function users() { return (WS.state.users || WS.state.settings.users || []); }
  WS.showSignInLink = function (id) {
    var u = users().filter(function (x) { return x.id === id; })[0]; if (!u) return;
    var link = WS.signInLink(u), first = u.first || u.username;
    O.modal('Sign in link for ' + (u.first + ' ' + (u.last || '')).trim(),
      '<div class="hint" style="margin-bottom:10px">Send this to ' + esc(first) + '. He opens it on his iPad or phone and adds it to the home screen. ' +
      'It opens on <b>' + esc('Morning, ' + first) + '</b> and only asks for his PIN, so there is no name to get wrong.</div>' +
      '<input class="in mono" id="silUrl" readonly value="' + esc(link) + '" style="width:100%;margin-bottom:10px" onfocus="this.select()">' +
      '<div class="flagbox">A link does not stop someone picking up the wrong iPad. Only a PIN nobody else knows does that, so each technician keeps his PIN to himself.</div>',
      '', null, '', '<button class="btn" id="silCopy">Copy the link</button>');
    document.getElementById('silCopy').onclick = function () {
      var i = document.getElementById('silUrl'), done = function () { WS.toast('Link copied. Paste it to ' + first + ' on WhatsApp.', 'ok'); };
      try { if (navigator.clipboard && navigator.clipboard.writeText) { navigator.clipboard.writeText(link).then(done, function () { i.select(); document.execCommand('copy'); done(); }); return; } } catch (e) { }
      i.select(); try { document.execCommand('copy'); } catch (e) { } done();
    };
  };
  function install() {
    var t0 = O.teamCard;
    if (t0) O.teamCard = function () {
      var h = t0.apply(this, arguments);
      users().forEach(function (u) {
        if (u.role !== 'Fitter' || !u.username || u.status === 'suspended') return;
        h = h.replace('<button type="button" class="btn alt sm" data-uedit="' + u.id + '">', '<button type="button" class="btn alt sm" data-silink="' + esc(u.id) + '">Sign in link</button><button type="button" class="btn alt sm" data-uedit="' + u.id + '">');
      });
      return h;
    };
    document.addEventListener('click', function (e) {
      var b = e.target && e.target.closest && e.target.closest('[data-silink]');
      if (b) { e.preventDefault(); WS.showSignInLink(b.dataset.silink); }
    });
  }
  var boot0 = O.boot;
  O.boot = function () { install(); return boot0.apply(this, arguments); };
})();
