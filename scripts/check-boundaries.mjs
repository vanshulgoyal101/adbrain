#!/usr/bin/env node
/**
 * ADR-001 (#1792) Phase 1 boundary check (#2070, #2071). Runs dependency-cruiser with `.dependency-cruiser.mjs`
 * plus the source checks C1–C5 it can't express, and compares both with `scripts/boundaries-baseline.json`, which
 * may only shrink:
 * - a violation not in the baseline fails (a new edge);
 * - a baseline entry that no longer occurs fails until it is removed (`--write-baseline`), so every fix shows as −N;
 * - with `--base <git-ref>`, a baseline entry the base branch didn't have fails (the baseline grew);
 * - C4 entries also carry a line ceiling: a listed big file may not grow past it (shrinking passes);
 * - C5 entries carry the same ceiling for a route's English-only error literals (#2337); only growth fails, so a
 *   route that drops some or all of them passes without a baseline edit;
 * - C6 does the same for a screen's hard-coded English fallback texts (#1438, from #2347);
 * - C7 the same for literal English text between tags (#3195).
 *
 *   node scripts/check-boundaries.mjs [--base origin/next] [--write-baseline]
 */
import { execFileSync } from "node:child_process";
import { appendFileSync, readdirSync, readFileSync, realpathSync, writeFileSync } from "node:fs";
import { dirname, join, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

export const BASELINE = "scripts/boundaries-baseline.json";

/** @typedef {{ rule: string, from: string, to: string, lines?: number, was?: number }} Violation */

/** @param {Violation} v */
export const keyOf = (v) => `${v.rule}\u0000${v.from}\u0000${v.to}`;

/** @param {Iterable<Violation>} list */
const sorted = (list) => [...list].sort((a, b) => keyOf(a).localeCompare(keyOf(b)));

/**
 * dependency-cruiser JSON → [{rule, from, to}] (module-level rules only).
 * @param {any} result
 * @returns {Violation[]}
 */
export function violationsOf(result) {
  const seen = new Map();
  for (const v of result?.summary?.violations ?? []) {
    if (!v?.rule?.name || !v.from || !v.to) continue;
    const item = { rule: v.rule.name, from: v.from, to: v.to };
    seen.set(keyOf(item), item);
  }
  return sorted(seen.values());
}

/** Source checks dependency-cruiser can't see (Reviewer's spec on #1792, #2071). */
export const FILE_LINE_BUDGET = 400;
const META_ADAPTER = /^src\/(channels\/meta|lib\/meta)\//;
const ADAPTER = /^src\/(channels\/[^/]+|lib\/meta)\//;
const GRAPH_URL_ALLOWED = [META_ADAPTER, /^src\/lib\/security\/headers\.ts$/];
const GRAPH_URL = /graph\.facebook\.com|\$\{GRAPH\}|\bGRAPH\s*\+/;
const NOT_A_GRAPH_CALL = [/^src\/lib\/meta\/graph-version\.ts$/, /^src\/lib\/security\/headers\.ts$/];
const PROOF = /appSecretProof|appsecret_proof/;
/** #2337: owner-facing routes say errors with `ownerError(key)` (en + hi), not an English literal. */
const OWNER_ROUTE = /^src\/app\/api\/(?!cron\/|internal\/|whatsapp\/webhook\/|privacy-requests\/operator\/)(?:.*\/)?route\.ts$/;
/** `error: "Text"`, `` error: `${x} …` `` and `errorResponse(requestId, 400, "CODE", "Text")`. */
const ENGLISH_ERROR = /\berror:\s*(?:["'`][A-Za-z]|`\$\{)|\berrorResponse\(\s*[^,()]+,\s*[^,()]+,\s*["'][A-Z_]+["']\s*,\s*["'`][A-Za-z]/g;
const ENGLISH_ERRORS = "C5-english-errors";
/** #1438 (#2347): owner screens show a fallback in the owner's language (`data.error ?? t("…")`), not English. */
const OWNER_SCREEN = /^src\/(components|app\/\(app\))\/.*\.tsx$/;
/** A capitalised phrase after `??`, `||`, `Error(`, `setError(` or `.message :`, e.g. `data.error ?? "Couldn't save."`. */
const ENGLISH_FALLBACK = /(?:\?\?|\|\||\b(?:set)?Error\(|\.message\s*:)\s*(["'`])[A-Z](?:(?!\1)[^\n])*?\s(?:(?!\1)[^\n])*?\1/g;
/** #3185: a literal English `aria-label`/`alt`/`title`/`placeholder` counts too; say it with `tn("labels.…")`. */
const ENGLISH_ATTRIBUTE = /\b(?:aria-label|alt|title|placeholder)="[A-Z][^"{]{3,}"/g;
/** #3195: literal English text between tags (a capitalised word, or a phrase) in a signed-in screen; a signed-out page has no owner language yet. */
const ENGLISH_JSX_TEXT = /(?<!=)>\s*[A-Z][a-z]+(?:\s[a-zA-Z,.’']+)*\s*</g;
const SIGNED_OUT_SCREEN = /^src\/components\/(?:login|sign-?up|landing|public-|site-|legal|marketing)[^/]*\.tsx$/;
const ENGLISH_FALLBACKS = "C6-english-fallbacks";
const ENGLISH_TEXTS = "C7-english-jsx-text";
/** Counted rules: a per-file ceiling where only growth fails. */
const COUNTED = new Set([ENGLISH_ERRORS, ENGLISH_FALLBACKS, ENGLISH_TEXTS]);
const CEILINGED = new Set(["C4-file-size", ...COUNTED]);
/** Per channel: the tables and RPCs its adapter may touch. Everything else goes through a service. */
/** @type {Record<string, { tables: Set<string>, rpc: RegExp }>} */
export const CHANNEL_DATA = {
  meta: {
    tables: new Set(["meta_connections", "managed_meta_accounts", "managed_meta_account_events", "whatsapp_number_bindings"]),
    rpc: /^(meta_|managed_meta_account_)/,
  },
};
/** @param {string} file */
const channelOf = (file) => (/^src\/lib\/meta\//.test(file) ? "meta" : file.match(/^src\/channels\/([^/]+)\//)?.[1] ?? null);

/** @param {string} text */
export const lineCount = (text) => (text.length === 0 ? 0 : text.split("\n").length - (text.endsWith("\n") ? 1 : 0));

/**
 * One source file → C1–C6 violations, in the cruiser's {rule, from, to} shape (C4–C6 add their ceiling as `lines`).
 * @param {string} file repo-relative, `/`-separated
 * @param {string} text
 * @returns {Violation[]}
 */
export function checkFile(file, text) {
  /** @type {Violation[]} */
  const out = [];
  const callsGraph = GRAPH_URL.test(text);
  if (callsGraph && !GRAPH_URL_ALLOWED.some(re => re.test(file))) out.push({ rule: "C1-graph-urls-in-meta", from: file, to: "graph.facebook.com" });
  if (callsGraph && !NOT_A_GRAPH_CALL.some(re => re.test(file)) && !PROOF.test(text)) {
    out.push({ rule: "C3-appsecret-proof", from: file, to: "appSecretProof" });
  }
  if (ADAPTER.test(file)) {
    const allowed = CHANNEL_DATA[channelOf(file) ?? ""] ?? { tables: new Set(), rpc: /^$/ };
    const touched = new Set();
    for (const [, kind, name] of text.matchAll(/\.(from|rpc)\(\s*["'`]([A-Za-z0-9_]+)["'`]/g)) {
      if (kind === "from" ? !allowed.tables.has(name) : !allowed.rpc.test(name)) touched.add(`${kind === "from" ? "table" : "rpc"}:${name}`);
    }
    for (const to of [...touched].sort()) out.push({ rule: "C2-adapter-own-data", from: file, to });
  }
  const lines = lineCount(text);
  if (lines > FILE_LINE_BUDGET) out.push({ rule: "C4-file-size", from: file, to: `> ${FILE_LINE_BUDGET} lines`, lines });
  const english = OWNER_ROUTE.test(file) ? text.match(ENGLISH_ERROR)?.length ?? 0 : 0;
  if (english) out.push({ rule: ENGLISH_ERRORS, from: file, to: "English error literals", lines: english });
  const fallbacks = OWNER_SCREEN.test(file) ? (text.match(ENGLISH_FALLBACK)?.length ?? 0) + (text.match(ENGLISH_ATTRIBUTE)?.length ?? 0) : 0;
  if (fallbacks) out.push({ rule: ENGLISH_FALLBACKS, from: file, to: "English fallback texts", lines: fallbacks });
  const texts = OWNER_SCREEN.test(file) && !SIGNED_OUT_SCREEN.test(file) ? text.match(ENGLISH_JSX_TEXT)?.length ?? 0 : 0;
  if (texts) out.push({ rule: ENGLISH_TEXTS, from: file, to: "English JSX texts", lines: texts });
  return out;
}

function sourceFiles(root, dir = "src") {
  const files = [];
  for (const entry of readdirSync(join(root, dir), { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) files.push(...sourceFiles(root, path));
    else if (/\.(ts|tsx|js|jsx|mjs)$/.test(entry.name) && !/\.(test|spec)\./.test(entry.name)) files.push(path);
  }
  return files;
}

/** @param {string} root */
export function scanChecks(root) {
  return sorted(sourceFiles(root).flatMap(file => checkFile(file.split(sep).join("/"), readFileSync(join(root, file), "utf8"))));
}

/**
 * Pure comparison; `base` is the base branch's baseline, or null when unknown.
 * @param {Violation[]} current
 * @param {Violation[]} baseline
 * @param {Violation[] | null} [base]
 */
export function compare(current, baseline, base = null) {
  const now = new Set(current.map(keyOf));
  const known = new Set(baseline.map(keyOf));
  const added = current.filter(v => !known.has(keyOf(v)));
  const gone = baseline.filter(v => !now.has(keyOf(v)));
  // A C5/C6 file that dropped all its English texts only leaves a loose ceiling: report it, don't fail (#2337).
  const fixed = gone.filter(v => !COUNTED.has(v.rule));
  const cleared = gone.filter(v => COUNTED.has(v.rule));
  const baseKeys = base ? new Set(base.map(keyOf)) : null;
  const ceiling = (list) => new Map(list.filter(v => v.lines !== undefined).map(v => [keyOf(v), v.lines]));
  const ceilings = ceiling(baseline);
  const swollen = current.filter(v => ceilings.has(keyOf(v)) && v.lines > ceilings.get(keyOf(v)))
    .map(v => ({ ...v, was: ceilings.get(keyOf(v)) }));
  const baseCeiling = base ? ceiling(base) : new Map();
  // A rule the base has no entry of is new (or fully cleared): its first baseline is accepted, then it may only shrink.
  const baseRules = base ? new Set(base.map(v => v.rule)) : null;
  const grown = baseKeys
    ? baseline.filter(v => (!baseKeys.has(keyOf(v)) && baseRules.has(v.rule)) || (baseCeiling.has(keyOf(v)) && v.lines > baseCeiling.get(keyOf(v))))
    : [];
  const rules = [...new Set([...current, ...baseline, ...(base ?? [])].map(v => v.rule))].sort();
  const count = (list, rule) => list.filter(v => v.rule === rule).length;
  const perRule = rules.map(rule => ({
    rule, now: count(current, rule), baseline: count(baseline, rule), base: base ? count(base, rule) : null,
  }));
  return { ok: !added.length && !fixed.length && !grown.length && !swollen.length, added, fixed, cleared, grown, swollen, perRule };
}

/** @param {ReturnType<typeof compare>} result */
export function report({ added, fixed, cleared = [], grown, swollen = [], perRule }) {
  const lines = ["### Boundaries (ADR-001, #1792)", "", "| Rule | Now | Baseline | vs base |", "| --- | --- | --- | --- |"];
  for (const r of perRule) {
    const delta = r.base === null ? "" : r.baseline - r.base === 0 ? "0" : `${r.baseline - r.base > 0 ? "+" : "−"}${Math.abs(r.baseline - r.base)}`;
    lines.push(`| ${r.rule} | ${r.now} | ${r.baseline} | ${delta} |`);
  }
  const list = (title, items, hint) => {
    if (!items.length) return;
    lines.push("", `**${title} (${items.length})** ${hint}`);
    for (const v of items.slice(0, 50)) {
      const unit = v.rule === ENGLISH_ERRORS ? "errors" : v.rule === ENGLISH_FALLBACKS || v.rule === ENGLISH_TEXTS ? "texts" : "lines";
      const size = v.was !== undefined ? ` (${v.was} → ${v.lines} ${unit})` : v.lines !== undefined ? ` (${v.lines} ${unit})` : "";
      lines.push(`- \`${v.rule}\`: \`${v.from}\` → \`${v.to}\`${size}`);
    }
    if (items.length > 50) lines.push(`- … ${items.length - 50} more`);
  };
  const english = (v) => v.rule === ENGLISH_ERRORS;
  const fallback = (v) => v.rule === ENGLISH_FALLBACKS;
  const jsxText = (v) => v.rule === ENGLISH_TEXTS;
  list("New violations", added.filter(v => !COUNTED.has(v.rule)), "— route it through a service/domain module (or split the file); the baseline never grows.");
  list("New English-only errors", [...added, ...swollen].filter(english), "— use ownerError (src/i18n/request-locale.ts): add the key to `errors` in messages/en.json and hi.json (#2337).");
  list("New English fallback texts", [...added, ...swollen].filter(fallback), "— use useNotices() (src/i18n/notices) or the screen's translator, e.g. `data.error ?? t(\"…\")`, with the key in messages/en.json and hi.json (#1438).");
  list("New English JSX texts", [...added, ...swollen].filter(jsxText), "— put the words in messages/en.json and hi.json and read them with the screen's translator or useNotices() (#3195).");
  list("Fixed, still in the baseline", fixed, `— baseline −${fixed.length}: run \`npm run boundaries -- --write-baseline\` and commit.`);
  list("Files with no English errors or fallbacks left (passes)", cleared, "— optional: `npm run boundaries -- --write-baseline` drops them.");
  list("Big files that grew", swollen.filter(v => !COUNTED.has(v.rule)), "— a listed file may only shrink: move code out (a new module ≤ 400 lines) before adding.");
  list("Baseline grew vs base", grown, "— the baseline may only shrink.");
  return lines.join("\n");
}

/**
 * → {cruiser, checks}; `checks` is null on a branch that predates #2071.
 * @param {string} text
 * @returns {{ cruiser: Violation[], checks: Violation[] | null }}
 */
export function readBaseline(text) {
  const parsed = JSON.parse(text);
  if (!Array.isArray(parsed?.cruiser)) throw new Error(`${BASELINE}: expected {"cruiser": [...], "checks": [...]}`);
  const entry = ({ rule, from, to, lines }) => {
    if (CEILINGED.has(rule) && !Number.isInteger(lines)) throw new Error(`${BASELINE}: ${from} needs its "lines" ceiling`);
    return lines === undefined ? { rule, from, to } : { rule, from, to, lines };
  };
  return { cruiser: parsed.cruiser.map(entry), checks: Array.isArray(parsed.checks) ? parsed.checks.map(entry) : null };
}

/**
 * Baseline entries of the rules the base branch's checker doesn't define yet (a rule this branch adds).
 * @param {string} baseScript the base branch's scripts/check-boundaries.mjs
 * @param {Violation[]} checks
 */
export const newRules = (baseScript, checks) => checks.filter(v => !baseScript.includes(`"${v.rule}"`));

function main(argv) {
  const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
  const baseIndex = argv.indexOf("--base");
  const baseRef = baseIndex >= 0 ? argv[baseIndex + 1] : null;
  const raw = execFileSync(resolve(root, "node_modules/.bin/depcruise"), ["src", "--config", ".dependency-cruiser.mjs", "--output-type", "json"], {
    cwd: root, encoding: "utf8", maxBuffer: 256 * 1024 * 1024,
  });
  const cruiser = violationsOf(JSON.parse(raw));
  const checks = scanChecks(root);
  if (argv.includes("--write-baseline")) {
    writeFileSync(resolve(root, BASELINE), `${JSON.stringify({ cruiser, checks }, null, 2)}\n`);
    console.log(`${BASELINE}: ${cruiser.length} cruiser + ${checks.length} check violations written.`);
    return 0;
  }
  const known = readBaseline(readFileSync(resolve(root, BASELINE), "utf8"));
  if (!known.checks) throw new Error(`${BASELINE}: missing "checks"; run with --write-baseline`);
  let base = null;
  if (baseRef) {
    try {
      const show = (path) => execFileSync("git", ["show", `${baseRef}:${path}`], { cwd: root, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] });
      const fromBase = readBaseline(show(BASELINE));
      // A base that predates the checks, or one rule, can't show their growth; compare those with themselves.
      base = [...fromBase.cruiser, ...(fromBase.checks ?? known.checks), ...newRules(show("scripts/check-boundaries.mjs"), known.checks)];
    } catch {
      console.log(`No ${BASELINE} on ${baseRef}; growth check skipped.`);
    }
  }
  const result = compare([...cruiser, ...checks], [...known.cruiser, ...known.checks], base);
  const text = report(result);
  console.log(text);
  if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, `${text}\n`);
  return result.ok ? 0 : 1;
}

if (process.argv[1] && realpathSync(process.argv[1]) === realpathSync(fileURLToPath(import.meta.url))) {
  process.exitCode = main(process.argv.slice(2));
}
