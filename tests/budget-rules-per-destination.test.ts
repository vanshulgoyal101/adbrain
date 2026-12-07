// #3266: table tests for the budget rules each destination's Review applies, and the unit the owner's message uses.
import { describe, expect, it } from "vitest";
import { checkPlan, reviewWarnings, REVIEW_WARNINGS, type ReviewDestination } from "@/lib/campaign/plan-check";
import { META_MIN_DAILY_BUDGET_RUPEES } from "@/lib/campaign/preflight";
import { prepareCampaignReview, type PreflightLoaders } from "@/lib/campaign/preflight-service";
import type { DraftRecord } from "@/lib/campaign/draft-store";
import { adAccountMoney } from "@/lib/meta-shared/ad-account-money";
import { effectiveDailyBudget } from "@/lib/campaign/spend";

const learning = (goal: string, rupees: number | string, cost?: number | null) => {
  const adSet = { daily_budget: typeof rupees === "number" ? String(Math.round(rupees * 100)) : rupees, optimization_goal: goal, targeting: "{}" };
  return checkPlan({ adSets: [adSet], creatives: [], costPerResultRupees: cost }).find((f) => f.rule === "Budget vs learning phase")!;
};

describe("plan check: budget vs learning phase, by what Meta optimises for (#3266)", () => {
  // The unit follows the optimisation event: chats and leads say "result", a website visit says "landing-page view".
  it.each([
    ["WhatsApp", "CONVERSATIONS", "result"],
    ["Instant form", "LEAD_GENERATION", "result"],
    ["Website visits", "LANDING_PAGE_VIEWS", "landing-page view"],
    ["Website leads or sales", "OFFSITE_CONVERSIONS", "result"],
  ])("%s: no cost known says the unit and the cost that would let it learn", (_label, goal, unit) => {
    const finding = learning(goal, 280);
    expect(finding.status).toBe("unknown");
    expect(finding.detail).toBe(`No cost per ${unit} yet. At ₹280 a day, learning needs a cost per ${unit} under ₹39.20.`);
  });

  it.each([
    ["CONVERSATIONS", 280, 30, "pass", "About 65 results a week at ₹280 a day and ₹30 each (Meta's learning phase needs about 50)."],
    ["LEAD_GENERATION", 280, 69, "warn", "About 28 results a week"],
    ["LANDING_PAGE_VIEWS", 280, 10, "pass", "About 196 landing-page views a week"],
    ["LANDING_PAGE_VIEWS", 280, 69, "warn", "About 28 landing-page views a week"],
    ["OFFSITE_CONVERSIONS", 280, 500, "warn", "About 3 results a week"],
    ["CONVERSATIONS", 280, 39.2, "pass", "About 50 results a week"],
    ["CONVERSATIONS", 280, 39.21, "warn", "About 49 results a week"],
    ["CONVERSATIONS", 96, 13, "pass", "About 51 results a week"],
    ["CONVERSATIONS", 10_000_000, 100, "pass", "About 700000 results a week at ₹1,00,00,000 a day"],
  ])("%s at ₹%s a day and ₹%s a result is %s", (goal, budget, cost, state, text) => {
    const finding = learning(goal, budget, cost);
    expect(finding.status).toBe(state);
    expect(finding.detail).toContain(text);
  });

  it.each([[0], [-20], [Number.NaN], [null], [undefined]])("a cost per result of %s is treated as unknown, never a division by it", (cost) => {
    const finding = learning("CONVERSATIONS", 280, cost as number | null | undefined);
    expect(finding.status).toBe("unknown");
    expect(finding.detail).not.toMatch(/NaN|Infinity/);
  });

  it.each([["", "₹0 a day"], ["abc", "₹0 a day"], ["-500", "₹0 a day"]])("a missing or odd ad set budget %j never prints NaN or Infinity", (raw, shown) => {
    const finding = learning("CONVERSATIONS", raw, 30);
    expect(finding.detail).toContain(shown);
    expect(finding.detail).not.toMatch(/NaN|Infinity/);
  });
});

describe("Review warnings: the budget warning's unit per destination (#3266)", () => {
  const warn = (destination: ReviewDestination, perDay: number, cost: number | null | undefined, websiteGoal?: "leads" | "sales") =>
    reviewWarnings({ destination, storyReady: true, perAdSetDailyBudgetRupees: perDay, costPerResultRupees: cost, websiteGoal });

  it.each([
    ["whatsapp", 280, 69, undefined, [REVIEW_WARNINGS.budget]],
    ["instant_form", 280, 69, undefined, [REVIEW_WARNINGS.budget]],
    ["website", 280, 69, undefined, [REVIEW_WARNINGS.websiteBudget]],
    ["website", 280, 69, "leads", [REVIEW_WARNINGS.budget]],
    ["website", 280, 69, "sales", [REVIEW_WARNINGS.budget]],
    ["website", 280, 30, undefined, []],
    ["whatsapp", 280, 30, undefined, []],
    ["whatsapp", 280, null, undefined, []],
    ["instant_form", 280, 0, undefined, []],
    ["website", 280, undefined, undefined, []],
    ["whatsapp", 0, 30, undefined, [REVIEW_WARNINGS.budget]],
  ] as const)("%s at ₹%s a day, cost %s, goal %s", (destination, perDay, cost, goal, expected) => {
    expect(warn(destination, perDay, cost, goal)).toEqual(expected);
  });

  it("a budget exactly on the learning threshold passes, in the plan check and the Review warning", () => {
    expect(warn("whatsapp", 280, 39.2)).toEqual([]);
    expect(warn("whatsapp", 280, 39.21)).toEqual([REVIEW_WARNINGS.budget]);
  });

  it("a website visit warning names landing-page views, never chats", () => {
    expect(REVIEW_WARNINGS.websiteBudget).toContain("landing-page views");
    expect(REVIEW_WARNINGS.websiteBudget).not.toMatch(/chat/i);
  });
});

describe("daily minimum and total budget in the Review plan (#3266)", () => {
  const actor = { businessId: "b123b123-b123-4123-8123-b123b123b123", userId: "u123u123-u123-4123-8123-u123u123u123" };
  const creativeId = "c123c123-c123-4123-8123-c123c123c123";
  const draft = (dailyBudgetRupees: number, abTest = false): DraftRecord => ({
    id: "d123d123-d123-4123-8123-d123d123d123", businessId: actor.businessId, ownerId: actor.userId, version: 2,
    input: {
      businessId: actor.businessId, name: "Local leads", goal: "Generate leads", mode: "manual", creativeIds: [creativeId],
      dailyBudgetRupees, leadFormId: "form-1", abTest,
      targeting: { age: { mode: "manual", min: 18, max: 65 }, audience: { interestNames: ["Solar energy"], rationale: "Test solar interest." } },
    },
    expiresAt: "2026-09-14T10:00:00.000Z", createdAt: "2026-09-07T10:00:00.000Z", updatedAt: "2026-09-07T10:00:00.000Z",
  });
  const loaders = (record: DraftRecord, currency = "INR"): PreflightLoaders => ({
    findDraft: async () => record,
    isMediaPilot: () => false,
    findCreatives: async () => [{ id: creativeId, businessId: actor.businessId, approved: true, imageUrl: "https://example.com/ad.png", headline: "Local help" }],
    findForm: async () => ({ id: "form-1", businessId: actor.businessId, active: true }),
    getConnection: async () => ({
      generation: 4,
      selected: { metaBusinessId: null, adAccountId: "act_1", accountName: "Account", pageId: "page_1", pageName: "Page", currency, timezoneName: "Asia/Kolkata" },
      canCreatePaused: true,
    }),
    resolveGeo: async () => ({ resolvedAreaLabel: "Jaipur", unresolvedNames: [], explicitlyNationwide: false, audienceInterests: [{ id: "12345", name: "Solar energy" }] }),
    hash: () => "a".repeat(64),
  });
  const review = async (budget: number, abTest = false, currency = "INR") => {
    const record = draft(budget, abTest);
    const result = await prepareCampaignReview(loaders(record, currency), { actor, draftId: record.id, requestedDraftVersion: record.version, now: "2026-09-08T10:00:00.000Z" });
    if (result.kind !== "review") throw new Error("expected a review");
    return result.review;
  };
  const budgetBlockers = (r: Awaited<ReturnType<typeof review>>) => r.blockers.filter((b) => b.reason === "REVIEW_BUDGET");

  it("the floor is Meta's INR minimum, rounded up to a whole rupee", () => {
    expect(META_MIN_DAILY_BUDGET_RUPEES).toBe(96);
  });

  it.each([[0], [-1], [-500]])("₹%s a day is blocked as a budget of zero, in plain words", async (budget) => {
    const blockers = budgetBlockers(await review(budget));
    expect(blockers).toHaveLength(1);
    expect(blockers[0].message).toBe("Set a daily budget above ₹0.");
  });

  it.each([[1], [50], [95], [95.99]])("₹%s a day is under Meta's minimum and says the minimum", async (budget) => {
    const blockers = budgetBlockers(await review(budget));
    expect(blockers).toHaveLength(1);
    expect(blockers[0].message).toBe(`Meta needs at least ₹${META_MIN_DAILY_BUDGET_RUPEES} a day. Set a daily budget of ₹${META_MIN_DAILY_BUDGET_RUPEES} or more.`);
  });

  it.each([[96], [96.5], [300], [1_000_000]])("₹%s a day passes the minimum and is not blocked", async (budget) => {
    expect(budgetBlockers(await review(budget))).toEqual([]);
  });

  // #3448: the floor and the money words follow the account's own currency.
  it("a CAD account's floor is its own, shown in CAD, and the plan carries CAD", async () => {
    const floor = adAccountMoney("CAD")!.minDailyBudget;
    const low = budgetBlockers(await review(floor - 1, false, "CAD"));
    expect(low).toHaveLength(1);
    expect(low[0].message).toBe(`Meta needs at least CA$${floor} a day. Set a daily budget of CA$${floor} or more.`);
    const ok = await review(floor, false, "CAD");
    expect(budgetBlockers(ok)).toEqual([]);
    expect(ok.currency).toBe("CAD");
  });

  it("an unsupported currency still blocks Review with the currency blocker", async () => {
    const result = await review(500, false, "EUR");
    expect(result.blockers.map((b) => b.reason)).toContain("REVIEW_CURRENCY");
    expect(result.canCreatePaused).toBe(false);
  });

  it("a plan under the minimum never gets a plan hash to launch with", async () => {
    expect((await review(50)).planHash).toBeNull();
    expect((await review(300)).planHash).not.toBeNull();
  });

  it("every ad set gets the full daily budget, so the A/B total is per ad set times ad sets, with no GST added", async () => {
    const single = await review(300);
    const split = await review(300, true);
    expect([single.perAdSetDailyBudgetRupees, single.totalDailyBudgetRupees, single.adSetCount]).toEqual([300, 300, 1]);
    expect([split.perAdSetDailyBudgetRupees, split.totalDailyBudgetRupees, split.adSetCount]).toEqual([300, 600, 2]);
  });

  it.each([[300, 1, 300], [300, 2, 600], [300, 0, 300], [300, 2.9, 600], [Number.NaN, 2, 0], [0, 3, 0]])("effectiveDailyBudget(₹%s × %s ad sets) = ₹%s", (perAdSet, count, total) => {
    expect(effectiveDailyBudget(perAdSet, count)).toBe(total);
  });
});
