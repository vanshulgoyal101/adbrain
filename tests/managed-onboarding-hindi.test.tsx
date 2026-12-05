// @vitest-environment jsdom
import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { ManagedOnboardingLive } from "@/components/managed/managed-onboarding-live";
import { ManagedOnboarding } from "@/components/managed/managed-onboarding";
import { NoticesProvider } from "@/i18n/notices";
import hi from "../messages/hi.json";

vi.mock("@/lib/meta-connect-ui/client", () => ({ createMetaConnectClient: () => ({ start: vi.fn() }) }));
vi.mock("@/lib/meta-connect-ui/navigate", () => ({ continueInTab: vi.fn() }));
vi.mock("@/components/managed-page-step", () => ({ ManagedPageStep: () => null }));

const words = { locale: "hi", messages: hi.notices } as never;

describe("<ManagedOnboardingLive> in Hindi (#3151)", () => {
  it("says the loading and failed-load words in Hindi", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => Response.json({ ok: false })));
    render(<NoticesProvider words={words}><ManagedOnboardingLive businessId="11111111-1111-4111-8111-111111111111" initialAttemptId={null} /></NoticesProvider>);
    expect(screen.getByText(hi.notices.managedOnboarding.loading)).toBeTruthy();
    expect(await screen.findByText(hi.notices.managedOnboarding.progressLoadFailed)).toBeTruthy();
  });

  const mo = hi.notices.managedOnboarding;
  const row = (state: string, extra: object = {}) => ({ state, funding_state: "none", page_id: "p1", child_business_id: null, ad_account_id: null, waba_id: null, phone_number_id: null, last_error: null, ...extra });
  const live = (data: object) => {
    vi.stubGlobal("fetch", vi.fn(async (url: string, init?: RequestInit) => init?.method === "POST"
      ? Response.json({ ok: true, data: { status: "not_linked" } })
      : Response.json({ ok: true, data })));
    return render(<NoticesProvider words={words}><ManagedOnboardingLive businessId="11111111-1111-4111-8111-111111111111" initialAttemptId={null} /></NoticesProvider>);
  };

  it("shows the four steps, the background work and the statuses in Hindi", async () => {
    live({ row: row("page_linked"), paid: true });
    expect(await screen.findByRole("heading", { name: mo.getReadyTitle })).toBeTruthy();
    expect(screen.getByText(mo.getReadyBody)).toBeTruthy();
    expect(screen.getByRole("heading", { name: mo.customer.whatsapp.title })).toBeTruthy();
    expect(screen.getByText(mo.customer.whatsapp.detail)).toBeTruthy();
    expect(screen.getByText(mo.background.adAccount.waiting)).toBeTruthy();
    expect(screen.getByText(mo.status.current)).toBeTruthy();
  });

  it("says the WhatsApp step and its check result in Hindi", async () => {
    live({ row: row("page_linked"), paid: true });
    expect(await screen.findByText(mo.whatsappEnterNumber)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: mo.checkAgain }));
    expect(await screen.findByText(mo.whatsapp.not_linked)).toBeTruthy();
  });

  it("says the card step, its invite guide and a failed card in Hindi", async () => {
    live({ row: row("ad_account_created", { child_business_id: "c1", ad_account_id: "a1", waba_id: "w", phone_number_id: "n", funding_state: "failed", last_error: "E1" }), paid: true });
    expect(await screen.findByText(mo.failed.card)).toBeTruthy();
    expect(screen.getByText(mo.supportRef, { exact: false })).toBeTruthy();
    expect(screen.getByLabelText(mo.cardEmailLabel)).toBeTruthy();
    expect(screen.getByText(mo.cardStep3)).toBeTruthy();
    expect(screen.getByRole("button", { name: mo.sendInvite })).toBeTruthy();
  });

  it("says Ready to advertise in Hindi", () => {
    const progress = { customer: { pay: "done", page: "done", whatsapp: "done", card: "done" }, background: { childBusiness: "done", adAccount: "done" }, ready: true, failed: null } as never;
    render(<NoticesProvider words={words}><ManagedOnboarding progress={progress} steps={{} as never} /></NoticesProvider>);
    expect(screen.getByRole("heading", { name: mo.readyTitle })).toBeTruthy();
    expect(screen.getByRole("link", { name: mo.createAds })).toBeTruthy();
  });
});
