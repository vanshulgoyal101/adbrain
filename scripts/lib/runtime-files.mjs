// #2899: files that cannot change what production serves. A deploy whose diff holds only these is skipped,
// so it costs no build and triggers no post-deploy smoke (the smoke is the biggest scheduled CPU spender).
const NON_RUNTIME_DIRS = ["docs/", "tests/", "e2e/", "evals/", "db/", ".github/", "scripts/"];
const NON_RUNTIME_FILES = ["playwright.config.ts", "vitest.config.mts", "eslint.config.mjs", "CLAUDE.md", "AGENTS.md"];
// next.config.ts imports this at build time.
const BUILD_INPUTS = ["scripts/server-only-hook.mjs"];

export function isRuntimeFile(path) {
  if (BUILD_INPUTS.includes(path)) return true;
  if (/\.md$/.test(path) && !path.startsWith("messages/") && !path.startsWith("public/")) return false;
  if (NON_RUNTIME_FILES.includes(path)) return false;
  return !NON_RUNTIME_DIRS.some((dir) => path.startsWith(dir));
}

/** An empty list is not proof of "no change" (a failed diff prints nothing), so it counts as runtime. */
export function touchesRuntime(files) {
  return files.length === 0 || files.some(isRuntimeFile);
}
