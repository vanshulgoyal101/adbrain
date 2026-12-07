import { NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { getCampaigns, getPrimaryBusiness } from "@/lib/supabase/queries";
import { getLeadPage } from "@/lib/leads/queries";
import { leadsCsv } from "@/lib/leads/csv";
import { marketFor } from "@/domain/market";
import { isMetaTestLead } from "@/lib/leads/test-lead";
import { parseInboxFilters } from "@/lib/leads/inbox-url";
import { observeRoute } from "@/lib/observability/logger";
import { ownerError, requestWords } from "@/i18n/request-locale";
import { enquiriesTranslator } from "@/i18n/words";
import type { Lead } from "@/lib/types";

const MAX_ROWS = 5000;

/** #3324: the filtered Enquiries list as a CSV the owner opens in Excel; only this business's rows, same filters as the screen. */
export const GET = observeRoute("/api/leads/export", "GET", async (request: Request) => {
  try {
    const database = await createClient();
    const { data: { user } } = await database.auth.getUser();
    if (!user) return NextResponse.json({ error: await ownerError("signInRequired") }, { status: 401 });
    const business = await getPrimaryBusiness();
    if (!business) return NextResponse.json({ error: await ownerError("businessMissing") }, { status: 404 });
    const params = Object.fromEntries(new URL(request.url).searchParams);
    const { status, campaign } = parseInboxFilters(params);
    const filters = { query: params.query ?? "", status, contact: params.contact ?? "all", sort: params.sort ?? "newest", limit: 100 };
    const leads: Lead[] = [];
    let cursor: string | null = null;
    do {
      const page: Awaited<ReturnType<typeof getLeadPage>> = await getLeadPage(business.id, cursor ? { ...filters, cursor } : filters);
      leads.push(...page.leads.filter((lead) => lead.business_id === business.id && !isMetaTestLead(lead) && (!campaign || lead.campaign_id === campaign)));
      cursor = page.nextCursor;
    } while (cursor && leads.length < MAX_ROWS);
    const [campaigns, words] = await Promise.all([getCampaigns(business.id).catch(() => []), requestWords("enquiries")]);
    const names = new Map(campaigns.map((item) => [item.id, item.name ?? ""]));
    const t = enquiriesTranslator(words);
    const body = leadsCsv(leads.slice(0, MAX_ROWS), {
      name: t("export.name"), phone: t("export.phone"), campaign: t("export.campaign"), status: t("export.status"), received: t("export.received"),
    }, (id) => (id ? names.get(id) ?? "" : ""), (value) => t(`status.${value}` as "status.new"), business.timezone ?? marketFor(business.country).timezone);
    return new NextResponse(body, { headers: {
      "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": 'attachment; filename="enquiries.csv"', "Cache-Control": "private, no-store",
    } });
  } catch (error) {
    const invalid = error instanceof z.ZodError || error instanceof SyntaxError;
    return NextResponse.json({ error: invalid ? "Invalid enquiry filters." : "We couldn't prepare the download. Try again." }, { status: invalid ? 400 : 503 });
  }
});
