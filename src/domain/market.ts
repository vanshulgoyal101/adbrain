/**
 * #3508: a market is data, not branches. One record per country holds what differs by country (money, time,
 * language, units, phone, lead and legal defaults), so callers read `marketFor(country)` and never test a country.
 * Ad money still follows the connected ad account (#3448); the business's market drives copy, dates, phone and compliance.
 */
export const MARKET_COUNTRIES = ["IN", "CA", "US"] as const;
export type MarketCountry = (typeof MARKET_COUNTRIES)[number];

export type Market = {
  country: MarketCountry;
  /** ISO 4217; the default for a business that has no connected ad account yet. */
  currency: "INR" | "CAD" | "USD";
  /** IANA zone used for a business that hasn't set its own. */
  timezone: string;
  /** BCP 47 tag for number and date formatting. */
  locale: string;
  distanceUnit: "km" | "mi";
  /** E.164 country calling code, without "+". */
  dialCode: string;
  englishVariant: "en-IN" | "en-CA" | "en-US";
  /** Where a new campaign sends enquiries unless the owner picks another. */
  leadDefaults: { destination: "whatsapp" | "instant_form"; consentCheckbox: boolean };
  compliance: { consentLaw: "DPDP" | "CASL" | "TCPA"; automatedFollowUp: boolean };
};

const MARKETS: Record<MarketCountry, Market> = {
  IN: {
    country: "IN", currency: "INR", timezone: "Asia/Kolkata", locale: "en-IN", distanceUnit: "km", dialCode: "91", englishVariant: "en-IN",
    leadDefaults: { destination: "whatsapp", consentCheckbox: false }, compliance: { consentLaw: "DPDP", automatedFollowUp: true },
  },
  CA: {
    country: "CA", currency: "CAD", timezone: "America/Toronto", locale: "en-CA", distanceUnit: "km", dialCode: "1", englishVariant: "en-CA",
    leadDefaults: { destination: "instant_form", consentCheckbox: true }, compliance: { consentLaw: "CASL", automatedFollowUp: false },
  },
  US: {
    country: "US", currency: "USD", timezone: "America/New_York", locale: "en-US", distanceUnit: "mi", dialCode: "1", englishVariant: "en-US",
    leadDefaults: { destination: "instant_form", consentCheckbox: true }, compliance: { consentLaw: "TCPA", automatedFollowUp: false },
  },
};

export const DEFAULT_MARKET_COUNTRY: MarketCountry = "IN";

export function isMarketCountry(value: unknown): value is MarketCountry {
  return typeof value === "string" && (MARKET_COUNTRIES as readonly string[]).includes(value);
}

/** The market for a country code; anything unknown or missing is India, so existing businesses render as before. */
export function marketFor(country: unknown): Market {
  return MARKETS[isMarketCountry(country) ? country : DEFAULT_MARKET_COUNTRY];
}
