<<<<<<< HEAD
// #3166: the route-facing door to managed Meta accounts; routes import this, never lib/meta/managed-*.
export { managedFail, ownedManagedAttempt } from "@/lib/meta/managed-attempt";
export { adminPages, linkManagedPage, META_PAGE_CREATE_URL } from "@/lib/meta/managed-page";
export type { ManagedAccountStore } from "@/lib/meta/managed-page";
export { runManagedProvisioning, runnerDeps } from "@/lib/meta/managed-provision-runner";
=======
/** #3172: managed-account (2-Tier) reads for routes: the feature switch, the WhatsApp check and the parent account's health. */
export { managedAccountsEnabled } from "@/lib/meta/managed-account";
export { checkManagedWhatsApp } from "@/lib/meta/managed-whatsapp";
export { checkParentAccess } from "@/lib/meta/parent";
>>>>>>> 67e08fd6e (#3172 R1: cron, managed and campaign routes use services, not lib/meta (12 → 0))
