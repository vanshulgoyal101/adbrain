/** A signed-out answer (401) from any step; one banner tells the owner and offers sign-in, and the draft stays. */
export const SIGNED_OUT_EVENT = "adbrain:signed-out";

export function reportSignedOut(): void {
  if (typeof window !== "undefined") window.dispatchEvent(new Event(SIGNED_OUT_EVENT));
}

/** True for a step failure that is only "you are signed out"; the banner already says so, so no raw server text is shown. */
export function isSignedOut(reason: unknown): boolean {
  return reason instanceof Error && (reason as { code?: string }).code === "UNAUTHENTICATED";
}
