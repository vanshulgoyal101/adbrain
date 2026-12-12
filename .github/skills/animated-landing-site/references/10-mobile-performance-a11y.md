# 10. Phones, smoothness and accessibility

"Make it more smooth and mobile friendly" is the most common second request. This file lists everything that was done for it, so it can be done from the start.

## Contents
1. Breakpoints and what changes at each
2. Layout rules that prevent sideways scrolling
3. Touch
4. Smoothness
5. Video on phones
6. Reduced motion
7. Without scripts
8. Accessibility
9. What cannot be verified here

---

## 1. Breakpoints and what changes at each

| Query | Change |
|---|---|
| `max-width:900px` | pill navigation and Sign in hide, menu button appears; pricing offer card stacks |
| `max-width:899px` / `min-width:900px` | hero, control and story switch between two columns and one |
| `max-width:820px` | pricing steps, FAQ, closing card and footer grids stack |
| `max-width:700px` | bottom action button exists; example row becomes a swipe row; a few font sizes grow |
| `max-width:480px` | hero input bar wraps: sentence on the first row, button on the second |
| `max-width:420px` | logo and header button shrink |
| `max-width:380px` | the ring badge moves inward |
| `(hover:hover)` | hover effects exist only here |
| `(pointer:coarse)` | touch targets grow |
| `(hover:none)` | heavy effects are removed |

Layout follows width. Behaviour follows input type: a small window on a laptop still gets hover and the moving row; a large tablet still gets big touch targets.

## 2. Layout rules that prevent sideways scrolling

- `body{overflow-x:clip}`. Not `hidden`: `overflow:hidden` on an ancestor breaks `position:sticky`, which the story needs.
- Every grid track is `minmax(0,1fr)`. A bare `1fr` means "at least as wide as the content", and one long word then widens the page at 320px.
- Absolutely placed floats use `min()` or `max()` guards against the container edge (file 05, hero).
- A bubble that is absolutely placed needs `width:max-content` plus a `max-width`, or it shrinks to its narrowest word.
- Anything meant to bleed (giant words, the moving row) lives inside a box with `overflow:hidden`.
- Long single-line text in a narrow box is clipped on purpose inside its own `overflow:hidden` wrapper (the typed sentence), never left to push the layout.
- `img{height:auto}` together with width and height attributes, so pictures scale without distortion.
- Heights that should fill the screen use `100svh` with `100vh` before it.

Test at 320px wide. If it holds there, it holds everywhere.

## 3. Touch

Under `(pointer:coarse)`:
- stepper buttons 40×40 (30 on desktop)
- slider 40px tall with a 28px thumb
- switch 56×32
- FAQ rows get 24px vertical padding
- footer links get 15px spacing

Always:
- menu button 44×44, player close button 44×44
- story dots have an invisible hit area of about 56×58 around a 12px dot
- buttons at least 52px high, the phone bottom button 54px
- `-webkit-tap-highlight-color:transparent` on `html`, with visible `:active` states instead (`transform:scale(.97)`)
- hover effects only inside `@media (hover:hover)`, so nothing stays "hovered" after a tap
- the bottom button's padding includes `env(safe-area-inset-bottom)` so it clears the home indicator
- `-webkit-text-size-adjust:100%` so phones do not inflate text in landscape

Native behaviour is used wherever it exists: the example row is a real scroller with scroll snap, the FAQ is `<details>`, the slider is a real range input, the player uses native video controls.

## 4. Smoothness

- Animate only `transform` and `opacity`.
- One scroll listener, passive, doing its work in `requestAnimationFrame`, at most once per frame, and writing to the DOM only when a value changed.
- Visibility is detected with `IntersectionObserver`.
- The resize guard (file 07) stops re-measuring while a phone's address bar slides.
- The pinned stage uses `svh`, and the scroll length is computed from the stage's own height, so steps do not jitter.
- Under `(hover:none)`: no `backdrop-filter` on the chip and the header button (solid translucent fills instead), no `filter:drop-shadow` on the mascots, no parallax on the giant word. Blur and filter over moving content are the main cause of dropped frames on phones.
- The moving row is one CSS animation on one element. Tiles have `transform:translateZ(0)` so each keeps its own layer and its rounded corners keep clipping the video while it moves.
- Entrances run once and the observer lets go of the element.
- Fonts: two files, preloaded, `font-display:swap`.
- Pictures below the first screen load lazily and decode asynchronously.
- Shadows are static. Nothing animates `box-shadow` except small hover states on desktop.

## 5. Video on phones

- Autoplay needs `muted` and `playsinline`, set both as attributes and as properties when a video is created by script.
- At most two row loops decode at the same time; a loop pauses when its tile leaves the screen; loops start only when the row itself is visible.
- The hero film pauses when the hero is off screen or the tab is hidden.
- Opening the player pauses every other video.
- `preload="metadata"` for the hero film, `preload="none"` for full clips.
- Loops are 360×640 at 24 fps (file 08).

## 6. Reduced motion

```css
@media (prefers-reduced-motion:reduce){
  html{scroll-behavior:auto}
  *,*::before,*::after{animation:none!important;transition-duration:.01ms!important;transition-delay:0s!important}
  .js .rv{opacity:1;transform:none}
  .scene .lnk,.scene .wa{opacity:0!important}      /* props that only make sense while flying */
}
```

In the script (`still`): the hero film stays paused on its poster with the side pieces shown, the amount in the panel changes without a tween, the panel does not demo itself, the example row stays a plain scroller, the parallax is off, dot clicks jump instead of gliding. The story still changes step on scroll, instantly.

## 7. Without scripts

- The hiding rules are all under `.js`, a class the script adds. Without it everything is visible.
- The story is a normal section with the finished scene and the four steps as a list.
- The example row is a scrollable row of posters.
- The FAQ works, links work, the hero shows the film's poster.
- The menu button does nothing without scripts; the footer carries the same links.

## 8. Accessibility

- `lang` on `<html>`, one `<h1>`, section headings as `<h2>`, card titles as `<h3>`.
- Skip link as the first element.
- `:focus-visible{outline:3px solid var(--ink);outline-offset:3px}`, with a blue outline on tiles.
- Landmarks: `<header>`, `<nav aria-label>`, `<main>`, `<footer>`.
- Controls are real controls: `<button>` for actions, `<a>` for navigation, `<input type="range">` with a `<label>` and `aria-describedby`, `<output>` for the amount, `role="switch"` with `aria-checked`.
- Menu: `aria-expanded`, `aria-controls`, `hidden` when closed, Esc closes and returns focus.
- Player: `role="dialog" aria-modal="true" aria-label`, focus moves in and back out, Esc closes.
- The scene SVG has `role="img"` and a one-sentence `aria-label`. Decoration has `aria-hidden="true"`. Cloned tiles are `aria-hidden`.
- Contrast: body text on white and cream uses `--text` or darker. On the sky hero the accent colour was too pale for a heading, so the hero uses `--blue-d` and the lead uses `#1D3654`.
- Zoom is never disabled.
- Text is real text, never pictures of text, except inside the film and the example videos.

## 9. What cannot be verified here

Browser checks run in headless Chrome with touch emulation on a machine with two cores and no GPU. That proves layout, logic and errors. It does not prove how smooth the page feels on a real phone or in Safari. Say this in the report and ask the owner to try it on their own phone.
