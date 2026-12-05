// @vitest-environment jsdom
// #3236 (#1226): Enquiries by keyboard only, in English and Hindi.
import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import en from "../messages/en.json";
import hi from "../messages/hi.json";
import { LeadInbox } from "@/components/lead-inbox";
import type { Lead } from "@/lib/types";

const row = (over: Partial<Lead>): Lead =>
  ({
    id: "l1", business_id: "b1", campaign_id: null, meta_lead_id: "m1", form_id: "f1", form_name: "Rooftop solar enquiry",
    full_name: "Asha Verma", phone: "+919876543210", email: null, city: "Jaipur", field_data: {},
    created_time: "2026-08-20T10:00:00.000Z", created_at: "2026-08-20T10:00:00.000Z", workflow_status: "new", ...over,
  }) as unknown as Lead;

const asha = row({});
const ravi = row({ id: "l2", meta_lead_id: "m2", full_name: "Ravi Shah", phone: "+919811112222" });

beforeEach(() => {
  localStorage.clear();
  vi.stubGlobal("fetch", vi.fn(async (_url: string, options?: RequestInit) => {
    if (options?.method === "PATCH") {
      const body = JSON.parse(String(options.body));
      return { ok: true, json: async () => ({ lead: { ...asha, workflow_status: body.workflowStatus ?? body.workflow_status ?? "qualified" } }) };
    }
    return { ok: true, json: async () => ({ leads: [asha, ravi], total: 2, nextCursor: null }) };
  }));
});
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

describe.each([["en", en], ["hi", hi]] as const)("Enquiries by keyboard (%s, #3236)", (locale, messages) => {
  const words = { locale, messages: messages.enquiries } as never;
  const t = messages.enquiries as unknown as { lead: Record<string, string>; editor: Record<string, string> };
  const render2 = () => render(<LeadInbox businessName="Fixture" initialLeads={[asha, ravi]} metaReady={false} words={words} />);

  it("rows are reachable by Tab and announce name and status", async () => {
    const user = userEvent.setup();
    render2();
    const opener = screen.getAllByRole("button").find((b) => b.getAttribute("aria-label")?.includes("Asha Verma"))!;
    expect(opener.getAttribute("aria-label")).toMatch(/Asha Verma/);
    for (let i = 0; i < 40 && document.activeElement !== opener; i += 1) await user.tab();
    expect(document.activeElement).toBe(opener);
    expect(opener.getAttribute("aria-label")!.length).toBeGreaterThan("Asha Verma".length);
  });

  it("Enter opens the editor on its first field, a status change saves by keyboard, closing returns focus to the row", async () => {
    const user = userEvent.setup();
    render2();
    const opener = screen.getAllByRole("button").find((b) => b.getAttribute("aria-label")?.includes("Asha Verma"))!;
    opener.focus();
    await user.keyboard("{Enter}");
    const status = within(screen.getByRole("form", { name: t.editor.label })).getByRole("combobox");
    expect(status).toHaveFocus();
    await user.selectOptions(status, "qualified");
    const order: HTMLElement[] = [];
    const save = screen.getByRole("button", { name: t.editor.save });
    for (let i = 0; i < 8 && document.activeElement !== save; i += 1) { await user.tab(); order.push(document.activeElement as HTMLElement); }
    expect(order.map((e) => e.tagName)).toEqual(["TEXTAREA", "BUTTON"]);
    expect(save).toHaveFocus();
    await user.keyboard("{Enter}");
    await waitFor(() => expect(global.fetch).toHaveBeenCalledWith(expect.stringContaining("/api/leads"), expect.objectContaining({ method: "PATCH" })));
    expect(await screen.findByText(t.editor.saved)).toBeInTheDocument();
    expect(screen.getByText(t.editor.saved).closest("[role=status]")).not.toBeNull();
    await user.click(screen.getByRole("button", { name: t.editor.close }));
    expect(opener).toHaveFocus();
  });

  it("the WhatsApp reply is a keyboard-reachable link to wa.me", async () => {
    const user = userEvent.setup();
    render2();
    const links = screen.getAllByRole("link").filter((a) => a.getAttribute("href")?.startsWith("https://wa.me/"));
    expect(links.length).toBeGreaterThan(0);
    const link = links[0];
    for (let i = 0; i < 60 && document.activeElement !== link; i += 1) await user.tab();
    expect(document.activeElement).toBe(link);
    expect(link).toHaveAttribute("target", "_blank");
    expect(link.getAttribute("rel")).toContain("noopener");
  });
});
