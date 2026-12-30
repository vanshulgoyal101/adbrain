---
name: ai-presenter-reel
description: "Recipe for a vertical reel built around an AI-generated (or plainly shot) presenter: generating the presenter clip, upscaling it, and editing in one of two styles, either graphics around an always-visible speaker or full-screen motion graphics with the presenter for a quarter of the time. Use it when a client wants a face-led brand intro, an explainer or a safety message without a shoot."
---

# AI presenter reel

No camera. A script, a generated presenter, and an edit. Two edit styles were built.

| Style | Presenter on screen | Feel | Built as |
|---|---|---|---|
| **A. Graphics around the speaker** | the whole time | modern creator intro | 1080x1920 at 60 fps, 31.6 s, later 4K |
| **B. Full-screen motion graphics** | about 28 percent | fast explainer reel | 1080x1920 at 24 fps, 26.9 s |

## Before the edit: make the presenter

1. **Script**: 70 to 85 words for 30 s. Order: who, what, proof, who it helps, one line to remember. Use lists and say numbers.
2. **Prompts**: image prompt and video prompt (`00-system/generative-asset-prompts`).
3. **Character image**: full body, seated, plain seamless background, empty space above the head, 9:16.
4. **Talking clip**: the character speaks the script word for word. Locked camera, one take, no captions, no music.
5. The clip comes back small (480x848 at 24 fps on one job). Keep its frame rate.

## Style A: graphics around the speaker

**Idea**: the speaker stays visible. Graphics sit above or beside and never cover the face. The speaker is resized and moved for almost every phrase.

Steps:

1. Transcribe and time every word. Every graphic appears on the exact word it belongs to.
2. Rebuild the background as a clean plate, so the speaker can be scaled and shifted with no seam (`footage-prep`, section 5).
3. Plan a framing per phrase: smaller and lower when graphics sit on top, shifted right when text sits on the left. Ease every move.
4. Text per phrase: a small italic lead-in and one big bold keyword, from the speech (caption system C).
5. Graphics from the "what is said, what to show" table in `graphics-components`: name card and role pill, the real logo, service tiles, counters in accent pills, cards playing real work clips, tabs for formats, a client logo wall, a simple network and rising chart, a call-to-action pill, a 2 s end card.
6. Brand from the client's website: colours, fonts, logo, work clips, client logos. Only work that is on the site. One build used 7 work clips, 3 designs and 8 client logos.
7. Motion: everything enters with a soft blur, a fade and a slight rise, and leaves the same way. Cards pop with a small overshoot.
8. Sound: a light upbeat bed at 100 BPM with key moments on the beat, rising on the end card. Soft SFX: whooshes on camera moves, pops on cards, ticks on counters, chimes on key words.
9. Quality: upscale and restore the face, keep the original colours. 4K comes last.

## Style B: full-screen motion graphics

**Idea**: the presenter opens, punches in on key lines and closes. Everything else is full-screen B-roll made of motion graphics, in the style of a reference.

Steps:

1. Study the reference and write its style sheet (`reference-style-matching`). Keep its type and motion. Change the colours to suit the topic.
2. Trim pauses only a little, leaving 0.4 to 0.57 s, and plan the B-roll so **every trim sits under B-roll**. No jump cut is ever visible on the presenter.
3. Upscale only the presenter frames that reach the screen: SPAN x4, then down to 1080x1920, face restored with GFPGAN at 80 percent.
4. Build each B-roll scene as HTML and SVG, rendered with 4 to 8 sub-frame samples for real motion blur.
5. Captions: one short phrase at the top, words blurring in, key word in a condensed heavy face (system E).
6. Finish with light film grain. Encode at CRF 17.
7. Sound: a light techno bed at 120 BPM that thins under the presenter and breaks on the key warning word. About 40 soft SFX tied to the animations.

Timeline of the finished reel:

| Time | Shot | Content |
|---|---|---|
| 0.00 to 1.00 | presenter | first words of the hook |
| 1.00 to 4.08 | B-roll | the threat shown: balance drains, counter reads zero |
| 4.08 to 6.50 | presenter, punch in | the key term is named |
| 6.50 to 9.58 | B-roll | what it is: an object metaphor (chips become a key) |
| 9.58 to 12.63 | B-roll | a number shown as a grid that grows |
| 12.63 to 13.79 | presenter, zoom punch on "Never" | the warning |
| 13.79 to 20.04 | three B-roll scenes | three things not to do, each with a red X or a stamp. One scene flips to a light background |
| 20.04 to 24.08 | B-roll | three things to do, chips lighting up |
| 24.08 to 26.88 | presenter, slow push in | the closing line |

Pattern: presenter for the claim, graphics for the explanation, presenter for the warning and the close.

## Colours for style B

Background navy black `#05060A` with a blue-grey top light. Silver gradients for neutral objects. One accent per idea: gold `#F6AE2D` for the valuable thing, red `#FF4638` for danger, mint `#3BE3A8` for the safe steps.

## Pitfalls

- Sample secrets, codes or account details shown on screen are placeholders.
- No logo or end card existed on one reel because none was supplied. Ask for one.
- More presenter screen time means more frames to upscale, at about 4 s each.
- Generated presenters can carry the generator's mark in a corner. Do not place captions over it, and do not remove provenance marks.
- The first cut is usually usable. Finish with short follow-ups: music and SFX first, 4K last.
- Set the platform's AI label when the ad runs (`00-system/compliance-and-rights`).

## Master prompt (style A)

> Edit the attached talking-head video into a finished vertical brand video. Output 1080x1920 at 60 fps and keep the original voice.
>
> STYLE: A talking head on a plain background with motion graphics around the speaker, like a modern creator intro reel. The speaker stays visible the whole time. Graphics sit above or beside the speaker and never cover the face.
> SYNC: Transcribe the speech and find the timing of every word. Every graphic must appear on the exact word it belongs to.
> FRAMING: Extend the background so you can resize and move the speaker. Change the framing for almost every phrase: smaller and lower when graphics sit on top, shifted to the right when text sits on the left. Ease every move. There must be no visible seams.
> TEXT: For each phrase, show a small italic lead-in line and one big bold keyword. Use the words from the speech. Do not add any claim the speaker does not say.
> GRAPHICS, MATCHED TO WHAT IS SAID: the name: a big name, a small portrait card and a role pill. The brand name: the real logo. A list of services: one icon tile per item, appearing on each word. Numbers: counters that roll up, inside accent pills. "Videos" or "content": cards that play my real work clips. Formats: tabs with a matching visual for each. "Clients": a wall of my client logos. "Audience" and "grow": a simple network and a rising chart, with no made-up numbers. The last line: a call-to-action pill, then a 2 second end card with my logo and tagline.
> BRAND: Take the colours, fonts, logo, work clips and client logos from my website: [link]. Use only work that is on the site. No stock footage and no invented statistics.
> MOTION: Everything enters with a soft blur, a fade and a slight rise, and leaves the same way. Cards pop in with a small overshoot. Smooth, never jumpy.
> SOUND: A light, upbeat music bed that stays well under the voice and rises on the end card. Soft SFX on the graphics. The voice always comes first.
> QUALITY: Upscale the footage cleanly and keep the original colours. Check frames from every scene and fix any clipped or overlapping text.
> DELIVER: One MP4. Tell me the length, the resolution, what you used from my site and anything you could not do.

## Before choosing this format

A synthetic presenter is a synthetic performer. Research shows many viewers reject them, and several places now require a visible notice (`00-system/effectiveness-evidence` section 4, `00-system/compliance-and-rights` section 4). Prefer a real person (`creator-style-ad`, `talking-head-ad`). If a synthetic presenter is used, label it on screen, never present it as a customer or expert, and set `synthetic_person` in the manifest.
