import { createHash } from "node:crypto";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { runPreflight } from "@/lib/campaign/preflight";
import { campaignWhatsAppMessage } from "@/lib/campaign/campaign-whatsapp-message";
import type { DraftInput } from "@/lib/campaign/connect-contracts";

vi.mock("@/lib/media/config", () => ({ mediaUploadsEnabled: () => false, mediaVideoEnabled: () => false }));
vi.mock("@/lib/media/pilot", () => ({ mediaPilotEnabled: () => false }));

const mocks = vi.hoisted(() => ({
  getUser: vi.fn(),
  requireOwnedBusiness: vi.fn(),
  getConnectionStatus: vi.fn(),
  withMetaConnection: vi.fn(),
  rpc: vi.fn(),
  metaClientForBusiness: vi.fn(),
  draftRow: null as Record<string, unknown> | null,
  learnings: [] as Record<string, unknown>[],
  existingOperation: null as Record<string, unknown> | null,
  creativeReads: 0,
  changeCreativeBeforeExecution: false,
  refuseExclusions: false,
  whatsappTemplate: null as unknown,
  description: null as string | null,
  mediaAssetId: null as string | null,
  submittedCreative: vi.fn(),
}));

const businessId = "b123b123-b123-4123-8123-b123b123b123";
const userId = "a123a123-a123-4123-8123-a123a123a123";
const draftId = "d123d123-d123-4123-8123-d123d123d123";
const creativeId = "c123c123-c123-4123-8123-c123c123c123";
const operationId = "f123f123-f123-4123-8123-f123f123f123";
const connectionGeneration = 4;
const idempotencyKey = "idem-1234";

const draftInput: DraftInput = {
  businessId,
  name: "Local leads",
  goal: "Generate qualified leads",
  mode: "manual",
  creativeIds: [creativeId],
  dailyBudgetRupees: 500,
  leadFormId: "form-1",
  targeting: {
    location: {
      mode: "manual",
      included: [{ key: "jaipur", name: "Jaipur", type: "city" }],
      excluded: [],
    },
    age: { mode: "manual", min: 25, max: 55 },
    audience: { interestNames: ["Solar energy"], rationale: "Test solar interest." },
  },
  abTest: false,
};

function draftRow(overrides: Record<string, unknown> = {}) {
  return {
    id: draftId,
    business_id: businessId,
    owner_id: userId,
    version: 1,
    input: draftInput,
    expires_at: "2099-09-14T10:00:00.000Z",
    created_at: "2026-09-07T10:00:00.000Z",
    updated_at: "2026-09-07T10:00:00.000Z",
    ...overrides,
  };
}

function operationRow(overrides: Record<string, unknown> = {}) {
  return {
    id: operationId,
    business_id: businessId,
    draft_id: draftId,
    campaign_id: null,
    draft_version: 1,
    connection_generation: connectionGeneration,
    kind: "campaign_create",
    idempotency_key: idempotencyKey,
    request_hash: requestHash(),
    state: "running",
    phase: "campaign",
    lease_until: "2099-09-07T10:01:00.000Z",
    attempt_count: 1,
    payload: {},
    result: null,
    external_ids: [],
    sanitized_error: null,
    created_at: "2026-09-07T10:00:00.000Z",
    updated_at: "2026-09-07T10:00:00.000Z",
    ...overrides,
  };
}

function requestHash(): string {
  const planHash = reviewPlanHash();
  return createHash("sha256").update(JSON.stringify({
    businessId,
    draftId,
    draftVersion: 1,
    planHash,
    connectionGeneration,
    idempotencyKey,
  })).digest("hex");
}

function reviewPlanHash(): string {
  let payload = "";
  const input = (mocks.draftRow?.input ?? draftInput) as DraftInput;
  runPreflight({
    draft: input,
    whatsappNumber: input.destination === "whatsapp" ? "+919876543210" : null,
    whatsappNumberSource: input.destination === "whatsapp" ? "page" : undefined,
    // #2452: every message is in the hash, so this builds it from the same business and ad rows the route reads.
    whatsappMessage: input.destination === "whatsapp" ? campaignWhatsAppMessage({
      draft: input, business: { name: "Solaride", locations: ["Jaipur"], offers: [], whatsapp_template: mocks.whatsappTemplate },
      creatives: [{ headline: "Headline", primary_text: "Message", generation: { concept: { description: mocks.description } } }],
    }) : null,
    draftId,
    draftVersion: 1,
    connection: {
      generation: connectionGeneration,
      selected: {
        metaBusinessId: null,
        adAccountId: "act_1",
        accountName: "Account",
        pageId: "page_1",
        pageName: "Page",
        currency: "INR",
        timezoneName: "Asia/Kolkata",
      },
      canCreatePaused: true,
    },
    creatives: [{ id: creativeId, businessId, approved: true, imageUrl: "https://example.com/ad.png", headline: "Headline", primaryText: "Message", cta: "Learn More", description: mocks.description }],
    form: { id: "form-1", businessId, active: true },
    geo: { resolvedAreaLabel: "Jaipur", unresolvedNames: [], explicitlyNationwide: false, location: { cities: [{ key: "jaipur", radius: 25, distance_unit: "kilometer" }] }, audienceInterests: [{ id: "12345", name: "Solar energy" }] },
    hash: (value) => { payload = value; return "0".repeat(64); },
  });
  return createHash("sha256").update(payload).digest("hex");
}

function post(body: unknown): Request {
  return new Request("http://localhost/api/campaigns/create", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

function operationSuccessRow() {
  return operationRow({
    state: "succeeded",
    phase: "complete",
    campaign_id: "11111111-1111-4111-8111-111111111111",
    lease_until: null,
    external_ids: ["meta-campaign-1", "meta-adset-1", "meta-ad-1"],
  });
}

vi.mock("@/lib/campaign/trusted-write", () => ({
  saveCampaign: async () => ({ data: { id: "11111111-1111-4111-8111-111111111111" }, error: null }),
}));
vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({
    auth: { getUser: mocks.getUser },
    from: (table: string) => {
      if (table === "campaign_drafts") {
        return {
          select: () => ({
            eq: () => ({
              eq: () => ({
                eq: () => ({ maybeSingle: async () => ({ data: mocks.draftRow ?? draftRow(), error: null }) }),
              }),
            }),
          }),
        };
      }
      if (table === "campaign_operations") {
        return {
          select: () => ({
            eq: () => ({
              eq: () => ({
                  eq: () => ({ maybeSingle: async () => ({ data: mocks.existingOperation, error: null }) }),
              }),
            }),
          }),
          update: () => ({
            eq: () => ({
              eq: () => ({
                select: () => ({ maybeSingle: async () => ({ data: operationRow({ state: "needs_reconciliation", phase: "reconcile", lease_until: null, sanitized_error: "unknown outcome" }), error: null }) }),
              }),
            }),
          }),
        };
      }
      if (table === "creatives") {
        const creativeData = { data: [{ id: creativeId, business_id: businessId, status: "approved", image_url: "https://example.com/ad.png", headline: "Headline", primary_text: "Message", cta: "Learn More", generation: { concept: { description: mocks.description } }, media_asset_id: mocks.mediaAssetId, updated_at: "2026-11-03T10:00:00.123456+00:00" }], error: null };
        mocks.creativeReads++;
        if (mocks.changeCreativeBeforeExecution && mocks.creativeReads > 1) creativeData.data[0].primary_text = "Unreviewed copy";
        type CreativeResult = { data: typeof creativeData.data; error: null };
        type CreativeQuery = Promise<CreativeResult> & { eq: () => CreativeQuery };
        const creativeResult = (): CreativeQuery => ({
          eq: () => creativeResult(),
          then: (onfulfilled, onrejected) => Promise.resolve(creativeData).then(onfulfilled, onrejected),
        } as CreativeQuery);
        return {
          select: () => ({
            in: () => creativeResult(),
          }),
        };
      }
      if (table === "media_assets") {
        const asset = { id: mocks.mediaAssetId, business_id: businessId, kind: "image", status: "ready", deleted_at: null, path: "fixture/image.png", source: "upload" };
        const assets = { data: [asset], error: null };
        return {
          select: () => ({
            eq: () => ({ eq: () => ({ maybeSingle: async () => ({ data: asset, error: null }) }) }),
            in: () => ({ eq: async () => assets }),
          }),
        };
      }
      if (table === "businesses") {
        return {
          select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: { name: "Solaride", website: "https://example.com", locations: ["Jaipur"], offers: [], whatsapp_template: mocks.whatsappTemplate }, error: null }) }) }),
        };
      }
      if (table === "campaign_learnings") {
        return { upsert: async (row: Record<string, unknown>) => { mocks.learnings.push(row); return { error: null }; } };
      }
      if (table === "campaigns") {
        return {
          insert: () => ({ select: () => ({ single: async () => ({ data: { id: "11111111-1111-4111-8111-111111111111" }, error: null }) }) }),
        };
      }
      return {};
    },
    rpc: mocks.rpc,
  }),
}));

vi.mock("@/lib/supabase/admin", async () => {
  const { createClient } = await import("@/lib/supabase/server");
  const client = await createClient();
  return { createAdminClient: vi.fn(() => client) };
});

vi.mock("@/lib/meta/connection-access", () => ({
  ConnectionAccessError: class ConnectionAccessError extends Error { code = "UNAVAILABLE"; },
  requireOwnedBusiness: mocks.requireOwnedBusiness,
  getConnectionStatus: mocks.getConnectionStatus,
  withMetaConnection: mocks.withMetaConnection,
}));
vi.mock("@/lib/meta/credentials", () => ({ metaClientForBusiness: mocks.metaClientForBusiness }));
vi.mock("@/lib/audit", () => ({ logEvent: vi.fn() }));
// #784: the owner's own photo needs a rights confirmation; its own tests live in media-consent.test.ts.
vi.mock("@/lib/media/consent", async (importOriginal) => ({ ...(await importOriginal<typeof import("@/lib/media/consent")>()), hasCurrentMediaConsent: async () => true }));
// #253's bindings have their own tests (whatsapp-bindings.test.ts); here the number is already bound.
vi.mock("@/lib/meta/whatsapp-bindings", () => ({
  boundWhatsAppNumbers: async () => ["+919876543210"],
  whatsappNumberForBusiness: async (
    _businessId: string,
    meta: { getWhatsAppNumber: (requested: string | null, bound: string[]) => Promise<string | null> },
    requested: string | null,
    options?: { source?: "page" | "business"; choiceId?: string; onBind?: () => void },
  ) => {
    const number = await meta.getWhatsAppNumber(requested, ["+919876543210"]);
    return number ? { number, source: options?.source ?? "page" } : null;
  },
}));

beforeEach(() => {
  vi.clearAllMocks();
  mocks.draftRow = null;
  mocks.existingOperation = null;
  mocks.creativeReads = 0;
  mocks.changeCreativeBeforeExecution = false;
  mocks.refuseExclusions = false;
  mocks.whatsappTemplate = null;
  mocks.description = null;
  mocks.mediaAssetId = null;
  mocks.getUser.mockResolvedValue({ data: { user: { id: userId } } });
  mocks.requireOwnedBusiness.mockResolvedValue({ businessId, userId });
  mocks.getConnectionStatus.mockResolvedValue({
    generation: connectionGeneration,
    selected: { metaBusinessId: null, adAccountId: "act_1", accountName: "Account", pageId: "page_1", pageName: "Page", currency: "INR", timezoneName: "Asia/Kolkata" },
    capabilities: { canCreatePaused: { state: "available", blockers: [] } },
  });
  mocks.withMetaConnection.mockImplementation(async (_context, _options, execute) =>
      execute({
        readActiveLeadForm: vi.fn().mockResolvedValue({ id: "form-1", name: "Leads", status: "ACTIVE" }),
        resolveGeoTargeting: vi.fn().mockResolvedValue({ targeting: {}, matched: [{ label: "Jaipur" }], unresolved: [] }),
        resolveAudienceInterests: vi.fn().mockResolvedValue({ interests: [{ id: "12345", name: "Solar energy" }], unresolved: [] }),
        createLeadCampaign: vi.fn().mockImplementation(async (params: { onCheckpoint?: (event: { phase: "campaign" | "adset" | "creative" | "ad"; externalId: string }) => Promise<void> }) => {
          mocks.submittedCreative(params);
          if (mocks.refuseExclusions) throw new (await import("@/lib/meta/service-area")).TargetingExclusionsMissingError();
          await params.onCheckpoint?.({ phase: "campaign", externalId: "meta-campaign-1" });
          await params.onCheckpoint?.({ phase: "adset", externalId: "meta-adset-1" });
          await params.onCheckpoint?.({ phase: "ad", externalId: "meta-ad-1" });
          return { campaignId: "meta-campaign-1", adSetId: "meta-adset-1", adSetIds: ["meta-adset-1"], adIds: ["meta-ad-1"], destination: "instant_form" };
        }),
      }, { generation: connectionGeneration, selected: { metaBusinessId: null, adAccountId: "act_1", accountName: "Account", pageId: "page_1", pageName: "Page", currency: "INR", timezoneName: "Asia/Kolkata" }, capabilities: { canCreatePaused: { state: "available", blockers: [] } } }),
  );
  mocks.rpc.mockImplementation(async (name: string, args: { p_operation_id: string }) => {
    if (name === "claim_campaign_operation") return { data: [operationRow({ id: args.p_operation_id })], error: null };
    if (name === "checkpoint_campaign_operation") return { data: [operationRow()], error: null };
    if (name === "finish_campaign_operation") return { data: [operationSuccessRow()], error: null };
    if (name === "fail_campaign_operation") return { data: [operationRow({ state: "failed", lease_until: null })], error: null };
    return { data: [], error: null };
  });
});

describe("durable campaign create route", () => {
  it("queues worker-mode execution without mutating Meta in the HTTP request", async () => {
    vi.stubEnv("CAMPAIGN_EXECUTION_MODE", "worker");
    try {
      mocks.rpc.mockResolvedValue({ data: [operationRow({ state: "pending" })], error: null });
      const { POST } = await import("@/app/api/campaigns/create/route");
      const response = await POST(post({ businessId, draftId, draftVersion: 1, planHash: reviewPlanHash(), connectionGeneration, idempotencyKey }));
      expect(response.status).toBe(202);
      expect((await response.json()).data.state).toBe("pending");
      expect(mocks.rpc).toHaveBeenCalledWith("enqueue_campaign_operation", expect.any(Object));
      expect(mocks.submittedCreative).not.toHaveBeenCalled();
    } finally { vi.unstubAllEnvs(); }
  });

  it("never falls back to inline mutations if the worker queue is unavailable", async () => {
    vi.stubEnv("CAMPAIGN_EXECUTION_MODE", "worker");
    try {
      mocks.rpc.mockResolvedValue({ data: null, error: { message: "offline" } });
      const { POST } = await import("@/app/api/campaigns/create/route");
      const response = await POST(post({ businessId, draftId, draftVersion: 1, planHash: reviewPlanHash(), connectionGeneration, idempotencyKey }));
      expect(response.status).toBe(503);
      expect(mocks.submittedCreative).not.toHaveBeenCalled();
    } finally { vi.unstubAllEnvs(); }
  });

  // #2688: launch recomputes Review, so an outside account's website draft stops there, before any claim or Meta call.
  it("refuses a website draft from an outside account with no claim and no Meta call", async () => {
    mocks.draftRow = draftRow({ input: { ...draftInput, destination: "website", leadFormId: null } });
    const { POST } = await import("@/app/api/campaigns/create/route");
    const response = await POST(post({ businessId, draftId, draftVersion: 1, planHash: reviewPlanHash(), connectionGeneration, idempotencyKey }));
    expect(response.status).toBe(403);
    expect((await response.json()).error.message).toBe("Website ads aren't open yet. Choose WhatsApp chat or a lead form.");
    expect(mocks.rpc).not.toHaveBeenCalled();
    expect(mocks.withMetaConnection).not.toHaveBeenCalled();
    expect(mocks.submittedCreative).not.toHaveBeenCalled();
  });

  it("submits the saved and reviewed description to Meta", async () => {
    mocks.description = "Discuss your rooftop plans.";
    const { POST } = await import("@/app/api/campaigns/create/route");
    const response = await POST(post({ businessId, draftId, draftVersion: 1, planHash: reviewPlanHash(), connectionGeneration, idempotencyKey }));
    expect((await response.json()).data.state).toBe("succeeded");
    expect(mocks.submittedCreative).toHaveBeenCalledWith(expect.objectContaining({
      creatives: [expect.objectContaining({ description: mocks.description })],
    }));
  });

  it("#840: a business's saved WhatsApp message is what the launch sends, and the ledger says so", async () => {
    mocks.whatsappTemplate = { greeting: "Hi! Thanks for messaging Solaride. This is your first step in getting free electricity.", opening: { kind: "prefill", prefill: "Can I get more info on this", callButton: true }, language: "en" };
    mocks.learnings = [];
    mocks.draftRow = draftRow({ input: { ...draftInput, destination: "whatsapp", leadFormId: null } });
    const create = vi.fn().mockResolvedValue({ campaignId: "meta-campaign-1", adSetId: "meta-adset-1", adSetIds: ["meta-adset-1"], adIds: ["meta-ad-1"], destination: "whatsapp" });
    mocks.withMetaConnection.mockImplementation(async (_context, _options, execute) => execute({ getWhatsAppNumber: async () => "+919876543210", createLeadCampaign: create, readActiveLeadForm: vi.fn(), resolveGeoTargeting: vi.fn(), resolveAudienceInterests: async () => ({ interests: [{ id: "12345", name: "Solar energy" }], unresolved: [] }) }, await mocks.getConnectionStatus()));
    const { POST: preflight } = await import("@/app/api/campaigns/preflight/route");
    const reviewed = await (await preflight(post({ businessId, draftId, draftVersion: 1 }))).json();
    const { POST } = await import("@/app/api/campaigns/create/route");
    expect((await POST(post({ businessId, draftId, draftVersion: 1, planHash: reviewed.data.planHash, connectionGeneration, idempotencyKey }))).status).toBe(200);
    expect(create).toHaveBeenCalledWith(expect.objectContaining({ whatsappGreeting: {
      greeting: "Hi! Thanks for messaging Solaride. This is your first step in getting free electricity.", autofill: "Can I get more info on this", callButton: true } }));
    expect(mocks.learnings).toEqual([expect.objectContaining({ snapshot: expect.objectContaining({ whatsapp: expect.objectContaining({ button: "call", source: "saved", prefill: "Can I get more info on this" }) }) })]);
  });

  it("#840: this campaign's edited message wins over the saved one, is in the plan hash, and the ledger says 'edited'", async () => {
    mocks.whatsappTemplate = { greeting: "Hi! Thanks for messaging Solaride. This is your first step in getting free electricity.", opening: { kind: "prefill", prefill: "Can I get more info on this", callButton: true }, language: "en" };
    mocks.learnings = [];
    const edited = { greeting: "Namaste! Solaride here.", opening: { kind: "ice_breakers" as const, questions: ["Price for my home", "Book a site visit"] }, language: "hinglish" as const };
    mocks.draftRow = draftRow({ input: { ...draftInput, destination: "whatsapp", leadFormId: null, whatsappMessage: edited } });
    const create = vi.fn().mockResolvedValue({ campaignId: "meta-campaign-1", adSetId: "meta-adset-1", adSetIds: ["meta-adset-1"], adIds: ["meta-ad-1"], destination: "whatsapp" });
    mocks.withMetaConnection.mockImplementation(async (_context, _options, execute) => execute({ getWhatsAppNumber: async () => "+919876543210", createLeadCampaign: create, readActiveLeadForm: vi.fn(), resolveGeoTargeting: vi.fn(), resolveAudienceInterests: async () => ({ interests: [{ id: "12345", name: "Solar energy" }], unresolved: [] }) }, await mocks.getConnectionStatus()));
    const { POST: preflight } = await import("@/app/api/campaigns/preflight/route");
    const reviewed = await (await preflight(post({ businessId, draftId, draftVersion: 1 }))).json();
    expect(reviewed.data.whatsappMessage).toEqual({ source: "edited", language: "hinglish", greeting: "Namaste! Solaride here.", autofill: "", iceBreakers: ["Price for my home", "Book a site visit"] });
    const savedOnly = { ...mocks.draftRow };
    mocks.draftRow = draftRow({ input: { ...draftInput, destination: "whatsapp", leadFormId: null } });
    expect(reviewPlanHash()).not.toBe(reviewed.data.planHash);
    mocks.draftRow = savedOnly;
    const { POST } = await import("@/app/api/campaigns/create/route");
    expect((await POST(post({ businessId, draftId, draftVersion: 1, planHash: reviewed.data.planHash, connectionGeneration, idempotencyKey }))).status).toBe(200);
    expect(create).toHaveBeenCalledWith(expect.objectContaining({ whatsappGreeting: { greeting: "Namaste! Solaride here.", autofill: "", iceBreakers: ["Price for my home", "Book a site visit"] } }));
    expect(mocks.learnings).toEqual([expect.objectContaining({ snapshot: expect.objectContaining({ whatsapp: expect.objectContaining({ source: "edited" }) }) })]);
  });

  it("#840: a claim in this campaign's edited message blocks Review, with a fix that opens the message", async () => {
    mocks.draftRow = draftRow({ input: { ...draftInput, destination: "whatsapp", leadFormId: null, whatsappMessage: { greeting: "Guaranteed subsidy for every home!", opening: { kind: "prefill", prefill: "Tell me more", callButton: false }, language: "en" } } });
    mocks.withMetaConnection.mockImplementation(async (_context, _options, execute) => execute({ getWhatsAppNumber: async () => "+919876543210", createLeadCampaign: vi.fn(), readActiveLeadForm: vi.fn(), resolveGeoTargeting: vi.fn(), resolveAudienceInterests: async () => ({ interests: [{ id: "12345", name: "Solar energy" }], unresolved: [] }) }, await mocks.getConnectionStatus()));
    const { POST: preflight } = await import("@/app/api/campaigns/preflight/route");
    const reviewed = await (await preflight(post({ businessId, draftId, draftVersion: 1 }))).json();
    expect(reviewed.data.canCreatePaused).toBe(false);
    expect(reviewed.data.blockers).toEqual([expect.objectContaining({ reason: "REVIEW_WHATSAPP_MESSAGE", message: expect.stringMatching(/^Your WhatsApp message: .*[Gg]uaranteed/) })]);
  });

  it("#681: when Meta's WhatsApp read fails, Review and Send say try again (retryable 503), never 'link your number', and nothing is sent", async () => {
    mocks.draftRow = draftRow({ input: { ...draftInput, destination: "whatsapp", leadFormId: null } });
    const create = vi.fn();
    mocks.withMetaConnection.mockImplementation(async (_context, _options, execute) => execute({ getWhatsAppNumber: async () => { throw new Error("Meta request failed (500)."); }, createLeadCampaign: create, readActiveLeadForm: vi.fn(), resolveGeoTargeting: vi.fn(), resolveAudienceInterests: async () => ({ interests: [{ id: "12345", name: "Solar energy" }], unresolved: [] }) }, await mocks.getConnectionStatus()));
    const { POST: preflight } = await import("@/app/api/campaigns/preflight/route");
    const reviewed = await preflight(post({ businessId, draftId, draftVersion: 1 }));
    expect(reviewed.status).toBe(503);
    expect((await reviewed.json()).error).toMatchObject({ code: "UNAVAILABLE", retryable: true, message: expect.stringMatching(/Try again in a minute/) });
    const { POST } = await import("@/app/api/campaigns/create/route");
    const response = await POST(post({ businessId, draftId, draftVersion: 1, planHash: reviewPlanHash(), connectionGeneration, idempotencyKey }));
    expect(response.status).toBe(503);
    expect((await response.json()).error).toMatchObject({ code: "UNAVAILABLE", retryable: true, message: expect.stringMatching(/Nothing was sent to Meta/) });
    expect(create).not.toHaveBeenCalled();
    expect(mocks.rpc).not.toHaveBeenCalled();
  });

  it("sends the campaign's chosen WhatsApp language (#493)", async () => {
    mocks.draftRow = draftRow({ input: { ...draftInput, destination: "whatsapp", leadFormId: null, whatsappLanguage: "hinglish" } });
    const create = vi.fn().mockResolvedValue({ campaignId: "meta-campaign-1", adSetId: "meta-adset-1", adSetIds: ["meta-adset-1"], adIds: ["meta-ad-1"], destination: "whatsapp" });
    mocks.withMetaConnection.mockImplementation(async (_context, _options, execute) => execute({ getWhatsAppNumber: async () => "+919876543210", createLeadCampaign: create, readActiveLeadForm: vi.fn(), resolveGeoTargeting: vi.fn(), resolveAudienceInterests: async () => ({ interests: [{ id: "12345", name: "Solar energy" }], unresolved: [] }) }, await mocks.getConnectionStatus()));
    const { POST: preflight } = await import("@/app/api/campaigns/preflight/route");
    const reviewed = await (await preflight(post({ businessId, draftId, draftVersion: 1 }))).json();
    const { POST } = await import("@/app/api/campaigns/create/route");
    expect((await POST(post({ businessId, draftId, draftVersion: 1, planHash: reviewed.data.planHash, connectionGeneration, idempotencyKey }))).status).toBe(200);
    expect(create).toHaveBeenCalledWith(expect.objectContaining({
      whatsappGreeting: expect.objectContaining({ autofill: "Namaste, mujhe Jaipur mein Solaride ke baare mein jaankari chahiye." }) }));
  });

  it.each(["valid", "forged", "changed number", "missing number"])("checks the WhatsApp review before creation: %s", async (scenario) => {
    mocks.learnings = [];
    // #789: the ad was made from a library photo.
    mocks.mediaAssetId = "e123e123-e123-4123-8123-e123e123e123";
    mocks.draftRow = draftRow({ input: { ...draftInput, destination: "whatsapp", leadFormId: null, targeting: { ...draftInput.targeting, gender: "women" } } });
    // #672: like the real client, report the payloads sent and the creative each ad runs on.
    const create = vi.fn().mockImplementation(async (params: { onPlanned?: (plan: { adSets: Record<string, string>[]; creatives: Record<string, string>[] }) => void }) => {
      params.onPlanned?.({ adSets: [{ targeting: JSON.stringify({ targeting_automation: { advantage_audience: 1 } }) }], creatives: [] });
      return { campaignId: "meta-campaign-1", adSetId: "meta-adset-1", adSetIds: ["meta-adset-1"], adIds: ["meta-ad-1"], destination: "whatsapp", creativeIds: ["meta-creative-1"] };
    });
    const forms = vi.fn().mockRejectedValue(new Error("WhatsApp must not load forms"));
    let whatsappNumber: string | null = "+919876543210";
    mocks.withMetaConnection.mockImplementation(async (_context, _options, execute) => execute({ getWhatsAppNumber: async () => whatsappNumber, createLeadCampaign: create, readActiveLeadForm: forms, resolveGeoTargeting: vi.fn(), resolveAudienceInterests: async () => ({ interests: [{ id: "12345", name: "Solar energy" }], unresolved: [] }) }, await mocks.getConnectionStatus()));
    const { POST: preflight } = await import("@/app/api/campaigns/preflight/route");
    const reviewed = await (await preflight(post({ businessId, draftId, draftVersion: 1 }))).json();
    expect(reviewed.data).toMatchObject({ canCreatePaused: true, planHash: expect.any(String), whatsappNumber: "+919876543210" });
    if (scenario === "changed number") whatsappNumber = "+919876543211";
    if (scenario === "missing number") whatsappNumber = null;
    const { POST } = await import("@/app/api/campaigns/create/route");
    const response = await POST(post({ businessId, draftId, draftVersion: 1, planHash: scenario === "forged" ? "a".repeat(64) : reviewed.data.planHash, connectionGeneration, idempotencyKey }));
    if (scenario === "valid") {
      expect(response.status).toBe(200);
      expect((await response.json()).data.state).toBe("succeeded");
      expect(create).toHaveBeenCalledOnce();
      expect(create).toHaveBeenCalledWith(expect.objectContaining({ destination: "whatsapp", whatsappNumber, boundWhatsAppNumbers: ["+919876543210"], leadFormId: undefined, gender: "women",
        // #493: one targeted city (the manual "Jaipur" place) is named in the one-tap ask.
        whatsappGreeting: { autofill: "Hi! I'd like to know more about Solaride in Jaipur.", greeting: expect.stringContaining("Solaride") } }));
      // #588: the learning ledger records exactly what this launch sent.
      expect(mocks.learnings).toEqual([expect.objectContaining({ campaign_id: "11111111-1111-4111-8111-111111111111", business_id: businessId,
        snapshot: expect.objectContaining({ destination: "whatsapp", objective: "OUTCOME_ENGAGEMENT", formats: ["4:5"],
          whatsapp: expect.objectContaining({ prefill: "Hi! I'd like to know more about Solaride in Jaipur." }),
          audience: expect.objectContaining({ areas: ["Jaipur"], gender: "women", advantageAudience: 1 }),
          version: 3, metaCreativeIds: ["meta-creative-1"], cap: null,
          media: [{ mediaAssetId: mocks.mediaAssetId, kind: "image", source: "upload" }],
          creatives: [expect.objectContaining({ id: creativeId, mediaAssetId: mocks.mediaAssetId })] }) })]);
    } else {
      expect(response.status).toBeGreaterThanOrEqual(400);
      expect(create).not.toHaveBeenCalled();
      expect(mocks.rpc).not.toHaveBeenCalled();
    }
    expect(forms).not.toHaveBeenCalled();
  });

  it("accepts the exact hash returned by the preflight HTTP endpoint", async () => {
    const { POST: review } = await import("@/app/api/campaigns/preflight/route");
    const reviewResponse = await review(post({ businessId, draftId, draftVersion: 1 }));
    const reviewed = await reviewResponse.json();
    expect(reviewResponse.status).toBe(200);
    expect(reviewed.data.canCreatePaused).toBe(true);
    expect(reviewed.requestId).toBe(reviewResponse.headers.get("X-Request-Id"));
    const { POST } = await import("@/app/api/campaigns/create/route");
    const response = await POST(post({ businessId, draftId, draftVersion: 1, planHash: reviewed.data.planHash, connectionGeneration, idempotencyKey }));
    expect((await response.json()).data.state).toBe("succeeded");
  });

  it("rejects creative content changed after preflight without a Meta mutation", async () => {
    mocks.changeCreativeBeforeExecution = true;
    const { POST } = await import("@/app/api/campaigns/create/route");
    const response = await POST(post({ businessId, draftId, draftVersion: 1, planHash: reviewPlanHash(), connectionGeneration, idempotencyKey }));
    expect((await response.json()).data.state).toBe("failed");
    expect(mocks.creativeReads).toBe(2);
    expect(mocks.rpc).toHaveBeenCalledWith("fail_campaign_operation", expect.any(Object));
    expect(mocks.rpc).not.toHaveBeenCalledWith("checkpoint_campaign_operation", expect.any(Object));
    expect(mocks.rpc).not.toHaveBeenCalledWith("finish_campaign_operation", expect.any(Object));
  });

  it("#741: an exclusions refusal before any Meta POST ends failed (retryable), never needs_reconciliation", async () => {
    mocks.refuseExclusions = true;
    const { POST } = await import("@/app/api/campaigns/create/route");
    const response = await POST(post({ businessId, draftId, draftVersion: 1, planHash: reviewPlanHash(), connectionGeneration, idempotencyKey }));
    expect((await response.json()).data.state).toBe("failed");
    expect(mocks.rpc).toHaveBeenCalledWith("fail_campaign_operation", expect.objectContaining({ p_state: "failed", p_external_ids: [] }));
    expect(mocks.rpc).not.toHaveBeenCalledWith("fail_campaign_operation", expect.objectContaining({ p_state: "needs_reconciliation" }));
  });

  it("claims, checkpoints, saves a bound paused campaign, and finishes", async () => {
    const { POST } = await import("@/app/api/campaigns/create/route");
    const response = await POST(post({ businessId, draftId, draftVersion: 1, planHash: reviewPlanHash(), connectionGeneration, idempotencyKey }));
    const body = await response.json();
    console.log("durable trace", body, mocks.rpc.mock.calls.map(([name]) => name), mocks.withMetaConnection.mock.calls.length);

    expect(response.status).toBe(200);
    expect(body.ok).toBe(true);
    expect(body.data).toMatchObject({ state: "succeeded", campaignId: "11111111-1111-4111-8111-111111111111" });
    expect(mocks.rpc).toHaveBeenCalledWith("claim_campaign_operation", expect.any(Object));
    expect(mocks.rpc).toHaveBeenCalledWith("finish_campaign_operation", expect.any(Object));
    expect(mocks.metaClientForBusiness).not.toHaveBeenCalled();
  });

  it("replays a succeeded idempotency key without another Meta mutation", async () => {
    mocks.existingOperation = operationSuccessRow();
    const { POST } = await import("@/app/api/campaigns/create/route");
    const response = await POST(post({ businessId, draftId, draftVersion: 1, planHash: reviewPlanHash(), connectionGeneration, idempotencyKey }));

    expect(response.status).toBe(200);
    expect(mocks.withMetaConnection).not.toHaveBeenCalled();
  });

  it("rejects a stale draft before operation claim", async () => {
    mocks.draftRow = draftRow({ version: 2 });
    const { POST } = await import("@/app/api/campaigns/create/route");
    const response = await POST(post({ businessId, draftId, draftVersion: 1, planHash: reviewPlanHash(), connectionGeneration, idempotencyKey }));

    expect(response.status).toBe(409);
    expect(mocks.rpc).not.toHaveBeenCalled();
    expect(mocks.withMetaConnection).not.toHaveBeenCalled();
  });

  it("returns reconciliation instead of false success when checkpointing loses the lease", async () => {
    mocks.rpc.mockImplementation(async (name: string, args: { p_operation_id: string }) => {
      if (name === "claim_campaign_operation") return { data: [operationRow({ id: args.p_operation_id })], error: null };
      if (name === "checkpoint_campaign_operation") return { data: [], error: null };
      return { data: [], error: null };
    });
    const { POST } = await import("@/app/api/campaigns/create/route");
    const response = await POST(post({ businessId, draftId, draftVersion: 1, planHash: reviewPlanHash(), connectionGeneration, idempotencyKey }));
    const body = await response.json();

    expect(response.status).toBe(202);
    expect(body.data.state).toBe("needs_reconciliation");
    expect(mocks.withMetaConnection).toHaveBeenCalled();
  });
});
