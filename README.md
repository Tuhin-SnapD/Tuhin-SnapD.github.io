# tuhin-snapd.github.io

Two things live in this repository, both served from GitHub Pages:

| Path        | What it is                                                 | How it is built                                       |
| ----------- | ---------------------------------------------------------- | ----------------------------------------------------- |
| `/`         | A systems console: work, projects, open source and contact | `index.html` + `assets/`, hand-written, no build step |
| `/game/`    | **In Transit**, a three-minute game about eleven places    | `game/`, built by Vite                                |
| `/preview/` | An earlier build of the game, kept where it was            | static, untouched                                     |

## The console (`/`)

A single page with five views — about, work, projects, open source, contact — a
live command line, and four colour themes. No framework, no webfonts, no
analytics, no third-party requests, no cookies: the only things stored are your
theme and your terminal height, in `localStorage`.

```
index.html          markup for all five views (works with JavaScript off)
assets/site.css     all styling, ~21 KB
assets/site.js      routing, terminal, clock, themes, resizing, ~16 KB
assets/tuhin.webp   the portrait, 320x320 pixel-art illustration, 18 KB
assets/og.png       the 1200x630 link preview, drawn by scripts/og.html
assets/icon.svg     favicon; assets/icon-180.png is the iOS touch icon
```

About 20 KB of markup, CSS and script over the wire, gzipped, plus one portrait
file (9-27 KB, chosen by `srcset` from the screen).

The portrait is the 320x320 pixel-art illustration shown at 246px on desktop
and 168px on a phone, never enlarged, with `image-rendering: pixelated` so any
scaling is nearest-neighbour and the blocks stay square. It is the only copy of
the illustration that exists; there is no larger original to build from.

## The game (`/game/`)

Plain Canvas 2D, no dependencies, about 12 KB gzipped. Eleven chapters, one
mechanic each. Every photograph is licensed and credited in `CREDITS.md`.

```
game/index.html     the game's page
game/src/core.js    canvas view, input, synthesised sound, particles, drawing
game/src/story.js   the eleven chapters: names, years, the one line each says
game/src/chapters.js  one small mechanic per chapter
game/src/art.js     backdrop loader, one image per chapter
game/src/main.js    state machine, HUD, timeline, stamps, closing card
public/art/         the eleven backdrops, 640x960 WebP
```

## Local development

```bash
npm install
npm run dev       # the game alone, at http://localhost:3000/game/
npm run build     # builds the game, then assembles the whole published tree
python3 -m http.server -d dist 8099   # /, /game/ and /preview/ as Pages serves them
```

`npm run build` runs Vite over `game/`, then `scripts/assemble.mjs` copies the
console, `public/art`, `public/preview` and the favicon into `dist`, which is
exactly what the deploy workflow publishes.

## Deploy

`.github/workflows/deploy.yml` runs on every push to `main`: install, `npm run
build` (game plus assembly), then publish `dist` to Pages. The workflow itself
needs no knowledge of the layout; `scripts/assemble.mjs` owns it.

## Rolling back a bad deploy

Pages publishes the artifact from the most recent successful run, so there are
two ways back and they differ in what they undo.

**Undo the publish, keep the history.** Re-run an older successful deploy and
Pages serves that artifact again: Actions -> _Deploy to GitHub Pages_ -> the run
you want -> _Re-run all jobs_. `main` is untouched, so the next push redeploys
whatever is on `main` at that point. Good for a bad build, wrong for bad content.

**Undo the content.** Revert the commit and let the pipeline run:

```
git revert <sha>          # a new commit that undoes it, history intact
git push origin main
```

`git revert` is the default here because `main` is public and force-pushing it
rewrites what other people may have cloned.

**If the deploy workflow itself is broken**, nothing publishes, and the previous
artifact stays live. Fix the workflow in a pull request and merge; Pages only
swaps the artifact after a successful run.

**If a route disappears**, the old artifact is still on the Pages CDN for a
short while, but do not rely on it: check the run, then the artifact.

Verify after any rollback:

```
curl -sI https://tuhin-snapd.github.io/ | head -1
curl -s https://tuhin-snapd.github.io/ | grep -o '<title>[^<]*</title>'
```

The second line is the fastest way to tell which version is live: the title of
each view names the view.
