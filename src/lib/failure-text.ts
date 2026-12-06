/**
 * What to show when a request failed. A message the server sent was thrown as a plain Error and is
 * already in the owner's words. A lost connection ("Failed to fetch", "Load failed"), a timeout or a
 * reply that wasn't JSON is the browser's own English text, so those get the screen's fallback instead.
 */
export function failureText(reason: unknown, fallback: string): string {
  if (!(reason instanceof Error) || !reason.message.trim()) return fallback;
  if (reason instanceof TypeError || reason instanceof SyntaxError || reason instanceof RangeError) return fallback;
  if (["AbortError", "TimeoutError", "NetworkError"].includes(reason.name)) return fallback;
  // #3462: a client-built developer sentence ("AdBrain returned an invalid connection response.") is not for owners.
  if ((reason as { ownerWords?: boolean }).ownerWords === false) return fallback;
  return reason.message;
}
