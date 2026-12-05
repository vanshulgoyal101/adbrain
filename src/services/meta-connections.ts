// #3165: routes reach the Meta connection store through this service, never lib/meta/connection-repository directly.
export {
  attachAttemptToken,
  claimConnectionAttempt,
  markAttemptCancelled,
  markAttemptDiscovering,
  markAttemptDiscoveryResult,
  commitSelectedConnection,
  createBrowserBinding,
  createConnectionAttempt,
  getConnectionAttempt,
  markAttemptFailed,
  saveEncryptedMetaToken,
} from "@/lib/meta/connection-repository";
