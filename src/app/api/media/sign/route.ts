import { NextResponse } from "next/server";
import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";
import { ownerError } from "@/i18n/request-locale";
import { apiError } from "@/lib/api";
import { hasCurrentMediaConsent } from "@/lib/media/consent";
import { mediaErrorResponse, mediaSession, ownedBusiness } from "@/lib/media/route-helpers";
import { signUpload } from "@/lib/media/store";
import { observeRoute } from "@/lib/observability/logger";
import { rateLimitResponse } from "@/lib/security/rate-limit";
import { createAdminClient } from "@/lib/supabase/admin";

export const runtime = "nodejs";

const body = z.object({
  businessId: z.uuid(),
  mime: z.string().max(40),
  bytes: z.number().int().positive(),
  sha256: z.string().regex(/^[0-9a-f]{64}$/),
  width: z.number().int().positive().max(20_000),
  height: z.number().int().positive().max(20_000),
  durationMs: z.number().positive().max(24 * 3_600_000).optional(),
  name: z.string().max(200).optional(),
}).strict();

/** #1209, #748: a one-time upload URL for one photo or video into the private `media` bucket (bytes go browser → Storage). */
export const POST = observeRoute("/api/media/sign", "POST", async (req: Request) => {
  const session = await mediaSession();
  if (session instanceof NextResponse) return session;
  const limited = await rateLimitResponse(`media-sign:${session.user.id}`, { limit: 60, windowMs: 10 * 60_000 });
  if (limited) return limited;
  const parsed = body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return apiError(await ownerError("mediaBadRequest"), 400);
  const business = await ownedBusiness(session.client, parsed.data.businessId);
  if (!business) return apiError("Business not found", 404);
  try {
    // #784: the owner confirms their rights first (#1248's screen and record); nothing is signed until then.
    if (!await hasCurrentMediaConsent(session.client, business)) {
      return NextResponse.json({ error: await ownerError("mediaRightsRequired"), code: "MEDIA_RIGHTS_REQUIRED" }, { status: 409 });
    }
    const result = await signUpload(createAdminClient() as unknown as SupabaseClient, {
      ...parsed.data, userId: session.user.id, rightsConfirmedAt: new Date().toISOString(),
    });
    return NextResponse.json({ ok: true, ...result });
  } catch (error) {
    return await mediaErrorResponse(error);
  }
});
