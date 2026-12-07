/**
 * Spend guardrails — pure evaluation logic (no I/O).
 *
 * Campaigns are created paused; money is only committed once a campaign is
 * ACTIVE. So the forward-looking guard is the **projected weekly commitment**
 * (sum of active campaigns' daily budgets × 7), and the backward-looking signal
 * is **tracked spend** (the latest insights snapshot summed across campaigns).
 * The cap is gauged against whichever is larger.
 */

import type { CampaignInsights } from "@/lib/meta/insights";
import type { Campaign } from "@/lib/types";
import { formatMoney } from "@/lib/format";
import { isSupportedAdAccountCurrency } from "@/lib/meta-shared/ad-account-money";

const WEEK_DAYS = 7;

/** Per-business guardrail configuration. */
export interface SpendLimits {
  /** Weekly ad-spend ceiling in rupees; null = no cap. */
  weeklyCapRupees: number | null;
  /** The cap's currency (#3476); a cap only applies to an ad account in the same currency. */
  weeklyCapCurrency: string;
  /** Warn once used spend reaches this percent of the cap (1–100). */
  alertPct: number;
  /** Auto-pause active campaigns once tracked spend reaches the cap. */
  autoPause: boolean;
}

export const DEFAULT_SPEND_LIMITS: SpendLimits = {
  weeklyCapRupees: null,
  weeklyCapCurrency: "INR",
  alertPct: 80,
  autoPause: false,
};

/** A cap amount in its own currency; a stored code we do not support is shown plainly rather than guessed. */
export function formatCap(amount: number, currency: string): string {
  return isSupportedAdAccountCurrency(currency) ? formatMoney(amount, currency) : `${currency} ${amount}`;
}

/** The symbol to label an input in: "₹", "CA$". */
export function currencySymbol(currency: string): string {
  return formatCap(0, currency).replace("0", "").trim();
}

/** The minimal campaign shape the guardrails need. */
export interface CampaignSpend {
  id: string;
  status: string;
  /** Daily budget in rupees (null when Meta uses ad-set budget). */
  dailyBudget: number | null;
  /** Actual tracked spend in rupees from the latest results snapshot. */
  spend: number;
}

export type GuardStatus = "off" | "ok" | "approaching" | "over";

export interface SpendEvaluation {
  capRupees: number | null;
  projectedWeekly: number;
  trackedSpend: number;
  /** The figure gauged against the cap: max(projected, tracked). */
  usedRupees: number;
  /** Percent of the cap used (0 when no cap). */
  pct: number;
  status: GuardStatus;
  /** Rupees of headroom left under the cap (0 when over or no cap). */
  headroomRupees: number;
  /** The cap's currency (#3479); the figures above are in it. Absent means rupees. */
  currency?: string;
}

const isActive = (c: CampaignSpend) => c.status === "active";
const num = (n: number | null | undefined) =>
  Number.isFinite(n as number) && (n as number) > 0 ? (n as number) : 0;

/** Projected weekly commitment from currently-active campaigns. */
export function projectedWeeklySpend(campaigns: CampaignSpend[]): number {
  return campaigns
    .filter(isActive)
    .reduce((sum, c) => sum + num(c.dailyBudget) * WEEK_DAYS, 0);
}

/** Total tracked spend across all campaigns (from latest snapshots). */
export function trackedSpend(campaigns: CampaignSpend[]): number {
  return campaigns.reduce((sum, c) => sum + num(c.spend), 0);
}

/** Evaluate the guardrail status for a business. */
export function evaluateSpend(
  campaigns: CampaignSpend[],
  limits: SpendLimits,
): SpendEvaluation {
  const projectedWeekly = projectedWeeklySpend(campaigns);
  const tracked = trackedSpend(campaigns);
  const usedRupees = Math.max(projectedWeekly, tracked);
  const cap = limits.weeklyCapRupees;

  if (!cap || cap <= 0) {
    return {
      capRupees: null,
      projectedWeekly,
      trackedSpend: tracked,
      usedRupees,
      pct: 0,
      status: "off",
      headroomRupees: 0,
      currency: limits.weeklyCapCurrency,
    };
  }

  const pct = Math.round((usedRupees / cap) * 100);
  const status: GuardStatus =
    usedRupees >= cap ? "over" : pct >= limits.alertPct ? "approaching" : "ok";

  return {
    capRupees: cap,
    projectedWeekly,
    trackedSpend: tracked,
    usedRupees,
    pct,
    status,
    headroomRupees: Math.max(cap - usedRupees, 0),
    currency: limits.weeklyCapCurrency,
  };
}

/**
 * Whether turning on (or creating active) a campaign with `newDailyBudget`
 * would push the projected weekly commitment past the cap.
 */
export function wouldExceedCap(
  activeCampaigns: CampaignSpend[],
  newDailyBudgetRupees: number,
  capRupees: number | null,
): { verified: true; exceeds: boolean; projectedAfter: number } | { verified: false; exceeds: true; projectedAfter: null } {
  const positiveFinite = (value: number | null) => value !== null && Number.isFinite(value) && value > 0;
  if (!positiveFinite(newDailyBudgetRupees)
    || (capRupees !== null && (!positiveFinite(capRupees)
      || activeCampaigns.some(campaign => isActive(campaign) && !positiveFinite(campaign.dailyBudget))))) {
    return { verified: false, exceeds: true, projectedAfter: null };
  }
  const projectedAfter =
    projectedWeeklySpend(activeCampaigns) + num(newDailyBudgetRupees) * WEEK_DAYS;
  if (!Number.isFinite(projectedAfter)) return { verified: false, exceeds: true, projectedAfter: null };
  return { verified: true, exceeds: capRupees !== null && projectedAfter > capRupees, projectedAfter };
}

/** #1342: what the owner sees about the weekly cap before activating, from the same projection Activate refuses on. */
export type WeeklyCapNotice = {
  capRupees: number;
  /** Weekly commitment after this campaign runs (live ones + this × 7); null when it can't be worked out. */
  projectedWeekly: number | null;
  exceeds: boolean;
};

/** Null when no cap is set. `otherActive` must leave out the campaign being priced. */
export function weeklyCapNotice(
  otherActive: CampaignSpend[],
  dailyBudgetRupees: number,
  capRupees: number | null,
): WeeklyCapNotice | null {
  if (capRupees === null || !Number.isFinite(capRupees) || capRupees <= 0) return null;
  const projection = wouldExceedCap(otherActive, dailyBudgetRupees, capRupees);
  return projection.verified
    ? { capRupees, projectedWeekly: projection.projectedAfter, exceeds: projection.exceeds }
    : { capRupees, projectedWeekly: null, exceeds: false };
}

/**
 * A campaign's true daily spend ceiling. Meta ad-set budgets are per ad set,
 * not shared across the campaign, so an A/B campaign with N ad sets spends
 * `perAdSet × N` per day — not `perAdSet`. Persisting this effective figure as
 * the campaign's `daily_budget` keeps every guardrail calculation honest.
 */
export function effectiveDailyBudget(
  perAdSetRupees: number,
  adSetCount: number,
): number {
  return num(perAdSetRupees) * Math.max(1, Math.floor(adSetCount));
}

/**
 * Active campaign ids that should be auto-paused: only when auto-pause is on and
 * tracked spend has reached the cap. Returns [] otherwise.
 */
export function campaignsToAutoPause(
  campaigns: CampaignSpend[],
  limits: SpendLimits,
): string[] {
  const cap = limits.weeklyCapRupees;
  if (!limits.autoPause || !cap || cap <= 0) return [];
  if (trackedSpend(campaigns) < cap) return [];
  return campaigns.filter(isActive).map((c) => c.id);
}

function currentWeekRange(timezoneName: string, now: Date) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: timezoneName, year: "numeric", month: "2-digit", day: "2-digit",
  }).formatToParts(now);
  const part = (type: string) => parts.find(value => value.type === type)?.value;
  const today = `${part("year")}-${part("month")}-${part("day")}`;
  const date = new Date(`${today}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() - (date.getUTCDay() + 6) % 7);
  return { start: date.toISOString().slice(0, 10), end: today };
}

export interface WeeklySpendObservation {
  insights: CampaignInsights;
  currency: string | null;
  timezoneName: string | null;
}

export async function weeklySpendDecision(
  campaigns: Campaign[],
  limits: SpendLimits,
  read: (campaign: Campaign) => Promise<WeeklySpendObservation>,
  now = new Date(),
): Promise<{ toPause: string[]; verified: boolean }> {
  const active = campaigns.filter(campaign => campaign.status === "active").map(campaign => campaign.id);
  if (!active.length || !limits.autoPause || limits.weeklyCapRupees === null) return { toPause: [], verified: true };
  if (!Number.isFinite(limits.weeklyCapRupees) || limits.weeklyCapRupees <= 0) {
    return { toPause: active, verified: false };
  }

  const spends: CampaignSpend[] = [];
  for (const campaign of campaigns) {
    if (campaign.status === "draft" && !campaign.meta_campaign_id) continue;
    if (!campaign.meta_campaign_id) return { toPause: active, verified: false };
    try {
      const { insights, currency, timezoneName } = await read(campaign);
      if (currency !== limits.weeklyCapCurrency || !timezoneName || !Number.isFinite(insights.spend) || insights.spend < 0) {
        return { toPause: active, verified: false };
      }
      const week = currentWeekRange(timezoneName, now);
      if (!insights.noDelivery && (insights.periodStart !== week.start || insights.periodEnd !== week.end)) {
        return { toPause: active, verified: false };
      }
      spends.push({ id: campaign.id, status: campaign.status, dailyBudget: campaign.daily_budget, spend: insights.spend });
    } catch {
      return { toPause: active, verified: false };
    }
  }
  return { toPause: campaignsToAutoPause(spends, limits), verified: true };
}
