import { readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, it } from "vitest";

// #2899: the WS1 walk renders pictures in production functions and never rolls back, so it skips deployment runs.
it("runs the WS1 walk only on the daily and manual guard", () => {
  const text = readFileSync(join(process.cwd(), ".github/workflows/production-guard.yml"), "utf8");
  const step = text.split("- name: WS1 first-timer walk (#1439)")[1]?.split("\n      - name:")[0] ?? "";
  expect(step).toContain("if: steps.smoke.outcome == 'success' && github.event_name != 'deployment_status'");
});
