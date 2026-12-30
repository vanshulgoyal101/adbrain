---
name: music-driven-tour
description: "Recipe for a speechless, music-led tour or montage of a place or product: scoring and selecting B-roll, stabilising and grading, an edit list written in bars and beats so every cut lands on the music, minimal lower-left titles, a logo reveal and an outro. Use it for lab, factory, office or store tours, event recaps and brand montages of one to three minutes."
---

# Music-driven tour

**Output**: 1920x1080, 30 fps, 1 to 3 minutes. No one speaks. Shots change across the whole place, on the beat, with a few words in the lower left naming what is shown.

Built as: a 2 min 16 s lab tour. 45 shots from 37 of 82 phone clips, every cut on the beat of an original 100 BPM score, ten titled sections.

## Inputs

- all the B-roll (expect many clips, phone footage, 4K, often HDR)
- a reference for flow: a reel or an earlier walkthrough. If a presenter speaks in it, use their words for section names and one-line descriptions
- intro and outro from the brand's earlier video, or the brand kit
- music brief: "electronic, cinematic, industrial", or the client's track

## Steps

### 1. Catalogue and score every clip

Contact sheets, `scripts/shot_quality.py`, a catalogue by location (`footage-prep`, section 8).

Rules the client gave:

- only clean, stable parts: no reflections, no blur, smooth movement
- not every clip has to be used
- each section shows its own location's footage
- skip clips where a person who should not appear is in frame

### 2. Sections from the reference

List the places in the order the reference visits them. The lab tour:

Welcome, robot cell, customer systems, simulation, AI team, laser scanning, cobot, the AI box, 3D design centre, closing.

Give each section 8 to 16 bars depending on how much good footage it has.

### 3. Music first

Compose or choose the track before cutting (score recipe 3). At 100 BPM and 30 fps: 18 frames a beat, 72 frames a bar, 2.4 s a bar. Map sections of the film onto sections of the music: quiet opening, first drop on the first impressive space, a break in the middle for a calmer area, the fullest section for the hero product, outro under the sign.

### 4. Edit list in bars and beats

```python
# id, source, start in source (s), start bar, length (bars), stabiliser, zoom, look
S('A01', '2379', 0.07,  1, 4.0, 'lock',   (1.00, 1.00), 'dark')    # sign, for the reveal
S('B01', '2376', 3.0,   5, 2.0, 'smooth', (1.00, 1.04), 'blue')    # wide shot of the lab
S('C01', '2404', 2.0,   9, 1.0, 'smooth', (1.00, 1.03), 'blue')    # robot cell
S('C02', '2405', 0.1,  10, 1.0, 'smooth', (1.00, 1.03), 'blue')
```

- Shot lengths of 1, 2 or 4 bars. Average about 3 s (45 shots in 136 s).
- Wide first, then closer, in every section.
- Alternate movement direction between neighbouring shots.
- Hard cuts on the beat. No transitions needed when the cut is on the music.

### 5. Stabilise and grade

`smooth` for moving shots, `lock` for signs and screens, a slow zoom on each, one look per location (`footage-prep/references/stabilise-and-grade.md`). Test six shots and measure them before the full render.

### 6. Titles

Lower left, minimal, premium (caption system F):

```
03 / 08
Terafac AI Box
The brain of the operation
```

- an index and count, the section name, one line
- thin sans, rendered as transparent sprites
- appears a beat after the section's first cut, leaves before its last shot ends
- intro and closing sections carry no index

### 7. Intro and outro

- Intro: the real sign revealed by a red laser line sweeping across it, on the first four bars.
- Outro: the same sign, slowed, with the tagline, "Talk to our experts" and the contact line. Match the earlier video's outro text.

### 8. Sound

Music only. Measure loudness, band balance per section and kick timing against the grid. The editor cannot hear whether it is "catchy": the client decides, or sends a track to cut to instead.

## Privacy and naming

- Keep customer names and site names off screen. Crop window titles that show them.
- Ask before showing partner brand names on screen (robot makers, software vendors).
- Ask what an unfamiliar unit is before titling it.

## What to send with it

- the film
- the list of on-screen titles with timestamps, for the client to forward
- three questions at most: is the music right, may partner names stay, is the exact old outro wanted

## Pitfalls

- A shot that still shakes after stabilising is dropped, even if the reference had it.
- Reflections of the person filming cannot be fixed. Drop the shot.
- Do not stretch a weak section to fit the music. Shorten the section and give the bars to a stronger one.

## Master prompt

> Make a speechless tour video of [place] from the attached B-roll, 1920x1080 at 30 fps, [1 to 3] minutes. Follow the flow of the attached reference. No one speaks: the film is driven by music, with shots changing across the whole place. Score every clip for sharpness and shake and use only clean, stable parts with no reflections. Each section must use footage from its own location. Stabilise and colour grade every shot, with a slow zoom on each. Compose or choose electronic, cinematic, industrial music that fits the footage and cut every shot on the beat. Add minimal premium text in the lower left naming each section, with one short line. Open with a reveal of the logo or sign and close with the outro text from our earlier video: [text]. Keep customer names off screen. Send the film, a table of the on-screen text with timestamps, and tell me which clips you left out and why.
