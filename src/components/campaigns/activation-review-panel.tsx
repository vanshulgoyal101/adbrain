import { Loader2, TriangleAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import { CampaignReviewSummary } from "@/components/campaign-review-summary";
import { LaunchPlanLines } from "@/components/campaigns/launch-plan-lines";
import { WeeklyCapLine } from "@/components/weekly-cap-line";
import { formatMoney, formatMoneyExact } from "@/lib/format";
import { committedWords, freeRoomPaise, type AccountFunding } from "@/lib/campaign/funding-check";
import type { WeeklyCapNotice } from "@/lib/campaign/spend";
import type { AppLocale } from "@/i18n/locale";
import { useWords } from "@/i18n/client-words";
import type { campaignsTranslator } from "@/i18n/words";
import type { DeliverySnapshot } from "@/components/campaigns/use-activation-review";
import type { ConnectionDTO } from "@/lib/meta/connect-contracts";
import type { Campaign } from "@/lib/types";
import type { RefObject } from "react";

/** #208: the review before an activation: the delivery, the cap and its funding, then the request. */
export function ActivationReviewPanel({
  tc, locale, panelRef, campaign, connection, delivery, funding, capped, ready, funded, digest, cap, capPaise, capDays,
  onCapDays, keptPaused, learningWarnings, spendLimitRequired, statusChanging, adsHref, onRefresh, onActivate, onCancel,
}: {
  tc: ReturnType<typeof campaignsTranslator>;
  locale: AppLocale;
  panelRef: RefObject<HTMLDivElement | null>;
  campaign: Campaign;
  connection: ConnectionDTO | null;
  delivery: DeliverySnapshot | null;
  funding: AccountFunding | null;
  capped: boolean;
  ready: boolean;
  funded: boolean;
  digest: string | null;
  cap: WeeklyCapNotice | null;
  capPaise: number;
  capDays: number;
  onCapDays: (days: number) => void;
  keptPaused: string[];
  learningWarnings: string[];
  spendLimitRequired: boolean;
  statusChanging: boolean;
  adsHref: string;
  onRefresh: () => void;
  onActivate: () => void;
  onCancel: () => void;
}) {
  const errorWords = useWords(locale, "errors");
  return (
    <div ref={panelRef} className="scroll-mt-4">
    <CampaignReviewSummary
      name={campaign.name}
      dailyBudget={campaign.daily_budget}
      capped={capped}
      selected={connection?.selected ?? null}
      delivery={delivery}
    >
      {delivery && <div className="mt-3 text-sm font-normal text-amber-900">
        {capped
          ? <div className="mt-2">
            <label htmlFor="cap-days" className="font-medium">{tc("activation.runFor")} </label>
            <select id="cap-days" value={capDays} onChange={event => onCapDays(Number(event.target.value))} className="min-h-11 rounded-md border border-slate-300 bg-white px-2 text-sm">
              {[1, 2, 3, 4, 5, 6, 7].map(days => <option key={days} value={days}>{tc("activation.days", { count: days })}</option>)}
            </select>
            <p className="mt-1 font-medium">{tc("activation.totalLimit", { total: formatMoney((campaign.daily_budget ?? 0) * capDays), count: capDays })}</p>
            {funding && <p className="mt-1 font-medium">
              {funding.spendCapPaise > 0
                ? tc(funded ? "activation.fundedRoom" : "activation.fundedRoomShort", {
                  room: formatMoneyExact(freeRoomPaise(funding) / 100), cap: formatMoneyExact(capPaise / 100),
                  committed: committedWords(funding.committed, undefined, errorWords),
                })
                : spendLimitRequired
                  ? tc("activation.setSpendLimit")
                  : tc("activation.noSpendLimit")}
            </p>}
            {/* #1292: the trust line beside the money decision. */}
            <p className="mt-1 font-medium">{tc("activation.trustLine", { daily: formatMoney(campaign.daily_budget ?? 0), cap: formatMoney((campaign.daily_budget ?? 0) * capDays) })}</p>
            <p className="mt-1">{tc("activation.staysPaused")}</p>
            {keptPaused.length > 0 && <p className="mt-1">{tc("activation.keptPaused", { count: keptPaused.length })}</p>}
          </div>
          : funding
            ? <p className="mt-2">{tc("activation.fundedNeedsLimit")}</p>
            : ready
              ? <p className="mt-2">{tc("activation.readyToRun")}</p>
              : <p className="mt-2">{tc("activation.mixedState")}</p>}
        <LaunchPlanLines tc={tc} locale={locale} delivery={delivery} dailyBudget={campaign.daily_budget ?? 0} days={capped ? capDays : null} />
        <WeeklyCapLine notice={cap} className="mt-2 text-amber-900" />
        {learningWarnings.length ? (
          <ul className="mt-2 space-y-1" aria-label={tc("activation.beforeYouActivate")}>
            {learningWarnings.map((warning) => (
              <li key={warning} className="flex items-start gap-1.5">
                <TriangleAlert className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>{warning}</span>
              </li>
            ))}
          </ul>
        ) : null}
        <a href={adsHref} target="_blank" rel="noopener noreferrer" className="mt-2 inline-flex min-h-11 items-center font-medium underline">{tc("activation.openInMeta")}</a>
        <Button variant="ghost" size="sm" onClick={() => onRefresh()}>{tc("activation.refresh")}</Button>
      </div>}
      <div className="mt-4 flex flex-wrap items-center gap-2">
      <Button
        size="sm"
        disabled={!digest || !ready || !funded || !!cap?.exceeds
          || statusChanging}
        onClick={() => onActivate()}
        data-product-event="campaign.activate"
      >
        {statusChanging ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
        {capped ? tc("activation.approveTotal") : tc("activation.requestActivation")}
      </Button>
      <Button variant="ghost" size="sm" onClick={() => onCancel()}>{tc("activation.cancel")}</Button>
      </div>
    </CampaignReviewSummary>
    </div>
  );
}
