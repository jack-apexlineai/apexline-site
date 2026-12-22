// Runs the lead-ping handler locally on Node (memory store, real Companies House, real Telegram) for end to end tests.
// Env: COMPANIES_HOUSE_API_KEY, TELEGRAM_BOT_TOKEN, TELEGRAM_CHAT_ID. Port 8787. Never prints the env values.
// Test-only extra: POST /__advance {"minutes": 6} moves this server's clock on, so the 5-minute reminder can be tested.
import { createServer } from "node:http";
import { makeHandler, linkToken } from "../handler.ts";
import { memoryStore } from "../store.ts";

let offset = 0;
const now = () => new Date(Date.now() + offset);
const store = memoryStore(now);
const pending: Promise<unknown>[] = [];
const env = {
  CH_KEY: process.env.COMPANIES_HOUSE_API_KEY || "", TG_TOKEN: process.env.TELEGRAM_BOT_TOKEN || "", TG_CHAT: process.env.TELEGRAM_CHAT_ID || "",
  LINK_SECRET: crypto.randomUUID() + crypto.randomUUID(), SWEEP_SECRET: "local-sweep-secret", PAGE_BASE: "https://apexlineai.com",
  RESEND_KEY: process.env.RESEND_API_KEY || undefined, MAIL_TO: process.env.LEAD_EMAIL_TO || undefined,
};
for (const k of ["CH_KEY", "TG_TOKEN", "TG_CHAT"] as const) if (!env[k]) { console.log("missing", k); process.exit(1); }
const handle = makeHandler({ env, store, now, defer: (p) => { pending.push(p); p.then(() => console.log("ping done"), (e) => console.log("ping failed", String(e))); }, log: (...a) => console.log(...a) });

createServer(async (req, res) => {
  const chunks: Buffer[] = [];
  for await (const c of req) chunks.push(c as Buffer);
  const body = Buffer.concat(chunks).toString();
  if (req.url === "/__advance") { offset += Number(JSON.parse(body).minutes || 0) * 60_000; res.end("ok"); return; }
  if (req.url?.startsWith("/__link?id=")) { res.end(await linkToken(env.LINK_SECRET, req.url.split("=")[1])); return; }
  if (req.url === "/__rows") { await Promise.all(pending); res.setHeader("Content-Type", "application/json"); res.end(JSON.stringify(store.rows)); return; }
  const headers = new Headers();
  for (const [k, v] of Object.entries(req.headers)) if (typeof v === "string") headers.set(k, v);
  if (!headers.get("x-forwarded-for")) headers.set("x-forwarded-for", "127.0.0.1");
  const r = await handle(new Request("http://localhost:8787" + req.url, { method: req.method, headers, body: req.method === "GET" || req.method === "HEAD" || req.method === "OPTIONS" ? undefined : body }));
  console.log(req.method, req.url, r.status);
  res.writeHead(r.status, Object.fromEntries(r.headers));
  res.end(Buffer.from(await r.arrayBuffer()));
}).listen(8787, "127.0.0.1", () => console.log("lead-ping local on :8787"));
