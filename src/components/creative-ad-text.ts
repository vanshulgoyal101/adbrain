import { savedCreativeDescription } from "@/lib/creative/concept";
import type { Creative } from "@/lib/types";

/** The text an ad shows: saved, or the owner's unsaved draft while editing (#387). */
export type AdText = { headline: string; primary_text: string; description: string; cta: string };

export function savedAdText(creative: Creative): AdText {
  return {
    headline: creative.headline ?? "",
    primary_text: creative.primary_text ?? "",
    description: savedCreativeDescription(creative.generation) ?? "",
    cta: creative.cta ?? "",
  };
}

export function sameAdText(a: AdText, b: AdText): boolean {
  return a.headline === b.headline && a.primary_text === b.primary_text && a.description === b.description && a.cta === b.cta;
}
