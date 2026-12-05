// @vitest-environment jsdom
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { CreativeCard } from "@/components/studio-creative-card";
import { NoticesProvider } from "@/i18n/notices";
import type { Business, Creative } from "@/lib/types";
import en from "../messages/en.json";
import hi from "../messages/hi.json";

const h = vi.hoisted(() => ({ setCreativeStatus: vi.fn(), updateCreativeCopy: vi.fn() }));
vi.mock("@/app/(app)/studio/actions", () => ({ setCreativeStatus: h.setCreativeStatus, updateCreativeCopy: h.updateCreativeCopy, regenerateCreative: vi.fn(), deleteCreative: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn() }) }));
const photos = ["https://example.com/p1.png", "https://example.com/p2.png"];
vi.mock("@/lib/supabase/client", () => ({
  createClient: () => ({ from: () => ({ select: () => ({ eq: () => ({ eq: () => ({ order: () => ({ limit: async () => ({ data: photos.map(url => ({ url })) }) }) }) }) }) }) }),
}));

const business = { id: "b1", name: "Solaride", vertical: "solar", languages: ["English"], locations: ["Jaipur"] } as unknown as Business;
const creative = { id: "c1", headline: "Solar survey, free", primary_text: "Book a visit.", description: "Free survey", status: "draft", angle: "Offer", image_url: "https://example.com/a.png", cta: "LEARN_MORE" } as unknown as Creative;

beforeEach(() => {
  h.setCreativeStatus.mockReset().mockResolvedValue({ ok: true });
  h.updateCreativeCopy.mockReset().mockImplementation(async (_id: string, copy: { headline: string; primary_text: string }) => ({ ok: true, creative: { headline: copy.headline, primary_text: copy.primary_text } }));
});
afterEach(cleanup);

describe.each([["en", en], ["hi", hi]] as const)("Review by keyboard only (#3249, %s)", (locale, messages) => {
  const m = messages.notices.studioTexts;
  function view() {
    const onChange = vi.fn();
    render(
      <NoticesProvider words={{ locale, messages: messages.notices } as never}>
        <CreativeCard business={business} locale={locale} creative={creative} onChange={onChange} onDelete={vi.fn()} onPreview={vi.fn()} />
      </NoticesProvider>,
    );
    return onChange;
  }

  it("edit tabs move with arrow keys and the photo options are reachable and announced", async () => {
    const user = userEvent.setup();
    view();
    screen.getByRole("button", { name: m.edit }).focus();
    await user.keyboard("{Enter}");
    const tabs = await screen.findAllByRole("tab");
    expect(tabs).toHaveLength(3);
    expect(tabs.filter(t => t.getAttribute("aria-selected") === "true")).toHaveLength(1);
    // Only the selected tab is in the Tab order, like any tablist.
    expect(tabs.map(t => t.tabIndex)).toEqual([0, -1, -1]);
    tabs[0].focus();
    await user.keyboard("{ArrowRight}{ArrowRight}");
    expect(screen.getAllByRole("tab")[2]).toHaveFocus();
    // Arrows only move focus; Enter chooses, so the editor underneath isn't swapped on every key.
    expect(screen.getAllByRole("tab")[2]).toHaveAttribute("aria-selected", "false");
    await user.keyboard("{Home}");
    expect(screen.getAllByRole("tab")[0]).toHaveFocus();
    await user.keyboard("{End}{Enter}");
    expect(screen.getAllByRole("tab")[2]).toHaveAttribute("aria-selected", "true");

    const first = await screen.findByRole("button", { name: "Your photo 1" });
    const second = screen.getByRole("button", { name: "Your photo 2" });
    expect(screen.getByText(m.useAnother)).toBeTruthy();
    first.focus();
    await user.tab();
    expect(second).toHaveFocus();
    await user.keyboard(" ");
    // Choosing a photo opens its fit sheet, with the way back one Tab away.
    expect(await screen.findByRole("button", { name: m.pickAnother })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Use this photo" })).toBeTruthy();
  });

  it("edit headline and text, save, approve: Enter fires each once; errors are announced", async () => {
    const user = userEvent.setup();
    const onChange = view();
    screen.getByRole("button", { name: m.edit }).focus();
    await user.keyboard("{Enter}");
    const headline = await screen.findByLabelText(m.headline);
    expect(headline).toHaveFocus();
    await user.clear(headline);
    await user.keyboard("Free solar visit");
    await user.tab();
    expect(screen.getByLabelText(m.mainText)).toHaveFocus();
    await user.clear(screen.getByLabelText(m.mainText));
    await user.keyboard("We come to you.");

    h.updateCreativeCopy.mockResolvedValueOnce({ ok: false, error: "Too long for Meta" });
    screen.getByRole("button", { name: m.save }).focus();
    await user.keyboard("{Enter}");
    expect((await screen.findByRole("alert")).textContent).toBe("Too long for Meta");

    expect(screen.getByRole("alert")).toHaveFocus();
    await user.tab();
    await user.tab();
    expect(screen.getByRole("button", { name: m.save })).toHaveFocus();
    await user.keyboard("{Enter}");
    await waitFor(() => expect(h.updateCreativeCopy).toHaveBeenCalledTimes(2));
    expect(h.updateCreativeCopy.mock.calls[1][1]).toMatchObject({ headline: "Free solar visit", primary_text: "We come to you." });
    await waitFor(() => expect(onChange).toHaveBeenCalledOnce());
    onChange.mockClear();

    const approve = await screen.findByRole("button", { name: m.approve });
    approve.focus();
    await user.keyboard("{Enter}");
    await waitFor(() => expect(h.setCreativeStatus).toHaveBeenCalledOnce());
    expect(h.setCreativeStatus).toHaveBeenCalledWith("c1", "approved");
  });
});
