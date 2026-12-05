import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { getCampaigns, getLatestResults, getPrimaryBusiness, getSpendLimits } from "@/lib/supabase/queries";
import { readAlertSettings } from "@/lib/alerts/settings-read";
import { buildBusinessExport, LEAD_COLUMNS } from "@/lib/export/business-data";
import { observeRoute } from "@/lib/observability/logger";
import { rateLimitResponse } from "@/lib/security/rate-limit";
import { ownerError } from "@/i18n/request-locale";
import type { Lead } from "@/lib/types";

const MAX_ENQUIRIES = 10_000;

/** #3349: everything AdBrain holds about the signed-in owner's business as one JSON file. Read-only, this business only, no tokens or Meta ids. */
export const GET = observeRoute("/api/my-data", "GET", async () => {
  try {
    const database = await createClient();
    const { data: { user } } = await database.auth.getUser();
    if (!user) return NextResponse.json({ error: await ownerError("signInRequired") }, { status: 401 });
    const limited = await rateLimitResponse(`my-data:${user.id}`, { limit: 5, windowMs: 10 * 60_000 });
    if (limited) return limited;
    const business = await getPrimaryBusiness();
    if (!business) return NextResponse.json({ error: await ownerError("businessMissing") }, { status: 404 });
    const [campaigns, spendLimits, alerts, enquiries] = await Promise.all([
      getCampaigns(business.id),
      getSpendLimits(business.id),
      readAlertSettings(business.id).catch(() => null),
      database.from("leads").select(["business_id", ...LEAD_COLUMNS].join(", ")).eq("business_id", business.id)
        .order("created_at", { ascending: false }).limit(MAX_ENQUIRIES).returns<Lead[]>(),
    ]);
    if (enquiries.error) throw new Error("Enquiries could not be read.");
    const results = await getLatestResults(campaigns.map((campaign) => campaign.id));
    const body = buildBusinessExport({ business, campaigns, results, leads: enquiries.data ?? [], spendLimits, alerts, exportedAt: new Date() });
    return new NextResponse(JSON.stringify(body, null, 2), { headers: {
      "Content-Type": "application/json; charset=utf-8", "Content-Disposition": 'attachment; filename="adbrain-my-data.json"', "Cache-Control": "private, no-store",
    } });
  } catch {
    return NextResponse.json({ error: await ownerError("dataDownloadFailed") }, { status: 503 });
  }
});
