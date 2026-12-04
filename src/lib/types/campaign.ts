/** #1824: campaign tables and functions of the `public` schema (moved from types.ts; part of `Database`). */
import type { Json } from "./json";
import type { Database } from "./database";
/** #2595: where a lead lands. WhatsApp is the default; narrow with `Exclude<>` where a path cannot handle one yet. */
export type LeadDestination = "whatsapp" | "instant_form" | "call" | "website";
export type WebsiteGoal = "visits" | "leads" | "sales";
export type CampaignStatus = "draft" | "active" | "paused" | "completed";

export type CampaignTables = {
  campaigns: {
    Row: {
      destination?: LeadDestination | "mixed" | "unknown";
      id: string;
      business_id: string;
      name: string | null;
      objective: string;
      daily_budget: number | null;
      status: CampaignStatus;
      meta_campaign_id: string | null;
      meta_adset_id: string | null;
      meta_ad_ids: string[];
      meta_ad_account_id: string | null;
      meta_page_id: string | null;
      /** #2711: the pixel a website leads/sales campaign was bought with; null otherwise. */
      meta_pixel_id?: string | null;
      meta_connection_generation: number | null;
      creative_ids: string[];
      raw: Json | null;
      launched_at: string | null;
      created_at: string;
    };
    Insert: {
      id?: string;
      business_id: string;
      name?: string | null;
      objective: string;
      destination?: LeadDestination | "mixed" | "unknown";
      daily_budget?: number | null;
      status?: CampaignStatus;
      meta_campaign_id?: string | null;
      meta_adset_id?: string | null;
      meta_ad_ids?: string[];
      meta_ad_account_id?: string | null;
      meta_page_id?: string | null;
      meta_pixel_id?: string | null;
      meta_connection_generation?: number | null;
      creative_ids?: string[];
      raw?: Json | null;
      launched_at?: string | null;
      created_at?: string;
    };
    Update: Partial<Database["public"]["Tables"]["campaigns"]["Insert"]>;
    Relationships: [];
  };
  campaign_drafts: {
    Row: {
      id: string;
      business_id: string;
      owner_id: string;
      version: number;
      input: Json;
      expires_at: string;
      created_at: string;
      updated_at: string;
    };
    Insert: {
      id?: string;
      business_id: string;
      owner_id: string;
      version?: number;
      input: Json;
      expires_at: string;
      created_at?: string;
      updated_at?: string;
    };
    Update: Partial<Database["public"]["Tables"]["campaign_drafts"]["Insert"]>;
    Relationships: [];
  };
  campaign_operations: {
    Row: {
      id: string;
      business_id: string;
      draft_id: string;
      campaign_id: string | null;
      draft_version: number;
      connection_generation: number;
      kind: "campaign_create";
      idempotency_key: string;
      request_hash: string;
      state: "pending" | "running" | "succeeded" | "failed" | "needs_reconciliation";
      phase: "campaign" | "adset" | "creative" | "ad" | "reconcile" | "complete";
      lease_until: string | null;
      attempt_count: number;
      payload: Json;
      result: Json | null;
      external_ids: Json;
      sanitized_error: string | null;
      created_at: string;
      updated_at: string;
    };
    Insert: {
      id?: string;
      business_id: string;
      draft_id: string;
      campaign_id?: string | null;
      draft_version: number;
      connection_generation: number;
      kind?: "campaign_create";
      idempotency_key: string;
      request_hash: string;
      state?: "pending" | "running" | "succeeded" | "failed" | "needs_reconciliation";
      phase?: "campaign" | "adset" | "creative" | "ad" | "reconcile" | "complete";
      lease_until?: string | null;
      attempt_count?: number;
      payload?: Json;
      result?: Json | null;
      external_ids?: Json;
      sanitized_error?: string | null;
      created_at?: string;
      updated_at?: string;
    };
    Update: Partial<Database["public"]["Tables"]["campaign_operations"]["Insert"]>;
    Relationships: [];
  };
  campaign_results: {
    Row: {
      destination?: LeadDestination | "mixed" | "unknown";
      period_start?: string | null;
      period_end?: string | null;
      id: string;
      campaign_id: string;
      impressions: number;
      clicks: number;
      leads: number;
      spend: number;
      cpl: number | null;
      conversations?: number | null;
      cost_per_conversation?: number | null;
      whatsapp_opens?: number | null;
      /** #2601: website campaigns' landing-page views (their result); 0 for other destinations. */
      landing_page_views?: number;
      /** Website link clicks; null/absent means not read, not zero. */
      link_clicks?: number | null;
      /** Null means Meta did not report a conversion count; zero is a reported zero. */
      conversions?: number | null;
      /** True means the count was reported, including zero; false means unavailable. */
      conversions_available?: boolean;
      /** Null means Meta did not report a conversion value. */
      conversion_value?: number | null;
      fetched_at: string;
    };
    Insert: {
      id?: string;
      campaign_id: string;
      impressions?: number;
      destination?: LeadDestination | "mixed" | "unknown";
      period_start?: string | null;
      period_end?: string | null;
      clicks?: number;
      leads?: number;
      spend?: number;
      cpl?: number | null;
      conversations?: number | null;
      cost_per_conversation?: number | null;
      whatsapp_opens?: number | null;
      landing_page_views?: number;
      link_clicks?: number | null;
      conversions?: number | null;
      conversions_available?: boolean;
      conversion_value?: number | null;
      fetched_at?: string;
    };
    Update: Partial<
      Database["public"]["Tables"]["campaign_results"]["Insert"]
    >;
    Relationships: [{
      foreignKeyName: "campaign_results_campaign_id_fkey";
      columns: ["campaign_id"];
      isOneToOne: false;
      referencedRelation: "campaigns";
      referencedColumns: ["id"];
    }];
  };
  ad_results: {
    Row: {
      id: string;
      business_id: string;
      campaign_id: string;
      meta_ad_id: string;
      ad_name: string | null;
      effective_status: string | null;
      period_start: string | null;
      period_end: string | null;
      delivered: boolean;
      impressions: number;
      link_clicks: number;
      conversations: number;
      leads: number;
      spend_paise: number;
      synced_at: string;
      landing_page_views?: number;
      conversions?: number | null;
      /** True means the count was reported, including zero; false means unavailable. */
      conversions_available?: boolean;
      conversion_value?: number | null;
    };
    Insert: {
      id?: string;
      business_id: string;
      campaign_id: string;
      meta_ad_id: string;
      ad_name?: string | null;
      effective_status?: string | null;
      period_start?: string | null;
      period_end?: string | null;
      delivered?: boolean;
      impressions?: number;
      link_clicks?: number;
      conversations?: number;
      leads?: number;
      spend_paise?: number;
      synced_at?: string;
      landing_page_views?: number;
      conversions?: number | null;
      conversions_available?: boolean;
      conversion_value?: number | null;
    };
    Update: Partial<Database["public"]["Tables"]["ad_results"]["Insert"]>;
    Relationships: [{
      foreignKeyName: "ad_results_business_id_fkey";
      columns: ["business_id"];
      isOneToOne: false;
      referencedRelation: "businesses";
      referencedColumns: ["id"];
    }, {
      foreignKeyName: "ad_results_business_id_campaign_id_fkey";
      columns: ["business_id", "campaign_id"];
      isOneToOne: false;
      referencedRelation: "campaigns";
      referencedColumns: ["business_id", "id"];
    }];
  };
  spend_limits: {
    Row: {
      business_id: string;
      weekly_cap_rupees: number | null;
      alert_pct: number;
      auto_pause: boolean;
      updated_at: string;
    };
    Insert: {
      business_id: string;
      weekly_cap_rupees?: number | null;
      alert_pct?: number;
      auto_pause?: boolean;
      updated_at?: string;
    };
    Update: Partial<
      Database["public"]["Tables"]["spend_limits"]["Insert"]
    >;
    Relationships: [];
  };
};

export type CampaignFunctions = {
  enqueue_campaign_operation: {
    Args: { p_operation_id: string; p_input: Json; p_request_hash: string };
    Returns: Database["public"]["Tables"]["campaign_operations"]["Row"][];
  };
  claim_next_campaign_job: {
    Args: Record<string, never>;
    Returns: Database["public"]["Tables"]["campaign_operations"]["Row"][];
  };
  delete_campaign_draft_if_version: {
    Args: { p_draft_id: string; p_expected_version: number };
    Returns: Database["public"]["Tables"]["campaign_drafts"]["Row"][];
  };
  update_campaign_draft_if_version: {
    Args: {
      p_draft_id: string;
      p_business_id: string;
      p_owner_id: string;
      p_expected_version: number;
      p_input: Json;
      p_now?: string;
    };
    Returns: Database["public"]["Tables"]["campaign_drafts"]["Row"][];
  };
  claim_campaign_operation: {
    Args: {
      p_operation_id: string;
      p_business_id: string;
      p_draft_id: string;
      p_draft_version: number;
      p_connection_generation: number;
      p_kind: "campaign_create";
      p_idempotency_key: string;
      p_request_hash: string;
      p_lease_until: string;
      p_payload?: Json;
      p_now?: string;
    };
    Returns: Database["public"]["Tables"]["campaign_operations"]["Row"][];
  };
  checkpoint_campaign_operation: {
    Args: {
      p_operation_id: string;
      p_business_id: string;
      p_connection_generation: number;
      p_phase: "campaign" | "adset" | "creative" | "ad" | "reconcile" | "complete";
      p_lease_until: string | null;
      p_external_ids: Json;
      p_campaign_id?: string | null;
      p_now?: string;
    };
    Returns: Database["public"]["Tables"]["campaign_operations"]["Row"][];
  };
  fail_campaign_operation: {
    Args: {
      p_operation_id: string;
      p_business_id: string;
      p_connection_generation: number;
      p_state: string;
      p_external_ids: Json;
      p_campaign_id?: string | null;
      p_error?: string | null;
    };
    Returns: Database["public"]["Tables"]["campaign_operations"]["Row"][];
  };
  expire_campaign_operation: {
    Args: { p_operation_id: string; p_business_id: string };
    Returns: Database["public"]["Tables"]["campaign_operations"]["Row"][];
  };
  finish_campaign_operation: {
    Args: {
      p_operation_id: string;
      p_business_id: string;
      p_connection_generation: number;
      p_campaign_id: string;
      p_result: Json;
      p_now?: string;
    };
    Returns: Database["public"]["Tables"]["campaign_operations"]["Row"][];
  };
};
