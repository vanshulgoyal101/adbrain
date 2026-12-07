import { describe, expect, it } from "vitest";
import { DEFAULT_MARKET_COUNTRY, MARKET_COUNTRIES, isMarketCountry, marketFor } from "@/domain/market";

describe("market model (#3508)", () => {
  it("India is the default, so a business with no country renders as before", () => {
    expect(DEFAULT_MARKET_COUNTRY).toBe("IN");
    for (const missing of [undefined, null, "", "in", "XX", 91]) expect(marketFor(missing).country).toBe("IN");
    expect(marketFor("IN")).toMatchObject({ currency: "INR", timezone: "Asia/Kolkata", locale: "en-IN", dialCode: "91", distanceUnit: "km" });
  });

  it("Canada and the US carry their own money, time, phone, units and consent defaults", () => {
    expect(marketFor("CA")).toMatchObject({ currency: "CAD", dialCode: "1", distanceUnit: "km", englishVariant: "en-CA", leadDefaults: { destination: "instant_form", consentCheckbox: true } });
    expect(marketFor("US")).toMatchObject({ currency: "USD", dialCode: "1", distanceUnit: "mi", englishVariant: "en-US", compliance: { consentLaw: "TCPA", automatedFollowUp: false } });
  });

  it.each(MARKET_COUNTRIES)("%s: every entry is complete, valid", (country) => {
    const market = marketFor(country);
    expect(isMarketCountry(country)).toBe(true);
    expect(market.country).toBe(country);
    expect(() => new Intl.DateTimeFormat(market.locale, { timeZone: market.timezone })).not.toThrow();
  });
});
