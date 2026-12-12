# 06. The scroll story, the scene and the characters

This is the part people remember. A blue section sticks to the screen and a small illustrated play runs in four steps as the visitor scrolls. Code: `SCENE` in `build.py`, "the story" and "scene parts" in `style.css`, the first block of `app.js`.

## Contents
1. How the pinning works
2. Layout of the pinned stage
3. Scroll to step: the arithmetic
4. One attribute drives everything
5. The scene: coordinates and layers
6. What happens in each step
7. The rigged character
8. The mascot
9. How to draw a new scene for another product
10. What was tried and rejected

---

## 1. How the pinning works

No library. Three CSS rules do it:

```css
.pin .story{height:430vh}                                   /* the section is 4.3 screens tall (400vh on phones) */
.pin .stage{position:sticky;top:0;height:100vh;height:100svh;padding:0;overflow:hidden}
```

The section is tall, the stage inside it is one screen high and sticky, so it stays on screen while the visitor scrolls through the section's height. The script only reads how far through the section the scroll is and sets a step number.

- Class `pin` is put on `<html>` by the script, and only when the screen is at least 540px high. Without the class (no scripts, or a phone held sideways) the section is a normal block that shows the heading, the finished scene and the four steps as a list.
- `100svh` (small viewport height) is used so the stage does not change height when a phone's address bar slides away. `100vh` stays before it as a fallback.
- 430vh gives each of the four steps about 0.8 of a screen of scrolling. Shorter feels rushed; longer makes people think the page is stuck.

## 2. Layout of the pinned stage

```css
.pin .stage-in{height:100%;max-width:var(--max);margin:0 auto;padding:92px var(--g) 30px;
  grid-template-columns:minmax(0,.82fr) minmax(0,1.18fr);
  grid-template-rows:auto minmax(0,1fr) auto;gap:0 clamp(20px,3vw,48px)}
.pin .st-head {grid-column:1;grid-row:1}          /* eyebrow and heading */
.pin .steps   {grid-column:1;grid-row:2;align-self:center;position:relative;display:block;height:clamp(200px,31vh,290px)}
.pin .st-scene{grid-column:2;grid-row:1/3;min-height:0;position:relative}
.pin .scene   {position:absolute;inset:0;width:100%;height:100%}
.pin .prog    {grid-column:1/-1;grid-row:3}       /* progress line */
```

Things that matter:
- The scene box has `min-height:0` and the SVG inside is `position:absolute; inset:0`. Without this the SVG's natural size decides the row height and the picture comes out tiny or pushes the stage taller than the screen.
- The four step texts are stacked on top of each other (`position:absolute; inset:0`) in a box of fixed height; only the current one is visible. Changing step moves no layout.
- Sizes inside the stage use `min(vw, vh)` clamps so nothing overflows on a short laptop screen (tested at 1366×600).
- Top padding 92px clears the fixed header.

**Phones (899px and below)**: one column with rows heading, scene, step text (150px high), progress. The step number and title sit side by side, the sentence below them.

**Step text**: a giant outlined number (`color:transparent; -webkit-text-stroke:1.5px rgba(255,255,255,.5)`), a title of one word, one sentence of at most 34 characters per line.

**Progress**: a counter ("02 / 04"), a 2px line with a white fill that grows, and four dots at 0, 33.333%, 66.666% and 100% with a tiny uppercase label under each. First and last labels are aligned to the line's ends so they do not stick out.

## 3. Scroll to step: the arithmetic

```js
sTop = story.getBoundingClientRect().top + scrollY;
sLen = Math.max(1, story.offsetHeight - (pin ? stage.offsetHeight : vh));
const p = clamp01((scrollY - sTop) / sLen);            // 0 at the moment the stage sticks, 1 when it lets go
const s = Math.min(4, 1 + Math.floor(p * 4));          // steps 1 to 4, a quarter of the distance each
fill.style.transform = 'scaleX(' + Math.min(1, p * 4 / 3) + ')';   // the line reaches dot k exactly when step k starts
```

- `sLen` uses the stage's own height, not `innerHeight`. On phones `innerHeight` changes while the address bar slides, which made the steps jitter.
- The fill is `p * 4 / 3` because step k begins at `p = (k-1)/4` while dot k sits at `(k-1)/3` of the line.
- A dot is a shortcut: clicking dot i scrolls to `sTop + sLen * (i + .45) / 4`, the middle of that step. Dots get an invisible larger hit area (`::before` with negative insets) for fingers.
- The work runs inside `requestAnimationFrame`, at most once per frame, from a passive scroll listener (file 07).

## 4. One attribute drives everything

The script writes only `story.dataset.step = s`. Every pose and every prop reacts through CSS selectors such as `.story[data-step="3"] .tick{…}`. Moving between steps in either direction works by itself, because CSS transitions run from whatever the current state is.

This is the key design choice. Do not animate the scene from JavaScript.

## 5. The scene: coordinates and layers

One inline SVG, `viewBox="88 24 656 520"`, with `role="img"` and an `aria-label` that describes the whole play in one sentence. The view box is cropped tight around the content so the picture is as large as possible in its column.

Layers in drawing order (later is on top):

| Layer | Class | Where | Notes |
|---|---|---|---|
| Soft glow and disc | | centre 480,285 | radial gradient, white at 24% to 0 |
| Ground shadows | | under character (172,525) and under cards (496,498) | dark blue ellipses |
| Dotted path from hand to mascot | `.arc` | 318,236 to 538,164 | `stroke-dasharray="2 10"`, round caps |
| Mascot | `.s-brain` | upper right, 520,58, 190 wide | nested `<svg>` with the same inside as everywhere else |
| Three sparkles | `.spk k1 k2 k3` | around the mascot | each inside a `translate` group so the path can scale around its own centre |
| Three ad cards | `.card c1 c3 c2` | x = 330, 566, 448; y = 292 | the middle card is drawn last so it is on top |
| Phone frame, tick, LIVE pill, platform pills | `.pop frame`, `tick`, `live`, `pf pi pt pw` | around the middle card | all start hidden and small |
| Seven chat bubbles | `.wa w1…w7` | start near 384,270 to 384,432 | fly up and left toward the character |
| Character | `.owner > .o-body` | stands at x 172, feet at y 522 | see section 7 |
| Flying pill "About my business" | `.lnk` | starts at 290,222 | flies to the mascot in step 1 |

Each card is a white rounded rectangle, an `<image>` of an ad poster with `preserveAspectRatio="xMidYMid slice"`, and a white rounded stroke over the picture's edge that gives the photo rounded corners without a clip path.

All colours inside the SVG are written as hex values. Text inside the SVG sets `font-family="Archivo,sans-serif"` on the element.

### `transform-box`, the rule that makes SVG parts move correctly

- Parts that rotate or scale around a **point given in scene coordinates** (arms, head, body, cards, pops): `transform-box:view-box` and `transform-origin:<x>px <y>px`.
- Parts that scale around **their own centre** (eyes, sparkles, badge, flying bubbles, flying pill): `transform-box:fill-box; transform-origin:center`.

Without `transform-box`, browsers disagree about what a percentage or pixel origin means inside SVG.

## 6. What happens in each step

| | 1 Shared | 2 Made | 3 Approved | 4 Live |
|---|---|---|---|---|
| Character | holds a phone out toward the mascot | hand to chin, head tilts 5° toward the mascot | points at the middle card, head tilts 4° | both arms up, eyes turn to happy arcs, grin, brows lift, whole body hops |
| Mascot | bobs | wiggles fast, three sparkles twinkle | bobs | bobs |
| Cards | hidden: shrunk to 15% and parked at the mascot | fly out to their places one after another (0, .12s, .24s) | side cards dim to 42% and shrink to 92%; the middle card lifts 16px and grows to 114% | side cards slide away and fade; the middle card stays lifted |
| Props | dotted path visible; a white pill flies from the hand to the mascot every 2.4s | | green tick pops on the middle card (after .35s) | phone frame around the card, LIVE pill, four platform pills popping in order (.3s, .45s, .57s, .69s, .81s), seven chat bubbles flying to the character on three paths, a "9+" badge pulsing above the raised phone |

Selectors, all of the same shape:

```css
.story[data-step="1"] .c1{transform:translate(237px,-211px) scale(.15)}     /* park at the mascot */
.story[data-step="3"] .c2,.story[data-step="4"] .c2{transform:translateY(-16px) scale(1.14)}
.story[data-step="3"] .tick{opacity:1;transform:none;transition-delay:.35s}
.story[data-step="4"] .wa{animation:wa 2.8s var(--ease) infinite}            /* loops only while this step is on */
```

- Things that happen once per step are **transitions** (cards, pops, arm poses).
- Things that repeat while a step is on are **animations** attached by the step selector (flying pill, flying bubbles, hop, pulse). They stop when the step changes because the selector no longer matches.
- Stagger is `transition-delay` or `animation-delay` on the individual parts.
- Flying bubbles use three keyframe sets with different end points (`wa`, `wa2`, `wa3`) and delays of .4s, so the stream looks irregular.

## 7. The rigged character

A founder drawn in the same flat style as the rest of the page: navy blazer over a white tee, cream trousers, white trainers, glasses, short beard. About 430 units tall in scene coordinates.

**Structure**

```
g.owner
  g.o-body                      origin 172,522 (between the feet): the whole body hops from here
    trousers, trainers, belt, tee, blazer, lapels, buttons, neck
    g.o-head                    origin 172,176 (base of the neck): tilts
      ears, face, beard, moustache
      path.o-calm               closed smile (default)
      path.o-grin               open grin (step 4)
      nose, hair, hair highlights
      g.o-brow                  both brows, lift 3.5px in step 4
      g.o-open > g.o-eye ×2     open eyes; each blinks around its own centre
      g.o-joy                   two upward arcs (step 4)
      glasses, bridge, temples
    g.ua.ua-l  (upper arm, origin 133,208 shoulder)
      g.fa.fa-l (forearm and hand, origin 132,272 elbow)
    g.ua.ua-r  (origin 211,208)
      g.fa.fa-r (origin 212,272)   holds a phone
    g.o-badge                   "9+" badge, upright, at 246,42
```

- An arm is two nested groups. Rotating the upper arm carries the forearm with it; rotating the forearm bends the elbow. Two numbers per arm make any pose.
- Arms are drawn after the torso so they pass in front of it.
- The badge is **not** inside the arm group. When it was, it rotated with the raised arm and read as "+6". It sits at the place where the raised phone ends up, and only appears in step 4.

**Poses** (degrees; negative is counter-clockwise on screen)

| Step | `ua-r` | `fa-r` | `ua-l` | `fa-l` | head |
|---|---|---|---|---|---|
| 1 | -30 | -96 | 6 | -8 | 0 |
| 2 | -8 | -30 | -44 | -134 | -5 |
| 3 | -62 | -22 | 8 | -12 | 4 |
| 4 | -148 | -14 | 146 | 18 | 0 |

Limbs and head move with `transition:transform .9s var(--ease)`. Face parts swap by opacity in .3s.

**How to find a pose**: set the attribute by hand in the browser, change the two angles of one arm until the hand is where the story needs it, and write the numbers down. Check that the hand does not pass through the face on the way from the previous pose.

**Drawing rules for a character in this style**
- Flat fills, no outlines except thin detail strokes (lapel edges, pocket lines, glasses).
- Two tones per material (blazer `#1B2F4E` with lapels `#2B4875`, arms `#243C63`) so overlapping parts stay readable.
- Head a little large for the body. Features simple: ellipse eyes with one highlight, one curved line for the nose.
- Give the character a reason to hold something that connects it to the story (here, a phone).
- No real brand marks on props. A fruit logo on a laptop was removed.
- Skin, hair and clothes are plain hex values at the top of the paths, so a different person is a matter of changing a few colours and the hair path.

## 8. The mascot

The brand's logo contains a pink brain, so the brain became a small character that appears in the hero, in the story, in the closing card and in the film.

- The body is one image, `assets/img/brain.webp` (600×570, transparent, 13 KB): a flat pink cloud shape with the logo's network lines and dots.
- The face is live SVG on top of the image, in a 200×190 view box: two cheek circles (`#E8718F` at 55%), two eyes (dark ellipse with a white highlight) in groups with class `eye`, and a curved smile.
- `.eye` blinks: `transform:scaleY(.08)` for a moment every 4.6s, with `transform-box:fill-box; transform-origin:center`.
- States: idle `bob` (5.2s, 14px up, rotate ±3°); "thinking" (`think`, .5s wiggle) with sparkles twinkling beside it.
- One function, `brain_inner()`, returns the inside of the mascot. The page and the film both call it, so the character is identical everywhere.

A logo element with a simple silhouette makes a good mascot. Give it only a face and two or three states. Do not add limbs unless the story needs them.

## 9. How to draw a new scene for another product

1. Write the play as four lines: who does what in each step. One actor (the customer), one helper (the mascot or product), one object that changes (here, the ads).
2. Sketch positions on a 656×520 grid: actor on the left third, helper upper right, the object in the middle and lower right. Leave the left column of the page for text.
3. Draw the final state first (step 4). That is what ships in the HTML and what visitors without scripts see.
4. For each earlier step, list what differs from the final state: hidden, moved, dimmed, different pose. Write those as `.story[data-step="n"] …` rules.
5. Add one repeating motion per step so the scene is never frozen while the visitor reads.
6. Test by setting the attribute by hand: `document.querySelector('#how').dataset.step = 2`.
7. Check the scene at phone width. Text inside the scene must still be readable at about 330px wide; if not, remove it or enlarge it.

## 10. What was tried and rejected

| Attempt | Why it was dropped |
|---|---|
| A flat, faceless shop-owner figure | The owner wanted a believable founder with expression who reacts to messages |
| Cut-out pictures of a supplied character sheet, upscaled and cross-faded between poses | Looked pasted on: the style did not match the flat scene, edges were soft, and a cross-fade between poses is not movement |
| A photoreal or 3D person | Cannot be drawn in code. Say so plainly and offer the vector character instead. |

The lesson: a character that must change pose on scroll has to be made of parts that can move. Draw it as vector groups in the page's own style.
