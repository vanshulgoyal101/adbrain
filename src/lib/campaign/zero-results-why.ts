import { LEARNING_EVENTS_PER_WEEK, weeklyResults } from "@/lib/campaign/plan-check";

/** Meta's per-ad review states as the card holds them. */
export type AdReviewState = "rejected" | "issues" | "in_review" | "unknown" | "approved";

/** A campaign this young is still learning, so a quiet inbox says little yet. */
export const YOUNG_CAMPAIGN_DAYS = 3;
const DAY_MS = 86_400_000;

export type ZeroResultsWhy = {
  reason: "paused" | "in_review" | "young" | "budget" | "rejected";
  action: "wait" | "raise_budget" | "fix_ad" | "turn_on";
  /** Only for `budget`: what the owner spends a day, and about what learning needs. */
  budget?: { dailyRupees: number; neededRupees: number };
};

/**
 * #3295: the most likely reason a running campaign has no results yet, from what the card already holds (no Meta call).
 * Order: still in Meta's review; under 3 days old; budget under what learning needs (plan-check's rule, which needs a
 * known cost per result: the owner's last campaign or the category's); an ad Meta rejected. A paused campaign says so
 * first, since nothing else can be the reason. Null once there is a result, or when nothing above explains it.
 */
export function zeroResultsWhy(input: {
  status: string;
  results: number;
  reviews: readonly AdReviewState[];
  /** When the campaign last started running (ISO), else when it was made; null when unknown. */
  since: string | null;
  now: number;
  dailyBudgetRupees: number | null;
  costPerResultRupees: number | null;
}): ZeroResultsWhy | null {
  if (input.results > 0 || (input.status !== "active" && input.status !== "paused")) return null;
  if (input.status === "paused") return { reason: "paused", action: "turn_on" };
  if (input.reviews.includes("in_review")) return { reason: "in_review", action: "wait" };
  const since = input.since ? Date.parse(input.since) : Number.NaN;
  if (Number.isFinite(since) && input.now - since < YOUNG_CAMPAIGN_DAYS * DAY_MS) return { reason: "young", action: "wait" };
  const { dailyBudgetRupees: daily, costPerResultRupees: cost } = input;
  if (daily && daily > 0 && cost && cost > 0 && weeklyResults(daily, cost) < LEARNING_EVENTS_PER_WEEK) {
    return { reason: "budget", action: "raise_budget", budget: { dailyRupees: daily, neededRupees: Math.ceil((LEARNING_EVENTS_PER_WEEK * cost) / 7) } };
  }
  if (input.reviews.some((state) => state === "rejected" || state === "issues")) return { reason: "rejected", action: "fix_ad" };
  return null;
}
