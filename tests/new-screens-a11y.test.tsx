// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import axe from "axe-core";
import { afterEach, describe, expect, it, vi } from "vitest";
import { AdResults } from "@/components/ad-results";
import { CampaignDays } from "@/components/campaign-days";
import { HomeNeedsYou } from "@/components/home-needs-you";
import { HomeYesterday } from "@/components/home-yesterday";
import { LeadInbox } from "@/components/lead-inbox";
import { RunAgainButton } from "@/components/run-again-button";
import { lastDays, lastSevenDays, weekComparison, type DaySnapshot } from "@/lib/campaign/last-seven-days";
import { needsYou } from "@/lib/home/needs-you";
import type { Lead } from "@/lib/types";
import en from "../messages/en.json";
import hi from "../messages/hi.json";

// #3342: an automated accessibility pass over the screens added in #3317, #3324, #3326, #3327, #3332, #3333, #3334, #3335.
vi.mock("next/navigation", () => ({ usePathname: () => "/leads", useRouter: () => ({ replace: vi.fn(), push: vi.fn(), refresh: vi.fn() }), useSearchParams: () => new URLSearchParams() }));

// jsdom has no layout or paint, so contrast and region rules cannot be judged here.
async function violations(container: Element) {
  const result = await axe.run(container, { rules: { "color-contrast": { enabled: false }, region: { enabled: false } } });
  return result.violations.filter((violation) => violation.impact === "serious" || violation.impact === "critical")
    .map((violation) => `${violation.id}: ${violation.nodes.map((node) => node.html).join(" | ")}`);
}

const NOW = new Date("2026-12-05T09:30:00Z");
const snap = (iso: string, spend: number, conversations: number): DaySnapshot => ({ fetched_at: iso, spend, conversations, leads: 0 });
const history = [snap("2026-11-21T18:00:00Z", 0, 0), snap("2026-11-28T18:00:00Z", 400, 4), snap("2026-12-04T18:00:00Z", 1000, 10)];
const lead = (n: number): Lead => ({
  id: `20000000-0000-4000-8000-00000000000${n}`, business_id: "b1", campaign_id: null, meta_lead_id: `m${n}`, full_name: `Person ${n}`, email: null,
  phone: `+91900000000${n}`, city: "Pune", form_name: "Form", created_time: new Date().toISOString(), field_data: [], workflow_status: "new", follow_up_note: null,
} as unknown as Lead);
const problem = { kind: "payment_failed" as const, en: "Meta could not charge your card.", hi: "Meta आपके कार्ड से भुगतान नहीं ले पाया।", action: { kind: "open_meta" as const, url: "https://business.facebook.com/billing_hub/payment_activity", label: "Pay in Meta", labelHi: "Meta में भुगतान करें" } };
const needs = needsYou({ waitingOverTwoHours: 3, stalled: [{ campaignId: "c1", name: "Diwali", spend: 400 }], metaProblem: problem });

afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

async function openDays(words?: never) {
  const days = lastSevenDays(history, NOW, "whatsapp");
  const comparison = weekComparison(lastDays(history, NOW, "whatsapp", null, 14));
  vi.stubGlobal("fetch", vi.fn(async () => Response.json({ ok: true, days, comparison, syncedAt: "2026-12-05T08:00:00Z" })));
  const view = render(<CampaignDays campaignId="c1" destination="whatsapp" words={words} />);
  const details = view.container.querySelector("details") as HTMLDetailsElement;
  details.open = true;
  fireEvent(details, new Event("toggle"));
  await screen.findByRole("table");
  return view;
}

describe.each([["en", undefined], ["hi", { locale: "hi", messages: hi.verdict }]] as const)("new screens have no serious axe violations (%s)", (locale, verdictWords) => {
  it("Campaign: last 7 days and week comparison (#3317, #3335)", async () => {
    const view = await openDays(verdictWords as never);
    expect(await violations(view.container)).toEqual([]);
  });
  it("Run again (#3326)", async () => {
    const view = render(<RunAgainButton onRunAgain={() => undefined} words={verdictWords as never} />);
    expect(await violations(view.container)).toEqual([]);
  });
  it("Home: yesterday and needs you today (#3327, #3334)", async () => {
    const view = render(<><HomeYesterday summary={{ spend: 250, enquiries: 4, each: 62.5 }} locale={locale} /><HomeNeedsYou items={needs} locale={locale} /></>);
    expect(await violations(view.container)).toEqual([]);
  });
  it("Enquiries: download link, select several and the bulk bar (#3324, #3332)", async () => {
    const leads = [lead(1), lead(2)];
    vi.stubGlobal("fetch", vi.fn(async () => Response.json({ leads, total: 2, nextCursor: null })));
    const view = render(<LeadInbox businessName="Fixture" initialLeads={leads} initialTotal={2} metaReady={false}
      words={{ locale, messages: locale === "hi" ? hi.enquiries : en.enquiries } as never} />);
    expect(await violations(view.container)).toEqual([]);
    fireEvent.click(screen.getAllByRole("button").find((button) => /Select several|कई चुनें/.test(button.textContent ?? "")) ?? screen.getAllByRole("button")[0]);
    expect(await violations(view.container)).toEqual([]);
  });
  it("Campaign ads with Share (#3333)", async () => {
    const row = { adId: "1", name: "Ad 1", delivered: true, replaced: false, best: false, earlier: false, impressions: 100, results: 2, spend: 200, costPerResult: 100,
      creative: { headline: "Cut your power bill", imageUrl: "https://cdn.example/creatives/b1/g1/offer-ad.png" } };
    vi.stubGlobal("fetch", vi.fn(async () => Response.json({ ok: true, syncedAt: new Date().toISOString(), ads: [row] })));
    const view = render(<AdResults campaignId="c1" words={verdictWords as never} />);
    const details = view.container.querySelector("details") as HTMLDetailsElement;
    details.open = true;
    fireEvent(details, new Event("toggle"));
    await screen.findByRole("list");
    expect(await violations(view.container)).toEqual([]);
  });
});
