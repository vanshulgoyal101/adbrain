import Link from "next/link";
import { translator } from "@/i18n/locale";
import { Building2 } from "lucide-react";
import { AssetsLibrary } from "@/components/assets-library";
import { MediaLibrary } from "@/components/media-library";
import { MediaRightsConfirm } from "@/components/media-rights-confirm";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/page-header";
import {
  getBrandAssets,
  getCreativePreviews,
  getPrimaryBusiness,
} from "@/lib/supabase/queries";
import { isProspectSession } from "@/lib/prospect-session";
import { hasCurrentMediaConsent } from "@/lib/media/consent";
import { listMedia, mediaUploadsEnabled, mediaVideoEnabled } from "@/lib/media/store";
import { createClient } from "@/lib/supabase/server";
import { adResultsEnabled } from "@/lib/campaign/ad-results-store";
import { readAssetResults } from "@/lib/campaign/asset-results-store";
import { mediaTranslator } from "@/i18n/words";
import { requestLocale, requestWords } from "@/i18n/request-locale";

export const metadata = { title: "Photos" };

export default async function AssetsPage({ searchParams }: { searchParams?: Promise<{ add?: string | string[]; confirm?: string | string[] }> } = {}) {
  const [business, params, locale] = await Promise.all([getPrimaryBusiness(), searchParams ?? ({} as { add?: string | string[]; confirm?: string | string[] }), requestLocale()]);
  const tp = translator(locale, "pages");

  if (!business) {
    return (
      <div>
        <h1 className="text-2xl font-bold text-slate-900">{tp("photosTitle")}</h1>
        <Card className="mt-6">
          <CardContent className="flex flex-col items-start gap-4 p-8">
            <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-primary/10 text-primary">
              <Building2 className="h-6 w-6" />
            </span>
            <p className="max-w-md text-slate-600">
              {tp("photosSetup")}
            </p>
            <Link href="/brand">
              <Button>{tp("setUpBusiness")}</Button>
            </Link>
          </CardContent>
        </Card>
      </div>
    );
  }

  const [creatives, brandAssets, sample] = await Promise.all([
    getCreativePreviews(business.id),
    getBrandAssets(business.id),
    isProspectSession(),
  ]);
  const showResults = adResultsEnabled() && !sample;
  const [results, resultWords] = showResults ? await Promise.all([
    createClient().then(client => readAssetResults(client, business.id)),
    requestWords("verdict"),
  ]) : [undefined, undefined];

  // #778 slice 3a: with uploads on, the page is the owner's photo library; a failed read shows the empty state.
  if (mediaUploadsEnabled()) {
    const client = await createClient();
    const [mediaResult, consented, words] = await Promise.all([
      listMedia(client, business.id).then((page) => ({ items: page.items, failed: false }), () => ({ items: [], failed: true })),
      // A failed check shows the tick again; the sign route re-checks either way.
      hasCurrentMediaConsent(client, business).catch(() => false),
      requestWords("media"),
    ]);
    const t = mediaTranslator(words);
    const videoEnabled = mediaVideoEnabled();
    return (
      <div>
        <PageHeader title={t(videoEnabled ? "page.videoTitle" : "page.title")} description={<p>{t(videoEnabled ? "page.videoDescription" : "page.description", { name: business.name })}</p>} />
        {params.confirm === "rights" && !consented && <MediaRightsConfirm words={words} businessId={business.id} vertical={business.vertical ?? null} />}
        <div className="mt-6">
          <MediaLibrary words={words} business={{ id: business.id, vertical: business.vertical ?? null }} media={mediaResult.items} mediaLoadError={mediaResult.failed} creatives={creatives}
            brandAssets={brandAssets} sample={sample} consented={consented} startOpen={params.add === "1"} videoEnabled={videoEnabled} results={results} resultWords={resultWords} />
        </div>
      </div>
    );
  }

  // Uploads are off, but an ad can still carry a Brand photo that needs the owner's rights confirmation (#784).
  const confirmRights = params.confirm === "rights" && !await hasCurrentMediaConsent(await createClient(), business).catch(() => false);
  const confirmWords = confirmRights ? await requestWords("media") : undefined;

  return (
    <div>
      <PageHeader
        title={tp("photosTitle")}
        description={
          <p>Every ad and upload for {business.name}, {sample ? "kept here until the account is handed over (sample ads can\u2019t be downloaded)." : "ready to download or share."}</p>
        }
      />
      {confirmRights && <MediaRightsConfirm words={confirmWords} businessId={business.id} vertical={business.vertical ?? null} />}
      <div className="mt-6">
        <AssetsLibrary creatives={creatives} brandAssets={brandAssets} sample={sample} results={results} words={resultWords} />
      </div>
    </div>
  );
}
