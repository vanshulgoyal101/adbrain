import { dailyResultsParams, istYesterday } from "@/lib/alerts/daily-results";
import type { AlertLanguage } from "@/lib/alerts/sender";
import { translator } from "@/i18n/locale";
import type { AdResult } from "@/lib/meta/insights";

/** #3296: a clearly marked example day (not the owner's figures) run through the sender's own function. */
const EXAMPLE_AD: AdResult = {
  adId: "0", name: "Weekend offer", effectiveStatus: "ACTIVE", creativeId: null, delivered: true, impressions: 2400, clicks: 96,
  spend: 450, results: 5, costPerResult: 90, whatsappOpens: 12, replaced: false,
};

/** The example's inputs, for `dailyResultsParams`: the line sent in the morning is built from exactly these. */
export function exampleDailyResults(now: Date, language: AlertLanguage) {
  return {
    businessName: translator(language, "alerts")("exampleBusiness"),
    // Tomorrow's 9 am line reports today (IST).
    day: istYesterday(new Date(now.getTime() + 86_400_000)),
    campaigns: [{ whatsapp: true, ads: [EXAMPLE_AD] }],
  };
}

/** The daily results line as the owner will read it, from the sender's parameters; one sentence in `language`. */
export function dailyResultsPreview(now: Date, language: AlertLanguage): string {
  const params = dailyResultsParams(exampleDailyResults(now, language), language);
  if (!params) return "";
  const [business, date, spent, enquiries, each, best] = params;
  const t = translator(language, "alerts");
  return t("dailyLine", { business, date, spent, people: t("person", { n: enquiries, count: Number(enquiries) }), each, best });
}
