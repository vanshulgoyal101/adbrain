import { describe, expect, it } from "vitest";
import { FREE_QUOTAS, usageLines, vercelCpuCeiling } from "../scripts/plan-usage.mjs";

const MB = 1024 * 1024;

describe("free-plan usage alert (#1856)", () => {
  it("flags only quotas at or above 80%", () => {
    const lines = usageLines({ database: 60 * MB, storage: 820 * MB, mau: 18 });
    expect(lines.map((l: { key: string; over: boolean }) => [l.key, l.over])).toEqual([["database", false], ["storage", true], ["mau", false]]);
    expect(lines[1].text).toBe("Storage (all buckets): 820 MB of 1024 MB (80%)");
    expect(lines[2].text).toBe("Monthly active users: 18 of 50000 (0%)");
  });
  it("uses the Free plan's quotas", () => {
    expect(FREE_QUOTAS).toEqual({ database: 500 * MB, storage: 1024 * MB, mau: 50_000 });
  });

  it("bounds Vercel Active CPU by function GB-hours over the 2 GB memory size (#2899)", () => {
    const { gbHours, cpuHours } = vercelCpuCeiling([
      { function_execution_successful_gb_hours: 1.5, function_execution_error_gb_hours: 0.25 },
      { function_execution_timeout_gb_hours: 0.25 },
      {},
    ]);
    expect(gbHours).toBe(2);
    expect(cpuHours).toBe(1);
  });
});
