import { useEffect, useEffectEvent, useRef, useState } from "react";
import type { Words } from "@/i18n/words";
import { campaignsTranslator } from "@/i18n/words";
import { readSyncTime, saveSyncTime } from "@/lib/campaign/campaigns-memory";
import { skippedCampaignLines, type SkippedCampaign } from "@/lib/campaign/sync-skips";
import type { Campaign } from "@/lib/types";

const CAMPAIGNS_FRESH_MS = 15 * 60_000;

/** Syncs the campaign list from Meta, on demand and once when the saved list is older than 15 minutes. */
export function useCampaignSync({
  tc, campaignWords, scope, adAccountId, metaReady, clearErrors, replaceCampaignPage, setNotice,
}: {
  tc: ReturnType<typeof campaignsTranslator>;
  campaignWords?: Words<"campaigns">;
  scope: string;
  adAccountId: string;
  metaReady: boolean;
  clearErrors: () => void;
  replaceCampaignPage: (campaigns: Campaign[], cursor: string | null) => void;
  setNotice: (notice: string | null) => void;
}) {
  const [syncError, setSyncError] = useState<string | null>(null);
  const [syncDetails, setSyncDetails] = useState<{ notice: string; lines: string[] } | null>(null);
  const [syncing, setSyncing] = useState(false);
  const [lastSynced, setLastSynced] = useState<Date | null>(null);
  const syncStorageKey = `campaign-sync:${scope}:${adAccountId}`;
  const syncCursorRef = useRef<string | null>(null);
  const syncSkippedRef = useRef<{ count: number; named: SkippedCampaign[] }>({ count: 0, named: [] });

  async function syncFromMeta(background = false) {
    setSyncing(true);
    clearErrors();
    setSyncError(null);
    try {
      const cursor = syncCursorRef.current;
      const res = await fetch(`/api/campaigns/sync${cursor ? `?after=${encodeURIComponent(cursor)}` : ""}`, { method: "POST" });
      const data = (await res.json().catch(() => ({}))) as {
        campaigns?: Campaign[];
        error?: string;
        nextCursor?: string | null;
        pageCursor?: string | null;
        skipped?: number;
        skippedCampaigns?: SkippedCampaign[];
      };
      if (res.ok && Array.isArray(data.campaigns)) {
        replaceCampaignPage(data.campaigns, data.pageCursor ?? null);
        const before = cursor ? syncSkippedRef.current : { count: 0, named: [] };
        syncSkippedRef.current = { count: before.count + (data.skipped ?? 0), named: [...before.named, ...(data.skippedCampaigns ?? [])] };
        syncCursorRef.current = data.nextCursor ?? null;
        if (!data.nextCursor) {
          const completedAt = new Date();
          setLastSynced(completedAt);
          saveSyncTime(syncStorageKey, completedAt.getTime());
        }
        const { count: skippedCount, named } = syncSkippedRef.current;
        // #847: an automatic sync that finished with nothing to report stays quiet, so the list doesn't jump on load.
        if (!background || data.nextCursor) { const text = `${tc(data.nextCursor ? "sync.more" : "sync.done")}${skippedCount ? ` ${tc("sync.unchangedCount", { n: skippedCount })}` : ""}`; setNotice(text); setSyncDetails(skippedCount ? { notice: text, lines: skippedCampaignLines(named, skippedCount, campaignWords) } : null); } else setSyncDetails(skippedCount ? { notice: tc("sync.unchangedCount", { n: skippedCount }), lines: [] } : null);
      } else {
        setSyncError(data.error ?? tc("sync.failed"));
      }
    } catch {
      setSyncError(tc("sync.offline"));
    } finally {
      setSyncing(false);
    }
  }

  const syncStaleCampaigns = useEffectEvent(() => { void syncFromMeta(true); });
  useEffect(() => {
    if (!metaReady) return;
    const completedAt = readSyncTime(syncStorageKey);
    const age = Date.now() - completedAt;
    if (completedAt > 0 && age >= 0 && age < CAMPAIGNS_FRESH_MS) return;
    const timer = window.setTimeout(syncStaleCampaigns, 0);
    return () => window.clearTimeout(timer);
  }, [metaReady, syncStorageKey]);

  return { syncFromMeta, syncing, syncError, syncDetails, lastSynced };
}
