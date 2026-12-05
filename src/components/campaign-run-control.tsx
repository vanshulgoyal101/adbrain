"use client";

import { ExternalLink, Loader2, Pause, Play } from "lucide-react";
import { Button } from "@/components/ui/button";

/** #2986: the card's pause / resume control (#662, #1560, #1903), moved out of campaigns.tsx unchanged. */
export function CampaignRunControl({ status, onMetaCampaign, resumeElsewhere, pausedInMeta, adsHref, busy, labels, onToggle }: {
  status: string;
  onMetaCampaign: boolean;
  resumeElsewhere: boolean;
  pausedInMeta: boolean;
  adsHref: string;
  busy: boolean;
  labels: { resumeOnlyOwn: string; resumeInAdsManager: string; pause: string; resume: string };
  onToggle: () => void;
}) {
  if (resumeElsewhere) {
    return (
      <a href={adsHref} target="_blank" rel="noopener noreferrer" title={pausedInMeta ? undefined : labels.resumeOnlyOwn}
        className="inline-flex h-11 shrink-0 items-center justify-center gap-2 rounded-md border border-slate-300 bg-white px-4 text-sm font-medium text-slate-900 hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary">
        <ExternalLink className="h-4 w-4" aria-hidden="true" />
        {labels.resumeInAdsManager}
      </a>
    );
  }
  // #1560: while a new audience waits, the strip's Use/Cancel are the way on; Pause always stays.
  if (!onMetaCampaign || (status !== "active" && status !== "paused")) return null;
  return (
    <Button variant="outline" data-product-event={status === "active" ? "campaign.pause" : "campaign.review"} onClick={onToggle} disabled={busy}>
      {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : status === "active" ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
      {status === "active" ? labels.pause : labels.resume}
    </Button>
  );
}
