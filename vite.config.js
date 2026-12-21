import { defineConfig } from 'vite';

// This repository is a GitHub *user* site (Tuhin-SnapD.github.io), so it is
// published at the domain root rather than under /Tuhin-SnapD.github.io/.
export default defineConfig({
  base: '/',
  build: {
    outDir: 'dist',
    assetsDir: 'assets',
    sourcemap: false,
    target: 'es2020',
    // One small JS file and nothing else: the game has no dependencies, no
    // images and no webfonts, so a slow connection downloads ~20 KB.
    assetsInlineLimit: 8192,
    cssCodeSplit: false,
    reportCompressedSize: true
  },
  server: { port: 3000 }
});
