import { describe, expect, it } from "vitest";
import { campaignsTranslator } from "@/i18n/words";
import { radiusDisplay } from "@/lib/distance";

describe("radius reads in the owner's unit (#3510)", () => {
  it("keeps km for India, Canada and unknown markets", () => {
    for (const country of ["IN", "CA", null, undefined]) expect(radiusDisplay(25, country, (u) => u)).toEqual({ n: 25, unit: "km" });
  });
  it("shows miles for the US", () => {
    expect(radiusDisplay(25, "US", (u) => u)).toEqual({ n: 16, unit: "mi" });
  });
  it("words both units in the three radius messages", () => {
    const t = campaignsTranslator();
    const word = (unit: "km" | "mi") => t(`distance.${unit}`);
    expect(t("targeting.radius", radiusDisplay(25, "IN", word))).toBe("Radius around each city: 25 km");
    expect(t("composer.cityRadius", radiusDisplay(25, "US", word))).toBe("city radius 16 mi");
    expect(t("review.facts.radius", radiusDisplay(25, "US", word))).toBe("16 mi radius");
  });
});
