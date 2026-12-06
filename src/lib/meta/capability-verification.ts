import { isSupportedAdAccountCurrency } from "@/lib/meta-shared/ad-account-money";
import { z } from "zod";
import { adAccountBlocker } from "@/lib/meta/account-status";
import { appSecretProof } from "@/lib/meta/appsecret-proof";
import { GRAPH } from "@/lib/meta/graph-version";
import type { Capabilities, Capability, SelectedAssets } from "./connect-contracts";
import { ConnectionAccessError } from "./connection-access-error";

/** #1217: Meta didn't answer (a 5xx, a dropped connection or our 15 s timeout); not a refusal. */
class MetaNoAnswer extends Error {}
const noAnswer = (error: unknown) => error instanceof MetaNoAnswer || (error instanceof Error && error.name === "TimeoutError");

const accountSchema = z.object({
  id: z.string(), account_status: z.number().optional(), currency: z.string().optional(),
  spend_cap: z.string().optional(), amount_spent: z.string().optional(),
  timezone_name: z.string().optional(), user_tasks: z.array(z.string()).optional(),
  funding_source_details: z.object({ id: z.string().optional() }).nullish(),
});
const pagesSchema = z.object({ data: z.array(z.object({ id: z.string(), tasks: z.array(z.string()).optional() })) });
const permissionsSchema = z.object({ data: z.array(z.object({ permission: z.string(), status: z.string() })) });
const pageTokenSchema = z.object({ access_token: z.string().min(1) });

function unavailable(message: string, state: "blocked" | "unknown" = "blocked"): Capability {
  return { state, blockers: [{ code: "MISSING_PERMISSION", message, action: { kind: "retry_check" } }] };
}

/** #3321: the selected ad account's own state as Meta last said it; amounts in paise, a missing amount is null. */
export type AccountRead = { status: number | null; spendCap: number | null; amountSpent: number | null };
const minorUnits = (value: string | undefined) => (value !== undefined && /^\d{1,15}$/.test(value) ? Number(value) : null);

export async function verifyMetaCapabilities(token: string, selected: SelectedAssets, onAccount?: (account: AccountRead) => void): Promise<Capabilities> {
  async function readOnce(path: string, accessToken: string): Promise<unknown> {
    let response: Response;
    try {
      // #1696: the proof for this read's own token, so Connect keeps working with Meta's 'Require app secret' on.
      const proof = appSecretProof(accessToken);
      response = await fetch(`${GRAPH}/${path}${proof ? `${path.includes("?") ? "&" : "?"}appsecret_proof=${proof}` : ""}`, {
        method: "GET", headers: { Authorization: `Bearer ${accessToken}` }, cache: "no-store",
        signal: AbortSignal.timeout(15_000),
      });
    } catch (error) {
      throw error instanceof TypeError ? new MetaNoAnswer() : error;
    }
    if (response.status >= 500) throw new MetaNoAnswer();
    if (!response.ok) throw new Error("Meta access could not be verified.");
    return response.json();
  }
  // #1217 (#1204's rule): one repeat after a 5xx or network error; a timeout already spent 15 s and isn't repeated.
  async function read(path: string, accessToken = token): Promise<unknown> {
    try {
      return await readOnce(path, accessToken);
    } catch (error) {
      if (!(error instanceof MetaNoAnswer)) throw error;
      await new Promise((resolve) => setTimeout(resolve, 500));
      return readOnce(path, accessToken);
    }
  }
  const available: Capability = { state: "available", blockers: [] };
  const unknown = unavailable("Meta access could not be verified. Check again.", "unknown");
  const result: Capabilities = { canReadInsights: unknown, canReadLeads: unknown, canCreatePaused: unknown, canActivate: unknown };
  const [accountResult, pagesResult, permissionsResult, insightsResult, formsResult] = await Promise.allSettled([
    read(`${encodeURIComponent(selected.adAccountId)}?fields=id,account_status,currency,timezone_name,user_tasks,funding_source_details,spend_cap,amount_spent`).then(value => accountSchema.parse(value)),
    read("me/accounts?fields=id,tasks&limit=200").then(value => pagesSchema.parse(value)),
    read("me/permissions?limit=200").then(value => permissionsSchema.parse(value)),
    read(`${encodeURIComponent(selected.adAccountId)}/insights?fields=impressions&limit=1`),
    read(`${encodeURIComponent(selected.pageId)}?fields=access_token`)
      .then(value => pageTokenSchema.parse(value))
      .then(page => read(`${encodeURIComponent(selected.pageId)}/leadgen_forms?fields=id,status&limit=1`, page.access_token)),
  ]);
  // Without permissions, the account or the Pages, the core capabilities would be 'unknown' and block Review;
  // if Meta just didn't answer, say so and save nothing.
  if ([permissionsResult, accountResult, pagesResult].some((read) => read.status === "rejected" && noAnswer(read.reason))) {
    throw new ConnectionAccessError("UNAVAILABLE", "Meta didn't answer. Try again.", { retryable: true });
  }
  if (permissionsResult.status !== "fulfilled") return result;
  const scopes = new Set(permissionsResult.value.data.filter(entry => entry.status === "granted").map(entry => entry.permission));
  if (insightsResult.status === "fulfilled" && (scopes.has("ads_read") || scopes.has("ads_management"))) result.canReadInsights = available;
  if (formsResult.status === "fulfilled" && scopes.has("leads_retrieval") && scopes.has("pages_read_engagement")) result.canReadLeads = available;
  if (accountResult.status !== "fulfilled" || pagesResult.status !== "fulfilled") return result;
  const account = accountResult.value;
  if (account.id === selected.adAccountId) onAccount?.({ status: account.account_status ?? null, spendCap: minorUnits(account.spend_cap), amountSpent: minorUnits(account.amount_spent) });
  const page = pagesResult.value.data.find(candidate => candidate.id === selected.pageId);
  const canAdvertise = account.user_tasks?.some(task => ["ADVERTISE", "MANAGE"].includes(task))
    && page?.tasks?.some(task => ["ADVERTISE", "MANAGE"].includes(task));
  const restricted = account.id === selected.adAccountId ? adAccountBlocker(account.account_status, selected.adAccountId) : null;
  if (restricted) {
    // #1943: a disabled, unpaid, in-review or closed account says so in plain words and blocks Go live.
    result.canCreatePaused = result.canActivate = { state: "blocked", blockers: [restricted] };
  } else if (account.id !== selected.adAccountId || account.account_status !== 1 || !isSupportedAdAccountCurrency(account.currency)
    || account.currency !== selected.currency || !account.timezone_name || account.timezone_name !== selected.timezoneName) {
    result.canCreatePaused = result.canActivate = unavailable("Verify the selected account status, currency, and timezone in Meta.");
  } else if (!canAdvertise || !scopes.has("ads_management") || !scopes.has("pages_manage_ads")) {
    result.canCreatePaused = result.canActivate = unavailable("Meta advertising permission is required for this account and Page.");
  } else {
    result.canCreatePaused = available;
    result.canActivate = account.funding_source_details?.id ? available : {
      state: "blocked", blockers: [{ code: "BILLING_REQUIRED", message: "Meta billing must be verified before activation.", action: null }],
    };
  }
  return result;
}