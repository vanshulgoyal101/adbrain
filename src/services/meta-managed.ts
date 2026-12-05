// #3166: the route-facing door to managed Meta accounts; routes import this, never lib/meta/managed-*.
export { managedFail, ownedManagedAttempt } from "@/lib/meta/managed-attempt";
export { adminPages, linkManagedPage, META_PAGE_CREATE_URL } from "@/lib/meta/managed-page";
export type { ManagedAccountStore } from "@/lib/meta/managed-page";
export { runManagedProvisioning, runnerDeps } from "@/lib/meta/managed-provision-runner";
