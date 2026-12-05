"use client";

import type { Dispatch, SetStateAction } from "react";
import type { Campaign, CampaignResult } from "@/lib/types";
import { useEffect, useRef, useState } from "react";
import { useMounted } from "@/lib/use-mounted";
import { refreshIfStale, staleCampaignIds } from "@/lib/campaign/results-freshness";

export type StaleRefreshContext = {
  campaigns: Campaign[];
  results: { [x: string]: CampaignResult; };
  setResults: (update: SetStateAction<Record<string, CampaignResult>>) => void;
  setEndedHere: (value: SetStateAction<ReadonlySet<string>>) => void;
  setCampaigns: Dispatch<SetStateAction<Campaign[]>>;
};

export function useStaleResultsRefresh(c: StaleRefreshContext) {
  const { campaigns, results, setResults, setEndedHere, setCampaigns } = c;
  const [summaries, setSummaries] = useState<Record<string, string>>({});
  // #1003: stale live results refresh quietly on open, once per campaign per visit, one at a time.
  const [updatingIds, setUpdatingIds] = useState<string[]>([]);
  const backgroundTried = useRef(new Set<string>());
  const mounted = useMounted();
  useEffect(() => {
    const ids = staleCampaignIds(campaigns, results).filter((id) => !backgroundTried.current.has(id));
    if (!ids.length) return;
    for (const id of ids) backgroundTried.current.add(id);
    void (async () => {
      for (const id of ids) {
        setUpdatingIds((list) => [...list, id]);
        const data = await refreshIfStale(id);
        if (data?.result) setResults((previous) => ({ ...previous, [id]: data.result! }));
        if (data?.summary) setSummaries((previous) => ({ ...previous, [id]: data.summary! }));
        if (data?.gone && data.campaign) setEndedHere((ids) => new Set(ids).add(id));
        // #721 deleted, #1903 paused or budget changed in Meta Ads Manager: the route returns the updated row.
        if (data?.campaign) setCampaigns((list) => list.map((item) => (item.id === id ? data.campaign! : item)));
        setUpdatingIds((list) => list.filter((item) => item !== id));
      }
    })();
  }, [campaigns, results, setCampaigns, setResults]);
  return { setSummaries, summaries, mounted, updatingIds };
}
