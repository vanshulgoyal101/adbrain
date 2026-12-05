// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { AssetsLibrary } from "@/components/assets-library";
import { Instructions } from "@/components/instructions";
import { PrivacyOperatorQueue } from "@/components/privacy-requests";
import { NoticesProvider } from "@/i18n/notices";
import hi from "../messages/hi.json";

vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn() }) }));
vi.mock("@/lib/supabase/client", () => ({ createClient: () => ({ storage: { from: vi.fn() }, from: vi.fn() }) }));

const words = { locale: "hi", messages: hi.notices } as never;
afterEach(() => vi.unstubAllGlobals());

describe("Assets, instructions and privacy queue in Hindi (#3208)", () => {
  it("assets library, empty", () => {
    render(<NoticesProvider words={words}><AssetsLibrary creatives={[]} brandAssets={[]} /></NoticesProvider>);
    expect(screen.getByText(hi.notices.assets.noAds)).toBeTruthy();
    expect(screen.getByText(hi.notices.assets.noUploads)).toBeTruthy();
  });

  it("instructions, empty", () => {
    render(<NoticesProvider words={words}><Instructions businessId="b1" instructions={[]} /></NoticesProvider>);
    expect(screen.getByText(hi.notices.instructions.heading)).toBeTruthy();
    expect(screen.getByText(hi.notices.instructions.none)).toBeTruthy();
  });

  it("privacy queue, empty", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify({ requests: [] }), { status: 200 })));
    render(<NoticesProvider words={words}><PrivacyOperatorQueue /></NoticesProvider>);
    expect(await screen.findByText(hi.notices.privacyQueue.none)).toBeTruthy();
  });
});
