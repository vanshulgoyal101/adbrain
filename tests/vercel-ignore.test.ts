import { execFileSync, spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { isRuntimeFile, touchesRuntime } from "../scripts/lib/runtime-files.mjs";

// #2899: a deploy that changes nothing production serves must skip the build and its post-deploy smoke.
describe("runtime files", () => {
  it.each(["docs/x.md", "tests/a.test.ts", ".github/workflows/ci.yml", "scripts/team-status.mjs", "db/migrations/1.sql", "README.md", "src/lib/creative/README.md"])("%s is not served", (path) => {
    expect(isRuntimeFile(path)).toBe(false);
  });

  it.each(["src/app/page.tsx", "package.json", "package-lock.json", "vercel.json", "next.config.ts", "public/logo.png", "messages/en.json", "scripts/server-only-hook.mjs", "supabase/config.toml"])("%s is served", (path) => {
    expect(isRuntimeFile(path)).toBe(true);
  });

  it("builds on any runtime file and on an empty or failed diff", () => {
    expect(touchesRuntime(["docs/a.md", "src/x.ts"])).toBe(true);
    expect(touchesRuntime(["docs/a.md", "tests/b.ts"])).toBe(false);
    expect(touchesRuntime([])).toBe(true);
  });
});

describe("vercel-ignore.mjs", () => {
  const made: string[] = [];
  afterEach(() => { for (const dir of made.splice(0)) rmSync(dir, { recursive: true, force: true }); });

  function repo(...commits: string[][]) {
    const dir = mkdtempSync(join(tmpdir(), "vercel-ignore-"));
    made.push(dir);
    const git = (...args: string[]) => execFileSync("git", args, { cwd: dir, encoding: "utf8" }).trim();
    git("init", "-q");
    git("config", "user.email", "t@example.com");
    git("config", "user.name", "t");
    const shas = commits.map((files, i) => {
      for (const file of files) { mkdirSync(dirname(join(dir, file)), { recursive: true }); writeFileSync(join(dir, file), `${i}`); }
      git("add", "-A");
      git("commit", "-q", "-m", `c${i}`);
      return git("rev-parse", "HEAD");
    });
    return { dir, shas };
  }
  const run = (dir: string, base: string | undefined, env: Record<string, string> = {}) =>
    spawnSync("node", [join(process.cwd(), "scripts/vercel-ignore.mjs"), ...(base ? [base] : [])], { cwd: dir, encoding: "utf8", env: { ...process.env, VERCEL_GIT_PREVIOUS_SHA: "", ...env } });

  it("skips (exit 0) when only docs, tests and workflows changed", () => {
    const { dir, shas } = repo(["src/a.ts"], ["docs/a.md", "tests/a.test.ts", ".github/workflows/x.yml"]);
    expect(run(dir, shas[0]).status).toBe(0);
  });

  it("builds (exit 1) when a runtime file changed, even among docs", () => {
    const { dir, shas } = repo(["src/a.ts"], ["docs/a.md", "src/b.ts"]);
    expect(run(dir, shas[0]).status).toBe(1);
  });

  it("builds without a base, with an unknown base, and for a preview", () => {
    const { dir, shas } = repo(["src/a.ts"], ["docs/a.md"]);
    expect(run(dir, undefined).status).toBe(1);
    expect(run(dir, "0".repeat(40)).status).toBe(1);
    expect(run(dir, shas[0], { VERCEL_ENV: "preview" }).status).toBe(1);
  });

  it("reads Vercel's previous deployed commit", () => {
    const { dir, shas } = repo(["src/a.ts"], ["docs/a.md"]);
    const result = spawnSync("node", [join(process.cwd(), "scripts/vercel-ignore.mjs")], { cwd: dir, encoding: "utf8", env: { ...process.env, VERCEL_GIT_PREVIOUS_SHA: shas[0] } });
    expect(result.status).toBe(0);
  });

  it("is wired into vercel.json", () => {
    expect(JSON.parse(readFileSync(join(process.cwd(), "vercel.json"), "utf8")).ignoreCommand).toBe("node scripts/vercel-ignore.mjs");
  });
});
