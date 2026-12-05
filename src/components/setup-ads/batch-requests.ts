import { publish, publishedWithin, readResult } from "@/lib/setup/batch-memory";
import { setupGoal } from "@/lib/creative/setup-picks";
import type { Business, Creative } from "@/lib/types";

const AI_ANSWER = "Let the AI decide the best option based on the brand.";
const MAX_INTERVIEW_TURNS = 4;
// #1402, #2553: the status GET allows 150 reads per 5 minutes per owner; every 10 s for 4 minutes stays well inside it.
const POLL_MS = 10_000;
const POLLS = 24;
const RATE_LIMIT_WAIT_MS = 60_000;
export const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
// The generate route stops by 300 s, so a batch whose first ad is older has ended, whatever its status says (#1289).
export const BATCH_DEADLINE_MS = 6 * 60 * 1000;

/**
 * The batch's ads once it has finished: `complete`, `failed`, `unresolved` or `ended` (finished short). `processing`
 * and `partial` (some saved, still running) keep waiting (#1402). Null when it's still running after ~4 minutes.
 */
export async function savedBatch(businessId: string, generationId: string, expected: number): Promise<Creative[] | null> {
  for (let attempt = 0; attempt < POLLS; attempt += 1) {
    const shared = readResult(businessId, generationId);
    if (shared) return shared;
    let wait = POLL_MS;
    try {
      const res = await fetch(`/api/creatives/generate?businessId=${encodeURIComponent(businessId)}&generationId=${encodeURIComponent(generationId)}&expectedCount=${expected}`, { cache: "no-store" });
      if (res.status === 404) return [];
      // #1534: every tab shares the owner's status budget; wait it out (another tab may publish meanwhile).
      if (res.status === 429) wait = Math.min(Math.max(POLL_MS, (Number(res.headers.get("Retry-After")) || 0) * 1000), RATE_LIMIT_WAIT_MS);
      if (res.ok) {
        const data = (await res.json()) as { status?: string; creatives?: Creative[] };
        if (data.status === "complete" || data.status === "failed" || data.status === "unresolved" || data.status === "ended") {
          publish(businessId, generationId, data.creatives ?? []);
          return data.creatives ?? [];
        }
      }
    } catch {
      // Keep checking; never start the generation again.
    }
    const heard = await publishedWithin(businessId, generationId, wait);
    if (heard) return heard;
  }
  return null;
}

export async function fetchBrief(business: Business, briefRef: { current: string | null }): Promise<string> {
  // "Make another" reuses this visit's brief: no second interview.
  if (briefRef.current) return briefRef.current;
  const answers: { question: string; answer: string; questionId?: string; field?: string; options?: string[] }[] = [];
  for (let turn = 0; turn < MAX_INTERVIEW_TURNS; turn += 1) {
    const res = await fetch("/api/creatives/assistant", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ businessId: business.id, goal: setupGoal(business), answers }),
      signal: AbortSignal.timeout(50_000),
    });
    const data = (await res.json()) as { ready?: boolean; brief?: string; question?: { id?: string; question: string; field?: string; options?: string[] } };
    if (!res.ok) throw new Error("assistant");
    if (data.ready && data.brief?.trim()) return (briefRef.current = data.brief.trim());
    if (!data.question) throw new Error("assistant");
    // The first-timer isn't asked: AdBrain decides from the business, as Create's "Let AdBrain decide" does.
    answers.push({ question: data.question.question, answer: AI_ANSWER, questionId: data.question.id, field: data.question.field, options: data.question.options });
  }
  throw new Error("assistant");
}
