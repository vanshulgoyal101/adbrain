---
name: code-driven-ad-video
description: "Use this skill when an ad, mockup or brand film must be made without reachable image or video generators (sandboxed agents, blocked sites, no API key), when every frame must be re-renderable exactly after a client note, or when someone asks for a stop-motion, clay, 3D or motion-graphics ad \"made in code\" with Blender `bpy`, headless Chrome or Python compositing."
---

<!-- Generated from vanshulgoyal101/skills@a0faeb3 skills/code-driven-ad-video.md; edit upstream, then re-run scripts/sync-own-skills.mjs. -->

# Code-Driven Ad Video

## Trigger

Use this skill when an ad, mockup or brand film must be made without reachable image or video generators (sandboxed agents, blocked sites, no API key), when every frame must be re-renderable exactly after a client note, or when someone asks for a stop-motion, clay, 3D or motion-graphics ad "made in code" with Blender `bpy`, headless Chrome or Python compositing.

## Invariant

One timing table drives picture, letters and sound, so they cannot drift. No long render starts before stills of the busiest moments have been looked at. Every delivered file has been measured (container, codec, ratio, frame rate, loudness, pacing) and a person has listened to it.

## Failure pattern

- **Render before looking.** A 20–55 minute CPU render reveals framing, oversized text, odd mouths or a pinched prop that one still would have shown.
- **Full-frame Cycles for a mostly static scene.** Render time scales with pixels and samples, not with what moved.
- **Binary drift in the venv.** Newer numpy/scipy stopped a Blender render partway; installing OpenCV in the same venv broke numpy imports.
- **Blender collections are not Python lists.** `mesh.vertices[::41]` raises `TypeError: slice indices must be integers`.
- **Edge smear on push-ins.** `BORDER_REPLICATE` in a warp drags edge pixels into streaks.
- **Slow opening.** Story-led films spend the first second establishing; the pacing check fails the first-change and first-cut targets.
- **Unheard audio.** An AI editor cannot hear; numbers alone pass a mix that sounds wrong.

## Recommended method

1. Write the beat table in seconds first. Acting, letter pop-ins, camera shots and every sound effect read from it.
2. Choose the engine: Blender `bpy` (Python 3.11, numpy 1.26.4, scipy below 1.14) for tactile 3D; a seekable HTML page filmed by headless Chrome (`window.seek(t)`, one transform per element, render at final size) for type and motion graphics; OpenCV and Pillow for compositing over footage.
3. Render stills of 4–6 key moments at low samples, assemble a contact sheet and look at it. Then a quarter-size animatic. Then final frames.
4. Cut render cost: animate on twos (12 fps drawings, 24 fps output), render only changed screen regions with `use_border` + crop pasted through a feathered mask (full frame whenever the camera moves), split frame ranges across processes, write frames atomically (`.t` then rename).
5. Synthesise or license sound on the same clock. Normalise with `loudnorm=I=-15:TP=-1.5`; for voice ads keep the voice near −16 LUFS and music far under it.
6. Post: per-shot push-in, cycled grain, any required label, `BORDER_REFLECT`, then `libx264 -crf 17 -pix_fmt yuv420p`, bt709 tags, AAC 48 kHz, `+faststart`.
7. Keep the source, mix and font list with the deliverable and version files `_v1`, `_v2`; never overwrite a delivered file.

The working example, commands and settings are in [templates/code-driven-ad-video](README.md). The wider production standard (concepts, quality gate, platform specs, delivery) is [ad-creative-production](../ad-creative-production/SKILL.md).

## Discriminating checks

- `ffprobe` shows the target size, constant frame rate, `yuv420p`, H.264 and AAC 48 kHz.
- `ffmpeg -i out.mp4 -af ebur128 -f null -` reports integrated loudness and true peak within target.
- A pacing report gives the first clear change at or under 1.0 s and a cut or pattern break inside the first 3 s for a feed ad.
- After copying a deliverable anywhere, compare stream checksums (`ffmpeg -i f.mp4 -map 0 -f streamhash -`), not file bytes: a remux can change container bytes while the streams are identical.
- A contact sheet of frames from every shot of the final file, not of the working frames.
- A person listens on a phone speaker before the file goes out.

## Common traps

- Trusting a render that "finished" without checking every frame exists and the last frame index matches the plan.
- Upscaling a small render instead of rendering at the target size; type and edges soften.
- Choosing a view transform without comparing stills; AgX looked flat for saturated clay where Khronos PBR Neutral did not.
- Putting the brand's real logo or packaging into a speculative piece; use type, colour and product truth instead.
- Letting a long story beat open the ad; move the most surprising image to frame 1.

## Evidence

Distilled from an 18.25 s clay-style prospect film rendered on a 4-core CPU-only sandbox with Blender 4.5 `bpy`, synthesised audio and an OpenCV post pass: −14.6 LUFS, −1.5 dBTP, all Reels export checks passed, pacing warnings recorded. Failures and fixes are in [procedural-ad-render-pipeline](https://github.com/vanshulgoyal101/skills/blob/a0faeb3724885a8b5374bc41cd7ec4c228178e9e/incidents/procedural-ad-render-pipeline.md). Related: [visual-motion-constraints](https://github.com/vanshulgoyal101/skills/blob/a0faeb3724885a8b5374bc41cd7ec4c228178e9e/skills/visual-motion-constraints.md), [validated-multimodal-generation](../validated-multimodal-generation/SKILL.md), [verification-gates](../verification-gates/SKILL.md).
