# Terafac: premium explainer and lab tour

Industrial AI company (AI vision for welding). Two client-facing films. December 2026.

## Brand

| Item | Value |
|---|---|
| Look | "ultra premium": dark navy and cyan, footage on top of a full-screen brand background |
| Palette | cyan `rgb(22,172,242)`, ice `rgb(178,216,240)`, white `rgb(244,249,255)`, dim `rgb(104,134,164)`, red `rgb(255,52,88)`, amber `rgb(255,176,72)`, panel `rgb(7,17,30)`, background `rgb(3,7,14)` with a glow of `rgb(8,54,96)` |
| Type | Montserrat in light weights |
| Tagline | "AI Vision Enabled Smart Welding" |
| Sound | proper background music, SFX very light |
| Outro | the client's own 16:9 outro. The logo is taken from it |

## 1. Laser-Based Scanning explainer

| | |
|---|---|
| Output | 1920x1080, 30 fps, 2 min 36 s, 8 scenes |
| Inputs | two screen recordings of the script, 15 phone B-roll clips, software and point cloud recordings, workpiece clips, a PDF script, screenshots, the outro |
| Voice | AI, US female (Kokoro `af_heart`), chosen from samples |
| Engine | Python with OpenCV and Pillow. Files: `lib.py`, `scenes_a.py`, `scenes_b.py`, `audio.py`, `render_all.py`, `preview.py` |

**Opening scene (13 s)**: logo revealed by a laser strip over 3.3 s with a slight scale drift, then two full-frame shots cross-fading over 0.6 s (zooms 1.00 to 1.06 and 1.07 to 1.00), a bottom scrim, a 72 px cyan line growing in, the title at 96 px weight 200 and the subtitle at 31 px weight 300.

**Explainer scenes**: text column from x = 96, main card 1056x594 at (768, 228), captions at 28 px weight 300 with 40 px line height, lines 0.08 s apart.

**v2 fixes**: a blurry welding close-up replaced; only the front-angle workpiece shot used; the third weld-path card shifted to a later torch-travel segment; flicker in the point cloud background fixed.

**Bitrate request**: re-rendered at CRF 12 with 1440p sources for full-frame shots. About 5.7 to 10.9 Mbps. 118 MB became 218 MB.

**Editor decisions that stood**: animations built instead of web images; internal tool names cropped from screenshots; a new outro made.

**Open**: real welding footage; pronunciation of a product acronym (spoken as letters for now); whether one label sits on the right part; whether the longer 10-scene PDF script is the final one.

## 2. Lab tour

| | |
|---|---|
| Output | 1920x1080, 30 fps, 2 min 16 s |
| Inputs | a 139 s reference walkthrough with a presenter speaking, about 82 raw 4K phone clips |
| Brief | no one speaking; shots across the whole lab; electronic cinematic industrial music; minimal premium text at the bottom left; only clean, stable shots; each section with its own B-roll; 1 to 3 minutes; intro and outro as in the other film |
| Result | 45 shots from 37 clips, stabilised and graded, every cut on the beat |

**Sections**: Welcome, ABB Robot Cell, Customer Systems, Simulation, AI Team, Laser Scanning, Doosan Cobot, Terafac AI Box, 3D Design Center, Always On.

**Music**: original, 100 BPM, D minor, 56 bars of 2.4 s. Recipe 3.

**Tools**: `catalog.py` (contact sheets and scores), `track.py` and `shotlib.py` (stabiliser, reframing, grade), `edl.py` (edit list in bars and beats, 72 frames a bar, 18 a beat), `assemble.py`, a synthesiser script, a text sprite script that renders Montserrat through Chrome.

**Grades**: `cream` (white balance 1.060, 1.000, 0.965), `cream2` (1.10, 1.00, 0.945), `blue`, `dark`. Sharpen 0.30.

**Intro**: the real neon sign revealed by a red laser line. **Outro**: the sign again, slowed, with the tagline, "Talk to our experts" and the contact line from the earlier film.

**Left out**: an entrance door shot that still shook after stabilising; clips with the director in frame; clips with reflection or blur; a flat unit whose identity was unclear. Two customer site names were kept off screen and one window title was cropped.

**Sent with it**: a table of all on-screen text with timestamps, then a copy-ready message for the client's own customers.

**Questions asked**: is the music right or will a track be sent; may partner brand names stay on screen; is the exact old outro wanted.

## Lessons

- Score every clip before planning. Thumbnails lie.
- Write the edit list in bars and beats.
- For phone speakers, carry the tune in the mids.
- Replace a soft shot. Do not sharpen it.
- Keep customer names off screen unless approved.
