// #3166: routes and pages parse Meta connect payloads through this door; the schemas stay in lib/meta/connect-contracts.
export { attemptDtoSchema, connectIntentSchema } from "@/lib/meta/connect-contracts";
export type { ConnectIntent } from "@/lib/meta/connect-contracts";
