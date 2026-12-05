import { beforeEach, describe, expect, it, vi } from "vitest";

// #3332: one status for several enquiries; only the owner's own business changes, other ids come back as failed.
type Row = { id: string; business_id: string; workflow_status: string; campaign_id: string | null };
const m = vi.hoisted(() => ({ rows: [] as Row[], user: { id: "owner" } as unknown, fail: false, mark: vi.fn(), updates: [] as unknown[] }));
vi.mock("next/headers", () => ({ cookies: async () => ({ get: () => undefined }) }));
vi.mock("@/lib/leads/customer-event", () => ({ recordCustomerMark: m.mark }));
vi.mock("@/lib/supabase/server", () => ({ createClient: async () => ({
  auth: { getUser: async () => ({ data: { user: m.user } }) },
  from: () => {
    let patch: Record<string, unknown> | null = null;
    const filters: ((row: Row) => boolean)[] = [];
    const run = () => {
      if (m.fail && patch) return { data: null, error: { message: "down" } };
      const hit = m.rows.filter(row => filters.every(test => test(row)));
      if (patch) { m.updates.push({ patch, ids: hit.map(row => row.id) }); hit.forEach(row => Object.assign(row, patch)); }
      return { data: hit.map(row => ({ ...row })), error: null };
    };
    const chain = {
      select: () => chain,
      update: (value: Record<string, unknown>) => { patch = value; return chain; },
      in: (column: keyof Row, values: string[]) => { filters.push(row => values.includes(row[column] as string)); return chain; },
      eq: (column: keyof Row, value: string) => { filters.push(row => row[column] === value); return chain; },
      then: (resolve: (value: unknown) => void) => resolve(run()),
    };
    return chain;
  },
}) }));
vi.mock("@/lib/supabase/queries", () => ({ getPrimaryBusiness: async () => ({ id: mine }) }));
vi.mock("@/lib/observability/logger", () => ({ observeRoute: (_path: string, _method: string, handler: unknown) => handler }));
vi.mock("@/lib/security/rate-limit", () => ({ rateLimitResponse: async () => null }));

const mine = "10000000-0000-4000-8000-000000000001";
const other = "10000000-0000-4000-8000-000000000002";
const id = (n: number) => `20000000-0000-4000-8000-00000000000${n}`;
const patch = async (body: unknown) => {
  const { PATCH } = await import("@/app/api/leads/route");
  return PATCH(new Request("http://localhost/api/leads", { method: "PATCH", body: JSON.stringify(body) }));
};

beforeEach(() => {
  m.rows = [
    { id: id(1), business_id: mine, workflow_status: "new", campaign_id: "c1" },
    { id: id(2), business_id: mine, workflow_status: "customer", campaign_id: "c1" },
    { id: id(3), business_id: other, workflow_status: "new", campaign_id: null },
  ];
  m.user = { id: "owner" }; m.fail = false; m.updates = []; m.mark.mockReset();
});

describe("PATCH /api/leads (#3332)", () => {
  it("sets one status on the owner's enquiries in one update and records customer changes", async () => {
    const response = await patch({ ids: [id(1), id(2)], workflow_status: "customer" });
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ updated: [{ id: id(1), workflow_status: "customer" }, { id: id(2), workflow_status: "customer" }], failed: [] });
    expect(m.updates).toHaveLength(1);
    expect(m.mark).toHaveBeenCalledTimes(1);
    expect(m.mark).toHaveBeenCalledWith({ businessId: mine, campaignId: "c1", source: "inbox", undone: false });
  });

  it("never changes another business's enquiry; it comes back as failed", async () => {
    const response = await patch({ ids: [id(1), id(3)], workflow_status: "booked" });
    expect(await response.json()).toEqual({ updated: [{ id: id(1), workflow_status: "booked" }], failed: [{ id: id(3) }] });
    expect(m.rows.find(row => row.id === id(3))?.workflow_status).toBe("new");
    const only = await patch({ ids: [id(3)], workflow_status: "booked" });
    expect(await only.json()).toEqual({ updated: [], failed: [{ id: id(3) }] });
    expect(m.updates).toHaveLength(1);
  });

  it("rejects empty, too many, bad ids, unknown statuses and extra fields", async () => {
    expect((await patch({ ids: [], workflow_status: "booked" })).status).toBe(400);
    expect((await patch({ ids: Array.from({ length: 51 }, () => id(1)), workflow_status: "booked" })).status).toBe(400);
    expect((await patch({ ids: ["x"], workflow_status: "booked" })).status).toBe(400);
    expect((await patch({ ids: [id(1)], workflow_status: "gone" })).status).toBe(400);
    expect((await patch({ ids: [id(1)], workflow_status: "booked", business_id: other })).status).toBe(400);
    expect(m.updates).toHaveLength(0);
  });

  it("needs a signed-in owner, and says 503 when the save fails", async () => {
    m.fail = true;
    expect((await patch({ ids: [id(1)], workflow_status: "booked" })).status).toBe(503);
    m.user = null;
    expect((await patch({ ids: [id(1)], workflow_status: "booked" })).status).toBe(401);
  });
});
