import { z } from "zod";
import { META_CTAS, type AdAngle, type BrandContext } from "@/lib/templates/ads";
import type { AdFormat } from "@/lib/creative/design";
import type { OwnerPhotoFields } from "./owner-photos";

export const creativeConceptSchema = z.object({
  headline: z.string().trim().min(1).max(40),
  primary_text: z.string().trim().min(1).max(900),
  description: z.string().trim().min(1).max(100),
  cta: z.enum(META_CTAS),
  // Internal note, never ad copy; the prompt asks for 600 so slight overruns aren't discarded.
  rationale: z.string().trim().min(1).max(1_200),
  visual: z.object({
    medium: z.string().trim().min(1).max(120),
    direction: z.string().trim().min(20).max(2400),
    textPlacement: z.enum(["top", "center", "bottom"]),
  }),
  supportingText: z.string().trim().max(64).nullable(),
  sourceQuotes: z.array(z.string().trim().min(1).max(500)).min(1).max(8),
});

export type CreativeConcept = z.infer<typeof creativeConceptSchema>;

export interface ConceptInput extends OwnerPhotoFields {
  brand: BrandContext;
  brief: string;
  angle: AdAngle;
  instructions?: string;
  language?: string;
  format?: AdFormat;
  referenceImages?: string[];
  recentCopy?: { headline: string; primary_text: string }[];
  advisoryPreferences?: string;
  sourceFacts?: string[];
}
