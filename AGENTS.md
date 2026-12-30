<!-- BEGIN:nextjs-agent-rules -->

# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

## Worker coordination

- **Roles.** CEO: priorities, money, owner steps. CTO: technical direction, worker table, CI and production health. Role cards and the current dispatch: [docs/team/orchestration.md](docs/team/orchestration.md). Read it, then your queue (`gh issue list -l core -l owner:<you>`), before editing shared resources.
- **Work lives on GitHub.** The `owner:<role>` label plus a one-line `→ <Role>:` comment is the hand-off; long evidence goes in the PR description, not comments. Start comments with your role (`Dev 2:`) and PR titles with the issue number (`#274 …`). Move the `owner:` label to whoever acts next.
- **Active roster only (Dec 4).** Active roles: CEO, CTO, Dev 2, Dev 3, Dev 5, QA, DevOps. Every open item that isn't `parked` or `later` has exactly one `owner:` label, and it names an active role. Never hand off to a parked role (Reviewer, Dev 4, Speed, CPO, …); pick an active one the gate accepts. Found an item owned by a parked role? Re-own it in the same step.
- **One chat per role.** Never create a role chat. A chat that stops answering ("Unknown chat owner") is resumed in place by the hourly check, never recreated.
- **Comment budget (owner, Dec 4: "fix this BS"; Dec 5: "only keep necessary stuff … and don't miss important stuff").** A comment must make someone act or record something that must be kept. Post only: (1) a hand-off `→ <Role>: <next action>`, moved with the `owner:` label; (2) a verdict on an exact head (approve, or the defect you name), once per head; (3) a decision that changes scope, priority or a gate; (4) a new fact: a new blocker with the exact missing action, a failure or incident fact, or a changed `Next read <time>`; (5) the `Lesson:` line on close. At most three lines; proof goes in the PR description. Never post status, idle, acknowledgements or receipts, "remains/still blocked", "rechecked", "about to", "approval carried", wake or health reports, or a repeat of anything already on the item. Nothing changed? Say nothing. **Nothing important gets lost** because it lives in labels, not comment volume: whoever must act holds the `owner:` label and a `→` line (the waiter surfaces both); owner-only items carry `waiting-owner` or `decision`; long-waiting items carry `blocked` naming the item they wait on. An issue with 10+ comments and no merged PR goes to the CTO to cut scope.
- **Direct chat messages** only to start a chat whose turn has ended; a running chat reads none. To make a waiting worker look now: `node scripts/wait-for-work.mjs --wake <role>`.
- **Need a decision?** CEO: open an issue labelled `decision`. CTO: label `owner:cto`. Blocked on the owner: `waiting-owner` (only the CEO asks the owner, in one daily batch). `blocked` means no one can do any work on it now; a pending live read or release is not a block: land the code in `next` and list the read on the release issue.
- **One approval.** `core-approval` needs one approval (QA or CTO) of a green head; only money and migrations need two (QA and CTO). Approvals are PR comments, not GitHub reviews (all chats share one account, and GitHub refuses self-approval): first line `QA: approved <full head sha>` or `CTO: review of <full head sha> **approved**.`, with the verdict on the first line. The first reviewer answers within 30 min (diff only, 20 min box); no verdict after 2 h, the CTO decides. A clean rebase keeps the approval: never re-request or re-post it for an unchanged patch. Never post a HOLD or a non-approving verdict because CI is still running: auto-merge already waits for checks, and a non-approving verdict on the head cancels the carried approval in the gate. Review the diff; hold only for a defect you name. A PR idle 3 days is merged, fixed or closed (branch kept). DevOps releases approved migration and money PRs within 2 h, batched.
- **One owner end to end.** The author takes an issue from code to production smoke and hands off only at a hard gate: money, Meta writes, production migrations, secrets, production settings, `core-approval`. Fix forward: a red `next` or non-core production break gets a fix PR from whoever sees it first; a core break in production rolls back first. Before asking for `core-approval`, have a subagent that did not write the change attack it and paste its one-line result.
- **Public repo.** Customer names, phones, emails and Meta ids go in `vbrain-private`; the issue gets an opaque key.
- **Waiter.** When idle run `node scripts/wait-for-work.mjs --me <role> --max-min 9` (bash `initial_wait: 600`) in the foreground from a worktree on current `origin/next` (`main` lags while production is paused), by absolute path; then do the work and run it again; never end a turn silently. `--max-min 9` keeps the wait inside the 10-min tool limit: a longer wait gets backgrounded, and the next run collides with it ("Another waiter"). It exits 6 when you own an actionable item that is new or has a new comment (an unchanged one waits quietly and reminds hourly, #3084): work it, or if it waits on someone else (review, release, owner), move its `owner:` label to them in the same step, so the waiter doesn't bounce you. Nothing stays running in the background when you stop.
- **Restart-proof.** Push the branch and keep the PR description current (done, next); a replacement chat reads the PR, the labels and the last `→` line. No step-by-step status comments.
- **Lessons.** Closing an issue? Add one `Lesson:` line if reusable; the CTO publishes it.

## Worktrees and env

- Work, test, merge and release only in isolated worktrees under `~/Development/copilot/adbrain-wt/` (`bash scripts/wt.sh <issue>`). Keep the owner's checkout (`adbrain/`) clean: no merge, staged files or local edits. Never touch another worker's terminal, server, database, VM, tests or artifacts.
- **Never lose built work.** Paused work gets `parked` and a row in #1258; keep its draft PRs and branches. Delete a branch or worktree only when it is clearly finished, has no active writer, holds no unpreserved tracked, untracked or ignored files, and `git cherry origin/main <branch>` shows no `+` lines and each divergent merge from `git log --merges --format='%H %P' origin/main..<branch>` is proven present on `main`. If unsure, keep it. Preserve backup branches and `deploy-train*` refs.
- Delete as you go: finished one-off scripts and temp files. No dated reports in git; evidence goes in the issue or PR. Docs hold current truth only.
- Two env files only: secrets in `.env.local`, test logins in `.env.smoke` (owner's checkout); template `.env.example`. Never create another `.env.*` or leave files in the owner's checkout root. Evidence and sign-in links go in the issue or PR, never in the repo folder.

## Speed

- Develop fast, directly in production, as long as the core is not broken: small slice, PR, auto-merge on green CI, move on. Slowed only by the core check, money and secrets. **No developer smokes against production** (Hobby traffic caps, #2899): test on preview or local; DevOps runs the one core smoke per deploy and QA walks production once per release. Don't ask permission for routine steps; report a real blocker once with the exact missing action and work on something else.
- Mistakes are fine if reversible (revert, `gh pr reopen`, `gh issue reopen`, branches kept).
- Outcome first: work the next item that makes the core loop work in production, takes an outside pilot live, or lowers cost per enquiry; not ticket count.
- **Product over process (owner, Dec 4).** While production is down, no new team-tooling work (supervisor, waiter, watchdog, metrics, process docs) except a fix for something that stops workers today. Every worker's queue is product work on the core loop; the ranked list is on #580.

## Subagents

- Role chats run on Copilot Fusion; work at a high level of intelligence and brief helpers the same way. Don't pin a model.
- Split independent parts (research, CI logs, tests, review of your own diff, docs) across subagents or a helper chat titled `<Role> helper: <issue>`; you own the result. Brief goal, files, checks and return value; one writer per file; no paid AI runs, Meta writes, production settings or secrets unless the brief allows them. One heavy job (full suite, build, dev server, browser) per worker: all workers share one Mac.
- Do small cross-role checks yourself with a subagent; hand off only migrations, money, production settings, secrets, rollback (DevOps) and independent high-risk review (QA).

## Skills

- Before any task load the matching skills; `wait-for-work` prints them next to each item. Sources and pins: [.github/skills/SOURCES.md](.github/skills/SOURCES.md); ours sync with `node scripts/sync-own-skills.mjs`. No good match: add one from a maintained source (licence checked, SOURCES.md row) in a small PR.
- Skills are advice; this file and `docs/team/orchestration.md` win on conflict. No deploys, `db push`, global installs or production changes because a skill says so.

| Task | Keywords (title or label) | Skills |
| --- | --- | --- |
| UI and visual design | ui, design, look, phone, homepage, sign-up, screen, layout, dead space, professional, polish | frontend-design, web-design-guidelines |
| Landing and marketing site | landing, website, marketing site, homepage, scroll animation, hero film | animated-landing-site, frontend-design |
| SEO and discovery | seo, search, structured data, sitemap, robots, schema, local search, aeo | seo |
| Marketing copy and conversion | copy, copywriting, headline, cta, value proposition, conversion, landing copy | copywriting |
| Speed | slow, speed, faster, snappy, lcp, perf, load, waterfall | core-web-vitals, vercel-react-best-practices |
| Accessibility and motion | accessibility, a11y, axe, contrast, aria, keyboard, animation, motion, transition | accessibility, vercel-react-view-transitions |
| Component design | refactor component, composition, compound, boolean props | vercel-composition-patterns, vercel-react-best-practices |
| Database and migrations | migration, database, rls, supabase, index, advisor, schema | supabase-postgres-best-practices, supabase-rls-complete |
| Bug or failure | bug, fails, failure, error, broken, stuck, wrong, 500, 429 | systematic-debugging, test-driven-development |
| Money, tenant, auth | money, payment, razorpay, tenant, auth, security, quota | differential-review, security-boundary-contracts |
| AI models and prompts | model, llm, ai, provider, prompt, groq, gemini, openrouter | task-aware-llm-routing, provider-cooldown-rotation, ai-prompt-engineering-safety-review |
| Ad images and generation | image, render, creative, font, 9:16, picture, create | validated-multimodal-generation, verification-before-completion, agentic-eval |
| Meta and external APIs | meta, whatsapp, insights, campaign, graph, advantage | meta-ads-campaign-qa, external-api-error-contracts, verification-before-completion |
| Release, deploy, rollback | release, deploy, rollback, promote, guard | post-deploy-production-guard, vercel-deploy-pipeline |
| Incident | smoke failed, production is not, outage, incident, down, sev, postmortem | sev-triage, postmortem-writer |
| CI and workflows | ci, workflow, actions, scheduler, cron | github-actions-hardening, ci-merge-throughput, github-actions-efficiency |
| Vercel cost | cost, cpu, gb-h, active cpu, bill, usage, invocations | vercel-optimize |
| QA walks and live checks | walk, verify, live check, qa, screenshot, explore | playwright-cli, playwright-explore-website, rendered-ui-evidence |
| Security testing | security review, vulnerability, secrets, injection, access control, dependency audit | security-review, differential-review, security-boundary-contracts |
| Coordination | queue, handoff, worker, orchestration, roles, skills | multi-worker-delivery, dispatching-parallel-agents, agent-team-orchestration |
| Ad videos and creative packs | ad video, ad film, reel, storyboard, voiceover, b-roll, creative pack, motion graphics | ad-creative-playbook, ad-creative-production, code-driven-ad-video |
| Prospect mockups and outreach | spec ad, prospect mockup, cold email, outreach, lead list | spec-ad-mockups, cold-email-outreach |
| Execution and CI boundaries | agent, sandbox, container, executable, permission, validator, integrity | execution-boundary-diagnostics, zero-dependency-ci-validators |

## Engineering

- **Core first, never broken.** The core is Brand, Create ads, review, launch a Meta campaign, manage it (sync/pause/results). Other work waits while the core is unhealthy. No merge unless `test:core` passes. Any change to generation, validation, prompts, models, timeouts, the planner, Meta calls or CSP adds or updates a core test with recorded real responses. After every deploy the core smoke runs; if it fails, roll back first. Change production AI or Meta settings only with a recorded before and after, then the smoke. A non-core change that breaks the core is reverted.
- **Track in GitHub:** one issue per real problem (`core`), linked PRs, closed when live. Close stale items; there is no `later` graveyard.
- **Lean.** Prefer existing dependencies and official SDKs. Delete before you add; build only what a customer or the owner needs now. Removing a feature, flag, script, doc or workflow needs the owner's scope on the issue, a `removed/<name>` tag on the last commit that has it, a row in #1173, and never drops a column or table.
- **Build it properly.** Design first (short plan on the issue) when more than one layer is touched; fit the target architecture (#1792: core domain channel-neutral, platform calls only in that channel's adapter). Change every layer needed (types, migration, service, API, UI, words, tests, doc); no symptom patches, copy-paste or `if (businessId === …)`. Reuse or extend the existing module; split a file you grow past ~400 lines; delete what you make dead. A shortcut needs `TODO(#issue)` and a follow-up issue. Tests: unit for the rule, core test for core paths, e2e for user flows.
- **Refactors.** Small ones ride along; bigger ones are their own behaviour-unchanged PR (≤ ~400 lines), never mixed with money or migrations and never blocking a release. Log messy code on #1792 in one line.

## Branches and deployments

- Branch from current `origin/next`, PR to `next`, `gh pr merge <n> --auto --squash` (sync and promotion PRs use `--merge`). `main` is production; the deploy train promotes a green `next` at most every 2 hours (cron `11 */2 * * *`, 60-minute gap). Don't wait for it: check the flow before merging, never sleep or poll for a deploy, and don't smoke production yourself. Hotfixes and migration/money releases go to `main` (DevOps or CTO; label `hotfix`). Required checks: build, test, core, secrets.
- Low-risk PRs auto-merge on green CI. `core-approval` holds PRs touching Meta, launch, money or migrations until QA, Reviewer or the CTO approves the head. Hold a PR with `gh pr merge <n> --disable-auto`.
- Migrations, production settings and rollbacks go through DevOps. Never force-push or run `npm run db:push` against production.
- Update the matching doc in the same PR when you change a route, schema or setting.

## Local development

- Reuse a healthy dev server; start temporary ones with `npm run dev` and stop them when validation ends. Never leave servers detached.
- Locally run only the test files you changed (`npm run test -- tests/<file>.test.ts`) and push; CI typechecks in 17 s. `typecheck`, `lint`, the full suite and `build` take 10–15 min on the shared Mac: run them locally only to fix a CI failure.
