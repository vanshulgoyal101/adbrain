import { createTranslator } from "use-intl/core";
import en from "../../messages/en.json";
import type { BrandTrackingCopy } from "@/components/brand-tracking-card";
import type { WebsiteGoalCopy, WebsiteReviewDetails } from "@/components/campaign-destination";
import { formatDay } from "@/lib/format";
import type { Words } from "@/i18n/words";

export function websiteTrackingCopy(words?: Words<"websiteTracking">, timeZone?: string): {
  card: BrandTrackingCopy;
  goals: WebsiteGoalCopy;
  review: WebsiteReviewDetails["copy"];
  chat: { draftMismatch: string };
} {
  const t = createTranslator({
    locale: words?.locale ?? "en",
    messages: { websiteTracking: words?.messages ?? en.websiteTracking },
    namespace: "websiteTracking",
  });
  const language = words?.locale === "hi" ? "hi" : "en";
  return {
    card: {
      title: t("card.title"), intro: t("card.intro"), legend: t("card.legend"),
      noSource: t("card.noSource"), noSourceHelp: t("card.noSourceHelp"),
      unreadable: t("card.unreadable"), unreadableHelp: t("card.unreadableHelp"),
      choose: t("card.choose"), quiet: t("card.quiet"), missing: t("card.missing"),
      pixelUnavailable: t("card.pixelUnavailable"),
      unnamed: (n) => t("card.unnamed", { n }),
      leadCount: (n) => t("card.leadCount", { n }),
      purchaseCount: (n) => t("card.purchaseCount", { n }),
      window: (since, until) => t("card.window", {
        since: formatDay(since, language, timeZone) || since, until: formatDay(until, language, timeZone) || until,
      }),
      countsNote: t("card.countsNote"), checkAgain: t("card.checkAgain"),
      checking: t("card.checking"), refreshFailed: t("card.refreshFailed"),
      checkAccess: t("card.checkAccess"), eventsManager: t("card.eventsManager"),
    },
    goals: {
      legend: t("goals.legend"), visits: t("goals.visits"), leads: t("goals.leads"), sales: t("goals.sales"),
      needsTracking: t("goals.needsTracking"), unavailable: t("goals.unavailable"),
      noSource: t("card.noSource"), chooseTracking: t("card.choose"), unreadable: t("card.unreadable"),
      quiet: t("card.quiet"), missing: t("goals.missing"), finish: t("goals.finish"),
    },
    review: {
      goals: {
        visits: { label: t("goals.visits"), hint: t("review.visitsHint") },
        leads: { label: t("goals.leads"), hint: t("review.leadsHint") },
        sales: { label: t("goals.sales"), hint: t("review.salesHint") },
      },
      attributionLabel: t("review.attributionLabel"), attributionHelp: t("review.attributionHelp"),
      attributionUnavailable: t("review.attributionUnavailable"),
    },
    chat: { draftMismatch: t("chat.draftMismatch") },
  };
}
