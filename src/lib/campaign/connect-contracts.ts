import { SUPPORTED_AD_ACCOUNT_CURRENCIES } from "@/lib/meta-shared/ad-account-money";
import { z } from "zod";
import {
  blockerSchema,
  selectedAssetsSchema,
  type Blocker,
  type SelectedAssets,
} from "@/lib/meta/connect-contracts";
import { maskedWhatsAppNumberPattern } from "@/lib/meta-shared/whatsapp-status-shared";
import { whatsappTemplateSchema } from "@/lib/campaign/whatsapp-template";
import type { WebsiteGoal } from "@/lib/types/campaign";

const uuid = z.string().uuid();
const isoDate = z.string().datetime({ offset: true });
const boundedText = (max: number) => z.string().trim().min(1).max(max);
const moneyRupees = z.number().finite().int().nonnegative().max(10_000_000);
const safeVersion = z.number().int().nonnegative().safe();
const metaId = z.string().trim().min(1).max(128);

const targetingItemSchema = z.object({
  key: metaId,
  name: z.string().trim().max(200),
  type: z.enum(["city", "region", "country"]),
  radiusKm: z.number().finite().int().min(5).max(80).optional(),
});

export const targetingInputSchema = z
  .object({
    gender: z.enum(["all", "men", "women"]).optional(),
    location: z
      .object({
        mode: z.enum(["ai", "manual"]).optional(),
        cityScope: z.enum(["city_only", "radius"]).optional(),
        included: z.array(targetingItemSchema).max(50).optional(),
        excluded: z.array(targetingItemSchema).max(50).optional(),
        includedNames: z.array(boundedText(200)).max(50).optional(),
        excludedNames: z.array(boundedText(200)).max(50).optional(),
        radiusKm: z.number().finite().int().min(5).max(80).optional(),
      })
      .optional(),
    age: z
      .object({
        mode: z.enum(["ai", "manual"]).optional(),
        min: z.number().finite().int().min(18).max(65).optional(),
        max: z.number().finite().int().min(18).max(65).optional(),
      })
      .optional(),
    audience: z.object({
      interestNames: z.array(boundedText(100)).max(5),
      rationale: boundedText(2_000),
    }).strict().optional(),
  })
  .strict();

export type TargetingInputDTO = z.infer<typeof targetingInputSchema>;

export const websiteGoalSchema = z.enum(["visits", "leads", "sales"] satisfies WebsiteGoal[]);
export const whatsappNumberSchema = z.union([z.string().regex(/^\+[1-9]\d{6,14}$/), z.string().regex(maskedWhatsAppNumberPattern)]);
export const whatsappNumberSourceSchema = z.enum(["page", "business"]);
export const whatsappNumberChoiceIdSchema = z.string().regex(/^[a-f0-9]{64}$/);
const validWebsiteGoal = (value: { destination?: string; websiteGoal?: WebsiteGoal }) =>
  value.websiteGoal === undefined || value.destination === "website";

export const draftInputSchema = z
  .object({
    businessId: uuid,
    name: boundedText(120),
    goal: boundedText(2_000),
    mode: z.enum(["manual", "guided"]),
    creativeIds: z.array(uuid).max(50),
    dailyBudgetRupees: moneyRupees,
    leadFormId: metaId.nullable(),
    /** #2599: "website" opens the advertiser's own site; Review checks it is reachable before launch. */
    destination: z.enum(["instant_form", "whatsapp", "website"]).optional(),
    /** #2710: absent means visits; conversion goals remain closed at Review until their launch gates exist. */
    websiteGoal: websiteGoalSchema.optional(),
    /** WhatsApp button number when it differs from the Page's, in full or masked as AdBrain shows it ("+91 ••••• 4842"); verified against Meta at review. */
    whatsappNumber: whatsappNumberSchema.optional(),
    /** The owner's explicit choice; legacy masked drafts require a new selection. */
    whatsappNumberSource: whatsappNumberSourceSchema.optional(),
    /** A business-scoped identifier for the exact number shown as a mask. */
    whatsappNumberChoiceId: whatsappNumberChoiceIdSchema.optional(),
    /** #493: the language of the WhatsApp message the customer sends; "ad" (default) follows the ads. */
    whatsappLanguage: z.enum(["ad", "en", "hi", "hinglish", "pa"]).optional(),
    /** #840: this campaign's own WhatsApp message ("Edit for this campaign"); it wins over the saved one. */
    whatsappMessage: whatsappTemplateSchema.optional(),
    targeting: targetingInputSchema,
    abTest: z.boolean(),
    /** #2273 (#680 placement test): leave Facebook Reels out. Internal-only control; absent means automatic. */
    excludeFacebookReels: z.boolean().optional(),
    /** #2974: internal pilot choice; server flag also gates the Meta opt-in. */
    animateImage: z.boolean().optional(),
  })
  .strict()
  .refine(validWebsiteGoal, { message: "Website goals require the website destination.", path: ["websiteGoal"] })
  .refine((value) => !value.whatsappNumberSource || (value.destination === "whatsapp" && value.whatsappNumber), {
    message: "A WhatsApp number source requires a WhatsApp number.", path: ["whatsappNumberSource"],
  })
  .refine((value) => !value.whatsappNumberChoiceId || (value.whatsappNumber && value.whatsappNumberSource), {
    message: "A WhatsApp choice requires its number and source.", path: ["whatsappNumberChoiceId"],
  });
export type DraftInput = z.infer<typeof draftInputSchema>;

export const draftDtoSchema = z.object({
  draftId: uuid,
  version: safeVersion,
  expiresAt: isoDate,
  input: draftInputSchema,
});
export type DraftDTO = z.infer<typeof draftDtoSchema>;

export const draftUpdateRequestSchema = z.object({
  expectedVersion: safeVersion,
  input: draftInputSchema,
}).strict();
export type DraftUpdateRequest = z.infer<typeof draftUpdateRequestSchema>;

export const preflightRequestSchema = z.object({
  businessId: uuid,
  draftId: uuid,
  draftVersion: safeVersion,
}).strict();
export type PreflightRequest = z.infer<typeof preflightRequestSchema>;

const resolvedGeoSchema = z.object({
  countries: z.array(boundedText(128)).max(250).optional(),
  regions: z.array(z.object({ key: metaId })).max(250).optional(),
  cities: z.array(z.object({ key: metaId, radius: z.number().finite().optional(), distance_unit: z.string().max(20).optional() })).max(250).optional(),
});

export const reviewDtoSchema = z.object({
  draftId: uuid,
  draftVersion: safeVersion,
  connectionGeneration: safeVersion,
  canCreatePaused: z.boolean(),
  blockers: z.array(blockerSchema).max(20),
  planHash: z.string().regex(/^[a-f0-9]{64}$/).nullable(),
  creativeHash: z.string().regex(/^[a-f0-9]{64}$/).optional(),
  /** Pilot eligibility is generated by Review, never accepted in a create request. */
  mediaPilot: z.literal(true).optional(),
  destination: z.enum(["instant_form", "whatsapp", "website"]).optional(),
  websiteGoal: websiteGoalSchema.optional(),
  /** #2714: the Brand's tracking a signup or sales goal was reviewed with; launch optimises for this one only. */
  pixelId: z.string().regex(/^\d{1,32}$/).optional(),
  whatsappNumber: z.string().regex(/^\+[1-9]\d{6,14}$/).nullable().optional(),
  whatsappNumberSource: whatsappNumberSourceSchema.optional(),
  /** #2599: a website ad's link exactly as Review opened and hashed it; launch sends this, never a fresh Brand read. */
  websiteUrl: z.string().url().max(2_000).nullable().optional(),
  currency: z.enum(SUPPORTED_AD_ACCOUNT_CURRENCIES),
  perAdSetDailyBudgetRupees: moneyRupees,
  adSetCount: z.number().int().positive().max(50),
  totalDailyBudgetRupees: moneyRupees,
  resolvedAreaLabel: z.string().max(500).nullable(),
  resolvedLocation: resolvedGeoSchema.optional(),
  resolvedExcludedLocation: resolvedGeoSchema.optional(),
  audienceInterests: z.array(z.object({ id: z.string().regex(/^\d+$/), name: boundedText(200) })).max(5).optional(),
  selected: selectedAssetsSchema.nullable(),
  /** #741: where the ads won't show (launch applies the same exclusions); display only, not in the plan hash. */
  serviceArea: z.object({
    excludedCities: z.array(boundedText(100)).max(50),
    keptStates: z.array(boundedText(100)).max(36),
    excludedStateCount: z.number().int().nonnegative().max(36),
  }).optional(),
  /** #840/#2452: what the WhatsApp ad will send, as launch sends it. Every message, suggested too, is in the plan hash. */
  whatsappMessage: z.object({
    source: z.enum(["edited", "saved", "suggested"]),
    greeting: z.string().max(1_000),
    autofill: z.string().max(1_000),
    callButton: z.boolean().optional(),
    iceBreakers: z.array(z.string().max(100)).max(3).optional(),
    language: z.enum(["en", "hi", "hinglish", "pa"]).nullable(),
  }).optional(),
  /** #419 2(b): non-blocking notes from Meta's new-advertiser guidance; never part of the plan hash. */
  planWarnings: z.array(boundedText(200)).max(5).optional(),
}).refine(validWebsiteGoal, { message: "Website goals require the website destination.", path: ["websiteGoal"] });
export type ReviewDTO = z.infer<typeof reviewDtoSchema>;

export const operationDtoSchema = z.object({
  operationId: uuid,
  businessId: uuid,
  state: z.enum(["pending", "running", "succeeded", "failed", "needs_reconciliation"]),
  campaignId: uuid.nullable(),
  blockers: z.array(blockerSchema).max(20),
});
export type OperationDTO = z.infer<typeof operationDtoSchema>;

export const createCampaignRequestSchema = z.object({
  businessId: uuid,
  draftId: uuid,
  draftVersion: safeVersion,
  planHash: z.string().regex(/^[a-f0-9]{64}$/),
  connectionGeneration: safeVersion,
  idempotencyKey: z.string().trim().min(8).max(200),
});
export type CreateCampaignRequest = z.infer<typeof createCampaignRequestSchema>;

export const planRequestSchema = z
  .object({
    goal: boundedText(2_000),
    answers: z
      .union([
        z.string().max(10_000),
        z.array(
          z.object({
            question: boundedText(500),
            answer: boundedText(1_000),
          }).strict(),
        ).max(50),
      ])
      .optional(),
  })
  .strict();
export type PlanRequest = z.infer<typeof planRequestSchema>;

const activationConfirmationSchema = z.object({
  status: z.literal("active"),
  confirmationDigest: z.string().regex(/^[a-f0-9]{64}$/),
  connectionGeneration: safeVersion,
  capDays: z.number().int().min(1).max(7).optional(),
}).strict();

const pauseSchema = z.object({ status: z.literal("paused") }).strict();

export const campaignActivationPatchSchema = z.discriminatedUnion("status", [
  pauseSchema,
  activationConfirmationSchema,
]);
export type CampaignActivationPatch = z.infer<typeof campaignActivationPatchSchema>;

export type CampaignBlocker = Blocker;
export type CampaignSelectedAssets = SelectedAssets;