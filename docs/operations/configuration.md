# Configuration Reference

Part of [Operations](README.md). Live checkout and payment amounts: [Payments configuration](configuration-payments.md).

Sources: [environment schema](../../src/lib/env.ts), [example](../../.env.example),
[rollout policy](../../src/lib/meta/pilot-access.ts), and
[logging implementation](../../src/lib/observability/logger.ts).
Defaults below are source defaults, **not production configuration**.

`getEnv()` validates lazily and caches per process. Restart after changes.
`NEXT_PUBLIC_*` values can be bundled into browser code and require a rebuild for
deployment changes. Never use that prefix for secrets. Empty strings are not
universally equivalent to missing values: omit optional numeric values instead
of leaving blank assignments.

## Loading and Secrets

The owner checkout's `.env.local` targets production. Do not overwrite, source,
copy or print it as setup. Next loads environment files; a standalone shell or
Node script does not unless its command loads one. `test:workspace-browser` and
`test:workspace-ux` use `--env-file-if-exists=.env.local`, and the campaign
worker loads none. Inspect a command before running it; "test" in its name is
not isolation.

| Classification | Variables | Handling |
| --- | --- | --- |
| Public application configuration | `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `NEXT_PUBLIC_SITE_URL`, public feature flags | Browser-visible; the public Supabase key is safe only with correct RLS |
| Privileged backend secret | `SUPABASE_SERVICE_ROLE_KEY`, `META_TOKEN_ENCRYPTION_KEY`, `META_PARENT_SYSTEM_TOKEN`, `CRON_SECRET`, `GITHUB_DISPATCH_TOKEN` | Server/process only; never use public prefixes or expose through diagnostics |
| Provider secret | All four `*_API_KEYS` pools, `META_APP_SECRET`, `META_SYSTEM_USER_TOKEN`, `FALAI_API_KEY`, `OPENAI_API_KEY`, Razorpay key/webhook secrets | Can grant paid/external access; least privilege and target-specific storage |
| Identifier or policy | Model names, provider order, Meta app/config/account/Page IDs, Razorpay key/account IDs, limits and rollout values | Not secrets, but keep tenant/account details out of examples |
| Login/test fixture material | `DEV_LOGIN_PASSWORD`, `DEMO_USER_PASSWORD`, `ADBRAIN_REVIEWER_PASSWORD` and their emails | Passwords are secrets; emails may be personal data; use synthetic examples |

Generate and store secrets outside chat and command history. Production
settings, credentials and encryption keys are DevOps-owned changes; see the
[release policy](releasing.md#startup-fast-path).

## Core Services

| Variable | Default / validation | Purpose |
| --- | --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | Required URL | Auth/database/storage project |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Required nonempty string | Public session key; relies on RLS |
| `SUPABASE_SERVICE_ROLE_KEY` | Optional in parser; empty becomes absent | Server admin, trusted usage/limits, tokens, jobs; required for those workflows |
| `NEXT_PUBLIC_SITE_URL` | `http://localhost:3000`, URL | Canonical origin and OAuth callbacks |
| `SUPPORT_WHATSAPP` | empty, phone number | The owner's business WhatsApp for the in-app **Help on WhatsApp** link (#796), pre-typed with the business name. Public number, not a secret; empty hides the link |
| `NEXT_PUBLIC_SUPPORT_WHATSAPP` | Empty; phone number with country code | Homepage "Questions? WhatsApp us" link (`wa.me`); hidden while empty. Needs a rebuild |
| `ALERTS_WHATSAPP` | empty, phone number | AdBrain's own WhatsApp Business number for owner alerts (#701). Owners confirm their number by sending it "START <code>"; empty hides Settings → WhatsApp alerts. Public number, not a secret |
| `WHATSAPP_WEBHOOK_VERIFY_TOKEN` | empty, random string | The `hub.verify_token` for subscribing `/api/whatsapp/webhook` to that number's WABA in Meta (#701). Subscribe the `messages` and `template_category_update` fields; without the second, a template Meta makes MARKETING keeps sending (#1139). POSTs are checked with `META_APP_SECRET` |
| `FONTCONFIG_FILE` | Set at runtime by the ad renderer; don't configure | Points fontconfig at `src/lib/creative/fonts` only, so Hindi/Punjabi shaping is identical on every server (#300) |
| `NEXT_PUBLIC_DEV_AUTH_BYPASS` | Empty; exact `true` outside production | UI identity fallback, not general API authentication |
| `DEV_LOGIN_EMAIL`, `DEV_LOGIN_PASSWORD` | Empty | Development login credentials |
| `DEMO_USER_EMAIL` | `demo@adbrain.vanshul.com`, email | Demo identity; not a sandbox guarantee |
| `NEXT_PUBLIC_TURNSTILE_SITE_KEY` | Empty (off); Cloudflare Turnstile site key | Sign-in check on email link and password sign-in (#1777); adds `challenges.cloudflare.com` to CSP `script-src`/`frame-src`. Public; needs a rebuild |

### Sign-in check

Off by default. The site key turns on the browser widget; Supabase only enforces
it after **Auth → Bot and Abuse Protection** is set to Turnstile with the secret
key (the secret lives only there). Google sign-in and email-link verification are
never checked.

- **Before enabling:** the core smoke (`scripts/smoke-core.mjs`), `ui-gate`,
  `perf-pages`, `check-*`, `seed-demo-clinic` scripts and e2e specs sign in with
  the password grant and will fail once Supabase enforces the check. Move them to
  a check-free sign-in first.
- **Enable:** set the site key in Vercel, redeploy, confirm the widget loads on
  `/login`, then turn on Supabase CAPTCHA.
- **Roll back:** turn off Supabase CAPTCHA first, then clear the site key.
  Supabase on without the site key blocks every email and password sign-in.
  The key is built in: while Supabase CAPTCHA is on, never promote or roll back
  to a deployment built before the key was set; turn Supabase CAPTCHA off first.

## Text Models

Key pools split commas, trim whitespace, and discard empty entries. Empty pools
disable the provider. Provider/model availability and pricing can change without
an application release.

| Variable | Default | Meaning / bounds |
| --- | --- | --- |
| `GOOGLE_AI_API_KEYS` | Empty | Google AI key pool |
| `GROQ_API_KEYS` | Empty | Groq key pool |
| `OPENROUTER_API_KEYS` | Empty | OpenRouter text and image pool |
| `CEREBRAS_API_KEYS` | Empty | Cerebras key pool |
| `LLM_PROVIDER_ORDER` | `google,groq,openrouter,cerebras` | Standard routing order |
| `LLM_BUDGET_PROVIDER_ORDER` | `groq,google,cerebras` | Budget routing; not a free-service guarantee |
| `CREATIVE_PROVIDER_ORDER` | Unset (uses `LLM_PROVIDER_ORDER`) | Create concept routing; each attempt gets `CREATIVE_ATTEMPT_TIMEOUT_MS` before the next provider |
| `GEMINI_MODEL` | `gemini-3.6-flash` | Google model. Production runs `gemini-3.5-flash-lite` (#2189): the 3.6-flash free tier allows 20 requests a day per project |
| `GROQ_MODEL` | `qwen/qwen3.8-27b` | Groq model |
| `OPENROUTER_MODEL` | `anthropic/claude-haiku-5.5` | OpenRouter text model; a comma list is tried in order. Oct 21 Create bake-off: Haiku 5.5 saved 6/6 at 13-15 s per concept; qwen3.8-max took 65-90 s |
| `CREATIVE_MAX_TOKENS` | `6000` | Integer 1800-16000 |
| `CREATIVE_REASONING_EFFORT` | `medium` | `minimal`, `low`, `medium`, `high`. Haiku at `low` (#713, Oct 26): concept call 8.9–13.4 s vs 13.2–17.7 s at `medium`, judge copy 4.33 vs 4.39, first-try 8/9 |
| `CREATIVE_ATTEMPT_TIMEOUT_MS` | `90000` | Integer 15000-120000; per Create concept attempt. The 90 s default fits qwen3.8-max (65-90 s). With a faster model set 60000: three concepts that each answer just before the limit, plus the last image, then fit the 270 s Create deadline (`test:core`) |
| `CREATIVE_CONCEPT_SCHEDULE` | `serial` | `serial` or `parallel`. `parallel` starts all Create concept calls at once; each still validates against earlier concepts (repeated headline/opening → normal repair). #142 measure on Haiku, 3 briefs × 2: p50 60.1 s → 28.2 s, first-attempt pass 12/18 → 16/18, judge 3.88 → 4.39 |
| `GEMINI_THINKING_HEADROOM` | `3000` | Nonnegative integer extra output headroom |
| `LLM_MONTHLY_TOKEN_LIMIT` | `2000000` | Nonnegative integer; 0 disables quota checking. Internal accounts in [internal-accounts.json](../../src/lib/internal-accounts.json) (confirmed team-domain emails, listed owner ids) have no limit (#398) |
| `AI_MONTHLY_COST_LIMIT_USD` | Unset | #1717: a business's monthly AI spend in USD (text and paid pictures, `llm_usage_events.estimated_cost_usd`, IST calendar month). At or over it, or if the spend can't be read, that business's pictures come from the free providers with the 'taking longer' notice, and a product-photo ad fails honestly. Internal accounts are exempt. Unset means no cap and no read. The token cap still applies to text. The value is the CEO's (#1722). |

The parser does not validate live account quota or model availability. The
monthly limit is a per-business preflight check, **not an atomic reservation,
dollar budget, or image-cost cap**. See [AI Pipeline](../architecture/ai-pipeline.md).

## Images

| Variable | Default | Meaning |
| --- | --- | --- |
| `IMAGE_PROVIDER` | `pollinations` | Implemented names: `pollinations`, `cloudflare`, `openrouter` |
| `IMAGE_PROVIDER_FALLBACK` | `none` | `none`/empty disables fallback; otherwise implemented provider name |
| `POLLINATIONS_MODEL` | `flux` | Pollinations model |
| `CLOUDFLARE_ACCOUNT_ID`, `CLOUDFLARE_AI_TOKEN` | Empty | #1476: Workers AI (FLUX-1-schnell) for free pictures, tried before Pollinations for internal accounts and the credit-exhausted fallback; skipped unless both are set. The token needs Workers AI only (Sensitive in Vercel) |
| `OPENROUTER_IMAGE_MODEL` | `openai/gpt-image-2.5-flare` | OpenRouter image model; requires OpenRouter keys |
| `AD_DESIGN_OVERLAY` | `true` | Exact `false` or `0` disables; other strings enable |
| `FALAI_API_KEY`, `OPENAI_API_KEY` | Empty | Reserved fields, not implemented image-provider selectors |

The [provider switch](../../src/lib/imageGen/index.ts) rejects unknown names.
`IMAGE_PROVIDER=openai` or `falai` does not activate an adapter. Fallback must be
explicit; timeout/cancellation does not trigger fallback. Pollinations and Cloudflare reject
product-reference requests. Do not assume a fallback has equivalent fidelity or
lower cost.

## Meta

| Variable | Default | Meaning |
| --- | --- | --- |
| `META_APP_ID`, `META_APP_SECRET` | Empty | Server-side OAuth app credentials |
| `META_LOGIN_CONFIG_ID` | Empty | Optional Facebook Login for Business configuration |
| `META_TOKEN_ENCRYPTION_KEY` | Empty | Base64 32-byte encryption key for token store |
| `MANAGED_ACCOUNTS_ENABLED` | `false` | 2-Tier managed accounts (#518): `true`/`1` turns on provisioning child businesses under the parent. Off until provisioning ships. While off, internal accounts (`internal-accounts.json`, #379) still get the managed screens and routes (`/onboarding`, `/api/managed/*`, `/api/meta/managed/*`) for QA walks and concierge pilots (#523); background work (credential routing, spend caps, crons) follows the flag only |
| `MEDIA_UPLOADS_ENABLED` | `false` | Owners' own photos (#1209, #744 phase 1): `true`/`1` turns on `/api/media/*` and the photo library. Turn on only after `20261103_media_library.sql` (the `media_assets` tables and the private `media` bucket) and `20261103_media_upload_quota.sql` (the atomic monthly limit) are in production |
| `MEDIA_PILOT_BUSINESS_IDS` | Empty | Server-only comma-separated business UUIDs for the media pilot (#781); uploads must also be enabled. Empty or any invalid entry admits no pilot. Never publish IDs. Pilot Review caps selected ads across actual ad sets at six, hashes eligibility, and launch rechecks it before Meta. Restart long-running campaign workers when changing or revoking the setting. Admission, storage, migration, privacy and Meta release gates remain separate; this setting alone does not approve enabling the pilot |
| `MEDIA_VIDEO_ENABLED` | `false` | Owners' own MP4/MOV videos (#748, #2653): `true`/`1` with `MEDIA_UPLOADS_ENABLED` lets `/api/media/sign` take videos (≤ 50 MB, ≤ 60 s, 3 a month). Create selection additionally requires the server-only `MEDIA_PILOT_BUSINESS_IDS` allowlist. Turn on only after the private `media-video` bucket (`20261104_media_bucket_video.sql`) and the monthly limit (`20261103_media_upload_quota.sql`) are in production |
| `META_IMAGE_ANIMATION_ENABLED` | `false` | #2974 pilot: `true`/`1` permits the internal per-campaign `animateImage` draft choice to send Meta's free `image_animation` feature as OPT_IN; absent or `false` keeps every creative explicitly OPT_OUT. Validate with Meta's `validate_only` gate before enabling |
| `AD_RESULTS_ENABLED` | off | Results per ad (#783): exactly `true` makes each campaign refresh (manual and cron) also read Meta's per-ad results into `ad_results` (best effort; a failure keeps the last rows) and turns on `GET /api/campaigns/[id]/ads`. #789 also records append-only launch/refresh asset bindings and shows owner-only lifetime results on Assets/Photos tiles; uploads need not be enabled. Turn on only after `20261026_campaign_ads_ad_results.sql` and `20261103_media_library.sql` are in production |
| `OWNER_ALERTS_ENABLED` | off | Owner WhatsApp alerts (#701 slice 2): exactly `true`, with `ALERTS_WHATSAPP_PHONE_ID` and `ALERTS_WHATSAPP_TOKEN` set, lets the sender send approved utility templates from AdBrain's alerts number. Turn on only after the `20261027_owner_whatsapp_alerts_sends.sql` migration and template approval |
| `ALERTS_WHATSAPP_PHONE_ID` | empty | The Cloud API phone number id (digits) of AdBrain's alerts number (#701). Not a secret |
| `ALERTS_WHATSAPP_TOKEN` | empty, **secret** | System-user token with `whatsapp_business_messaging` on AdBrain's alerts WABA (#701). Vercel production only (Sensitive) |
| `ALERTS_LEAD_TEMPLATE`, `ALERTS_DAILY_TEMPLATE` | `adbrain_lead_alert`, `adbrain_daily_results` | Approved utility template names for the lead alert and the daily line (#701), each in `en` and `hi` |
| `META_SETUP_CHECKLIST` | off | Meta setup checklist (#1016): exactly `true` shows "Ready to launch on Meta" in Settings for an owner's own Meta connection (portfolio, rupee ad account, Page, WhatsApp, payment method; GET reads only). No secret |
| `META_PARENT_BUSINESS_ID` | None | The 2-Tier parent business: the AdBrain business portfolio (#2357), digits only. Required for managed provisioning; with the parent token set and this unset, provisioning stops and `/api/cron/meta-parent-health` answers 503 (not configured) |
| `META_PARENT_SYSTEM_TOKEN` | Empty | Privileged secret (Vercel Sensitive): the parent's 'AdBrain provisioning' system-user token. Checked read-only after each deploy (`/api/cron/meta-parent-health`); rotation in OPERATIONS |
| `META_CONNECT_ROLLOUT` | Unset | `disabled`, `pilot`, `enabled`; unset allows nonproduction only |
| `META_CONNECT_PILOT_USER_ID` | Unset | Exact app user allowed in pilot mode |
| `META_APP_REVIEW_PENDING` | on | #1989: WS1 step 3 and the Campaigns ready-ads step explain that a new Facebook account requires Meta approval for AdBrain (#2697, #2847); after a return with nothing connected step 3 sends the access request (#2538), says whether it was recorded and offers Try again. Exactly `false` hides it and the ready-ads step offers Connect Facebook instead; DevOps sets that once #156 is approved. No secret |
| `META_SYSTEM_USER_TOKEN`, `META_AD_ACCOUNT_ID`, `META_PAGE_ID` | Empty | **Local fixture recording only** (`.env.local`, read by `scripts/lib/meta-env.ts`). The app doesn't read them (#520), and they aren't set in Vercel |

Rollout variables are read directly, outside `getEnv()`. Unknown values deny
access; unset production rollout denies access. Register
`<NEXT_PUBLIC_SITE_URL>/api/meta/oauth/callback` with Meta. Start via Settings or
`/connect/meta`, not the retired OAuth-start endpoint.

Keep the encryption key stable while encrypted tokens exist. A new key cannot
decrypt old tokens; rotation requires a reviewed migration. See
[Meta Connection](../architecture/channels/meta-connect.md) for capabilities and recovery.

## Jobs and Internal Tools

| Variable | Default / bounds | Meaning |
| --- | --- | --- |
| `CRON_SECRET` | Empty disables cron routes with 404 | Scheduled request Bearer secret |
| `CPU_SAVER` | `1` makes non-core crons return 204 at once (#2899; [scheduled jobs](scheduled-jobs.md#cpu-saver-cpu_saver1-2899)) | Unset |
| `GITHUB_DISPATCH_TOKEN` | Empty makes `/api/cron/dispatch-workflows` a 503 | Fine-grained token, Actions read and write on this repo only (#2593); Vercel only, never in the database |
| `CAMPAIGN_EXECUTION_MODE` | Unset/`inline` for compatibility; `worker` opts in | Web enqueue vs synchronous creation; unknown nonempty values block creation |
| `CAMPAIGN_WORKER_TARGET` | Required by standalone worker | Exact Supabase URL origin, explicitly confirms worker target |
| `TRAFFIC_GENERATOR_ALLOWED_EMAILS` | Empty list | Production: disabled; nonproduction: any signed-in user when empty |
| `TEST_SESSION_SECRET` | Empty or under 32 characters disables `/api/internal/test-session` (404) | #2574: bearer the smokes send to mint a session; also a GitHub repo secret. Never the service key |
| `TEST_SESSION_EMAILS` | Empty list disables the route | #2574: the only emails it signs in (dedicated smoke/QA logins only: the smoke and WS1-walk accounts); never an account of an owner or customer business |
| `TRAFFIC_GENERATOR_MAX_ROUNDS` | `20`, integer 1-100 | Internal runner round cap |

The current internal HTTP runner rejects `createDraftCampaigns=true` with 400;
it performs provider reads only. Historical standalone scripts can differ and
must be reviewed separately. It is not a general health check or a guarantee of
Meta review approval. [Vercel](../../vercel.json)
schedules keepalive and spend enforcement at `0 6 * * *` (06:00 UTC daily).
Spend enforcement is not a real-time budget stop.

## Observability

| Variable | Behavior |
| --- | --- |
| `PRODUCT_LOGGING_ENABLED` | Exact `false` disables product events; otherwise enabled |
| `PRODUCT_LOGGING_DATABASE_ENABLED` | Only exact `true` enables DB sink; migration required first |
| `NEXT_PUBLIC_PRODUCT_LOGGING_ENABLED` | Exact `false` disables browser telemetry; also respects DNT/GPC |
| `VERCEL_ENV` | Hosting environment classification |
| `VERCEL_GIT_COMMIT_SHA` | Release identifier, accepted only as a bounded hexadecimal SHA |
| `NODE_ENV` | Framework environment controlling production safeguards |

See [Observability](observability.md) for event contracts, privacy, retention, and
database-sink prerequisites. Do not enable the sink before the migration.

## Script Configuration

The example includes `DEMO_USER_PASSWORD`, `ADBRAIN_REVIEWER_EMAIL`,
`ADBRAIN_REVIEWER_PASSWORD`, `SUPABASE_URL`, and `SUPABASE_ANON_KEY` for specific
seed/review scripts. They do not replace runtime variables. Operational scripts
may require additional guards; inspect the exact script before execution.

`APP_URL` / `ADBRAIN_URL` are script-origin overrides, not aliases for
`NEXT_PUBLIC_SITE_URL`. The migration runner uses `PGHOST`, `PGPORT` (default
5432), `PGDATABASE`, `PGUSER`, `PGPASSWORD` and optional `PGSSLROOTCERT`; see
[Release Workflow](releasing.md#database-and-credential-safety).

Scripts and CI read these too. Secrets live in the ignored `.env.smoke` or `.env.local`, or in
GitHub environment secrets; never in an issue. GitHub's and Vercel's own variables (`GITHUB_*`,
`VERCEL_ENV` and the like), `CI`, `HOME` and `PATH` need no row.

| Variable | Read by and purpose | Secret |
| --- | --- | --- |
| `SMOKE_EMAIL` | `smoke-core.mjs`, `ui-gate.mjs`, `perf-pages.mjs`: the smoke account, signed in by a session `scripts/lib/test-session.mjs` mints: through `/api/internal/test-session` with `TEST_SESSION_SECRET` in CI, or with the local `SUPABASE_SERVICE_ROLE_KEY` (no password, so Supabase CAPTCHA can stay on; #2574) | No |
| `SMOKE_CREATE_CLEANUP` | `smoke-core.mjs`: `1` removes what a Create smoke made | No |
| `CORE_APPROVAL_TS` | `core-approval.mjs`: path to a pinned `typescript.js` for the words-only check (#364); unset uses the repo's, missing keeps every core file gated | No |
| `SMOKE_EXPECT_CLOUDFLARE` | `smoke-core.mjs`: `1` fails a Create smoke whose pictures include none from Cloudflare (#2412) | No |
| `VERCEL_TOKEN` | `production-guard.mjs`: Vercel API for the live SHA and rollback | Yes |
| `GH_TOKEN`, `GH_REPO` | CI scripts' GitHub token; `wait-for-work.mjs` repository override | Token |
| `FLAKY_REPORT` | `vitest.config.mts`, `flaky-reporter.mjs`: CI unit job's path for tests that passed only on their retry; `file-flaky.mjs` files them as `flaky` issues (#618) | No |
| `GROQ_REVIEW_API_KEY` | `ai-review.mjs`: the PR AI review's Groq key, separate from the app's pool | Yes |
| `ADBRAIN_ALLOW_META_WRITES` | `scripts/lib/meta-write-gate.ts`: `1` lets a `record-meta-*` script make non-GET Graph calls | No |
| `ADBRAIN_HEADLESS` | Set by `team-supervisor.mjs` for role runs; refuses releases, migrations and Meta writes | No |
| `ADBRAIN_SUPERVISOR_CLI`, `ADBRAIN_SUPERVISOR_MAX_LOAD`, `ADBRAIN_SUPERVISOR_MIN_FREE_GB` | `team-supervisor.mjs`: the CLI command (JSON array), and the load and free-disk limits for starting a run | No |
| `TEST_BASE`, `NVM_DIR` | `scripts/test.sh`: the ref `--changed` diffs against (CI: `HEAD^1`; default the merge-base with `origin/next`), and where to find the `.nvmrc` Node (default `~/.nvm`) | No |
| `WS1_EMAIL` | `ws1-walk.mts`: an internal account that has never gone live, signed in like `SMOKE_EMAIL` | No |
| `WS1_CA_EMAIL` | `ws1-walk.mts --market CA` (#3567): a confirmed internal account on a Canadian workspace that has never gone live; unset is a visible skip in the guard | No |
| `WS1_US_EMAIL` | `ws1-walk.mts --market US` (#3599): a confirmed internal account on a US workspace that has never gone live; unset is a visible skip in the guard | No |
| `RESTORE_WALK_EMAIL` | `restore-walk.mts`: a confirmed internal account; the read-only restore-day walk of every signed-in screen (#3352), signed in like `SMOKE_EMAIL` | No |
| `META_CONNECT_UI_BASE_URL`, `META_CONNECT_UI_STATIC_ONLY`, `META_OAUTH_INTERACTIVE`, `META_TEST_TRANSFER_SQL` | Local Meta connect checks (`check-meta-connect-ui.mjs`, `check-meta-oauth-entry.mjs`, `check-meta-connect-db.mjs`): target URL, static-only and interactive switches, transfer SQL path | No |
| `META_TEST_PG_BIN` | `check-meta-connect-db.mjs`, `db-export.mjs`, `restore-drill.mjs`: Postgres binary folder | No |
| `DOCKER_HOST` | `local-meta-qa.mjs`: Docker socket; used as is when `CI` is set (the `ui-visual` job), otherwise the colima profile | No |
| `WORKSPACE_CHECK_URL`, `WORKSPACE_CHECK_WIDTH` | `check-workspace-ux.mjs`: target URL and viewport width | No |
| `MEDIA_LAYOUT_SCREENSHOT_DIR` | `check-media-upload-layout.mjs`: optional directory for the 320px Hindi failure-state screenshot | No |
| `BRAND_JSON`, `GOAL`, `APPROVED_JSON`, `WHATSAPP_NUMBER`, `MESSAGES_JSON`, `ONLY`, `OUT` | `record-*-fixtures.ts` inputs and output path for recording real responses | No |

`npm run env:doctor` and `npm run env:doctor:strict` run
[env-doctor.sh](../../scripts/env-doctor.sh), which only reports whether the
traffic-runner, legacy Meta and reviewer variables are set in the **current
shell**. It does not load `.env.local`, parse `getEnv()`, contact a provider or
check the database, so it can fail for a valid application setup. Strict mode
also fails on missing recommended variables. Keep its output private. A passing
check does not authorize seeds, backfills, paid evaluations, or remote writes.

### Local Launcher Modes

`node scripts/local-meta-qa.mjs <mode>` ([source](../../scripts/local-meta-qa.mjs))
reads `supabase status` through the `adbrain-qa` Colima socket and rejects
non-loopback API/database URLs. It blanks every name found in `.env.local`, then
points the app at the local project with synthetic Meta app values, empty AI key
pools, no image provider, no cron secret and test payments off. Other variables
exported in your shell are still inherited; this is not a network sandbox.

| Mode | Behavior |
| --- | --- |
| `setup` | Applies the full schema (`db/schema.sql` plus newer migrations, via `scripts/build-schema.mjs`) to the local database and creates a local Auth user, QA business and two draft creatives; writes, not a check |
| `dev` | `npm run dev` on port 3939 |
| `build`, `oauth-check`, `workspace`, `connect`, `e2e`, `recovery`, `draft-connect`, `draft-lifecycle`, `connection-recovery` | Runs the mapped build, check script or Playwright spec against the local project |
| `oauth-dev` | Copies the real `META_APP_ID`/`META_APP_SECRET`/`META_LOGIN_CONFIG_ID` from `.env.local` and redacts them from output; real Meta consent work |
| `payments-dev` | Reads Razorpay test credentials from `.env.local` (the `RAZORPAY_TEST_*` pair, or a standard pair only if it is `rzp_test_`; live keys are refused), enables test checkout and the dev auth bypass, derives a webhook secret if absent, disables product logging and binds 127.0.0.1:3939 |

Each mode runs immediately; none is an environment inspector. Stop only the
servers and fixtures you started.
