"use client";
import { CreativeCard } from "@/components/studio-creative-card";
import { CreativePreview } from "@/components/studio-creative-preview";
import { useNotices } from "@/i18n/notices";
import type { AppLocale } from "@/i18n/locale";
import { formatDate } from "@/lib/format";
import { AD_FLOW, Stepper } from "@/components/ui/stepper";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { ChevronRight, Download, Megaphone, ImageIcon, RefreshCw, Search, Sparkles } from "lucide-react";
import { Status } from "@/components/ui/status";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Label, Textarea } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";
import { AD_LANGUAGES } from "@/lib/languages";
import type { Business, Creative } from "@/lib/types";
import { downloadBlob } from "@/lib/download";
import { useSessionDraft } from "@/lib/use-session-draft";
import { useMounted } from "@/lib/use-mounted";
import { cn } from "@/lib/utils";
import { creativeThumbnailUrl } from "@/lib/creative/thumbnail";
import { setAsideIds } from "@/lib/creative/set-aside";
import { z } from "zod";

z.config({ jitless: true });

const studioGenerationSchema = z.object({ generationId: z.string().uuid(), count: z.number().int().min(1).max(6) });
type StudioGeneration = z.infer<typeof studioGenerationSchema>;

type CreateBatch = { key: string; made: number | null; items: Creative[] };

/** #762: ads in their Create batch (`variant_group`), newest batch first, each in its given order. */
/** #1261: batches this recent are checked for ads still coming or missing. */
const RECENT_BATCH_MS = 2 * 60 * 60 * 1000;
/** The generate route's own ceiling (maxDuration 300 s). */
const BATCH_DEADLINE_MS = 5 * 60 * 1000;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function createBatches(list: Creative[]): CreateBatch[] {
  const batches = new Map<string, CreateBatch>();
  for (const item of list) {
    const key = item.variant_group ?? item.id;
    const batch = batches.get(key) ?? { key, made: null, items: [] };
    const made = item.created_at ? Date.parse(item.created_at) : NaN;
    if (!Number.isNaN(made)) batch.made = Math.max(batch.made ?? made, made);
    batch.items.push(item);
    batches.set(key, batch);
  }
  return [...batches.values()].sort((first, second) => (second.made ?? -Infinity) - (first.made ?? -Infinity));
}

function formatBatchDate(made: number): string {
  // #724: several batches a day are common, so the time tells them apart.
  return formatDate(new Date(made));
}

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
  // #1261: the newest batch may still be coming in, or may have ended short, after the owner left Create.
  const [shortfall, setShortfall] = useState<{ brief: string; missing: number; expected: number; ended: boolean } | null>(null);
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
  useEffect(() => {
    if (!newestKey || generating) return;
    let stopped = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const check = async () => {
      const response = await fetch(`/api/creatives/generate?businessId=${encodeURIComponent(business.id)}&generationId=${encodeURIComponent(newestKey)}`, {
        cache: "no-store", signal: AbortSignal.timeout(10_000),
      }).catch(() => null);
      if (stopped || !response?.ok) return;
      const result = await response.json().catch(() => null) as { status?: string; creatives?: Creative[]; expectedCount?: number } | null;
      const saved = result?.creatives ?? [];
      if (stopped || !result?.expectedCount || !saved.length) return;
      setItems((previous) => [...new Map([...previous, ...saved].map((creative) => [creative.id, creative])).values()]);
      if (saved.length >= result.expectedCount) { setShortfall(null); return; }
      // The route stops by 300 s; a batch whose first ad is older than that has ended, whatever its status says.
      const first = Math.min(...saved.map((creative) => Date.parse(creative.created_at ?? "") || Date.now()));
      const ended = result.status !== "processing" && result.status !== "partial" || Date.now() - first > BATCH_DEADLINE_MS;
      setShortfall({ brief: saved[0].brief ?? "", missing: result.expectedCount - saved.length, expected: result.expectedCount, ended });
      if (!ended) timer = setTimeout(() => void check(), 15_000);
    };
    void check();
    return () => { stopped = true; clearTimeout(timer); };
  }, [business.id, newestKey, generating]);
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

  function adList(list: Creative[]) {
    return (
      <ul className="flex snap-x gap-3 overflow-x-auto p-1 lg:grid lg:grid-cols-2">
        {list.map((creative) => {
          const statusLabel = creative.status === "approved" ? "Approved" : "Needs review";
          return (
            <li key={creative.id} className="w-[calc(50%-0.375rem)] min-w-0 shrink-0 snap-start sm:w-40 lg:w-auto">
              <button
                type="button"
                aria-pressed={creative.id === selectedCreative?.id}
                onClick={() => inspect(creative.id)}
                data-product-event="creative.inspect"
                className={cn(
                  "w-full overflow-hidden rounded-md border text-left",
                  creative.id === selectedCreative?.id
                    ? "border-primary ring-1 ring-primary"
                    : "border-slate-200 hover:border-slate-400",
                )}
              >
                <div className="flex aspect-square items-center justify-center bg-slate-100">
                  {creative.image_url && boardImages ? (
                    <img
                      src={creativeThumbnailUrl(creative.image_url)}
                      alt=""
                      loading="lazy"
                      fetchPriority="low"
                      className="h-full w-full object-contain"
                      onError={(event) => {
                        if (creative.image_url && event.currentTarget.src !== creative.image_url) event.currentTarget.src = creative.image_url;
                      }}
                    />
                  ) : (
                    <ImageIcon className="text-slate-400" />
                  )}
                </div>
                <div className="p-3">
                  <p className="line-clamp-2 min-h-10 text-sm font-medium text-slate-900">
                    {creative.headline || "Untitled ad"}
                  </p>
                  <Status tone={creative.status === "approved" ? "live" : "review"} className="mt-2 text-xs text-slate-600">
                    {statusLabel}
                  </Status>
                </div>
              </button>
            </li>
          );
        })}
      </ul>
    );
  }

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
      {empty && (
        <section aria-labelledby="review-empty-title" className="flex max-w-xl flex-col items-start gap-2">
          <h2 id="review-empty-title" className="text-[17px] font-semibold leading-6 text-slate-900">No ads yet</h2>
          <p className="text-[15px] leading-[22px] text-slate-600">AdBrain makes 3 ads from your business details in about a minute.</p>
          <Link href="/create" className="mt-2 inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground hover:bg-primary-hover sm:w-auto">
            Make ads
          </Link>
        </section>
      )}
      {!empty && <Stepper
        current={AD_FLOW[workflowStep - 1]}
        details={{ Review: `${reviewCount} awaiting approval`, Launch: `${approvedCount} ready for a campaign` }}
      />}
      <details open={(items.length === 0 && !empty) || Boolean(pendingGeneration)} className="group">
        <summary className="flex min-h-11 w-fit cursor-pointer list-none items-center gap-1 text-sm font-medium text-blue-700 [&::-webkit-details-marker]:hidden">
          <ChevronRight size={16} aria-hidden="true" className="transition-transform group-open:rotate-90" />
          Make more ads
        </summary>
        <div className="pt-4">
          <form onSubmit={generate} className="flex flex-col gap-4">
            <div className="flex flex-col gap-1.5">
              <div>
                <Label htmlFor="brief">What are we advertising?</Label>
                <p className="mt-1 text-sm text-slate-500">
                  Give the campaign a goal, offer, audience, or moment to build
                  around.
                </p>
              </div>
              <Textarea
                id="brief"
                rows={3}
                value={brief}
                onChange={(e) => setBrief(e.target.value)}
                placeholder="e.g. Festive-season offer for customers in Pune. Emphasise the savings and a free consultation."
              />
            </div>
            <div className="flex flex-wrap items-end gap-4">
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="count">Variants</Label>
                <select
                  id="count"
                  value={count}
                  onChange={(e) => setCount(Number(e.target.value))}
                  className="h-11 rounded-lg border border-slate-300 bg-white px-3 text-sm outline-none"
                >
                  {[1, 2, 3, 4, 5, 6].map((n) => (
                    <option key={n} value={n}>
                      {n}
                    </option>
                  ))}
                </select>
              </div>
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="language">Language</Label>
                <select
                  id="language"
                  value={language}
                  onChange={(e) => setLanguage(e.target.value)}
                  className="h-11 rounded-lg border border-slate-300 bg-white px-3 text-sm outline-none"
                >
                  {AD_LANGUAGES.map((l) => (
                    <option key={l.id} value={l.id}>
                      {l.label}
                    </option>
                  ))}
                </select>
              </div>
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="format">Placement</Label>
                <select id="format" value={format} onChange={(event) => setFormat(event.target.value)} className="h-11 rounded-lg border border-slate-300 bg-white px-3 text-sm outline-none">
                  <option value="portrait">Feed 4:5</option>
                  <option value="square">Square 1:1</option>
                  <option value="story">Story 9:16</option>
                  <option value="landscape">Landscape 1.91:1</option>
                </select>
              </div>
              <Button type="submit" data-product-event="creative.generate" disabled={generating}>
                {generating ? <Spinner /> : pendingGeneration ? <RefreshCw className="h-4 w-4" /> : <Sparkles className="h-4 w-4" />}
                {generating ? "Working..." : pendingGeneration ? "Check saved results" : "Generate ads"}
              </Button>
            </div>
          </form>
        </div>
      </details>

      {error && <Alert variant="error">{error}</Alert>}

      {!empty && (
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-lg font-semibold text-slate-900">
          Ads{" "}
          <span className="font-normal text-slate-400">({items.length - setAsideCount})</span>
        </h2>
        {/* #847: one row on a phone, so the first ad starts higher; Export is an icon there. */}
        <div className="flex items-center gap-1 sm:gap-2">
          <Button
            variant="ghost"
            size="sm"
            className="h-11 w-11 px-0 sm:h-9 sm:w-auto sm:px-3"
            title={`Export approved (${approvedCount})`}
            onClick={exportApproved}
            data-product-event="creative.download"
            disabled={approvedCount === 0 || exporting}
          >
            {exporting ? <Spinner /> : <Download className="h-4 w-4" />}
            <span className="sr-only sm:not-sr-only">Export approved ({approvedCount})</span>
          </Button>
          {approvedCount > 0 ? (
            <Link
              href={`/campaigns?new=1&creatives=${items.filter((i) => i.status === "approved").map((i) => i.id).join(",")}`}
              className="inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-md bg-primary px-3 text-sm sm:min-h-10 sm:px-4 font-medium text-primary-foreground transition-colors hover:bg-primary-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
            >
              <Megaphone className="h-4 w-4" aria-hidden="true" />
              Create campaign ({approvedCount})
            </Link>
          ) : (
            <Button size="sm" disabled>
              <Megaphone className="h-4 w-4" aria-hidden="true" />
              Create campaign (0)
            </Button>
          )}
        </div>
      </div>
      )}

      {exportOk && <Alert variant="success">Ad pack downloaded.</Alert>}

      {items.length > 0 && (
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <fieldset className="flex min-w-0 flex-wrap gap-1">
            <legend className="sr-only">Ad status</legend>
            {(
              [
                ["all", "All", items.length - setAsideCount],
                ["draft", "Needs review", reviewCount],
                ["approved", "Approved", approvedCount],
              ] as const
            ).map(([value, label, count]) => (
              <label
                key={value}
                className={cn(
                  "flex min-h-11 shrink-0 cursor-pointer items-center gap-1 whitespace-nowrap rounded-md px-1.5 text-sm sm:px-3 has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-primary",
                  filter === value
                    ? "bg-slate-100 font-medium text-slate-900"
                    : "text-slate-600 hover:bg-slate-50",
                )}
              >
                {/* The label is the control; the radio stays for keyboard and screen readers. */}
                <input
                  type="radio"
                  name="creative-status"
                  checked={filter === value}
                  onChange={() => setFilter(value)}
                  className="sr-only"
                />
                {label} <span className="font-normal text-slate-500">({count})</span>
              </label>
            ))}
          </fieldset>
          <label className="relative min-w-0 lg:shrink-0">
            <span className="sr-only">Search ads</span>
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" aria-hidden="true" />
            <input
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search ads"
              className="h-11 w-full rounded-md border border-slate-300 pl-9 pr-3 text-sm lg:w-60"
            />
          </label>
        </div>
      )}

      {shortfall && !generating && (
        <div role="status" className="flex flex-wrap items-center gap-x-3 gap-y-2 rounded-lg border border-slate-200 bg-white px-4 py-3 text-sm text-slate-700">
          {shortfall.ended ? (
            <>
              <span>{shortfall.missing} of {shortfall.expected} ads couldn&apos;t be made this time.</span>
              {shortfall.brief.trim() && (
                <Button size="sm" variant="outline" onClick={() => { const more = { brief: shortfall.brief, count: shortfall.missing }; setShortfall(null); void generate(undefined, more); }}>
                  Make {shortfall.missing} more
                </Button>
              )}
            </>
          ) : (
            <span>
              {shortfall.missing === 1 ? "1 more ad is still being made. It appears here when it's ready." : `${shortfall.missing} more ads are still being made. They appear here when they're ready.`}
            </span>
          )}
        </div>
      )}

      {items.length === 0 ? null : selectedCreative ? (
        <div className="grid items-start gap-6 lg:grid-cols-[minmax(220px,0.8fr)_minmax(0,1.2fr)]">
          <section aria-label="Ads" className="scrollbar-stable min-w-0 space-y-3 lg:max-h-[75vh] lg:overflow-y-auto">
            {batches.map((batch, index) => {
              const list = adList(batch.items);
              const label = `${batch.made ? `Made ${formatBatchDate(batch.made)}` : "Earlier ads"} · ${batch.items.length} ${batch.items.length === 1 ? "ad" : "ads"}`;
              return index === 0
                ? <div key={batch.key}><p suppressHydrationWarning className="px-1 pb-1 text-xs font-medium text-slate-500">{label}</p>{list}</div>
                : <details key={batch.key} open={batch.items.some((item) => item.id === selectedCreative.id) || undefined} className="border-t border-slate-200 pt-2">
                    <summary suppressHydrationWarning className="flex min-h-11 cursor-pointer items-center px-1 text-sm font-medium text-slate-700">{label}</summary>
                    {list}
                  </details>;
            })}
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

