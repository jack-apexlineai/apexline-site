// Companies House lookup for a new lead. Free API, read only. Runs in Deno (edge function) and Node 22+ (tests).
// Search by name (plus postcode to pick the right one), then profile, directors, and the latest filed accounts.
// Figures come from the iXBRL accounts document when one exists; small firms often file without turnover.

export type Fetch = (url: string, init?: RequestInit) => Promise<Response>;

export interface Figures {
  turnover: number | null;
  netAssets: number | null;
  cash: number | null;
  employees: number | null;
  profit: number | null;
  periodEnd: string | null;
  readable: boolean; // false when the accounts are a PDF scan or missing
}

export interface Company {
  number: string;
  name: string;
  status: string;
  incorporated: string | null;
  sic: string[];
  address: string;
  postcode: string;
  directors: string[];
  accountsType: string | null;
  accountsMadeUpTo: string | null;
  figures: Figures;
  sizeRead: string;
}

export interface Candidate {
  number: string;
  name: string;
  status: string;
  postcode: string;
  address: string;
  score: number;
}

export interface Lookup {
  query: string;
  guessedFromEmail: boolean;
  confident: boolean;
  matches: Company[]; // 1 when confident, up to 2 when unsure, 0 when nothing found
  note: string;
}

const API = "https://api.company-information.service.gov.uk";
const DOC = "https://document-api.company-information.service.gov.uk";

const SIC: Record<string, string> = {
  "38110": "non-hazardous waste collection", "38120": "hazardous waste collection",
  "38210": "non-hazardous waste treatment", "38220": "hazardous waste treatment",
  "38310": "dismantling wrecks", "38320": "recovery of sorted materials", "39000": "remediation",
  "45200": "motor vehicle repair", "45190": "sale of other motor vehicles", "45320": "motor parts retail",
  "49410": "road haulage", "52290": "transport support", "77120": "truck hire", "77390": "machinery hire",
  "46770": "waste and scrap wholesale", "43110": "demolition", "43120": "site preparation",
  "81290": "cleaning", "33170": "repair of other transport equipment", "29100": "manufacture of motor vehicles",
  "62012": "software development", "70229": "management consultancy", "82990": "business support",
  "99999": "dormant", "74990": "non-trading",
};

export const sicLabel = (c: string) => (SIC[c] ? `${c} ${SIC[c]}` : c);

const STOP = new Set(["limited", "ltd", "plc", "llp", "the", "and", "co", "company", "uk", "group", "services", "t/a"]);
export function normName(s: string): string {
  return s.toLowerCase().replace(/&/g, " and ").replace(/[^a-z0-9 ]+/g, " ").split(/\s+/)
    .filter((w) => w && !STOP.has(w)).join(" ");
}
export const normPostcode = (s: string) => String(s || "").toUpperCase().replace(/[^A-Z0-9]/g, "");
const outward = (pc: string) => { const p = normPostcode(pc); return p.length > 3 ? p.slice(0, -3) : p; };

export function scoreCandidate(query: string, postcode: string, item: { title?: string; company_status?: string; address?: { postal_code?: string } }): number {
  const a = normName(query), b = normName(item.title || "");
  let s = 0;
  if (a && a === b) s = 1;
  else {
    const A = new Set(a.split(" ").filter(Boolean)), B = new Set(b.split(" ").filter(Boolean));
    const inter = [...A].filter((w) => B.has(w)).length;
    const uni = new Set([...A, ...B]).size || 1;
    s = inter / uni;
  }
  const pc = normPostcode(postcode), ipc = normPostcode(item.address?.postal_code || "");
  if (pc && ipc) {
    if (pc === ipc) s += 0.5;
    else if (outward(pc) === outward(ipc)) s += 0.2;
  }
  if (item.company_status === "active") s += 0.1;
  return Math.round(s * 1000) / 1000;
}

// Free email providers: never guess a company from these.
const FREEMAIL = /^(gmail|googlemail|hotmail|outlook|live|yahoo|icloud|me|aol|btinternet|sky|virginmedia|talktalk|protonmail|proton|mail|gmx|ymail|msn|blueyonder|ntlworld)\./i;
export function companyFromEmail(email: string): string {
  const d = String(email || "").split("@")[1] || "";
  if (!d || FREEMAIL.test(d)) return "";
  const stem = d.replace(/\.(co\.uk|org\.uk|ltd\.uk|uk|com|net|org|biz|info|co)$/i, "").split(".").pop() || "";
  return stem.replace(/[-_]+/g, " ").trim();
}

// ---------- iXBRL accounts ----------

const CONCEPTS: Record<keyof Omit<Figures, "periodEnd" | "readable">, string[]> = {
  turnover: ["TurnoverRevenue", "TurnoverGrossOperatingRevenue", "Revenue"],
  netAssets: ["NetAssetsLiabilities", "NetAssetsLiabilitiesIncludingPensionAssetLiability", "TotalAssetsLessCurrentLiabilitiesLessProvisions", "Equity", "ShareholderFunds"],
  cash: ["CashBankOnHand", "CashBankInHand", "CashCashEquivalents", "CashAtBankAndInHand"],
  employees: ["AverageNumberEmployeesDuringPeriod", "EmployeesTotal"],
  profit: ["ProfitLoss", "ProfitLossForPeriod", "ProfitLossOnOrdinaryActivitiesAfterTax"],
};

function attr(tag: string, name: string): string {
  const m = tag.match(new RegExp(`\\s${name}\\s*=\\s*("([^"]*)"|'([^']*)')`, "i"));
  return m ? (m[2] ?? m[3] ?? "") : "";
}

function stripTags(s: string) { return s.replace(/<[^>]*>/g, "").replace(/&nbsp;|&#160;/g, " ").trim(); }

export function ixValue(raw: string, format: string, scale: string, sign: string): number | null {
  const f = format.toLowerCase();
  let t = stripTags(raw);
  if (/zerodash|fixed-zero|nocontent/.test(f) || /^[-–—]+$/.test(t)) return 0;
  if (/commadecimal|comma-decimal/.test(f)) t = t.replace(/[.\s ]/g, "").replace(",", ".");
  else t = t.replace(/[,\s ]/g, "");
  t = t.replace(/[^0-9.]/g, "");
  if (!t || isNaN(Number(t))) return null;
  let v = Number(t) * Math.pow(10, Number(scale || 0));
  if (sign === "-") v = -v;
  return Math.round(v * 100) / 100;
}

// dims: a dimension we don't want (a segment, a class of shares). group: the consolidated group figures, which
// we prefer over the parent company's own on group accounts.
interface Ctx { end: string; dims: boolean; group: boolean }
function contexts(doc: string): Map<string, Ctx> {
  const out = new Map<string, Ctx>();
  const re = /<(?:[\w-]+:)?context\b([^>]*)>([\s\S]*?)<\/(?:[\w-]+:)?context>/gi;
  let m: RegExpExecArray | null;
  while ((m = re.exec(doc))) {
    const id = attr(m[1], "id");
    const body = m[2];
    const inst = body.match(/<(?:[\w-]+:)?instant>\s*([\d-]+)\s*</i);
    const end = body.match(/<(?:[\w-]+:)?endDate>\s*([\d-]+)\s*</i);
    const members = [...body.matchAll(/<(?:[\w-]+:)?explicitMember\b([^>]*)>([^<]*)</gi)];
    const groupOnly = members.length > 0 && members.every((x) => /GroupCompanyDataDimension/i.test(x[1]) && /Consolidated/i.test(x[2]));
    const hasSeg = /<(?:[\w-]+:)?(segment|scenario)\b/i.test(body);
    out.set(id, { end: (inst?.[1] || end?.[1] || ""), dims: hasSeg && !groupOnly, group: groupOnly });
  }
  return out;
}

export function parseIxbrl(doc: string): Figures {
  const ctx = contexts(doc);
  const best: Record<string, { end: string; v: number; rank: number; group: boolean }> = {};
  const re = /<ix:nonFraction\b([^>]*)>([\s\S]*?)<\/ix:nonFraction>/gi;
  let m: RegExpExecArray | null;
  let any = false;
  while ((m = re.exec(doc))) {
    any = true;
    const a = m[1];
    const local = (attr(a, "name").split(":").pop() || "");
    const c = ctx.get(attr(a, "contextRef"));
    if (!c || c.dims || !c.end) continue;
    for (const key of Object.keys(CONCEPTS) as (keyof typeof CONCEPTS)[]) {
      const rank = CONCEPTS[key].indexOf(local);
      if (rank < 0) continue;
      // A head count is a whole number: some filings tag it with a negative scale by mistake (850 shown as 8.50).
      const scale = key === "employees" && Number(attr(a, "scale") || 0) < 0 ? "0" : attr(a, "scale");
      let v = ixValue(m[2], attr(a, "format"), scale, attr(a, "sign"));
      if (v === null) continue;
      if (key === "employees") v = Math.round(v);
      const cur = best[key];
      // Latest period wins; then the consolidated group figure; then the preferred concept.
      const better = !cur || c.end > cur.end ||
        (c.end === cur.end && (c.group && !cur.group || (c.group === cur.group && rank < cur.rank)));
      if (better) best[key] = { end: c.end, v, rank, group: c.group };
    }
  }
  const ends = Object.values(best).map((b) => b.end).sort();
  const latest = ends[ends.length - 1] || null;
  // Only report figures for the latest period, so we never mix this year and last year.
  const pick = (k: string) => (best[k] && best[k].end === latest ? best[k].v : null);
  return {
    turnover: pick("turnover"), netAssets: pick("netAssets"), cash: pick("cash"), employees: pick("employees"), profit: pick("profit"),
    periodEnd: latest, readable: any,
  };
}

// ---------- formatting ----------

export function money(v: number | null): string {
  if (v === null || v === undefined) return "not in filed accounts";
  const neg = v < 0, a = Math.abs(v);
  const s = a >= 1e6 ? `£${(a / 1e6).toFixed(a >= 1e7 ? 0 : 1)}m` : a >= 1e3 ? `£${Math.round(a / 1e3)}k` : `£${Math.round(a)}`;
  return neg ? `minus ${s}` : s;
}

const young = (inc: string | null, now: Date) => !!inc && now.getTime() - new Date(inc).getTime() < 21 * 30.4 * 864e5;

export function sizeRead(type: string | null, f: Figures, incorporated: string | null, now = new Date()): string {
  const t = (type || "").toLowerCase();
  const band = t.includes("micro") ? "micro" : t.includes("dormant") ? "dormant" :
    t.includes("small") || t.includes("total-exemption") || t.includes("abridged") || t.includes("filleted") || t.includes("audit-exemption") ? "small" :
    t.includes("medium") ? "medium" : t.includes("group") ? "group (medium or large)" : t.includes("full") ? "full accounts (medium or large)" :
    t.includes("initial") ? "first accounts only" :
    !t || t === "null" ? (young(incorporated, now) ? "no accounts yet" : "accounts type not shown") : t.replace(/-/g, " ");
  const bits = [band];
  if (f.turnover !== null) bits.push(`about ${money(f.turnover)} turnover`);
  if (f.netAssets !== null) bits.push(`about ${money(f.netAssets)} net assets`);
  else if (!/no accounts yet|dormant|not shown/.test(band)) bits.push(f.readable ? "net assets not tagged" : "accounts are a scan, figures not readable");
  if (f.employees !== null) bits.push(`${f.employees} staff`);
  if (incorporated) {
    const yrs = Math.floor((now.getTime() - new Date(incorporated).getTime()) / (365.25 * 864e5));
    bits.push(yrs < 1 ? "under a year old" : `${yrs} year${yrs === 1 ? "" : "s"} trading`);
  }
  return bits.join(", ");
}

const titleCase = (s: string) => s.toLowerCase().replace(/(^|[\s'-])([a-z])/g, (_, a, b) => a + b.toUpperCase());
export function officerName(n: string): string {
  const [last, first] = String(n || "").split(",").map((x) => x.trim());
  return titleCase(first ? `${first.replace(/^(mr|mrs|ms|miss|dr)\s+/i, "")} ${last}` : last || "");
}

// ---------- API calls ----------

export function chClient(apiKey: string, f: Fetch = fetch) {
  const auth = "Basic " + btoa(apiKey + ":");
  async function get(url: string, accept = "application/json"): Promise<Response> {
    const ctl = new AbortController();
    const timer = setTimeout(() => ctl.abort(), 25000);
    try { return await f(url, { headers: { Authorization: auth, Accept: accept }, signal: ctl.signal }); }
    finally { clearTimeout(timer); }
  }
  async function json(url: string): Promise<any> {
    const r = await get(url);
    if (r.status === 404) return null;
    if (!r.ok) throw new Error(`companies house ${r.status}`);
    return r.json();
  }

  async function search(q: string): Promise<any[]> {
    const d = await json(`${API}/search/companies?q=${encodeURIComponent(q)}&items_per_page=10`);
    return d?.items || [];
  }

  async function figures(number: string): Promise<Figures> {
    const none: Figures = { turnover: null, netAssets: null, cash: null, employees: null, profit: null, periodEnd: null, readable: false };
    const h = await json(`${API}/company/${number}/filing-history?category=accounts&items_per_page=5`);
    const item = (h?.items || []).find((i: any) => i?.links?.document_metadata);
    if (!item) return none;
    const metaUrl = String(item.links.document_metadata).replace(/^https?:\/\/[^/]+/, DOC);
    const meta = await json(metaUrl);
    if (!meta?.resources?.["application/xhtml+xml"]) return none; // PDF only
    const r = await get(`${metaUrl}/content`, "application/xhtml+xml");
    if (!r.ok) return none;
    const doc = await r.text();
    return parseIxbrl(doc.slice(0, 6_000_000));
  }

  async function company(number: string): Promise<Company> {
    const [p, o, fig] = await Promise.all([
      json(`${API}/company/${number}`),
      json(`${API}/company/${number}/officers?items_per_page=50`),
      figures(number).catch(() => ({ turnover: null, netAssets: null, cash: null, employees: null, profit: null, periodEnd: null, readable: false } as Figures)),
    ]);
    const a = p?.registered_office_address || {};
    const address = [a.premises, a.address_line_1, a.address_line_2, a.locality, a.region, a.postal_code].filter(Boolean).join(", ");
    const directors = (o?.items || [])
      .filter((x: any) => !x.resigned_on && /director|llp-member|member/i.test(x.officer_role || ""))
      .map((x: any) => officerName(x.name)).slice(0, 6);
    const last = p?.accounts?.last_accounts || {};
    const type = last.type && last.type !== "null" ? String(last.type) : null;
    return {
      number, name: p?.company_name || "", status: p?.company_status || "", incorporated: p?.date_of_creation || null,
      sic: (p?.sic_codes || []).map(String), address, postcode: a.postal_code || "", directors,
      accountsType: type, accountsMadeUpTo: last.made_up_to || null, figures: fig,
      sizeRead: (p?.company_status && p.company_status !== "active" ? `${String(p.company_status).toUpperCase()}, ` : "") + sizeRead(type, fig, p?.date_of_creation || null),
    };
  }

  async function lookup(name: string, postcode: string, email: string): Promise<Lookup> {
    let q = String(name || "").trim(), guessed = false;
    if (!q) { q = companyFromEmail(email); guessed = !!q; }
    if (!q) return { query: "", guessedFromEmail: false, confident: false, matches: [], note: "No company name given (and a personal email), so no Companies House check." };
    const items = await search(q);
    if (!items.length) return { query: q, guessedFromEmail: guessed, confident: false, matches: [], note: `Nothing on Companies House for "${q}". Could be a sole trader or a trading name.` };
    const ranked: Candidate[] = items.map((i) => ({
      number: i.company_number, name: i.title, status: i.company_status, postcode: i.address?.postal_code || "",
      address: i.address_snippet || "", score: scoreCandidate(q, postcode, i),
    })).sort((x, y) => y.score - x.score);
    const [a, b] = ranked;
    const exact = normName(q) === normName(a.name);
    const pcHit = !!postcode && normPostcode(postcode) === normPostcode(a.postcode);
    const margin = a.score - (b?.score ?? 0);
    const confident = !guessed && ((exact && (pcHit || margin >= 0.2)) || (pcHit && a.score >= 0.8 && margin >= 0.25));
    const pick = confident ? [a] : ranked.slice(0, 2);
    const matches = await Promise.all(pick.map((c) => company(c.number)));
    const note = confident ? "" : guessed ? `Guessed from the email domain ("${q}"), so check it's them.` : "Not sure which one, top 2 shown. Check on the call.";
    return { query: q, guessedFromEmail: guessed, confident, matches, note };
  }

  return { search, company, figures, lookup };
}
