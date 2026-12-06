"use client";
import { ArrowRight, CalendarDays } from "lucide-react";
import { AdLanguagePicker } from "@/components/ad-language-picker";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/input";
import { createAdsTranslator } from "@/i18n/words";
import { createFactsLine } from "@/lib/creative/assistant-draft";
import { starterBriefs } from "@/lib/creative/starter-briefs";
import { creativeRecommendations, hasCreateFacts } from "@/lib/creative/recommendations";
import type { CreateLanguageId } from "@/lib/languages";
import type { OpeningLine } from "@/lib/campaign/result-evidence";
import type { Suggestion } from "@/lib/seasonal";
import type { Business } from "@/lib/types";

/** The goal screen before the conversation starts: the question, the goal field, suggestions and the first tap. */
export function AssistantStart({ t, lang, business, goal, setGoal, opening, occasions, recentGoals, setReferenceBrief, language, pickLanguage, loading, start }: {
  t: ReturnType<typeof createAdsTranslator>;
  lang?: string;
  business: Business;
  goal: string;
  setGoal: (goal: string) => void;
  opening: OpeningLine | null;
  occasions: Suggestion[];
  recentGoals: string[];
  setReferenceBrief: (brief: string | undefined) => void;
  language: CreateLanguageId;
  pickLanguage: (id: CreateLanguageId) => void;
  loading: boolean;
  start: (reviewFirst?: boolean) => void;
}) {
  const suggestions = creativeRecommendations(business, goal, recentGoals, t);
  // #3316: with an empty goal and the facts saved, three template briefs sit above the suggestions.
  const starters = goal.trim() ? [] : starterBriefs(business, t);
  const quick = Boolean(goal.trim()) && hasCreateFacts(business);
  return (
<section aria-label={t("brief")} className="min-w-0 max-w-2xl">
  <div>
    <div className="flex flex-col gap-6">
      <h2 lang={lang} className="text-xl font-semibold tracking-normal text-slate-950">{t("question")}</h2>
      {opening && (
        <div className="rounded-lg bg-slate-50 p-4">
          <p className="text-sm text-slate-800">{opening.text}</p>
          <div className="mt-3 flex flex-wrap gap-2">
            {opening.moreLikeThis && (
              <Button size="sm" variant="outline" lang={lang} onClick={() => { setGoal(opening.moreLikeThis!.goal); setReferenceBrief(opening.moreLikeThis!.referenceBrief); }}>
                {t("moreLikeThis")}
              </Button>
            )}
            <Button size="sm" variant="outline" lang={lang} onClick={() => { setGoal(opening.newAngle.goal); setReferenceBrief(undefined); }}>
              {t("newAngle")}
            </Button>
          </div>
        </div>
      )}
      {occasions.length > 0 && (
        <div role="group" aria-labelledby="assistant-occasions" className="flex flex-wrap items-center gap-2">
          <span id="assistant-occasions" lang={lang} className="flex items-center gap-1.5 text-sm text-slate-600">
            <CalendarDays size={15} aria-hidden="true" /> {t("comingUp")}
          </span>
          {occasions.map((o) => (
            <Button key={o.id} size="sm" variant="outline" className="min-h-11" onClick={() => { setGoal(o.prompt); setReferenceBrief(undefined); }}>
              {o.label}
            </Button>
          ))}
        </div>
      )}
      <div className="min-w-0">
        {/* The question above is the visible label; this keeps the field's own name. */}
        <label htmlFor="assistant-goal" lang={lang} className="sr-only">{t("goal")}</label>
        <Textarea
          id="assistant-goal"
          value={goal}
          onChange={(e) => setGoal(e.target.value)}
          rows={6}
          maxLength={500}
          className="rounded-md bg-slate-50/50 p-4 text-base leading-7 focus:bg-white"
          placeholder={t("goalPlaceholder")}
        />
        <p className="mt-2 text-right text-xs tabular-nums text-slate-400" aria-label={t("goalLength")}>{goal.length}/500</p>
        <div className="mt-5 flex flex-col divide-y divide-slate-100 border-y border-slate-200">
          {starters.length > 0 && <p lang={lang} className="py-3 text-sm font-medium text-slate-700">{t("starters.heading")}</p>}
          {[...starters.map(({ id, label, goal: text }) => ({ id: `starter-${id}`, label, prompt: text })), ...suggestions].map((s) => (
            <button
              key={s.id}
              type="button"
              onClick={() => setGoal(s.prompt)}
              className="flex min-h-12 items-center justify-between gap-3 break-words py-3 text-left text-sm text-slate-600 hover:text-blue-700"
            >
              {s.label}<ArrowRight size={15} className="shrink-0" aria-hidden="true" />
            </button>
          ))}
        </div>
        <div className="mt-5">
          <AdLanguagePicker value={language} onChange={pickLanguage} disabled={loading} label={t("adLanguage")} lang={lang} />
        </div>
        <div className="mt-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          {quick ? (
            // #1004: the tap below starts the paid run, so say what it will use, with a way to check the brief first.
            <p className="flex min-w-0 flex-wrap items-center gap-x-2 text-sm text-slate-600">
              <span className="min-w-0 break-words">{createFactsLine(business)}</span>
              <button type="button" onClick={() => start(true)} disabled={loading} lang={lang} className="min-h-11 font-medium text-blue-700 hover:underline">{t("editBrief")}</button>
            </p>
          ) : <span aria-hidden="true" />}
          <div className="flex flex-col items-end gap-1 self-end sm:self-auto">
            <Button onClick={() => start()} disabled={!goal.trim()} lang={lang}>
              {/* #858: this tap starts the 3 ads straight away, so it says so. */}
              {quick ? t("makeThree") : t("start")}
            </Button>
            {quick && <p lang={lang} className="text-xs text-slate-500">{t("aboutTwoMinutes")}</p>}
          </div>
        </div>
      </div>
    </div>
  </div>
</section>
  );
}
