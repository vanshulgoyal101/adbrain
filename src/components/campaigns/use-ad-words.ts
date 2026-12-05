"use client";

import { whatsappGreeting, whatsappLanguageFor } from "@/lib/campaign/whatsapp-greeting";
import { type Suggested } from "@/components/whatsapp-message-card";
import type { Business, Creative } from "@/lib/types";

export type AdWordsContext = {
  approved: Creative[];
  business: Business;
};

export function useAdWords(c: AdWordsContext) {
  const { approved, business } = c;
  const adsFor = (ids: Iterable<string>) => { const wanted = new Set(ids); return approved.filter((creative) => wanted.has(creative.id)); };
  const adWords = (ads: Creative[]) => ads.flatMap((creative) => [creative.headline ?? "", creative.primary_text ?? ""]);
  const adLanguages = (ads: Creative[]) => ads.map((creative) => { const stored = (creative.generation as { language?: unknown } | null)?.language; return typeof stored === "string" ? stored : null; });
  const adsLanguage = (ads: Creative[]) => whatsappLanguageFor(adWords(ads), adLanguages(ads));
  const suggestedMessages = (ads: Creative[]): Suggested => Object.fromEntries((["en", "hi", "hinglish", "pa"] as const).map((language) => {
    const text = whatsappGreeting(business, adWords(ads), [], adLanguages(ads), language);
    return [language, { greeting: text.greeting, prefill: text.autofill }];
  })) as Suggested;
  return { adLanguages, adsFor, adsLanguage, suggestedMessages };
}
