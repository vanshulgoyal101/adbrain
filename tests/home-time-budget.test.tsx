import { beforeEach, describe, expect, it, vi } from "vitest";

// #3353: every Home read waits LATENCY; the loader must stay a few rounds deep and issue a fixed set of reads.
const { LATENCY, probe, slow, business, campaigns } = vi.hoisted(() => {
  const LATENCY = 60;
  const probe = { calls: [] as { name: string; at: number }[], t0: 0 };
  const slow = <T,>(name: string, value: T) => () => {
    probe.calls.push({ name, at: Date.now() - probe.t0 });
    return new Promise<T>((resolve) => setTimeout(() => resolve(value), LATENCY));
  };
  const business = { id: "b1", name: "Solar Co", vertical: "solar", description: "Panels", brand_voice: "warm", target_audience: "Homes", locations: ["Jaipur"] };
  const campaigns = [{ id: "c1", name: "Diwali", status: "active", daily_budget: 300, raw: {}, meta_campaign_id: "m1", launched_at: "2026-10-01T10:00:00Z" }];
  return { LATENCY, probe, slow, business, campaigns };
});

vi.mock("next/headers", () => ({ cookies: async () => ({ has: () => false }) }));
vi.mock("@/i18n/request-locale", () => ({ requestLocale: async () => "en" }));
vi.mock("@/lib/supabase/server", () => ({ createClient: async () => ({}) }));
vi.mock("@/lib/prospect/transfer-server", () => ({ myPendingTransfer: async () => null }));
vi.mock("@/lib/supabase/queries", () => ({
  getPrimaryBusiness: slow("business", business),
  getCreativePreviews: slow("creatives", []),
  getCampaigns: slow("campaigns", campaigns),
  getApprovedCreatives: slow("approved", []),
  getAuditLog: slow("audit", []),
  getSpendEvaluation: slow("spend", { evaluation: { status: "healthy" } }),
  getLatestResultsWithEnquiries: slow("results", {}),
  getAdStatuses: slow("adStatuses", []),
}));
vi.mock("@/services/meta-access", () => ({ getMetaConnection: slow("meta", { ready: true }) }));
vi.mock("@/services/meta-throttle", () => ({ metaWaitFor: slow("metaWait", null) }));
vi.mock("@/lib/leads/reply-time", () => ({
  recentReplyMinutes: slow("replyMinutes", null),
  inboxSummary: slow("inbox", { waiting: 0 }),
  newestWaitingEnquiry: slow("firstEnquiry", null),
}));
vi.mock("@/lib/home/campaign-snapshots", () => ({ readCampaignSnapshots: slow("snapshots", new Map()) }));
vi.mock("@/lib/home/needs-you", () => ({ loadNeedsYou: slow("needsYou", []) }));
vi.mock("@/lib/home/yesterday", () => ({ loadYesterday: slow("yesterday", null) }));
vi.mock("@/lib/home/week-summary-load", () => ({ loadWeekSummary: slow("week", null) }));
vi.mock("@/lib/feedback/pilot-day7-store", () => ({ pilotDay7Facts: slow("pilot", null) }));
vi.mock("@/lib/results-card/store", () => ({ resultsCardFacts: slow("resultsCard", null), resultsCardLines: () => ({}) }));
vi.mock("@/lib/campaign/ad-results-store", () => ({ adResultsEnabled: () => true }));

import DashboardPage from "@/app/(app)/dashboard/page";

describe("#3353 Home server time budget", () => {
  beforeEach(() => { probe.calls = []; probe.t0 = Date.now(); });

  it("issues a fixed set of reads and reads in parallel rounds and stays inside its time budget", async () => {
    const started = Date.now();
    const page = await DashboardPage();
    const elapsed = Date.now() - started;
    expect(page.props.business.id).toBe("b1");

    const names = probe.calls.map((call) => call.name).sort();
    expect(names).toEqual(["adStatuses", "audit", "business", "campaigns", "creatives", "firstEnquiry", "inbox", "meta", "metaWait", "needsYou", "pilot", "replyMinutes", "resultsCard", "results", "snapshots", "spend", "week", "yesterday"].sort());

    // Rounds: the business, then the three page reads, then every independent read at once, then the readers of the shared snapshots.
    const rounds = new Set(probe.calls.map((call) => Math.round(call.at / LATENCY)));
    expect(rounds.size).toBeLessThanOrEqual(4);
    const secondRead = probe.calls.find((call) => call.name === "snapshots")!.at;
    for (const name of ["results", "replyMinutes", "inbox", "firstEnquiry", "adStatuses", "metaWait", "pilot", "resultsCard"]) {
      const at = probe.calls.find((call) => call.name === name)!.at;
      expect(Math.abs(at - secondRead), `${name} starts as soon as the campaigns are known`).toBeLessThan(LATENCY / 2 + 20);
    }
    // The slowest chain is business, campaigns, snapshots, then its readers (4 reads deep); sequential reads would add more.
    expect(elapsed).toBeLessThan(LATENCY * 5 + 150);
  });
});
