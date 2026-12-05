import { useEffect, type Dispatch, type SetStateAction } from "react";
import { BATCH_DEADLINE_MS } from "@/components/setup-ads/batch-requests";
import type { Creative } from "@/lib/types";

/** #1407 (QA 2): coming back to a batch that ended short; ask the batch what it expected and follow it while it runs. */
export function useReturnedBatch({ businessId, returnedBatch, initialAds, sample, setAds, setPicked, setFailedCount, setComing }: {
  businessId: string;
  returnedBatch: string | null;
  initialAds: Creative[];
  sample: boolean;
  setAds: Dispatch<SetStateAction<Creative[]>>;
  setPicked: Dispatch<SetStateAction<Set<string>>>;
  setFailedCount: (count: number) => void;
  setComing: (count: number) => void;
}) {
  useEffect(() => {
    if (!returnedBatch) return;
    let stopped = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const check = async () => {
      const response = await fetch(`/api/creatives/generate?businessId=${encodeURIComponent(businessId)}&generationId=${encodeURIComponent(returnedBatch)}`, {
        cache: "no-store", signal: AbortSignal.timeout(10_000),
      }).catch(() => null);
      if (stopped || !response?.ok) return;
      const result = await response.json().catch(() => null) as { status?: string; creatives?: Creative[]; expectedCount?: number } | null;
      const saved = result?.creatives ?? [];
      if (stopped || !result?.expectedCount || !saved.length) return;
      const arrived = saved.filter((ad) => !initialAds.some((have) => have.id === ad.id));
      setAds((previous) => [...previous, ...arrived.filter((ad) => !previous.some((have) => have.id === ad.id))]);
      if (sample && arrived.length) setPicked((current) => new Set([...current, ...arrived.map((ad) => ad.id)]));
      const missing = Math.max(0, result.expectedCount - saved.length);
      const first = Math.min(...saved.map((ad) => Date.parse(ad.created_at ?? "") || Date.now()));
      const ended = (result.status !== "processing" && result.status !== "partial") || Date.now() - first > BATCH_DEADLINE_MS;
      setFailedCount(ended ? missing : 0);
      setComing(ended ? 0 : missing);
      if (!ended && missing) timer = setTimeout(() => void check(), 15_000);
    };
    void check();
    return () => { stopped = true; clearTimeout(timer); };
  }, [businessId, returnedBatch, initialAds, sample, setAds, setPicked, setFailedCount, setComing]);
}
