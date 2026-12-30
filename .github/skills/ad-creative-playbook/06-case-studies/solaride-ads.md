# Solaride: solar ads and posts

Rooftop solar company. Ads for Meta in Hindi and Hinglish. November 2026.

## Brand

| Item | Value |
|---|---|
| Colours | dark green `#04251A`, sun yellow `#F7E08A`, navy, white, cream |
| Tagline | "Ghar Ghar Solar!" |
| Logo | dark, white and icon versions, supplied |
| Constant on every piece | colours, logo, phone number, address |
| Standing preferences | 1080p, smooth and professional, voice at 1.15x, After Effects style eased transitions with gentle zooms, light music, use the client's own outro in its 3D version |

## 1. Subsidy ad from a voice-over

**Inputs**: a recorded voice-over (65 s), 23 photos, reference videos for caption and transition style, logos.

| Version | Output | What changed |
|---|---|---|
| v1 | 1080x1920, 30 fps, 46 s | silences removed, voice at 1.25x (65 s to 44 s), 23 shots, 0.4 s transitions, SFX only |
| v2 | 50.5 s | voice at 1.15x, transitions 0.8 s eased, whip, shake and white flash removed, 18 shots averaging over 2.5 s, light original music, softer SFX |
| v3 | 52.9 s | the client's outro rebuilt in 3D (4.7 s) and exported as its own clip. "DM us Solar" moved onto a phone shot |
| v4 | 52.9 s | boxed keywords set in Playfair Display Black Italic, lining figures. Nothing else touched |

**Taken from the reference**: word-by-word captions in white bold with key words in a red box in serif italic; a circle transition with a yellow ring; zoom and slide transitions; black and white on the hook; pills with a yellow glow; a white wavy panel from the top.

**Added by the editor**: the hook headline, a red stamp with a shake, red edges and an alert tag; a count-up to the subsidy amount; a rotating discount badge made from the logo's sun; step pills and a checklist; an end card with the keyword typing and a button. Four short labels were written by the editor and reported.

**Music**: original, about 100 BPM, chords F, C, G, Am. Tension bed on the hook, groove from the turn word ("lekin rukiye"), lift on the end card. Recipe 1 in `01-craft/music-and-sfx/references/score-recipes.md`.

**Tools**: Python with OpenCV and Pillow rendering frames into ffmpeg in parallel chunks. Transcription with `sherpa-onnx` and the Whisper turbo model in Hindi. Final audio transcribed again in 10 s windows.

**Claim check**: the subsidy amount matched the official scheme. "About to end" had no official source. The client was warned that the platform may reject it.

## 2. Dialogue ad re-edit

**Input**: a finished live-action ad (a news anchor on a TV, a father and son), with music baked in.

**Output**: 1080x1920, 42 s (was 52 s).

- captions in the same style, about 25 percent smaller, 30 percent up from the bottom
- hook: "BREAKING NEWS" tag, "SOLAR SUBSIDY" headline, stamp "BAND HONE WALI HAI?", slow move toward the TV, everyone fully visible. The question mark was added because the anchor only says "big news"
- pauses cut to about 0.2 s, with a light zoom-in at cuts inside a shot
- voice and music separated, voice cut, music laid back as one piece
- a 4 s music-only gap cut to 1 s, with a checklist over it
- motion graphics: a red "Bijli Bill" tag with an up arrow, later a green "Bijli Bill Kam"; "Mehenga?" and "Loan ki suvidha" tags; a rotating 10 percent badge
- one client photo in a small card with the logo when the brand is named. Other photos were left out because stills looked wrong between moving shots
- four white-flash cuts replaced by soft dissolves
- the moving corner logo replaced by a fixed one
- the 3D outro, with the closing line over it

**Flagged**: caption position sits inside the Reels interface zone. Preview on a phone.

## 3. The 3D outro

See `01-craft/hooks-and-outros`. All original content kept: tagline, logo, "Book a free consultation", number, icon, three workers. Workers were cut out of the client's own clip.

## 4. Instagram plan

20 days, 38 artboards at 1080x1350: 14 single posts and 6 carousels, on one canvas and as a PNG ZIP. A v2 restyled 16 posts toward the references. Exact copies of other brands' posts were declined, and original versions in similar styles were made instead. Claims flagged for confirmation: subsidy slabs, warranty years, discount, loan, net metering.

## Lessons

- 1.15x, not 1.25x.
- 0.8 s eased transitions. Fewer, longer shots.
- Match the exact font weight the client points at.
- Change only what was asked.
- Export the outro as its own clip.
- Verify urgency claims before building a hook on them.
