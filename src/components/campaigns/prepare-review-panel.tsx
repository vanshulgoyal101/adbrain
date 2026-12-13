import Link from "next/link";
import { CheckCircle2, ChevronRight, Loader2, RefreshCw, Rocket, TriangleAlert } from "lucide-react";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { WebsiteReviewFacts, reviewWebsiteUrl } from "@/components/campaign-destination";
import { FeedCutNote } from "@/components/campaigns/feed-cut-note";
import { HelpOnWhatsApp } from "@/components/support-link";
import { WhenTheyTap } from "@/components/when-they-tap";
import { campaignsTranslator, type Words } from "@/i18n/words";
import { campaignDestination } from "@/lib/campaign/outcomes";
import { QUOTED_ASK_WITH_QUESTIONS, WHATSAPP_PICTURE_ON_FORM } from "@/lib/campaign/plan-check";
import { reviewBlockerAlternative, reviewBlockerFix } from "@/lib/campaign/review-fix";
import { handoffRate } from "@/lib/campaign/whatsapp-handoff";
import type { ConnectionDTO } from "@/lib/meta/connect-contracts";
import type { DraftDTO, OperationDTO, ReviewDTO } from "@/lib/campaign/connect-contracts";
import { formatMoney } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { Business, Campaign, CampaignResult, Creative } from "@/lib/types";
import type { ReactNode, RefObject } from "react";
import { radiusDisplay } from "@/lib/distance";
import type { ComposerDestination } from "@/components/campaign-destination";

export type PrepareReviewState =
  | { status: "checking"; draft: DraftDTO; connection: ConnectionDTO }
  | { status: "ready"; draft: DraftDTO; connection: ConnectionDTO; review: ReviewDTO }
  | { status: "blocked"; draft: DraftDTO; connection: ConnectionDTO; message: string };

/** #741: where the ads won't show, in the owner's words (launch applies the same exclusions). */
function serviceAreaLine(area: NonNullable<ReviewDTO["serviceArea"]>, tc: ReturnType<typeof campaignsTranslator>): string {
  const count = area.excludedStateCount;
  return area.excludedCities.length
    ? tc("review.facts.notShownIn", { cities: area.excludedCities.join(", "), kept: area.keptStates.join(", "), count })
    : tc("review.facts.notShownInStates", { count });
}

/** The last screen before Meta: what is blocking, the facts, then Send to Meta (paused). */
export function PrepareReviewPanel({
  tc, campaignWords, business, campaigns, results, prepareReview, panelRef, selectedCount, budget,
  preparing, creating, rewritingAsks, operation, operationChecking, recoveryPending, sendingNew,
  placedError, placedErrorRef, adsFor, adsLanguage, openConnect, switchDestination, jumpToFix,
  prepareManualCampaign, loadPrepareReview, checkExistingOperation, createPreparedCampaign,
  rewriteQuotedAsks, startNewCampaign, switchToWhatsApp, editMessage, whatsappLinkUrl,
}: {
  tc: ReturnType<typeof campaignsTranslator>;
  whatsappLinkUrl: string;
  campaignWords?: Words<"campaigns">;
  business: Business;
  campaigns: Campaign[];
  results: Record<string, CampaignResult>;
  prepareReview: PrepareReviewState;
  panelRef: RefObject<HTMLElement | null>;
  selectedCount: number;
  budget: number;
  preparing: boolean;
  creating: boolean;
  rewritingAsks: boolean;
  operation: OperationDTO | null;
  operationChecking: boolean;
  recoveryPending: boolean;
  sendingNew: boolean;
  placedError: { at: string; message: string } | null;
  placedErrorRef: RefObject<HTMLParagraphElement | null>;
  adsFor: (ids: Iterable<string>) => Creative[];
  adsLanguage: (ads: Creative[]) => ReturnType<typeof import("@/lib/campaign/whatsapp-greeting").whatsappLanguageFor>;
  openConnect: () => void;
  switchDestination: (value: ComposerDestination) => void;
  jumpToFix: (targets: string[]) => void;
  prepareManualCampaign: () => Promise<unknown>;
  loadPrepareReview: (draft: DraftDTO, connection: ConnectionDTO) => Promise<unknown>;
  checkExistingOperation: () => Promise<unknown>;
  createPreparedCampaign: () => Promise<unknown>;
  rewriteQuotedAsks: (creativeIds: string[]) => Promise<unknown>;
  startNewCampaign: () => void;
  switchToWhatsApp: () => void;
  editMessage: () => void;
}) {
  return (
    <section ref={panelRef} tabIndex={-1} aria-label={tc("review.region")} className="scroll-mt-24 outline-none">
    {/* #637: preflight answers 200 with blockers, so a blocked review must not read as success. */}
    {prepareReview.status !== "ready" ? <Alert variant={prepareReview.status === "blocked" ? "error" : "warning"}>
      {prepareReview.status === "checking" && tc("review.checking")}
      {prepareReview.status === "blocked" && (
        <>
          {prepareReview.message} {tc("review.nothingSent")}
        </>
      )}
    </Alert> : (
    // #847: the last screen before Meta is a plain panel: what it is, what to fix, the facts, then Send.
    <div className={cn("rounded-lg border bg-white p-4 text-sm text-slate-700 sm:p-5", prepareReview.review.canCreatePaused ? "border-slate-200" : "border-amber-300")}>
      {(
        <>
          <h3 className="font-display flex items-start gap-2 text-[17px] font-semibold text-slate-950">
            {prepareReview.review.canCreatePaused
              ? <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-700" aria-hidden="true" />
              : <TriangleAlert className="mt-0.5 h-5 w-5 shrink-0 text-amber-700" aria-hidden="true" />}
            {prepareReview.review.canCreatePaused ? tc("review.title")
              : prepareReview.review.blockers.length ? tc("review.fixItems", { count: prepareReview.review.blockers.length })
              : tc("review.cantSendYet")}
          </h3>
          {prepareReview.review.canCreatePaused && <p className="mt-1 text-slate-600">{tc("review.pausedNote")}</p>}
          {prepareReview.review.blockers.length > 0 && (
            <ul className="mt-3 list-disc space-y-1 pl-5 text-slate-800 marker:text-amber-700">
              {prepareReview.review.blockers.map((blocker) => {
                const fixes = [
                  reviewBlockerFix(blocker.reason, campaignWords) ?? (blocker.action?.kind === "open_brand" ? { kind: "page", label: tc("review.openBrand"), href: "/brand" } as const : null),
                  reviewBlockerAlternative(blocker.reason, campaignWords),
                ].filter((fix) => fix !== null);
                return <li key={`${blocker.code}:${blocker.message}`}>
                  {blocker.message}
                  {fixes.length > 0 && <span className="mt-1 flex flex-wrap items-center gap-x-3">
                    {fixes.map((fix) => fix.kind === "page"
                      ? <Link key={fix.label} href={fix.href} className="inline-flex min-h-10 items-center font-medium text-blue-700 underline underline-offset-4">{fix.label}</Link>
                      : <button key={fix.label} type="button" onClick={() => fix.kind === "connect" ? openConnect() : fix.kind === "destination" ? switchDestination(fix.destination) : jumpToFix(fix.targets)} className="inline-flex min-h-10 items-center text-left font-medium text-blue-700 underline underline-offset-4">{fix.label}</button>)}
                  </span>}
                </li>;
              })}
            </ul>
          )}
          {!prepareReview.review.canCreatePaused && (
            <p className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-slate-600">
              {tc("review.appearsOnceFixed")}
              <Button size="sm" variant="outline" onClick={() => void prepareManualCampaign()} disabled={preparing || creating} aria-disabled={selectedCount === 0 || budget <= 0 || undefined}>
                <RefreshCw className="h-4 w-4" aria-hidden="true" />{tc("review.checkAgain")}
              </Button>
            </p>
          )}
          {(() => {
            const review = prepareReview.review;
            const input = prepareReview.draft.input;
            const age = input.targeting.age;
            const interests = review.audienceInterests?.map((interest) => interest.name).join(", ");
            const fact = (label: string, value: ReactNode) => <div key={label} className="grid grid-cols-[5.75rem_1fr] gap-3 sm:grid-cols-[7.5rem_1fr] sm:gap-4"><dt className="text-slate-500">{label}</dt><dd className="min-w-0 wrap-break-word text-slate-900">{value}</dd></div>;
            const facts = <>
              <dl className="grid gap-2.5">{input.destination === "website" && <WebsiteReviewFacts url={reviewWebsiteUrl(review.websiteUrl, business.website)} ads={adsFor(input.creativeIds)} words={campaignWords} />}
                {fact(tc("review.facts.budget"), <>{tc("launchReview.perDay", { money: formatMoney(review.totalDailyBudgetRupees) })}{review.perAdSetDailyBudgetRupees !== review.totalDailyBudgetRupees && <span className="text-slate-600"> {tc("review.facts.perAdSet", { money: formatMoney(review.perAdSetDailyBudgetRupees) })}</span>}</>)}
                {fact(tc("review.facts.where"), <>{review.resolvedAreaLabel ?? tc("review.facts.needsReview")}, {input.targeting.location?.cityScope === "city_only" ? tc("review.facts.cityOnly") : tc("review.facts.radius", radiusDisplay(input.targeting.location?.radiusKm ?? 25, business.country, (unit) => tc(`distance.${unit}`)))}{review.serviceArea && <span className="block text-slate-600">{serviceAreaLine(review.serviceArea, tc)}</span>}</>)}
                {fact(tc("review.facts.who"), [tc("review.facts.ages", { min: age?.min ?? tc("review.facts.unset"), max: age?.max === 65 ? "65+" : age?.max ?? tc("review.facts.unset") }), tc(({ all: "review.facts.allGenders", men: "review.facts.men", women: "review.facts.women" } as const)[input.targeting.gender ?? "all"]), interests ? tc("review.facts.interestedIn", { interests }) : tc(input.targeting.audience?.interestNames.length ? "review.facts.interestsUnresolved" : "review.facts.noInterests")].join(", "))}
                {input.destination !== "website" && fact(tc("review.facts.destination"), <>{input.destination === "whatsapp" ? review.whatsappNumber ? tc("launchReview.whatsappChat", { number: review.whatsappNumber }) : tc("review.facts.whatsappUnverified") : tc("review.facts.instantForm")}{input.destination === "whatsapp" && !review.whatsappNumber && (
                  // #1301: an unverified number gets one plain next step, a link and a re-check (the same preflight read).
                  <span className="block text-slate-700">
                    {tc("review.facts.whatsappUnverifiedStep")}{" "}
                    <a href={whatsappLinkUrl} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center font-medium text-blue-700 underline">{tc("review.facts.openWhatsAppSettings")}</a>{" "}
                    <button type="button" className="inline-flex min-h-11 items-center font-medium text-blue-700 underline disabled:opacity-60"
                      disabled={prepareReview.status !== "ready"}
                      onClick={() => void loadPrepareReview(prepareReview.draft, prepareReview.connection).catch(() => undefined)}>{tc("review.checkAgain")}</button>
                  </span>
                )}{/* #906: WhatsApp and lead-form ads leave Audience Network out. */}<span className="block text-slate-600">{tc("launchReview.shownOn")}</span></>)}
                {fact(tc("review.facts.metaAccount"), tc("review.facts.account", { account: review.selected?.accountName ?? prepareReview.connection.selected?.accountName ?? tc("review.facts.unavailable"), page: review.selected?.pageName ?? prepareReview.connection.selected?.pageName ?? tc("review.facts.unavailable"), currency: review.currency }))}
              </dl>
              <p className="mt-3 text-xs text-slate-500">{tc("review.locationNote")}</p>
            </>;
            // While something blocks the send, the fix leads and the facts wait one tap away.
            return review.canCreatePaused
              ? <div className="mt-4 border-t border-slate-100 pt-4">{facts}</div>
              : <details className="group mt-4 border-t border-slate-100 pt-3">
                <summary className="flex min-h-10 w-fit cursor-pointer list-none items-center gap-2 font-medium text-slate-700 [&::-webkit-details-marker]:hidden">
                  <ChevronRight className="h-4 w-4 transition-transform group-open:rotate-90" aria-hidden="true" />{tc("review.whatYoureSending")}
                </summary>
                <div className="pt-2">{facts}</div>
              </details>;
          })()}
          {prepareReview.draft.input.destination === "whatsapp" && prepareReview.review.whatsappMessage && (
            <WhenTheyTap message={prepareReview.review.whatsappMessage} businessName={business.name}
              adsLanguage={adsLanguage(adsFor(prepareReview.draft.input.creativeIds))}
              handoff={handoffRate(campaigns.filter((c) => campaignDestination(c, results[c.id]) === "whatsapp").map((c) => results[c.id]).filter(Boolean))}
              offers={business.offers ?? []}
              ad={(() => { const first = adsFor(prepareReview.draft.input.creativeIds.slice(0, 1))[0]; return first ? { headline: first.headline, imageUrl: first.image_url } : null; })()}
              onEdit={editMessage} />
          )}
          <FeedCutNote ads={adsFor(prepareReview.draft.input.creativeIds)} tc={tc} />
          {/* #419 2(b): Meta's new-advertiser guidance, as plain notes; never blocks the send. */}
          {prepareReview.review.planWarnings?.length ? (
            <ul className="mt-3 space-y-1 text-amber-800" aria-label={tc("review.beforeYouSend")}>
              {prepareReview.review.planWarnings.map((warning) => (
                <li key={warning} className="flex items-start gap-1.5">
                  <TriangleAlert className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>
                    {warning}
                    {/* #1177: one tap switches to WhatsApp; the owner then reviews again. */}
                    {warning === WHATSAPP_PICTURE_ON_FORM && (
                      <button type="button" className="ml-1 min-h-11 font-medium text-blue-700 underline"
                        onClick={switchToWhatsApp}>
                        {tc("review.switchToWhatsApp")}
                      </button>
                    )}
                    {warning === QUOTED_ASK_WITH_QUESTIONS && (
                      <button type="button" className="ml-1 min-h-11 font-medium text-blue-700 underline disabled:opacity-50" disabled={rewritingAsks || preparing}
                        onClick={() => void rewriteQuotedAsks(prepareReview.draft.input.creativeIds)}>
                        {rewritingAsks ? tc("review.changingLastLine") : tc("review.changeLastLine")}
                      </button>
                    )}
                  </span>
                </li>
              ))}
            </ul>
          ) : null}
          <div className="mt-4 flex flex-wrap items-center gap-2">
            {prepareReview.review.canCreatePaused && prepareReview.review.planHash && !operation && (!recoveryPending || sendingNew) && (
              <Button data-product-event="campaign.create" onClick={() => void createPreparedCampaign()} disabled={creating}>
                {creating ? <Loader2 className="h-4 w-4 animate-spin" /> : <Rocket className="h-4 w-4" />}
                {creating ? tc("review.sending") : tc("review.sendToMeta")}
              </Button>
            )}
            {operation && (operation.state === "pending" || operation.state === "running") && (
              <>
                <span className="text-sm font-normal">{tc("review.processing")}</span>
                <Button size="sm" variant="outline" onClick={() => void checkExistingOperation()} disabled={operationChecking}>
                  {operationChecking ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />}
                  {tc("review.checkStatus")}
                </Button>
              </>
            )}
            {operation?.state === "succeeded" && <span className="text-sm font-normal">{tc("review.createdPaused")}</span>}
            {operation?.state === "failed" && <span className="text-sm font-normal">{tc("review.opFailed")}</span>}
            {operation?.state === "needs_reconciliation" && (
              <>
                <span className="text-sm font-normal">{tc("review.partial")}</span>
                <Button size="sm" variant="outline" onClick={startNewCampaign}>{tc("review.startNew")}</Button>
              </>
            )}
          </div>
        </>
      )}
    </div>)}
    {placedError?.at === "review" && <p ref={placedErrorRef} role="alert" className="mt-2 scroll-mt-24 text-sm font-medium text-red-800">{placedError.message}</p>}
    <p className="mt-2"><HelpOnWhatsApp label="Stuck? Help on WhatsApp" /></p>
    </section>
  );
}
