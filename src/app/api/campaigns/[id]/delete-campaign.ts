import { NextResponse } from "next/server";
import { serverError } from "@/lib/api";
import { logEvent } from "@/lib/audit";
import { CampaignGoneError } from "@/lib/meta/client";
import { ConnectionAccessError, requireOwnedBusiness, withMetaConnection } from "@/lib/meta/connection-access";
import { createClient } from "@/lib/supabase/server";
import { readStoredCampaignBinding } from "@/lib/campaign/binding";
import { deleteVerifiedCampaign } from "@/lib/campaign/trusted-write";
import { campaignOwnedElsewhere } from "@/lib/campaign/campaign-owner";
import { ownerError, ownerWords } from "@/i18n/request-locale";

/** Delete a campaign from Meta (best-effort) and remove it from AdBrain. */

export async function handleDELETE(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: await ownerError("signInRequired") }, { status: 401 });
  }
  const say = await ownerWords();

  // RLS scopes this to the user's own campaigns.
  const { data: campaign } = await supabase
    .from("campaigns")
    .select("*")
    .eq("id", id)
    .maybeSingle();
  if (!campaign) {
    return NextResponse.json({ error: say("campaignNotFound") }, { status: 404 });
  }

  // #1138: a duplicate of another business's Meta campaign is removed from AdBrain only.
  const elsewhere = await campaignOwnedElsewhere(campaign.business_id, campaign.meta_campaign_id).catch(() => null);
  if (elsewhere === null) return NextResponse.json({ error: say("campaignStorageUnavailable") }, { status: 503 });

  let metaDeleted = false;
  let metaGone: string | null = null;
  if (!elsewhere) {
    const storedBinding = readStoredCampaignBinding(campaign);
    if (
      !storedBinding.metaAdAccountId ||
      !storedBinding.metaPageId ||
      storedBinding.metaConnectionGeneration === null
    ) {
      return NextResponse.json({ error: say("reconcileBeforeDelete") }, { status: 409 });
    }

    // Remove it from Meta first (best-effort — it may already be gone there).
    try {
      const context = await requireOwnedBusiness(campaign.business_id);
      await withMetaConnection(
        context,
        {
          purpose: "delete",
          binding: {
            adAccountId: storedBinding.metaAdAccountId,
            pageId: storedBinding.metaPageId,
          },
          expectedGeneration: storedBinding.metaConnectionGeneration,
        },
        async (meta) => {
          if (campaign.meta_campaign_id) await meta.deleteObject(campaign.meta_campaign_id);
        },
      );
      metaDeleted = Boolean(campaign.meta_campaign_id);
    } catch (err) {
      if (err instanceof ConnectionAccessError) {
        return NextResponse.json({ error: err.message }, { status: err.code === "CONFLICT" ? 409 : 400 });
      }
      // #1479: already deleted or archived in Meta, so there is nothing left there to remove.
      if (!(err instanceof CampaignGoneError)) return NextResponse.json({ error: say("metaDeleteUnconfirmed") }, { status: 502 });
      metaGone = err.metaStatus;
    }
  }

  const { error } = await deleteVerifiedCampaign({ businessId: campaign.business_id, userId: user.id }, id)
    .catch(() => ({ error: new Error("Campaign storage unavailable.") }));
  if (error) {
    return serverError("campaign.delete", error, say("campaignDeleteFailed"));
  }

  await logEvent({
    businessId: campaign.business_id,
    action: "campaign.delete",
    entityType: "campaign",
    entityId: id,
    metaObjectId: campaign.meta_campaign_id,
    reason: elsewhere ? `Removed duplicate of another business's campaign "${campaign.name ?? id}"` : `Deleted campaign "${campaign.name ?? id}"`,
    details: { metaDeleted, ...elsewhere ? { ownedElsewhere: true } : {}, ...metaGone ? { metaGone } : {} },
  });

  return NextResponse.json({ ok: true, metaDeleted });
}
