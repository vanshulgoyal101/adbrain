import { Suspense, type ReactNode } from "react";
import { cookies } from "next/headers";
import { unstable_rethrow } from "next/navigation";
import { BrandMeterCard } from "@/components/brand-meter-card";
import { BRAND_METER_SNOOZE_COOKIE, brandMeter } from "@/lib/brand/meter";
import { segmentForCategory } from "@/lib/segments";
import Link from "next/link";
import { Alert } from "@/components/ui/alert";
import { SpendStatusBanner } from "@/components/spend-status";
import { RecentActivity, WorkspaceHome } from "@/components/workspace-home";
import { requestLocale } from "@/i18n/request-locale";
import { SetupResumeCard } from "@/components/setup-resume-card";
import { ClaimBusiness } from "@/components/claim-business";
import { myPendingTransfer } from "@/lib/prospect/transfer-server";
import { createClient } from "@/lib/supabase/server";
import { CheckCircle2 } from "lucide-react";
import { setupResume } from "@/lib/setup/resume";
import { getMetaConnection } from "@/services/meta-access";
import { getConnectionStatus, requireOwnedBusiness } from "@/services/meta-connection";
import { metaWaitFor } from "@/services/meta-throttle";
import { HomeRejectedAds } from "@/components/home-rejected-ads";
import { HomeWeekCard } from "@/components/home-week-card";
import { HomeYesterday } from "@/components/home-yesterday";
import { HomeNeedsYou } from "@/components/home-needs-you";
import { readCampaignSnapshots } from "@/lib/home/campaign-snapshots";
import { loadNeedsYou } from "@/lib/home/needs-you";
import { loadYesterday } from "@/lib/home/yesterday";
import { loadWeekSummary } from "@/lib/home/week-summary-load";
import { PilotDay7Card } from "@/components/pilot-day7-card";
import { homeCustomers, homeResults } from "@/lib/campaign/home-results";
import { pilotDay7Visible } from "@/lib/feedback/pilot-day7";
import { pilotDay7Facts } from "@/lib/feedback/pilot-day7-store";
import { ResultsCardOffer } from "@/components/results-card-offer";
import { resultsCardFacts, resultsCardLines, type ResultsCardFacts } from "@/lib/results-card/store";
import { translator, type AppLocale } from "@/i18n/locale";
import { adResultsEnabled } from "@/lib/campaign/ad-results-store";
import { homeAdReview, newestLiveCampaign } from "@/lib/campaign/home-ad-review";
import { inboxSummary, newestWaitingEnquiry, recentReplyMinutes } from "@/lib/leads/reply-time";
import type { Creative } from "@/lib/types";
import {
  getCampaigns,
  getCreativePreviews,
  getAdStatuses,
  getApprovedCreatives,
  getAuditLog,
  getLatestResultsWithEnquiries,
  getPrimaryBusiness,
  getSpendEvaluation,
} from "@/lib/supabase/queries";

export const metadata = { title: "Dashboard" };

/** #2032: Not now on the Brand meter, read on the server so a hidden card never renders; unreadable shows it. */
async function brandMeterSnoozed(): Promise<boolean> {
  try {
    return (await cookies()).has(BRAND_METER_SNOOZE_COOKIE);
  } catch (error) {
    unstable_rethrow(error);
    return false;
  }
}

export default async function DashboardPage({ searchParams }: { searchParams?: Promise<Record<string, string | string[] | undefined>> } = {}) {
  const [business, locale, params] = await Promise.all([getPrimaryBusiness(), requestLocale(), searchParams ?? Promise.resolve({} as Record<string, string | string[] | undefined>)]);
  // #1670 (CTO): a new owner with a business AdBrain prepared for them is asked first, before WS1 starts an empty one.
  if (!business) {
    const claim = await myPendingTransfer().catch(() => null);
    if (claim) {
      const email = await createClient().then((supabase) => supabase.auth.getUser()).then(({ data }) => data.user?.email ?? null, () => null);
      return <ClaimBusiness claim={claim} email={email} />;
    }
  }
  const spendStatus = business ? getSpendEvaluation(business.id).then<ReactNode, ReactNode>(
    ({ evaluation }) => evaluation.status === "approaching" || evaluation.status === "over"
      ? <SpendStatusBanner evaluation={evaluation} /> : null,
    () => <Alert variant="error">{translator(locale, "pages")("spendUnavailableBefore")}<Link href="/settings" className="font-medium underline">{translator(locale, "pages")("settings")}</Link>{translator(locale, "pages")("spendUnavailableAfter")}</Alert>,
  ) : null;
  const activity = business ? getAuditLog(business.id, 8).then<ReactNode, ReactNode>(
    (audit) => <RecentActivity audit={audit} locale={locale} />,
    () => <Alert variant="error">We couldn&apos;t load your recent activity. Reload the page.</Alert>,
  ) : null;
  const [creatives, campaigns, metaConnection, accountCurrency] = business
    ? await Promise.all([
        getCreativePreviews(business.id),
        getCampaigns(business.id),
        getMetaConnection(business.id),
        // #3542: money on Home follows the ad account, not the rupee.
        requireOwnedBusiness(business.id).then(getConnectionStatus).then((connection) => connection.selected?.currency ?? null).catch(() => null),
      ])
    : [[], [], null, null];
  // #1272: normal Home and an incomplete Brand need no approved-ad read.
  let resume = setupResume<Creative>({ business, creatives: [], campaigns });
  if (resume.step === 2 && business) {
    let approved: Creative[];
    try {
      approved = await getApprovedCreatives(business.id, { throwOnError: true });
    } catch (error) {
      unstable_rethrow(error);
      return <>
        {params.handed === "1" && <HandedOverNotice />}
        <Alert variant="error">
          {translator(locale, "errors")("checkAdsUnavailable")}{" "}
          <Link href="/dashboard" className="font-medium underline">{translator(locale, "setup")("ads.tryAgain")}</Link>
        </Alert>
      </>;
    }
    resume = setupResume({ business, creatives: approved, campaigns });
  }
  if (resume.step) {
    return <>
      {params.handed === "1" && <HandedOverNotice />}
      <SetupResumeCard step={resume.step} ready={resume.ready} locale={locale} />
    </>;
  }
  // #764: the Home results row; an unreadable result leaves the row out, never the page.
  const launched = campaigns.filter((campaign) => campaign.meta_campaign_id).map((campaign) => campaign.id);
  const newest = newestLiveCampaign(campaigns);
  // #3341: one read of the stored results for all launched campaigns, shared by the three Home readers below.
  const homeSnapshots = launched.length
    ? createClient().then((supabase) => readCampaignSnapshots(supabase, campaigns.filter((campaign) => campaign.meta_campaign_id), new Date()))
    : Promise.resolve(new Map());
  homeSnapshots.catch(() => undefined);
  // #3353: the first-week cards read beside the rest, not after them; both need only the campaigns.
  const everLaunched = Boolean(business && campaigns.some((campaign) => campaign.launched_at));
  const [results, replyMinutes, waiting, firstEnquiry, newestAdStatuses, week, yesterday, needsYouItems, metaWaitUntil, pilotFacts, cardFacts] = await Promise.all([
    // #1624: with the logged real enquiries and customers, so Home can ask which chats were real.
    launched.length ? getLatestResultsWithEnquiries(launched).catch(() => ({})) : {},
    // #1049: an unreadable reply time leaves the line out, never the page.
    business ? recentReplyMinutes(business.id).catch(() => null) : null,
    // #1274: people waiting for a reply (the inbox's Waiting count, #1260) lead Home's sentence; unreadable means none shown.
    business ? inboxSummary(business.id).then((summary) => summary.waiting ?? 0, () => 0) : 0,
    // #1292: same rule; an unreadable enquiry leaves the line out.
    business ? newestWaitingEnquiry(business.id).catch(() => null) : null,
    // #1469: the stored per-ad statuses (no Meta call); unreadable means no review line.
    newest && adResultsEnabled() ? getAdStatuses(newest.id).catch(() => null) : [],
    // #1668: last week's card, read beside the rest; unreadable, empty or slower than 600 ms leaves it out, never the page.
    business && launched.length ? Promise.race([
      homeSnapshots.then((snapshots) => loadWeekSummary(business.id, campaigns, snapshots)).catch(() => null),
      new Promise<null>((resolve) => setTimeout(() => resolve(null), 600)),
    ]) : null,
    // #701: yesterday from the stored per-day figures; unreadable, empty or slower than 600 ms leaves it out.
    business && launched.length ? Promise.race([
      homeSnapshots.then((snapshots) => loadYesterday(snapshots, campaigns.filter((campaign) => campaign.meta_campaign_id))).catch(() => null),
      new Promise<null>((resolve) => setTimeout(() => resolve(null), 600)),
    ]) : null,
    // #3334: what needs the owner today. TODO(#3321): pass the stored Meta account problem once it is persisted.
    business && launched.length ? Promise.race([
      Promise.all([createClient(), homeSnapshots]).then(([supabase, snapshots]) => loadNeedsYou(supabase, { businessId: business.id, campaigns, snapshots })).catch(() => []),
      new Promise<never[]>((resolve) => setTimeout(() => resolve([]), 600)),
    ]) : [],
    // #1838: while Meta asks us to wait, the results line says the numbers may be old.
    business && launched.length ? metaWaitFor(business.id) : null,
    // #1650: after the first week, one question for the pricing call (#718); unreadable means not shown.
    everLaunched && business ? pilotDay7Facts(business.id).catch(() => null) : null,
    // #2036: after a week with 5+ logged enquiries, a card for the owner's WhatsApp Status; unreadable means not shown.
    everLaunched && business ? resultsCardFacts(business.id).catch(() => null) : null,
  ]);
  const adReview = newest && newestAdStatuses ? homeAdReview([newest], { [newest.id]: newestAdStatuses }, results) : null;
  const askPilot = Boolean(pilotFacts && pilotDay7Visible({ ...pilotFacts, now: new Date() }));
  const resultsCard = cardFacts?.offered && business ? resultsCardOffer(business.id, cardFacts, locale) : null;
  // #2032: the next missing Brand fact, unless the owner said Not now in the last 7 days.
  const meter = business && !(await brandMeterSnoozed()) ? brandMeter(business) : null;
  // #2026: the card repeats Home's customer line above the ₹999 question; nothing when none is marked.
  const customerLine = askPilot ? homeCustomers(homeResults(campaigns, results)) : null;

  return (
    <WorkspaceHome
      business={business}
      creatives={creatives}
      campaigns={campaigns}
      results={results}
      metaWaitUntil={metaWaitUntil}
      replyMinutes={replyMinutes}
      waiting={waiting}
      firstEnquiry={firstEnquiry}
      adReview={adReview}
      brandMeter={business && meter?.next ? (
        <BrandMeterCard businessId={business.id} meter={meter} segment={segmentForCategory(business.vertical)?.slug ?? null} locale={locale} />
      ) : null}
      pilotQuestion={askPilot && business ? <PilotDay7Card businessId={business.id} locale={locale} customers={customerLine?.kind === "line" ? customerLine : null} /> : null}
      resultsCard={resultsCard}
      rejectedAds={adReview?.kind === "rejected" && newest && (
        <Suspense fallback={null}>
          <HomeRejectedAds campaign={newest} vertical={business?.vertical} spend={(results as Record<string, { spend?: number }>)[newest.id]?.spend ?? 0} />
        </Suspense>
      )}
      weekSummary={week && <HomeWeekCard summary={week} locale={locale} />}
      needsYou={needsYouItems.length > 0 && <HomeNeedsYou items={needsYouItems} locale={locale} />}
      yesterday={yesterday && <HomeYesterday summary={yesterday} locale={locale} />}
      locale={locale}
      audit={[]}
      spend={null}
      spendStatus={spendStatus && (
        <Suspense fallback={<p role="status" className="text-sm text-slate-600">{translator(locale, "pages")("checkingSpend")}</p>}>
          <SpendNotice result={spendStatus} />
        </Suspense>
      )}
      activity={activity && (
        <Suspense fallback={<p role="status" className="text-sm text-slate-600">{translator(locale, "pages")("loadingActivity")}</p>}>
          <Activity result={activity} />
        </Suspense>
      )}
      metaReady={metaConnection?.ready ?? false}
      accountCurrency={accountCurrency}
    />
  );
}

async function SpendNotice({ result }: { result: Promise<ReactNode> }) {
  return await result;
}

async function Activity({ result }: { result: Promise<ReactNode> }) {
  return await result;
}

/** #1670 (Designer #1736 frame 4): the owner just made the prepared business theirs. */
function HandedOverNotice() {
  return (
    <p role="status" className="mx-auto mb-4 flex max-w-xl items-start gap-2 rounded-lg bg-green-50 p-4 text-sm text-slate-900">
      <CheckCircle2 size={18} className="mt-0.5 shrink-0 text-primary" aria-hidden="true" />
      It&apos;s yours. The &apos;Sample&apos; mark is off your ads. Nothing runs until you tap Go live.
    </p>
  );
}

function resultsCardOffer(businessId: string, facts: ResultsCardFacts, locale: AppLocale) {
  const t = translator(locale, "resultsCard");
  const lines = resultsCardLines(facts);
  const words = { title: t("title"), body: t("body", { n: facts.enquiries }), share: t("share"), skip: t("skip"),
    footerToggle: t("footerToggle"), shareFailed: t("shareFailed"), preview: t("preview") };
  return <ResultsCardOffer businessId={businessId} caption={[lines.main, lines.contact].filter(Boolean).join("\n")} words={words} />;
}
