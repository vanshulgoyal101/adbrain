import { beforeEach, describe, expect, it, vi } from "vitest";
import { csvCell, istStamp, leadsCsv } from "@/lib/leads/csv";
import { GET } from "@/app/api/leads/export/route";
import en from "../messages/en.json";
import hi from "../messages/hi.json";

const mocks = vi.hoisted(() => ({ getUser: vi.fn(), business: vi.fn(), page: vi.fn(), campaigns: vi.fn(), words: vi.fn() }));
vi.mock("@/lib/supabase/server", () => ({ createClient: async () => ({ auth: { getUser: mocks.getUser } }) }));
vi.mock("@/lib/supabase/queries", () => ({ getPrimaryBusiness: mocks.business, getCampaigns: mocks.campaigns }));
vi.mock("@/lib/leads/queries", () => ({ getLeadPage: mocks.page }));
vi.mock("@/lib/observability/logger", () => ({ observeRoute: (_path: string, _method: string, handler: unknown) => handler }));
vi.mock("@/i18n/request-locale", () => ({ ownerError: async (key: string) => key, requestWords: mocks.words }));

const labels = { name: "Name", phone: "Phone", campaign: "Campaign", status: "Status", received: "Received (IST)" };
const row = (over: Record<string, unknown>) => ({ id: "l", business_id: "mine", campaign_id: null, full_name: "Asha", phone: "+919876543210", workflow_status: "new", created_time: "2026-08-20T10:00:00.000Z", created_at: "2026-08-20T10:00:00.000Z", ...over });

describe("CSV builder (#3324)", () => {
  it("quotes commas, quotes and line breaks", () => {
    expect(csvCell('Sharma, "Raj"\nJaipur')).toBe('"Sharma, ""Raj"" Jaipur"');
    expect(csvCell(null)).toBe('""');
  });

  it("makes anything a spreadsheet could run as a formula into text", () => {
    for (const bad of ["=HYPERLINK(\"http://x\")", "+1+1", "-2+3", "@SUM(A1)", "\tcmd"]) expect(csvCell(bad)).toBe(`"'${bad.replaceAll('"', '""')}"`);
    expect(csvCell("Asha = 5")).toBe('"Asha = 5"');
  });

  it("keeps Devanagari, starts with a BOM and writes the received time in IST", () => {
    const csv = leadsCsv([row({ full_name: "आशा वर्मा", workflow_status: "closed" }) as never], { ...labels, name: "नाम" }, () => "सोलर", () => "रुचि नहीं");
    expect(csv.startsWith("\uFEFF\"नाम\",")).toBe(true);
    expect(csv).toContain('"आशा वर्मा","\'+919876543210","सोलर","रुचि नहीं","2026-08-20 15:30"');
    expect(csv.split("\r\n")).toHaveLength(3);
    expect(istStamp("2026-12-31T20:00:00.000Z")).toBe("2027-01-01 01:30");
    expect(istStamp(null)).toBe("");
    expect(istStamp("2026-12-31T20:00:00.000Z", "America/Toronto")).toBe("2026-12-31 15:00");
    expect(leadsCsv([row({}) as never], labels, () => "", () => "", "America/Toronto")).toContain('"2026-08-20 06:00"');
  });
});

describe("GET /api/leads/export (#3324)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.getUser.mockResolvedValue({ data: { user: { id: "owner" } } });
    mocks.business.mockResolvedValue({ id: "mine" });
    mocks.campaigns.mockResolvedValue([{ id: "11111111-1111-4111-8111-111111111111", name: "Solar roofs" }]);
    mocks.words.mockResolvedValue({ locale: "en", messages: en.enquiries });
  });
  const call = (query = "") => GET(new Request(`http://localhost/api/leads/export${query}`));

  it("never includes another business's enquiry, even if a page returned one", async () => {
    mocks.page.mockResolvedValue({ nextCursor: null, total: 2, leads: [row({ id: "a", full_name: "Mine" }), row({ id: "b", business_id: "other", full_name: "Not mine" })] });
    const response = await call();
    const text = await response.text();
    expect(response.headers.get("Content-Type")).toContain("text/csv");
    expect(text).toContain("Mine");
    expect(text).not.toContain("Not mine");
    expect(mocks.page).toHaveBeenCalledWith("mine", expect.any(Object));
  });

  it("applies the status and campaign filters, follows pages, names the campaign and the status word in Hindi", async () => {
    const solar = "11111111-1111-4111-8111-111111111111";
    mocks.words.mockResolvedValue({ locale: "hi", messages: hi.enquiries });
    mocks.page
      .mockResolvedValueOnce({ nextCursor: "c2", total: 3, leads: [row({ id: "a", full_name: "Asha", campaign_id: solar, workflow_status: "qualified" }), row({ id: "b", full_name: "Ravi", campaign_id: "other" })] })
      .mockResolvedValueOnce({ nextCursor: null, total: 3, leads: [row({ id: "c", full_name: "Meena", campaign_id: solar, workflow_status: "qualified" })] });
    const text = await (await call(`?status=qualified&campaign=${solar}`)).text();
    expect(mocks.page.mock.calls[0][1]).toMatchObject({ status: "qualified" });
    expect(mocks.page.mock.calls[1][1]).toMatchObject({ cursor: "c2" });
    expect(text).toContain(hi.enquiries.export.name);
    expect(text).toContain(`"Solar roofs","${hi.enquiries.status.qualified}"`);
    expect(text).toContain("Meena");
    expect(text).not.toContain("Ravi");
  });

  it("needs a signed-in owner with a business", async () => {
    mocks.getUser.mockResolvedValue({ data: { user: null } });
    expect((await call()).status).toBe(401);
    mocks.getUser.mockResolvedValue({ data: { user: { id: "owner" } } });
    mocks.business.mockResolvedValue(null);
    expect((await call()).status).toBe(404);
    expect(mocks.page).not.toHaveBeenCalled();
  });
});
