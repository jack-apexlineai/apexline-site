// Lead ping: a new enquiry or demo booking on apexlineai.com reaches Jack's Telegram within seconds, with a
// Companies House read and the pre-call qualify questions, so he can ring them inside 60 seconds.
//
//   POST /lead-ping            the site's enquiry form, or {kind:"booking", invitee_uri} from the Calendly embed
//   POST /lead-ping/lead       the /lead/ page behind the Telegram buttons: {id, t, action: "view" | "called"}
//   POST /lead-ping/sweep      every minute from pg_cron (x-sweep-secret): second ping after 5 min, new Calendly bookings
//
// Not a relay: it only ever sends to Jack's chat (TELEGRAM_CHAT_ID secret). Spam brakes: origin check, honeypot,
// 3-second minimum, length limits, 5 per IP per hour, 40 an hour in total (then one warning, no more pings).
import { chClient, type Fetch, type Lookup } from "./ch.ts";
import { buttons, leadPing, reminderPing, type Lead } from "./msg.ts";
import type { Store } from "./store.ts";

export interface Env {
  CH_KEY: string;
  TG_TOKEN: string;
  TG_CHAT: string;
  LINK_SECRET: string;
  SWEEP_SECRET: string;
  CALENDLY_TOKEN?: string;
  RESEND_KEY?: string;     // email copy of every lead to Jack (optional)
  MAIL_FROM?: string;      // e.g. ApexLine leads <leads@mail.apexlineai.com>
  MAIL_TO?: string;        // jack@apexlineai.com
  PAGE_BASE: string; // https://apexlineai.com
}

export interface Deps {
  env: Env;
  store: Store;
  fetch?: Fetch;
  now?: () => Date;
  defer?: (p: Promise<unknown>) => void; // EdgeRuntime.waitUntil in production
  log?: (...a: unknown[]) => void;
}

export const ORIGINS = ["https://apexlineai.com", "https://www.apexlineai.com", "http://127.0.0.1:8770", "http://localhost:8770"];
const allowed = (o: string | null) => !!o && (ORIGINS.includes(o) || /^https:\/\/[a-z0-9-]+\.apexline-site\.pages\.dev$/.test(o));
const PER_IP_PER_HOUR = 5, ALL_PER_HOUR = 40, REMIND_AFTER_MIN = 5, QUICK_MS = 4000;

const clean = (v: unknown, max: number) => String(v ?? "").replace(/\r/g, "").replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, "").trim().slice(0, max);
const line = (v: unknown, max: number) => clean(v, max).replace(/\s*\n\s*/g, " ");

export function ukPhone(raw: string): string {
  let p = String(raw || "").replace(/[^\d+]/g, "");
  if (p.startsWith("00")) p = "+" + p.slice(2);
  if (p.startsWith("0")) p = "+44" + p.slice(1);
  if (/^44\d{10}$/.test(p)) p = "+" + p;
  if (p.startsWith("+440")) p = "+44" + p.slice(4);
  return /^\+\d{10,15}$/.test(p) ? p : "";
}
export const okEmail = (e: string) => /^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(e);
export const okPostcode = (p: string) => !p || /^[A-Z]{1,2}\d[A-Z\d]?\s*(\d[A-Z]{2})?$/i.test(p.trim());

const UTM_KEYS = ["utm_source", "utm_medium", "utm_campaign", "utm_content", "utm_term", "fbclid", "gclid"];
function utmOf(v: unknown): Record<string, string> {
  const o: Record<string, string> = {};
  if (v && typeof v === "object") for (const k of UTM_KEYS) { const x = line((v as any)[k], 200); if (x) o[k] = x; }
  return o;
}

async function hmac(secret: string, msg: string): Promise<string> {
  const k = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const sig = new Uint8Array(await crypto.subtle.sign("HMAC", k, new TextEncoder().encode(msg)));
  return btoa(String.fromCharCode(...sig)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "").slice(0, 22);
}
export const linkToken = (secret: string, id: string) => hmac(secret, "lead:" + id);
function sameStr(a: string, b: string) { if (a.length !== b.length) return false; let d = 0; for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i); return d === 0; }

// The qualifying answers from the booking form. Fixed keys only, each a short line.
export const ANSWER_KEYS: [string, string][] = [["role", "Role"], ["lorries", "Lorries"], ["runs", "Runs"], ["system", "On now"], ["best_time", "Best time to call"]];
export function answersOf(v: unknown): Record<string, string> {
  const o: Record<string, string> = {};
  if (v && typeof v === "object") for (const [k] of ANSWER_KEYS) { const x = line((v as any)[k], 160); if (x) o[k] = x; }
  return o;
}

const INVITEE_RE = /^https:\/\/api\.calendly\.com\/scheduled_events\/[A-Za-z0-9-]{8,64}\/invitees\/[A-Za-z0-9-]{8,64}$/;
const TEST_RE = /\btest\b/i;

export function makeHandler(d: Deps) {
  const f = d.fetch || fetch;
  const now = d.now || (() => new Date());
  const log = d.log || (() => {});
  const defer = d.defer || ((p: Promise<unknown>) => { p.catch((e) => log("deferred", String(e))); });
  const ch = chClient(d.env.CH_KEY, f);
  let calUser = "";

  // Sends to Jack's chat only (or edits a message there). Returns the message id, or 0 if it failed.
  async function tg(text: string, markup?: unknown, editId = 0): Promise<number> {
    const send = async (body: Record<string, unknown>) => {
      const r = await f(`https://api.telegram.org/bot${d.env.TG_TOKEN}/${editId ? "editMessageText" : "sendMessage"}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      return { ok: r.ok, j: await r.json().catch(() => ({})) as any };
    };
    const base: Record<string, unknown> = { chat_id: d.env.TG_CHAT, text: text.slice(0, 4000), disable_web_page_preview: true };
    if (editId) base.message_id = editId;
    if (markup) base.reply_markup = markup;
    let r = await send({ ...base, parse_mode: "HTML" });
    if (!r.ok && /parse|entit/i.test(String(r.j?.description))) r = await send({ ...base, text: text.replace(/<[^>]+>/g, "").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&amp;/g, "&").slice(0, 4000) });
    if (!r.ok) log("telegram failed", r.j?.description);
    return r.ok ? Number(r.j?.result?.message_id || editId || 1) : 0;
  }

  async function calendly(url: string): Promise<any> {
    const r = await f(url, { headers: { Authorization: `Bearer ${d.env.CALENDLY_TOKEN}` } });
    if (!r.ok) throw new Error(`calendly ${r.status}`);
    return r.json();
  }

  async function leadFromInvitee(uri: string) {
    const inv = (await calendly(uri)).resource;
    const ev = inv.event ? (await calendly(inv.event)).resource : null;
    const qa: { question: string; answer: string }[] = inv.questions_and_answers || [];
    const ans = (re: RegExp) => line(qa.find((q) => re.test(q.question || ""))?.answer, 200);
    return {
      name: line(inv.name, 120), email: line(inv.email, 200),
      phone: ukPhone(inv.text_reminder_number || ans(/phone|mobile|number/i)),
      company: ans(/company|business/i), postcode: ans(/post ?code/i).toUpperCase(),
      message: clean(qa.filter((q) => !/phone|mobile|number|company|business|post ?code/i.test(q.question || "")).map((q) => `${q.question}: ${q.answer}`).join("\n"), 1500),
      booking_at: ev?.start_time || null, utm: utmOf(inv.tracking || {}), status: inv.status,
    };
  }

  // Runs after the response when defer is waitUntil. Speed first: if Companies House answers inside a few seconds the
  // ping goes out whole; if not, the ping goes out now with "checking" and the same message is updated when it answers.
  async function process(row: Record<string, any>) {
    const t = await linkToken(d.env.LINK_SECRET, row.id);
    const kb = buttons(d.env.PAGE_BASE, row.id, t, row.name);
    const timeout = (ms: number) => new Promise<"slow">((res) => setTimeout(() => res("slow"), ms));
    const look = ch.lookup(row.company, row.postcode, row.email).then((v) => ({ v, e: "" }), (e) => ({ v: null as Lookup | null, e: String((e as Error).message || e) }));
    let res = await Promise.race([look, timeout(QUICK_MS)]);
    let msgId = 0;
    if (res === "slow") {
      msgId = await tg(leadPing(row as Lead, null, "", true), kb);
      if (msgId) await d.store.update(row.id, { pinged_at: now().toISOString() });
      res = await Promise.race([look, timeout(45000)]);
      if (res === "slow") res = { v: null, e: "Companies House took over 45 seconds" };
    }
    const { v, e } = res as { v: Lookup | null; e: string };
    const ok = await tg(leadPing(row as Lead, v, e), kb, msgId);
    await d.store.update(row.id, { ch: v, ...(msgId ? {} : { pinged_at: ok ? now().toISOString() : null }) });
    await mail(row as Lead, v, e);
  }

  // Email copy to Jack (Resend). Only ever to MAIL_TO, so it can't be used as a relay.
  async function mail(row: Lead, v: Lookup | null, e: string) {
    if (!d.env.RESEND_KEY || !d.env.MAIL_TO) return;
    const html = leadPing(row, v, e).replace(/\n/g, "<br>");
    const r = await f("https://api.resend.com/emails", {
      method: "POST", headers: { Authorization: `Bearer ${d.env.RESEND_KEY}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        from: d.env.MAIL_FROM || "ApexLine leads <leads@mail.apexlineai.com>", to: [d.env.MAIL_TO], ...(okEmail(row.email) ? { reply_to: row.email } : {}),
        subject: `${row.is_test ? "TEST " : ""}${row.kind === "booking" ? "Demo booked" : "New lead"}: ${row.name}${row.company ? ", " + row.company : ""}${row.phone ? " " + row.phone : ""}`.slice(0, 200),
        html: `<div style="font-family:Arial,sans-serif;font-size:14px;line-height:1.5">${html}</div>`,
      }),
    });
    if (!r.ok) log("email failed", r.status);
  }

  async function admit(ip: string): Promise<"ok" | "ip" | "flood"> {
    const hour = new Date(now().getTime() - 3600_000).toISOString();
    const ipHash = await hmac(d.env.LINK_SECRET, "ip:" + ip);
    if (await d.store.countSince(hour, ipHash) >= PER_IP_PER_HOUR) return "ip";
    const all = await d.store.countSince(hour);
    if (all >= ALL_PER_HOUR) {
      if (all === ALL_PER_HOUR) await tg(`<b>Lead ping paused</b>\n${ALL_PER_HOUR} leads in the last hour, which looks like spam. New ones are still saved in the leads table but won't ping until it calms down.`);
      return "flood";
    }
    return "ok";
  }

  return async function handle(req: Request): Promise<Response> {
    const origin = req.headers.get("origin");
    const h: Record<string, string> = {
      "Access-Control-Allow-Origin": allowed(origin) ? origin! : ORIGINS[0],
      "Access-Control-Allow-Methods": "POST, OPTIONS", "Access-Control-Allow-Headers": "Content-Type", "Vary": "Origin",
    };
    const json = (o: unknown, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { ...h, "Content-Type": "application/json", "Cache-Control": "no-store" } });
    if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: h });
    if (req.method !== "POST") return json({ ok: false, error: "post only" }, 405);
    const path = new URL(req.url).pathname.replace(/\/+$/, "");
    const ip = req.headers.get("x-forwarded-for")?.split(",")[0].trim() || req.headers.get("cf-connecting-ip") || "?";

    // ---- every minute from pg_cron ----
    if (path.endsWith("/sweep")) {
      const s = req.headers.get("x-sweep-secret") || "";
      if (!d.env.SWEEP_SECRET || !sameStr(s, d.env.SWEEP_SECRET)) return json({ ok: false }, 401);
      const t = now();
      let reminded = 0, booked = 0;
      if (d.env.CALENDLY_TOKEN) {
        try {
          if (!calUser) calUser = (await calendly("https://api.calendly.com/users/me")).resource.uri;
          const evs = (await calendly(`https://api.calendly.com/scheduled_events?user=${encodeURIComponent(calUser)}&status=active&min_start_time=${encodeURIComponent(t.toISOString())}&count=50&sort=start_time:asc`)).collection || [];
          for (const ev of evs.filter((e: any) => t.getTime() - new Date(e.created_at).getTime() < 3600_000)) {
            const invs = (await calendly(`${ev.uri}/invitees?status=active&count=10`)).collection || [];
            for (const inv of invs) if (await bookingFromUri(inv.uri, "", {}, "calendly")) booked++;
          }
        } catch (e) { log("calendly poll", String(e)); }
      }
      const due = await d.store.dueReminders(new Date(t.getTime() - REMIND_AFTER_MIN * 60_000).toISOString(), new Date(t.getTime() - 6 * 3600_000).toISOString());
      for (const row of due) {
        if (!(await d.store.claimReminder(row.id, t.toISOString()))) continue;
        const mins = Math.round((t.getTime() - new Date(row.created_at).getTime()) / 60_000);
        const tok = await linkToken(d.env.LINK_SECRET, row.id);
        await tg(reminderPing(row as Lead, mins), buttons(d.env.PAGE_BASE, row.id, tok, row.name));
        reminded++;
      }
      return json({ ok: true, reminded, booked });
    }

    if (origin && !allowed(origin)) return json({ ok: false, error: "not allowed" }, 403);
    let b: Record<string, unknown> = {};
    try { const txt = await req.text(); if (txt.length > 20000) return json({ ok: false, error: "too big" }, 413); b = JSON.parse(txt); } catch { return json({ ok: false, error: "bad request" }, 400); }

    // ---- the /lead/ page behind the Telegram buttons ----
    if (path.endsWith("/lead")) {
      const id = line(b.id, 40), t = line(b.t, 40);
      if (!/^[0-9a-f-]{36}$/i.test(id) || !sameStr(t, await linkToken(d.env.LINK_SECRET, id))) return json({ ok: false, error: "link not valid" }, 403);
      const row = await d.store.get(id);
      if (!row) return json({ ok: false, error: "not found" }, 404);
      if (b.action === "called" && !row.called_at) { row.called_at = now().toISOString(); await d.store.update(id, { called_at: row.called_at }); }
      return json({ ok: true, lead: { name: row.name, company: row.company, phone: row.phone, email: row.email, page: row.page, is_test: row.is_test, created_at: row.created_at, booking_at: row.booking_at, called_at: row.called_at } });
    }

    // ---- new lead from the site ----
    // Bots: hidden field filled in, or the form sent within 3 seconds of loading. Pretend it worked.
    if (b.kind !== "booking" && (clean(b.website, 200) || Number(b.elapsed || 0) < 3000)) return json({ ok: true });
    const gate = await admit(ip);
    if (gate === "ip") return json({ ok: false, error: "too many, please call or email" }, 429);
    const ipHash = await hmac(d.env.LINK_SECRET, "ip:" + ip);
    const page = line(b.page, 200), utm = utmOf(b.utm);

    if (b.kind === "booking") {
      const uri = line(b.invitee_uri, 300);
      if (!INVITEE_RE.test(uri)) return json({ ok: false, error: "bad booking" }, 400);
      const made = await bookingFromUri(uri, page, utm, ipHash, gate === "flood");
      return json({ ok: true, new: made });
    }

    const lead = {
      name: line(b.name, 120), email: line(b.email, 200), phone: ukPhone(line(b.phone, 40)), company: line(b.company, 160),
      postcode: line(b.postcode, 10).toUpperCase(), message: clean(b.headache || b.what, 5000), timeline: line(b.timeline, 80), budget: line(b.budget, 120),
      answers: answersOf(b.answers),
    };
    if (!lead.name || !okEmail(lead.email) || !lead.phone || !okPostcode(lead.postcode)) return json({ ok: false, error: "missing fields" }, 400);
    const row = await d.store.insert({
      kind: "enquiry", is_test: TEST_RE.test(lead.name) || TEST_RE.test(lead.company), ...lead, page, utm, ip_hash: ipHash,
    });
    if (gate === "ok") defer(process(row));
    return json({ ok: true });
  };

  // A Calendly booking, from the embed (browser sends the invitee link, we fetch the details from Calendly with our
  // token, so nothing the browser says about the person is trusted) or from the sweep's poll. Returns true if new.
  async function bookingFromUri(uri: string, page: string, utm: Record<string, string>, ipHash: string, quiet = false): Promise<boolean> {
    if (await d.store.byInvitee(uri)) return false;
    let info: any = { name: "", email: "", phone: "", company: "", postcode: "", message: "", booking_at: null, utm: {} };
    if (d.env.CALENDLY_TOKEN) {
      try { info = await leadFromInvitee(uri); } catch (e) { log("calendly invitee", String(e)); return false; }
      if (info.status && info.status !== "active") return false;
    } else {
      info.name = "Calendly booking"; info.message = "No CALENDLY_TOKEN set, so no details. Open Calendly to see who booked.";
    }
    let row: Record<string, any>;
    try {
      row = await d.store.insert({
        kind: "booking", is_test: TEST_RE.test(info.name) || TEST_RE.test(info.company), name: info.name, email: info.email, phone: info.phone,
        company: info.company, postcode: info.postcode, message: info.message, timeline: "", budget: "", booking_at: info.booking_at,
        page, utm: Object.keys(info.utm).length ? info.utm : utm, ip_hash: ipHash, calendly_invitee: uri,
      });
    } catch (e) { if (/409|duplicate|23505/.test(String(e))) return false; throw e; }
    if (!quiet) defer(process(row));
    return true;
  }
}
