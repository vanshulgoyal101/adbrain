import type { createAdsTranslator } from "@/i18n/words";
import { offerReadsAsRequest } from "@/lib/brand/offer-text";
import type { BrandContext } from "@/lib/templates/ads";

export type StarterBrief = { id: "offer" | "area" | "today"; label: string; goal: string };

const clean = (values?: string[] | null, keep: (value: string) => boolean = () => true) =>
  (values ?? []).map((value) => value.trim().replace(/[.!\s]+$/, "")).find((value) => value && keep(value));

/**
 * #3316: three goals from the saved Brand, filled from fixed templates (no AI call, no new claim): the offer,
 * the service area, and asking for a message today. Empty unless both an offer and an area are saved.
 */
export function starterBriefs(brand: Pick<BrandContext, "offers" | "locations">, t: ReturnType<typeof createAdsTranslator>): StarterBrief[] {
  const offer = clean(brand.offers, (value) => !offerReadsAsRequest(value));
  const area = clean(brand.locations);
  if (!offer || !area) return [];
  const goalOffer = offer.slice(0, 180);
  const goalArea = area.slice(0, 120);
  return [
    { id: "offer", label: t("starters.offerLabel", { offer: offer.slice(0, 60) }), goal: t("starters.offerGoal", { offer: goalOffer }) },
    { id: "area", label: t("starters.areaLabel", { area: goalArea }), goal: t("starters.areaGoal", { area: goalArea, offer: goalOffer }) },
    { id: "today", label: t("starters.todayLabel"), goal: t("starters.todayGoal", { offer: goalOffer }) },
  ];
}
