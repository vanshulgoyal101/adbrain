import type { SupabaseClient } from "@supabase/supabase-js";
import { createAdminClient } from "@/lib/supabase/admin";
import type { Database } from "@/lib/types";

/** #3162: the reads behind Meta access checks, kept out of the adapter. The caller picks the client: the owner's session (RLS) or the service role. */
export function readBusinessOwner(client: SupabaseClient<Database>, businessId: string) {
  return client.from("businesses").select("id, owner_id").eq("id", businessId).maybeSingle();
}

export function readCampaignOperation(operationId: string) {
  return createAdminClient().from("campaign_operations").select("*").eq("id", operationId).maybeSingle();
}

export function readDraftOwnership(draftId: string) {
  return createAdminClient().from("campaign_drafts").select("business_id, owner_id, version").eq("id", draftId).maybeSingle();
}

/** What the managed account provisioner names the child account after. */
export function readBusinessProfile(businessId: string) {
  return createAdminClient().from("businesses").select("name, vertical").eq("id", businessId).maybeSingle();
}

/** How many campaigns of the business are running; 0 when it can't be read. */
export async function countActiveCampaigns(businessId: string): Promise<number> {
  try {
    const { count, error } = await createAdminClient().from("campaigns")
      .select("id", { count: "exact", head: true }).eq("business_id", businessId).eq("status", "active");
    return error ? 0 : count ?? 0;
  } catch {
    return 0;
  }
}
