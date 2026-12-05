"use client";
import { useState, useTransition } from "react";
import { CheckCircle2, Loader2, Pencil } from "lucide-react";
import { setCreativeStatus } from "@/app/(app)/studio/actions";
import { CopyEditNotice, CreativeEditor, UnsavedPreviewBadge, sameAdText, savedAdText, type AdText, type CopyEditNotes } from "@/components/creative-copy-editor";
import { LivePicture, type PicturePreview } from "@/components/live-picture";
import { Button } from "@/components/ui/button";
import { useNotices, useNoticeGroup } from "@/i18n/notices";
import { creativeThumbnailUrl } from "@/lib/creative/thumbnail";
import type { Business, Creative } from "@/lib/types";
import { cn } from "@/lib/utils";

export function ResultCard({
  creative: given,
  brand,
  onStatus,
  onEdited,
}: {
  creative: Creative;
  brand: Business;
  onStatus?: (status: "draft" | "approved") => void;
  onEdited?: (creative: Creative) => void;
}) {
  const tx = useNoticeGroup("studioTexts");
  const tn = useNotices();
  const [errored, setErrored] = useState(false);
  const [editing, setEditing] = useState(false);
  const [editNotes, setEditNotes] = useState<CopyEditNotes | null>(null);
  // Live cards aren't in turns yet, so their saved words are kept here too.
  const [savedCopy, setSavedCopy] = useState<Pick<Creative, "headline" | "primary_text" | "cta" | "generation" | "image_url"> | null>(null);
  const creative = savedCopy ? { ...given, ...savedCopy } : given;
  // The owner's unsaved words, shown in the card as they type (#387).
  const [draft, setDraft] = useState<AdText | null>(null);
  const [picturePreview, setPicturePreview] = useState<PicturePreview | null>(null);
  const saved = savedAdText(creative);
  const shown = editing && draft ? draft : saved;
  const livePicture = editing ? picturePreview : null;
  const unsaved = (editing && draft !== null && !sameAdText(draft, saved)) || livePicture !== null;
  // Live cards are not in turns yet, so they keep their own state.
  const [localApproved, setLocalApproved] = useState(creative.status === "approved");
  const approved = onStatus ? creative.status === "approved" : localApproved;
  const [saveError, setSaveError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function setApproved(value: boolean) {
    if (onStatus) onStatus(value ? "approved" : "draft");
    else setLocalApproved(value);
  }

  function toggle() {
    const next = !approved;
    setApproved(next); // optimistic
    setSaveError(null);
    startTransition(async () => {
      try {
        const res = await setCreativeStatus(creative.id, next ? "approved" : "draft");
        if (!res.ok) {
          setApproved(!next);
          setSaveError(tn("assistant.choiceNotSaved"));
        }
      } catch {
        setApproved(!next);
        setSaveError(tn("assistant.choiceNotSaved"));
      }
    });
  }

  return (
    <div
      className={cn(
        "flex flex-col overflow-hidden rounded-xl border bg-white transition-colors",
        approved ? "border-primary ring-1 ring-primary" : "border-slate-200",
      )}
    >
      <div className="relative aspect-square bg-slate-100">
        {creative.image_url && !errored ? (
          <img
            src={creativeThumbnailUrl(creative.image_url)}
            alt={creative.headline ?? tn("assistant.adCreativeAlt")}
            className="h-full w-full object-cover"
            loading="lazy"
            onError={(event) => {
              if (creative.image_url && event.currentTarget.src !== creative.image_url) event.currentTarget.src = creative.image_url;
              else setErrored(true);
            }}
          />
        ) : (
          <div className="h-full w-full animate-pulse bg-slate-200" />
        )}
        {livePicture && (
          <div className="absolute inset-0 bg-slate-100">
            <LivePicture preview={livePicture} />
          </div>
        )}
      </div>
      <div className="flex flex-1 flex-col gap-1.5 p-4">
        {unsaved && <UnsavedPreviewBadge />}
        <h3 className="text-sm font-semibold text-slate-900">{shown.headline}</h3>
        <p className="line-clamp-2 whitespace-pre-line text-sm text-slate-600">
          {shown.primary_text}
        </p>
        {shown.cta && <p className="text-xs text-slate-500">Button: {shown.cta}</p>}
        {editing ? (
          <div className="mt-2 border-t border-slate-100 pt-3">
            <CreativeEditor
              creative={creative}
              brand={brand}
              onDraft={setDraft}
              onPicturePreview={setPicturePreview}
              onCancel={() => setEditing(false)}
              onSaved={(next, notes) => {
                const { headline, primary_text, cta, generation, image_url } = next;
                setSavedCopy({ headline, primary_text, cta, generation, image_url });
                onEdited?.(next);
                setEditNotes(notes);
                setEditing(false);
              }}
            />
          </div>
        ) : (
        <>
        {editNotes && <CopyEditNotice notes={editNotes} />}
        <div className="mt-auto flex items-center gap-2 pt-2">
          <Button
            variant="outline"
            onClick={toggle}
            disabled={pending}
            aria-pressed={approved}
            className={cn("min-h-11 flex-1", approved && "border-primary bg-lime-wash text-slate-900 hover:bg-lime-wash")}
          >
            {pending ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : approved ? (
              <CheckCircle2 className="h-4 w-4" />
            ) : null}
            {approved ? "Selected" : "Use this ad"}
          </Button>
          <Button
            variant="ghost"
            onClick={() => {
              setEditNotes(null);
              setEditing(true);
            }}
            disabled={pending}
            className="min-h-11"
          >
            <Pencil className="h-4 w-4" aria-hidden="true" /> {tx("edit")}
          </Button>
        </div>
        {saveError && <p className="text-xs text-red-600">{saveError}</p>}
        </>
        )}
      </div>
    </div>
  );
}
