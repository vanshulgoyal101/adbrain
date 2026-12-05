import type { useNotices } from "@/i18n/notices";
import type { Creative } from "@/lib/types";

export type RecoverContext = {
  businessId: string;
  tn: ReturnType<typeof useNotices>;
  setPhase: (phase: "chat") => void;
  setError: (error: string | null) => void;
  setGenerationId: (id: string | null) => void;
  showResult: (creatives: Creative[], count: number, brief?: string, language?: string, final?: boolean) => void;
  withLiveEdits: (creatives: Creative[]) => Creative[];
};

/** Reconciles a generation the browser lost track of by polling its saved status (never retries the paid run). */
export async function recoverGeneration(
ctx: RecoverContext, generationId: string, count: number, brief: string, language?: string,
): Promise<boolean> {
const { businessId, tn, setPhase, setError, setGenerationId, showResult, withLiveEdits } = ctx;
  for (let attempt = 0; attempt < 15; attempt += 1) {
    try {
      const res = await fetch(
        `/api/creatives/generate?businessId=${encodeURIComponent(businessId)}&generationId=${encodeURIComponent(generationId)}&expectedCount=${count}`,
        { cache: "no-store" },
      );
      if (res.status === 429) {
        setPhase("chat");
        setError(tn("assistant.tooManyChecks"));
        return true;
      }
      if (res.ok) {
        const data = (await res.json()) as {
          status?: "processing" | "partial" | "complete" | "failed" | "unresolved" | "ended";
          creatives?: Creative[];
        };
        if (data.creatives?.length) {
          showResult(withLiveEdits(data.creatives!), count, brief, language, data.status !== "partial" && data.status !== "processing");
          if (data.status === "partial") {
            setError(tn("assistant.finishedWhileReconnecting"));
          }
          return true;
        }
        if (data.status === "failed") {
          setGenerationId(null);
          setPhase("chat");
          setError(tn("assistant.attemptFailed"));
          return true;
        }
        if (data.status === "unresolved") {
          setPhase("chat");
          setError(tn("assistant.heldForCheck"));
          return true;
        }
      }
    } catch {
      // Keep reconciling transient status failures without retrying generation.
    }
    await new Promise((resolve) => window.setTimeout(resolve, 2_000));
  }
  return false;
}
