import { observeRoute, currentRequestId } from "@/lib/observability/logger";
import { NextResponse } from "next/server";
import {
  draftDtoSchema,
  draftUpdateRequestSchema,
} from "@/lib/campaign/connect-contracts";
import {
  draftRecordFromRow,
  draftRecordToDTO,
  isDraftExpired,
  prepareDraftUpdate,
} from "@/lib/campaign/draft-store";
import { ConnectionAccessError, requireOwnedBusiness } from "@/lib/meta/connection-access";
import { createClient } from "@/lib/supabase/server";
import type { Json } from "@/lib/types";
import { ownerError } from "@/i18n/request-locale";
import { assertFenceOwnsDraft, smokeFenceResponse, SmokeFenceError } from "@/lib/security/smoke-fence";
import { smokeFence } from "@/lib/security/smoke-fence-server";

export const runtime = "nodejs";

function errorResponse(
  requestId: string,
  status: number,
  code: "UNAUTHENTICATED" | "NOT_FOUND" | "FORBIDDEN" | "INVALID_INPUT" | "CONFLICT" | "UNAVAILABLE",
  message: string,
  retryable = false,
) {
  return NextResponse.json({ ok: false, error: { code, message, retryable }, requestId }, { status });
}

async function findDraft(supabase: Awaited<ReturnType<typeof createClient>>, id: string, userId: string) {
  return supabase
    .from("campaign_drafts")
    .select("*")
    .eq("id", id)
    .eq("owner_id", userId)
    .maybeSingle();
}

async function authorizeDraftBusiness(
  businessId: string,
  requestId: string,
) {
  try {
    return await requireOwnedBusiness(businessId);
  } catch (error) {
    if (error instanceof ConnectionAccessError) {
      const status = error.code === "UNAUTHENTICATED" ? 401 : error.code === "FORBIDDEN" ? 403 : error.code === "NOT_FOUND" ? 404 : 503;
      return errorResponse(requestId, status, status === 401 ? "UNAUTHENTICATED" : status === 403 ? "FORBIDDEN" : status === 404 ? "NOT_FOUND" : "UNAVAILABLE", status >= 500 ? "Draft access could not be checked." : error.message, status >= 500);
    }
    return errorResponse(requestId, 503, "UNAVAILABLE", await ownerError("draftAccessUnchecked"), true);
  }
}

export const GET = observeRoute("/api/campaign-drafts/[id]", "GET", handleGET);

async function handleGET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const requestId = currentRequestId();
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return errorResponse(requestId, 401, "UNAUTHENTICATED", await ownerError("signInRequired"));
  const { id } = await params;
  const { data: row, error } = await findDraft(supabase, id, user.id);
  if (error || !row) return errorResponse(requestId, 404, "NOT_FOUND", await ownerError("draftNotFound"));
  const authorization = await authorizeDraftBusiness(row.business_id, requestId);
  if (authorization instanceof Response) return authorization;
  const draft = draftRecordFromRow(row);
  if (isDraftExpired(draft.expiresAt, new Date().toISOString())) {
    return errorResponse(requestId, 404, "NOT_FOUND", await ownerError("draftNotFound"));
  }
  return NextResponse.json({ ok: true, data: draftDtoSchema.parse(draftRecordToDTO(draft)), requestId });
}

export const PUT = observeRoute("/api/campaign-drafts/[id]", "PUT", handlePUT);

async function handlePUT(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const requestId = currentRequestId();
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return errorResponse(requestId, 401, "UNAUTHENTICATED", await ownerError("signInRequired"));
  const body = draftUpdateRequestSchema.safeParse(await request.json().catch(() => null));
  if (!body.success) return errorResponse(requestId, 400, "INVALID_INPUT", await ownerError("draftUpdateInvalid"));
  const { id } = await params;
  try {
    assertFenceOwnsDraft(smokeFence(request, user.id), id);
  } catch (error) {
    if (error instanceof SmokeFenceError) return smokeFenceResponse(requestId, error);
    throw error;
  }
  const { data: row, error } = await findDraft(supabase, id, user.id);
  if (error || !row) return errorResponse(requestId, 404, "NOT_FOUND", await ownerError("draftNotFound"));
  try {
    assertFenceOwnsDraft(smokeFence(request, user.id), id, row.created_at);
  } catch (fenceError) {
    if (fenceError instanceof SmokeFenceError) return smokeFenceResponse(requestId, fenceError);
    throw fenceError;
  }
  const authorization = await authorizeDraftBusiness(row.business_id, requestId);
  if (authorization instanceof Response) return authorization;
  const current = draftRecordFromRow(row);
  const plan = prepareDraftUpdate({
    actor: { businessId: current.businessId, userId: user.id },
    current,
    expectedVersion: body.data.expectedVersion,
    draftInput: body.data.input,
    now: new Date().toISOString(),
  });
  if ("ok" in plan) {
    return errorResponse(requestId, plan.code === "NOT_FOUND" ? 404 : plan.code === "FORBIDDEN" ? 403 : plan.code === "CONFLICT" ? 409 : 400, plan.code, plan.message, plan.code === "CONFLICT");
  }

  const { data: rows, error: updateError } = await supabase.rpc("update_campaign_draft_if_version", {
    p_draft_id: id,
    p_business_id: current.businessId,
    p_owner_id: user.id,
    p_expected_version: plan.expectedVersion,
    p_input: plan.input as unknown as Json,
    p_now: plan.updatedAt,
  });
  if (updateError) return errorResponse(requestId, 503, "UNAVAILABLE", await ownerError("draftSaveUnavailable"), true);
  const updatedRow = rows?.[0];
  if (!updatedRow) return errorResponse(requestId, 409, "CONFLICT", await ownerError("draftChangedReloadSave"), true);
  const draft = draftRecordFromRow(updatedRow);
  return NextResponse.json({ ok: true, data: draftDtoSchema.parse(draftRecordToDTO(draft)), requestId });
}

export const DELETE = observeRoute("/api/campaign-drafts/[id]", "DELETE", handleDELETE);

async function handleDELETE(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const requestId = currentRequestId();
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return errorResponse(requestId, 401, "UNAUTHENTICATED", await ownerError("signInRequired"));
  const expectedVersion = Number(new URL(request.url).searchParams.get("version"));
  if (!Number.isSafeInteger(expectedVersion) || expectedVersion < 1) return errorResponse(requestId, 400, "INVALID_INPUT", await ownerError("draftVersionRequired"));
  const { id } = await params;
  try {
    assertFenceOwnsDraft(smokeFence(request, user.id), id);
  } catch (error) {
    if (error instanceof SmokeFenceError) return smokeFenceResponse(requestId, error);
    throw error;
  }
  const { data: row, error } = await findDraft(supabase, id, user.id);
  if (error || !row) return errorResponse(requestId, 404, "NOT_FOUND", await ownerError("draftNotFound"));
  try {
    assertFenceOwnsDraft(smokeFence(request, user.id), id, row.created_at);
  } catch (fenceError) {
    if (fenceError instanceof SmokeFenceError) return smokeFenceResponse(requestId, fenceError);
    throw fenceError;
  }
  const authorization = await authorizeDraftBusiness(row.business_id, requestId);
  if (authorization instanceof Response) return authorization;
  const { data: removed, error: deleteError } = await supabase.rpc("delete_campaign_draft_if_version", {
    p_draft_id: id, p_expected_version: expectedVersion,
  });
  // The draft is referenced by a campaign operation (ON DELETE RESTRICT). PostgreSQL 18 reports this
  // as 23001 restrict_violation; earlier versions report 23503 foreign_key_violation.
  if (deleteError?.code === "23503" || deleteError?.code === "23001") return errorResponse(requestId, 409, "CONFLICT", await ownerError("draftKeptForRecovery"));
  if (deleteError) return errorResponse(requestId, 503, "UNAVAILABLE", await ownerError("draftStillHere"), true);
  if (!removed?.length) return errorResponse(requestId, 409, "CONFLICT", await ownerError("draftChangedReloadRemove"), true);
  return NextResponse.json({ ok: true, data: { deleted: true }, requestId });
}