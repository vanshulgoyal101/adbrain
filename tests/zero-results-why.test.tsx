// @vitest-environment jsdom
import { render, screen, cleanup } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import en from "../messages/en.json";
import hi from "../messages/hi.json";
import { ZeroResultsWhy } from "@/components/zero-results-why";
import { zeroResultsWhy } from "@/lib/campaign/zero-results-why";

afterEach(cleanup);

const NOW = Date.parse("2026-12-10T12:00:00Z");
const base = { status: "active", results: 0, reviews: [] as never[], since: "2026-12-01T00:00:00Z", now: NOW, dailyBudgetRupees: 500, costPerResultRupees: 40 };
const words = { en: { locale: "en" as const, messages: en.verdict }, hi: { locale: "hi" as const, messages: hi.verdict } };

const campaign = (over: Record<string, unknown> = {}) => ({ status: "active", created_at: "2026-12-01T00:00:00Z", raw: null, daily_budget: 500, ...over }) as never;
const text = () => screen.getByTestId("zero-results-why").textContent ?? "";

describe("zeroResultsWhy (#3295)", () => {
  it("picks the first reason in order: review, young, budget, rejected", () => {
    expect(zeroResultsWhy({ ...base, reviews: ["in_review", "rejected"], since: "2026-12-10T00:00:00Z", dailyBudgetRupees: 50 })?.reason).toBe("in_review");
    expect(zeroResultsWhy({ ...base, since: "2026-12-09T00:00:00Z", dailyBudgetRupees: 50, reviews: ["rejected"] })?.reason).toBe("young");
    expect(zeroResultsWhy({ ...base, dailyBudgetRupees: 50, reviews: ["rejected"] })).toMatchObject({ reason: "budget", action: "raise_budget", budget: { dailyRupees: 50, neededRupees: 286 } });
    expect(zeroResultsWhy({ ...base, reviews: ["approved", "rejected"] })).toMatchObject({ reason: "rejected", action: "fix_ad" });
  });

  it("says nothing with results, no cost to size the budget, or no known reason", () => {
    expect(zeroResultsWhy({ ...base, results: 2, reviews: ["in_review"] })).toBeNull();
    expect(zeroResultsWhy({ ...base, dailyBudgetRupees: 50, costPerResultRupees: null })).toBeNull();
    expect(zeroResultsWhy({ ...base, status: "draft" })).toBeNull();
    expect(zeroResultsWhy(base)).toBeNull();
  });

  it("a paused campaign says to turn it on", () => {
    expect(zeroResultsWhy({ ...base, status: "paused" })).toMatchObject({ reason: "paused", action: "turn_on" });
  });
});

describe.each(["en", "hi"] as const)("ZeroResultsWhy in %s", (lang) => {
  const w = words[lang];
  const messages = w.messages.why;
  const props = { results: 0, reviews: [] as { state: never }[], costPerResult: 40 as number | null, words: w };

  it.each([
    ["in_review", "wait", { reviews: [{ state: "in_review" as never }] }, {}],
    ["young", "wait", {}, { created_at: new Date(Date.now() - 86_400_000).toISOString() }],
    ["budget", "raise_budget", {}, { daily_budget: 50 }],
    ["rejected", "fix_ad", { reviews: [{ state: "rejected" as never }] }, {}],
  ] as const)("%s: one sentence and one action", (reason, action, extra, camp) => {
    render(<ZeroResultsWhy campaign={campaign(camp)} {...props} {...extra} />);
    const sentence = messages[reason].replace("{budget}", "").split("{needed}")[0].trim();
    expect(text()).toContain(sentence.slice(0, 12));
    expect(text()).toContain(messages.action[action]);
    expect(text()).not.toMatch(/[{}]/);
  });

  it("states the budget and what learning needs", () => {
    render(<ZeroResultsWhy campaign={campaign({ daily_budget: 50 })} {...props} />);
    expect(text()).toContain("₹50");
    expect(text()).toContain("₹286");
  });

  it("renders nothing when there are results", () => {
    render(<ZeroResultsWhy campaign={campaign()} {...props} results={3} reviews={[{ state: "in_review" as never }]} />);
    expect(screen.queryByTestId("zero-results-why")).toBeNull();
  });
});
