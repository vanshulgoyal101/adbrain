// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { HowItWorks } from "@/components/campaign-parts";
import { CampaignLeadFormSelect } from "@/components/campaign-lead-form-select";
import { SpendStatusBanner } from "@/components/spend-status";
import { WeeklyCapLine } from "@/components/weekly-cap-line";
import { NoticesProvider } from "@/i18n/notices";
import hi from "../messages/hi.json";

const words = { locale: "hi", messages: hi.notices } as never;
const { labels } = hi.notices;

afterEach(cleanup);

describe("Campaign screen labels in Hindi (#3203)", () => {
  it("shows the lead form label and the what-happens-next steps in Hindi", () => {
    render(<NoticesProvider words={words}>
      <CampaignLeadFormSelect value="" forms={[]} placeholder="-" onChange={() => {}} />
      <HowItWorks />
    </NoticesProvider>);
    expect(screen.getByText(labels.leadForm)).toBeTruthy();
    expect(screen.getByText(labels.whatHappensNext)).toBeTruthy();
    expect(screen.getByText(labels.howStep1)).toBeTruthy();
  });

  it("says the spend cap and the settings link in Hindi", () => {
    render(<NoticesProvider words={words}>
      <SpendStatusBanner evaluation={{ status: "over", capRupees: 1000, usedRupees: 1200, headroomRupees: 0, pct: 120 } as never} />
      <WeeklyCapLine notice={{ capRupees: 1000, projectedWeekly: 2000, exceeds: true }} />
    </NoticesProvider>);
    expect(screen.getByText(labels.manageGuardrails)).toBeTruthy();
    expect(screen.getByText(labels.openSettings)).toBeTruthy();
    expect(screen.getByText(/हफ़्ते के खर्च की सीमा/)).toBeTruthy();
  });

  it("keeps English without a provider", () => {
    render(<HowItWorks />);
    expect(screen.getByText("What happens next")).toBeTruthy();
  });
});
