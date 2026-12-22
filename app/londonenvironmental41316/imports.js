/* London Environmental Group: the import checks. One file, two users:
   the app (Danielle uploads a file) and ApexLine's tool (she emails a file over, we run the same check).
   ctx: { A (apx-import.js), customers, skips, allSkips, xeroKeys, sizes, today, commit(fn, rows, file) } */
(function (root) {
  'use strict';
  root.LEG_IMPORTS = function (ctx) {
  var A = ctx.A;
  function normName(s) { return String(s || '').trim().replace(/\s+/g, ' ').toLowerCase(); }
  function siteKey(a, p) { return ((a || '') + ' ' + (p || '')).toLowerCase().replace(/[^a-z0-9]/g, ''); }
  function postcodeOk(p) { return !p || /^[A-Z]{1,2}[0-9][A-Z0-9]?\s?[0-9][A-Z]{2}$/i.test(String(p).trim()) || /^[A-Z]{1,2}[0-9][A-Z0-9]?$/i.test(String(p).trim()); }
  function emailOk(e) { return !e || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(e).trim()); }
  function num(v) { if (v == null) return null; var s = String(v).replace(/[£,\s]/g, ''); if (s === '') return null; var n = +s; return isNaN(n) ? NaN : n; }
  function custById(id) { for (var i = 0; i < ctx.customers.length; i++) if (ctx.customers[i].id === id) return ctx.customers[i]; return null; }
  function H(h) { return A.norm(String(h || '').replace(/^\*/, '')).replace(/ /g, ''); }
  function pick(row, map, keys) { for (var i = 0; i < keys.length; i++) { var k = map[keys[i]]; if (k != null && String(row[k] || '').trim() !== '') return String(row[k]).trim(); } return ''; }
  function headMap(headers) { var m = {}; headers.forEach(function (h, i) { var k = H(h); if (k && m[k] == null) m[k] = i; }); return m; }
  function termsFrom(day, term) {
    var d = parseInt(day, 10); term = String(term || '').toUpperCase();
    if (!term && !d) return '';
    if (/DAYSAFTERBILLDATE|DAYS AFTER/.test(term) && d) return d + ' days';
    if (/OFFOLLOWINGMONTH|FOLLOWING MONTH/.test(term) && d) return 'Day ' + d + ' of the next month';
    if (/DAYSAFTERBILLMONTH|END OF/.test(term)) return d ? d + ' days after month end' : 'End of month';
    if (/OFCURRENTMONTH|CURRENT MONTH/.test(term) && d) return 'Day ' + d + ' of the month';
    return d ? d + ' days' : '';
  }
  function parseSize(t) {
    t = String(t || '').toLowerCase();
    var m = /(\d+)\s*(?:-|\s)?\s*(?:yd|yds|yard|yards|cu\.?\s*yd|cubic)/.exec(t);
    // a date run into the size ("15.06.20268 yard skip") keeps only the last digit
    var n = m ? m[1].replace(/^0+/, '') : '';
    if (n && +n > 40) n = n.slice(-1);
    var s = n ? n + 'yd' : '';
    if (/\bro\s*-?\s*ro\b|roll on/.test(t)) return s ? s + ' RoRo' : 'RoRo';
    if (/\bgrab\b/.test(t)) { var g = /(\d{1,2})\s*t(?:onne)?\b/.exec(t); return g ? g[1] + 't grab' : 'Grab'; }
    if (/\bmini\b/.test(t) && !s) return '';
    return s;
  }
  function parseService(t) {
    t = String(t || '').toLowerCase();
    if (/exchange|exch\b|swap/.test(t)) return 'Exchange';
    if (/wait\s*(&|and|n)?\s*load|w\s*&\s*l\b/.test(t)) return 'Wait and load';
    if (/collect/.test(t)) return 'Collection';
    if (/permit/.test(t)) return 'Permit';
    if (/deliver|hire|skip/.test(t)) return 'Delivery';
    return '';
  }
  var IMP = {
    customers: {
      title: 'Customers', sub: 'From Xero: Contacts, All contacts, Export (CSV). Or fill our template.',
      template: [['Name', 'Contact', 'Email', 'Invoice email', 'Phone', 'Billing address', 'Postcode', 'Payment terms', 'Notes'],
        ['Example Builders Ltd', 'Sam Smith', 'sam@example.co.uk', 'accounts@example.co.uk', '07700 900123', '1 High Street, Slough', 'SL1 1AA', '30 days', 'Delete this example row']],
      parse: function (headers, rows) {
        var m = headMap(headers);
        if (m.contactname == null && m.name == null) return { error: 'This file has no ContactName or Name column. Use the Xero contacts export or our template.' };
        var have = {}; ctx.customers.forEach(function (c) { have[normName(c.name)] = c; });
        var seen = {};
        return {
          rows: rows.map(function (r, i) {
            var name = pick(r, m, ['contactname', 'name']).replace(/\s+/g, ' ');
            var fl = [pick(r, m, ['firstname']), pick(r, m, ['lastname'])].filter(Boolean).join(' ');
            var po = ['poaddressline1', 'poaddressline2', 'poaddressline3', 'poaddressline4', 'pocity', 'poregion'].map(function (k) { return pick(r, m, [k]); }).filter(Boolean);
            var sa = ['saaddressline1', 'saaddressline2', 'saaddressline3', 'saaddressline4', 'sacity', 'saregion'].map(function (k) { return pick(r, m, [k]); }).filter(Boolean);
            var addr = pick(r, m, ['billingaddress', 'address']) || (po.length ? po : sa).join(', ');
            var pc = (pick(r, m, ['postcode', 'billingpostcode']) || (po.length ? pick(r, m, ['popostalcode']) : pick(r, m, ['sapostalcode'])) || pick(r, m, ['popostalcode', 'sapostalcode'])).toUpperCase();
            var phone = pick(r, m, ['phone', 'phonenumber', 'mobilenumber', 'mobile', 'ddinumber']);
            var email = pick(r, m, ['email', 'emailaddress']);
            var out = { name: name, contact: pick(r, m, ['contact', 'poattentionto']) || fl, email: email, invoice_email: pick(r, m, ['invoiceemail']), phone: phone,
              billing_address: addr, billing_postcode: pc, terms: pick(r, m, ['paymentterms', 'terms']) || termsFrom(pick(r, m, ['duedatesalesday']), pick(r, m, ['duedatesalesterm'])),
              notes: pick(r, m, ['notes']), xero_account: pick(r, m, ['accountnumber']) };
            var st = 'new', why = '';
            if (!name) { st = 'bad'; why = 'No name'; }
            else if (/delete this example/i.test(out.notes)) { st = 'bad'; why = 'Example row'; }
            else if (have[normName(name)]) { st = 'have'; why = 'Already in the system'; }
            else if (seen[normName(name)]) { st = 'have'; why = 'Twice in this file'; }
            else if (email && !emailOk(email)) { why = 'Email looks wrong, check after'; }
            if (name) seen[normName(name)] = 1;
            return { line: i + 2, data: out, st: st, why: why, on: st === 'new' };
          })
        };
      },
      cols: [['Name', 'name'], ['Contact', 'contact'], ['Email', 'email'], ['Phone', 'phone'], ['Billing address', 'billing_address'], ['Postcode', 'billing_postcode'], ['Terms', 'terms']],
      commit: function (rows, file) { return ctx.commit('leg_import_customers', rows, file); },
      untick: 'Xero exports suppliers too. Untick any supplier before you press Add.'
    },
    invoices: {
      title: 'Invoices from Xero', sub: 'From Xero: Business, Invoices, Export (CSV), pick the dates. A record and report only: nothing is charged or emailed.',
      parse: function (headers, rows) {
        var m = headMap(headers);
        if (m.invoicenumber == null || m.contactname == null) return { error: 'This is not a Xero invoice export: it needs InvoiceNumber and ContactName columns.' };
        var have = {}; ctx.xeroKeys.forEach(function (k) { have[k] = 1; });
        var pos = {}, seen = {};
        return {
          rows: rows.map(function (r, i) {
            var no = pick(r, m, ['invoicenumber']);
            pos[no] = (pos[no] || 0) + 1;
            var desc = pick(r, m, ['description']);
            var idt = A.parseDate(pick(r, m, ['invoicedate'])), ddt = A.parseDate(pick(r, m, ['duedate']));
            var la = num(pick(r, m, ['lineamount'])), qty = num(pick(r, m, ['quantity'])), ua = num(pick(r, m, ['unitamount']));
            if ((la == null || isNaN(la)) && qty != null && ua != null && !isNaN(qty) && !isNaN(ua)) la = Math.round(qty * ua * 100) / 100;
            var out = { line_key: no + '#' + pos[no], invoice_no: no, invoice_date: idt.ok ? idt.v : '', due_date: ddt.ok ? ddt.v : '', contact_name: pick(r, m, ['contactname']),
              reference: pick(r, m, ['reference']), description: desc, quantity: qty == null || isNaN(qty) ? '' : qty, unit_amount: ua == null || isNaN(ua) ? '' : ua,
              line_amount: la == null || isNaN(la) ? '' : la, tax_amount: (num(pick(r, m, ['taxamount'])) || '') + '', invoice_total: (num(pick(r, m, ['total'])) || '') + '',
              status: pick(r, m, ['status']), size: parseSize(desc), service: parseService(desc) };
            var st = 'new', why = '';
            if (!no) { st = 'bad'; why = 'No invoice number'; }
            else if (!out.invoice_date) { st = 'bad'; why = 'Invoice date not readable'; }
            else if (/^(void|deleted|draft)$/i.test(out.status)) { st = 'bad'; why = out.status + ' in Xero, left out'; }
            else if (have[out.line_key]) { st = 'have'; why = 'Already imported'; }
            else if (seen[out.line_key]) { st = 'have'; why = 'Twice in this file'; }
            else if (!out.size) { why = 'No skip size in the description'; }
            seen[out.line_key] = 1;
            return { line: i + 2, data: out, st: st, why: why, on: st === 'new' };
          })
        };
      },
      cols: [['Invoice', 'invoice_no'], ['Date', 'invoice_date'], ['Customer', 'contact_name'], ['Description', 'description'], ['Net', 'line_amount'], ['Size', 'size'], ['Service', 'service']],
      commit: function (rows, file) { return ctx.commit('leg_import_xero_invoices', rows, file); }
    },
    skips: {
      title: 'Skips already out on site', sub: 'Skips that are out on hire right now. Fill our template, one row per skip.',
      template: [['Customer', 'Site address', 'Postcode', 'Skip size', 'Date delivered', 'Road or private', 'Waste type', 'Site contact', 'Site phone', 'Notes'],
        ['Example Builders Ltd', '12 Station Road, Slough', 'SL1 2AB', '8yd', '01/12/2026', 'Private', 'General mixed', 'Sam', '07700 900123', 'Delete this example row']],
      parse: function (headers, rows) {
        var m = headMap(headers);
        if (m.customer == null || m.siteaddress == null || m.skipsize == null) return { error: 'This file needs Customer, Site address and Skip size columns. Use our template.' };
        var open = {}; ctx.skips.forEach(function (s) { var c = custById(s.customer_id); open[normName(c && c.name) + '|' + siteKey(s.site_address, "") + '|' + s.size] = 1; });
        // any skip already recorded at that site from that date on (exchanged or collected since): never put it back
        var since = {}; ctx.allSkips.forEach(function (s) { var c = custById(s.customer_id); var k2 = normName(c && c.name) + '|' + siteKey(s.site_address, ""); var d = String(s.delivered_on).slice(0, 10); if (!since[k2] || since[k2] < d) since[k2] = d; });
        var known = {}; ctx.customers.forEach(function (c) { known[normName(c.name)] = 1; });
        var szs = ctx.sizes.map(function (s) { return s.toLowerCase(); }), seen = {};
        return {
          rows: rows.map(function (r, i) {
            var cust = pick(r, m, ['customer']).replace(/\s+/g, ' '), addr = pick(r, m, ['siteaddress']), pc = pick(r, m, ['postcode']).toUpperCase();
            var size = pick(r, m, ['skipsize']).replace(/\s+/g, '').replace(/yard(s)?$/i, 'yd').replace(/^(\d+)$/, '$1yd').toLowerCase();
            var dt = A.parseDate(pick(r, m, ['datedelivered', 'deliveredon', 'delivered', 'date']));
            var pl = pick(r, m, ['roadorprivate', 'placement']).toLowerCase();
            var out = { customer: cust, site_address: addr, postcode: pc, size: size, delivered_on: dt.ok ? dt.v : '', placement: /road/.test(pl) ? 'Road' : pl ? 'Private' : '',
              waste_type: pick(r, m, ['wastetype']), site_contact: pick(r, m, ['sitecontact']), site_phone: pick(r, m, ['sitephone']), notes: pick(r, m, ['notes']) };
            var st = 'new', why = [], k = normName(cust) + '|' + siteKey(addr, "") + '|' + size;
            if (!cust || !addr || !size) { st = 'bad'; why.push('Needs customer, site address and size'); }
            else if (/delete this example/i.test(out.notes)) { st = 'bad'; why.push('Example row'); }
            else if (!dt.ok || !out.delivered_on) { st = 'bad'; why.push('Date delivered not readable (use dd/mm/yyyy)'); }
            else if (out.delivered_on > ctx.today) { st = 'bad'; why.push('Delivered date is in the future'); }
            else if (szs.indexOf(size) < 0) { st = 'bad'; why.push('Size ' + size + ' is not in Skip stock. Add it there first'); }
            else if (open[k]) { st = 'have'; why.push('Already out in the system'); }
            else if (since[normName(cust) + '|' + siteKey(addr, "")] >= out.delivered_on) { st = 'have'; why.push('Already recorded at this site since then (exchanged or collected)'); }
            else if (seen[k]) { st = 'have'; why.push('Twice in this file'); }
            if (st === 'new') {
              if (!known[normName(cust)]) why.push('New customer, will be added');
              if (!pc || !postcodeOk(pc) || pc.length < 5) why.push('Postcode missing or part only');
            }
            seen[k] = 1;
            if (st !== 'bad') out.size = ctx.sizes.filter(function (s) { return s.toLowerCase() === size; })[0] || size;
            return { line: i + 2, data: out, st: st, why: why.join('. '), on: st === 'new' };
          })
        };
      },
      cols: [['Customer', 'customer'], ['Site', 'site_address'], ['Postcode', 'postcode'], ['Size', 'size'], ['Delivered', 'delivered_on'], ['Placed', 'placement'], ['Notes', 'notes']],
      commit: function (rows, file) { return ctx.commit('leg_import_skips', rows, file); }
    }
  };
  IMP.helpers = { parseSize: parseSize, parseService: parseService, termsFrom: termsFrom };
  return IMP;
  };
})(typeof window !== 'undefined' ? window : globalThis);
