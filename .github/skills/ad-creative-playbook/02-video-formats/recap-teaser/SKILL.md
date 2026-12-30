---
name: recap-teaser
description: "Recipe for a fast 15 to 40 second recap or teaser cut from an existing long video or built on its stage: one quick stop per chapter, the original's own on-screen words, music with a hit on every cut, and an ending that lands exactly where the next part begins. Use it for \"previously on\" openers, series recaps, trailers for a long explainer and social cut-downs of a long video."
---

# Recap and teaser

**Output**: the same size and frame rate as the main video (4K at 30 fps on the built example), 30 s, plus a 1080p preview for phones.
**Brief as given**: premium, eye-catching, fast, with proper music, as smooth as possible, ending so that the presenter or part 2 can start right after it.

Built as: a 30 s recap of a 14 minute explainer, on the same canvas, with original 120 BPM music.

## Structure

| Time | Content |
|---|---|
| 0 to 2 s | title card: "PART 1", "THE RECAP" |
| 2 to 5 s | the widest view, then the thesis |
| 5 to 8 s | the frame of the argument (how the system works, in one view) |
| 8 to 24 s | one fast stop per chapter or period, in order |
| 24 to 28 s | the wide reveal and the question the first part ended on |
| 28 to 30 s | land on the empty place where the next part starts, a "PART 2" stamp, hold 1.5 s |

The hold at the end is the cut point. The next video starts from that exact frame.

## Rules

- **Stops, not sweeps.** A fast move, a short hold where one thing can be read, move again. At 120 BPM and 30 fps a beat is 15 frames: moves take one beat, holds one to three.
- **A hit on every cut.** Write the music to the cut list, or cut to the music's grid.
- **Use the original's own words.** Captions are the on-screen text of the long video. The editor writes only the title cards and one or two joining lines, and says so.
- **Same look.** Same canvas, fonts, colours, look and vignette as the long video.
- **Motion blur on moves.** This is where it earns its cost.
- **No voice by default.** Leave room for one to be added.

## Steps

1. List the chapters of the long video with one image-worthy moment each.
2. Pick the tempo and write the cut list in beats.
3. Build on the same stage as the long video (`canvas-documentary`), or cut from its finished frames when no stage exists.
4. Render at full size and make a 1080p preview.
5. Compose the track (score recipe 6) or use the long video's own music if the client sends it.
6. Deliver the recap, the preview and the music alone as a WAV.

## Cut-down from ordinary footage

When the source is a normal edited video, not a canvas:

- take the hook, the three strongest proof moments and the action
- keep the captions system of the source
- re-time to a new music bed
- 15 s: hook 3 s, three moments of 3 s each, end card 3 s

## Report

- Which text is from the original and which was written by the editor.
- How the ending was read ("you said you will come in at the start of part 2, so the last 1.5 s holds on the start frame").
- That the music was checked by measurement, not by ear, and that the original's own track can replace it.

## Master prompt

> Make a [30] second recap of the attached video in the same visual style, [size] at [fps] fps. Premium, eye-catching and fast, as smooth as possible, with music. One quick stop per chapter in order, each showing one readable moment, using the video's own on-screen words. Put a musical hit on every cut and use motion blur on the moves. End on [the first frame of the next part / the place where part 2 begins] with a "[PART 2]" stamp and hold for 1.5 seconds so I can cut from there. Also send a 1080p preview and the music as a separate file. Tell me which words you wrote yourself.
