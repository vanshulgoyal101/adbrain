import { isMetaTestLead } from "@/lib/leads/test-lead";

/** #2965 (#2905): an enquiry the owner moved to one of these stages is a real one; "closed" means not interested. */
export const REAL_ENQUIRY_STAGES = ["qualified", "booked", "customer"] as const;

export type RealEnquiryCost = { enough: true; cost: number; real: number } | { enough: false; real: number };

const isReal = (stage: string): boolean => (REAL_ENQUIRY_STAGES as readonly string[]).includes(stage);

/** ₹ per owner-marked real enquiry. No marked enquiry or no spend read is "not enough marked yet", never ₹0. */
export function costPerRealEnquiry(spend: number | null | undefined, real: number): RealEnquiryCost {
  if (!(real > 0) || spend == null || !Number.isFinite(spend) || spend <= 0) return { enough: false, real: Math.max(0, real) };
  return { enough: true, cost: spend / real, real };
}

type MarkedLead = { campaign_id: string | null; workflow_status: string; full_name?: string | null };

/** Real enquiries per campaign, Meta test leads and enquiries without a campaign left out. */
export function realEnquiriesByCampaign(leads: MarkedLead[]): Map<string, number> {
  const counts = new Map<string, number>();
  for (const lead of leads) {
    if (!lead.campaign_id || !isReal(lead.workflow_status) || isMetaTestLead({ full_name: lead.full_name ?? null })) continue;
    counts.set(lead.campaign_id, (counts.get(lead.campaign_id) ?? 0) + 1);
  }
  return counts;
}

/** The figure per campaign; a campaign without a spend row reads as not enough. */
export function costPerRealEnquiryByCampaign(campaigns: { id: string; spend: number | null }[], leads: MarkedLead[]): Map<string, RealEnquiryCost> {
  const real = realEnquiriesByCampaign(leads);
  return new Map(campaigns.map((campaign) => [campaign.id, costPerRealEnquiry(campaign.spend, real.get(campaign.id) ?? 0)]));
}

/** All the given campaigns together: every campaign's spend counts, including those with no marked enquiry. */
export function totalCostPerRealEnquiry(campaigns: { id: string; spend: number | null }[], leads: MarkedLead[]): RealEnquiryCost {
  const real = realEnquiriesByCampaign(leads);
  const ids = new Set(campaigns.map((campaign) => campaign.id));
  let marked = 0;
  for (const [id, count] of real) if (ids.has(id)) marked += count;
  return costPerRealEnquiry(campaigns.reduce((sum, campaign) => sum + (campaign.spend ?? 0), 0), marked);
}
