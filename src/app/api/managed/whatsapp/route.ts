import { observeRoute, currentRequestId } from "@/lib/observability/logger";
import { ownerAccessError } from "@/i18n/request-locale";
import { NextResponse } from "next/server";
import { z } from "zod";
import { managedRouteUser } from "@/services/business-access";
import { ConnectionAccessError, requireOwnedBusiness } from "@/services/meta-connection";
import { checkManagedWhatsApp } from "@/services/meta-managed";

export const runtime = "nodejs";

const fail = (status: number, code: string, message: string) =>
  NextResponse.json({ ok: false, error: { code, message, retryable: status >= 500 }, requestId: currentRequestId() }, { status, headers: { "Cache-Control": "no-store" } });

export const POST = observeRoute("/api/managed/whatsapp", "POST", handlePOST);

/** #524 v1: 'Check again' after the owner links WhatsApp to their Page; records and binds the Page-linked number. */
async function handlePOST(request: Request) {
  const gate = await managedRouteUser();
  if (!gate.ok) return gate.response;
  const body = z.object({ businessId: z.uuid() }).safeParse(await request.json().catch(() => null));
  if (!body.success) return fail(400, "INVALID_INPUT", "A business is required.");
  let actor;
  try {
    actor = await requireOwnedBusiness(body.data.businessId);
  } catch (error) {
    if (error instanceof ConnectionAccessError) {
      return fail(error.code === "UNAUTHENTICATED" ? 401 : error.code === "NOT_FOUND" ? 404 : 403, error.code, await ownerAccessError(error));
    }
    return fail(503, "UNAVAILABLE", "Business access could not be checked.");
  }
  try {
    const data = await checkManagedWhatsApp(actor.businessId);
    return NextResponse.json({ ok: true, data, requestId: currentRequestId() }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return fail(503, "UNAVAILABLE", "We couldn't check your Page's WhatsApp just now. Try again.");
  }
}
