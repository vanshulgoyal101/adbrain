// @vitest-environment jsdom
import { act, fireEvent, render, screen } from "@testing-library/react";
import axe from "axe-core";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AdAssistant } from "@/components/ad-assistant";
import { BrandForm } from "@/components/brand-form";
import { CampaignLaunchReview } from "@/components/campaign-launch-review";
import hi from "../messages/hi.json";
import type { Business, Creative } from "@/lib/types";

// #3133: the core screens have no serious or critical accessibility violation, in English and Hindi.
vi.mock("@/app/(app)/brand/actions", () => ({ saveBusiness: vi.fn() }));
vi.mock("@/app/(app)/studio/actions", () => ({ setCreativeStatus: vi.fn(async () => ({ ok: true })), updateCreativeCopy: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn() }) }));
vi.mock("@/lib/supabase/client", () => ({ createClient: () => ({ storage: { from: vi.fn() }, from: vi.fn() }) }));

const business = {
  id: "b1", name: "Solaride", vertical: "solar energy", website: "https://solaride.in", description: "Rooftop solar",
  brand_voice: "warm", primary_color: "#2563EB", secondary_color: null, font: null, target_audience: "homeowners",
  languages: ["English", "Hindi"], locations: ["Jaipur"], usps: ["25-year warranty"], offers: ["Free survey"], logo_url: null,
} as unknown as Business;

const ad = (id: string, headline: string) => ({ id, headline, primary_text: "Book a visit.", status: "draft", angle: "Offer", image_url: "https://example.com/a.png" }) as unknown as Creative;

// Colour contrast needs real layout; jsdom has none.
async function seriousViolations(container: HTMLElement) {
  const result = await axe.run(container, { rules: { "color-contrast": { enabled: false } } });
  return result.violations
    .filter((v) => v.impact === "serious" || v.impact === "critical")
    .map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(" | ")}`);
}

beforeEach(() => { Object.defineProperty(HTMLElement.prototype, "scrollTo", { configurable: true, value: vi.fn() }); });
afterEach(() => { vi.unstubAllGlobals(); sessionStorage.clear(); });

describe("core screens are accessible (#3133)", () => {
  it("Brand form", async () => {
    const { container } = render(<BrandForm business={business} />);
    expect(await seriousViolations(container)).toEqual([]);
  });

  it("Create: choose ads", async () => {
    sessionStorage.setItem(`adbrain:assistant:${business.id}`, JSON.stringify({ goal: "Invite enquiries", started: true, turns: [], answers: [], phase: "review", prepared: { brief: "Use saved brand facts." } }));
    let controller!: ReadableStreamDefaultController<Uint8Array>;
    const stream = new ReadableStream<Uint8Array>({ start(c) { controller = c; } });
    vi.stubGlobal("fetch", vi.fn(async () => new Response(stream, { headers: { "Content-Type": "application/x-ndjson" } })));
    const { container } = render(<AdAssistant business={business} />);
    await act(async () => { fireEvent.click(await screen.findByRole("button", { name: "Generate 3 ads" })); });
    const creatives = [ad("c1", "Solar survey, free"), ad("c2", "Cut your bill"), ad("c3", "25-year warranty")];
    await act(async () => {
      controller.enqueue(new TextEncoder().encode(`${JSON.stringify({ type: "result", status: 200, body: { creatives } })}\n`));
    });
    await screen.findByText("Cut your bill");
    expect(await seriousViolations(container)).toEqual([]);
  });

  it("Review: launch summary, English and Hindi", async () => {
    const english = render(<CampaignLaunchReview selectedCount={2} budget={500} destination="whatsapp" whatsappNumber="98•••••210" audience="Jaipur" />);
    expect(await seriousViolations(english.container)).toEqual([]);
    english.unmount();
    const hindi = render(<CampaignLaunchReview selectedCount={2} budget={500} destination="whatsapp" whatsappNumber="98•••••210" audience="Jaipur" words={{ locale: "hi", messages: hi.campaigns }} />);
    expect(await seriousViolations(hindi.container)).toEqual([]);
  });

  it("the check itself catches a nameless button", async () => {
    const { container } = render(<button type="button" />);
    expect(await seriousViolations(container)).toEqual([expect.stringContaining("button-name")]);
  });
});
