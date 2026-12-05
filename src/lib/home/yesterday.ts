import type { SupabaseClient } from "@supabase/supabase-js";
import { perEnquiry } from "@/lib/alerts/daily-results";
import { lastSevenDays, windowStart, type DaySnapshot } from "@/lib/campaign/last-seven-days";
import type { Campaign } from "@/lib/types";

export type YesterdaySummary = { spend: number; enquiries: number; each: number | null };

const COLUMNS = "fetched_at, spend, leads, cpl, conversations, cost_per_conversation, landing_page_views, link_clicks, conversions";

/**
 * #701: yesterday (IST) across the campaigns, from each one's stored per-day figures (#3317), summed.
 * Null on a day with no spend and no enquiry, so a new owner never sees an empty line.
 */
export function yesterdaySummary(
  campaigns: Pick<Campaign, "destination" | "objective">[],
  snapshots: DaySnapshot[][],
  now: Date,
): YesterdaySummary | null {
  let spend = 0;
  let enquiries = 0;
  campaigns.forEach((campaign, index) => {
    const yesterday = lastSevenDays(snapshots[index] ?? [], now, campaign.destination, campaign.objective).at(-2);
    if (!yesterday) return;
    spend += Number.isFinite(yesterday.spend) ? yesterday.spend : 0;
    enquiries += Number.isFinite(yesterday.results) ? yesterday.results : 0;
  });
  if (Math.round(spend) <= 0 && enquiries <= 0) return null;
  return { spend, enquiries, each: perEnquiry(spend, enquiries) };
}

/** One campaign's stored snapshots for the last `count` IST days, plus one before them as the baseline; throws when a read fails. */
export async function readSnapshots(database: Pick<SupabaseClient, "from">, campaignId: string, now: Date, count: number): Promise<DaySnapshot[]> {
  const since = windowStart(now, count);
  const [inside, baseline] = await Promise.all([
    database.from("campaign_results").select(COLUMNS).eq("campaign_id", campaignId).gte("fetched_at", since).order("fetched_at").limit(1000),
    database.from("campaign_results").select(COLUMNS).eq("campaign_id", campaignId).lt("fetched_at", since).order("fetched_at", { ascending: false }).limit(1),
  ]);
  if (inside.error || baseline.error) throw new Error("Results could not be read.");
  return [...(baseline.data ?? []), ...(inside.data ?? [])] as DaySnapshot[];
}

/** Reads the snapshots with the owner's own client (RLS); throws when a read fails, so Home leaves the line out. */
export async function loadYesterday(
  database: Pick<SupabaseClient, "from">,
  campaigns: Pick<Campaign, "id" | "destination" | "objective">[],
  now = new Date(),
): Promise<YesterdaySummary | null> {
  const perCampaign = await Promise.all(campaigns.map((campaign) => readSnapshots(database, campaign.id, now, 7)));
  return yesterdaySummary(campaigns, perCampaign, now);
}
