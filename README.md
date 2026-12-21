# In Transit

A short game about eleven places that made me a software engineer. It runs at
**https://tuhin-snapd.github.io** and takes about three minutes.

You steer a single point of light through each place, in order:

| | Chapter | Year | What you do |
| --- | --- | --- | --- |
| 01 | Boisar | 2001 | Wake the lights in the dark |
| 02 | Pune | one year | Stay near the light that knows the way |
| 03 | Kamala Niketan | six years | Spell the school's name on the board |
| 04 | Rajashree Vidya Mandir | five years | Hop the stones across the river at Bharuch |
| 05 | Vadodara | fifteen | Keep up with the pack |
| 06 | FIITJEE | 2019 | Catch what you can. The door still closes |
| 07 | VIT Vellore | 2019-2023 | Catch the next token: ECE, CSE, then the stack |
| 08 | GIFT City | 2023-2025 | Bank of America, Global Markets: press when the price is in the band |
| 09 | The low | | Fall, land, push off, climb |
| 10 | PayU | Dec 2025 | Catch the unmatched entries, leave the matched ones |
| 11 | Bengaluru | now | Climb through the gates toward a skyline that keeps rising |

Nothing kills you. A stumble costs pride, and the closing card counts how many
chapters you got through clean.

## Controls

- Drag anywhere on the playfield, or use the arrow keys / A and D.
- Tap, click or press space when a chapter asks for it.
- `P` pauses, `M` mutes. Sound is synthesised in the browser; nothing is downloaded.

## How it is built

Plain Canvas 2D and no dependencies: no game engine, no webfonts, no analytics,
no tracking, no network requests except the eleven backdrops. The JavaScript is
about 12 KB gzipped. Backdrops are 640x960 WebP, roughly 25 KB each, and only the
current chapter's image and the next one are ever requested, so the first paint
stays small and each later chapter arrives while the previous one is playing.

```
src/core.js      canvas view, input, synthesised sound, particles, drawing helpers
src/story.js     the eleven chapters: names, years, and the one line each says
src/chapters.js  one small mechanic per chapter
src/art.js       backdrop loader, one image per chapter
src/main.js      state machine, HUD, timeline, stamps, closing card
```

Every photograph is licensed and credited in [CREDITS.md](CREDITS.md).

## Local development

```bash
npm install
npm run dev      # http://localhost:3000
npm run build    # static build into dist/
npm run preview  # serve the build
```

`main` deploys to GitHub Pages through `.github/workflows/deploy.yml` on every
push: install, build, upload `dist`.
