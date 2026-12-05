// Deploy train gate (#3075): refuse to promote `next` while a migration it adds is missing from production's ledger.
// The ledger stores the file name with .sql (release.mjs). Usage: node scripts/train-migrations.mjs <file with db/migrations paths new in next> <file with applied names>
import { readFileSync } from "node:fs";
import { basename } from "node:path";
import { pathToFileURL } from "node:url";

// Shipped unapplied on purpose: a flag keeps their code off until DevOps releases them.
export const INTENTIONALLY_UNAPPLIED = ["20261105_media_video_reclaim.sql"];

const names = (text) => text.split("\n").map((l) => l.trim()).filter(Boolean);

/** Migration names `next` adds over `main` that production has not applied and no flag covers. */
export function missingMigrations(added, applied, allowed = INTENTIONALLY_UNAPPLIED) {
  const done = new Set(applied);
  return added
    .filter((f) => /^db\/migrations\/[^/]+\.sql$/.test(f))
    .map((f) => basename(f))
    .filter((n) => !done.has(n) && !allowed.includes(n))
    .sort();
}

export function refusal(missing) {
  return `Not promoting: next carries migration(s) production has not applied: ${missing.join(", ")}. Release them with \`node scripts/release.mjs\`.`;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  const [addedFile, appliedFile] = process.argv.slice(2);
  const missing = missingMigrations(names(readFileSync(addedFile, "utf8")), names(readFileSync(appliedFile, "utf8")));
  if (missing.length) { console.error(refusal(missing)); process.exit(1); }
  console.log("All migrations that next adds are applied in production.");
}
