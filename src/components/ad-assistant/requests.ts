import type { Question } from "@/components/ad-assistant/turn";
import { AI_ANSWER, RANDOM_ANSWER } from "@/components/ad-assistant/turn";
import type { PreparedBrief } from "@/lib/creative/assistant-draft";
import type { InterviewAnswer } from "@/lib/creative/interview";

export type StepReply = {
  ready?: boolean;
  question?: Question;
  brief?: string;
  language?: string;
  recommendations?: PreparedBrief["recommendations"];
  error?: string;
};

/** One interview step: the next question, or the prepared brief. */
export async function requestStep(body: {
  businessId: string; goal: string; answers: InterviewAnswer[]; recentGoals: string[]; referenceBrief?: string;
}): Promise<{ ok: boolean; data: StepReply }> {
  const res = await fetch("/api/creatives/assistant", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(50_000),
  });
  return { ok: res.ok, data: (await res.json()) as StepReply };
}

/** An answer the owner typed, not one of the offered options or "let the AI decide". */
export const isTypedAnswer = (answer: InterviewAnswer) =>
  !(answer.options ?? []).includes(answer.answer) && answer.answer !== AI_ANSWER && answer.answer !== RANDOM_ANSWER;

/** What the owner typed or picked themselves (not "let the AI decide"), as facts for the generation. */
export function sourceFactsFrom(goal: string, answers: InterviewAnswer[]): string[] {
  return [goal.trim().slice(0, 500), ...answers
    .filter(isTypedAnswer)
    .map((answer) => answer.answer.trim().slice(0, 500))].filter(Boolean).slice(0, 12);
}
