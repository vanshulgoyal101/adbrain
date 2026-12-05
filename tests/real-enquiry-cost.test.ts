import { describe, expect, it } from "vitest";
import { costPerRealEnquiry, costPerRealEnquiryByCampaign, totalCostPerRealEnquiry } from "@/lib/campaign/real-enquiry-cost";
import { pilotRows, type PilotData } from "@/lib/observability/core-scoreboard";

// #2965 (#2905): ₹ per owner-marked real enquiry; "closed" is not interested, so it never counts.
const lead = (campaign_id: string | null, workflow_status: string, full_name: string | null = "Asha") => ({ campaign_id, workflow_status, full_name });

describe("cost per real enquiry (#2965)", () => {
  it("is not enough, never ₹0, with no marked enquiry or no spend", () => {
    expect(costPerRealEnquiry(500, 0)).toEqual({ enough: false, real: 0 });
    expect(costPerRealEnquiry(0, 2)).toEqual({ enough: false, real: 2 });
    expect(costPerRealEnquiry(null, 2)).toEqual({ enough: false, real: 2 });
  });

  it("divides spend by the marked real enquiries; partial spend is the spend so far", () => {
    expect(costPerRealEnquiry(300, 4)).toEqual({ enough: true, cost: 75, real: 4 });
  });

  it("counts qualified, booked and customer, not new, contacted, closed or Meta test leads", () => {
    const leads = [lead("a", "qualified"), lead("a", "booked"), lead("a", "customer"), lead("a", "new"), lead("a", "contacted"), lead("a", "closed"),
      lead("a", "qualified", "<test lead: dummy data for x>"), lead(null, "customer")];
    const byCampaign = costPerRealEnquiryByCampaign([{ id: "a", spend: 300 }, { id: "b", spend: 200 }, { id: "c", spend: null }], leads);
    expect(byCampaign.get("a")).toEqual({ enough: true, cost: 100, real: 3 });
    expect(byCampaign.get("b")).toEqual({ enough: false, real: 0 });
    expect(byCampaign.get("c")).toEqual({ enough: false, real: 0 });
  });

  it("totals every campaign's spend, including one with no marked enquiry", () => {
    expect(totalCostPerRealEnquiry([{ id: "a", spend: 300 }, { id: "b", spend: 100 }], [lead("a", "customer"), lead("z", "customer")]))
      .toEqual({ enough: true, cost: 400, real: 1 });
  });
});

describe("scoreboard pilots: ₹ per real enquiry (#2965)", () => {
  const now = new Date("2026-12-04T00:00:00Z");
  const data: PilotData = {
    prospectBusinessIds: [], handedOverBusinessIds: ["p"], firstLaunch: { p: "2026-12-01T00:00:00Z" }, day7Answers: {}, recentEnquiries: [], excludedBusinessIds: [], now,
  };
  const row = (d: PilotData) => pilotRows(d).find((r) => r.step === "Pilots: ₹ per real enquiry");

  it("leaves the row out when the data was not read", () => {
    expect(row(data)).toBeUndefined();
  });

  it("says not enough marked yet, then shows the rupees for live pilots only", () => {
    const campaigns = [{ id: "a", business_id: "p", spend: 900 }, { id: "x", business_id: "other", spend: 5000 }];
    expect(row({ ...data, realEnquiry: { campaigns, leads: [lead("x", "customer")] } })?.now).toBe("not enough marked yet");
    expect(row({ ...data, realEnquiry: { campaigns, leads: [lead("a", "qualified"), lead("a", "customer"), lead("x", "customer")] } })?.now).toBe("₹450 (2 marked real)");
  });
});
