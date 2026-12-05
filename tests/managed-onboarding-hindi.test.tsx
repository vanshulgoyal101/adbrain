// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { ManagedOnboardingLive } from "@/components/managed/managed-onboarding-live";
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
});
