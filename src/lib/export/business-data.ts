import type { Business, Campaign, CampaignResult, Lead } from "@/lib/types";

/** #3349: only these columns ever leave in the owner's download. A column not listed (tokens, Meta ids, raw payloads, owner ids) is never copied. */
const BUSINESS = ["name", "vertical", "website", "description", "brand_voice", "primary_color", "secondary_color", "font", "languages", "locations", "target_audience", "usps", "offers", "logo_url", "phone", "email", "address", "default_destination", "created_at", "updated_at"] as const;
const CAMPAIGN = ["id", "name", "objective", "destination", "daily_budget", "status", "launched_at", "created_at"] as const;
const RESULT = ["impressions", "clicks", "leads", "spend", "cpl", "conversations", "cost_per_conversation", "whatsapp_opens", "landing_page_views", "link_clicks", "conversions", "conversion_value", "fetched_at"] as const;
export const LEAD_COLUMNS = ["id", "campaign_id", "source", "form_name", "full_name", "phone", "email", "city", "created_time", "created_at", "workflow_status", "follow_up_note", "first_contacted_at", "contact_kind", "qualified_answer"] as const;

function pick<Row extends object, Key extends keyof Row & string>(row: Row, keys: readonly Key[]): Pick<Row, Key> {
  const out: Partial<Pick<Row, Key>> = {};
  for (const key of keys) if (key in row) out[key] = row[key];
  return out as Pick<Row, Key>;
}

export type BusinessExportInput = {
  business: Business;
  campaigns: readonly Campaign[];
  results: Readonly<Record<string, CampaignResult>>;
  leads: readonly Lead[];
  spendLimits: { weeklyCapRupees: number | null; alertPct: number; autoPause: boolean };
  alerts: { leadAlerts: boolean; dailyResults: boolean; language: string; number: string | null; optedOut: boolean } | null;
  exportedAt: Date;
};

/** The one JSON document behind Settings → "Download my data": this business's facts, campaigns with their stored results, enquiries and alert settings. */
export function buildBusinessExport(input: BusinessExportInput) {
  const { business, campaigns, results, leads, spendLimits, alerts, exportedAt } = input;
  return {
    exportedAt: exportedAt.toISOString(),
    business: pick(business, BUSINESS),
    campaigns: campaigns.filter((campaign) => campaign.business_id === business.id).map((campaign) => ({
      ...pick(campaign, CAMPAIGN),
      results: results[campaign.id] ? pick(results[campaign.id], RESULT) : null,
    })),
    enquiries: leads.filter((lead) => lead.business_id === business.id).map((lead) => pick(lead, LEAD_COLUMNS)),
    settings: {
      spend: spendLimits,
      alerts: alerts && { leadAlerts: alerts.leadAlerts, dailyResults: alerts.dailyResults, language: alerts.language, number: alerts.number, optedOut: alerts.optedOut },
    },
  };
}
