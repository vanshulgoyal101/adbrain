"use client";

import type { ReactNode } from "react";
import { type CreateBatch } from "@/components/studio/batches";
import type { Creative } from "@/lib/types";
import { useNotices, useNoticesLocale } from "@/i18n/notices";
import { formatDate } from "@/lib/format";

/** Ads grouped by Create batch (#762): the newest batch is open, older ones fold, and the one holding the selection stays open. */
export function StudioBatchList({ batches, selectedId, renderAds }: {
  batches: CreateBatch[]; selectedId: string; renderAds: (items: Creative[]) => ReactNode;
}) {
  const tn = useNotices();
  const locale = useNoticesLocale();
  return <>
            {batches.map((batch, index) => {
              const list = renderAds(batch.items);
              const made = batch.made ? tn("studioTexts.madeOn", { date: formatDate(new Date(batch.made), new Date(), locale === "hi" ? "hi" : "en") }) : tn("studioTexts.earlierAds");
              const label = `${made} · ${tn("studioTexts.adCount", { count: batch.items.length })}`;
              return index === 0
                ? <div key={batch.key}><p suppressHydrationWarning className="px-1 pb-1 text-xs font-medium text-slate-500">{label}</p>{list}</div>
                : <details key={batch.key} open={batch.items.some((item) => item.id === selectedId) || undefined} className="border-t border-slate-200 pt-2">
                    <summary suppressHydrationWarning className="flex min-h-11 cursor-pointer items-center px-1 text-sm font-medium text-slate-700">{label}</summary>
                    {list}
                  </details>;
            })}
  </>;
}
