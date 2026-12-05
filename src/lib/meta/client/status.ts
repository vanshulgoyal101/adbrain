import type { CampaignDeliverySnapshot } from "../types";
import type { AdStatus, CappedActivation, CappedAdSet, PausedCampaignTree } from "../client";
import { CampaignDeliveryError, MetaError } from "../errors";
import { MetaWriteUncertainError, writeDefinitelyRefused } from "./write-errors";

/** What the campaign status and spend-cap operations need from a MetaClient; the client builds one per call. */
export interface StatusContext {
  readonly creds: { adAccountId: string };
  graph<T>(path: string, opts?: { method?: string; form?: Record<string, string> }): Promise<T>;
  verifyCampaignBinding(campaignId: string): Promise<unknown>;
  readCampaignDelivery(
    campaignId: string,
    expected: { dailyBudgetRupees: number; status: string; adSetIds: string[]; adIds: string[]; cappedAdSetIds?: string[] },
  ): Promise<CampaignDeliverySnapshot>;
}

/** Graph allows about one status write per object per 30 s (error 613). */
const STATUS_RATE_LIMIT_WAIT_MS = 30_000;

/**
 * Read-only: true only when Meta reads the campaign back PAUSED and every ad set and ad as
 * PAUSED, either set directly or inherited from a paused campaign or ad set (#221).
 */
export async function readCampaignStopped(ctx: StatusContext, campaignId: string): Promise<boolean> {
  type Node = { id: string; status?: string; effective_status?: string };
  const node = encodeURIComponent(campaignId);
  const [campaign, adSets, ads] = await Promise.all([
    ctx.graph<Node & { account_id?: string }>(`${node}?fields=id,account_id,status,effective_status`),
    ctx.graph<{ data?: Node[]; paging?: { next?: string } }>(`${node}/adsets?fields=id,status,effective_status&limit=100`),
    ctx.graph<{ data?: Node[]; paging?: { next?: string } }>(`${node}/ads?fields=id,status,effective_status&limit=100`),
  ]);
  if (campaign.id !== campaignId || campaign.account_id !== ctx.creds.adAccountId.replace(/^act_/, "")) {
    throw new MetaError("Campaign does not match the connected ad account.");
  }
  if (!Array.isArray(adSets.data) || !Array.isArray(ads.data) || adSets.paging?.next || ads.paging?.next) {
    throw new MetaError("Campaign delivery could not be read completely.");
  }
  const paused = (item: Node) => ["PAUSED", "ARCHIVED", "DELETED"].includes(item.status ?? "")
    || ["CAMPAIGN_PAUSED", "ADSET_PAUSED"].includes(item.effective_status ?? "");
  return campaign.status === "PAUSED" && campaign.effective_status === "PAUSED"
    && adSets.data.every(paused) && ads.data.every(paused);
}

export async function deleteObject(ctx: StatusContext, id: string): Promise<void> {
  await ctx.verifyCampaignBinding(id);
  await ctx.graph(encodeURIComponent(id), { method: "DELETE" });
}

export async function verifyCampaignActivation(ctx: StatusContext,
  campaignId: string,
  expected: { dailyBudgetRupees: number; status: string; adSetIds: string[]; adIds: string[]; cappedAdSetIds?: string[]; keepPaused?: string[] },
): Promise<CampaignDeliverySnapshot> {
  const { keepPaused = [], ...tree } = expected;
  const snapshot = await ctx.readCampaignDelivery(campaignId, tree);
  // #1055: an ad the owner paused from the card stays paused; every other intended ad must be ACTIVE.
  if (snapshot.adSets.some(adSet => adSet.status !== "ACTIVE") || snapshot.ads.some(ad => ad.status !== "ACTIVE" && !keepPaused.includes(ad.id))) {
    throw new CampaignDeliveryError("An intended ad set or ad is paused. Activate only the intended children in Meta and review this campaign again.");
  }
  return snapshot;
}

export async function enforceCampaignSpendCap(ctx: StatusContext, campaignId: string, maximumPaise: number): Promise<void> {
  if (!Number.isSafeInteger(maximumPaise) || maximumPaise <= 0) throw new MetaError("Invalid customer media allowance.");
  await ctx.verifyCampaignBinding(campaignId);
  const current = await ctx.graph<{ id: string; account_id: string; can_use_spend_cap?: boolean; spend_cap?: string }>(
    `${encodeURIComponent(campaignId)}?fields=id,account_id,can_use_spend_cap,spend_cap`,
  );
  if (current.id !== campaignId || current.account_id !== ctx.creds.adAccountId.replace(/^act_/, "") || current.can_use_spend_cap !== true
    || !/^\d+$/.test(current.spend_cap ?? "0") || !Number.isSafeInteger(Number(current.spend_cap ?? 0))) {
    throw new MetaError("Meta cannot verify a finite campaign spending limit. Keep the campaign paused.");
  }
  const existing = Number(current.spend_cap ?? 0);
  const target = existing > 0 ? Math.min(existing, maximumPaise) : maximumPaise;
  if (existing !== target) {
    const updated = await ctx.graph<{ success?: boolean }>(encodeURIComponent(campaignId), { method: "POST", form: { spend_cap: String(target) } });
    if (updated.success !== true) throw new MetaError("Campaign spending limit is unconfirmed. Reconcile before activation.");
  }
  const confirmed = await ctx.graph<{ id: string; account_id: string; spend_cap?: string }>(`${encodeURIComponent(campaignId)}?fields=id,account_id,spend_cap`);
  if (confirmed.id !== campaignId || confirmed.account_id !== current.account_id || !/^\d+$/.test(confirmed.spend_cap ?? "")
    || Number(confirmed.spend_cap) !== target) throw new MetaError("Campaign spending limit changed. Keep the campaign paused.");
}

/** Pause or resume a campaign after verifying its account and Page. */
export async function updateCampaignStatus(ctx: StatusContext,
  campaignId: string,
  status: "ACTIVE" | "PAUSED",
): Promise<void> {
  await ctx.verifyCampaignBinding(campaignId);
  await ctx.graph(encodeURIComponent(campaignId), {
    method: "POST",
    form: { status },
  });
}

/**
 * Emergency stop: pauses the campaign, then its intended ad sets and ads, and
 * reads all three levels back. Never writes anything but PAUSED.
 */
export async function pauseCampaignTree(ctx: StatusContext, campaignId: string, children: { adSetIds: string[]; adIds: string[] }): Promise<PausedCampaignTree> {
  await ctx.verifyCampaignBinding(campaignId);
  for (const id of [campaignId, ...children.adSetIds, ...children.adIds]) await writeStatus(ctx, id, "PAUSED");

  type Node = { id: string; status: string; effective_status?: string };
  const node = encodeURIComponent(campaignId);
  const [campaign, adSets, ads] = await Promise.all([
    ctx.graph<Node>(`${node}?fields=id,status,effective_status`),
    ctx.graph<{ data?: Node[]; paging?: { next?: string } }>(`${node}/adsets?fields=id,status,effective_status&limit=100`),
    ctx.graph<{ data?: Node[]; paging?: { next?: string } }>(`${node}/ads?fields=id,status,effective_status&limit=100`),
  ]);
  const objects: PausedCampaignTree["objects"] = [
    { id: campaign.id, level: "campaign", status: campaign.status, effectiveStatus: campaign.effective_status ?? null },
    ...(adSets.data ?? []).map(item => ({ id: item.id, level: "adset" as const, status: item.status, effectiveStatus: item.effective_status ?? null })),
    ...(ads.data ?? []).map(item => ({ id: item.id, level: "ad" as const, status: item.status, effectiveStatus: item.effective_status ?? null })),
  ];
  const paused = (id: string) => objects.some(object => object.id === id && object.status === "PAUSED");
  const confirmed = campaign.id === campaignId && [campaignId, ...children.adSetIds, ...children.adIds].every(paused);
  return { confirmed, objects };
}

/**
 * #1045: turns one ad of a verified campaign off (or back on, to undo AdBrain's own pause) and reads
 * it back. Nothing else changes: no ad set, budget or campaign write. `validateOnly` asks Meta to
 * check the write without making it.
 */
export async function setAdStatus(ctx: StatusContext, campaignId: string, adId: string, status: "PAUSED" | "ACTIVE", options: { validateOnly?: boolean } = {}): Promise<AdStatus> {
  await ctx.verifyCampaignBinding(campaignId);
  type AdNode = { id?: string; campaign_id?: string; status?: string; effective_status?: string };
  const read = () => ctx.graph<AdNode>(`${encodeURIComponent(adId)}?fields=id,campaign_id,status,effective_status`);
  const before = await read();
  if (before.id !== adId || before.campaign_id !== campaignId) throw new MetaError("That ad isn't part of this campaign.");
  // Already so (e.g. the owner paused it in Meta after the last refresh): write nothing, so AdBrain
  // never records a pause it didn't make and can't later "undo" the owner's own decision.
  if (before.status === status) return { id: adId, status, effectiveStatus: before.effective_status ?? null, changed: false };
  if (options.validateOnly) {
    await ctx.graph(encodeURIComponent(adId), { method: "POST", form: { status, execution_options: JSON.stringify(["validate_only"]) } });
    return { id: adId, status: before.status ?? null, effectiveStatus: before.effective_status ?? null, changed: false };
  }
  try {
    await writeStatus(ctx, adId, status);
  } catch (error) {
    throw writeDefinitelyRefused(error) ? error : new MetaWriteUncertainError(error);
  }
  const after = await read().catch((error: unknown) => { throw new MetaWriteUncertainError(error); });
  return { id: adId, status: after.status ?? null, effectiveStatus: after.effective_status ?? null, changed: true };
}

/**
 * #1055: the original ad each given ad was copied from (a capped run's copy → its reviewed source ad);
 * an original maps to itself. Read-only.
 */
export async function adSources(ctx: StatusContext, adIds: string[]): Promise<Record<string, string>> {
  const sources: Record<string, string> = {};
  for (const adId of adIds) {
    const ad = await ctx.graph<{ id?: string; source_ad_id?: string }>(`${encodeURIComponent(adId)}?fields=id,source_ad_id`);
    if (ad.id !== adId) throw new MetaError("An ad could not be read back from Meta.");
    sources[adId] = ad.source_ad_id && /^[1-9]\d*$/.test(ad.source_ad_id) ? ad.source_ad_id : adId;
  }
  return sources;
}

/** Status write with one retry after Meta's 613 (one status change per object per 30 s). */
export async function writeStatus(ctx: StatusContext, id: string, status: "ACTIVE" | "PAUSED" | "ARCHIVED") {
  for (let attempt = 0; ; attempt++) {
    try {
      await ctx.graph(encodeURIComponent(id), { method: "POST", form: { status } });
      return;
    } catch (error) {
      if (!(error instanceof MetaError) || error.code !== 613 || attempt >= 1) throw error;
      await new Promise(resolve => setTimeout(resolve, STATUS_RATE_LIMIT_WAIT_MS));
    }
  }
}

/**
 * Turns on only the capped ad set from createCappedAdSet, its ad copies and the
 * campaign, after re-reading that Meta still holds the approved lifetime cap.
 */
export async function activateCappedTree(ctx: StatusContext, campaignId: string, capped: CappedAdSet): Promise<CappedActivation> {
  await ctx.verifyCampaignBinding(campaignId);
  type Node = { id: string; status?: string; effective_status?: string };
  const read = async () => {
    const [campaign, adSet, ads] = await Promise.all([
      ctx.graph<Node>(`${encodeURIComponent(campaignId)}?fields=id,status,effective_status`),
      ctx.graph<Node & { campaign_id?: string; daily_budget?: string; lifetime_budget?: string; budget_remaining?: string; end_time?: string }>(
        `${encodeURIComponent(capped.adSetId)}?fields=id,campaign_id,status,effective_status,daily_budget,lifetime_budget,budget_remaining,end_time`,
      ),
      ctx.graph<{ data?: Array<Node & { adset_id?: string }>; paging?: { next?: string } }>(
        `${encodeURIComponent(capped.adSetId)}/ads?fields=id,status,effective_status,adset_id&limit=100`,
      ),
    ]);
    const capHolds = campaign.id === campaignId && adSet.id === capped.adSetId && adSet.campaign_id === campaignId
      && Number(adSet.daily_budget ?? 0) === 0 && adSet.lifetime_budget === String(capped.lifetimeBudgetPaise)
      && Math.floor(Date.parse(adSet.end_time ?? "") / 1000) === Math.floor(Date.parse(capped.endTime) / 1000)
      && Array.isArray(ads.data) && !ads.paging?.next && ads.data.length === capped.adIds.length
      && ads.data.every(ad => capped.adIds.includes(ad.id) && ad.adset_id === capped.adSetId);
    return { campaign, adSet, ads: ads.data ?? [], capHolds };
  };
  const before = await read();
  if (!before.capHolds) throw new CampaignDeliveryError("The approved spending limit changed in Meta. Nothing was activated.");
  for (const id of [...capped.adIds, capped.adSetId, campaignId]) await writeStatus(ctx, id, "ACTIVE");
  const after = await read();
  if (!after.capHolds || after.campaign.status !== "ACTIVE" || after.adSet.status !== "ACTIVE" || after.ads.some(ad => ad.status !== "ACTIVE")) {
    throw new CampaignDeliveryError("Meta did not confirm the capped activation.");
  }
  return {
    campaign: { id: campaignId, status: "ACTIVE", effectiveStatus: after.campaign.effective_status ?? null },
    adSet: {
      id: capped.adSetId, status: "ACTIVE", effectiveStatus: after.adSet.effective_status ?? null,
      lifetimeBudgetPaise: capped.lifetimeBudgetPaise, budgetRemainingPaise: Number(after.adSet.budget_remaining ?? Number.NaN), endTime: capped.endTime,
    },
    ads: after.ads.map(ad => ({ id: ad.id, status: "ACTIVE", effectiveStatus: ad.effective_status ?? null })),
  };
}
