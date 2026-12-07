// @vitest-environment jsdom
import { cleanup, render } from "@testing-library/react";
import axe from "axe-core";
import { afterEach, beforeEach, describe, it, vi, expect } from "vitest";
import en from "../messages/en.json";
import hi from "../messages/hi.json";
import { Campaigns } from "@/components/campaigns";
import { LeadInbox } from "@/components/lead-inbox";
import { MetaConnectionPanel } from "@/components/meta-connection";
import { PreferenceSettings } from "@/components/preference-settings";
import { PrivacyRequests } from "@/components/privacy-requests";
import { SpendGuardrails } from "@/components/spend-guardrails";
import { WhatsAppStatusPanel } from "@/components/whatsapp-status";
import { WorkspaceHome } from "@/components/workspace-home";
import { evaluateSpend } from "@/lib/campaign/spend";
import type { Business, Campaign, Lead } from "@/lib/types";

// #3183: Campaigns, Enquiries, Home and Settings have no serious or critical accessibility violation, in English and Hindi.
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn() }) }));
vi.mock("@/components/campaign-chat", () => ({ CampaignChat: () => null }));
vi.mock("@/lib/meta-connect-ui/client", () => ({
  createMetaConnectClient: () => ({ drafts: vi.fn().mockResolvedValue([]), status: vi.fn().mockResolvedValue({ authorization: "none" }) }),
  MetaConnectClientError: class extends Error {},
}));

const business = { id: "11111111-1111-4111-8111-111111111111", owner_id: "owner-1", name: "Solar installer", vertical: "solar energy", description: "Rooftop solar", locations: ["Jaipur"] } as unknown as Business;
const campaign = { id: "c-1", business_id: business.id, name: "Diwali offer", status: "paused", daily_budget: 300, created_at: "2026-10-01T00:00:00.000Z", launched_at: "2026-10-01T00:00:00.000Z", raw: {} } as unknown as Campaign;
const lead = {
  id: "l1", business_id: business.id, campaign_id: null, meta_lead_id: "m1", form_id: "f1", form_name: "Rooftop solar enquiry",
  full_name: "Asha Verma", phone: "+919876543210", email: null, city: "Jaipur", field_data: {},
  created_time: "2026-08-20T10:00:00.000Z", created_at: "2026-08-20T10:00:00.000Z", workflow_status: "qualified",
} as unknown as Lead;

// Colour contrast needs real layout; jsdom has none.
async function seriousViolations(container: HTMLElement) {
  const result = await axe.run(container, { rules: { "color-contrast": { enabled: false } } });
  return result.violations
    .filter((v) => v.impact === "serious" || v.impact === "critical")
    .map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(" | ")}`);
}

beforeEach(() => {
  localStorage.clear();
  global.fetch = vi.fn(async () => ({ ok: true, json: async () => ({ leads: [lead], total: 1, nextCursor: null }) })) as unknown as typeof fetch;
});
afterEach(cleanup);

describe.each([["en", en], ["hi", hi]] as const)("phone screens are accessible in %s (#3183)", (locale, messages) => {
  it("Campaigns list", async () => {
    const { container } = render(
      <Campaigns business={business} approved={[]} initialCampaigns={[campaign]} initialResults={{}} leadForms={[]} leadFormError={null} metaReady adAccountId="act_1"
        campaignWords={{ locale, messages: messages.campaigns }} verdictWords={{ locale, messages: messages.verdict }} />,
    );
    expect(await seriousViolations(container)).toEqual([]);
  });

  it("Enquiries inbox", async () => {
    const { container } = render(
      <LeadInbox businessName="Solaride" initialLeads={[lead]} metaReady syncScope="o:b" allTotal={1} summary={{ waiting: 2, replyMinutes: 12.4 }} words={{ locale, messages: messages.enquiries }} />,
    );
    expect(await seriousViolations(container)).toEqual([]);
  });

  it("Home", async () => {
    const { container } = render(
      <WorkspaceHome business={business} creatives={[]} campaigns={[campaign]} audit={[]} metaReady={false} spend={null} locale={locale} />,
    );
    expect(await seriousViolations(container)).toEqual([]);
  });

  it("Settings", async () => {
    const words = { locale, messages: messages.settings };
    const limits = { weeklyCapRupees: 7000, weeklyCapCurrency: "INR", alertPct: 80, autoPause: false };
    const connection = { source: "oauth" as const, pending: false, ready: false, adAccountId: null, pageId: null, tokenExpiresAt: null, expired: true, scopes: [] };
    const { container } = render(
      <div>
        <PreferenceSettings businessId="b1" initialState={{ enabled: true, epoch: 1, notes: [] }} words={words} />
        <PrivacyRequests words={words} initialRequests={[]} />
        <WhatsAppStatusPanel businessId="b1" initialStatus={{ state: "not_linked" }} words={words} />
        <MetaConnectionPanel businessId="b1" connection={connection} oauthConfigured locale={locale} />
        <SpendGuardrails limits={limits} evaluation={evaluateSpend([{ id: "c1", status: "active", dailyBudget: 500, spend: 0 }], limits)} words={words} />
      </div>,
    );
    expect(await seriousViolations(container)).toEqual([]);
  });
});

describe("the check catches what it should", () => {
  it("flags an unlabelled form field", async () => {
    const { container } = render(<input type="text" />);
    expect((await seriousViolations(container)).length).toBeGreaterThan(0);
  });
});
