import { describe, expect, it } from "vitest";
import { createAdsTranslator } from "@/i18n/words";
import { creativeFollowUps, creativeRecommendations } from "@/lib/creative/recommendations";
import hi from "../messages/hi.json";

// #3470: the suggestion and follow-up chips follow the owner's language.
describe("create suggestion chips in Hindi", () => {
  const t = createAdsTranslator({ locale: "hi", messages: hi.create } as never);
  const brand = { name: "Solaride", offers: ["सोलर पैनल"], usps: ["मुफ़्त सर्वे"], target_audience: "घर के मालिक", locations: ["जयपुर"] };
  const english = /\b(Feature|Lead with|Reach|Focus on|Show our work|Invite enquiries|Introduce|Promote|Explore|Try a|Change the|Same )/;

  it("has no English template words in suggestions or follow-ups", () => {
    const chips = [...creativeRecommendations(brand, "", [], t), ...creativeRecommendations({ name: "Solaride" }, "दिवाली पर 20% छूट", [], t), ...creativeFollowUps(t)];
    expect(chips.length).toBeGreaterThan(5);
    for (const chip of chips) expect(`${chip.label}\n${chip.prompt}`, chip.label).not.toMatch(english);
  });

  it("keeps the owner's own words in the Hindi chip", () => {
    const [first] = creativeRecommendations(brand, "", [], t);
    expect(first.label).toContain("सोलर पैनल");
  });
});
