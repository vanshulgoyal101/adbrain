import { describe, expect, it } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import { lastLaunchedWhatsAppMask } from "@/lib/campaign/last-whatsapp-number";

const draft = (destination: string, whatsappNumber?: string) => ({
  name: "A", creativeIds: ["c1"], goal: "", dailyBudgetRupees: 200, destination, leadFormId: "", whatsappNumber,
});

function fake(operations: { draft_id: string }[], drafts: { id: string; input: unknown }[]) {
  const result = (data: unknown) => {
    const chain: Record<string, unknown> = {};
    for (const name of ["select", "eq", "order", "limit", "in"]) chain[name] = () => chain;
    chain.then = (resolve: (value: unknown) => void) => resolve({ data });
    return chain;
  };
  return { from: (table: string) => result(table === "campaign_operations" ? operations : drafts) } as unknown as SupabaseClient;
}

describe("lastLaunchedWhatsAppMask (#3373)", () => {
  it("masks the latest WhatsApp launch draft's number, skipping newer non-WhatsApp ones", async () => {
    const db = fake([{ draft_id: "d2" }, { draft_id: "d1" }], [
      { id: "d1", input: draft("whatsapp", "+919999990874") },
      { id: "d2", input: draft("website") },
    ]);
    await expect(lastLaunchedWhatsAppMask(db, "b1")).resolves.toBe("+91 ••••• 0874");
  });

  it("keeps an already masked number", async () => {
    const db = fake([{ draft_id: "d1" }], [{ id: "d1", input: draft("whatsapp", "+91 ••••• 0874") }]);
    await expect(lastLaunchedWhatsAppMask(db, "b1")).resolves.toBe("+91 ••••• 0874");
  });

  it("is null with no launch, and on a read failure", async () => {
    await expect(lastLaunchedWhatsAppMask(fake([], []), "b1")).resolves.toBeNull();
    const broken = { from: () => { throw new Error("down"); } } as unknown as SupabaseClient;
    await expect(lastLaunchedWhatsAppMask(broken, "b1")).resolves.toBeNull();
  });
});
