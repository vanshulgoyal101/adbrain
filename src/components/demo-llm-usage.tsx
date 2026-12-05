import { Coins } from "lucide-react";
import type { LLMUsageSummary } from "@/lib/llm/persist";
import { formatNumber } from "@/lib/format";
import { siteTranslator, type SiteWords } from "@/i18n/site-words";

export function DemoLlmUsage({ usage, words }: { usage: LLMUsageSummary; words?: SiteWords }) {
  const t = siteTranslator(words);
  return (
    <aside
      aria-label={t("demoUsage.label")}
      className="mb-4 flex flex-wrap items-center gap-x-5 gap-y-2 border border-slate-200 bg-white px-4 py-3 text-xs text-slate-500"
    >
      <span className="flex items-center gap-2 font-medium text-slate-700">
        <Coins className="h-3.5 w-3.5 text-amber-600" />
        {t("demoUsage.title")}
      </span>
      <span>
        <strong className="font-semibold text-slate-950">
          ${usage.estimatedCostUsd.toFixed(4)}
        </strong>{" "}
        {t("demoUsage.estimated")}
      </span>
      <span>{t("demoUsage.calls", { n: usage.calls })}</span>
      <span>{t("demoUsage.tokens", { n: formatNumber(usage.totalTokens) })}</span>
      {usage.provider && (
        <span className="ml-auto text-slate-400">
          {usage.provider} / {usage.model}
        </span>
      )}
    </aside>
  );
}