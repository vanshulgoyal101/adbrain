"use client";

import { useState } from "react";
import { readCampaignHealth } from "@/lib/campaign/health";
import { zeroResultsWhy, type AdReviewState } from "@/lib/campaign/zero-results-why";
import { verdictTranslator, type Words } from "@/i18n/words";
import { formatPerDay } from "@/lib/format";
import type { Campaign } from "@/lib/types";

/** #3295: why a running campaign has no enquiries yet, in one sentence with one action. Nothing when it has results or no reason is known. */
export function ZeroResultsWhy({ campaign, results, reviews, costPerResult, words }: {
  campaign: Pick<Campaign, "status" | "created_at" | "raw" | "daily_budget">;
  results: number; reviews: readonly { state: AdReviewState }[];
  /** A known cost per result (the owner's last campaign or the category's): a campaign with no results has none of its own. */
  costPerResult: number | null; words?: Words<"verdict">;
}) {
  const [now] = useState(() => Date.now());
  const why = zeroResultsWhy({
    status: campaign.status, results, reviews: reviews.map((review) => review.state), now,
    since: readCampaignHealth(campaign.raw)?.activeSince ?? campaign.created_at,
    dailyBudgetRupees: campaign.daily_budget, costPerResultRupees: costPerResult,
  });
  if (!why) return null;
  const t = verdictTranslator(words);
  const language = words?.locale === "hi" ? "hi" : "en";
  return (
    <p className="text-sm text-slate-700" data-testid="zero-results-why">
      {t(`why.${why.reason}`, why.budget ? { budget: formatPerDay(why.budget.dailyRupees, language).replace(/ (a day|प्रति दिन)$/, ""), needed: formatPerDay(why.budget.neededRupees, language).replace(/ (a day|प्रति दिन)$/, "") } : {})}{" "}
      <span className="font-medium">{t(`why.action.${why.action}`)}</span>
    </p>
  );
}
