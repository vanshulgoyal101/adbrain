import { spendBand } from "@/lib/campaign/budget";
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
  // #3527: the verdict's words come from the owner's language, like the rest of the card.
  const { band, spend, leads, cpl } = spendBand({ spend: r.spend, leads: r.leads, cpl: r.cpl });
  const values = { spend: formatMoney(spend), leads, cpl: formatMoney(cpl) };
  const say = (part: "label" | "detail" | "narrative" | "next") => tc(`card.verdict.${band as Exclude<typeof band, "idle">}.${part}`, values);
  // #847: no tinted boxes inside a card; the label carries the verdict.
  return (
    <div className="text-sm text-slate-700">
      <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
        <span className="font-semibold">{say("label")}.</span>
        <span>{say("detail")}</span>
      </div>
      <p className="mt-1 text-sm text-slate-600">{say("narrative")}</p>
      <p className="mt-1 text-sm font-medium text-slate-700">{nextStepLabel} {say("next")}</p>
    </div>
  );
}
