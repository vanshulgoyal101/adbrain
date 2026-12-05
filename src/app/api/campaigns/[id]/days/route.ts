import { NextResponse } from "next/server";
import { apiError } from "@/lib/api";
import { ownerError } from "@/i18n/request-locale";
import { lastDays, weekComparison, windowStart, type DaySnapshot } from "@/lib/campaign/last-seven-days";
import { observeRoute } from "@/lib/observability/logger";
import { createClient } from "@/lib/supabase/server";

export const runtime = "nodejs";

const COLUMNS = "fetched_at, spend, leads, cpl, conversations, cost_per_conversation, landing_page_views, link_clicks, conversions";

/** #3317: a campaign's last 7 days (spend and results per day), with #3335's week-on-week line from stored snapshots. Read-only; no Meta call. */
export const GET = observeRoute("/api/campaigns/[id]/days", "GET", async (
  _req: Request,
  { params }: { params: Promise<{ id: string }> },
) => {
  const { id } = await params;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return apiError("Unauthorized", 401);

  // RLS scopes every read to the owner's own campaigns.
  const { data: campaign } = await supabase.from("campaigns").select("id, destination, objective").eq("id", id).maybeSingle();
  if (!campaign) return apiError(await ownerError("campaignNotFound"), 404);
  const now = new Date();
  const since = windowStart(now, 14);
  const [inside, baseline] = await Promise.all([
    supabase.from("campaign_results").select(COLUMNS).eq("campaign_id", id).gte("fetched_at", since).order("fetched_at").limit(1000),
    supabase.from("campaign_results").select(COLUMNS).eq("campaign_id", id).lt("fetched_at", since).order("fetched_at", { ascending: false }).limit(1),
  ]);
  if (inside.error || baseline.error) return apiError("Results are unavailable. Try again.", 503);
  const snapshots = [...(baseline.data ?? []), ...(inside.data ?? [])] as DaySnapshot[];
  const fortnight = lastDays(snapshots, now, campaign.destination, campaign.objective, 14);
  return NextResponse.json({
    ok: true,
    days: fortnight.slice(-7),
    comparison: weekComparison(fortnight),
    syncedAt: snapshots.at(-1)?.fetched_at ?? null,
  });
});
