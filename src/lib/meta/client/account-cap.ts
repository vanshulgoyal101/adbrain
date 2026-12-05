import { minCampaignSpendCapPaise, type SpendCapMinimumAccount } from "@/lib/campaign/spend-cap-minimum";
import { MetaError } from "../errors";
import type { AccountFunding } from "../client";

/** What the ad account funding and spend-cap operations need from a MetaClient; the client builds one per call. */
export interface AccountContext {
  readonly creds: { adAccountId: string };
  graph<T>(path: string, opts?: { method?: string; form?: Record<string, string> }): Promise<T>;
}

/** #1058/#1094: ad set states that can still spend their budget; over-counting is the safe side for money. */
const SPENDING_AD_SET_STATUSES = ["ACTIVE", "IN_PROCESS", "WITH_ISSUES"];

/** #1799: Meta's smallest campaign spend_cap for this INR account (paise), or null; see campaign/spend-cap-minimum. */
export async function readMinCampaignSpendCapPaise(ctx: AccountContext): Promise<number | null> {
  return minCampaignSpendCapPaise(await ctx.graph<SpendCapMinimumAccount>(`${encodeURIComponent(ctx.creds.adAccountId)}?fields=id,currency,min_campaign_group_spend_cap`), ctx.creds.adAccountId);
}

/** Live ad account funding (#245): Meta's account spending limit and amount spent, both media paise excluding GST. */
export async function readAccountFunding(ctx: AccountContext): Promise<AccountFunding> {
  const account = await ctx.graph<{ id?: string; currency?: string; spend_cap?: string; amount_spent?: string; is_prepay_account?: boolean }>(`${encodeURIComponent(ctx.creds.adAccountId)}?fields=id,spend_cap,amount_spent,is_prepay_account,currency`);
  const paise = /^\d{1,15}$/;
  if (account.id !== ctx.creds.adAccountId || account.currency !== "INR"
    || !paise.test(account.spend_cap ?? "0") || !paise.test(account.amount_spent ?? "")) {
    throw new MetaError("Meta ad account funding could not be verified.");
  }
  const spendCapPaise = Number(account.spend_cap ?? 0);
  const amountSpentPaise = Number(account.amount_spent);
  return { spendCapPaise, amountSpentPaise, roomPaise: Math.max(0, spendCapPaise - amountSpentPaise), prepay: account.is_prepay_account === true };
}

/**
 * #1058: the lifetime budget still to spend on this ad account's running capped runs. Meta's account
 * room counts only what was spent, so each ACTIVE lifetime-budget ad set's `budget_remaining` is already
 * promised. #1094: `exclude` leaves out the ad sets being edited, and daily-budget ad sets are reported
 * (not counted: they have no total). Ad sets Meta is still processing or flags keep their budget, so they
 * count too (QA on #1083). Read-only; an incomplete or unreadable listing fails closed.
 */
export async function readLiveCappedRuns(ctx: AccountContext, exclude: string[] = []): Promise<{ runs: number; remainingPaise: number; uncapped: { adSets: number; dailyPaise: number } }> {
  const listing = await ctx.graph<{ data?: Array<{ id?: string; effective_status?: string; lifetime_budget?: string; budget_remaining?: string; daily_budget?: string }>; paging?: { next?: string } }>(
    `${encodeURIComponent(ctx.creds.adAccountId)}/adsets?fields=id,effective_status,lifetime_budget,budget_remaining,daily_budget&limit=100&effective_status=${encodeURIComponent(JSON.stringify(SPENDING_AD_SET_STATUSES))}`,
  );
  const paise = /^\d{1,15}$/;
  if (!Array.isArray(listing.data) || listing.paging?.next || listing.data.some(adSet => !adSet.id
    || !paise.test(adSet.lifetime_budget ?? "0") || !paise.test(adSet.budget_remaining ?? "0") || !paise.test(adSet.daily_budget ?? "0"))) {
    throw new MetaError("Meta ad account funding could not be verified.");
  }
  const others = listing.data.filter(adSet => !exclude.includes(adSet.id!) && SPENDING_AD_SET_STATUSES.includes(adSet.effective_status ?? ""));
  const capped = others.filter(adSet => Number(adSet.lifetime_budget ?? 0) > 0);
  const daily = others.filter(adSet => Number(adSet.lifetime_budget ?? 0) <= 0 && Number(adSet.daily_budget ?? 0) > 0);
  return {
    runs: capped.length,
    remainingPaise: capped.reduce((sum, adSet) => sum + Number(adSet.budget_remaining ?? 0), 0),
    uncapped: { adSets: daily.length, dailyPaise: daily.reduce((sum, adSet) => sum + Number(adSet.daily_budget ?? 0), 0) },
  };
}

/**
 * Sets the ad account's spending limit (#522, managed child accounts) and reads it back. Meta takes
 * the limit in rupees and reports it in paise; 0 would mean no limit, so it is refused, and no
 * `spend_cap_action` (reset or delete) is ever sent. If writing the limit restarted Meta's spent
 * counter, the room read back exceeds `maxRoomPaise` and this fails closed (new spend only shrinks it).
 */
export async function setAccountSpendCap(ctx: AccountContext, capPaise: number, maxRoomPaise: number): Promise<AccountFunding> {
  if (!Number.isSafeInteger(capPaise) || capPaise <= 0 || !Number.isSafeInteger(maxRoomPaise) || maxRoomPaise < 0) {
    throw new MetaError("Invalid ad account spending limit.");
  }
  const updated = await ctx.graph<{ success?: boolean }>(encodeURIComponent(ctx.creds.adAccountId), {
    method: "POST", form: { spend_cap: (capPaise / 100).toFixed(2) },
  });
  if (updated.success !== true) throw new MetaError("Ad account spending limit is unconfirmed. Keep its campaigns paused.");
  const funding = await readAccountFunding(ctx);
  if (funding.spendCapPaise !== capPaise) throw new MetaError("Ad account spending limit changed. Keep its campaigns paused.");
  if (funding.roomPaise > maxRoomPaise) {
    throw new MetaError("Meta allows more than the customer has left on this ad account. Keep its campaigns paused.");
  }
  return funding;
}
