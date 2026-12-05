import { beforeEach, describe, expect, it, vi } from "vitest";

const db = vi.hoisted(() => ({
  user: { id: "owner" } as { id: string } | null,
  business: null as unknown,
  leads: [] as Record<string, unknown>[],
  selected: "",
  scopedTo: "",
}));
const business = {
  id: "b1", owner_id: "owner", name: "Solar Co", vertical: "solar", website: "https://solar.test", description: null, brand_voice: null,
  primary_color: null, secondary_color: null, font: null, languages: ["en"], locations: ["Jaipur"], target_audience: null, usps: [], offers: [],
  logo_url: null, phone: "+911234567890", email: null, address: null, whatsapp_template: { token: "SECRET-TEMPLATE" }, meta_pixel_id: "PIXEL-1",
  created_at: "2026-10-01", updated_at: "2026-10-02",
};
const campaign = {
  id: "c1", business_id: "b1", name: "Diwali", objective: "leads", destination: "whatsapp", daily_budget: 300, status: "active",
  meta_campaign_id: "META-1", meta_adset_id: "ADSET", meta_ad_ids: ["AD"], meta_ad_account_id: "ACT", meta_page_id: "PAGE", raw: { access_token: "SECRET-RAW" },
  creative_ids: [], launched_at: "2026-10-03", created_at: "2026-10-01",
};
const foreignCampaign = { ...campaign, id: "c2", business_id: "other", name: "Not mine" };

vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({
    auth: { getUser: async () => ({ data: { user: db.user } }) },
    from: () => {
      const chain: Record<string, unknown> = {
        select: (columns: string) => { db.selected = columns; return chain; },
        eq: (_column: string, value: string) => { db.scopedTo = value; return chain; },
        order: () => chain, limit: () => chain,
        returns: async () => ({ data: db.leads, error: null }),
      };
      return chain;
    },
  }),
}));
vi.mock("@/lib/supabase/queries", () => ({
  getPrimaryBusiness: async () => db.business,
  getCampaigns: async () => [campaign, foreignCampaign],
  getLatestResults: async () => ({
    c1: { id: "r1", campaign_id: "c1", impressions: 900, clicks: 40, leads: 3, spend: 840, cpl: 280, fetched_at: "2026-10-26", raw: { access_token: "SECRET-RESULT" } },
  }),
  getSpendLimits: async () => ({ weeklyCapRupees: 5000, alertPct: 80, autoPause: false }),
}));
vi.mock("@/lib/alerts/settings-read", () => ({
  readAlertSettings: async () => ({ leadAlerts: true, dailyResults: false, language: "hi", number: "+91 ••••• 0001", optedOut: false, saved: true, verify_code: "SECRET-CODE" }),
}));
vi.mock("@/lib/security/rate-limit", () => ({ rateLimitResponse: async () => null }));
vi.mock("@/lib/observability/logger", () => ({ observeRoute: (_p: string, _m: string, handler: unknown) => handler }));
vi.mock("@/i18n/request-locale", () => ({ ownerError: async (key: string) => `error:${key}` }));

import { GET } from "@/app/api/my-data/route";

describe("#3349 GET /api/my-data", () => {
  beforeEach(() => {
    db.user = { id: "owner" };
    db.business = business;
    db.leads = [
      { id: "l1", business_id: "b1", campaign_id: "c1", full_name: "Ravi", phone: "+919876543210", workflow_status: "new", source: "whatsapp_manual", field_data: { token: "SECRET-FIELD" } },
      { id: "l2", business_id: "other", campaign_id: "c2", full_name: "Stranger", phone: "+910000000000", workflow_status: "new" },
    ];
  });

  it("returns this business's facts, campaigns with results, enquiries and alert settings as a private download", async () => {
    const response = await GET();
    expect(response.status).toBe(200);
    expect(response.headers.get("Content-Disposition")).toContain("attachment");
    expect(response.headers.get("Cache-Control")).toBe("private, no-store");
    const body = JSON.parse(await response.text());
    expect(body.business.name).toBe("Solar Co");
    expect(body.campaigns).toEqual([expect.objectContaining({ id: "c1", name: "Diwali", results: expect.objectContaining({ spend: 840, leads: 3 }) })]);
    expect(body.enquiries.map((lead: { id: string }) => lead.id)).toEqual(["l1"]);
    expect(body.settings).toEqual({ spend: { weeklyCapRupees: 5000, alertPct: 80, autoPause: false }, alerts: { leadAlerts: true, dailyResults: false, language: "hi", number: "+91 ••••• 0001", optedOut: false } });
    expect(db.scopedTo).toBe("b1");
  });

  it("holds back another business's rows and every token, secret and Meta access column", async () => {
    const text = await (await GET()).text();
    for (const leaked of ["SECRET", "META-1", "ADSET", "ACT", "PAGE", "PIXEL-1", "owner_id", "access_token", "Stranger", "Not mine", "0000000000", "field_data", "meta_"]) {
      expect(text).not.toContain(leaked);
    }
    expect(db.selected).not.toContain("field_data");
    expect(db.selected).not.toContain("*");
  });

  it("refuses a signed-out request and a missing business", async () => {
    db.user = null;
    expect((await GET()).status).toBe(401);
    db.user = { id: "owner" }; db.business = null;
    expect((await GET()).status).toBe(404);
  });
});
