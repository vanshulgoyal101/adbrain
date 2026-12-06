import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";
import { whatsappNumberSchema } from "@/lib/campaign/connect-contracts";
import { maskWhatsAppNumber, maskedWhatsAppNumberPattern } from "@/lib/meta-shared/whatsapp-status-shared";

const launchedNumber = z.object({ destination: z.literal("whatsapp"), whatsappNumber: whatsappNumberSchema });

/** #3373: the masked WhatsApp number of the business's latest launched WhatsApp campaign (its launch draft), or null. Never throws. */
export async function lastLaunchedWhatsAppMask(supabase: SupabaseClient, businessId: string): Promise<string | null> {
  try {
    const { data: operations } = await supabase.from("campaign_operations").select("draft_id")
      .eq("business_id", businessId).eq("state", "succeeded").order("updated_at", { ascending: false }).limit(5);
    const ids = [...new Set((operations ?? []).map((row: { draft_id: string }) => row.draft_id))];
    if (!ids.length) return null;
    const { data: drafts } = await supabase.from("campaign_drafts").select("id, input").in("id", ids);
    const byId = new Map((drafts ?? []).map((row: { id: string; input: unknown }) => [row.id, launchedNumber.safeParse(row.input).data]));
    for (const id of ids) {
      const draft = byId.get(id);
      if (!draft) continue;
      return maskedWhatsAppNumberPattern.test(draft.whatsappNumber) ? draft.whatsappNumber : maskWhatsAppNumber(draft.whatsappNumber);
    }
  } catch {
    // The default is a convenience; without it the owner just picks.
  }
  return null;
}
