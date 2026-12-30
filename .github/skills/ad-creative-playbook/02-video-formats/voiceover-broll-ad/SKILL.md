---
name: voiceover-broll-ad
description: "Recipe for building a vertical ad from a voice-over (recorded or AI) plus photos, clips and motion graphics: voice clean-up and speed, shot plan with slow zooms, smooth transitions, word-by-word captions with boxed keywords, count-ups and badges, end card and music. Use it when the client supplies a voice note or a script and loose visuals, or when no one appears on camera."
---

# Voice-over and B-roll ad

**Output**: 1080x1920, 30 fps, 30 to 55 s.
**Feel**: smooth, like a designed motion piece. Gentle zooms, eased 0.8 s transitions, no harsh cuts.

Built for: a solar subsidy ad from a recorded Hindi voice-over and 23 photos, and a product ad with an AI voice.

## Steps

### 1. Voice

- Remove silences, then set the speed. 1.15x was accepted. 1.25x was "a little too fast". A 65 s recording became 50.5 s.
- Normalise to about -16 LUFS. Export the processed voice as an MP3 too.
- Transcribe with word times (Hindi: Whisper turbo with language `hi`).
- For an AI voice, generate line by line with set gaps (`speech-and-timing`, section 8).

### 2. Shot plan

- One shot per idea, not per photo. Merge short shots until the average is above 2.5 s. 23 shots became 18.
- Order shots by the script. Mark the event times: hook end, the turn, each number, each step, voice end.
- Every still gets a slow zoom in or out. The next transition continues that direction.
- Not every asset is used. 21 of 23 photos made it.

### 3. Hook (0 to 3 s)

Headline, a stamp that drops with a small shake, alert-colour edges, a small tag. Black and white on the first shot, colour at the turn. Then a slow push in. Keep shake and flash at half strength.

### 4. Captions

System A: white bold sans, word by word, with the key phrase of each sentence in a red box set in Playfair Display Black Italic. Lining figures for prices.

### 5. Graphics on the proof points

| Line | Graphic |
|---|---|
| the amount | a count-up to the figure |
| the extra discount | a rotating badge made from the logo's own shape |
| "free site visit" | step pills and a checklist |
| a benefit with two parts | a panel sliding in from the top with a short label |
| the action | a chat field typing the keyword, or a call button |

### 6. Transitions

- 0.8 s each, starting slowly and stopping slowly (smootherstep).
- Types: zoom through, slide, a circle wipe with a ring in the brand colour, soft dissolve.
- No whip, no shake, no white flash outside the hook.

### 7. End

Either the client's outro (the 3D version, 4.7 s) straight after the voice ends, or an end card in the brand colour with logo, the typed keyword and a button. Total length grows by the outro: 50.5 s became 52.9 s.

### 8. Sound

- Music: score recipe 1. Tension bed under the hook, groove from the turn word, lift on the end card.
- SFX: whoosh, pop, hit, ding. Softer after the first round of feedback.
- Transcribe the final mix to confirm the voice stays clear over the music.

## Timeline for a 50 s offer ad

| Time | Section | Picture | Captions and graphics |
|---|---|---|---|
| 0 to 3 s | hook | first shot in black and white, push in | headline, stamp, tag |
| 3 to 12 s | the news | 3 shots | key phrase boxed |
| 12 to 20 s | the amount | 3 shots | count-up |
| 20 to 28 s | the turn: the brand's extra offer | 3 shots, colour and groove start | badge, panel |
| 28 to 40 s | how it works | 4 shots | step pills, checklist |
| 40 to 48 s | action | phone shot | keyword typing |
| 48 to 53 s | outro | client outro | call button |

## AI voice version

For a 20 s product ad with no one on camera:

- script as short lines (the table in `00-system/ad-copywriting`)
- B-roll changes about every 1 to 2 s on the list lines and holds longer on the long lines
- one segment of pure motion graphics in the middle, to explain the idea the footage cannot show
- the same captions and outro as the talking-head ads of that brand, so the set looks like one family
- end on a slow pan of the product

## Version lessons from one ad

| Version | Change | Lesson |
|---|---|---|
| v1 | first cut at 1.25x, 0.4 s transitions, 23 shots, no music | too fast, too choppy |
| v2 | 1.15x, 0.8 s eased transitions, 18 shots, light original music, softer SFX | the smooth feel was what the client wanted |
| v3 | client's outro rebuilt in 3D and exported as its own clip | reuse the outro across videos |
| v4 | boxed keywords changed to the exact heavy italic the client pointed at | match the exact weight, not just the family. Nothing else was touched |

## Claims

The ad said a subsidy "is about to end". The subsidy amount matched the official scheme. The ending did not have an official source. The client was told, in the delivery note, that the platform may reject such a claim and that its basis should be confirmed first. Every such ad needs this check (`00-system/compliance-and-rights`).

## Master prompt

> Make a vertical ad, 1080x1920 at 30 fps, from the attached voice-over and images. Remove the silences from the voice and set it to 1.15x. Transcribe it and time every word. Plan one shot per idea so shots average more than 2.5 seconds, give every image a slow zoom, and join shots with smooth 0.8 second eased transitions that continue the zoom direction. No whip cuts, shake or white flashes after the hook. Add word-by-word captions in white bold sans, with the key phrase of each sentence in a red box in a heavy italic serif. Open with a 3 second hook: headline, one stamp, a small tag. Show numbers as count-ups. End with [the attached outro / an end card with logo, one action and the contact line]. Add a light original music bed well under the voice, which starts its groove at "[turn word]" and lifts on the end card, and soft sound effects. Use only the claims in the voice-over. Use brand colours [..] and the attached logo. Report what you added, what you left out and what I must verify.
