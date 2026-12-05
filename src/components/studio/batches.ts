import { formatDate } from "@/lib/format";
import type { Creative } from "@/lib/types";

export type CreateBatch = { key: string; made: number | null; items: Creative[] };

/** #762: ads in their Create batch (`variant_group`), newest batch first, each in its given order. */
/** #1261: batches this recent are checked for ads still coming or missing. */
export const RECENT_BATCH_MS = 2 * 60 * 60 * 1000;
/** The generate route's own ceiling (maxDuration 300 s). */
export const BATCH_DEADLINE_MS = 5 * 60 * 1000;
export const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function createBatches(list: Creative[]): CreateBatch[] {
  const batches = new Map<string, CreateBatch>();
  for (const item of list) {
    const key = item.variant_group ?? item.id;
    const batch = batches.get(key) ?? { key, made: null, items: [] };
    const made = item.created_at ? Date.parse(item.created_at) : NaN;
    if (!Number.isNaN(made)) batch.made = Math.max(batch.made ?? made, made);
    batch.items.push(item);
    batches.set(key, batch);
  }
  return [...batches.values()].sort((first, second) => (second.made ?? -Infinity) - (first.made ?? -Infinity));
}

export function formatBatchDate(made: number): string {
  // #724: several batches a day are common, so the time tells them apart.
  return formatDate(new Date(made));
}
