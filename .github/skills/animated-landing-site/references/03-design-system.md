# 03. Design system

Every value below is the real one from `example/site/build/style.css`. The page looks consistent because nothing outside this system is used.

## Contents
1. Variables
2. Type
3. Spacing and page width
4. Shapes: radii, shadows, glass
5. Buttons
6. Section colours and the waves between them
7. Motion language
8. Icons
9. Changing the brand

---

## 1. Variables

```css
:root{
  --sky-a:#D6F1FE; --sky-b:#8FD2F6; --sky-c:#55B5EF;          /* hero gradient: glow, start, end */
  --milk:#FBF6EE; --paper:#FFFFFF; --mist:#F2F7FB;            /* cream section, white section, pale fill for small parts */
  --blue:#0A7BDB; --blue-d:#0566C4; --blue-l:#1D9BF0;         /* brand colour in three strengths */
  --navy:#06345C; --navy-d:#042947;                            /* footer and darkest shadows */
  --ink:#14263F; --text:#46586C; --muted:#7B8A9A;              /* headings, body, notes */
  --line:rgba(20,38,63,.12);                                   /* hairlines */
  --accent:#2D9CDB; --ice:#BFE4FB;                             /* italic accent words on light and on dark */
  --pink:#F49AAE; --pink-d:#C2506D;                            /* the brand's own colour (the brain) */
  --wa:#1FB85A; --orange:#F5A742; --skin:#C98A52;              /* live or chat green, one warm dot, skin */
  --f:"Archivo",system-ui,-apple-system,"Segoe UI",Roboto,Arial,sans-serif;
  --ease:cubic-bezier(.22,.8,.24,1);
  --g:clamp(20px,5vw,72px); --max:1240px;                      /* side gutter and content width */
}
```

Rules of use:
- Headings are always `--ink` on light sections and `#fff` on dark ones. Never pure black.
- Body text is `--text`. Notes and small print are `--muted`.
- The accent word in a heading is `--accent` on light sections, `--ice` on dark ones, and `--blue-d` in the hero (on the sky the normal accent was too weak to read).
- Green is used only for "live", "approved" and chat. Pink only for the mascot and one dot.
- Shadows are tinted with navy or ink (`rgba(4,41,71,…)`, `rgba(20,38,63,…)`), never grey.

## 2. Type

One family, Archivo, self-hosted as two variable files (normal and italic) that carry weight 100 to 900 and width 62% to 125%.

Base: `body{font:400 17px/1.6 var(--f);font-stretch:100%}` with `-webkit-font-smoothing:antialiased`.

| Role | Class | Size | Weight | Width | Letter spacing | Line height |
|---|---|---|---|---|---|---|
| Any heading | `.h` | 44px base | 700 | 125% | -0.055em | 1 |
| Accent word inside a heading | `.h em` | same | 400 italic | 125% | -0.05em | same |
| Hero heading | `.h1` | `clamp(27px,7.9vw,54px)`, from 900px `clamp(36px,3.95vw,57px)` | | | | |
| Section heading | `.h2` | `clamp(34px,5vw,68px)` | | | | |
| Story heading while pinned | `.pin .story .h2` | `clamp(30px,min(3.75vw,7.2vh),54px)` | | | | |
| Small label above headings | `.eyebrow` | 11.5px | 600 | 100% | 0.24em, uppercase | 1 |
| Sub line under a heading | `.sub` | `clamp(17px,1.25vw,19px)`, max 46ch | 400 | | | 1.6 |
| Hero lead | `.lead` | `clamp(17px,1.35vw,20px)`, max 44ch | 400 | | | 1.55 |
| Card titles | `.callouts b`, `.pr-steps b` | about `clamp(19px,1.8vw,26px)` | 650 to 700 | 118% | -0.04em | 1.1 |
| FAQ question | `.qa summary` | `clamp(17px,1.5vw,21px)` | 650 | 112% | -0.03em | 1.25 |
| Giant step number | `.steps .n` | `clamp(50px,min(7vw,11vh),100px)` | 700 | 125% | -0.04em | outline only, 1.5px stroke |
| Big offer number | `.offer-num b` | `clamp(68px,7.4vw,108px)` | 800 | 125% | -0.06em | .86 |
| Giant ghost words | `.hero-word`, `.foot-word` | `clamp(120px,25vw,400px)`, `clamp(80px,22.5vw,360px)` | 800 | 125% | -0.06em | .8 to .84 |
| Buttons | `.btn` | 16px | 600 | 100% | 0 | 1 |

Notes:
- `text-wrap:balance` on `.h` keeps two-line headings even.
- The heading pattern is always: plain words in bold, then one or two words in light italic. Example: `You stay <em>in control.</em>`. When the italic part should sit on its own line, add class `two` (`.h.two em{display:block}`) or put the parts in `<span>` and `<em>` with `display:block` as in the hero.
- Sizes that depend on screen height (`vh` inside `min()`) are used inside the pinned story so text never overflows a short screen.
- Width axis values in use: 125% for display, 118% and 112% for medium titles, 100% for text. Do not use other values.

## 3. Spacing and page width

- `.wrap{width:100%;max-width:1240px;margin:0 auto;padding:0 var(--g)}` wraps the content of every section.
- Section padding is `clamp(70px,9vw,120px)` top and bottom as a base; sections that end in a wave get extra bottom padding (`clamp(130px,17vw,230px)` for the control section) so the wave does not cover content.
- Gaps inside grids are clamps too: `clamp(24px,4vw,60px)` for big columns, `clamp(12px,1.8vw,24px)` for card rows.
- Every grid column is written `minmax(0,1fr)`, never bare `1fr`. A bare `1fr` lets wide content push the page sideways on small phones.

## 4. Shapes

**Radii**
- Pills (buttons, chips, nav, bars): `999px`.
- Cards: 28px to 30px. Large feature cards: `clamp(26px,3vw,40px)` or `clamp(28px,3.4vw,46px)`.
- Phones: 38px outside, 30px inside. Media tiles: `clamp(18px,1.8vw,26px)`.
- Small inner parts: 14px to 20px.

**Shadows** are long, soft and pulled inward with a negative spread so they sit under the object:
- Card: `0 30px 50px -40px rgba(20,38,63,.45), 0 0 0 1px rgba(20,38,63,.05)`
- Floating panel: `0 44px 70px -40px rgba(20,38,63,.5), 0 0 0 1px rgba(20,38,63,.06)`
- Phone: `0 50px 70px -34px rgba(4,41,71,.75)`
- Blue feature card: `0 44px 70px -44px rgba(10,123,219,.9)` (the shadow takes the card's colour)
- Button: `0 14px 30px -14px rgba(20,38,63,.7)`

**Glass** is used in three small places only (pill navigation, header button, hero chip): `background:rgba(255,255,255,.55)`, `box-shadow:inset 0 0 0 1px rgba(255,255,255,.6)`, `backdrop-filter:blur(14px)` with the `-webkit-` twin. On touch devices the blur is removed and the fill is made more solid (file 10), because blur over a moving page is slow on phones.

## 5. Buttons

```css
.btn{display:inline-flex;align-items:center;gap:10px;min-height:52px;padding:0 26px;border-radius:999px;
     font:600 16px/1 var(--f);text-decoration:none;border:0;cursor:pointer;white-space:nowrap;
     transition:transform .35s var(--ease),box-shadow .35s var(--ease),background .25s}
.btn svg{width:16px;height:16px;flex:none;transition:transform .35s var(--ease)}
@media (hover:hover){.btn:hover{transform:translateY(-2px)}.btn:hover svg{transform:translateX(3px)}}
.btn:active{transform:scale(.97)}
.btn-navy{background:var(--ink);color:#fff}      /* on light backgrounds */
.btn-white{background:#fff;color:var(--ink)}     /* on blue backgrounds */
```

- Every main button ends with the same small arrow icon.
- Hover effects sit inside `@media (hover:hover)` so they do not stick after a tap on phones.
- One primary action per screen. The same destination is used by every primary button.
- Minimum height 52px (42px for the header button, 54px to 56px for phone bottom and menu buttons).

## 6. Section colours and the waves between them

Order of backgrounds: sky gradient (hero) → cream (control) → blue gradient (story) → white (example ads) → cream (pricing) → white (FAQ and closing card, the card itself is blue) → navy (footer).

Never put two sections of the same colour next to each other unless a card separates them.

**Waves.** A section that should pour into the next gets a wave at its bottom, filled with the next section's colour:

```html
<div class="wave" aria-hidden="true"><svg viewBox="0 0 1440 140" preserveAspectRatio="none">
  <path class="w2" d="M0 84C260 20 470 128 760 74S1210 30 1440 88V140H0Z" fill="NEXT"/>
  <path d="M0 100C280 46 500 140 780 96S1200 60 1440 104V140H0Z" fill="NEXT"/></svg></div>
```
```css
.wave{position:absolute;left:0;right:0;bottom:-1px;height:clamp(60px,9vw,130px);pointer-events:none;z-index:3}
.wave svg{width:100%;height:100%}
.wave .w2{opacity:.45}      /* a second, paler wave behind gives depth */
```

`bottom:-1px` hides a hairline gap between sections. The section needs `position:relative`. Used after the hero (cream), after the control section (`#0669C8`, the left colour of the story gradient at that point) and after the story (white).

**Gradients**
- Hero: `radial-gradient(ellipse 60% 55% at 68% 46%, var(--sky-a) 0%, rgba(214,241,254,0) 70%), linear-gradient(160deg, var(--sky-b) 0%, var(--sky-c) 100%)`. The glow sits behind the phone.
- Story: `linear-gradient(120deg, var(--blue-d) 0%, var(--blue) 46%, var(--blue-l) 100%)`.
- Blue cards: a radial highlight of `--blue-l` over `linear-gradient(120deg, var(--blue-d), var(--blue))`.

## 7. Motion language

| Kind | Values |
|---|---|
| Easing for almost everything | `var(--ease)` = `cubic-bezier(.22,.8,.24,1)` |
| Entrance on scroll | rise 26px and fade, opacity .8s, transform .9s, stagger .1s per item |
| Hover lift | 2px to 3px up, .35s |
| Press | `scale(.97)` |
| State changes in the story | transforms .6s to .9s, opacity .3s to .5s |
| Idle float (mascot) | 5.2s, up 14px, rotate -3deg to 3deg |
| Blink | every 4.2s to 4.6s, `scaleY(.08)` for a moment |
| Turning badge | 22s per turn, linear |
| Moving row | 46s per loop, linear, pauses on hover |
| Caret | 1s, `steps(1)` |

Only `transform` and `opacity` are animated. Nothing animates `width`, `height`, `top` or `left`, because those cause layout work on every frame.

With `prefers-reduced-motion: reduce` all animations stop and transitions become instant (file 10).

## 8. Icons

Icons are tiny inline SVGs kept as Python constants in `build.py` (`ARROW`, `PENCIL`, `CHAT`, `EXT`, `STAR`), drawn with `stroke="currentColor"` so they take the text colour, `stroke-width` 2 to 2.4, round caps and joins, `aria-hidden="true"`. No icon font, no icon library.

The four-point star (`STAR`) is one path used for every sparkle on the page and in the film.

## 9. Changing the brand

To give the same site a different look, change in this order and nothing else:
1. The `:root` colours. Keep the roles: three sky stops, cream, white, mist, three brand strengths, navy, ink, text, muted, accent, ice.
2. The two `@font-face` rules and `--f`. If the new family has no width axis, remove `font-stretch` from headings and widen letter spacing slightly (about -0.035em).
3. The wave fill colours passed to `WAVE(...)` in `build.py`, and the hex colours written inside the SVG scene and the film (they do not read CSS variables).
4. `theme-color` in the head.
5. The mascot and the logo files.

A darker or more glassy look (as on the studio's own agency site, which uses white transparent glass panels on an icy gradient) uses the same structure: only the variables, the card backgrounds and the amount of blur change.
