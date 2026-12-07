import { describe, expect, it } from "vitest";
import { createAdsTranslator } from "@/i18n/words";
import { occasionIdeas } from "@/lib/seasonal";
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

// #3487: the "Coming up" occasion chips follow the owner's language too.
describe("occasion chips in Hindi", () => {
  const t = createAdsTranslator({ locale: "hi", messages: hi.create } as never);
  const everyMonth = ["2026-01-10", "2026-02-10", "2026-03-10", "2026-05-01", "2026-06-25", "2026-08-10", "2026-10-26", "2026-11-25", "2026-12-20"];

  it("has no English occasion names or sentence in any season", () => {
    for (const day of everyMonth) {
      for (const idea of occasionIdeas("सोलराइड", new Date(`${day}T06:00:00Z`), 5, t)) {
        expect(`${idea.label}\n${idea.prompt}`, `${day} ${idea.id}`).not.toMatch(/[A-Za-z]/);
      }
    }
  });

  it("keeps the English text unchanged by default", () => {
    expect(occasionIdeas("Sharma Dental", new Date("2026-10-26T06:00:00Z"))[0]).toMatchObject({ label: "Diwali festive season", prompt: "An ad for the Diwali festive season from Sharma Dental." });
  });
});

// #3501: an instruction-like offer is never echoed as "Feature: …" / "Promote …".
describe("suggestion chips with an instruction-like offer", () => {
  it("skips it and keeps real offers", () => {
    const chips = creativeRecommendations({ name: "Solaride", offers: ["create christmas ad", "Free site survey"] });
    expect(chips.map((chip) => chip.label).join("|")).not.toMatch(/christmas/i);
    expect(chips.some((chip) => chip.label.includes("Free site survey"))).toBe(true);
  });
});
