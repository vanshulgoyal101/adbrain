"use client";

import { ImageIcon } from "lucide-react";
import { Status } from "@/components/ui/status";
import { useNotices, useNoticeGroup } from "@/i18n/notices";
import { creativeThumbnailUrl } from "@/lib/creative/thumbnail";
import type { Creative } from "@/lib/types";
import { cn } from "@/lib/utils";

/** One strip (a phone) or grid (wide screens) of ad tiles; tapping one inspects it. */
export function AdList({ list, selectedId, boardImages, onInspect }: { list: Creative[]; selectedId: string | undefined; boardImages: boolean; onInspect: (id: string) => void }) {
  const tn = useNotices();
  const tx = useNoticeGroup("studioTexts");
  return (
    <ul className="flex snap-x gap-3 overflow-x-auto p-1 lg:grid lg:grid-cols-2">
      {list.map((creative) => {
        const statusLabel = creative.status === "approved" ? tx("approved") : tx("needsReview");
        return (
          <li key={creative.id} className="w-[calc(50%-0.375rem)] min-w-0 shrink-0 snap-start sm:w-40 lg:w-auto">
            <button
              type="button"
              aria-pressed={creative.id === selectedId}
              onClick={() => onInspect(creative.id)}
              data-product-event="creative.inspect"
              className={cn(
                "w-full overflow-hidden rounded-md border text-left",
                creative.id === selectedId
                  ? "border-primary ring-1 ring-primary"
                  : "border-slate-200 hover:border-slate-400",
              )}
            >
              <div className="flex aspect-square items-center justify-center bg-slate-100">
                {creative.image_url && boardImages ? (
                  <img
                    src={creativeThumbnailUrl(creative.image_url)}
                    alt=""
                    loading="lazy"
                    fetchPriority="low"
                    className="h-full w-full object-contain"
                    onError={(event) => {
                      if (creative.image_url && event.currentTarget.src !== creative.image_url) event.currentTarget.src = creative.image_url;
                    }}
                  />
                ) : (
                  <ImageIcon className="text-slate-400" />
                )}
              </div>
              <div className="p-3">
                <p className="line-clamp-2 min-h-10 text-sm font-medium text-slate-900">
                  {creative.headline || tn("studio.untitledAd")}
                </p>
                <Status tone={creative.status === "approved" ? "live" : "review"} className="mt-2 text-xs text-slate-600">
                  {statusLabel}
                </Status>
              </div>
            </button>
          </li>
        );
      })}
    </ul>
  );
}
