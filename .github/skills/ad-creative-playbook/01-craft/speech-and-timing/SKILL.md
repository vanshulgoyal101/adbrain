---
name: speech-and-timing
description: "How to transcribe speech, get a start time for every word, trim pauses without visible jump cuts, change voice speed, retime captions, and generate an AI voice-over line by line. Use it for any video or audio ad with a voice, when pauses must be cut, when a voice-over feels slow or fast, or when graphics must land on exact words."
---

# Speech and timing

Every caption, graphic, cut and sound effect hangs on one thing: the time each word starts. Get that first.

## 1. Transcribe and time every word

| Language | Tool that worked |
|---|---|
| English | `sherpa-onnx` with the Parakeet TDT 0.6b v2 (int8) model: word-level times |
| Hindi and Hinglish | `sherpa-onnx` with the Whisper turbo model, language `hi` |
| Any other language | a multilingual recogniser set to that language's code. Check the word times on a sample before trusting them, and have a native speaker read the transcript |

- Convert the audio to 16 kHz mono for the recogniser. Keep the original for the mix.
- Store word times as data, for example `21.70:What 22.10:if 22.26:I 22.42:tell 22.66:you ...`, or as a list of `{w, t}` per line.
- Read the transcript against the audio's meaning. Fix names and numbers by hand in the data.
- Models that need a download at run time may fail on a locked-down machine. Keep the model files with the project.

## 2. Find the pauses

`scripts/find_pauses.py voice.wav --keep 0.5 --json cuts.json` (silence threshold -45 dB, shortest pause 0.18 s).

## 3. Decide how hard to trim

| Brief | Pause left in place | Example |
|---|---|---|
| "Trim only a little, keep it natural" | 0.4 to 0.57 s | 3.13 s removed from a 30 s reel |
| Standard ad | about 0.5 s | gaps of 0.9 to 1.5 s became about 0.5 s. 32 s became 26.9 s |
| Tight dialogue ad | about 0.2 s | 52 s became 42 s |
| Voice-over with no picture | remove silences, then speed | 65 s became 44 s at 1.25x, then 50.5 s at 1.15x |

Cut from the middle of a pause, so the breath on each side survives. Keep about 0.1 s before the first word and 0.3 s after the last.

## 4. Hide every cut

A cut in the voice is a jump in the picture unless it is covered. Three covers, in order of preference:

1. **B-roll over the cut.** Plan B-roll so every trim sits under it. On one reel all six trims were hidden this way.
2. **Punch-in.** Change the speaker's zoom at the cut, so it reads as a deliberate reframe. A keep list with zoom values:

   ```
   [source_start, source_end, zoom]
   [21.80, 25.82, 1.00]
   [26.10, 27.14, 1.08]
   [27.66, 28.90, 1.00]
   [29.40, 33.45, 1.10]
   [33.74, 36.00, 1.00]
   [36.20, 38.90, 1.08]
   [39.16, 40.05, 1.00]
   ```

   Alternate between 1.00 and 1.08 to 1.10. Never repeat the same zoom on both sides of a cut.
3. **Soft zoom inside the shot.** Where neither is possible, a light zoom-in across the cut softens it.

**Inside one moving take** (a walk-and-talk, a tracking shot), a punch-in or a jump cut reads as jumpy: a client rejected both. There, cover a trimmed pause with an optical-flow morph from the frame before the cut into the frame after it:

- Choose a pair of frames with matching poses. A hand or prop that moves about 40 px or turns between them shows doubled, so test candidate pairs on trial strips first.
- Let a gesture play through, sped up, rather than morphing over it.
- Make the morph leave at the speed of the motion before it and land at the speed of the motion after it, measured as the median optical-flow magnitude. Matching by projected position stalled, then lurched.
- Better still, generate the shot without the pause (`generative-video-craft`).

## 5. Change the speed

- 1.15x is the accepted fast speed. 1.25x felt too fast.
- Audio: `atempo=1.15` keeps the pitch. Video of the same person: `setpts=PTS/1.15`.
- Deliver the processed voice as its own file too. Clients reuse it.
- **Generated footage: speed up only the picture around the speech.** A video model's speech came out at a normal pace (about 5.5 syllables a second) while its people walked in slow motion. Walking played at up to 1.4x looked natural; the speech stayed at 1x.
- **Build in-between frames from optical flow.** Rebuilding real frames from their neighbours two frames apart scored 33.5 dB PSNR with flow interpolation, 28.7 dB with a plain blend and 25.7 dB with the nearest frame. Taking the nearest frame gives an uneven 1, 2, 1, 2 cadence (steps alternating 0.86 and 1.7 px, against an even 1.07 to 1.22 px with flow), which a client saw as choppy.
- Ease every speed change over about 0.25 s on each side of the join, so the picture never lurches.

## 6. Retime everything through the cut list

After trimming and speeding, map every word time from source time to output time: subtract the total cut before it, then divide by the speed. Captions, graphics, B-roll and SFX all use the mapped times. Each caption clears before the next line starts. The last caption stops before the outro.

## 7. Dead air

A stretch with music and no voice loses viewers. A 4 s gap in a dialogue ad was cut to 1 s and filled with a checklist graphic ("Quality solar panels", "Proper installation", "30 year warranty"). Either cut dead air or give it a visual job.

## 8. AI voice-over

1. Choose the voice with the client from samples.
2. Generate one line per call. Place lines on the timeline with a pause after each: 0.16 to 0.17 s inside a list, 0.30 to 0.36 s between ideas (see the table in `00-system/ad-copywriting`).
3. Transcribe the result and compare with the script. Regenerate any line that differs.
4. Take word times from that transcription.
5. Spell out letters and awkward names the way they should sound.
6. Regenerating a voice changes the timing a little. After any regeneration, rebuild the caption and graphics times from the new audio.

Tools used: Kokoro text to speech through `sherpa-onnx` (multi-language model v1.0, speaker 3 for one ad; voice `af_heart`, US female, for an explainer).

## 9. Voice processing

Light compression, then normalise to about -16 LUFS. Add silence at the end to cover the outro (`apad`). Do not touch the voice level again once music and SFX are set against it.

## 10. Verify

- Transcribe the **final mixed audio** and compare with the script. This catches clipped words and music that masks the voice. On one ad the final was transcribed in 10 s windows.
- Measure levels with `scripts/loudness_check.py`.
- Tell the client the editor cannot hear, and ask for one listen for any word that feels clipped at a cut.
