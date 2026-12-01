/* Search for suppliers when nobody in the network covers a postcode (Jack, 1 Dec).
   Live: it searches the web for local firms, reads their reviews and ranks them for the job.
   In the demo: the results are made up (sample names, sample reviews), worked out the same way every time for a postcode.
   Each firm: review count, star rating, what the reviews keep saying (good and bad), services, distance, a "few reviews" flag,
   then Email for a quote (drafted, mentions the job), Call, and Add to network (sends the supplier onboarding link). */
(function () {
  function start(tries) {
    var UI = window.ECOUI, CS = window.CS;
    if (!(UI && UI.A && CS && CS.S)) { if ((tries || 0) < 140) setTimeout(function () { start((tries || 0) + 1); }, 50); return; }
    var A = UI.A, ui = UI.ui, ic = window.ic || function () { return ''; };
    function h(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
    function toast(t, i) { var b = document.getElementById('toasts'); if (!b) return; var el = document.createElement('div'); el.className = 'toast'; el.innerHTML = ic(i || 'circle-check') + '<span>' + t + '</span>'; b.appendChild(el); setTimeout(function () { el.remove(); }, 4200); }
    var TOWN = { GU21: 'Woking', GU22: 'Woking', GU23: 'Ripley', GU24: 'Chobham', GU1: 'Guildford', GU2: 'Guildford', KT: 'Kingston', RG: 'Reading', SL: 'Slough', CT: 'Canterbury', ME: 'Maidstone', BN: 'Brighton', PO: 'Portsmouth', SO: 'Southampton', OX: 'Oxford', EX: 'Exeter', BS: 'Bristol', CF: 'Cardiff', NE: 'Newcastle', G: 'Glasgow', EH: 'Edinburgh' };
    function town(pc) { var o = CS.outward(pc); return TOWN[o] || TOWN[CS.area(o)] || 'near ' + o; }
    /* sample firms. Names are invented for the demo */
    var FIRMS = [
      { n: 'Heathmoor Skips', r: 4.8, c: 38, rec: 3, d: 2.4, sv: ['Skips', 'Grab hire'], good: ['turn up on time', 'good communication'], bad: [] },
      { n: 'Bramblegate Waste', r: 4.6, c: 112, rec: 6, d: 5.1, sv: ['Skips', 'RoRo', 'Grab hire', 'Muck away'], good: ['fair prices', 'same-day swaps'], bad: ['busy on Mondays'] },
      { n: 'Copperfield Skip Hire', r: 4.9, c: 7, rec: 58, d: 3.0, sv: ['Skips'], good: ['helpful on the phone'], bad: [] },
      { n: 'Redmere Skip Hire', r: 3.2, c: 12, rec: 21, d: 1.8, sv: ['Skips', 'Grab hire'], good: ['cheap'], bad: ['poor at sticking to time slots', 'poor communication'] },
      { n: 'Larchmont Waste Services', r: 4.1, c: 54, rec: 4, d: 8.7, sv: ['Skips', 'RoRo'], good: ['careful drivers', 'paperwork sent quickly'], bad: ['extra charges on the invoice'] }
    ];
    function want() { var f = ui.find || { svc: 'skip', size: 8 }; return f.svc === 'skip' ? (f.size >= 20 ? 'RoRo' : 'Skips') : f.svc === 'grab' ? 'Grab hire' : f.svc === 'muck' ? 'Muck away' : CS.svc(f.svc).name; }
    function jobText() { var f = ui.find || { svc: 'skip', size: 8 }, z = f.size || 8; return f.svc === 'skip' ? ([8, 11, 18].indexOf(z) >= 0 ? 'an ' : 'a ') + z + ' yard ' + (z >= 20 ? 'RoRo' : 'skip') : CS.svc(f.svc).name.toLowerCase(); }
    function ranked() {
      var w = want();
      return FIRMS.map(function (x, i) {
        var conf = Math.min(1, x.c / 40), fit = x.sv.indexOf(w) >= 0 ? 1 : 0.4;
        var score = x.r * 20 * (0.55 + 0.45 * conf) * fit + (x.rec <= 7 ? 6 : x.rec <= 30 ? 2 : -4) - x.d * 0.9;
        return { x: x, i: i, score: Math.round(score), fit: fit === 1 };
      }).sort(function (a, b) { return b.score - a.score; });
    }
    function stars(r) { var o = ''; for (var i = 1; i <= 5; i++) o += '<i class="' + (r >= i ? 'on' : r >= i - 0.5 ? 'half' : '') + '">&#9733;</i>'; return '<span class="wf-st" aria-label="' + r + ' stars">' + o + '</span>'; }
    function themes(x) {
      var g = x.good.join(', '), b = x.bad.join(' and ');
      return g && b ? (x.r < 3.8 ? h(g.charAt(0).toUpperCase() + g.slice(1)) + ', but ' + h(b) + '.' : h(g.charAt(0).toUpperCase() + g.slice(1)) + '. Some mention ' + h(b) + '.') : h((g || b).charAt(0).toUpperCase() + (g || b).slice(1)) + '.';
    }
    function rec(d) { return d <= 1 ? 'yesterday' : d < 14 ? d + ' days ago' : d < 60 ? Math.round(d / 7) + ' weeks ago' : Math.round(d / 30) + ' months ago'; }
    function slug(n) { return n.toLowerCase().replace(/[^a-z]/g, ''); }
    function html(pc) {
      var st = ui.wf; if (!st || st.pc !== CS.outward(pc)) return '';
      if (st.busy) return '<div class="wf-busy"><div class="wf-spin"></div><ul>' + st.lines.map(function (l, i) { return '<li class="' + (i < st.step ? 'done' : i === st.step ? 'now' : '') + '">' + ic(i < st.step ? 'check' : 'search') + h(l) + '</li>'; }).join('') + '</ul></div>';
      var R = ranked();
      return '<div class="wf-res"><div class="wf-h"><b>' + R.length + ' firms near ' + h(town(pc)) + ' for ' + h(jobText()) + '</b><span class="tag">Sample results in the demo</span><small>Ranked by best fit: rating, how many reviews, how recent, services and distance.</small></div>' +
        R.map(function (o, k) {
          var x = o.x, few = x.c < 15, added = (ui.wfAdded || {})[x.n];
          return '<div class="wf-c' + (k === 0 ? ' wf-top' : '') + '"><div class="wf-n"><span class="wf-rk">' + (k + 1) + '</span><div><b>' + h(x.n) + '</b>' + (k === 0 ? '<span class="tag ok">Best fit</span>' : '') + (few ? '<span class="tag amber">Few reviews</span>' : '') +
            '<small>' + h(town(pc)) + ' · ' + x.d.toFixed(1) + ' miles · ' + x.sv.map(h).join(', ') + '</small></div></div>' +
            '<div class="wf-rv">' + stars(x.r) + '<span><b>From ' + x.c + ' reviews, ' + x.r.toFixed(1) + ' stars.</b> Common themes: ' + themes(x) + '</span><small>Latest review ' + rec(x.rec) + (o.fit ? '' : ' · does not list ' + h(want().toLowerCase())) + '</small></div>' +
            '<div class="wf-b"><button class="btn sm pri" data-act="wfEmail" data-i="' + o.i + '">' + ic('mail') + 'Email for a quote</button><button class="btn sm" data-act="wfCall" data-i="' + o.i + '">' + ic('phone') + 'Call</button>' +
            (added ? '<span class="tag ok">' + ic('check') + 'Link sent</span>' : '<button class="btn sm" data-act="wfAdd" data-i="' + o.i + '">' + ic('user-plus') + 'Add to network</button>') + '</div></div>';
        }).join('') + '</div>';
    }
    function paint() { var o = document.getElementById('wfOut'); if (o && ui.find) o.innerHTML = html(ui.find.pc); }
    A.webFind = function () {
      var pc = CS.outward((ui.find || {}).pc || ''); if (!pc) return;
      var t = town(pc), lines = ['Searching the web for ' + want().toLowerCase() + ' near ' + t, 'Reading their reviews: 223 across 5 firms', 'Checking services, licences and distance from ' + pc, 'Ranking them for this job'];
      ui.wf = { pc: pc, busy: true, step: 0, lines: lines }; paint();
      var k = 0, iv = setInterval(function () { k++; if (!ui.wf || ui.wf.pc !== pc) { clearInterval(iv); return; } if (k >= lines.length) { clearInterval(iv); ui.wf.busy = false; paint(); return; } ui.wf.step = k; paint(); }, 650);
    };
    A.wfEmail = function (el) {
      var x = FIRMS[+el.dataset.i], pc = CS.outward(ui.find.pc), sub = 'Quote please: ' + jobText() + ', ' + pc;
      var body = 'Hi,\n\nI\'m Ben at Eco-Cycle Waste Management. We look after building firms all over the country and we have a customer needing ' + jobText() + ' in ' + pc + ' this week.\n\nCould you send your rates for skips, RoRos and grab in ' + pc + ' and the postcodes around it, and how soon you could do the first one? We book by WhatsApp or email and pay on account.\n\nThanks,\nBen Lukey\nEco-Cycle Waste Management\n03300 248 680';
      document.getElementById('layer').innerHTML = '<div class="scrim" data-act="close"></div><div class="modal" role="dialog" aria-label="Email for a quote"><div class="mhd"><h2>' + ic('mail') + 'Email ' + h(x.n) + ' for a quote</h2><button class="iconbtn" data-act="close" aria-label="Close">' + ic('x') + '</button></div><div class="mbd">' +
        '<div class="field"><label>To</label><input value="info@' + slug(x.n) + '.example" aria-label="To"></div><div class="field"><label>Subject</label><input value="' + h(sub) + '" aria-label="Subject"></div><div class="field"><label>Message</label><textarea rows="11" aria-label="Message">' + h(body) + '</textarea></div>' +
        '<small class="muted">Written for this job. Change anything first. In the demo nothing is sent.</small></div><div class="mft"><button class="btn" data-act="close">Cancel</button><button class="btn pri" data-act="wfSend" data-n="' + h(x.n) + '">' + ic('send') + 'Send</button></div></div>';
    };
    A.wfSend = function (el) { A.close(); CS.feed('Quote request emailed to ' + el.dataset.n, 'mail'); CS.save(); toast('Sent to ' + h(el.dataset.n) + '. Their reply lands in the inbox, already read.', 'mail'); };
    A.wfCall = function (el) { var x = FIRMS[+el.dataset.i]; toast('Calling ' + h(x.n) + ' on 07700 9006' + (10 + +el.dataset.i) + '. The call is logged against them.', 'phone'); };
    A.wfAdd = function (el) {
      var x = FIRMS[+el.dataset.i]; (ui.wfAdded = ui.wfAdded || {})[x.n] = true; paint();
      CS.feed('Onboarding link sent to ' + x.n, 'user-plus'); CS.save();
      toast('Onboarding link sent to ' + h(x.n) + '. They fill it in on their phone, you approve them in Compliance before they can be booked.', 'user-plus');
    };
    window.ECOWF = { html: html, ranked: ranked, firms: FIRMS };
    /* for the presenter guide: a postcode nobody covers, searched */
    function addRuns(tries) {
      var G = window.ECOG; if (!(G && G.RUN)) { if ((tries || 0) < 60) setTimeout(function () { addRuns((tries || 0) + 1); }, 100); return; }
      G.RUN.ecoNoCover = function () { try { A.close(); } catch (e) {} ui.wf = null; ui.find = { pc: 'GU22', svc: 'skip', size: 8, sort: 'best' }; A.go({ dataset: { v: 'find' } }); };
      G.RUN.ecoWebFind = function () { G.RUN.ecoNoCover(); setTimeout(A.webFind, 150); };
      G.acts = Object.keys(G.RUN);
    }
    addRuns(0);
  }
  start(0);
})();
