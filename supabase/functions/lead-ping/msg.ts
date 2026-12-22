// The Telegram ping Jack gets for a new lead (HTML parse mode). Everything a visitor typed is escaped.
import { type Lookup, type Company, money, sicLabel } from "./ch.ts";

const ANSWER_LABELS: [string, string][] = [["role", "Role"], ["lorries", "Lorries"], ["runs", "Runs"], ["system", "On now"], ["best_time", "Best time to call"]];

export interface Lead {
  id: string;
  kind: "enquiry" | "booking";
  is_test: boolean;
  name: string;
  email: string;
  phone: string;
  company: string;
  postcode: string;
  page: string;
  utm: Record<string, string>;
  message: string;
  timeline: string;
  budget: string;
  answers?: Record<string, string>;
  booking_at: string | null;
  created_at: string;
}

export const esc = (s: unknown) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]!));

const PAGES: Record<string, string> = { "/hgv/": "HGV workshops", "/skips/": "Skip yards", "/broker/": "Brokers", "/": "Home", "/custom/": "Custom builds" };
export function pageLabel(p: string): string {
  const path = (p || "").split("?")[0];
  const k = path.endsWith("/") ? path : path + "/";
  return PAGES[k] ? `${PAGES[k]} (${k})` : path || "unknown";
}

export function sourceLabel(u: Record<string, string>): string {
  if (!u || !Object.keys(u).length) return "direct (no ad tags)";
  const bits = [u.utm_source, u.utm_medium, u.utm_campaign, u.utm_content && `ad ${u.utm_content}`, u.utm_term].filter(Boolean);
  if (u.fbclid && !bits.length) bits.push("Facebook ad (fbclid only)");
  else if (u.fbclid) bits.push("fbclid");
  if (u.gclid) bits.push("gclid");
  return bits.join(" / ") || "direct (no ad tags)";
}

export function ukTime(iso: string | null): string {
  if (!iso) return "";
  const d = new Date(iso);
  return new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/London", weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }).format(d) + " UK";
}

const ukDate = (s: string | null) => s ? new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "Europe/London" }).format(new Date(s)) : "";
const first = (n: string) => (n || "").replace(/^test\s+/i, "").trim().split(/\s+/)[0] || "there";

function companyBlock(c: Company, short: boolean): string {
  const f = c.figures;
  const lines = [
    `<b>${esc(c.name)}</b> (${esc(c.number)}), ${esc(c.status)}`,
    `Size: <b>${esc(c.sizeRead)}</b>`,
  ];
  if (!short) {
    lines.push(`Incorporated ${esc(ukDate(c.incorporated) || "unknown")}${c.sic.length ? ` · SIC ${esc(c.sic.map(sicLabel).join("; "))}` : ""}`);
    lines.push(`Directors: ${esc(c.directors.join(", ") || "none listed")}`);
    lines.push(`Accounts: ${esc((c.accountsType || "none filed").replace(/-/g, " "))}${c.accountsMadeUpTo ? `, to ${esc(ukDate(c.accountsMadeUpTo))}` : ""}${f.readable ? "" : c.accountsType ? " (scan, no figures)" : ""}`);
    if (f.readable) {
      lines.push(`Turnover ${esc(money(f.turnover))} · Net assets ${esc(money(f.netAssets))} · Cash ${esc(money(f.cash))} · Staff ${f.employees ?? "not in filed accounts"}${f.profit !== null ? ` · Profit ${esc(money(f.profit))}` : ""}`);
    }
    lines.push(`Registered: ${esc(c.address)}`);
  } else {
    lines.push(`${esc(c.address)}`);
  }
  return lines.join("\n");
}

export function chSection(ch: Lookup | null, err = "", pending = false): string {
  if (pending) return "<b>Companies House</b>\n<i>Checking... this message fills in by itself in a few seconds.</i>";
  if (!ch) return `<b>Companies House</b>\nCheck failed (${esc(err || "no answer")}). Look them up by hand.`;
  if (!ch.matches.length) return `<b>Companies House</b>\n${esc(ch.note)}`;
  const head = ch.confident ? "<b>Companies House</b>" : `<b>Companies House: not sure, top ${ch.matches.length}</b>`;
  const body = ch.matches.map((c, i) => (ch.confident ? "" : `${i + 1}. `) + companyBlock(c, false)).join("\n\n");
  return `${head}\n${body}${ch.note ? `\n<i>${esc(ch.note)}</i>` : ""}`;
}

export function qualifySection(lead: Lead): string {
  const opener = lead.kind === "booking"
    ? `"Hi ${esc(first(lead.name))}, saw you've booked a call with us for the system. Just a few quick questions so we make sure it's a good fit, so neither of us wastes our time."`
    : `"Hi ${esc(first(lead.name))}, it's Jack from ApexLine, you sent an enquiry through the website. Just a few quick questions so we make sure it's a good fit, so neither of us wastes our time."`;
  return [
    "<b>Pre-call qualify</b>",
    opener,
    "1. What are you running on now? Are you in a contract, and when does it end?",
    "2. What do you like about it? What don't you like?",
    "3. Who else has a say in a decision like this?",
    "4. If you had the perfect system laid out in front of you, how much would you be willing to invest? (£0 / up to £3k / £3k to £7k / £7k to £12k / £12k+)",
    "5. When would you want it running?",
    "<i>Under £3k: be honest, smaller option or end kindly. Good fit: confirm the call, build their branded demo from the answers.</i>",
  ].join("\n");
}

export function leadPing(lead: Lead, ch: Lookup | null, chErr = "", pending = false): string {
  const head = lead.is_test ? "<b>TEST LEAD (not a real person)</b>" : lead.kind === "booking" ? "<b>NEW DEMO BOOKING: call now</b>" : "<b>NEW ENQUIRY: call now</b>";
  const who = [
    `<b>${esc(lead.name || "No name")}</b>${lead.company ? `, ${esc(lead.company)}` : ""}`,
    lead.phone ? `${esc(lead.phone)}` : "No phone given (Calendly question missing?)",
    lead.email ? esc(lead.email) : "",
    lead.booking_at ? `Demo booked for <b>${esc(ukTime(lead.booking_at))}</b>` : "",
    `Page: ${esc(pageLabel(lead.page))}`,
    `Source: ${esc(sourceLabel(lead.utm))}`,
    lead.postcode ? `Postcode: ${esc(lead.postcode)}` : "",
  ].filter(Boolean);
  const a = lead.answers || {};
  const said = [
    ...ANSWER_LABELS.filter(([k]) => a[k]).map(([k, l]) => `${l}: <b>${esc(a[k])}</b>`),
    lead.message ? `Said: "${esc(lead.message.slice(0, 500))}${lead.message.length > 500 ? "..." : ""}"` : "",
    lead.timeline ? `Timeline: ${esc(lead.timeline)}` : "",
    lead.budget ? `Budget: ${esc(lead.budget)}` : "",
  ].filter(Boolean);
  return [head, who.join("\n"), said.join("\n"), chSection(ch, chErr, pending), qualifySection(lead)].filter(Boolean).join("\n\n");
}

export function reminderPing(lead: Lead, mins: number): string {
  return [
    `<b>${lead.is_test ? "TEST: " : ""}NOT CALLED YET (${mins} min)</b>`,
    `<b>${esc(lead.name || "No name")}</b>${lead.company ? `, ${esc(lead.company)}` : ""}`,
    lead.phone ? esc(lead.phone) : "No phone given",
    `Came in ${esc(ukTime(lead.created_at))} from ${esc(pageLabel(lead.page))}`,
    "Tap Mark called once you've rung them.",
  ].join("\n");
}

export function buttons(base: string, id: string, t: string, name: string) {
  const u = (act: string) => `${base.replace(/\/$/, "")}/lead/#${id}.${t}${act ? "." + act : ""}`;
  return { inline_keyboard: [[{ text: `Call ${first(name)}`.slice(0, 40), url: u("") }, { text: "Mark called", url: u("called") }]] };
}
