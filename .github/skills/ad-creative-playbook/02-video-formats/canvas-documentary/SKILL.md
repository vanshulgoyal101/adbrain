---
name: canvas-documentary
description: "Recipe for a long explainer built on one giant illustrated canvas that a camera flies over with no cuts: canvas zones with meaning, a strict component kit, whip-and-hold camera moves, elements arriving on the spoken word, and the technical steps to keep vector art sharp at any zoom and to continue a series in exactly the same look. Use it for documentary-style explainers of 5 to 20 minutes, timelines, \"how the system works\" videos and multi-part series."
---

# Canvas documentary

**Idea**: the whole video is one picture. Every graphic lives somewhere on it. The camera moves from place to place, and at the end pulls back to show the whole thing. The layout itself carries the argument.

Built from: a 14 min 08 s, 4K, 30 fps explainer analysed frame by frame, its stage rebuilt as a vector master so a second part can continue on it. Exact numbers: `06-case-studies/india-democracy.md`.

## 1. Design the canvas as a metaphor

Pick one object whose parts map to the story. In the source video the canvas is a top-down stadium:

| Zone | Carries |
|---|---|
| The centre strip | the thesis sentence |
| The field | "how the system works" explainers: trees, flow diagrams, tables |
| The boundary ring | the names of the time periods |
| The track around the field, cut into segments | the timeline: each segment holds one period's story |
| The stands and background | atmosphere only |

Rules:

- One zone, one kind of content. A time jump is a slide along the timeline. An explanation is a jump to the field.
- Leave empty zones for later parts. Tease them near the end.
- The pull-back reveal is the payoff. Save it for the last minute.
- Decide what is permanent (stays on the canvas) and what is overlay (pops up and leaves: period tags, source tags, temporary cards).

## 2. The component kit

Flat vector, no gradients inside elements, no grain. One kit, used everywhere.

| Component | Build |
|---|---|
| Label | sharp rectangle, thin dark border (about 3 px at 1080p), hard dark shadow offset down and right (about 6 px), no blur, text centred |
| Label colours | orange with dark text: headline or date of a beat. Dark with white text: a plain fact. Cream with dark text: explanation and quotes. Blue with white text: a key event. Teal with dark text: the consequence |
| Period tag | orange box, heavy type, fixed at top centre of the frame as an overlay (bottom centre in tilted views) |
| Photo card | photo with a cream frame, dark border, hard shadow, sometimes tilted a few degrees. Black and white photos stay black and white |
| Name strip | small orange strip in capitals, tilted about -3 degrees, overlapping the photo's bottom left corner |
| Stamp | capitals, rounded outline, cream fill, text in orange-red or teal, tilted -3 to -6 degrees, slightly worn. Verdicts only |
| Panel card | a sheet with a coloured header bar holding a vertical stack of labels. For tilted 3D scenes |
| Sign plate | a large plate on a pole, as a section header inside diagrams |
| Browser card | a web page in a window that scrolls inside the card, key phrase highlighted, credit line in the corner |
| Excerpt card | white card with book or article text in its own serif |
| Icons | flat, dark outline, cream and orange fills |
| Connectors | dashed lines in the hook, solid tree lines, thin arrows in diagrams |
| Marks | a hand-drawn ellipse to circle a word; a grey strike with an orange X to cancel a label |
| Counter | a small caption over a big number that counts up |
| Sources tag | small tag at bottom left whenever third-party material is on screen |

Type: one heavy sans for all labels (Montserrat Black), a DIN-style bold for the thesis and the period names, a light wide-spaced mono only on black title cards. Sentence case for statements, capitals for names, headers, stamps and verdicts. On-screen text is a 2 to 8 word paraphrase, never a subtitle.

## 3. Motion

- **Camera**: whip moves of 0.6 to 0.8 s with motion blur and ease, then a still hold of 3 to 40 s while elements build.
- **Elements** arrive one at a time on the spoken word: fade, blur and a small scale over about 0.3 s. They stay and pile up. Finished sections remain visible at the frame edge.
- **Pace**: about one new element every 3 to 4 s.
- Highlighter bars wipe left to right. Stamps land hard. The X strike draws on. A label swapped in place cross-blurs.
- **Emphasis**: tilt into a 3D perspective.
- **Real cuts** only into and out of black title cards.
- **Reveal**: fade the last panel, then about 5.5 s of rotate plus pull back.
- A dark vignette on every working scene, off on the reveal and the end card.

## 4. Structure

| Part | Content |
|---|---|
| Cold open (0 to 1:45) | the thesis, questioned. A first explainer. A whip to the first period |
| Title sequence (about 12 s) | three black cards of about 4 s each |
| Chapters | period by period along the timeline, with jumps to the field for each "how it works" |
| Tease | the camera slides past the empty later periods while questions appear |
| Reveal | pull back to the full canvas |
| End cards | one question for the next part, then "stay tuned" |

Voice-over pace in the source: about 135 words a minute.

## 5. Building the stage so it never pixelates

1. Get the canvas as vector art. Convert an Illustrator or PDF file to SVG (`pdftocairo -svg`). Render with headless Chrome. One PDF renderer failed at high zoom because of a gradient size limit.
2. Find raster parts inside the vector file and replace them with vector shapes. Sixty-three small blurry images were replaced by one template fitted to each position.
3. Add the world background (colour and dot grid) as part of the canvas, far beyond the artboard, so it scales and moves with the camera.
4. Camera: wrap the whole canvas in one group and set its transform to the view matrix. The output size is the viewBox.
5. Apply the colour look to the rendered frame, then composite content, then the vignette.
6. Speed: turn masked groups into plain images, render big views in tiles of about 2400 px, give screenshots a long timeout.

## 6. Continuing a series in the same look

1. Analyse the first part frame by frame and write the style sheet (`01-craft/reference-style-matching`).
2. Measure, do not eyeball: colour look matrix, vignette formula, camera scales, dot grid, component colours.
3. Place the finished blocks of part 1 on the new master: cut each from the last hold frame of its scene (vignette removed), register the scene to the master, keep only what is still there in the final wide frame.
4. Check by rebuilding frames and comparing with the real ones.
5. Know the limit: the stage is vector and stays sharp at any zoom. Blocks cut from the old video are only as sharp as the old video showed them, unless the original assets arrive.
6. Start part 2 on the exact frame where part 1 ended.

## 7. What to ask for before editing a new part

- the voice-over and script
- music and SFX from the earlier part, or stems
- the font files, the logo, the icon set
- B-roll, photos and screenshots for each beat, with a source list
- the export spec

## Pitfalls

- Colours read from a compressed stream are approximate. Re-measure from the file.
- Text baked into the canvas art may differ from the video (a lower-case word in the art, capitals in the film). Hide the art's text and place the correct lettering.
- An element sitting across two zones (a block that straddles two periods) limits where the next part can start. Find these before planning.
