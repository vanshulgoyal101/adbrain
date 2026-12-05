import Link from "next/link";
import { translator, type AppLocale } from "@/i18n/locale";
import type { NeedsYouItem } from "@/lib/home/needs-you";

/** #3334: up to three things that need the owner today, each with the screen that fixes it. Nothing when all is well. */
export function HomeNeedsYou({ items, locale = "en" }: { items: readonly NeedsYouItem[]; locale?: AppLocale }) {
  if (items.length === 0) return null;
  const t = translator(locale, "home");
  const link = "inline-flex min-h-11 shrink-0 items-center font-medium text-blue-700 hover:underline";
  return (
    <section aria-labelledby="needs-you-title" className="rounded-lg border border-slate-200 bg-white p-4">
      <h2 id="needs-you-title" className="text-base font-semibold text-slate-900">{t("needsTitle")}</h2>
      <ul className="mt-2 divide-y divide-slate-100">
        {items.map((item) => {
          const key = item.kind === "waiting" ? "waiting" : item.kind === "stalled" ? item.campaignId : item.problem.kind;
          const text = item.kind === "waiting" ? t("needsWaiting", { count: item.count })
            : item.kind === "stalled" ? t("needsStalled", { name: item.name || t("needsUnnamed") })
              : locale === "hi" ? item.problem.hi : item.problem.en;
          const action = item.kind === "waiting" ? t("needsWaitingAction") : item.kind === "stalled" ? t("needsStalledAction") : t("needsProblemAction");
          return (
            <li key={key} className="flex flex-col items-start gap-1 py-2 sm:flex-row sm:items-center sm:justify-between sm:gap-3">
              <p className="text-sm text-slate-800">{text}</p>
              {item.kind === "meta_problem" && item.href.startsWith("http")
                ? <a href={item.href} target="_blank" rel="noopener noreferrer" className={link}>{action}</a>
                : <Link href={item.href} className={link}>{action}</Link>}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
