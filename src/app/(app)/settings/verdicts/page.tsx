import { notFound } from "next/navigation";
import { VerdictGalleryCard } from "@/components/verdict-gallery-card";
import { requestWords } from "@/i18n/request-locale";
import { translator } from "@/i18n/locale";
import { galleryCards } from "@/lib/campaign/verdict-gallery";
import { isInternalUser } from "@/lib/internal-accounts";
import { createClient } from "@/lib/supabase/server";

export const metadata = { title: "Card states" };

/** #1255 (CPO): every campaign-card state on one page, for the team's walks. Internal accounts only; no data read. */
export default async function VerdictGalleryPage() {
  const { data: { user } } = await (await createClient()).auth.getUser();
  if (!isInternalUser(user)) notFound();
  // #1438: the verdicts in the language picked in Settings, so a Hindi walk sees the Hindi card.
  const words = await requestWords("verdict");
  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl font-semibold text-slate-950">{translator(words.locale, "pages")("cardStatesTitle")}</h1>
        <p className="mt-1 text-sm text-slate-600">{translator(words.locale, "pages")("cardStatesIntro")}</p>
      </header>
      <ul className="grid gap-4 lg:grid-cols-2">
        {galleryCards().map((card) => <VerdictGalleryCard key={card.name} card={card} words={words} />)}
      </ul>
    </div>
  );
}
