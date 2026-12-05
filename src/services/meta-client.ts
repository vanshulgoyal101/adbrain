// #3165: routes and components reach Meta's read client through this service, never lib/meta/client directly.
export {
  CampaignDeliveryError,
  CampaignGoneError,
  MetaError,
  MetaThrottledError,
  friendlyMetaError,
  isMetaReadInterruption,
  isMetaReauthError,
  metaErrorCode,
  optionalAdResultsFailure,
} from "@/lib/meta/client";
export type {
  AdResult,
  AdReview,
  CampaignDeliverySnapshot,
  CappedActivation,
  LeadForm,
  PausedCampaignTree,
} from "@/lib/meta/client";
