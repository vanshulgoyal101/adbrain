import { destinationFromAdSets, type CampaignDestination } from "@/lib/campaign/outcomes";
import type { ConversionGoal } from "@/lib/campaign/website-tracking";
import type { CampaignSkipReason } from "@/lib/campaign/sync-skips";
import { conversionGoalFromAdSets, type MetaCampaignState } from "../insights";
import { CampaignGoneError, MetaError } from "../errors";
import type { AudienceInterest, MetaCampaignSummary, MetaCredentials } from "./types";
import { editedCreativeForm, type AdCopyEdit, type StoredCreative } from "./creative-edit";

export interface CampaignContext {
  creds: MetaCredentials;
  graph<T>(path: string, opts?: { method?: string; form?: Record<string, string> }): Promise<T>;
}

export type Rest<F> = F extends (ctx: never, ...args: infer A) => unknown ? A : never;

/**
 * Create a PAUSED Advantage+ lead campaign: campaign → ad set → (creative →
 * ad) per creative. Nothing spends until you set it ACTIVE in Meta.
 */
export async function resolveAudienceInterests(ctx: CampaignContext, names: string[]): Promise<{ interests: AudienceInterest[]; unresolved: string[] }> {
  const interests: AudienceInterest[] = [];
  const unresolved: string[] = [];
  if (names.length > 5) throw new MetaError("Choose at most five audience interests.");
  const matches = await Promise.all([...new Set(names)].map(async (name) => {
    const params = new URLSearchParams({ type: "adinterest", q: name, limit: "25", locale: "en_US" });
    const response = await ctx.graph<{ data?: AudienceInterest[] }>(`search?${params}`);
    const match = response.data?.find((candidate) =>
      typeof candidate.id === "string" && /^\d+$/.test(candidate.id) &&
      typeof candidate.name === "string" && candidate.name.trim().toLowerCase() === name.trim().toLowerCase(),
    );
    return { name, match };
  }));
  const ids = [...new Set(matches.flatMap(({ match }) => match ? [match.id] : []))];
  const statuses = ids.length ? await ctx.graph<{ data?: { id: string; current_status: string }[] }>(`search?${new URLSearchParams({ type: "targetingoptionstatus", targeting_option_list: JSON.stringify(ids) })}`) : { data: [] };
  for (const { name, match } of matches) {
    if (!match || !statuses.data?.some((status) => String(status.id) === match.id && status.current_status === "NORMAL")) unresolved.push(name);
    else if (!interests.some((interest) => interest.id === match.id)) interests.push({ id: match.id, name: match.name });
  }
  return { interests, unresolved };
}

/**
 * #775: put edited words on a launched ad. A new creative is made from the current one (Meta
 * keeps the old creative, so the change can be rolled back by swapping it back), then the ad is
 * pointed at it. Each step is validated by Meta first; the ad goes back to Meta review.
 */
export async function replaceAdCreative(ctx: CampaignContext, adId: string, edit: AdCopyEdit, hooks: {
  /** Runs after Meta validated the new creative, right before the first real write. */
  beforeWrite?: (stored: { previousCreativeId: string }) => Promise<void>;
  /** The new creative exists on Meta (so a failed swap can be reconciled). */
  onCreative?: (creativeId: string) => Promise<void>;
} = {}): Promise<{ adId: string; previousCreativeId: string; creativeId: string }> {
  const acct = ctx.creds.adAccountId;
  const ad = await ctx.graph<{ id: string; account_id?: string; creative?: StoredCreative & { id?: string } }>(
    `${encodeURIComponent(adId)}?fields=id,account_id,creative{id,name,object_story_spec,asset_feed_spec,url_tags}`,
  );
  if (ad.account_id !== acct.replace(/^act_/, "") || !ad.creative?.id) throw new MetaError("This ad isn't in the connected ad account.");
  const form = editedCreativeForm(ad.creative, edit);
  const validate = JSON.stringify(["validate_only"]);
  await ctx.graph(`${acct}/adcreatives`, { method: "POST", form: { ...form, execution_options: validate } });
  await hooks.beforeWrite?.({ previousCreativeId: ad.creative.id });
  const created = await ctx.graph<{ id: string }>(`${acct}/adcreatives`, { method: "POST", form });
  await hooks.onCreative?.(created.id);
  const swap = { creative: JSON.stringify({ creative_id: created.id }) };
  await ctx.graph(encodeURIComponent(adId), { method: "POST", form: { ...swap, execution_options: validate } });
  await ctx.graph(encodeURIComponent(adId), { method: "POST", form: swap });
  const after = await ctx.graph<{ creative?: { id?: string } }>(`${encodeURIComponent(adId)}?fields=creative{id}`);
  if (after.creative?.id !== created.id) throw new MetaError("Meta didn't confirm the new ad text. Refresh and check the ad before trying again.");
  return { adId, previousCreativeId: ad.creative.id, creativeId: created.id };
}

export async function listCampaigns(ctx: CampaignContext, limit = 200): Promise<MetaCampaignSummary[]> {
  const data = await ctx.graph<{ data: MetaCampaignSummary[] }>(
    `${ctx.creds.adAccountId}/campaigns?fields=id,name,status,objective,daily_budget,effective_status,created_time&limit=${limit}`,
  );
  return data.data ?? [];
}

export async function listCampaignsPage(ctx: CampaignContext, after?: string) {
  const query = new URLSearchParams({ fields: "id,name,status,objective,daily_budget,lifetime_budget,account_id", limit: "20" });
  if (after) query.set("after", after);
  const result = await ctx.graph<{ data?: Array<MetaCampaignSummary & { account_id: string; lifetime_budget?: string }>; paging?: { next?: string; cursors?: { after?: string } } }>(`${ctx.creds.adAccountId}/campaigns?${query}`);
  if (!Array.isArray(result.data) || (result.paging?.next && !result.paging.cursors?.after)) throw new MetaError("Campaign listing is incomplete.");
  return { campaigns: result.data, nextCursor: result.paging?.next ? result.paging.cursors!.after! : null };
}

/** #2268: this account's campaigns Meta deleted or archived (the listing above leaves them out). 100 per read, ≤ 5 reads. */
export async function listGoneCampaigns(ctx: CampaignContext): Promise<Map<string, "DELETED" | "ARCHIVED">> {
  const gone = new Map<string, "DELETED" | "ARCHIVED">();
  let after: string | undefined;
  for (let read = 0; read < 5; read++) {
    // Graph v26 refuses `?ids=` and a bare `effective_status` param; `filtering` is the read QA verified live (#2279).
    const query = new URLSearchParams({ fields: "id,status,effective_status", limit: "100",
      filtering: JSON.stringify([{ field: "effective_status", operator: "IN", value: ["DELETED", "ARCHIVED"] }]) });
    if (after) query.set("after", after);
    const result = await ctx.graph<{ data?: Array<{ id?: string; status?: string; effective_status?: string }>; paging?: { next?: string; cursors?: { after?: string } } }>(`${ctx.creds.adAccountId}/campaigns?${query}`);
    if (!Array.isArray(result.data)) throw new MetaError("Campaign listing is incomplete.");
    for (const campaign of result.data) {
      const status = [campaign.effective_status, campaign.status].find((value) => value === "DELETED" || value === "ARCHIVED");
      if (campaign.id && (status === "DELETED" || status === "ARCHIVED")) gone.set(campaign.id, status);
    }
    after = result.paging?.next ? result.paging.cursors?.after : undefined;
    if (!after) break;
  }
  return gone;
}

/** The campaign's daily-budget binding to this account and Page, or why sync must leave it unchanged (#671). */
export async function readBoundCampaign(ctx: CampaignContext, campaign: MetaCampaignSummary & { account_id: string; lifetime_budget?: string }, cappedAdSetIds: readonly string[] = []): Promise<{ dailyBudgetRupees: number; adSetId: string; destination: CampaignDestination } | { skip: CampaignSkipReason }> {
  if (campaign.account_id !== ctx.creds.adAccountId.replace(/^act_/, "")) return { skip: "other_account" };
  if (!["ACTIVE", "PAUSED"].includes(campaign.status)) return { skip: "not_running" };
  if (Number(campaign.lifetime_budget ?? 0) !== 0) return { skip: "lifetime_budget" };
  const response = await ctx.graph<{ data?: Array<{ id: string; status: string; destination_type?: string; daily_budget?: string; lifetime_budget?: string; promoted_object?: { page_id?: string } }>; paging?: { next?: string } }>(
    `${campaign.id}/adsets?fields=id,status,daily_budget,lifetime_budget,promoted_object,destination_type&limit=100`,
  );
  if (!response.data?.length || response.paging?.next) return { skip: "unsupported" };
  const daily = response.data.filter(adSet => !cappedAdSetIds.includes(adSet.id));
  if (!daily.length) return { skip: "capped" };
  let adSetBudget = 0;
  for (const adSet of response.data) {
    if (adSet.promoted_object?.page_id !== ctx.creds.pageId) return { skip: "other_page" };
    if (!["ACTIVE", "PAUSED"].includes(adSet.status)
      || !/^\d+$/.test(adSet.daily_budget ?? "0") || !/^\d+$/.test(adSet.lifetime_budget ?? "0")) return { skip: "unsupported" };
    const capped = cappedAdSetIds.includes(adSet.id);
    if (capped ? Number(adSet.daily_budget ?? 0) !== 0 || Number(adSet.lifetime_budget ?? 0) <= 0 : Number(adSet.lifetime_budget ?? 0) !== 0) {
      return { skip: capped ? "unsupported" : "lifetime_budget" };
    }
    if (!capped) adSetBudget += Number(adSet.daily_budget ?? 0);
  }
  if (!/^\d+$/.test(campaign.daily_budget ?? "0")) return { skip: "unsupported" };
  const campaignBudget = Number(campaign.daily_budget ?? 0);
  const total = campaignBudget > 0 && adSetBudget === 0 ? campaignBudget : campaignBudget === 0 ? adSetBudget : Number.NaN;
  if (!Number.isSafeInteger(total) || total <= 0) return { skip: "unsupported" };
  return { dailyBudgetRupees: total / 100, adSetId: daily[0].id, destination: destinationFromAdSets(daily) };
}

export async function verifyCampaignBinding(ctx: CampaignContext, campaignId: string): Promise<CampaignDestination> {
  return (await readCampaignBinding(ctx, campaignId, false)).destination;
}

/** The binding check; #1903: with `withState` the same two reads also carry the campaign's status and budgets (#2290: and ad-set end times). */
export async function readCampaignBinding(ctx: CampaignContext, campaignId: string, withState: boolean): Promise<{ destination: CampaignDestination; conversionGoal: ConversionGoal | null; state: MetaCampaignState | null }> {
  const node = encodeURIComponent(campaignId);
  const campaign = await ctx.graph<{ id?: string; account_id?: string; status?: string; daily_budget?: string; lifetime_budget?: string }>(
    `${node}?fields=id,account_id${withState ? ",status,daily_budget,lifetime_budget" : ""}`,
  );
  if (campaign.id !== campaignId || campaign.account_id !== ctx.creds.adAccountId.replace(/^act_/, "")) {
    throw new MetaError("Campaign does not match the connected ad account.");
  }
  const adSets = await ctx.graph<{ data?: Array<{ id?: string; status?: string; daily_budget?: string; lifetime_budget?: string; end_time?: string; destination_type?: string; promoted_object?: { page_id?: string; custom_event_type?: string } }>; paging?: { next?: string } }>(
    `${node}/adsets?fields=${withState ? "id,status,daily_budget,lifetime_budget,end_time," : ""}promoted_object,destination_type&limit=100`,
  );
  if (Array.isArray(adSets.data) && !adSets.data.length && !adSets.paging?.next) {
    // #721: a campaign deleted in Meta still answers, but lists no ad sets; its own status says why.
    // Best effort: if Meta can't say, the binding error below still blocks the read or write.
    const state = await ctx.graph<{ status?: string; effective_status?: string }>(`${node}?fields=id,account_id,name,status,effective_status,configured_status`).catch(() => ({} as { status?: string; effective_status?: string }));
    const gone = [state.effective_status, state.status].find((value) => value === "DELETED" || value === "ARCHIVED");
    if (gone === "DELETED" || gone === "ARCHIVED") throw new CampaignGoneError(gone);
  }
  if (!Array.isArray(adSets.data) || !adSets.data.length || adSets.paging?.next
    || adSets.data.some(adSet => adSet.promoted_object?.page_id !== ctx.creds.pageId)) {
    throw new MetaError("Campaign Page binding could not be verified. Review the campaign in Meta.");
  }
  const state: MetaCampaignState | null = withState && typeof campaign.status === "string" ? {
    status: campaign.status, dailyBudget: campaign.daily_budget, lifetimeBudget: campaign.lifetime_budget,
    adSets: adSets.data.map(adSet => ({ id: String(adSet.id ?? ""), status: adSet.status, dailyBudget: adSet.daily_budget, lifetimeBudget: adSet.lifetime_budget, endTime: adSet.end_time })),
  } : null;
  const destination = destinationFromAdSets(adSets.data);
  // #2716: a website leads/sales goal, from the promoted pixel event this read already returns.
  return { destination, conversionGoal: destination === "website" ? conversionGoalFromAdSets(adSets.data) : null, state };
}
