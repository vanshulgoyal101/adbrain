import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { missingMigrations, refusal } from "./train-migrations.mjs";

const added = [
  "db/migrations/20261105_tracking_conversions.sql",
  "db/migrations/20261105_media_video_reclaim.sql",
  "db/migrations/20261203_scheduler_pg_cron_30m.sql",
  "src/app/page.tsx",
];

test("promotes when every added migration is applied, ignoring the flagged-off one", () => {
  assert.deepEqual(missingMigrations(added, ["20261105_tracking_conversions.sql", "20261203_scheduler_pg_cron_30m.sql"]), []);
});

test("refuses and names the unapplied files", () => {
  const missing = missingMigrations(added, ["20261105_tracking_conversions.sql"]);
  assert.deepEqual(missing, ["20261203_scheduler_pg_cron_30m.sql"]);
  assert.match(refusal(missing), /20261203_scheduler_pg_cron_30m.*node scripts\/release\.mjs/);
});

test("CLI exits 1 on a missing migration and 0 when applied", () => {
  const dir = mkdtempSync(join(tmpdir(), "train-mig-"));
  writeFileSync(join(dir, "added"), "db/migrations/20261203_scheduler_pg_cron_30m.sql\n");
  writeFileSync(join(dir, "none"), "\n");
  writeFileSync(join(dir, "all"), "20261203_scheduler_pg_cron_30m.sql\n");
  const run = (applied) => spawnSync("node", ["scripts/train-migrations.mjs", join(dir, "added"), join(dir, applied)], { encoding: "utf8" });
  assert.equal(run("none").status, 1);
  assert.equal(run("all").status, 0);
});
