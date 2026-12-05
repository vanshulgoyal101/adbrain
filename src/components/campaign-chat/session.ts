import type { PlannerQuestion, PlannerAnswer as Answer, PlannerLLMResult } from "@/lib/campaign/planner";

export type Turn =
  | { role: "user"; text: string }
  | { role: "questions"; questions: PlannerQuestion[] }
  | { role: "summary"; text: string };

/** The part of the interview worth keeping when the tab changes. */
export interface ChatSession {
  goal: string;
  started: boolean;
  turns: Turn[];
  collected: Answer[];
  pending?: { goal: string; answers: Answer[] } | null;
  handoff?: PlannerLLMResult["handoff"];
}

export function reviveSession(raw: unknown): ChatSession | null {
  const s = raw as Partial<ChatSession> | null;
  if (!s || typeof s.goal !== "string" || !Array.isArray(s.turns)) return null;
  return {
    goal: s.goal,
    started: s.started === true,
    turns: s.turns,
    collected: Array.isArray(s.collected) && s.collected.every(answer => answer && typeof answer.question === "string" && typeof answer.answer === "string") ? s.collected : [],
    pending: s.pending && typeof s.pending.goal === "string" && Array.isArray(s.pending.answers)
      && s.pending.answers.every((answer) => answer && typeof answer.question === "string" && typeof answer.answer === "string")
      ? s.pending : null,
    handoff: s.handoff && ["no_progress", "interview_limit"].includes(s.handoff.reason) && typeof s.handoff.message === "string" ? s.handoff : undefined,
  };
}
