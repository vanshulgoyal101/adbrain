// Vercel "Ignored Build Step" (vercel.json ignoreCommand): exit 0 skips the build, exit 1 builds (#2899).
// Usage: node scripts/vercel-ignore.mjs [base [head]]. Vercel passes the last deployed commit as VERCEL_GIT_PREVIOUS_SHA.
// Anything unclear (no base, diff fails, empty diff, any runtime file) builds.
import { execFileSync } from "node:child_process";
import { touchesRuntime } from "./lib/runtime-files.mjs";

const base = process.argv[2] || process.env.VERCEL_GIT_PREVIOUS_SHA;
const head = process.argv[3] || "HEAD";
let build = true;
try {
  if (base && (process.env.VERCEL_ENV || "production") === "production") {
    const files = execFileSync("git", ["diff", "--name-only", `${base}..${head}`], { encoding: "utf8" }).split("\n").filter(Boolean);
    build = touchesRuntime(files);
    console.log(build ? `Building: ${files.length} changed file(s) include runtime code.` : `Skipping: ${files.length} changed file(s), none served by production.`);
  }
} catch (error) {
  console.log(`Building: could not diff ${base}..${head} (${error instanceof Error ? error.message.split("\n")[0] : "error"}).`);
}
process.exit(build ? 1 : 0);
