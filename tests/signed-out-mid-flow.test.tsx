// @vitest-environment jsdom
// #3253: a 401 mid-flow shows one sentence in the owner's language and a Sign in link back to the same page; the draft stays.
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import en from "../messages/en.json";
import hi from "../messages/hi.json";
import { Campaigns } from "@/components/campaigns";
import { Studio } from "@/components/studio";
import { NoticesProvider } from "@/i18n/notices";
import type { Business, Creative } from "@/lib/types";

vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn() }) }));
vi.mock("@/components/meta-connect/meta-connect-dialog", () => ({ MetaConnectDialog: () => null }));
vi.mock("@/components/campaign-chat", () => ({ CampaignChat: () => null }));
vi.mock("@/app/(app)/studio/actions", () => ({ setCreativeStatus: vi.fn(), deleteCreative: vi.fn(), updateCreativeCopy: vi.fn() }));
vi.mock("@/lib/download", () => ({ downloadBlob: vi.fn() }));
vi.mock("@/lib/supabase/client", () => ({
  createClient: () => {
    const query = { select: () => query, eq: () => query, order: () => query, limit: async () => ({ data: [], error: null }) };
    return { from: () => query };
  },
}));

const business = { id: "11111111-1111-4111-8111-111111111111", owner_id: "owner-1", name: "Cedar Ridge", locations: ["Jaipur"] } as Business;
const creative = { id: "22222222-2222-4222-8222-222222222222", headline: "Lower electricity bills", image_url: "/icon.png", status: "approved" } as Creative;
const selected = { adAccountId: "act_1", accountName: "Account", pageId: "page_1", pageName: "Page", currency: "INR", timezoneName: "Asia/Kolkata", metaBusinessId: null };
const available = { state: "available", blockers: [] };
const capabilities = { canReadInsights: available, canReadLeads: available, canCreatePaused: available, canActivate: available };
const RID = "44444444-4444-4444-8444-444444444444";
const ok = (data: unknown) => Response.json({ ok: true, data, requestId: RID });
const unauth = () => Response.json({ ok: false, error: { code: "UNAUTHENTICATED", message: "Sign in required.", retryable: false }, requestId: RID }, { status: 401 });

beforeEach(() => {
  sessionStorage.clear();
  localStorage.clear();
  localStorage.setItem(`campaign-sync:${business.owner_id}:${business.id}:`, String(Date.now()));
  Object.defineProperty(HTMLElement.prototype, "scrollIntoView", { configurable: true, value: vi.fn() });
  window.history.replaceState(null, "", "/campaigns?tab=new");
});
afterEach(() => { cleanup(); Reflect.deleteProperty(HTMLElement.prototype, "scrollIntoView"); vi.unstubAllGlobals(); });

describe.each([["en", en], ["hi", hi]] as const)("signed out mid-flow (%s, #3253)", (locale, messages) => {
  const words = { locale, messages: messages.notices } as never;
  const t = messages.notices.signedOut;

  function expectSignInNotice() {
    const alert = screen.getByText(t.body).closest("[role=alert]") as HTMLElement;
    const link = within(alert).getByRole("link", { name: t.action });
    expect(link).toHaveAttribute("href", `/login?redirect=${encodeURIComponent("/campaigns?tab=new")}`);
    expect(document.body.textContent).not.toMatch(/\b401\b|Sign in required\.|UNAUTHENTICATED/);
  }

  it("Create generate: keeps the brief and offers sign in", async () => {
    window.history.replaceState(null, "", "/campaigns?tab=new");
    vi.stubGlobal("fetch", vi.fn(async () => unauth()));
    render(<NoticesProvider words={words}><Studio business={{ id: "b1", name: "Solaride" } as unknown as Business} initialCreatives={[]} /></NoticesProvider>);
    const brief = screen.getByLabelText(messages.notices.studioTexts.whatAdvertising);
    fireEvent.change(brief, { target: { value: "Monsoon offer" } });
    fireEvent.click(screen.getByRole("button", { name: messages.notices.studioTexts.generateAds }));
    await waitFor(() => expect(screen.getByText(t.body)).toBeInTheDocument());
    expectSignInNotice();
    expect(screen.getByLabelText(messages.notices.studioTexts.whatAdvertising)).toHaveValue("Monsoon offer");
  });

  it.each(["/api/campaign-drafts", "/api/campaigns/create"])("Review and Launch: a 401 from %s shows the same notice", async (failing) => {
    const preflight = {
      draftId: "33333333-3333-4333-8333-333333333333", draftVersion: 1, connectionGeneration: 1,
      canCreatePaused: true, blockers: [], planHash: "a".repeat(64), currency: "INR",
      perAdSetDailyBudgetRupees: 200, totalDailyBudgetRupees: 200, adSetCount: 1,
      resolvedAreaLabel: "Jaipur", selected, audienceInterests: [{ id: "1", name: "Solar energy" }],
    };
    const input = { age: { mode: "manual", min: 30, max: 65 }, location: { mode: "ai", includedNames: ["Jaipur"], excludedNames: [], radiusKm: 20 }, audience: { interestNames: ["Solar energy"], rationale: "Local interest." } };
    vi.stubGlobal("fetch", vi.fn(async (url: string, init?: RequestInit) => {
      if (url === failing) return unauth();
      if (url === "/api/campaign-drafts") return ok({ draftId: preflight.draftId, version: 1, expiresAt: "2099-01-01T00:00:00.000Z", input: JSON.parse(String(init?.body)) });
      if (url.startsWith("/api/campaign-drafts")) return ok([]);
      if (url === "/api/campaigns/preflight") return ok(preflight);
      if (url === "/api/campaigns/plan") return Response.json({ ready: true, targeting: input });
      if (url.includes("connections/status")) return ok({ businessId: business.id, generation: 1, authorization: "connected", selected, capabilities, checkedAt: "2099-01-01T00:00:00.000Z" });
      return Response.json({ forms: [{ id: "form-1", name: "Enquiries", status: "ACTIVE" }] });
    }));
    render(<NoticesProvider words={words}><Campaigns business={business} approved={[creative]} initialCampaigns={[]} initialResults={{}} leadForms={[]} leadFormError={null} metaReady adAccountId="" campaignWords={{ locale, messages: messages.campaigns }} /></NoticesProvider>);
    fireEvent.click(await screen.findByRole("radio", { name: messages.campaigns.destination.instantForm }));
    const leadForm = await screen.findByLabelText(messages.notices.labels.leadForm);
    await within(leadForm).findByRole("option", { name: "Enquiries" });
    fireEvent.change(leadForm, { target: { value: "form-1" } });
    fireEvent.click(screen.getByRole("button", { name: creative.headline! }));
    fireEvent.click(screen.getByRole("button", { name: messages.campaigns.composer.check }));
    if (failing === "/api/campaigns/create") fireEvent.click(await screen.findByRole("button", { name: messages.campaigns.review.sendToMeta }));
    await waitFor(() => expect(screen.getByText(t.body)).toBeInTheDocument());
    expectSignInNotice();
  });
});
