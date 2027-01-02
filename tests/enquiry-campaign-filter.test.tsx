// @vitest-environment jsdom
import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { LeadInbox } from "@/components/lead-inbox";
import { parseInboxFilters, withInboxFilters, type InboxUrlFilters } from "@/lib/leads/inbox-url";
import type { Lead } from "@/lib/types";
import en from "../messages/en.json";
import hi from "../messages/hi.json";

const SOLAR = "11111111-1111-4111-8111-111111111111";
const GYM = "22222222-2222-4222-8222-222222222222";
const campaigns = [{ id: SOLAR, name: "Solar roofs" }, { id: GYM, name: "Gym offer" }];

const lead = (id: string, name: string, campaign: string, status: string): Lead => ({
  id, business_id: "b1", campaign_id: campaign, meta_lead_id: `m${id}`, form_id: "f1", form_name: "Form", full_name: name,
  phone: `+9198765${id.padStart(5, "0")}`, email: null, city: "Jaipur", field_data: {}, workflow_status: status,
  created_time: "2026-08-20T10:00:00.000Z", created_at: "2026-08-20T10:00:00.000Z",
}) as unknown as Lead;

const rows = [lead("1", "Asha Verma", SOLAR, "new"), lead("2", "Ravi Kumar", GYM, "qualified"), lead("3", "Meena Joshi", SOLAR, "qualified")];

// The inbox asks /api/leads with the status; the mock answers like the server does.
beforeEach(() => {
  window.history.replaceState(null, "", "/leads");
  global.fetch = vi.fn(async (url: string) => {
    const status = new URL(url, "http://localhost").searchParams.get("status");
    const leads = rows.filter(row => status === "all" || row.workflow_status === status);
    return { ok: true, json: async () => ({ leads, total: leads.length, nextCursor: null }) };
  }) as unknown as typeof fetch;
});
afterEach(() => vi.restoreAllMocks());

describe("enquiry filters in the address (#3315)", () => {
  it("reads status and campaign from a link, ignores anything unknown, keeps other parameters", () => {
    expect(parseInboxFilters({ status: "qualified", campaign: SOLAR })).toEqual({ status: "qualified", campaign: SOLAR });
    expect(parseInboxFilters({ status: "nonsense", campaign: "x" })).toEqual({ status: "all", campaign: "" });
    expect(parseInboxFilters({ status: ["closed", "new"] })).toEqual({ status: "closed", campaign: "" });
    expect(withInboxFilters("?log=abc", { status: "qualified", campaign: GYM })).toBe(`?log=abc&status=qualified&campaign=${GYM}`);
    expect(withInboxFilters("?status=new&campaign=x&log=abc", { status: "all", campaign: "" })).toBe("?log=abc");
    expect(withInboxFilters("", { status: "all", campaign: "" })).toBe("");
  });
});

describe.each([["en", en.enquiries], ["hi", hi.enquiries]] as const)("Enquiries campaign and status filters (%s)", (locale, m) => {
  const words = { locale, messages: m } as never;
  const open = (initialFilters: InboxUrlFilters = { status: "all", campaign: "" }) => render(
    <LeadInbox businessName="Solaride" initialLeads={rows.filter(row => initialFilters.status === "all" || row.workflow_status === initialFilters.status)} metaReady={false} campaigns={campaigns} initialFilters={initialFilters} words={words} />);

  it("opens on the filters a link carried and offers a campaign picker in the owner's language", async () => {
    open({ status: "all", campaign: GYM });
    expect(screen.getByRole("combobox", { name: m.list.campaign })).toHaveValue(GYM);
    expect(await screen.findByText("Ravi Kumar")).toBeInTheDocument();
    expect(screen.queryByText("Asha Verma")).toBeNull();
    expect(screen.queryByText("Meena Joshi")).toBeNull();
  });

  it("filtering writes the address, and one tap clears both", async () => {
    open();
    fireEvent.change(screen.getByRole("combobox", { name: m.list.campaign }), { target: { value: SOLAR } });
    expect(window.location.search).toBe(`?campaign=${SOLAR}`);
    expect(await screen.findByText("Meena Joshi")).toBeInTheDocument();
    expect(screen.queryByText("Ravi Kumar")).toBeNull();
    fireEvent.change(screen.getByRole("combobox", { name: m.list.workflow }), { target: { value: "qualified" } });
    expect(window.location.search).toBe(`?campaign=${SOLAR}&status=qualified`);
    expect(await screen.findByText("Meena Joshi")).toBeInTheDocument();
    expect(screen.queryByText("Asha Verma")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: m.list.clearFilters }));
    expect(window.location.search).toBe("");
    expect(await screen.findByText("Ravi Kumar")).toBeInTheDocument();
  });

  it("a campaign and status with nobody says so, with a way back", async () => {
    open({ status: "new", campaign: GYM });
    expect(await screen.findByRole("heading", { name: m.empty.noMatch })).toBeInTheDocument();
    fireEvent.click(screen.getAllByRole("button", { name: m.list.clearFilters })[0]);
    expect(window.location.search).toBe("");
  });

  it("no picker with a single campaign", () => {
    render(<LeadInbox businessName="Solaride" initialLeads={rows} metaReady={false} campaigns={[campaigns[0]]} words={words} />);
    expect(screen.queryByRole("combobox", { name: m.list.campaign })).toBeNull();
  });

  it("#3712: a row names the ad's campaign as its source, not Meta's form name", () => {
    render(<LeadInbox businessName="Solaride" initialLeads={[{ ...rows[0], form_name: "Meta form 7" }]} metaReady={false} campaigns={campaigns} words={words} />);
    expect(screen.getAllByText(/Solar roofs/).length).toBeGreaterThan(0);
    expect(screen.queryByText(/Meta form 7/)).toBeNull();
  });
});
