/* Nicola's login, the gaps filled (Jack, 6 Dec): month-end statements in one tap, the bank matched to invoices and partner
   bills before it goes to Xero, checked partner bills sent to Xero as bills to pay, and the team's pay, holiday and sick days.
   Kept plain: the pay run goes to Xero Payroll, which works out tax, NI, pension and sick pay, and pays the payslips.
   Sample data only. Nothing leaves this browser. */
(function () {
  function start(tries) {
    var UI = window.ECOUI, CS = window.CS;
    if (!(UI && UI.A && UI.V && CS && CS.S && window.ECOFIN && window.ECOPROFIT && window.ECOSTAFF)) { if ((tries || 0) < 200) setTimeout(function () { start((tries || 0) + 1); }, 60); return; }
    var A = UI.A, ic = window.ic || function () { return ''; };
    function h(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
    function money(n, p) { var v = p ? Math.round(n * 100) / 100 : Math.round(n); return (v < 0 ? '-£' : '£') + Math.abs(v).toLocaleString('en-GB', p ? { minimumFractionDigits: 2, maximumFractionDigits: 2 } : undefined); }
    function toast(t, i) { var b = document.getElementById('toasts'); if (!b) return; var el = document.createElement('div'); el.className = 'toast'; el.innerHTML = ic(i || 'circle-check') + '<span>' + t + '</span>'; b.appendChild(el); setTimeout(function () { el.remove(); }, 4200); }
    function hm() { var d = new Date(); return ('0' + d.getHours()).slice(-2) + ':' + ('0' + d.getMinutes()).slice(-2); }
    function F() { if (!CS.S.fin) CS.S.fin = { chased: {}, edits: {}, close: { bank: true, invoiced: true }, sync: null, asked: {} }; return CS.S.fin; }
    function card(t, icn, body, cls, extra) { return '<section class="card md-c fin-c' + (cls ? ' ' + cls : '') + '"><div class="hd"><h2>' + ic(icn) + h(t) + '</h2>' + (extra || '') + '</div><div class="fin-b">' + body + '</div></section>'; }
    function modal(title, body, foot, wide) {
      document.getElementById('layer').innerHTML = '<div class="scrim" data-act="close"></div><div class="modal' + (wide ? ' wide' : '') + ' nk" role="dialog" aria-label="' + h(title) + '"><div class="mhd"><h2>' + h(title) + '</h2><button class="iconbtn" data-act="close" aria-label="Close">' + ic('x') + '</button></div><div class="mbd">' + body + '</div>' + (foot ? '<div class="mft">' + foot + '</div>' : '') + '</div>';
    }
    function redraw(body, foot) { var b = document.querySelector('#layer .modal.nk .mbd'), f = document.querySelector('#layer .modal.nk .mft'); if (b) b.innerHTML = body; if (f && foot != null) f.innerHTML = foot; }
    function D(off) { return CS.dayDate(off); }
    function fmt(d) { return d.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' }); }
    function iso(d) { return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }
    function fromIso(s) { var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(s || '')); return m ? new Date(+m[1], +m[2] - 1, +m[3]) : null; }
    /* working days between two dates, both counted */
    function wdays(a, b) { var n = 0, d = new Date(a.getFullYear(), a.getMonth(), a.getDate()); while (d <= b) { var w = d.getDay(); if (w && w !== 6) n++; d.setDate(d.getDate() + 1); } return n; }
    function rng(a, b) { return a.getTime() === b.getTime() ? fmt(a) : fmt(a) + ' to ' + fmt(b); }

    /* ---------- the team: the same people and pay as Profit per person ---------- */
    function team() { return window.ECOPROFIT.people.map(function (p) { return { id: p.id, n: p.id === 'sam' && CS.bde ? CS.bde() : p.n, r: p.r, pay: p.pay }; }); }
    function first(p) { return String(p.n).split(' ')[0]; }
    function HR() {
      if (!CS.S.hr) {
        var t = D(0), y = t.getFullYear(), m = t.getMonth(), dom = t.getDate();
        var sm = dom >= 4 ? [new Date(y, m, 1), new Date(y, m, 3)] : [new Date(y, m - 1, 24), new Date(y, m - 1, 26)];
        CS.S.hr = {
          allow: 25,
          taken: { ben: 19, tyler: 18, sam: 16, ellie: 20, jess: 17 },
          booked: [
            { id: 'h1', who: 'tyler', from: iso(new Date(y, 11, 29)), to: iso(new Date(y, 11, 31)) },
            { id: 'h2', who: 'ellie', from: iso(new Date(y, 11, 21)), to: iso(new Date(y, 11, 23)) },
            { id: 'h3', who: 'sam', from: iso(new Date(y, 11, 24)), to: iso(new Date(y, 11, 24)) },
            { id: 'h4', who: 'sam', from: iso(new Date(y, 11, 29)), to: iso(new Date(y, 11, 31)) }
          ],
          sick: [
            { id: 's1', who: 'jess', from: iso(new Date(y, 2, 9)), to: iso(new Date(y, 2, 9)), why: 'Migraine', rtw: true },
            { id: 's2', who: 'tyler', from: iso(new Date(y, 9, 13)), to: iso(new Date(y, 9, 14)), why: 'Flu', rtw: true },
            { id: 's3', who: 'ellie', from: iso(new Date(y, 10, 17)), to: iso(new Date(y, 10, 17)), why: 'Dentist, emergency', rtw: true },
            { id: 's4', who: 'sam', from: iso(sm[0]), to: iso(sm[1]), why: 'Chest infection', rtw: false }
          ],
          pay: { sent: null }
        };
      }
      return CS.S.hr;
    }
    function bookedDays(who, future) { var now = D(0); return HR().booked.filter(function (b) { return b.who === who && (!future || fromIso(b.to) >= now); }).reduce(function (a, b) { return a + wdays(fromIso(b.from), fromIso(b.to)); }, 0); }
    function left(who) { return HR().allow - (HR().taken[who] || 0) - bookedDays(who); }
    function sickIn(who, a, b) { return HR().sick.filter(function (s) { return s.who === who; }).reduce(function (n, s) { var f = fromIso(s.from), t = fromIso(s.to); if (t < a || f > b) return n; return n + wdays(f < a ? a : f, t > b ? b : t); }, 0); }
    function monthBounds() { var t = D(0); return [new Date(t.getFullYear(), t.getMonth(), 1), new Date(t.getFullYear(), t.getMonth() + 1, 0)]; }
    function yearBounds() { var t = D(0); return [new Date(t.getFullYear(), 0, 1), new Date(t.getFullYear(), 11, 31)]; }
    function payDay() { var b = monthBounds()[1], d = new Date(b); while (d.getDay() === 0 || d.getDay() === 6) d.setDate(d.getDate() - 1); return d; }
    function holIn(who, a, b) { return HR().booked.filter(function (x) { return x.who === who; }).reduce(function (n, x) { var f = fromIso(x.from), t = fromIso(x.to); if (t < a || f > b) return n; return n + wdays(f < a ? a : f, t > b ? b : t); }, 0); }

    /* ---------- the card on Nicola's Home ---------- */
    function payCard() {
      var M = monthBounds(), T = team(), gross = T.reduce(function (a, p) { return a + p.pay / 12; }, 0), mon = D(0).toLocaleDateString('en-GB', { month: 'long' });
      var sick = T.filter(function (p) { return sickIn(p.id, M[0], M[1]); }), low = T.filter(function (p) { return left(p.id) >= 5; }), rtw = HR().sick.filter(function (s) { return !s.rtw; });
      var st = HR().pay.sent;
      return card('Team pay, holiday and sick', 'users',
        '<div class="fin-vat"><span><small>' + h(mon) + ' pay run, paid ' + h(fmt(payDay())) + '</small><b>' + money(gross) + '</b><small>' + T.length + ' people, gross. ' + (st ? 'Sent to Xero Payroll at ' + h(st) + '.' : 'Ready to check and send to Xero Payroll.') + '</small></span></div>' +
        (sick.length ? sick.map(function (p) { return '<div class="fin-row"><span><b>' + h(first(p)) + ', ' + sickIn(p.id, M[0], M[1]) + (sickIn(p.id, M[0], M[1]) === 1 ? ' sick day' : ' sick days') + ' this month</b><small>On the pay run so the right sick pay is paid' + (rtw.some(function (s) { return s.who === p.id; }) ? '. Return to work chat still to do' : '') + '</small></span></div>'; }).join('') : '') +
        (low.length ? '<div class="fin-row"><span><b>Holiday left to take by 31 December</b><small>' + low.map(function (p) { return h(first(p)) + ' ' + left(p.id) + ' days'; }).join(', ') + '</small></span></div>' : '') +
        '<div class="fin-acts"><button class="btn sm pri" data-act="nkPay" data-v="pay">' + ic('receipt') + 'Pay run</button><button class="btn sm" data-act="nkPay" data-v="hol">' + ic('calendar') + 'Holiday</button><button class="btn sm" data-act="nkPay" data-v="sick">' + ic('alert') + 'Sick days</button></div>');
    }
    /* ---------- pay run, holiday and sick: one window, three tabs ---------- */
    var tab = 'pay', form = null;
    function tabs() { return '<div class="seg nk-tabs" role="tablist">' + [['pay', 'Pay run'], ['hol', 'Holiday'], ['sick', 'Sick days']].map(function (x) { return '<button role="tab" aria-selected="' + (tab === x[0]) + '" class="' + (tab === x[0] ? 'on' : '') + '" data-act="nkTab" data-v="' + x[0] + '">' + x[1] + '</button>'; }).join('') + '</div>'; }
    function payBody() {
      var M = monthBounds(), T = team(), mon = D(0).toLocaleDateString('en-GB', { month: 'long', year: 'numeric' }), tot = 0, st = HR().pay.sent;
      var rows = T.map(function (p) {
        var g = p.pay / 12, s = sickIn(p.id, M[0], M[1]), hol = holIn(p.id, M[0], M[1]); tot += g;
        return '<tr><td><b>' + h(p.n) + '</b><small>' + h(p.r) + '</small></td><td class="r">' + money(p.pay) + '</td><td class="r">' + money(g, true) + '</td><td class="r">' + (hol ? hol + ' days' : '<span class="muted">none</span>') + '</td><td class="r">' + (s ? '<span class="tag amber">' + s + ' days</span>' : '<span class="muted">none</span>') + '</td></tr>';
      }).join('');
      return tabs() + '<p class="muted nk-p">' + h(mon) + ', paid on ' + h(fmt(payDay())) + '. Salaries, holiday and sick days from this system. Tax, National Insurance, pension and sick pay are worked out in Xero Payroll, and the payslips go from there.</p>' +
        '<div class="tw"><table class="t"><thead><tr><th>Who</th><th class="r">Salary a year</th><th class="r">Gross this month</th><th class="r">Holiday this month</th><th class="r">Sick this month</th></tr></thead><tbody>' + rows + '</tbody>' +
        '<tfoot><tr><td><b>Total</b></td><td></td><td class="r"><b>' + money(tot, true) + '</b></td><td></td><td></td></tr></tfoot></table></div>' +
        (st ? '<div class="note nk-ok">' + ic('circle-check') + '<span><b>Sent to Xero Payroll at ' + h(st) + '.</b> Approve it there and the payslips go on pay day.</span></div>' : '');
    }
    function payFoot() { var st = HR().pay.sent; return '<span class="sp"></span><button class="btn" data-act="close">Close</button>' + (tab === 'pay' ? '<button class="btn pri" data-act="nkPaySend"' + (st ? ' disabled' : '') + '>' + ic('send') + (st ? 'Sent to Xero Payroll' : 'Send to Xero Payroll') + '</button>' : tab === 'hol' ? '<button class="btn pri" data-act="nkForm" data-v="hol">' + ic('plus') + 'Book holiday</button>' : '<button class="btn pri" data-act="nkForm" data-v="sick">' + ic('plus') + 'Log a sick day</button>'); }
    function holBody() {
      var T = team(), now = D(0), up = HR().booked.filter(function (b) { return fromIso(b.to) >= now; }).sort(function (a, b) { return a.from < b.from ? -1 : 1; });
      return tabs() + '<p class="muted nk-p">' + HR().allow + ' days a year plus bank holidays. The holiday year runs January to December.</p>' + formHtml('hol') +
        '<div class="tw"><table class="t"><thead><tr><th>Who</th><th class="r">Taken</th><th class="r">Booked</th><th class="r">Left</th></tr></thead><tbody>' + T.map(function (p) {
          var l = left(p.id); return '<tr><td><b>' + h(p.n) + '</b></td><td class="r">' + (HR().taken[p.id] || 0) + '</td><td class="r">' + bookedDays(p.id, true) + '</td><td class="r">' + (l >= 5 ? '<span class="tag amber">' + l + ' to take</span>' : l) + '</td></tr>';
        }).join('') + '</tbody></table></div>' +
        '<h3 class="nk-h">Booked</h3>' + (up.length ? up.map(function (b) { var p = T.filter(function (x) { return x.id === b.who; })[0] || { n: b.who }; return '<div class="fin-row"><span><b>' + h(p.n) + '</b><small>' + h(rng(fromIso(b.from), fromIso(b.to))) + ', ' + wdays(fromIso(b.from), fromIso(b.to)) + ' working day' + (wdays(fromIso(b.from), fromIso(b.to)) === 1 ? '' : 's') + '</small></span><button class="lnk" data-act="nkHolDel" data-id="' + b.id + '">Cancel</button></div>'; }).join('') : '<p class="muted">Nothing booked.</p>');
    }
    function sickBody() {
      var T = team(), Y = yearBounds();
      return tabs() + '<p class="muted nk-p">Every sick day goes on the pay run so Xero Payroll pays the right sick pay. A fit note is needed after 7 days off in a row.</p>' + formHtml('sick') +
        '<div class="tw"><table class="t"><thead><tr><th>Who</th><th class="r">Sick days this year</th><th class="r">Times off</th></tr></thead><tbody>' + T.map(function (p) {
          var n = HR().sick.filter(function (s) { return s.who === p.id; }).length; return '<tr><td><b>' + h(p.n) + '</b></td><td class="r">' + sickIn(p.id, Y[0], Y[1]) + '</td><td class="r">' + n + '</td></tr>';
        }).join('') + '</tbody></table></div><h3 class="nk-h">This year</h3>' +
        HR().sick.slice().sort(function (a, b) { return a.from < b.from ? 1 : -1; }).map(function (s) {
          var p = T.filter(function (x) { return x.id === s.who; })[0] || { n: s.who }, d = wdays(fromIso(s.from), fromIso(s.to));
          return '<div class="fin-row"><span><b>' + h(p.n) + ', ' + d + ' day' + (d === 1 ? '' : 's') + '</b><small>' + h(rng(fromIso(s.from), fromIso(s.to))) + (s.why ? ' · ' + h(s.why) : '') + (d > 5 ? ' · fit note needed' : '') + '</small></span>' +
            (s.rtw ? '<span class="tag ok">' + ic('check') + 'Back, chat done</span>' : '<button class="btn sm" data-act="nkRtw" data-id="' + s.id + '">' + ic('check') + 'Return to work chat done</button>') + '</div>';
        }).join('');
    }
    function formHtml(kind) {
      if (!form || form.kind !== kind) return '';
      var T = team(), f = form;
      return '<div class="nk-form"><div class="chips">' + T.map(function (p) { return '<button type="button" class="pk' + (f.who === p.id ? ' on' : '') + '" data-act="nkWho" data-v="' + p.id + '">' + h(first(p)) + '</button>'; }).join('') + '</div>' +
        '<div class="nk-dates"><label>From<input type="date" id="nkFrom" value="' + h(f.from) + '"></label><label>To<input type="date" id="nkTo" value="' + h(f.to) + '"></label>' + (kind === 'sick' ? '<label class="nk-why">What was it<input id="nkWhy" value="' + h(f.why || '') + '" placeholder="For example flu" autocomplete="off"></label>' : '') + '</div>' +
        '<p class="nk-n" id="nkN">' + formNote() + '</p><div class="fin-acts"><button class="btn sm pri" data-act="nkSave">' + ic('check') + 'Save</button><button class="btn sm" data-act="nkCancel">Cancel</button></div></div>';
    }
    function formNote() {
      var f = form, a = fromIso(f.from), b = fromIso(f.to);
      if (!f.who) return 'Pick who it is for.';
      if (!a || !b || b < a) return 'Put the dates in.';
      var n = wdays(a, b), p = team().filter(function (x) { return x.id === f.who; })[0];
      if (f.kind === 'hol') { var l = left(f.who); return n + ' working day' + (n === 1 ? '' : 's') + '. ' + h(first(p)) + ' has ' + l + ' left' + (n > l ? ', so this goes over by ' + (n - l) + '.' : ', ' + (l - n) + ' after this.'); }
      return n + ' working day' + (n === 1 ? '' : 's') + ' off sick' + (n > 5 ? '. Ask for a fit note.' : '.');
    }
    function body() { return tab === 'pay' ? payBody() : tab === 'hol' ? holBody() : sickBody(); }
    function open(t) { tab = t || 'pay'; form = null; modal('Team pay, holiday and sick', body(), payFoot(), true); }
    function repaint() { redraw(body(), payFoot()); try { var y = window.scrollY; window.ECOUI.render(); window.scrollTo(0, y); } catch (e) {} }   /* the Home card behind says the same as the tab (Master Chat 7 Dec) */
    A.nkPay = function (el) { open(el.dataset.v); };
    A.nkTab = function (el) { tab = el.dataset.v; form = null; repaint(); };
    A.nkPaySend = function () { HR().pay.sent = hm(); CS.feed('Pay run sent to Xero Payroll', 'receipt'); CS.saved(45); CS.commit(); repaint(); toast('Pay run sent to Xero Payroll. Approve it there and the payslips go on pay day.', 'send'); };
    A.nkForm = function (el) { var t = iso(D(0)); form = { kind: el.dataset.v, who: '', from: el.dataset.v === 'sick' ? t : iso(D(CS.wd ? CS.wd(5) : 7)), to: el.dataset.v === 'sick' ? t : iso(D(CS.wd ? CS.wd(5) : 7)), why: '' }; repaint(); var w = document.querySelector('.nk-form .pk'); if (w) w.focus(); };
    A.nkWho = function (el) { if (!form) return; form.who = el.dataset.v; document.querySelectorAll('.nk-form [data-act="nkWho"]').forEach(function (b) { b.classList.toggle('on', b.dataset.v === form.who); }); var n = document.getElementById('nkN'); if (n) n.innerHTML = formNote(); };
    A.nkCancel = function () { form = null; repaint(); };
    A.nkSave = function () {
      if (!form) return; var a = fromIso(form.from), b = fromIso(form.to);
      if (!form.who || !a || !b || b < a) { var n = document.getElementById('nkN'); if (n) { n.innerHTML = formNote(); n.classList.add('bad'); } return; }
      var p = team().filter(function (x) { return x.id === form.who; })[0], d = wdays(a, b);
      if (form.kind === 'hol') { HR().booked.push({ id: 'h' + Date.now().toString(36), who: form.who, from: form.from, to: form.to }); CS.feed('Holiday booked for ' + first(p) + ', ' + rng(a, b), 'calendar'); toast('Holiday booked for ' + h(first(p)) + ', ' + d + ' day' + (d === 1 ? '' : 's') + '. It shows on Team cover and the pay run.', 'calendar'); }
      else { HR().sick.push({ id: 's' + Date.now().toString(36), who: form.who, from: form.from, to: form.to, why: String(form.why || '').trim(), rtw: false }); CS.feed('Sick day logged for ' + first(p), 'alert'); toast('Logged: ' + h(first(p)) + ' off sick ' + d + ' day' + (d === 1 ? '' : 's') + '. It goes on the pay run.', 'check'); }
      form = null; CS.saved(5); CS.commit(); repaint();
    };
    A.nkHolDel = function (el) { var L = HR().booked, i = L.map(function (b) { return b.id; }).indexOf(el.dataset.id); if (i >= 0) L.splice(i, 1); CS.commit(); repaint(); toast('Holiday cancelled.', 'check'); };
    A.nkRtw = function (el) { var s = HR().sick.filter(function (x) { return x.id === el.dataset.id; })[0]; if (s) s.rtw = true; CS.commit(); repaint(); };
    document.addEventListener('input', function (e) {
      if (!form) return; var id = e.target.id;
      if (id === 'nkFrom') { form.from = e.target.value; if (!form.to || form.to < form.from) { form.to = form.from; var t = document.getElementById('nkTo'); if (t) t.value = form.to; } }
      else if (id === 'nkTo') form.to = e.target.value; else if (id === 'nkWhy') form.why = e.target.value; else return;
      var n = document.getElementById('nkN'); if (n) { n.innerHTML = formNote(); n.classList.remove('bad'); }
    });

    /* ---------- statements: every account customer with a balance, end of last month ---------- */
    function stmtList() { return CS.S.customers.filter(function (c) { return !/card/i.test(c.terms || '') && CS.aged && CS.aged(c.id).total > 0; }); }
    function stmtCard() {
      var L = stmtList(), lm = D(-D(0).getDate()).toLocaleDateString('en-GB', { month: 'long' }), sent = F().stmts, ab = CS.S.autobill, auto = !sent && (!ab || (ab.on && ab.stmt));
      return card('Statements', 'file-text', '<p class="fin-l"><b>' + L.length + '</b> account customers with a balance. Statements to the end of ' + h(lm) + ', each with their open invoices.</p>' +
        (sent ? '<p class="fin-sent">' + ic('check') + 'All ' + L.length + ' emailed at ' + h(sent) + '.</p>' : auto ? '<p class="fin-sent">' + ic('check') + 'All ' + L.length + ' went out by themselves at 07:00 on Tue 1 Dec.</p>' : '') +
        '<div class="fin-acts"><button class="btn sm pri" data-act="nkStmtAll"' + (sent ? ' disabled' : '') + '>' + ic('send') + (sent ? 'Sent' : auto ? 'Send them again' : 'Email all ' + L.length) + '</button>' + (L[0] ? '<button class="btn sm" data-act="statement" data-id="' + L[0].id + '">' + ic('file-text') + 'See one</button>' : '') + '</div>');
    }
    A.nkStmtAll = function () {
      var L = stmtList(), lm = D(-D(0).getDate()).toLocaleDateString('en-GB', { month: 'long' });
      L.forEach(function (c) { var a = CS.aged(c.id), t = CS.newThread({ type: 'customer', id: c.id }, 'email', 'Your statement to the end of ' + lm); CS.addMsg(t, 'out', 'Hi ' + c.first + ',\n\nYour statement to the end of ' + lm + ' is attached. Balance ' + money(a.total, true) + '.\n\nThanks,\nNicola\nEco-Cycle Waste Management', { by: 'Nicola', att: [{ n: 'Statement-' + c.name.replace(/[^A-Za-z]+/g, '-') + '.pdf', t: 'doc' }] }); t.done = true; t.unread = false; });
      F().stmts = hm(); CS.feed(L.length + ' statements emailed', 'file-text'); CS.saved(L.length * 4); CS.commit(); UI.render(); toast(L.length + ' statements emailed, each with the open invoices.', 'send');
    };

    /* ---------- the bank, matched before it goes to Xero ---------- */
    function lastWd() { var o = -1; while (D(o).getDay() === 0 || D(o).getDay() === 6) o--; return o; }
    /* the bank lines: payments already marked paid, payments in for invoices not yet due (paid early), and a partner bill paid out */
    function bankLines() {
      if (F().recLines) return F().recLines;
      var d = lastWd(), out = [], cap = function (c) { return String(c.name).toUpperCase().slice(0, 20); };
      CS.S.invoices.filter(function (i) { return i.status === 'paid'; }).slice(-3).forEach(function (i) { var c = CS.cust(i.cust); out.push({ d: d, t: 'Faster payment ' + cap(c), amt: i.amount * 1.2, m: i.id + ', ' + c.name, ok: true, inv: [] }); });
      var early = CS.S.invoices.filter(function (i) { return i.status !== 'paid' && i.due >= 0; }), by = {};
      early.forEach(function (i) { (by[i.cust] = by[i.cust] || []).push(i); });
      var two = Object.keys(by).filter(function (k2) { return by[k2].length >= 2; })[0];
      if (two) { var p2 = by[two].slice(0, 2), c2 = CS.cust(two); out.push({ d: d, t: 'BACS ' + cap(c2), amt: (p2[0].amount + p2[1].amount) * 1.2, m: p2[0].id + ' and ' + p2[1].id + ', ' + c2.name + ', one payment for both', ok: false, inv: [p2[0].id, p2[1].id] }); }
      var one = early.filter(function (i) { return i.cust !== two; })[0];
      if (one) { var c1 = CS.cust(one.cust); out.push({ d: d, t: 'Faster payment ' + cap(c1), amt: one.amount * 1.2, m: one.id + ', ' + c1.name + ', paid before it was due', ok: true, inv: [one.id] }); }
      var bill = (CS.S.bills || []).filter(function (x) { return x.billed === x.expected; })[0];
      if (bill) { var su = CS.sup(bill.sup) || { name: bill.sup }; out.push({ d: d, t: 'Payment to ' + String(su.name).toUpperCase().slice(0, 20), amt: -bill.billed * 1.2, m: 'Partner bill ' + bill.id + ', ' + su.name, ok: true, inv: [] }); }
      return out;
    }
    function recBody() {
      var L = bankLines(), done = F().rec, need = L.filter(function (l) { return !l.ok; }).length;
      return '<p class="muted nk-p">The bank lines since the last match, from Xero, matched to the invoices and partner bills in this system. Confirm them and they are reconciled in Xero.</p>' +
        '<div class="tw"><table class="t"><thead><tr><th>Bank</th><th class="r">Amount</th><th>Matched to</th></tr></thead><tbody>' + L.map(function (l) {
          return '<tr><td><b>' + h(l.t) + '</b><small>' + h(fmt(D(l.d))) + '</small></td><td class="r">' + money(l.amt, true) + '</td><td>' + h(l.m) + ' ' + (done ? '<span class="tag ok">' + ic('check') + 'Reconciled</span>' : l.ok ? '<span class="tag ok">' + ic('check') + 'Exact match</span>' : '<span class="tag amber">Two invoices, check</span>') + '</td></tr>';
        }).join('') + '</tbody></table></div>' +
        (done ? '<div class="note nk-ok">' + ic('circle-check') + '<span><b>' + L.length + ' lines reconciled in Xero at ' + h(done) + '.</b> The invoices are marked paid and off the chase list.</span></div>' : '<p class="muted nk-p">' + (L.length - need) + ' exact matches' + (need ? ', ' + need + ' to check' : '') + '.</p>');
    }
    A.nkRec = function () { modal('Bank, matched for Xero', recBody(), '<span class="sp"></span><button class="btn" data-act="close">Close</button><button class="btn pri" data-act="nkRecGo"' + (F().rec ? ' disabled' : '') + '>' + ic('check') + (F().rec ? 'Reconciled' : 'Confirm all ' + bankLines().length) + '</button>', true); };
    A.nkRecGo = function () { var L = bankLines(); F().recLines = L; L.forEach(function (l) { l.inv.forEach(function (id) { var i = CS.inv(id); if (i && i.status !== 'paid') { i.status = 'paid'; i.paidDay = 0; } }); }); F().rec = hm(); F().close = F().close || {}; F().close.bank = true; CS.feed('Bank reconciled in Xero, ' + bankLines().length + ' lines', 'link'); CS.saved(25); CS.commit(); A.nkRec(); UI.render(); toast('Reconciled in Xero.', 'check'); };

    /* ---------- checked partner bills to Xero, as bills to pay ---------- */
    function billsState() { var B = CS.S.bills || [], ok = B.filter(function (b) { return b.billed === b.expected; }), held = B.filter(function (b) { return b.billed !== b.expected; }); return { ok: ok, held: held, sent: F().billsXero }; }
    function billsLine() {
      var s = billsState(), tot = s.ok.reduce(function (a, b) { return a + b.billed; }, 0);
      return '<div class="nk-bx">' + (s.sent ? '<p class="fin-sent">' + ic('check') + s.ok.length + ' checked bills sent to Xero at ' + h(s.sent) + ', each with the job number. ' + s.held.length + ' held back until the partner answers.</p>'
        : '<p class="fin-l"><b>' + s.ok.length + ' checked</b>, ' + money(tot) + ', ready to go to Xero as bills to pay. ' + (s.held.length ? s.held.length + ' held back until the partner answers.' : '') + '</p><button class="btn sm pri" data-act="nkBills">' + ic('send') + 'Send ' + s.ok.length + ' to Xero</button>') + '</div>';
    }
    A.nkBills = function () { var s = billsState(); F().billsXero = hm(); CS.feed(s.ok.length + ' partner bills sent to Xero', 'receipt'); CS.saved(s.ok.length * 3); CS.commit(); UI.render(); toast(s.ok.length + ' partner bills in Xero as bills to pay. The ' + s.held.length + ' with a difference stay here.', 'send'); };

    /* ---------- additional charges: things in the skip that cost extra (sofas, mattresses, plasterboard), from the partner's
       ticket or typed in from the order or PO number, put on an invoice with one line per item and sent ---------- */
    var ITEMS = [['Sofa', 45, 25, ''], ['Mattress', 35, 20, ''], ['Plasterboard', 40, 25, 'bag'], ['Fridge or freezer', 50, 30, ''], ['Extra tonnage', 150, 85, 'tonne'], ['Wait time', 20, 12, '15 minutes'], ['Exchange', 95, 75, ''], ['Tyre', 15, 8, ''], ['Gas bottle', 30, 15, '']];
    function price(n) { return ITEMS.filter(function (x) { return x[0] === n; })[0] || [n, 0, 0, '']; }
    function unitW(l) { return !l.unit ? ' each' : l.unit === '15 minutes' ? ' per 15 minutes' : ' a ' + l.unit; }
    function AC() {
      if (!CS.S.addch) {
        var jobs = CS.S.jobs.filter(function (j) { return j.svc === 'skip' && j.size < 20 && (j.status === 'done' || j.status === 'onhire') && !/card/i.test((CS.cust(j.cust) || {}).terms || ''); }).slice(0, 3);
        var sets = [[['Mattress', 2], ['Sofa', 1]], [['Plasterboard', 1]], [['Fridge or freezer', 1], ['Tyre', 2]]];
        CS.S.addch = jobs.map(function (j, i) { return { id: 'a' + (i + 1), job: j.id, lines: sets[i].map(function (x) { var p = price(x[0]); return { n: x[0], q: x[1], each: p[1], cost: p[2], unit: p[3] }; }), from: (CS.sup(j.sup) || {}).name || 'the partner', st: 'open' }; });
      }
      return CS.S.addch;
    }
    function acTot(a) { return a.lines.reduce(function (t, l) { return t + l.each * l.q; }, 0); }
    function acCost(a) { return a.lines.reduce(function (t, l) { return t + (l.cost || 0) * l.q; }, 0); }
    function qty(l) { return l.unit === '15 minutes' ? Math.round(l.q * 15) + ' minutes' : l.q + ' ' + l.unit + (l.q === 1 ? '' : 's'); }
    function pl(n) { return /\s/.test(n) ? n : n + (/(s|x|ch|sh)$/.test(n) ? 'es' : 's'); }
    function lineW(l) { return l.unit ? l.n.toLowerCase() + ', ' + qty(l) : (l.q > 1 ? l.q + ' x ' + pl(l.n.toLowerCase()) : l.n.toLowerCase()); }
    function acWords(a) { return a.lines.map(lineW).join(', '); }
    function openInv(jid) { return CS.S.invoices.filter(function (i) { return i.status !== 'paid' && i.jobs && i.jobs.indexOf(jid) >= 0 && i.due > 0; })[0] || null; }
    function acCard() {
      var L = AC().filter(function (a) { return a.st === 'open'; }), done = AC().filter(function (a) { return a.st === 'sent'; });
      return card('Additional charges', 'receipt', (L.length ? L.map(function (a) {
        var j = CS.job(a.job) || {}, c = CS.cust(j.cust) || {};
        return '<div class="fin-row"><span><b>' + h(c.name) + ' · ' + h(a.job) + (j.po ? ' · PO ' + h(j.po) : '') + '</b><small>' + (a.say ? h(a.say) : h(CS.cap1(acWords(a))) + (a.typed ? ', added by ' + h(a.from) : ', on ' + h(a.from) + (/s$/.test(a.from) ? '\'' : '\'s') + ' ticket')) + (a.addTo ? ' · goes on ' + h(a.addTo) : '') + '</small></span><span class="fin-amt">' + money(acTot(a)) + '</span><button class="btn sm" data-act="nkAcOpen" data-id="' + a.id + '">' + ic('pencil') + 'Open</button><button class="btn sm pri" data-act="nkAcSend" data-id="' + a.id + '">' + ic('send') + 'Invoice and send</button></div>';
      }).join('') : '<p class="fin-l">Nothing waiting. Every extra is on an invoice.</p>') +
        (done.length ? '<p class="fin-sent">' + ic('check') + done.length + ' sent: ' + done.map(function (a) { return h(a.inv); }).join(', ') + '.</p>' : '') +
        '<div class="fin-acts"><button class="btn sm" data-act="nkAcAdd">' + ic('plus') + 'Add a charge</button><button class="btn sm" data-act="nkAcRec">' + ic('checks') + 'Check against partner extras</button></div>', '', '<span class="muted">' + L.length + ' to invoice</span>').replace('class="card md-c fin-c"', 'class="card md-c fin-c fin-wide"');
    }
    A.nkAcSend = function (el) {
      var a = AC().filter(function (x) { return x.id === el.dataset.id; })[0]; if (!a || a.st !== 'open') return;
      var j = CS.job(a.job), c = CS.cust(j.cust), tot = acTot(a), po = j.po ? ' · PO ' + j.po : '';
      var nl = a.lines.map(function (l) { return [l.unit ? l.n + ', ' + qty(l) : (l.q > 1 ? l.q + ' x ' : '') + l.n + (l.n === 'Exchange' ? '' : j.svc === 'skip' ? ' in the skip' : ' in the load'), j.id + po + ' · ' + money(l.each) + unitW(l), l.each * l.q]; });
      var inv = a.addTo ? CS.S.invoices.filter(function (i) { return i.id === a.addTo && i.status !== 'paid'; })[0] : null, added = !!inv;
      if (inv) {
        if (!inv.lines) inv.lines = [[inv.extra || (inv.jobs || []).map(function (x) { var jj = CS.job(x); return jj ? CS.jobDesc(jj) : x; }).join(', '), (inv.jobs || []).join(', ') + po, inv.amount]];
        inv.lines = inv.lines.concat(nl); inv.amount += tot;
      } else {
        inv = { id: CS.nextId('inv', 'INV-'), cust: c.id, amount: tot, issued: 0, due: 30, status: 'unpaid', jobs: [j.id], extra: 'Additional charges', lines: nl, po: j.po || '' };
        CS.S.invoices.unshift(inv);
      }
      var t = CS.newThread({ type: 'customer', id: c.id }, 'email', (added ? 'Updated invoice ' : 'Invoice ') + inv.id + ', additional charges on ' + j.id);
      CS.addMsg(t, 'out', 'Hi ' + c.first + ',\n\n' + (a.typed ? 'On ' : 'The partner\'s ticket for ') + j.id + (j.po ? ' (your PO ' + j.po + ')' : '') + ' at ' + CS.jobSite(j).name + ' ' + (a.typed ? 'there were extras: ' : 'shows ') + acWords(a) + '. ' +
        (added ? 'I\'ve added them to invoice ' + inv.id + ', now ' + money(inv.amount) + ' + VAT. The updated copy is attached, one line per item.' : 'Invoice ' + inv.id + ' for ' + money(tot) + ' + VAT is attached, one line per item.') + '\n\nThanks,\nNicola\nEco-Cycle Waste Management', { by: 'Nicola', att: [{ n: inv.id + '.pdf', t: 'inv', job: inv.id }] });
      t.done = true; t.unread = false;
      j.sell += tot; j.cost += acCost(a); CS.jobLog(j, 'Additional charges ' + (added ? 'added to ' : 'invoiced, ') + inv.id + ', ' + money(tot));
      a.st = 'sent'; a.inv = inv.id; a.sentAt = Date.now(); CS.feed('Additional charges ' + inv.id + ' sent to ' + c.name + ', ' + money(tot), 'receipt'); CS.saved(8); CS.commit(); UI.render();
      toast((added ? 'Added to ' + inv.id + ' and the updated copy sent to ' : inv.id + ' sent to ') + h(c.first) + ', ' + money(tot) + ' + VAT, one line per item. It goes to Xero with the rest.', 'send');
    };
    function acOpenBody(a) {
      var j = CS.job(a.job) || {}, c = CS.cust(j.cust) || {};
      return '<p class="nk-n">' + h(c.name) + ' · ' + h(a.job) + (j.po ? ' · PO ' + h(j.po) : '') + '</p>' + (a.say ? '<p class="muted" style="margin:0 0 10px">' + h(a.say) + '</p>' : '') +
        '<table class="dt"><thead><tr><th>Item</th><th class="r">Partner charges</th><th class="r">Your price, each</th><th class="r">Line</th></tr></thead><tbody>' + a.lines.map(function (l, i) {
          return '<tr><td>' + h(CS.cap1(lineW(l))) + '</td><td class="r">' + money(l.cost || 0) + unitW(l) + '</td><td class="r"><input class="nkAcEach" data-i="' + i + '" inputmode="decimal" value="' + h(l.each) + '" aria-label="Charge-out price for ' + h(l.n) + '" style="width:90px;text-align:right"></td><td class="r nkAcL" data-i="' + i + '">' + money(l.each * l.q) + '</td></tr>';
        }).join('') + '</tbody></table><p class="nk-n" id="nkAcSum" style="margin-top:12px"></p>';
    }
    var acOpenId = null;
    function acOpenRead() {
      var a = AC().filter(function (x) { return x.id === acOpenId; })[0]; if (!a) return null;
      [].forEach.call(document.querySelectorAll('#layer .nkAcEach'), function (inp) { var v = parseFloat(String(inp.value).replace(/[^\d.]/g, '')), l = a.lines[+inp.dataset.i]; if (l && isFinite(v) && v >= 0) l.each = Math.round(v * 100) / 100; });
      return a;
    }
    function acOpenSum() {
      var a = acOpenRead(), s = document.getElementById('nkAcSum'); if (!a || !s) return;
      a.lines.forEach(function (l, i) { var td = document.querySelector('#layer .nkAcL[data-i="' + i + '"]'); if (td) td.textContent = money(l.each * l.q); });
      var tot = acTot(a), co = acCost(a);
      s.innerHTML = 'Customer pays <b>' + money(tot) + ' + VAT</b> · partner charges ' + money(co) + ' · you make <b>' + money(tot - co) + '</b>';
    }
    A.nkAcOpen = function (el) {
      var a = AC().filter(function (x) { return x.id === el.dataset.id; })[0]; if (!a || a.st !== 'open') return; acOpenId = a.id;
      modal('Additional charge', acOpenBody(a), '<span class="sp"></span><button class="btn" data-act="close">Cancel</button><button class="btn" data-act="nkAcKeep">' + ic('check') + 'Save price</button><button class="btn pri" data-act="nkAcGo">' + ic('send') + 'Recharge the customer</button>');
      acOpenSum(); var f = document.querySelector('#layer .nkAcEach'); if (f) { f.focus(); f.select(); }
    };
    document.addEventListener('input', function (e) { if (e.target && e.target.classList && e.target.classList.contains('nkAcEach')) acOpenSum(); });
    A.nkAcKeep = function () { var a = acOpenRead(); if (!a) return; CS.commit(); document.getElementById('layer').innerHTML = ''; UI.render(); toast('Price saved, ' + money(acTot(a)) + ' + VAT ready to invoice.', 'check'); };
    A.nkAcGo = function () { var a = acOpenRead(); if (!a) return; document.getElementById('layer').innerHTML = ''; A.nkAcSend({ dataset: { id: a.id } }); };
    var acF = null;
    function matches(q) {
      var t = String(q || '').trim().toLowerCase(); if (t.length < 3) return [];
      var exact = CS.S.jobs.filter(function (x) { return x.id.toLowerCase() === t || x.id.toLowerCase() === 'eco-' + t || (x.po && String(x.po).toLowerCase() === t); });
      if (exact.length) return exact;
      return CS.S.jobs.filter(function (x) { var c = CS.cust(x.cust) || {}, st = CS.jobSite(x); return x.day <= 0 && ((c.name || '').toLowerCase().indexOf(t) >= 0 || (st.name || '').toLowerCase().indexOf(t) >= 0 || (st.pc || '').toLowerCase().replace(/\s/g, '').indexOf(t.replace(/\s/g, '')) >= 0 || (x.po && String(x.po).toLowerCase().indexOf(t) >= 0) || x.id.toLowerCase().indexOf(t) >= 0); })
        .sort(function (a, b) { return b.day - a.day; }).slice(0, 6);
    }
    function jobLine(j) { var c = CS.cust(j.cust) || {}; return '<b>' + h(j.id) + '</b>, ' + h(c.name) + ', ' + h(CS.jobDesc(j)) + ' at ' + h(CS.jobSite(j).name) + (j.po ? ', PO ' + h(j.po) : '') + ', ' + h(CS.fmtDay(j.day)); }
    function acFound() {
      var f = acF, j = f.job ? CS.job(f.job) : null;
      if (j) return '<p class="nk-n">' + ic('check') + jobLine(j) + ' <button class="btn sm ghost" data-act="nkAcPick" data-id="">Change</button></p>';
      var M = matches(f.q);
      if (!f.q) return '<p class="nk-n muted">Type the order number, the PO, the customer or the site.</p>';
      if (!M.length) return '<p class="nk-n">Nothing found for that yet.</p>';
      return '<div class="nk-pick">' + M.map(function (x) { return '<button class="nk-pj" data-act="nkAcPick" data-id="' + h(x.id) + '">' + jobLine(x) + '</button>'; }).join('') + '</div>';
    }
    function acBody() {
      var f = acF, j = f.job ? CS.job(f.job) : null, tot = f.lines.reduce(function (t, l) { return t + l.each * l.q; }, 0), oi = j ? openInv(j.id) : null, it = f.item ? price(f.item) : null;
      return '<div class="field"><label for="nkAcQ">Find the order</label><input id="nkAcQ" value="' + h(f.q) + '" placeholder="ECO-29036, a PO, Thornfield, or the site" autocomplete="off"></div><div id="nkAcJ">' + acFound() + '</div>' +
        '<div class="field"><label>Add a line</label><div class="chips">' + ITEMS.map(function (x) { return '<button type="button" class="pk' + (f.item === x[0] ? ' on' : '') + '" data-act="nkAcItem" data-v="' + h(x[0]) + '">' + h(x[0]) + '</button>'; }).join('') + '<button type="button" class="pk' + (f.item === '__other' ? ' on' : '') + '" data-act="nkAcItem" data-v="__other">' + ic('pencil') + 'Other</button></div></div>' +
        (f.item ? '<div class="row nk-lf">' + (f.item === '__other' ? '<div class="field"><label for="nkAcO">What it is</label><input id="nkAcO" value="' + h(f.other || '') + '" placeholder="Carpet, 3 rolls"></div>' : '') +
          '<div class="field nk-sm"><label for="nkAcN">' + (it && it[3] === 'tonne' ? 'Tonnes' : it && it[3] === '15 minutes' ? 'Lots of 15 min' : it && it[3] === 'bag' ? 'Bags' : 'How many') + '</label><input id="nkAcN" inputmode="decimal" value="' + h(f.n) + '"></div>' +
          '<div class="field nk-sm"><label for="nkAcP">Price, £' + h(unitW({ unit: it ? it[3] : '' })) + '</label><input id="nkAcP" inputmode="decimal" value="' + h(f.p != null ? f.p : it ? it[1] : '') + '"></div>' +
          '<button class="btn" data-act="nkAcLine">' + ic('plus') + 'Add line</button></div>' : '') +
        (f.lines.length ? '<table class="dt" style="margin-top:12px"><tbody>' + f.lines.map(function (l, i) { return '<tr><td>' + h(CS.cap1(lineW(l))) + ' <small class="muted">' + money(l.each) + unitW(l) + '</small></td><td class="r">' + money(l.each * l.q) + '</td><td class="r"><button class="iconbtn" data-act="nkAcDel" data-i="' + i + '" aria-label="Remove">' + ic('x') + '</button></td></tr>'; }).join('') + '<tr><td><b>Total</b></td><td class="r"><b>' + money(tot) + ' + VAT</b></td><td></td></tr></tbody></table>' : '') +
        (j && oi ? '<div class="field" style="margin-top:12px"><label>Invoice</label><div class="chips"><button type="button" class="pk' + (!f.addTo ? ' on' : '') + '" data-act="nkAcInv" data-v="">New invoice</button><button type="button" class="pk' + (f.addTo === oi.id ? ' on' : '') + '" data-act="nkAcInv" data-v="' + h(oi.id) + '">Add to ' + h(oi.id) + ' (' + money(oi.amount) + ', not due yet)</button></div></div>' : j ? '<small class="muted">A new invoice, linked to ' + h(j.id) + (j.po ? ' and PO ' + h(j.po) : '') + '.</small>' : '');
    }
    function acFoot() { return '<span class="sp"></span><button class="btn" data-act="close">Cancel</button><button class="btn" data-act="nkAcSave"' + (acF.job && acF.lines.length ? '' : ' disabled') + '>' + ic('check') + 'Save for later</button><button class="btn pri" data-act="nkAcSave" data-go="1"' + (acF.job && acF.lines.length ? '' : ' disabled') + '>' + ic('send') + 'Raise and send</button>'; }
    function acRedraw(focus) { var a2 = document.activeElement, id = a2 && a2.id, pos = a2 && a2.selectionStart; redraw(acBody(), acFoot()); var el = document.getElementById(focus || id); if (el) { el.focus(); try { if (pos != null) el.setSelectionRange(pos, pos); } catch (e) {} } }
    A.nkAcAdd = function (el) { var jid = el && el.dataset && el.dataset.job; acF = { q: jid || '', job: jid || null, item: '', n: '1', p: null, lines: [], addTo: null }; modal('Add a charge', acBody(), acFoot()); var i = document.getElementById(jid ? 'nkAcQ' : 'nkAcQ'); if (i && !jid) i.focus(); };
    A.nkAcPick = function (el) { acF.job = el.dataset.id || null; if (!acF.job) { acF.q = ''; acF.addTo = null; } else acF.q = acF.job; acRedraw(acF.job ? null : 'nkAcQ'); };
    A.nkAcItem = function (el) { acF.item = el.dataset.v; acF.p = null; acF.other = ''; acF.n = '1'; redraw(acBody(), acFoot()); var f = document.getElementById(acF.item === '__other' ? 'nkAcO' : 'nkAcN'); if (f) { f.focus(); if (f.select) f.select(); } };
    A.nkAcInv = function (el) { acF.addTo = el.dataset.v || null; acRedraw(); };
    A.nkAcDel = function (el) { acF.lines.splice(+el.dataset.i, 1); acRedraw(); };
    A.nkAcLine = function () {
      var oth = acF.item === '__other', x = oth ? [(acF.other || '').trim(), 0, 0, ''] : price(acF.item), q = parseFloat(String(acF.n).replace(/[^\d.]/g, '')) || 0, p = parseFloat(String(acF.p != null ? acF.p : x[1]).replace(/[^\d.]/g, ''));
      if (oth && !x[0]) { toast('Say what it is', 'alert'); return; } if (!(q > 0)) { toast('How many?', 'alert'); return; } if (!(p > 0)) { toast('Put the price in', 'alert'); return; }
      acF.lines.push({ n: CS.cap1(x[0]), q: Math.round(q * 100) / 100, each: Math.round(p * 100) / 100, cost: oth ? 0 : Math.round(x[2] * p / (x[1] || p) * 100) / 100, unit: x[3] }); acF.item = ''; acF.n = '1'; acF.p = null; acF.other = ''; redraw(acBody(), acFoot());
    };
    A.nkAcSave = function (el) {
      if (!acF || !acF.job || !acF.lines.length) return; var j = CS.job(acF.job), go = el && el.dataset && el.dataset.go;
      var a = { id: 'a' + Date.now().toString(36), job: j.id, lines: acF.lines, from: window.ECOSTAFF ? window.ECOSTAFF.first() : 'Nicola', typed: true, st: 'open', addTo: acF.addTo || null };
      AC().unshift(a); CS.jobLog(j, 'Additional charge added: ' + acWords(a)); acF = null; CS.commit(); A.close();
      if (go) A.nkAcSend({ dataset: { id: a.id } }); else { UI.render(); toast('Saved. Press Invoice and send when you are ready.', 'check'); }
    };
    /* reconciling: every extra a partner charged us, and whether it went on to the customer */
    function recRows() {
      var R = [];
      AC().filter(function (a) { return !a.typed; }).forEach(function (a) { R.push({ job: a.job, what: CS.cap1(acWords(a)), from: a.from, cost: acCost(a), sell: acTot(a), st: a.st === 'sent' ? 'charged' : 'waiting', inv: a.inv, id: a.id, k: 'ac' }); });
      (CS.S.leaks || []).forEach(function (l) { var j = CS.job(l.job); if (!j) return; R.push({ job: l.job, what: l.type, from: (CS.sup(j.sup) || {}).name, cost: l.cost, sell: l.recharge, st: l.status === 'recharged' ? 'charged' : l.status === 'absorbed' ? 'absorbed' : 'missed', id: l.id, k: 'lk', note: l.note }); });
      return R;
    }
    A.nkAcRec = function () {
      var R = recRows(), sum = function (st, k) { return R.filter(function (r) { return !st || r.st === st; }).reduce(function (a, r) { return a + r[k]; }, 0); };
      var miss = R.filter(function (r) { return r.st === 'missed'; }), wait = R.filter(function (r) { return r.st === 'waiting'; });
      var lab = { charged: ['ok', 'Charged on'], waiting: ['amber', 'Ready to invoice'], missed: ['bad', 'Not charged on'], absorbed: ['', 'We paid it'] };
      modal('Partner extras against what we charged', '<div class="rl-pp nk-rs"><span><small>Partners charged us</small><b>' + money(sum(null, 'cost')) + '</b><small>' + R.length + ' extras</small></span><span><small>Charged on to customers</small><b>' + money(sum('charged', 'sell')) + '</b><small>' + R.filter(function (r) { return r.st === 'charged'; }).length + ' done</small></span><span><small>Ready to invoice</small><b>' + money(sum('waiting', 'sell')) + '</b><small>' + wait.length + ' in the list</small></span><span class="' + (miss.length ? 'bad' : '') + '"><small>Not charged on yet</small><b>' + money(sum('missed', 'sell')) + '</b><small>' + miss.length + ' found</small></span></div>' +
        '<div class="rl-tw"><table class="rl-t"><thead><tr><th>Order</th><th>Extra</th><th>Partner</th><th class="r">They charged</th><th class="r">We charge</th><th>Status</th><th></th></tr></thead><tbody>' + R.map(function (r) {
          var c = CS.cust((CS.job(r.job) || {}).cust) || {};
          return '<tr><td><b>' + h(r.job) + '</b><small class="muted"> ' + h(c.name || '') + '</small></td><td>' + h(r.what) + (r.note ? '<small class="muted"> ' + h(r.note.split('. ')[0]) + '</small>' : '') + '</td><td>' + h(r.from || '') + '</td><td class="r">' + money(r.cost) + '</td><td class="r">' + money(r.sell) + '</td><td><span class="tag ' + lab[r.st][0] + '">' + lab[r.st][1] + (r.inv ? ', ' + h(r.inv) : '') + '</span></td><td class="r">' +
            (r.st === 'missed' ? '<button class="btn sm pri" data-act="nkAcLeak" data-id="' + h(r.id) + '">Charge it</button>' : r.st === 'waiting' ? '<button class="btn sm" data-act="nkAcSendR" data-id="' + h(r.id) + '">Invoice and send</button>' : '') + '</td></tr>';
        }).join('') + '</tbody></table></div><small class="muted">From every partner bill and ticket this month, matched to the order. Anything not charged on shows here, so nothing is missed.</small>',
        '<span class="sp"></span><button class="btn" data-act="close">Close</button>' + (miss.length ? '<button class="btn pri" data-act="nkAcLeakAll">' + ic('send') + 'Charge all ' + miss.length + ' on</button>' : ''), true);
    };
    A.nkAcLeak = function (el) { var inv = CS.recharge(el.dataset.id); CS.commit(); A.nkAcRec(); toast('Charged on' + (inv ? ', on ' + h(inv.id) : '') + '. The customer has a message with the reason.', 'check'); };
    A.nkAcLeakAll = function () { var n = 0; recRows().filter(function (r) { return r.st === 'missed'; }).forEach(function (r) { if (CS.recharge(r.id)) n++; }); CS.commit(); A.nkAcRec(); toast(n + ' extras charged on. Each customer has a message with the reason.', 'check'); };
    A.nkAcSendR = function (el) { A.close(); A.nkAcSend(el); };
    document.addEventListener('input', function (e) {
      if (!acF) return;
      if (e.target.id === 'nkAcQ') { acF.q = e.target.value; var ex = matches(acF.q); acF.job = ex.length === 1 && (ex[0].id.toLowerCase() === acF.q.trim().toLowerCase() || (ex[0].po && String(ex[0].po).toLowerCase() === acF.q.trim().toLowerCase())) ? ex[0].id : null; var pj = document.getElementById('nkAcJ'); if (pj) pj.innerHTML = acFound(); var ft = document.querySelector('#layer .modal.nk .mft'); if (ft) ft.innerHTML = acFoot(); }
      if (e.target.id === 'nkAcN') acF.n = e.target.value;
      if (e.target.id === 'nkAcP') acF.p = e.target.value;
      if (e.target.id === 'nkAcO') acF.other = e.target.value;
    });
    document.addEventListener('keydown', function (e) { if (acF && e.key === 'Enter' && /^nkAc[NPO]$/.test(e.target.id || '')) { e.preventDefault(); A.nkAcLine(); } });
    /* every order shows its extras */
    var oj = A.openJob;
    A.openJob = function (el) {
      var out = oj.apply(this, arguments), id = el && el.dataset && el.dataset.id, d = document.querySelector('#layer .drawer .dbd'); if (!d || !id || d.querySelector('.nk-oj')) return out;
      var L = AC().filter(function (a) { return a.job === id; }), K = (CS.S.leaks || []).filter(function (l) { return l.job === id; }), me = window.ECOSTAFF ? window.ECOSTAFF.as() : 'ben';
      if (!L.length && !K.length && me !== 'nicola') return out;
      var cash = me === 'ben' || me === 'nicola';   /* no money on any other staff screen (Jack's rule): the extras are listed, the amounts are not */
      d.insertAdjacentHTML('beforeend', '<div class="sec nk-oj"><h3>' + ic('receipt') + 'Additional charges</h3>' + (L.length || K.length ? L.map(function (a) { return '<div class="fin-row"><span><b>' + h(CS.cap1(acWords(a))) + '</b><small>' + (a.st === 'sent' ? 'Invoiced on ' + h(a.inv) : 'With Nicola to invoice') + '</small></span>' + (cash ? '<span class="fin-amt">' + money(acTot(a)) + '</span>' : '') + '</div>'; }).join('') +
        K.map(function (l) { return '<div class="fin-row"><span><b>' + h(l.type) + '</b><small>' + (l.status === 'recharged' ? 'Charged on' : l.status === 'absorbed' ? 'We paid it' : 'On the partner\'s bill, not charged on yet') + '</small></span>' + (cash ? '<span class="fin-amt">' + money(l.recharge) + '</span>' : '') + '</div>'; }).join('') : '<p class="muted">None on this order.</p>') +
        (me === 'nicola' ? '<button class="btn sm" data-act="nkAcAddJ" data-job="' + h(id) + '">' + ic('plus') + 'Add a charge</button>' : '') + '</div>');
      return out;
    };
    A.nkAcAddJ = function (el) { A.close(); A.nkAcAdd(el); };

    window.ECONICOLA = { words: acWords, acCard: acCard, payCard: payCard, stmtCard: stmtCard, billsLine: billsLine, recBtn: function () { return '<button class="btn sm" data-act="nkRec">' + ic('check') + 'Match the bank' + (F().rec ? ', done ' + h(F().rec) : '') + '</button>'; }, hr: HR, open: open };
    if (UI.ui.view === 'home') UI.render();
  }
  start(0);
})();
