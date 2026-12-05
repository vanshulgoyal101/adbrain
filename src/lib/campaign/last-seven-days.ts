import { cardResultCount } from "@/lib/campaign/card-figures";
import type { CampaignDestination } from "@/lib/campaign/outcomes";

const IST_OFFSET_MS = 5.5 * 3_600_000;
const DAY_MS = 86_400_000;

/** The stored, cumulative figures a day is read from (`campaign_results`). */
export type DaySnapshot = {
  fetched_at: string; spend: number | string; leads?: number | null; conversations?: number | null; cpl?: number | null;
  cost_per_conversation?: number | null; landing_page_views?: number | null; link_clicks?: number | null; conversions?: number | null;
};
export type CampaignDay = { day: string; spend: number; results: number; today: boolean };

/** The IST midnight that starts the day `back` days before the one holding `now`, as epoch ms. */
function dayStart(now: Date, back: number): number {
  const ist = new Date(now.getTime() + IST_OFFSET_MS);
  return Date.UTC(ist.getUTCFullYear(), ist.getUTCMonth(), ist.getUTCDate() - back) - IST_OFFSET_MS;
}

/** The first instant covered by `lastSevenDays`' earliest day; the route reads one snapshot before it as the baseline. */
export const windowStart = (now: Date) => new Date(dayStart(now, 6)).toISOString();

/**
 * #3317: the last 7 India days, oldest first, from stored snapshots only (no Meta call). Snapshots are cumulative and
 * insert-only, so a day is the latest snapshot at its end minus the latest at the end of the day before. A day before
 * the first snapshot is zero, and today ends at `now`, so it is partial. A decrease never shows as negative.
 */
export function lastSevenDays(
  snapshots: readonly DaySnapshot[], now: Date, destination: CampaignDestination | string | null | undefined, objective?: string | null,
): CampaignDay[] {
  const sorted = snapshots
    .map((snapshot) => ({ at: Date.parse(snapshot.fetched_at), snapshot }))
    .filter((entry) => Number.isFinite(entry.at))
    .sort((a, b) => a.at - b.at);
  const cumulative = (until: number) => {
    const entry = sorted.filter((candidate) => candidate.at < until).at(-1)?.snapshot;
    return { spend: entry ? Number(entry.spend) || 0 : 0, results: entry ? cardResultCount(destination as CampaignDestination, { ...entry, spend: Number(entry.spend) || 0, cpl: entry.cpl ?? null, cost_per_conversation: entry.cost_per_conversation ?? null, conversations: entry.conversations ?? null, leads: entry.leads ?? 0, landing_page_views: entry.landing_page_views ?? 0, link_clicks: entry.link_clicks ?? null }, objective) : 0 };
  };
  const days: CampaignDay[] = [];
  for (let back = 6; back >= 0; back--) {
    const start = dayStart(now, back);
    const end = back === 0 ? now.getTime() + 1 : start + DAY_MS;
    const before = cumulative(start);
    const after = cumulative(end);
    days.push({
      day: new Date(start + IST_OFFSET_MS).toISOString().slice(0, 10),
      spend: Math.max(0, after.spend - before.spend),
      results: Math.max(0, after.results - before.results),
      today: back === 0,
    });
  }
  return days;
}
