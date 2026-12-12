# 05. Page sections, one by one

For each part: what it is for, how the markup is shaped, the values that matter, how it changes on phones, and what state it ships in. Exact code is in `example/site/build/build.py` and `style.css`.

## Contents
0. Rules that hold for every section
1. Header and phone menu
2. Hero
3. Control section with the demo panel
4. Story (summary; details in file 06)
5. Example ads row
6. Ad player
7. Pricing
8. FAQ
9. Closing card
10. Footer
11. Phone bottom button

---

## 0. Rules that hold for every section

- Each `<section>` (and the footer) carries `data-head="light"` or `data-head="dark"`. The script reads the section under the header and switches the header's colours to match.
- Sections that the navigation links to have ids: `#top`, `#control`, `#how`, `#ads`, `#pricing`, `#faq`.
- Content sits in `.wrap`.
- Elements that should rise into view carry class `rv`, with `d1`, `d2`, `d3` for a stagger of .1s each. Without scripts they are simply visible, because the hiding rule is `.js .rv`.
- **The HTML ships in its final state.** The story has `data-step="4"`, the hero art has classes `live c1 c2`, the typed sentence is fully written, all four progress dots are on. Scripts rewind these to the start when they run. A visitor without scripts sees a complete page.
- Decorative things have `aria-hidden="true"`. Pictures that say something have real `alt` text.
- Images always have `width` and `height` attributes (so the page does not jump while loading), and `loading="lazy" decoding="async"` when they are below the first screen.

## 1. Header and phone menu

```html
<header class="top" id="bar" data-theme="light">
  <a class="logo" href="#top" aria-label="Brand, back to top">
    <img class="l-light" src="assets/img/logo-on-light.png" alt="Brand" width="935" height="390">
    <img class="l-dark"  src="assets/img/logo-on-dark.png"  alt=""      width="935" height="390"></a>
  <nav class="pillnav" aria-label="Sections"><a href="#how">How it works</a>…</nav>
  <div class="top-act"><a class="signin" href="…">Sign in</a><a class="btn btn-top" href="…">Start free →</a>
    <button type="button" class="menu-btn" id="menu-btn" aria-expanded="false" aria-controls="menu" aria-label="Menu"><i></i></button></div>
</header>
<nav class="menu" id="menu" aria-label="Menu" hidden> …links… <a class="btn btn-navy" href="…">Start my free trial →</a></nav>
<div class="menu-shade" id="menu-shade" hidden></div>
```

- The header is `position:fixed`, has **no background of its own**, and sits at `z-index:60`. Padding `14px var(--g)`, reduced to 10px once the page has scrolled 24px (class `scrolled`).
- **Two logo files are stacked** in a 108×45 box and cross-fade by opacity when `data-theme` changes. One has dark letters (for light sections), one has light letters (for dark sections).
- The pill navigation is glass (file 03). On dark sections it becomes `rgba(255,255,255,.16)` with white text.
- The header button is glass at the top of the page, turns solid ink once scrolled, and turns white on dark sections.
- At 900px and below: the pill navigation and Sign in hide, the round menu button (44×44) appears. At 420px and below the logo shrinks to 96×40.
- The menu button's three lines are one `<i>` with `::before` and `::after`; when open, the middle fades and the two others rotate into an X.
- The menu is a white sheet fixed to the top (`z-index:55`, under the header so logo and button stay visible), `padding:84px var(--g) 26px`, bottom corners 28px. Closed: `transform:translateY(-104%)` and `visibility:hidden`. Open: `transform:none`. Links are 21px, weight 650, width 118%, with a hairline under each, and a full-width primary button at the end.
- A shade (`rgba(4,41,71,.35)`, `z-index:54`) covers the page behind and closes the menu when tapped.
- While the menu is open the header gets class `menu-open`, which forces the dark-letter logo and the solid button, because the sheet behind is white.

## 2. Hero

Purpose: say the promise, offer one action, and show the product working, all without scrolling.

Layout: a two-column grid `minmax(0,1.08fr) minmax(0,.92fr)`, copy on the left, picture on the right, vertically centred, `min-height:100svh` (with `100vh` before it as a fallback), top padding 110px for the header, bottom padding `clamp(90px,12vw,170px)` for the wave.

**Background layers, back to front**
1. Sky gradient with a pale glow behind the phone.
2. `.hero-word`: two huge words ("your", "ads.") in white at 17% opacity, centred, the second pushed right by half an em. It moves down slowly while scrolling (`--py` set by the script, 22% of scroll), on desktop only.
3. The grid with copy and picture (`z-index:2`).
4. The wave at the bottom (`z-index:3`).

**Copy, top to bottom**
1. `.chip`: a small glass pill with a pink dot and four words that say who the product is for.
2. `<h1 class="h h1">`: a `<span>` line in bold and an `<em>` line in light italic, each `display:block`.
3. `.lead`: two or three plain sentences, max 44 characters wide.
4. `.hint`: a short italic note with a hand-drawn curved arrow that bobs 5px, pointing at the bar below ("Write about your business here"). `aria-hidden`, because the bar has its own label.
5. `.linkbar`: **a link styled as an input**. White pill, 66px high, max 520px wide: pencil icon, a text area where a sentence types itself with a blinking caret, and a dark button inside the pill ("Make my ad →"). The whole pill is one `<a>` to the sign-up page. The typed text is right-aligned inside a clipping box so the end of the sentence, where the caret is, stays visible when space is short.
6. `.fine`: one line of small print with the offer in bold and a link to pricing.

Be clear with the owner that the bar is not a real field: it shows what the product will ask and leads to the real form. If a real field is wanted, it needs a form target.

**Picture (`.hero-art`)**, a positioned box `clamp(500px,72vh,650px)` high with two variables that everything else is placed from: `--pw` (phone width, `clamp(196px,18.4vw,256px)`) and `--cx` (phone centre, 46%).
- `.phone`: a dark body (`#0B2B4A`, radius 38px, padding 9px) holding a white screen (radius 30px). Inside the screen: a top row like a social post (round avatar, name, "Sponsored", three dots), a 9:16 media box with the film `<video muted playsinline loop preload="metadata" poster="…">`, and a bottom row with a two-line offer and a small blue button.
- `.hero-m`: the mascot, lower left of the phone, bobbing, with a soft drop shadow.
- Three sparkles near the mascot, hidden until the mascot "thinks".
- `.h-live`: a white chip, upper right, with a green dot and the platforms. Fixed width 204px so the text wraps to three lines predictably.
- `.h-b1`, `.h-b2`: two chat bubbles to the right of the phone with a green chat icon. `width:max-content` with a `max-width`, otherwise an absolutely placed bubble collapses to one word per line.
- All floats start hidden (`opacity:0`, moved down 14px, scaled .9) and appear when the picture has class `live`, `c1`, `c2`. The script sets these classes from the film's clock (file 07).
- Positions use `min(...)` guards such as `left:min(calc(var(--cx) + var(--pw)/2 - 44px), calc(100% - 186px))` so floats never leave the column at tablet widths.

**Phones (899px and below)**: one column, copy centred, picture 462px high under the copy with the phone at 50% and 190px wide, mascot pinned with `left:max(0px,calc(50% - 196px))`, chip and bubbles pinned to the right edge. At 480px and below the link bar wraps: the sentence gets the first row and the button fills the second row, radius changes from pill to 28px.

## 3. Control section with the demo panel

Purpose: answer "do I lose control?" with one object the visitor can touch.

Layout: three columns `minmax(0,1fr) auto minmax(0,.9fr)`: copy, panel, three callouts. Cream background, wave to the story at the bottom.

**Copy**: eyebrow, heading with accent, one sentence, a secondary button that scrolls to the story.

**Panel** (`#panel`), a white card `clamp(250px,24vw,300px)` wide, radius 30px:
1. `.p-ad`: an almost square crop of one example ad with a small label ("Ad 2 of 3").
2. A row: label "Daily limit" and, on the right, a minus button, the amount in an `<output>`, a plus button.
3. `<input type="range" class="p-range">` styled by hand: 6px track whose filled part is a gradient stop driven by the variable `--p`, a 22px white thumb with a 3px blue ring. Firefox uses `::-moz-range-progress` instead of the variable.
4. `.p-week`: "About $140 for 7 days. Change it any time." The number updates with the slider.
5. A row: state word ("Paused" or "Live") and a switch (`role="switch"`, `aria-checked`).
6. A full-width button ("Approve and go live" or "Pause this ad").
7. `.p-try`: "Try it. This is a demo." Always say this when a control does nothing real.

Class `on` on the panel turns the switch green, moves its knob, colours the state word and softens the button.

**Ring badge** (`.ring`): 118px, placed at the panel's upper left corner, overlapping it. An SVG with text on a circular path (`<textPath>` with `textLength="306" lengthAdjust="spacing"` so the words close the circle exactly) turning once per 22s, and a blue disc in the middle with two short words. The path is a full circle of radius 50 in a 120 box. When the words change, keep them about the same length or adjust `textLength`.

**Callouts**: an ordered list. Each item: a small number ("01"), a title, one sentence. A 1px line sticks out to the left of each item toward the panel (`::before`), so the labels read as pointing at the object.

**Phones**: one column, everything centred, panel `min(84vw,310px)`, the pointer lines hidden, ring moved inward (and again at 380px).

## 4. Story (summary)

A blue section that pins to the screen for about four screens of scrolling while four steps play. Left: heading, a giant outlined step number, step title and one sentence. Right: the illustration. Bottom: a progress line with four dots that are also buttons.

Without scripts, or on screens shorter than 540px, the section is a normal block: heading, the illustration in its final state, and the four steps as a list.

Full details: file 06.

## 5. Example ads row

```html
<div class="rail" id="rail" tabindex="0" aria-label="Example ads"><ul class="rail-track">
  <li class="tile" data-v="assets/ads/ID-loop.mp4">
    <button type="button" data-id="ID" aria-label="Watch example ad 1">
      <img src="assets/ads/ID.webp" alt="" width="540" height="960" loading="lazy" decoding="async">
      <span class="play">Watch</span></button></li> …
</ul></div>
<p class="ads-note wrap">These example ads were made by <a href="…" target="_blank" rel="noopener">studio.com ↗</a></p>
```

- Tiles are 9:16, `clamp(150px,15.4vw,214px)` wide, radius about 22px, with every second tile pushed down 26px for rhythm.
- Each tile shows its poster image first. The script adds a muted looping `<video>` on top only when the tile is on screen, and fades it in when it really plays (class `live`).
- Each tile is a `<button>` so it works with keyboard and screen readers. A small white "Watch" pill with a play triangle sits at the lower left.
- **Desktop**: the script clones all tiles once, adds class `go`, and the track moves left forever (`translateX(calc(-50% - half the gap))` over 46s). Edges fade out with a mask gradient. The row pauses on hover and while the player is open (class `hold`).
- **Touch or 700px and below**: no clones and no movement. The row is a native horizontal scroller with `scroll-snap-type:x mandatory`, tiles `min(58vw,236px)` wide and snapping to centre.
- Without scripts: a plain scrollable row of posters.
- Under the row: one centred line crediting who made the ads, with a link that opens in a new tab.
- The sub line tells visitors the tiles can be opened ("Tap any ad to watch it").

## 6. Ad player

```html
<div class="viewer" id="viewer" hidden>
  <div class="v-card" role="dialog" aria-modal="true" aria-label="Example ad">
    <video id="v-video" playsinline controls preload="none"></video>
    <button type="button" class="v-x" id="v-x" aria-label="Close"></button>
    <a class="v-by" href="…" target="_blank" rel="noopener">Made by <b>studio.com</b> ↗</a>
  </div></div>
```

- The owner asked that an opened ad must not cover the whole screen. The card is `width:min(82vw, calc(72vh * 9 / 16), 380px)`: never wider than 82% of the screen, never taller than about 72% of it, never more than 380px. Measured: it covers 54% to 60% of a phone screen and 13% to 23% of a desktop screen.
- Behind it: a navy shade at 50% with a 6px blur, so the page stays visible.
- The card is a dark phone-like frame (radius 30px, 8px padding) around a 9:16 video with native controls, a round white close button hanging off the upper right corner (44px, a touch-sized target), and a small credit line under the video.
- Opens with a fade and a small rise (`scale(.92) translateY(16px)` to none). Closes by the X, the Esc key or a click on the shade. Focus goes to the close button on open and back to the tile on close.
- The full clip is loaded only when a tile is opened (`preload="none"`, `src` set by the script).

## 7. Pricing

Purpose: make the offer understood in one second and make the next step obvious.

Structure:
1. Head: eyebrow, heading with accent ("See it work *before you pay.*"), one sentence.
2. **Offer card** (`.offer`): a blue gradient card with two parts.
   - Left: a large heading that states the offer in words ("Free trial *worth CA$500.*") and one sentence that says what is included.
   - Right: a glass box with a small label "You pay", the value struck through (`<s>CA$500</s>`) next to a very large "$0", and the primary button.
3. **Three steps** (`.pr-steps`): white cards in a row. Each has a number in a small circle, a tag on the right ("$0", "$0", "Your choice"), a title and one sentence.
4. One small note that removes the last doubt (what the value means, what is not included).

Why it is built this way: the first version showed a huge "CA$500" with the word "free" in small type. At a glance it read as a price. The fix was to put the meaning in the big words, show the payment as "$0" next to the struck-through value, and stop repeating the word "free" (it now appears twice in the whole section: once in the card heading, once on the button). See file 11.

If plan prices are known, add them as a simple row of two or three cards under the steps. If they are not known, do not invent them.

Phones: the offer card stacks and centres, the pay box takes full width, the steps stack at 820px and below.

## 8. FAQ

Native `<details>` and `<summary>`, so it works without scripts and is accessible by default.

- Two columns: heading on the left (`.8fr`), questions on the right (`1.2fr`); one column at 820px and below.
- Each question is a row with a hairline, the question in a medium wide weight, and a round 34px plus sign on the right made from two bars. When open, the circle turns ink and rotates 45 degrees, so the plus becomes an X.
- The first question ships `open`, and it is the question the page most needs answered. Order the rest by how often a buyer would ask them.
- Answers are one or two sentences. A "no" starts with "No."

## 9. Closing card

A blue gradient card inside a white section, radius up to 46px, min height about 340px to 460px. Left: eyebrow with the offer, heading with accent, one sentence, white button. Right: a tilted phone (6 degrees) showing one example ad, with the mascot bobbing at its lower left. On phones it stacks and centres.

## 10. Footer

Navy. A four-column grid: brand (logo for dark pages and the tagline) then three short link lists (Explore, Start, Legal), each with a tiny uppercase heading in the accent colour. A base row with the copyright and a "Back to top" link. Under it, the brand name once more in giant letters (`.foot-word`, bright blue at 75% opacity, up to 360px, pulled down by -0.2em so the letters sit on the bottom edge). On phones the brand spans the full width and the lists form two columns.

## 11. Phone bottom button

`<div class="dock" id="dock"><a class="btn btn-navy" …>Start my free trial →</a></div>`

- Exists only at 700px and below. Fixed to the bottom, full width, with padding `10px 14px max(12px, env(safe-area-inset-bottom))`.
- Hidden by default (`translateY(130%)`, `pointer-events:none`); class `show` slides it in.
- The script shows it after the first screen and hides it wherever the page already offers the same action or needs the whole screen: at the hero bar, during the pinned story, at the closing card and at the footer.
