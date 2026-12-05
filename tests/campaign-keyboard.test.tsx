// @vitest-environment jsdom
// #3237 (#1226): pause and resume a campaign from the keyboard alone, in English and Hindi.
import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import en from "../messages/en.json";
import hi from "../messages/hi.json";
import { Campaigns } from "@/components/campaigns";
import type { ConnectionDTO } from "@/lib/meta/connect-contracts";
import type { Business, Campaign } from "@/lib/types";

const mocks = vi.hoisted(() => ({
  drafts: vi.fn(), status: vi.fn(),
  dialog: { current: null as null | { onConnected: (connection: ConnectionDTO) => void } },
}));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn() }) }));
vi.mock("@/components/meta-connect/meta-connect-dialog", () => ({ MetaConnectDialog: (props: { onConnected: (connection: ConnectionDTO) => void }) => { mocks.dialog.current = props; return null; } }));
vi.mock("@/components/campaign-chat", () => ({ CampaignChat: () => null }));
vi.mock("@/lib/meta-connect-ui/client", () => ({ createMetaConnectClient: () => mocks, MetaConnectClientError: class extends Error {} }));

const business = { id: "11111111-1111-4111-8111-111111111111", owner_id: "owner-1", name: "Solar installer", locations: ["Jaipur"] } as Business;
const selected = { adAccountId: "act_1", accountName: "Solar account", pageId: "page_1", pageName: "Solar Page", currency: "INR", timezoneName: "Asia/Kolkata", metaBusinessId: null };
const running = {
  id: "campaign-1", business_id: business.id, name: "Saved campaign", status: "active", meta_campaign_id: "100", daily_budget: 500,
  meta_adset_id: "200", meta_ad_ids: ["301"], meta_ad_account_id: "act_1", meta_page_id: "page_1", meta_connection_generation: 1,
  raw: { source: "campaign_operation", metaResult: { campaignId: "100", adSetIds: ["200"], adIds: ["301"] } },
} as unknown as Campaign;

const words = {
  en: { campaignWords: { locale: "en", messages: en.campaigns }, pause: en.campaigns.card.pause, resume: en.campaigns.card.resume, request: en.campaigns.activation.requestActivation, paused: en.campaigns.notices.paused },
  hi: { campaignWords: { locale: "hi", messages: hi.campaigns }, pause: hi.campaigns.card.pause, resume: hi.campaigns.card.resume, request: hi.campaigns.activation.requestActivation, paused: hi.campaigns.notices.paused },
} as const;

const delivery = {
  campaign: { id: "100", status: "PAUSED", effectiveStatus: "PAUSED" },
  adSets: [{ id: "200", status: "ACTIVE", effectiveStatus: "CAMPAIGN_PAUSED", dailyBudgetPaise: 50000, pageId: "page_1", destinationType: "ON_AD", targeting: null }],
  ads: [{ id: "301", status: "ACTIVE", effectiveStatus: "CAMPAIGN_PAUSED", adSetId: "200", creativeId: "401" }],
};

const patches = () => vi.mocked(fetch).mock.calls.filter(([, init]) => init?.method === "PATCH");

beforeEach(() => {
  vi.resetAllMocks();
  localStorage.clear();
  localStorage.setItem(`campaign-sync:${business.owner_id}:${business.id}:act_1`, String(Date.now()));
  mocks.drafts.mockResolvedValue([]);
  mocks.status.mockResolvedValue(null);
  vi.stubGlobal("fetch", vi.fn(async (url: string, init?: RequestInit) => {
    if (init?.method === "PATCH") return Response.json({ ok: true, status: "paused" });
    if (url.startsWith("/api/payments/customer-balance")) return Response.json({});
    if (url === "/api/campaigns/campaign-1") return Response.json({ delivery });
    return Response.json({ campaigns: [], nextCursor: null });
  }));
});

describe.each(["en", "hi"] as const)("a running campaign by keyboard only (%s)", (locale) => {
  const w = words[locale];
  const view = (campaign: Campaign) => render(<Campaigns business={business} approved={[]} initialCampaigns={[campaign]} initialResults={{}} leadForms={[]} leadFormError={null} metaReady={false} adAccountId="act_1" campaignWords={w.campaignWords as never} />);

  it("reaches Pause with Tab, pauses once on Enter, and announces it", async () => {
    const user = userEvent.setup();
    view(running);
    const pause = screen.getByRole("button", { name: w.pause });
    for (let step = 0; step < 40 && document.activeElement !== pause; step += 1) await user.tab();
    expect(pause).toHaveFocus();
    await user.keyboard("{Enter}");
    await waitFor(() => expect(patches()).toHaveLength(1));
    expect(JSON.parse(String(patches()[0][1]!.body))).toEqual({ status: "paused" });
    await waitFor(() => expect(document.querySelector("[aria-live=polite]")).toHaveTextContent(w.paused));
    expect(await screen.findByRole("button", { name: w.resume })).toBeInTheDocument();
  });

  it("opens the activation review from Resume with Space and turns it on with Enter, once", async () => {
    const user = userEvent.setup();
    view({ ...running, status: "paused" } as Campaign);
    const resume = screen.getByRole("button", { name: w.resume });
    resume.focus();
    await user.keyboard(" ");
    await waitFor(() => expect(mocks.dialog.current).not.toBeNull());
    await act(async () => { mocks.dialog.current!.onConnected({ authorization: "connected", selected, generation: 1 } as ConnectionDTO); });
    expect(patches()).toHaveLength(0);
    const request = await screen.findByRole("button", { name: w.request });
    await waitFor(() => expect(request).toBeEnabled());
    request.focus();
    await user.keyboard("{Enter}");
    await waitFor(() => expect(patches()).toHaveLength(1));
    expect(await screen.findByRole("button", { name: w.pause })).toBeInTheDocument();
    expect(patches()).toHaveLength(1);
  });
});
