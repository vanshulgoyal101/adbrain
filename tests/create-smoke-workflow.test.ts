import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const workflow = readFileSync(".github/workflows/create-smoke.yml", "utf8");

describe("scheduled Create smoke CPU budget", () => {
  it("keeps only the daily Create schedule and no automatic picture/Prepare fallback", () => {
    expect(workflow).toContain('cron: "37 3 * * *"');
    expect(workflow).not.toContain('cron: "17 */12 * * *"');
    expect(workflow).not.toContain('cron: "47 8 * * *"');
    expect(workflow).toContain("options: [picture, prepare, create]");
    expect(workflow).not.toContain("options: [picture, prepare, create, auto]");
    expect(workflow).toContain(
      "SCHEDULED_MODE: ${{ inputs.mode || 'create' }}",
    );
    expect(workflow).not.toContain("smoke-mode.mjs");
  });
});
