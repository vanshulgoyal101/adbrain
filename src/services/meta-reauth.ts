/** #3172: how cron routes tell a dead Meta token from a real failure and list the business once; routes import this, never `lib/meta/reauth`. */
export { isTokenFailure, reauthEntry, recordMetaErrors } from "@/lib/meta/reauth";
export type { ReauthEntry } from "@/lib/meta/reauth";
