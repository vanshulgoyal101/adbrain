import type { Dispatch, SetStateAction } from "react";
import type { useNotices } from "@/i18n/notices";
import { FULL_BATCH, isCreateLanguage, readDraft, type PreparedBrief, type Turn } from "@/lib/creative/assistant-draft";
import type { InterviewAnswer } from "@/lib/creative/interview";
import { takePendingIdea } from "@/lib/ideas/pending";
import type { CreateLanguageId } from "@/lib/languages";

type Set<T> = Dispatch<SetStateAction<T>>;
export type LastAction = { type: "step"; answers: InterviewAnswer[] } | { type: "generate"; brief: string; language?: string; count?: number } | null;

type Setters = {
  setGoal: Set<string>; setStarted: Set<boolean>; setTurns: Set<Turn[]>; setAnswers: Set<InterviewAnswer[]>;
  setPhase: Set<"chat" | "review" | "generating" | "done">; setPrepared: Set<PreparedBrief | undefined>;
  setRecentGoals: Set<string[]>; setReferenceBrief: Set<string | undefined>; setGenerationId: Set<string | null>;
  setGenerationCount: Set<number>; setLanguage: Set<CreateLanguageId>; setLanguagePicked: Set<boolean>;
  setLastAction: Set<LastAction>; setError: Set<string | null>;
};

/** Puts the saved draft (or a pending idea from /ideas) back on screen after mount. */
export function restoreDraft(businessId: string, tn: ReturnType<typeof useNotices>, set: Setters) {
  const { setGoal, setStarted, setTurns, setAnswers, setPhase, setPrepared, setRecentGoals, setReferenceBrief, setGenerationId, setGenerationCount, setLanguage, setLanguagePicked, setLastAction, setError } = set;
  const saved = readDraft(businessId);
  // "Make one like this" from /ideas starts a fresh goal instead of the last session (#289).
  const idea = takePendingIdea();
  if (idea) setGoal(idea);
  else if (saved) {
    setGoal(saved.goal);
    setStarted(saved.started);
    setTurns(saved.turns);
    setAnswers(saved.answers);
    setPhase(saved.phase);
    setPrepared(saved.prepared);
    setRecentGoals(saved.recentGoals ?? []);
    setReferenceBrief(saved.referenceBrief);
    setGenerationId(saved.generationId ?? null);
    setGenerationCount(saved.generationCount ?? FULL_BATCH);
    // Older drafts kept only the interview's language on the prepared brief.
    const savedLanguage = saved.language ?? (isCreateLanguage(saved.prepared?.language) ? saved.prepared.language : undefined);
    if (savedLanguage) setLanguage(savedLanguage);
    setLanguagePicked(saved.languagePicked === true);
    if (saved.generationId && saved.phase !== "done" && saved.prepared) {
      setPhase("chat");
      setLastAction({ type: "generate", ...saved.prepared, count: saved.generationCount });
      setError(tn("assistant.earlierRunning"));
    } else if (saved.started && saved.phase === "chat" && saved.turns.at(-1)?.role === "user") {
      setLastAction({ type: "step", answers: saved.answers });
      setError(tn("assistant.interrupted"));
    }
  }
}
