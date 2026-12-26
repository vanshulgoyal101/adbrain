# Pipeline

Part of [Sales](README.md). **As of:** 2026-12-25 · **Owner:** CEO.

Who is being sold to, by line and stage. This page holds counts only: names,
companies and contact details stay in `vbrain-private` (#879, #1605).

## Where the pipeline lives today

There is no single pipeline tool. Each motion keeps its own trail:

| Line | Where the list is | What it records |
| --- | --- | --- |
| A. India pilots | `vbrain-private: projects/adbrain-pilot-prospects.md`, plus prospect accounts prepared in the product (#1317) | Researched businesses, score, visit and message status |
| B. North America self-serve | Sign-ups in the product database, read with `node scripts/funnel.mjs` | Sign-up, Brand, first ad, Meta connect, campaign, first lead (#338) |
| C. Partner service | With the sales partner; no shared list | Leads and deals the partner is working |
| D. Creative outbound | `vbrain-private: projects/adbrain-outbound.md` (plan); the prospect table is not built yet | Planned: prospect, segment, signal, priority, stage |

Without one list, nobody can answer "how many businesses are we talking to, and
what happens next with each?" in under a minute. Choosing one place is decision D13
in [Open decisions](../decisions/open.md).

## Snapshot (2026-12-25)

Stages are defined in [Sales](README.md#stages). "Not recorded" means nobody wrote the
number down, not that it is zero.

| Stage | A. India | B. North America | C. Partner | D. Outbound |
| --- | --- | --- | --- | --- |
| 1. Target | 80 researched on Oct 28: 20 each for solar, IELTS and clinics (55 of these 60 ran no ads), then 20 interiors after clinics were paused (#1315) | Home-services segment chosen (#3570); no list | Not recorded | 0 of the first 25 chosen |
| 2. Contacted | Not recorded | Landing page shared with friends since 2026-12-12 (#3605) | Not recorded | 0 sent |
| 3. Interested | Not recorded | Not recorded | At least 1 | 0 |
| 4. Trial | 0 outside pilots live (#679); 1 outside user and 2 of the founder's friends made and approved ads, but none connected Meta (#2538) | 0; first pilot blocked (#3514) | 1 demo pack in delivery | 0 |
| 5. Proven | 0 | 0 | 0 | 0 |
| 6. Paying | 0 | 0 | 1 demo pack sold; no monthly client | 0 |
| 7. Retained | 0 | 0 | 0 | 0 |

Product sign-ups by outsiders: 2 in the 14 days to 2026-11-04, neither connected
Meta (#2852); 0 of 3 outside Facebook authorisations finished by 2026-11-09 (#2905);
no customer activity in the last read after production came back on 2026-12-06
(#2515); not re-read since.

## What a pipeline tool must hold

Whatever is chosen for D13 (a private spreadsheet, a private GitHub project in
`vbrain-private` or a free CRM), each row needs:

| Field | Why |
| --- | --- |
| Business, segment, city or country | Qualification and segment results |
| Line (A–D) and source (intro, walk-in, site, partner, email, LinkedIn, Upwork) | Cost and conversion per channel |
| Contact name, role, email or phone | Private; held only in the private tool |
| How we got the address, and the consent basis for email (published address, reply, form) | Canadian anti-spam law needs proof of consent ([Legal and compliance](../operations/legal-and-compliance.md)) |
| Unsubscribed (yes or no, with the date) | Opt-outs must be honoured within 10 working days |
| Stage, next step and its date | The daily work list |
| Offer and value (₹ or $ a month, or one-off) | Forecast and the revenue read |
| Lost reason | What to fix in the offer or the pitch |

Count the pipeline weekly by line and stage onto the scorecard in
[Metrics](../metrics/README.md#weekly-scorecard-proposal).
