// #3448: the supported ad-account currencies and their minor-unit rules.
import { describe, expect, it } from "vitest";
import { adAccountMoney, formatAccountAmount, fromMinorUnits, isSupportedAdAccountCurrency, toMinorUnits } from "@/lib/meta-shared/ad-account-money";

describe("ad account money (#3448)", () => {
  it.each([["INR", true], ["CAD", true], ["USD", true], ["EUR", false], ["inr", false], ["", false], [null, false], [undefined, false]])("%j supported: %s", (currency, supported) => {
    expect(isSupportedAdAccountCurrency(currency)).toBe(supported);
    expect(adAccountMoney(currency) !== null).toBe(supported);
  });

  it("INR keeps its recorded floor of ₹96 and paise exponent", () => {
    expect(adAccountMoney("INR")).toEqual({ currency: "INR", exponent: 2, minDailyBudget: 96 });
  });

  it.each([["INR", 96, 9600], ["CAD", 2, 200], ["CAD", 12.34, 1234], ["USD", 12.34, 1234]] as const)("%s %s is %s minor units and back", (currency, whole, minor) => {
    const money = adAccountMoney(currency)!;
    expect(toMinorUnits(whole, money)).toBe(minor);
    expect(fromMinorUnits(minor, money)).toBe(whole);
  });

  it("formats in the account's currency", () => {
    expect(formatAccountAmount(96, "INR")).toBe("₹96");
    expect(formatAccountAmount(2, "CAD")).toBe("CA$2");
  });
});

describe("formatMoney by account currency (#3448)", () => {
  it("defaults to rupees and formats a CAD account's amounts in CAD", async () => {
    const { formatMoney } = await import("@/lib/format");
    expect(formatMoney(10_000)).toBe("₹10,000");
    expect(formatMoney(7.78)).toBe("₹7.78");
    expect(formatMoney(10_000, "CAD")).toBe("CA$10,000");
    expect(formatMoney(7.78, "CAD")).toBe("CA$7.78");
    expect(formatMoney(10_000, "USD")).toMatch(/10,000/);
    expect(formatMoney(7.78, "USD")).toMatch(/7\.78/);
  });
});

describe("weekly spend check on a CAD account (#3448)", () => {
  it("never compares the rupee weekly cap to a CAD or other non-INR observation", async () => {
    const { weeklySpendDecision } = await import("@/lib/campaign/spend");
    const limits = { weeklyCapRupees: 600, weeklyCapCurrency: "INR", alertPct: 80, autoPause: true };
    const active = { id: "c1", status: "active", daily_budget: 200, meta_campaign_id: "m1" } as never;
    const now = new Date("2026-10-22T06:00:00Z");
    const observe = (currency: string) => async () => ({
      insights: { spend: 650, periodStart: "2026-10-19", periodEnd: "2026-10-22" } as never, currency, timezoneName: "America/Toronto",
    });
    expect(await weeklySpendDecision([active], limits, observe("CAD"), now)).toEqual({ toPause: ["c1"], verified: false });
    expect(await weeklySpendDecision([active], limits, observe("EUR"), now)).toEqual({ toPause: ["c1"], verified: false });
  });
});

describe("weekly cap in the account's currency (#3476)", () => {
  const active = { id: "c1", status: "active", daily_budget: 200, meta_campaign_id: "m1" } as never;
  const now = new Date("2026-10-22T06:00:00Z");
  const observe = (currency: string, spend: number) => async () => ({
    insights: { spend, periodStart: "2026-10-19", periodEnd: "2026-10-22" } as never, currency, timezoneName: "America/Toronto",
  });

  it("pauses a CAD campaign at the CA$ cap and leaves it running below", async () => {
    const { weeklySpendDecision } = await import("@/lib/campaign/spend");
    const limits = { weeklyCapRupees: 600, weeklyCapCurrency: "CAD", alertPct: 80, autoPause: true };
    expect(await weeklySpendDecision([active], limits, observe("CAD", 600), now)).toEqual({ toPause: ["c1"], verified: true });
    expect(await weeklySpendDecision([active], limits, observe("CAD", 599), now)).toEqual({ toPause: [], verified: true });
  });

  it("keeps the INR cap unchanged", async () => {
    const { weeklySpendDecision } = await import("@/lib/campaign/spend");
    const limits = { weeklyCapRupees: 600, weeklyCapCurrency: "INR", alertPct: 80, autoPause: true };
    expect(await weeklySpendDecision([active], limits, observe("INR", 650), now)).toEqual({ toPause: ["c1"], verified: true });
    expect(await weeklySpendDecision([active], limits, observe("INR", 100), now)).toEqual({ toPause: [], verified: true });
  });

  it("fails closed when the account currency differs from the cap's", async () => {
    const { weeklySpendDecision } = await import("@/lib/campaign/spend");
    const limits = { weeklyCapRupees: 600, weeklyCapCurrency: "CAD", alertPct: 80, autoPause: true };
    expect(await weeklySpendDecision([active], limits, observe("INR", 10), now)).toEqual({ toPause: ["c1"], verified: false });
  });

  it("formats a cap in its own currency", async () => {
    const { formatCap } = await import("@/lib/campaign/spend");
    expect(formatCap(600, "CAD")).toBe("CA$600");
    expect(formatCap(600, "INR")).toBe("₹600");
    expect(formatCap(600, "XYZ")).toBe("XYZ 600");
  });
});

describe("weekly cap in the account's currency (#3476)", () => {
  const active = { id: "c1", status: "active", daily_budget: 200, meta_campaign_id: "m1" } as never;
  const now = new Date("2026-10-22T06:00:00Z");
  const observe = (currency: string, spend: number) => async () => ({
    insights: { spend, periodStart: "2026-10-19", periodEnd: "2026-10-22" } as never, currency, timezoneName: "America/Toronto",
  });

  it("pauses a CAD campaign at the CA$ cap and leaves it running below", async () => {
    const { weeklySpendDecision } = await import("@/lib/campaign/spend");
    const limits = { weeklyCapRupees: 600, weeklyCapCurrency: "CAD", alertPct: 80, autoPause: true };
    expect(await weeklySpendDecision([active], limits, observe("CAD", 600), now)).toEqual({ toPause: ["c1"], verified: true });
    expect(await weeklySpendDecision([active], limits, observe("CAD", 599), now)).toEqual({ toPause: [], verified: true });
  });

  it("keeps the INR cap unchanged", async () => {
    const { weeklySpendDecision } = await import("@/lib/campaign/spend");
    const limits = { weeklyCapRupees: 600, weeklyCapCurrency: "INR", alertPct: 80, autoPause: true };
    expect(await weeklySpendDecision([active], limits, observe("INR", 650), now)).toEqual({ toPause: ["c1"], verified: true });
    expect(await weeklySpendDecision([active], limits, observe("INR", 100), now)).toEqual({ toPause: [], verified: true });
  });

  it("fails closed when the account currency differs from the cap's", async () => {
    const { weeklySpendDecision } = await import("@/lib/campaign/spend");
    const limits = { weeklyCapRupees: 600, weeklyCapCurrency: "CAD", alertPct: 80, autoPause: true };
    expect(await weeklySpendDecision([active], limits, observe("INR", 10), now)).toEqual({ toPause: ["c1"], verified: false });
  });

  it("formats a cap in its own currency", async () => {
    const { formatCap } = await import("@/lib/campaign/spend");
    expect(formatCap(600, "CAD")).toBe("CA$600");
    expect(formatCap(600, "INR")).toBe("₹600");
    expect(formatCap(600, "XYZ")).toBe("XYZ 600");
  });
});
