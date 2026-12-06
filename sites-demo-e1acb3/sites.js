/* Three sites edition (6 Dec): one office screen for every site, and a switch that drops into one site.
   1. All sites, first in the menu: a panel per site side by side. Each panel has its tiles (clocked on, jobs in today,
      running over, waiting on parts, hours clocked of planned) and a row per technician with the same green, amber or
      red box as the Workshop board. Every tile is worked out from the rows in that panel, and the totals along the top
      are the three panels added up, so the numbers always match what is on the screen.
   2. Drop into a site: click a panel, or use the switch (All sites, Hull, Dumfries, Newcastle) along the top of the
      Workshop board, the Live view and the Day planner. Those three screens then show only that site's technicians and
      jobs, with the site name in the heading. Full view works as before. The choice lasts for this browser tab.
   Loaded after the other office screens and before office3.js starts the app. Reads the data only. */
(function () {
  var $ = WS.$, esc = WS.esc, O = WS.O, S = O.SCREENS, W = O.WIRE;
  var SITES = WS.SITES || [], KEY = 'wsSites:site', SCOPED = { board: 1, live: 1, planner: 1 };

  /* ---------- which site is chosen ---------- */
  WS.site = function () {
    var v = ''; try { v = sessionStorage.getItem(KEY) || ''; } catch (e) { }
    return SITES.indexOf(v) >= 0 ? v : '';
  };
  WS.setSite = function (v) { try { if (v) sessionStorage.setItem(KEY, v); else sessionStorage.removeItem(KEY); } catch (e) { } };
  /* the site the screen in front is showing, or '' for every site */
  function scope() { return SCOPED[O.screen] ? WS.site() : ''; }
  WS.siteScope = scope;

  /* ---------- one place for the filter: every screen that lists technicians or today's jobs reads these ---------- */
  var sort0 = WS.fitterSort, jobsOn0 = WS.jobsOn, unpl0 = WS.unplanned;
  if (sort0) WS.fitterSort = function (F) {
    var out = sort0.apply(this, arguments), s = scope();
    return s ? out.filter(function (f) { return WS.siteOfFitter(f) === s; }) : out;
  };
  WS.jobsOn = function (day) {
    var out = jobsOn0.apply(this, arguments), s = scope();
    return s ? out.filter(function (j) { return WS.jobSite(j) === s; }) : out;
  };
  WS.unplanned = function (day) {
    var out = unpl0.apply(this, arguments), s = scope();
    return s ? out.filter(function (j) { return WS.jobSite(j) === s; }) : out;
  };

  /* ---------- the look ---------- */
  var css = document.createElement('style');
  css.textContent =
    '.st-bar{display:flex;align-items:center;gap:10px;flex-wrap:wrap;margin:-6px 0 14px}' +
    '.st-bar .st-l{font-size:12px;font-weight:700;color:var(--muted);text-transform:uppercase;letter-spacing:.06em}' +
    '.st-bar .seg button{padding:7px 14px}' +
    'body.fv-wide .st-bar{margin:0 0 8px}' +
    '.st-tot{margin-bottom:14px}' +
    '.st-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:14px;align-items:start}' +
    '@media (max-width:1100px){.st-grid{grid-template-columns:1fr}}' +
    '.st-p{background:var(--card);border:1px solid var(--line);border-radius:var(--r);box-shadow:var(--shadow);overflow:hidden}' +
    '.st-ph{all:unset;box-sizing:border-box;display:flex;align-items:center;gap:10px;width:100%;padding:14px 16px;cursor:pointer;background:var(--brand-l);border-bottom:1px solid var(--line)}' +
    '.st-ph:hover{background:var(--brand-m)}' +
    '.st-ph .st-n{font-size:19px;font-weight:800;letter-spacing:-.01em}' +
    '.st-ph .st-go{margin-left:auto;font-size:12.5px;font-weight:700;color:var(--brand-ink-l)}' +
    'html[data-theme="dark"] .st-ph .st-go{color:var(--brand-ink-d)}' +
    '.st-tiles{display:grid;grid-template-columns:repeat(4,minmax(0,1fr)) minmax(0,1.35fr);gap:6px;padding:10px 12px;border-bottom:1px solid var(--line)}' +
    '.st-t{background:var(--soft);border-radius:10px;padding:8px 8px 7px;min-width:0}' +
    '.st-t .k{font-size:10.5px;font-weight:700;color:var(--muted);line-height:1.2;min-height:25px}' +
    '.st-t .v{font-size:17px;font-weight:800;letter-spacing:-.02em;margin-top:3px;white-space:nowrap;line-height:1.15}' +
    '.st-t .v small{display:block;font-size:10.5px;font-weight:700;color:var(--muted);letter-spacing:0}' +
    '.st-t .v.bad{color:var(--bad)}.st-t .v.warn{color:var(--warn)}.st-t .v.ok{color:var(--ok)}' +
    '.st-rows{padding:6px 10px 10px}' +
    '.st-r{display:flex;align-items:center;gap:10px;padding:7px 4px;border-bottom:1px solid var(--line)}' +
    '.st-r:last-child{border-bottom:0}' +
    '.st-who{flex:0 0 36%;min-width:0}' +
    '.st-who .jb{font-size:11px;color:var(--muted);white-space:nowrap;margin-top:1px}.st-who .jb b{color:var(--ink)}.st-who .jb .pt{color:var(--warn);font-weight:700}' +
    '.st-who .nm{font-weight:700;font-size:13.5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}' +
    '.st-who .ro{font-size:11.5px;color:var(--muted);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}' +
    '.st-box{flex:1;min-width:0;overflow:hidden;border:2px solid var(--line);background:var(--soft);border-radius:10px;padding:5px 9px}' +
    '.st-box.ok{border-color:var(--ok);background:var(--ok-l)}.st-box.warn{border-color:var(--warn);background:var(--warn-l)}.st-box.bad{border-color:var(--bad);background:var(--bad-l)}' +
    '.st-box.idle.k-onsite,.st-box.idle.k-parts,.st-box.idle.k-maint,.st-box.idle.k-other{border-color:var(--warn)}' +
    '.st-box .l1{display:flex;gap:6px;align-items:baseline;font-size:13px;font-weight:800;white-space:nowrap;overflow:hidden}' +
    '.st-box .l1 .ty{font-weight:600;font-size:12px;color:var(--muted);overflow:hidden;text-overflow:ellipsis}' +
    '.st-box .l2{display:flex;gap:6px;align-items:baseline;font-size:11.5px;margin-top:2px;white-space:nowrap}' +
    '.st-box .l2 .w{margin-left:auto;font-weight:800}' +
    '.st-box.idle .l1 span{overflow:hidden;text-overflow:ellipsis}' +
    '.st-box.ok .w{color:var(--ok)}.st-box.warn .w{color:var(--warn)}.st-box.bad .w{color:var(--bad)}' +
    '.st-bar2{display:block;height:4px;border-radius:3px;background:rgba(127,127,127,.22);overflow:hidden;margin-top:4px}' +
    '.st-bar2 i{display:block;height:100%;background:var(--ok)}.st-box.warn .st-bar2 i{background:var(--warn)}.st-box.bad .st-bar2 i{background:var(--bad)}' +
    '.st-box.idle .l1{font-weight:700;font-size:12.5px}' +

    '.st-un{margin:4px 4px 0;padding:8px 10px;border-radius:10px;border:1px dashed var(--line);font-size:12.5px;color:var(--muted)}' +
    '.st-un b{color:var(--ink)}' +
    '.st-acts{display:flex;gap:6px;padding:0 12px 12px;flex-wrap:wrap}' +
    /* the technician app docked beside the office leaves it about 1000 wide: each panel's tiles go on two rows */
    'html.phonedock .st-tiles{grid-template-columns:repeat(3,minmax(0,1fr))}' +
    'html.phonedock .st-t .k{min-height:0}' +
    'html.phonedock .st-t:last-child{grid-column:span 2}' +
    'html.phonedock .st-ph{padding:12px 14px;flex-wrap:wrap;row-gap:2px}html.phonedock .st-ph .st-go{white-space:nowrap}' +
    'html.phonedock .st-r{gap:7px}html.phonedock .st-who{flex-basis:33%}html.phonedock .st-box{padding:5px 7px}html.phonedock .st-box .l2{font-size:11px;gap:4px}';
  document.head.appendChild(css);

  /* ---------- one technician, the same way the board reads them ---------- */
  function live(j) { return j.status !== 'hold' && j.status !== 'cancelled'; }
  function rowOf(f, T) {
    var plan = WS.dayPlan(f.id, T).filter(live);
    var run = WS.runningJobOf ? WS.runningJobOf(f.id) : null;
    var ds = WS.dayStatusOf ? WS.dayStatusOf(f) : null;
    var off = WS.timeOff && WS.offHours && WS.offHours(f.id, T) > 0 ? WS.timeOff(f.id, T) : null;
    var r = { f: f, plan: plan, run: run, ds: ds, off: off, st: '', p: null };
    if (run) {
      var p = WS.jobProgress(run);
      r.p = p; r.st = p.state === 'over' ? 'bad' : p.state === 'close' ? 'warn' : 'ok';
    }
    r.planned = plan.reduce(function (s, j) { return s + (+j.estHours || 0); }, 0);
    r.clocked = plan.reduce(function (s, j) { return s + WS.hoursOn(j); }, 0);
    r.parts = plan.filter(function (j) { return j.status === 'waiting_parts'; }).length;
    return r;
  }
  function word(p, st) { return st === 'bad' ? 'over by ' + WS.hhmm(p.over) : WS.hhmm(Math.max(0, p.est - p.actual)) + ' left'; }
  function boxHtml(r) {
    if (r.run) {
      var v = WS.vehicle(r.run.vehicleId) || {}, p = r.p;
      return '<div class="st-box ' + r.st + '" data-stbox="' + r.st + '"><div class="l1"><span>' + esc(v.reg || r.run.no) + '</span><span class="ty">' + esc(r.run.type) + '</span></div>' +
        '<span class="st-bar2"><i style="width:' + Math.min(100, p.est ? p.actual / p.est * 100 : 0) + '%"></i></span>' +
        '<div class="l2"><span>' + WS.hhmm(p.actual) + ' of ' + esc(WS.hrs(p.est)) + '</span><b class="w">' + esc(word(p, r.st)) + '</b></div></div>';
    }
    var k = r.off ? 'timeoff' : r.ds ? r.ds.k : 'off';
    var label = r.off ? (r.off.kind === 'Holiday' ? 'On holiday' : r.off.kind === 'Sick' ? 'Off sick' : 'Off today') : r.ds ? r.ds.label : 'Not clocked on';
    return '<div class="st-box idle k-' + esc(k) + '" data-stbox="' + esc(k) + '" title="' + esc(label) + '"><div class="l1"><span>' + esc(label) + '</span></div></div>';
  }
  /* a site's panel, and its numbers worked out from its own rows */
  function siteData(site, T) {
    var F = (WS.state.settings.fitters || []).filter(function (f) { return !f.inactive && (f.role || '') !== 'Driver' && WS.siteOfFitter(f) === site; });
    F = sort0 ? sort0(F) : F;
    var rows = F.map(function (f) { return rowOf(f, T); });
    var ids = F.map(function (f) { return f.id; });
    var un = jobsOn0(T).filter(function (j) { return live(j) && j.status !== 'done' && WS.jobSite(j) === site && (!j.fitterId || ids.indexOf(j.fitterId) < 0); });
    var t = {
      on: rows.filter(function (r) { return !!r.run; }).length, of: rows.length,
      jobs: rows.reduce(function (s, r) { return s + r.plan.length; }, 0) + un.length,
      over: rows.filter(function (r) { return r.st === 'bad'; }).length,
      parts: rows.reduce(function (s, r) { return s + r.parts; }, 0) + un.filter(function (j) { return j.status === 'waiting_parts'; }).length,
      clocked: rows.reduce(function (s, r) { return s + r.clocked; }, 0),
      planned: rows.reduce(function (s, r) { return s + r.planned; }, 0)
    };
    return { site: site, rows: rows, un: un, t: t };
  }
  function tile(k, v, cls, key) { return '<div class="st-t" data-sttile="' + key + '"><div class="k">' + esc(k) + '</div><div class="v ' + (cls || '') + '">' + v + '</div></div>'; }
  function panel(d) {
    var t = d.t;
    return '<div class="st-p" data-stsite="' + esc(d.site) + '">' +
      '<button type="button" class="st-ph" data-stopen="' + esc(d.site) + '" title="Open ' + esc(d.site) + ' in the Live view"><span class="st-n">' + esc(d.site) + '</span>' +
      '<span class="muted sm">' + t.of + ' technicians</span><span class="st-go">Open ' + esc(d.site) + ' ›</span></button>' +
      '<div class="st-tiles">' +
      tile('Clocked on', t.on + ' <small>of ' + t.of + '</small>', t.on ? 'ok' : 'warn', 'on') +
      tile('Jobs in today', String(t.jobs), '', 'jobs') +
      tile('Running over', String(t.over), t.over ? 'bad' : 'ok', 'over') +
      tile('Waiting on parts', String(t.parts), t.parts ? 'warn' : '', 'parts') +
      tile('Hours clocked', esc(WS.hrs(t.clocked)) + ' <small>of ' + esc(WS.hrs(t.planned)) + '</small>', '', 'hours') +
      '</div><div class="st-rows">' +
      d.rows.map(function (r) {
        return '<div class="st-r" data-strow="' + esc(r.f.id) + '" data-stjobs="' + r.plan.length + '" data-stparts="' + r.parts + '" data-stst="' + esc(r.st) + '" data-ston="' + (r.run ? 1 : 0) + '">' +
          '<div class="st-who"><div class="nm">' + esc(r.f.name) + '</div><div class="ro">' + esc(r.f.role || '') + '</div>' +
          '<div class="jb"><b>' + r.plan.length + '</b> job' + (r.plan.length === 1 ? '' : 's') + ' today' + (r.parts ? ' · <span class="pt">' + r.parts + ' on parts</span>' : '') + '</div></div>' +
          boxHtml(r) + '</div>';
      }).join('') +
      (d.un.length ? '<div class="st-un" data-stun="' + d.un.length + '"><b>' + d.un.length + ' job' + (d.un.length === 1 ? '' : 's') + '</b> not given to a technician yet' +
        (d.un.some(function (j) { return j.status === 'waiting_parts'; }) ? ', some waiting on parts' : '') + '</div>' : '') +
      '</div><div class="st-acts">' +
      '<button type="button" class="btn alt sm" data-stgo="live" data-stto="' + esc(d.site) + '">Live view</button>' +
      '<button type="button" class="btn alt sm" data-stgo="board" data-stto="' + esc(d.site) + '">Workshop board</button>' +
      '<button type="button" class="btn alt sm" data-stgo="planner" data-stto="' + esc(d.site) + '">Day planner</button></div></div>';
  }
  S.sites = function () {
    var T = WS.day(0), all = SITES.map(function (s) { return siteData(s, T); });
    var sum = function (k) { return all.reduce(function (s, d) { return s + d.t[k]; }, 0); };
    var now = new Date();
    return O.head('All sites', WS.dayName(T) + ' · ' + now.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }) +
      ' · every site and every technician, live. Click a site to drop into it.',
      '<span class="tag" style="align-self:center">Updates by itself</span>') +
      '<div class="grid g4 st-tot" style="grid-template-columns:repeat(5,minmax(0,1fr))">' +
      O.stat('Clocked on now', sum('on') + ' of ' + sum('of'), 'across ' + SITES.length + ' sites', 'ok') +
      O.stat('Jobs in today', sum('jobs'), 'all sites') +
      O.stat('Running over', sum('over'), sum('over') ? 'the red ones below' : 'everything to time', sum('over') ? 'bad' : 'ok') +
      O.stat('Waiting on parts', sum('parts'), sum('parts') ? 'held up' : 'nothing held up', sum('parts') ? 'warn' : '') +
      O.stat('Hours clocked', WS.hrs(sum('clocked')), 'of ' + WS.hrs(sum('planned')) + ' planned') +
      '</div>' +
      '<div class="st-grid">' + all.map(panel).join('') + '</div>';
  };
  function drop(site, to) { WS.setSite(site); O.go(to || 'live'); }
  W.sites = function () {
    document.querySelectorAll('[data-stopen]').forEach(function (b) { b.onclick = function () { drop(b.dataset.stopen, 'live'); }; });
    document.querySelectorAll('[data-stgo]').forEach(function (b) { b.onclick = function () { drop(b.dataset.stto, b.dataset.stgo); }; });
  };

  /* ---------- the switch, and the site in the heading, on the three screens that follow it ---------- */
  var NAMES = { board: 'Workshop board', live: 'Live view', planner: 'Day planner' };
  function dress() {
    if (!SCOPED[O.screen]) return;
    var view = $('view'), head = view && view.querySelector('.phead');
    if (!head || view.querySelector('.st-bar')) return;
    var cur = WS.site();
    var bar = document.createElement('div');
    bar.className = 'st-bar';
    bar.innerHTML = '<span class="st-l">Site</span><div class="seg" role="group" aria-label="Site">' +
      [''].concat(SITES).map(function (s) {
        return '<button type="button" data-stsw="' + esc(s) + '"' + (s === cur ? ' class="on" aria-pressed="true"' : ' aria-pressed="false"') + '>' + esc(s || 'All sites') + '</button>';
      }).join('') + '</div>' +
      '<button type="button" class="btn alt sm" data-stback>All sites overview</button>';
    head.insertAdjacentElement('afterend', bar);
    bar.querySelectorAll('[data-stsw]').forEach(function (b) {
      b.onclick = function () { WS.setSite(b.dataset.stsw); O.render(); };
    });
    bar.querySelector('[data-stback]').onclick = function () { O.go('sites'); };
    var h1 = head.querySelector('h1'), nm = NAMES[O.screen];
    if (h1 && cur) h1.textContent = nm + ' · ' + cur;
    var tt = $('topTitle'); if (tt) tt.textContent = nm + (cur ? ' · ' + cur : '');
  }
  var r0 = O.render;
  O.render = WS.rerender = function () { var r = r0.apply(this, arguments); dress(); return r; };

  /* ---------- in the menu, first, and its own redraws ---------- */
  O.NAV.splice(1, 0, { id: 'sites', name: 'All sites', icon: '▦' });
  var boot0 = O.boot;
  O.boot = function () {
    WS.onChange(function () { if (O.screen === 'sites' && !O.dragging && !document.querySelector('.mask')) O.render(); });
    setInterval(function () { if (O.screen === 'sites' && !O.dragging && !document.querySelector('.mask')) O.render(); }, 30000);
    return boot0.apply(this, arguments);
  };
})();
