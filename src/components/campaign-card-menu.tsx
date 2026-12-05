import { ExternalLink, IndianRupee, Loader2, MessageCircle, MoreHorizontal, Pencil, Trash2, Users } from "lucide-react";
import { CampaignEnquiryDeleteItem } from "@/components/enquiry-erasure";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import type { useConfirm } from "@/components/ui/confirm-dialog";
import { reviewableCampaign } from "@/lib/campaign/activation";
import { campaignWhatsAppSummary } from "@/lib/campaign/results-summary";
import type { campaignsTranslator } from "@/i18n/words";
import type { Campaign, CampaignResult } from "@/lib/types";

/** The ⋯ menu on a campaign card: share, open in Ads Manager, edit audience, budget or ad words, delete. */
export function CampaignCardMenu({ c, r, adsHref, deleting, budgetEditable, tc, askConfirm, onEditAudience, onEditBudget, onEditAd, onDelete, onError, onNotice }: {
  c: Campaign;
  r: CampaignResult | undefined;
  adsHref: string;
  deleting: boolean;
  budgetEditable: boolean;
  tc: ReturnType<typeof campaignsTranslator>;
  askConfirm: ReturnType<typeof useConfirm>[0];
  onEditAudience: () => void;
  onEditBudget: () => void;
  onEditAd: () => void;
  onDelete: () => void;
  onError: (error: { id: string; message: string } | null) => void;
  onNotice: (notice: { id: string; message: string }) => void;
}) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        aria-label={tc("card.moreActions", { name: c.name ?? tc("card.thisCampaign") })}
        disabled={deleting}
        className="inline-flex size-11 items-center justify-center rounded-md text-slate-700 hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:opacity-50"
      >
        {deleting ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <MoreHorizontal className="h-5 w-5" aria-hidden="true" />}
      </DropdownMenuTrigger>
      <DropdownMenuContent>
        {r && (
          <DropdownMenuItem asChild>
            <a href={`https://wa.me/?text=${encodeURIComponent(campaignWhatsAppSummary(c, r))}`} target="_blank" rel="noopener noreferrer" data-product-event="campaign.share_results">
              <MessageCircle className="h-4 w-4" aria-hidden="true" /> {tc("card.share")}
            </a>
          </DropdownMenuItem>
        )}
        {c.meta_campaign_id && (
          <DropdownMenuItem asChild>
            <a href={adsHref} target="_blank" rel="noopener noreferrer">
              <ExternalLink className="h-4 w-4" aria-hidden="true" /> {tc("card.openAdsManager")}
            </a>
          </DropdownMenuItem>
        )}
        {c.meta_campaign_id && (c.status === "paused" || c.status === "active") && reviewableCampaign(c) && (
          <DropdownMenuItem data-product-event="campaign.edit_audience" onSelect={() => onEditAudience()}>
            <Users className="h-4 w-4" aria-hidden="true" /> {tc("card.editAudience")}
          </DropdownMenuItem>
        )}
        {budgetEditable && (
          <DropdownMenuItem data-product-event="campaign.edit_budget" onSelect={() => onEditBudget()}>
            <IndianRupee className="h-4 w-4" aria-hidden="true" /> {tc("card.editBudget")}
          </DropdownMenuItem>
        )}
        {c.meta_campaign_id && (c.status === "paused" || c.status === "active") && reviewableCampaign(c) && (c.meta_ad_ids?.length ?? 0) > 0 && (
          <DropdownMenuItem data-product-event="campaign.edit_ad" onSelect={() => onEditAd()}>
            <Pencil className="h-4 w-4" aria-hidden="true" /> {tc("card.editAdWords")}
          </DropdownMenuItem>
        )}
        {c.meta_campaign_id && <DropdownMenuSeparator />}
        {c.status !== "draft" && <CampaignEnquiryDeleteItem campaign={c} askConfirm={askConfirm} onError={onError} onNotice={onNotice} />}
        <DropdownMenuItem variant="danger" onSelect={() => onDelete()}>
          <Trash2 className="h-4 w-4" aria-hidden="true" /> {tc("card.delete")}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
