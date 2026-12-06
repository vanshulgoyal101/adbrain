import { ownerError, ownerAccessError } from "@/i18n/request-locale";
import { observeRoute } from "@/lib/observability/logger";
import { NextResponse, type NextRequest } from "next/server";
import { getEnv } from "@/lib/env";
import { connectIntentSchema, type ConnectIntent } from "@/services/meta-connect-contracts";
import { ConnectionAccessError, requireOwnedBusiness } from "@/services/meta-connection";
import { startSelectionChange } from "@/services/meta-oauth";
import { canUseMetaConnect } from "@/services/meta-access";
import { createClient } from "@/lib/supabase/server";

export const runtime = "nodejs";

function errorResponse(requestId: string, status: number, code: string, message: string, retryable = false) {
  return NextResponse.json(
    { ok: false, error: { code, message, retryable }, requestId },
    { status, headers: { "Cache-Control": "no-store" } },
  );
}

function requestOriginAllowed(request: NextRequest): boolean {
  const origin = request.headers.get("origin");
  if (!origin) return true;
  try {
    return origin === new URL(getEnv().NEXT_PUBLIC_SITE_URL).origin;
  } catch {
    return false;
  }
}

export const POST = observeRoute("/api/meta/connections/change", "POST", handlePOST);

/** Lists the Page / ad-account pairs the saved Facebook grant allows, with no new Facebook login (#474). */
async function handlePOST(request: NextRequest) {
  const requestId = crypto.randomUUID();
  if (!requestOriginAllowed(request)) return errorResponse(requestId, 403, "FORBIDDEN", await ownerError("originNotAllowed"));

  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return errorResponse(requestId, 401, "UNAUTHENTICATED", await ownerError("signInRequired"));
  if (!canUseMetaConnect(user.id)) return errorResponse(requestId, 403, "FORBIDDEN", await ownerError("metaConnectDisabled"));

  const body = await request.json().catch(() => null) as { businessId?: unknown; intent?: unknown } | null;
  const businessId = typeof body?.businessId === "string" ? body.businessId.trim() : "";
  const parsedIntent = connectIntentSchema.safeParse(body?.intent);
  if (!businessId || !parsedIntent.success) {
    return errorResponse(requestId, 400, "INVALID_INPUT", await ownerError("metaIntentInvalid"));
  }

  try {
    const business = await requireOwnedBusiness(businessId);
    const attempt = await startSelectionChange(business, parsedIntent.data as ConnectIntent);
    if (!attempt) return errorResponse(requestId, 409, "REAUTH_REQUIRED", await ownerError("metaReconnectToChange"));
    return NextResponse.json({ ok: true, data: attempt, requestId }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    if (error instanceof ConnectionAccessError) {
      const status = error.code === "UNAUTHENTICATED" ? 401 : error.code === "NOT_FOUND" ? 404 : 403;
      return errorResponse(requestId, status, error.code, await ownerAccessError(error));
    }
    return errorResponse(requestId, 503, "UNAVAILABLE", await ownerError("metaAccountsLoadFailed"), true);
  }
}
