# Open-source toolbox

**Verified on 25 Dec 2026.** Versions, release dates and licence strings below were read from the Python Package Index and the npm registry on that day. "Reachable" means the public code repository answered on that day. Stars, issue activity and code quality were **not** checked, because the code host's API was not available in the session that wrote this file.

A licence string on a registry is a pointer, not legal advice. Read the licence file. Model weights often carry a different licence from the code.

## Making video in code

| Tool | Version, released | Licence as listed | Use | Caution |
|---|---|---|---|---|
| Playwright (Python) | 1.66.1, 2026-12-18 | Apache-2.0 | filming an HTML page frame by frame (our HTML engine) | |
| Remotion | 4.0.551, 2026-12-21 | custom, see its licence file | React-based video, large ecosystem, captions package | company use can need a paid licence. Read it first |
| Revideo core | 0.11.0, 2026-07-10 | MIT | code-driven video, API rendering | |
| Motion Canvas core | 3.17.2, 2024-12-14 | MIT | code-driven animation | no release for two years |
| GSAP | 3.15.1, 2026-11-04 | vendor's "no charge" licence | timeline animation in the browser | not a standard open licence. Read it |
| three.js | 0.188.0, 2026-12-21 | MIT | 3D in the browser | |
| lottie-web | 5.13.0, 2025-05-21 | MIT | play designer-made vector animation | |
| Mediabunny | 1.66.8, 2026-12-15 | MPL-2.0 | read, write and convert media in TypeScript | |
| Manim | 0.22.1, 2026-10-27 | MIT | diagram and maths animation | |
| MoviePy | 2.2.1, 2025-05-21 | MIT | simple Python editing | slow for long work |
| editly | 0.14.2, 2022-12-23 | MIT | declarative edits | old release |
| OpenTimelineIO | 0.18.1, 2025-11-09 | Apache-2.0 | exchange edit timelines with editing software | |

## Speech, timing and audio

| Tool | Version, released | Licence | Use | Caution |
|---|---|---|---|---|
| sherpa-onnx | 2.0.4, 2026-12-09 | Apache | speech to text with word times on CPU (our default) | |
| WhisperX | 3.8.6, 2026-05-25 | BSD-2-Clause | word-level alignment | |
| faster-whisper | 1.2.1, 2025-10-31 | MIT | fast transcription | |
| stable-ts | 2.19.1, 2025-08-16 | MIT | steadier timestamps | |
| pyannote.audio | 4.2.0, 2026-12-03 | MIT | who spoke when | models need accepting terms |
| auto-editor | 31.13.0, 2026-12-19 | Unlicense | automatic silence cutting | |
| ffmpeg-normalize | 1.47.1, 2026-12-25 | MIT | loudness normalising | |
| pyloudnorm | 0.2.0, 2026-01-04 | MIT | loudness measuring | |
| librosa | 1.1.0, 2026-12-14 | ISC | beats, onsets, analysis | |
| beat-this | 1.1.0, 2026-04-14 | MIT | beat and downbeat tracking | |
| Demucs | 4.1.0, 2026-07-11 | MIT | separate voice, drums, bass, other | |
| Kokoro | 0.9.4, 2025-04-05 | Apache | small local voice model (used in our jobs) | no release since April 2025 |
| Chatterbox | 0.1.7, 2026-03-26 | MIT | local voice with emotion control and voice conversion | consent needed for any cloned voice |
| F5-TTS | 1.2.1, 2026-12-24 | MIT (code) | local voice | check the weights licence for commercial use |

## Picture: analysis, cut-outs, repair

| Tool | Version, released | Licence | Use | Caution |
|---|---|---|---|---|
| PySceneDetect | 0.7.4, 2026-12-05 | BSD-3-Clause | cut detection | |
| rembg | 2.0.98, 2026-12-24 | MIT | background removal | model licences vary |
| ImageHash | 5.0.3, 2026-12-13 | BSD-2-Clause | perceptual hashes for sameness checks | |
| open-clip-torch | 4.3.0, 2026-12-09 | MIT | image and text embeddings for similarity and search | |
| spandrel | 0.4.2, 2026-02-21 | MIT | loads many upscaling model types | each model has its own licence |
| Real-ESRGAN (package) | 0.3.0, 2022-09-20 | BSD-3-Clause | upscaling | package not updated since 2022 |
| GFPGAN (package) | 1.3.8, 2022-09-16 | Apache-2.0 | face repair (used in our jobs at 80 percent) | package not updated since 2022 |
| pyiqa | 0.1.17, 2026-11-28 | PolyForm Noncommercial | image quality scores | **not licensed for commercial use** |
| c2pa-python | 0.39.2, 2026-12-18 | MIT or Apache-2.0 | read and write Content Credentials | use it to keep provenance, never to remove it |

## Publishing

| Tool | Version, released | Licence | Use |
|---|---|---|---|
| facebook-business | 27.0.2, 2026-12-18 | see its licence file | Meta Marketing API |
| TikTok Business API SDK | repository reachable | not checked | TikTok ads API |

## Repositories reachable on 25 Dec 2026, not otherwise checked

ComfyUI (node-based generation workflows), Wan2.2 and LTX-Video (open video models), LivePortrait, LatentSync and MuseTalk (face animation and lip sync), BiRefNet (fine cut-outs), IC-Light (relighting), CodeFormer (face repair), Practical-RIFE (frame interpolation), VBench and DOVER (video quality measures), ACE-Step (music).

For each of these, before use: read the code licence, read the weights licence, check whether commercial use is allowed, and check the rules on faces and voices of real people. Several face and lip-sync projects are research releases with limits on commercial use.

## Rules for adopting a tool

1. Licence allows the client work, in writing.
2. It runs in our environment within the time budget.
3. It beats what we have on our own test files.
4. It is pinned to a version and listed here with a date.
5. Anything that edits a real person's face or voice needs that person's written consent.
