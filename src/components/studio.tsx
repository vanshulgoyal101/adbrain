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
import { useNotices, useNoticeGroup } from "@/i18n/notices";
import type { AppLocale } from "@/i18n/locale";
import { AD_FLOW, Stepper } from "@/components/ui/stepper";

import { useEffect, useRef, useState } from "react";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import type { Business, Creative } from "@/lib/types";
import { downloadBlob } from "@/lib/download";
import { useSessionDraft } from "@/lib/use-session-draft";
import { setAsideIds } from "@/lib/creative/set-aside";
import { SignedOutNotice } from "@/components/signed-out-notice";
import { useStudioGeneration } from "@/components/studio/use-studio-generation";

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
  const tx = useNoticeGroup("studioTexts");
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
  const [error, setError] = useState<string | null>(null);
  const [exporting, setExporting] = useState(false);
  const [exportOk, setExportOk] = useState(false);
  const [previewId, setPreviewId] = useState<string | null>(null);
  const [filter, setFilter] = useState(initialFilter);
  const [search, setSearch] = useState("");
  const [selectedId, setSelectedId] = useState(initialCreativeId);
  const detailsRef = useRef<HTMLElement>(null);
  const { generating, pendingGeneration, generate } = useStudioGeneration({ business, brief, count, language, format, setItems, setFilter, setSearch, setSelectedId, setError });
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
        labels={{ steps: tx("stepsLabel"), Brief: tx("stepBrief"), Create: tx("stepCreate"), Review: tx("stepReview"), Launch: tx("stepLaunch") }}
        lang={locale === "en" ? undefined : locale}
        details={{ Review: tn("studioTexts.awaitingApproval", { count: reviewCount }), Launch: tn("studioTexts.readyForCampaign", { count: approvedCount }) }}
      />}
      <MakeMoreForm
        open={(items.length === 0 && !empty) || Boolean(pendingGeneration)}
        brief={brief} onBrief={setBrief} count={count} onCount={setCount} language={language} onLanguage={setLanguage} format={format} onFormat={setFormat}
        generating={generating} pending={Boolean(pendingGeneration)} onSubmit={generate}
      />

      <SignedOutNotice />
      {error && <Alert variant="error">{error}</Alert>}

      {!empty && (
        <AdsHeader shown={items.length - setAsideCount} approvedIds={items.filter((i) => i.status === "approved").map((i) => i.id)} exporting={exporting} onExport={exportApproved} />
      )}

      {exportOk && <Alert variant="success">{tx("packDownloaded")}</Alert>}

      {items.length > 0 && (
        <AdFilters filter={filter} onFilter={setFilter} search={search} onSearch={setSearch} total={items.length - setAsideCount} reviewCount={reviewCount} approvedCount={approvedCount} />
      )}

      {shortfall && !generating && (
        <ShortfallNotice shortfall={shortfall} onMakeMore={(more) => { setShortfall(null); void generate(undefined, more); }} />
      )}

      {items.length === 0 ? null : selectedCreative ? (
        <div className="grid items-start gap-6 lg:grid-cols-[minmax(220px,0.8fr)_minmax(0,1.2fr)]">
          <section aria-label={tn("studioTexts.adsTitle")} className="scrollbar-stable min-w-0 space-y-3 lg:max-h-[75vh] lg:overflow-y-auto">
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
            aria-label={tn("labels.adDetails")}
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
          <h3 className="font-display text-[17px] font-semibold leading-6 text-slate-900">
            {tx("noMatching")}
          </h3>
          <p className="text-[15px] leading-[22px] text-slate-600">{tx("tryAnotherWord")}</p>
          <Button
            className="mt-2"
            variant="outline"
            onClick={() => {
              setFilter("all");
              setSearch("");
            }}
          >
            {tx("clearFilters")}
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

