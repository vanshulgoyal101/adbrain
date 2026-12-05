import { cappedRunEnded, runningNow } from "@/lib/campaign/activation";
import { campaignAttention } from "@/lib/campaign/health";
import { goneInMeta, pausedInMeta } from "@/lib/campaign/gone-in-meta";
import type { Campaign } from "@/lib/types";

/** #3304: the Campaigns list's groups, the ones that need the owner first. */
export const LIST_GROUPS = ["needs_action", "running", "in_review", "paused", "ended"] as const;
export type ListGroup = (typeof LIST_GROUPS)[number];

type Review = { state: string };

/** Reads only what the list already holds: the row (with its health flags) and the ad reviews from Refresh. */
export function listGroup(campaign: Campaign, { reviews, now = Date.now() }: { reviews?: readonly Review[]; now?: number }): ListGroup {
  const gone = goneInMeta(campaign) !== null;
  if (gone || campaign.status === "completed" || (campaign.status === "active" && cappedRunEnded(campaign.raw, now))) return "ended";
  if (campaignAttention(campaign) !== null || reviews?.some((review) => review.state === "rejected" || review.state === "issues")) return "needs_action";
  if (reviews?.some((review) => review.state === "in_review")) return "in_review";
  return runningNow(campaign, now) && !pausedInMeta(campaign) ? "running" : "paused";
}

export type StatusKey = ListGroup | "draft" | "deletedInMeta" | "archivedInMeta" | "pausedInMeta";

/** The card's one status word (`card.status.<key>`): a Meta-side deletion or pause says so, in the owner's language. */
export function statusKey(campaign: Campaign, context: { reviews?: readonly Review[]; now?: number }): StatusKey {
  const gone = goneInMeta(campaign);
  if (gone) return gone === "Deleted in Meta" ? "deletedInMeta" : "archivedInMeta";
  if (pausedInMeta(campaign)) return "pausedInMeta";
  const group = listGroup(campaign, context);
  return group === "paused" && campaign.status === "draft" ? "draft" : group;
}

/** Needs action → running → in review → paused → ended; newest first within each. Stable for equal times. */
export function orderCampaigns(campaigns: readonly Campaign[], context: { reviews: Record<string, readonly Review[]>; now?: number }): Campaign[] {
  const rank = new Map(campaigns.map((campaign) => [campaign.id, LIST_GROUPS.indexOf(listGroup(campaign, { reviews: context.reviews[campaign.id], now: context.now }))]));
  return [...campaigns].sort((a, b) => rank.get(a.id)! - rank.get(b.id)! || Date.parse(b.created_at) - Date.parse(a.created_at) || 0);
}
