"use client";
import { useEffect, useMemo, useState } from "react";
import { useNotices, useNoticeGroup } from "@/i18n/notices";
import type { PicturePreview } from "@/components/live-picture";
import { PhotoFitSheet, PhotoPicker, useBrandPhotos } from "@/components/photo-fit-sheet";
import type { CopyEditNotes } from "@/components/creative-copy-editor";
import { Button } from "@/components/ui/button";
import { Label, Textarea } from "@/components/ui/input";
import type { PhotoFit } from "@/lib/creative/fit-photo";
import { pictureDesign } from "@/lib/creative/picture-words";
import type { BrandContext } from "@/lib/templates/ads";
import type { Creative } from "@/lib/types";

/** A new picture behind the same words (#280 slice 3). One paid AI image, like Regenerate. */
export function BackgroundEditor({
  creative,
  brand,
  onSaved,
  onCancel,
  onBusy,
  onPreview,
}: {
  creative: Creative;
  brand: BrandContext;
  onSaved: (creative: Creative, notes: CopyEditNotes) => void;
  onCancel: () => void;
  onBusy?: (busy: boolean) => void;
  onPreview?: (preview: PicturePreview | null) => void;
}) {
  const tx = useNoticeGroup("studioTexts");
  const tn = useNotices();
  const [instruction, setInstruction] = useState("");
  const photos = useBrandPhotos(creative.business_id);
  const [photo, setPhoto] = useState<string | null>(null);
  const [fit, setFit] = useState<PhotoFit>("attention");
  // A picked photo shows behind the same words at once (#387).
  const { headline, primary_text, cta, angle, generation } = creative;
  const base = useMemo(
    () => pictureDesign({ headline, primary_text, cta, angle, generation }, brand),
    [headline, primary_text, cta, angle, generation, brand],
  );
  useEffect(() => {
    onPreview?.(photo ? { spec: { ...base, backgroundUrl: photo, backgroundFit: fit } } : null);
  }, [photo, fit, base, onPreview]);
  useEffect(() => () => onPreview?.(null), [onPreview]);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  useEffect(() => onBusy?.(saving), [saving, onBusy]);
  const id = `background-${creative.id}`;

  async function save(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    setSaving(true);
    try {
      const res = await fetch(`/api/creatives/${creative.id}/background`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(photo ? { photoUrl: photo, fit } : { instruction }),
      });
      const data = (await res.json().catch(() => ({}))) as { creative?: Creative; liveNotice?: string; error?: string };
      if (res.ok && data.creative) onSaved({ ...creative, ...data.creative }, { warnings: [], liveNotice: data.liveNotice });
      else setError(data.error ?? tn("editor.backgroundFailed"));
    } catch {
      setError(tn("editor.backgroundOffline"));
    } finally {
      setSaving(false);
    }
  }

  if (photo) {
    return (
      <PhotoFitSheet
        creativeId={creative.id}
        photo={photo}
        fit={fit}
        width={base.width}
        height={base.height}
        saving={saving}
        error={error}
        onFit={setFit}
        onSubmit={save}
        onPickAnother={() => {
          setPhoto(null);
          setFit("attention");
          setError(null);
        }}
      />
    );
  }

  return (
    <form aria-label={tx("changePicture")} onSubmit={save} className="flex flex-col gap-3">
      {/* #1901: the owner's photos first, then an AI picture; neither changes the words. */}
      <PhotoPicker photos={photos} selected={photo} onPick={(url) => setPhoto((current) => (current === url ? null : url))} />
      <div className="flex flex-col gap-1">
        <div className="flex items-center justify-between">
          <Label htmlFor={id}>{tx("describeAiPicture")}</Label>
          <span className="text-xs tabular-nums text-slate-400">{instruction.length}/300</span>
        </div>
        <Textarea
          id={id}
          value={instruction}
          maxLength={300}
          rows={3}
          placeholder="e.g. Rooftop at sunset with solar panels"
          onChange={(e) => {
            setInstruction(e.target.value);
            setPhoto(null);
          }}
        />
      </div>
      {error && (
        <p className="text-xs text-red-600" role="alert">
          {error}
        </p>
      )}
      <p className="text-xs text-slate-500">
        {photo
          ? "Puts your photo behind the same words. Your text and the words on the picture stay. No AI and no cost."
          : "Makes a new picture behind the same words. Your text and the words on the picture stay. This uses one AI image, like Regenerate, and takes up to a minute."}
      </p>
      <div className="flex gap-2">
        <Button type="button" size="sm" variant="outline" onClick={onCancel} disabled={saving} className="h-11 flex-1">
          {tx("cancel")}
        </Button>
        <Button
          type="submit"
          size="sm"
          variant="primary"
          disabled={saving || (!photo && instruction.trim().length < 3)}
          className="h-11 flex-1"
        >
          {saving ? "Making it…" : photo ? "Use this photo" : "Make background"}
        </Button>
      </div>
    </form>
  );
}
