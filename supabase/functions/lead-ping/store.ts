// Leads table access through PostgREST with the service role key (edge function only; RLS is on with no policies,
// so the public anon key can't read or write it).
import type { Fetch } from "./ch.ts";

export interface Store {
  insert(row: Record<string, unknown>): Promise<Record<string, any>>;
  update(id: string, patch: Record<string, unknown>): Promise<void>;
  get(id: string): Promise<Record<string, any> | null>;
  byInvitee(uri: string): Promise<Record<string, any> | null>;
  countSince(sinceIso: string, ipHash?: string): Promise<number>;
  dueReminders(olderThanIso: string, newerThanIso: string): Promise<Record<string, any>[]>;
  claimReminder(id: string, nowIso: string): Promise<boolean>;
}

export function restStore(url: string, key: string, f: Fetch = fetch): Store {
  const base = url.replace(/\/$/, "") + "/rest/v1/leads";
  const h = { apikey: key, Authorization: `Bearer ${key}`, "Content-Type": "application/json" };
  async function req(path: string, init: RequestInit = {}) {
    const r = await f(base + path, { ...init, headers: { ...h, ...(init.headers || {}) } });
    if (!r.ok) throw new Error(`db ${r.status} ${(await r.text()).slice(0, 200)}`);
    return r;
  }
  return {
    async insert(row) {
      const r = await req("", { method: "POST", body: JSON.stringify(row), headers: { Prefer: "return=representation" } });
      return (await r.json())[0];
    },
    async update(id, patch) {
      await req(`?id=eq.${encodeURIComponent(id)}`, { method: "PATCH", body: JSON.stringify(patch) });
    },
    async get(id) {
      if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
      const r = await req(`?id=eq.${id}&select=*`);
      return (await r.json())[0] || null;
    },
    async byInvitee(uri) {
      const r = await req(`?calendly_invitee=eq.${encodeURIComponent(uri)}&select=id`);
      return (await r.json())[0] || null;
    },
    async countSince(since, ipHash) {
      const r = await req(`?created_at=gte.${encodeURIComponent(since)}${ipHash ? `&ip_hash=eq.${ipHash}` : ""}&select=id`, { headers: { Prefer: "count=exact", Range: "0-0" } });
      const cr = r.headers.get("content-range") || "*/0";
      return Number(cr.split("/")[1] || 0);
    },
    async dueReminders(older, newer) {
      const r = await req(`?called_at=is.null&reminded_at=is.null&pinged_at=not.is.null&created_at=lte.${encodeURIComponent(older)}&created_at=gte.${encodeURIComponent(newer)}&select=*&limit=20`);
      return r.json();
    },
    async claimReminder(id, now) {
      // Only one sweep can claim a lead: the PATCH only matches while reminded_at is still empty.
      const r = await req(`?id=eq.${id}&reminded_at=is.null&called_at=is.null`, { method: "PATCH", body: JSON.stringify({ reminded_at: now }), headers: { Prefer: "return=representation" } });
      return ((await r.json()) as unknown[]).length === 1;
    },
  };
}

// In-memory store for tests.
export function memoryStore(now: () => Date = () => new Date()): Store & { rows: Record<string, any>[] } {
  const rows: Record<string, any>[] = [];
  const find = (id: string) => rows.find((r) => r.id === id) || null;
  return {
    rows,
    async insert(row) {
      if (row.calendly_invitee && rows.some((r) => r.calendly_invitee === row.calendly_invitee)) throw new Error("db 409 duplicate");
      const r = { id: crypto.randomUUID(), created_at: now().toISOString(), called_at: null, reminded_at: null, pinged_at: null, ...row };
      rows.push(r); return r;
    },
    async update(id, patch) { const r = find(id); if (r) Object.assign(r, patch); },
    async get(id) { return find(id); },
    async byInvitee(uri) { return rows.find((r) => r.calendly_invitee === uri) || null; },
    async countSince(since, ip) { return rows.filter((r) => r.created_at >= since && (!ip || r.ip_hash === ip)).length; },
    async dueReminders(older, newer) {
      return rows.filter((r) => !r.called_at && !r.reminded_at && r.pinged_at && r.created_at <= older && r.created_at >= newer);
    },
    async claimReminder(id, now) { const r = find(id); if (!r || r.reminded_at || r.called_at) return false; r.reminded_at = now; return true; },
  };
}
