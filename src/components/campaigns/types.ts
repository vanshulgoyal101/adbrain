import type { ComposerDestination } from "@/components/campaign-destination";
import type { TargetingValue } from "@/components/targeting-controls";
import type { Words } from "@/i18n/words";
import type { DraftDTO } from "@/lib/campaign/connect-contracts";
import type { CampaignSpend } from "@/lib/campaign/spend";
import type { WhatsAppLanguage } from "@/lib/campaign/whatsapp-greeting";
import type { WhatsAppTemplate } from "@/lib/campaign/whatsapp-template";
import type { WhatsAppNumberSource } from "@/lib/types/campaign";
import type { AdReview, LeadForm } from "@/lib/meta/client";
import type { Business, Campaign, CampaignResult, Creative } from "@/lib/types";

export type ComposerSetup = {
  selected: Set<string>;
  budget: number;
  destination: ComposerDestination;
  websiteGoal: import("@/lib/types/campaign").WebsiteGoal;
  whatsappNumber: string;
  whatsappNumberSource?: WhatsAppNumberSource;
  whatsappNumberChoiceId?: string;
  whatsappLanguage?: WhatsAppLanguage;
  /** #840: this campaign's own WhatsApp message ("Edit for this campaign"). */
  whatsappMessage?: WhatsAppTemplate | null;
  leadFormId: string;
  /** The name the owner typed; null keeps the #1151 default. */
  name: string | null;
  targeting: TargetingValue;
  draftGoal: string;
  includedNames: string;
  excludedNames: string;
  abTest: boolean;
  animateImage?: boolean;
  creationMode: string;
  showComposer: boolean;
};

export type CampaignsProps = {
  business: Business;
  approved: Creative[];
  initialCampaigns: Campaign[];
  initialNextCursor?: string | null;
  /** #847: drafts read on the server, so the Saved drafts line is in the first paint (no layout shift); the client still refreshes them. */
  initialDrafts?: DraftDTO[];
  initialResults: Record<string, CampaignResult>;
  /** #781: owner-scoped IDs classified as videos on the server when video uploads are enabled. */
  videoAssetIds?: string[];
  /** The server authorized this business for the media pilot; Review and launch recheck it. */
  mediaPilotEnabled?: boolean;
  /** #1003: one id per server render, so a replayed page (browser back) refetches its list. */
  renderId?: string;
  leadForms: LeadForm[];
  leadFormError: string | null;
  metaReady: boolean;
  adAccountId: string;
  /** Opened from Review: start a new campaign with these ads (non-approved IDs are ignored); with `review` (#1004, from Create) Review opens on its own once the composer has settled. */
  newCampaign?: { creativeIds: string[]; review?: boolean; /** #1271: the daily budget chosen on Go live. */ budget?: number };
  /** #783: show "Which ad worked" on launched campaign cards (`AD_RESULTS_ENABLED`). */
  adResults?: boolean;
  /** #1307: AdBrain's pooled WhatsApp runs (#588 ledger) for Review's "What to expect"; null keeps the recorded figures. */
  whatsappLedger?: { chats: number; spendRupees: number } | null;
  /** #1342: the Settings weekly cap and the live campaigns' budgets (read on the server); null when they couldn't be read. */
  weeklyCap?: { capRupees: number | null; active: CampaignSpend[] } | null;
  /** #1438: the results card's words in the owner's language; English without. */
  verdictWords?: Words<"verdict">;
  /** #1438: the list header, filters and sync lines in the owner's language. */
  campaignWords?: Words<"campaigns">; whatsappWords?: Words<"whatsappMessage">;
  /** #1838: until when Meta asked us to wait before checking again; launched cards say their numbers may be old. */
  metaWaitUntil?: string | null;
  /** #2273: the team's own accounts see the no-Facebook-Reels test control (internal-accounts.ts). */
  internal?: boolean;
};

export type { AdReview, LeadForm };
