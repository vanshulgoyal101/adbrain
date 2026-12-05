import { CampaignDeliveryError, MetaError } from "../errors";
import { AD_LANGUAGE_KEYS } from "@/lib/meta-shared/locales";
import { TargetingExclusionsMissingError } from "../service-area";
import type { CappedAdSet } from "../client";
import {
  editedTargeting, excludesIncludedPlace, needsRebuild, sameAudience, withoutAudienceNetwork,
  type AudienceChanges, type AudienceEdit,
} from "./audience";

/** What the ad-set operations need from a MetaClient; the client builds one per call. */
export interface AdSetContext {
  readonly creds: { adAccountId: string; pageId: string };
  graph<T>(path: string, opts?: { method?: string; form?: Record<string, string> }): Promise<T>;
  verifyCampaignBinding(campaignId: string): Promise<unknown>;
  writeStatus(id: string, newStatus: "ACTIVE" | "PAUSED" | "ARCHIVED"): Promise<unknown>;
}

/** #774: an ad set's budget as Meta reports it, in paise. A capped run has a lifetime budget and an end time. */
export type AdSetBudget = {
  adSetId: string; status: string; dailyBudgetPaise: number; lifetimeBudgetPaise: number; remainingPaise: number; endTime: string | null;
};
export type AdSetBudgetChange = { dailyBudgetPaise?: number; lifetimeBudgetPaise?: number; endTime?: string };

/**
 * Caps total spend on Meta's side when the amount is below the campaign spend-cap
 * minimum (₹5,000 for INR): a new PAUSED ad set with lifetime_budget = the approved
 * amount and an end date, holding PAUSED copies of the reviewed ads. Everything is
 * read back; on any difference the new ad set is removed and nothing is returned.
 * Never writes anything but PAUSED.
 */
export async function createCappedAdSet(ctx: AdSetContext, 
  campaignId: string,
  input: { sourceAdSetId: string; sourceAdIds: string[]; lifetimeBudgetPaise: number; endTime: Date },
): Promise<CappedAdSet> {
  const { sourceAdSetId, sourceAdIds, lifetimeBudgetPaise, endTime } = input;
  if (!Number.isSafeInteger(lifetimeBudgetPaise) || lifetimeBudgetPaise <= 0 || !sourceAdIds.length
    || new Set(sourceAdIds).size !== sourceAdIds.length || !(endTime.getTime() > Date.now())) {
    throw new MetaError("Invalid approved spending limit.");
  }
  await ctx.verifyCampaignBinding(campaignId);
  const source = await ctx.graph<{
    id?: string; campaign_id?: string; billing_event?: string; optimization_goal?: string; bid_strategy?: string;
    destination_type?: string; promoted_object?: { page_id?: string }; targeting?: unknown;
  }>(`${encodeURIComponent(sourceAdSetId)}?fields=id,campaign_id,billing_event,optimization_goal,bid_strategy,destination_type,promoted_object,targeting`);
  if (source.id !== sourceAdSetId || source.campaign_id !== campaignId || source.promoted_object?.page_id !== ctx.creds.pageId
    || !source.billing_event || !source.optimization_goal || !source.targeting) {
    throw new CampaignDeliveryError("The reviewed ad set could not be verified. Keep the campaign paused.");
  }
  const endSeconds = Math.floor(endTime.getTime() / 1000);
  const created = await ctx.graph<{ id?: string }>(`${ctx.creds.adAccountId}/adsets`, {
    method: "POST",
    form: {
      name: `AdBrain capped ${(lifetimeBudgetPaise / 100).toFixed(2)} until ${new Date(endSeconds * 1000).toISOString().slice(0, 10)}`,
      campaign_id: campaignId,
      status: "PAUSED",
      lifetime_budget: String(lifetimeBudgetPaise),
      end_time: new Date(endSeconds * 1000).toISOString(),
      billing_event: source.billing_event,
      optimization_goal: source.optimization_goal,
      bid_strategy: source.bid_strategy ?? "LOWEST_COST_WITHOUT_CAP",
      ...(source.destination_type ? { destination_type: source.destination_type } : {}),
      promoted_object: JSON.stringify(source.promoted_object),
      targeting: JSON.stringify(source.targeting),
    },
  });
  if (typeof created.id !== "string" || !created.id) throw new CampaignDeliveryError("Meta did not create the capped ad set. Keep the campaign paused.");
  const adSetId = created.id;
  try {
    const adIds: string[] = [];
    for (const adId of sourceAdIds) {
      const copy = await ctx.graph<{ copied_ad_id?: string }>(`${encodeURIComponent(adId)}/copies`, {
        method: "POST",
        form: { adset_id: adSetId, status_option: "PAUSED" },
      });
      if (typeof copy.copied_ad_id !== "string" || !copy.copied_ad_id) throw new CampaignDeliveryError("Meta did not copy a reviewed ad.");
      adIds.push(copy.copied_ad_id);
    }
    const node = encodeURIComponent(adSetId);
    const [adSet, ads] = await Promise.all([
      ctx.graph<{ id?: string; campaign_id?: string; status?: string; daily_budget?: string; lifetime_budget?: string; budget_remaining?: string; end_time?: string }>(
        `${node}?fields=id,campaign_id,status,daily_budget,lifetime_budget,budget_remaining,end_time`,
      ),
      ctx.graph<{ data?: Array<{ id: string; status?: string; adset_id?: string }>; paging?: { next?: string } }>(
        `${node}/ads?fields=id,status,adset_id&limit=100`,
      ),
    ]);
    const paise = String(lifetimeBudgetPaise);
    if (adSet.id !== adSetId || adSet.campaign_id !== campaignId || adSet.status !== "PAUSED"
      || Number(adSet.daily_budget ?? 0) !== 0 || adSet.lifetime_budget !== paise || adSet.budget_remaining !== paise
      || Math.floor(Date.parse(adSet.end_time ?? "") / 1000) !== endSeconds
      || !Array.isArray(ads.data) || ads.paging?.next || ads.data.length !== adIds.length
      || ads.data.some(ad => !adIds.includes(ad.id) || ad.status !== "PAUSED" || ad.adset_id !== adSetId)) {
      throw new CampaignDeliveryError("Meta did not confirm the approved spending limit.");
    }
    return { adSetId, adIds, lifetimeBudgetPaise, endTime: new Date(endSeconds * 1000).toISOString() };
  } catch (error) {
    await ctx.graph(encodeURIComponent(adSetId), { method: "DELETE" }).catch(() => undefined);
    throw error instanceof CampaignDeliveryError
      ? new CampaignDeliveryError(`${error.message} The campaign stays paused.`)
      : error;
  }
}


/**
 * #773: change a launched, PAUSED ad set's audience. Meta refuses targeting updates on an Advantage+
 * ad set with interests (100/1359202), so one with interests is rebuilt: a new PAUSED ad set with the
 * same budget, bid and promoted object and the new targeting, the ads copied onto it PAUSED, read back,
 * then the old ad set archived. One without interests is patched in place and read back. Only the
 * audience fields change; interests and Advantage+ settings are kept. `validateOnly` changes nothing.
 */
export async function editAdSetTargeting(ctx: AdSetContext, 
  campaignId: string,
  input: { adSetId: string; adIds: string[]; changes: AudienceChanges },
  options: { validateOnly?: boolean } = {},
): Promise<AudienceEdit> {
  const { adSetId, adIds, changes } = input;
  const validAge = !changes.age || (Number.isInteger(changes.age.min) && Number.isInteger(changes.age.max)
    && changes.age.min >= 18 && changes.age.max <= 65 && changes.age.min <= changes.age.max);
  const validLanguages = !changes.languages || (changes.languages.length <= AD_LANGUAGE_KEYS.size
    && new Set(changes.languages).size === changes.languages.length && changes.languages.every(key => AD_LANGUAGE_KEYS.has(key)));
  if (!(changes.location || changes.excludedLocation || changes.age || changes.gender || changes.languages) || !validAge || !validLanguages
    || !adIds.length || new Set(adIds).size !== adIds.length) {
    throw new MetaError("Invalid audience change.");
  }
  await ctx.verifyCampaignBinding(campaignId);
  const source = await ctx.graph<{
    id?: string; campaign_id?: string; status?: string; billing_event?: string; optimization_goal?: string; bid_strategy?: string;
    destination_type?: string; promoted_object?: { page_id?: string }; targeting?: Record<string, unknown>;
    daily_budget?: string; lifetime_budget?: string; budget_remaining?: string; end_time?: string;
  }>(`${encodeURIComponent(adSetId)}?fields=id,campaign_id,status,billing_event,optimization_goal,bid_strategy,destination_type,promoted_object,targeting,daily_budget,lifetime_budget,budget_remaining,end_time`);
  if (source.id !== adSetId || source.campaign_id !== campaignId || source.promoted_object?.page_id !== ctx.creds.pageId
    || !source.billing_event || !source.optimization_goal || !source.targeting || typeof source.targeting !== "object") {
    throw new CampaignDeliveryError("The ad set could not be verified. Keep the campaign paused.");
  }
  if (source.status !== "PAUSED" && source.status !== "ACTIVE") throw new CampaignDeliveryError("Pause the ad set before changing its audience.");
  // #741 (QA on #828): a new area must arrive with its own out-of-area exclusions ({} when it has none),
  // so the old area's are replaced, and the result may never exclude a place it includes.
  if (changes.location && !changes.excludedLocation) throw new TargetingExclusionsMissingError();
  // #906: an edited WhatsApp ad set leaves Audience Network out, as a new one does.
  const edited = editedTargeting(source.targeting, changes);
  const targeting = source.destination_type === "WHATSAPP" ? withoutAudienceNetwork(edited) : edited;
  if (excludesIncludedPlace(targeting)) {
    throw new TargetingExclusionsMissingError("The new area is also excluded, so the ads would reach no one. Nothing changed.");
  }
  const rebuild = needsRebuild(source);
  if (rebuild && source.status !== "PAUSED") throw new CampaignDeliveryError("Pause the ad set before changing its audience.");
  const validate: Record<string, string> = options.validateOnly ? { execution_options: JSON.stringify(["validate_only"]) } : {};
  if (!rebuild) {
    const patched = await ctx.graph<{ success?: boolean }>(encodeURIComponent(adSetId), {
      method: "POST", form: { targeting: JSON.stringify(targeting), ...validate },
    });
    if (patched.success !== true) throw new CampaignDeliveryError("Meta did not accept the new audience. Nothing changed.");
    if (options.validateOnly) return { mode: "patch", validated: true, adSetId, adIds, retiredAdSetId: null };
    const after = await ctx.graph<{ id?: string; status?: string; targeting?: Record<string, unknown> }>(`${encodeURIComponent(adSetId)}?fields=id,status,targeting`);
    if (after.id !== adSetId || after.status !== source.status || !sameAudience(after.targeting, targeting, changes)) {
      throw new CampaignDeliveryError(source.status === "PAUSED" ? "Meta did not confirm the new audience. Keep the campaign paused." : "Meta did not confirm the new audience. Check the campaign in Meta.");
    }
    return { mode: "patch", validated: false, adSetId, adIds, retiredAdSetId: null };
  }
  const capped = Number(source.lifetime_budget ?? 0) > 0;
  // A capped run keeps only what is left of its cap, never the whole cap again.
  const budget: Record<string, string> = capped
    ? { lifetime_budget: source.budget_remaining ?? "", end_time: source.end_time ?? "" }
    : { daily_budget: source.daily_budget ?? "" };
  if (!/^[1-9]\d*$/.test(capped ? budget.lifetime_budget : budget.daily_budget)) {
    throw new CampaignDeliveryError(capped && source.budget_remaining === "0"
      ? "This capped run has spent its total. Start a new run instead."
      : "The ad set's budget could not be verified. Keep the campaign paused.");
  }
  if (capped && !(Date.parse(budget.end_time) > Date.now())) throw new CampaignDeliveryError("This capped run has ended. Start a new run instead.");
  const created = await ctx.graph<{ id?: string; success?: boolean }>(`${ctx.creds.adAccountId}/adsets`, {
    method: "POST",
    form: {
      name: `AdBrain audience ${new Date().toISOString().slice(0, 10)}`,
      campaign_id: campaignId, status: "PAUSED", ...budget,
      billing_event: source.billing_event, optimization_goal: source.optimization_goal,
      bid_strategy: source.bid_strategy ?? "LOWEST_COST_WITHOUT_CAP",
      ...(source.destination_type ? { destination_type: source.destination_type } : {}),
      promoted_object: JSON.stringify(source.promoted_object), targeting: JSON.stringify(targeting), ...validate,
    },
  });
  if (options.validateOnly) {
    if (created.success !== true) throw new CampaignDeliveryError("Meta did not accept the new audience. Nothing changed.");
    return { mode: "rebuild", validated: true, adSetId, adIds, retiredAdSetId: null };
  }
  if (typeof created.id !== "string" || !created.id) throw new CampaignDeliveryError("Meta did not create the new ad set. Keep the campaign paused.");
  const newAdSetId = created.id;
  try {
    const copied: string[] = [];
    for (const adId of adIds) {
      const copy = await ctx.graph<{ copied_ad_id?: string }>(`${encodeURIComponent(adId)}/copies`, {
        method: "POST", form: { adset_id: newAdSetId, status_option: "PAUSED" },
      });
      if (typeof copy.copied_ad_id !== "string" || !copy.copied_ad_id) throw new CampaignDeliveryError("Meta did not copy an ad.");
      copied.push(copy.copied_ad_id);
    }
    const node = encodeURIComponent(newAdSetId);
    const [adSet, ads] = await Promise.all([
      ctx.graph<{ id?: string; campaign_id?: string; status?: string; targeting?: Record<string, unknown> }>(`${node}?fields=id,campaign_id,status,targeting`),
      ctx.graph<{ data?: Array<{ id: string; status?: string; adset_id?: string }>; paging?: { next?: string } }>(`${node}/ads?fields=id,status,adset_id&limit=100`),
    ]);
    if (adSet.id !== newAdSetId || adSet.campaign_id !== campaignId || adSet.status !== "PAUSED" || !sameAudience(adSet.targeting, targeting, changes)
      || !Array.isArray(ads.data) || ads.paging?.next || ads.data.length !== copied.length
      || ads.data.some(ad => !copied.includes(ad.id) || ad.status !== "PAUSED" || ad.adset_id !== newAdSetId)) {
      throw new CampaignDeliveryError("Meta did not confirm the new ad set.");
    }
    await ctx.writeStatus(adSetId, "ARCHIVED");
    return { mode: "rebuild", validated: false, adSetId: newAdSetId, adIds: copied, retiredAdSetId: adSetId };
  } catch (error) {
    await ctx.graph(encodeURIComponent(newAdSetId), { method: "DELETE" }).catch(() => undefined);
    const unchanged = source.status === "PAUSED" ? "The old ad set is unchanged and the campaign stays paused." : "The old ad set is unchanged and keeps running.";
    throw error instanceof CampaignDeliveryError ? new CampaignDeliveryError(`${error.message} ${unchanged}`) : error;
  }
}


export async function readAdSetBudget(ctx: AdSetContext, campaignId: string, adSetId: string): Promise<AdSetBudget> {
  const adSet = await ctx.graph<{
    id?: string; campaign_id?: string; status?: string; promoted_object?: { page_id?: string };
    daily_budget?: string; lifetime_budget?: string; budget_remaining?: string; end_time?: string;
  }>(`${encodeURIComponent(adSetId)}?fields=id,campaign_id,status,promoted_object,daily_budget,lifetime_budget,budget_remaining,end_time`);
  const paise = (value: string | undefined) => value === undefined ? 0 : /^\d+$/.test(value) && Number.isSafeInteger(Number(value)) ? Number(value) : Number.NaN;
  const budget = {
    adSetId, status: adSet.status ?? "", dailyBudgetPaise: paise(adSet.daily_budget), lifetimeBudgetPaise: paise(adSet.lifetime_budget),
    remainingPaise: paise(adSet.budget_remaining), endTime: adSet.end_time && Number.isFinite(Date.parse(adSet.end_time)) ? new Date(Date.parse(adSet.end_time)).toISOString() : null,
  };
  // Exactly one of a daily or a lifetime budget; a lifetime budget always has an end time.
  if (adSet.id !== adSetId || adSet.campaign_id !== campaignId || adSet.promoted_object?.page_id !== ctx.creds.pageId
    || !["ACTIVE", "PAUSED"].includes(budget.status) || ![budget.dailyBudgetPaise, budget.lifetimeBudgetPaise, budget.remainingPaise].every(Number.isSafeInteger)
    || (budget.dailyBudgetPaise > 0) === (budget.lifetimeBudgetPaise > 0) || (budget.lifetimeBudgetPaise > 0 && !budget.endTime)) {
    throw new CampaignDeliveryError("The ad set's budget could not be verified. Refresh the campaign and try again.");
  }
  return budget;
}

/**
 * #774: change a launched ad set's daily budget, lifetime budget (a capped run's total) or end time in
 * place. Meta doesn't send budget or schedule edits back to review, so this never rebuilds and never
 * changes status. `validateOnly` changes nothing; otherwise the ad set is read back and must match.
 */
export async function editAdSetBudget(ctx: AdSetContext, campaignId: string, adSetId: string, change: AdSetBudgetChange, options: { validateOnly?: boolean } = {}): Promise<AdSetBudget> {
  const positive = (value: number | undefined) => value === undefined || (Number.isSafeInteger(value) && value > 0);
  const endSeconds = change.endTime === undefined ? undefined : Math.floor(Date.parse(change.endTime) / 1000);
  if ((change.dailyBudgetPaise === undefined && change.lifetimeBudgetPaise === undefined && change.endTime === undefined)
    || !positive(change.dailyBudgetPaise) || !positive(change.lifetimeBudgetPaise)
    || (change.dailyBudgetPaise !== undefined && change.lifetimeBudgetPaise !== undefined)
    || (endSeconds !== undefined && !(endSeconds * 1000 > Date.now()))) {
    throw new MetaError("Invalid budget change.");
  }
  await ctx.verifyCampaignBinding(campaignId);
  const before = await readAdSetBudget(ctx, campaignId, adSetId);
  if ((change.dailyBudgetPaise !== undefined && !before.dailyBudgetPaise) || (change.lifetimeBudgetPaise !== undefined && !before.lifetimeBudgetPaise)) {
    throw new CampaignDeliveryError("This ad set's budget type changed in Meta. Refresh the campaign and try again.");
  }
  const form: Record<string, string> = {
    ...(change.dailyBudgetPaise !== undefined ? { daily_budget: String(change.dailyBudgetPaise) } : {}),
    ...(change.lifetimeBudgetPaise !== undefined ? { lifetime_budget: String(change.lifetimeBudgetPaise) } : {}),
    ...(endSeconds !== undefined ? { end_time: new Date(endSeconds * 1000).toISOString() } : {}),
    ...(options.validateOnly ? { execution_options: JSON.stringify(["validate_only"]) } : {}),
  };
  const written = await ctx.graph<{ success?: boolean }>(encodeURIComponent(adSetId), { method: "POST", form });
  if (written.success !== true) throw new CampaignDeliveryError("Meta did not accept the new budget. Nothing changed.");
  if (options.validateOnly) return before;
  // Meta accepted the write: a failed read-back must never look like "nothing was sent".
  const after = await readAdSetBudget(ctx, campaignId, adSetId).catch((error: unknown) => {
    throw error instanceof CampaignDeliveryError ? error : new CampaignDeliveryError("Meta did not confirm the new budget. Check the campaign in Meta before changing it again.");
  });
  if (after.status !== before.status
    || after.dailyBudgetPaise !== (change.dailyBudgetPaise ?? before.dailyBudgetPaise)
    || after.lifetimeBudgetPaise !== (change.lifetimeBudgetPaise ?? before.lifetimeBudgetPaise)
    || (endSeconds !== undefined && Math.floor(Date.parse(after.endTime ?? "") / 1000) !== endSeconds)) {
    throw new CampaignDeliveryError("Meta did not confirm the new budget. Check the campaign in Meta before changing it again.");
  }
  return after;
}
