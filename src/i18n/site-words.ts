import { createTranslator } from "use-intl/core";
import en from "../../messages/en.json";
import type { Words } from "@/i18n/words";

/**
 * #3234: the signed-out pages' words (header, footer, homepage, example cycle). The page passes the language and the
 * `site` namespace; without it they read in English, as before.
 */
export type SiteWords = Words<"site">;

export function siteTranslator(words?: SiteWords) {
  return createTranslator({ locale: words?.locale ?? "en", messages: { site: words?.messages ?? en.site }, namespace: "site" });
}
