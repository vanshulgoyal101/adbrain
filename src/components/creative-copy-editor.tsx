"use client";
import { useNotices, useNoticeGroup } from "@/i18n/notices";
import { useCallback, useEffect, useMemo, useRef, useState, useTransition } from "react";
import { LivePicture, type PicturePreview } from "@/components/live-picture";
import { updateCreativeCopy, type CopyEditResult } from "@/app/(app)/studio/actions";
import { BackgroundEditor } from "@/components/creative-background-editor";
import { Button } from "@/components/ui/button";
import { Input, Label, Textarea } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { editableCopySchema, savedCreativeDescription, type EditableCopy } from "@/lib/creative/concept";
import { pictureDesign, pictureWordsOf, pictureWordsSchema, withPictureWords, type PictureWords } from "@/lib/creative/picture-words";
import { META_CTAS, type BrandContext } from "@/lib/templates/ads";
import type { Creative } from "@/lib/types";
import { cn } from "@/lib/utils";
import type { AdText } from "@/components/creative-ad-text";

const LIMITS = {
  headline: editableCopySchema.shape.headline.maxLength ?? 40,
  primary_text: editableCopySchema.shape.primary_text.maxLength ?? 900,
  description: editableCopySchema.shape.description.maxLength ?? 100,
};

export type CopyEditNotes = Pick<CopyEditResult, "warnings" | "liveNotice">;
export { CopyEditNotice, UnsavedPreviewBadge } from "@/components/creative-edit-notices";

export { savedAdText, sameAdText, type AdText } from "@/components/creative-ad-text";

/** The ad's stored background photo, when its receipt has one (ads made since #315). */
function savedPhotoUrl(creative: Creative): string | null {
  const generation = creative.generation as { photoUrl?: unknown } | null;
  return typeof generation?.photoUrl === "string" ? generation.photoUrl : null;
}

const PREVIEW_DEBOUNCE_MS = 700;

/** Inline editor for an ad's words (#280). Saving never calls the AI. */
function CreativeCopyEditor({
  creative,
  onSaved,
  onCancel,
  onBusy,
  onDraft,
}: {
  creative: Creative;
  onSaved: (creative: Creative, notes: CopyEditNotes) => void;
  onCancel: () => void;
  onBusy?: (busy: boolean) => void;
  /** Called with every edit so the card can preview it live; null when the editor closes. */
  onDraft?: (copy: AdText | null) => void;
}) {
  const tx = useNoticeGroup("studioTexts");
  const tn = useNotices();
  const [copy, setCopy] = useState<EditableCopy>(() => ({
    headline: creative.headline ?? "",
    primary_text: creative.primary_text ?? "",
    description: savedCreativeDescription(creative.generation) ?? "",
    cta: (META_CTAS as readonly string[]).includes(creative.cta ?? "")
      ? (creative.cta as EditableCopy["cta"])
      : META_CTAS[0],
  }));
  const [error, setError] = useState<string | null>(null);
  const [saving, startSaving] = useTransition();
  useEffect(() => onBusy?.(saving), [saving, onBusy]);
  // The Save button is disabled while saving, which drops focus; a failure hands it to the message.
  const errorRef = useRef<HTMLParagraphElement>(null);
  useEffect(() => { if (error) errorRef.current?.focus(); }, [error]);
  useEffect(() => onDraft?.(copy), [copy, onDraft]);
  useEffect(() => () => onDraft?.(null), [onDraft]);
  const field = (key: keyof EditableCopy) => `copy-${creative.id}-${key}`;
  const set = <K extends keyof EditableCopy>(key: K, value: EditableCopy[K]) =>
    setCopy((current) => ({ ...current, [key]: value }));

  function save(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    startSaving(async () => {
      try {
        const res = await updateCreativeCopy(creative.id, copy);
        if (res.ok && res.creative) {
          onSaved({ ...creative, ...res.creative }, { warnings: res.warnings ?? [], liveNotice: res.liveNotice });
        } else setError(res.error ?? tn("editor.saveFailed"));
      } catch {
        setError(tn("editor.saveOffline"));
      }
    });
  }

  const counter = (key: keyof typeof LIMITS) => (
    <span className="text-xs tabular-nums text-slate-400">
      {copy[key].length}/{LIMITS[key]}
    </span>
  );

  return (
    <form aria-label={tn("labels.editAdText")} onSubmit={save} className="flex flex-col gap-3">
      <div className="flex flex-col gap-1">
        <div className="flex items-center justify-between">
          <Label htmlFor={field("headline")}>{tx("headline")}</Label>
          {counter("headline")}
        </div>
        <Input
          id={field("headline")}
          value={copy.headline}
          maxLength={LIMITS.headline}
          onChange={(e) => set("headline", e.target.value)}
          autoFocus
        />
      </div>
      <div className="flex flex-col gap-1">
        <div className="flex items-center justify-between">
          <Label htmlFor={field("primary_text")}>{tx("mainText")}</Label>
          {counter("primary_text")}
        </div>
        <Textarea
          id={field("primary_text")}
          value={copy.primary_text}
          maxLength={LIMITS.primary_text}
          rows={5}
          onChange={(e) => set("primary_text", e.target.value)}
        />
      </div>
      <div className="flex flex-col gap-1">
        <div className="flex items-center justify-between">
          <Label htmlFor={field("description")}>{tx("description")}</Label>
          {counter("description")}
        </div>
        <Input
          id={field("description")}
          value={copy.description}
          maxLength={LIMITS.description}
          placeholder={tn("labels.subtitleHint")}
          onChange={(e) => set("description", e.target.value)}
        />
      </div>
      <div className="flex flex-col gap-1">
        <Label htmlFor={field("cta")}>{tx("button")}</Label>
        <Select
          id={field("cta")}
          value={copy.cta}
          onChange={(e) => set("cta", e.target.value as EditableCopy["cta"])}
        >
          {META_CTAS.map((cta) => (
            <option key={cta} value={cta}>
              {cta}
            </option>
          ))}
        </Select>
      </div>
      {error && (
        <p ref={errorRef} tabIndex={-1} className="text-xs text-red-600 outline-none" role="alert">
          {error}
        </p>
      )}
      <p className="text-xs text-slate-500">
        {tx("copyEditNote")}
      </p>
      <div className="flex gap-2">
        <Button type="button" size="sm" variant="outline" onClick={onCancel} disabled={saving} className="h-11 flex-1">
          {tx("cancel")}
        </Button>
        <Button
          type="submit"
          size="sm"
          variant="primary"
          disabled={saving}
          className="h-11 flex-1"
        >
          {tx("save")}
        </Button>
      </div>
    </form>
  );
}

const PICTURE_LIMITS = {
  headline: pictureWordsSchema.shape.headline.maxLength ?? 40,
  subhead: pictureWordsSchema.shape.subhead.maxLength ?? 64,
  phone: pictureWordsSchema.shape.phone.maxLength ?? 20,
};

/** Redraws the words printed on the picture over the same background (#280). No AI. */
function PictureWordsEditor({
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
  /** Live picture with the unsaved words (#387); null when there's nothing to preview. */
  onPreview?: (preview: PicturePreview | null) => void;
}) {
  const tx = useNoticeGroup("studioTexts");
  const tn = useNotices();
  // Keyed on the fields the overlay uses: some cards rebuild `creative` on every render.
  const { id, headline, primary_text, cta, angle, generation } = creative;
  const base = useMemo(
    () => pictureDesign({ headline, primary_text, cta, angle, generation }, brand),
    [headline, primary_text, cta, angle, generation, brand],
  );
  const photoUrl = savedPhotoUrl(creative);
  const [initial] = useState(() => pictureWordsOf(base));
  const [words, setWords] = useState<PictureWords>(initial);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  useEffect(() => onBusy?.(saving), [saving, onBusy]);
  useEffect(() => {
    if (!onPreview) return;
    if (JSON.stringify(words) === JSON.stringify(initial) || !pictureWordsSchema.safeParse(words).success) {
      onPreview(null);
      return;
    }
    const spec = { ...withPictureWords(base, words), backgroundUrl: photoUrl };
    onPreview({ spec });
    // Then swap in the exact server render (fonts, Indic shaping), once typing pauses.
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const res = await fetch(`/api/creatives/${id}/picture`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ ...words, preview: true }),
          signal: controller.signal,
        });
        const data = (await res.json().catch(() => ({}))) as { previewUrl?: string };
        if (res.ok && data.previewUrl && !controller.signal.aborted) onPreview({ spec, renderedUrl: data.previewUrl });
      } catch {
        // The instant preview stays; Save still renders the real picture.
      }
    }, PREVIEW_DEBOUNCE_MS);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [words, initial, base, id, photoUrl, onPreview]);
  useEffect(() => () => onPreview?.(null), [onPreview]);
  const field = (key: keyof PictureWords) => `picture-${creative.id}-${key}`;
  const set = <K extends keyof PictureWords>(key: K, value: PictureWords[K]) =>
    setWords((current) => ({ ...current, [key]: value }));

  async function save(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    setSaving(true);
    try {
      const res = await fetch(`/api/creatives/${creative.id}/picture`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(words),
      });
      const data = (await res.json().catch(() => ({}))) as { creative?: Creative; liveNotice?: string; error?: string };
      if (res.ok && data.creative) onSaved({ ...creative, ...data.creative }, { warnings: [], liveNotice: data.liveNotice });
      else setError(data.error ?? tn("editor.redrawFailed"));
    } catch {
      setError(tn("editor.redrawOffline"));
    } finally {
      setSaving(false);
    }
  }

  const counter = (key: keyof typeof PICTURE_LIMITS) => (
    <span className="text-xs tabular-nums text-slate-400">
      {words[key].length}/{PICTURE_LIMITS[key]}
    </span>
  );

  return (
    <form aria-label={tn("labels.editPictureWords")} onSubmit={save} className="flex flex-col gap-3">
      <div className="flex flex-col gap-1">
        <div className="flex items-center justify-between">
          <Label htmlFor={field("headline")}>{tx("headlineOnPicture")}</Label>
          {counter("headline")}
        </div>
        <Input id={field("headline")} value={words.headline} maxLength={PICTURE_LIMITS.headline} onChange={(e) => set("headline", e.target.value)} autoFocus />
      </div>
      <div className="flex flex-col gap-1">
        <div className="flex items-center justify-between">
          <Label htmlFor={field("subhead")}>{tx("offerLine")}</Label>
          {counter("subhead")}
        </div>
        <Input id={field("subhead")} value={words.subhead} maxLength={PICTURE_LIMITS.subhead} placeholder={tn("labels.overlayHint")} onChange={(e) => set("subhead", e.target.value)} />
      </div>
      <div className="flex flex-col gap-1">
        <Label htmlFor={field("phone")}>{tx("phone")}</Label>
        <Input id={field("phone")} type="tel" inputMode="tel" value={words.phone} maxLength={PICTURE_LIMITS.phone} placeholder={tn("labels.optional")} onChange={(e) => set("phone", e.target.value)} />
      </div>
      <div className="flex flex-col gap-1">
        <Label htmlFor={field("ctaLabel")}>{tx("buttonOnPicture")}</Label>
        <Select
          id={field("ctaLabel")}
          value={words.showCta ? words.ctaLabel : ""}
          onChange={(e) =>
            setWords((w) =>
              e.target.value ? { ...w, showCta: true, ctaLabel: e.target.value as PictureWords["ctaLabel"] } : { ...w, showCta: false },
            )
          }
        >
          <option value="">No button (Meta adds a real one below the ad)</option>
          {META_CTAS.map((cta) => (
            <option key={cta} value={cta}>
              {cta}
            </option>
          ))}
        </Select>
      </div>
      {error && (
        <p className="text-xs text-red-600" role="alert">
          {error}
        </p>
      )}
      <p className="text-xs text-slate-500">
        {tx("redrawNote")}
      </p>
      <div className="flex gap-2">
        <Button type="button" size="sm" variant="outline" onClick={onCancel} disabled={saving} className="h-11 flex-1">
          {tx("cancel")}
        </Button>
        <Button type="submit" size="sm" variant="primary" disabled={saving} className="h-11 flex-1">
          {saving ? "Redrawing…" : "Save"}
        </Button>
      </div>
    </form>
  );
}

/** One Edit entry point with a tab per part of the ad. */
export function CreativeEditor({
  creative,
  brand,
  onSaved,
  onCancel,
  onDraft,
  onPicturePreview,
}: {
  creative: Creative;
  brand: BrandContext;
  onSaved: (creative: Creative, notes: CopyEditNotes) => void;
  onCancel: () => void;
  onDraft?: (copy: AdText | null) => void;
  onPicturePreview?: (preview: PicturePreview | null) => void;
}) {
  const tn = useNotices();
  const [tab, setTab] = useState<"text" | "picture" | "background">("text");
  // On a phone the card's picture scrolls away while typing; keep a small copy in view (#387).
  const [mini, setMini] = useState<PicturePreview | null>(null);
  const picturePreview = useCallback((preview: PicturePreview | null) => {
    setMini(preview);
    onPicturePreview?.(preview);
  }, [onPicturePreview]);
  // Switching tabs mid-save would unmount the editor whose request is still running.
  const [busy, setBusy] = useState(false);
  const tabs = [
    ["text", "Ad text"],
    ["picture", "Words on picture"],
    ["background", "Background"],
  ] as const;
  return (
    <div className="flex flex-col gap-3">
      <div role="tablist" aria-label={tn("labels.whatToEdit")} className="grid grid-cols-3 gap-1 rounded-lg bg-slate-100 p-1">
        {tabs.map(([id, label], index) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={tab === id}
            tabIndex={tab === id ? 0 : -1}
            disabled={busy}
            onClick={() => setTab(id)}
            onKeyDown={(event) => {
              const step = event.key === "ArrowRight" ? 1 : event.key === "ArrowLeft" ? -1 : 0;
              const target = event.key === "Home" ? 0 : event.key === "End" ? tabs.length - 1 : step ? (index + step + tabs.length) % tabs.length : -1;
              if (target < 0) return;
              event.preventDefault();
              (event.currentTarget.parentElement?.children[target] as HTMLElement | undefined)?.focus();
            }}
            className={cn(
              "min-h-9 rounded-md px-1 py-1 text-xs font-medium leading-tight transition-colors disabled:opacity-60 sm:text-sm",
              tab === id ? "bg-white text-slate-900 shadow-sm" : "text-slate-500 hover:text-slate-800",
            )}
          >
            {label}
          </button>
        ))}
      </div>
      {mini && tab !== "text" && (
        <div
          data-testid="phone-picture-preview"
          className="sticky top-16 z-10 mx-auto w-36 overflow-hidden rounded-md bg-slate-100 shadow-md ring-1 ring-slate-200 sm:hidden"
          style={{ aspectRatio: `${mini.spec.width} / ${mini.spec.height}` }}
        >
          <LivePicture preview={mini} />
        </div>
      )}
      {tab === "text" ? (
        <CreativeCopyEditor creative={creative} onSaved={onSaved} onCancel={onCancel} onBusy={setBusy} onDraft={onDraft} />
      ) : tab === "picture" ? (
        <PictureWordsEditor creative={creative} brand={brand} onSaved={onSaved} onCancel={onCancel} onBusy={setBusy} onPreview={picturePreview} />
      ) : (
        <BackgroundEditor creative={creative} brand={brand} onSaved={onSaved} onCancel={onCancel} onBusy={setBusy} onPreview={picturePreview} />
      )}
    </div>
  );
}
