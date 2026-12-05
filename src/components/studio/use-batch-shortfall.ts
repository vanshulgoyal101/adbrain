"use client";

import { useEffect, useState, type Dispatch, type SetStateAction } from "react";
import { BATCH_DEADLINE_MS } from "@/components/studio/batches";
import type { Shortfall } from "@/components/studio/shortfall-notice";
import type { Creative } from "@/lib/types";

/** #1261: while the newest batch may still be coming in, fetch what was saved and note how many are missing. */
export function useBatchShortfall(businessId: string, newestKey: string | null, generating: boolean, setItems: Dispatch<SetStateAction<Creative[]>>) {
  const [shortfall, setShortfall] = useState<Shortfall | null>(null);
  useEffect(() => {
    if (!newestKey || generating) return;
    let stopped = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const check = async () => {
      const response = await fetch(`/api/creatives/generate?businessId=${encodeURIComponent(businessId)}&generationId=${encodeURIComponent(newestKey)}`, {
        cache: "no-store", signal: AbortSignal.timeout(10_000),
      }).catch(() => null);
      if (stopped || !response?.ok) return;
      const result = await response.json().catch(() => null) as { status?: string; creatives?: Creative[]; expectedCount?: number } | null;
      const saved = result?.creatives ?? [];
      if (stopped || !result?.expectedCount || !saved.length) return;
      setItems((previous) => [...new Map([...previous, ...saved].map((creative) => [creative.id, creative])).values()]);
      if (saved.length >= result.expectedCount) { setShortfall(null); return; }
      // The route stops by 300 s; a batch whose first ad is older than that has ended, whatever its status says.
      const first = Math.min(...saved.map((creative) => Date.parse(creative.created_at ?? "") || Date.now()));
      const ended = result.status !== "processing" && result.status !== "partial" || Date.now() - first > BATCH_DEADLINE_MS;
      setShortfall({ brief: saved[0].brief ?? "", missing: result.expectedCount - saved.length, expected: result.expectedCount, ended });
      if (!ended) timer = setTimeout(() => void check(), 15_000);
    };
    void check();
    return () => { stopped = true; clearTimeout(timer); };
  }, [businessId, newestKey, generating, setItems]);
  return [shortfall, setShortfall] as const;
}
