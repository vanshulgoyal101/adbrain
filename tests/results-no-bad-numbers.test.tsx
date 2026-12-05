// @vitest-environment jsdom
import { render } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { WorkspaceHome } from "@/components/workspace-home";
import { dailyResultsParams } from "@/lib/alerts/daily-results";
import { cardFigures } from "@/lib/campaign/card-figures";
import { homeResults } from "@/lib/campaign/home-results";
import type { AdResult } from "@/lib/meta/insights";
import type { Business, Campaign, CampaignResult } from "@/lib/types";
import en from "../messages/en.json";
import hi from "../messages/hi.json";

vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: () => {} }) }));

// #3252: owners never read NaN, Infinity or "₹0 per enquiry"; a cost shows only when it means something.
const BAD = /NaN|Infinity|undefined|null|₹0(?![\d.,])/;
const campaign = (id = "a") => ({ id, name: id, status: "active", destination: "instant_form", daily_budget: 300, raw: {}, creative_ids: [], meta_campaign_id: "2" }) as unknown as Campaign;
const result = (extra: Partial<CampaignResult> = {}) =>
  ({ campaign_id: "a", conversations: 0, leads: 0, spend: 0, impressions: 900, clicks: 10, fetched_at: "2026-10-28T10:00:00Z", raw: {}, real_enquiries: 0, customers: 0, cpl: null, cost_per_conversation: null, ...extra }) as unknown as CampaignResult;
const business = { id: "b", name: "Solar", vertical: "solar", locations: ["Mohali"], description: "x", target_audience: "y", brand_voice: "z" } as unknown as Business;
const ad = (extra: Partial<AdResult> = {}): AdResult => ({ adId: "1", name: "Ad", effectiveStatus: "ACTIVE", creativeId: null, delivered: true, impressions: 100, clicks: 5, spend: 0, results: 0, costPerResult: null, replaced: false, ...extra });
const daily = (ads: AdResult[], language: "en" | "hi") => dailyResultsParams({ businessName: "Solar", day: "2026-10-26", campaigns: [{ whatsapp: true, ads }] }, language);

const spendCases: [string, Partial<CampaignResult>][] = [
  ["zero enquiries", { leads: 0, spend: 500 }],
  ["spend without enquiries", { leads: 0, spend: 1200 }],
  ["enquiries without spend", { leads: 4, spend: 0 }],
  ["null spend", { leads: 4, spend: null as never }],
  ["missing spend", { leads: 4, spend: undefined as never }],
  ["partial day", { leads: 1, spend: 0.4 }],
  ["very large numbers", { leads: 12345678, spend: 987654321 }],
];

describe("Results never show NaN, ₹0 per enquiry or Infinity (#3252)", () => {
  it("Home's numbers", () => {
    for (const [name, extra] of spendCases) {
      const summary = homeResults([campaign()], { a: result(extra) })!;
      if (summary.perEnquiry !== null) {
        expect(Number.isFinite(summary.perEnquiry), name).toBe(true);
        expect(summary.perEnquiry, name).toBeGreaterThan(0);
      }
    }
  });

  for (const [lang, messages] of [["en", en], ["hi", hi]] as const) {
    it(`Home renders no bad number in ${lang}`, () => {
      for (const [name, extra] of spendCases) {
        const { container, unmount } = render(<WorkspaceHome business={business} creatives={[]} campaigns={[campaign()]} audit={[]} metaReady spend={null} results={{ a: result(extra) }} locale={lang} />);
        const figures = [...container.querySelectorAll("dd")].map((dd) => dd.textContent ?? "");
        expect(figures[0] + figures[2], name).not.toMatch(BAD);
        expect(container.textContent, name).not.toMatch(/NaN|Infinity|undefined/);
        unmount();
      }
      expect(messages.notices).toBeTruthy();
    });

    it(`the daily results line in ${lang}`, () => {
      expect(daily([ad()], lang)).toBeNull();
      for (const spend of [0, 0.4, 500, 98765432.1, null as never, Number.NaN]) {
        for (const results of [0, 3]) {
          const params = daily([ad({ spend, results })], lang);
          if (!params) continue;
          expect(params.join(" | "), `${spend}/${results}`).not.toMatch(BAD);
        }
      }
      expect(daily([ad({ spend: 98765432.1, results: 1 })], lang)![2]).toBe("9,87,65,432");
    });
  }

  it("the card shows a dash, never ₹0, NaN or Infinity", () => {
    for (const [name, extra] of spendCases) {
      const figures = cardFigures("instant_form", result(extra) as never);
      expect(`${figures.value} ${figures.cost}`, name).not.toMatch(BAD);
    }
    expect(cardFigures("instant_form", result({ leads: 12345678, spend: 987654321 }) as never).value).toBe("1,23,45,678");
  });
});
