"use client";
import { useNotices } from "@/i18n/notices";
import { createAdsTranslator, type Words } from "@/i18n/words";
import { takePendingIdea } from "@/lib/ideas/pending";

import { Fragment, useEffect, useRef, useState } from "react";
import { Loader2, Pencil } from "lucide-react";
import { applyCreateLine, CreateProgress, orderBySlots, readCreateResponse, type LiveAd } from "@/components/create-progress";
import { AssistantFooter } from "@/components/ad-assistant/footer";
import { QuickBrief } from "@/components/ad-assistant/quick-brief";
import { AssistantStart } from "@/components/ad-assistant/start";
import { ResultCard } from "@/components/ad-assistant/result-card";
import { useConversationScroll, useDraftPersistence } from "@/components/ad-assistant/use-assistant-effects";
import { pickEditable, withEditedCopy, withResult, withStatus, withoutProgress } from "@/components/ad-assistant/turn-updates";
import { isTypedAnswer, requestStep, sourceFactsFrom } from "@/components/ad-assistant/requests";
import { restoreDraft, type LastAction } from "@/components/ad-assistant/restore";
import { recoverGeneration } from "@/components/ad-assistant/recover";
import { TurnView } from "@/components/ad-assistant/turn-view";
import type { Question } from "@/components/ad-assistant/turn";
import { FULL_BATCH, clearDraft, isCreateLanguage, readDraft, writeDraft, type PreparedBrief, type Turn } from "@/lib/creative/assistant-draft";
import { Button } from "@/components/ui/button";
import { useMounted } from "@/lib/use-mounted";
import type { InterviewAnswer } from "@/lib/creative/interview";
import { isWriteYourOwnOption } from "@/lib/creative/interview-options";
import { hasCreateFacts } from "@/lib/creative/recommendations";
import { defaultAdLanguage, type CreateLanguageId } from "@/lib/languages";
import type { OpeningLine } from "@/lib/campaign/result-evidence";
import type { Suggestion } from "@/lib/seasonal";
import type { Business, Creative } from "@/lib/types";
import { cn } from "@/lib/utils";
import { z } from "zod";

z.config({ jitless: true });

export function AdAssistant({ business, opening = null, occasions = [], onFlowStep, words, mediaIds = [] }: {
  business: Business;
  opening?: OpeningLine | null;
  /** #700: today's festivals and seasons (IST), worked out on the server. */
  occasions?: Suggestion[];
  /** #760: "Brief" while the owner answers, "Create" once ads are being or have been made. */
  onFlowStep?: (step: "Brief" | "Create") => void;
  words?: Words<"create">;
  /** #780 slice 2a: the owner's library photos, one per ad. */
  mediaIds?: string[];
}) {
  const tn = useNotices(), t = createAdsTranslator(words), lang = words && words.locale !== "en" ? words.locale : undefined;
  const [goal, setGoal] = useState("");
  const [started, setStarted] = useState(false);
  const [turns, setTurns] = useState<Turn[]>([]);
  const [answers, setAnswers] = useState<InterviewAnswer[]>([]);
  const [custom, setCustom] = useState("");
  const [loading, setLoading] = useState(false);
  const [phase, setPhase] = useState<"chat" | "review" | "generating" | "done">("chat");
  const [prepared, setPrepared] = useState<PreparedBrief | undefined>();
  const [recentGoals, setRecentGoals] = useState<string[]>([]);
  const [referenceBrief, setReferenceBrief] = useState<string | undefined>();
  const [language, setLanguage] = useState<CreateLanguageId>(() => defaultAdLanguage(business.languages, business.vertical));
  // An explicit pick wins over the language the interview suggests.
  const [languagePicked, setLanguagePicked] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Remembers the last network action so an error can be retried in place.
  const [lastAction, setLastAction] = useState<LastAction>(null);
  const inFlightRef = useRef(false);
  const [generationId, setGenerationId] = useState<string | null>(null);
  const [generationCount, setGenerationCount] = useState(FULL_BATCH);
  const [live, setLive] = useState<LiveAd[] | null>(null);
  // #760: ads still being made after the owner moved on with the saved ones; the same request finishes them.
  const [stillMaking, setStillMaking] = useState(0), [makingMore, setMakingMore] = useState(0);
  const [makingMorePictures, setMakingMorePictures] = useState(false);
  const movedOnRef = useRef(false), liveEditsRef = useRef(new Map<string, Creative>());
  const useSavedRef = useRef<(() => void) | null>(null);
  // #858/#1004: any goal on a Brand with offer, area and phone skips the brief review ('Edit brief' keeps it).
  const quickStartRef = useRef(false);
  const [quickBrief, setQuickBrief] = useState<string | null>(null);

  // Restore after mount (never during SSR) so server and client markup agree.
  const mounted = useMounted();
  const [restored, setRestored] = useState(false);
  if (mounted && !restored) {
    setRestored(true);
    restoreDraft(business.id, tn, { setGoal, setStarted, setTurns, setAnswers, setPhase, setPrepared, setRecentGoals, setReferenceBrief, setGenerationId, setGenerationCount, setLanguage, setLanguagePicked, setLastAction, setError });
  }

  useDraftPersistence(business.id, restored, { goal, started, turns, answers, phase, prepared, recentGoals, generationId, generationCount, referenceBrief, language, languagePicked });
  const { scrollRef, followConversationRef } = useConversationScroll(turns, loading, live);

  const lastTurn = turns[turns.length - 1];
  const activeQuestion = phase === "chat" && !loading && lastTurn?.role === "question" ? lastTurn.question : null;
  const selectedIds = (turns.findLast((t): t is Extract<Turn, { role: "result" }> => t.role === "result")?.creatives ?? [])
    .filter((c) => c.status === "approved")
    .map((c) => c.id);

  const setResultStatus = (id: string, status: "draft" | "approved") => setTurns((t) => withStatus(t, id, status));

  // Edits made on a card while the rest of the batch is still generating (#280).
  const withLiveEdits = (creatives: Creative[]) =>
    creatives.map((c) => {
      const edited = liveEditsRef.current.get(c.id);
      return edited ? { ...c, ...pickEditable(edited) } : c;
    });

  const setResultCopy = (edited: Creative) => setTurns((t) => withEditedCopy(t, edited));

  async function step(nextAnswers: InterviewAnswer[]) {
    if (loading || inFlightRef.current) return;
    inFlightRef.current = true;
    setLoading(true);
    setError(null);
    setLastAction({ type: "step", answers: nextAnswers });
    let quick: { brief: string; language: CreateLanguageId } | null = null;
    try {
      const { ok, data } = await requestStep({ businessId: business.id, goal: goal.trim(), answers: nextAnswers, recentGoals, referenceBrief });
      if (!ok) {
        setError(data.error ?? tn("assistant.replyFailed"));
        return;
      }
      if (data.ready && data.brief) {
        setPrepared({ brief: data.brief, language: data.language, recommendations: data.recommendations });
        if (!languagePicked && isCreateLanguage(data.language)) setLanguage(data.language);
        setPhase("review");
        setLastAction(null);
        if (quickStartRef.current && nextAnswers.length === 0) {
          quick = { brief: data.brief.trim(), language: !languagePicked && isCreateLanguage(data.language) ? data.language : language };
        }
        quickStartRef.current = false;
      } else if (data.question) {
        quickStartRef.current = false;
        setTurns((t) => [...t, { role: "question", question: data.question! }]);
      } else {
        setError(tn("assistant.replyFailed"));
      }
    } catch {
      setError(tn("assistant.offline"));
    } finally {
      setLoading(false);
      inFlightRef.current = false;
    }
    if (quick?.brief) {
      setQuickBrief(quick.brief);
      generate(quick.brief, quick.language);
    }
  }

  // A full batch adds a result; making the missing ones adds to the last result (#634).
  function showResult(creatives: Creative[], count: number, brief?: string, language?: string, final = true) {
    setTurns((t) => withResult(t, { creatives, count, brief, language, final, movedOn: movedOnRef.current }));
    setPhase("done");
  }

  async function generate(brief: string, language?: string, count = FULL_BATCH, fresh = false) {
    if (inFlightRef.current) return;
    const ownsLock = !inFlightRef.current;
    if (ownsLock) inFlightRef.current = true;
    setPhase("generating");
    setError(null);
    setLastAction({ type: "generate", brief, language, count });
    if (generationId && !fresh) {
      try {
        const recovered = await recoverPersistedGeneration(generationId, count, brief, language);
        if (!recovered) {
          setError(tn("assistant.noSavedYet"));
          setPhase("chat");
        }
      } finally {
        setTurns(withoutProgress);
        if (ownsLock) inFlightRef.current = false;
      }
      return;
    }
    const newGenerationId = crypto.randomUUID();
    setGenerationId(newGenerationId);
    setGenerationCount(count);
    writeDraft(business.id, { goal, started, turns, answers, phase: "chat", prepared: { ...prepared, brief, language }, recentGoals, generationId: newGenerationId, generationCount: count, referenceBrief, language: isCreateLanguage(language) ? language : undefined, languagePicked });
    setTurns((t) => [
      ...withoutProgress(t),
      { role: "assistant", progress: true, text: "Creating your campaign images and copy. This can take a few minutes. Keep this page open; nothing will be published." },
    ]);
    let slots: LiveAd[] = Array.from({ length: count }, () => ({ stage: "starting" as const }));
    setLive(slots);
    movedOnRef.current = false;
    useSavedRef.current = () => {
      const saved = slots.map((ad) => ad.creative).filter((c): c is Creative => Boolean(c));
      if (movedOnRef.current || saved.length < 2) return;
      showResult(withLiveEdits(orderBySlots(slots, saved)), count, brief, language, false);
      movedOnRef.current = true;
      setStillMaking(count - saved.length);
      setLive(null);
    };
    try {
      const res = await fetch("/api/creatives/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/x-ndjson" },
        body: JSON.stringify({
          businessId: business.id, brief, count, language, generationId: newGenerationId, ...(mediaIds.length && count === FULL_BATCH ? { mediaIds } : {}), // #780: a refill can't aim photos at its missing ads yet, so it uses Brand photos
          sourceFacts: sourceFactsFrom(goal, answers),
        }),
      });
      const { status, data: body } = await readCreateResponse(res, (line) => {
        if (line.type === "topUp") {
          setMakingMore(line.missing);
          setMakingMorePictures(line.kind === "picture");
        }
        slots = applyCreateLine(slots, line);
        if (!movedOnRef.current) setLive(slots);
      });
      const data = (body ?? {}) as {
        creatives?: Creative[];
        error?: string;
      };
      // The owner already moved on with the saved ads: add any new ones, never raise an error over them.
      if (movedOnRef.current && (status < 200 || status >= 300 || !data.creatives?.length)) return;
      if (status < 200 || status >= 300) {
        if (status >= 500 || status === 408) {
          const recovered = await recoverPersistedGeneration(newGenerationId, count, brief, language);
          if (recovered) return;
          setError(tn("assistant.cantConfirmSaved"));
          setPhase("chat");
          return;
        }
        setGenerationId(null);
        setError(data.error ?? tn("assistant.makeFailed"));
        setPhase("chat");
        return;
      }
      if (!data.creatives?.length) {
        const recovered = await recoverPersistedGeneration(newGenerationId, count, brief, language);
        if (recovered) return;
        setError(tn("assistant.noneCameBack"));
        setPhase("chat");
        return;
      }
      showResult(withLiveEdits(orderBySlots(slots, data.creatives!)), count, brief, language);
    } catch {
      if (movedOnRef.current) return;
      const recovered = await recoverPersistedGeneration(newGenerationId, count, brief, language);
      if (!recovered) {
        setError(tn("assistant.stillMaking"));
        setPhase("chat");
      }
    } finally {
      movedOnRef.current = false;
      useSavedRef.current = null;
      setStillMaking(0);
      setMakingMore(0);
      setLive(null);
      setTurns(withoutProgress);
      if (ownsLock) inFlightRef.current = false;
    }
  }

  const recoverPersistedGeneration = (id: string, count: number, brief: string, language?: string) => recoverGeneration(
    { businessId: business.id, tn, setPhase, setError, setGenerationId, showResult, withLiveEdits }, id, count, brief, language);

  const lastResultIndex = turns.findLastIndex((turn) => turn.role === "result");
  const flowStep = phase === "generating" || phase === "done" || lastResultIndex >= 0 ? "Create" : "Brief";
  useEffect(() => { onFlowStep?.(flowStep); }, [flowStep, onFlowStep]);

  function makeMissing() {
    const result = turns[lastResultIndex];
    if (result?.role !== "result" || !result.missing || loading || phase === "generating") return;
    const brief = (result.brief ?? prepared?.brief ?? "").trim();
    if (!brief) return;
    generate(brief, result.brief ? result.language : language, Math.min(result.missing, FULL_BATCH), true);
  }

  function retry() {
    if (!lastAction || loading) return;
    if (lastAction.type === "step") step(lastAction.answers);
    else generate(lastAction.brief, lastAction.language, lastAction.count);
  }

  function changeAnswer() {
    if (loading || lastAction?.type !== "step") return;
    const sent = lastAction.answers;
    const last = sent.at(-1);
    setError(null);
    setLastAction(null);
    if (!last) {
      setStarted(false);
      setTurns([]);
      setAnswers([]);
      return;
    }
    setAnswers(sent.slice(0, -1));
    setTurns((t) => (t.at(-1)?.role === "user" ? t.slice(0, -1) : t));
    setCustom(isTypedAnswer(last) && !isWriteYourOwnOption(last.answer) ? last.answer : "");
  }

  function answer(q: Question, text: string, displayText?: string) {
    if (loading) return;
    const next = [...answers, { question: q.question, answer: text, questionId: q.id, field: q.field, options: q.options }];
    setAnswers(next);
    setCustom("");
    setTurns((t) => [...t, { role: "user", text: displayText ?? text }]);
    step(next);
  }

  function start(reviewFirst = false) {
    if (loading) return;
    const g = goal.trim();
    if (!g) return;
    quickStartRef.current = !reviewFirst && hasCreateFacts(business);
    setQuickBrief(null);
    followConversationRef.current = true;
    setStarted(true);
    setError(null);
    setTurns([{ role: "user", text: g }]);
    step([]);
  }

  function pickLanguage(id: CreateLanguageId) {
    setLanguage(id);
    setLanguagePicked(true);
  }

  function reset(nextGoal = "", nextReference?: string) {
    if (loading || inFlightRef.current) return;
    clearDraft(business.id);
    setRecentGoals((previous) => [...previous, goal.slice(0, 500)].filter(Boolean).slice(-6));
    setGenerationId(null);
    setStarted(false);
    setTurns([]);
    setAnswers([]);
    setCustom("");
    setPhase("chat");
    setError(null);
    setLastAction(null);
    setPrepared(undefined);
    setReferenceBrief(nextReference);
    setGoal(nextGoal);
    setQuickBrief(null);
  }

  function editQuickBrief() {
    if (phase === "generating" || loading) return;
    setQuickBrief(null);
    // A new batch from the edited brief, not a recovery of the one just made.
    setGenerationId(null);
    setPhase("review");
  }

  if (!started) {
    return <AssistantStart t={t} lang={lang} business={business} goal={goal} setGoal={setGoal} opening={opening} occasions={occasions} recentGoals={recentGoals} setReferenceBrief={setReferenceBrief} language={language} pickLanguage={pickLanguage} loading={loading} start={start} />;
  }

  return (
    <section aria-label={t("conversation")} className="min-w-0">
      <div className="flex min-w-0 flex-col gap-4">
        <div
          ref={scrollRef}
          role="region"
          aria-label={t("history")}
          tabIndex={0}
          onScroll={(event) => {
            if (event.target !== event.currentTarget) return;
            const node = event.currentTarget;
            followConversationRef.current = node.scrollHeight - node.clientHeight - node.scrollTop <= 24;
          }}
          // #847: the cap keeps a long Q&A in view; finished results flow with the page so no card is clipped.
          className={cn("scrollbar-stable flex flex-col gap-3 pr-1", phase !== "done" && "lg:max-h-[62vh] lg:overflow-y-scroll")}
        >
          {turns.map((turn, i) => (
            <Fragment key={i}>
            <TurnView
              turn={turn}
              active={activeQuestion === (turn.role === "question" ? turn.question : null)}
              disabled={loading || phase !== "chat"}
              custom={custom}
              setCustom={setCustom}
              onAnswer={answer}
              onStatus={setResultStatus}
              onEdited={setResultCopy}
              onMakeMissing={i === lastResultIndex && phase !== "generating" && !loading ? makeMissing : undefined}
              brand={business}
            />
            {i === 0 && quickBrief && <QuickBrief t={t} lang={lang} brief={quickBrief} busy={phase === "generating" || loading} generating={phase === "generating"} onEdit={editQuickBrief} />}
            </Fragment>
          ))}

          {phase === "generating" && live ? (
            <CreateProgress ads={live} makingMore={makingMore} makingMorePictures={makingMorePictures} onUseSaved={() => useSavedRef.current?.()} renderReady={(creative) => <ResultCard creative={creative} brand={business} onEdited={(edited) => liveEditsRef.current.set(edited.id, edited)} />} />
          ) : (loading || phase === "generating") && (
            <div role="status" lang={lang} className="flex items-center gap-2 text-sm text-slate-500">
              <Loader2 className="h-4 w-4 animate-spin" /> {t(phase === "generating" ? "creating" : "preparing")}
            </div>
          )}
          {stillMaking > 0 && (
            <p role="status" lang={lang} className="text-sm text-slate-500">
              {stillMaking === 1 ? t("stillMakingOne") : t("stillMakingMany", { count: stillMaking })}
            </p>
          )}
        </div>

        <AssistantFooter t={t} lang={lang} phase={phase} loading={loading} prepared={prepared} setPrepared={setPrepared} language={language} pickLanguage={pickLanguage} goal={goal} error={error} canChangeAnswer={lastAction?.type === "step"} canRetry={Boolean(lastAction)} generationId={generationId} stillMaking={stillMaking} selectedIds={selectedIds} changeAnswer={changeAnswer} retry={retry} reset={reset} generate={generate} />
      </div>
    </section>
  );
}
