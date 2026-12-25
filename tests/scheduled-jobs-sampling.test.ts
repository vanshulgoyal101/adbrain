import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { spawnSync } from "node:child_process";
import { describe, expect, it } from "vitest";

const workflow = readFileSync(".github/workflows/scheduled-jobs.yml", "utf8").split("\n");

function stepScript(stepName: string): string {
  const start = workflow.findIndex((line) => line.includes(`- name: ${stepName}`));
  const run = workflow.findIndex((line, index) => index > start && line.trim() === "run: |");
  expect(start, `step exists: ${stepName}`).toBeGreaterThanOrEqual(0);
  expect(run, `run block exists: ${stepName}`).toBeGreaterThan(start);
  const body: string[] = [];
  for (const line of workflow.slice(run + 1)) {
    if (line.trim() && !line.startsWith("          ")) break;
    body.push(line.slice(10));
  }
  return body.join("\n");
}

function runStep(stepName: string, runNumber: number) {
  return spawnSync("bash", ["--noprofile", "--norc", "-eo", "pipefail", "-c", stepScript(stepName)], {
    encoding: "utf8",
    env: { NODE_ENV: "test", PATH: process.env.PATH ?? "", GITHUB_RUN_NUMBER: String(runNumber), CRON_SECRET: "" },
  });
}

describe("scheduled advisory monitoring cadence", () => {
  it.each([
    "Pilot settings (#1875)",
    "OpenRouter credit (#449) and AI key health (#1569)",
    "Managed accounts (2-Tier provisioning, #527)",
  ])("samples %s every sixth scheduler launch", (stepName) => {
    const skipped = runStep(stepName, 5);
    expect(skipped.status).toBe(0);
    expect(skipped.stdout).toContain("Advisory monitoring runs once per 6 scheduler launches.");
    expect(skipped.stdout).not.toContain("CRON_SECRET is not set");

    const due = runStep(stepName, 6);
    expect(due.status).toBe(1);
    expect(due.stdout).toContain("CRON_SECRET is not set");
    expect(due.stdout).not.toContain("Advisory monitoring runs once per 6 scheduler launches.");
  });

  it("samples the 2-Tier parent token check the same way", () => {
    const stepName = "2-Tier parent token (#520)";
    expect(runStep(stepName, 5).stdout).toContain("Advisory monitoring runs once per 6 scheduler launches.");
    const due = runStep(stepName, 6);
    expect(due.stdout).toContain("CRON_SECRET not set; parent token check skipped");
    expect(due.stdout).not.toContain("Advisory monitoring runs once per 6 scheduler launches.");
  });
});

describe("backup core calls while pg_cron is on time (#3687)", () => {
  const health = (overdue: boolean) => JSON.stringify({ jobs: [{ job: "enforce-spend", overdue }, { job: "sync-leads", overdue: false }] });
  function run(stepName: string, runNumber: number, body?: string) {
    const cwd = mkdtempSync(join(tmpdir(), "sched-"));
    if (body) writeFileSync(join(cwd, "scheduler.json"), body);
    return spawnSync("bash", ["--noprofile", "--norc", "-eo", "pipefail", "-c", stepScript(stepName)], {
      cwd, encoding: "utf8",
      env: { NODE_ENV: "test", PATH: process.env.PATH ?? "", GITHUB_RUN_NUMBER: String(runNumber), CRON_SECRET: "" },
    });
  }
  it.each([["Spend enforcement", "enforce-spend"], ["Lead sync", "sync-leads"]])("skips %s when healthy, runs when overdue, unreadable or sampled", (name, job) => {
    expect(run(name, 5, health(false)).stdout).toContain(`backup ${job} call skipped`);
    expect(run(name, 8, health(false)).stdout).toContain("CRON_SECRET is not set");
    expect(run(name, 5).stdout).toContain("CRON_SECRET is not set");
    if (job === "enforce-spend") expect(run(name, 5, health(true)).stdout).toContain("CRON_SECRET is not set");
  });
});
