import { FULL_BATCH, type Turn } from "@/lib/creative/assistant-draft";
import type { Creative } from "@/lib/types";

export const withoutProgress = (turns: Turn[]) => turns.filter((turn) => !(turn.role === "assistant" && turn.progress));

export function withStatus(turns: Turn[], id: string, status: "draft" | "approved"): Turn[] {
  return turns.map((turn) => turn.role === "result"
    ? { ...turn, creatives: turn.creatives.map((c) => (c.id === id ? { ...c, status } : c)) }
    : turn);
}

/** The fields an owner's edit on a card changes. */
export function pickEditable({ headline, primary_text, cta, generation, image_url }: Creative) {
  return { headline, primary_text, cta, generation, image_url };
}

export function withEditedCopy(turns: Turn[], edited: Creative): Turn[] {
  return turns.map((turn) => turn.role === "result"
    ? { ...turn, creatives: turn.creatives.map((c) => (c.id === edited.id ? { ...c, ...pickEditable(edited) } : c)) }
    : turn);
}

/** Adds a finished (or partly finished) batch: a new result, or more ads on the last one. */
export function withResult(turns: Turn[], { creatives, count, brief, language, final, movedOn }: {
  creatives: Creative[]; count: number; brief?: string; language?: string; final: boolean; movedOn: boolean;
}): Turn[] {
  // While a generation is still running, the rest may yet arrive; don't offer to remake them.
  const missing = final ? Math.max(0, count - creatives.length) : 0;
  if (movedOn) {
    // The owner already has the saved ads on screen; add only the ones that are new.
    const index = turns.findLastIndex((turn) => turn.role === "result");
    if (index < 0) return [...withoutProgress(turns), { role: "result", creatives, missing, brief, language }];
    return withoutProgress(turns.map((turn, i) => {
      if (i !== index || turn.role !== "result") return turn;
      const shown = new Set(turn.creatives.map((c) => c.id));
      const merged = [...turn.creatives, ...creatives.filter((c) => !shown.has(c.id))];
      return { ...turn, creatives: merged, missing: final ? Math.max(0, count - merged.length) : 0 };
    }));
  }
  const settled = withoutProgress(turns);
  const index = count < FULL_BATCH ? settled.findLastIndex((turn) => turn.role === "result") : -1;
  if (index < 0) return [...settled, { role: "result", creatives, missing, brief, language }];
  return settled.map((turn, i) => (i === index && turn.role === "result"
    ? { ...turn, creatives: [...turn.creatives, ...creatives], missing }
    : turn));
}

export function applyLiveEdits(creatives: Creative[], edits: Map<string, Creative>): Creative[] {
  return creatives.map((c) => {
    const edited = edits.get(c.id);
    return edited ? { ...c, ...pickEditable(edited) } : c;
  });
}
