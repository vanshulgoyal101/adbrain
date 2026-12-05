import type { Dispatch, MutableRefObject, SetStateAction } from "react";
import { applyCreateLine, orderBySlots, readCreateResponse, type LiveAd } from "@/components/create-progress";
import { withoutProgress } from "@/components/ad-assistant/turn-updates";
import { sourceFactsFrom } from "@/components/ad-assistant/requests";
import type { LastAction } from "@/components/ad-assistant/restore";
import type { useNotices } from "@/i18n/notices";
import { FULL_BATCH, isCreateLanguage, writeDraft, type PreparedBrief, type Turn } from "@/lib/creative/assistant-draft";
import type { InterviewAnswer } from "@/lib/creative/interview";
import type { Business, Creative } from "@/lib/types";

export type GenerateContext = {
  business: Business;
  tn: ReturnType<typeof useNotices>;
  goal: string;
  started: boolean;
  turns: Turn[];
  answers: InterviewAnswer[];
  prepared: PreparedBrief | undefined;
  recentGoals: string[];
  referenceBrief: string | undefined;
  languagePicked: boolean;
  mediaIds: string[];
  generationId: string | null;
  inFlightRef: MutableRefObject<boolean>;
  movedOnRef: MutableRefObject<boolean>;
  useSavedRef: MutableRefObject<(() => void) | null>;
  setPhase: (phase: "chat" | "review" | "generating" | "done") => void;
  setError: (error: string | null) => void;
  setLastAction: (action: LastAction) => void;
  setTurns: Dispatch<SetStateAction<Turn[]>>;
  setGenerationId: (id: string | null) => void;
  setGenerationCount: (count: number) => void;
  setLive: (live: LiveAd[] | null) => void;
  setStillMaking: (count: number) => void;
  setMakingMore: (count: number) => void;
  setMakingMorePictures: (value: boolean) => void;
  showResult: (creatives: Creative[], count: number, brief?: string, language?: string, final?: boolean) => void;
  withLiveEdits: (creatives: Creative[]) => Creative[];
  recoverPersistedGeneration: (id: string, count: number, brief: string, language?: string) => Promise<boolean>;
};

/** One paid batch: starts it, streams the ads in, and falls back to the saved status when the connection drops. */
  export async function runGenerate(ctx: GenerateContext, brief: string, language?: string, count = FULL_BATCH, fresh = false) {
  const { business, tn, goal, started, turns, answers, prepared, recentGoals, referenceBrief, languagePicked, mediaIds, generationId, inFlightRef, movedOnRef, useSavedRef, setPhase, setError, setLastAction, setTurns, setGenerationId, setGenerationCount, setLive, setStillMaking, setMakingMore, setMakingMorePictures, showResult, withLiveEdits, recoverPersistedGeneration } = ctx;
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
