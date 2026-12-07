import { createAdsTranslator } from "@/i18n/words";
import type { BrandContext } from "@/lib/templates/ads";

type Translator = ReturnType<typeof createAdsTranslator>;

export interface CreativeRecommendation {
  id: string;
  label: string;
  prompt: string;
}

// An offer that reads as an instruction to us ("create christmas ad") is a stray brief, not a fact to echo.
const INSTRUCTION = /^\s*(create|make|generate|design|write|build|produce|give me|promote|feature)\b/i;

function words(value: string): Set<string> {
  return new Set(value.toLocaleLowerCase().match(/[\p{L}\p{N}]{3,}/gu) ?? []);
}

/**
 * Starting goals the owner taps into their goal box, in their own plain words (#1153: not instructions for
 * the model). The "only supplied facts, no new terms" guard lives server-side, in the concept prompt and
 * its claim check, so a tapped goal can't add a claim either way.
 */
export function creativeRecommendations(brand: BrandContext, goal = "", recentGoals: string[] = [], t: Translator = createAdsTranslator()): CreativeRecommendation[] {
  const current = goal.trim();
  const candidates: (CreativeRecommendation & { category: string; score: number })[] = [];
  const add = (category: string, label: string, direction: string, score: number) => {
    const prompt = current ? `${current.slice(0, 320)}\n\n${direction}` : direction;
    const terms = words(direction);
    const relevance = [...words(current)].filter((word) => terms.has(word)).length;
    const repetition = recentGoals.reduce((total, previous) => total + [...words(previous)].filter((word) => terms.has(word)).length, 0);
    candidates.push({ id: `${category}-${candidates.length}`, category, label: label.slice(0, 100), prompt: prompt.slice(0, 500), score: score + relevance * 2 - repetition });
  };
  for (const offer of (brand.offers ?? []).slice(0, 3)) {
    if (offer.trim() && !INSTRUCTION.test(offer) && !current.toLowerCase().includes(offer.toLowerCase())) add("offer", t("suggest.offerLabel", { offer }), t("suggest.offerGoal", { offer: offer.slice(0, 180).replace(/[.!\s]+$/, "") }), 6);
  }
  for (const benefit of (brand.usps ?? []).slice(0, 3)) {
    if (benefit.trim() && !current.toLowerCase().includes(benefit.toLowerCase())) add("benefit", t("suggest.benefitLabel", { benefit }), t("suggest.benefitGoal", { benefit: benefit.slice(0, 180).replace(/[.!\s]+$/, "") }), 5);
  }
  if (brand.target_audience?.trim() && !current.includes(brand.target_audience)) add("audience", t("suggest.audienceLabel", { audience: brand.target_audience }), t("suggest.audienceGoal", { audience: brand.target_audience.slice(0, 180).replace(/[.!\s]+$/, "") }), 4);
  for (const location of (brand.locations ?? []).slice(0, 2)) {
    if (location.trim() && !current.toLowerCase().includes(location.toLowerCase())) add("location", t("suggest.locationLabel", { location }), t("suggest.locationGoal", { location: location.slice(0, 120) }), 3);
  }
  add("visual", current ? t("suggest.visualFocusLabel") : t("suggest.visualLabel"), t("suggest.visualGoal"), 2);
  add("enquiry", t("suggest.enquiryLabel"), t("suggest.enquiryGoal"), 1);
  add("introduction", t("suggest.introductionLabel"), t("suggest.introductionGoal", { name: brand.name }), 0);
  const categories = new Set<string>();
  return candidates.sort((left, right) => right.score - left.score).filter((candidate) => {
    if (categories.has(candidate.category)) return false;
    categories.add(candidate.category);
    return true;
  }).slice(0, 3).map(({ id, label, prompt }) => ({ id, label, prompt }));
}

export function creativeFollowUps(t: Translator = createAdsTranslator()): CreativeRecommendation[] {
  // #1153: these fill the goal box too, so they are the owner's words; the brief and claim check keep the facts.
  return (["scene", "hook", "tone"] as const).map((id) => ({ id, label: t(`followUp.${id}Label`), prompt: t(`followUp.${id}Goal`) }));
}

/**
 * #858: the Brand already answers what the interview would ask (an offer or proof point, an area, a
 * phone), so a suggestion chip's brief can go straight to Generate.
 */
export function hasCreateFacts(brand: Pick<BrandContext, "offers" | "usps" | "locations" | "phone">): boolean {
  const any = (values?: string[] | null) => (values ?? []).some((value) => value.trim());
  return (any(brand.offers) || any(brand.usps)) && any(brand.locations) && Boolean(brand.phone?.trim());
}
