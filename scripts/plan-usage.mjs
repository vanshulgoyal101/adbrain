// #1856: alert before a Supabase free-plan quota is hit (we're on Free, #884). Reads usage through the Management API
// (the operator's token stays on the Mac; the team supervisor runs this once a day) and opens or updates one issue at
// 80% of any quota. Names and numbers only. Egress bytes aren't exposed by the API: read them in the dashboard.
//   node scripts/plan-usage.mjs [--dry-run]
import { execFileSync } from "node:child_process";
import { readFile } from "node:fs/promises";
import { homedir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs, parseEnv } from "node:util";

const MB = 1024 * 1024;
/** Supabase Free plan quotas (supabase.com/pricing); change here if the plan changes. */
export const FREE_QUOTAS = { database: 500 * MB, storage: 1024 * MB, mau: 50_000 };
const LABELS = { database: "Database size", storage: "Storage (all buckets)", mau: "Monthly active users" };
const show = (key, value) => (key === "mau" ? String(value) : `${Math.round(value / MB)} MB`);

/** One line per quota; `over` when usage reaches `threshold` of it. */
export function usageLines(usage, quotas = FREE_QUOTAS, threshold = 0.8) {
  return Object.keys(quotas).map((key) => {
    const ratio = usage[key] / quotas[key];
    return { key, over: ratio >= threshold, text: `${LABELS[key]}: ${show(key, usage[key])} of ${show(key, quotas[key])} (${Math.round(ratio * 100)}%)` };
  });
}

/** Hobby has no Active CPU endpoint (#2899): function GB-hours ÷ 2 GB (the memory size) bounds CPU hours from above. */
export const VERCEL_CPU_LIMIT_HOURS = 4;
export const VERCEL_ALERT_HOURS = 2;
export function vercelCpuCeiling(days) {
  const gbHours = days.reduce((sum, day) => sum + (day.function_execution_successful_gb_hours ?? 0) + (day.function_execution_error_gb_hours ?? 0) + (day.function_execution_timeout_gb_hours ?? 0), 0);
  return { gbHours, cpuHours: gbHours / 2 };
}

const TITLE = "Supabase free-plan quota above 80%";
const REPO = "vanshulgoyal101/adbrain";
const VERCEL_TITLE = "Vercel Active CPU ceiling above 2 h this month";

async function vercelCheck(dryRun) {
  let token = process.env.VERCEL_TOKEN;
  if (!token) {
    const file = await readFile(join(homedir(), "Development/copilot/adbrain/.env.local"), "utf8").catch(() => "");
    token = parseEnv(file).VERCEL_TOKEN;
  }
  if (!token) throw new Error("Vercel token is unavailable");
  const now = new Date();
  const from = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1)).toISOString();
  const response = await fetch(`https://api.vercel.com/v2/usage?type=requests&from=${from}&to=${now.toISOString()}&slug=vanshul-goyals-projects`, { headers: { Authorization: `Bearer ${token}` } });
  if (!response.ok) throw new Error(`vercel usage ${response.status}`);
  const { gbHours, cpuHours } = vercelCpuCeiling((await response.json()).data ?? []);
  const line = `Vercel function time this month: ${gbHours.toFixed(2)} GB-h, so Active CPU is at most ${cpuHours.toFixed(2)} h of ${VERCEL_CPU_LIMIT_HOURS} h`;
  console.log(`${cpuHours >= VERCEL_ALERT_HOURS ? "OVER " : ""}${line}`);
  if (cpuHours < VERCEL_ALERT_HOURS || dryRun) return;
  const body = `DevOps (automatic, #2899), ${now.toISOString().slice(0, 16)}Z:\n- **${line}**\n\n→ DevOps: cut smoke bursts and crons; → CEO: plan decision.`;
  const open = JSON.parse(execFileSync("gh", ["issue", "list", "-R", REPO, "--state", "open", "--search", `in:title "${VERCEL_TITLE}"`, "--json", "number"], { encoding: "utf8" }));
  if (open.length) execFileSync("gh", ["issue", "comment", String(open[0].number), "-R", REPO, "--body", body], { stdio: "ignore" });
  else execFileSync("gh", ["issue", "create", "-R", REPO, "-l", "core", "-l", "owner:devops", "-t", VERCEL_TITLE, "-b", body], { stdio: "ignore" });
}

async function main() {
  const { values } = parseArgs({ options: { "dry-run": { type: "boolean", default: false } } });
  // Independent checks: a Vercel failure must not hide the Supabase alert, and the reverse.
  const vercel = vercelCheck(values["dry-run"]).catch((error) => { console.error(`plan-usage vercel: ${String(error?.message ?? error).slice(0, 200)}`); process.exitCode = 1; });
  const env = parseEnv(await readFile(join(homedir(), "Development/copilot/arcade/.env"), "utf8"));
  if (!env.SUPABASE_TOKEN) throw new Error("Supabase Management token is unavailable");
  const response = await fetch("https://api.supabase.com/v1/projects/kmzuxrvfrwwpwmoovwcp/database/query", {
    method: "POST", headers: { Authorization: `Bearer ${env.SUPABASE_TOKEN}`, "Content-Type": "application/json" },
    body: JSON.stringify({ query: `select pg_database_size(current_database())::bigint database,
      (select coalesce(sum((metadata->>'size')::bigint), 0) from storage.objects)::bigint storage,
      (select count(*) from auth.users where last_sign_in_at > now() - interval '30 days')::bigint mau` }) });
  if (!response.ok) throw new Error(`usage query ${response.status}`);
  const [row] = await response.json();
  const lines = usageLines({ database: Number(row.database), storage: Number(row.storage), mau: Number(row.mau) });
  for (const line of lines) console.log(`${line.over ? "OVER " : ""}${line.text}`);
  const over = lines.filter((line) => line.over);
  await vercel;
  if (!over.length || values["dry-run"]) return;
  const body = `DevOps (automatic, #1856), ${new Date().toISOString().slice(0, 16)}Z:\n${lines.map((l) => `- ${l.over ? "**" : ""}${l.text}${l.over ? "**" : ""}`).join("\n")}\n- Egress: not in the API; check the dashboard › Usage.\n\n→ DevOps: free space (e.g. #1891's prune) or → CEO: plan decision (#884).`;
  const open = JSON.parse(execFileSync("gh", ["issue", "list", "-R", REPO, "--state", "open", "--search", `in:title "${TITLE}"`, "--json", "number"], { encoding: "utf8" }));
  if (open.length) execFileSync("gh", ["issue", "comment", String(open[0].number), "-R", REPO, "--body", body], { stdio: "ignore" });
  else execFileSync("gh", ["issue", "create", "-R", REPO, "-l", "core", "-l", "owner:devops", "-t", TITLE, "-b", body], { stdio: "ignore" });
}

if (process.argv[1] === fileURLToPath(import.meta.url)) main().catch((error) => { console.error(`plan-usage: ${String(error?.message ?? error).slice(0, 200)}`); process.exitCode = 1; });
