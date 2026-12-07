import type { Campaign } from "@/lib/types";

export type FirstStepId = "brand" | "ad" | "launch" | "enquiry";
export type FirstStep = { id: FirstStepId; href: string; state: "done" | "next" | "later" };

const HREF: Record<FirstStepId, string> = { brand: "/brand", ad: "/create", launch: "/campaigns", enquiry: "/leads" };

/**
 * #3307 (#1226): Home's four steps to the first enquiry, from data Home already holds: business facts saved, a first ad
 * made, a campaign running or paused in Meta, an enquiry in. Null once there is an enquiry (nothing left to show).
 */
export function homeFirstSteps(input: {
  hasBusiness: boolean; creatives: number; campaigns: readonly Pick<Campaign, "meta_campaign_id" | "status">[]; enquiries: number;
}): FirstStep[] | null {
  if (input.enquiries > 0) return null;
  const done: Record<FirstStepId, boolean> = {
    brand: input.hasBusiness,
    ad: input.creatives > 0,
    // An ended campaign can bring no enquiry, so the step is only done while one is running or paused (#3542).
    launch: input.campaigns.some((campaign) => Boolean(campaign.meta_campaign_id) && (campaign.status === "active" || campaign.status === "paused")),
    enquiry: false,
  };
  const ids = Object.keys(HREF) as FirstStepId[];
  const next = ids.find((id) => !done[id]);
  return ids.map((id) => ({ id, href: HREF[id], state: done[id] ? "done" : id === next ? "next" : "later" }));
}
