"use client";

import type { RefObject } from "react";
import { Check, Clock, FileX, ImagePlus, Loader2, RotateCcw, TriangleAlert, X } from "lucide-react";
import { MediaRightsConsent, type MediaConsentValue } from "@/components/media-rights-consent";
import type { MediaT, MediaUploads, UploadItem } from "@/components/media-upload";
import { megabytes } from "@/lib/media/client-upload";
import { MEDIA_MIME_TYPES, MEDIA_VIDEO_MIME_TYPES } from "@/lib/media/rules";

type VideoQuota = { enabled: boolean; used: number; limit: number; maxSeconds: number; maxBytes: number };

export function MediaUploadPanel({
  t, input, choose, uploads, videoEnabled, allowVideo, quotaState, quota, onQuotaRetry,
  consented, consent, onConsentChange, vertical, hasVideo, ready, rightsRequired, needsTick, error, saving, busy,
  progress, onFileChange, onChoose, onNext, onRetry, onRemove,
}: {
  t: MediaT;
  input: RefObject<HTMLInputElement | null>;
  choose: RefObject<HTMLButtonElement | null>;
  uploads: MediaUploads;
  videoEnabled: boolean;
  allowVideo: boolean;
  quotaState: "loading" | "ready" | "unavailable" | "error";
  quota: VideoQuota | null;
  onQuotaRetry: () => void;
  consented: boolean;
  consent: MediaConsentValue;
  onConsentChange: (value: MediaConsentValue) => void;
  vertical: string | null;
  hasVideo: boolean;
  ready: UploadItem[];
  rightsRequired: string;
  needsTick: boolean;
  error: string | null;
  saving: boolean;
  busy: boolean;
  progress: string | null;
  onFileChange: (files: File[], allowVideo: boolean) => void;
  onChoose: () => void;
  onNext: () => void;
  onRetry: (item: UploadItem) => void;
  onRemove: (key: string) => void;
}) {
  const readyVideos = ready.filter((item) => item.prepared?.kind === "video").length;
  return (
    <div className="flex flex-col gap-4 p-4">
      {videoEnabled && <div className="space-y-2 text-sm text-slate-600">
        {quotaState === "ready" && quota && <>
          <p>{t("upload.videoLimits", { used: quota.used, limit: quota.limit, max: megabytes(quota.maxBytes), seconds: quota.maxSeconds })}</p>
          <p>{t("upload.videoQuotaWarning")}</p>
          <p>{t("upload.videoWholeFileRetry")}</p>
        </>}
        {quotaState === "loading" && <p role="status">{t("upload.videoQuotaLoading")}</p>}
        {quotaState === "unavailable" && <p role="alert">{t("upload.videoUnavailable")}</p>}
        {quotaState === "error" && <>
          <p role="alert">{t("upload.videoQuotaError")}</p>
          <button type="button" onClick={onQuotaRetry} className="inline-flex min-h-11 items-center rounded-md px-2 font-medium text-primary hover:bg-primary/5">{t("upload.tryAgain")}</button>
        </>}
      </div>}
      <input ref={input} type="file" multiple accept={[...MEDIA_MIME_TYPES, ...(allowVideo ? MEDIA_VIDEO_MIME_TYPES : [])].join(",")} className="sr-only"
        aria-label={t(allowVideo ? "upload.chooseMedia" : "upload.choose")} onChange={(event) => {
          const files = Array.from(event.target.files ?? []);
          event.target.value = "";
          if (files.length) onFileChange(files, allowVideo);
        }} />
      <button ref={choose} type="button" onClick={onChoose}
        className="inline-flex min-h-11 items-center justify-center gap-2 rounded-md border border-dashed border-slate-300 px-4 text-sm font-medium text-slate-800 hover:bg-slate-50">
        <ImagePlus className="h-4 w-4" aria-hidden="true" /> {t(allowVideo ? "upload.chooseMedia" : "upload.choose")}
      </button>
      {uploads.limitNote && <p className="text-sm text-amber-800">{uploads.limitNote}</p>}
      {!consented && <MediaRightsConsent t={t} vertical={vertical} value={consent} onChange={onConsentChange} hasVideo={hasVideo} />}
      {consented && hasVideo && <p className="text-xs text-slate-500">{t("upload.musicNote")}</p>}
      {uploads.items.length > 0 && <ul aria-label={t(videoEnabled ? "upload.picksMedia" : "upload.picks")} className="divide-y divide-slate-100">
        {uploads.items.map((item) => <ItemLine key={item.key} t={t} item={item} allowVideo={allowVideo} onRetry={() => onRetry(item)} onRemove={() => onRemove(item.key)} />)}
      </ul>}
      {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
      {progress && <p role="status" className="text-sm text-slate-700">{progress} <span className="text-slate-500">{t("upload.keepOpen")}</span></p>}
      {needsTick && ready.length > 0 && <p className="text-sm text-slate-600">{rightsRequired}</p>}
      <button type="button" onClick={onNext} disabled={!ready.length || saving || busy || needsTick}
        className="inline-flex min-h-11 items-center justify-center rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground hover:bg-primary-hover disabled:opacity-50">
        {t(readyVideos ? readyVideos === ready.length ? "upload.addVideos" : "upload.addFiles" : videoEnabled && !ready.length ? "upload.addMedia" : "upload.add", { count: ready.length })}
      </button>
    </div>
  );
}

function ItemLine({ t, item, onRetry, onRemove, allowVideo }: { t: MediaT; item: UploadItem; onRetry: () => void; onRemove: () => void; allowVideo: boolean }) {
  const usableWithLimits = item.status === "ready" && item.prepared?.fit.level === "feed";
  const tone = item.status === "refused" || item.status === "failed" ? "text-red-700" : item.status === "added" ? "text-emerald-700" : usableWithLimits ? "text-amber-800" : "text-slate-600";
  return <li className="grid grid-cols-[44px_minmax(0,1fr)_44px] items-start gap-x-3 py-2">
    {item.thumb && item.prepared ? item.prepared.kind === "video" ? <video src={item.thumb} muted playsInline preload="metadata" aria-hidden="true" className="h-11 w-11 shrink-0 rounded-md bg-slate-100 object-cover" /> : <img src={item.thumb} alt="" className="h-11 w-11 shrink-0 rounded-md bg-slate-100 object-cover" /> : <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-md bg-slate-100" aria-hidden="true">{item.status === "refused" && <FileX className="h-5 w-5 text-slate-500" />}</span>}
    <span className="col-start-2 row-start-1 min-w-0"><span className="flex min-w-0 items-start gap-2"><span className="mt-0.5 shrink-0" aria-hidden="true">
      {item.status === "added" || item.status === "duplicate" ? <Check className="h-4 w-4 text-emerald-600" /> : item.status === "refused" || item.status === "failed" ? <TriangleAlert className="h-4 w-4 text-red-600" /> : usableWithLimits ? <TriangleAlert className="h-4 w-4 text-amber-600" /> : item.status === "ready" ? <Check className="h-4 w-4 text-emerald-600" /> : item.status === "queued" ? <Clock className="h-4 w-4 text-slate-400" /> : <Loader2 className="h-4 w-4 animate-spin text-slate-400" />}
    </span><span className="min-w-0 truncate text-sm font-medium text-slate-900">{item.name}</span></span>
      {item.prepared?.kind === "video" && <span className="block text-xs text-slate-500">{megabytes(item.prepared.bytes)}</span>}
      <span className={`block break-words text-xs ${tone}`}>{item.status === "checking" ? t("upload.checking") : item.status === "queued" ? t("upload.queued") : item.status === "uploading" ? t("upload.uploading") : item.status === "added" ? t("upload.added") : item.message}</span>
      {item.status === "uploading" && <progress aria-label={t("upload.uploading")} className="mt-1 h-1 w-full" />}
    </span>
    {item.status === "failed" && item.prepared && <button type="button" onClick={onRetry} disabled={item.prepared.kind === "video" && !allowVideo} className="col-span-2 col-start-2 row-start-2 inline-flex min-h-11 items-center gap-1 justify-self-start rounded-md px-3 text-sm font-medium text-primary hover:bg-primary/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:opacity-50"><RotateCcw className="h-4 w-4" aria-hidden="true" /> {t("upload.tryAgain")}</button>}
    {item.status !== "queued" && item.status !== "uploading" && <button type="button" onClick={onRemove} aria-label={t("upload.remove", { name: item.name })} className="col-start-3 row-start-1 inline-flex size-11 items-center justify-center rounded-md text-slate-600 hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"><X className="h-4 w-4" aria-hidden="true" /></button>}
  </li>;
}
