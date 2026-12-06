export class MediaError extends Error {
  constructor(public status: number, public code: string, message: string, public values?: Record<string, string | number>) {
    super(message);
    this.name = "MediaError";
  }
}

/** #2653: the database's global video budget (20261105_media_video_reclaim.sql) is full; photos still work. */
export function videoPausedError(): MediaError {
  return new MediaError(503, "MEDIA_VIDEO_PAUSED", "Video uploads are paused. Please use photos instead.");
}

export function videoBusyError(): MediaError {
  return new MediaError(409, "MEDIA_FINALIZING", "This video can't finish yet. Try again later or use a photo.");
}

export function videoLifecycleError(error: { message: string } | null): MediaError {
  if (error?.message === "MEDIA_VIDEO_BUDGET" || error?.message === "MEDIA_VIDEO_STORAGE_UNKNOWN" || error?.message === "MEDIA_VIDEO_BUCKET_UNSAFE") return videoPausedError();
  if (error?.message === "MEDIA_VIDEO_BUSY") return videoBusyError();
  return new MediaError(503, "MEDIA_UNAVAILABLE", "Couldn't save the video. Try again.");
}
