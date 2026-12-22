import { defineConfig } from 'vite';

// The repository now serves two things:
//
//   /        the console site, hand-written static files (index.html + assets/)
//   /game/   the game "In Transit", built from game/ by this config
//
// Vite only builds the game. Its root is game/, so the game's entry HTML and
// sources stay together, and base is /game/ so every emitted URL is correct
// under the sub-path. public/ is copied into dist/ by the deploy workflow
// rather than by Vite, because /preview/ must keep living at the site root.
export default defineConfig({
  root: 'game',
  base: '/game/',
  publicDir: false,
  build: {
    outDir: '../dist/game',
    emptyOutDir: true,
    assetsDir: 'assets',
    sourcemap: false,
    target: 'es2020',
    assetsInlineLimit: 8192,
    cssCodeSplit: false,
    reportCompressedSize: true
  },
  server: { port: 3000 }
});
