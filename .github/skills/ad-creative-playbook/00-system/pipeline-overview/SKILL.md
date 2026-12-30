---
name: ad-pipeline-overview
description: "Blueprint of the on-demand ad production pipeline, from client brief to files pushed to Meta, TikTok and other platforms. Use it when designing or running an automated ad generator, deciding which stage comes next, which format to pick for the inputs on hand, where a human must approve, and what data each stage passes to the next."
---

# Pipeline overview

An ad job moves through twelve stages. Each stage reads one data file, writes one data file and has one check. Keep the stages separate, so a change at stage 8 never forces a rerun of stage 4.

## Stages

| # | Stage | Reads | Writes | Skill | Check before moving on |
|---|---|---|---|---|---|
| 1 | Intake | client input, files | `client-brief.json`, `brand-kit.json`, probe report | `client-brief-and-brand-kit` | every required field filled or marked unknown |
| 2 | Pre-check | brief | compliance block in the brief | `compliance-and-rights` | no blocked category, claims have evidence or are flagged |
| 3 | Research, concept and strategy | brief, brand kit, ad libraries | category map, concept sheets, look bibles, angle, hook, format, length, variant matrix | `competitor-and-market-research`, `concept-development`, `art-direction`, `creative-strategy`, `localisation-and-markets`, `variants-and-testing` | concept gate passed in `creative-quality-gate`. Concepts in a set differ. One message per ad, one market block per market |
| 4 | Script and copy | strategy | script, on-screen text, platform copy, one set per market | `ad-copywriting`, `localisation-and-markets` | length fits, no added claims, native speaker approved |
| 5 | Creative plan | script | `creative-plan.json` (beats with times) | format skill in `02`, `03` or `04` | every beat has a visual and a source |
| 6 | Assets | plan | prepared footage, generated images, clips, voice, music | `footage-prep`, `generative-asset-prompts`, `generative-video-craft`, `generative-image-craft`, `finishing-and-texture`, `speech-and-timing` | every asset passes its quality check and has a rights note. Generated shots pass the reject list |
| 7 | Stills | plan, assets | 4 to 6 full-size frames | `render-pipeline` | no clipped or overlapping text, safe zone respected |
| 8 | Render | plan, assets | scene chunks, joined master | `render-pipeline` | frame count and scene times match the plan |
| 9 | Sound | voice, plan | mix | `sound-design`, `music-and-sfx` | levels measured, voice clear over music, every scene has room and object sound |
| 10 | QA and creative gate | master | QA report, `creative-scorecard.json` | `qa-and-delivery`, `creative-quality-gate`, `editing-rhythm` | all automated checks pass. Scorecard 21 or more with no kill rule. Pacing and sameness checks reviewed |
| 11 | Export and manifest | master | one file per placement, `ad-manifest.json` | `qa-and-delivery`, `publishing-handoff` | `validate_export.py` passes for each placement |
| 12 | Publish and learn | manifest | platform IDs, later performance data | `publishing-handoff`, `variants-and-testing`, `frontier-watch` | ad created paused, a person turns it on. Results feed the learning loop |

## Human gates

Automation runs between gates. A person approves at each gate.

1. **Brief gate.** The client confirms claims, offer, price and contact line. Nothing is invented to fill a gap.
2. **Concept gate.** A person picks the concepts that go ahead from the set, using the concept sheets. Taste is a human job. A dull idea cannot be fixed later.
3. **Script gate.** The client approves the words before any render. A weak script cannot be fixed in the edit.
4. **First cut gate.** A person watches with sound and fills the scorecard, or confirms the one a second model filled. The AI editor cannot hear, so this gate is not optional.
5. **Publish gate.** Ads are created paused. A person with authority over the ad account switches them on.

When no person is available, stop at the gate, save state and report what is waiting.

## Picking the format from the inputs

| The client has | Use |
|---|---|
| A person talking to camera | `talking-head-ad` |
| A voice recording, photos or mixed clips | `voiceover-broll-ad` |
| Nothing filmed, wants a face | `ai-presenter-reel` (generate the presenter, then edit) |
| Nothing filmed, product is software or a service | `motion-graphics-film` |
| Screen recordings and technical footage, B2B buyer | `premium-brand-explainer` |
| Many clean B-roll clips of a place, no script | `music-driven-tour` |
| A long topic, 5 minutes or more | `canvas-documentary` |
| An existing long video | `recap-teaser` |
| Only a logo, an offer and brand colours | `static-image-ad` or `carousel-ad` |
| A radio-style message, audio platforms | `audio-ad` |

## State that must survive

Working folders get wiped. Twice a workspace reset destroyed scripts, models and half-built edits. Keep these outside the working folder:

- `client-brief.json`, `brand-kit.json`, `creative-plan.json`, `ad-manifest.json`
- the cut list, the word timings, the caption plan and the B-roll plan as data files, separate from the renderer
- edit notes (`templates/edit-notes.md`), updated at every delivery
- every delivered file, under a version number

With those files a job can be rebuilt from the source footage. Without them it has to be redone.

## Design rules for the software

- **Config, not code, describes an ad.** One JSON per ad: cuts, captions, B-roll, graphics, music cues. The renderer is shared.
- **Every stage can run again safely.** Same input, same output. Chunks are written to a temporary name and renamed only when the encoder exits cleanly.
- **Re-render the smallest unit.** One changed caption means one chunk, then a join without re-encoding.
- **Measure, then report.** Each stage writes numbers: durations, loudness, sharpness, safe zone result. The delivery note is built from those numbers.
- **Specs are data.** Placement limits live in `05-platform-specs/specs.json` with a check date. No limit is hard-coded.
- **Flags travel with the asset.** Each asset carries `source`, `rights`, `ai_generated` and `contains_real_person`. The manifest sums them, so the right labels are set at upload.
- **Fail closed.** A failed check stops the job. It does not ship with a warning nobody reads.

## Time and cost guide (two CPU cores, no GPU)

| Step | Cost seen on real jobs |
|---|---|
| HTML scene, 1080x1920, 30 fps | about 2 to 4 s of compute per second of film |
| Sub-frame motion blur (4 to 8 samples) | 4 to 8 times the above |
| AI upscale plus face restore | about 4 s per frame |
| 4K pass on a 30 s presenter clip | about 1.5 hours |
| 23 MB vector canvas in Chrome | about 5 s per frame until optimised |

Plan the render budget before promising 4K or motion blur. Ask for 4K last, when everything else is approved.
