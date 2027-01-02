/* GRN Personal HQ: which parts George can see.
   Phase 1 went live 16 Dec 2026. Cut to the simple start 17 Dec (Jack): login, Today, Calendar, Brain dump. Money, journal and projects come back in the drops. To land the next drop, add its name to the list and push.
   18 Dec (George's feedback): 'diary' (Next day diary), 'reset' (19:00 | Reset & Reload), 'mindset', 'pots' (Savings) 'weather' (7 days, Open-Meteo until the Met Office key) and 'ical' (iPhone calendar feed, one way) on. 'caldav' is the two-way Apple link: on only after the real iCloud test. 'ventures' would bring back money on Projects: leave it off.
   18 Dec 5pm batch: only George's own 17 Dec asks (Jack). 'newsbox' = the short news box on Today he asked for; the full News page ('news') stays off with Delegated, Vault, Reviews and Trends.
   'caldav' (Apple Calendar both ways, safe start) is its own commit, so it can be pushed or held. It needs the Vault part of tools/golive_caldav_on.sql before George can link.
   'jobcards': any Projects item opens as a job card (photos, steps, materials, people, references) and Achievements shows finished jobs (George, 18 Dec).
   Anything not on the list is hidden completely: no menu link, no box, no link to it.
   'backup' shows the Backups card in Settings: add it only once the nightly backup is switched on.
   20 Dec (George's asks of 19 and 20 Dec, Monday batch): 'social' is now his own typed-in numbers with trend lines (no app links),
   'stats' (views, achievements, goals completed, health graphs), 'sober' (the counter at the top of Today, private option),
   'links' (Google Drive buttons for his Default diary and Focus sheet, links pasted in Settings).
   22 Dec (Drop 4, Jack's yes): 'delegate' (Delegated), 'vault' (private documents), 'trends', 'news' (the full News page), 'property'
   (saved listings, compare, affordability; the Alerts feed tab stays hidden until a 'propfeed' flag, which needs Jack's yes on a source).
   23 Dec: 'links' gains a third button, Cash flow forecast (his coach's ask). 'viewer' = view-only logins for his coach (Settings card and the
   private link sign-in). ON 23 Dec (Jack's yes): tools/golive_viewer.sql run and the new hq-auth deployed by Master Chat.
   26 Dec: 'focussheet' = George's Focus sheet as its own tab, laid out like his spreadsheet (90 day goals, weekly sheet, the evening-before part for his coach).
   It replaces the Focus sheet Drive link: that button shows only while 'focussheet' is off. The Cash flow forecast button stays.
   'focusview' lets his coach's view-only login see the Focus sheet (read only, with Goals): add it only after Jack runs tools/golive_focus_view.sql.
   31 Dec: 'business' = George's own monthly turnover, outgoings, profit and current debt for Noble Commercials, Noble Truck Rental and
   London Environmental (biz.js, records kind bizmonth, no database change). The old read-only link cards are gone.
   'palogin' = Danielle's own PA login (PA > Set up). Add it ONLY after tools/golive_pa.sql is run and hq-auth is redeployed from
   tools/hq-auth.pa.ts: before that the old hq-auth would make an empty view-only login instead.
   Next drops: 'ai' (AI key), Met Office key for 'weather', then 'focus', 'wealth', 'household', 'reviews', 'drive'. */
/* 1 Jan 2027 (George): 'diarycarry' = unticked items on the Next day diary's Today's list move to the next day by themselves at midnight
   (2 Jan: his "Move undone to tomorrow" switch, under the list and in Settings, turns it on or off). Take it out of this list to ship only the "Move unticked to tomorrow" button. */
window.GRN_ON = [
  'today', 'calendar', 'diary', 'reset', 'journal', 'mindset', 'dump', 'projects', 'pots', 'growth', 'health', 'weather', 'ical', 'newsbox', 'caldav', 'jobcards', 'social', 'stats', 'sober', 'links', 'delegate', 'vault', 'trends', 'news', 'property', 'focussheet', 'viewer', 'diarycarry', 'business', 'palogin', 'settings', 'backup'
];
