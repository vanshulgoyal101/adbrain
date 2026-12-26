# Costs

Part of [Finance](README.md). **As of:** 2026-12-25 · **Owner:** CEO.

Every vendor AdBrain depends on, the free-tier limit that bites first, and what the
next step costs. Monthly totals and the founder's own spending are private. The
owner's current order is no new spend (#3687).

## Running the product

| Vendor | What for | Plan now | Limit that bites | Next step | Decision |
| --- | --- | --- | --- | --- | --- |
| Vercel | Hosting and server functions | Hobby (free) | 4 hours of active CPU a month and 100 deploys a day; Hobby is for non-commercial use | Pro, $20 a month | No upgrade (#2884, #3687); see decision D12 |
| Supabase | Database, sign-in, file storage, scheduled jobs | Free | No platform backups; 1 GB of storage (613 MB used, #2653); 50 MB per file; the built-in mailer sends 2 emails an hour for the whole project (#1777) | Pro, about $25 a month | No; a nightly encrypted export instead (#884) |
| Cloudflare Workers AI | Free ad images | Free | About 57 images a day | Workers Paid, $5 a month | No (#2413) |
| Pollinations | Backup images | Free | One image per 45 seconds, a watermark, small size | A paid key | The owner was asked for a free key |
| OpenRouter | Paid text (Claude Haiku) and paid images | Pay as you go | The image credit is used up | A top-up | No top-up (#1452) |
| Gemini, Groq, Cerebras | Free text for tests and internal accounts | Free | 20 Gemini requests a day; Groq keys share one per-minute limit | — | Stay free |
| GitHub | Code, issues, CI | Free for a public repo | — | — | — |
| Cloudflare Turnstile | Bot check at sign-in (planned) | Free | — | — | Waits on the owner's keys (#1777) |

**The limits already hit.** Vercel switched production off for going over the Hobby
plan's limits (HTTP 402) from 5 November to 6 December (#2884). On 25 December this
month's use put CPU at up to about 6 hours against the 4-hour limit (an upper bound;
Hobby does not report exact CPU, #3687). The supervisor's nightly export with its
restore drill has not run since 16 December because the supervisor is switched off;
the nightly GitHub backup still runs, and a manual export and a restore drill were
done on 22 December (#3683).

## Running the business

| Item | What for | Cost basis |
| --- | --- | --- |
| adbrain.ca domain | The production address | Yearly renewal, paid by the owner |
| Sending mailbox on adbrain.ca (Hostinger) | Outbound email and replies | Hosting plan, paid by the owner |
| Freelance producer | Video and photo work for demo packs and clients | Per job; private |
| Meta ad spend for internal tests | Testing campaigns on the founder's own business | Each run capped at ₹900 and approved first (#680) |
| Merchant of record (planned) | Taking card payments in North America | A fee per payment ([Unit economics](unit-economics.md)) |
| Lawyer and accountant (CA) | Terms, CASL, GST, exports, company | Not retained yet (#3572); budget not set |
| AI coding assistants | The agent team that builds AdBrain | Owner's subscription; not tracked here |

## When each "no" should become "yes" (proposal)

| Upgrade | Trigger | Why |
| --- | --- | --- |
| Vercel Pro | Before the first customer pays through the product, or when CPU use passes 80% of the free limit two weeks in a row | Hobby's terms exclude commercial use, and the limit has already caused an outage |
| Supabase Pro | The first paying customer's data is in the database, or the nightly export fails twice in a row | Platform backups and point-in-time recovery |
| Cloudflare Workers Paid | Free images run out on more than 3 days in a week | About 57 images a day is about 19 Creates of 3 ads |
| Paid video tool or model | When it costs less per finished video than the producer, at the same quality | The Q2 margin goal |
| A second sending domain | Outbound passes 30–50 emails a day | Protects adbrain.ca's reputation ([Creative outbound](../sales/creative-outbound.md#sending-setup)) |

These are proposals for decision D12 in [Open decisions](../decisions/open.md); until
then, the no-spend order stands.
