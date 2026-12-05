import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { verdictTranslator, type Words } from "@/i18n/words";
import type { Campaign } from "@/lib/types";

/** #1226: a launched campaign that is paused, or ended with no results card to carry the verdict's own button. */
export function offersRunAgain(campaign: Pick<Campaign, "status" | "meta_campaign_id">, hasResults: boolean): boolean {
  if (!campaign.meta_campaign_id) return false;
  return campaign.status === "paused" || (campaign.status === "completed" && !hasResults);
}

/** Copies the campaign into a new draft on the page; the old campaign and Meta are not touched. */
export function RunAgainButton({ onRunAgain, busy = false, words }: { onRunAgain: () => void; busy?: boolean; words?: Words<"verdict"> }) {
  const t = verdictTranslator(words);
  return (
    <Button size="sm" variant="outline" onClick={onRunAgain} disabled={busy}>
      {busy && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}{t("card.runAgain")}
    </Button>
  );
}
