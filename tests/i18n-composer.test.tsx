// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import en from "../messages/en.json";
import hi from "../messages/hi.json";
import { Campaigns } from "@/components/campaigns";
import type { Business, Campaign } from "@/lib/types";

vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn() }) }));
vi.mock("@/components/campaign-chat", () => ({ CampaignChat: () => null }));
vi.mock("@/lib/meta-connect-ui/client", () => ({
  createMetaConnectClient: () => ({ drafts: vi.fn().mockResolvedValue([]), status: vi.fn().mockResolvedValue({ authorization: "none" }) }),
  MetaConnectClientError: class extends Error {},
}));

const business = { id: "11111111-1111-4111-8111-111111111111", owner_id: "owner-1", name: "Solar installer", locations: ["Jaipur"] } as Business;
const campaign = { id: "c-1", business_id: business.id, name: "Diwali offer", status: "paused", daily_budget: 300, created_at: "2026-10-01T00:00:00.000Z", raw: {} } as unknown as Campaign;

describe("#1438 New-campaign composer and card words", () => {
  it.each([["en", en.campaigns], ["hi", hi.campaigns]] as const)("renders the composer and card in %s", (locale, messages) => {
    render(<Campaigns business={business} approved={[]} initialCampaigns={[campaign]} initialResults={{}} leadForms={[]} leadFormError={null} metaReady adAccountId="act_1" campaignWords={{ locale, messages }} />);
    expect(screen.getAllByText(messages.composer.title).length).toBeGreaterThan(0);
    expect(screen.getByText(messages.composer.needApproved)).toBeInTheDocument();
    expect(screen.getByText(messages.composer.setup)).toBeInTheDocument();
  });

  it("keeps the same keys in both languages", () => {
    expect(Object.keys(hi.campaigns.composer).sort()).toEqual(Object.keys(en.campaigns.composer).sort());
  });
});
