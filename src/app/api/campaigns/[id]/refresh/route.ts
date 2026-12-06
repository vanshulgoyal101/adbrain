import { observeRoute } from "@/lib/observability/logger";
import { ownerError, ownerAccessError } from "@/i18n/request-locale";
import { NextResponse } from "next/server";
import type { SupabaseClient } from "@supabase/supabase-js";
import { adResultsEnabled } from "@/lib/campaign/ad-results-store";
import { refreshAdAssetResults } from "@/lib/campaign/asset-results-store";
import { CampaignGoneError, friendlyMetaError, isMetaReadInterruption, optionalAdResultsFailure, type AdResult, type AdReview } from "@/services/meta-client";
import { createAdminClient } from "@/lib/supabase/admin";
import { logEvent } from "@/lib/audit";
import { summarizeInsights } from "@/lib/creative/summary";
import { enforceAutoPauseWithStatus } from "@/lib/campaign/spend-enforce";
import {
  ConnectionAccessError,
  requireOwnedBusiness,
  withMetaConnection,
} from "@/services/meta-connection";
import { readStoredCampaignBinding } from "@/lib/campaign/binding";
import { ownerRefusal } from "@/lib/campaign/campaign-owner";
import { resultsStale } from "@/lib/campaign/results-freshness";
import { createClient } from "@/lib/supabase/server";
import { saveCampaign, saveCampaignResult } from "@/lib/campaign/trusted-write";
import { saveOutsideChanges } from "@/lib/campaign/outside-changes";
import { refuseWhenFenced } from "@/lib/security/smoke-fence";

export const runtime = "nodejs";
export const maxDuration = 60;

export const POST = observeRoute("/api/campaigns/[id]/refresh", "POST", handlePOST);

async function handlePOST(
  req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const fenced = refuseWhenFenced(req, "campaign_write");
  if (fenced) return fenced;
  const { id } = await params;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: await ownerError("signInRequired") }, { status: 401 });
  }

  const { data: campaign } = await supabase
    .from("campaigns")
    .select("*")
    .eq("id", id)
    .maybeSingle();
  if (!campaign) {
    return NextResponse.json({ error: await ownerError("campaignNotFound") }, { status: 404 });
  }
  if (!campaign.meta_campaign_id) {
    return NextResponse.json(
      { error: await ownerError("notOnMetaYet") },
      { status: 400 },
    );
  }
  // #1138: a refresh can auto-pause on Meta (spend enforcement), so a duplicate row never reaches it.
  const refused = await ownerRefusal(campaign.business_id, campaign.meta_campaign_id);
  if (refused) return refused;

  const storedBinding = readStoredCampaignBinding(campaign);
  if (
    !storedBinding.metaAdAccountId ||
    !storedBinding.metaPageId ||
    storedBinding.metaConnectionGeneration === null
  ) {
    return NextResponse.json(
      { error: await ownerError("refreshNeedsCheck") },
      { status: 409 },
    );
  }

  // #1003: a background refresh (card or Home opening) answers from the stored row while it's fresh, with no Meta call.
  if (new URL(req.url).searchParams.get("ifStale") === "1") {
    const { data: latest } = await supabase.from("campaign_results").select("*")
      .eq("campaign_id", id).order("fetched_at", { ascending: false }).limit(1).maybeSingle();
    if (latest && !resultsStale(latest.fetched_at)) return NextResponse.json({ result: latest, fresh: true });
  }

  let insights;
  let review: AdReview[] | null = null;
  let ads: AdResult[] | null = null;
  let optionalReadInterrupted = false;
  try {
    const context = await requireOwnedBusiness(campaign.business_id);
    ({ insights, review, ads } = await withMetaConnection(
      context,
      {
        purpose: "read_insights",
        binding: {
          adAccountId: storedBinding.metaAdAccountId,
          pageId: storedBinding.metaPageId,
        },
        expectedGeneration: storedBinding.metaConnectionGeneration,
      },
      async (meta) => ({
        insights: await meta.getCampaignInsights(campaign.meta_campaign_id!, { onOptionalReadFailure: () => { optionalReadInterrupted = true; } }),
        review: await meta.readAdReview(campaign.meta_campaign_id!).catch(() => null),
        // #783: ordinary per-ad failures keep the last rows; throttling and expired credentials must surface.
        ads: adResultsEnabled() ? await meta.getAdResults(campaign.meta_campaign_id!).catch(error => {
          optionalReadInterrupted = isMetaReadInterruption(error);
          return optionalAdResultsFailure(error);
        }) : null,
      }),
    ));
  } catch (err) {
    if (optionalReadInterrupted) {
      return NextResponse.json({ error: friendlyMetaError(err, await ownerError("refreshFailed")), autoPaused: [], protectionConfirmed: false }, { status: 502 });
    }
    if (err instanceof CampaignGoneError) {
      // #721: no spend can come from a deleted campaign; end it here so Manage stops treating it as paused.
      const raw = campaign.raw && typeof campaign.raw === "object" && !Array.isArray(campaign.raw) ? campaign.raw : {};
      const { data: ended } = await saveCampaign({ businessId: campaign.business_id, userId: user.id },
        { status: "completed", raw: { ...raw, metaStatus: err.metaStatus, metaGoneAt: new Date().toISOString() } }, id).catch(() => ({ data: null }));
      return NextResponse.json({ error: await ownerError(err.metaStatus === "DELETED" ? "campaignGoneDeleted" : "campaignGoneArchived"), gone: err.metaStatus, campaign: ended ?? null }, { status: 410 });
    }
    const enforcement = await enforceAutoPauseWithStatus(campaign.business_id);
    if (err instanceof ConnectionAccessError) {
      return NextResponse.json({ error: await ownerAccessError(err), autoPaused: enforcement.paused, protectionConfirmed: enforcement.confirmed }, { status: err.code === "CONFLICT" ? 409 : 400 });
    }
    return NextResponse.json({ error: friendlyMetaError(err, await ownerError("refreshFailed")), autoPaused: enforcement.paused, protectionConfirmed: enforcement.confirmed }, { status: 502 });
  }

  const { data: result, error: resultError } = await saveCampaignResult(
    { businessId: campaign.business_id, userId: user.id }, {
      campaign_id: id,
      destination: insights.destination ?? "unknown",
      period_start: insights.periodStart ?? null,
      period_end: insights.periodEnd ?? null,
      impressions: insights.impressions,
      clicks: insights.clicks,
      leads: insights.leads,
      spend: insights.spend,
      cpl: insights.cpl,
      ...(insights.conversations !== undefined ? { conversations: insights.conversations, cost_per_conversation: insights.costPerConversation ?? null, whatsapp_opens: insights.whatsappOpens ?? null } : {}),
      ...(insights.landingPageViews !== undefined ? { landing_page_views: insights.landingPageViews } : {}),
      ...(insights.linkClicks !== undefined ? { link_clicks: insights.linkClicks } : {}),
    }).catch(() => ({ data: null, error: new Error("Result storage unavailable.") }));

  if (resultError || !result) {
    return NextResponse.json({ error: await ownerError("resultsNotSaved"), protectionConfirmed: false }, { status: 503 });
  }

  if (ads) await refreshAdAssetResults(createAdminClient() as unknown as SupabaseClient, { businessId: campaign.business_id, campaign, ads });
  // #1903: paused or budget changed in Meta Ads Manager; the card shows it from the updated row.
  const { metaState, ...readInsights } = insights;
  const outside = await saveOutsideChanges({ businessId: campaign.business_id, userId: user.id }, campaign, metaState)
    .catch(() => ({ changed: false, raised: false }));
  const { data: updated } = outside.changed ? await supabase.from("campaigns").select("*").eq("id", id).maybeSingle() : { data: null };

  const [summary, enforcement] = await Promise.all([
    summarizeInsights(campaign.name ?? "Your campaign", readInsights),
    enforceAutoPauseWithStatus(campaign.business_id),
    logEvent({
      businessId: campaign.business_id,
      action: "campaign.refresh",
      entityType: "campaign",
      entityId: id,
      metaObjectId: campaign.meta_campaign_id,
      details: { ...readInsights },
    }),
  ]);

  return NextResponse.json({ result, summary, insights: readInsights, review, autoPaused: enforcement.paused, protectionConfirmed: enforcement.confirmed, ...updated ? { campaign: updated } : {} });
}
