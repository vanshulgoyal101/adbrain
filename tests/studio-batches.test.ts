import { describe, expect, it } from "vitest";
import { createBatches } from "@/components/studio/batches";
import type { Creative } from "@/lib/types";

const ad = (id: string, group: string | null, created_at: string | null) => ({ id, variant_group: group, created_at }) as unknown as Creative;

describe("createBatches (#762)", () => {
  it("groups by variant_group, newest batch first, keeping the given order inside", () => {
    const batches = createBatches([
      ad("a", "old", "2026-01-01T00:00:00Z"),
      ad("b", "new", "2026-02-01T00:00:00Z"),
      ad("c", "new", "2026-02-02T00:00:00Z"),
    ]);
    expect(batches.map((batch) => batch.key)).toEqual(["new", "old"]);
    expect(batches[0].items.map((item) => item.id)).toEqual(["b", "c"]);
    expect(batches[0].made).toBe(Date.parse("2026-02-02T00:00:00Z"));
  });

  it("makes an ad with no group its own batch and sorts undated batches last", () => {
    const batches = createBatches([ad("x", null, null), ad("y", "g", "2026-01-01T00:00:00Z")]);
    expect(batches.map((batch) => batch.key)).toEqual(["g", "x"]);
    expect(batches[1].made).toBeNull();
  });
});
