# Scheduled Job Operations

Part of [Operations](README.md).

### Scheduled Jobs

**Supabase `pg_cron` runs the jobs on time** (#274,
[migration](../../db/migrations/20261024_scheduler_pg_cron.sql), with the
[30-minute CPU-saving update](../../db/migrations/20261203_scheduler_pg_cron_30m.sql)):
`adbrain-enforce-spend` every 30 minutes, `adbrain-sync-leads` at :05/:35 and
`adbrain-refresh-results` hourly at :10 (UTC; the route refreshes each active campaign
on every run, so results are ≤ 60 minutes old; #992). `adbrain-dispatch-workflows`
runs at :12/:42 and calls `/api/cron/dispatch-workflows`, which dispatches an
allowlisted workflow on `main` only when GitHub missed its slot (#2593). Each job runs `private.call_cron_route(path)`, which sends the
GET through `pg_net` to `https://adbrain.ca` (the canonical host; a cross-host redirect drops the secret, #3667) with the secret from Supabase Vault (`adbrain_cron_secret`, equal
to the production `CRON_SECRET`); without that Vault secret every job is a no-op.
`adbrain-cron-history-cleanup` keeps 7 days of `cron.job_run_details`. Inspect with
`select jobname, schedule, active from cron.job` and
`select j.jobname, d.status, d.start_time from cron.job_run_details d join cron.job j using (jobid) order by d.start_time desc limit 20`;
HTTP results stay in `net._http_response` for 6 hours.
**Never add `net` to the API's exposed schemas or extra search path:** pg_net grants
its tables and `http_get` to `PUBLIC`, and `net.http_request_queue` holds the
bearer header until the worker sends it (`select count(*) from net.http_request_queue`
is 0 between runs). Pause one job with
`select cron.alter_job((select jobid from cron.job where jobname = 'adbrain-sync-leads'), active := false)`
(`active := true` resumes). Load or rotate the Vault secret only as DevOps, from
memory and never printed: `vault.create_secret(<value>, 'adbrain_cron_secret')` once, then
`vault.update_secret(<id>, <value>)`; rotating `CRON_SECRET` means updating Vercel, the
repository secret and Vault together.

[`scheduled-jobs.yml`](../../.github/workflows/scheduled-jobs.yml) is the backup and the
only thing that opens issues. GitHub's hourly schedule actually runs every few hours, so the
team supervisor's 10-minute tick dispatches it when its latest run started over 59 minutes ago (#2884) and
none is queued or running (#692; the OFF switch stops only role runs, not this, #1525).
`--install` also loads `in.adbrain.keep-awake` (`caffeinate -s`): with `pmset sleep 1` the Mac slept
between ticks and this dispatch lapsed for ~2 h at a time (#766). It holds off sleep on the charger only.
When the Mac is off, [`scheduled-jobs-kick.yml`](../../.github/workflows/scheduled-jobs-kick.yml) is a second, secret-free trigger (#766): a successful `CI` or `Deploy train` push, schedule or manual run from this repository's `main` or `next` branch dispatches this workflow with the short-lived `GITHUB_TOKEN` (`actions: write`) if its newest run is over 14 minutes old and none is queued or running. Fork and pull-request runs are rejected before the privileged job starts. It checks out nothing and reads no PR content. It is opportunistic: with no CI activity it cannot fire, so the 20-minute target still needs the pg_cron path (#2593).
It first calls `scheduler-health` and opens one `Scheduled job overdue: <job>` `core`
bug for DevOps per job with no successful run in twice its interval. It then calls
enforce-spend, `sync-leads`, `payment-health` and `refresh-results` itself. It needs
the `CRON_SECRET` secret of the **`production-secrets`** environment (deployments from `main` only, #1893) equal to the production value, logs only counts, fails
red on any non-200 and opens one `Scheduled jobs failed twice in a row` `core` bug on
two consecutive failures. The read-only parent-token check retries once after a curl timeout
(10-second retry); HTTP errors and a second timeout remain failures, and the retry is logged.
The workflow launches hourly (#2899); pg_cron stays the 30-minute primary for the core jobs.
Pilot readiness, LLM credit/key health, managed accounts and the 2-Tier parent token are advisory
checks, sampled once per six workflow launches (about every 6 hours). Owner daily results
are only called in their 09:00–12:00 IST window (03:00–06:59Z launches). Spend enforcement,
lead sync, payment health, campaign results, reconciliation, access requests and the overdue-job
check run on every launch. The kick workflow only dispatches a launch when the last one is over
55 minutes old.

#### CPU saver (`CPU_SAVER=1`, #2899)

Vercel Hobby pauses the project when Fluid Active CPU passes its monthly allowance (4 h). Setting the
production env var `CPU_SAVER=1` (a deliberate owner/DevOps change, then redeploy) makes the
non-core crons return `204` right after the bearer check, with no database, Meta or AI work:
`pilot-readiness`, `llm-credit`, `managed-health`, `core-scoreboard`,
`owner-daily-results`. The workflow treats 204 as a skip. Core jobs (`enforce-spend`, `sync-leads`,
`refresh-results`, `campaign-reconciliation`, `payment-health`, `access-requests`,
`scheduler-health`, `meta-parent-health` (the token check stays sampled 1 in 6 launches), `keepalive`, `dispatch-workflows`) are never affected. Unset it to resume.

#### Call volume per day (nominal, from the cron expressions; not measured CPU)

| Source | Before | After |
| --- | --- | --- |
| `scheduled-jobs.yml` launches | 96 | 24 |
| Vercel calls from those launches (12 per launch, plus the daily scoreboard) | 1,153 | 189 |
| pg_cron: enforce-spend, sync-leads, refresh-results, dispatch-workflows | 384 | 168 |
| `create-smoke.yml` scheduled runs | 8 | 4 |
| **Cron-origin Vercel calls** | **1,537** | **357** (-77%) |

enforce-spend, sync-leads and dispatch-workflows run every 30 minutes (48 calls a day each) and refresh-results hourly (24).
**#3687 (Active CPU, no plan upgrade):** the workflow's backup `enforce-spend` and `sync-leads` calls run only when `scheduler-health` lists that job overdue, when its answer is unreadable, or on every 4th launch (pg_cron already runs them every 30 minutes). Nominal workflow calls drop by about 44 a day (48 → 4). Before (Vercel `/v2/usage`, Dec 17–24): 0.45–0.54 GB-h and 1,230–1,700 invocations a day, 48 of them errors (`dispatch-workflows` 503, #3682). Revert by deleting the skip line in those two steps.
Pause it with `gh workflow disable scheduled-jobs.yml`; resume
with `gh workflow enable scheduled-jobs.yml`; run once with `gh workflow run scheduled-jobs.yml`.
Each run also scans issue/PR bodies and comments since the previous run for customer data
([scan-public-data.mjs](../../scripts/scan-public-data.mjs), #1627: Indian mobiles, emails, Meta ids, tokens, JWTs,
payment ids; the team's own Solaride/app ids and fake ids are allowed, and a bare 10-digit number GitHub resolves
as one of this repo's comments is that comment's id, #2727). A hit adds the URL and pattern type,
never the value, to one `Possible customer data in a public issue or PR` issue for DevOps, who edits the
comment to an opaque key and ticks the line. A scan error is a warning, never a failed run.
[vercel.json](../../vercel.json) also runs keepalive and enforce-spend daily at
`0 6 * * *` (UTC), the most a Vercel Hobby cron can run.
All cron routes require `Authorization: Bearer <CRON_SECRET>`, return 404 if unset and 401
for a mismatch. Do not log the header or paste it into support evidence.

| Job | Behavior |
| --- | --- |
| `/api/cron/keepalive` | Database activity and bounded product-event retention cleanup when configured; retention failure is visible |
| `/api/cron/enforce-spend` | Paginates active campaigns to find businesses (including those without saved weekly limits), checks customer balances, and reads current-week Meta insights for opted-in weekly caps; attempts to pause bound active campaigns for held funds, reached caps, unverifiable weekly spend, or a capped run past its end time (any funding, #2281; the card and header already read it as ended; its campaign, ad sets and ads all pause, #2301, so the card can turn it on capped again). Before pausing a run only because it ended, it re-reads Meta (#2290): if the owner moved the end date later in Ads Manager, it saves Meta's time and keeps the run; no end time, a past one or a failed read pauses as before. `unverified` lists businesses whose spend could not be read (503), never ₹0 |
| `/api/cron/sync-leads` | For each business with a connected Meta Page, resumes or starts the same lead sync as **Sync** (at most 24 Graph reads per business, 20 s each, 45 s per run; leads deduplicated by Meta lead id). Returns `imported` and per-business `sync.hasMore`; Meta and save failures return 503 (a dead owner token goes to `reauth` instead, #758), and any previously saved progress remains for the next run. Only a checkpoint `40001` with `Sync progress changed; reload and resume`, without a failed Meta read, is listed as `skipped: "Another run is syncing."` (#2503). A Meta throttle alone remains a non-failing `throttled` outcome (#1838). With `OWNER_ALERTS_ENABLED`, it then sends each opted-in owner one `adbrain_lead_alert` per form lead under 24 h old (at most 20 per business per run; per-business `alerts: {sent, skipped}`; an alert failure never fails the run, #701) |
| `/api/cron/payment-health` | Read-only Razorpay webhook counts (#178): events in 7 days, events unprocessed after 1 hour, captured orders with no capture event after 30 minutes, and `reviewRequired`: captured orders held for review (amount mismatch, second capture, shared payment, excess refund or dispute) and not yet fully refunded; check the order in Razorpay, then refund it or credit it (#1684). `payments:"disabled"` when live payments are off. When `ok` is false the workflow opens one `Razorpay webhook missing for a captured payment` `core` bug (counts only) and stays green. Triage: in the Razorpay Live dashboard confirm the webhook URL `https://adbrain.vanshul.com/api/payments/live/webhook`, its secret matches `RAZORPAY_LIVE_WEBHOOK_SECRET` and capture/refund/dispute events are enabled, then resend the delivery; never re-charge |
| `/api/cron/pilot-readiness` | Pilot settings (#1875): names and states of production settings a pilot needs that are missing or switched off (AI keys, Cloudflare pictures, Meta app and rollout, support and alerts WhatsApp, results per ad), never values. The scheduled step adds `VERCEL_TOKEN` if the Actions secret is empty and opens one `core`/`owner:devops` issue "Pilot settings missing in production" while anything is missing. The list lives in `src/lib/config/pilot-readiness.ts` |
| `/api/cron/refresh-results` | Read-only on Meta (#258, #992): every run (at most every 14 min) per active bound campaign, reads insights and ad review, saves one `campaign_results` row and `raw.health` flags: `rejected` (an ad `DISAPPROVED` or `WITH_ISSUES`, with Meta's reason), `not_delivering` (0 impressions after 6 h active) and `ended` (capped end time passed). Never pauses. Campaigns and Home show **Needs attention** with the reason. For each problem first seen in the last 24 h the workflow opens one (once per key, so a late GitHub run still alerts) `Campaign needs attention: <kind> (<key>)` `core` bug for Dev 3, with no identifiers; find the campaign with `select id, business_id from campaigns where raw->'health'->'flags' @> '[{"key":"<key>"}]'`. Paused bound campaigns (#1003): results only, at AdBrain's pause + 1 d and + 7 d, then final; one lifetime read for one with no row (imported); a pause made in Ads Manager has no anchor and keeps its last read; counted as `pausedReads`. #1592: a campaign Meta reports DELETED/ARCHIVED (`CampaignGoneError`) is ended (`status: completed`, `raw.metaStatus`, `raw.metaGoneAt`), listed in `ended` and raised once as an `ended` alert (#1600; the card and, for a week, Home say so in the CPO's #1601 words); one whose ad account/Page no longer matches the business's connection (CONFLICT), or that Meta won't load (Graph 100/33: gone *or* no permission, #1678), is listed in `unbound` and stays as it is, so enforce-spend keeps guarding it; neither fails the run. #1903: the insights read also reads the campaign's and ad sets' status and budgets. An active campaign Meta reports PAUSED stays active in AdBrain (enforce-spend keeps guarding it) with `raw.metaPausedAt`: the card and Home say **Paused in Meta**, and health is skipped. A daily budget changed in Ads Manager is mirrored into `daily_budget` (as Sync does, #671) with `raw.metaBudgetChange` `{wasRupees, nowRupees, at}`, dropped once it returns to the original; the card and, for 7 days, Home say so. The capped ad set's end date changed in Ads Manager (#2290) is mirrored into `raw.cap.endTime` (and `cap.days`) with `raw.metaEndTimeChange` `{was, now, at}`, dropped once it returns to the original or AdBrain edits the run; the card says so. A raise is alerted once as `budget_raised`, key = first 12 hex of sha256(`<campaign id>:budget_raised:<seen at ISO>`). Others fail it and are listed in `failures: [{key, code}]`, with key = first 12 hex of sha256(`refresh:<campaign id>`) (find it with `select id from campaigns where left(encode(sha256(('refresh:'||id)::bytea),'hex'),12) = '<key>'`). 503 when any campaign could not be refreshed Meta throttling (#1838) skips that business for the run and stops it on the app-wide limit; listed under `throttled`, the run stays green; later runs skip until Meta's estimate is over (`20261029_meta_throttle.sql`) |
| `/api/cron/scheduler-health` | Read-only watchdog (#274): for each pg_cron job, minutes since its last run and last successful run (any scheduler), from logged `http.request` events; `overdue` after twice its interval without a success. Triage an overdue job: `cron.job` active, recent `cron.job_run_details`, `net._http_response` status (401 means the Vault secret differs from `CRON_SECRET`), then the route itself |
| `/api/cron/dispatch-workflows` | GitHub drops scheduled runs (#2593): dispatches `create-smoke.yml` (mode `create`, the only scheduled mode, #2899), `db-backup.yml` and `production-guard.yml` on `main`, and only those, when the newest run of any event is older than its interval (24 h each) plus 150 min, so a late slot GitHub does fire is not doubled. pg_cron calls it every 30 min once DevOps' migration lands. Uses `GITHUB_DISPATCH_TOKEN` (Vercel only); 503 when unset or when GitHub refuses, with only the HTTP status per workflow |
| `/api/cron/meta-parent-health` | Read-only check of the 2-Tier parent's system-user token (#520), run by every scheduled-jobs run (moved from the guard, #1893); a refused token fails that run, and two in a row open the usual alert (no rollback). **Rotate:** the owner generates a new token for the 'AdBrain provisioning' system user in Solaride Business Settings (same app and permissions) and pastes it only into Vercel production as `META_PARENT_SYSTEM_TOKEN` (Sensitive); the next deploy picks it up and the next scheduled-jobs run confirms it, then revoke the old token. Never put it in chat, issues or CLI arguments (#413) |
| `/api/cron/managed-health` | Read-only 2-Tier provisioning watchdog (#527): managed accounts by state, and each one in a non-final state (`failed` included) for over 30 min. The scheduled workflow opens one `Managed account stuck: <state> (<key>)` `core` `2tier` bug for Dev 2 per key, with no identifiers. Find it by listing the stuck rows: `select business_id, state, last_error, updated_at from managed_meta_accounts where state not in ('ready','offboarded') and updated_at < now() - interval '30 minutes'` (the issue gives the state and minutes), then read its `managed_meta_account_events`. `npm run stats` shows the counts by state. The near-cap spend alert follows #534 |
| `/api/cron/campaign-reconciliation` | Read-only Launch watchdog (#734): each campaign operation in `needs_reconciliation` (a launch whose Meta outcome is unknown, so Meta may hold a campaign AdBrain doesn't track) for over 30 min. The scheduled workflow opens one `Launch needs reconciliation (<key>)` `core` bug for Dev 3 per key while none is open. Reconcile: `node scripts/reconcile-operation.mjs --key <key>` reads the row and each external id in Meta (GET only, the owner's system-user token, so only accounts it can see) plus campaigns created in the operation's window, and prints a verdict: `active` (pause it in Ads Manager first), `paused` (import or delete the tree, then rerun), `unreadable` (reconcile with the business's own connection) or `nothing_live`, where `--apply` closes the row as `failed` with the outcome |
| `/api/cron/access-requests` | Read-only (#692, #725): outside owners who tapped **Ask for Facebook access** in the last 7 days. The app promises no date or invite (#2697), so the scheduled workflow opens one `Facebook access request (<key>)` `core` `waiting-owner` issue per person, at most 5 a run (the rest are noted on the newest issue and opened by later runs); a repeat request (`at`, the latest tap) newer than the `closedAt` of the key's newest closed issue reopens it with `waiting-owner` and `Asked again <n> h ago → CEO` (#2806; an open issue or an older request does nothing; decision in `scripts/access-request-action.mjs`); the CEO follows up privately on WhatsApp and tracks Meta App Review (#156), without promising Facebook connect works yet (#2582). Find them: `select a.actor_label as email, b.name, b.phone, a.created_at from audit_log a join businesses b on b.id = a.business_id where a.action = 'meta.access_request' and left(encode(sha256(convert_to(a.actor_id::text, 'UTF8')), 'hex'), 12) = '<key>' order by a.created_at desc limit 1`; requests from before #725 are only in `product_events` (`attributes->>'action' = 'meta.access_request'`, same key on `user_id`) |
| `/api/cron/core-scoreboard` | Daily core scoreboard (#681): Brand, Prepare, Create, Regenerate, assistant, Review, Launch and Manage numbers against their Nov 2 targets, smoke excluded. Brand (#1136) times each new business from `business.create` to its first save flagged `brandUsable` (name, category, area, phone and offer: `src/lib/brand/usable.ts`), p90 < 2 min met. Create is split by image path (`freeImagesOnly`: internal accounts on free Pollinations vs customers on paid images); only the customer path is held to the target. Launch scores settled `campaign_operations` creates; `meta.create_paused` failures are shown as context because Prepare, lead-form and preflight reads share that purpose (#615; the WhatsApp-status read is `meta.whatsapp_numbers` since #1540). Manage scores the oldest newest-`campaign_results.fetched_at` across active, Meta-bound campaigns (≤ 15 min met; none active = —), with syncs and reads as context (#992). Each route run also records a `scoreboard.manage` product event (active campaigns, with no results, worst and p90 age in minutes), and **Manage, 7 days** judges each past IST day by its worst stored snapshot (#1543). **Pilots** (#1697, counts only, no names): prepared (`+prospect`-owned businesses with an ad, plus handed over) → handed over (a `prospect.handed_over` product event with the business id, written by the hand-over's last step) → live (a handed-over business with a Go live) → Day 7 (with its `pilot_day7` answers, #1650), how many reach Day 7 in the next 48 h, and **enquiries in 24 h** (#1965: `meta_form` and `whatsapp_manual` leads created in the last 24 h on live pilots, Meta test leads out). #1242 adds #1226's north-star rows, exactly as defined on #1284 (weeks Monday–Sunday IST; internal, demo and smoke accounts and their businesses left out): **Sign-up → first campaign live** (the last full week's sign-ups, `auth.users.created_at` → the owner's first `campaign.resume` in `audit_log` within 14 days; median and % live), **Taps, Create → live** (`ui.tap` from the last Create page view before the first ad batch to the first `campaign.resume`), **Owners needing help** (that cohort's `help.whatsapp` taps before going live; #796 calls aren't in the data), **Time to first contact** (leads in the trailing 7 days, `first_contacted_at` − `coalesce(created_time, created_at)`, Meta test leads out; median and % contacted) and **Weekly return** (owners with a campaign live at any point in the last full week, rebuilt from `audit_log`; distinct IST days with a Home, Campaigns or Enquiries view; median). The scheduled workflow posts it on #681 once a day after 03:00Z (marked `<!-- core-scoreboard -->`, so `wait-for-work` doesn't wake anyone) while #681 is open. Locally: `npm run core-scoreboard [-- --hours 168] [-- --post]` (same numbers, read through the Management API) |
| `npm run ux-scoreboard` (local, no cron) | UX scoreboard (#1226 workstream 8): the north-star UX metrics against their Nov 30 targets: sign-up → first `campaigns.launched_at` (median over `--days`, default 28), median first reply over 7 d (`medianReplyMinutes`, Meta test leads excluded), and weekly return (distinct IST days with a `page.view` of /dashboard, /campaigns or /leads per owner with an active Meta-bound campaign). Taps to live, help needed and a11y/Web Vitals come from walks, ui-gate and Vercel, shown as —. Smoke is always excluded; internal accounts are too unless `--include-internal`. `-- --post` comments it on #1226 (QA 2) |
| `/api/cron/llm-credit` | Read-only OpenRouter credit check (#449): `GET /api/v1/key` for each pooled key, dollars only. Called only by the GitHub scheduled workflow (not pg_cron); under $1 left it opens one `OpenRouter credit low` issue labelled `decision` for the CEO. It also probes every configured AI key (Groq, OpenRouter, Gemini, Cerebras, Cloudflare, fal, OpenAI) on the provider's free models/key endpoint (#1569, no generation, ₹0); a refused key (401/402/403, or Gemini's API_KEY_INVALID) opens one `AI key refused: <ENV_NAME[i]>` issue for DevOps. It also checks each configured model id (env and code defaults: Groq, OpenRouter text and image, Gemini, Cerebras, Cloudflare) against one `/models` read per provider (#1808; OpenRouter with `output_modalities=all`); an id no longer listed opens one `AI model retired: <provider> <model>` issue for DevOps, and a list that can't be read never alerts. It also counts today's Cloudflare free pictures (#2404) from `llm_usage_events` (image rows, provider `cloudflare`, since 00:00 UTC; Cloudflare gives ~57 a day). From 45, or once Cloudflare refused one for its daily limit, it opens one `Cloudflare free pictures near today's cap (<UTC day>)` issue for the CTO. Each run logs the count; a count that can't be read keeps one `Cloudflare picture count unreadable` issue open for DevOps. OpenRouter errors are logged and never fail the run. |

**Meta reconnect needed (#758).** The scheduled workflow reads `reauth: [{key, since, activeCampaigns}]` (key = first 12 hex of sha256 of the business id) from the `enforce-spend`, `sync-leads` and `refresh-results` responses: owners whose Meta token is dead (expired or revoked). A business is listed when Meta answers Graph 190 or its stored connection is expired, revoked or awaiting reauthorization (not managed accounts, which run on AdBrain's token); it doesn't count toward the run's 503, and refresh-results skips its other campaigns that run. The workflow opens one `Meta reconnect needed (<key>)` `core` `waiting-owner` issue per key with the ACTIVE campaign count; the CEO asks the owner to reconnect. Find them: `select b.name, b.phone, u.email from businesses b join auth.users u on u.id = b.owner_id where left(encode(sha256(convert_to(b.id::text, 'UTF8')), 'hex'), 12) = '<key>'`.

Weekly protection requires a complete Monday-to-today INR spend observation;
missing metrics are not zero spend. A row without `spend` stays unverified. Meta
answers `{"data":[]}` when nothing delivered in the period (recorded in
`tests/core/fixtures/meta/safety/insights.json`); that counts as ₹0, so a newly
activated campaign is not paused before it delivers. Unlaunched drafts do not contribute, but
launched or paused campaigns can. The scheduled sweep can return 503 with partial
progress; inspect `swept` and remaining failures rather than declaring every
campaign paused. Missing bindings, credentials, read errors, or local save failures
prevent complete enforcement. Both refresh-time and daily enforcement can lag;
neither is a hard real-time spend stop. Manually invoking enforce-spend can mutate
Meta and requires authorization, even though the method is GET.

When a capped run's stored end time has passed and the spend decision has not already
required a pause, the sweep rechecks the bound Meta campaign and ad-set state without
requesting insights or conversion fields. A verified extension keeps the run active;
an unreadable state remains fail-closed.

Keepalive is not a promise that a provider will never pause a project. For an
outage, inspect provider status and restore through the authorized dashboard.
Do not infer every DNS/TLS failure is an inactivity pause.

### Every Schedule

All times are UTC. `docs:check` fails when a cron in `.github/workflows/`, `vercel.json` or a
`cron.schedule` migration is missing from this table, or when a row names one that no longer exists.
GitHub's schedules are best effort and often fire hours late, so the jobs that matter are also
dispatched (team supervisor, pushes) or run by pg_cron.

| Source | Schedule | What runs |
| --- | --- | --- |
| pg_cron `adbrain-enforce-spend` | `*/30 * * * *` | `/api/cron/enforce-spend` |
| pg_cron `adbrain-sync-leads` | `5,35 * * * *` | `/api/cron/sync-leads` |
| pg_cron `adbrain-refresh-results` | `10 * * * *` | `/api/cron/refresh-results` |
| pg_cron `adbrain-cron-history-cleanup` | `40 3 * * *` | Deletes `cron.job_run_details` older than 7 days |
| pg_cron `adbrain-dispatch-workflows` | `12,42 * * * *` | `/api/cron/dispatch-workflows`: dispatches overdue allowlisted workflows (#2593) |
| Workflow `scheduled-jobs.yml` | `7 * * * *` (hourly, #2899) | The backup scheduler and alerts above |
| Workflow `create-smoke.yml` | `37 3 * * *` | Daily 3-ad `--create` smoke, all $0 (#2145, #2899). Picture and Prepare remain manual dispatch modes while CPU usage is measured; the dispatch fallback is Create-only |
| Workflow `production-guard.yml` | `30 3 * * *` | Daily read-only core smoke ([Production guard](releasing-recovery.md#production-guard)) |
| Workflow `production-drift.yml` | `7 */3 * * *` | Fails when main HEAD isn't live 15 minutes after it landed (also on every main push) |
| Workflow `deploy-train.yml` | `11 */2 * * *` | Promotes a green `next` to `main` (#461; also on every `next` push) |
| Workflow `db-backup.yml` | `30 21 * * *` | Nightly database backup (#884; [Backups](backups.md)) |
| Workflow `model-review-reminder.yml` | `17 4 * * 1` | Weekly; opens a model review issue once the last is 21 days old (#388) |
| Vercel `/api/cron/keepalive` | `0 6 * * *` | Keepalive (Hobby allows daily at most) |
| Vercel `/api/cron/enforce-spend` | `0 6 * * *` | Daily enforce-spend |
