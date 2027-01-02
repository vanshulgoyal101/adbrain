---
name: motion-and-transitions
description: "Easing curves, durations, entrances, camera moves and transitions that were used and accepted, with the ones that were rejected. Use it when animating any element, choosing how scenes change, making an edit feel smoother or more energetic, or timing motion to a beat."
---

# Motion and transitions

Motion has one job: lead the eye to the next thing at the moment the voice says it. Smooth by default. Fast only when the style calls for it.

## Easing

| Use | CSS | Python |
|---|---|---|
| General move | `cubic-bezier(.2,.7,.2,1)` | `eo3`: 1 - (1 - t)^3 |
| Rise and fade in | `cubic-bezier(.16,.84,.22,1)` | `eo5`: 1 - (1 - t)^5 |
| Pop with overshoot | `cubic-bezier(.3,1.55,.5,1)` | overshoot spring |
| Scene slide | `cubic-bezier(.72,0,.16,1)` | `eio3` |
| Fades, cross-fades, camera moves | ease in and out | `eio3`, or smootherstep `p^3 (p (6p - 15) + 10)` for long moves |

Never use linear motion for anything the eye follows. Linear is for a playhead or a progress bar.

## Durations

| Motion | Duration |
|---|---|
| Element fade | 0.5 s |
| Rise in (80 px travel) | 0.85 s |
| Pop in (scale 0.25 to 1) | 0.72 s |
| Quick element entry in a dense explainer (fade, blur, small scale) | 0.3 s |
| Text line in a premium film (fade plus 14 px rise) | 0.55 s in, 0.4 s out |
| Stagger between lines of one block | 0.08 s |
| Smooth transition between shots in an ad | 0.8 s |
| Cross-fade between two shots | 0.6 s |
| Scene slide in a motion graphics film | 0.78 s |
| Whip camera move on a canvas | 0.6 to 0.8 s, with motion blur |
| Wide reveal (rotate plus pull back) | about 5.5 s |
| Hold after the last word, on the end card | 2 s |

A 0.4 s transition felt harsh in a brand ad. 0.8 s was accepted.

## Entrances and exits

- **Blur, fade, slight rise**: the default for text and cards in presenter reels. Leave the same way.
- **Pop with a small overshoot**: cards, chips, badges, stickers.
- **Blur-in word by word**: top captions in motion graphics reels.
- **Wipe left to right**: highlighter bars under words.
- **Hard land**: stamps. A slight shake is allowed on a stamp in a hook, at half strength.
- **Draw on**: lines, circles around a word, a strike-through, a logo traced by a line.
- **Count up**: numbers. Ease out, so the last digits slow down.
- **Type on**: text in an input field or chat, with a blinking caret.
- **Cross-blur swap**: a label replaced in the same spot. The old one blurs out as the new one blurs in.

Elements arrive one at a time on the spoken word. In explainers they stay on screen and pile up. In ads they clear before the next idea.

## Camera

| Move | Where |
|---|---|
| Slow zoom in or out on every shot (1.00 to 1.03, up to 1.06) | all footage and stills |
| Slow push in on the face after the hook | talking ads |
| Punch-in at a cut (1.00 to 1.08 or 1.10) | to hide pause trims in a still talking shot |
| Eased push-in over a walk toward the camera (1.00 to 1.18) | generated walk-and-talk footage, instead of a punch-in |
| Speaker resized and shifted per phrase | presenter reels, on a rebuilt background |
| Whip, then a long hold | canvas explainers |
| Tilt into a 3D perspective | emphasis sections on a canvas |
| Scene starts slightly zoomed in and settles | motion graphics reels |
| Parallax: subject moves forward, background stays | outros and hero shots |

The transition continues the direction of the shot's zoom. If a shot is zooming in, the cut to the next one moves inward too. That is what makes a sequence feel like one move.

## Transitions

| Transition | Use | Notes |
|---|---|---|
| Smooth zoom or slide, eased | brand ads, voice-over ads | the default |
| Soft dissolve | between related shots, in dialogue ads | replaced four harsh white flashes on one ad |
| Blur dissolve | motion graphics reels | |
| Fast sideways push with blur | motion graphics reels in a fast style | needs motion blur to look right |
| Scene slides up with a shaped edge | motion graphics films | old content drifts up at the same time |
| Circle or ring wipe | brand moment, logo reveal | use the brand's own ring or colour |
| White flash to a light scene | only when the reference style has it | never in a calm brand ad |
| Hard cut on the beat | music-driven tours and countdowns | every cut on a beat |
| Laser or light sweep reveal | logo and sign reveals | fits technical brands |

### Rejected

- Fast whip, shake and white flash cuts in a brand ad: "it bothers the mind". Removed, or halved in the hook only.
- Many tiny shots. Merge until the average is above 2.5 s.
- A logo that scales with the footage zoom. Use a fixed overlay.
- Punch-ins and jump cuts inside one moving take, such as a walk-and-talk: "jumpy". Use an eased push-in, or a morph between matching poses (`speech-and-timing`, section 4).

## Cutting to a beat

Choose a tempo that gives whole frames per beat.

| Tempo | Frame rate | Frames per beat | Bar of four beats |
|---|---|---|---|
| 100 BPM | 30 | 18 | 72 frames, 2.4 s |
| 120 BPM | 30 | 15 | 60 frames, 2.0 s |
| 120 BPM | 24 | 12 | 48 frames, 2.0 s |
| 150 BPM | 30 | 12 | 48 frames, 1.6 s |

- Write the edit list in bars and beats, not seconds. Shot lengths of 1, 2 or 4 beats.
- Put scene changes on bar lines and the biggest visual moment on the music's biggest hit.
- When the film came first (a 3.3 s scene grid), compose the music to the film: a 145 BPM track was written so a beat lands on every scene change, with a 3 s build, a drop, and a hit on the logo.

## Motion blur

Real motion blur (sub-frame sampling, 4 to 8 samples) on whip moves, pushes and fast slides. Not needed on slow zooms and fades.

## Idle motion

Things that are "alive" while they wait: a 9 px float on cards, a twinkle on stars, a wiggle on a mascot, a gentle sway on 3D text, light particles in the air. Keep it small. It must never compete with the entrance of the next element.

## One transform per element

When an element is placed, tilted, floating and entering, give each job its own nested box. Two animations on one transform cancel each other.

## See also

- `00-system/art-direction` for choosing one motion signature per concept.
- `finishing-and-texture` for giving code-made motion a hand-made or photographed feel.
- `editing-rhythm` for when things should move and when they should rest.
