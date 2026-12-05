// @vitest-environment jsdom
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { BrandForm } from "@/components/brand-form";
import { NoticesProvider } from "@/i18n/notices";
import en from "../messages/en.json";
import hi from "../messages/hi.json";
import type { Business } from "@/lib/types";

const h = vi.hoisted(() => ({ saveBusiness: vi.fn() }));
const opened = vi.fn();
vi.mock("@/app/(app)/brand/actions", () => ({ saveBusiness: h.saveBusiness }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn() }) }));
vi.mock("@/lib/supabase/client", () => ({ createClient: () => ({}) }));

const business = {
  id: "b1", name: "Solaride", vertical: "solar energy", website: "", description: "Rooftop solar", brand_voice: "warm",
  primary_color: "#2563EB", secondary_color: null, font: null, target_audience: "homeowners", languages: ["English"],
  locations: ["Jaipur"], usps: ["25-year warranty"], offers: ["Free survey"], logo_url: null,
} as unknown as Business;

describe.each([["en", en], ["hi", hi]] as const)("Brand by keyboard only (#3241, %s)", (locale, words) => {
  const m = words.notices.brandTexts;
  beforeEach(() => { h.saveBusiness.mockReset(); opened.mockReset(); h.saveBusiness.mockResolvedValue({ ok: true }); });
  const view = () => render(
    <NoticesProvider words={{ locale, messages: words.notices } as never}>
      <BrandForm business={business} />
      <a href="/create" onClick={event => { if (!event.defaultPrevented) { opened(); event.preventDefault(); } }}>Create</a>
    </NoticesProvider>,
  );

  it("edits a fact, jumps to the save bar and saves once with Enter", async () => {
    const user = userEvent.setup();
    view();
    const name = screen.getByDisplayValue("Solaride");
    await user.click(name);
    await user.type(name, " Energy");
    expect(name).toHaveFocus();
    const jump = screen.getByRole("link", { name: m.jumpToSave });
    expect(jump).toHaveAttribute("href", "#brand-save");
    const save = screen.getByRole("button", { name: "Save your business" });
    save.focus();
    await user.keyboard("{Enter}");
    await waitFor(() => expect(h.saveBusiness).toHaveBeenCalledOnce());
    expect((h.saveBusiness.mock.calls[0][1] as FormData).get("name")).toBe("Solaride Energy");
    expect(await screen.findByText(m.saved)).toBeTruthy();
  });

  it("asks before leaving with unsaved edits; Escape stays, Leave goes", async () => {
    const user = userEvent.setup();
    view();
    const link = screen.getByRole("link", { name: "Create" });
    await user.click(link);
    expect(screen.queryByText(m.leaveTitle)).toBeNull();
    expect(opened).toHaveBeenCalledOnce();
    opened.mockClear();

    const name = screen.getByDisplayValue("Solaride");
    await user.type(name, "x");
    link.focus();
    await user.keyboard("{Enter}");
    const dialog = await screen.findByRole("alertdialog").catch(() => screen.findByRole("dialog"));
    expect(dialog).toHaveTextContent(m.leaveTitle);
    expect(opened).not.toHaveBeenCalled();
    await user.keyboard("{Escape}");
    await waitFor(() => expect(screen.queryByText(m.leaveTitle)).toBeNull());
    expect(opened).not.toHaveBeenCalled();

    link.focus();
    await user.keyboard("{Enter}");
    await screen.findByText(m.leaveTitle);
    await user.click(screen.getByRole("button", { name: m.leaveConfirm }));
    await waitFor(() => expect(opened).toHaveBeenCalledOnce());
  });

  it("does not ask once the edits are saved", async () => {
    const user = userEvent.setup();
    view();
    await user.type(screen.getByDisplayValue("Solaride"), "x");
    await user.click(screen.getByRole("button", { name: "Save your business" }));
    await screen.findByText(m.saved);
    await user.click(screen.getByRole("link", { name: "Create" }));
    expect(screen.queryByText(m.leaveTitle)).toBeNull();
  });
});
