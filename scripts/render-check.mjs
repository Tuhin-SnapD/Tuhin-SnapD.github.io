// Renders the built site at 390 and 1440 and fails if a page is broken in a way
// a person would notice: a console error, a page that scrolls sideways, or a
// view whose heading never appears. Runs in CI after `npm run build`.
//
//   node scripts/render-check.mjs            (needs dist/ and a Chromium)
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { extname, join } from 'node:path';
import { chromium } from 'playwright';

const root = new URL('../dist/', import.meta.url).pathname;
const PORT = 8099;
const TYPES = {
  '.html': 'text/html',
  '.css': 'text/css',
  '.js': 'text/javascript',
  '.webp': 'image/webp',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.xml': 'application/xml',
  '.txt': 'text/plain',
  '.json': 'application/json',
  '.jpg': 'image/jpeg',
  '.woff2': 'font/woff2'
};

if (!existsSync(root + 'index.html')) {
  console.error('dist/index.html is missing: run `npm run build` first');
  process.exit(1);
}

const server = createServer(async (req, res) => {
  let p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  if (p.endsWith('/')) p += 'index.html';
  let file = join(root, p);
  if (!existsSync(file)) file = root + '404.html';
  try {
    const body = await readFile(file);
    res.writeHead(file.endsWith('404.html') && !p.endsWith('404.html') ? 404 : 200, {
      'content-type': TYPES[extname(file)] || 'application/octet-stream'
    });
    res.end(body);
  } catch (e) {
    res.writeHead(500).end('error');
  }
});
await new Promise((r) => server.listen(PORT, r));

const PAGES = ['/', '/work/', '/projects/', '/open-source/', '/contact/'];
const SIZES = [
  { name: 'phone', width: 390, height: 844, dpr: 3 },
  { name: 'desktop', width: 1440, height: 900, dpr: 2 }
];
const problems = [];

const browser = await chromium.launch();
for (const size of SIZES) {
  const ctx = await browser.newContext({
    viewport: { width: size.width, height: size.height },
    deviceScaleFactor: size.dpr,
    isMobile: size.width < 700,
    hasTouch: size.width < 700
  });
  for (const path of PAGES) {
    const page = await ctx.newPage();
    const errors = [];
    page.on('console', (m) => {
      if (m.type() === 'error') errors.push(m.text());
    });
    page.on('pageerror', (e) => errors.push(String(e)));
    const res = await page.goto(`http://127.0.0.1:${PORT}${path}`, { waitUntil: 'networkidle' });
    await page.waitForTimeout(600);
    if (!res || res.status() !== 200) problems.push(`${size.name} ${path}: HTTP ${res && res.status()}`);
    const state = await page.evaluate(() => ({
      scrollW: document.documentElement.scrollWidth,
      clientW: document.documentElement.clientWidth,
      heading: (document.querySelector('.view:not([hidden]) .h') || {}).textContent || '',
      title: document.title
    }));
    if (state.scrollW > state.clientW + 1)
      problems.push(`${size.name} ${path}: scrolls sideways (${state.scrollW} > ${state.clientW})`);
    if (!state.heading.trim()) problems.push(`${size.name} ${path}: no visible view heading`);
    if (!state.title.trim()) problems.push(`${size.name} ${path}: empty title`);
    if (errors.length) problems.push(`${size.name} ${path}: console error: ${errors[0].slice(0, 160)}`);
    await page.close();
  }
  await ctx.close();
}
await browser.close();
server.close();

if (problems.length) {
  console.error('render check failed:\n' + problems.map((p) => '  - ' + p).join('\n'));
  process.exit(1);
}
console.log(
  `render check passed: ${PAGES.length} pages x ${SIZES.length} widths, no console errors, no sideways scroll`
);
