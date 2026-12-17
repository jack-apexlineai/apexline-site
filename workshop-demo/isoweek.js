/* The ISO week of an inspection (17 Dec, the office: "put on the ISO week when you do a safety inspection... that's what
   the ministry goes by"; "just the week number", "like wk36"). ISO 8601: the week starts on Monday and week 1 is the week
   with 4 January in it, so 1 Jan 2027 is week 53 of 2026 and 4 Jan 2027 is week 1.
   Worked out from the date kept on the sheet, nothing is saved: every old sheet shows it too.
   A plain date ("2026-12-17", or a wall clock stamp with no zone, which this system keeps in UK time) is used as it is.
   A moment in time (a Date, a number, a stamp ending in Z or +01:00) is turned into the UK day first (Europe/London), so
   00:30 on a Monday in the UK is the new week whatever clock the screen is on.
   No Date arithmetic on plain dates: day counts only, so the clock of the phone or laptop cannot move the answer.
   One file for the office, the iPad and the customer portal. */
(function (root) {
  function days(y, m, d) {   // days since 1 Jan 1970, Gregorian
    y -= m <= 2 ? 1 : 0;
    var era = Math.floor(y / 400), yoe = y - era * 400, doy = Math.floor((153 * (m + (m > 2 ? -3 : 9)) + 2) / 5) + d - 1;
    return era * 146097 + yoe * 365 + Math.floor(yoe / 4) - Math.floor(yoe / 100) + doy - 719468;
  }
  function leap(y) { return (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0; }
  function ymd(x) {
    if (x == null || x === '') return null;
    var p = null;
    if (typeof x === 'string') {
      var m = /^(\d{4})-(\d{2})-(\d{2})(?:$|[T ])/.exec(x);
      if (!m) return null;
      if (!/(Z|[+-]\d{2}:?\d{2})$/i.test(x)) p = [+m[1], +m[2], +m[3]];
    }
    if (!p) {
      var t = typeof x === 'number' ? x : typeof x === 'string' ? Date.parse(x) : x && typeof x.getTime === 'function' ? x.getTime() : NaN;
      if (!isFinite(t)) return null;
      try {
        var o = {};
        new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/London', year: 'numeric', month: '2-digit', day: '2-digit' })
          .formatToParts(t).forEach(function (q) { o[q.type] = +q.value; });
        p = [o.year, o.month, o.day];
      } catch (e) { return null; }
    }
    var dim = [31, leap(p[0]) ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
    if (!(p[0] >= 1900 && p[0] <= 2200 && p[1] >= 1 && p[1] <= 12 && p[2] >= 1 && p[2] <= dim[p[1] - 1])) return null;
    return p;
  }
  /* { week: 51, year: 2026 } (the year is the ISO year the week belongs to), or null when there is no real date */
  function isoWeek(x) {
    var p = ymd(x); if (!p) return null;
    var n = days(p[0], p[1], p[2]), dow = ((n + 3) % 7 + 7) % 7;   // Monday 0 ... Sunday 6 (1 Jan 1970 was a Thursday)
    var thu = n - dow + 3, y = p[0];                               // the Thursday of that week decides the year
    if (thu < days(y, 1, 1)) y--; else if (thu >= days(y + 1, 1, 1)) y++;
    return { week: Math.floor((thu - days(y, 1, 1)) / 7) + 1, year: y };
  }
  /* "Wk 51", or '' when there is no real date */
  function isoWeekLabel(x) { var w = isoWeek(x); return w ? 'Wk ' + w.week : ''; }
  root.isoWeek = isoWeek;
  root.isoWeekLabel = isoWeekLabel;
  if (typeof module !== 'undefined' && module.exports) module.exports = { isoWeek: isoWeek, isoWeekLabel: isoWeekLabel };
})(typeof window !== 'undefined' ? window : this);
