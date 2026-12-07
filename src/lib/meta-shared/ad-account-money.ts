/**
 * #3448: money in the connected ad account's own currency. Only an allow-list is supported (not every Meta currency),
 * and each entry carries its ISO 4217 minor-unit exponent. Wallet and Razorpay stay INR; a non-INR account is
 * own-billing only (managed accounts are always INR).
 */
export const SUPPORTED_AD_ACCOUNT_CURRENCIES = ["INR", "CAD", "USD"] as const;
export type AdAccountCurrency = (typeof SUPPORTED_AD_ACCOUNT_CURRENCIES)[number];

export type AdAccountMoney = {
  currency: AdAccountCurrency;
  /** ISO 4217 minor-unit exponent: INR, CAD and USD all have 2 (paise, cents). */
  exponent: number;
  /** Meta's smallest daily budget for one impression-billed ad set, in whole units of `currency`. */
  minDailyBudget: number;
};

const ACCOUNT_MONEY: Record<AdAccountCurrency, AdAccountMoney> = {
  // #1799: ₹95.46 read from the account on Oct 29, rounded up.
  INR: { currency: "INR", exponent: 2, minDailyBudget: 96 },
  // TODO(#3448): replace with the floor read from a CAD test ad account's validate_only tape (floor-1 and floor).
  CAD: { currency: "CAD", exponent: 2, minDailyBudget: 2 },
  // TODO(#3509): placeholder until a USD test ad account's validate_only tape (floor-1 and floor) is recorded.
  USD: { currency: "USD", exponent: 2, minDailyBudget: 2 },
};

export function isSupportedAdAccountCurrency(currency: unknown): currency is AdAccountCurrency {
  return typeof currency === "string" && (SUPPORTED_AD_ACCOUNT_CURRENCIES as readonly string[]).includes(currency);
}

/** The money rules for an account currency; null when AdBrain doesn't run ads in it. */
export function adAccountMoney(currency: unknown): AdAccountMoney | null {
  return isSupportedAdAccountCurrency(currency) ? ACCOUNT_MONEY[currency] : null;
}

/** Whole units to minor units ("₹96" → 9600 paise; CAD 2 → 200 cents). */
export function toMinorUnits(amount: number, money: AdAccountMoney): number {
  return Math.round(amount * 10 ** money.exponent);
}

/** Minor units to whole units. */
export function fromMinorUnits(minor: number, money: AdAccountMoney): number {
  return minor / 10 ** money.exponent;
}

/** "₹96" or "CA$2" for an amount in whole units of the account's currency. */
export function formatAccountAmount(amount: number, currency: AdAccountCurrency, locale = "en-IN"): string {
  return new Intl.NumberFormat(locale, { style: "currency", currency, maximumFractionDigits: Number.isInteger(amount) ? 0 : 2 }).format(amount);
}
