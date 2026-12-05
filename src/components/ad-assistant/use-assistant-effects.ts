import { useEffect, useLayoutEffect, useRef, type RefObject } from "react";
import { clearDraft, writeDraft, type Draft, type Turn } from "@/lib/creative/assistant-draft";

/** Saves the conversation after each change once restored, and clears it when it is empty again. */
export function useDraftPersistence(businessId: string, restored: boolean, state: Omit<Draft, "phase" | "generationId" | "recentGoals"> & { phase: Draft["phase"] | "generating"; generationId: string | null; recentGoals: string[] }) {
  const { goal, started, turns, answers, phase, prepared, recentGoals, generationId, generationCount, referenceBrief, language, languagePicked } = state;
  useEffect(() => {
    if (!restored) return;
    if (!goal && !started && turns.length === 0 && !recentGoals.length && !languagePicked) {
      clearDraft(businessId);
      return;
    }
    writeDraft(businessId, {
      goal,
      started,
      turns,
      answers,
      phase: phase === "generating" ? "chat" : phase,
      prepared,
      recentGoals,
      generationId: generationId ?? undefined,
      generationCount,
      referenceBrief,
      language,
      languagePicked,
    });
  }, [restored, businessId, goal, started, turns, answers, phase, prepared, recentGoals, referenceBrief, generationId, generationCount, language, languagePicked]);
}

/** Keeps the chat scrolled to the newest turn; a new result opens at its heading. */
export function useConversationScroll(turns: Turn[], loading: boolean, live: unknown): { scrollRef: RefObject<HTMLDivElement | null>; followConversationRef: RefObject<boolean> } {
  const scrollRef = useRef<HTMLDivElement>(null);
  const followConversationRef = useRef(true);
  const resultCountRef = useRef(0);
  useLayoutEffect(() => {
    const node = scrollRef.current;
    const results = turns.filter((turn) => turn.role === "result").length;
    const newResult = results > resultCountRef.current;
    resultCountRef.current = results;
    if (!node) return;
    // On a phone the cards stack, so open new results at their heading, not at the last card.
    if (newResult) {
      const headings = node.querySelectorAll<HTMLElement>("[data-result-heading]");
      headings[headings.length - 1]?.scrollIntoView?.({ block: "start", behavior: "instant" });
      return;
    }
    if (!followConversationRef.current) return;
    if (node.scrollHeight > node.clientHeight) node.scrollTo({ top: node.scrollHeight, behavior: "instant" });
    else node.lastElementChild?.scrollIntoView?.({ block: "end", behavior: "instant" });
  }, [turns, loading, live]);
  return { scrollRef, followConversationRef };
}
