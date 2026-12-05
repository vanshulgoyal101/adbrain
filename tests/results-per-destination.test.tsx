// @vitest-environment jsdom
// #3267: results are labelled for the campaign's own destination, in English and Hindi, never with another destination's word.
import { cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import en from "../messages/en.json";
import hi from "../messages/hi.json";
import { CardResults } from "@/components/campaign-card-results";
import { dailyResultsParams } from "@/lib/alerts/daily-results";
import { campaignWhatsAppSummary } from "@/lib/campaign/results-summary";
import type { AdResult } from "@/lib/meta/insights";
import type { Campaign, CampaignResult } from "@/lib/types";

vi.mock("@/components/ad-results", () => ({ PauseOffer: () => null, useWeakAd: () => [null, vi.fn()] }));
afterEach(cleanup);

type Case = { name: string; destination: "whatsapp" | "instant_form" | "website"; objective: string; result: Record<string, number | null>; en: { count: string; cost: string; value: string; costValue: string }; hi: { count: string; cost: string } };
const CASES: Case[] = [
  { name: "WhatsApp", destination: "whatsapp", objective: "messages", result: { conversations: 12, cost_per_conversation: 25 },
    en: { count: "WhatsApp chats", cost: "Cost / chat", value: "12", costValue: "₹25" }, hi: { count: "WhatsApp चैट", cost: "खर्च / चैट" } },
  { name: "Instant form", destination: "instant_form", objective: "leads", result: { leads: 8, cpl: 37.5 },
    en: { count: "Leads", cost: "Cost / lead", value: "8", costValue: "₹37.50" }, hi: { count: "पूछताछ", cost: "खर्च / पूछताछ" } },
  { name: "Website visits", destination: "website", objective: "traffic", result: { landing_page_views: 40, link_clicks: 60 },
    en: { count: "Website visits", cost: "Cost / visit", value: "40", costValue: "₹7.50" }, hi: { count: "वेबसाइट विज़िट", cost: "खर्च / विज़िट" } },
  { name: "Website leads", destination: "website", objective: "leads", result: { conversions: 5 },
    en: { count: "Website leads", cost: "Cost / website lead", value: "5", costValue: "₹60" }, hi: { count: "वेबसाइट लीड", cost: "खर्च / वेबसाइट लीड" } },
  { name: "Website sales", destination: "website", objective: "sales", result: { conversions: 4 },
    en: { count: "Website sales", cost: "Cost / website purchase", value: "4", costValue: "₹75" }, hi: { count: "वेबसाइट बिक्री", cost: "खर्च / वेबसाइट बिक्री" } },
];

const campaign = (c: Case) => ({ id: "c1", name: "Offer", status: "active", objective: c.objective, destination: c.destination, daily_budget: 300, meta_campaign_id: "m1", raw: {}, created_at: "2026-12-01T00:00:00.000Z" }) as unknown as Campaign;
const result = (c: Case) => ({
  id: "r1", campaign_id: "c1", spend: 300, impressions: 5000, clicks: 90, leads: null, cpl: null, conversations: null, cost_per_conversation: null,
  landing_page_views: null, link_clicks: null, conversions: null, destination: c.destination, fetched_at: new Date().toISOString(), ...c.result,
}) as unknown as CampaignResult;

describe.each([["en", en], ["hi", hi]] as const)("campaign card results per destination (%s, #3267)", (locale, messages) => {
  it.each(CASES)("$name: its own count and cost labels, no other destination's words", (c) => {
    const { container } = render(<CardResults campaign={campaign(c)} result={result(c)} outcome={c.destination} comparison={null} waiting={0} onRunAgain={vi.fn()} runAgainBusy={false} perAd={false} onWeakAd={vi.fn()}
      words={{ locale, messages: messages.verdict } as never} />);
    const text = container.textContent ?? "";
    const labels = locale === "en" ? c.en : c.hi;
    expect(text).toContain(labels.count);
    expect(text).toContain(labels.cost);
    expect(text).not.toMatch(/NaN|Infinity|undefined/);
    if (c.destination !== "whatsapp") expect(text).not.toMatch(locale === "en" ? /WhatsApp|chat/i : /WhatsApp|चैट/);
    if (locale === "en") {
      expect(text).toContain(c.en.costValue);
    }
  });
});

describe("daily results line: never a WhatsApp word on a website campaign (#3267)", () => {
  const ad = (over: Partial<AdResult>): AdResult => ({ id: "a", name: "Offer", spend: 300, impressions: 1000, clicks: 40, results: 0, costPerResult: null, ...over }) as AdResult;
  it.each(["en", "hi"] as const)("%s: a website campaign's top ad is named by clicks", (language) => {
    const params = dailyResultsParams({ businessName: "Solar", day: "2026-12-04", campaigns: [{ whatsapp: false, ads: [ad({ clicks: 40 })] }] }, language)!;
    expect(params[5]).toContain("40");
    expect(params.join(" ")).not.toMatch(language === "en" ? /WhatsApp|chat/i : /WhatsApp|चैट/);
  });
  it.each(["en", "hi"] as const)("%s: a WhatsApp campaign's top ad is named by WhatsApp taps", (language) => {
    const params = dailyResultsParams({ businessName: "Solar", day: "2026-12-04", campaigns: [{ whatsapp: true, ads: [ad({ whatsappOpens: 15, clicks: 40 })] }] }, language)!;
    expect(params[5]).toContain("15");
  });
});

describe("WhatsApp summary line per destination (#3267)", () => {
  it.each(CASES)("$name: names its own unit and cost, never another destination's", (c) => {
    const text = campaignWhatsAppSummary(campaign(c) as never, result(c) as never);
    expect(text).not.toMatch(/NaN|Infinity/);
    if (c.destination !== "whatsapp") expect(text).not.toMatch(/WhatsApp chat/);
    expect(text).toMatch(/^Offer\nSpent ₹300 \(₹300 a day\)\n/);
  });
});
