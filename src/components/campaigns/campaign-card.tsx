import type { Dispatch, ReactNode, SetStateAction } from "react";
import { Loader2, RefreshCw } from "lucide-react";
import { AdResults } from "@/components/ad-results";
import { RunAgainButton, offersRunAgain } from "@/components/run-again-button";
import { CampaignDays } from "@/components/campaign-days";
import { AdReviewBadge } from "@/components/ad-review-badge";
import { CampaignCardMenu } from "@/components/campaign-card-menu";
import { ZeroResultsWhy } from "@/components/zero-results-why";
import { CardResults, ResultsAge } from "@/components/campaign-card-results";
import { CampaignMarkedFigures } from "@/components/campaign-marked-figures";
import { CampaignRunControl } from "@/components/campaign-run-control";
import { InstantFormVerdict } from "@/components/campaign-instant-form-verdict";
import { CampaignEnquiryFeedback } from "@/components/enquiry-erasure";
import { RejectedAds, rejectedMetaMessage } from "@/components/rejected-ads";
import { Badge } from "@/components/ui/card";
import type { ConfirmOptions } from "@/components/ui/confirm-dialog";
import { Button } from "@/components/ui/button";
import { campaignStatus, Status } from "@/components/ui/status";
import { WhatsAppEnquiries } from "@/components/whatsapp-enquiries";
import { campaignsTranslator, type Words } from "@/i18n/words";
import { cardResultCount } from "@/lib/campaign/card-figures";
import { budgetFormStart } from "@/lib/campaign/budget-edit-form";
import { lastCampaignComparison } from "@/lib/campaign/card-verdict";
import { campaignAttention } from "@/lib/campaign/health";
import { listGroup } from "@/lib/campaign/list-order";
import { GONE_LINES, OUTSIDE_LINES, budgetChangedInMeta, endTimeChangedInMeta, goneInMeta, madeOutsideAdBrain, pausedInMeta } from "@/lib/campaign/gone-in-meta";
import { resultsWaitLine, throttleActive } from "@/lib/campaign/meta-wait";
import { campaignDestination } from "@/lib/campaign/outcomes";
import { reviewableCampaign } from "@/lib/campaign/activation";
import { OWNER_WORDS } from "@/lib/copy/owner-words";
import { formatDay, formatMoney } from "@/lib/format";
import type { Business, Campaign, CampaignResult } from "@/lib/types";
import { cn } from "@/lib/utils";

type AdReviews = Parameters<typeof rejectedMetaMessage>[0];

/** #3304: one short word in the owner's language; a Meta-side pause or deletion keeps its own words. */
function statusWord(c: Campaign, reviews: AdReviews | undefined, tc: ReturnType<typeof campaignsTranslator>): string {
  if (goneInMeta(c) || pausedInMeta(c)) return campaignStatus(c).label;
  const group = listGroup(c, { reviews });
  return tc(`card.status.${group === "paused" && c.status === "draft" ? "draft" : group}`);
}

/** Read at render time only after mount (the line is gated on `mounted`), so server and client markup agree. */
const msSince = (iso: string) => Date.now() - new Date(iso).getTime();

type CardError = { id: string; message: string; adsManager?: boolean; retry?: () => void } | null;
type CardNotice = { id: string; message: string } | null;

/** One campaign in the list: its status, run control, menu and result cards. State and API calls stay with the list. */
export function CampaignCard({
  c, folded, tc, business, results, setResults, campaigns, reviews, summaries, verdictWords, adResults, metaWaitUntil, mounted,
  adsLink, statusChangingId, refreshingId, updatingIds, deletingId, rerunBusy, rerunError, waitingReplies, weakAdCards,
  cardError, cardNotice, askConfirm, setCampaignStatus, refresh, deleteCampaign, runAgain, weakAdShown,
  onEditAudience, onEditBudget, onEditAd, setCardError, setCardNotice,
}: {
  c: Campaign;
  /** In the Deleted-in-Meta fold, which says no results yet only for live cards. */
  folded: boolean;
  tc: ReturnType<typeof campaignsTranslator>;
  business: Business;
  results: Record<string, CampaignResult>;
  setResults: Dispatch<SetStateAction<Record<string, CampaignResult>>>;
  campaigns: Campaign[];
  reviews: Record<string, AdReviews>;
  summaries: Record<string, string>;
  verdictWords?: Words<"verdict">;
  adResults: boolean;
  metaWaitUntil: string | null;
  mounted: boolean;
  adsLink: (campaign: Campaign) => string;
  statusChangingId: string | null;
  refreshingId: string | null;
  updatingIds: string[];
  deletingId: string | null;
  rerunBusy: string | null;
  rerunError: { id: string; message: string } | null;
  waitingReplies: Record<string, number>;
  weakAdCards: string[];
  cardError: CardError;
  cardNotice: CardNotice;
  askConfirm: (options: ConfirmOptions) => Promise<boolean>;
  setCampaignStatus: (campaign: Campaign, status: "active" | "paused") => unknown;
  refresh: (id: string) => unknown;
  deleteCampaign: (campaign: Campaign) => unknown;
  runAgain: (campaign: Campaign) => unknown;
  weakAdShown: (campaignId: string, shown: boolean) => void;
  onEditAudience: (campaign: Campaign) => void;
  onEditBudget: (campaign: Campaign) => void;
  onEditAd: (campaign: Campaign, hint?: string) => void;
  setCardError: (error: CardError) => void;
  setCardNotice: (notice: CardNotice) => void;
}): ReactNode {
    const r = results[c.id];
  const outcome = campaignDestination(c, r);
  const attention = campaignAttention(c);
  // #662: only a campaign AdBrain launched can be reviewed and resumed here.
  // #1903: paused in Meta Ads Manager is resumed there too.
  const resumeElsewhere = (c.status === "paused" && !!c.meta_campaign_id && !reviewableCampaign(c)) || pausedInMeta(c);
  const budgetChange = budgetChangedInMeta(c);
  const budgetEditable = !!c.meta_campaign_id && (c.status === "paused" || (c.status === "active" && budgetFormStart(c)?.capped)) && !!reviewableCampaign(c) && !!budgetFormStart(c);
  return (
    <article aria-labelledby={`campaign-${c.id}-name`} className="flex flex-col gap-3 border-b border-slate-200 py-5">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <div className="flex min-w-0 flex-wrap items-center gap-2">
        <h3 id={`campaign-${c.id}-name`} className="min-w-0 wrap-break-word font-semibold text-slate-900">
          {c.name ?? `${business.name} — ${c.objective}`}
        </h3>
        <Status tone={campaignStatus(c).tone} className="text-sm text-slate-600">
          {statusWord(c, reviews[c.id], tc)}
        </Status>
        {reviews[c.id]?.length ? <AdReviewBadge reviews={reviews[c.id]} words={verdictWords} /> : null}
        {attention ? <Badge className="bg-red-50 text-red-800">{tc("card.attention")}</Badge> : null}
        {madeOutsideAdBrain(c) ? <Badge className="bg-slate-100 text-slate-700">{OWNER_WORDS.madeOutside}</Badge> : null}
      </div>
      <div className="flex w-full min-w-0 flex-wrap items-center gap-2 sm:w-auto sm:gap-3">
        <span className="basis-full text-sm text-slate-500 sm:basis-auto">
          {c.daily_budget != null ? tc("card.perDay", { money: formatMoney(c.daily_budget) }) : c.objective}
        </span>
        {/* #1588: the card says it has no numbers yet, under its budget, not a line after the list. */}
        {!r && c.meta_campaign_id && !folded && <span className="basis-full text-sm text-slate-500">{tc("card.noResults")}</span>}
        <CampaignRunControl
          status={c.status} onMetaCampaign={!!c.meta_campaign_id}
          resumeElsewhere={resumeElsewhere} pausedInMeta={pausedInMeta(c)} adsHref={adsLink(c)}
          busy={statusChangingId === c.id}
          labels={{ resumeOnlyOwn: tc("card.resumeOnlyOwn"), resumeInAdsManager: tc("card.resumeInAdsManager"), pause: tc("card.pause"), resume: tc("card.resume") }}
          onToggle={() => setCampaignStatus(c, c.status === "active" ? "paused" : "active")}
        />
        {/* #1600 (Designer #1633): nothing to fetch for a campaign deleted in Meta; ⋯ stays. */}
        {goneInMeta(c) !== "Deleted in Meta" && <Button
          variant="outline"
          onClick={() => refresh(c.id)}
          aria-label={tc("card.refresh")}
          disabled={refreshingId === c.id || updatingIds.includes(c.id)}
        >
          {refreshingId === c.id || updatingIds.includes(c.id) ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <RefreshCw className="h-4 w-4" />
          )}
          {/* #417: the visible text is the label, or its short form on a phone. */}
          <span className="sm:hidden">{tc("card.refreshShort")}</span><span className="hidden sm:inline">{tc("card.refresh")}</span>
        </Button>}
        <CampaignCardMenu
          c={c} r={r} adsHref={adsLink(c)} deleting={deletingId === c.id} budgetEditable={!!budgetEditable} tc={tc} askConfirm={askConfirm}
          onEditAudience={() => onEditAudience(c)} onEditBudget={() => onEditBudget(c)}
          onEditAd={() => onEditAd(c)} onDelete={() => void deleteCampaign(c)} onError={setCardError} onNotice={setCardNotice}
        />
      </div>
    </div>
    {attention ? <p className="text-sm font-medium text-red-800">{attention}</p> : null}
    {/* #1600 (CPO #1601): said only once Meta reports it deleted; results up to then stay below. */}
    {goneInMeta(c) === "Deleted in Meta" ? <p className="text-sm text-slate-700">{GONE_LINES.deleted}</p> : null}
    {/* #1903 (CPO #1601, Designer #1633): changes made in Meta Ads Manager; amber only when the budget went up. */}
    {pausedInMeta(c) ? <p className="text-sm text-slate-700">{OUTSIDE_LINES.paused}</p> : null}
    {budgetChange ? (
      <div className={cn("flex flex-wrap items-center gap-x-4 gap-y-2 border-l-2 pl-3", budgetChange.raised ? "border-warning" : "border-slate-300")}>
        <p className="text-sm text-slate-700">{OUTSIDE_LINES.budget(formatMoney(budgetChange.nowRupees), formatMoney(budgetChange.wasRupees))}</p>
        {budgetEditable && <Button variant="outline" data-product-event="campaign.edit_budget" onClick={() => onEditBudget(c)}>{tc("card.changeBudget")}</Button>}
      </div>
    ) : null}
    {endTimeChangedInMeta(c) ? <p className="border-l-2 border-slate-300 pl-3 text-sm text-slate-700">{OUTSIDE_LINES.endTime(formatDay(endTimeChangedInMeta(c)!.now))}</p> : null}
    <CampaignEnquiryFeedback error={cardError?.id === c.id ? cardError : undefined} adsManagerUrl={cardError?.id === c.id && cardError.adsManager ? adsLink(c) : undefined} adsManagerLabel={tc("card.openAdsManager")} retryLabel={tc("notices.tryAgain")} />
    <CampaignEnquiryFeedback notice={cardNotice?.id === c.id && cardError?.id !== c.id ? cardNotice : undefined} />

    {/* CPO (#1255): a weak ad outranks 1-of-N rejected (it costs money; a rejected ad doesn't). */}
    {reviews[c.id]?.length && !(weakAdCards.includes(c.id) && reviews[c.id].some((review) => review.state !== "rejected")) ? (
      <RejectedAds reviews={reviews[c.id]} spend={r?.spend ?? 0} running={c.status === "active"} vertical={business.vertical} adsManagerUrl={c.meta_campaign_id ? adsLink(c) : undefined} ownDetails={!r} words={verdictWords}
        onEditAd={c.meta_campaign_id && (c.status === "paused" || c.status === "active") && reviewableCampaign(c) && (c.meta_ad_ids?.length ?? 0) > 0
          ? (hint) => onEditAd(c, hint) : undefined} />
    ) : null}
    {r && (
      // #1274 (#1255): one sentence, one number, one action; the figures stay under Details.
      <CardResults campaign={c} result={r} outcome={outcome} comparison={lastCampaignComparison(c, campaigns, results)}
        waiting={waitingReplies[c.id] ?? 0} onRunAgain={() => void runAgain(c)} runAgainBusy={rerunBusy === c.id}
        metaMessage={reviews[c.id] ? rejectedMetaMessage(reviews[c.id], business.vertical) : null}
        onEditAd={c.meta_campaign_id && (c.status === "paused" || c.status === "active") && reviewableCampaign(c) && (c.meta_ad_ids?.length ?? 0) > 0
          ? () => onEditAd(c, tc("card.editAdHint")) : undefined}
        adsManagerUrl={c.meta_campaign_id ? adsLink(c) : undefined} perAd={adResults} onWeakAd={weakAdShown} words={verdictWords} />
    )}
    {r && <ZeroResultsWhy campaign={c} results={cardResultCount(outcome, r, c.objective)} reviews={reviews[c.id] ?? []}
      costPerResult={lastCampaignComparison(c, campaigns, results)?.typical ?? null} words={verdictWords} />}
    {r && mounted && <ResultsAge fetchedAt={r.fetched_at} updating={updatingIds.includes(c.id)} tc={tc} words={verdictWords} />}
    {r && mounted && c.meta_campaign_id && throttleActive(metaWaitUntil) && <p className="text-xs text-slate-600">{resultsWaitLine(msSince(r.fetched_at))}</p>}
    {adResults && r && c.meta_campaign_id && <AdResults campaignId={c.id} destination={outcome} websiteGoal={outcome === "website" && (c.objective === "leads" || c.objective === "sales") ? c.objective : undefined} words={verdictWords} offerPause={!weakAdCards.includes(c.id)} onRunAgain={() => void runAgain(c)} runAgainBusy={rerunBusy === c.id} runAgainError={rerunError?.id === c.id ? rerunError.message : null} />}
    {offersRunAgain(c, Boolean(r)) && <div className="empty:hidden"><RunAgainButton onRunAgain={() => void runAgain(c)} busy={rerunBusy === c.id} words={verdictWords} />
      {rerunError?.id === c.id && <p role="alert" className="pt-1 text-sm font-medium text-danger">{rerunError.message}</p>}</div>}
    {r && c.meta_campaign_id && <CampaignDays campaignId={c.id} destination={outcome} websiteGoal={outcome === "website" && (c.objective === "leads" || c.objective === "sales") ? c.objective : undefined} words={verdictWords} />}
    {r && <CampaignMarkedFigures result={r} vertical={business.vertical} tc={tc} />}
    {/* #847: a stopped card with no chats, enquiries or customers has nothing to log. A running one always can:
        Meta's chat count lags and under-counts (#1003, #499). */}
    {r && outcome === "whatsapp" && (c.status === "active" || r.conversations !== 0 || (r.real_enquiries ?? 0) > 0 || (r.customers ?? 0) > 0) && (
      <WhatsAppEnquiries campaignId={c.id} spend={r.spend} enquiries={r.real_enquiries ?? 0} calls={r.calls ?? 0}
        onLogged={(count) => setResults((p) => (p[c.id] ? { ...p, [c.id]: { ...p[c.id], real_enquiries: count } } : p))}
        onCustomers={(customers, count, booked) => setResults((p) => (p[c.id] ? { ...p, [c.id]: { ...p[c.id], customers, real_enquiries: count, ...(booked === undefined ? {} : { booked }) } } : p))} />
    )}
    {r && outcome === "instant_form" && (
      <InstantFormVerdict
        result={r} status={c.status} pausedElsewhere={pausedInMeta(c)} resumeElsewhere={resumeElsewhere}
        nextStepLabel={tc("card.nextStep")} tc={tc}
      />
    )}
    {summaries[c.id] && !(r && outcome === "instant_form" && !(r.spend > 0)) && (
      <p className="text-sm text-slate-600">{summaries[c.id]}</p>
    )}
    </article>
  );
}
