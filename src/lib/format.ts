/**
 * The one place AdBrain formats money, dates and counts for owners (#403 S2).
 * Fixed locale and timezone, so the server and the browser render the same string.
 */

import type { AdAccountCurrency } from "@/lib/meta-shared/ad-account-money";

const LOCALE = "en-IN";
const TIME_ZONE = "Asia/Kolkata";
// #3508: USD and CAD accounts group in thousands, not lakh.
const WESTERN_LOCALE = "en-US";

const wholeRupees = new Intl.NumberFormat(LOCALE, { style: "currency", currency: "INR", maximumFractionDigits: 0 });
const withPaise = new Intl.NumberFormat(LOCALE, { style: "currency", currency: "INR", minimumFractionDigits: 2, maximumFractionDigits: 2 });

type Formatters = { whole: Intl.NumberFormat; fraction: Intl.NumberFormat };
const formatters: Record<AdAccountCurrency, Formatters> = {
  INR: { whole: wholeRupees, fraction: withPaise },
  USD: {
    whole: new Intl.NumberFormat(WESTERN_LOCALE, { style: "currency", currency: "USD", maximumFractionDigits: 0 }),
    fraction: new Intl.NumberFormat(WESTERN_LOCALE, { style: "currency", currency: "USD", minimumFractionDigits: 2, maximumFractionDigits: 2 }),
  },
  CAD: {
    whole: new Intl.NumberFormat(WESTERN_LOCALE, { style: "currency", currency: "CAD", maximumFractionDigits: 0 }),
    fraction: new Intl.NumberFormat(WESTERN_LOCALE, { style: "currency", currency: "CAD", minimumFractionDigits: 2, maximumFractionDigits: 2 }),
  },
};

/** "₹10,000"; amounts under ₹100 keep their paise ("₹7.78", "₹68.73") because they matter there. #3448: a CAD account passes "CAD" ("CA$10,000", "CA$7.78"). */
export function formatMoney(rupees: number, currency: AdAccountCurrency = "INR"): string {
  if (!Number.isFinite(rupees)) return "—";
  const rounded = Math.round(rupees * 100) / 100;
  const { whole, fraction } = formatters[currency];
  return Math.abs(rounded) < 100 && !Number.isInteger(rounded) ? fraction.format(rounded) : whole.format(Math.round(rounded));
}

/** #1290: exact like a receipt, but no ".00" on whole rupees ("₹10,000", "₹12,345.67"). */
export function formatMoneyExact(rupees: number): string {
  if (!Number.isFinite(rupees)) return "—";
  const rounded = Math.round(rupees * 100) / 100;
  return Number.isInteger(rounded) ? wholeRupees.format(rounded) : withPaise.format(rounded);
}

/** #1290: large amounts the way owners say them ("₹12.3 lakh", "₹1.5 crore"); under ₹1 lakh as formatMoney. */
export function formatMoneyShort(rupees: number, language: "en" | "hi" = "en"): string {
  if (!Number.isFinite(rupees)) return "—";
  const size = Math.abs(rupees);
  const hi = language === "hi";
  const unit = size >= 1_00_00_000 ? [1_00_00_000, hi ? "करोड़" : "crore"] as const : size >= 1_00_000 ? [1_00_000, hi ? "लाख" : "lakh"] as const : null;
  if (!unit) return formatMoney(rupees);
  const value = Math.round((rupees / unit[0]) * 10) / 10;
  return `₹${new Intl.NumberFormat(LOCALE, { maximumFractionDigits: 1 }).format(value)} ${unit[1]}`;
}

/** "₹280 a day"; "₹280 प्रति दिन" in Hindi. */
export function formatPerDay(rupees: number, language: "en" | "hi" = "en", currency?: AdAccountCurrency): string {
  return `${formatMoney(rupees, currency)} ${language === "hi" ? "प्रति दिन" : "a day"}`;
}

/** "1,23,456". */
export function formatNumber(n: number): string {
  return new Intl.NumberFormat(LOCALE).format(n);
}

const parts = (d: Date, options: Intl.DateTimeFormatOptions, locale = LOCALE, timeZone = TIME_ZONE) =>
  Object.fromEntries(new Intl.DateTimeFormat(locale, { timeZone, ...options }).formatToParts(d).map((p) => [p.type, p.value]));

const calendarDay = (d: Date, timeZone: string) => { const p = parts(d, { day: "numeric", month: "numeric", year: "numeric" }, LOCALE, timeZone); return `${p.year}-${p.month}-${p.day}`; };

/**
 * "today, 9:40 am" and "yesterday, 9:40 am" by the calendar day in `timeZone` (India unless given; #1290, #3508); "24 Oct, 4:30 pm" otherwise
 * this year; "24 Oct 2025" for earlier years. "" for an invalid date.
 */
export function formatDate(date: Date | string, now: Date = new Date(), language: "en" | "hi" = "en", timeZone: string = TIME_ZONE): string {
  const d = typeof date === "string" ? new Date(date) : date;
  if (Number.isNaN(d.getTime())) return "";
  // #1877: Hindi month names and day words, with Latin digits like the rest of Home.
  const p = parts(d, { day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit", hour12: true, numberingSystem: "latn" }, language === "hi" ? "hi-IN" : LOCALE, timeZone);
  if (p.year !== parts(now, { year: "numeric" }, LOCALE, timeZone).year) return `${p.day} ${p.month} ${p.year}`;
  const time = `${p.hour}:${p.minute} ${String(p.dayPeriod).toLowerCase()}`;
  if (calendarDay(d, timeZone) === calendarDay(now, timeZone)) return `${language === "hi" ? "आज" : "today"}, ${time}`;
  if (calendarDay(d, timeZone) === calendarDay(new Date(now.getTime() - 86_400_000), timeZone)) return `${language === "hi" ? "कल" : "yesterday"}, ${time}`;
  return `${p.day} ${p.month}, ${time}`;
}

/** #1292: "9:40 am" today, "9:40 pm yesterday", otherwise "24 Oct, 9:40 am", for "tapped your ad at …". */
export function formatClock(date: Date | string, now: Date = new Date(), language: "en" | "hi" = "en", timeZone: string = TIME_ZONE): string {
  const d = typeof date === "string" ? new Date(date) : date;
  if (Number.isNaN(d.getTime())) return "";
  const p = parts(d, { day: "numeric", month: "short", hour: "numeric", minute: "2-digit", hour12: true, numberingSystem: "latn" }, language === "hi" ? "hi-IN" : LOCALE, timeZone);
  const time = `${p.hour}:${p.minute} ${String(p.dayPeriod).toLowerCase()}`;
  if (calendarDay(d, timeZone) === calendarDay(now, timeZone)) return time;
  if (calendarDay(d, timeZone) === calendarDay(new Date(now.getTime() - 86_400_000), timeZone)) return language === "hi" ? `कल ${time}` : `${time} yesterday`;
  return `${p.day} ${p.month}, ${time}`;
}

/** #1290: a day without the time ("24 Oct"), by the calendar in `timeZone` (India unless given; #3508). "" for an invalid date. */
export function formatDay(date: Date | string, language: "en" | "hi" = "en", timeZone: string = TIME_ZONE): string {
  const d = typeof date === "string" ? new Date(date) : date;
  if (Number.isNaN(d.getTime())) return "";
  const p = parts(d, { day: "numeric", month: "short", numberingSystem: "latn" }, language === "hi" ? "hi-IN" : LOCALE, timeZone);
  return `${p.day} ${p.month}`;
}
