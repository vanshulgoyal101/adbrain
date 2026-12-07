// @vitest-environment jsdom
import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { InstantFormVerdict } from "@/components/campaign-instant-form-verdict";
import { campaignsTranslator } from "@/i18n/words";
import en from "../messages/en.json";
import hi from "../messages/hi.json";
import type { CampaignResult } from "@/lib/types";

// #3527: the lead-form card's verdict is words from the owner's language, in every state.
const latin = /[A-Za-z]{4,}/;
const states: Array<[string, { spend: number; leads: number; cpl: number }]> = [
  ["noLeads", { spend: 900, leads: 0, cpl: 0 }],
  ["cheap", { spend: 600, leads: 12, cpl: 50 }],
  ["ok", { spend: 3150, leads: 23, cpl: 137 }],
  ["pricey", { spend: 5000, leads: 2, cpl: 2500 }],
];
const show = (language: "en" | "hi", figures: { spend: number; leads: number; cpl: number }) => {
  const tc = campaignsTranslator(language === "hi" ? { locale: "hi", messages: hi.campaigns } : { locale: "en", messages: en.campaigns });
  const { container } = render(<InstantFormVerdict result={figures as CampaignResult} status="active" pausedElsewhere={false} resumeElsewhere={false} nextStepLabel={tc("card.nextStep")} tc={tc} />);
  return container.textContent ?? "";
};

describe("<InstantFormVerdict> words (#3527)", () => {
  it.each(states)("%s reads in Hindi with no English sentence left", (_band, figures) => {
    const text = show("hi", figures).replace(/₹[\d,.]+/g, "");
    expect(text).not.toMatch(latin);
    expect(text).toMatch(/[\u0900-\u097F]/);
  });

  it("keeps the English words and figures for English", () => {
    expect(show("en", states[2][1])).toContain("On track.About ₹137 per lead.Steady performance: 23 leads from ₹3,150 and roughly ₹137 per lead.Next step: Keep it running");
    expect(show("en", { spend: 600, leads: 1, cpl: 600 })).toContain("1 lead from");
  });
});
