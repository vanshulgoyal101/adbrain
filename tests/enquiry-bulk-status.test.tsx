// @vitest-environment jsdom
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { LeadInbox } from "@/components/lead-inbox";
import en from "../messages/en.json";
import hi from "../messages/hi.json";
import type { Lead } from "@/lib/types";

vi.mock("next/navigation", () => ({ usePathname: () => "/leads", useRouter: () => ({ replace: vi.fn(), push: vi.fn(), refresh: vi.fn() }), useSearchParams: () => new URLSearchParams() }));

const lead = (n: number, over: Partial<Lead> = {}): Lead => ({
  id: `20000000-0000-4000-8000-00000000000${n}`, business_id: "b1", campaign_id: null, meta_lead_id: `m${n}`, full_name: `Person ${n}`, email: null,
  phone: `+91900000000${n}`, city: "Pune", form_name: "Form", created_time: new Date().toISOString(), field_data: [], workflow_status: "new", follow_up_note: null, ...over,
} as unknown as Lead);
const leads = [lead(1), lead(2), lead(3)];

let patches: unknown[];
beforeEach(() => {
  patches = [];
  vi.stubGlobal("fetch", vi.fn(async (url: string, init?: RequestInit) => {
    if (init?.method === "PATCH") { patches.push(JSON.parse(init.body as string)); return Response.json({ updated: [{ id: leads[0].id }], failed: [{ id: leads[1].id }] }); }
    return Response.json({ leads, total: 3, nextCursor: null });
  }));
});
afterEach(() => vi.unstubAllGlobals());

const renderInbox = (locale: "en" | "hi" = "en") => render(<LeadInbox businessName="Fixture" initialLeads={leads} initialTotal={3} metaReady={false}
  words={{ locale, messages: locale === "hi" ? hi.enquiries : en.enquiries } as never} />);

describe("select several enquiries and mark them at once (#3332)", () => {
  it("picks by checkbox, shows the count, and clears", async () => {
    renderInbox();
    expect(screen.queryByRole("checkbox")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Select several" }));
    const boxes = screen.getAllByRole("checkbox");
    expect(boxes).toHaveLength(3);
    expect(screen.getByRole("button", { name: "Apply" })).toBeDisabled();
    fireEvent.click(screen.getByRole("checkbox", { name: "Select Person 1" }));
    fireEvent.click(screen.getByRole("checkbox", { name: "Select Person 2" }));
    expect(screen.getAllByText("2 selected").length).toBeGreaterThan(0);
    fireEvent.click(screen.getByRole("button", { name: "Clear" }));
    expect(screen.getAllByText("0 selected").length).toBeGreaterThan(0);
    expect(screen.getAllByRole("checkbox").every(box => !(box as HTMLInputElement).checked)).toBe(true);
    fireEvent.click(screen.getByRole("button", { name: "Done" }));
    expect(screen.queryByRole("checkbox")).toBeNull();
  });

  it("sends one request with every picked id, and names the one that failed", async () => {
    renderInbox();
    fireEvent.click(screen.getByRole("button", { name: "Select several" }));
    fireEvent.click(screen.getByRole("checkbox", { name: "Select Person 1" }));
    fireEvent.click(screen.getByRole("checkbox", { name: "Select Person 2" }));
    fireEvent.change(within(screen.getByRole("group", { name: "Change several enquiries" })).getByRole("combobox"), { target: { value: "booked" } });
    fireEvent.click(screen.getByRole("button", { name: "Apply" }));
    expect(await screen.findByText("1 changed to Booked.")).toBeInTheDocument();
    expect(screen.getByText("Couldn't change: Person 2.")).toBeInTheDocument();
    expect(patches).toEqual([{ ids: [leads[0].id, leads[1].id], workflow_status: "booked" }]);
    expect((screen.getByRole("checkbox", { name: "Select Person 1" }) as HTMLInputElement).checked).toBe(false);
    expect((screen.getByRole("checkbox", { name: "Select Person 2" }) as HTMLInputElement).checked).toBe(true);
  });

  it("says nothing changed when the request fails", async () => {
    vi.stubGlobal("fetch", vi.fn(async (_url: string, init?: RequestInit) => init?.method === "PATCH" ? Response.json({ error: "x" }, { status: 503 }) : Response.json({ leads, total: 3, nextCursor: null })));
    renderInbox();
    fireEvent.click(screen.getByRole("button", { name: "Select several" }));
    fireEvent.click(screen.getByRole("checkbox", { name: "Select Person 3" }));
    fireEvent.click(screen.getByRole("button", { name: "Apply" }));
    expect(await screen.findByText("Nothing was changed. Try again.")).toBeInTheDocument();
    await waitFor(() => expect(screen.getByRole("button", { name: "Apply" })).toBeEnabled());
  });

  it("is in Hindi too", () => {
    renderInbox("hi");
    fireEvent.click(screen.getByRole("button", { name: hi.enquiries.bulk.select }));
    expect(screen.getByRole("group", { name: hi.enquiries.bulk.label })).toBeInTheDocument();
    expect(screen.getByRole("checkbox", { name: hi.enquiries.bulk.pick.replace("{name}", "Person 1") })).toBeInTheDocument();
    expect(en.enquiries.bulk.select).not.toBe(hi.enquiries.bulk.select);
  });
});
