import { describe, expect, it, vi } from "vitest";
import { spawn, spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { actionableOwned, NAG_MS, nagKey, quietNags, commentsSince, HANDOFF_LOOKBACK_MS, missedHandoffs, backlogReads, dueWake, lastWordOn, scanBacklog, startupView, scheduledRead, OWNS_WORK, createGitHubApi, readyPool, redShared, myPulls, failedOnMine, conflictLine, mainArrival, TRAIN_RULE, BORROWS_DEV, boardRow, systemicFailures, snoozedUntil, latestWord, linkedIssues, lowQueues, matchers, nextItem, freshComments, offTrack, rateBackoffMs, roleCard, unsavedWork, waitingOnMe } from "../scripts/wait-for-work.mjs";

describe("PR reviews count as the latest word (#423)", () => {
  it("picks a review posted after the last comment, and ignores empty approvals", () => {
    const comments = [{ body: "DevOps: → CTO: please review", created_at: "2026-10-24T16:40:00Z", html_url: "c1" }];
    const reviews = [
      { body: "", submitted_at: "2026-10-24T16:50:00Z", html_url: "r0" },
      { body: "CTO review of e22d633: approved. → DevOps: release", submitted_at: "2026-10-24T16:45:00Z", html_url: "r1" },
    ];
    expect(latestWord(comments, reviews)).toEqual({ body: "CTO review of e22d633: approved. → DevOps: release", at: "2026-10-24T16:45:00Z", url: "r1" });
    expect(waitingOnMe(latestWord(comments, reviews)!.body, matchers("cto"))).toBe(false);
    expect(waitingOnMe(latestWord(comments, reviews)!.body, matchers("devops"))).toBe(true);
    expect(latestWord([], [])).toBeNull();
  });

  it("skips the advisory AI review bot, so a push doesn't wake the PR owner (#587)", () => {
    const comments = [
      { body: "DevOps: resolved at 07b2fec. → QA: please post a verdict", created_at: "2026-10-25T17:00:00Z", html_url: "c1" },
      { body: "<!-- ai-review -->\n**AI review (advisory, not a verdict)**", created_at: "2026-10-25T17:05:00Z", html_url: "c2" },
    ];
    expect(latestWord(comments, [])?.url).toBe("c1");
    expect(waitingOnMe(latestWord(comments, [])!.body, matchers("devops"))).toBe(false);
  });

  it("skips the daily core scoreboard, so it doesn't wake every role on #681", () => {
    const comments = [
      { body: "QA: walk done. → Dev: #692", created_at: "2026-10-26T03:00:00Z", html_url: "c1" },
      { body: "<!-- core-scoreboard -->\nDevOps (scheduled): **Core scoreboard** (production, 24 h)", created_at: "2026-10-26T03:37:00Z", html_url: "c2" },
    ];
    expect(latestWord(comments, [])?.url).toBe("c1");
  });
});

describe("restart-proof start (#384)", () => {
  const md = [
    "| Role | Owns | Hands off |",
    "| --- | --- | --- |",
    "| **Dev** | Create and its tests | Migrations, config |",
    "| **Dev 2** | Editing ads | Same as Dev |",
  ].join("\n");

  it("reads the role card from the docs and resolves 'Same as'", () => {
    expect(roleCard(md, "dev")).toBe("Dev owns: Create and its tests. Hand off: Migrations, config");
    expect(roleCard(md, "dev2")).toBe("Dev 2 owns: Editing ads. Hand off: Migrations, config");
    expect(roleCard(md, "qa")).toBeNull();
  });

  it("lists only your worktrees that hold uncommitted or unpushed work", () => {
    const trees = [
      { path: "/x/adbrain-wt/281", branch: "fix/281-claim", dirty: 2, ahead: 0 },
      { path: "/x/adbrain-wt/dev2-282", branch: "fix/282-confirm", dirty: 0, ahead: 1 },
      { path: "/x/adbrain-wt/371", branch: "dev/371-results", dirty: 0, ahead: 0 },
    ];
    expect(unsavedWork(trees, new Set([281, 371]))).toEqual([trees[0]]);
  });
});

describe("CTO on-track check", () => {
  const now = Date.parse("2026-10-24T12:00:00Z");
  const at = (min: number) => new Date(now - min * 60_000).toISOString();
  const issue = (...labels: string[]) => ({ labels: labels.map((name) => ({ name })) });

  it("flags workers with queued work and no recent signed comment, and stale PRs", () => {
    const result = offTrack({
      now,
      issues: [issue("owner:dev"), issue("owner:dev2"), issue("owner:qa")],
      comments: [
        { body: "Dev: PR #365 is ready", created_at: at(20) },
        { body: "CTO: → Dev 2: yours", created_at: at(5) },
        { body: "Dev 2: built in #357", created_at: at(120) },
        { body: "QA verdict at f16e852: approved", created_at: at(30) },
      ],
      prs: [
        { number: 357, title: "#334 Advantage+", updated_at: at(75), draft: false },
        { number: 365, title: "#335 enquiries", updated_at: at(10), draft: false },
        { number: 1248, title: "#784 frozen", updated_at: at(2000), draft: false, labels: [{ name: "later" }] },
        { number: 1250, title: "#785 parked", updated_at: at(2000), draft: false, labels: [{ name: "parked" }] },
      ],
    });
    expect(result.quiet).toEqual([{ role: "dev2", minutes: 120 }]);
    expect(result.stale).toEqual([{ number: 357, title: "#334 Advantage+", minutes: 75 }]);
  });

  it("counts a push to the role's PR as activity, so no status comment is needed", () => {
    const result = offTrack({
      now,
      issues: [{ number: 334, labels: [{ name: "owner:dev2" }] }, { number: 400, labels: [{ name: "owner:dev3" }] }],
      comments: [],
      prs: [{ number: 357, title: "#334 Advantage+", updated_at: at(15), draft: false }],
    });
    expect(result.quiet).toEqual([{ role: "dev3", minutes: null }]);
  });

  it("counts a recently merged PR as activity, and never calls a merged PR stale", () => {
    const result = offTrack({
      now,
      issues: [{ number: 334, labels: [{ name: "owner:dev2" }] }],
      comments: [],
      prs: [],
      closedPrs: [{ number: 357, title: "#334 Advantage+", updated_at: at(20), draft: false }],
    });
    expect(result).toEqual({ quiet: [], stale: [] });
  });
});

describe("CTO queue watch", () => {
  const issue = (...labels: string[]) => ({ labels: labels.map((name) => ({ name })) });

  it("flags workers with fewer than 3 actionable items (owner, Oct 28), ignoring parked ones", () => {
    const low = lowQueues([
      issue("core", "owner:dev"), issue("owner:dev"),
      issue("owner:dev2"), issue("owner:dev2", "waiting-owner"),
      issue("owner:dev3"), issue("owner:dev3"), issue("owner:dev3", "decision"),
      issue("owner:qa", "owner:dev"), issue("owner:qa"),
    ]);
    expect(low).toEqual([{ role: "dev2", count: 1 }, { role: "dev3", count: 2 }, { role: "dev4", count: 0 }, { role: "dev5", count: 0 }, { role: "dev6", count: 0 }, { role: "dev7", count: 0 }, { role: "dev8", count: 0 }, { role: "qa", count: 2 }, { role: "qa2", count: 0 },
      { role: "reviewer", count: 0 }, { role: "devops", count: 0 }, { role: "devops2", count: 0 }, { role: "devops3", count: 0 }, { role: "cpo", count: 0 }, { role: "analyst", count: 0 }, { role: "designer", count: 0 }, { role: "docs", count: 0 },
      { role: "speed", count: 0 }, { role: "janitor", count: 0 }, { role: "scout", count: 0 }]);
  });

  it("knows the Docs role (owner, Oct 29): handoffs wake it, and it isn't confused with docs/ paths", () => {
    const docs = matchers("docs");
    expect(waitingOnMe("CEO: → Docs: split API_REFERENCE into docs/api/.", docs)).toBe(true);
    expect(waitingOnMe("Docs: reorganised docs/product/. → CTO: check the ADR link.", docs)).toBe(false);
    expect(docs.addressedToMe("Updated docs/OPERATIONS.md in this PR.")).toBe(false);
    expect(lowQueues([issue("owner:docs", "core")]).find((l) => l.role === "docs")).toEqual({ role: "docs", count: 1 });
  });

  it("counts the worker's lane pool as supply, so a reactive Reviewer with pool audits isn't low", () => {
    const pool = (lane: string) => ({ labels: [{ name: "core" }, { name: "ready" }, { name: `lane:${lane}` }] });
    const low = lowQueues([issue("owner:reviewer"), pool("review"), pool("review"), pool("dev")]).map((l) => l.role);
    expect(low).not.toContain("reviewer");
    expect(low).toContain("dev4");
    expect(low).toContain("qa");
  });
});

describe("wait-for-work handoffs", () => {
  const devops = matchers("devops");
  const dev = matchers("dev");

  it("treats a PR whose title names an owned issue as linked (#309 → #274)", () => {
    expect(linkedIssues("#274 Reliable scheduler: Supabase pg_cron runs enforce-spend")).toEqual([274]);
    expect(linkedIssues("chore(deps): latest dependencies")).toEqual([]);
  });

  it("wakes the owner when someone else spoke last without handing off elsewhere", () => {
    expect(waitingOnMe("QA verdict at d44e9c4: **approved**. Migration sha256 unchanged.", devops)).toBe(true);
    expect(waitingOnMe(null, devops)).toBe(true);
  });

  it("wakes the owner when addressed, even alongside another role", () => {
    expect(waitingOnMe("CTO review: **approved**. → DevOps: release once QA names d44e9c4.", devops)).toBe(true);
  });

  it("on a standing monitor, wakes only for a line addressed to the owner (#3052)", () => {
    const cto = matchers("cto");
    expect(waitingOnMe("CEO (12:57 IST): update.mode is already manual; false alert.", cto, ["owner:cto", "standing"])).toBe(false);
    expect(waitingOnMe("Supervisor: → CTO: queue audit failed twice.", cto, ["owner:cto", "standing"])).toBe(true);
    expect(waitingOnMe("CEO (12:57 IST): update.mode is already manual; false alert.", cto, ["owner:cto"])).toBe(true);
  });

  it("stays quiet when the last word is the owner's own or a handoff to someone else", () => {
    expect(waitingOnMe("DevOps: → QA: ready at adbc563.", devops)).toBe(false);
    expect(waitingOnMe("QA: approved at e1f423c. → CTO: review (tenant boundary).", devops)).toBe(false);
  });

  it("resumes an item whose last word is your own progress note without a handoff", () => {
    expect(waitingOnMe("Dev 2: #537 is merged; #538 next.", matchers("dev2"))).toBe(true);
    expect(waitingOnMe("Dev 2: ready at e34663c. → QA: review the tenant check.", matchers("dev2"))).toBe(false);
  });

  it("ignores items parked on the owner or outside the team", () => {
    expect(waitingOnMe("CEO: please submit", devops, ["core", "waiting-owner"])).toBe(false);
  });

  it("keeps frozen later items quiet, even when a reply names you (#2238)", () => {
    const dev2 = matchers("dev2");
    expect(waitingOnMe("Reviewer: **changes requested**. → Dev 2: fix the order-less case.", dev2, ["later", "owner:dev2"])).toBe(false);
    expect(waitingOnMe("Docs: the old file is gone; merge next.", dev2, ["later", "owner:dev2"])).toBe(false);
    expect(waitingOnMe("CEO: → Dev 2: decide by noon.", dev2, ["decision", "owner:dev2"])).toBe(true);
  });

  it("keeps Dev distinct from Dev 2, Dev 3 and DevOps", () => {
    expect(dev.writtenByMe("Dev 2: slice 3 is finished")).toBe(false);
    expect(waitingOnMe("CTO: → Dev 2: yours now.", dev)).toBe(false);
    expect(waitingOnMe("CTO: → DevOps: clear the claim.", dev)).toBe(false);
    expect(waitingOnMe("CTO: → Dev: yours, queue #1.", dev)).toBe(true);
  });
});

describe("team board row", () => {
  const board = "## Worker queues (in order)\n\n| Worker | Work, in order |\n| --- | --- |\n| Everyone | When idle: wait. |\n| Dev | 1. #522. 2. #525. |\n| Dev 2 | 1. [#521](https://x/521) provisioning. |\n";
  it("returns the worker's own row, not a prefix match, plus the Everyone row", () => {
    expect(boardRow(board, "dev")).toBe("Everyone: When idle: wait.\nDev: 1. #522. 2. #525.");
    expect(boardRow(board, "dev2")).toBe("Everyone: When idle: wait.\nDev 2: 1. [#521](https://x/521) provisioning.");
    expect(boardRow(board, "qa")).toBe("Everyone: When idle: wait.");
    expect(boardRow("no table", "dev")).toBeNull();
    expect(boardRow("| QA | review |\n| QA 2 | walk |", "qa2")).toBe("QA 2: walk");
  });
});

describe("Reviewer and QA 2 roles (#575)", () => {
  it("keeps QA distinct from QA 2, and routes Reviewer handoffs", () => {
    const qa = matchers("qa");
    const qa2 = matchers("qa2");
    expect(qa.writtenByMe("QA 2: #157 read at 10:00Z")).toBe(false);
    expect(qa2.writtenByMe("QA 2: #157 read at 10:00Z")).toBe(true);
    expect(waitingOnMe("CTO: → QA 2: walk the run.", qa)).toBe(false);
    expect(waitingOnMe("CTO: → QA 2: walk the run.", qa2)).toBe(true);
    expect(waitingOnMe("Dev: → QA: red test please.", qa2)).toBe(false);
    expect(waitingOnMe("DevOps: → Reviewer: review of abc1234 please.", matchers("reviewer"))).toBe(true);
  });
  it("counts their queues", () => {
    const low = lowQueues([{ labels: [{ name: "owner:qa2" }] }, { labels: [{ name: "owner:reviewer" }] }]).map((x) => x.role);
    expect(low).toContain("qa2");
    expect(low).toContain("reviewer"); // every role keeps ≥ 3 (CEO, #364)
  });
});

describe("scheduled checks: Next read <time> (QA 2, #575)", () => {
  const qa2 = matchers("qa2");
  const body = "QA 2: read at 10:57Z: safe. Next read 2026-10-25T16:00Z; final report after Oct 26 14:24Z.";
  it("keeps your own scheduled item quiet until its time, then wakes you", () => {
    expect(snoozedUntil(body)).toBe(Date.parse("2026-10-25T16:00Z"));
    expect(waitingOnMe(body, qa2, [], Date.parse("2026-10-25T11:00Z"))).toBe(false);
    expect(waitingOnMe(body, qa2, [], Date.parse("2026-10-25T16:01Z"))).toBe(true);
  });
  it("ignores the marker in someone else's comment, and unparseable times", () => {
    expect(waitingOnMe("Dev 3: → QA 2: gates please. Next read 2026-10-25T16:00Z.", qa2, [], Date.parse("2026-10-25T11:00Z"))).toBe(true);
    expect(snoozedUntil("QA 2: Next read ~16:00Z")).toBeNull();
    expect(snoozedUntil("QA 2: next check 2026-10-26 14:24Z")).toBe(Date.parse("2026-10-26T14:24Z"));
  });
});

describe("timed reads survive `blocked` (#2572)", () => {
  const dev3 = matchers("dev3");
  const at = (t: string) => Date.parse(`2026-11-02T${t}Z`);
  const read = "Dev 3: backup ran; restore check pending. → CEO: #1481. Next read 2026-11-02T08:45Z.";
  it("an owner-signed read on a blocked item stays quiet, wakes the loop at its time, then is reported", () => {
    dueWake(Infinity);
    expect(waitingOnMe(read, dev3, ["blocked", "owner:dev3"], at("08:00"))).toBe(false);
    expect(dueWake(at("08:44"))).toBe(false);
    expect(dueWake(at("08:45"))).toBe(true);
    expect(dueWake(at("08:46"))).toBe(false);
    expect(waitingOnMe(read, dev3, ["blocked", "owner:dev3"], at("08:45"))).toBe(true);
    expect(scheduledRead(read, dev3, ["blocked"])).toBe(at("08:45"));
  });
  it("a due read counts as actionable even when blocked; a blocked item without one stays held", () => {
    const issue = (n: number, ...labels: string[]) => ({ number: n, labels: labels.map((name) => ({ name })) });
    const items = [issue(1, "blocked"), issue(2, "blocked"), issue(3, "waiting-owner")];
    expect(actionableOwned(items, { due: new Set([2, 3]) }).map((i) => i.number)).toEqual([2]);
    expect(actionableOwned(items).map((i) => i.number)).toEqual([]);
    expect(waitingOnMe("Dev 3: waiting on Meta support.", dev3, ["blocked"], at("09:00"))).toBe(false);
  });
  it("backlog reads every owned item a time can lift, past the first 20", () => {
    const issue = (n: number, ...labels: string[]) => ({ number: n, labels: labels.map((name) => ({ name })) });
    const items = [...Array.from({ length: 25 }, (_, k) => issue(k + 1, "owner:dev3")), issue(26, "blocked"), issue(27, "waiting-owner"), issue(28, "parked"), issue(29, "later")];
    expect(backlogReads(items).map((i) => i.number)).toEqual([...Array.from({ length: 25 }, (_, k) => k + 1), 26]);
  });
  it("waiting-owner, parked and later are never made actionable by a time alone", () => {
    for (const hold of ["waiting-owner", "parked", "later"]) {
      dueWake(Infinity);
      expect(scheduledRead(read, dev3, [hold])).toBeNull();
      expect(waitingOnMe(read, dev3, [hold, "blocked"], at("08:00"))).toBe(false);
      expect(waitingOnMe(read, dev3, [hold], at("09:00"))).toBe(false);
      expect(dueWake(at("09:00"))).toBe(false);
    }
  });
  it("unblocked schedules still wake on time, other people's times are ignored, and addressed work still wakes", () => {
    dueWake(Infinity);
    expect(waitingOnMe(read, dev3, [], at("08:00"))).toBe(false);
    expect(dueWake(at("08:30"))).toBe(false);
    expect(dueWake(at("08:45"))).toBe(true);
    expect(waitingOnMe(read, dev3, [], at("08:45"))).toBe(true);
    expect(scheduledRead("CTO: → Dev 3: look. Next read 2026-11-02T08:45Z.", dev3, ["blocked"])).toBeNull();
    expect(waitingOnMe("CTO: → Dev 3: look. Next read 2026-11-02T08:45Z.", dev3, [], at("08:00"))).toBe(true);
    expect(waitingOnMe("CTO: → Dev 3: look.", dev3, ["blocked"], at("08:00"))).toBe(false);
  });
});

describe("startup reads the newest comment page (#2576)", () => {
  const repo = "o/r";
  const dev3 = matchers("dev3");
  const at = (k: number) => new Date(Date.parse("2026-10-20T00:00:00Z") + k * 60_000).toISOString();
  const thread = (n: number, last = "CTO: noted.") =>
    Array.from({ length: n }, (_, k) => ({ body: k === n - 1 ? last : `Dev 3: step ${k}. → CTO: look.`, created_at: at(k), html_url: `c${k}` }));
  // GitHub pages oldest first and ignores sort/direction on this endpoint.
  const fakeApi = (comments: object[], reviews: object[] = []) => {
    const calls: string[] = [];
    const api = async (path: string) => {
      calls.push(path);
      const page = Number(/[?&]page=(\d+)/.exec(path)?.[1] ?? 1);
      const rows = path.includes("/reviews") ? reviews : comments;
      return rows.slice((page - 1) * 100, page * 100);
    };
    return { api, calls };
  };
  it.each([0, 1, 100, 101, 182])("finds the latest of %i comments in one or two reads", async (n) => {
    const comments = thread(n);
    const { api, calls } = fakeApi(comments);
    const last = await lastWordOn(api, repo, { number: 364, comments: n });
    expect(last?.url ?? null).toBe(n ? `c${n - 1}` : null);
    expect(calls.length).toBe(n === 0 ? 0 : n % 100 === 0 ? 2 : 1);
  });
  it("keeps reading when a comment lands after the count, and steps back when comments were deleted", async () => {
    const grown = fakeApi(thread(101));
    expect((await lastWordOn(grown.api, repo, { number: 1, comments: 100 }))?.url).toBe("c100");
    expect((await lastWordOn(fakeApi(thread(120)).api, repo, { number: 1 }))?.url).toBe("c119");
    const shrunk = fakeApi(thread(99));
    expect((await lastWordOn(shrunk.api, repo, { number: 1, comments: 182 }))?.url).toBe("c98");
  });
  it("steps back past a newest page of bot posts to your future read, which stays snoozed (CEO repro)", async () => {
    const comments = [...thread(100, "Dev 3: checked. Next read 2026-11-02T09:00Z."),
      { body: "<!-- core-scoreboard -->\nscore", created_at: at(200), html_url: "bot" }];
    const { api, calls } = fakeApi(comments);
    expect((await lastWordOn(api, repo, { number: 7, comments: 101 }))?.url).toBe("c99");
    expect(calls.length).toBe(2);
    const scan = await scanBacklog([{ number: 7, comments: 101, labels: [{ name: "owner:dev3" }] }],
      { api: fakeApi(comments).api, repo, m: dev3, now: Date.parse("2026-11-02T08:00Z") });
    expect([scan.turns, [...scan.snoozed]]).toEqual([[], [7]]);
    expect(actionableOwned([{ number: 7, labels: [{ name: "owner:dev3" }] }], scan)).toEqual([]);
    const bots = Array.from({ length: 150 }, (_, k) => ({ body: "<!-- ai-review -->", created_at: at(k), html_url: `b${k}` }));
    expect(await lastWordOn(fakeApi(bots).api, repo, { number: 8, comments: 150 })).toBeNull();
  });
  it("reads every review page on a PR", async () => {
    const reviews = Array.from({ length: 130 }, (_, k) => ({ body: k === 129 ? "QA: approved. → Dev 3: merge it." : "QA: note.", submitted_at: at(500 + k), html_url: `r${k}` }));
    const { api } = fakeApi(thread(3), reviews);
    expect((await lastWordOn(api, repo, { number: 2, comments: 3, pull_request: {} }))?.url).toBe("r129");
  });
  it("a handoff posted on comment 182 while you were busy is reported by the startup backlog", async () => {
    const comments = thread(182, "CEO: → Dev 3: take #2576 now.");
    const { api } = fakeApi(comments);
    const items = [{ number: 364, comments: 182, labels: [{ name: "owner:dev3" }, { name: "core" }] }];
    const scan = await scanBacklog(items, { api, repo, m: dev3, now: Date.parse("2026-11-02T08:00Z") });
    expect(scan.turns.map((t) => t.last?.url)).toEqual(["c181"]);
    expect(actionableOwned(items, scan).map((i) => i.number)).toEqual([364]);
  });
  it("your own handoff on the newest page is not your turn, and a future read there stays quiet", async () => {
    const handed = await scanBacklog([{ number: 5, comments: 150, labels: [{ name: "owner:dev3" }] }],
      { api: fakeApi(thread(150, "Dev 3: shipped. → QA: walk it.")).api, repo, m: dev3, now: Date.parse("2026-11-02T08:00Z") });
    expect(handed.turns).toEqual([]);
    dueWake(Infinity);
    const timed = await scanBacklog([{ number: 6, comments: 150, labels: [{ name: "owner:dev3" }, { name: "blocked" }] }],
      { api: fakeApi(thread(150, "Dev 3: read done. Next read 2026-11-02T09:00Z.")).api, repo, m: dev3, now: Date.parse("2026-11-02T08:00Z") });
    expect([timed.turns, [...timed.snoozed]]).toEqual([[], [6]]);
    expect(dueWake(Date.parse("2026-11-02T08:59Z"))).toBe(false);
    expect(dueWake(Date.parse("2026-11-02T09:00Z"))).toBe(true);
  });
});

describe("handoffs between waiter runs (#2576)", () => {
  const dev = matchers("dev");
  const c = (id: number, issue: number, created_at: string, body: string) =>
    ({ id, body, created_at, issue_url: `https://api.github.com/repos/o/r/issues/${issue}`, html_url: `h${id}` });
  // CEO repro: the #2573 comment to Dev at 07:51:55; Dev's previous poll saved its cursor at 07:49:00 and the next waiter started 07:52:14.
  const handoff = c(1, 2573, "2026-11-02T07:51:55Z", "CTO: → Dev: take #2573.");
  const since = "2026-11-02T07:52:14.000Z";
  it("recovers an addressed comment on a non-owned item posted between runs, exactly once", () => {
    const comments = [handoff, c(2, 2573, "2026-11-02T07:51:00Z", "Dev: → QA: ready."), c(3, 9, "2026-11-02T07:50:00Z", "CTO: general note.")];
    const got = missedHandoffs(comments, { cursor: "2026-11-02T07:49:00Z", since, m: dev });
    expect(got.map((x) => x.id)).toEqual([1]);
    expect(missedHandoffs(comments, { cursor: "2026-11-02T07:49:00Z", since, ids: new Set([1]), m: dev })).toEqual([]);
    expect(missedHandoffs(comments, { cursor: since, since: "2026-11-02T08:30:00Z", m: dev })).toEqual([]);
  });
  it("leaves owned items (and their holds) to the backlog, ignores bots and anything after this run began", () => {
    expect(missedHandoffs([handoff], { cursor: "2026-11-02T07:49:00Z", since, owned: new Set([2573]), m: dev })).toEqual([]);
    expect(missedHandoffs([c(4, 5, "2026-11-02T07:51:00Z", "<!-- ai-review -->\n→ Dev: fix")], { cursor: "2026-11-02T07:49:00Z", since, m: dev })).toEqual([]);
    expect(missedHandoffs([c(5, 5, "2026-11-02T07:53:00Z", "CTO: → Dev: later one.")], { cursor: "2026-11-02T07:49:00Z", since, m: dev })).toEqual([]);
  });
  it("is bounded: no saved cursor recovers nothing, and an old cursor looks back at most a day", () => {
    expect(missedHandoffs([handoff], { cursor: null, since, m: dev })).toEqual([]);
    const old = c(6, 5, new Date(Date.parse(since) - HANDOFF_LOOKBACK_MS - 60_000).toISOString(), "CTO: → Dev: stale.");
    expect(missedHandoffs([old, handoff], { cursor: "2026-10-01T00:00:00Z", since, m: dev }).map((x) => x.id)).toEqual([1]);
  });
  it("reads newest-first pages only until it passes the window, at most five", async () => {
    const calls: string[] = [];
    const rows = (page: number) => Array.from({ length: 100 }, (_, k) => c(page * 1000 + k, 1, new Date(Date.parse(since) - (page * 100 + k) * 1000).toISOString(), "x"));
    const api = async (path: string) => { calls.push(path); return rows(Number(/[?&]page=(\d+)/.exec(path)![1])); };
    expect((await commentsSince(api, "o/r", new Date(Date.parse(since) - 250 * 1000).toISOString())).complete).toBe(true);
    expect(calls.length).toBe(2);
    calls.length = 0;
    const capped = await commentsSince(api, "o/r", "2026-01-01T00:00:00Z");
    expect([calls.length, capped.comments.length, capped.complete]).toEqual([5, 500, false]);
  });
});

describe("ready pool (#573)", () => {
  const issue = (number: number, ...labels: string[]) => ({ number, labels: labels.map((name) => ({ name })) });
  const pool = [
    issue(10, "ready", "lane:dev"),
    issue(11, "ready", "lane:dev", "core"),
    issue(12, "ready", "lane:dev", "owner:dev2"),
    issue(13, "ready", "lane:qa"),
    issue(14, "ready", "lane:dev", "blocked"),
    issue(15, "lane:dev"),
  ];
  it("offers the lane's unclaimed items, core first, to every role in the lane", () => {
    expect(readyPool(pool, "dev3").map((i) => i.number)).toEqual([11, 10]);
    expect(readyPool(pool, "qa2").map((i) => i.number)).toEqual([13, 11]); // #2473: then the Dev lane's core items
    expect(readyPool(pool, "devops")).toEqual([]);
    expect(readyPool(pool, "cto")).toEqual([]);
  });
  it("gives the Designer, CPO and Analyst their own lanes (#364)", () => {
    const lanes = [issue(20, "ready", "lane:design"), issue(21, "ready", "lane:product"), issue(22, "ready", "lane:research")];
    expect(readyPool(lanes, "designer").map((i) => i.number)).toEqual([20]);
    expect(readyPool(lanes, "cpo").map((i) => i.number)).toEqual([21]);
    expect(readyPool(lanes, "analyst").map((i) => i.number)).toEqual([22]);
  });
  it("never offers frozen work: `later` and `standing` stay out of the pool (#2052)", () => {
    const pool = [issue(30, "ready", "lane:dev", "later"), issue(31, "ready", "lane:dev", "standing"), issue(32, "ready", "lane:dev")];
    expect(readyPool(pool, "dev3").map((i) => i.number)).toEqual([32]);
  });
});

describe("Dev 4 role", () => {
  it("keeps Dev distinct from Dev 4, and routes Dev 4 handoffs", () => {
    const dev = matchers("dev");
    const dev4 = matchers("dev4");
    expect(dev.writtenByMe("Dev 4: Review step plan")).toBe(false);
    expect(dev4.writtenByMe("Dev 4: Review step plan")).toBe(true);
    expect(waitingOnMe("CTO: → Dev 4: take #688.", dev)).toBe(false);
    expect(waitingOnMe("CTO: → Dev 4: take #688.", dev4)).toBe(true);
  });
  it("counts Dev 4's queue", () => {
    expect(lowQueues([]).map((x) => x.role)).toContain("dev4");
  });
});

describe("speed roles (Nov 1)", () => {
  it("keeps Dev distinct from Dev 5 and Dev 6, and routes new-role handoffs", () => {
    expect(matchers("dev").writtenByMe("Dev 5: fixed #2444")).toBe(false);
    expect(matchers("dev5").writtenByMe("Dev 5: fixed #2444")).toBe(true);
    expect(waitingOnMe("CTO: → Dev 6: take #2457.", matchers("dev6"))).toBe(true);
    expect(waitingOnMe("CTO: → Dev 6: take #2457.", matchers("dev"))).toBe(false);
    expect(waitingOnMe("CEO: → Dev 7: take #744.", matchers("dev7"))).toBe(true);
    expect(waitingOnMe("CEO: → Dev 7: take #744.", matchers("dev"))).toBe(false);
    expect(waitingOnMe("CEO: → Dev 8: take #749.", matchers("dev8"))).toBe(true);
    expect(waitingOnMe("CEO: → Dev 8: take #749.", matchers("dev"))).toBe(false);
    expect(waitingOnMe("CEO: → DevOps 2: #2593 cron.", matchers("devops2"))).toBe(true);
    expect(waitingOnMe("CEO: → DevOps 2: #2593 cron.", matchers("devops"))).toBe(false);
    expect(waitingOnMe("CEO: → DevOps 3: #2574 smoke.", matchers("devops3"))).toBe(true);
    expect(waitingOnMe("CEO: → DevOps 3: #2574 smoke.", matchers("devops"))).toBe(false);
    expect(waitingOnMe("CEO: → DevOps: apply #2603.", matchers("devops"))).toBe(true);
    expect(matchers("devops").writtenByMe("DevOps 2: fixed #2537")).toBe(false);
    expect(waitingOnMe("CEO: → Janitor: next is red.", matchers("janitor"))).toBe(true);
    expect(waitingOnMe("CEO: → Speed: local jsdom fails.", matchers("speed"))).toBe(true);
    expect(waitingOnMe("CEO: → Scout: refill lane:dev.", matchers("scout"))).toBe(true);
  });
  it("counts every new role's queue", () => {
    const roles = lowQueues([]).map((x) => x.role);
    for (const r of ["dev5", "dev6", "dev7", "dev8", "devops2", "devops3", "speed", "janitor", "scout"]) expect(roles).toContain(r);
  });
});

describe("systemic CI failures (CTO auto-track)", () => {
  const run = (name: string, branch: string, conclusion = "failure", event = "pull_request") => ({ name, head_branch: branch, conclusion, event, html_url: `u-${branch}` });
  it("flags one workflow failing on 2+ PR branches, not a single PR's red run or push runs", () => {
    const lines = systemicFailures([
      run("Core approval", "dev3/701"), run("Core approval", "designer/847"), run("Core approval", "dev3/701"),
      run("CI", "dev2/773"), run("CI", "next", "failure", "push"), run("CI", "x", "success"),
    ]);
    expect(lines).toHaveLength(1);
    expect(lines[0]).toMatch(/^CI systemic: Core approval failed on 2 PR branches \(dev3\/701, designer\/847\)/);
  });
  it("ignores 0-job runs (#878) and branches that went green since", () => {
    const at = (s: number) => new Date(Date.parse("2026-10-31T12:00:00Z") + s * 1000).toISOString();
    const lines = systemicFailures([
      { ...run("CI", "next"), run_started_at: at(0), updated_at: at(14) },
      run("CI", "work/issue-2371", "success"), { ...run("CI", "work/issue-2371"), run_started_at: at(0), updated_at: at(190) },
      { ...run("CI", "dev/1"), run_started_at: at(0), updated_at: at(190) },
    ]);
    expect(lines).toEqual([]);
  });
});

describe("next item (#364: idle with a full queue)", () => {
  const issue = (number: number, ...labels: string[]) => ({ number, title: `item ${number}`, labels: labels.map((name) => ({ name })) });
  it("returns the oldest owned item that is actionable and has no open PR, even when its last word was a handoff", () => {
    const items = [issue(30, "core"), issue(12, "core", "parked"), issue(14, "later"), issue(15, "waiting-owner"), issue(16, "decision"), issue(20, "core"), issue(25)];
    const pulls = [{ title: "#20: the fix" }];
    expect(nextItem(items, pulls)?.number).toBe(25);
    expect(nextItem(items, pulls, new Set([25]))?.number).toBe(30);
    expect(nextItem([issue(12, "parked")], [])).toBeNull();
    // Standing channels and umbrellas (#364, #418) are never "your next item".
    expect(nextItem([issue(364, "standing"), issue(400, "core")], [])?.number).toBe(400);
  });
  it("owned PRs count toward a queue (#2122: QA's reviews are its work)", () => {
    const prs = [1, 2, 3].map((n) => ({ ...issue(n, "owner:qa"), pull_request: {} }));
    expect(lowQueues(prs).map((l) => l.role)).not.toContain("qa");
  });
  it("parked items don't count toward a queue", () => {
    expect(lowQueues([issue(1, "owner:dev"), issue(2, "owner:dev", "parked")]).map((l) => l.role)).toContain("dev");
  });
});

describe("waiter fixes (#1478)", () => {
  it("an edited comment isn't new: only comments created since the wait began count", () => {
    const since = "2026-10-28T09:08:00Z";
    const comments = [
      { id: 1, created_at: "2026-10-28T09:07:10Z", updated_at: "2026-10-28T09:25:49Z", body: "Dev 3: runbook" },
      { id: 2, created_at: "2026-10-28T09:10:00Z", updated_at: "2026-10-28T09:10:00Z", body: "QA 2: read" },
    ];
    expect(freshComments(comments, since).map((c) => c.id)).toEqual([2]);
  });
  it("on a co-owned issue, an un-arrowed FYI isn't waiting on every owner; one that names you is", () => {
    const qa2 = matchers("qa2");
    const coOwned = ["core", "owner:qa2", "owner:dev3"];
    expect(waitingOnMe("CPO: Review gap filed as #1198 (Dev 4).", qa2, coOwned)).toBe(false);
    expect(waitingOnMe("CPO: → QA 2: please re-read the arm.", qa2, coOwned)).toBe(true);
    expect(waitingOnMe("CPO: Review gap filed as #1198 (Dev 4).", qa2, ["core", "owner:qa2"])).toBe(true);
  });
  it("a ready item a role declined (declined:<role>) isn't offered to that role again", () => {
    const issue = (number: number, ...labels: string[]) => ({ number, labels: labels.map((name) => ({ name })) });
    const pool = [issue(1228, "core", "ready", "lane:qa", "declined:qa2"), issue(1230, "core", "ready", "lane:qa")];
    expect(readyPool(pool, "qa2").map((i) => i.number)).toEqual([1230]);
    expect(readyPool(pool, "qa").map((i) => i.number)).toEqual([1228, 1230]);
  });
});

describe("shared GitHub budget (#2021)", () => {
  const now = Date.parse("2026-10-28T21:40:00Z");
  const response = (status: number, headers: Record<string, string>, body = "") =>
    `HTTP/2.0 ${status}\r\n${Object.entries(headers).map(([k, v]) => `${k}: ${v}\r\n`).join("")}\r\n${body}`;

  it("revalidates each URL with its ETag and reuses the body only on 304", async () => {
    const request = vi.fn()
      .mockReturnValueOnce(response(200, { ETag: '"one"' }, '[{"number":2021}]'))
      .mockReturnValueOnce(response(200, { ETag: '"other"' }, "[]"))
      .mockReturnValueOnce(response(304, {}))
      .mockReturnValueOnce(response(200, { ETag: '"two"' }, '[{"number":2022}]'))
      .mockReturnValueOnce(response(304, {}));
    const client = createGitHubApi({ request });
    expect(await client.get("issues")).toEqual([{ number: 2021 }]);
    expect(await client.get("pulls")).toEqual([]);
    expect(await client.get("issues")).toEqual([{ number: 2021 }]);
    expect(await client.get("issues")).toEqual([{ number: 2022 }]);
    expect(await client.get("issues")).toEqual([{ number: 2022 }]);
    expect(request.mock.calls).toEqual([
      [["api", "--include", "issues"]],
      [["api", "--include", "pulls"]],
      [["api", "--include", "issues", "-H", 'If-None-Match: "one"']],
      [["api", "--include", "issues", "-H", 'If-None-Match: "one"']],
      [["api", "--include", "issues", "-H", 'If-None-Match: "two"']],
    ]);
  });

  it.each([403, 429])("retries HTTP %i after x-ratelimit-reset, including gh's nonzero exit", async (status) => {
    let clock = now;
    const failure = Object.assign(new Error("gh failed"), {
      stdout: response(status, { "x-ratelimit-remaining": "0", "x-ratelimit-reset": String(now / 1000 + 120) }, '{"message":"API rate limit exceeded"}'),
    });
    const request = vi.fn().mockImplementationOnce(() => { throw failure; })
      .mockImplementation(() => {
        expect(clock).toBeGreaterThanOrEqual(now + 125_000);
        return response(200, {}, '[{"number":2021}]');
      });
    const sleep = vi.fn(async (ms: number) => { clock += ms; });
    const warn = vi.fn();
    const client = createGitHubApi({ request, sleep, now: () => clock, warn });
    expect(await client.get("issues")).toEqual([{ number: 2021 }]);
    expect(request).toHaveBeenCalledTimes(2);
    expect(warn).toHaveBeenCalledWith(expect.stringContaining("rate limit"));
  });

  it("honours Retry-After for secondary limits and backs off when headers are missing", async () => {
    let clock = now;
    const request = vi.fn()
      .mockReturnValueOnce(response(429, { "Retry-After": "180" }, '{"message":"slow down"}'))
      .mockReturnValueOnce(response(403, {}, '{"message":"secondary rate limit"}'))
      .mockImplementation(() => {
        expect(clock).toBeGreaterThanOrEqual(now + 240_000);
        return response(200, {}, "[]");
      });
    const client = createGitHubApi({ request, sleep: async (ms: number) => { clock += ms; }, now: () => clock, warn: vi.fn() });
    expect(await client.get("issues")).toEqual([]);
    expect(request).toHaveBeenCalledTimes(3);
  });

  it("surfaces non-rate-limit 403s without retrying", async () => {
    const sleep = vi.fn();
    const client = createGitHubApi({
      request: () => response(403, {}, '{"message":"Resource not accessible"}'),
      sleep,
    });
    await expect(client.get("issues")).rejects.toThrow("Resource not accessible");
    expect(sleep).not.toHaveBeenCalled();
  });

  it("does not retry before the primary reset when Retry-After is shorter", async () => {
    let clock = now;
    const request = vi.fn()
      .mockReturnValueOnce(response(403, {
        "retry-after": "1", "x-ratelimit-remaining": "0", "x-ratelimit-reset": String(now / 1000 + 120),
      }, '{"message":"API rate limit exceeded"}'))
      .mockImplementation(() => {
        expect(clock).toBeGreaterThanOrEqual(now + 125_000);
        return response(200, {}, "[]");
      });
    const client = createGitHubApi({ request, sleep: async (ms: number) => { clock += ms; }, now: () => clock, warn: vi.fn() });
    expect(await client.get("issues")).toEqual([]);
  });

  it("falls back to a real delay for malformed Retry-After instead of a tight retry loop", async () => {
    const sleep = vi.fn(async (ms: number) => { expect(Number.isFinite(ms)).toBe(true); });
    const request = vi.fn()
      .mockReturnValueOnce(response(429, { "retry-after": "invalid" }))
      .mockReturnValueOnce(response(200, {}, "[]"));
    const client = createGitHubApi({ request, sleep, warn: vi.fn() });
    expect(await client.get("issues")).toEqual([]);
    expect(sleep.mock.calls[0][0]).toBeGreaterThanOrEqual(60_000);
  });

  it("drops the old ETag when a changed response stops supplying one", async () => {
    const request = vi.fn()
      .mockReturnValueOnce(response(200, { ETag: '"one"' }, "[1]"))
      .mockReturnValueOnce(response(200, {}, "[2]"))
      .mockReturnValueOnce(response(200, {}, "[3]"));
    const client = createGitHubApi({ request });
    await client.get("issues");
    expect(await client.get("issues")).toEqual([2]);
    expect(await client.get("issues")).toEqual([3]);
    expect(request.mock.calls[2]).toEqual([["api", "--include", "issues"]]);
  });

  it("exits an expired foreground probe instead of sleeping past its deadline on a real gh failure", () => {
    const dir = mkdtempSync(join(tmpdir(), "waiter-rate-test-"));
    try {
      writeFileSync(join(dir, "gh"), `#!/usr/bin/env node
console.log('HTTP/2.0 429 Too Many Requests\\r\\nx-ratelimit-remaining: 0\\r\\nx-ratelimit-reset: ' + (Math.floor(Date.now() / 1000) + 3600) + '\\r\\n\\r\\n{"message":"API rate limit exceeded"}');
process.exit(1);
`, { mode: 0o755 });
      const result = spawnSync(process.execPath, [
        fileURLToPath(new URL("../scripts/wait-for-work.mjs", import.meta.url)), "--me", "cto", "--probe",
      ], { env: { ...process.env, TMPDIR: dir, PATH: `${dir}:${process.env.PATH}` }, encoding: "utf8", timeout: 5_000 });
      expect(result.error).toBeUndefined();
      expect(result.status).toBe(3);
      expect(result.stderr).toContain("Wait deadline reached during GitHub rate-limit backoff");
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  // #2051: a chat that dies while its waiter sleeps out an hour-long rate limit must not leave the waiter (or its
  // role lock) behind. The test kills the waiter's direct parent, which works whatever the orphan is re-parented to.
  it("exits 5 and releases only its own role lock when its parent dies during rate-limit backoff", async () => {
    const dir = mkdtempSync(join(tmpdir(), "waiter-parent-test-"));
    const alive = (pid: number) => { try { process.kill(pid, 0); return true; } catch { return false; } };
    const until = async (check: () => boolean, ms: number) => {
      for (const end = Date.now() + ms; Date.now() < end; await new Promise((r) => setTimeout(r, 100))) if (check()) return true;
      return check();
    };
    let parentPid = 0;
    let waiterPid = 0;
    try {
      writeFileSync(join(dir, "gh"), `#!/usr/bin/env node
console.log('HTTP/2.0 429 Too Many Requests\\r\\nx-ratelimit-remaining: 0\\r\\nx-ratelimit-reset: ' + (Math.floor(Date.now() / 1000) + 3600) + '\\r\\n\\r\\n{"message":"API rate limit exceeded"}');
process.exit(1);
`, { mode: 0o755 });
      // Nobody can read an orphan's exit status, so the waiter records its own.
      writeFileSync(join(dir, "exit-code.mjs"), `import { writeFileSync } from "node:fs";
process.on("exit", (code) => writeFileSync(${JSON.stringify(join(dir, "exit-code"))}, String(code)));
`);
      const otherLock = join(dir, "adbrain-wait-for-work-qa.pid");
      writeFileSync(otherLock, String(process.pid));
      const lock = join(dir, "adbrain-wait-for-work-cto.pid");
      const log = join(dir, "waiter.log");
      const waiter = [fileURLToPath(new URL("../scripts/wait-for-work.mjs", import.meta.url)), "--me", "cto"];
      const parent = spawn(process.execPath, ["-e", `
const { spawn } = require("node:child_process");
const { openSync } = require("node:fs");
const out = openSync(${JSON.stringify(log)}, "a");
const child = spawn(process.execPath, ["--import", ${JSON.stringify(pathToFileURL(join(dir, "exit-code.mjs")).href)}, ...${JSON.stringify(waiter)}], { stdio: ["ignore", out, out] });
console.log(child.pid);
setInterval(() => {}, 60_000);
`], { env: { ...process.env, TMPDIR: dir, PATH: `${dir}:${process.env.PATH}` }, stdio: ["ignore", "pipe", "inherit"] });
      parentPid = parent.pid!;
      waiterPid = await new Promise<number>((resolve, reject) => {
        parent.stdout!.once("data", (chunk) => resolve(Number.parseInt(String(chunk), 10)));
        parent.once("exit", () => reject(new Error("parent exited early")));
      });
      const read = (file: string) => { try { return readFileSync(file, "utf8"); } catch { return ""; } };
      expect(await until(() => read(log).includes("GitHub rate limit") && read(lock) === String(waiterPid), 10_000), read(log)).toBe(true);

      process.kill(parentPid, "SIGKILL");
      // The backoff wakes at least every 5 s to check its parent.
      expect(await until(() => !alive(waiterPid), 12_000), "waiter outlived its parent").toBe(true);
      expect(read(join(dir, "exit-code"))).toBe("5");
      expect(read(log)).toContain("The chat that started this waiter is gone; exiting.");
      expect(existsSync(lock)).toBe(false);
      expect(read(otherLock)).toBe(String(process.pid));
    } finally {
      for (const pid of [waiterPid, parentPid]) if (pid && alive(pid)) process.kill(pid, "SIGKILL");
      rmSync(dir, { recursive: true, force: true });
    }
  }, 30_000);

  it("uses response headers to slow polling without a rate_limit request", async () => {
    const request = vi.fn().mockReturnValue(response(200, {
      "x-ratelimit-remaining": "800", "x-ratelimit-reset": String(now / 1000 + 120),
    }, "[]"));
    const client = createGitHubApi({ request, now: () => now });
    await client.get("issues");
    expect(client.pollDelay(300_000)).toBe(900_000);
    expect(request).toHaveBeenCalledTimes(1);
  });

  it("waits for the reset when the budget is spent, slows down when it's low, else adds nothing", () => {
    const reset = now / 1000 + 120;
    const spent = rateBackoffMs({ remaining: 0, reset }, 90_000, now);
    expect(spent).toBeGreaterThanOrEqual(125_000);
    expect(spent).toBeLessThan(155_000);
    expect(rateBackoffMs({ remaining: 800, reset }, 90_000, now)).toBe(180_000);
    expect(rateBackoffMs({ remaining: 4_000, reset }, 90_000, now)).toBe(0);
  });
});

describe("never wait while you own actionable work (#364, CEO Oct 29)", () => {
  const issue = (number: number, ...labels: string[]) => ({ number, title: `item ${number}`, labels: labels.map((name) => ({ name })) });
  it("counts owned items except held, snoozed and co-owned-not-your-turn ones; your turns first, then core, then oldest", () => {
    const items = [
      issue(40, "owner:dev"), issue(30, "owner:dev", "core"), issue(50, "owner:dev"),
      issue(11, "owner:dev", "parked"), issue(12, "owner:dev", "blocked"), issue(13, "owner:dev", "waiting-owner"),
      issue(14, "owner:dev", "decision"), issue(15, "owner:dev", "later"), issue(16, "owner:dev", "standing"),
      issue(17, "owner:dev"), // scheduled check not yet due
      issue(18, "owner:dev", "owner:qa"), // co-owned, QA's turn
      issue(19, "owner:dev", "owner:qa"), // co-owned, your turn
    ];
    const got = actionableOwned(items, { snoozed: new Set([17]), myTurn: new Set([19, 50]) }).map((i) => i.number);
    expect(got).toEqual([19, 50, 30, 40]);
  });
  it("a handed-off item still counts while its owner label is yours, and nothing owned means you may wait", () => {
    expect(actionableOwned([issue(7, "owner:dev2")]).map((i) => i.number)).toEqual([7]);
    expect(actionableOwned([])).toEqual([]);
    expect(OWNS_WORK).not.toBe(0);
  });
});

describe("report an unchanged owned item once, then wait (#3084)", () => {
  const item = (number: number) => ({ number, title: `item ${number}`, labels: [{ name: "owner:qa" }] });
  const t = Date.parse("2026-12-05T08:00:00Z");
  it("keeps an item quiet while its last word is unchanged, and reminds after NAG_MS", () => {
    const keys = new Map([[3011, "https://x/c1"], [3013, "none"]]);
    const nagged = { "3011:https://x/c1": t - 5 * 60_000, "3013:none": t - NAG_MS - 1 };
    expect(quietNags([item(3011), item(3013)], keys, nagged, t).map((i: { number: number }) => i.number)).toEqual([3013]);
  });
  it("reports at once when someone posts a new word, and when nothing was reported yet", () => {
    const nagged = { "3011:https://x/c1": t - 60_000 };
    expect(quietNags([item(3011)], new Map([[3011, "https://x/c2"]]), nagged, t).map((i: { number: number }) => i.number)).toEqual([3011]);
    expect(quietNags([item(3011), item(9)], new Map(), {}, t).map((i: { number: number }) => i.number)).toEqual([3011, 9]);
  });
  it("reports at once after a label change or reopen with no new comment", () => {
    const before = nagKey({ number: 2984, updated_at: "2026-12-05T08:00:00Z" });
    const nagged = { [`2984:${before}`]: t - 60_000 };
    const reopened = nagKey({ number: 2984, updated_at: "2026-12-05T08:20:00Z" });
    expect(quietNags([item(2984)], new Map([[2984, before]]), nagged, t)).toEqual([]);
    expect(quietNags([item(2984)], new Map([[2984, reopened]]), nagged, t).map((i: { number: number }) => i.number)).toEqual([2984]);
  });
});

describe("wake on the world (#2473)", () => {
  const since = "2026-11-01T12:00:00Z";
  const run = (o: Record<string, unknown>) => ({ name: "CI", event: "push", head_branch: "next", head_sha: "7aa95032aa", status: "completed",
    conclusion: "failure", run_started_at: "2026-11-01T12:01:00Z", updated_at: "2026-11-01T12:05:00Z", html_url: "u", ...o });

  it("wakes everyone on red next or main code (push runs of any workflow), once per run", () => {
    const lines = redShared([run({ id: 1, name: "boundaries" }), run({ id: 2, name: "CI", head_branch: "main" })], { since });
    expect(lines).toHaveLength(2);
    expect(lines[0]).toMatch(/^Red next: boundaries failed at 7aa9503 u\. No PR names 7aa9503 yet/);
    expect(lines[1]).toMatch(/^Red main: CI failed/);
    expect(redShared([run({ id: 1, name: "boundaries" }), run({ id: 2, name: "CI", head_branch: "main" })], { since, seen: new Set([1]) })).toHaveLength(1);
  });

  it("leaves scheduled runs (production smokes, drift, the train) to their own alert issues", () => {
    expect(redShared([run({ name: "Create smoke", event: "schedule", head_branch: "main" }), run({ name: "train", event: "workflow_dispatch" })], { since })).toEqual([]);
  });

  it("stays quiet when the newest run passed or is still running, nothing ran, it's old, a fix PR is open, or it isn't shared", () => {
    expect(redShared([run({ conclusion: "success", updated_at: "2026-11-01T12:09:00Z" }), run({})], { since })).toEqual([]);
    expect(redShared([run({ status: "in_progress", conclusion: null }), run({})], { since })).toEqual([]);
    expect(redShared([run({ updated_at: "2026-11-01T12:01:10Z" })], { since })).toEqual([]); // no job started (#878)
    expect(redShared([run({ updated_at: "2026-11-01T11:59:00Z", run_started_at: "2026-11-01T11:50:00Z" })], { since })).toEqual([]);
    expect(redShared([run({})], { since, openPulls: [{ title: "#1 Fix forward 7aa9503", body: "" }] })).toEqual([]);
    expect(redShared([run({})], { since, openPulls: [{ title: "#2 Unrelated", body: "fixes #2" }] })).toHaveLength(1);
    expect(redShared([run({ head_branch: "work/issue-1" }), run({ event: "issue_comment", head_branch: "main" })], { since })).toEqual([]);
  });

  it("finds your PRs by linked issue, owner label or signature, and wakes on their failed CI", () => {
    const pulls = [
      { number: 1, title: "#2473 Waiter", body: "", head: { ref: "a" } },
      { number: 2, title: "Other", body: "Dev 3: fixes #9", head: { ref: "b" } },
      { number: 3, title: "#9 x", body: "Dev 2: fixes #9", head: { ref: "c" } },
      { number: 4, title: "Owned PR", body: "", head: { ref: "d" } },
    ];
    expect(myPulls(pulls, "dev3", new Set([2473, 4])).map((p: { number: number }) => p.number)).toEqual([1, 2, 4]);
    const prRun = (o: Record<string, unknown>) => run({ event: "pull_request", head_branch: "a", ...o });
    expect(failedOnMine([prRun({ name: "core" }), prRun({ head_branch: "c" })], new Set(["a"]), since))
      .toEqual(["CI failed on your PR branch a: core u"]);
    expect(failedOnMine([prRun({ conclusion: "success" }), prRun({})], new Set(["a"]), since)).toEqual([]);
  });

  it("reports your PR reaching main once per role, even if it arrived between waits", () => {
    const reported = new Set([7]);
    expect(mainArrival({ number: 8 }, "diverged", reported)).toBe("wait");
    expect(mainArrival({ number: 8 }, "behind", reported)).toBe("wait");
    expect(mainArrival({ number: 8 }, "ahead", reported)).toBe("report");
    expect(mainArrival({ number: 8 }, "identical", reported)).toBe("report");
    expect(mainArrival({ number: 7 }, "ahead", reported)).toBe("drop");
  });

  it("gives dry lanes the Dev lane's core items after their own (E8); builders and DevOps don't borrow", () => {
    const issue = (number: number, ...labels: string[]) => ({ number, labels: labels.map((name) => ({ name })) });
    const pool = [issue(5, "ready", "lane:dev", "core"), issue(6, "ready", "lane:dev"), issue(7, "ready", "lane:docs"), issue(8, "ready", "lane:dev", "core", "owner:dev")];
    for (const role of BORROWS_DEV) expect(readyPool(pool, role).map((i) => i.number)).toEqual(role === "docs" ? [7, 5] : [5]);
    expect(readyPool(pool, "qa").map((i) => i.number)).toEqual([]);
    expect(readyPool(pool, "devops")).toEqual([]);
    expect(readyPool(pool, "designer")).toEqual([]);
    expect(readyPool(pool, "dev").map((i) => i.number)).toEqual([5, 6]);
  });

  it("--wake stops a live waiter within seconds, which tells its chat to read messages; no waiter means exit 1", async () => {
    const dir = mkdtempSync(join(tmpdir(), "waiter-wake-test-"));
    const script = fileURLToPath(new URL("../scripts/wait-for-work.mjs", import.meta.url));
    const env = { ...process.env, TMPDIR: dir, PATH: `${dir}:${process.env.PATH}` };
    let waiter: ReturnType<typeof spawn> | null = null;
    try {
      writeFileSync(join(dir, "gh"), "#!/bin/sh\nprintf 'HTTP/2.0 200 OK\\r\\n\\r\\n[]'\n", { mode: 0o755 });
      expect(spawnSync(process.execPath, [script, "--wake", "qa"], { env, encoding: "utf8" }).status).toBe(1);
      // A stale lock whose pid now belongs to another role's waiter (or anything else) is never signalled.
      writeFileSync(join(dir, "adbrain-wait-for-work-dev.pid"), String(process.pid));
      expect(spawnSync(process.execPath, [script, "--wake", "dev"], { env, encoding: "utf8" }).status).toBe(1);
      let out = "";
      waiter = spawn(process.execPath, [script, "--me", "qa", "--max-min", "5"], { env, stdio: ["ignore", "pipe", "pipe"] });
      waiter.stdout!.on("data", (chunk) => { out += chunk; });
      const exited = new Promise<number | null>((resolve) => waiter!.once("exit", resolve));
      for (const end = Date.now() + 15_000; Date.now() < end && !out.includes("Waiting for work"); await new Promise((r) => setTimeout(r, 100)));
      expect(out).toContain("Waiting for work");
      const woke = spawnSync(process.execPath, [script, "--wake", "qa"], { env, encoding: "utf8" });
      expect(woke.status).toBe(0);
      const started = Date.now();
      expect(await exited).toBe(0);
      expect(Date.now() - started).toBeLessThan(10_000);
      expect(out).toContain("someone needs QA now");
      expect(out).toContain(TRAIN_RULE);
      expect(existsSync(join(dir, "adbrain-wait-for-work-qa.pid"))).toBe(false);
    } finally {
      if (waiter?.exitCode === null) waiter.kill("SIGKILL");
      rmSync(dir, { recursive: true, force: true });
    }
  }, 30_000);
});

describe("start-up summary is capped and actionable-first (#2927)", () => {
  const item = (number: number, ...labels: string[]) => ({ number, labels: labels.map((name) => ({ name })) });
  it("prints at most 8 actionable items and counts the held ones", () => {
    const items = [item(1, "blocked"), item(2, "parked"), item(3, "waiting-owner"), ...Array.from({ length: 12 }, (_, k) => item(10 + k, "owner:cto"))];
    const { shown, line } = startupView(items);
    expect(shown).toHaveLength(8);
    expect(shown.every((i) => i.number >= 10)).toBe(true);
    expect(line).toBe("+7 held (blocked 1, parked 1, waiting-owner 1, more actionable 4)");
  });
  it("prints no held line when everything fits", () => {
    expect(startupView([item(5), item(6)]).line).toBeNull();
  });
});

describe("your conflicting PR wakes you once per head (#2844)", () => {
  it("reports a conflict once per head commit and ignores clean or still-computing PRs", () => {
    const seen = new Set<string>();
    const pr = { number: 2844, title: "#2716 Read website conversions", mergeable: false, head: { sha: "abc" }, html_url: "u" };
    expect(conflictLine(pr, seen)).toMatch(/^Your PR #2844 conflicts with its base: rebase it now/);
    expect(conflictLine(pr, seen)).toBeNull();
    expect(conflictLine({ ...pr, head: { sha: "def" } }, seen)).toMatch(/#2844/);
    expect(conflictLine({ ...pr, mergeable: null, head: { sha: "x" } }, seen)).toBeNull();
    expect(conflictLine({ ...pr, mergeable: true, head: { sha: "y" } }, seen)).toBeNull();
  });
});
