import { NextResponse } from "next/server";
import type { SupabaseClient } from "@supabase/supabase-js";
import { apiError } from "@/lib/api";
import type { LLMUsageEvent } from "@/lib/llm/persist";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { adPhotos, describeUsageEvent, pickedMedia, readAdPhotos, type AdPhoto, type ReadPhoto } from "@/lib/media/ad-photos";
import { MediaError, mediaUploadsEnabled } from "@/lib/media/store";
import { MEDIA_VIDEO_MAX_SECONDS } from "@/lib/media/rules";
import { ownerError } from "@/i18n/request-locale";
import type { OwnerErrorKey } from "@/i18n/locale";

/** #1209: the signed-in owner and an untyped client for the media tables (they aren't in lib/types yet), or the error response. */
export async function mediaSession(options: { whenUploadsOff?: boolean } = {}): Promise<{ user: { id: string }; client: SupabaseClient } | NextResponse> {
  if (!options.whenUploadsOff && !mediaUploadsEnabled()) return apiError("Not found", 404);
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return apiError("Unauthorized", 401);
  return { user, client: supabase as unknown as SupabaseClient };
}

const MEDIA_ERROR_KEYS = {
  MEDIA_NOT_FOUND: "mediaNotFound", MEDIA_VIDEO_DISABLED: "mediaVideoDisabled", MEDIA_CHANGED: "mediaChanged",
  MEDIA_FINALIZING: "mediaFinalizing", MEDIA_NOT_UPLOADED: "mediaNotUploaded", MEDIA_RECONCILIATION_REQUIRED: "mediaReconciliation",
  MEDIA_TYPE: "mediaTypeUnsupported", MEDIA_TOO_LARGE: "mediaTooLarge", MEDIA_TOO_SMALL: "mediaTooSmall", MEDIA_TOO_LONG: "mediaTooLong",
  MEDIA_KIND_UNSUPPORTED: "mediaKindUnsupported", MEDIA_VIDEO_PAUSED: "mediaVideoPaused", MEDIA_UNAVAILABLE: "mediaUnavailable",
} as const satisfies Record<string, OwnerErrorKey>;

/** #3391: a media refusal in the owner's language, chosen by its code; `MediaError.message` stays English for logs. */
async function mediaErrorWords(error: MediaError): Promise<string> {
  const { code, values } = error;
  if (code === "MEDIA_QUOTA") return ownerError(values?.kind === "video" ? "mediaQuotaVideos" : "mediaQuotaPhotos", { limit: values?.limit ?? 0 });
  if (code === "MEDIA_IN_USE") return values?.name ? ownerError("mediaInUse", { name: values.name }) : ownerError("mediaInUseUnnamed");
  if (code === "MEDIA_TOO_LONG") return ownerError("mediaTooLong", { max: MEDIA_VIDEO_MAX_SECONDS });
  return ownerError(MEDIA_ERROR_KEYS[code as keyof typeof MEDIA_ERROR_KEYS] ?? "mediaUnavailable");
}

export async function mediaErrorResponse(error: unknown): Promise<NextResponse> {
  if (error instanceof MediaError) return NextResponse.json({ error: await mediaErrorWords(error), code: error.code }, { status: error.status });
  return NextResponse.json({ error: await ownerError("mediaUnavailable"), code: "MEDIA_UNAVAILABLE" }, { status: 503 });
}

/** The owner's business with its category (the rights check needs it, #784); null when it isn't theirs (RLS read). */
export async function ownedBusiness(client: SupabaseClient, businessId: string): Promise<{ id: string; vertical: string | null } | null> {
  const { data } = await client.from("businesses").select("id, vertical").eq("id", businessId).maybeSingle();
  return (data as { id: string; vertical: string | null } | null) ?? null;
}

/** The business is the owner's (RLS read). */
export async function ownsBusiness(client: SupabaseClient, businessId: string): Promise<boolean> {
  const { data } = await client.from("businesses").select("id").eq("id", businessId).maybeSingle();
  return Boolean(data);
}

/**
 * #780: the owner's picked library photos for Create, signed and read, or the error response. Runs before the paid
 * batch is admitted, so a photo that can't be read is refused there instead of stranding a hold.
 */
export async function readPickedPhotos(client: SupabaseClient, businessId: string, ids: readonly string[]): Promise<ReadPhoto[] | NextResponse> {
  if (!mediaUploadsEnabled()) return apiError("Not found", 404);
  try {
    const rows = await pickedMedia(client, businessId, ids);
    if (rows.some((row) => row.kind !== "image")) {
      throw new MediaError(415, "MEDIA_KIND_UNSUPPORTED", "Only photos can be used to create ads.");
    }
    return await readAdPhotos(createAdminClient() as unknown as SupabaseClient, rows);
  } catch (error) {
    if (error instanceof MediaError) return await mediaErrorResponse(error);
    throw error;
  }
}

/** #780: each read photo's notes (one vision call per new photo) and that call's usage rows. Never throws. */
export async function describePickedPhotos(
  admin: SupabaseClient,
  photos: readonly ReadPhoto[],
  context: Pick<LLMUsageEvent, "businessId" | "userId" | "route" | "requestId" | "generationId">,
): Promise<{ photos: AdPhoto[]; events: LLMUsageEvent[] }> {
  const events: LLMUsageEvent[] = [];
  if (!photos.length) return { photos: [], events };
  const described = await adPhotos(admin, photos, { onAttempt: (attempt, mediaId) => events.push(describeUsageEvent(attempt, mediaId, context)) });
  return { photos: described, events };
}
