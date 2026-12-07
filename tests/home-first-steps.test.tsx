// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import en from "../messages/en.json";
import hi from "../messages/hi.json";
import { HomeFirstSteps } from "@/components/home-first-steps";
import { homeFirstSteps } from "@/lib/home-first-steps";

afterEach(cleanup);

const base = { hasBusiness: false, creatives: 0, campaigns: [] as { meta_campaign_id: string | null; status: "draft" | "active" | "paused" | "completed" }[], enquiries: 0 };
const states = (input: typeof base) => homeFirstSteps(input)?.map((step) => `${step.id}:${step.state}`);

describe("homeFirstSteps (#3307)", () => {
  it("walks brand, ad, launch, enquiry with one next step", () => {
    expect(states(base)).toEqual(["brand:next", "ad:later", "launch:later", "enquiry:later"]);
    expect(states({ ...base, hasBusiness: true })).toEqual(["brand:done", "ad:next", "launch:later", "enquiry:later"]);
    expect(states({ ...base, hasBusiness: true, creatives: 2 })).toEqual(["brand:done", "ad:done", "launch:next", "enquiry:later"]);
    expect(states({ ...base, hasBusiness: true, creatives: 2, campaigns: [{ meta_campaign_id: "1", status: "active" as const }] })).toEqual(["brand:done", "ad:done", "launch:done", "enquiry:next"]);
  });

  it("a draft campaign that never reached Meta is not a launch", () => {
    expect(states({ ...base, hasBusiness: true, creatives: 1, campaigns: [{ meta_campaign_id: null, status: "draft" as const }] })?.[2]).toBe("launch:next");
  });

  it("an ended campaign is not a launch: the next step stays Launch (#3542)", () => {
    expect(states({ ...base, hasBusiness: true, creatives: 1, campaigns: [{ meta_campaign_id: "1", status: "completed" }] })?.[2]).toBe("launch:next");
    expect(states({ ...base, hasBusiness: true, creatives: 1, campaigns: [{ meta_campaign_id: "1", status: "paused" }] })?.[2]).toBe("launch:done");
  });

  it("is hidden once there is an enquiry", () => {
    expect(homeFirstSteps({ ...base, hasBusiness: true, creatives: 1, campaigns: [{ meta_campaign_id: "1", status: "active" as const }], enquiries: 1 })).toBeNull();
  });
});

describe.each([["en", en.home.firstSteps], ["hi", hi.home.firstSteps]] as const)("HomeFirstSteps in %s", (locale, words) => {
  const inputs = [
    { hasBusiness: false, creatives: 0, next: "brand" },
    { hasBusiness: true, creatives: 0, next: "ad" },
    { hasBusiness: true, creatives: 1, next: "launch" },
  ] as const;

  it.each(inputs)("next step $next: one button, done steps collapsed", ({ next, ...rest }) => {
    const steps = homeFirstSteps({ ...base, ...rest })!;
    render(<HomeFirstSteps steps={steps} locale={locale} />);
    const link = screen.getByRole("link");
    expect(link).toHaveTextContent(words[next].action);
    expect(link).toHaveAttribute("href", steps.find((step) => step.state === "next")!.href);
    const done = steps.filter((step) => step.state === "done").length;
    if (done) expect(screen.getByText(words.done.replace("{n}", String(done)).replace("{total}", "4"))).toBeInTheDocument();
    else expect(document.querySelector("details")).toBeNull();
  });

  it("the first enquiry is the last step, pointing at Enquiries", () => {
    const steps = homeFirstSteps({ ...base, hasBusiness: true, creatives: 1, campaigns: [{ meta_campaign_id: "1", status: "active" as const }] })!;
    render(<HomeFirstSteps steps={steps} locale={locale} />);
    expect(screen.getByRole("link")).toHaveAttribute("href", "/leads");
    expect(screen.getByRole("link")).toHaveTextContent(words.enquiry.action);
  });
});
