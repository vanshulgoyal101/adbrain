"use client";
import Link from "next/link";
import { ArrowRight, Pencil, RotateCcw, Sparkles } from "lucide-react";
import { AdLanguagePicker } from "@/components/ad-language-picker";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/input";
import { createAdsTranslator } from "@/i18n/words";
import { creativeFollowUps } from "@/lib/creative/recommendations";
import type { PreparedBrief } from "@/lib/creative/assistant-draft";
import { clipGraphemes } from "@/lib/text/graphemes";
import type { CreateLanguageId } from "@/lib/languages";

type Phase = "chat" | "review" | "generating" | "done";

/** Everything below the conversation: brief review, the error with its retry, start over, and the done actions. */
export function AssistantFooter({ t, lang, phase, loading, prepared, setPrepared, language, pickLanguage, goal, error, canChangeAnswer, canRetry, generationId, stillMaking, selectedIds, changeAnswer, retry, reset, generate }: {
  t: ReturnType<typeof createAdsTranslator>;
  lang?: string;
  phase: Phase;
  loading: boolean;
  prepared?: PreparedBrief;
  setPrepared: (brief: PreparedBrief) => void;
  language: CreateLanguageId;
  pickLanguage: (id: CreateLanguageId) => void;
  goal: string;
  error: string | null;
  canChangeAnswer: boolean;
  canRetry: boolean;
  generationId: string | null;
  stillMaking: number;
  selectedIds: string[];
  changeAnswer: () => void;
  retry: () => void;
  reset: (nextGoal?: string, nextReference?: string) => void;
  generate: (brief: string, language?: string) => void;
}) {
  return (
    <>
      {phase === "review" && prepared && (
        <section aria-label={t("reviewBrief")} className="min-w-0 border-t border-slate-200 pt-4">
          <label htmlFor="prepared-brief" lang={lang} className="text-sm font-semibold text-slate-900">{t("creativeBrief")}</label>
          <Textarea id="prepared-brief" value={prepared.brief} onChange={(event) => setPrepared({ ...prepared, brief: clipGraphemes(event.target.value, 2000), recommendations: undefined })} rows={7} className="mt-3 w-full" />
          <div className="mt-3">
            <AdLanguagePicker value={language} onChange={pickLanguage} disabled={loading} label={t("adLanguage")} lang={lang} />
          </div>
          <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
            <Button variant="outline" lang={lang} onClick={() => reset(goal, prepared.brief)} disabled={loading}><Pencil className="h-4 w-4" /> {t("reviseGoal")}</Button>
            <Button lang={lang} onClick={() => generate(prepared.brief.trim(), language)} disabled={loading || !prepared.brief.trim()}><Sparkles className="h-4 w-4" /> {t("generateThree")}</Button>
          </div>
        </section>
      )}

      {error && (
        <Alert variant="error">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span>{error}</span>
            <div className="flex flex-wrap gap-2">
              {canChangeAnswer && (
                <Button size="sm" variant="outline" lang={lang} onClick={changeAnswer} disabled={loading}>
                  <Pencil className="h-4 w-4" /> {t("changeAnswer")}
                </Button>
              )}
              {canRetry && (
                <Button size="sm" variant="outline" lang={lang} onClick={retry} disabled={loading}>
                  <RotateCcw className="h-4 w-4" /> {t(generationId ? "checkSaved" : "tryAgain")}
                </Button>
              )}
            </div>
          </div>
        </Alert>
      )}

      {phase === "chat" && !generationId && (
        <div className="flex justify-end">
          <Button size="sm" variant="ghost" lang={lang} onClick={() => reset()} disabled={loading}>
            <RotateCcw className="h-4 w-4" /> {t("startOver")}
          </Button>
        </div>
      )}

      {phase === "done" && (
        <div className="flex flex-wrap items-center gap-2">
          <Link href="/studio" lang={lang} className="inline-flex min-h-11 items-center rounded-lg px-3 text-sm font-medium text-blue-700 hover:bg-slate-100">
            {t("reviewAds")}
          </Link>
          <Button variant="ghost" lang={lang} onClick={() => reset()} disabled={stillMaking > 0} className="min-h-11">
            <RotateCcw className="h-4 w-4" aria-hidden="true" /> {t("makeAnother")}
          </Button>
        </div>
      )}
      {phase === "done" && selectedIds.length > 0 && (
        // #847: one primary for the whole result, pinned where a phone's thumb is.
        <div className="sticky bottom-3 z-20 flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white/95 p-3 shadow-[0_10px_30px_rgba(16,24,40,0.12)] backdrop-blur">
          <span lang={lang} className="text-sm text-slate-700">{t("selected", { count: selectedIds.length })}</span>
          {/* #1004: straight to Review; the composer prepares it once it has settled. #1152: one primary step,
              not a second "Review" beside "Review ads". */}
          <Link href={`/campaigns?new=1&creatives=${selectedIds.join(",")}&review=1`} lang={lang} className="inline-flex min-h-11 items-center gap-1.5 rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground hover:bg-primary-hover">
            {t("nextCampaign")} <ArrowRight size={15} aria-hidden="true" />
          </Link>
        </div>
      )}
      {phase === "done" && (
        <section aria-labelledby="more-ad-ideas" className="flex flex-col divide-y divide-slate-100 border-t border-slate-200">
          <h3 id="more-ad-ideas" lang={lang} className="pb-1 pt-4 text-sm font-medium text-slate-500">{t("moreIdeas")}</h3>
          {(prepared?.recommendations?.length ? prepared.recommendations : creativeFollowUps(t)).map((suggestion) => <button key={suggestion.label} type="button" onClick={() => reset(suggestion.prompt, prepared?.brief ?? goal)} disabled={stillMaking > 0} className="flex min-h-12 items-center justify-between gap-3 break-words py-3 text-left text-sm text-slate-700 hover:text-blue-700 disabled:cursor-not-allowed disabled:opacity-50">{suggestion.label}<ArrowRight size={15} className="shrink-0" aria-hidden="true" /></button>)}
        </section>
      )}
    </>
  );
}
