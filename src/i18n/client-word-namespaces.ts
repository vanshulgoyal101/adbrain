/** #3263: the namespaces browser components read; the (app) layout sends only these, in the owner's language.
 * Kept out of the "use client" module: a server file importing a value from there gets a client reference, not the array (#3291). */
export const CLIENT_WORD_NAMESPACES = ["creative", "workQueue", "setup", "pauseAll", "home", "pilotDay7", "settings", "errors"] as const;
export type ClientWordNamespace = (typeof CLIENT_WORD_NAMESPACES)[number];
