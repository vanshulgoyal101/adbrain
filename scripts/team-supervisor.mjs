#!/usr/bin/env node
// #573 A1: wake-up that doesn't need any chat to stay alive. launchd runs one tick every 10 min; a tick
// starts at most ONE bounded headless Copilot CLI run for the first role that has work while neither its
// waiter nor its chat is alive. Chat liveness = a ~/.copilot/session-state events.jsonl whose first prompt
// is "You are AdBrain's <Role>…" and that changed in the last --idle-min minutes.
// Usage:
//   node scripts/team-supervisor.mjs [--dry-run] [--roles devops,qa,…]   one tick (what launchd runs)
//   node scripts/team-supervisor.mjs --install | --uninstall              the LaunchAgent (StartInterval 600 s)
//   node scripts/team-supervisor.mjs --smoke                              prove the CLI runs headless here
//   node scripts/team-supervisor.mjs --restart-prompt <role|all|ceo>      the prompt to start a chat with create_session (#2476)
// Each tick also dispatches scheduled-jobs.yml when GitHub's own schedule has lapsed (#692), and once a
// night exports production to ~/.adbrain-backups and restore-drills it (#884).
// Kill switch for role runs: touch ~/.adbrain-supervisor/OFF (scheduled-job dispatch and the nightly backup keep running). Log: ~/.adbrain-supervisor/supervisor.log.
import { execFileSync as rawExecFileSync, spawn, spawnSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { appendFileSync, chmodSync, closeSync, existsSync, mkdirSync, openSync, readFileSync, readSync, readdirSync, rmSync, statSync, writeFileSync } from "node:fs";
import { cpus, freemem, homedir, loadavg, totalmem } from "node:os";
import { basename, dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import { NAMES } from "./wait-for-work.mjs";
import { probe } from "./team-status.mjs";

// One hung network call (a GitHub blip, Oct 27 16:14Z) froze a tick for 53 min and with it every wake-up: cap each call.
const CALL_TIMEOUT_MS = 120_000;
const execFileSync = (cmd, args, opts = {}) => rawExecFileSync(cmd, args, { timeout: CALL_TIMEOUT_MS, killSignal: "SIGKILL", ...opts });

/** Active worker roster: handoff bottlenecks first, then builders. CTO/CEO coordinate separately. */
export const ORDER = ["devops", "qa", "reviewer", "dev3", "dev2", "dev4", "dev5", "speed", "cpo"];
export const LABEL = "in.adbrain.team-supervisor";
// #766: with `pmset sleep 1` the Mac slept between ticks and the alert dispatch lapsed for ~2 h at a time.
// `caffeinate -s` holds off system sleep on the charger only (no sudo; on battery the Mac still sleeps).
export const AWAKE_LABEL = "in.adbrain.keep-awake";
export const WATCHDOG_LABEL = "in.adbrain.chat-watchdog";
const HOME = homedir();
export const STATE_DIR = join(HOME, ".adbrain-supervisor");
export const WATCHDOG_OFF = join(STATE_DIR, "WATCHDOG_OFF");
const SESSIONS = join(HOME, ".copilot", "session-state");
const ROSTER = join(STATE_DIR, "roster.json");
const WT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
// ADBRAIN_SUPERVISOR_CLI (JSON array) swaps the CLI for a stub in the detach smoke test; never set it in the LaunchAgent.
const CLI = process.env.ADBRAIN_SUPERVISOR_CLI ? JSON.parse(process.env.ADBRAIN_SUPERVISOR_CLI) : ["-y", "@github/copilot@1.0.103"];
const REPO = "vanshulgoyal101/adbrain";

/** Role named by a chat's first prompt ("You are AdBrain's Dev 2. …" → dev2); longest names first so "Dev 2" isn't "Dev". */
export function roleFromPrompt(text) {
  // "You are AdBrain's Dev 2.", "…'s Product Designer (…)", "…'s Competitive Intelligence Analyst": the role is
  // the first role name in the next few words. Helpers ("CTO helper") are separate chats, not the role itself.
  const m = /You are AdBrain's ([^.,;:(\n]{1,60})/i.exec(String(text ?? ""));
  if (!m) return null;
  const said = ` ${m[1].replace(/[*_`]/g, "").toLowerCase().replace(/\s+/g, " ").trim()} `;
  if (/ helper /.test(said)) return null;
  const names = Object.entries(NAMES).sort((a, b) => b[1].length - a[1].length);
  let best = null;
  for (const [role, name] of names) {
    const at = said.search(new RegExp(` ${name.toLowerCase()}(?=[ ])`));
    if (at >= 0 && (best === null || at < best.at)) best = { role, at };
  }
  return best ? best.role : null;
}

/** Event types after which a chat's turn is over: it ended, checkpointed or shut down (#573, CEO 14:25Z). */
const TURN_OVER = new Set(["assistant.turn_end", "session.usage_checkpoint", "session.shutdown", "session.task_complete", "session.idle", "hook.start", "hook.end"]);

/** The last event type in an events.jsonl tail; hooks after a turn end don't count as work. */
export function lastEventType(tail) {
  const types = String(tail ?? "").split("\n").map((line) => { try { return JSON.parse(line)?.type ?? null; } catch { return null; } }).filter(Boolean);
  const work = types.filter((t) => !t.startsWith("hook."));
  return work.at(-1) ?? types.at(-1) ?? null;
}

/** A chat is mid-turn (working) unless its last event ends the turn. */
export function midTurn(type) {
  return Boolean(type) && !TURN_OVER.has(type);
}

/** First user prompt of an events.jsonl head (only the first 64 KB is read). */
export function firstPrompt(head) {
  for (const line of head.split("\n")) {
    if (!line.includes('"user.message"')) continue;
    try { return JSON.parse(line)?.data?.content ?? null; } catch { return null; }
  }
  return null;
}

/** Active chats grouped by role, using the same recency and turn checks as liveRoles. */
export function liveRoleChats(dir = SESSIONS, idleMin = 20, now = Date.now()) {
  const chats = new Map();
  let entries = [];
  try { entries = readdirSync(dir); } catch { return chats; }
  for (const id of entries) {
    const file = join(dir, id, "events.jsonl");
    let stat;
    try { stat = statSync(file); } catch { continue; }
    if (now - stat.mtimeMs > idleMin * 60_000) continue;
    const fd = openSync(file, "r");
    const head = Buffer.alloc(65_536);
    const n = readSync(fd, head, 0, head.length, 0);
    const tailSize = Math.min(16_384, stat.size);
    const tail = Buffer.alloc(tailSize);
    readSync(fd, tail, 0, tailSize, stat.size - tailSize);
    closeSync(fd);
    // A chat that finished its turn without starting its waiter is idle, however recent its last write.
    if (!midTurn(lastEventType(tail.toString("utf8")))) continue;
    const role = roleFromPrompt(firstPrompt(head.subarray(0, n).toString("utf8")));
    if (role) {
      const roleChats = chats.get(role) ?? [];
      roleChats.push(id);
      chats.set(role, roleChats);
    }
  }
  return chats;
}

/** Recently shut-down role chats, so an external LaunchAgent can recover them without a live chat (#2936). */
export function endedRoleChats(dir = SESSIONS, _idleMin = 10, _now = Date.now()) {
  const chats = new Map();
  let entries = [];
  try { entries = readdirSync(dir); } catch { return chats; }
  for (const id of entries) {
    const file = join(dir, id, "events.jsonl");
    let stat;
    try { stat = statSync(file); } catch { continue; }
    const fd = openSync(file, "r");
    const head = Buffer.alloc(65_536);
    const n = readSync(fd, head, 0, head.length, 0);
    const tailSize = Math.min(16_384, stat.size);
    const tail = Buffer.alloc(tailSize);
    readSync(fd, tail, 0, tailSize, stat.size - tailSize);
    closeSync(fd);
    if (lastEventType(tail.toString("utf8")) !== "session.shutdown") continue;
    const role = roleFromPrompt(firstPrompt(head.subarray(0, n).toString("utf8")));
    if (role) chats.set(role, [...(chats.get(role) ?? []), { id, mtimeMs: stat.mtimeMs }]);
  }
  for (const [role, entriesForRole] of chats) chats.set(role, entriesForRole.sort((a, b) => b.mtimeMs - a.mtimeMs).map(({ id }) => id));
  return chats;
}

/** Roles whose chat (or a headless run) wrote an event in the last idleMin minutes. */
export function liveRoles(dir = SESSIONS, idleMin = 20, now = Date.now()) {
  return new Set(liveRoleChats(dir, idleMin, now).keys());
}

/** When each role was last woken, from the state log. */
export function lastWakes(state) {
  const last = {};
  for (const r of state.runs ?? []) if (!last[r.role] || r.start > last[r.role]) last[r.role] = r.start;
  return last;
}

/**
 * The one role to wake this tick, among roles with work, no waiter and no live chat (#573).
 * A role not woken for `overdueMin` goes first (longest wait first, up to two windows, then in order), so the fixed order can't starve the
 * later roles and every role with queued work gets a wake at least hourly, even past the daily cap.
 * Otherwise, under the cap, the first in order.
 */
export function pickRole(statuses, live, roles = ORDER, { last = {}, now = Date.now(), capped = false, overdueMin = 60, blocked = new Set() } = {}) {
  const ready = roles.filter((role) => statuses[role]?.state === "has-work" && !live.has(role) && !blocked.has(role));
  // Waits are capped at two windows, so long-starved roles tie and the bottleneck-first order decides (stable sort).
  const since = (role) => Math.min(last[role] ? now - Date.parse(last[role]) : Infinity, 2 * overdueMin * 60_000);
  const overdue = ready.filter((role) => since(role) >= overdueMin * 60_000).sort((a, b) => since(b) - since(a));
  const role = overdue[0] ?? (capped ? undefined : ready[0]);
  return role ? { role, items: statuses[role].items, overdue: overdue[0] === role } : null;
}

/** The run's final words (the CLI prints its last message), so the log shows what a short run decided (#573). */
export function lastWords(output, max = 220) {
  const paragraphs = String(output ?? "").trim().split(/\n\s*\n/).filter(Boolean);
  const last = (paragraphs.at(-1) ?? "").replace(/\s+/g, " ").trim();
  return last ? last.slice(0, max) : "(no output)";
}

/** Runs today, from the state log. By default only runs that did work count toward the daily cap (#573); `all` counts every run. */
export function runsToday(state, now = new Date(), { all = false } = {}) {
  const day = now.toISOString().slice(0, 10);
  return (state.runs ?? []).filter((r) => String(r.start).startsWith(day) && (all || r.worked !== false)).length;
}

/** A run did work if it left a signed "<Role> (headless):" comment, review or PR on GitHub. */
export function didWork(bodies, role) {
  const sig = `${NAMES[role]} (headless):`;
  return bodies.some((b) => String(b ?? "").includes(sig));
}

/** GitHub text written since `start`: issue/PR comments, PR reviews and PR bodies (a gh failure counts as work, to stay safe on cost). */
function workSince(role, start) {
  try {
    const gh = (path) => JSON.parse(execFileSync("gh", ["api", path], { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"], maxBuffer: 16 * 1024 * 1024 }));
    const bodies = gh(`repos/${REPO}/issues/comments?since=${start}&per_page=100`).map((c) => c.body);
    for (const pr of gh(`repos/${REPO}/pulls?state=all&sort=updated&direction=desc&per_page=30`).filter((p) => p.updated_at >= start)) {
      if (pr.created_at >= start) bodies.push(pr.body);
      for (const r of gh(`repos/${REPO}/pulls/${pr.number}/reviews?per_page=100`)) if ((r.submitted_at ?? "") >= start) bodies.push(r.body);
    }
    return didWork(bodies, role);
  } catch {
    return true;
  }
}

export function prompt(role, items, runMin) {
  const name = NAMES[role];
  return [
    `You are AdBrain's ${name}, started headless by the #573 A1 supervisor because no ${name} chat is alive.`,
    `Repo: ${WT} (current origin/next). Read AGENTS.md and the ${name} role card in docs/team/orchestration.md first.`,
    `Do ONE unit of work end to end: the first item below. Edit only in your own worktree (\`bash scripts/wt.sh <issue>\`), open a PR, and hand off with the owner label plus one arrow line. Sign every GitHub comment "${name} (headless):".`,
    `Your queue (from wait-for-work):`,
    ...items.slice(0, 3).map((i) => `- ${i}`),
    `Hard limits: no charges or refunds, no Meta writes or ad activation, no secrets printed or changed, no production settings or env changes, no force-push, no db:push, no paid Create beyond your budget share. If the item needs any of these, the owner, or the signed-in browser, post one line on the item saying what is needed (label waiting-owner, decision or owner:devops as fits) and stop.`,
    `Research and findings go in an issue comment, never as a file in the repo; outreach or contact data never in this public repo.`,
    `Never run wait-for-work and never leave anything running. Finish within ${runMin} minutes, remove your worktree once its PR is merged or handed off, then exit.`,
  ].join("\n");
}

/** Worker roles a CEO keeps one live chat for (everyone but the CEO). */
export const WORKER_ROLES = [...ORDER];

/**
 * #2476: the owner rotates CEO chats often and closes the old one. The new CEO inherits everything from GitHub and
 * git, adopts the live worker chats and respawns missing ones as independent sessions, so closing a CEO chat never
 * takes a worker down with it.
 */
function ceoPrompt() {
  const roles = WORKER_ROLES.map((r) => `${NAMES[r]} (${r})`).join(", ");
  return [
    `You are AdBrain's CEO. The previous CEO chat was closed on purpose: the daily team refresh renews every team chat once a day (owner, Nov 6). GitHub and git are your memory, not chat history; you have the owner's full authority.`,
    `1. Read AGENTS.md, then docs/team/orchestration.md (Current Dispatch, role cards, "CEO handover"), Team board #580 with today's priorities, experiments #2360, and .github/skills/multi-worker-delivery/SKILL.md.`,
    `2. Check in, in this order: CI on next and main (\`gh run list --branch next --limit 5\`); open PRs stuck green or red; production smoke and the deploy train; then everything addressed to you: \`gh issue list -l decision --state open\`, \`-l waiting-owner\`, and comments with "→ CEO". Commitments made by earlier CEOs live there or as "Next read <time>" comments; nothing else carries over.`,
    `3. The team: one live chat per role: ${roles}. Run list_sessions (workspace adbrain) and match chats by title "AdBrain <Role>" or a first prompt starting "You are AdBrain's <Role>". Read each chat's latest turn with get_session_context; adopt every live one, and never start a second chat while a role has an active writer. Re-list before every create_session and confirm the role is still missing; create at most one chat per role in this handover run. Re-list after each create and verify exactly one chat exists for that role. Each restart prompt has a spawn-id; preserve it unchanged for the create request and use it to identify duplicate replays. If duplicates exist, do not create more sessions; report the role to the CTO and continue with other missing roles; never delete another session. For each missing role, create_session with relationship "independent", model "Copilot Fusion" (always pass it: create_session otherwise copies the caller's model, and team chats run on Fusion), workspace adbrain, title "AdBrain <Role>", and the prompt from \`npm run team-supervisor -- --restart-prompt <role>\`. Never nest worker chats in your own session and never delete another session: closing your chat must not take a worker down. If worker chats are nested inside an earlier CEO's session, ask the owner to close that session first (their worktrees and branches stay on disk, and each replacement's waiter lists its unsaved worktree), then start the independent replacements, so no role ever has two writers.`,
    `4. Reaching a chat: a running chat reads no chat messages (a steer stays "processing" for hours; a queued one waits for the turn to end). Reach workers through GitHub: the owner label plus "→ <Role>:" on the issue, or a team-wide rule in the Everyone row of #580, which every waiter run prints. Use send_message (queue) only to wake a reachable idle chat with work. An ended-turn chat may reject a queued message with "Unknown chat owner", even to its creator; never replace it between daily refreshes: the daily team refresh renews every chat once a day, and the hourly health check only checks, assigns and wakes. If it has urgent actionable work, move that item to a live role in the same lane (owner label plus "→ <Role>:") after confirming no active writer, and leave its branch and worktree for the refresh. To stop harm now, kill the process by PID and post the rule on its issue.`,
    `5. Your job: delegate, decide, keep labels and priorities honest, and remove waits. Never build product code. Keep every worker on the #580 outcome filter. Money, Meta writes, secrets, migrations and production settings keep their gates. Ask the owner only in one batched list (label waiting-owner). Act without waiting for owner prompts (owner, Dec 6): each pass, look at one core production screen as an owner would (phone and desktop) and file every visible defect as a core issue with an owner. Answer the owner with one line first, then a short table of what you saw / what it is / status, and at most one owner action.`,
    `6. Leave nothing in chat memory: every decision or promise goes on its GitHub issue the moment you make it, so the next CEO can take over at any time. Between owner requests, run \`node scripts/wait-for-work.mjs --me ceo --max-min 9\` (bash initial_wait 600) in the foreground from a worktree on current origin/next, and run it again when it exits.`,
  ].join("\n");
}

/** The prompt a CEO sends with create_session to (re)start a role's chat (#573, #2476; GitHub is the memory). */
export function restartPrompt(role) {
  const name = NAMES[role];
  if (!name) throw new Error(`unknown role ${role}`);
  if (role === "ceo") return ceoPrompt();
  return [
    `You are AdBrain's ${name}. Your old chat ended (a VS Code restart or a CEO handover), so start fresh.`,
    `spawn-id: ${randomUUID()}`,
    `Read AGENTS.md, then the Current Dispatch and your role card in docs/team/orchestration.md, then your row and today's priorities on Team board #580.`,
    `Your queue: \`gh issue list -R vanshulgoyal101/adbrain -l owner:${role} --state open\`; work the top item of your #580 row first.`,
    `Work only in your own worktree under ~/Development/copilot/adbrain-wt/ (\`bash scripts/wt.sh <issue>\`). Run commands in the foreground only and never leave anything running. Sign your comments "${name}:".`,
    `Do not use ask_user for routine questions: decide within your role, or post "→ CEO:" on the issue for a CEO decision, add the decision label, and continue other actionable work. Required owner approvals, mandatory confirmations and prompts still apply.`,
    `This task never completes: do not call task_complete and do not end your turn after an item. Loop: work → \`node scripts/wait-for-work.mjs --me ${role} --max-min 9\` (bash initial_wait 600) in the foreground from a worktree on current origin/next → work. Never end your turn: an ended turn can't be woken by labels, so when the waiter exits (work found or timed out), run it again.`,
    `Waiter rule: run the waiter with the bash tool in mode "sync" with initial_wait 600; while it is still running, call read_bash on the same shellId with delay 600 until it exits. That is the foreground. Never stop_bash the waiter, and never end your turn while it runs or after it exits.`,
  ].join("\n");
}

/** GitHub runs scheduled-jobs.yml every 2–5 h instead of hourly (#692): dispatch when its latest run started over `staleMin` minutes ago (59, matching the hourly cron; #2884) and none is waiting or running. */
export function scheduledJobsDue(latest, now = Date.now(), staleMin = 59) {
  if (!latest) return true;
  if (latest.status && latest.status !== "completed") return false;
  const started = Date.parse(latest.createdAt);
  return !Number.isFinite(started) || now - started > staleMin * 60_000;
}

/** #1495: the reason to hold a headless run while the shared Mac is overloaded, or null to launch. */
export function loadSkip({ load1, cores, availableBytes }, { maxLoadPerCore = 1.5, minFreeGb = 2 } = {}) {
  const perCore = load1 / Math.max(1, cores);
  if (perCore > maxLoadPerCore) return `load ${load1.toFixed(1)} on ${cores} cores (${perCore.toFixed(2)}/core > ${maxLoadPerCore})`;
  const gb = availableBytes / 2 ** 30;
  if (gb < minFreeGb) return `${gb.toFixed(1)} GB memory available (< ${minFreeGb} GB)`;
  return null;
}

/**
 * os.freemem() on macOS counts only never-used pages (≈0.2 GB on a healthy 8 GB Mac), so use the kernel's memory-pressure
 * level instead. Absolute path: the LaunchAgent's PATH has no /usr/sbin, and a missing sysctl fell back to freemem().
 */
export function machineLoad() {
  let availableBytes = freemem();
  if (process.platform === "darwin") {
    const level = Number(spawnSync("/usr/sbin/sysctl", ["-n", "kern.memorystatus_level"], { encoding: "utf8" }).stdout?.trim());
    if (Number.isFinite(level) && level > 0) availableBytes = (totalmem() * level) / 100;
  }
  return { load1: loadavg()[0], cores: cpus().length, availableBytes };
}

export const BACKUP_DIR = join(HOME, ".adbrain-backups");
const BACKUP_KEEP = 7;

/** One export a night: due once the newest is older than the latest 20:00Z (01:30 IST). A Mac that slept through it catches up on wake. */
export function exportDue(newest, now = new Date()) {
  let cutoff = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate(), 20);
  if (now.getTime() < cutoff) cutoff -= 24 * 3_600_000;
  return !newest || Date.parse(newest) < cutoff;
}

/** Exports are named by their ISO time: an encrypted `<time>.tar.gz.cms` (#1762) or a legacy plaintext folder. */
export const EXPORT_NAME = /^\d{4}-\d{2}-\d{2}T\d{2}-\d{2}Z(\.tar\.gz\.cms)?$/;
const UNVERIFIED_EXPORT_NAME = /^\d{4}-\d{2}-\d{2}T\d{2}-\d{2}Z\.unverified\.tar\.gz\.cms$/;

/** Keep the newest `keep` exports. */
export function exportsToPrune(names, keep = BACKUP_KEEP, pattern = EXPORT_NAME) {
  return names.filter((n) => pattern.test(n)).sort().reverse().slice(keep);
}

const OPENSSL = ["/opt/homebrew/opt/openssl@3/bin/openssl", "/usr/local/opt/openssl@3/bin/openssl"].find((p) => existsSync(p)) ?? "openssl";

/** #1762: tar the drilled export, CMS-encrypt it to the backup certificate (the private key stays in the keychain), then delete the plaintext. */
export function encryptExport(dir, run = spawnSync, verified = true) {
  const tarball = `${dir}.tar.gz`, sealed = `${dir}${verified ? "" : ".unverified"}.tar.gz.cms`;
  const tar = run("tar", ["-czf", tarball, "-C", dirname(dir), basename(dir)], { encoding: "utf8" });
  const cms = tar.status === 0 ? run(OPENSSL, ["cms", "-encrypt", "-binary", "-aes256", "-outform", "DER", "-in", tarball, "-out", sealed,
    join(WT, ".github/backup/backup-cert.crt")], { encoding: "utf8" }) : null;
  rmSync(tarball, { force: true });
  rmSync(dir, { recursive: true, force: true });
  if (cms?.status === 0 && existsSync(sealed)) {
    chmodSync(sealed, 0o600);
    return true;
  }
  rmSync(sealed, { force: true });
  return false;
}

const folderTime = (name) => `${name.slice(0, 13)}:${name.slice(14, 16)}:00Z`;

/** #1857: once a UTC day, warn 90 days before the Meta API version we call is retired (scripts/graph-sunset.mjs). */
function dailyGraphSunsetCheck(dry) {
  const stamp = join(STATE_DIR, `graph-sunset-${new Date().toISOString().slice(0, 10)}`);
  if (existsSync(stamp)) return;
  if (dry) return console.log("would check the Meta API version's retirement date");
  const result = spawnSync(process.execPath, ["scripts/graph-sunset.mjs"], { cwd: WT, encoding: "utf8", timeout: 60_000 });
  log(`graph sunset: ${`${result.stdout ?? ""}${result.stderr ?? ""}`.trim().split("\n").join(" | ").slice(0, 240)}`);
  if (result.status === 0) writeFileSync(stamp, "");
}

function runSupervisorScript(script, args, timeout) {
  return spawnSync(process.execPath, [script, ...args], { cwd: WT, encoding: "utf8", timeout });
}

function notifyExportFailure({ name, exported, restored, sealed, tail, logLine }) {
  try {
    const title = "Nightly production export failed";
    const open = JSON.parse(execFileSync("gh", ["issue", "list", "-R", REPO, "--state", "open", "--search", `in:title "${title}"`, "--json", "number"], { encoding: "utf8" }));
    if (open.length) return;
    const unverified = sealed && restored?.status !== 0
      ? ` The unverified encrypted export is retained as ${name}.unverified.tar.gz.cms; the next tick retries.`
      : "";
    execFileSync("gh", ["issue", "create", "-R", REPO, "-l", "core", "-l", "bug", "-l", "owner:devops", "-t", title, "-b",
      `The supervisor's nightly export (#884) failed at ${name}. Export exit ${exported.status}; restore drill exit ${restored?.status ?? "not run"}; encrypted ${sealed}.${unverified}\nLast lines: ${tail(restored ?? exported).slice(0, 300)}\n\nRerun by hand: \`node scripts/db-export.mjs export ~/.adbrain-backups/<now>\` then \`restore\` (docs/operations/backups.md#data-safety-and-recovery). Until an export succeeds, no destructive migration.`], { stdio: "ignore" });
  } catch (error) {
    logLine(`nightly export alert failed: ${String(error?.message ?? error).split("\n")[0].slice(0, 160)}`);
  }
}

/** Nightly free-plan backup (#884): export, restore-drill it, prune, and open one issue when it fails. */
export function nightlyExport(dry, {
  backupDir = BACKUP_DIR,
  now = new Date(),
  runScript = runSupervisorScript,
  logLine = log,
  notifyFailure = notifyExportFailure,
} = {}) {
  mkdirSync(backupDir, { recursive: true, mode: 0o700 });
  const names = readdirSync(backupDir).filter((n) => EXPORT_NAME.test(n)).sort();
  const newest = names.at(-1);
  if (!exportDue(newest ? folderTime(newest) : null, now)) return;
  if (dry) return console.log(`would export production to ${backupDir} (newest ${newest ?? "none"})`);
  const name = now.toISOString().slice(0, 16).replace(":", "-") + "Z";
  const dir = join(backupDir, name);
  const run = (command) => runScript("scripts/db-export.mjs", [command, dir], 15 * 60_000);
  const exported = run("export");
  const restored = exported.status === 0 ? run("restore") : null;
  const verified = restored?.status === 0;
  const sealed = exported.status === 0 && encryptExport(dir, spawnSync, verified);
  const ok = exported.status === 0 && verified && sealed;
  // The error line first (stacks end in "Node.js vNN"), never anything that looks like a credential.
  const tail = (r) => {
    if (!r) return "not run";
    const lines = `${r.stdout ?? ""}${r.stderr ?? ""}`.trim().split("\n").map((l) => l.trim()).filter((l) => l && !/token|secret|password|apikey/i.test(l));
    const error = lines.find((l) => /^(\w*Error|Error)\b|ERR_|failed/i.test(l));
    return [error, ...lines.slice(-2)].filter(Boolean).join(" | ");
  };
  if (ok) {
    logLine(`nightly export ${name}: ${tail(restored).slice(0, 200)}`);
    // #1891: after a good backup, drop the core smoke's old unreferenced images so Storage stays under the free plan.
    const pruned = runScript("scripts/prune-smoke-storage.mjs", ["--apply"], 5 * 60_000);
    logLine(`smoke storage prune: ${tail(pruned).slice(0, 200)}`);
    for (const old of exportsToPrune([...names, `${name}.tar.gz.cms`])) rmSync(join(backupDir, old), { recursive: true, force: true });
    return;
  }
  rmSync(dir, { recursive: true, force: true });
  logLine(`nightly export ${name} FAILED: export ${exported.status}, restore ${restored?.status ?? "-"}, encrypted ${sealed}`);
  if (sealed && !verified) {
    for (const old of exportsToPrune(readdirSync(backupDir), BACKUP_KEEP, UNVERIFIED_EXPORT_NAME)) {
      rmSync(join(backupDir, old), { force: true });
    }
  }
  notifyFailure({ name, exported, restored, sealed, tail, logLine });
}

/** #1856: once a UTC day, alert at 80% of a Supabase free-plan quota (scripts/plan-usage.mjs opens or updates one issue). */
function dailyUsageCheck(dry) {
  const stamp = join(STATE_DIR, `usage-${new Date().toISOString().slice(0, 10)}`);
  if (existsSync(stamp)) return;
  if (dry) return console.log("would check Supabase free-plan usage");
  const result = spawnSync(process.execPath, ["scripts/plan-usage.mjs"], { cwd: WT, encoding: "utf8", timeout: 2 * 60_000 });
  log(`plan usage: ${`${result.stdout ?? ""}${result.stderr ?? ""}`.trim().split("\n").join(" | ").slice(0, 240)}`);
  if (result.status === 0) writeFileSync(stamp, "");
}

/** The nightly encrypted pg_dump (#884): GitHub's schedule is best effort, so dispatch it when its newest run is over 23 h old. */
function dispatchBackup(dry) {
  try {
    const [latest] = JSON.parse(execFileSync("gh", ["run", "list", "-R", REPO, "-w", "db-backup.yml", "-L", "1", "--json", "createdAt,status"], { encoding: "utf8" }));
    if (!scheduledJobsDue(latest, Date.now(), 23 * 60)) return;
    if (dry) return console.log(`would dispatch db-backup.yml (last run ${latest?.createdAt ?? "none"})`);
    execFileSync("gh", ["workflow", "run", "db-backup.yml", "-R", REPO, "--ref", "main"], { stdio: "ignore" });
    log(`dispatched db-backup.yml (last run ${latest?.createdAt ?? "none"})`);
  } catch (error) {
    log(`db-backup dispatch failed: ${String(error?.message ?? error).split("\n")[0].slice(0, 160)}`);
  }
}

/** At most one dispatch per tick; a gh failure is logged and never stops the tick. */
function dispatchScheduledJobs(dry) {
  try {
    const [latest] = JSON.parse(execFileSync("gh", ["run", "list", "-R", REPO, "-w", "scheduled-jobs.yml", "-L", "1", "--json", "createdAt,status"], { encoding: "utf8" }));
    if (!scheduledJobsDue(latest)) return;
    // A manually disabled workflow is a deliberate pause (#2884), not a failure: skip it quietly.
    if (execFileSync("gh", ["api", `repos/${REPO}/actions/workflows/scheduled-jobs.yml`, "--jq", ".state"], { encoding: "utf8" }).trim() !== "active") return;
    if (dry) return console.log(`would dispatch scheduled-jobs.yml (last run ${latest?.createdAt ?? "none"})`);
    execFileSync("gh", ["workflow", "run", "scheduled-jobs.yml", "-R", REPO, "--ref", "main"], { stdio: "ignore" });
    log(`dispatched scheduled-jobs.yml (last run ${latest?.createdAt ?? "none"})`);
  } catch (error) {
    log(`scheduled-jobs dispatch failed: ${String(error?.message ?? error).split("\n")[0].slice(0, 160)}`);
  }
}

function log(line) {
  mkdirSync(STATE_DIR, { recursive: true });
  appendFileSync(join(STATE_DIR, "supervisor.log"), `${new Date().toISOString()} ${line}\n`);
}

function readState() {
  try { return JSON.parse(readFileSync(join(STATE_DIR, "state.json"), "utf8")); } catch { return { runs: [] }; }
}

function writeState(state) {
  mkdirSync(STATE_DIR, { recursive: true });
  state.runs = (state.runs ?? []).slice(-200);
  writeFileSync(join(STATE_DIR, "state.json"), JSON.stringify(state, null, 2));
}

/** Keep this worktree on origin/next so each tick runs current team code (main lags while releases wait); false (no refresh) if anyone left edits here. */
function refresh() {
  const dirty = execFileSync("git", ["-C", WT, "status", "--porcelain"], { encoding: "utf8" }).trim();
  if (dirty) {
    log("refresh skipped: worktree has local changes");
    return false;
  }
  // stdio ignored: a killed git can leave git-remote-https holding a pipe, and the call would wait on it.
  try {
    execFileSync("git", ["-C", WT, "fetch", "-q", "origin", "next"], { stdio: "ignore" });
    execFileSync("git", ["-C", WT, "reset", "-q", "--hard", "origin/next"], { stdio: "ignore" });
  } catch (error) {
    log(`refresh failed, running the current checkout: ${String(error?.message ?? error).split("\n")[0].slice(0, 160)}`);
  }
  return true;
}

/** The headless run still going, if any: runs are detached from the tick (#766), so a tick checks the recorded pid. */
export function activeRun(state, alive = pidAlive) {
  const run = (state.runs ?? []).findLast((r) => r.pid && !r.end);
  return run && alive(run.pid) ? run : null;
}

function pidAlive(pid) {
  try { process.kill(pid, 0); return true; } catch { return false; }
}

function runCli(args, runMin, outFile) {
  return new Promise((done) => {
    const out = openSync(outFile, "a");
    const child = spawn("npx", [...CLI, ...args], { cwd: WT, stdio: ["ignore", out, out], env: { ...process.env, ADBRAIN_HEADLESS: "1" } });
    const timer = setTimeout(() => { log(`run over ${runMin} min, stopping pid ${child.pid}`); child.kill("SIGTERM"); }, runMin * 60_000);
    child.on("exit", (code, signal) => { clearTimeout(timer); closeSync(out); done(signal ? `signal ${signal}` : `exit ${code}`); });
  });
}

// #1513: deny rules beat --allow-all-tools. `gh auth token` prints the GitHub token; secrets and variables are DevOps's.
// Releases, applied migrations and Meta writes are refused in code via ADBRAIN_HEADLESS (scripts/lib/headless.mjs).
export const agentArgs = (text, credits, wt = WT) => [
  "-p", text, "-C", wt, "--autopilot", "--no-ask-user", "--allow-all-tools",
  "--deny-tool", "shell(launchctl)", "--deny-tool", "shell(vercel)", "--deny-tool", "shell(supabase)",
  "--deny-tool", "shell(gh auth)", "--deny-tool", "shell(gh secret)", "--deny-tool", "shell(gh variable)",
  "--max-ai-credits", String(credits), "-s",
];

export const resumeArgs = (sessionId, text, credits, wt = WT) => [
  "--resume", sessionId, "-p", text, "--model", "auto", "-C", wt,
  "--autopilot", "--no-ask-user", "--allow-all-tools",
  "--add-dir", join(HOME, "Development", "copilot", "adbrain-wt"),
  "--add-dir", join(HOME, "Development", "copilot", "adbrain.worktrees"),
  "--add-dir", join(HOME, "Development", "copilot", "adbrain"),
  "--add-dir", STATE_DIR, "--add-dir", "/tmp",
  "--deny-tool", "shell(launchctl)", "--deny-tool", "shell(vercel)", "--deny-tool", "shell(supabase)",
  "--deny-tool", "shell(gh auth)", "--deny-tool", "shell(gh secret)", "--deny-tool", "shell(gh variable)",
  "--max-ai-credits", String(credits), "-s",
];

const xml = (text) => text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

export const awakePlist = () => `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict>
  <key>Label</key><string>${AWAKE_LABEL}</string>
  <key>ProgramArguments</key><array><string>/usr/bin/caffeinate</string><string>-s</string></array>
  <key>KeepAlive</key><true/>
  <key>RunAtLoad</key><true/>
</dict></plist>
`;

/** `roles` null = every role in ORDER at tick time, so new roles need no reinstall. */
export function plist(roles) {
  const path = [dirname(process.execPath), "/opt/homebrew/bin", "/usr/local/bin", "/usr/bin", "/bin"].join(":");
  const cmd = `cd '${WT}' && exec '${process.execPath}' scripts/team-supervisor.mjs${roles ? ` --roles ${roles.join(",")}` : ""}`;
  return `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict>
  <key>Label</key><string>${LABEL}</string>
  <key>ProgramArguments</key><array><string>/bin/sh</string><string>-c</string><string>${xml(cmd)}</string></array>
  <key>EnvironmentVariables</key><dict><key>PATH</key><string>${path}</string></dict>
  <key>StartInterval</key><integer>600</integer>
  <key>RunAtLoad</key><true/>
  <key>StandardOutPath</key><string>${join(STATE_DIR, "launchd.out.log")}</string>
  <key>StandardErrorPath</key><string>${join(STATE_DIR, "launchd.err.log")}</string>
</dict></plist>
`;
}

export function watchdogPlist() {
  const path = [dirname(process.execPath), "/opt/homebrew/bin", "/usr/local/bin", "/usr/bin", "/bin"].join(":");
  const cmd = `cd '${WT}' && exec '${process.execPath}' scripts/team-supervisor.mjs --watchdog`;
  return `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple Computer//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict>
  <key>Label</key><string>${WATCHDOG_LABEL}</string>
  <key>ProgramArguments</key><array><string>/bin/sh</string><string>-c</string><string>${xml(cmd)}</string></array>
  <key>EnvironmentVariables</key><dict><key>PATH</key><string>${path}</string></dict>
  <key>StartInterval</key><integer>300</integer>
  <key>RunAtLoad</key><true/>
</dict></plist>
`;
}

function activeRoster() {
  try {
    const data = JSON.parse(readFileSync(ROSTER, "utf8"));
    return new Map((data.roles ?? []).filter((entry) => entry.active).map((entry) => {
      const role = Object.entries(NAMES).find(([, name]) => name.toLowerCase() === String(entry.role).toLowerCase())?.[0];
      return role ? [role, entry] : null;
    }).filter(Boolean));
  } catch (error) {
    log(`chat watchdog: roster read failed (${String(error?.message ?? error).split("\n")[0]})`);
    return new Map();
  }
}

function sessionPrompt(id) {
  try { return firstPrompt(readFileSync(join(SESSIONS, id, "events.jsonl"), "utf8").slice(0, 65_536)) ?? ""; } catch { return ""; }
}

async function finishResume(role, session, start, runMin, credits) {
  const outFile = join(STATE_DIR, "recovery", `${role}-${start.replace(/[:.]/g, "-")}.log`);
  mkdirSync(dirname(outFile), { recursive: true });
  const result = await runCli(resumeArgs(session, `Resume this existing ${NAMES[role]} chat in place. Inspect the queue and continue the oldest actionable item. Do not create a new chat.`, credits), runMin, outFile);
  const state = readState();
  const run = (state.runs ?? []).findLast((entry) => entry.recovery && entry.role === role && entry.session === session && entry.start === start);
  if (run) Object.assign(run, { end: new Date().toISOString(), result });
  writeState(state);
  log(`chat watchdog recovery finished ${role} session ${session}: ${result}`);
}

function watchdogTick({ dry = false, runMin = 40, credits = "150" } = {}) {
  if (existsSync(WATCHDOG_OFF)) return dry ? console.log("chat watchdog: WATCHDOG_OFF switch") : log("chat watchdog: WATCHDOG_OFF switch");
  const roster = activeRoster();
  const ended = endedRoleChats(SESSIONS);
  const state = readState();
  const now = Date.now();
  const day = new Date(now).toISOString().slice(0, 10);
  const recoveriesToday = (state.runs ?? []).filter((run) => run.recovery && String(run.start).startsWith(day)).length;
  const live = liveRoles(SESSIONS);
  const candidates = [];
  for (const [role, entry] of roster) {
    const session = ended.get(role)?.find((id) => {
      const prompt = sessionPrompt(id);
      return prompt.match(/spawn-id:\s*([^\s]+)/i)?.[1] === entry.spawnId || entry.session?.includes(id);
    });
    if (!session || live.has(role)) continue;
    const recent = (state.runs ?? []).some((run) => run.recovery && run.role === role && run.session === session
      && !run.end && pidAlive(run.pid));
    const cooldown = (state.runs ?? []).some((run) => run.recovery && run.role === role && run.session === session
      && now - Date.parse(run.start) < 30 * 60_000);
    if (!recent && !cooldown) candidates.push({ role, session });
  }
  if (!candidates.length) return dry ? console.log("chat watchdog: no eligible shutdowns") : log("chat watchdog: no eligible shutdowns");
  const overloaded = loadSkip(machineLoad(), {
    maxLoadPerCore: Number(process.env.ADBRAIN_SUPERVISOR_MAX_LOAD ?? 1.5),
    minFreeGb: Number(process.env.ADBRAIN_SUPERVISOR_MIN_FREE_GB ?? 2),
  });
  if (overloaded) return dry ? console.log(`chat watchdog: Mac overloaded (${overloaded})`) : log(`chat watchdog: skipped recoveries (${overloaded})`);
  const room = Math.max(0, 12 - recoveriesToday);
  for (const { role, session } of candidates.slice(0, room)) {
    const start = new Date().toISOString();
    if (dry) {
      console.log(`would resume ${NAMES[role]} session ${session}`);
      continue;
    }
    const run = { role, start, recovery: true, session };
    const child = spawn(process.execPath, [fileURLToPath(import.meta.url), "--resume-role", role, "--resume-session", session, "--run-start", start, "--run-min", String(runMin), "--credits", String(credits)], {
      cwd: WT, detached: true, stdio: "ignore",
    });
    child.unref();
    run.pid = child.pid;
    state.runs = [...(state.runs ?? []), run];
    log(`chat watchdog resumed ${role} session ${session} (pid ${child.pid})`);
  }
  writeState(state);
}

async function main() {
  const { values } = parseArgs({
    options: {
      "dry-run": { type: "boolean", default: false },
      install: { type: "boolean", default: false },
      "install-watchdog": { type: "boolean", default: false },
      uninstall: { type: "boolean", default: false },
      smoke: { type: "boolean", default: false },
      "restart-prompt": { type: "string" },
      roles: { type: "string" },
      "idle-min": { type: "string", default: "20" },
      "run-min": { type: "string", default: "40" },
      "max-runs-day": { type: "string", default: "8" },
      "max-runs-hard": { type: "string", default: "30" },
      "overdue-min": { type: "string", default: "60" },
      credits: { type: "string", default: "150" },
      "run-role": { type: "string" },
      "resume-role": { type: "string" },
      "resume-session": { type: "string" },
      "run-start": { type: "string" },
      watchdog: { type: "boolean", default: false },
    },
  });
  const roles = values.roles ? values.roles.split(",").map((r) => r.trim()).filter((r) => ORDER.includes(r)) : ORDER;
  const runMin = Number(values["run-min"]);
  const agentFile = join(HOME, "Library", "LaunchAgents", `${LABEL}.plist`);
  const domain = `gui/${process.getuid()}`;

  if (values["restart-prompt"]) {
    const which = values["restart-prompt"] === "all" ? WORKER_ROLES : [values["restart-prompt"]];
    return console.log(which.map((r) => `## ${NAMES[r]}\n${restartPrompt(r)}`).join("\n\n"));
  }
  const watchdogFile = join(HOME, "Library", "LaunchAgents", `${WATCHDOG_LABEL}.plist`);
  if (values["install-watchdog"]) {
    try { execFileSync("launchctl", ["bootout", domain, watchdogFile], { stdio: "ignore" }); } catch { /* not loaded */ }
    mkdirSync(STATE_DIR, { recursive: true });
    writeFileSync(watchdogFile, watchdogPlist());
    execFileSync("launchctl", ["bootstrap", domain, watchdogFile]);
    return console.log(`installed ${WATCHDOG_LABEL}: every 5 min`);
  }
  if (values.install || values.uninstall) {
    const awakeFile = join(HOME, "Library", "LaunchAgents", `${AWAKE_LABEL}.plist`);
    const watchdogFile = join(HOME, "Library", "LaunchAgents", `${WATCHDOG_LABEL}.plist`);
    for (const file of [agentFile, awakeFile, watchdogFile]) {
      try { execFileSync("launchctl", ["bootout", domain, file], { stdio: "ignore" }); } catch { /* not loaded */ }
    }
    if (values.uninstall) {
      for (const file of [agentFile, awakeFile, watchdogFile]) rmSync(file, { force: true });
      return console.log(`removed ${LABEL}, ${WATCHDOG_LABEL} and ${AWAKE_LABEL}`);
    }
    mkdirSync(STATE_DIR, { recursive: true });
    writeFileSync(agentFile, plist(values.roles ? roles : null));
    writeFileSync(awakeFile, awakePlist());
    writeFileSync(watchdogFile, watchdogPlist());
    for (const file of [agentFile, awakeFile, watchdogFile]) execFileSync("launchctl", ["bootstrap", domain, file]);
    return console.log(`installed ${LABEL}: every 10 min; ${WATCHDOG_LABEL}: every 5 min; ${AWAKE_LABEL} keeps the Mac awake on the charger`);
  }

  mkdirSync(STATE_DIR, { recursive: true });
  if (values.smoke) {
    const out = join(STATE_DIR, "smoke.log");
    const result = await runCli(["-p", "Reply with exactly the word: ok", "-C", WT, "--no-ask-user", "--max-ai-credits", "30", "-s"], 5, out);
    return console.log(`${result}: ${readFileSync(out, "utf8").trim().split("\n").pop()}`);
  }
  if (values.watchdog) return watchdogTick({ dry: values["dry-run"], runMin, credits: values.credits });
  // OFF stops only the headless role runs (#1525): production's scheduled jobs and the nightly backup depend on these dispatches.
  dispatchScheduledJobs(values["dry-run"]);
  dispatchBackup(values["dry-run"]);
  dailyGraphSunsetCheck(values["dry-run"]);
  const fresh = values["dry-run"] ? true : refresh();
  nightlyExport(values["dry-run"]);
  dailyUsageCheck(values["dry-run"]);
  // A detached run (#766) finishes the run it was given and records it; the tick that started it has long returned.
  if (values["run-role"]) return finishRun(values["run-role"], values["run-start"], runMin, values.credits);
  if (values["resume-role"]) return finishResume(values["resume-role"], values["resume-session"], values["run-start"], runMin, values.credits);
  if (existsSync(join(STATE_DIR, "OFF"))) return values["dry-run"] ? console.log("no role runs: OFF switch") : log("tick: no role runs (OFF switch)");
  // #1513: runs share this worktree; edits left here (this script included) would be what the next run executes.
  if (!fresh) return log("tick: no role runs: the supervisor worktree has local edits; clean it to resume");
  const state = readState();
  for (const r of state.runs ?? []) if (r.pid && !r.end && !pidAlive(r.pid)) Object.assign(r, { end: new Date().toISOString(), result: "lost (process gone)" });
  const busy = activeRun(state);
  if (busy) return log(`tick: ${busy.role} run still going (pid ${busy.pid}, since ${busy.start})`);
  // The hard ceiling bounds cost whatever the runs did; the daily cap counts only runs that did work.
  if (runsToday(state, new Date(), { all: true }) >= Number(values["max-runs-hard"])) return log(`tick skipped: hard ceiling ${values["max-runs-hard"]} runs reached`);
  const capped = runsToday(state) >= Number(values["max-runs-day"]);

  const liveChats = liveRoleChats(SESSIONS, Number(values["idle-min"]));
  const duplicateChats = new Map([...liveChats].filter(([, chats]) => chats.length > 1).map(([role, chats]) => [role, chats.length]));
  const blocked = new Set(duplicateChats.keys());
  const live = new Set([...liveChats.keys()].filter((role) => !blocked.has(role)));
  const statuses = {};
  for (const role of roles) if (!live.has(role) && !blocked.has(role)) statuses[role] = probe(role);
  const pick = pickRole(statuses, live, roles, { last: lastWakes(state), capped, overdueMin: Number(values["overdue-min"]), blocked });
  const summary = roles.map((r) => `${r}:${blocked.has(r) ? `duplicate chats (${duplicateChats.get(r)})` : live.has(r) ? "live" : statuses[r]?.state}`).join(" ");
  if (!pick) return log(capped ? `tick: daily cap ${values["max-runs-day"]} reached, nobody overdue (${summary})` : `tick: nothing to wake (${summary})`);
  const overloaded = loadSkip(machineLoad(), {
    maxLoadPerCore: Number(process.env.ADBRAIN_SUPERVISOR_MAX_LOAD ?? 1.5),
    minFreeGb: Number(process.env.ADBRAIN_SUPERVISOR_MIN_FREE_GB ?? 2),
  });
  if (overloaded) {
    const why = `tick skipped: Mac overloaded, ${overloaded}; would wake ${pick.role}`;
    return values["dry-run"] ? console.log(why) : log(why);
  }
  if (values["dry-run"]) return console.log(`would wake ${NAMES[pick.role]}${pick.overdue ? " (overdue)" : ""} on: ${pick.items[0]}\n(${summary})`);

  const run = { role: pick.role, item: pick.items[0]?.slice(0, 160), items: pick.items.slice(0, 3), start: new Date().toISOString() };
  log(`waking ${pick.role}${pick.overdue ? " (overdue)" : ""}${capped ? " past the daily cap" : ""}: ${run.item} (${summary})`);
  // Detached, so this tick returns and the next ones keep dispatching scheduled jobs on time (#766).
  const child = spawn(process.execPath, [fileURLToPath(import.meta.url), "--run-role", pick.role, "--run-start", run.start, "--run-min", String(runMin), "--credits", String(values.credits)],
    { cwd: WT, detached: true, stdio: "ignore" });
  child.unref();
  run.pid = child.pid;
  state.runs = [...(state.runs ?? []), run];
  writeState(state);
}

/** Runs one headless role run to the end and records it on its state entry (re-read: ticks may have written meanwhile). */
async function finishRun(role, start, runMin, credits) {
  const entry = readState().runs?.find((r) => r.role === role && r.start === start);
  const items = entry?.items ?? (entry?.item ? [entry.item] : []);
  const runLog = join(STATE_DIR, `run-${role}.log`);
  writeFileSync(runLog, "");
  const result = await runCli(agentArgs(prompt(role, items, runMin), credits), runMin, runLog);
  const state = readState();
  const run = state.runs?.find((r) => r.role === role && r.start === start) ?? { role, start };
  if (!state.runs?.includes(run)) state.runs = [...(state.runs ?? []), run];
  run.result = result;
  run.summary = lastWords(readFileSync(runLog, "utf8"));
  run.end = new Date().toISOString();
  run.worked = workSince(role, start);
  writeState(state);
  log(`run ${role} ended: ${run.result}${run.worked ? "" : " (no signed GitHub work: not counted)"} · ${run.summary}`);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) await main();
