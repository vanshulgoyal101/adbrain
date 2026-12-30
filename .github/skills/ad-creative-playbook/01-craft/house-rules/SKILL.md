---
name: video-house-rules
description: "The standing rules for every ad and video job: quality bar, defaults, what never to invent, how to version, how to report. Read it before any editing, design or export work, and whenever unsure how a job should look, sound or be delivered."
---

# House rules

These rules come from client feedback on finished jobs. Each has its reason, so it can be applied with judgment.

## The quality bar

| Rule | Reason |
|---|---|
| Simple and professional, not over-edited | A client rejected busy edits. Effects must serve the message |
| Smooth, never jumpy | "Fast cuts bother the mind." Transitions ease in and out, about 0.8 s. 0.4 s felt harsh |
| Shots hold | In a smooth ad, average shot length stays above 2.5 s. Tiny shots get merged (23 shots became 18) |
| Always some gentle motion | Every shot has a slow zoom in or out. The transition continues in the same direction |
| The voice comes first | Music sits far under the voice. SFX are lighter still |
| The face is never covered | Graphics sit above or beside the speaker |
| Text is sharp at rest | Blur is for entrances and exits only |
| Original colours are kept | Upscaling and restoring must not shift colour |
| The logo sits high in a corner and stays still | A logo that moved with the zoom was replaced by a fixed one |
| No pixelation | When zooming into artwork, rebuild it as vector or use a larger source |

## Defaults when the brief is silent

| Item | Default |
|---|---|
| Frame | 1080x1920 (9:16) for ads and reels, 1920x1080 for explainers and tours |
| Frame rate | 30 fps. If the talking footage is 24 fps, stay at 24. Never convert 24 to 30 |
| Voice speed | natural. If asked for faster, 1.15x. Not 1.25x |
| Pauses | trimmed to about 0.5 s for a natural feel, 0.2 s for a tight ad |
| Captions | word-synced, 2 to 5 words at a time, one keyword emphasised |
| Transitions | 0.8 s, eased, no flash, no shake |
| Voice level | about -16 LUFS |
| Music | 14 percent of the voice (about 17 LU under it) |
| SFX | peaks at about 13 percent of the voice |
| Final mix | about -15 LUFS, true peak at or under -1 dBTP |
| Export | H.264, CRF 17, `yuv420p`, AAC 48 kHz, MP4 with faststart |
| End card | holds 2 s after the last word |

The music and SFX levels have a history: 20 to 25 percent of the voice was asked for first, then the client cut music to 60 percent of that and SFX to 50 percent, "from now on". Start from the lower levels.

## Never invent

- claims, numbers, statistics, prices, discounts, deadlines
- testimonials, client names, results
- contact details (if the site shows placeholders, leave them off and say so)
- a logo (use the file, never redraw or generate)
- words in the speaker's mouth: captions use the speech

Anything written by the editor (a headline, a tag, a button label) is listed in the delivery note so the client can change it.

## References and other people's work

Take structure, pace, type style and motion from a reference. Never take its artwork, text, characters or faces. When asked for an exact copy of another brand's post, make an original piece in a similar spirit and say so.

## Honesty about limits

Say these plainly, every time they apply:

- **The AI editor cannot hear.** Levels, clipping and timing are checked by measurement. The client must listen before the ad runs.
- **Upscaled detail is made by AI**, not captured by a camera.
- **Matches are matches.** A font matched by eye is named as "closest match". Colours read from a compressed stream are approximate until measured from the file.
- **What was skipped and why.** Unused B-roll, a shot that still shook after stabilising, a file that could not be opened.
- **What needs the client's decision.** Open questions are repeated in each delivery until answered.

## Versions and safety

- Every delivery gets a version: `_v1`, `_v2`. A delivered file is never overwritten.
- Before changing a working script or page, save a backup copy.
- Change only what was asked. Leave speed, transitions, music and outro alone when the request was "change the font".
- Re-render only the changed scene, then join without re-encoding.
- Draw stills and look at them before any full render.
- Save edit notes after each delivery (`templates/edit-notes.md`). Working folders get wiped.

## Working with feedback

- One change at a time, named by its time in the video ("at 0:14 make the cards bigger"), gives the fastest rounds.
- A correction on one video becomes a standing preference for that client. Write it into the brand kit.
- When a request can be read two ways and the wrong reading costs hours (4K, a full re-edit), ask. Otherwise act on the most reasonable reading and state it at the top of the delivery note.
- Reply in the client's language. Keep replies short and lead with the result.

## What the delivery note always contains

1. File name, size, frame rate, length.
2. What changed, as a short list.
3. What was taken from the reference, and what was added without being asked.
4. What to check, with the reason (sound, a claim, an edge of a cut-out).
5. Open questions.

Template: `templates/delivery-note.md`.
