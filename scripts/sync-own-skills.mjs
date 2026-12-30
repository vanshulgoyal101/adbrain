#!/usr/bin/env node
// Copies AdBrain-relevant skills from our own skills repo (vanshulgoyal101/skills) into
// .github/skills/<name>/SKILL.md, pinned to the commit in .github/skills/own-skills.json.
// Kits (templates/<kit>/ upstream: scripts, references, examples) are copied whole into
// .github/skills/<kit>/. Bodies are unchanged except relative links, which point at the synced
// copy or, when the target isn't synced, at the pinned file on GitHub. Single-file skills also get
// Anthropic-style frontmatter so agents can load them.
// Update: change "sha" (and the lists) in own-skills.json, then run `node scripts/sync-own-skills.mjs`.
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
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

/** One relative link target rewritten for the synced copy; anything else comes back unchanged. */
function rewriteTarget(target, upstreamPath, destPath, manifest) {
  if (/^[a-z][a-z0-9+.-]*:/i.test(target) || /^[#/<]/.test(target)) return target;
  const [path, anchor = ""] = target.split(/(?=#)/);
  const upstream = posix.normalize(posix.join(posix.dirname(upstreamPath), path));
  if (upstream.startsWith("..")) return target;
  const local = localPath(upstream, manifest);
  const href = local
    ? posix.relative(posix.dirname(destPath), local) || posix.basename(local)
    : `https://github.com/${manifest.repo}/blob/${manifest.sha}/${upstream}`;
  return `${href}${anchor}`;
}

/**
 * Rewrites relative Markdown links in a file synced from `upstreamPath` to `destPath` (both relative to
 * their repo roots; dest under .github/skills): inline links (with or without a title) and reference
 * definitions. Absolute URLs, in-page anchors, fenced code and inline code are left alone.
 */
export function rewriteLinks(markdown, upstreamPath, destPath, manifest) {
  const fix = (target) => rewriteTarget(target, upstreamPath, destPath, manifest);
  const prose = (text) => text
    .replace(/\]\(([^)\s]+)((?:\s+(?:"[^"]*"|'[^']*'|\([^)]*\)))?\))/g, (_, target, rest) => `](${fix(target)}${rest}`)
    .replace(/^( {0,3}\[(?!\^)[^\]]+\]:[ \t]+)(\S+)/gm, (_, lead, target) => `${lead}${fix(target)}`);
  // Odd parts are fenced blocks or inline code spans, kept verbatim.
  return markdown
    .split(/(^ {0,3}(`{3,}|~{3,})[^\n]*\n[\s\S]*?(?:^ {0,3}\2[^\n]*$|(?![\s\S]))|`+[^`\n]*`+)/m)
    .filter((part, i) => i % 3 !== 2)
    .map((part, i) => (i % 2 ? part : prose(part)))
    .join("");
}

/** Marks a folder as a synced kit, so the script never replaces a folder it didn't make. */
const KIT_MARKER = ".synced-kit";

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
  for (const name of [...manifest.skills, ...kits]) {
    if (!/^[a-z0-9-]+$/.test(name)) throw new Error(`bad skill or kit name: ${JSON.stringify(name)}`);
  }
  // A kit replaces its folder wholesale, so it may only replace a folder this script made.
  for (const kit of kits) {
    const dir = join(skillsDir, kit);
    if (existsSync(dir) && readdirSync(dir).length && !existsSync(join(dir, KIT_MARKER))) {
      throw new Error(`.github/skills/${kit} exists and is not a synced kit; refusing to replace it`);
    }
  }

  // Fetch everything first, so a network or API failure leaves the folder untouched.
  const writes = [];
  for (const name of manifest.skills) {
    const upstream = `skills/${name}.md`;
    const markdown = rewriteLinks(await (await fetchOk(raw(upstream))).text(), upstream, `${name}/SKILL.md`, manifest);
    writes.push([`${name}/SKILL.md`, toSkillMd(name, markdown, `${manifest.repo}@${manifest.sha.slice(0, 7)} ${upstream}`)]);
  }
  if (kits.length) {
    const tree = await (await fetchOk(`https://api.github.com/repos/${manifest.repo}/git/trees/${manifest.sha}?recursive=1`)).json();
    if (tree.truncated) throw new Error("skills repo tree listing was truncated");
    for (const kit of kits) {
      const files = tree.tree.filter((entry) => entry.type === "blob" && entry.path.startsWith(`templates/${kit}/`));
      if (!files.length) throw new Error(`kit ${kit}: no files under templates/${kit}/ at ${manifest.sha}`);
      // A kit may share a folder with a same-name skill only if it brings no SKILL.md of its own.
      if (manifest.skills.includes(kit) && files.some((entry) => entry.path === `templates/${kit}/SKILL.md`)) {
        throw new Error(`kit ${kit} has its own SKILL.md and is also listed as a skill`);
      }
      for (const { path } of files) {
        const dest = localPath(path, manifest);
        const body = Buffer.from(await (await fetchOk(raw(path))).arrayBuffer());
        writes.push([dest, path.endsWith(".md") ? rewriteLinks(body.toString("utf8"), path, dest, manifest) : body]);
      }
      writes.push([`${kit}/${KIT_MARKER}`, `Synced from ${manifest.repo}@${manifest.sha} templates/${kit}/ by scripts/sync-own-skills.mjs.\n`]);
      console.log(`fetched kit ${kit} (${files.length} files)`);
    }
  }

  for (const kit of kits) rmSync(join(skillsDir, kit), { recursive: true, force: true });
  for (const [dest, body] of writes) {
    mkdirSync(dirname(join(skillsDir, dest)), { recursive: true });
    writeFileSync(join(skillsDir, dest), body);
  }
  console.log(`synced ${manifest.skills.length} skills and ${kits.length} kits`);
}

if (process.argv[1] && fileURLToPath(import.meta.url) === resolve(process.argv[1])) await main();
