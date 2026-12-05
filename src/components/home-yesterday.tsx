import { translator, type AppLocale } from "@/i18n/locale";
import { formatMoney } from "@/lib/format";
import type { YesterdaySummary } from "@/lib/home/yesterday";

/** #701: yesterday (IST) in one sentence on Home. */
export function HomeYesterday({ summary, locale = "en" }: { summary: YesterdaySummary; locale?: AppLocale }) {
  const t = translator(locale, "home");
  const each = summary.each === null ? t("yesterdayNoneYet") : t("yesterdayEach", { amount: formatMoney(Math.round(summary.each)) });
  return (
    <p className="text-sm text-slate-700">
      {t("yesterdayLine", { spend: formatMoney(Math.round(summary.spend)), enquiries: summary.enquiries, each })}
    </p>
  );
}
