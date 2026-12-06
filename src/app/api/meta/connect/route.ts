import { observeRoute } from "@/lib/observability/logger";
import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { ConnectionAccessError, requireOwnedBusiness } from "@/services/meta-connection";
import { z } from "zod";
import { ownerError, ownerAccessError } from "@/i18n/request-locale";

export const runtime = "nodejs";

/** Finalise a connection by saving the chosen ad account + page. */
export const POST = observeRoute("/api/meta/connect", "POST", handlePOST);

async function handlePOST(request: NextRequest) {
  const authClient = await createClient();
  const {
    data: { user },
  } = await authClient.auth.getUser();
  if (!user) return NextResponse.json({ error: await ownerError("signInRequired") }, { status: 401 });

  const body = z.object({
    businessId: z.string().trim().min(1).max(128),
    adAccountId: z.string().trim().min(1).max(128),
    pageId: z.string().trim().min(1).max(128),
  }).safeParse(await request.json().catch(() => null));
  if (!body.success) {
    return NextResponse.json(
      { error: await ownerError("pickAccountAndPage") },
      { status: 422 },
    );
  }
  const { businessId, adAccountId, pageId } = body.data;

  try {
    await requireOwnedBusiness(businessId);
  } catch (error) {
    if (!(error instanceof ConnectionAccessError)) throw error;
    return NextResponse.json({ error: await ownerAccessError(error) }, { status: error.code === "FORBIDDEN" ? 403 : error.code === "NOT_FOUND" ? 404 : 503 });
  }
  void adAccountId;
  void pageId;
  return NextResponse.json(
    { error: await ownerError("selectionReplaced") },
    { status: 410 },
  );
}
