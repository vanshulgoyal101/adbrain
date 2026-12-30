---
name: music-and-sfx
description: "How to add music and sound effects to an ad when the editor cannot hear: where music comes from, how the arrangement follows the edit, the SFX map, exact mix levels and the measurements that replace listening. Use it for any video or audio ad that needs a music bed, sound effects or a final mix, or when a client says the music is too loud, too flat or does not fit."
---

# Music and SFX

Order of work: voice, then music under it, then SFX on the graphics. The voice always comes first.

Recipes for original scores: `references/score-recipes.md`. Level checks: `scripts/loudness_check.py`.

## Where the music comes from

| Source | When |
|---|---|
| A track the client sends | always the first choice. Cut the picture to its beat |
| The client's earlier video in the same series | to keep a series consistent. Ask for the stems |
| An original track made for the ad (synthesised in code, or from a music generator with a written spec) | when nothing is supplied. No claim risk |
| The platform's commercial music library | when the ad will be built inside the platform |

Never a chart song or a trending sound in a paid ad without a licence.

## The arrangement follows the edit

A bed that ignores the picture sounds like stock. Shape it to the plan:

| Moment in the ad | Music |
|---|---|
| Hook | a tension bed with no drums, or a short build |
| The turn ("but wait", the product appears) | the groove starts exactly here |
| Presenter talking to camera | thinner |
| A key warning word ("Never") | a one-beat break |
| The solution section | brighter and fuller |
| Each scene change | a beat or a hit lands on it |
| Logo and end card | the biggest hit, then the music rises and rings out |
| Last 1 to 2 s | fade out with a tail |

Fit the bar length to the voice: on one ad the number of bars was chosen so the groove started at the turn word and the last bar ended 0.3 s after the voice.

## SFX map

Light, short, tied to an animation. About 40 cues in a 27 s motion graphics reel.

| Event | Sound |
|---|---|
| Camera move, scene change | soft whoosh |
| Card, chip or badge pops in | small pop |
| Counter running, coins | ticks |
| Key word lands | chime |
| Stamp | a dull hit |
| Text typing | soft key clicks |
| Screenshot | shutter |
| Wrong, fake, do not | short error tone |
| Three steps lighting up | three rising chimes |
| Key, lock, safe door | the object's own sound |
| Handwriting | pencil scratch |
| Into the final chord | a 1.5 s riser, then a soft boom |
| Button press, tick, LIVE, message arriving | small interface sounds |

Synthesised SFX avoid rights questions and can be timed to the frame.

## Levels

"Percent of the voice" is an amplitude ratio. dB = 20 x log10(percent / 100).

| Item | Level | In dB against the voice |
|---|---|---|
| Voice | about -16 LUFS, light compression | reference |
| Music, current house level | 14 percent of the voice | about 17 LU under |
| SFX, current house level | peaks at about 13 percent of the voice | about 18 dB under |
| Music, first request | 20 to 25 percent (23 was used) | about 12.8 LU under |
| SFX, first request | 18 to 25 percent | 12 to 15 dB under |
| Final mix for social video | -14 to -16 LUFS integrated, peak at or under -1 dBFS | |
| Audio-only ad for Spotify | -16 LUFS plus or minus 1.5, true peak at or under -2 dBTP | |

History: the client asked for 20 to 25 percent, then for music at 60 percent and SFX at 50 percent of those levels "from now on". Start from the lower numbers. Technical brand films want SFX "very light", lower still.

The voice level is never changed to make room. Only music and SFX move.

## Building the mix

1. Voice track on the final timeline (trimmed, sped, padded to the film length).
2. Music rendered to the same length. Fade in over 0.2 s. Fade the tail over 1 to 2.2 s.
3. SFX placed from the same event list that drives the graphics, so sound and picture cannot drift apart.
4. Set music and SFX gain from measurement against the voice.
5. Sum, limit to the peak target, measure the result.
6. Mux with the video.

Keep an `events.json` with every mark (hook end, turn, each graphic, voice end, end card). Graphics, music and SFX all read it.

## Checks that replace ears

- Loudness of each stem and the mix: `loudness_check.py --voice --music --sfx --mix`.
- A spectrum picture of the music, to see that it is not all bass or all hiss.
- Energy by frequency band for each section, to confirm the drop is fuller than the verse.
- Left and right correlation, to catch a lopsided or phasey mix.
- Kick peaks against the beat grid, to confirm cuts and beats agree.
- Clipping count.
- A second transcription of the final mix. If the recogniser still gets every word, the voice is clear over the music.

Then say it plainly: the editor cannot hear. Whether the music is "catchy" or "fits" is the client's call. Offer to cut to the client's own track instead.

## Small-speaker rule

Most ads play on a phone speaker. Deep bass disappears there. Give the bass line mid harmonics (a saw or square layer an octave up), keep the kick modest, and let the pad, arp and lead carry the tune. One score was rebalanced this way: kick down, pad and arp up, a square layer added to the bass.

## When the source already has music

Separate voice and music, cut the pauses in the voice, lay the music back as one continuous piece, and tell the client. See `footage-prep`, section 7.

## Deliver with the video

- the processed voice as an MP3, if the client may reuse it
- the music alone as a WAV, when it was made for the job
- a note of tempo and key, for future edits in the series

## See also

- `sound-design` for what to put in the mix and why: voice direction, room tone, object sounds, silence, brand sounds, mixing for phones.
- `editing-rhythm` for cutting picture to the beat grid.
