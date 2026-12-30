#!/usr/bin/env node
// Copies AdBrain-relevant skills from our own skills repo (vanshulgoyal101/skills) into
// .github/skills/<name>/SKILL.md, pinned to the commit in .github/skills/own-skills.json.
// Kits (templates/<kit>/ upstream: scripts, references, examples) are copied whole into
// .github/skills/<kit>/. Bodies are unchanged except relative links, which point at the synced
// copy or, when the target isn't synced, at the pinned file on GitHub. Single-file skills also get
// Anthropic-style frontmatter so agents can load them.
// Update: change "sha" (and the lists) in own-skills.json, then run `node scripts/sync-own-skills.mjs`.
import { mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join, posix, resolve } from "node:path";
import { fileURLToPath } from "node:url";

/** SKILL.md text for one of our single-file skills: name from the file, description from its Trigger. */
export function toSkillMd(name, markdown, source) {
  const trigger = /^## Trigger\s*\n+([\s\S]*?)(?:\n\s*\n|\n## )/m.exec(markdown)?.[1] ?? "";
  const description = trigger.replace(/\s+/g, " ").trim() || `See ${name}.`;
  const quoted = JSON.stringify(description);
  return `---\nname: ${name}\ndescription: ${quoted}\n---\n\n<!-- Generated from ${source}; edit upstream, then re-run scripts/sync-own-skills.mjs. -->\n\n${markdown.trimEnd()}\n`;
}

/** Where an upstream path lives in this repo (relative to .github/skills), or null if it isn't synced. */
export function localPath(upstreamPath, manifest) {
  const skill = /^skills\/([a-z0-9-]+)\.md$/.exec(upstreamPath);
  if (skill && manifest.skills.includes(skill[1])) return `${skill[1]}/SKILL.md`;
  const kit = /^templates\/([a-z0-9-]+)\/(.+)$/.exec(upstreamPath);
  if (kit && (manifest.kits ?? []).includes(kit[1])) return `${kit[1]}/${kit[2]}`;
  return null;
}

/**
 * Rewrites relative Markdown links in a file synced from `upstreamPath` to `destPath` (both relative to
 * their repo roots; dest under .github/skills). Absolute URLs and in-page anchors are left alone.
 */
export function rewriteLinks(markdown, upstreamPath, destPath, manifest) {
  return markdown.replace(/\]\(([^)\s]+)\)/g, (whole, target) => {
    if (/^[a-z][a-z0-9+.-]*:/i.test(target) || /^[#/<]/.test(target)) return whole;
    const [path, anchor = ""] = target.split(/(?=#)/);
    const upstream = posix.normalize(posix.join(posix.dirname(upstreamPath), path));
    if (upstream.startsWith("..")) return whole;
    const local = localPath(upstream, manifest);
    const href = local
      ? posix.relative(posix.dirname(destPath), local) || posix.basename(local)
      : `https://github.com/${manifest.repo}/blob/${manifest.sha}/${upstream}`;
    return `](${href}${anchor})`;
  });
}

async function fetchOk(url) {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`${response.status} from ${url}`);
  return response;
}

async function main() {
  const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
  const skillsDir = join(root, ".github/skills");
  const manifest = JSON.parse(readFileSync(join(skillsDir, "own-skills.json"), "utf8"));
  const kits = manifest.kits ?? [];
  const raw = (path) => `https://raw.githubusercontent.com/${manifest.repo}/${manifest.sha}/${path}`;
  const clash = kits.find((kit) => manifest.skills.includes(kit));
  // A kit may share a folder with its skill only if it brings no SKILL.md of its own (checked below).
  for (const kit of kits) rmSync(join(skillsDir, kit), { recursive: true, force: true });

  for (const name of manifest.skills) {
    const upstream = `skills/${name}.md`;
    const markdown = rewriteLinks(await (await fetchOk(raw(upstream))).text(), upstream, `${name}/SKILL.md`, manifest);
    mkdirSync(join(skillsDir, name), { recursive: true });
    writeFileSync(join(skillsDir, name, "SKILL.md"), toSkillMd(name, markdown, `${manifest.repo}@${manifest.sha.slice(0, 7)} ${upstream}`));
    console.log(`synced ${name}`);
  }

  if (!kits.length) return;
  const tree = await (await fetchOk(`https://api.github.com/repos/${manifest.repo}/git/trees/${manifest.sha}?recursive=1`)).json();
  if (tree.truncated) throw new Error("skills repo tree listing was truncated");
  for (const kit of kits) {
    const files = tree.tree.filter((entry) => entry.type === "blob" && entry.path.startsWith(`templates/${kit}/`));
    if (!files.length) throw new Error(`kit ${kit}: no files under templates/${kit}/ at ${manifest.sha}`);
    if (kit === clash && files.some((entry) => entry.path === `templates/${kit}/SKILL.md`)) {
      throw new Error(`kit ${kit} has its own SKILL.md and is also listed as a skill`);
    }
    for (const { path } of files) {
      const dest = localPath(path, manifest);
      const body = Buffer.from(await (await fetchOk(raw(path))).arrayBuffer());
      mkdirSync(dirname(join(skillsDir, dest)), { recursive: true });
      writeFileSync(join(skillsDir, dest), path.endsWith(".md") ? rewriteLinks(body.toString("utf8"), path, dest, manifest) : body);
    }
    console.log(`synced kit ${kit} (${files.length} files)`);
  }
}

if (process.argv[1] && fileURLToPath(import.meta.url) === resolve(process.argv[1])) await main();
