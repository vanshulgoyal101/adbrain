/**
 * #2593/#2899: GitHub drops scheduled runs, so pg_cron calls `/api/cron/dispatch-workflows` every 30 minutes
 * and dispatches the daily Create smoke and critical maintenance workflows on `main` once their newest run is
 * older than the interval plus the grace. Picture and Prepare are intentionally not fallback work while CPU
 * usage is measured.
 */
export const WORKFLOWS = [
  // Keep the fallback Create-only so a dropped GitHub slot cannot trigger picture/Prepare fan-out (#2899).
  {
    workflow: "create-smoke.yml",
    everyMinutes: 24 * 60,
    inputs: { mode: "create" },
  },
  { workflow: "db-backup.yml", everyMinutes: 24 * 60 },
  { workflow: "production-guard.yml", everyMinutes: 24 * 60 },
] as const satisfies readonly {
  workflow: string;
  everyMinutes: number;
  inputs?: Record<string, string>;
}[];

export const GRACE_MINUTES = 150;

export type Workflow = (typeof WORKFLOWS)[number];

/** A workflow with no run at all is overdue; a run that is queued or in progress counts as its newest run. */
export function isOverdue(
  everyMinutes: number,
  lastRunAt: string | null,
  now: number,
): boolean {
  if (!lastRunAt) return true;
  const ranAt = Date.parse(lastRunAt);
  if (Number.isNaN(ranAt)) return true;
  return now - ranAt > (everyMinutes + GRACE_MINUTES) * 60_000;
}
