import { NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { getPrimaryBusiness } from "@/lib/supabase/queries";
import { getLeadPage } from "@/lib/leads/queries";
import { bulkLeadStatusSchema } from "@/lib/leads/filters";
import { recordCustomerMark } from "@/lib/leads/customer-event";
import { observeRoute } from "@/lib/observability/logger";
import { logEvent } from "@/lib/audit";
import { rateLimitResponse } from "@/lib/security/rate-limit";
import { ownerError } from "@/i18n/request-locale";

export const GET = observeRoute("/api/leads", "GET", async (request: Request) => {
  try {
    const database = await createClient();
    const { data: { user } } = await database.auth.getUser();
    if (!user) return NextResponse.json({ error: await ownerError("signInRequired") }, { status: 401 });
    const business = await getPrimaryBusiness();
    if (!business) return NextResponse.json({ error: await ownerError("businessMissing") }, { status: 404 });
    const page = await getLeadPage(business.id, Object.fromEntries(new URL(request.url).searchParams));
    return NextResponse.json(page, { headers: { "Cache-Control": "private, no-store" } });
  } catch (error) {
    const invalid = error instanceof z.ZodError || error instanceof SyntaxError;
    return NextResponse.json({ error: invalid ? "Invalid enquiry filters." : "We couldn't load your enquiries. Reload the page." }, { status: invalid ? 400 : 503 });
  }
});

/** #1761: the owner deletes every enquiry of one of their campaigns (see DELETE /api/leads/[id]). */
export const DELETE = observeRoute("/api/leads", "DELETE", async (request: Request) => {
  const database = await createClient();
  const { data: { user } } = await database.auth.getUser();
  if (!user) return NextResponse.json({ error: await ownerError("signInRequired") }, { status: 401 });
  const campaignId = z.uuid().safeParse(new URL(request.url).searchParams.get("campaignId"));
  if (!campaignId.success) return NextResponse.json({ error: await ownerError("chooseCampaign") }, { status: 400 });
  const limited = await rateLimitResponse(`lead-erase:${user.id}`, { limit: 60, windowMs: 5 * 60_000 });
  if (limited) return limited;
  const business = await getPrimaryBusiness();
  if (!business) return NextResponse.json({ error: await ownerError("businessMissing") }, { status: 404 });
  const { data: campaign } = await database.from("campaigns").select("id").eq("id", campaignId.data).eq("business_id", business.id).maybeSingle();
  if (!campaign) return NextResponse.json({ error: await ownerError("campaignNotFound") }, { status: 404 });
  const { data, error } = await database.rpc("leads_erase", { p_business_id: business.id, p_campaign_id: campaignId.data });
  if (error) return NextResponse.json({ error: await ownerError("enquiriesNotDeleted") }, { status: 503 });
  await logEvent({ businessId: business.id, action: "leads.deleted", entityType: "campaign", entityId: campaignId.data, details: { count: data ?? 0 } });
  return NextResponse.json({ ok: true, deleted: data ?? 0 });
});


/**
 * #3332: one status for several enquiries in one tenant-scoped update. Ids that aren't this business's come back in
 * `failed` (so the screen can name them) and change nothing; the owner's RLS client and the business filter both apply.
 */
export const PATCH = observeRoute("/api/leads", "PATCH", async (request: Request) => {
  try {
    const database = await createClient();
    const { data: { user } } = await database.auth.getUser();
    if (!user) return NextResponse.json({ error: await ownerError("signInRequired") }, { status: 401 });
    const { ids: asked, workflow_status } = bulkLeadStatusSchema.parse(await request.json());
    const ids = [...new Set(asked)];
    const limited = await rateLimitResponse(`lead-bulk:${user.id}`, { limit: 30, windowMs: 5 * 60_000 });
    if (limited) return limited;
    const business = await getPrimaryBusiness();
    if (!business) return NextResponse.json({ error: await ownerError("businessMissing") }, { status: 404 });
    const own = await database.from("leads").select("id, workflow_status").in("id", ids).eq("business_id", business.id);
    if (own.error) throw new Error("Save failed");
    const before = new Map((own.data ?? []).map(row => [row.id as string, row.workflow_status as string | null]));
    const found = ids.filter(id => before.has(id));
    let updated: { id: string; workflow_status: string; campaign_id: string | null }[] = [];
    if (found.length) {
      const saved = await database.from("leads").update({ workflow_status }).in("id", found).eq("business_id", business.id).select("id, workflow_status, campaign_id");
      if (saved.error) throw new Error("Save failed");
      updated = saved.data ?? [];
    }
    for (const row of updated) {
      if ((before.get(row.id) === "customer") !== (row.workflow_status === "customer")) {
        recordCustomerMark({ businessId: business.id, campaignId: row.campaign_id, source: "inbox", undone: row.workflow_status !== "customer" });
      }
    }
    const done = new Set(updated.map(row => row.id));
    return NextResponse.json(
      { updated: updated.map(row => ({ id: row.id, workflow_status: row.workflow_status })), failed: ids.filter(id => !done.has(id)).map(id => ({ id })) },
      { headers: { "Cache-Control": "private, no-store" } },
    );
  } catch (error) {
    const invalid = error instanceof z.ZodError || error instanceof SyntaxError;
    return NextResponse.json({ error: invalid ? "Invalid enquiries." : "Your status wasn't saved. Try again." }, { status: invalid ? 400 : 503 });
  }
});
