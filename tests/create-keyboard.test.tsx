// @vitest-environment jsdom
// #3235 (#1226): Create by keyboard only, in English and Hindi.
import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import en from "../messages/en.json";
import hi from "../messages/hi.json";
import { Studio } from "@/components/studio";
import { NoticesProvider } from "@/i18n/notices";
import type { Business, Creative } from "@/lib/types";

const h = vi.hoisted(() => ({ updateCreativeCopy: vi.fn() }));
vi.mock("@/app/(app)/studio/actions", () => ({ setCreativeStatus: vi.fn(), deleteCreative: vi.fn(), updateCreativeCopy: h.updateCreativeCopy }));
vi.mock("@/lib/download", () => ({ downloadBlob: vi.fn() }));
vi.mock("@/lib/supabase/client", () => ({
  createClient: () => {
    const query = { select: () => query, eq: () => query, order: () => query, limit: async () => ({ data: [], error: null }) };
    return { from: () => query };
  },
}));

const business = { id: "b1", name: "Solaride" } as unknown as Business;
const creative = (id: string, headline: string): Creative =>
  ({ id, business_id: "b1", brief: "monsoon offer", angle: "savings", image_url: "https://img.example/a.jpg", headline, primary_text: "Two short lines.", cta: "Get Quote", status: "draft" }) as unknown as Creative;

beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
  h.updateCreativeCopy.mockReset();
  vi.stubGlobal("fetch", vi.fn(async () => ({
    ok: true,
    json: async () => ({ creatives: [creative("c1", "Cut your power bill"), creative("c2", "Solar for your roof")] }),
  })));
});
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

describe.each([["en", en], ["hi", hi]] as const)("Create by keyboard (%s, #3235)", (locale, messages) => {
  const x = messages.notices.studioTexts;
  const words = { locale, messages: messages.notices } as never;
  const view = () => render(<NoticesProvider words={words}><Studio business={business} initialCreatives={[]} /></NoticesProvider>);

  async function generate(user: ReturnType<typeof userEvent.setup>) {
    const brief = screen.getByLabelText(x.whatAdvertising);
    await user.click(brief);
    await user.keyboard("Monsoon offer");
    expect(brief).toHaveFocus();
    const send = screen.getByRole("button", { name: x.generateAds });
    for (let i = 0; i < 8 && document.activeElement !== send; i += 1) await user.tab();
    expect(send).toHaveFocus();
    await user.keyboard("{Enter}");
    await screen.findByRole("heading", { name: "Cut your power bill" });
  }

  it("types a brief and Enter on Generate fires once; the drafts appear", async () => {
    const user = userEvent.setup();
    view();
    await generate(user);
    expect(global.fetch).toHaveBeenCalledTimes(1);
  });

  it("Tab and Enter move between the drafts, the pressed one drives the detail", async () => {
    const user = userEvent.setup();
    view();
    await generate(user);
    const tiles = screen.getAllByRole("button", { pressed: true }).concat(screen.getAllByRole("button", { pressed: false })).filter((b) => /Cut your power bill|Solar for your roof/.test(b.textContent ?? ""));
    expect(tiles).toHaveLength(2);
    const second = tiles.find((b) => b.textContent?.includes("Solar for your roof"))!;
    for (let i = 0; i < 40 && document.activeElement !== second; i += 1) await user.tab();
    expect(second).toHaveFocus();
    await user.keyboard("{Enter}");
    expect(second).toHaveAttribute("aria-pressed", "true");
    expect(await screen.findByRole("heading", { name: "Solar for your roof" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: x.edit })).toBeInTheDocument();
  });

  it("Enter opens the editor, a keyboard save works, and Escape closes it back onto its Edit button", async () => {
    const user = userEvent.setup();
    h.updateCreativeCopy.mockResolvedValue({ ok: true, warnings: [], creative: { headline: "Solar that pays", primary_text: "Two short lines.", cta: "Get Quote" } });
    view();
    await generate(user);
    const edit = screen.getAllByRole("button", { name: x.edit })[0];
    edit.focus();
    await user.keyboard("{Enter}");
    const form = screen.getByRole("form", { name: messages.notices.labels.editAdText });
    const headline = within(form).getByLabelText(x.headline);
    await user.click(headline);
    await user.clear(headline);
    await user.keyboard("Solar that pays");
    await user.keyboard("{Escape}");
    expect(screen.queryByRole("form", { name: messages.notices.labels.editAdText })).not.toBeInTheDocument();
    expect(screen.getAllByRole("button", { name: x.edit })[0]).toHaveFocus();

    await user.keyboard("{Enter}");
    const again = screen.getByRole("form", { name: messages.notices.labels.editAdText });
    const field = within(again).getByLabelText(x.headline);
    await user.click(field);
    await user.clear(field);
    await user.keyboard("Solar that pays");
    const save = within(again).getByRole("button", { name: x.save });
    for (let i = 0; i < 10 && document.activeElement !== save; i += 1) await user.tab();
    expect(save).toHaveFocus();
    await user.keyboard("{Enter}");
    await waitFor(() => expect(h.updateCreativeCopy).toHaveBeenCalledTimes(1));
    expect(h.updateCreativeCopy.mock.calls[0][1]).toMatchObject({ headline: "Solar that pays" });
  });
});
