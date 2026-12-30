---
name: talking-head-ad
description: "Recipe for turning a video of a person talking to camera (or a short acted scene) into a finished vertical ad: best-take selection, pause trims hidden by punch-ins and B-roll, word-synced captions, a 3 second hook, light graphics, logo, outro, music and SFX. Use it for founder videos, creator-style product ads, UGC ads and dialogue ads meant for Reels, TikTok or Shorts."
---

# Talking-head ad

**Output**: 1080x1920, 30 fps (or the source's rate), 20 to 45 s, H.264 with AAC.
**Brief in one line**: simple and professional, not over-edited. Cut the pauses, sync the captions, show B-roll where the speaker looks away, open with a strong 3 second hook, close with an outro.

Built for: three rope-flow product ads from three talking videos, a studio's own Meta ad, and a re-edit of a two-person dialogue ad.

## Inputs

- the talking video (phone footage is usually HDR)
- B-roll: product in use, different people, places
- logo, outro clip or brand kit
- optional: a reference for caption style

## Steps

1. **Probe and convert.** HDR to SDR with the tone map chain. Extract frames at 30 fps (`footage-prep`).
2. **Transcribe** with word times (`speech-and-timing`).
3. **Pick the take.** Read the transcript, choose the cleanest run of the message. One ad used only 21.8 s to 40.05 s of its source.
4. **Build the keep list.** Trim pauses to about 0.5 s (0.2 s for a tight dialogue). Give each kept range a zoom value so every cut reads as a punch-in: 1.00, 1.08, 1.00, 1.10, and so on.
5. **Plan B-roll** as data: start, end, clip, frame offset.
   - over the hook, to show the activity at once
   - wherever the speaker looks away from the lens
   - over any cut that a punch-in cannot hide
   - a mix of different people, never one person repeated
   - full screen by default. Split screen or a grid for "lessons" or "many people" moments
6. **Captions.** System D for product ads, system B (small, 30 percent up from the bottom) for scenes with people. List words become big single-word captions. Details: `captions-and-type`.
7. **Hook.** The first line plus motion from frame 1. For a dialogue ad: tag, headline and a stamp above the scene, with the people fully visible.
8. **Graphics**, lightly: tags for objections ("Costly?" then "Loan available"), a checklist where there is dead air, a badge for the discount, a photo card when only a still exists.
9. **Logo** high in a corner, fixed, from the first frame to the outro.
10. **Outro.** The client's outro, or logo drawn on, offer line, one action. 2 to 5 s.
11. **Sound.** Voice at -16 LUFS, a light bed (score recipe 2), soft SFX on graphics.
12. **Check** and deliver (`qa-and-delivery`).

## The ad as data

```json
{
  "v": 1, "fps": 30, "size": [1080, 1920],
  "keep": [[21.80, 25.82, 1.00], [26.10, 27.14, 1.08], [27.66, 28.90, 1.00], [29.40, 33.45, 1.10]],
  "words": "21.70:What 22.10:if 22.26:I 22.42:tell 22.66:you ...",
  "broll": [
    {"a": 0.00, "b": 1.98, "clip": "j8855", "n": 130, "o": 10},
    {"a": 1.98, "b": 3.36, "clip": "p1628", "n": 150, "o": 30},
    {"a": 6.80, "b": 8.68, "mg": "loop"}
  ],
  "caps": [
    {"w": ["Mobility"], "t": [30.96], "big": 1, "hl": [0], "end": 31.96},
    {"w": ["Coordination"], "t": [32.00], "big": 1, "hl": [0], "end": 32.92}
  ],
  "offer": "Ropes from ₹1,499. Free shipping across India.",
  "outro": {"logo_anim": "lg/", "frames": 58}
}
```

`keep` is in source seconds with a zoom per range. `broll` times are output seconds. `mg` marks a motion graphics segment instead of a clip. `big` and `hl` mark large captions and highlighted words.

## Timeline for a 20 to 30 s product ad

| Time | Picture | Text |
|---|---|---|
| 0 to 3 s | B-roll montage, 2 or 3 fast clips of different people | hook line, word-synced |
| 3 to 5 s | speaker, direct to camera | "This is [product]." |
| 5 to 12 s | speaker with punch-ins, B-roll on the benefits | big single-word captions for each benefit |
| 12 to 17 s | B-roll of the product in use, slow pan | proof or "all you need is..." |
| 17 to 20 s | speaker | action line |
| last 3 to 5 s | outro | logo, offer, action |

## Dialogue or acted scene

- Captions smaller and lower, so eyes stay on the people.
- Hook text sits above the scene. Add the brand's logo as a fixed overlay, not one that moves with the zoom.
- If the source has music baked in, separate voice and music before cutting pauses, and lay the music back as one piece.
- Cut dead air. A 4 s music-only gap became 1 s with a checklist over it.
- Replace harsh white-flash cuts with soft dissolves.
- Still photos from the client go into a small card with the logo, at the moment the brand is named. Do not use them as full-frame shots between moving shots.
- One such re-edit went from 52 s to 42 s.

## Pitfalls

- HDR footage edited without conversion looks wrong on every phone.
- A cut with the same zoom on both sides is a visible jump.
- Captions placed 30 percent from the bottom sit under the Reels interface. Preview on a phone.
- Price and shipping lines must be confirmed before the ad runs.
- If a person in the B-roll has to go, change the plan entry and rebuild only those chunks.

## Master prompt

> Edit the attached talking video into a vertical ad, 1080x1920 at 30 fps, [length] seconds, for [platform]. Keep it simple and professional, not over-edited. Transcribe the speech and time every word. Cut the pauses to about half a second and hide each cut with a small punch-in or with B-roll. Add word-synced captions in [font], with list words shown as large single words. Use the attached B-roll where the speaker looks away and over the first 3 seconds, with a mix of different people. Open with a strong 3 second hook using the speaker's own first line. Put the logo high in a corner. End with [outro: logo, offer line, action]. Add a light music bed well under the voice and soft sound effects on the graphics. Keep text inside the Reels safe zone. Do not add any claim the speaker does not make. Before sending, check frames from every scene, measure the audio levels, and tell me what you added and what I must check.
