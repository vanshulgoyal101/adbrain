import { existsSync, readdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { describe, expect, it } from "vitest";
import { skillMap, skillsFor } from "../scripts/wait-for-work.mjs";
import { rewriteLinks, toSkillMd } from "../scripts/sync-own-skills.mjs";

const map = skillMap(readFileSync("AGENTS.md", "utf8"));

describe("task → skill map (#408)", () => {
  it("is read from AGENTS.md and every skill it names exists", () => {
    expect(map.length).toBeGreaterThanOrEqual(10);
    for (const skill of map.flatMap((row) => row.skills)) {
      expect(existsSync(`.github/skills/${skill}/SKILL.md`), skill).toBe(true);
    }
  });

  it("every synced own skill is listed and has a description", () => {
    const { skills } = JSON.parse(readFileSync(".github/skills/own-skills.json", "utf8")) as { skills: string[] };
    for (const name of skills) {
      const text = readFileSync(`.github/skills/${name}/SKILL.md`, "utf8");
      expect(text).toMatch(new RegExp(`^---\\nname: ${name}\\ndescription: ".{20,}"\\n---`));
    }
  });

  it("picks skills by title and labels", () => {
    expect(skillsFor(map, "Phone: remove dead space (sign-up intro story)", ["core"])).toEqual(["frontend-design", "web-design-guidelines"]);
    expect(skillsFor(map, "Database hardening from Supabase advisors", ["core"])).toEqual(["supabase-postgres-best-practices", "supabase-rls-complete"]);
    expect(skillsFor(map, "Create assistant fails: AllLLMProvidersFailedError (Groq + Gemini)", ["bug"])).toEqual(["systematic-debugging", "task-aware-llm-routing"]);
    expect(skillsFor(map, "Roles: read your role card", [])).toEqual(["multi-worker-delivery", "dispatching-parallel-agents"]);
    expect(skillsFor(map, "Edit the founder video into a 15s reel", [])).toEqual(["ad-creative-playbook", "ad-creative-production"]);
    expect(skillsFor(map, "Prospect mockup and cold email for a detergent brand", [])).toEqual(["spec-ad-mockups", "cold-email-outreach"]);
    expect(skillsFor(map, "Something unrelated", [])).toEqual([]);
  });
});

describe("own skills sync", () => {
  it("adds frontmatter from the Trigger and keeps the body", () => {
    const out = toSkillMd("x-skill", "# X\n\n## Trigger\n\nUse when the thing\nhappens twice.\n\n## Invariant\n\nBody.\n", "repo@abc skills/x-skill.md");
    expect(out.startsWith('---\nname: x-skill\ndescription: "Use when the thing happens twice."\n---\n')).toBe(true);
    expect(out).toContain("## Invariant\n\nBody.");
  });

  const manifest = { repo: "o/skills", sha: "abc123", skills: ["a-skill", "kit-skill"], kits: ["kit-skill", "big-kit"] };

  it("points skill links at synced copies, kits and pinned GitHub files", () => {
    const md = "[a](a-skill.md#x) [k](../templates/kit-skill/README.md) [p](../templates/big-kit/SKILL.md) [i](../incidents/i.md) [w](https://e.com/a.md) [s](#top)";
    expect(rewriteLinks(md, "skills/kit-skill.md", "kit-skill/SKILL.md", manifest)).toBe(
      "[a](../a-skill/SKILL.md#x) [k](README.md) [p](../big-kit/SKILL.md) [i](https://github.com/o/skills/blob/abc123/incidents/i.md) [w](https://e.com/a.md) [s](#top)",
    );
  });

  it("keeps links inside a kit relative and maps links out of it", () => {
    const md = "[r](references/01.md) [s](../../skills/a-skill.md) [u](../../skills/other.md)";
    expect(rewriteLinks(md, "templates/big-kit/README.md", "big-kit/README.md", manifest)).toBe(
      "[r](references/01.md) [s](../a-skill/SKILL.md) [u](https://github.com/o/skills/blob/abc123/skills/other.md)",
    );
  });

  it("every synced kit has files and no broken relative links", () => {
    const { kits = [] } = JSON.parse(readFileSync(".github/skills/own-skills.json", "utf8")) as { kits?: string[] };
    for (const kit of kits) {
      const files = readdirSync(`.github/skills/${kit}`, { recursive: true, encoding: "utf8" }).filter((f) => f.endsWith(".md"));
      expect(files.length, kit).toBeGreaterThan(0);
      for (const file of files) {
        const path = `.github/skills/${kit}/${file}`;
        for (const [, target] of readFileSync(path, "utf8").matchAll(/\]\(([^)\s#]+)(?:#[^)]*)?\)/g)) {
          if (/^[a-z][a-z0-9+.-]*:|^[/<]/i.test(target)) continue;
          expect(existsSync(join(dirname(path), target)), `${path} → ${target}`).toBe(true);
        }
      }
    }
  });
});
