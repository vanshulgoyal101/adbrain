import { metaWaitFor } from "@/services/meta-throttle";
import { translator } from "@/i18n/locale";
import { reconnectByLabel } from "@/lib/meta-shared/token-expiry";
import { requestLocale, requestWords, setupWords } from "@/i18n/request-locale";
import { campaignsTranslator } from "@/i18n/words";
import { Alert } from "@/components/ui/alert";
import { clientCreative } from "@/lib/creative/client-receipt";
import { madeForSetup } from "@/lib/creative/setup-picks";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Building2 } from "lucide-react";
import { Campaigns } from "@/components/campaigns";
import { SetupGoLive } from "@/components/setup-go-live";
import { setupWelcome } from "@/lib/campaign/setup-welcome";
import { findVideoAssetIds } from "@/lib/campaign/creative-video";
import { mediaPilotEnabled } from "@/lib/media/pilot";
import { mediaUploadsEnabled } from "@/lib/media/store";
import { BUDGET_PRESETS } from "@/lib/campaign/budget";
import { setupPhone } from "@/lib/brand/setup-fields";
import { brandDestination } from "@/lib/brand/usable";
import { maskWhatsAppNumber } from "@/lib/meta-shared/whatsapp-status-shared";
import { fundingMode } from "@/lib/payments/operator-funding";
import { canUseMetaConnect, metaAppReviewPending } from "@/services/meta-access";
import { adResultsEnabled } from "@/lib/campaign/ad-results-store";
import { ledgerTotals } from "@/lib/campaign/ledger";
import { draftDtoSchema, type DraftDTO } from "@/lib/campaign/connect-contracts";
import { lastLaunchedWhatsAppMask } from "@/lib/campaign/last-whatsapp-number";
import { listEditableDrafts } from "@/lib/campaign/draft-repository";
import { requireOwnedBusiness } from "@/services/meta-connection";
import { createClient } from "@/lib/supabase/server";
import { ReadyAdsNextStep } from "@/components/ready-ads-next-step";
import { isProspectSession } from "@/lib/prospect-session";
import { isInternalUser } from "@/lib/internal-accounts";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/page-header";
import {
  getMetaConnection,
} from "@/services/meta-access";
import {
  getActiveCampaignBudgets,
  getApprovedCreatives,
  getCampaignPage,
  getLatestResultsWithEnquiries,
  getPrimaryBusiness,
  getSpendLimits,
} from "@/lib/supabase/queries";

export const metadata = { title: "Campaigns" };

function logReadError(name: string, error: unknown) {
  console.error(`[campaigns.${name}]`, error instanceof Error ? error.message : typeof error);
}

function observeRead<T>(name: string, read: Promise<T>): Promise<T> {
  void read.catch((error: unknown) => logReadError(name, error));
  return read;
}

/** #847: the owner's saved drafts in the first render, read as /api/campaign-drafts does; on any error the client loads them as before. */
async function savedDrafts(businessId: string): Promise<DraftDTO[] | undefined> {
  try {
    const actor = await requireOwnedBusiness(businessId);
    return draftDtoSchema.array().parse(await listEditableDrafts(await createClient(), actor));
  } catch {
    return undefined;
  }
}

export default async function CampaignsPage({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const params = await searchParams;
  const [business, locale] = await Promise.all([getPrimaryBusiness(), requestLocale()]);
  const tp = translator(locale, "pages");

  if (!business) {
    return (
      <div>
        <h1 className="text-2xl font-bold text-slate-900">{tp("campaignsTitle")}</h1>
        <Card className="mt-6">
          <CardContent className="flex flex-col items-start gap-4 p-8">
            <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
              <Building2 className="h-6 w-6" />
            </span>
            <p className="max-w-md text-slate-600">
              {tp("campaignsSetup")}
            </p>
            <Link href="/brand">
              <Button>{tp("setUpBusiness")}</Button>
            </Link>
          </CardContent>
        </Card>
      </div>
    );
  }

  const campaignPage = getCampaignPage(business.id);
  const campaignData = campaignPage.then(async (page) => ({
    ...page,
    results: await getLatestResultsWithEnquiries(page.campaigns.map((campaign) => campaign.id)),
  }));
  const metaWait = observeRead("metaWait", campaignPage.then((page) =>
    page.campaigns.some((campaign) => campaign.meta_campaign_id) ? metaWaitFor(business.id) : null));
  const campaignWordsRead = observeRead("campaignWords", requestWords("campaigns"));
  const setupWordsRead = observeRead("setupWords", setupWords());
  const verdictWordsRead = observeRead("verdictWords", requestWords("verdict"));
  const whatsappWordsRead = observeRead("whatsappWords", requestWords("whatsappMessage"));
  const currentUser = createClient().then((supabase) => supabase.auth.getUser())
    .then(({ data, error }) => {
      if (error) { logReadError("user", error); return null; }
      return data.user;
    })
    .catch((error: unknown) => { logReadError("user", error); return null; });
  // #1342: the Settings cap and the live budgets, for the cap line; on error the line is left out and Activate still refuses.
  const spendCap = Promise.resolve()
    .then(() => Promise.all([getSpendLimits(business.id), getActiveCampaignBudgets(business.id)]))
    .then(([limits, active]) => ({ capRupees: limits.weeklyCapRupees, active }))
    .catch(() => null);
  const [approvedRows, page, connection, drafts, weeklyCap, ledger] = await Promise.all([
    getApprovedCreatives(business.id),
    campaignData,
    getMetaConnection(business.id),
    savedDrafts(business.id),
    spendCap,
    // #1307: Review's "What to expect" quotes AdBrain's pooled runs; unreadable keeps the recorded figures.
    ledgerTotals(),
  ]);
  const approved = approvedRows.map(clientCreative);
  const pilotEligible = async () => {
    if (!mediaUploadsEnabled()) return false;
    const actor = await requireOwnedBusiness(business.id);
    return mediaPilotEnabled(actor.businessId);
  };
  const videoAssetIds = () => createClient().then((supabase) => findVideoAssetIds(
    supabase, business.id, approved.flatMap((creative) => creative.media_asset_id ? [creative.media_asset_id] : []),
  ));
  const metaReady = connection.ready;
  const reconnectBy = connection.source === "oauth" && !connection.expired ? reconnectByLabel(connection.tokenExpiresAt) : null;
  const campaigns = page.campaigns;
  const requested = typeof params.creatives === "string" ? params.creatives.split(",") : [];
  // #1271: Go live's chip; only the offered amounts are taken from the address.
  const chosenBudget = BUDGET_PRESETS.find((amount) => String(amount) === params.budget);

  // #1271 (#1251 WS1 step 3): a first-timer with ready ads and no campaign yet gets Go live; `?all=1` opens this page.
  // Before App Review an owner who can't connect still gets ReadyAdsNextStep below (#336).
  const canConnect = async () => metaReady || await currentUser
    .then((user) => Boolean(user && canUseMetaConnect(user.id)))
    .catch((error: unknown) => { logReadError("connect", error); return false; });
  // #1934 (CPO #1924): a returning owner's "New campaign" ends here too, with Page and payment already done.
  const again = params.again === "1";
  // #2646: SetupGoLive only launches WhatsApp, so a website business goes live from the composer below.
  if (params.all !== "1" && brandDestination(business) === "whatsapp" && (again || !campaigns.length) && approved.length && await canConnect()) {
    // #1432: only ads made from today's step 1; with none, step 2 makes them.
    const current = approvedRows.filter((creative) => madeForSetup(creative, business)).map(clientCreative);
    if (!current.length) redirect(again ? "/create?again=1" : "/create");
    const picked = current.filter((creative) => requested.includes(creative.id));
    const ads = (picked.length ? picked : current).slice(0, 3);
    const [funding, lastWhatsAppMask] = await Promise.all([
      fundingMode(business.id).catch(() => null),
      createClient().then((supabase) => lastLaunchedWhatsAppMask(supabase, business.id)),
    ]);
    const masked = business.phone ? setupPhone(business.phone) : null;
    // #1529: the welcome Go live sends, from the same ad rows Review reads.
    const welcome = (() => {
      try { return setupWelcome(business, ads.flatMap((ad) => approvedRows.filter((row) => row.id === ad.id))); } catch { return null; }
    })();
    // #1934: the budget starts at the offered amount nearest the last campaign's.
    const last = [...campaigns].sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at))[0];
    const lastDaily = again && last?.daily_budget != null ? Number(last.daily_budget) : null;
    const initialDaily = lastDaily === null ? undefined
      : BUDGET_PRESETS.reduce((best, amount) => Math.abs(amount - lastDaily) < Math.abs(best - lastDaily) ? amount : best);
    const prepare = campaignsTranslator(await requestWords("campaigns"));
    return <SetupGoLive business={business} ads={ads} pageConnected={metaReady} funding={funding} returning={again} initialDaily={initialDaily} lastWhatsAppMask={lastWhatsAppMask}
      whatsappNumber={masked ? maskWhatsAppNumber(`+91${masked}`) : null} weeklyCap={weeklyCap} welcome={welcome} words={await setupWordsRead}
      whatsappWords={await whatsappWordsRead}
      videoAssetIds={await videoAssetIds()} prepareWords={{ working: prepare("picker.preparing"), delayed: prepare("picker.prepareLong"),
        waiting: prepare("picker.prepareWaiting"), ready: prepare("picker.prepared"), error: prepare("picker.prepareFailed"), retry: prepare("targeting.retry") }}
      appReviewPending={metaAppReviewPending()} />;
  }

  const campaignWords = await campaignWordsRead;
  const t = campaignsTranslator(campaignWords), lang = campaignWords.locale === "en" ? undefined : campaignWords.locale;
  return (
    <div>
      <PageHeader title={t("header.pageTitle")} description={t("header.pageDescription")} lang={lang} />
      {/* #757: warn a week before the Facebook connection stops working, while managing still works. */}
      {reconnectBy && (
        <Alert variant="warning" className="mt-6">
          <span lang={lang}>{t("header.reconnectBy", { date: reconnectBy })} <Link href="/settings" className="font-medium underline underline-offset-4">{t("header.openSettings")}</Link></span>
        </Alert>
      )}
      <div className="mt-6">
        {/* Before Meta's App Review a new owner can't connect, so the setup form would be a dead end (#336). */}
        {!metaReady && !campaigns.length && approved.length ? (
          <ReadyAdsNextStep approved={approved} businessId={business.id} sample={await isProspectSession()}
            appReviewPending={metaAppReviewPending()} words={await setupWordsRead} />
        ) : <Campaigns
          business={business}
          approved={approved}
          videoAssetIds={await videoAssetIds()}
          mediaPilotEnabled={await pilotEligible()}
          initialCampaigns={campaigns}
          initialNextCursor={page.nextCursor}
          initialDrafts={drafts}
          initialResults={page.results}
          renderId={crypto.randomUUID()}
          leadForms={[]}
          leadFormError={null}
          metaReady={metaReady}
          adResults={adResultsEnabled()}
          whatsappLedger={ledger?.whatsapp ? { chats: ledger.whatsapp.results, spendRupees: ledger.whatsapp.spendRupees } : null}
          adAccountId={connection.adAccountId ?? ""}
          weeklyCap={weeklyCap}
          verdictWords={await verdictWordsRead}
          campaignWords={campaignWords}
          whatsappWords={await whatsappWordsRead}
          metaWaitUntil={await metaWait}
          newCampaign={params.new === "1" ? { creativeIds: requested, review: params.review === "1", budget: chosenBudget } : undefined}
          internal={await currentUser.then(isInternalUser).catch((error: unknown) => { logReadError("internal", error); return false; })}
        />}
      </div>
    </div>
  );
}
