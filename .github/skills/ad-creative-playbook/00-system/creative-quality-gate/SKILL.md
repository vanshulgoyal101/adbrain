---
name: creative-quality-gate
description: "The gate that stops generic, lifeless or AI-looking ads before a client sees them: a definition of slop, the tells to look for in picture, motion, sound and words, a ten-point scorecard with kill rules, the automated checks, and the human tests. Use it on every concept before production and on every finished ad before delivery, and whenever work feels flat, templated, cold or fake."
---

# Creative quality gate

An ad passes this gate or it does not ship. The gate runs twice: on the **concept** (before any render) and on the **finished ad**.

## What slop is

Slop is work nobody decided. Every choice was the default: the first idea, the stock composition, the smooth voice, the safe line. It can be technically clean and still be slop, because nothing in it is specific to this brand, this viewer or this moment.

Research on rejected AI ads uses the same words again and again: flat, out of touch, cold, bloodless, uncanny, a shortcut (`effectiveness-evidence`). People now spot the cues quickly and punish the brand.

The opposite of slop is **a decision you can point at**: this odd detail, this pause, this colour, this one true sentence.

## Tells

These lists are house judgement, built from the research above and from craft experience. Any tell found in a finished ad is fixed or the shot is cut.

**Idea**
- It would work unchanged with a competitor's logo.
- It can be summed up only as "product, benefits, call to action".
- It needs the voice-over to make sense.
- It borrows a trend with nothing of the brand in it.

**Picture**
- Waxy skin, perfect teeth, dead or over-bright eyes, hair that melts into the background.
- Hands, text, logos or product details that are slightly wrong.
- Everything in focus, evenly lit, centred, symmetrical, glossy.
- The same teal and orange grade, the same golden hour, the same "diverse team smiling at a laptop".
- Objects floating in an empty gradient with no surface, shadow or place.
- Textures that are too clean: no dust, no grain, no wear.

**Motion**
- Slow drifting camera on every shot, with nothing happening.
- Motion with no weight: things glide, cloth and liquid behave oddly, people slide instead of step.
- Shapes that morph between frames. Background details that change.
- Every element enters the same way, at the same speed.
- No cut lands on a sound or a word.

**Sound**
- A voice with perfect, even delivery and no breath, no smile, no hesitation.
- Library-sounding music that ignores the picture.
- No room tone, no object sounds, no silence.
- Sound effects on everything.

**Words**
- "Unlock", "elevate", "revolutionise", "seamless", "game-changer", "take it to the next level".
- Three adjectives where one fact would do.
- Lines nobody would say out loud to a friend.
- A claim with no number, name or example behind it.

**Structure**
- The same arc as the last ten ads: hook question, three benefits, call to action.
- Nothing unexpected after the hook.
- An ending that only repeats the logo.

## The scorecard

Score each line 0 to 3. Template: `templates/creative-scorecard.json`.

| # | Dimension | 0 | 3 |
|---|---|---|---|
| 1 | Idea | no idea, only a format | one clear idea that can be retold in a sentence |
| 2 | Truth | could be about anyone | built on a specific truth about this buyer |
| 3 | Distinctive | swap the logo and nothing changes | recognisable as this brand with the logo covered |
| 4 | First second | starts slowly or generically | frame 1 would stop a thumb with the sound off |
| 5 | Feeling | none | a real smile, wince, gasp or nod |
| 6 | Picture craft | any tell from the lists | deliberate light, composition, texture. Nothing reads as AI |
| 7 | Sound | default voice, wallpaper music | voice with character, sounds that belong, music cut to picture |
| 8 | Rhythm | flat | builds, breaks and lands. Something changes when attention would drop |
| 9 | Clarity | message or action unclear after one view | brand, message and action recalled after one view |
| 10 | Honesty | an unproven claim or hidden fake | every claim confirmed, people real or disclosed |

**Kill rules**

- Any 0 on lines 1, 6, 9 or 10: reject.
- Total under 21 of 30: rework before anyone outside sees it.
- 21 to 25: ship as a test variant, not as the lead.
- 26 or more: lead creative.

Score without mercy. A model scoring its own work scores high. Where possible, a second model or a person who did not make the ad fills in the card.

## Automated checks

| Check | Tool | Fails when |
|---|---|---|
| Life | `scripts/pacing_report.py --profile ad` | nothing changes in the first second, long dead stretches, a flat energy strip |
| Sameness | `scripts/variant_similarity.py` on the whole set | two variants read as the same creative |
| Sound | `scripts/loudness_check.py` | voice buried or levels off target |
| Safe zones and specs | `scripts/safe_zone_overlay.py`, `scripts/validate_export.py` | text under the interface, wrong format |
| Words | a search of script and copy for the banned word list above | any hit |

Numbers find dead ads. They cannot find good ones. A person still watches.

## Human tests

Cheap, fast, and worth more than any score.

1. **One-second test.** Show frame 1 for a second. Can the viewer say what it is and do they want to see more?
2. **Mute test.** Watch with no sound. Is the message still there?
3. **Blind brand test.** Cover the logo. Whose ad is it?
4. **Retell test.** After one view, ask for the ad in one sentence, and the brand.
5. **Scroll test.** Put it between two real posts on a phone. Does it stop the thumb or look like an ad to skip?
6. **AI test.** Ask "was any of this made with AI?". If people point at a shot, fix or cut that shot.
7. **Cringe test.** Would the client's own staff share it without apology?

Three people from the target market beat ten colleagues.

## The concept gate, before production

A concept goes ahead only if it has:

- [ ] a one-sentence idea that is not "show the product and list benefits"
- [ ] the specific truth it stands on, and where that truth came from (a review, a call, a comment, a founder story)
- [ ] the feeling it is after
- [ ] the first frame, described
- [ ] one thing the viewer has not seen before
- [ ] its brand codes, present from the first seconds
- [ ] a reason for every use of AI, or AI that will be invisible
- [ ] a look that differs from the other concepts in the set

## When an ad fails

Do not polish a failed idea. Go back to `concept-development`. Polish fixes lines 6 to 8. Only a new idea fixes lines 1 to 5.
