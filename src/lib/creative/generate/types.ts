import type { AdDesignSpec } from "@/lib/creative/design";
import type { CreativeConcept } from "@/lib/creative/concept";
import type { ImageAttempt } from "@/lib/imageGen/types";
import type { LLMFailureCode, TokenUsage } from "@/lib/llm";

export interface GeneratedVariant {
  concept: CreativeConcept;
  angleId: string;
  angleName: string;
  headline: string;
  primaryText: string;
  cta: string;
  imageUrl: string;
  imagePrompt: string;
  /** Design spec used to composite the finished poster over `imageUrl`. */
  design: AdDesignSpec;
  llmUsage: {
    provider: string;
    model: string;
    usage: TokenUsage;
    inputChars?: number;
    outputChars?: number;
    latencyMs?: number;
    cacheHit?: boolean;
    providerRequestId?: string;
    providerFinalStatus?: "completed" | "failed" | "unknown";
    status?: "success" | "error";
    failure?: LLMFailureCode;
    validation?: { stage: "provider" | "parse" | "concept"; rules: string[] };
  }[];
  imageUsage: {
    provider: string;
    model: string;
    estimatedCostUsd?: number;
    latencyMs?: number;
    width: number;
    height: number;
    fallbackFrom?: string;
    providerRequestId?: string;
    providerFinalStatus?: "completed" | "failed" | "unknown";
  };
  imageAttempts?: ImageAttempt[];
  /** Set when the image is the business's own uploaded photo (#195), not a generated one. */
  ownerPhotoUrl?: string;
}

export const OWNER_PHOTO_PROVIDER = "owner-photo";

/** `ready` fires only after `onVariant` has saved the ad; `fixing` starts the one repair attempt. */
export type CreateProgressStage = "queued" | "writing" | "checking" | "fixing" | "image" | "ready" | "failed";

export interface CreateProgressEvent {
  angleId: string;
  angleName: string;
  stage: CreateProgressStage;
  at: number;
  /** #1542: this ad's picture fell back to the slower free provider (the paid key is out). */
  slowPictures?: true;
}
