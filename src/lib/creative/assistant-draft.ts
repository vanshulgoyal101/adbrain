import type { InterviewAnswer, InterviewQuestion } from "@/lib/creative/interview";
import { CREATE_LANGUAGES, type CreateLanguageId } from "@/lib/languages";
import type { Business, Creative } from "@/lib/types";

export type Turn =
  | { role: "user"; text: string }
  | { role: "assistant"; text: string; progress?: boolean }
  | { role: "question"; question: InterviewQuestion }
  // `missing` ads failed and can be made again from the same brief (#634).
  | { role: "result"; creatives: Creative[]; missing?: number; brief?: string; language?: string };

type Answer = InterviewAnswer;
export type PreparedBrief = { brief: string; language?: string; recommendations?: { label: string; prompt: string }[] };
export const FULL_BATCH = 3;

export interface Draft {
  goal: string;
  started: boolean;
  turns: Turn[];
  answers: Answer[];
  phase: "chat" | "review" | "done";
  prepared?: PreparedBrief;
  recentGoals?: string[];
  generationId?: string;
  /** How many ads `generationId` asked for: 3, or fewer when making the missing ones (#634). */
  generationCount?: number;
  referenceBrief?: string;
  language?: CreateLanguageId;
  languagePicked?: boolean;
}

export function isCreateLanguage(value: unknown): value is CreateLanguageId {
  return CREATE_LANGUAGES.some((language) => language.id === value);
}

const draftKey = (businessId: string) => `adbrain:assistant:${businessId}`;

/**
 * Session-scoped draft so navigating to another tab and back doesn't throw away
 * a half-finished conversation. Only settled phases are kept — a request that
 * was in flight when the page unmounted can't be resumed.
 */
export function readDraft(businessId: string): Draft | null {
  try {
    const raw = sessionStorage.getItem(draftKey(businessId));
    if (!raw) return null;
    const d = JSON.parse(raw) as Partial<Draft>;
    if (typeof d.goal !== "string" || !Array.isArray(d.turns)) return null;
    return {
      goal: d.goal,
      started: d.started === true,
      turns: d.turns as Turn[],
      answers: Array.isArray(d.answers) ? (d.answers as Answer[]) : [],
      phase: d.phase === "done" ? "done" : d.phase === "review" ? "review" : "chat",
      prepared: typeof d.prepared?.brief === "string" ? {
        brief: d.prepared.brief.slice(0, 2000),
        language: typeof d.prepared.language === "string" ? d.prepared.language : undefined,
        recommendations: Array.isArray(d.prepared.recommendations) ? d.prepared.recommendations.filter((item) => typeof item?.label === "string" && typeof item?.prompt === "string").slice(0, 3).map((item) => ({ label: item.label.slice(0, 80), prompt: item.prompt.slice(0, 500) })) : undefined,
      } : undefined,
      recentGoals: Array.isArray(d.recentGoals) ? d.recentGoals.filter((item): item is string => typeof item === "string").slice(-6) : [],
      generationId: typeof d.generationId === "string" && /^[0-9a-f-]{36}$/i.test(d.generationId) ? d.generationId : undefined,
      generationCount: Number.isInteger(d.generationCount) && d.generationCount! >= 1 && d.generationCount! <= FULL_BATCH ? d.generationCount : undefined,
      referenceBrief: typeof d.referenceBrief === "string" ? d.referenceBrief.slice(0, 2000) : undefined,
      language: isCreateLanguage(d.language) ? d.language : undefined,
      languagePicked: d.languagePicked === true,
    };
  } catch {
    return null;
  }
}

export function writeDraft(businessId: string, draft: Draft): void {
  try {
    sessionStorage.setItem(draftKey(businessId), JSON.stringify(draft));
  } catch {
    // Private mode or a full quota — losing the draft is not worth throwing.
  }
}

export function clearDraft(businessId: string): void {
  try {
    sessionStorage.removeItem(draftKey(businessId));
  } catch {
    // Ignore — see writeDraft.
  }
}

/** #1004 (CPO wording): the Brand facts the 3 ads will use (areas, then the offer or else a proof point), above 'Make 3 ads'. */
export function createFactsLine(business: Pick<Business, "locations" | "offers" | "usps">): string {
  const first = (values?: string[] | null) => (values ?? []).map((value) => value.trim()).filter(Boolean);
  const cut = (value: string) => (value.length > 40 ? `${value.slice(0, 39).trimEnd()}…` : value);
  // #1034: Create sends every Brand area, so none is dropped here: the first 3, then how many more.
  const areas = first(business.locations);
  const places = areas.slice(0, 3).join(", ") + (areas.length > 3 ? ` +${areas.length - 3} more` : "");
  const offer = first(business.offers)[0];
  const proof = offer ? undefined : first(business.usps)[0];
  const facts = [places, offer && `offer: ${cut(offer)}`, proof && `proof: ${cut(proof)}`].filter(Boolean).join(" · ");
  return `Your 3 ads will use: ${facts}`;
}
