# 13. Publishing a preview and delivering the site

## Contents
1. Two deliverables
2. Preview as a Claude artifact
3. The zip
4. Putting the site on a real host
5. The message that goes with a delivery

---

## 1. Two deliverables

Owners want to **see** the site at once and **own** the files.

1. A live preview link, updated in place after every round. Give it as soon as the first version is presentable. A zip alone gets the reply "where is the website".
2. A zip with the complete site and its sources, rebuilt after every round, always under the same file name.

Both must come from the same build.

## 2. Preview as a Claude artifact

When working inside Claude with the artifact tools, the folder is published as a multi-file artifact: `index.html` plus everything under `assets/`, each served at its relative path.

Rules the page must meet there (they are harmless on any other host):
- A line `<meta name="claude:search" content="…">` directly after `<title>`. It describes in two or three sentences what the page is and what a visitor can do on it. Keep it true: update it when the page changes.
- No `viewport-fit=cover` in the viewport tag.
- Own files are referenced by relative path. No outside hosts.
- Pictures as WebP or PNG, video as MP4.
- Links to other sites are plain `<a href>` (with `target="_blank" rel="noopener"` when they should open in a new tab).
- Sound starts only inside a click handler.
- Storage in the browser is not relied on.

Publishing steps:
1. Read the artifact's current version id.
2. List its files once, so paths match exactly.
3. Publish in patch mode with only the files that changed (`index.html`, any new or changed media), and name files to remove. Unchanged files stay.
4. If the owner has made the artifact public, the publish call must state that it is public and repeat its title. Check before each publish; the setting can change between rounds.
5. Keep the version id from the result for the next round.

Uploads have limits per call (256 files, 32 MiB per file, 64 MiB in total). Ten full clips of 3 to 6 MB fit in one call.

The page shows in a card with its link; do not paste the link again in the message.

## 3. The zip

Layout:

```
index.html
README.md
assets/            fonts, img, ads (poster, loop, full for each id), film
build/             build.py, style.css, app.js        (no backups)
film-source/       film.py, render.py, the 720x1280 master mp4
```

Build it from a clean staging folder so backups and temporary files never get in:

```bash
rm -rf /tmp/zipstage && mkdir -p /tmp/zipstage/build /tmp/zipstage/film-source
cp index.html README.md /tmp/zipstage/ && cp -r assets /tmp/zipstage/
cp build/build.py build/style.css build/app.js /tmp/zipstage/build/
cp ../film/film.py ../film/render.py ../film/film-9x16.mp4 /tmp/zipstage/film-source/
find /tmp/zipstage -name "tmp-*"            # must print nothing
(cd /tmp/zipstage && zip -q -r -X /path/out/site-final.zip .) && unzip -tq /path/out/site-final.zip
```

- `-X` leaves out extra file attributes. `unzip -tq` proves the archive is intact.
- Keep one file name across rounds ("site-final.zip"), so the owner always knows which is current.
- Say the size when it is large and why (the example is 47 MB because it carries every full clip with sound).

## 4. Putting the site on a real host

The site is static. Any host that serves files works.

1. Upload `index.html` and the `assets` folder to the web root of the domain or subdomain (often called `public_html`). Nothing else is needed; `build/` and `film-source/` are for editing, not for the server.
2. For a subdomain (for example `ads.example.com`), create the subdomain in the host's panel and upload into its folder. If the domain is registered at one place and hosted at another, point the subdomain's DNS record at the host.
3. Turn on HTTPS in the host's panel.
4. Open the site on a phone and on a laptop. Check that the film plays, a tile opens in the player, and seeking in the player works (seeking needs Range requests, which normal hosts support).
5. If fonts or WebP pictures do not load, the host is sending a wrong file type; add the types for `.woff2`, `.webp` and `.mp4` in the host's settings.

Things that need the owner, not the builder:
- signing in to the host or the domain registrar and changing DNS
- deciding the address
- any account, password or payment step

Never enter passwords on the owner's behalf. Give exact steps and wait for them to do it, or ask for explicit go-ahead for each account change.

Before going live on the real address, remove nothing: the `claude:search` line is ignored by browsers and search engines. Do update `og:` tags with a real preview picture if the owner has one.

## 5. The message that goes with a delivery

In the owner's language, short, result first:

1. One line: what is live and which file was sent.
2. **What changed**: a list of visible changes, in the owner's words, grouped by the request they made.
3. One line on what was checked ("checked at all screen sizes, no problems") and what was not ("not run on a real phone").
4. **Needed from you**: open decisions, each as one line with the reason. Repeat unanswered ones from earlier rounds.

Do not describe the steps taken, the tools used or the files edited unless asked.
