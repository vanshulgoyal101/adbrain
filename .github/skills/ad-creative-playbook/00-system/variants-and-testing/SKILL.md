---
name: ad-variants-and-testing
description: "How to produce many versions of one ad cheaply, name them, and learn from results. Use it when a client wants options, when planning hook or length tests, when exporting one ad to several aspect ratios, or when deciding what to change after the first round of performance data."
---

# Variants and testing

One creative plan should yield many files. The trick is to build the ad in parts, so a variant changes one part and reuses the rest.

The testing guidance here is general practice, not platform documentation.

## Concepts first, then variants

There are two levels, and they are not the same thing.

| Level | What changes | Purpose |
|---|---|---|
| **Concept** | the idea, the buyer, the angle, the people, the place, the visual language, the format | gives the platform clearly different creatives to match to different people |
| **Variant** | the hook, the caption style, the end card, the music, the aspect ratio | tunes a concept that already works |

Platform guidance in 2026 puts the weight on the first level: Meta's stated advice is to diversify creative and let the system optimise, and TikTok asks for 3 to 5 clearly different creatives per ad group (`effectiveness-evidence`, section 3). Practitioners report that near-identical ads are grouped and treated as one, though Meta has not confirmed the details.

So for every campaign:

1. Make 3 to 5 **concepts** that differ on at least three of: buyer, angle, format, visual world, person, place.
2. Deliver each concept in the shapes the placements need (9:16 video with sound, 4:5 video, a static).
3. Only then make 2 or 3 hook **variants** of the best concepts.
4. Run `scripts/variant_similarity.py` on the whole set. Any pair marked SAME counts as one creative. CLOSE pairs are fine as hook tests, not as new concepts.
5. Refresh with a new concept when delivery declines, not with a recolour.

## Build in parts

| Part | Typical length | Variants cost |
|---|---|---|
| Hook | first 3 s | one chunk re-render |
| Body | middle | reused |
| End card | last 2 to 5 s | one chunk re-render |
| Captions | whole film | re-render, no new assets |
| Music | whole film | audio only, no re-render |
| Aspect ratio | whole film | re-layout and re-render |

Because each scene is its own chunk (`01-craft/render-pipeline`), a new hook costs one chunk and a join without re-encoding.

## Axes worth testing

Change one axis per variant, so a result means something.

| Axis | Options seen on real jobs |
|---|---|
| Hook | threat, question, big number, news frame, name and face |
| Angle | benefit, proof, offer |
| Voice | the client on camera, an AI voice with B-roll |
| Length | 15 s cut and 30 s cut from the same plan |
| Caption system | word-by-word with boxed keywords, lead-in plus big keyword, small low captions |
| End card | call, message, site visit |
| Music | none (voice and SFX only), light bed |
| Format | video, single image, carousel |

A set that covers a lot with little work: 3 hooks x 2 lengths x 3 ratios = 18 files from one plan.

One brand's four ads show the idea: three were cut from three different talking videos, each with its own message ("Move, Play, Learn", "Not a skipping rope", "Flow state"), and the fourth used an AI voice over B-roll with motion graphics. Same brand kit, same captions system, same outro.

## Aspect ratio versions

Do not crop a 9:16 master and hope. Re-lay it out.

| Ratio | Size | Changes |
|---|---|---|
| 9:16 | 1080x1920 | the master. Text inside the Reels safe zone |
| 4:5 | 1080x1350 | subject re-framed, captions moved to the lower third, end card re-set |
| 1:1 | 1080x1080 | larger type, fewer words per line, logo moved in |
| 16:9 | 1920x1080 | side-by-side layouts: text left, footage in a card on the right |

A 16:9 brand film was rebuilt as 4:3 (1920x1440) by planning the layout again for the taller frame, keeping the same seven scenes.

## Naming

`{client}_{campaign}_{format}_{angle}_{hook}_{length}s_{ratio}_{lang}_v{n}.{ext}`

Example: `solaride_subsidy_vo_offer_newsframe_30s_9x16_hi-IN_v3.mp4`

`{lang}` is the language and market tag: `en-US`, `en-GB`, `es-MX`, `ar-AE`, `hi-IN`. Market is an axis of its own: the same plan ships once per market, with its own script, voice, currency and approvals (`localisation-and-markets`).

- Lower case, underscores, no spaces.
- `v{n}` rises with every delivered change. A delivered file is never overwritten.
- The manifest records what changed in each version and which hypothesis the variant tests.

## Reading results

Ask the client or the ads account for these per variant. Names differ a little by platform.

| Question | Measure |
|---|---|
| Does the hook stop people? | share of impressions that reach 3 seconds |
| Does the body hold them? | average watch time, share that reach the end |
| Does it earn the click or message? | click-through rate, messages started |
| Does it pay? | cost per result, the client's own sales |

Then:

- Weak at 3 seconds: change the hook only.
- Strong hook, weak hold: tighten the body, cut pauses harder, add B-roll where the speaker looks away.
- Good hold, weak action: change the end card and the offer line.
- A winner that fades over weeks: keep the body, refresh the hook and the first frame.

Record the outcome in the case study file, so the next brief starts from what worked.

## Limits

- Never test a claim the client has not approved.
- Do not produce variants that differ only by a claim's strength.
- Keep the brand's constant elements identical across all variants.
