// Assembles the published tree after Vite has built the game into dist/game.
//
// The repository serves several things from one Pages artifact:
//   dist/         the console site (index.html + assets/), copied as-is
//   dist/game/    the game, produced by `vite build` from game/
//   dist/preview/ the earlier build of the game, left exactly where it was
//   dist/art/     the game's backdrops, which the game loads from /art/
//
// Keeping this here rather than in the deploy workflow means `npm run build`
// produces the same tree locally as Pages publishes.
import { cp, mkdir, readFile, readdir, stat, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { loadUpstream, applyUpstream, applyUpstreamToScript } from './upstream.mjs';

const root = new URL('..', import.meta.url).pathname;
const dist = root + 'dist';

const copies = [
  ['index.html', 'index.html'],
  ['assets', 'assets'],
  ['public/art', 'art'],
  ['public/preview', 'preview'],
  ['public/favicon.svg', 'favicon.svg']
];

await mkdir(dist, { recursive: true });

for (const [from, to] of copies) {
  const src = root + from;
  if (!existsSync(src)) throw new Error('missing ' + from);
  await cp(src, dist + '/' + to, { recursive: true, force: true });
}

// keep the old build out of search results without touching the source copy
const previewHtml = await readFile(dist + '/preview/index.html', 'utf8');
if (!previewHtml.includes('name="robots"')) {
  await writeFile(
    dist + '/preview/index.html',
    previewHtml.replace('<head>', '<head>\n  <meta name="robots" content="noindex" />')
  );
}

if (!existsSync(dist + '/game/index.html')) {
  throw new Error('the game did not build: dist/game/index.html is missing');
}

const size = async (p) => (await stat(dist + p)).size;
const backdrops = (await readdir(dist + '/art')).length;

// The upstream list is the single source for the open-source view, its count
// and the terminal's boot line, so it is applied to the copied tree here.
const upstream = await loadUpstream();
await writeFile(dist + '/index.html', applyUpstream(await readFile(dist + '/index.html', 'utf8'), upstream));
await writeFile(
  dist + '/assets/site.js',
  applyUpstreamToScript(await readFile(dist + '/assets/site.js', 'utf8'), upstream)
);

console.log(
  'assembled: / ' +
    (await size('/index.html')) +
    ' bytes, ' +
    '/game/ ' +
    (await size('/game/index.html')) +
    ' bytes, ' +
    '/preview/ ' +
    (await size('/preview/index.html')) +
    ' bytes, ' +
    backdrops +
    ' backdrops'
);
