import type { Dispatch, SetStateAction } from "react";
import { EditAdDialog } from "@/components/edit-ad-dialog";
import { EditAudienceDialog } from "@/components/edit-audience-dialog";
import { EditBudgetDialog } from "@/components/edit-budget-dialog";
import type { Words } from "@/i18n/words";
import { applyBudget, type budgetFormStart } from "@/lib/campaign/budget-edit-form";
import { preparedAudienceForm, withPreparedAudienceForm } from "@/lib/campaign/editor-targeting";
import type { Business, Campaign, Creative, Json } from "@/lib/types";

export type BudgetEdit = { campaign: Campaign; start: NonNullable<ReturnType<typeof budgetFormStart>> };

/** The audience, budget and ad editors a campaign card opens; each saves through its own route and mirrors the change into the list. */
export function CampaignEditDialogs({
  business, approved, campaignWords, audienceEdit, setAudienceEdit, budgetEdit, setBudgetEdit, adEdit, setAdEdit, adEditHint, setAdEditHint,
  setCampaigns, setCardNotice,
}: {
  business: Business;
  approved: Creative[];
  campaignWords?: Words<"campaigns">;
  audienceEdit: Campaign | null;
  setAudienceEdit: (campaign: Campaign | null) => void;
  budgetEdit: BudgetEdit | null;
  setBudgetEdit: (edit: BudgetEdit | null) => void;
  adEdit: Campaign | null;
  setAdEdit: (campaign: Campaign | null) => void;
  adEditHint: string | undefined;
  setAdEditHint: (hint: string | undefined) => void;
  setCampaigns: Dispatch<SetStateAction<Campaign[]>>;
  setCardNotice: (notice: { id: string; message: string } | null) => void;
}) {
  return (
    <>
    {audienceEdit && (
      <EditAudienceDialog
        campaignId={audienceEdit.id}
        campaignName={audienceEdit.name ?? `${business.name} — ${audienceEdit.objective}`}
        running={audienceEdit.status === "active"} prepared={preparedAudienceForm(audienceEdit.raw)}
        onClose={() => { setAudienceEdit(null); }}
        onSaved={(message, form) => { const id = audienceEdit.id; setCampaigns(list => list.map(item => item.id === id ? withPreparedAudienceForm(item, form ?? null) : item)); setCardNotice({ id, message }); setAudienceEdit(null); }} words={campaignWords}
      />
    )}
    {budgetEdit && (
      <EditBudgetDialog
        campaignId={budgetEdit.campaign.id}
        campaignName={budgetEdit.campaign.name ?? `${business.name} — ${budgetEdit.campaign.objective}`}
        start={budgetEdit.start} words={campaignWords}
        onClose={() => { setBudgetEdit(null); }}
        onSaved={(message, after) => {
          const id = budgetEdit.campaign.id;
          setCampaigns((list) => list.map((item) => (item.id === id ? applyBudget(item, after) : item)));
          setCardNotice({ id, message });
          setBudgetEdit(null);
        }}
      />
    )}
    {adEdit && (
      <EditAdDialog
        campaign={adEdit}
        campaignName={adEdit.name ?? `${business.name} — ${adEdit.objective}`}
        creatives={approved}
        hint={adEditHint} words={campaignWords}
        onClose={() => { setAdEdit(null); setAdEditHint(undefined); }}
        onSaved={(message, { adId, change }) => {
          // Mirror the server's raw.adWords, so reopening the editor shows the new words.
          setCampaigns((list) => list.map((item) => {
            if (item.id !== adEdit.id) return item;
            const raw = (item.raw && typeof item.raw === "object" && !Array.isArray(item.raw) ? item.raw : {}) as Record<string, Json>;
            const words = (raw.adWords && typeof raw.adWords === "object" && !Array.isArray(raw.adWords) ? raw.adWords : {}) as Record<string, Json>;
            const previous = (words[adId] && typeof words[adId] === "object" ? words[adId] : {}) as Record<string, Json>;
            return { ...item, raw: { ...raw, adWords: { ...words, [adId]: { ...previous, ...change } } } };
          }));
          setCardNotice({ id: adEdit.id, message });
          setAdEdit(null);
          setAdEditHint(undefined);
        }}
      />
    )}
    </>
  );
}
