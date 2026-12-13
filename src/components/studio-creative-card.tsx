"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { CheckCircle2, Eye, ImageIcon, Pencil, RefreshCw, RotateCcw, Trash2 } from "lucide-react";
import { useNotices, useNoticeGroup } from "@/i18n/notices";
import { PictureSourceBadge } from "@/components/picture-source-badge";
import type { AppLocale } from "@/i18n/locale";
import { useConfirm } from "@/components/ui/confirm-dialog";
import { deleteCreative, setCreativeStatus } from "@/app/(app)/studio/actions";
import { Status } from "@/components/ui/status";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Spinner } from "@/components/ui/spinner";
import type { Business, Creative } from "@/lib/types";
import { creativeThumbnailUrl } from "@/lib/creative/thumbnail";
import { GenerationDetails } from "@/components/generation-details";
import { CopyEditNotice, CreativeEditor, UnsavedPreviewBadge, sameAdText, savedAdText, type AdText, type CopyEditNotes } from "@/components/creative-copy-editor";
import { ShareCreativeButton } from "@/components/share-creative-button";
import { LivePicture, type PicturePreview } from "@/components/live-picture";

export function CreativeCard({
  business,
  locale = "en",
  showInternals = false,
  sample = false,
  onImageSettled,
  creative,
  onChange,
  onDelete,
  onPreview,
}: {
  business: Business;
  locale?: AppLocale;
  showInternals?: boolean;
  sample?: boolean;
  onImageSettled?: () => void;
  creative: Creative;
  onChange: (c: Creative) => void;
  onDelete: (id: string) => void;
  onPreview: () => void;
}) {
  const tx = useNoticeGroup("studioTexts");
  const tn = useNotices();
  const [pending, startTransition] = useTransition();
  const [regenerating, setRegenerating] = useState(false);
  const [confirmingRegen, setConfirmingRegen] = useState(false);
  const [editing, setEditing] = useState(false);
  const editButton = useRef<HTMLButtonElement>(null);
  const wasEditing = useRef(false);
  // The Edit button is gone while the editor is open, so closing hands focus back to it.
  useEffect(() => {
    if (wasEditing.current && !editing) editButton.current?.focus();
    wasEditing.current = editing;
  }, [editing]);
  const [editNotes, setEditNotes] = useState<CopyEditNotes | null>(null);
  // The owner's unsaved words, shown in the card as they type (#387).
  const [draft, setDraft] = useState<AdText | null>(null);
  const [picturePreview, setPicturePreview] = useState<PicturePreview | null>(null);
  const saved = savedAdText(creative);
  const shown = editing && draft ? draft : saved;
  const livePicture = editing ? picturePreview : null;
  const unsaved = (editing && draft !== null && !sameAdText(draft, saved)) || livePicture !== null;
  const [regenError, setRegenError] = useState<string | null>(null);
  const [loadedUrl, setLoadedUrl] = useState<string | null>(null);
  const [erroredUrl, setErroredUrl] = useState<string | null>(null);
  const [confirm, confirmDialog] = useConfirm();
  const approved = creative.status === "approved";
  const imgLoaded = loadedUrl === creative.image_url;
  const imgError = erroredUrl === creative.image_url;

  async function regenerate() {
    setConfirmingRegen(false);
    setEditNotes(null);
    setRegenerating(true);
    setRegenError(null);
    try {
      const res = await fetch(`/api/creatives/${creative.id}/regenerate`, {
        method: "POST",
      });
      const data = (await res.json()) as {
        creative?: Creative;
        error?: string;
      };
      if (res.ok && data.creative) onChange(data.creative);
      else setRegenError(data.error ?? tn("studio.regenFailed"));
    } catch {
      setRegenError(tn("studio.regenOffline"));
    } finally {
      setRegenerating(false);
    }
  }

  function toggleApprove() {
    setRegenError(null);
    startTransition(async () => {
      const next = approved ? "draft" : "approved";
      try {
        const res = await setCreativeStatus(creative.id, next);
        if (res.ok) onChange({ ...creative, status: next });
        else setRegenError(res.error ?? tn("studio.approvalFailed"));
      } catch {
        setRegenError(tn("studio.approvalOffline"));
      }
    });
  }

  async function remove() {
    if (!(await confirm({ title: "Delete this ad?", description: "This can't be undone.", confirmLabel: "Delete ad", tone: "danger" }))) return;
    setRegenError(null);
    startTransition(async () => {
      try {
        const res = await deleteCreative(creative.id);
        if (res.ok) onDelete(creative.id);
        else setRegenError(res.error ?? tn("studio.deleteFailed"));
      } catch {
        setRegenError(tn("studio.deleteOffline"));
      }
    });
  }

  return (
    <Card className="flex flex-col overflow-hidden">
      {confirmDialog}
      <div className="relative aspect-square max-h-[480px] bg-slate-100">
        {/* Behind the picture, not over it: a hidden image doesn't count as painted until JS runs (#360). */}
        {creative.image_url && !imgLoaded && !imgError && (
          <div className="absolute inset-0 animate-pulse bg-slate-200" />
        )}
        {creative.image_url && !imgError && (
          <img
            key={creative.image_url}
            ref={(node) => {
              // Already-cached images may finish before React attaches onLoad;
              // detect that in the commit phase so we skip the placeholder flash.
              if (node?.complete && node.naturalWidth > 0) {
                setLoadedUrl(creative.image_url);
                onImageSettled?.();
              }
            }}
            src={creativeThumbnailUrl(creative.image_url)}
            alt={creative.headline ?? tn("studio.adCreativeAlt")}
            className="relative h-full w-full object-contain"
            // The selected ad is the page's largest paint on a phone (#360): fetch it while the HTML parses.
            loading="eager"
            fetchPriority="high"
            onLoad={() => {
              setLoadedUrl(creative.image_url);
              onImageSettled?.();
            }}
            onError={(event) => {
              // The 960 px thumbnail can be missing for older ads; fall back to the original once.
              if (creative.image_url && event.currentTarget.src !== creative.image_url) event.currentTarget.src = creative.image_url;
              else {
                setErroredUrl(creative.image_url);
                onImageSettled?.();
              }
            }}
          />
        )}
        {creative.image_url && !imgError && <PictureSourceBadge generation={creative.generation} locale={locale} className="absolute left-2 top-2" />}
        {(!creative.image_url || imgError) && (
          <div className="absolute inset-0 flex items-center justify-center">
            <span className="flex items-center gap-2 text-sm text-slate-500">
              <ImageIcon className="h-5 w-5" />
              {tx("imageUnavailable")}
            </span>
          </div>
        )}
{livePicture && (
          <div className="absolute inset-0 bg-slate-100">
            <LivePicture preview={livePicture} />
          </div>
        )}
        {regenerating && (
          <div className="absolute inset-0 flex items-center justify-center bg-white/60">
            <Spinner className="h-6 w-6 text-blue-600" />
          </div>
        )}
      </div>
      <CardContent className="flex flex-1 flex-col gap-2">
        <div className="flex items-center justify-between gap-2">
          <Status tone={approved ? "live" : "review"} className="text-sm text-slate-600">
            {approved ? tx("approved") : tx("needsReview")}
          </Status>
        </div>
        {unsaved && <UnsavedPreviewBadge />}
        <h3 className="font-display font-semibold text-slate-900">{shown.headline}</h3>
        <p className="whitespace-pre-line text-sm text-slate-600">
          {shown.primary_text}
        </p>
        {shown.description && (
          <p className="break-words text-sm text-slate-600">
            <span className="font-medium">{tx("description")}: </span>{shown.description}
          </p>
        )}
        {shown.cta && <p className="text-sm text-slate-500">{tx("button")}: {shown.cta}</p>}
        {editing ? (
          <div className="mt-2 border-t border-slate-100 pt-3" onKeyDown={(event) => { if (event.key === "Escape") { event.stopPropagation(); setEditing(false); } }}>
            <CreativeEditor
              creative={creative}
              brand={business}
              onDraft={setDraft}
              onPicturePreview={setPicturePreview}
              onCancel={() => setEditing(false)}
              onSaved={(next, notes) => {
                onChange(next);
                setEditNotes(notes);
                setEditing(false);
              }}
            />
          </div>
        ) : (
        <>
        {editNotes && <CopyEditNotice notes={editNotes} />}
        {showInternals && <GenerationDetails value={creative.generation} />}
        {approved && !sample && <ShareCreativeButton creative={creative} variant="outline" data-product-event="creative.share" className="pt-2" />}
        <div className="mt-auto flex flex-wrap items-center gap-2 pt-3">
          <Button
            size="sm"
            variant="outline"
            onClick={onPreview}
            data-product-event="creative.inspect"
            aria-label={`Preview ${creative.headline ?? "creative"}`}
            title={tn("labels.enlargeAd")}
            className="h-11 w-11 shrink-0 p-0"
          >
            <Eye className="h-4 w-4" />
          </Button>
          <Button
            ref={editButton}
            size="sm"
            variant="outline"
            onClick={() => {
              setEditNotes(null);
              setConfirmingRegen(false);
              setEditing(true);
            }}
            data-product-event="creative.edit"
            disabled={pending || regenerating}
            className="h-auto min-h-11 shrink-0 py-1.5 leading-snug"
          >
            <Pencil className="h-4 w-4" /> {tx("edit")}
          </Button>
          <Button
            size="sm"
            variant={approved ? "outline" : "primary"}
            onClick={toggleApprove}
            data-product-event={approved ? "creative.unapprove" : "creative.approve"}
            disabled={pending || regenerating}
            className="h-auto min-h-11 flex-1 py-1.5 leading-snug text-balance"
          >
            {approved ? (
              <>
                <RotateCcw className="h-4 w-4" /> {tx("unapprove")}
              </>
            ) : (
              <>
                <CheckCircle2 className="h-4 w-4" /> {tx("approve")}
              </>
            )}
          </Button>
          <Button
            size="sm"
            variant="ghost"
            onClick={remove}
            disabled={pending || regenerating}
            aria-label={tn("labels.deleteAd")}
            title={tn("labels.deleteAd")}
            className="h-11 w-11 shrink-0 p-0"
          >
            <Trash2 className="h-4 w-4 text-slate-400" />
          </Button>
        </div>
        {/* Kept off the Approve row: one stray tap used to replace the whole ad (#282). */}
        <div className="mt-2 border-t border-slate-100 pt-3">
          {confirmingRegen ? (
            <div
              role="alertdialog"
              aria-labelledby={`regen-ask-${creative.id}`}
              className="flex flex-col gap-2 rounded-md bg-amber-50 p-3"
            >
              <p id={`regen-ask-${creative.id}`} className="text-sm text-slate-800">
                <span className="font-medium">Regenerate the whole ad?</span>{" "}
                This replaces the image and all the text. To change only part of it, use Edit.
              </p>
              <div className="flex gap-2">
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => setConfirmingRegen(false)}
                  className="h-11 flex-1"
                  autoFocus
                >
                  {tx("cancel")}
                </Button>
                <Button
                  size="sm"
                  variant="primary"
                  onClick={regenerate}
                  data-product-event="creative.regenerate"
                  disabled={pending || regenerating}
                  className="h-11 flex-1"
                >
                  <RefreshCw className="h-4 w-4" /> {tx("regenerate")}
                </Button>
              </div>
            </div>
          ) : (
            <Button
              size="sm"
              variant="ghost"
              onClick={() => {
                setRegenError(null);
                setConfirmingRegen(true);
              }}
              disabled={pending || regenerating}
              className="h-11 w-full justify-center text-slate-500"
            >
              {regenerating ? (
                <Spinner className="text-slate-400" />
              ) : (
                <RefreshCw className="h-4 w-4" />
              )}
              Regenerate whole ad
            </Button>
          )}
        </div>
        </>
        )}
        {regenError && (
          <p className="text-xs text-red-600" role="alert">
            {regenError}
          </p>
        )}
      </CardContent>
    </Card>
  );
}
