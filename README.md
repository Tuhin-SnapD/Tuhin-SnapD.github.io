# tuhin-snapd.github.io

Two things live in this repository, both served from GitHub Pages:

| Path | What it is | How it is built |
| --- | --- | --- |
| `/` | A systems console: work, projects, open source and contact | `index.html` + `assets/`, hand-written, no build step |
| `/game/` | **In Transit**, a three-minute game about eleven places | `game/`, built by Vite |
| `/preview/` | An earlier build of the game, kept where it was | static, untouched |

## The console (`/`)

A single page with five views — about, work, projects, open source, contact — a
live command line, and four colour themes. No framework, no webfonts, no
analytics, no third-party requests, no cookies: the only things stored are your
theme and your terminal height, in `localStorage`.

```
index.html          markup for all five views (works with JavaScript off)
assets/site.css     all styling, ~21 KB
assets/site.js      routing, terminal, clock, themes, resizing, ~16 KB
assets/tuhin-*.webp the portrait, pixel-art built from the 771x963 original
assets/og.png       the 1200x630 link preview, drawn by scripts/og.html
assets/icon.svg     favicon; assets/icon-180.png is the iOS touch icon
```

About 20 KB of markup, CSS and script over the wire, gzipped, plus one portrait
file (9-27 KB, chosen by `srcset` from the screen).

The portrait is a 72x72 pixel grid scaled up by whole numbers with
nearest-neighbour only (`image-rendering: pixelated`), so it stays sharp on a
retina phone instead of being blurred by the browser. `srcset` offers 216, 288,
432, 576 and 864 px; the page never upscales the image itself. To rebuild it
from a new photograph, the recipe is in the comment at the top of
`scripts/og.html`.

**Terminal commands:** `help`, `about`, `work`, `projects`, `oss`, `contact`,
`ls`, `open <slug>`, `resume`, `game`, `theme <blue|amber|mint|mono>`,
`clear`, `whoami`, `date`, `uptime`. `Tab` completes a view name, `↑` repeats
the last command.

**Keyboard:** `1`–`5` views, `t` cycles the theme, `/` focuses the terminal,
`?` opens help.

**Resizing the terminal:** drag the top edge, or focus the handle and use
`↑`/`↓` (24 px), `Shift`+arrows (96 px), `PgUp`/`PgDn` (120 px), `Home`/`End`
(half the window / the resting height). Double-click the handle to reset. It is
clamped between 96 px and half the viewport and remembered in `localStorage`.
On a phone the terminal is the bar that opens on focus; the handle is hidden.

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
