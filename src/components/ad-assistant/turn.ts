import type { InterviewQuestion } from "@/lib/creative/interview";
import type { Creative } from "@/lib/types";

export type Question = InterviewQuestion;
export type Turn =
  | { role: "user"; text: string }
  | { role: "assistant"; text: string; progress?: boolean }
  | { role: "question"; question: Question }
  // `missing` ads failed and can be made again from the same brief (#634).
  | { role: "result"; creatives: Creative[]; missing?: number; brief?: string; language?: string };

export const RANDOM_ANSWER = "Surprise me — pick a fun, on-brand option.";
export const AI_ANSWER = "Let the AI decide the best option based on the brand.";
