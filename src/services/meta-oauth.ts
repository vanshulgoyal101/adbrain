// #3166: the route-facing door to the Meta sign-in, account selection and connection changes; routes import this, never lib/meta/*.
export {
  buildLoginUrl,
  discoverMetaAssets,
  exchangeCodeForToken,
  exchangeForLongLivedToken,
  inspectMetaToken,
  metaOAuthConfigured,
  oauthRedirectUri,
  signState,
  verifyMetaSignedRequest,
  verifyState,
} from "@/lib/meta/oauth";
export { buildCandidateDTOs, buildDiscoveryPairs, decideSelection } from "@/lib/meta/selection";
export { retryConnectionDiscovery } from "@/lib/meta/retry-discovery";
export { startSelectionChange } from "@/lib/meta/change-selection";
