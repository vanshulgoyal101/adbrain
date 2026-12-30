---
name: editing-rhythm
description: "How to pace an ad so it holds attention and feels alive: an attention map second by second, pattern breaks, cutting on action, word and beat, varying shot size and length, tension and release, pacing profiles for different kinds of ad, and how to read and fix a pacing report. Use it when planning the beat sheet, when a cut feels flat, slow, frantic or monotonous, when hook or hold rates are weak, and before delivery together with scripts/pacing_report.py."
---

# Editing rhythm

Rhythm is change, arranged on purpose. A viewer stays while something keeps changing in a way they can follow. They leave when nothing changes, or when everything changes at the same speed.

## The attention map

Plan every short ad against this map before building.

| Time | Viewer's question | The edit must |
|---|---|---|
| 0 to 1 s | "what is this?" | show the most striking frame of the ad, already moving. No fade in, no logo sting |
| 1 to 3 s | "is this for me?" | make the proposition clear in picture and words. Show or say the brand |
| 3 to 6 s | "is it worth staying?" | deliver the first payoff or raise the stakes. First real change of scene |
| middle | "and then?" | a new thing every 2 to 4 seconds: shot, angle, graphic, sound, speaker |
| before the end | "so what?" | the proof or the turn |
| last 2 to 3 s | "what do I do?" | brand, offer, action, held long enough to read |

TikTok's guidance is to put the hook in the first six seconds and the proposition in the first three. Google's is to jump in and show the brand in the first five.

## Kinds of change

Use different kinds, not one kind repeated.

- cut to a new shot
- change of shot size: wide to close, close to detail
- camera move starts or stops
- a graphic or word arrives
- a new voice or a change of tone
- a sound event, a music entry or a stop
- a change of colour, light or place
- speed: slow motion, a freeze, a jump cut
- direction: movement reverses or crosses the frame

Seven cuts of the same framing feel slower than three changes of different kinds.

## Pattern breaks

Around the points where attention drops (roughly every 5 to 8 seconds in a short ad, and always at the end of a spoken thought), break the pattern:

- silence after constant sound
- stillness after motion
- a close-up after wides
- a question
- an unexpected object or a joke
- a hard change of place

One strong break is worth more than constant small tricks.

## Where to cut

- **On action**: cut during a movement, so the eye carries across.
- **On the word**: the picture changes on the stressed syllable of the word it shows.
- **On the beat**: main cuts and reveals fall on beats. Use the beat grid (`music-and-sfx`). Not every cut needs a beat. Cutting every beat is as dull as cutting none.
- **On the look**: when someone looks or points, cut to what they see.
- **Early**: leave a shot a few frames before it feels finished.

Each shot should give new information. If removing a shot loses nothing, remove it.

## Variety

- Vary shot length: short, short, long. Equal lengths become a metronome.
- Vary size: do not place two similar framings together unless it is a deliberate jump cut.
- Vary density: a busy passage, then a breath.
- Build: shots usually shorten towards the turn, then one longer shot lands the point.

## Tension and release

A flat line of energy is the mark of a templated edit. Shape it:

1. **Set** a question or a problem.
2. **Tighten**: shorter shots, rising sound, closer framing.
3. **Break**: a pause, a stop, a single held image.
4. **Release**: the answer, the product, the payoff, with the music returning.

Even a 10-second ad can hold one small rise and fall.

## Pacing profiles

Starting targets, matched to the profiles in `scripts/pacing_report.py`. House numbers.

| Profile | Use | Average shot | Other marks |
|---|---|---|---|
| `ad` | short-form sales ad | 1.2 to 3.5 s | clear change in the first second. No dead stretch over 2.5 s |
| `smooth` | calm premium piece | 2.5 to 5 s | change in the first second. No dead stretch over 3.5 s |
| `tour` | music-led montage | 2 to 4 s | cuts on bars and half bars |
| `film` | motion graphics film | 1.5 to 3.5 s between visual events | an event at least every 3.5 s |

A talking video can hold one framing longer if captions, zoom changes and inserts keep arriving. Count those as changes.

## Reading the pacing report

Run `scripts/pacing_report.py FILE --profile ad`.

| Report shows | Likely cause | Fix |
|---|---|---|
| first clear change later than 1 s | slow opening, fade in, logo first | start on the strongest frame, already in motion |
| no cuts in the first 3 s and low energy | hook depends on voice alone | add a visual event: punch-in, text hit, insert |
| energy strip nearly flat | everything moves the same amount | add contrast: a still moment, then a burst |
| dead stretch | a held frame with nothing arriving | insert, zoom change, graphic or trim |
| average shot too long | shots overstay | trim tails, add cutaways |
| average shot too short, high energy throughout | frantic, tiring | hold one or two shots longer, add a breath |

The report counts hard cuts. Dissolves, pushes and animated transitions may not register, so read it together with the energy strip. The numbers point a person to a spot. They do not decide.

## Faults that make an edit feel generated

- every shot the same length
- every element entering with the same move and speed
- slow camera drift on every shot
- transitions used as decoration
- music that never changes
- no moment of rest

## Ending

- Land the last word, then hold the end frame long enough to read it twice.
- Sound resolves: a final note, a brand sound, or a clean stop.
- For feeds that loop, consider an ending that leads back into the opening.

## Sources

- TikTok creative best practices: https://ads.tiktok.com/resources/help/article/creative-best-practices
- YouTube ABCDs: https://support.google.com/google-ads/answer/14783551

Timing targets, pattern-break spacing and profiles are house judgement drawn from finished jobs.
