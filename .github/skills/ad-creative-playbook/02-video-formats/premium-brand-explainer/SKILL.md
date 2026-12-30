---
name: premium-brand-explainer
description: "Recipe for a premium, client-facing explainer for a technical or B2B brand: a dark brand-colour stage with footage playing in cards, thin elegant type, an AI or recorded voice-over, animated diagrams where footage is thin, upscaled sources, light music and very quiet SFX. Use it for product explainers, process walkthroughs and sales videos of two to three minutes in 16:9."
---

# Premium brand explainer

**Output**: 1920x1080, 30 fps, 2 to 3 minutes, built scene by scene from the client's script.
**Feel**: "ultra premium". The brand's colour fills the screen and the footage plays on top of it in cards. Thin fonts. Calm motion. A client should be impressed.

Built as: a 2 min 36 s laser scanning explainer in 8 scenes for an industrial AI company. Engine: Python (`01-craft/render-pipeline/references/python-engine.md`).

## Inputs

- the client's scene-by-scene script (and any later PDF version: confirm which is final)
- B-roll from the site, screen recordings of the software, close-ups of the workpiece, reference images
- the client's outro clip (the logo is taken from it)
- a chosen voice: an AI voice picked from samples, or a recording

## The stage

| Part | Build |
|---|---|
| Background | near black with a hint of the brand colour, two large soft glows, a faint grid, a vignette, a little noise |
| Palette | accent cyan `rgb(22,172,242)`, ice `rgb(178,216,240)`, white `rgb(244,249,255)`, dim grey-blue `rgb(104,134,164)`, alert red `rgb(255,52,88)`, amber `rgb(255,176,72)`, panel `rgb(7,17,30)` |
| Type | one family in light weights (Montserrat): titles 96 px at weight 200, subtitles 31 px at 300, body 28 px at 300 with 40 px line height, small tracked labels 14 px at 500 |
| Card | rounded corners (28), soft dark shadow, thin glowing accent outline, footage cover-fitted inside |
| Layout | text column from x = 96. Main card 1056x594 at (768, 228). Small labels top left and top right |
| Full-frame shots | allowed for openings and hero moments, with a bottom scrim under the titles |

Swap the palette for each client. Keep the structure.

## Scene types

| Type | Use | Build |
|---|---|---|
| Opening | 0 to 13 s | logo revealed by a light sweep (about 3 s), then full-frame footage with a slow zoom, a thin accent line growing to 72 px, the title and subtitle rising in |
| Explain with footage | most scenes | text column on the left, footage card on the right, captions arriving line by line (0.08 s apart) on the voice |
| Three cards | steps or stages | three smaller cards arriving in order, each tied to a spoken step |
| Software | screen recordings | the recording in a card, cropped to the useful area, with callout labels |
| Diagram | where footage does not exist | animation drawn in code: a scan line sweeping a part, points appearing, a path drawing |
| Close | last scene | summary line, then the outro |

Shots cross-fade over 0.6 s. Every shot carries a slow zoom (1.00 to 1.06, or the reverse).

## Steps

1. **Script to scenes.** One function per scene with its duration. Mark the spoken cue for each on-screen element.
2. **Voice.** Generate the voice line by line, check pronunciation of product names (one acronym needed spelling as letters), time the words.
3. **Grade and prepare footage** into a mezzanine folder. Upscale weak clips. Prepare full-frame sources at 1440p.
4. **Build animations where content is thin.** Prefer drawn diagrams over images from the web. They match the brand and raise no rights questions.
5. **Preview sheets** per scene, then render scene by scene, join, add the mix.
6. **Sound.** Voice first. Proper background music, low. SFX "very light": lower than in consumer ads.
7. **Outro.** The client's outro, or a more premium version with the same content.

## Fix rounds that came back

| Request | Fix |
|---|---|
| A welding close-up was blurry | replace the shot. Do not sharpen |
| Only the front angle of the workpiece is approved | swap the source in the scene data |
| The third card showed the wrong moment | shift the clip's start time |
| The background behind a point cloud flickered | stabilise the background over time |
| "Increase the bitrate, keep 1080p" | CRF 12 and 1440p sources for full-frame shots: 118 MB became 218 MB |

## Decisions the editor made and reported

- built animations instead of using web images
- cropped internal tool names out of screenshots
- made a new outro when the supplied one was not in the session

Report such decisions. None was rejected.

## Open points to raise every time

- Is there real footage of the core process (the actual weld, the actual scan)?
- How are product names and acronyms pronounced?
- Do labels sit on the right part?
- Which script version is final?

## Master prompt

> Edit a premium explainer video for [brand], 1920x1080 at 30 fps, following the attached scene-by-scene script. Make it ultra premium and brand-styled: a full-screen dark background in the brand colour [hex] with a soft glow and a faint grid, footage playing on top in rounded cards, thin elegant type ([font] in light weights), calm eased motion and slow zooms. Use the attached B-roll, screen recordings and reference images. Where footage is missing, draw clean animated diagrams in the brand colours instead of using web images. Enhance low quality clips. Generate the voice-over with [voice], line by line, and time every on-screen line to the voice. Add proper background music, low, and sound effects that are very light. Take the logo from the attached outro and end with that outro. Crop internal tool names and customer names from screenshots. Deliver 1080p, tell me what you built yourself, and list anything you need from me.
