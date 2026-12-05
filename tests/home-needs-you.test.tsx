// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { HomeNeedsYou } from "@/components/home-needs-you";
import { needsYou, stalledSpend, waitingOverTwoHours } from "@/lib/home/needs-you";
import type { MetaProblem } from "@/lib/meta/account-problem";

const NOW = new Date("2026-12-05T09:30:00Z");
const snap = (iso: string, spend: number, conversations: number) => ({ fetched_at: iso, spend, conversations, leads: 0 });
const problem: MetaProblem = { kind: "payment_failed", en: "Meta could not charge your card.", hi: "Meta आपके कार्ड से भुगतान नहीं ले पाया।", action: { kind: "open_meta", url: "https://business.facebook.com/billing_hub/payment_activity", label: "Pay in Meta", labelHi: "Meta में भुगतान करें" } };
const stalled = (n: number, spend: number) => ({ campaignId: `c${n}`, name: `Diwali ${n}`, spend });

describe("needsYou rules (#3334)", () => {
  it("is empty when all is well", () => {
    expect(needsYou({ waitingOverTwoHours: 0, stalled: [] })).toEqual([]);
  });
  it("orders waiting enquiries, then stalled campaigns by spend, then the Meta problem", () => {
    const items = needsYou({ waitingOverTwoHours: 2, stalled: [stalled(1, 100), stalled(2, 400)], metaProblem: problem });
    expect(items.map((item) => item.kind)).toEqual(["waiting", "stalled", "stalled"]);
    expect(items[1]).toMatchObject({ campaignId: "c2" });
  });
  it("never lists more than three", () => {
    expect(needsYou({ waitingOverTwoHours: 1, stalled: [stalled(1, 1), stalled(2, 2), stalled(3, 3)], metaProblem: problem })).toHaveLength(3);
    expect(needsYou({ waitingOverTwoHours: 0, stalled: [stalled(1, 1)], metaProblem: problem }).map((item) => item.kind)).toEqual(["stalled", "meta_problem"]);
  });
});

describe("what counts", () => {
  const row = (iso: string, extra = {}) => ({ campaign_id: "c", full_name: "Asha", first_contacted_at: null, workflow_status: "new", created_time: iso, created_at: iso, ...extra }) as never;
  it("counts only enquiries waiting more than 2 hours", () => {
    const rows = [row("2026-12-05T06:00:00Z"), row("2026-12-05T09:00:00Z"), row("2026-12-05T05:00:00Z", { first_contacted_at: "2026-12-05T05:10:00Z" })];
    expect(waitingOverTwoHours(rows, NOW.getTime())).toBe(1);
  });
  it("a campaign is stalled with spend and no result on each of the last 3 full days", () => {
    expect(stalledSpend([snap("2026-12-01T18:00:00Z", 0, 0), snap("2026-12-04T18:00:00Z", 450, 0)], NOW, { destination: "whatsapp", objective: "" })).toBe(450);
  });
  it("is not stalled with a result in the window, or with no spend", () => {
    expect(stalledSpend([snap("2026-12-01T18:00:00Z", 0, 0), snap("2026-12-03T18:00:00Z", 300, 1), snap("2026-12-04T18:00:00Z", 450, 1)], NOW, { destination: "whatsapp", objective: "" })).toBeNull();
    expect(stalledSpend([snap("2026-12-01T18:00:00Z", 0, 0)], NOW, { destination: "whatsapp", objective: "" })).toBeNull();
  });
});

describe("HomeNeedsYou", () => {
  const items = needsYou({ waitingOverTwoHours: 3, stalled: [stalled(1, 400)], metaProblem: problem });
  it("renders nothing with no items", () => {
    const { container } = render(<HomeNeedsYou items={[]} />);
    expect(container.innerHTML).toBe("");
  });
  it("lists each item with its link, in English", () => {
    render(<HomeNeedsYou items={items} />);
    expect(screen.getByText("3 people have waited over 2 hours for a reply.")).toBeTruthy();
    expect(screen.getByRole("link", { name: "Reply now" }).getAttribute("href")).toBe("/leads");
    expect(screen.getByRole("link", { name: "See why" }).getAttribute("href")).toBe("/campaigns");
    expect(screen.getAllByRole("listitem")).toHaveLength(3);
  });
  it("lists them in Hindi", () => {
    render(<HomeNeedsYou items={items} locale="hi" />);
    expect(screen.getByText(/3 लोग 2 घंटे से ज़्यादा/)).toBeTruthy();
    expect(screen.getByText("Meta आपके कार्ड से भुगतान नहीं ले पाया।")).toBeTruthy();
  });
});
