# 07. Script behaviours

All behaviour is in `example/site/build/app.js`: 202 lines, one immediately invoked function, no libraries. This file explains each block and why it is written that way.

## Contents
1. Ground rules
2. Setup
3. Header theme and story steps (one scroll handler)
4. Entrance on scroll
5. Hero film and the pieces that follow its clock
6. Demo panel
7. Example ads row
8. Ad player
9. Phone menu
10. Phone bottom button

---

## 1. Ground rules

Snippets in this file are shortened to show the idea. The exact code is in `app.js`.

- Scripts **add** motion. The HTML already shows the finished state, so a failure in any block leaves a working page.
- Every block checks that its elements exist (`if (panel) { … }`), so a section can be removed without touching the script.
- Scroll work happens once per frame inside `requestAnimationFrame`. Listeners are passive.
- Anything that depends on being on screen uses `IntersectionObserver`, never scroll arithmetic.
- State lives in the DOM as classes and data attributes. CSS does the animating.
- Reduced motion is read once (`still`) and respected in every block.

## 2. Setup

```js
const root = document.documentElement;
root.classList.add('js');                                           // CSS may now hide things that scripts will reveal
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
const touch = matchMedia('(hover: none), (pointer: coarse)').matches;
const $  = (s, c = document) => c.querySelector(s);
const $$ = (s, c = document) => [...c.querySelectorAll(s)];
```

The class `js` is the switch for every "hidden until revealed" rule (`.js .rv`, `.js .rail.go`).

## 3. Header theme and story steps

One `measure()` and one `frame()` serve the header and the story.

**`measure()`** runs on load, when fonts are ready, and on real resizes:
- decides whether the story pins: `const pin = innerHeight >= 540; root.classList.toggle('pin', pin);`
- stores the top position and `data-head` value of every section: `tops = secs.map(s => [top, s.dataset.head])`
- stores the story's start and scroll length (file 06)

**`frame()`** runs at most once per animation frame while scrolling:
1. Header theme: walk `tops` and take the `data-head` of the last section whose top is above `scrollY + 36` (36px is about the middle of the header). Write `bar.dataset.theme` only when it changes.
2. `bar.classList.toggle('scrolled', y > 24)`.
3. Parallax of the giant hero word: `--py = y * .22`, only on desktop, only while the hero is on screen, never with reduced motion.
4. Story progress, step number, fill line, dots (file 06).

**Resize guard**

```js
addEventListener('resize', () => { if (innerWidth !== vw || Math.abs(innerHeight - vh) > 120) measure(); onScroll(); });
addEventListener('orientationchange', () => setTimeout(() => { measure(); onScroll(); }, 300));
```

On phones the address bar sliding in and out fires `resize` constantly with small height changes. Re-measuring on each one made the story jump. The guard re-measures only when the width changed or the height changed by more than 120px.

Fonts change text heights, so `document.fonts.ready.then(measure)` is also wired.

## 4. Entrance on scroll

```js
const io = new IntersectionObserver(es => es.forEach(e => {
  if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); }
}), { rootMargin: '0px 0px -12% 0px' });
$$('.rv').forEach(el => io.observe(el));
```

Each `.rv` element rises once, when it is 12% inside the screen, then is forgotten. Without `IntersectionObserver` every element simply gets class `in`.

## 5. Hero film and the pieces that follow its clock

The film in the phone already shows typing, thinking, going live and chats. The page around the phone acts in time with it, which makes the hero feel like one machine.

```js
const SAY = 'We sell healthy dog treats', ASK = 'About your business';
const sync = () => {
  const t = vid.currentTime;
  const n = t < 3.95 ? 0 : Math.min(SAY.length, Math.ceil((t - 3.95) / 1.1 * SAY.length));
  const txt = n ? SAY.slice(0, n) : ASK;                       // placeholder first, then the sentence types itself
  if (typed.textContent !== txt) { typed.textContent = txt; typed.classList.toggle('ph', !n); }
  art.classList.toggle('think', t > 6.8  && t < 9.6);          // mascot wiggles, sparkles on
  art.classList.toggle('live',  t > 13.8 && t < 19.3);         // Live chip
  art.classList.toggle('c1',    t > 14.55 && t < 19.3);        // first chat bubble
  art.classList.toggle('c2',    t > 15.35 && t < 19.3);        // second chat bubble
  raf = (heroOn && !vid.paused) ? requestAnimationFrame(sync) : 0;
};
```

- Everything is derived from `vid.currentTime`, not from timers, so the page can never drift from the film, even after a pause or a loop.
- The five times come from the film's own timeline (file 09). If the film changes, update them. The same sentence and the same typing window (3.95s to 5.05s) are used inside the film.
- The film plays only while the hero is on screen and the tab is visible:
  ```js
  const go = () => { if (heroOn && !document.hidden) vid.play().then(startSync).catch(() => {}); else vid.pause(); };
  new IntersectionObserver(es => { heroOn = es[0].isIntersecting; go(); }).observe(hero);
  document.addEventListener('visibilitychange', go);
  ```
- `play()` returns a promise that can reject (autoplay rules); always catch it.
- With reduced motion this whole block is skipped: the video stays paused on its poster and the floats stay visible from the HTML's default classes.

## 6. Demo panel

- `paint(v)` sets the slider's fill (`--p` as a percentage of the range), updates the weekly figure (`v * 7`), and tweens the shown amount from its current value to the new one over 220ms with an ease-out cubic, then adds class `bump` for a small pop. With reduced motion the number is set directly.
- Plus and minus buttons change the value by one step and call the same `paint`.
- The amount is formatted in one function: `const fmt = n => '$' + Math.round(n).toLocaleString('en-CA');`. Change currency in this one place and in the HTML defaults.
- The switch and the button both call `live(on)`, which toggles class `on`, `aria-checked`, the state word and the button text.
- **Self-demo**: the first time 60% of the panel is on screen, the limit moves to 30, then 45, then back to 20, and then the ad goes live (at 700, 1250, 1900 and 2600ms). Any touch by the visitor sets `touched = true` and cancels the rest. This shows that the panel is alive without forcing anyone to try it.
- Range, step and default are attributes of the `<input>`; the script reads them, so they can change without editing JavaScript (except the plus and minus step, which is written as 5 in two lines).

## 7. Example ads row

Two modes, chosen once:

```js
const swipe = touch || innerWidth <= 700;
```

**Desktop (moving row)**
- Clone every tile once and mark clones `aria-hidden`. The track is now two identical halves, and the CSS animation moves it by exactly half its width, which makes the loop seamless.
- Add class `go` to start the animation.

**Both modes: play only what is visible**
- One observer watches the tiles. When a tile enters, a `<video>` is created (muted, looping, `playsinline`, both as properties and as attributes, which iOS needs), inserted inside the tile's button under the "Watch" label, and played. When the video fires `playing`, the tile gets class `live` and the video fades in over the poster.
- When a tile leaves, its video pauses.
- On phones at most two clips decode at once: `while (swipe && playing.length > 2) stop(playing[0]);`. More than two stutters on mid-range phones.
- On phones the tiles are observed only while the row itself is on screen (a second observer on the row), with the row as the observer root and a threshold of .4, so a clip starts when a tile is mostly in view.
- On desktop the observer uses a 60px side margin so clips start just before they slide in.

With reduced motion the row stays a plain scroller of posters.

## 8. Ad player

```js
const openAd = (id, el) => {
  from = el;
  vv.poster = 'assets/ads/' + id + '.webp';
  vv.src    = 'assets/ads/' + id + '-full.mp4';
  viewer.hidden = false; void viewer.offsetWidth; viewer.classList.add('open');   // force a reflow so the fade runs
  rail.classList.add('hold');                      // pause the moving row
  $$('.tile video').forEach(v => v.pause());       // one sound source at a time, and less decoding
  const hv = $('#hero-vid'); if (hv) hv.pause();
  vv.muted = false; vv.play().catch(() => {});     // allowed: we are inside the click handler
  vx.focus();
};
```

- One click listener on the track (`e.target.closest('.tile button')`) handles all tiles, including clones.
- Sound may start only from a user action. `play()` is called inside the click handler for that reason.
- Closing: remove class `open`, pause, and after the 320ms fade hide the element, remove `src` and call `load()` so the download stops. Then release the row, resume the visible loops and return focus to the tile that was clicked (`focus({preventScroll:true})`).
- Three ways to close: the X button, the Esc key, a click on the shade (`e.target === viewer`).

## 9. Phone menu

`setMenu(on)`:
- opening: un-hide the sheet and shade, force a reflow, add class `open` to both and `menu-open` to the header, set `aria-expanded="true"`
- closing: remove the classes, and after 520ms (the slide time) set `hidden` again, unless it was reopened meanwhile

Closes on: the button, a tap on the shade, a tap on any link inside (so in-page links work), Esc (focus returns to the button), and when the window grows past 900px.

`hidden` plus a class is used instead of a class alone so the closed menu is out of the tab order and invisible to screen readers.

## 10. Phone bottom button

```js
const seen = new Set();
const io = new IntersectionObserver(es => {
  es.forEach(e => e.isIntersecting ? seen.add(e.target) : seen.delete(e.target));
  dock.classList.toggle('show', seen.size === 0 && scrollY > 200);
}, { threshold: 0 });
[$('.linkbar'), story, $('.cta'), $('.foot')].forEach(el => el && io.observe(el));
```

The button shows when none of the watched elements is on screen and the page has scrolled past 200px. The watched elements are the places that already offer the same action (hero bar, closing card, footer) plus the story, which needs the whole screen.
