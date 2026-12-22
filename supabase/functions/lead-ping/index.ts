// Supabase edge function "lead-ping" (project iyxsehwyvriujaixnwow). Deploy with verify_jwt = false: the site's
// form posts here without a login. See handler.ts for what it does and DEPLOY.md for the steps.
// Secrets (never in page code): COMPANIES_HOUSE_API_KEY, TELEGRAM_BOT_TOKEN, TELEGRAM_CHAT_ID, LEAD_LINK_SECRET,
// LEAD_SWEEP_SECRET, optional CALENDLY_TOKEN, LEAD_EMAIL_TO. RESEND_API_KEY and MAIL_DOMAIN are already set for send-mail. SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are set by Supabase.
import { makeHandler } from "./handler.ts";
import { restStore } from "./store.ts";

const env = (k: string) => Deno.env.get(k) || "";
const handle = makeHandler({
  env: {
    CH_KEY: env("COMPANIES_HOUSE_API_KEY"), TG_TOKEN: env("TELEGRAM_BOT_TOKEN"), TG_CHAT: env("TELEGRAM_CHAT_ID"),
    LINK_SECRET: env("LEAD_LINK_SECRET"), SWEEP_SECRET: env("LEAD_SWEEP_SECRET"), CALENDLY_TOKEN: env("CALENDLY_TOKEN") || undefined,
    PAGE_BASE: env("LEAD_PAGE_BASE") || "https://apexlineai.com",
    RESEND_KEY: env("RESEND_API_KEY") || undefined, MAIL_TO: env("LEAD_EMAIL_TO") || "jack@apexlineai.com",
    MAIL_FROM: `ApexLine leads <leads@${env("MAIL_DOMAIN") || "mail.apexlineai.com"}>`,
  },
  store: restStore(env("SUPABASE_URL"), env("SUPABASE_SERVICE_ROLE_KEY")),
  // deno-lint-ignore no-explicit-any
  defer: (p) => (globalThis as any).EdgeRuntime?.waitUntil ? (globalThis as any).EdgeRuntime.waitUntil(p) : p,
  log: (...a) => console.log(...a),
});

Deno.serve((req) => handle(req).catch((e) => {
  console.log("lead-ping error", String(e));
  return new Response(JSON.stringify({ ok: false, error: "server error" }), { status: 500, headers: { "Content-Type": "application/json", "Access-Control-Allow-Origin": "https://apexlineai.com" } });
}));
