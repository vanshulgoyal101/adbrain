import { marketFor } from "@/domain/market";
import { observeRoute } from "@/lib/observability/logger";
import { ownerError } from "@/i18n/request-locale";
import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { getPrimaryBusiness } from "@/lib/supabase/queries";
import { logEvent } from "@/lib/audit";
import { z } from "zod";
import { getConnectionStatus, requireOwnedBusiness } from "@/services/meta-connection";
import { isSupportedAdAccountCurrency } from "@/lib/meta-shared/ad-account-money";

export const runtime = "nodejs";

/** Save a business's spend guardrail settings. */
export const POST = observeRoute("/api/spend-limits", "POST", handlePOST);

async function handlePOST(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: await ownerError("signInRequired") }, { status: 401 });
  }

  const business = await getPrimaryBusiness();
  if (!business) {
    return NextResponse.json({ error: await ownerError("businessNotFound") }, { status: 400 });
  }

  const parsed = z.object({
    weeklyCapRupees: z.number().int().positive().max(2_147_483_647).nullable(),
    alertPct: z.number().int().min(1).max(100),
    autoPause: z.boolean(),
  }).strict().safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: await ownerError("spendLimitsInvalid") }, { status: 422 });
  }
  const body = parsed.data;

  const cap = body.weeklyCapRupees;
  const alertPct = body.alertPct;

  // #3476: the cap is in the ad account's currency; an account whose currency cannot be read cannot hold a cap.
  const currency = await requireOwnedBusiness(business.id)
    .then(context => getConnectionStatus(context))
    .then(connection => connection.selected?.currency ?? marketFor(business.country).currency)
    .catch(() => null);
  if (cap !== null && !isSupportedAdAccountCurrency(currency)) {
    return NextResponse.json({ error: await ownerError("spendLimitsNotSaved") }, { status: 503 });
  }

  const { error } = await supabase.from("spend_limits").upsert(
    {
      business_id: business.id,
      weekly_cap_rupees: cap,
      ...(currency ? { weekly_cap_currency: currency } : {}),
      alert_pct: alertPct,
      auto_pause: body.autoPause === true,
      updated_at: new Date().toISOString(),
    },
    { onConflict: "business_id" },
  );
  if (error) {
    return NextResponse.json({ error: await ownerError("spendLimitsNotSaved") }, { status: 500 });
  }

  await logEvent({
    businessId: business.id,
    action: "spend.limits_updated",
    entityType: "business",
    entityId: business.id,
    details: { weeklyCapRupees: cap, weeklyCapCurrency: currency, alertPct, autoPause: body.autoPause === true },
  });

  return NextResponse.json({ ok: true });
}
