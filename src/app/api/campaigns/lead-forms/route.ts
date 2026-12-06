import { observeRoute } from "@/lib/observability/logger";
import { NextResponse } from "next/server";
import { friendlyMetaError } from "@/services/meta-client";
import {
  ConnectionAccessError,
  requireOwnedBusiness,
  withMetaConnection,
} from "@/services/meta-connection";
import { getPrimaryBusiness } from "@/lib/supabase/queries";
import { createClient } from "@/lib/supabase/server";
import { cachedLeadForms } from "@/services/meta-campaign-data";
import { ownerError, ownerAccessError } from "@/i18n/request-locale";

export const runtime = "nodejs";

export const GET = observeRoute("/api/campaigns/lead-forms", "GET", handleGET);

async function handleGET(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: await ownerError("signInRequired") }, { status: 401 });
  }

  const business = await getPrimaryBusiness();
  if (!business) {
    return NextResponse.json({ forms: [], error: await ownerError("setUpBrandFirst") });
  }
  try {
    const context = await requireOwnedBusiness(business.id);
    const forms = await withMetaConnection(
      context,
      { purpose: "create_paused" },
      (meta, connection) => cachedLeadForms(meta, connection, { fresh: new URL(request.url).searchParams.get("fresh") === "1" }),
    );
    return NextResponse.json({ forms });
  } catch (err) {
    if (err instanceof ConnectionAccessError) {
      return NextResponse.json({ forms: [], error: await ownerAccessError(err) });
    }
    return NextResponse.json({ forms: [], error: friendlyMetaError(err, await ownerError("leadFormsUnavailable")) });
  }
}
