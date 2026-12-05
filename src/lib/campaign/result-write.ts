import type { CampaignInsights } from "@/lib/meta/insights";

export function campaignResultValues(campaignId: string, insights: CampaignInsights) {
  return {
    campaign_id: campaignId,
    destination: insights.destination ?? "unknown",
    period_start: insights.periodStart ?? null,
    period_end: insights.periodEnd ?? null,
    impressions: insights.impressions,
    clicks: insights.clicks,
    leads: insights.leads,
    spend: insights.spend,
    cpl: insights.cpl,
    ...(insights.conversations !== undefined ? {
      conversations: insights.conversations,
      cost_per_conversation: insights.costPerConversation ?? null,
      whatsapp_opens: insights.whatsappOpens ?? null,
    } : {}),
    ...(insights.landingPageViews !== undefined ? { landing_page_views: insights.landingPageViews } : {}),
    ...(insights.linkClicks !== undefined ? { link_clicks: insights.linkClicks } : {}),
    ...(insights.conversionGoal ? {
      conversions: insights.conversions ?? null,
      conversion_value: insights.conversionValue ?? null,
      cost_per_conversion: insights.costPerConversion ?? null,
    } : {}),
  };
}
