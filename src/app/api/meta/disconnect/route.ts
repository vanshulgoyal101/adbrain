import { observeRoute } from "@/lib/observability/logger";
import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { ConnectionAccessError, requireOwnedBusiness } from "@/services/meta-connection";
import { getPrimaryBusiness } from "@/lib/supabase/queries";
import { logEvent } from "@/lib/audit";
import { revokeBeforeDisconnect } from "@/services/meta-disconnect";
import { z } from "zod";
import { ownerError, ownerAccessError } from "@/i18n/request-locale";
import { SMOKE_FENCE_HEADER } from "@/lib/security/smoke-fence";

export const runtime = "nodejs";

/** Remove a business's stored Meta (OAuth) connection. */
export const POST = observeRoute("/api/meta/disconnect", "POST", handlePOST);

async function handlePOST(request?: Request) {
  if (request?.headers.has(SMOKE_FENCE_HEADER)) {
    return NextResponse.json(
      { error: { code: "SMOKE_FENCE", message: "This operation is unavailable during a draft-only smoke." } },
      { status: 409 },
    );
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: await ownerError("signInRequired") }, { status: 401 });
  }

  const rawBody = request ? await request.text() : "";
  let requestedBusinessId = "";
  if (rawBody) {
    let parsedBody: unknown;
    try {
      parsedBody = JSON.parse(rawBody);
    } catch {
      return NextResponse.json({ error: await ownerError("validBusinessRequired") }, { status: 400 });
    }
    const body = z.object({ businessId: z.string().uuid() }).safeParse(parsedBody);
    if (!body.success) return NextResponse.json({ error: await ownerError("validBusinessRequired") }, { status: 400 });
    requestedBusinessId = body.data.businessId;
  }
  try {
    const legacyBusiness = !requestedBusinessId ? await getPrimaryBusiness() : null;
    const businessId = requestedBusinessId || legacyBusiness?.id || "";
    if (!businessId) return NextResponse.json({ error: await ownerError("businessRequired") }, { status: 400 });
    const business = requestedBusinessId
      ? await requireOwnedBusiness(businessId)
      : { businessId };
    await revokeBeforeDisconnect(business.businessId);
    const admin = createAdminClient();
    const { data: disconnected, error } = await admin.rpc("meta_disconnect", {
      p_business_id: business.businessId,
      p_user_id: user.id,
    });
    if (error || !disconnected) {
      return NextResponse.json({ error: await ownerError("facebookStillConnected") }, { status: 500 });
    }

    await logEvent({
      businessId: business.businessId,
      action: "meta.disconnected",
      entityType: "business",
      entityId: business.businessId,
    });

    return NextResponse.json({ ok: true });
  } catch (error) {
    const status = error instanceof ConnectionAccessError
      ? { UNAUTHENTICATED: 401, NOT_FOUND: 404, FORBIDDEN: 403, CONFLICT: 409, UNAVAILABLE: 503 }[error.code]
      : 503;
    return NextResponse.json({ error: error instanceof ConnectionAccessError ? await ownerAccessError(error) : await ownerError("facebookStillConnected") }, { status });
  }
}
