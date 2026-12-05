import { beforeEach, describe, expect, it, vi } from "vitest";
import { AD_ANGLES } from "@/lib/templates/ads";
import { NoLLMKeysError } from "@/lib/llm";
import { CreativeImageError, CreativeValidationError } from "@/lib/creative/generate";
import { advisoryPreferenceContext } from "@/lib/preferences/context";

const mocks = vi.hoisted(() => ({
  generateVariants: vi.fn(),
  generateOneVariant: vi.fn(),
  insert: vi.fn(),
  render: vi.fn(),
  instructions: vi.fn(),
  references: vi.fn(),
  recentCopy: vi.fn(),
  preferenceContext: vi.fn(),
  preferenceSettings: null as { enabled: boolean; epoch: number } | null,
  preferenceNotes: [] as { category: "tone"; value: string; updated_at: string; version: number }[],
  savedGeneration: null as unknown,
  schemaError: null as unknown,
  saveError: false,
  /** #2494: inserts that fail in transit before the database takes the ad. */
  saveFailures: 0,
  lostIds: new Set<string>(),
  used: 0 as number | null,
  admitted: new Map<string, { business: string; hash: string }>(),
  /** #1402: another device's batch still making its first ad. */
  running: null as string | null,
  /** #3280: the database's one-batch-per-business lock and its quota answer. */
  oneBatch: false,
  quotaUsed: false,
  locale: undefined as string | undefined,
  states: new Map<string, string>(),
  regenerateClaims: new Map<string, { attempt: string; state: "processing" | "unresolved" }>(),
  regenerateClaimError: false,
  persist: vi.fn(),
  progress: vi.fn(),
  pickedMedia: vi.fn(),
  readAdPhotos: vi.fn(),
  adPhotos: vi.fn(),
  mediaEnabled: true,
  user: { id: "owner" } as { id: string; email?: string; email_confirmed_at?: string },
  free: false,
}));
vi.mock("next/headers", () => ({ cookies: async () => ({ get: () => (mocks.locale ? { value: mocks.locale } : undefined) }) }));
vi.mock("@/lib/supabase/admin", () => ({
  createAdminClient: () => ({
    rpc: async (name: string, args: { p_generation_id: string; p_business_id: string; p_request_hash?: string; p_complete?: boolean; p_uncertain?: boolean; p_creative_id?: string; p_attempt_id?: string; p_unresolved?: boolean }) => {
      if (name === "creative_regeneration_claim") {
        if (mocks.regenerateClaimError) return { data: null, error: { message: "Unavailable" } };
        const current = mocks.regenerateClaims.get(args.p_creative_id!);
        if (current) return { data: { action: "busy", status: current.state }, error: null };
        mocks.regenerateClaims.set(args.p_creative_id!, { attempt: args.p_attempt_id!, state: "processing" });
        return { data: { action: "start" }, error: null };
      }
      if (name === "creative_regeneration_finish") {
        const current = mocks.regenerateClaims.get(args.p_creative_id!);
        if (!current || current.attempt !== args.p_attempt_id || current.state !== "processing")
          return { data: { status: "missing" }, error: null };
        if (args.p_unresolved) current.state = "unresolved";
        else mocks.regenerateClaims.delete(args.p_creative_id!);
        return { data: { status: args.p_unresolved ? "unresolved" : "released" }, error: null };
      }
      if (name === "creative_generation_progress") {
        mocks.progress(args);
        const status = args.p_uncertain ? "unresolved" : args.p_complete ? "complete" : "processing";
        mocks.states.set(args.p_generation_id, status);
        return { data: { status }, error: null };
      }
      if (mocks.used === null) return { data: null, error: { message: "Unavailable" } };
      const existing = mocks.admitted.get(args.p_generation_id);
      if (!existing && mocks.quotaUsed) return { data: { action: "quota" }, error: null };
      if (!existing && mocks.oneBatch) {
        const open = [...mocks.admitted.entries()].find(([id, held]) => held.business === args.p_business_id && !["complete", "released"].includes(mocks.states.get(id) ?? "processing"));
        if (open) return { data: { action: "running", generationId: open[0], status: "processing", expectedCount: 3 }, error: null };
      }
      if (!existing && mocks.running) return { data: { action: "running", generationId: mocks.running, status: "processing", expectedCount: 3 }, error: null };
      const action = existing ? existing.business !== args.p_business_id ? "missing" :
        existing.hash !== args.p_request_hash ? "conflict" : "recover" : "start";
      if (!existing) mocks.admitted.set(args.p_generation_id, { business: args.p_business_id, hash: args.p_request_hash ?? "" });
      return { data: { action, status: mocks.states.get(args.p_generation_id) ?? "processing" }, error: null };
    },
  }),
}));
vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({
    auth: { getUser: async () => ({ data: { user: mocks.user } }) },
    from: (table: string) => ({
      select: () => ({
        eq: (_key: string, value: string) => ({
          maybeSingle: async () => ({
            data: table === "creatives" && mocks.lostIds.has(value) ? null : table === "creatives" ? {
              id: value, business_id: "business", name: "Example", brief: "Installation",
              headline: "Previous ad", primary_text: "Previous opening",
              generation: mocks.savedGeneration,
            } : { id: value, name: "Example" },
          }),
          eq: () => ({
            maybeSingle: async () => ({ data: mocks.preferenceSettings, error: null }),
            order: () => ({ limit: async () => ({ data: mocks.preferenceNotes, error: null }) }),
          }),
        }),
        limit: async () => ({ error: mocks.schemaError }),
      }),
      update: (row: unknown) => ({ eq: () => ({ select: () => ({ single: async () => ({ data: row, error: null }) }) }) }),
      insert: (row: unknown) => {
        mocks.insert(table, row);
        const failed = mocks.saveError || (mocks.saveFailures > 0 && mocks.saveFailures-- > 0);
        if (failed) mocks.lostIds.add((row as { id: string }).id);
        return {
          select: () => ({
            single: async () => ({
              data: failed ? null : { ...(row as object), id: "creative" },
              error: failed ? { code: "", message: "Unavailable" } : null,
            }),
          }),
        };
      },
    }),
  }),
}));
vi.mock("@/lib/creative/generate", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/creative/generate")>()),
  generateVariants: mocks.generateVariants,
  generateOneVariant: mocks.generateOneVariant,
}));
vi.mock("@/lib/creative/references", () => ({
  creativeReferences: mocks.references,
  creativeAssets: async (...args: unknown[]) => ({ references: await mocks.references(...args), photos: [] }),
  recentCreativeCopy: mocks.recentCopy,
}));
vi.mock("@/lib/preferences/store", () => ({ preferenceContext: mocks.preferenceContext }));
vi.mock("@/lib/llm/spend-policy", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/llm/spend-policy")>()),
  freeImagesOnly: () => mocks.free,
}));
vi.mock("@/lib/creative/persist", () => ({
  persistCreativeImage: async () => "https://cdn.example/photo.png",
  renderAndPersistDesign: mocks.render,
}));
vi.mock("@/lib/llm/persist", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/llm/persist")>()),
  configuredMonthlyTokenLimit: () => 1000,
  monthlyTokenUsage: async () => mocks.used,
  persistLLMUsage: mocks.persist,
}));
vi.mock("@/lib/supabase/queries", () => ({
  getActiveInstructionsText: mocks.instructions,
}));
vi.mock("@/lib/security/rate-limit", () => ({
  rateLimitResponse: async () => null,
}));
vi.mock("@/lib/audit", () => ({ logEvent: async () => {} }));
vi.mock("@/lib/media/ad-photos", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/media/ad-photos")>()),
  pickedMedia: mocks.pickedMedia,
  readAdPhotos: mocks.readAdPhotos,
  adPhotos: mocks.adPhotos,
}));
vi.mock("@/lib/media/store", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/media/store")>()),
  mediaUploadsEnabled: () => mocks.mediaEnabled,
}));

const variant = {
  angleId: "value",
  angleName: "Value",
  headline: "Thoughtful installation",
  primaryText: "Book a consultation.",
  cta: "Book Now",
  imageUrl: "data:image/png;base64,test",
  imagePrompt: "Model-directed installation scene",
  concept: { rationale: "Show the work", description: "Discuss your installation." },
  llmUsage: [],
  imageUsage: {
    provider: "openrouter-image",
    model: "paid-image",
    width: 1024,
    height: 1536,
  },
  design: { format: "story" },
};
const request = (
  body: unknown = {
    businessId: "business",
    brief: "Installation",
    format: "story",
  },
) =>
  new Request("http://localhost/api/creatives/generate", {
    method: "POST",
    body: JSON.stringify(body),
  });

beforeEach(() => {
  vi.clearAllMocks();
  mocks.admitted.clear();
  mocks.running = null;
  mocks.oneBatch = false;
  mocks.quotaUsed = false;
  mocks.locale = undefined;
  mocks.states.clear();
  mocks.regenerateClaims.clear();
  mocks.regenerateClaimError = false;
  mocks.saveError = false;
  mocks.saveFailures = 0;
  mocks.lostIds.clear();
  mocks.user = { id: "owner" };
  mocks.free = false;
  mocks.mediaEnabled = true;
  mocks.persist.mockResolvedValue(true);
  process.env.NEXT_PUBLIC_SUPABASE_URL = "https://test.supabase.co";
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = "anon";
  mocks.schemaError = null;
  mocks.used = 0;
  mocks.render.mockResolvedValue("https://cdn.example/finished.png");
  mocks.instructions.mockResolvedValue("No discounts");
  mocks.references.mockResolvedValue(["https://example.com/product.png"]);
  mocks.recentCopy.mockResolvedValue([{ headline: "Previous ad", primary_text: "Previous opening" }]);
  mocks.preferenceContext.mockResolvedValue("");
  mocks.preferenceSettings = null;
  mocks.preferenceNotes = [];
  mocks.savedGeneration = null;
  mocks.generateVariants.mockImplementation(async (params) => {
    try {
      await params.onVariant(variant);
    } catch (error) {
      await params.onFailure(AD_ANGLES[0], error);
    }
    await params.onFailure(AD_ANGLES[1], new Error("Image unavailable"));
    return [variant];
  });
});

describe("creative generation route", () => {
  const mediaId = "7d6f1c1e-1d2b-4c3a-9e8f-0a1b2c3d4e5f";
  const signed = "https://test.supabase.co/storage/v1/object/sign/media/business/photo.jpg?token=signed-secret";

  it("hides library photos from Create while uploads are off (#780)", async () => {
    mocks.mediaEnabled = false;
    const { POST } = await import("@/app/api/creatives/generate/route");
    const response = await POST(request({ businessId: "business", brief: "Installation", format: "story", mediaIds: [mediaId] }));
    expect(response.status).toBe(404);
    expect(mocks.pickedMedia).not.toHaveBeenCalled();
    expect(mocks.generateVariants).not.toHaveBeenCalled();
  });

  it("refuses another Brand's or an unready photo before admitting a paid batch (#780)", async () => {
    const { MediaError } = await import("@/lib/media/store");
    mocks.pickedMedia.mockRejectedValueOnce(new MediaError(404, "MEDIA_NOT_FOUND", "Photo not found."));
    const { POST } = await import("@/app/api/creatives/generate/route");
    const response = await POST(request({ businessId: "business", brief: "Installation", format: "story", mediaIds: [mediaId] }));
    expect(response.status).toBe(404);
    expect(mocks.admitted.size).toBe(0);
    expect(mocks.adPhotos).not.toHaveBeenCalled();
    expect(mocks.generateVariants).not.toHaveBeenCalled();
  });

  it("refuses a library video before admitting image-only Create (#748)", async () => {
    const videoId = "22222222-2222-4222-8222-222222222222";
    mocks.pickedMedia.mockResolvedValueOnce([
      { id: mediaId, business_id: "business", kind: "image", status: "ready" },
      { id: videoId, business_id: "business", kind: "video", status: "ready" },
    ]);
    const { POST } = await import("@/app/api/creatives/generate/route");
    const response = await POST(request({ businessId: "business", brief: "Installation", format: "story", mediaIds: [mediaId, videoId] }));
    expect(response.status).toBe(415);
    expect(await response.json()).toMatchObject({ code: "MEDIA_KIND_UNSUPPORTED" });
    expect(mocks.readAdPhotos).not.toHaveBeenCalled();
    expect(mocks.admitted.size).toBe(0);
    expect(mocks.adPhotos).not.toHaveBeenCalled();
    expect(mocks.generateVariants).not.toHaveBeenCalled();
  });

  it("refuses a photo that can't be read before admitting a paid batch, so no hold is stranded (#780)", async () => {
    const { MediaError } = await import("@/lib/media/store");
    mocks.pickedMedia.mockResolvedValueOnce([{ id: mediaId, business_id: "business", kind: "image" }]);
    mocks.readAdPhotos.mockRejectedValueOnce(new MediaError(503, "MEDIA_UNAVAILABLE", "Couldn't read the photo. Try again."));
    const { POST } = await import("@/app/api/creatives/generate/route");
    const response = await POST(request({ businessId: "business", brief: "Installation", format: "story", mediaIds: [mediaId] }));
    expect(response.status).toBe(503);
    expect(await response.json()).toMatchObject({ code: "MEDIA_UNAVAILABLE" });
    expect(mocks.admitted.size).toBe(0);
    expect(mocks.adPhotos).not.toHaveBeenCalled();
    expect(mocks.generateVariants).not.toHaveBeenCalled();
  });

  it("writes each ad's words for its library photo, bills the vision call and keeps the signed link out of the receipt (#780)", async () => {
    const row = { id: mediaId, business_id: "business", kind: "image" };
    const notes = { description: "A hand-painted sign on a salon wall.", visibleText: "Haircut ₹149" };
    const read = { row, url: signed, notes: null, bytes: new Uint8Array([1]) };
    mocks.pickedMedia.mockResolvedValueOnce([row]);
    mocks.readAdPhotos.mockResolvedValueOnce([read]);
    mocks.adPhotos.mockImplementationOnce(async (_admin, photos, options) => {
      expect(photos).toEqual([read]);
      options.onAttempt({ provider: "openrouter", model: "google/gemini-3.6-flash", status: "success", latencyMs: 900,
        usage: { promptTokens: 1255, completionTokens: 60, totalTokens: 1315 } }, mediaId);
      return [{ mediaId, url: signed, notes }];
    });
    mocks.generateVariants.mockImplementationOnce(async (params) => {
      expect(params.ownerPhotos).toEqual([signed]);
      expect(params.ownerPhotoNotes).toEqual({ [signed]: notes });
      const photoVariant = { ...variant, ownerPhotoUrl: signed };
      await params.onVariant(photoVariant);
      return [photoVariant];
    });
    const { POST } = await import("@/app/api/creatives/generate/route");
    const response = await POST(request({ businessId: "business", brief: "Installation", format: "story", mediaIds: [mediaId] }));
    expect(response.status).toBe(200);
    expect(mocks.pickedMedia).toHaveBeenCalledWith(expect.anything(), "business", [mediaId]);
    const vision = mocks.persist.mock.calls.flatMap(([events]) => events).filter((event: { metadata?: { task?: string } }) => event.metadata?.task === "media.describe");
    expect(vision).toEqual([expect.objectContaining({ model: "google/gemini-3.6-flash", metadata: expect.objectContaining({ mediaId }) })]);
    const saved = mocks.insert.mock.calls.find(([table]) => table === "creatives")?.[1];
    expect(saved).toMatchObject({ media_asset_id: mediaId });
    expect(JSON.stringify(saved)).not.toContain("signed-secret");
  });

  it("stops before paid generation when saved instructions cannot be loaded", async () => {
    mocks.instructions.mockRejectedValueOnce(new Error("private database detail"));
    const { POST } = await import("@/app/api/creatives/generate/route");
    const response = await POST(request());
    expect(response.status).toBe(502);
    expect(mocks.generateVariants).not.toHaveBeenCalled();
    expect(mocks.insert).not.toHaveBeenCalled();
    expect(await response.text()).not.toContain("private database detail");
  });

  it("stops before paid regeneration when saved instructions cannot be loaded", async () => {
    mocks.instructions.mockRejectedValueOnce(new Error("private database detail"));
    const { POST } = await import("@/app/api/creatives/[id]/regenerate/route");
    const response = await POST(request(), { params: Promise.resolve({ id: "creative" }) });
    expect(response.status).toBe(502);
    expect(mocks.generateOneVariant).not.toHaveBeenCalled();
    expect(mocks.render).not.toHaveBeenCalled();
    expect(await response.text()).not.toContain("private database detail");
  });

  it("stops before paid generation when recent copy cannot be loaded", async () => {
    mocks.recentCopy.mockRejectedValueOnce(new Error("History unavailable"));
    const { POST } = await import("@/app/api/creatives/generate/route");
    expect((await POST(request())).status).toBe(502);
    expect(mocks.generateVariants).not.toHaveBeenCalled();
  });

  it("loads independent context together and composites the in-memory source", async () => {
    let resolveInstructions!: (value: string) => void;
    mocks.instructions.mockReturnValue(new Promise<string>(resolve => { resolveInstructions = resolve; }));
    const { POST } = await import("@/app/api/creatives/generate/route");
    const response = POST(request());
    await vi.waitFor(() => expect(mocks.references).toHaveBeenCalled());
    expect(mocks.generateVariants).not.toHaveBeenCalled();
    resolveInstructions("No discounts");
    expect((await response).status).toBe(200);
    expect(mocks.render).toHaveBeenCalledWith(expect.anything(), "business", expect.any(String), variant.angleId, variant.design, "https://cdn.example/photo.png", variant.imageUrl);
  });

  it("does not expose upstream error bodies from regeneration", async () => {
    mocks.generateOneVariant.mockRejectedValueOnce(new Error("token=private-test-secret and private prompt"));
    const { POST } = await import("@/app/api/creatives/[id]/regenerate/route");
    const response = await POST(request(), { params: Promise.resolve({ id: "creative" }) });
    expect(response.status).toBe(502);
    expect(mocks.generateOneVariant).toHaveBeenCalledOnce();
    expect(mocks.generateOneVariant.mock.calls[0][8]).toContainEqual({ headline: "Previous ad", primary_text: "Previous opening" });
    expect(await response.text()).not.toMatch(/private-test-secret|private prompt/);
  });

  it("does not start two paid regenerations for overlapping requests for one creative", async () => {
    let finish!: (result: typeof variant) => void;
    const pending = new Promise<typeof variant>(resolve => { finish = resolve; });
    mocks.generateOneVariant.mockReturnValue(pending);
    const { POST } = await import("@/app/api/creatives/[id]/regenerate/route");
    const context = { params: Promise.resolve({ id: "creative" }) };
    const first = POST(request(), context);
    const second = POST(request(), context);
    await vi.waitFor(() => expect(mocks.generateOneVariant).toHaveBeenCalled());
    expect((await second).status).toBe(409);
    expect(mocks.generateOneVariant).toHaveBeenCalledOnce();
    finish(variant);
    expect((await first).status).toBe(200);
    expect(mocks.generateOneVariant).toHaveBeenCalledOnce();
  });

  it("releases the admission after a confirmed save or a pre-provider failure", async () => {
    const { POST } = await import("@/app/api/creatives/[id]/regenerate/route");
    const context = { params: Promise.resolve({ id: "creative" }) };
    mocks.instructions.mockRejectedValueOnce(new Error("Saved instructions unavailable"));
    expect((await POST(request(), context)).status).toBe(502);
    expect(mocks.regenerateClaims.size).toBe(0);
    mocks.generateOneVariant.mockResolvedValue(variant);
    expect((await POST(request(), context)).status).toBe(200);
    expect(mocks.regenerateClaims.size).toBe(0);
    expect((await POST(request(), context)).status).toBe(200);
    expect(mocks.generateOneVariant).toHaveBeenCalledTimes(2);
  });

  it("holds an uncertain paid attempt and blocks later paid retries", async () => {
    const { POST } = await import("@/app/api/creatives/[id]/regenerate/route");
    const context = { params: Promise.resolve({ id: "creative" }) };
    mocks.generateOneVariant.mockRejectedValueOnce(new Error("Provider result unknown"));
    expect((await POST(request(), context)).status).toBe(502);
    expect(mocks.regenerateClaims.get("creative")?.state).toBe("unresolved");
    expect((await POST(request(), context)).status).toBe(409);
    expect(mocks.generateOneVariant).toHaveBeenCalledOnce();
  });

  it("holds a fact-check rejection whose spend is unconfirmed or unrecorded (#281)", async () => {
    const { POST } = await import("@/app/api/creatives/[id]/regenerate/route");
    const attempt = (providerFinalStatus: "completed" | "unknown") => ({
      provider: "openrouter", model: "anthropic/claude-haiku-5.5", providerFinalStatus, status: "success" as const,
      usage: { promptTokens: 4285, completionTokens: 2968, totalTokens: 7253 },
    });
    const claim = ["unsupported-commercial-claim: ₹10,000; remove it or cite a supplied positive fact supporting it"];
    for (const [error, recorded] of [
      [new CreativeValidationError(claim, [attempt("completed"), attempt("unknown")]), true],
      [new CreativeValidationError(["Provider attempt could not be confirmed"], [attempt("completed")], "provider"), true],
      [new CreativeValidationError(claim, [attempt("completed"), attempt("completed")]), false],
    ] as const) {
      mocks.regenerateClaims.clear();
      mocks.generateOneVariant.mockRejectedValueOnce(error);
      mocks.persist.mockResolvedValueOnce(recorded);
      const response = await POST(request(), { params: Promise.resolve({ id: "creative" }) });
      expect(response.status).toBe(502);
      expect((await response.json()).error).not.toMatch(/refresh/i);
      expect(mocks.regenerateClaims.get("creative")?.state).toBe("unresolved");
    }
  });

  it("fails closed when the claim or a paid usage receipt cannot be recorded", async () => {
    const { POST } = await import("@/app/api/creatives/[id]/regenerate/route");
    const context = { params: Promise.resolve({ id: "creative" }) };
    mocks.regenerateClaimError = true;
    expect((await POST(request(), context)).status).toBe(503);
    expect(mocks.generateOneVariant).not.toHaveBeenCalled();
    mocks.regenerateClaimError = false;
    mocks.generateOneVariant.mockResolvedValue(variant);
    mocks.persist.mockResolvedValueOnce(false);
    expect((await POST(request(), context)).status).toBe(502);
    expect(mocks.regenerateClaims.get("creative")?.state).toBe("unresolved");
    expect(mocks.render).not.toHaveBeenCalled();
  });

  it("does not expose upstream error bodies from total failures", async () => {
    mocks.generateVariants.mockRejectedValue(new Error("Provider failed with token=private-test-secret and private prompt"));
    const { POST } = await import("@/app/api/creatives/generate/route");
    const response = await POST(request());
    expect(response.status).toBe(502);
    expect(await response.text()).not.toMatch(/private-test-secret|private prompt/);
  });

  it("does not expose upstream error bodies from partial failures", async () => {
    mocks.generateVariants.mockImplementation(async (params) => {
      await params.onVariant(variant);
      await params.onFailure(AD_ANGLES[1], new Error("token=private-test-secret and private prompt"));
    });
    const { POST } = await import("@/app/api/creatives/generate/route");
    const response = await POST(request());
    expect(response.status).toBe(200);
    const body = await response.text();
    expect(body).toContain("failures");
    expect(body).not.toMatch(/private-test-secret|private prompt/);
  });
  it("uses the client generation id as the persisted variant group", async () => {
    const { POST } = await import("@/app/api/creatives/generate/route");
    const response = await POST(request({
      businessId: "business",
      brief: "Installation",
      format: "story",
      generationId: "11111111-1111-4111-8111-111111111111",
    }));
    expect(response.status).toBe(200);
    expect(mocks.insert.mock.calls[0][1]).toMatchObject({
      variant_group: "11111111-1111-4111-8111-111111111111",
    });
    expect(mocks.persist.mock.calls[0][0][0]).toMatchObject({
      generationId: "11111111-1111-4111-8111-111111111111",
    });
  });

  it("does not launch a second paid generation for a repeated identity", async () => {
    const { POST } = await import("@/app/api/creatives/generate/route");
    const payload = { businessId: "business", brief: "Installation", format: "story", generationId: "11111111-1111-4111-8111-111111111111" };
    expect((await POST(request(payload))).status).toBe(200);
    expect((await POST(request(payload))).status).toBe(202);
    expect(mocks.generateVariants).toHaveBeenCalledTimes(1);
  });

  it("#1402: a start while another device's batch makes its first ad returns that batch and pays for nothing", async () => {
    const { POST } = await import("@/app/api/creatives/generate/route");
    mocks.running = "22222222-2222-4222-8222-222222222222";
    const response = await POST(request({ businessId: "business", brief: "Installation", format: "story", generationId: "11111111-1111-4111-8111-111111111111" }));
    expect(response.status).toBe(409);
    expect(await response.json()).toMatchObject({ code: "CREATE_RUNNING", variantGroup: mocks.running, expectedCount: 3 });
    expect(mocks.generateVariants).not.toHaveBeenCalled();
  });

  it("reads tenant-scoped advisory context only after admission, never on replay", async () => {
    mocks.preferenceContext.mockResolvedValue("PAST DECLARED PREFERENCES: tone: warm");
    const { POST } = await import("@/app/api/creatives/generate/route");
    const payload = { businessId: "business", brief: "Write a precise ad", format: "story", generationId: "11111111-1111-4111-8111-111111111111" };
    expect((await POST(request(payload))).status).toBe(200);
    expect(mocks.preferenceContext).toHaveBeenCalledWith("business", "creative", "Write a precise ad\nNo discounts");
    expect(mocks.generateVariants.mock.calls[0][0]).toMatchObject({ advisoryPreferences: "PAST DECLARED PREFERENCES: tone: warm" });
    expect((await POST(request(payload))).status).toBe(202);
    expect(mocks.preferenceContext).toHaveBeenCalledTimes(1);
    expect(mocks.generateVariants).toHaveBeenCalledTimes(1);
  });

  it("keeps claim evidence separate from the derived brief and fences changes under the same ID", async () => {
    const { POST } = await import("@/app/api/creatives/generate/route");
    const payload = { businessId: "business", brief: "Feature our award-winning installers", generationId: "11111111-1111-4111-8111-111111111111" };
    expect((await POST(request(payload))).status).toBe(200);
    expect(mocks.generateVariants.mock.calls[0][0].sourceFacts).toEqual([]);
    expect((await POST(request({ ...payload, sourceFacts: ["Our award-winning installers"] }))).status).toBe(409);
    expect(mocks.generateVariants).toHaveBeenCalledTimes(1);
  });

  it("passes explicit claim evidence into generation and preserves it for regeneration", async () => {
    const sourceFacts = [`${"Our rooftop team works locally. ".repeat(19)}Our award-winning installers`];
    const { POST } = await import("@/app/api/creatives/generate/route");
    expect((await POST(request({ businessId: "business", brief: "Feature our award-winning installers", sourceFacts }))).status).toBe(200);
    expect(mocks.generateVariants.mock.calls[0][0].sourceFacts).toEqual(sourceFacts);
    expect(mocks.insert.mock.calls[0][1].generation.sourceFacts).toEqual(sourceFacts);
    mocks.savedGeneration = { sourceFacts, format: "story" };
    mocks.generateOneVariant.mockResolvedValueOnce(variant);
    const { POST: regenerate } = await import("@/app/api/creatives/[id]/regenerate/route");
    expect((await regenerate(request(), { params: Promise.resolve({ id: "creative" }) })).status).toBe(200);
    expect(mocks.generateOneVariant.mock.calls[0][10]).toEqual(sourceFacts);
  });

  it("rejects oversized evidence without admitting a paid request", async () => {
    const { POST } = await import("@/app/api/creatives/generate/route");
    expect((await POST(request({ businessId: "business", brief: "Rooftop solar", sourceFacts: ["x".repeat(2001)] }))).status).toBe(400);
    expect(mocks.generateVariants).not.toHaveBeenCalled();
    expect(mocks.admitted.size).toBe(0);
  });

  it("omits current-language overrides and fresh-direction memory from paid generation", async () => {
    mocks.preferenceContext.mockImplementation(async (_businessId, _task, requestText: string) =>
      advisoryPreferenceContext([{ category: "language", value: "Usually Hinglish", updated_at: "2026-09-30T00:00:00Z" }], "creative", requestText));
    const { POST } = await import("@/app/api/creatives/generate/route");
    expect((await POST(request({ businessId: "business", brief: "Use English today", format: "story" }))).status).toBe(200);
    expect((await POST(request({ businessId: "business", brief: "Take a fresh direction", format: "story" }))).status).toBe(200);
    expect(mocks.generateVariants.mock.calls.map(([params]) => params.advisoryPreferences)).toEqual(["", ""]);
    expect(mocks.generateVariants).toHaveBeenCalledTimes(2);
  });

  it("omits paused and forgotten notes from the real tenant-scoped read helper", async () => {
    const { preferenceContext } = await vi.importActual<typeof import("@/lib/preferences/store")>("@/lib/preferences/store");
    mocks.preferenceSettings = { enabled: true, epoch: 2 };
    mocks.preferenceNotes = [{ category: "tone", value: "Warm copy", updated_at: "2026-09-30T00:00:00Z", version: 1 }];
    expect(await preferenceContext("business", "creative", "Make an ad")).toContain("Warm copy");
    mocks.preferenceSettings = { enabled: false, epoch: 3 };
    expect(await preferenceContext("business", "creative", "Make an ad")).toBe("");
    mocks.preferenceSettings = { enabled: true, epoch: 4 };
    mocks.preferenceNotes = [];
    expect(await preferenceContext("business", "creative", "Make an ad")).toBe("");
  });

  it("omits unavailable memory without blocking regeneration", async () => {
    mocks.preferenceContext.mockRejectedValueOnce(new Error("Memory unavailable"));
    mocks.generateOneVariant.mockResolvedValueOnce(variant);
    const { POST } = await import("@/app/api/creatives/[id]/regenerate/route");
    const response = await POST(request(), { params: Promise.resolve({ id: "creative" }) });
    expect(response.status).toBe(200);
    expect(mocks.preferenceContext).toHaveBeenCalledWith("business", "creative", "Installation\nNo discounts");
    expect(mocks.generateOneVariant.mock.calls[0][9]).toBe("");
  });

  it("admits just one producer when two handlers race with the same identity", async () => {
    const { POST } = await import("@/app/api/creatives/generate/route");
    const payload = { businessId: "business", brief: "Installation", format: "story", generationId: "11111111-1111-4111-8111-111111111111" };
    const responses = await Promise.all([POST(request(payload)), POST(request(payload))]);
    expect(responses.map(response => response.status).sort()).toEqual([200, 202]);
    expect(mocks.generateVariants).toHaveBeenCalledTimes(1);
  });

  // #3280: the cap lives in the database (one batch per business, tokens held until accounted); the route must honour its answers.
  it("#3280: parallel Creates from one business start one paid batch; the rest follow it", async () => {
    mocks.oneBatch = true;
    const { POST } = await import("@/app/api/creatives/generate/route");
    const ids = ["1", "2", "3", "4"].map((n) => `${n.repeat(8)}-1111-4111-8111-111111111111`);
    const responses = await Promise.all(ids.map((generationId) => POST(request({ businessId: "business", brief: "Installation", format: "story", generationId }))));
    expect(responses.map((response) => response.status).sort()).toEqual([200, 409, 409, 409]);
    expect(mocks.generateVariants).toHaveBeenCalledTimes(1);
    expect(mocks.admitted.size).toBe(1);
    for (const response of responses.filter((r) => r.status === 409)) expect((await response.json()).code).toBe("CREATE_RUNNING");
  });

  it.each([
    ["en", "You've used this month's AI allowance for this business. Ask AdBrain to raise it."],
    ["hi", "इस बिज़नेस के लिए आपने इस महीने की AI सीमा पूरी कर ली है। AdBrain से इसे बढ़ाने को कहें।"],
  ])("#3280: a spent allowance is one sentence in the owner's language (%s) and no paid call starts", async (locale, sentence) => {
    mocks.quotaUsed = true;
    mocks.locale = locale;
    const { POST } = await import("@/app/api/creatives/generate/route");
    const response = await POST(request());
    expect(response.status).toBe(429);
    expect(await response.json()).toEqual({ error: sentence, code: "LLM_MONTHLY_QUOTA_EXCEEDED" });
    expect(mocks.generateVariants).not.toHaveBeenCalled();
    expect(mocks.admitted.size).toBe(0);
  });

  it("#3280: a batch that fails before any paid call keeps no hold, so the next one starts", async () => {
    mocks.oneBatch = true;
    mocks.generateVariants.mockImplementationOnce(async (params: { onFailure: (angle: typeof AD_ANGLES[number], error: Error) => Promise<void> }) => {
      for (const angle of AD_ANGLES.slice(0, 3)) await params.onFailure(angle, new NoLLMKeysError());
    });
    const { POST } = await import("@/app/api/creatives/generate/route");
    const failed = await POST(request({ businessId: "business", brief: "Installation", format: "story", generationId: "11111111-1111-4111-8111-111111111111" }));
    expect(failed.status).toBe(400);
    expect(mocks.progress).toHaveBeenLastCalledWith(expect.objectContaining({ p_complete: true, p_failed: true, p_uncertain: false }));
    mocks.persist.mockClear();
    const next = await POST(request({ businessId: "business", brief: "Installation", format: "story", generationId: "22222222-1111-4111-8111-111111111111" }));
    expect(next.status).toBe(200);
  });

  it("rejects a reused generation identity with a changed brief, count or format", async () => {
    const { POST } = await import("@/app/api/creatives/generate/route");
    const base = { businessId: "business", brief: "Installation", format: "story", generationId: "11111111-1111-4111-8111-111111111111" };
    expect((await POST(request(base))).status).toBe(200);
    for (const change of [{ brief: "Different" }, { count: 2 }, { format: "square" }])
      expect((await POST(request({ ...base, ...change }))).status).toBe(409);
    expect(mocks.generateVariants).toHaveBeenCalledTimes(1);
  });

  it("hides a claimed generation ID from a different owned business", async () => {
    const { POST } = await import("@/app/api/creatives/generate/route");
    const payload = { businessId: "business", brief: "Installation", format: "story", generationId: "11111111-1111-4111-8111-111111111111" };
    expect((await POST(request(payload))).status).toBe(200);
    expect((await POST(request({ ...payload, businessId: "other-business" }))).status).toBe(404);
    expect(mocks.generateVariants).toHaveBeenCalledTimes(1);
  });

  it("retains an unresolved hold after paid work cannot be saved", async () => {
    mocks.saveError = true;
    const { POST } = await import("@/app/api/creatives/generate/route");
    const payload = { businessId: "business", brief: "Installation", format: "story", generationId: "11111111-1111-4111-8111-111111111111" };
    expect((await POST(request(payload))).status).toBe(502);
    expect(mocks.progress.mock.calls.some(([args]) => args.p_uncertain)).toBe(true);
    const replay = await POST(request(payload));
    expect(replay.status).toBe(202);
    await expect(replay.json()).resolves.toMatchObject({ status: "unresolved" });
    expect(mocks.generateVariants).toHaveBeenCalledTimes(1);
  });

  it("keeps a finished ad whose first save failed in transit (#2494, run 41306939001)", async () => {
    mocks.saveFailures = 1;
    const { POST } = await import("@/app/api/creatives/generate/route");
    const response = await POST(request());
    expect(response.status).toBe(200);
    const body = await response.json();
    expect(body.creatives).toHaveLength(1);
    expect(body.failures.map((failure: { angle: string }) => failure.angle)).toEqual([AD_ANGLES[1].name]);
    expect(mocks.insert).toHaveBeenCalledTimes(2);
    expect(mocks.insert.mock.calls[1][1].id).toBe(mocks.insert.mock.calls[0][1].id);
  });

  it("does not release a paid intent when its usage ledger write fails", async () => {
    mocks.persist.mockResolvedValue(false);
    const { POST } = await import("@/app/api/creatives/generate/route");
    expect((await POST(request())).status).toBe(200);
    expect(mocks.progress.mock.calls.some(([args]) => args.p_uncertain)).toBe(true);
  });

  it("holds an unknown provider failure even when no creative was saved", async () => {
    mocks.generateVariants.mockImplementationOnce(async (params: { onFailure: (angle: typeof AD_ANGLES[number], error: Error) => Promise<void> }) => {
      await params.onFailure(AD_ANGLES[0], new Error("Provider timeout"));
    });
    const { POST } = await import("@/app/api/creatives/generate/route");
    const payload = { businessId: "business", brief: "Installation", format: "story", generationId: "11111111-1111-4111-8111-111111111111" };
    expect((await POST(request(payload))).status).toBe(502);
    expect(mocks.progress.mock.calls.some(([args]) => args.p_uncertain && !args.p_failed)).toBe(true);
    const replay = await POST(request(payload));
    expect(replay.status).toBe(202);
    await expect(replay.json()).resolves.toMatchObject({ status: "unresolved" });
    expect(mocks.generateVariants).toHaveBeenCalledTimes(1);
  });

  it("links failed provider attempts to the admitted generation", async () => {
    // Every round fails the same way, including #1123's top-up.
    mocks.generateVariants.mockImplementation(async (params: { onFailure: (angle: typeof AD_ANGLES[number], error: Error) => Promise<void> }) => {
      await params.onFailure(AD_ANGLES[0], new CreativeImageError(new Error("Provider timeout"), [], [{
        provider: "openrouter-image", model: "paid-image", status: "error",
        providerFinalStatus: "unknown", providerRequestId: "upstream-456",
      }]));
    });
    const { POST } = await import("@/app/api/creatives/generate/route");
    const response = await POST(request({ businessId: "business", brief: "Installation", format: "story", generationId: "11111111-1111-4111-8111-111111111111" }));
    expect(response.status).toBe(502);
    expect(mocks.persist).toHaveBeenCalledWith([expect.objectContaining({
      generationId: "11111111-1111-4111-8111-111111111111",
      providerRequestId: "upstream-456",
      providerFinalStatus: "unknown",
      status: "error",
    })]);
    expect(mocks.progress.mock.calls.some(([args]) => args.p_uncertain)).toBe(true);
    expect(mocks.generateVariants).toHaveBeenCalledTimes(2);
  });

  // #1547: a sales visit's missing pictures get one more free try with the words that passed; nobody else does.
  describe("prospect picture retry (#1547)", () => {
    const PROSPECT = { id: "prospect", email: "sales+prospect-nook@adbrain.vanshul.com", email_confirmed_at: "2026-10-01T00:00:00Z" };
    const TEAM = { id: "team", email: "qa@adbrain.vanshul.com", email_confirmed_at: "2026-10-01T00:00:00Z" };
    const concept = { headline: "Kitchens that fit", primary_text: "Modular kitchens in Mohali." } as never;
    // The first pass saves one ad; the other two lose their free pictures after their words passed.
    const firstPass = async (params: { onFailure: (angle: typeof AD_ANGLES[number], error: Error) => Promise<void>; onVariant: (value: typeof variant) => Promise<void> }) => {
      await params.onVariant(variant);
      for (const angle of AD_ANGLES.slice(1, 3)) await params.onFailure(angle, new CreativeImageError(new Error("Free test images are busy"), [], [], concept));
    };

    it("tries each missing picture once more for a +prospect account, reusing its words (no new concept)", async () => {
      mocks.user = PROSPECT;
      mocks.free = true;
      mocks.generateVariants.mockImplementationOnce(firstPass).mockImplementationOnce(async (params: { onVariant: (value: typeof variant) => Promise<void> }) => {
        await params.onVariant({ ...variant, angleId: AD_ANGLES[1].id });
      });
      const { POST } = await import("@/app/api/creatives/generate/route");
      const response = await POST(request());
      expect(response.status).toBe(200);
      expect(mocks.generateVariants).toHaveBeenCalledTimes(2);
      const retry = mocks.generateVariants.mock.calls[1][0];
      expect(retry).toMatchObject({ angleIds: [AD_ANGLES[1].id, AD_ANGLES[2].id], count: 2, ownerPhotos: undefined });
      expect(retry.concepts).toEqual({ [AD_ANGLES[1].id]: concept, [AD_ANGLES[2].id]: concept });
      const body = await response.json();
      expect(body.creatives).toHaveLength(2);
      expect(body.failures).toEqual([expect.objectContaining({ angle: AD_ANGLES[2].name })]);
    });

    it.each([
      ["a customer (paid pictures)", { id: "owner", email: "owner@example.com", email_confirmed_at: "2026-10-01T00:00:00Z" }, false],
      ["a team account on free pictures", TEAM, true],
      ["a +prospect account the paid path serves", PROSPECT, false],
    ])("never retries pictures for %s", async (_who, user, free) => {
      mocks.user = user;
      mocks.free = free;
      mocks.generateVariants.mockImplementationOnce(firstPass).mockImplementation(async () => {});
      const { POST } = await import("@/app/api/creatives/generate/route");
      await POST(request());
      expect(mocks.generateVariants.mock.calls.some(([params]) => params.concepts)).toBe(false);
    });
  });

  it("does not mark a failed angle as whole-request failure before its sibling saves", async () => {
    mocks.generateVariants.mockImplementationOnce(async (params: { onFailure: (angle: typeof AD_ANGLES[number], error: Error) => Promise<void>; onVariant: (value: typeof variant) => Promise<void> }) => {
      await params.onFailure(AD_ANGLES[0], new Error("Provider timeout"));
      await params.onVariant(variant);
    });
    const { POST } = await import("@/app/api/creatives/generate/route");
    const response = await POST(request());
    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toMatchObject({ creatives: [expect.objectContaining({ id: "creative" })] });
    expect(mocks.progress.mock.calls.every(([args]) => !args.p_failed)).toBe(true);
  });

  it("only releases a zero-result hold after a definitive whole-request no-provider failure", async () => {
    mocks.generateVariants.mockRejectedValueOnce(new NoLLMKeysError());
    const { POST } = await import("@/app/api/creatives/generate/route");
    const response = await POST(request());
    expect(response.status).toBe(400);
    expect(mocks.progress).toHaveBeenCalledWith(expect.objectContaining({ p_complete: true, p_failed: true, p_uncertain: false }));
    expect(mocks.insert).not.toHaveBeenCalled();
  });

  it("releases a no-provider batch only after every angle has failed before paid work", async () => {
    mocks.generateVariants.mockImplementationOnce(async (params: { onFailure: (angle: typeof AD_ANGLES[number], error: Error) => Promise<void> }) => {
      for (const angle of AD_ANGLES.slice(0, 3)) await params.onFailure(angle, new NoLLMKeysError());
    });
    const { POST } = await import("@/app/api/creatives/generate/route");
    const response = await POST(request());
    expect(response.status).toBe(400);
    expect(mocks.progress.mock.calls.slice(0, 3).every(([args]) => !args.p_complete && !args.p_failed)).toBe(true);
    expect(mocks.progress).toHaveBeenLastCalledWith(expect.objectContaining({ p_complete: true, p_failed: true, p_uncertain: false }));
    expect(mocks.insert).not.toHaveBeenCalled();
  });

  it("keeps the hold when an angle never reports an outcome", async () => {
    mocks.generateVariants.mockImplementationOnce(async (params: { onFailure: (angle: typeof AD_ANGLES[number], error: Error) => Promise<void>; onVariant: (value: typeof variant) => Promise<void> }) => {
      await params.onFailure(AD_ANGLES[0], new NoLLMKeysError());
      await params.onVariant(variant);
    });
    const { POST } = await import("@/app/api/creatives/generate/route");
    expect((await POST(request())).status).toBe(200);
    expect(mocks.progress.mock.calls.every(([args]) => !args.p_failed)).toBe(true);
    expect(mocks.progress).toHaveBeenLastCalledWith(expect.objectContaining({ p_uncertain: true, p_complete: true }));
  });

  it("settles a partial run whose every angle has known usage (#138)", async () => {
    mocks.generateVariants.mockImplementationOnce(async (params: { onFailure: (angle: typeof AD_ANGLES[number], error: Error) => Promise<void>; onVariant: (value: typeof variant) => Promise<void> }) => {
      // The saved variant is AD_ANGLES[0] ("value"); an angle either saves or fails in a round.
      await params.onFailure(AD_ANGLES[2], new NoLLMKeysError());
      await params.onFailure(AD_ANGLES[1], new CreativeValidationError(["unsupported-commercial-claim"], []));
      await params.onVariant(variant);
    }).mockImplementationOnce(async (params: { onFailure: (angle: typeof AD_ANGLES[number], error: Error) => Promise<void> }) => {
      await params.onFailure(AD_ANGLES[1], new CreativeValidationError(["unsupported-commercial-claim"], []));
    });
    const { POST } = await import("@/app/api/creatives/generate/route");
    expect((await POST(request())).status).toBe(200);
    // #1123: only the refused concept is remade; "no provider" is never retried.
    expect(mocks.generateVariants).toHaveBeenCalledTimes(2);
    expect(mocks.generateVariants.mock.calls[1][0]).toMatchObject({ angleIds: [AD_ANGLES[1].id], count: 1 });
    expect(mocks.progress.mock.calls.some(([args]) => args.p_uncertain)).toBe(false);
    expect(mocks.progress).toHaveBeenLastCalledWith(expect.objectContaining({ p_complete: true, p_uncertain: false, p_failed: false }));
  });

  it("saves completed variants and their receipt while reporting failed siblings", async () => {
    const { POST } = await import("@/app/api/creatives/generate/route");
    const response = await POST(request());
    expect(response.status).toBe(200);
    const data = await response.json();
    expect(data.creatives).toHaveLength(1);
    expect(data.failures).toHaveLength(1);
    expect(mocks.insert.mock.calls[0][1]).toMatchObject({
      image_url: "https://cdn.example/finished.png",
      generation: {
        format: "story",
        concept: { description: "Discuss your installation." },
        image: { model: "paid-image", estimatedCostUsd: null },
      },
    });
    expect(mocks.generateVariants.mock.calls[0][0]).toMatchObject({
      format: "story",
      referenceImages: ["https://example.com/product.png"],
      recentCopy: [{ headline: "Previous ad", primary_text: "Previous opening" }],
    });
  });

  it("does not insert a raw photo when composition fails", async () => {
    mocks.render.mockRejectedValue(new Error("Composition failed"));
    const { POST } = await import("@/app/api/creatives/generate/route");
    expect((await POST(request())).status).toBe(502);
    expect(mocks.insert).not.toHaveBeenCalled();
  });

  it("checks migration availability before paid calls", async () => {
    mocks.schemaError = { code: "42703" };
    const { POST } = await import("@/app/api/creatives/generate/route");
    expect((await POST(request())).status).toBe(503);
    expect(mocks.generateVariants).not.toHaveBeenCalled();
  });

  it("fails closed when quota cannot be verified", async () => {
    mocks.used = null;
    const { POST } = await import("@/app/api/creatives/generate/route");
    expect((await POST(request())).status).toBe(503);
    expect(mocks.generateVariants).not.toHaveBeenCalled();
    expect(mocks.admitted.size).toBe(0);
  });

  it.each([
    { businessId: 12 },
    { businessId: "business", brief: {}, count: 3 },
    { businessId: "business", brief: "x", count: 100 },
  ])("rejects malformed requests before spending", async (body) => {
    const { POST } = await import("@/app/api/creatives/generate/route");
    expect((await POST(request(body))).status).toBe(400);
    expect(mocks.generateVariants).not.toHaveBeenCalled();
  });
});
