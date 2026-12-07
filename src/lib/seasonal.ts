/**
 * Timely occasion ideas per market (#700, #3510). Turns "today" in the business's timezone into
 * up to two one-tap Create chips (festivals, national days, seasons): India's calendar, Canada's and the US's.
 *
 * Variable-date festivals use generous windows rather than exact lunar dates, so
 * this needs no yearly maintenance. The prompt becomes the campaign goal in the owner's
 * plain words (#1153, #1210): it never asserts a sale, discount or deadline, and the
 * server-side concept prompt and claim check let the ads use only offers saved on Brand.
 */

import { parsePhone } from "@/lib/brand/countries";
import { marketFor, type MarketCountry } from "@/domain/market";
import { createAdsTranslator } from "@/i18n/words";

type Translator = ReturnType<typeof createAdsTranslator>;
type Key = Parameters<Translator>[0];

export interface Suggestion {
  id: string;
  label: string;
  prompt: string;
}

interface Occasion {
  id: string;
  label: string;
  /** The occasion as it reads inside a sentence. */
  name: string;
  /** Inclusive window as month*100+day (wraps across year-end when start > end). */
  startMd: number;
  endMd: number;
  /** A season yields to a festival or national day in the same window (#1210: Chhath over the wedding season). */
  season?: boolean;
}

const md = (month: number, day: number) => month * 100 + day;

/** Month/day of an instant in `timeZone`, independent of the host timezone, so a UTC server and the owner agree on the day. */
function monthDayIn(now: Date, timeZone: string): { month: number; day: number } {
  const parts = new Intl.DateTimeFormat("en-US", { timeZone, month: "numeric", day: "numeric" }).formatToParts(now);
  const get = (t: string) => Number(parts.find((p) => p.type === t)?.value ?? "1");
  return { month: get("month"), day: get("day") };
}

/** India's calendar, ordered by the calendar; the first in-window occasions win. */
export const OCCASIONS: readonly Occasion[] = [
  { id: "new-year", label: "New Year", name: "the New Year", startMd: md(12, 26), endMd: md(1, 5) },
  { id: "sankranti", label: "Makar Sankranti / Pongal / Lohri", name: "Makar Sankranti, Pongal and Lohri", startMd: md(1, 6), endMd: md(1, 16) },
  { id: "republic-day", label: "Republic Day", name: "Republic Day", startMd: md(1, 18), endMd: md(1, 26) },
  { id: "valentines", label: "Valentine's Day", name: "Valentine's Day", startMd: md(2, 5), endMd: md(2, 14) },
  { id: "holi", label: "Holi", name: "Holi", startMd: md(2, 25), endMd: md(3, 22) },
  { id: "summer", label: "Summer season", name: "the summer season", startMd: md(4, 15), endMd: md(5, 24), season: true },
  { id: "back-to-school", label: "Back to school", name: "the back-to-school season", startMd: md(5, 25), endMd: md(6, 20), season: true },
  { id: "monsoon", label: "Monsoon season", name: "the monsoon season", startMd: md(6, 21), endMd: md(8, 5), season: true },
  { id: "independence-day", label: "Independence Day", name: "Independence Day", startMd: md(8, 8), endMd: md(8, 15) },
  { id: "festive", label: "Diwali festive season", name: "the Diwali festive season", startMd: md(9, 25), endMd: md(11, 15) },
  // #1210: Chhath falls six days after Diwali (Oct 23 2028 to Nov 15 2026); Guru Nanak Jayanti on Kartik Purnima (Nov 2 to Nov 24).
  { id: "chhath", label: "Chhath Puja", name: "Chhath Puja", startMd: md(10, 20), endMd: md(11, 18) },
  { id: "gurpurab", label: "Guru Nanak Jayanti", name: "Guru Nanak Jayanti", startMd: md(10, 28), endMd: md(11, 25) },
  { id: "wedding", label: "Wedding season", name: "the wedding season", startMd: md(11, 16), endMd: md(2, 6), season: true },
  { id: "winter", label: "Winter season", name: "the winter season", startMd: md(11, 20), endMd: md(1, 31), season: true },
  { id: "christmas", label: "Christmas", name: "Christmas", startMd: md(12, 15), endMd: md(12, 25) },
];

/**
 * Canada and the US (#3510). Variable-date holidays (Easter, Thanksgiving, Victoria Day) use generous windows like the
 * Indian festivals do. Ids are the words keys under `occasion.*`.
 */
const SHARED_WEST: readonly Occasion[] = [
  { id: "new-year", label: "New Year", name: "the New Year", startMd: md(12, 27), endMd: md(1, 5) },
  { id: "valentines", label: "Valentine's Day", name: "Valentine's Day", startMd: md(2, 5), endMd: md(2, 14) },
  { id: "easter", label: "Easter", name: "Easter", startMd: md(3, 25), endMd: md(4, 20) },
  { id: "mothers-day", label: "Mother's Day", name: "Mother's Day", startMd: md(5, 1), endMd: md(5, 12) },
  { id: "halloween", label: "Halloween", name: "Halloween", startMd: md(10, 15), endMd: md(10, 31) },
  { id: "black-friday", label: "Black Friday", name: "Black Friday", startMd: md(11, 20), endMd: md(12, 2) },
  { id: "christmas", label: "Christmas", name: "Christmas", startMd: md(12, 10), endMd: md(12, 25) },
];

const OCCASIONS_CA: readonly Occasion[] = [
  ...SHARED_WEST,
  { id: "victoria-day", label: "Victoria Day", name: "Victoria Day weekend", startMd: md(5, 13), endMd: md(5, 24) },
  { id: "canada-day", label: "Canada Day", name: "Canada Day", startMd: md(6, 20), endMd: md(7, 1) },
  { id: "back-to-school", label: "Back to school", name: "the back-to-school season", startMd: md(8, 10), endMd: md(9, 7), season: true },
  { id: "thanksgiving-ca", label: "Thanksgiving", name: "Thanksgiving", startMd: md(9, 28), endMd: md(10, 14) },
  { id: "boxing-day", label: "Boxing Day", name: "Boxing Day", startMd: md(12, 26), endMd: md(12, 26) },
];

const OCCASIONS_US: readonly Occasion[] = [
  ...SHARED_WEST,
  { id: "memorial-day", label: "Memorial Day", name: "Memorial Day weekend", startMd: md(5, 20), endMd: md(5, 31) },
  { id: "july-4", label: "July 4th", name: "the Fourth of July", startMd: md(6, 25), endMd: md(7, 4) },
  { id: "back-to-school", label: "Back to school", name: "the back-to-school season", startMd: md(8, 1), endMd: md(9, 7), season: true },
  { id: "thanksgiving-us", label: "Thanksgiving", name: "Thanksgiving", startMd: md(11, 14), endMd: md(11, 28) },
];

const CALENDARS: Record<MarketCountry, readonly Occasion[]> = { IN: OCCASIONS, CA: OCCASIONS_CA, US: OCCASIONS_US };

function inWindow(todayMd: number, startMd: number, endMd: number): boolean {
  return startMd <= endMd
    ? todayMd >= startMd && todayMd <= endMd
    : todayMd >= startMd || todayMd <= endMd; // wraps across year-end
}

/** Up to `max` occasions in season today (in `timeZone`, India's unless given) in the market's calendar, as one-tap goals for `brandName`. */
export function occasionIdeas(
  brandName: string, now: Date = new Date(), max = 2, t: Translator = createAdsTranslator(),
  market: { country: MarketCountry; timeZone?: string } = { country: "IN" },
): Suggestion[] {
  const { month, day } = monthDayIn(now, market.timeZone ?? marketFor("IN").timezone);
  const today = md(month, day);
  const brand = brandName.trim().slice(0, 120) || "my business";
  const inSeason = CALENDARS[market.country].filter((o) => inWindow(today, o.startMd, o.endMd));
  return [...inSeason.filter((o) => !o.season), ...inSeason.filter((o) => o.season)]
    .slice(0, max)
    .map((o) => ({
      id: `occasion-${o.id}`,
      label: t(`occasion.${o.id}` as Key),
      prompt: t("occasion.prompt", { name: t(`occasion.${o.id}Name` as Key), brand }),
    }));
}

/**
 * #679 (QA 2's stranger walk): an India-market business whose phone is from another country (an Austin clinic that never
 * set its country) gets none. A business without a phone is treated as India-based, as elsewhere (#235). A Canada or US
 * business gets its own calendar in its own timezone (#3510).
 */
export function occasionsFor(
  business: { name: string; phone?: string | null; country?: string | null; timezone?: string | null },
  now: Date = new Date(), max = 2, t?: Translator,
): Suggestion[] {
  const market = marketFor(business.country);
  if (market.country === "IN") {
    const phone = business.phone?.trim();
    if (phone && parsePhone(phone).countryCode !== "IN") return [];
  }
  return occasionIdeas(business.name, now, max, t, { country: market.country, timeZone: business.timezone || market.timezone });
}
