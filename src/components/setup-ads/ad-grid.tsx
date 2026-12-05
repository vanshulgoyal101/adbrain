import Link from "next/link";
import { Check, Pencil } from "lucide-react";
import { PictureSourceBadge } from "@/components/picture-source-badge";
import { creativeThumbnailUrl } from "@/lib/creative/thumbnail";
import type { Creative } from "@/lib/types";
import { cn } from "@/lib/utils";
import type { setupTranslator } from "@/i18n/setup-words";

export function AdGrid({ ads, picked, firstPicture, locale, t, onToggle }: {
  ads: Creative[];
  picked: Set<string>;
  firstPicture: string | null | undefined;
  locale: "en" | "hi";
  t: ReturnType<typeof setupTranslator>;
  onToggle: (id: string) => void;
}) {
  return (
    <ul className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-3">
      {ads.map((ad) => {
        const on = picked.has(ad.id);
        return (
          <li key={ad.id} className={cn("relative overflow-hidden rounded-xl border-2 bg-white", on ? "border-primary" : "border-slate-200")}>
            {/* #1251 Designer walk: a phone shows a row per ad (picture 96×120), so all 3 and Continue fit one screen; sm+ keeps the 3-up grid. */}
            <button type="button" aria-pressed={on} onClick={() => onToggle(ad.id)} className="flex w-full items-start text-left sm:block">
              {ad.image_url && (
                // Studio's thumbnail, falling back to the full picture (as Review does).
                <img src={creativeThumbnailUrl(ad.image_url)} alt="" width={960} height={960} className="h-[120px] w-24 shrink-0 bg-slate-100 object-cover sm:aspect-square sm:h-auto sm:w-full sm:object-contain"
                  // #1393: only the first card is on screen on a phone; the others wait so they don't share its bandwidth.
                  fetchPriority={ad.image_url === firstPicture ? "high" : "auto"} loading={ad.image_url === firstPicture ? "eager" : "lazy"}
                  onError={(event) => { if (ad.image_url && event.currentTarget.src !== ad.image_url) event.currentTarget.src = ad.image_url; }} />
              )}
              <span className="block min-w-0 p-3 pr-14 sm:pr-3">
                <span className="block font-medium text-slate-950">{ad.headline}</span>
                {ad.image_url && <PictureSourceBadge generation={ad.generation} locale={locale} className="mt-1" />}
                <span className={cn("mt-2 inline-flex min-h-6 items-center gap-1 text-sm font-medium", on ? "text-primary" : "text-slate-600")}>
                  {on ? <><Check className="h-4 w-4" aria-hidden="true" /> {t("ads.picked")}</> : t("ads.tapToPick")}
                </span>
              </span>
            </button>
            <Link href={`/studio?creative=${ad.id}`} aria-label={t("ads.editWords", { headline: ad.headline ?? t("ads.thisAd") })}
              className="absolute top-2 right-2 inline-flex size-11 items-center justify-center rounded-full bg-white/90 text-slate-800 shadow">
              <Pencil className="h-4 w-4" aria-hidden="true" />
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
