import { describe, expect, it } from "vitest";
import { offerReadsAsRequest } from "@/lib/brand/offer-text";
import { setupFieldErrors } from "@/lib/brand/setup-fields";
import { validateBrandFields } from "@/lib/brand/validation";

const setup = { name: "Bright Smile", vertical: "dentist", locations: "Toronto", offer: "Free first visit", phone: "", website: "https://a.ca", destination: "website" as const, usp: "" };

describe("offers that read as a request (#3501)", () => {
  it("spots instructions, not offers", () => {
    expect(offerReadsAsRequest("Promote create christmas ad")).toBe(true);
    expect(offerReadsAsRequest("  create christmas ad")).toBe(true);
    expect(offerReadsAsRequest("Free first visit")).toBe(false);
    expect(offerReadsAsRequest("Makeup class 20% off")).toBe(false);
  });

  it("is refused in the setup step and the brand form", () => {
    expect(setupFieldErrors({ ...setup, offer: "create christmas ad" }).offer).toMatch(/request for an ad/);
    expect(setupFieldErrors(setup).offer).toBeUndefined();
    expect(validateBrandFields({ offers: "20% off\nmake a diwali ad" }).map((i) => i.field)).toEqual(["offers"]);
    expect(validateBrandFields({ offers: ["20% off"] })).toEqual([]);
  });
});
