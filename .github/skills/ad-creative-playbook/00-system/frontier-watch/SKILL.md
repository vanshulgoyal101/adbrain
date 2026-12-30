---
name: ad-frontier-watch
description: "How to keep the ad pipeline at the front of the industry: what to monitor (platform guidance, effectiveness research, award winners, academic papers, model leaderboards, law), a monthly refresh routine, a fixed test harness for choosing generation models, a learning loop from campaign results, and dated references for the current AI model landscape and open-source tools. Use it when choosing or changing a generation model or library, on the monthly refresh, when a technique starts to feel common, or when someone asks what is new."
---

# Frontier watch

Tools stop being an advantage the month everyone has them. What stays ahead is a habit: watch, test, keep what works, retire what has become common.

Two dated reference files sit beside this skill. They go stale fast. Check their date before trusting them.

- `references/model-landscape.md`: AI video, image, voice and music models as of 25 Dec 2026
- `references/open-source-toolbox.md`: libraries verified on 25 Dec 2026, with versions and licences

## Principles

1. **Ideas first, tools second.** A new model does not fix a dull idea.
2. **Test, do not trust.** Leaderboards and launch posts are leads. Our own harness decides.
3. **Date everything.** Every figure about a platform, model or law carries the day it was checked and its source.
4. **Common means retired.** When a look, hook or transition appears in every ad library search, move it to the ban list.
5. **Our own results outrank any article.** The learning loop below is the real frontier.

## What to watch

| Area | Sources | Looking for |
|---|---|---|
| Platform guidance | Meta for Business and Meta engineering blog, TikTok for Business blog, Creative Center and the yearly TikTok Next trend report, Google Ads Help and Think with Google, Pinterest and Snap business pages | changes to specs, delivery systems, creative advice, AI labels |
| Effectiveness research | System1, Kantar, Ipsos, WARC, the IPA, Nielsen | what moves memory, feeling and sales |
| Awards | Cannes Lions, D&AD, The One Show, Clios, Effies | ideas and craft that set the bar |
| Academic work | Marketing Science, Journal of Marketing, Journal of Interactive Advertising, SSRN, arXiv | field experiments on creative and on AI-made ads |
| Models | Artificial Analysis arenas, vendor release notes, fal and Replicate catalogues | new abilities: length, references, sound, editing, text |
| Craft | Motionographer, Stash, Behance, Vimeo Staff Picks | looks and techniques before they reach templates |
| Culture | TikTok Creative Center trends, comment sections in the client's category | what people are joking about and tired of |
| Law and policy | platform ad policy pages, EU AI Act service desk, FTC, national advertising regulators | disclosure, likeness, claims |
| Competitors | `competitor-and-market-research` | category clichés and gaps |

## The monthly routine

Half a day, first week of each month.

1. **Specs.** Re-check `05-platform-specs/specs.json` against the official pages. Update dates.
2. **Policy.** Re-read the AI disclosure and likeness rules for each active market (`compliance-and-rights`).
3. **Models.** Run the harness below on any new or updated model. Update `references/model-landscape.md`.
4. **Libraries.** Check versions and licences of the tools we depend on. Update `references/open-source-toolbox.md`.
5. **Swipe file.** Add 20 entries from award lists and ad libraries.
6. **Ban list.** Add what has become common: lines, looks, sounds, structures.
7. **Results.** Read last month's campaign data (learning loop).
8. **One experiment.** Pick one new technique and make one real ad with it.
9. **Write it down.** A dated note: what changed, what we adopted, what we dropped.

## The model test harness

Never pick a model from a leaderboard alone. Top models usually sit within a few points of each other, and each fails on different things.

Keep a fixed set of test shots that match real ad work. Run every candidate on the same set, from the same start frames.

| # | Test shot | What it reveals |
|---|---|---|
| 1 | hand picks up the client's product and turns it | hands, product shape and label staying true |
| 2 | person speaks one line to camera, close | face, lip sync, eyes, skin |
| 3 | liquid poured into a glass | physics |
| 4 | cloth or hair in wind | fine motion |
| 5 | person walks through a doorway, camera follows | body motion, background stability |
| 6 | fast action: a jump, a throw, a rope swing | motion at speed |
| 7 | slow push-in on a still life with a printed label | text stability, camera control |
| 8 | the same character in three different places | consistency from references |
| 9 | first frame to last frame transition | control between keyframes |
| 10 | a crowd or a street | many small elements |
| 11 | a shot with native sound: footsteps, a door, a spoken word | audio quality and sync |
| 12 | an edit instruction on an existing clip | editing ability |

Score each shot 0 to 3 for: no tells, follows the prompt, matches the look bible, usable seconds. Record cost and time per usable second, the licence for commercial use, any watermark or provenance mark, and the rules on real people.

Result: a small table of "best model for each kind of shot", dated. The pipeline routes each shot to its model.

## The learning loop

1. Every ad carries its concept sheet, look bible and scorecard in the manifest.
2. Results come back by ad: hook rate, hold rate, click rate, cost per result, and the business number that matters.
3. Each month, compare winners and losers by concept, angle, visual language, first frame and length. Use at least enough spend per ad for the difference to be real (`variants-and-testing`).
4. Write three sentences per client: what works here, what does not, what to try next.
5. Feed these into the next brief.

After a year this file is worth more than any model.

## Staying ahead without chasing

- Do not adopt a trend without a reason from the concept.
- Do not rebuild the pipeline for every launch. Swap one model at a time behind the same interface.
- Keep one slot in every set of concepts for something that might fail.
- Protect the things that cannot be copied quickly: client insight, real footage, recurring characters, taste.
