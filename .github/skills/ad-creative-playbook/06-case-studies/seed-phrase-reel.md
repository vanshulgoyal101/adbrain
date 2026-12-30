# Seed phrase reel: AI presenter with full-screen motion graphics

A safety message about crypto wallet seed phrases. December 2026.

## Inputs and outputs

| | |
|---|---|
| Main video | AI presenter, 480x848, 24 fps, 30.04 s, English voice |
| Style reference | a 126 s full-screen motion graphics reel, 720x1280 |
| Output v1 | 1080x1920, 24 fps, 26.875 s (645 frames), H.264 High at about 10 Mbps, AAC 48 kHz, 34.8 MB |
| Output v2 | the same picture. Music and SFX lowered |

## Brief

Remove pauses only a little so it stays natural, with no visible jump cuts. B-roll, fonts and motion "exactly like" the reference, with colours adjusted to the topic. Export at 1080p with a more realistic face. Light techno music and explanation SFX.

## Script

Your crypto wallet can be emptied without anyone touching your phone. All they need is your seed phrase. Think of it as the master key to your wallet. Usually it is 12 or 24 words. Never enter it on a random website, screenshot it, or share it with anyone claiming to be customer support. Write it down, keep it offline, and store it somewhere safe. Those words are your responsibility.

## Style taken from the reference

- near-black background with a soft light at top centre and a thin floor line with reflections; some scenes flip to light grey through a white flash
- glossy 2.5D objects in white, silver and black, one accent per idea
- one short caption phrase at about 16 percent from the top, words blurring in; Poppins Medium, with the key word in Anton squeezed to 68 percent width
- small labels with a bullet and a big number, dashed outlines and arcs, outlined chips for steps, white cards with a red X on light scenes
- each scene starts slightly zoomed in and settles; elements pop with blur; scenes change with a fast sideways push with blur, or a blur dissolve

## Colours (adjusted to the topic)

Background `#05060A` with a blue-grey top light. Silver gradients for neutral objects. Gold `#F6AE2D` for crypto, key and seed phrase. Red `#FF4638` for danger. Mint `#3BE3A8` for safe steps.

## Pause trims (source seconds)

Removed: 0 to 0.79, 7.42 to 7.92, 10.83 to 11.00, 14.00 to 14.63, 22.00 to 22.63, 26.71 to 27.13. Total 3.13 s. Pauses left: about 0.4 to 0.57 s. Every trim sits under B-roll.

## Timeline (output seconds)

| Time | Shot | Content |
|---|---|---|
| 0.00 to 1.00 | presenter | "Your crypto wallet" |
| 1.00 to 4.08 | B-roll | phone wallet drains to $0.00, coins fly out, "Touches on your phone: 0" |
| 4.08 to 6.50 | presenter, punch in | "All they need is your seed phrase" |
| 6.50 to 9.58 | B-roll | 12 word chips turn into a gold key, the key opens the locked wallet |
| 9.58 to 12.63 | B-roll | a word grid counts to 12, then grows to 24 |
| 12.63 to 13.79 | presenter, zoom punch on "Never" | "Never enter it" |
| 13.79 to 15.33 | B-roll | a fake website asking for the phrase, red X |
| 15.33 to 16.58 | B-roll | a screenshot saved to photos, red X |
| 16.58 to 20.04 | B-roll, light scene | a fake "Customer Support" chat, FAKE stamp |
| 20.04 to 24.08 | B-roll | handwritten paper, Wi-Fi off, a safe closes. Three step chips light up |
| 24.08 to 26.88 | presenter, slow push in | "Those words are your responsibility" |

Presenter on screen for about 7.6 s, 28 percent.

## Picture pipeline

- Upscale: SPAN x4 (ClearReality x4) on each presenter frame, then down to 1080x1920. Face: GFPGAN 1.4 at 80 percent blend with face alignment smoothed over time. GPEN flickered and was not used. About 4 s of compute per frame. Only frames that reach the screen were upscaled.
- Graphics: HTML and SVG scenes filmed in headless Chrome with 4 to 8 sub-frame samples per frame for real motion blur.
- Finish: light film grain, CRF 17.

## Audio

| Item | v1 | v2 (current) |
|---|---|---|
| Voice | trimmed, light compression, about -16 LUFS | unchanged |
| Music | original 120 BPM techno bed in A minor. 23 percent of the voice (12.8 LU under) | about 14 percent (17.2 LU under) |
| SFX | about 40 synthesised cues, 18 to 25 percent of the voice | peaks at about 13 percent |
| Mix | -14.8 LUFS, peak -1 dBFS | |

The client asked for music at 60 percent and SFX at 50 percent of the v1 levels, "from now on". Levels were checked by measurement only.

## Posters

Five posters at 1080x1350 in the reel's look. See `03-image-formats/posters-and-banners`.

## Open points

- No logo or end card. None was supplied.
- Sample words on screen are placeholders.
- More presenter screen time needs more frames upscaled.

## Lessons

- Plan B-roll so every pause trim hides under it.
- Start future edits from the v2 audio levels.
- A reference's "exact" look means its type, motion and layout. The colours follow the topic.
