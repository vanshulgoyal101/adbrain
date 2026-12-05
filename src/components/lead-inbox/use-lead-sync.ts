"use client";

import { useEffect, useEffectEvent, useState } from "react";
import { checkLaterLine, throttleActive } from "@/lib/campaign/meta-wait";
import { readSyncTime, saveSyncTime } from "@/lib/campaign/campaigns-memory";
import type { useNotices } from "@/i18n/notices";
import type { enquiriesTranslator, Words } from "@/i18n/words";
import type { Lead } from "@/lib/types";

const LEADS_FRESH_MS = 15 * 60_000;

interface SyncInput {
  metaReady: boolean;
  syncStorageKey: string | null;
  metaWaitUntil: string | null;
  words?: Words<"enquiries">;
  t: ReturnType<typeof enquiriesTranslator>;
  tn: ReturnType<typeof useNotices>;
  refresh: () => void;
  setError: (message: string | null) => void;
}

/** The Meta check: one tap or a stale page runs it; it reports news (notice), trouble (warning) and when it last finished. */
export function useLeadSync({ metaReady, syncStorageKey, metaWaitUntil, words, t, tn, refresh, setError }: SyncInput) {
  const [syncing, setSyncing] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [warning, setWarning] = useState<string | null>(null);
  const [syncedAt, setSyncedAt] = useState<number | null>(null);
  const [syncId, setSyncId] = useState<string | null>(null);

  async function sync(tapped = false) {
    if (syncing) return;
    // #1838 (CPO #1870): Meta asked us to wait, so nothing is sent; a tap says when we'll check again.
    if (throttleActive(metaWaitUntil)) { if (tapped) setNotice(checkLaterLine(metaWaitUntil, words)); return; }
    setSyncing(true);
    setError(null);
    setNotice(null);
    setWarning(null);
    try {
      const res = await fetch("/api/leads/sync", syncId ? {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ syncId }),
      } : { method: "POST" });
      const data = (await res.json()) as {
        leads?: Lead[];
        imported?: number;
        failedForms?: { id: string; name: string }[];
        sync?: { id: string; state: "complete" | "partial"; hasMore: boolean };
        error?: string;
      };
      if ((!res.ok && !(res.status === 502 && data.sync?.hasMore)) || !Array.isArray(data.leads)) {
        setError(data.error ?? tn("enquiries.checkFailed"));
        return;
      }
      refresh();
      setSyncId(data.sync?.hasMore ? data.sync.id : null);
      if (data.failedForms?.length || data.sync?.state === "partial" || data.sync?.hasMore) {
        const soFar = t("sync.soFar", { count: data.imported ?? 0 });
        setWarning(data.failedForms?.length ? t("sync.unread", { forms: data.failedForms.map(form => form.name).join(", "), soFar }) :
          t(!res.ok ? "sync.noAnswer" : "sync.stillChecking", { soFar }));
        return;
      }
      if (data.sync?.state === "complete") {
        const at = Date.now();
        if (syncStorageKey) saveSyncTime(syncStorageKey, at);
        setSyncedAt(at);
      }
      // #1260: 'Updated just now' says a quiet check found nothing; only news gets a sentence.
      setNotice(
        data.imported ? tn("enquiries.imported", { count: data.imported }) : data.sync?.state === "complete" ? null : tn("enquiries.someUnchecked"),
      );
    } catch {
      setError(tn("enquiries.checkOffline"));
    } finally {
      setSyncing(false);
    }
  }

  const syncStaleLeads = useEffectEvent(() => { void sync(); });
  useEffect(() => {
    if (!metaReady || !syncStorageKey) return;
    const completedAt = readSyncTime(syncStorageKey);
    const age = Date.now() - completedAt;
    if (completedAt > 0 && age >= 0 && age < LEADS_FRESH_MS) return;
    const timer = window.setTimeout(syncStaleLeads, 0);
    return () => window.clearTimeout(timer);
  }, [metaReady, syncStorageKey]);

  return { syncing, notice, warning, syncedAt, syncId, sync };
}
