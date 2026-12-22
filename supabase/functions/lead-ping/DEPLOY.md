# Lead ping: deploy steps (Jack approves first)

What it does: a new enquiry (form) or demo booking (Calendly) on apexlineai.com pings Jack's Telegram within seconds:
name, company, tap-to-call number, email, page, ad source, Companies House read, pre-call qualify questions, and
"Call" / "Mark called" buttons (open apexlineai.com/lead/). Not marked called in 5 minutes: a second ping.

Built on branch `lead-ping` (20 Dec), brought into `home-skips` (22 Dec) with the new qualifying form and an email copy to Jack. Nothing is live until these steps are done.

Every enquiry: Telegram ping (Jarvis bot) + email to jack@apexlineai.com (Resend, from leads@mail.apexlineai.com) within seconds, plus the existing `enquiry` email to apexlineai@gmail.com. Tested end to end on 22 Dec with one TEST enquiry (local server, real Telegram, Companies House and Resend).

## 1. Secrets (Supabase > project iyxsehwyvriujaixnwow > Edge Functions > Secrets)
Run from `apexline-site/` (the CLI reads values from your shell, nothing is printed):

```bash
K="$HOME/Desktop/Operating System/apexlineai.com/.keys.env"; g(){ grep "^$1=" "$K" | cut -d= -f2- | tr -d "\"'"; }
supabase secrets set --project-ref iyxsehwyvriujaixnwow \
  COMPANIES_HOUSE_API_KEY="$(g COMPANIES_HOUSE_API_KEY)" \
  TELEGRAM_BOT_TOKEN="$(g TELEGRAM_BOT_TOKEN)" \
  TELEGRAM_CHAT_ID="$(python3 -c "import json;print(json.load(open('$HOME/Desktop/Operating System/apexlineai.com/Telegram/state.json'))['chat_id'])")" \
  LEAD_LINK_SECRET="$(openssl rand -hex 32)" \
  LEAD_SWEEP_SECRET="$(openssl rand -hex 32 | tee /tmp/lead_sweep_secret)" \
  LEAD_EMAIL_TO=jack@apexlineai.com
```
Optional, for Calendly bookings with full details: Calendly > Integrations > API and webhooks > Personal access token, then
`supabase secrets set --project-ref iyxsehwyvriujaixnwow CALENDLY_TOKEN=...`. Without it a booking still pings, but says
"open Calendly to see who booked".

## 2. Database (SQL editor, or apply_migration)
1. `select vault.create_secret('<contents of /tmp/lead_sweep_secret>', 'lead_sweep_secret');` then `rm /tmp/lead_sweep_secret`
2. Run `supabase/migrations/20261220_leads_lead_ping.sql`: creates `leads` (RLS on, no policies), turns on pg_net and
   pg_cron, and schedules the sweep every minute.

## 3. Function
```bash
supabase functions deploy lead-ping --project-ref iyxsehwyvriujaixnwow --no-verify-jwt
```

## 4. Calendly event (jack-waste-hub/30min)
Add invitee questions (same as the site form; the ping reads phone, company and postcode by these words and shows the rest):
"Company name" (required), "Your role", "How many lorries?", "What do you run? (skip, grab, transfer station, broker)",
"What do you use now? (paper, whiteboard, or the software's name)", "Biggest headache right now?",
"Mobile number" (required), "Best time to call".

## 5. Site
Merge `lead-ping` into the branch going live (it touches the enquiry form rows on /, /hgv, /skips, /broker, /custom, and
adds /lead-ping.js, /lead/, enquire.js v4), push. Also add the phone and postcode row to `lander-build-scripts/enq.html`
so the next `make_landers.py` run keeps it.

## 6. Check it live
Send one TEST enquiry from your phone on apexlineai.com/hgv/?utm_source=facebook&utm_campaign=TEST with "TEST" in the
name. Ping lands, tap "Mark called". Send a second, leave it: the reminder lands after 5 to 6 minutes.

## Tests
```bash
COMPANIES_HOUSE_API_KEY=... node --test supabase/functions/lead-ping/test/*.test.ts   # Node 22.6+
```
`test/local-server.ts` runs the whole thing locally on :8787 with real Companies House and Telegram.
