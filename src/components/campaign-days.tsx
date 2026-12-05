"use client";

import { useState } from "react";
import { ChevronRight, Loader2 } from "lucide-react";
import type { CampaignDay, WeekComparison } from "@/lib/campaign/last-seven-days";
import { resultNounKey } from "@/lib/campaign/verdict";
import { formatDay, formatMoney, formatNumber } from "@/lib/format";
import { ageText, verdictTranslator, type Words } from "@/i18n/words";

type Loaded = { days: CampaignDay[]; comparison: WeekComparison | null; syncedAt: string | null };

/**
 * #3317: the last 7 days of a campaign as a plain table: the day, what was spent and the results, zero days included and
 * today marked as partial. Loads the stored figures the first time it opens; no chart, no Meta call.
 */
export function CampaignDays({ campaignId, destination, websiteGoal, words }: {
  campaignId: string; destination?: string | null; websiteGoal?: "leads" | "sales";
  /** The owner's language (`verdict` namespace); English without. */
  words?: Words<"verdict">;
}) {
  const t = verdictTranslator(words);
  const language = words?.locale === "hi" ? "hi" : "en";
  const [state, setState] = useState<"idle" | "loading" | "error" | Loaded>("idle");
  const nouns = t(resultNounKey(destination, websiteGoal), { n: 2 });

  async function load() {
    if (state !== "idle" && state !== "error") return;
    setState("loading");
    try {
      const response = await fetch(`/api/campaigns/${campaignId}/days`);
      const data = await response.json() as { days?: CampaignDay[]; comparison?: WeekComparison | null; syncedAt?: string | null };
      if (!response.ok || !Array.isArray(data.days)) throw new Error("unavailable");
      setState({ days: data.days, comparison: data.comparison ?? null, syncedAt: data.syncedAt ?? null });
    } catch {
      setState("error");
    }
  }

  const loaded = typeof state === "object" ? state : null;
  const empty = loaded ? loaded.days.every((day) => day.spend === 0 && day.results === 0) : false;

  return (
    <details className="group border-t border-slate-200 pt-2 text-sm" onToggle={(event) => { if ((event.currentTarget as HTMLDetailsElement).open) void load(); }}>
      <summary className="flex min-h-11 w-fit cursor-pointer list-none items-center gap-2 py-2 font-medium text-slate-900 [&::-webkit-details-marker]:hidden">
        <ChevronRight size={16} aria-hidden="true" className="transition-transform group-open:rotate-90" />
        <span>{t("days.title")}</span>
      </summary>
      <div className="pb-1 pl-6">
        {state === "loading" && <p className="flex min-h-11 items-center gap-2 text-slate-500"><Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />{t("days.loading")}</p>}
        {state === "error" && <p role="alert" className="text-danger">{t("days.loadFailed")} <button type="button" className="min-h-11 underline" onClick={() => void load()}>{t("days.tryAgain")}</button></p>}
        {loaded && (empty ? (
          <p className="text-slate-500">{t("days.none")}</p>
        ) : (
          <>
          {loaded.comparison && (
            <p className="pb-2 text-slate-900">
              {t("days.compare", {
                spend: formatMoney(Math.round(loaded.comparison.thisWeek.spend)), results: loaded.comparison.thisWeek.results, nouns,
                lastSpend: formatMoney(Math.round(loaded.comparison.lastWeek.spend)), lastResults: loaded.comparison.lastWeek.results,
                direction: t(`days.${loaded.comparison.direction}`),
              })}
            </p>
          )}
          <table className="w-full max-w-md border-collapse text-left tabular-nums">
            <caption className="sr-only">{t("days.caption", { nouns })}</caption>
            <thead>
              <tr className="text-xs text-slate-500">
                <th scope="col" className="py-1 pr-3 font-medium">{t("days.day")}</th>
                <th scope="col" className="py-1 pr-3 text-right font-medium">{t("days.spend")}</th>
                <th scope="col" className="py-1 text-right font-medium">{t("days.results", { nouns })}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {[...loaded.days].reverse().map((day) => {
                const date = formatDay(`${day.day}T12:00:00+05:30`, language);
                return (
                  <tr key={day.day} className="min-h-11">
                    <th scope="row" className="py-2.5 pr-3 font-normal text-slate-900">{day.today ? t("days.today", { date }) : date}</th>
                    <td className="py-2.5 pr-3 text-right text-slate-700">{formatMoney(day.spend)}</td>
                    <td className="py-2.5 text-right text-slate-700">{formatNumber(day.results)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          </>
        ))}
        {loaded?.syncedAt && !empty && <p className="pt-2 text-xs text-slate-500">{t("days.updated", { age: ageText(t, loaded.syncedAt) })}</p>}
      </div>
    </details>
  );
}
