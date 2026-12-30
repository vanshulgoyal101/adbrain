---
name: audio-ad
description: "Recipe for audio-only ads for Spotify and similar platforms: script structure and word counts, voice generation line by line, music bed and sparse SFX, mastering to the loudness target, export format, companion image and checks. Use it for 15 and 30 second audio spots, podcast-style ads, radio-style messages, or when turning a video ad into an audio ad."
---

# Audio ad

No picture. The words do everything, so the script is the product.

The craft here comes from the voice, music and mixing work on the video jobs. The platform figures are Spotify's own, checked on 25 Dec 2026 (`05-platform-specs/other-platforms.md`).

## Spec

| Item | Value |
|---|---|
| Length | 30 s at most for a standard spot. 15 s is a common short form |
| File | MP3, OGG or WAV. Programmatic buys need OGG |
| Sample rate | 44.1 kHz. A wrong rate can play at the wrong speed |
| Channels | stereo |
| Bit rate | 192 to 320 kbps |
| Loudness | -16 LUFS integrated, plus or minus 1.5 |
| True peak | at or under -2 dBTP (stated for podcast ads; used for all here) |
| Words | about 65 for 30 s, about 100 for 60 s |
| Companion image | square, 600 px or larger. Design at 1080x1080 |
| Click URL | one HTTPS address |

## Script

One voice, one message, one action, said twice.

| Time (30 s) | Job | Words |
|---|---|---|
| 0 to 3 s | a sound or a question that stops the listener | 6 to 8 |
| 3 to 8 s | the brand and what it does | 10 to 12 |
| 8 to 20 s | one benefit and one proof | 22 to 26 |
| 20 to 27 s | the offer and the action | 14 to 16 |
| 27 to 30 s | the brand name and the action again | 6 to 8 |

Rules:

- Say the brand name three times: early, middle, last.
- Write for the ear: short sentences, no brackets, no "as you can see".
- Spell web addresses the simple way, or say "search for [brand]".
- Numbers the listener must remember: one, at most. Repeat it.
- If the listener is likely on a phone, the action is "tap" or "search". In a car, it is a name to remember.
- Every claim is the client's, confirmed in the brief.

Example for a 30 s spot (59 words):

> Still doing your workout the boring way? This is Flowing Indian. One rope. No gym. No jumping. You swing it around your body, and your whole body learns to move. Better mobility. Better coordination. And a calmer mind. Ropes start at fourteen ninety-nine, with free shipping across India. Search Flowing Indian, and start flowing today. That is Flowing Indian.

(An example from an Indian brand. The price and shipping line are the client's own and must be live when the ad runs. For another market, the currency, the way the price is spoken and the shipping line all change.)

## Produce

1. **Voice.** Generate line by line, or record. Place lines with set gaps: 0.16 s inside a list, 0.30 to 0.36 s between ideas. Transcribe back and compare with the script.
2. **Music bed.** Original, written to the script: nothing or a tension note under the first line, the groove from the brand name, a lift on the action, a clean end on the last word plus half a second. No vocals.
3. **SFX.** One or two that paint the picture the listener cannot see (a rope swish, a door, a notification). Fewer than in video.
4. **Sonic logo.** Two or three notes at the very end, the same in every spot for the brand.
5. **Levels.** Voice at the centre. Music at 14 to 20 percent of the voice. With no picture, a slightly fuller bed is acceptable, but every word must stay clear.

## Master and export

```bash
# 1. measure
ffmpeg -i mix.wav -af loudnorm=I=-16:TP=-2:LRA=11:print_format=json -f null -
# 2. apply with the measured values (two-pass loudnorm), 44.1 kHz stereo
ffmpeg -i mix.wav -af "loudnorm=I=-16:TP=-2:LRA=11:measured_I=..:measured_TP=..:measured_LRA=..:measured_thresh=..:linear=true" -ar 44100 -ac 2 master.wav
# 3. encode
ffmpeg -i master.wav -c:a libmp3lame -b:a 192k spot_30s.mp3
# 4. check
python3 scripts/validate_export.py spot_30s.mp3 --placement spotify_audio
```

Trim silence at the head and tail. No slate, no countdown.

## From a video ad to an audio ad

- Reuse the voice only where it makes sense without the picture.
- Rewrite any line that points at the screen.
- Replace on-screen proof (a counter, a logo wall) with one spoken proof.
- Add the brand name where the logo used to do the work.

## Companion image

A square version of the campaign's static image: logo, one line, the action. See `03-image-formats/static-image-ad`.

## Checks

- [ ] Word count fits the length
- [ ] Brand named three times, action said twice
- [ ] The final file transcribed: every word present
- [ ] Loudness and true peak inside the target
- [ ] 44.1 kHz, stereo, allowed file type
- [ ] **A person has listened.** For an audio ad this is the whole review. The AI editor cannot hear
- [ ] An AI voice or AI music is flagged in the manifest
