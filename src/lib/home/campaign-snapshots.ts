import type { SupabaseClient } from "@supabase/supabase-js";
import { windowStart, type DaySnapshot } from "@/lib/campaign/last-seven-days";
import { weekBounds } from "@/lib/home/week-summary";
import type { Campaign } from "@/lib/types";

/** A stored cumulative snapshot with every column Home's three readers use. */
export type HomeSnapshot = DaySnapshot & { whatsapp_opens?: number | null };
/** Each campaign's stored snapshots, oldest first; a campaign with none is absent. */
export type CampaignSnapshots = Map<string, HomeSnapshot[]>;

const COLUMNS = "campaign_id, fetched_at, spend, leads, cpl, conversations, whatsapp_opens, cost_per_conversation, landing_page_views, link_clicks, conversions";
const PAGE = 1000;
/** A stop for a runaway read: 20 pages is 20 000 rows, far past hourly results for any owner's campaigns over three weeks. */
const MAX_PAGES = 20;

/** The oldest instant Home reads: 14 IST days back, or last Monday when that is earlier (the Monday card). */
export function homeWindowStart(now: Date): string {
  const days = windowStart(now, 14);
  const { lastStart } = weekBounds(now);
  return days < lastStart ? days : lastStart;
}

/** How far before the window the one read still looks for each campaign's baseline snapshot. */
const BASELINE_DAYS = 7;

/**
 * #3341: one RLS-scoped read of `campaign_results` for all launched campaigns, shared by Home's yesterday line,
 * needs-you list and Monday card (it was two reads per campaign for each). The read reaches 7 days before the window
 * so each campaign's baseline comes with it; the read pages with range() until the rows run out (hourly results are about 500 rows per active campaign over
 * 21 days), newest first so a stop at the page cap loses the oldest rows, not today's. Only a campaign that is older than that and has no row before the window (paused for weeks, or crowded
 * out) costs one extra baseline read. Throws when a read fails.
 */
export async function readCampaignSnapshots(
  database: Pick<SupabaseClient, "from">,
  campaigns: readonly Pick<Campaign, "id" | "created_at">[],
  now: Date,
): Promise<CampaignSnapshots> {
  const snapshots: CampaignSnapshots = new Map();
  if (campaigns.length === 0) return snapshots;
  const from = homeWindowStart(now);
  const floor = new Date(Date.parse(from) - BASELINE_DAYS * 86_400_000).toISOString();
  const rows: unknown[] = [];
  for (let page = 0; page < MAX_PAGES; page++) {
    const { data, error } = await database.from("campaign_results").select(COLUMNS)
      .in("campaign_id", campaigns.map((campaign) => campaign.id)).gte("fetched_at", floor)
      .order("fetched_at", { ascending: false }).order("id", { ascending: false }).range(page * PAGE, page * PAGE + PAGE - 1);
    if (error) throw new Error("Results could not be read.");
    rows.push(...(data ?? []));
    if ((data ?? []).length < PAGE) break;
  }
  for (const row of rows.reverse() as (HomeSnapshot & { campaign_id: string })[]) {
    snapshots.set(row.campaign_id, [...(snapshots.get(row.campaign_id) ?? []), row]);
  }
  const lacking = campaigns.filter((campaign) => Date.parse(campaign.created_at ?? "") < Date.parse(floor)
    && !(snapshots.get(campaign.id) ?? []).some((row) => row.fetched_at < from));
  await Promise.all(lacking.map(async (campaign) => {
    const { data: baseline, error: baselineError } = await database.from("campaign_results").select(COLUMNS)
      .eq("campaign_id", campaign.id).lt("fetched_at", snapshots.get(campaign.id)?.[0]?.fetched_at ?? from)
      .order("fetched_at", { ascending: false }).limit(1);
    if (baselineError) throw new Error("Results could not be read.");
    if (baseline?.length) snapshots.set(campaign.id, [baseline[0] as HomeSnapshot, ...(snapshots.get(campaign.id) ?? [])]);
  }));
  return snapshots;
}

/** The latest snapshot of a campaign strictly before `at` (ISO), or null. */
export function snapshotBefore(rows: readonly HomeSnapshot[] | undefined, at: string): HomeSnapshot | null {
  const limit = Date.parse(at);
  return (rows ?? []).filter((row) => Date.parse(row.fetched_at) < limit).at(-1) ?? null;
}
