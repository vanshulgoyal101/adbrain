// #3174 (#1792 R1): what server pages read about a business's Meta setup, so pages never import src/lib/meta.
export { readWhatsAppStatus } from "@/lib/meta/whatsapp-status";
export type { WhatsAppStatus } from "@/lib/meta/whatsapp-status";
export { readSetupChecklist } from "@/lib/meta/setup-status";
export { managedAccountsEnabledFor } from "@/lib/meta/managed-account";
export { metaOAuthConfigured } from "@/lib/meta/oauth";
