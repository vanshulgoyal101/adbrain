import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

/**
 * #3277: one table over every API route that takes a business, campaign, enquiry, creative or media id.
 * As owner A, naming owner B's ids must give 403/404 (never 200 or 5xx), return none of B's rows, write none
 * of B's rows and call no outbound service; signed out must give 401. The route list comes from the file tree:
 * a new id-taking route with no row in ROUTES (or EXEMPT) fails the "covers every route" test below.
 */

const h = vi.hoisted(() => {
  Object.assign(process.env, {
    NEXT_PUBLIC_SUPABASE_URL: "http://localhost:54321",
    NEXT_PUBLIC_SUPABASE_ANON_KEY: "anon-key",
    SUPABASE_SERVICE_ROLE_KEY: "service-key",
    CRON_SECRET: "cron-secret",
    AD_RESULTS_ENABLED: "true",
    MEDIA_UPLOADS_ENABLED: "true",
    MANAGED_ACCOUNTS_ENABLED: "true",
    META_CONNECT_ROLLOUT: "enabled",
  });
  return {
    user: null as { id: string; email: string } | null,
    tables: {} as Record<string, Record<string, unknown>[]>,
    reads: [] as { table: string; client: string; ids: string[] }[],
    writes: [] as { table: string; op: string; payload: unknown; affected: Record<string, unknown>[] }[],
    rpcs: [] as { name: string; args: unknown; client: string }[],
    outbound: [] as string[],
    storage: [] as string[],
    bIds: [] as string[],
  };
});

// React.cache would carry one test's signed-in owner into the next.
vi.mock("react", async (importOriginal) => ({ ...(await importOriginal<typeof import("react")>()), cache: <T,>(fn: T) => fn }));
vi.mock("@/lib/security/rate-limit", () => ({ rateLimitResponse: async () => null }));
vi.mock("@/lib/observability/logger", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/observability/logger")>()),
  observeRoute: (_route: string, _method: string, handler: unknown) => handler,
}));
vi.mock("next/headers", () => ({
  cookies: async () => ({ get: () => undefined, getAll: () => [], set: () => undefined, has: () => false }),
  headers: async () => new Headers(),
}));
vi.mock("@/lib/supabase/server", () => ({ createClient: async () => makeClient("user") }));
vi.mock("@/lib/supabase/admin", () => ({ createAdminClient: () => makeClient("admin") }));

const A = "a0000000-0000-4000-8000-00000000000";
const B = "b0000000-0000-4000-8000-00000000000";
const SECRET = "SECRET-OWNER-B";
type Owner = "A" | "B";
const KINDS = { business: 1, campaign: 2, lead: 3, creative: 4, media: 5, draft: 6, operation: 7, attempt: 8 } as const;
type Kind = keyof typeof KINDS;
const idOf = (owner: Owner, kind: Kind) => `${owner === "A" ? A : B}${KINDS[kind]}`;
const META_AD = { A: "1111111111", B: "2222222222" };
h.bIds = [...Object.keys(KINDS).map((kind) => idOf("B", kind as Kind)), META_AD.B];

function seed(): void {
  const rows: Record<string, Record<string, unknown>[]> = {};
  const add = (table: string, owner: Owner, row: Record<string, unknown>) => {
    (rows[table] ??= []).push({ ...row, __owner: owner, ...(owner === "B" ? { note: SECRET } : {}) });
  };
  for (const owner of ["A", "B"] as const) {
    const id = (kind: Kind) => idOf(owner, kind);
    const base = { business_id: id("business"), owner_id: id("business") + "-owner" };
    add("businesses", owner, { id: id("business"), owner_id: `owner-${owner}`, name: `Shop ${owner}`, vertical: "salon", city: "Pune", language: "en", brand: {}, created_at: "2026-01-01T00:00:00Z" });
    add("campaigns", owner, { id: id("campaign"), business_id: id("business"), name: `Campaign ${owner}`, status: "active", objective: "leads", destination: "lead_form", daily_budget: 500, creative_ids: [id("creative")], meta_campaign_id: owner === "A" ? "9001" : "9002", meta_adset_id: "1", meta_ad_ids: [META_AD[owner]], raw: {}, created_at: "2026-01-02T00:00:00Z" });
    add("leads", owner, { id: id("lead"), business_id: id("business"), campaign_id: id("campaign"), full_name: `Lead ${owner}`, phone: "000", workflow_status: "new", source: "whatsapp_manual", created_at: "2026-01-03T00:00:00Z" });
    add("creatives", owner, { id: id("creative"), business_id: id("business"), status: "approved", headline: `Headline ${owner}`, image_url: `https://img.test/${owner}.jpg`, created_at: "2026-01-04T00:00:00Z" });
    add("media_assets", owner, { id: id("media"), status: "ready", path: `${id("business")}/${id("media")}.jpg`, kind: "image", created_at: "2026-01-05T00:00:00Z", ...base });
    add("campaign_drafts", owner, { id: id("draft"), business_id: id("business"), owner_id: `owner-${owner}`, version: 1, state: "draft", input: {}, created_at: "2026-01-06T00:00:00Z", expires_at: "2099-01-01T00:00:00Z" });
    add("campaign_operations", owner, { id: id("operation"), business_id: id("business"), campaign_id: id("campaign"), draft_id: id("draft"), kind: "campaign_create", state: "succeeded", idempotency_key: `key-${owner}`, created_at: "2026-01-07T00:00:00Z" });
    add("ad_results", owner, { id: id("campaign") + "-ad", campaign_id: id("campaign"), business_id: id("business"), meta_ad_id: META_AD[owner] });
    add("meta_connections", owner, { id: id("attempt"), business_id: id("business"), state: "connected" });
  }
  h.tables = rows;
}

type Filter = { kind: "eq" | "neq" | "in" | "is" | "gte" | "lte" | "gt" | "lt"; column: string; value: unknown };
function mentions(value: unknown): boolean {
  const text = JSON.stringify(value) ?? "";
  return h.bIds.some((id) => text.includes(id));
}
const clean = (row: Record<string, unknown>) => Object.fromEntries(Object.entries(row).filter(([key]) => key !== "__owner"));
const columnOf = (row: Record<string, unknown>, column: string) => column.includes("->") ? undefined : row[column];

class Query implements PromiseLike<unknown> {
  private filters: Filter[] = [];
  private op: "select" | "insert" | "update" | "upsert" | "delete" = "select";
  private payload: unknown = null;
  private cardinality: "single" | "maybe" | null = null;
  private count = false;
  private head = false;
  private limitTo = Infinity;
  private returning = false;
  constructor(private table: string, private client: "user" | "admin") {}

  select(_columns?: string, options?: { count?: string; head?: boolean }) {
    if (this.op === "select") { this.count = Boolean(options?.count); this.head = Boolean(options?.head); } else this.returning = true;
    return this;
  }
  insert(payload: unknown) { this.op = "insert"; this.payload = payload; return this; }
  update(payload: unknown) { this.op = "update"; this.payload = payload; return this; }
  upsert(payload: unknown) { this.op = "upsert"; this.payload = payload; return this; }
  delete() { this.op = "delete"; return this; }
  eq(column: string, value: unknown) { this.filters.push({ kind: "eq", column, value }); return this; }
  neq(column: string, value: unknown) { this.filters.push({ kind: "neq", column, value }); return this; }
  in(column: string, value: unknown[]) { this.filters.push({ kind: "in", column, value }); return this; }
  is(column: string, value: unknown) { this.filters.push({ kind: "is", column, value }); return this; }
  gte(column: string, value: unknown) { this.filters.push({ kind: "gte", column, value }); return this; }
  lte(column: string, value: unknown) { this.filters.push({ kind: "lte", column, value }); return this; }
  gt(column: string, value: unknown) { this.filters.push({ kind: "gt", column, value }); return this; }
  lt(column: string, value: unknown) { this.filters.push({ kind: "lt", column, value }); return this; }
  order() { return this; }
  range(from: number, to: number) { this.limitTo = to - from + 1; return this; }
  limit(n: number) { this.limitTo = n; return this; }
  maybeSingle() { this.cardinality = "maybe"; return this; }
  abortSignal() { return this; }
  // Filters the fake does not model (text search, jsonb) keep every row.
  ilike() { return this; }
  like() { return this; }
  or() { return this; }
  not() { return this; }
  contains() { return this; }
  textSearch() { return this; }
  returns() { return this; }
  csv() { return this; }

  private matches(row: Record<string, unknown>) {
    if (this.client === "user" && row.__owner !== ownerFromUser(h.user?.id ?? "")) return false;
    return this.filters.every(({ kind, column, value }) => {
      const cell = columnOf(row, column);
      if (cell === undefined && column.includes("->")) return true;
      if (kind === "eq") return cell === value;
      if (kind === "neq") return cell !== value;
      if (kind === "in") return Array.isArray(value) && value.includes(cell);
      if (kind === "is") return (cell ?? null) === value;
      const [x, y] = [String(cell), String(value)];
      return kind === "gte" ? x >= y : kind === "lte" ? x <= y : kind === "gt" ? x > y : x < y;
    });
  }

  private run(): { data: unknown; error: unknown; count?: number | null } {
    const table = (h.tables[this.table] ??= []);
    if (this.op === "select") {
      const rows = table.filter((row) => this.matches(row)).slice(0, this.limitTo);
      h.reads.push({ table: this.table, client: this.client, ids: rows.map((row) => String(row.id)) });
      const count = this.count ? rows.length : undefined;
      if (this.head) return { data: null, error: null, count };
      const data = rows.map(clean);
      if (this.cardinality) return { data: data[0] ?? null, error: null, count };
      return { data, error: null, count };
    }
    const payloads = this.payload === null ? [] : Array.isArray(this.payload) ? this.payload : [this.payload];
    let affected: Record<string, unknown>[] = [];
    if (this.op === "insert" || this.op === "upsert") {
      for (const item of payloads as Record<string, unknown>[]) {
        const existing = this.op === "upsert" && item.id ? table.find((row) => row.id === item.id && (this.client === "admin" || row.__owner === ownerFromUser(h.user?.id ?? ""))) : undefined;
        if (existing) { Object.assign(existing, item); affected.push(existing); continue; }
        const owner: Owner = mentions(item) ? "B" : "A";
        const row = { id: `${owner === "A" ? A : B}9${table.length}`, ...item, __owner: owner };
        table.push(row);
        affected.push(row);
      }
      h.writes.push({ table: this.table, op: this.op, payload: this.payload, affected: affected.map((row) => ({ ...row })) });
    } else {
      const targets = table.filter((row) => this.matches(row));
      if (this.op === "update") for (const row of targets) Object.assign(row, this.payload);
      else for (const row of targets) table.splice(table.indexOf(row), 1);
      affected = targets;
      h.writes.push({ table: this.table, op: this.op, payload: this.payload, affected: targets.map((row) => ({ ...row })) });
    }
    if (!this.returning && !this.cardinality) return { data: null, error: null };
    const data = affected.map(clean);
    return { data: this.cardinality ? data[0] ?? null : data, error: null };
  }

  then<R1 = unknown, R2 = never>(resolve?: ((value: { data: unknown; error: unknown; count?: number | null }) => R1 | PromiseLike<R1>) | null, reject?: ((reason: unknown) => R2 | PromiseLike<R2>) | null) {
    try { return Promise.resolve(this.run()).then(resolve, reject); } catch (error) { return Promise.reject(error).then(resolve, reject); }
  }
}

const ownerFromUser = (id: string): Owner | "none" => id === "owner-A" ? "A" : id === "owner-B" ? "B" : "none";

function makeClient(client: "user" | "admin") {
  const query = (table: string) => {
    const q = new Query(table, client);
    return Object.assign(q, { single: () => q.maybeSingle() });
  };
  const storageBucket = () => new Proxy({}, { get: (_t, op: string) => async (...args: unknown[]) => { h.storage.push(`${op} ${JSON.stringify(args)}`); return { data: null, error: { message: "storage is a fake" } }; } });
  return {
    from: query,
    // A database function handed one of B's ids on its own refuses it; paired with A's business it finds no row (data null), as the real ones do (SQL tests cover their bodies).
    rpc: (name: string, args: unknown) => {
      h.rpcs.push({ name, args, client });
      // creative_generation_status answers {status:"unknown"} for a business that is not the caller's.
      const result = Promise.resolve({ data: name === "creative_generation_status" ? { status: "unknown" } : null, error: mentions(args) && !JSON.stringify(args).includes(A) && name !== "creative_generation_status" ? { code: "42501", message: "permission denied" } : null });
      return Object.assign(result, { abortSignal: () => result });
    },
    auth: {
      getUser: async () => ({ data: { user: h.user }, error: null }),
      admin: new Proxy({}, { get: () => async () => ({ data: { user: null }, error: { message: "auth admin is a fake" } }) }),
    },
    storage: { from: storageBucket },
  };
}

type Method = "GET" | "POST" | "PATCH" | "PUT" | "DELETE";
type Row = {
  route: string;
  method: Method;
  /** Dynamic segments by name, naming a kind of the acting owner's row (`$kind` in the table). */
  params?: Record<string, string>;
  query?: Record<string, string>;
  body?: unknown;
  note?: string;
  /** Why the own-id control below is skipped: the allowed path needs behaviour the fake does not model. */
  control?: string;
  /** A named business that isn't the caller's is ignored, not refused (nothing of it is read or written), and the page text is the only input used. */
  ignoresForeignId?: string;
};

const DRAFT = { businessId: "$business", name: "Weekend offer", goal: "Get more enquiries", mode: "manual", creativeIds: ["$creative"], dailyBudgetRupees: 500, leadFormId: null, targeting: {}, abTest: false };
const EDIT_KEY = "isolation-edit-0001";

const ROUTES: Row[] = [
  { route: "brand/autofill", method: "POST", ignoresForeignId: "#650: first Brand setup has no business yet; a foreign id only drops the usage attribution (tests/core/brand-autofill.test.ts)", body: { text: "We are a family salon in Pune. We offer haircuts, colour, bridal makeup and spa packages. Call us on 9876543210 or visit our shop near FC Road.", businessId: "$business" } },
  { route: "campaign-drafts", method: "GET", query: { businessId: "$business" } },
  { route: "campaign-drafts", method: "POST", body: DRAFT },
  { route: "campaign-drafts/[id]", method: "GET", params: { id: "$draft" } },
  { route: "campaign-drafts/[id]", method: "PUT", params: { id: "$draft" }, body: { expectedVersion: 1, input: DRAFT } },
  { route: "campaign-drafts/[id]", method: "DELETE", params: { id: "$draft" }, query: { version: "1" } },
  { route: "campaigns/[id]", method: "GET", params: { id: "$campaign" } },
  { route: "campaigns/[id]", method: "PATCH", params: { id: "$campaign" }, body: { status: "paused" } },
  { route: "campaigns/[id]", method: "DELETE", params: { id: "$campaign" } },
  { route: "campaigns/[id]/ads", method: "GET", params: { id: "$campaign" } },
  { route: "campaigns/[id]/days", method: "GET", params: { id: "$campaign" } },
  { route: "campaigns/[id]/ads/[adId]", method: "PATCH", params: { id: "$campaign", adId: "$ad" }, body: { change: { headline: "New headline" }, idempotencyKey: EDIT_KEY } },
  { route: "campaigns/[id]/ads/[adId]/status", method: "POST", params: { id: "$campaign", adId: "$ad" }, body: { action: "pause" } },
  { route: "campaigns/[id]/audience", method: "POST", params: { id: "$campaign" }, body: { change: { gender: "all" }, idempotencyKey: EDIT_KEY } },
  { route: "campaigns/[id]/budget", method: "POST", params: { id: "$campaign" }, body: { change: { dailyRupees: 600 }, idempotencyKey: EDIT_KEY } },
  { route: "campaigns/[id]/enquiries", method: "POST", params: { id: "$campaign" }, body: { name: "Asha", phone: "9876543210" } },
  { route: "campaigns/[id]/enquiries", method: "DELETE", params: { id: "$campaign" }, query: { lead: "$lead" } },
  { route: "campaigns/[id]/refresh", method: "POST", params: { id: "$campaign" } },
  { route: "campaigns/[id]/rerun", method: "GET", params: { id: "$campaign" } },
  { route: "campaigns/create", method: "POST", body: { businessId: "$business", draftId: "$draft", draftVersion: 1, planHash: "a".repeat(64), connectionGeneration: 1, idempotencyKey: EDIT_KEY } },
  { route: "campaigns/list", method: "GET", query: { businessId: "$business" } },
  { route: "campaigns/operations", method: "GET", query: { businessId: "$business", idempotencyKey: EDIT_KEY } },
  { route: "campaigns/operations/[id]", method: "GET", params: { id: "$operation" } },
  { route: "campaigns/plan", method: "POST", body: { goal: "More enquiries", audienceDraft: DRAFT } },
  { route: "campaigns/preflight", method: "POST", body: { businessId: "$business", draftId: "$draft", draftVersion: 1 } },
  { route: "creatives/[id]/background", method: "POST", params: { id: "$creative" }, body: { instruction: "rooftop at sunset" } },
  { route: "creatives/[id]/photo-fit", method: "GET", params: { id: "$creative" }, query: { photo: "https://img.test/photo.jpg" } },
  { route: "creatives/[id]/picture", method: "POST", params: { id: "$creative" }, body: { headline: "Weekend sale", subhead: "", phone: "", ctaLabel: "Learn More" } },
  { route: "creatives/[id]/regenerate", method: "POST", params: { id: "$creative" }, body: {} },
  { route: "creatives/assistant", method: "POST", body: { businessId: "$business", goal: "Get more bookings" } },
  { route: "creatives/export", method: "POST", body: { creativeIds: ["$creative"] } },
  { route: "creatives/generate", method: "GET", query: { businessId: "$business", generationId: "c0000000-0000-4000-8000-000000000001", expectedCount: "3" } , control: "generation status comes from the creative_generation_status SQL function" },
  { route: "creatives/generate", method: "POST", body: { businessId: "$business", brief: "Weekend haircut offer" } },
  { route: "creatives/own", method: "POST", body: { businessId: "$business", items: [{ mediaId: "$media", headline: "Weekend offer", primary_text: "Book your haircut today", description: "", cta: "Learn More" }] } },
  { route: "feedback/pilot-day7", method: "POST", body: { businessId: "$business", dismiss: true } },
  { route: "leads", method: "DELETE", query: { campaignId: "$campaign" } },
  { route: "leads/[id]", method: "PATCH", params: { id: "$lead" }, body: { contacted: true } },
  { route: "leads/[id]", method: "DELETE", params: { id: "$lead" } , control: "erasure runs in the leads_erase SQL function" },
  { route: "media/[id]", method: "PATCH", params: { id: "$media" }, body: { name: "x" } },
  { route: "media/[id]", method: "DELETE", params: { id: "$media" } },
  { route: "media/[id]/meta", method: "POST", params: { id: "$media" }, body: {} },
  { route: "media", method: "GET", query: { businessId: "$business" } },
  { route: "media/consent", method: "POST", body: { businessId: "$business", rights: true } },
  { route: "media/sign", method: "POST", body: { businessId: "$business", mime: "image/jpeg", bytes: 1000, sha256: "a".repeat(64), width: 800, height: 600 } },
  { route: "managed/billing", method: "POST", body: { action: "check", businessId: "$business" } },
  { route: "managed/onboarding", method: "GET", query: { businessId: "$business" } },
  { route: "managed/whatsapp", method: "POST", body: { businessId: "$business" } },
  { route: "meta/access-request", method: "POST", body: { businessId: "$business" } },
  { route: "meta/accounts", method: "GET", query: { businessId: "$business" } },
  { route: "meta/connect", method: "POST", body: { businessId: "$business", adAccountId: "act_1", pageId: "1" } },
  { route: "meta/connections/attempts/[id]", method: "GET", params: { id: "$attempt" } , control: "attempt state lives in the meta_attempt_* SQL functions" },
  { route: "meta/connections/attempts/[id]/retry", method: "POST", params: { id: "$attempt" }, body: { revision: 1 } , control: "attempt state lives in the meta_attempt_* SQL functions" },
  { route: "meta/connections/attempts/[id]/select", method: "POST", params: { id: "$attempt" }, body: { pairId: "pair-1", revision: 1 } , control: "attempt state lives in the meta_attempt_* SQL functions" },
  { route: "meta/connections/change", method: "POST", body: { businessId: "$business", intent: { kind: "setup" } } },
  { route: "meta/connections/recheck", method: "POST", body: { businessId: "$business" } },
  { route: "meta/connections/start", method: "POST", body: { businessId: "$business", intent: { kind: "setup" } } },
  { route: "meta/connections/status", method: "GET", query: { businessId: "$business" } },
  { route: "meta/disconnect", method: "POST", body: { businessId: "$business" } },
  { route: "meta/managed/page", method: "GET", query: { attemptId: "$attempt" } , control: "attempt state lives in the meta_attempt_* SQL functions" },
  { route: "meta/managed/page", method: "POST", body: { attemptId: "$attempt", pageId: "123" } , control: "attempt state lives in the meta_attempt_* SQL functions" },
  { route: "meta/managed/provision", method: "POST", body: { attemptId: "$attempt" } , control: "attempt state lives in the meta_attempt_* SQL functions" },
  { route: "meta/tracking", method: "GET", query: { businessId: "$business" } , control: "website ads are closed for the test account" },
  { route: "meta/whatsapp", method: "GET", query: { businessId: "$business" } },
  { route: "payments/customer-balance", method: "GET", query: { businessId: "$business", campaignId: "$campaign" } },
  { route: "preferences", method: "GET", query: { businessId: "$business" } },
  { route: "preferences", method: "POST", body: { businessId: "$business", operation: "enable", expectedEpoch: 0 } },
  { route: "prospect/transfer", method: "POST", body: { businessId: "$business", ownerEmail: "someone@example.com" } , control: "only a sales prospect account may hand over" },
  { route: "prospect/transfer", method: "DELETE", body: { businessId: "$business" } , control: "only a sales prospect account may hand over" },
  { route: "results-card", method: "GET", query: { businessId: "$business" } },
  { route: "results-card", method: "POST", body: { businessId: "$business", event: "shown" } },
];

type Exempt = { kind: "secret" | "session-business" | "other-id"; reason: string; also?: string[] };
const EXEMPT: Record<string, Exempt> = {
  "cron/enforce-spend": { kind: "secret", reason: "cron: authenticated by CRON_SECRET, scans every business, takes no id from the caller" },
  "cron/owner-daily-results": { kind: "secret", reason: "cron: authenticated by CRON_SECRET, takes no id from the caller" },
  "cron/refresh-results": { kind: "secret", reason: "cron: authenticated by CRON_SECRET, takes no id from the caller" },
  "cron/sync-leads": { kind: "secret", reason: "cron: authenticated by CRON_SECRET, takes no id from the caller" },
  "internal/meta-traffic": { kind: "secret", reason: "operator endpoint: authenticated by a secret, not by a session" },
  "meta/oauth/callback": { kind: "secret", reason: "OAuth callback: the owner comes from the signed state cookie set at start, not from a request id" },
  "events": { kind: "session-business", reason: "browser beacon: the body has no ids; the business is the signer's own", also: ["src/lib/observability/client-events.ts"] },
  "leads/sync": { kind: "session-business", reason: "acts on the signed-in owner's own business; takes no id" },
  "campaigns/sync": { kind: "session-business", reason: "acts on the signed-in owner's own business; takes no id (only a Meta paging cursor)" },
  "spend-limits": { kind: "session-business", reason: "acts on the signed-in owner's own business; the body is the limits only (strict)" },
  "prospect/claim": { kind: "other-id", reason: "takes a business-transfer id, not a business/campaign/enquiry/creative/media id; the database function claims it only for the signed-in email" },
};

const API_ROOT = join(process.cwd(), "src/app/api");
function routeFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? routeFiles(path) : name === "route.ts" ? [path] : [];
  });
}
const ID_FIELD = /\b(business|campaign|lead|enquiry|media|creative|ad|draft|operation|attempt)Ids?\b/;
// A caller-supplied id: a path param, an id read from the query string, or an id field in a request schema.
const CALLER_ID = /\bcontext\.params\b|\{\s*params\s*\}|searchParams\.get\(\s*["'`]\w*Id\b|\b(business|campaign|lead|enquiry|media|creative|ad|draft|operation|attempt)Ids?\??\s*:\s*(z\.|unknown\b|uuid\b)/;
const files = routeFiles(API_ROOT).sort().map((file) => {
  const route = relative(API_ROOT, file).replace(/\/route\.ts$/, "");
  const source = readFileSync(file, "utf8");
  return { route, source, takesId: route.includes("[") || ID_FIELD.test(source) };
});
const loaders = import.meta.glob("/src/app/api/**/route.ts");
const load = (route: string) => loaders[`/src/app/api/${route}/route.ts`]() as Promise<Record<string, (req: Request, ctx: { params: Promise<Record<string, string>> }) => Promise<Response>>>;

const fill = (value: unknown, owner: Owner): unknown => {
  if (typeof value === "string") return value.replace(/\$(business|campaign|lead|creative|media|draft|operation|attempt|ad)\b/g, (_m, kind: string) => kind === "ad" ? META_AD[owner] : idOf(owner, kind as Kind));
  if (Array.isArray(value)) return value.map((item) => fill(item, owner));
  if (value && typeof value === "object") return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, fill(item, owner)]));
  return value;
};

async function call(row: Row, target: Owner): Promise<Response> {
  const url = new URL(`http://localhost/api/${row.route}`);
  for (const [key, value] of Object.entries(fill(row.query ?? {}, target) as Record<string, string>)) url.searchParams.set(key, value);
  const init: { method: string; headers: Record<string, string>; body?: string } = { method: row.method, headers: { "content-type": "application/json" } };
  if (row.body !== undefined) init.body = JSON.stringify(fill(row.body, target));
  const params = fill(row.params ?? {}, target) as Record<string, string>;
  const handler = (await load(row.route))[row.method];
  return handler(new NextRequest(url, init), { params: Promise.resolve(params) });
}

beforeEach(() => {
  seed();
  h.reads = []; h.writes = []; h.rpcs = []; h.outbound = []; h.storage = [];
  vi.stubGlobal("fetch", async (input: unknown) => { h.outbound.push(String(input instanceof Request ? input.url : input)); throw new Error("outbound call refused by the isolation test"); });
});

describe("route list", () => {
  it("covers every API route that takes an id (new ones need a ROUTES row or a named EXEMPT reason)", () => {
    const covered = new Set([...ROUTES.map((row) => row.route), ...Object.keys(EXEMPT)]);
    expect(files.filter((file) => file.takesId && !covered.has(file.route)).map((file) => file.route)).toEqual([]);
  });

  it("only lists routes that exist", () => {
    const known = new Set(files.map((file) => file.route));
    expect([...ROUTES.map((row) => row.route), ...Object.keys(EXEMPT)].filter((route) => !known.has(route))).toEqual([]);
  });

  it("a route is never both tabled and exempt", () => {
    expect(ROUTES.map((row) => row.route).filter((route) => route in EXEMPT)).toEqual([]);
  });

  it.each(Object.entries(EXEMPT))("%s: exempt (%#) and really takes no id from the caller", (route, exempt) => {
    expect(route).not.toContain("[");
    const sources = [files.find((file) => file.route === route)!.source, ...(exempt.also ?? []).map((path) => readFileSync(join(process.cwd(), path), "utf8"))];
    for (const source of sources) {
      expect(source).not.toMatch(CALLER_ID);
      if (exempt.kind === "secret") expect(files.find((file) => file.route === route)!.source).toMatch(/CRON_SECRET|isCronAuthorized|INTERNAL|secret|state/i);
    }
  });
});

describe.each(ROUTES)("$method /api/$route", (row) => {
  it("owner A naming owner B's ids: 403/404, no B data returned, no B row written, nothing outbound", async () => {
    h.user = { id: "owner-A", email: "a@example.com" };
    const response = await call(row, "B");
    const text = await response.text();
    if (!row.ignoresForeignId) expect([403, 404], `${response.status} ${text.slice(0, 200)} ${JSON.stringify(h.reads)}`).toContain(response.status);
    expect(text).not.toContain(SECRET);
    expect(h.writes.filter((write) => write.affected.some((item) => item.__owner === "B") || (write.op !== "update" && write.op !== "delete" && mentions(write.payload)))).toEqual([]);
    // A function that names B's id must run as the signed-in owner (their session or their id as an argument), so the database can refuse it.
    expect(h.rpcs.filter((rpc) => mentions(rpc.args) && rpc.client !== "user" && !JSON.stringify(rpc.args).includes(h.user!.id))).toEqual([]);
    expect(h.storage.filter((entry) => mentions(entry))).toEqual([]);
    if (!row.ignoresForeignId) expect(h.outbound).toEqual([]);
  });

  // Control: the same request with owner A's own ids must get past the ownership gate, so the 403/404 above is not a bad body.
  it("owner A naming A's own ids: not refused as 401/403/404", async () => {
    h.user = { id: "owner-A", email: "a@example.com" };
    if (row.control) return;
    // A handler that throws on its own row got past the gate; the fake's thin rows can fail later validation.
    const response = await call(row, "A").catch(() => null);
    if (response) expect([401, 403, 404], `${response.status} ${(await response.text()).slice(0, 200)}`).not.toContain(response.status);
  });

  it("signed out: 401", async () => {
    h.user = null;
    const response = await call(row, "B");
    expect(response.status, await response.text()).toBe(401);
    expect(h.writes).toEqual([]);
    expect(h.outbound).toEqual([]);
  });
});
