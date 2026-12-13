"use client";

import Link from "next/link";
import { Download, Megaphone } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { useNotices } from "@/i18n/notices";

/** The "Ads (n)" row: export the approved ads or start a campaign from them. */
export function AdsHeader({ shown, approvedIds, exporting, onExport }: { shown: number; approvedIds: string[]; exporting: boolean; onExport: () => void }) {
  const approvedCount = approvedIds.length;
  const tn = useNotices();
  return (
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-display text-lg font-semibold text-slate-900">
          {tn("studioTexts.adsTitle")}{" "}
          <span className="font-normal text-slate-400">({shown})</span>
        </h2>
        {/* #847: one row on a phone, so the first ad starts higher; Export is an icon there. */}
        <div className="flex items-center gap-1 sm:gap-2">
          <Button
            variant="ghost"
            size="sm"
            className="h-11 w-11 px-0 sm:h-9 sm:w-auto sm:px-3"
            title={tn("studioTexts.exportApproved", { count: approvedCount })}
            onClick={onExport}
            data-product-event="creative.download"
            disabled={approvedCount === 0 || exporting}
          >
            {exporting ? <Spinner /> : <Download className="h-4 w-4" />}
            <span className="sr-only sm:not-sr-only">{tn("studioTexts.exportApproved", { count: approvedCount })}</span>
          </Button>
          {approvedCount > 0 ? (
            <Link
              href={`/campaigns?new=1&creatives=${approvedIds.join(",")}`}
              className="inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-md bg-primary px-3 text-sm sm:min-h-10 sm:px-4 font-medium text-primary-foreground transition-colors hover:bg-primary-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
            >
              <Megaphone className="h-4 w-4" aria-hidden="true" />
              {tn("studioTexts.createCampaign", { count: approvedCount })}
            </Link>
          ) : (
            <Button size="sm" disabled>
              <Megaphone className="h-4 w-4" aria-hidden="true" />
              {tn("studioTexts.createCampaign", { count: 0 })}
            </Button>
          )}
        </div>
      </div>
  );
}
