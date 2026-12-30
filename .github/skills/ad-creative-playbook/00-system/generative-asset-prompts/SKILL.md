---
name: generative-asset-prompts
description: "How to prompt AI image, video, voice and music generators for ad assets, how to keep a character consistent, and how to check what comes back. Use it when footage, a presenter, B-roll, a background, a voice-over or a music bed has to be generated, or when writing prompts for another AI tool to produce part of an ad."
---

# Generative asset prompts

Generators make raw material. The edit makes the ad. Hold that line and most problems disappear.

This skill holds the ground rules and the prompt patterns used on finished jobs. For the deeper craft, read:

- `01-craft/generative-video-craft`: shot lists, start frames, motion prompts, take ratios, the reject list
- `01-craft/generative-image-craft`: real product on a generated plate, photographer-style prompts, selection
- `01-craft/finishing-and-texture`: making generated material feel photographed or hand-made
- `00-system/frontier-watch/references/model-landscape.md`: which models exist, with a date
- `00-system/effectiveness-evidence`, section 4: why AI must stay invisible or be the point of the idea

## Ground rules

1. **Never generate text, logos, prices or numbers.** They come out wrong. Add them in the edit as real type and real logo files.
2. **Never generate the product.** Use the client's real product photos and footage. Generate the surroundings: a setting, hands, a mood shot.
3. **Leave room.** Ask for empty space where captions and graphics will sit.
4. **One continuous clip.** No cuts, no captions, no music inside generated video. Cuts, captions and music are edit decisions.
5. **Flag everything.** Each generated asset is stored with `ai_generated: true`, the tool, the prompt and the date. The flag decides the platform label later.
6. **No real person's likeness without written consent.** No celebrities, no competitor staff, no copyrighted characters, no brand logos of others.

## Prompt anatomy

Write prompts in this order. Models weight the start most.

`[subject and action] + [setting] + [framing and camera] + [light] + [style] + [aspect ratio] + [constraints]`

Keep one **style block** per job and paste it into every prompt, so assets match:

> Soft even studio light, plain seamless light grey background, natural skin, 35 mm lens look, realistic photo, no text, no logos, no watermark.

## Presenter image (the look of an AI presenter)

Input: one clear photo of the person, with their consent.

> A realistic full-body studio photo of the character, based on the attached photo. He sits on a chair and faces the camera. Plain, seamless, light background. Soft, even light. Vertical 9:16. His whole body and the chair are in frame, with empty space above the head. No text and no logos.

Why each part matters:

| Part | Reason |
|---|---|
| Plain seamless background | the editor rebuilds the background as a clean plate, so the speaker can be resized and moved with no visible edge |
| Full body, chair in frame | room to scale the speaker down when graphics sit on top |
| Empty space above the head | the caption area |
| Locked, even light | no flicker when frames are upscaled |

## Talking video

> The same character, in the same studio, speaks this script word for word in a warm and confident tone, with natural hand gestures. Locked camera, one continuous shot, no cuts, no captions, no on-screen text, no music. Script: [paste script]

- If the tool limits clip length, use its extend feature so the full script is one take.
- Expect low resolution (480x848 at 24 fps came back on one job). The upscale and face restore path is in `01-craft/footage-prep`.
- Keep the source frame rate. Do not convert 24 fps footage to 30.

To get both prompts written for a script, give a chat model this:

> Here is my 30 second script: [script]. I want to make a talking-head video with an AI character. I have attached a photo for the character's look. Write two prompts. PROMPT 1, IMAGE: [the presenter image prompt above]. PROMPT 2, VIDEO: [the talking video prompt above].

## B-roll clips

> [Who or what] [doing what], [where], [shot size: wide, medium, close], [camera: locked, slow push in, slow pan left], [light], [style block], 9:16 vertical, 4 seconds, no text, no logos.

- Ask for 4 to 6 second clips. An edit uses 1.5 to 3 seconds of each.
- Slow, simple camera moves only. Fast moves smear and flicker.
- For a montage, vary the person, the place and the shot size. One client asked for a mix of different people, not the same person again and again.

## Still images for posts and backgrounds

> [Subject], [composition with empty area: "subject on the right third, left two thirds empty"], [light], [style], [ratio 4:5 or 9:16 or 1:1], no text, no logos, no watermark.

For brand graphics, textures and simple illustrations, drawing them in code (SVG, CSS, canvas) gives exact brand colours and clean edges. All textures and illustrations on one poster set were drawn this way, with no stock and no third-party images.

## Voice

- Pick the voice with the client from samples. A US female voice (Kokoro, voice `af_heart`) was chosen for a technical explainer.
- Generate **one line per call** and place the lines on the timeline with set gaps (0.16 s inside a list, 0.30 to 0.36 s between ideas). This gives exact control of pace.
- Write numbers and letters the way they must be said. "PnC" came out wrong until written as "P N C".
- **Transcribe the generated voice back** and compare with the script. Fix any line that differs.
- Get a start time for every word from the transcription. Captions and graphics hang on those times.
- Normalise to about -16 LUFS.

## Music

If music is generated, give a spec, not a mood word:

> Instrumental, no vocals, [BPM], [key], [genre in three words]. Instruments: [list]. Arrangement: 0 to 3 s tension bed with no drums; 3 s the groove starts; [time] a short break on the word "[word]"; [time] brighter and fuller for the solution section; final 3 s rises and ends on one clean hit with a 2 s tail. Original, not in the style of any named artist or song.

Tempos used on finished jobs: 100 BPM for warm brand pieces and an industrial tour, 120 BPM for techno and fast recaps, 145 BPM for a short high-energy promo. At 30 fps, 100 BPM is 18 frames a beat and 72 frames a bar, and 120 BPM is 15 frames a beat, so cuts land on whole frames.

Full recipes and the mix: `01-craft/music-and-sfx`.

## Picking from a batch

Generate three or four of each asset and score them. Reject on any of these:

- hands, teeth or eyes that look wrong, at full size, not thumbnail size
- letters or logo-like shapes anywhere in the frame
- a product that does not match the real one
- flicker or shape changes between frames (step through frame by frame)
- a face that drifts away from the reference
- a tool watermark sitting where a caption must go

Run `scripts/shot_quality.py` on generated clips, the same as on filmed ones.

## Honest limits to tell the client

- Detail added by an upscaler is made by AI. It is not camera detail.
- A code-based editor does not create photoreal footage. It composites, animates and grades what it is given.
- Generated people can read as fake on a big screen. Check the first cut on a phone and on a desktop.
