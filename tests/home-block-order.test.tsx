// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { WorkspaceHome } from "@/components/workspace-home";
import { planHomeSignals } from "@/lib/home/block-order";
import type { SpendEvaluation } from "@/lib/campaign/spend";
import type { Business, Campaign } from "@/lib/types";

vi.mock("next/navigation", async (actual) => ({ ...(await actual<typeof import("next/navigation")>()), useRouter: () => ({ refresh: () => {} }) }));

const business = { id: "b", name: "Local services", vertical: "Home services", locations: ["Jaipur"] } as Business;
const live = { id: "c", status: "active", launched_at: "2026-10-01T10:00:00Z", meta_campaign_id: "1" } as unknown as Campaign;
const over = { capRupees: 1000, projectedWeekly: 1500, trackedSpend: 1200, usedRupees: 1500, pct: 150, status: "over", headroomRupees: 0 } as SpendEvaluation;
const now = Date.parse("2026-10-26T10:00:00Z");

const all = {
  business,
  creatives: [],
  campaigns: [live],
  audit: [],
  metaReady: true,
  spend: over,
  adReview: { kind: "rejected", campaignId: "c" } as const,
  rejectedAds: <p>Meta did not approve this ad</p>,
  firstEnquiry: { name: "Rohit", at: "2026-10-26T04:10:00Z" },
  yesterday: <p>Yesterday block</p>,
  weekSummary: <p>Week block</p>,
  pilotQuestion: <p>Pilot block</p>,
  now,
};

const position = (container: HTMLElement, text: RegExp | string) => {
  const nodes = [...container.querySelectorAll("*")];
  const node = nodes.find((el) => el.children.length === 0 && (typeof text === "string" ? el.textContent === text : text.test(el.textContent ?? "")));
  if (!node) throw new Error(`missing ${String(text)}`);
  return nodes.indexOf(node);
};

describe("#3340 Home block order", () => {
  it("orders the banners by urgency and keeps only what fits a phone's first screen above the next step", () => {
    expect(planHomeSignals(["checking", "waiting", "spend", "rejected"])).toEqual({
      first: ["spend", "rejected"],
      later: ["waiting"],
    });
  });

  it("drops a signal another block already shows, and never pairs 'checking' with a rejection", () => {
    expect(planHomeSignals(["spend", "waiting", "rejected", "checking"], ["waiting"]).later).toEqual([]);
    expect(planHomeSignals(["checking", "rejected"]).first).toEqual(["rejected"]);
  });

  it("renders every block at once: urgent first, the rest after, each problem said once", () => {
    const { container } = render(<WorkspaceHome {...all} />);
    const order = [/over your weekly limit|weekly/i, "Meta did not approve this ad", /Rohit/, "Yesterday block", "Week block", "Pilot block"].map((text) => position(container, text));
    expect(order).toEqual([...order].sort((a, b) => a - b));
    expect(screen.getAllByText("Meta did not approve this ad")).toHaveLength(1);
    expect(screen.getAllByRole("region", { name: "Newest enquiry" })).toHaveLength(1);
    // The enquiry banner is the third signal, so it waits below the next step on a phone.
    expect(screen.getByRole("region", { name: "Newest enquiry" }).parentElement?.className).toContain("max-sm:order-2");
    expect(screen.getByText("Meta did not approve this ad").parentElement?.className).not.toContain("max-sm:order-2");
  });

  it("a new owner sees no banners, only the first steps", () => {
    render(<WorkspaceHome business={null} creatives={[]} campaigns={[]} audit={[]} metaReady={false} spend={null} />);
    expect(screen.queryByRole("region", { name: "Newest enquiry" })).toBeNull();
    expect(screen.queryByText(/Meta checks your ads/)).toBeNull();
  });

  it("when all is well Home has no banner at all", () => {
    render(<WorkspaceHome {...empty()} />);
    expect(screen.queryByRole("alert")).toBeNull();
    expect(screen.queryByRole("status")).toBeNull();
    expect(screen.queryByRole("region", { name: "Newest enquiry" })).toBeNull();
  });
});

function empty() {
  return { business, creatives: [], campaigns: [live], audit: [], metaReady: true, spend: null, now };
}
