/* Settings > Team and permissions. Who can sign in, how, and what they can do.
   Sign in secrets are kept in this browser only and never shown, just "set". */
(function () {
  var $ = WS.$, esc = WS.esc, O = WS.O;

  function users() { return (WS.state.users || []).filter(function (u) { return u.status !== 'removed'; }); }
  function byId(id) { return (WS.state.users || []).filter(function (u) { return u.id === id; })[0]; }
  function stamp(by, at, what) { return (what || 'Added') + ' by ' + by + ', ' + WS.whenUK(at); }
  function auditLine(u) {
    var bits = [];
    bits.push(u.owner ? 'Account owner' : stamp(u.addedBy || 'g.noble', u.addedAt));
    if (u.changedAt) bits.push(stamp(u.changedBy, u.changedAt, 'Changed'));
    if (u.status === 'suspended' && u.suspendedAt) bits.push(stamp(u.suspendedBy, u.suspendedAt, 'Suspended'));
    return bits.join(' · ');
  }
  function signLabel(u) {
    var r = window.NB && O.loginMap ? O.loginMap[u.id] : null;
    if (r && r.locked) return 'Locked out (wrong PINs)';
    if (window.NB && O.loginMap && (!r || !r.has_pin)) return 'No PIN yet';
    return (u.signIn === 'password' ? 'Password' : 'PIN') + ' set';
  }
  function noPinYet() {
    if (!window.NB || !O.loginMap) return [];
    return users().filter(function (u) { var r = O.loginMap[u.id]; return u.status === 'active' && (!r || !r.has_pin); });
  }
  /* starting PINs for everyone who has none yet, shown once as a list to print or read out */
  function bulkStartPins() {
    var list = noPinYet().filter(function (u) { return u.id !== (NB.me && NB.me.user_id); });
    if (!list.length) return;
    if (!confirm('Make starting PINs for ' + list.length + ' people? They are shown once, so have a pen ready or print the list.')) return;
    var out = [];
    NB.flush().then(function () {
      return list.reduce(function (p, u) {
        return p.then(function () { return NB.startPin(u.id).then(function (r) { if (r && r.ok) out.push([u, r.pin]); }); });
      }, Promise.resolve());
    }).then(function () {
      O.loginMapAsked = false;
      O.modal('Starting PINs',
        '<div class="hint" style="margin-bottom:10px">Each PIN gets that person in once, then they choose their own. Fitters sign in on the fitter app, the office here. This list is not shown again.</div>' +
        '<table class="tbl" id="uPinList"><thead><tr><th>Name</th><th>Sign in as</th><th>App</th><th>Starting PIN</th></tr></thead><tbody>' +
        out.map(function (x) {
          return '<tr><td class="b">' + esc(x[0].first + ' ' + x[0].last) + '</td><td class="mono">' + esc(x[0].first) + ' or ' + esc(x[0].username) + '</td><td>' +
            (x[0].role === 'Fitter' ? 'Fitter app' : 'Office') + '</td><td class="mono b">' + esc(x[1]) + '</td></tr>';
        }).join('') + '</tbody></table><button class="btn alt" style="margin-top:12px" onclick="window.print()">Print</button>');
      O.render();
    }).catch(function () { WS.toast('Starting PINs need a connection. Try again with signal.', 'bad'); });
  }
  function initials(u) { return ((u.first || '').charAt(0) + (u.last || '').charAt(0)).toUpperCase(); }
  function permCount(u) { return WS.PERMS.filter(function (p) { return u.perms && u.perms[p[0]]; }).length; }

  /* ticked rows, for setting what several people can do in one go */
  O.teamSel = O.teamSel || {};
  function picked() { return users().filter(function (u) { return O.teamSel[u.id] && !u.owner; }); }
  function bulkBar() {
    var n = picked().length;
    return '<div class="tbulk" id="tmBulk"' + (n ? '' : ' hidden') + '><b>' + n + ' ticked</b>' +
      '<button type="button" class="btn sm" id="tmBulkPerms">Set what they can do</button>' +
      '<button type="button" class="btn alt sm" id="tmBulkClear">Untick all</button></div>';
  }

  O.teamCard = function () {
    if (window.NB && !O.loginMapAsked) {
      O.loginMapAsked = true;
      NB.loginStatus().then(function (rows) {
        O.loginMap = {}; (rows || []).forEach(function (r) { O.loginMap[r.user_id] = r; });
        if ($('team')) (O.softRender || O.render)();
      }).catch(function () { });
    }
    var list = users();
    var waiting = list.filter(WS.notSignedInYet).length;
    return '<div class="card" id="team"><div class="ch"><h2>Team and permissions</h2>' +
      '<div class="sp">' + (noPinYet().length > 1 ? '<button type="button" class="btn sm" id="tmPins">Starting PINs for ' + noPinYet().length + ' people</button>' : '') +
      '<button type="button" class="btn alt sm" id="tmImport">Import from a spreadsheet</button>' +
      '<button type="button" class="btn sm" id="tmAdd">Add user</button></div></div>' +
      '<div class="hint" style="margin-bottom:12px">Who can sign in and what they can do. You are signed in as <b class="mono">' + esc(WS.ME) + '</b>, ' + esc(((WS.me && WS.me()) || {}).role || 'Director') + '.</div>' +
      (function () {
        var req = (WS.state.pinRequests || []).filter(function (r) { return r.status === 'open'; });
        if (!req.length) return '';
        return '<div class="flagbox" id="tmPinReq" style="margin-bottom:12px"><b>Forgotten PIN' + (req.length > 1 ? 's' : '') + '</b>' + req.map(function (r) {
          return '<div class="inline" style="gap:10px;margin-top:6px"><span>' + esc(r.name) + ' asked for a new PIN ' + esc(WS.whenUK(r.at)) + (r.locked ? ' (locked out)' : '') + '</span>' +
            '<button type="button" class="btn sm" data-pinreq="' + esc(r.userId) + '">Give a new PIN</button></div>';
        }).join('') + '</div>';
      })() +
      (window.NB ? '<div style="margin-bottom:12px"><button type="button" class="btn alt sm" id="tmMyPin">Change my own PIN</button></div>' : '') +
      (waiting ? '<div class="hint" id="tmWaiting" style="margin-bottom:12px">' + waiting + (waiting === 1 ? ' person has' : ' people have') + ' not signed in yet. They are on a starting PIN and choose their own the first time they sign in.</div>' : '') +
      '<div class="tpick">Tick <button type="button" data-tpick="Fitter">all fitters</button><button type="button" data-tpick="office">all office</button>' +
      (waiting ? '<button type="button" data-tpick="waiting">not signed in yet</button>' : '') + '</div>' +
      bulkBar() +
      '<div class="tlist">' + list.map(function (u) {
        return '<div class="trow' + (u.status === 'suspended' ? ' sus' : '') + '" data-user="' + u.id + '">' +
          (u.owner ? '<span class="tsel"></span>' : '<label class="tsel"><input type="checkbox" data-usel="' + u.id + '"' + (O.teamSel[u.id] ? ' checked' : '') + ' aria-label="Tick ' + esc(u.first + ' ' + u.last) + '"></label>') +
          '<div class="tav">' + esc(initials(u)) + '</div>' +
          '<div class="tmain"><div class="tname">' + esc(u.first + ' ' + u.last) + ' <span class="mono tuser">' + esc(u.username) + '</span></div>' +
          '<div class="muted sm">' + esc(u.title || u.role) + ' · ' + esc(signLabel(u)) + ' · ' + permCount(u) + ' permission' + (permCount(u) === 1 ? '' : 's') + '</div>' +
          '<div class="taudit">' + esc(auditLine(u)) + '</div></div>' +
          '<div class="tside">' + O.pill(u.role, u.role === 'Director' ? 'go' : '') +
          (u.status === 'suspended' ? O.pill('Suspended', 'bad') : '') +
          (WS.notSignedInYet(u) ? O.pill('Not signed in yet', 'warn') : '') +
          '<button type="button" class="btn alt sm" data-uedit="' + u.id + '">Edit</button></div></div>';
      }).join('') + '</div></div>';
  };

  function permsHtml(perms, lock) {
    return '<div class="perms">' + WS.PERMS.map(function (p) {
      return '<label class="tog"><input type="checkbox" data-perm="' + p[0] + '"' + (perms[p[0]] ? ' checked' : '') + (lock ? ' disabled' : '') + '>' +
        '<span class="trk"><i></i></span><span class="tl">' + esc(p[1]) + '</span></label>';
    }).join('') + '</div>';
  }
  function readPerms(root) {
    var o = {};
    root.querySelectorAll('[data-perm]').forEach(function (c) { o[c.dataset.perm] = c.checked; });
    return o;
  }
  function signHtml(method, editing) {
    if (window.NB) return '<div class="hint" style="margin:0 0 12px">Everyone signs in with a 4 digit PIN. ' + (editing ? 'Reset PIN gives a new starting PIN.' : 'They get a starting PIN when you add them, shown once. They choose their own the first time they sign in.') + '</div>';
    return '<div class="f"><span class="lb">Sign in with</span><div class="seg" id="uSignM">' +
      '<button type="button" data-m="pin"' + (method === 'pin' ? ' class="on"' : '') + '>4 digit PIN</button>' +
      '<button type="button" data-m="password"' + (method === 'password' ? ' class="on"' : '') + '>Password</button></div></div>' +
      '<label class="f" id="uPinF"' + (method === 'pin' ? '' : ' hidden') + '><span class="lb">' + (editing ? 'New PIN, leave blank to keep it' : 'PIN') + '</span>' +
      '<input class="in" id="uPin" inputmode="numeric" maxlength="4" autocomplete="off" placeholder="4 numbers"></label>' +
      '<label class="f" id="uPwF"' + (method === 'password' ? '' : ' hidden') + '><span class="lb">' + (editing ? 'New password, leave blank to keep it' : 'Password') + '</span>' +
      '<input class="in" id="uPw" type="password" autocomplete="new-password" placeholder="At least 8 characters"></label>' +
      '<div class="hint" style="margin:-4px 0 12px">Demo only: it is kept in this browser and only ever shown as set.</div>';
  }
  function wireSign(m) {
    if (window.NB) return;
    m.querySelectorAll('#uSignM button').forEach(function (b) {
      b.onclick = function () {
        m.querySelectorAll('#uSignM button').forEach(function (x) { x.classList.toggle('on', x === b); });
        $('uPinF').hidden = b.dataset.m !== 'pin';
        $('uPwF').hidden = b.dataset.m !== 'password';
      };
    });
    $('uPin').oninput = function () { this.value = this.value.replace(/\D/g, '').slice(0, 4); };
  }
  /* the secret typed in, checked; null when it is not right */
  function readSecret(m, required) {
    if (window.NB) return { method: 'pin', value: '' };
    var method = m.querySelector('#uSignM .on').dataset.m;
    var v = method === 'pin' ? $('uPin').value.trim() : $('uPw').value;
    if (!v && !required) return { method: method, value: '' };
    if (method === 'pin' && !/^\d{4}$/.test(v)) { WS.toast('The PIN needs to be 4 numbers.', 'bad'); return null; }
    if (method === 'password' && v.length < 8) { WS.toast('The password needs at least 8 characters.', 'bad'); return null; }
    return { method: method, value: v };
  }
  function roleSelect(cur, lock) {
    return '<label class="f"><span class="lb">Role</span><select class="in" id="uRole"' + (lock ? ' disabled' : '') + '>' +
      WS.ROLES.map(function (r) { return '<option' + (r === cur ? ' selected' : '') + '>' + r + '</option>'; }).join('') + '</select>' +
      (lock ? '<span class="hint">The account owner stays a Director.</span>' : '') + '</label>';
  }
  function linkFitter(u, pin) {
    var st = WS.state.settings;
    var f = u.fitterId ? WS.fitter(u.fitterId) : null;
    if (!f) {
      f = window.NB ? { id: WS.uid('f'), name: u.first + ' ' + u.last, role: u.title || 'HGV technician', dayHours: st.dayHours, skills: Object.keys(st.standardTimes) }
        : { id: WS.uid('f'), name: u.first + ' ' + u.last, role: u.title || 'HGV technician', pin: pin || '0000', costRate: 22,
        payType: 'hour', payRate: 18, dayHours: st.dayHours, skills: Object.keys(st.standardTimes) };
      st.fitters.push(f);
      u.fitterId = f.id;
    }
    if (pin && !window.NB) f.pin = pin;
  }
  /* live: the starting PIN is made on the server and shown once */
  function showStartPin(u) {
    NB.flush().then(function () { return NB.startPin(u.id); }).then(function (r) {
      if (!r || !r.ok) { WS.toast((r && r.reason) || 'Could not set a starting PIN. Try Reset PIN in a minute.', 'bad'); return; }
      if (O.loginMap && O.loginMap[u.id]) { O.loginMap[u.id].must_change = true; O.loginMap[u.id].has_pin = true; O.loginMap[u.id].locked = false; }
      (WS.state.pinRequests || []).forEach(function (r) { if (r.userId === u.id && r.status === 'open') r.status = 'done'; });
      O.modal('Starting PIN for ' + u.first,
        '<div class="pinshow" id="uNewPin"><span class="muted sm">' + esc(u.first + ' ' + u.last) + ', sign in as ' + esc(u.username) + ' or ' + esc(u.first) + '</span><b class="mono">' + esc(r.pin) + '</b></div>' +
        '<div class="hint">Tell ' + esc(u.first) + ' this PIN. It only gets them in once: they choose their own straight away. It is not shown again after you close this.</div>');
    }).catch(function () { WS.toast('No signal: the starting PIN needs a connection. Try Reset PIN when you are back online.', 'bad'); });
  }

  function addUser() {
    var m = O.modal('Add user',
      '<div class="row"><label class="f"><span class="lb">First name</span><input class="in" id="uFirst" autocomplete="off"></label>' +
      '<label class="f"><span class="lb">Surname</span><input class="in" id="uLast" autocomplete="off"></label></div>' +
      '<div class="row"><label class="f"><span class="lb">Username</span><input class="in mono" id="uName" autocomplete="off" placeholder="first initial dot surname"></label>' +
      roleSelect('Office') + '</div>' +
      signHtml('pin') +
      '<div class="f"><span class="lb">What they can do</span><div id="uPerms">' + permsHtml(WS.rolePerms('Office')) + '</div></div>',
      'Add user', function () {
        var first = $('uFirst').value.trim(), last = $('uLast').value.trim(), un = $('uName').value.trim().toLowerCase();
        if (!first || !last) { WS.toast('Put in their first name and surname.', 'bad'); return; }
        if (!/^[a-z0-9.]{3,}$/.test(un)) { WS.toast('Usernames are letters, numbers and dots, like g.noble.', 'bad'); return; }
        if (users().some(function (u) { return u.username === un; })) { WS.toast(un + ' is already taken.', 'bad'); return; }
        var sec = readSecret(m, true);
        if (!sec) return;
        var u = {
          id: WS.uid('u'), first: first, last: last, username: un, role: $('uRole').value, title: $('uRole').value,
          signIn: sec.method, secret: sec.method === 'password' ? sec.value : '', status: 'active',
          perms: readPerms($('uPerms')), addedBy: WS.ME, addedAt: WS.nowStamp()
        };
        if (u.role === 'Fitter') { u.title = 'HGV technician'; linkFitter(u, sec.method === 'pin' ? sec.value : ''); }
        else if (sec.method === 'pin') u.pin = sec.value;
        WS.state.users.push(u);
        WS.save(); O.closeModal(); O.render();
        if (window.NB) { showStartPin(u); return; }
        WS.toast(first + ' added as ' + un + '.' + (u.role === 'Fitter' ? ' They can sign into the fitter app now.' : ''), 'ok');
      });
    var typed = false;
    var auto = function () { if (!typed) $('uName').value = WS.username($('uFirst').value, $('uLast').value, WS.state.users); };
    $('uFirst').oninput = auto; $('uLast').oninput = auto;
    $('uName').oninput = function () { typed = !!this.value; };
    $('uRole').onchange = function () { $('uPerms').innerHTML = permsHtml(WS.rolePerms(this.value)); };
    wireSign(m);
    $('uFirst').focus();
  }

  function editUser(id) {
    var u = byId(id);
    if (!u) return;
    var lock = !!u.owner, redrawn = false, role0 = u.role;   // redrawn: the role picker drew new ticks
    var lockedOut = window.NB && O.loginMap && O.loginMap[u.id] && O.loginMap[u.id].locked;
    var extra = (lockedOut ? '<button class="btn alt" id="uUnlock">Unlock</button>' : '') + ((u.signIn || 'pin') === 'pin' ? '<button class="btn alt" id="uReset">Reset PIN</button>' : '') + (lock ? '' :
      '<button class="btn alt" id="uSus">' + (u.status === 'suspended' ? 'Reactivate' : 'Suspend') + '</button>' +
      '<button class="btn danger" id="uDel">Remove</button>');
    var m = O.modal(u.first + ' ' + u.last,
      '<div class="muted sm" style="margin:-4px 0 14px"><span class="mono">' + esc(u.username) + '</span> · ' + esc(auditLine(u)) + '</div>' +
      (WS.notSignedInYet(u) ? '<div class="hint" id="uWaiting" style="margin:-6px 0 14px">Not signed in yet. They are on a starting PIN and choose their own the first time they sign in.</div>' : '') +
      roleSelect(u.role, lock) +
      signHtml(u.signIn || 'pin', true) +
      '<div class="f"><span class="lb">What they can do</span><div id="uPerms">' + permsHtml(u.perms || WS.rolePerms(u.role), lock) + '</div>' +
      (lock ? '<div class="hint">The owner can always do everything.</div>' : '') + '</div>',
      'Save', function () {
        var sec = readSecret(m, false);
        if (!sec) return;
        if (sec.method !== u.signIn && !sec.value) { WS.toast('Set the new ' + (sec.method === 'pin' ? 'PIN' : 'password') + ' too.', 'bad'); return; }
        var role = $('uRole').value;
        u.role = role;
        /* the ticks (review 4 Dec, 5720917): after a role change the form redraws them, so what it shows is what is saved.
           Otherwise only the ticks changed are written, on top of what they had (or the role's defaults if they had none);
           nothing changed leaves their permissions exactly as they were. */
        if (!lock) {
          if (redrawn) u.perms = readPerms($('uPerms'));
          else if (O.anyTouched($('uPerms'), '[data-perm]')) {
            var np = Object.assign({}, u.perms || WS.rolePerms(role0));
            $('uPerms').querySelectorAll('[data-perm]').forEach(function (c) { if (O.touched(c)) np[c.dataset.perm] = c.checked; });
            u.perms = np;
          }
        }
        if (sec.value) {
          u.signIn = sec.method;
          if (sec.method === 'password') u.secret = sec.value;
        }
        if (role === 'Fitter') linkFitter(u, sec.method === 'pin' ? sec.value : '');
        else if (sec.method === 'pin' && sec.value) u.pin = sec.value;
        u.changedBy = WS.ME; u.changedAt = WS.nowStamp();
        WS.save(); O.closeModal(); O.render();
        WS.toast(u.first + ' saved.', 'ok');
      }, '', extra);
    $('uRole').onchange = function () { $('uPerms').innerHTML = permsHtml(WS.rolePerms(this.value)); redrawn = true; };
    wireSign(m);
    if ($('uReset')) $('uReset').onclick = function () {
      if (window.NB) {
        if (u.role === 'Fitter' && !u.fitterId) { linkFitter(u, ''); WS.save(); }
        O.closeModal(); showStartPin(u); return;
      }
      var pin = WS.randomPin();
      if (u.role === 'Fitter' && !u.fitterId) linkFitter(u, pin);
      WS.setStartPin(WS.pinRec(u), pin);
      u.signIn = 'pin'; u.changedBy = WS.ME; u.changedAt = WS.nowStamp();
      WS.save(); O.closeModal(); O.render();
      O.modal('New starting PIN',
        '<div class="pinshow" id="uNewPin"><span class="muted sm">' + esc(u.first + ' ' + u.last) + ', ' + esc(u.username) + '</span><b class="mono">' + esc(pin) + '</b></div>' +
        '<div class="hint">Tell ' + esc(u.first) + ' this PIN. It only gets them in once: they choose their own straight away. It is not shown again after you close this.</div>');
    };
    if ($('uUnlock')) $('uUnlock').onclick = function () {
      NB.unlock(u.id).then(function (r) {
        if (!r || !r.ok) { WS.toast((r && r.reason) || 'Could not unlock.', 'bad'); return; }
        if (O.loginMap && O.loginMap[u.id]) O.loginMap[u.id].locked = false;
        O.closeModal(); O.render(); WS.toast(u.first + ' is unlocked and can try their PIN again.', 'ok');
      }).catch(function () { WS.toast('Unlocking needs signal.', 'bad'); });
    };
    if ($('uSus')) $('uSus').onclick = function () {
      if (u.status === 'suspended') { u.status = 'active'; u.suspendedAt = ''; }
      else { u.status = 'suspended'; u.suspendedBy = WS.ME; u.suspendedAt = WS.nowStamp(); }
      u.changedBy = WS.ME; u.changedAt = WS.nowStamp();
      WS.save(); O.closeModal(); O.render();
      WS.toast(u.first + (u.status === 'suspended' ? ' is suspended and cannot sign in.' : ' can sign in again.'), 'ok');
    };
    if ($('uDel')) $('uDel').onclick = function () {
      if (!confirm('Remove ' + u.first + ' ' + u.last + '? They will not be able to sign in. Their past work stays on the records.')) return;
      u.status = 'removed'; u.changedBy = WS.ME; u.changedAt = WS.nowStamp();
      WS.save(); O.closeModal(); O.render();
      WS.toast(u.first + ' removed.', 'ok');
    };
  }

  function bulkPerms() {
    var who = picked();
    if (!who.length) return;
    var office = who.filter(function (u) { return u.role !== 'Fitter' && u.role !== 'Driver' && u.role !== 'Screen' && u.role !== 'Workshop Hub'; });
    var apps = who.length - office.length;
    var start = {};
    WS.PERMS.forEach(function (p) { start[p[0]] = office.length > 0 && office.every(function (u) { return u.perms && u.perms[p[0]]; }); });
    start.fitterOnly = false; start.driverOnly = false; start.screenOnly = false; start.hubOnly = false;
    O.modal('What these ' + who.length + ' people can do',
      '<div class="muted sm" style="margin:-4px 0 12px">' + esc(who.map(function (u) { return u.first + ' ' + u.last; }).join(', ')) + '</div>' +
      (apps ? '<div class="hint" id="bulkApps" style="margin-bottom:12px">' + apps + (apps === 1 ? ' of them is a fitter or driver. They only ever get their own app, so this does not change them.' : ' of them are fitters or drivers. They only ever get their own app, so this does not change them.') + '</div>' : '') +
      '<div class="f"><span class="lb">Tick what they should all have</span><div id="bulkPerms">' +
      '<div class="perms">' + WS.PERMS.filter(function (p) { return p[0] !== 'fitterOnly' && p[0] !== 'driverOnly' && p[0] !== 'screenOnly' && p[0] !== 'hubOnly'; }).map(function (p) {
        return '<label class="tog"><input type="checkbox" data-perm="' + p[0] + '"' + (start[p[0]] ? ' checked' : '') + '><span class="trk"><i></i></span><span class="tl">' + esc(p[1]) + '</span></label>';
      }).join('') + '</div></div></div>',
      office.length ? 'Save for ' + office.length + (office.length === 1 ? ' person' : ' people') : '', function () {
        var perms = readPerms($('bulkPerms'));
        office.forEach(function (u) {
          u.perms = {};
          WS.PERMS.forEach(function (p) { u.perms[p[0]] = p[0] in perms ? perms[p[0]] : false; });
          u.perms.fitterOnly = false; u.perms.driverOnly = false; u.perms.screenOnly = false; u.perms.hubOnly = false;
          u.changedBy = WS.ME; u.changedAt = WS.nowStamp();
        });
        O.teamSel = {};
        WS.save(); O.closeModal(); O.render();
        WS.toast('Saved for ' + office.length + (office.length === 1 ? ' person.' : ' people.') + (apps ? ' Fitters and drivers stay on their own app.' : ''), 'ok');
      });
  }
  O.addUser = addUser;

  O.wireTeam = function () {
    if ($('tmAdd')) $('tmAdd').onclick = addUser;
    if ($('tmImport')) $('tmImport').onclick = function () { if (O.openImport) O.openImport('people'); };
    if ($('tmPins')) $('tmPins').onclick = bulkStartPins;
    if ($('tmMyPin')) $('tmMyPin').onclick = function () { NB.changePin(); };
    document.querySelectorAll('[data-pinreq]').forEach(function (b) {
      b.onclick = function () { var u = byId(b.dataset.pinreq); if (u) showStartPin(u); };
    });
    document.querySelectorAll('[data-usel]').forEach(function (c) {
      c.onchange = function () {
        if (c.checked) O.teamSel[c.dataset.usel] = 1; else delete O.teamSel[c.dataset.usel];
        var bar = $('tmBulk'), n = picked().length;
        if (bar) { bar.hidden = !n; bar.querySelector('b').textContent = n + ' ticked'; }
      };
    });
    document.querySelectorAll('[data-tpick]').forEach(function (b) {
      b.onclick = function () {
        var how = b.dataset.tpick;
        users().forEach(function (u) {
          if (u.owner) return;
          var hit = how === 'Fitter' ? u.role === 'Fitter' : how === 'waiting' ? WS.notSignedInYet(u) : (u.role !== 'Fitter' && u.role !== 'Driver');
          if (hit) O.teamSel[u.id] = 1;
        });
        O.render();
      };
    });
    if ($('tmBulkPerms')) $('tmBulkPerms').onclick = bulkPerms;
    if ($('tmBulkClear')) $('tmBulkClear').onclick = function () { O.teamSel = {}; O.render(); };
    document.querySelectorAll('[data-uedit]').forEach(function (b) { b.onclick = function () { editUser(b.dataset.uedit); }; });
  };
})();

/* live: who still has to choose their own PIN comes from the server */
if (window.NB) {
  WS.notSignedInYet = function (u) { var r = WS.O.loginMap && WS.O.loginMap[u.id]; return !!(r && r.must_change); };
}
