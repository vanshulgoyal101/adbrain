import type { CampaignDestination } from "@/lib/campaign/outcomes";
import type { ConversionGoal } from "@/lib/campaign/website-tracking";
import type { CampaignDeliverySnapshot } from "../types";
import { conversionHistoryMatches as decodeConversionHistory, decodeAdResults, decodeCampaignInsights, decodeLifetimeSpendPaise, type AdResult, type CampaignInsights, type MetaCampaignState } from "../insights";
import { CampaignDeliveryError, MetaError, MetaThrottledError, isMetaReadInterruption, transientReadFailure } from "../errors";
import { adReviewState, type AdReview } from "./ad-review";

/** What the read-only Graph calls need from a MetaClient; the client builds one per call. */
export interface ReadContext {
  readonly creds: { adAccountId: string; pageId: string };
  readonly executionSignal: AbortSignal | undefined;
  graph<T>(path: string): Promise<T>;
  readCampaignBinding(campaignId: string, withState: boolean): Promise<{ destination: CampaignDestination; conversionGoal: ConversionGoal | null; state: MetaCampaignState | null }>;
  verifyCampaignBinding(campaignId: string): Promise<CampaignDestination>;
}

/** #783: every ad status Meta will list for a campaign's ads; DELETED can't be requested (1815001). */
const LISTED_AD_STATUSES = ["ACTIVE", "PAUSED", "ARCHIVED", "CAMPAIGN_PAUSED", "ADSET_PAUSED", "IN_PROCESS", "WITH_ISSUES", "PENDING_REVIEW", "DISAPPROVED", "PREAPPROVED", "PENDING_BILLING_INFO"];

async function conversionHistoryMatches(ctx: ReadContext, campaignId: string, goal: ConversionGoal): Promise<boolean> {
  const filtering = encodeURIComponent(JSON.stringify([{ field: "effective_status", operator: "IN", value: ["DELETED", "ARCHIVED", "PAUSED", "ACTIVE"] }]));
  try {
    const history = await ctx.graph<unknown>(
      `${encodeURIComponent(campaignId)}/adsets?fields=id,status,effective_status,promoted_object,destination_type&limit=100&filtering=${filtering}`,
    );
    return decodeConversionHistory(history, goal, ctx.creds.pageId);
  } catch (error) {
    if (ctx.executionSignal?.aborted || isMetaReadInterruption(error)) throw error;
    if (error instanceof MetaError || error instanceof TypeError || (error instanceof DOMException && ["AbortError", "TimeoutError"].includes(error.name))) return false;
    throw error;
  }
}

async function readInsights(ctx: ReadContext, path: (includeValues: boolean) => string, goal: ConversionGoal | null) {
  try {
    return { data: await ctx.graph<unknown>(path(Boolean(goal))), valuesAvailable: true };
  } catch (error) {
    const rejectedField = error instanceof MetaError && error.status === 400 && error.code === 100;
    const timedOutWithoutDeadline = error instanceof Error && error.name === "TimeoutError" && !ctx.executionSignal;
    if (!goal || ctx.executionSignal?.aborted || timedOutWithoutDeadline || error instanceof MetaThrottledError || !(rejectedField || transientReadFailure(error))) throw error;
    return { data: await ctx.graph<unknown>(path(false)), valuesAvailable: false };
  }
}

export async function getCampaignInsights(ctx: ReadContext, campaignId: string, options?: { weekly?: boolean; onOptionalReadFailure?: () => void }): Promise<CampaignInsights> {
  const binding = await ctx.readCampaignBinding(campaignId, true);
  const { destination, state } = binding;
  // The weekly spend check needs spend only, so it never asks for conversions.
  const conversionGoal = options?.weekly ? null : binding.conversionGoal;
  // #404: without a preset Meta reads last_30d, which leaves out today, so a new campaign read ₹0. Results are lifetime.
  const node = encodeURIComponent(campaignId);
  const [read, history] = await Promise.all([
    readInsights(ctx, includeValues => `${node}/insights?fields=impressions,clicks,spend,actions,${includeValues ? "action_values," : ""}date_start,date_stop&date_preset=${options?.weekly ? "this_week_mon_today" : "maximum"}`, conversionGoal),
    (conversionGoal ? conversionHistoryMatches(ctx, campaignId, conversionGoal) : Promise.resolve(true))
      .then(matches => ({ matches }), (error: unknown) => ({ error })),
  ]);
  if ("error" in history) {
    decodeCampaignInsights(read.data, destination, { requireSpend: options?.weekly });
    options?.onOptionalReadFailure?.();
    throw history.error;
  }
  const verifiedGoal = history.matches ? conversionGoal : null;
  const usableGoal = read.valuesAvailable ? verifiedGoal : null;
  const insights = decodeCampaignInsights(read.data, destination, { requireSpend: options?.weekly, conversionGoal: usableGoal });
  return {
    ...insights,
    ...(conversionGoal && !usableGoal ? { ...(verifiedGoal ? { conversionGoal: verifiedGoal } : {}), conversionsUnavailable: true as const } : {}),
    ...(state ? { metaState: state } : {}),
  };
}

/**
 * #783: each ad's lifetime results; ads Meta hasn't delivered are listed with zeros (#789). Read-only.
 * #1022: `day` (YYYY-MM-DD, the ad account's own calendar day) reads that one day instead.
 */
export async function getAdResults(ctx: ReadContext, campaignId: string, options?: { day?: string }): Promise<AdResult[]> {
  if (options?.day !== undefined && !/^\d{4}-\d{2}-\d{2}$/.test(options.day)) throw new MetaError("Invalid results day.");
  const { destination, conversionGoal } = await ctx.readCampaignBinding(campaignId, false);
  const node = encodeURIComponent(campaignId);
  const period = options?.day ? `time_range=${encodeURIComponent(JSON.stringify({ since: options.day, until: options.day }))}` : "date_preset=maximum";
  const [ads, read, historyMatches] = await Promise.all([
    // Meta's default listing leaves out ARCHIVED ads (an audience rebuild archives them) and refuses DELETED (1815001).
    ctx.graph<unknown>(`${node}/ads?fields=id,name,effective_status,creative{id}&limit=100&effective_status=${encodeURIComponent(JSON.stringify(LISTED_AD_STATUSES))}`),
    readInsights(ctx, includeValues => `${node}/insights?level=ad&fields=ad_id,impressions,clicks,spend,actions${includeValues ? ",action_values" : ""}&${period}&limit=100`, conversionGoal),
    conversionGoal ? conversionHistoryMatches(ctx, campaignId, conversionGoal) : Promise.resolve(true),
  ]);
  const usableGoal = historyMatches && read.valuesAvailable ? conversionGoal : null;
  const results = decodeAdResults(ads, read.data, destination, usableGoal);
  return conversionGoal && !usableGoal ? results.map(ad => ({ ...ad, conversionsUnavailable: true as const })) : results;
}

/** Read-only lifetime spend (account currency, exact paise) for customer cost evidence (#216). */
export async function readLifetimeSpendPaise(ctx: ReadContext, campaignId: string): Promise<number> {
  const node = encodeURIComponent(campaignId);
  const campaign = await ctx.graph<{ id?: string; account_id?: string }>(`${node}?fields=id,account_id`);
  if (campaign.id !== campaignId || campaign.account_id !== ctx.creds.adAccountId.replace(/^act_/, "")) {
    throw new MetaError("Campaign does not match the connected ad account.");
  }
  return decodeLifetimeSpendPaise(await ctx.graph<unknown>(`${node}/insights?fields=spend&date_preset=maximum`));
}

export async function readCampaignDelivery(ctx: ReadContext, 
  campaignId: string,
  expected: { dailyBudgetRupees: number; status: string; adSetIds: string[]; adIds: string[]; cappedAdSetIds?: string[] },
): Promise<CampaignDeliverySnapshot> {
  const [campaign, adSets, ads] = await Promise.all([
    ctx.graph<{ id: string; account_id: string; status: string; effective_status?: string; daily_budget?: string; lifetime_budget?: string }>(
      `${campaignId}?fields=id,account_id,status,effective_status,daily_budget,lifetime_budget`,
    ),
    ctx.graph<{ data?: Array<{ id: string; status: string; effective_status?: string; daily_budget?: string; lifetime_budget?: string; promoted_object?: { page_id?: string }; destination_type?: string; targeting?: unknown }>; paging?: { next?: string } }>(
      `${campaignId}/adsets?fields=id,status,effective_status,daily_budget,lifetime_budget,promoted_object,destination_type,targeting&limit=100`,
    ),
    ctx.graph<{ data?: Array<{ id: string; status: string; effective_status?: string; adset_id: string; creative?: { id?: string } }>; paging?: { next?: string } }>(
      `${campaignId}/ads?fields=id,status,effective_status,adset_id,creative{id}&limit=100`,
    ),
  ]);
  const minorUnits = (value: string | undefined): number => {
    if (value === undefined) return 0;
    if (!/^\d+$/.test(value) || !Number.isSafeInteger(Number(value))) return Number.NaN;
    return Number(value);
  };
  if (campaign.id !== campaignId || campaign.account_id !== ctx.creds.adAccountId.replace(/^act_/, "")
    || campaign.status !== expected.status.toUpperCase() || minorUnits(campaign.lifetime_budget) !== 0
    || !Array.isArray(adSets.data) || !Array.isArray(ads.data) || adSets.paging?.next || ads.paging?.next
    || !expected.adSetIds.length || !expected.adIds.length
    || new Set(expected.adSetIds).size !== expected.adSetIds.length || new Set(expected.adIds).size !== expected.adIds.length
    || adSets.data.length !== expected.adSetIds.length || ads.data.length !== expected.adIds.length
    || adSets.data.some(adSet => !expected.adSetIds.includes(adSet.id))
    || ads.data.some(ad => !expected.adIds.includes(ad.id) || !expected.adSetIds.includes(ad.adset_id))) {
    throw new CampaignDeliveryError("Campaign children changed or could not be verified. Reconcile the intended ads in Meta before reviewing again.");
  }
  const cappedAdSetIds = expected.cappedAdSetIds ?? [];
  let adSetBudget = 0;
  for (const adSet of adSets.data) {
    const capped = cappedAdSetIds.includes(adSet.id);
    if (!["ACTIVE", "PAUSED"].includes(adSet.status) || adSet.promoted_object?.page_id !== ctx.creds.pageId || !adSet.targeting
      || (capped ? minorUnits(adSet.daily_budget) !== 0 || !(minorUnits(adSet.lifetime_budget) > 0) : minorUnits(adSet.lifetime_budget) !== 0)) {
      throw new CampaignDeliveryError("Campaign Page or ad-set delivery settings changed. Review the intended children in Meta before activation.");
    }
    if (!capped) adSetBudget += minorUnits(adSet.daily_budget);
  }
  if (ads.data.some(ad => !["ACTIVE", "PAUSED"].includes(ad.status) || !ad.creative?.id)) {
    throw new CampaignDeliveryError("An intended ad has missing or changed delivery settings. Review it in Meta before activation.");
  }
  const campaignBudget = minorUnits(campaign.daily_budget);
  const total = campaignBudget > 0 && adSetBudget === 0 ? campaignBudget : campaignBudget === 0 ? adSetBudget : Number.NaN;
  if (!Number.isSafeInteger(total) || total <= 0 || total !== Math.round(expected.dailyBudgetRupees * 100)) {
    throw new CampaignDeliveryError("Campaign budget changed in Meta. Refresh and review the budget before activation.");
  }
  return {
    campaign: { id: campaign.id, status: campaign.status, effectiveStatus: campaign.effective_status ?? null },
    adSets: adSets.data.map(adSet => ({
      id: adSet.id, status: adSet.status, effectiveStatus: adSet.effective_status ?? null,
      dailyBudgetPaise: minorUnits(adSet.daily_budget), pageId: adSet.promoted_object!.page_id!,
      destinationType: adSet.destination_type ?? null, targeting: adSet.targeting ?? null,
    })).sort((left, right) => left.id.localeCompare(right.id)),
    ads: ads.data.map(ad => ({
      id: ad.id, status: ad.status, effectiveStatus: ad.effective_status ?? null,
      adSetId: ad.adset_id, creativeId: ad.creative!.id!,
    })).sort((left, right) => left.id.localeCompare(right.id)),
  };
}

/** Meta's review state for every ad in the campaign, with its reasons in English. */
export async function readAdReview(ctx: ReadContext, campaignId: string): Promise<AdReview[]> {
  await ctx.verifyCampaignBinding(campaignId);
  // ad_review_feedback follows the token user's Facebook language unless a locale is given (#635).
  const ads = await ctx.graph<{ data?: Array<{ id: string; effective_status?: string; ad_review_feedback?: unknown; issues_info?: unknown }>; paging?: { next?: string } }>(
    `${encodeURIComponent(campaignId)}/ads?fields=id,status,effective_status,configured_status,ad_review_feedback,issues_info&limit=100&locale=en_US`,
  );
  if (!Array.isArray(ads.data) || ads.paging?.next) throw new MetaError("Ad review status could not be read completely.");
  return ads.data.map(adReviewState);
}
