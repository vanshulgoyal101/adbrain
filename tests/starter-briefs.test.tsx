// @vitest-environment jsdom
import { useState } from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { AssistantStart } from "@/components/ad-assistant/start";
import { createAdsTranslator } from "@/i18n/words";
import { starterBriefs } from "@/lib/creative/starter-briefs";
import type { Business } from "@/lib/types";
import en from "../messages/en.json";
import hi from "../messages/hi.json";

const business = (over: Partial<Business> = {}) => ({
  id: "b1", name: "Solaride", offers: ["Rooftop solar from ₹60,000 per kW."], locations: ["Jaipur"], usps: [], phone: "+919876543210", ...over,
}) as unknown as Business;

describe.each([["en", en.create], ["hi", hi.create]] as const)("starter briefs (%s)", (locale, messages) => {
  const t = createAdsTranslator({ locale, messages } as never);

  it("builds three briefs from the offer and the area, with no invented claim", () => {
    const briefs = starterBriefs(business(), t);
    expect(briefs.map(brief => brief.id)).toEqual(["offer", "area", "today"]);
    for (const brief of briefs) {
      expect(brief.goal.length).toBeLessThanOrEqual(500);
      expect(brief.goal).not.toMatch(/\{|\}/);
    }
    expect(briefs[0].goal).toContain("Rooftop solar from ₹60,000 per kW");
    expect(briefs[1].goal).toContain("Jaipur");
    expect(briefs[1].goal).toContain("Rooftop solar");
    expect(briefs[2].goal).toContain("Rooftop solar");
    expect(briefs[0].goal).not.toBe(briefs[1].goal);
  });

  it("is empty when the offer or the area is missing", () => {
    expect(starterBriefs(business({ offers: [] }), t)).toEqual([]);
    expect(starterBriefs(business({ offers: ["  "] }), t)).toEqual([]);
    expect(starterBriefs(business({ locations: [] }), t)).toEqual([]);
  });

  it("skips an offer that reads as a request (#3501)", () => {
    const briefs = starterBriefs(business({ offers: ["create christmas ad", "Free spine check"] }), t);
    expect(briefs[0].label).toContain("Free spine check");
    expect(briefs.map(brief => brief.goal).join(" ")).not.toMatch(/christmas/i);
    expect(starterBriefs(business({ offers: ["Create christmas ad"] }), t)).toEqual([]);
  });

  function Screen({ brand }: { brand: Business }) {
    const [goal, setGoal] = useState("");
    return <AssistantStart t={t} lang={locale} business={brand} goal={goal} setGoal={setGoal} opening={null} occasions={[]} recentGoals={[]} setReferenceBrief={() => undefined}
      language="en" pickLanguage={() => undefined} loading={false} start={() => undefined} />;
  }

  it("shows the three on an empty goal; a tap fills the field for editing and they step aside", () => {
    render(<Screen brand={business()} />);
    const field = screen.getByRole("textbox", { name: messages.goal });
    expect(screen.getByText(messages.starters.heading)).toBeInTheDocument();
    const expected = starterBriefs(business(), t);
    fireEvent.click(screen.getByRole("button", { name: new RegExp(expected[1].label.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")) }));
    expect(field).toHaveValue(expected[1].goal);
    expect(screen.queryByText(messages.starters.heading)).toBeNull();
    fireEvent.change(field, { target: { value: `${expected[1].goal} Edited` } });
    expect(field).toHaveValue(`${expected[1].goal} Edited`);
  });

  it("hidden when facts are missing", () => {
    render(<Screen brand={business({ locations: [] })} />);
    expect(screen.queryByText(messages.starters.heading)).toBeNull();
  });
});
