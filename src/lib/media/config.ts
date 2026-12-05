import { getEnv } from "@/lib/env";
import { mediaPilotEnabled } from "@/lib/media/pilot";

/** Owners' own photos (#1209, #748): the flag for `/api/media/*` and the library. */
export function mediaUploadsEnabled(): boolean {
  return getEnv().MEDIA_UPLOADS_ENABLED;
}

/** #748 (#2653 = A): videos need their own flag on top of uploads (the bucket must take MP4/MOV first). */
export function mediaVideoEnabled(): boolean {
  const env = getEnv();
  return env.MEDIA_UPLOADS_ENABLED && env.MEDIA_VIDEO_ENABLED;
}

export function mediaVideosEnabledFor(authorizedBusinessId: string): boolean {
  return mediaVideoEnabled() && mediaPilotEnabled(authorizedBusinessId);
}
