import type { SupabaseClient } from "@supabase/supabase-js";
import { lastDays, type DaySnapshot } from "@/lib/campaign/last-seven-days";
import { readSnapshots } from "@/lib/home/yesterday";
import { isWaiting, WAITING_COLUMNS, type WaitingLeadRow } from "@/lib/leads/waiting";
import type { MetaProblem } from "@/lib/meta/account-problem";
import type { Campaign } from "@/lib/types";

/** #3334: Home never lists more than this. */
export const NEEDS_YOU_MAX = 3;
/** An enquiry unanswered this long needs the owner. */
export const WAITING_HOURS = 2;
/** A campaign that spent with no enquiry for this many full days needs a look. */
export const STALLED_DAYS = 3;

export type NeedsYouItem =
  | { kind: "waiting"; count: number; href: "/leads" }
  | { kind: "stalled"; campaignId: string; name: string; spend: number; href: "/campaigns" }
  | { kind: "meta_problem"; problem: MetaProblem; href: string };

/**
 * #3334: what needs the owner today, most urgent first, at most three: enquiries unanswered over 2 hours, then
 * campaigns with spend and no enquiry for 3 days (biggest spend first), then a stored Meta account problem.
 * Empty when all is well. Pure; the loader below supplies the facts.
 */
export function needsYou(input: {
  waitingOverTwoHours: number;
  stalled: readonly { campaignId: string; name: string; spend: number }[];
  metaProblem?: MetaProblem | null;
}): NeedsYouItem[] {
  const items: NeedsYouItem[] = [];
  if (input.waitingOverTwoHours > 0) items.push({ kind: "waiting", count: input.waitingOverTwoHours, href: "/leads" });
  for (const campaign of [...input.stalled].sort((a, b) => b.spend - a.spend)) {
    items.push({ kind: "stalled", ...campaign, href: "/campaigns" });
  }
  if (input.metaProblem) {
    const action = input.metaProblem.action;
    items.push({ kind: "meta_problem", problem: input.metaProblem, href: action?.kind === "open_meta" ? action.url : "/campaigns" });
  }
  return items.slice(0, NEEDS_YOU_MAX);
}

/** Enquiries still waiting for a first reply that arrived more than `WAITING_HOURS` ago, by the inbox's own rule. */
export function waitingOverTwoHours(rows: readonly WaitingLeadRow[], now: number): number {
  return rows.filter((row) => isWaiting(row, now) && Date.parse(row.created_time ?? row.created_at) <= now - WAITING_HOURS * 3_600_000).length;
}

/** The spend over the last 3 full IST days when the campaign had spend and no result on any of them; else null. */
export function stalledSpend(snapshots: readonly DaySnapshot[], now: Date, campaign: Pick<Campaign, "destination" | "objective">): number | null {
  const days = lastDays(snapshots, now, campaign.destination, campaign.objective, STALLED_DAYS + 1).slice(0, STALLED_DAYS);
  const spend = days.reduce((total, day) => total + day.spend, 0);
  return Math.round(spend) > 0 && days.every((day) => day.results === 0) ? spend : null;
}

/** Reads with the owner's client (RLS). A failed read of one fact leaves that fact out, never Home. */
export async function loadNeedsYou(
  database: Pick<SupabaseClient, "from">,
  input: { businessId: string; campaigns: Pick<Campaign, "id" | "name" | "status" | "destination" | "objective" | "meta_campaign_id">[]; metaProblem?: MetaProblem | null },
  now = new Date(),
): Promise<NeedsYouItem[]> {
  const running = input.campaigns.filter((campaign) => campaign.status === "active" && campaign.meta_campaign_id);
  const [waiting, stalled] = await Promise.all([
    database.from("leads").select(WAITING_COLUMNS).eq("business_id", input.businessId).eq("workflow_status", "new").is("first_contacted_at", null)
      .lte("created_at", new Date(now.getTime() - WAITING_HOURS * 3_600_000).toISOString()).limit(1000)
      .then(({ data, error }) => (error ? 0 : waitingOverTwoHours((data ?? []) as WaitingLeadRow[], now.getTime())), () => 0),
    Promise.all(running.map(async (campaign) => {
      const spend = stalledSpend(await readSnapshots(database, campaign.id, now, STALLED_DAYS + 1), now, campaign);
      return spend === null ? null : { campaignId: campaign.id, name: campaign.name ?? "", spend };
    }).map((read) => read.catch(() => null))),
  ]);
  return needsYou({ waitingOverTwoHours: waiting, stalled: stalled.filter((entry) => entry !== null), metaProblem: input.metaProblem });
}
