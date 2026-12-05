import { Loader2, TriangleAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import { CampaignReviewSummary } from "@/components/campaign-review-summary";
import { WeeklyCapLine } from "@/components/weekly-cap-line";
import { formatMoney, formatMoneyExact } from "@/lib/format";
import { committedWords, freeRoomPaise, type AccountFunding } from "@/lib/campaign/funding-check";
import type { WeeklyCapNotice } from "@/lib/campaign/spend";
import { activateTrustLine } from "@/lib/trust-lines";
import type { DeliverySnapshot } from "@/components/campaigns/use-activation-review";
import type { ConnectionDTO } from "@/lib/meta/connect-contracts";
import type { Campaign } from "@/lib/types";
import type { RefObject } from "react";

/** #208: the review before an activation: the delivery, the cap and its funding, then the request. */
export function ActivationReviewPanel({
  panelRef, campaign, connection, delivery, funding, capped, ready, funded, digest, cap, capPaise, capDays,
  onCapDays, keptPaused, learningWarnings, spendLimitRequired, statusChanging, adsHref, onRefresh, onActivate, onCancel,
}: {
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
            <label htmlFor="cap-days" className="font-medium">Run for </label>
            <select id="cap-days" value={capDays} onChange={event => onCapDays(Number(event.target.value))} className="min-h-11 rounded-md border border-slate-300 bg-white px-2 text-sm">
              {[1, 2, 3, 4, 5, 6, 7].map(days => <option key={days} value={days}>{days} {days === 1 ? "day" : "days"}</option>)}
            </select>
            <p className="mt-1 font-medium">Total limit on Meta: {formatMoney((campaign.daily_budget ?? 0) * capDays)} over {capDays} {capDays === 1 ? "day" : "days"}. Meta stops delivery at that amount or the end date, whichever comes first.</p>
            {funding && <p className="mt-1 font-medium">
              {funding.spendCapPaise > 0
                ? `Funded on Meta: ${formatMoneyExact(freeRoomPaise(funding) / 100)} room for a ${formatMoneyExact(capPaise / 100)} cap${committedWords(funding.committed)}.${funded ? "" : " Add funds on Meta or choose fewer days."}`
                : spendLimitRequired
                  ? "Funded on Meta: set a spending limit on the Meta ad account first."
                  : "Funded on your Meta ad account: no spending limit set; Meta stops at the total limit above."}
            </p>}
            {/* #1292: the trust line beside the money decision. */}
            <p className="mt-1 font-medium">{activateTrustLine(campaign.daily_budget ?? 0, (campaign.daily_budget ?? 0) * capDays)}</p>
            <p className="mt-1">Your current ad sets and ads stay paused. Meta reviews the copied ads before they deliver.</p>
            {keptPaused.length > 0 && <p className="mt-1">{keptPaused.length === 1 ? "1 ad you paused from the card stays paused" : `${keptPaused.length} ads you paused from the card stay paused`}: AdBrain doesn&apos;t copy it back in.</p>}
          </div>
          : funding
            ? <p className="mt-2">This business is funded on Meta, so it runs only with a total limit. Pause the ad sets and ads listed under Targeting and Meta details in Meta, then refresh this review.</p>
            : ready
              ? <p className="mt-2">These ads are set to run. Meta still decides whether and when they deliver.</p>
              : <p className="mt-2">Some listed children are on and some are paused. Pause all of them in Meta for a capped run, or turn on all of them, then refresh this review.</p>}
        <WeeklyCapLine notice={cap} className="mt-2 text-amber-900" />
        {learningWarnings.length ? (
          <ul className="mt-2 space-y-1" aria-label="Before you activate">
            {learningWarnings.map((warning) => (
              <li key={warning} className="flex items-start gap-1.5">
                <TriangleAlert className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>{warning}</span>
              </li>
            ))}
          </ul>
        ) : null}
        <a href={adsHref} target="_blank" rel="noopener noreferrer" className="mt-2 inline-flex min-h-11 items-center font-medium underline">Open campaign in Meta</a>
        <Button variant="ghost" size="sm" onClick={() => onRefresh()}>Refresh review</Button>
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
        {capped ? "Approve total and activate" : "Request activation"}
      </Button>
      <Button variant="ghost" size="sm" onClick={() => onCancel()}>Cancel</Button>
      </div>
    </CampaignReviewSummary>
    </div>
  );
}
