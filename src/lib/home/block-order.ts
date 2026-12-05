/** The Home banners that can ask for the owner's attention (#3340). */
export type HomeSignal = "spend" | "rejected" | "waiting" | "checking";

/** Most urgent first: money going wrong, ads Meta refused, a person waiting, then a calm "Meta is checking". */
const URGENCY: readonly HomeSignal[] = ["spend", "rejected", "waiting", "checking"];

/** What fits above the next step on a 390 px screen after the header; the rest wait below it on a phone. */
export const FIRST_SCREEN_SIGNALS = 2;

/**
 * #3340: one ordering rule for Home's banners. `present` are the signals Home has; `covered` are the ones another block
 * (e.g. "needs you today") already shows, which are dropped so nothing is said twice. "Checking" never sits beside a
 * rejection: the rejection is the answer.
 */
export function planHomeSignals(present: Iterable<HomeSignal>, covered: Iterable<HomeSignal> = []) {
  const have = new Set(present);
  const skip = new Set(covered);
  if (have.has("rejected")) have.delete("checking");
  const ordered = URGENCY.filter((signal) => have.has(signal) && !skip.has(signal));
  return { first: ordered.slice(0, FIRST_SCREEN_SIGNALS), later: ordered.slice(FIRST_SCREEN_SIGNALS) };
}
