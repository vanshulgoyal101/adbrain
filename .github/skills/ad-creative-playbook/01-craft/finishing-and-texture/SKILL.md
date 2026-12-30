---
name: finishing-and-texture
description: "How to give generated, rendered or over-clean footage and images the texture of something photographed or hand-made: the finishing order (select, upscale, neutralise, match grade, soften, grain, light imperfections, real sound), house starting values, a tested ffmpeg script, handmade and print textures, and how to match generated shots to real ones. Use it on every generated shot, on code-rendered graphics that look sterile, and whenever a viewer might say the work looks like AI."
---

# Finishing and texture

Raw generated footage is too sharp, too clean and too evenly lit. Real cameras add softness, noise, small movement and a colour response. Real rooms add sound. Finishing puts those back.

Finishing cannot save a bad take. Remove takes with reject-list faults first (`generative-video-craft`).

## Order of work

Practitioner guides agree on this order, and it matches how film is finished:

1. **Select** the clean seconds of each take.
2. **Upscale** the raw clip if needed, before any colour work.
3. **Neutralise**: correct exposure and white balance to a plain base.
4. **Match grade**: bring every shot to the look bible and to its neighbours. Skin and product colours first.
5. **Soften** slightly, to remove the digital edge.
6. **Grain** last, over everything, so all shots share one texture.
7. **Small imperfections** where the concept wants them: gentle camera weave, vignette, bloom on highlights, a light leak, dust.
8. **Sound**: room tone and object sounds under every shot (`sound-design`).

Grain goes on after scaling and grading. Grain added before a resize turns to mush.

## Starting values

House starting points. Adjust by eye on a phone screen. If a viewer notices the effect, it is too strong.

| Step | Start with | Notes |
|---|---|---|
| soften | Gaussian blur sigma 0.4 to 0.8 at 1080 wide | less for graphics, more for waxy skin |
| grain | luma noise strength 6 to 10 in ffmpeg, temporal | practitioners quote 2 to 3 percent in an editor, or an overlay at 20 to 40 percent |
| saturation | 0.92 to 0.96 | generated colour is usually too rich |
| contrast | 1.02 to 1.05 with slightly lifted blacks | avoid crushed shadows |
| vignette | very light | never a visible dark ring |
| camera weave | 2 to 4 pixels of slow drift | for locked-off generated shots only |
| frame rate | 24 or 25 for a film feel, 30 for native phone feel | pick one per ad |

## The script

`scripts/finish_film_look.sh IN OUT [--soft 0.6] [--grain 8] [--sat 0.94] [--contrast 1.03] [--vignette] [--weave 3] [--fps 24]`

It applies soften, colour trim, optional vignette, optional weave, then grain, and writes H.264 with the audio copied. It works on images too. Tested on synthetic clips only. Judge the result by eye on real footage.

Check grain survives delivery: platforms recompress heavily. Export a test, upload as a draft or view the platform's preview, and look on a phone. Too little grain disappears and banding returns. Too much turns into blocky noise.

## Matching generated shots to real ones

- Match black level, white level and white balance first, using a neutral object in each shot.
- Match sharpness: soften the sharper shot. Do not sharpen the softer one.
- Match noise: one grain layer over the whole edit hides differences.
- Match motion blur: fast motion with no blur looks synthetic. Add a little directional blur if needed.
- Match depth: if the real shots have shallow focus, generated ones need it too.
- Put a real shot before and after a generated one where possible.

## Handmade and print textures

For handmade, collage and print looks (`00-system/art-direction`):

- **Paper**: multiply a scanned paper texture at 10 to 25 percent. Shift it every two or three frames so it boils.
- **On twos**: hold each drawing for two frames (12 new images a second). Motion gets a hand-made step.
- **Line wobble**: redraw outlines with a small random offset every few frames.
- **Cut-outs**: a 2 to 4 pixel white or torn edge and a soft drop shadow that moves a little.
- **Print**: halftone dots in shadows, slight misregistration of one colour channel by 1 to 2 pixels, ink that does not fill evenly.
- **Tape, staples, pencil marks, stamps**: real scans, used sparingly.
- **Screen and lens**: for retro looks, scanlines, soft chroma bleed and a slight curve. Use only when the concept asks.

Scan or photograph real textures once and keep a library. Real texture has variety that generated texture lacks.

## Finishing for code-rendered graphics

Motion graphics made in code are perfectly sharp and perfectly still. To give them life:

- add fine grain over the whole frame
- let backgrounds breathe: a slow gradient shift or drifting particles
- give objects soft contact shadows and a small bounce when they land
- add camera moves with ease, never linear
- avoid pure black and pure white. Use near-black and warm white
- allow tiny irregularities: uneven spacing, a hand-drawn underline, a sticker placed at two degrees

## What not to do

- Do not use finishing to hide a wrong hand or a melting face. Cut the shot.
- Do not stack many effects. Soften, grain and grade cover most needs.
- Do not copy a named film or brand look so closely that it is recognisable.
- Do not remove provenance marks or metadata from generated files.

## Sources

- https://invideo.io/blog/ai-video-post-production-pipeline/
- https://invideo.io/faq/does-adding-film-grain-and-blur-to-ai-generated-video/
- https://www.mindstudio.ai/blog/how-to-prompt-ai-video-cinematic-look/
- https://dreamina.capcut.com/ai-video/make-ai-video-look-filmed

These are vendor and practitioner guides. The ffmpeg values are house starting points.
