import { ConnectionAccessError } from "@/lib/meta/connection-access-error";
import type { ManagedAccount } from "@/lib/meta/managed-account";

/** #3162: new delivery on a managed child account needs a current Meta spending limit with room; the money decision lives here, not in the Meta adapter. */
export async function requireManagedSpendRoom(context: { businessId: string; userId: string }, managed: ManagedAccount): Promise<void> {
  const { managedSpendCapGate } = await import("@/lib/managed/spend-cap-wiring");
  const gate = await managedSpendCapGate(context, managed as Parameters<typeof managedSpendCapGate>[1]).catch(() => "updating" as const);
  if (gate === "no_room") throw new ConnectionAccessError("UNAVAILABLE", "Your managed ad account has no spending room left. Add funds to run ads.");
  if (gate !== "allowed") throw new ConnectionAccessError("UNAVAILABLE", "Your managed ad account's spending limit is being updated. Try again in a minute.");
}
