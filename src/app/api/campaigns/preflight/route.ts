import { observeRoute, recordProductEvent, currentRequestId } from "@/lib/observability/logger";
import { NextResponse } from "next/server";
import {
  preflightRequestSchema,
} from "@/lib/campaign/connect-contracts";
import { buildCampaignPreflightLoaders } from "@/lib/campaign/preflight-runtime";
import { prepareCampaignReview } from "@/lib/campaign/preflight-service";
import { websiteOpenFor } from "@/lib/campaign/website-gate";
import {
  ConnectionAccessError,
  requireOwnedBusiness,
} from "@/services/meta-connection";
import { BUSINESS_ACCESS_ERRORS } from "@/i18n/locale";
import { createClient } from "@/lib/supabase/server";
import { ownerWords, requestLocale, ownerAccessError } from "@/i18n/request-locale";
import { smokeFenceResponse, SmokeFenceError } from "@/lib/security/smoke-fence";
import { smokeFence } from "@/lib/security/smoke-fence-server";

export const runtime = "nodejs";


function errorResponse(
  requestId: string,
  status: number,
  code: "UNAUTHENTICATED" | "NOT_FOUND" | "FORBIDDEN" | "INVALID_INPUT" | "CONFLICT" | "UNAVAILABLE",
  message: string,
  retryable = false,
) {
  return NextResponse.json(
    { ok: false, error: { code, message, retryable }, requestId },
    { status },
  );
}

export const POST = observeRoute("/api/campaigns/preflight", "POST", handlePOST);

async function handlePOST(request: Request) {
  const started = performance.now();
  const requestId = currentRequestId();
  const say = await ownerWords();
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return errorResponse(requestId, 401, "UNAUTHENTICATED", say("signInRequired"));

  const parsed = preflightRequestSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return errorResponse(requestId, 400, "INVALID_INPUT", say("reviewRequestInvalid"));

  let actor;
  try {
    actor = await requireOwnedBusiness(parsed.data.businessId);
  } catch (error) {
    if (error instanceof ConnectionAccessError) {
      const status = error.code === "UNAUTHENTICATED" ? 401 : error.code === "FORBIDDEN" ? 403 : error.code === "NOT_FOUND" ? 404 : 503;
      return errorResponse(requestId, status, error.code === "NOT_FOUND" ? "NOT_FOUND" : error.code, say(BUSINESS_ACCESS_ERRORS[error.code]), status >= 500);
    }
    return errorResponse(requestId, 503, "UNAVAILABLE", say("businessAccessUnchecked"), true);
  }

  try {
    const result = await prepareCampaignReview(
      buildCampaignPreflightLoaders(supabase, actor, { fence: smokeFence(request) }),
      {
        actor,
        draftId: parsed.data.draftId,
        requestedDraftVersion: parsed.data.draftVersion,
        now: new Date().toISOString(),
        locale: await requestLocale(),
        websiteOpen: () => websiteOpenFor(user),
      },
    );

    // #681: a draft that's gone or not theirs has the same fix, and the text names it.
    if (result.kind === "not_found") return errorResponse(requestId, 404, "NOT_FOUND", say("draftGone"));
    if (result.kind === "forbidden") return errorResponse(requestId, 403, "FORBIDDEN", say("draftGone"));
    if (result.kind === "stale") return errorResponse(requestId, 409, "CONFLICT", say("draftChangedElsewhere"), true);
    if (result.kind === "website_closed") return errorResponse(requestId, 403, "FORBIDDEN", say("websiteClosed"));
    // #688: every blocker's own reason, so production can rank which fix owners need.
    const blockerCodes = result.review.blockers.map((blocker) => blocker.reason ?? blocker.code);
    recordProductEvent({ kind: "workflow", name: "campaign.review", outcome: result.review.canCreatePaused ? "success" : "rejected",
      businessId: actor.businessId, durationMs: Math.round(performance.now() - started),
      attributes: { failedCount: result.review.blockers.length, errorCode: blockerCodes[0], blockerCodes, destination: result.review.destination } });
    return NextResponse.json(
      { ok: true, data: result.review, requestId },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    if (error instanceof SmokeFenceError) return smokeFenceResponse(requestId, error);
    if (error instanceof ConnectionAccessError) {
      const status = error.code === "CONFLICT" ? 409 : error.code === "UNAUTHENTICATED" ? 401 : 503;
      return errorResponse(requestId, status, error.code === "CONFLICT" ? "CONFLICT" : error.code, await ownerAccessError(error), status >= 500);
    }
    return errorResponse(requestId, 503, "UNAVAILABLE", say("reviewCheckFailed"), true);
  }
}