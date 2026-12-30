---
name: reference-style-matching
description: "How to study a reference video or post frame by frame and rebuild its style (layout, type, colour roles, components, motion, pace) with a different brand's content. Use it when a client says \"make it like this\", when continuing an existing video series in the same look, or when a style sheet has to be written from a finished video."
---

# Reference style matching

The goal is to copy the **system**, not the content: how the frame is laid out, how type behaves, what moves and how fast. The client's own words, colours and assets fill that system.

## 1. Get the file, then sample it

| Reference | Sampling |
|---|---|
| Short reel, under 2 minutes | one frame every 0.5 s, plus every frame across each transition |
| Long video | one frame every 4 s across the whole film (about 210 frames for 14 minutes), close-ups of about 20 key designs, short bursts on transitions |

- Work from the file, not a stream. A 1080p stream gives approximate colours and no frame rate. On one job the style was first read from a web player, then re-measured from the 4K file, and several hex values changed.
- If only a stream is available, say that values are "close, not exact", and list what must be re-measured later: frame rate, exact hex, easing, audio.
- Record the facts first: size, frame rate, length, codec.

## 2. Write the style sheet

Use these headings. Fill each with measured values.

1. **Core idea**: one sentence. "Full-screen motion graphics with a presenter for a quarter of the time." "One giant top-down canvas, the camera flies over it, no cuts."
2. **Canvas and layout**: frame size, where the subject sits, caption position as a percentage ("captions at about 16 percent from the top, centred").
3. **Colour roles**: background, text, accent, alert, with hex values and what each one means.
4. **Fonts**: family, weight, case, per role. Name the closest free match when the original is unknown.
5. **Component library**: every repeated element with its build (border, shadow, radius, tilt).
6. **Motion rules**: how elements enter, how scenes change, durations, easing, what holds still.
7. **Pace**: seconds per shot, seconds between new elements.
8. **Audio**: tempo, style, where SFX sit. If it cannot be heard or measured, say so.
9. **What is not known yet.**

### Example: a full-screen motion graphics reel

- Background near black with a soft light at top centre, a thin floor line with reflections under objects. Some scenes flip to light grey through a white flash.
- Glossy 2.5D objects in white, silver and black, one accent colour per idea.
- Captions: one short phrase at a time, about 16 percent from the top, words appearing one by one with a blur in. Normal words in a medium sans (Poppins Medium). The key word in a very condensed heavy face. Closest free match: Anton squeezed to 68 percent width.
- Small labels with a bullet and a big number, dashed outlines and arcs, outlined chips in a row for steps, white cards with a red X badge on light scenes.
- Each scene starts slightly zoomed in and settles. Elements pop with blur. Scenes change with a fast sideways push with blur, or a blur dissolve.

### Example: a canvas explainer

- Labels: sharp rectangles, thin navy border, hard navy shadow offset down and right, no blur. Colour tells the role: orange for the headline of a beat, navy for a plain fact, cream for explanation, blue for a key event, teal for the takeaway.
- Stamps: capitals, rounded outline, tilted 3 to 6 degrees, only for verdicts.
- Camera: whip moves of 0.6 to 0.8 s with motion blur, then holds of 3 to 40 s while elements build. One new element every 3 to 4 s. Elements arrive on the spoken word with a 0.3 s fade, blur and small scale.

## 3. Adapt to the client

- Keep the layout, type behaviour, motion and pace.
- Swap the palette for the client's colours. Keep the **roles**: where the reference used red for danger, the client's alert colour goes there.
- Swap fonts only if the client's brand fonts are mandatory. Otherwise match the reference's type contrast (light lead-in, heavy keyword).
- Rebuild every component in the client's colours. Do not reuse the reference's icons or illustrations.
- Write new on-screen text from the client's script.

## 4. Continuing an existing video in the same look

When part 2 must match part 1 exactly, measure instead of judging by eye.

- **Colour look.** If the raw artwork and the finished video differ in colour, fit a 3x4 colour matrix from flat colour pairs (8 pairs gave an error under 1.5 levels). Apply it after rendering. Do not bake it into the artwork.
- **Vignette.** Measure it and write it as a formula of distance from the frame centre. One video used gain = exp(0.20 r^2 - 1.07 r^4), with r the distance from the centre divided by the half diagonal, on every scene except the wide reveal and the end card.
- **Camera scales.** Record how many canvas units one output pixel covers in each kind of scene (wide, standard, close). New scenes use the same scales.
- **What is permanent and what is overlay.** Compare each scene with the final wide frame. Elements that are gone by the end (year tags, source tags, temporary cards) are overlays and are not part of the canvas.
- **Registration.** To place old content on a new master, match scale and position by fitting large shapes in both, then refine on fine lines. Check by rebuilding frames and comparing with the real ones (a mean difference near 5 levels was accepted).

Worked numbers: `06-case-studies/india-democracy.md`.

## 5. Report

In the delivery note, two lists:

- **Taken from the reference**: caption style, transition types, hook treatment.
- **Added by the editor**: every element, line and effect that was not in the reference or the brief.

## Limits

- A flat layered rebuild of a 3D reference is not a 3D match. Say so before building.
- A reference in another aspect ratio is rebuilt for the target ratio, scene by scene. It is not stretched.
- If the reference contains another brand's artwork, a TV or game character, or a real actor, those parts are never rebuilt.
