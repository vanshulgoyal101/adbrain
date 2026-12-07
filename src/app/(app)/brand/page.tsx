import { OWNER_WORDS } from "@/lib/copy/owner-words";
import { translator } from "@/i18n/locale";
import { localeChosen, requestLocale, requestWords, setupWords } from "@/i18n/request-locale";
import { BrandAssets } from "@/components/brand-assets";
import { BrandForm } from "@/components/brand-form";
import { BrandTrackingPanel } from "@/components/brand-tracking-panel";
import { SetupBusinessStep } from "@/components/setup-business-step";
import { WhatsAppMessageCard, type Suggested } from "@/components/whatsapp-message-card";
import { suggestedQuestions } from "@/lib/campaign/whatsapp-questions";
import { whatsappGreeting } from "@/lib/campaign/whatsapp-greeting";
import { Instructions } from "@/components/instructions";
import { PageHeader } from "@/components/ui/page-header";
import {
  getAdInstructions,
  getBrandAssets,
  getPrimaryBusiness,
  hasLaunchedCampaign,
} from "@/lib/supabase/queries";
import { getMetaConnection } from "@/services/meta-access";
import { isInternalUser } from "@/lib/internal-accounts";
import { headers } from "next/headers";
import { defaultSetupCountry } from "@/lib/brand/setup-fields";
import { createClient } from "@/lib/supabase/server";
import { readWhatsAppStatus, type WhatsAppStatus } from "@/services/meta-setup";
import type { ReviewTracking } from "@/lib/campaign/website-tracking";
import { readBrandTrackingStatus } from "@/services/brand-tracking";

export const metadata = { title: OWNER_WORDS.business };

export default async function BrandPage({ searchParams }: { searchParams: Promise<{ all?: string | string[]; again?: string | string[] }> }) {
  const whatsappWordsPromise = requestWords("whatsappMessage");
  void whatsappWordsPromise.catch((error: unknown) =>
    console.error("[brand.whatsappWords]", error instanceof Error ? error.message : typeof error));
  const [business, params, locale] = await Promise.all([getPrimaryBusiness(), searchParams, requestLocale()]);
  const tn = translator(locale, "notices");
  const tb = (key: string): string => tn(`brandTexts.${key}` as never);
  const internalUserPromise = createClient()
    .then((supabase) => supabase.auth.getUser())
    .then(({ data }) => isInternalUser(data.user))
    .catch(() => false);
  const brandData = business && params.again !== "1"
    ? Promise.all([
        getBrandAssets(business.id),
        getAdInstructions(business.id),
        getMetaConnection(business.id),
      ])
    : null;
  // Setup can return before speculative reads finish; report failures even on that path.
  void brandData?.catch((error: unknown) =>
    console.error("[brand.data]", error instanceof Error ? error.message : typeof error));
  // #1269 (#1251 WS1 step 1): until a first campaign has gone live, Your business is the five-field setup step;
  // `?all=1` opens the full page. If the check fails, the full page shows as before.
  const setup = params.all !== "1" && (!business || !(await hasLaunchedCampaign(business.id).catch(() => true)));
  if (setup || (params.again === "1" && business)) {
    const [words, offerWebsite] = await Promise.all([setupWords(), internalUserPromise]);
    if (setup) return <SetupBusinessStep business={business} defaultCountry={defaultSetupCountry((await headers()).get("x-vercel-ip-country"))} chooseLanguage={!(await localeChosen())} offerWebsite={offerWebsite} words={words} />;
    // #1934 (CPO #1924): "New campaign" after one went live re-enters the 3 steps; step 1 asks only for the new offer.
    return <SetupBusinessStep business={business} returning offerWebsite={offerWebsite} words={words} />;
  }
  const showTrackingPromise = business?.website?.trim() ? internalUserPromise : Promise.resolve(false);
  const trackingWordsPromise = showTrackingPromise.then((showTracking) =>
    showTracking ? requestWords("websiteTracking") : undefined);
  void trackingWordsPromise.catch((error: unknown) =>
    console.error("[brand.trackingWords]", error instanceof Error ? error.message : typeof error));
  const trackingStatusPromise = showTrackingPromise.then((showTracking) =>
    showTracking && business
      ? readBrandTrackingStatus(business.id).catch((error: unknown) => {
          console.error("[brand.tracking]", error instanceof Error ? error.message : typeof error);
          return null;
        })
      : null);
  const [assets, instructions, connection] = brandData ? await brandData : [[], [], null];
  const [showTracking, trackingStatus, trackingWords] = await Promise.all([
    showTrackingPromise, trackingStatusPromise, trackingWordsPromise,
  ]);
  const tracking: ReviewTracking = trackingStatus ?? { pixelId: null, status: null };
  // The Call now note reads WhatsApp status; it never blocks the page.
  const whatsappStatus: Promise<WhatsAppStatus> | null = business && connection?.ready
    ? readWhatsAppStatus(business.id).catch((): WhatsAppStatus => ({ state: "unavailable" }))
    : null;

  // #847: Meta and WhatsApp connection status live in Settings only; the message itself is business content.
  const showMessage = Boolean(business && connection?.ready);
  const whatsappWords = showMessage ? await whatsappWordsPromise : undefined;

  return (
    <div>
      <PageHeader
        title={translator(locale, "pages")("brandTitle")}
        description={
          <p>{translator(locale, "pages")("brandIntro")}</p>
        }
      />
      <nav
        aria-label={tb("sections")}
        className="mt-5 flex gap-2 overflow-x-auto border-y border-slate-200/80 py-2 pr-10 text-sm [mask-image:linear-gradient(to_right,#000_calc(100%-40px),transparent)] md:pr-0 md:[mask-image:none]"
      >
        {[
          [tb("basics"), "brand-identity"],
          [tb("contactDetails"), "brand-contact"],
          [tb("brandDetails"), "brand-creative"],
          ...(showMessage ? [[tb("whatsappMessage"), "brand-whatsapp"]] : []),
          [tb("adInstructions"), "brand-guidance"],
          [tb("brandAssets"), "brand-assets"],
        ].map(([label, href]) => (
          <a
            key={href}
            href={`#${href}`}
            className="flex min-h-11 items-center whitespace-nowrap rounded-lg px-3 font-medium text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-950"
          >
            {label}
          </a>
        ))}
      </nav>
      <div className="mt-6 flex flex-col gap-6">
        <BrandForm business={business} photoCount={assets.filter((a) => a.type === "product_photo").length}
          trackingCard={showTracking && trackingWords ? <BrandTrackingPanel tracking={tracking} words={trackingWords} /> : undefined} />
        {business && (
          <>
            {showMessage && (
              <section id="brand-whatsapp" className="scroll-mt-6">
                {/* #840: suggestions are today's generated text, per language, from the Brand's offers and areas. */}
                <WhatsAppMessageCard businessId={business.id} businessName={business.name} saved={business.whatsapp_template} words={whatsappWords}
                  firstOffer={business.offers?.[0]}
                  suggestedQuestions={Object.fromEntries((["en", "hi", "hinglish", "pa"] as const).map((language) => [language, suggestedQuestions(business, language)])) as Record<"en" | "hi" | "hinglish" | "pa", string[]>}
                  callNumber={whatsappStatus?.then((status) => status.state === "ready" ? status.numbers.find((number) => number.source === "page")?.masked ?? null : null)}
                  suggested={Object.fromEntries((["en", "hi", "hinglish", "pa"] as const).map((language) => {
                    const text = whatsappGreeting(business, business.offers ?? [], business.locations ?? [], [], language);
                    return [language, { greeting: text.greeting, prefill: text.autofill }];
                  })) as Suggested} />
              </section>
            )}
            <section id="brand-guidance" className="scroll-mt-6">
              <Instructions
                businessId={business.id}
                instructions={instructions}
              />
            </section>
            <section id="brand-assets" className="scroll-mt-6">
              <BrandAssets businessId={business.id} initialAssets={assets} />
            </section>
          </>
        )}
      </div>
    </div>
  );
}
