# Packet Run

You are a request moving through a distributed system. Three short levels, about two minutes, one thumb. It is served at **https://tuhin-snapd.github.io**.

Each level is a real project of mine, and the card at the end of it says what the project does and what it does not do yet.

| Level | Drawn from | What you do |
| --- | --- | --- |
| 1 · Route | [ShardX](https://github.com/Tuhin-SnapD/shardx) | Steer the request through the open shard gap. The striped block is the dead node. |
| 2 · Reconcile | [ReconAI](https://github.com/Tuhin-SnapD/reconai) | Catch the unmatched journal entries with the reconciler. Let the already-matched ones fall through. |
| 3 · Trace | [CodeMind](https://github.com/Tuhin-SnapD/codemind) | Stay inside the lit corridor, which is the call chain, and pick up the symbols on it. |

## Controls

- Drag anywhere on the playfield, or use the arrow keys / A and D.
- `P` or the pause button holds the run, `M` mutes it. Sound is generated in the browser, nothing is downloaded.
- Touch works with one thumb; the game is laid out for a phone first and framed on desktop.

## How it is built

Plain Canvas 2D and no dependencies: no game engine, no images, no webfonts, no analytics, no network requests after the page loads. The whole site is about 14 KB gzipped, which is the point - it has to load on a bad connection and start in under a second.

```
src/core.js     canvas view, input, synthesised sound, particles, drawing helpers
src/levels.js   the three levels, each a small state machine
src/cards.js    the project cards, written from each project's own README
src/main.js     state machine, HUD, overlays, game loop
```

## Local development

```bash
npm install
npm run dev      # http://localhost:3000
npm run build    # static build into dist/
npm run preview  # serve the build
```

`main` deploys to GitHub Pages through `.github/workflows/deploy.yml` on every push: install, build, upload `dist`.
