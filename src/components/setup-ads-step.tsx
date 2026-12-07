"use client";

import { useNotices, useNoticeGroup } from "@/i18n/notices";
import { setupTranslator, type SetupWords } from "@/i18n/setup-words";
import { useCallback, useEffect, useRef, useState } from "react";
import { preload } from "react-dom";
import Link from "next/link";
import { Loader2, Maximize2 } from "lucide-react";
import { saveAdLanguage } from "@/app/(app)/brand/actions";
import { setCreativeStatus } from "@/app/(app)/studio/actions";
import { AdLanguageChips } from "@/components/ad-language-chips";
import { applyCreateLine, readCreateResponse, type LiveAd } from "@/components/create-progress";
import { SampleViewer } from "@/components/sample-viewer";
import { SetupSpine } from "@/components/setup-spine";
import { storyFor } from "@/lib/setup/story";
import { takeMakeTap } from "@/lib/setup/steps";
import { forget, keep, publish, readKept } from "@/lib/setup/batch-memory";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { creativeThumbnailUrl } from "@/lib/creative/thumbnail";
import { downloadBlob } from "@/lib/download";
import { SETUP_PICKS, setupGoal, setupPicks } from "@/lib/creative/setup-picks";
import { CREATE_LANGUAGES, defaultAdLanguage, type CreateLanguageId } from "@/lib/languages";
import type { Business, Creative } from "@/lib/types";
import { AdGrid } from "@/components/setup-ads/ad-grid";
import { fetchBrief, savedBatch, UUID } from "@/components/setup-ads/batch-requests";
import { useReturnedBatch } from "@/components/setup-ads/use-returned-batch";

export { storyFor };
const FULL_BATCH = 3;

/**
 * #1270 (#1251 WS1 step 2): makes 3 ads with the existing interview and Create stream, then shows them
 * with the best 2 picked (fixed rule, `setupPicks`). Leaving mid-way is safe: the generation id is kept,
 * and coming back reads what was saved instead of starting again (#1261).
 */
export function SetupAdsStep({ business, initialAds, sample = false, earlier = false, again = false, words }: {
  business: Business; initialAds: Creative[];
  /** #1934: a returning owner's new campaign; Continue and Back keep the mode. */
  again?: boolean;
  /** #1438: the owner's app language (#1901: the picture badge's too); English without it. */
  words?: SetupWords;
  /** #1475: the owner has ads from earlier details or Studio, so a paid batch starts only from a tap. */
  earlier?: boolean;
  /** #1407: a sales prospect's account takes its picks away as the marked sample pack, without Review or Go live. */
  sample?: boolean;
}) {
  const tx = useNoticeGroup("studioTexts");
  // #1681: Brand language first, else the segment's default (solar → Hinglish); the chips before a tapped batch change it.
  const t = setupTranslator(words);
  const tn = useNotices();
  const locale = words?.locale ?? "en";
  const [language, setLanguage] = useState<CreateLanguageId>(() => defaultAdLanguage(business.languages, business.vertical, business.country));
  const languageLabel = CREATE_LANGUAGES.find((item) => item.id === language)?.label ?? "English";
  const [ads, setAds] = useState<Creative[]>(initialAds);
  // #1407: a sales visit takes all of them; an owner starts with the best 2.
  const picksFor = (list: Creative[]) => sample ? list.map((ad) => ad.id) : setupPicks(list);
  const [picked, setPicked] = useState<Set<string>>(() => new Set(picksFor(initialAds)));
  const [slots, setSlots] = useState<LiveAd[] | null>(null);
  const [making, setMaking] = useState(initialAds.length === 0 && !earlier);
  const [failedCount, setFailedCount] = useState(0);
  const [error, setError] = useState<"busy" | "failedAll" | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [viewing, setViewing] = useState(false);
  const closeViewer = useCallback(() => {
    setViewing(false);
    document.getElementById("sample-full-screen")?.focus();
  }, []);
  // #1407: on return, ads of this batch still being made (they're added as they land).
  const [coming, setComing] = useState(0);
  const [downloading, setDownloading] = useState(false);
  const startedRef = useRef(false);
  const briefRef = useRef<string | null>(null);

  useEffect(() => {
    if (startedRef.current || initialAds.length) return;
    // #1475: a batch already running (another tab) is still picked up; a new one waits for the tap (#1934: or step 1's).
    if (earlier && !readKept(business.id, FULL_BATCH) && !(again && takeMakeTap(business.id))) return;
    startedRef.current = true;
    void makeAds(FULL_BATCH);
    // Runs once per visit; makeAds reads only stable props.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function finish(saved: Creative[], expected: number, replace: boolean) {
    const next = replace ? saved : [...ads, ...saved.filter((ad) => !ads.some((have) => have.id === ad.id))];
    setAds(next);
    setPicked(new Set(picksFor(next)));
    setFailedCount(Math.max(0, expected - saved.length));
    setSlots(null);
    setMaking(false);
    forget(business.id);
  }

  // #1407 (QA 2): coming back to a batch that ended short showed only what was saved. Ask the batch what it expected.
  // #1402: ads come oldest first and a "Make another" top-up last, so the newest batch is the one that may still run.
  const newestGroup = initialAds.at(-1)?.variant_group;
  const returnedBatch = newestGroup && UUID.test(newestGroup) ? newestGroup : null;
  useReturnedBatch({ businessId: business.id, returnedBatch, initialAds, sample, setAds, setPicked, setFailedCount, setComing });

  async function makeAds(count: number) {
    setError(null);
    setMaking(true);
    setSlots(null);
    const kept = readKept(business.id, FULL_BATCH);
    if (kept) {
      const saved = await savedBatch(business.id, kept.id, kept.count);
      if (saved?.length) return finish(saved, kept.count, false);
      if (saved === null) { setMaking(false); setError("busy"); return; }
      forget(business.id);
    }
    let generationId = "";
    try {
      const adBrief = await fetchBrief(business, briefRef);
      generationId = crypto.randomUUID();
      keep(business.id, generationId, count);
      let live: LiveAd[] = Array.from({ length: count }, () => ({ stage: "starting" as const }));
      setSlots(live);
      const res = await fetch("/api/creatives/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/x-ndjson" },
        body: JSON.stringify({ businessId: business.id, brief: adBrief, count, language, generationId, sourceFacts: [setupGoal(business)] }),
      });
      const { status, data } = await readCreateResponse(res, (line) => {
        live = applyCreateLine(live, line);
        setSlots(live);
      });
      const saved = (data as { creatives?: Creative[] } | null)?.creatives ?? [];
      if (status >= 200 && status < 300 && saved.length) {
        publish(business.id, generationId, saved);
        return finish(saved, count, count === FULL_BATCH);
      }
      const running = data as { code?: string; variantGroup?: string; expectedCount?: number } | null;
      if (status === 409 && running?.code === "CREATE_RUNNING" && running.variantGroup && UUID.test(running.variantGroup)) {
        // #1402: another device is already making this business's ads; follow that batch, never pay for a second.
        const expected = running.expectedCount || count;
        generationId = running.variantGroup;
        keep(business.id, generationId, expected);
        const followed = await savedBatch(business.id, generationId, expected);
        if (followed?.length) return finish(followed, expected, expected === FULL_BATCH);
        if (followed === null) { setMaking(false); setSlots(null); setError("busy"); return; }
        throw new Error("none");
      }
      if (status >= 400 && status < 500 && status !== 408) {
        // Refused before anything was made: nothing to recover.
        forget(business.id);
        generationId = "";
        throw new Error("refused");
      }
      const recovered = await savedBatch(business.id, generationId, count);
      if (recovered?.length) return finish(recovered, count, count === FULL_BATCH);
      throw new Error("none");
    } catch {
      if (generationId) {
        const recovered = await savedBatch(business.id, generationId, count);
        if (recovered?.length) return finish(recovered, count, count === FULL_BATCH);
        if (recovered === null) {
          setMaking(false);
          setSlots(null);
          setError("busy");
          return;
        }
        forget(business.id);
      }
      setMaking(false);
      setSlots(null);
      if (!ads.length) setError("failedAll");
      else setFailedCount(count);
    }
  }

  function toggle(id: string) {
    setPicked((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  // #1393: the first picture is the step's LCP on a phone; start it before the page's scripts, not after.
  const firstPicture = ads.find((ad) => ad.image_url)?.image_url;
  if (firstPicture) preload(creativeThumbnailUrl(firstPicture), { as: "image", fetchPriority: "high" });

  const chosen = ads.filter((ad) => picked.has(ad.id));
  const ids = chosen.map((ad) => ad.id);

  async function beforeLeave() {
    setSaveError(null);
    if (making || !ids.length) throw new Error("not ready");
    await approvePicks();
  }

  async function approvePicks() {
    // Picks become approved ads, the same state Review's Approve sets; Go live checks them again (#681).
    for (const id of ids) {
      const result = await setCreativeStatus(id, "approved");
      if (!result.ok) {
        setSaveError(t("saveFailed"));
        throw new Error(result.error);
      }
    }
  }

  // #1407: the picks, approved as Continue would, through the same export that marks every picture (#1348).
  async function downloadSamplePack() {
    setSaveError(null);
    setDownloading(true);
    try {
      await approvePicks();
      const response = await fetch("/api/creatives/export", {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ creativeIds: ids }),
      });
      if (!response.ok) throw new Error("export");
      downloadBlob(await response.blob(), "adbrain-sample-pack.zip");
    } catch {
      setSaveError((current) => current ?? tn("setup.downloadFailed"));
    } finally {
      setDownloading(false);
    }
  }

  const story = storyFor(slots);
  const waiting = !making && !ads.length && !error && earlier;
  // #1407: the sample pack is the sales rep's, so its words stay English (CPO #1707).
  const primaryLabel = making ? t("ads.making") : coming > 0 ? t("ads.onTheWay", { n: coming }) : !ids.length ? t("ads.pickOne")
    : sample ? (downloading ? "Preparing download…" : `Download sample pack (${ids.length})`) : t("ads.continue", { n: ids.length });

  return (
    <SetupSpine step={2} saved={saveError ? "failed" : null} beforeLeave={beforeLeave} again={again} words={words}
      primary={waiting ? { label: t("ads.makeN", { n: FULL_BATCH }), onClick: () => void makeAds(FULL_BATCH) } : sample
        ? { label: primaryLabel, disabled: making || coming > 0 || downloading || ids.length === 0, onClick: () => void downloadSamplePack() }
        : { label: primaryLabel, disabled: making || coming > 0 || ids.length === 0, href: `/campaigns?${again ? "again" : "new"}=1&creatives=${ids.join(",")}` }}>
      {making ? (
        <div aria-live="polite" className="flex flex-col items-start gap-3 py-10">
          <Loader2 className="h-6 w-6 animate-spin text-primary" aria-hidden="true" />
          <p className="text-lg font-semibold text-slate-950">{t(`ads.story.${story}`, { language: languageLabel })}</p>
          <p className="text-sm text-slate-600">{t("ads.usually")}</p>
        </div>
      ) : waiting ? (
        <div className="flex flex-col items-start gap-2 py-6">
          <h2 className="text-xl font-semibold text-slate-950">{t("ads.earlierTitle")}</h2>
          <p className="text-sm text-slate-600">{t("ads.earlierBody")}</p>
          <AdLanguageChips value={language} onChange={(next) => { setLanguage(next); setSaveError(null); void saveAdLanguage(business.id, next).then((result) => { if (!result.ok) setSaveError(t("saveFailed")); }, () => setSaveError(t("saveFailed"))); }} />
          <Link href="/campaigns?all=1" className="inline-flex min-h-11 items-center text-sm font-medium text-primary underline underline-offset-4">{t("ads.useEarlier")}</Link>
        </div>
      ) : error && !ads.length ? (
        <div className="flex flex-col items-start gap-3 py-6">
          <Alert variant="error">{t(`ads.${error}`)}</Alert>
          <Button type="button" variant="outline" onClick={() => void makeAds(FULL_BATCH)}>{t(error === "failedAll" ? "ads.tryAgain" : "ads.checkAgain")}</Button>
        </div>
      ) : (
        <>
          {/* #1564: opened mid-batch, it isn't ready until the rest lands (or the batch ends short). */}
          <h2 className="text-xl font-semibold text-slate-950">{coming > 0 ? t("ads.making") : t("ads.ready")}</h2>
          <p className="mt-1 text-sm text-slate-600">{sample
            ? "All of them go in the sample pack, each marked 'Sample ad: not live yet'. Tap an ad to leave it out, or the pencil to edit its words."
            : t("ads.pickedLine", { n: Math.min(SETUP_PICKS, ads.length) })}</p>
          {sample && (
            <Button id="sample-full-screen" type="button" variant="outline" className="mt-4 w-full sm:w-auto" disabled={!ids.length || coming > 0}
              onClick={() => setViewing(true)}>
              <Maximize2 className="h-4 w-4" aria-hidden="true" /> {tx("showFullScreen")}
            </Button>
          )}
          {viewing && <SampleViewer ads={ads.filter((ad) => picked.has(ad.id))} onClose={closeViewer} />}
          <AdGrid ads={ads} picked={picked} firstPicture={firstPicture} locale={locale} t={t} onToggle={toggle} />
          {coming > 0 && (
            <p role="status" className="mt-4 text-sm text-slate-700">
              {t("ads.coming", { n: coming })}
            </p>
          )}
          {failedCount > 0 && (
            <p className="mt-4 text-sm text-slate-700">
              {t("ads.failed", { n: failedCount })}{" "}
              <button type="button" className="inline-flex min-h-11 items-center font-medium text-primary underline underline-offset-4" onClick={() => void makeAds(failedCount)}>{t("ads.makeAnother")}</button>
            </p>
          )}
          {error && ads.length > 0 && <Alert variant="error" className="mt-4">{t(`ads.${error}`)}</Alert>}
          {saveError && <Alert variant="error" className="mt-4">{saveError}</Alert>}
        </>
      )}
    </SetupSpine>
  );
}
