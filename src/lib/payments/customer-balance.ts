import { z } from "zod";
import type { SupabaseClient } from "@supabase/supabase-js";
import { createAdminClient } from "@/lib/supabase/admin";
import type { Database } from "@/lib/types";
import { formatMoney } from "@/lib/format";
import { getProductionPaymentConfig } from "./production-config";
import { customerBalanceSchema, customerPaiseSchema as paise, customerCostEvidenceSchema, customerRefundAllocationSchema, type CustomerBalance } from "@/lib/payments-shared/customer-balance-contracts";

type Actor = { businessId: string; userId: string };
type Scope = { p_business_id: string; p_user_id: string; p_account_id: string };
type AccountingDatabase = Database & { public: { Functions: {
  customer_ad_balance: { Args: Scope; Returns: unknown };
  customer_ad_reserve: { Args: Scope & {
    p_campaign_id: string; p_ad_account_id: string; p_connection_generation: number;
    p_daily_budget_paise: number; p_request_key: string; p_review_only: boolean; p_lifetime_cap_paise?: number;
  }; Returns: unknown };
  customer_ad_activation_result: { Args: Scope & { p_campaign_id: string; p_reservation_id: string; p_state: "active" | "paused" | "uncertain" }; Returns: undefined };
  customer_ad_observe_costs: { Args: Scope & {
    p_campaign_id: string; p_ad_account_id: string; p_connection_generation: number; p_media_paise: number;
  }; Returns: unknown };
  customer_ad_settle_costs: { Args: Scope & {
    p_campaign_id: string; p_ad_account_id: string; p_connection_generation: number; p_reservation_id: string; p_media_paise: number;
  }; Returns: unknown };
  customer_ad_settling_businesses: { Args: Record<string, never>; Returns: unknown };
  customer_ad_reconcile_costs: { Args: {
    p_business_id: string; p_actor_id: string; p_account_id: string; p_campaign_id: string; p_ad_account_id: string;
    p_connection_generation: number; p_media_paise: number; p_tax_paise: number; p_tax_rate_bps: number;
    p_observed_at: string; p_evidence_reference: string; p_final: boolean; p_reservation_id: string | null;
  }; Returns: undefined };
  customer_ad_refund_allocation: { Args: {
    p_business_id: string; p_actor_id: string; p_account_id: string; p_order_id: string; p_service_refunded_paise: number;
    p_advertising_refunded_paise: number; p_service_earned_paise: number; p_evidence_reference: string;
  }; Returns: undefined };
} } };

/** #782: why the AdBrain balance can't cover a run; UNVERIFIED is the generic, unreadable case. */
export type CustomerBalanceCode = "UNVERIFIED" | "BALANCE_INSUFFICIENT" | "BALANCE_HELD" | "BALANCE_UNAVAILABLE" | "ACTIVATION_PENDING" | "BINDING_CHANGED" | "SPEND_CAP_TOO_LOW";

export class CustomerBalanceError extends Error {
  constructor(
    message = "Customer advertising funds could not be verified. Payment or cost reconciliation is required.",
    readonly code: CustomerBalanceCode = "UNVERIFIED",
  ) {
    super(message);
    this.name = "CustomerBalanceError";
  }
}

function accounting(actor: Actor) {
  const config = getProductionPaymentConfig();
  return {
    database: createAdminClient() as SupabaseClient<AccountingDatabase>,
    scope: { p_business_id: z.uuid().parse(actor.businessId), p_user_id: z.uuid().parse(actor.userId), p_account_id: config.accountId },
  };
}

async function checked<Schema extends z.ZodType>(query: {
  abortSignal(signal: AbortSignal): PromiseLike<{ data: unknown; error: unknown }>;
}, schema: Schema, refusal?: (message: string) => Promise<CustomerBalanceError | null>): Promise<z.output<Schema>> {
  let answer: { data: unknown; error: unknown };
  try {
    answer = await query.abortSignal(AbortSignal.timeout(4_000));
  } catch {
    throw new CustomerBalanceError();
  }
  // #782: SQL's refusal text says which rule held (all raise 23514); map it to plain words, never show it.
  const message = (answer.error as { message?: unknown } | null)?.message;
  if (answer.error) throw (refusal && typeof message === "string" ? await refusal(message).catch(() => null) : null) ?? new CustomerBalanceError();
  const parsed = schema.safeParse(answer.data);
  if (!parsed.success) throw new CustomerBalanceError();
  return parsed.data;
}

/** #782: the reserve's refusals (customer_ad_reserve's raise sites), each with its one action. */
async function reserveRefusal(actor: Actor, message: string, capPaise: number, minimumPaise?: number): Promise<CustomerBalanceError | null> {
  if (/Meta campaign spend cap minimum/.test(message) && minimumPaise) {
    return new CustomerBalanceError(`Meta needs at least ${formatMoney(minimumPaise / 100)} as a campaign's total limit. Choose how many days to run (a run with a day limit has no such minimum), or add funds.`, "SPEND_CAP_TOO_LOW");
  }
  const balance = () => getCustomerBalance(actor).catch(() => null);
  const cap = formatMoney(capPaise / 100);
  if (/Insufficient customer advertising allowance/.test(message)) {
    const current = await balance();
    const text = current?.remainingPaise === 0
      ? `There's no AdBrain balance for ads yet. Add funds to run this campaign (${cap} cap plus GST).`
      : `Your AdBrain balance for ads is ${current ? `${formatMoney(current.remainingPaise / 100)}, ` : ""}below this run's ${cap} cap plus GST. Add funds or choose fewer days.`;
    return new CustomerBalanceError(text, "BALANCE_INSUFFICIENT");
  }
  if (/media and tax evidence required/.test(message)) {
    return (await balance())?.held
      ? new CustomerBalanceError("Your AdBrain balance is on hold while we check a payment. We'll clear it; you can't start ads until then.", "BALANCE_HELD")
      : new CustomerBalanceError("AdBrain couldn't confirm this campaign's latest Meta costs. Wait a few minutes and try again.", "BALANCE_UNAVAILABLE");
  }
  if (/must be reconciled before another attempt/.test(message)) {
    return new CustomerBalanceError("An earlier start of this campaign is still being confirmed. Wait a minute, refresh, and try again.", "ACTIVATION_PENDING");
  }
  if (/customer binding changed/.test(message)) {
    return new CustomerBalanceError("This campaign's Meta connection changed since you reviewed it. Refresh the page and try again.", "BINDING_CHANGED");
  }
  return null;
}

export async function getCustomerBalance(actor: Actor): Promise<CustomerBalance> {
  const { database, scope } = accounting(actor);
  const balance = await checked(database.rpc("customer_ad_balance", scope), customerBalanceSchema);
  if (balance.businessId !== actor.businessId) throw new CustomerBalanceError();
  return balance;
}

/**
 * `lifetimeCapPaise` is the Meta lifetime budget of a capped run; it replaces the 7-day reserve (#208).
 * `minMediaLimitPaise` (#1799) is Meta's live campaign spend_cap minimum: an uncapped reserve under it is refused
 * in the same transaction, so nothing is held.
 */
export async function reserveCustomerCampaign(actor: Actor, input: {
  campaignId: string; adAccountId: string; connectionGeneration: number; dailyBudgetRupees: number; requestKey: string; lifetimeCapPaise?: number;
  minMediaLimitPaise?: number;
}, reviewOnly = false) {
  const { database, scope } = accounting(actor);
  const rupees = z.number().positive().multipleOf(0.01).parse(input.dailyBudgetRupees);
  const capPaise = input.lifetimeCapPaise ?? Math.round(rupees * 100) * 7;
  const result = await checked(database.rpc("customer_ad_reserve", {
    ...scope, p_campaign_id: z.uuid().parse(input.campaignId),
    p_ad_account_id: z.string().regex(/^act_[0-9]+$/).parse(input.adAccountId),
    p_connection_generation: z.number().int().positive().parse(input.connectionGeneration),
    p_daily_budget_paise: paise.positive().parse(Math.round(rupees * 100)),
    p_request_key: z.string().regex(/^[a-f0-9]{64}$/).parse(input.requestKey),
    p_review_only: reviewOnly,
    ...(input.lifetimeCapPaise === undefined ? {} : { p_lifetime_cap_paise: paise.positive().parse(input.lifetimeCapPaise) }),
    ...(input.minMediaLimitPaise === undefined ? {} : { p_min_media_limit_paise: paise.positive().parse(input.minMediaLimitPaise) }),
  }), z.object({ reservationId: z.uuid(), mediaLimitPaise: paise.positive(), balance: customerBalanceSchema }),
  (message) => reserveRefusal(actor, message, capPaise, input.minMediaLimitPaise));
  if (result.balance.businessId !== actor.businessId) throw new CustomerBalanceError();
  if (result.balance.held) throw new CustomerBalanceError("Your AdBrain balance is on hold while we check a payment. We'll clear it; you can't start ads until then.", "BALANCE_HELD");
  return result;
}

export async function confirmCustomerCampaign(actor: Actor, campaignId: string, reservationId: string, state: "active" | "paused" | "uncertain") {
  const { database, scope } = accounting(actor);
  await checked(database.rpc("customer_ad_activation_result", {
    ...scope, p_campaign_id: z.uuid().parse(campaignId), p_reservation_id: z.uuid().parse(reservationId), p_state: state,
  }), z.unknown());
}

/** Non-final evidence from Meta's lifetime spend; SQL never lowers figures, clears holds or finalizes (#216). */
export async function observeCustomerCosts(actor: Actor, input: {
  campaignId: string; adAccountId: string; connectionGeneration: number; mediaPaise: number;
}) {
  const { database, scope } = accounting(actor);
  await checked(database.rpc("customer_ad_observe_costs", {
    ...scope, p_campaign_id: z.uuid().parse(input.campaignId),
    p_ad_account_id: z.string().regex(/^act_[0-9]+$/).parse(input.adAccountId),
    p_connection_generation: z.number().int().positive().parse(input.connectionGeneration),
    p_media_paise: paise.parse(input.mediaPaise),
  }), z.unknown());
}

/**
 * Records a Meta lifetime-spend read for a paused run whose stop Meta has confirmed. SQL finalizes
 * and closes the reservation only after two equal reads 30+ minutes apart, 3+ hours after the
 * pause, with no explicit hold (#221).
 */
export async function settleCustomerCosts(actor: Actor, input: {
  campaignId: string; adAccountId: string; connectionGeneration: number; reservationId: string; mediaPaise: number;
}): Promise<{ finalized: boolean }> {
  const { database, scope } = accounting(actor);
  return checked(database.rpc("customer_ad_settle_costs", {
    ...scope, p_campaign_id: z.uuid().parse(input.campaignId),
    p_ad_account_id: z.string().regex(/^act_[0-9]+$/).parse(input.adAccountId),
    p_connection_generation: z.number().int().positive().parse(input.connectionGeneration),
    p_reservation_id: z.uuid().parse(input.reservationId),
    p_media_paise: paise.parse(input.mediaPaise),
  }), z.object({ finalized: z.boolean() }));
}

/** Businesses with a paused run that still holds its reserve (#221). */
export async function listSettlingBusinesses(): Promise<string[]> {
  const database = createAdminClient() as SupabaseClient<AccountingDatabase>;
  return checked(database.rpc("customer_ad_settling_businesses", {}), z.array(z.uuid()));
}

export async function reconcileCustomerCosts(actor: Actor, input: z.infer<typeof customerCostEvidenceSchema>) {
  const { database, scope } = accounting(actor);
  const evidence = customerCostEvidenceSchema.parse(input);
  await checked(database.rpc("customer_ad_reconcile_costs", {
    p_business_id: scope.p_business_id, p_actor_id: scope.p_user_id, p_account_id: scope.p_account_id,
    p_campaign_id: evidence.campaignId, p_ad_account_id: evidence.adAccountId, p_connection_generation: evidence.connectionGeneration,
    p_media_paise: evidence.mediaPaise, p_tax_paise: evidence.taxPaise, p_tax_rate_bps: evidence.taxRateBps,
    p_observed_at: evidence.observedAt, p_evidence_reference: evidence.evidenceReference, p_final: evidence.final, p_reservation_id: evidence.reservationId,
  }), z.unknown());
}

export async function reconcileCustomerRefund(actor: Actor, input: z.infer<typeof customerRefundAllocationSchema>) {
  const { database, scope } = accounting(actor);
  const allocation = customerRefundAllocationSchema.parse(input);
  await checked(database.rpc("customer_ad_refund_allocation", {
    p_business_id: scope.p_business_id, p_actor_id: scope.p_user_id, p_account_id: scope.p_account_id,
    p_order_id: allocation.orderId, p_service_refunded_paise: allocation.serviceRefundedPaise,
    p_advertising_refunded_paise: allocation.advertisingRefundedPaise, p_service_earned_paise: allocation.serviceEarnedPaise,
    p_evidence_reference: allocation.evidenceReference,
  }), z.unknown());
}