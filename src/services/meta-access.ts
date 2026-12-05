// #3164 (#1792 R1): the one place routes, pages and components reach Meta access checks and the connected client.
export { canUseMetaConnect, metaAppReviewPending } from "@/lib/meta/pilot-access";
export { getMetaConnection, metaClientForBusiness } from "@/lib/meta/credentials";
export type { MetaConnection } from "@/lib/meta/credentials";
