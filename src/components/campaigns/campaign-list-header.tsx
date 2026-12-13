import { Loader2, MoreHorizontal, FileText, RefreshCw, Search } from "lucide-react";
import type { ComponentProps } from "react";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { WhatsAppReadyChecklist } from "@/components/whatsapp-ready";
import type { CampaignCard } from "@/components/campaigns/campaign-card";
import { ageText, type campaignsTranslator, verdictTranslator } from "@/i18n/words";
import { goneInMeta } from "@/lib/campaign/gone-in-meta";
import { campaignDestination } from "@/lib/campaign/outcomes";

type CardProps = ComponentProps<typeof CampaignCard>;

/** The "Your campaigns" heading, sync button and status line, WhatsApp checklist, and search/filter tools. */
export function CampaignListHeader({
  tc, businessId, metaReady, liveCount, syncing, syncError, syncDetails, lastSynced, notice, verdictWords, syncFromMeta,
  campaigns, results, whatsappSuppressed, showListTools, campaignQuery, setCampaignQuery, statusFilter, setStatusFilter,
}: {
  tc: ReturnType<typeof campaignsTranslator>;
  businessId: string;
  metaReady: boolean;
  liveCount: number;
  syncing: boolean;
  syncError: string | null;
  syncDetails: { notice: string; lines: string[] } | null;
  lastSynced: Date | null;
  notice: string | null;
  verdictWords: ComponentProps<typeof CampaignCard>["verdictWords"];
  syncFromMeta: () => void;
  campaigns: CardProps["campaigns"];
  results: CardProps["results"];
  whatsappSuppressed: boolean;
  showListTools: boolean;
  campaignQuery: string;
  setCampaignQuery: (value: string) => void;
  statusFilter: string;
  setStatusFilter: (value: string) => void;
}) {
  return (
    <>
        <div className="mb-3 flex flex-col items-start gap-3 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
          <h2 className="font-display text-lg font-semibold text-slate-900">
            {tc("header.title")}{" "}
            <span className="font-normal text-slate-400">
              ({liveCount})
            </span>
          </h2>
          {metaReady && (
            <div className="flex flex-wrap items-center gap-2">
              {liveCount > 0 && (
                <DropdownMenu>
                  <DropdownMenuTrigger aria-label={tc("header.listActions")}
                    className="inline-flex size-11 items-center justify-center rounded-md text-slate-700 hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary">
                    <MoreHorizontal className="h-5 w-5" aria-hidden="true" />
                  </DropdownMenuTrigger>
                  <DropdownMenuContent>
                    <DropdownMenuItem asChild>
                      <a href="/api/campaigns/report" download><FileText className="h-4 w-4" aria-hidden="true" /> {tc("header.exportReport")}</a>
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              )}
              <Button
                size="sm"
                variant="outline"
                className="min-w-28 whitespace-nowrap max-sm:h-11"
                onClick={() => syncFromMeta()}
                data-product-event="campaign.sync"
                disabled={syncing}
              >
                {syncing ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <RefreshCw className="h-4 w-4" />
                )}
                <span className="grid text-left"><span aria-hidden={syncing || undefined} className={syncing ? "invisible col-start-1 row-start-1" : "col-start-1 row-start-1"}>{tc("header.sync")}</span><span aria-hidden={!syncing || undefined} className={syncing ? "col-start-1 row-start-1" : "invisible col-start-1 row-start-1"}>{tc("header.syncing")}</span></span>
              </Button>
            </div>
          )}
        </div>
        {/* #1286: one line, always there (two lines' room on a phone), for sync news: a late answer never moves the list. */}
        {metaReady && <p data-sync-status aria-live="polite" className="-mt-1 mb-3 min-h-10 text-xs text-slate-500 sm:min-h-5">
          {syncError ? <span className="font-medium text-danger">{syncError}</span> : lastSynced && !syncing ? `${tc("header.synced", { age: ageText(verdictTranslator(verdictWords), lastSynced.toISOString()) })}${syncDetails && syncDetails.notice !== notice ? ` · ${syncDetails.notice}` : ""}` : null}
        </p>}
        {(() => {
          const ready = !whatsappSuppressed && campaigns.some((c) => !goneInMeta(c) && campaignDestination(c, results[c.id]) === "whatsapp");
          return ready && <div className="mb-4"><WhatsAppReadyChecklist businessId={businessId} /></div>;
        })()}
        {showListTools && <div className="mb-5 flex flex-wrap gap-2">
          <div className="flex min-w-0 flex-1 basis-40 items-center gap-2 rounded-md border border-slate-300 px-3"><Search size={16} className="shrink-0 text-slate-400" aria-hidden="true" /><input type="search" aria-label={tc("filters.search")} placeholder={tc("filters.search")} value={campaignQuery} onChange={event => setCampaignQuery(event.target.value)} className="h-[42px] w-full min-w-0 bg-transparent text-sm outline-none" /></div>
          <select aria-label={tc("filters.status")} value={statusFilter} onChange={event => setStatusFilter(event.target.value)} className="h-11 rounded-md border border-slate-300 bg-white px-3 text-sm">{(["all", "active", "paused", "draft", "completed"] as const).map(value => <option key={value} value={value}>{tc(`filters.${value}`)}</option>)}</select>
        </div>}
    </>
  );
}
