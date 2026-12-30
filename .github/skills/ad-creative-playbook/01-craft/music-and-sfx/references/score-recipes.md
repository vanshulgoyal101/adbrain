# Score recipes

Six original scores that shipped. Each can be rebuilt in a synthesiser script, or written as a spec for a music generator. Notes are MIDI numbers where given.

## Contents
1. Warm upbeat ad bed
2. Feel-good product bed
3. Electronic cinematic industrial
4. Light techno bed
5. High-energy promo
6. Fast recap
7. Synthesis and mix notes

## 1. Warm upbeat ad bed (voice-over ad, 50 s)

- **Tempo**: about 100 BPM. The bar was 2.4 s, stretched slightly so a whole number of bars fills the span from the turn word to 0.3 s after the voice ends.
- **Chords**, one bar each, looping: F, C, G, Am.
- **Hook (before the groove)**: a low held A with a fifth and an octave above it (45, 52, 57), slow attack. Quiet plucks counting in toward the turn.
- **Groove**:
  - pad: the chord, low-passed at about 1.4 kHz, slow attack
  - pluck arpeggio in eighth notes, pattern over the four chord tones: 1, 2, 3, 4, 3, 2, 3, 2. Each note has two quieter echoes, three quarters of a beat and one and a half beats later, panned opposite
  - bass: the root on beat 1 and a short note on the "and" of beat 3, low-passed at 600 Hz
  - from the second bar: kick on beats 1 and 3, a soft snap on 2 and 4, a very quiet eighth-note shaker
- **Ending**: the last chord's arpeggio runs upward once, with one long bass note.
- **Balance**: pad 0.30, arp 0.55, bass 0.50, drums 0.55. Fade in 0.2 s, fade out over the last second.

## 2. Feel-good product bed (20 to 40 s ads)

- **Key**: D major. **Progression**: G, A, F#m, Bm twice, then G, A, F#m, G, and a final D.
- **Electric piano** chords, strummed 12 ms apart: on beat 1 (long), the "and" of 2 (short), the "and" of 3, the "and" of 4.
- **Pad** under everything, **bass** following the root with an octave and a fifth as passing notes.
- **Drums** from bar 3: kick on 1 and the "and" of 3 (an extra one before 3 on odd bars), snap on 2 and 4, swung eighth hats (the off-beats 35 ms late), a sixteenth shaker.
- **Bells**: sparse pentatonic answers from bar 5, alternating two three-note motifs, panned left and right.
- **Ending**: a bar of G then A with rising hats and snaps, a 1.5 s noise riser, a soft boom, the final D chord and a rising bell run over the end card.
- **Balance**: keys 0.50, pad 0.30, bass 0.55.

## 3. Electronic cinematic industrial (lab tour, 2 min 16 s)

- **Tempo and key**: 100 BPM, D minor. 56 bars of 2.4 s. At 30 fps that is 18 frames a beat and 72 frames a bar, so every cut lands on a frame.
- **Sections** (bars): intro 1 to 4, establish 5 to 8, drop one 9 to 16, verse 17 to 24, break 25 to 28, drop two 29 to 36, three groove sections 37 to 48, final 49 to 52, outro 53 to 56.
- **Kick**: four on the floor in drops and grooves, with a pickup on the last half beat of every fourth bar. Sparser in verses (beats 1, 3 and a ghost before 4). Half-time in the establish section.
- **Clap** on 2 and 4, full in drops, half level in verses.
- **Hats**: sixteenths in drops with an accent pattern, open hats on the off-beats in the biggest sections, eighths in verses.
- **Machine ticks**: a sixteenth-note metallic pulse with an eight-step accent pattern, in the intro, establish, verses, break and quieter grooves. It fades in over the intro and out over the outro. This is what makes it sound industrial.
- **Bass**: a dull saw plus a brighter saw opened by a short envelope, plus a sine sub. **Pad**, **arp**, a **lead hook** in four-bar phrases that answers itself, **bells**.
- **FX**: a riser of about 0.9 s into each section change.
- **Mix**: see section 7. Tail fade 2.2 s.
- **Rebalance for phone speakers**: kick 0.95 to 0.60, drums 0.42 to 0.62, hats 0.20 to 0.42, bass 0.40 to 0.24, sub 0.60 to 0.34, pad 0.42 to 0.80, arp 0.27 to 0.58, lead 0.36 to 0.52, bell 0.30 to 0.46. A square layer one octave up was added to the bass.

## 4. Light techno bed (crypto safety reel, 27 s)

- 120 BPM, A minor. Kick, rolling bass, pluck arp, pad.
- Thinner under the presenter, a break on the word "Never", brighter on the "do this" section.
- Level: 14 percent of the voice.

## 5. High-energy promo (motion graphics film, 19 s)

- 145 BPM electronic.
- A 3 s build over the first scene, then the drop.
- The film's scenes are 3.3 s long. The track was written so a beat lands on each scene change.
- A big hit on the logo.
- Small synced sounds on typing, the button press, three ad cards, the tick, the LIVE pill and each chat message.

## 6. Fast recap (30 s, 4K)

- 120 BPM. At 30 fps that is 15 frames a beat.
- Every hit sits on a cut. One fast stop per year or chapter.
- The last 1.5 s holds on the landing frame, so the next video can cut in.

## 7. Synthesis and mix notes

**Sounds**

| Sound | Build |
|---|---|
| Kick | a sine that sweeps down in pitch over a few tens of milliseconds, short decay |
| Snap, clap | short bursts of band-passed noise, a clap being three bursts close together |
| Hat, shaker | noise high-passed at about 7 kHz with a 20 ms decay. Open hat: a longer decay |
| Pluck | a bright oscillator through a low-pass filter that closes quickly |
| Pad | several slightly detuned saws, low-passed, slow attack and release |
| Bass | a low-passed saw, a brighter layer shaped by a short envelope, a sine sub |
| Bell | a few sine partials at non-whole ratios with a long decay |
| Electric piano | a sine with a soft second partial and a touch of tremolo |
| Riser | filtered noise whose level and brightness rise over 1.5 s |
| Boom | a low sine thump with a noise tail |
| Tick | a very short metallic click |

**Buses and space**

- One bus per part. Pan parts gently left and right. Keep kick, bass and sub in the centre.
- Sidechain: each kick dips the other parts with the shape 1 - exp(-t / 0.11) over half a second. Depth: bass 0.62, sub 0.5, pad 0.5, arp 0.28.
- High-pass each part to keep the low end clean: bass 32 Hz, pad 160 Hz, lead 220 Hz, arp 260 Hz, bells 300 Hz, percussion 500 Hz.
- Reverb: a long one (about 2.3 s) for pad, lead, bells, arp and FX, and a short one (about 0.7 s) for drums. A simple reverb is a convolution with band-passed noise that decays exponentially.
- Ping-pong delay on lead, arp and bells: 0.45 s, feedback 0.42, six taps, each tap low-passed at 3.8 kHz.

**Master**

- High-pass the mix at 27 Hz.
- Set the level from the 99.9th percentile of the signal, not from a stray peak.
- A look-ahead limiter with a ceiling near 0.89, 4 ms look-ahead, 120 ms release. An earlier version used a gentle tanh soft clip.
- 10 ms fade in at the very start.

**Measure every render**: integrated loudness and peak, a spectrum picture, band energy per section, left and right correlation, kick peaks against the grid.
