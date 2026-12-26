# Technology

Part of [Business handbook](../README.md). **As of:** 2026-12-25 · **Owner:** CTO.

The product in business terms: what is built, what is not, the limits that matter for
sales, and what each business line still needs. Engineers start from the
[docs index](../../README.md) and [How AdBrain works](../../product/how-adbrain-works.md).

## What is built

The core loop is **Brand → Create → Review → Launch → Manage**, for Meta (Facebook and
Instagram) with enquiries arriving as WhatsApp chats or instant-form leads.

| Step | What the customer gets | Detail |
| --- | --- | --- |
| Sign-in | Google sign-in, or an emailed link (2 emails an hour for the whole project, #1777) | [Setup](../../product/setup.md) |
| Brand | The business, area, offer and WhatsApp number, filled in from their website if they have one | [Brand](../../product/brand.md) |
| Create | 3 ready ads per batch: copy and images in Meta's sizes | [Create](../../product/create.md) |
| Review | A check before launch: risky claims (such as guaranteed savings) are blocked and owner-written ads are checked against the Brand facts | [Review](../../product/review.md) |
| Launch | A campaign on the customer's own ad account, with a spend limit and a WhatsApp or lead-form destination; call campaigns are not supported | [Launch](../../product/launch.md) |
| Manage | Sync, pause, results and ₹ per real enquiry as the owner marks them | [Manage](../../product/manage.md) |

Also built: prepared sample accounts that a prospect takes over ("Make it mine"),
Razorpay checkout and refunds behind switched-off flags, a privacy export and
deletion, the Canada home page and the Design v2 look across the product.

## Not built

| Gap | Why it matters | Issue |
| --- | --- | --- |
| TikTok ads | The Canadian home page lists TikTok | #3449 (owner gate G1) |
| North American billing | No way to pay outside India | #3512, waits on a written yes from the merchant of record (#3568) |
| International sign-up (country, currency, support) | Canadian and US customers need it | #3513 |
| Counting real enquiries after the click, and running campaigns from WhatsApp | The north-star number depends on it | #2906, #2908 (waiting on the owner) |
| Video and photo production for brands | Line D's margin depends on it; today the product makes still ads for local businesses | Q2 goal in the [2027 plan](../strategy/plan-2027.md) |
| A pipeline or CRM, invoicing, client folders | Sales and delivery run on memory and email | Decision D13 |
| Custom email sending for sign-in | The default mailer allows 2 emails an hour | #1777 (owner's Turnstile keys) |

## Limits that matter for sales

| Limit | Effect | Detail |
| --- | --- | --- |
| Meta access | Outside businesses can connect only after a Tester invite until App Review passes | #156, #3571, [Legal and compliance](../operations/legal-and-compliance.md#meta-platform) |
| Hosting plan | Vercel Hobby: 4 hours of CPU a month (December may reach about 6), non-commercial terms; production was off from 5 November to 6 December | #2884, #3687, [Costs](../finance/costs.md) |
| Speed | Create took about 134 seconds at p90 on 28 October against a 30-second target; the cause is the free image queue, and the fix waits on the owner's free Pollinations key (owner ask 4) | #713 |
| Free AI | About 57 free images and 20 Gemini requests a day | [Costs](../finance/costs.md) |
| Server location | Functions run in Tokyo (`hnd1`): close to India, slower from North America | `vercel.json` |
| Backups | No platform backups; a nightly encrypted GitHub backup (kept 14 days); the supervisor's local export with its restore drill off since 16 December; manual export and restore drill on 22 December | #884, #3683 |
| Meta Graph API | The code uses v27.0 | #2915 |

## Reliability on 2026-12-25

- **Production** has served from adbrain.ca since 14 December (#3658). After every
  deploy a core smoke runs (`npm run smoke:core`); no merge without `npm run test:core`.
- **The deploy train is stuck** (#3690): merged work waits on `next`; fix PR #3694 is
  open with auto-merge.
- **Scheduled jobs** run in the database (pg_cron) with a GitHub workflow as backup;
  the workflow's 503 errors wait on the owner's token (#3682).

## The team that builds it

Seven AI agent roles (CEO, CTO, Dev 2, Dev 3, Dev 5, QA, DevOps) on GitHub, with the
owner for sign-ins, money and approvals ([Team](../company/team.md)). Delivery numbers:
`npm run team-metrics`.

## What each line needs

| Line | Needs from the product |
| --- | --- |
| A. India plan | Meta access for outside users; payments switched on (D6); faster Create; enquiry counting (#2906) |
| B. North America plan | Billing through the merchant of record; international sign-up; CAD and USD accounts; lead forms with consent; Meta access; a TikTok answer |
| C. Partner services | Little new code: still ads from the product plus outside tools; invoicing and client folders |
| D. Creative outbound | Fast video and photo variations for a brand's own product (the Q2 margin work); mockups for prospects |

## Freeze on 2027-01-04

The 2027 plan freezes the product on 2027-01-04 with "reliable hosting, billing and
invoicing, a demo and onboarding". State on 2026-12-25:

| Item | State | Smallest version by the freeze (proposal) |
| --- | --- | --- |
| Reliable hosting | Over the CPU limit; deploy train stuck; local export and restore drill off | Land #3694; cut CPU (#3687); turn the supervisor's export back on; decide the plan (D12) |
| Billing and invoicing | No merchant of record in writing; no invoices | Invoice packs and retainers by hand from a template; product billing after a written yes (D7) |
| A demo | Example ads on adbrain.ca; no line D page | A sample reel and 2–3 before-and-after mockups for outbound |
| Onboarding | Canadian and US walk-throughs wait on the owner (#3567, #3599) | One Canadian first-timer walk on production |
