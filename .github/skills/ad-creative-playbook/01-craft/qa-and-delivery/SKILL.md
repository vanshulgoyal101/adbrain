---
name: video-qa-and-delivery
description: "The checks to run before any ad or video leaves, the export settings, and what to hand over and say with it. Use it before delivering or uploading any video, image or audio ad, when writing a delivery note, when a client asks for higher quality or a different format, or when saving a job so it can be reopened later."
---

# QA and delivery

Nothing is delivered on the strength of "the render finished". Check the delivered file itself.

## Checks, in order

### Before rendering

- [ ] Stills of the 4 to 6 busiest frames, at full size, looked at
- [ ] No clipped text, no overlapping elements, nothing cut by the frame edge
- [ ] Safe zone overlay on the hook frame, a caption frame and the end card (`scripts/safe_zone_overlay.py`)
- [ ] Names, numbers, phone and handle compared with the brand kit, character by character

### After rendering, on the final file

- [ ] `ffprobe`: size, frame rate, frame count, duration, codecs as planned
- [ ] Contact sheet with at least one frame from every scene (`scripts/contact_sheet.sh`), plus a dense strip across the outro
- [ ] Scenes start on their planned times
- [ ] The right B-roll is on each timecode
- [ ] Transitions sampled: five frames across each of several transitions
- [ ] Two full-size frames viewed at 100 percent for sharpness and compression damage
- [ ] The last caption ends before the outro

### Sound

- [ ] Loudness of voice, music, SFX and mix measured (`scripts/loudness_check.py`)
- [ ] Peak at or under -1 dBFS, no clipping
- [ ] The final mix transcribed again. Every line of the script is present and correct
- [ ] A person has listened, or the delivery note asks for it

### Platform

- [ ] `scripts/validate_export.py FILE --placement KEY` passes for each placement
- [ ] Copy fields inside limits
- [ ] Compliance list run a second time (`00-system/compliance-and-rights`)

## Creative gate

Technical checks prove the file is correct. They do not prove the ad is good. Before export:

1. `scripts/pacing_report.py FILE --profile ad` (or `smooth`, `tour`, `film`). Read every WARN and the energy strip (`editing-rhythm`).
2. `scripts/variant_similarity.py` across every file in the set. SAME pairs count as one creative (`00-system/variants-and-testing`).
3. Search script and copy for the banned word list in `00-system/creative-quality-gate`.
4. Fill `templates/creative-scorecard.json`. Under 21, or any kill rule, sends the ad back.
5. Run the human tests that fit the time available. The one-second test and the AI test are the minimum.

Put the scorecard path in the manifest and the weak points in the delivery note.

## Export settings

| Use | Video | Audio |
|---|---|---|
| Standard delivery | H.264 High, `yuv420p`, CRF 17, preset medium, constant frame rate, `+faststart` | AAC 48 kHz stereo, 192 to 256 kbps |
| "Higher bitrate, same resolution" | CRF 12 | the same |
| Instagram-safe 1080x1920 at 30 fps | about 6.7 Mbps was used | AAC 48 kHz |
| 4K master | the same codec settings at 3840 wide, plus a 1080p preview for phones | the same |
| Web hero copy | 540x960, CRF 25, preset slow, no audio | none |
| Still images | JPG quality 92 or PNG, sRGB | |
| Audio ad | MP3 or WAV, 44.1 kHz stereo, 192 to 320 kbps | -16 LUFS |

- Keep the source frame rate of talking footage.
- Render at the target size. Do not scale a small render up.
- PDFs and documents made for the client stay unlocked, with selectable text.

## What to hand over

| Always | When relevant |
|---|---|
| the video, versioned | the voice-over alone as MP3 |
| a delivery note | the outro as its own clip |
| | the music alone as WAV |
| | a 1080p preview of a 4K file |
| | check images that prove a claim made in the note (before and after, original against rebuild) |
| | a table of all on-screen text with timestamps, for client review |
| | per-placement exports and the manifest |

The on-screen text table is worth making for client-facing films. Clients forward it for approval:

| Time | Text on screen |
|---|---|
| 0:04 to 0:12 | Laser-Based Scanning / Capturing Real-World Geometry |
| 0:21 to 0:33 | 01 / 08 ABB Robot Cell |

## The delivery note

Lead with the file and the result. Then short lists. Template: `templates/delivery-note.md`.

1. **File**: name, size, frame rate, length.
2. **What changed** since the last version. If nothing else was touched, say so: "speed, transitions, music and outro were not touched".
3. **Taken from the reference** and **added by the editor**, as two lists.
4. **Left out or changed, and why**: shots dropped, clips unused, names kept off screen.
5. **Please check**: sound (always), any claim, any cut-out edge, caption position on a phone.
6. **Questions**, three at most, each answerable in a word.

Say plainly what could not be done or checked. Examples from real notes:

- "I cannot hear audio. Levels were checked by measurement only. Please listen once before uploading."
- "It is a flat layered version of the reference, not a 3D match."
- "The edit was rebuilt after a workspace reset, so small details may differ from the last version."
- "The font is a close match to yours. Send the font name and I will use it."

## Saving the job

Update the edit notes at every delivery (`templates/edit-notes.md`): files and specs, script, style rules, colours, the cut list, the timeline table, the picture pipeline, the audio levels, open points. Store them where they survive a workspace reset.

## After delivery

- A change request names a time. Re-render that chunk, rejoin, raise the version.
- Ask for 4K last.
- When the client says "ready to go", export the placement set and the manifest and hand off (`00-system/publishing-handoff`).
