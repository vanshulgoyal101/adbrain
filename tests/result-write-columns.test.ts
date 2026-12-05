import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { campaignResultValues } from "@/lib/campaign/result-write";
import type { CampaignInsights } from "@/lib/meta/insights";

// The spread in campaignResultValues skips TS excess-property checks, so an unknown column would only fail at PostgREST (PGRST204).
function insertColumns(): Set<string> {
  const source = readFileSync("src/lib/types/campaign.ts", "utf8");
  const table = source.slice(source.indexOf("campaign_results: {"));
  const insert = table.slice(table.indexOf("Insert: {"), table.indexOf("Update:"));
  return new Set([...insert.matchAll(/^\s+(\w+)\??:/gm)].map((m) => m[1]));
}

describe("campaignResultValues", () => {
  it("writes only columns that campaign_results has", () => {
    const insights: CampaignInsights = {
      destination: "website", periodStart: "2026-12-01", periodEnd: "2026-12-02", impressions: 1, clicks: 1, leads: 0, spend: 10, cpl: null,
      conversations: 1, costPerConversation: 10, whatsappOpens: 1, landingPageViews: 1, linkClicks: 1,
      conversionGoal: "leads", conversions: 2, conversionValue: 5, costPerConversion: 5,
    };
    const columns = insertColumns();
    const extra = Object.keys(campaignResultValues("c1", insights)).filter((key) => !columns.has(key));
    expect(extra).toEqual([]);
  });
});
