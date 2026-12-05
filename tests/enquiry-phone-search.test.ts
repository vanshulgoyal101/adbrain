import { beforeEach, describe, expect, it, vi } from "vitest";
import { phoneSearchKey, whatsappDigits } from "@/lib/leads/first-reply";
import { getLeadPage } from "@/lib/leads/queries";

const rpc = vi.hoisted(() => ({ call: vi.fn() }));
vi.mock("@/lib/supabase/server", () => ({ createClient: async () => ({ rpc: rpc.call, from: () => ({ select: () => ({ eq: () => ({ ilike: () => ({ limit: async () => ({ data: [], error: null }) }) }) }) }) }) }));

describe("#3348 phone search", () => {
  it.each([
    ["98765 43210", "9876543210"],
    ["98765-43210", "9876543210"],
    ["+91 98765 43210", "9876543210"],
    ["+919876543210", "9876543210"],
    ["919876543210", "9876543210"],
    ["09876543210", "9876543210"],
    ["(098765) 43210", "9876543210"],
    ["९८७६५ ४३२१०", "9876543210"],
    ["+1 415 555 0123", "14155550123"],
    ["98765", "98765"],
    ["Ravi", null],
    ["Ravi 98765", null],
    ["12", null],
    ["", null],
  ])("reads %j as %j", (typed, key) => expect(phoneSearchKey(typed)).toBe(key));

  it("shares the WhatsApp link's normaliser: the key of a full number is what the link dials, minus 91", () => {
    for (const typed of ["98765 43210", "09876543210", "+91 98765-43210"]) {
      expect(`91${phoneSearchKey(typed)}`).toBe(whatsappDigits(typed));
    }
  });
});

describe("#3348 Enquiries search finds a saved number however it is typed", () => {
  const businessId = "10000000-0000-4000-8000-000000000001";
  // The SQL's own rule: a substring of the saved text.
  const saved = ["+919876543210", "09123456789", "+14155550123"];
  beforeEach(() => {
    rpc.call.mockReset();
    rpc.call.mockImplementation(async (_name: string, args: { p_query: string }) => ({
      data: { leads: saved.filter((phone) => phone.includes(args.p_query)).map((phone) => ({ phone })), nextCursor: null, total: 1 },
      error: null,
    }));
  });
  const find = async (query: string) => ((await getLeadPage(businessId, { query })).leads as { phone: string }[]).map((lead) => lead.phone);

  it.each(["98765 43210", "98765-43210", "+91 98765 43210", "919876543210", "09876543210"])("finds +919876543210 by %j", async (typed) => {
    expect(await find(typed)).toEqual(["+919876543210"]);
  });

  it("finds a saved 0-prefixed number from its bare form", async () => {
    expect(await find("91234 56789")).toEqual(["09123456789"]);
  });

  it("keeps a non-Indian number's own country code", async () => {
    expect(await find("+1 415 555 0123")).toEqual(["+14155550123"]);
    expect(rpc.call).toHaveBeenLastCalledWith("get_lead_page", expect.objectContaining({ p_query: "14155550123" }));
  });

  it("leaves a name search alone", async () => {
    await find("Ravi");
    expect(rpc.call).toHaveBeenLastCalledWith("get_lead_page", expect.objectContaining({ p_query: "Ravi" }));
  });
});
