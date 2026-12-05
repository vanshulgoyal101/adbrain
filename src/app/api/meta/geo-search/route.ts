import { ownerError } from "@/i18n/request-locale";
import { observeRoute } from "@/lib/observability/logger";
import { NextResponse } from "next/server";
import { friendlyMetaError } from "@/services/meta-client";
import { metaClientForBusiness } from "@/lib/meta/credentials";
import { getPrimaryBusiness } from "@/lib/supabase/queries";
import { createClient } from "@/lib/supabase/server";

export const runtime = "nodejs";

/**
 * Typeahead for campaign location targeting. Returns Meta's real geo keys so the
 * UI never has to guess — the user picks an exact city/region/country.
 */
export const GET = observeRoute("/api/meta/geo-search", "GET", handleGET);

async function handleGET(req: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: await ownerError("signInRequired") }, { status: 401 });
  }

  const raw = new URL(req.url).searchParams.get("q")?.trim() ?? "";
  const q = raw.slice(0, 100);
  if (q.length < 2) {
    return NextResponse.json({ results: [] });
  }

  const business = await getPrimaryBusiness();
  const meta = business ? await metaClientForBusiness(business.id) : null;
  if (!meta) {
    return NextResponse.json({ error: await ownerError("metaNotConfigured") }, { status: 400 });
  }

  try {
    const matches = await meta.searchGeoLocations(q, { limit: 8, signal: req.signal });
    const results = matches.map((m) => ({
      key: m.key,
      name: m.name,
      type: m.type,
      region: m.region ?? null,
      countryCode: m.country_code ?? null,
    }));
    return NextResponse.json({ results });
  } catch (err) {
    return NextResponse.json({ error: friendlyMetaError(err, "We couldn't search for places just now. Try again, or type a nearby city.") }, { status: 502 });
  }
}
