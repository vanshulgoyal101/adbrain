import { campaignNarrative, campaignNextAction, spendHealth } from "@/lib/campaign/budget";
import { formatMoney } from "@/lib/format";
import type { Campaign, CampaignResult } from "@/lib/types";
import type { campaignsTranslator } from "@/i18n/words";

/** What a lead-form campaign's card says about spend: waiting, nothing spent, or the verdict and next step. */
export function InstantFormVerdict({ result: r, status, pausedElsewhere, resumeElsewhere, nextStepLabel, tc }: {
  result: CampaignResult;
  status: Campaign["status"];
  pausedElsewhere: boolean;
  resumeElsewhere: boolean;
  nextStepLabel: string;
  tc: ReturnType<typeof campaignsTranslator>;
}) {
  if (!(r.spend > 0)) {
    if (pausedElsewhere) return null;
    return (
      <p className="text-sm text-slate-600">
        {tc(status === "paused" ? (resumeElsewhere ? "card.paused" : "card.pausedResume")
          : status === "active" ? "card.waitingDelivery" : "card.nothingSpent")}
      </p>
    );
  }
  const figures = { spend: r.spend, leads: r.leads, cpl: r.cpl };
  const h = spendHealth(figures, formatMoney);
  const narrative = campaignNarrative(figures, formatMoney);
  const nextAction = campaignNextAction(figures);
  // #847: no tinted boxes inside a card; the label carries the verdict.
  return (
    <div className="text-sm text-slate-700">
      <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
        <span className="font-semibold">{h.label}.</span>
        <span>{h.detail}</span>
      </div>
      <p className="mt-1 text-sm text-slate-600">{narrative}</p>
      <p className="mt-1 text-sm font-medium text-slate-700">{nextStepLabel} {nextAction}</p>
    </div>
  );
}
