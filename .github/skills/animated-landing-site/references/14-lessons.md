# 14. Lessons: every mistake made once, and its fix

Read this before starting and again before delivering. Each row cost at least one round.

## Layout

| What happened | Cause | Fix |
|---|---|---|
| Chat bubbles in the hero collapsed to one word per line | An absolutely placed box shrinks to its narrowest content | `width:max-content` with a `max-width` |
| The page scrolled sideways at 320px | Grid tracks written as `1fr` grow to fit content | `minmax(0,1fr)` everywhere |
| Live chip and a bubble left the screen between 900 and 1024px | Positions computed from the phone only | `left:min(calc(...), calc(100% - width))` guards |
| The story picture came out tiny | The SVG's own size set the grid row | Scene box `position:relative; min-height:0`, SVG `position:absolute; inset:0`, view box cropped tight |
| A picture in the closing card was huge | `width` attribute without `height:auto` | `img{height:auto}` globally |
| The typed sentence was cut on small phones | Sentence and button shared one row | Under 480px the bar wraps: sentence on its own row, button below |
| Italic accent word hard to read on the sky | Accent colour too close to the background | Darker blue for the hero accent only |
| A trust pill touched the header line (earlier site) | No air between fixed header and first element | More top padding in the hero; check the first screen at every width |
| The story steps jittered on phones | Scroll length used `innerHeight`, which changes as the address bar slides | Use the pinned stage's own height, `svh` units, and a resize guard |
| Sticky stage stopped sticking | An ancestor had `overflow:hidden` | `overflow-x:clip` on `body` |

## Characters and illustration

| What happened | Cause | Fix |
|---|---|---|
| "9+" badge read as "+6" | The badge sat inside the arm group and rotated with it | Keep badges and labels outside rotating groups, placed where the arm ends up |
| SVG parts rotated around the wrong point | No `transform-box` | `view-box` for points in scene coordinates, `fill-box` with `center` for self-centred scaling |
| A flat faceless figure was rejected | It had no expression and did not feel like a real owner | A founder with a face that changes and a reason to be happy |
| Cut-out pictures of a supplied character were rejected | Different style from the scene, soft edges, poses changed by cross-fade | Draw the character as vector parts in the page's style and rig it |
| A real brand's logo appeared on a prop | Drawn from habit | No real marks on props |

## Words and offers

| What happened | Cause | Fix |
|---|---|---|
| A big "CA$500" read as a charge | The biggest element was a value, with "free" in small type | Big words "Free trial worth CA$500", a "You pay $0" box with the value struck through, an FAQ "Do I have to pay CA$500?" |
| "Free" appeared again and again | Each element tried to reassure with the same word | Count the key word per section; vary with facts |
| Headline promises customers, FAQ says no promise | Marketing line and honest answer side by side | Keep both, make the FAQ answer lead into the trial, and tell the owner |
| Old currency and old price left in corners | A claim lives in many places | Use the list in file 11 section 6 and search the built page for the old words |
| The film still showed old words | The film is a separate build | Treat the film as one of the places to update, film the changed chunks again |
| A refund answer no longer matched the pricing | Pricing changed around it | Remove it and report it; do not invent a new policy |

## Media

| What happened | Cause | Fix |
|---|---|---|
| Insides of logo letters stayed black on light backgrounds | Only the outer background was made transparent | Detect enclosed dark areas with a white border and make them transparent too |
| A see-through bite showed in a logo letter | The source artwork overlapped letter and mark | Fill that area with the letter colour before cutting out, with the owner's agreement |
| A tile looked black | Poster frame taken at a dark moment | Choose poster times from a contact sheet |
| Clicking an ad did nothing | Tiles were plain list items | Tiles are buttons that open a small player; say "Tap any ad to watch it" |
| A full-screen player would have annoyed visitors | | Card limited to `min(82vw, 72vh × 9/16, 380px)` |
| A background encode was assumed finished | Background jobs can be stopped | Verify every output file exists before using it |
| A character outside the font subset fell back to another font | Latin subset lacks it | A tiny extra font file for that character, removed again when no longer needed |

## Process

| What happened | Cause | Fix |
|---|---|---|
| "Where is the website" | Only a zip was sent | Publish a preview link at once and keep updating it |
| A patch script failed half way and left one file changed | Several files patched in one script, failure in the second | Restore or re-run the remaining parts; write each file only after all its replacements pass |
| The build broke after adding an icon | The new constant reused the name of the output path variable | Unique names for constants |
| Film sync could not be tested | The plain local server cannot seek video | A local server with Range support |
| Local test servers were gone | They stop between sessions | Start them at the beginning of each test run |
| The publish call was rejected | The artifact had become public since the last round | Read the artifact's state before each publish and pass the sharing state it reports |
| A repository could not be reached | No access from the session | Say so at once and deliver a zip instead |
| A site behind a sign-in could not be read | No browser available | Analyse the public pages, say what could not be seen |

## Taste notes from this owner (useful defaults for similar clients)

- A yellowish tint was disliked; cool, icy, clean palettes were preferred.
- Decorative fonts were rejected in favour of the brand's own typeface.
- Glass effects are welcome when they stay light and on the white side.
- Real-looking people and real work are preferred over abstract shapes.
- Things should move when touched: a number that can be dragged, a clip that opens.
- Everything must be understood at a glance by someone who reads English as a second language.
- Replies should be short and in the owner's language.

## What to say plainly when it comes up

- A photoreal or 3D human cannot be made in code here. Offer a vector character.
- Headless tests do not prove smoothness on a real phone.
- A demo control does nothing real. A styled link is not a form.
- Prices, counts and promises that were not given cannot be written.
