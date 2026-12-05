import { perEnquiry } from "@/lib/alerts/daily-results";
import { lastSevenDays, type DaySnapshot } from "@/lib/campaign/last-seven-days";
import type { CampaignSnapshots } from "@/lib/home/campaign-snapshots";
import type { Campaign } from "@/lib/types";

export type YesterdaySummary = { spend: number; enquiries: number; each: number | null };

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

export function loadYesterday(snapshots: CampaignSnapshots, campaigns: Pick<Campaign, "id" | "destination" | "objective">[], now = new Date()): YesterdaySummary | null {
  return yesterdaySummary(campaigns, campaigns.map((campaign) => snapshots.get(campaign.id) ?? []), now);
}
