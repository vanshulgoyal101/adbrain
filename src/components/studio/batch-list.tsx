"use client";

import type { ReactNode } from "react";
import { formatBatchDate, type CreateBatch } from "@/components/studio/batches";
import type { Creative } from "@/lib/types";

/** Ads grouped by Create batch (#762): the newest batch is open, older ones fold, and the one holding the selection stays open. */
export function StudioBatchList({ batches, selectedId, renderAds }: {
  batches: CreateBatch[]; selectedId: string; renderAds: (items: Creative[]) => ReactNode;
}) {
  return <>
            {batches.map((batch, index) => {
              const list = renderAds(batch.items);
              const label = `${batch.made ? `Made ${formatBatchDate(batch.made)}` : "Earlier ads"} · ${batch.items.length} ${batch.items.length === 1 ? "ad" : "ads"}`;
              return index === 0
                ? <div key={batch.key}><p suppressHydrationWarning className="px-1 pb-1 text-xs font-medium text-slate-500">{label}</p>{list}</div>
                : <details key={batch.key} open={batch.items.some((item) => item.id === selectedId) || undefined} className="border-t border-slate-200 pt-2">
                    <summary suppressHydrationWarning className="flex min-h-11 cursor-pointer items-center px-1 text-sm font-medium text-slate-700">{label}</summary>
                    {list}
                  </details>;
            })}
  </>;
}
