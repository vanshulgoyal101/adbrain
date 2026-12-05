"use client";

import type { Dispatch, SetStateAction } from "react";
import type { Business, Campaign, CampaignResult } from "@/lib/types";
import { type TargetingValue } from "@/components/targeting-controls";
import { useStaleResultsRefresh } from "@/components/campaigns/use-stale-results-refresh";
import { effectiveDailyBudget, weeklyCapNotice, type CampaignSpend } from "@/lib/campaign/spend";
import { campaignAdSetCount } from "@/lib/campaign/ad-count";

export type ComposerDerivedContext = {
  abTest: boolean;
  targeting: TargetingValue;
  budget: number;
  weeklyCap: { capRupees: number | null; active: CampaignSpend[]; } | null;
  campaigns: Campaign[];
  activationReview: Campaign | null;
  results: { [x: string]: CampaignResult; };
  setResults: (update: SetStateAction<Record<string, CampaignResult>>) => void;
  setEndedHere: (value: SetStateAction<ReadonlySet<string>>) => void;
  setCampaigns: Dispatch<SetStateAction<Campaign[]>>;
  availableForms: { id: string; name: string; status: string; }[];
  leadFormId: string;
  includedNames: string;
  excludedNames: string;
  business: Business;
};

export function useComposerDerived(c: ComposerDerivedContext) {
  const { abTest, targeting, budget, weeklyCap, campaigns, activationReview, results, setResults, setEndedHere, setCampaigns, availableForms, leadFormId, includedNames, excludedNames, business } = c;
  const composerAdSetCount = abTest && targeting.ageMode === "manual"
    ? campaignAdSetCount(true, targeting.ageMin, targeting.ageMax) : abTest ? 2 : 1;
  const totalDailyBudget = effectiveDailyBudget(budget, composerAdSetCount);
  // #1342: live campaigns other than `exceptId`, the server's list updated by what this page has since turned on or off.
  function otherLiveBudgets(exceptId?: string): CampaignSpend[] {
    const byId = new Map((weeklyCap?.active ?? []).map((item) => [item.id, item]));
    for (const c of campaigns) byId.set(c.id, { id: c.id, status: c.status, dailyBudget: c.daily_budget, spend: 0 });
    return [...byId.values()].filter((item) => item.status === "active" && item.id !== exceptId);
  }
  const composerCap = weeklyCap ? weeklyCapNotice(otherLiveBudgets(), totalDailyBudget, weeklyCap.capRupees) : null;
  const activationCap = weeklyCap && activationReview
    ? weeklyCapNotice(otherLiveBudgets(activationReview.id), activationReview.daily_budget ?? 0, weeklyCap.capRupees)
    : null;
  const { setSummaries, summaries, mounted, updatingIds } = useStaleResultsRefresh({ campaigns, results, setResults, setEndedHere, setCampaigns });

  const selectedLeadForm = availableForms.find((form) => form.id === leadFormId);
  const plannedAreas = includedNames.split("\n").map((value) => value.trim()).filter(Boolean);
  const plannedExclusions = excludedNames.split("\n").map((value) => value.trim()).filter(Boolean);
  const audiencePreview =
    plannedAreas.length
      ? `${[...(targeting.locationMode === "manual" ? targeting.included.map((place) => place.name) : []), ...plannedAreas].join(", ")}${plannedExclusions.length ? `; excluding ${plannedExclusions.join(", ")}` : ""}`
      : targeting.locationMode === "manual"
      ? targeting.included.length
        ? targeting.included.map((place) => place.name).join(", ")
        : "Choose an area"
      : business.locations.length
        ? `AdBrain decides from ${business.locations.join(", ")}`
        : "AdBrain decides from your business details";
  return { plannedAreas, plannedExclusions, composerCap, setSummaries, activationCap, audiencePreview, composerAdSetCount, selectedLeadForm, totalDailyBudget, summaries, mounted, updatingIds };
}
