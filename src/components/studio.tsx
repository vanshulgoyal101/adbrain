"use client";
import { createBatches, RECENT_BATCH_MS, UUID } from "@/components/studio/batches";
import { StudioBatchList } from "@/components/studio/batch-list";
import { AdFilters } from "@/components/studio/ad-filters";
import { AdList } from "@/components/studio/ad-list";
import { AdsHeader } from "@/components/studio/ads-header";
import { StudioEmpty } from "@/components/studio/empty-state";
import { MakeMoreForm } from "@/components/studio/make-more-form";
import { ShortfallNotice } from "@/components/studio/shortfall-notice";
import { useBatchShortfall } from "@/components/studio/use-batch-shortfall";
import { CreativeCard } from "@/components/studio-creative-card";
import { CreativePreview } from "@/components/studio-creative-preview";
import { useNotices } from "@/i18n/notices";
import type { AppLocale } from "@/i18n/locale";
import { AD_FLOW, Stepper } from "@/components/ui/stepper";

import { useEffect, useRef, useState } from "react";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import type { Business, Creative } from "@/lib/types";
import { downloadBlob } from "@/lib/download";
import { useSessionDraft } from "@/lib/use-session-draft";
import { useMounted } from "@/lib/use-mounted";
import { setAsideIds } from "@/lib/creative/set-aside";
import { z } from "zod";

z.config({ jitless: true });

const studioGenerationSchema = z.object({ generationId: z.string().uuid(), count: z.number().int().min(1).max(6) });
type StudioGeneration = z.infer<typeof studioGenerationSchema>;

export function Studio({
  business,
  initialCreatives,
  showInternals = false,
  initialFilter = "all",
  initialCreativeId = null,
  sample = false,
  locale = "en",
}: {
  business: Business;
  initialCreatives: Creative[];
  /** #1901: the picture badge's language. */
  locale?: AppLocale;
  /** #1317: a prospect's ads are samples: no Share, so no clean picture leaves AdBrain. */
  sample?: boolean;
  /** Operators see model names and generation costs; owners don't (#403). */
  showInternals?: boolean;
  initialFilter?: "all" | "draft" | "approved";
  initialCreativeId?: string | null;
}) {
  const tn = useNotices();
  const [items, setItems] = useState<Creative[]>(initialCreatives);
  // Survives a tab change so a long brief isn't retyped. Kept after generating,
  // since tweaking the brief and regenerating is the normal flow.
  const [brief, setBrief] = useSessionDraft<string>(
    `adbrain:studio-brief:${business.id}`,
    "",
    (raw) => (typeof raw === "string" ? raw : null),
  );
  const [count, setCount] = useState(3);
  const [language, setLanguage] = useState("brand");
  const [format, setFormat] = useState("portrait");
  const [generating, setGenerating] = useState(false);
  const [pendingGeneration, setPendingGeneration] = useState<StudioGeneration | null>(null);
  const generationInFlight = useRef(false);
  const generationMounted = useRef(true);
  const generationKey = `adbrain:studio-generation:${business.id}`;
  const mounted = useMounted();
  const [restoredGenerationKey, setRestoredGenerationKey] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [exporting, setExporting] = useState(false);
  const [exportOk, setExportOk] = useState(false);
  const [previewId, setPreviewId] = useState<string | null>(null);
  const [filter, setFilter] = useState(initialFilter);
  const [search, setSearch] = useState("");
  const [selectedId, setSelectedId] = useState(initialCreativeId);
  const detailsRef = useRef<HTMLElement>(null);
  // #1162: below lg the details sit under every batch, so a tile tap brings them into view; focus stays on the tile.
  function inspect(id: string) {
    setSelectedId(id);
    if (window.matchMedia?.("(min-width: 1024px)").matches) return;
    const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    detailsRef.current?.scrollIntoView?.({ block: "start", behavior: reduce ? "auto" : "smooth" });
  }

  // #762/#1148: unreviewed ads older than 7 days, and ads not picked from their Create batch, are set aside (view only; approving one brings it back).
  const [now] = useState(() => Date.now());
  const setAsideSet = setAsideIds(items, now);
  const setAside = (item: Creative) => setAsideSet.has(item.id);
  const approvedCount = items.filter((i) => i.status === "approved").length;
  const setAsideCount = items.filter(setAside).length;
  const reviewCount = items.length - approvedCount - setAsideCount;
  const previewCreative = items.find((item) => item.id === previewId) ?? null;
  const visibleItems = items.filter(
    (item) =>
      (filter === "all" || item.status === filter) &&
      [item.headline, item.primary_text, item.angle, item.brief].some((value) =>
        value?.toLowerCase().includes(search.trim().toLowerCase()),
      ),
  );
  const batches = createBatches(visibleItems.filter((item) => !setAside(item)));
  const setAsideItems = visibleItems.filter(setAside);
  const newest = createBatches(items)[0];
  const newestKey = newest && newest.made !== null && now - newest.made < RECENT_BATCH_MS && UUID.test(newest.key) ? newest.key : null;
  // #1261: the newest batch may still be coming in, or may have ended short, after the owner left Create.
  const [shortfall, setShortfall] = useBatchShortfall(business.id, newestKey, generating, setItems);
  // #360: on a phone the selected ad's picture is the largest paint; board tiles wait for it.
  const [boardImages, setBoardImages] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setBoardImages(true), 2_500);
    return () => clearTimeout(timer);
  }, []);
  const selectedCreative =
    visibleItems.find((item) => item.id === selectedId) ??
    batches[0]?.items[0] ??
    setAsideItems[0] ??
    null;
  const workflowStep = generating
    ? 2
    : items.length === 0
      ? 1
      : approvedCount === items.length
        ? 4
        : 3;

  const adList = (list: Creative[]) => <AdList list={list} selectedId={selectedCreative?.id} boardImages={boardImages} onInspect={inspect} />;

  if (mounted && restoredGenerationKey !== generationKey) {
    setRestoredGenerationKey(generationKey);
    try {
      const stored = localStorage.getItem(generationKey);
      setPendingGeneration(stored ? studioGenerationSchema.parse(JSON.parse(stored)) : null);
    } catch {
      setError(tn("studio.storageBlocked"));
    }
  }

  useEffect(() => {
    generationMounted.current = true;
    return () => { generationMounted.current = false; };
  }, [generationKey]);

  async function generate(e?: React.FormEvent, more?: { brief: string; count: number }) {
    e?.preventDefault();
    if (generationInFlight.current) return;
    const runBrief = more?.brief ?? brief;
    const runCount = more?.count ?? count;
    generationInFlight.current = true;
    setError(null);
    let intent: StudioGeneration | null = pendingGeneration;

    function acceptResults(creatives: Creative[]) {
      if (!generationMounted.current) return;
      setItems(previous => [...new Map([...creatives, ...previous].map(creative => [creative.id, creative])).values()]);
      if (creatives.length) {
        setFilter("all");
        setSearch("");
        setSelectedId(creatives[0].id);
      }
    }

    function clearIntent() {
      if (!intent) return;
      const completedIntent = intent;
      const stored = localStorage.getItem(generationKey);
      if (stored) {
        const storedIntent = studioGenerationSchema.parse(JSON.parse(stored));
        if (storedIntent.generationId !== completedIntent.generationId || storedIntent.count !== completedIntent.count) return;
        localStorage.removeItem(generationKey);
      }
      if (generationMounted.current) setPendingGeneration(current =>
        current?.generationId === completedIntent.generationId && current.count === completedIntent.count ? null : current);
    }

    async function recover(message = "Generation result is not confirmed. Check your connection, then check saved results. No new generation was started.") {
      if (!intent) return;
      try {
        const response = await fetch(`/api/creatives/generate?businessId=${encodeURIComponent(business.id)}&generationId=${encodeURIComponent(intent.generationId)}&expectedCount=${intent.count}`, {
          cache: "no-store", signal: AbortSignal.timeout(10_000),
        });
        if (response.status === 404) {
          clearIntent();
          message = "No generation was started. You can generate ads again.";
        }
        if (response.ok) {
          const result = await response.json() as { status?: string; creatives?: Creative[] };
          acceptResults(result.creatives ?? []);
          // #1407: 'ended' is a batch that finished short; the notice above says how many couldn't be made.
          if (result.status === "ended" || (result.status === "complete" && (result.creatives?.length ?? 0) >= intent.count)) {
            clearIntent();
            return;
          }
          if (result.status === "failed") {
            clearIntent();
            message = "Generation failed before a result was saved. You can start a new request.";
          } else if (result.status === "unresolved") {
            message = "Generation outcome is unresolved. Saved ads are shown; do not retry this request until it is reviewed.";
          } else if (result.creatives?.length) message = "Some ads are saved. The remaining results are not confirmed; no new generation was started.";
        }
      } catch {
        if (!generationMounted.current) return;
      }
      if (generationMounted.current) setError(message);
    }

    try {
      try {
        const stored = localStorage.getItem(generationKey);
        if (stored) intent = studioGenerationSchema.parse(JSON.parse(stored));
        if (!intent) {
          if (!runBrief.trim()) {
            setError(tn("studio.describeAd"));
            return;
          }
          intent = { generationId: crypto.randomUUID(), count: runCount };
          localStorage.setItem(generationKey, JSON.stringify(intent));
        } else {
          setPendingGeneration(intent);
          setGenerating(true);
          await recover();
          return;
        }
      } catch {
        setError(tn("studio.storageBlocked"));
        return;
      }
      setPendingGeneration(intent);
      setGenerating(true);
      const res = await fetch("/api/creatives/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          businessId: business.id,
          brief: runBrief,
          sourceFacts: [runBrief.trim()],
          count: runCount,
          generationId: intent.generationId,
          language,
          format,
        }),
      });
      const data = (await res.json()) as {
        creatives?: Creative[];
        error?: string;
        failures?: { angle: string; error: string }[];
      };
      if (!res.ok) {
        if ([400, 401, 403, 404, 409, 422, 429].includes(res.status)) {
          clearIntent();
          setError(data.error ?? tn("studio.startFailed"));
        } else await recover(data.error);
        return;
      }
      acceptResults(data.creatives ?? []);
      if (!data.creatives?.length) {
        await recover();
        return;
      }
      clearIntent();
      if (data.failures?.length) setError(`${data.creatives?.length ?? 0} ads saved; ${data.failures.length} failed. ${data.failures.map((failure) => `${failure.angle}: ${failure.error}`).join(" ")}`);
    } catch {
      await recover();
    } finally {
      generationInFlight.current = false;
      if (generationMounted.current) setGenerating(false);
    }
  }

  async function exportApproved() {
    const ids = items.filter((i) => i.status === "approved").map((i) => i.id);
    if (!ids.length) return;
    setExporting(true);
    setExportOk(false);
    setError(null);
    try {
      const res = await fetch("/api/creatives/export", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ creativeIds: ids }),
      });
      if (!res.ok) {
        setError(tn("studio.downloadFailed"));
        return;
      }
      const blob = await res.blob();
      downloadBlob(blob, "adbrain-ad-pack.zip");
      setExportOk(true);
    } catch {
      setError(tn("studio.downloadFailed"));
    } finally {
      setExporting(false);
    }
  }

  // #1598 (Designer, #1463): no ads and nothing being made: one block (title, line, one action) under the intro.
  const empty = items.length === 0 && !generating && !pendingGeneration;

  return (
    <div className="flex flex-col gap-4">
      {empty && <StudioEmpty />}
      {!empty && <Stepper
        current={AD_FLOW[workflowStep - 1]}
        details={{ Review: `${reviewCount} awaiting approval`, Launch: `${approvedCount} ready for a campaign` }}
      />}
      <MakeMoreForm
        open={(items.length === 0 && !empty) || Boolean(pendingGeneration)}
        brief={brief} onBrief={setBrief} count={count} onCount={setCount} language={language} onLanguage={setLanguage} format={format} onFormat={setFormat}
        generating={generating} pending={Boolean(pendingGeneration)} onSubmit={generate}
      />

      {error && <Alert variant="error">{error}</Alert>}

      {!empty && (
        <AdsHeader shown={items.length - setAsideCount} approvedIds={items.filter((i) => i.status === "approved").map((i) => i.id)} exporting={exporting} onExport={exportApproved} />
      )}

      {exportOk && <Alert variant="success">Ad pack downloaded.</Alert>}

      {items.length > 0 && (
        <AdFilters filter={filter} onFilter={setFilter} search={search} onSearch={setSearch} total={items.length - setAsideCount} reviewCount={reviewCount} approvedCount={approvedCount} />
      )}

      {shortfall && !generating && (
        <ShortfallNotice shortfall={shortfall} onMakeMore={(more) => { setShortfall(null); void generate(undefined, more); }} />
      )}

      {items.length === 0 ? null : selectedCreative ? (
        <div className="grid items-start gap-6 lg:grid-cols-[minmax(220px,0.8fr)_minmax(0,1.2fr)]">
          <section aria-label="Ads" className="scrollbar-stable min-w-0 space-y-3 lg:max-h-[75vh] lg:overflow-y-auto">
            <StudioBatchList batches={batches} selectedId={selectedCreative.id} renderAds={adList} />
            {setAsideItems.length > 0 && (
              <details open={setAsideItems.some((item) => item.id === selectedCreative.id) || undefined} className="border-t border-slate-200 pt-2">
                <summary className="flex min-h-11 cursor-pointer items-center px-1 text-sm font-medium text-slate-700">Set aside ({setAsideItems.length}): not picked, or unreviewed after 7 days</summary>
                {adList(setAsideItems)}
              </details>
            )}
          </section>
          <section
            ref={detailsRef}
            aria-label="Ad details"
            className="min-w-0 scroll-mt-16 lg:sticky lg:top-4"
          >
            <CreativeCard
              key={selectedCreative.id}
              locale={locale}
              business={business}
              showInternals={showInternals}
              sample={sample}
              onImageSettled={() => setBoardImages(true)}
              creative={selectedCreative}
              onChange={(updated) =>
                setItems((previous) =>
                  previous.map((item) =>
                    item.id === updated.id ? updated : item,
                  ),
                )
              }
              onDelete={(id) =>
                setItems((previous) =>
                  previous.filter((item) => item.id !== id),
                )
              }
              onPreview={() => setPreviewId(selectedCreative.id)}
            />
          </section>
        </div>
      ) : (
        <div className="flex max-w-xl flex-col items-start gap-2 py-6">
          <h3 className="text-[17px] font-semibold leading-6 text-slate-900">
            No matching creatives
          </h3>
          <p className="text-[15px] leading-[22px] text-slate-600">Try another word, or show all ads.</p>
          <Button
            className="mt-2"
            variant="outline"
            onClick={() => {
              setFilter("all");
              setSearch("");
            }}
          >
            Clear filters
          </Button>
        </div>
      )}

      {previewCreative && (
        <CreativePreview
          businessName={business.name}
          creative={previewCreative}
          onClose={() => setPreviewId(null)}
        />
      )}
    </div>
  );
}

