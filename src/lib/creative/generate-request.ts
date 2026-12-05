import { z } from "zod";
import { MAX_AD_PHOTOS } from "@/lib/media/ad-photos";
import { graphemeCount, nfc } from "@/lib/text/graphemes";

/** #3298: limits count what the owner sees (graphemes, not UTF-16 units); the stored text is NFC. */
const owned = (max: number) => z.string().trim().min(1).refine((value) => graphemeCount(value) <= max, `At most ${max} characters.`).transform(nfc);

/** POST /api/creatives/generate's body. */
export const generateRequestSchema = z
  .object({
    businessId: z.string().trim().min(1),
    brief: owned(2000),
    count: z.number().int().min(1).max(6).default(3),
    generationId: z.string().uuid().optional(),
    language: z.string().optional(),
    sourceFacts: z.array(owned(2000)).max(12)
      .refine((facts) => facts.join("").length <= 6000).default([]),
    format: z
      .enum(["portrait", "square", "story", "landscape"])
      .default("portrait"),
    // #780: photos picked from the owner's library, one per ad (ads 1-3), in place of Brand photos.
    mediaIds: z.array(z.string().uuid()).min(1).max(MAX_AD_PHOTOS).optional(),
  });
