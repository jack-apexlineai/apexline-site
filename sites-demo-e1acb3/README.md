# Three sites demo (Martin Williams edition)

A copy of the workshop demo (workshop-demo at 5de58ca), branded for one prospect: Martin Williams (Hull) Ltd, a
trailer and HGV accident repair business with three sites. Made 6 Dec 2026 for a recorded demo video. Unlisted:
nothing on the site links to it and every page is noindex. Everything on it is made up apart from the business name,
the short name, the colour and the logo, which come from their public website (martinwilliamshull.co.uk). Jack
approved using their real logo (6 Dec): `brand/1500MWAI-Hull.png` as saved from their site, cropped to `mw-logo.png`
(the wide one: sign in, start-up, headings) and `mw-mark.png` (the MW square: phone headers, tab icon, sidebar). On the
dark start-up it shows in one light colour.

What is different from workshop-demo:

- **Sites:** Hull, Dumfries and Newcastle, 8 technicians at each (made-up names). Today's jobs in their words:
  Accident repair, Trailer repair, Body and paint, plus PMI and MOT prep. Made-up customers and regs, no London places.
  `sitesdata.js` (loaded after data.js on every page) adds all of this to the sample.
- **All sites** (first in the menu and on the wheel): a panel per site with tiles (clocked on, jobs in today,
  running over, waiting on parts, hours clocked of planned) and a row per technician with the green, amber or red
  box from the Workshop board. Every tile is counted from the rows shown; the top row is the three panels added up.
  Click a panel to drop into that site. `sites.js`.
- **Site switch** (All sites, Hull, Dumfries, Newcastle) on the Workshop board, Live view and Day planner: those
  three screens show only that site, with the site name in the heading. Full view works as before. Suggest a plan
  only gives a job to a technician at the job's own site.
- **Pinned clock:** open any page with `?at=10:40` and the demo reads 10:40 UK today and ticks on from there, for
  this browser tab (reloads keep it). A new pin rebuilds the sample to fit. `?at=off` goes back to the real clock.
  Record at `?at=10:40`: that is when the mix reads right (mostly green, two amber, two red, one on lunch, one
  waiting on parts, one on site with no job, one on holiday on a weekday).
- **Branding:** Martin Williams (Hull), their logo, #2E4B9A. Owner login **n.williams** (Nick), PIN 1234: "Good morning, Nick."
- **Wording:** "technician", never "fitter", on every screen (`words.js`, which only changes the words shown).
- **Own storage:** keys start `wsSites:`, videos in `sites-demo-videos`, so it never mixes with workshop-demo.
- **Technician app beside the office** (for the video): the **Technician app** button in the bar docks a phone at
  the right of the office on a screen 1000 wide or more (the office narrows, both work at once, the office picks up
  what the phone does within a few seconds); press it again to close. Under 1000 wide it opens over the office as
  before. `?phone=1` opens it docked. Record link: `/sites-demo-e1acb3/?at=10:40&phone=1`.
- **The technician in the video:** Josh Kemp, HGV technician at Hull, PIN **5408**. The docked phone opens straight
  on "Morning, Josh". At 10:40 he finished an MOT prep at about 10:28 and is between jobs; next is a Repair on
  YB22 UXN (DAF XF, Wolds Haulage) in for offside marker lamps out and an air leak at the offside rear brake chamber
  (side marker lamps are on the shelf, brake chambers are out of stock), then a PMI on YX22 KAW. Show: Start repair,
  Add a part (side marker lamp), Problem > Waiting on parts (brake chamber), My jobs, Start the PMI.
- **Pinned clock in a second window:** the pin is also kept in this browser for 12 hours, so a separate phone sized
  window (`fitter.html?me=f8`) carries on from the same clock without rebuilding the sample. `?at=off` clears it.
- **Parts used** shows on the technician's job screen in this demo (it is hidden in workshop-demo).
- **Not in it:** an iPad per site, per-site wall screens, a per-site Control room, per-site money screens.

The rest of this file is the workshop demo's own notes; read `a.morgan` (Alex) as `n.williams` (Nick), "fitter" as
"technician", and `/workshop-demo/` as `/sites-demo-e1acb3/`.

# Workshop demo

A clickable demo of an HGV and commercial vehicle workshop system, for prospects to try on their phone and
laptop. Unbranded: the workshop is a made-up one, Northgate Commercial Repairs Ltd.

It is a demo, not the real system. There is no backend, no live Xero connection and no real customer data:
everything runs in the browser on made-up sample data. The one real call is Book in > Look up: a reg that is not in
the sample fleet is checked at the real DVLA (through ApexLine's rate limited demo-dvla lookup, 20 a day per visitor).

## Where it is

| App | Who uses it | Link |
|---|---|---|
| Office | Workshop manager and admin | <https://apexlineai.com/workshop-demo/> |
| Fitter | Fitters, on a phone | <https://apexlineai.com/workshop-demo/fitter> |
| Driver | Drivers, first use check | <https://apexlineai.com/workshop-demo/driver> |
| Customer portal | The operators you bill | <https://apexlineai.com/workshop-demo/portal> |

Cloudflare drops the `.html`, so `/workshop-demo/fitter.html` redirects to `/workshop-demo/fitter`.

The office opens on a sign in: **a.morgan** (Alex, the owner) or **office** (a shared office and accounts login), PIN **1234**.

Every page is `noindex` and nothing on the site links to them.

## Start-up briefing

Signing in to the office plays a short start-up: the logo resolves on a dark screen, "Good morning,
Alex." by UK time, then the day builds line by line from the live data (jobs on today and fitters
clocked on, vehicles off the road, overdue compliance, customers waiting to authorise, money ready to
invoice, today's driver defects). About 7 seconds. Any click or key skips it; reduced motion skips it.
In Wheel menu style it ends with the wheel nuts flying into the menu.

The start-up is silent. **Settings > Appearance** has **Play start-up**. **Sign out** is in the top bar.

The menu style is **Wheel** by default, so every sign in ends with the wheel nuts flying out into the
menu. **Sidebar** is still there in **Settings > Appearance > Menu style**. Reset demo goes back to Wheel.

## The sample workshop

The workshop is **Northgate Commercial Repairs Ltd**, made up for the demo, with a text logo (NCR) and the red
accent `#C03028`. Name, address, phone (01632 960 range, reserved for drama), email and web (example.co.uk), VAT,
company number, O licence and bank are all placeholders. To brand it for a prospect, change the **Display name**
and logo in **Settings > The workshop**, and these:

- address, phone, email
- VAT number, company number, O licence number
- bank details printed on the invoice

Changing them updates the sidebar, both phone apps, the portal and the invoices.

## Vehicle calendar and customer self booking

**Vehicle calendar** (its own menu item, and a spoke on the wheel) puts every PMI, MOT, brake test,
tacho and LOLER date on a month, week or list view. Overdue chips are red, the next 7 days amber,
later ones plain, and a click opens the vehicle. The prompts at the top say what is overdue, due this
week and due next month, and each customer's next 30 days. **Email customers with work due** drafts one
email per customer for the period you pick, with a link to their portal. In the demo Send only shows a
toast and logs it in Alerts; nothing is sent.

On the **customer portal**, **Book vehicles in** lets an operator tick vehicles, see what is due, pick a
day (full and closed days are greyed out from the fitters' free hours) and a drop off time. The booking
lands in the office straight away: a toast, Home Needs you, the Vehicle calendar, Book in, and the Day
planner's waiting list for that day.

## Customer portal: each customer's own account

Each operator signs in with their own username (the first word of the company name: thameside,
hanworth, crane, boroughs, m4, vale) and PIN, or taps their name on the demo list. They only ever
see their own vehicles, jobs, bookings and invoices. The account opens on **My fleet**: every lorry
with its next PMI, MOT, brake test, tacho and LOLER dates (overdue red, due in 14 days amber), what
is in the workshop now with its status, and two big actions: **Book vehicles in** and **Report a
repair**.

**Report a repair**: pick the lorry (search by reg, or type a reg that is not on the list and the
office checks it), tap what is wrong (brakes, lights, tyres, air leak and so on) and describe it,
add photos, say whether it can be driven in (the first day with room is picked) or needs collecting,
and how urgent. Before sending it shows an **estimate**: a range from the standard repair time at the
customer's labour rate plus typical parts, "Final price after inspection, nothing done over the
estimate without your OK". It is never a quote. The office gets a toast, a job card with the concern
and the estimate on it, the job on the planner's waiting list (off the road ones in red, and the
lorry marked off the road), and a line in Alerts.

## Customers, and the portal from the office

**Customers** (Money and people) lists every operator with plain figures from the live data:
vehicles, invoiced this year, paid, owed (in words, like "£480 over 30 days", no colours), work done
but not invoiced, pending estimates, next PMI or MOT due, and last visit, with a totals row that
matches Money. Click a customer for their vehicles, jobs, invoices, estimates and bookings, and
**View as customer**.

**Customer portal** in the Demo group of the top bar opens a browser window over the office. It
starts on a mock-up of the workshop's own website (labelled as a mock-up) with a **Customer login /
Book your lorry in** button. That moves the address bar to the portal and shows the sign in with
Thameside Skips picked and the PIN filled in for the demo, then My fleet. **Skip to portal** goes
straight in, and **Switch customer** changes who you are signed in as. The booking
calendar greys out days the fitters have no room on (one is seeded full and says Full). Close the
window and the booking is on the Day planner, the Vehicle calendar and Home.

## Assistant (preview)

**Ask** in the top bar, or the **/** key, opens a chat panel tagged "Assistant preview". It answers
from the live demo data, worked out in the browser with plain intent matching: no AI service and no
keys in the demo. It handles how the fitters are getting on (who is over time, who is waiting), who
we can invoice (by customer), parts we are waiting for, spare time today, what is due (this week,
next month, by customer), who is fastest at PMIs, services and repairs, and anything urgent today.
Actions always show what they will do and wait for a yes: email everyone with a PMI due next month,
chase the supplier for parts, remind me to follow up (shows on Home). Five templates (PMI due, MOT
due, parts chase, invoice reminder, booking confirmation); if none fits it offers "Save this as a new
template". Anything it does not understand gets a list of what it can do. On a phone it is full screen.

## What to try

**Office, on a laptop**

1. **Day planner.** Each fitter is a column with their 8 hours. Drag a job from "waiting to be
   planned" onto a fitter, or press **Fill the day** and it loads everyone by skill and spare time.
   The arrows reorder the day, and the bar turns amber then red as the day fills up.
2. **Live view.** The same columns, running. Green is inside the standard time, amber is close,
   red is over. The timer on a clocked on fitter counts up in real time.
3. **Workshop board.** Drag a vehicle into a bay.
4. **Authorisations.** Extra work the fitters have found, waiting on the customer.
5. **Driver checks.** This morning's walkarounds. A defect becomes a job card in one press.
6. **Money.** One section for everything in and out. The **View** dropdown at the top switches between
   **Overview** (money in and out this month, owed to us, owed by us, fitter pay), **Invoices out**
   (labour from the clock ons, parts plus the customer's own markup, VAT; connect Xero in Settings and
   new invoices post themselves), **Bills in** (supplier bills for parts, tyres, oil, test fees and
   subcontract work, mark them paid) and **Fitter and staff pay**. It remembers the last view.
7. **Parts and stock.** Bin locations, minimum levels, purchase orders, booking stock back in.
8. **Compliance planner** and **Earned Recognition** for the DVSA side.
9. **Timesheets.** Hours off the job clock ons, week by week, with labour recovery.
10. **Reports.** Revenue by customer, margin, labour recovery and what each fitter contributed.
11. **Money, Fitter and staff pay.** Each fitter's day rate or hourly rate, hours off the clock for this week, last week,
    this month, last month or any dates. **Send to the accountant** asks "Any overtime or extras?" for
    each fitter (No, No, Yes, put in the amount), then who to send it to (up to three addresses,
    remembered), then sends the spreadsheet. **Download spreadsheet** gives the same CSV.

**Fitter, on a phone**

1. Tap a name, use the 4 digit PIN on the screen (Dave is 1111).
2. **My day** shows the jobs in order with the time each one is allowed.
3. Clock on. The office sees it within a few seconds.
4. **Found something else wrong** sends the customer a photo and a price, and the job waits.
5. The PMI sheet: every item Serviceable, Defect or N/A, brake figures, wheel re torque,
   two signatures. Once it is locked nobody can change it.
6. The microphone button speaks a note instead of typing it.

**Driver, on a phone**

Tap a name and PIN, walk round the vehicle, mark each item OK or Problem. A dangerous defect
puts the vehicle off the road and lands on the workshop board straight away.

**Customer portal**

Sign in as one of the operators and approve or decline the extra work, with the photo and the
price in front of you. Also their vehicles, compliance dates, inspection records and invoices.

## The flow worth showing a prospect

Fitter finds a problem → sends it with a photo → customer approves on their phone →
the fitter is told to carry on → the time lands on the invoice → the invoice posts into Xero.
None of that exists in Truckfile or AssetMinder.

## PINs

| Who | PIN |
|---|---|
| Alex Morgan, a.morgan, owner | 1234 |
| Office Admin, office, shared office login | 1234 |
| Dave Mitchell, foreman | 1111 |
| Marek Nowak | 2222 |
| Lee Barnard | 3333 |
| Sam Okafor | 4444 |
| Drivers | shown on the driver login |
| Customer portal | shown on the portal login |

## How to reset it

Every page has a **Reset demo** button in the bar at the top. It puts the sample data back and
throws away anything you changed. Settings has the same button.

The demo reseeds itself if you come back on a different day, so the board is always dated today.

## How it is built

Plain HTML, CSS and JavaScript. No build step, no framework, no backend.

Every time and date on screen is UK time (Europe/London), whatever the laptop's own time zone. `data.js` moves the demo's clock to UK time before anything else runs, so a demo given from abroad shows the customer the same times they see.

| File | What it does |
|---|---|
| `index.html` | Office app shell |
| `fitter.html` | Fitter app shell |
| `driver.html` | Driver walkaround app |
| `portal.html` | Customer portal |
| `app.css` | Shared styles, dark by default with a light toggle |
| `data.js` | Sample workshop, vehicles, jobs, stock and invoices, dated off today |
| `store.js` | Browser storage, planner maths, payroll, compliance, invoice maths, Xero |
| `ui.js` | Office shell: navigation, screen registry, modals, pointer drag and drop |
| `startup.js` | Office sign in, the start-up briefing and Speak briefing |
| `brand/` | The workshop's logo files |
| `office.js` | Home, day planner, live view, board, book in, vehicles |
| `office2.js` | Job card, inspection sheet, authorisations, driver checks, quotes, campaigns |
| `office3.js` | Invoices and Xero, stock, compliance, Earned Recognition, timesheets, reports, settings |
| `money.js` | Money section: the View dropdown, overview, supplier bills, and the invoices and fitter pay views |
| `fitterpay.js` | Fitter pay: pay rates, hours per period, overtime and extras, recipients, the CSV, the Sent list |
| `fitter.js` | Fitter app, PMI sheet, signatures, extra work |
| `driver.js` | Driver walkaround |
| `portal.js` | Customer portal |

State lives in `localStorage` under keys starting `wsDemo:`. All four apps share it, which is how
the office picks up a fitter's clock on, and the fitter hears back about an approval, within a few
seconds. Nothing leaves the browser.

Dragging uses pointer events rather than HTML5 drag and drop, so a mouse drags and a finger taps.

`_screens/` holds test screenshots and is not committed.

## Fitter pay: what is real and what is simulated

- **Sending to the accountant is simulated in this demo.** Nothing leaves the browser. The screen shows
  "Sent to ... with fitter-pay-<period>.csv attached" and logs it in the Sent list. In the real system
  it goes through the email service, from the workshop's own address, with the spreadsheet attached.
- The CSV download is real: one row per fitter (paid by, rate, days, hours, basic pay, overtime hours,
  rate and pay, extras and what for, total) plus a totals row.
- Hours come from the clock. The sample data has a gate clock in and out for each fitter for the
  last ten weeks (`dayClocks` in `data.js`), less half an hour for lunch. Job clock ons count instead
  on a day they add up to more. Hourly fitters are paid up to the overtime threshold (8 hours) a day;
  day rate fitters get a day per day worked, half a day under 6 hours. Time past 8 hours a day is only
  paid once it is added as overtime.
- Pay rates are set on the Fitter pay screen (**Pay rates**) or in **Settings > Fitters > Edit**.
- The addresses are remembered in this browser under `wsDemo:payTo`. Overtime, extras and the Sent
  list live in the demo data, so **Reset demo** clears them.
