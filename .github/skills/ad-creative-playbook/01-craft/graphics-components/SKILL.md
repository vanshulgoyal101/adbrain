---
name: motion-graphics-components
description: "Catalogue of on-screen graphic components that were built for real ads and explainers (counters, stamps, chips, cards, checklists, phone mockups, labels and more), with a table that maps what is being said to the graphic that should appear. Use it when deciding what to show for a line of script, when a section of a video has nothing on screen, or when building a reusable graphics library."
---

# Graphics components

A graphic appears because the voice said something that it can show. Start from the words.

## What is said, what to show

| The voice says | Show |
|---|---|
| The speaker's name | a big name, a small portrait card, a role pill |
| The brand name | the real logo file. Never redrawn |
| A list of services or features | one icon tile per item, each appearing on its word |
| A number ("100+ clients") | a counter that rolls up to it, inside an accent pill |
| A price or amount ("₹78,000") | a count-up in large lining figures |
| A discount ("10 percent off") | a rotating badge. One was built from the logo's own sun shape |
| "Our videos", "our work" | cards that play the real work clips |
| Formats or categories | tabs, with a matching visual for each |
| "Clients", "businesses" | a wall of real client logos |
| "Audience", "grow" | a simple network and a rising chart with no numbers on it |
| Steps ("write it down, keep it offline, store it safe") | a row of outlined chips that light up one by one |
| A checklist of what is included | step pills, then ticks appearing |
| Things not to do | white cards with a red X badge, one per item |
| A warning or verdict | a stamp that lands hard, tilted 3 to 6 degrees |
| News or urgency | a tag ("ALERT"), a headline, coloured frame edges |
| A cost going up, then down | a red tag with an up arrow, later a green tag with the fixed state |
| An objection ("costly?") | a question tag, then an answer tag ("loan available") |
| "Message us", "DM us" | a chat field with the keyword typing itself |
| "Call us" | a raised button with the number, pressed twice, with a shine passing over |
| "On your phone", "it goes live" | a phone mockup with the ad inside, a LIVE pill, platform chips, chat bubbles arriving |
| "You approve", "you control" | a control panel: a slider that moves, a switch a cursor presses and that turns green, a tick |
| "It makes it for you" | a progress ring filling, then cards fanning out |
| A place or part being named | a thin label with a leader line to the part |
| A process in a machine | an animated diagram: scan line sweeping, path drawing, points appearing |
| A source or quote | a browser card or excerpt card with the key phrase highlighted, and a small "sources" tag |
| The last line | a call-to-action pill, then the end card |

If a line has no natural graphic, show footage. Do not decorate.

## Components by family

### Hook and alert

- **Stamp**: capitals, rounded outline, tilted. Drops in with a small shake. Used for "BAND HONE WALI HAI?", "FAKE", "PART 2", "DEMOTED".
- **Tag**: small solid pill at the top: "BREAKING NEWS", "SOLAR ALERT".
- **Coloured frame edges** in the alert colour during the hook only.
- **Black and white treatment** of the hook shot, colour returning at the turn.

### Proof

- **Counter** with a caption above ("electoral malpractices 100+", "Touches on your phone: 0").
- **Logo wall**, **work cards**, **photo card** with the brand logo in a corner.
- **Checklist** with ticks.

### Explanation objects (2.5D, drawn in code)

Built for a crypto safety reel, in white, silver and black with one accent per idea:

- a phone wallet whose balance drains to $0.00 while coins fly out
- twelve word chips that turn into a gold key; the key opens a locked wallet
- a word grid that counts to 12, then grows to 24
- a fake website asking for the phrase, with a red X
- a phone screenshot flying to the photo library, with a red X
- a fake "Customer Support" chat with a FAKE stamp, on a light scene
- paper with handwritten words, a Wi-Fi off icon, a safe door closing

Sample words on screen are placeholders ("ocean, maple, tiger"), never real secrets.

### Interface pieces

Cursor (travels in, presses, leaves), button press with ripple, typing with caret, progress ring, slider, switch, tabs, chat bubbles, phone frame, input bar. Build them once as page components.

### Canvas explainer kit

Label, year tag, photo card with name strip, stamp, panel card with coloured header, sign plate, browser card, excerpt card, flat icons, connectors (dashed, solid, arrows), hand-drawn circle, strike with X, counter, sources tag. Specification: `02-video-formats/canvas-documentary`.

### Technical brand kit

- Footage in rounded cards over the brand background, with a soft shadow and a thin glowing outline.
- A thin accent line that grows in before a title.
- Small tracked labels in two corners (section on the left, context on the right).
- Scan line, point labels, tracking map, weld path drawing.
- Logo reveal by a light sweep.

### Signature device

One motif that runs through the whole film and belongs to the brand. A studio's brand film carried a thin editing timeline along the bottom: a mono timecode counting at 24 fps, a glowing playhead crossing the whole film, a small diamond keyframe at every scene cut. It tied the film to what the studio does.

### B-roll layouts

- Full-screen B-roll (the default).
- Split screen: speaker on one half, B-roll on the other.
- Grid of small clips for "many people do this".
- Small photo card over live action, when only a still exists.

## Rules

- **One accent colour per idea.** Red for loss or danger, gold for money, green for the safe step, brand accent for the brand.
- **Real assets only.** Real logos, real work clips, real numbers.
- **No numbers on decorative charts.**
- **Consistent kit.** Corner radius, border width, shadow and type are the same on every component of a video.
- **Never over the face or the product.**
- **Sources tag** whenever third-party material is on screen.
- **Density.** In an ad, one component at a time, cleared before the next idea. In an explainer, about one new element every 3 to 4 seconds, and they stay.
- **Draw in code when possible** (SVG, CSS, canvas). Exact colours, sharp at any size, no rights questions.
