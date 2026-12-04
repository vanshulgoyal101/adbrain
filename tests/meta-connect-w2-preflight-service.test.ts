import { describe, expect, it, vi } from "vitest";
import { REVIEW_WARNINGS } from "@/lib/campaign/plan-check";
import { prepareCampaignReview, type PreflightLoaders } from "@/lib/campaign/preflight-service";
import type { DraftRecord } from "@/lib/campaign/draft-store";

const actor = {
  businessId: "b123b123-b123-4123-8123-b123b123b123",
  userId: "u123u123-u123-4123-8123-u123u123u123",
};
const draft: DraftRecord = {
  id: "d123d123-d123-4123-8123-d123d123d123",
  businessId: actor.businessId,
  ownerId: actor.userId,
  version: 2,
  input: {
    businessId: actor.businessId,
    name: "Local leads",
    goal: "Generate leads",
    mode: "manual",
    creativeIds: ["c123c123-c123-4123-8123-c123c123c123"],
    dailyBudgetRupees: 500,
    leadFormId: "form-1",
    targeting: { age: { mode: "manual", min: 18, max: 65 }, audience: { interestNames: ["Solar energy"], rationale: "Test solar interest." } },
    abTest: false,
  },
  expiresAt: "2026-09-14T10:00:00.000Z",
  createdAt: "2026-09-07T10:00:00.000Z",
  updatedAt: "2026-09-07T10:00:00.000Z",
};

function loaders(overrides: Partial<PreflightLoaders> = {}): PreflightLoaders {
  return {
    findDraft: async () => draft,
    isMediaPilot: () => false,
    findCreatives: async () => [{
      id: draft.input.creativeIds[0],
      businessId: actor.businessId,
      approved: true,
      imageUrl: "https://example.com/ad.png",
      headline: "Local help",
    }],
    findForm: async () => ({ id: "form-1", businessId: actor.businessId, active: true }),
    getConnection: async () => ({
      generation: 4,
      selected: {
        metaBusinessId: null,
        adAccountId: "act_1",
        accountName: "Account",
        pageId: "page_1",
        pageName: "Page",
        currency: "INR",
        timezoneName: "Asia/Kolkata",
      },
      canCreatePaused: true,
    }),
    resolveGeo: async () => ({ resolvedAreaLabel: "Jaipur", unresolvedNames: [], explicitlyNationwide: false, audienceInterests: [{ id: "12345", name: "Solar energy" }] }),
    hash: () => "a".repeat(64),
    ...overrides,
  };
}

describe("campaign preflight orchestration", () => {
  it("checks the ad wording against the business's own industry (#739)", async () => {
    const result = await prepareCampaignReview(loaders({
      findVertical: async () => "chiropractic clinic",
      findCreatives: async () => [{ ...(await loaders().findCreatives(actor.businessId, draft.input.creativeIds))[0], headline: "Cures back pain" }],
    }), { actor, draftId: draft.id, requestedDraftVersion: draft.version, now: "2026-09-08T10:00:00.000Z" });
    expect(result.kind === "review" && result.review.blockers.map((item) => item.reason)).toContain("REVIEW_AD_POLICY");
  });

  it("rechecks owner-written copy against current Brand facts before returning Review (#780)", async () => {
    const creative = (await loaders().findCreatives(actor.businessId, draft.input.creativeIds))[0];
    const findOwnWordsContext = vi.fn(async () => ({ brandFacts: ["₹499 bridal package"], vertical: "bridal salon" }));
    const result = await prepareCampaignReview({
      ...loaders({
        findCreatives: async () => [{
          ...creative,
          ownWords: true,
          headline: "₹4,999 bridal package",
          primaryText: "Book a consultation.",
          description: "",
        }],
      }),
      findOwnWordsContext,
    }, { actor, draftId: draft.id, requestedDraftVersion: draft.version, now: "2026-09-08T10:00:00.000Z" });

    expect(findOwnWordsContext).toHaveBeenCalledWith(actor);
    expect(result.kind === "review" && result.review.blockers.map((item) => item.reason)).toContain("REVIEW_AD_POLICY");
  });

  it("does not return a passing Review when current Brand facts cannot be read for own words", async () => {
    const creative = (await loaders().findCreatives(actor.businessId, draft.input.creativeIds))[0];
    const findOwnWordsContext = vi.fn(async () => { throw new Error("Brand facts could not be checked."); });
    const review = prepareCampaignReview({
      ...loaders({ findCreatives: async () => [{ ...creative, ownWords: true }] }),
      findOwnWordsContext,
    }, { actor, draftId: draft.id, requestedDraftVersion: draft.version, now: "2026-09-08T10:00:00.000Z" });

    await expect(review).rejects.toThrow("Brand facts could not be checked.");
    expect(findOwnWordsContext).toHaveBeenCalledWith(actor);
  });

  it("blocks an ad with the owner's own photo until they confirm their rights, and asks only then (#784)", async () => {
    const now = "2026-09-08T10:00:00.000Z";
    const own = async () => [{ ...(await loaders().findCreatives(actor.businessId, draft.input.creativeIds))[0], ownMedia: true }];
    const reasons = (result: Awaited<ReturnType<typeof prepareCampaignReview>>) => result.kind === "review" ? result.review.blockers.map((item) => item.reason) : [];
    const asked = vi.fn(async () => false);
    expect(reasons(await prepareCampaignReview(loaders({ findCreatives: own, findMediaConsent: asked }), { actor, draftId: draft.id, requestedDraftVersion: draft.version, now }))).toContain("REVIEW_MEDIA_RIGHTS");
    expect(reasons(await prepareCampaignReview(loaders({ findCreatives: own, findMediaConsent: async () => true }), { actor, draftId: draft.id, requestedDraftVersion: draft.version, now }))).not.toContain("REVIEW_MEDIA_RIGHTS");
    // No rights loader at all must not read as "no photos to check".
    expect(reasons(await prepareCampaignReview(loaders({ findCreatives: own, findMediaConsent: undefined }), { actor, draftId: draft.id, requestedDraftVersion: draft.version, now }))).toContain("REVIEW_MEDIA_RIGHTS");
    await expect(prepareCampaignReview(loaders({ findCreatives: own, findMediaConsent: async () => { throw new Error("Media consent could not be checked."); } }), { actor, draftId: draft.id, requestedDraftVersion: draft.version, now })).rejects.toThrow("could not be checked");
    asked.mockClear();
    expect(reasons(await prepareCampaignReview(loaders({ findMediaConsent: asked }), { actor, draftId: draft.id, requestedDraftVersion: draft.version, now }))).not.toContain("REVIEW_MEDIA_RIGHTS");
    expect(asked).not.toHaveBeenCalled();
  });

  it("gives Review the business's own cost per result for this kind of campaign (#419 2b)", async () => {
    const asked: string[] = [];
    const result = await prepareCampaignReview(loaders({
      findCostPerResult: async (_actor, destination) => { asked.push(destination); return 1000; },
    }), { actor, draftId: draft.id, requestedDraftVersion: draft.version, now: "2026-09-08T10:00:00.000Z" });
    expect(asked).toEqual([draft.input.destination ?? "instant_form"]);
    expect(result.kind === "review" && result.review.planWarnings).toContain(REVIEW_WARNINGS.budget);
  });

  it("still reviews the plan when the cost per result can't be read, without a budget warning (#419 2b)", async () => {
    const result = await prepareCampaignReview(loaders({ findCostPerResult: async () => { throw new Error("results unavailable"); } }),
      { actor, draftId: draft.id, requestedDraftVersion: draft.version, now: "2026-09-08T10:00:00.000Z" });
    expect(result.kind).toBe("review");
    expect(result.kind === "review" && (result.review.planWarnings ?? [])).not.toContain(REVIEW_WARNINGS.budget);
  });

  it("does not load forms for WhatsApp, even when an old form ID remains", async () => {
    const result = await prepareCampaignReview(loaders({
      findDraft: async () => ({ ...draft, input: { ...draft.input, destination: "whatsapp" } }),
      findForm: async () => { throw new Error("WhatsApp must not load forms"); },
      findWhatsAppNumber: async () => ({ number: "+919876543210", source: "page" }),
    }), { actor, draftId: draft.id, requestedDraftVersion: 2, now: "2026-09-07T10:00:00.000Z" });
    expect(result).toMatchObject({ kind: "review", review: { canCreatePaused: true, planHash: "a".repeat(64), destination: "whatsapp", whatsappNumber: "+919876543210" } });
  });

  it("verifies the draft's own WhatsApp button number when one is chosen (#157)", async () => {
    const find = vi.fn(async (_actor: unknown, requested?: string) => requested ? { number: requested, source: "business" as const } : null);
    const result = await prepareCampaignReview(loaders({
      findDraft: async () => ({ ...draft, input: { ...draft.input, destination: "whatsapp", whatsappNumber: "+919999994842" } }),
      findWhatsAppNumber: find,
    }), { actor, draftId: draft.id, requestedDraftVersion: 2, now: "2026-09-07T10:00:00.000Z" });
    expect(find).toHaveBeenCalledWith(actor, "+919999994842", undefined, undefined);
    expect(result).toMatchObject({ kind: "review", review: { canCreatePaused: true, whatsappNumber: "+919999994842", whatsappNumberSource: "business" } });
  });

  it("passes the explicitly selected WhatsApp source to the real review loader", async () => {
    const find = vi.fn(async () => ({ number: "+919876543210", source: "page" as const }));
    await prepareCampaignReview(loaders({
      findDraft: async () => ({ ...draft, input: {
        ...draft.input, destination: "whatsapp", whatsappNumber: "+91 ••••• 3210", whatsappNumberSource: "page", whatsappNumberChoiceId: "a".repeat(64),
      } }),
      findWhatsAppNumber: find,
    }), { actor, draftId: draft.id, requestedDraftVersion: 2, now: "2026-09-07T10:00:00.000Z" });
    expect(find).toHaveBeenCalledWith(actor, "+91 ••••• 3210", "page", "a".repeat(64));
  });

  it("loads exact owned inputs and returns a reviewed plan", async () => {
    const calls: string[] = [];
    const result = await prepareCampaignReview({
      ...loaders(),
      findDraft: async (...args) => {
        calls.push(`draft:${args[1]}`);
        return draft;
      },
      findCreatives: async (businessId, ids) => {
        calls.push(`creatives:${businessId}:${ids.join(",")}`);
        return loaders().findCreatives(businessId, ids);
      },
      findForm: async (businessId, formId) => {
        calls.push(`form:${businessId}:${formId}`);
        return loaders().findForm(businessId, formId);
      },
      getConnection: async (currentActor) => {
        calls.push(`connection:${currentActor.businessId}`);
        return loaders().getConnection(currentActor);
      },
      resolveGeo: async (currentActor) => {
        calls.push(`geo:${currentActor.businessId}`);
        return loaders().resolveGeo(currentActor, draft);
      },
    }, { actor, draftId: draft.id, requestedDraftVersion: 2, now: "2026-09-07T10:00:00.000Z" });

    expect(result.kind).toBe("review");
    if (result.kind !== "review") throw new Error("expected review");
    expect(result.review.canCreatePaused).toBe(true);
    expect(calls).toEqual([
      `draft:${draft.id}`,
      `connection:${actor.businessId}`,
      `creatives:${actor.businessId}:${draft.input.creativeIds[0]}`,
      `form:${actor.businessId}:form-1`,
      `geo:${actor.businessId}`,
    ]);
  });

  it("returns stale before any provider-dependent loader runs", async () => {
    let providerLoads = 0;
    const result = await prepareCampaignReview(loaders({
      getConnection: async () => {
        providerLoads += 1;
        return null;
      },
      findCreatives: async () => {
        providerLoads += 1;
        return [];
      },
      findForm: async () => {
        providerLoads += 1;
        return null;
      },
      resolveGeo: async () => {
        providerLoads += 1;
        return { resolvedAreaLabel: null, unresolvedNames: [], explicitlyNationwide: false };
      },
    }), { actor, draftId: draft.id, requestedDraftVersion: 1, now: "2026-09-07T10:00:00.000Z" });

    expect(result).toEqual({ kind: "stale", draftVersion: 2 });
    expect(providerLoads).toBe(0);
  });

  it("rejects a draft owned by another actor before provider access", async () => {
    let providerLoads = 0;
    const result = await prepareCampaignReview(loaders({
      findDraft: async () => ({ ...draft, ownerId: "other-user" }),
      getConnection: async () => {
        providerLoads += 1;
        return null;
      },
    }), { actor, draftId: draft.id, requestedDraftVersion: 2, now: "2026-09-07T10:00:00.000Z" });

    expect(result).toEqual({ kind: "forbidden" });
    expect(providerLoads).toBe(0);
  });

  it("treats an expired owned draft as unavailable before provider access", async () => {
    let providerLoads = 0;
    const result = await prepareCampaignReview(loaders({
      findDraft: async () => ({ ...draft, expiresAt: "2026-09-07T09:59:59.999Z" }),
      getConnection: async () => {
        providerLoads += 1;
        return null;
      },
    }), { actor, draftId: draft.id, requestedDraftVersion: 2, now: "2026-09-07T10:00:00.000Z" });

    expect(result).toEqual({ kind: "not_found" });
    expect(providerLoads).toBe(0);
  });
});