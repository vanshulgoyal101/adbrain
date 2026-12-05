// @vitest-environment jsdom
// #3303: the four plan lines above the Launch confirm equal the plan's own figures, in English and Hindi.
import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { LaunchPlanLines } from "@/components/campaigns/launch-plan-lines";
import { launchPlan } from "@/lib/campaign/launch-plan";
import { namespaceMessages, type AppLocale } from "@/i18n/locale";
import { campaignsTranslator } from "@/i18n/words";
import type { DeliverySnapshot } from "@/components/campaigns/use-activation-review";

const targeting = {
  geo_locations: { cities: [{ key: "1", name: "Jaipur" }, { key: "2", name: "Ajmer" }] },
  age_min: 18, age_max: 65, age_range: [25, 45],
};
const delivery = (destinationType: string, adSetTargeting: unknown = targeting) => ({
  campaign: { id: "1", status: "PAUSED", effectiveStatus: "PAUSED" },
  adSets: [{ id: "2", status: "PAUSED", effectiveStatus: "PAUSED", dailyBudgetPaise: 50000, pageId: "p", destinationType, targeting: adSetTargeting }],
  ads: [],
}) as DeliverySnapshot;

function lines(locale: AppLocale, snapshot: DeliverySnapshot, days: number | null) {
  const words = { locale, messages: namespaceMessages(locale, "campaigns") };
  render(<LaunchPlanLines tc={campaignsTranslator(words)} locale={locale} delivery={snapshot} dailyBudget={500} days={days} />);
  return within(screen.getByRole("region")).getAllByRole("listitem").map((item) => item.textContent);
}

describe("launch plan figures (#3303)", () => {
  it("adds 18% GST to the whole run and reads area and age from the plan", () => {
    expect(launchPlan({ dailyBudget: 500, days: 3, destinationType: "WHATSAPP", targeting })).toEqual({
      perDay: 500, totalWithGst: 1770, days: 3, destination: "whatsapp", places: ["Jaipur", "Ajmer"], age: { min: 25, max: 45 },
    });
  });

  it("WhatsApp plan, English: spend with GST, landing, who, how long", () => {
    expect(lines("en", delivery("WHATSAPP"), 3)).toEqual([
      "₹500 a day. About ₹1,770 over 3 days including GST.",
      "People who tap your ad start a WhatsApp chat with you.",
      "Shown in Jaipur and Ajmer, to people aged 25 to 45.",
      "Runs for 3 days, then Meta stops it.",
    ]);
  });

  it("website plan, Hindi", () => {
    expect(lines("hi", delivery("WEBSITE"), 3)).toEqual([
      "₹500 रोज़। 3 दिन में GST मिलाकर लगभग ₹1,770।",
      "विज्ञापन पर टैप करने वाले लोग आपकी वेबसाइट खोलते हैं।",
      "Jaipur और Ajmer में, 25 से 45 साल के लोगों को दिखेगा।",
      "3 दिन चलेगा, फिर Meta इसे रोक देगा।",
    ]);
  });

  it("a run without an end date says GST is extra and that it runs until paused", () => {
    expect(lines("en", delivery("WHATSAPP"), null)).toEqual([
      "₹500 a day plus GST, until you pause it.",
      "People who tap your ad start a WhatsApp chat with you.",
      "Shown in Jaipur and Ajmer, to people aged 25 to 45.",
      "Runs until you pause it.",
    ]);
  });

  it("says Meta sets what the plan doesn't name", () => {
    expect(lines("en", delivery("ON_AD", null), 1).slice(1, 3)).toEqual([
      "People who tap your ad fill in a form on Facebook.",
      "Who sees it is set in Meta.",
    ]);
  });
});
