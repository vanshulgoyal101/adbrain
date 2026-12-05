import { ownerError } from "@/i18n/request-locale";
import { observeRoute } from "@/lib/observability/logger";
import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { requireOwnedBusiness } from "@/lib/meta/connection-access";

export const runtime = "nodejs";

/** List the connected user's ad accounts + pages for the selection UI. */
export const GET = observeRoute("/api/meta/accounts", "GET", handleGET);

async function handleGET(request?: Request) {
  const authClient = await createClient();
  const {
    data: { user },
  } = await authClient.auth.getUser();
  if (!user) return NextResponse.json({ error: await ownerError("signInRequired") }, { status: 401 });

  const businessId = request
    ? new URL(request.url).searchParams.get("businessId")?.trim()
    : undefined;
  if (!businessId) return NextResponse.json({ error: await ownerError("businessRequired") }, { status: 400 });
  await requireOwnedBusiness(businessId);
  return NextResponse.json(
    { error: await ownerError("discoveryReplaced") },
    { status: 410 },
  );
}
