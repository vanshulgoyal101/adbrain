import type { LiveAd } from "@/components/create-progress";

/** One line at a time (#1251 CPO strings, `setup.ads.story` in messages/); a key per step, so #1320 can add option-specific words. */
export type Story = "reading" | "writing" | "checking" | "pictures" | "almost";

/** The furthest any ad has got; the story never goes backwards. */
export function storyFor(slots: LiveAd[] | null): Story {
  if (!slots) return "reading";
  if (slots.some((slot) => slot.creative || slot.stage === "ready")) return "almost";
  if (slots.some((slot) => slot.stage === "image")) return "pictures";
  if (slots.some((slot) => slot.stage === "checking" || slot.stage === "fixing")) return "checking";
  return "writing";
}
