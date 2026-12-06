import { beforeEach, describe, expect, it, vi } from "vitest";
import { SMOKE_FENCE_HEADER } from "@/lib/security/smoke-fence";

/** updateCreativeCopy (#280): the owner's own wording, saved without the AI. */

const h = vi.hoisted(() => ({
  getUser: vi.fn(),
  requestHeaders: new Headers(),
  rows: {} as Record<string, unknown>,
  updates: [] as { table: string; payload: Record<string, unknown> }[],
  filters: [] as { table: string; op: string; args: unknown[] }[],
  logEvent: vi.fn(),
  revalidatePath: vi.fn(),
  instructions: vi.fn(),
  lang: undefined as string | undefined,
}));

vi.mock("next/headers", () => ({
  headers: async () => h.requestHeaders,
  cookies: async () => ({ get: () => (h.lang ? { value: h.lang } : undefined) }),
}));
vi.mock("next/cache", () => ({ revalidatePath: h.revalidatePath }));
vi.mock("@/lib/audit", () => ({ logEvent: h.logEvent }));
vi.mock("@/lib/supabase/queries", () => ({ getActiveInstructionsText: h.instructions }));
vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({
    auth: { getUser: h.getUser },
    from: (table: string) => {
      let payload: Record<string, unknown> | null = null;
      const query = {
        select: () => query,
        update: (next: Record<string, unknown>) => {
          payload = next;
          h.updates.push({ table, payload: next });
          return query;
        },
        eq: (...args: unknown[]) => (h.filters.push({ table, op: "eq", args }), query),
        contains: (...args: unknown[]) => (h.filters.push({ table, op: "contains", args }), query),
        not: (...args: unknown[]) => (h.filters.push({ table, op: "not", args }), query),
        limit: async () => ({ data: h.rows[table] ?? [], error: null }),
        maybeSingle: async () => {
          const row = h.rows[table] as Record<string, unknown> | null | undefined;
          if (!row) return { data: null, error: null };
          return { data: payload ? { ...row, ...payload } : row, error: null };
        },
      };
      return query;
    },
  }),
}));

const copy = {
  headline: "Solar that pays for itself",
  primary_text: "Cut your bill with rooftop solar.\nFree site visit in Jaipur.",
  description: "Rooftop solar for Jaipur homes",
  cta: "Get Quote" as const,
};

const generation = {
  receiptVersion: 1,
  concept: {
    headline: "Old headline",
    primary_text: "Old text",
    description: "Old description",
    cta: "Learn More",
    rationale: "Keeps the rationale",
    sourceQuotes: ["Free site visit"],
  },
};

beforeEach(() => {
  vi.clearAllMocks();
  h.requestHeaders = new Headers();
  h.updates.length = 0;
  h.filters.length = 0;
  h.getUser.mockResolvedValue({ data: { user: { id: "u1" } } });
  h.instructions.mockResolvedValue("");
  h.rows = {
    creatives: { business_id: "b1", generation, status: "approved" },
    businesses: { name: "Solaride", vertical: "solar", offers: ["Free site visit"], usps: [], locations: ["Jaipur"] },
    campaigns: [],
  };
});

async function save(over: Partial<typeof copy> = {}) {
  const { updateCreativeCopy } = await import("@/app/(app)/studio/actions");
  return updateCreativeCopy("c1", { ...copy, ...over });
}

describe("updateCreativeCopy", () => {
  it("does not read or write creative data during a draft-only smoke", async () => {
    h.requestHeaders = new Headers({ [SMOKE_FENCE_HEADER]: "draft-only" });

    const result = await save();

    expect(result.ok).toBe(false);
    expect(h.filters).toEqual([]);
    expect(h.updates).toEqual([]);
    expect(h.logEvent).not.toHaveBeenCalled();
    expect(h.revalidatePath).not.toHaveBeenCalled();
  });

  it("refuses when signed out and saves nothing", async () => {
    h.getUser.mockResolvedValue({ data: { user: null } });
    await expect(save()).resolves.toEqual({ ok: false, error: "Sign in required." });
    expect(h.updates).toEqual([]);
  });

  it("refuses an ad the owner can't see (RLS hides it) and saves nothing", async () => {
    h.rows.creatives = null;
    await expect(save()).resolves.toEqual({ ok: false, error: "We couldn't find this ad. It may have been deleted; refresh the page." });
    expect(h.updates).toEqual([]);
  });

  it.each([
    [{ headline: "x".repeat(41) }, "Headline must be 40 characters or fewer."],
    [{ primary_text: "x".repeat(901) }, "Main text must be 900 characters or fewer."],
    [{ description: "x".repeat(101) }, "Description must be 100 characters or fewer."],
    [{ headline: "   " }, "Headline can't be empty."],
    [{ cta: "Buy Now" as never }, "Button isn't valid."],
  ])("enforces Create's limits: %o", async (over, error) => {
    await expect(save(over)).resolves.toEqual({ ok: false, error });
    expect(h.updates).toEqual([]);
  });

  it("#3391: says a refusal in Hindi when the owner's language is Hindi", async () => {
    h.lang = "hi";
    try {
      await expect(save({ headline: "x".repeat(41) })).resolves.toEqual({ ok: false, error: "हेडलाइन में ज़्यादा से ज़्यादा 40 अक्षर हो सकते हैं।" });
      h.rows.creatives = null;
      const missing = await save();
      expect(missing.error).not.toMatch(/[A-Za-z]{4}/);
    } finally { h.lang = undefined; }
  });

  it("saves the copy, keeps the receipt and leaves an approved ad approved", async () => {
    const res = await save();
    expect(res).toMatchObject({ ok: true, warnings: [] });
    expect(res.liveNotice).toBeUndefined();
    const [{ table, payload }] = h.updates;
    expect(table).toBe("creatives");
    expect(payload).not.toHaveProperty("status");
    expect(payload).toMatchObject({ headline: copy.headline, primary_text: copy.primary_text, cta: "Get Quote" });
    expect(payload.generation).toMatchObject({
      receiptVersion: 1,
      concept: { ...copy, rationale: "Keeps the rationale", sourceQuotes: ["Free site visit"] },
    });
    expect(h.logEvent).toHaveBeenCalledWith(expect.objectContaining({ action: "creative.edit", entityId: "c1" }));
    expect(h.revalidatePath).toHaveBeenCalledWith("/studio");
  });

  it("warns about claims missing from the Brand but still saves", async () => {
    const res = await save({ headline: "20% off solar this week", description: "Guaranteed savings" });
    expect(res.ok).toBe(true);
    expect(res.warnings).toEqual([
      "\"20%\" isn't in your Brand. Check it's true, or add it to your Brand's offers.",
      "\"Guaranteed\" isn't in your Brand. Check it's true, or add it to your Brand's offers.",
      // #2423: an outcome guarantee is refused for solar whatever the Brand says.
      "\"guaranteed saving\" is a promise Meta often rejects. Consider rewording it.",
    ]);
    expect(h.updates).toHaveLength(1);
  });

  it("#780: editing an owner-written ad cannot bypass its policy and claim checks", async () => {
    h.rows.creatives = { business_id: "b1", generation: { ...generation, ownWords: true }, status: "approved" };
    h.rows.businesses = { name: "Study centre", vertical: "IELTS coaching", offers: [], usps: [], locations: [] };
    const res = await save({ headline: "Guaranteed visa", primary_text: "Apply today.", description: "" });
    expect(res).toMatchObject({ ok: false, error: expect.stringMatching(/headline.*guaranteed.*reword/i) });
    expect(h.updates).toEqual([]);
    expect(h.logEvent).not.toHaveBeenCalled();
  });

  it("#780: an owner-written ad cannot be edited when its Brand instructions cannot be read", async () => {
    h.rows.creatives = { business_id: "b1", generation: { ...generation, ownWords: true }, status: "approved" };
    h.instructions.mockRejectedValueOnce(new Error("instructions unavailable"));
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    try {
      expect(await save()).toMatchObject({ ok: false, error: expect.stringMatching(/instructions.*try again/i) });
      expect(h.updates).toEqual([]);
      expect(log).toHaveBeenCalled();
    } finally {
      log.mockRestore();
    }
  });

  it("#780: a checked edit of an owner-written ad preserves its approval", async () => {
    h.rows.creatives = { business_id: "b1", generation: { ...generation, ownWords: true }, status: "approved" };
    expect(await save()).toMatchObject({ ok: true });
    expect(h.updates[0].payload).not.toHaveProperty("status");
  });

  // #1901 item 4: #1617's "our work" rule reads the same flag as the tile's Your photo / AI picture badge.
  it("allows 'our work' words only on an ad the badge calls Your photo", async () => {
    const { WORK_CLAIM_WARNING } = await import("@/lib/creative/concept");
    h.rows.creatives = { business_id: "b1", generation: { ...generation, image: { provider: "owner-photo" } }, status: "approved" };
    expect((await save({ headline: "Rooftops we installed in Jaipur" })).warnings).not.toContain(WORK_CLAIM_WARNING);
    h.rows.creatives = { business_id: "b1", generation: { ...generation, image: { provider: "cloudflare" } }, status: "approved" };
    expect((await save({ headline: "Rooftops we installed in Jaipur" })).warnings).toContain(WORK_CLAIM_WARNING);
  });

  it("accepts an offer that the Brand or the owner's instructions back up", async () => {
    h.instructions.mockResolvedValue("## Diwali\n20% off till Nov 15");
    const res = await save({ headline: "20% off solar this week" });
    expect(res.warnings).toEqual([]);
  });

  it("says plainly when the ad is already live on Meta", async () => {
    h.rows.campaigns = [{ id: "camp1" }];
    const res = await save();
    expect(res).toMatchObject({ ok: true, liveNotice: "This ad is live on Meta; your edit applies to new campaigns." });
    expect(h.filters).toEqual(expect.arrayContaining([
      { table: "campaigns", op: "contains", args: ["creative_ids", ["c1"]] },
      { table: "campaigns", op: "not", args: ["meta_campaign_id", "is", null] },
    ]));
  });

  it("gives an older ad without a receipt a description it can show", async () => {
    h.rows.creatives = { business_id: "b1", generation: null };
    await save();
    expect(h.updates[0].payload.generation).toMatchObject({ concept: { description: copy.description } });
  });
});
