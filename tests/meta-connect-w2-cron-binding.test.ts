import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  adminFrom: vi.fn(),
  requireScheduledBusiness: vi.fn(),
  withMetaConnection: vi.fn(),
  updateCampaignStatus: vi.fn(),
  pauseCampaignTree: vi.fn(),
  getCampaignInsights: vi.fn(),
  getCampaignState: vi.fn(),
  getCustomerBalance: vi.fn(),
  confirmCustomerCampaign: vi.fn(),
  readLifetimeSpendPaise: vi.fn(),
  observeCustomerCosts: vi.fn(),
  isOperatorFunded: vi.fn(),
  ownAccount: false,
  readCampaignStopped: vi.fn(),
  settleCustomerCosts: vi.fn(),
  listSettlingBusinesses: vi.fn(),
  sweepManaged: vi.fn(),
  saveOutsideChanges: vi.fn(),
  failedTable: "",
  failedPageAfter: "",
  updateError: null as { message: string } | null,
}));

const boundCampaign = {
  id: "campaign-1",
  business_id: "business-1",
  status: "active",
  daily_budget: 500,
  meta_campaign_id: "meta-campaign-1",
  meta_ad_account_id: "act_123",
  meta_page_id: "page_123",
  meta_connection_generation: 4,
};

vi.mock("@/lib/env", () => ({ getEnv: () => ({ CRON_SECRET: "cron-secret" }) }));
vi.mock("@/lib/supabase/admin", () => ({
  createAdminClient: () => ({ from: mocks.adminFrom, rpc: async () => ({ error: null }) }),
}));
vi.mock("@/lib/payments/customer-balance", () => ({
  getCustomerBalance: mocks.getCustomerBalance,
  confirmCustomerCampaign: mocks.confirmCustomerCampaign,
  observeCustomerCosts: mocks.observeCustomerCosts,
  settleCustomerCosts: mocks.settleCustomerCosts,
  listSettlingBusinesses: mocks.listSettlingBusinesses,
}));
// #759: the allowance rules are the managed path; own-account sets ownAccount.
vi.mock("@/lib/payments/operator-funding", () => ({
  isOperatorFunded: mocks.isOperatorFunded,
  fundingMode: async (id: string) => (await mocks.isOperatorFunded(id)) ? "operator" : mocks.ownAccount ? "own" : "managed",
}));
vi.mock("@/lib/managed/spend-cap-wiring", () => ({ sweepManagedSpendCaps: mocks.sweepManaged }));
vi.mock("@/lib/campaign/outside-changes", () => ({ saveOutsideChanges: mocks.saveOutsideChanges }));
vi.mock("@/lib/meta/managed-account", async (original) => ({ ...await original<object>(), getManagedAccount: async () => null }));
vi.mock("@/lib/meta/connection-access", () => ({
  ConnectionAccessError: class ConnectionAccessError extends Error {},
  requireScheduledBusiness: mocks.requireScheduledBusiness,
  withMetaConnection: mocks.withMetaConnection,
}));

function configureAdmin(campaigns: Record<string, unknown>[], limits: Record<string, unknown>[] = [
  { business_id: "business-1", weekly_cap_rupees: 7000, weekly_cap_currency: "INR", alert_pct: 80, auto_pause: true },
]) {
  const page = (table: string, rows: Record<string, unknown>[]) => {
    let after: string | null = null;
    let orderKey = "id";
    let pageSize = 100;
    const filters = new Map<string, unknown>();
    const lists = new Map<string, unknown[]>();
    const query = {
      eq: (key: string, value: unknown) => { filters.set(key, value); return query; },
      in: (key: string, values: unknown[]) => { lists.set(key, values); return query; },
      gt: (key: string, value: string | number) => { if (key === orderKey) after = String(value); return query; },
      order: (key: string) => { orderKey = key; return query; },
      limit: (value: number) => { pageSize = value; return query; },
      then: (resolve: (value: unknown) => unknown) => resolve({
        data: rows.filter(row => [...filters].every(([key, value]) => row[key] === value)
          && [...lists].every(([key, values]) => values.includes(row[key]))
          && (after === null || String(row[orderKey]) > after)).slice(0, pageSize),
        error: mocks.failedTable === table || (mocks.failedPageAfter && after === mocks.failedPageAfter)
          ? { message: "private database failure" } : null,
      }),
    };
    return { select: () => query };
  };
  mocks.adminFrom.mockImplementation((table: string) => {
    if (table === "spend_limits") {
      return page(table, limits);
    }
    if (table === "campaigns") {
      return {
        ...page(table, campaigns),
        update: () => ({ eq: async () => ({ error: mocks.updateError }) }),
      };
    }
    return { insert: async () => ({ error: null }) };
  });
}

beforeEach(() => {
  vi.clearAllMocks();
  mocks.failedTable = "";
  mocks.failedPageAfter = "";
  mocks.updateError = null;
  mocks.requireScheduledBusiness.mockResolvedValue({ businessId: "business-1", userId: "system" });
  mocks.getCustomerBalance.mockResolvedValue({ held: false, reservations: [] });
  mocks.confirmCustomerCampaign.mockResolvedValue(undefined);
  mocks.readLifetimeSpendPaise.mockResolvedValue(3263);
  mocks.isOperatorFunded.mockResolvedValue(false);
  mocks.ownAccount = false;
  mocks.observeCustomerCosts.mockResolvedValue(undefined);
  mocks.readCampaignStopped.mockResolvedValue(true);
  mocks.settleCustomerCosts.mockResolvedValue({ finalized: false });
  mocks.listSettlingBusinesses.mockResolvedValue([]);
  mocks.sweepManaged.mockResolvedValue({ incomplete: false, results: [] });
  vi.stubEnv("MANAGED_ACCOUNTS_ENABLED", "false");
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "Asia/Kolkata", year: "numeric", month: "2-digit", day: "2-digit",
  }).formatToParts(new Date());
  const part = (type: string) => parts.find(value => value.type === type)?.value;
  const periodEnd = `${part("year")}-${part("month")}-${part("day")}`;
  const start = new Date(`${periodEnd}T00:00:00Z`);
  start.setUTCDate(start.getUTCDate() - (start.getUTCDay() + 6) % 7);
  mocks.getCampaignInsights.mockResolvedValue({ spend: 7000, periodStart: start.toISOString().slice(0, 10), periodEnd });
  mocks.getCampaignState.mockResolvedValue(null);
  mocks.withMetaConnection.mockImplementation(async (_context, _options, execute) =>
    execute({ updateCampaignStatus: mocks.updateCampaignStatus, pauseCampaignTree: mocks.pauseCampaignTree, getCampaignInsights: mocks.getCampaignInsights, getCampaignState: mocks.getCampaignState, readLifetimeSpendPaise: mocks.readLifetimeSpendPaise, readCampaignStopped: mocks.readCampaignStopped }, {
      generation: 4,
      selected: {
        metaBusinessId: null,
        adAccountId: "act_123",
        accountName: "Account",
        pageId: "page_123",
        pageName: "Page",
        currency: "INR",
        timezoneName: "Asia/Kolkata",
      },
      capabilities: { canActivate: { state: "available", blockers: [] } },
    }),
  );
  mocks.updateCampaignStatus.mockResolvedValue(undefined);
  configureAdmin([boundCampaign]);
});

describe("managed child account spending limits on the sweep (#522, QA #560)", () => {
  const sweep = async () => {
    const { GET } = await import("@/app/api/cron/enforce-spend/route");
    const auth = { authorization: `Bearer ${"cron-secret"}` };
    return GET(new Request("http://localhost/api/cron/enforce-spend", { headers: auth }));
  };
  beforeEach(() => {
    configureAdmin([]);
    vi.stubEnv("MANAGED_ACCOUNTS_ENABLED", "true");
    mocks.requireScheduledBusiness.mockImplementation(async (businessId: string) => ({ businessId, userId: `owner-${businessId}` }));
  });

  it("hands managed limits to the budgeted sweep, inside this run's 60 s, with the verified scheduler context", async () => {
    const results = [{ businessId: "managed-1", status: "applied" }];
    mocks.sweepManaged.mockImplementation(async (options: { deadline: number; context(id: string): Promise<unknown> }) => {
      expect(await options.context("managed-1")).toEqual({ businessId: "managed-1", userId: "owner-managed-1" });
      return { incomplete: false, results };
    });
    const started = Date.now();
    const clock = vi.spyOn(Date, "now").mockReturnValue(started);
    try {
      const response = await sweep();
      expect(response.status).toBe(200);
      expect((await response.json()).managedSpendCaps).toEqual(results);
      const { deadline } = mocks.sweepManaged.mock.calls[0][0];
      expect(deadline).toBeGreaterThan(started);
      expect(deadline).toBeLessThanOrEqual(started + 50_000);
      expect(mocks.requireScheduledBusiness).toHaveBeenCalledWith("managed-1", expect.any(Request));
    } finally {
      clock.mockRestore();
    }
  });

  it("reports the run incomplete when the sweep deferred, failed or couldn't list accounts", async () => {
    mocks.sweepManaged.mockResolvedValueOnce({ incomplete: true, results: [{ businessId: "managed-1", status: "deferred" }] });
    expect((await sweep()).status).toBe(503);
    mocks.sweepManaged.mockRejectedValueOnce(new Error("ledger down"));
    expect((await sweep()).status).toBe(503);
  });

  it("never sweeps managed accounts with the flag off", async () => {
    vi.stubEnv("MANAGED_ACCOUNTS_ENABLED", "false");
    expect((await sweep()).status).toBe(200);
    expect(mocks.sweepManaged).not.toHaveBeenCalled();
  });
});

describe("scheduled spend binding boundary", () => {
  it("uses verified scheduler context and original binding for auto-pause", async () => {
    const { GET } = await import("@/app/api/cron/enforce-spend/route");
    const response = await GET(new Request("http://localhost/api/cron/enforce-spend", {
      headers: { authorization: "Bearer cron-secret" },
    }));

    expect(response.status).toBe(200);
    expect(mocks.requireScheduledBusiness).toHaveBeenCalledWith(
      "business-1",
      expect.any(Request),
    );
    expect(mocks.withMetaConnection).toHaveBeenCalledWith(
      expect.objectContaining({ businessId: "business-1" }),
      expect.objectContaining({
        purpose: "pause",
        binding: { adAccountId: "act_123", pageId: "page_123" },
        expectedGeneration: 4,
      }),
      expect.any(Function),
    );
    expect(mocks.updateCampaignStatus).toHaveBeenCalledWith("meta-campaign-1", "PAUSED");
    expect(mocks.getCampaignInsights).toHaveBeenCalledWith("meta-campaign-1", { weekly: true });
  });

  it("skips an unmapped campaign without a provider call", async () => {
    configureAdmin([{ ...boundCampaign, meta_ad_account_id: null }]);
    const { GET } = await import("@/app/api/cron/enforce-spend/route");
    const response = await GET(new Request("http://localhost/api/cron/enforce-spend", {
      headers: { authorization: "Bearer cron-secret" },
    }));

    expect(response.status).toBe(503);
    expect(mocks.withMetaConnection).not.toHaveBeenCalled();
    expect(mocks.updateCampaignStatus).not.toHaveBeenCalled();
  });

  it("reports an incomplete sweep when campaigns cannot be read", async () => {
    mocks.failedTable = "campaigns";
    const { GET } = await import("@/app/api/cron/enforce-spend/route");
    const response = await GET(new Request("http://localhost/api/cron/enforce-spend", { headers: { authorization: "Bearer cron-secret" } }));
    expect(response.status).toBe(503);
    expect(await response.json()).toMatchObject({ ok: false, swept: [] });
    expect(mocks.updateCampaignStatus).not.toHaveBeenCalled();
  });

  it("does not silently accept a failed limits page", async () => {
    mocks.failedTable = "spend_limits";
    const { GET } = await import("@/app/api/cron/enforce-spend/route");
    const response = await GET(new Request("http://localhost/api/cron/enforce-spend", { headers: { authorization: "Bearer cron-secret" } }));
    expect(response.status).toBe(502);
    expect(mocks.updateCampaignStatus).not.toHaveBeenCalled();
  });

  it("#758: one owner's dead token is listed by opaque key; the healthy business is still swept and the run stays green", async () => {
    const { MetaError } = await import("@/lib/meta/client");
    const { createHash } = await import("node:crypto");
    const dead = { ...boundCampaign, id: "campaign-dead", business_id: "business-dead", meta_campaign_id: "meta-campaign-dead" };
    configureAdmin([boundCampaign, dead], ["business-1", "business-dead"].map(business_id => ({ business_id, weekly_cap_rupees: 7000, weekly_cap_currency: "INR", alert_pct: 80, auto_pause: true })));
    mocks.requireScheduledBusiness.mockImplementation(async (businessId: string) => ({ businessId, userId: "system" }));
    // Meta's answer for a session invalidated by a password change (Graph 190/460), on every call for that owner.
    const refused = () => new MetaError("Error validating access token: The session has been invalidated.", 400, 190, 460);
    const healthy = mocks.withMetaConnection.getMockImplementation()!;
    mocks.withMetaConnection.mockImplementation(async (context: { businessId: string }, options: unknown, execute: (...args: unknown[]) => unknown) =>
      context.businessId === "business-dead" ? Promise.reject(refused()) : healthy(context, options, execute));
    const { GET } = await import("@/app/api/cron/enforce-spend/route");
    const response = await GET(new Request("http://localhost/api/cron/enforce-spend", { headers: { authorization: "Bearer cron-secret" } }));
    const body = await response.json();
    expect(response.status).toBe(200);
    expect(body).toMatchObject({ ok: true, swept: [{ businessId: "business-1", paused: ["campaign-1"] }], unverified: [] });
    expect(body.reauth).toEqual([{ key: createHash("sha256").update("business-dead").digest("hex").slice(0, 12), since: expect.any(String), activeCampaigns: 1 }]);
    expect(JSON.stringify(body.reauth)).not.toContain("business-dead");
  });

  it("pauses but reports incomplete when the live weekly observation fails", async () => {
    mocks.getCampaignInsights.mockRejectedValue(new Error("Meta unavailable"));
    const { GET } = await import("@/app/api/cron/enforce-spend/route");
    const response = await GET(new Request("http://localhost/api/cron/enforce-spend", { headers: { authorization: "Bearer cron-secret" } }));
    expect(response.status).toBe(503);
    expect(await response.json()).toMatchObject({ ok: false, swept: [{ businessId: "business-1", paused: ["campaign-1"] }], unverified: ["business-1"] });
    expect(mocks.updateCampaignStatus).toHaveBeenCalledWith("meta-campaign-1", "PAUSED");
  });

  it("refreshes an open run's Meta spend first, so aged evidence alone does not pause it (#216)", async () => {
    configureAdmin([boundCampaign], [{ business_id: "business-1", weekly_cap_rupees: null, weekly_cap_currency: "INR", alert_pct: 80, auto_pause: false }]);
    const reservations = [{ campaignId: "campaign-1", reservationId: "reservation-1", state: "active" }];
    mocks.getCustomerBalance.mockResolvedValueOnce({ held: true, reservations }).mockResolvedValueOnce({ held: false, reservations });
    const { GET } = await import("@/app/api/cron/enforce-spend/route");
    const response = await GET(new Request("http://localhost/api/cron/enforce-spend", { headers: { authorization: "Bearer cron-secret" } }));
    expect(response.status).toBe(200);
    expect(mocks.readLifetimeSpendPaise).toHaveBeenCalledWith("meta-campaign-1");
    expect(mocks.observeCustomerCosts).toHaveBeenCalledWith({ businessId: "business-1", userId: "system" }, {
      campaignId: "campaign-1", adAccountId: "act_123", connectionGeneration: 4, mediaPaise: 3263,
    });
    expect(mocks.withMetaConnection.mock.calls[0][1]).toMatchObject({ purpose: "read_insights", expectedGeneration: 4 });
    expect(mocks.getCustomerBalance).toHaveBeenCalledTimes(2);
    expect(mocks.updateCampaignStatus).not.toHaveBeenCalled();
    expect((await response.json()).swept).toEqual([]);
  });

  it("still pauses a held run when the Meta spend read fails, and reports the sweep incomplete (#216)", async () => {
    mocks.readLifetimeSpendPaise.mockRejectedValue(new Error("Meta unavailable"));
    mocks.getCustomerBalance.mockResolvedValue({ held: true, reservations: [{ campaignId: "campaign-1", reservationId: "reservation-1", state: "active" }] });
    const { GET } = await import("@/app/api/cron/enforce-spend/route");
    const response = await GET(new Request("http://localhost/api/cron/enforce-spend", { headers: { authorization: "Bearer cron-secret" } }));
    expect(response.status).toBe(503);
    expect(mocks.observeCustomerCosts).not.toHaveBeenCalled();
    expect(mocks.updateCampaignStatus).toHaveBeenCalledWith("meta-campaign-1", "PAUSED");
  });

  it("preserves a held customer's reservation without trusting spend insights", async () => {
    mocks.getCustomerBalance.mockResolvedValue({ held: true, reservations: [{ campaignId: "campaign-1", reservationId: "reservation-1", state: "active" }] });
    const { GET } = await import("@/app/api/cron/enforce-spend/route");
    const response = await GET(new Request("http://localhost/api/cron/enforce-spend", { headers: { authorization: "Bearer cron-secret" } }));
    expect(response.status).toBe(200);
    expect(mocks.getCampaignInsights).not.toHaveBeenCalled();
    expect(mocks.confirmCustomerCampaign).toHaveBeenCalledWith(
      { businessId: "business-1", userId: "system" }, "campaign-1", "reservation-1", "paused",
    );
  });

  it("protects held customer funds even when the optional weekly cap is disabled", async () => {
    mocks.getCustomerBalance.mockResolvedValue({ held: true, reservations: [{ campaignId: "campaign-1", reservationId: "reservation-1", state: "active" }] });
    const originalAdminFrom = mocks.adminFrom.getMockImplementation()!;
    mocks.adminFrom.mockImplementation((table: string) => {
      if (table !== "spend_limits") return originalAdminFrom(table);
      let optInOnly = false;
      let after: string | null = null;
      const query = {
        select: () => query,
        eq: (field: string, value: unknown) => { if (field === "auto_pause" && value === true) optInOnly = true; return query; },
        gt: (field: string, value: string | number) => {
          if (field === "weekly_cap_rupees") optInOnly = true;
          if (field === "business_id") after = String(value);
          return query;
        },
        order: () => query,
        limit: () => query,
        then: (resolve: (value: unknown) => unknown) => resolve({
          data: optInOnly || after !== null ? [] : [{ business_id: "business-1", weekly_cap_rupees: null, weekly_cap_currency: "INR", alert_pct: 80, auto_pause: false }],
          error: null,
        }),
      };
      return query;
    });

    const { GET } = await import("@/app/api/cron/enforce-spend/route");
    await GET(new Request("http://localhost/api/cron/enforce-spend", { headers: { authorization: "Bearer cron-secret" } }));
    // Read again after the open run's Meta spend is recorded (#216).
    expect(mocks.getCustomerBalance).toHaveBeenCalledTimes(2);
    expect(mocks.updateCampaignStatus).toHaveBeenCalledWith("meta-campaign-1", "PAUSED");
    expect(mocks.confirmCustomerCampaign).toHaveBeenCalledWith(
      { businessId: "business-1", userId: "system" }, "campaign-1", "reservation-1", "paused",
    );
  });

  it("does not pause an operator-funded run for the customer allowance (#245)", async () => {
    configureAdmin([boundCampaign], [{ business_id: "business-1", weekly_cap_rupees: null, weekly_cap_currency: "INR", alert_pct: 80, auto_pause: false }]);
    mocks.isOperatorFunded.mockResolvedValue(true);
    mocks.getCustomerBalance.mockResolvedValue({ held: true, reservations: [] });
    const { GET } = await import("@/app/api/cron/enforce-spend/route");
    const response = await GET(new Request("http://localhost/api/cron/enforce-spend", { headers: { authorization: "Bearer cron-secret" } }));
    expect(response.status).toBe(200);
    expect(mocks.getCustomerBalance).not.toHaveBeenCalled();
    expect(mocks.readLifetimeSpendPaise).not.toHaveBeenCalled();
    expect(mocks.updateCampaignStatus).not.toHaveBeenCalled();
    expect((await response.json()).swept).toEqual([]);
  });

  it("does not pause an own-account run for an AdBrain allowance it never had (#759)", async () => {
    configureAdmin([boundCampaign], [{ business_id: "business-1", weekly_cap_rupees: null, weekly_cap_currency: "INR", alert_pct: 80, auto_pause: false }]);
    mocks.ownAccount = true;
    mocks.getCustomerBalance.mockResolvedValue(null);
    const { GET } = await import("@/app/api/cron/enforce-spend/route");
    const response = await GET(new Request("http://localhost/api/cron/enforce-spend", { headers: { authorization: "Bearer cron-secret" } }));
    expect(response.status).toBe(200);
    expect(mocks.getCustomerBalance).not.toHaveBeenCalled();
    expect(mocks.updateCampaignStatus).not.toHaveBeenCalled();
  });

  // #2281: the Solaride arm (own account, no reservation) stayed 'active' after its end time.
  const endedCap = { cap: { adSetId: "capped-1", endTime: new Date(Date.now() - 30 * 60_000).toISOString(), days: 2 } };
  it.each([["own-account", true], ["managed", false]])("stops an ended capped run with no reservation (%s, #2281)", async (_mode, own) => {
    configureAdmin([{ ...boundCampaign, raw: endedCap }], [{ business_id: "business-1", weekly_cap_rupees: null, weekly_cap_currency: "INR", alert_pct: 80, auto_pause: false }]);
    mocks.ownAccount = own;
    const { GET } = await import("@/app/api/cron/enforce-spend/route");
    const response = await GET(new Request("http://localhost/api/cron/enforce-spend", { headers: { authorization: "Bearer cron-secret" } }));
    expect(response.status).toBe(200);
    expect(mocks.updateCampaignStatus).toHaveBeenCalledWith("meta-campaign-1", "PAUSED");
    expect(mocks.confirmCustomerCampaign).not.toHaveBeenCalled();
    expect((await response.json()).swept).toEqual([{ businessId: "business-1", paused: ["campaign-1"] }]);
  });

  // #2290: the owner moved the end date in Ads Manager after the last refresh; Meta's time decides, not the stored one.
  const metaState = (endTime: string) => ({ status: "ACTIVE", adSets: [{ id: "capped-1", status: "ACTIVE", lifetimeBudget: "90000", endTime }] });
  it("keeps running an ended capped run whose end date Meta now holds later, and stores Meta's time (#2290)", async () => {
    configureAdmin([{ ...boundCampaign, raw: endedCap }], [{ business_id: "business-1", weekly_cap_rupees: null, weekly_cap_currency: "INR", alert_pct: 80, auto_pause: false }]);
    mocks.ownAccount = true;
    const state = metaState(new Date(Date.now() + 86_400_000).toISOString().replace(/\.\d{3}Z$/, "+0000"));
    mocks.getCampaignState.mockResolvedValue(state);
    mocks.saveOutsideChanges.mockResolvedValue({ changed: true, raised: false });
    const { GET } = await import("@/app/api/cron/enforce-spend/route");
    const response = await GET(new Request("http://localhost/api/cron/enforce-spend", { headers: { authorization: "Bearer cron-secret" } }));
    expect(response.status).toBe(200);
    expect(mocks.getCampaignState).toHaveBeenCalledWith("meta-campaign-1");
    expect(mocks.updateCampaignStatus).not.toHaveBeenCalled();
    expect(mocks.saveOutsideChanges).toHaveBeenCalledWith(expect.objectContaining({ businessId: "business-1" }), expect.objectContaining({ id: "campaign-1" }), state);
    expect((await response.json()).swept).toEqual([]);
  });

  it("checks an extended run's end time without requesting insights", async () => {
    configureAdmin([{ ...boundCampaign, raw: endedCap }], [{ business_id: "business-1", weekly_cap_rupees: null, weekly_cap_currency: "INR", alert_pct: 80, auto_pause: false }]);
    mocks.ownAccount = true;
    mocks.saveOutsideChanges.mockResolvedValue({ changed: true, raised: false });
    const future = new Date(Date.now() + 86_400_000).toISOString();
    const adSet = {
      id: "capped-1", status: "ACTIVE", end_time: future, destination_type: "WEBSITE",
      promoted_object: { page_id: "page_123", custom_event_type: "PURCHASE" },
    };
    const paths: string[] = [];
    const fetch = vi.spyOn(globalThis, "fetch").mockImplementation(async (input, init) => {
      if ((init?.method ?? "GET") !== "GET") throw new Error("This test must not write to Meta.");
      const url = new URL(String(input));
      paths.push(url.pathname + url.search);
      if (url.pathname.endsWith("/meta-campaign-1")) return Response.json({ id: "meta-campaign-1", account_id: "123", status: "ACTIVE" });
      if (url.pathname.endsWith("/meta-campaign-1/adsets")) return Response.json({ data: [adSet] });
      if (url.pathname.endsWith("/meta-campaign-1/insights")) return new Response(null, { status: 429 });
      throw new Error(`Unexpected Graph read: ${url.pathname}`);
    });
    try {
      const { MetaClient } = await import("@/lib/meta/client");
      const client = new MetaClient({ adAccountId: "act_123", pageId: "page_123", accessToken: "test-token" });
      mocks.getCampaignState.mockImplementation((campaignId: string) => client.getCampaignState(campaignId));
      const { GET } = await import("@/app/api/cron/enforce-spend/route");
      const response = await GET(new Request("http://localhost/api/cron/enforce-spend", { headers: { authorization: "Bearer cron-secret" } }));
      expect(response.status).toBe(200);
      expect(mocks.updateCampaignStatus).not.toHaveBeenCalled();
      expect(mocks.pauseCampaignTree).not.toHaveBeenCalled();
      expect(mocks.saveOutsideChanges).toHaveBeenCalledWith(
        expect.objectContaining({ businessId: "business-1" }),
        expect.objectContaining({ id: "campaign-1" }),
        expect.objectContaining({ adSets: [expect.objectContaining({ endTime: future })] }),
      );
      expect(paths.some((path) => path.includes("/insights") || path.includes("filtering="))).toBe(false);
      expect((await response.json()).swept).toEqual([]);
    } finally {
      fetch.mockRestore();
    }
  });

  it("does not pause an under-cap mixed campaign for a malformed optional pixel count", async () => {
    configureAdmin([boundCampaign]);
    mocks.ownAccount = true;
    const { periodStart, periodEnd } = await mocks.getCampaignInsights();
    mocks.getCampaignInsights.mockClear();
    const adSets = [
      { id: "website", destination_type: "WEBSITE", promoted_object: { page_id: "page_123", custom_event_type: "PURCHASE" } },
      { id: "form", destination_type: "ON_AD", promoted_object: { page_id: "page_123" } },
    ];
    const fetch = vi.spyOn(globalThis, "fetch").mockImplementation(async (input, init) => {
      if ((init?.method ?? "GET") !== "GET") throw new Error("This test must not write to Meta.");
      const url = new URL(String(input));
      if (url.pathname.endsWith("/meta-campaign-1")) return Response.json({ id: "meta-campaign-1", account_id: "123", status: "ACTIVE" });
      if (url.pathname.endsWith("/meta-campaign-1/adsets")) return Response.json({ data: adSets });
      if (url.pathname.endsWith("/meta-campaign-1/insights")) return Response.json({ data: [{
        spend: "120", actions: [{ action_type: "offsite_conversion.fb_pixel_purchase", value: null }],
        date_start: periodStart, date_stop: periodEnd,
      }] });
      throw new Error(`Unexpected Graph read: ${url.pathname}`);
    });
    try {
      const { MetaClient } = await import("@/lib/meta/client");
      const client = new MetaClient({ adAccountId: "act_123", pageId: "page_123", accessToken: "test-token" });
      mocks.getCampaignInsights.mockImplementation((campaignId: string, options?: { weekly?: boolean }) => client.getCampaignInsights(campaignId, options));
      const { GET } = await import("@/app/api/cron/enforce-spend/route");
      const response = await GET(new Request("http://localhost/api/cron/enforce-spend", { headers: { authorization: ["Bearer", "cron-secret"].join(" ") } }));
      expect(response.status).toBe(200);
      expect(mocks.updateCampaignStatus).not.toHaveBeenCalled();
      expect((await response.json()).swept).toEqual([]);
    } finally {
      fetch.mockRestore();
    }
  });

  it.each([
    ["Meta holds the same past end time", () => metaState(endedCap.cap.endTime)],
    ["Meta's answer has no end time", () => ({ status: "ACTIVE", adSets: [] })],
    ["Meta can't be read", () => Promise.reject(new Error("Meta unavailable"))],
  ])("still stops an ended capped run when %s (#2290)", async (_case, state) => {
    configureAdmin([{ ...boundCampaign, raw: endedCap }], [{ business_id: "business-1", weekly_cap_rupees: null, weekly_cap_currency: "INR", alert_pct: 80, auto_pause: false }]);
    mocks.ownAccount = true;
    mocks.getCampaignState.mockImplementation(async () => state());
    const { GET } = await import("@/app/api/cron/enforce-spend/route");
    const response = await GET(new Request("http://localhost/api/cron/enforce-spend", { headers: { authorization: "Bearer cron-secret" } }));
    expect(response.status).toBe(200);
    expect(mocks.updateCampaignStatus).toHaveBeenCalledWith("meta-campaign-1", "PAUSED");
    expect(mocks.saveOutsideChanges).not.toHaveBeenCalled();
  });

  // #2301: an ended run stops whole (campaign, ad sets, ads), so its card can turn it on capped again.
  it("pauses an ended capped run's whole tree (#2301)", async () => {
    const raw = { ...endedCap, source: "campaign_operation", metaResult: { campaignId: "meta-campaign-1", adSetIds: ["adset-1", "capped-1"], adIds: ["ad-1", "ad-2"] } };
    configureAdmin([{ ...boundCampaign, meta_adset_id: "adset-1", meta_ad_ids: ["ad-1", "ad-2"], raw }], [{ business_id: "business-1", weekly_cap_rupees: null, weekly_cap_currency: "INR", alert_pct: 80, auto_pause: false }]);
    mocks.ownAccount = true;
    mocks.pauseCampaignTree.mockResolvedValue({ confirmed: true, objects: [{ id: "meta-campaign-1", level: "campaign", status: "PAUSED", effectiveStatus: "PAUSED" }] });
    const { GET } = await import("@/app/api/cron/enforce-spend/route");
    const response = await GET(new Request("http://localhost/api/cron/enforce-spend", { headers: { authorization: `Bearer ${"cron-secret"}` } }));
    expect(response.status).toBe(200);
    expect(mocks.pauseCampaignTree).toHaveBeenCalledWith("meta-campaign-1", { adSetIds: ["adset-1", "capped-1"], adIds: ["ad-1", "ad-2"] });
    expect(mocks.updateCampaignStatus).not.toHaveBeenCalled();
    expect((await response.json()).swept).toEqual([{ businessId: "business-1", paused: ["campaign-1"] }]);
  });

  it("leaves a capped run running before its end time (#2281)", async () => {
    const future = { cap: { adSetId: "capped-1", endTime: new Date(Date.now() + 3_600_000).toISOString(), days: 2 } };
    configureAdmin([{ ...boundCampaign, raw: future }], [{ business_id: "business-1", weekly_cap_rupees: null, weekly_cap_currency: "INR", alert_pct: 80, auto_pause: false }]);
    mocks.ownAccount = true;
    const { GET } = await import("@/app/api/cron/enforce-spend/route");
    const response = await GET(new Request("http://localhost/api/cron/enforce-spend", { headers: { authorization: "Bearer cron-secret" } }));
    expect(response.status).toBe(200);
    expect(mocks.updateCampaignStatus).not.toHaveBeenCalled();
  });

  it("still applies the weekly cap to an operator-funded run (#245)", async () => {
    mocks.isOperatorFunded.mockResolvedValue(true);
    const { GET } = await import("@/app/api/cron/enforce-spend/route");
    const response = await GET(new Request("http://localhost/api/cron/enforce-spend", { headers: { authorization: "Bearer cron-secret" } }));
    expect(response.status).toBe(200);
    expect(mocks.getCampaignInsights).toHaveBeenCalledWith("meta-campaign-1", { weekly: true });
    expect(mocks.updateCampaignStatus).toHaveBeenCalledWith("meta-campaign-1", "PAUSED");
    expect(mocks.confirmCustomerCampaign).not.toHaveBeenCalled();
  });

  it("falls back to the customer rules when the funding mode cannot be read, and reports the sweep incomplete (#245)", async () => {
    mocks.isOperatorFunded.mockRejectedValue(new Error("database unavailable"));
    mocks.getCustomerBalance.mockResolvedValue({ held: true, reservations: [] });
    const { GET } = await import("@/app/api/cron/enforce-spend/route");
    const response = await GET(new Request("http://localhost/api/cron/enforce-spend", { headers: { authorization: "Bearer cron-secret" } }));
    expect(response.status).toBe(503);
    expect(mocks.getCustomerBalance).toHaveBeenCalled();
    expect(mocks.updateCampaignStatus).toHaveBeenCalledWith("meta-campaign-1", "PAUSED");
  });

  it("protects held customer funds without a saved spend-limits row", async () => {
    configureAdmin([boundCampaign], []);
    mocks.getCustomerBalance.mockResolvedValue({ held: true, reservations: [] });
    const { GET } = await import("@/app/api/cron/enforce-spend/route");
    const response = await GET(new Request("http://localhost/api/cron/enforce-spend", { headers: { authorization: "Bearer cron-secret" } }));
    expect(response.status).toBe(200);
    expect(mocks.getCustomerBalance).toHaveBeenCalledOnce();
    expect(mocks.updateCampaignStatus).toHaveBeenCalledWith("meta-campaign-1", "PAUSED");
    expect(mocks.getCampaignInsights).not.toHaveBeenCalled();
  });

  it("finds a held business beyond the first active-campaign page", async () => {
    configureAdmin([
      ...Array.from({ length: 100 }, (_, index) => ({
        ...boundCampaign, id: `campaign-${String(index).padStart(3, "0")}`,
        meta_campaign_id: `meta-${index}`,
      })),
      { ...boundCampaign, id: "campaign-999", business_id: "business-2", meta_campaign_id: "meta-last" },
    ], []);
    mocks.requireScheduledBusiness.mockImplementation(async (businessId: string) => ({ businessId, userId: "system" }));
    mocks.getCustomerBalance.mockImplementation(async ({ businessId }: { businessId: string }) => ({ held: businessId === "business-2", reservations: [] }));

    const { GET } = await import("@/app/api/cron/enforce-spend/route");
    const response = await GET(new Request("http://localhost/api/cron/enforce-spend", { headers: { authorization: "Bearer cron-secret" } }));
    expect(response.status).toBe(200);
    expect(mocks.requireScheduledBusiness).toHaveBeenCalledWith("business-2", expect.any(Request));
    expect(mocks.updateCampaignStatus).toHaveBeenCalledExactlyOnceWith("meta-last", "PAUSED");
    expect(await response.json()).toMatchObject({ ok: true, swept: [{ businessId: "business-2", paused: ["campaign-999"] }] });
  });

  it("reports incomplete when the second active-campaign page fails", async () => {
    configureAdmin(Array.from({ length: 101 }, (_, index) => ({
      ...boundCampaign, id: `campaign-${String(index).padStart(3, "0")}`,
      meta_campaign_id: `meta-${index}`,
    })));
    mocks.failedPageAfter = "campaign-099";

    const { GET } = await import("@/app/api/cron/enforce-spend/route");
    const response = await GET(new Request("http://localhost/api/cron/enforce-spend", { headers: { authorization: "Bearer cron-secret" } }));
    expect(response.status).toBe(503);
    expect(await response.json()).toMatchObject({ ok: false, error: "Active campaigns could not be loaded.", swept: [] });
    expect(mocks.getCustomerBalance).not.toHaveBeenCalled();
    expect(mocks.updateCampaignStatus).not.toHaveBeenCalled();
  });

  it("reports an unknown customer balance as incomplete after attempting the pause", async () => {
    mocks.getCustomerBalance.mockRejectedValue(new Error("Balance unavailable"));
    const { GET } = await import("@/app/api/cron/enforce-spend/route");
    const response = await GET(new Request("http://localhost/api/cron/enforce-spend", { headers: { authorization: "Bearer cron-secret" } }));
    expect(response.status).toBe(503);
    expect(mocks.updateCampaignStatus).toHaveBeenCalledWith("meta-campaign-1", "PAUSED");
    expect(mocks.getCampaignInsights).not.toHaveBeenCalled();
  });

  it("includes campaigns beyond the first database page in the spend decision", async () => {
    configureAdmin([
      ...Array.from({ length: 100 }, (_, index) => ({
        ...boundCampaign, id: `campaign-${String(index).padStart(3, "0")}`,
        status: "paused", meta_campaign_id: `meta-${index}`,
      })),
      { ...boundCampaign, id: "campaign-999", meta_campaign_id: "meta-last" },
    ]);
    const { GET } = await import("@/app/api/cron/enforce-spend/route");
    const response = await GET(new Request("http://localhost/api/cron/enforce-spend", { headers: { authorization: "Bearer cron-secret" } }));
    expect(response.status).toBe(200);
    expect(mocks.getCampaignInsights).toHaveBeenCalledTimes(101);
    expect(mocks.updateCampaignStatus).toHaveBeenCalledWith("meta-last", "PAUSED");
  });

  it("does not claim a confirmed local pause when persistence fails", async () => {
    mocks.updateError = { message: "private database failure" };
    const { GET } = await import("@/app/api/cron/enforce-spend/route");
    const response = await GET(new Request("http://localhost/api/cron/enforce-spend", { headers: { authorization: "Bearer cron-secret" } }));
    expect(response.status).toBe(503);
    expect(await response.json()).toMatchObject({ ok: false, swept: [] });
    expect(mocks.updateCampaignStatus).toHaveBeenCalledOnce();
  });

  describe("paused runs settle without an operator (#221)", () => {
    const pausedCampaign = { ...boundCampaign, status: "paused" };
    const pausedReservation = [{ campaignId: "campaign-1", reservationId: "reservation-1", state: "paused" }];
    const sweep = async () => {
      const { GET } = await import("@/app/api/cron/enforce-spend/route");
      return GET(new Request("http://localhost/api/cron/enforce-spend", { headers: { authorization: "Bearer cron-secret" } }));
    };
    beforeEach(() => {
      configureAdmin([pausedCampaign]);
      mocks.listSettlingBusinesses.mockResolvedValue(["business-1"]);
      mocks.getCustomerBalance.mockResolvedValue({ held: false, reservations: pausedReservation });
    });

    it("reads a business with no active campaign, confirms the stop, then records a settle read", async () => {
      mocks.settleCustomerCosts.mockResolvedValue({ finalized: true });
      const response = await sweep();
      expect(response.status).toBe(200);
      expect(mocks.readCampaignStopped).toHaveBeenCalledWith("meta-campaign-1");
      expect(mocks.settleCustomerCosts).toHaveBeenCalledWith({ businessId: "business-1", userId: "system" }, {
        campaignId: "campaign-1", adAccountId: "act_123", connectionGeneration: 4, reservationId: "reservation-1", mediaPaise: 3263,
      });
      expect(mocks.withMetaConnection.mock.calls[0][1]).toMatchObject({ purpose: "read_insights", expectedGeneration: 4 });
      expect(mocks.updateCampaignStatus).not.toHaveBeenCalled();
      expect(mocks.getCampaignInsights).not.toHaveBeenCalled();
    });

    it("keeps the reserve and reports incomplete while Meta has not confirmed the stop", async () => {
      mocks.readCampaignStopped.mockResolvedValue(false);
      const response = await sweep();
      expect(response.status).toBe(503);
      expect(mocks.readLifetimeSpendPaise).not.toHaveBeenCalled();
      expect(mocks.settleCustomerCosts).not.toHaveBeenCalled();
    });

    it("keeps the reserve and reports incomplete when the Meta spend read fails", async () => {
      mocks.readLifetimeSpendPaise.mockRejectedValue(new Error("Meta unavailable"));
      const response = await sweep();
      expect(response.status).toBe(503);
      expect(mocks.settleCustomerCosts).not.toHaveBeenCalled();
    });

    it("reports incomplete when the settling list cannot be read", async () => {
      mocks.listSettlingBusinesses.mockRejectedValue(new Error("database down"));
      const response = await sweep();
      expect(response.status).toBe(503);
      expect(mocks.settleCustomerCosts).not.toHaveBeenCalled();
    });

    it("pauses an active capped run whose end time has passed, and leaves a running one alone", async () => {
      const capped = (id: string, endTime: string) => ({ ...boundCampaign, id, meta_campaign_id: `meta-${id}`, raw: { cap: { adSetId: `set-${id}`, endTime } } });
      configureAdmin([capped("ended", "2026-01-01T00:00:00.000Z"), capped("running", "2999-01-01T00:00:00.000Z")],
        [{ business_id: "business-1", weekly_cap_rupees: null, weekly_cap_currency: "INR", alert_pct: 80, auto_pause: false }]);
      mocks.listSettlingBusinesses.mockResolvedValue([]);
      mocks.getCustomerBalance.mockResolvedValue({ held: false, reservations: [
        { campaignId: "ended", reservationId: "reservation-ended", state: "active" },
        { campaignId: "running", reservationId: "reservation-running", state: "active" },
      ] });
      const response = await sweep();
      expect(response.status).toBe(200);
      expect(mocks.updateCampaignStatus).toHaveBeenCalledExactlyOnceWith("meta-ended", "PAUSED");
      expect(mocks.confirmCustomerCampaign).toHaveBeenCalledExactlyOnceWith(
        { businessId: "business-1", userId: "system" }, "ended", "reservation-ended", "paused",
      );
      expect(await response.json()).toMatchObject({ ok: true, swept: [{ businessId: "business-1", paused: ["ended"] }] });
    });
  });
});