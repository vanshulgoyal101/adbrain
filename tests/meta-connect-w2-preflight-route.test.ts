import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/media/config", () => ({ mediaUploadsEnabled: () => false, mediaVideoEnabled: () => false }));
vi.mock("@/lib/media/pilot", () => ({ mediaPilotEnabled: () => false }));

const mocks = vi.hoisted(() => ({
  getUser: vi.fn(),
  requireOwnedBusiness: vi.fn(),
  getConnectionStatus: vi.fn(),
  withMetaConnection: vi.fn(),
  metaClientForBusiness: vi.fn(),
  record: vi.fn(),
  draft: null as Record<string, unknown> | null,
}));

const businessId = "b123b123-b123-4123-8123-b123b123b123";
const draftId = "d123d123-d123-4123-8123-d123d123d123";
const creativeId = "c123c123-c123-4123-8123-c123c123c123";
const userId = "a123a123-a123-4123-8123-a123a123a123";

const draftRow = {
  id: draftId,
  business_id: businessId,
  owner_id: userId,
  version: 1,
  input: {
    businessId,
    name: "Campaign",
    goal: "Leads",
    mode: "manual",
    creativeIds: [creativeId],
    dailyBudgetRupees: 500,
    leadFormId: "form-1",
    targeting: { age: { mode: "manual", min: 18, max: 65 } },
    abTest: false,
  },
  expires_at: "2099-09-14T10:00:00.000Z",
  created_at: "2026-09-07T10:00:00.000Z",
  updated_at: "2026-09-07T10:00:00.000Z",
};

vi.mock("@/lib/observability/logger", async (original) => ({
  ...await original<typeof import("@/lib/observability/logger")>(),
  recordProductEvent: mocks.record,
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
                eq: () => ({ maybeSingle: async () => ({ data: mocks.draft ?? draftRow, error: null }) }),
              }),
            }),
          }),
        };
      }
      if (table === "creatives") {
        return {
          select: () => ({
            in: () => ({
              eq: async () => ({ data: [{ id: creativeId, business_id: businessId, status: "approved", image_url: "https://example.com/ad.png", headline: "Headline" }] }),
            }),
          }),
        };
      }
      if (table === "businesses") {
        return {
          select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: { locations: ["Jaipur"] } }) }) }),
        };
      }
      return {};
    },
  }),
}));
vi.mock("@/lib/meta/connection-access", () => ({
  ConnectionAccessError: class ConnectionAccessError extends Error { code = "UNAVAILABLE"; },
  requireOwnedBusiness: mocks.requireOwnedBusiness,
  getConnectionStatus: mocks.getConnectionStatus,
  withMetaConnection: mocks.withMetaConnection,
}));
vi.mock("@/lib/meta/credentials", () => ({ metaClientForBusiness: mocks.metaClientForBusiness }));

beforeEach(() => {
  vi.clearAllMocks();
  mocks.draft = null;
  mocks.getUser.mockResolvedValue({ data: { user: { id: userId } } });
  mocks.requireOwnedBusiness.mockResolvedValue({ businessId, userId });
  mocks.getConnectionStatus.mockResolvedValue({
    generation: 4,
    selected: {
      metaBusinessId: null,
      adAccountId: "act_1",
      accountName: "Account",
      pageId: "page_1",
      pageName: "Page",
      currency: "INR",
      timezoneName: "Asia/Kolkata",
    },
    capabilities: { canCreatePaused: { state: "available", blockers: [] } },
  });
  mocks.withMetaConnection.mockImplementation(async (_context, _options, execute) =>
    execute({
      readActiveLeadForm: vi.fn().mockResolvedValue({ id: "form-1", name: "Leads", status: "ACTIVE" }),
      resolveGeoTargeting: vi.fn().mockResolvedValue({ matched: [{ label: "Jaipur" }], unresolved: [], targeting: {} }),
    }),
  );
});

function request(body: unknown): Request {
  return new Request("http://localhost/api/campaigns/preflight", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

describe("POST /api/campaigns/preflight", () => {
  it("returns a review envelope and never calls the legacy provider resolver", async () => {
    const { POST } = await import("@/app/api/campaigns/preflight/route");
    const response = await POST(request({ businessId, draftId, draftVersion: 1 }));
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body.ok).toBe(true);
    expect(body.data).toMatchObject({ draftId, draftVersion: 1, connectionGeneration: 4 });
    expect(mocks.metaClientForBusiness).not.toHaveBeenCalled();
    // #366: the review event says which kind of campaign it was and how long Prepare's check took.
    expect(body.data.destination).toBe("instant_form");
    expect(mocks.record).toHaveBeenCalledWith(expect.objectContaining({
      name: "campaign.review", durationMs: expect.any(Number), attributes: expect.objectContaining({ destination: "instant_form" }),
    }));
  });

  // #688: the event names every blocker's reason, not one shared PREFLIGHT_BLOCKED.
  it("records every blocker reason on a rejected review", async () => {
    mocks.withMetaConnection.mockImplementation(async (_context, _options, execute) =>
      execute({
        readActiveLeadForm: vi.fn().mockResolvedValue(null),
        resolveGeoTargeting: vi.fn().mockResolvedValue({ matched: [{ label: "Jaipur" }], unresolved: [], targeting: {} }),
      }),
    );
    const { POST } = await import("@/app/api/campaigns/preflight/route");
    const body = await (await POST(request({ businessId, draftId, draftVersion: 1 }))).json();
    const reasons = body.data.blockers.map((blocker: { reason: string }) => blocker.reason);
    expect(reasons).toContain("REVIEW_NO_LEAD_FORM");
    expect(mocks.record).toHaveBeenCalledWith(expect.objectContaining({
      name: "campaign.review", outcome: "rejected", attributes: expect.objectContaining({ blockerCodes: reasons, errorCode: reasons[0], failedCount: reasons.length }),
    }));
  });

  it("rejects a stale draft version before provider-dependent loaders", async () => {
    const { POST } = await import("@/app/api/campaigns/preflight/route");
    const response = await POST(request({ businessId, draftId, draftVersion: 2 }));

    expect(response.status).toBe(409);
    expect(mocks.withMetaConnection).not.toHaveBeenCalled();
  });

  // #681: an owner reads these words as is, so they name the way out instead of "Draft not found." or "preparation".
  it("tells the owner to reload when the draft has expired", async () => {
    mocks.draft = { ...draftRow, expires_at: "2020-01-01T00:00:00.000Z" };
    const { POST } = await import("@/app/api/campaigns/preflight/route");
    const response = await POST(request({ businessId, draftId, draftVersion: 1 }));
    expect(response.status).toBe(404);
    expect((await response.json()).error.message).toBe("This campaign draft has expired or was removed. Reload the page and set up the campaign again. Nothing was sent to Meta.");
  });

  // #2688: website ads stay internal-only until they open (#2595); the route passes the signed-in account.
  it("refuses a website draft from an outside account before any Meta read", async () => {
    mocks.draft = { ...draftRow, input: { ...draftRow.input, destination: "website", leadFormId: null } };
    const { POST } = await import("@/app/api/campaigns/preflight/route");
    const response = await POST(request({ businessId, draftId, draftVersion: 1 }));
    expect(response.status).toBe(403);
    expect((await response.json()).error.message).toBe("Website ads aren't open yet. Choose WhatsApp chat or a lead form.");
    expect(mocks.withMetaConnection).not.toHaveBeenCalled();
    expect(mocks.getConnectionStatus).not.toHaveBeenCalled();
  });

  it("says nothing was sent and to try again when the check itself fails", async () => {
    mocks.getConnectionStatus.mockRejectedValue(new Error("database timeout"));
    const { POST } = await import("@/app/api/campaigns/preflight/route");
    const response = await POST(request({ businessId, draftId, draftVersion: 1 }));
    expect(response.status).toBe(503);
    expect((await response.json()).error).toMatchObject({ retryable: true, message: "Couldn't check your campaign just now. Nothing was sent to Meta. Try again in a minute." });
  });
});