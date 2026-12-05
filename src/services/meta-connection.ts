/** #3161: the route-facing door to the Meta connection checks; routes and pages import this, never `lib/meta/connection-access`. */
export {
  ConnectionAccessError,
  getConnectionStatus,
  getOwnedConnectionAttempt,
  recheckMetaConnection,
  requireOwnedBusiness,
  requireScheduledBusiness,
  withMetaConnection,
} from "@/lib/meta/connection-access";
export type { AuthorizedBusiness } from "@/lib/meta/connection-access";
