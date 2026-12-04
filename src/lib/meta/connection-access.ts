import { timingSafeEqual } from "node:crypto";
import { metaWriteMode } from "@/lib/internal-accounts";
import { getEnv } from "@/lib/env";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { isMetaReauthError, MetaClient, MetaError, type MetaCredentials } from "./client";
import {
  capabilitiesSchema,
  type AttemptDTO,
  type ConnectionBinding,
  type ConnectionDTO,
  type ConnectionPurpose,
} from "./connect-contracts";
import { decryptMetaToken, fromPostgresBytea } from "./token-store";
import { verifyMetaCapabilities } from "./capability-verification";
import { canUseMetaConnect } from "./pilot-access";
import { observeIdentity } from "@/lib/observability/context";
import { recordProductEvent, withEventScope } from "@/lib/observability/logger";
import { getManagedAccount, hasManagedAssets, isManagedReady, managedConnection, managedCredentials, type ManagedAccount } from "./managed-account";
import { ConnectionAccessError } from "./connection-access-error";
import { requestIsFenced } from "@/lib/security/smoke-fence-server";

const authorizedBusinessBrand = Symbol("authorized-business");

export type AuthorizedBusiness = {
  readonly businessId: string;
  readonly userId: string;
  readonly [authorizedBusinessBrand]: true;
};

export { ConnectionAccessError } from "./connection-access-error";

function isAuthorizedBusiness(value: AuthorizedBusiness): boolean {
  return Boolean(value && value[authorizedBusinessBrand] === true);
}

/** Authenticate the session and prove ownership before any Meta access. */
export async function requireOwnedBusiness(
  businessId: string,
): Promise<AuthorizedBusiness> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) throw new ConnectionAccessError("UNAUTHENTICATED", "Sign in required.");

  const { data: business, error } = await supabase
    .from("businesses")
    .select("id, owner_id")
    .eq("id", businessId)
    .maybeSingle();
  if (error) throw new ConnectionAccessError("UNAVAILABLE", "Business access could not be checked.");
  if (!business) throw new ConnectionAccessError("NOT_FOUND", "Business not found.");
  if (business.owner_id !== user.id) {
    throw new ConnectionAccessError("FORBIDDEN", "Business access is not allowed.");
  }

  observeIdentity(user.id, business.id);
  return {
    businessId: business.id,
    userId: user.id,
    [authorizedBusinessBrand]: true,
  };
}

export async function requireCampaignWorkerActor(operationId: string): Promise<AuthorizedBusiness> {
  const database = createAdminClient();
  const { data: operation, error } = await database.from("campaign_operations").select("*").eq("id", operationId).maybeSingle();
  if (error || !operation || operation.state !== "running" || !operation.lease_until || !Number.isFinite(Date.parse(operation.lease_until)) || Date.parse(operation.lease_until) <= Date.now()) {
    throw new ConnectionAccessError("CONFLICT", "Worker operation is not currently claimed.");
  }
  if (!operation.payload || typeof operation.payload !== "object" || Array.isArray(operation.payload) || operation.payload.execution !== "worker") {
    throw new ConnectionAccessError("FORBIDDEN", "Worker operation required.");
  }
  const [{ data: business, error: businessError }, { data: draft, error: draftError }] = await Promise.all([
    database.from("businesses").select("id, owner_id").eq("id", operation.business_id).maybeSingle(),
    database.from("campaign_drafts").select("business_id, owner_id, version").eq("id", operation.draft_id).maybeSingle(),
  ]);
  if (businessError || draftError || !business || !draft || draft.business_id !== business.id || draft.owner_id !== business.owner_id || draft.version !== operation.draft_version) {
    throw new ConnectionAccessError("FORBIDDEN", "Worker draft ownership or version changed.");
  }
  return { businessId: business.id, userId: business.owner_id, [authorizedBusinessBrand]: true };
}

export async function getConnectionStatus(
  context: AuthorizedBusiness,
): Promise<ConnectionDTO> {
  return (await loadConnection(context)).connection;
}

/** A managed business (#525) uses its managed account only, never an OAuth connection. */
async function loadConnection(context: AuthorizedBusiness): Promise<{ connection: ConnectionDTO; managed: ManagedAccount | null }> {
  if (!isAuthorizedBusiness(context)) {
    throw new ConnectionAccessError("FORBIDDEN", "Authorized business context required.");
  }
  const managed = await getManagedAccount(context.businessId).catch(() => {
    throw new ConnectionAccessError("UNAVAILABLE", "Meta connection status is unavailable.");
  });
  if (managed) return { connection: managedConnection(context.businessId, managed), managed };
  return { connection: await getOAuthConnectionStatus(context), managed: null };
}

async function getOAuthConnectionStatus(context: AuthorizedBusiness): Promise<ConnectionDTO> {
  const { data, error } = await createAdminClient()
    .from("meta_connections")
    .select("business_id, generation, authorization_status, meta_business_id, ad_account_id, page_id, account_name, page_name, currency, timezone_name, capabilities, last_checked_at")
    .eq("business_id", context.businessId)
    .maybeSingle();
  if (error) throw new ConnectionAccessError("UNAVAILABLE", "Meta connection status is unavailable.");
  const selected = data?.ad_account_id && data.page_id
    ? {
        metaBusinessId: data.meta_business_id,
        adAccountId: data.ad_account_id,
        accountName: data.account_name ?? "Meta ad account",
        pageId: data.page_id,
        pageName: data.page_name ?? "Facebook Page",
        currency: data.currency ?? "INR",
        timezoneName: data.timezone_name ?? "Unknown",
      }
    : null;
  const capabilities = data?.capabilities;
  return {
    businessId: context.businessId,
    generation: data?.generation ?? 0,
    authorization: data?.authorization_status ?? "disconnected",
    selected,
    capabilities: capabilitiesSchema.safeParse(capabilities).success
      ? capabilitiesSchema.parse(capabilities)
      : {
          canReadInsights: { state: "unknown", blockers: [] },
          canReadLeads: { state: "unknown", blockers: [] },
          canCreatePaused: { state: "unknown", blockers: [] },
          canActivate: { state: "unknown", blockers: [] },
        },
    checkedAt: data?.last_checked_at ?? null,
  };
}

export async function withMetaConnection<Result>(
  context: AuthorizedBusiness,
  options: {
    purpose: ConnectionPurpose;
    binding?: ConnectionBinding;
    expectedGeneration?: number;
    signal?: AbortSignal;
    /** #1540: name a different operation, or let the caller record its own more specific outcome. */
    event?: "whatsapp_numbers" | false;
    /** #2861: a read that must not change the connection, e.g. mark it as needing Facebook again. */
    leaveConnectionUnchanged?: boolean;
  },
  execute: (client: MetaClient, connection: ConnectionDTO) => Promise<Result>,
): Promise<Result> {
  return isAuthorizedBusiness(context)
    ? withEventScope(context.businessId, () => runMetaConnection(context, options, execute))
    : runMetaConnection(context, options, execute);
}

async function runMetaConnection<Result>(
  context: AuthorizedBusiness,
  options: Parameters<typeof withMetaConnection>[1],
  execute: (client: MetaClient, connection: ConnectionDTO) => Promise<Result>,
): Promise<Result> {
  const started = performance.now();
  try {
    // #1324: a smoke-owned business may only read, validate and pause on a real ad account.
    const result = await withConnectionCredentials(context, options, (credentials, connection) =>
      execute(new MetaClient(credentials, options.signal, metaWriteMode(context.userId, credentials.adAccountId)), connection));
    if (options.event !== false) {
      recordProductEvent({ kind: "workflow", name: `meta.${options.event ?? options.purpose}`, outcome: "success", businessId: context.businessId,
        durationMs: Math.round(performance.now() - started), attributes: { provider: "meta" } });
    }
    return result;
  } catch (error) {
    if (options.event !== false) {
      recordProductEvent({ kind: "workflow", name: `meta.${options.event ?? options.purpose}`, outcome: error instanceof ConnectionAccessError ? "rejected" : "failed",
        businessId: isAuthorizedBusiness(context) ? context.businessId : undefined,
        durationMs: Math.round(performance.now() - started), attributes: { provider: "meta", errorCode: error instanceof ConnectionAccessError ? error.code : "META_OPERATION_FAILED", ...metaErrorAttributes(error) } });
    }
    throw error;
  }
}

/** #615: Meta's reason for a failure, so META_OPERATION_FAILED is diagnosable from product_events. */
export function metaErrorAttributes(error: unknown) {
  if (!(error instanceof MetaError)) return {};
  const fbtraceId = error.details?.fbtraceId;
  return {
    ...(error.status && error.status >= 100 && error.status <= 599 ? { status: error.status } : {}),
    ...(Number.isInteger(error.code) ? { metaCode: error.code } : {}),
    ...(Number.isInteger(error.subcode) ? { metaSubcode: error.subcode } : {}),
    ...(error.details?.userTitle ? { metaUserTitle: error.details.userTitle.slice(0, 160) } : {}),
    ...(fbtraceId && /^[A-Za-z0-9_-]{1,64}$/.test(fbtraceId) ? { fbtraceId } : {}),
    ...(error.details?.path && /^[a-zA-Z0-9_.:/[\]-]{1,160}$/.test(error.details.path) ? { metaPath: error.details.path } : {}),
  };
}

async function withConnectionCredentials<Result>(
  context: AuthorizedBusiness,
  options: { purpose: ConnectionPurpose | "verify"; binding?: ConnectionBinding; expectedGeneration?: number; leaveConnectionUnchanged?: boolean },
  execute: (credentials: MetaCredentials, connection: ConnectionDTO) => Promise<Result>,
): Promise<Result> {
  if (!isAuthorizedBusiness(context)) {
    throw new ConnectionAccessError("FORBIDDEN", "Authorized business context required.");
  }
  if (!["pause", "delete", "read_insights", "read_leads"].includes(options.purpose) && !canUseMetaConnect(context.userId)) {
    throw new ConnectionAccessError("FORBIDDEN", "Meta publishing is not enabled for this account.");
  }
  const { connection, managed } = await loadConnection(context);
  // A managed account can always be read and stopped once its ad account exists; new work needs it ready.
  const startsDelivery = options.purpose === "create_paused" || options.purpose === "activate";
  if (managed && (startsDelivery ? !isManagedReady(managed) : !hasManagedAssets(managed))) {
    throw new ConnectionAccessError("UNAVAILABLE", "Your AdBrain-managed Meta account is still being set up.");
  }
  if (connection.authorization !== "connected" || !connection.selected) {
    throw new ConnectionAccessError("UNAVAILABLE", "Meta is not connected for this business.");
  }
  if (options.expectedGeneration !== undefined && options.expectedGeneration !== connection.generation) {
    throw new ConnectionAccessError("CONFLICT", "Meta connection changed; review again.");
  }
  if (options.binding && (
    options.binding.adAccountId !== connection.selected.adAccountId ||
    options.binding.pageId !== connection.selected.pageId
  )) {
    throw new ConnectionAccessError("CONFLICT", "Campaign Meta assets no longer match the connection.");
  }
  const reducingDelivery = options.purpose === "pause" || options.purpose === "delete";
  if (reducingDelivery && (!options.binding || options.expectedGeneration === undefined)) {
    throw new ConnectionAccessError("FORBIDDEN", "Original campaign binding is required.");
  }
  const capability = connection.capabilities[
    options.purpose === "read_insights"
      ? "canReadInsights"
      : options.purpose === "read_leads"
        ? "canReadLeads"
        : options.purpose === "create_paused"
          ? "canCreatePaused"
          : "canActivate"
  ];
  if (options.purpose !== "verify" && !reducingDelivery && capability.state !== "available") {
    // #1217: 'unknown' is "couldn't check" (try again), not a refusal; 'blocked' carries Meta's reason.
    throw new ConnectionAccessError(
      "UNAVAILABLE",
      capability.blockers[0]?.message ?? "Meta has not confirmed access for this operation.",
      { retryable: capability.state === "unknown" },
    );
  }
  if (managed) {
    const credentials = await managedCredentials(managed);
    if (!credentials) throw new ConnectionAccessError("UNAVAILABLE", "Managed Meta credentials are unavailable.");
    // #522: new delivery needs a current Meta spending limit with room on the child account.
    if (options.purpose === "activate" && isManagedReady(managed)) {
      const { managedSpendCapGate } = await import("@/lib/managed/spend-cap-wiring");
      const gate = await managedSpendCapGate(context, managed).catch(() => "updating" as const);
      if (gate === "no_room") throw new ConnectionAccessError("UNAVAILABLE", "Your managed ad account has no spending room left. Add funds to run ads.");
      if (gate !== "allowed") throw new ConnectionAccessError("UNAVAILABLE", "Your managed ad account's spending limit is being updated. Try again in a minute.");
    }
    return execute(credentials, connection);
  }
  const admin = createAdminClient();
  const { data: connectionRow, error: connectionError } = await admin
    .from("meta_connections")
    .select("token_id, generation, ad_account_id, page_id, authorization_status")
    .eq("business_id", context.businessId)
    .maybeSingle();
  if (connectionError || !connectionRow || connectionRow.generation !== connection.generation
    || connectionRow.authorization_status !== "connected"
    || connectionRow.ad_account_id !== connection.selected.adAccountId
    || connectionRow.page_id !== connection.selected.pageId) {
    throw new ConnectionAccessError("CONFLICT", "Meta connection changed; review again.");
  }
  const { data: tokenRows, error: tokenError } = connectionRow?.token_id
    ? await admin.rpc("meta_token_get", {
        p_token_id: connectionRow.token_id,
        p_business_id: context.businessId,
      })
    : { data: [], error: null };
  const row = tokenRows?.[0];
  if (tokenError || !row || row.revoked_at
    || (row.expires_at && new Date(row.expires_at).getTime() <= Date.now())
    || (row.data_access_expires_at && new Date(row.data_access_expires_at).getTime() <= Date.now())) {
    throw new ConnectionAccessError("UNAVAILABLE", "Meta credentials are unavailable.");
  }
  if (reducingDelivery && !row.granted_scopes.includes("ads_management")) {
    throw new ConnectionAccessError("UNAVAILABLE", "Meta campaign management permission is required.");
  }
  const token = decryptMetaToken({
    ciphertext: fromPostgresBytea(row.ciphertext),
    nonce: fromPostgresBytea(row.nonce),
    authTag: fromPostgresBytea(row.auth_tag),
    keyId: row.key_id,
    formatVersion: row.format_version,
  }, { tokenId: row.id, businessId: row.business_id });
  const credentials: MetaCredentials = {
    adAccountId: connection.selected.adAccountId,
    pageId: connection.selected.pageId,
    accessToken: token,
  };
  try {
    return await execute(credentials, connection);
  } catch (error) {
    // #757: Meta refused the owner's token with no deauthorize callback; show the connection as needing Facebook again.
    if (isMetaReauthError(error) && !options.leaveConnectionUnchanged && !await requestIsFenced()) {
      await admin.rpc("meta_connection_mark_reauth", { p_business_id: context.businessId, p_generation: connection.generation }).then(() => undefined, () => undefined);
    }
    throw error;
  }
}

export async function recheckMetaConnection(context: AuthorizedBusiness, expectedGeneration: number): Promise<ConnectionDTO> {
  return withConnectionCredentials(context, { purpose: "verify", expectedGeneration }, async (credentials, connection) => {
    const capabilities = await verifyMetaCapabilities(credentials.accessToken, connection.selected!);
    const checkedAt = new Date().toISOString();
    const storedCapabilities = {
      canReadInsights: { ...capabilities.canReadInsights, blockers: [...capabilities.canReadInsights.blockers] },
      canReadLeads: { ...capabilities.canReadLeads, blockers: [...capabilities.canReadLeads.blockers] },
      canCreatePaused: { ...capabilities.canCreatePaused, blockers: [...capabilities.canCreatePaused.blockers] },
      canActivate: { ...capabilities.canActivate, blockers: [...capabilities.canActivate.blockers] },
    };
    const { data, error } = await createAdminClient().from("meta_connections")
      .update({ capabilities: storedCapabilities, last_checked_at: checkedAt })
      .eq("business_id", context.businessId).eq("generation", expectedGeneration)
      .eq("authorization_status", "connected").select("business_id").maybeSingle();
    if (error || !data) throw new ConnectionAccessError("CONFLICT", "Meta connection changed during verification.");
    return { ...connection, capabilities, checkedAt };
  });
}

export async function getOwnedConnectionAttempt(attemptId: string): Promise<AttemptDTO> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new ConnectionAccessError("UNAUTHENTICATED", "Sign in required.");
  if (!canUseMetaConnect(user.id)) throw new ConnectionAccessError("FORBIDDEN", "Meta connection is not enabled for this account.");
  const { getConnectionAttempt } = await import("./connection-repository");
  const attempt = await getConnectionAttempt(attemptId, user.id);
  if (!attempt) throw new ConnectionAccessError("NOT_FOUND", "Connection attempt not found.");
  return attempt;
}

export async function requireScheduledBusiness(
  businessId: string,
  request: Request,
): Promise<AuthorizedBusiness> {
  const secret = getEnv().CRON_SECRET;
  const supplied = Buffer.from(request.headers.get("authorization") ?? "");
  const expected = Buffer.from(`Bearer ${secret ?? ""}`);
  if (!secret || supplied.length !== expected.length || !timingSafeEqual(supplied, expected)) {
    throw new ConnectionAccessError("FORBIDDEN", "Verified scheduler context required.");
  }
  const supabase = createAdminClient();
  const { data: business, error } = await supabase
    .from("businesses")
    .select("id, owner_id")
    .eq("id", businessId)
    .maybeSingle();
  if (error || !business) {
    throw new ConnectionAccessError("NOT_FOUND", "Business not found.");
  }
  return {
    businessId: business.id,
    userId: business.owner_id,
    [authorizedBusinessBrand]: true,
  };
}