import { spawnSync, type SpawnSyncReturns } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync, utimesSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, describe, expect, it } from "vitest";
import { activeRun, agentArgs, didWork, endedRoleChats, firstPrompt, lastWakes, lastWords, liveRoles, pickRole, prompt, restartPrompt, resumeArgs, roleFromPrompt, runsToday, scheduledJobsDue, exportDue, exportsToPrune, encryptExport, loadSkip, machineLoad, plist, watchdogPlist, awakePlist, WATCHDOG_OFF, WORKER_ROLES } from "../scripts/team-supervisor.mjs";

const dir = mkdtempSync(join(tmpdir(), "supervisor-"));
afterAll(() => rmSync(dir, { recursive: true, force: true }));

function session(id: string, text: string, minutesAgo: number, last: string[] = []) {
  mkdirSync(join(dir, id));
  const file = join(dir, id, "events.jsonl");
  const tail = last.map((type) => `${JSON.stringify({ type, data: {} })}\n`).join("");
  writeFileSync(file, `${JSON.stringify({ type: "session.start", data: {} })}\n${JSON.stringify({ type: "user.message", data: { content: text } })}\n${tail}`);
  const t = new Date(Date.now() - minutesAgo * 60_000);
  utimesSync(file, t, t);
}

describe("team-supervisor (#573 A1)", () => {
  it("refreshes its own worktree to origin/next, not the lagging main", () => {
    const src = readFileSync(join(__dirname, "../scripts/team-supervisor.mjs"), "utf8");
    const body = src.slice(src.indexOf("function refresh()"), src.indexOf("export function activeRun"));
    expect(body).toContain('"origin/next"');
    expect(body).not.toContain("origin/main");
  });

  it("maps a chat's first prompt to its role, longest name first", () => {
    expect(roleFromPrompt("You are AdBrain's Dev 2. Your old chat…")).toBe("dev2");
    expect(roleFromPrompt("> You are AdBrain's DEV. Your old chat broke")).toBe("dev");
    expect(roleFromPrompt("You are AdBrain's QA 2. Read")).toBe("qa2");
    expect(roleFromPrompt("You are AdBrain's DevOps. Rea")).toBe("devops");
    expect(roleFromPrompt("You are AdBrain's QA, started headless")).toBe("qa");
    expect(roleFromPrompt("hello")).toBeNull();
    expect(roleFromPrompt("You are AdBrain's Product Designer, a new role")).toBe("designer");
    expect(roleFromPrompt("You are AdBrain's Competitive Intelligence Analyst. Your pre")).toBe("analyst");
    expect(roleFromPrompt("You are AdBrain's Dev 4 (owner of the pre-launch Review step)")).toBe("dev4");
    expect(roleFromPrompt("You are AdBrain's CPO (product research and the ranked roadmap)")).toBe("cpo");
    expect(roleFromPrompt("You are AdBrain's **Docs** worker (technical writer)")).toBe("docs");
    expect(roleFromPrompt("You are AdBrain's CTO helper for epic #744")).toBeNull();
  });

  it("reads the first user message from an events.jsonl head", () => {
    const head = `{"type":"session.start"}\n{"type":"user.message","data":{"content":"You are AdBrain's CTO."}}\n{"type":"user.message","data":{"content":"later"}}`;
    expect(firstPrompt(head)).toBe("You are AdBrain's CTO.");
    expect(firstPrompt("{\"type\":\"session.start\"}")).toBeNull();
  });

  it("counts a role live only if its chat wrote recently", () => {
    session("a", "You are AdBrain's QA. Read AGENTS.md", 5);
    session("b", "You are AdBrain's DevOps. Read", 45);
    session("c", "Unrelated chat", 1);
    // Finished its turn 2 min ago and never started its waiter: idle, not live (CEO, 14:25Z).
    session("d", "You are AdBrain's Dev 4 (owner of the Review step).", 2, ["assistant.turn_start", "tool.execution_complete", "assistant.turn_end", "hook.start", "hook.end", "session.usage_checkpoint"]);
    session("e", "You are AdBrain's Product Designer (issue #847).", 1, ["assistant.turn_start", "tool.execution_start"]);
    expect([...liveRoles(dir, 20)].sort()).toEqual(["designer", "qa"]);
  });

  it("finds concurrently active sessions by role", async () => {
    const roleDir = join(dir, "duplicate-role-chats");
    mkdirSync(roleDir);
    for (const [id, content] of [
      ["dev2-one", "You are AdBrain's Dev 2."],
      ["dev2-two", "You are AdBrain's Dev 2. A replayed chat."],
      ["other", "A different chat."],
    ]) {
      mkdirSync(join(roleDir, id));
      writeFileSync(join(roleDir, id, "events.jsonl"), [
        { type: "session.start", data: {} },
        { type: "user.message", data: { content } },
        { type: "assistant.turn_start", data: {} },
        { type: "tool.execution_start", data: {} },
      ].map((event) => JSON.stringify(event)).join("\n") + "\n");
    }

    const { liveRoleChats } = await import("../scripts/team-supervisor.mjs");
    const chats = liveRoleChats?.(roleDir) ?? new Map();
    expect(chats.get("dev2")).toEqual(["dev2-one", "dev2-two"]);
    expect(chats.has("other")).toBe(false);
  });

  it("finds ended role chats without an age window", () => {
    session("shutdown", "You are AdBrain's CTO. Continue the queue.", 3, ["assistant.turn_end", "session.shutdown"]);
    session("old-shutdown", "You are AdBrain's QA. Continue the queue.", 30, ["assistant.turn_end", "session.shutdown"]);
    expect(endedRoleChats(dir, 10)).toEqual(new Map([["cto", ["shutdown"]], ["qa", ["old-shutdown"]]]));
  });

  it("wakes the first role in order with work and no live chat", () => {
    const statuses = {
      devops: { state: "waiting", items: [] },
      qa: { state: "has-work", items: ["#643 review"] },
      reviewer: { state: "has-work", items: ["#673 audit"] },
    };
    expect(pickRole(statuses, new Set(["qa"]))).toEqual({ role: "reviewer", items: ["#673 audit"], overdue: true });
    expect(pickRole(statuses, new Set(["qa", "reviewer"]))).toBeNull();
  });

  it("does not wake a role that already has duplicate role chats", () => {
    const statuses = {
      qa: { state: "has-work", items: ["#643 review"] },
      reviewer: { state: "has-work", items: ["#673 audit"] },
    };
    expect(pickRole(statuses, new Set(), ["qa", "reviewer"], { blocked: new Set(["qa"]) })).toMatchObject({
      role: "reviewer",
      items: ["#673 audit"],
    });
  });

  it("wakes an hour-overdue role first (longest wait, then bottleneck order), even past the daily cap (#573)", () => {
    const statuses = {
      devops: { state: "has-work", items: ["#884 backup"] },
      qa: { state: "has-work", items: ["#952 verdict"] },
      cpo: { state: "has-work", items: ["#750 research"] },
    };
    const now = Date.parse("2026-10-27T10:00:00Z");
    const last = { devops: "2026-10-27T09:40:00Z", qa: "2026-10-27T08:30:00Z", cpo: "2026-10-27T07:00:00Z" };
    expect(pickRole(statuses, new Set(), undefined, { last, now })?.role).toBe("cpo");
    expect(pickRole(statuses, new Set(), undefined, { last: { devops: "2026-10-27T09:40:00Z" }, now })?.role).toBe("qa");
    expect(pickRole(statuses, new Set(), undefined, { last, now, capped: true })?.role).toBe("cpo");
    const fresh = { devops: "2026-10-27T09:40:00Z", qa: "2026-10-27T09:30:00Z", cpo: "2026-10-27T09:20:00Z" };
    expect(pickRole(statuses, new Set(), undefined, { last: fresh, now })).toEqual({ role: "devops", items: ["#884 backup"], overdue: false });
    expect(pickRole(statuses, new Set(), undefined, { last: fresh, now, capped: true })).toBeNull();
    expect(lastWakes({ runs: [{ role: "qa", start: "2026-10-27T08:00:00Z" }, { role: "qa", start: "2026-10-27T09:00:00Z" }] })).toEqual({ qa: "2026-10-27T09:00:00Z" });
  });

  it("counts only runs that left signed GitHub work toward the daily cap; the hard ceiling counts all", () => {
    const now = new Date("2026-10-27T12:00:00Z");
    const state = { runs: [{ start: "2026-10-27T01:00:00Z", worked: true }, { start: "2026-10-27T02:00:00Z", worked: false }, { start: "2026-10-27T03:00:00Z" }] };
    expect(runsToday(state, now)).toBe(2);
    expect(runsToday(state, now, { all: true })).toBe(3);
    expect(didWork(["QA (headless): #952 approved", "other"], "qa")).toBe(true);
    expect(didWork(["QA: approved", "QA 2 (headless): read"], "qa")).toBe(false);
  });

  it("counts only today's runs toward the daily cap", () => {
    const now = new Date("2026-10-26T12:00:00Z");
    expect(runsToday({ runs: [{ start: "2026-10-26T01:00:00Z" }, { start: "2026-10-25T23:00:00Z" }] }, now)).toBe(1);
  });

  it("briefs one item with the hard limits and a signed role", () => {
    const text = prompt("qa", ["#643 verdict", "#668 red test"], 40);
    expect(text).toContain("You are AdBrain's QA, started headless");
    expect(text).toContain("- #643 verdict");
    expect(text).toContain('"QA (headless):"');
    expect(text).toMatch(/no Meta writes or ad activation/);
    expect(text).toMatch(/Never run wait-for-work/);
  });

  it("gives each role a restart prompt that maps back to the same role", () => {
    const text = restartPrompt("dev2");
    const spawnId = (value: string) => value.match(/spawn-id: ([\da-f-]+)/i)?.[1];
    expect(roleFromPrompt(text)).toBe("dev2");
    expect(spawnId(text) ?? "").toMatch(/^[\da-f-]{36}$/i);
    expect(spawnId(restartPrompt("dev2"))).not.toBe(spawnId(text));
    expect(text).toContain("-l owner:dev2");
    expect(text).toContain("wait-for-work.mjs --me dev2 --max-min 9");
    expect(text).toContain("current origin/next");
    expect(text).not.toContain("origin/main");
    expect(text).toMatch(/never completes: do not call task_complete/);
    expect(text).toMatch(/Never end your turn/);
    expect(text).toContain("timed out), run it again");
    expect(text).not.toMatch(/Stop only when the waiter times out/);
    expect(text).toContain('"Dev 2:"');
    // Fusion chats ran the waiter async, stopped it and ended their turns (Nov 4); spell out the tool-level loop.
    expect(text).toMatch(/mode "sync" with initial_wait 600/);
    expect(text).toMatch(/Never stop_bash the waiter/);
    expect(text).not.toContain("Never use ask_user:");
    expect(() => restartPrompt("nobody")).toThrow();
  });

  it("routes routine role questions through the CEO without interrupting other work", () => {
    expect(WORKER_ROLES).toEqual(["devops", "qa", "reviewer", "dev3", "dev2", "dev4", "dev5", "speed", "cpo"]);
    expect(WORKER_ROLES.length).toBeGreaterThan(0);
    for (const role of WORKER_ROLES) {
      const text = restartPrompt(role);
      expect(text).toMatch(/do not use ask_user for routine questions/i);
      expect(text).toContain('post "→ CEO:"');
      expect(text).toContain("continue other actionable work");
      expect(text).toContain("mandatory confirmations and prompts still apply");
      expect(text).not.toContain("Never use ask_user:");
    }
  });

  it("never replaces an unreachable chat between daily refreshes; moves its urgent work instead", () => {
    const text = restartPrompt("ceo");
    expect(text).toContain("Unknown chat owner");
    expect(text).toContain("never replace it between daily refreshes");
    expect(text).not.toContain("replace the unreachable chat");
    expect(text).toContain("after confirming no active writer");
    expect(text).not.toContain("a queued one lands only when the turn ends");
  });

  it("gives a rotated-in CEO a succession prompt that respawns workers outside its own session (#2476)", () => {
    const text = restartPrompt("ceo");
    expect(roleFromPrompt(text)).toBe("ceo");
    expect(text).toContain('relationship "independent"');
    expect(text).toContain('model "Copilot Fusion"');
    expect(text).toContain("never delete another session");
    expect(text).toContain("--restart-prompt <role>");
    expect(text).toContain("wait-for-work.mjs --me ceo --max-min 9");
    for (const r of ["dev2", "dev4", "qa", "reviewer", "devops", "cpo"]) expect(text).toContain(`(${r})`);
    expect(text).toContain("ask the owner to close that session first");
    expect(text).toMatch(/re-list before every create_session/i);
    expect(text).toMatch(/re-list after each create/i);
    expect(text).toContain("a running chat reads no chat messages");
    expect(text).not.toContain("steer one line");
    expect(text).not.toMatch(/\(ceo\)/);
  });
});

describe("scheduled-jobs dispatch (#692)", () => {
  const now = Date.parse("2026-10-26T12:00:00Z");
  it("dispatches when GitHub's schedule has lapsed over 59 min, or there is no run yet", () => {
    expect(scheduledJobsDue({ createdAt: "2026-10-26T07:01:50Z", status: "completed" }, now)).toBe(true);
    expect(scheduledJobsDue({ createdAt: "2026-10-26T10:50:00Z", status: "completed" }, now)).toBe(true);
    expect(scheduledJobsDue(undefined, now)).toBe(true);
  });
  it("waits while a recent run exists or one is queued or running", () => {
    expect(scheduledJobsDue({ createdAt: "2026-10-26T11:10:00Z", status: "completed" }, now)).toBe(false);
    expect(scheduledJobsDue({ createdAt: "2026-10-26T11:01:00Z", status: "completed" }, now)).toBe(false);
    expect(scheduledJobsDue({ createdAt: "2026-10-26T10:59:00Z", status: "completed" }, now)).toBe(true);
    expect(scheduledJobsDue({ createdAt: "2026-10-26T07:00:00Z", status: "in_progress" }, now)).toBe(false);
    expect(scheduledJobsDue({ createdAt: "2026-10-26T07:00:00Z", status: "queued" }, now)).toBe(false);
  });

  it("logs a run's final words, so a short run shows what it decided", () => {
    expect(lastWords("I'll check #741.\n\nThe 24 h read isn't due until 2026-10-27T11:19Z; posted that on #741.\n")).toBe("The 24 h read isn't due until 2026-10-27T11:19Z; posted that on #741.");
    expect(lastWords("")).toBe("(no output)");
  });
});

describe("nightly export (#884)", () => {
  it("runs once a night, after 20:00Z, and catches up after the Mac slept through it", () => {
    expect(exportDue("2026-10-25T20:10:00Z", new Date("2026-10-26T19:59:00Z"))).toBe(false);
    expect(exportDue("2026-10-26T16:38:00Z", new Date("2026-10-27T09:47:00Z"))).toBe(true);
    expect(exportDue(null, new Date("2026-10-26T20:05:00Z"))).toBe(true);
    expect(exportDue("2026-10-25T20:10:00Z", new Date("2026-10-26T20:05:00Z"))).toBe(true);
    expect(exportDue("2026-10-26T20:10:00Z", new Date("2026-10-26T23:00:00Z"))).toBe(false);
    expect(exportDue("2026-10-26T20:10:00Z", new Date("2026-10-27T03:00:00Z"))).toBe(false);
  });
  it("keeps the newest 7 export folders and ignores anything else", () => {
    const names = Array.from({ length: 9 }, (_, i) => `2026-10-${String(18 + i).padStart(2, "0")}T20-10Z`);
    expect(exportsToPrune([...names, "notes.txt"])).toEqual(["2026-10-19T20-10Z", "2026-10-18T20-10Z"]);
    expect(exportsToPrune(names.slice(0, 3))).toEqual([]);
  });
});

describe("detached runs (#766)", () => {
  it("treats the newest unfinished run with a live pid as busy, and a dead or finished one as free", () => {
    const runs = [{ role: "qa", start: "a", pid: 11, end: "x" }, { role: "dev", start: "b", pid: 22 }];
    expect(activeRun({ runs }, (pid: number) => pid === 22)?.role).toBe("dev");
    expect(activeRun({ runs }, () => false)).toBeNull();
    expect(activeRun({ runs: [{ role: "qa", start: "a" }] }, () => true)).toBeNull();
  });
  it("holds a headless run while the Mac is overloaded (#1495)", () => {
    const GB = 2 ** 30;
    expect(loadSkip({ load1: 7.7, cores: 8, availableBytes: 3.4 * GB })).toBeNull();
    expect(loadSkip({ load1: 13, cores: 8, availableBytes: 4 * GB })).toMatch(/1\.63\/core > 1\.5/);
    expect(loadSkip({ load1: 2, cores: 8, availableBytes: 1.5 * GB })).toMatch(/1\.5 GB memory available \(< 2 GB\)/);
    expect(loadSkip({ load1: 13, cores: 8, availableBytes: 4 * GB }, { maxLoadPerCore: 2, minFreeGb: 1 })).toBeNull();
    const now = machineLoad();
    expect(now.cores).toBeGreaterThan(0);
    expect(now.availableBytes).toBeGreaterThan(0);
  });
});

describe("headless limits in code (#1513)", () => {
  it("denies the GitHub token, secrets and variables to a headless run, beside launchctl/vercel/supabase", () => {
    const args = agentArgs("p", 150, "/wt");
    const denied = args.flatMap((arg, i) => (args[i - 1] === "--deny-tool" ? [arg] : []));
    expect(denied).toEqual(expect.arrayContaining(["shell(launchctl)", "shell(vercel)", "shell(supabase)", "shell(gh auth)", "shell(gh secret)", "shell(gh variable)"]));
    expect(args).not.toContain("--allow-all-paths");
    expect(args).not.toContain("--yolo");
  });

  it("refuses releases, applied migrations and Meta writes when ADBRAIN_HEADLESS=1", async () => {
    const { refuseHeadless } = await import("../scripts/lib/headless.mjs");
    expect(() => refuseHeadless("release.mjs", { ADBRAIN_HEADLESS: "1" })).toThrow("headless");
    expect(() => refuseHeadless("release.mjs", {})).not.toThrow();
    for (const script of ["scripts/release.mjs", "scripts/migrate-db.mjs"]) {
      expect(readFileSync(script, "utf8"), script).toMatch(/refuseHeadless\("(release\.mjs|migrate-db --apply)"\)/);
    }
  });
});

describe("nightly export encryption (#1762)", () => {
  it("prunes encrypted and legacy exports together, newest kept", () => {
    const names = ["2026-10-20T20-10Z", "2026-10-21T20-10Z.tar.gz.cms", "2026-10-22T20-10Z.tar.gz.cms", "notes.txt", "2026-10-22T20-10Z.tar.gz"];
    expect(exportsToPrune(names, 2)).toEqual(["2026-10-20T20-10Z"]);
  });
  it("seals the export to the backup certificate and leaves no plaintext", () => {
    const folder = join(dir, "2026-10-28T20-08Z");
    mkdirSync(folder);
    writeFileSync(join(folder, "leads.json"), '[{"phone":"+910000000000"}]');
    expect(encryptExport(folder)).toBe(true);
    expect(existsSync(folder)).toBe(false);
    expect(existsSync(`${folder}.tar.gz`)).toBe(false);
    const sealed = readFileSync(`${folder}.tar.gz.cms`);
    expect(sealed.length).toBeGreaterThan(100);
    expect(sealed.includes(Buffer.from("+910000000000"))).toBe(false);
  });
  it("still deletes the plaintext when encryption fails", () => {
    const folder = join(dir, "2026-10-29T20-08Z");
    mkdirSync(folder);
    writeFileSync(join(folder, "leads.json"), "[]");
    const run = (command: string) => ({ status: command === "tar" ? 0 : 1 });
    expect(encryptExport(folder, run as never)).toBe(false);
    expect(existsSync(folder)).toBe(false);
    expect(existsSync(`${folder}.tar.gz.cms`)).toBe(false);
  });
  it("keeps a failed restore encrypted without naming it as a completed backup", () => {
    const folder = join(dir, "2026-11-02T02-32Z");
    const plaintext = "private backup fixture";
    mkdirSync(folder);
    writeFileSync(join(folder, "leads.json"), plaintext);

    expect(encryptExport(folder, spawnSync, false)).toBe(true);
    expect(existsSync(folder)).toBe(false);
    expect(existsSync(`${folder}.tar.gz`)).toBe(false);
    expect(existsSync(`${folder}.tar.gz.cms`)).toBe(false);
    const sealed = `${folder}.unverified.tar.gz.cms`;
    expect(statSync(sealed).mode & 0o777).toBe(0o600);
    expect(readFileSync(sealed).includes(Buffer.from(plaintext))).toBe(false);
  });
  it("retries failed restore drills, keeps their archives bounded, and stops after a verified backup", async () => {
    const { nightlyExport } = await import("../scripts/team-supervisor.mjs");
    const backupDir = join(dir, "retry-backups");
    mkdirSync(backupDir);
    const verified = "2026-11-01T10-35Z.tar.gz.cms";
    writeFileSync(join(backupDir, verified), "previous verified backup");
    for (let day = 24; day <= 30; day++) {
      writeFileSync(join(backupDir, `2026-10-${day}T00-00Z.unverified.tar.gz.cms`), "older unverified backup");
    }

    let attempts = 0;
    let cleanups = 0;
    let notifications = 0;
    const result = (status: number, stdout: string): SpawnSyncReturns<string> => ({
      pid: 0,
      output: [null, stdout, ""],
      stdout,
      stderr: "",
      status,
      signal: null,
    });
    const runScript = (script: string, args: string[]): SpawnSyncReturns<string> => {
      if (script === "scripts/db-export.mjs" && args[0] === "export") {
        attempts++;
        mkdirSync(args[1]);
        writeFileSync(join(args[1], "data.json"), "private backup fixture");
        return result(0, "exported");
      }
      if (script === "scripts/db-export.mjs" && args[0] === "restore") {
        return result(attempts < 3 ? 1 : 0, "restore drill");
      }
      if (script === "scripts/prune-smoke-storage.mjs") {
        cleanups++;
        return result(0, "cleanup");
      }
      throw new Error(`Unexpected script: ${script}`);
    };
    const options = {
      backupDir,
      runScript,
      logLine: () => {},
      notifyFailure: () => {
        notifications++;
        expect(readdirSync(backupDir).filter((name) => name.endsWith(".unverified.tar.gz.cms"))).toHaveLength(7);
      },
    };

    nightlyExport(false, { ...options, now: new Date("2026-11-02T02:32:00Z") });
    expect(existsSync(join(backupDir, "2026-11-02T02-32Z.unverified.tar.gz.cms"))).toBe(true);
    expect(existsSync(join(backupDir, "2026-11-02T02-32Z.tar.gz.cms"))).toBe(false);
    expect(existsSync(join(backupDir, verified))).toBe(true);
    expect(readdirSync(backupDir).filter((name) => name.endsWith(".unverified.tar.gz.cms"))).toHaveLength(7);
    expect(existsSync(join(backupDir, "2026-10-24T00-00Z.unverified.tar.gz.cms"))).toBe(false);
    expect(cleanups).toBe(0);
    expect(notifications).toBe(1);

    nightlyExport(false, { ...options, now: new Date("2026-11-02T02:42:00Z") });
    expect(existsSync(join(backupDir, "2026-11-02T02-42Z.unverified.tar.gz.cms"))).toBe(true);
    expect(cleanups).toBe(0);
    expect(notifications).toBe(2);

    nightlyExport(false, { ...options, now: new Date("2026-11-02T02:52:00Z") });
    expect(existsSync(join(backupDir, "2026-11-02T02-52Z.tar.gz.cms"))).toBe(true);
    expect(cleanups).toBe(1);
    nightlyExport(false, { ...options, now: new Date("2026-11-02T03:02:00Z") });
    expect(attempts).toBe(3);
    expect(cleanups).toBe(1);
    expect(notifications).toBe(2);
  });
});

describe("LaunchAgent plists (#766)", () => {
  const rawAmpersand = /&(?!amp;|lt;|gt;|quot;|apos;)/;
  it("escapes the shell command so the supervisor plist is valid XML", () => {
    const text = plist(null);
    expect(text).toContain("&amp;&amp; exec");
    expect(text).not.toMatch(rawAmpersand);
  });
  it("installs a separate short-interval chat watchdog", () => {
    const text = watchdogPlist();
    expect(text).toContain("scripts/team-supervisor.mjs --watchdog");
    expect(text).toContain("<key>StartInterval</key><integer>300</integer>");
    expect(text).not.toMatch(rawAmpersand);
  });
  it("uses a watchdog-specific kill switch so OFF can remain set for role runs", () => {
    expect(WATCHDOG_OFF).toMatch(/\.adbrain-supervisor\/WATCHDOG_OFF$/);
  });
  it("resumes the existing session with the headless safety and workspace flags", () => {
    const args = resumeArgs("session-id", "resume", 300);
    expect(args).toEqual(expect.arrayContaining(["--resume", "session-id", "--add-dir", "/tmp", "--deny-tool", "shell(launchctl)"]));
  });
  it("keeps the Mac awake on the charger only, without sudo", () => {
    const text = awakePlist();
    expect(text).toContain("<string>/usr/bin/caffeinate</string><string>-s</string>");
    expect(text).toContain("<key>KeepAlive</key><true/>");
    expect(text).not.toMatch(rawAmpersand);
  });
});
