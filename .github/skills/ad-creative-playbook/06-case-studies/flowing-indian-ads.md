# Flowing Indian: four product ads

Rope-flow brand selling online. Four vertical ads for Meta. December 2026.

## Brief

Simple and professional, not over-edited. Word-synced captions. Cut the pauses. B-roll where the speaker looks away. A strong 3 second hook and an outro. A mix of different people in the B-roll. Logo high in a corner. 1080p at 30 fps.

## The set

| Ad | Source | Message |
|---|---|---|
| 1 | talking video V1 | "Move, Play, Learn" |
| 2 | talking video V2 | "Not a skipping rope" |
| 3 | talking video V3 | "Flow state" |
| 4 | AI voice over B-roll, script by the editor | "What if your workout felt like play?" |

All: 1080x1920, 30 fps, H.264, light music and SFX, the same captions and the same outro.

## Pipeline

- **Footage**: iPhone HDR clips converted with the zscale and Hable tone map chain, gamma 1.10, saturation 0.90. Non-HDR clips at saturation 0.95. Frames extracted as JPEG folders at 30 fps: talking parts at 1080x1920, full-screen B-roll at 1080x1920, grid tiles at 540x960. Half speed with `setpts=2*PTS`. Landscape lesson clips cropped to vertical with a light unsharp mask.
- **Speech**: word times from `sherpa-onnx` with Parakeet TDT 0.6b v2.
- **Ad 1 keep list** (source seconds, zoom): 21.80 to 25.82 at 1.00, 26.10 to 27.14 at 1.08, 27.66 to 28.90 at 1.00, 29.40 to 33.45 at 1.10, 33.74 to 36.00 at 1.00, 36.20 to 38.90 at 1.08, 39.16 to 40.05 at 1.00.
- **Render**: one HTML page template for all ads, driven by a config per ad (keep list, words, B-roll plan, captions, offer). Filmed with Playwright and Chrome, JPEG screenshots piped to ffmpeg.
- **Captions**: Inter 600 and 700. Big single-word captions ("Mobility", "Coordination", "Rhythm", "Timing") at 132 px, letter spacing -0.04em, scaled down when wider than 950 px.
- **B-roll plan for Ad 4** (output seconds): cuts at 1.80, 3.16, 4.10, 4.92, 6.80, 8.68, 10.62, 11.78, 13.06, 14.05, 15.44, 16.72, 19.0. One segment (6.80 to 8.68) is a motion graphics loop. The last shot is a slow pan.
- **AI voice**: Kokoro through `sherpa-onnx`, one line per call, with pauses of 0.16 to 0.36 s. Script in `00-system/ad-copywriting`.
- **Outro**: the logo drawn by an animated rope, pre-rendered as 58 transparent frames. Coral while drawing, yellow at the tip, cream when done. The offer line under it.
- **Music**: original, D major (G, A, F#m, Bm), electric piano, pad, bass, light drums, bells, a riser into the last chord. Recipe 2.

## Feedback rounds

- Lesson videos as split screen only, later changed to single full-screen B-roll.
- Motion graphics added to Ad 4.
- The logo to be drawn by a rope in the outro.
- One brick-wall clip to be replaced in Ads 1 and 4: delivered as v4.

## What went wrong

The workspace was reset between rounds. Source clips survived in the upload folder. Scripts, models and working files did not. Ads 1 and 4 were rebuilt from the sources: same design, but B-roll moments and music differ slightly from v3, and the AI voice was generated again with slightly different timing. The client was told the ads were rebuilt, not patched. Ads 2 and 3 were not rebuilt as v4.

## Open points left with the client

- Listen before uploading. Sound was checked by measurement only.
- One more clip of the same person is still in both ads.
- Recheck the price and free-shipping lines in Ad 4 before running it.

## Lessons

- Keep the rebuild files (page template, config builder, audio builder, prep script, render script) outside the working folder.
- One template plus a config per ad makes a set cheap.
- Convert HDR first, or every clip looks wrong.
- Single-word captions for list words are the strongest part of these ads.
