// @vitest-environment jsdom
// #3242 (#1226): a new owner with no campaigns, enquiries or results sees what will appear and one button to the next step.
import { render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import en from "../messages/en.json";
import hi from "../messages/hi.json";
import { WorkspaceHome } from "@/components/workspace-home";
import { Campaigns } from "@/components/campaigns";
import { LeadInboxEmpty } from "@/components/lead-inbox-empty";
import { NoticesProvider } from "@/i18n/notices";
import type { Business } from "@/lib/types";

vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn() }) }));
vi.mock("@/lib/supabase/client", () => ({ createClient: () => ({}) }));
vi.mock("@/components/campaign-chat", () => ({ CampaignChat: () => null }));
vi.mock("@/components/meta-connect/meta-connect-dialog", () => ({ MetaConnectDialog: () => null }));

const business = { id: "11111111-1111-4111-8111-111111111111", owner_id: "o1", name: "Solar", vertical: "solar", description: "x", brand_voice: null, target_audience: "a", locations: ["Jaipur"] } as Business;
const all = { en, hi } as const;

describe.each(["en", "hi"] as const)("a new owner's empty screens (%s)", (locale) => {
  const m = all[locale];
  it("Home: one sentence and one button to Create", () => {
    render(<WorkspaceHome business={business} creatives={[]} campaigns={[]} audit={[]} metaReady={false} spend={null} locale={locale} />);
    expect(screen.getByRole("link", { name: m.workQueue.createAction })).toHaveAttribute("href", "/create");
    // #3307: the four steps' next button points at the same place as the work card, so there is still one place to go.
    expect(screen.getByRole("link", { name: m.home.firstSteps.ad.action })).toHaveAttribute("href", "/create");
    for (const link of screen.getAllByRole("link")) expect(link).toHaveAttribute("href", "/create");
    expect(screen.queryByText("0")).toBeNull();
  });

  it("Campaigns: says what appears and offers the one New campaign button", () => {
    render(<NoticesProvider words={{ locale, messages: m.notices } as never}><Campaigns business={business} approved={[]} initialCampaigns={[]} initialResults={{}} leadForms={[]} leadFormError={null} metaReady={false}
      adAccountId="act_1" campaignWords={{ locale, messages: m.campaigns } as never} /></NoticesProvider>);
    expect(screen.getByRole("heading", { name: m.campaigns.empty.none })).toBeTruthy();
    expect(screen.getByText(m.campaigns.empty.start)).toBeTruthy();
    expect(screen.getByRole("link", { name: m.campaigns.composer.goStudio })).toBeTruthy();
    if (locale === "hi") expect(document.body.textContent).not.toMatch(/tips to get more replies|Greeting message/);
    expect(screen.queryByRole("table")).toBeNull();
  });

  it("Enquiries: says what appears and offers one next step", () => {
    const words = { locale, messages: m.enquiries } as never;
    const { container } = render(<LeadInboxEmpty metaReady offerAlerts={false} addEnquiryFor={null} words={words} />);
    const section = within(container as HTMLElement);
    expect(section.getByRole("heading", { name: m.enquiries.arrival.title })).toBeTruthy();
    expect(section.getByText(m.enquiries.arrival.ready)).toBeTruthy();
    expect(section.getAllByRole("link")).toHaveLength(1);
    expect(section.getByRole("link", { name: m.enquiries.arrival.campaigns })).toHaveAttribute("href", "/campaigns");
  });
});
