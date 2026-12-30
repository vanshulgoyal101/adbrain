---
name: ad-creative-playbook
description: "Full playbook for producing ad creatives on demand (video, image and audio) and handing them to Meta, TikTok, YouTube Shorts and Spotify, with a creative standard that rejects generic or AI-looking work. Use it whenever a task involves making, editing, checking or exporting an ad, a reel, a brand video, a poster, a carousel or an audio spot; finding an original idea or a distinctive look; planning hooks, scripts, captions, music or motion graphics; matching a reference style; generating assets with AI tools; studying competitors' ads; choosing AI models; or preparing files and copy for an ads platform. Use it even when the request is only \"make an ad\", \"edit this video\", \"make posts for Instagram\", \"make it more creative\" or \"export this for Reels\"."
---

# Ad creative playbook

This folder holds everything learned from producing real client ads and brand videos with an AI editor, written so that any AI model or any automated pipeline can repeat the work. It covers the whole chain: client brief, research, idea, look, script, assets, edit, sound, checks, export and the handoff to the ads platform.

The standard is work that has an idea, belongs to one brand and feels made by people. Clean but generic output fails the gate in `00-system/creative-quality-gate` and is reworked.

Each sub-folder is a skill of its own with a `SKILL.md`. Read only the ones the task needs.

## How to use this folder

1. Read `01-craft/house-rules/SKILL.md` first. Those rules apply to every job.
2. Find the task in the routing table below and read the skills it lists, in order.
3. Use the files in `templates/` as the data contracts between steps, and the files in `scripts/` for the checks and conversions. Do not rewrite them from scratch.
4. Check the nearest file in `06-case-studies/` for exact numbers from a finished job of the same kind.

## Routing table

| Task | Read, in this order |
|---|---|
| Build or run the whole pipeline | `00-system/pipeline-overview`, then each stage skill it names |
| New client, new job | `00-system/client-brief-and-brand-kit`, `00-system/competitor-and-market-research`, `00-system/concept-development`, `00-system/creative-strategy` |
| Find an original idea, make it unique and eye-catching | `00-system/concept-development`, `00-system/art-direction` |
| Give a concept its own look and sound | `00-system/art-direction`, `01-craft/finishing-and-texture`, `01-craft/sound-design` |
| Judge whether an ad is generic, lifeless or AI-looking | `00-system/creative-quality-gate`, `01-craft/editing-rhythm` |
| See what competitors and the category are running | `00-system/competitor-and-market-research` |
| Know what research says works, and why a rule exists | `00-system/effectiveness-evidence` |
| Choose or change AI models and libraries, stay current | `00-system/frontier-watch` |
| Ad for another country or language, or one ad for several markets | `00-system/localisation-and-markets` |
| Write a script, captions or ad copy | `00-system/ad-copywriting`, `01-craft/hooks-and-outros` |
| Generate images, clips, voices or music with AI tools | `00-system/generative-asset-prompts`, `01-craft/generative-video-craft`, `01-craft/generative-image-craft`, `01-craft/finishing-and-texture`, `00-system/compliance-and-rights` |
| Check policy, claims, rights, AI labels | `00-system/compliance-and-rights` |
| Make several versions to test | `00-system/variants-and-testing` |
| Export and hand over to Meta, TikTok and others | `01-craft/qa-and-delivery`, `05-platform-specs/README.md`, `00-system/publishing-handoff` |
| Ad from a talking video (person on camera) | `02-video-formats/talking-head-ad` |
| Creator, customer, founder or staff ad filmed on a phone | `02-video-formats/creator-style-ad` |
| Ad from a voice over plus B-roll or photos | `02-video-formats/voiceover-broll-ad` |
| AI presenter clip with motion graphics | `02-video-formats/ai-presenter-reel` |
| Pure motion graphics film, no footage | `02-video-formats/motion-graphics-film` |
| Premium explainer for a B2B or technical brand | `02-video-formats/premium-brand-explainer` |
| Music-driven tour or montage with no speech | `02-video-formats/music-driven-tour` |
| Long explainer on one giant canvas | `02-video-formats/canvas-documentary` |
| Recap or teaser cut from an existing video | `02-video-formats/recap-teaser` |
| Single image ad | `03-image-formats/static-image-ad` |
| Carousel or a multi-day post plan | `03-image-formats/carousel-ad` |
| Poster or profile banner | `03-image-formats/posters-and-banners` |
| Audio-only ad | `04-audio-formats/audio-ad` |
| "Make it look like this reference" | `01-craft/reference-style-matching` |
| Pace feels flat, slow or frantic | `01-craft/editing-rhythm` |
| Sound feels flat, robotic or like stock | `01-craft/sound-design`, `01-craft/music-and-sfx` |
| Any single craft question | the matching folder in `01-craft/` |

Every video format skill assumes these craft skills: `render-pipeline`, `footage-prep`, `speech-and-timing`, `captions-and-type`, `motion-and-transitions`, `graphics-components`, `music-and-sfx`, `hooks-and-outros`, `qa-and-delivery`.

## The workflow every job follows

1. **Intake.** Fill `templates/client-brief.json` and `templates/brand-kit.json`. Probe every supplied file with `scripts/probe_media.sh`.
2. **Pre-check.** Run the compliance list before any creative work: category, claims, rights, likeness.
3. **Idea and look.** Study the category. Write three to five different concepts on `templates/concept-sheet.md`, pass the concept gate, and write a `templates/look-bible.md` for each concept that goes ahead.
4. **Plan.** Pick the format, the angle and the hook. Write the script and the beat-by-beat plan in `templates/creative-plan.json`.
5. **Prepare assets.** Convert HDR, fix frame rate, upscale, stabilise, grade, cut out. Generate only what cannot be shot or built, and finish it so it does not read as AI.
6. **Time the speech.** Transcribe, get a start time for every word, trim pauses, set the voice speed.
7. **Stills first.** Draw four to six of the busiest frames at full size and look at them before any full render.
8. **Render in chunks.** One chunk per scene, so a change costs one chunk.
9. **Sound.** Voice first, then room and object sounds, then music cut to the picture. Set levels by measurement.
10. **Check.** Frames from every scene of the final file, a second transcription of the final audio, loudness, safe zones, the placement validator. Then the creative gate: scorecard, `scripts/pacing_report.py`, and `scripts/variant_similarity.py` across the set.
11. **Deliver.** One file per placement, a manifest, a delivery note that says what was done, what was added without being asked and what could not be checked. Save edit notes so the job can be reopened.

## Rules that never bend

- No ad ships below the creative quality gate. A dull idea is replaced, not polished.
- AI stays backstage or is the point of the idea. Real people, real product, real feeling. No generated customers and no faked emotion.
- A set of variants means different ideas, people, places or formats. Check sameness before upload.
- The voice always comes first. Music and SFX stay far under it.
- An AI editor cannot hear. Say so, measure everything, and ask a person to listen before the ad runs.
- Do not add a claim the client did not make. Do not invent numbers, testimonials or prices.
- Borrow the style of a reference, never its artwork, text, characters or people.
- Keep text, logos and faces inside the safe zone of the placement.
- Never overwrite a delivered version. New changes make a new version.
- Language, currency, formats and legal clearance come from the brief's market block. Nothing is assumed from the home market.
- Platform figures go stale. Read them from `05-platform-specs/specs.json` and refresh that file on a schedule.

## Folder map

```
00-system/          how the pipeline runs: brief, research, concept, art direction, quality gate, evidence, strategy, copy, markets, AI assets, compliance, variants, publishing, frontier watch
01-craft/           the craft, one skill per topic: edit, type, motion, sound, rhythm, generation, finishing
02-video-formats/   one recipe per kind of video
03-image-formats/   image ads, carousels, posters, banners
04-audio-formats/   audio-only ads
05-platform-specs/  Meta, TikTok and other placements, human and machine readable
06-case-studies/    exact specs of finished jobs
scripts/            tested helper scripts
templates/          JSON contracts, note templates, master prompt, starter page
```
