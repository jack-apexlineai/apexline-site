// Handler checks with a fake Telegram and Companies House (no network). Run: node --test test/handler.test.ts
import { test } from "node:test";
import assert from "node:assert/strict";
import { makeHandler, linkToken } from "../handler.ts";
import { memoryStore } from "../store.ts";

function rig(extra: Record<string, unknown> = {}) {
  const sent: any[] = [];
  let clock = new Date("2026-12-21T10:00:00Z");
  const fakeFetch = async (url: string, init?: RequestInit) => {
    if (url.includes("api.telegram.org")) {
      const body = JSON.parse(String(init?.body));
      sent.push({ method: url.split("/").pop(), ...body });
      return new Response(JSON.stringify({ ok: true, result: { message_id: sent.length } }), { status: 200 });
    }
    if (url.includes("/search/companies")) return new Response(JSON.stringify({ items: [] }), { status: 200 });
    if (url.includes("api.calendly.com")) {
      if (url.endsWith("/invitees/AAAAAAAAAAAA")) return new Response(JSON.stringify({ resource: { name: "TEST Booker", email: "apexlineai@gmail.com", status: "active", event: "https://api.calendly.com/scheduled_events/EEEEEEEEEEEE", text_reminder_number: "+44 7949 088642", questions_and_answers: [{ question: "Company name", answer: "ApexLine TEST" }], tracking: { utm_source: "facebook", utm_campaign: "jan-hgv" } } }), { status: 200 });
      if (url.endsWith("/scheduled_events/EEEEEEEEEEEE")) return new Response(JSON.stringify({ resource: { start_time: "2026-12-22T11:00:00Z" } }), { status: 200 });
    }
    return new Response("{}", { status: 404 });
  };
  const store = memoryStore(() => clock);
  const deferred: Promise<unknown>[] = [];
  const env = { CH_KEY: "x", TG_TOKEN: "tok", TG_CHAT: "123", LINK_SECRET: "s".repeat(32), SWEEP_SECRET: "w".repeat(32), PAGE_BASE: "https://apexlineai.com", ...extra };
  const handle = makeHandler({ env, store, fetch: fakeFetch as any, now: () => clock, defer: (p) => deferred.push(p) });
  const post = (path: string, body: unknown, headers: Record<string, string> = {}) =>
    handle(new Request("https://x.supabase.co/functions/v1/lead-ping" + path, { method: "POST", headers: { "Content-Type": "application/json", origin: "https://apexlineai.com", "x-forwarded-for": "1.2.3.4", ...headers }, body: JSON.stringify(body) }));
  return { sent, store, post, env, flush: () => Promise.all(deferred.splice(0)), tick: (ms: number) => { clock = new Date(clock.getTime() + ms); } };
}

const good = { name: "TEST Jack", email: "apexlineai@gmail.com", phone: "07949 088642", company: "", postcode: "SL3 9PE", what: "test", page: "/hgv/", elapsed: 9000, utm: { utm_source: "facebook", utm_campaign: "jan-hgv", evil: "x" } };

test("a good enquiry pings Jack's chat only, with escaped text, phone, page, source and buttons", async () => {
  const r = rig();
  const res = await r.post("", { ...good, name: "TEST <b>Jack</b>", what: "<script>x</script>" });
  assert.equal(res.status, 200);
  await r.flush();
  assert.equal(r.sent.length, 1);
  const m = r.sent[0];
  assert.equal(m.chat_id, "123");
  assert.match(m.text, /TEST LEAD/);
  assert.match(m.text, /\+447949088642/);
  assert.match(m.text, /HGV workshops \(\/hgv\/\)/);
  assert.match(m.text, /facebook \/ jan-hgv/);
  assert.match(m.text, /&lt;b&gt;Jack&lt;\/b&gt;/);
  assert.ok(!m.text.includes("<script>"));
  assert.match(m.text, /Pre-call qualify/);
  assert.ok(!/—/.test(m.text), "no em dashes");
  assert.match(m.reply_markup.inline_keyboard[0][1].url, /^https:\/\/apexlineai\.com\/lead\/#[0-9a-f-]{36}\.[\w-]{22}\.called$/);
  assert.deepEqual(Object.keys(r.store.rows[0].utm).sort(), ["utm_campaign", "utm_source"]);
});

test("bad input, other sites, bots and floods are refused", async () => {
  const r = rig();
  assert.equal((await r.post("", { ...good, phone: "123" })).status, 400);
  assert.equal((await r.post("", { ...good, email: "nope" })).status, 400);
  assert.equal((await r.post("", { ...good, postcode: "drop table" })).status, 400);
  assert.equal((await r.post("", good, { origin: "https://evil.example" })).status, 403);
  const bot = await r.post("", { ...good, website: "spam" });
  assert.equal(bot.status, 200);
  const fast = await r.post("", { ...good, elapsed: 500 });
  assert.equal(fast.status, 200);
  assert.equal(r.store.rows.length, 0, "bots are not stored");
  for (let i = 0; i < 5; i++) assert.equal((await r.post("", good)).status, 200);
  assert.equal((await r.post("", good)).status, 429, "6th from one IP in an hour");
});

test("the /lead link needs the right token; Mark called stops the reminder", async () => {
  const r = rig();
  await r.post("", good); await r.flush();
  const id = r.store.rows[0].id, t = await linkToken(r.env.LINK_SECRET, id);
  assert.equal((await r.post("/lead", { id, t: "x".repeat(22), action: "view" })).status, 403);
  const v = await (await r.post("/lead", { id, t, action: "view" })).json();
  assert.equal(v.lead.phone, "+447949088642");
  assert.equal(v.lead.called_at, null);
  const c = await (await r.post("/lead", { id, t, action: "called" })).json();
  assert.ok(c.lead.called_at);
  r.tick(6 * 60_000);
  const s = await (await r.post("/sweep", {}, { "x-sweep-secret": r.env.SWEEP_SECRET })).json();
  assert.equal(s.reminded, 0);
});

test("sweep: needs the secret, reminds once after 5 minutes", async () => {
  const r = rig();
  await r.post("", good); await r.flush();
  assert.equal((await r.post("/sweep", {}, { "x-sweep-secret": "wrong" })).status, 401);
  r.tick(4 * 60_000);
  assert.equal((await (await r.post("/sweep", {}, { "x-sweep-secret": r.env.SWEEP_SECRET })).json()).reminded, 0);
  r.tick(2 * 60_000);
  assert.equal((await (await r.post("/sweep", {}, { "x-sweep-secret": r.env.SWEEP_SECRET })).json()).reminded, 1);
  assert.match(r.sent[1].text, /NOT CALLED YET \(6 min\)/);
  r.tick(60_000);
  assert.equal((await (await r.post("/sweep", {}, { "x-sweep-secret": r.env.SWEEP_SECRET })).json()).reminded, 0);
});

test("Calendly booking: only a real invitee link, details fetched from Calendly, once", async () => {
  const r = rig({ CALENDLY_TOKEN: "cal" });
  assert.equal((await r.post("", { kind: "booking", invitee_uri: "https://evil.example/x" })).status, 400);
  const uri = "https://api.calendly.com/scheduled_events/EEEEEEEEEEEE/invitees/AAAAAAAAAAAA";
  const a = await (await r.post("", { kind: "booking", invitee_uri: uri, page: "/skips/", utm: {} })).json();
  assert.equal(a.new, true);
  const b = await (await r.post("", { kind: "booking", invitee_uri: uri, page: "/skips/", utm: {} })).json();
  assert.equal(b.new, false);
  await r.flush();
  assert.equal(r.sent.length, 1);
  assert.match(r.sent[0].text, /Demo booked for <b>Tue 22 Dec, 11:00 UK<\/b>/);
  assert.match(r.sent[0].text, /\+447949088642/);
  assert.match(r.sent[0].text, /facebook \/ jan-hgv/);
});
